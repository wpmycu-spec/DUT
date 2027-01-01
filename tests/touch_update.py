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
    for start in [(412,192),middle('#joystick')]:
        for step in (45,-45,62):
            x,y=start
            t.event('touchStart',[(x,y)])
            for a in (.26,.55,1):
                t.event('touchMove',[(x+step*a,y-24*a)])
            t.event('touchEnd',[])
            t.tap('#minimap')
            assert t.js("panelKey==='map'&&!dragging&&stick.pointer===null")
            t.act('close',root='#panel')
            t.tick()
    print('PASS six immediate map taps after fast canvas and joystick swipes')

    # With a thumb still steering, Chromium sends pointerup for the second
    # finger but no click. Lift only that finger before checking the result.
    x, y = middle('#joystick')
    pad = x, y-23

    def press_second(selector, dx=0):
        x, y = middle(selector)
        point = x+dx, y
        t.event('touchStart', [pad])
        t.wait('stick.y<-.4')
        t.event('touchStart', [pad, point])
        t.tick()
        assert t.js('!mobileHUD.expanded && !panelKey && stick.y<-.4')
        return point

    def lift_second(point):
        x, y = point
        t.cdp.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[dict(x=x,y=y,id=2)]))
        t.tick()

    lift_second(press_second('#minimap'))
    assert t.js("panelKey==='map' && stick.pointer===null && !stick.y && !dragging")
    t.event('touchEnd', [])
    t.act('close', root='#panel')
    t.run("dom('quickMenu').addEventListener('pointerup',e=>window.tapId=e.pointerId,{once:true})")
    lift_second(press_second('#quickMenu'))
    assert t.js('mobileHUD.expanded && stick.pointer===null && !stick.y')
    t.run("""dom('quickMenu').dispatchEvent(new PointerEvent('click',
        {bubbles:true,detail:1,pointerType:'touch',pointerId:tapId}))""")
    assert t.js('mobileHUD.expanded')
    t.event('touchEnd', [])
    t.tap('#quickMenu')
    assert not t.js('mobileHUD.expanded')
    # A release just past the rim is outside even within the tap tolerance.
    x, y = press_second('#quickMenu', t.box('#quickMenu')[2]/2-3)
    t.event('touchMove', [pad, (x+6, y)])
    lift_second((x+6, y))
    assert t.js('!mobileHUD.expanded && stick.y<-.4')
    t.event('touchEnd', [])
    # A returning swipe, long press or cancelled contact isn't a tap.
    x, y = press_second('#quickMenu')
    t.event('touchMove', [pad, (x-36, y)])
    t.tick()
    t.event('touchMove', [pad, (x, y)])
    lift_second((x, y))
    assert t.js('!mobileHUD.expanded && stick.y<-.4')
    t.event('touchEnd', [])
    point = press_second('#minimap')
    t.page.wait_for_timeout(560)
    lift_second(point)
    assert t.js('!panelKey && stick.y<-.4')
    t.event('touchEnd', [])
    press_second('#minimap')
    t.event('touchCancel', [])
    t.wait('stick.pointer===null')
    assert t.js('!panelKey && !mobileHUD.expanded')
    print('PASS held joystick, second-finger HUD taps, duplicate click, drag, long press and cancel')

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
    pad, a, b = (x, y-30), (360, 192), (430, 192)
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
    t.event('touchStart', [pad, b, (490, 232)])
    t.event('touchMove', [pad, b, (460, 232)])
    t.tick()
    t.cdp.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[dict(x=b[0], y=b[1], id=2)]))
    assert t.js('!!dragging && stick.y<-.4') and t.js('walker.yaw') == yaw
    t.cdp.send('Input.dispatchTouchEvent', dict(type='touchMove', touchPoints=[dict(x=490, y=232, id=3)]))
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
    t.run("""window.cancelled=0;
        window.countCancel=()=>window.cancelled++;
        document.addEventListener('pointercancel',countCancel,true)""")
    t.event('touchStart', [middle('#joystick'), a, (x, y)])
    t.wait("held('Space') && !!dragging && stick.pointer!==null")
    t.event('touchCancel', [])
    # Dispatch through the compositor may return before Blink receives
    # all three events. Check the state as soon as those events arrive.
    t.wait('cancelled===3')
    assert t.js("!held('Space') && !dragging && stick.pointer===null")
    t.run("document.removeEventListener('pointercancel',countCancel,true)")
    t.act('bike', root='#actionbar')
    print('PASS stable controls, camera handoff, tap intent, braking and pointer cancellation')


def conversation(t):
    # One-line replies should not reserve the same area as a full log.
    page = t.page
    t.run("""chatHistory.length=0;renderChatDock();
          receiveMessage({id:'test',name:'小夏',text:'下课啦，凌水湖见！'})""")
    t.tap('#chatDock')
    x,y,w,h=t.box('#chatBox')
    assert 210<=w<=250 and 100<=h<=141, (x,y,w,h)
    assert page.evaluate("""()=>{
       const entry=document.querySelector('.say-line p');
       return parseFloat(getComputedStyle(entry).fontSize)<=12.5 &&
         parseFloat(getComputedStyle(chatHeading).fontSize)<=14 &&
         entry.clientHeight<22 && chatBox.scrollWidth<=chatBox.clientWidth &&
         document.querySelector('#chatForm button svg').clientWidth>=16;
    }""")
    # An unbroken message, a long name and emoji should wrap inside the log.
    t.run("""for(let i=0;i<8;i++)receiveMessage({
          id:'test',name:'住在西山的同学',text:'🌊'+String(i).repeat(110)+'🌅',own:i%2===1})""")
    assert page.evaluate("""()=>{
       const area=chatBox.getBoundingClientRect(),log=chatHistory;
       return area.height<=204 && log.scrollHeight>log.clientHeight*2 &&
          log.scrollWidth<=log.clientWidth+1 && chatBox.scrollHeight<=chatBox.clientHeight+1 &&
          log.scrollHeight-log.scrollTop-log.clientHeight<2;
    }""")
    t.tap('#chatBox .cross')
    assert not t.js('nowChatting')
    t.run('chatHistory.length=0;renderChatDock()')
    print('PASS compact chat with one reply, long names, wrapping, emoji and auto-scroll')


def layouts(t):
    page = t.page
    for w, h, insets in [(568, 320, [0]*4), (844, 390, [0, 47, 21, 47]),
                         (520, 320, [0]*4), (740, 360, [0, 44, 21, 44])]:
        page.set_viewport_size(dict(width=w, height=h))
        page.evaluate("""edges=>['top','right','bottom','left'].forEach((name,i)=>
                document.documentElement.style.setProperty('--test-'+name,edges[i]+'px'))""", insets)
        t.run("""clearRoute();dom('messages').replaceChildren();profile.statsView=true;updateHUD(true);
              guideBrief('welcome',true);showLandmark('大连理工大学','凌水校区 · 西南门');
              receiveMessage({id:'test',name:'同学',text:'去凌水湖拍雪景吗？'})""")
        assert page.evaluate("""()=>{
            const notes=[landmark.querySelector('strong'),landmark.querySelector('small'),tutorial];
            return notes.every(el=>[chatDock,chatLine].every(other=>{
                const a=el.getBoundingClientRect(),b=other.getBoundingClientRect();
                return a.width && b.width && (a.right<=b.left || b.right<=a.left || a.bottom<=b.top || a.top>=b.bottom);
            }));
        }"""), w
        # A roster refresh should not rebuild or re-announce old messages.
        assert t.js("""(()=>{
           const last=dom('chatLine').firstChild;
           for(let i=0;i<5;i++){window.total++;updateHUD(true)}
           return last&&last===dom('chatLine').firstChild
        })()""")
        t.run("""dom('tutorial').hidden=dom('landmark').hidden=true;
              startRoute(stop('bo'));routeUpdate();startFieldTest();tickTest(1,60)""")
        for stage in ('timer', 'report'):
            if stage == 'report':
                t.run('fieldRun.durations=[10,10,10];fieldRun.elapsed=3000;finishFieldTest()')
            assert page.locator('#paceReport').is_visible()
            t.snap(f'{w}-{stage}', '#hud')
        t.run("dom('paceReport').hidden=true;routeUpdate();updateHUD(true)")
        assert page.locator('#objective').is_visible()
        for toggle in ['#quickMenu','#toggleHudHeader']:
            t.tap(toggle)
            assert page.locator('#dayGuide').is_hidden()
            t.tap(toggle)
        t.run("""for(let i=0;i<6;i++)receiveMessage({id:'test',name:'同学',text:'在主楼前见！'+i});
              openChat()""")
        assert page.locator('#weather').is_visible()
        at_end = 'chatHistory.scrollHeight-chatHistory.clientHeight-chatHistory.scrollTop<=1'
        assert page.evaluate(at_end)
        keyboard_top = round(h*.54)
        page.evaluate("""height=>{
           Object.defineProperty(visualViewport,'height',{configurable:true,value:height});
           visualViewport.dispatchEvent(new Event('resize'))
        }""", keyboard_top)
        assert page.evaluate(at_end)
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
        # Preserve the reader's place when the keyboard opens while they
        # are looking at older messages. The visual viewport can pan too.
        page.evaluate("""h=>{
            chatHistory.scrollTop=0;
            Object.defineProperties(visualViewport,{
              height:{configurable:true,value:h},offsetTop:{configurable:true,value:12}
            });
            visualViewport.dispatchEvent(new Event('resize'))
        }""", keyboard_top)
        assert page.evaluate('chatHistory.scrollTop===0')
        assert page.locator('#say').evaluate("""el=>{
           const r=el.getBoundingClientRect(),v=visualViewport;
           return r.top>=v.offsetTop && r.bottom<=v.height+v.offsetTop
        }""")
        page.evaluate("""()=>{
           delete visualViewport.height;delete visualViewport.offsetTop;
           visualViewport.dispatchEvent(new Event('resize'))
        }""")
        t.run('hideChat()')
        t.snap(f'{w}-keyboard-dismissed', '#hud')
    assert not t.failed, t.failed
    print('PASS welcome, field timer, route, chat, keyboard and safe insets on four screens')


def short_landscape(t):
    page=t.page
    for w,h,b in [(667,269,0),(568,232,0),(740,232,21),(844,390,21)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.evaluate("""bottom=>document.documentElement.style.setProperty('--test-bottom',bottom+'px')""", b)
        if h==390:
            page.evaluate("""()=>{
              Object.defineProperty(visualViewport,'height',{configurable:true,value:232});
              visualViewport.dispatchEvent(new Event('resize'))
            }""")
        t.run("clearRoute();profile.statsView=false;dom('landmark').hidden=dom('tutorial').hidden=true")
        for left in ('false','true'):
            for flight in ('true','false'):
                t.run(f"profile.boolLeft={left};walker.fly={flight};updateHUD(true);paintMini()")
                t.run("receiveMessage({id:'test',name:'同学',text:'凌水湖旁边见'})")
                t.snap(f'{w}-{h}-{left}-{flight}')
                assert page.evaluate("""()=>{
                   const dock=chatDock.getBoundingClientRect(),map=minimap.getBoundingClientRect();
                   const bank=document.getElementById('touchExtra').getBoundingClientRect();
                   const pad=joystick.getBoundingClientRect();
                   return dock.top>=map.bottom+3 && dock.bottom<=Math.min(bank.top,pad.top) &&
                      dock.width>=44 && pad.width>=74 && Math.max(bank.bottom,pad.bottom)<visualViewport.height;
                }"""), (w,h,left,flight)
        t.tap('#quickMenu')
        assert page.evaluate("actionbar.scrollHeight<=actionbar.clientHeight+1")
        t.tap('#quickMenu')
        if h==390:
            page.evaluate("""()=>{delete visualViewport.height;visualViewport.dispatchEvent(new Event('resize'))}""")
            assert page.evaluate("""()=>{
                const inset=visualViewport.height-joystick.getBoundingClientRect().bottom;
                return visualViewport.height===390&&inset>58&&inset<78;
            }""")
    # Browser bars can leave less room than the two thumb rows plus
    # minimap and chat. Reach the actual controls, even with a route open.
    for w,h,b in [(568,205,0),(640,216,0),(844,205,21)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.evaluate("b=>document.documentElement.style.setProperty('--test-bottom',b+'px')", b)
        t.run("startRoute(stop('bo'));routeUpdate();walker.flyReady=true")
        for left in ('false','true'):
            t.run(f'profile.boolLeft={left};updateHUD(true)')
            assert page.evaluate("""()=>{
             const buttons=[chatDock,document.getElementById('lookCamera'),...document.querySelectorAll('#touchExtra [data-act=hold]')];
             return buttons.length===4&&buttons.every(el=>{
               const r=el.getBoundingClientRect();
               return r.width>=44&&r.height>=44&&[.15,.5,.85].every(u=>[.15,.5,.85].every(v=>
                  el.contains(document.elementFromPoint(r.left+u*r.width,r.top+v*r.height))));
             });
            }"""),(w,h,left,'chat and flight')
            t.tap('#toggleHudHeader')
            assert page.evaluate("""()=>{
             const quick=quickMenu.getBoundingClientRect(),tools=document.querySelector('.tool-tray').getBoundingClientRect();
             return tools.width&&quick.width&&(quick.top>=tools.bottom||quick.left>=tools.right||quick.right<=tools.left)
            }"""),(w,h,left)
            t.tap('#quickMenu')
            assert t.js("dom('hud').dataset.menu==='actions'")
            t.tap('#quickMenu')
        t.run("walker.flyReady=false;clearRoute();updateHUD(true)")
    assert not t.failed, t.failed
    print('PASS short landscape browser bars, left and right hands, flight, chat and menu')


def main():
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        html = make_html(Path(tmp)/'mobile.html', [0]*4)
        browser = pw.chromium.launch(headless=True, executable_path=shutil.which('chromium'),
                                     args=['--disable-gpu', '--disable-webgl', '--disable-background-networking'])
        try:
            page = browser.new_page(viewport=dict(width=844, height=390), is_mobile=True,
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
            conversation(t)
            layouts(t)
            short_landscape(t)
            assert not errors, errors
        finally:
            browser.close()


if __name__ == '__main__':
    main()
