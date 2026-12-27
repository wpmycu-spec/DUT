"""Render the actual playable arrival camera for each map stop.

Examples (from the repository root).
    python3 -B tests/walk_views.py --soft --output review/walk
    python3 -B tests/walk_views.py --stops bridge,west --third --bike --width 844 --height 390 --touch

For auditing without a UI, copy each completed frame directly from the
drawing buffer in the same task. There are no changes to the exported game.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
import argparse
import base64
import json

from session_browser import private_build, sync_playwright, view


SHOT = r"""({id,bike,third})=>{
 const s=stop(id);
 if(!s)throw Error('Unknown campus stop '+id);
 profile.third=third;
 moveTo(id);
 if(bike&&!walker.bike)changeTravel('bike');
 if(walker.fly||!!walker.bike!==bike||!!walker.third!==third)throw Error('Travel mismatch at '+id);
 elapsed+=1.7;
 window.testDraw=true;
 try{renderWalk(.033,true)}finally{window.testDraw=false}
 const gl=renderer.getContext();
 if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('Lost GL at '+id);
 const c=makeCanvas(36,24),g=c.getContext('2d');
 g.drawImage(screenCanvas,0,0,c.width,c.height);
 const rgb=new Uint32Array(g.getImageData(0,0,c.width,c.height).data.buffer);
 const variety=new Set(rgb).size;
 if(variety<20)throw Error('Near blank frame at '+id);
 const {x,y,z,yaw,pitch,floor}=walker,eye=camera.position.toArray();
 const drift=hypot(x-s.x,z-s.z);
 return {id,name:s.name,group:s.group,index:s.index,
  x,y,z,yaw,pitch,floor,eye,drift,fov:camera.fov,passable:passable(x,z,.284,floor),
  calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,variety,
  textures:renderer.info.memory.textures,geometries:renderer.info.memory.geometries,
  width:screenCanvas.width,height:screenCanvas.height,
  jpeg:screenCanvas.toDataURL('image/jpeg',.934).split(',')[1]}
}"""


def tour(page, opts):
    page.wait_for_function("window.gameStarted||!document.getElementById('fatal').hidden", timeout=240000)
    assert page.evaluate("!!window.gameStarted"), page.locator('#fatal').inner_text()

    def js(script):
        return page.evaluate("script=>sessionEval(script)", script)

    names = js(f"""(()=>{{
      Object.assign(profile,{{audio:false,autoQuality:false,still:true,enrolled:true,showTips:false,
          showLandmarks:false,season:{opts.season},period:{opts.period},quality:{opts.quality}}});
      applyQuality();enterGame('direct');return STOPS.map(s=>s.id)
    }})()""")
    if opts.stops:
        names = opts.stops.split(',')
    render = page.evaluate_handle("code=>sessionEval(code)", SHOT)
    summary = []
    for key in names:
        result = page.evaluate("([render,args])=>render(args)", [
            render, {"id": key, "third": opts.third, "bike": opts.bike}
        ])
        image = base64.b64decode(result.pop('jpeg'))
        assert image.startswith(b'\xff\xd8') and len(image) > 2048, key
        assert result['passable'] and result['drift'] < 2, result
        (opts.output / (key + '.jpg')).write_bytes(image)
        print(key, result['name'], result['calls'], result['triangles'],
              f"drift {result['drift']:.2f} m", flush=True)
        summary.append(result)
        (opts.output / 'views.json').write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding='utf-8')
    print('PASS rendered', len(summary), 'playable map stops', flush=True)


def run(opts):
    opts.output.mkdir(exist_ok=True, parents=True)
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        html = Path(tmp) / 'walk.html'
        private_build(html, True)
        browser = view.launch(pw, 'soft' if opts.soft else 'native')
        server, url = view.local_preview(html)
        errors = []
        try:
            page = browser.new_page(viewport={'width': opts.width, 'height': opts.height},
                                    has_touch=opts.touch, is_mobile=opts.touch)
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(m.text[:1000]) if m.type == 'error' else None)
            page.route('**/*', lambda r: r.continue_() if r.request.url.startswith((url, 'blob:', 'data:')) else r.abort())
            page.goto(url, timeout=140000)
            tour(page, opts)
            assert not errors, errors
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--soft', action='store_true')
    p.add_argument('--touch', action='store_true')
    p.add_argument('--third', action='store_true')
    p.add_argument('--bike', action='store_true')
    p.add_argument('--period', type=int, choices=range(4), default=0)
    p.add_argument('--season', type=int, choices=range(4), default=1)
    p.add_argument('--quality', type=int, choices=range(3), default=1)
    p.add_argument('--width', type=int, default=1024)
    p.add_argument('--height', type=int, default=576)
    p.add_argument('--stops')
    p.add_argument('--output', type=Path, default=Path('review') / 'walk')
    run(p.parse_args())
