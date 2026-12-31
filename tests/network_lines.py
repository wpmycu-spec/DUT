"""Small in-memory checks for explicit --lines. No sockets, sleep or workers.

python3 -B tests/network_lines.py
"""
import json
import secrets
import time
from unittest.mock import patch

from network_perf import host, pose, room, social


def arrival(h, key, i, *, publish=True, previous=None):
    p = room.Player("127.0.0.1", previous.session if previous else secrets.token_hex(16), previous)
    p.pid, p.sequence, p.patches = f"student_{i:04}", 22+i, i%4
    assert h.social.join(p, key, previous) == 200
    h.peers[p.pid] = p
    if publish:
        pose(h,p,i)
    return p


def flush(h, dt):
    clock.return_value += dt
    if h.social.tick() or h.dirty:
        h.publish()


def messages(p):
    return [d["chat"]["text"] for b in p.pending if "chat" in (d := json.loads(b[6:]))]


def single_world():
    h, users = host(120)
    try:
        for i,p in enumerate(users):
            pose(h,p,i)
        flush(h,1)
        assert all(p.last_social["lines"] == [dict(line=1,count=120)] for p in users)
        assert all(len(p.last_social["people"]) == 119 and len(p.packet) == 49 for p in users)
        full = room.Player("127.0.0.1",secrets.token_hex(16))
        assert h.social.join(full,secrets.token_hex(32)) == 503
        for p in users[:-2]:
            h._remove(p.pid,p)
        flush(h,1)
        flush(h,14)
        assert all(p.line == 1 and len(p.packet) == 1 and not p.pending for p in users[-2:])
    finally:
        h.social.close()


def together():
    h, users = host(52, lines=True)
    c = h.social
    try:
        for i,p in enumerate(users):
            pose(h,p,i)
        flush(h,1)
        a,hidden,b,blocked = users[-4:]
        assert a.line != b.line and not (a.packet.keys() & b.packet.keys())
        for kind in ("team","photo","friend"):
            if kind == "friend":
                assert c.act(a,kind,dict(target=b.uid))["ok"]
            else:
                assert c.act(a,"invite",dict(kind=kind,target=b.uid))["ok"]
                code = next(k for k,r in c._invites.items() if r[2]==kind)
                accepted = time.time()
                with patch.object(time,"time",return_value=accepted):
                    assert c.act(b,"respond",dict(id=code,accept=True))["ok"]
                if kind == "photo":
                    expiry = accepted+120
        assert c.act(hidden,"privacy",dict(invisible=True))["ok"]
        assert c.act(a,"block",dict(target=blocked.uid))["ok"]
        for p in users[:-4]:
            h._remove(p.pid,p)
        flush(h,1)
        before = a.last_social
        text = social.encode(before)
        assert before["total"] == 4 and len(before["lines"]) == 2
        assert c.chat(a,"前一线") == c.chat(b,"前二线") == 204
        flush(h,5)
        assert b.uid not in a.packet and messages(b) == ["前二线"]
        flush(h,9)  # Recover even if no one moves or refreshes their profile.
        assert a.line == b.line == hidden.line == blocked.line
        assert a.line == 1 and set(a.packet) == {b.uid} and not hidden.packet
        assert a.last_social["lines"] == [dict(line=a.line,count=4)]
        assert a.last_social["areas"] == [dict(area="主楼广场",count=2)]
        assert a.last_social["people"] == [dict(b.card,canMeet=True)]
        assert all(q["line"] == a.line for q in b.last_social["team"])
        # A successful shot or an existing team must never extend consent.
        # Check the other direction at the boundary, before periodic cleanup.
        with patch.object(time,"time",return_value=expiry-.01):
            assert c.act(a,"posePhoto",dict(target=b.uid,theme="grad"))["ok"]
        before_reply = len(a.pending)
        with patch.object(time,"time",return_value=expiry):
            late = c.act(b,"posePhoto",dict(target=a.uid,theme="grad"))
        assert not late["ok"] and "2 分钟" in late["message"] and len(a.pending)==before_reply
        assert c.act(a,"meet",dict(target=b.uid))["pos"]["id"] == b.uid
        assert c.act(b,"respond",dict(id=b.last_social["inbox"][0]["id"],accept=True))["ok"]
        assert social.encode(before) == text
        assert c.chat(a,"合并后") == 204
        assert messages(a) == ["前一线","合并后"] and messages(b) == ["前二线","合并后"]
        assert messages(blocked)==["前二线"] and c.chat(hidden,"隐身") == 423
        assert not c._errors
    finally:
        c.close()


def reconnect():
    h, users = host(53, lines=True)
    c = h.social
    try:
        for i,p in enumerate(users[:-1]):
            pose(h,p,i)
        h._remove(users[-1].pid,users[-1])
        key = secrets.token_hex(32)
        visitor = arrival(h,key,52)
        assert visitor.line == 2
        for p in users[:2]:
            h._remove(p.pid,p)
        # 51 -> 50 -> 51 -> 50. A brief interruption must not move anyone.
        h._remove(visitor.pid,visitor)
        flush(h,1)
        flush(h,8)
        back = arrival(h,key,52)
        assert back.uid == visitor.uid and back.line == visitor.line
        flush(h,1)
        h._remove(users[2].pid,users[2])
        flush(h,1)
        flush(h,5)
        assert len(back.last_social["lines"]) == 2 and len(back.packet) == 2
        # A replacement stream takes over the same identity and line.
        current = arrival(h,key,52,previous=back)
        c.leave(back)
        assert current.line == back.line == 2
        flush(h,8)
        assert current.line == 1 and len(current.packet) == 49
        assert current.last_social["total"] == 50 and current.last_social["line"] == 1
        # A normal new arrival still opens the next line when this one is full.
        extra = arrival(h,secrets.token_hex(32),100)
        assert extra.line == 2
    finally:
        c.close()


def surviving_line():
    h, users = host(53, lines=True)
    try:
        for i,p in enumerate(users):
            pose(h,p,i)
        for p in users[:49]:
            h._remove(p.pid,p)
        # Two connections on 1 (one awaiting its first pose), three on 2.
        waiting = arrival(h,secrets.token_hex(32),54,publish=False)
        assert waiting.line == 1 and not waiting.card
        flush(h,1)
        flush(h,13)
        assert waiting.line == waiting.last_social["line"] == 2 and not waiting.card
        pose(h,waiting,54)
        # Line 1 is empty. No need to isolate a newcomer on an empty line.
        p = arrival(h,secrets.token_hex(32),55)
        assert p.line == 2
        flush(h,1)
        assert waiting.card["line"] == 2 and len(p.packet)==5
    finally:
        h.social.close()


def dorm_scope():
    h, users = host(51, lines=True)
    c = h.social
    try:
        a,other,b = users[0],users[1],users[-1]
        scopes = {a.uid:"A",other.uid:"B",b.uid:"A"}
        c._scope = lambda u: scopes.get(u,"")
        for p in users[2:-1]:
            h._remove(p.pid,p)
        for i,p in enumerate((a,other,b)):
            pose(h,p,i,room="dorm",x=6300,z=0)
        for dt in (1,13):
            flush(h,dt)
            assert (a.line == b.line) == (dt == 13)
            assert set(a.packet) == {b.uid} and not other.packet
            assert c.chat(a,"寝室晚安") == 204
            assert messages(b) == messages(a) and not messages(other)
    finally:
        c.close()


if __name__ == "__main__":
    with patch.object(time,"monotonic",return_value=time.monotonic()) as clock:
        single_world()
        dorm_scope()
        together()
        reconnect()
        surviving_line()
    print("PASS  default 120, private dorms, explicit lines: quiet merge, previous chats isolated, blocks, invisibility, "
          "team, photo, invitations, reconnect grace and surviving line")
