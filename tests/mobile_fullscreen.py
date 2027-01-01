"""Mobile entry and fullscreen transitions. Run with python -B tests/mobile_fullscreen.py.

Use native Chromium fullscreen for the happy path. Exercise denials, legacy
WebKit and installed-mode signals independently in a loopback-only build.
"""
import argparse
import math
from pathlib import Path
from tempfile import TemporaryDirectory

from phone_touch import make_html, Touch, sync_playwright
from session_browser import view


def exercise(page, out):
    t = Touch(page, None, False)
    js = t.js
    page.wait_for_function("window.gameStarted || !fatal.hidden", timeout=180000)
    assert page.locator('#fatal').is_hidden(), page.locator('#fatalReason').inner_text()
    t.run("""profile.audio=false;profile.still=true;joinCampus=false;
        window.requests=[];window.root=document.documentElement;
        window.nativeFull=root.requestFullscreen.bind(root);
        root.requestFullscreen=opts=>{
          requests.push([navigator.userActivation.isActive,opts.navigationUI]);
          return nativeFull(opts)
        }""")

    def waiting():
        t.wait("metrics.turnPhone&&dom('rotatePhone').open")
        assert js("dom('rotatePhone').contains(document.elementFromPoint(innerWidth/2,innerHeight/2))")

    def leave():
        page.evaluate("document.exitFullscreen()")
        waiting()

    def capture(name):
        t.tick()
        clipped = page.evaluate("""() => {
          const el=rotatePhone, vv=visualViewport;
          const bad=[...el.querySelectorAll('button:not([hidden])')].filter(b=>{
            const r=b.getBoundingClientRect();
            return r.left<0||r.top<0||r.right>vv.width+1||r.bottom>vv.height+1||r.height<44||
              !b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
          }).map(b=>b.id||b.dataset.act);
          if(el.scrollWidth>el.clientWidth+1)bad.push('width');
          return bad
        }""")
        assert not clipped, (name, clipped)
        if out:
            page.screenshot(path=out/(name+'.png'), scale='css', animations='disabled')

    # Real click, delayed fullscreen promise and creator. The first title
    # interaction needs neither an extra confirmation nor a separate tap.
    t.tap('#fastStart')
    t.wait("!!creator&&document.fullscreenElement===root&&!metrics.turnPhone")
    assert js("requests") == [[True, 'hide']]
    # A visual keyboard can cover most of a landscape view and move its
    # origin. Keep the focused text box accessible without resizing WebGL.
    t.act('style','tab3')
    t.tap('#major')
    canvas = js("[screenCanvas.width,screenCanvas.height]")
    for height, offset in [(165,0),(134,30),(200,8)]:
        page.evaluate("""([height,offset])=>{
          Object.defineProperty(visualViewport,'height',{configurable:true,value:height});
          Object.defineProperty(visualViewport,'offsetTop',{configurable:true,value:offset});
          visualViewport.dispatchEvent(new Event('resize'));
        }""",[height,offset])
        t.tick()
        y = page.locator('#major').bounding_box()
        assert y['y']>=offset and y['y']+y['height']<=offset+height, y
        assert page.evaluate("getComputedStyle(major).fontSize==='16px'")
        assert js("[screenCanvas.width,screenCanvas.height]")==canvas
    page.evaluate("""delete visualViewport.height;delete visualViewport.offsetTop;
        visualViewport.dispatchEvent(new Event('resize'));major.blur()""")
    t.tick()
    assert page.evaluate("!document.querySelector('.workshop').style.translate")
    t.act('cancelLook')
    t.wait("!creator&&!dom('parcel').hidden")
    page.evaluate("document.exitFullscreen()")
    t.tick()
    assert js("!metrics.turnPhone&&!dom('rotatePhone').open")
    print("PASS native touch activation, creator and return to title", flush=True)

    # A rejected or unsupported entry cannot spawn a player, join a room,
    # advance the film or leave the user without a way out.
    t.run("""Object.assign(profile,{name:'凌水',enrolled:true,arrived:true});
       window.allow=false;
       root.requestFullscreen=opts=>{
         requests.push([navigator.userActivation.isActive,opts.navigationUI]);
         return allow?nativeFull(opts):Promise.reject(new Error('denied'))
       }""")
    t.tap('#enterGate')
    waiting()
    t.wait("dom('rotateHelp').textContent.includes('允许')")
    assert js("activeScene==='intro'&&!creator&&!introState.queue&&requests.length===2")
    page.keyboard.press('Escape')
    waiting()
    for w, h in [(844,390),(568,240),(667,205)]:
        page.set_viewport_size(dict(width=w, height=h))
        capture(f'blocked-{w}')
    t.tap('#cancelScreen')
    assert js("!metrics.turnPhone&&activeScene==='intro'")
    page.set_viewport_size(dict(width=844,height=390))
    t.run("window.retry=root.requestFullscreen;root.requestFullscreen=root.webkitRequestFullscreen=undefined")
    t.tap('#enterGate')
    waiting()
    assert js("dom('turnScreen').hidden&&dom('rotateHelp').textContent.includes('主屏幕')")
    capture('unsupported')
    t.tap('#cancelScreen')
    t.run("root.requestFullscreen=retry;allow=true")
    t.tap('#enterGate')
    t.wait("activeScene==='walk'&&!metrics.turnPhone")
    t.frame(3)
    assert js("requests.length===3")
    print("PASS rejected and unsupported requests, compact layouts and retry", flush=True)
    assert js("visualOptions.handheld&&visualOptions.phoneBudget>0")
    # A slow walk shifts the radar by fractions of a pixel. The heading
    # and the final position must still be exact.
    radar=js("""(()=>{
      const {x,z,yaw}=walker;
      let paints=0;
      const draw=mapDraw;
      try{
       mapDraw=(...args)=>{paints++;return draw(...args)};
       stillRadar=null;walker.speed=2;
       for(let i=0;i<60;i++){walker.x=x+i/30;paintMini()}
       const count=paints;
       walker.speed=0;walker.yaw+=.6;paintMini();
       return [count,stillRadar.x===walker.x&&stillRadar.yaw===walker.yaw]
      }finally{
       mapDraw=draw;Object.assign(walker,{x,z,yaw,speed:0});stillRadar=null
      }
    })()""")
    assert 1<radar[0]<15 and radar[1],radar
    print('PASS slow walk, radar repaints per 60 updates',radar[0],flush=True)

    # A real drag sets a new forward direction for the left thumb.
    # Verify the player's displacement, then wait past the former idle timer.
    t.run("chooseTravelView(true);updateHUD(true)")
    bearing=js("walker.yaw")
    t.drag([[(390+f*200,182)] for f in (0,.25,.5,.75,1.)])
    t.frame(2)
    side,x0,z0=js("[walker.yaw,walker.x,walker.z]")
    assert side-bearing>.32,(bearing,side)
    x,y,w,h=t.box('#joystick')
    x+=w/2
    y+=h/2
    t.event('touchStart',[(x,y)])
    try:
        t.event('touchMove',[(x,y-.5*h)])
        t.frame(14,35)
        x1,z1=js("[walker.x,walker.z]")
        dx,dz=x1-x0,z1-z0
        assert dx*math.sin(side)-dz*math.cos(side)>.5, (dx,dz,side)
        assert abs(dx*math.cos(side)+dz*math.sin(side))<.05, (dx,dz,side)
        assert js("walker.yaw")==side
    finally:
        t.event('touchEnd',[])
    t.frame(120,50)
    assert js("walker.yaw")==side
    t.run("chooseTravelView(false);updateHUD(true)")
    print('PASS third-person joystick follows the view and keeps the idle camera steady',flush=True)

    # A system exit while moving must release both inputs. The scene clock
    # and body stay fixed until a fresh gesture, even after a rotation.
    page.keyboard.down('w')
    t.frame(6)
    assert js("walker.speed>0")
    leave()
    saved = js("[walker.x,walker.z,elapsed]")
    page.keyboard.up('w')
    page.keyboard.press('b')
    t.frame(30)
    assert js("[walker.x,walker.z,elapsed]") == saved
    assert js("!pressed.size&&!dragging&&stick.pointer===null&&!walker.bike&&requests.length===3")
    page.set_viewport_size(dict(width=390,height=844))
    t.wait("dom('rotateTitle').textContent.includes('横屏')")
    page.set_viewport_size(dict(width=844,height=390))
    waiting()
    assert js("requests.length===3")
    capture('resume')
    t.tap('#turnScreen')
    t.wait("!metrics.turnPhone&&!!document.fullscreenElement")
    assert js("requests.length===4")
    t.frame(5)
    assert js("elapsed") > saved[-1]
    print("PASS pause and release on exit, portrait turn, resume without request loop", flush=True)

    # The modal should not change which film or play state is active.
    t.run("toTitle();enterGame('ride');tickTest(8)")
    leave()
    clock = js("introState.clock")
    t.frame(10)
    assert js("introState.paused&&introState.clock")==clock
    t.tap('#turnScreen')
    t.wait("!metrics.turnPhone&&!introState.paused")
    t.run("pauseFilm(true)")
    leave()
    t.tap('#turnScreen')
    t.wait("!metrics.turnPhone")
    assert js("introState.paused")
    t.run("toTitle()")
    page.evaluate("document.exitFullscreen()")

    # Installed iPhone shell, then Safari's prefixed, non-Promise API.
    t.run("""root.requestFullscreen=undefined;
        Object.defineProperty(navigator,'standalone',{value:true,configurable:true})""")
    t.tap('#fastStart')
    t.wait("activeScene==='walk'&&!metrics.turnPhone")
    assert js("!document.fullscreenElement&&requests.length===6")
    t.run("""toTitle();delete navigator.standalone;
        window.webkitRoot=null;
        Object.defineProperty(document,'webkitFullscreenElement',{get:()=>webkitRoot});
        root.webkitRequestFullscreen=()=>{
          webkitRoot=root;document.dispatchEvent(new Event('webkitfullscreenchange'))
        }""")
    t.tap('#fastStart')
    t.wait("!!webkitRoot&&!metrics.turnPhone&&activeScene==='walk'")
    t.run("webkitRoot=null;document.dispatchEvent(new Event('webkitfullscreenchange'))")
    waiting()
    assert js("dom('fatal').hidden")
    print("PASS film pause state, installed iOS and prefixed fullscreen events",flush=True)
    # A suspended game may lose the GL context in the background.
    # Recovery must take precedence, and restore the gate when complete.
    t.run("screenCanvas.dispatchEvent(new Event('webglcontextlost',{cancelable:true}))")
    assert js("metrics.contextLost&&!dom('fatal').hidden&&!dom('rotatePhone').open")
    t.tick()
    assert page.locator('#rescue').is_visible()
    t.run("screenCanvas.dispatchEvent(new Event('webglcontextrestored'))")
    waiting()
    assert js("!metrics.contextLost&&dom('fatal').hidden")
    t.tap('#turnScreen')
    t.wait("!!webkitRoot&&!metrics.turnPhone&&activeScene==='walk'")
    print("PASS accessible recovery while paused and fullscreen after recovery",flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path)
    out = parser.parse_args().output
    if out:
        out.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        file = Path(tmp)/'screen.html'
        html = make_html(file, [0, 44, 21, 44])
        file.write_text(html, encoding='utf8')
        server, url = view.local_preview(file)
        browser = view.launch(pw,'cpu')
        errors = []
        try:
            size = dict(width=844, height=390)
            mobile = dict(viewport=size,screen=size,is_mobile=True,has_touch=True,
                          reduced_motion='reduce',device_scale_factor=2.75)
            # Stop after the first inline script, as on a slow connection.
            menu = html.split('</script>',1)[0]+'</script>'
            for context in [mobile,dict(viewport=size)]:
                page = browser.new_page(**context)
                page.on('pageerror',lambda e:errors.append(str(e)))
                page.evaluate("html=>{document.open();document.write(html)}",menu)
                if context is mobile:
                    assert page.locator('meta[name="apple-mobile-web-app-capable"]').get_attribute('content') == 'yes'
                    page.tap('#fastStart')
                    page.wait_for_function('!!document.fullscreenElement')
                    assert page.evaluate("campusConnect()==='lakeStart'")
                else:
                    page.click('#fastStart')
                    assert page.evaluate("!campusScreen.handheld&&!document.fullscreenElement")
                page.close()
            print('PASS early activation before game code and unaffected desktop',flush=True)
            page = browser.new_page(**mobile)
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.route('**/*',lambda r:r.continue_() if r.request.url.startswith((url,'blob:','data:')) else r.abort())
            page.goto(url,timeout=180000)
            exercise(page, out)
            assert not errors, errors
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__=='__main__':
    main()
