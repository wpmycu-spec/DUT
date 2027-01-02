"""Play the five photo challenges on phones and computers, using loopback only.

python -B tests/framing_browser.py
python -B tests/framing_browser.py --webgl --captures review/framing
python -B tests/framing_browser.py --engine webkit
python -B tests/framing_browser.py --engine firefox
"""
import argparse
import math
from pathlib import Path
from tempfile import TemporaryDirectory

from camera_browser import private_build, frame, sync_playwright, view


def challenge(browser, address, phone, args):
    sizes = ([(780, 360), (740, 360), (667, 375), (568, 320), (844, 390)]
             if phone else [(1366, 768), (1024, 768), (1280, 720), (960, 540), (1440, 900)])
    w, h = sizes[0]
    device = 'touch' if phone else 'desktop'
    p = browser.new_page(viewport=dict(width=w, height=h), has_touch=phone, is_mobile=phone,
                         reduced_motion='reduce', accept_downloads=True)
    p.set_default_timeout(120000 if args.webgl else 12000)
    errors = []
    p.route('**/*', lambda r: r.continue_() if r.request.url == address or
            r.request.url.startswith(('data:', 'blob:')) else r.abort())
    p.on('pageerror', lambda e: errors.append(e.stack))
    p.on('console', lambda m: errors.append(m.text[:250]) if 'Camera capture failed' in m.text else None)
    p.goto(address, timeout=120000)
    p.wait_for_function('window.ready||window.qaError||!fatal.hidden', timeout=180000)
    assert p.evaluate('window.ready'), errors or p.evaluate('window.qaError')
    p.evaluate("probe.start('凌水之春')")
    # Chromium supplies native multi-point drag events through CDP.
    # WebKit gets real taps and pointer drags with a mobile viewport.
    touch = p.context.new_cdp_session(p) if phone and args.engine=='chromium' else None
    def activate(sel):
        button = p.locator(sel).first
        button.tap() if phone else button.click()

    def capture(label):
        if args.captures:
            p.screenshot(path=args.captures/(device+'-'+label+'.png'), animations='disabled')

    def visible(sel):
        return p.locator(sel).first.evaluate("""el=>{
          const r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
          return r.width>2&&r.height>2&&r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1&&el.contains(hit)
        }""")

    def zoom(percent):
        p.locator('#lc-zoom').evaluate("""(e,v)=>{
          e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.blur()
        }""", percent)

    def stars():
        return p.locator('#frameRating .lit').count()

    def adjust():
        # Use live input rather than assigning the camera angles. The mouse
        # pans the view like a photo, while touch steers in the swipe direction.
        info = p.evaluate("""()=>{
          const {walker:w,profile:s,m}=probe;
          return {x:w.yaw-m.yaw,y:w.pitch-m.pitch,z:m.zoom,
           sensitivity:s.sensitivity,touch:s.touchSensitivity,v:s.verticalSense||1}
        }""")
        r = p.locator('#view').bounding_box()
        x, y = r['x']+r['width']/2, r['y']+r['height']/2
        if touch:
            factor = max(1, info['z'])/(.00366*info['touch'])
            x2, y2 = x+info['x']*factor, y-info['y']*factor/info['v']
            for kind, points in [('touchStart', [(x, y)]), ('touchMove', [(x2, y2)]), ('touchEnd', [])]:
                touch.send('Input.dispatchTouchEvent', dict(type=kind, touchPoints=[
                    dict(id=1, x=a, y=b) for a,b in points]))
        else:
            factor = max(1, info['z'])/(.00366*info['sensitivity'])
            p.mouse.move(x, y)
            p.mouse.down()
            p.mouse.move(x-info['x']*factor, y+info['y']*factor/info['v'], steps=4)
            p.mouse.up()

    def picture(expected, shortcut=False):
        assert visible('.lc-shutter')
        if shortcut:
            p.locator('#lc-zoom').focus()
            p.keyboard.press('p')
        else:
            activate('.lc-shutter')
        p.wait_for_function('!probe.exposing')
        if not p.evaluate('!!probe.m.review'):
            capture('unexpected')
            raise AssertionError((device, expected, errors, p.evaluate('probe.offsets()'), p.locator('#messages').text_content()))
        p.wait_for_function("document.getElementById('lc-print')?.naturalWidth>1000")
        assert p.locator('.frame-result .lit').count() == expected, errors
        assert p.locator('.lc-paper .frame-margin').count() == int(bool(expected))
        assert p.locator('.lc-fresh').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        assert visible('.frame-result button'), (device, p.viewport_size)

    assert p.evaluate("""()=>{
      const d={...probe.profile,extras:{album:{framing:{west:7,main:-3,bochuan:'3',lake:3,ling:1.5,extra:2}},dorm:{a:1}}};
      const x=probe.cleanProgress(d);
      return x.extras.dorm.a===1 && JSON.stringify(x.extras.album?.framing)==='{"lake":3}' &&
        !probe.cleanProgress({...d,extras:{}}).extras.album?.framing
    }""")
    p.evaluate("probe.openPage('profile')")
    assert p.locator('.student-card header h3 span').inner_text() == '玉兰卡'
    assert p.locator('.yulan-branch').is_visible()
    assert p.locator('.student-card').get_attribute('aria-label') == '凌水之春的玉兰卡'
    capture('card')
    # Free roaming still offers the original challenge without story pages.
    p.evaluate("probe.openPage('day')")
    assert '认路册' not in p.locator('.frame-link').inner_text()
    activate('#page [data-act=framing-book]')
    assert p.locator('.frame-card').count() == 5
    assert not p.locator('.frame-booklet,.frame-margin').count()
    path, clue = ('cat', '团长') if phone else ('guard', '箱子')
    p.evaluate("path=>{probe.profile.extras.gate={path,stage:3};probe.openPage('day')}", path)
    assert p.locator('.frame-link').count() == 1
    assert '认路册' in p.locator('.frame-link').inner_text()
    activate('#page [data-act=framing-book]')
    assert p.locator('.frame-card').count() == 5
    assert clue in p.locator('.frame-booklet').inner_text()
    assert not p.locator('.frame-card .frame-margin').count()
    assert not p.locator('.frame-turns').count()
    capture('book')
    place = p.evaluate('probe.here()')
    for i, (key, target) in enumerate([('west',100), ('main',110), ('bochuan',120), ('lake',100), ('ling',130)]):
        w, h = sizes[i]
        p.set_viewport_size(dict(width=w, height=h))
        if i == 0:
            activate(f'.frame-card[data-val="{key}"]')
        else:
            activate('.frame-result [data-act="framing-begin"]')
        assert p.evaluate('probe.m?.assignment?.id') == key, errors
        assert p.evaluate('probe.here().slice(2)') == place[2:]
        frame(p)
        capture(key+'-initial')
        assert stars() == 0
        assert p.locator('#frameRating .ico:visible').count()==3
        for sel in ('.lc-shutter', '.lc-fire [data-act=framing-book]', '#lc-zoom', '.lc-format'):
            assert visible(sel), (device, w, h, sel)
        assert p.locator('.frame-tips').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        assert p.locator('#frameHint').evaluate("""e=>{const r=e.getBoundingClientRect(),z=e.closest('.lc-picks').getBoundingClientRect();
          return r.top>=z.top-1&&r.bottom<=z.bottom+1}"""), (w,h)
        if i == 0:
            picture(0)
            assert p.evaluate('!probe.profile.extras.album?.framing')
            activate('[data-act=album-back]')
            frame(p)
        zoom(target)
        adjust()
        frame(p)
        assert stars() == 3, (device, key, p.locator('#frameHint').inner_text(), p.evaluate('probe.offsets()'), errors)
        if not phone and i == 0:
            p.keyboard.press('Shift+ArrowRight')
            assert math.isclose(p.evaluate('probe.offsets()[0]'), .25, abs_tol=.2)
            p.keyboard.press('Shift+ArrowLeft')
            for _ in range(3):
                p.keyboard.press('ArrowDown')
            frame(p)
            assert stars() == 2
            for _ in range(3):
                p.keyboard.press('ArrowUp')
            frame(p)
            assert stars() == 3
        if phone:
            p.set_viewport_size(dict(width=h, height=w))
            p.locator('#rotatePhone').wait_for()
            assert p.evaluate("rotatePhone.contains(document.elementFromPoint(100,180))")
            p.set_viewport_size(dict(width=w, height=h))
            p.locator('#rotatePhone').wait_for(state='hidden')
            frame(p)
            assert stars() == 3 and visible('.lc-shutter'), (device,key,'restored')
        if i == 0:
            zoom(target+4)
            frame(p)
            assert stars() == 2
            assert p.locator('#lc-scale').inner_text() == '1.04×'
            assert p.locator('#frameHint').inner_text() == '缩小到 1.00×'
            zoom(target+14)
            frame(p)
            assert stars() == 1
            picture(1)
            assert p.evaluate('probe.profile.extras.album?.framing.west') == 1
            activate('[data-act=album-back]')
            zoom(target)
            frame(p)
        capture(key+'-ready')
        picture(3, shortcut=not phone and i==2)
        capture(key+'-review')
        assert p.evaluate('k=>probe.profile.extras.album?.framing[k]', key) == 3
        assert p.evaluate("probe.profile.owned.includes('framing')") == (i==4)
        if i == 0:
            activate('[data-act=album-back]')
            zoom(target+14)
            frame(p)
            picture(1)
            assert p.evaluate('probe.profile.extras.album?.framing.west') == 3
        print('PASS',device,w,h,key,'3 stars',flush=True)
    activate('.frame-result [data-act=framing-book]')
    assert p.locator('.frame-card .lit').count() == 15
    assert '凌水取景师' in p.locator('.frame-intro').inner_text()
    assert '又一个九月' in p.locator('.frame-booklet').inner_text()
    assert p.locator('.frame-card .frame-margin').count() == 5
    assert ('团长' if phone else '轮子') in p.locator('.frame-card[data-val=west]').inner_text()
    capture('book-finished')
    # The shortcut to the next shot must not make earlier pages unreadable.
    prev, nxt = '.frame-turns [aria-label="上一页"]', '.frame-turns [aria-label="下一页"]'
    assert p.locator(nxt).is_disabled()
    for phrase in ('封面', '地图', '爪印' if phone else '备用', '第一张', clue):
        activate(prev)
        assert phrase in p.locator('.frame-booklet p').inner_text()
    assert p.locator(prev).is_disabled()
    for _ in range(5):
        activate(nxt)
    assert p.locator(nxt).is_disabled() and '又一个九月' in p.locator('.frame-booklet p').inner_text()
    assert p.evaluate("""()=>{const {extras}=probe.cleanProgress(JSON.parse(probe.stored));
      return JSON.stringify(extras.album.framing)===JSON.stringify(probe.profile.extras.album?.framing)&&!probe.stored.includes('data:image/')
    }""")
    activate('.frame-footer [data-act=scenicBack]')
    final = p.evaluate('probe.here()')
    assert all(math.isclose(a, b, abs_tol=.01) for a,b in zip(place, final)), (place,final)
    assert p.evaluate('!probe.m&&!probe.current')
    if not args.webgl:
        # Build the saved profile again from localStorage, including the
        # earned title. The in-memory album cannot survive this reload.
        p.reload(timeout=120000)
        p.wait_for_function('window.ready||window.qaError||!fatal.hidden', timeout=180000)
        assert p.evaluate("probe.profile.owned.includes('framing')&&Object.keys(probe.profile.extras.album.framing).length===5")
        # A fresh mobile document enters the walk after fullscreenchange.
        # Opening the album on the title screen is intentionally ignored.
        p.evaluate("probe.start('凌水之春')")
        p.wait_for_function("!document.getElementById('hud').hidden")
        p.evaluate("probe.openPage('album')")
        assert p.locator('.lc-tiles button').count()==0
        activate('#page [data-act=framing-book]')
        assert p.locator('.frame-card .lit').count()==15
        assert p.locator('.frame-card .frame-margin').count()==5
        p.evaluate("probe.profile.extras.gate.stage=2;probe.openPage('framing')")
        assert not p.locator('.frame-booklet,.frame-margin').count()
        assert p.locator('.frame-card .lit').count()==15
        p.evaluate("probe.profile.extras.gate.stage=3;probe.openPage('framing')")
        assert p.locator('.frame-card .frame-margin').count()==5
    assert not errors, errors
    p.close()
    print('PASS', device, 'zero stars, replay, best scores, title, save, no embedded JPEG, return to start',flush=True)


def run():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--webgl', action='store_true')
    ap.add_argument('--engine', choices=['chromium','webkit','firefox'], default='chromium')
    ap.add_argument('--captures', type=Path)
    args = ap.parse_args()
    if args.captures:
        args.captures.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        path = private_build(tmp, args.webgl)
        body = path.read_text(encoding='utf-8').replace('window.probe={', '''window.probe={
          walker,cleanProgress,here:()=>[walker.x,walker.z,season,period,sunSlot],
          offsets:()=>[(mode.yaw-walker.yaw)/deg,(mode.pitch-walker.pitch)/deg,mode.zoom],
          ''',1)
        path.write_text(body, encoding='utf-8')
        host, url = view.local_preview(path)
        engine = getattr(pw,args.engine)
        browser = (view.launch(pw, 'soft' if args.webgl else 'cpu') if args.engine=='chromium'
                   else engine.launch(headless=True,executable_path=engine.executable_path))
        try:
            print('Browser',args.engine,browser.version,flush=True)
            # Firefox doesn't support Playwright's is_mobile emulation.
            for phone in ((False,) if args.engine=='firefox' else (True,False)):
                challenge(browser, url, phone, args)
        finally:
            browser.close()
            host.shutdown()
            host.server_close()


if __name__=='__main__':
    run()
