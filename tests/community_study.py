"""Run from the project root: python -B tests/community_study.py."""
from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import sqlite3
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import community_study as study


class Host:
    def __init__(self):
        self.db = sqlite3.connect(":memory:", isolation_level=None)
        self.db.row_factory = sqlite3.Row
        self.inside = {"me": "read", "you": "read", "other": "future"}
        self.hidden = set()
        self.no_invites = set()
        self.events = []
        self.refreshes = []

    def emit(self, uid, topic, **fields):
        self.events.append((uid, topic, fields))

    def refresh(self, *args):
        self.refreshes.append(args)

    def online(self):
        return self.inside.keys()

    def pose(self, uid):
        return {"room": self.inside[uid]} if uid in self.inside else None

    def visible(self, a, b):
        return b in self.inside and b not in self.hidden

    def allowed(self, a, b):
        return b not in self.no_invites

    def friends(self, a, b):
        return {a, b} == {"me", "you"}


class Studying(unittest.TestCase):
    def setUp(self):
        self.host = Host()
        self.addCleanup(self.host.db.close)
        self.start = self.now = datetime(2027, 1, 3, 12, tzinfo=timezone.utc).timestamp()
        clock = patch.object(study.time, "time", lambda: self.now)
        clock.start()
        self.addCleanup(clock.stop)
        self.p = study.Plugin(self.host)

    def advance(self, seconds):
        self.now += seconds
        self.p.tick(self.now)

    def begin(self, seat=1, uid="me", room="read"):
        return self.p.act(uid, dict(op="start", seat=seat, room=room, due=0, start=0, id="fake"))

    def test_all_seats(self):
        for room, count in study.ROOMS.items():
            for seat in range(1, count + 1):
                uid = f"{room}_{seat:02d}-012345678"
                self.host.inside[uid] = room
                self.assertTrue(self.begin(seat, uid, room)["ok"])
        self.assertEqual(self.begin(1)["code"], "taken")
        state = self.p.state("me")
        self.assertLess(len(json.dumps(state, separators=(",", ":"))), 4096)
        self.assertEqual({k: len(v) for k, v in state["busy"].items()}, study.ROOMS)
        self.assertTrue(all(not uid for _, uid in state["busy"]["lingread"]))
        self.assertTrue(all(uid for _, uid in state["busy"]["read"]))
        self.advance(1)
        self.assertEqual(sum(not x for x in self.host.refreshes), 1)
        self.advance(1499)
        self.assertEqual(len(self.p.state("me")["busy"]["read"]), 0)
        self.assertEqual(self.p.state("me")["exam"]["completed"], 36)

    def test_identity_seat_and_time_validation(self):
        for seat in [0, -1, 4.0, True, 37, "2", {}, None]:
            self.assertEqual(self.begin(seat)["code"], "bad")
        for room in ["museum", "__proto__", [], None]:
            self.assertEqual(self.begin(room=room)["code"], "bad")
        self.assertEqual(self.begin(uid="other")["code"], "walk")
        timer = self.begin()["mine"]
        self.assertEqual(timer["start"], self.start)
        self.assertEqual(timer["due"], self.start + 1500)
        self.assertNotEqual(timer["id"], "fake")
        self.assertEqual(self.begin()["mine"], timer)
        self.assertEqual(self.begin(2)["code"], "active")
        self.assertEqual(self.begin(1, "you")["code"], "taken")
        for op in ("stop", "sit", "rise", "invite"):
            self.assertFalse(self.p.act("you", dict(op=op, id=timer["id"], room="read", seat=4))["ok"])
        self.assertEqual(self.p.mine("me"), timer)

    def test_pause_reseat_cancel(self):
        reading = self.begin()["mine"]
        self.advance(44)
        r = self.p.act("me", dict(op="rise", id=reading["id"]))
        self.assertIsNone(r["mine"]["seat"])
        self.assertTrue(self.begin(1, "you")["ok"])
        self.host.inside["me"] = "future"
        s = self.p.act("me", dict(op="sit", id=reading["id"], room="future", seat=3))
        self.assertEqual(s["mine"]["due"], reading["due"])
        self.assertEqual(s["mine"]["seat"], 3)
        old = self.p.act("me", dict(op="rise", id=reading["id"], room="read", seat=1))
        self.assertEqual(old["mine"], s["mine"])
        self.assertTrue(self.p.act("me", dict(op="stop", id=reading["id"]))["ok"])
        self.advance(1500)
        self.assertFalse(self.p.state("me")["done"])
        self.assertEqual(self.p.state("me")["exam"]["completed"], 1)

    def test_privacy_and_invitation_consent(self):
        value = self.begin()["mine"]
        invite = dict(op="invite", id=value["id"], target="you")
        self.assertFalse(self.p.act("me", dict(invite, target="other"))["ok"])
        self.assertEqual(self.p.state("you")["busy"]["read"], [[1, "me"]])
        for key in ("other",):
            self.assertEqual(self.p.state(key)["busy"]["read"], [[1, ""]])
        for values in [self.host.hidden, self.host.no_invites]:
            values.add("you")
            self.assertFalse(self.p.act("me", invite)["ok"])
            values.clear()
        self.assertTrue(self.p.act("me", invite)["ok"])
        self.assertFalse(self.p.act("me", invite)["ok"])
        self.assertEqual(self.host.events, [("you", "study", {"type": "invite"})])
        offer = self.p.state("you")["inbox"][0]
        self.assertNotIn(value["id"], json.dumps(self.p.state("you")))
        self.assertEqual(offer["room"], "read")
        accept = dict(op="reply", id=offer["id"], accept=True)
        self.host.hidden.add("me")
        self.assertEqual(self.p.state("you")["busy"]["read"], [[1, ""]])
        self.assertFalse(self.p.state("you")["inbox"])
        self.assertFalse(self.p.act("you", accept)["ok"])
        self.host.hidden.clear()
        self.assertFalse(self.p.act("other", accept)["ok"])
        self.assertTrue(self.p.act("you", accept)["ok"])
        self.assertFalse(self.p.act("you", accept)["ok"])
        self.assertIsNone(self.p.mine("you"))
        self.advance(6)
        self.assertTrue(self.p.act("me", invite)["ok"])
        self.advance(study.INVITE_LIFE)
        self.assertFalse(self.p.state("you")["inbox"])

    def test_host_restart_and_receipt(self):
        timer = self.begin()["mine"]
        self.advance(1450)
        self.p = study.Plugin(self.host)
        self.advance(49.999)
        self.assertFalse(self.p.state("me")["done"])
        self.advance(.002)
        self.assertEqual(self.p.state("me")["done"], [timer["id"]])
        self.p = study.Plugin(self.host)
        self.advance(1521)
        self.assertIsNone(self.p.mine("me"))
        self.assertEqual(self.p.state("me")["done"], [timer["id"]])
        self.assertFalse(self.p.state("you")["done"])
        for uid in ("you", "me", "me"):
            self.assertTrue(self.p.act(uid, dict(op="ack", id=timer["id"]))["ok"])
            self.assertEqual(bool(self.p.state("me")["done"]), uid == "you")
        self.assertEqual(self.p.state("you")["exam"], {"term": "202701", "completed": 1})

    def test_background_and_disconnect(self):
        timer = self.begin()["mine"]
        self.host.inside.pop("me")
        self.p.leave("me")
        self.advance(study.GRACE - 1)
        self.assertEqual(self.begin(1, "you")["code"], "taken")
        self.host.inside["me"] = "read"
        self.advance(.5)
        self.advance(60)
        self.assertEqual(self.p.mine("me"), timer)
        self.host.inside.pop("me")
        self.p.leave("me")
        self.advance(study.GRACE + 1)
        self.assertIsNone(self.p.mine("me")["seat"])
        self.assertTrue(self.begin(1, "you")["ok"])
        self.advance(1200)
        self.assertEqual(self.p.state("me")["done"], [timer["id"]])
        self.assertEqual(self.p.state("you")["busy"]["read"], [[1, "you"]])

    def test_throttled_rise_does_not_block_seat(self):
        poses = {"me": {"room": "read", "studying": True}, "you": {"room": "read"}}
        self.host.pose = poses.get
        timer = self.begin()["mine"]
        self.advance(90)
        poses["me"]["studying"] = False
        self.advance(.5)
        self.assertEqual(self.p.state("you")["busy"]["read"], [[1, ""]])
        self.advance(study.RISE_GRACE - .01)
        poses["me"]["studying"] = True
        self.advance(.5)
        self.assertEqual(self.p.mine("me"), timer)
        poses["me"]["studying"] = False
        self.advance(1)
        self.advance(study.RISE_GRACE)
        self.assertIsNone(self.p.mine("me")["seat"])
        self.assertEqual(self.p.mine("me")["due"], timer["due"])
        self.assertTrue(self.begin(1, "you")["ok"])
        self.advance(timer["due"] - self.now + .5)
        self.assertEqual(self.p.state("me")["done"], [timer["id"]])

    def test_term_boundary_china_standard_time(self):
        tz = timezone(timedelta(hours=8))
        for month in (1, 7):
            day = datetime(2027, month, 1, tzinfo=tz)
            self.assertFalse(study.exam_term(day.timestamp() - 1))
            self.assertEqual(study.exam_term(day.timestamp()), f"2027{month:02d}")
            self.assertTrue(study.exam_term((day + timedelta(days=14)).timestamp() - 1))
            self.assertFalse(study.exam_term((day + timedelta(days=14)).timestamp()))


if __name__ == "__main__":
    unittest.main()
