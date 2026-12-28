"""Exercise a shipping HTML byte-for-byte over an isolated loopback server.

Usage: python -B tests/release_browser.py [--touch] [--output directory] [game.html]
Requires Playwright and a WebGL-capable Chromium or WebKit. There are no injection hooks.
"""
import argparse
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / 'tools'))
import view


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('html', type=Path, nargs='?', default=root/'云游大工'/'云游大工.html')
    parser.add_argument('--touch', action='store_true')
    parser.add_argument('--engine',choices=['chromium','webkit'],default='chromium')
    parser.add_argument('--output', type=Path)
    parser.add_argument('--soft', action='store_true')
    parser.add_argument('--recover', action='store_true', help='Lose and restore the live WebGL context')
    transport = parser.add_mutually_exclusive_group()
    transport.add_argument('--file', action='store_true', help='Run as a local file if permitted by browser policy')
    transport.add_argument('--offline', action='store_true',
                           help='Install the one HTML response only and switch the whole context offline')
    arg = parser.parse_args()
    if arg.output:
        arg.output.mkdir(parents=True, exist_ok=True)
    src = arg.html.read_bytes()
    assert b'window.sessionEval' not in src and b'window.check=' not in src
    assert b'<!--ENGINE-->' not in src and b'campus-world" content="' not in src
    with sync_playwright() as driver:
        server, url = view.local_preview(arg.html)
        if arg.file:
            url = arg.html.resolve().as_uri()
        elif arg.offline:
            from urllib.parse import quote
            url += quote(arg.html.name)
        browser = (view.launch(driver, 'soft' if arg.soft else 'native') if arg.engine=='chromium'
                   else driver.webkit.launch(headless=True,executable_path=driver.webkit.executable_path))
        print('Browser',arg.engine,browser.version,flush=True)
        w, h = (844, 390) if arg.touch else (972, 605)
        errors, arrivals = [], []
        page = browser.new_page(viewport={'width': w, 'height': h}, is_mobile=arg.touch,
                                has_touch=arg.touch, accept_downloads=True)
        page.set_default_timeout(210000)
        page.on('pageerror', lambda e: errors.append(str(e)))
        def log(msg):
            if msg.type == 'error':
                errors.append(msg.text[:340])
            if msg.text.startswith('CAMPUS READY '):
                arrivals.append(json.loads(msg.text.split(' ',2)[2]))
            if msg.type in ('info', 'error'):
                print(msg.type, msg.text[:410], flush=True)
        page.on('console', log)
        def route(r):
            if arg.offline and r.request.url == url and r.request.is_navigation_request():
                r.fulfill(status=200, content_type='text/html; charset=utf-8', body=src)
            elif r.request.url == url or r.request.url.startswith(('blob:', 'data:')):
                r.continue_()
            else:
                errors.append('External request')
                r.abort()
        page.route('**/*', route)
        if arg.offline:
            page.context.set_offline(True)
        def click(selector):
            el = page.locator(selector).first
            if arg.touch:
                el.tap()
            else:
                el.click()
        def shot(label):
            if arg.output:
                page.screenshot(path=arg.output/(label+'.jpg'), quality=89, animations='disabled')
            assert page.locator('#fatal').is_hidden(), page.locator('#fatalReason').inner_text()
            assert not errors, errors
            print(label, flush=True)
        def recover():
            # Lose the live main renderer, without editing the game. A new
            # frame must contain actual geometry. A hidden error banner by
            # itself would not prove a black canvas was recovered.
            before=len(arrivals)
            capture = page.evaluate_handle("""()=>{
              const view=document.getElementById('view'),g=view.getContext('webgl2')||view.getContext('webgl');
              const ext=g.getExtension('WEBGL_lose_context');
              if(!ext)throw Error('WEBGL_lose_context not supported on this driver');
              ext.loseContext();return ext
            }""")
            page.wait_for_selector('#fatal:not([hidden])')
            assert '图形' in page.locator('#fatalReason').inner_text()
            page.wait_for_timeout(400)
            capture.evaluate('ext=>ext.restoreContext()')
            page.wait_for_selector('#fatal', state='hidden')
            capture.dispose()
            page.wait_for_function("""()=>{
              const canvas=document.getElementById('view');
              const g=canvas.getContext('webgl2')||canvas.getContext('webgl');
              if(!g||g.isContextLost()||!document.getElementById('preparing').hidden||
                 canvas.dataset.stage!=='校园漫游')return false;
              const sample=document.createElement('canvas');sample.width=24;sample.height=14;
              const c=sample.getContext('2d');c.drawImage(canvas,0,0,24,14);
              return new Set(new Uint32Array(c.getImageData(0,0,24,14).data.buffer)).size>22;
            }""", polling='raf', timeout=180000)
            assert len(arrivals)==before+1 and arrivals[-1]['maxFaces']>0
            assert page.evaluate("document.getElementById('view').getContext('webgl2').getError()===0")
            shot('08a-recovered')

        def save():
            return page.evaluate("""()=>JSON.parse(localStorage.getItem('dut.lingshui.walk.2'))""")
        try:
            page.goto(url, wait_until='domcontentloaded')
            if arg.offline:
                assert page.evaluate("navigator.onLine===false")
                print('PASS isolated offline application bytes (intercepted document)', flush=True)
            page.wait_for_function("window.gameStarted||!document.querySelector('#fatal').hidden")
            shot('01-home')
            click('#unseal')
            page.locator('#recipient').fill('力学小队')
            shot('02-letter')
            click('#document [data-act=ride]')
            page.wait_for_selector('#atelier:not([hidden]) #nick')
            assert page.locator('#nick').input_value() == '力学小队'
            shot('03-look')
            click('#atelier [data-act=saveLook]')
            page.wait_for_selector('#cinema:not([hidden])')
            click('#playKey')
            shot('04-in-car')
            click('#cinema [data-act=leaveRide]')
            page.wait_for_selector('#hud:not([hidden])')
            shot('05-first-view')
            assert save()['arrived']
            if arg.touch:
                click('#quickMenu')
                click('#actionbar [data-act=angle]')
                click('#quickMenu')
                click('#actionbar [data-act=bike]')
            else:
                page.keyboard.press('v')
                page.keyboard.press('b')
            page.wait_for_selector('#hud.isRiding')
            assert save()['third'] and save()['rides'] >= 1
            shot('06-bike')
            click('#minimap' if arg.touch else '#place')
            page.wait_for_selector('#placeQuery')
            page.fill('#placeQuery', '彩虹桥')
            page.locator('#placeList [data-act=place]').first.wait_for()
            click('#placeList [data-act=place]')
            shot('07-map')
            click('#selection [data-act=teleport]')
            page.wait_for_function("document.querySelector('#loc').textContent.includes('彩虹桥')")
            shot('08-rainbow')
            if arg.recover:
                recover()
                assert save()['third'] and save()['name'] == '力学小队'
            click('#utilities [data-act=settings]')
            click('[data-act=settingsTab][data-val=visual]')
            click('[data-act=capFPS][data-val="30"]')
            assert save()['frames'] == 30
            shot('09-settings')
            click('[data-act=settingsTab][data-val=save]')
            with page.expect_download(timeout=30000) as event:
                click('[data-act=export]')
            exported = json.loads(event.value.path().read_text(encoding='utf-8'))
            assert exported['name'] == '力学小队' and exported['frames'] == 30
            assert 'token' not in exported and 'session' not in exported
            click('details.credit-panel summary')
            with page.expect_download(timeout=30000) as event:
                click('[data-act=dataset]')
            data = json.loads(event.value.path().read_bytes())
            assert data.get('roads') and data.get('dem') and data.get('buildings')
            assert {r['id'] for r in data['relations']} >= {2898296,12166305,19045796}
            assert '力学小队' not in event.value.path().read_text(encoding='utf-8')
            print('09a-save-and-map', flush=True)
            page.reload(wait_until='domcontentloaded')
            page.wait_for_selector('#fastStart:has-text("继续漫游")')
            click('#fastStart')
            page.wait_for_selector('#hud:not([hidden])')
            assert save()['frames'] == 30 and save()['name'] == '力学小队' and save()['third']
            shot('10-resume')
            print('PASS', {'width': w, 'height': h, 'touch': arg.touch, 'bytes': len(src)}, flush=True)
        except Exception:
            if arg.output:
                page.screenshot(path=arg.output/'error.jpg')
            print('Browser errors', errors, flush=True)
            raise
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == '__main__':
    main()
