"""Play both west gate stories and discover the invitation during a free walk.

Run python -B tests/gate_story_browser.py from the project root.
The private session build keeps the real UI, route planner and save handling.
"""
import argparse
from pathlib import Path
from tempfile import TemporaryDirectory

from phone_touch import make_html
from session_browser import sync_playwright, view


def play(page, path, touch, output):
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
            page.screenshot(path=output / f'{path}-{name}.png', animations='disabled')

    def meet_at(destination, second=False):
        # Walking into the building and opening a book or drawing a dish
        # must not count as submitting an answer or tasting the meal.
        pending = 'profile.extras.gate.again===1' if second else '!profile.extras.gate.met'
        if destination == 'bo':
            js("dispatch('mapDoor','bo');dispatch('selfStudy')")
            check("indoor==='read' && quizSession.kind==='read' && " + pending)
            press('#page [data-act=answer][data-val="2"]')
            check("profile.extras.day.run.study==='bo' && profile.selfStudy===1")
        else:
            js("dispatch('mapDoor','five');dispatch('lunch')")
            action('drawMeal')
            check("indoor==='five' && !lunch.tasted && " + pending)
            action('taste')
            check("lunch.tasted && profile.extras.day.run.lunch===lunch.n && profile.dojo===1")

    def story():
        if touch and page.locator('#tutorial [data-act=gate-open]').is_visible():
            press('#tutorial [data-act=gate-open]')
            check("panelKey==='gate' && !profile.extras.gate")
        else:
            if touch:
                press('#dayGuide')
            else:
                page.keyboard.press('t')
            check("panelKey==='day'")
            capture('task-'+str(js('profile.extras.gate?.stage||0')))
            action('gate-open')
        check("panelKey==='gate'")
        sizes = [(568, 320), (740, 360), (844, 390)] if touch else [(1280, 800)]
        for width, height in sizes:
            page.set_viewport_size(dict(width=width, height=height))
            page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
            capture(f'{width}-'+str(js('profile.extras.gate?.stage||0')))
            check("""(()=>{
              const p=dom('page'), r=p.getBoundingClientRect();
              return r.width>0 && r.height>0 && r.left>=-1 && r.right<=innerWidth+1 &&
                p.scrollWidth<=p.clientWidth+1 && [...p.querySelectorAll('button')].every(b=>{
                  const a=b.getBoundingClientRect();
                  return !a.width || (a.left>=r.left-1 && a.right<=r.right+1 && a.bottom<=r.bottom+1 &&
                    b.scrollWidth<=b.clientWidth+1);
                })
            })()""")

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
        press('#fastStart')
        page.fill('#nick', '随便走走')
        press('#atelier [data-act=saveLook]')
        js('tickTest();updateHUD(true)')
        check("activeScene==='walk' && !panelKey && !profile.extras.gate?.stage")
        assert page.locator('#tutorial button').all_inner_texts()==['继续剧情','自由漫游']
        check("!dom('arrivalHints').hidden && !dom('arrivalHints').contains(document.activeElement)")
        press('#tutorial [data-val=roam]')
        check("dom('arrivalHints').hidden && dom('tutorial').hidden && !panelKey && !route && !profile.extras.gate")
        press('#minimap')
        press('#placeList [data-act=place][data-val=west]')
        check("panelKey==='map' && mapState.chosen==='west'")
        capture('west')
        press('#selection [data-act=gate-open]')
        check("panelKey==='gate' && !profile.extras.gate?.stage")
        for choice in ('cat', 'guard'):
            assert page.locator(f'#page [data-act=gate-{choice}]').is_visible()
        print('PASS direct walk, west gate map invitation and both choices', flush=True)
        return

    press('#unseal')
    page.fill('#recipient', '初到凌水')
    press('#document [data-act=ride]')
    press('#atelier [data-act=saveLook]')
    check("activeScene==='ride'")
    if touch:
        press('#cinema [data-act=leaveRide]')
    else:
        js("introState.clock=introState.film.duration-.001;filmFrame(.04)")
    js('tickTest();updateHUD(true)')
    check("activeScene==='walk' && profile.arrived && !panelKey && !profile.extras.gate?.stage")
    check("!dom('arrivalHints').hidden && !dom('arrivalHints').contains(document.activeElement)")
    press('#skipHints')
    check("dom('arrivalHints').hidden && !panelKey && !profile.extras.gate")
    assert page.locator('#tutorial button').all_inner_texts()==['继续剧情','自由漫游']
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
    check("activeScene==='walk' && !panelKey && dom('arrivalHints').hidden")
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
    stage(2)
    assert page.locator('#activity [data-act=gate-open]').is_visible()
    capture('encounter')
    if touch:
        press('#activity [data-act=gate-open]')
        check("!mode && panelKey==='gate'")
        capture('ending')
    else:
        press('#activity .exit-activity')
        check('!mode && !panelKey')
        story()
    action('gate-finish')
    check("panelKey==='day'")
    stage(3)
    rewards = js('[profile.gifts,profile.kp]')
    js("dispatch('gate-finish');dispatch('gate-finish')")
    stage(3)
    assert js('[profile.gifts,profile.kp]') == rewards
    check("cleanProgress(profile).extras.gate.stage===3 && !profile.extras.day.run")
    action('day-start')
    js("closePage();dispatch('mapDoor','one');dispatch('beginClass','0')")
    check("panelKey==='lesson' && quizSession.kind==='class' && !profile.extras.gate.plan")
    press('#page [data-act=answer][data-val="0"]')
    check("panelKey==='lesson' && profile.extras.day.run.course===0")
    capture('class')
    action('gate-talk')
    check("panelKey==='gate' && !profile.extras.gate.plan")
    capture('conversation')
    plan = 'bo' if path == 'cat' else 'five'
    action('gate-' + plan)
    check(f"panelKey==='gate' && indoor==='class' && !route && profile.extras.gate.plan==='{plan}'")
    check(f"JSON.parse(localStorage.getItem(SAVE_ID)).extras.gate.plan==='{plan}'")
    capture('plan')
    back_to_day()
    check("!route && !profile.extras.gate.met")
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
    capture('return')
    action('day')
    check("gateUI.waiting()&&!profile.extras.gate.reply")
    action('gate-post')
    action('gate-later' if touch else 'gate-yes')
    capture('reply')
    reply = 2 if touch else 1
    check(f"!gateUI.waiting()&&cleanProgress(profile).extras.gate.reply==={reply}")
    js("dispatch('gate-yes');dispatch('gate-later')")
    check(f"JSON.parse(localStorage.getItem(SAVE_ID)).extras.gate.reply==={reply}")
    press('.gate-scene [data-act=day]')
    action('gate-post')
    check("!document.querySelector('[data-act=gate-yes]')&&profile.extras.day.run.course===0")

    # The return message and the after-class invitation are independent.
    # Opening either should leave the original choice and position intact.
    back_to_day()
    action('gate-talk')
    check(f"panelKey==='gate' && cleanProgress(profile).extras.gate.plan==='{plan}' && !route")
    js("dispatch('gate-keep')")
    check("!profile.extras.gate.met && !profile.extras.gate.kept")
    capture('appointment')
    back_to_day()
    meet_at(plan)
    check("profile.extras.gate.met===true && !profile.extras.gate.kept")
    check("JSON.parse(localStorage.getItem(SAVE_ID)).extras.gate.met===true")
    action('day')
    check("panelKey==='day'")
    action('gate-talk')
    check("panelKey==='gate'")
    capture('reunion')
    photos = js('profile.photographs')
    action('gate-photo')
    check("!panelKey && mode?.kind==='camera' && !mode.review")
    assert page.locator('#activity [data-act=album-snap]').is_visible()
    assert js('profile.photographs') == photos
    check('!profile.extras.gate.photo')
    if plan == 'bo':
        press('#activity [data-act=album-snap]')
        page.wait_for_function("sessionEval('!metrics.exposing')", timeout=30000)
        check("!!mode.review && profile.extras.gate.photo===true")
        assert js('profile.photographs') == photos + 1
        capture('photo')
    press('#activity .exit-activity')
    check("!mode&&!profile.extras.gate.kept")
    if plan == 'five':
        check('!profile.extras.gate.photo')
        assert js('profile.photographs') == photos
    press('#dayGuide')
    action('gate-talk')
    action('gate-keep')
    check("panelKey==='day' && profile.extras.gate.kept===true")
    saved = js('[profile.extras.gate,profile.gifts,profile.kp]')
    js("dispatch('gate-keep');dispatch('gate-keep')")
    assert js('[profile.extras.gate,profile.gifts,profile.kp]') == saved
    check(f"cleanProgress(profile).extras.gate.kept===true && profile.extras.gate.reply==={reply}")
    check("JSON.parse(localStorage.getItem(SAVE_ID)).extras.gate.kept===true")
    check("!document.querySelector('.gate-recall')")
    assert js('cleanProgress(profile).extras.gate.photo') is (plan == 'bo')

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
    assert ('照片' if plan == 'bo' else '没拍照') in recall.inner_text()
    capture('recall')
    position = js('[walker.x,walker.z,indoor]')
    action('gate-again')
    check("panelKey==='gate' && profile.extras.gate.again===1 && !route")
    check("JSON.parse(localStorage.getItem(SAVE_ID)).extras.gate.again===1")
    assert js('[walker.x,walker.z,indoor]') == position
    capture('again')
    back_to_day()
    other = 'five' if plan == 'bo' else 'bo'
    meet_at(other, second=True)
    check("profile.extras.gate.again===2 && cleanProgress(profile).extras.gate.again===2")
    action('day')
    action('gate-talk')
    check("panelKey==='gate'")
    capture('second-meeting')
    action('gate-keep')
    check("panelKey==='day' && profile.extras.gate.again===3")
    check("JSON.parse(localStorage.getItem(SAVE_ID)).extras.gate.again===3")
    check(f"cleanProgress(profile).extras.gate.plan==='{plan}'")
    assert js('cleanProgress(profile).extras.gate.photo') is (plan == 'bo')
    saved = js('[profile.extras.gate,profile.gifts,profile.kp]')
    js("dispatch('gate-keep');dispatch('gate-again');dispatch('gate-again')")
    check("panelKey==='day' && !document.querySelector('#page [data-act=gate-again]')")
    action('gate-first')
    original = '本子转了半圈' if plan == 'bo' else '端着餐盘'
    assert original in page.locator('.gate-note').inner_text()
    assert not page.locator('#page [data-act=gate-keep], #page [data-act=gate-photo]').count()
    back_to_day()
    action('gate-talk')
    assert original not in page.locator('.gate-note').inner_text()
    back_to_day()
    assert js('[profile.extras.gate,profile.gifts,profile.kp]') == saved
    print('PASS', path, 'touch' if touch else 'desktop',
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
            for path, touch in [('guard', True), ('cat', False), ('map', False)]:
                size = (844, 390) if touch else (1280, 800)
                page = browser.new_page(viewport=dict(zip(('width', 'height'), size)),
                                        is_mobile=touch, has_touch=touch)
                try:
                    page.route('**/*', lambda r: r.continue_()
                               if r.request.url.startswith((url, 'data:', 'blob:')) else r.abort())
                    page.goto(url, timeout=150000)
                    play(page, path, touch, output)
                finally:
                    page.close()
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == '__main__':
    main()
