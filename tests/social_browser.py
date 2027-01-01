"""Two independent browsers in the same private, local copy of the full campus.

python -B tests/social_browser.py [--webgl] [--output DIRECTORY]

The desktop and phone use the same root URL, host and game. No matchmaking,
external requests or real accounts. Only the desktop paints WebGL when asked.
The session test helper lets us step the normal game clock on CPU-only hosts.
"""
from __future__ import annotations

import argparse
from contextlib import closing
import math
import os
from pathlib import Path
import shutil
import sqlite3
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

from network_world import room, server, wait
from session_browser import private_build


DESKTOP = "凌水听风"
PHONE = "杉间小满"
BIO = "愿每个周末都留一点时间给山海。"
SYMBOLS = """在主楼前！ΣM = 0，P·L³ / (48EI) ≤ 1，A & B，"大工" + '猫' 🐾👩‍🎓"""
REPORT = "本机双人验收，仅用于核对房主队列。"


def build(file, webgl):
    private_build(file,webgl)
    source=file.read_text(encoding="utf-8")
    if webgl:
        # Same game document for both clients. Avoid a second GPU renderer
        # on the narrow device. The scene, controls and avatar math are real.
        line=next(s for s in source.splitlines() if s.startswith("const renderer=new T.WebGLRenderer("))
        src=line.replace("const renderer=", """const renderer=window.skipDrawing?
          {info:{render:{calls:0,triangles:0}},capabilities:{maxTextureSize:8192,getMaxAnisotropy:()=>4},
           setSize(w,h){screenCanvas.width=w;screenCanvas.height=h},setPixelRatio(){}}:""")
        source=source.replace(line,src)
        # Only the final contact card needs a portrait. Avoid the wardrobe's
        # portrait work while the software renderer loads a large world.
        source=source.replace("function prepareStudio(){","function prepareStudio(){if(window.skipDrawing||!window.wantPortrait)return;")
    # Both viewfinders update the size of their backing canvas, even when
    # the test skips painting the 3D scene. Leave the actual renderer alone.
    old="window.sessionEval=code=>eval(code);"
    assert old in source
    source=source.replace(old,old+"renderer.setDrawingBufferSize??=((w,h)=>renderer.setSize(w,h));renderer.getPixelRatio??=()=>1;",1)
    file.write_text(source,encoding="utf-8")


def js(p, code):
    return p.evaluate("code=>window.sessionEval(code)",code)


def require(p, expression):
    assert js(p,"!!("+expression+")"),expression


def ready(p, expression, timeout=30000):
    p.wait_for_function("code=>!!window.sessionEval(code)",arg=expression,timeout=timeout)


def button(p, key, value=None, scope="#page"):
    selector='[data-act="'+key+'"]'
    if value is not None:
        selector+='[data-val="'+value+'"]'
    return p.locator(scope+" "+selector)


def click(p, key, value=None, scope="#page"):
    if scope=="#actionbar" and js(p,"touched"):
        p.locator("#quickMenu").tap()
    el=button(p,key,value,scope)
    if js(p,"touched"):
        el.tap()
    else:
        el.click()


def open_profile(p):
    p.locator("#toggleHudHeader").tap()
    click(p,"handbook",scope="#utilities")
    panel(p,"scenery")
    p.locator('#tabs button:not(.tab-head)[data-val=profile]').tap()


def panel(p,key):
    ready(p,"panelKey==='"+key+"'")


def choose(p,tab):
    click(p,"socialTab",tab,".soc-tabs")
    ready(p,"socialTab==='"+tab+"'")


def directory(p):
    if js(p,"nowChatting"):
        click(p,"chatClose",scope="#chatBox")
    key=js(p,"panelKey")
    if not key:
        if js(p,"touched"):
            click(p,"online",scope="#utilities")
        else:
            p.keyboard.press("o")
    elif key!="online":
        click(p,"page","online","#tabs")
    panel(p,"online")


def back(p):
    if js(p,"nowChatting"):
        click(p,"chatClose",scope="#chatBox")
    if js(p,"!!panelKey"):
        if js(p,"touched"):
            click(p,"close",scope="#book")
        else:
            p.keyboard.press("Escape")
    ready(p,"!panelKey&&!nowChatting")


def toggle(p, key, enabled):
    if js(p,"net.social()."+key)!=enabled:
        click(p,"privacy",key)
    ready(p,"net.social()."+key+"==="+str(enabled).lower())
    p.locator('[data-act="privacy"][data-val="'+key+'"][aria-checked="'+str(enabled).lower()+'"]').wait_for()


def travel(p, stop):
    back(p)
    if js(p,"touched"):
        click(p,"map",scope="#actionbar")
    else:
        p.keyboard.press("m")
    panel(p,"map")
    click(p,"place",stop,"#placeList")
    click(p,"teleport",stop,"#selection")
    ready(p,"!panelKey&&!indoor&&profile.visits.includes('"+stop+"')")


def move(p,key,steps,ms):
    # Use the actual keyboard router and map collision rather than writing x/z.
    p.evaluate("window.manualSteps=true")
    try:
        p.keyboard.down(key)
        p.evaluate("([n,d])=>tickTest(n,d)",[steps,ms])
        p.keyboard.up(key)
        p.evaluate("tickTest(3,80)")
    finally:
        p.evaluate("window.manualSteps=false")


def face(p, yaw):
    # A reunion turns the visitor towards the host. The exact arrival side
    # can vary when buses or bicycles momentarily occupy the first spot.
    delta=yaw-js(p,"walker.yaw")
    delta=math.atan2(math.sin(delta),math.cos(delta))
    if abs(delta)>.03:
        n=max(1,math.ceil(abs(delta)/.22))
        move(p,"ArrowRight" if delta>0 else "ArrowLeft",n,1000*abs(delta)/n/2.07)


def login(p,name,mobile):
    print("Loading", "touch campus" if mobile else "desktop campus",flush=True)
    p.wait_for_function("window.gameStarted||!document.getElementById('fatal').hidden",timeout=240000)
    assert p.evaluate("window.gameStarted===true"),p.locator("#fatal").inner_text()[:160]
    print("World ready", "phone" if mobile else "desktop",flush=True)
    require(p,"!!net.worldAvailable()&&!net.status().online&&!localStorage.getItem('dut.community.v2')")
    require(p,"net.invite()===location.origin+'/'&&dom('loadingText').textContent.includes('自动加入主世界')")
    assert p.locator("#joinMode").get_attribute("aria-pressed")=="true"
    # Normal gameplay preferences, with audio and tutorial popovers off for evidence.
    js(p,"profile.audio=false;profile.still=true;profile.showTips=false;profile.autoQuality=false;paintEntry()")
    if mobile:
        # Old fixed summer save and new winter walk share a host. The film
        # must keep its own light until both clients have actually arrived.
        js(p,"Object.assign(profile,{season:1,period:1,autoSeason:false,weather:'rain',skyTime:'fixed'})")
        p.locator("#joinMode").tap()
        require(p,"!joinCampus&&!net.status().online")
        p.locator("#joinMode").tap()
        p.locator("#unseal").tap()
        click(p,"ride",scope="#document")
    else:
        p.locator("#fastStart").click(timeout=150000)
    p.locator("#nick").fill(name)
    p.locator("#role").select_option(label="在校生")
    character = "yuning" if mobile else "linyue"
    click(p,"style",character,"#atelier")
    if mobile:
        click(p,"style","tab1","#atelier")
        click(p,"style","taller","#atelier")
        require(p,"dom('heightDial').value==='170'")
    click(p,"style","tab3","#atelier")
    p.locator("#major").fill("建筑学" if mobile else "海洋工程")
    p.locator("#college").fill("建筑与艺术学院" if mobile else "船舶工程学院")
    p.locator("#year").fill("2025" if mobile else "2026")
    p.locator("#motto").fill(BIO if mobile else "在水杉路上慢慢走。")
    require(p,"!net.status().online&&!localStorage.getItem('dut.community.v2')")
    click(p,"saveLook",scope="#atelier")
    if mobile:
        require(p,"activeScene==='ride'&&season===1&&!net.status().online&&!localStorage.getItem('dut.community.v2')")
        click(p,"leaveRide",scope="#cinema")
    ready(p,"activeScene==='walk'&&!creator&&net.status().online&&net.social().enabled")
    p.evaluate("""window.socialClock=setInterval(()=>{if(!window.manualSteps)tickTest(1,90)},90);void 0""")
    assert js(p,"[profile.name,profile.character]")==[name,character]
    print("Joined", "phone" if mobile else "desktop",flush=True)


def send(p,text,via_keyboard=False):
    box=p.locator("#say")
    box.fill(text)
    if via_keyboard:
        box.press("Enter")
    else:
        p.locator("#chatForm button").tap()
    p.wait_for_function("text=>document.querySelector('#chatHistory .own:last-child p')?.textContent===text",arg=text)
    assert box.input_value()==""


def fit(p, selector):
    report=p.locator(selector).evaluate("""n=>{
       const r=n.getBoundingClientRect();
       return [Math.floor(r.left),Math.ceil(r.right),innerWidth,n.scrollWidth,n.clientWidth];
    }""")
    assert report[0]>=-1 and report[1]<=report[2]+1 and report[3]<=report[4]+1,(selector,report)


def exercise(a,b,webgl,out,errors):
    def checkpoint(text):
        assert not errors,errors
        for p in (a,b):
            require(p,"dom('fatal').hidden")
        print("PASS ",text,flush=True)

    def shot(p,name):
        if not out:
            return
        if js(p,"!!panelKey"):
            p.wait_for_function("!document.getElementById('messages').childElementCount")
        p.evaluate("()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))")
        p.screenshot(path=str(out/(name+".jpg")),quality=92,animations="disabled",timeout=120000)

    def paint():
        if webgl:
            print("Painting one WebGL frame",flush=True)
            js(a,"window.testDraw=true;try{renderWalk(.03,true)}finally{window.testDraw=false}")
            require(a,"renderer.info.render.calls>0&&!metrics.contextLost")
            a.evaluate("()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))")

    def card_only(p):
        directory(p)
        choose(p,"world")
        click(p,"contact",scope="#peopleList")
        panel(p,"contact")

    def check_sky(p):
        # The private test skips the drawing pass that normally updates
        # the sky. Sample both clocks together, including around midnight.
        values=js(p,"""(()=>{
           const w=campusWeather;
           w.update(0);
           return [w.shared&&!w.previewing&&w.autoSeason&&w.clock==='auto'&&w.weather==='auto',
              net.now(),season*1440+(w.secondsSince(4)+1440)%1440,w.capture().weatherPhase*527]
        })()""")
        ok,t,day,front=values
        assert ok and abs(math.remainder(day-t,5760))<.5 and abs(math.remainder(front-t,527))<.5,values
        return t

    # The new lake start and the September film now land half a kilometre
    # apart. They share a roster, but neither client should stream the
    # other's nearby avatar until the desktop walks over via the map.
    ready(a, "net.social().total===2&&net.social().people.length===1")
    require(a, "profile.visits.includes('lake')&&!profile.visits.includes('west')&&profile.season===3")
    require(b, "profile.visits.includes('west')&&profile.season===1&&profile.autoSeason&&profile.skyTime==='auto'")
    assert check_sky(a)-1<=check_sky(b)<=check_sky(a)+1
    for p in (a,b):
        js(p,"dispatch('weather')")
        panel(p,"weather")
        fit(p,"#page")
        fit(p,".sky-live")
        require(p,"dom('skySource').textContent==='全服同步'&&dom('skyResume').hidden")
        if p is a:
            shot(p,"00-shared-sky")
        # Showing the resume button must not move the next weather
        # choice under the mouse or finger, even on short viewports.
        positions = """[...dom('page').querySelectorAll('.sky-options button')].map(b=>
          [b.dataset.val,b.offsetLeft,b.offsetTop,b.offsetWidth,b.offsetHeight])"""
        buttons=js(p,positions)
        assert len(buttons)==10
        click(p,"sky","rain")
        require(p,"campusWeather.previewing&&uniforms.uWeather.value.x===1&&profile.weather==='auto'")
        check_sky(b if p is a else a)
        click(p,"sky","fog")
        require(p,"uniforms.uFogDensity.value>.01&&uniforms.uWeather.value.x===0&&profile.weather==='auto'")
        assert js(p,positions)==buttons
        check_sky(b if p is a else a)
        require(b if p is a else a,"uniforms.uFogDensity.value===0")
        click(p,"weather-resume")
        check_sky(p)
        require(p,"uniforms.uFogDensity.value===0")
        assert js(p,positions)==buttons
        back(p)
    checkpoint("Different solo saves share the host sky. Local previews and one-click return are isolated")
    for p in (a,b):
        ready(p,"net.social().total===2&&net.social().people.length===1&&!net.peers().length")
    travel(a,"west")
    require(a,"profile.visits.includes('lake')&&profile.season===3")
    check_sky(a)
    for p in (a,b):
        ready(p,"net.social().total===2&&net.social().people.length===1&&net.peers().length===1")
        require(p,"net.social().line===1&&net.social().lines.length===1&&!net.status().temporary")
    # Appearance and the adjusted height must survive the wire lookup.
    for viewer, other in ((a,b),(b,a)):
        look, key = js(other,"[profile.look,profile.character]")
        ready(viewer,"net.peers()[0]?.look==="+str(look))
        assert js(viewer,"CampusCast.forLook(net.peers()[0].look).key")==key
    assert js(a,"net.status().id")!=js(b,"net.status().id")
    assert js(b,"touched&&innerHeight<=390&&innerWidth>innerHeight")
    checkpoint("Two normal player identities, one homepage and one shared world, desktop and touch viewport")

    # Cut only the phone's network. Drop the roster immediately and keep the
    # same account. No manual reconnect action is used in this round trip.
    phone_id=js(b,"net.status().id")
    b.context.set_offline(True)
    ready(b,"net.status().waiting&&!net.status().online&&!net.peers().length&&!net.social().enabled")
    ready(a,"net.social().total===1&&!net.peers().length")
    check_sky(b)
    directory(a)
    ready(a,"!dom('peopleList').querySelector('.person-row') && dom('recentLogins')?.querySelector('time')")
    assert phone_id in a.locator("#recentLogins").inner_text()
    assert a.locator("#recentLogins li").count()==1 and not a.locator("#recentLogins button").count()
    shot(a,"00-recent-without-others")
    back(a)
    directory(b)
    ready(b,"dom('page').textContent.includes('等待联网')")
    fit(b,"#page")
    shot(b,"00-phone-waiting")
    b.context.set_offline(False)
    for p in (a,b):
        ready(p,"net.status().online&&net.social().total===2&&net.peers().length===1")
    ready(b,"dom('campusSocial')?.textContent.includes('主世界')")
    assert js(b,"net.status().id")==phone_id
    check_sky(a)
    check_sky(b)
    ready(b,"!!dom('recentLogins')?.querySelector('time')")
    assert js(a,"net.status().id") in b.locator("#recentLogins").inner_text()
    fit(b,"#page")
    b.locator("#recentLogins time").scroll_into_view_if_needed()
    shot(b,"00-recent-with-others-phone")
    back(b)
    checkpoint("Root and Lite entry, film skip, offline hold, automatic recovery, same phone identity")

    travel(a,"main")
    for p in (a,b):
        ready(p,"net.peers().length===0&&net.social().people.length===1")
        require(p,"!['x','z','y','yaw','room','pose'].some(k=>k in net.social().people[0])")
    directory(a)
    assert js(a,"net.status().id") in a.locator("#myPlayerId").inner_text()
    assert phone_id in a.locator("#peopleList .player-id").inner_text()
    assert phone_id in a.locator("#recentLogins").inner_text()
    assert a.locator("#recentLogins li").count()==1
    assert a.locator("#recentLogins time").evaluate("""e=>{
       const stamp=Date.parse(e.dateTime);
       return Math.abs(Date.now()-stamp)<300000 &&
        new Date(stamp+8*3600000).toISOString().slice(0,16).replace('T',' ')===e.innerText
    }""")
    for term in (phone_id, PHONE, "2025", "建筑与艺术学院", "山海", "建筑学"):
        a.locator("#peopleQuery").fill(term)
        assert a.locator(".person-row b").inner_text()==PHONE
    assert a.locator(".person-row").get_attribute("aria-label")=="查看"+PHONE+"的玉兰卡"
    click(a,"contact",scope="#peopleList")
    panel(a,"contact")
    card=a.locator(".student-card")
    actual=card.inner_text()
    assert card.locator("header h3 span").inner_text()=="玉兰卡"
    assert all(s in actual for s in ("游戏昵称",PHONE,"建筑与艺术学院","建筑学","2025",BIO))
    click(a,"returnRoster")
    panel(a,"online")
    assert a.locator("#peopleQuery").input_value()=="建筑学"
    ready(a,"document.activeElement?.classList.contains('person-row')")
    a.keyboard.press("Enter")
    panel(a,"contact")
    # A real edit should reach the remote open card without reopening it.
    # Cancelling never transmits a draft, and blank optional fields vanish.
    for save in (False, True):
        open_profile(b)
        panel(b,"profile")
        assert b.locator(".student-card header h3 span").inner_text()=="玉兰卡"
        assert b.locator('[data-act="editCard"]').inner_text().strip()=="编辑玉兰卡"
        click(b,"editCard")
        assert b.locator('#atelier [data-act="saveLook"]').inner_text().strip()=="保存玉兰卡"
        b.locator("#major").fill("")
        b.locator("#motto").fill("来伯川看银杏。" if save else "没有发布的草稿")
        click(b, "saveLook" if save else "cancelLook",scope="#atelier")
        panel(b,"profile")
        ready(b,"document.activeElement?.dataset.act==='editCard'")
        if not save:
            assert js(b,"profile.motto")==BIO and js(b,"profile.major")=="建筑学"
        back(b)
    ready(a,"panelKey==='contact'&&dom('page').textContent.includes('来伯川看银杏。')")
    assert "专业" not in card.inner_text() and "建筑学" not in card.inner_text()
    assert "建筑与艺术学院" in card.inner_text()
    open_profile(b)
    click(b,"editCard")
    b.locator("#major").fill("建筑学")
    b.locator("#motto").fill(BIO)
    click(b,"saveLook",scope="#atelier")
    back(b)
    ready(a,"dom('page').textContent.includes('建筑学')")
    assert BIO in card.inner_text()
    checkpoint("Public fields, directory filter, keyboard return, cancel and live card replacement")
    button(a,"meet").wait_for()
    # The card's ornamental ::after ellipse intentionally bleeds past its
    # clipping path. Measure the actual text and the page's scrollable area.
    fit(a,".student-card .student-name")
    fit(a,"#page")
    directory(b)
    fit(b,"#page")
    assert b.locator(".person-row b").inner_text()==DESKTOP
    choose(b,"privacy")
    toggle(b,"strangers",False)
    button(a,"meet").wait_for(state="detached")
    click(a,"hello")
    a.wait_for_function("document.querySelector('#messages').textContent.includes('暂不接收')")
    require(a,"walker.gesture!=='wave'")
    toggle(b,"strangers",True)
    # A second greeting needs the public world's normal cooldown.
    a.wait_for_timeout(950)
    click(a,"hello")
    b.wait_for_function("document.querySelector('#messages').textContent.includes('向你挥了挥手')")
    click(a,"befriend")
    b.locator('[data-act="accept"]').wait_for()
    assert DESKTOP in b.locator("#campusSocial article.noteline").inner_text()
    assert "会合" in b.locator(".invite-note").inner_text()
    fit(b,"#page")
    shot(b,"01-mobile-invite")
    click(b,"accept")
    for p in (a,b):
        ready(p,"net.social().friends.length===1&&!net.social().friends[0].canMeet")
    button(a,"removeFriend").wait_for()
    assert not button(a,"befriend").count()
    toggle(b,"strangers",False)
    button(a,"meet").wait_for(state="detached")
    toggle(b,"share",True)
    button(a,"meet").wait_for()
    require(b,"!net.social().friends[0].canMeet")
    toggle(b,"share",False)
    button(a,"meet").wait_for(state="detached")
    toggle(b,"strangers",True)
    checkpoint("Real campus cards, coarse remote directory, stranger policy, friend consent and one-way sharing")

    click(a,"askTeam")
    assert "队员可互相会合" in b.locator(".invite-note").inner_text()
    click(b,"accept")
    for p in (a,b):
        ready(p,"net.social().team.length===2&&net.peers().length===1")
    ready(b,"!panelKey&&profile.met===1")
    require(b,"dist2(walker.x,walker.z,net.peers()[0].x,net.peers()[0].z)<49")
    travel(b,"south")
    ready(a,"!net.peers().length&&net.social().friends[0].area==='南门'")
    directory(b)
    choose(b,"team")
    fit(b,"#page")
    click(b,"contact",scope="#peopleList")
    panel(b,"contact")
    fit(b,".student-card .student-name")
    fit(b,"#page")
    click(b,"meet")
    ready(b,"!panelKey&&profile.met===2&&net.peers().length===1")
    ready(a,"net.peers().length===1")
    checkpoint("Accepted team, automatic reunion, map trip to South Gate and explicit teammate teleport")

    back(a)
    # Walk a little to one side so both classmates can be seen at the main building.
    for p in (a,b):
        if not js(p,"walker.third"):
            p.keyboard.press("v")
        ready(p,"walker.third")
    move(a,"d",6,103)
    move(a,"s",2,110)
    move(a,"i",2,92)
    face(b,js(a,"walker.yaw")-.16)
    move(b,"s",2,110)
    ready(a,"net.peers().length===1&&Math.cos(net.peers()[0].yaw)>.9")
    ready(a,"walker.third&&tagList.length===1")
    tag=a.locator("#overhead .tag")
    tag.wait_for()
    assert tag.inner_text().strip()==PHONE
    paint()
    if webgl:
        a.wait_for_function("!document.getElementById('messages').childElementCount")
        shot(a,"02-main-plaza")
    a.keyboard.press("Enter")
    ready(a,"nowChatting&&document.activeElement===dom('say')")
    send(a,"小满，主楼前见！",True)
    b.locator("#chatLine").wait_for()
    assert b.locator("#chatLine span").inner_text()=="小满，主楼前见！"
    b.locator("#chatLine").tap()
    ready(b,"nowChatting")
    fit(b,"#chatBox")
    fit(b,"#chatForm")
    previous=b.locator("#chatHistory .say-line").element_handle()
    send(b,"我到啦！一起去水杉路走走？")
    assert previous.evaluate("n=>n===document.querySelector('#chatHistory .say-line')")
    bubble=tag.locator("span")
    a.wait_for_function("text=>document.querySelector('#overhead .tag span')?.textContent===text",arg="我到啦！一起去水杉路走走？")
    assert bubble.inner_text()=="我到啦！一起去水杉路走走？"
    fit(a,"#chatBox")
    fit(a,"#overhead .tag span")
    shot(a,"03-main-chat")
    shot(b,"04-mobile-chat")
    back(a)
    if webgl:
        a.evaluate("window.wantPortrait=true")
    bubble.click()
    panel(a,"contact")
    assert a.locator(".student-name h3").inner_text()==PHONE
    if webgl:
        a.locator(".portrait img").wait_for()
    shot(a,"05-friend-card")
    back(a)
    tag.wait_for()
    tag.click()
    panel(a,"contact")
    back(a)
    ready(a,"tagList.length===1")
    # Click through the actual canvas pointer handler at the visible torso.
    x,y=js(a,"[tagList[0].sx,(tagList[0].sy+tagList[0].bottom)/2]")
    a.mouse.click(x,y)
    panel(a,"contact")
    # Canvas pointerdown may acquire the mouse asynchronously. Verify the
    # handbook released it before using the close button on this card.
    ready(a,"!freeMouse.active()")
    click(a,"close",scope="#book")
    ready(a,"!panelKey")
    checkpoint("Visible peer, live overhead label, desktop Enter, mobile send, clickable bubble and friend card")

    b.wait_for_timeout(1080)
    send(b,SYMBOLS)
    a.wait_for_function("text=>document.querySelector('#overhead .tag span')?.textContent===text",arg=SYMBOLS)
    assert bubble.text_content()==SYMBOLS and not bubble.locator("*").count()
    # Resize around the same camera to put the speaker close to an edge.
    # Caption placement must adapt without moving the underlying avatar.
    if not webgl:
        offset=abs(js(a,"tagList[0].sx-innerWidth/2"))
        a.set_viewport_size({"width":max(375,round(2*offset+108)),"height":820})
        ready(a,"Math.abs(camera.aspect-innerWidth/innerHeight)<.001")
        a.wait_for_timeout(175)
        fit(a,"#overhead .tag span")
        a.set_viewport_size({"width":1360,"height":820})
    a.locator("#chatLine").click()
    last=a.locator("#chatHistory .say-line:last-child p")
    assert last.text_content()==SYMBOLS and last.locator("*").count()==0
    fit(b,"#chatHistory")
    fit(b,"#chatBox")
    # Reserved markup must never become HTML, and a failed send stays editable.
    a.locator("#say").fill("<b>文字</b>")
    a.locator("#say").press("Enter")
    assert a.locator("#say").input_value()=="<b>文字</b>"
    assert a.locator("#chatHistory p b").count()==0
    a.locator("#say").fill("")
    click(a,"contact",scope="#chatHistory .say-line:last-child")
    panel(a,"contact")
    back(a)
    back(b)
    checkpoint("Quotes, ampersand, formulas, Unicode emoji and joined sequences displayed literally")

    card_only(a)
    click(a,"askPhoto")
    directory(b)
    assert "2 分钟" in b.locator(".invite-note").inner_text()
    click(b,"accept")
    ready(b,"mode?.kind==='camera'&&mode.real.includes(mode.partner)")
    ready(a,"!!pendingPhoto")
    directory(a)
    click(a,"joinPhoto")
    ready(a,"mode?.kind==='camera'&&mode.real.includes(mode.partner)")
    for p in (a,b):
        require(p,"mode.actors.length===2&&mode.real.length===1&&mode.partner===net.peers()[0].id")
    if webgl and out:
        paint()
        a.wait_for_function("!document.getElementById('messages').childElementCount")
        shot(a,"06-photo-live")
    for p in (a,b):
        p.keyboard.press("Escape")
        ready(p,"!mode&&!panelKey")
    checkpoint("Accepted two-minute photo invitation with the actual partner in both viewfinders")

    directory(b)
    choose(b,"privacy")
    toggle(b,"invisible",True)
    ready(a,"net.social().total===2&&!net.peers().length&&!net.social().people.length&&!net.social().team.length&&!pendingPhoto")
    require(a,"!net.social().recentLogins.length")
    require(a,"net.social().friends.length===1&&!net.social().friends[0].online&&!net.social().friends[0].canMeet")
    a.locator("#overhead .tag").wait_for(state="detached")
    click(b,"chat",scope=".world-status")
    assert b.locator("#say").is_disabled() and b.locator("#chatForm button").is_disabled()
    assert "隐身" in b.locator("#chatNote").inner_text()
    directory(b)
    choose(b,"privacy")
    toggle(b,"invisible",False)
    ready(a,"net.social().people.length===1&&net.peers().length===1")
    card_only(a)
    click(a,"report")
    panel(a,"report")
    a.locator("#reportText").fill(REPORT)
    click(a,"submitReport")
    panel(a,"online")
    a.wait_for_function("document.querySelector('#messages').textContent.includes('已提交给本房主')")
    card_only(a)
    click(a,"block")
    ready(a,"net.social().blocked.length===1&&!net.social().friends.length&&!net.peers().length")
    ready(b,"!net.social().people.length&&!net.social().friends.length&&!net.peers().length")
    require(a,"chatHistory.every(c=>c.own)")
    click(b,"chat",scope=".world-status")
    send(b,"屏蔽后只有发信人收到这条消息。")
    b.wait_for_timeout(550)
    require(a,"chatHistory.every(c=>c.own)")
    directory(a)
    choose(a,"privacy")
    click(a,"unblock")
    ready(a,"!net.social().blocked.length&&!net.social().friends.length&&net.peers().length===1")
    directory(b)
    click(b,"disconnect")
    ready(b,"!net.status().online&&!chatHistory.length&&!net.social().enabled")
    require(b,"!dom('chatLine').childElementCount&&!dom('chatHistory').childElementCount")
    require(b,"!campusWeather.shared&&season===1&&campusWeather.autoSeason&&campusWeather.clock==='auto'")
    ready(a,"net.social().total===1&&!net.social().people.length&&!net.peers().length")
    click(a,"disconnect")
    require(a,"!campusWeather.shared&&season===3&&campusWeather.autoSeason")
    checkpoint("Hidden presence, read-only chat, bilateral blocking, unblock without refriending and logout")

    # A deliberate exit survives connectivity changes and a return to the
    # title screen. Re-enable the main world, then resume the existing save.
    b.context.set_offline(True)
    b.context.set_offline(False)
    ready(b,"navigator.onLine&&!joinCampus&&net.status().state==='offline'")
    js(b,"dispatch('title')")
    require(b,"activeScene==='intro'&&dom('joinMode').getAttribute('aria-pressed')==='false'")
    b.locator("#joinMode").tap()
    b.locator("#fastStart").tap()
    ready(b,"activeScene==='walk'&&net.status().online&&net.social().enabled")
    assert js(b,"net.status().id")==phone_id
    directory(b)
    click(b,"disconnect")
    checkpoint("Explicit solo choice retained, resume from title with original identity")


def main():
    args=argparse.ArgumentParser(description=__doc__)
    args.add_argument("--webgl",action="store_true")
    args.add_argument("--output",type=Path)
    opt=args.parse_args()
    out=opt.output
    if out:
        out.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory(prefix="social-browser-") as tmp, sync_playwright() as pw:
        path=Path(tmp)/room.PAGE
        build(path,opt.webgl)
        errors=[]
        with server(path,modules=room.social.MODULES) as host:
            exe=os.getenv("CHROMIUM_PATH") or shutil.which("chromium") or shutil.which("google-chrome")
            flags=["--disable-background-networking","--disable-sync","--no-first-run","--no-proxy-server",
                   "--disable-dev-shm-usage","--disable-background-timer-throttling","--disable-renderer-backgrounding",
                   "--disable-backgrounding-occluded-windows"]
            graphics=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--enable-webgl",
                      "--ignore-gpu-blocklist","--disable-accelerated-2d-canvas","--disable-gpu-compositing"]
            browser=pw.chromium.launch(executable_path=exe,headless=True,args=flags+(graphics if opt.webgl else ["--disable-gpu"]))
            phone=pw.chromium.launch(executable_path=exe,headless=True,args=flags+["--disable-gpu"])
            try:
                a=browser.new_page(viewport={"width":1360,"height":820},reduced_motion="reduce")
                b=phone.new_page(viewport={"width":766,"height":375},is_mobile=True,has_touch=True,reduced_motion="reduce")
                b.add_init_script("window.skipDrawing=true")
                def route(r):
                    if r.request.url.startswith((host.url,"data:","blob:")):
                        return r.continue_()
                    errors.append("Off-origin request")
                    r.abort()
                def console(message):
                    if message.type=="error" and "Shader Error" in message.text:
                        errors.append("WebGL shader compilation failed")
                for p in (a,b):
                    p.on("pageerror",lambda error:errors.append(str(error)[:120]))
                    p.on("console",console)
                    p.set_default_timeout(45000)
                    p.route("**/*",route)
                    p.goto(host.url+("?lite=1" if p is b else ""),wait_until="domcontentloaded",timeout=150000)
                try:
                    login(a,DESKTOP,False)
                    login(b,PHONE,True)
                    exercise(a,b,opt.webgl,out,errors)
                except Exception:
                    for p in (a,b):
                        if not p.is_closed():
                            print(js(p,"[activeScene,!!creator,panelKey,socialTab,nowChatting,net.status().state,net.social().total,document.hidden]"),flush=True)
                    print("Browser errors",errors[:3],flush=True)
                    raise
                wait(lambda:not host.peers)
                assert not errors,errors
            finally:
                phone.close()
                browser.close()
        db=path.parent/"campus.sqlite3"
        with closing(sqlite3.connect(db)) as conn:
            reports=conn.execute("SELECT nickname,reason,resolved FROM reports").fetchall()
            assert reports==[(PHONE,REPORT,0)]
        assert SYMBOLS.encode() not in db.read_bytes()
        print("PASS  Only the temporary local host receives the test report. Chat text not in the database.",flush=True)


if __name__=="__main__":
    main()
