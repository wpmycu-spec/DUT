"""Exercise the production water shader with a controlled sky, lamp and ice mask.

Run python3 -B tests/lake_light.py. No campus assembly or saved game is needed.
"""
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import build, view

PROBE = r"""
window.lakeProbe=()=>{
 const w=224,h=136,target=new T.WebGLRenderTarget(w,h);
 const cam=new T.PerspectiveCamera(32,w/h,.08,180);
 function patch(width,height,ink){
  const data=new Uint8Array(width*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)data.set(ink(x,y),4*(x+width*y));
  const tex=new T.DataTexture(data,width,height);
  tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true;
  return tex
 }
 const black=patch(1,1,()=>[0,0,0,255]),white=patch(1,1,()=>[255,255,255,255]);
 const sky=patch(1,1,()=>[240,184,131,255]),nightSky=[33,39,52,255];
 const dark=patch(1,1,()=>nightSky);
 // Span several wave crests so one missed sub-pixel light cannot skew the comparison.
 const lamp=patch(256,160,(x,y)=>Math.abs(x%48-32)<4&&Math.abs(y-64)<2?[245,212,174,255]:nightSky);
 // One level sheet. The bridge uniforms stay outside the test view.
 B.rainbow={x:-460,z:-422,c:1,s:0,ribOffset:5,crown:9,foot:2,span:23,ribHalfDepth:.5,
            deckHalf:24,deckWidth:9,deckY:4,ribHalfWidth:.5};
 B.water([[-480,-470],[-288,-470],[-288,-218],[-480,-218]],0);
 buildWater();
 setU('uAO',white);setU('uCloud',black);setU('uStreet',black);
 setU('uClip',-.04);setU('uMirrorOn',1);
 season=1;setLighting(2);
 const sun=uniforms.uSun.value.clone();
 function look(offset){
  cam.position.set(-330,1.8,-360);
  cam.lookAt(-330+20*sun.x,-1.6,-360+20*sun.z+offset);
  cam.updateMatrixWorld()
 }
 look(0);aimMirror(cam,0);
 uniforms.uMirrorMatrix.value.multiplyMatrices(mirrorCam.projectionMatrix,mirrorCam.matrixWorldInverse);
 renderer.setRenderTarget(target);
 function render(map,ice=black,time=3,fine=1){
  setU('uMirrorMap',map);setU('uLakeIce',ice);setU('uTime',time);setU('uFineLight',fine);
  const pixels=new Uint8Array(w*h*4);
  renderer.render(streams,cam);
  if(renderer.info.render.calls!==1)throw Error('Expected one water draw');
  renderer.readRenderTargetPixels(target,0,0,w,h,pixels);
  return pixels
 }
 // Ignore the border where the reflection fades into the fallback horizon.
 function change(a,b){
  let count=0,peak=0,sum=0,centre=0;
  for(let y=12;y<97;y++)for(let x=20;x<w-20;x++){
   const i=(x+y*w)*4;
   const red=Math.abs(a[i]-b[i]);
   if(red>8)count++;
   if(Math.abs(x-w*.5)<w*.125)centre+=red;
   peak=Math.max(peak,red);sum+=red
  }
  return {count,peak,sum,centre}
 }
 const dusk=render(sky),beam=uniforms.uDirect.value,colour=beam.clone();
 beam.set(0,0,0);
 const glints=change(dusk,render(sky));
 beam.copy(colour);uniforms.uWeather.value.y=1;
 const clouds=render(sky);
 beam.set(0,0,0);
 const covered=change(clouds,render(sky));
 beam.copy(colour);uniforms.uWeather.value.y=0;
 if(glints.count<20||glints.centre<glints.sum*.66||glints.peak<32||covered.peak>1)
  throw Error('Sun glints '+JSON.stringify({glints,covered}));
 // Hold the same wave slopes and sun direction while enabling the extra taps.
 setLighting(3);
 setU('uNight',0);
 const direct=change(render(lamp),render(dark));
 setU('uNight',1);
 const lit=render(lamp),pool=render(dark),streak=change(lit,pool);
 if(streak.peak<40||streak.count<=direct.count||streak.sum<=direct.sum)
  throw Error('Missing lamp trail '+JSON.stringify({direct,streak}));
 const sunset=change(render(sky),render(sky,black,3,0));
 if(sunset.peak>4)throw Error('Uniform warm sky mistaken for a lamp');
 // Keep the previous mirror during a pan. A sub-pixel nudge should move
 // much less energy than turning far enough to clear the whole lamp.
 look(.01);
 const nudge=change(lit,render(lamp));
 look(1);
 const pan=change(lit,render(lamp));
 if(pan.peak<20||nudge.sum>pan.sum*.25)throw Error('Unstable lamp '+JSON.stringify({nudge,pan}));
 look(0);
 if(change(lit,render(lamp)).peak>1)throw Error('Lamp moved after a turn');
 season=3;setLighting(2);
 const sheet=render(sky,white),channel=render(sky);
 const freeze=change(sheet,channel),motion=change(channel,render(sky,black,6));
 const drift=change(sheet,render(sky,white,6));
 if(freeze.count<500||motion.count<50||drift.peak>1)
  throw Error('Ice and channel motion '+JSON.stringify({freeze,motion,drift}));
 setU('uMirrorOn',0);setU('uLow',1);
 if(change(render(sky,black,3,0),render(dark,black,3,0)).peak)throw Error('Disabled mirror sampled');
 if(renderer.getContext().getError())throw Error('Water WebGL error');
 renderer.setRenderTarget(null);target.dispose();
 return {glints,covered,streak,direct,sunset,nudge,pan,freeze,motion,drift}
};
"""


def main():
    with TemporaryDirectory() as folder, view.sync_playwright() as pw:
        page_file = Path(folder) / "water.html"
        old = build.code
        with patch.object(build, "code", lambda name: PROBE if name == "inspect" else old(name)):
            build.build(True, page_file)
        server, url = view.local_preview(page_file)
        browser = view.launch(pw, "soft")
        try:
            page = browser.new_page(viewport=dict(width=320, height=240))
            errors = []
            page.on("pageerror", lambda err: errors.append(str(err)))
            page.on("console", lambda msg: errors.append(msg.text[:1300]) if msg.type == "error" else None)
            page.route("**/*", lambda r: r.continue_() if r.request.url == url else r.abort())
            page.goto(url, timeout=120000)
            report = page.evaluate("lakeProbe()")
            assert not errors, errors
            print("PASS lake material", report)
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    main()
