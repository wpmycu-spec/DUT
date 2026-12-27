"""Play both campus walks with the real path finder, audio and postcard downloads."""
from pathlib import Path
from struct import unpack
from tempfile import TemporaryDirectory

from session_browser import private_build, sync_playwright, view


ROUTES = [
    ('first', '初见凌水', ('west', 'main', 'one', 'xi', 'ginkgo', 'five')),
    ('again', '故地重游', ('south', 'shui', 'track', 'bo', 'lake', 'bridge', 'ling')),
]


def run(p, errors):
    p.wait_for_function("window.gameStarted||!document.getElementById('fatal').hidden", timeout=240000)

    def js(code):
        return p.evaluate('s=>sessionEval(s)', code)

    def check(code):
        assert js('!!(' + code + ')'), code
        assert not errors and js("dom('fatal').hidden"), errors

    def click(selector):
        p.locator(selector).first.click(timeout=15000)

    def stable():
        p.evaluate("() => new Promise(f=>requestAnimationFrame(()=>requestAnimationFrame(f)))")

    def fit_note():
        stable()
        bad = js("""(()=>{
          const a=dom('walkNote'),b=a.getBoundingClientRect(),bad=[];
          if(!b.width||b.left<0||b.right>innerWidth||b.bottom>innerHeight||a.scrollWidth>a.clientWidth)bad.push('outside');
          for(const x of document.querySelectorAll('#joystick,#touchExtra button,#actionbar,#travel,#dayGuide,#hint,#messages .notice')){
            const t=x.getBoundingClientRect();
            if(t.width&&t.height&&getComputedStyle(x).visibility!=='hidden'&&b.right>t.left&&t.right>b.left&&b.bottom>t.top&&t.bottom>b.top)
              bad.push([x.id||x.textContent,b.toJSON(),t.toJSON()]);
          }
          for(const x of a.querySelectorAll('button:not([hidden])')){
            const t=x.getBoundingClientRect();
            if(!x.contains(document.elementFromPoint(t.x+t.width/2,t.y+t.height/2)))bad.push(x.outerHTML);
          }
          return bad;
        })()""")
        assert not bad, (p.viewport_size, bad)

    js("""Object.assign(profile,{name:'凌水散步',role:'准大一新生',enrolled:true,showTips:true,
       audio:false,volVoice:72,still:true,autoQuality:false,quality:0});
       applyQuality();arrive(false);tickTest(2);dispatch('map');mapSelect('main');void 0""")
    check("profile.visits.includes('west')&&!profile.tourMarks.length")
    assert p.locator('#selection [data-act=tours-jump]').count() == 1
    click('#placeTabs .map-tours')
    check("panelKey==='tours'&&dom('page').textContent.includes('文字导览')")
    check("!dom('page').querySelector('[data-act=tours-print]')")
    click('[data-act=tours-select][data-val=again]')
    click('[data-act=tours-jump][data-val=south]')
    check("!profile.audio&&!voiceNow&&!dom('walkNote').hidden")
    assert not p.locator('[data-act=tours-listen]').is_visible()
    click('#walkNote [data-act=tours-close]')
    js("""dispatch('page','tours');dispatch('tours-go','west');
          dispatch('page','tours');dispatch('tours-stop');void 0""")
    check("panelKey==='tours'&&!route")
    js("setSound(true);void 0")
    print('PASS  Legacy visits stay separate, map entry, silent tour, route cancellation', flush=True)

    for key, title, stations in ROUTES:
        click(f'[data-act=tours-select][data-val={key}]')
        check("dom('page').querySelector('canvas.walk-art').width===640")
        click(f'.walk-list [data-act=tours-jump][data-val={stations[0]}]')
        for i, stop in enumerate(stations):
            if i:
                click(f'#walkNote [data-act=tours-go][data-val={stop}]')
                p.wait_for_function("sessionEval('!route||!route.pending')", timeout=120000)
                n = js(f"route?.target.tour==='{stop}'&&route.outline.length")
                assert n and n > 1, (stop, n)
                # Use the end of the route returned by the path finder. The
                # player's actual height/line of sight still gate arrival.
                js("""{const q=route.outline.at(-1);placeWalker(q.x,q.z,0,0,q.y);updateHUD(true)}""")
            check(f"!route&&!dom('walkNote').hidden&&profile.tourMarks.includes('{stop}')")
            check(f"voiceNow&&voiceNow.src===CAMPUS_VOICE.tour_{stop}")
            p.wait_for_function("sessionEval('voiceNow&&voiceNow.currentTime>0&&voiceNow.duration>2')", timeout=10000)
            check("dom('walkNote').querySelector('p').innerText.length>16")
            if i == 1:
                js('walker.yaw=11;window.played=voiceNow;void 0')
                click('#walkNote [data-act=tours-face]')
                click('#walkNote [data-act=tours-listen]')
                check("Math.abs(walker.yaw)<=Math.PI&&voiceNow!==played&&played.paused")
            print('PASS ', title, stop, 'planned' if i else 'direct', flush=True)
        click('#walkNote [data-act=tours-print]')
        check("!voiceNow&&dom('walkNote').hidden&&panelKey==='tours'")
        p.wait_for_function("document.querySelector('#walkPrint[aria-busy=false] img')?.naturalHeight===1280")
        check("dom('walkPrint').querySelector('img').naturalWidth===1920")
        check("""(()=>{
          const c=makeCanvas(130,130),g=c.getContext('2d');
          g.drawImage(dom('walkPrint').querySelector('img'),1163,65,130,130,0,0,130,130);
          const a=g.getImageData(0,0,130,130).data;
          let blue=0;
          for(let i=0;i<a.length;i+=4)if(a[i]<30&&a[i+1]>83&&a[i+2]>152)blue++;
          return blue>2000
        })()""")
        click('[data-act=tours-preview]')
        click('[data-act=tours-fit]')
        check("dom('walkZoom').open&&dom('walkZoom').classList.contains('original')")
        p.keyboard.press('Escape')
        check("!dom('walkZoom').open&&panelKey==='tours'")
        if key=='again':
            old_url=p.locator('#walkPrint img').get_attribute('src')
            click('.walk-write summary')
            p.locator('.walk-write input[type=text]').first.fill('明年九月还来这里碰面')
            p.locator('.walk-write input[type=checkbox]').uncheck()
            p.wait_for_function("old=>{const img=document.querySelector('#walkPrint[aria-busy=false] img');return img&&img.src!==old}",arg=old_url)
            assert js("dom('walkPrint').querySelector('img').complete")
        with p.expect_download(timeout=30000) as info:
            click('[data-act=tours-save]')
        assert info.value.suggested_filename == f'听见凌水-{title}.png'
        png = info.value.path().read_bytes()
        assert png.startswith(b'\x89PNG') and unpack('>II', png[16:24]) == (1920, 1280)
        assert len(png) > 50000
        click('[data-act=tours-back]')
        assert p.locator('.walk-list .marked').count() == len(stations)
    check("profile.tourMarks.length===13&&cleanProgress(profile).tourMarks.length===13")
    check("!cleanProgress({...profile,tourMarks:null}).tourMarks.length")
    check("cleanProgress({...profile,visits:['bo'],tourMarks:['bo','bo','xi',1,'bogus']}).tourMarks.join()==='bo'")
    print('PASS  Both postcards, marks survive save and restore, invalid marks rejected', flush=True)

    js("closePage();window.lastVoice=voiceNow;dispatch('tours-jump','main');openPage('trails');void 0")
    check("dom('walkNote').hidden&&!voiceNow")
    click('.tour-ribbon')
    for w, h in ((320, 568), (390, 844), (740, 360), (844, 390), (1024, 720)):
        p.set_viewport_size({'width': w, 'height': h})
        js("""dispatch('page','tours');tickTest();void 0""")
        check("dom('page').scrollWidth<=dom('page').clientWidth")
        click('[data-act=tours-select][data-val=again]')
        click('.walk-list [data-act=tours-jump][data-val=shui]')
        js("dispatch('bike');tickTest(2);void 0")
        check('walker.bike')
        fit_note()
        js("setSound(false);updateHUD(true);void 0")
        check("!voiceNow&&dom('walkNote').querySelector('[data-act=tours-listen]').hidden")
        click('#walkNote [data-act=tours-jump]')
        fit_note()
        js("setSound(true);updateHUD(true);dispatch('map');void 0")
        check("dom('walkNote').hidden&&!voiceNow")
    print('PASS  Tour controls clear of steering, navigation and notices in five layouts', flush=True)


def main():
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        path = Path(tmp) / 'walk.html'
        private_build(path, False)
        server, url = view.local_preview(path)
        browser = view.launch(pw, 'cpu')
        try:
            errors = []
            p = browser.new_page(viewport={'width': 1090, 'height': 720}, has_touch=True)
            p.on('pageerror', lambda err: errors.append(str(err)))
            p.goto(url, timeout=180000)
            run(p, errors)
        finally:
            browser.close()
            server.shutdown()


if __name__ == '__main__':
    main()
