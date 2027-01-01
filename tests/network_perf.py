"""Single-process replay of dense campus movement, without sockets or worker threads.

python3 -B tests/network_perf.py
python3 -B tests/network_perf.py --clients 120 --rounds 24 [--profile]
python3 -B tests/network_perf.py --clients 120 --publications 32
"""
from __future__ import annotations

import argparse
from collections import Counter
import cProfile
import gc
from io import BytesIO
import json
import math
from pathlib import Path
import secrets
from statistics import median
import sys
import threading
import time

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import room

social = room.social


def host(count, modules=(), lines=False):
    # Exercise the actual application, including its condition and validation.
    # Bypass only server construction (binding a socket and starting a ticker).
    h = object.__new__(room.CampusRoom)
    h.gate = threading.Condition()
    h.host = "127.0.0.1:50420"
    h.origin = "http://" + h.host
    h.public_world = True
    h.offline = None
    h.public = False
    h.dirty = True
    h.social = social.Community(":memory:", modules, capacity=count, lines=lines)
    h.peers = {}
    for i in range(count):
        p = room.Player("127.0.0.1", secrets.token_hex(16))
        p.pid, p.patches, p.sequence = f"student_{i:04}", 2, 12345678901231+i
        assert h.social.join(p, secrets.token_hex(32)) == 200
        h.peers[p.pid] = p
        p.handler = object.__new__(room.Handler)
        p.handler.server, p.handler.client_address = h, (p.ip, 50000+i)
        p.sent = p.cards = None
    return h, list(h.peers.values())


def pose(h, p, i, **fields):
    player = dict(name="同学"+str(i), title="学生", color=i%32, extra=0, look=i, room="",
                  action="walk", x=round(i*.22, 3), y=2, z=6, yaw=.33, activity="散步",
                  area="主楼广场", college="力学与航空航天学院")
    player.update(fields)
    data = room.decode_pose(social.encode(player), p.pid, world=True)
    assert data is not None
    p.posted = -1
    assert h.update(p.pid, p.ip, data, p.session, p.sequence) == 204


def reference(c, p, players):
    # Check each pair independently. No shared directory, spatial grouping or
    # slot table in the reference filter. Include onlookers awaiting /sync.
    uid = p.uid
    visible = [q for q in players if c.visible(uid, q.uid)]
    expected = [c._card_for(uid, q.uid) for q in visible if q is not p]
    state = p.last_social
    assert state["people"] == expected
    assert state["total"] == sum(bool(q.pose) for q in players)
    lines = Counter(q.line for q in players if q.pose)
    assert state["lines"] == [dict(line=k,count=v) for k,v in sorted(lines.items())]
    for field, key in (("areas", "area"), ("activities", "activity")):
        counts = Counter(q.card[key] for q in visible if q.card[key])
        assert [(x[key], x["count"]) for x in state[field]] == counts.most_common()
    for card in expected:
        assert not ({"x","y","z","yaw","room","session","ip","fingerprint"} & card.keys())
    candidates = []
    for q in visible:
        if q is p or p.invisible or not c._scope_ok(uid, q.uid):
            continue
        a,b = p.pose,q.pose
        dx,dz = a["x"]-b["x"],a["z"]-b["z"]
        d = dx*dx+dz*dz
        if abs(a["y"]-b["y"]) >= 35 or d > 85**2:
            continue
        photo = c._photo.get(tuple(sorted((uid, q.uid))), 0) > time.time()
        priority = q.uid in c.team(uid) or photo
        candidates.append((not priority, d*(.92 if q.uid in p.packet else 1), q.uid))
    if len(candidates) > 49:
        candidates.sort()
    return {uid: c.online_users[uid].sample for _,_,uid in candidates[:49]}


def verify_frame(previous, current, version):
    # Reconstruct one client view, including when a slow consumer skips frames.
    packet = json.loads(social.Community.frame(previous, current, version)[6:])
    result = {}
    if packet.get("patch"):
        result = {uid:json.loads(row[1]) for uid,row in previous.items()}
        slots = sorted(result)
        for uid in packet["gone"]:
            result.pop(uid)
        for row in packet["move"]:
            if version == 2:
                slot,x,y,z,a,code = row
                uid = slots[slot]
                x,y,z,a = x/1000,y/1000,z/1000,a/1000
                action, studying = social.ACTIONS[code&15], bool(code&16)
            else:
                uid,x,y,z,a,action,studying = row
            result[uid].update(x=x, y=y, z=z, yaw=a, action=action, studying=studying)
    result.update((d["id"], d) for d in packet["players"])
    assert result == {uid:json.loads(row[1]) for uid,row in current.items()}


def equivalence():
    h, players = host(78)
    c = h.social
    try:
        def uid(i):
            return players[i].uid

        def check(*, slow=False):
            c.refresh()
            c._next_flush = 0
            c.tick()
            expected = [reference(c, p, players) for p in players]
            h.publish()
            for i,p in enumerate(players):
                assert p.packet == expected[i]
                if slow and i%3 == 0:
                    continue
                if i < 6 or i >= 68:
                    for version in (0, 1, 2):
                        verify_frame(p.sent, p.packet, version)
                p.sent = p.packet

        for i,p in enumerate(players[:-1]):
            pose(h, p, i)
        team = {uid(0), uid(66)}
        c._teams.update((u,team) for u in team)
        c._photo[tuple(sorted((uid(0),uid(65))))] = time.time()+600
        c._friendship(uid(1),uid(4),True)
        players[1].share = True
        players[3].invisible = True
        for i,j in ((1,2),(77,5),(6,77)):
            c._edge(c._blocks,uid(i),uid(j),True)
        # Boundaries in an uncrowded area and two distinct dorm grants.
        for i,x,y in ((68,-500,2),(69,-415,2),(70,-414.999,2),(71,-500,37),(72,-500,36.999)):
            pose(h, players[i], i, x=x, y=y, area="西山宿舍", activity="看雪")
        scopes = {uid(73):"A", uid(74):"A", uid(75):"B"}
        c._scope = lambda u: scopes.get(u,"")
        for i in (73,74,75):
            pose(h, players[i], i, room="dorm", x=6300, z=0)
        check()
        assert len(players[0].packet)==49 and team-{uid(0)} <= players[0].packet.keys()
        assert uid(65) in players[0].packet
        assert set(players[68].packet)=={uid(69),uid(72)}
        assert set(players[73].packet)=={uid(74)} and not players[75].packet
        assert not {uid(5),uid(6)} & {q["id"] for q in players[77].last_social["people"]}
        before = [p.packet for p in players]
        h.publish()
        assert all(p.packet is old for p,old in zip(players,before))
        old_view = players[0].last_social
        saved = social.encode(old_view)
        pose(h, players[2], 2, color=25, extra=3, name="新造型")
        pose(h, players[4], 4, x=-405, area="西山宿舍")
        pose(h, players[77], 77, x=.1)
        players[3].invisible = False
        c._photo.clear()
        check(slow=True)
        assert social.encode(old_view) == saved
        for i in range(1,62):
            pose(h, players[i], i, x=round(i*.221,3), action="run")
        pose(h, players[73], 73, room="read", x=5000, z=1, action="sit", studying=True)
        pose(h, players[74], 74, room="read", x=5001, z=-2, action="sit", studying=True)
        check()
        pose(h, players[73], 73, room="read", x=5001, z=3, action="sit", studying=False)
        players[1].share = False
        players[68].invisible = True
        check()
        assert not c._errors
    finally:
        c.close()
    h, players = host(52, lines=True)
    c = h.social
    try:
        for i,p in enumerate(players):
            pose(h,p,i)
        check()
        snapshot = players[1].last_social
        saved = social.encode(snapshot)
        assert c._move_line(players[0], 2)
        check()
        assert social.encode(snapshot) == saved
        assert players[0].line == 2 and len(players[0].packet) == 2
    finally:
        c.close()
    print("PASS  equivalent directory, grants, scope, distance, blocks, hidden viewers, line switch,"
          " unchanged frames and delayed full/v1/v2 reconstruction")


def view_limit_transition():
    # Cross the 49-neighbor limit in both directions while a slow viewer
    # holds the earlier snapshot. A different room must never consume a slot.
    h, players = host(51)
    try:
        viewer, mover, entrant = players[0], players[1], players[-1]
        for i,p in enumerate(players[:-1]):
            pose(h,p,i)
        pose(h,entrant,50,room="read",x=5000)
        h.publish()
        prior = viewer.packet
        expected = [p.uid for p in players[1:-1]]
        assert list(prior) == expected and not entrant.packet
        saved = social.Community.frame(None, prior, 0)
        pose(h,entrant,50,x=.001)
        h.publish()
        active = viewer.packet
        assert set(active) == set(expected[:-1]) | {entrant.uid}
        verify_frame(prior, active, 2)
        assert social.Community.frame(prior, active, 3) == social.Community.frame(prior, active, 2)
        pose(h,mover,1,x=-.001,y=2.125,z=-0.0,yaw=-.23)
        entrant.invisible = True
        h.publish()
        assert list(viewer.packet) == expected and not entrant.packet
        assert b'"x":-0.001,"y":2.125,"z":-0.0,"yaw":-0.23,' in mover.pose_bytes
        assert b',-0.001,2.125,-0.0,-0.23,' in mover.sample[2]
        assert social.Community.frame(None, prior, 0) == saved
        for version in (0,1,2):
            verify_frame(prior, viewer.packet, version)
    finally:
        h.social.close()
    print("PASS  50/51/50 occupancy, hidden entrant, stable decimals and delayed motion")


def request(p, row):
    h = p.handler.server
    body = social.encode(row)
    header = (f"POST /sync?id={p.pid} HTTP/1.1\r\nHost: {h.host}\r\nOrigin: {h.origin}\r\n"
              f"X-Campus-Session: {p.session}\r\nContent-Type: application/json\r\n"
              f"Content-Length: {len(body)}\r\nX-Campus-Sync: {p.sequence}\r\n\r\n")
    p.handler.rfile = BytesIO(header.encode("ascii")+body)
    p.handler.wfile = BytesIO()
    p.posted, p.full_at = -1, time.monotonic()


def run_upload(players):
    for p in players:
        p.handler.handle_one_request()
        assert p.handler.wfile.getvalue().startswith(b"HTTP/1.1 204 ")


def request_compatibility():
    h, players = host(2)
    try:
        for i,p in enumerate(players):
            pose(h,p,i)
            request(p, [i+2, 1, -4, .5])
        # Browsers and proxies may normalize header case and append a charset.
        p = players[1]
        raw = p.handler.rfile.getvalue()
        raw = raw.replace(b"Host:", b"host:").replace(b"Origin:", b"ORIGIN:")
        raw = raw.replace(b"X-Campus-", b"x-campus-")
        raw = raw.replace(b"application/json", b"application/json; charset=UTF-8")
        p.handler.rfile = BytesIO(raw)
        run_upload(players)
        assert [p.pose["x"] for p in players] == [2,3]
        print("PASS  normal and case-adjusted HTTP headers, Content-Type with charset")
    finally:
        h.social.close()


def run_frames(c, players):
    for p in players:
        if p.packet is not p.sent:
            c.frame(p.sent, p.packet, p.patches)
            p.sent = p.packet


def run_social(c, players):
    for p in players:
        if p.social_patch:
            _,p.cards = c.social_frame(p.cards, p.social_patch, p.patches)
            p.social_patch = {}


def replay(count, rounds):
    """Yield per-stage CPU milliseconds; this does not estimate HTTP latency."""
    h,players = host(count, social.MODULES)
    c = h.social
    try:
        assert set(c.extensions)==set(social.MODULES)
        for i,p in enumerate(players):
            pose(h,p,i)
        c.tick()
        h.publish()
        run_frames(c,players)
        run_social(c,players)
        # Keep the benchmark independent from periodic maintenance and the
        # wall clock. A roster update is requested explicitly every third turn.
        c._next_tick = math.inf
        for n in range(rounds):
            for j,p in enumerate(players):
                row = [round(j*.22+2*math.sin(.22*n+j/count),3), 2,
                       round(6+2*math.cos(.22*n+j/count),3), .33]
                request(p,row)
            start = time.process_time_ns()
            run_upload(players)
            parsed = time.process_time_ns()
            with h.gate:
                h.publish()
            published = time.process_time_ns()
            run_frames(c,players)
            sent = time.process_time_ns()
            result = {"upload":parsed-start,"publish":published-parsed,"frames":sent-published,
                      "motion":sent-start}
            if n%3 == 0:
                player = players[0]
                change = "骑车" if player.pose["activity"] == "散步" else "散步"
                assert c.update(player, dict(player.pose, activity=change))==204
                c._next_flush = 0
                start = time.process_time_ns()
                with h.gate:
                    c.tick()
                middle = time.process_time_ns()
                run_social(c,players)
                sent = time.process_time_ns()
                result.update(roster=middle-start, cards=sent-middle)
            assert all(len(p.packet)==min(count-1,49) for p in players)
            assert not c._errors
            yield {k:v/1e6 for k,v in result.items()}
    finally:
        c.close()


def publications(count, rounds):
    """Isolate the pair filter with automatic GC left at its normal settings."""
    h,players = host(count)
    try:
        for i,p in enumerate(players):
            pose(h,p,i)
        h.publish()
        before = gc.get_stats()
        times = []
        for _ in range(rounds):
            start = time.process_time_ns()
            with h.gate:
                h.publish()
            times.append((time.process_time_ns()-start)/1e6)
        delta = [a["collections"]-b["collections"] for a,b in zip(gc.get_stats(),before)]
        print(f"{rounds} publications for {count} stationary profiles: "
              f"median CPU {median(times):.3f} ms, GC collections by generation {delta}")
        assert all(len(p.packet)==min(count-1,49) for p in players)
    finally:
        h.social.close()


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--clients", type=int, default=120)
    ap.add_argument("--rounds", type=int, default=0)
    ap.add_argument("--profile", action="store_true")
    ap.add_argument("--publications", type=int, default=0)
    opt = ap.parse_args()
    if not 2 <= opt.clients <= social.MAX_WORLD or min(opt.rounds,opt.publications) < 0:
        ap.error("expected 2 to 200 clients and non-negative rounds")
    equivalence()
    view_limit_transition()
    request_compatibility()
    if opt.publications:
        publications(opt.clients,opt.publications)
    if opt.rounds:
        profile = cProfile.Profile() if opt.profile else None
        if profile:
            profile.enable()
        data = list(replay(opt.clients,opt.rounds))
        if profile:
            profile.disable()
        print("Median CPU ms per batch for",opt.clients,"in-memory clients")
        for key in data[0]:
            values = [row[key] for row in data if key in row]
            print(f"  {key:>9}: {median(values):.3f} ms ({len(values)} samples)")
        if profile:
            profile.print_stats(sort="cumulative")


if __name__ == "__main__":
    main()
