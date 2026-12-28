"""Negotiated position uploads. Only ephemeral loopback services are used.

python3 -B tests/network_sync.py [--browser]
"""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import shutil
import tempfile
import threading
import time

from network_world import ROOT, SAMPLE, Student, room, server, wait


def negotiate(h, previous=None):
    p=Student(h,auto=False)
    if previous:
        p.pid,p.tail,p.session=previous.pid,previous.tail,previous.session
        p.credential=previous.credential
        p.headers[room.SESSION]=p.session
    p.headers[room.SYNC]="1"
    p.open()
    del p.headers[room.SYNC]
    hello=json.loads(h.peers[p.pid].welcome[6:])["welcome"]
    assert type(hello["sync"]) is int and hello["sync"]>0
    if previous:
        previous.closed=True
        previous.reader.join(2)
        previous.conn.close()
        assert previous.uid==p.uid
    return p,hello["sync"]


def protocol(page):
    with server(page,modules=("dorm",)) as h:
        old=Student(h)
        old.move()
        old.post("sync",[3,2,1,0],422)
        assert "sync" not in json.loads(h.peers[old.pid].welcome[6:])["welcome"]
        p,seq=negotiate(h)
        first_sync=seq
        point=[11,2,5,.07]

        def post(value,expected=204,override=None):
            nonlocal seq
            time.sleep(.082)
            serial=seq if override is None else override
            p.post("sync",value,expected,headers={room.SYNC:str(serial)})
            if expected==204:
                seq+=1
            assert h.peers[p.pid].sequence==seq

        post(point,428)
        post(SAMPLE)
        post(point)
        wait(lambda:old.people.get(p.uid,{}).get("x")==11)
        assert "sync" not in old.people[p.uid]
        post(SAMPLE,412,seq-1)
        post(point,412,seq+1)
        post(point,400,"invalid")
        p.post("sync",SAMPLE,412)
        for bad in ([1,2,3],[True,0,1,2],["4",0,1,2],[1,None,2,0],
                    [0,0,0,float("inf")],[0,0,0,1,0],[1e9,1,2,3]):
            post(bad,422)
        assert h.peers[p.pid].pose["x"]==11
        with h.gate:
            h.peers[p.pid].full_at-=11
        post(point,428)
        post(dict(SAMPLE,room="class_two",x=5200,z=3))
        post([0,2,3,1],422)
        post([5202,2,3,1])
        assert h.peers[p.pid].pose["room"]=="class_two"
        print("PASS  older sender, required full baseline, stale and out-of-order uploads, bounds and expiry")
        old_serial=seq
        p,seq=negotiate(h,p)
        current_sync=seq
        p.post("leave",None,412,headers={room.SYNC:str(first_sync)})
        assert h.peers[p.pid].uid==p.uid
        post(SAMPLE,412,old_serial)
        post([5203,2,3,1],428)
        post(SAMPLE)
        assert h.peers[p.pid].pose["room"]==""
        dorm=dict(SAMPLE,room="dorm",x=6300,z=2)
        post(dorm,423)
        post(point,428)
        p.act("dorm",op="create")
        p.act("dorm",op="entry")
        post(dorm)
        post([6302,3,2,.5])
        wait(lambda:not old.people)
        p.act("dorm",op="exit")
        wait(lambda:h.peers[p.pid].pose is None)
        post([6303,3,2,.5],428)
        post(SAMPLE)
        wait(lambda:p.uid in old.people)
        p.post("leave",None,headers={room.SYNC:str(current_sync)})
        wait(lambda:p.pid not in h.peers and old.social.get("total")==1)
        p.close()
        old.close()
        print("PASS  reconnection starts a new sequence, dorm permission rechecked on each compact upload")


def browser(page):
    from playwright.sync_api import sync_playwright
    exe=os.getenv("CHROMIUM_PATH") or shutil.which("chromium") or shutil.which("google-chrome")
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=exe,headless=True,args=[
            "--disable-gpu","--disable-background-networking","--disable-sync","--no-proxy-server"])
        try:
            for modern in (True,False):
                with server(page,modules=("dorm",)) as h:
                    check(b,h,modern)
        finally:
            b.close()


def check(browser,h,modern):
    pause,reached,release=threading.Event(),threading.Event(),threading.Event()
    delay_leave,left,deliver=threading.Event(),threading.Event(),threading.Event()
    leaves=[]
    errors,packets,statuses=[],[],[]

    class Observe(room.Handler):
        def do_GET(self):
            if not modern and self.path.startswith("/events?"):
                # A pre-negotiation Python host sends an ordinary v2 welcome.
                del self.headers[room.SYNC]
            super().do_GET()

        def do_POST(self):
            if self.path.startswith("/leave?") and delay_leave.is_set():
                delay_leave.clear()
                left.set()
                if not deliver.wait(10):
                    errors.append("timeout waiting to deliver leave")
            super().do_POST()

        def reply(self,code,**options):
            if self.path.startswith("/leave?"):
                leaves.append(code)
            if self.path.startswith("/sync?"):
                statuses.append(code)
                if code==204 and pause.is_set():
                    pause.clear()
                    reached.set()
                    if not release.wait(4):
                        errors.append("timeout waiting to release response")
            super().reply(code,**options)

    h.RequestHandlerClass=Observe
    p=browser.new_page()
    other=Student(h)
    other.move()

    def audit(req):
        if not req.url.startswith(h.url):
            errors.append("off-host request")
        if req.url.startswith(h.url+"sync?"):
            packets.append((json.loads(req.post_data),req.headers.get("x-campus-sync")))

    def change(fields):
        with p.expect_response(lambda r:r.url.startswith(h.url+"sync?") and r.status==204,timeout=8000):
            p.evaluate("data=>{Object.assign(me,data);step()}",fields)
        return packets[-1][0]

    def act(kind,**fields):
        assert p.evaluate("args=>net.act(...args)",[kind,fields])["ok"]

    def privacy(on):
        with p.expect_response(lambda r:r.url.startswith(h.url+"sync?") and r.status==204,timeout=8000):
            act("privacy",invisible=on)
        assert isinstance(packets[-1][0],dict)

    try:
        p.on("request",audit)
        p.on("pageerror",lambda e:errors.append(str(e)[:100]))
        p.goto(h.url)
        p.add_script_tag(content=(ROOT/"src/network.js").read_text(encoding="utf-8"))
        assert p.evaluate("""data=>{
            window.states=[];window.me=data;window.net=createCampusNetwork(s=>states.push(s.state));
            window.step=()=>net.update(me,.02);step();window.timer=setInterval(step,20);return net.connect().ok
        }""",SAMPLE)
        p.wait_for_function("net.status().online&&net.social().total===2")
        uid=p.evaluate("net.status().id")
        pid=next(k for k,v in h.peers.items() if v.uid==uid)
        assert len(packets)==1 and isinstance(packets[0][0],dict)
        assert bool(packets[0][1])==modern
        body=change({"x":12.45})
        wait(lambda:other.people.get(uid,{}).get("x")==12.45)
        if not modern:
            assert isinstance(body,dict) and all(seq is None for _,seq in packets)
            print("PASS  Chromium falls back to full objects without server negotiation")
            return
        assert body==[12.45,3.2,50,.32]
        assert isinstance(change({"color":21,"extra":3,"look":1145}),dict)
        wait(lambda:other.people[uid]["color"]==21 and other.people[uid]["look"]==1145)
        assert isinstance(change({"action":"wave"}),dict)
        assert isinstance(change({"x":13}),list)
        # Do not send either a compact pose or an unconfirmed second profile
        # while the server has applied a change but the tab has no response.
        pause.set()
        count=len(packets)
        p.evaluate("me.title='第一称号';step()")
        assert reached.wait(4)
        p.evaluate("me.title='最后称号';me.x=14;step()")
        p.wait_for_timeout(320)
        assert len(packets)==count+1
        release.set()
        p.wait_for_function("me.x===14")
        wait(lambda:other.people[uid]["title"]=="最后称号")
        p.wait_for_timeout(160)
        assert packets[-1][0]["x"]==14
        with h.gate:
            h.peers[pid].full_at-=11
        assert isinstance(change({"x":15}),dict)
        assert statuses[-2:]==[428,204]
        print("PASS  Chromium ACK gating, outfit, action, profile supersession, full correction on expiry")
        privacy(True)
        wait(lambda:uid not in other.people)
        assert isinstance(change({"x":16}),list)
        assert not other.people
        privacy(False)
        wait(lambda:other.people.get(uid,{}).get("x")==16)
        act("dorm",op="create")
        act("dorm",op="entry")
        assert change({"room":"dorm","x":6300,"z":2})["room"]=="dorm"
        assert isinstance(change({"x":6301}),list)
        wait(lambda:uid not in other.people)
        act("dorm",op="exit")
        assert change({"room":"","x":12,"z":50})["room"]==""
        wait(lambda:uid in other.people)
        before=len(packets)
        previous=h.peers[pid]
        h.update(pid,"127.0.0.1",None,previous.session)
        p.wait_for_function("states.includes('retrying')&&net.status().online&&net.social().total===2",timeout=9000)
        assert isinstance(packets[before][0],dict) and int(packets[before][1])!=previous.sequence
        assert isinstance(change({"x":13}),list)
        assert p.evaluate("net.status().id")==uid
        wait(lambda:other.people.get(uid,{}).get("x")==13)
        print("PASS  Chromium privacy changes, indoor scope changes, stream loss and confirmed full rejoin")
        # Hold a real keepalive until after the history-cache restore.
        # Its old sync number must no longer be able to evict this tab.
        delay_leave.set()
        p.evaluate("window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}))")
        assert left.wait(4) and p.evaluate("net.status().waiting")
        p.evaluate("""me.x=17;step();
            window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))""")
        p.wait_for_function("net.status().online&&net.social().total===2",timeout=8000)
        wait(lambda:other.people.get(uid,{}).get("x")==17)
        restored=h.peers[pid]
        deliver.set()
        wait(lambda:leaves)
        assert leaves==[412] and h.peers.get(pid) is restored
        p.context.set_offline(True)
        p.wait_for_function("!navigator.onLine&&net.status().waiting")
        p.evaluate("me.x=18;step();me.x=19;step()")
        p.context.set_offline(False)
        p.wait_for_function("net.status().online&&net.social().total===2",timeout=8000)
        wait(lambda:other.people.get(uid,{}).get("x")==19)
        assert len(h.peers)==2 and h.peers[pid].uid==uid
        assert isinstance(packets[-1][0],dict) and packets[-1][0]["x"]==19
        print("PASS  delayed leave rejected after page restore, network returns with one identity and latest pose")
    finally:
        deliver.set()
        release.set()
        p.close()
        other.close()
        assert not errors,errors


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser",action="store_true")
    args=parser.parse_args()
    with tempfile.TemporaryDirectory(prefix="dut-sync-") as folder:
        file=Path(folder)/room.PAGE
        file.write_text('<!doctype html><html><head><meta charset="utf-8"></head></html>',encoding="utf-8")
        protocol(file)
        if args.browser:
            browser(file)
