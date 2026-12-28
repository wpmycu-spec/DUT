"""Single-world HD10 launcher for a loopback HTTPS tunnel. No public listener.

Run alongside the packaged room.py, with an HTTPS origin supplied at runtime.
The server uses one private link for everyone. Do not publish its link file.
"""
import argparse
import asyncio
import json
import os
from pathlib import Path
import re
import secrets
import tempfile
import threading

from aiohttp import web, ClientSession, ClientTimeout, ClientError
import room

ROOT = Path(__file__).resolve().parent
COOKIE = '__Host-dut-visit'
APP_FILES = frozenset(('/campus-offline.webmanifest','/campus-180.png','/campus-192.png','/campus-512.png'))
FIELDS = {'X-Campus-Session', 'X-Campus-Account', 'X-Campus-Patches',
          'X-Campus-Sync', 'X-Campus-Packed'}
PID = re.compile(r'id=[a-zA-Z0-9_-]{8,32}')


def patch(page, link):
    if page.is_symlink() or not page.is_file() or not 0 < page.stat().st_size <= 96 * 1024**2:
        raise ValueError('Invalid production page')
    text = page.read_text(encoding='utf-8')
    if (not re.search(r'<title>[^<]*\bHD 10(?:\.\d+)*(?![\w.])[^<]*</title>', text[:1024])
        or 'window.sessionEval' in text
        or 'startCampus().catch' not in text or not text.rstrip().endswith('</html>')):
        raise ValueError('Require production HD 10.x')
    script = (ROOT / 'world-feed.js').read_text(encoding='utf-8')
    changes = [
        ('function createCampusNetwork(', script + '\nfunction createCampusNetwork('),
        ("fetch('/events'+s.tail,{...fetchOpts,headers,signal:stream.signal})",
         'openCampusFeed(s.tail,headers,stream.signal)'),
        ("const fetchOpts={mode:'same-origin',credentials:'omit'",
         "const fetchOpts={mode:'same-origin',credentials:'same-origin'"),
        ('const url=net.invite();', 'const url=' + json.dumps(link) + ';'),
        ('copyString(net.invite())', 'copyString(' + json.dumps(link) + ')'),
        ("text:'在凌水见！',url:net.invite()", "text:'在凌水见！',url:" + json.dumps(link)),
        ('const address=invite();', 'const address=' + json.dumps(link) + ';'),
    ]
    for old, new in changes:
        if text.count(old) != 1:
            raise ValueError('Unexpected HD10 build, inspect ' + old)
        text = text.replace(old, new)
    return text


def world_link(origin, dbdir, temporary=False):
    """Keep a fixed host's exact invitation, including across clean shutdown."""
    pinned, active = dbdir / 'pinned-invite.txt', dbdir / 'link.txt'
    links = set()
    for file in (pinned, active):
        if file.is_symlink():
            raise ValueError('邀请文件不能是符号链接')
        if file.exists():
            if temporary or not file.is_file() or file.stat().st_size > 512:
                raise ValueError('请检查邀请文件，临时隧道应使用独立目录')
            value = file.read_text(encoding='ascii').strip()
            if not re.fullmatch(re.escape(origin) + r'/go/[0-9a-f]{32}', value):
                raise ValueError('固定邀请地址与当前主世界不匹配')
            links.add(value)
    if len(links) > 1:
        raise ValueError('两份邀请不一致，请核实原链接')
    if links:
        return links.pop()
    if not temporary and (dbdir / 'campus.sqlite3').exists():
        raise ValueError('已有世界缺少邀请文件，请恢复原链接')
    return origin + '/go/' + secrets.token_hex(16)


def create_app(origin, dbdir, capacity=20, *, temporary=False):
    origin = room.https_origin(origin)
    host = origin.removeprefix('https://')
    dbdir = Path(dbdir).resolve()
    dbdir.mkdir(mode=0o700, parents=True, exist_ok=True)
    private_link = world_link(origin, dbdir, temporary)
    token = private_link.rsplit('/', 1)[1]
    path = '/go/' + token
    server = client = upstream = None
    source = ROOT / room.PAGE
    revision = None
    reload_lock = asyncio.Lock()
    sockets = set()
    timeout = ClientTimeout(total=14, connect=3)
    stream_timeout = ClientTimeout(total=None, connect=3, sock_read=18)

    def page_version():
        info = source.stat()
        return (info.st_ino, info.st_mtime_ns, info.st_size)

    def load_update():
        version = page_version()
        document = patch(source, private_link).encode('utf-8')
        if page_version() != version:
            raise ValueError('Release changed while loading')
        server.replace_page(document)
        return version

    async def refresh_page():
        nonlocal revision
        # Only a local, atomic file replacement can signal a new version.
        # Keep the world and its sockets running while preparing the new page.
        try:
            if page_version() == revision:
                return
            async with reload_lock:
                version = page_version()
                if version != revision:
                    try:
                        revision = await asyncio.to_thread(load_update)
                    except ValueError:
                        # Don't parse a rejected build again for every visitor.
                        # A new atomic replacement always has a different inode.
                        revision = version
                        raise
        except (OSError, ValueError) as exc:
            print('保留上一版游戏页面', type(exc).__name__, flush=True)

    async def realm(app):
        nonlocal server, client, upstream, revision
        with tempfile.TemporaryDirectory(dir=dbdir) as td:
            page = Path(td) / room.PAGE
            pending, active = Path(td) / 'link', dbdir / 'link.txt'
            revision = page_version()
            page.write_text(patch(source, private_link), encoding='utf-8')
            with room.CampusRoom(page, '127.0.0.1', 0, public_origin=origin,
                                 database=dbdir/'campus.sqlite3', public_world=True,
                                 capacity=capacity, lines=False) as server:
                upstream = 'http://127.0.0.1:%d' % server.server_port
                runner = threading.Thread(target=server.serve_forever, args=(.2,), daemon=True)
                runner.start()
                try:
                    async with ClientSession(auto_decompress=False, timeout=timeout) as client:
                        # Publish only when absent. Never replace a parallel launch's link.
                        if not active.exists():
                            pending.write_text(private_link+'\n',encoding='ascii')
                            pending.chmod(0o600)
                            os.link(pending, active)
                        elif temporary or world_link(origin, dbdir) != private_link:
                            raise ValueError('启动时邀请已改变')
                        yield
                finally:
                    server.shutdown()
                    runner.join(2)
                    if temporary and pending.exists() and active.exists() and pending.samefile(active):
                        active.unlink()

    async def stop(app):
        await asyncio.gather(*(s.close(code=1001) for s in list(sockets)),return_exceptions=True)

    def headers():
        return {'Host':host,'Origin':origin,'X-Forwarded-Proto':'https'}

    async def feed(req):
        if len(sockets)>=2*capacity+6:
            raise web.HTTPServiceUnavailable()
        ws = web.WebSocketResponse(compress=False,heartbeat=8,max_msg_size=2048)
        await ws.prepare(req)
        sockets.add(ws)
        try:
            data = await ws.receive_json(timeout=5)
            if not isinstance(data,dict) or any(
                k not in FIELDS | {'Accept'} or not isinstance(v,str) or
                not re.fullmatch(r'[ -~]{1,80}',v) for k,v in data.items()
            ):
                raise ValueError()
            h = headers()
            h.update({k:v for k,v in data.items() if k in FIELDS})
            h['Accept']='text/event-stream'
            async with client.get(upstream+'/events?'+req.query_string, headers=h,
                                  allow_redirects=False,timeout=stream_timeout) as reply:
                await ws.send_json({'status':reply.status,
                                    'full':reply.headers.get('X-Campus-Error')=='full'})
                if reply.status==200 and reply.content_type=='text/event-stream':
                    async def deliver():
                        async for data in reply.content.iter_any():
                            await asyncio.wait_for(ws.send_bytes(data),8)
                    tasks = {asyncio.create_task(deliver()),asyncio.create_task(ws.receive())}
                    try:
                        await asyncio.wait(tasks,return_when=asyncio.FIRST_COMPLETED)
                    finally:
                        for task in tasks:
                            task.cancel()
                        await asyncio.gather(*tasks,return_exceptions=True)
        except (ClientError,TimeoutError,ValueError,ConnectionError,TypeError):
            pass
        finally:
            sockets.discard(ws)
            await ws.close()
        return ws

    async def gateway(req):
        if (req.headers.getall('Host',[]) != [host]
            or req.headers.getall('X-Forwarded-Proto',[]) != ['https']
            or len(req.raw_path)>200):
            raise web.HTTPForbidden()
        if req.method=='GET' and req.path==path:
            res = web.HTTPSeeOther('/',headers={'Referrer-Policy':'no-referrer','Cache-Control':'no-store'})
            res.set_cookie(COOKIE, token, secure=True, httponly=True, samesite='Lax',path='/')
            raise res
        if req.cookies.get(COOKIE)!=token:
            raise web.HTTPNotFound(text='请让同学在游戏内按 O，选择「邀请同学」复制完整链接，再用浏览器打开。')
        if 'Origin' in req.headers or req.method=='POST' or req.path=='/world-feed':
            if req.headers.getall('Origin',[]) != [origin]:
                raise web.HTTPForbidden()
        h = headers()
        if req.method in ('GET','HEAD') and req.raw_path in ('/','/?lite=1'):
            await refresh_page()
            h['Accept-Encoding']=req.headers.get('Accept-Encoding','identity')
            dest=req.raw_path
        elif req.method in ('GET','HEAD') and req.raw_path in APP_FILES:
            # Serve the fixed artwork and manifest after the same host,
            # cookie and origin checks as the page. Never proxy a worker.
            dest=req.raw_path
        elif PID.fullmatch(req.query_string):
            if req.path=='/world-feed' and req.method=='GET':
                return await feed(req)
            if req.method!='POST' or req.path not in ('/act','/leave','/chat','/sync'):
                raise web.HTTPNotFound()
            dest=req.path+'?'+req.query_string
            for name in FIELDS | {'Content-Type','X-Campus-New-Account'}:
                if len(req.headers.getall(name,[]))>1:
                    raise web.HTTPBadRequest()
                if name in req.headers:
                    h[name]=req.headers[name]
        else:
            raise web.HTTPNotFound()
        body = await req.read() if req.method=='POST' else None
        async with client.request(req.method, upstream+dest, headers=h,
                                  data=body, allow_redirects=False) as result:
            outgoing = {k:v for k,v in result.headers.items()
                         if k.lower() not in ('connection','transfer-encoding','cache-control','etag')}
            outgoing['Cache-Control']='private, no-store'
            if 'Content-Security-Policy' in outgoing:
                outgoing['Content-Security-Policy'] = outgoing['Content-Security-Policy'].replace(
                    "connect-src 'self'", "connect-src 'self' wss://"+host)
            return web.Response(status=result.status,headers=outgoing,body=await result.read())
    app = web.Application(client_max_size=8193)
    app.cleanup_ctx.append(realm)
    app.on_shutdown.append(stop)
    app.router.add_route('*','/{path:.*}',gateway)
    return app


if __name__=='__main__':
    os.umask(0o077)
    parser=argparse.ArgumentParser()
    parser.add_argument('--origin',required=True)
    parser.add_argument('--data',type=Path,required=True)
    parser.add_argument('--port',type=int,default=19490)
    parser.add_argument('--temporary',action='store_true',help='For quick_world.py only')
    args=parser.parse_args()
    web.run_app(create_app(args.origin,args.data,temporary=args.temporary),host='127.0.0.1',port=args.port,
                access_log=None,shutdown_timeout=5)
