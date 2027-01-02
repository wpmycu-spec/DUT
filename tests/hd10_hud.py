"""Chromium HUD layout and hit tests with isolated saves and no network.

python -B tests/hd10_hud.py --channel msedge --out ../uitest/check

The private session test harness uses real UI and controls, a stopped clock,
and synthetic online status and safe-area values. For the uninstrumented
WebGL walk and scenic presets, also run tests/hd09_browser.py with --all.
"""
import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

from session_browser import private_build, view


# CSS pixels. Insets are top, right, bottom, left in device orientation.
SIZES = [
    (320, 568, (0, 0, 0, 0)), (360, 740, (24, 0, 24, 0)),
    (390, 844, (47, 0, 34, 0)), (430, 932, (59, 0, 34, 0)),
    (472, 800, (0, 0, 0, 0)), (473, 800, (0, 0, 0, 0)),
    (568, 320, (0, 0, 0, 0)), (667, 375, (0, 0, 0, 0)),
    (740, 360, (0, 44, 21, 44)), (844, 390, (0, 47, 21, 47)),
    (844, 520, (0, 0, 0, 0)), (900, 540, (0, 0, 0, 0)),
    (1024, 768, (0, 0, 0, 0)), (1440, 810, (0, 0, 0, 0)),
]

SCAN = r"""() => {
 const get = id => document.getElementById(id);
 const rect = el => el.getBoundingClientRect();
 const tracks = [...document.querySelectorAll(
   '#hudHeader button,#dayGuide,#objective,#minimap,#tutorial button,#skipHints,#chatDock,#chatLine,#chatBox .cross,'+
   '#quickMenu,#lookCamera,#touchExtra button,#joystick,#actionbar button,#hint,#also button'
 )].filter(el=>el.offsetWidth && getComputedStyle(el).visibility==='visible');
 const failures=[], controls={};
 // Sum complete hit areas including transparent borders. A pill is a
 // rectangle with two semicircular ends. Never subtract overlaps or fade.
 let covered=0;
 for (const el of tracks) {
   const id = el.id || el.dataset.act, r = rect(el);
   controls[id]=[r.x,r.y,r.width,r.height].map(Math.round);
   const br=getComputedStyle(el).borderTopLeftRadius;
   const radius=Math.min(r.width/2,r.height/2,br.endsWith('%')?r.width*.01*parseFloat(br):parseFloat(br));
   covered+=r.width*r.height-(4-Math.PI)*radius*radius;
   const points=[.2,.5,.8].flatMap(x=>[.2,.5,.8].map(y=>
     document.elementFromPoint(r.left+x*r.width,r.top+y*r.height)));
   if(points.some(p=>!el.contains(p))) failures.push(id+' covered');
 }
 if(!get('arrivalHints').hidden){
   for(const [label,target] of [['weatherHint','weather'],['mapHint','minimap']]){
     const tip=get(label),r=rect(tip),button=rect(get(target));
     const x=r.x+parseFloat(tip.style.getPropertyValue('--point'));
     if(!r.width || r.left<0 || r.right>innerWidth+1 || !(x>button.left && x<button.right) ||
        Math.abs(r.top-button.bottom-16)>1) failures.push(label+' misplaced');
     for(const key of ['tutorial','chatDock','dayGuide','joystick','quickMenu','lookCamera']){
       const other=rect(get(key));
       if(other.width && r.left<other.right && r.right>other.left && r.top<other.bottom &&
          r.bottom>other.top)failures.push(label+' overlaps '+key);
     }
   }
 }
 const w=get('weather'), s=document.querySelector('#utilities [data-act=settings]');
 const a=rect(w), b=rect(s), place=rect(get('place'));
 const touch = get('hud').classList.contains('isTouch'), short = touch?44:40;
 if(Math.abs((a.top+a.bottom-b.top-b.bottom)*.5)>1 || a.right>b.left ||
    b.left-a.right>(touch?45:8) || (!touch&&(place.right>a.left||place.left>=innerWidth*.5)) ||
    b.right<innerWidth*.7 || a.height<short || b.height<short)failures.push('row');
 if(!w.textContent.trim() || !w.getAttribute('aria-label')?.includes(w.textContent) ||
    w.scrollWidth>w.clientWidth+1)failures.push('weather label');
 const words=w.innerText.replace(/[\s·]/g,'');
 if(touch && (!/^(阵雨|飘雪|大雾|晨雾|多云|晴夜|晴朗)/.test(words) ||
    words!==w.textContent.replace(/[\s·]/g,'') || w.scrollHeight>w.clientHeight+1))
   failures.push('weather or time hidden');
 if(!touch&&w.textContent.endsWith('点')&&w.innerText!==w.textContent)failures.push('clock hidden');
 if(getComputedStyle(w.querySelector('.ico')).color!==getComputedStyle(w).color)
   failures.push('weather icon contrast');
 if(!touch&&get('loc').getBoundingClientRect().width<42) failures.push('place collapsed');
 if(touch && (get('here').offsetWidth || get('actionbar').offsetWidth)) failures.push('open toolbar');
 for(const el of [get('here'),get('utilities'),get('utilityActions'),get('hudHeader')])
   if(el.scrollWidth>el.clientWidth+1)failures.push(el.id+' overflow');
 return {controls,failures,clear:1-covered/(innerWidth*innerHeight)};
}"""


def check(page, out):
    def js(code):
        return page.evaluate('s=>window.sessionEval(s)', code)

    def tap(css):
        page.locator(css).first.tap()

    page.wait_for_function("window.gameStarted || !fatal.hidden", timeout=180000)
    assert page.locator('#fatal').is_hidden(), page.locator('#fatalReason').text_content()
    js("profile.audio=false;profile.still=true;profile.quality=0;applyQuality();paintEntry()")
    page.locator('#rotatePhone').wait_for()
    assert page.evaluate("rotatePhone.contains(document.elementFromPoint(80,128))")
    page.keyboard.press('Escape')
    assert page.locator('#rotatePhone').is_visible()
    page.set_viewport_size(dict(width=844,height=390))
    page.locator('#rotatePhone').wait_for(state='hidden')
    tap('#fastStart')
    page.fill('#nick', '雪中漫步')
    tap('[data-act=saveLook]')
    js("tickTest();updateHUD(true)")
    assert js("activeScene==='walk' && touched")
    assert page.locator('#mapHint').text_content() == '点这里查看全校'
    assert page.locator('#weatherHint span').text_content() == '点这里切换天气'
    assert not js("dom('arrivalHints').hidden")
    js("dom('hud').classList.add('at-rest')")
    assert js("['hudHeader','minimap'].every(k=>getComputedStyle(dom(k)).opacity==='1')")
    js("mobileHUD.wake()")
    assert page.locator('#weather').inner_text() == '飘雪 · 18点'
    assert js("profile.autoSeason && profile.skyTime==='auto' && profile.weather==='auto'")
    js("dom('tutorial').hidden=true;paintMini()")
    assert js("!inkPlan && nearbyInk.canvas.width<600")
    assert js("dom('radar').width>=1.99*dom('radar').clientWidth")
    for sel, name in [('#weather', 'weather'), ('#utilities [data-act=settings]', 'settings'),
                      ('#minimap', 'map')]:
        tap(sel)
        assert js('panelKey') == name
        assert js("dom('arrivalHints').hidden")
        for target in ('#joystick','#quickMenu','#touchExtra button','#minimap'):
            assert not page.locator(target).first.is_visible(),target
        if name=='map':
            assert js("!!inkPlan&&mapState.fit==='campus'&&mapState.scale<.5")
            tap('[data-act=centerMap]')
            assert js("mapState.fit==='here'&&chartTiles.has(dom('plan'))")
            tap('[data-act=wholeMap]')
            assert js("!!inkPlan&&mapState.scale<.5")
        if name == 'weather':
            assert page.locator('#page .weather-swatch').count() == 8
            switch = page.locator('[data-act=cycleSeasons]')
            assert switch.get_attribute('aria-checked') == 'true'
            # A fixed photo preset suspends the calendar. Re-enable it
            # in one tap without rebuilding the page or losing focus.
            tap('[data-act=solar][data-val=sunrise]')
            assert switch.get_attribute('aria-checked') == 'false'
            switch.tap()
            assert switch.get_attribute('aria-checked') == 'true'
            assert js("campusWeather.automatic")
            tap('[data-act=season][data-val="2"]')
            assert switch.get_attribute('aria-checked') == 'false'
            assert js("!cleanProgress(profile).autoSeason&&campusWeather.clock==='auto'")
            tap('[data-act=period][data-val="3"]')
            switch.tap()
            assert js("campusWeather.autoSeason&&campusWeather.clock==='auto'")
            switch.tap()
            tap('[data-act=period][data-val="3"]')
        tap('#book>.cross')
    assert page.locator('#weather').inner_text() == js('weatherUI.condition()')
    page.locator('#weather').focus()
    page.keyboard.press('Enter')
    assert js('panelKey') == 'weather'
    page.keyboard.press('Escape')
    assert page.evaluate('document.activeElement===weather')
    tap('#weather')
    assert '每 24 分钟循环一次' in page.locator('#page .climate').inner_text()
    fog = page.locator('[data-act=sky][data-val=fog]')
    assert fog.inner_text() == '大雾'
    fog.tap()
    assert fog.get_attribute('aria-pressed') == 'true'
    assert page.locator('#skyNow').text_content() == '金秋 · 星夜 · 大雾'
    assert js("campusWeather.weather==='fog'&&cleanProgress(profile).weather==='fog'")
    assert js("campusWeather.restore(cleanProgress(profile));campusWeather.icon==='fog'")
    assert js("document.querySelector('[data-act=sky][data-val=fog] path').getAttribute('d')===glyphs.fog")
    tap('[data-act=sky][data-val=rain]')
    tap('[data-act=solar][data-val=sunrise]')
    assert js("uniforms.uWeather.value.x===1&&uniforms.uSun.value.x>.85&&night<.5")
    dawn = js("[...uniforms.uSun.value.toArray(),...uniforms.uDirect.value.toArray(),scene.fog.density]")
    tap('[data-act=season][data-val="2"]')
    assert js("[...uniforms.uSun.value.toArray(),...uniforms.uDirect.value.toArray(),scene.fog.density]")==dawn
    tap('[data-act=solar][data-val=sunset]')
    assert js("uniforms.uSun.value.x<-.85")
    tap('[data-act=solar][data-val=auto]')
    tap('#book>.cross')
    js("campusWeather.update(-campusWeather.secondsSince(18.5));updateSkyButton();saveProgress()")
    assert page.locator('#weather').inner_text() == '阵雨 · 18点'
    assert page.locator('#weather').get_attribute('aria-label').startswith('阵雨 · 18点，')
    assert js("abs(cleanProgress(profile).skyHour-18.5)<1e-9")
    js("campusWeather.restore(cleanProgress(profile));campusWeather.update(-campusWeather.secondsSince(19));updateSkyButton();saveProgress()")
    assert page.locator('#weather').inner_text() == '阵雨 · 19点'
    assert js("cleanProgress(profile).skyHour===19&&profile.skyTime==='auto'&&profile.weather==='rain'")
    assert js("cleanProgress({...profile,weather:'x',skyTime:[],skyHour:99}).skyTime==='fixed'")
    assert js("""(()=>{const old=cleanProgress({version:2,season:2,period:1});
           return !old.autoSeason&&old.skyTime==='fixed'&&old.weather==='season'&&old.period===1&&old.season===2})()""")
    tap('#weather')
    tap('[data-act=season][data-val="3"]')
    tap('[data-act=period][data-val="2"]')
    tap('[data-act=sky][data-val=season]')
    tap('#book>.cross')
    assert js("campusWeather.clock==='fixed'&&campusWeather.weather==='season'&&night===.49")
    assert page.locator('#weather').inner_text() == '飘雪'
    js("campusWeather.chooseTime('auto');updateSkyButton()")
    js("""window.originalState=net.status;window.online=false;
          net.worldAvailable=()=>true;
          net.status=()=>window.online?{...originalState(),online:true,count:128,state:'online'}:originalState();
          dom('landmark').hidden=true;dom('messages').replaceChildren();void 0""")
    # Keep a manual choice across the old timeout and a season boundary.
    js("""window.online=true;window.skyTestTime=1440*1600000+1430;
          campusWeather.joinWorld(()=>window.skyTestTime,()=>false)""")
    tap('#weather')
    assert js("season===0&&dom('skySource').textContent==='全服同步'")
    tap('[data-act=season][data-val="2"]')
    assert js("season===2&&dom('skySource').textContent==='本机预览'")
    js("""window.selectedSky=dom('page').querySelector('[data-act=season][data-val="2"]');
          selectedSky.focus();window.skyScroll=dom('page').scrollTop;
          window.skyTestTime+=900;
          weatherUI.tick()""")
    assert js("season===2&&campusWeather.previewing&&!dom('skyResume').hidden")
    assert js("dom('skySource').textContent==='本机预览'&&selectedSky===document.activeElement")
    js("weatherUI.action('weather-resume')")
    assert js("season===1&&campusWeather.automatic&&dom('skyResume').hidden")
    assert js("dom('skySource').textContent==='全服同步'&&selectedSky===document.activeElement")
    assert js("selectedSky.getAttribute('aria-pressed')==='false'&&dom('page').scrollTop===skyScroll")
    js("window.online=false;weatherUI.onStatus({state:'offline'})")
    assert js("!campusWeather.shared&&season===3&&campusWeather.weather==='season'")
    tap('#book>.cross')
    reports=[]
    for width, height, insets in SIZES:
        page.set_viewport_size(dict(width=width, height=height))
        page.evaluate("""arr=>['top','right','bottom','left'].forEach((e,i)=>
           document.documentElement.style.setProperty('--test-'+e,arr[i]+'px'))""", insets)
        if width<height:
            page.locator('#rotatePhone').wait_for()
            assert js('metrics.turnPhone')
            assert page.evaluate("rotatePhone.contains(document.elementFromPoint(innerWidth/2,innerHeight/2))")
            # Exercise the same phone after a physical turn, including its notch.
            width,height=height,width
            insets=(0,insets[0],min(21,insets[2]),insets[0])
            page.set_viewport_size(dict(width=width,height=height))
            page.evaluate('''arr=>['top','right','bottom','left'].forEach((e,i)=>
              document.documentElement.style.setProperty('--test-'+e,arr[i]+'px'))''', insets)
        page.locator('#rotatePhone').wait_for(state='hidden')
        for state in ['welcome', 'welcomeOnline', 'walk', 'online', 'route', 'banner', 'typing', 'desktop']:
            js("""arrivalHints.hide();hideChat();clearRoute();dom('chatLine').hidden=true;dom('tutorial').hidden=true;
                  dom('messages').replaceChildren();""")
            js(f"touched={str(state!='desktop').lower()};window.online={str(state not in ('welcome','walk')).lower()};updateHUD(true)")
            js("put('loc','大连理工大学西山生活区大学生服务中心')")
            if state.startswith('welcome'):
                js("guideBrief('welcome',true);arrivalHints.show()")
            if state=='route':
                js("startRoute(stop('bo'));routeUpdate();void 0")
            if state=='banner':
                js("receiveMessage({id:'test',name:'栏杆边的同学',text:'下课一起去凌水湖拍雪景吗？'})")
            if state=='typing':
                js("openChat()")
            record=page.evaluate(SCAN)
            if state=='desktop':
                cx,cy,cw,ch=record['controls']['lookCamera']
                sx,sy,sw,sh=record['controls']['settings']
                if cx<sx+sw or width-cx-cw>max(20,insets[1])+1 or abs(cy-sy)>3:
                    record['failures'].append('desktop camera outside top right')
            y, right, bottom, left = insets
            if state in ('walk','online'):
                if record['clear']<.85:
                    record['failures'].append('less than 85% visible')
                mapping=record['controls']['minimap']
                minimum=90 if 390<=height<=600 else 82 if 350<=height<390 else 77
                if mapping[0]>max(12,left+1) or mapping[1]>10 or mapping[2]<minimum or mapping[2]!=mapping[3]:
                    record['failures'].append('compass size/location')
                sx,sy,sw,sh=record['controls']['settings']
                stick,menu,camera,sprint=(record['controls'][i] for i in ('joystick','quickMenu','lookCamera','sprint'))
                cx,cy,cw,ch=camera
                if (width-cx-cw>max(12,right+1) or abs(sy-mapping[1])>1 or
                    not 0<=cx-sx-sw<=4 or abs(cy-sy)>1):
                    record['failures'].append('camera and corner toolbar inset')
                edge=12 if height<=520 or width<=700 else 20
                stick_in=stick[0]+stick[2]/2-max(left,edge)
                keys_in=width-(sprint[0]+menu[0]+menu[2])/2-max(right,edge)
                lift=height-menu[1]-menu[3]-max(bottom,edge)
                if (not min(.11*width,115)<=stick_in<=min(.17*width+5,135) or
                    abs(stick_in-keys_in)>2 or not 25<=lift<=57 or
                    min(stick[2:])<82 or min(menu[2:])<44 or min(camera[2:])<44):
                    record['failures'].append('thumb reach or target size')
            if state in ('online','banner','typing'):
                mx,my,mw,mh=record['controls']['minimap']
                if state=='typing':
                    assert 'lookCamera' not in record['controls']
                    box=page.locator('#chatBox').bounding_box()
                    gap=box['y']-my-mh
                    aligned=abs(box['x']-mx)<=1
                else:
                    cx,cy,cw,ch=record['controls']['chatDock']
                    gap=cy-my-mh
                    aligned=abs((cx+cw/2)-(mx+mw/2))<=1 and min(cw,ch)>=44
                if not aligned or not 5<=gap<=15:
                    record['failures'].append('chat below compass')
            for name,(x,top,w,h) in record['controls'].items():
                if x<left-1 or top<y-1 or x+w>width-right+1 or top+h>height-insets[2]+1:
                    record['failures'].append(name+' unsafe')
            key=f'{width}-{height}-{state}'
            reports.append(dict(key=key,**record))
            if record['failures']:
                print('CHECK',key,record,flush=True)
            if out and (record['failures'] or width in (568,844,740,1440) and state in ('online','route')):
                page.screenshot(path=out/(key+'.png'))
        assert page.locator('#toggleHudHeader').is_hidden()
        js("touched=true;updateHUD(true)")
        toggle=page.locator('#toggleHudHeader')
        assert toggle.get_attribute('aria-expanded')=='false' and page.locator('#here').is_hidden()
        for selector in ('#hudStar','#chatDock','#joystick','#quickMenu','#weather'):
            assert page.locator(selector).is_visible(), (width,selector)
        toggle.tap()
        js("updateHUD(true)")
        assert toggle.get_attribute('aria-expanded')=='true' and page.locator('#here').is_visible()
        journal=page.locator('#utilities [data-act=handbook]')
        assert journal.inner_text().strip()==journal.get_attribute('aria-label')=='手册'
        assert journal.evaluate('b=>b.scrollWidth<=b.clientWidth+1')
        journal.tap()
        assert js("panelKey==='scenery'")
        assert page.locator('#tabs [aria-current=page]').get_attribute('data-val')=='scenery'
        assert page.locator('#page [data-act=scenicGo][data-val=lake]').count()==1
        tap('#book>.cross')
        tap('#weather')
        assert page.locator('#page [data-act=sky]').evaluate_all("""buttons=>buttons.length===6&&
          buttons.every(b=>b.offsetTop===buttons[0].offsetTop&&b.scrollWidth<=b.clientWidth+1)"""), (width,height)
        assert page.locator('#page [data-act=scenery]').evaluate(
            'e=>e.getBoundingClientRect().bottom<=innerHeight'), (width,height,insets)
        tap('#page [data-act=scenery]')
        tap('[data-act=scenicFilter][data-val="1"]')
        assert page.locator('#page .view-card:visible').evaluate_all("""buttons=>
          buttons.some(b=>b.dataset.val==='fountain') && buttons.every(b=>{
            const r=b.getBoundingClientRect(),css=getComputedStyle(document.documentElement);
            return r.left>=parseFloat(css.getPropertyValue('--test-left'))-.5 &&
                   r.right<=innerWidth-parseFloat(css.getPropertyValue('--test-right'))+.5
          })"""), (width,height,insets)
        tap('#book>.cross')
        tap('#quickMenu')
        assert page.locator('#actionbar').is_visible() and page.locator('#touchExtra').is_hidden()
        tap('#quickMenu')
        assert page.locator('#actionbar').is_hidden()
    js("receiveMessage({id:'test',name:'同学',text:'湖边见！'})")
    assert page.locator('#chatLine').is_visible()
    page.locator('#chatLine').wait_for(state='hidden',timeout=7000)
    page.wait_for_selector('#hud.at-rest',timeout=7000)
    assert page.locator('#chatDock').is_visible()
    page.touchscreen.tap(810,445)
    assert not js("dom('hud').classList.contains('at-rest')")
    tap('#touchExtra [data-act=sprint]')
    assert js("sprintLock") and page.locator('#touchExtra [data-act=sprint]').get_attribute('aria-pressed')=='true'
    tap('#touchExtra [data-act=sprint]')
    assert not js("sprintLock")
    tap('#settings')
    tap('#page [data-act=unstuck]')
    assert js("!panelKey&&walker.grounded&&passable(walker.x,walker.z,.4,walker.floor)")
    print('Walk/online minimum clear area %.2f%%' % (100*min(r['clear'] for r in reports
              if r['key'].endswith(('-walk','-online')))),flush=True)
    if out:
        (out/'layouts.json').write_text(json.dumps(reports,ensure_ascii=False,indent=1),encoding='utf-8')
    assert not any(r['failures'] for r in reports)
    print('PASS weather, settings, map, label refresh, keyboard return and',
          len(reports),'HUD layouts with nine touch probes per control')


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--channel')
    p.add_argument('--out', type=Path)
    args=p.parse_args()
    if args.out:
        args.out.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        file=Path(tmp)/'hud.html'
        private_build(file,False)
        original=file.read_text(encoding='utf-8')
        head,tail=original.split('</style>',1)
        for edge in ('top','right','bottom','left'):
            head=head.replace('env(safe-area-inset-'+edge+')','var(--test-'+edge+',0px)')
        file.write_text(head+'</style>'+tail,encoding='utf-8')
        browser=(pw.chromium.launch(channel=args.channel, headless=True,
                                    args=['--disable-background-networking'])
                 if args.channel else view.launch(pw,'cpu'))
        server, address = view.local_preview(file)
        try:
            page=browser.new_page(viewport={'width':320,'height':568},has_touch=True,
                                  is_mobile=True,reduced_motion='reduce')
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.route('**/*', lambda r: r.continue_() if r.request.url == address or r.request.url.startswith(('data:','blob:')) else r.abort())
            page.goto(address,timeout=180000)
            check(page,args.out)
            assert not errors, errors
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__=='__main__':
    main()
