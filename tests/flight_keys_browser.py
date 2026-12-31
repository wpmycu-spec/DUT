"""Keyboard takeoff, landing and sprint in an isolated Chromium session.

Run python -B tests/flight_keys_browser.py. The private build keeps campus
collision, the movement integrator and the actual document event handlers.
Touch controls are exercised separately by phone_touch.py.
"""
from pathlib import Path
from tempfile import TemporaryDirectory

from session_browser import private_build, sync_playwright, view


def exercise(page, errors):
    keys = page.keyboard

    def js(script):
        return page.evaluate('s=>sessionEval(s)', script)

    def check(condition):
        assert not errors, errors
        assert js("dom('fatal').hidden && (" + condition + ")"), (
            condition, js("[panelKey,walker.x,walker.z,walker.y-walker.floor,"
                          "walker.grounded,walker.fly,walker.bike,dom('travel').textContent]"))

    def plaza():
        js("dispatch('teleport','main');tickTest()")
        check("!indoor && !panelKey && walker.grounded && canTakeOff(walker)")

    def sprint_note(visible):
        texts = page.locator('#travel:visible, #tutorial:visible, #messages:visible').all_inner_texts()
        assert sum(t.count('按住 Shift 冲刺') for t in texts) == int(visible), texts
        if visible:
            assert sum(t.count('按住 Shift') for t in texts) == 1, texts

    def speed():
        # Measure displacement after acceleration settles. Neither the HUD
        # label nor a particular representation of the Shift state is assumed.
        return js("""(()=>{
            tickTest(8,50);
            const {x,z}=walker;
            tickTest(4,50);
            return Math.hypot(walker.x-x,walker.z-z)/.2
        })()""")

    def takeoff():
        keys.press('KeyF')
        sprint_note(True)
        js('tickTest(22,50)')
        check("walker.fly && !walker.grounded && Math.abs(walker.y-walker.floor-2.5)<.02")
        # The southeast diagonal is a level 100 m lane. Facing the hall
        # instead would hit the front steps partway through a boost test.
        js('walker.yaw=2.6')

    def land():
        keys.press('KeyF')
        sprint_note(False)
        js('tickTest(2,50)')
        check("!walker.fly && walker.grounded && Math.abs(walker.y-walker.floor)<.01 && "
              "passable(walker.x,walker.z,.28,walker.floor) && dom('travel').hidden && "
              "!dom('travel').textContent")

    page.wait_for_function("window.gameStarted || !document.getElementById('fatal').hidden",
                           timeout=240000)
    check('window.gameStarted')
    js("""Object.assign(profile,{name:'广场试飞',arrived:true,enrolled:true,audio:false,
          still:true,quality:0,autoQuality:false});applyQuality();paintEntry()""")
    page.locator('#fastStart').click()
    check("activeScene==='walk' && !creator")
    plaza()
    flights = js('profile.flights')
    keys.down('KeyF')
    keys.down('KeyF')  # auto-repeat must not land immediately
    keys.up('KeyF')
    sprint_note(True)
    check("profile.tipRead.includes('fly') && !dom('tutorial').hidden")
    heights = js("""[4,4,4,10,10].map(n=>{
        tickTest(n,50);
        return walker.y-walker.floor
    })""")
    assert 0 < heights[0] < heights[1] < heights[2] < 2.5, heights
    assert all(abs(h-2.5) < .02 for h in heights[-2:]), heights
    check("walker.fly && !walker.grounded && !dom('travel').hidden && "
          "dom('travel').textContent.includes('2.5')")
    assert js('profile.flights') == flights + 1
    js('tickTest(26,50)')
    sprint_note(False)
    land()
    # Old saves have already consumed the guide. A quick second flight
    # must still get a new cue, even with the beginner tutorials disabled.
    check("cleanProgress(profile).extras && cleanProgress(profile).tipRead.includes('fly')")
    takeoff()
    check("dom('tutorial').hidden")
    land()
    js('profile.showTips=false')
    takeoff()
    check("dom('tutorial').hidden")
    land()
    print('PASS one short sprint cue per successful F, including repeat visits', flush=True)

    # This walkable lobby is part of the outdoor map. A check of the room
    # name alone would let the player fly through the main building's roof.
    js("placeWalker(-1.86,15.19);updateHUD(true)")
    check("!indoor && walker.grounded && Number.isFinite(outdoorCeiling(walker.x,walker.z))")
    keys.press('KeyF')
    js('tickTest(22,50)')
    sprint_note(False)
    check("walker.grounded && !walker.fly && Math.abs(walker.y-walker.floor)<.01")
    assert js('profile.flights') == flights + 3
    print('PASS one-key smooth takeoff, 2.5 m hover, landing and roof protection', flush=True)

    plaza()
    takeoff()
    keys.down('KeyW')
    cruise = speed()
    assert abs(cruise-27) < .2, cruise

    def flight_speed(fast):
        actual = speed()
        check('walker.fly')
        assert abs(actual-(62 if fast else 27)) < .25, (actual, cruise)

    # Keep each pass short enough to stay on open ground above the plaza.
    for left, right in [('ShiftLeft', 'ShiftRight'), ('ShiftRight', 'ShiftLeft')]:
        keys.up('KeyW')
        land()
        plaza()
        takeoff()
        keys.down('KeyW')
        keys.down(left)
        keys.down(left)
        flight_speed(True)
        keys.up(left)
        flight_speed(False)
        keys.down(left)
        keys.down(right)
        keys.up(left)
        flight_speed(True)
        keys.up(right)
        flight_speed(False)
    keys.up('KeyW')
    land()
    print('PASS left and right Shift, release, repeat and overlapping holds', flush=True)

    plaza()
    takeoff()
    keys.down('Space')
    js('tickTest(60,50)')
    keys.up('Space')
    keys.down('KeyW')
    normal = speed()
    keys.down('ShiftLeft')
    fast = speed()
    keys.up('ShiftLeft')
    keys.up('KeyW')
    assert abs(normal-31)<.2 and abs(fast-72)<.2, (normal, fast)
    land()
    print('PASS measured low flight 27/62 m/s, high flight 31/72 m/s', flush=True)

    plaza()
    js('profile.flightSpeed=1.75')
    keys.press('KeyF')
    js('tickTest(20,50)')
    altitude = js('walker.y')
    keys.down('ShiftRight')
    keys.down('KeyW')
    js('tickTest(6,158)')
    keys.up('KeyW')
    keys.up('ShiftRight')
    check("walker.fly && walker.z>19 && walker.z<20.5 && !Number.isFinite(outdoorCeiling(walker.x,walker.z))")
    assert abs(js('walker.y')-altitude) < .02
    land()
    js('profile.flightSpeed=1')
    print('PASS 1.75x low boost at 158 ms per frame stops outside the real hall', flush=True)

    for interrupt in ('blur', 'map'):
        plaza()
        takeoff()
        keys.down('KeyW')
        keys.down('ShiftRight')
        flight_speed(True)
        if interrupt == 'blur':
            page.evaluate("window.dispatchEvent(new Event('blur'))")
        else:
            keys.press('KeyM')
            check("panelKey==='map' && walker.fly")
            keys.press('Escape')
            check("!panelKey && walker.fly")
        # A lost keyup must not leave either forward motion or boost active.
        assert speed() < .05, interrupt
        keys.up('KeyW')
        keys.down('KeyW')
        flight_speed(False)
        keys.up('ShiftRight')
        keys.up('KeyW')
        land()
    print('PASS window blur and map opening clear held flight controls', flush=True)

    # Ctrl+W is reserved by desktop browsers. The same remappable key
    # that descends in flight can be held with W on foot, even mid-sprint.
    js("dispatch('teleport','track');tickTest();walker.yaw=0")
    keys.down('KeyC')
    keys.down('KeyW')
    keys.down('ShiftLeft')
    assert abs(speed()-1.48) < .08
    check("walkerAction()==='crouch' && localAvatar().action==='crouch'")
    keys.up('KeyC')
    assert abs(speed()-9.4) < .08
    check("walkerAction()==='run'")
    keys.up('ShiftLeft')
    keys.up('KeyW')
    js("profile.bindings={C:'Z'}")
    keys.down('KeyC')
    check("walkerAction()!=='crouch'")
    keys.up('KeyC')
    keys.down('KeyZ')
    check("walkerAction()==='crouch'")
    keys.up('KeyZ')
    js("profile.bindings={}")
    print('PASS crouched movement, sprint recovery and custom crouch key', flush=True)

    for bike, normal, fast in [(False, 5.6, 9.4), (True, 10.8, 15.8)]:
        # The main forecourt slopes down to the monument. Measure the flat
        # ground speed on the western straight of the central track instead.
        js("dispatch('teleport','track');tickTest();walker.yaw=0")
        check('!indoor && !panelKey && walker.grounded')
        if bike:
            keys.press('KeyB')
            check('walker.bike')
        keys.down('KeyW')

        def ground_speed(expected, start=False):
            # Settle the wheels after acceleration only. Keep the whole
            # ride on the level, unobstructed straight.
            if bike and start:
                js('tickTest(10,50)')
            actual = speed()
            assert abs(actual - expected) < .08, (bike, actual, expected)
            if not bike:
                check("walkerAction()==='" + ('run' if expected == fast else 'walk') + "'")

        keys.press('ShiftLeft')
        ground_speed(normal, True)
        keys.down('ShiftRight')
        keys.down('ShiftRight')
        ground_speed(fast, True)
        keys.down('ShiftLeft')
        keys.up('ShiftRight')
        ground_speed(fast)
        keys.up('ShiftLeft')
        js('tickTest(1,32)')
        check(f'walker.speed<={normal + .01}&&!sprintLock')
        ground_speed(normal)
        keys.up('KeyW')
        print('PASS', 'bike' if bike else 'on foot', normal, fast, 'm/s, repeat and overlapping holds', flush=True)

    plaza()
    keys.down('ShiftLeft')
    keys.press('KeyB')
    check('walker.bike')
    takeoff()
    keys.down('KeyW')
    flight_speed(True)
    keys.up('KeyW')
    land()
    keys.down('KeyW')
    assert abs(speed()-9.4)<.08
    keys.up('ShiftLeft')
    assert abs(speed()-5.6)<.08
    keys.down('ShiftRight')
    page.evaluate("window.dispatchEvent(new Event('blur'))")
    keys.down('ShiftRight')  # Ignore late autorepeat after losing focus.
    keys.up('KeyW')
    keys.down('KeyW')
    assert abs(speed()-5.6)<.08
    keys.up('ShiftRight')
    keys.up('KeyW')
    print('PASS held across mounting, takeoff and landing, release, focus loss', flush=True)


def main():
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        html = Path(tmp) / 'flight.html'
        private_build(html, False)
        browser = view.launch(pw, 'cpu')
        server, url = view.local_preview(html)
        try:
            page = browser.new_page(viewport={'width': 1152, 'height': 648})
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(m.text[:500]) if m.type == 'error' else None)
            page.route('**/*', lambda r: r.continue_()
                       if r.request.url.startswith((url, 'data:', 'blob:')) else r.abort())
            page.goto(url, timeout=150000)
            exercise(page, errors)
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == '__main__':
    main()
