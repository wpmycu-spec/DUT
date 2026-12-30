"""Keyboard and touch flight in the private street preview, without 3D paint.

Run python -B tests/street_flight_browser.py from the repository root.
This build keeps the real terrain, collisions and preview input handlers.
"""
from pathlib import Path
from tempfile import TemporaryDirectory

from session_browser import build, sync_playwright, view

def run(page, url):
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text[:250]) if m.type=='error' else None)
    page.route('**/*', lambda r: r.continue_() if r.request.url.startswith((url,'data:','blob:')) else r.abort())
    page.goto(url, timeout=180000)
    page.wait_for_function("window.previewReady || document.getElementById('now')?.textContent.includes('加载失败')",timeout=180000)
    assert page.evaluate('!!window.previewReady'),errors
    def js(expr): return page.evaluate("s=>streetCheck(s)",expr)
    def ck(expr):
        assert not errors,errors
        assert js("!!("+expr+")"),(expr,js('[fly,flyReady,bike,pressed,tp,indoor,dom("location").textContent]'))
    def tick(n,ms=100):
        js(f'for(let q=0;q<{n};q++)tryStep(tryStep.last*1000+{ms});void 0')
    def h(target): ck(f'abs(tp.y-tp.floor-({target}))<1e-6')
    def near(a,b): assert abs(a-b)<1e-6,(a,b)
    down=page.keyboard.down
    up=page.keyboard.up
    tap=page.keyboard.press
    def vertical(boost):
        y=js("tp.y")
        down("Space");tick(1);up("Space")
        near(js('tp.y')-y,1.35 if boost else .45)
        down('KeyC');tick(1);up('KeyC')
        near(js('tp.y'),y)
    def horizontal(speed):
        x,z=js('[tp.x,tp.z]')
        down('KeyW');tick(1);up('KeyW')
        a,b=js('[tp.x,tp.z]')
        near(((x-a)**2+(z-b)**2)**.5,speed*.1)
    ck('!indoor&&!bike&&!fly&&!flyReady&&canTakeOff(tp)')
    tap('ShiftLeft');horizontal(5.6)
    down('ShiftLeft');down('ShiftLeft');horizontal(9.4)
    down('ShiftRight');up('ShiftLeft');horizontal(9.4);up('ShiftRight');horizontal(5.6)
    page.select_option('#jumpTo','main')
    down('KeyF');down('KeyF');ck('fly&&!flyReady&&!pressed.Space&&tp.launch===0')
    up('KeyF')
    ck("dom('location').textContent==='按住 Shift 冲刺' && !dom('tips').textContent.includes('Shift')")
    h(0);tick(4);h(1.25);tick(4);h(2.5);tick(6);h(2.5)
    tick(14)
    ck("!dom('location').textContent.includes('冲刺')")
    ck("dom('tips').textContent.includes('按住 Shift')&&dom('flyBtn').textContent.includes('落地')")
    print('PASS direct F, autorepeat, walk/run holds, 0/1.25/2.5m and hover')
    for k1,k2 in [('ShiftLeft','ShiftRight'),('ShiftRight','ShiftLeft')]:
        vertical(False);down(k1);vertical(True);down(k2);up(k1);vertical(True);up(k2);vertical(False)
    for k in ('ShiftLeft','ShiftRight'):
        down(k);horizontal(62);up(k);horizontal(27)
    down('Space');tick(30);up('Space')
    horizontal(31);down('ShiftRight');horizontal(72);up('ShiftRight')
    print('PASS preview displacements at low 27/62 and high 31/72 m/s')
    print('PASS left/right Shift alone and together, release both orders, vertical & horizontal speed')
    for action in ("window.dispatchEvent(new Event('blur'))","document.dispatchEvent(new Event('visibilitychange'))"):
        down('ShiftLeft');down('ShiftRight');down('KeyW')
        js(action)
        ck('!pressed.KeyW&&!pressed.ShiftLeft&&!pressed.ShiftRight')
        down('ShiftRight');ck('!pressed.ShiftRight')
        up('ShiftRight');up('ShiftLeft');up('KeyW');vertical(False)
    print('PASS stale shift repeat after blur and visibilitychange')
    down('ShiftRight');tap('KeyF');ck('!fly&&!flyReady');h(0)
    ck("!dom('location').textContent.includes('冲刺')")
    up('ShiftRight')
    page.select_option('#jumpTo','main')
    # The plaza now slopes uphill towards the front steps. Verify the slope
    # response, then measure the unmodified speeds on the stadium straight.
    tap('KeyB');ck('bike')
    rise=js('floorAt(tp.x+sin(tp.yaw),tp.z-cos(tp.yaw),tp.floor)-'
            'floorAt(tp.x-sin(tp.yaw),tp.z+cos(tp.yaw),tp.floor)')
    assert .02 < rise < .07, rise
    horizontal(10.8*(1-1.25*rise))
    page.select_option('#jumpTo','track')
    tap('KeyB');ck('bike');horizontal(10.8)
    down('ShiftRight');horizontal(15.8)
    down('ShiftLeft');up('ShiftRight');horizontal(15.8);up('ShiftLeft');horizontal(10.8)
    page.select_option('#jumpTo','main')
    tap('KeyB');down('ShiftLeft');tap('KeyF');ck('!bike&&fly&&!flyReady')
    ck("dom('location').textContent==='按住 Shift 冲刺'")
    tick(12);h(2.5);vertical(True);tap('KeyF');ck('!bike&&!fly')
    ck("!dom('location').textContent.includes('冲刺')")
    horizontal(9.4);up('ShiftLeft');horizontal(5.6)
    print('PASS preview bike 10.8/15.8, walk 5.6/9.4, holding through takeoff and landing')
    js("goPoint(-1.86,15.19,0)")
    ck("!canTakeOff(tp) && Number.isFinite(outdoorCeiling(tp.x,tp.z))")
    tap('KeyF');tick(12);ck("!fly&&!flyReady&&dom('location').textContent.includes('开阔处')");h(0)
    tap('KeyB');ck('bike');tap('KeyF');tick(12);ck("bike&&!fly&&!flyReady&&dom('location').textContent.includes('开阔处')");h(0)
    tap('KeyB');tick(15);ck("!bike&&!dom('location').textContent.includes('开阔处')")
    page.select_option('#jumpTo','@lab');tap('KeyF');tick(12);ck("indoor==='lab'&&!fly&&!flyReady")
    page.select_option('#jumpTo','main');ck('!indoor&&!flyReady&&!fly&&canTakeOff(tp)')
    print('PASS real main hall overhead shelter and indoor lab prevented takeoff')
    page.set_viewport_size({'width':740,'height':360})
    page.locator('#flyBtn').tap();tick(12);ck('flyReady&&!fly&&!dom("rise").hidden');h(0)
    page.locator('#flyBtn').tap();ck('!flyReady&&!fly')
    page.locator('#flyBtn').tap();page.locator('#rise').tap();tick(12);ck('fly&&!flyReady&&!pressed.Space');h(2.5)
    ck("!dom('location').textContent.includes('冲刺')")
    page.locator('#flyBtn').tap();h(0)
    page.locator('#flyBtn').tap();tap('KeyF');tick(12);h(2.5);tap('KeyF')
    page.locator('#flyBtn').tap();tap('Space');tick(12);h(2.5);tap('KeyF')
    print('PASS touch arm, cancel, tap rise, land, F and Space after arming')
    for dt in [10,25,50,100,150]:
        tap('KeyF');tick(1200//dt,dt);h(2.5);tap('KeyF');h(0)
    tap('KeyF');tick(10)
    down('KeyW');down('ShiftLeft');tick(8,155);up('ShiftLeft');up('KeyW')
    ck("fly && tp.z>19 && tp.z<20.5 && !Number.isFinite(outdoorCeiling(tp.x,tp.z))")
    tap('KeyF');ck("!fly && !dom('location').textContent.includes('冲刺')")
    assert not errors,errors
    print('PASS 10/25/50/100/150ms frames independent of rendering')


def main():
    with TemporaryDirectory() as tmp, sync_playwright() as driver:
        file=build.build(dest=Path(tmp)/'street.html',street=True)
        text=file.read_text()
        source=next(line for line in text.splitlines() if line.startswith('const renderer=new T.WebGLRenderer('))
        text=text.replace(source,"""const renderer={info:{render:{calls:0,triangles:0}},
            capabilities:{maxTextureSize:8192,getMaxAnisotropy:()=>4},setSize(w,h){screenCanvas.width=w;screenCanvas.height=h},
            setPixelRatio(){}};""")
        assert text.count("actualRender(dt);requestAnimationFrame(tryStep)")==1
        text=text.replace("actualRender(dt);requestAnimationFrame(tryStep)","void 0")
        text=text.replace("window.previewReady=true","window.streetCheck=s=>eval(s);window.previewReady=true")
        file.write_text(text)
        host,url=view.local_preview(file)
        browser=view.launch(driver,'cpu')
        try:
            page=browser.new_page(viewport={'width':1152,'height':704},has_touch=True)
            run(page,url)
        finally:
            browser.close()
            host.shutdown()
            host.server_close()


if __name__ == "__main__":
    main()
