"""Stream the letter, engine and media separately, including truncated replies."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Event, Thread

from session_browser import private_build, sync_playwright, view


def test():
    with TemporaryDirectory() as tmp, sync_playwright() as driver:
        file = Path(tmp)/'stream.html'
        private_build(file, False)
        body = file.read_bytes()
        cut = body.index(b'<script type="application/json" id="campus-data">')
        media = body.index(b'<script type="text/plain" id="media-view-')
        tail = body.rindex(b'data:audio/mpeg;base64,') + 512
        assert cut < media < tail < len(body)
        assert body.index(b'startCampus().catch') < media
        ready = Event()
        download = Event()

        class Stream(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def do_GET(self):
                size = {'/cut': cut, '/cut-media': tail}.get(self.path, len(body))
                self.send_response(200)
                self.send_header('Content-Type', 'text/html; charset=UTF-8')
                self.send_header('Content-Length', str(size))
                self.end_headers()
                if size < len(body):
                    self.wfile.write(body[:size])
                    return
                self.wfile.write(body[:cut])
                self.wfile.flush()
                if ready.wait(timeout=45):
                    self.wfile.write(body[cut:media])
                    self.wfile.flush()
                    if download.wait(timeout=120):
                        self.wfile.write(body[media:])

        server = ThreadingHTTPServer(('127.0.0.1', 0), Stream)
        base = f'http://127.0.0.1:{server.server_port}/'
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        browser = view.launch(driver, 'cpu')
        try:
            page = browser.new_page(viewport={'width': 844, 'height': 390}, has_touch=True)
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(base+'cut#room')
            assert page.locator('#fatal').is_visible()
            assert '完整加载' in page.locator('#fatalReason').inner_text()
            # Recovery may not add query parameters. Real hosts reject an
            # altered invitation, even if it points to the same room.
            for blocked in (False, True):
                page.evaluate('''blocked=>{
                    document.querySelector('#view').dispatchEvent(new Event('webglcontextlost',{cancelable:true}));
                    if(blocked)Object.defineProperty(window,'sessionStorage',{get(){throw Error('storage denied')}})
                }''', blocked)
                with page.expect_event('load'):
                    page.locator('#backToGate').tap()
                assert page.url == base+'cut#room'
                assert page.evaluate('window.campusGate && !window.campusRescue')
                assert page.locator('#roamLabel').text_content() == '西南门入校'
                assert page.locator('#enterGate').is_hidden() and page.locator('#lakeStart').is_visible()
                # The incomplete-file alert covers the menu on this fixture.
                page.locator('#fastStart').dispatch_event('click')
                assert page.locator('#loadingText').text_content() == '文件就绪后会从西南门入校'
                page.reload()
                assert not page.evaluate('window.campusGate')
                assert page.locator('#roamLabel').text_content() == '去凌水湖逛逛'
            print('PASS one-use gate recovery preserves path and fragment with and without storage')
            page.goto(base+'cut-media', timeout=60000)
            assert page.locator('#fatal').is_visible()
            assert '完整加载' in page.locator('#fatalReason').inner_text()
            assert not page.evaluate('!!window.gameStarted')
            print('PASS incomplete engine or final sound offers retry')
            page.goto(base+'?lite=1', wait_until='commit')
            for button, label in (('#fastStart', '文件就绪后会前往凌水湖'),
                                  ('#enterGate', '文件就绪后会从西南门入校')):
                page.locator(button).tap(timeout=15000)
                assert page.locator('#loadingText').text_content() == label
            page.locator('#unseal').tap(timeout=15000)
            assert page.locator('#loadingText').text_content() == '文件就绪后会自动拆信'
            assert page.evaluate('!!window.campusRescue')
            page.evaluate('window.requestAnimationFrame=()=>1')
            ready.set()
            page.wait_for_function("""!!window.sessionEval && !document.getElementById('document').hidden &&
                parseFloat(document.getElementById('loadingNum').textContent)>2""",
                polling=200, timeout=60000)
            assert page.evaluate("""document.readyState==='loading'&&!window.gameStarted&&
                sessionEval('!!CAMPUS_VOICE.letter && !CAMPUS_VOICE.walk && !WINTER_VIEWS[1].image')""")
            print('PASS unsealed and assembling with',len(body)-media,'bytes still on hold')
            download.set()
            page.wait_for_function("window.gameStarted || !document.getElementById('fatal').hidden",
                                   polling=200, timeout=120000)
            assert not errors, errors
            assert page.evaluate('!!window.gameStarted'), page.locator('#fatalReason').inner_text()
            assert page.evaluate("!document.getElementById('document').hidden")
            assert page.evaluate("sessionEval('!!metrics.recovering')")
            assert page.evaluate("""sessionEval('Object.values(CAMPUS_VOICE).every(Boolean) && WINTER_VIEWS.slice(1).every(v=>v.image)')""")
            assert page.evaluate("""sessionEval('SCENIC_VIEWS.every(v=>v.image.startsWith("data:image/webp;base64,"))')""")
            assert not page.locator('script[id^="media-"]').count()
            print('PASS early tap, deferred frames, lightweight entry and automatic unsealing')
        finally:
            ready.set()
            download.set()
            browser.close()
            server.shutdown()
            server.server_close()
            thread.join(2)


if __name__ == '__main__':
    test()
