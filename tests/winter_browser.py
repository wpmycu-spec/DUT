"""Cover scene selection, real spawn points, saved games and snow in one world.

python -B tests/winter_browser.py [--webgl --output review/snow]
"""
import argparse
import base64
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from session_browser import private_build, view, sync_playwright, ROOT


def exercise(page, url, webgl, output):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:500]) if m.type == 'error' else None)
    page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(
        (url, 'data:', 'blob:')) else r.abort())
    page.goto(url, timeout=120000)
    page.wait_for_function("!!window.sessionEval && sessionEval('finished') || !fatal.hidden",
                           timeout=150000)
    views = json.loads((ROOT / 'assets/winter.json').read_text(encoding='utf8'))

    def js(expr):
        return page.evaluate('code => sessionEval(code)', expr)

    def expect(expr):
        assert not errors, errors
        assert js('!!(dom("fatal").hidden&&(' + expr + '))'), expr

    def current(i):
        page.wait_for_function('index => sessionEval("winterView")===index', arg=i, timeout=9000)
        assert page.locator('#viewPlace').inner_text() == views[i]['label']
        expect("document.querySelectorAll('#viewIndex .current').length===1"
               "&&document.querySelector('#winterScenery .current img').naturalWidth>0")

    def render(name):
        if not webgl:
            return
        image = js("""(()=>{
          window.testDraw=true;
          try{
           fitBackBuffer();renderWalk(0,true);
           const g=renderer.getContext(),data=screenCanvas.toDataURL('image/png');
           if(g.getError()!==g.NO_ERROR||g.isContextLost())throw Error('WebGL failed');
           return data.split(',')[1]
          }finally{window.testDraw=false}
         })()""")
        assert len(image) > 14000 and not errors, errors
        if output:
            (output / (name + '.png')).write_bytes(base64.b64decode(image))

    js("profile.audio=false;profile.still=true;captionsStyle();paintEntry()")
    current(0)
    assert views[0]['id'] == 'lake'
    expect("!!document.querySelector('.entryPoints > #unseal:first-child') && dom('roamLabel').textContent==='跳过剧情'")
    page.keyboard.press('Enter')
    page.locator('#recipient').wait_for()
    page.locator('#document [data-act=ride]').click()
    expect("creator.method==='ride' && dom('role').value==='准大一新生'")
    page.locator('#nick').fill('九月初见')
    page.locator('[data-act=saveLook]').click()
    expect("activeScene==='ride' && !introState.alumni && !profile.arrived && profile.role==='准大一新生'")
    page.keyboard.press('Escape')
    expect("activeScene==='walk'&&profile.arrived")
    js("toTitle()")
    expect("!!document.querySelector('.entryPoints > #fastStart:first-child') && dom('roamLabel').textContent==='继续漫游'")
    page.keyboard.press('Enter')
    expect("activeScene==='walk'&&!creator")
    js("toTitle();Object.assign(profile,firstSave(),{audio:false,still:true});paintEntry()")
    print("PASS first Enter opens registration, default freshman story and return without replay", flush=True)
    page.locator('#githubStar').click()
    assert page.locator('.subTitle').text_content() == '永远不会毕业的大工'
    note = page.locator('#starText').text_content()
    assert all(t in note for t in ('大四','归来仍是少年','林语堂','欢迎一起共创','GitHub 联系我'))
    assert page.locator('#starCard time').text_content() == '2026.12.25'
    assert page.locator('#starCard a:not(.ideas)').get_attribute('href') == 'https://github.com/wpmycu-spec/DUT'
    assert page.locator('#starCard a.ideas').get_attribute('href') == 'https://github.com/wpmycu-spec/DUT/issues'
    page.keyboard.press('Escape')
    assert page.locator('#starCard').is_hidden()
    expect("!profile.enrolled&&Array.from(dom('winterScenery').children).slice(1).every(im=>!im.lastElementChild.src)")
    # Last request wins even when the first decode has not completed yet.
    js("Promise.all([changeWinterView(1),changeWinterView(1),changeWinterView(-1)])")
    current(1)
    page.keyboard.press("ArrowLeft")
    current(0)
    page.locator('#prevView').click()
    current(len(views)-1)
    page.locator('#nextView').click()
    current(0)
    for index, view in enumerate(views):
        if index:
            js("Object.assign(profile,firstSave(),{audio:false,still:true});paintEntry()")
            js("changeWinterView(1)")
        current(index)
        page.locator('#fastStart').click()
        expect("creator.method==='fresh'&&decodeStyle(creator.look).outfit===2"
               "&&dom('atelier').querySelector('img').src===dom('winterScenery').children[winterView].lastElementChild.currentSrc")
        if not index:
            js("creatorAction('cancelLook','')")
            expect("!creator&&!profile.look&&!profile.enrolled")
            page.locator('#fastStart').click()
        page.locator('#nick').fill('雪后赶课')
        page.locator('[data-act=saveLook]').click()
        expect("activeScene==='walk'&&profile.arrived&&profile.enrolled&&season===3"
               "&&campusWeather.timeText()==='18点'&&campusWeather.autoSeason&&campusWeather.weather==='auto'"
               "&&Math.abs(night-.49)<.001&&uniforms.uBlueHour.value>.999&&campusWeather.fade>.72&&profile.visits.includes('west')")
        expect("passable(walker.x,walker.z,.36)&&abs(walker.y-floorAt(walker.x,walker.z))<.01"
               "&&dist2(walker.x,walker.z,arrivalFilm.landing.x,arrivalFilm.landing.z)<.01&&abs(walker.yaw-arrivalFilm.landing.yaw)<.001")
        expect("profile.last&&Math.abs(profile.last.yaw-walker.yaw)<.001&&profile.season===3")
        print(view['label'], js("[walker.x,walker.y,walker.z,walker.yaw,walker.pitch,season,period]"), flush=True)
        render('arrive-' + view['id'])
        if not index:
            # Start on the outside pavement and walk through the centre lane
            # using normal keyboard input, with no teleport or manual steering.
            expect("walker.x < -101 && walker.x > -107")
            page.keyboard.down("w")
            js("tickTest(162,25)")
            page.keyboard.up("w")
            expect("walker.x > -86 && passable(walker.x,walker.z,.3)")
            js("toTitle()")
            page.locator('#enterGate').click()
            expect("dist2(walker.x,walker.z,arrivalFilm.landing.x,arrivalFilm.landing.z)<.01")
        js('toTitle()')

    # Return to a saved autumn walk even if a different winter photo is displayed.
    js("dispatch('startNow');season=2;setLighting(1);placeWalker(-4,69,.21,.1);"
       "toTitle();changeWinterView(1)")
    current(0)
    assert page.locator('#fastStart').inner_text().strip() == '继续漫游'
    page.locator('#fastStart').click()
    expect("activeScene==='walk'&&season===2&&period===1&&abs(walker.yaw-.21)<.001"
           "&&dist2(walker.x,walker.z,-4,69)<.01")
    js("profile.autoQuality=false;profile.quality=1;applyQuality();season=3;setLighting(2);"
       "placeWalker(2.1,68,0,0);pressed.add('KeyW');tickTest(48,30);pressed.clear();tickTest(10,25)")
    expect("uniforms.uTreadFrame.value.w===1&&uniforms.uTreads.value?.isDataTexture")
    js("walker.yaw=PI;walker.pitch=-.78")
    render("prints")
    js("season=2;renderWalk(0)")
    expect("uniforms.uTreadFrame.value.w===0")
    js("season=3;walker.third=true;placeWalker(-3.6,68,0,0);"
       "pressed.add('KeyW');tickTest(56,25);pressed.clear();tickTest(10,25)")
    expect("uniforms.uTreadFrame.value.w===1")
    js("walker.pitch=-.3")
    render("walk")
    js("placeWalker(0,68,0,0);changeTravel('bike');pressed.add('KeyW');tickTest(44,25);pressed.clear()")
    expect("walker.bike&&uniforms.uTreadFrame.value.w===1")
    render("bike")
    js("profile.quality=0;applyQuality();renderWalk(0)")
    expect("uniforms.uTreadFrame.value.w===0")
    print("PASS   gallery, registration, spawn, resume, real footsteps and cycling", flush=True)


def main():
    options = argparse.ArgumentParser()
    options.add_argument('--webgl', action='store_true')
    options.add_argument('--output', type=Path)
    args = options.parse_args()
    if args.output:
        args.output.mkdir(exist_ok=True, parents=True)
    with TemporaryDirectory() as directory, sync_playwright() as driver:
        f = Path(directory) / 'winter.html'
        private_build(f, args.webgl)
        server, url = view.local_preview(f)
        browser = view.launch(driver, 'soft' if args.webgl else 'cpu')
        try:
            page = browser.new_page(viewport={'width': 1000, 'height': 600}, reduced_motion='reduce')
            exercise(page, url, args.webgl, args.output)
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == '__main__':
    main()
