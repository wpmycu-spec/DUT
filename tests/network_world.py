"""Loopback-only integration tests for the shared world. No external service.

python -B tests/network_world.py --load 50 --seconds 5 --browser --extensions
"""
from __future__ import annotations

import argparse
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
import contextlib
from http.client import HTTPConnection
import json
import math
from pathlib import Path
import secrets
import sqlite3
import sys
import tempfile
import threading
import time
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import room

SAMPLE = dict(name="知识猫", title="研究生", color=11, extra=1, look=45678, kp=203, pets=7, role="学生",
              college="运载工程与力学学部", major="工程力学", year="2026", motto="今天去水杉路", area="主楼广场",
              activity="跑步", room="", action="run", x=10, y=3.2, z=50, yaw=.32)
PRIVATE = {"pose", "pos", "x", "y", "z", "yaw", "room", "token", "fingerprint", "account", "session", "ip"}


def wait(condition, timeout=9):
    until = time.monotonic()+timeout
    while time.monotonic() < until:
        if condition():
            return
        time.sleep(.021)
    assert condition(), "timed out waiting for server update"


@contextlib.contextmanager
def server(path, **opts):
    opts.setdefault("public_world", True)
    opts.setdefault("modules", ())
    with room.CampusRoom(path, **opts) as srv:
        assert srv.server_address[0] == "127.0.0.1"
        thread = threading.Thread(target=srv.serve_forever, args=(.05,), daemon=True)
        thread.start()
        try:
            yield srv
        finally:
            srv.shutdown()
            thread.join(3)


class Student:
    def __init__(self, srv, credential=None, *, auto=True):
        self.srv, self.credential = srv, credential or secrets.token_hex(32)
        self.session = secrets.token_hex(16)
        self.pid = "t_"+secrets.token_hex(9)
        query = urlsplit(srv.url).query
        self.tail = "?" + (query+"&" if query else "") + "id="+self.pid
        self.headers = {room.SESSION:self.session, "Content-Type":"application/json"}
        self.social, self.people, self.messages, self.events = {}, {}, [], []
        self.errors, self.packet_count, self.bytes = [], 0, 0
        self.uid = ""
        self.closed = False
        self.conn = None
        self.last = 0
        if auto:
            self.open()

    def open(self, expected=200):
        self.conn = HTTPConnection(*self.srv.server_address, timeout=20)
        self.conn.request("GET", "/events"+self.tail, headers={**self.headers, room.ACCOUNT:self.credential,"X-Campus-Patches":"1"})
        self.stream = self.conn.getresponse()
        assert self.stream.status == expected, self.stream.status
        if expected == 503:
            assert self.stream.getheader("X-Campus-Error") == "full"
        if expected != 200:
            self.stream.close()
            self.conn.close()
            return
        self.reader = threading.Thread(target=self.listen,daemon=True)
        self.reader.start()
        wait(lambda:self.uid)

    def listen(self):
        try:
            while not self.closed:
                line = self.stream.readline()
                if not line:
                    break
                if not line.startswith(b"data: "):
                    continue
                assert self.session.encode() not in line and self.credential.encode() not in line
                self.bytes += len(line)
                event = json.loads(line[6:])
                if "welcome" in event:
                    self.uid = event["welcome"]["id"]
                elif "players" in event:
                    if not event.get("patch"):
                        self.people.clear()
                    for gone in event.get("gone",[]):
                        self.people.pop(gone)
                    for uid,x,y,z,yaw,action,studying in event.get("move",[]):
                        self.people[uid].update(x=x,y=y,z=z,yaw=yaw,action=action,studying=studying)
                    self.people.update({p["id"]:p for p in event["players"]})
                    self.packet_count += 1
                elif "social" in event:
                    if "cards" in event:
                        people={p["id"]:p for p in self.social["people"]}
                        for uid in event["out"]:
                            people.pop(uid)
                        people.update({p["id"]:p for p in event["cards"]})
                        event["social"]["people"]=list(people.values())
                    for key in ("people","friends","team","blocked"):
                        for p in event["social"].get(key, []):
                            assert PRIVATE.isdisjoint(p)
                    self.social = {**self.social,**event["social"]}
                elif "chat" in event:
                    self.messages.append(event["chat"])
                elif "event" in event:
                    self.events.append(event["event"])
        except Exception as exc:
            if not self.closed:
                self.errors.append(exc)

    def post(self, path, value, expected=204, headers=None, connection=None):
        body = b"" if not value else json.dumps(value, ensure_ascii=False).encode()
        client = connection or HTTPConnection(*self.srv.server_address, timeout=20)
        try:
            client.request("POST", "/"+path+self.tail, body, {**self.headers,**(headers or {})})
            reply = client.getresponse()
            raw = reply.read()
            assert reply.status==expected, (path,reply.status,raw[:120])
            return json.loads(raw) if raw and expected == 200 else None
        finally:
            if connection is None:
                client.close()

    def act(self, operation, expected=True, **kw):
        response = self.post("act", dict(kind=operation,payload=kw), 200)
        assert response["ok"] is expected, (operation,response)
        return response

    def move(self, expected=204, **kw):
        elapsed = time.monotonic()-self.last
        if elapsed < .079:
            time.sleep(.079-elapsed)
        self.post("sync",dict(SAMPLE,**kw),expected)
        self.last = time.monotonic()

    def close(self):
        if self.closed:
            return
        self.closed = True
        if self.pid in self.srv.peers:
            self.post("leave",None)
        self.reader.join(2)
        self.conn.close()
        assert not self.errors,self.errors


def cases(page):
    with server(page,public_world=False) as h:
        a,b,c = Student(h),Student(h),Student(h)
        a.move(name="甲")
        b.move(name="乙",x=12)
        c.move(name="丙",x=-460,area="西山")
        wait(lambda:a.social.get("total")==3 and b.uid in a.people)
        assert c.uid not in a.people and not c.people
        assert a.social["areas"] == [{"area":"主楼广场","count":2},{"area":"西山","count":1}]
        assert a.people[b.uid]["look"] == 45678
        b.move(name="乙",x=12,activity="散步")
        wait(lambda:any(p["id"]==b.uid and p["activity"]=="散步" for p in a.social["people"]))
        Student(h,a.credential,auto=False).open(409)
        a.post("act",{"kind":"privacy","payload":{"share":True}},409,{room.SESSION:b.session})
        a.post("act",{"kind":"privacy","payload":{"share":True}},403,{"Origin":"https://wrong.invalid"})
        a.post("act",{"kind":"privacy","payload":{"share":True},"from":b.uid},422)
        a.move(422,role="<img>")
        a.move(422,look=-1)
        b.move(room="class_z1",x=5200,z=3)
        wait(lambda:not a.people)
        a.move(room="class_z2",x=5200,z=3)
        wait(lambda:h.peers[a.pid].pose["room"]=="class_z2")
        assert not a.people
        b.move(room="class_z2",x=5201,z=3)
        wait(lambda:b.uid in a.people)
        a.move(name="甲")
        b.move(name="乙",x=12)
        wait(lambda:b.people.get(a.uid,{}).get("room")=="")
        print("PASS  same-room relevance, no distant poses, session/identity/origin, profile bounds")
        a.act("meet",False,target=c.uid)
        a.act("friend",target=c.uid)
        wait(lambda:c.social.get("inbox"))
        req = c.social["inbox"][0]
        assert req["kind"]=="friend" and req["from"]["id"]==a.uid
        b.act("respond",False,id=req["id"],accept=True)
        c.act("respond",id=req["id"],accept=True)
        wait(lambda:a.social["friends"] and c.social["friends"])
        a.act("meet",False,target=c.uid)
        c.act("privacy",share=True,strangers=False)
        assert a.act("meet",target=c.uid)["pos"]["x"]==-460
        assert not c.act("meet",False,target=a.uid)["ok"]
        b.act("hello",False,target=c.uid)
        a.act("hello",target=c.uid)
        wait(lambda:any(e.get("type")=="hello" for e in c.events))
        assert not c.people
        a.act("invite",target=b.uid,kind="team")
        wait(lambda:b.social.get("inbox"))
        b.act("respond",id=b.social["inbox"][0]["id"],accept=True)
        wait(lambda:len(a.social["team"])==2)
        assert b.act("meet",target=a.uid)["pos"]["id"]==a.uid
        b.act("posePhoto",False,target=a.uid,theme="grad")
        b.act("leaveTeam")
        b.act("meet",False,target=a.uid)
        b.act("invite",target=a.uid,kind="photo")
        wait(lambda:a.social.get("inbox"))
        a.act("respond",id=a.social["inbox"][0]["id"],accept=True)
        assert a.act("meet",target=b.uid)["pos"]["id"]==b.uid
        a.act("posePhoto",False,target=b.uid,theme="invalid")
        a.act("posePhoto",False,target=b.uid,theme="wed",caption="private")
        a.act("posePhoto",target=b.uid,theme="grad")
        wait(lambda:any(e.get("type")=="posePhoto" for e in b.events))
        invitation = next(e for e in b.events if e.get("type")=="posePhoto")
        assert set(invitation)=={"topic","type","theme","from"} and invitation["theme"]=="grad"
        assert invitation["from"]["id"]==a.uid and PRIVATE.isdisjoint(invitation["from"])
        assert not any(e.get("type")=="posePhoto" for e in c.events)
        a.act("posePhoto",False,target=b.uid,theme="fun")
        b.move(name="乙",x=160)
        b.act("posePhoto",False,target=a.uid,theme="fresh")
        b.move(name="乙",room="class",x=5200,z=2)
        b.act("posePhoto",False,target=a.uid,theme="love")
        b.move(name="乙",x=12)
        b.act("posePhoto",target=a.uid,theme="class")
        wait(lambda:b.uid in a.people)
        print("PASS  invitation recipient, consent, refuse strangers, directional friend sharing, photo and team")
        c.act("privacy",invisible=True)
        wait(lambda:all(p["id"]!=c.uid for p in a.social["people"]))
        a.act("meet",False,target=c.uid)
        c.post("chat",{"text":"不可见"},423)
        a.act("block",target=b.uid,blocked=True)
        wait(lambda:not a.people and not b.people)
        assert a.social.get("total")==3
        b.post("chat",{"text":"你好👋"})
        wait(lambda:b.messages)
        assert not a.messages
        a.act("report",target=b.uid,reason="不合适的打招呼内容")
        a.act("report",False,target=b.uid,reason="不合适的打招呼内容")
        a.act("meet",False,target=b.uid)
        print("PASS  invisible users, blocked chat and invitations, private host report queue")
        ids=(a.uid,b.uid,c.uid)
        creds=(a.credential,b.credential,c.credential)
        for p in (a,b,c):
            p.close()
    db=page.parent/"campus.sqlite3"
    with sqlite3.connect(db) as conn:
        assert conn.execute("SELECT COUNT(*) FROM reports").fetchone()[0]==1
        assert conn.execute("SELECT COUNT(*) FROM friendships").fetchone()[0]==1
        for row in conn.execute("SELECT card FROM accounts"):
            assert PRIVATE.isdisjoint(json.loads(row[0]))
    assert not any(c.encode() in db.read_bytes() for c in creds)
    with server(page) as h:
        a,b,c=[Student(h,u) for u in creds]
        assert tuple(p.uid for p in (a,b,c))==ids
        for p in (a,b,c):
            p.move()
        wait(lambda:len(a.social.get("friends",[])) and len(a.social["blocked"]) and c.social.get("invisible"))
        assert a.social["blocked"][0]["id"]==b.uid
        assert c.social["share"] and not c.social["strangers"]
        a.act("block",target=b.uid,blocked=False)
        wait(lambda:b.uid in a.people)
        a.act("remove",target=c.uid)
        wait(lambda:not a.social["friends"])
        assert not any(p.messages for p in (a,b,c))
        print("PASS  new invite and host restart preserve identity, preferences and friends without storing chat or poses")

        class Dorm:
            scope_map = {}
            def scope(self,uid):
                return self.scope_map.get(uid,"")
            def state(self,uid):
                return {"active":uid in self.scope_map}
        h.social.extensions["dorm"]=Dorm()
        a.move(423,room="dorm",x=6300,z=2)
        Dorm.scope_map={a.uid:"A",b.uid:"B"}
        a.move(room="dorm",x=6300,z=2)
        b.move(room="dorm",x=6300,z=2)
        wait(lambda:not a.people)
        Dorm.scope_map[b.uid]="A"
        wait(lambda:b.uid in a.people)
        a.post("chat",dict(text="晚安"))
        wait(lambda:b.messages)
        assert not c.messages
        Dorm.scope_map.clear()
        wait(lambda:any(e["type"]=="forbidden" for e in b.events))
        wait(lambda:not a.people)
        for p in (a,b,c):
            p.close()
        print("PASS  private dorm admission, separation, revoke and dorm-only chat")


def extension_cases(page):
    """Exercise the deployed plugin API, not just isolated plugin objects."""
    with server(page, modules=room.social.MODULES) as h:
        assert tuple(h.social.extensions) == room.social.MODULES, h.social._errors
        a,b,c = [Student(h) for _ in range(3)]
        for i,p in enumerate((a,b,c)):
            p.move(x=i)
        wait(lambda:all(p.social.get("total")==3 and p.social.get("dorm") for p in (a,b,c)))
        dorm = a.act("dorm",op="create",slot=0)["dorm"]
        code = dorm["home"]["code"]
        assert code not in json.dumps(b.social)
        b.act("dorm",False,op="entry",visit=True)
        b.move(423,room="dorm",x=6300,z=2)
        b.act("dorm",op="request",kind="visit",code=code)
        wait(lambda:a.social["dorm"]["inbox"])
        ticket = a.social["dorm"]["inbox"][0]["ticket"]
        c.act("dorm",False,op="respond",ticket=ticket,accept=True)
        a.act("dorm",op="respond",ticket=ticket,accept=True)
        b.move(423,room="dorm",x=6300,z=2)
        a.act("dorm",op="entry")
        a.move(room="dorm",x=6300,z=2)
        wait(lambda:any(p["id"]==a.uid and p["canMeet"] for p in b.social["people"]))
        assert a.uid not in b.social["openVisits"] and not b.social["dorm"]["active"]
        assert "pos" not in b.act("meet",False,target=a.uid)
        assert "pos" not in c.act("meet",False,target=a.uid,enterDorm=True)
        arrival = b.act("meet",target=a.uid,enterDorm=True)
        assert arrival["pos"]["id"]==a.uid and arrival["pos"]["room"]=="dorm"
        visitor = arrival["dorm"]
        b.post("chat",{"text":"刚进寝室，消息不能发到全校"},423)
        assert not a.messages and not b.messages and not c.messages
        assert visitor["visit"] and "code" not in visitor["visit"]
        c.act("dorm",op="create")
        c.act("dorm",op="entry")
        for p in (a,b,c):
            p.move(room="dorm",x=6300,z=2)
        wait(lambda:b.people.get(a.uid,{}).get("room")=="dorm" and not c.people)
        a.post("chat",{"text":"室友晚安"})
        wait(lambda:a.messages and b.messages)
        assert not c.messages and a.people.keys()=={b.uid}
        wait(lambda:a.social["dorm"]["home"]["guests"])
        badge = a.social["dorm"]["home"]["guests"][0]["ticket"]
        a.act("dorm",op="revoke",ticket=badge)
        wait(lambda:any(e.get("type")=="forbidden" for e in b.events))
        b.move(423,room="dorm",x=6300,z=2)
        assert "pos" not in b.act("meet",False,target=a.uid,enterDorm=True)
        wait(lambda:not a.people)
        for p in (a,c):
            p.act("dorm",op="exit")
        for i,p in enumerate((a,b,c)):
            p.move(x=i)
        wait(lambda:all(len(p.people)==2 for p in (a,b,c)))
        print("PASS  real dorm plugin, claim, consent, private chat, separate scopes and revocation")

        a.act("friend",target=b.uid)
        wait(lambda:b.social["inbox"])
        b.act("respond",id=b.social["inbox"][0]["id"],accept=True)
        a.move(422,room="read",x=32,z=2)
        for p in (a,b):
            p.move(room="read",x=5000,z=2,action="sit",studying=True)
        wait(lambda:b.people.get(a.uid,{}).get("studying"))
        session = a.act("study",op="start",room="read",seat=2)["mine"]
        b.act("study",False,op="start",room="read",seat=2)
        wait(lambda:b.social["study"]["busy"]["read"]==[[2,a.uid]])
        wait(lambda:c.social["study"]["busy"]["read"]==[[2,""]])
        a.act("study",op="invite",target=b.uid,id=session["id"])
        wait(lambda:b.social["study"]["inbox"])
        ticket=b.social["study"]["inbox"][0]["id"]
        assert session["id"] not in json.dumps(b.social)
        b.act("study",op="reply",id=ticket,accept=True)
        a.act("privacy",invisible=True)
        wait(lambda:b.social["study"]["busy"]["read"]==[[2,""]] and a.uid not in b.people)
        a.act("privacy",invisible=False)
        a.act("study",op="stop",id=session["id"])
        print("PASS  room-local seat identities, atomic reservation and private study invitation")

        a.move(room="lab",x=5100,z=2)
        b.move(room="lab",x=5100,z=3)
        board=a.act("bridge",op="create")["room"]
        joined=b.act("bridge",op="join",code=board["code"])["room"]
        assert len(joined["members"])==2
        wait(lambda:a.social["bridge"]["room"] and len(a.social["bridge"]["room"]["members"])==2)
        assert not c.social["bridge"]["room"]
        a.act("bridge",False,op="load",step=5,code=board["code"],v=board["v"])
        b.act("bridge",op="load",step=5,code=board["code"],v=joined["v"])
        wait(lambda:a.social["bridge"]["room"]["p"]==5)
        assert not h.social._errors
        for p in (a,b,c):
            p.close()
        print("PASS  private bridge board, version conflict and synchronized load")


def exercise(peers, seconds):
    """Move everyone in a small area. Each player keeps one HTTP/1.1 uplink."""
    n = len(peers)
    release = threading.Barrier(n + 1, timeout=10)
    # Windows Python 3.12 can report 74 ms of real time as four 15.625 ms
    # clock ticks. Keep the same 8 Hz target and respect the host's 65 ms
    # minimum even when a busy client has to reschedule its next request.
    cooldown = max(.074, .065 + time.get_clock_info("monotonic").resolution)
    def run(i):
        p = peers[i]
        client = HTTPConnection(*p.srv.server_address, timeout=20)
        release.wait()
        started = time.monotonic()
        next_frame = started + i * .125 / n
        latencies = []
        state = dict(SAMPLE, name="同学"+str(i), kp=200+i)
        try:
            while next_frame < started + seconds:
                time.sleep(max(0, next_frame-time.monotonic()))
                phase = i/n + .2*len(latencies)
                state.update(x=round(i*.353 + 3*math.sin(phase),3), z=round(50 + 3*math.cos(phase),3))
                sent = time.monotonic()
                p.post("sync",state,connection=client)
                now = time.monotonic()
                latencies.append(now-sent)
                next_frame = max(next_frame + .125, now + cooldown)
        finally:
            client.close()
        return (p.uid,(state["x"],state["z"]),latencies)
    # Wait for the preceding join burst to clear the pose throttle.
    time.sleep(.09)
    with ThreadPoolExecutor(max_workers=n) as pool:
        jobs = [pool.submit(run,i) for i in range(n)]
        old = sum(p.bytes for p in peers)
        previous = sum(p.packet_count for p in peers)
        release.wait()
        start = time.monotonic()
        results = [j.result() for j in jobs]
        locations = {uid:pos for uid,pos,_ in results}
        latency = sorted(t for _,_,updates in results for t in updates)
        # Every received position should converge to the final upload, even
        # if the client skipped intermediate samples during the movement burst.
        def done():
            for p in peers:
                visible = p.people.copy()
                same = sum(other.social["line"] == p.social["line"] for other in peers)
                if len(visible) != min(room.social.VIEW_LIMIT, same-1):
                    return False
                for uid,pos in visible.items():
                    if (pos.get("x"),pos.get("z")) != locations[uid]:
                        return False
            return True
        wait(done,12)
        elapsed = time.monotonic()-start
        byte_count = sum(p.bytes for p in peers)-old
        messages = sum(p.packet_count for p in peers)-previous
        p95 = latency[int(.95*(len(latency)-1))]
        print("PASS  %.2fs continuous walk, %d uploads, %.2f uploads/player/s, %.2f frames/player/s, "
              "p95 %.1f ms, %.2f KiB/player/s SSE, final positions match" %
              (elapsed, len(latency), len(latency)/n/seconds, messages/n/elapsed, p95*1000, byte_count/n/elapsed/1024))
        return len(latency)


def load(page,n,lines=False,extensions=False,seconds=0):
    options=dict(capacity=max(50,n),lines=lines)
    if extensions:
        options["modules"]=room.social.MODULES
    start=time.monotonic()
    with server(page,**options) as h, ThreadPoolExecutor(max_workers=min(n,32)) as pool:
        peers=list(pool.map(lambda i:Student(h),range(n)))
        if n>=50:
            Student(h,auto=False).open(503)
        def move(i,cycle):
            p=peers[i]
            p.move(name="同学"+str(i),x=cycle*2+i*.353,kp=200+i,area="主楼广场")
        for k in range(3):
            list(pool.map(lambda i:move(i,k),range(n)))
        wait(lambda:all(p.social.get("total")==n and len(p.social["people"])==n-1 for p in peers),20)
        counts=Counter(p.social["line"] for p in peers)
        if lines:
            assert counts[1]==min(50,n)
        else:
            assert len(counts)==1
        wait(lambda:all(len(p.people)==min(room.social.VIEW_LIMIT,counts[p.social["line"]]-1)
                        for p in peers),15)
        viewer = peers[0]
        if not lines and n >= room.social.VIEW_LIMIT + 3:
            team, photo = peers[-2:]
            # Initial full crowd deliberately places both partners well outside
            # this viewer's nearest 49. Explicit consent must bring both back.
            wait(lambda:team.uid not in viewer.people and photo.uid not in viewer.people)
            for other,kind in ((team,"team"),(photo,"photo")):
                viewer.act("invite",target=other.uid,kind=kind)
                wait(lambda:other.social.get("inbox"))
                other.act("respond",id=other.social["inbox"][0]["id"],accept=True)
            wait(lambda:all(p.uid in viewer.people and viewer.uid in p.people for p in (team,photo)))
            print("PASS  one full-world directory, nearest %d characters, team and photo priority" %
                  room.social.VIEW_LIMIT)
        poses=3*n+(exercise(peers,seconds) if seconds else 0)
        if not lines and n >= room.social.VIEW_LIMIT + 3:
            assert all(p.uid in viewer.people and viewer.uid in p.people for p in (team,photo))
        sent=peers[:min(n,50)]
        list(pool.map(lambda p:p.post("chat",dict(text="云游大工："+p.uid)),sent))
        expected=Counter(p.social["line"] for p in sent)
        wait(lambda:all(len(p.messages)==expected[p.social["line"]] for p in peers),15)
        for p in peers:
            assert p.social.get("total")==n and len(p.social["people"])==n-1
            assert len(set(m["id"] for m in p.messages))==len(p.messages)
            assert not p.errors
        packets=sum(p.packet_count for p in peers)
        elapsed=time.monotonic()-start
        total=sum(p.bytes for p in peers)
        received=sum(len(p.messages) for p in peers)
        print("PASS  %d simultaneous clients, lines=%s, %d poses, %d personalized snapshots, "
              "%d chats delivered %d times, %.2f MiB, %.2f s, modules=%s" %
              (n,dict(counts),poses,packets,len(sent),received,total/1048576,elapsed,list(h.social.extensions)))
        list(pool.map(lambda p:p.close(),peers))
        assert not h.peers


def browser_check(h,tls):
    import os
    import shutil
    from playwright.sync_api import sync_playwright
    url=h.url
    req, external, errors = [], [], []
    source=(ROOT/"src/network.js").read_text(encoding="utf8")
    def local(route):
        address=route.request.url
        if address.startswith(h.origin+"/"):
            req.append(urlsplit(address).path)
            return route.continue_()
        external.append(address)
        route.abort()
    with sync_playwright() as driver:
        flags=["--disable-background-networking","--disable-sync","--no-first-run","--no-proxy-server"]
        if tls:
            flags.append("--host-resolver-rules=MAP room.localhost 127.0.0.1")
        exe=os.getenv("CHROMIUM_PATH") or shutil.which("chromium") or shutil.which("google-chrome")
        b=driver.chromium.launch(executable_path=exe,headless=True,args=flags)
        contexts=[b.new_context(ignore_https_errors=tls) for i in range(2)]
        for ctx in contexts:
            ctx.route("**/*",local)
        a,c=[ctx.new_page() for ctx in contexts]
        def prepare(page,x):
            page.on("pageerror",lambda e:errors.append(str(e)))
            page.goto(url+("?lite=1" if page is c and h.public_world else ""),wait_until="domcontentloaded")
            page.add_script_tag(content=source)
            page.evaluate("""p=>{
               window.me=p;window.notices=[];window.log=[];window.chat=[];
               window.net=createCampusNetwork(s=>log.push(s),m=>chat.push(m),e=>notices.push(e));
               window.step=()=>net.update(me,.016);
               step();window.timer=setInterval(step,16);
            }""",dict(SAMPLE,x=x))
            assert page.evaluate("net.invite()")==url
            assert page.evaluate("net.worldAvailable()") is h.public_world
            assert page.evaluate("net.status().online") is False
            assert page.evaluate("net.connect('https://unknown.invalid/').ok") is False
            assert page.evaluate("net.act('friend',{})")["ok"] is False
        def connect(page):
            assert page.evaluate("net.connect().ok")
            page.wait_for_function("net.status().online&&net.social().enabled",timeout=8000)
            return page.evaluate("net.status().id")
        prepare(a,0);prepare(c,400)
        assert "/events" not in req and "/sync" not in req
        aid,cid=connect(a),connect(c)
        assert aid!=cid
        assert a.evaluate("net.status().temporary") is False
        a.wait_for_function("net.social().total===2&&net.social().people.length===1")
        c.wait_for_function("net.social().total===2&&net.social().people.length===1")
        assert not a.evaluate("net.peers()")
        assert a.evaluate("net.social().people[0].id")==cid
        assert a.evaluate("net.social().people[0].look")==SAMPLE["look"]
        assert abs(a.evaluate("net.now()")-time.time())<3
        assert a.evaluate("net.act('friend',{target:net.social().people[0].id})")["ok"]
        c.wait_for_function("net.social().inbox.length===1")
        assert c.evaluate("net.act('respond',{id:net.social().inbox[0].id,accept:true})")["ok"]
        a.wait_for_function("net.social().friends.length===1")
        if h.public_world:
            assert a.evaluate("net.act('meet',{target:net.social().friends[0].id})")["pos"]["x"]==400
            assert c.evaluate("net.act('privacy',{strangers:false})")["ok"]
        assert not a.evaluate("net.act('meet',{target:net.social().friends[0].id})")["ok"]
        assert c.evaluate("net.act('privacy',{share:true})")["ok"]
        a.wait_for_function("net.social().friends[0].canMeet")
        assert a.evaluate("net.act('meet',{target:net.social().friends[0].id})")["pos"]["x"]==400
        c.evaluate("me.x=1;step()")
        a.wait_for_function("net.peers()[0]?.look===45678")
        c.evaluate("me.x=2.5;me.action='wave';step()")
        a.wait_for_function("net.peers()[0]?.x===2.5&&net.peers()[0].action==='wave'")
        c.evaluate("me.x=3;me.look=9;step()")
        a.wait_for_function("net.peers()[0]?.x===3&&net.peers()[0].look===9")
        assert a.evaluate("net.say('在凌水湖等你🦢').ok")
        c.wait_for_function("chat[0]?.text==='在凌水湖等你🦢'&&!chat[0].own")
        a.wait_for_function("chat[0]?.own")
        assert c.evaluate("net.act('privacy',{invisible:true})")["ok"]
        a.wait_for_function("net.peers().length===0&&net.social().people.length===0")
        assert not a.evaluate("net.act('meet',{target:net.social().friends[0].id})")["ok"]
        c.evaluate("net.disconnect()")
        a.wait_for_function("net.status().total===1")
        assert c.evaluate("net.social().people.length===0&&!net.social().enabled")
        prepare(c,4)
        assert connect(c)==cid
        c.wait_for_function("net.social().friends.length===1&&net.social().invisible")
        assert c.evaluate("net.act('privacy',{invisible:false})")["ok"]
        a.wait_for_function("net.peers().length===1")
        if not tls:
            guest=contexts[0].new_page()
            prepare(guest,3)
            assert not guest.evaluate("net.connectGuest().ok")
            assert guest.evaluate("net.connect().ok")
            guest.wait_for_function("net.status().canJoinGuest",timeout=8000)
            assert not guest.evaluate("net.status().online||net.status().guest")
            assert a.evaluate("net.social().total") == 2 and len(h.peers)==2
            assert guest.evaluate("net.connectGuest().ok")
            guest.wait_for_function("net.status().online&&net.social().enabled",timeout=8000)
            gid=guest.evaluate("net.status().id")
            assert gid not in (aid,cid)
            assert guest.evaluate("net.status().guest")
            assert guest.evaluate("net.status().temporary&&!net.transferInfo().available")
            a.wait_for_function("net.social().total===3")
            assert a.evaluate("net.social().viewLimit===49&&net.social().capacity===3")
            extra=contexts[1].new_page()
            prepare(extra,4)
            assert extra.evaluate("net.connect().ok")
            extra.wait_for_function("net.status().canJoinGuest",timeout=8000)
            assert extra.evaluate("net.connectGuest().ok")
            extra.wait_for_function("net.status().state==='error'")
            assert extra.evaluate("net.status().message.includes('已满')&&!net.status().canJoinGuest")
            assert len(h.peers)==3 and a.evaluate("net.social().lines.length===1")
            extra.close()
            guest.evaluate("me.area='凌水湖';step()")
            a.wait_for_function("net.social().people.some(p=>p.area==='凌水湖')")
            guest.evaluate("net.disconnect()")
            guest.close()
            a.wait_for_function("net.social().total===2&&net.social().people.length===1")
            no_storage=contexts[0].new_page()
            prepare(no_storage,5)
            no_storage.evaluate("""Object.defineProperty(window,'localStorage',{get(){throw new Error('denied')}});void 0""")
            assert connect(no_storage) not in (aid,cid)
            assert no_storage.evaluate("net.status().temporary&&!net.status().guest&&!net.transferInfo().available")
            no_storage.evaluate("net.disconnect()")
            no_storage.close()
            wait(lambda:len(h.peers)==2)
            # A transient event-stream interruption does not replace the account.
            peer=next(p for p in h.peers.values() if p.uid==aid)
            pid=next(k for k,p in h.peers.items() if p.uid==aid)
            h.update(pid,"127.0.0.1",None,peer.session)
            a.wait_for_function("log.some(s=>s.state==='retrying')",timeout=8000)
            a.wait_for_function("net.status().online&&net.social().friends.length===1",timeout=10000)
            assert a.evaluate("net.status().id")==aid
            # Reload immediately without explicitly disconnecting, while the
            # previous page's leave request may still be queued in Chromium.
            prepare(a,3)
            assert connect(a)==aid
            a.wait_for_function("net.social().friends.length===1")
            assert not a.evaluate("net.status().guest")
        for page in (a,c):
            page.evaluate("net.disconnect()")
        wait(lambda:not h.peers)
        assert not errors and not external,(errors,external)
        print("PASS  Chromium shared world, %s, %s, persistent ID, invitation and profile visibility" %
              ("HTTPS" if tls else "HTTP","stable URL" if h.public_world else "keyed URL"))
        if h.public_world and not tls:
            restart_check(b,source)
        b.close()


def restart_check(browser,source):
    # Stop the entire service, including the TCP listener. An old /sync
    # keep-alive may still receive a plain 503 from the draining host.
    with tempfile.TemporaryDirectory() as tmp:
        file=Path(tmp)/room.PAGE
        file.write_text('<!doctype html><head><meta charset="utf-8"></head>',encoding="utf8")
        p=browser.new_page()
        with server(file) as first:
            port=first.server_port
            p.route("**/*",lambda r:r.continue_() if r.request.url.startswith(first.url) else r.abort())
            p.goto(first.url)
            p.add_script_tag(content=source)
            p.evaluate("m=>{window.net=createCampusNetwork();net.update(m,.1);net.connect()}",SAMPLE)
            p.wait_for_function("net.status().online&&net.social().total===1",timeout=8000)
            uid=p.evaluate("net.status().id")
            wait(lambda:any(peer.pose for peer in first.peers.values()))
        p.wait_for_function("net.status().state==='retrying'",timeout=8000)
        p.wait_for_timeout(1250)  # allow the first retry while the service is down
        assert p.evaluate("net.status().state==='retrying'")
        with server(file,port=port) as second:
            p.wait_for_function("net.status().online&&net.social().total===1",timeout=10000)
            assert p.evaluate("net.status().id")==uid and len(second.peers)==1
            p.close()
        print("PASS  Real host outage, automatic rejoin after restart, original identity")


def browser(page):
    for mode in (True,False):
        with server(page,public_world=mode,capacity=3) as h:
            browser_check(h,False)
    import ssl
    import shutil
    import subprocess
    from http.server import ThreadingHTTPServer
    from network_https import Relay
    openssl=shutil.which("openssl")
    if not openssl:
        print("SKIP  TLS loopback test needs local openssl")
        return
    with tempfile.TemporaryDirectory() as folder:
        key,cert=(Path(folder)/name for name in ("key.pem","cert.pem"))
        subprocess.run([openssl,"req","-x509","-newkey","rsa:2048","-sha256","-nodes","-keyout",str(key),
                        "-out",str(cert),"-days","1","-subj","/CN=room.localhost"],check=True,capture_output=True)
        context=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        context.load_cert_chain(cert,key)
        with ThreadingHTTPServer(("127.0.0.1",0),Relay) as proxy:
            proxy.socket=context.wrap_socket(proxy.socket,server_side=True)
            with server(page,public_origin="https://room.localhost:%d"%proxy.server_port) as h:
                proxy.backend=h.server_address
                worker=threading.Thread(target=proxy.serve_forever,daemon=True)
                worker.start()
                try:
                    browser_check(h,True)
                finally:
                    proxy.shutdown()
                    worker.join(3)



def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--load",type=int,default=0)
    parser.add_argument("--seconds",type=int,default=0,help="Additional seconds of continuous movement (1..60)")
    parser.add_argument("--browser",action="store_true")
    parser.add_argument("--extensions",action="store_true")
    parser.add_argument("--lines",action="store_true")
    opt=parser.parse_args()
    if not 0 <= opt.load <= 200 or not 0 <= opt.seconds <= 60 or (opt.seconds and not opt.load):
        parser.error("provide --load 1..200 and optionally --seconds 1..60")
    with tempfile.TemporaryDirectory(prefix="dut-world-") as tmp:
        page=Path(tmp)/room.PAGE
        page.write_text('<!doctype html><head><meta charset="utf-8"><title>DUT</title></head><body></body>',encoding="utf-8")
        cases(page)
        if opt.extensions:
            extension_cases(page)
        if opt.load:
            load(page,opt.load,opt.lines,opt.extensions,opt.seconds)
        if opt.browser:
            browser(page)


if __name__ == "__main__":
    main()
