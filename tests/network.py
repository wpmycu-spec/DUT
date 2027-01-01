"""Local-only acceptance tests. Run python -B tests/network.py [--browser]."""
from __future__ import annotations

import argparse
import base64
from concurrent.futures import ThreadPoolExecutor
import contextlib
import gzip
from http.client import HTTPConnection
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import room

CLASSROOMS = ("class", "class_two", "class_z1", "class_z2", "class_grad")
GOOD = dict(name="同学甲", color=7, room="read", x=33.5, y=6.12, z=211, yaw=1.57, action="wave", title="图书馆常客")
TITLE = "DUT-LAN-TEST"


@contextlib.contextmanager
def local_room(public_origin=None):
    with tempfile.TemporaryDirectory(prefix="network-", dir=ROOT / "tests") as base:
        page = Path(base) / room.PAGE
        page.write_text('<!DOCTYPE html><meta charset="utf-8"><title>'+TITLE+'</title>', encoding="utf-8")
        with room.CampusRoom(page, public_origin=public_origin, community=False) as server:
            thread = threading.Thread(target=server.serve_forever, kwargs=dict(poll_interval=.05), daemon=True)
            thread.start()
            try:
                yield server
            finally:
                server.shutdown()
                thread.join(2)


def checks(server):
    tail = "?key=" + server.key
    player = tail + "&id=Student01"
    host = server.server_address
    assert host[0] == "127.0.0.1"
    clients = []

    def request(path, obj=None, headers=None):
        client = HTTPConnection(*host, timeout=3)
        body = json.dumps(obj).encode() if isinstance(obj, dict) else obj
        client.request("GET" if obj is None else "POST", path, body=body,
                       headers=headers or {"Content-Type": "application/json"})
        response = client.getresponse()
        clients.append(client)
        return response

    def status(path, *args):
        res = request(path, *args)
        res.read()
        clients.pop().close()
        return res.status

    def packet(res):
        assert res.status == 200
        for _ in range(10):
            line = res.readline()
            if line.startswith(b"data: "):
                return json.loads(line[6:])
        raise AssertionError("Missing SSE data")

    def frame(res):
        return packet(res)["players"]

    def wait_empty():
        for _ in range(50):
            if not server.peers:
                return
            time.sleep(.05)
        raise AssertionError("A departed player's stream was not released")

    for ip in ("0.0.0.0", "8.8.8.8", "192.0.2.1", "172.32.0.1", "::1", "127.0.0.2"):
        try:
            room.address(ip, 24)
        except ValueError:
            continue
        raise AssertionError("Expected a private interface or strict IPv4 loopback")
    for key in (*CLASSROOMS, "haiyu", "westfood", "westfood2"):
        x = {"westfood2": 6200, "westfood": 6100, "haiyu": 6000}.get(key, 5200)
        point = dict(GOOD, room=key, x=x, y=0, z=3)
        assert room.decode_pose(json.dumps(point).encode(), "Student01")["room"] == key
        for point_bad in (dict(x=x-100), dict(x=x+16.01), dict(z=-15.001), dict(y=11), dict(room="class_other")):
            assert room.decode_pose(json.dumps({**point, **point_bad}).encode(), "Student01") is None
    assert str(room.address("192.168.7.20", 24)[1]) == "192.168.7.0/24"
    assert room.decode_pose(json.dumps({**GOOD, "name": "🐱" * 8}).encode(), "Student01")
    assert room.decode_pose(json.dumps(GOOD).encode(), "Student01")["extra"] == 0
    for i in range(4):
        assert room.decode_pose(json.dumps(dict(GOOD, extra=i)).encode(), "Student01")["extra"] == i
    assert "look" not in room.decode_pose(json.dumps(GOOD).encode(), "Student01")
    for look in (0, 0x580009, 0x7fffff):
        assert room.decode_pose(json.dumps(dict(GOOD, look=look)).encode(), "Student01")["look"] == look
    for change in (dict(look=True), dict(look=-1), dict(look=0x800000), dict(kp=1), dict(x=True), dict(color=True), dict(name="🐱" * 9), dict(name="\u202etext"),
                   dict(name="   "), dict(action="change"), dict(title="<x>"), dict(x=float("nan")),
                   dict(y=10001), dict(z=None), dict(yaw=[]), dict(room="attic"), dict(extra=-1),
                   dict(extra=True), dict(extra=4), dict(other=1)):
        assert room.decode_pose(json.dumps({**GOOD, **change}).encode(), "Student01") is None
    print("PASS  LAN scope, identity limits, text, finite coordinates and closed schema")

    assert status("/") == 403
    assert status("/?key=000000") == 403
    assert status("/other" + tail) == 404
    assert status("/" + tail, None, {"Origin": "http://127.0.0.1:1"}) == 403
    assert status("/" + tail, None, {"Host": "example.invalid"}) == 403
    res = request("/"+tail, headers={"Accept-Encoding": "gzip"})
    assert res.status == 200 and res.headers["Content-Encoding"] == "gzip"
    assert TITLE.encode() in gzip.decompress(res.read())
    assert res.headers["Cache-Control"] == "no-store"
    assert status("/sync" + player, GOOD) == 409
    assert status("/sync" + player, b"x" * 2100) == 413
    assert status("/sync" + player, b"{") == 422
    assert status("/sync" + player, {**GOOD, "name": "<tag>"}) == 422
    assert status("/sync" + player, GOOD, {"Content-Type": "text/plain"}) == 415
    print("PASS  fixed compressed page, same-origin requests, rejection of invalid poses")

    auth = {room.SESSION: "c" * 32, "Content-Type": "application/json"}
    other = {room.SESSION: "d" * 32, "Content-Type": "application/json"}
    text = "嗨，同学！👩‍🎓 " + "🐱" * 111
    assert len(text) == 120
    start = int(time.time() * 1000)
    res = request("/events" + player, headers=auth)
    assert start <= int(res.headers["X-Campus-Time"]) <= int(time.time() * 1000)
    assert frame(res) == []
    assert status("/events" + player, None, other) == 409
    assert status("/sync" + player, GOOD, other) == 409
    assert status("/leave" + player, b"", other) == 409
    assert status("/chat" + player, {"text": text}, auth) == 409
    assert status("/sync" + player, GOOD, auth) == 204
    assert frame(res) == [{**GOOD, "id": "Student01", "extra": 0}]
    assert status("/chat" + player, {"text": text}, other) == 409
    assert status("/chat" + player, {"text": text}, {**auth, "Origin": "https://wrong.invalid"}) == 403
    for bad in ({"text": text+"a"}, {"text": "x\ny"}, {"text": "<b>"}, {"text": "\u200d"},
                {"text": "\u202e"}, {"text": "\ud800"}, {"text": None}, {"text": 123},
                {"text": "a", "name": "b"}, b'{"text":"a","text":"b"}', b'\xff'):
        assert status("/chat" + player, bad, auth) == 422
    assert status("/chat" + player, {"text": text}, auth) == 204
    assert packet(res) == {"chat": dict(id="Student01", name=GOOD["name"], title=GOOD["title"],
                                        color=7, extra=0, text=text)}
    assert status("/chat" + player, {"text": text}, auth) == 429
    print("PASS  tab-bound profile, sender identity, 120 Unicode scalars, malformed chat and one-second limit")
    others = [request("/events" + tail + "&id=Other_%03d" % i) for i in range(15)]
    assert all(frame(stream)[0]["name"] == GOOD["name"] for stream in others)
    assert status("/events" + tail + "&id=Other_016") == 503
    assert status("/leave" + player, b"", auth) == 204
    assert status("/chat" + player, {"text": text}, auth) == 409
    assert frame(others[0]) == []
    for stream in [*others, res]:
        stream.close()
    for c in clients:
        c.close()
    wait_empty()
    print("PASS  16 simultaneous SSE streams, 17th declined, clean leave and disconnect")


def public_origin_checks():
    assert room.https_origin("https://ROOM.example.org:443/") == "https://room.example.org"
    for value in ("http://room.example.org", "https://127.0.0.1", "https://room.example.org:99999",
                  "https://x@example.org", "https://example.org/?key=123456", "https://example.org/rooms"):
        try:
            room.https_origin(value)
        except ValueError:
            continue
        raise AssertionError("non-canonical public origin accepted")
    with local_room("https://room.example.org") as server:
        assert server.server_address[0] == "127.0.0.1" and len(server.key) == 32
        assert server.url == "https://room.example.org/?key=" + server.key
        key = "?key=" + server.key
        headers = {"Host": server.host, "X-Forwarded-Proto": "https"}

        def check(path, expected, headers, data=None):
            client = HTTPConnection(*server.server_address, timeout=3)
            client.request("GET" if data is None else "POST", path, body=data, headers=headers)
            res = client.getresponse()
            assert res.status == expected, (path.split("?")[0], res.status, expected)
            res.read()
            client.close()

        check("/" + key, 403, {"Host": server.host})
        check("/" + key, 403, {**headers, "Host": "other.example.org"})
        for _ in range(13):
            check("/?key=123456", 403, headers)
        check("/" + key, 200, headers)
        tail = key + "&id=Student01"
        check("/events" + tail, 403, headers)
        auth = {**headers, room.SESSION: "a"*32}
        check("/chat" + tail, 403, auth, b"{}")
        check("/chat" + tail, 403, {**auth, "Origin": "https://elsewhere.invalid"}, b"{}")
        check("/chat" + tail, 409, {**auth, "Origin": server.origin, "Content-Type": "application/json"},
              b'{"text":"hello"}')
    print("PASS  explicit HTTPS mode binds only to loopback, checks host, protocol, key, origin and session")


def full_roster(url):
    """Exercise real concurrent publication, including all eleven gestures."""
    parts = urlparse(url)
    assert parts.hostname == "127.0.0.1" and parts.scheme == "http"
    barrier = threading.Barrier(16)
    actions = sorted(room.ACTIONS)

    def play(idx):
        events = HTTPConnection(parts.hostname, parts.port, timeout=8)
        post = HTTPConnection(parts.hostname, parts.port, timeout=8)
        tail = "?" + parts.query + "&id=Player_%02d" % idx
        token = {room.SESSION: "%032x" % idx}
        headers = {**token, "Content-Type": "application/json"}
        events.request("GET", "/events" + tail, headers={**token, "Accept": "text/event-stream"})
        stream = events.getresponse()
        assert stream.status == 200
        try:
            for i in range(12):
                started = time.monotonic()
                pose = dict(GOOD, name="同学%d" % idx, color=idx + 16, x=100 + i * .25,
                            z=310 + idx, room="", action=actions[i % len(actions)], extra=idx % 4)
                # A delayed first frame can reach the host immediately before
                # its successor. Match the client's one-in-flight rate limit.
                for _ in range(3):
                    post.request("POST", "/sync" + tail, json.dumps(pose, ensure_ascii=False).encode(), headers)
                    res = post.getresponse()
                    res.read()
                    if res.status != 429:
                        break
                    time.sleep(.125)
                assert res.status == 204, (idx, i, res.status)
                if i < 11:
                    time.sleep(max(0, .125 - (time.monotonic() - started)))
            deadline = time.monotonic() + 6
            for _ in range(80):
                event = stream.readline()
                if not event or time.monotonic() > deadline:
                    raise AssertionError("Timed out waiting for the final roster")
                if event.startswith(b"data: "):
                    poses = json.loads(event[6:])["players"]
                    if len(poses) == 16 and all(p["x"] == 102.75 for p in poses):
                        break
            else:
                raise AssertionError("Missing final roster")
            barrier.wait(timeout=10)
            post.request("POST", "/chat" + tail, json.dumps({"text": "来合影 %d 👨‍🎓" % idx}).encode(), headers)
            res = post.getresponse()
            res.read()
            assert res.status == 204
            received = set()
            for _ in range(90):
                line = stream.readline()
                if not line.startswith(b"data: "):
                    continue
                entry = json.loads(line[6:])
                if "chat" not in entry:
                    continue
                chat = entry["chat"]
                i = int(chat["id"][-2:])
                assert chat["text"] == "来合影 %d 👨‍🎓" % i and chat["name"] == "同学%d" % i
                assert chat["title"] == GOOD["title"] and chat["color"] == i+16 and chat["extra"] == i % 4
                assert i not in received
                received.add(i)
                if len(received) == 16:
                    break
            assert received == set(range(16))
            barrier.wait(timeout=10)
            post.request("POST", "/leave" + tail, b"", token)
            res = post.getresponse()
            assert res.status == 204
            res.read()
        finally:
            post.close()
            stream.close()
            events.close()

    with ThreadPoolExecutor(16) as pool:
        list(pool.map(play, range(16)))
    print("PASS  16 players, 192 updates, complete rosters, 16 concurrent chats delivered 256 times")


def browser_test(url, python_room=None, *, tls_fixture=False):
    from playwright.sync_api import sync_playwright
    target = urlparse(url)
    assert (target.hostname, target.scheme) == (("room.localhost", "https") if tls_fixture else ("127.0.0.1", "http"))
    base = target.scheme + "://" + target.netloc
    source = (ROOT / "src/network.js").read_text(encoding="utf-8")
    with sync_playwright() as driver:
        executable = os.getenv("CHROMIUM_PATH") or shutil.which("chromium") or shutil.which("google-chrome")
        channel = "chrome" if sys.platform == "win32" and not executable else None
        flags = ["--disable-background-networking", "--disable-sync", "--no-first-run", "--no-proxy-server"]
        if tls_fixture:
            flags.append("--host-resolver-rules=MAP room.localhost 127.0.0.1")
        browser = driver.chromium.launch(executable_path=executable, channel=channel, headless=True, args=flags)
        context = browser.new_context(ignore_https_errors=tls_fixture)
        outside, errors, requests = [], [], []

        def allow_local(route):
            u = route.request.url
            requests.append(urlparse(u).path)
            if u.startswith(base + "/"):
                return route.continue_()
            outside.append(u)
            return route.abort()

        context.route("**/*", allow_local)
        a, b = context.new_page(), context.new_page()
        for i, page in enumerate((a, b)):
            page.on("pageerror", lambda exc: errors.append(str(exc)))
            response = page.goto(url, wait_until="domcontentloaded")
            assert response.status == 200 and page.title() == TITLE
            page.add_script_tag(content=source)
            page.evaluate("""p=>{
              window.player=p;
              window.log=[];window.chat=[];
              window.net=createCampusNetwork(s=>log.push({...s}),message=>chat.push(message));
              window.step=()=>net.update(player,.016);
              step();window.clock=setInterval(step,16);
            }""", {**GOOD, "name": "应力" if i == 0 else "应变", "color": 7 if i == 0 else 31,
                   "extra": 0 if i == 0 else 3})
            assert page.evaluate("net.invite()") == url
            assert page.evaluate("net.status().state") == "offline"
            assert page.evaluate("net.say('下课啦').ok") is False

        assert a.evaluate("net.qr()===null") is not tls_fixture
        https = "https://room.example.org/?key=" + "c"*32
        longest = "https://" + "a"*56 + ".org/?key=" + "1"*32
        assert len(longest) == 106
        assert a.evaluate("""([source,address])=>{
          const create=Function('location',source+';return createCampusNetwork()');
          return create(new URL(address)).qr()===null;
        }""", [source, longest.replace("https://", "https://x")])
        for address in ("http://192.168.255.254:65535/?key=999999", "http://10.0.1.2:1024/?key=200000",
                        "http://172.19.4.6:" + str(target.port) + "/?key=123456", https, longest):
            # Supply the location as an isolated test value. Never open a LAN listener.
            encoded = a.evaluate("""([source,address])=>{
              const factory=Function('location',source+';return createCampusNetwork()');
              const qr=factory(new URL(address)).qr(148);
              return qr.toDataURL('image/png').split(',')[1];
            }""", [source, address])
            assert len(encoded) > 100
            try:
                from PIL import Image
                import zxingcpp
            except ImportError:
                print("SKIP  optional QR decoding, install Pillow and zxing-cpp to verify")
                break
            import io, base64
            scan = Image.open(io.BytesIO(base64.b64decode(encoded)))
            assert zxingcpp.read_barcode(scan).text == address
        else:
            print("PASS  decoded QR payloads for all private ranges and HTTPS links through 106 bytes")
        # A suggested HTTP link must never be fetched on behalf of the user.
        for invalid in ("https://example.invalid/", "http://172.32.1.1:7777/?key=123456",
                        "http://192.168.1.7:99999/?key=123456", "http://192.168.01.5:7777/?key=123456",
                        "http://192.168.1.6:7777/?key=123456&more=1"):
            assert a.evaluate("v=>net.connect(v).ok", invalid) is False
        referral = "http://10.21.7.101:9010/?key=123456"
        assert a.evaluate("v=>net.connect(v).open", referral) == referral
        fixed = "http://10.21.7.101:9010/"
        assert a.evaluate("v=>net.connect(v).open", fixed.rstrip("/")) == fixed
        assert a.evaluate("v=>!net.connect(v).ok&&!net.connect(v).open", https)
        assert all(req not in requests for req in ("/events", "/sync", "/chat"))
        print("PASS  startup stays offline, invitation parsing never fetches pasted addresses")
        for page in (a, b):
            assert page.evaluate("net.connect().ok")
            page.wait_for_function("net.status().online", timeout=6000)
        for page in (a, b):
            page.wait_for_function("net.peers().length===1&&net.status().count===2", timeout=6000)
            assert page.evaluate("net.hasClock()") and abs(page.evaluate("net.now()") - time.time()) < 2
        assert a.evaluate("net.peers()[0].color") == 31
        assert a.evaluate("net.peers()[0].extra") == 3
        assert b.evaluate("net.peers()[0].name") == "应力"
        assert b.evaluate("net.peers()[0].extra") == 0
        assert a.evaluate("net.peers()[0].id") == b.evaluate("net.status().id")
        # Pause only the renderer's clock. Incoming server frames should now
        # advance exclusively by our controlled timestep, taking the short yaw arc.
        a.evaluate("player.yaw=3.1")
        b.wait_for_function("net.peers()[0]?.yaw===3.1", timeout=5000)
        b.evaluate("clearInterval(clock)")
        a.evaluate("()=>Object.assign(player,{x:35,yaw:-3.1,action:'walk'})")
        b.wait_for_function("net.peers()[0]?.action==='walk'", timeout=5000)
        b.evaluate("net.update(player,.04)")
        assert b.evaluate("()=>{const p=net.peers()[0];return p.x>33.5&&p.x<35&&Math.abs(p.yaw)>3}")
        b.evaluate("net.update(player,.3); clock=setInterval(step,16)")
        assert b.evaluate("net.peers()[0].x===35&&net.peers()[0].yaw===-3.1")
        a.evaluate("""()=>Object.assign(player,{x:36,y:7,z:210,action:'heart',name:'🐱<甲>\\u202e',
          extra:2,title:'受力分析大师'})""")
        b.wait_for_function("""()=>{const p=net.peers()[0];return p?.action==='heart'&&p.x===36&&p.y===7&&
              p.z===210&&p.name==='🐱甲'&&p.title==='受力分析大师'&&p.extra===2}""", timeout=6000)
        for invalid in ("", "  ", "今天\n见", "🐱"*121, "发一条\u202e", "<tag>", "\u200d"):
            assert a.evaluate("s=>net.say(s).ok", invalid) is False
        first = '你好 👩‍🎓，一起去看 "连理" & 猫猫吗？\\'
        second = "🎓" * 120
        assert a.evaluate("s=>net.say(s).ok&&!net.say('太快了').ok", first)
        assert b.evaluate("s=>net.say(s).ok", second)
        sender = a.evaluate("net.status().id")
        for page in (a, b):
            page.wait_for_function("chat.length===2", timeout=5000)
            messages = page.evaluate("chat")
            assert sum(msg["own"] for msg in messages) == 1
            assert {msg["text"] for msg in messages} == {first, second}
            assert next(msg for msg in messages if msg["id"] == sender) == dict(
                id=sender, name="🐱甲", title="受力分析大师", text=first, color=7, extra=2, own=page is a)
        assert [m["text"] for m in a.evaluate("chat")] == [m["text"] for m in b.evaluate("chat")]
        print("PASS  two-way chat, own echoes, Unicode, accessories, profile updates, rate and length guards")
        for i, interior in enumerate(("lingread", "shuiyi", "future", "seven", "haiyu", "westfood", "westfood2")):
            target_pose = dict(room=interior, x=5600+100*i, y=0, z=3, action="sit")
            a.evaluate("target=>Object.assign(player,target)", target_pose)
            b.wait_for_function("v=>{const p=net.peers()[0];return p?.room===v.room&&p.x===v.x&&p.action==='sit'}",
                                arg=target_pose, timeout=6000)
            assert b.evaluate("net.peers().filter(p=>p.room===player.room).length===0")
        # A local position must stay invisible in a different classroom at the same coordinates.
        b.evaluate("()=>Object.assign(player,{room:'class',x:5200,y:0,z:3,action:'sit'})")
        a.wait_for_function("net.peers()[0]?.room==='class'", timeout=6000)
        for key in CLASSROOMS:
            a.evaluate("key=>Object.assign(player,{room:key,x:5200,y:0,z:3,action:'sit'})", key)
            b.wait_for_function("key=>net.peers()[0]?.room===key", arg=key, timeout=6000)
            assert b.evaluate("net.peers().filter(p=>p.room===player.room).length") == int(key == "class")
        b.evaluate("()=>Object.assign(player,{room:'class_grad',x:5201,y:0,z:3,action:'wave'})")
        a.wait_for_function("net.peers().some(p=>p.room===player.room&&p.action==='wave')", timeout=6000)
        print("PASS  five independent lecture halls with shared local coordinates, separate and rejoin")
        a.evaluate("()=>Object.assign(player,{room:'',x:-405,y:12,z:-24,action:'bike',color:16})")
        b.wait_for_function("()=>{const p=net.peers()[0];return p?.room===''&&p.x===-405&&p.color===16}", timeout=6000)
        b.evaluate("()=>Object.assign(player,{room:'',x:-403,y:12,z:-23,action:'photo'})")
        a.wait_for_function("net.peers()[0].action==='photo'&&net.peers()[0].room===''")
        # Check the real skinned models using only their geometry and bones.
        # No second copy of the full campus or WebGL framebuffer is needed.
        a.add_script_tag(path=ROOT / "assets/three.min.js")
        a.add_script_tag(path=ROOT / "assets/meshopt_decoder.js")
        for script in ("avatar", "campus_pose", "campus_archive", "campus_cast"):
            a.add_script_tag(path=ROOT / "src" / (script + ".js"))
        archive = base64.b64encode((ROOT / "assets/campus.cast").read_bytes()).decode("ascii")
        assert a.evaluate("""async archive=>{
          CampusCast.receive("data:application/gzip;base64,"+archive);
          if(!await CampusCast.load())return false;
          const group=new THREE.Group(),camera=new THREE.PerspectiveCamera();
          const avatars=buildAvatars({add:g=>group.add(g),floor:()=>12,tick:fn=>fn(0,0,{camera,night:0})});
          camera.position.set(player.x,14,player.z+3);
          const friend=net.peers()[0];
          avatars.update([{...player,id:'me'},...net.peers().filter(p=>p.room===player.room)],1,.016);
          group.updateMatrixWorld(true);
          const ok=avatars.top('me')>13&&avatars.top(friend.id)>13&&
            group.getObjectByName('bike')?.visible&&group.getObjectByName('photo')?.visible;
          avatars.update([],1.01,.016);
          return ok&&avatars.top(friend.id)===undefined;
        }""", archive)
        print("PASS  two real Chromium tabs, Unicode, outfit, gesture, motion, indoor switch, photo pose")

        if python_room:
            # Simulate a host dropping a stream while its peers remain in the room.
            own = b.evaluate("net.status().id")
            python_room.update(own, "127.0.0.1", None, python_room.peers[own].session)
            b.wait_for_function("log.some(s=>s.state==='retrying')", timeout=4000)
            b.wait_for_function("net.status().online&&net.peers().length===1", timeout=6000)
            a.wait_for_function("net.status().count===2", timeout=6000)
            assert b.evaluate("net.status().id") == own
            print("PASS  dropped stream rejoined without duplicating a player")

        a.evaluate("net.disconnect()")
        b.wait_for_function("net.status().count===1&&net.peers().length===0", timeout=6000)
        assert a.evaluate("net.status().state==='offline'&&net.peers().length===0")
        assert a.evaluate("net.say('离线消息').ok") is False
        b.wait_for_function("net.say('等待重连').ok", timeout=5000)
        b.wait_for_function("chat.length===3", timeout=5000)
        assert a.evaluate("net.connect().ok")
        b.wait_for_function("net.status().count===2", timeout=6000)
        assert a.evaluate("chat.length") == 2
        assert a.evaluate("net.say('回来了！').ok")
        b.wait_for_function("chat.length===4&&chat[3].text==='回来了！'", timeout=5000)
        assert a.evaluate("chat.length===3&&chat[2].text==='回来了！'")
        assert not a.evaluate("log.some(s=>s.chatError)") and not b.evaluate("log.some(s=>s.chatError)")
        print("PASS  disconnect and rejoin without message history or replay")
        a.close()
        b.wait_for_function("net.status().count===1", timeout=6000)
        b.evaluate("net.disconnect()")
        assert not outside and not errors, (outside, errors)
        browser.close()
        print("PASS  leave, rejoin, close tab and peer removal with zero off-host requests")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--browser", action="store_true", help="Exercise src/network.js with installed Chromium and Playwright")
    parser.add_argument("--roster", action="store_true", help="Check concurrent movement from 16 local players")
    parser.add_argument("--csharp", type=Path, help="Also check a LAN_TEST harness compiled from tools/LanRoom.cs")
    args = parser.parse_args()
    with local_room() as host:
        checks(host)
        if args.roster:
            full_roster(host.url)
        if args.browser:
            browser_test(host.url, host)
    public_origin_checks()
    if args.csharp:
        # A .dll is the non-GUI .NET build, an .exe is the Windows .NET Framework build.
        cmd = ["dotnet"] if args.csharp.suffix == ".dll" else []
        proc = subprocess.Popen([*cmd, str(args.csharp.resolve()), "--browser"], stdin=subprocess.PIPE,
                                stdout=subprocess.PIPE, text=True)
        try:
            url = proc.stdout.readline().strip()
            if args.roster:
                full_roster(url)
            if args.browser:
                browser_test(url)
        finally:
            proc.communicate("\n", timeout=5)
