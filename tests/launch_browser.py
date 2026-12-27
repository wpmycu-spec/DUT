"""Opening-game controls, safe restart and responsive layout in Chromium.

The loopback-only, no-paint build still runs the whole modelling pipeline.
Run python -B tests/launch_browser.py [--output <folder>].
"""
from pathlib import Path
import argparse
from tempfile import TemporaryDirectory

from session_browser import private_build, sync_playwright, view

SIZES = ((320,568),(360,780),(390,844),(412,870),(660,344),(800,480),(768,1024),
         (915,412),(940,600),(1280,720),(1536,864))


def run(p, out, errors):
    def check(code):
        assert p.evaluate("c=>!!sessionEval(c)",code),code
        assert not errors,errors
        assert p.locator('#fatal').is_hidden(), p.locator('#fatalReason').text_content()
    def snapshot(name):
        if out:
            p.screenshot(path=out/(name+'.jpg'),quality=84,animations='disabled')
    def dial(control,value):
        p.locator(f'input[data-tune={control}]').evaluate("""(el,n)=>{
          el.value=n;for(const k of ['input','change'])el.dispatchEvent(new Event(k,{bubbles:true}));
        }""",value)
    def header(selector):
        issues=p.evaluate("""selector=>{
          const head=document.querySelector(selector);
          const items=[...head.querySelectorAll('button,.wordmark,.scene-id')].filter(el=>el.offsetWidth);
          const bad=[];
          for(const item of items){
            const {left,top,right,bottom}=item.getBoundingClientRect();
            if(left<-.1||right>innerWidth+.1||bottom>innerHeight+.1||top<-.1)bad.push(item.outerHTML.slice(0,98));
            const on=document.elementFromPoint((left+right)/2,(top+bottom)/2);
            if(item.matches('button')&&!item.contains(on))bad.push(item.dataset.act+' is covered');
          }
          return bad
        }""",selector)
        if issues:snapshot('error-header-'+str(p.viewport_size['width']))
        assert not issues,(p.viewport_size,issues)
    check('metrics.recovering&&quality===0&&!visualOptions.shadows&&renderScale<=.78')
    check("!sessionStorage.getItem('dut.lingshui.recover')")
    check("profile.quality===2&&profile.scale===1.16&&profile.frames===90&&profile.shadows")
    # The widest header has a shared-world opt-out and a returning user.
    p.evaluate("""sessionEval("dom('joinMode').hidden=false;dom('joinMode').innerHTML=ico('person')+'单人漫游';profile.audio=false;")""")
    for w,h in SIZES:
        p.set_viewport_size({'width':w,'height':h})
        header('.postHeader')
        if out:p.wait_for_timeout(250)
        snapshot(f'01-menu-{w}')
        p.locator('#launchKey').tap()
        check("dom('beforeTrip').open")
        p.locator('[data-act=quickProfile][data-val=eco]').tap()
        check("!metrics.recovering&&profile.frames===30&&quality===0&&visualOptions.crowd===.5&&visualOptions.distance===.8")
        assert p.evaluate("""()=>['#beforeTrip','#beforeTrip section'].every(s=>{
            const t=document.querySelector(s);return t.scrollWidth<=t.clientWidth+.5})"""),(w,h)
        snapshot(f'02-launch-{w}')
        p.keyboard.press('Escape')
        p.wait_for_function("!document.getElementById('beforeTrip').open")
        check("activeScene==='intro'&&!introState.queue")
    p.locator('#launchKey').tap()
    p.locator('[data-act=quickProfile][data-val=fine]').tap()
    check("profile.quality===2&&visualOptions.shadows&&visualOptions.crowd===1")
    p.locator('[data-act=quickProfile][data-val=normal]').tap()
    dial("touchSensitivity",1.61)
    dial("verticalSense",1.3)
    dial("subtitleSize",1.4)
    p.locator('[data-val=statsView]').tap()
    p.locator('[data-val=still]').tap()
    check("profile.statsView&&profile.still===document.body.classList.contains('reduced')")
    p.locator('footer [data-act=closeTrip]').tap()
    check("!dom('beforeTrip').open&&profile.touchSensitivity===1.61&&profile.verticalSense===1.3")
    p.evaluate("""sessionEval("dispatch('ride')")""")
    check("activeScene==='ride'&&!introState.paused")
    for w,h in SIZES:
        p.set_viewport_size({'width':w,'height':h})
        p.evaluate("sessionEval('seekFilm(28.7,true);tickTest(1,20)')")
        header('.cinema-band')
        p.locator('#cinema [data-act=launch]').tap()
        check("introState.paused&&tripResume")
        p.locator('[data-val=subtitles]').tap()
        check("dom('captions').hidden===!profile.subtitles")
        p.locator('footer [data-act=closeTrip]').tap()
        check("!introState.paused")
    p.locator('#playKey').tap()
    p.locator('#cinema [data-act=launch]').tap()
    p.locator('[data-val=subtitles]').tap()
    p.keyboard.press('Escape')
    p.wait_for_function("!document.getElementById('beforeTrip').open")
    check("activeScene==='ride'&&introState.paused&&profile.subtitles&&!dom('captions').hidden")
    p.locator('[data-act=leaveRide]').tap()
    p.evaluate("sessionEval(\"dispatch('settings');dispatch('settingsTab','visual')\")")
    dial('distance',.65)
    dial('crowd',.25)
    p.wait_for_function("sessionEval('visualOptions.distance===.65&&visualOptions.crowd===.25')")
    check("JSON.parse(localStorage.getItem(SAVE_ID)).crowd===.25")
    check("cleanProgress(JSON.parse(localStorage.getItem(SAVE_ID))).subtitleSize===1.4")
    check("cleanProgress({version:2,crowd:-20,distance:20,subtitleSize:-3}).crowd===1")
    check("cleanProgress({version:2}).distance===1&&cleanProgress({version:2}).crowd===1")
    p.evaluate("sessionEval(\"dispatch('title');dispatch('unseal')\")")
    p.wait_for_selector('#document:not([hidden])')
    p.locator('#rideVersion').tap()
    check("profile.fullRide&&JSON.parse(localStorage.getItem(SAVE_ID)).fullRide")
    for w,h in SIZES:
        p.set_viewport_size({'width':w,'height':h})
        if out:p.wait_for_timeout(250)
        header('.letterButtons')
        snapshot(f'03-letter-{w}')
    p.locator('#document [data-act=ride]').tap()
    check("introState.film===arrivalFilm.full&&+dom('scrub').max===83.6")
    check("dom('filmTime').textContent.includes('01∶24')")
    p.locator('#playKey').tap()
    p.locator('#chapters button').nth(3).tap()
    p.evaluate("sessionEval('tickTest()')")
    check("!introState.paused&&introState.clock>58.29&&dom('filmPlace').textContent==='理工大学站'")
    p.evaluate("sessionEval('seekFilm(74.79,true);tickTest(2,25)')")
    check("introState.voice&&introState.greeted&&!voiceNow&&dom('captions').textContent.includes('新同学')")
    # Start within the greeting. Both unmuting and manual scrubbing should
    # seek the same local MP3 without restarting the whole phrase.
    p.evaluate("sessionEval('seekFilm(75.97,true);tickTest(1,25);setSound(true);tickTest(1,25)')")
    p.wait_for_function("sessionEval('voiceNow?.currentTime>1.10 && voiceNow.currentTime<2.95')")
    p.evaluate("sessionEval('pauseFilm(true)')")
    check("voiceNow?.paused && voiceNow.currentTime>1.11 && voiceNow.currentTime<2.65")
    p.evaluate("sessionEval('seekFilm(76.94,true);tickTest(1,25)')")
    p.wait_for_function("sessionEval('voiceNow?.currentTime>2.08 && voiceNow.currentTime<3.48')")
    p.evaluate("sessionEval('pauseFilm(true);setSound(false)')")
    check('!voiceNow && introState.paused')
    p.evaluate("sessionEval('seekFilm(83.57,true);tickTest(3,25)')")
    check("activeScene==='walk'&&profile.arrived&&!indoor")
    print(f"PASS safe restart, ordinary preferences retained, {len(SIZES)} start & film layouts, pause, sliders, persistence and continuous arrival")


if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--output',type=Path)
    args=ap.parse_args()
    if args.output:
        args.output.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory() as folder,sync_playwright() as pw:
        html=Path(folder)/'test.html'
        private_build(html,False)
        server,url=view.local_preview(html)
        browser=view.launch(pw,'cpu')
        page=browser.new_page(viewport={'width':390,'height':844},has_touch=True)
        errors=[]
        try:
            page.add_init_script("""{
              sessionStorage.setItem('dut.lingshui.recover','1');
              localStorage.setItem('dut.lingshui.walk.2',JSON.stringify({version:2,name:'小凌',enrolled:true,arrived:true,quality:2,frames:90,scale:1.16,shadows:true}))
            }""")
            page.route('**/*',lambda r:r.continue_() if r.request.url.startswith((url,'data:','blob:')) else r.abort())
            page.on('pageerror',lambda err:errors.append(str(err)))
            page.goto(url,timeout=180000)
            page.wait_for_function("!!window.gameStarted||!document.getElementById('fatal').hidden",timeout=240000)
            assert not errors,errors
            run(page,args.output,errors)
        finally:
            browser.close()
            server.shutdown()
            server.server_close()
