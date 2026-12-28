"""Chromium HUD layout and hit tests with isolated saves and no network.

python -B tests/hd10_hud.py --channel msedge --out ../uitest/check

The private session test harness uses real UI and controls, a stopped clock,
and synthetic online status and safe-area values. For the uninstrumented
WebGL walk and scenic presets, also run tests/hd09_browser.py with --all.
"""
import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

from session_browser import private_build, view


# CSS pixels. Insets are top, right, bottom, left in device orientation.
SIZES = [
    (320, 568, (0, 0, 0, 0)), (360, 740, (24, 0, 24, 0)),
    (390, 844, (47, 0, 34, 0)), (430, 932, (59, 0, 34, 0)),
    (472, 800, (0, 0, 0, 0)), (473, 800, (0, 0, 0, 0)),
    (568, 320, (0, 0, 0, 0)), (667, 375, (0, 0, 0, 0)),
    (740, 360, (0, 44, 21, 44)), (844, 390, (0, 47, 21, 47)),
    (1024, 768, (0, 0, 0, 0)), (1440, 810, (0, 0, 0, 0)),
]

SCAN = """() => {
 const get = id => document.getElementById(id);
 const rect = el => el.getBoundingClientRect();
 const tracks = [...document.querySelectorAll(
   '#hudHeader button,#hudStar,#dayGuide,#objective,#minimap,#tutorial button,#chatLine,#chatBox .cross'
 )].filter(el=>el.offsetWidth && getComputedStyle(el).visibility==='visible');
 const failures=[], controls={};
 for (const el of tracks) {
   const id = el.id || el.dataset.act, r = rect(el);
   controls[id]=[r.x,r.y,r.width,r.height].map(Math.round);
   const points=[.2,.5,.8].flatMap(x=>[.2,.5,.8].map(y=>
     document.elementFromPoint(r.left+x*r.width,r.top+y*r.height)));
   if(points.some(p=>!el.contains(p))) failures.push(id+' covered');
 }
 const w=get('weather'), s=document.querySelector('#utilities [data-act=settings]');
 const a=rect(w), b=rect(s), place=rect(get('place'));
 const short = get('hud').classList.contains('isTouch')?44:40;
 if(Math.abs((a.top+a.bottom-b.top-b.bottom)*.5)>1 || a.right>b.left ||
    b.left-a.right>8 || place.right>a.left || place.left>=innerWidth*.5 ||
    b.right<innerWidth*.7 || a.height<short || b.height<short)failures.push('row');
 if(!w.textContent.trim() || !w.getAttribute('aria-label')?.includes(w.textContent) ||
    w.scrollWidth>w.clientWidth+1)failures.push('weather label');
 if(getComputedStyle(w.querySelector('.ico')).color!==getComputedStyle(w).color)
   failures.push('weather icon contrast');
 if(get('loc').getBoundingClientRect().width<42) failures.push('place collapsed');
 for(const el of [get('here'),get('utilities'),get('utilityActions'),get('hudHeader')])
   if(el.scrollWidth>el.clientWidth+1)failures.push(el.id+' overflow');
 return {controls,failures};
}"""


def check(page, out):
    def js(code):
        return page.evaluate('s=>window.sessionEval(s)', code)

    def tap(css):
        page.locator(css).first.tap()

    page.wait_for_function("window.gameStarted || !fatal.hidden", timeout=180000)
    assert page.locator('#fatal').is_hidden(), page.locator('#fatalReason').text_content()
    js("profile.audio=false;profile.still=true;profile.quality=0;applyQuality();paintEntry()")
    tap('#fastStart')
    page.fill('#nick', '雪中漫步')
    tap('[data-act=saveLook]')
    js("tickTest();updateHUD(true)")
    assert js("activeScene==='walk' && touched")
    assert page.locator('#weather').text_content() == '初雪 · 蓝调'
    for sel, name in [('#weather', 'weather'), ('#utilities [data-act=settings]', 'settings'),
                      ('#place', 'map')]:
        tap(sel)
        assert js('panelKey') == name
        if name == 'weather':
            assert page.locator('#page .weather-swatch').count() == 8
            tap('[data-act=season][data-val="2"]')
            tap('[data-act=period][data-val="3"]')
        tap('#book>.cross')
    assert page.locator('#weather').text_content() == '金秋 · 星夜'
    page.locator('#weather').focus()
    page.keyboard.press('Enter')
    assert js('panelKey') == 'weather'
    page.keyboard.press('Escape')
    assert page.evaluate('document.activeElement===weather')
    js("""window.originalState=net.status;window.online=false;
          net.worldAvailable=()=>true;
          net.status=()=>window.online?{...originalState(),online:true,count:128,state:'online'}:originalState();
          dom('landmark').hidden=true;dom('messages').replaceChildren();void 0""")
    reports=[]
    for width, height, insets in SIZES:
        page.set_viewport_size(dict(width=width, height=height))
        page.evaluate("""arr=>['top','right','bottom','left'].forEach((e,i)=>
           document.documentElement.style.setProperty('--test-'+e,arr[i]+'px'))""", insets)
        for state in ['welcome', 'walk', 'online', 'route', 'banner', 'typing', 'desktop']:
            js("""hideChat();clearRoute();dom('chatLine').hidden=true;dom('tutorial').hidden=true;
                  dom('messages').replaceChildren();""")
            js(f"touched={str(state!='desktop').lower()};window.online={str(state not in ('welcome','walk')).lower()};updateHUD(true)")
            js("put('loc','大连理工大学西山生活区大学生服务中心')")
            if state=='welcome':
                js("guideBrief('welcome',true)")
            if state=='route':
                js("startRoute(stop('bo'));routeUpdate();void 0")
            if state=='banner':
                js("receiveMessage({id:'test',name:'栏杆边的同学',text:'下课一起去凌水湖拍雪景吗？'})")
            if state=='typing':
                js("openChat()")
            record=page.evaluate(SCAN)
            y, right, _, left = insets
            for name in ('weather','settings','place','hudStar'):
                x, top, w, _ = record['controls'][name]
                if x<left-1 or top<y-1 or x+w>width-right+1:
                    record['failures'].append(name+' unsafe')
            key=f'{width}-{height}-{state}'
            reports.append(dict(key=key,**record))
            if record['failures']:
                print('CHECK',key,record,flush=True)
            if out and (record['failures'] or width in (320,390,740,1440) and state in ('online','route')):
                page.screenshot(path=out/(key+'.png'))
        assert page.locator('#toggleHudHeader').is_hidden()
        js("touched=true;updateHUD(true)")
        toggle=page.locator('#toggleHudHeader')
        toggle.tap()
        assert toggle.get_attribute('aria-expanded')=='false'
        assert page.locator('#weather').is_hidden() and page.locator('#here').is_hidden()
        for selector in ('#hudStar','#chatDock','#joystick','#actionbar'):
            assert page.locator(selector).is_visible(), (width,selector)
        js("updateHUD(true)")
        assert page.locator('#utilityActions').is_hidden()
        toggle.tap()
        assert toggle.get_attribute('aria-expanded')=='true' and page.locator('#weather').is_visible()
    if out:
        (out/'layouts.json').write_text(json.dumps(reports,ensure_ascii=False,indent=1),encoding='utf-8')
    assert not any(r['failures'] for r in reports)
    print('PASS weather, settings, map, label refresh, keyboard return and',
          len(reports),'HUD layouts with nine touch probes per control')


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--channel')
    p.add_argument('--out', type=Path)
    args=p.parse_args()
    if args.out:
        args.out.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        file=Path(tmp)/'hud.html'
        private_build(file,False)
        original=file.read_text(encoding='utf-8')
        head,tail=original.split('</style>',1)
        for edge in ('top','right','bottom','left'):
            head=head.replace('env(safe-area-inset-'+edge+')','var(--test-'+edge+',0px)')
        file.write_text(head+'</style>'+tail,encoding='utf-8')
        browser=(pw.chromium.launch(channel=args.channel, headless=True,
                                    args=['--disable-background-networking'])
                 if args.channel else view.launch(pw,'cpu'))
        server, address = view.local_preview(file)
        try:
            page=browser.new_page(viewport={'width':320,'height':568},has_touch=True,
                                  is_mobile=True,reduced_motion='reduce')
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.route('**/*', lambda r: r.continue_() if r.request.url == address or r.request.url.startswith(('data:','blob:')) else r.abort())
            page.goto(address,timeout=180000)
            check(page,args.out)
            assert not errors, errors
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__=='__main__':
    main()
