"""Play the west gate story from two independent first-visit saves.

Run python -B tests/gate_story_browser.py from the project root.
The private session build keeps the real UI, route planner and save handling.
"""
import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from session_browser import private_build, sync_playwright, view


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

    def stage(number):
        check(f"profile.extras.gate?.path==='{path}' && profile.extras.gate.stage==={number}")
        check(f"JSON.parse(localStorage.getItem(SAVE_ID)).extras.gate.stage==={number}")

    def capture(name):
        if output:
            page.screenshot(path=output / f'{path}-{name}.png', animations='disabled')

    def story():
        if touch:
            press('#tutorial .try-day' if page.locator('#tutorial .try-day').is_visible() else '#dayGuide')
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
                  return !a.width || (a.left>=r.left-1 && a.right<=r.right+1 &&
                    b.scrollWidth<=b.clientWidth+1);
                })
            })()""")

    loaded()
    check("""[null, [], {path:'cat',stage:4}, {path:'guard',stage:'2'}, {path:'other',stage:1}]
        .every(gate=>!cleanProgress({version:2,extras:{gate}}).extras.gate)""")
    js("Object.assign(profile,{audio:false,still:true,quality:0,autoQuality:false});applyQuality();paintEntry()")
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
    story()
    check("!document.querySelector('#page [data-act=gate-finish]:enabled')")
    action('gate-' + path)
    check('!panelKey && !mode && !!route')
    page.wait_for_function("sessionEval('route && !route.pending')", timeout=45000)
    check("route.outline.length>1 && !dom('objective').hidden")
    stage(1)
    endpoint = js('route.outline.at(-1)')

    # A similar encounter elsewhere must not advance the story.
    if path == 'cat':
        js("visitKitty(catSpots.findIndex(c=>c.place!=='west'));petCat();resetActivity()")
    else:
        js("speakGuard(guards.find(g=>g.gate==='south'));resetActivity()")
    js("dispatch('gate-finish')")
    stage(1)
    page.reload(timeout=150000)
    loaded()
    press('#fastStart')
    js('tickTest();updateHUD(true)')
    check("activeScene==='walk' && !panelKey")
    stage(1)

    # Visit the actual end of the planned route. Check that the game offers
    # the right encounter there, including secondary actions at a busy gate.
    js('{const q=' + json.dumps(endpoint) + ';placeWalker(q.x,q.z,0,0,q.y);updateHUD(true);scanActivities()}')
    choices = js('offers.map(o=>o.s)')
    names = ['团长'] if path == 'cat' else js("guards.filter(g=>g.gate==='west').map(g=>g.name)")
    index = next((i for i, text in enumerate(choices) if any(n in text for n in names)), None)
    assert index is not None, (path, endpoint, choices)
    stage(1)
    press('#hint' if index == 0 else f'#also [data-val="{index}"]')
    if path == 'cat':
        check("mode?.kind==='kitty' && catSpots[mode.i].name==='团长'")
        stage(1)
        press('#activity [data-act=petCat]')
    else:
        check("mode?.kind==='guard' && mode.g.gate==='west'")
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
    js("closePage();dispatch('mapDoor','one');dispatch('beginClass','0');dispatch('answer','0')")
    check("profile.extras.day.run.course===0")
    js("openPage('day')")
    action('day-letter')
    phrase = '猫爪印' if path == 'cat' else '过道边的座位'
    assert phrase in page.locator('.day-letter').inner_text()
    capture('letter')
    print('PASS', path, 'touch' if touch else 'desktop', 'arrival, route, resume, interaction and ending',
          flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path)
    output = parser.parse_args().output
    if output:
        output.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        html = Path(tmp) / 'gate.html'
        private_build(html, False)
        browser = view.launch(pw, 'cpu')
        server, url = view.local_preview(html)
        try:
            for path, touch in [('cat', False), ('guard', True)]:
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
