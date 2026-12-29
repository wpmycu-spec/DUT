"""Compare the sunlight depth texture with closed, six-sided boxes.

Run python -B tests/sun_depth.py [--campus]. Both paths draw the same meshes
and camera. Only the box indices and matching depth vertex shader change.
"""
from pathlib import Path
import argparse
import sys
from tempfile import TemporaryDirectory
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import build, view

PROBE = r"""
window.sunDepth=async (campus,size)=>{
 if(!pairedSun)throw Error('Expected the r160 WebGL 2 path');
 if(campus)await initWorld();
 else{
  for(let i=-4;i<=4;i++){
   B.box(i,1,i*.47,.47,3.74,.224,0,i*1.31);
   B.box(i,.1,-i*.56,.07,1.42,.66,0,.32-i*.621);
   B.beam([i,2,-2.7],[i+2,-.6,2.7],.18,.056,0)
  }
  // A separate mirrored batch, unpaired primitives and polygon geometry
  // share this depth program. Reuse the bindings across light directions.
  B.continuous(()=>B.box(-1,.5,3.2,-1.7,1.61,.48,0,.6));
  B.oval(2.1,2,-2.28,1,.49,.75,0);
  B.cyl(-1,2,-1.28,.5,.27,2,0);
  B.face([[2,0,3],[3,0,3],[2,1.4,3]],0);
  await commitGeometry();
  for(const {obj} of savedMeshes){scene.add(obj);obj.visible=true}
  if(!pairedBoxes.length||!savedMeshes.some(r=>r.obj.material===reflectedPrimitive))
   throw Error('Exercise paired and mirrored boxes');
 }
 const ref=shadowMat.clone();
 ref.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <project_vertex>',affineDepth)};
 const depth=makeShadowTarget(size),packed=new T.WebGLRenderTarget(size,size,{depthBuffer:false});
 const plane=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:{map:{value:depth.depthTexture},size:{value:size}},
  vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`uniform highp sampler2D map;uniform float size;
   void main(){
    float d=floor(texture2D(map,gl_FragCoord.xy/size).r*16777215.);
    float hi=floor(d/65536.),mid=floor(d/256.);
    gl_FragColor=vec4(hi,mid-hi*256.,d-mid*256.,255.)/255.;
   }`
 }));
 plane.frustumCulled=false;
 function draw(full){
  const buf=new Uint8Array(size*size*4);
  try{
   if(full)fullBoxDepth(true);else prepareBoxDepth(sunCam);
   scene.overrideMaterial=full?ref:shadowMat;bindShadowTarget(depth);
   if(campus)campusSight.draw(sunCam);else renderer.render(scene,sunCam);
   const {calls,triangles}=renderer.info.render;
   renderer.setRenderTarget(packed);renderer.render(plane,camera);
   renderer.readRenderTargetPixels(packed,0,0,size,size,buf);
   const gl=renderer.getContext();
   if(gl.isContextLost()||gl.getError())throw Error('Depth readback failed');
   return {buf,calls,triangles}
  }finally{
   renderer.setRenderTarget(null);scene.overrideMaterial=null;
   if(full)fullBoxDepth(false);else restoreBoxDepth();
   if(pairedBoxes.some(o=>o.geometry.index!==boxSides))throw Error('Box index leaked');
  }
 }
 const results=[];
 function compare(key){
  const a=draw(false),b=draw(true);
  const unpack=(v,i)=>v[i]*65536+v[i+1]*256+v[i+2];
  let covered=0,diff=0,over=0,peak=0,outline=0;
  for(let i=0;i<a.buf.length;i+=4){
   const x=unpack(a.buf,i),y=unpack(b.buf,i),d=Math.abs(x-y);
   if(y<16777215)covered++;
   if((x===16777215)!==(y===16777215))outline++;
   if(d)diff++;
   if(d>8)over++;
   peak=Math.max(peak,d)
  }
  results.push({key,calls:a.calls,oldCalls:b.calls,tri:a.triangles,full:b.triangles,
   covered,diff,over,peak,outline,pitch:2*sunCam.right/size,span:sunCam.far-sunCam.near})
 }
 if(campus){
  visualOptions.shadowLimit=size;
  for(const [key,time,s,q] of [['west',2,3,2],['main',3,1,1],['lake',2,1,2],['lab',0,1,0]]){
   const [x,y,z,a,b,c,f]=testPts[key],h=terrain(x,z);
   season=s;quality=q;resize();setLighting(time);gaze(x,h+y,z,a,h+b,c,f);
   prepareCampusView(.016,{});refreshShadow(camera.position,true);
   compare(key)
  }
 }else{
  sunCam.left=sunCam.bottom=-9;sunCam.top=sunCam.right=9;sunCam.far=36;
  sunCam.updateProjectionMatrix();
  for(const dir of [[1,.1,1],[-1,.003,-.4],[-.4,1,.1],[.1,.5,-1],[0,0,1],[0,1,0],[1,0,0]]){
   sunCam.position.set(...dir).normalize().multiplyScalar(14);
   sunCam.lookAt(0,0,0);sunCam.updateMatrixWorld();compare(dir)
  }
  sunCam.near=14;sunCam.updateProjectionMatrix();compare('near clip');
  sunCam.near=1;sunCam.left=-2;sunCam.right=2;
  sunCam.updateProjectionMatrix();compare('side clip')
 }
 return results
}
"""


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--campus", action="store_true")
    args = cli.parse_args()
    with TemporaryDirectory() as tmp, view.sync_playwright() as pw:
        doc = Path(tmp) / "probe.html"
        old = build.code
        probe = old("inspect").split("window.onload=")[0] + PROBE
        with patch.object(build, "code", lambda k: probe if k == "inspect" else old(k)):
            build.build(True, doc)
        server, url = view.local_preview(doc)
        browser = view.launch(pw, "soft")
        try:
            pg = browser.new_page(viewport={"width": 1152, "height": 648})
            errors = []
            pg.on("console", lambda m: errors.append(m.text[:1800]) if m.type == "error" else None)
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.route("**/*", lambda r: r.continue_() if r.request.url == url else r.abort())
            pg.goto(url, timeout=120000)
            rows = pg.evaluate("a=>sunDepth(...a)", [args.campus, 1024 if args.campus else 384])
            assert not errors, errors
            for row in rows:
                print(row)
            assert any(row["tri"] < row["full"] for row in rows)
            for row in rows:
                assert row["calls"] == row["oldCalls"] and 0 < row["tri"] <= row["full"]
                assert row["covered"] > 1000 and row["over"] <= row["covered"] * .0001, row
                assert row["outline"] == 0 and row["peak"] * row["span"] / 16777215 < row["pitch"]*.01, row
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    main()
