"""Local-only HTTPS reverse proxy acceptance test. No listener leaves loopback.

Run python -B tests/network_https.py after installing OpenSSL, Chromium and Playwright.
The temporary certificate is never trusted by the system or a persistent browser.
"""
from http.client import HTTPConnection
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import select
import shutil
import ssl
import subprocess
import tempfile
import threading

from network import browser_test, local_room


class Relay(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    timeout = 10

    def log_message(self, fmt, *args):
        pass

    def relay(self):
        upstream = HTTPConnection(*self.server.backend, timeout=10)
        self.close_connection = True
        try:
            headers = {k: v for k, v in self.headers.items() if k.lower() not in
                       ("x-forwarded-proto", "connection", "proxy-connection")}
            headers.update({"X-Forwarded-Proto": "https", "Connection": "close"})
            size = int(self.headers.get("Content-Length", "0"))
            assert 0 <= size <= (8192 if self.path.startswith("/act?") else 2048)
            upstream.request(self.command, self.path, self.rfile.read(size) if size else None, headers)
            response = upstream.getresponse()
            self.send_response_only(response.status)
            for key, value in response.getheaders():
                if key.lower() != "connection":
                    self.send_header(key, value)
            self.send_header("Connection", "close")
            self.end_headers()
            while True:
                chunk = response.read1(8192)
                if not chunk:
                    break
                # A closed downstream tab must also close the upstream stream.
                # A TLS write can otherwise appear to succeed until the next ping.
                if select.select([self.connection], [], [], 0)[0] and not self.connection.recv(1):
                    break
                self.wfile.write(chunk)
            response.close()
        except (ConnectionError, ssl.SSLError):
            pass  # Closing the test tab can abort an open event stream.
        finally:
            upstream.close()

    do_GET = do_POST = relay


def main():
    openssl = shutil.which("openssl")
    if not openssl:
        raise RuntimeError("OpenSSL is needed only for this temporary test endpoint")
    with tempfile.TemporaryDirectory(prefix="room-tls-") as folder:
        key, cert = (Path(folder) / name for name in ("key.pem", "cert.pem"))
        subprocess.run([openssl, "req", "-x509", "-newkey", "rsa:2048", "-sha256", "-nodes",
                        "-keyout", str(key), "-out", str(cert), "-days", "1", "-subj", "/CN=room.localhost"],
                       check=True, capture_output=True)
        context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        context.load_cert_chain(cert, key)
        with ThreadingHTTPServer(("127.0.0.1", 0), Relay) as proxy:
            proxy.socket = context.wrap_socket(proxy.socket, server_side=True)
            with local_room("https://room.localhost:%d" % proxy.server_port) as backend:
                proxy.backend = backend.server_address
                worker = threading.Thread(target=proxy.serve_forever, daemon=True)
                worker.start()
                try:
                    browser_test(backend.url, backend, tls_fixture=True)
                finally:
                    proxy.shutdown()
                    worker.join(3)
        print("PASS  temporary loopback TLS proxy, same-origin SSE, presence, chat and departure")


if __name__ == "__main__":
    main()
