"""Real SQLite, game identity, pose and dorm operations. No network required.

Run with python -B tests/community_dorm.py from the project root.
"""
from __future__ import annotations

import json
from pathlib import Path
import secrets
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import room
from social import Community


class Roommates(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.path = Path(temp.name) / "community.sqlite"
        self.keys = {i: secrets.token_hex(32) for i in range(10)}
        self.now = 1801581693
        clock = patch("time.time", lambda: self.now)
        clock.start()
        self.addCleanup(clock.stop)
        self.start()

    def start(self):
        self.host = Community(self.path, modules=("dorm",), campus_visits=True)
        self.d = self.host.extensions["dorm"]
        self.students = {}
        for i in range(8):
            self.connect(i)

    def tearDown(self):
        self.assertFalse(self.host._errors)
        self.host.close()

    def advance(self, seconds):
        self.now += seconds
        self.d.tick(self.now)

    def connect(self, i):
        player = room.Player("127.0.0.1", secrets.token_hex(16))
        self.assertEqual(self.host.join(player, self.keys[i]), 200)
        self.students[i] = player
        self.move(i)

    def uid(self, i):
        return self.students[i].uid

    def move(self, i, indoor=False, expected=204):
        data = dict(name="同学" + str(i), title="", color=i, room="dorm" if indoor else "",
                    x=6300 if indoor else -390, y=0, z=2, yaw=1, action="idle", role="毕业生")
        pose = room.decode_pose(json.dumps(data).encode(), self.uid(i), world=True)
        self.assertIsNotNone(pose)
        self.assertEqual(self.host.update(self.students[i], pose), expected)

    def act(self, i, op, success=True, **data):
        result = self.host.act(self.students[i], "dorm", dict(data, op=op))
        self.assertIs(result["ok"], success, result)
        if success:
            self.assertEqual(result["dorm"], self.state(i))
            return result["dorm"]
        return result["message"]

    def state(self, i):
        return self.d.state(self.uid(i))

    def join(self, i, slot=-1):
        code = self.state(0)["home"]["code"]
        record = self.act(i, "request", code=code, kind="join", slot=slot)["sent"][0]
        self.act(0, "respond", ticket=record["ticket"], accept=True)

    def enter(self, i, visit=False):
        self.act(i, "entry", visit=visit)
        self.move(i, True)

    def test_four_residents_reunite_after_five_years(self):
        code = self.act(0, "create")["home"]["code"]
        self.join(1)
        self.join(2, 3)
        self.join(3, 2)
        self.assertEqual([self.state(i)["slot"] for i in range(4)], [0, 1, 3, 2])
        self.act(2, "decorate", key="frame", item="portrait", revision=4, buy=True)
        self.act(1, "decorate", key="lighting", item="evening", revision=5, buy=True)
        self.act(4, "request", False, code=code, kind="join")
        self.act(1, "create", False)
        self.act(1, "seat", False, slot=1)
        for i in range(4):
            self.enter(i)
            self.act(i, "seat", False, slot=(i+2) % 4 if i < 2 else 0)
            self.act(i, "seat", slot=self.state(i)["slot"])
        self.assertEqual(self.state(0)["home"]["reunions"], 1)
        self.act(1, "seat", slot=-1)
        self.act(1, "seat", slot=1)
        self.assertEqual(self.state(0)["home"]["reunions"], 1)
        uid = self.uid(2)
        self.host.close()
        self.now += 5 * 365 * 86400
        self.start()
        self.assertEqual(uid, self.uid(2))
        self.assertEqual(self.state(2)["home"]["code"], code)
        self.assertEqual(self.state(2)["home"]["seats"], [])
        self.assertEqual(self.state(2)["slot"], 3)
        self.assertEqual(self.state(2)["home"]["members"][3]["decor"]["frame"], "portrait")
        self.assertEqual(self.state(1)["home"]["decor"]["lighting"], "evening")
        self.assertEqual(self.state(2)["balance"], 108)
        self.assertNotIn("frame.portrait", self.state(1)["owned"])
        self.assertIn("lighting.evening", self.state(2)["owned"])
        for i in range(4):
            self.enter(i)
            self.act(i, "seat", slot=self.state(i)["slot"])
        self.assertEqual(self.state(0)["home"]["reunions"], 2)

    def test_no_lost_update_and_no_double_charge(self):
        self.act(0, "create")
        self.join(1)
        data = dict(key="chair", item="cloud", slot=1, uid=self.uid(1), price=-9000)
        self.act(0, "decorate", False, **data, revision=2)
        self.act(0, "decorate", False, **data, revision=2, buy=1)
        state = self.act(0, "decorate", **data, revision=2, buy=True)
        self.assertEqual(state["balance"], 82)
        self.assertEqual(state["home"]["members"][0]["decor"], {"chair": "cloud"})
        self.assertEqual(state["home"]["members"][1]["decor"], {})
        self.act(0, "decorate", False, **data, revision=2, buy=True)
        self.assertEqual(self.act(0, "decorate", **data, revision=3, buy=True)["balance"], 82)
        self.assertEqual(self.state(1)["owned"], [])
        self.act(1, "decorate", key="rug", item="garden", revision=4, buy=True)
        self.assertEqual(self.state(0)["home"]["decor"], {"rug": "garden"})
        self.assertIn("rug.garden", self.state(0)["owned"])
        self.act(0, "decorate", key="rug", item="garden", revision=5)
        self.assertEqual(self.state(0)["balance"], 82)
        self.act(1, "decorate", key="curtain", item="jade", revision=6, buy=True)
        self.act(1, "decorate", key="chair", item="cloud", revision=7, buy=True)
        self.act(1, "decorate", False, key="chair", item="bay", revision=8, buy=True)
        self.assertEqual(self.state(1)["balance"], 10)
        self.assertEqual(self.act(1, "claim")["balance"], 22)
        self.act(1, "claim", False)
        self.advance(86400)
        self.assertEqual(self.act(1, "claim")["balance"], 34)
        self.host.close()
        self.start()
        self.assertIn("chair.cloud", self.state(0)["owned"])
        self.assertEqual(self.state(1)["balance"], 34)
        self.assertEqual(self.state(1)["home"]["decor"]["curtain"], "jade")

    def test_invitation_needs_consent_and_scopes(self):
        code = self.act(0, "create")["home"]["code"]
        self.act(2, "create")
        self.enter(0)
        self.enter(2)
        self.assertFalse(self.host._scope_ok(self.uid(0), self.uid(2)))
        self.move(1, True, 423)
        self.act(1, "entry", False, visit=True)
        ticket = self.act(0, "invite", target=self.uid(1))["sent"][0]["ticket"]
        self.act(0, "respond", False, ticket=ticket, accept=True)
        self.act(2, "respond", False, ticket=ticket, accept=True)
        self.act(1, "respond", ticket=ticket, accept=True)
        self.assertFalse(self.d.scope(self.uid(1)))
        self.enter(1, visit=True)
        self.assertTrue(self.host._scope_ok(self.uid(0), self.uid(1)))
        self.assertFalse(self.host._scope_ok(self.uid(2), self.uid(1)))
        self.assertNotIn(code, str(self.state(1)))
        self.assertNotIn("guests", self.state(1)["visit"])
        self.act(1, "seat", False, slot=0)
        ticket = self.state(0)["home"]["guests"][0]["ticket"]
        self.act(2, "revoke", False, ticket=ticket)
        self.act(0, "revoke", ticket=ticket)
        self.move(1, True, 423)
        self.assertFalse(self.state(1)["active"])

    def test_meet_ignores_previous_campus_pose_during_admission(self):
        self.act(0, "create")
        self.join(1)
        viewer = self.students[1]
        target = dict(target=self.uid(0), enterDorm=True)
        self.assertEqual(self.host.act(viewer, "meet", target)["pos"]["room"], "")
        self.act(0, "entry")
        stale = self.host.act(viewer, "meet", target)
        self.assertFalse(stale["ok"])
        self.assertNotIn("pos", stale)
        self.assertFalse(self.state(1)["active"])
        self.move(0, True)
        fresh = self.host.act(viewer, "meet", target)
        self.assertEqual(fresh["pos"]["room"], "dorm")
        self.assertEqual(fresh["dorm"]["active"], "home")

    def test_meet_requires_both_location_sharing_and_dorm_access(self):
        self.act(0, "create")
        self.join(1)
        self.act(2, "create")
        self.enter(0)
        self.enter(2)
        host, viewer, other = (self.students[i] for i in range(3))

        def can_meet():
            snapshot = self.host.state(viewer)
            person = next((c for c in snapshot["people"] if c["id"] == host.uid), {})
            self.assertNotIn(host.uid, snapshot["openVisits"])
            self.assertFalse({"x", "z", "room", "rid", "code"} & person.keys())
            return person.get("canMeet", False)

        def denied(peer, **data):
            result = self.host.act(peer, "meet", dict(data, target=host.uid))
            self.assertFalse(result["ok"], result)
            self.assertNotIn("pos", result)
            self.assertNotIn("dorm", result)

        self.assertTrue(can_meet())
        self.assertFalse(self.state(1)["active"])
        denied(viewer)  # old client, no explicit admission
        denied(other, enterDorm=True, visit=True, rid=self.d.scope(host.uid))
        self.assertNotEqual(self.d.scope(host.uid), self.d.scope(other.uid))
        for user, option, value in ((host, "strangers", False), (host, "invisible", True),
                                    (viewer, "invisible", True)):
            self.assertTrue(self.host.act(user, "privacy", {option: value})["ok"])
            self.assertFalse(can_meet())
            denied(viewer, enterDorm=True)
            self.assertTrue(self.host.act(user, "privacy", {option: not value})["ok"])
        result = self.host.act(viewer, "meet", dict(target=host.uid, enterDorm=True))
        self.assertEqual(result["dorm"]["active"], "home")
        self.assertEqual(result["pos"]["id"], host.uid)
        self.assertEqual(self.host.chat(viewer, "切换中"), 423)
        self.move(1, True)
        self.assertTrue(self.host._scope_ok(viewer.uid, host.uid))
        self.assertFalse(self.host._scope_ok(viewer.uid, other.uid))
        self.assertTrue(self.host.act(viewer, "meet", dict(target=host.uid))["ok"])
        self.assertTrue(self.host.act(host, "block", dict(target=viewer.uid, blocked=True))["ok"])
        self.assertFalse(can_meet())
        denied(viewer, enterDorm=True)

    def test_meeting_switch_releases_desk_and_rechecks_visitor_pass(self):
        self.act(0, "create")
        self.join(1)
        self.act(2, "create")
        for i in (0, 1, 2):
            self.enter(i)
        self.act(1, "seat", slot=1, turned=True)
        visitor = self.students[1]
        invite = self.act(2, "invite", target=visitor.uid)["sent"][0]
        meet = dict(target=self.uid(2), enterDorm=True)
        self.assertFalse(self.host.act(visitor, "meet", meet)["ok"])
        self.assertEqual(self.state(0)["home"]["turned"], [1])
        self.act(1, "respond", ticket=invite["ticket"], accept=True)
        guest = self.host.act(visitor, "meet", meet)
        self.assertEqual(guest["dorm"]["active"], "visit")
        self.assertNotIn("code", guest["dorm"]["visit"])
        self.assertIsNone(visitor.pose)
        self.assertFalse(self.state(0)["home"]["seats"])
        self.assertFalse(self.state(0)["home"]["turned"])
        self.move(1, True)
        self.assertTrue(self.host._scope_ok(visitor.uid, self.uid(2)))
        back = self.host.act(visitor, "meet", dict(target=self.uid(0), enterDorm=True))
        self.assertEqual(back["dorm"]["active"], "home")
        self.move(1, True)
        self.assertTrue(self.host._scope_ok(visitor.uid, self.uid(0)))
        self.now = self.state(1)["passUntil"]  # before the cleanup tick
        self.assertFalse(self.host.act(visitor, "meet", meet)["ok"])
        self.assertEqual(self.state(1)["active"], "home")

    def test_residents_visiting_another_room(self):
        self.act(0, "create")
        self.act(4, "create")
        self.enter(4)
        self.act(4, "seat", slot=0, turned=True)
        ticket = self.act(0, "invite", target=self.uid(4))["sent"][0]["ticket"]
        self.act(4, "respond", ticket=ticket, accept=True)
        self.act(4, "entry", False, visit=True)
        self.act(4, "exit")
        self.assertEqual(self.state(4)["home"]["turned"], [])
        self.enter(4, visit=True)
        self.assertEqual(self.state(4)["active"], "visit")
        self.act(4, "decorate", False, key="poster", item="cat", revision=1)
        self.act(4, "seat", False, slot=0)
        self.act(4, "endVisit")
        self.move(4, True, 423)
        self.enter(4)
        self.assertEqual(self.state(4)["active"], "home")
        self.act(4, "seat", slot=0)
        self.assertEqual(self.state(4)["home"]["turned"], [])

    def test_reconnect_limits_block_and_expiry(self):
        code = self.act(0, "create")["home"]["code"]
        t = self.act(1, "request", kind="visit", code=code)["sent"][0]["ticket"]
        self.advance(601)
        self.act(0, "respond", False, ticket=t, accept=True)
        for actor in [1, 2, 3, 4]:
            t = self.act(actor, "request", kind="visit", code=code)["sent"][0]["ticket"]
            self.act(0, "respond", ticket=t, accept=True)
            self.enter(actor, visit=True)
        t = self.act(5, "request", kind="visit", code=code)["sent"][0]["ticket"]
        self.act(0, "respond", False, ticket=t, accept=True)
        self.host.leave(self.students[1])
        self.advance(22)
        self.connect(1)
        self.move(1, True)
        self.advance(1)
        self.assertTrue(self.d.scope(self.uid(1)))
        self.host.leave(self.students[2])
        self.advance(31)
        self.connect(2)
        self.move(2, True, 423)
        self.assertFalse(self.state(2)["passUntil"])
        self.assertTrue(self.host.act(self.students[0], "block", dict(target=self.uid(3), blocked=True))["ok"])
        self.move(3, True, 423)
        self.advance(1)
        self.assertFalse(self.state(3)["passUntil"])
        self.advance(3600)
        self.move(4, True, 423)
        self.assertFalse(self.state(0)["home"]["guests"])

    def test_handling_competing_applications_and_surrender(self):
        code = self.act(0, "create", slot=3)["home"]["code"]
        t1, t2 = [self.act(i, "request", code=code, slot=2, kind="join")["sent"][0]["ticket"] for i in [1, 2]]
        self.act(0, "respond", ticket=t1, accept=True)
        self.act(0, "respond", False, ticket=t2, accept=True)
        self.act(2, "respond", ticket=t2, accept=False)
        self.assertEqual([m["slot"] for m in self.state(0)["home"]["members"]], [2, 3])
        self.act(1, "depart", False, code=code)
        self.act(1, "depart", False, code="WRONG", confirm=True)
        self.act(1, "depart", code=code, confirm=True)
        self.assertIsNone(self.state(1)["home"])
        self.assertNotEqual(self.state(0)["home"]["code"], code)
        self.act(2, "request", False, kind="join", code=code)

    def test_strict_inputs_and_request_rate(self):
        for value in (None, False, True, -2, 4.0, 55, [], {}, "0"):
            self.act(0, "create", False, slot=value)
        code = self.act(0, "create")["home"]["code"]
        for value in (None, [], {}, "unknown", "constructor", "unknown.item"):
            self.act(0, "decorate", False, key=value, item="mint", buy=True, revision=1)
        for _ in range(6):
            self.act(1, "request", False, kind="join", code="WRONG")
        self.assertIn("分钟", self.act(1, "request", False, kind="join", code=code))
        self.advance(61)
        self.join(1)
        self.assertTrue(self.host.act(self.students[0], "privacy", dict(invisible=True))["ok"])
        self.assertNotIn(self.uid(0), str(self.state(1)))
        self.act(0, "invite", False, target=self.uid(2))
        self.assertLess(len(json.dumps(self.state(1)).encode()), 4096)


if __name__ == "__main__":
    unittest.main()
