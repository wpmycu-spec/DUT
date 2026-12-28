"""Targeted SSE checks. No external dependencies, only local sockets and memory.

python3 -B tests/network_delivery.py
"""
from contextlib import redirect_stderr
from io import StringIO
import json
from pathlib import Path
import socket
import tempfile
import threading
from types import SimpleNamespace
from unittest.mock import patch

from network_perf import host, pose, request, run_upload, social
from network_world import room, server, Student, wait


class Sink:
    """Simulate an OS send buffer accepting small parts of one frame."""
    def __init__(self, quota):
        self.quota = quota
        self.raw = bytearray()

    def fileno(self):
        return 1

    def send(self, data):
        if self.quota == 0:
            raise BlockingIOError()
        fragment = data[:self.quota]
        self.raw.extend(fragment)
        return len(fragment)

    def events(self):
        return [json.loads(row[6:]) for row in self.raw.split(b"\n\n") if row.startswith(b"data: ")]


def delivery():
    h, players = host(4)
    h.active = h.batched = True
    h.ready = threading.Event()
    h.subscriptions = set()
    a,b,c,d = players

    def subscribe(p, quota):
        sub = room.Subscription(p.pid, p, Sink(quota))
        h.subscriptions.add(sub)
        return sub

    def flush():
        with patch.object(room, "readable", return_value=set()):
            h._flush_streams()

    try:
        for i,p in enumerate(players):
            pose(h,p,i)
        slow = subscribe(a, 7)
        fast = subscribe(b, None)
        stopped = subscribe(c, 0)
        # A different request can take the world lock even while the writer
        # is still inside the operating system's send call.
        def available():
            with h.gate:
                lock_available.set()
        lock_available = threading.Event()
        send = fast.socket.send
        def verify_lock(data):
            fast.socket.send = send
            worker = threading.Thread(target=available, daemon=True)
            worker.start()
            assert lock_available.wait(3)
            worker.join(3)
            return send(data)
        fast.socket.send = verify_lock
        h.publish()
        initial = a.packet
        a.social_patch = {"total":4}
        flush()
        assert slow.tail and stopped.tail and not fast.tail
        assert len(fast.socket.events()) == 1
        # Preserve message order while skipping stale movement and roster
        # frames for one consumer. Other players must keep receiving updates.
        slow.socket.quota = 0
        size = len(slow.tail)
        for n in (1,2):
            a.pending.append(social.sse({"notice":n}))
            a.social_patch.update(total=4-n)
            pose(h,d,3,x=n+2.4,extra=n)
            h.publish()
            flush()
            assert len(slow.tail) == size
        assert len(fast.socket.events()) == 3
        assert len(a.pending) == 2 and a.social_patch == {"total":2}
        # A slow subscriber can hold one unfinished batch and its existing
        # bounded queue. No per-tick copies of superseded updates accumulate.
        assert c.pending.maxlen == 192
        stopped.sent -= 3.51
        slow.socket.quota = None
        flush()
        assert stopped.done.is_set() and stopped not in h.subscriptions
        assert len(a.pending) == 2 and not slow.tail
        assert not fast.done.is_set() and not slow.done.is_set()
        flush()
        flush()
        events = slow.socket.events()
        assert len(events)==6 and events[1]["social"]["total"]==4 and events[3]["social"]["total"]==2
        assert [e["notice"] for e in events if "notice" in e] == [1,2]
        assert events[2]==json.loads(h.social.frame(initial, a.packet, 2)[6:])
        assert events[2]["players"][0]["extra"]==2 and not a.pending
        assert a.social_patch=={}
        last = bytes(fast.socket.raw)
        flush()
        assert bytes(fast.socket.raw)==last
        b.terminal = social.sse({"event":{"topic":"transfer","type":"sent"}})
        del h.peers[b.pid]
        fast.socket.quota = 2
        flush()
        assert not fast.done.is_set() and fast.tail
        fast.socket.quota = None
        flush()
        assert fast.done.is_set() and bytes(fast.socket.raw)==last+b.terminal
        print("PASS  partial writes, one pending batch, independent progress, expiry, terminal notification")
    finally:
        h.social.close()


def socket_delivery():
    # Exercise real nonblocking socket sends with a modest send buffer. The
    # kernel may still choose to accept the full batch in one call.
    sender, receiver = socket.socketpair()
    with sender, receiver:
        sender.setsockopt(socket.SOL_SOCKET, socket.SO_SNDBUF, 4096)
        sender.setblocking(False)
        receiver.settimeout(3)
        sub = room.Subscription("test", SimpleNamespace(patches=2), sender)
        cards = [dict(id=f"p_{i:022}", name=f"同学{i}", title="校园漫游者",
                      area="主楼广场", activity="散步", canMeet=False) for i in range(119)]
        packet = {}
        at = 100
        assert sub.write(social.Community, at, packet, {"people":cards}, None)
        data = bytearray()
        while sub.tail:
            data.extend(receiver.recv(8192))
            assert sub.write(social.Community, at, packet, None, None)
        sender.shutdown(socket.SHUT_WR)
        while part := receiver.recv(8192):
            data.extend(part)
        frames = [json.loads(row[6:]) for row in data.split(b"\n\n") if row]
        assert frames[0]=={"players":[]}
        assert frames[1]["social"]["people"]==cards and len(frames)==2
    print("PASS  nonblocking local socket pair delivered an intact 119-card directory")


def readiness():
    a,b = socket.socketpair()
    with a,b:
        assert room.readable([a])==set()
        b.sendall(b"x")
        assert room.readable([a])=={a.fileno()}
        assert a.recv(1)==b"x"
        b.close()
        assert room.readable([a])=={a.fileno()}
    batches = []
    def select_group(socks, writes, errors, timeout):
        assert not writes and not errors and timeout==0
        batches.append(len(socks))
        return [socks[-1]],[],[]
    with patch.object(room,"select",SimpleNamespace(select=select_group)):
        sockets = [SimpleNamespace(fileno=lambda i=i: 1200+i) for i in range(200)]
        assert room.readable(sockets)=={1263,1327,1391,1399}
        assert batches==[64,64,64,8]
    print("PASS  real socket readiness and EOF, simulated platforms without poll")


def recovery(path):
    # If the platform cannot poll a set of sockets, the one existing stream
    # closes. A new subscription must work through the original writer.
    with server(path) as h:
        a = Student(h)
        a.move()
        assert a.stream.getheader("X-Accel-Buffering")=="no"
        wait(lambda:a.social.get("total")==1)
        log = StringIO()
        with redirect_stderr(log), patch.object(room,"readable",side_effect=OSError()):
            h.ready.set()
            wait(lambda:not h.batched and a.pid not in h.peers)
        assert "OSError" in log.getvalue() and a.credential not in log.getvalue()
        a.close()
        b,c = Student(h,a.credential),Student(h)
        assert b.uid==a.uid
        b.move(x=1)
        c.move(x=2)
        wait(lambda:b.uid in c.people and c.uid in b.people)
        c.post("chat",{"text":"水杉路见"})
        wait(lambda:b.messages)
        assert b.messages[0]["text"]=="水杉路见"
        c.act("privacy",invisible=True)
        wait(lambda:c.uid not in b.people)
        b.close()
        c.close()
        wait(lambda:not h.peers)
    assert not h.dispatcher.is_alive() and not h.worker.is_alive()
    print("PASS  writer fallback, same account, privacy, chat and orderly teardown")


def presence(path):
    with server(path) as h:
        observer, *others = (Student(h) for _ in range(5))
        for p in [observer, *others]:
            p.move()
        wait(lambda:observer.social.get("total")==5)
        # Model four half-open clients behind a proxy without a final /leave.
        with h.gate:
            for p in others:
                h.peers[p.pid].active -= 36
            h.peers[observer.pid].active -= 21
            h.ready.set()
        wait(lambda:observer.social.get("total")==1 and not observer.social["people"])
        assert set(h.peers)=={observer.pid} and not observer.people
        for p in others:
            p.close()
        observer.close()
    print("PASS  five online to one after four lost clients, idle observer retained")


def coordinates():
    h, students = host(2)
    try:
        p = students[0]
        for turn,(room,x,z,action,studying) in enumerate([
                ("",-120.435,10.2,"walk",False),
                ("read",5003.5,-1.12,"sit",True),
                ("",401,230,"wave",False)]):
            pose(h,p,turn,name="同学🐾",room=room,x=x,z=z,action=action,studying=studying)
            for yaw in (.0,-.0,-2.107,3.117):
                request(p,[x-1.25,1,z+.25,yaw])
                run_upload([p])
                data = p.pose
                a = {k:data[k] for k in ("id","name","title","color","extra","look","x","y","z","yaw","room","action","studying")}
                b = [data[k] for k in ("id","x","y","z","yaw","action","studying")]
                compact = [round(data[k]*1000) for k in ("x","y","z","yaw")]
                compact.append(social.ACTIONS.index(action) | (16 if studying else 0))
                assert p.pose_bytes==p.sample[1]==social.encode(a)
                assert p.sample[2]==social.encode(b)
                assert p.sample[3]==social.encode(compact)[1:]
    finally:
        h.social.close()

if __name__=="__main__":
    coordinates()
    print("PASS  full/v1/v2 wire bytes, room and action changes after compact uploads")
    delivery()
    socket_delivery()
    readiness()
    with tempfile.TemporaryDirectory() as temp:
        page = Path(temp)/room.PAGE
        page.write_bytes(b"<!doctype html><head></head>")
        recovery(page)
        presence(page)
