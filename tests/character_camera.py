"""Drag the dedicated camera with desktop and touch input.

python -B tests/character_camera.py [--webgl --output review/character-camera]
The test uses the real walk loop, a local page, and a deterministic frame clock.
"""
import argparse
import math
from pathlib import Path
from tempfile import TemporaryDirectory

from phone_touch import Touch
from session_browser import private_build, sync_playwright, view


def exercise(page, touch, output):
    t = Touch(page, None, False)
    js = t.js
    page.wait_for_function("window.gameStarted || !fatal.hidden", timeout=240000)
    assert page.locator("#fatal").is_hidden(), page.locator("#fatalReason").inner_text()
    t.run("""Object.assign(profile,savedCharacter({character:'gentian'}),{
        name:'镜头测试',arrived:true,enrolled:true,audio:false,
        third:true,still:false,quality:1,autoQuality:false,showTips:false});
        joinCampus=false;applyQuality();paintEntry()""")
    key = page.locator("#lookCamera")
    if touch:
        t.tap("#fastStart")
    else:
        page.locator("#fastStart").click()
    t.wait("activeScene==='walk'&&!metrics.turnPhone")
    t.run("""dispatch('teleport','main');chooseTravelView(true);
        arrivalHints.hide();season=1;setLighting(0);updateHUD(true)""")
    t.frame(2)

    def center(selector):
        x, y, w, h = t.box(selector)
        return x+w/2, y+h/2

    def tap():
        key.tap() if touch else key.click()
        t.frame(1)

    def pose():
        return js("[walker.x,walker.z,walker.yaw,walker.pitch,walker.facing,localAvatar().yaw]")

    def eye():
        return js("camera.position.toArray()")

    def shot(name):
        if not output:
            return
        assert js("""(()=>{
          window.testDraw=true;
          try{
            renderWalk(.016,true);
            const gl=renderer.getContext();gl.finish();
            return !gl.isContextLost()&&!gl.getError()&&renderer.info.render.calls>20
          }finally{window.testDraw=false}
        })()""")
        page.screenshot(path=output/(name+'.png'), timeout=180000)

    x, y = center("#lookCamera")
    start, rear = pose(), eye()
    width = page.viewport_size["width"]
    assert width-50 < x < width and 0 < y < 50, (x,y)
    assert key.evaluate("""button=>{
        const icon=button.querySelector('.ico'),css=getComputedStyle(button);
        const r=button.getBoundingClientRect(),s=document.getElementById('settings').getBoundingClientRect();
        return Math.min(r.width,r.height)>=44 && r.left>=s.right && Math.abs(r.top-s.top)<=3 &&
            icon.getBoundingClientRect().width<=17 && css.backgroundColor==='rgba(0, 0, 0, 0)' &&
            Number(css.opacity)>.4 && Number(css.opacity)<1;
    }""")
    camera_center = x,y
    if touch:
        # This is the uncut 844 x 390 phone viewport. Compare the two
        # thumb centres and check both visible discs and actual touch areas.
        jx, jy = center("#joystick")
        mx, my = center("#quickMenu")
        assert 115 <= jx <= 122 and 98 <= 390-jy <= 104, (jx, jy)
        sx, _ = center("#touchExtra [data-act=sprint]")
        _, hy = center("#touchExtra [data-act=hop]")
        assert abs(jx+(sx+mx)/2-844)<1 and abs(jy-(my+hy)/2)<1
        sizes = page.evaluate("""()=>['joystick','lookCamera','quickMenu'].map(id=>{
            const e=document.getElementById(id);
            return [e.offsetWidth,e.clientWidth]
        })""")
        assert sizes==[[82,70],[44,44],[48,38]], sizes
        t.drag([[(x-i*25,y-i*3)] for i in range(6)])
    else:
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x-175,y-18,steps=6)
        page.mouse.up()
    t.frame(8,40)
    side = eye()
    assert math.dist(rear,side)>2 and pose()==start, (rear,side,pose(),start)
    assert key.get_attribute("aria-pressed")=="true" and js("!mode&&!walker.inspection.held")
    assert js("avatars.actor('self')?.visible&&dom('reticle').hidden")
    # The CSS transition uses the browser clock, independently of tickTest.
    page.wait_for_function("""getComputedStyle(document.getElementById('lookCamera')).color
        === 'rgb(255, 225, 167)'""", timeout=4000)
    shot("touch-side" if touch else "mouse-side")
    t.frame(105,60)
    assert pose()==start and math.dist(side,eye())<.001, (pose(),start,eye(),side)
    tap()
    t.frame(8,50)
    assert pose()==start and math.dist(rear,eye())<.001 and js("!walker.inspection&&!dom('reticle').hidden")
    print("PASS side inspection, idle hold and tap to restore", "touch" if touch else "mouse", flush=True)

    # A first-person player can see their face without changing their
    # saved view, entering photo mode, or turning their network avatar.
    t.run("chooseTravelView(false);updateHUD(true)")
    t.frame(2)
    first = eye()
    tap()
    front = eye()
    assert js("!walker.third&&!profile.third&&!mode&&avatars.actor('self')?.visible")
    assert (front[0]-start[0])*math.sin(start[4])+(front[2]-start[1])*math.cos(start[4])>1
    if touch:
        shot("touch-front")
    tap()
    t.frame(8,50)
    assert math.dist(first,eye())<.001 and pose()==start
    print("PASS temporary external view, original first-person save and pose", flush=True)

    # A single key exits the temporary camera without hiding the HUD,
    # opening settings, or writing a new saved perspective.
    for shortcut in ("h","Escape"):
        tap()
        assert js("!!walker.inspection") and key.get_attribute("aria-keyshortcuts")=="H Escape"
        page.keyboard.down(shortcut)
        t.frame(8,50)
        page.keyboard.down(shortcut)  # auto-repeat after the return must be inert
        page.keyboard.up(shortcut)
        assert js("!walker.inspection&&!panelKey&&!displayOff&&!walker.third&&!profile.third")
        assert key.get_attribute("aria-pressed")=="false" and not key.get_attribute("aria-keyshortcuts")
        assert pose()==start and math.dist(first,eye())<.001

    if not touch:
        page.keyboard.press("h")
        assert js("displayOff")
        page.keyboard.press("h")
        page.keyboard.press("Escape")
        assert js("!displayOff&&panelKey==='settings'")
        page.keyboard.press("Escape")
        assert js("!panelKey")
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x-90,y+20,steps=5)
        assert js("walker.inspection.held")
        page.keyboard.press("Escape")
        page.mouse.move(x-105,y+24)
        page.mouse.up()
        t.frame(8,50)
        assert js("!walker.inspection&&!panelKey&&!displayOff&&!dom('lookCamera').classList.contains('dragging')")
        # Escape should still work while movement falls back to unlocked mouse input.
        t.run("profile.dynamicLook=true;screenCanvas.requestPointerLock=undefined")
        tap()
        t.run("freeMouse.acquire()")
        assert js("freeMouse.active()")
        page.keyboard.press("Escape")
        t.frame(8,50)
        assert js("!freeMouse.active()&&!walker.inspection&&!panelKey&&!displayOff")
        t.run("delete screenCanvas.requestPointerLock")
    print("PASS H/Escape close inspection only, original view restored", "touch" if touch else "mouse",flush=True)

    t.run("chooseTravelView(true);updateHUD(true)")
    if not touch:
        key.focus()
        page.keyboard.press("Enter")
        t.frame(1)
        assert js("!!walker.inspection")
        page.keyboard.down("w")
        t.frame(1,50)
        page.keyboard.up("w")
        assert js("walker.speed>.17")
        t.frame(58,50)
        assert js("walker.inspection.weight===1")
        t.frame(4,50)
        assert js("walker.inspection.weight>0&&walker.inspection.weight<1")
        t.frame(5,50)
        assert js("!walker.inspection")
        print("PASS keyboard activation and three seconds since the first step", flush=True)
        return

    # Keep steering while dragging. Holding the camera takes precedence
    # over the movement timer, even if the player has been moving for 4 s.
    t.run("walker.yaw=2.6;walker.facing=PI-2.6")
    jx, jy = center("#joystick")
    stick = (jx,jy-10)
    before = pose()
    t.event("touchStart",[(jx,jy)])
    try:
        t.event("touchMove",[stick])
        t.event("touchStart",[stick,(x,y)])
        t.event("touchMove",[stick,(x-110,y+14)])
        t.frame(80,50)
        assert js("walker.inspection.held&&walker.inspection.weight===1&&walker.speed>.17")
        assert pose()[2:4]==before[2:4] and math.dist(pose()[:2],before[:2])>1
    finally:
        t.event("touchEnd",[])
    assert js("!walker.inspection.held&&stick.pointer===null")
    t.event("touchStart",[(jx,jy)])
    try:
        t.event("touchMove",[stick])
        t.frame(59,50)
        assert js("walker.inspection.weight===1")
        t.frame(4,50)
        assert js("walker.inspection.weight>0&&walker.inspection.weight<1")
        t.frame(6,50)
        assert js("!walker.inspection&&walker.speed>.17")
    finally:
        t.event("touchEnd",[])
    t.frame(12,50)
    assert key.get_attribute("aria-pressed")=="false"
    print("PASS simultaneous joystick and camera, held drag and timed return", flush=True)

    t.run("profile.boolLeft=true;dispatch('teleport','main');changeTravel('bike');updateHUD(true)")
    x, y = center("#lookCamera")
    assert (x,y)==camera_center and js("walker.bike")
    start = pose()
    t.event("touchStart",[(x,y)])
    t.event("touchMove",[(x-120,y+16)])
    t.event("touchCancel",[])
    t.frame(8,40)
    assert js("walker.inspection&&!walker.inspection.held&&!mode&&walker.bike")
    assert pose()==start
    shot("touch-bike")
    t.tap("#quickMenu")
    assert not key.is_visible()
    t.tap("#quickMenu")
    tap()
    t.frame(9,50)
    assert js("!walker.inspection&&walker.bike")
    print("PASS mirrored controls, riding, cancellation and menu recovery", flush=True)

    # Handedness and the descent key must not move the inspection camera.
    t.run("profile.still=true;changeTravel('fly');updateHUD(true)")
    assert js("walker.flyReady&&!walker.bike")
    for left in ("true","false"):
        t.run(f"profile.boolLeft={left};updateHUD(true)")
        x, y = center("#lookCamera")
        dx, dy = center("#touchExtra [data-val=KeyC]")
        assert (x,y)==camera_center and dy-y>=48
        tap()
        assert js("walker.inspection&&!held('KeyC')")
        tap()
        assert js("!walker.inspection&&walker.flyReady")
    tap()
    t.run("dispatch('teleport','main');updateHUD(true)")
    assert js("!walker.inspection&&!walker.flyReady&&!dom('reticle').hidden")
    print("PASS flight controls, reduced motion and teleport reset", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--webgl",action="store_true")
    parser.add_argument("--output",type=Path)
    args = parser.parse_args()
    if args.output:
        args.output.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory() as directory, sync_playwright() as pw:
        file = Path(directory)/"camera.html"
        private_build(file,args.webgl)
        browser = view.launch(pw,"soft" if args.webgl else "cpu")
        server, url = view.local_preview(file)
        try:
            for touch in (True, False):
                w,h = (844,390) if touch else (1152,648)
                page = browser.new_page(viewport=dict(width=w,height=h),is_mobile=touch,has_touch=touch)
                errors = []
                page.on("pageerror",lambda e:errors.append(str(e)))
                page.route("**/*",lambda r:r.continue_() if r.request.url.startswith(
                    (url,"data:","blob:")) else r.abort())
                page.goto(url,timeout=160000)
                exercise(page,touch,args.output if args.webgl else None)
                assert not errors,errors
                page.close()
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__=="__main__":
    main()
