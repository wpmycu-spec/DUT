"""Walk the south entrance, gym forecourt and Xiuqi park in a real browser.

Only live traffic and 3-D drawing are omitted during the fixed-path test.
The real walking integrator, bicycle contact patches, map and seats are used.
The separate patrol sweep advances the production guard update through a round
trip, checking the available cycling strip at the same time.
"""
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from session_browser import private_build, sync_playwright, view

ROOT = Path(__file__).resolve().parent


def mount(file):
    private_build(file, False)
    code = file.read_text(encoding='utf-8')
    # Keep the runtime interface small. Only the test sees the individual
    # hand meshes before they are merged, and the two sets of indices.
    pos = code.index('d.put(g,color)', code.index('function portraitHand('))
    code = code[:pos] + '(window.dollHands??=[]).push(g);' + code[pos:]
    pos = code.index('B.tick((t,dt,ctx)=>{', code.index('async function buildWedding('))
    code = code[:pos] + 'window.portraitSet={ranges,bloom,flowers,detail,buds};' + code[pos:]
    for name, source, callback in [
        ('patrol', 'function buildGuards(B){', 'B.tick((time,delta,ctx)=>{'),
        ('wedding', 'async function buildWedding(B,checkpoint)', 'B.tick((t,dt,ctx)=>{'),
    ]:
        index = code.index(callback, code.index(source))
        code = code[:index] + code[index:].replace('B.tick(', 'B.tick(window.' + name + 'Test=', 1)
    file.write_text(code, encoding='utf-8')


def run(page, url):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(url, timeout=150000)
    page.wait_for_function("window.gameStarted||!document.getElementById('fatal').hidden", timeout=210000)
    assert page.evaluate('!!window.gameStarted'), errors

    def js(code):
        return page.evaluate("code=>sessionEval(code)", code)

    js("Object.assign(profile,{audio:false,showTips:false,enrolled:true,name:'新同学',still:true});"
       "enterGame('direct');void 0")
    report = js((ROOT / 'landscape_checks.js').read_text(encoding='utf-8'))
    assert not errors, errors
    steps = report['checks']
    bad = [case for case in steps if case['hit'] or case['drop'] > .288]
    assert not bad, bad[:5]
    assert not report['failures'], report['failures'][:10]
    assert len(steps) >= 216 and len(report['seats']) >= 17
    stats = report['s']
    assert stats['runs'] >= 200 and stats['step'] < .288, stats
    print(len(steps), 'lane profiles,', sum(c['n'] for c in steps), 'samples,',
          stats['runs'], 'trips,', round(stats['distance'], 1), 'm,',
          len(report['seats']), 'seats, patrol range', report['patrol'], flush=True)
    print(report['arrivals'], flush=True)
    print('PASS  Ten closed hand meshes, lens-dependent detail and stationary flower rows', flush=True)
    # No source photograph is loaded. The scene must switch its 3D group
    # and reinstate the wedding activity every time the free camera closes.
    js("moveTo('south');startCamera();void 0")

    def check(stone):
        assert js('''(()=>{
           weddingTest(12,.02,{x:walker.x,z:walker.z,h:walker.y+1.66,
             camera,season:1,night:0,indoor:''});
           const gate=scene.getObjectByName('南门 · 喜结连理');
           return gate.children[1].visible
        })()''') != stone
        assert not errors, errors

    def action(name, value=None):
        selector = f'button[data-act="album-{name}"]'
        if value:
            selector += f'[data-val="{value}"]'
        button = page.locator(selector).first
        assert button.is_visible(), selector
        button.click(timeout=9000)

    check(True)
    action('stone')
    check(False)
    action('stone')
    check(True)
    action('people', 'self')
    check(False)
    action('people', 'view')
    check(True)
    js("resetActivity();void 0")
    check(False)
    js("startCamera();void 0")
    action('south')
    check(False)
    js('resetActivity();void 0')
    print('PASS  South gate, north plaza, Xiuqi gallery, wedding and clear stone view')


def main():
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        file = Path(tmp) / 'landscape.html'
        mount(file)
        server, url = view.local_preview(file.resolve())
        try:
            browser = view.launch(pw, 'cpu')
            try:
                page = browser.new_page(viewport={'width': 1280, 'height': 800})
                run(page, url)
            finally:
                browser.close()
        finally:
            server.shutdown()
            server.server_close()


if __name__ == '__main__':
    main()
