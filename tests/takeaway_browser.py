"""Walk up to both faces of the real cabinet using the normal activity router.

Run python -B tests/takeaway_browser.py [--webgl] [--out review/meals].
The default keeps real instanced buffers and game logic but skips GPU calls.
"""
import argparse
from pathlib import Path
from tempfile import TemporaryDirectory
from session_browser import private_build, sync_playwright, view


def run(page,url,webgl,out):
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(url,timeout=180000)
    page.wait_for_function("window.gameStarted||!document.getElementById('fatal').hidden",timeout=240000)
    js=lambda text:page.evaluate("s=>sessionEval(s)",text)
    def expect(text):
        assert not errors,errors
        assert js("!!("+text+")"),text

    def snap(name):
        if not out:
            return
        if webgl:
            js("window.testDraw=true;try{renderWalk(.033,true)}finally{window.testDraw=false};void 0")
            expect("!renderer.getContext().isContextLost()&&!renderer.getContext().getError()")
        page.screenshot(path=out/(name+'.jpg'),quality=93,animations='disabled',timeout=90000)
    js("""Object.assign(profile,{name:'西山七舍',audio:false,showTips:false,showLandmarks:false,
      still:false,enrolled:true,third:true,arrived:true,quality:1,autoQuality:false});
      applyQuality();enterGame('direct');moveTo('pickup');tickTest(3);scanActivities();void 0""")
    expect("offers[0]?.s==='西南门取餐'&&westMeals.doors.length===2")
    expect("westMeals.doors.every(d=>d.ranges.size&&[...d.ranges.keys()].every(ref=>!!ref.attr))")
    # After a reset every matrix must be byte-for-byte identical, including
    # the inactive door, a second open and interruption during bag travel.
    js("""window.stash=[...westMeals.doors,westMeals.bag].flatMap(d=>[...d.ranges].map(([ref,q])=>
      ({raw:ref.attr.array.subarray(q.start,q.end),start:ref.attr.array.slice(q.start,q.end)})));
      window.different=()=>stash.map(({raw,start})=>raw.some((v,j)=>start[j]!==v));void 0""")
    snap('campus')
    page.keyboard.press('e')
    expect("mode?.kind==='takeaway'&&mode.side===-1")
    snap('closed')
    page.keyboard.press('e')
    js("tickTest(9);void 0")
    expect("different()[0]&&!different()[1]&&!different()[2]")
    page.keyboard.press('Escape')
    expect("!mode&&!different().some(Boolean)&&!profile.moments.includes('west-meal')")
    page.keyboard.press('e')
    for i,name in enumerate(('open','take','done'),1):
        page.locator('[data-act=takeaway-next]').tap()
        js('tickTest(29);void 0')
        if i<3:
            expect('mode.stage==='+str(i))
        snap(name)
    expect("!mode&&!different().some(Boolean)&&profile.moments.includes('west-meal')&&profile.owned.includes('takeaway')")
    for w,h in ((390,844),(844,390),(320,568)):
        page.set_viewport_size(dict(width=w,height=h))
        js("""profile.still=true;placeWalker(-135.4,147.8);tickTest(3);scanActivities();doInteract();void 0""")
        expect("mode?.kind==='takeaway'&&mode.side===1&&different().at(-1)")
        expect("""(()=>{const box=dom('activity').querySelector('.field-pane').getBoundingClientRect();
            return box.left>=0&&box.right<=innerWidth+1&&box.bottom<=innerHeight+1&&box.top>48})()""")
        page.locator('[data-act=takeaway-next]').tap()
        expect("!different()[0]&&different()[1]")
        if w==390:
            snap('streetOpen')
        page.locator('[data-act=takeaway-next]').tap()
        expect("!different().at(-1)")
        if w==390:
            snap('streetStore')
        page.locator('[data-act=takeaway-next]').tap()
        expect("!mode&&!different().some(Boolean)")
    expect("profile.moments.filter(x=>x==='west-store').length===1")
    js("""profile.still=false;moveTo('pickup');doInteract();doInteract();tickTest(23);doInteract();
      tickTest(13);void 0""")
    expect("mode?.stage===2&&different().at(-1)")
    js("moveTo('westm');scanActivities();void 0")
    expect("!mode&&!different().some(Boolean)&&!takeawayUI.nearby(walker)")
    expect("profile.owned.filter(x=>x==='takeaway').length===1&&cleanProgress(profile).moments.includes('west-meal')")
    expect("dom('fatal').hidden")
    print('PASS both sides, camera, hinges, bag, Escape, map exit, one reward and three touch layouts',flush=True)


if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--webgl',action='store_true')
    ap.add_argument('--out',type=Path)
    args=ap.parse_args()
    if args.out:
        args.out.mkdir(exist_ok=True,parents=True)
    with TemporaryDirectory() as tmp,sync_playwright() as pw:
        path=Path(tmp)/'meals.html'
        private_build(path,args.webgl)
        server,url=view.local_preview(path)
        browser=view.launch(pw,'soft')
        page=browser.new_page(viewport=dict(width=986,height=630),has_touch=True,is_mobile=True)
        page.route('**/*',lambda r:r.continue_() if r.request.url.startswith((url,'blob:','data:')) else r.abort())
        try:
            run(page,url,args.webgl,args.out)
        except Exception:
            if args.out:
                page.screenshot(path=args.out/'failure.jpg')
            raise
        finally:
            browser.close()
            server.shutdown()
            server.server_close()
