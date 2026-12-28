"""Keep an old desktop session alive as a touch phone opens the new release.

Requires two production pages, Linux, aiohttp, Chromium, Playwright and OpenSSL.
Only 127.0.0.1 is used, with temporary data, HTTPS, WebSockets and an ephemeral
invitation. The server and both HTML documents are free of test hooks.
"""
from __future__ import annotations

import argparse
import asyncio
from contextlib import asynccontextmanager
from hashlib import sha256
import json
from pathlib import Path
import shutil
import socket
import ssl
import subprocess
import sys
from tempfile import TemporaryDirectory

from aiohttp import web
from playwright.async_api import async_playwright

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
import view


@web.middleware
async def local_tls(req,handler):
    # The real front proxy terminates HTTPS before setting this header.
    if req.secure:
        headers=req.headers.copy()
        headers['X-Forwarded-Proto']='https'
        req=req.clone(headers=headers)
    return await handler(req)


@asynccontextmanager
async def gateway(folder,args):
    app,data=folder/'app',folder/'db'
    app.mkdir(mode=0o700)
    data.mkdir(mode=0o700)
    for f in ('room.py','social.py','offline.py'):
        shutil.copyfile(args.gateway/'tools'/f,app/f)
    for f in ('one_world.py','world-feed.js'):
        shutil.copyfile(args.gateway/'deploy'/f,app/f)
    shutil.copytree(args.gateway/'assets/offline',app/'assets/offline')
    shutil.copyfile(args.base,app/'云游大工.html')
    key,cert=folder/'key.pem',folder/'cert.pem'
    subprocess.run(['openssl','req','-x509','-newkey','rsa:2048','-sha256','-nodes','-days','1',
                    '-keyout',str(key),'-out',str(cert),'-subj','/CN=dut.localhost',
                    '-addext','subjectAltName=DNS:dut.localhost'],capture_output=True,check=True)
    tls=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    tls.load_cert_chain(cert,key)
    sys.path.insert(0,str(app))
    import one_world
    assert one_world.ROOT==app
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        origin=f'https://dut.localhost:{sock.getsockname()[1]}'
        instance=one_world.create_app(origin,data)
        instance.middlewares.append(local_tls)
        runner=web.AppRunner(instance,access_log=None,shutdown_timeout=4)
        await runner.setup()
        local=web.TCPSite(runner,'127.0.0.1',0)
        secure=web.SockSite(runner,sock,ssl_context=tls)
        await local.start()
        port=runner.addresses[0][1]
        await secure.start()
        link=(data/'link.txt').read_text().strip()
        old=sha256(args.base.read_bytes()).hexdigest()
        new=sha256(args.candidate.read_bytes()).hexdigest()
        assert old!=new
        async def update(action):
            fields=['--from-sha256',old,'--sha256',new]
            if action=='publish':
                fields.insert(0,str(args.candidate))
            else:
                fields=['--from-sha256',new,'--to-sha256',old]
            p=await asyncio.create_subprocess_exec(
                sys.executable,'-B',str(ROOT/'deploy/hot_update.py'),'--app',str(app),'--data',str(data),
                '--port',str(port),'--invite-sha256',sha256(link.encode()).hexdigest(),action,*fields,
                stdout=asyncio.subprocess.PIPE,stderr=asyncio.subprocess.PIPE)
            out,err=await asyncio.wait_for(p.communicate(),100)
            assert not p.returncode,err[:256]
            report=json.loads(out)
            assert report['pinned'] and report['sha256']==(new if action=='publish' else old)
            assert (data/'pinned-invite.txt').read_text().strip()==link
        try:
            yield origin,link,update
        finally:
            await runner.cleanup()


async def run(args):
    with TemporaryDirectory() as tmp:
        async with gateway(Path(tmp),args) as (origin,link,update), async_playwright() as playwright:
            browser=await view.launch(playwright,'soft')
            errors=[]
            sockets=[]
            async def guard(r):
                if r.request.url.startswith((origin+'/','data:','blob:')):
                    await r.continue_()
                else:
                    errors.append('Unexpected external request')
                    await r.abort()
            async def open_player(name,phone):
                p=await browser.new_page(
                    viewport=dict(width=760,height=390) if phone else dict(width=868,height=526),
                    has_touch=phone,is_mobile=phone,reduced_motion='reduce',ignore_https_errors=True)
                p.set_default_timeout(240000)
                p.on('pageerror',lambda e:errors.append(str(e)))
                p.on('websocket',lambda ws:sockets.append(ws))
                await p.route('**/*',guard)
                save=dict(version=2,name=name,enrolled=True,arrived=True,opened=True,
                          major='建筑学',motto='凌水再见',photographs=7,
                          audio=False,quality=0,autoQuality=False,shadows=False,scale=.62,
                          frames=24,reflections=False,showTips=False,still=True)
                if phone:
                    save['extras']={'album':{'framing':{'west':2,'lake':3}}}
                await p.add_init_script(
                    "if (!sessionStorage.getItem('seeded')) {"
                    "localStorage.setItem('dut.lingshui.walk.2',JSON.stringify("+json.dumps(save)+"));"
                    "sessionStorage.setItem('seeded','1');}")
                response=await p.goto(link,wait_until='domcontentloaded')
                assert response.status==200 and response.request.redirected_from and p.url==origin+'/'
                assert 'no-store' in response.headers.get('cache-control','')
                assert await p.evaluate('isSecureContext && !document.cookie.includes("dut-visit")')
                await p.wait_for_function('window.gameStarted||!document.querySelector("#fatal").hidden')
                assert await p.locator('#fatal').is_hidden(),errors
                async def press(sel):
                    button=p.locator(sel).first
                    if phone:
                        await button.tap()
                    else:
                        await button.click()
                assert await p.locator('#joinMode').is_visible()
                if phone:
                    await p.locator('#installHint [data-act=offlineInstall]').wait_for()
                    assert await p.locator('link[rel=manifest]').get_attribute('crossorigin') == 'use-credentials'
                    assert await p.evaluate("""async()=>{
                      const r=await fetch(document.querySelector('link[rel=manifest]').href);
                      const m=await r.json();
                      if(!r.ok||m.start_url!=='/'||JSON.stringify(m).includes('/go/'))return false;
                      for(const icon of m.icons)if(!(await fetch(icon.src)).ok)return false;
                      return (await fetch('/campus-offline-worker.js')).status===404
                    }""")
                    await press('#launchKey')
                    assert '需要联网打开' in await p.locator('#beforeTrip [data-campus-copy]').inner_text()
                    assert not await p.locator('#beforeTrip [data-act=offlineSave]').count()
                    await press('#beforeTrip footer [data-act=closeTrip]')
                await press('#fastStart')
                await p.wait_for_selector('#hud:not([hidden])')
                await p.wait_for_function("JSON.parse(localStorage['dut.lingshui.walk.2']).last != null")
                if phone:
                    await press('#toggleHudHeader')
                    await p.locator('#utilities [data-act=offlineInstall]').wait_for()
                    await press('#toggleHudHeader')
                await press('#utilities [data-act=online]')
                await p.wait_for_selector('#campusSocial',timeout=90000)
                await press('#campusSocial [data-act=inviteRoom]')
                assert await p.locator('#inviteText').input_value()==link
                await press('#page [data-act=online]')
                await p.wait_for_selector('#peopleList')
                assert not await p.evaluate('navigator.serviceWorker.getRegistrations().then(a=>a.length)')
                assert not errors,errors
                print('PASS',name,'via original invitation, online, WSS, invite UI',flush=True)
                return p
            try:
                old=await open_player('老同学',False)
                assert len(sockets)==1 and not sockets[0].is_closed()
                before=await old.title()
                await update('publish')
                assert await old.title()==before and not sockets[0].is_closed()
                print('PASS native HTML switch with desktop player in the room',flush=True)
                new=await open_player('新同学',True)
                assert await new.title()!=before
                for page,name in ((new,'老同学'),(old,'新同学')):
                    await page.locator('#peopleList .person-row').filter(has_text=name).first.wait_for(timeout=50000)
                    assert await page.locator('#onlineTotal').inner_text()=='2'
                await new.locator('#peopleList .person-row').first.tap()
                assert await new.locator('.student-card header h3 span').inner_text()=='玉兰卡'
                assert '老同学' in await new.locator('.student-card').inner_text()
                assert len(sockets)==2 and not any(s.is_closed() for s in sockets)
                print('PASS mixed versions, mutual roster, mobile Yu Lan card',flush=True)
                await update('rollback')
                assert len(sockets)==2 and not any(s.is_closed() for s in sockets)
                # Use the live browser's resolver and cookie jar. Chrome
                # routes *.localhost to loopback even on Linux hosts where
                # the separate HTTP client would send the name to DNS.
                restored=await new.evaluate("""async ([url,title])=>{
                    const r=await fetch(url,{mode:'same-origin',cache:'no-store'});
                    const html=await r.text();
                    return [r.status,r.redirected,r.url===location.origin+'/',
                            html.split(url).length-1,html.includes('<title>'+title+'</title>')]
                }""",[link,before])
                assert restored==[200,True,True,4,True],restored
                assert not errors,errors
                print('PASS pinned rollback, both live sockets preserved and restored entry page',flush=True)
                # Reload normally on the old code, make the game write a fresh save,
                # then return to the new version using the original authorization.
                # The storage seed only runs on the first visit in this tab.
                new_title=await new.title()
                for title in (before,new_title):
                    if title==new_title:
                        await update('publish')
                    response=await new.reload(wait_until='domcontentloaded')
                    assert response.status==200 and await new.title()==title
                    await new.wait_for_function('window.gameStarted||!document.querySelector("#fatal").hidden')
                    assert await new.locator('#fatal').is_hidden(),errors
                    assert await new.locator('#roamLabel').inner_text()=='继续漫游'
                    await new.locator('#joinMode').tap()
                    assert await new.locator('#joinMode').get_attribute('aria-pressed')=='false'
                    await new.locator('#fastStart').tap()
                    await new.wait_for_selector('#hud:not([hidden])')
                    # A new lease confirms we are verifying a real save, not just
                    # the data written by the previous document.
                    await new.wait_for_function("localStorage.getItem('dut.lingshui.walk.2.writer')!=null")
                    saved=await new.evaluate("JSON.parse(localStorage['dut.lingshui.walk.2'])")
                    assert saved['name']=='新同学' and saved['major']=='建筑学' and saved['motto']=='凌水再见'
                    assert saved['extras']['album']['framing']=={'west':2,'lake':3}
                    assert saved['photographs']==7 and not sockets[0].is_closed() and not errors,errors
                await new.locator('#toggleHudHeader').tap()
                await new.locator('#utilities [data-act=handbook]').tap()
                await new.locator('#tabs button:not(.tab-head)[data-val=profile]').tap()
                assert await new.locator('.student-card header h3 span').inner_text()=='玉兰卡'
                assert '建筑学' in await new.locator('.student-card').inner_text()
                assert not errors,errors
                print('PASS profile and photo challenge stars survive reload, rollback and republication',flush=True)
            finally:
                await browser.close()


if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--gateway',type=Path,default=ROOT)
    ap.add_argument('--base',type=Path,required=True)
    ap.add_argument('--candidate',type=Path,required=True)
    asyncio.run(run(ap.parse_args()))
