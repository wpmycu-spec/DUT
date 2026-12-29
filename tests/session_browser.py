"""Chromium integration tests of the full application.

Run python -B tests/session_browser.py [--webgl] [--output DIRECTORY].
A private build exposes test actions and steps the clock. Models, DOM controls,
saves, activities, collision, network handlers and input bindings are retained.
The fast path skips 3D painting. The optional --webgl renders selected frames.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import build
import view


def private_build(file: Path, webgl: bool):
    build.build(False, dest=file)
    page = file.read_text(encoding='utf-8')
    # The production entry point does not include these hooks. No test API is
    # exposed on a public world. Bind the local test only to loopback.
    assert page.count('startCampus().catch') == 1
    # A synchronous test clock cannot wait on GPU fences. The untouched
    # release browser tests exercise the live, asynchronous entry sequence.
    page = page.replace('const enabled=!!(gl&&gl.fenceSync&&renderer.compile);',
                        'const enabled=false;')
    page = page.replace('requestAnimationFrame(sceneLoop)', 'void 0')
    page = page.replace('startCampus().catch', """
    window.sessionEval=code=>eval(code);
    window.sessionTime=0;window.testDraw=false;
    window.tickTest=(n=1,ms=25)=>{for(let i=0;i<n;i++){sessionTime+=ms;metrics.next=0;sceneStep(sessionTime)}};
    startCampus().catch""")
    page = page.replace('function actualRender(dt=.016,force=false,opts={}){',
                        'function actualRender(dt=.016,force=false,opts={}){if(!window.testDraw)return;')
    if not webgl:
        source = next(line for line in page.splitlines() if line.startswith('const renderer=new T.WebGLRenderer('))
        page = page.replace(source, """const renderer={info:{render:{calls:0,triangles:0}},
        capabilities:{maxTextureSize:8192,getMaxAnisotropy:()=>4},setSize(w,h){screenCanvas.width=w;screenCanvas.height=h},
        setPixelRatio(){}};""")
        page = page.replace('function prepareStudio(){', 'function prepareStudio(){return;')
        page = page.replace("if(typeof studentPortrait==='function'", "if(false")
    file.write_text(page, encoding='utf-8')


def run_browser(page, webgl, out, errors):
    def js(script):
        return page.evaluate('code=>window.sessionEval(code)', script)

    def verify(script):
        assert js('!!(' + script + ')'), script

    def act(cmd, value=''):
        js('dispatch(' + json.dumps(cmd) + ',' + json.dumps(str(value)) + ');void 0')

    def snap(name, frame=False):
        if webgl and frame:
            js('window.testDraw=true;queueDraw();try{tickTest(1,35)}finally{window.testDraw=false}')
        if out and (webgl or not frame):
            page.evaluate('()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))')
            page.screenshot(path=str(out / (name + '.jpg')), quality=85, timeout=120000, animations='disabled')
        assert not errors, errors
        verify("dom('fatal').hidden")

    def check_point(label):
        print(label, flush=True)
        assert not errors, errors
        verify("dom('fatal').hidden")

    page.wait_for_function("!!window.sessionEval || !document.querySelector('#fatal').hidden", timeout=120000)
    js("profile.audio=false;profile.still=true;profile.quality=0;applyQuality();paintEntry();")
    print('Entry ready', flush=True)
    page.locator('#unseal').click(timeout=120000)
    print('Letter open', flush=True)
    page.wait_for_selector('#recipient', state='visible', timeout=120000)
    page.fill('#recipient', '今天也在算力学')
    act('fold')
    verify("dom('document').hidden&&profile.name==='今天也在算力学'")
    act('unseal')
    page.wait_for_selector('#recipient', state='visible', timeout=120000)
    snap('01-letter')
    act('ride')
    verify("!!creator&&dom('nick').value===profile.name")
    act('style', 'tab3')
    verify("dom('major').value===''")
    page.fill('#major', '工程力学')
    page.fill('#year', '2024')
    page.fill('#motto', '材料力学再爱我一次')
    if webgl:
        js('drawCreator(.016)')
    snap('02-create')
    act('saveLook')
    print('Creator saved', flush=True)
    page.wait_for_function("window.gameStarted||!document.querySelector('#fatal').hidden", timeout=240000)
    verify("profile.enrolled&&activeScene==='ride'&&profile.year==='2024'&&profile.major==='工程力学'")
    check_point('Letter, create, board and world loading')
    for t in (1.2, 9.8, 35.6, 45.6, 51.6):
        js(f'elapsed=introState.clock={t};filmFrame(.001)')
        verify("activeScene==='ride'&&Number.isFinite(camera.position.lengthSq())&&camera.fov>5")
        if t == 9.8:
            act('pause')
            js('tickTest(4,80)')
            verify("introState.paused&&introState.clock<9.81&&!dom('chapters').hidden")
            snap("03-chapters", frame=True)
            page.locator('#scrub').evaluate("""el=>{el.value=28.1;for(let t of ['input','change'])el.dispatchEvent(new Event(t,{bubbles:true}))}""")
            js('tickTest()')
            verify("introState.paused&&introState.clock===28.1&&dom('filmPlace').textContent==='理工大学站'")
            page.locator('#chapters button').nth(1).click()
            js('tickTest()')
            verify("!introState.paused&&introState.clock<7.2&&dom('chapters').hidden")
            page.locator('#scrub').evaluate("""el=>{el.value=9.8;for(let t of ['input','change'])el.dispatchEvent(new Event(t,{bubbles:true}))}""")
            verify('!introState.paused&&introState.clock===9.8')
        if t > 44:
            verify("introState.voice&&season===3&&uniforms.uBlueHour.value>.999&&campusWeather.timeText()==='18点'")
        else:
            verify("season===1&&night<.01&&campusWeather.timeText()==='7点'")
        snap(f'03-ride-{t}', frame=True)
    # Scrub back into September, then return to the snow. The transition
    # is shared by both cuts and must leave a new player's saved clock alone.
    js("introState.clock=35.6;filmFrame(0)")
    verify("season===1&&!introState.atGate&&profile.season===3&&uniforms.uBlueHour.value===0")
    js("introState.clock=arrivalFilm.duration-.001;filmFrame(0)")
    verify("introState.atGate&&season===3&&profile.skyHour===campusWeather.capture().skyHour")
    js("filmFrame(.04);tickTest()")
    verify("season===3&&uniforms.uBlueHour.value>.999&&campusWeather.timeText()==='18点'")
    verify("profile.arrived&&!walker.fly&&!walker.bike&&!indoor&&activeScene==='walk'&&passable(walker.x,walker.z,.31)")
    snap('04-landing', frame=True)
    # An unchanged minimap should only paint once. Turning, a changed
    # checklist, a changed route, a peer or a restored canvas invalidates it.
    verify("""(()=>{
      const g=dom('radar').getContext('2d'),draw=g.drawImage,peers=net.peers,yaw=walker.yaw;
      const visits=profile.visits,oldRoute=route,social=net.social;
      let draws=0;
      g.drawImage=function(...a){draws++;return draw.apply(this,a)};
      try{
       dom('radar').dispatchEvent(new Event('contextrestored'));
       for(let i=0;i<30;i++)paintMini();
       if(draws!==1)return false;
       walker.yaw+=.1;paintMini();profile.visits=[...visits];paintMini();
       const peer={id:'A',x:walker.x+12,z:walker.z,color:1,room:'dorm'};
       const remote={id:'B',x:walker.x+985,z:walker.z,color:4};
       let people=[{id:'A',canMeet:true},{id:'B',canMeet:true}];
       net.peers=()=>[peer,remote];net.social=()=>({enabled:true,people});
       for(let i=0;i<60;i++){remote.x++;paintMini()}
       if(draws!==3)return false;
       peer.room='';paintMini();paintMini();
       if(draws!==4||radarDots.length!==3)return false;
       peer.x+=.001;paintMini();
       peer.color=2;paintMini();
       if(draws!==6)return false;
       people=[{id:'A',canMeet:false}];paintMini();
       if(draws!==7||radarDots.length)return false;
       net.peers=peers;paintMini();paintMini();
       route={idx:0,off:false,outline:[],target:{x:walker.x+15,z:walker.z}};paintMini();
       for(let i=0;i<60;i++)paintMini();
       if(draws!==8)return false;
       route.target.x+=5;paintMini();
       route.outline=[{x:walker.x,z:walker.z+8},route.target];paintMini();
       route.idx++;paintMini();route.off=true;paintMini();
       route=oldRoute;paintMini();paintMini();
       return draws===13
      }finally{
       g.drawImage=draw;net.peers=peers;net.social=social;route=oldRoute;walker.yaw=yaw;profile.visits=visits;paintMini()
      }
    })()""")
    page.keyboard.press("m")
    verify("panelKey==='map'&&dom('plan').clientHeight>200&&dom('plan').clientHeight<innerHeight")
    verify("""(()=>{
      const list=dom('placeList'),aside=list.parentElement;
      return aside.scrollWidth<=aside.clientWidth+1 && list.scrollWidth<=list.clientWidth+1 &&
        list.querySelectorAll('.point small').length===STOPS.length &&
        [...list.querySelectorAll('.point small')].every(d=>d.getBoundingClientRect().right<=aside.getBoundingClientRect().right+1)
    })()""")
    snap('05-map')
    act('teleport', 'main')
    verify("!panelKey&&profile.visits.includes('main')")
    # Count real canvas repaints against the synthetic scene clock. Read
    # the background before markers to catch snapping to whole pixels.
    radar = js("""(()=>{
      const c=dom('radar'),g=c.getContext('2d'),draw=g.drawImage,colors=new Set();
      const {x,yaw}=walker,save=visualOptions.conserve,auto=profile.autoQuality;
      let paints=0,sample=false;
      g.drawImage=function(...a){
       draw.apply(this,a);paints++;
       if(sample){
        const pixels=new Uint32Array(g.getImageData(0,0,c.width,c.height).data.buffer);
        let hash=0;for(const color of pixels)hash=(hash*31+color)|0;
        colors.add(hash)
       }
      };
      function turn(hz,low){
       visualOptions.conserve=low;updateHUD(true);paints=0;
       let info=0;
       for(let i=0;i<hz;i++){
        const before=hudRefresh;
        walker.yaw+=.01;tickTest(1,1000/hz);
        if(before!==hudRefresh)info++
       }
       return [paints,info]
      }
      try{
       profile.autoQuality=false;
       const rates=[turn(30,false),turn(60,false),turn(120,false),turn(60,true)];
       sample=true;
       for(let i=1;i<=8;i++){walker.x=x+i/(8*nearbyInk.k);paintMini()}
       return {rates,steps:colors.size}
      }finally{
       g.drawImage=draw;walker.x=x;walker.yaw=yaw;
       visualOptions.conserve=save;profile.autoQuality=auto;updateHUD(true)
      }
    })()""")
    assert [paints for paints, _ in radar['rates']] == [30, 60, 60, 30], radar
    assert all(5 <= info <= 8 for _, info in radar['rates']), radar
    assert radar['steps'] >= 6, radar
    check_point('Minimap refresh, power saving, idle cache and subpixel scrolling')
    page.keyboard.down('w')
    js("tickTest(8,32)")
    verify("walkerAction()==='walk'&&walker.speed>5&&walker.speed<5.21")
    verify("cleanProgress({version:2,pace:4.9,toggleRun:false}).pace===5.2")
    verify("cleanProgress({...firstSave(),pace:4.9}).pace===4.9")
    verify("cleanProgress({version:2,pace:3.6,toggleRun:true}).pace===3.6")
    page.keyboard.down('Shift')
    js("tickTest(7,32)")
    verify("walkerAction()==='run'&&walker.speed>7")
    # A repeat keydown is not another click. Releasing the key keeps sprint active.
    page.keyboard.down('Shift')
    page.keyboard.up('Shift')
    js("tickTest(8,32)")
    verify("sprintLock&&walkerAction()==='run'&&walker.speed>7")
    page.keyboard.press('Shift')
    js("tickTest(8,32)")
    verify("!sprintLock&&walkerAction()==='walk'&&walker.speed<6")
    page.keyboard.up('w')
    act('teleport', 'main')
    page.keyboard.press('v')
    page.keyboard.press('b')
    verify("walker.bike&&walker.third")
    page.keyboard.down('w')
    js("tickTest(12,40)")
    page.keyboard.up('w')
    verify("profile.cycled>1.8&&walker.speed>4")
    page.keyboard.press('g')
    verify('profile.bell>0')
    page.keyboard.down('Space')
    js('tickTest(8,35)')
    page.keyboard.up('Space')
    verify('walker.speed<.1')
    snap('06-bike', frame=True)
    page.keyboard.press('b')
    js("walkingView();window.takeoff={...walker,eye:camera.position.clone(),flights:profile.flights}")
    page.keyboard.press('f')
    js("tickTest(24,40)")
    verify("""walker.flyReady&&!walker.fly&&walker.grounded&&!localAvatar().flying&&walker.third&&
      abs(walker.y-takeoff.y)<.002&&walker.pitch===takeoff.pitch&&profile.flights===takeoff.flights&&
      walkingView()&&camera.position.distanceTo(takeoff.eye)<.002&&dom('travel').textContent.includes('空格')""")
    page.keyboard.press('f')
    verify("!walker.flyReady&&!walker.fly&&dom('travel').hidden&&profile.flights===takeoff.flights")
    page.keyboard.press('f')
    # Even a complete key press between frames should start a gentle climb.
    page.keyboard.press('Space')
    js("tickTest(4,50)")
    verify("walker.y>takeoff.y&&walker.y<takeoff.y+1&&!walker.grounded")
    js("tickTest(20,50);updateHUD(true)")
    verify("""walker.fly&&!walker.flyReady&&walker.third&&walkingView()&&localAvatar().flying&&
      abs(walker.y-takeoff.y-2.5)<.002&&profile.flights===takeoff.flights+1&&dom('travel').textContent.includes('2.5')""")
    snap('07-flight', frame=True)
    page.keyboard.press('v')
    verify('!walker.third&&walker.fly&&!walkingView()&&camera.position.y>walker.y+1.4')
    page.keyboard.down('Space')
    js('tickTest(10,50)')
    page.keyboard.up('Space')
    verify('abs(walker.y-takeoff.y-4)<.002')
    page.keyboard.down('c')
    js('tickTest(10,50)')
    page.keyboard.up('c')
    verify('abs(walker.y-takeoff.y-2.5)<.002')
    page.keyboard.press('f')
    verify('!walker.fly&&!walker.flyReady&&walker.grounded&&walker.y===walker.floor&&passable(walker.x,walker.z,.28)')
    check_point('FPS input, first and third person, bike, bell, brake, flight and landing')
    # Every public teleport and interior type including shared on-campus dorm.
    report = js("""(()=>{
     const bad=[],seen=new Set();
     for(const s of STOPS){
      dispatch('teleport',s.id);
      if(indoor||!passable(walker.x,walker.z,.28)||!Number.isFinite(walker.y))bad.push(s.id);
      if(!Object.hasOwn(doorDest,s.id))continue;
      dispatch('mapDoor',s.id);
      if(indoor!==doorDest[s.id]||!passable(walker.x,walker.z,.28))bad.push([s.id,indoor]);
      seen.add(indoor);dispatch('exit');
      if(indoor||!passable(walker.x,walker.z,.28))bad.push([s.id,'exit'])
     }
     const doors=interacts.filter(it=>it.id==='five');
     if(doors.length!==4||doors.filter(it=>it.level===1).length!==3)bad.push('five doors');
     for(const it of doors){
      placeWalker(it.x,it.z);
      const back=outsidePose();
      useDoor(it);
      const expected=it.level===1?'fivebase':'five';
      if(indoor!==expected||roomOrigin!=='five')bad.push([it.label,indoor]);
      seen.add(indoor);
      for(const target of (it.level===1?['five']:[]).concat(['five2','five3','five2','five','fivebase'])){
       const stair=rooms[indoor]?.stairs?.find(s=>s.to===target);
       if(!stair){bad.push([indoor,'missing stairs',target]);break}
       placeWalker(stair.x,stair.z);
       scanActivities();
       const action=offers.find(o=>o.s===stair.label);
       if(!action){bad.push([indoor,'missing action',target]);break}
       action.fn();seen.add(indoor);
       if(indoor!==target||!passable(walker.x,walker.z,.28))bad.push([indoor,target])
      }
      exitRoom();
      if(indoor||hypot(back.x-walker.x,back.z-walker.z)>.05)bad.push([it.label,'exit'])
     }
     return {bad,seen:[...seen],total:STOPS.length,types:Object.keys(rooms).length}
    })()""")
    print(report, flush=True)
    assert not report['bad'] and len(report['seen']) == report['types']
    verify("profile.visits.length===STOPS.length&&profile.rooms.length===Object.keys(rooms).length")
    # Track the real CanvasTextures, not a timer. The moving sun must
    # change wall colour without repainting every room surface each frame.
    verify("""(()=>{
     const saved=campusWeather.capture();
     enterRoom('dorm','xibed',true);
     try{
      const textures=new Set(),room=scene.getObjectByName('西山七舍 · 四人间');
      room.traverse(o=>{if(o.material?.map?.isCanvasTexture)textures.add(o.material.map)});
      const draw=ticks.find(t=>t.toString().includes('windowView'));
      const frame=()=>{
       campusWeather.update(1/60);
       draw(elapsed,1/60,{camera,night,season,x:rooms.dorm.x,z:rooms.dorm.z,indoor:true})
      };
      const versions=()=>[...textures].reduce((sum,m)=>sum+m.version,0);
      if(!draw||textures.size<4)return false;
      for(const skyHour of [5.7,18.2]){
       campusWeather.restore({skyTime:'auto',skyHour,weather:'auto'});
       frame();
       const stamp=versions(),first=night;
       for(let i=0;i<20;i++)frame();
       if(night===first||versions()-stamp>1)return false
      }
      const stamp=versions();
      campusWeather.restore({skyTime:'auto',skyHour:23});frame();
      return versions()>stamp
     }finally{exitRoom();campusWeather.restore(saved)}
    })()""")
    check_point('Dawn and sunset keep dormitory textures cached until their lighting changes')
    act('mapDoor', 'one')
    act('elect')
    act('toggleCourse', 2)
    act('toggleCourse', 5)
    act('applyClasses')
    verify("profile.subjects.join(',')==='0,1,5'")
    act('skipLesson', 0)
    verify("!indoor&&profile.skipped===1")
    act('mapDoor', 'one')
    def answer():
        n = js("(()=>{let [i,j]=quizSession.list[quizSession.num];return syllabus[i][6][j][2]})()")
        act('answer', n)
        verify('quizSession.answer>=0')
    for term in range(1, 3):
        for course in (0, 1, 5):
            act('beginClass', course)
            answer()
            verify('quizSession.score===1')
        verify("courseDone()&&!profile.termSkip.length")
        act('finalExam')
        for _ in range(3):
            answer()
            act('nextQuestion')
        verify(f'quizSession.pass&&profile.term==={term+1}')
    act('mapDoor', 'bo')
    act('selfStudy')
    answer()
    verify('profile.selfStudy===1')
    act('mapDoor', 'lab')
    act('lab')
    for weight in (0, 1, 2):
        act('loadBeam', weight)
        js('tickTest(7,100)')
        verify(f'mode.load==={weight}&&profile.loadTests.includes({weight})')
    snap('08-lab', frame=True)
    act('reportBeam')
    act('answerBeam', 1)
    verify("profile.labCorrect&&profile.kp>=120&&profile.experiments===1&&!profile.owned.includes('degree')")
    verify("curriculumStatus().earned===6&&!hasRecommendation()")
    act('done')
    act('page', 'curriculum')
    act('graduatePlan')
    verify("!profile.plan.date&&!hasRecommendation()")
    for term in (3, 4):
        act('planElect')
        verify("planDraft.length===3&&planDraft.every(i=>!curriculumStatus().courses[i].term)")
        act('applyClasses')
        for course in js('profile.subjects'):
            act('page', 'curriculum')
            act('planClass', course)
            answer()
        act('page', 'curriculum')
        act('planExam')
        for _ in range(3):
            answer()
            act('nextQuestion')
        verify(f"quizSession.pass&&profile.term==={term+1}&&curriculumStatus().completed==={(term-1)*3}")
        act('page', 'curriculum')
    verify("curriculumStatus().ready&&!hasRecommendation()")
    act('graduatePlan')
    verify("curriculumStatus().graduated&&profile.owned.includes('degree')&&profile.owned.includes('diploma')")
    check_point('Electives, make-up class, repeat credit, lab, all nine courses, graduation and recommendation')
    with page.expect_download() as card:
        act('degree')
    assert card.value.path().read_bytes().startswith(b'\x89PNG')
    if out:
        card.value.save_as(out / '09-card.png')
    act('close')
    act('mapDoor', 'five')
    act('lunch')
    act('drawMeal')
    act('taste')
    verify("profile.dojo===1&&profile.dishes.length===1")
    act('teleport', 'track')
    js("prepareLap();runPush();for(let i=0;i<1100&&!mode.done;i++){tickActivities(.08);if(abs(mode.beat-round(mode.beat))<.08)runPush()}")
    verify("mode.done&&mode.distance===400&&profile.lap===1&&profile.chain>50")
    act('done')
    check_point('Memorial PNG, meal and 400 m lap')
    js("visitKitty(0);petCat();resetActivity();visitKitty(1);petCat()")
    page.fill('#rename', '小雪')
    page.press('#rename', 'Enter')
    act('petInfo', 1)
    act('catInfo', 0)
    page.fill('#catBookName', '小橘')
    page.locator('#page [data-act=nameCat]').click()
    verify("profile.catNames[0]==='小橘'&&profile.catNames[1]==='小雪'")
    page.fill('#catBookName', '橘子')
    page.press('#catBookName', 'Enter')
    verify("profile.catNames[0]==='橘子'&&profile.catNames[1]==='小雪'")
    act('catInfo', 1)
    page.fill('#catBookName', '雪团')
    page.press('#catBookName', 'Enter')
    act('close')
    verify("dom('rename').value==='雪团'&&readProgress().catNames[0]==='橘子'")
    act('petInfo', 1)
    act('page', 'profile')
    act('edit')
    act('saveLook')
    verify("!creator&&!mode&&dom('activity').hidden&&!dom('hud').hidden")
    check_point('Independent names in the cat handbook and the underlying encounter')
    for season in range(4):
        act('season', season)
        act('period', season)
        verify(f"season==={season}&&period==={season}")
    act('close')
    # The last fixed light is not the time of day during automatic play.
    act('solar', 'sunrise')
    verify("mealTime()==='早饭'&&campusWeather.sunSlot===1")
    act('solar', 'auto')
    js('campusWeather.update(campusWeather.dayMinutes*15)')
    verify("mealTime()==='午饭'&&campusWeather.sunSlot===2")
    act('solar', 'sunset')
    js("visitStop('oldbridge',true)")
    verify("mealTime()==='晚饭'&&profile.moments.includes('duskbridge')")
    act('period', 1)
    act('solar', 'auto')
    js('campusWeather.update(campusWeather.dayMinutes*35)')
    verify("period===1&&campusWeather.period===0&&mealTime()==='早饭'")
    act('close')
    act('season', 1)
    act('period', 1)
    act('sky', 'rain')
    act('solar', 'auto')
    act('close')
    js("campusWeather.update(27);saveProgress()")
    for festival in ('snow', 'concert', 'newyear'):
        act('events-try', festival)
        verify("eventsUI.holdsLight()")
        js("saveProgress()")
        verify("""(()=>{const p=readProgress();return p.season===1&&p.period===1&&
           p.weather==='rain'&&p.skyTime==='auto'&&abs(p.skyHour-17.1)<1e-6})()""")
        act('events-stop')
    act('events-try', 'snow')
    act('scenicGo', 'lake')
    act('scenicBack')
    verify("!eventsUI.playing()&&season===1&&period===1&&campusWeather.weather==='rain'&&campusWeather.timeText()==='17点'")
    js("campusWeather.restore({weather:'auto',weatherPhase:.4,skyTime:'auto',skyHour:7.5,autoSeason:true});saveProgress()")
    for cmd, arg in [('cycleSeasons',''),('solar','auto')]:
        act('events-try', 'newyear')
        act(cmd,arg)
        verify("""(()=>{const p=readProgress();return p.season===1&&p.period===1&&p.skyTime==='auto'&&
           p.skyHour===7.5&&p.autoSeason&&p.weatherPhase===.4})()""")
        act('close')
        act('events-stop')
        verify("season===1&&campusWeather.timeText()==='7点'")
    act('events-try', 'snow')
    act('period', 1)
    verify("""(()=>{const p=readProgress();return p.season===1&&p.period===1&&p.skyTime==='fixed'&&
       p.weather==='auto'&&p.weatherPhase===.4&&p.autoSeason})()""")
    act('close')
    act('events-stop')
    verify("season===1&&period===1&&campusWeather.weather==='auto'&&campusWeather.autoSeason")
    act('events-try', 'newyear')
    act('sky', 'rain')
    act('close')
    act('events-stop')
    verify("season===1&&period===1&&campusWeather.weather==='rain'&&campusWeather.autoSeason")
    check_point('Temporary event lighting survives neither an autosave nor a trip to a scenic viewpoint')
    act('teleport', 'west')
    act('settings')
    act('settingsTab', 'help')
    act('capture', 'W')
    page.keyboard.press('s')
    verify("mappedCode('KeyW')==='KeyS'&&mappedCode('KeyS')==='KeyW'")
    act('capture', 'M')
    page.keyboard.press('7')
    verify("mappedCode('Digit7')==='KeyM'&&mappedCode('KeyM')==='Unbound'")
    act('close')
    page.keyboard.press('7')
    verify("panelKey==='map'")
    page.keyboard.press('7')
    verify("!panelKey")
    act('settings')
    act('resetKeys')
    verify("mappedCode('KeyW')==='KeyW'&&!Object.keys(profile.bindings).length")
    act('settingsTab', 'controls')
    page.locator('input[data-tune="sensitivity"]').evaluate("(el)=>{el.value=1.61;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))}")
    act('togglePref', 'invert')
    verify('profile.invert&&Math.abs(profile.sensitivity-1.61)<1e-8')
    for setting in ('keyTurn','verticalSense','bikeTurn','flightSpeed','orbitDistance','deadZone'):
        assert page.locator('input[data-tune="'+setting+'"]').count()==1
    act('togglePref','rawLook')
    verify("!('toggleRun' in profile)&&profile.rawLook")
    act('settingsTab', 'visual')
    act('energySaver')
    verify('quality===0&&profile.frames===30&&!visualOptions.shadows&&!visualOptions.meadows&&renderScale===.78')
    act('resetPrefs','visual')
    js('applyQuality()')
    verify('profile.shadows&&profile.reflections&&visualOptions.meadows&&renderScale===1')
    act('quality', 1)
    act('shadowLimit', 1024)
    act('reflectionLimit', 10)
    act('goalFPS', 60)
    verify("profile.goalFPS===60&&frameGoal()===60")
    verify("cleanProgress({...profile,goalFPS:777,keyTurn:-21}).goalFPS===0")
    act('capFPS', 30)
    js("applyQuality()")
    verify("profile.goalFPS===60&&frameGoal()===30")
    verify('quality===1&&profile.frames===30&&visualOptions.shadowLimit===1024&&visualOptions.reflectionLimit===10')
    verify('cleanProgress({...profile,shadowLimit:9000}).shadowLimit===0&&cleanProgress({...profile,reflectionLimit:-2}).reflectionLimit===0')
    act('perfStart')
    js('tickTest(60,34)')
    act('settings')
    js('tickTest(100,90)')
    verify("fieldRun&&fieldRun.elapsed<2400")
    act('close')
    js('tickTest(405,34)')
    verify('fieldReport&&fieldReport.slow===0&&fieldReport.fps>28&&fieldReport.ms95===34')
    act('perfShow')
    verify("panelKey==='settings'&&!dom('panel').hidden&&dom('benchCard')?.textContent.includes('FPS')")
    snap('10-results')
    with page.expect_download() as sample:
        act('perfSave')
    result = json.loads(sample.value.path().read_text(encoding='utf-8'))
    assert result['frameMilliseconds'] == {k:34 for k in ['p50','p95','p99','max']}
    assert result['intervals'] > 400 and not result['settingsChanged']
    assert result['averageFPS'] == result['slowestOnePercentFPS'] == 29.41
    assert result['textureTier'] in (0,1,2) and type(result['antialias']) is bool
    assert result['restoresDuringTest'] == 0
    bins = result['frameTimeline']
    assert len(bins)==30 and sum(x['frames'] for x in bins)==result['intervals']
    assert all(x['startMs']==i*500 and x['peakMs']==34 and x['slow']==0 for i,x in enumerate(bins))
    assert all(set(x)=={'frames','startMs','slow','peakMs'} for x in bins)
    assert not {'invite', 'token', 'scope', 'name','roomCode', 'userAgent'}.intersection(result)
    assert '今天也在算力学' not in json.dumps(result,ensure_ascii=False)
    act('perfStart')
    js('tickTest(20,34);tickTest(1,300);tickTest(450,34)')
    verify("fieldReport.previous?.ms95===34&&fieldReport.slow===1&&fieldReport.worst===300")
    verify("Math.abs(fieldReport.tailFPS-5000/(300+4*34))<.001")
    act('perfShow')
    verify("dom('benchCard').textContent.includes('上次')&&dom('benchCard').textContent.includes('最慢 1%')")
    verify("dom('benchCursor').value==='1'&&dom('benchReading').textContent.includes('300.0 ms')")
    verify("dom('benchBars').querySelectorAll('.stall').length===1")
    verify("frameTimeline([240,1980,34],30).map(b=>b.frames).join(',').startsWith('2,0,0,0,1,0')")
    snap('10-results-comparison')
    page.locator('#benchCursor').focus()
    page.keyboard.press('ArrowRight')
    verify("dom('benchCursor').value==='2'&&dom('benchReading').textContent.includes('34.0 ms')")
    verify("dom('benchCursor').getAttribute('aria-valuetext')===dom('benchReading').textContent")
    act('settingsTab', 'save')
    with page.expect_download() as saved:
        act('export')
    file = saved.value.path()
    data = json.loads(file.read_text(encoding='utf-8'))
    assert data['kp'] >= 120 and data['term'] == 5 and data['plan']['date']
    assert not {'invite', 'token', 'friends', 'chatHistory', 'roomCode'}.intersection(data)
    js("Object.assign(profile,{name:'替换前',sensitivity:.62,rawLook:false,shadowLimit:0,reflectionLimit:0});saveProgress();")
    act('scenicGo', 'lake')
    verify("!!scenicWalk.link()")
    page.set_input_files('#importFile', {'name':'save.json','mimeType':'application/json','buffer':file.read_bytes()})
    page.wait_for_selector("[data-act=confirmRestore]", timeout=30000)
    act('confirmRestore')
    verify("!scenicWalk.link()&&!scenicWalk.active")
    verify('Math.abs(profile.sensitivity-1.61)<1e-8&&profile.pace===5.2&&profile.rawLook&&profile.shadowLimit===1024&&profile.reflectionLimit===10')
    verify("profile.name==='今天也在算力学'&&profile.quality===1&&profile.major==='工程力学'&&hasRecommendation()&&curriculumStatus().earned===18&&profile.term===5&&profile.cycled>0&&profile.goalFPS===60")
    page.set_input_files('#importFile', {'name':'x.json','mimeType':'application/json','buffer':b'{"version":99}'})
    page.wait_for_function("document.getElementById('messages').textContent.includes('未导入')")
    verify("!pendingSave&&profile.term===5&&profile.labCorrect")
    act('title')
    act('startNow')
    verify("activeScene==='walk'&&profile.arrived&&!creator")
    check_point('Seasons, controls, idle-aware field test, save roundtrip, invalid file and resume')
    print(js(Path(__file__).with_name('layers.js').read_text(encoding='utf-8')),flush=True)
    check_point('Underpasses, deck-aware saves, landings, traffic and rendezvous on both bridges')
    act('teleport','main')
    act('bike')
    act('sprint')
    verify('walker.bike&&sprintLock')
    js("startRoute(stop('bo'));void 0")
    act('settings')
    # Trap the player in a temporary obstacle on the real walkable surface.
    js("""window.trap={...walker};B.frame(trap.x,trap.z).block(0,0,2.45,2.45);
       window.savedProgress=[profile.kp,profile.walked,profile.cycled,profile.term].join()""")
    verify("!passable(walker.x,walker.z,.284,walker.floor)")
    page.locator('#page [data-act=unstuck]').click()
    verify("""!panelKey&&!walker.bike&&!walker.fly&&walker.grounded&&!walker.speed&&!walker.jump&&!sprintLock&&
      passable(walker.x,walker.z,.45,walker.floor)&&dist2(trap.x,trap.z,walker.x,walker.z)<144&&
      savedProgress===[profile.kp,profile.walked,profile.cycled,profile.term].join()&&route?.target.id==='bo'""")
    page.wait_for_function("sessionEval('!route.pending')", timeout=60000)
    verify("route.outline.length>1&&readProgress().last.x===walker.x")
    js("enterRoom('read','bo',true);window.door={...outdoorEntry};walker.x+=1;walker.z-=3;void 0")
    act('settings')
    act('settingsTab','save')
    page.locator('#page [data-act=unstuck]').click()
    verify("""indoor==='read'&&!panelKey&&passable(walker.x,walker.z,.28,walker.floor)&&
      dist2(walker.x,walker.z,rooms.read.x,rooms.read.z)<1&&outdoorEntry.x===door.x&&outdoorEntry.z===door.z""")
    check_point('Settings recovery from blocked bike, preserved route, indoor entrance and progress')
    return js("({build:Math.round(metrics.startup),stops:profile.visits.length,kp:profile.kp,term:profile.term,achievements:profile.owned.length})")


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--webgl', action='store_true')
    ap.add_argument('--output', type=Path)
    args = ap.parse_args()
    if args.output:
        args.output.mkdir(exist_ok=True, parents=True)
    with TemporaryDirectory() as work, sync_playwright() as pw:
        html = Path(work) / 'game.html'
        private_build(html, args.webgl)
        browser = view.launch(pw, 'soft' if args.webgl else 'cpu')
        server, url = view.local_preview(html)
        errors = []
        try:
            page = browser.new_page(viewport={'width': 968, 'height': 608}, accept_downloads=True)
            page.on('pageerror', lambda e: (errors.append(str(e)),print('JS error',e,flush=True)))
            def log(m):
                if m.type == 'error':
                    errors.append(m.text[:1300])
                if m.type in ('info', 'error'):
                    print(m.type, m.text[:480], flush=True)
            page.on('console', log)
            page.route('**/*', lambda r: r.continue_() if r.request.url.startswith((url,'blob:','data:')) else r.abort())
            page.goto(url, timeout=140000)
            print('PASS', run_browser(page, args.webgl, args.output, errors))
        except Exception:
            print('Browser errors', errors, flush=True)
            if args.output:
                page.screenshot(path=str(args.output / 'failure.jpg'), timeout=120000)
            raise
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == '__main__':
    main()
