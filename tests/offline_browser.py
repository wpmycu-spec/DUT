"""Public-home safety, complete offline start, local progress and rejoining.

python -B tests/offline_browser.py [--output <folder>]
Only a temporary game and database on 127.0.0.1 are used, never a remote host.
The game uses its original service worker, store, menus, room and world.
Rendering is skipped. The offline cold start runs the full modelling pipeline.
"""
from __future__ import annotations

import argparse
from hashlib import sha256
from http.client import HTTPConnection
import gzip
import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory
from unittest.mock import patch

from playwright.sync_api import Error as BrowserError
from network_world import room, server
from session_browser import private_build, sync_playwright, view
import offline
import release


PUBLIC = ["/", offline.MANIFEST, *[f"/campus-{s}.png" for s in (180, 192, 512)]]
CACHE = "dut.lingshui.public-home.1."
FOREIGN = "unrelated-school-notes"


class Probe(room.Handler):
    """Local fixtures simulate a changed release, login form and HTTP errors."""

    def canned(self, content, *, status=200, mime="text/html", stamp=False, location=None):
        self.send_response_only(status)
        self.send_header("Content-Type", mime)
        self.send_header("Cache-Control", "no-cache" if stamp else "no-store")
        if stamp:
            self.server.offline.stamp(self)
        if location:
            self.send_header("Location", location)
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Connection", "close")
        self.end_headers()
        self.close_connection = True
        if self.command == "GET":
            self.wfile.write(content)

    def dispatch(self):
        h = self.server
        snapshot = self.headers.get("X-Campus-Copy") == "1"
        private = not offline.anonymous(self.headers)
        h.history.append((self.command, self.path.split("?")[0], snapshot, private))
        if self.path == "/unrelated.js":
            return self.canned(b"self.addEventListener('fetch', () => {});", mime="text/javascript")
        if h.fault == "deny" and self.path == "/":
            return self.canned(b"<title>Forbidden</title>", status=403)
        if snapshot:
            if self.path == "/" and h.fault == "login":
                return self.canned(b"<title>Sign in</title>", stamp=True)
            if self.path == "/" and h.fault == "error":
                return self.canned(b"<title>Unavailable</title>", status=503)
            if self.path == "/" and h.fault == "redirect":
                return self.canned(b"", status=302, location="/sign-in")
            if self.path == "/campus-512.png" and h.fault == "invalid":
                return self.canned(b"truncated", mime="image/png", stamp=True)
        return super().dispatch()

    do_GET = do_HEAD = do_POST = dispatch


def get(srv, path, headers=None, method="GET"):
    c = HTTPConnection(*srv.server_address, timeout=20)
    try:
        c.request(method, path, headers=headers or {})
        r = c.getresponse()
        return r.status, r.headers, r.read()
    finally:
        c.close()


def service_contract(page):
    # No path-level fallback to another install if optional files are absent.
    for module in (room, offline):
        with patch.object(module, "__file__", str(page.parent / "without-assets.py")):
            with server(page) as bare:
                assert not bare.offline and get(bare, "/")[0] == 200
                assert get(bare, offline.WORKER)[0] == 404
    with server(page, public_world=False) as keyed:
        assert not keyed.offline
        assert b'<meta name="campus-offline"' not in keyed.page
        for path in PUBLIC[1:] + [offline.WORKER]:
            assert get(keyed, path)[0] == 403
            assert get(keyed, path + "?key=" + keyed.key)[0] == 404
    with server(page, public_origin="https://campus.example.org") as host:
        proxy = {"Host": host.host, "X-Forwarded-Proto": "https"}
        assert host.offline
        for path in PUBLIC + [offline.WORKER]:
            assert get(host, path)[0] == 403
            code, h, data = get(host, path, proxy)
            assert code == 200 and data and "X-Campus-Offline" not in h
            assert "Access-Control-Allow-Origin" not in h
            assert h.get("Cross-Origin-Resource-Policy") == "same-origin"
            if path == offline.WORKER:
                assert h.get("Cache-Control") == "no-store" and "javascript" in h["Content-Type"]
                continue
            if path == offline.MANIFEST:
                manifest = json.loads(data)
                assert manifest["start_url"] == manifest["scope"] == manifest["id"] == "/"
                assert manifest["display"] == "standalone" and manifest["orientation"] == "landscape"
                assert manifest["short_name"] == "云游大工"
                assert {i["src"] for i in manifest["icons"]} == set(PUBLIC[-2:])
            elif path.endswith(".png"):
                assert data.startswith(b"\x89PNG\r\n\x1a\n")
                size = int(path.removeprefix("/campus-").removesuffix(".png"))
                assert int.from_bytes(data[16:20], "big") == int.from_bytes(data[20:24], "big") == size
            copy = {**proxy, "X-Campus-Copy": "1"}
            code, h, data = get(host, path, copy, "HEAD")
            assert code == 200 and not data and h.get("X-Campus-Offline") == host.offline.version
            for key in ["Cookie", "Authorization", room.ACCOUNT, room.SESSION, room.CANDIDATE, room.SYNC]:
                _, h, _ = get(host, path, {**copy, key: "synthetic"}, "HEAD")
                assert "X-Campus-Offline" not in h
            for suffix in ["?key=123456", "?id=student_001", "?preview=true"]:
                assert get(host, path+suffix, proxy)[0] == 404
        assert get(host, "/assets/offline/worker.js", proxy)[0] == 404
        assert get(host, "/offline.py", proxy)[0] == 404
    print("PASS keyed room, proxy gate, strict paths, credentials and icon sizes", flush=True)


def roll_release(h):
    # Swap only the immutable, public bytes between requests on this origin.
    page = re.sub(rb'<meta name="campus-offline" content="[^"]+">', b"", h.page, count=1)
    page = page.replace(b"<title>", b"<title>v2 / ", 1)
    h.page, h.offline = offline.load(page, h.origin)
    h.compressed = gzip.compress(h.page, mtime=0)
    h.tags = tuple('"'+sha256(data).hexdigest()+'"' for data in (h.page, h.compressed))


def js(p, code):
    return p.evaluate("code => sessionEval(code)", code)


def snapshot(p, host, other=FOREIGN):
    entries = p.evaluate("""async () => {
      const names=await caches.keys(),out={};
      for(const name of names){
        const c=await caches.open(name),items=out[name]={};
        for(const key of await c.keys()){
          const r=await c.match(key),data=await r.arrayBuffer();
          const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),
            n=>n.toString(16).padStart(2,'0')).join('');
          items[key.url]=[key.method,[...key.headers],r.status,r.headers.get('X-Campus-Offline'),sha]
        }
      } return out;
    }""")
    if other:
        assert entries.pop(other)[host.origin+"/unrelated"][4] == sha256(b"untouched").hexdigest()
    assert list(entries) == [CACHE+host.offline.version], entries.keys()
    copies = next(iter(entries.values()))
    assert set(copies) == {host.origin+path for path in PUBLIC}
    for path in PUBLIC:
        body = host.page if path == "/" else host.offline.resources[path][1]
        assert copies[host.origin+path] == ["GET", [], 200, host.offline.version, sha256(body).hexdigest()], path
    return entries


def draw_settings(p, output=None, name="settings"):
    if not p.locator("#beforeTrip").is_visible():
        p.locator("#launchKey").tap()
    p.wait_for_function("""()=>{let a=document.querySelector('[data-campus-copy]');
       return a&&!a.textContent.includes('正在检查')&&!a.querySelector('button:disabled')}""", timeout=45000)
    p.locator("[data-campus-copy]").scroll_into_view_if_needed()
    for width, height in [(568, 320), (690, 345), (822, 390)]:
        p.set_viewport_size({"width": width, "height": height})
        assert p.evaluate("""()=>['#beforeTrip','#beforeTrip section','[data-campus-copy]'].every(s=>{
          const q=document.querySelector(s);return q.scrollWidth<=q.clientWidth+1})"""), (width, height)
    if output:
        p.locator("[data-campus-copy]").scroll_into_view_if_needed()
        p.screenshot(path=output/(name+".jpg"), quality=90, animations="disabled")


def save(p, success):
    p.locator("[data-act=offlineSave]").tap()
    if success:
        p.wait_for_selector("[data-act=offlineRemove]:enabled", timeout=90000, state="attached")
        p.wait_for_function("!document.querySelector('[data-act=offlineSave]')", timeout=45000)
    else:
        p.wait_for_selector("[data-act=offlineSave]:enabled", timeout=45000, state="attached")
        assert "已保存。" not in p.locator("[data-campus-copy]").inner_text()


def expect_offline_error(c, url):
    probe = c.new_page()
    try:
        try:
            result = probe.goto(url, timeout=25000)
        except BrowserError as e:
            assert "ERR_" in str(e), e
        else:
            assert not result or not result.ok, (url, result.status)
        assert not probe.locator("#parcel").count(), url
    finally:
        probe.close()


def unrelated(b, host):
    # Another app's already active root registration must survive both commands.
    c = b.new_context(has_touch=True)
    try:
        p = c.new_page()
        p.goto(host.url)
        draw_settings(p)
        p.evaluate("""async()=>{await navigator.serviceWorker.register('/unrelated.js',{scope:'/'});
          await navigator.serviceWorker.ready}""")
        p.locator("[data-act=offlineSave]").tap()
        p.wait_for_function("document.querySelector('[data-campus-copy]').textContent.includes('其他离线服务')")
        js(p, "offlineAction('offlineRemove')")
        assert p.evaluate("""async()=>(await navigator.serviceWorker.getRegistrations()).map(r=>r.active.scriptURL)
          """) == [host.origin+"/unrelated.js"]
        assert not p.evaluate("caches.keys()")
    finally:
        c.close()
    print("PASS unrelated registration preserved", flush=True)


def static_site(b, file, host):
    # A subdirectory site must never request the root page, another app's
    # assets, the real-time API, or the root-scoped offline worker.
    prefix = "/college/"
    base = host.origin + prefix
    files = release.website(file.read_bytes())
    p = b.new_page(has_touch=True, viewport={"width": 740, "height": 360})
    wrong = []

    # Send the full game over loopback. Fulfilling a 50 MB page over the
    # browser automation pipe re-encodes it and can time out before load.
    class Static(Probe):
        def dispatch(self):
            name = self.path.removeprefix(prefix) or "index.html"
            if not self.path.startswith(prefix) or name not in files:
                wrong.append(self.path)
                return self.canned(b"", status=404)
            mime = "image/png" if name.endswith(".png") else ("text/html;charset=utf-8"
                    if name.endswith(".html") else "application/manifest+json")
            return self.canned(files[name], mime=mime)

        do_GET = do_HEAD = do_POST = dispatch

    host.RequestHandlerClass = Static

    def local(r):
        url = r.request.url
        if url.startswith((base, "data:", "blob:")):
            return r.continue_()
        wrong.append(url)
        return r.abort()

    try:
        p.route("**/*", local)
        p.goto(base)
        p.wait_for_selector("#installHint")
        assert p.evaluate("document.querySelector('link[rel=manifest]').href") == base + offline.MANIFEST[1:]
        assert p.evaluate("document.querySelector('link[rel=apple-touch-icon]').href") == base + "campus-180.png"
        assert not js(p, "net.worldAvailable()||net.invite()||offlineMarkup()")
        assert p.evaluate("""async()=>!(await navigator.serviceWorker.getRegistrations()).length
            &&!(await caches.keys()).length""")
        assert not wrong, wrong
        print("PASS static website relative install scope", flush=True)
    finally:
        p.close()


def install_flow(b, h, output, errors):
    for platform in ["Android", "iPhone", "standalone"]:
        iphone = platform == "iPhone"
        ua = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile Safari/604.1"
        c = b.new_context(has_touch=True, is_mobile=True, viewport={"width": 844, "height": 390},
                          **({"user_agent": ua} if iphone else {}))
        try:
            p = c.new_page()
            p.on("pageerror", lambda e: errors.append(e))
            p.add_init_script("""addEventListener("load",()=>{
              window.installAtLoad = !!document.querySelector('link[rel=manifest]')
            })""")
            if platform == "standalone":
                p.add_init_script("Object.defineProperty(navigator,'standalone',{value:true})")
            p.goto(h.url)
            assert p.evaluate("window.installAtLoad"), "The install navigation can miss a late manifest"
            hint = p.locator("#installHint")
            button = hint.locator("[data-act=offlineInstall]")
            if platform == "standalone":
                assert not hint.is_visible() and not js(p, "campusCopy.canInstall")
                continue
            assert hint.is_visible() and hint.evaluate("h=>h.classList.contains('expanded')")
            if output:
                p.screenshot(path=output/"home.png", animations="disabled")
            hint.locator("[data-act=offlineDismiss]").tap()
            assert button.is_visible() and not hint.locator("small").is_visible()
            p.reload()
            button.wait_for()
            assert not hint.locator("small").is_visible()
            if iphone:
                button.tap()
                guide = p.locator("#installGuide")
                assert all(t in guide.inner_text() for t in ("Safari", "分享", "添加到主屏幕", "作为网页 App"))
                p.wait_for_function("document.querySelector('#installGuide img').naturalWidth===180")
                if output:
                    p.screenshot(path=output/"ios.png", animations="disabled")
                guide.locator("button").tap()
                assert not guide.is_visible()
            else:
                # Exercise the cancellable, single-use install contract.
                for n, choice in enumerate(("dismissed", "accepted"), 1):
                    assert p.evaluate("""choice=>{
                      const event=new Event('beforeinstallprompt',{cancelable:true});
                      event.prompt=()=>{window.calls=(window.calls||0)+1};
                      event.userChoice=Promise.resolve({outcome:choice});
                      return !window.dispatchEvent(event)
                    }""", choice)
                    button.tap()
                    assert p.evaluate("window.calls") == n
                    assert not p.locator("#installGuide").is_visible()
                    assert button.is_visible() == (choice == "dismissed")
                p.evaluate("window.dispatchEvent(new Event('appinstalled'))")
                assert not js(p, "campusCopy.canInstall")
            assert p.evaluate("""async()=>!(await navigator.serviceWorker.getRegistrations()).length
                &&!(await caches.keys()).length""")
        finally:
            c.close()
    print("PASS phone install button, iPhone guide, cancelled/accepted prompt and standalone", flush=True)


def verify(p, c, h, output, errors):
    url = h.url
    h.history.clear()
    c.add_cookies([{"name": "mock", "value": "not-a-credential", "url": url}])
    p.goto(url)
    draw_settings(p, output, "before")
    assert p.evaluate("""async()=>document.querySelector('link[rel=manifest]').getAttribute('href')==='/campus-offline.webmanifest'&&
       !(await navigator.serviceWorker.getRegistrations()).length&&!(await caches.keys()).length""")
    assert not any(path == offline.WORKER or stamp for _, path, stamp, _ in h.history)
    assert h.history[0] == ("GET", "/", False, True)
    p.evaluate("""async()=>{const other=await caches.open('unrelated-school-notes');
       await other.put('/unrelated',new Response('untouched'))}""")
    js(p, """Object.assign(profile,{enrolled:true,arrived:true,audio:false,name:'凌水校园猫',
         kp:37,quality:0,still:true});saveProgress()""")
    for fault in ["login", "error", "redirect", "invalid"]:
        h.fault = fault
        save(p, False)
        assert p.evaluate("caches.keys()") == [FOREIGN]
        assert p.evaluate("navigator.serviceWorker.getRegistrations().then(r=>r.length)") == 0
    assert not any(path == "/sign-in" for _, path, _, _ in h.history)
    h.fault = ""
    h.history.clear()
    save(p, True)
    assert sorted((m,path) for m,path,stamp,_ in h.history if stamp) == sorted(("GET",x) for x in PUBLIC)
    assert not any(stamp and private for _, _, stamp, private in h.history)
    assert p.locator("link[rel=manifest]").count() == 1
    assert p.locator("link[rel=apple-touch-icon]").get_attribute("href") == "/campus-180.png"
    p.wait_for_function("document.querySelector('[data-campus-copy] img')?.naturalWidth===180")
    snapshot(p, h)
    draw_settings(p, output, "saved")
    install = p.locator("[data-campus-copy] [data-act=offlineInstall]")
    install.tap()
    assert "安装应用" in p.locator("#installGuide").inner_text()
    p.locator("#installGuide button").tap()
    assert p.locator("#beforeTrip").is_visible()
    print("PASS explicit anonymous copy, five byte-identical resources, failure rollback, phone layouts", flush=True)

    c.clear_cookies()
    p.close()
    p = c.new_page()
    p.on("pageerror", lambda e: errors.append(e))
    # A returning player can install even after saving an offline copy.
    # Wait for the worker to confirm that this navigation reached the host.
    p.add_init_script("""addEventListener("load",()=>{
      window.installAtLoad=!!document.querySelector('link[rel=manifest]')
    })""")
    assert p.goto(url).from_service_worker and p.evaluate("window.installAtLoad")
    p.locator("#installHint [data-act=offlineInstall]").wait_for()
    assert js(p, "campusCopy.canInstall") and not h.peers
    p.add_init_script("window.testOfflineWorld=true")
    c.set_offline(True)
    res = p.goto(url)
    assert res.ok and res.from_service_worker
    p.wait_for_function("window.gameStarted||!document.getElementById('fatal').hidden", timeout=240000)
    assert p.locator("#fatal").is_hidden(), p.locator("#fatalReason").inner_text()
    assert p.locator("#installHint").is_hidden() and not js(p, "campusCopy.canInstall")
    assert js(p, "joinCampus&&!net.status().online&&profile.kp===37&&profile.name==='凌水校园猫'&&profile.arrived")
    p.locator("#fastStart").tap()
    # Offline entry also waits for the browser's fullscreen transition.
    p.wait_for_function("""sessionEval("activeScene==='walk'&&!metrics.turnPhone")""")
    assert p.evaluate("campusScreen.handheld && campusScreen.full")
    assert js(p, "net.status().waiting&&!net.status().online&&passable(walker.x,walker.z,.3)")
    assert not h.peers
    js(p, "profile.kp+=4;saveProgress();dispatch('settings');dispatch('settingsTab','save')")
    p.locator("#page [data-campus-copy]").scroll_into_view_if_needed()
    p.wait_for_function("document.querySelector('#page [data-campus-copy] img')?.naturalWidth===180")
    assert "正在离线游玩" in p.locator("#page [data-campus-copy]").inner_text()
    if output:
        p.screenshot(path=output/"walk.jpg", quality=90, animations="disabled")
    assert p.evaluate("""async()=>{for(const path of ['/', '/api', '/chat?id=student_01',
       '/events?id=student_01','/act?id=student_01','/sync?id=student_01','/campus-180.png']){
      try{await fetch(path,{cache:'no-store'});return false}catch(e){}
      }return true}""")
    for path in ["/?key=123456", "/?id=student_01", "/api", "/campus-offline.webmanifest"]:
        expect_offline_error(c, h.origin+path)
    c.set_offline(False)
    p.wait_for_function("sessionEval('net.status().online&&net.social().enabled')", timeout=45000)
    assert len(h.peers) == 1 and js(p, "profile.kp===41&&panelKey==='settings'")
    js(p, "dispatch('disconnect');saveProgress()")
    c.set_offline(True)
    c.set_offline(False)
    p.wait_for_function("navigator.onLine&&sessionEval('!joinCampus&&net.status().state===\"offline\"')")
    snapshot(p, h)
    p.close()
    print("PASS disconnected cold start, original save, no API fallback, automatic rejoin, manual opt-out", flush=True)

    p = c.new_page()
    p.on("pageerror", lambda e: errors.append(e))
    h.fault = "deny"
    denied = p.goto(url)
    assert denied.status == 403 and p.title() == "Forbidden"
    h.fault = ""
    first = h.offline.version
    roll_release(h)
    res = p.goto(url)
    assert res.ok and p.title().startswith("v2 / ") and js(p, "profile.kp===41")
    draw_settings(p, output, "update")
    assert p.locator("[data-act=offlineSave]").inner_text().strip() == "更新离线校园"
    assert set(p.evaluate("caches.keys()")) == {FOREIGN, CACHE+first}
    h.fault = "invalid"
    save(p, False)
    assert set(p.evaluate("caches.keys()")) == {FOREIGN, CACHE+first}
    h.fault = ""
    save(p, True)
    snapshot(p, h)
    p.close()
    print("PASS network-first response, HTTP 403, explicit update and old-version cleanup", flush=True)


def run(output):
    with TemporaryDirectory(prefix="dut offline ") as name, sync_playwright() as pw:
        folder = Path(name)
        page = folder/room.PAGE
        private_build(page, False)
        raw = page.read_text(encoding="utf-8")
        # Finish the startup handshake before bypassing the 3D build.
        hook = "if(earlyAction)dispatch(earlyAction);"
        assert raw.count(hook) == 1
        # Speed up repeated initial-menu checks, but exercise the whole world
        # after cutting connectivity. The delivered worker is unmodified.
        page.write_text(raw.replace(hook, hook+"if(!window.testOfflineWorld)return;", 1), encoding="utf-8")
        service_contract(page)
        errors = []
        b = view.launch(pw, "cpu")
        try:
            c = b.new_context(has_touch=True, viewport={"width": 822, "height": 390})
            c.set_default_timeout(45000)
            local = c.new_page()
            # Reuse the project's static, loopback-only file preview. Managed
            # test browsers can disable file: navigation. No world markers.
            static, address = view.local_preview(page)
            try:
                local.goto(address)
                local.locator("#launchKey").tap()
                assert local.locator("#beforeTrip").is_visible() and not local.locator("[data-campus-copy]").count()
                assert "未配置" in local.locator("#tripWorld").inner_text()
                assert js(local, "!joinCampus&&!net.worldAvailable()&&!net.invite()")
                assert not local.locator("link[rel=manifest]").count()
                assert not local.evaluate("navigator.serviceWorker.getRegistrations().then(r=>r.length)")
            finally:
                static.shutdown()
                static.server_close()
            with server(page, public_world=False) as invitation:
                local.goto(invitation.url)
                local.locator("#launchKey").tap()
                assert local.locator("#beforeTrip").is_visible() and not local.locator("[data-campus-copy]").count()
                assert "私有邀请" in local.locator("#tripWorld").inner_text()
                assert js(local, "!joinCampus&&!net.worldAvailable()&&!!net.invite()") and not invitation.peers
                assert not local.locator("link[rel=manifest]").count()
                assert not local.evaluate("navigator.serviceWorker.getRegistrations().then(r=>r.length)")
            local.close()
            with server(page) as website:
                static_site(b, page, website)
            # Use the gateway's actual insertion point inside the game scope.
            # A public-world page with the private feed must not offer a copy,
            # even if the server has added the normal offline metadata.
            gateway_page = folder/'gateway.html'
            feed = (Path(__file__).resolve().parents[1]/'deploy/world-feed.js').read_text(encoding='utf-8')
            marker = 'function createCampusNetwork('
            html = page.read_text(encoding='utf-8')
            assert html.count(marker)==1
            gateway_page.write_text(html.replace(marker,feed+'\n'+marker),encoding='utf-8')
            with server(gateway_page) as private_host:
                gated = c.new_page()
                gated.goto(private_host.origin+'/')
                assert js(gated, "typeof openCampusFeed==='function' && net.worldAvailable()")
                gated.locator('#launchKey').tap()
                assert '需要联网打开' in gated.locator('[data-campus-copy]').inner_text()
                assert not gated.locator('[data-campus-copy] button').count()
                assert not gated.locator("link[rel=manifest]").count()
                assert not gated.evaluate('navigator.serviceWorker.getRegistrations().then(r=>r.length)')
                assert not gated.evaluate('caches.keys().then(k=>k.length)')
                gated.close()
            with server(page) as host:
                host.history, host.fault = [], ""
                host.RequestHandlerClass = Probe
                install_flow(b, host, output, errors)
                unrelated(b, host)
                p = c.new_page()
                p.on("pageerror", lambda e: errors.append(e))
                verify(p, c, host, output, errors)
                url = host.url
            # A complete server shutdown, while the device itself is online.
            p = c.new_page()
            p.on("pageerror", lambda e: errors.append(e))
            r = p.goto(url)
            assert r.from_service_worker and p.title().startswith("v2 / ")
            draw_settings(p)
            assert js(p, "joinCampus&&!net.status().online&&profile.kp===41")
            assert p.locator("#installHint").is_hidden() and not js(p, "campusCopy.canInstall")
            prev = p.evaluate("JSON.stringify(localStorage)")
            p.locator("[data-act=offlineRemove]").tap()
            p.wait_for_function("document.querySelector('[data-campus-copy]').textContent.includes('已移除')")
            assert p.evaluate("caches.keys()") == [FOREIGN]
            assert p.evaluate("navigator.serviceWorker.getRegistrations().then(r=>r.length)") == 0
            assert p.evaluate("JSON.stringify(localStorage)") == prev
            p.close()
            c.set_offline(True)
            expect_offline_error(c, url)
            assert not errors, errors
            print("PASS stopped host, manual removal, original progress + unrelated cache retained", flush=True)
        finally:
            b.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    if args.output:
        args.output.mkdir(exist_ok=True, parents=True)
    run(args.output)
