"""Exercise the real entry path, true WebGL 2 and the first walk in a shipping HTML."""
import argparse
import json
import math
from pathlib import Path
import sys
from playwright.sync_api import Error as PlaywrightError, sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'tools'))
import view


def run(browser, url, arg):
    page = browser.new_page(viewport={'width': arg.width, 'height': arg.height},
                            is_mobile=arg.touch, has_touch=arg.touch,
                            device_scale_factor=arg.dpr, reduced_motion='reduce')
    errors, reports = [], []
    page.set_default_timeout(180000)

    def log(msg):
        if msg.type == 'error':
            errors.append(msg.text[:300])
        if msg.type in ('info', 'error', 'warning'):
            print(msg.type, msg.text[:310], flush=True)
        if msg.text.startswith('CAMPUS READY '):
            reports.append(json.loads(msg.text.split(' ', 2)[2]))
    page.on('console', log)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url, wait_until='load')
    print(page.title(), page.locator('#viewPlace').text_content(), flush=True)
    assert page.locator('#fatal').is_hidden(), page.locator('#fatalReason').text_content()
    def shot(name):
        if arg.output:
            arg.output.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=arg.output/(name+'.png'), animations='disabled')
    def ready():
        page.wait_for_function("""!fatal.hidden || (window.gameStarted && !hud.hidden &&
            preparing.hidden && view.dataset.stage==='校园漫游')""")
        assert page.locator('#fatal').is_hidden(), page.locator('#fatalReason').text_content()
        assert not errors, errors
        quality = page.evaluate("""()=>{
          const canvas=document.getElementById('view'), gl=canvas.getContext('webgl2');
          if(!gl||gl.isContextLost())return null;
          return [gl.drawingBufferWidth,gl.drawingBufferHeight,gl.getContextAttributes().antialias,gl.getError()];
        }""")
        place = page.locator('#loc').text_content()
        print('WebGL 2', quality, reports, place, flush=True)
        assert quality and quality[3] == 0
        assert reports and reports[-1]['width'] == quality[0] and reports[-1]['height'] == quality[1]
        if len(reports) == 1:
            assert place == '凌水湖畔', place
        if arg.fine:
            assert reports[-1]['quality'] == 2 and reports[-1]['shadow'] == 4096
            # Travel ends at the main building, away from reflective water.
            assert reports[-1]['mirror'] == (0 if arg.travel and len(reports)>1 else 960)
        elif arg.touch and len(reports)==1:
            w, h, memory, tex, short, cores, finger = page.evaluate("""()=>{
              const c=document.getElementById('view'),gl=c.getContext('webgl2');
              return [innerWidth,c.clientHeight,navigator.deviceMemory,gl.getParameter(gl.MAX_TEXTURE_SIZE),
                      Math.min(screen.width,screen.height),navigator.hardwareConcurrency,
                      matchMedia('(pointer:coarse)').matches&&!matchMedia('(any-pointer:fine)').matches]
            }""")
            small = bool(memory and memory<=2)
            phone = finger and short<600 and not small and tex>=8192
            tier = 2 if phone else int(tex>=16384 and (cores or 0)>=8 and (memory or 0)>=8)
            cap = [1 if small or tex<3072 else 1.125,1.42,2][tier]
            area = [984000,2230000,4790000][tier]
            ratio = min(arg.dpr,cap,math.sqrt(area/(w*h)))*(.94 if phone else 1)
            scale = min(ratio,tex/max(w,h),math.sqrt((1430000 if small else 3420000)/(w*h)))
            assert page.evaluate("!campusScreen.handheld || campusScreen.ready")
            mobile = page.evaluate("campusScreen.handheld")
            mirror = [0,384 if w<h else 512,768] if mobile else [0,384 if w<h else 640,960]
            assert reports[-1]['quality']==tier and reports[-1]['mirror']==mirror[tier], reports[-1]
            if mobile and arg.dpr>=2:
                assert not quality[2], "Dense screens default to a single-sample backbuffer"
            if phone:
                assert reports[-1]['shadow']==2048, reports[-1]
            assert quality[:2]==[int(w*scale),int(h*scale)], (w,h,quality,scale)
            print('PASS default touch resolution',w,h,arg.dpr,quality[:2],flush=True)
        # Inspect a frame from the real visible canvas before the compositor discards it.
        page.wait_for_function("""()=>{
          const c=document.createElement('canvas'); c.width=44;c.height=24;
          const g=c.getContext('2d');g.drawImage(document.querySelector('#view'),0,0,44,24);
          return new Set(new Uint32Array(g.getImageData(0,0,44,24).data.buffer)).size>120;
        }""", polling='raf')
    for i in range(arg.view):
        title = page.locator('#viewPlace').text_content()
        page.locator('[data-act=winterView][data-val="1"]').click()
        page.wait_for_function("old=>viewPlace.textContent!==old", arg=title)
    shot('menu')
    if arg.fine:
        page.locator('#launchKey').click()
        page.locator('[data-act=quickProfile][data-val=fine]').click()
        page.locator('[data-act=tripToggle][data-val=autoQuality]').click()
        page.locator('[data-act=closeTrip]').first.click()
    page.locator('#fastStart').click()
    page.locator('#nick').fill('冬日散步')
    page.evaluate("""()=>{
        const panel=document.getElementById('preparing'), photo=document.getElementById('gpuView');
        const lake=document.querySelector('#winterScenery picture:first-child img');
        const observer=new MutationObserver(()=>{
            if(panel.hidden)return;
            window.alignedPoster=photo.src===lake.src &&
                getComputedStyle(photo).objectPosition===getComputedStyle(lake).objectPosition;
            observer.disconnect()
        });
        observer.observe(panel,{attributes:true,attributeFilter:['hidden']})
    }""")
    page.locator('[data-act=saveLook]').click()
    ready()
    assert page.evaluate('window.alignedPoster'), 'Loading poster did not match the lake cover'
    shot('entered')
    if arg.quick:
        page.close()
        return
    page.keyboard.down('w')
    page.wait_for_timeout(1400)
    page.keyboard.up('w')
    page.keyboard.press('m')
    page.locator('#panel').wait_for()
    page.keyboard.press('Escape')
    page.locator('#panel').wait_for(state='hidden')
    shot('walked')
    if arg.travel:
        for key, place in [('lake','凌水湖'), ('main','主楼')]:
            page.keyboard.press('m')
            page.fill('#placeQuery', place)
            page.locator(f'#placeList [data-act=place][data-val="{key}"]').click()
            page.locator(f'#selection [data-act=teleport][data-val="{key}"]').click()
            page.wait_for_selector('#panel',state='hidden')
            page.wait_for_function("label=>loc.textContent.includes(label)", arg=place)
            page.keyboard.down('ArrowRight')
            page.wait_for_timeout(800)
            page.keyboard.up('ArrowRight')
            page.wait_for_function("""()=>{
              const gl=document.getElementById('view').getContext('webgl2');
              if(gl.isContextLost()||gl.getError())throw Error('Lost frame while travelling');
              return fatal.hidden&&preparing.hidden
            }""")
            print('Arrived', page.locator('#loc').text_content(), flush=True)
            shot('visit-'+key)
        page.reload(wait_until='domcontentloaded')
        page.locator('#fastStart').click()
        ready()
        print('Resumed',page.locator('#loc').text_content(),flush=True)
    if arg.recover:
        before=len(reports)
        ext = page.evaluate_handle("""()=>{
          const g=view.getContext('webgl2'), ext=g.getExtension('WEBGL_lose_context');
          ext.loseContext();return ext
        }""")
        page.wait_for_selector('#fatal:not([hidden])')
        page.wait_for_timeout(450)
        ext.evaluate('ext=>ext.restoreContext()')
        page.wait_for_selector('#fatal',state='hidden')
        ready()
        assert len(reports)==before+1
        shot('restored')
    assert not errors, errors
    page.close()


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('html', type=Path)
    p.add_argument('--soft', action='store_true')
    p.add_argument('--touch', action='store_true', help='Emulate a phone in landscape at the given DPR')
    p.add_argument('--fine', action='store_true')
    p.add_argument('--quick', action='store_true')
    p.add_argument('--recover', action='store_true')
    p.add_argument('--travel', action='store_true')
    p.add_argument('--view', type=int, choices=range(5), default=0)
    p.add_argument('--width', type=int, default=1280)
    p.add_argument('--height', type=int, default=720)
    p.add_argument('--dpr', type=float, default=1)
    p.add_argument('--output', type=Path)
    a=p.parse_args()
    server,addr=view.local_preview(a.html)
    with sync_playwright() as pw:
        b=view.launch(pw, 'soft' if a.soft else 'native')
        try:
            run(b,addr,a)
        except Exception:
            # A blocking application error can otherwise look like an
            # unrelated timeout clicking the map or another control.
            for context in b.contexts:
                for page in context.pages:
                    try:
                        if page.locator('#fatal').is_visible():
                            print('CAMPUS ERROR', page.locator('#fatalReason').text_content(timeout=1500), flush=True)
                    except PlaywrightError:
                        pass  # Keep the original failure if the page closed.
            raise
        finally:
            b.close()
            server.shutdown()
            server.server_close()
