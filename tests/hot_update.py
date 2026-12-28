"""Local loopback acceptance for a fixed-link HTML release. No real host or link."""

from contextlib import asynccontextmanager
import argparse
import asyncio
import gzip
from hashlib import sha256
import json
from pathlib import Path
import re
import secrets
import shutil
import sys
from tempfile import TemporaryDirectory
from unittest.mock import patch

from aiohttp import ClientSession, DummyCookieJar, web

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "deploy"), str(ROOT / "tools")]
import build
import one_world
import room


@asynccontextmanager
async def listen(app):
    runner = web.AppRunner(app, access_log=None)
    await runner.setup()
    site = web.TCPSite(runner, "127.0.0.1", 0)
    try:
        await site.start()
        yield runner.addresses[0][1]
    finally:
        await runner.cleanup()


def protected_link(folder):
    dbdir = folder / "old"
    dbdir.mkdir()
    link = dbdir / "link.txt"
    origin = "https://campus.example.org"
    private = origin + "/go/" + secrets.token_hex(16)
    (dbdir / "campus.sqlite3").touch()
    for value in (None, "", "broken", private):
        if value is not None:
            link.write_text(value)
        try:
            one_world.world_link("https://other.example.org", dbdir)
        except ValueError:
            pass
        else:
            raise AssertionError("Replaced a fixed invitation")
        assert (link.read_text() if link.exists() else None) == value
    assert one_world.world_link(origin, dbdir) == private
    try:
        one_world.world_link(origin, dbdir, temporary=True)
    except ValueError:
        pass
    else:
        raise AssertionError("Shared production data with a temporary tunnel")
    other = origin + "/go/" + secrets.token_hex(16)
    pin = dbdir / "pinned-invite.txt"
    pin.write_text(other)
    try:
        one_world.world_link(origin, dbdir)
    except ValueError:
        pass
    else:
        raise AssertionError("Accepted conflicting invitations")
    assert pin.read_text() == other and link.read_text() == private
    link.unlink()
    assert one_world.world_link(origin, dbdir) == other and not link.exists()
    print("PASS  no rotation for a missing, malformed or mismatched old invitation")


def verify_offline(html):
    found = re.search(br'<meta name="campus-offline" content="1\.([0-9a-f]{24})\.(\d+)\.([a-f0-9.]+)">', html)
    assert found and sha256(found[3]).hexdigest()[:24].encode() == found[1]
    body = html.replace(found[0], b"", 1)
    assert sha256(body).hexdigest().encode() == found[3].split(b".")[0]
    return found[1]


async def scenario(folder, old, candidate, origin):
    dbdir = folder / "data"
    dbdir.mkdir(mode=0o700)
    link = dbdir / "link.txt"
    baseline = folder / room.PAGE
    shutil.copyfile(old, baseline)
    shutil.copyfile(ROOT / "deploy/world-feed.js", folder / "world-feed.js")
    shutil.copyfile(ROOT / "deploy/one_world.py", folder / "one_world.py")
    shutil.copyfile(ROOT / "tools/room.py", folder / "room.py")
    supplied = origin + "/go/" + secrets.token_hex(16)
    link.write_text(supplied + "\n", encoding="ascii")
    original_link = link.read_bytes()
    pin = dbdir / "pinned-invite.txt"
    if origin.endswith(".org"):
        pin.write_bytes(original_link)
    original_pin = pin.stat().st_ino if pin.exists() else None
    base_hash = sha256(old.read_bytes()).hexdigest()
    new_hash = sha256(candidate.read_bytes()).hexdigest()
    assert base_hash != new_hash
    host = origin.removeprefix("https://")
    common = {"Host": host, "X-Forwarded-Proto": "https", "Accept-Encoding": "identity"}
    h = {**common, "Origin": origin}
    feedpath = "/world-feed?id=hotplayer1"
    account = secrets.token_hex(32)
    session = secrets.token_hex(16)
    auth = {"X-Campus-Session": session, "X-Campus-Account": account}
    async def cli(*cmd, ok=True, invite=None):
        child = await asyncio.create_subprocess_exec(
            sys.executable, "-B", str(ROOT / "deploy/hot_update.py"), "--app", str(folder),
            "--data", str(dbdir), "--port", str(port),
            "--invite-sha256", invite or sha256(supplied.encode()).hexdigest(), *map(str, cmd),
            stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE)
        out, err = await asyncio.wait_for(child.communicate(), 65)
        assert supplied.rsplit("/", 1)[1].encode() not in out + err
        assert (child.returncode == 0) == ok, (child.returncode, err[:320])
        if ok:
            return json.loads(out)
        return err

    async def publish(path=candidate, before=base_hash, after=new_hash, ok=True):
        return await cli("publish", path, "--sha256", after, "--from-sha256", before, ok=ok)

    async with ClientSession(auto_decompress=False, cookie_jar=DummyCookieJar()) as c:
        async def activate_cookie():
            async with c.get(up + supplied[len(origin):], headers=common, allow_redirects=False) as r:
                assert r.status == 303 and r.headers["Location"] == "/"
                cookie = r.cookies[one_world.COOKIE]
                assert cookie["secure"] and cookie["httponly"] and cookie["path"] == "/"
                assert cookie.value == supplied.rsplit("/", 1)[1]
                return one_world.COOKIE + "=" + cookie.value

        async def read(url, request=h, method="GET", status=200):
            async with c.request(method, url, headers=request, allow_redirects=False) as r:
                body = await r.read()
                assert r.status == status, (r.status, status)
                return body, r.headers

        async def join():
            ws = await c.ws_connect(up + feedpath, headers=h, compress=0)
            await ws.send_json(auth)
            assert (await ws.receive_json(timeout=5))["status"] == 200
            data = b""
            while b'"welcome"' not in data:
                data += await ws.receive_bytes(timeout=5)
            welcome = next(json.loads(x[6:]) for x in data.splitlines() if b'"welcome"' in x)
            return ws, welcome["welcome"]["id"]

        with patch.object(one_world, "ROOT", folder):
            async with listen(one_world.create_app(origin, dbdir)) as port:
                up = f"http://127.0.0.1:{port}"
                h["Cookie"] = await activate_cookie()
                gateway, headers = await read(up + "/")
                assert gateway.count(supplied.encode()) == 4
                db = dbdir / "campus.sqlite3"
                identity = db.stat().st_ino
                async def drain():
                    async for _ in ws:  # service the gateway's 8 second ping
                        pass
                async def sync():
                    await asyncio.sleep(.1)  # Keep above the gateway's 65 ms minimum interval.
                    async with c.post(up + "/sync?id=hotplayer1", headers={**h, **auth},
                                      json=dict(name="访客", room="", x=4, y=1, z=8, yaw=0,
                                                action="walk", color=2, title="")) as r:
                        assert r.status == 204 and not ws.closed, (r.status, ws.closed)
                initial = await cli("check")
                assert initial["sha256"] == base_hash and initial["pinned"] == pin.exists()
                off1 = verify_offline(gateway)
                for asset in one_world.APP_FILES:
                    data, info = await read(up + asset)
                    assert supplied.encode() not in data and b"/go/" not in data
                    assert "no-store" in info["Cache-Control"] and "X-Campus-Offline" not in info
                    if asset.endswith(".webmanifest"):
                        assert json.loads(data)["start_url"] == "/"
                    else:
                        assert data.startswith(b"\x89PNG")
                    await read(up + asset, common, status=404)
                    await read(up + asset + "?key=unsafe", status=404)
                await read(up + "/campus-offline-worker.js", status=404)
                await cli("check", invite="0" * 64, ok=False)
                for fields, status in ((common, 404), ({**h, "Cookie": "unused=1"}, 404),
                                       ({**h, "Origin": "https://other.example.org"}, 403)):
                    denied = (await read(up + "/", fields, status=status))[0]
                    assert supplied.encode() not in denied
                for path in ("/admin", "/?lite=0", "/link.txt"):
                    await read(up + path, status=404)
                await publish(before="0" * 64, ok=False)
                await publish(after="0" * 64, ok=False)
                bad = folder / "broken.html"
                for raw in (b"<html>broken", gateway,
                            candidate.read_bytes().replace(b'"buildings":', b'"absent":', 1),
                            candidate.read_bytes().replace(b"const url=net.invite();", b"const url='bad';")):
                    bad.write_bytes(raw)
                    await publish(bad, after=sha256(raw).hexdigest(), ok=False)
                    assert baseline.read_bytes() == old.read_bytes()
                assert pin.exists() == initial["pinned"] and link.read_bytes() == original_link
                print("PASS  untouched after wrong invite, wrong base/target, truncated or invalid build")

                inode = baseline.stat().st_ino
                same = await publish(old, after=base_hash)
                assert same["pinned"] and baseline.stat().st_ino == inode
                if not original_pin:
                    assert pin.stat().st_mode & 0o777 == 0o600
                    assert pin.stat().st_uid == link.stat().st_uid
                    assert pin.stat().st_gid == link.stat().st_gid
                original_pin = pin.stat().st_ino
                ws, uid = await join()
                reader = asyncio.create_task(drain())
                await sync()
                # A gateway that rejects this candidate must keep its loaded
                # document and the publisher must restore the old file as well.
                backend = one_world.patch
                def reject(page, url):
                    if sha256(page.read_bytes()).hexdigest() == new_hash:
                        raise ValueError("Simulated server refusal")
                    return backend(page, url)
                with patch.object(one_world, "patch", reject):
                    failure = await publish(ok=False)
                    assert "已确认原版".encode() in failure
                assert baseline.read_bytes() == old.read_bytes()
                assert (await read(up + "/"))[0] == gateway
                await sync()
                print("PASS  failed post-check restored file and original server response")

                previous_inode = baseline.stat().st_ino
                publishing = asyncio.create_task(publish())
                while not publishing.done() and baseline.stat().st_ino == previous_inode:
                    await sync()
                    await asyncio.sleep(.12)
                during = (await read(up + "/"))[0]
                result = await publishing
                assert result["sha256"] == new_hash and result["previous"] == base_hash
                assert (await cli("check"))["sha256"] == new_hash
                await sync()
                page, newheaders = await read(up + "/")
                assert page != gateway and during in (page, gateway)
                for k in ("Content-Type", "Content-Security-Policy", "Permissions-Policy",
                          "Cache-Control", "Vary", "Referrer-Policy", "X-Frame-Options"):
                    assert newheaders[k] == headers[k], k
                assert page.count(supplied.encode()) == 4 and verify_offline(page) != off1
                assert (await read(up + "/?lite=1"))[0] == page
                gz = {**h, "Accept-Encoding": "gzip"}
                data, rhs = await read(up + "/", gz)
                assert rhs["Content-Encoding"] == "gzip" and gzip.decompress(data) == page
                data2, head = await read(up + "/", gz, "HEAD")
                assert not data2 and int(head["Content-Length"]) == len(data)
                assert await activate_cookie() == h["Cookie"] and link.read_bytes() == original_link
                assert pin.read_bytes() == original_link
                assert pin.stat().st_ino == original_pin
                assert db.stat().st_ino == identity and not ws.closed
                print("PASS  original link, cookie, invites, offline hash, headers, gzip, HEAD, lite, WebSocket")
                await sync()
                history = dbdir / "html-releases"
                for item in [history, history / (base_hash+".html"), history/"previous.json"]:
                    info = item.stat()
                    assert info.st_mode & 0o777 == (0o700 if item.is_dir() else 0o600)
                    assert (info.st_uid,info.st_gid) == (link.stat().st_uid, link.stat().st_gid)
                rollback = ["rollback", "--from-sha256", new_hash, "--to-sha256", base_hash]
                await cli("rollback", ok=False)
                assert (await cli(*rollback))["sha256"] == base_hash
                await cli(*rollback, ok=False)
                assert baseline.read_bytes()==old.read_bytes()
                assert (await read(up + "/"))[0] == gateway
                assert await activate_cookie() == h["Cookie"] and link.read_bytes() == original_link
                await sync()
                assert not ws.closed and db.stat().st_ino == identity
                async with c.post(up + "/leave?id=hotplayer1", headers={**h, **auth}) as r:
                    assert r.status == 204
                await ws.close()
                await reader
                print("PASS  manual rollback with unchanged room, database and connected player")
            assert link.read_bytes() == original_link
            if host[0].isdigit():
                # Legacy gateways removed link.txt on shutdown, leaving just
                # pinned-invite.txt. A new launch must recreate the same link.
                link.unlink()
            async with listen(one_world.create_app(origin, dbdir)) as port:
                up = f"http://127.0.0.1:{port}"
                assert await activate_cookie() == h["Cookie"]
                ws, uid2 = await join()
                assert uid == uid2
                await ws.close()
            assert link.read_bytes() == original_link
            print("PASS  fixed-link cold start and user identity retained")


async def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", type=Path)
    parser.add_argument("--candidate", type=Path)
    args = parser.parse_args()
    scratch = ROOT / "review/hot"
    scratch.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=scratch) as tmp:
        work = Path(tmp)
        protected_link(work)
        baseline = args.base or build.build(dest=work / "base.html")
        candidate = args.candidate or work / "candidate.html"
        if not args.candidate:
            candidate.write_bytes(baseline.read_bytes().replace(b"</title>", b" (test)</title>"))
        for i, origin in enumerate(("https://game.example.org", "https://8.8.8.8")):
            print("Checking", "IP fixture" if i else "DNS fixture", flush=True)
            folder = work / str(i)
            folder.mkdir()
            await scenario(folder, baseline, candidate, origin)


if __name__ == "__main__":
    asyncio.run(main())
