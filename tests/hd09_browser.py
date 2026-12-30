"""Exercise the shipped, unmodified offline page with WebGL 2.
python -B tests/hd09_browser.py game.html --channel msedge --all --recover
Use --offline for browsers that block file: URLs, --soft for SwiftShader.
An ephemeral profile contains all test saves, and no request goes off device.
"""
from pathlib import Path
import argparse, json, shutil, time
from playwright.sync_api import sync_playwright

def run(arg):
    out=arg.out
    if out:out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        engine={'executable_path':shutil.which('chromium')} if arg.channel=='chromium' and shutil.which('chromium') else {'channel':arg.channel}
        browser=pw.chromium.launch(**engine,headless=True,
            args=['--disable-background-networking','--disable-component-update']+
            (['--use-angle=swiftshader','--enable-unsafe-swiftshader'] if arg.soft else []))
        page=browser.new_page(viewport={'width':arg.width,'height':arg.height},
            device_scale_factor=arg.dpr,has_touch=arg.touch,accept_downloads=True)
        page.set_default_timeout(140000)
        if arg.legacy_lake:
            # Synthetic v2 save, before HD 09 added the lens field. Never
            # read or copy a real player profile from the installed browser.
            page.add_init_script("""(()=>{
              const key='dut.lingshui.walk.2';
              if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({
                version:2,name:'松间雪',arrived:true,enrolled:true,opened:true,
                season:3,period:2,quality:2,autoQuality:false,shadows:true,
                reflections:true,meadows:true,audio:false,statsView:false,
                last:{x:-329.8,z:-287.49,yaw:-.982,pitch:.027,floor:4.65}
              }))
            })()""")
        errors=[];ready=[];lost=[];issues=[];reports=[]
        start=time.monotonic()
        def log(*data):
            text=' '.join(map(str,data))
            print('%.2f'%(time.monotonic()-start), text,flush=True);reports.append(text)
        def console(m):
            if m.type=='error' or 'INVALID_' in m.text:errors.append(m.text[:900])
            if m.text.startswith('CAMPUS READY '):ready.append(json.loads(m.text[13:]))
            if m.text.startswith('THREE.WebGLRenderer: Context Lost'):lost.append(True)
            if m.type in ('info','error','warning') or 'Context' in m.text:log(m.type,m.text[:300])
        page.on('console',console);page.on('pageerror',lambda e:errors.append(str(e)+e.stack[:600]))
        page.on('crash',lambda *_:errors.append('browser tab crashed'))
        url=('http://127.0.0.1/game.html' if arg.offline else arg.html.resolve().as_uri())+('?lite=1' if arg.lite else '')
        def local(route):
            if arg.offline and route.request.url==url and route.request.is_navigation_request():
                route.fulfill(content_type='text/html; charset=utf-8',body=arg.html.read_bytes())
            elif route.request.url==url or route.request.url.startswith(('data:','blob:')):route.continue_()
            else:issues.append('external request');route.abort()
        page.route('**/*',local)
        if arg.offline:page.context.set_offline(True)
        def tap(css):
            el=page.locator(css).first
            if arg.touch:el.tap()
            else:el.click()
        def shot(name):
            if out:page.screenshot(path=out/(name+'.png'),timeout=40000)
        def ensure(*,frame=True):
            assert not errors,errors
            assert page.locator('#fatal').is_hidden(),page.locator('#fatalReason').text_content()
            if frame:
                result=page.evaluate("""()=>{
                 const c=document.getElementById('view'),g=c.getContext('webgl2');
                 const s=document.createElement('canvas');s.width=90;s.height=54;
                 const cx=s.getContext('2d');cx.drawImage(c,0,0,90,54);
                 const pixels=cx.getImageData(0,0,90,54).data;
                 return [g.isContextLost(),g.getError(),new Set(new Uint32Array(pixels.buffer)).size];
                }""")
                assert result[:2]==[False,0] and result[2]>155,result
        def entered():
            page.wait_for_function('!fatal.hidden||(!hud.hidden && preparing.hidden && view.dataset.stage==="校园漫游")')
            ensure()
            assert ready and len(ready)>0
        def saved():
            return page.evaluate("""()=>JSON.parse(localStorage.getItem('dut.lingshui.walk.2'))""")
        def view_ready():
            page.wait_for_function("""()=>!fatal.hidden||document.querySelectorAll('.view-card img').length>0&&
             [...document.querySelectorAll('.view-card img')].every(i=>i.complete&&i.naturalWidth>0)""")
            page.wait_for_timeout(270)
            ensure()
            assert page.evaluate("()=>document.getElementById('page').scrollWidth<=document.getElementById('page').clientWidth+2")
        def restore():
            n=len(ready);ext=page.evaluate_handle("""()=>{
             const e=view.getContext('webgl2').getExtension('WEBGL_lose_context');e.loseContext();return e}""")
            page.wait_for_selector('#fatal:not([hidden])');page.wait_for_timeout(470)
            ext.evaluate('e=>e.restoreContext()');ext.dispose()
            page.wait_for_selector('#fatal',state='hidden')
            entered()
            assert len(ready)==n+1,(n,ready)
            shot('recovery'+str(n))
        try:
            page.goto(url,wait_until='load')
            info=page.evaluate("""()=>{const gl=view.getContext('webgl2');if(!gl)return null;
            const inf=gl.getExtension('WEBGL_debug_renderer_info');
            return [gl.getParameter(inf?inf.UNMASKED_RENDERER_WEBGL:gl.RENDERER),gl.getContextAttributes().antialias]}""")
            log('GPU',arg.channel,browser.version,info)
            assert info
            page.wait_for_function('window.gameStarted||!fatal.hidden');ensure(frame=False)
            shot('cover')
            if arg.fine:
                tap('#launchKey');tap('[data-act=quickProfile][data-val=fine]')
                tap('[data-act=tripToggle][data-val=autoQuality]');tap('[data-act=closeTrip]')
            tap('#fastStart')
            if not arg.legacy_lake:
                page.locator('#nick').fill('松间雪')
                page.wait_for_timeout(320);shot('studio')
                tap('[data-act=saveLook]')
            if arg.break_entry:restore()
            else:entered()
            if arg.fine:assert ready[-1]['quality']==2 and ready[-1]['shadow']==4096
            if arg.lite:assert ready[-1]['quality']==0
            if arg.legacy_lake and not arg.lite:
                assert ready[-1]['quality']==2 and ready[-1]['mirror']==960 and ready[-1]['shadow']==4096
                assert saved()['lens'] and abs(saved()['last']['x']+329.8)<.15
                log('PASS v2 lake save without lens field')
            page.wait_for_timeout(510);shot('entry');ensure()
            initial=saved()
            original=initial['last']
            assert original
            assert page.evaluate("document.getElementById('hud').classList.contains('isTouch')")==arg.touch
            if arg.all:
                tap('#weather');view_ready();shot('weather')
                tap('[data-act=scenery]');view_ready();shot('scenery')
                ids=page.locator('[data-act=scenicGo]').evaluate_all('buttons=>buttons.map(x=>x.dataset.val)')
                manifest=Path(__file__).resolve().parents[1]/'assets/scenic.json'
                assert ids==[s['id'] for s in json.loads(manifest.read_text(encoding='utf8'))],ids
                assert page.locator('#page h2').inner_text()=='取景地图鉴'
                for index,id in enumerate(ids):
                    if index>0:
                        tap('#weather');tap('[data-act=scenery]');view_ready()
                    t=time.monotonic()
                    tap('[data-act=scenicGo][data-val='+id+']')
                    page.wait_for_selector('#panel',state='hidden')
                    page.wait_for_function('()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))')
                    ensure();s=saved();log(id,round(time.monotonic()-t,3),s['season'],s['period'],s['last']['x'],s['last']['z'])
                    assert s['name']=='松间雪'
                    shot('site-'+id)
                    if id=='lake' and arg.recover:restore()
                tap('#weather');tap('[data-act=scenicBack]');page.wait_for_selector('#panel',state='hidden')
                s=saved()
                assert max(abs(s['last'][k]-original[k]) for k in ('yaw','pitch','x','z'))<.02,s['last']
                assert s['season']==initial['season']==3 and s['period']==initial['period']
                assert s['skyTime']==initial['skyTime'] and s['weather']==initial['weather']
                ensure();log('PASS',len(ids),'views and return')
            if arg.recover and not arg.all:restore()
            if arg.repeat:
                before=saved()['quality']
                restore()
                if arg.break_entry or arg.recover:
                    assert ready[-1]['quality']==0 and not ready[-1]['shadow'] and not ready[-1]['mirror']
                    assert saved()['quality']==before
                    log('PASS temporary protection retained selected tier',before)
            if not arg.touch:
                page.keyboard.down('w');page.wait_for_timeout(780);page.keyboard.up('w')
                page.keyboard.press('v');page.wait_for_timeout(450);ensure();shot('third')
                page.keyboard.press('b');page.wait_for_timeout(500);ensure();shot('bike')
                page.keyboard.press('b');page.keyboard.press('v')
                page.keyboard.press('m');page.wait_for_selector('#placeQuery')
                page.fill('#placeQuery','主楼');tap('#placeList [data-act=place][data-val=main]')
                tap('#selection [data-act=teleport][data-val=main]');page.wait_for_selector('#panel',state='hidden')
                page.wait_for_timeout(390);ensure()
                page.keyboard.press('p');page.wait_for_selector('.lc-shutter')
                tap('.lc-shutter');page.wait_for_selector('[data-act=album-back]')
                ensure();shot('camera')
                page.keyboard.press('Escape');page.wait_for_timeout(230)
                page.keyboard.press('Escape');page.wait_for_timeout(260)
                ensure()
                page.reload(wait_until='domcontentloaded');tap('#fastStart');entered();ensure()
                assert saved()['name']=='松间雪'
                log('PASS movement, bike, map, shutter, reload')
            assert not issues,issues
            assert len(lost)==int(arg.recover)+int(arg.repeat)+int(arg.break_entry),lost
            log('PASS',len(ready),'ready events,',len(lost),'intentional losses, no JS or GL error')
        except Exception:
            log('FAILED',errors)
            shot('failed')
            raise
        finally:
            if out:(out/'log.txt').write_text('\n'.join(reports),encoding='utf8')
            browser.close()

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('html',type=Path);p.add_argument('--out',type=Path)
    p.add_argument('--channel',default='msedge')
    p.add_argument('--width',type=int,default=1440);p.add_argument('--height',type=int,default=810)
    p.add_argument('--dpr',type=float,default=1)
    for flag in ('fine','soft','offline','lite','touch','all','recover','repeat','break-entry','legacy-lake'):
        p.add_argument('--'+flag,action='store_true')
    run(p.parse_args())
