"""Play both west gate stories and discover the invitation during a free walk.

Run python -B tests/gate_story_browser.py from the project root.
The private session build keeps the real UI, route planner and save handling.
"""
import argparse
from pathlib import Path
from tempfile import TemporaryDirectory

from phone_touch import make_html
from session_browser import sync_playwright, view


def play(page, path, touch, output, alternate=False):
    plan = 'bo' if (path == 'cat') != alternate else 'five'
    reply = (None if path == 'cat' else 1) if alternate else (2 if touch else 1)
    photo = path == 'cat'
    prefix = path + ('-free' if alternate else '')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:500]) if m.type == 'error' else None)

    def js(code):
        return page.evaluate('s=>sessionEval(s)', code)

    def check(condition):
        assert not errors, errors
        assert js('dom("fatal").hidden && (' + condition + ')'), (
            path, condition, js('[activeScene,panelKey,mode?.kind,profile.extras.gate]'))

    def loaded():
        page.wait_for_function("window.gameStarted || !document.getElementById('fatal').hidden",
                               timeout=240000)
        check('window.gameStarted')

    def press(selector):
        button = page.locator(selector)
        if touch:
            button.tap(timeout=12000)
        else:
            button.click(timeout=12000)
        assert not errors, errors

    def action(name):
        press(f'#page button[data-act="{name}"]')

    def back_to_day():
        press('#page .page-heading [data-act=day]')
        check("panelKey==='day'")

    def stage(number):
        check(f"profile.extras.gate?.path==='{path}' && profile.extras.gate.stage==={number}")
        check(f"JSON.parse(localStorage.getItem(SAVE_ID)).extras.gate.stage==={number}")

    def capture(name):
        if output:
            page.screenshot(path=output / f'{prefix}-{name}.png', animations='disabled')

    def check_sheet(name):
        sizes = [(568, 320), (740, 360), (844, 390)] if touch else [(1280, 800)]
        for width, height in sizes:
            page.set_viewport_size(dict(width=width, height=height))
            page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
            capture(f'{width}-{name}')
            check("""(()=>{
              const p=dom('page'), r=p.getBoundingClientRect();
              return r.width>0 && r.height>0 && r.left>=-1 && r.right<=innerWidth+1 &&
                p.scrollWidth<=p.clientWidth+1 && [...p.querySelectorAll('button')].every(b=>{
                  const a=b.getBoundingClientRect();
                  return !a.width || (a.left>=r.left-1 && a.right<=r.right+1 && a.bottom<=r.bottom+1 &&
                    b.scrollWidth<=b.clientWidth+1);
                })
            })()""")

    def meet_at(destination, second=False):
        # Walking into the building and opening a book or drawing a dish
        # must not count as submitting an answer or tasting the meal.
        pending = 'profile.extras.gate.again===1' if second else '!profile.extras.gate.met'
        js(f"dispatch('mapDoor','{destination}');dispatch('day')")
        action('gate-talk')
        check(f"panelKey==='gate' && !route && {pending} && !dom('page').querySelector('[data-act=gate-way]')")
        capture('inside-' + destination)
        if destination == 'bo':
            action('selfStudy')
            check("indoor==='read' && quizSession.kind==='read' && " + pending)
            press('#page [data-act=answer][data-val="2"]')
            check("profile.selfStudy===1")
            if not alternate:
                check("profile.extras.day.run.study==='bo'")
        else:
            action('lunch')
            action('drawMeal')
            check("indoor==='five' && !lunch.tasted && " + pending)
            action('taste')
            check("lunch.tasted && profile.dojo===1")
            if not alternate:
                check("profile.extras.day.run.lunch===lunch.n")
        if alternate:
            check("!profile.extras.day.run")

    def invitation():
        assert page.locator('#arrivalChoice button').all_inner_texts() == ['继续剧情', '自由漫游']
        assert not page.locator('#tutorial [data-act=gate-open],#tutorial [data-act=roam]').count()
        check("""!dom('arrivalChoice').hidden && !dom('arrivalChoice').contains(document.activeElement)
            && [...dom('arrivalChoice').children].every(b=>{
              const r=b.getBoundingClientRect();
              return r.height>=34 && r.x>0 && r.right<innerWidth && r.top>innerHeight/2 &&
                r.bottom<=innerHeight && b.scrollWidth<=b.clientWidth+1 &&
                [.18,.5,.82].every(x=>b.contains(document.elementFromPoint(r.x+r.width*x,r.y+r.height/2)))
            })""")

    def story():
        if page.locator('#arrivalChoice [data-act=gate-open]').is_visible():
            press('#arrivalChoice [data-act=gate-open]')
            check("panelKey==='gate' && dom('arrivalChoice').hidden && !profile.extras.gate")
        else:
            if touch:
                press('#dayGuide')
            else:
                page.keyboard.press('t')
            check("panelKey==='day'")
            capture('task-'+str(js('profile.extras.gate?.stage||0')))
            action('gate-open')
        check("panelKey==='gate'")
        check_sheet(js('profile.extras.gate?.stage||0'))

    loaded()
    check("""[null, [], {path:'cat',stage:4}, {path:'guard',stage:'2'}, {path:'other',stage:1}]
        .every(gate=>!cleanProgress({version:2,extras:{gate}}).extras.gate)""")
    check("""(()=>{
        const saved=fields=>cleanProgress({version:2,extras:{gate:{
          path:'cat',stage:3,room:'one',plan:'bo',met:true,kept:true,...fields}}}).extras.gate;
        const old=saved({}), malformed=saved({photo:'false',again:4});
        return old.met && old.kept && !('photo' in old) && !('again' in old) &&
          !('photo' in malformed) && !('again' in malformed) &&
          !('again' in saved({again:1,kept:false})) && !('photo' in saved({met:false,photo:true}))
    })()""")
    js("Object.assign(profile,{audio:false,still:true,quality:0,autoQuality:false});applyQuality();paintEntry()")
    if path == 'map':
        # Skipping the arrival film must still leave both choices on the map.
        press('#enterGate')
        page.fill('#nick', '随便走走')
        press('#atelier [data-act=saveLook]')
        js('tickTest();updateHUD(true)')
        check("activeScene==='walk' && !panelKey && !profile.extras.gate?.stage")
        check("dom('arrivalChoice').hidden && !dom('tutorial').hidden && profile.visits.includes('west')")
        check("!dom('arrivalHints').hidden && !dom('arrivalHints').contains(document.activeElement)")
        press('#tutorial [data-act=lessTips]')
        check("dom('arrivalChoice').hidden && dom('tutorial').hidden && !panelKey && !route && !profile.extras.gate")
        press('#minimap')
        press('#placeList [data-act=place][data-val=west]')
        check("panelKey==='map' && mapState.chosen==='west'")
        capture('west')
        press('#selection [data-act=gate-open]')
        check("panelKey==='gate' && !profile.extras.gate?.stage")
        for choice in ('cat', 'guard'):
            assert page.locator(f'#page [data-act=gate-{choice}]').is_visible()
        # No state in the story and an unread tutorial cannot turn a
        # returning profile into a new student, even on a complete replay.
        js("toTitle();profile.tipRead=[];paintEntry()")
        press('#enterGate')
        check("activeScene==='walk' && dom('arrivalChoice').hidden")
        js("toTitle();enterGame('ride');introState.clock=introState.film.duration-.01;filmFrame(.05)")
        check("activeScene==='walk' && dom('arrivalChoice').hidden && !profile.extras.gate")
        js("toTitle();profile=cleanProgress({version:2,name:'往届',enrolled:true,arrived:true});paintEntry()")
        press('#fastStart')
        check("activeScene==='walk' && dom('arrivalChoice').hidden")
        print('PASS direct walk, west gate map invitation and both choices', flush=True)
        return

    press('#unseal')
    page.fill('#recipient', '初到凌水')
    press('#document [data-act=ride]')
    press('#atelier [data-act=saveLook]')
    check("activeScene==='ride'")
    if alternate:
        js("profile.showTips=false")
    if touch:
        press('#cinema [data-act=leaveRide]')
    else:
        js("introState.clock=introState.film.duration-.001;filmFrame(.04)")
    js('tickTest();updateHUD(true)')
    check("activeScene==='walk' && profile.arrived && !panelKey && !profile.extras.gate?.stage")
    invitation()
    capture('landing')
    if alternate:
        check("dom('tutorial').hidden && dom('arrivalHints').hidden")
    else:
        check("!dom('arrivalHints').hidden && !dom('arrivalHints').contains(document.activeElement)")
        press('#skipHints')
    check("dom('arrivalHints').hidden && !panelKey && !profile.extras.gate")
    if touch and not alternate:
        # The current hint expires on real browser time. Neither it nor
        # changing the viewport may dismiss the separate decision.
        page.wait_for_function("document.getElementById('tutorial').hidden", timeout=15000)
        for width, height in [(480,270), (568,320), (740,360), (844,390)]:
            page.set_viewport_size(dict(width=width, height=height))
            page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
            invitation()
            capture('landing-'+str(width))
    if not touch and alternate:
        page.keyboard.down('ArrowLeft')
        js("tickTest(3,50)")
        page.keyboard.up('ArrowLeft')
        invitation()
        page.keyboard.down('w')
        js("tickTest(11,50)")
        page.keyboard.up('w')
        check("dom('arrivalChoice').hidden && !panelKey && !mode && !route && !profile.extras.gate")
        js("dispatch('teleport','west');tickTest()")
        check("dom('arrivalChoice').hidden")
        print('PASS walking away freely, returning through the task list', flush=True)
    else:
        invitation()
    story()
    check("!document.querySelector('#page [data-act=gate-finish]:enabled')")
    action('gate-' + path)
    check('!panelKey && !mode && !!route')
    page.wait_for_function("sessionEval('route && !route.pending')", timeout=45000)
    check("route.outline.length>1 && !dom('objective').hidden")
    press('#objective')
    check("panelKey==='map' && mapState.chosen===route.target.id && route.target.gateStory")
    cancel = page.locator('#selection [data-act=clearRoute]')
    assert cancel.is_visible() and cancel.is_enabled()
    if path == 'guard':
        assert not page.locator('#selection [data-act=teleport]').count()
        assert page.locator('#selection h3').inner_text() == '西南门保安'
    capture('map')
    if path == 'guard':
        press('#selection [data-act=clearRoute]')
        check("!route && mapState.chosen==='west' && profile.extras.gate.stage===1")
    press('#book>.cross')
    check('!panelKey')
    stage(1)

    # A similar encounter elsewhere must not advance the story.
    if path == 'cat':
        js("visitKitty(catSpots.findIndex(c=>c.place!=='west'));petCat();resetActivity()")
    else:
        js("speakGuard(guards.find(g=>g.gate==='south'));resetActivity()")
        js("speakGuard(guards.find(g=>g.name==='迎新引导员'))")
        check("mode.line==='welcome' && !document.querySelector('#activity [data-act=gate-open]')")
        js('resetActivity()')
    js("dispatch('gate-finish')")
    stage(1)
    page.reload(timeout=150000)
    loaded()
    press('#fastStart')
    js('tickTest();updateHUD(true)')
    check("activeScene==='walk' && !panelKey && dom('arrivalHints').hidden && dom('arrivalChoice').hidden")
    stage(1)
    story()
    action('gate-guide')
    page.wait_for_function("sessionEval('route && !route.pending')", timeout=45000)
    check("route.outline.length>1 && route.target.gateStory")
    stage(1)

    # Follow the route on foot. Stop when the HUD declares arrival, so
    # a marker that disappears beyond interaction range fails this test.
    walk = js("""(()=>{
        const plan=route, start=profile.walked;
        try{
          for(const goal of plan.outline.slice(1)){
            releaseMotion();pressed.add('KeyW');
            const distance=()=>hypot(goal.x-walker.x,goal.z-walker.z);
            let limit=Math.ceil(distance()/.04)+60;
            while(distance()>.009&&limit-->0&&route===plan){
              walker.yaw=atan2(goal.x-walker.x,walker.z-goal.z);
              travelSteps(min(.018,distance()/profile.pace));
              routeUpdate()
            }
            if(route!==plan||distance()>.011)break;
          }
          updateHUD(true);
          return [!route,profile.walked-start,walker.x,walker.z]
        }finally{releaseMotion()}
    })()""")
    assert walk[0] and walk[1]>1, (path, walk)
    print('Walked', round(walk[1], 1), 'm to', path, flush=True)
    choices = js('offers.map(o=>o.s)')
    name = '团长' if path == 'cat' else '西南门保安'
    index = next((i for i, text in enumerate(choices) if name in text), None)
    assert index is not None, (path, walk, choices)
    stage(1)
    press('#hint' if index == 0 else f'#also [data-val="{index}"]')
    if path == 'cat':
        check("mode?.kind==='kitty' && catSpots[mode.i].name==='团长'")
        stage(1)
        press('#activity [data-act=petCat]')
    else:
        check("mode?.kind==='guard' && mode.g.name==='西南门保安' && mode.line==='xi'")
        assert '推着车上去' in page.locator('#activity').inner_text()
    stage(2)
    assert page.locator('#activity [data-act=gate-open]').is_visible()
    old_size = page.viewport_size
    for w, h in [(480, 270), (740, 320), (1280, 720), (320, 568), (393, 852)]:
        page.set_viewport_size(dict(width=w, height=h))
        check("""(()=>{
          resize();activityView();
          const guard=mode.kind==='guard',g=mode.g;
          const [x,z]=guard?[g.x,g.z]:cats.loc(mode.i);
          const y=guard?g.y:floorAt(x,z);
          const point=h=>V3(x,y+h,z+(guard?0:.2)).project(camera);
          const top=(1-point(guard?1.86:.48).y)*innerHeight/2;
          const chin=(1-point(guard?1.33:.265).y)*innerHeight/2;
          return top>0 && chin>top && chin<dom('activity').querySelector('.field-pane').offsetTop
             && mode.focus?.distance>0 && mode.focus.amount>0
        })()""")
    page.set_viewport_size(old_size)
    js('resize();activityView()')
    capture('encounter')
    if touch:
        press('#activity [data-act=gate-open]')
        check("!mode && panelKey==='gate'")
        check_sheet('ending')
        capture('ending')
    else:
        press('#activity .exit-activity')
        check('!mode && !panelKey')
        story()
    assert ('小椅子' if path == 'cat' else '独轮车') in page.locator('.gate-scene').inner_text()
    action('gate-finish')
    check("panelKey==='day'")
    stage(3)
    walk_link = page.locator('#page [data-act=framing-book]')
    assert walk_link.count() == 1
    assert ('团长' if path=='cat' else '箱子') in page.locator('.day-hero').inner_text()
    assert walk_link.inner_text() == '和小凌去拍照'
    for w,h in ([(480,270),(568,320),(844,390)] if touch else [(1280,800)]):
        page.set_viewport_size(dict(width=w,height=h))
        assert walk_link.evaluate("""e=>{
          const a=e.getBoundingClientRect(),b=e.previousElementSibling.getBoundingClientRect();
          return a.bottom<=innerHeight && a.top<b.bottom && a.right<=innerWidth &&
            e.contains(document.elementFromPoint(a.left+a.width/2,a.top+a.height/2));
        }"""), (w,h,path)
        capture(f'{w}-walk-offer')
    action('framing-book')
    check("panelKey==='framing' && !profile.extras.day.run")
    assert ('团长' if path=='cat' else '箱子') in page.locator('.frame-booklet').inner_text()
    js("openPage('day')")
    rewards = js('[profile.gifts,profile.kp]')
    js("dispatch('gate-finish');dispatch('gate-finish')")
    stage(3)
    assert js('[profile.gifts,profile.kp]') == rewards
    check("cleanProgress(profile).extras.gate.stage===3 && !profile.extras.day.run && !gateUI.memory()")
    assert '小凌给你留了座' in page.locator('#page').inner_text()
    if not alternate:
        action('day-start')
    js("closePage();dispatch('mapDoor','one');dispatch('beginClass','0')")
    check("panelKey==='lesson' && quizSession.kind==='class' && !profile.extras.gate.plan")
    press('#page [data-act=answer][data-val="0"]')
    check("panelKey==='lesson' && profile.extras.gate.room==='one'")
    if not alternate:
        check("profile.extras.day.run.course===0")
    capture('class')
    action('gate-talk')
    check("panelKey==='gate' && !profile.extras.gate.plan")
    assert ('猫爪印便签' if path == 'cat' else '纸折的小箱子') in page.locator('.gate-note').inner_text()
    check_sheet('conversation')
    capture('conversation')
    action('gate-' + plan)
    check(f"panelKey==='gate' && indoor==='class' && !route && profile.extras.gate.plan==='{plan}'")
    check(f"JSON.parse(localStorage.getItem(SAVE_ID)).extras.gate.plan==='{plan}'")
    instruction = '读一篇笔记' if plan == 'bo' else '替五史堂试菜'
    assert instruction in page.locator('.gate-note .gate-hint').inner_text()
    assert instruction not in ''.join(page.locator('.gate-note p').all_inner_texts())
    check_sheet('plan')
    capture('plan')
    back_to_day()
    check("!route && !profile.extras.gate.met")
    assert '小凌给你留了座' not in page.locator('#page').inner_text()
    assert ('伯川' if plan == 'bo' else '五史堂') in page.locator('#page [data-act=gate-talk]').inner_text()
    if not alternate:
        action('day-letter')
        phrase = '猫爪印' if path == 'cat' else '过道边的座位'
        assert phrase in page.locator('.day-letter').inner_text()
        capture('letter')
    check("!gateUI.waiting()")
    # A second visit offers a private note, without taking over the screen.
    js("toTitle()")
    press('#fastStart')
    js('tickTest();updateHUD(true)')
    check("activeScene==='walk'&&!mode&&!panelKey&&gateUI.waiting()")
    check("dom('dayGuide').title.includes('小凌有新留言')")
    press('#dayGuide')
    action('gate-post')
    phrase = '笔记本' if path == 'cat' else '小轮子'
    assert phrase in page.locator('.gate-scene').inner_text()
    art = page.locator('.gate-film')
    assert ('笔记本' if path == 'cat' else '装回轮子') in art.get_attribute('aria-label')
    assert art.evaluate("""svg=>{
      const paints=svg.querySelectorAll('[fill^="url("]');
      return paints.length>0 && [...paints].every(el=>svg.querySelector(el.getAttribute('fill').slice(4,-1)))
    }""")
    capture('return')
    action('day')
    check("gateUI.waiting()&&!profile.extras.gate.reply")
    if reply:
        action('gate-post')
        action('gate-later' if reply == 2 else 'gate-yes')
        check_sheet('reply')
        capture('reply')
        check(f"!gateUI.waiting()&&cleanProgress(profile).extras.gate.reply==={reply}")
        js("dispatch('gate-yes');dispatch('gate-later')")
        check(f"JSON.parse(localStorage.getItem(SAVE_ID)).extras.gate.reply==={reply}")
        press('.gate-scene [data-act=day]')
        action('gate-post')
        check("!document.querySelector('[data-act=gate-yes]')")
        back_to_day()
    else:
        action('gate-open')
        check('gateUI.waiting()&&!profile.extras.gate.reply')
        back_to_day()

    # The return message and the after-class invitation are independent.
    # Opening either should leave the original choice and position intact.
    action('gate-talk')
    check(f"panelKey==='gate' && cleanProgress(profile).extras.gate.plan==='{plan}' && !route")
    js("dispatch('gate-keep')")
    check("!profile.extras.gate.met && !profile.extras.gate.kept")
    expected = '胡子' if path == 'cat' else '带路'
    note = page.locator('.gate-note').inner_text()
    assert (expected in note) == (reply == 1)
    assert ('你先忙' in note) == (reply == 2)
    check_sheet('appointment')
    capture('appointment')
    action('gate-way')
    check(f"!panelKey && !indoor && route?.target.id==='{plan}' && !profile.extras.gate.met")
    page.wait_for_function("sessionEval('route && !route.pending')", timeout=45000)
    meet_at(plan)
    check("profile.extras.gate.met===true && !profile.extras.gate.kept")
    check("JSON.parse(localStorage.getItem(SAVE_ID)).extras.gate.met===true")
    if alternate:
        # Arriving is not the same as reading the scene. On a later visit,
        # keep the first conversation available before suggesting the next.
        js('toTitle()')
        press('#fastStart')
        js('tickTest();updateHUD(true)')
        press('#dayGuide')
        check("!document.querySelector('.gate-recall')")
        js("dispatch('gate-again')")
        check("!profile.extras.gate.kept && !profile.extras.gate.again")
        js(f"dispatch('mapDoor','{plan}');dispatch('day')")
    else:
        action('day')
    check("panelKey==='day'")
    action('gate-talk')
    check("panelKey==='gate'")
    check_sheet('reunion')
    capture('reunion')
    first = page.locator('.gate-note p').all_inner_texts()
    photos = js('profile.photographs')
    action('gate-photo')
    check("!panelKey && mode?.kind==='camera' && !mode.review")
    assert page.locator('#activity [data-act=album-snap]').is_visible()
    assert js('profile.photographs') == photos
    check('!profile.extras.gate.photo')
    if photo:
        press('#activity [data-act=album-snap]')
        page.wait_for_function("sessionEval('!metrics.exposing')", timeout=30000)
        check("!!mode.review && profile.extras.gate.photo===true")
        assert js('profile.photographs') == photos + 1
        capture('photo')
    press('#activity .exit-activity')
    check("!mode&&!profile.extras.gate.kept")
    if not photo:
        check('!profile.extras.gate.photo')
        assert js('profile.photographs') == photos
        if alternate:
            js('startCamera()')
            press('#activity [data-act=album-snap]')
            page.wait_for_function("sessionEval('!metrics.exposing')", timeout=30000)
            check("!!mode.review && !profile.extras.gate.photo")
            press('#activity .exit-activity')
    press('#dayGuide')
    action('gate-talk')
    assert ('再拍一张' if photo else '拍张留念') in page.locator('[data-act=gate-photo]').inner_text()
    action('gate-keep')
    check("panelKey==='day' && profile.extras.gate.kept===true")
    saved = js('[profile.extras.gate,profile.gifts,profile.kp]')
    js("dispatch('gate-keep');dispatch('gate-keep')")
    assert js('[profile.extras.gate,profile.gifts,profile.kp]') == saved
    check("cleanProgress(profile).extras.gate.kept===true")
    check("JSON.parse(localStorage.getItem(SAVE_ID)).extras.gate.kept===true")
    if not alternate:
        check("!document.querySelector('.gate-recall')")
    assert js('profile.extras.gate.reply') == reply
    assert js('cleanProgress(profile).extras.gate.photo') is photo
    action('gate-talk')
    assert first == page.locator('.gate-note p').all_inner_texts()
    assert not page.locator('#page [data-act=gate-keep], #page [data-act=gate-photo]').count()
    js("dispatch('gate-photo')")
    check("panelKey==='gate' && !mode")

    # The next visit remembers what happened without automatically moving
    # the player. Accept a second invitation and try the other activity.
    js('toTitle()')
    press('#fastStart')
    js('tickTest();updateHUD(true)')
    check("activeScene==='walk' && !panelKey && !mode && !route")
    press('#dayGuide')
    check("panelKey==='day'")
    recall = page.locator('.gate-recall')
    assert recall.is_visible()
    assert ('照片' in recall.inner_text()) is photo
    assert '没拍照' not in recall.inner_text()
    assert ('句号' if plan == 'bo' else '筷子') in recall.inner_text()
    capture('recall')
    position = js('[walker.x,walker.z,indoor]')
    action('gate-again')
    check("panelKey==='gate' && profile.extras.gate.again===1 && !route")
    check("JSON.parse(localStorage.getItem(SAVE_ID)).extras.gate.again===1")
    assert js('[walker.x,walker.z,indoor]') == position
    check_sheet('again')
    capture('again')
    back_to_day()
    other = 'five' if plan == 'bo' else 'bo'
    js('toTitle()')
    press('#fastStart')
    js('tickTest();updateHUD(true)')
    press('#dayGuide')
    check("!route && profile.extras.gate.again===1")
    action('gate-talk')
    assert '换我留座' in page.locator('#page h2').inner_text()
    assert ('五史堂' if plan == 'bo' else '伯川') in page.locator('.gate-hint').inner_text()
    back_to_day()
    meet_at(other, second=True)
    check("profile.extras.gate.again===2 && cleanProgress(profile).extras.gate.again===2")
    if not alternate:
        action('day')
    else:
        # Without a timetable, the activity still offers the conversation.
        assert not page.locator('#page [data-act=day]').count()
    action('gate-talk')
    check("panelKey==='gate'")
    check_sheet('second-meeting')
    capture('second-meeting')
    second = page.locator('.gate-note p').all_inner_texts()
    assert ('看见你啦' if other == 'bo' else '小凌！这儿！') in ''.join(second)
    action('gate-keep')
    check("panelKey==='day' && profile.extras.gate.again===3")
    check("JSON.parse(localStorage.getItem(SAVE_ID)).extras.gate.again===3")
    check(f"cleanProgress(profile).extras.gate.plan==='{plan}'")
    assert js('cleanProgress(profile).extras.gate.photo') is photo
    saved = js('[profile.extras.gate,profile.gifts,profile.kp]')
    js("dispatch('gate-keep');dispatch('gate-again');dispatch('gate-again')")
    check("panelKey==='day' && !document.querySelector('#page [data-act=gate-again]')")
    action('gate-first')
    original = '本子转了半圈' if plan == 'bo' else '端着餐盘'
    assert original in page.locator('.gate-note').inner_text()
    assert first == page.locator('.gate-note p').all_inner_texts()
    assert not page.locator('#page [data-act=gate-keep], #page [data-act=gate-photo]').count()
    back_to_day()
    action('gate-talk')
    assert original not in page.locator('.gate-note').inner_text()
    assert second == page.locator('.gate-note p').all_inner_texts()
    assert not page.locator('#page [data-act=gate-keep], #page [data-act=gate-photo]').count()
    back_to_day()
    assert js('[profile.extras.gate,profile.gifts,profile.kp]') == saved
    if not reply:
        action('gate-post')
        action('gate-yes')
        back_to_day()
        action('gate-first')
        assert first == page.locator('.gate-note p').all_inner_texts()
        back_to_day()
        action('gate-talk')
        assert second == page.locator('.gate-note p').all_inner_texts()
    print('PASS', prefix, 'touch' if touch else 'desktop',
          'arrival, route map, resume, classroom letter, return, photo choice and meetings at', plan, other,
          flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path)
    output = parser.parse_args().output
    if output:
        output.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        html = Path(tmp) / 'gate.html'
        html.write_text(make_html(html, None), encoding='utf-8')
        browser = view.launch(pw, 'cpu')
        server, url = view.local_preview(html)
        try:
            for path, touch, alternate in [('guard', True, False), ('cat', False, False),
                                           ('guard', False, True), ('cat', True, True),
                                           ('map', False, False)]:
                size = (844, 390) if touch else (1280, 800)
                page = browser.new_page(viewport=dict(zip(('width', 'height'), size)),
                                        is_mobile=touch, has_touch=touch)
                try:
                    page.route('**/*', lambda r: r.continue_()
                               if r.request.url.startswith((url, 'data:', 'blob:')) else r.abort())
                    page.goto(url, timeout=150000)
                    play(page, path, touch, output, alternate)
                finally:
                    page.close()
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == '__main__':
    main()
