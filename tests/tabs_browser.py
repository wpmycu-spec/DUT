"""Run two game documents in one real browser profile. No server identity or GPU.

The first page adjusts preferences via the visible controls. The next opens
with the changed context settings. A late pagehide must not undo advancement
saved by the first. Tests pointer lock and its embedded-browser fallback too.
"""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from session_browser import private_build, sync_playwright, view


def run(context, url):
    errors = []

    def open_tab():
        tab = context.new_page()
        tab.on('pageerror', lambda e: errors.append(str(e)))
        tab.goto(url, timeout=150000)
        tab.wait_for_function("window.gameStarted||!document.getElementById('fatal').hidden", timeout=240000)
        assert tab.evaluate("!!window.gameStarted"), (errors, tab.locator('#fatal').inner_text())
        return tab

    def js(tab, script):
        return tab.evaluate("script=>sessionEval(script)", script)

    def press(tab, act, value):
        tab.locator(f'#page button[data-act="{act}"][data-val="{value}"]').click()

    a = open_tab()
    a.keyboard.press('Tab')
    assert js(a, "document.activeElement.matches('#prologue button:focus-visible')&&screenCanvas.tabIndex===-1")
    assert js(a, "deviceBoot.maps===-1&&deviceBoot.aa")
    # Use the regular frame limiter, keeping every requestAnimationFrame
    # deadline. tickTest() clears it, masking stalls after a long title.
    js(a, """Object.assign(profile,{enrolled:true,name:'早八',audio:false,kp:5,rawLook:true,frames:24});
          applyQuality();for(let n=0;n<1920;n++)sceneStep(sessionTime+=1000/120);
          enterGame('direct');window.startStep=[walker.x,walker.z];""")
    a.keyboard.down('w')
    timing = js(a, """{let updates=0;
          for(let n=0;n<40;n++){
            const last=metrics.prev;sceneStep(sessionTime+=1000/120);
            if(last!==metrics.prev)updates++
          }
          [updates,Math.hypot(walker.x-startStep[0],walker.z-startStep[1])]
    }""")
    a.keyboard.up('w')
    assert 7 <= timing[0] <= 9 and 1 < timing[1] < 2, timing
    print('PASS 16 s on title at 120 Hz, 24 FPS cap, 1/3 s walking:', timing, flush=True)
    assert js(a, "activeScene==='walk'&&localSaves&&!!saveLease&&screenCanvas.tabIndex===0")
    a.mouse.click(495, 315)
    a.wait_for_function("sessionEval('freeMouse.active()')", timeout=10000)
    locked = js(a, "freeMouse.locked()")
    before = js(a, "[walker.yaw,walker.pitch]")
    # No held buttons. The first move can establish a fallback anchor.
    a.mouse.move(515, 308)
    a.mouse.move(536, 287)
    a.wait_for_function("p=>sessionEval('walker.yaw')!==p[0]&&sessionEval('walker.pitch')!==p[1]",
                        arg=before, timeout=12000)
    after = js(a, "[walker.yaw,walker.pitch]")
    assert after[0] > before[0] and after[1] > before[1], (before, after)
    # Chromium keeps the pointer coordinates fixed while the view turns.
    # Releasing a camera drag over a classmate must not open a profile.
    js(a, "window.realPick=pickStudent;window.picks=[];pickStudent=(x,y)=>picks.push([x,y]);void 0")
    a.mouse.down()
    a.mouse.move(583, 314, steps=3)
    a.mouse.move(536, 287, steps=3)
    a.mouse.up()
    assert js(a, "picks.length===0")
    a.mouse.down()
    a.mouse.up()
    assert js(a, "picks.length===1&&(!freeMouse.locked()||picks[0][0]===innerWidth/2)")
    js(a, "pickStudent=realPick;void 0")
    after = js(a, "[walker.yaw,walker.pitch]")
    a.keyboard.press('Escape')
    a.wait_for_function("!sessionEval('freeMouse.active()')")
    a.mouse.move(560, 270)
    assert js(a, "[walker.yaw,walker.pitch]") == after
    print('PASS button-free FPS mouse movement, Escape, lock granted:', locked, flush=True)

    # A free cursor must stay free when closing settings. Use the real
    # fullscreen request where available, including in headless Chromium.
    a.keyboard.press('Tab')
    assert js(a, "panelKey==='settings'&&!freeMouse.active()")
    js(a, "mobileHUD.fullscreen()")
    full = js(a, "!!document.fullscreenElement")
    if full:
        hint = a.locator('#fullscreenHint')
        hint.wait_for(state='visible', timeout=5000)
        text = hint.inner_text()
        assert 'Tab' in text and 'L' in text, text
    a.keyboard.press('Tab')
    assert js(a, "!panelKey&&!freeMouse.active()")

    a.keyboard.press('l')
    a.wait_for_function("sessionEval('freeMouse.active()')")
    a.keyboard.down('Tab')
    a.keyboard.down('Tab')  # autorepeat must neither close nor move focus
    a.keyboard.up('Tab')
    a.wait_for_function("!sessionEval('freeMouse.active()')")
    assert js(a, "panelKey==='settings'&&document.activeElement===dom('book')")
    assert js(a, "!!document.fullscreenElement") == full
    press(a, 'settingsTab', 'visual')
    press(a, 'settingsTab', 'controls')
    a.keyboard.press('Tab')
    assert js(a, "!panelKey")
    a.wait_for_function("sessionEval('freeMouse.active()')")
    assert js(a, "!!document.fullscreenElement") == full
    a.keyboard.press('l')
    a.wait_for_function("!sessionEval('freeMouse.active()')")
    if full:
        js(a, "document.exitFullscreen()")
        hint.wait_for(state='hidden', timeout=5000)
    print('PASS Tab toggles settings, restores prior mouse control, L releases, fullscreen:', full, flush=True)

    js(a, """{const status=net.status;
          try{net.status=()=>({...status(),online:true});openChat()}finally{net.status=status}}""")
    a.keyboard.press('Tab')
    assert js(a, "nowChatting&&!panelKey&&dom('chatBox').contains(document.activeElement)")
    js(a, "hideChat()")
    a.keyboard.press('m')
    a.keyboard.press('Tab')
    assert js(a, "panelKey==='map'&&dom('book').contains(document.activeElement)")
    a.keyboard.press('m')
    a.locator('#view').focus()
    a.keyboard.press('Tab')
    a.keyboard.press('Shift+Tab')
    assert js(a, "panelKey==='settings'&&document.activeElement.matches('#book button')")
    a.keyboard.press('Tab')
    assert js(a, "panelKey==='settings'&&document.activeElement.matches('#book button')")
    a.locator('#page input[data-tune="sensitivity"]').focus()
    a.keyboard.press('Tab')
    assert js(a, "panelKey==='settings'&&dom('book').contains(document.activeElement)"
                 "&&!document.activeElement.matches('[data-tune=sensitivity]')")
    press(a, 'settingsTab', 'help')
    press(a, 'capture', 'W')
    assert js(a, "captureKey==='W'")
    a.keyboard.press('Tab')
    assert js(a, "panelKey==='settings'&&!captureKey&&keyName('W')==='W'")
    print('PASS Tab navigation in chat, map, settings, inputs and key capture', flush=True)

    press(a, 'settingsTab', 'visual')
    press(a, 'textureTier', 0)
    press(a, 'deviceToggle', 'antiAlias')
    assert js(a, "devicePreferences().maps===0&&!devicePreferences().aa&&deviceBoot.maps===-1")
    assert js(a, "profile.kp===5&&JSON.parse(localStorage.getItem(SAVE_ID)).kp===5")
    js(a, "closePage();void 0")
    b = open_tab()
    assert js(b, "deviceBoot.maps===0&&textureTier===0&&!smoothEdges&&!rescueBoot")
    assert js(b, "profile.kp===5&&profile.name==='早八'")
    print('PASS context and texture preferences applied only on startup', flush=True)

    js(b, "enterGame('resume');tickTest()")
    js(a, "profile.kp=18;profile.name='西山同学';saveProgress()")
    b.wait_for_function("sessionEval('!!savePause')", polling=50)
    js(b, "profile.name='旧页';profile.kp=7;saveProgress()")
    assert js(b, "!localSaves&&!!savePause&&profile.kp===7")
    with b.expect_download() as exported:
        js(b, 'exportProgress()')
    copy = json.loads(exported.value.path().read_text(encoding='utf-8'))
    assert copy['name'] == '旧页' and copy['kp'] == 7
    assert not {'deviceBoot', 'aa', 'textureTier', 'maps', 'saveTab', 'saveLease'}.intersection(copy)
    b.close()
    a.bring_to_front()
    assert js(a, "localSaves&&JSON.parse(localStorage.getItem(SAVE_ID)).name==='西山同学'")
    assert js(a, "JSON.parse(localStorage.getItem(SAVE_ID)).kp===18")
    js(a, "dispatch('settings');void 0")
    press(a, 'settingsTab', 'visual')
    press(a, 'deviceDefault', '')
    assert js(a, "localStorage.getItem(hardwareKey)===null")
    print('PASS storage event, stale tab export, pagehide cannot roll back other tab, reset defaults')
    assert not errors, errors


if __name__ == '__main__':
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        file = Path(tmp) / 'same-device.html'
        private_build(file, False)
        server, url = view.local_preview(file)
        browser = view.launch(pw, 'cpu')
        try:
            context = browser.new_context(viewport={'width': 1024, 'height': 610}, accept_downloads=True)
            context.route('**/*', lambda r: r.continue_() if r.request.url.startswith((url, 'data:', 'blob:')) else r.abort())
            run(context, url)
        finally:
            browser.close()
            server.shutdown()
            server.server_close()
