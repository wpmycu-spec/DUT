"""Check retained frames, camera exports, headroom, arm reach and rebound bike keys.

The default test changes only the last paint to the camera calibration card.
Use --webgl to read pixels from each frame actually drawn by the game.
"""
import argparse
from pathlib import Path
from tempfile import TemporaryDirectory

from camera_browser import CPU
from session_browser import private_build, sync_playwright, view


def instrument(path, webgl):
    private_build(path, webgl)
    text = path.read_text(encoding='utf-8')
    if not webgl:
        a = text.index('const renderer={info:{render:{calls:0,triangles:0}}')
        b = text.index('renderer.outputColorSpace', a)
        text = text[:a] + CPU + 'renderer.info={render:{calls:0,triangles:0}};\n' + text[b:]
    # Probe the actual two-link joints during the whole shared-heart motion.
    a = 'draw(from,joint.toArray(elbow),to);'
    assert text.count(a) == 1
    text = text.replace(a, a + """
      if(window.bones){
       const a=joint.distanceTo(v.fromArray(from)),b=joint.distanceTo(v.fromArray(to));
       bones.worst=Math.max(bones.worst,Math.abs(a-upper),Math.abs(b-forearm));
       bones.count++;
      }""")
    a = 'if(camera.near!==near){camera.near=near;camera.updateProjectionMatrix()}'
    assert text.count(a) == 1
    if not webgl:
        text = text.replace(a, a + ';renderer.calibration();return;')
    path.write_text(text, encoding='utf-8')


WATCH = """
Object.assign(profile,{enrolled:true,audio:false,showTips:false,still:true,autoQuality:false,scale:1,quality:0,shadows:false});
applyQuality();joinCampus=false;
window.testDraw=true;window.trace=[];
const previous=renderer.setDrawingBufferSize.bind(renderer);
renderer.setDrawingBufferSize=(...args)=>{trace.push('clear');return previous(...args)};
const paint=actualRender,cv=makeCanvas(30,18),g=cv.getContext('2d',{willReadFrequently:true});
actualRender=(...args)=>{
 paint(...args);
 g.drawImage(screenCanvas,0,0,cv.width,cv.height);
 const bytes=g.getImageData(0,0,cv.width,cv.height).data;
 const light=bytes.filter((v,i)=>i%4!==3);
 if(Math.max(...light)-Math.min(...light)<10)throw Error('Empty frame: '+trace.join(','));
 trace.push('paint')
};
window.bones={count:0,worst:0};
for(let i=0;i<=100;i++)wedding.pose(1,i/100);
wedding.pose(2);wedding.pose(0);
void 0;
"""


def run(p, errors):
    def js(code):
        return p.evaluate('s=>sessionEval(s)', code)

    def check(code):
        assert js('!!(' + code + ')'), code
        assert not errors, errors

    p.wait_for_function("window.gameStarted||!document.getElementById('fatal').hidden", timeout=240000)
    js(WATCH)
    stats = js('bones')
    assert stats['count'] == 412 and stats['worst'] < .003, stats
    print('PASS  103 wedding poses, maximum limb length error %.3f mm' % (1000*stats['worst']), flush=True)
    js("enterGame('ride');pauseFilm(true);tickTest();trace.length=0")
    check("camera.near>=.075&&camera.near<.1")
    # Three overlapping resizes and a quality change during pause must
    # commit only once, and a subsequent idle frame must leave it intact.
    p.set_viewport_size({'width': 864, 'height': 486})
    p.wait_for_function('window.innerWidth===864')
    js("window.dispatchEvent(new Event('resize'));profile.scale=.78;applyQuality();queueResize()")
    check("trace.length===0&&introState.paused")
    js('tickTest(2,48)')
    check("trace.join()==='clear,paint'&&screenCanvas.width===Math.floor(864*.78)")
    js("trace.length=0;arrive();void 0")
    check("trace.join()==='paint'&&camera.near>=.17")
    js("openPage('profile');profile.scale=.83;applyQuality();void 0")
    check("trace.join()==='paint'")
    js("tickTest(2,60);closePage();void 0")
    check("trace.join()==='paint,clear,paint'")
    print('PASS  Paused film, rapid resizing, first walk frame and reading view retain colour', flush=True)
    js("startCamera(true);tickTest(1,50);trace.length=0;cameraUI.snap();void 0")
    p.wait_for_function("sessionEval('!metrics.exposing')", timeout=120000)
    check("mode.review&&trace.join()==='clear,paint'")
    js("dispatch('album-back');tickTest(1,50);void 0")
    check("trace.join()==='clear,paint,clear,paint'")
    if js("!!renderer.calibration"):
        # Hold a fence until the user cancels. Repeated shutter presses
        # cannot earn a photograph or replace an in-flight frame.
        js("""window.previewContext=renderer.getContext;
          window.shutterCount=profile.photographs;window.fences=0;
          renderer.getContext=()=>({...previewContext(),TIMEOUT_EXPIRED:3,
            fenceSync(){fences++;return {}},clientWaitSync:()=>3,flush(){},deleteSync(){fences--}});
          trace.length=0;cameraUI.snap();cameraUI.snap();tickTest(8,50);void 0""")
        p.wait_for_selector("#photoWait[open]")
        check("metrics.exposing&&fences===1&&trace.join()==='clear,paint'")
        p.locator("#photoWait button").click()
        p.wait_for_function("sessionEval('!metrics.exposing')")
        check("!mode.review&&profile.photographs===shutterCount&&fences===0")
        js("renderer.getContext=previewContext;cameraUI.snap();void 0")
        check("mode.review&&profile.photographs===shutterCount+1")
        js("dispatch('album-back');tickTest(1,50);void 0")
        print('PASS  Slow shutter, cancel, released fence, no duplicate credit and retake', flush=True)
    js('trace.length=0;resetActivity();void 0')
    check("trace.length===0")
    js('tickTest(1,50)')
    check("trace.join()==='clear,paint'&&Math.abs(camera.aspect-864/486)<.001")
    print('PASS  Camera, shutter, review and exit never leave a cleared frame', flush=True)
    js("profile.bindings=checkedBinds({B:'Z',G:'8',A:'Q'});updateHUD(true);dom('view').focus();void 0")
    p.keyboard.press('z')
    js("updateHUD(true);void 0")
    check("walker.bike&&!dom('travel').hidden&&dom('travel').textContent.includes('Q')")
    for act, key, name in [('bike', 'Z', '下车'), ('bell', '8', '响铃')]:
        button = p.locator(f'#actionbar [data-act={act}]')
        assert button.get_attribute('aria-keyshortcuts') == key
        assert key in button.inner_text() and name in button.inner_text()
    p.keyboard.down('Space')
    js('updateHUD(true)')
    check("dom('travel').classList.contains('braking')")
    p.keyboard.up('Space')
    p.keyboard.press('h')
    js('updateHUD(true)')
    assert not p.locator('#travel').is_visible()
    p.keyboard.press('h')
    p.keyboard.press('8')
    check('profile.bell===1')
    p.keyboard.press('z')
    check("!walker.bike&&dom('travel').hidden")
    print('PASS  Rebound bike, steering, brake, immersive mode, bell and dismount keys', flush=True)

    js("placeWalker(260.2,273.18);walker.third=false;tickTest();scanActivities();doInteract(0);dispatch('turnSeat');void 0")
    check("mode?.kind==='sit'&&mode.portrait")
    for dx in (-3, 4):
        js(f"rotateActivity({dx},0);tickTest(2);void 0")
        check("Math.abs(mode.turn)>1.4&&camera.position.x<261.08")
        check("passable(camera.position.x,camera.position.z,.284)")
    print('PASS  Both portrait orbits stay in front of the stand wall', flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--webgl', action='store_true')
    webgl = parser.parse_args().webgl
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        path = Path(tmp) / 'stability.html'
        instrument(path, webgl)
        server, url = view.local_preview(path)
        browser = view.launch(pw, 'soft' if webgl else 'cpu')
        try:
            errors = []
            p = browser.new_page(viewport={'width': 800, 'height': 450})
            p.on('pageerror', lambda e: errors.append(str(e)))
            p.goto(url, timeout=150000)
            run(p, errors)
        finally:
            browser.close()
            server.shutdown()


if __name__ == '__main__':
    main()
