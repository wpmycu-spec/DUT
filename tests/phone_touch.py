"""Phone UI integration tests. A private Chromium build substitutes a 2D
calibration swatch for WebGL, and uses an isolated browser profile.
No host, server, network account or share target is used.
Run separately with Playwright and Chromium, e.g.

    python -B tests/phone_touch.py 320 568
    python -B tests/phone_touch.py 390 844 --safe 47 0 34 0 --realtime
    python -B tests/phone_touch.py 740 360 --safe 0 44 21 44

--output DIR saves the inspected UI states and a hit-test log.
--safe values replace the CSS environment insets in the test build only.
The two other layouts are also checked across rotation with a live route.
The field-test clock and download are checked. FPS is not a GPU benchmark.
"""
import argparse
import json
from pathlib import Path
import shutil
import sys
import tempfile

from playwright.sync_api import sync_playwright, TimeoutError as PWTimeout

from camera_browser import CPU
from session_browser import private_build


def make_html(dest, insets):
    private_build(dest, False)
    html = dest.read_text(encoding='utf-8')
    # camera_browser's substitute supports full-resolution postcard exports.
    beginning = html.index('const renderer={info:{render:{calls:0,triangles:0}},')
    end = html.index('setPixelRatio(){}};', beginning) + len('setPixelRatio(){}};')
    html = html[:beginning] + CPU + 'renderer.info={render:{calls:0,triangles:0}};' + html[end:]
    assert html.count('actualRender(dt,force,{person:local})')==1
    html = html.replace('actualRender(dt,force,{person:local})','if(mode?.kind==="camera"||mode?.kind==="wed")renderer.calibration()')
    head, tail = html.split('</style>', 1)
    for edge,px in zip(('top','right','bottom','left'),insets or [0]*4):
        head = head.replace('env(safe-area-inset-'+edge+')',f'var(--test-{edge},{px}px)')
    html = head+'</style>'+tail
    return html


class Touch:
    def __init__(self,page,out,realtime):
        self.realtime=realtime
        self.page=page
        self.out=out
        self.dump=[]
        self.cdp=page.context.new_cdp_session(page)
        self.failed=[]
    def js(self,s):
        return self.page.evaluate('s=>sessionEval(s)',s)
    def run(self,s):
        return self.js(s+';void 0')
    def frame(self,n=1,ms=35):
        self.run(f'tickTest({n},{ms});updateHUD(true)')
    def wait(self,s,timeout=12000):
        self.page.wait_for_function('s=>!!sessionEval(s)',arg=s,timeout=timeout)
    def tick(self):
        self.page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))')
    def snap(self,key,root='',dump=True):
        self.tick()
        report=self.page.evaluate("""scope=>{
          const label=a=>a.id||a.dataset.act&&a.dataset.act+(a.dataset.val?'/'+a.dataset.val:'')||a.tagName;
          const rect=r=>[r.x,r.y,r.width,r.height].map(Math.round);
          const scan=el=>{
            const r=el.getBoundingClientRect();
            if(!r.width||!r.height||getComputedStyle(el).visibility!=='visible')return null;
            // A clipped row of a user-scrollable pane is not a blocked control.
            const cx=r.left+r.width/2,cy=r.top+r.height/2;
            if(cx<0||cy<0||cx>innerWidth||cy>innerHeight)return null;
            for(let a=el.parentElement;a;a=a.parentElement){
              const c=getComputedStyle(a),b=a.getBoundingClientRect();
              const left=b.left+a.clientLeft,top=b.top+a.clientTop;
              if(c.overflowX!=='visible'&&(cx<left||cx>=left+a.clientWidth))return null;
              if(c.overflowY!=='visible'&&(cy<top||cy>=top+a.clientHeight))return null;
            }
            const samples=[.21,.5,.79].flatMap(x=>[.21,.5,.79].map(y=>document.elementFromPoint(r.x+r.width*x,r.y+r.height*y)));
            const hits=samples.filter(e=>el.contains(e)).length;
            const cover=samples[4]?.closest('button,input,textarea,select,#joystick')||samples[4];
            return [label(el),...rect(r),hits,cover?label(cover):'outside'];
          }
          const root=scope?document.querySelector(scope):document;
          const keys=[...root.querySelectorAll('button:not([disabled]),input,select,#joystick')].map(scan).filter(Boolean);
          const overflow=[...root.querySelectorAll('#here,#utilities,#actionbar,#also,#book,#page,.lc-picks,.lc-paper,.map-wrap,#selection,#tripState,.creator-info,#atelier,.postHeader,.letterButtons,.salute,.scene-id,.cinema-band')].filter(o=>o.clientWidth&&o.scrollWidth>o.clientWidth+1&&getComputedStyle(o).overflowX!=='auto').map(o=>[o.id||o.className,o.clientWidth,o.scrollWidth]);
          const bad=keys.filter(([id,x,y,w,h,hits,cover])=>hits===0||scope==='#hud'&&hits<9);
          return {keys,bad,overflow};
        }""",root)
        self.dump.append(dict(key=key,**report))
        if report['overflow'] or report['bad']:
            self.failed.append((key,report['overflow'],report['bad'][:5]))
            print('CHECK',self.failed[-1])
        if self.out:
            (self.out/'hit.json').write_text(json.dumps(self.dump,indent=1,ensure_ascii=False),encoding='utf-8')
            if dump:self.page.screenshot(path=self.out/(key+'.jpg'),quality=86,timeout=60000,animations='disabled')
        return report
    def tap(self,selector):
        locator=self.page.locator(selector).first
        try:
            locator.tap(timeout=5500)
        except PWTimeout as e:
            self.snap('stuck-'+str(len(self.dump)))
            raise AssertionError('unreachable '+selector+' '+str(e)[:440])
        return locator
    def act(self,key,val=None,root=''):
        if (root=='#actionbar' or key in ('bell','angle')) and not self.page.locator('#actionbar').is_visible():
            self.tap('#quickMenu')
        if key=='handbook' and not self.page.locator('#utilities .journal').is_visible():
            self.tap('#toggleHudHeader')
        more='' if val is None else f'[data-val="{val}"]'
        return self.tap(f'{root} button[data-act="{key}"]{more}:visible')
    def event(self,kind,pts):
        self.cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[dict(x=x,y=y,id=i+1) for i,(x,y) in enumerate(pts)]})
    def drag(self,seq,hold=None):
        self.event('touchStart',seq[0])
        try:
            for pts in seq[1:]:self.event('touchMove',pts)
            if hold:hold()
        finally:self.event('touchEnd',[])
        # A physical thumb takes time to return to the next target. A tap in
        # the same frame as a fling can be consumed by Chromium's gesture queue.
        self.page.wait_for_timeout(290)
    def box(self,sel):
        b=self.page.locator(sel).first.bounding_box()
        return b['x'],b['y'],b['width'],b['height']
    def swipe_strip(self,sel):
        el=self.page.locator(sel)
        x,y,w,h=self.box(sel)
        a,b=el.evaluate('e=>[e.clientWidth,e.scrollWidth]')
        if b<=a+1:return
        x+=a*.81
        y+=h*.53
        self.drag([[(x-a*f,y)] for f in (0,.08,.20,.35,.55)])
        self.page.wait_for_function('s=>document.querySelector(s).scrollLeft>10',arg=sel)
        # A tap while inertia is active stops the swipe in mobile Chromium.
        el.evaluate("""async el=>{
          let x=el.scrollLeft,stable=0;
          for(let i=0;i<120&&stable<6;i++){
            await new Promise(requestAnimationFrame);
            stable=x===el.scrollLeft?stable+1:0;
            x=el.scrollLeft
          }
        }""")
    def slider(self,sel):
        self.tap(sel)
        x,y,w,h=self.box(sel)
        self.drag([[(x+w*f,y+h*.5)] for f in (.43,.63,.81)])
    def swipe_view(self):
        x,y=self.page.viewport_size['width']*.48,self.page.viewport_size['height']*.50
        old=self.js('[walker.yaw,walker.pitch]')
        self.drag([[(x+f*44,y+f*25)] for f in (0,.22,.56,1.)])
        new=self.js('[walker.yaw,walker.pitch]')
        assert new[0]>old[0] and new[1]<old[1], (old,new)
        return new[0]-old[0],old[1]-new[1]
    def enter(self):
        self.wait('window.gameStarted||!dom("fatal").hidden',240000)
        assert self.js("dom('fatal').hidden&&touched")
        self.run("Object.assign(profile,{audio:false,still:true,quality:0,autoQuality:false});applyQuality();paintEntry()")
        size=self.page.viewport_size
        if size['width']<size['height']:
            self.page.locator('#rotatePhone').wait_for()
            self.snap('00-rotate','#rotatePhone')
            self.page.set_viewport_size(dict(width=size['height'],height=size['width']))
            self.page.locator('#rotatePhone').wait_for(state='hidden')
        self.snap('01-intro','#prologue')
        self.tap('#launchKey')
        self.snap('02-flight','#beforeTrip')
        original=self.js('profile.subtitles')
        self.act('tripToggle','subtitles')
        assert self.js('profile.subtitles')!=original
        self.act('tripToggle','subtitles')
        self.act('closeTrip',root='#beforeTrip footer')
        self.tap('#unseal')
        self.wait("!dom('document').hidden")
        self.snap('03-letter','#prologue')
        self.tap('#recipient')
        self.page.keyboard.insert_text('九月新生')
        self.act('fold')
        self.tap('#unseal')
        self.wait("!dom('document').hidden")
        self.act('ride',root='#document')
        self.snap('04-creator','#atelier')
        self.act('style','tab3')
        assert self.js("dom('major').value===''")
        self.tap('#year')
        self.page.keyboard.insert_text('2026')
        self.snap('05-major','#atelier')
        self.act('saveLook')
        assert self.js("activeScene==='ride' && profile.name==='九月新生'&&profile.major===''&&profile.year==='2026'")
        self.act('pause')
        self.snap('06-pause','#cinema')
        self.act('cutTo','7.05')
        self.act('leaveRide')
        self.frame()
        assert self.js("profile.arrived&&activeScene==='walk'&&!walker.third")
        self.snap('07-arrival','#hud')
        self.tap('#arrivalChoice [data-act=gate-open]')
        assert self.js("panelKey==='gate'&&!profile.extras.gate&&!profile.extras.day.run")
        self.snap('07-invitation','#panel')
        self.tap('#panel [data-act=close]')
        self.tap('#dayGuide')
        self.act('day-start')
        self.snap('07-day','#panel')
        self.act('day-pause')
        self.tap('#panel [data-act=close]')
        assert self.js('profile.extras.day.run.paused')
        self.snap('07-back','#hud')
        print('PASS letter, launch menu, creator, first-person entry')
    def bike(self):
        self.act('bike',root='#actionbar')
        assert self.js("walker.bike&&!walker.third")
        self.snap('08-bike','#hud')
        if self.page.locator('#tutorial button:visible').count():self.act('lessTips')
        self.act('bell')
        x,y,w,h=self.box('#joystick')
        x+=w/2;y+=h/2
        def ride():
            self.frame(14,40)
            assert self.js("walker.speed>2&&profile.cycled>0&&profile.bell>0")
        u,v=self.page.viewport_size['width']*.52,self.page.viewport_size['height']*.49
        start=self.js('walker.yaw')
        self.drag([[(x,y-f*h),(u+f*72,v+f*22)] for f in (0,.12,.33,.4)],ride)
        assert self.js('walker.yaw')-start>.025
        self.frame()
        assert self.js("!stick.y&&!stick.x")
        tx,ty,tw,th=self.box('#touchExtra [data-act=hold]')
        self.event('touchStart',[(tx+tw/2,ty+th/2)])
        self.frame(9,45)
        assert self.js("walker.speed<.1")
        self.event('touchEnd',[])
        self.act('bike',root='#actionbar')
        assert self.js("!walker.bike&&!walker.third")
        self.act('angle')
        assert self.js('walker.third')
        self.swipe_view()
        self.act('angle')
        print('PASS first-person riding, bell, steering stick, brake and view switching')
    def jump(self):
        # Keep the left thumb on the stick. A second touch normally sends
        # pointerdown without a compatibility mouse click in Chromium.
        self.run("placeWalker(-6.881,137.544,0);updateHUD(true)")
        x,y,w,h=self.box('#joystick')
        stick=(x+w*.5,y+h*.11)
        self.event('touchStart',[(x+w*.5,y+h*.5)])
        self.event('touchMove',[stick])
        def press(action):
            a,b,c,d=self.box('#touchExtra [data-act='+action+']')
            px,py=a+c*.5,b+d*.5
            self.event('touchStart',[stick,(px,py)])
            self.cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd',
                          'touchPoints':[dict(x=px,y=py,id=2)]})
            assert self.js("stick.y<-.98")
        for run in (True,False):
            press('sprint')
            assert self.js('sprintLock')==run
        press('hop')
        assert self.js('!walker.grounded&&walker.vy>0')
        self.frame(27,35)
        self.event('touchEnd',[])
        assert self.js('walker.z<134.9&&walker.grounded&&!stick.y&&passable(walker.x,walker.z,.284,walker.floor)')
        self.run("moveTo('west')")
        print('PASS two-thumb sprint switching and jump over the main plaza bollard')
    def map(self):
        self.act('map',root='#actionbar')
        assert self.js("mapState.fit==='campus'&&mapState.scale<.5")
        full = self.js('[mapState.x,mapState.z,mapState.scale]')
        self.act('placeInfo',root='#selection')
        assert self.page.locator('#placeDescription').is_visible()
        self.act('placeInfo',root='#selection')
        assert not self.page.locator('#placeDescription').is_visible()
        self.snap('09-map','#panel')
        self.act('zoomIn')
        scale=self.js('mapState.scale')
        self.act('zoomOut')
        assert self.js('mapState.scale')<scale
        self.act('centerMap')
        local=self.js('mapState.scale')
        self.act('wholeMap')
        assert self.js('mapState.scale')<local*.5
        assert self.js('[mapState.x,mapState.z,mapState.scale]') == full
        x,y,w,h=self.box('#plan')
        u=x+w*.45;v=y+min(h*.36,80)
        before=self.js('[mapState.x,mapState.scale]')
        self.drag([[(u+d,v)] for d in (0,11,32,52)])
        assert abs(self.js('mapState.x')-before[0])>1
        self.drag([[(u-d,v),(u+d,v)] for d in (16,25,33,51)])
        assert self.js('mapState.scale')>before[1]*1.3
        self.swipe_strip('#placeTabs')
        self.act('mapGroup','学习')
        assert self.js("mapState.group==='学习'")
        self.tap('#placeQuery')
        self.page.keyboard.insert_text('伯川')
        self.act('place','bo')
        self.snap('10-select','#panel')
        self.act('navigate','bo')
        self.wait('route&&!route.pending',30000)
        self.frame()
        assert self.js("route?.target.id==='bo'&&route.outline.length>1&&!dom('objective').hidden")
        self.snap('11-route','#hud')
        print('PASS map, tap zoom, drag, pinch, search and walking directions')
    def rotated_hud(self,stage):
        # Keep the same player and navigation state while the phone rotates.
        original = self.page.viewport_size
        sizes = [(740,360,[0,44,21,44]),(390,844,[47,0,34,0]),(320,568,[0]*4)]
        try:
            for width,height,edges in sizes:
                if width == original['width'] and height == original['height']:continue
                self.page.evaluate("""a=>['top','right','bottom','left'].forEach((key,i)=>
                  document.documentElement.style.setProperty('--test-'+key,a[i]+'px'))""",edges)
                self.page.set_viewport_size(dict(width=width,height=height))
                self.tick()
                if width<height:
                    self.page.locator('#rotatePhone').wait_for()
                    prev=self.js('[walker.x,walker.z,elapsed,route?.target.id]')
                    self.frame(8)
                    assert self.js('[walker.x,walker.z,elapsed,route?.target.id]')==prev
                    self.snap(f'{stage}-rotate-{width}','#rotatePhone')
                else:
                    self.page.locator('#rotatePhone').wait_for(state='hidden')
                    self.snap(f'{stage}-rotate-{width}','#hud')
        finally:
            self.page.evaluate("""()=>['top','right','bottom','left'].forEach(key=>
              document.documentElement.style.removeProperty('--test-'+key))""")
            self.page.set_viewport_size(original)
            self.tick()
    def settings(self):
        yaw,pitch=self.swipe_view()
        assert min(yaw,pitch)>.01
        self.act('handbook',root='#utilities')
        self.wait("panelKey==='map'")
        self.act('page','profile','#tabs')
        self.wait("panelKey==='profile'")
        self.snap('12-book','#panel')
        self.swipe_strip('#tabs')
        self.tap('#book>.cross')
        self.act('settings')
        self.snap('13-setting','#panel')
        for which in ('touchSensitivity','verticalSense','bikeTurn'):
            sel='#page input[data-tune="'+which+'"]'
            old=self.js('profile.'+which)
            self.slider(sel)
            assert self.js('profile.'+which)!=old
        self.act('settingsTab','visual')
        self.snap('14-graphics','#panel')
        self.act('perfStart')
        self.frame(2)
        self.page.wait_for_function("!document.querySelector('#messages')?.children.length",timeout=10000)
        assert self.js('fieldRun!==null')
        self.snap('15-timer','#hud')
        tuned_yaw,tuned_pitch=self.swipe_view()
        assert tuned_yaw>yaw*1.1 and tuned_pitch>pitch*1.1, (yaw,pitch,tuned_yaw,tuned_pitch)
        self.act('fly',root='#actionbar')
        self.frame()
        assert self.js("walker.flyReady&&!walker.fly&&walker.grounded&&dom('travel').textContent.includes('起飞')")
        self.act('hold','Space','#touchExtra')
        self.frame(24,40)
        assert self.js("walker.fly&&!walker.flyReady&&!held('Space')&&abs(walker.y-walker.floor-2.5)<.01")
        self.rotated_hud('15b')
        self.snap('15b-flight','#hud')
        x,y,w,h=self.box('#touchExtra [data-act=sprint]')
        self.page.touchscreen.tap(x+w/2,y+h/2)
        print('sprint directly tapped during test',self.js('[sprintLock,!!fieldRun]'))
        assert self.js('sprintLock&&!!fieldRun'), 'sprint button was blocked by the timer'
        self.act('sprint')
        self.act('fly',root='#actionbar')
        self.frame()
        if self.realtime:
            self.js("""new Promise(resolve=>{
              const start=performance.now();let prev=start;
              function step(){
                const now=performance.now();
                tickTest(1,now-prev);
                prev=now;
                if(!fieldRun||now-start>23000){resolve();return}
                setTimeout(step,63)
              }
              setTimeout(step,63)
            })""")
        else:self.frame(158,98)
        self.page.wait_for_function("!document.querySelector('#messages')?.children.length",timeout=10000)
        assert self.js('fieldReport?.time>=15&&!fieldRun')
        self.rotated_hud('16')
        self.snap('16-results','#hud')
        x,y,w,h=self.box('#objective')
        self.page.touchscreen.tap(x+w/2,y+h/2)
        discover=self.js('panelKey')
        print('route centre actually opened',discover)
        assert discover=='map', 'route centre incorrectly opened '+discover
        self.tap('#book>.cross')
        self.tap('#paceReport')
        self.snap('17-metrics','#panel')
        with self.page.expect_download(timeout=18000) as saved:self.act('perfSave')
        data=json.loads(Path(saved.value.path()).read_text(encoding='utf-8'))
        assert data['seconds']>=15 and data['intervals']>=3
        assert not {'name','x','z','scope'}.intersection(data)
        print('clock',data['seconds'],'seconds,',data['intervals'],'samples')
        self.tap('#book>.cross')
        print('PASS handbook, three sensitivity settings, 15s clock and performance JSON')
    def room(self):
        self.tap('#objective')
        assert self.js("mapState.fit==='route'")
        self.snap('18-route-map','#panel')
        self.act('mapDoor','bo')
        self.frame()
        self.snap('19-library','#hud')
        assert self.js("indoor==='read'&&!walker.third")
        self.tap('#hint')
        assert self.js("panelKey==='lesson'")
        self.tap('#book>.cross')
        self.tap('#interact button:has-text("选座自习")')
        assert self.js("panelKey==='focus'")
        self.act('focus-seat',3)
        assert self.page.locator('[data-act=focus-seat][data-val="3"]').first.get_attribute('aria-pressed')=='true'
        self.snap('20-indoor','#panel')
        self.tap('#book>.cross')
        self.act('exit',root='#actionbar')
        self.frame()
        assert self.js('!indoor')
        print('PASS walking target, door, indoor interaction and return')
    def camera(self):
        self.act('camera',root='#actionbar')
        self.frame()
        self.snap('21-camera','#activity')
        self.act('album-people','self')
        self.act('album-south')
        self.frame()
        self.snap('22-couple','#activity')
        self.act('album-self')
        self.act('album-theme','class')
        self.frame()
        self.snap('23-class','#activity')
        assert self.js("mode.actors.length===30")
        self.act('album-snap')
        self.wait("dom('lc-print')?.naturalWidth>1000")
        self.snap('24-postcard','#activity')
        self.act('album-paper',1)
        with self.page.expect_download(timeout=18000) as saved:self.act('album-save')
        photo=Path(saved.value.path()).read_bytes()
        assert photo.startswith(b'\xff\xd8') and photo.endswith(b'\xff\xd9') and len(photo)>20000
        self.act('album-back')
        print('PASS selfie, south gate, class photo, frame and JPEG download',len(photo))


def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('width',type=int)
    ap.add_argument('height',type=int)
    ap.add_argument('--safe',type=int,nargs=4)
    ap.add_argument('--output',type=Path)
    ap.add_argument('--realtime',action='store_true',help='Step the CPU test clock using wall time for the 15 s field test')
    args=ap.parse_args()
    if args.output:args.output.mkdir(exist_ok=True,parents=True)
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        edges=args.safe
        if edges and args.width<args.height:
            edges=[0,max(edges),min(21,edges[2]),max(edges)]
        html=make_html(Path(tmp)/'phone.html',edges)
        binary=shutil.which('chromium')
        channel='chrome' if not binary and sys.platform=='win32' and not Path(pw.chromium.executable_path).is_file() else None
        browser=pw.chromium.launch(headless=True,executable_path=binary,channel=channel,args=['--disable-gpu','--disable-webgl','--disable-software-rasterizer','--disable-background-networking','--disable-dev-shm-usage'])
        errors=[]
        try:
            p=browser.new_page(viewport=dict(width=args.width,height=args.height),is_mobile=True,has_touch=True,accept_downloads=True,reduced_motion='reduce')
            p.set_default_timeout(6000)
            p.on('pageerror',lambda e:(errors.append(str(e)),print(e)))
            url='https://test.invalid/phone'
            p.route('**/*',lambda r:r.fulfill(body=html,content_type='text/html;charset=utf-8') if r.request.url==url else r.continue_() if r.request.url.startswith(('blob:','data:')) else r.abort())
            p.goto(url,timeout=240000)
            test=Touch(p,args.output,args.realtime)
            for unit in ('enter','bike','jump','map','settings','room','camera'):
                try:getattr(test,unit)()
                except Exception:
                    if args.output:p.screenshot(path=args.output/'error.png',timeout=30000)
                    raise
                assert not errors,errors
            assert not test.failed,test.failed
        finally:browser.close()


if __name__=='__main__':
    main()
