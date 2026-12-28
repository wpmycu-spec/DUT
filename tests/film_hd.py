"""Play a complete admission film through the real HTML and enter campus on its last shot."""
import argparse,time
from pathlib import Path
from playwright.sync_api import sync_playwright

def test(a):
    with sync_playwright() as pw:
        b=pw.chromium.launch(headless=True,channel=a.channel,args=['--disable-background-networking','--disable-component-update'])
        p=b.new_page(viewport={'width':1536,'height':864},device_scale_factor=1.25)
        p.set_default_timeout(90000)
        errors=[];places=[];frames=0
        p.on('pageerror',lambda e:errors.append(str(e)))
        def log(m):
            if m.type=='error' or 'Context Lost' in m.text or 'INVALID_' in m.text:errors.append(m.text[:550])
            if m.type=='info':print(m.text[:300],flush=True)
        p.on('console',log)
        p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(('file:','data:','blob:')) else r.abort())
        try:
            p.goto(a.html.resolve().as_uri(),wait_until='load')
            p.click('#launchKey')
            p.click('[data-act=quickProfile][data-val=fine]')
            p.click('[data-act=tripToggle][data-val=audio]')
            p.click('[data-act=tripToggle][data-val=autoQuality]')
            p.locator('[data-act=closeTrip]').first.click()
            p.click('#unseal');p.fill('#recipient','凌水新生')
            if a.full:p.click('#rideVersion')
            p.click('#document [data-act=ride]');p.click('#atelier [data-act=saveLook]')
            p.wait_for_function("!fatal.hidden||(!cinema.hidden&&preparing.hidden&&view.dataset.stage==='校园漫游')")
            assert p.locator('#fatal').is_hidden(),p.locator('#fatalReason').text_content()
            duration=float(p.locator('#scrub').get_attribute('max'))
            assert (duration>65)==a.full,duration
            start=time.monotonic();last=-1
            while time.monotonic()-start<duration+45:
                test=p.evaluate("""()=>{
                 const gl=view.getContext('webgl2');
                 const cv=document.createElement('canvas');cv.width=48;cv.height=28;
                 const ctx=cv.getContext('2d');ctx.drawImage(view,0,0,48,28);
                 const colours=new Set(new Uint32Array(ctx.getImageData(0,0,48,28).data.buffer)).size;
                 return [+scrub.value,filmPlace.textContent,hud.hidden,gl.isContextLost(),gl.getError(),fatal.hidden,colours]
                }""")
                t,name,waiting,lost,err,ok,n=test
                assert not errors,errors
                assert ok and not err and not lost and n>10,test
                frames+=1
                if not waiting:break
                if not places or name!=places[-1]:
                    places.append(name);print('shot',round(t,1),name,n,flush=True)
                assert t>=last,last
                last=t;p.wait_for_timeout(900)
            assert p.locator('#hud').is_visible() and p.locator('#cinema').is_hidden()
            assert len(places)>=4 and last>=duration-3.5
            p.keyboard.down('w');p.wait_for_timeout(1300);p.keyboard.up('w');p.keyboard.press('m')
            p.wait_for_selector('#placeQuery')
            assert not errors,errors
            print('PASS',a.channel,b.version,'total',duration,'samples',frames,'locations',len(places),flush=True)
        finally:b.close()
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('html',type=Path)
    p.add_argument('--channel',default='msedge');p.add_argument('--full',action='store_true')
    test(p.parse_args())
