"""Play several student days through the actual menus, save, movement, and activities.

The fast path paints camera calibration swatches. Pass --webgl for real photos.
--webgl --walk-stride 75 --output review/day adds first-person samples taken
on the actual walk, from the dorm through the five legs and back again.
This test only visits a temporary build on localhost. No live accounts or saves.
"""
import argparse
import base64
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from phone_touch import make_html
from session_browser import private_build, sync_playwright, view


def play(p, touch, errors, out, webgl, stride=0):
    def js(code):
        return p.evaluate('s=>sessionEval(s)', code)

    run = 'profile.extras.day.run'

    def check(expr):
        assert not errors, errors
        assert js('!!(' + expr + ')'), (expr, js('[panelKey,indoor,mode?.kind,profile.extras.day]'))
        assert js('dom("fatal").hidden')

    def act(cmd, val=''):
        if webgl and cmd=='snap':
            js('testDraw=true;try{dispatch("snap")}finally{testDraw=false}')
            p.wait_for_function("sessionEval('!metrics.exposing')", timeout=120000)
            check('!renderer.getContext().isContextLost()&&renderer.getContext().getError()===0')
            # An empty backbuffer would also produce a valid JPEG. Inspect the
            # real photo in the review pane before allowing the task to pass.
            assert p.evaluate("""async () => {
              const img=document.querySelector('.lc-review img');
              if(!img)return false;
              await img.decode();
              const c=document.createElement('canvas').getContext('2d');
              c.drawImage(img,0,0,64,64);
              const a=c.getImageData(0,0,64,64).data.filter((v,i)=>i%4===1);
              return img.naturalWidth>500 && Math.max(...a)-Math.min(...a)>50;
            }""")
            return
        js('dispatch(' + json.dumps(cmd) + ',' + json.dumps(str(val)) + ');void 0')

    def click(cmd, val=None, scope='#page'):
        selector = f'{scope} button[data-act="{cmd}"]'
        if val is not None:
            selector += f'[data-val="{val}"]'
        b = p.locator(selector).first
        if touch:
            b.tap(timeout=8000)
        else:
            b.click(timeout=8000)
        assert not errors, errors

    def guide():
        if touch:
            p.locator('#dayGuide').tap(timeout=6500)
        else:
            p.keyboard.press('t')
        check("panelKey==='day'")

    def shot(key, draw=False):
        if draw and webgl:
            js("testDraw=true;try{renderWalk(.03,true)}finally{testDraw=false}")
            # Resolve the actual scene even when --output is absent. A queued
            # software GPU pass must finish before the next timed button tap.
            # A successful command submission alone cannot detect a blank frame.
            check("""(()=>{
              const c=makeCanvas(30,18).getContext('2d',{willReadFrequently:true});
              c.drawImage(screenCanvas,0,0,30,18);
              return new Set(new Uint32Array(c.getImageData(0,0,30,18).data.buffer)).size>16
            })()""")
            check("!renderer.getContext().isContextLost()&&renderer.getContext().getError()===0")
        if out:
            p.screenshot(path=out / (key + '.jpg'), quality=89, timeout=120000, animations='disabled')
        check("![...document.querySelectorAll('#page,.sheet-day .day-grid,.day-stop,.day-hero,.day-letter')].some(n=>n.clientWidth&&n.scrollWidth>n.clientWidth+1)")

        if js("panelKey==='day'||panelKey==='note'"):
            assert not p.locator('#messages .notice[data-field]:visible').count(), key

    def keepsake(number, photo=False, own=''):
        # Only an explicit save can write a file. Personal text and camera
        # frames are disabled again whenever the ticket preview is reopened.
        def ready():
            p.wait_for_function("""()=>{
              const img=document.getElementById('dayProof');
              return img&&!img.hidden&&img.complete&&img.naturalWidth===900&&img.naturalHeight===1320&&
               !document.querySelector('[data-act=day-ticket-save]').disabled
            }""",timeout=18000)
            return p.locator('#dayProof').get_attribute('src')

        def file():
            with p.expect_download(timeout=9000) as event:
                click('day-ticket-save')
            d=event.value
            assert d.suggested_filename=='云游大工-第'+str(number)+'天-纪念票.jpg'
            buf=d.path().read_bytes()
            assert buf.startswith(b'\xff\xd8') and buf.endswith(b'\xff\xd9') and 14000<len(buf)<1000000
            return buf

        gifts=js('profile.gifts')
        state=js('JSON.stringify(profile.extras.day)')
        click('day-ticket')
        url=ready()
        check("!dom('dayProof').alt.includes('晚风')&&document.querySelector('[data-act=day-ticket-text]').getAttribute('aria-pressed')==='false'")
        check("!!document.querySelector('[data-act=day-ticket-photo]')==="+json.dumps(photo))
        shot('ticket-'+str(number))
        click('day-ticket-zoom')
        check("""(()=>{const a=dom('dayProof'),b=a.parentElement,
            left=()=>a.getBoundingClientRect().left-b.getBoundingClientRect().left;
            if(b.scrollWidth<b.clientWidth+80||b.scrollWidth<a.offsetWidth||Math.abs(left())>1)return false;
            b.scrollTo(b.scrollWidth,b.scrollHeight);
            return Math.abs(left()+a.offsetWidth-b.clientWidth)<2&&b.scrollTop>10
        })()""")
        click('day-ticket-zoom')
        check("!dom('dayProof').parentNode.classList.contains('is-big')")

        clean=file()
        if out:
            (out/('ticket-'+str(number)+'-print.jpg')).write_bytes(clean)
        if photo:
            click('day-ticket-photo')
            assert ready()!=url
            personal=file()
            assert clean!=personal
            if out:
                (out/('ticket-'+str(number)+'-photo.jpg')).write_bytes(personal)
        if own:
            assert own not in p.locator('#dayProof').get_attribute('alt')
            click('day-ticket-text')
            assert ready()!=url
            assert own in p.locator('#dayProof').get_attribute('alt')
            words=file()
            assert words!=clean
            if out:
                (out/('ticket-'+str(number)+'-words.jpg')).write_bytes(words)
        if photo or own:
            # Remove sensitive layers before saving again. Neither a late
            # image decode nor a slow JPEG encode can replace the current one.
            for k in (['photo'] if photo else [])+(['text'] if own else []):
                click('day-ticket-'+k)
            ready()
            assert file()==clean
        click('day-ticket-back')
        check("!dayTicket.active()&&!dom('dayProof')")
        check('profile.gifts==='+str(gifts))
        assert js('JSON.stringify(profile.extras.day)')==state
        assert 'data:image/' not in state and 'blob:' not in state

    def load():
        p.wait_for_function("window.gameStarted||!document.getElementById('fatal').hidden", timeout=200000)
        check('window.gameStarted')
        js("""Object.assign(profile,{enrolled:true,name:'晚风',still:true,audio:false,showTips:false,showLandmarks:false,autoQuality:false});
        applyQuality();enterGame('direct');void 0""")
        check("activeScene==='walk'")

    def close():
        p.keyboard.press('Escape')
        check("!panelKey&&!mode")

    def start_trip():
        click('day-guide')
        p.wait_for_function("sessionEval('route&&!route.pending')", timeout=50000)
        check("route.target.id==='one'&&route.outline.length>1")
        js("updateHUD(true)")
        check("dom('objective').querySelector('.day-turn')?.textContent.length>0")
        if touch:
            for width,height in ((568,320),(740,360),(844,390)):
                p.set_viewport_size(dict(width=width,height=height))
                js('updateHUD(true)')
                shot('journey-'+str(width))
                check("""(()=>{
                    const a=dom('objective').getBoundingClientRect(),b=dom('dayGuide').getBoundingClientRect();
                    return a.left>=0&&a.right<=b.left+1&&b.right<=innerWidth&&a.height>30&&b.width>0;
                })()""")
        act('immersive')
        check("!dom('objective').getBoundingClientRect().width&&!dom('dayGuide').getBoundingClientRect().width")
        act('immersive')
        # Follow the real route in short steps rather than granting progress by
        # writing coordinates. Do not allow the final 80 m to accrue while flying.
        js("""(()=>{
          try{
           for(const aim of route.outline.slice(1)){
            releaseMotion();pressed.add('KeyW');
            const dist=()=>hypot(aim.x-walker.x,aim.z-walker.z);
            let limit=Math.ceil(dist()/.04)+30;
            while(dist()>.008&&limit--&&profile.extras.day.run.road<80){
              walker.yaw=atan2(aim.x-walker.x,walker.z-aim.z);
              travelSteps(min(.018,dist()/profile.pace));
            }
            if(profile.extras.day.run.road>=80)break;
            if(dist()>.02)throw Error('walk blocked at '+[walker.x,walker.z])
           }
          }finally{releaseMotion();updateHUD(true)}
        })()""")
        check(run+'.road===80&&('+run+'.course!==null||'+run+'.selected===1)')

    def do_course():
        guide()
        click('day-go')
        check("indoor==='class'&&"+run+'.course===null')
        if touch:
            # Arriving and entering in quick succession leaves a field
            # message in the same space as the first indoor tutorial.
            js("""profile.showTips=true;guideBrief('room',true);updateHUD(true);
              toast('抵达教室','flag',15000);void 0""")
            for width,height in ((568,320),(740,360),(844,390)):
                p.set_viewport_size(dict(width=width,height=height))
                check("""dom('tutorial').offsetWidth>0&&
                   dom('messages').querySelector('[data-field]')?.offsetWidth===0""")
                js("toast('存档提示','hint',15000);void 0")
                check("!dom('messages').querySelector('[data-field]')&&dom('messages').lastElementChild.offsetWidth>0")
                js("toast('抵达教室','flag',15000);void 0")
            js("profile.showTips=false;dom('tutorial').hidden=true")
            check("dom('messages').querySelector('[data-field]')?.offsetWidth>0")
            js("dom('messages').replaceChildren()")
        guide()
        click('day-do')
        check("panelKey==='school'")
        if touch:
            p.set_viewport_size(dict(width=568,height=320))
        click('beginClass', 0)
        check("quizSession.kind==='class'&&"+run+'.course===null')
        if touch:
            assert not p.locator('#messages .notice[data-field]:visible').count()
        click('answer')
        check(run+'.course===0')
        if touch:
            assert not p.locator('#messages .notice[data-field]:visible').count()
            p.set_viewport_size(dict(width=844,height=390))
        close()

    def eat():
        guide()
        click('day-go')
        check('foodPlaces.includes(indoor)')
        guide()
        click('day-do')
        click('drawMeal')
        check(run+'.lunch===null')
        click('taste')
        check(run+'.lunch===lunch.n')
        close()

    def finish(which):
        guide()
        check(run+'.selected===5')
        act('day-finish', 0)
        check(run+'.end==null')
        click('day-go')
        check("!indoor&&offers[0].s.includes('晚安七舍')")
        if touch:
            p.locator('#hint').tap()
        else:
            p.keyboard.press('e')
        shot('journal'+str(which))
        check("panelKey==='day'&&document.querySelectorAll('[data-act=day-finish]').length===3")
        click('day-finish', which)
        check('!'+run+"&&profile.owned.includes('studentDay')&&profile.extras.day.history[0].end==="+str(which))
        shot('closed'+str(which))
        gifts = js('profile.gifts')
        act('day-finish', which)
        check('profile.gifts==='+str(gifts))
        return gifts

    load()
    check("!profile.extras.day.run&&checkedBinds({W:'T'}).T==='W'")
    act('teleport', 'west')
    if not touch:
        # On small non-touch windows the welcome tip is hidden by CSS,
        # but the 10 s timer still runs. At least one way in must be visible.
        for w,h in ((640,630),(1024,460),(900,700),(1280,800)):
            p.set_viewport_size(dict(width=w,height=h))
            js("profile.showTips=true;guideBrief('welcome',true);updateHUD(true)")
            check("""!dom('tutorial').hidden&&
              (dom('tutorial').offsetWidth>0||dom('dayGuide').offsetWidth>0)""")
        js("profile.showTips=false;dom('tutorial').hidden=true")
    guide()
    shot('welcome')
    start = js('campusWeather.capture()')
    assert start['skyTime']=='auto' and start['autoSeason'] and start['weather']=='auto', start
    click('day-start')
    check("!profile.extras.day.follow&&campusWeather.clock==='auto'&&campusWeather.autoSeason")
    click('day-clock')
    shot('today')
    check(run+'.road===0&&period===0&&sunSlot===1&&uniforms.uSun.value.x>.6')
    check("!document.querySelector('[data-act=day-pin][data-val=\"5\"]')")
    click('day-go')
    p.wait_for_function("sessionEval('route&&!route.pending')",timeout=40000)
    check("route?.target.id==='one'&&route.outline.length>1&&abs(route.angle)<.02")
    shot('leaving-dorm',True)
    check(run+".road===0&&!indoor")
    guide()
    click('day-pause')
    check('!route')
    check("campusWeather.clock==='auto'&&campusWeather.autoSeason")
    assert js('campusWeather.capture().skyHour')==start['skyHour']
    js('campusWeather.update(33)')
    resumed = js('campusWeather.capture().skyHour')
    close()
    act('mapDoor', 'one')
    act('beginClass', 0)
    act('answer', 0)
    check(run+'.paused&&'+run+'.course===null&&sunSlot===0')
    close()
    act('teleport','west')
    guide()
    click('day-pause')
    close()
    act('fly')
    js("hopUp();pressed.add('KeyW');for(let i=0;i<65;i++)travelSteps(.06);releaseMotion()")
    check('walker.fly&&'+run+'.road===0')
    act('teleport', 'west')
    js("pressed.add('KeyW');for(let i=0;i<22;i++)travelSteps(.06);releaseMotion();saveProgress()")
    check(run+'.road>0&&'+run+'.road<80')
    dist = js(run + '.road')
    guide()
    click('day-pin',1)
    click('day-place','z1')
    click('day-pin',0)
    p.reload(timeout=120000)
    load()
    check(run+'.road==='+str(dist)+'&&sunSlot===1')
    check(run+".startTime==='auto'&&campusWeather.clock==='fixed'")
    assert js(run+'.startHour')==resumed
    check("profile.extras.day.run.plan.slice(0,2).join('/')==='z1/z1'")
    guide()
    click('day-pin',1)
    click('day-place','one')
    click('day-pin',0)
    close()
    # Seasonal festivities can override the light temporarily. On return
    # both terrain and sky should agree with the prior season and time.
    # New arrivals start in winter. Set a contrasting season explicitly
    # so this still exercises both the override and the return to summer.
    act('weather')
    act('season','1')
    close()
    check('season===1&&sunSlot===1&&uniforms.uSeason.value===1')
    act('events-try','snow')
    check('season===3&&sunSlot===0&&uniforms.uSeason.value===3')
    shot('winter-event',True)
    if webgl:
        check("winterField.value?.image?.data?.length>0")
    check("""(()=>{
      const f=B.winterShore,existing=winterField.value,tex=existing||winterIce(f);
      try {
        const {width:w,height:h,data}=tex.image;
        if(data.length!==w*h||data.length>128*1024||!data.some(x=>x>180))return false;
        // Reproduce the unflipped, bilinear water mask in world space.
        // All paths, including their wake margins, need exposed water.
        function open(x,z){
          for(let j=0;j<9;j++){
            const u=(x+514+(j?2*sin(j*PI/4):0))*w/256-.5;
            const v=(z+740+(j?2*cos(j*PI/4):0))*h/640-.5;
            const a=floor(u),b=floor(v);
            if(a<0||b<0||a>=w-1||b>=h-1)return false;
            const row=i=>mix(data[i*w+a],data[i*w+a+1],u-a);
            if(mix(row(b),row(b+1),v-b)>=.09*255)return false;
          }
          return true
        }
        for(const path of f.paths)for(const p of path.getSpacedPoints(192))if(!open(p.x,p.z))return false;
        for(const e of f.ellipses)for(let i=0;i<120;i++){
          const t=TAU*i/120;if(!open(e.x+e.rx*cos(t),e.z+e.rz*sin(t)))return false
        }
        return f.paths.length>=2&&f.ellipses.length>0
      } finally {if(!existing)tex.dispose()}
    })()""")
    act('events-stop')
    check('season===1&&sunSlot===1&&uniforms.uSeason.value===1')
    act('weather')
    act('season','2')
    check('season===2&&sunSlot===1&&profile.extras.day.follow')
    act('season','1')
    close()
    act('teleport','west')
    guide()
    start_trip()
    print('PASS air, pause, save, resume, navigation and real walking')
    do_course()
    check('profile.attended===1&&sunSlot===2&&uniforms.uSun.value.y>.89')
    eat()
    guide()
    check(run+".selected===3&&sunSlot===3&&uniforms.uSun.value.x<0")
    click('day-place','ling')
    click('day-go')
    guide()
    click('day-do')
    click('answer')
    check(run+".study==='ling'&&period===1")
    close()
    act('teleport','main')
    act('camera')
    act('snap')
    check("!!mode.review&&"+run+".after===null")
    act('done')
    guide()
    click('day-go')
    shot('lake',True)
    guide()
    click('day-do')
    check("mode.kind==='camera'")
    act('snap')
    check("!!mode.review&&"+run+".after==='lake'&&period===1")
    act('done')
    check('period===3')
    before=js('profile.gifts')
    check('profile.extras.day.days===0')
    assert finish(0)==before+12
    check("campusWeather.clock==='auto'&&!campusWeather.autoSeason&&campusWeather.weather==='auto'")
    assert js('campusWeather.capture().skyHour')==resumed
    check('profile.extras.day.days===1')
    keepsake(1,photo=True)
    print('PASS repeat class, lunch, library study, lake photo and unique reward')
    click('day-start')
    click('day-clock')
    check("!profile.extras.day.follow&&campusWeather.clock==='auto'")
    click('day-pin',3)
    click('day-place','lab')
    click('day-go')
    guide()
    click('day-do')
    for i in range(3):
        act('loadBeam',i)
        js('tickTest(7,100)')
    act('reportBeam')
    act('answerBeam',0)
    check(run+'.study===null')
    act('answerBeam',1)
    check(run+".study==='lab'")
    act('done')
    act('teleport','cat0')
    js('visitKitty(0)')
    act('petCat')
    act('petCat')
    check(run+'.cat===0')
    act('done')
    guide()
    click('page','bus')
    click('goBus')
    act('board',1)
    check(run+".bus&&mode.kind==='bus'")
    act('done')
    act('teleport','west')
    guide()
    start_trip()
    do_course()
    eat()
    guide()
    click('day-place','track')
    click('day-go')
    guide()
    click('day-do')
    act('runPush')
    js("for(let i=0;i<1100&&!mode.done;i++)tickActivities(.08)")
    check(run+".after==='track'&&"+run+".lap>0&&"+run+".lap===mode.time&&mode.done")
    act('done')
    before=js('profile.gifts')
    assert finish(2)==before+18
    check("profile.extras.day.days===2&&profile.extras.day.history.length===2")
    keepsake(2)
    click('day-back')
    click('day-log',1)
    check("dom('page').textContent.includes('第 1 天的日记')")
    # A real export/import must keep the diary, never issue the reward again.
    with p.expect_download() as dl:
        act('export')
    payload=dl.value.path().read_bytes()
    record=json.loads(payload)
    assert record['extras']['day']['days']==2 and len(payload)<131072
    p.set_input_files('#importFile',{'name':'day.json','mimeType':'application/json','buffer':payload})
    p.wait_for_selector('[data-act=confirmRestore]',timeout=20000)
    act('confirmRestore')
    check('profile.extras.day.days===2&&profile.gifts==='+str(before+18))
    guide()
    click('day-log',0)
    check("dom('page').textContent.includes('400 米')&&dom('page').textContent.includes('简支梁')")
    print('PASS report, lap, optional detours, replay, journal history and export/import')
    # The start location is the door where the last diary was saved. From
    # here no teleport, map-door shortcut or coordinate writes are allowed.
    click('day-back')
    click('day-start')
    check("!indoor&&!walker.fly&&"+run+".road===0")
    start_distance=js("profile.walked")

    # Re-enable the timetable after testing manual lighting on day two.
    if not js("profile.extras.day.follow"):
        click('day-clock')
    check("period===0&&sunSlot===1&&profile.extras.day.follow")
    samples=[]
    if stride:
        folder=out/'walk'
        folder.mkdir(parents=True,exist_ok=True)

        def save_walk(info, jpg):
            pixels=base64.b64decode(jpg,validate=True)
            assert pixels.startswith(b'\xff\xd8') and len(pixels)>3200,info
            name=f'{len(samples):03d}-{round(info["metres"]):04d}m.jpg'
            (folder/name).write_bytes(pixels)
            samples.append(dict(file=name,**info))
            (folder/'eye.json').write_text(json.dumps(samples,ensure_ascii=False,indent=1))

        p.expose_function('saveWalk',save_walk)
        js("window.testStride="+str(stride)+";window.testStart=profile.walked;walker.third=false;void 0")

    def follow(destination, room='', command='day-guide'):
        click(command)
        p.wait_for_function("sessionEval('!route||!route.pending')", timeout=50000)
        check("route?.target.day&&route?.target.id==='"+destination+"'&&route.outline.length>1")
        if command=='day-guide':
            stage={'one':[0,1],'five':[0,2],'bo':[0,3],'lake':[1,0],'xibed':[3,0]}[destination]
            assert js('[period,sunSlot]')==stage,destination
        outcome=js("""(async()=>{
          const current=route;
          let frames=0,last=-Infinity,pending=0;
          // Drawing only the samples would freeze cars in the crossing
          // for dozens of metres. Advance the real game ticks between
          // captures without paying for an image at every physics step.
          const traffic=dt=>{
            walkingView();
            const p=camera.position,ctx={camera,night,season,x:p.x,z:p.z,h:p.y,indoor,person:localAvatar()};
            for(const tick of ticks)tick(elapsed,dt,ctx)
          };
          const sample=async()=>{
            last=profile.walked;
            updateHUD(true);
            testDraw=true;
            try{renderWalk(pending,true)}finally{testDraw=false}
            pending=0;
            const gl=renderer.getContext(),eye=camera.position.toArray(),h=eye[1]-walker.y;
            if(gl.isContextLost()||gl.getError()||walker.third||h<1.35||h>2.1)throw Error('invalid eye frame '+eye);
            await saveWalk({to:current.target.id,metres:last-testStart,eye,h,period,sunSlot,
                yaw:walker.yaw,pitch:walker.pitch,turn:dom('objective').querySelector('.day-turn')?.textContent,
                calls:renderer.info.render.calls,triangles:renderer.info.render.triangles},
                screenCanvas.toDataURL('image/jpeg',.937).split(',')[1])
          };
          try{
            for(const b of current.outline.slice(1)){
              releaseMotion();pressed.add('KeyW');
              const distance=()=>hypot(b.x-walker.x,b.z-walker.z);
              let halt=Math.ceil(distance()/.04)+60;
              while(distance()>.009&&halt--){
                walker.yaw=atan2(b.x-walker.x,walker.z-b.z);
                const dt=min(.018,distance()/profile.pace);
                travelSteps(dt);
                if(window.testStride){
                  elapsed+=dt;pending+=dt;
                  if(profile.walked-last>=testStride)await sample();
                  else if(pending>=.108){traffic(pending);pending=0}
                }
                if((++frames%10)===0&&!current.pending){
                  routeUpdate();
                  if(!route)break;
                  if(current!==route)return ['recalculation',walker.x,walker.z,b];
                }
              }
              if(!route)break;
              if(distance()>.011)return ['stopped',walker.x,walker.z,b];
            }
            updateHUD(true);
            if(window.testStride&&profile.walked-last>1)await sample();
            return [route?'not arrived':'arrived',frames,profile.walked,offers.map(a=>a.s)];
          }finally{releaseMotion()}
        })()""")
        assert outcome[0]=='arrived', (destination,outcome)
        print('Walked to',destination,'after',round(outcome[2]-start_distance),'m, actions',outcome[3])
        if stride:
            shot('approach-'+destination,True)
        if touch:
            p.locator('#hint').tap(timeout=5500)
        else:
            p.keyboard.press('e')
        if room:
            check("indoor==='"+room+"'")
            if stride:
                shot('entrance-'+room,True)

    follow('one','class')
    check(run+'.road===80')
    guide()
    click('day-do')
    click('beginClass',0)
    click('answer')
    click('day-letter')
    shot('invitation')
    click('day-accept')
    check(run+'.bookmark===1')
    act('day-return')
    check(run+'.bookmark===1')
    click('day-back')
    follow('five','five')
    guide()
    click('day-do')
    click('drawMeal')
    click('taste')
    click('day')
    follow('bo','read')
    # A remote re-read is insufficient. Reach the book in the real aisle.
    act('day-return')
    check(run+'.bookmark===1')
    js("""(()=>{
        try{
            pressed.add('KeyW');
            for(let n=0;n<280&&walker.z>-4.86;n++)travelSteps(.018);
            updateHUD(true);
        }finally{releaseMotion()}
    })()""")
    check("offers[0]?.s.includes('红色书签')")
    if touch:
        p.locator('#hint').tap()
    else:
        p.keyboard.press('e')
    click('day-return')
    check(run+'.bookmark===2')
    shot('bookmark')
    click('close')
    guide()
    click('day-do')
    click('answer')
    click('day')
    follow('lake')
    check("mode.kind==='camera'")
    act('snap')
    act('done')
    guide()
    follow('xibed')
    if stride:
        assert {a['to'] for a in samples}=={'one','five','bo','lake','xibed'}
        print('PASS',len(samples),'eye-height samples along a continuous day')
        js("window.testStride=0;void 0")
    gifts=js('profile.gifts')
    check(run+'.foot>1000&&'+run+'.ride===0')
    click('day-write')
    check(run+'!=null' + "&&!dom('dayLine').validity.valid")
    p.locator('#dayLine').fill('和小凌约好，明天走水杉路。')
    click('day-write')
    check("profile.extras.day.days===3&&!"+run+"&&profile.walked>"+str(start_distance+1000))
    check("profile.gifts==="+str(gifts+15)+"&&profile.extras.day.history[0].bookmark===2")
    check("dom('page').textContent.includes('明天走水杉路。')&&dom('page').textContent.includes('凌工路二号')")
    shot('third')
    keepsake(3,photo=True,own='明天走水杉路。')
    print('PASS full day on foot with guided approaches, door prompts and real return')
    # Try to reclaim a physical object using a copy in the handbook.
    p.reload(timeout=120000)
    load()
    check("profile.extras.day.history[0].line==='和小凌约好，明天走水杉路。'&&profile.found.includes('book')")
    guide()
    click('day-log',0)
    keepsake(3,photo=False)
    click('day-start')
    click('day-pin',1)
    click('day-go')
    guide()
    click('day-do')
    click('beginClass',0)
    click('answer')
    click('day-letter')
    click('day-accept')
    act('readNote',1)
    check("panelKey==='note'&&indoor==='class'&&!document.querySelector('[data-act=day-return]')")
    act('day-return')
    check(run+'.bookmark===1')
    close()
    act('teleport','west')
    act('bike')
    js("pressed.add('KeyW');for(let i=0;i<44;i++)travelSteps(.045);releaseMotion();saveProgress()")
    check(run+'.ride>0&&'+run+'.foot===0&&'+run+'.rode')
    act('weather')
    act('period',2)
    check("!profile.extras.day.follow&&sunSlot===0&&period===2")
    print('PASS time of day, diary text, remote re-reading, cycling and manual override')
    close()
    guide()
    click('day-pin',3)
    click('day-place','bo')
    click('day-go')
    guide()
    click('page','focus')
    click('focus-seat',17)
    click('focus-start')
    check("mode?.kind==='focus'&&"+run+".study===null")
    js("""(()=>{
      const orig=Date.now;
      try{
        const deadline=profile.extras.focus.due*1000;
        Date.now=()=>deadline-4500;document.dispatchEvent(new Event('visibilitychange'));
        if(profile.extras.day.run.study!==null)throw Error('early study reward');
        Date.now=()=>deadline+800;document.dispatchEvent(new Event('visibilitychange'));
      }finally{Date.now=orig}
    })()""")
    check(run+".study==='focus'&&profile.focusCount===1")
    print('PASS focus clock at the actual library seat')

    # The next day recalls the returned bookmark. Keep using the actual
    # buttons and collision solver in all four remaining letters.
    def more_road():
        if js(run+'.road<80'):
            act('teleport','west')
            guide()
            click('day-pin',0)
            start_trip()

    def around_shelves(steps):
        js("""(()=>{
          for(const [x,z] of """ + json.dumps(steps) + """){
            const d=()=>hypot(x-walker.x,z-walker.z);
            try{
              releaseMotion();pressed.add('KeyW');
              for(let k=0;d()>.028&&k<550;k++){
                walker.yaw=atan2(x-walker.x,walker.z-z);
                travelSteps(min(.018,d()/profile.pace));
              }
              if(d()>.05)throw Error('Blocked at '+[walker.x,walker.z]);
            }finally{releaseMotion()}
          }
          updateHUD(true);
        })()""")

    def solve(chapter,answer):
        check("panelKey==='note'&&"+run+".bookmark===1&&"+run+".chapter==="+str(chapter))
        check("studentNotes[reviewNote]===deskLetters["+str(chapter)+"].note")
        check("document.querySelectorAll('[data-act=day-answer]').length===3")
        act('day-answer',-1)
        act('day-return')
        check(run+'.bookmark===1')
        shot('note-'+str(chapter))
        if chapter!=4:
            click('day-answer',(answer+1)%3)
            check("!!dom('dayRetry').textContent&&"+run+'.bookmark===1')
        click('day-answer',answer)
        check("panelKey==='day'&&"+run+".bookmark===2&&profile.extras.day.mail==="+str(chapter))
        check("document.querySelectorAll('.day-stamps .posted').length==="+str(chapter+1))
        if chapter==4:
            act('day-answer',0)
            check(run+".reply===2&&dom('page').textContent.includes('合影')")
        shot('response-'+str(chapter))
        click('close')

    def rest_of_day(chapter):
        if js(run+'.lunch===null'):
            guide()
            click('day-pin',2)
            close()
            eat()
        if js(run+'.study===null'):
            guide()
            click('day-pin',3)
            click('day-place','bo')
            click('day-go')
            guide()
            click('day-do')
            click('answer')
            close()
        guide()
        click('day-place','track')
        click('day-go')
        guide()
        click('day-do')
        act('runPush')
        js("for(let i=0;i<1100&&!mode.done;i++)tickActivities(.08)")
        act('done')
        before=js('profile.gifts')
        assert finish(0)==before+15
        check("profile.extras.day.history[0].chapter==="+str(chapter)+"&&profile.extras.day.mail==="+str(chapter+1))
        check("document.querySelectorAll('.day-stamps .posted').length==="+str(chapter+1))

    more_road()
    guide()
    check(run+'.chapter===1&&profile.extras.day.mail===1')
    click('day-letter')
    # Use the shortcut to the arch, then walk the final segment on the
    # outdoor path. A visit to the landmark alone cannot retrieve the paper.
    click('day-visit')
    check("!indoor&&route?.target.errand&&"+run+".bookmark===1")
    p.wait_for_function("sessionEval('route&&!route.pending')",timeout=40000)
    check('route.outline.length>=2')
    check("""(()=>{
       const n=deskLetters[1].note,t=B.studyTable,goal=route.target;
       const chairs=benchSpots.filter(s=>hypot(s.x-t.x,s.z-t.z)<1.4);
       // The last arrow ends on the path. It must not award arrival
       // before the book can be read. Approach each stool from the back.
       return chairs.length===4&&noteReach(n,goal.x,goal.z)>=goal.reach&&
         noteReach(n,t.x+3.4,t.z)<0&&chairs.every(s=>{
           const d=.78/hypot(s.x-t.x,s.z-t.z);
           const x=s.x+(s.x-t.x)*d,z=s.z+(s.z-t.z)*d;
           return passable(x,z,.32)&&noteReach(n,x,z)>0
         })
    })()""")
    around_shelves(js('route.outline.slice(1).map(b=>[b.x,b.z])'))
    check("offers[0]?.s.includes('树影下的笔记')")
    if touch:
        p.locator('#hint').tap()
    else:
        p.keyboard.press('e')
    solve(1,1)
    rest_of_day(1)
    print('PASS second letter, real walk from wooden arch and support load note')

    for chapter,room,steps,answer in (
        (2,'lingread',[[5610.82,10.5],[5610.82,-.8],[5608.31,-.8],[5608.31,-9.95]],0),
        (3,'museum',[[5404,1.9],[5404,-6.31],[5400,-6.31]],2),
        (4,'haiyu',[[6000,-6.69],[5997.45,-6.69]],2),
    ):
        click('day-start')
        close()
        more_road()
        do_course()
        guide()
        click('day-letter')
        click('day-accept')
        if chapter==2:
            # A save between accepting a letter and visiting the library.
            p.reload(timeout=120000)
            load()
            guide()
            click('day-letter')
        check(run+'.chapter==='+str(chapter)+'&&'+run+'.bookmark===1')
        follow(js('deskLetters['+str(chapter)+'].note[2]'),room,'day-find')
        guide()
        check("!!document.querySelector('.day-nearby')&&!document.querySelector('[data-act=day-open]')")
        shot('finding-'+room)
        close()
        around_shelves(steps)
        check("offers[0]?.s.includes(deskLetters["+str(chapter)+"].note[1])")
        if room=='museum':
            guide()
            click('day-open')
        elif touch:
            p.locator('#hint').tap()
        else:
            p.keyboard.press('e')
        solve(chapter,answer)
        rest_of_day(chapter)
        print('PASS visit and stamp',chapter+1,room)

    check("profile.owned.includes('deskPost')&&profile.extras.day.history.length===7")
    check("dom('page').textContent.includes('拍张合影')&&profile.extras.day.history[0].reply===2")
    p.reload(timeout=120000)
    load()
    guide()
    click('day-log',0)
    check("dom('page').textContent.includes('拍张合影')&&profile.extras.day.history[0].reply===2")
    click('day-start')
    check(run+'.chapter===0&&profile.extras.day.mail===5')
    print('PASS five letters, one stamp per day, personalized finale, reload and replay')
    assert not errors,errors


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--webgl',action='store_true')
    ap.add_argument('--touch',action='store_true')
    ap.add_argument('--output',type=Path)
    ap.add_argument('--walk-stride',type=int,default=0,metavar='METRES')
    args=ap.parse_args()
    if args.walk_stride and (args.walk_stride<15 or not (args.output and args.webgl)):
        ap.error('--walk-stride requires at least 15 metres, --output and --webgl')
    if args.output:
        args.output.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory() as tmp,sync_playwright() as pw:
        file=Path(tmp)/'test.html'
        if args.webgl:
            private_build(file,True)
        else:
            file.write_text(make_html(file,None),encoding='utf-8')
        server,url=view.local_preview(file)
        b=view.launch(pw,'soft' if args.webgl else 'cpu')
        try:
            size=(844,390) if args.touch else (1280,800)
            page=b.new_page(viewport=dict(zip(('width','height'),size)),is_mobile=args.touch,has_touch=args.touch)
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('console',lambda m:errors.append(m.text[:1100]) if m.type=='error' else None)
            page.route('**/*', lambda r:r.continue_() if r.request.url.startswith((url,'blob:','data:')) else r.abort())
            page.goto(url,timeout=120000)
            play(page,args.touch,errors,args.output,args.webgl,args.walk_stride)
        finally:
            b.close()
            server.shutdown()
            server.server_close()


if __name__=='__main__':
    main()
