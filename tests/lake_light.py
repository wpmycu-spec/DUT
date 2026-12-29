"""Exercise the production water shader with a controlled sky, lamp and ice mask.

Run python3 -B tests/lake_light.py. No campus assembly or saved game is needed.
"""
from light_probe import sample_lighting


PROBE = r"""
window.sampleLighting=()=>{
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
 const clouds=render(sky),basic=render(sky,black,3,0);
 beam.set(0,0,0);
 const covered=change(clouds,render(sky)),basicCovered=change(basic,render(sky,black,3,0));
 beam.copy(colour);uniforms.uWeather.value.y=0;
 if(glints.count<20||glints.centre<glints.sum*.66||glints.peak<32||covered.peak>1||basicCovered.peak>1)
  throw Error('Sun glints '+JSON.stringify({glints,covered,basicCovered}));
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
 // With a moving low-detail observer the same map contains both the
 // old and new shoreline. Verify each single-page endpoint against a
 // uniform reference and ensure the short crossfade still interpolates.
 season=1;setLighting(0);
 const masonry=[166,0,217,238],foliage=[132,255,0,213];
 const split=patch(256,128,(x,y)=>y<64?masonry:foliage);
 const wall=patch(1,1,()=>masonry),trees=patch(1,1,()=>foliage);
 const bank=uniforms.uShore.value;
 bank.set(0,0,0);
 const start=render(split,black,3,0);
 if(change(start,render(wall,black,3,0)).peak)throw Error('New bank leaked into first profile');
 bank.y=1;
 const end=render(split,black,3,0);
 if(change(end,render(trees,black,3,0)).peak)throw Error('Old bank left in second profile');
 bank.y=.5;
 const mid=render(split,black,3,0),span=change(start,end);
 if(span.peak<10||change(start,mid).sum<span.sum*.2||change(end,mid).sum<span.sum*.2)
  throw Error('Missing shoreline interpolation '+JSON.stringify(span));
 if(renderer.getContext().getError())throw Error('Water WebGL error');
 renderer.setRenderTarget(null);target.dispose();
 return {glints,covered,basicCovered,streak,direct,sunset,nudge,pan,freeze,motion,drift,span}
};
"""


def main():
    report = sample_lighting(PROBE)
    print("PASS lake material", report)


if __name__ == "__main__":
    main()
