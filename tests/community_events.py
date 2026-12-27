"""Python plug-in, calendar parity, anti-shortcut and two-client integration checks.

    python -B tests/community_events.py
The tests start a loopback-only server and use temporary databases.
"""
from datetime import datetime
import json
import math
from pathlib import Path
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import time
from types import SimpleNamespace
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import community_events as events


def when(s):
    return datetime.fromisoformat(s).replace(tzinfo=events.BEIJING).timestamp()


def position(p, action="idle"):
    return dict(x=p[0], z=p[1], y=p[2], room="", action=action)


class Campus:
    def __init__(self):
        self.db = sqlite3.connect(":memory:", isolation_level=None)
        self.db.row_factory = sqlite3.Row
        self.poses, self.messages, self.global_refreshes = {}, [], 0
        self.hidden = set()

    def refresh(self, *ids):
        self.global_refreshes += not ids

    def emit(self, uid, topic, **values):
        self.messages.append((uid, topic, values))

    def visible(self, viewer, uid):
        return uid in self.poses and uid not in self.hidden

    def pose(self, uid):
        return self.poses.get(uid)

    def profile(self, uid):
        return {"name": "同学" + uid, "id": uid, "private": 123}


class Calendar(unittest.TestCase):
    def test_boundaries(self):
        for key, start, end in (
            ("climb", "2027-01-01 00:00", "2027-01-02 00:00"),
            ("concert", "2028-02-29 20:00", "2028-02-29 21:00"),
            ("hunt", "2027-01-02 00:00", "2027-01-04 00:00"),
            ("study", "2027-07-01 00:00", "2027-07-15 00:00"),
            ("study", "2027-01-01 00:00", "2027-01-15 00:00"),
            ("fresh", "2027-09-01 00:00", "2027-10-01 00:00"),
            ("graduate", "2027-06-01 00:00", "2027-07-01 00:00"),
            ("snow", "2027-12-01 00:00", "2027-12-08 00:00"),
            ("newyear", "2027-12-31 23:30", "2028-01-01 00:15"),
        ):
            a, b = when(start), when(end)
            self.assertNotIn(key, events.windows(a - .01))
            self.assertEqual(events.windows(a)[key], (a, b))
            self.assertEqual(events.windows(b - .01)[key], (a, b))
            self.assertNotIn(key, events.windows(b))

    @unittest.skipUnless(shutil.which("node"), "Node is needed for the offline date parity test.")
    def test_same_offline_calendar_and_course(self):
        # Test the production JS directly, with no test API in the game build.
        source = (ROOT / "src" / "events.js").read_text("utf8")
        key = "return {initialize,page,mount,unmount,tick"
        self.assertIn(key, source)
        source = source.replace(key, "return {liveAt,gates,nextOpening,initialize,page,mount,unmount,tick", 1)
        source = "const floor=Math.floor;\n" + source + """
const times=JSON.parse(require('fs').readFileSync(0,'utf8'));
const calls=[];
function openPage(key){calls.push(key)}
function enterRoom(room,stop,travel){calls.push([room,stop,travel])}
for(const key of ['hunt','bridge','study'])eventsUI.action('events-join',key);
require('node:assert/strict').deepEqual(calls,['cats','bridgegame',['read','bo',true],'focus']);
for(const t of times){
 const active=eventsUI.liveAt(t);
 for(const k of ['concert','climb','study','fresh','graduate','snow','newyear']){
  if(active[k])continue;
  const first=eventsUI.nextOpening(k,t);
  if(!(first>t)||eventsUI.liveAt(first)[k]?.[0]!==first)throw Error('next opening '+k+' '+t);
 }
}
console.log(JSON.stringify([eventsUI.gates,times.map(eventsUI.liveAt)]));
"""
        values = [when("2026-12-20") + i*86400 + j for i in range(820)
                  for j in (0, 901, 71999, 72000, 75599, 75600, 84600)]
        with tempfile.TemporaryDirectory() as folder:
            script = Path(folder)/"calendar.cjs"
            script.write_text(source, encoding="utf8")
            gates, windows = json.loads(subprocess.check_output(
                ["node", str(script)], input=json.dumps(values).encode(), timeout=30))
        self.assertEqual(gates, [list(p) for p in events.GATES])
        for n, w in zip(values, windows):
            self.assertEqual(w, {k: list(v) for k, v in events.windows(n).items()})


class Activities(unittest.TestCase):
    def setUp(self):
        self.api = Campus()
        self.addCleanup(self.api.db.close)
        self.now = when("2027-01-01 19:59:59")
        frozen = patch.object(events, "time", SimpleNamespace(time=lambda: self.now))
        frozen.start()
        self.addCleanup(frozen.stop)
        self.e = events.Plugin(self.api)

    def send(self, key, op, ok=True, uid="A", **kw):
        r = self.e.act(uid, dict(key=key, op=op, **kw))
        self.assertIs(r["ok"], ok, str(r))
        return r

    def test_climb_and_replay(self):
        pts = events.GATES
        self.api.poses["A"] = position(pts[0], "bike")
        self.send("climb", "start")
        self.now += 4
        self.e.move("A", position(pts[-1], "bike"), self.now)
        self.send("climb", "finish", False, time=1000)
        self.assertEqual(self.e.state("A")["boards"]["climb"]["players"], 0)
        for speed in (12, 10):
            self.now += 2
            started = self.send("climb", "start")
            self.now = started["go"]
            for a, b in zip(pts, pts[1:]):
                n = math.ceil(math.dist(a[:2], b[:2]) / (speed * .125))
                for j in range(1, n + 1):
                    sample = [x + (y-x)*j/n for x, y in zip(a, b)]
                    self.now += .125
                    self.e.move("A", position(sample, "bike"), self.now)
            result = self.send("climb", "finish", time=1, score=1)
            self.assertGreater(result["time"], 37000)
            self.send("climb", "finish", False)
        self.assertGreater(result["time"], result["mine"][0])
        self.assertEqual(result["mine"][1], 2)
        saved = events.Plugin(self.api).state("A")
        self.assertEqual(saved["boards"]["climb"]["mine"], tuple(result["mine"]))

    def test_reordered_cleanup(self):
        self.api.poses["A"] = position(events.SEATS)
        self.now += 2
        earlier = self.send("concert", "start")["now"]
        self.now += 1
        current = self.send("concert", "start")["now"]
        self.now += 2.5
        self.send("concert", "leave", False, joined=earlier)
        self.send("concert", "tap", False, joined=earlier, i=0)
        self.send("concert", "tap", joined=current, i=0)
        self.send("concert", "leave", joined=current)
        self.assertNotIn("A", self.e.sessions)

    def test_concert(self):
        self.api.poses["A"] = position(events.SEATS)
        self.send("concert", "start", False)
        self.now += 2
        self.send("concert", "start")
        self.now += .9
        self.send("concert", "tap", False, i=0)
        self.now += 1.6
        for i in range(16):
            r = self.send("concert", "tap", i=i, points=1e9)
            self.assertEqual(r["hits"], i+1)
            self.send("concert", "tap", False, i=i)
            self.now += 1.25
        self.send("concert", "tap", False, i=16)
        snapshot = self.e.state("B")
        self.assertEqual(snapshot["boards"]["concert"]["top"], [["同学A", 16, False]])
        self.api.hidden.add("A")
        snapshot = self.e.state("B")
        self.assertEqual(snapshot["boards"]["concert"]["top"], [["匿名同学", 16, False]])
        self.assertLess(len(json.dumps(snapshot, ensure_ascii=False).encode()), 4096)
        self.now += 3600
        self.send("concert", "tap", False, i=15)
        self.e.tick(self.now)
        self.assertNotIn("concert", self.e.state("A")["active"])
        self.assertNotIn("A", self.e.sessions)

    def test_gown_and_club(self):
        for key, date in (("fresh", "2027-09-02"), ("graduate", "2027-06-04")):
            self.now = when(date)
            self.api.poses["A"] = position(events.DESK)
            self.send(key, "start")
            self.now += 1
            self.send(key, "toss", False)
            self.send(key, "collect")
            self.now += 6
            self.api.poses["A"] = position(events.STAGE)
            if key == "fresh":
                self.send(key, "club", False, i=2, answer=1)
                self.send(key, "club", False, i=True, answer=0)
                self.send(key, "club", False, i=1, answer=1)
                self.send(key, "club", i=1, answer=0)
            else:
                self.send(key, "toss")
            self.assertEqual(self.e.state("A")["boards"][key]["score"], 1)
            self.send(key, "collect", False)
            self.send(key, "leave")

    def test_wishes_cross_midnight(self):
        self.now = when("2026-12-31 23:38:02")
        self.api.poses["A"] = position(events.SQUARE)
        self.send("newyear", "start")
        self.now += 1300
        self.e.tick(self.now)
        self.send("newyear", "wish", False, i=-1)
        self.send("newyear", "wish", i=1)
        self.send("newyear", "wish", False, i=2)
        self.assertEqual(self.e.state("B")["boards"]["newyear"]["teams"], [0, 1, 0, 0])
        self.send("newyear", "leave")
        self.now += 22
        self.assertEqual(self.send("newyear", "start")["mine"], [1, 0, 1])
        self.now = when("2027-01-01 00:15:00")
        self.assertTrue(self.send("newyear", "wish", False, i=2)["expired"])
        self.assertEqual(self.e.state("A")["boards"]["newyear"]["score"], 1)
        self.now = when("2027-12-31 23:30:00")
        self.assertEqual(self.send("newyear", "start")["mine"], [0, 0, -1])
        self.assertEqual(self.e.state("B")["boards"]["newyear"]["score"], 0)

    def test_late_registration(self):
        self.now = when("2027-01-01 23:59:58")
        self.api.poses["A"] = position(events.GATES[0], "bike")
        self.send("climb", "start")
        self.now += 2
        self.assertTrue(self.send("climb", "finish", False)["expired"])
        self.assertTrue(self.send("climb", "start", False)["expired"])
        self.e.tick(self.now)
        self.assertFalse(self.e.sessions)
        self.assertNotIn("climb", self.e.state("A")["boards"])
        # Saturday is a link to the existing local album, with no server game.
        self.assertIn("hunt", self.e.state("A")["active"])
        self.send("hunt", "start", False)
        self.assertNotIn("hunt", self.e.state("A")["boards"])

    def test_snow_consent_and_shared_progress(self):
        self.now = when("2027-12-02 12:15")
        for uid, z in zip("ABC", (59, 45, 45)):
            self.api.poses[uid] = position((-3, z, 0))
        for uid in "AB":
            self.send("snow", "start", uid=uid)
        for _ in range(3):
            self.now += 1
            for uid in "AB":
                self.send("snow", "roll", uid=uid)
        self.assertEqual(self.e.state("C")["boards"]["snow"]["aux"], 6)
        self.now += 1
        r = self.send("snow", "throw", i=1)
        self.assertEqual(r["hit"], 2)
        self.assertEqual(self.api.messages, [("B", "events", dict(type="ball", team=0, lane=1, hit=True))])
        self.api.hidden.add("A")
        self.now += 1
        self.assertLess(self.send("snow", "throw", i=1)["hit"], 2)
        self.assertEqual(len(self.api.messages), 1)
        for payload in (None, [], {}, {"op": []}, {"key": []}, {"key": "snow", "op": "throw", "i": True}):
            self.assertFalse(self.e.act("A", payload)["ok"])
        self.e.tick(self.now)
        self.e.tick(self.now + .1)
        self.assertEqual(self.api.global_refreshes, 1)


class Network(unittest.TestCase):
    def test_two_students(self):
        from network_world import Student, server, wait
        with tempfile.TemporaryDirectory() as td:
            file = Path(td) / "index.html"
            file.write_text("<!doctype html><head></head>", encoding="utf8")
            with server(file, modules=("events",)) as host:
                module = sys.modules["community_events"]
                plugin = host.social.extensions["events"]
                real_tick = plugin.tick
                real, start = time.monotonic(), when("2027-06-03 10:00")
                clock = lambda: start + time.monotonic() - real
                # Keep the host's expiry sweep on the same clock as admissions,
                # including on machines whose wall clock is past June 2027.
                with patch.object(module, "time", SimpleNamespace(time=clock)), \
                        patch.object(plugin, "tick", lambda _: real_tick(clock())):
                    a, b = Student(host), Student(host)
                    try:
                        a.move(name="毕业生", **position(events.DESK))
                        b.move(name="同窗", **position(events.SQUARE))
                        a.act("events", key="graduate", op="start")
                        wait(lambda: "graduate" in b.social.get("events", {}).get("active", {}))
                        time.sleep(.34)
                        a.act("events", key="graduate", op="collect")
                        a.move(name="毕业生", **position(events.STAGE))
                        time.sleep(.34)
                        a.act("events", key="graduate", op="toss")
                        wait(lambda: b.social.get("events", {}).get("boards", {}).get("graduate", {}).get("score") == 1)
                        payload = json.dumps(b.social["events"])
                        self.assertNotIn(a.uid, payload)
                        self.assertNotIn("毕业生", payload)
                        self.assertFalse(host.social._errors)
                    finally:
                        a.close()
                        b.close()


if __name__ == "__main__":
    unittest.main()
