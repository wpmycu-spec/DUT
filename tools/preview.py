"""Serve a prebuilt game and optionally its offline archive for a private preview."""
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
        path=urlsplit(self.path).path
        archive=downloads.get(path)
        if archive:
            # Only expose the explicitly selected file. No directory access.
            try:
                data=archive.read_bytes()
            except OSError:
                self.send_error(503)
                return
            self.send_response(200)
            self.send_header('Content-Type','application/zip' if path.endswith('.zip') else 'application/octet-stream')
            self.send_header('Content-Disposition','attachment; filename="%s"' % path[1:])
            self.send_header('Content-Length',str(len(data)))
            self.send_header('Cache-Control','private, no-store')
            self.send_header('X-Content-Type-Options','nosniff')
            self.end_headers()
            if body:self.wfile.write(data)
            return
        page=pages.get(path)
        if not page:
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
    arg.add_argument('--download',type=Path,help='ZIP to offer at /DUT-Winter.zip')
    arg.add_argument('--attachment', action='append', type=Path, default=[], help='Additional named file for download')
    arg.add_argument('--compat',type=Path,help='Optional standalone CPU edition')
    arg.add_argument('--compat-zip',type=Path)
    arg.add_argument('html',nargs='?',default='云游大工/云游大工.html')
    opt=arg.parse_args()
    page=Path(opt.html).resolve(strict=True)
    pages={'/':page,'/index.html':page}
    downloads={}
    if opt.download:downloads['/DUT-Winter.zip']=opt.download.resolve(strict=True)
    if opt.compat:pages['/cpu.html']=opt.compat.resolve(strict=True)
    if opt.compat_zip:downloads['/DUT-CPU-03.zip']=opt.compat_zip.resolve(strict=True)
    for attachment in opt.attachment:
        name=attachment.name
        route='/'+name
        if (not attachment.is_file() or route in pages or route in downloads or
                not name.isascii() or not all(c.isalnum() or c in '-_.' for c in name)):
            arg.error('Use a unique ASCII filename for each attachment')
        downloads[route]=attachment.resolve(strict=True)
    ThreadingHTTPServer((opt.host,opt.port),Game).serve_forever()
