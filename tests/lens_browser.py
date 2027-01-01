"""Measure the actual fine-preset lens on an unlit, constant-colour depth step."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import view


# Equal swatches make this a depth test. Colour-only edge enhancement cannot
# darken the recessed wall or distinguish it from the face in front of it.
SETUP = r"""
const T=THREE,V3=(...v)=>new T.Vector3(...v),mat4=()=>new T.Matrix4();
const {round,max,min,abs}=Math,smooth=x=>(x=min(1,max(0,x)),x*x*(3-2*x));
const screenCanvas=document.createElement('canvas');
const renderer=new T.WebGLRenderer({canvas:screenCanvas,alpha:false,antialias:aa,
 stencil:false,preserveDrawingBuffer:true});
const gl=renderer.getContext(),camera=new T.PerspectiveCamera(55,1,.18,5200);
const scene=new T.Scene(),material=new T.MeshBasicMaterial({color:0x999999});
const wall=new T.Mesh(new T.PlaneGeometry(25,20),material);
const box=new T.Mesh(new T.BoxGeometry(1.25,1.65,.32),material);
wall.position.z=-4;box.position.z=-3.84;scene.add(wall,box);
const tinyDevice=false,smoothEdges=aa,visualOptions={shadows:true,lens:true};
const porchLights={lanterns:[]},campusWeather={fade:.8};
let quality=2,season=1,night=0,indoor='';
const uniform=value=>({value});
const shadow=new T.DataTexture(new Uint8Array(16),2,2);shadow.needsUpdate=true;
const uniforms={uWeather:uniform(new T.Vector4(0,1,0,0)),uSun:uniform(V3(0,1,0)),
 uShadowOn:uniform(1),uSunMap:uniform(shadow),uSunMatrix:uniform(mat4().makeScale(.1,.1,.1)),
 uEvening:uniform(0),uSeasonTurn:uniform(0),uDirect:uniform(V3(1,.88,.68))};
"""

EXERCISE = r"""
 function check(ok,msg){if(!ok)throw Error(msg)}
 function view(width,height,near){
  camera.near=near;camera.aspect=width/height;camera.updateProjectionMatrix();
  renderer.setSize(width,height)
 }
 function image(withShadows=true,focus=null,time,body){
  visualOptions.shadows=withShadows;
  renderer.render(scene,camera);
  campusLens.draw(focus,time,body);
  check(!gl.isContextLost()&&!gl.getError(),'unhandled GL error');
  check(renderer.getRenderTarget()===null&&renderer.autoClear&&renderer.info.autoReset,'state leak');
  check(!gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)&&!gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),'framebuffer leak');
  const w=screenCanvas.width,h=screenCanvas.height,rgba=new Uint8Array(w*h*4);
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
  check(!gl.getError(),'pixel readback');
  return rgba
 }
 function delta(before,after,w,h){
  let count=0,darkest=0,outside=0,lit=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=(y*w+x)*4,d=before[i]-after[i];
   if(d>=3)count++;
   if(d<=-2)lit++;
   darkest=max(d,darkest);
   if(x<6||x>=w-6||y<6||y>=h-6||abs(x-w/2)<7&&abs(y-h/2)<7)outside=max(outside,abs(d));
  }
  return {count,darkest,outside,lit}
 }
 const measured=[];let firstTextures;
 const resolve=gl.blitFramebuffer,copy=renderer.copyFramebufferToTexture;
 const masks=[];let copies=0;
 gl.blitFramebuffer=function(...args){masks.push(args[8]);return resolve.apply(this,args)};
 renderer.copyFramebufferToTexture=function(...args){copies++;return copy.apply(this,args)};
 for(const [w,h,near] of [[320,180,.18],[181,259,.08],[320,180,.18]]){
  view(w,h,near);
  const before=image(false);
  masks.length=copies=0;
  const after=image();
  check(copies===0&&masks.length===1&&masks[0]===(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT),
    'expected one colour/depth resolve '+JSON.stringify({masks,copies}));
  check(campusLens.active,'missing optical pass');
  const d=delta(before,after,w,h);
  check(d.count>h&&d.darkest>=7&&d.darkest<100&&d.outside<=1&&d.lit===0,JSON.stringify(d));
  const imageCopy=image();check(after.every((v,i)=>v===imageCopy[i]),'fixed view shimmer');
  measured.push(d);
  if(measured.length===1)firstTextures=renderer.info.memory.textures;
  else check(renderer.info.memory.textures===firstTextures,'resize texture leak')
 }
 // Both surfaces carry identical two-pixel stripes. Focusing at the
 // front face should soften the wall but leave the subject in focus.
 const stripes=new T.ShaderMaterial({
  vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'void main(){gl_FragColor=vec4(vec3(mod(floor(gl_FragCoord.x*.5),2.)*.6+.2),1.);}'
 });
 wall.position.z=-14;wall.material=box.material=stripes;
 const crisp=image(),portrait=image(true,{distance:3.68,amount:1});
 function contrast(pixels,x){
  let total=0;
  for(let i=x;i<x+24;i++){
   const k=4*(90*320+i);
   total+=abs(pixels[k]-pixels[k+8])
  }
  return total/24
 }
 const subject=contrast(portrait,148)/contrast(crisp,148);
 const background=contrast(portrait,71)/contrast(crisp,71);
 check(subject>.87&&background<.56,'focus plane '+JSON.stringify({subject,background}));
 check(image().every((v,i)=>v===crisp[i]),'portrait leaked into ordinary view');
 // A moving passenger sees a stationary dashboard. At exactly the same
 // speed the world outside should soften. Cuts must have no history.
 const same=(a,b)=>a.every((v,i)=>v===b[i]);
 const car=new T.Object3D();
 function frame(x,t){
  camera.position.x=car.position.x=x;
  car.updateMatrixWorld();
  return image(true,null,t,car)
 }
 check(same(crisp,frame(0,0)),'first frame inherited exposure');
 const pan=frame(.3,.02),paused=frame(.3);
 const travel=contrast(pan,134)/contrast(paused,134);
 check(travel<.94&&travel>.34,'missing or excessive shutter '+travel);
 check(same(frame(0,.04),crisp),'resumed with stale exposure');
 check(same(frame(.3,.5),paused)&&same(frame(0,.12),crisp),'cut or seek exposed');
 box.position.z=-1.55;
 frame(0,.14);
 const cabin=frame(.3,.16),stillCabin=frame(.3);
 check(contrast(cabin,130)===contrast(stillCabin,130),'blurred dashboard');
 camera.position.x=0;box.position.z=-3.84;
 wall.position.z=-4;wall.material=box.material=material;stripes.dispose();
 // Shift the projection by whole pixels. Compare the same patch of wall
 // outside the silhouette, not a different pixel across a moving edge.
 function sweep(dx,dy,angle){
  const w=384,h=216;
  view(w,h,.18);box.rotation.z=angle;
  const scale=h*.5*camera.projectionMatrix.elements[5]/3.68;
  const c=Math.cos(angle),s=Math.sin(angle),stride=4*(dy*w+dx);
  let last,peak=0,total=0,count=0;
  for(let step=-2;step<=2;step++){
   camera.setViewOffset(w,h,-dx*step,dy*step,w,h);
   const now=image();
   if(last)for(let y=6;y<h-6;y++)for(let x=6;x<w-6;x++){
    const u=x+.5-w*.5,v=y+.5-h*.5;
    const a=abs(u*c+v*s)-scale*.625,b=abs(v*c-u*s)-scale*.825;
    if(max(a,b)<1.5||max(a,b)>12||min(a,b)>-3)continue;
    const i=4*(y*w+x)+stride*step,d=abs(now[i]-last[i-stride]);
    peak=max(peak,d);total+=d;count++;
   }
   last=now
  }
  camera.clearViewOffset();box.rotation.z=0;
  const stats={peak,mean:total/count};
  check(count>10000&&stats.mean<1.85&&peak<=13,'moving shadow '+JSON.stringify(stats));
  return stats
 }
 const motion=[sweep(1,0,0),sweep(0,1,0),sweep(1,1,.411),sweep(2,0,0)];
 view(320,180,.18);
 // A lit path is brighter than the same ray interrupted by a roof. Use
 // identical pixels, moving only the occluder in sun-camera depth space.
 uniforms.uWeather.value.y=0;
 uniforms.uSun.value.set(0,.25,-1.).normalize();uniforms.uEvening.value=.85;
 const blocked=image();
 shadow.image.data.fill(255);shadow.needsUpdate=true;
 const clear=image(),rays=delta(blocked,clear,320,180);
 check(rays.lit>16000&&rays.count===0,'blocked light path '+JSON.stringify(rays));
 // A clear, sunward path through the same air should be much brighter
 // than the side view. Sweep through the half-rate band on the way.
 // At this range the wall completely fills the lens and hides the disc.
 box.visible=false;
 wall.position.z=-23;wall.scale.setScalar(4);
 uniforms.uSunMatrix.value.makeScale(.01,.01,.01);
 const centre=frame=>{
  let s=0;
  for(let y=86;y<94;y++)for(let x=156;x<164;x++)s+=frame[4*(y*320+x)];
  return s/64
 };
 uniforms.uWeather.value.y=1;
 const ambient=centre(image()),profile=[];
 uniforms.uWeather.value.y=0;
 for(let j=0;j<=32;j++){
  const angle=j*Math.PI/64;
  uniforms.uSun.value.set(Math.sin(angle),.12,-Math.cos(angle)).normalize();
  profile.push(centre(image())-ambient);
 }
 const forward=profile[0],side=profile.at(-1),jump=max(...profile.slice(1).map((v,i)=>abs(v-profile[i])));
 check(forward>9&&side>=0&&side<=2&&jump<4,'shaft profile '+JSON.stringify(profile));
 uniforms.uSunMatrix.value.makeScale(.1,.1,.1);
 box.visible=true;
 // No far-wall darkening across a discontinuity wider than the AO radius.
 uniforms.uSun.value.set(0,1,0);uniforms.uEvening.value=0;
 uniforms.uWeather.value.y=1;wall.position.z=-11;wall.scale.setScalar(4);
 const far=delta(image(false),image(),320,180);
 check(far.darkest<=1,'skyline halo '+JSON.stringify(far));
 // Pan a low sun just past the edge of a shaded facade. Neither the
 // stripe texture nor the light reaching the camera changes. Turning
 // the shaft mask on must not switch local contrast across the frame.
 box.visible=false;
 wall.material=new T.ShaderMaterial({
  vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'void main(){float y=fract(gl_FragCoord.x/16.)>.5?.558:.361;gl_FragColor=vec4(vec3(y),1.);}'
 });
 shadow.image.data.fill(0);shadow.needsUpdate=true;
 uniforms.uWeather.value.y=0;
 function skim(x){
  uniforms.uSun.value.set(x/camera.projectionMatrix.elements[0],.16,-1.).normalize();
  return image()
 }
 let prior=skim(1.18),peak=0,jumps=0;
 for(let step=1;step<=10;step++){
  const frame=skim(1.18-.01*step);
  let changed=0;
  for(let i=0;i<frame.length;i+=4){
   const d=abs(frame[i]-prior[i]);
   peak=max(peak,d);changed+=d>1;
  }
  jumps=max(jumps,changed);prior=frame
 }
 check(!jumps,'lens boundary '+JSON.stringify({peak,jumps}));
 // An identical white patch is either on a building or at sky depth.
 // Keep the shadow texture black to isolate optical flare from real
 // scattering along the ray. A hidden sun must leave bloom unchanged.
 wall.material.dispose();
 wall.material=new T.ShaderMaterial({
  vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'void main(){float r=length(gl_FragCoord.xy-vec2(160.,118.));gl_FragColor=vec4(vec3(r<6.?1.:.28),1.);}'
 });
 uniforms.uSunMatrix.value.makeScale(.01,.01,.01);
 const off=skim(2),roof=skim(0);
 check(off.every((v,i)=>roof[i]===v),'radial light through an opaque roof '+JSON.stringify(delta(off,roof,320,180)));
 const opticalDraws=renderer.info.render.calls;
 wall.material.depthWrite=false;
 const sunlit=skim(0),sunOff=skim(2);
 const disc=delta(sunOff,sunlit,320,180);
 check(disc.lit>180&&disc.count===0,'open disc did not scatter '+JSON.stringify(disc));
 wall.material.depthWrite=true;
 check(renderer.info.render.calls===opticalDraws,'extra flare draw');
 const occluded=skim(0);
 uniforms.uSunMatrix.value.makeScale(.1,.1,.1);
 check(occluded.every((v,i)=>roof[i]===v),'occluded disc residue');
 wall.material.dispose();wall.material=material;box.visible=true;
 uniforms.uWeather.value.y=1;uniforms.uSun.value.set(0,1,0);
 // One amber lamp against a uniform wall. No bright material or sprite
 // is present. A nearer occluder only covers the left half of the pool.
 night=1;season=3;uniforms.uWeather.value.set(0,0,1,0);
 box.position.set(-.625,0,-2.6);
 const lamp={x:0,y:1.31,z:-5,r:1.1,width:1.31,rank:0};
 const dark=image(),draws=renderer.info.render.calls;
 porchLights.lanterns.push(lamp);
 const warm=image();
 check(renderer.info.render.calls===draws&&renderer.info.memory.textures===firstTextures,'extra lighting pass or target');
 let red=0,green=0,blue=0,leak=0,area=0;
 for(let y=0;y<180;y++)for(let x=0;x<320;x++){
  const i=4*(y*320+x),d=warm[i]-dark[i];
  if(x>104&&x<156&&y>45&&y<135)leak=max(leak,abs(d));
  if(x>161&&d>=3){
   area++;red+=d;green+=warm[i+1]-dark[i+1];blue+=warm[i+2]-dark[i+2]
  }
 }
 const pool={red,green,blue,leak,area};
 check(leak<=1&&area>600&&red>1.4*green&&green>1.5*blue&&blue>0,'lantern '+JSON.stringify(pool));
 const again=image();
 check(warm.every((v,i)=>again[i]===v),'lamp shimmer');
 wall.position.z=-2;
 const behind=image();
 porchLights.lanterns.length=0;
 check(image().every((v,i)=>behind[i]===v),'scattering through wall');
 // Pan without moving the source. The centroid should follow the
 // projected fixture, including on the oblique rays near the edge.
 wall.position.z=-11;box.visible=false;
 const shifts=[];
 for(const angle of [-.43,0,.43]){
  camera.rotation.y=angle;
  const before=image();
  porchLights.lanterns.push(lamp);
  const after=image();
  porchLights.lanterns.length=0;
  let weight=0,sum=0;
  for(let i=0;i<after.length;i+=4){
   const d=max(0,after[i]-before[i]);
   weight+=d;sum+=d*(i/4%320+.5)
  }
  const expected=(V3(0,0,lamp.z).project(camera).x+1)*160;
  shifts.push(sum/weight-expected)
 }
 check(shifts.every(d=>abs(d)<4),'lamp drift '+JSON.stringify(shifts));
 pool.shifts=shifts;
 // Six nearby lamps compete with a seventh on an odd-sized buffer.
 // Sweep past the tie, reverse and then remove them all. A changed
 // selection must not leave a pool behind or double the next frame.
 view(321,181,.18);camera.rotation.set(-.14,0,0);
 const empty=image();
 for(let i=-3;i<=3;i++)porchLights.lanterns.push({...lamp,x:i*1.16});
 let last,first,change=0,gain=0;
 for(const x of [-.18,-.12,-.06,0,.06,.12,.18,-.18]){
  camera.position.x=x;
  const now=image();
  if(!first)first=now;
  if(last&&x>-.18)for(let i=0;i<now.length;i+=4){
   change=max(change,abs(now[i]-last[i]));gain=max(gain,now[i]-empty[i]);
  }
  last=now
 }
 check(first.every((v,i)=>last[i]===v),'moving pool did not return');
 check(gain>6&&change<=6,'lamp slot transition '+JSON.stringify({change,gain}));
 porchLights.lanterns.length=0;camera.position.x=0;
 const afterLights=image();
 check(afterLights.every((v,i)=>empty[i]===v),'lamp residue');
 pool.transition={change,gain};
 view(320,180,.18);camera.rotation.x=0;
 camera.rotation.y=0;box.visible=true;box.position.set(0,0,-3.84);
 night=0;season=1;uniforms.uWeather.value.set(0,1,0,0);
 quality=1;image();check(renderer.info.memory.textures<firstTextures,'fine targets retained');
 quality=2;image();check(renderer.info.memory.textures===firstTextures,'tier switch leak');
 // Enter a room immediately after moving down the street. Only the
 // local relief and grade passes remain, even without a sun atlas.
 const savedSun=uniforms.uSun.value.clone(),outside=image(true,null,5);
 indoor='read';uniforms.uShadowOn.value=0;
 view(320,180,.065);
 const raw=image(false);
 const passes=renderer.info.render.calls;
 masks.length=copies=0;
 const room=image(true,null,5.016);
 check(renderer.info.render.calls===passes+2,'unexpected room passes');
 check(masks.length===1&&!copies,'extra indoor colour copies');
 check(room.some((v,i)=>abs(v-raw[i])>5),'contact pass missing inside');
 uniforms.uSun.value.set(0,.16,-1).normalize();
 uniforms.uWeather.value.y=0;

 check(same(image(),room),'street shafts leaked into room');
 quality=1;
 check(image().every((v,i)=>v===raw[i]),'balanced indoor pass');
 quality=2;indoor='';uniforms.uShadowOn.value=1;
 uniforms.uSun.value.copy(savedSun);uniforms.uWeather.value.y=1;view(320,180,.18);
 const restored=image(true,null,5.032);
 check(outside.every((v,i)=>restored[i]===v),'room lighting survived exit');
 check(renderer.info.memory.textures===firstTextures,'room texture leak');
 // Capture the actual render targets at constant canvas size. The depth
 // grid must return to half resolution indoors, even without a resize.
 const trace=[],draw=renderer.render;
 let edges;
 renderer.render=function(root,...args){
  if(root!==scene){
   const target=renderer.getRenderTarget();
   trace.push(target?target.width+'x'+target.height:'canvas');
   edges=root.children[0].material.uniforms.softenEdges.value
  }
  return draw.call(this,root,...args)
 };
 function expectPasses(actual,edge){
  check(trace.join(' ')==actual,'lens passes '+trace.join(' '));
  check(edges===edge,'wrong edge smoothing for this device');
  check(renderer.info.memory.textures===firstTextures,'phone texture leak');
  trace.length=0
 }
 visualOptions.phoneView=true;visualOptions.phoneBudget=1;
 const phoneOutside=image();
 const wide='107x60 80x45 80x45 80x45 canvas';
 expectPasses(wide,!aa);
 indoor='dorm';image();
 expectPasses('160x90 canvas',!aa);
 indoor='';
 check(same(image(),phoneOutside),'phone light grid changed on return');
 expectPasses(wide,!aa);
 visualOptions.phoneBudget=2;image();
 expectPasses(wide,false);
 visualOptions.phoneView=false;image();
 expectPasses('160x90 107x60 107x60 107x60 canvas',false);
 renderer.render=draw;
 visualOptions.conserve=true;image();check(!campusLens.active,'economy lens');
 visualOptions.conserve=false;quality=0;image();check(!campusLens.active,'light lens');
 quality=2;visualOptions.lens=false;image();check(!campusLens.active,'preference ignored');
 visualOptions.lens=true;
 // Emulate a default colour format incompatible with a combined blit.
 // Retrying depth alone must preserve the image and remember this driver.
 const combined=image();
 image(false);
 const blit=gl.blitFramebuffer,error=gl.getError;
 let rejected=0,signal=false;
 gl.blitFramebuffer=function(...args){
  if(args[8]&gl.COLOR_BUFFER_BIT){rejected++;signal=true;return}
  return blit.apply(this,args)
 };
 gl.getError=function(){if(signal){signal=false;return gl.INVALID_OPERATION}return error.call(this)};
 masks.length=copies=0;
 const separate=image(),separateNext=image();
 gl.getError=error;gl.blitFramebuffer=resolve;renderer.copyFramebufferToTexture=copy;
 check(rejected===1&&copies===2&&masks.length===2&&masks.every(m=>m===gl.DEPTH_BUFFER_BIT),
  'separate colour retry '+JSON.stringify({rejected,copies,masks}));
 check(combined.every((v,i)=>v===separate[i]&&v===separateNext[i]),'separate resolve differs from combined');
 const expected=image(false);
 const original=gl.blitFramebuffer;let attempts=0;
 gl.blitFramebuffer=()=>{attempts++;throw Error('unsupported format')};
 const fallback=image();gl.blitFramebuffer=original;image();
 check(attempts===1&&campusLens.active&&fallback.every((v,i)=>v===expected[i]),'colour fallback');
 indoor='read';view(320,180,.065);
 check(image().every((v,i)=>v===raw[i]),'unsupported depth changed the room');
 return {samples:gl.getParameter(gl.SAMPLES),subject,background,travel,measured,motion,rays,shaft:{forward,side,jump},far,disc,edge:{peak,jumps},pool};
"""


def run():
    optics = (ROOT / 'src/optics.js').read_text()
    with sync_playwright() as pw:
        browser = view.launch(pw, 'soft')
        try:
            page = browser.new_page()
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            page.add_script_tag(path=ROOT / 'assets/three.min.js')
            for aa in (False, True):
                result = page.evaluate('aa=>{' + SETUP + optics + EXERCISE + '}', aa)
                print('PASS', 'AA' if aa else 'no AA', result, flush=True)
            assert not errors, errors
        finally:
            browser.close()


if __name__ == '__main__':
    run()
