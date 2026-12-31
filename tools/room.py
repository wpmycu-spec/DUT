#!/usr/bin/env python3
"""云游大工 · 房主。Python 3.10+ 标准库。默认仅监听本机。"""
from __future__ import annotations

import argparse
from collections import deque
import gzip
import hashlib
import ipaddress
import json
import math
from pathlib import Path
import re
import secrets
import select
import sqlite3
import sys
import threading
import time
import unicodedata
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from socketserver import TCPServer

if __package__:
    from . import social
else:
    import social

PAGE = "云游大工.html"
GZIP_LEVEL = 7
REVALIDATE = "private, no-cache, must-revalidate"
MAX_PEERS = 16
PRIVATE = tuple(map(ipaddress.IPv4Network, ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16")))
CENTERS = {
    "class": 5200, "class_two": 5200, "class_z1": 5200, "class_z2": 5200, "class_grad": 5200,
    "haiyu": 6000, "westfood": 6100, "westfood2": 6200, "dorm": 6300,
    "fivebase": 6400, "five2": 6500, "five3": 6600,
}
INTERIORS = {"read":5000, "lab":5100, "canteen":5300, "museum":5400, "five":5500,
             "lingread":5600, "shuiyi":5700, "future":5800, "seven":5900}
ROOMS = {"", *INTERIORS, *CENTERS}
ACTIONS = set(social.ACTIONS)
FIELDS = set("name title color room action x y z yaw".split())
SESSION = "X-Campus-Session"
ACCOUNT = "X-Campus-Account"
CANDIDATE = "X-Campus-New-Account"
SYNC = "X-Campus-Sync"
COORDS = ("x", "y", "z", "yaw")
UNIQUE_HEADERS = {k.lower(): k for k in (
    "Host", "Origin", "Content-Length", "Content-Type", "X-Forwarded-Proto",
    SESSION, ACCOUNT, CANDIDATE, SYNC, "X-Campus-Patches", "X-Campus-Packed",
)}
OPEN_PATH = re.compile(r"(/[^?]*)(?:\?id=([A-Za-z0-9_-]{8,32}))?")
PATH = re.compile(r"(/[^?]*)\?key=([0-9]{6}|[0-9a-f]{32})(?:&id=([A-Za-z0-9_-]{8,32}))?")


def https_origin(value):
    """Accept a DNS name or public IPv4 address on a dedicated HTTPS origin."""
    match = re.fullmatch(
        r"https://((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}"
        r"|(?:[0-9]{1,3}\.){3}[0-9]{1,3})(?::([1-9][0-9]{0,4}))?/?",
        value.lower(),
    )
    invalid = "请填写单独的 HTTPS 域名或公网 IPv4 地址，不要带路径或查询参数。"
    if not match or len(match[1]) > 253 or (match[2] and int(match[2]) > 65535):
        raise ValueError(invalid)
    host, port = match.groups()
    if host[-1].isdigit():
        try:
            ip = ipaddress.IPv4Address(host)
        except ValueError:
            raise ValueError(invalid) from None
        if not ip.is_global or ip.is_multicast or ip.is_reserved:
            raise ValueError(invalid)
    return "https://" + host + (":" + port if port and port != "443" else "")


def address(host, prefix):
    ip = ipaddress.IPv4Address(host)
    if str(ip) == "127.0.0.1":
        return ip, ipaddress.IPv4Network("127.0.0.1/32")
    if not 8 <= prefix <= 30:
        raise ValueError("局域网子网前缀应为 8 至 30。")
    net = ipaddress.IPv4Network((ip, prefix), strict=False)
    if ip in (net.network_address, net.broadcast_address) or not any(net.subnet_of(p) for p in PRIVATE):
        raise ValueError("只支持 127.0.0.1 或本机的 10.x、172.16–31.x、192.168.x 私有 IPv4 地址。")
    return ip, net


def unique_keys(pairs):
    result = dict(pairs)
    if len(result) != len(pairs):
        raise ValueError("duplicate keys")
    return result


def normalize_coords(p, world):
    for k in COORDS:
        n = p[k]
        if type(n) not in (int, float) or abs(n) > 10000 or not math.isfinite(n):
            return False
    center = CENTERS.get(p["room"])
    if center is None and world:
        center = INTERIORS.get(p["room"])
    if center is not None:
        if abs(p["x"]-center) > 16 or abs(p["z"]) > 15 or not -1 <= p["y"] <= 10:
            return False
    for k in COORDS:
        p[k] = round(p[k], 3)
    return True


def decode_pose(raw, ident, world=False, compact=False):
    try:
        p = json.loads(raw.decode("utf-8"), object_pairs_hook=unique_keys)
        if world and compact and isinstance(p,list):
            # Validate against the confirmed room under the session lock.
            return tuple(p) if len(p)==len(COORDS) else None
        allowed = FIELDS | {"extra"} | (social.EXTRAS | {"studying"} if world else {"look"})
        if not isinstance(p, dict) or not FIELDS <= p.keys() <= allowed:
            return None
        if world and (not social.profile_fields(p) or type(p.get("studying", False)) is not bool):
            return None
        if not world and "look" in p and (type(p["look"]) is not int or not 0 <= p["look"] <= 0x7fffff):
            return None
        p.setdefault("extra", 0)
        if type(p["extra"]) is not int or not 0 <= p["extra"] <= 3:
            return None
        for k, limit in (("name", 16), ("title", 24), ("room", 12), ("action", 12)):
            s = p[k]
            if not isinstance(s, str) or len(s.encode("utf-16-le")) > 2 * limit:
                return None
            if any(c in "<>\"\\'&" or unicodedata.category(c) in {"Cc", "Cf", "Cs", "Zl", "Zp"} for c in s):
                return None
            p[k] = s.strip()
        if not p["name"] or p["room"] not in ROOMS or p["action"] not in ACTIONS:
            return None
        if type(p["color"]) is not int or not 0 <= p["color"] <= 31:
            return None
        if not normalize_coords(p, world):
            return None
        if world:
            p["studying"] = bool(p.get("studying") and p["action"] == "sit" and
                                 p["room"] in ("read", "lingread", "future"))
        elif p["room"] == "dorm":
            return None
        p["id"] = ident
        return p
    except (TypeError, ValueError, OverflowError, RecursionError):
        return None


def decode_chat(raw):
    """Decode the text field only. Names, titles and outfits come from the server."""
    try:
        obj = json.loads(raw.decode("utf-8"), object_pairs_hook=unique_keys)
        if not isinstance(obj, dict) or obj.keys() != {"text"} or not isinstance(obj["text"], str):
            return None
        text = obj["text"].strip()
        if not 1 <= len(text) <= 120:
            return None
        visible = False
        for char in text:
            if char == "\u200d":  # Join emoji sequences without accepting other formatting controls.
                continue
            category = unicodedata.category(char)
            if char in "<>" or category in ("Cc", "Cf", "Cs", "Zl", "Zp"):
                return None
            if not category.startswith("M") and not char.isspace():
                visible = True
        return text if visible else None
    except (TypeError, ValueError, OverflowError, RecursionError):
        return None


def event_bytes(data):
    return b"data: " + json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode() + b"\n\n"


def accepts_gzip(headers):
    """Respect explicit gzip;q=0, even when the request also offers a wildcard."""
    weights = {}
    for field in headers.get_all("Accept-Encoding", []):
        for raw in field.lower().split(","):
            name, sep, params = raw.strip().partition(";")
            name = name.strip()
            if name not in ("gzip", "identity", "*"):
                continue
            q = 1
            if sep:
                match = re.fullmatch(r"\s*q\s*=\s*(0(?:\.[0-9]{0,3})?|1(?:\.0{0,3})?)\s*", params)
                q = float(match[1]) if match else 0
            weights[name] = q
    weight = weights.get("gzip", weights.get("*", 0))
    return weight > 0 and weight >= weights.get("identity", 0)


def matches_etag(headers, tag):
    # GET/HEAD use weak comparison. Our generated tags contain no commas.
    return any(part == "*" or part.removeprefix("W/") == tag
               for field in headers.get_all("If-None-Match", [])
               for part in map(str.strip, field.split(",")))


class Player:
    def __init__(self, ip, session, previous=None):
        self.ip = ip
        self.session = session
        self.active = time.monotonic()
        self.posted = -1
        self.pose = previous.pose if previous else None
        self.last_chat = previous.last_chat if previous else -1
        self.pending = deque(maxlen=192)
        self.terminal = None
        self.sequence = None
        self.first_sync = None
        self.full_at = None

    def expired(self, now):
        # A stationary player sends a pose every 20 s. Allow 15 s of jitter,
        # even if a proxy is still answering transport-level heartbeats.
        return now - self.active > (35 if self.pose else 15)


class Subscription:
    """One ordered, nonblocking stream. The HTTP worker still owns the socket."""

    def __init__(self, pid, peer, sock):
        self.pid, self.peer, self.socket = pid, peer, sock
        self.done = threading.Event()
        self.sent = 0
        self.prev = self.cards = None
        self.tail = b""
        self.closing = False

    def take(self, server, now):
        # Under the world lock. Do not grow a second queue while the previous
        # write is incomplete. Position and profile changes keep coalescing.
        p = self.peer
        if server.peers.get(self.pid) is not p or p.expired(now):
            return None, None, p.terminal
        if self.tail:
            return p.packet, None, None
        message = p.pending.popleft() if p.pending else None
        patch = None
        if p.social_patch:
            patch, p.social_patch = p.social_patch, {}
        if p.pending:
            server.ready.set()
        return p.packet, patch, message

    def write(self, api, now, packet, patch, message):
        # Only the dispatcher touches delivery state. After a short write,
        # finish exactly this batch before referencing its slots again.
        if self.tail:
            if now - self.sent >= 3.5 or packet is None and not self.closing:
                return False
            data = self.tail
        elif packet is None:
            if not message:
                return False
            # Only finish the terminal notification after identity transfer.
            self.closing = True
            self.sent = now
            data = message
        else:
            data = b""
            if packet is not self.prev:
                data = api.frame(self.prev, packet, self.peer.patches)
                self.prev = packet
            if patch:
                extra, self.cards = api.social_frame(self.cards, patch, self.peer.patches)
                data += extra
            if message:
                data += message
            if not data and now - self.sent >= 6:
                data = b":\n\n"
            if not data:
                return True
            self.sent = now
        try:
            n = self.socket.send(data)
            if not n:
                return False
        except (BlockingIOError, InterruptedError):
            n = 0
        self.tail = memoryview(data)[n:] if n < len(data) else b""
        return not self.closing or bool(self.tail)


def readable(sockets):
    # As in the per-connection writer, EOF or a second request ends this SSE
    # stream. poll accepts high descriptor numbers on Unix. Windows select
    # limits the number of sockets in a set; it does not limit their values.
    if hasattr(select, "poll"):
        poll = select.poll()
        for sock in sockets:
            poll.register(sock, select.POLLIN)
        return {fd for fd,_ in poll.poll(0)}
    found = set()
    for i in range(0, len(sockets), 64):
        ready = select.select(sockets[i:i+64], [], [], 0)[0]
        found.update(sock.fileno() for sock in ready)
    return found


class CampusRoom(ThreadingHTTPServer):
    # POSIX can reuse a port left in TIME_WAIT after an orderly restart.
    # Windows has different SO_REUSEADDR semantics; keep exclusive binding.
    allow_reuse_address = sys.platform != "win32"
    allow_reuse_port = False
    daemon_threads = True
    request_queue_size = 160

    def server_bind(self):
        # All permitted bind addresses are numeric IPv4 literals. Avoid
        # HTTPServer's unnecessary reverse DNS lookup of the local address.
        TCPServer.server_bind(self)
        self.server_name, self.server_port = self.server_address[:2]

    def __init__(self, page, host="127.0.0.1", port=0, prefix=24, public_origin=None, *,
                 community=True, database=None, modules=social.MODULES, public_world=False,
                 capacity=social.DEFAULT_WORLD, lines=False):
        ip, self.net = address(host, prefix)
        self.public = public_origin is not None
        self.public_world = bool(public_world)
        if public_world and not community:
            raise ValueError("轻量房间须使用带房间码的邀请链接。")
        if self.public and host != "127.0.0.1":
            raise ValueError("异地自托管仅允许反向代理连接本机 127.0.0.1，请勿同时指定局域网地址。")
        origin = https_origin(public_origin) if self.public else ""
        if port and not 1024 <= port <= 65535:
            raise ValueError("端口须为 1024 至 65535，或用 0 自动选择。")
        if page.is_symlink() or not page.is_file() or not 0 < page.stat().st_size <= 96 * 1024**2:
            raise ValueError("请把房主工具和完整的「云游大工.html」放在同一目录中。")
        document = page.read_bytes()

        self.key = secrets.token_hex(16) if self.public else str(100000 + secrets.randbelow(900000))
        self.gate = threading.Condition()
        self.capacity = threading.BoundedSemaphore(social.MAX_WORLD*3+64 if community else 96)
        self.active = True
        self.dirty = True
        self.peers = {}
        self.errors = {}
        self.packet = b''
        self.social = None
        super().__init__((str(ip), port), Handler)
        if community:
            try:
                self.social = social.Community(database or page.parent / "campus.sqlite3", modules,
                                               capacity=capacity, lines=lines,
                                               campus_visits=public_world and not lines,
                                               transfer=self.public or host=="127.0.0.1")
            except Exception:
                super().server_close()
                raise
        self.host = origin[8:] if self.public else "%s:%d" % self.server_address
        self.origin = origin if self.public else "http://" + self.host
        self.url = self.origin + ("/" if public_world else "/?key=" + self.key)
        self.replace_page(document)
        self.publish()
        if self.social:
            self.subscriptions = set()
            self.ready = threading.Event()
            self.batched = True
            self.dispatcher = threading.Thread(target=self._broadcast, daemon=True)
            self.dispatcher.start()
        self.worker = threading.Thread(target=self.tick, daemon=True)
        self.worker.start()

    def replace_page(self, document):
        """Build a complete new response before changing what connected players can fetch."""
        if not 0 < len(document) <= 96 * 1024**2:
            raise ValueError("游戏页面大小异常")
        if self.social:
            # The offline file stays unchanged. Only this deliberately open deployment
            # identifies its own origin, never an arbitrary remote matchmaking address.
            marker = b'<meta name="campus-service" content="2">'
            if self.public_world:
                marker += ('<meta name="campus-world" content="' + self.origin + '/">').encode("ascii")
            insertion = re.search(br"<head(?:\s[^>]*)?>|<meta\s+charset=[^>]*>", document, re.I)
            pos = insertion.end() if insertion else 0
            document = document[:pos] + marker + document[pos:]
        copy = None
        if (self.public_world and (self.public or self.server_address[0] == "127.0.0.1") and
                Path(__file__).with_name("offline.py").is_file()):
            try:
                if __package__:
                    from . import offline
                else:
                    import offline
                document, copy = offline.load(document, self.origin)
            except (ImportError, OSError):
                pass  # An optional offline add-on is not required to run a world.
        compressed = gzip.compress(document, compresslevel=GZIP_LEVEL, mtime=0)
        tags = tuple('"'+hashlib.sha256(body).hexdigest()+'"' for body in (document, compressed))
        with self.gate:
            self.page, self.compressed, self.tags, self.offline = document, compressed, tags, copy

    # Bound the number of open requests as well as the player limit.
    def verify_request(self, request, client_address):
        return ipaddress.IPv4Address(client_address[0]) in self.net and self.capacity.acquire(False)

    def process_request_thread(self, request, client_address):
        try:
            super().process_request_thread(request, client_address)
        finally:
            self.capacity.release()

    def handle_error(self, request, client_address):
        # A tab can close its socket between writes. Do not log any player data.
        exc = sys.exc_info()[1]
        if not isinstance(exc, (ConnectionError, TimeoutError)):
            print("房间连接异常", type(exc).__name__, file=sys.stderr)

    def allowed(self, ip, key):
        # Proxy connections share one loopback address. A bad request must not
        # lock out every classmate behind it. Use the long capability instead.
        if self.public:
            return key is not None and secrets.compare_digest(key, self.key)
        with self.gate:
            now = time.monotonic()
            attempts, start = self.errors.get(ip, (0, now))
            if now - start > 30:
                attempts, start = 0, now
            if attempts >= 12:
                return False
            if key == self.key:
                return True
            if len(self.errors) >= 256:
                self.errors = {i: e for i, e in self.errors.items() if now - e[1] <= 30}
            if len(self.errors) < 256 or ip in self.errors:
                self.errors[ip] = (attempts + 1, start)
            return False

    def publish(self):
        if self.social:
            self.social.publish()
            self.dirty = False
            return
        data = dict(players=[p.pose for p in self.peers.values() if p.pose],
                    looks=1, time=round(time.time() * 1000))
        self.packet = event_bytes(data)
        self.dirty = False

    def _wake(self):
        if self.social and self.batched:
            self.ready.set()
        else:
            self.gate.notify_all()

    def _flush_streams(self):
        with self.gate:
            if not self.active or not self.subscriptions:
                return .7
            now = time.monotonic()
            batch = [(s, s.take(self, now)) for s in self.subscriptions]
        # All I/O, frame assembly and slot tracking are outside the world lock.
        closed = readable([s.socket for s,_ in batch])
        delay = .7
        done = []
        for s, item in batch:
            if not self.active:
                break
            try:
                pending = bool(s.tail)
                if s.socket.fileno() not in closed and s.write(self.social, now, *item):
                    if s.tail:
                        delay = .04
                    elif pending:
                        self.ready.set()  # A newer snapshot may already be waiting.
                    continue
            except OSError:
                pass  # A disconnected or slow reader cannot stall other streams.
            done.append(s)
        if done:
            with self.gate:
                self.subscriptions.difference_update(done)
            for s in done:
                s.done.set()
        return delay

    def _broadcast(self):
        # Avoid waking every listener to compete with every upload for the
        # same lock. One signal per tick suffices even for a full plaza.
        delay = .7
        try:
            while self.active:
                self.ready.wait(delay)
                self.ready.clear()
                delay = self._flush_streams()
        except Exception as exc:
            # If multiplexing is unavailable, release current sockets and
            # use the original per-connection writer on automatic reconnect.
            print("事件流切回独立连接模式", type(exc).__name__, file=sys.stderr)
        finally:
            with self.gate:
                self.batched = False
                for s in self.subscriptions:
                    s.done.set()
                self.subscriptions.clear()

    def tick(self):
        deadline = time.monotonic()
        while self.active:
            # Charge the previous tick's processing time against the interval.
            # If the server has fallen behind, drop missed frames, never burst.
            now = time.monotonic()
            deadline = max(deadline + .125, now + .001)
            time.sleep(deadline - now)
            with self.gate:
                if not self.active:
                    break
                if self.social:
                    self.dirty = self.social.tick() or self.dirty
                if self.dirty:
                    self.publish()
                    self._wake()
                elif self.social and any(p.social_patch or p.pending for p in self.peers.values()):
                    self._wake()

    def server_close(self):
        with self.gate:
            if self.active and self.social:
                for p in tuple(self.peers.values()):
                    self.social.leave(p)
                self.social.close()
            self.active = False
            self.peers.clear()
            self._wake()
        super().server_close()
        if hasattr(self, "worker") and self.worker is not threading.current_thread():
            self.worker.join(2)
        if hasattr(self, "dispatcher"):
            self.dispatcher.join(2)

    def update(self, pid, ip, pose, session="", sequence=None):
        with self.gate:
            peer = self.peers.get(pid)
            if not peer or peer.ip != ip or peer.session != session:
                return 409
            if pose is None:
                # A keepalive /leave can arrive after a quick page restore.
                # Its original welcome sequence belongs to the old stream.
                if sequence is not None and sequence != peer.first_sync:
                    return 412
                self._remove(pid, peer)
                self._wake()
                return 204
            if sequence != peer.sequence:
                return 412
            now = time.monotonic()
            if now - peer.posted < .065:
                return 429
            peer.posted = now
            if self.social:
                compact = isinstance(pose,tuple)
                if compact:
                    if sequence is None or not peer.pose or peer.full_at is None or now-peer.full_at >= 10:
                        return 428
                    pose = {**peer.pose, **dict(zip(COORDS,pose))}
                    if not normalize_coords(pose, True):
                        return 422
                old = peer.sample
                code = self.social.update(peer, pose, compact=compact)
                if code == 204:
                    peer.active = now
                    if sequence is not None:
                        peer.sequence += 1
                        if not compact:
                            peer.full_at = now
                else:
                    peer.full_at = None
                if old != peer.sample:
                    self.dirty = True
                return code
            peer.active = now
            if pose != peer.pose:
                peer.pose = pose
                self.dirty = True
            return 204

    def _remove(self, pid, peer):
        if self.social:
            self.social.leave(peer)
        if self.social or peer.pose is not None:
            self.dirty = True
        del self.peers[pid]

    def action(self, pid, ip, session, raw, *, trusted=False, candidate=""):
        def invalid_constant(_):
            raise ValueError("non-finite")
        try:
            body = json.loads(raw.decode("utf-8"), object_pairs_hook=unique_keys, parse_constant=invalid_constant)
            if (not isinstance(body, dict) or body.keys() != {"kind", "payload"} or
                    not isinstance(body["kind"], str) or not isinstance(body["payload"], dict)):
                return 422, None
            social.encode(body)  # Reject lone surrogates and non-finite numbers before extensions.
        except (ValueError, OverflowError, RecursionError):
            return 422, None
        with self.gate:
            p = self.peers.get(pid)
            if not self.social or not p or p.ip != ip or not session or p.session != session:
                return 409, None
            now = time.monotonic()
            while p.requests and now - p.requests[0] >= 1:
                p.requests.popleft()
            if len(p.requests) >= 24:
                return 429, None
            p.requests.append(now)
            if body["kind"] == "transfer":
                if not trusted or not self.social.transfer_enabled:
                    return 403, None
                result = self.social.transfer(p, body["payload"], candidate)
                if result.get("moved"):
                    p.terminal = event_bytes({"event":{"topic":"transfer","type":"sent"}})
                    # The old session can no longer submit a single action,
                    # even if the final SSE notification is lost in transit.
                    self._remove(pid,p)
            else:
                result = self.social.act(p, body["kind"], body["payload"])
            self.dirty = True
            self._wake()
            return 200, result

    def chat(self, pid, ip, session, text):
        with self.gate:
            peer = self.peers.get(pid)
            if not session or not peer or peer.ip != ip or peer.session != session or not peer.pose:
                return 409
            now = time.monotonic()
            if now - peer.last_chat < 1:
                return 429
            peer.last_chat = peer.active = now
            if self.social:
                code = self.social.chat(peer, text)
                self._wake()
                return code
            sender = {k: peer.pose[k] for k in ("id", "name", "title", "color", "extra")}
            if "look" in peer.pose:
                sender["look"] = peer.pose["look"]
            message = event_bytes({"chat": dict(sender, text=text)})
            # Only current subscribers receive this message, including its author.
            # Legacy pose-only clients have no session header or chat parser.
            for target in self.peers.values():
                if target.session:
                    target.pending.append(message)
            self._wake()
            return 204

    def events(self, handler, pid, ip, session, credential):
        with self.gate:
            if not self.active:
                return handler.reply(503)
            old = self.peers.get(pid)
            if old and (old.ip != ip or old.session != session):
                return handler.reply(409)
            if not self.social and not old and len(self.peers) >= MAX_PEERS:
                return handler.reply(503, full=True)
            peer = Player(ip, session, old)
            peer.requests = old.requests if old else deque()
            peer.patches = {"1":1,"2":2}.get(handler.headers.get("X-Campus-Patches"),0)
            if self.social:
                if peer.patches == 2 and handler.headers.get("X-Campus-Packed") == "1":
                    peer.patches = 3
                if not session or not re.fullmatch("[0-9a-f]{64}", credential):
                    return handler.reply(403)
                if handler.headers.get(SYNC) == "1":
                    # Each new stream needs a fresh confirmed full pose, even
                    # when an earlier socket for this tab is still closing.
                    peer.first_sync = peer.sequence = 1 + secrets.randbits(48)
                code = self.social.join(peer, credential, old)
                if code != 200:
                    return handler.reply(code, full=code == 503)
            self.peers[pid] = peer
            # The classic snapshot only contains published poses. A new
            # listener with no pose should not enqueue an identical frame
            # for all existing listeners during a group arrival.
            if self.social:
                self.dirty = True
        try:
            handler.reply(200, event=True)
            handler.wfile.write(b"retry: 1800\n\n")
            if self.social:
                handler.wfile.write(peer.welcome)
            sock = handler.connection
            if self.social:
                sub = None
                with self.gate:
                    if not self.active or self.peers.get(pid) is not peer:
                        return
                    if self.batched:
                        sock.setblocking(False)
                        sub = Subscription(pid, peer, sock)
                        self.subscriptions.add(sub)
                        self._wake()
                if sub:
                    sub.done.wait()
                    return
            sock.settimeout(3.5)
            sent, prev, cards = 0, None, None
            while self.active:
                with self.gate:
                    if (prev is (peer.packet if self.social else self.packet) and not peer.pending and
                            not (self.social and peer.social_patch)):
                        self.gate.wait(.7)
                    now = time.monotonic()
                    expired = peer.expired(now) if self.social else now - peer.active > 75
                    if not self.active or self.peers.get(pid) is not peer or expired:
                        break
                    packet = peer.packet if self.social else self.packet
                    message = peer.pending.popleft() if peer.pending else None
                    patch = None
                    if self.social and peer.social_patch:
                        patch, peer.social_patch = peer.social_patch, {}
                if select.select([sock], [], [], 0)[0]:
                    return
                if prev is not packet or now - sent >= (6 if self.social else 4):
                    if prev is packet:
                        frame = b":\n\n" if self.social else b": ping\n\n"
                    elif self.social:
                        frame = self.social.frame(prev,packet,peer.patches)
                    else:
                        frame = packet
                    handler.wfile.write(frame)
                    prev, sent = packet, now
                if patch:
                    frame, cards = self.social.social_frame(cards, patch, peer.patches)
                    handler.wfile.write(frame)
                    sent = now
                if message is not None:
                    handler.wfile.write(message)
                    sent = now
            if peer.terminal:
                handler.wfile.write(peer.terminal)
        finally:
            with self.gate:
                if self.peers.get(pid) is peer:
                    self._remove(pid, peer)


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    disable_nagle_algorithm = True
    timeout = 10

    def log_message(self, fmt, *args):
        pass  # /?key=... and player IDs do not belong in console logs.

    def handle_expect_100(self):
        self.reply(417)
        return False

    def send_error(self, code, message=None, explain=None):
        # This includes errors rejected before dispatch, e.g. unknown methods.
        # Never echo a request line or let intermediaries cache the error.
        self.reply(code)

    def reply(self, code, *, page=False, event=False, result=None, full=False):
        compressed = page and accepts_gzip(self.headers)
        if page:
            with self.server.gate:
                content = self.server.compressed if compressed else self.server.page
                tag = self.server.tags[int(compressed)]
                offline = self.server.offline
        cacheable = (page and self.server.public_world and self.path == "/" and
                     not any(k in self.headers for k in
                             ("Cookie", "Authorization", SESSION, ACCOUNT, CANDIDATE)))
        if cacheable and matches_etag(self.headers, tag):
            code = 304
        self.send_response_only(code)
        if full:
            # A draining server or a reverse proxy can also return 503.
            self.send_header("X-Campus-Error", "full")
        self.send_header("Cache-Control", REVALIDATE if cacheable else "no-store")
        if cacheable:
            self.send_header("Date", self.date_time_string())
            self.send_header("ETag", tag)
            if code == 200 and offline:
                offline.stamp(self)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        data = b""
        if result is not None:
            self.send_header("Content-Type", "application/json; charset=utf-8")
            data = social.encode(result)
        elif page:
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Permissions-Policy", "geolocation=()")
            self.send_header("Content-Security-Policy", "base-uri 'none'; frame-ancestors 'none'; connect-src 'self' data: blob:")
            self.send_header("X-Frame-Options", "DENY")
            self.send_header("Vary", "Accept-Encoding")
            if code != 304:
                data = content
                if compressed:
                    self.send_header("Content-Encoding", "gzip")
        elif event:
            self.send_header("Content-Type", "text/event-stream; charset=utf-8")
            self.send_header("X-Accel-Buffering", "no")
            if not self.server.social:
                self.send_header("X-Campus-Time", str(int(time.time() * 1000)))
        elif code == 403:
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            data = "请向房主索取本次房间的完整链接。关闭房间后原链接失效。".encode()
        if code != 204:
            self.close_connection = True
        if code not in (204, 304) and not event:
            self.send_header("Content-Length", str(len(data)))
        if self.close_connection:
            self.send_header("Connection", "close")
        self.end_headers()
        if data and self.command != "HEAD":
            if page and len(data) > 128 * 1024:
                # SocketWriter uses sendall: its timeout covers the entire
                # argument, even when a phone keeps receiving data. Allow
                # progress on a slow link without pinning a worker forever.
                # Page responses close this socket after the final block.
                deadline = time.monotonic() + 120
                block = 128 * 1024
                view = memoryview(data)
                for start in range(0, len(view), block):
                    left = deadline - time.monotonic()
                    if left <= 0:
                        raise TimeoutError("page transfer")
                    self.connection.settimeout(min(15, left))
                    self.wfile.write(view[start:start + block])
            else:
                self.wfile.write(data)

    def dispatch(self):
        server, ip = self.server, self.client_address[0]
        if len(self.path) > 256:
            return self.reply(400)
        # HTTPMessage has linear lookups. Check duplicate protected headers
        # and read their values in one pass, preserving its normal parsing.
        h = {}
        for name, value in self.headers.items():
            lower = name.lower()
            key = UNIQUE_HEADERS.get(lower)
            if lower in ("transfer-encoding", "expect") or key in h:
                return self.reply(400)
            if key:
                h[key] = value
        if h.get("Host") != server.host or h.get("Origin", server.origin) != server.origin:
            return self.reply(403)
        if server.public and (h.get("X-Forwarded-Proto") != "https" or
                              self.command == "POST" and h.get("Origin") != server.origin):
            return self.reply(403)
        length = h.get("Content-Length", "0")
        if not re.fullmatch("[0-9]{1,10}", length):
            return self.reply(400)
        size = int(length)
        if size > (8192 if self.path.startswith("/act?") and server.social else 2048):
            return self.reply(413)
        if size and self.command != "POST":
            return self.reply(400)
        if self.path == "/favicon.ico" and self.command == "GET":
            return self.reply(204)
        if server.public_world:
            # The light graphics preset opens this exact same world. Keep
            # invitations, event endpoints and all other queries unchanged.
            home = self.path == "/?lite=1" and self.command in ("GET", "HEAD")
            m = OPEN_PATH.fullmatch("/" if home else self.path)
            if not m:
                return self.reply(404)
            path, pid = m.groups()
        else:
            m = PATH.fullmatch(self.path)
            if not server.allowed(ip, m[2] if m else None):
                return self.reply(403)
            path, _, pid = m.groups()
        offline = server.offline
        if offline and offline.serve(self):
            return
        if path == "/" and not pid and self.command in ("GET", "HEAD"):
            return self.reply(200, page=True)
        if path not in ("/events", "/sync", "/chat", "/leave") and not (path == "/act" and server.social):
            return self.reply(404)
        session = h.get(SESSION, "")
        if server.public and not session:
            return self.reply(403)
        if not pid or (session and not re.fullmatch("[0-9a-f]{32}", session)):
            return self.reply(400)
        if path == "/events" and self.command == "GET":
            return server.events(self, pid, ip, session, h.get(ACCOUNT, ""))
        if path == "/events" or self.command != "POST":
            return self.reply(405)
        sequence = h.get(SYNC) if server.social and path in ("/sync", "/leave") else None
        if sequence is not None:
            if not re.fullmatch(r"[1-9][0-9]{0,14}", sequence):
                return self.reply(400)
            sequence = int(sequence)
        if path == "/leave":
            if size:
                return self.reply(400)
            return self.reply(server.update(pid, ip, None, session, sequence))
        if h.get("Content-Type") != "application/json" and self.headers.get_content_type() != "application/json":
            return self.reply(415)
        data = self.rfile.read(size)
        if path == "/chat":
            text = decode_chat(data)
            if len(data) != size or text is None:
                return self.reply(422)
            return self.reply(server.chat(pid, ip, session, text))
        if path == "/act":
            if len(data) != size:
                return self.reply(422)
            code, result = server.action(pid, ip, session, data,
                trusted=h.get("Origin")==server.origin,candidate=h.get(CANDIDATE,""))
            return self.reply(code, result=result)
        pose = decode_pose(data, pid, bool(server.social), sequence is not None)
        if len(data) != size or pose is None:
            return self.reply(422)
        return self.reply(server.update(pid, ip, pose, session, sequence))

    do_GET = do_HEAD = do_POST = dispatch


def main():
    parser = argparse.ArgumentParser(description="云游大工 · 默认仅本机，也可在可信局域网或自有 HTTPS 反向代理下开房")
    parser.add_argument("--host", default="127.0.0.1", help="本机的私有 IPv4 地址，默认仅本机")
    parser.add_argument("--prefix", type=int, default=24, help="局域网子网前缀长度，默认 24")
    parser.add_argument("--port", type=int, default=0, help="默认 0 自动获取空闲端口")
    exposure = parser.add_mutually_exclusive_group()
    exposure.add_argument("--guide", action="store_true", help="通过本机向导选择仅本机或可信局域网，并查看在线人数")
    exposure.add_argument("--public-origin", metavar="https://room.example.org",
                        help="使用自有 HTTPS 反向代理和带码私有邀请。房主仍只监听本机，不自动发布服务")
    exposure.add_argument("--public-world", action="store_true", help="在指定地址开放主世界首页，入校自动联机，无需房间码")
    exposure.add_argument("--public-url", metavar="https://room.example.org",
                        help="开放主世界首页，无需房间码。需由自有同源 HTTPS 反向代理提供服务")
    parser.add_argument("--capacity", type=int, default=social.DEFAULT_WORLD, help="单世界人数上限，默认 120，范围 2 至 200")
    parser.add_argument("--lines", action="store_true", help="额外启用 50 人自动分线，默认所有人同一世界")
    parser.add_argument("--legacy", action="store_true", help="使用原 16 人轻量局域网协议，不保存资料")
    parser.add_argument("--database", type=Path, help="本机社区数据库，默认在游戏文件旁保存 campus.sqlite3")
    parser.add_argument("--reports", action="store_true", help="房主本机查看待审核的举报，然后退出")
    parser.add_argument("--resolve", type=int, help="房主本机将指定举报标记为已处理，然后退出")
    opts = parser.parse_args()
    if opts.guide and (opts.host != "127.0.0.1" or opts.prefix != 24 or opts.legacy or
                       opts.lines or opts.reports or opts.resolve is not None):
        parser.error("向导中请直接选择网络。自定义网络、兼容模式、分线或管理举报请单独运行命令。")
    if opts.legacy and (opts.lines or opts.public_url or opts.public_world):
        parser.error("轻量房间不提供公共首页或分线。")
    if opts.public_url:
        opts.public_origin = opts.public_url
        opts.public_world = True
    base = Path(__file__).resolve().parent
    path = base / PAGE
    if not path.exists() and base.name == "tools":
        path = base.parent / "云游大工" / PAGE
    database = opts.database or path.parent / "campus.sqlite3"
    try:
        if opts.guide:
            try:
                if __package__:
                    from . import lan_guide
                else:
                    import lan_guide
            except ImportError:
                parser.error("找不到局域网向导，请确认 lan_guide.py 和 room.py 在同一目录。")

            def create(host, prefix, shared, port):
                return CampusRoom(path, host, port, prefix, database=database, public_world=shared,
                                  capacity=opts.capacity)

            return lan_guide.run(address, create, opts.port)
        if opts.reports or opts.resolve is not None:
            if not database.is_file():
                print("未找到社区数据库。")
                return
            with sqlite3.connect(database) as db:
                if opts.resolve is not None:
                    n = db.execute("UPDATE reports SET resolved=1 WHERE id=? AND resolved=0", (opts.resolve,)).rowcount
                    print("已处理", n, "条举报。")
                if opts.reports:
                    for row in db.execute("SELECT id,datetime(created,'unixepoch','localtime'),actor,target,nickname,reason "
                                          "FROM reports WHERE resolved=0 ORDER BY created"):
                        print(*row)
            return
        with CampusRoom(path, opts.host, opts.port, opts.prefix, opts.public_origin,
                        community=not opts.legacy, database=database, public_world=opts.public_world,
                        capacity=opts.capacity, lines=opts.lines) as room:
            if room.social:
                mode = "显式分线，每线 50 人" if opts.lines else "所有人共享同一个世界"
                print("云游大工 · " + mode + "，总人数上限 %d。" % opts.capacity, flush=True)
                if opts.public_world:
                    print("主世界首页已启用。所有能访问这个地址的人都能加入，请认真管理访问范围。")
                print("记录保存在房主本机，请勿公开数据库或将它打包分享。查看举报请用 --reports。")
                print("已启用扩展", "、".join(room.social.extensions) or "无")
            else:
                print("云游大工 · 轻量房间已开放，最多 16 人。", flush=True)
            if room.public:
                print("自托管模式，后端仅监听 http://%s:%d。" % room.server_address)
                print("需自行配置独立 HTTPS 反向代理并关闭请求日志。只向信任的同学分享邀请链接。")
            elif opts.host == "127.0.0.1":
                print("当前仅本机可用，可用两个不同浏览器测试。与同学联机请通过 --host 指定本机私有 IPv4。")
            else:
                print("允许来自", room.net, "的同学连接。请只分享给信任的同学，局域网 HTTP 传输未加密。")
            if room.public_world:
                print("入校时默认加入「主世界」，公开玉兰卡和活动。入校前可切换为「单人漫游」。")
            else:
                print("请打开完整邀请链接，进入游戏后在「同学在线」选择「加入房间」。")
            print("按 Ctrl+C 关闭房间。")
            print(room.url, flush=True)
            room.serve_forever(.2)
    except KeyboardInterrupt:
        print("\n房间已关闭。")
    except (ValueError, OSError, sqlite3.Error) as exc:
        parser.error("开房失败，请检查本机地址、端口和游戏文件。" + str(exc))


if __name__ == "__main__":
    main()
