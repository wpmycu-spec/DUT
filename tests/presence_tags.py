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


def moving_friends(page, js):
    # Only the three consenting markers and the heading change. The stationary
    # background must not be rebuilt. Withdrawal must erase every peer pixel.
    counts = js("""(()=>{
      const s=crowd(3),yaw=walker.yaw,draw=mapDraw,c=dom('radar'),original=net.peers;
      const peers=s.people.map((p,i)=>({...p,room:'',x:walker.x+35,z:walker.z+20*i}));
      let paints=0;
      mapDraw=(...args)=>{paints++;return draw(...args)};
      try{
        stillRadar=null;paintMini();
        const base=c.toDataURL();
        s.people=s.people.map(p=>({...p,canMeet:true}));
        net.peers=()=>peers;
        for(let i=0;i<120;i++){
          walker.yaw+=.01;peers[0].x-=.051;paintMini();
          if(radarDots.length!==9)throw Error('missing shared marker')
        }
        walker.yaw=yaw;paintMini();
        const shown=c.toDataURL()!==base;
        s.people=s.people.map(p=>({...p,canMeet:false}));paintMini();
        return [paints,shown,!radarDots.length&&c.toDataURL()===base]
      }finally{
        mapDraw=draw;net.peers=original;walker.yaw=yaw;paintMini()
      }
    })()""")
    assert counts == [1, True, True], counts
    # The canvas can change CSS size independently of the viewport.
    for width in [87, 118, 0]:
        js(f"dom('radar').style.width={repr(str(width)+'px' if width else '')}")
        page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))")
        assert js("paintMini();stillRadar.width===dom('radar').clientWidth")


def roster_controls(page, js, touch):
    js("crowd(3);socialTab='world';socialFilter='';openPage('online')")
    query = page.locator('#peopleQuery')
    query.fill('大工1')
    counts = js("""(()=>{
      const render=peopleList,field=dom('peopleQuery');
      let n=0;
      peopleList=rows=>{n++;return render(rows)};
      try{
        net.social().people[1].activity='打球';socialDirty=true;
        for(let i=0;i<8;i++){communityTick=0;refreshCommunity()}
        return [n,field===document.activeElement,field.value,dom('peopleList').textContent.includes('打球')]
      }finally{peopleList=render}
    })()""")
    assert counts == [1, True, "大工1", True], counts
    row = page.locator("#peopleList button.person-row")
    row.focus()
    assert js("communityTick=0;refreshCommunity();document.activeElement?.dataset.val==='student1'")
    query.focus()
    js("communityTick=0;socialDirty=true;refreshCommunity()")
    row.scroll_into_view_if_needed()
    rect = row.bounding_box()
    x, y = rect["x"]+rect["width"]/2, rect["y"]+rect["height"]/2
    if touch:
        session = page.context.new_cdp_session(page)
        session.send('Input.dispatchTouchEvent', dict(type='touchStart', touchPoints=[dict(x=x, y=y)]))
    else:
        page.mouse.move(x, y)
        page.mouse.down()
    js("communityTick=0;socialDirty=true;refreshCommunity()")
    if touch:
        session.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[]))
        session.detach()
    else:
        page.mouse.up()
    page.wait_for_function("sessionEval(\"panelKey==='contact'&&socialFocus==='student1'\")", timeout=5000)
    js("closePage();socialFilter=''")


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
    moving_friends(page, js)
    roster_controls(page, js, touch)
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
      // Before the model is ready a public beacon must not replace the
      // occluded name. Also cross the 46 m threshold while still waiting.
      wall=true;avatars.top=()=>undefined;
      const waiting=[10,45.99,46.01].every(d=>!frame(d)&&!tagList.length);
      avatars.top=()=>-1.19;nextTagTest=Infinity;
      const covered=frame(46.08)?.hidden&&!tagList.length;
      s.people=[];frame(45.99);
      const stale=nameNodes.size;
      [passable,floorAt,avatars.top]=old;
      return {flips,rebuilds,ease,modes,hidden,repeats,back,waiting,covered,stale}
    })()""")
    assert jitter == dict(flips=0, rebuilds=0, ease="0s", modes=[True, True, True, False],
                          hidden=True, repeats=0, back=True, waiting=True, covered=True, stale=0), jitter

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

    # Projections straddling a marker column still need separate tap targets.
    across = js("""(()=>{
      const s=crowd(2),step=touched?40:32,x=Math.floor(innerWidth/2/step)*step;
      for(let i=0;i<2;i++){
        const p=s.beacons[s.people[i].id];
        p[0]=450+((x+2*i-1)*2/innerWidth-1)*120/camera.projectionMatrix.elements[0]
      }
      refreshTags();return boxes()
    })()""")
    assert len(across) == 2 and all(b[4] for b in across), across
    assert max(abs(across[0][i] - across[1][i]) for i in (1, 2)) >= (40 if touch else 32), across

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
          f"median {cost:.3f} ms per refresh, radar privacy, search, hold and tap", flush=True)


def main():
    with TemporaryDirectory() as folder, sync_playwright() as pw:
        file = Path(folder) / "presence.html"
        private_build(file, False)
        server, url = view.local_preview(file)
        try:
            browser = view.launch(pw, "cpu")
            for w, h, touch in [(844, 390, True), (740, 360, True), (1360, 820, False)]:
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
