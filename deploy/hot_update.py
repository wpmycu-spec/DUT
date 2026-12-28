#!/usr/bin/env python3
"""Local-only releases for a running DUT one_world gateway. Python 3.10+, Linux.

Read the existing invitation privately. Never start or stop a world, write to
its database, execute installed Python, or create a public management endpoint.
"""

import argparse
from contextlib import contextmanager
import fcntl
import gzip
from hashlib import sha256
from http.client import HTTPConnection, HTTPException
from http.cookies import SimpleCookie
import json
import os
from pathlib import Path
import re
import sys
import tempfile


PAGE = "云游大工.html"
COOKIE = "__Host-dut-visit"
LIMIT = 96 * 1024**2
SHA = re.compile(r"[0-9a-f]{64}")
OFFLINE = re.compile(br'<meta name="campus-offline" content="1\.([a-f0-9]{24})\.([0-9]+)\.([0-9a-f.]+)">')


class ReleaseError(Exception):
    """Safe to print. Never include a private path, request or response."""


def require(test, message):
    if not test:
        raise ReleaseError(message)


def digest(raw):
    return sha256(raw).hexdigest()


def read(path, limit=LIMIT):
    require(not path.is_symlink() and path.is_file() and 0 < path.stat().st_size <= limit,
            "文件不存在、大小异常或为符号链接")
    return path.read_bytes()


def atomic(path, data, *, owner=None, mode=0o600, new=False):
    # Temp and target live on the same filesystem. Finish all writes before rename.
    with tempfile.TemporaryDirectory(dir=path.parent) as folder:
        pending = Path(folder) / "file"
        with pending.open("wb") as f:
            if owner is not None:
                os.fchown(f.fileno(), owner.st_uid, owner.st_gid)
            os.fchmod(f.fileno(), mode)
            f.write(data)
            f.flush()
            os.fsync(f.fileno())
        if new:
            os.link(pending, path)  # fail if another operator created a pin
        else:
            os.replace(pending, path)
        with directory(path.parent) as fd:
            os.fsync(fd)


@contextmanager
def directory(path):
    fd = os.open(path, os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        yield fd
    finally:
        os.close(fd)


def validate(raw):
    world = b'<script type="application/json" id="campus-data">'
    require(raw.startswith(b"<!doctype html>") and raw.rstrip().endswith(b"</html>")
            and re.search(br"<title>[^<]*\bHD 10(?:\.\d+)*(?![\w.])[^<]*</title>", raw[:1024])
            and all(raw.count(t) == 1 for t in (world, b"<head>", b'id="campus-credits"',
                                                b"startCampus().catch", b"function initOffline()"))
            and not any(k in raw for k in (b"window.sessionEval", b"window.tickTest", b"window.check=",
                                            b"<!--ENGINE-->", b"openCampusFeed(", b"%%WINTER_SCENES%%"))
            and not re.search(br'<meta\b[^>]*\sname\s*=\s*["\']?campus-(service|world|offline)\b|/go/[a-f\d]{32}', raw, re.I),
            "需要完整、未注入部署信息的 HD 10 系列正式 HTML")
    raw.decode("utf-8")
    start = raw.index(world) + len(world)
    data = json.loads(raw[start:raw.index(b"</script>", start)])
    require(isinstance(data, dict) and all(data.get(k) for k in ("dem", "areas", "roads", "buildings")),
            "地图不完整")


class Gateway:
    def __init__(self, args):
        self.app, self.data, self.port = args.app, args.data, args.port
        self.file = self.app / PAGE
        self.pin = self.data / "pinned-invite.txt"
        self.link = read(self.data / "link.txt", 512).strip()
        match = re.fullmatch(br"https://([a-z0-9.\-]+(?::[1-9]\d{0,4})?)/go/([a-f0-9]{32})", self.link)
        require(match and (args.invite_sha256 is None or digest(self.link) == args.invite_sha256),
                "运行中的分享链接与预期不符")
        self.host, self.token = (x.decode("ascii") for x in match.groups())
        self.origin = b"https://" + match[1]
        self.feed = read(self.app / "world-feed.js", 256 * 1024).replace(b"\r\n", b"\n")
        self.headers = {"Host": self.host, "X-Forwarded-Proto": "https", "Accept-Encoding": "identity"}
        self.cookie = {"Cookie": COOKIE + "=" + self.token}
        self.history = self.data / "html-releases"
        self.pointer = self.history / "previous.json"
        self.links()

    def links(self):
        require(read(self.data / "link.txt", 512).strip() == self.link, "运行中的邀请已改变")
        if self.pin.exists() or self.pin.is_symlink():
            require(read(self.pin, 512).strip() == self.link, "固定邀请与当前邀请不一致")
            return True
        return False

    def pin_current(self):
        # The link's owner is the account which actually runs the gateway.
        # A release run via sudo must not create a root-only pin.
        owner = (self.data / "link.txt").stat()
        if not self.links():
            atomic(self.pin, self.link + b"\n", owner=owner, new=True)
        pinned = self.pin.stat()
        require(self.links() and pinned.st_uid == owner.st_uid and pinned.st_mode & 0o400,
                "请核实固定邀请由网关服务账号持有并可读取")

    def request(self, path, status, headers=None):
        # No redirects, proxy, cookie jar, or non-loopback destinations.
        c = HTTPConnection("127.0.0.1", self.port, timeout=30)
        try:
            c.request("GET", path, headers={**self.headers, **(headers or {})})
            reply = c.getresponse()
            require(reply.status == status, f"本机网关响应异常，预期 {status}，收到 {reply.status}")
            body = reply.read(LIMIT + 1)
            require(len(body) <= LIMIT, "页面过大")
            return reply.headers, body
        finally:
            c.close()

    def expected(self, raw):
        # Mirror the release adapter without importing or running any code from
        # the server's application directory. A customized adapter fails closed.
        link = b'"' + self.link + b'"'
        marker = (b'<meta name="campus-service" content="2"><meta name="campus-world" content="'
                  + self.origin + b'/">')
        changes = [
            (b"<head>", b"<head>" + marker),
            (b"function createCampusNetwork(", self.feed + b"\nfunction createCampusNetwork("),
            (b"fetch('/events'+s.tail,{...fetchOpts,headers,signal:stream.signal})",
             b"openCampusFeed(s.tail,headers,stream.signal)"),
            (b"const fetchOpts={mode:'same-origin',credentials:'omit'",
             b"const fetchOpts={mode:'same-origin',credentials:'same-origin'"),
            (b"const url=net.invite();", b"const url=" + link + b";"),
            (b"copyString(net.invite())", b"copyString(" + link + b")"),
            ("text:'在凌水见！',url:net.invite()".encode(), "text:'在凌水见！',url:".encode() + link),
            (b"const address=invite();", b"const address=" + link + b";"),
        ]
        document = raw.replace(b"\r\n", b"\n")
        for old, new in changes:
            require(document.count(old) == 1, "预期的联机或邀请接口有变动，请核对版本")
            document = document.replace(old, new)
        require(document.count(link) == 4, "邀请入口数量有变动")
        return document

    def check(self, raw):
        pinned = self.links()
        h, _ = self.request("/go/" + self.token, 303)
        cookie = SimpleCookie(h.get("Set-Cookie", "")).get(COOKIE)
        require(h.get("Location") == "/" and cookie and cookie.value == self.token
                and cookie["secure"] and cookie["httponly"] and cookie["path"] == "/",
                "原邀请跳转或 Cookie 校验失败")
        self.request("/", 404)
        headers, page = self.request("/", 200, self.cookie)
        require(headers.get_content_type() == "text/html" and "no-store" in headers.get("Cache-Control", "")
                and "wss://" + self.host in headers.get("Content-Security-Policy", ""),
                "首页类型、缓存或 WebSocket 策略不匹配")
        expected = self.expected(raw)
        meta = OFFLINE.search(page)
        if meta:
            require(digest(meta[3])[:24].encode() == meta[1]
                    and meta[3].split(b".")[0] == digest(expected).encode(), "离线摘要不匹配")
        require(OFFLINE.sub(b"", page, count=1) == expected, "首页与预期版本不一致")
        headers, compressed = self.request("/?lite=1", 200, {**self.cookie, "Accept-Encoding": "gzip"})
        require(headers.get("Content-Encoding") == "gzip" and gzip.decompress(compressed) == page,
                "省电入口或压缩副本不匹配")
        require(read(self.file) == raw and self.links() == pinned, "验收期间服务文件发生变化")
        return {"sha256": digest(raw), "pinned": pinned, "offline": bool(meta)}

    def switch(self, args):
        current = read(self.file)
        if args.action == "check":
            validate(current)
            return self.check(current)
        version = digest(current)
        gateway = read(self.app / "one_world.py")
        require(b"server.replace_page(" in gateway and b"pinned-invite.txt" in gateway
                and b"def replace_page(" in read(self.app / "room.py"),
                "未确认现有网关支持原生热更新及固定邀请，保持原版")
        require(not self.history.is_symlink(), "发布历史目录异常")
        if args.action == "publish":
            require(args.from_sha256 == version, "线上版本已改变，需重新对照")
            target = read(args.file)
            approved = args.sha256
        else:
            p = json.loads(read(self.pointer, 1024))
            require(p["current"] == version and SHA.fullmatch(p["previous"]),
                    "回滚记录不属于当前版本")
            require(version == args.from_sha256 and p["previous"] == args.to_sha256,
                    "回滚版本与当前发布包不符，未覆盖页面")
            approved = p["previous"]
            target = read(self.history / (approved + ".html"))
        require(approved == digest(target), "更新包与验收摘要不一致")
        validate(target)
        self.expected(target)
        validate(current)
        before = self.check(current)
        if current == target:
            self.pin_current()
            return {**before, "pinned": True}
        # SSH can be running as root, while local rollback normally uses
        # the service account. Keep the rollback chain readable by both.
        service = (self.data / "link.txt").stat()
        if not self.history.exists():
            self.history.mkdir(mode=0o700)
            with directory(self.history) as fd:
                os.fchown(fd, service.st_uid, service.st_gid)
                os.fchmod(fd, 0o700)
                os.fsync(fd)
        with directory(self.history) as fd:
            info = os.fstat(fd)
            require(info.st_uid == service.st_uid and info.st_mode & 0o777 == 0o700,
                    "请核实备份目录仅由网关服务账户访问")
        backup = self.history / (before["sha256"] + ".html")
        if not backup.exists():
            atomic(backup, current, owner=service, new=True)
        require(read(backup) == current, "原版备份校验失败")
        self.pin_current()
        require(read(self.file) == current and self.links(), "发布前文件发生变化")
        owner = self.file.stat()
        try:
            atomic(self.file, target, owner=owner, mode=owner.st_mode & 0o777)
            after = self.check(target)
            require(after["pinned"] and after["offline"] == before["offline"], "固定邀请或离线能力变化")
            pointer = {"current": approved, "previous": before["sha256"]}
            atomic(self.pointer, json.dumps(pointer).encode("ascii"), owner=service)
            return {**after, "previous": before["sha256"]}
        except (Exception, KeyboardInterrupt):
            # Never overwrite an independent operator's subsequent deployment.
            actual = read(self.file)
            require(actual in (target, current), "出现第三个版本，未覆盖，需人工核对")
            if actual == target:
                atomic(self.file, current, owner=owner, mode=owner.st_mode & 0o777)
            try:
                self.check(current)
            except Exception:
                raise ReleaseError("更新失败，已还原 HTML，但网关复验失败，请核对") from None
            raise ReleaseError("更新失败，已确认原版和原链接仍可用") from None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--app", type=Path, required=True, help="Running one_world.py directory")
    parser.add_argument("--data", type=Path, required=True, help="Existing private world directory")
    parser.add_argument("--port", type=int, default=19490, help="Existing loopback HTTP gateway")
    parser.add_argument("--invite-sha256", help="Optional SHA-256 of the original URL without newline")
    actions = parser.add_subparsers(dest="action", required=True)
    actions.add_parser("check")
    publish = actions.add_parser("publish")
    publish.add_argument("file", type=Path)
    publish.add_argument("--sha256", required=True)
    publish.add_argument("--from-sha256", required=True)
    rollback = actions.add_parser("rollback")
    rollback.add_argument("--from-sha256", required=True, help="Only roll back this exact candidate")
    rollback.add_argument("--to-sha256", required=True, help="Only restore this exact known version")
    args = parser.parse_args()
    require(1024 <= args.port <= 65535, "网关端口无效")
    with directory(args.data) as fd:
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        result = Gateway(args).switch(args)
    print(json.dumps(result))


if __name__ == "__main__":
    os.umask(0o077)
    try:
        main()
    except ReleaseError as exc:
        sys.exit(str(exc))
    except (OSError, HTTPException, KeyError, TypeError, ValueError, EOFError) as exc:
        sys.exit(f"验收未通过（{type(exc).__name__}），请核对配置、网关状态与文件权限")
