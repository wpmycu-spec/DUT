"""Loopback-only browser exercise for single-player and four real clients.

Run with python -B tests/dorm_browser.py and Playwright + Chromium installed.
Only the outer game menu and renderer use a small shell. The actual room
builder, editable objects, player networking and community host are unmodified.
"""

from __future__ import annotations

import contextlib
import os
from pathlib import Path
import re
import shutil
import sys
import tempfile
import threading

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import room
from community_dorm import ITEMS, COMMON


SHELL = r"""
let indoor='',mode=null,panelKey='',activeScene='walk';
const rooms={dorm:buildDormRoom(B)},walker={x:0,z:0,y:0},messages=[];
let profile=JSON.parse(localStorage.getItem('save')||'null')||
 {name:'新同学',extras:{},spent:0,moments:[]};
function saveProgress(){ localStorage.setItem('save',JSON.stringify(profile)) }
const couponBalance=()=>120-profile.spent;
function spendCoupons(n){ if(n>couponBalance())return false;profile.spent+=n;return true }
function collect(k,id){ if(!profile[k].includes(id))profile[k].push(id) }
const toast=msg=>messages.push(msg);
let snaps=0,chats=0;
const modulesUI={album:{snap:()=>snaps++}};
function openChat(){chats++}
function sectionTop(label,title,action=''){
 return '<header class="spread page-heading"><div><small>'+esc(label)+'</small><h2>'+esc(title)+'</h2></div>'+action+'</header>';
}
let previous='offline';
const net=createCampusNetwork(s=>{
 if(s.state!==previous){previous=s.state;roomiesUI.onStatus(s)}
},()=>{},e=>roomiesUI.onEvent(e));
function closePage(){
 if(panelKey)roomiesUI.unmount();
 dom('panel').hidden=true;dom('page').replaceChildren();panelKey='';
}
function openPage(key='dorm'){
 closePage();panelKey=key;dom('page').innerHTML=roomiesUI.page();
 dom('panel').hidden=false;roomiesUI.mount();
}
function drawActivity(){
 dom('activity').innerHTML=roomiesUI.controls()+'<button data-act="done">退出</button>';
}
function startActivity(a){closePage();mode=a;dom('activity').hidden=false;drawActivity()}
function resetActivity(){
 if(mode){roomiesUI.end();mode=null}
 dom('activity').replaceChildren();dom('activity').hidden=true;
}
function enterRoom(name){
 resetActivity();closePage();indoor=name;
 Object.assign(walker,{x:6300,y:0,z:3.8});
}
function exitRoom(){
 resetActivity();closePage();indoor='';
 Object.assign(walker,{x:-392,y:0,z:-99});
}
function local(){
 let q={room:indoor,...walker,id:'self',name:profile.name,title:'',color:12,extra:0,look:0,yaw:0,action:'idle'};
 roomiesUI.pose(q);return q;
}
function gaze(...p){ if(p.length!==7||!p.every(Number.isFinite))throw Error('invalid camera') }
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-act]');if(!el)return;
 if(el.dataset.act==='done')resetActivity();
 else roomiesUI.action(el.dataset.act,el.dataset.val,el);
});
window.qa={
 prices:Object.fromEntries(Object.entries(dormCatalog).map(([key,[,items]])=>
  [key,Object.fromEntries(items.map(([id,,price])=>[id,price]))])),
 common:dormShared,key:(code,more={})=>roomiesUI.keydown({code,...more}),
 buttons:()=>[snaps,chats],
 name:x=>{profile.name=x;saveProgress()},pose:local,open:()=>openPage(),close:closePage,exit:exitRoom,
 save:()=>({...profile}),messages,seat:()=>roomiesUI.action('dorm-sit'),
 enter:()=>roomiesUI.enter(),stop:resetActivity,dorm:()=>net.social().dorm,id:()=>net.status().id,
 temporary:()=>net.status().temporary,offer:()=>net.status().canJoinGuest,
 joinGuest:()=>net.connectGuest(),online:()=>net.status().online,
 connect:()=>net.connect(),disconnect:()=>net.disconnect(),peers:()=>net.peers(),
 visual:()=>rooms.dorm.visual,
 prints:()=>rooms.dorm.slots.map(q=>[q.picture,q.photoMat,q.tagMat].map(m=>m.map.version)),
 edit:(key,val)=>roomiesUI.action('dorm-'+key,val),
 camera:()=>roomiesUI.view(),active:()=>mode?.kind,
 cycle:async()=>{
  for(const [key,[,options]] of Object.entries(dormCatalog)){
   for(const [id] of options){
    await roomiesUI.action('dorm-preview',key+'.'+id);
    roomiesUI.rotate(.3,.21);roomiesUI.view();
    resetActivity();
   }
  }
 },
};
roomiesUI.initialize();openPage();
setInterval(()=>{roomiesUI.tick(.06);net.update(local(),.06)},60);
"""


@contextlib.contextmanager
def server():
    source = ROOT / "src"
    styles = "\n".join((source / f"{i}.css").read_text(encoding="utf-8") for i in ("base", "roommates"))
    engine = (ROOT / "assets" / "three.min.js").read_text(encoding="utf-8")
    names = ["core", "cycling", "icons", "roommates", "network"]
    modules = "\n".join((source / f"{i}.js").read_text(encoding="utf-8-sig") for i in names)
    script = "!" + engine + ';\n(()=>{"use strict";const WORLD={dem:{h:"",far:""}};\n' + modules + SHELL + "\n})();"
    page = """<!DOCTYPE html><meta charset="UTF-8"><style>""" + styles + """
        #panel {width:min(940px,100vw);height:100vh;background:var(--paper)}
        #page {padding:18px;height:100%;overflow:auto}
        #activity {position:absolute;inset:0}
        </style><div id="panel" hidden><main id="page"></main></div>
        <div id="activity" hidden></div><div id="hud"></div>
        <script>""" + re.sub(r"</script", r"<\\/script", script, flags=re.I) + "</script>"
    with tempfile.TemporaryDirectory() as folder:
        html = Path(folder) / room.PAGE
        html.write_text(page, encoding="utf-8")
        with room.CampusRoom(html, public_world=True, modules=("dorm",)) as host:
            thread = threading.Thread(target=host.serve_forever, args=(.05,), daemon=True)
            thread.start()
            try:
                yield host
            finally:
                host.shutdown()
                thread.join(2)


def click(page, command, value=None):
    selector = f'button[data-act="dorm-{command}"]'
    if value is not None:
        selector += f'[data-val="{value}"]'
    page.locator(selector).first.click()


def shot(page, name):
    if folder := os.getenv("DORM_REVIEW"):
        path = Path(folder)
        path.mkdir(exist_ok=True, parents=True)
        page.screenshot(path=path / (name + ".jpg"), type="jpeg", quality=94)


def width(page):
    assert page.evaluate("document.getElementById('page').scrollWidth<=Math.min(innerWidth,940)+1")


def solo(page):
    assert page.evaluate("qa.prices") == ITEMS
    assert page.evaluate("qa.common") == list(COMMON)
    for w, h in ((320, 680), (390, 820), (736, 370), (940, 663)):
        page.set_viewport_size({"width": w, "height": h})
        for key in ("room", "store", "guests"):
            click(page, "tab", key)
            width(page)
            if w == 390:
                shot(page, f"{key}-{w}")
    click(page, "tab", "room")
    click(page, "switch", "2")
    click(page, "shop")
    click(page, "class", "chair")
    click(page, "preview", "chair.cloud")
    assert page.evaluate("qa.visual().members[2].decor.chair==='cloud' && qa.save().spent===0")
    assert page.evaluate("!qa.key('Enter')&&!qa.key('KeyP')")
    page.evaluate("qa.stop()")
    assert page.evaluate("qa.visual().members[2].decor.chair==='oak'")
    page.evaluate("qa.open()")
    click(page, "preview", "chair.cloud")
    click(page, "place")
    assert page.evaluate("qa.visual().members[2].decor.chair==='cloud' && qa.save().spent===38")
    page.evaluate("qa.stop()")
    page.evaluate("qa.cycle()")
    page.reload()
    page.wait_for_function("!!window.qa")
    assert page.evaluate("qa.save().spent===38 && qa.save().extras.dorm.slot===2")
    click(page, "tab", "room")
    click(page, "enter")
    assert page.evaluate("qa.visual().members[2].decor.chair==='cloud'")
    page.evaluate("qa.seat()")
    assert page.evaluate("qa.pose().action==='sit' && qa.pose().x<6300 && qa.pose().z<0")
    assert page.evaluate("!qa.key('Enter')&&!qa.key('KeyP',{ctrlKey:true})&&qa.key('KeyP')")
    assert page.evaluate("qa.buttons()") == [1, 0]
    for _ in range(3):
        page.evaluate("qa.camera()")
        click(page, "camera")
    page.evaluate("qa.exit()")
    print("PASS  solo furniture, four viewport sizes, preview, reload and sitting cameras")


def shared(pages):
    a, b, c, d, guest = pages
    for i, p in enumerate(pages):
        p.evaluate("i=>qa.name('同学'+i)", i)
        assert p.evaluate("qa.connect()")["ok"]
        p.wait_for_function("!!qa.dorm()")
        p.evaluate("qa.open()")
    click(a, "create")
    a.wait_for_function("!!qa.dorm().home")
    code = a.evaluate("qa.dorm().home.code")
    for i, p in enumerate([b, c, d], 1):
        p.set_viewport_size({"width": 390, "height": 800})
        if i == 1:
            shot(p, "checkin")
        width(p)
        p.locator("#rm-code").fill(code)
        click(p, "desire", i)
        click(p, "request")
        a.wait_for_function("qa.dorm().inbox.length===1")
        click(a, "tab", "inbox")
        click(a, "accept")
        p.wait_for_function("!!qa.dorm().home")
    for p in [a, b, c, d]:
        click(p, "tab", "room")
        click(p, "enter")
        p.wait_for_function("qa.pose().room==='dorm'")
    a.wait_for_function("qa.peers().length===3")
    a.wait_for_function("qa.save().moments.includes('roomie')")
    a.evaluate("qa.open()")
    shot(a, "together")
    click(a, "tab", "store")
    click(a, "class", "rug")
    click(a, "decide", "rug.garden")
    click(a, "place", "rug.garden")
    d.wait_for_function("qa.visual().decor.rug==='garden'")
    assert a.evaluate("qa.dorm().balance===80 && qa.save().spent===38")
    for p in [a, b, c, d]:
        p.evaluate("qa.seat()")
        p.wait_for_function("qa.pose().action==='sit'")
    assert len({tuple(p.evaluate("[qa.pose().x,qa.pose().z]")) for p in [a, b, c, d]}) == 4
    a.wait_for_function("qa.dorm().home.reunions===1")
    assert a.evaluate("!qa.key('Enter',{repeat:true})&&qa.key('Enter')&&qa.key('KeyP')")
    assert a.evaluate("qa.buttons()") == [2, 1]
    versions = b.evaluate("qa.prints()")
    for p in [a, b, c, d]:
        p.evaluate("qa.edit('turn')")
    b.wait_for_function("qa.visual().members.every(m=>m.turned)")
    assert b.evaluate("qa.prints()") == versions, "turning chairs repainted the wall graphics"
    for p in [a, b, c, d]:
        assert p.evaluate("(qa.pose().x-6300)*Math.sin(qa.pose().yaw)<0")
        p.evaluate("qa.camera()")
    assert code not in str(a.evaluate("qa.save()"))
    a.evaluate("qa.stop()")
    a.evaluate("qa.open()")
    click(a, "tab", "guests")
    click(a, "invite", guest.evaluate("qa.id()"))
    guest.wait_for_function("qa.dorm().inbox.length===1")
    click(guest, "tab", "inbox")
    click(guest, "accept")
    click(guest, "visit")
    # The first visible poses and the social snapshot are independent messages.
    guest.wait_for_function("qa.peers().length===4 && !!qa.dorm().visit")
    assert guest.evaluate("qa.pose().room==='dorm' && !qa.dorm().visit.code")
    click(a, "revoke")
    guest.wait_for_function("qa.pose().room===''")
    temporary(a)
    for p in pages:
        p.evaluate("qa.disconnect()")
    print("PASS  four residents, one visitor, consent, common purchases, temporary identity and revocation")


def temporary(a):
    """Never strand one of four permanent seats by joining in a second tab."""
    tab = a.context.new_page()
    try:
        tab.set_default_timeout(15000)
        tab.goto(a.url)
        tab.wait_for_function("!!window.qa")
        assert tab.evaluate("qa.connect()")["ok"]
        # A second tab may only join as a visible, temporary visitor after
        # explicit consent. It must never inherit the permanent bed.
        tab.wait_for_function("qa.offer()")
        assert tab.evaluate("!qa.online() && !qa.temporary() && !qa.dorm()?.home")
        assert tab.evaluate("qa.joinGuest()")["ok"]
        tab.wait_for_function("qa.temporary() && qa.online() && !!qa.dorm()")
        tab.evaluate("qa.open()")
        assert not tab.locator('[data-act="dorm-create"]').count()
        assert not tab.locator('[data-act="dorm-request"][data-val="join"]').count()
        assert tab.locator('[data-act="dorm-request"][data-val="visit"]').count() == 1
        tab.evaluate("qa.edit('create')")
        assert tab.evaluate("!qa.dorm().home && qa.messages.at(-1).includes('长期保留')")
        assert a.evaluate("!qa.temporary() && qa.dorm().home.members.length===4")
        tab.evaluate("qa.disconnect()")
    finally:
        tab.close()


def main():
    with server() as host, sync_playwright() as pw:
        chrome = shutil.which("chromium")
        browser = pw.chromium.launch(headless=True, executable_path=chrome)
        pages = []
        errors = []
        try:
            for i in range(5):
                page = browser.new_context(viewport=dict(width=940, height=670)).new_page()
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.set_default_timeout(15000)
                page.goto(host.url)
                if errors:
                    raise RuntimeError(errors)
                page.wait_for_function("!!window.qa")
                pages.append(page)
                if i == 0:
                    solo(page)
            shared(pages)
            assert not errors, errors
        except Exception:
            print("Page errors", errors)
            for i, p in enumerate(pages):
                print(i, p.evaluate("qa.messages.slice(-5)"))
                shot(p, f"failure-{i}")
            raise
        finally:
            browser.close()


if __name__ == "__main__":
    main()
