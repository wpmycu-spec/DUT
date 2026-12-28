"""Regression tests for the mobile HUD, pointer capture and onscreen keyboard.

Run python -B tests/touch_update.py. Uses the phone_touch isolated build, a
simulated online count, synthetic safe areas and real Chromium touch events.
"""
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

from phone_touch import Touch, make_html


def gestures(t):
    def middle(selector):
        x, y, w, h = t.box(selector)
        return (x + w/2, y + h/2)

    # No delay between a fast camera swipe and the next HUD tap. Blink
    # used to consume the tap as a request to stop inertial scrolling.
    for start in [(174,405),middle('#joystick')]:
        for step in (45,-45,62):
            x,y=start
            t.event('touchStart',[(x,y)])
            for a in (.26,.55,1):
                t.event('touchMove',[(x+step*a,y-24*a)])
            t.event('touchEnd',[])
            t.act('page','profile','#utilities')
            assert t.js("panelKey==='profile'&&!dragging&&stick.pointer===null")
            t.act('close',root='#panel')
            t.tick()
    print('PASS six immediate profile taps after fast canvas and joystick swipes')

    # Toolbar updates between pointerdown and pointerup must keep focus,
    # the same button element and the user's pending action.
    t.run("""window.changes=0;
        window.listener=new MutationObserver(rows=>window.changes+=rows.length);
        for(const id of ['actionbar','touchExtra','utilityActions'])
            listener.observe(dom(id),{childList:true})""")
    t.event('touchStart', [middle('#touchExtra [data-act=sprint]')])
    t.run('for(let i=0;i<24;i++){window.total++;updateHUD(true)}')
    assert t.js("changes===0 && dom('utilityActions').querySelector('span').textContent==='152'")
    t.run('listener.disconnect()')
    t.event('touchEnd', [])
    t.wait('sprintLock')
    t.act('sprint')

    # A returning swipe is still a pan. An additional camera finger should
    # neither select a player nor cause an abrupt jump when taking over.
    t.run('window.picks=0;pickStudent=()=>window.picks++')
    x, y = middle('#joystick')
    pad, a, b = (x, y-30), (150, 420), (220, 420)
    t.event('touchStart', [(x, y), a])
    t.event('touchMove', [pad, b])
    t.wait('stick.y<-.4 && !!dragging')
    t.event('touchMove', [pad, a])
    t.event('touchEnd', [])
    assert t.js('!picks && !dragging && !stick.y && !stick.x')

    t.event('touchStart', [(x, y), a])
    t.event('touchMove', [pad, b])
    t.tick()
    yaw = t.js('walker.yaw')
    t.event('touchStart', [pad, b, (280, 460)])
    t.event('touchMove', [pad, b, (250, 460)])
    t.tick()
    t.cdp.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[dict(x=b[0], y=b[1], id=2)]))
    assert t.js('!!dragging && stick.y<-.4') and t.js('walker.yaw') == yaw
    t.cdp.send('Input.dispatchTouchEvent', dict(type='touchMove', touchPoints=[dict(x=280, y=460, id=3)]))
    t.event('touchEnd', [])
    assert .01 < t.js('walker.yaw') - yaw < .2
    assert t.js('!picks && !dragging && !stick.y && !stick.x')
    t.page.touchscreen.tap(*a)
    assert t.js('picks===1')

    t.act('bike', root='#actionbar')
    x, y = middle('#touchExtra [data-act=hold]')
    t.event('touchStart', [(x-6, y), (x+6, y)])
    t.event('touchEnd', [(x-6, y)])
    assert t.js("held('Space')")
    t.event('touchEnd', [])
    assert not t.js("held('Space')")
    t.event('touchStart', [middle('#joystick'), a, (x, y)])
    t.event('touchCancel', [])
    assert t.js("!held('Space') && !dragging && stick.pointer===null")
    t.act('bike', root='#actionbar')
    print('PASS stable controls, camera handoff, tap intent, braking and pointer cancellation')


def layouts(t):
    page = t.page
    for w, h, insets in [(320, 568, [0]*4), (390, 844, [47, 0, 34, 0]),
                         (520, 320, [0]*4), (740, 360, [0, 44, 21, 44])]:
        page.set_viewport_size(dict(width=w, height=h))
        page.evaluate("""edges=>['top','right','bottom','left'].forEach((name,i)=>
                document.documentElement.style.setProperty('--test-'+name,edges[i]+'px'))""", insets)
        t.run("""clearRoute();dom('messages').replaceChildren();profile.statsView=true;updateHUD(true);
              guideBrief('welcome',true);showLandmark('大连理工大学','凌水校区 · 西南门');
              receiveMessage({id:'test',name:'同学',text:'去凌水湖拍雪景吗？'})""")
        assert page.evaluate("""()=>{
            const a=landmark.querySelector('strong').getBoundingClientRect(),b=chatDock.getBoundingClientRect();
            return a.width && b.width && (a.right<=b.left || a.bottom<=b.top || a.top>=b.bottom);
        }"""), w
        t.run("""dom('tutorial').hidden=dom('landmark').hidden=true;
              startRoute(stop('bo'));routeUpdate();startFieldTest();tickTest(1,60)""")
        for stage in ('timer', 'report'):
            if stage == 'report':
                t.run('fieldRun.durations=[10,10,10];fieldRun.elapsed=3000;finishFieldTest()')
            assert page.locator('#paceReport').is_visible()
            t.snap(f'{w}-{stage}', '#hud')
        t.run("dom('paceReport').hidden=true;openChat()")
        assert page.locator('#weather').is_visible()
        keyboard_top = round(h*.54)
        page.evaluate("""height=>{
           Object.defineProperty(visualViewport,'height',{configurable:true,value:height});
           visualViewport.dispatchEvent(new Event('resize'))
        }""", keyboard_top)
        for selector in ('#chatBox .cross', '#say', '#chatForm button', '#chatNote'):
            x, y, dx, dy = t.box(selector)
            assert dx > 0 and dy > 0 and insets[3]-1 <= x and x+dx <= w-insets[1]+1, (w, selector)
            assert insets[0]-1 <= y and y+dy <= keyboard_top-insets[2]+1, (w, selector)
            assert page.locator(selector).evaluate("""el=>{
                const r=el.getBoundingClientRect();
                return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
            }"""), (w, selector)
        page.evaluate("""()=>{delete visualViewport.height;visualViewport.dispatchEvent(new Event('resize'))}""")
        assert page.locator('#weather').is_visible()
        t.run('hideChat()')
        t.snap(f'{w}-keyboard-dismissed', '#hud')
    assert not t.failed, t.failed
    print('PASS welcome, field timer, route, chat, keyboard and safe insets on four screens')


def main():
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        html = make_html(Path(tmp)/'mobile.html', [0]*4)
        browser = pw.chromium.launch(headless=True, executable_path=shutil.which('chromium'),
                                     args=['--disable-gpu', '--disable-webgl', '--disable-background-networking'])
        try:
            page = browser.new_page(viewport=dict(width=390, height=844), is_mobile=True,
                                    has_touch=True, reduced_motion='reduce')
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            url = 'https://test.invalid/touch'
            page.route('**/*', lambda route: route.fulfill(body=html, content_type='text/html;charset=utf-8')
                       if route.request.url == url else route.continue_()
                       if route.request.url.startswith(('blob:', 'data:')) else route.abort())
            page.goto(url, timeout=240000)
            t = Touch(page, None, False)
            t.wait('window.gameStarted||!dom("fatal").hidden', 240000)
            t.run('Object.assign(profile,{audio:false,still:true,quality:0,autoQuality:false});applyQuality();paintEntry()')
            t.tap('#fastStart')
            page.fill('#nick', '海边散步')
            t.act('saveLook')
            t.run("""tickTest();window.originalState=net.status;window.total=128;
                   net.worldAvailable=()=>true;
                   net.status=()=>({...originalState(),online:true,count:window.total,state:'online'});
                   dom('tutorial').hidden=dom('landmark').hidden=true;
                   dom('messages').replaceChildren();updateHUD(true)""")
            gestures(t)
            layouts(t)
            assert not errors, errors
        finally:
            browser.close()


if __name__ == '__main__':
    main()
