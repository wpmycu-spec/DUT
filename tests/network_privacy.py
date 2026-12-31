"""Routine same-world privacy and restart checks. No sockets or browser needed.

python3 -B tests/network_privacy.py
"""
from __future__ import annotations

from pathlib import Path
import secrets
import tempfile
from unittest.mock import patch

from network_perf import room, social


def enter(world, key, name, x=0, **profile):
    player = room.Player("127.0.0.1", secrets.token_hex(16))
    assert world.join(player, key) == 200
    move(world, player, name, x, **profile)
    return player


def move(world, player, name, x=0, **profile):
    pose = dict(name=name, title="凌水新同学", color=2, room="", x=x, y=2, z=0, yaw=0,
                action="idle", area="主楼广场", activity="校园漫游", **profile)
    data = room.decode_pose(social.encode(pose), "campus_sample", world=True)
    assert data and world.update(player, data) == 204


def act(world, player, cmd, *, ok=True, **data):
    reply = world.act(player, cmd, data)
    assert reply["ok"] is ok, (cmd, reply)
    return reply


def respond(world, player, accept):
    incoming = world.state(player)["inbox"]
    assert len(incoming) == 1
    return act(world, player, "respond", id=incoming[0]["id"], accept=accept)


def flush(world):
    world._next_tick = world._next_flush = 0
    world.tick()
    world.publish()


def public_campus():
    with patch.object(social.time, "monotonic", return_value=1000) as clock:
        world = social.Community(":memory:", modules=(), campus_visits=True)
        try:
            key = secrets.token_hex(32)
            a = enter(world, secrets.token_hex(32), "甲")
            b = enter(world, key, "乙", 593)
            flush(world)
            assert not a.packet and a.beacons[b.uid] == [593, 2, 0]
            assert world.state(a)["openVisits"] == [b.uid]
            assert act(world, a, "meet", target=b.uid)["pos"]["x"] == 593
            act(world, b, "privacy", strangers=False)
            flush(world)
            assert not a.beacons and not world.state(a)["openVisits"]
            act(world, a, "meet", target=b.uid, ok=False)
            act(world, b, "privacy", strangers=True, invisible=True)
            flush(world)
            assert not a.beacons and not b.beacons and not world.state(a)["people"]
            act(world, b, "privacy", invisible=False)
            act(world, b, "block", target=a.uid)
            flush(world)
            assert not a.beacons and not b.beacons
            act(world, a, "meet", target=b.uid, ok=False)
            act(world, b, "block", target=a.uid, blocked=False)
            world.leave(b)
            flush(world)
            state = world.state(a)
            assert state["total"] == 1 and state["presenceCount"] == 2
            assert not state["people"] and not a.beacons and not state["openVisits"]
            act(world, a, "meet", target=b.uid, ok=False)
            clock.return_value += 60
            b = enter(world, key, "乙", 580)
            flush(world)
            assert world.state(a)["presenceCount"] == 2
            world.leave(b)
            clock.return_value += 179
            flush(world)
            assert a.last_social["presenceCount"] == 2
            clock.return_value += 1
            flush(world)
            assert a.last_social["presenceCount"] == 1
            print("PASS  remote markers, public visits, immediate roster removal and 180s presence grace")
        finally:
            world.close()


def first_public_pose(path):
    world = social.Community(path, modules=(), campus_visits=True)
    p = room.Player("127.0.0.1", secrets.token_hex(16))
    assert world.join(p, secrets.token_hex(32)) == 200
    statements = []
    world.db.set_trace_callback(statements.append)
    move(world, p, "甲")
    move(world, p, "甲", 2)
    world.db.set_trace_callback(None)
    writes = [sql.split()[0] for sql in statements if sql.strip() and sql.split()[0] != "SELECT"]
    assert writes == ["BEGIN", "UPDATE", "INSERT", "DELETE", "COMMIT"], writes
    assert world._saved(p.uid)["name"] == "甲" and p.uid in world._logins

    # A failed visit must not publish a half-written card to disk or either cache.
    q = room.Player("127.0.0.1", secrets.token_hex(16))
    assert world.join(q, secrets.token_hex(32)) == 200
    assert not world._saved(q.uid)
    world.db.execute("""CREATE TEMP TRIGGER fail_visit BEFORE INSERT ON public_logins
        BEGIN SELECT RAISE(ABORT, 'visit unavailable'); END""")
    with patch.object(world, "_error") as report:
        move(world, q, "乙")
        report.assert_called_once()
    assert not world.db.in_transaction and not q.static and not world._saved(q.uid)
    assert q.uid not in world._logins and not world.state(p)["recentLogins"]
    assert world.db.execute("SELECT card FROM accounts WHERE uid=?", (q.uid,)).fetchone()[0] == "{}"
    world.db.execute("DROP TRIGGER fail_visit")
    world.leave(q)
    assert world._saved(q.uid)["name"] == "乙" and q.uid not in world._logins
    world.leave(p)
    world.close()
    print("PASS  first public profile and visit share one commit, rollback leaves both caches intact")


def recent_visits(path):
    keys = [secrets.token_hex(32) for _ in range(8)]
    # An existing account with a card must not acquire a guessed timestamp.
    old = social.Community(path, modules=())
    legacy = enter(old, keys[0], "旧卡")
    assert "recentLogins" not in old.state(legacy)
    old.leave(legacy)
    old.close()
    with patch.object(social.time, "time", return_value=1800000000) as stamp:
        world = social.Community(path, modules=(), campus_visits=True)
        recent = lambda viewer: world.state(viewer)["recentLogins"]
        a = enter(world, keys[1], "甲")
        assert recent(a) == []
        b = room.Player("127.0.0.1", secrets.token_hex(16))
        assert world.join(b, keys[2]) == 200 and not recent(a)
        move(world, b, "乙")
        expected = [{"id": b.uid, "name": "乙", "time": 1800000000}]
        assert recent(a) == expected
        stamp.return_value += 65
        move(world, b, "乙", 120)
        replacement = room.Player(b.ip, b.session, b)
        assert world.join(replacement, keys[2], b) == 200
        b = replacement
        move(world, b, "乙", 350)
        assert recent(a) == expected
        world.leave(b)
        flush(world)
        assert not a.last_social["people"] and a.last_social["recentLogins"] == expected
        world.leave(a)
        world.close()
        world = social.Community(path, modules=(), campus_visits=True)
        a = enter(world, keys[1], "甲")
        assert recent(a) == expected and not world.state(a)["people"]
        b = enter(world, keys[2], "乙")
        assert recent(a) == [dict(expected[0], time=stamp.return_value)]
        act(world, b, "privacy", invisible=True)
        move(world, b, "隐身昵称")
        assert not recent(a)
        world.leave(b)
        b = enter(world, keys[2], "隐身登录")
        assert not recent(a)
        act(world, b, "privacy", invisible=False)
        assert not recent(a)  # Revealing the card must not reveal a hidden visit.
        world.leave(b)
        others = [enter(world, k, str(i)) for i,k in enumerate(keys[2:])]
        assert [r["id"] for r in recent(a)] == [p.uid for p in others[:-6:-1]]
        act(world, others[-1], "block", target=a.uid)
        act(world, a, "block", target=others[-2].uid)
        for p in others:
            world.leave(p)
        assert [r["id"] for r in recent(a)] == [p.uid for p in reversed(others[:-2])]
        world.leave(a)
        world.close()
        world = social.Community(path, modules=(), campus_visits=True)
        a = enter(world, keys[1], "甲")
        assert [r["id"] for r in recent(a)] == [p.uid for p in reversed(others[:-2])]
        for _ in range(social.LOGIN_HISTORY+3):
            world.leave(enter(world, secrets.token_hex(32), "访客"))
        assert world.db.execute("SELECT count(*) FROM public_logins").fetchone()[0] == social.LOGIN_HISTORY
        assert len(recent(a)) == 5
        world.leave(a)
        world.close()
    print("PASS  public logins, deduplication, empty roster, restart, privacy, bidirectional blocks and storage bound")


def run(path):
    keys = [secrets.token_hex(32) for _ in range(3)]
    world = social.Community(path, modules=())
    a, b, c = [enter(world, key, name, x) for key, name, x in zip(keys, "甲乙丙", (0, 6, 212))]
    ids = (a.uid, b.uid, c.uid)
    flush(world)
    assert set(a.packet) == {b.uid} and not c.packet
    assert not any(k in card for card in world.state(c)["people"] for k in ("x","y","z","room","yaw"))
    act(world, a, "friend", target=b.uid)
    respond(world, b, False)
    assert not world.state(b)["inbox"] and not world.friends(a.uid,b.uid)
    act(world, b, "friend", target=a.uid)
    respond(world, a, True)
    act(world, b, "meet", target=a.uid, ok=False)
    act(world, a, "privacy", share=True)
    assert act(world, b, "meet", target=a.uid)["pos"]["x"] == 0
    act(world, a, "meet", target=b.uid, ok=False)
    act(world, c, "invite", target=b.uid, kind="team")
    act(world, b, "privacy", strangers=False)
    assert not world.state(b)["inbox"]
    act(world, c, "hello", target=b.uid, ok=False)
    act(world, a, "invite", target=b.uid, kind="team")
    respond(world, b, True)
    assert act(world, a, "meet", target=b.uid)["pos"]["x"] == 6
    act(world, a, "invite", target=b.uid, kind="photo")
    respond(world, b, True)
    act(world, c, "friend", target=a.uid)
    assert world.state(a)["inbox"]

    # An edit just before entering invisible mode is public. The later edits
    # are local to the hidden character, including during periodic saves.
    move(world, a, "最后公开昵称", motto="凌水湖", kp=12)
    act(world, a, "privacy", invisible=True)
    move(world, a, "隐身角色", motto="写草稿", college="学院", kp=37)
    a.last_save -= 21
    flush(world)
    assert not world.state(a)["team"] and not world.state(a)["inbox"]
    assert not world.state(b)["team"] and not a.packet and not b.packet
    assert world.state(b)["total"] == 3 and len(world.state(b)["people"]) == 1
    assert world.chat(a, "隐身状态") == 423
    act(world, a, "meet", target=b.uid, ok=False)
    act(world, b, "meet", target=a.uid, ok=False)

    def offline_card():
        (card,) = world.state(b)["friends"]
        assert (card["name"],card["motto"],card["kp"],card["college"]) == ("最后公开昵称","凌水湖",12,"")
        assert not any(card[k] for k in ("online","canMeet","area","activity","line"))

    offline_card()
    world.leave(a)
    offline_card()
    world.leave(b)
    world.leave(c)
    world.close()
    world = social.Community(path, modules=())
    b = enter(world, keys[1], "乙")
    offline_card()
    a = enter(world, keys[0], "继续隐身", kp=45)
    c = enter(world, keys[2], "丙", 212)
    assert (a.uid,b.uid,c.uid) == ids
    assert a.invisible and a.share and not b.strangers
    offline_card()
    act(world, a, "privacy", invisible=False)
    assert world.state(b)["friends"][0]["name"] == "继续隐身"
    act(world, a, "meet", target=b.uid, ok=False)  # no revived photo/team grants
    act(world, b, "block", target=a.uid)
    flush(world)
    assert not a.packet and not b.packet
    assert not world.state(a)["friends"] and not world.state(b)["friends"]
    assert all(len(world.state(p)["people"]) == 1 for p in (a,b))
    for sender, other in ((a,b),(b,a)):
        received = len(other.pending)
        assert world.chat(sender,"校园消息") == 204 and len(other.pending) == received
        act(world, sender, "meet", target=other.uid, ok=False)
        act(world, sender, "friend", target=other.uid, ok=False)
    act(world, b, "block", target=a.uid, blocked=False)
    flush(world)
    assert b.uid in a.packet and a.uid in b.packet
    assert not world.friends(a.uid,b.uid)
    for p in (a, b, c):
        world.leave(p)
    world.close()
    print("PASS  invitations, visibility, last public card, blocks, team/photo consent and same-origin restart")


if __name__ == "__main__":
    public_campus()
    with tempfile.TemporaryDirectory() as work:
        first_public_pose(Path(work) / "first.sqlite3")
        recent_visits(Path(work) / "visits.sqlite3")
        run(Path(work) / "campus.sqlite3")
