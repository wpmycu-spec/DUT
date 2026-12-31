"""Check sky illumination, the automatic lunar disc and subpixel star motion.

Run python -B tests/sky_light.py. Draw the actual sky with a controlled
optical-depth texture. No campus assembly, saved game or network is needed.
"""
from light_probe import sample_lighting


PROBE = r"""
window.sampleLighting=()=>{
 const w=320,h=192,n=256;
 const room=new T.Scene(),eye=new T.PerspectiveCamera(52,w/h,.18,5200);
 const target=new T.WebGLRenderTarget(w,h,{depthBuffer:false});
 const data=new Uint8Array(n*n*4),cloud=new T.DataTexture(data,n,n);
 cloud.generateMipmaps=true;cloud.minFilter=T.LinearMipmapLinearFilter;cloud.magFilter=T.LinearFilter;
 setU('uCloud',cloud);setU('uTime',3);setU('uFineLight',1);setU('uLow',0);
 room.add(sky);renderer.setRenderTarget(target);
 function bank(edge){
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const i=(y*n+x)*4;
   data[i]=data[i+2]=x<edge?58:0;
   data[i+1]=x<edge?255:0;data[i+3]=255
  }
  cloud.needsUpdate=true
 }
 function frame(){
  const buf=new Uint8Array(w*h*4);
  renderer.render(room,eye);renderer.readRenderTargetPixels(target,0,0,w,h,buf);
  if(renderer.getContext().getError())throw Error('sky readback');
  return buf
 }
 function strip(buf,x0,x1,y0,y1){
  let sum=0,lo=255,hi=0;
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
   const c=buf[(y*w+x)*4];
   sum+=c;lo=min(lo,c);hi=max(hi,c)
  }
  return {mean:sum/((x1-x0)*(y1-y0)),lo,hi}
 }
 // The right-hand edge of a bank crossing the zenith sees the sun
 // from the right. Reverse the light without moving its texture.
 season=3;setLighting(2);campusWeather.restore();
 cloudFlow.set(1,0,1,.887);bank(n/2);
 eye.up.set(0,0,1);eye.lookAt(0,1,0);
 const sun=uniforms.uSun.value;
 function lip(sign){
  sun.set(sign,.07,0).normalize();
  return strip(frame(),151,159,59,132)
 }
 const open=lip(1),covered=lip(-1);
 // Use a clear night in the moving clock, outside the winter preset.
 season=1;setLighting(3);campusWeather.restore({weather:'clear',skyTime:'auto',skyHour:22});
 bank(0);eye.up.set(0,1,0);eye.lookAt(sun);eye.fov=12;eye.updateProjectionMatrix();
 const moon=frame(),disc=strip(moon,153,167,89,103);
 bank(n);
 const hidden=strip(frame(),153,167,89,103);
 // Move the night sky across one pixel in ten steps. A fixed camera
 // must repeat and subpixel stars must not blink at a cell boundary.
 bank(0);eye.fov=59;eye.lookAt(1,.68,-.11);eye.updateProjectionMatrix();
 let prior=frame(),peak=0,range=0;
 const still=frame();
 if(!still.every((v,i)=>v===prior[i]))throw Error('unstable sky');
 const first=prior;
 for(let j=1;j<=10;j++){
  eye.setViewOffset(w,h,j*.1,0,w,h);
  const next=frame();
  for(let i=0;i<next.length;i+=4){
   peak=max(peak,abs(next[i]-prior[i]));
   range=max(range,abs(next[i]-first[i]));
  }
  prior=next
 }
 // Low-setting sunset from the east bank. Exclude the lower cloud
 // atlas and its edges, then pan the high veil through half a pixel.
 season=2;elapsed=7.4;setU('uTime',elapsed);setLighting(1);campusWeather.restore({weather:'clear'});
 setU('uFineLight',0);setU('uLow',1);
 eye.fov=35.6;eye.lookAt(-60.65,2.247,-25.27);
 const overLake=offset=>{eye.setViewOffset(704,396,offset,0,w,h);return frame()};
 const start=overLake(0),shift=overLake(.5);
 let changes=0,largest=0;
 for(let y=5;y<77;y++)for(let x=128;x<275;x++){
  const k=4*(x+(h-1-y)*w);
  const d=max(...[0,1,2].map(c=>abs(start[k+c]-shift[k+c])));
  largest=max(d,largest);
  if(d>2)changes++
 }
 if(!largest||changes>110||largest>7)throw Error('Unstable low-cost sunset '+[changes,largest]);
 eye.clearViewOffset();renderer.setRenderTarget(null);
 // A flat window at the edge of a jamb cannot borrow a reflected
 // direction from the wall. Test the actual pixel and lens scale used
 // to select its cloud mip. Doubling either resolves one finer level.
 function glass(height,zoom){
  renderer.setSize(w,height,false);
  camera.zoom=zoom;camera.updateProjectionMatrix();cloudDrift();
  return uniforms.uPaneMip.value
 }
 const normal=glass(h,1),tele=glass(h,2),dense=glass(2*h,1);
 if(abs(normal-tele-1)>1e-6||abs(dense-tele)>1e-6||glass(h,1)!==normal)
  throw Error('Unstable window reflection '+[normal,tele,dense]);
 // Pairs of grey swatches illuminated identically, at eye level in
 // backlight. Compare the actual air shader across the lake and out
 // to the distant ridge. Ratios isolate the contrast retained after surfaceTone.
 const plate=new T.Mesh(new T.PlaneGeometry(2,2),makeShader(
  'void main(){gl_Position=vec4(position,1.);}',sharedGL+`
   void main(){
    float x=floor(gl_FragCoord.x);
    float r=x<2.?5.:x<4.?120.:x<6.?260.:550.;
    vec3 dir=normalize(vec3(uSun.x,0.,uSun.z));
    vec3 sampleTone=vec3(mod(x,2.)<.5?.12:.77);
    gl_FragColor=vec4(air(sampleTone,cameraPosition+dir*r,r),1.);
   }`));
 plate.frustumCulled=false;
 room.remove(sky);room.add(plate);
 const chips=new T.WebGLRenderTarget(8,1,{depthBuffer:false});
 renderer.setRenderTarget(chips);
 const aerial=[];
 for(const fine of [0,1])for(const [s,p] of [[0,0],[1,2],[2,1],[3,2]]){
  season=s;setLighting(p);campusWeather.restore({weather:'clear'});
  setU('uFineLight',fine);setU('uLow',1-fine);
  const buf=new Uint8Array(32);
  renderer.render(room,eye);renderer.readRenderTargetPixels(chips,0,0,8,1,buf);
  const spans=[0,8,16,24].map(i=>buf[i+5]-buf[i+1]);
  const [near,bank,trees,ridge]=spans;
  if(!(near>120&&near>bank&&bank>near*.66&&bank>trees&&trees>ridge&&ridge>near*.095))
   throw Error('Loss of aerial contrast '+[fine,s,p,...spans]);
  aerial.push(spans)
  // The identical foreground pair stays readable. The near bank should
  // still have a silhouette, but the ridge disappears into the sky.
  campusWeather.chooseSky('fog');
  renderer.render(room,eye);renderer.readRenderTargetPixels(chips,0,0,8,1,buf);
  const fog=[0,8,16,24].map(i=>buf[i+5]-buf[i+1]);
  if(abs(fog[0]-near)>1||fog[1]<near*.16||fog[1]>near*.41||fog[2]>near*.06||fog[3]>1)
   throw Error('Unexpected fog distance '+[fine,s,p,...fog]);
  // Keep the same morning light, cloud cover and exposure on both
  // samples, disabling only the low bank for the reference reading.
  campusWeather.restore({weather:'auto',skyTime:'auto',skyHour:6,weatherPhase:.74});
  if(uniforms.uMorningMist.value<.99||uniforms.uFogDensity.value)
   throw Error('Early cloud front missed its mist');
  renderer.render(room,eye);renderer.readRenderTargetPixels(chips,0,0,8,1,buf);
  const mist=[0,8,16,24].map(i=>buf[i+5]-buf[i+1]);
  setU('uMorningMist',0);
  renderer.render(room,eye);renderer.readRenderTargetPixels(chips,0,0,8,1,buf);
  const calm=[0,8,16,24].map(i=>buf[i+5]-buf[i+1]);
  if(abs(mist[0]-calm[0])>1||mist[1]<calm[1]*.49||mist[1]>calm[1]*.86||
     mist[2]>=calm[2]*.58||mist[2]<calm[2]*.16||mist[3]>mist[2])
   throw Error('Unexpected morning mist contrast '+[fine,s,...mist,...calm]);
 }
 renderer.setRenderTarget(null);plate.geometry.dispose();plate.material.dispose();chips.dispose();
 target.dispose();cloud.dispose();
 return {open,covered,disc,hidden,peak,range,normal,tele,dense,aerial,changes,largest}
};
"""


def main():
    result = sample_lighting(PROBE)
    print(result)
    assert result["open"]["mean"] > result["covered"]["mean"] + 12
    disc = result["disc"]
    assert disc["mean"] > 190 and disc["hi"] - disc["lo"] > 12
    assert result["hidden"]["mean"] + 85 < disc["mean"]
    assert result["range"] > 8 and result["peak"] < result["range"] * .4
    print("PASS cloud side light, moon occlusion and moving stars")


if __name__ == "__main__":
    main()
