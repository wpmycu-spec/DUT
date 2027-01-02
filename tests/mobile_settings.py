"""Landscape settings, phone HUD and saved choices on an isolated test page.

python -B tests/mobile_settings.py [--channel msedge] [--output DIRECTORY]
Uses phone_touch's CPU test harness. No GPU throughput is inferred here.
"""
import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from phone_touch import make_html, Touch, sync_playwright
from session_browser import view

# width, height, left/right cutouts and bottom system bar, in CSS pixels
SIZES = [(915,412,0,0,0), (844,390,47,0,21), (740,360,44,44,21), (568,320,0,0,0),
         (667,269,0,0,0), (568,232,0,0,0), (844,205,44,44,21), (480,246,0,0,0)]

# These siblings are positioned against the book, outside #page's scrollport.
# Probe the actual buttons, including after the right pane has scrolled.
CHECK = """([trip,w,h,l,r,b])=>{
 const el=document.getElementById(trip?'beforeTrip':'book'),q=s=>el.querySelector(s),
    pane=q(trip?'section':'#page'),box=el.getBoundingClientRect(),bad=[];
 if(box.width>=w*.92||box.height>=h*.94||box.left<l||box.right>w-r+.5||
    box.top<0||box.bottom>h-b+.5||Math.abs(2*box.left+box.width-w)>2)bad.push('frame');
 if(w>=840&&h>=380&&box.width*box.height>w*h*.46)bad.push('not compact');
 if(pane.scrollWidth>pane.clientWidth+1||el.scrollWidth>el.clientWidth+1)bad.push('width');
 for(const key of el.querySelectorAll('.pref-rail button,.pref-head button,.cross,.pref-presets button')){
   const a=key.getBoundingClientRect();
   if(!a.width||key.closest('.pref-presets')&&(a.top<box.top+38||a.bottom>box.bottom))continue;
   const id=key.dataset.val||key.dataset.act;
   if(a.width<35||a.height<35||a.top<box.top-1||a.bottom>box.bottom+1)bad.push(id+' bounds');
   if(![.22,.5,.78].every(x=>[.22,.5,.78].every(y=>
     key.contains(document.elementFromPoint(a.left+a.width*x,a.top+a.height*y)))))bad.push(id+' covered');
 }
 const size=s=>Number.parseFloat(getComputedStyle(q(s)).fontSize);
 if(size('.pref-rail button')>13||size('.pref-head h3')>16)bad.push('font size');
 const rail=q('.pref-rail nav'),label=q('.pref-head h3');
 if(rail.scrollHeight>rail.clientHeight+1)bad.push('hidden categories '+rail.scrollHeight+'/'+rail.clientHeight);
 if(label.scrollWidth>label.clientWidth+1)bad.push('header');
 return {bad,window:[box.width,box.height].map(Math.round),pane:[pane.clientWidth,pane.clientHeight],
         heading:label.textContent,screen:[w,h],active:q('.pref-rail [aria-pressed=true]').dataset.val};
}"""


def exercise(p, out):
    t = Touch(p, None, False)
    t.wait('window.gameStarted||!dom("fatal").hidden', 200000)
    assert t.js('touched && defaultPhoneHD && profile.quality===2 && profile.scale===.94')
    seen,issues = [],[]

    def resize(size):
        w,h,l,r,b = size
        p.evaluate("""a=>['left','right','bottom'].forEach((k,i)=>
            document.documentElement.style.setProperty('--test-'+k,a[i]+'px'))""", [l,r,b])
        p.set_viewport_size(dict(width=w,height=h))
        t.tick()

    def scan(trip, size, tab):
        t.tick()
        report = p.evaluate(CHECK, [trip,*size])
        seen.append(report)
        if out:
            (out/'settings.json').write_text(json.dumps(seen,ensure_ascii=False,indent=1),encoding='utf8')
            if report['bad'] or size[0] in (568,915):
                name = ('trip' if trip else 'walk')+f'-{size[0]}-{size[1]}-{tab}.png'
                p.screenshot(path=out/name, scale='css', animations='disabled')
        if report['active']!=tab or report['bad']:
            issues.append((size,trip,tab,report))
            print('CHECK',issues[-1],flush=True)

    t.tap('#launchKey')
    for size in SIZES:
        resize(size)
        for tab in ['controls','audio','arrival','visual']:
            t.act('tripSection',tab)
            scan(True,size,tab)
    resize(SIZES[0])
    t.act('quickProfile','fine')
    assert t.js('quality===2&&profile.scale===1&&!profile.shadowLimit&&profile.crowd===1')
    t.act('quickProfile','phone')
    t.act('tripSection','controls')
    t.slider('#beforeTrip input[data-tune=touchSensitivity]')
    tuned = t.js('profile.touchSensitivity')
    assert tuned>1.5 and t.js('JSON.parse(localStorage.getItem(SAVE_ID)).touchSensitivity')==tuned
    p.set_viewport_size(dict(width=412,height=915))
    p.locator('#rotatePhone').wait_for()
    resize(SIZES[0])
    p.locator('#rotatePhone').wait_for(state='hidden')
    assert t.js('dom("beforeTrip").open')
    t.act('closeTrip',root='#beforeTrip footer')
    t.run("Object.assign(profile,{audio:false,name:'横屏漫游',enrolled:true,arrived:true});enterGame('resume');tickTest();updateHUD(true)")
    hud = p.evaluate("""()=>['joystick','quickMenu','minimap','settings'].map(id=>{
      const e=document.getElementById(id),c=getComputedStyle(e);
      return [id,e.offsetWidth,e.clientWidth,e.clientHeight,c.borderLeftWidth]
    })""")
    print('Touch target, visible size and rim',hud,flush=True)
    assert hud[0][1]>=82 and 70<=hud[0][2]<=80 and hud[1][1]>=44 and 38<=hud[1][2]<=40, hud
    # 915 x 412 phone, with the larger map and a 2px touch rim.
    assert 94<=hud[2][1]<=100 and 90<=hud[2][2]<=96 and hud[2][2]==hud[2][3], hud
    assert hud[3][2]<=31
    t.act('settings')
    assert t.js('profile.touchSensitivity')==tuned
    assert p.locator('#tabs').is_hidden()
    # Compare the preview with the real pad. Its transparent rim remains a
    # hit target at both endpoints, even after changing hands or reopening.
    for scale,edge in [(.8,.01),(1.15,.99),(1,.57)]:
        t.act('showStick')
        x,y,w,h=t.box('input[data-tune=thumbScale]')
        p.touchscreen.tap(x+edge*w,y+h/2)
        t.wait(f'profile.thumbScale==={scale}')
        assert t.js(f'cleanProgress(JSON.parse(localStorage.getItem(SAVE_ID))).thumbScale==={scale}')
        sizes=p.evaluate("()=>[...document.querySelectorAll('.thumb-sample>*')].map(e=>e.offsetWidth)")
        if out and scale==1:
            p.screenshot(path=out/'thumb.png',scale='css',animations='disabled')
        t.tap('#book>.cross')
        actual=p.evaluate("()=>[joystick.clientWidth,quickMenu.clientWidth,joystick.offsetWidth,quickMenu.offsetWidth]")
        assert actual[2:]==[hud[0][1],hud[1][1]] and all(abs(x-y)<=2 for x,y in zip(actual,sizes)), (scale,actual,sizes)
        t.act('settings')
    for size in SIZES:
        resize(size)
        for tab in ['controls','visual','audio','save','help']:
            t.act('settingsTab',tab)
            scan(False,size,tab)
    resize(SIZES[0])
    t.act('settingsTab','visual')
    rail = p.locator('#page .pref-rail nav').element_handle()
    t.act('showBench')
    assert p.locator('#testTitle').evaluate("e=>e.getBoundingClientRect().top<innerHeight/2")
    scan(False,SIZES[0],'visual')
    cap = p.locator('#page [data-act=capFPS][data-val="30"]').element_handle()
    before = cap.evaluate("el=>{el.scrollIntoView({block:'center'});return el.getBoundingClientRect().top}")
    t.act('capFPS','30')
    assert cap.evaluate("""(el,y)=>el.isConnected && el.getAttribute('aria-pressed')==='true'
         && Math.abs(el.getBoundingClientRect().top-y)<1""",before)
    assert t.js('JSON.parse(localStorage.getItem(SAVE_ID)).frames===30')
    assert not p.locator('#page [data-act=quickProfile][aria-pressed=true]').count()
    assert p.locator('#settingsGoal').inner_text()=='30'
    t.act('togglePref','shadows')
    assert p.locator('[data-act=shadowLimit]').first.is_hidden()
    t.act('quickProfile','eco')
    assert p.locator('#page [data-act=togglePref][data-val=reflections]').get_attribute('aria-checked')=='false'
    assert p.locator('#page input[data-tune=scale]').input_value()=='0.78'
    t.act('resetPrefs','visual')
    assert t.js('profile.quality===2 && profile.scale===.94 && profile.frames===60')
    assert p.locator('[data-act=shadowLimit]').first.is_visible()
    assert p.locator('#page input[data-tune=scale]').input_value()=='0.94'
    t.run("applyQuality(true);fitBackBuffer()")
    assert '省电保护' in p.locator('#page #tripState').inner_text()
    t.act('goalFPS','60')
    t.wait("!metrics.recovering")
    t.run("fitBackBuffer()")
    assert p.locator('#settingsGoal').inner_text()=='60'
    assert '省电保护' not in p.locator('#page #tripState').inner_text()
    t.act('settingsTab','controls')
    assert rail.evaluate("el=>el.isConnected && el.querySelector('[aria-pressed=true]').dataset.val==='controls'")
    t.act('togglePref','boolLeft')
    assert t.js('profile.boolLeft && dom("page").scrollTop>0')
    scan(False,SIZES[0],'controls')
    t.act('settingsTab','help')
    t.tap('#page [data-act=handbook]')
    assert t.js("panelKey==='scenery'") and p.locator('#tabs').is_visible()
    # Entering settings from the handbook is a chapter change, not a
    # request to shrink the handbook to the floating HUD window.
    def phone_frame():
        return [p.locator(sel).bounding_box() for sel in ('#book','#book>.cross','#tabs')]

    for size in (SIZES[0],SIZES[2],SIZES[3],SIZES[-1]):
        resize(size)
        before = phone_frame()
        t.tap('#tabs [data-val=settings]')
        assert phone_frame()==before and p.locator('#tabs').is_visible()
        t.act('settingsTab','visual')
        assert p.locator('#page .pref-rail nav').evaluate("e=>e.scrollWidth<=e.clientWidth+1")
        if out:
            p.screenshot(path=out/f'chapter-{size[0]}.png',scale='css',animations='disabled')
        t.act('showBench')
        t.tick()
        assert p.evaluate("""()=>document.querySelector('.pref-rail').getBoundingClientRect().bottom
            <=document.querySelector('#testTitle').getBoundingClientRect().top+1""")
        t.act('settingsTab','controls')
        t.tap('#tabs [data-val=map]')
        assert phone_frame()==before and t.js("panelKey==='map'")
    resize(SIZES[0])
    t.tap('#book>.cross')
    t.act('settings')
    p.touchscreen.tap(8,200)
    assert t.js("!panelKey && !dragging && !stick.pointer")
    t.run("touched=false;settingsTab='controls';openPage('settings')")
    assert p.locator('#tabs').is_visible()
    assert p.locator('#page input[data-tune]').first.get_attribute('data-tune')=='sensitivity'
    p.set_viewport_size(dict(width=1440,height=900))
    p.wait_for_function("document.querySelector('#book').offsetWidth>800")
    # A slow frame can linger on any part of a transition. The HUD is
    # already hidden at the start, and the selected label changes polarity.
    p.emulate_media(reduced_motion='no-preference')
    first,minimum=p.evaluate(r"""()=>{
      const panel=document.getElementById('panel');
      // The initial OS preference was also saved to this test profile.
      const reduced=document.body.classList.contains('reduced');
      document.body.classList.remove('reduced');
      const controls=['controls','visual'].map(v=>panel.querySelector('[data-act=settingsTab][data-val='+v+']'));
      const light=c=>c.match(/[\d.]+/g).slice(0,3).reduce((sum,value,i)=>{
        const v=Number(value)/255;
        return sum+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
      },.05);
      panel.hidden=true;void panel.offsetWidth;panel.hidden=false;
      for(const a of panel.getAnimations())a.currentTime=0;
      const first=Number(getComputedStyle(panel).opacity);
      void controls[0].offsetWidth;
      controls[1].click();
      if(!controls[1].classList.contains('chosen'))throw Error('Visual settings did not open');
      let minimum=Infinity;
      for(const el of controls){
        const effects=el.getAnimations();
        for(let ms=0;ms<=200;ms+=5){
          for(const a of effects)a.currentTime=ms;
          const ink=getComputedStyle(el),ratio=light(ink.color)/light(ink.backgroundColor);
          minimum=Math.min(minimum,Math.max(ratio,1/ratio));
        }
      }
      controls[0].click();
      document.body.classList.toggle('reduced',reduced);
      return [first,minimum]
    }""")
    assert first>=.95 and minimum>=4.5,(first,minimum)
    p.emulate_media(reduced_motion='reduce')
    # Going from another handbook chapter to Settings must leave the book
    # edges, chapter buttons and close target exactly where they were.
    def geometry():
        return p.evaluate("""()=>['#book','#book>.cross','#tabs','#tabs [data-val=trails]',
            '#tabs [data-val=settings]'].map(sel=>{
              const r=document.querySelector(sel).getBoundingClientRect()
              return [r.left,r.top,r.width,r.height]
            })""")
    p.locator('#tabs [data-val=trails]').click()
    frame = geometry()
    p.locator('#tabs [data-val=settings]').click()
    assert geometry()==frame, (frame,geometry())
    toggle = p.locator('#page [data-act=togglePref][data-val=dynamicLook]')
    toggle.focus()
    was = t.js('profile.dynamicLook')
    toggle.press('Space')
    assert toggle.evaluate("el=>el===document.activeElement") and t.js('profile.dynamicLook')!=was
    assert p.locator('#page [data-val=rawLook]').is_hidden()==was
    toggle.press('Space')
    assert t.js('profile.dynamicLook')==was
    # Even when the scrollbar is at its end, hiding raw input must not
    # move the switch away from a second click at the same coordinates.
    t.run("dom('page').scrollTop=dom('page').scrollHeight")
    before=toggle.bounding_box()
    for expected in (not was,was):
        p.mouse.click(before['x']+before['width']-16,before['y']+before['height']/2)
        assert t.js('profile.dynamicLook')==expected
        assert abs(toggle.bounding_box()['y']-before['y'])<1
    assert t.js("!dom('settingsBody').style.paddingBottom")
    ranges = p.locator('#page .control-ranges input')
    assert ranges.count()==10
    bounds = ranges.evaluate_all("items=>items.map(e=>[e.offsetWidth,e.parentElement.offsetHeight,e.parentElement.offsetTop])")
    assert all(120<=w<=235 and h<=40 for w,h,_ in bounds),bounds
    assert len({top for _,_,top in bounds})==5,bounds
    slider = ranges.first
    previous = float(slider.input_value())
    slider.press('ArrowRight')
    assert abs(t.js('profile.sensitivity')-previous-.01)<1e-6
    assert slider.get_attribute('aria-valuetext')==p.locator('#val-sensitivity').inner_text()
    slider.press('Escape')
    assert t.js("!panelKey")
    p.keyboard.press('m')
    chapter=p.locator('#tabs [data-val=settings]')
    chapter.press('Enter')
    assert chapter.evaluate('el=>el===document.activeElement')
    p.keyboard.press('Tab')
    assert t.js("panelKey==='settings'&&dom('page').contains(document.activeElement)")
    # On smaller desktops the same switches wrap onto more lines. Keep
    # the keyboard cursor inside the scrollport as the layout changes.
    p.locator('#settingsBody [data-val=boolLeft]').press('Tab')
    p.set_viewport_size(dict(width=1024,height=576))
    t.tick()
    assert p.locator('#settingsBody [data-val=showCompass]').evaluate("""el=>{
      const b=el.getBoundingClientRect();
      return el===document.activeElement && el.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2))
    }""")
    # Switching from the tall chapter directory to the short horizontal
    # one should reveal the active chapter without resetting the page.
    p.set_viewport_size(dict(width=970,height=514))
    t.tick()
    assert chapter.evaluate("""el=>{
      const b=el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(b.right-6,b.top+b.height/2))
    }""")
    p.set_viewport_size(dict(width=1440,height=900))
    t.tick()
    # A drag across the book edge is not a click on the background.
    heading=p.locator('.settings-head h2').bounding_box()
    inside=(heading['x']+10,heading['y']+8)
    outside=(3,inside[1])
    for start,end in [(inside,outside),(outside,inside)]:
        p.mouse.move(*start)
        p.mouse.down()
        p.mouse.move(*end,steps=4)
        p.mouse.up()
        assert t.js("panelKey==='settings'")
    p.locator('[data-act=settingsTab][data-val=help]').click()
    capture=p.locator('[data-act=capture][data-val=F]')
    capture.click()
    assert t.js("captureKey==='F'")
    p.keyboard.press('7')
    assert capture.evaluate("""el=>el===document.activeElement &&
        el.querySelector('kbd').textContent==='7' && el.getAttribute('aria-label').endsWith('7')""")
    assert p.locator('#settingsBody .record kbd').all_inner_texts().count('7')==1
    p.keyboard.press('Tab')
    assert t.js("panelKey==='settings' && document.activeElement.dataset.val==='V'")
    capture.press('Enter')
    p.keyboard.press('Escape')
    assert t.js("panelKey==='settings' && !captureKey && keyName('F')==='7'")
    p.locator('[data-act=resetKeys]').click()
    assert capture.locator('kbd').inner_text()=='F'
    assert 'F' in p.locator('#settingsBody .record kbd').all_inner_texts()
    p.mouse.click(*outside)
    assert t.js("!panelKey")
    # A discarded import must not survive a chapter change. Reopening the
    # same file and explicitly confirming it must still restore the save.
    p.keyboard.press('Tab')
    p.locator('#page [data-act=settingsTab][data-val=save]').click()
    with p.expect_download() as saved:
        p.locator('#page [data-act=export]').click()
    profile = json.loads(saved.value.path().read_text(encoding='utf8'))
    assert profile['name']=='横屏漫游'
    profile['name']='凌水漫游'
    upload = dict(name='progress.json',mimeType='application/json',
                  buffer=json.dumps(profile,ensure_ascii=False).encode())
    for step in ('cancel','chapter','confirm'):
        p.set_input_files('#importFile',upload)
        confirm = p.locator('#page [data-act=confirmRestore]')
        confirm.wait_for()
        assert t.js("pendingSave.name==='凌水漫游' && profile.name==='横屏漫游'")
        if step=='confirm':
            confirm.click()
            assert t.js("!pendingSave && !panelKey && profile.name==='凌水漫游'")
            break
        if step=='chapter':
            p.locator('#tabs [data-val=map]').click()
            assert t.js("!pendingSave && panelKey==='map'")
            p.locator('#tabs [data-val=settings]').click()
        else:
            p.locator('#page [data-act=settings]').click()
        assert t.js("!pendingSave && panelKey==='settings' && profile.name==='横屏漫游'")
    p.keyboard.press('Tab')
    title = p.locator('#page [data-act=title]')
    assert title.inner_text()=='返回首页'
    title.click()
    assert t.js("activeScene==='intro' && !dom('parcel').hidden && dom('document').hidden")
    assert not issues,issues[:5]
    print('PASS',len(seen),'phone settings layouts, rotation, persistence, stable controls, keyboard focus, desktop frame and import')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path)
    parser.add_argument('--channel')
    args=parser.parse_args()
    if args.output: args.output.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        file=Path(tmp)/'settings.html'
        file.write_text(make_html(file,[0]*4),encoding='utf8')
        server,url=view.local_preview(file)
        browser=pw.chromium.launch(channel=args.channel,headless=True) if args.channel else view.launch(pw,'cpu')
        try:
            size=dict(width=915,height=412)
            p=browser.new_page(viewport=size,screen=size,is_mobile=True,has_touch=True,reduced_motion='reduce',device_scale_factor=2.75)
            errors=[]
            p.on('pageerror',lambda e:errors.append(str(e)))
            p.route('**/*',lambda r:r.continue_() if r.request.url.startswith((url,'blob:','data:')) else r.abort())
            p.goto(url,timeout=180000)
            exercise(p,args.output)
            assert not errors,errors
        finally:
            browser.close()
            server.shutdown()
            server.server_close()
