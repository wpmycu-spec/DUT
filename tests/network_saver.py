"""Compare opt-in vs standard movement on one loopback campus, no WebGL.

python3 -B tests/network_saver.py [--browser]
"""
from __future__ import annotations

import argparse
from base64 import b64decode
from http.client import HTTPConnection
import json
import math
import os
from pathlib import Path
import shutil
import tempfile
import threading
import time

from network_world import ROOT, SAMPLE, Student, room, server, wait


def unpack(payload):
    raw = b64decode(payload, validate=True)
    assert raw and len(raw) % 13 == 0
    for j in range(0, len(raw), 13):
        def read(k, n=3):
            return int.from_bytes(raw[j+k:j+k+n], 'big', signed=True)
        yield raw[j], read(1), read(4), read(7), read(10, 2), raw[j+12]


class Observer(Student):
    def __init__(self, h, packed=False):
        super().__init__(h, auto=False)
        headers = {**self.headers, room.ACCOUNT:self.credential, 'X-Campus-Patches':'2'}
        if packed:
            headers['X-Campus-Packed'] = '1'
        self.conn = HTTPConnection(*h.server_address, timeout=10)
        self.conn.request('GET', '/events'+self.tail, headers=headers)
        self.stream = self.conn.getresponse()
        assert self.stream.status == 200
        self.frames = []
        self.reader = threading.Thread(target=self.listen, daemon=True)
        self.reader.start()
        wait(lambda:self.uid)
        assert self.packed == packed

    def listen(self):
        try:
            while not self.closed:
                raw = self.stream.readline()
                if not raw:
                    break
                self.bytes += len(raw)
                if not raw.startswith(b'data: '):
                    continue
                data = json.loads(raw[6:])
                if 'welcome' in data:
                    self.packed = data['welcome']['packed']
                    self.uid = data['welcome']['id']
                elif 'social' in data:
                    self.social.update(data['social'])
                    if 'packed' in self.social:
                        self.packed = self.social['packed']
                    if 'cards' in data:
                        people = {c['id']:c for c in self.social['people']}
                        for key in data['out']:
                            people.pop(key)
                        people.update((c['id'],c) for c in data['cards'])
                        self.social['people'] = list(people.values())
                elif 'chat' in data:
                    self.messages.append(data['chat'])
                elif 'event' in data:
                    self.events.append(data['event'])
                else:
                    packed = 'm' in data
                    if not packed and not data.get('patch'):
                        self.people.clear()
                    slots = sorted(self.people)
                    for key in data.get('gone', []):
                        del self.people[key]
                    changes = {}
                    for slot,x,y,z,yaw,action in (unpack(data['m']) if packed else data.get('move', [])):
                        uid = slots[slot]
                        self.people[uid].update(x=x/1000, y=y/1000, z=z/1000, yaw=yaw/1000,
                            action=room.social.ACTIONS[action & 15], studying=bool(action & 16))
                        changes[uid]=(x,y,z,yaw,action)
                    self.people.update((p['id'],p) for p in data.get('players', []))
                    # Include the empty newline completing this SSE event.
                    self.frames.append((changes, len(raw)+1, packed))
        except Exception as exc:
            if not self.closed:
                self.errors.append(exc)


def position(i, step):
    phase = .12*step + i
    return dict(x=round(-424.167+step*.393+i,3), y=round(18.421+step*.013,3),
                z=round(-213.418+2.5*math.cos(phase),3), yaw=round(3.141*math.sin(phase),3))


def writer_check():
    from network_perf import host,pose
    from network_delivery import Sink
    h,(a,b,c)=host(3)
    try:
        a.patches=3
        sink=Sink(7)
        stream=room.Subscription(a.pid,a,sink)
        for i,p in enumerate((a,b,c)):
            pose(h,p,i)
        h.publish()
        original=a.packet
        def push(packet):
            # A single frame can span several short writes.
            assert stream.write(h.social,1,packet,None,None)
            while stream.tail:
                assert stream.write(h.social,1,packet,None,None)
        push(original)
        pose(h,b,1,x=-.001,y=-1.215,z=4.712,yaw=-3.142,action='cheer')
        pose(h,c,2,x=18.1,z=-30,yaw=.001,action='sit')
        h.publish()
        push(a.packet)
        expected=json.loads(h.social.frame(original,a.packet,2)[6:])['move']
        assert [list(row) for row in unpack(sink.events()[1]['m'])]==expected
        # A jump outside signed 24-bit millimetres falls back to the original
        # numeric range. This only exercises in-memory frame encoding.
        pose(h,b,1,x=8500)
        current={**a.packet,b.uid:b.sample}
        assert h.social.frame(a.packet,current,3)==h.social.frame(a.packet,current,2)
        print('PASS  partial writes, signed millimetres and precision-preserving JSON fallback')
    finally:
        h.social.close()


def compare(page):
    with server(page, modules=room.social.MODULES) as h:
        regular, lean = Observer(h), Observer(h, True)
        moving = [Student(h) for _ in range(4)]  # unchanged v1 clients
        all_users = [regular,lean,*moving]
        try:
            for i,user in enumerate(all_users):
                user.move(name='校园同学'+str(i), **position(i-2,0))
            wait(lambda:all(len(p.people)==5 and len(p.social.get('people',[]))==5 for p in all_users))
            assert h.peers[regular.pid].patches==2 and h.peers[lean.pid].patches==3
            assert all('packed' not in card for card in regular.social['people'])
            base = len(regular.frames), len(lean.frames)
            for i,m in enumerate(moving):
                m.move(name='校园同学'+str(i+2), **position(i,0))
            time.sleep(.35)
            assert (len(regular.frames),len(lean.frames)) == base
            before=regular.bytes,lean.bytes
            start=time.monotonic()
            for step in range(1,33):
                action = 'wave' if step in (8,9) else 'run'
                for i,m in enumerate(moving):
                    m.move(name='校园同学'+str(i+2), action=action, **position(i,step))
                wait(lambda:all(p.people[m.uid]['x']==position(i,step)['x']
                    for p in (regular,lean) for i,m in enumerate(moving)))
                for i,m in enumerate(moving):
                    for p in (regular,lean):
                        pose=p.people[m.uid]
                        assert all(pose[k]==v for k,v in position(i,step).items()) and pose['action']==action
            elapsed=time.monotonic()-start
            time.sleep(.09)
            downstream=regular.bytes-before[0],lean.bytes-before[1]
            standard,packed=regular.frames[base[0]:],lean.frames[base[1]:]
            assert [v[0] for v in standard] == [v[0] for v in packed]
            assert sum(len(v[0]) for v in packed)==128
            assert all(v[2] for v in packed) and not any(v[2] for v in standard)
            old,new=(sum(item[1] for item in frames) for frames in (standard,packed))
            print('PASS  six loopback users, two observers, %.2fs, %d identical frames, 128 motions, '
                  'SSE movement %d -> %d B (%.1f%% less), unchanged poses 0 repeats' %
                  (elapsed,len(packed),old,new,(1-new/old)*100),flush=True)
            print('SSE bytes in motion window, excluding initial admission: %d -> %d' % downstream)
            actor=moving[0]
            actor.post('chat',{'text':'图书馆见 👋'})
            wait(lambda:all(p.messages for p in all_users))
            assert lean.messages==regular.messages
            actor.act('hello',target=lean.uid)
            wait(lambda:any(e['type']=='hello' for e in lean.events))
            assert not any(e['type']=='hello' for e in regular.events)
            for kind in ['friend','photo']:
                if kind=='friend':
                    actor.act('friend',target=lean.uid)
                else:
                    actor.act('invite',target=lean.uid,kind=kind)
                wait(lambda:any(inv['kind']==kind for inv in lean.social['inbox']))
                invite=next(i for i in lean.social['inbox'] if i['kind']==kind)
                lean.act('respond',id=invite['id'],accept=True)
            assert lean.act('meet',target=actor.uid)['pos']['x']==position(0,32)['x']
            actor.move(name='新装同学',look=802,**position(0,33))
            wait(lambda:lean.people[actor.uid]['look']==802)
            assert lean.people[actor.uid]['name']=='新装同学' and not lean.frames[-1][2]
            actor.act('privacy',invisible=True)
            wait(lambda:actor.uid not in lean.people)
            actor.act('privacy',invisible=False)
            wait(lambda:actor.uid in lean.people)
            lean.act('block',target=actor.uid)
            wait(lambda:actor.uid not in lean.people and actor.uid in regular.people)
            lean.act('block',target=actor.uid,blocked=False)
            wait(lambda:actor.uid in lean.people)
            for step,enabled in [(34,False),(35,True)]:
                lean.act('packMotion',enabled=enabled)
                wait(lambda:lean.packed==enabled)
                actor.move(name='新装同学',look=802,**position(0,step))
                wait(lambda:lean.people[actor.uid]['x']==position(0,step)['x'])
                assert lean.frames[-1][2]==enabled and not regular.packed
            wait(lambda:all(len(p.social['people'])==5 for p in all_users))
            print('PASS  mixed clients, complete roster, chat, greeting, friends, photo, outfit, invisibility, block and live toggle')
        finally:
            for p in all_users:
                p.close()


def browser_check(page):
    from playwright.sync_api import sync_playwright
    from unittest.mock import patch

    def source(name):
        return (ROOT/'src'/name).read_text(encoding='utf-8')
    fields=source('diary.js')
    row=fields[fields.index('function switchRow('):fields.index('const preferenceNames=')]
    # Small isolated handbook fixture. Run the actual client, social controls,
    # switch template and click handler without initializing the game scene.
    script="""
    document.body.innerHTML='<main id="panel"></main><aside id="chatLine"></aside><div id="overhead"></div>'+
      '<input id="say"><div id="chatHistory"></div>';
    const dom=id=>document.getElementById(id),stop=()=>null,V3=()=>({}),toast=()=>{},
      modulesUI={},pluginList=[],avatars={colors:[]},sectionTop=()=>'',me=window.sample;
    let activeScene='walk',panelKey='online',mode=null,creator=null,indoor='',overlayStamp='';
    function openPage(k){dom('panel').innerHTML=communityPage(k);mountCommunity(k)}
    """+source('icons.js')+'\n'+row+source('network.js')+'\n'+source('socialui.js')+"""
    document.addEventListener('click',e=>{
      const b=e.target.closest('[data-act]');if(b)socialClick(b.dataset.act,b.dataset.val)
    });
    socialTab='privacy';net.update(me,0);net.connect();
    setInterval(()=>{net.update(me,.02);refreshCommunity()},20);
    """
    exe=os.getenv('CHROMIUM_PATH') or shutil.which('chromium') or shutil.which('google-chrome')
    with sync_playwright() as pw,server(page) as h:
        b=pw.chromium.launch(executable_path=exe,headless=True,args=[
            '--disable-gpu','--disable-background-networking','--disable-sync','--no-first-run',
            '--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        p=b.new_page(viewport={'width':360,'height':780},has_touch=True)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)[:100]))
        p.on('request',lambda r:errors.append('off-host') if not r.url.startswith(h.url) else None)
        actor=Student(h)
        actor.move(**position(0,0))
        toggle=p.locator('[data-act=dataSaver]')

        def enter():
            p.goto(h.url)
            p.evaluate('sample=>window.sample=sample',dict(SAMPLE,**position(-1,0)))
            p.add_script_tag(content=script)
            p.wait_for_function('net.status().online&&net.social().total===2&&net.peers().length===1')
            p.locator('[data-act=privacy]').first.wait_for()
            return p.evaluate('net.status().id')

        def leave():
            p.evaluate('net.disconnect()')
            wait(lambda:len(h.peers)==1)

        def check(**pose):
            actor.move(**pose)
            # The view interpolates floats. Compare to substantially better
            # than a millimetre, allowing for the last addition in JS.
            p.wait_for_function("""expected=>Object.entries(expected).every(
                ([k,v])=>typeof v==='number'?Math.abs(net.peers()[0]?.[k]-v)<1e-9:
                    net.peers()[0]?.[k]===v)""",arg=pose,timeout=6000)

        try:
            uid=enter()
            assert toggle.get_attribute('aria-checked')=='false'
            toggle.tap()
            p.wait_for_function("net.social().packed===true&&localStorage.getItem('dut.community.motion.v1')==='1'")
            check(x=-442.001,y=-1.257,z=-224.321,yaw=-3.141,action='cheer')
            p.evaluate("Object.assign(me,{room:'read',x:5001,y:2,z:0})")
            check(room='read',x=5001.121,y=2,z=-2,action='sit',studying=True)
            check(room='read',x=5002.001,y=.021,z=-.003,yaw=3.142,action='sit',studying=True)
            leave()
            actor.move(**position(0,1))
            assert enter()==uid and toggle.get_attribute('aria-checked')=='true'
            check(**position(0,2))
            leave()
            # Previous hosts ignore the additional header. They use v2 as
            # requested and do not advertise support in their welcome event.
            original=h.social.join
            def old_join(peer,*args):
                peer.patches=2
                status=original(peer,*args)
                if status==200:
                    obj=json.loads(peer.welcome[6:])
                    obj['welcome'].pop('packed',None)
                    peer.welcome=room.social.sse(obj)
                return status
            with patch.object(h.social,'join',old_join):
                assert enter()==uid and not toggle.count()
                check(**position(0,3))
                leave()
            assert enter()==uid and toggle.get_attribute('aria-checked')=='true'
            toggle.tap()
            p.wait_for_function("net.social().packed===false&&!localStorage.getItem('dut.community.motion.v1')")
            check(**position(0,4))
            leave()
            assert not errors,errors
            print('PASS  360px Chromium, live touch switch, precise signed motion, seated study, '
                  'persistence, old-host fallback and opt-out')
        finally:
            p.close()
            actor.close()
            b.close()


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--browser',action='store_true')
    args=parser.parse_args()
    with tempfile.TemporaryDirectory() as temp:
        page=Path(temp)/room.PAGE
        page.write_text('<!doctype html><head><meta charset="utf-8"></head><body></body>',encoding='utf-8')
        writer_check()
        compare(page)
        if args.browser:
            browser_check(page)


if __name__=='__main__':
    main()
