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

    def entry_layout(labels):
        buttons = page.locator('.entryPoints button:visible')
        assert [b.strip() for b in buttons.all_inner_texts()] == labels
        original = page.viewport_size
        for width, height in ((1280, 720), (844, 390), (568, 232), (320, 568)):
            page.set_viewport_size(dict(width=width, height=height))
            assert buttons.evaluate_all("""bs=>bs.every(b=>{
                const r=b.getBoundingClientRect();
                return r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight &&
                  b.scrollWidth<=b.clientWidth+1 &&
                  document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===b
            })"""), (width, height, labels)
        page.set_viewport_size(original)

    def wardrobe_layout():
        # The letter adds an alumni shortcut above these tabs. Include the
        # third clothing row, the height dial and the accessory buttons.
        if webgl:
            return
        original = page.viewport_size
        for width, height in ((1920, 1080), (1366, 768), (1280, 720), (1024, 576), (819, 614)):
            page.set_viewport_size(dict(width=width, height=height))
            for tab in (1, 2, 3, 0):
                js(f"creatorAction('style','tab{tab}')")
                assert page.locator('#lookPages').evaluate("""(area,tab)=>{
                    const pane = area.getBoundingClientRect();
                    const group = document.getElementById('lookPage'+tab);
                    return !group.hidden && area.scrollTop===0 &&
                      [...group.querySelectorAll('button,input')].every(el=>{
                        const r=el.getBoundingClientRect();
                        return r.width && r.height && r.top>=pane.top-1 && r.bottom<=pane.bottom+1 &&
                          r.left>=pane.left-1 && r.right<=pane.right+1;
                      });
                }""", tab), (width, height, tab)
        page.set_viewport_size(original)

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
        if name in ('prints', 'walk', 'bike') and js('!!renderer.capabilities.isWebGL2'):
            # Read back the submitted RG8 image before a rebind can hide
            # a stale subimage. Both pressure and elevation must match.
            ink = js("""(()=>{
             const gl=renderer.getContext(),tex=uniforms.uTreads.value;
             if(!tex||!renderer.capabilities.isWebGL2||gl.isContextLost())throw Error('Need active WebGL2 tracks');
             const handle=renderer.properties.get(tex).__webglTexture;
             if(!handle||!gl.isTexture(handle))throw Error('No submitted tread texture');
             if(gl.getParameter(gl.UNPACK_ROW_LENGTH)!==0)throw Error('Unpack stride leaked');
             if(gl.getError()!==gl.NO_ERROR)throw Error('Pre-existing WebGL error');
             const {width,height,data}=tex.image,pixels=new Uint8Array(4*width*height);
             const previous=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),target=gl.createFramebuffer();
             if(!target)throw Error('No read framebuffer');
             try{
              gl.bindFramebuffer(gl.READ_FRAMEBUFFER,target);
              gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,handle,0);
              if(gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete RG8 read framebuffer');
              gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
              if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL read error');
              let ink=0;
              for(let p=0;p<width*height;p++){
               if(data[2*p]!==pixels[4*p]||data[2*p+1]!==pixels[4*p+1])
                throw Error('Snow RG8 mismatch at '+(p%width)+','+Math.floor(p/width));
               if(data[2*p])ink++
              }
              return ink
             }finally{
              gl.bindFramebuffer(gl.READ_FRAMEBUFFER,previous);
              gl.deleteFramebuffer(target)
             }
            })()""")
            assert ink > 0, name
        if output:
            (output / (name + '.png')).write_bytes(base64.b64decode(image))

    js("profile.audio=false;profile.still=true;captionsStyle();paintEntry()")
    current(0)
    assert views[0]['id'] == 'lake'
    expect("!!document.querySelector('.entryPoints > #fastStart:first-child') && dom('roamLabel').textContent==='去凌水湖逛逛'")
    expect("dom('gateLabel').textContent==='自由漫游'&&dom('lakeStart').hidden")
    entry_layout(['去凌水湖逛逛', '自由漫游', '新生报到'])
    page.locator('#enterGate').click()
    expect("creator.method==='gate'")
    assert page.locator('#atelier .lookHeader .kicker').text_content().startswith('西南门')
    page.keyboard.press('Escape')
    expect("document.activeElement===dom('enterGate')")
    page.locator('#fastStart').focus()
    page.keyboard.press('Enter')
    expect("creator.method==='fresh'")
    wardrobe_layout()
    page.keyboard.press('Escape')
    page.locator('#unseal').click()
    page.locator('#recipient').wait_for()
    page.locator('#document [data-act=ride]').click()
    expect("creator.method==='ride' && dom('role').value==='准大一新生'")
    wardrobe_layout()
    page.locator('#nick').fill('九月初见')
    page.locator('[data-act=saveLook]').click()
    expect("activeScene==='ride' && !introState.alumni && !profile.arrived && profile.role==='准大一新生'")
    page.keyboard.press('Escape')
    expect("activeScene==='walk'&&profile.arrived")
    js("toTitle()")
    expect("!!document.querySelector('.entryPoints > #fastStart:first-child') && dom('roamLabel').textContent==='继续漫游'")
    entry_layout(['继续漫游', '去凌水湖逛逛', '重温报到', '回到西南门'])
    page.keyboard.press('Enter')
    expect("activeScene==='walk'&&!creator")
    js("toTitle();Object.assign(profile,firstSave(),{audio:false,still:true});paintEntry()")
    print("PASS first Enter chooses lake, letter opens registration, default freshman story and return without replay", flush=True)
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
        assert page.locator('#atelier .lookHeader .kicker').text_content().startswith('凌水湖畔')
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
               "&&Math.abs(night-.49)<.001&&uniforms.uBlueHour.value>.999&&campusWeather.fade>.72&&profile.visits.includes('lake')&&!profile.visits.includes('west')")
        expect("passable(walker.x,walker.z,.36)&&abs(walker.y-floorAt(walker.x,walker.z))<.01"
               "&&scenicWalk.viewpoint()?.id==='lake'&&!scenicWalk.link()&&dom('arrivalChoice').hidden"
               "&&dist2(walker.x,walker.z,WINTER_VIEWS[0].camera[0],WINTER_VIEWS[0].camera[2])<.01")
        expect("profile.last&&Math.abs(profile.last.yaw-walker.yaw)<.001&&profile.season===3")
        print(view['label'], js("[walker.x,walker.y,walker.z,walker.yaw,walker.pitch,season,period]"), flush=True)
        render('arrive-' + view['id'])
        if not index:
            js("openPage('settings');dispatch('settingsTab','visual');dispatch('resetPrefs','visual');"
               "closePage();tickTest()")
            expect("!!scenicWalk.framedLens(innerWidth/innerHeight)")
            # Reframing the lake does not add a redundant return link.
            js("scenicWalk.go('lake',true)")
            expect("!scenicWalk.link() && campusWeather.autoSeason")
            js("scenicWalk.go('main');scenicWalk.back()")
            expect("scenicWalk.viewpoint()?.id==='lake' && !scenicWalk.link() && campusWeather.autoSeason")
            js("walker.yaw+=.21;window.pannedLake=[walker.yaw,fovBase];scenicWalk.go('main');scenicWalk.back()")
            expect("scenicWalk.viewpoint()?.id==='lake'&&walker.yaw===pannedLake[0]&&fovBase===pannedLake[1]")
            page.keyboard.down("d")
            js("tickTest(24,25)")
            page.keyboard.up("d")
            expect("!scenicWalk.active&&fovBase===profile.fov&&walker.grounded&&"
                   "dist2(walker.x,walker.z,WINTER_VIEWS[0].camera[0],WINTER_VIEWS[0].camera[2])>1")
            js("toTitle()")
            # Start on the outside pavement and walk through the centre lane
            # using normal keyboard input, with no teleport or manual steering.
            page.locator('#enterGate').click()
            expect("abs(walker.yaw-arrivalFilm.landing.yaw)<.001&&!scenicWalk.active")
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
    js('toTitle()')
    page.locator('#lakeStart').click()
    expect("scenicWalk.viewpoint()?.id==='lake'&&season===2&&period===1&&!!scenicWalk.link()")
    js("scenicWalk.back()")
    expect("!scenicWalk.active&&abs(walker.yaw-.21)<.001&&dist2(walker.x,walker.z,-4,69)<.01")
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
