"""Stream a real letter before its engine, truncate a response and suppress RAF."""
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
        ready = Event()

        class Stream(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def do_GET(self):
                short = self.path == '/cut'
                self.send_response(200)
                self.send_header('Content-Type', 'text/html; charset=UTF-8')
                self.send_header('Content-Length', str(cut if short else len(body)))
                self.end_headers()
                self.wfile.write(body[:cut])
                self.wfile.flush()
                if not short and ready.wait(timeout=45):
                    self.wfile.write(body[cut:])

        server = ThreadingHTTPServer(('127.0.0.1', 0), Stream)
        base = f'http://127.0.0.1:{server.server_port}/'
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        browser = view.launch(driver, 'cpu')
        try:
            page = browser.new_page(viewport={'width': 390, 'height': 844}, has_touch=True)
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(base+'cut')
            assert page.locator('#fatal').is_visible()
            assert '完整加载' in page.locator('#fatalReason').inner_text()
            print('PASS incomplete download offers retry')
            page.goto(base+'?lite=1', wait_until='commit')
            page.locator('#unseal').tap(timeout=15000)
            assert page.locator('#loadingText').text_content() == '文件就绪后会自动拆信'
            assert page.evaluate('!!window.campusRescue')
            page.evaluate('window.requestAnimationFrame=()=>1')
            ready.set()
            page.wait_for_function("window.gameStarted || !document.getElementById('fatal').hidden",
                                   polling=200, timeout=120000)
            assert not errors, errors
            assert page.evaluate('!!window.gameStarted'), page.locator('#fatalReason').inner_text()
            assert page.evaluate("!document.getElementById('document').hidden")
            assert page.evaluate("sessionEval('!!metrics.recovering')")
            print('PASS early tap, deferred frames, lightweight entry and automatic unsealing')
        finally:
            ready.set()
            browser.close()
            server.shutdown()
            server.server_close()
            thread.join(2)


if __name__ == '__main__':
    test()
