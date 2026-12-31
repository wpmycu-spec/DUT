"""Browser cache validation and a real idle campus on loopback.

python3 -B tests/network_traffic.py --clients 120 --html 云游大工/云游大工.html

The HTML transfer test disables JavaScript to measure only the document.
The separate idle test runs the game's own network.js in Chromium alongside
real HTTP/SSE peers and the default community extensions. No public service.
"""
from __future__ import annotations

import argparse
import asyncio
import base64
import gzip
from http.client import HTTPConnection
import json
import os
from pathlib import Path
import shutil
import socket
import tempfile
import time
from urllib.parse import urlsplit

from playwright.async_api import async_playwright

from network_world import ROOT, SAMPLE, room, server
from network_soak import Client, open_all, wait


def slow_download(host):
    """The real document must survive a transfer longer than the header timeout."""
    connection = HTTPConnection(*host.server_address, timeout=30)
    try:
        connection.connect()
        connection.sock.setsockopt(socket.SOL_SOCKET, socket.SO_RCVBUF, 128 * 1024)
        connection.request("GET", "/", headers={"Accept-Encoding": "gzip"})
        response = connection.getresponse()
        expected = memoryview(host.compressed)
        assert response.status == 200 and int(response.headers["Content-Length"]) == len(expected)
        rate = max(465 * 1024, len(expected) / 21)
        start = time.monotonic()
        received = 0
        while received < len(expected):
            chunk = response.read(64 * 1024)
            assert chunk and chunk == expected[received:received+len(chunk)], (received, len(expected))
            received += len(chunk)
            time.sleep(max(0, start + received/rate - time.monotonic()))
        assert not response.read(1)
        print(f"PASS  paced download, {received} identical bytes in {time.monotonic()-start:.2f} s", flush=True)
    finally:
        connection.close()


async def cache(context, file):
    with server(file) as h:
        seen=[]

        class Observe(room.Handler):
            def send_response_only(self, code, message=None):
                if self.command=="GET" and self.path=="/":
                    seen.append((code, "If-None-Match" in self.headers))
                super().send_response_only(code, message)

        h.RequestHandlerClass=Observe
        # Request routing disables Chromium's disk and memory caches. Observe
        # the loopback host directly rather than mocking or intercepting GETs.
        page=await context.new_page()
        # The single-file game is larger than Chromium's default inspector
        # response buffer. Keep both documents in a dedicated observer;
        # never change the HTTP cache or make an extra request for the body.
        network=await page.context.new_cdp_session(page)
        size=max(2*len(h.page),2**20)
        await network.send("Network.enable",dict(maxResourceBufferSize=size,maxTotalBufferSize=3*size))
        documents=[]
        def observed(event):
            if event["type"]=="Document" and event["response"]["url"]==h.url:
                documents.append(event["requestId"])
        network.on("Network.responseReceived",observed)
        async def document(index):
            assert len(documents)==index+1 and len(set(documents))==len(documents)
            result=await network.send("Network.getResponseBody",dict(requestId=documents[index]))
            return base64.b64decode(result["body"]) if result["base64Encoded"] else result["body"].encode()
        external=[]
        page.on("request",lambda r:external.append(True) if not r.url.startswith((h.url,"data:","blob:","about:")) else None)
        try:
            first=await page.goto(h.url,timeout=60000)
            assert first.status==200 and first.headers.get("content-encoding")=="gzip"
            etag=first.headers["etag"]
            assert (await document(0))==h.page
            await page.goto("about:blank")
            second=await page.goto(h.url,timeout=60000)
            assert second.headers["etag"]==etag and (await document(1))==h.page
            assert seen==[(200,False),(304,True)],seen
            assert not external and not h.peers
            old=len(gzip.compress(h.page, compresslevel=1, mtime=0))
            print("PASS  public HTML bytes: raw %d, gzip-1 %d, gzip-%d %d, "
                  "browser return visit HTTP 304 with 0 body bytes" %
                  (len(h.page),old,room.GZIP_LEVEL,len(h.compressed)),flush=True)
        finally:
            await page.close()
        if len(h.compressed) >= 6 * 1024**2:
            await asyncio.to_thread(slow_download, h)


async def idle(browser, file, count, seconds):
    file.write_text('<!doctype html><html><head><meta charset="utf-8"></head></html>',encoding="utf-8")
    with server(file,capacity=count,modules=room.social.MODULES) as h:
        users=[Client(i,h.server_port,idle=True) for i in range(count-1)]
        page=await browser.new_page()
        requests,errors=[],[]

        def audit(req):
            if not req.url.startswith(h.url):
                errors.append("Unexpected external request")
            elif urlsplit(req.url).path=="/sync":
                requests.append((req.post_data_buffer or b"",req.headers.get("x-campus-sync")))

        page.on("request",audit)
        page.on("pageerror", lambda e:errors.append(str(e)[:120]))
        sample=dict(SAMPLE,x=0,y=2,z=6,action="idle",activity="自由探索")
        try:
            await open_all(users)
            await page.goto(h.url)
            await page.add_script_tag(content=(ROOT/"src/network.js").read_text(encoding="utf-8"))
            ok=await page.evaluate("""p=>{
                window.me=p;window.states=[];window.net=createCampusNetwork(s=>states.push(s.state));
                window.step=()=>net.update(me,.02);step();window.timer=setInterval(step,20);
                return net.connect().ok
            }""",sample)
            assert ok
            await page.wait_for_function("n=>net.social().total===n&&net.social().people.length===n-1",arg=count)
            uid=await page.evaluate("net.status().id")
            # The outdoor markers arrive at 1 Hz, independently of the
            # roster. Count only traffic after the last observer has both.
            await wait(lambda:all(p.n==count and len(p.cards)==p.beacon_count==count-1 for p in users)
                       and uid in users[0].near and len(requests)>0)
            assert len(requests)==1,requests

            def totals():
                return (sum(p.bytes for p in users),sum(p.frames for p in users),sum(p.rosters for p in users))

            before=totals()
            start=time.monotonic()
            # Send one unchanged pose from every synthetic peer. These are
            # deliberately repeated inputs, never a reason to resend a roster.
            await asyncio.gather(*(p.sync() for p in users))
            await asyncio.sleep(max(0,seconds-time.monotonic()+start))
            duration=time.monotonic()-start
            down,frames,rosters=(a-b for a,b in zip(totals(),before))
            heartbeats=requests[1:]
            assert len(heartbeats)==1,heartbeats
            assert frames==rosters==0,(frames,rosters)
            assert 0<down<=len(users)*48,down
            assert await page.evaluate("net.status().online&&!states.includes('retrying')")
            for p in users:
                p.live()
            print("PASS  %d idle users %.2fs, %d repeated poses, %d repeated movement frames, "
                  "%d repeated directory updates, %.2f SSE bytes/observer, browser %d idle POSTs "
                  "(%d body bytes, initial pose excluded)" %
                  (count,duration,len(users),frames,rosters,down/len(users),len(heartbeats),
                   sum(len(body) for body,_ in heartbeats)),flush=True)
            start=time.monotonic()
            await page.evaluate("me.x=.7;me.action='walk';step()")
            # Playwright's request audit and the nearby SSE client run
            # on separate connections. Either callback may complete first.
            await wait(lambda:users[0].near.get(uid)==(.7,6) and len(requests)>=3,timeout=3)
            assert len(requests)==3,len(requests)
            assert not errors,errors
            print("PASS  moved immediately after idle, visible to neighbour in %.0f ms" %
                  (1000*(time.monotonic()-start)),flush=True)
            # Hold the action, appearance and district steady across the
            # regular full-state correction, ending on one exact known point.
            await page.evaluate("""window.walk=setInterval(()=>{
              me.x=Math.round((me.x+.04)*100)/100;me.yaw=Math.sin(me.x)*.3;step()
            },40);void 0""")
            await asyncio.sleep(6.35)
            await page.evaluate("clearInterval(walk);me.x=9.987;step()")
            await wait(lambda:users[0].near.get(uid)==(9.987,6),timeout=3)
            motion=requests[2:]
            bodies=full=compact=headers=0
            base=None
            for body,serial in motion:
                assert serial and serial.isdigit()
                headers+=len("X-Campus-Sync: "+serial+"\r\n")
                current=json.loads(body)
                if isinstance(current,list):
                    assert base and len(current)==4
                    base.update(zip(room.COORDS,current))
                    full+=len(room.social.encode(base))
                    compact+=1
                else:
                    base=current
                    full+=len(body)
                bodies+=len(body)
            assert len(motion)-compact>=2 and compact>0 and bodies+headers<full*.6
            assert not errors and await page.evaluate("net.status().online&&!states.includes('retrying')")
            print("PASS  %.2fs browser walk, %d uploads (%d compact, %d full), "
                  "equivalent full bodies %d B, wire bodies %d B + %d B of HTTP/1.1 sequence headers" %
                  (time.monotonic()-start,len(motion),compact,len(motion)-compact,full,bodies,headers),flush=True)
            await page.evaluate("clearInterval(timer);net.disconnect()")
        finally:
            await page.close()
            await asyncio.gather(*(p.drop() for p in users))
        await wait(lambda:not h.peers)


async def run(opt):
    exe=os.getenv("CHROMIUM_PATH") or shutil.which("chromium") or shutil.which("google-chrome")
    with tempfile.TemporaryDirectory(prefix="dut-traffic-") as temp:
        file=Path(temp)/room.PAGE
        if opt.html:
            shutil.copyfile(opt.html,file)
        else:
            file.write_text("<!doctype html><html><head></head><body>云游大工</body></html>",encoding="utf-8")
        async with async_playwright() as pw:
            options=dict(executable_path=exe,headless=True,args=[
                "--disable-gpu","--disable-background-networking","--disable-sync","--no-first-run",
                "--no-proxy-server","--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"])
            # A normal disk cache can store the full game. An incognito
            # context can evict it before the second visit. This test profile
            # is isolated and removed with the rest of the temporary files.
            context=await pw.chromium.launch_persistent_context(
                Path(temp)/"profile",java_script_enabled=False,**options)
            try:
                await cache(context,file)
            finally:
                await context.close()
            browser=await pw.chromium.launch(**options)
            try:
                await idle(browser,file,opt.clients,22)
            finally:
                await browser.close()


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--clients",type=int,default=50)
    parser.add_argument("--html",type=Path,help="built campus file to copy to temporary loopback host")
    args=parser.parse_args()
    if not 2<=args.clients<=120:
        parser.error("use 2..120 clients")
    asyncio.run(run(args))
