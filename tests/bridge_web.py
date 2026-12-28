"""Playwright integration of the bridge screen and four live Python clients.

Run from the project root using python -B tests/bridge_web.py [--campus] [--images DIR].
No WebGL scene, account, public port, network service or saved world is needed.
"""
from __future__ import annotations

import argparse
import contextlib
from pathlib import Path
import shutil
import sys
import tempfile
import threading

from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import room


def shell():
    src = ROOT / "src"
    styles = "\n".join((src / (name + ".css")).read_text(encoding="utf-8")
                       for name in ("base", "bridgegame"))
    scripts = "\n".join((src / (name + ".js")).read_text(encoding="utf-8")
                        for name in ("icons", "network", "bridgegame"))
    return """<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <style>""" + styles + """
    #page{width:min(790px,100%);height:min(740px,100%);background:var(--paper);padding:30px 34px;margin:auto;overflow:auto}
    @media(max-width:660px){#page{padding:18px}}</style>
    <div id="page"></div><script>""" + scripts + """
    const alerts=[],profile={extras:{},still:false},seen=new Set();
    const toast=(s)=>alerts.push(s),points=n=>profile.kp=(profile.kp||0)+n;
    const saveProgress=()=>{},soundCue=()=>{},collect=(k,v)=>!seen.has(v)&&!!seen.add(v);
    const net=createCampusNetwork(trussUI.onStatus,()=>{},trussUI.onEvent);
    const me={name:'桥手甲',room:'lab',x:5100,y:0,z:4,yaw:0,action:'idle',color:2};
    const page=document.querySelector('#page');
    function reopen(){trussUI.unmount();page.innerHTML=trussUI.page();trussUI.mount()}
    page.onclick=e=>{const b=e.target.closest('button');if(b&&!b.disabled)trussUI.action(b.dataset.act,b.dataset.val,b)};
    window.onkeydown=e=>{if(!e.target.closest('select,input')&&trussUI.keydown(e))e.preventDefault()};
    reopen();
    setInterval(()=>{trussUI.tick(.05);net.update(me,.05)},50);
    </script>"""


def campus_shell(page):
    """Use a private production build, skipping only the 3-D startup and intro.

    Exercise the real handbook, keyboard routing, player card, award and save
    logic, full stylesheet cascade and social dispatch on all four clients.
    The two instrumentation hooks apply exclusively to this temporary file.
    """
    import build
    build.build(False, dest=page)
    original = page.read_text(encoding="utf-8")
    renderer = next(line for line in original.splitlines()
                    if line.startswith("const renderer=new T.WebGLRenderer("))
    startup = next(line for line in original.splitlines() if line.startswith("startCampus().catch("))
    clean = original.replace(renderer, "const renderer={capabilities:{maxTextureSize:8192,"
                                       "getMaxAnisotropy:()=>16},setSize(){},setPixelRatio(){}};", 1)
    return clean.replace(startup, """
      prepareStationery();profile.audio=false;profile.name='新生';profile.enrolled=true;profile.arrived=true;
      activeScene='walk';bindCampusEvents();window.campusConnect();
      dom('prologue').hidden=true;dom('prologue').style.display='none';
      window.profile=profile;window.page=dom('page');window.reopen=()=>openPage('bridgegame');
      window.net=net;window.me=profile;window.alerts=[];
      // Room metadata is normally installed by the skipped 3-D build.
      rooms={lab:{}};indoor='lab';roomOrigin='lab';walker.x=5100;walker.z=4;walker.y=0;
      scanActivities();
      const start=Array.from(dom('also').querySelectorAll('button')).find(e=>e.textContent.includes('连理造桥赛'));
      if(!start)throw Error('Bridge activity missing in the mechanics lab');
      start.click();
      if(!dom('trussPlay'))throw Error('Bridge action failed in the mechanics lab');
      openPage('school');
      dom('page').querySelector('button[data-act="page"][data-val="bridgegame"]').click();
      if(!dom('trussPlay'))throw Error('Bridge action failed in the handbook');
      setInterval(()=>{trussUI.tick(.05);net.update(localAvatar(),.05)},50);
    """, 1)


@contextlib.contextmanager
def local_host(campus=False):
    with tempfile.TemporaryDirectory(prefix="dut-bridge-") as base:
        page = Path(base) / room.PAGE
        page.write_text(campus_shell(page) if campus else shell(), encoding="utf-8")
        with room.CampusRoom(page, public_world=True, modules=("bridge",)) as host:
            thread = threading.Thread(target=host.serve_forever, kwargs={"poll_interval": .05}, daemon=True)
            thread.start()
            try:
                yield host
            finally:
                host.shutdown()
                thread.join(2)


def button(page, name, val=None):
    selector = f'button[data-act="bridgegame-{name}"]'
    if val is not None:
        selector += f'[data-val="{val}"]'
    return page.locator(selector).first


def click(page, name, val=None):
    button(page, name, val).click()


def choose(page, field, value):
    page.locator(f'select[data-trg="{field}"]').select_option(str(value))


def read(page):
    return page.locator(".trg-result").inner_text()


def point(page, i):
    box = page.locator(".trg-stage canvas").bounding_box()
    u = min(box["width"] * .0678, box["height"] * .137)
    return (box["x"] + box["width"] / 2 + (i % 7 - 3) * 2 * u,
            box["y"] + box["height"] * .736 - i // 7 * 2 * u)


def offline(p, shot):
    assert "结构稳定" in read(p)
    shot(p, "start")
    choose(p, "preset", "blank")
    assert "结构会晃动" in read(p) and button(p, "load", 5).is_disabled()
    for i in (0, 7):
        p.mouse.click(*point(p, i))
    assert p.evaluate("profile.extras.bridgegame.layout") == [[0, 7, 1]]
    p.mouse.move(*point(p, 7))
    p.mouse.down()
    p.mouse.move(*point(p, 1), steps=4)
    p.mouse.up()
    assert p.evaluate("profile.extras.bridgegame.layout") == [[0, 7, 1], [1, 7, 1]]
    click(p, "undo")
    p.keyboard.press("1")
    p.keyboard.press("h")
    p.keyboard.press("b")
    assert p.evaluate("profile.extras.bridgegame.layout")[1] == [1, 7, 0]
    click(p, "tube", -1)
    click(p, "tools")
    click(p, "pin", 7)
    click(p, "pin", 1)
    assert p.evaluate("profile.extras.bridgegame.layout") == [[0, 7, 1]]
    click(p, "tools")
    click(p, "tube", 1)
    choose(p, "preset", "pratt")
    choose(p, "case", 1)
    click(p, "load", 5)
    assert button(p, "undo").is_disabled() and p.locator('[data-trg="case"]').is_disabled()
    click(p, "unload")
    choose(p, "case", 0)
    for _ in range(5):
        click(p, "load", 20)
    shot(p, "loaded")
    click(p, "auto")
    p.wait_for_function("() => !!document.querySelector('.trg-log')")
    assert "138.73" in read(p) and p.evaluate("profile.kp") == 6
    p.wait_for_timeout(1450)
    shot(p, "failure")
    p.wait_for_timeout(2350)
    shot(p, "collapsed")
    click(p, "replay")
    p.locator(".trg-log summary").click()
    p.wait_for_function("()=>document.querySelector('.trg-curve').getBoundingClientRect().bottom<innerHeight")
    assert p.locator(".trg-curve text").count() >= 5
    shot(p, "failure_log")
    click(p, "findbar")
    assert "J–K" in read(p) and "屈服上限" in read(p) and "138.73" in read(p)
    shot(p, "locate")
    click(p, "deselect")
    assert "极限" in read(p)
    click(p, "unload")
    choose(p, "preset", "ridge")
    choose(p, "case", 2)
    p.evaluate("reopen()")
    assert p.evaluate("profile.extras.bridgegame.case") == 2
    click(p, "tab", "rank")
    click(p, "best", 0)
    assert p.evaluate("profile.extras.bridgegame.case") == 0
    assert len(p.evaluate("profile.extras.bridgegame.layout")) == 19
    click(p, "tab", "crew")
    assert button(p, "online").is_visible()
    click(p, "tab", "studio")
    for w in (320, 375, 494, 537, 670, 790):
        p.set_viewport_size({"width": w, "height": 750})
        assert p.evaluate("page.scrollWidth<=page.clientWidth+1"), w
        if w == 375:
            shot(p, "phone")
    print("PASS  Offline add/drag/replace, method input, undo, cases, load lock, progressive failure, award, best, mobile")


def mobile_touch(browser, url, shot):
    p = browser.new_page(viewport={"width": 740, "height": 360}, is_mobile=True,
                         has_touch=True, device_scale_factor=2)
    p.goto(url)
    p.evaluate("profile.still=true")
    choose(p, "preset", "blank")
    p.locator(".trg-stage canvas").evaluate("el=>el.scrollIntoView({block:'center'})")
    for i in (0, 7):
        p.touchscreen.tap(*point(p, i))
    assert p.evaluate("profile.extras.bridgegame.layout") == [[0, 7, 1]]
    choose(p, "preset", "ridge")
    for _ in range(8):
        button(p, "load", 20).tap()
    assert "已断 2 杆" in read(p) and "极限" not in read(p)
    button(p, "load", 5).tap()
    assert "162.47" in read(p) and "慢放" in read(p)
    p.locator(".trg-log summary").tap()
    p.wait_for_function("()=>document.querySelector('.trg-curve').getBoundingClientRect().top<innerHeight")
    assert "6.16" in p.locator(".trg-curve").inner_text()
    assert p.evaluate("page.scrollWidth<=page.clientWidth+1")
    shot(p, "touch_log")
    button(p, "findbar").tap()
    assert "屈曲上限" in read(p) and "156.31" in read(p)
    shot(p, "touch_locate")
    p.close()
    print("PASS  Touch at 2× density, staged partial failure, still mode, load-displacement chart")


def verify_room(pages, shot):
    for i, p in enumerate(pages):
        p.evaluate("""i=>{me.name='桥手'+'甲乙丙丁'[i];net.connect(net.invite())}""", i)
        p.wait_for_function("()=>net.social().enabled&&net.social().bridge")
    for p in pages:
        p.wait_for_function("()=>net.social().total===4")
        click(p, "tab", "crew")
    lead, second, third, fourth = pages
    click(lead, "create")
    lead.wait_for_function("()=>!!net.social().bridge.room")
    code = lead.evaluate("net.social().bridge.room.code")
    for i, p in enumerate(pages[1:], 2):
        p.fill("#trgCode", code)
        if i==3:
            p.keyboard.press("Enter")
        else:
            click(p, "join")
        p.wait_for_function("n=>net.social().bridge.room?.members?.length===n", arg=i)
    for p in pages:
        p.wait_for_function("()=>document.querySelectorAll('.trg-roster span').length===4")
    shot(lead, "crew")
    click(second, "tube", 0)
    click(second, "tools")
    click(second, "pin", 0)
    click(second, "pin", 7)
    for p in pages:
        p.wait_for_function("()=>net.social().bridge.room?.layout.some(e=>e[0]===0&&e[1]===7&&e[2]===0)")
    assert button(third, "undo").is_disabled()
    click(second, "undo")
    for p in pages:
        p.wait_for_function("()=>net.social().bridge.room?.layout.some(e=>e[0]===0&&e[1]===7&&e[2]===1)")
    choose(lead, "preset", "ridge")
    for p in pages:
        p.wait_for_function("()=>net.social().bridge.room?.layout.length===24")
    click(third, "load", 5)
    for p in pages:
        p.wait_for_function("()=>net.social().bridge.room?.p===5")
    click(fourth, "auto")
    for p in pages:
        p.wait_for_function("()=>!!net.social().bridge.room?.score", timeout=23000)
        assert "162.47" in read(p), read(p)
        assert p.evaluate("profile.kp") == 6
        assert len(p.evaluate("net.social().bridge.scores")) == 4
        assert p.evaluate("net.social().bridge.scores.every(s=>s.rank===1)")
        assert code not in str(p.evaluate("profile.extras"))
    click(fourth, "tab", "rank")
    shot(fourth, "scores")
    click(fourth, "match")
    assert "同时失稳" in fourth.locator(".trg-match").inner_text()
    assert "荷载、用钢均相同" in fourth.locator(".trg-match").inner_text()
    assert lead.locator(".trg-match").count() == 0
    click(lead, "unload")
    choose(lead, "preset", "pratt")
    fourth.wait_for_function("()=>net.social().bridge.room.layout.length===19")
    for step in range(1, 8):
        click(lead, "load", 20)
        lead.wait_for_function("n=>net.social().bridge.room.p===n", arg=20 * step)
    fourth.wait_for_function("()=>document.querySelector('.trg-match').innerText.includes('本桥先倒')")
    records = fourth.locator(".trg-match").inner_text()
    assert "162.47" in records and "138.726" in records
    loads = [float(row.split()[0]) for row in fourth.locator(".trg-match b").all_text_contents()]
    assert f"少撑 {loads[1]-loads[0]:.3f} kN" in records
    assert fourth.evaluate("profile.kp") == 6
    assert fourth.evaluate("page.scrollWidth<=page.clientWidth+1")
    fourth.locator(".trg-match").scroll_into_view_if_needed()
    shot(fourth, "comparison")
    click(fourth, "endmatch")
    assert fourth.locator(".trg-match").count() == 0
    print("PASS  Private friend challenge against a selected record, tied and earlier failure, no duplicate award")
    click(lead, "tab", "crew")
    shot(lead, "people")
    click(lead, "leave")
    second.wait_for_function("()=>net.social().bridge.room?.lead&&net.social().bridge.room.members.length===3")
    lead.wait_for_function("()=>net.social().bridge.room===null")
    verify_duel(second, third, lead, fourth, shot)
    for p in pages:
        p.evaluate("net.disconnect()")
    print("PASS  Four distinct browser identities, crew code, synchronized design, load, auto, scores, succession, local privacy")


def verify_duel(host, partner, guest, mobile, shot):
    """Split the original team into two pairs with independent layouts."""
    click(host, "unload")
    host.wait_for_function("()=>net.social().bridge.room.p===0")
    click(mobile, "tab", "crew")
    click(mobile, "leave")
    mobile.wait_for_function("()=>net.social().bridge.room===null")
    click(guest, "tab", "studio")
    choose(guest, "preset", "ridge")
    click(guest, "tab", "crew")
    click(guest, "create")
    guest.wait_for_function("()=>net.social().bridge.room?.layout?.length===24")
    code = guest.evaluate("net.social().bridge.room.code")
    mobile.fill("#trgCode", code)
    click(mobile, "join")
    pages = (host, partner, guest, mobile)
    for p in pages:
        p.wait_for_function("()=>net.social().bridge.room?.members.length===2")
        assert p.evaluate("net.social().bridge.room.lead") == (p in (host, guest))
        assert p.evaluate("net.social().bridge.room.layout.length") == (19 if p in (host, partner) else 24)
    click(host, "tab", "crew")
    click(guest, "tab", "crew")
    shot(guest, "duel_setup")
    guest.set_viewport_size({"width": 320, "height": 710})
    assert guest.evaluate("page.scrollWidth<=page.clientWidth+1")
    shot(guest, "duel_setup_narrow")
    guest.set_viewport_size({"width": 790, "height": 740})
    click(host, "offer")
    host.wait_for_function("()=>net.social().bridge.room?.duel?.phase==='waiting'")
    partner.wait_for_function("()=>net.social().bridge.room?.duel?.phase==='waiting'")
    assert button(partner, "withdraw").count() == 0
    assert button(partner, "tube", 2).is_disabled()
    assert button(partner, "auto").count() == 0
    click(host, "withdraw")
    host.wait_for_function("()=>!net.social().bridge.room.duel")
    click(host, "offer")
    host.wait_for_function("()=>net.social().bridge.room?.duel?.phase==='waiting'")
    ticket = host.evaluate("net.social().bridge.room.duel.ticket")
    assert len(ticket) == 7 and ticket.startswith("T")
    assert ticket in host.locator(".trg-duel").inner_text()
    assert ticket not in str(guest.evaluate("net.social().bridge"))
    shot(host, "duel_offer")
    guest.fill("#trgTicket", ticket.lower())
    guest.keyboard.press("Enter")
    for p in pages:
        p.wait_for_function("()=>['countdown','running'].includes(net.social().bridge.room?.duel?.phase)")
        p.wait_for_function("()=>!!document.querySelector('.trg-tests .trg-duel')")
    shot(guest, "duel_count")
    for p in pages:
        p.wait_for_function("()=>net.social().bridge.room.duel.phase==='running'")
        assert p.evaluate("()=>{let r=net.social().bridge.room;return r.duel.n===r.p*1000}")
        assert button(p, "unload").count() == 0
    guest.wait_for_function("()=>net.social().bridge.room.p>=60")
    shot(guest, "duel_running")
    mobile.wait_for_function("()=>net.social().bridge.room.duel.failed&&net.social().bridge.room.duel.phase==='running'",
                             timeout=18000)
    assert mobile.evaluate("net.social().bridge.room.duel.n===138726")
    assert not mobile.evaluate("net.social().bridge.room.score")
    shot(mobile, "duel_first")
    for p in pages:
        p.wait_for_function("()=>net.social().bridge.room.duel.phase==='finished'", timeout=13000)
        p.wait_for_function("()=>document.querySelector('.trg-duel')?.innerText.includes('23.747')")
        summary = p.locator(".trg-duel").inner_text()
        assert ("对方胜出" if p in (host, partner) else "本队胜出") in summary, summary
        assert "162.473" in summary and "138.726" in summary
        assert p.evaluate("profile.kp") == 6
        assert p.evaluate("page.scrollWidth<=page.clientWidth+1")
        assert ticket not in str(p.evaluate("profile.extras"))
        assert ticket not in str(p.evaluate("net.social().bridge.room.duel"))
    shot(host, "duel_host")
    shot(guest, "duel_winner")
    shot(mobile, "duel_winner_mobile")
    click(mobile, "unload")
    guest.wait_for_function("()=>!net.social().bridge.room.duel&&net.social().bridge.room.p===0")
    assert host.evaluate("net.social().bridge.room.duel.n===162473")
    guest.wait_for_selector('button[data-act="bridgegame-load"]:enabled')
    assert button(guest, "load", 20).is_enabled()
    print("PASS  Live 2 vs 2, separate codes, withdraw, synchronized server increments, separate failures and result")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--images", type=Path)
    parser.add_argument("--campus", action="store_true", help="Use the complete handbook and production save system")
    args = parser.parse_args()
    if args.images:
        args.images.mkdir(exist_ok=True, parents=True)

    def shot(p, filename):
        if args.images:
            p.screenshot(path=str(args.images / (filename + ".png")))

    with local_host(args.campus) as host, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium") or None,
                                     args=["--disable-gpu", "--disable-background-timer-throttling",
                                           "--disable-renderer-backgrounding"])
        pages, errors = [], []
        try:
            for i in range(4):
                page = browser.new_page(viewport={"width": 790 if i < 3 else 376, "height": 740})
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.set_default_timeout(12000)
                page.goto(host.url)
                pages.append(page)
                if not i:
                    offline(page, shot)
                    if args.campus:
                        page.reload()
                        assert page.evaluate("profile.kp===6&&profile.owned.includes('truss')")
                        click(page, "tab", "rank")
                        assert "138.73" in page.locator("#page").inner_text()
                        click(page, "tab", "studio")
                        print("PASS  Production lab and handbook actions, award and personal best after reload")
            mobile_touch(browser, host.url, shot)
            verify_room(pages, shot)
            assert not errors, errors
        except Exception:
            print("Browser errors", errors)
            for i, p in enumerate(pages):
                print("Player", i, p.evaluate("()=>[alerts,net.status(),net.social().bridge?.room?.v]"))
            raise
        finally:
            browser.close()


if __name__ == "__main__":
    main()
