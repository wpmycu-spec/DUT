"""Local-only browser acceptance of the focus extension.

Run python -B tests/focus_browser.py with Playwright and Chromium installed.
Uses the real room geometry, focus module, networking and an isolated SQLite
database. The lightweight shell below replaces only the rest of the game.
It creates no WebGL context and never connects to an external service.
"""
import contextlib
from pathlib import Path
import re
import shutil
import sys
import tempfile
import threading
import time

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import room


SHELL = r"""
const thinDevice=innerWidth<760;
let rooms=buildRooms(B),indoor='',walker={x:0,y:0,z:0},mode=null,panelKey='',activeScene='walk';
let creator=null,displayOff=false,localSaves=true;
let profile=JSON.parse(localStorage.getItem('save')||'null')||
 {name:'学生',selfStudy:0,enrolled:true,kp:0,focusCount:0,focusEarned:[],extras:{}};
const saveProgress=()=>localStorage.setItem('save',JSON.stringify(profile));
const points=n=>{profile.kp+=n;saveProgress()};
const collect=()=>true, toast=()=>{};
let studyEvents=0;
const modulesUI={day:{event(kind){
 if(kind!=='focus')throw Error('Wrong day activity '+kind);
 studyEvents++;
}}};
const sectionTop=(label,title,action='')=>'<div>'+esc(label)+esc(title)+action+'</div>';
const net=createCampusNetwork(s=>focusUI.onStatus(s),()=>{},e=>focusUI.onEvent(e));
function closePage(){
 if(panelKey==='focus')focusUI.unmount();
 dom('panel').hidden=true;dom('page').replaceChildren();panelKey='';
}
function openPage(key){
 if(panelKey==='focus')focusUI.unmount();
 panelKey=key;dom('page').innerHTML=focusUI.page();dom('panel').hidden=false;focusUI.mount();
}
function drawActivity(){
 dom('activity').innerHTML='<button data-act="leave">退出</button>'+focusUI.controls();
}
function startActivity(a){closePage();mode=a;dom('activity').hidden=false;drawActivity()}
function resetActivity(){
 if(mode){focusUI.end();mode=null}
 dom('activity').replaceChildren();dom('activity').hidden=true;
}
function placeWalker(x,z,yaw){walker={x,y:floorAt(x,z),z,yaw}}
function gaze(x,y,z,u,v,w,fov){
 camera.position.set(x,y,z);camera.lookAt(u,v,w);camera.fov=fov;
 camera.updateProjectionMatrix();camera.updateMatrixWorld();
}
function enterRoom(room){
 resetActivity();closePage();indoor=room;placeWalker(rooms[room].x,rooms[room].z,0);
}
function local(){
 let q={room:indoor,...walker,id:'self',name:profile.name,title:'',color:12,extra:0,look:0,yaw:walker.yaw||0,action:'idle'};
 focusUI.pose(q);return q;
}
let advance=0;const absolute=Date.now;Date.now=()=>absolute()+advance*1000;
document.body.addEventListener('click',e=>{
 const el=e.target.closest('[data-act]');if(!el)return;
 if(el.dataset.act==='leave')resetActivity();else focusUI.action(el.dataset.act,el.dataset.val,el);
});
window.qa={
 pose:local,
 entrances:()=>{
  // enterRoom starts in first person. Check each standing eye height against
  // conservative bounds of the room primitives, including every static NPC.
  // Use the actual floor at the door (the classroom rear landing is raised).
  let views=0;
  for(const [id,room] of Object.entries(rooms)){
   const {x,z,yaw}=room,y=floorAt(x,z);
   if(!passable(x,z,.38,y))throw Error('doorway blocked '+id);
   const rays=studentDyes.height.map(h=>new T.Ray(V3(x,y+1.663*h/165,z),
    V3(Math.sin(yaw),Math.tan(-.038),-Math.cos(yaw)).normalize()));
   views+=rays.length;
   if(room.seats?.some(s=>dist2(s.x,s.z,x,z)<1.44))throw Error('chair at entry '+id);
   const mat=new T.Matrix4(),bounds=new T.Box3(),hit=V3();
   let count=0;
   for(const [key,q] of batches){
    if(!key.startsWith(batchKey(x,z)+'/'))continue;
    const size=q.kind==='b'?V3(.5,.5,.5):q.kind.startsWith('c:')?V3(1,.5,1):V3(1,1,1);
    const local=new T.Box3(size.clone().negate(),size);
    for(let i=0;i<q.m.length;i+=16){
     bounds.copy(local).applyMatrix4(mat.fromArray(q.m,i));
     count++;
     for(const ray of rays){
      if(bounds.distanceToPoint(ray.origin)<.72||
        ray.intersectBox(bounds,hit)&&hit.distanceTo(ray.origin)<2)throw Error('blocked view '+id+' '+key);
     }
    }
   }
   if(!count)throw Error('missing interior '+id);
  }
  return views;
 },
 cycle:()=>{
  const groups=entityGroups.filter(g=>g.name.startsWith('凌水 · '));
  const byId=new Map(groups.map(g=>[g.name.slice('凌水 · '.length),g]));
  const lazy=new Map(),monitored=[];
  for(const group of groups){
   const art=new Set();
   group.traverse(o=>{
    if(o.material?.isMeshBasicMaterial&&!o.material.map&&!o.material.toneMapped)art.add(o.material);
    if(o.geometry)monitored.push(o.geometry.getAttribute('position'));
    if(o.instanceMatrix)monitored.push(o.instanceMatrix);
    if(o.material?.map)monitored.push(o.material.map);
   });
   lazy.set(group,art);
  }
  let t=0;
  const frame=(key='',season=0)=>{
   const ctx={indoor:key,x:rooms[key]?.x||0,z:0,season,night:season*.31};
   t+=.25;
   for(const update of ticks)update(t,.25,ctx);
   scene.updateMatrixWorld(true);
   for(const root of groups){
    const present=byId.get(key)===root;
    if(!!root.parent!==present||root.visible!==present)throw Error('inactive root '+key+' '+root.name);
   }
  };
  for(const seq of [Object.keys(rooms),Object.keys(rooms).reverse()]){
   for(const key of seq){
    frame(key);frame(key,2);
    const art=lazy.get(byId.get(key));
    if(!art?.size||[...art].some(m=>!m.map||m.map.image.width<2))throw Error('empty art '+key);
   }
   frame();
   const floors=[...lazy.values()].filter(a=>[...a][0].map);
   if(floors.length>(thinDevice?0:2))throw Error('stale room textures');
   const snapshot=monitored.map(m=>m.version);
   for(let i=0;i<120;i++)frame('',i%4);
   if(monitored.some((m,i)=>m.version!==snapshot[i]))throw Error('outdoor update');
  }
  return {groups:groups.length,ticks:ticks.length,thinDevice};
 },
 studyEvents:()=>studyEvents,
 state:()=>({kp:profile.kp,count:profile.focusCount,ledger:profile.focusEarned.length}),
 returnNow:()=>{const offers=[];focusUI.offers((s,i,p,fn)=>offers.push(fn));offers[0]()},
 advance:d=>{advance+=d;document.dispatchEvent(new Event('visibilitychange'))},
 open:()=>openPage('focus'),
 connect:()=>net.connect(),disconnect:()=>net.disconnect(),
 people:()=>net.social().people,requests:()=>net.social().inbox,study:()=>net.social().study,
 friends:()=>net.social().friends,friend:()=>net.act('friend',{target:net.social().people[0].id}),
 accept:()=>net.act('respond',{id:net.social().inbox[0].id,accept:true}),
 peers:()=>focusUI.peers(net.peers().filter(p=>p.room===indoor)),
 hide:invisible=>net.act('privacy',{invisible}),
 seats:async()=>{
  let count=0;
  for(const room of ['read','lingread','future']){
   enterRoom(room);
   const seen=new Set();
   for(const [index,spot] of rooms[room].seats.entries()){
    openPage('focus');
    focusUI.action('focus-seat',String(index+1));
    await focusUI.action('focus-start');
    const p=local(),key=p.x+' '+p.z;
    if(!p.studying||p.action!=='sit'||seen.has(key)||spot.id!==index+1||
       p.x!==spot.x||p.y!==spot.y||p.z!==spot.z||p.yaw!==spot.yaw||
       !passable(walker.x,walker.z,.36,p.y)||Math.abs(p.y-walker.y)>.12||
       dist2(p.x,p.z,walker.x,walker.z)>3.1)throw Error(room+' '+spot.id);
    if(!focusUI.view())throw Error('no student in view');
    focusUI.action('focus-camera');
    focusUI.action('focus-camera');
    for(const aspect of [.435,.73,1,1.26,1.778]){
     camera.aspect=aspect;
     if(focusUI.view()!==false)throw Error('book camera');
     // Project all four outside corners of the open notes. Leave room
     // below the page for the live controls and above it for the timer.
     const gallery=room==='lingread'&&spot.id>18;
     const d=room==='lingread'&&!gallery?.462:.449;
     for(const x of [-.201,.201])for(const z of [-.134,.134]){
      const corner=V3(x,gallery?.874:.883,d+z).applyAxisAngle(Yaxis,p.yaw)
        .add(V3(p.x,p.y,p.z)).project(camera);
      if(Math.abs(corner.x)>.97||Math.abs(corner.y)>.68||Math.abs(corner.z)>1)
       throw Error('page clipped '+room+' '+spot.id+' '+aspect);
     }
    }
    seen.add(key);++count;
    await focusUI.action('focus-stop');
   }
  }
  return count;
 }
};
focusUI.initialize();openPage('focus');
setInterval(()=>{focusUI.tick();net.update(local(),.06)},60);
"""


@contextlib.contextmanager
def server():
    src = ROOT / "src"
    styles = "\n".join((src / name).read_text(encoding="utf-8") for name in ("base.css", "focus.css"))
    library = (ROOT / "assets" / "three.min.js").read_text(encoding="utf-8")
    names = ("core", "cycling", "avatar", "west", "life", "rooms", "fifth", "icons", "focus", "network")
    source = "\n".join((src / (name + ".js")).read_text(encoding="utf-8-sig") for name in names)
    script = "!" + library + ';\n(()=>{"use strict";const WORLD={dem:{h:"",far:""}};\n' + source + SHELL + "\n})();"
    page = """<!DOCTYPE html><meta charset="UTF-8"><style>""" + styles + """
        #panel {width:min(940px,100vw);height:100vh;overflow:auto;background:var(--paper)}
        #page {padding:18px}
        #activity {position:absolute;inset:0}
        </style><div id="panel" hidden><main id="page"></main></div>
        <div id="activity" hidden></div><div id="hud"></div>
        <script>""" + re.sub(r"</script", r"<\\/script", script, flags=re.I) + "</script>"
    with tempfile.TemporaryDirectory() as base:
        path = Path(base) / room.PAGE
        path.write_text(page, encoding="utf-8")
        with room.CampusRoom(path, public_world=True, modules=("study",)) as host:
            worker = threading.Thread(target=host.serve_forever, kwargs=dict(poll_interval=.05), daemon=True)
            worker.start()
            try:
                yield host
            finally:
                host.shutdown()
                worker.join(2)


def click(page, action, value=None):
    selector = f'button[data-act="focus-{action}"]'
    if value is not None:
        selector += f'[data-val="{value}"]'
    page.locator(selector).first.click()


def solo(p):
    for w, h in [(320, 690), (393, 828), (740, 414), (1280, 800)]:
        p.set_viewport_size(dict(width=w, height=h))
        for key in ("lingread", "read"):
            click(p, "room", key)
            assert p.evaluate("document.querySelector('#panel').scrollWidth<=Math.min(940,innerWidth)+1")
    assert p.evaluate("qa.seats()") == 118
    p.evaluate("qa.open()")
    click(p, "seat", 17)
    click(p, "start")
    assert p.evaluate("qa.pose().studying")
    p.reload()
    p.wait_for_function("!!window.qa")
    click(p, "enter")
    click(p, "start")
    p.evaluate("qa.advance(1450)")
    assert p.evaluate("qa.state().kp===0 && qa.pose().studying && qa.studyEvents()===0")
    p.evaluate("qa.advance(55)")
    assert p.evaluate("qa.state()") == {"kp": 16, "count": 1, "ledger": 1}
    assert p.evaluate("qa.studyEvents()") == 1
    p.reload()
    p.wait_for_function("!!window.qa")
    assert p.evaluate("qa.state().kp") == 16
    click(p, "enter")
    click(p, "start")
    click(p, "confirm")
    click(p, "stop")
    p.evaluate("qa.advance(1600)")
    assert p.evaluate("qa.state().kp") == 16
    print("PASS  118 chairs, five camera aspects, height and exit checks, mobile layout, offline resume and cancel")


def both(p, q, host):
    for client in (p, q):
        assert client.evaluate("qa.connect()")["ok"]
        client.wait_for_function("!!qa.study()")
    p.wait_for_function("qa.people().length===1")
    assert p.evaluate("qa.friend()")["ok"]
    q.wait_for_function("qa.requests().length===1")
    assert q.evaluate("qa.accept()")["ok"]
    p.wait_for_function("qa.friends().length===1")
    click(p, "enter")
    click(p, "seat", 17)
    click(p, "start")
    p.wait_for_function("qa.pose().studying")
    q.wait_for_function("qa.study().busy.read.length===1")
    assert q.evaluate("qa.study().busy.read[0][1]===''")
    click(p, "friends")
    click(p, "invite")
    q.wait_for_function("qa.study().inbox.length===1")
    assert q.locator('[data-act="focus-beside"]').count() == 0
    click(q, "join")
    q.wait_for_function("qa.study().busy.read[0][1].length>0")
    click(q, "seat", 36)
    click(q, "beside", 17)
    assert q.locator('[data-act="focus-seat"][aria-pressed=true]').get_attribute("data-val") in ("16", "18")
    click(q, "start")
    for client in (p, q):
        client.wait_for_function("qa.pose().studying && qa.peers().filter(x=>x.studying).length===1")
    assert abs(p.evaluate("qa.pose().x") - q.evaluate("qa.pose().x")) < 1.10
    assert p.evaluate("qa.hide(true)")["ok"]
    q.wait_for_function("qa.study().busy.read.some(a=>a[0]===17 && a[1]==='') && !qa.peers().length")
    assert p.evaluate("qa.hide(false)")["ok"]
    q.wait_for_function("qa.peers().some(x=>x.studying)")
    # An invitation must not take priority over returning to one's own
    # chair in the short grace period after leaving the reading view.
    click(q, "friends")
    click(q, "invite")
    p.wait_for_function("qa.study().inbox.length===1")
    p.locator('[data-act="leave"]').click()
    p.evaluate("qa.returnNow()")
    assert p.evaluate("qa.pose().studying")
    p.locator('[data-act="leave"]').click()
    q.wait_for_function("qa.study().busy.read.length===1")
    p.evaluate("qa.open()")
    click(p, "seat", 28)
    click(p, "start")
    p.wait_for_function("qa.pose().studying && qa.study().mine.seat===28")
    q.wait_for_function("qa.study().busy.read.some(([n,id])=>n===28 && id)")
    ticket = p.evaluate("qa.study().mine.id")
    p.evaluate("qa.disconnect()")
    q.wait_for_function("qa.study().busy.read.some(([n,id])=>n===28 && !id)")
    click(p, "reconnect")
    p.wait_for_function("qa.study()?.mine?.id")
    assert p.evaluate("qa.study().mine.id") == ticket
    p.wait_for_function("document.querySelector('.focus-live')?.textContent.includes('在线自习')")
    # A large clock jump while disconnected cannot grant the online reward.
    # It only clears the local waiting screen, leaving the host receipt intact.
    q.evaluate("qa.disconnect();qa.advance(1600)")
    assert q.evaluate("!qa.pose().studying && qa.state().kp===0 && qa.studyEvents()===0")
    assert q.evaluate("qa.connect()")["ok"]
    q.wait_for_function("qa.study()?.mine?.id")
    # Advance only this temporary database to exercise delivery and ACKs.
    with host.gate:
        plugin = host.social.extensions["study"]
        now = time.time()
        plugin.sql("UPDATE study_active SET start=?,due=?", (now - 1500, now))
        plugin.tick(now)
    for client in (p, q):
        client.wait_for_function("qa.state().kp===16 && qa.study().done.length===0")
        assert client.evaluate("qa.state()") == {"kp": 16, "count": 1, "ledger": 1}
    assert not host.social._errors
    print("PASS  two independent browsers, invitation, privacy, release, reconnect and both receipts")


def run():
    errors = []
    with server() as host, sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=shutil.which("chromium"), headless=True,
                                            args=["--disable-gpu", "--disable-dev-shm-usage"])

        def client(width=1280):
            p = browser.new_context(viewport={"width": width, "height": 780}).new_page()
            p.set_default_timeout(18000)
            p.on("pageerror", lambda e: errors.append(str(e)))
            p.goto(host.url)
            p.wait_for_function("!!window.qa")
            return p

        try:
            standalone = client(393)
            assert standalone.evaluate("qa.entrances()") == 16 * 8
            assert standalone.evaluate("qa.cycle()") == {"groups": 16, "ticks": 1, "thinDevice": True}
            solo(standalone)
            standalone.context.close()
            first = client()
            assert first.evaluate("qa.entrances()") == 16 * 8
            print("PASS  16 first-person entry views, eight eye heights, desktop and compact")
            assert first.evaluate("qa.cycle()") == {"groups": 16, "ticks": 1, "thinDevice": False}
            print("PASS  two visits to 16 interiors, desktop and compact texture release, no idle animation")
            both(first, client(), host)
        finally:
            browser.close()
    assert not errors, errors


if __name__ == "__main__":
    run()
