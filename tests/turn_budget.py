"""Replay landscape phone or desktop turns and count the actual static draw ranges.

python -B tests/turn_budget.py --out review/turn.json
python -B tests/turn_budget.py --desktop --out review/turn-desktop.json

No hardware timing. A sample includes the main pass and, separately, a
fresh mirror if water is visible. Render resolution and view distance do
not change during the sweep. The horizon is reported separately from the
static stage. No actors, lens or sun updates are counted.
"""
import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright
import performance

PROBE = r"""
window.turnBudget=(key,tier,n)=>{
 campusProfile.place(key,tier,2,key==='west'?3:1,false);
 const [x,y,z,tx,ty,tz,f]=testPts[key],h=terrain(x,z);
 const dx=tx-x,dz=tz-z,pv=mat4(),frustum=new T.Frustum();
 const render=renderer.render,bind=renderer.setRenderTarget,rows=[];
 const hills=scene.getObjectByName('校外山脊');
 camera.near=.18;camera.updateProjectionMatrix();
 try{
  renderer.setRenderTarget=()=>{};
  renderer.render=(_,cam)=>{
   const row=rows.at(-1);
   const mirror=cam===mirrorCam;
   frustum.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
   let calls=0,tri=0;
   for(const o of staticStage.children){
    if(!o.visible||!o.layers.test(cam.layers)||o.frustumCulled&&!frustum.intersectsObject(o))continue;
    const g=o.geometry,d=g.drawRange;
    const groups=Array.isArray(o.material)?g.groups:null;
    const count=groups?groups.reduce((s,g)=>s+g.count,0):min((g.index?.count??g.attributes.position.count)-d.start,d.count);
    if(!(count>0&&count%3===0))throw Error('Empty or incomplete triangle in '+key);
    calls+=groups?groups.length:1;tri+=count/3*(o.count??1)
   }
   hills.onBeforeRender(renderer,scene,cam);
   const horizon=hills.geometry.drawRange.count/3;
   hills.onAfterRender();
   if(horizon<0||horizon>hills.geometry.drawRange.count/3)throw Error('Invalid horizon range');
   if(mirror){
    const m=mirrorBuffer;
    const pixels=m.scissorTest?m.scissor.z*m.scissor.w:m.width*m.height;
    row.mirror={calls,tri,horizon,pixels,area:m.width*m.height}
   }else row.main={calls,tri,horizon}
  };
  for(let i=0;i<n;i++){
   const angle=2*PI*i/n,c=cos(angle),s=sin(angle);
   gaze(x,h+y,z,x+dx*c-dz*s,h+ty,z+dx*s+dz*c,f);
   rows.push({degrees:i*360/n});
   fitVisibleFrame(camera.position);
   if(updateReflections(true))fitVisibleFrame(camera.position);
   campusSight.draw()
  }
 }finally{renderer.render=render;renderer.setRenderTarget=bind}
 return rows
};
"""


def run(file, args):
    performance.instrument(file, False)
    marker = 'window.onload=()=>initWorld'
    src = file.read_text()
    assert src.count(marker) == 1
    file.write_text(src.replace(marker, PROBE + '\n' + marker))
    with sync_playwright() as pw:
        browser = performance.view.launch(pw, 'cpu')
        server, url = performance.view.local_preview(file)
        try:
            touch = not args.desktop
            size = {'width': 896, 'height': 414} if touch else {'width': 1440, 'height': 900}
            page = browser.new_page(viewport=size, has_touch=touch, is_mobile=touch,
                                    device_scale_factor=2.625 if touch else 1)
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.route('**/*', lambda r: r.continue_() if r.request.url == url else r.abort())
            page.goto(url, wait_until='commit', timeout=120000)
            page.wait_for_function('window.ready||window.error', timeout=420000)
            assert not page.evaluate('window.error'), page.evaluate('window.error')
            assert page.evaluate('[innerWidth,innerHeight,matchMedia("(pointer:coarse)").matches]') == [
                size['width'], size['height'], touch]
            result = {}
            for tier in (0, 1, 2):
                group = result[tier] = {}
                for name in ('west', 'lake', 'main', 'road', 'bc', 'five', 'gym', 'lab'):
                    rows = page.evaluate('a=>turnBudget(...a)', [name, tier, args.angles])
                    assert not errors, errors
                    assert all(r['main']['tri'] > 0 for r in rows)
                    if not tier:
                        assert not any('mirror' in r for r in rows)
                    group[name] = rows
                    calls = sum(r['main']['calls'] for r in rows)/len(rows)
                    tri = sum(r['main']['tri'] for r in rows)/len(rows)
                    hills = sum(r['main']['horizon'] for r in rows)/len(rows)
                    assert 0 < hills < 56622, (name, tier, hills)
                    mirrors = [r['mirror'] for r in rows if 'mirror' in r]
                    area = sum(m['pixels'] for m in mirrors)/max(1, sum(m['area'] for m in mirrors))
                    print(f'Q{tier} {name:6} {calls:6.1f} calls {tri:8,.0f} tris + {hills:6,.0f} horizon '
                          f'{len(mirrors):2} reflections {area:5.1%} area', flush=True)
            assert any('mirror' in row for row in result[1]['lake'])
            return result
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--angles', type=int, choices=range(4, 361), default=24, metavar='N')
    parser.add_argument('--out', type=Path)
    parser.add_argument('--desktop', action='store_true', help='1440 × 900, fine pointer, DPR 1')
    options = parser.parse_args()
    with TemporaryDirectory() as folder:
        stats = run(Path(folder)/'pan.html', options)
        if options.out:
            options.out.parent.mkdir(parents=True, exist_ok=True)
            options.out.write_text(json.dumps(stats, indent=2))
