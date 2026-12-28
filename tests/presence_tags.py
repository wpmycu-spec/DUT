"""Offline Chromium regression for labels, public beacons and crowd controls.

Run python -B tests/presence_tags.py. Uses the same private stopped-clock
build as session_browser.py. The network directory and collision samples are
synthetic. Camera projection, visibility checks, DOM, taps and cards are real.
"""
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

from session_browser import private_build, view


FIXTURE = """
profile.name='检验';profile.audio=false;profile.still=false;profile.quality=0;
applyQuality();paintEntry();profile.enrolled=true;enterGame('fresh');tickTest(1,50);
(()=>{
 const status=net.status(),social=net.social();
 net.status=()=>({...status,id:'localstudent',online:true,state:'online',count:120});
 updateHUD(true);renderChatDock();dom('tutorial').hidden=true;dom('messages').replaceChildren();
 camera.position.set(450,-1,450);camera.lookAt(450,-1,300);camera.updateMatrixWorld();
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
 window.crowd=n=>{
   const people=Array.from({length:n},(_,i)=>({id:'student'+i,name:'大工'+i,title:'',color:0,online:true}));
   const beacons=Object.fromEntries(people.map(({id})=>[id,[450,-3.1,330]]));
   const s={...social,enabled:true,people,beacons,openVisits:people.map(p=>p.id)};
   net.social=()=>s;net.peers=()=>[];
   nextTagTest=0;
   return s
 };
 window.boxes=()=>tagList.map(({id,sx,sy,bottom,group})=>{
   const b=nameNodes.get(id).b,r=b.getBoundingClientRect(),y=(sy+bottom)/2;
   return [id,sx,y,group?Number(b.textContent.slice(1)):1,
     document.elementFromPoint(sx,y)?.closest('button')===b&&
     Math.abs(r.x+r.width/2-sx)<1&&Math.abs(r.y+r.height/2-y)<1&&
     r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&(!group||b.scrollWidth<=b.clientWidth+1)]
 });
 window.pickPresence=group=>{
   const t=tagList.find(b=>!!b.group===group);
   return pickStudent(t.sx,(t.sy+t.bottom)/2)
 };
})()
"""


def exercise(page, url, touch):
    def js(expr):
        return page.evaluate("expr=>window.sessionEval(expr)", expr)

    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("**/*", lambda r: r.continue_() if r.request.url.startswith((url, "data:", "blob:")) else r.abort())
    page.goto(url, timeout=120000)
    page.wait_for_function("window.gameStarted||!document.getElementById('fatal').hidden", timeout=120000)
    js(FIXTURE)
    assert js("touched") == touch
    jitter = js("""(()=>{
      const s=crowd(1),point=s.beacons.student0;
      const p={...s.people[0],room:myRoomId(),x:450,y:-3.1};
      const old=[passable,floorAt,avatars.top];
      let wall=false,checks=0;
      net.peers=()=>[p];avatars.top=()=>-1.19;
      floorAt=()=>-5;passable=()=>{checks++;return !wall};
      const frame=d=>{p.z=point[2]=450-d;refreshTags();return nameNodes.get(p.id)?.b};
      const b=frame(45.99),observer=new MutationObserver(()=>{});
      observer.observe(dom('overhead'),{childList:true,subtree:true});
      let flips=0,previous=b.className;
      for(let i=1;i<8;i++){
        const current=frame(i%2?46.01:45.99).className;
        if(current!==previous)flips++;
        previous=current
      }
      const rebuilds=observer.takeRecords().length;observer.disconnect();
      const ease=getComputedStyle(b).transitionDuration;
      const modes=[48.01,47.99,46.01,45.99].map(d=>frame(d).classList.contains('distant'));
      wall=true;nextTagTest=0;frame(45.99);
      const hidden=b.hidden&&!tagList.length&&!pickStudent(innerWidth/2,innerHeight/2);
      nextTagTest=Infinity;checks=0;
      for(let i=0;i<60;i++)frame(46.01);
      const repeats=checks;
      wall=false;nextTagTest=0;frame(46.01);
      const back=!b.hidden&&tagList.length===1;
      s.people=[];frame(45.99);
      const stale=nameNodes.size;
      [passable,floorAt,avatars.top]=old;
      return {flips,rebuilds,ease,modes,hidden,repeats,back,stale}
    })()""")
    assert jitter == dict(flips=0, rebuilds=0, ease="0s", modes=[True, True, True, False],
                          hidden=True, repeats=0, back=True, stale=0), jitter

    # Directory entries alone cannot grant a beacon, including inside a count.
    filtered = js("""(()=>{
      const s=crowd(22);
      s.team=[s.people[0]];s.friends=[s.people[1]];
      s.people[0].invisible=true;s.people[1].online=false;
      s.blocked=[s.people[2]];s.openVisits.splice(3,1);
      delete s.beacons.student4;s.beacons.student5[0]=NaN;
      s.beacons.student6[2]=510;s.beacons.student7[0]=1200;
      s.people.splice(8,1);s.people.push(s.people.at(-1));
      refreshTags();const a=boxes();
      const results=[];
      for(const mutate of [()=>s.invisible=true,()=>profile.showTags=false,()=>indoor='dorm',
                           ()=>displayOff=true,()=>s.openVisits=[],()=>s.beacons={}]){
        s.invisible=displayOff=false;indoor='';profile.showTags=true;
        s.openVisits=s.people.map(p=>p.id);mutate();refreshTags();
        results.push(nameNodes.size+tagList.length)
      }
      return [a,results]
    })()""")
    assert sum(b[3] for b in filtered[0]) == 13 and not any(filtered[1]), filtered
    assert all(int(b[0].lstrip("+")[7:]) >= 9 for b in filtered[0]), filtered

    sparse = js("""(()=>{
      const s=crowd(3);
      s.beacons.student1[0]-=15;s.beacons.student2[0]+=15;
      refreshTags();return boxes()
    })()""")
    assert len(sparse) == 3 and all(b[3] == 1 and b[4] for b in sparse), sparse

    friends = js("""(()=>{
      const s=crowd(119);
      s.team=s.people.slice(110,115);s.friends=s.people.slice(115,118);
      refreshTags();return boxes()
    })()""")
    assert {b[0] for b in friends if b[3] == 1} == {f"student{i}" for i in range(110, 118)}, friends
    assert all(b[4] for b in friends) and sum(b[3] for b in friends) == 119, friends

    first, repeated, cost = js("""(()=>{
      crowd(0);refreshTags();
      const s=crowd(119);
      s.team=[s.people[118]];s.friends=[s.people[117]];
      s.beacons.student118[2]=250;s.beacons.student117[2]=270;
      refreshTags();const before=boxes();
      s.people.reverse();
      for(let i=0;i<8;i++){
        s.beacons.student0[2]=330+(i%2?.01:-.01);refreshTags()
      }
      const after=boxes(),ms=[];
      for(let r=0;r<5;r++){
        const start=performance.now();
        for(let i=0;i<60;i++)refreshTags();
        ms.push((performance.now()-start)/60)
      }
      return [before,after,ms.sort((a,b)=>a-b)[2]]
    })()""")
    assert first == repeated, (first, repeated)
    assert [b[0] for b in first[:2]] == ["student118", "student117"], first
    assert len(first) == (4 if touch else 6) and all(b[4] for b in first), first
    assert sum(b[3] for b in first) == 119, first
    # Direct buttons and canvas/pointer lock must agree about the action.
    for group in (True, False):
        for canvas in (False, True):
            js("socialTab='friends';socialFilter='不存在';nextTagTest=0;refreshTags()")
            if canvas:
                assert js("pickPresence(" + str(group).lower() + ")")
            else:
                el = page.locator("#overhead .tag-count" if group else '#overhead [data-val="student118"]')
                if touch:
                    el.tap(timeout=5000)
                else:
                    rect = el.bounding_box()
                    page.mouse.move(rect["x"] + rect["width"]/2, rect["y"] + rect["height"]/2)
                    page.mouse.down()
                    # A pressed button must not scale its screen-space translation.
                    assert js("boxes().every(b=>b[4])")
                    page.mouse.up()
            if group:
                assert js("panelKey==='online'&&socialTab==='world'&&!socialFilter")
                assert page.locator("#peopleList .person-row").count() == 119
            else:
                assert js("panelKey==='contact'&&socialFocus==='student118'")
            js("closePage()")
    assert not errors, errors
    assert js("dom('fatal').hidden")
    print(f"PASS {page.viewport_size}: 0 flips, 0 rebuilds, 0 repeated wall checks, "
          f"13/13 eligible, 119 peers -> {len(first)} buttons, "
          f"median {cost:.3f} ms per refresh, contact and full roster", flush=True)


def main():
    with TemporaryDirectory() as folder, sync_playwright() as pw:
        file = Path(folder) / "presence.html"
        private_build(file, False)
        server, url = view.local_preview(file)
        try:
            browser = view.launch(pw, "cpu")
            for w, h, touch in [(390, 844, True), (740, 360, True), (1360, 820, False)]:
                page = browser.new_page(viewport=dict(width=w, height=h), has_touch=touch,
                                        is_mobile=touch, reduced_motion="no-preference")
                exercise(page, url, touch)
                page.close()
            browser.close()
        finally:
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    main()
