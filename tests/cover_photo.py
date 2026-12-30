"""Check captions, real JPEG export and mobile layouts.

Pass --only fountain,lianli to reshoot individual spreads in an existing album.
"""
from pathlib import Path
import argparse, shutil
from playwright.sync_api import Error as PlaywrightError, sync_playwright

CAPTIONS = [
    ('lake','晚风吹过，桥下的灯也跟着晃。'), ('main','下课以后，主楼的灯一盏盏亮起来。'),
    ('ling','今夜，月光也在读书。'), ('west','第一次来时，箱子比我还着急。'),
    ('hill','上坡慢一点，等等后面的同学。'), ('bridge','天黑了，沿着桥灯往回走。'),
    ('bo','借一本书，坐到日落。'), ('road','风一吹，树荫也在赶课。'),
    ('ginkgo','捡一片银杏，夹进书里。'), ('fountain','曲子响了，水面开了一朵花。'),
    ('bochuan','松枝挂着雪，晚自习的灯亮了。'), ('lianli','那年一起看雪的人，今天也在身边。'),
]

def run(args):
    scenes=CAPTIONS if args.full_album else CAPTIONS[:3]
    if args.only is not None:
        ids=[key.strip() for key in args.only.split(',')]
        captions=dict(CAPTIONS)
        if len(ids)!=len(set(ids)) or not all(key in captions for key in ids):
            raise SystemExit('Choose distinct camera IDs from '+', '.join(captions))
        scenes=[(key,captions[key]) for key in ids]
    folder=args.out.resolve();folder.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as pw:
        engine={'executable_path':shutil.which('chromium')} if args.channel=='chromium' and shutil.which('chromium') else {'channel':args.channel}
        switches=['--disable-background-networking']
        if args.soft:switches+=['--use-angle=swiftshader','--enable-unsafe-swiftshader']
        b=pw.chromium.launch(**engine,headless=True,args=switches)
        # On a phone the game is held horizontally, even for a 3:4 photo.
        tall=args.height>args.width
        w,h=(args.height,args.width) if args.touch and tall else (args.width,args.height)
        page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=1,has_touch=args.touch,accept_downloads=True)
        errors=[]
        page.set_default_timeout(180000 if args.soft else 45000)
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text[:480]) if m.type=='error' else print(m.text[:210]) if m.type=='info' else None)
        url='http://127.0.0.1/game.html' if args.offline else args.html.resolve().as_uri()
        def local(r):
            if args.offline and r.request.url==url and r.request.is_navigation_request():
                r.fulfill(content_type='text/html; charset=utf-8',body=args.html.read_bytes())
            elif r.request.url==url or r.request.url.startswith(('blob:','data:')):r.continue_()
            else:errors.append('Unexpected external request');r.abort()
        page.route('**/*',local)
        if args.offline:page.context.set_offline(True)
        def hit(css):
            el=page.locator(css).first
            if args.touch:el.tap()
            else:el.click()
        def check():
            assert page.locator('#fatal').is_hidden() and not errors,errors
        def shot(name):
            # A fine-detail frame can take longer to composite on SwiftShader
            # than to prepare. Use the same budget as the other soft captures.
            page.screenshot(path=folder/(name+'.png'),timeout=120000 if args.soft else 30000)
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
            page.goto(url,wait_until='load',timeout=150000)
            page.wait_for_function('window.gameStarted||!fatal.hidden',timeout=150000);check()
            hit('#launchKey');hit('[data-act=quickProfile][data-val=fine]')
            hit('[data-act=tripToggle][data-val=autoQuality]')
            if args.touch:hit('[data-act=tripSection][data-val=audio]')
            hit('[data-act=tripToggle][data-val=audio]')
            hit('[data-act=closeTrip]');hit('#fastStart');page.fill('#nick','凌水拍照');hit('[data-act=saveLook]')
            page.wait_for_function("!fatal.hidden||(!hud.hidden && preparing.hidden && view.dataset.stage==='校园漫游')",timeout=145000)
            check()
            for id,phrase in scenes:
                print('Capture',id,flush=True)
                hit('#weather')
                card='[data-act=scenicGo][data-val='+id+']'
                if not page.locator(card).count():hit('[data-act=scenery]')
                hit(card)
                page.wait_for_timeout(600)
                if args.touch:
                    hit('#quickMenu');hit('#actionbar [data-act=camera]')
                else:page.keyboard.press('p')
                page.wait_for_selector('.lc-shutter')
                if args.touch and tall:
                    for _ in range(3):hit('[data-act=album-format]')
                assert page.locator('.lc-format').inner_text().strip()==('3∶4' if tall else '16∶9')
                assert page.locator('#lc-atlas-tip').is_visible() and not page.locator('#messages [data-walk]').count()
                page.wait_for_timeout(440);shot(id+'-finder')
                hit('.lc-shutter')
                page.wait_for_selector('#lc-print');check()
                assert page.locator('[data-act=album-paper][aria-pressed=true]').get_attribute('data-val')=='4'
                assert page.locator('[data-act=album-paper]').count()==6
                page.evaluate("window.lastPhoto=document.getElementById('lc-print').src")
                page.locator('#lc-caption').fill(phrase)
                page.wait_for_function("""()=>{const img=document.getElementById('lc-print');return img&&img.complete&&img.naturalWidth>500&&img.src!==window.lastPhoto}""")
                assert page.locator('#lc-print').evaluate('im=>im.naturalHeight>im.naturalWidth')==tall
                shot(id+'-print')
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
            print('PASS',len(scenes),'places,',len(scenes)*2,'exports, no errors')
        except Exception:
            print(errors,flush=True)
            try:shot('failed')
            except PlaywrightError as exc:print('Could not save diagnostic frame',exc,flush=True)
            raise
        finally:b.close()

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('html',type=Path);p.add_argument('--channel',default='msedge')
    p.add_argument('--width',type=int,default=1440);p.add_argument('--height',type=int,default=810)
    selection=p.add_mutually_exclusive_group()
    selection.add_argument('--full-album',action='store_true')
    selection.add_argument('--only',help='Comma-separated camera IDs for a partial reshoot')
    p.add_argument('--offline',action='store_true')
    p.add_argument('--soft',action='store_true')
    p.add_argument('--touch',action='store_true');p.add_argument('--out',type=Path,required=True)
    run(p.parse_args())
