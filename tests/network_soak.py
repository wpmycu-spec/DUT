"""Isolated loopback load and disconnect tests for the public world.

python -B tests/network_soak.py --clients 120 --seconds 30 --cycles 3 [--compact] [--timings]

One server process plus real HTTP/SSE clients in the parent process. The
temporary database is private to this test. No external services or packages.
"""
from __future__ import annotations

import argparse
import asyncio
from collections import deque
import json
import math
import multiprocessing
import os
from pathlib import Path
import secrets
import sys
import tempfile
import threading
import time

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import room


def stats(server):
    """Resource counters are best effort. Peers and worker counts are portable."""
    with server.gate:
        result = dict(online=len(server.social.online()), peers=len(server.peers),
                      streams=len(server.social.online_users),
                      queued=sum(len(p.pending) for p in server.peers.values()),
                      cpu=round(time.process_time(), 3), threads=threading.active_count())
    try:
        result["fds"] = len(os.listdir("/proc/self/fd"))
        rss = Path("/proc/self/statm").read_text().split()[1]
        result["rss_MiB"] = round(int(rss) * os.sysconf("SC_PAGE_SIZE") / 1048576, 2)
    except (OSError, AttributeError, ValueError):
        pass
    return result


class Timings:
    """Optional probes in the test process only. Never retain request data."""
    def __init__(self, server):
        self.enabled = False
        self.cpu = getattr(time, "thread_time_ns", None)
        self.samples = {k: deque(maxlen=16384) for k in
                        ("post", "lock_wait", "lock_held", "tick", "publish", "wake", "frame", "flush")}

        def wrap(label, method):
            def measure(*args, **kwargs):
                if not self.enabled:
                    return method(*args, **kwargs)
                start = self.mark()
                result = method(*args, **kwargs)
                self.record(label, start, self.mark())
                return result
            return measure

        # Acquire the same reentrant Condition one level earlier, so the
        # wait and mutation are distinguishable without modifying the server.
        update = server.update
        def sync(*args, **kwargs):
            if not self.enabled:
                return update(*args, **kwargs)
            start = self.mark()
            with server.gate:
                acquired = self.mark()
                result = update(*args, **kwargs)
            self.record("lock_held", acquired, self.mark())
            self.record("lock_wait", start, acquired)
            return result

        class MeasuredHandler(room.Handler):
            do_POST = wrap("post", room.Handler.do_POST)

        server.RequestHandlerClass = MeasuredHandler
        server.update = sync
        if hasattr(server, "_flush_streams"):
            server._wake = wrap("wake", server._wake)
            server._flush_streams = wrap("flush", server._flush_streams)
        else:
            server.gate.notify_all = wrap("wake", server.gate.notify_all)
        for name in ("tick", "publish", "frame"):
            setattr(server.social, name, wrap(name, getattr(server.social, name)))

    def mark(self):
        return time.perf_counter_ns(), self.cpu() if self.cpu else 0

    def record(self, name, start, end):
        self.samples[name].append((end[0]-start[0], end[1]-start[1]))

    def finish(self):
        self.enabled = False
        report = {}
        for name, queue in self.samples.items():
            values = queue.copy()
            if values:
                idx = int((len(values)-1)*.95)
                wall, cpu = (sorted(column)[idx]/1e6 for column in zip(*values))
                report[name] = (len(values), wall, cpu if self.cpu else None)
        return report


def host(page, capacity, pipe, timings=False):
    with room.CampusRoom(Path(page), public_world=True, capacity=capacity) as server:
        assert server.server_address[0] == "127.0.0.1"
        probe = Timings(server) if timings else None
        thread = threading.Thread(target=server.serve_forever, args=(.05,), daemon=True)
        thread.start()
        try:
            pipe.send((server.server_port, stats(server), list(server.social.extensions)))
            while True:
                op = pipe.recv()
                if op == "status":
                    pipe.send(stats(server))
                elif op == "start" and probe:
                    probe.enabled = True
                    pipe.send(True)
                elif op == "finish" and probe:
                    pipe.send(probe.finish())
                else:
                    break
        finally:
            server.shutdown()
            thread.join(3)
            pipe.close()


class Client:
    def __init__(self, i, port, *, compact=False, idle=False):
        self.name = "同学" + str(i)
        self.i, self.port = i, port
        self.compact,self.idle=compact,idle
        self.account = secrets.token_hex(32)
        self.uid = None
        self.stream = self.out = self.task = None
        self.pos = (round(i*.22, 3), 6)
        self.reset()

    def reset(self):
        self.near, self.cards = {}, set()
        self.beacon_count = 0
        self.n = self.bytes = self.frames = self.rosters = 0
        self.hello = False
        self.pid = "soak_" + secrets.token_hex(9)
        self.session = secrets.token_hex(16)
        self.latencies = []
        self.serial = self.full_at = None
        self.short = self.raw = self.wire = self.sequence_headers = 0

    def request(self, method, path, body=b""):
        origin = "127.0.0.1:" + str(self.port)
        head = (f"{method} /{path}?id={self.pid} HTTP/1.1\r\nHost: {origin}\r\n"
                f"Origin: http://{origin}\r\nX-Campus-Session: {self.session}\r\n")
        if path == "events":
            head += f"X-Campus-Account: {self.account}\r\nX-Campus-Patches: 2\r\n"
            if self.compact:
                head += f"{room.SYNC}: 1\r\n"
        else:
            head += f"Content-Type: application/json\r\nContent-Length: {len(body)}\r\n"
            if self.compact:
                header = f"{room.SYNC}: {self.serial}\r\n"
                self.sequence_headers += len(header)
                head += header
        return (head+"\r\n").encode("ascii")+body

    async def open(self):
        self.reset()
        reader,self.stream = await asyncio.open_connection("127.0.0.1",self.port,limit=1048576)
        self.stream.write(self.request("GET","events"))
        reply = await reader.readuntil(b"\r\n\r\n")
        assert reply.startswith(b"HTTP/1.1 200 ") and b"text/event-stream" in reply, reply
        self.task = asyncio.create_task(self.listen(reader))
        self.responses,self.out = await asyncio.open_connection("127.0.0.1",self.port)
        if self.compact:
            await wait(lambda:self.hello)
            assert self.serial is not None
        await self.sync()

    async def sync(self):
        pose = dict(name=self.name, title="大工同学", color=self.i % 32, extra=self.i % 4,
                    look=self.i*317, room="", x=self.pos[0], y=2, z=self.pos[1], yaw=.3,
                    action="idle" if self.idle else "walk", activity="自由探索" if self.idle else "散步",
                    area="主楼广场", college="力学与航空航天学院")
        started = time.perf_counter()
        # This test route changes only coordinates. The full browser test
        # covers changing clothes, rooms, actions and privacy settings.
        short = self.compact and self.full_at is not None and started-self.full_at<5
        full = room.social.encode(pose)
        body = room.social.encode([pose[k] for k in room.COORDS]) if short else full
        self.out.write(self.request("POST","sync",body))
        reply = await self.responses.readuntil(b"\r\n\r\n")
        assert reply.startswith(b"HTTP/1.1 204 "), reply
        if self.compact:
            self.serial += 1
            if not short:
                self.full_at = started
            self.short += int(short)
            self.raw += len(full)
            self.wire += len(body)
        self.latencies.append(time.perf_counter()-started)

    async def listen(self, reader):
        while line := await reader.readline():
            self.bytes += len(line)
            if not line.startswith(b"data: "):
                continue
            msg = json.loads(line[6:])
            if "welcome" in msg:
                uid = msg["welcome"]["id"]
                assert self.uid in (None,uid) and uid != self.pid and uid != self.account
                assert msg["welcome"]["line"] == 1 and not msg["welcome"]["split"]
                self.serial=msg["welcome"].get("sync")
                assert self.compact==(self.serial is not None)
                self.uid, self.hello = uid, True
            elif "social" in msg:
                self.rosters += 1
                data = msg["social"]
                self.n = data.get("total",self.n)
                if "beacons" in data:
                    self.beacon_count = len(data["beacons"])
                if "people" in data:
                    self.cards.clear()
                for uid in msg.get("out", []):
                    self.cards.remove(uid)
                for card in data.get("people", msg.get("cards", [])):
                    assert not {"x","y","z","yaw","room","pose","account","session"}.intersection(card)
                    self.cards.add(card["id"])
            elif "players" in msg:
                self.frames += 1
                if not msg.get("patch"):
                    self.near.clear()
                slots = sorted(self.near) if msg.get("patch")==2 else None
                for uid in msg.get("gone",[]):
                    del self.near[uid]
                for uid,x,_,z,*_rest in msg.get("move",[]):
                    if slots is not None:
                        uid,x,z=slots[uid],x/1000,z/1000
                    assert uid in self.near
                    self.near[uid] = (x,z)
                for p in msg["players"]:
                    self.near[p["id"]] = (p["x"], p["z"])
                assert self.uid not in self.near and len(self.near) <= room.social.VIEW_LIMIT

    async def move(self, start, count, seconds):
        self.latencies.clear()
        schedule = start + self.i*.125/count
        while schedule < start+seconds:
            await asyncio.sleep(max(0, schedule-time.perf_counter()))
            phase = .22*len(self.latencies)+self.i/count
            self.pos = (round(self.i*.22+2*math.sin(phase),3), round(6+2*math.cos(phase),3))
            await self.sync()
            schedule = max(schedule+.125, time.perf_counter()+.074)

    def live(self):
        if self.task.done():
            self.task.result()
            raise AssertionError("SSE stream closed before the expected disconnect")

    async def drop(self):
        # No /leave. A lost socket must remove the old session promptly.
        for writer in (self.stream,self.out):
            if writer is not None:
                writer.transport.abort()
        if self.task:
            try:
                await self.task
            except (ConnectionError, asyncio.IncompleteReadError):
                pass
        self.task = self.stream = self.out = None


async def wait(test, timeout=12):
    start = time.perf_counter()
    while not test():
        assert time.perf_counter()-start < timeout, "timed out waiting for state convergence"
        await asyncio.sleep(.05)


def verify(players):
    ids = {p.uid for p in players}
    if None in ids or len(ids) != len(players):
        return False
    final = {p.uid:p.pos for p in players}
    for p in players:
        p.live()
        if not p.hello or p.n != len(players) or p.cards != ids-{p.uid}:
            return False
        if len(p.near) != min(len(ids)-1,room.social.VIEW_LIMIT):
            return False
        if any(final.get(uid) != pos for uid,pos in p.near.items()):
            return False
    return True


async def open_all(players):
    # Keep connection requests staggered on hosts with small listen queues.
    async def start(i, p):
        await asyncio.sleep(.003*i)
        await p.open()
    await asyncio.gather(*(start(i,p) for i,p in enumerate(players)))


async def exercise(page, opt):
    ctx = multiprocessing.get_context("spawn")
    parent, child = ctx.Pipe()
    server = ctx.Process(target=host, args=(page,opt.clients,child,opt.timings))
    server.start()
    child.close()
    def status(command="status"):
        parent.send(command)
        assert parent.poll(8)
        return parent.recv()
    players = []
    try:
        assert parent.poll(10)
        port,base,features = parent.recv()
        print("START", opt.clients, "real loopback clients, modules",features,"baseline",base,flush=True)
        players = [Client(i,port,compact=opt.compact) for i in range(opt.clients)]
        await open_all(players)
        await wait(lambda:verify(players),20)
        mid = status()
        assert mid["online"] == mid["streams"] == mid["peers"] == opt.clients
        print("PASS  complete single-world directory and capped nearby poses",mid,flush=True)
        initial = sum(p.bytes for p in players),sum(p.frames for p in players)
        if opt.timings:
            assert status("start")
        start = time.perf_counter()+.2
        await asyncio.gather(*(p.move(start,len(players),opt.seconds) for p in players))
        await wait(lambda:verify(players))
        elapsed = time.perf_counter()-start
        latencies = sorted(t for p in players for t in p.latencies)
        received = sum(p.bytes for p in players)-initial[0]
        frames = sum(p.frames for p in players)-initial[1]
        final = status()
        assert final["online"] == final["streams"] == final["peers"] == opt.clients
        assert final["queued"] == 0
        p95 = latencies[int((len(latencies)-1)*.95)]
        print("PASS  %.2fs walk, %d uploads, %.2f/player/s, %.2f frames/player/s, %.1f ms p95, "
              "%.2f KiB/player/s SSE, final positions match" %
              (elapsed, len(latencies),len(latencies)/len(players)/opt.seconds,frames/elapsed/len(players),
               p95*1000, received/elapsed/len(players)/1024),final,flush=True)
        if opt.timings:
            report = status("finish")
            assert report["lock_held"][0] == min(len(latencies), 16384)
            print("TIMING  p95 ms for up to 16384 latest samples per stage (overlapping)",flush=True)
            for name,(n,wall,cpu) in report.items():
                cpu_ms = f"{cpu:.3f}" if cpu is not None else "n/a"
                print(f"  {name:>9}  n={n:5}  elapsed={wall:.3f}  thread CPU={cpu_ms}",flush=True)
        if opt.compact:
            full=sum(p.raw for p in players)
            wire=sum(p.wire for p in players)
            headers=sum(p.sequence_headers for p in players)
            print("PASS  including initial uploads: %d compact poses, full equivalents %d B, "
                  "actual %d B bodies + %d B sequence headers" %
                  (sum(p.short for p in players),full,wire,headers),flush=True)
        for cycle in range(opt.cycles):
            fallen = players[cycle%3::3] or players[:1]
            rest = [p for p in players if p not in fallen]
            await asyncio.gather(*(p.drop() for p in fallen))
            await wait(lambda:verify(rest) and status()["peers"] == len(rest))
            await open_all(fallen)
            await wait(lambda:verify(players))
            restored = status()
            assert restored["peers"] == len(players)
            assert restored["threads"] <= mid["threads"]+3
            print("PASS  disconnect/rejoin",cycle+1,len(fallen),"stable IDs, no duplicate avatars",restored,flush=True)
        await asyncio.gather(*(p.drop() for p in players))
        await wait(lambda:status()["threads"] <= base["threads"])
        end = status()
        assert end["online"] == end["streams"] == end["peers"] == end["queued"] == 0
        assert end.get("fds",0) <= base.get("fds",0)+1
        print("PASS  sockets and request threads reclaimed",end,flush=True)
    finally:
        for p in players:
            for writer in (p.stream,p.out):
                if writer:
                    writer.close()
        if server.is_alive():
            parent.send("shutdown")
        parent.close()
        server.join(6)
        if server.is_alive():
            server.terminate()
            server.join(3)
        assert server.exitcode == 0


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--clients", type=int, default=50)
    parser.add_argument("--seconds", type=int, default=20)
    parser.add_argument("--cycles", type=int, default=3)
    parser.add_argument("--compact",action="store_true",help="negotiate coordinate uploads for every participant")
    parser.add_argument("--timings",action="store_true",help="probe server stages during movement (adds overhead)")
    opt = parser.parse_args()
    if not 2 <= opt.clients <= 200 or not 1 <= opt.seconds <= 600 or not 0 <= opt.cycles <= 10:
        parser.error("use 2..200 clients, 1..600 seconds and 0..10 reconnect cycles")
    with tempfile.TemporaryDirectory(prefix="dut-soak-") as tmp:
        page = Path(tmp)/room.PAGE
        page.write_text('<!doctype html><head><meta charset="utf-8"></head>', encoding="utf8")
        asyncio.run(asyncio.wait_for(exercise(page,opt), timeout=opt.seconds+60+30*opt.cycles))


if __name__ == "__main__":
    main()
