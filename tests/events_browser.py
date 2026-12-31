"""Playwright tests for the calendar, minigames and two live student clients.

Run python -B tests/events_browser.py from the project root. The real movement
code runs against the terrain grid. This shell omits static buildings and GPU
drawing so the tests can use headless Chromium. No external server is needed.
"""
from datetime import datetime, timezone, timedelta
from pathlib import Path
import re
import shutil
import sys
import tempfile
import time
from types import SimpleNamespace
from unittest.mock import patch

from playwright.sync_api import sync_playwright
from network_world import room, server

ROOT = Path(__file__).resolve().parents[1]
SHELL = r"""
let activeScene='walk',panelKey='',indoor='',creator=null,period=2,season=1,sunSlot=0;
let elapsed=0,mirrorTime=0,shadowPreset=0,fovBase=62,concert=false;
const cats=null,guards=[],pluginList=[eventsUI],modulesUI={events:eventsUI};
const profile={moments:[],extras:{},name:'游客',pets:[],still:false,look:0,bindings:{W:'7'},
 fov:62,third:false,kp:0,walked:0,cycled:0,color:1,extra:0};
const net=createCampusNetwork(eventsUI.onStatus,()=>{},eventsUI.onEvent);
const setLighting=(p,slot=0)=>{period=p;sunSlot=slot}, playConcert=b=>concert=b;
let weather='rain';
const campusWeather={capture:()=>({weather}),restore:(s={})=>{weather=s.weather||'season'}};
const campusArea=()=>'', publicActivity=()=>'', wearTitle=()=>'';
const collect=(k,v)=>!profile[k].includes(v)&&!!profile[k].push(v);
const empty=()=>{};
const queueDraw=empty,toast=empty,soundCue=empty,showLandmark=empty,visitStop=empty,count=empty,saveProgress=empty;
const hideChat=empty,clearRoute=empty,resetActivity=empty,updateHUD=empty,guideBrief=empty;
let rewards=0;
const giftCoupons=n=>rewards+=n;
const sectionTop=(text,h,b)=>'<div class="spread page-heading"><h2>'+esc(h)+'</h2>'+b+'</div>';
function closePage(){eventsUI.unmount();dom('page').hidden=true;panelKey=''}
function openPage(id){
 panelKey=id;if(id!=='events')return;
 dom('page').hidden=false;dom('page').innerHTML=eventsUI.page();eventsUI.mount();
}
document.body.addEventListener('click',e=>{
 const el=e.target.closest('button');if(!el||el.disabled)return;
 eventsUI.action(el.dataset.act,el.dataset.val,el);
});
document.addEventListener('keydown',e=>eventsUI.keydown(e));
function frame(dt=.033){
 elapsed+=dt;eventsUI.tick(dt);net.update(localAvatar(),dt);
}
const baseline=scene.children.length,solidCount=solids.items.length,cellCount=solids.hash.size;
let fixedTime=0,origin=0;
function fixed(){
 // A virtual clock for solo practice only. Network clients run in real time.
 fixedTime=performance.now();
 origin=Date.now()-fixedTime;
 performance.now=()=>fixedTime;Date.now=()=>origin+fixedTime;
}
const step=dt=>{fixedTime+=dt*1000;frame(dt)};
window.qa={
 open:()=>openPage('events'),connect:()=>net.connect(),events:()=>net.social().events,
 pose:localAvatar,walk:(x,z)=>{placeWalker(x,z);frame()},
 empty:()=>scene.children.length===baseline&&!concert&&period===2&&sunSlot===0&&season===1&&weather==='rain'&&dom('ev-hud').hidden&&
  solids.items.length===solidCount&&solids.hash.size===cellCount,
 free:(x,z)=>passable(x,z),rewards:()=>rewards,
 setDate:iso=>{origin=Date.parse(iso)-fixedTime;frame()},
 stale:k=>eventsUI.action('events-join',k),
 done:k=>profile.moments.includes(k),step,fixed,
 hit:async()=>{
  for(let i=0;i<16;i++){
   step(i?1.25:2.5);
   if(!eventsUI.keydown({code:'KeyJ'}))throw Error('Beat input disabled');
   await Promise.resolve();
   frame();
  }
  step(1.3);
 },
 race:async(fps,fast)=>{
  pressed.add(mappedCode('Digit7'));sprintLock=fast;
  const dt=1/fps;
  for(let j=0;j<85*fps;j++){
   step(dt);travelSteps(dt);
   if(!pressed.has('KeyW')||document.querySelector('[data-act=events-again]'))break;
  }
  await Promise.resolve();step(.1);
  return [walker.x,walker.z,document.querySelector('.ev-hud-value').textContent];
 }
};
fitStreetGrades();eventsUI.initialize();openPage('events');
setInterval(()=>frame(.05),50);
"""


def game_shell():
    def src(name):
        return (ROOT / "src" / name).read_text(encoding="utf-8-sig")

    assets = ROOT / "assets"
    lib = (assets / "three.min.js").read_text(encoding="utf-8-sig")
    world = (assets / "world.json").read_text(encoding="utf-8-sig")
    files = ("core", "grading", "content", "avatar", "cycling", "icons", "bindings", "player", "network", "tours", "events")
    js = "\n".join(src(name + ".js") for name in files)
    script = "!" + lib + '\n;(()=>{"use strict";const WORLD=' + world + ";\n" + js + SHELL + "\n})();"
    styles = "".join(src(name + ".css") for name in ("base", "book", "events"))
    return """<!doctype html><meta charset="utf-8"><style>""" + styles + """
    #page{width:min(940px,100vw);height:96vh;overflow:auto;background:var(--paper)}
    </style><main id="page"></main><aside id="walkNote" hidden></aside><script>""" + re.sub(r"</script", r"<\\/script", script, flags=re.I) + "</script>"


def click(page, action, value=None):
    selector = f'button[data-act="events-{action}"]'
    if value is not None:
        selector += f'[data-val="{value}"]'
    page.locator(selector).first.click()


def start(p, key, live=False):
    p.evaluate("qa.open()")
    click(p, "select", key)
    # Entering an event travels to its venue. The real travel handler
    # should clear the previous walking guide before gameplay starts.
    p.evaluate("()=>{const el=document.querySelector('#walkNote');el.hidden=false;el.textContent='导览'}")
    click(p, "join" if live else "try", key)
    assert p.evaluate("()=>{const el=document.querySelector('#walkNote');return el.hidden&&!el.childNodes.length}")


def stop(p):
    click(p, "stop")
    assert p.evaluate("qa.empty()")


def solo(p):
    for width, height in [(320, 698), (395, 840), (740, 410), (1280, 850)]:
        p.set_viewport_size(dict(width=width, height=height))
        for key in ("fresh", "concert", "newyear"):
            click(p, "select", key)
            click(p, "month")
            assert p.evaluate("document.querySelector('#page').scrollWidth<=innerWidth+1"), (width, key)
            assert p.locator(".ev-week button").count() in (7, 28, 35, 42)
            if width <= 760:
                assert p.evaluate("""()=>{
                  const tag=document.querySelector('.ev-nav small');
                  tag.classList.add('ev-live');
                  const ok=getComputedStyle(tag).fontSize==='0px';
                  tag.classList.remove('ev-live');
                  return ok;
                }"""), (width, key)

    p.evaluate("qa.fixed()")
    start(p, "concert")
    p.evaluate("qa.hit()")
    assert "16 / 16" in p.locator("#ev-hud").inner_text()
    assert not p.evaluate("qa.done('concert')")
    stop(p)
    start(p, "newyear")
    click(p, "wish", 3)
    p.evaluate("qa.step(16)")
    assert "新年快乐" in p.locator("#ev-hud").inner_text()
    stop(p)
    for key in ("graduate", "fresh"):
        start(p, key)
        click(p, "collect")
        p.evaluate("qa.walk(-3,45);qa.step(.45)")
        if key == "graduate":
            click(p, "toss")
            assert p.evaluate("qa.pose().hatAway && qa.pose().costume==='graduate'")
            p.evaluate("qa.step(2.3)")
            assert p.evaluate("!qa.pose().hatAway")
        else:
            click(p, "club", 0)
            p.evaluate("qa.step(.5)")
            assert "光影社" in p.locator(".ev-hud-value").inner_text()
        assert not p.evaluate("k=>qa.done(k)", key)
        stop(p)
    for fps, fast in ((15, True), (30, True), (60, True), (30, False)):
        start(p, "climb")
        p.evaluate('qa.step(.15)')
        assert '按住 7' in p.locator('#ev-hud').inner_text()
        x, z, text = p.evaluate("args=>qa.race(...args)", [fps, fast])
        assert abs(x + 569) < 2 and z < -143.48 and "最佳" in text, (fps, x, z, text)
        stop(p)
    assert p.evaluate("qa.rewards()===0")
    print("PASS  Phone layout, concert beat, graduation, clubs, countdown, four bicycle runs, scenery cleanup.")


def calendar_edges(p):
    def at(value):
        p.evaluate("time=>qa.setDate(time)", value + "+08:00")

    def live(key):
        p.evaluate("qa.open()")
        click(p, "today")
        click(p, "select", key)
        click(p, "join", key)

    # The countdown cannot score a late entry after the Friday window closes.
    at("2027-01-01T23:59:58")
    live("climb")
    p.evaluate("qa.step(2.1);qa.stale('climb')")
    assert p.evaluate("qa.empty()&&!qa.done('climb')&&qa.rewards()===0")
    at("2027-12-31T23:59:57")
    live("newyear")
    assert p.evaluate("!qa.free(-3,41)&&qa.free(-3,63)")
    click(p, "wish", 0)
    p.evaluate("qa.step(4)")
    assert "2028 新年快乐" in p.locator("#ev-hud").inner_text()
    stop(p)
    at("2028-01-01T00:04:00")
    live("newyear")
    assert not p.locator("[data-act=events-wish]").count()
    click(p, "replay")
    assert p.evaluate("qa.rewards()===12")
    at("2028-01-01T00:15:00")
    assert p.evaluate("qa.empty()&&qa.free(-3,41)")
    p.evaluate("qa.open()")
    click(p, "select", "newyear")
    assert "已结束" in p.locator("#ev-when").inner_text()
    assert not p.locator("[data-act=events-join]").count()
    at("2028-02-29T20:59:58")
    live("concert")
    p.evaluate("qa.step(2.5)")
    assert p.evaluate("qa.empty()&&!qa.done('concert')&&qa.rewards()===12")
    at("2028-06-01T12:00:00")
    live("graduate")
    assert p.evaluate("!qa.free(-8.5,61)&&qa.free(-3,45)")
    click(p, "collect")
    stop(p)
    live("graduate")
    assert p.evaluate("qa.pose().costume==='graduate'")
    p.evaluate("qa.walk(-3,45);qa.step(.45)")
    click(p, "toss")
    stop(p)
    live("graduate")
    assert p.evaluate("qa.pose().z===45")
    click(p, "toss")
    assert p.evaluate("qa.rewards()===24&&qa.done('graduate')")
    at("2028-07-01T00:00:00")
    assert p.evaluate("qa.empty()&&qa.free(-8.5,61)&&!qa.pose().costume")
    at("2028-09-01T09:00:00")
    live("fresh")
    click(p, "collect")
    p.evaluate("qa.walk(-8,45);qa.step(.45)")
    click(p, "club", 0)
    assert p.evaluate("!qa.done('fresh')&&qa.rewards()===24")
    click(p, "club", 1)
    stop(p)
    live("fresh")
    assert p.evaluate("qa.pose().x===-8&&qa.rewards()===36")
    stop(p)
    print("PASS  Missed event, leap day, midnight return, second toss, saved club, collision and reward boundaries.")


def shared(p, q, host):
    for client in (p, q):
        assert client.evaluate("qa.connect()")["ok"]
        client.wait_for_function("qa.events()?.active?.snow")
        start(client, "snow", True)
        client.wait_for_selector('button[data-act="events-roll"]')
    assert p.evaluate("qa.pose().z") != q.evaluate("qa.pose().z")
    for turn in range(3):
        for client in (p, q):
            client.wait_for_timeout(480)
            client.keyboard.press("j")
    p.wait_for_function("qa.events().boards.snow?.aux===6")
    q.wait_for_function("qa.events().boards.snow?.aux===6")
    p.wait_for_timeout(900)
    click(p, "throw", 1)
    q.wait_for_function("qa.events().boards.snow.score===2")
    p.wait_for_function("qa.done('snow')")
    assert not q.evaluate("qa.done('snow')")
    for client in (p, q):
        stop(client)
    assert not host.social._errors
    print("PASS  Live host, team allocation, six shared snowballs, hit, leaderboard and award.")


def run():
    errors = []
    with tempfile.TemporaryDirectory() as folder, sync_playwright() as pw:
        path = Path(folder) / room.PAGE
        path.write_text(game_shell(), encoding="utf-8")
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"), args=["--disable-gpu"])

        def client(url):
            p = browser.new_context().new_page()
            p.set_default_timeout(12000)
            p.on("pageerror", lambda err: errors.append(str(err)))
            p.goto(url)
            p.wait_for_function("!!window.qa")
            return p

        try:
            with server(path, modules=("events",)) as host:
                solo_page = client(host.url)
                solo(solo_page)
                calendar_edges(solo_page)
                solo_page.context.close()
                # Only this plugin sees the simulated game calendar.
                plugin = host.social.extensions["events"]
                module = sys.modules["community_events"]
                start_time = datetime(2027, 12, 4, 10, tzinfo=timezone(timedelta(hours=8))).timestamp()
                base = time.monotonic()
                clock = lambda: start_time + time.monotonic() - base
                real_tick = plugin.tick
                with patch.object(module, "time", SimpleNamespace(time=clock)), \
                        patch.object(plugin, "tick", lambda _: real_tick(clock())):
                    shared(client(host.url), client(host.url), host)
        finally:
            browser.close()
            assert not errors, errors


if __name__ == "__main__":
    run()
