"""Full-campus framing, search, route and touch controls in isolated Chromium.

Run python -B tests/campus_map_browser.py [--output PATH]. The private test
build skips the 3D renderer but paints the real map, atlas and player marker.
"""
import argparse
from pathlib import Path
from tempfile import TemporaryDirectory

from phone_touch import Touch
from session_browser import private_build, sync_playwright, view


def exercise(page, touch, output):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda m: errors.append(m.text[:240]) if m.type == 'error' else None)
    page.wait_for_function('window.gameStarted || !fatal.hidden', timeout=240000)

    def js(code):
        return page.evaluate('code=>sessionEval(code)', code)

    def press(selector):
        target = page.locator(selector).first
        if touch:
            target.tap(timeout=12000)
        else:
            target.click(timeout=12000)
        assert not errors, errors

    def action(name):
        press(f'#page [data-act="{name}"]')

    def scale():
        return js('mapState.scale')

    def overview(reference=None):
        # Check the real campus outline and all stops, independent of zoom math.
        result = js("""(()=>{
          const c=dom('plan'),m=mapState,card=dom('selection'),bar=document.querySelector('.zoomers');
          const clipped=[...world.bound,...STOPS.map(p=>[p.x,p.z])].some(([x,z])=>{
            const a=c.clientWidth/2+(x-m.x)*m.scale,b=c.clientHeight/2+(z-m.z)*m.scale;
            return !(a>=0&&a<=c.clientWidth&&b>=0&&b<card.offsetTop) ||
              (a>=bar.offsetLeft&&b>=bar.offsetTop&&b<=bar.offsetTop+bar.offsetHeight);
          });
          const labels=m.last.filter(hit=>hit.length===5);
          const covered=labels.some(t=>t[3]>card.offsetTop || labels.some(q=>q!==t &&
            t[0]<q[2]&&t[2]>q[0]&&t[1]<q[3]&&t[3]>q[1]) || t[4]!==m.chosen &&
            m.last.some(q=>q.length===7&&t[0]<q[5]&&t[2]>q[5]&&t[1]<q[6]&&t[3]>q[6]));
          return [panelKey,m.fit,m.group,m.query,dom('placeQuery').value,clipped,covered,
            STOPS.every(s=>m.last.some(hit=>hit[4]===s.id)),m.x,m.z,m.scale]
        })()""")
        assert result[:8] == ['map', 'campus', '全部', '', '', False, False, True], result
        assert 0 < result[-1] < .65
        if reference is not None:
            assert result[-3:] == reference, (result, reference)
        return result[-3:]

    def shot():
        if output:
            page.locator('#messages .notice').first.wait_for(state='hidden', timeout=12000)
            w = page.viewport_size['width']
            page.screenshot(path=output / f'campus-{w}.png', animations='disabled')

    assert js('window.gameStarted && dom("fatal").hidden'), errors
    js('Object.assign(profile,{audio:false,still:true,quality:0,autoQuality:false});applyQuality();paintEntry()')
    press('#fastStart')
    page.fill('#nick', '地图漫游')
    press('#atelier [data-act=saveLook]')
    js('tickTest();updateHUD(true)')
    press('#arrivalChoice [data-act=roam]')
    if touch:
        press('#minimap')
    else:
        page.keyboard.press('m')
    initial = overview()
    shot()
    action('zoomOut')
    assert 0 < scale() < initial[-1]
    action('zoomIn')
    assert abs(scale() - initial[-1]) < 1e-8
    action('centerMap')
    assert js("mapState.fit==='here' && mapState.scale>=.68 && Math.abs(mapState.x-outsidePose().x)<.01")
    action('wholeMap')
    overview(initial)
    box = page.locator('#plan').bounding_box()
    x, y = box['x'] + box['width'] * .46, box['y'] + 72
    if touch:
        finger = Touch(page, None, False)
        finger.drag([[(x-d, y), (x+d, y)] for d in (42, 37, 30, 24)])
        assert 0 < scale() < initial[-1]
        finger.drag([[(x-d, y), (x+d, y)] for d in (22, 30, 43, 59)])
        assert scale() > initial[-1]
        before = js('mapState.x')
        finger.drag([[(x+d, y)] for d in (0, 9, 22, 40)])
        assert abs(js('mapState.x') - before) > 1
    else:
        page.mouse.move(x, y)
        page.mouse.wheel(0, 180)
        page.wait_for_function("n=>sessionEval('mapState.scale')<n", arg=initial[-1])
        page.mouse.wheel(0, -190)
        page.wait_for_function("n=>sessionEval('mapState.scale')>n", arg=initial[-1])
    press('#book>.cross')
    if touch:
        press('#quickMenu')
        press('#actionbar [data-act=map]')
    else:
        page.keyboard.press('j')
    overview(initial)
    press('#placeTabs [data-val="学习"]')
    page.fill('#placeQuery', '伯川')
    press('#placeList [data-val=bo]')
    assert js("mapState.fit==='point' && mapState.scale>=1.4")
    action('wholeMap')
    overview(initial)
    page.fill('#placeQuery', '没有这个地名')
    assert not page.locator('#selection').is_visible()
    action('wholeMap')
    overview(initial)
    if touch:
        page.set_viewport_size(dict(width=568, height=320))
        page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
        small = overview()
        shot()
        action('zoomOut')
        assert 0 < scale() < small[-1]
        action('wholeMap')
        overview(small)
        action('placeInfo')
        overview()
        action('wholeMap')
        overview(small)
    else:
        press('#tabs [data-val=trails]')
        press('#page [data-act=locate][data-val=south]')
        assert js("mapState.fit==='point'&&mapState.chosen==='south'")
        press('#tabs [data-val=map]')
        overview(initial)
        press('#placeList [data-val=bo]')
        action('navigate')
        page.wait_for_function("sessionEval('route && !route.pending')", timeout=45000)
        js('tickTest();updateHUD(true)')
        press('#objective')
        assert js("mapState.fit==='route'&&mapState.chosen==='bo'")
        action('wholeMap')
        routed = overview()
        press('#book>.cross')
        press('#minimap')
        overview(routed)
        assert js("route.target.id==='bo'")
        action('clearRoute')
        assert js('!route')
        action('wholeMap')
        overview(initial)
    page.fill('#placeQuery', '音乐喷泉')
    assert js("mapFiltered().map(s=>s.id)") == ['fountain', 'qingyun']
    assert page.locator('#placeList .chosen').get_attribute('data-val') == 'fountain'
    page.fill('#placeQuery', '青云路')
    press('#placeList [data-val=qingyun]')
    before = js('[season, period, campusWeather.clock]')
    press('#selection [data-act=teleport]')
    assert js('[season, period, campusWeather.clock]') == before
    assert js("!panelKey&&locateName(walker.x,walker.z)==='青云路喷泉'")
    press('#minimap')
    page.fill('#placeQuery', '水舞')
    press('#placeList [data-val=qingyun]')
    press('#selection [data-act=gardenShow]')
    assert js("!panelKey&&season===1&&period===3&&night===1&&campusWeather.clock==='fixed'")
    assert js("locateName(walker.x,walker.z)==='青云路喷泉'&&profile.visits.includes('qingyun')")
    assert js("!walker.third&&passable(walker.x,walker.z,.55)")
    assert js("dist2(walker.x+8.8*sin(walker.yaw),walker.z-8.8*cos(walker.yaw),qingyunPool.x,qingyunPool.z)<.01")
    assert not errors and js("dom('fatal').hidden"), errors
    print('PASS', 'touch' if touch else 'desktop', 'campus fit, gestures, reset and reopen', flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path)
    output = parser.parse_args().output
    if output:
        output.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        path = Path(tmp) / 'map.html'
        private_build(path, False)
        url = 'https://test.invalid/campus'
        browser = view.launch(pw, 'cpu')
        try:
            for touch, width, height in ((False, 1280, 800), (True, 740, 360)):
                page = browser.new_page(viewport=dict(width=width, height=height),
                                        has_touch=touch, is_mobile=touch, reduced_motion='reduce')
                try:
                    page.route('**/*', lambda r: r.fulfill(path=path, content_type='text/html;charset=utf-8')
                               if r.request.url == url else r.continue_()
                               if r.request.url.startswith(('blob:', 'data:')) else r.abort())
                    page.goto(url, timeout=150000)
                    exercise(page, touch, output)
                finally:
                    page.close()
        finally:
            browser.close()


if __name__ == '__main__':
    main()
