"""Standard-library tests of the shared cat plugin. No real profiles or network."""
import json
from pathlib import Path
import sqlite3
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import community_cats as cats


class Room:
    def __init__(self):
        self.db = sqlite3.connect(":memory:", isolation_level=None)
        self.db.row_factory = sqlite3.Row
        self.events, self.refreshes = [], []
        self.poses = {}
        for uid in ("outdoors", "remote", "guest"):
            self.move(uid, 24)
        self.move("remote", next(i for i in cats.RESIDENTS if i != 24))

    def move(self, uid, cat):
        x, z, y, _ = cats.RESIDENTS[cat]
        self.poses[uid] = dict(x=x + .2, y=y + .01, z=z + 1.64, room="")

    def pose(self, uid):
        return self.poses.get(uid)

    def online(self):
        return list(self.poses)

    def refresh(self, *uids):
        self.refreshes.append(uids)

    def emit(self, uid, topic, **payload):
        self.events.append((uid, topic, payload))


class SharedCatTests(unittest.TestCase):
    def setUp(self):
        self.api = Room()
        self.addCleanup(self.api.db.close)
        self.game = cats.Plugin(self.api)
        self.now = 1775000000
        clock = patch.object(cats.time, "time", lambda: self.now)
        clock.start()
        self.addCleanup(clock.stop)

    def state(self, uid="outdoors", cat=24):
        return next(r for r in self.game.state(uid)["rows"] if r["id"] == cat)

    def play(self, op, uid="outdoors", *, ok=True, cat=24, **args):
        self.api.db.execute("BEGIN")
        try:
            result = self.game.act(uid, dict(op=op, cat=cat, **args))
        except BaseException:
            self.api.db.execute("ROLLBACK")
            raise
        self.api.db.execute("COMMIT" if result["ok"] else "ROLLBACK")
        self.assertIs(result["ok"], ok, result)
        return result

    def test_distances_room_motion_and_identity(self):
        self.play("sighting", uid="remote", x=123, z=123, sender="outdoors", ok=False)
        self.play("care", uid="missing", kind="pet", ok=False)
        p = self.api.poses["outdoors"]
        for k, v in (("room", "class"), ("x", float("nan")), ("y", 820), ("z", 5000),
                     ("x", None), ("x", True)):
            old, p[k] = p[k], v
            self.play("care", kind="pet", ok=False)
            p[k] = old
        self.assertFalse(self.state()["seen"])
        self.play("sighting", sender="nobody", area="real address", x=1, name="forged")
        self.assertEqual(self.state("guest")["marked"], self.now)
        self.assertEqual(len(self.api.events), 3)
        for _, topic, event in self.api.events:
            self.assertEqual(topic, "cats")
            self.assertEqual(event, {"type": "sighting", "cat": 24})
        state = json.dumps(self.game.state("remote"), ensure_ascii=False)
        for private in ("real address", "outdoors", "guest", "forged"):
            self.assertNotIn(private, state)
        self.now += cats.NOTICE_SECONDS - 1
        self.play("sighting", uid="guest", ok=False)
        self.now += 1
        self.play("sighting", uid="guest")
        self.assertEqual(self.state()["seen"], self.now - cats.NOTICE_SECONDS)

    def test_daily_growth_retention_and_paging(self):
        self.now = 21001 * 86400 - 28800 - 2
        for k in cats.DAILY:
            self.play("care", kind=k)
            self.play("care", kind=k, ok=False)
        self.assertEqual(self.state()["today"], 15)
        self.assertEqual(self.state()["helpers"], 1)
        self.assertEqual(self.state("guest")["today"], 0)
        self.play("care", "guest", kind="water")
        self.assertEqual(self.state()["helpers"], 2)
        self.assertEqual(len(self.state()["levels"]), 2)
        self.now += 2
        self.assertEqual(self.state()["today"], 0)
        self.assertEqual(self.state()["mine"], 4)
        for _ in range(17):
            for kind in cats.DAILY:
                self.play("care", kind=kind)
            self.now += 86400
        self.game = cats.Plugin(self.api)
        self.assertEqual(self.state()["helpers"], 2)
        self.assertEqual(self.state()["score"], 73)
        self.assertEqual(len(self.state()["levels"]), len(cats.LEVELS))
        days, opts = [], {}
        while True:
            result = self.play("history", uid="remote", **opts)
            days.extend(result["days"])
            if not result["more"]:
                break
            opts["before"] = days[-1][0]
        self.assertEqual(len(days), 18)
        self.assertEqual(days[-1], [21000, 5, 2, 15])
        self.assertEqual(sum(d[1] for d in days), 73)
        self.play("history", before=1 << 90, ok=False)

    def test_vote_count_after_switch_restart_and_expiry(self):
        self.play("nominate", "guest", name="三三", ok=False)
        self.play("care", kind="pet")
        self.play("nominate", "guest", name="三三")
        self.play("nominate", "guest", name="别称", ok=False)
        self.play("vote", "remote", name="三三")
        self.play("vote", "remote", name="三三", ok=False)
        self.assertEqual(dict(self.state()["poll"])["三三"], 2)
        first = self.state()["poll"][0][0]
        self.play("vote", "outdoors", name=first)
        self.play("vote", "remote", name=first)
        self.assertEqual(dict(self.state()["poll"])["三三"], 1)
        self.assertEqual(self.state("remote")["vote"], first)
        self.assertEqual(self.state("guest")["proposal"], "三三")
        self.assertEqual(self.state("remote")["proposal"], "")
        self.now += cats.POLL_SECONDS
        self.game = cats.Plugin(self.api)
        self.play("vote", name="三三", ok=False)
        self.game.tick(self.now)
        self.game.tick(self.now + 1)
        self.assertEqual(self.state()["name"], first)
        self.assertEqual(len([e for e in self.api.events if e[2]["type"] == "named"]), 3)
        self.game = cats.Plugin(self.api)
        self.play("nominate", name="三五", ok=False)
        self.assertEqual(self.state()["name"], first)

    def test_normalized_names_ties_shortlist_and_refresh(self):
        self.play("sighting")
        self.game.tick(self.now)
        self.play("nominate", name="Ｄｕｔ")
        self.play("nominate", "guest", name="DUT")
        self.assertEqual(dict(self.state()["poll"])["Dut"], 2)
        self.play("nominate", "guest", name="七七喵喵")
        self.assertEqual(self.state()["vote"], "Dut")
        for k, label in enumerate(("云云", "哞哞", "花卷", "翠翠")):
            self.play("nominate", str(k), name=label, ok=k < 2)
        self.assertEqual(len(self.state()["poll"]), cats.CANDIDATES)
        self.game.tick(self.now + 1)
        self.assertEqual(self.api.refreshes.count(()), 1)
        self.game.tick(self.now + 3)
        self.assertEqual(self.api.refreshes.count(()), 2)
        self.now += cats.POLL_SECONDS + 1
        self.game.tick(self.now)
        self.assertEqual(self.state()["name"], "Dut")
        # Include full shortlists and all current rows. One social refresh
        # carries a small summary, not the entire daily activity history.
        self.assertLess(len(json.dumps(self.game.state("guest"), ensure_ascii=False).encode()), 4096)

    def test_malformed_payloads_have_no_effect(self):
        self.play("sighting")
        base = self.state()
        for bad in (True, 0, -1, [24], 2**140, "24", 24.0, {}, None):
            self.play("sighting", cat=bad, ok=False)
        for bad in ("#@!", "加群囖", "1234", "hi\u200d", "<script>", "Admin", "", "甲", "九" * 120,
                    "七七\n三", [], None, 37):
            self.play("nominate", name=bad, ok=False)
        self.play("care", kind={}, ok=False)
        self.play("vote", name="不存在的", ok=False)
        self.play(["care"], ok=False)
        self.assertEqual(self.state(), base)


if __name__ == "__main__":
    unittest.main()
