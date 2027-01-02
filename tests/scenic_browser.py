"""Check the atlas, actual landing points and both camera orientations.

python -B tests/scenic_browser.py [--output review/atlas]
The underlying world, collision, weather, saving and user input are real.
Only the GPU drawing pass is skipped, as in the fast session tests.
"""
import argparse
from pathlib import Path
from tempfile import TemporaryDirectory

from session_browser import build, private_build, sync_playwright, view


def check(page, out):
    def js(code):
        return page.evaluate('s=>window.sessionEval(s)', code)

    def screen(w, h):
        page.set_viewport_size(dict(width=w, height=h))

    def check_finder(text):
        tip = page.locator('#lc-atlas-tip')
        assert tip.inner_text() == text
        assert tip.evaluate("""e=>{
          const r=e.getBoundingClientRect(), dock=e.closest('.lc-picks').getBoundingClientRect();
          const slider=document.querySelector('#lc-zoom');
          return r.height>0 && r.top>=dock.top && r.bottom<=dock.bottom+1 &&
           r.left>=dock.left && r.right<=dock.right+1 && slider.clientHeight>=30 &&
           getComputedStyle(slider).backgroundSize==='100% 3px'
        }"""), (text, page.viewport_size)

    def atlas():
        js("openPage('scenery')")
        page.evaluate("Promise.all(Array.from(document.querySelectorAll('#page img'), img=>img.decode()))")
        assert page.locator('#page h2').inner_text() == '取景地图鉴'
        assert page.locator('#tabs [aria-current=page]').inner_text() == '取景地图鉴'
        assert page.locator('#messages [data-walk]').count() == 0
        assert page.locator('.view-card').evaluate_all("""cards=>cards.every(card=>{
          const img=card.querySelector('img'),tip=card.querySelector('.atlas-tip');
          return img.naturalWidth>=480 && img.naturalWidth/img.naturalHeight===16/9 &&
            card.getAttribute('aria-label').includes(tip.innerText) &&
            card.scrollWidth<=card.clientWidth+1 && tip.scrollHeight<=tip.clientHeight+1
        })""")
        layout = page.evaluate("""()=>['page','tabs'].map(id=>{
           const e=document.getElementById(id);
           return [e.scrollWidth-e.clientWidth, e.scrollHeight-e.clientHeight]
        })""")
        assert layout[0][0] <= 1 and layout[1][1] <= 1, (page.viewport_size, layout)
        assert page.locator('.atlas-head button').evaluate_all("""buttons=>buttons.every(b=>{
          const r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
          return document.elementFromPoint(x,y)?.closest('button')===b
        })""")

    page.wait_for_function('window.gameStarted||!document.querySelector("#fatal").hidden')
    js("""Object.assign(profile,{arrived:true,enrolled:true,audio:false,still:true,quality:0,autoQuality:false});
        dispatch('startNow');applyQuality();resize();""")
    assert js("finished&&activeScene==='walk'&&!mode")
    rows = build.viewpoints(include_walk=True)
    ids = [v['id'] for v in rows]
    assert len(build.viewpoints()) == 12 and 'fountain' in ids
    assert len(ids) == 24 and [v['walk'] for v in rows if 'walk' in v] == list(range(1,13))
    sizes = [(1440, 900), (1024, 600), (960, 551), (844, 390), (640, 360), (568, 320),
             (390, 844), (320, 568), (768, 1024)]
    for w, h in sizes:
        screen(w, h)
        js("openPage('weather')")
        page.evaluate("Promise.all([...document.querySelectorAll('#page img')].map(img=>img.decode()))")
        assert page.locator('#page').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        assert page.locator('.weather-swatch').evaluate_all("""cards=>cards.length===8&&cards.every(e=>
            e.scrollWidth<=e.clientWidth+1&&e.querySelector('.sky-etching'))"""), (w,h)
        entry = page.locator('#page [data-act=scenery]')
        assert entry.inner_text() == '取景地图鉴'
        assert entry.evaluate('e=>e.getBoundingClientRect().bottom<=innerHeight'), (w,h)
        if out:
            page.locator('#book').screenshot(path=out / f'weather-{w}.png', animations='disabled')
        entry.click()
        assert js("panelKey==='scenery'")
        atlas()
        assert page.locator('.atlas-title').first.evaluate(
            'title=>title.getBoundingClientRect().bottom<=innerHeight'), (w, h)
        if out:
            page.locator('#book').screenshot(path=out / f'atlas-{w}.png', animations='disabled')
        js('window.firstPlate=document.querySelector(".view-card img")')
        for index in ('0', '1', '2', '3', 'walk', 'all'):
            button = page.locator(f'[data-act=scenicFilter][data-val="{index}"]')
            button.focus()
            button.press('Enter')
            expected = [v['id'] for v in rows if index in ('all', str(v['season'])) or index=='walk' and 'walk' in v]
            assert page.locator('.view-card:visible').evaluate_all('bs=>bs.map(b=>b.dataset.val)') == expected
            assert page.locator('.atlas-total').inner_text() == f'{len(expected)} 个机位'
            assert button.evaluate("e=>e.matches(':focus[aria-pressed=true]')&&firstPlate===document.querySelector('.view-card img')")
        js("openPage('settings')")
        assert page.locator('#tabs').evaluate('e=>e.scrollHeight<=e.clientHeight+1'), (w, h)
    print('Layouts and in-place season filters', len(sizes), flush=True)
    js("season=1;setLighting(1);campusWeather.restore({weather:'rain',skyTime:'auto',skyHour:17.1});walker.third=true")
    state = "({...outsidePose(),season,period,fov:fovBase,...campusWeather.capture()})"
    home = js(state)
    for i, place in enumerate(rows):
        screen(1280, 720)
        atlas()
        if place['id'] == 'fountain':
            page.locator('[data-act=scenicFilter][data-val="1"]').click()
        if place.get('walk'):
            page.locator('[data-act=scenicFilter][data-val=walk]').click()
        page.locator(f'[data-act=scenicGo][data-val="{place["id"]}"]').click()
        assert js(f"""(()=>{{
            const v=SCENIC_VIEWS[{i}],s=scenicWalk.framedLens(16/9);
            return !panelKey&&!walker.third&&walker.grounded&&passable(walker.x,walker.z,.31)&&
             abs(walker.x-v.camera[0])+abs(walker.z-v.camera[2])<.01&&
             season===v.season&&period===v.time&&sunSlot===(v.slot||0)&&scenicWalk.viewpoint()===v&&s&&abs(s.fov-v.camera[6])<.001&&
             abs(s.yaw-walker.yaw)+abs(s.pitch-walker.pitch)<.001
        }})()"""), place['id']
        if place['id'] == 'fountain':
            js("walker.yaw+=.4;openPage('weather')")
            assert page.locator('#page .view-card:visible').count() == 5
            page.locator('#page [data-act=scenery]').click()
            assert page.locator('[data-act=scenicFilter][aria-pressed=true]').get_attribute('data-val') == '1'
            current = page.locator('.view-card[aria-current=location]')
            assert current.is_visible() and current.get_attribute('data-val') == 'fountain'
            assert page.locator('.view-card:visible').evaluate_all('bs=>bs.every(b=>b.dataset.season==="1")')
            if out:
                page.locator('#book').screenshot(path=out / 'current.png', animations='disabled')
            current.click()
            assert js('!!scenicWalk.framedLens(16/9)')
            js("openPage('scenery')")
            page.locator('[data-act=scenicFilter][data-val="all"]').click()
            js('closePage()')
        screen(432, 768)
        assert js(f"""(()=>{{
           scenicWalk.step(.02);
           const v=SCENIC_VIEWS[{i}],s=scenicWalk.framedLens(9/16);
           return s&&abs(fovBase-v.vertical)<.001&&abs(walker.yaw-s.yaw)+abs(walker.pitch-s.pitch)<.001
        }})()"""), place['id']
        if i == 0:
            js("""toast('已打卡　取景地','pin',60000);
                  toast('合影邀请','camera',60000,'test-peer')""")
        assert js("startCamera();mode.kind==='camera'&&!mode.stone")
        assert not page.locator('#messages [data-walk]').count()
        if i == 0:
            assert page.locator('#messages [data-photo-peer]').count() == 1
            page.locator('#messages [data-photo-peer]').evaluate('e=>e.remove()')
        check_finder(place['portraitTip'])
        js("dispatch('album-format')")
        check_finder(place['tip'])
        if place['id'] in ('fountain', 'lianli'):
            for size in [(568, 232), (844, 390), (1440, 900), (432, 768)]:
                screen(*size)
                check_finder(place['tip'])
        if place['id'] == 'lianli':
            assert js("dispatch('album-stone');!!mode.stone")
            assert '校名' in page.locator('#lc-atlas-tip').inner_text()
            assert js("dispatch('album-stone');!mode.stone")
        assert js("resetActivity();scenicWalk.step(.02);!!scenicWalk.framedLens(9/16)")
        if i == 0:
            for w, h in sizes:
                screen(w, h)
                atlas()
                assert page.locator('[data-act=scenicBack]').count() == 1
    js("walker.yaw+=.2;window.manualAngle=walker.yaw")
    screen(1440, 900)
    assert js('scenicWalk.step(.03);!scenicWalk.framedLens(16/9)&&walker.yaw===manualAngle')
    assert js('fovBase=49;scenicWalk.step(.03);!scenicWalk.active&&fovBase===49')
    assert js("scenicWalk.go('lake');walker.x+=1;scenicWalk.step(.03);!scenicWalk.active&&fovBase===profile.fov")
    atlas()
    assert page.locator('.view-card[aria-current=location]').count() == 0
    page.locator('[data-act=scenicBack]').click()
    assert js(state) == home, (js(state), home)
    assert js("!panelKey&&!scenicWalk.link()&&!scenicWalk.active&&dom('fatal').hidden")
    js("openPage('scenery');scenicWalk.filter('1');openPage('weather')")
    page.locator('[data-act=scenicGo][data-val=lake]').click()
    js("openPage('scenery')")
    assert page.locator('[data-act=scenicFilter][aria-pressed=true]').get_attribute('data-val') == '3'
    assert page.locator('.view-card[aria-current=location][data-val=lake]').is_visible()
    js("scenicWalk.back();scenicWalk.clear();openPage('scenery')")
    assert page.locator('.view-card:visible').count() == len(rows)
    # A narrow hybrid window can still accept touch input without the
    # phone rotation prompt. Check both sides of the handoff in walkingView.
    for w,h in [(432,768),(768,1024),(1024,768),(844,390)]:
        screen(w,h)
        handoff = js("""(()=>{
            touched=true;profile.still=false;resize();
            const saved=profile.fov;
            scenicWalk.go('lake',true);
            const lake=scenicWalk.viewpoint(),a=innerWidth/innerHeight;
            const cover=Math.tan(lake.camera[6]*Math.PI/360)*Math.min(1,16/9/a);
            const match=a<1||abs(Math.tan(fovBase*Math.PI/360)-cover)<.00001;
            walker.x+=1;
            const goal=touchLens(saved);
            walkingView();
            let before=camera.fov,steps=0;
            while(scenicWalk.active&&steps<180){
              before=camera.fov;scenicWalk.step(1/60);walkingView();steps++
            }
            return [steps,abs(camera.fov-before),abs(camera.fov-goal),saved===profile.fov&&saved===fovBase,match]
        })()""")
        assert 1<handoff[0]<180 and handoff[1]<.12 and handoff[2]<.001 and all(handoff[3:]), (w,h,handoff)
    print('PASS matching cover scale and smooth touch lens handoff at four window sizes')
    print('Walkable views, portrait rotation, manual lens, movement and return', ids)

    # The GPU-free clock needs the viewfinder's drawing buffer calls too.
    screen(1280, 720)
    js("""renderer.setDrawingBufferSize=(w,h,d)=>renderer.setSize(w*d,h*d);
          renderer.getPixelRatio=()=>1;
          touched=false;profile.name='湖畔同学';profile.third=true;resize();
          scenicWalk.go('lake',true);tickTest();window.defaultLens=fovBase;
          window.wheel=(dy,opts={})=>screenCanvas.dispatchEvent(new WheelEvent('wheel',
            {deltaY:dy,bubbles:true,cancelable:true,...opts}))""")
    assert js("""wheel(25,{ctrlKey:true})&&wheel(0,{deltaX:80})&&wheel(3,{deltaX:60})&&
                 fovBase===defaultLens""")
    assert js("""for(let i=0;i<100;i++)wheel(1);
                 tickTest();abs(fovBase-defaultLens-2.5)<1e-6&&!!scenicWalk.viewpoint()""")
    assert js("""wheel(-3,{deltaMode:1});abs(fovBase-defaultLens)<1e-6""")
    assert js("""wheel(300);wheel(-200);tickTest();
                 abs(fovBase-defaultLens-2.5)<1e-6&&!scenicWalk.framedLens(16/9)""")
    assert js("""(()=>{
        const original=profile.look;
        for(const height of [150,185]){
            profile.look=styleWith(original,'height',studentDyes.height.indexOf(height));
            tickTest();
            const eye=camera.position.y;
            modulesUI.album.begin(false);tickTest();
            const shift=abs(camera.position.y-eye);
            resetActivity();
            if(shift>.001)return false
        }
        profile.look=original;tickTest();return true
    })()""")
    for scenic in (True, False):
        if not scenic:
            js("moveTo('west');tickTest();wheel(-100);tickTest()")
        lens = js("fovBase")
        page.keyboard.press('p')
        assert js(f"tickTest();mode.kind==='camera'&&abs(camera.fov-{lens})<.001")
        page.locator('#lc-zoom').focus()
        page.keyboard.press('ArrowRight')
        assert js('mode.zoom>1')
        page.keyboard.press('Escape')
        assert js(f"tickTest();!mode&&abs(camera.fov-{lens})<.001&&!panelKey")
        if scenic:
            js("walker.yaw+=.27;window.userYaw=walker.yaw;walker.pitch=1.39;toTitle()")
            screen(1440, 900)
            assert js(f"""profile=readProgress();dispatch('startNow');tickTest();
              !walker.third&&scenicWalk.viewpoint()?.id==='lake'&&abs(walker.yaw-userYaw)<.001&&
              walker.pitch===1.39&&abs(camera.fov-{lens})<.001&&!scenicWalk.link()&&profile.fov===64""")
            assert js("""scenicWalk.go('lake',true);toTitle();profile=readProgress();
                profile.last.view==='lake'&&!('lens' in profile.last)""")
            screen(1920, 800)
            assert js("""dispatch('startNow');tickTest();
              abs(scenicWalk.framedLens(2.4).fov-camera.fov)<.001&&camera.fov<defaultLens""")
            assert js("""wheel(-100);walker.x+=1;tickTest(120,20);saveProgress();
              !scenicWalk.active&&fovBase===profile.fov&&!profile.last.view""")
            assert js("""scenicWalk.go('lake',true);walker.x+=1;scenicWalk.step(1/60);
              const narrow=fovBase;wheel(-100);
              const steady=fovBase===narrow&&narrow<41;
              tickTest(180,20);wheel(-100);
              steady&&!scenicWalk.active&&fovBase===41&&profile.fov===64""")
    print('PASS precise wheel, viewfinder Esc, saved and recomposed desktop lenses')
    js("profile.bindings=checkedBinds({P:'7'});openPage('album')")
    assert '按 7' in page.locator('.lc-blank').inner_text()
    page.keyboard.press('p')
    assert js("panelKey==='album'")
    page.keyboard.press('7')
    assert js("!panelKey&&mode.kind==='camera'")
    assert page.locator('.lc-shutter').get_attribute('title') == '拍照 7'
    page.locator('[data-act=album-timer]').click()
    page.locator('#lc-zoom').focus()
    page.keyboard.press('7')
    assert js('mode.due>0')
    page.keyboard.press('Escape')
    assert js("mode.kind==='camera'&&!mode.due")
    page.keyboard.press('Escape')
    assert js("!mode")
    print('PASS remapped photo key in the album, viewfinder and zoom control')


def run(out):
    if out:
        out.mkdir(exist_ok=True, parents=True)
    with TemporaryDirectory() as d, sync_playwright() as pw:
        path = Path(d) / 'test.html'
        private_build(path, False)
        browser = view.launch(pw, 'cpu')
        server, url = view.local_preview(path)
        try:
            page = browser.new_page(reduced_motion='reduce')
            page.set_default_timeout(180000)
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(m.text[:500]) if m.type == 'error' else None)
            page.goto(url)
            check(page, out)
            assert not errors, errors
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path)
    run(parser.parse_args().output)
