"""Run the complete four-person interaction in the actual game menus.

    python -B tests/dorm_reunion.py
    python -B tests/dorm_reunion.py --webgl --captures ./review/reunion

Four isolated Chromium contexts join a temporary loopback world. Only the
first needs to draw the campus. The three other clients load the same game
with unrelated outdoor meshes and rendering omitted. The private hooks below
skip onboarding, step the render clock, and expose a few test observations.
No outside service or user database is used.
"""

import argparse
import contextlib
from pathlib import Path
import re
import shutil
import sys
import tempfile
import threading

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import build
import room
import view


PROBE = """
window.reunion={
 boot(n){
  const character=['midolan','gentian','reen','qinghe'][n];
  Object.assign(profile,savedCharacter({character}),{enrolled:true,arrived:true,audio:false,
    name:CampusCast.get(character).name,third:CampusCast.isGuest(character),major:'工程力学',
    quality:1,scale:1,autoQuality:false,showCompass:false});
  renderScale=1;quality=1;joinCampus=false;
  enterGame('resume');setLighting(0);season=2;
  dom('tutorial').hidden=true;dom('landmark').hidden=true;
  setInterval(()=>{roomiesUI.tick(.13);refreshCommunity();net.update(localAvatar(),.129)},129);
 },
 open:()=>openPage('dorm'),connect:()=>net.connect(),state:()=>net.social().dorm,
 indoor:()=>indoor,peers:()=>net.peers(),pose:()=>localAvatar(),photo:()=>profile.photographs,
 id:()=>net.status().id,panel:()=>panelKey,
 seesSelf:()=>profile.third&&walker.third&&walkingView(),
 inDorm(id){
  return net.social().people.some(p=>p.id===id&&p.area==='学生宿舍'&&p.activity==='在宿舍');
 },
 near(id){
  const other=net.peers().find(p=>p.id===id);
  return !!other&&other.room===myRoomId()&&Math.hypot(other.x-walker.x,other.z-walker.z)<3&&passable(walker.x,walker.z,.3,walker.floor)
    &&(indoor!=='dorm'||rooms.dorm.contains(walker.x,walker.z));
 },
 atLake(){
  const s=stop('lake'),p=profile.last;
  return !indoor&&!mode&&walker.third===profile.third&&Math.hypot(p.x-s.x,p.z-s.z)<6;
 },
 visual:()=>rooms.dorm.visual,chat:()=>chatHistory.length,
 outsideHome(){
  const s=stop('xibed'),p=localAvatar();
  return Math.hypot(p.x-s.x,p.z-s.z)<6;
 },
 hillside(){
  // Walk-level reference by the two mushroom seats north of the entrance.
  walker.third=false;profile.fov=64;
  placeWalker(-404.428,-209.922,Math.atan2(2.288,-9.098),.085);
  // Normal HUD refresh is paused in this harness. Hide the door prompt
  // when taking the last reference frame at a different location.
  dom('hud').hidden=true;
  this.draw();
  return passable(walker.x,walker.z,.31);
 },
 draw(){
  resize();elapsed+=.36;
  for(const id of ['tutorial','landmark','messages'])dom(id).hidden=true;
  renderWalk(.07,true);
  return {active:mode?.kind,peers:net.peers().length,calls:renderer.info.render.calls};
 }
};
"""


def without_campus(page):
    beginning = page.index(" await progress(.05,'铺开凌水地图')")
    # Keep the actual sign preparation paired with drawSigns even when
    # the fixture omits the outdoor models on either side of it.
    signs = page.index(" const paintedSigns=warmSigns();", beginning)
    groves = page.index(" await createGroves(", signs)
    commit = page.index(" await commitGeometry(", groves)
    residents = page.index(" await progress(.82,", commit)
    ready = page.index(" finished=true;", residents)
    source = (page[:beginning] + "wedding={x:0,z:0,pose(){}};rooms={dorm:buildDormRoom(B)};\n"
              + page[signs:groves] + page[commit:residents]
              + "avatars=buildAvatars(B);cats=buildCats(B,catSpots=[]);\n"
              + page[ready:])
    renderer = """const renderer={
        capabilities:{maxTextureSize:4096,getMaxAnisotropy(){return 4}},
        setPixelRatio(){},setSize(){},setRenderTarget(){},render(){scene.updateMatrixWorld()},
        info:{render:{calls:0,triangles:0}}};"""
    result, count = re.subn(r"const renderer=new T\.WebGLRenderer.*?;", renderer, source, count=1)
    assert count == 1
    # The first walk frame now draws on arrival. No exterior ground mask
    # exists in this dorm-only harness. Keep real grass in the WebGL run.
    return result.replace('renderScale=1;quality=1;joinCampus=false;',
                          'visualOptions.meadows=false;renderScale=1;quality=1;joinCampus=false;')


@contextlib.contextmanager
def server(webgl, glm=False):
    with tempfile.TemporaryDirectory() as folder:
        file = build.build(False, dest=Path(folder) / room.PAGE)
        source = file.read_text(encoding="utf-8")
        assert source.count("startCampus().catch(") == 1
        # The test advances the scene manually. Asynchronous production entry
        # is covered by entry_hd.py on an unmodified distribution.
        source = source.replace('const enabled=!!(gl&&gl.fenceSync&&renderer.compile);', 'const enabled=false;')
        source = source.replace("requestAnimationFrame(sceneLoop)", "void 0")
        probe=PROBE
        if glm:
            probe=probe.replace("['midolan','gentian','reen','qinghe']", "['glm','gentian','reen','qinghe']")
            probe=probe.replace("connect:()=>net.connect()", "connect:async()=>{if(!await Glm.load())throw Error('GLM');return net.connect()}")
        source = source.replace("startCampus().catch(", probe + "\nstartCampus().catch(")
        file.write_text(source if webgl else without_campus(source), encoding="utf-8")
        with room.CampusRoom(file, public_world=True, modules=("dorm",)) as host:
            runner = threading.Thread(target=host.serve_forever, args=(.04,), daemon=True)
            runner.start()
            try:
                yield host
            finally:
                host.shutdown()
                runner.join(2)


def connect(browser, host, index, errors, webgl):
    page = browser.new_context(viewport=dict(width=920, height=570)).new_page()
    page.set_default_timeout(120000 if webgl else 30000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    if index and webgl:
        def substitute(route):
            if route.request.resource_type != "document":
                route.continue_()
                return
            response = route.fetch()
            route.fulfill(response=response, body=without_campus(response.text()))
        page.route("**/*", substitute)
    page.goto(host.url)
    page.wait_for_function("window.gameStarted||!document.querySelector('#fatal').hidden")
    assert page.evaluate("!!window.gameStarted"), (index, page.locator("#fatalReason").text_content(), errors)
    page.evaluate("n=>reunion.boot(n)", index)
    assert page.evaluate("reunion.connect()")["ok"]
    page.wait_for_function("!!reunion.state()")
    page.evaluate("reunion.open()")
    return page


def click(page, action, value=None):
    selector = f'button[data-act="dorm-{action}"]'
    if value is not None:
        selector += f'[data-val="{value}"]'
    page.locator(selector).first.click(timeout=30000)


def exercise(pages, webgl, captures):
    host = pages[0]

    def shot(label):
        result = host.evaluate("reunion.draw()")
        assert result["active"] == "dorm" and result["peers"] == 3, result
        if webgl:
            assert result["calls"] > 0
        if captures:
            host.screenshot(path=captures / (label + ".jpg"), type="jpeg", quality=95)

    click(host, "create")
    host.wait_for_function("!!reunion.state().home")
    code = host.evaluate("reunion.state().home.code")
    for i, page in enumerate(pages[1:], 1):
        page.locator("#rm-code").fill(code)
        click(page, "desire", i)
        click(page, "request")
        host.wait_for_function("reunion.state().inbox.length===1")
        click(host, "tab", "inbox")
        click(host, "accept")
        page.wait_for_function("!!reunion.state().home")
    for i, page in enumerate(pages):
        click(page, "tab", "room")
        click(page, "enter")
        page.wait_for_function("reunion.indoor()==='dorm'")
        assert page.evaluate("reunion.seesSelf()") == (i < 3)
        page.evaluate("reunion.open()")
    click(host, "tab", "store")
    for key, item in (("chair", "fern"), ("gift", "plant"), ("rug", "reed"),
                      ("curtain", "wave"), ("lighting", "evening")):
        click(host, "class", key)
        click(host, "decide", key + "." + item)
        click(host, "place", key + "." + item)
    pages[-1].wait_for_function("reunion.visual().decor.lighting==='evening'")
    for page in pages:
        click(page, "tab", "room")
        click(page, "sit")
        page.wait_for_function("reunion.pose().action==='sit'")
        click(page, "turn")
    host.wait_for_function("reunion.state().home.reunions===1 && reunion.peers().length===3 &&"
                           "reunion.visual().members.every(v=>v.turned) && reunion.peers().every(v=>v.action==='sit')")
    shot("reunion")
    host.set_viewport_size(dict(width=390, height=820))
    shot("reunion-tall")
    if webgl:
        click(host, "snap")
        host.wait_for_function("reunion.photo()>=1")
    click(host, "chat")
    host.wait_for_function("!document.querySelector('#chatBox').hidden")
    host.locator("#say").fill("毕业了，回来看看。")
    host.keyboard.press("Enter")
    pages[-1].wait_for_function("reunion.chat()>=1")
    assert host.evaluate("reunion.pose().action==='sit'")
    host.keyboard.press("Escape")
    host.wait_for_function("document.querySelector('#chatBox').hidden")
    host.set_viewport_size(dict(width=848, height=494))
    # Looking at destinations must not release the chair or change the view.
    host.keyboard.press("m")
    host.wait_for_function("reunion.panel()==='map'")
    host.keyboard.press("Escape")
    click(host, "online")
    host.wait_for_function("reunion.panel()==='online'")
    host.keyboard.press("Escape")
    assert host.evaluate("reunion.pose().action==='sit' && reunion.state().seat===0")
    click(host, "shop")
    for key, item in (("frame", "portrait"), ("poster", "statics"), ("duvet", "berry")):
        click(host, "class", key)
        click(host, "preview", key + "." + item)
        shot(key)
        click(host, "shop")
    click(host, "tab", "room")
    click(host, "outside")
    host.wait_for_function("!reunion.indoor() && !reunion.state().active")
    assert host.evaluate("reunion.outsideHome()")
    travel(pages, captures)
    if webgl and captures:
        assert host.evaluate("reunion.hillside()")
        host.screenshot(path=captures / "hillside.jpg", type="jpeg", quality=95)


def travel(pages, captures):
    host, friend = pages[:2]
    uid = friend.evaluate("reunion.id()")
    destination = host.evaluate("reunion.id()")

    def meet(page, target):
        page.locator(f'#page [data-act="meet"][data-val="{target}"]').first.click()
        page.wait_for_function("id=>!reunion.panel() && reunion.near(id)", arg=target)
        assert page.evaluate("reunion.seesSelf()"), "no third-person camera clearance on arrival"

    # Arrival at the exact same template must go through room admission.
    host.keyboard.press("o")
    meet(host, uid)
    host.wait_for_function("reunion.state().active==='home'")
    host.evaluate("reunion.open()")
    click(host, "sit")
    host.wait_for_function("reunion.state().seat===0")
    click(host, "travel")
    host.locator('#placeList [data-val="lake"]').click()
    host.locator('#selection [data-act="teleport"]').click()
    host.wait_for_function("reunion.atLake() && !reunion.state().active && reunion.state().seat===-1")
    friend.wait_for_function("id=>!reunion.state().home.seats.includes(0) && !reunion.inDorm(id)", arg=destination)
    friend.keyboard.press("o")
    meet(friend, destination)
    friend.wait_for_function("!reunion.indoor() && !reunion.state().active && reunion.state().seat===-1")

    host.keyboard.press("m")
    host.locator('#placeList [data-val="xibed"]').click()
    host.locator('#selection [data-act="mapDoor"]').click()
    host.wait_for_function("reunion.indoor()==='dorm' && reunion.state().active==='home'")
    assert host.evaluate("reunion.seesSelf()")
    # The sender has loaded the room. Wait for its first server-published
    # position too, before attempting a second meeting from the lake.
    friend.wait_for_function("id=>reunion.inDorm(id)", arg=destination)
    friend.evaluate("reunion.open()")
    friend.wait_for_selector(f'.rm-bed[data-act="meet"][data-val="{destination}"]')
    if captures:
        friend.screenshot(path=captures / "roommate-travel.jpg", type="jpeg", quality=95)
    meet(friend, destination)
    assert friend.evaluate("reunion.indoor()==='dorm'")
    host.evaluate("reunion.open()")
    click(host, "travel")
    host.locator('#selection [data-act="teleport"][data-val="xibed"]').click()
    host.wait_for_function("!reunion.indoor() && !reunion.state().active && reunion.outsideHome()")
    print("PASS  desk map, cancel, release, campus rendezvous, map return and roommate teleport", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--webgl", action="store_true")
    parser.add_argument("--glm", action="store_true", help="Run the four-person reunion with GLM as host")
    parser.add_argument("--captures", type=Path)
    args = parser.parse_args()
    if args.captures:
        args.captures.mkdir(parents=True, exist_ok=True)
    with server(args.webgl,args.glm) as host, sync_playwright() as pw:
        browser = (view.launch(pw, "soft") if args.webgl else
                   pw.chromium.launch(executable_path=shutil.which("chromium"), headless=True,
                                      args=["--disable-gpu", "--disable-dev-shm-usage"]))
        errors = []
        try:
            pages = [connect(browser, host, i, errors, args.webgl) for i in range(4)]
            exercise(pages, args.webgl, args.captures)
            assert not errors, errors
        finally:
            browser.close()
    print("PASS  four residents, furniture, seated chat, reunion, two orientations and three previews")


if __name__ == "__main__":
    main()
