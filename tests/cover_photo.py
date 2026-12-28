"""Check the six local photo styles, caption changes, real JPEG export and mobile layouts."""
from pathlib import Path
import argparse, time
from playwright.sync_api import sync_playwright

def run(args):
    folder=args.out.resolve();folder.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel=args.channel,headless=True,args=['--disable-background-networking'])
        page=b.new_page(viewport={'width':args.width,'height':args.height},device_scale_factor=1,has_touch=args.touch,accept_downloads=True)
        errors=[]
        page.set_default_timeout(25000)
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text[:480]) if m.type=='error' else print(m.text[:210]) if m.type=='info' else None)
        page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(('file:','blob:','data:')) else r.abort())
        def hit(css):
            el=page.locator(css).first
            if args.touch:el.tap()
            else:el.click()
        def check():
            assert page.locator('#fatal').is_hidden() and not errors,errors
        def shot(name):
            page.screenshot(path=folder/(name+'.png'),timeout=30000)
        def save(name):
            with page.expect_download(timeout=12000) as item:
                hit('[data-act=album-save]')
            dest=folder/(name+'.jpg')
            item.value.save_as(dest)
            assert dest.stat().st_size>24000 and dest.read_bytes()[:2]==b'\xff\xd8'
            print(name,dest.stat().st_size,flush=True)
        def choose(value):
            selected=page.locator('[data-act=album-paper][aria-pressed=true]').get_attribute('data-val')
            if selected==str(value):return
            page.evaluate("window.lastPhoto=document.getElementById('lc-print').src")
            hit('[data-act=album-paper][data-val="'+str(value)+'"]')
            page.wait_for_function("""()=>{const img=document.getElementById('lc-print');return img&&img.complete&&img.naturalWidth>500&&img.src!==window.lastPhoto}""")
            assert page.locator('#lc-caption').is_disabled()==(value==5)
            check()
        try:
            page.goto(args.html.resolve().as_uri(),wait_until='load',timeout=150000)
            page.wait_for_function('window.gameStarted||!fatal.hidden',timeout=150000);check()
            hit('#launchKey');hit('[data-act=quickProfile][data-val=fine]')
            hit('[data-act=tripToggle][data-val=autoQuality]');hit('[data-act=tripToggle][data-val=audio]')
            hit('[data-act=closeTrip]');hit('#fastStart');page.fill('#nick','凌水拍照');hit('[data-act=saveLook]')
            page.wait_for_function("!fatal.hidden||(!hud.hidden && preparing.hidden && view.dataset.stage==='校园漫游')",timeout=145000)
            check()
            scenes=[('lake','晚风吹过，桥下的灯也跟着晃。'),('main','下课以后，主楼的灯一盏盏亮起来。'),('ling','今夜，月光也在读书。')]
            if args.full_album:
                scenes.extend([('west','第一次来时，箱子比我还着急。'),('hill','上坡慢一点，等等后面的同学。'),
                               ('bridge','天黑了，沿着桥灯往回走。'),('bo','借一本书，坐到日落。'),
                               ('road','风一吹，树荫也在赶课。'),('ginkgo','捡一片银杏，夹进书里。')])
            for index,(id,phrase) in enumerate(scenes):
                hit('#weather')
                if index>2:hit('[data-act=scenery]')
                hit('[data-act=scenicGo][data-val='+id+']')
                page.wait_for_timeout(600)
                if args.touch:hit('[data-act=camera]:visible')
                else:page.keyboard.press('p')
                page.wait_for_selector('.lc-shutter')
                page.wait_for_timeout(440);shot(id+'-finder')
                hit('.lc-shutter')
                page.wait_for_selector('#lc-print');check()
                assert page.locator('[data-act=album-paper][aria-pressed=true]').get_attribute('data-val')=='4'
                assert page.locator('[data-act=album-paper]').count()==6
                page.locator('#lc-caption').fill(phrase)
                page.wait_for_timeout(560);shot(id+'-print')
                bounds=page.locator('.lc-paper').evaluate('(s)=>[s.clientWidth,s.scrollWidth,s.clientHeight,s.scrollHeight]')
                assert bounds[1]<=bounds[0]+2,bounds
                save(id+'-cover')
                choose(5);save(id+'-clean')
                if id=='lake':
                    for value in [0,1,2,3,4]:choose(value)
                    assert page.input_value('#lc-caption')==phrase
                hit('[data-act=album-back]');page.keyboard.press('Escape')
                page.wait_for_selector('#hud:not([hidden])')
                check()
            print('PASS 6 styles,',len(scenes)*2,'exports, no errors')
        except Exception:
            print(errors,flush=True);shot('failed');raise
        finally:b.close()

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('html',type=Path);p.add_argument('--channel',default='msedge')
    p.add_argument('--width',type=int,default=1440);p.add_argument('--height',type=int,default=810)
    p.add_argument('--full-album',action='store_true')
    p.add_argument('--touch',action='store_true');p.add_argument('--out',type=Path,required=True)
    run(p.parse_args())
