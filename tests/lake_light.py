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
 look(0);aimMirror(cam,0,false,110);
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
 const dusk=render(sky),plain=render(sky,black,3,0),beam=uniforms.uDirect.value,colour=beam.clone();
 beam.set(0,0,0);
 const glints=change(dusk,render(sky)),path=change(plain,render(sky,black,3,0));
 beam.copy(colour);uniforms.uWeather.value.y=1;
 const clouds=render(sky),basic=render(sky,black,3,0);
 beam.set(0,0,0);
 const covered=change(clouds,render(sky)),basicCovered=change(basic,render(sky,black,3,0));
 beam.copy(colour);uniforms.uWeather.value.y=0;
 if(glints.count<20||glints.centre<glints.sum*.66||glints.peak<32||covered.peak>1||basicCovered.peak>1)
  throw Error('Sun glints '+JSON.stringify({glints,covered,basicCovered}));
 if(path.peak<24||path.centre<path.sum*.68)
  throw Error('Sun path left the reflected sun on the default preset '+JSON.stringify(path));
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
 // Move sideways between two captures. The old texture shows a distant
 // row of lamps. Its apparent motion should be substantially smaller than
 // if the same lamps were painted on the surface of a nearby pool.
 function slide(range){
  look(0);aimMirror(cam,0,false,range);
  const original=render(lamp);
  cam.translateX(.12);cam.updateMatrixWorld();
  const diff=change(original,render(lamp));
  look(0);
  return diff
 }
 const poolSlide=slide(0),held=slide(110);
 if(poolSlide.sum<1200||held.sum>poolSlide.sum*.4)
  throw Error('Reflection slid with the water '+JSON.stringify({held,poolSlide}));
 // Exchange the phase of a row of one-texel lights, keeping the camera,
 // exposure and waves identical. Compare against an unfiltered small pool.
 const rows=[0,1].map(k=>patch(256,160,(x,y)=>
  y>=56&&y<72&&(x+k)%2===0?[245,212,174,255]:nightSky));
 function shimmer(range){
  aimMirror(cam,0,false,range);
  return change(render(rows[0]),render(rows[1])).sum
 }
 const raw=shimmer(0),filtered=shimmer(110);
 if(raw<10000||filtered>raw*.6)
  throw Error('Unstable one-texel lights '+JSON.stringify({raw,filtered}));
 rows.forEach(t=>t.dispose());
 // A fixed row of bright windows during a vertical hop. Update the map
 // at each pose and keep time fixed so we measure the wave sampling,
 // independent of frame pacing, horizontal turns or moving actors.
 const windows=patch(384,216,(x,y)=>(x%23<9 && y%17<9)?[250,222,177,255]:nightSky);
 function hop(range){
  let last,variation=0,peak=0;
  for(let i=0;i<=24;i++){
   const t=i/30;
   look(0);cam.position.y+=Math.max(0,4.15*t-5.225*t*t);
   cam.updateMatrixWorld();aimMirror(cam,0,false,range);
   uniforms.uMirrorMatrix.value.multiplyMatrices(mirrorCam.projectionMatrix,mirrorCam.matrixWorldInverse);
   const pixels=render(windows);
   if(last){
    const step=change(last,pixels);
    variation+=step.sum;peak=Math.max(peak,step.sum);
   }
   last=pixels;
  }
  return {variation,peak}
 }
 const smallPool=hop(0),lake=hop(110);
 if(!lake.variation||lake.variation>smallPool.variation*.6||lake.peak>smallPool.peak*.7)
  throw Error('Vertical reflection shimmer '+JSON.stringify({smallPool,lake}));
 windows.dispose();
 const sheet=render(sky,white),channel=render(sky);
 const freeze=change(sheet,channel),motion=change(channel,render(sky,black,6));
 const drift=change(sheet,render(sky,white,6));
 if(freeze.count<500||motion.count<50||drift.peak>1)
  throw Error('Ice and channel motion '+JSON.stringify({freeze,motion,drift}));
 // In the brief change of season, a frozen rim recedes until it moves
 // exactly like the open channel. No second pond or mask is needed.
 setU('uSeasonTurn',.5);
 const melt=change(render(sky,white),render(sky));
 setU('uSeasonTurn',1);
 const thaw=change(render(sky,white),render(sky));
 if(melt.sum<.15*freeze.sum||melt.sum>.85*freeze.sum||thaw.peak>1)
  throw Error('Seasonal ice transition '+JSON.stringify({freeze,melt,thaw}));
 setU('uSeasonTurn',0);
 if(change(sheet,render(sky,white)).peak)throw Error('Fixed winter view lost its ice');
 // The exact same shader must leave a recirculating pool free of ice.
 const pump=streams.children[0].geometry.getAttribute('circulating');
 pump.array.fill(1);pump.needsUpdate=true;
 const court=render(sky,white);
 if(change(court,channel).peak>1||change(court,render(sky,white,6)).count<50)
  throw Error('Recirculating pool froze in winter');
 pump.array.fill(0);pump.needsUpdate=true;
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
 // In automatic fallback only the measured profiles remain. Present two
 // opposite stale textures and make sure neither bleeds into the lake.
 cam.position.set(-447,1.8,-388);
 cam.lookAt(-455,-3,-418);cam.updateMatrixWorld();
 season=3;setLighting(2);
 bank.set(-1e4,0,0);
 const empty=render(black,black,3,0);
 bank.set(0,0,2);
 const bridge=render(black,black,3,0);
 uniforms.uPavilionRoof.value.set(-444,4.2,-410,3.81);
 const both=render(black,black,3,0);
 const arch=change(empty,bridge),eaves=change(bridge,both);
 if(arch.count<40||eaves.count<40||change(both,render(white,black,3,0)).peak)
  throw Error('Missing or stale low-cost landmarks '+JSON.stringify({arch,eaves}));
 pump.array.fill(1);pump.needsUpdate=true;
 if(change(empty,render(white,black,3,0)).peak)throw Error('Landmarks reflected in an unrelated pool');
 pump.array.fill(0);pump.needsUpdate=true;
 bank.set(-1e4,0,0);look(0);
 // Look down through open water with the same dark reflection and no
 // specular light. The only differences should come from the water tint.
 cam.lookAt(-330,0,-361);cam.updateMatrixWorld();aimMirror(cam,0);
 uniforms.uMirrorMatrix.value.multiplyMatrices(mirrorCam.projectionMatrix,mirrorCam.matrixWorldInverse);
 setU('uMirrorOn',1);setU('uLow',0);
 function poolTone(s,period,cover=0){
  season=s;setLighting(period);beam.set(0,0,0);uniforms.uWeather.value.y=cover;
  const p=render(dark,black,3,0),sum=[0,0,0];
  for(let y=52;y<84;y++)for(let x=80;x<144;x++)
   for(let c=0;c<3;c++)sum[c]+=p[4*(w*y+x)+c];
  return sum.map(channel=>round(channel/2048))
 }
 const spring=poolTone(0,0),summer=poolTone(1,0),autumn=poolTone(2,0),warm=poolTone(1,1),grey=poolTone(1,1,1);
 if(autumn[0]-spring[0]<4||spring[2]-autumn[2]<4||warm[0]-summer[0]<12||warm[0]-grey[0]<8)
  throw Error('Lost seasonal or low sun tint '+JSON.stringify({spring,summer,autumn,warm,grey}));
 // Amber sun on the ripples must not turn the whole body of water brown.
 // Check the diffuse colour separately from the reflected light above.
 if(warm[2]<summer[2]-5||warm[2]-warm[0]<26)
  throw Error('Lost cool colour below the reflected sky '+JSON.stringify({summer,warm}));
 if(renderer.getContext().getError())throw Error('Water WebGL error');
 renderer.setRenderTarget(null);target.dispose();
 // A long diagonal river. Every eye position is inside its bounding box,
 // but only part of it lies within the mirror's 165 m range.
 ponds.length=0;
 B.water([[-210,-210],[210,210],[203,217],[-217,-203]],0);
 B.water([[60,-90],[90,-90],[90,-60],[60,-60]],0);
 buildWater();quality=1;cam.far=600;cam.updateProjectionMatrix();
 const near=ponds.pop();
 function strength(d){
  const x=d*Math.SQRT1_2;
  cam.position.set(x,2,-x);cam.lookAt(0,0,0);cam.updateMatrixWorld();
  return mirrorTarget(cam)?.strength||0
 }
 for(const d of [12,138,145,152,159,165,211]){
  const got=strength(d),expected=smooth((165-d)/26.4);
  if(Math.abs(got-expected)>1e-6)throw Error('Unexpected river reach '+[d,got,expected])
 }
 ponds.push(near);
 if(strength(155)!==1)throw Error('Distant branch dimmed the near water');
 ponds.reverse();
 if(strength(155)!==1)throw Error('Reflection depends on shoreline order');
 return {glints,path,covered,basicCovered,streak,direct,sunset,nudge,pan,held,poolSlide,raw,filtered,freeze,motion,drift,span,
  smallPool,lake,spring,summer,autumn,warm,grey,arch,eaves}
};
"""


def main():
    report = sample_lighting(PROBE)
    print("PASS lake material", report)


if __name__ == "__main__":
    main()
