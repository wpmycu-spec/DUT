"""Run with python -B tests/bridgegame.py. Requires Python and Node.js only."""
from __future__ import annotations

import json
import math
from pathlib import Path
import random
import sqlite3
import subprocess
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import community_bridge as bridge


def client_models(fixtures):
    """Run the actual client solver, including a pin-force equilibrium check."""
    script = """
    const fs=require('fs');
    const game=eval(fs.readFileSync('src/bridgegame.js','utf8')+';trussUI');
    const inputs=JSON.parse(fs.readFileSync(0,'utf8'));
    const results=inputs.map(([layout,trial])=>{
      if(typeof layout==='string')layout=game.preset(layout);
      const model=game.solve(layout,trial);
      if(!model)return null;
      const {bars,dofs,weights,limit,nodes}=model;
      let residual=0,workError=0,down=0;
      for(const p of model.stages.flatMap(s=>[s.p,(s.p+s.end)*.5])){
        const f=game.sample(model,p);
        const q=new Array(42).fill(0);
        for(const j of nodes)q[2*j+1]-=weights[j];
        if(trial===0)q[7]-=p;
        if(trial===1)q[5]-=p;
        if(trial===2){q[5]-=p/2;q[9]-=p/2}
        const external=q.reduce((s,t,j)=>s+t*f.delta[j],0);
        let internal=0;
        bars.forEach((b,id)=>{
          const load=f.load[id];if(!load)return;
          const t=load.f;
          internal+=t*t/b.k;
          for(const [j,k] of [[b.a,t],[b.b,-t]]){q[2*j]+=k*b.cx;q[2*j+1]+=k*b.cy}
        });
        workError=Math.max(workError,Math.abs(internal-external));
        for(const j of dofs)residual=Math.max(residual,Math.abs(q[j]));
        down=Math.max(down,f.down);
      }
      const ninety=game.sample(model,limit*.9);
      const ultimate=game.sample(model,limit+20);
      return {limit,kg:model.kg,score:model.score,stable:model.stable,trial:model.trial,
              nodes:model.nodes.length,lost:model.lost.map(t=>[t.id,t.p]),residual,workError,down,
              ninety:ninety.collapse,collapse:ultimate.collapse};
    });
    process.stdout.write(JSON.stringify(results));
    """
    res = subprocess.run(["node", "-e", script], input=json.dumps(fixtures), text=True,
                         check=True, cwd=ROOT, capture_output=True, timeout=30)
    return json.loads(res.stdout)


class Mechanics(unittest.TestCase):
    def test_material_and_hand_result(self):
        # A 76 × 4 mm tube, A=π(38²−34²) mm² and k=EA/L.
        area = math.pi * (38**2 - 34**2) * 1e-6
        inertia = math.pi * (38**4 - 34**4) * 1e-12 / 4
        mass, k, pull, push, x, y = bridge.bar_data([1, 9, 1])
        length = 2 * math.sqrt(2)
        self.assertAlmostEqual(mass, area * 7850 * length)
        self.assertAlmostEqual(k, 206e6 * area / length)
        self.assertAlmostEqual(pull, area * 235e3)
        self.assertAlmostEqual(push, math.pi**2 * 206e6 * inertia / length**2)
        self.assertAlmostEqual(x, y)
        # The center vertical of a Pratt truss is a zero-force member under
        # live load at D. A cut at midspan gives (P/2×6)/2 = 1.5 P on JK.
        # Add dead-load moment about the same lower node D by tributary weight.
        layout = bridge.preset("pratt")
        weights = [0.0] * 21
        for i, edge in enumerate(bridge.DECK + layout):
            for node in edge[:2]:
                weights[node] += .00981 / 2 * (bridge.bar_data(edge)[0] + (40 if i < 6 else 0))
        reaction = sum(weights) / 2
        bending = 6 * reaction - sum(max(6 - 2 * (i % 7), 0) * f for i, f in enumerate(weights))
        hand = (pull - bending / 2) / 1.5
        limit, broken = bridge.capacity(layout)
        self.assertAlmostEqual(hand, limit)
        self.assertEqual([i for i, _ in broken], [21, 22])

    def test_validation(self):
        for invalid in (None, {}, "[]", [[0, 1, 0]], [[1, 1, 1]], [[0, 14, 1]], [[4, 14, 1]],
                        [[7, 9, 2]], [[0, 21, 0]], [[0, 7, False]], [[0, 7, 3]], [[7, 0, 0]],
                        [[0, 7, 0], [0, 7, 2]], [[0, 7]], [[0, 7, 1]] * 43,
                        [[a, b, 2] for a, b, _ in bridge.preset("ridge")]):
            with self.assertRaises(ValueError):
                bridge.canonical(invalid)
        self.assertTrue(bridge.valid_edge(0, 9, 0))
        self.assertTrue(bridge.valid_edge(0, 15, 0))
        self.assertFalse(bridge.valid_edge(1, 15, 0))
        # Plenty of members, but no upper triangulation at the far right.
        poorly_braced = [(a, b, 0) for a, b, _ in bridge.preset("pratt") if (a, b) != (5, 13)]
        poorly_braced.extend([(0, 8, 0), (1, 9, 0)])
        self.assertEqual(bridge.capacity(bridge.canonical(poorly_braced)), (0, []))
        self.assertEqual(bridge.capacity([]), (0, []))

    def test_progressive_and_asymmetric(self):
        samples = []
        for name in ("pratt", "howe", "ridge", "blank"):
            for trial in range(3):
                samples.append([name, trial])
        actual = client_models(samples)
        for (name, case), result in zip(samples, actual):
            design = bridge.preset(name)
            limit, failed = bridge.capacity(design, case)
            self.assertAlmostEqual(result["limit"], limit)
            self.assertAlmostEqual(result["kg"], bridge.mass(design))
            self.assertEqual([t[0] for t in result["lost"]], [t[0] for t in failed])
            self.assertEqual(result["stable"], name != "blank")
            self.assertEqual(result["collapse"], name != "blank")
            self.assertFalse(result["ninety"])
            self.assertLess(result["residual"], 1e-7)
            self.assertLess(result["workError"], 1e-7)
        self.assertGreater(actual[6]["limit"], actual[6]["lost"][0][1])
        self.assertGreater(actual[0]["limit"], actual[7]["limit"])
        self.assertGreater(actual[6]["limit"], actual[0]["limit"])
        mirrored = bridge.preset("ridge")
        flip = lambda i: i + 6 - 2 * (i % 7)
        mirror = bridge.canonical([[min(flip(a), flip(b)), max(flip(a), flip(b)), s] for a, b, s in mirrored])
        for case in range(3):
            self.assertAlmostEqual(bridge.capacity(mirrored, case)[0], bridge.capacity(mirror, case)[0])

    def test_client_server_parity(self):
        rng = random.Random(20260823)
        pairs = [(a, b) for a in range(21) for b in range(21) if bridge.valid_edge(a, b, 0)]
        examples = []
        for j in range(170):
            layout = [(a, b, rng.choice((0, 0, 1, 2))) for a, b, _ in
                      bridge.preset(("pratt", "ridge", "howe")[j % 3])]
            for _ in range(rng.randrange(5)):
                if rng.choice((False, True)):
                    layout.pop(rng.randrange(len(layout)))
                a, b = rng.choice(pairs)
                if all(e[:2] != (a, b) for e in layout):
                    layout.append((a, b, rng.randrange(3)))
            if bridge.mass(layout) > bridge.BUDGET:
                layout = [(a, b, 0) for a, b, _ in layout]
            examples.append([bridge.canonical(layout), rng.randrange(3)])
        results = client_models(examples)
        good = 0
        for (layout, case), result in zip(examples, results):
            limit, lost = bridge.capacity(layout, case)
            self.assertAlmostEqual(result["limit"], limit, places=6)
            self.assertEqual(result["score"], round(limit*1000))
            self.assertLess(result["residual"], 1e-6)
            self.assertLess(result["workError"], 1e-6)
            self.assertEqual(len(result["lost"]), len(lost))
            good += int(result["stable"])
        self.assertGreater(good, 40)


class Lab:
    def __init__(self):
        self.db = sqlite3.connect(":memory:")
        self.db.row_factory = sqlite3.Row
        self.students = list("abcdef")
        self.hide = set()
        self.pals = set()
        self.updates = set()

    def profile(self, uid):
        return {"name": f"同学{uid}"}

    def online(self):
        return self.students

    def visible(self, viewer, target):
        return target not in self.hide and target in self.students

    def friends(self, a, b):
        return tuple(sorted((a, b))) in self.pals

    def refresh(self, *uids):
        self.updates.update(uids)


class Collaboration(unittest.TestCase):
    def setUp(self):
        self.api = Lab()
        self.addCleanup(self.api.db.close)
        self.plugin = bridge.Plugin(self.api)
        result = self.plugin.act("a", {"op": "create"})
        self.code = result["room"]["code"]

    def issue(self, author, op, ok=True, **options):
        packet = {"op": op, "code": self.code, "v": self.plugin.games.get(self.code, {}).get("v"), **options}
        res = self.plugin.act(author, packet)
        self.assertEqual(res["ok"], ok, (packet, res))
        return res.get("room")

    def test_seating_and_authority(self):
        self.issue("b", "join")
        old = self.issue("c", "join")
        fourth = self.issue("d", "join")
        self.assertEqual(len(fourth["members"]), 4)
        self.assertEqual(old["v"] + 1, fourth["v"])
        self.issue("a", "create", False)
        self.issue("e", "join", False)
        self.issue("e", "put", False, a=0, b=7, s=0)
        self.issue("b", "put", False, a=0, b=7, s=0, v=old["v"])
        self.issue("b", "preset", False, name="blank")
        self.issue("b", "case", False, case=1)
        self.issue("a", "case", False, case=True)
        self.issue("a", "put", False, a=0, b=1, s=-1)
        new = self.issue("b", "put", a=0, b=7, s=0)
        self.assertTrue(new["undo"])
        self.issue("c", "undo", False)
        self.issue("a", "undo")
        self.issue("a", "leave")
        self.assertTrue(self.plugin.state("b")["room"]["lead"])
        self.issue("b", "preset", name="blank")
        self.issue("b", "auto", False, value=True)
        self.issue("c", "load", False, step=20)
        for uid in "bcd":
            self.plugin.leave(uid)
        self.assertNotIn(self.code, self.plugin.games)

    def test_loading_privacy_and_scores(self):
        self.issue("b", "join")
        self.issue("a", "load", False, step=100)
        self.issue("a", "load", False, step=True)
        self.issue("a", "auto", False, value=1)
        self.issue("b", "load", step=5, score=999999, limit=999, uid="e")
        self.issue("b", "unload", False)
        self.issue("c", "join", False)
        self.issue("a", "put", False, a=0, b=7, s=0)
        self.issue("a", "auto", value=True)
        self.issue("b", "load", False, step=20)
        now = self.plugin.games[self.code]["due"]
        for i in range(20):
            self.plugin.tick(now + i)
        score = self.plugin.state("a")["scores"]
        self.assertEqual([t["score"] for t in score], [138726] * 2)
        self.assertEqual([t["rank"] for t in score], [1, 1])
        self.assertTrue(all(t["crew"] == 2 for t in score))
        self.assertNotIn("uid", json.dumps(score))
        self.assertNotIn(self.code, json.dumps(self.plugin.state("e")))
        self.assertEqual(self.plugin.state("e")["scores"], [])
        self.api.pals.add(("a", "e"))
        self.assertEqual(len(self.plugin.state("e")["scores"]), 1)
        self.issue("b", "load", False, step=5)
        self.issue("b", "unload")
        self.issue("a", "preset", name="ridge")
        for _ in range(9):
            self.issue("b", "load", step=20)
        self.assertEqual(self.plugin.state("e")["scores"][0]["score"], 162473)
        self.api.hide.add("a")
        self.assertFalse(self.plugin.state("e")["scores"])
        self.assertIsNone(self.plugin.state("b")["room"])
        self.plugin.tick(now + 40)
        self.assertNotIn("b", self.plugin.seat)
        self.issue("d", "join", False)
        other = bridge.Plugin(self.api)
        self.assertIsNone(other.state("a")["room"])
        self.assertEqual(other.state("a")["scores"][0]["score"], 162473)

    def test_two_teams(self):
        self.api.pals.add(("a", "c"))
        self.issue("b", "join")
        self.issue("c", "create", layout=bridge.preset("ridge"), case=0)
        lead_code = self.code
        self.code = self.plugin.seat["c"]
        self.issue("d", "join")
        self.assertNotEqual(lead_code, self.code)
        self.issue("d", "auto", value=True)
        self.code = lead_code
        self.issue("b", "auto", value=True)
        for n in range(16):
            self.plugin.tick(2_500_000_000 + n)
        scoreboard = self.plugin.state("a")["scores"]
        self.assertEqual([s["score"] for s in scoreboard], [162473, 138726, 138726])
        self.assertEqual([s["rank"] for s in scoreboard], [1, 2, 2])
        self.assertEqual(self.plugin.state("b")["scores"][0]["score"], 138726)
        self.assertTrue(all(s["name"] != "同学d" for s in scoreboard))


    def test_live_duel(self):
        self.api.students.extend("ghij")
        host = self.code
        for uid in "bcd":
            self.issue(uid, "join")
        self.issue("b", "offer", False)
        offer = self.issue("a", "offer")
        ticket = offer["duel"]["ticket"]
        self.assertEqual(len(ticket), 7)
        self.assertNotEqual(host, ticket)
        self.issue("a", "accept", False, ticket=ticket)
        self.issue("b", "withdraw", False)
        self.issue("a", "load", False, step=5)
        self.issue("a", "case", False, case=1)
        self.issue("e", "create", layout=bridge.preset("ridge"), case=1)
        guest = self.code = self.plugin.seat["e"]
        for uid in "fgh":
            self.issue(uid, "join")
        self.issue("e", "accept", False, ticket=ticket)  # wrong load case
        self.issue("e", "case", case=0)
        self.issue("e", "accept", False, ticket=host)  # team code is not an invitation
        self.issue("f", "accept", False, ticket=ticket)
        self.issue("e", "accept", ticket=ticket.lower())
        for uid in "abcdefgh":
            view = self.plugin.state(uid)["room"]
            self.assertEqual(view["duel"], {"phase": "countdown", "count": 3})
            self.assertNotIn(ticket, json.dumps(view))
            self.assertNotIn(host if uid >= "e" else guest, json.dumps(view))
        self.issue("i", "create")
        self.code = self.plugin.seat["i"]
        self.issue("i", "accept", False, ticket=ticket)  # consumed
        self.code = guest
        self.issue("e", "auto", False, value=True)
        self.issue("e", "put", False, a=0, b=7, s=1)
        now = self.plugin.duels[ticket]["due"]
        for tick in range(11):
            self.plugin.tick(now + tick)
            mine = self.plugin.state("a")["room"]
            rival = self.plugin.state("h")["room"]
            self.assertEqual(mine["p"], min(140, max(0, tick-1)*20))
            self.assertEqual(rival["p"], min(180, max(0, tick-1)*20))
            if tick < 2:
                self.assertEqual(mine["duel"]["count"], 2-tick)
            elif tick < 10:
                self.assertEqual(mine["duel"]["n"], rival["p"]*1000)
                self.assertEqual(rival["duel"]["n"], mine["score"] or mine["p"]*1000)
                self.assertEqual(mine["duel"]["phase"], "running")
                self.assertEqual(rival["duel"]["failed"], tick >= 8)
                self.issue("e", "withdraw", False)
            if tick == 8:
                self.code = host
                self.issue("a", "unload", False)  # failed team must wait
                self.code = guest
        self.assertEqual(self.plugin.duels, {})
        for uid in "abcdefgh":
            state = self.plugin.state(uid)
            rival = state["room"]["duel"]
            self.assertEqual(set(rival), {"phase", "n", "failed", "g"})
            self.assertEqual(rival["phase"], "finished")
            self.assertEqual(rival["n"], 162473 if uid < "e" else 138726)
            self.assertEqual(len(state["scores"]), 4)
            self.assertTrue(all(s["crew"] == 4 for s in state["scores"]))
        self.assertNotIn("duel", self.plugin.state("i")["room"])
        self.assertNotIn("duel", self.issue("f", "unload"))
        self.assertEqual(self.plugin.state("a")["room"]["duel"]["n"], 162473)

    def test_solo_challenges_and_cleanup(self):
        host = self.code
        self.issue("a", "preset", name="blank")
        self.issue("a", "offer", False)
        self.issue("a", "preset", name="pratt")
        offer = self.issue("a", "offer")["duel"]["ticket"]
        self.issue("b", "join", False)
        self.plugin.tick(self.plugin.duels[offer]["due"] + 1)
        self.assertNotIn("duel", self.plugin.state("a")["room"])
        self.issue("b", "create")
        guest = self.code = self.plugin.seat["b"]
        self.issue("b", "accept", False, ticket=offer)

        def start():
            self.code = host
            key = self.issue("a", "offer")["duel"]["ticket"]
            self.code = guest
            self.issue("b", "accept", ticket=key)
            return self.plugin.duels[key]["due"]

        start()
        self.issue("b", "withdraw")
        for uid in "ab":
            self.assertNotIn("duel", self.plugin.state(uid)["room"])
        now = start()
        for step in range(10):
            self.plugin.tick(now + step)
        for uid in "ab":
            view = self.plugin.state(uid)["room"]
            self.assertEqual(view["duel"]["n"], view["score"])
            self.assertEqual(view["duel"]["phase"], "finished")
            self.assertEqual(view["duel"]["g"], round(bridge.mass(view["layout"])*1000))
            self.code = self.plugin.seat[uid]
            self.issue(uid, "unload")

        now = start()
        self.api.hide.add("a")
        self.assertNotIn("duel", self.plugin.state("b")["room"])
        self.plugin.tick(now)
        self.assertFalse(self.plugin.duels)
        self.api.hide.clear()
        now = start()
        for step in range(3):
            self.plugin.tick(now + step)
        self.issue("b", "leave")
        board = self.plugin.state("a")["room"]
        self.assertNotIn("duel", board)
        self.assertTrue(board["auto"])
        self.assertEqual(board["p"], 20)
        self.assertFalse(self.plugin.duels)
        for step in range(3, 11):
            self.plugin.tick(now + step)
        self.assertEqual(self.plugin.state("a")["room"]["score"], 138726)


if __name__ == "__main__":
    unittest.main(verbosity=2)
