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
    assert hud[0][1]>=74 and hud[0][2]<=66 and hud[1][1]>=44 and hud[1][2]<=34
    assert hud[2][2]<=72 and hud[3][2]<=31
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
    t.act('showBench')
    assert p.locator('#testTitle').evaluate("e=>e.getBoundingClientRect().top<innerHeight/2")
    scan(False,SIZES[0],'visual')
    t.act('capFPS','30')
    assert t.js('JSON.parse(localStorage.getItem(SAVE_ID)).frames===30')
    assert not p.locator('#page [data-act=quickProfile][aria-pressed=true]').count()
    t.act('resetPrefs','visual')
    assert t.js('profile.quality===2 && profile.scale===.94 && profile.frames===60')
    t.act('settingsTab','controls')
    t.act('togglePref','boolLeft')
    assert t.js('profile.boolLeft && dom("page").scrollTop>0')
    scan(False,SIZES[0],'controls')
    t.act('settingsTab','help')
    t.tap('#page [data-act=handbook]')
    assert t.js("panelKey==='map'") and p.locator('#tabs').is_visible()
    t.tap('#book>.cross')
    t.act('settings')
    p.touchscreen.tap(8,200)
    assert t.js("!panelKey && !dragging && !stick.pointer")
    t.run("touched=false;settingsTab='controls';openPage('settings')")
    assert p.locator('#tabs').is_visible()
    assert p.locator('#page input[data-tune]').first.get_attribute('data-tune')=='sensitivity'
    p.set_viewport_size(dict(width=1440,height=900))
    p.wait_for_function("document.querySelector('#book').offsetWidth>800")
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
    assert not issues,issues[:5]
    print('PASS',len(seen),'phone settings layouts, switching, rotation, sliders, persistence, reset and desktop controls')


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
