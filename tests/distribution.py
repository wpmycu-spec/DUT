"""Verify the same game on disk, in the ZIP, and through the packaged host.

Python standard library; all writes happen under a disposable, local folder.
"""
from hashlib import sha256
from http.client import HTTPConnection
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit
from zipfile import ZipFile
import gzip
import json
import queue
import re
import shutil
import subprocess
import sys
import threading

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / 'tools'))
import release


def guide_checks(folder):
    quick = (folder / '开始游玩.txt').read_bytes()
    assert quick.startswith(b'\xef\xbb\xbf') and b'\n' not in quick.replace(b'\r\n', b'')
    guides = {'开始游玩': quick.decode('utf-8-sig')}
    for name in ('联机','联机部署','手机与离线'):
        guides[name] = (folder / 'docs' / (name+'.md')).read_text(encoding='utf-8')
    for name, text in guides.items():
        for label in ('主世界','单人漫游','切换为单人'):
            assert label in text, (name, label)
        if name != '手机与离线':
            assert '加入房间' in text and '主世界未配置' in text, name
        if name != '开始游玩':
            assert '/?lite=1' in text, name
        assert not any(x in text for x in ('共享校园','单人离线','加入校园')), name


def served(folder, game):
    guide_checks(folder)
    cmd = [sys.executable, '-B', '-S', '-X', 'utf8', '-u', 'room.py', '--port', '0', '--public-world']
    proc = subprocess.Popen(cmd, cwd=folder, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                            encoding='utf-8', errors='replace')
    q = queue.Queue()
    def drain():
        for line in proc.stdout:
            q.put(line.strip())
        q.put(None)
    thread = threading.Thread(target=drain, daemon=True)
    thread.start()
    try:
        output = []
        for _ in range(25):
            line = q.get(timeout=45)
            assert line is not None, output
            output.append(line)
            if line.startswith('http://127.0.0.1:'):
                address = urlsplit(line)
                break
        else:
            raise AssertionError(output)
        assert address.path == '/' and not address.query
        assert all(name in ''.join(output) for name in ('dorm', 'study', 'bridge', 'events')), output
        assert '默认加入「主世界」' in ''.join(output) and '单人漫游' in ''.join(output), output
        def get(path, headers=None):
            c = HTTPConnection(address.hostname, address.port, timeout=15)
            try:
                c.request('GET', path, headers=headers or {})
                res = c.getresponse()
                return res.status, res.headers, res.read()
            finally:
                c.close()
        code, headers, gz = get('/', {'Accept-Encoding': 'gzip'})
        assert code == 200 and headers.get('Content-Encoding') == 'gzip'
        raw = gzip.decompress(gz)
        assert b'<meta name="campus-world"' not in game
        assert b'<meta name="campus-service" content="2">' in raw
        assert f'<meta name="campus-world" content="{address.geturl()}">'.encode() in raw
        code, lite, data = get('/?lite=1', {'Accept-Encoding': 'gzip'})
        assert code == 200 and data == gz and lite.get('Cache-Control') == 'no-store'
        assert game[-1400:] == raw[-1400:]
        assert game[game.index(b'<script type="application/json"'):] in raw
        etag = headers['ETag']
        assert etag
        code, h, content = get('/', {'Accept-Encoding': 'gzip', 'If-None-Match': etag})
        assert code == 304 and not content
        assert (folder / 'campus.sqlite3').is_file()
        for path in ('/campus.sqlite3','/room.py','/start-world.cmd','/docs/test.md'):
            code, _, _ = get(path)
            assert code in (400, 403, 404), (code,path)
        print('Packaged local world, extensions, 304, isolation and gzip passed',len(gz),'bytes')
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=8)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait()
        thread.join(4)


def test():
    with TemporaryDirectory(prefix='dut release ') as d:
        folder = Path(d)
        p, archive = release.release(folder / 'a')
        p2, archive2 = release.release(folder / 'b')
        game = p.read_bytes()
        assert game == p2.read_bytes() and archive.read_bytes() == archive2.read_bytes()
        checksums = (p.parent / 'SHA256SUMS.txt').read_text(encoding='utf-8')
        web = p.parent / release.WEB
        assert web.read_bytes() == (p2.parent / release.WEB).read_bytes()
        for item in (p, archive, web):
            assert sha256(item.read_bytes()).hexdigest()+'  '+item.name in checksums
        with ZipFile(web) as site:
            assert set(site.namelist()) == {'index.html', 'campus-offline.webmanifest',
                                           'campus-180.png', 'campus-192.png', 'campus-512.png'}
            assert b'name="campus-install" content="static"' in site.read('index.html')
            manifest = json.loads(site.read('campus-offline.webmanifest'))
            assert 'id' not in manifest and manifest['scope'] == manifest['start_url'] == './'
            assert (manifest['display'],manifest['orientation']) == ('standalone','landscape')
            assert {i['src']:i['sizes'] for i in manifest['icons']} == {
                './campus-192.png':'192x192','./campus-512.png':'512x512'}
            for size in (180,192,512):
                icon = site.read(f'campus-{size}.png')
                assert icon[:8] == b'\x89PNG\r\n\x1a\n' and icon[12:16] == b'IHDR'
                assert icon[16:24] == size.to_bytes(4,'big') * 2
        # The title's input handler must be reachable without sending
        # the rest of the album first, even in the single-file build.
        pictures = re.findall(rb'<picture\b.*?</picture>',game.split(b'id="flurries"',1)[0],re.S)
        assert len(pictures) > 1 and b'fetchpriority="high"' in pictures[0]
        assert sum(p.count(b'data:image/') for p in pictures) == 1
        html = game.decode('utf-8')
        dataset = re.search(r'id="campus-data">(.*?)</script>',html,re.S).group(1)
        assert json.loads(dataset) == json.loads((root/'assets/world.json').read_bytes())
        scripts = re.findall(r'<script>(.*?)</script>', html, re.S)
        assert len(scripts)==2
        if shutil.which('node'):
            for js in scripts:
                subprocess.run(['node', '--check', '-'], input=js.encode('utf-8'), check=True)
        with ZipFile(archive) as z:
            extra_paths = {'云游大工/assets/offline/' + n for n in
                           ('worker.js', 'campus-180.png', 'campus-192.png', 'campus-512.png')}
            assert extra_paths <= set(z.namelist())
            for item in z.infolist():
                parts = Path(item.filename).parts
                assert parts[0]=='云游大工' and '..' not in parts
                if item.filename in extra_paths:
                    assert z.read(item) == (root / Path(*parts[1:])).read_bytes()
                else:
                    assert item.filename.endswith(('.html','.md','.txt','.py','.sh','.cmd','/LICENSE'))
                if item.filename.endswith('.sh'):
                    assert item.external_attr >> 16 & 0o111 and b'\r' not in z.read(item)
                if item.filename.endswith('.cmd'):
                    assert b'\n' not in z.read(item).replace(b'\r\n',b'')
                if item.filename.endswith('.py'):
                    compile(z.read(item), item.filename, 'exec')
            z.extractall(folder/'unpack')
        result = folder/'unpack'/'云游大工'
        assert (result/p.name).read_bytes() == game
        served(result, game)
        print('PASS deterministic build, dataset, code, launchers and ZIP')


if __name__=='__main__':
    test()
