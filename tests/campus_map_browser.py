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
    assert js("scenicWalk.viewpoint()?.id==='lake' && !arrivalStart")
    if touch:
        press('#minimap')
    else:
        page.keyboard.press('m')
    initial = overview()
    # Frame the campus itself, rather than fitting the painted background's
    # extra margins. The tighter view must still clear the tools and card.
    fill = js("""(()=>{
      const c=dom('plan'),{left,right,top,bottom}=mapState.frame,a=bounds(world.bound);
      const beside=Math.min((right-left)/a.w,bottom/a.d);
      const below=Math.min(c.clientWidth/a.w,(bottom-top)/a.d);
      return mapState.scale/Math.max(beside,below)
    })()""")
    assert .92 < fill <= 1, fill
    assert page.locator('#placeList [data-val=lake] small').inner_text() == '红桥机位'
    assert page.locator('#selection small').first.inner_text().startswith('距打卡点 ')
    assert js("""(()=>{
      const c=dom('plan'),m=mapState,p=outsidePose();
      const title=m.last.find(t=>t.length===5&&t[4]==='lake');
      const x=c.clientWidth/2+(p.x-m.x)*m.scale,z=c.clientHeight/2+(p.z-m.z)*m.scale;
      return m.chosen==='lake' && !!title &&
        (x+10<title[0]||x-10>title[2]||z+10<title[1]||z-10>title[3])
    })()""")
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
        # With constant finger spacing the map must track the moving centre
        # exactly. Ignore subpixel rounding in the emulated device.
        finger.drag([[(x-32+d, y+d/2), (x+32+d, y+d/2)] for d in (0, 8, 16, 24, 32)])
        cx, cz, end_scale = js('[mapState.x,mapState.z,mapState.scale]')
        assert abs(end_scale/initial[-1]-1) < .02
        assert abs((initial[0]-cx)*end_scale-32) < 2 and abs((initial[1]-cz)*end_scale-16) < 2
        assert js("mapState.chosen==='lake'")
        action('wholeMap')
        overview(initial)
        finger.drag([[(x-d, y), (x+d, y)] for d in (42, 37, 30, 24)])
        assert 0 < scale() < initial[-1]
        finger.drag([[(x-d, y), (x+d, y)] for d in (22, 30, 43, 59)])
        assert scale() > initial[-1]
        before = js('mapState.x')
        finger.drag([[(x+d, y)] for d in (0, 9, 22, 40)])
        assert abs(js('mapState.x') - before) > 1
    else:
        # The red lake caption is painted over nearby dorm and garden
        # markers. A click on its lettering belongs to the visible name.
        tx, ty, mx, my = js("""(()=>{
          const r=dom('plan').getBoundingClientRect(),hits=mapState.last;
          const [l,t,h,b]=hits.find(v=>v.length===5&&v[4]==='lake');
          const main=hits.find(v=>v.length===7&&v[4]==='main');
          return [r.left+(l+h)/2-7,r.top+(t+b)/2+2,r.left+main[5],r.top+main[6]]
        })()""")
        page.mouse.click(tx, ty)
        overview(initial)
        assert js("mapState.chosen==='lake'")
        for button in ('middle', 'right'):
            page.mouse.click(mx, my, button=button)
            assert js("mapState.chosen==='lake'"), button
            page.mouse.down(button=button)
            page.mouse.move(mx+44, my+8, steps=4)
            page.mouse.up(button=button)
            overview(initial)
        page.mouse.move(mx, my)
        page.mouse.down()
        page.mouse.move(mx+44, my+8, steps=4)
        page.mouse.up()
        cx, cz, end_scale = js('[mapState.x,mapState.z,mapState.scale]')
        assert abs((initial[0]-cx)*end_scale-44)<1 and abs((initial[1]-cz)*end_scale-8)<1
        assert js("mapState.chosen==='lake'")
        action('wholeMap')
        page.mouse.click(mx, my)
        assert js("mapState.chosen==='main'")
        for selector in ('#placeTabs [data-val=学习]', '#placeList [data-val=bo]'):
            page.locator(selector).focus()
            page.keyboard.press('Enter')
            assert page.locator(selector).evaluate("e=>e===document.activeElement && e.matches('.chosen')")
        action('wholeMap')
        overview(initial)
        # A horizontal trackpad gesture must leave campus auto-fit intact.
        # Let the browser handle its own zoom shortcuts. Firefox can
        # report wheel steps in lines instead of pixels.
        def wheel(selector='#plan', **values):
            return page.locator(selector).evaluate("""(el,opts)=>{
              const rect=el.getBoundingClientRect();
              return el.dispatchEvent(new WheelEvent('wheel',{
                bubbles:true,cancelable:true,clientX:rect.left+146,clientY:rect.top+124,...opts
              }))
            }""", values)

        assert wheel(deltaX=120)
        assert wheel(deltaX=110,deltaY=9)
        assert wheel(deltaY=100,ctrlKey=True)
        assert wheel(deltaY=100,metaKey=True)
        assert wheel('#tabs .is-active', deltaY=100)  # desktop column
        overview(initial)
        assert not wheel(deltaMode=1,deltaY=-3)
        stepped=scale()
        assert stepped>initial[-1]
        action('wholeMap')
        assert not wheel(deltaY=-100)
        assert abs(stepped-scale())<1e-8
        action('wholeMap')
        page.mouse.move(x, y)
        page.mouse.wheel(0, 180)
        page.wait_for_function("n=>sessionEval('mapState.scale')<n", arg=initial[-1])
        page.mouse.wheel(0, -190)
        page.wait_for_function("n=>sessionEval('mapState.scale')>n", arg=initial[-1])
        # Browsing with Tab does not select a stop. A resize must keep
        # the keyboard cursor visible even far from the selected row.
        rows = page.locator('#placeList .point')
        rows.nth(42).press('Tab')
        original = page.viewport_size
        page.set_viewport_size(dict(width=1024,height=576))
        page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
        assert rows.nth(43).evaluate("""el=>{
          const b=el.getBoundingClientRect();
          return el===document.activeElement && !el.matches('.chosen') &&
            el.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2))
        }""")
        # A small desktop window uses touch-style horizontal navigation.
        # Reach both rows with a standard mouse without changing map scale.
        page.set_viewport_size(dict(width=1068, height=467))
        page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
        before = scale()
        for strip, current in (('#tabs', '.is-active'), ('#placeTabs', '.chosen')):
            row = page.locator(strip)
            assert row.evaluate("r=>{r.scrollLeft=0;return r.scrollWidth>r.clientWidth}")
            button = strip + ' ' + current
            for modifier in ('ctrlKey', 'metaKey', 'altKey', 'shiftKey'):
                assert wheel(button, deltaY=140, **{modifier: True})
            assert wheel(button, deltaX=90, deltaY=7)
            assert row.evaluate('r=>r.scrollLeft===0')
            row.hover(position=dict(x=95, y=15))
            page.mouse.wheel(0, 140)
            page.wait_for_function('s=>document.querySelector(s).scrollLeft>0', arg=strip)
            position = row.evaluate('r=>r.scrollLeft')
            assert not wheel(button, deltaMode=1, deltaY=-3)
            assert row.evaluate('r=>r.scrollLeft') < position
        assert scale() == before
        page.set_viewport_size(original)
    press('#book>.cross')
    if touch:
        press('#quickMenu')
        press('#actionbar [data-act=map]')
    else:
        entry = page.locator('#utilities [data-act=handbook]')
        assert entry.get_attribute('aria-label') == '手册'
        assert entry.get_attribute('aria-keyshortcuts') == 'J'
        press('#utilities [data-act=handbook]')
        assert js("panelKey==='scenery'")
        page.keyboard.press('j')
        assert js("!panelKey")
        page.keyboard.press('j')
        assert js("panelKey==='scenery'")
        press('#tabs [data-val=map]')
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
        assert page.locator('#placeList .chosen').evaluate("""el=>{
          const row=el.getBoundingClientRect(),list=el.parentElement.getBoundingClientRect();
          return row.top>=list.top-1&&row.bottom<=list.bottom+1
        }""")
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
    for keyword in ('1949', '咖啡厅', '大工商店'):
        page.fill('#placeQuery', keyword)
        assert js("mapFiltered().map(s=>s.id)") == ['cafe']
        assert '1949咖啡厅' in page.locator('#placeList .chosen').inner_text()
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
    # The lake's map shortcut retains this summer night, unlike an album
    # card that explicitly recreates a snowy cover. The ordinary check-in
    # point and its navigation target remain independent of the camera.
    light = '[season,period,campusWeather.clock,campusWeather.weather,campusWeather.timeText()]'
    pose = '[walker.x,walker.z,walker.yaw,walker.pitch,walker.third]'
    source, sky = js(pose), js(light)
    press('#minimap')
    page.fill('#placeQuery', '红桥机位')
    assert js("mapFiltered().map(s=>s.id)") == ['lake']
    assert page.locator('#selection [data-act=teleport][data-val=lake]').is_visible()
    assert page.locator('#selection [data-act=navigate][data-val=lake]').is_visible()
    press('#selection [data-act=lakeView]')
    assert js("!panelKey && scenicWalk.viewpoint()?.id==='lake' && !!scenicWalk.link()")
    assert js(light) == sky
    # Changing the lens leaves the player standing at the same place.
    js("fovBase+=2.5;tickTest()")
    assert js("!scenicWalk.active")
    press('#minimap')
    assert page.locator('#placeList [data-val=lake] small').inner_text() == '红桥机位'
    assert js("mapState.chosen==='lake' && dom('selection').scrollWidth<=dom('selection').clientWidth+1")
    press('#selection [data-act=scenicBack]')
    assert js("!panelKey && !scenicWalk.link()") and js(light)==sky
    assert all(abs(a-b)<.0001 for a,b in zip(source, js(pose))), (source,js(pose))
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
