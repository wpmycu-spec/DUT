"""Serve only a prebuilt, single-page game for a private development preview."""
import argparse
import gzip
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from email.utils import formatdate
from functools import lru_cache

@lru_cache(maxsize=2)
def read_page(path, stamp):
    raw=path.read_bytes()
    return raw, gzip.compress(raw, compresslevel=6, mtime=0)

class Game(BaseHTTPRequestHandler):
    def do_HEAD(self):
        self.do_GET(False)
    def do_GET(self, body=True):
        if urlsplit(self.path).path not in ('/', '/index.html'):
            self.send_error(404)
            return
        try:
            when=page.stat().st_mtime_ns
            tag='"%x"' % when
            if self.headers.get('If-None-Match')==tag:
                self.send_response(304)
                self.send_header('ETag',tag)
                self.end_headers()
                return
            raw,zipped=read_page(page,when)
        except OSError:
            self.send_error(503)
            return
        use_zip='gzip' in self.headers.get('Accept-Encoding','')
        self.send_response(200)
        self.send_header('Content-Type','text/html; charset=utf-8')
        self.send_header('Cache-Control','private, no-cache')
        self.send_header('ETag',tag)
        self.send_header('Last-Modified',formatdate(when/1e9,usegmt=True))
        self.send_header('Vary','Accept-Encoding')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('X-Content-Type-Options','nosniff')
        if use_zip:self.send_header('Content-Encoding','gzip')
        data=zipped if use_zip else raw
        self.send_header('Content-Length',str(len(data)))
        self.end_headers()
        if body:self.wfile.write(data)
    def log_message(self,*args):
        pass

if __name__=='__main__':
    arg=argparse.ArgumentParser()
    arg.add_argument('--host',default='127.0.0.1')
    arg.add_argument('--port',type=int,default=3000)
    arg.add_argument('html',nargs='?',default='云游大工/云游大工.html')
    opt=arg.parse_args()
    page=Path(opt.html).resolve(strict=True)
    ThreadingHTTPServer((opt.host,opt.port),Game).serve_forever()
