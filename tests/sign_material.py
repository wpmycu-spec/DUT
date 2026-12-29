"""Exercise the real sign atlas and shader on stone at a pedestrian's eye height."""
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import build, view

PROBE = r"""
window.testLetters=async ()=>{
 // An isolated fixture, independent of any version of the building.
 // Space the samples apart so only one projects into the camera crop.
 const title='建筑与艺术学院',w=4.22,h=.36;
 const cases=[[-36,'#454946',null,'#c9c3b5'],[-12,'#eeebd3',null,'#25405b'],
              [12,'#313c4a','#e1e2df','#c9c3b5'],[36,'#952722',null,'#c9c3b5']];
 for(const [x,ink,back,stone] of cases){
  B.box(x,4.44,-.167,6,1.162,.3,stone);
  B.sign(x,4.44,0,w,h,title,ink,back,0,'kai')
 }
 await commitGeometry();await drawSigns();
 const stage=new T.Scene(),titles=[];
 for(const {obj} of savedMeshes){
  obj.visible=true;stage.add(obj);
  if(obj.geometry.attributes.inkColor)titles.push(obj)
 }
 if(!titles.length||shapeStats.plaques!==1)throw Error('Expected one shared glyph mask');
 const uvBytes=titles.reduce((a,m)=>a+m.geometry.attributes.uv.array.byteLength,0);
 const atlas=titles[0].material.uniforms.atlas.value.image;
 const flat=(r,g,b,a=255)=>{
  const tex=new T.DataTexture(new Uint8Array([r,g,b,a]),1,1);
  tex.needsUpdate=true;return tex
 };
 const black=flat(0,0,0),white=flat(255,255,255);
 // The alpha of the skyline map encodes ground elevation in thirds of a metre.
 setU('uAO',white);setU('uStreet',black);setU('uOcc',flat(0,0,0,64));
 setU('uCloud',black);setU('uSunMap',black);setU('uShadowOn',1);
 uniforms.uSunMatrix.value.makeScale(.008,.008,.008);
 const W=384,H=104,target=new T.WebGLRenderTarget(W,H);
 const cam=new T.PerspectiveCamera(58,1152/648,.18,350);
 cam.setViewOffset(1152,648,(1152-W)/2,(648-H)/2,W,H);
 renderer.setRenderTarget(target);
 function draw(enabled){
  for(const m of titles){
   const ink=m.geometry.attributes.inkColor;
   for(let i=0;i<ink.count;i++)ink.setW(i,enabled?1:0);
   ink.needsUpdate=true
  }
  const buf=new Uint8Array(W*H*4);
  renderer.render(stage,cam);
  renderer.readRenderTargetPixels(target,0,0,W,H,buf);
  return buf
 }
 function row(id,dx,dz,period,s,shadow=true,low=false){
  const cx=cases[id][0];
  season=s;setLighting(period);setU('uLow',+low);setU('uFineLight',+!low);
  setU('uShadowOn',+shadow);
  cam.position.set(cx+dx,1.665,dz);cam.lookAt(cx,4.44,0);cam.updateMatrixWorld();
  const wall=draw(false),ink=draw(true);
  // Project character centres at the same azimuth. Take the third
  // strongest pixel of each glyph so a lone outlier cannot pass a sign.
  const centres=Array.from(title,(_,i)=>{
   const offset=(i/(title.length-1)-.5)*(w-h*.83);
   return (V3(cx+offset,4.44,0).project(cam).x+1)*W/2
  });
  const strokes=centres.map(()=>[]);
  let cover=0,meanInk=0,red=0;
  const lum=(buf,i)=>buf[i]*.2126+buf[i+1]*.7152+buf[i+2]*.0722;
  for(let k=0;k<W*H;k++){
   const i=k*4,value=lum(ink,i),delta=(lum(wall,i)-value)*(id===1?-1:1);
   if(delta<3)continue;
   const x=k%W+.5;
   let j=0;while(j+1<centres.length&&x>(centres[j]+centres[j+1])*.5)j++;
   strokes[j].push(delta);cover++;meanInk+=value;red=Math.max(red,ink[i]-ink[i+1])
  }
  const weakest=Math.min(...strokes.map(a=>a.sort((a,b)=>b-a)[2]||0));
  return {cover,red,contrast:Math.round(weakest),ink:Math.round(meanInk/Math.max(1,cover))}
 }
 const rows={
  blue:row(0,-2.33,6.72,2,3),left:row(0,-8.5,6.62,2,3),right:row(0,8.67,6.83,2,3),
  far:row(0,-2,13.65,2,3),low:row(0,-2.33,6.72,2,3,true,true),
  unshadowed:row(0,-2.33,6.72,2,3,false,true),red:row(3,0,10,2,3),
  day:row(0,-2.33,6.72,0,1,false),night:row(0,-2.33,6.72,3,1),
  pale:row(1,8.67,6.83,2,3),panel:row(2,0,6.72,2,3)
 };
 const fade=[24,36,48,60,75,90].map(z=>row(1,0,z,2,3).cover);
 const calls=renderer.info.render.calls;
 renderer.setRenderTarget(null);target.dispose();
 if(renderer.getContext().getError())throw Error('Sign drawing failed');
 return {rows,uvBytes,calls,fade,tier:textureTier,side:atlas.width}
};
"""


def main():
    with TemporaryDirectory() as folder, view.sync_playwright() as pw:
        doc = Path(folder) / "plate.html"
        old = build.code
        with patch.object(build, "code", lambda name: PROBE if name == "inspect" else old(name)):
            build.build(True, doc)
        server, url = view.local_preview(doc)
        browser = view.launch(pw, "soft")
        try:
            page = browser.new_page(viewport=dict(width=360, height=240))
            errors = []
            page.on("pageerror", lambda err: errors.append(str(err)))
            page.on("console", lambda m: errors.append(m.text[:1300]) if m.type == "error" else None)
            page.route("**/*", lambda r: r.continue_() if r.request.url == url else r.abort())
            page.add_init_script("localStorage.setItem('dut.lingshui.device.1', JSON.stringify({maps:0}))")
            page.goto(url, timeout=120000)
            result = page.evaluate("testLetters()")
            assert not errors, errors
            print(result)
            rows = result["rows"]
            # Allow different local fonts. Even the weakest of the seven
            # characters must survive in the two oblique views.
            for key in ("blue", "left", "right", "far", "low", "unshadowed"):
                assert rows[key]["contrast"] >= 26 and rows[key]["cover"] > 100, key
            assert rows["night"]["contrast"] >= 12
            assert rows["night"]["ink"] < rows["blue"]["ink"] < rows["day"]["ink"]
            assert rows["day"]["contrast"] > 60
            assert rows["pale"]["contrast"] > 75
            assert rows["panel"]["contrast"] > 50
            assert rows["red"]["red"] >= 46
            assert rows["blue"]["cover"] < 5000, "Missing spaces between strokes"
            assert result["fade"][0] > result["fade"][2] > result["fade"][-1] == 0
            assert result["tier"] == 0 and result["side"] == 2048
            assert result["uvBytes"] == 4 * 4 * 2 * 2
            assert result["calls"] == 2, "One stone batch and one atlas batch"
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    main()
