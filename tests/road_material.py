"""Render one stretch of asphalt with the real terrain shader and controlled sky.
Run python3 -B tests/road_material.py. No campus assembly or saved game is needed.
"""
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import build, view

PROBE = r"""
window.roadProbe=()=>{
 const w=128,h=80,target=new T.WebGLRenderTarget(w,h);
 const road=new T.Scene(),cam=new T.PerspectiveCamera(57,w/h,.08,64);
 const plane=new T.PlaneGeometry(68,62).rotateX(-Math.PI/2).translate(-59,0,-195);
 terrainMaterial=makeGroundMaterial(false);
 road.add(new T.Mesh(plane,terrainMaterial));
 const solid=(r,g,b,a=255)=>{
  const t=new T.DataTexture(new Uint8Array([r,g,b,a]),1,1);
  t.needsUpdate=true;return t
 };
 // Match the roof, crown and grade encoding in buildSkyline.
 const sky=solid(0,0,0,64),wall=solid(68,0,94,64),crown=solid(1,84,113,64);
 const paint=rgb(surfaceColors.asphalt);
 const asphalt=solid(...paint),tracks=solid(...paint.map(value=>value-9));
 setU('uSurface',asphalt);setU('uLocalPlan',asphalt);setU('uAO',solid(254,254,254));
 reg('uBlade',asphalt);reg('uLabSketch',asphalt);
 setU('uPlanCenter',new T.Vector2(-59,-176));setU('uTime',3);
 renderer.setRenderTarget(target);
 function render(occ,rain,detail=1,offset=0){
  setU('uOcc',occ);setU('uFineLight',detail);setU('uLow',1-detail);
  uniforms.uWeather.value.x=rain;
  cam.position.set(-59,1.67,-166+offset);cam.lookAt(-59,.19,-172+offset);
  const px=new Uint8Array(w*h*4);
  renderer.render(road,cam);
  if(renderer.info.render.calls!==1)throw Error('Expected a single road submission');
  renderer.readRenderTargetPixels(target,0,0,w,h,px);
  return px
 }
 const same=(a,b)=>a.every((v,i)=>v===b[i]);
 const green=px=>{
  let total=0;
  for(let i=1;i<px.length;i+=4)total+=px[i];
  return total/(w*h)
 };
 season=1;setLighting(0);
 // A tree or wall darkens the wet reflection more than the dry binder.
 const dry=green(render(sky,0)),covered=green(render(wall,0));
 const wet=render(sky,1),rain=green(wet);
 const facade=green(render(wall,1)),tree=green(render(crown,1));
 if(!(dry>covered&&rain>tree&&rain-facade>dry-covered))throw Error('Missing wet skyline');
 if(same(wet,render(sky,1,1,-.076))||!same(wet,render(sky,1)))throw Error('Unstable road after camera motion');
 if(!same(render(sky,1,0),render(wall,1,0)))throw Error('Skyline on low detail');
 setU('uReflection',1);setU('uClip',-1);
 const mirror=render(sky,1);
 if(green(mirror)<10||!same(mirror,render(wall,1)))throw Error('Skyline in mirror pass');
 setU('uReflection',0);
 // Keep the blue running track and green courts diffuse.
 for(const color of [surfaceColors.blueTrack,surfaceColors.court]){
  const rubber=solid(...rgb(color));
  setU('uSurface',rubber);setU('uLocalPlan',rubber);
  if(!same(render(sky,1),render(wall,1)))throw Error('Road reflection on rubber');
 }
 setU('uSurface',asphalt);setU('uLocalPlan',asphalt);
 season=3;setLighting(0);
 const snow=green(render(sky,0));
 setU('uLocalPlan',tracks);
 const ruts=green(render(sky,0));
 if(!(snow>ruts&&ruts>10))throw Error('Missing snow compaction');
 if(renderer.getContext().getError())throw Error('Terrain WebGL error');
 renderer.setRenderTarget(null);target.dispose();plane.dispose();
 return {dry,covered,rain,facade,tree,snow,ruts};
};
"""


def main():
    with TemporaryDirectory() as folder, view.sync_playwright() as pw:
        page_file = Path(folder) / "road.html"
        old = build.code
        with patch.object(build, "code", lambda name: PROBE if name == "inspect" else old(name)):
            build.build(True, page_file)
        server, url = view.local_preview(page_file)
        browser = view.launch(pw, "soft")
        try:
            page = browser.new_page(viewport=dict(width=320, height=240))
            errors = []
            page.on("pageerror", lambda err: errors.append(str(err)))
            page.on("console", lambda msg: errors.append(msg.text[:1100]) if msg.type == "error" else None)
            page.route("**/*", lambda r: r.continue_() if r.request.url == url else r.abort())
            page.goto(url, timeout=120000)
            report = page.evaluate("roadProbe()")
            assert not errors, errors
            print("PASS terrain material", report)
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    main()
