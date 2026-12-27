"""Handoff protocol and UI, two browsers talking to a temporary loopback host.

python -B tests/network_transfer.py --browser [--game]

No transfer code, PIN, credential or account identifier is printed or written
to screenshots. The optional preview captures only the instructions screen.
"""
from __future__ import annotations

import argparse
import contextlib
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import ssl
import subprocess
import tempfile
import threading
import time

from network_world import ROOT, Student, room, server, wait


def change(p,op,*,ok=True,key=None,status=200,**data):
    headers={"Origin":p.srv.origin}
    if key is not None:
        headers[room.CANDIDATE]=key
    payload={"kind":"transfer","payload":dict(op=op,**data)}
    result=p.post("act",payload,status,headers)
    if status==200:
        assert result["ok"] is ok
    return result


def exercise(page):
    with server(page,modules=("dorm",)) as h:
        a,b,c=Student(h),Student(h),Student(h)
        for i,p in enumerate((a,b,c)):
            p.move(name="同学"+str(i))
        wait(lambda:a.social.get("total")==3)
        a.act("friend",target=c.uid)
        wait(lambda:c.social.get("inbox"))
        c.act("respond",id=c.social["inbox"][0]["id"],accept=True)
        a.act("privacy",share=True,strangers=False)
        home=a.act("dorm",op="create")["dorm"]["home"]["code"]
        other=b.act("dorm",op="create")["dorm"]["home"]["code"]
        assert home!=other
        a.post("act",dict(kind="transfer",payload=dict(op="issue",consent=True)),403)
        change(a,"issue",ok=False)
        with h.gate:
            h.social.transfer_enabled=False
        change(a,"issue",consent=True,status=403)
        with h.gate:
            h.social.transfer_enabled=True
        key=secrets.token_hex(32)
        offer=change(a,"issue",consent=True)
        assert re.fullmatch("[A-F0-9]{32}",offer["code"])
        assert time.time()+175<offer["expires"]<=time.time()+180
        change(a,"issue",ok=False,consent=True)
        change(b,"claim",code=offer["code"],ok=False,consent=True)
        change(b,"claim",code=offer["code"],key=b.credential,ok=False,consent=True)
        claim=change(b,"claim",code=offer["code"],key=key,consent=True)
        assert claim["request"]==offer["request"] and re.fullmatch("[0-9]{6}",claim["pin"])
        change(c,"claim",code=offer["code"],key=secrets.token_hex(32),ok=False,consent=True)
        wait(lambda:any(e.get("type")=="claimed" for e in a.events))
        for p in (a,b,c):
            public=json.dumps([p.social,p.events,p.messages,p.people])
            assert all(s not in public for s in (offer["code"],key,a.credential,b.credential))
            assert not any("pin" in e for e in p.events)
        assert not any(e.get("topic")=="transfer" for e in c.events)
        change(c,"approve",request=offer["request"],pin=claim["pin"],ok=False,consent=True)
        change(a,"approve",request=offer["request"],pin=claim["pin"],ok=False)
        wrong="%06d"%((int(claim["pin"])+1)%1000000)
        change(a,"approve",request=offer["request"],pin=wrong,ok=False,consent=True)
        assert change(b,"check",key=key)["state"]=="waiting"
        done=change(a,"approve",request=offer["request"],pin=claim["pin"],consent=True)
        assert done["moved"]
        wait(lambda:a.pid not in h.peers and any(e.get("type")=="sent" for e in a.events))
        wait(lambda:any(e.get("type")=="ready" for e in b.events))
        assert change(b,"check",key=key)["state"]=="ready"
        a.post("act",dict(kind="privacy",payload=dict(share=False)),409)
        Student(h,a.credential,auto=False).open(410)
        assert b.uid!=a.uid
        a.close()
        b.close()
        c.close()
        print("PASS  opt-in consent, origin, candidate protection, single use, private check and session revocation")
    raw=(page.parent/"campus.sqlite3").read_bytes()
    assert all(s.encode() not in raw for s in (offer["code"],key,a.credential,b.credential))
    with server(page,modules=("dorm",)) as h:
        Student(h,a.credential,auto=False).open(410)
        original=Student(h,b.credential)
        moved=Student(h,key)
        assert original.uid==b.uid and moved.uid==a.uid
        for p in (original,moved):
            p.move()
        wait(lambda:all(p.social.get("dorm") for p in (original,moved)))
        assert moved.social["dorm"]["home"]["code"]==home
        assert original.social["dorm"]["home"]["code"]==other
        assert moved.social["share"] and not moved.social["strangers"]
        assert not original.social["share"] and original.social["strangers"]
        assert [c.uid]==[f["id"] for f in moved.social["friends"]]
        assert not original.social["friends"]
        assert change(original,"check",key=key)["state"]=="ready"
        for p in (original,moved):
            p.close()
        print("PASS  host restart preserves both independent identities, friends, privacy and dorm records")
    with server(page) as h:
        for outcome in ("expired","wrong","leave","cancel"):
            a,b=Student(h),Student(h)
            a.move();b.move()
            candidate=secrets.token_hex(32)
            offer=change(a,"issue",consent=True)
            claim=change(b,"claim",code=offer["code"],key=candidate,consent=True)
            if outcome=="expired":
                with h.gate:
                    h.social._moves[a.uid]["deadline"]=time.monotonic()-1
            elif outcome=="wrong":
                wrong="%06d"%((int(claim["pin"])+1)%1000000)
                for _ in range(3):
                    change(a,"approve",request=offer["request"],pin=wrong,ok=False,consent=True)
            elif outcome=="leave":
                b.close()
            else:
                change(b,"cancel",request=offer["request"])
            change(a,"approve",request=offer["request"],pin=claim["pin"],ok=False,consent=True)
            assert a.pid in h.peers and not h.social._moves
            if not b.closed:
                assert change(b,"check",key=candidate)["state"]=="unused"
            b.close();a.close()
        print("PASS  expiration, three incorrect checks, disconnection and voluntary cancellation")


def harness():
    src=ROOT/"src"
    section=next(row for row in (src/"school.js").read_text(encoding="utf-8").splitlines() if row.startswith("function sectionTop"))
    js="\n".join((src/(n+".js")).read_text(encoding="utf8") for n in ("network","icons","transfer"))
    style="\n".join((src/(n+".css")).read_text(encoding="utf8") for n in ("base","book"))
    return ('<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>'+style+
        '</style></head><body><div id="panel"><div id="book"><nav id="tabs"></nav>'+
        '<main id="page"></main></div></div><script>(()=>{"use strict";\n'+js+"\n"+section+"""
const dom=s=>document.getElementById(s),toast=()=>{};
let panelKey='',me=null;
const net=createCampusNetwork(s=>transferUI.onStatus(s),()=>{},e=>transferUI.onEvent(e));
function openPage(k){
 if(panelKey==='transfer')transferUI.unmount();
 panelKey=k;
 dom('page').innerHTML=k==='transfer'?transferUI.page():'已返回';
 if(k==='transfer')transferUI.mount();
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-act]');
 if(!el)return;
 if(el.dataset.act.startsWith('transfer-'))transferUI.action(el.dataset.act);
 else openPage('online');
});
window.qa={net,open:()=>openPage('transfer'),leave:()=>openPage('online'),login:name=>{
 me={name,room:'',x:3,y:1,z:4,yaw:1,action:'idle',color:2};
 localStorage.setItem('local-save-sentinel',name);
 net.update(me,0);return net.connect()
}};
setInterval(()=>{if(me)net.update(me,.05)},50);
})();</script></body></html>""")


def button(page,name):
    return page.locator('[data-act="transfer-'+name+'"]')


def browser(h,tls=False):
    from playwright.sync_api import sync_playwright
    external=[];problems=[];paths=[]
    def route(r):
        address=r.request.url
        if address.startswith(h.origin+"/"):
            paths.append(address)
            return r.continue_()
        external.append(address)
        r.abort()
    with sync_playwright() as driver:
        flags=["--disable-background-networking","--disable-sync","--no-first-run","--no-proxy-server"]
        if tls:
            flags.append("--host-resolver-rules=MAP room.localhost 127.0.0.1")
        exe=os.getenv("CHROMIUM_PATH") or shutil.which("chromium") or shutil.which("google-chrome")
        chrome=driver.chromium.launch(executable_path=exe,headless=True,args=flags)
        a,b=[chrome.new_page(viewport={"width":w,"height":hgt},ignore_https_errors=tls)
             for w,hgt in ((1200,780),(360,730))]
        for p,name in ((a,"旧角色"),(b,"新角色")):
            p.on("pageerror",lambda e:problems.append(type(e).__name__))
            p.route("**/*",route)
            p.goto(h.url,wait_until="domcontentloaded")
            assert p.evaluate("name=>qa.login(name).ok",name)
        for p in (a,b):
            p.wait_for_function("qa.net.social().total===2")
            assert p.evaluate("qa.net.transferInfo().available")
            p.evaluate("qa.open()")
            assert p.evaluate("document.getElementById('page').scrollWidth<=document.getElementById('page').clientWidth+1")
        folder=os.getenv("DUT_TRANSFER_PREVIEW")
        if folder and not tls:
            Path(folder).mkdir(exist_ok=True,parents=True)
            for p,name in ((a,"desktop"),(b,"phone")):
                p.wait_for_timeout(300)
                p.screenshot(path=str(Path(folder)/(name+".png")))
        aid,bid=[p.evaluate("qa.net.status().id") for p in (a,b)]
        old,original=[p.evaluate("localStorage.getItem('dut.community.v2')") for p in (a,b)]
        assert a.evaluate("qa.net.act('privacy',{strangers:false})")["ok"]
        button(a,"old").click()
        assert button(a,"issue").is_disabled()
        a.locator("#transferConfirm").check()
        button(a,"issue").click()
        code=a.locator("#transferDigits").inner_text().replace(" ","")
        assert re.fullmatch("[0-9A-F]{32}",code)
        button(b,"new").click()
        b.locator("#transferInput").fill(code)
        assert button(b,"claim").is_disabled()
        b.locator("#transferConfirm").check()
        button(b,"claim").click()
        pin=b.locator("#transferDigits").inner_text()
        assert re.fullmatch("[0-9]{6}",pin)
        a.locator("#transferInput").fill(pin)
        assert button(a,"approve").is_disabled()
        a.locator("#transferConfirm").check()
        button(a,"approve").click()
        a.wait_for_function("!qa.net.status().online&&document.body.textContent.includes('旧设备已退出')")
        button(b,"switch").wait_for()
        assert b.evaluate("qa.net.status().id")==bid
        assert a.evaluate("localStorage.getItem('dut.community.v2')") is None
        assert b.evaluate("localStorage.getItem('dut.community.v2')")==original
        assert b.evaluate("localStorage.getItem('dut.community.pending.v2')") is None
        assert b.evaluate("qa.net.transferInfo().received")
        assert button(b,"switch").is_disabled()
        b.locator("#transferConfirm").check()
        button(b,"switch").click()
        b.wait_for_function("id=>qa.net.status().online&&qa.net.status().id===id&&!qa.net.social().strangers",arg=aid)
        assert b.evaluate("qa.net.transferInfo().usingReceived")
        b.evaluate("qa.open()")
        assert button(b,"new").count()==0
        button(b,"review").click()
        b.locator("#transferConfirm").check()
        button(b,"switch").click()
        b.wait_for_function("id=>qa.net.status().online&&qa.net.status().id===id&&qa.net.social().strangers",arg=bid)
        assert b.evaluate("!qa.net.transferInfo().usingReceived")
        assert a.evaluate("localStorage.getItem('local-save-sentinel')")== "旧角色"
        assert b.evaluate("localStorage.getItem('local-save-sentinel')")== "新角色"
        assert all(not any(value in path for value in (code,old,original)) for path in paths)
        assert not external and not problems
        b.evaluate("qa.net.disconnect()")
        wait(lambda:not h.peers)
        chrome.close()
        print("PASS  real Chromium desktop and phone viewport, explicit confirmations, switch back, no external requests", "HTTPS" if tls else "127.0.0.1")


@contextlib.contextmanager
def proxy_host(page):
    from http.server import ThreadingHTTPServer
    from network_https import Relay
    with tempfile.TemporaryDirectory() as folder:
        key,cert=(Path(folder)/name for name in ("key.pem","cert.pem"))
        subprocess.run(["openssl","req","-x509","-newkey","rsa:2048","-sha256","-nodes","-keyout",str(key),
                        "-out",str(cert),"-days","1","-subj","/CN=room.localhost"],check=True,capture_output=True)
        context=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        context.load_cert_chain(cert,key)
        with ThreadingHTTPServer(("127.0.0.1",0),Relay) as proxy:
            proxy.socket=context.wrap_socket(proxy.socket,server_side=True)
            with server(page,public_origin="https://room.localhost:%d"%proxy.server_port) as h:
                proxy.backend=h.server_address
                worker=threading.Thread(target=proxy.serve_forever,daemon=True)
                worker.start()
                try:
                    yield h
                finally:
                    proxy.shutdown()
                    worker.join(3)


def game():
    """Run public entry and privacy navigation with the full game, without 3D painting."""
    from playwright.sync_api import sync_playwright
    from session_browser import private_build
    with tempfile.TemporaryDirectory(prefix="dut-transfer-game-") as folder:
        file=Path(folder)/room.PAGE
        private_build(file,False)
        with server(file,modules=room.social.MODULES) as h, sync_playwright() as pw:
            exe=os.getenv("CHROMIUM_PATH") or shutil.which("chromium") or shutil.which("google-chrome")
            chrome=pw.chromium.launch(executable_path=exe,headless=True,
                         args=["--no-first-run","--disable-background-networking","--disable-sync","--no-proxy-server"])
            errors=[]
            p=chrome.new_page(viewport={"width":1080,"height":730})
            p.on("pageerror",lambda err:errors.append(type(err).__name__))
            def route(r):
                if r.request.url.startswith(h.origin+"/"):
                    return r.continue_()
                errors.append("external request")
                r.abort()
            p.route("**/*",route)
            p.goto(h.url,wait_until="domcontentloaded",timeout=90000)
            p.wait_for_function("window.gameStarted||!document.getElementById('fatal').hidden",timeout=240000)
            assert p.evaluate("window.gameStarted===true") and not errors
            assert not h.peers and not p.evaluate("localStorage.getItem('dut.community.v2')")
            p.evaluate("""sessionEval("profile.enrolled=true;profile.audio=false;profile.still=true;paintEntry();")""")
            p.locator("#fastStart").click()
            p.wait_for_function("""sessionEval("activeScene==='walk'&&net.status().online&&net.social().enabled")""")
            original=p.evaluate("sessionEval('net.status().id')")
            # The private build steps frames only on demand. Keep the real
            # social menu and network pose updates active while reading it.
            p.evaluate("setInterval(()=>tickTest(1,90),90)")
            p.keyboard.press("o")
            p.locator('[data-act="socialTab"][data-val="privacy"]').click()
            p.locator('[data-act="page"][data-val="transfer"]').click()
            button(p,"new").wait_for()
            source=Student(h)
            source.move(name="原同学")
            source.act("privacy",strangers=False)
            offer=change(source,"issue",consent=True)
            button(p,"new").click()
            p.locator("#transferInput").fill(offer["code"])
            p.locator("#transferConfirm").check()
            button(p,"claim").click()
            pin=p.locator("#transferDigits").inner_text()
            assert re.fullmatch("[0-9]{6}",pin)
            change(source,"approve",consent=True,request=offer["request"],pin=pin)
            button(p,"switch").wait_for()
            assert button(p,"switch").is_disabled()
            p.locator("#transferConfirm").check()
            button(p,"switch").click()
            p.wait_for_function("""uid=>sessionEval("net.status().online&&!net.social().strangers&&net.status().id")===uid""",arg=source.uid)
            assert source.uid!=original
            p.locator('[data-act="socialTab"][data-val="privacy"]').click()
            p.locator('[data-act="page"][data-val="transfer"]').click()
            button(p,"review").click()
            p.locator("#transferConfirm").check()
            button(p,"switch").click()
            p.wait_for_function("""uid=>sessionEval("net.status().online&&net.social().strangers&&net.status().id")===uid""",arg=original)
            p.locator('[data-act="disconnect"]').click()
            wait(lambda:not h.peers)
            assert not errors and p.evaluate("document.getElementById('fatal').hidden")
            source.close()
            chrome.close()
            print("PASS  full-game shared homepage, opt-in, privacy menu, receipt, role switch and logout")


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--browser",action="store_true")
    parser.add_argument("--game",action="store_true",help="Also load the whole game with its real menu and input handlers")
    args=parser.parse_args()
    if args.game:
        game()
    with tempfile.TemporaryDirectory(prefix="dut-move-") as tmp:
        page=Path(tmp)/room.PAGE
        page.write_text(harness(),encoding="utf8")
        exercise(page)
        if args.browser:
            with server(page) as host:
                browser(host)
            if shutil.which("openssl"):
                with proxy_host(page) as host:
                    browser(host,True)


if __name__=="__main__":
    main()
