"""Test a temporary world with synthetic accounts. Add --browser for UI checks."""
import json
from pathlib import Path
import secrets
import sqlite3
import time
import argparse
import os
from unittest.mock import patch
from tempfile import TemporaryDirectory
from network_world import Student, server, room, wait
from network_privacy import enter

def populate(file):
    w=room.social.Community(file,modules=(),campus_visits=True)
    keys=[secrets.token_hex(32) for _ in range(3)]
    ids=[]
    for key in keys:
        p=enter(w,key,'同名测试')
        ids.append(p.uid)
        w.leave(p)
    w.db.executemany("insert into weather_admins(uid) values (?)",[(x,) for x in ids[:2]])
    w.close()
    return keys,ids

def server_test():
    with TemporaryDirectory() as td:
        folder=Path(td)
        path=folder/room.PAGE
        path.write_text('<!doctype html><head></head>',encoding='utf8')
        db=folder/'campus.sqlite3'
        keys,ids=populate(db)
        # Simulate a pre-upgrade database with an existing manual choice.
        with sqlite3.connect(db) as legacy:
            legacy.execute("DROP TABLE world_season")
            legacy.execute("UPDATE world_weather SET weather='snow'")
        legacy.close()
        with server(path) as h:
            a,b,c=[Student(h,k) for k in keys]
            for p in (a,b,c):
                p.move(name='同名测试')
            wait(lambda:all(p.social.get('worldWeather')==dict(weather='snow',revision=0,seasonOffset=0) for p in (a,b,c)))
            def notices(p):
                return [e for e in p.events if e.get('message','').startswith('管理员已切换')]
            c.act('setSeason',False,season=2)
            for value in (-1,4,True,1.5,'2',None,[]):
                b.act('setSeason',False,season=value)
            b.act('setSeason',False,season=0,uid=ids[1])
            assert not any(notices(p) for p in (a,b,c))
            assert [p.social.get('weatherAdmin') for p in (a,b,c)]==[True,True,False]
            assert all('weatherAdmin' not in row for p in (a,b,c) for row in p.social['people'])
            c.act('setWeather',False,weather='rain')
            c.act('setWeather',False,weather='rain',uid=ids[0],weatherAdmin=True)
            a.act('setWeather',False,weather='not-a-choice')
            a.act('setWeather',False,weather=['rain'])
            a.act('setWeather',False,weather='fog',target=ids[1])
            a.move(name='改过昵称')
            for i,choice in enumerate(('rain','snow','season','fog','clear','auto','rain'),1):
                reply=(a if i%2 else b).act('setWeather',weather=choice)
                assert reply['worldWeather']=={'weather':choice,'revision':i,'seasonOffset':0}
                wait(lambda:all(p.social['worldWeather']==reply['worldWeather'] for p in (a,b,c)))
            wait(lambda:all(len(notices(p))==7 for p in (a,b,c)))
            for p in (a,b,c):
                assert all(set(e)=={'topic','type','message'} and e['message'].startswith('管理员已切换天气 · ') for e in notices(p))
            for i,idx in enumerate((0,1,2,3),8):
                start=int(time.time())//1440
                reply=(a if i%2==0 else b).act('setSeason',season=idx)
                end=int(time.time())//1440
                report=reply['worldWeather']
                assert report['revision']==i and report['weather']=='rain'
                assert report['seasonOffset'] in {(idx-d)%4 for d in (start,end)}
                wait(lambda:all(p.social['worldWeather']==report and len(notices(p))==i for p in (a,b,c)))
                for p in (a,b,c):
                    assert notices(p)[-1]['message']=='管理员已切换季节 · '+('春日','盛夏','金秋','初雪')[idx]
            d=Student(h)
            d.move(name='新同学')
            wait(lambda:d.social.get('worldWeather')==reply['worldWeather'])
            assert not d.social.get('weatherAdmin') and not notices(d)
            with h.gate:
                h.social.db.execute("create temp trigger fail_season before update on world_season begin select raise(abort,'test rollback'); end;")
            with patch.object(h.social,'_error') as report_error:
                a.act('setSeason',False,season=0)
                report_error.assert_called_once()
            assert not h.social.db.in_transaction and h.social._read_world_weather()==reply['worldWeather']
            assert not notices(d)
            with h.gate:
                h.social.db.execute('delete from weather_admins where uid=?',(ids[1],))
            b.act('setSeason',False,season=1)
            b.act('setWeather',False,weather='snow')
            wait(lambda:not b.social['weatherAdmin'])
            with h.gate:
                h.social.db.execute("create temp trigger fail_admin before update on world_weather begin select raise(abort,'test rollback'); end;")
            with patch.object(h.social, '_error') as report:
                a.act('setWeather',False,weather='snow')
                report.assert_called_once()
                assert report.call_args.args[:2] == ('world_weather','write')
            assert not h.social.db.in_transaction and h.social.world_weather==reply['worldWeather']
            for p in [a,b,c,d]:p.close()
        with server(path) as h:
            a=Student(h,keys[0])
            a.move(name='改过昵称')
            wait(lambda:a.social.get('worldWeather')==reply['worldWeather'])
            assert a.social['weatherAdmin'] and a.uid==ids[0] and not notices(a)
            updated=a.act('setWeather',weather='auto')
            assert updated['worldWeather']['seasonOffset']==reply['worldWeather']['seasonOffset']
            a.close()
        with server(path,public_world=False) as h:
            a=Student(h,keys[0]);a.move()
            a.act('setWeather',False,weather='rain')
            a.act('setSeason',False,season=2)
            a.close()
    print('PASS upgrade, 4 seasonal offsets, atomic rollback, one anonymous notice per action, no login replay',flush=True)
    print('PASS authenticated private test: grant, second admin, same-name ordinary user, six choices, late join, denial, revocation, rollback, restart',flush=True)

def check_panel_hint(page, size):
    hint=page.locator('#weatherAdminHint')
    assert hint.evaluate('''el=>{
        const panel=getComputedStyle(el.closest('.climate'));
        const body=getComputedStyle(el.closest('.climate').querySelector('p'));
        const row=getComputedStyle(el);
        return panel.backgroundColor==='rgb(232, 237, 235)' &&
            row.backgroundColor==='rgba(0, 0, 0, 0)' && row.borderTopColor==='rgba(0, 0, 0, 0)' &&
            body.color==='rgb(66, 92, 106)' &&
            ['b','span'].every(k=>getComputedStyle(el.querySelector(k)).color===body.color)
    }''')
    assert hint.locator('b').evaluate('el=>getComputedStyle(el).fontSize')==size


def browser_test():
    from playwright.sync_api import sync_playwright
    from social_browser import build, js, ready, click
    import view
    with TemporaryDirectory() as td, sync_playwright() as pw:
        path=Path(td)/room.PAGE
        build(path,False)
        keys,ids=populate(Path(td)/'campus.sqlite3')
        with server(path) as h:
            exe = os.getenv('CHROMIUM_PATH')
            b = pw.chromium.launch(executable_path=exe, headless=True) if exe else view.launch(pw, 'cpu')
            errors=[]
            try:
                ps=[]
                for i,key in enumerate((keys[0],keys[2])):
                    phone=i==1
                    p=b.new_page(viewport={'width':844,'height':390} if phone else {'width':1366,'height':768},is_mobile=phone,has_touch=phone)
                    p.set_default_timeout(65000)
                    p.on('pageerror',lambda e:errors.append(str(e)[:155]))
                    p.route('**/*',lambda r:r.continue_() if r.request.url.startswith((h.url,'data:','blob:')) else r.abort())
                    sample=dict(version=2,name='同名测试',enrolled=True,arrived=True,opened=True,audio=False,showTips=False,quality=0,autoQuality=False,third=True,major='测试',photographs=6,last=dict(x=-329.56,z=-313.63,floor=4.65,yaw=-1.15,pitch=.198))
                    p.add_init_script("localStorage.setItem('dut.community.v2',"+json.dumps(key)+");localStorage.setItem('dut.lingshui.walk.2',JSON.stringify("+json.dumps(sample)+"));")
                    p.goto(h.url,wait_until='domcontentloaded')
                    p.wait_for_function("window.gameStarted||!fatal.hidden")
                    if phone:p.locator('#fastStart').tap()
                    else:p.locator('#fastStart').click()
                    p.evaluate('window.__timer=setInterval(()=>tickTest(1,50),50);void 0')
                    ready(p,"net.status().online&&campusWeather.shared&&campusWeather.worldRevision>=0")
                    assert js(p,"net.status().id")==ids[2 if phone else 0]
                    assert p.locator('#weatherAdminBadge').is_visible()==(not phone)
                    if not phone:
                        assert p.locator('#weatherAdminBadge').evaluate("el=>[getComputedStyle(el).fontSize,getComputedStyle(el).color]")==['11px','rgb(255, 255, 255)']
                        assert p.locator('#weatherAdminBadge').inner_text()=='当前为管理员权限'
                        assert p.evaluate("""()=>{let a=weatherAdminBadge.getBoundingClientRect(),d=dayGuide.getBoundingClientRect();return !d.width||a.bottom<=d.top||a.right<=d.left}""")
                    if phone:p.locator('#weather').tap()
                    else:p.locator('#weather').click()
                    ready(p,"panelKey==='weather'")
                    assert p.locator('#weatherAdminHint').is_visible()==(not phone)
                    ps.append(p)
                admin,other=ps
                check_panel_hint(admin,'12px')
                assert '当前为管理员权限' in admin.locator('#weatherAdminHint').inner_text()
                assert '当前为管理员权限' not in other.locator('body').inner_text()
                assert '天气和季节对全服生效' in admin.locator('#weatherAdminHint').inner_text()
                assert '不限时' in other.locator('#skyNote').inner_text()
                click(other,'season','2')
                ready(other,"season===2&&campusWeather.previewing")
                assert js(admin,"campusWeather.worldRevision===0")
                click(other,'sky','fog')
                ready(other,"campusWeather.previewing&&campusWeather.weather==='fog'")
                assert js(admin,"campusWeather.weather==='auto'")
                denial=other.evaluate("sessionEval(\"net.act('setWeather',{weather:'snow'})\")")
                assert not denial['ok']
                assert not other.evaluate("sessionEval(\"net.act('setSeason',{season:2})\")")['ok']
                assert not any(p.locator('#messages .notice').filter(has_text='管理员已切换').count() for p in ps)
                for i,choice in enumerate(('rain','snow','clear','fog','season','auto'),1):
                    click(admin,'sky',choice)
                    for p in ps:
                        ready(p,f"campusWeather.worldRevision==={i}&&!campusWeather.previewing&&campusWeather.weather==='{choice}'")
                        assert js(p,"campusWeather.clock==='auto'&&campusWeather.autoSeason&&campusWeather.dayMinutes===24")
                        assert p.locator(f'#page [data-act=sky][data-val={choice}]').get_attribute('aria-pressed')=='true'
                        if choice=='rain':
                            assert js(p,"uniforms.uWeather.value.x===1")
                            p.locator('#messages .notice').filter(has_text='管理员已切换天气 · 下雨').wait_for(timeout=5000)
                        if choice=='snow':assert js(p,"uniforms.uWeather.value.z===1")
                        if choice=='fog':assert js(p,"uniforms.uFogDensity.value>.01")
                click(admin,'solar','sunset')
                ready(admin,"campusWeather.clock==='sunset'&&campusWeather.previewing")
                assert js(other,"campusWeather.clock==='auto'&&campusWeather.worldRevision===6")
                click(admin,'weather-resume')
                ready(admin,"!campusWeather.previewing&&campusWeather.shared")
                other.locator('#book>.cross').tap()
                ready(other,"!panelKey&&touched")
                app=b.new_page(viewport={'width':844,'height':390},is_mobile=True,has_touch=True)
                app.on('pageerror',lambda e:errors.append(str(e)[:125]))
                app.route('**/*',lambda r:r.continue_() if r.request.url.startswith((h.url,'data:','blob:')) else r.abort())
                app.add_init_script("localStorage.setItem('dut.community.v2',"+json.dumps(keys[1])+");localStorage.setItem('dut.lingshui.walk.2',JSON.stringify("+json.dumps(sample)+"));")
                app.goto(h.url,wait_until='domcontentloaded')
                app.wait_for_function("window.gameStarted||!fatal.hidden")
                app.locator('#fastStart').tap()
                app.evaluate('window.__timer=setInterval(()=>tickTest(1,50),50);void 0')
                ready(app,"net.status().online&&campusWeather.shared&&campusWeather.worldRevision===6&&touched")
                app.locator('#weatherAdminBadge').wait_for()
                assert app.locator('#weatherAdminBadge').inner_text()=='当前为管理员权限'
                assert app.locator('#weatherAdminBadge').evaluate("el=>[getComputedStyle(el).fontSize,getComputedStyle(el).color]")==['10px','rgb(255, 255, 255)']
                clear=app.evaluate("()=>{const a=weatherAdminBadge.getBoundingClientRect(),b=dayGuide.getBoundingClientRect();return !b.width||a.right<=b.left||a.bottom<=b.top}")
                assert clear
                app.locator('#weather').tap()
                ready(app,"panelKey==='weather'")
                check_panel_hint(app,'11px')
                assert not app.locator('#messages .notice').filter(has_text='管理员已切换').count()
                click(app,'sky','rain')
                for p in (other,admin,app):ready(p,"campusWeather.weather==='rain'&&campusWeather.worldRevision===7")
                ready(other,"dom('weather').innerText==='阵雨 · '+campusWeather.timeText()")
                click(app,'sky','auto')
                for p in (other,admin,app):ready(p,"campusWeather.weather==='auto'&&campusWeather.worldRevision===8")
                ready(other,"dom('weather').innerText===weatherUI.condition()+' · '+campusWeather.timeText()")
                other.locator('#weather').tap()
                ready(other,"panelKey==='weather'")
                click(other,'sky','clear')
                ready(other,"campusWeather.previewing&&campusWeather.weather==='clear'")
                click(other,'weather-resume')
                ready(other,"!campusWeather.previewing&&campusWeather.weather==='auto'")
                click(other,'sky','fog')
                ready(other,"campusWeather.previewing&&campusWeather.weather==='fog'")
                other.locator('#book>.cross').tap()
                for revision,actor,idx in ((9,app,1),(10,admin,3)):
                    click(actor,'season',str(idx))
                    for p in (app,admin,other):
                        ready(p,f"season==={idx}&&campusWeather.worldRevision==={revision}&&!campusWeather.previewing")
                        assert js(p,"campusWeather.autoSeason&&campusWeather.clock==='auto'&&campusWeather.weather==='auto'")
                        msg='管理员已切换季节 · '+('春日','盛夏','金秋','初雪')[idx]
                        note=p.locator('#messages .notice').filter(has_text=msg)
                        note.wait_for(timeout=5000)
                        assert note.count()==1 and note.inner_text()==msg
                print('PASS season and weather notices visible to desktop, phone and sender, personal settings and restore',flush=True)
                print('PASS shared rain and automatic forecast on phone HUD',flush=True)
                print('PASS both admin accounts, white HUD 11px/10px, panel 12px/11px, three-way broadcast',flush=True)
                assert not errors,errors
                print('PASS desktop administrator and phone user, badge isolation, preview override, rain/snow/fog, six choices, 24-minute clock',flush=True)
            finally:b.close()
if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--browser',action='store_true')
    args=parser.parse_args()
    server_test()
    if args.browser:
        browser_test()
