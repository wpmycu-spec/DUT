// Natural daylight, local shadows, procedural surface detail and night emission.
// Scenery, interiors, tree crowns and the mirror lake share lighting uniforms.
const screenCanvas=dom('view');
const rescueBoot=!!window.campusRescue;
// Initial texture dimensions and WebGL context attributes are decided
// before a save is loaded. Keep hardware preferences local to this browser.
const hardwareKey='dut.lingshui.device.1';
function devicePreferences(){
 let stored=null;
 try{stored=JSON.parse(localStorage.getItem(hardwareKey))}catch{}
 // A high-density phone already renders the walk at up to two pixels
 // per CSS pixel. Avoid another multisampled colour and depth buffer
 // by default on those screens. A saved hardware switch still wins.
 const dense=window.campusScreen?.handheld&&devicePixelRatio>=2;
 return {maps:[0,1,2].includes(stored?.maps)?stored.maps:-1,aa:typeof stored?.aa==='boolean'?stored.aa:!dense}
}
const deviceBoot=devicePreferences();
const tinyDevice=rescueBoot||typeof navigator!=='undefined'&&navigator.deviceMemory>0&&navigator.deviceMemory<=2;
const smoothEdges=!tinyDevice&&deviceBoot.aa;
// Preserve the real drawing buffer while the very first frame is submitted
// in bounded batches. The optional lens pass reuses the resolved colour.
const renderer=new T.WebGLRenderer({canvas:screenCanvas,antialias:smoothEdges,powerPreference:'default',alpha:false,stencil:false,preserveDrawingBuffer:true});
renderer.outputColorSpace=T.SRGBColorSpace;
renderer.autoClear=true;
const maxTex=renderer.capabilities.maxTextureSize;
const coarseScreen=matchMedia('(pointer:coarse)').matches;
const thinDevice=tinyDevice||coarseScreen||innerWidth<760;
const textureTier=min(tinyDevice||maxTex<3072?0:maxTex<4096?1:2,
 deviceBoot.maps<0?(thinDevice?1:2):deviceBoot.maps);
const compactMaps=textureTier<2;
// Pick a starting ceiling for new profiles only. A touch screen by itself
// says little about GPU capacity, especially on tablets and laptops.
function initialDetail(cores,memory){
 if(tinyDevice||!textureTier)return 0;
 if(thinDevice)return maxTex>=16384&&cores>=8&&memory>=8?1:0;
 return !compactMaps&&maxTex>=8192&&cores>=8&&(memory||8)>=8?2:1
}
const defaultQuality=initialDetail(navigator.hardwareConcurrency,navigator.deviceMemory);
let quality=thinDevice?0:1,renderScale=1,activeScene='intro',season=0,period=0,night=0,elapsed=0,indoor='',fovBase=62;
const visualOptions={shadows:true,reflections:true,lakeOutline:false,shadowLimit:0,reflectionLimit:0,meadows:true,conserve:false,distance:1,crowd:1};
const uniforms={};
function reg(key,value){return uniforms[key]={value}}
function setU(k,value){uniforms[k].value=value}
const colV=s=>V3(...rgb(s).map(i=>i/255));
function makeNoise(){
 let n=512,data=new Uint8Array(n*n*4),r=randomSeed(5032);
 for(let i=0;i<n*n;i++){data[i*4]=r()*255;data[i*4+1]=r()*255;data[i*4+2]=r()*255;data[i*4+3]=61}
 fillHedgeMask(data,n);
 let t=new T.DataTexture(data,n,n);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;
 t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t
}
const grain=makeNoise();
reg('uFacePalette',null);reg('uGrain',grain);reg('uTime',0);reg('uSun',V3(1,1,1).normalize());
reg('uWeather',new T.Vector4(0,0,0,0)); // rain, cloud, particle override, solar cycle
reg('uWet',0);
reg('uFogDensity',0);reg('uMorningMist',0);reg('uSeasonTurn',0);
for(let k of ['uZenith','uHorizon','uDirect','uAmbient','uHaze','uGround'])reg(k,V3());
for(let k of ['uSeason','uNight','uEvening','uIndoor','uPhoto','uReflection','uLow','uShadowOn','uClip','uLevel'])reg(k,0);
reg('uSurface',null);reg('uAO',null);reg('uStreet',null);reg('uOcc',null);reg('uLeaves',null);
reg('uMapSize',new T.Vector4(-1500,-1360,2560,2200));
reg('uShadowPitch',new T.Vector2(.1,.0017));reg('uSunMap',null);reg('uSunMatrix',mat4());reg('uTap',1/2048);
reg('uShadowBasis',new T.Matrix3());
// Consecutive depth maps are in different light spaces. Keep each projection
// with its own depth and receiver basis, and interpolate visibility only.
reg('uShadowHistory',0);reg('uPriorSunMap',null);
reg('uPriorSunMatrix',mat4());reg('uPriorShadowBasis',new T.Matrix3());
reg('uSkyFill',new T.Matrix3());reg('uSunFill',new T.Matrix3());
reg('uMirrorMap',null);reg('uMirrorMatrix',mat4());reg('uMirrorOn',0);
reg('uMirrorCapture',new T.Vector4());
reg('uFineLight',0);reg('uBlueHour',0);
reg('uDormSun',new T.Vector2(-.21,.84));
reg('uPavilionRoof',new T.Vector4(0,0,0,0));reg('uPavilionAxis',new T.Vector2(1,0));
reg('uHallRoof',new T.Vector4(0,-1e4,0,0));reg('uHallAxis',new T.Vector4(1,0,0,0));
reg('uGradPorch',new T.Vector4(0,-1e4,0,0));
reg('uGateBase',V3(0,-1e4,0));reg('uGateAxis',new T.Vector2(1,0));reg('uGateLift',0);
reg('uBochuanRoof',new T.Vector4(0,0,-1e4,-1e4));
reg('uLingxiRoof',new T.Vector4(0,0,-1e4,0));
reg('uTrainingFrame',new T.Vector4(-1e4,-1e4,1,0));
reg('uHaishanRoof',new T.Vector4(1,0,-1e4,0));
reg('uCultureRoof',new T.Vector4(1,0,-1e4,0));
if(typeof snowTracks!=='undefined')snowTracks.bind(reg);
// The street atlas contains the diffuse pools from all 3,000+ fixtures.
// Add direction at nearby doors, kerbs and handrails from just four lamps.
// Cache a larger neighbourhood so a refresh cannot drop any active source.
const porchLights=(()=>{
 const sites=reg('uLampSite',Array.from({length:4},()=>new T.Vector4(0,0,0,1))).value;
 const tones=reg('uLampTone',Array.from({length:4},()=>new T.Vector4(0,0,0,0))).value;
 // A wet road shows the image of a high lamp much nearer to the observer
 // than the lamp post. Select fixtures independently of the doorway lights.
 const streaks=reg('uRoadLight',Array.from({length:8},()=>new T.Vector4())).value;
 const amber=reg('uRoadTint',Array.from({length:8},()=>new T.Vector4())).value;
 const high=[],close=[],lanterns=[],look=V3();
 const grid=new Spatial(90),last=V3(),nearest=[],brightest=[];
 let cx=1e5,cz=1e5,enabled=false,lastWet=false,forwardX=0,forwardZ=0;
 function gather(p){
  // Fixtures are static once the campus is built. Index each one exactly
  // once, and only calculate its grade and photometry on its first visit.
  for(let i=grid.items.length;i<glows.length;i++){
   const [x,y,z,r]=glows[i];
   grid.add({x,y,z,r,index:i},null,0,{l:x,r:x,t:z,b:z})
  }
  cx=p.x;cz=p.z;close.length=high.length=lanterns.length=0;
  const size=grid.sz,ox=(floor(cx/size)+.5)*size,oz=(floor(cz/size)+.5)*size;
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const a of grid.at(ox+i*size,oz+j*size)){
   const {x,y,z,r}=a,distance=dist2(cx,cz,x,z);
   if(distance>90*90)continue;
   if(!a.colour){
    const h=a.h=y-terrain(x,z),range=clamp(h*1.29+2.7*r,2.45,16);
    a.colour=rgb(glows[a.index][4]);a.inv=1/(range*range);
    a.power=(.413+.114*min(r,2.2))/255;a.cost=max(0,1.23-r)*1.8;
    if(h>2.2&&h<13.5&&r>.68&&a.colour[0]>a.colour[2])
     a.lantern={x,y,z,r:min(1.55,r),width:min(h*.339,.73+r*.761),rank:0}
   }
   if(a.h>2.2&&a.h<13.5&&r>1.14)high.push(a);
   if(a.lantern)lanterns.push(a.lantern);
   if(distance<=35*35&&a.h>=.04&&a.h<=12.6)close.push(a)
  }
 }
 // Keep one extra candidate at the cutoff. Its score drives the continuous
 // handover, but fixtures outside this shortlist never need to be sorted.
 function select(list,a,score,limit){
  if(list.length===limit&&score<=list[limit-1].score)return;
  let i=min(list.length,limit-1);
  while(i>0&&score>list[i-1].score){list[i]=list[i-1];i--}
  a.score=score;list[i]=a
 }
 function reflections(p,wet){
  for(const tint of amber)tint.w=0;
  if(!wet||!high.length)return;
  const eye=p.y-terrain(p.x,p.z);
  if(eye<.35||eye>7.8)return;
  brightest.length=0;
  for(const a of high){
   const x=a.x-p.x,z=a.z-p.z,d2=x*x+z*z;
   if(d2>=6400||d2<=1)continue;
   const d=a.d=sqrt(d2);
   const front=(look.x*x+look.z*z)/d;
   if(front<=-.11)continue;
   const weight=smooth((front+.11)/.67)*smooth((80-d)/31)*smooth((d-1)/6)*
    clamp(.18+.29*a.r,.37,1)/(1+.00072*d2);
   select(brightest,a,weight,9)
  }
  const tail=brightest[8]?.score||0;
  for(let i=0;i<min(8,brightest.length);i++){
   const a=brightest[i],q=a.score-tail;
   if(q<.0001)break;
   const d=a.d,span=d*eye/(eye+a.h);
   // Project onto the local road plane. Position and width stay in world
   // metres so the reflected stripe can be crossed and seen from the side.
   const u=(a.x-p.x)/d,v=(a.z-p.z)/d;
   streaks[i].set(p.x+u*span,p.z+v*span,u,v);
   const c=a.colour;
   amber[i].set(c[0]/255,c[1]/255,c[2]/255,
    sqrt(a.score)*smooth(q/.085)*smooth((7.8-eye)/4.2))
  }
 }
 function update(p){
  if(quality===0||visualOptions.conserve||indoor||night<.01){
   if(enabled){
    for(const t of tones)t.set(0,0,0,0);
    for(const t of amber)t.w=0;
    enabled=false
   }
   return
  }
  const refresh=dist2(cx,cz,p.x,p.z)>8*8||grid.items.length!==glows.length;
  if(refresh)gather(p);
  const moved=refresh||!enabled||!last.equals(p);
  const wet=season===3||uniforms.uWet.value>=.001;
  if(wet)camera.getWorldDirection(look);
  if(moved||wet!==lastWet||wet&&(look.x!==forwardX||look.z!==forwardZ)){
   reflections(p,wet);lastWet=wet;forwardX=look.x;forwardZ=look.z
  }
  // Directional spill is world-locked. Rotating the camera changes road
  // streaks but cannot change the four lights on a jacket or a doorway.
  if(!moved)return;
  last.copy(p);enabled=true;
  nearest.length=0;
  for(const a of close){
   const d2=dist2(a.x,a.z,p.x,p.z)+(p.y-a.y)**2;
   if(d2<26*26)select(nearest,a,-sqrt(d2)-a.cost,5)
  }
  const limit=nearest.length===5?min(26,-nearest[4].score):26;
  for(let i=0;i<4;i++){
   const a=nearest[i];
   if(!a||-a.score>=limit){tones[i].set(0,0,0,0);continue}
   const k=a.power*smooth((limit+a.score)/3.64)*smooth((26+a.score)/9),c=a.colour;
   sites[i].set(a.x,a.y,a.z,a.inv);
   tones[i].set(k*c[0],k*c[1],k*c[2],smooth((a.h-.67)/1.5))
  }
 }
 return {update,lanterns}
})();
// Subtract the eye before rotating into its basis. Multiplying projection
// and view first loses the distinction between a pane and its backing when
// the camera pans across the lake. Keep the projection as the last step
// for both the player's view and the reflected view, including low detail.
const worldVertex=`
vec4 campusClip(vec3 point){
 vec3 eye=mat3(viewMatrix)*(point-cameraPosition);
 return projectionMatrix*vec4(eye,1.);
}
`;
// The large campus shaders already return display colours. They have no
// Three fog, lighting or output-transform chunks. Declare their inputs
// explicitly so the screen and mirror can share one WebGL 2 program.
// ShaderMaterial would compile the same code again on the first lake visit.
function makeShader(vs,fs,opts={},layout=''){
 const base={vertexShader:worldVertex+vs,fragmentShader:fs,uniforms,side:T.DoubleSide,...opts};
 if(!layout||!renderer.capabilities.isWebGL2||!T.RawShaderMaterial)return new T.ShaderMaterial(base);
 const instanced=layout==='instances'||layout==='traffic';
 const mat=new T.RawShaderMaterial({...base,glslVersion:T.GLSL3});
 const precision='precision highp float;\nprecision highp int;\nuniform vec3 cameraPosition;\n#define texture2D texture\n';
 const header=precision+'#define attribute in\n#define varying out\n'+
  'uniform mat4 modelMatrix,modelViewMatrix,viewMatrix,projectionMatrix;\n'+
  'in vec3 position,normal;\nin vec2 uv;\n'+(instanced?'#define USE_INSTANCING\nin mat4 instanceMatrix;\n':'')+
  (layout==='traffic'?'in vec3 instanceColor;\n':'');
 const fragment=precision+'#define varying in\nout vec4 finalColor;\n#define gl_FragColor finalColor\n';
 mat.onBeforeCompile=shader=>{
  shader.vertexShader=header+shader.vertexShader;
  shader.fragmentShader=fragment+shader.fragmentShader
 };
 mat.customProgramCacheKey=()=>layout;
 return mat
}
function canvasTex(c,repeat=false,aniso=4){
 const t=new T.CanvasTexture(c);if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=min(renderer.capabilities.getMaxAnisotropy(),aniso);return t;
}
// Pack rows into the final, vertically flipped mask without ever copying
// a full RGBA map. A sign strip may start partway down the destination.
async function maskRows(ctx,data,channel,w,h,top,rows,checkpoint){
 for(let y=0;y<rows;y+=64){
  if(checkpoint)await checkpoint(y/rows);
  const n=min(rows-y,64),part=ctx.getImageData(0,y,w,n).data;
  for(let j=0;j<n;j++){
   const t=(h-1-top-j-y)*w,a=j*w*4+channel;
   for(let i=0;i<w;i++)data[t+i]=part[a+4*i]
  }
 }
}
// Keep the packed array alive for WebGL context restoration.
function packedMask(data,w,h,aniso){
 const gl2=renderer.capabilities.isWebGL2!==false;
 const t=new T.DataTexture(data,w,h,gl2?T.RedFormat:T.LuminanceFormat);
 t.minFilter=gl2?T.LinearMipmapLinearFilter:T.LinearFilter;
 t.magFilter=T.LinearFilter;t.generateMipmaps=gl2;
 t.anisotropy=min(renderer.capabilities.getMaxAnisotropy(),aniso);
 t.needsUpdate=true;return t
}
async function maskTex(canvas,channel,aniso,checkpoint){
 const w=canvas.width,h=canvas.height,data=new Uint8Array(w*h);
 await maskRows(canvas.getContext('2d',{willReadFrequently:true}),data,channel,w,h,0,h,checkpoint);
 canvas.width=canvas.height=1;
 return packedMask(data,w,h,aniso)
}
// Decode the packed optical depths in parallel with the first site models.
// One small, local WebP instead of a ray march for every fragment. Keeping
// the decoded source lets Three recreate the texture after context loss.
reg('uCloud',null);
const cloudFlow=reg('uFlow',new T.Vector4(1,0,0,1)).value;
const cloudDeck=reg('uCloudDeck',new T.Vector4(0,0,0,0)).value;
const paneMip=reg('uPaneMip',1.88);
let cloudBearing=0;
reg('uSkyTime',0);
function cloudDrift(seconds=elapsed,moving=uniforms.uWeather.value.w){
 setU('uSkyTime',seconds);
 // Limit angular drift so the baked bright edges remain on the sun side.
 const a=cloudBearing+.156*sin(seconds*.00335);
 cloudFlow.x=cos(a);cloudFlow.y=sin(a);
 // The horizon stays on the rim of the atlas. Keep the length of the
 // drift below 1 + z so every direction above it remains inside too.
 // A low summer bank gives way to higher, wind-sheared autumn cloud.
 const {x,y,z,w}=growth,live=moving*(1-uniforms.uBlueHour.value);
 const west=sin(seconds*.00271),north=sin(seconds*.00193);
 cloudDeck.set(.26*x-.056*y-.165*z-.096*w+.11*west,
               .281*x+.08*y+.32*z-.34*w+.076*north,
               -.13*x+.11*y-.118*z-.19*w,.407*x+.749*z+.87*w).multiplyScalar(live);
 // At the centre of a perspective image a pixel subtends 2/(h*f).
 // The half-width of the cloud projection cancels that factor of two.
 // Use the actual backing store, including dynamic scaling and photos.
 const size=uniforms.uCloud.value?.image?.width;
 if(size&&screenCanvas.height){
  const focal=screenCanvas.height*camera.projectionMatrix.elements[5];
  paneMip.value=1.88+Math.log2(size*(1-.167*uniforms.uBlueHour.value)/max(1,focal))
 }
}
async function prepareSky(){
 if(typeof CAMPUS_SKY==='undefined')return;
 try{
  const img=new Image();
  const decoded=new Promise((ok,fail)=>{img.onload=ok;img.onerror=fail});
  img.src=CAMPUS_SKY;
  await decoded;
  const side=min(img.naturalWidth,maxTex,[640,1024,1792][textureTier]);
  let source=img;
  if(side<img.naturalWidth){
   source=makeCanvas(side);
   const ctx=source.getContext('2d',{alpha:false});
   ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,side,side)
  }
  const tex=new T.Texture(source);
  tex.flipY=false;tex.needsUpdate=true;setU('uCloud',tex)
 }catch{console.warn('当前设备无法读取云层贴图，保留渐变天空。')}
}
// Daylight on the south-facing slope. Use the same sun in every
// reflection and material, including Three's dynamic characters. Heights
// are chosen for the campus latitude in a playable part of each season.
const daylight=[
 ['#3479b5','#fcf1df','#fff2df','#c8e1f6','#d8e5ec','#c1b194',[.52,.79,.69],0,0],
 ['#476da5','#ffe5db','#ffd1ac','#bfd3f5','#ead8de','#c48f79',[-.86,.376,.117],0,.91],
 ['#2a4077','#fac6c1','#ffaf7e','#a5b7e1','#b7a4bd','#966c71',[-.97,.128,-.096],.49,.78],
 ['#07132c','#475a7d','#a6bfff','#7391c2','#405070','#4a4667',[.22,.77,-.56],1,0]
];
// Fixed views and the moving clock share the same mid-morning swatches.
// Use a clearer vault in July and a little more amber in the October sun.
const morningLight=[
 daylight[0],
 ['#326caf','#d7e9f6','#fff2dc','#b8d4f1','#c8d8e7','#b1a38c',null,0,0],
 ['#285f9c','#fff0cf','#ffe9c4','#bfd9f5','#e4ddca','#c9a578',null,0,0],
 ['#325fad','#f6f3fa','#ffe8cc','#c1d9ff','#ccdeef','#b6cce7',null,0,0]
];
// Looking across the lake from its east bank, summer's long evening puts
// the low sun north of west. Move the light south in autumn and cool the
// reflected fill as snow settles. Keep the activity and lamp clocks intact.
const summerEvenings=[null,
 ['#355988','#ffe7c3','#ffd094','#b6cdef','#e2d5c9','#ac8262',[-.89,.364,.055],0,.91],
 ['#173d72','#fac9ac','#ffa36a','#9cbdea','#9da4bc','#896660',[-.98,.125,-.315],.49,.78]
];
const autumnEvenings=[null,
 ['#325d93','#ffdfbf','#ffc17f','#b9d2f7','#dfccbd','#b67d5b',[-.84,.32,.397],0,.91],
 ['#2c386c','#f4b495','#ff9a58','#a3add8','#b298ac','#8c625e',[-.95,.116,.211],.49,.78]
];
const winterEvenings=[null,
 ['#2b5292','#ffe4c2','#ffb469','#b1cdfa','#c2cbe0','#b0b9d6',[-.791,.241,.549],0,.95],
 ['#102b62','#f9bdb0','#ff985d','#9fbcf4','#8797b9','#596faa',[-.857,.073,.507],.49,.83],
 ['#041331','#516f9f','#c3ddff','#8eb4f8','#496396','#375387',[-.84,.384,.564],1,0]
];
const eveningLight=[daylight,summerEvenings,autumnEvenings,winterEvenings];
const cloudOpacity=[.85,.77,.701,.838];
const seasonalSun=[
 [.53,.91,.68], [.52,1.18,.65], [.54,.756,.724], [.49,.466,.804]
];
// The timetable has three daytime lighting cues. They share the original
// four saved periods. Move the sun from east, through south to south-west,
// with longer ground shadows in winter. These are art-directed game times.
// The maritime haze over summer lawns, amber late autumn and the cool
// ground bounce of snow all affect shadow, water and glass at the same
// time. Share the swatches between a saved shot and the moving clock.
const schoolLight=[null,
 {label:'清晨',sun:[[.94,.461,.198],[.96,.364,-.049],[.93,.402,.272],[.87,.283,.47]],
  sky:[
   ['#4c80b5','#fff3de','#ffdeb0','#c9def7','#e5e1d9','#c3a481'],
   ['#3c76b5','#faedda','#ffdea8','#bed4f1','#dee1e1','#b9a284'],
   ['#345f99','#ffe2b6','#ffd28b','#bcd9f4','#e6d8c7','#c99368'],
   ['#3c62a4','#ffe8dc','#ffce9b','#b7d5ff','#dae0ef','#b9c5db']
  ].map(c=>[...c,null,0,.245])},
 {label:'正午',sun:[[.03,1.12,.66],[.06,1.52,.56],[.025,.96,.72],[.024,.559,.793]],
  sky:[
   ['#3171b3','#f5f8fa','#fff9e7','#c3dbf1','#d3e3ee','#b7ab8f'],
   ['#155795','#e0f6f7','#fffaef','#b4d8f3','#bedce5','#a3b394'],
   ['#225b99','#fff2dc','#ffecd2','#b4d6ef','#d8d9d5','#bea27e'],
   ['#2b5ca8','#e9f2ff','#ffecd8','#b1d2f9','#cbdbed','#b4ccea']
  ].map(c=>[...c,null,0,0])},
 {label:'午后',sun:[[-.46,.975,.682],[-.45,1.23,.63],[-.48,.807,.719],[-.438,.482,.805]],
  sky:[
   ['#3677ac','#fdf7e6','#ffebcf','#c5dcf3','#dce4e7','#c1aa8d'],
   ['#1e66a4','#eaf7f0','#fff1dc','#b1d6eb','#c9e0e6','#adb393'],
   ['#2d619e','#ffecca','#ffdda5','#b1cef1','#e0d5c1','#bf9468'],
   ['#2e5699','#ffece1','#ffd3a4','#b7d0f4','#ccd9ed','#afbfdf']
  ].map(c=>[...c,null,0,.065])}
];
let sunSlot=0;
// Shares of spring, summer, autumn and winter at the canopy. Unlike the
// calendar, this can straddle dawn. A fixed photograph always has one season.
const growth=new T.Vector4(1,0,0,0);reg('uGrowth',growth);
function seasonGrowth(other=season,amount=0){
 growth.set(0,0,0,0);
 growth.setComponent(other,amount);
 growth.setComponent(season,1-amount)
}
const lightKeys=['uZenith','uHorizon','uDirect','uAmbient','uHaze','uGround'];
function lightCue(){
 return schoolLight[sunSlot]?.sky[season]||(!period&&morningLight[season])||eveningLight[season][period]||daylight[period]
}
function setLighting(periodValue=period,slot=0){
 // In deep winter neither the turf atlas nor the autumn leaf map is
 // sampled. Compile the snowy terrain once, and keep one shared program
 // for spring, summer and autumn. The other materials keep live seasons.
 if(typeof terrainMaterial!=='undefined'&&terrainMaterial?.defines){
  const flags=terrainMaterial.defines,winter=season===3;
  if(!!flags.WINTER_GROUND!==winter){
   if(winter)flags.WINTER_GROUND=1;else delete flags.WINTER_GROUND;
   terrainMaterial.needsUpdate=true
  }
 }
 period=periodValue;sunSlot=period===0&&schoolLight[slot]?slot:0;
 seasonGrowth();
 const cue=schoolLight[sunSlot],a=lightCue();
 setU('uBlueHour',+(season===3&&period===2));
 night=a[7];setU('uNight',night);setU('uSeason',season);setU('uEvening',a[8]);
 for(let i=0;i<6;i++)uniforms[lightKeys[i]].value.copy(colV(a[i]));
 uniforms.uSun.value.set(...(period===0?(cue?.sun||seasonalSun)[season]:a[6])).normalize();
 // Rotate the sky dome into the lighting frame used for the optical
 // depth in tools/clouds.cpp. The atlas has a high and a grazing light.
 const low=period===1||period===2||sunSlot===1;
 const sun=uniforms.uSun.value;
 cloudBearing=(low?atan2(1.73,-3.88):atan2(.8734,.6582))-atan2(sun.z,sun.x);
 // Rebuild a preset independently of the previous clock. A moving
 // scene will apply its own projection after resolving this frame.
 cloudFlow.z=low?1:0;cloudFlow.w=cloudOpacity[season];cloudDrift(undefined,0);
 sunLamp.position.copy(uniforms.uSun.value).multiplyScalar(150);
 scene.fog=new T.FogExp2(a[4],.0013);
 diffuseLight();
 lightChanges();
}
// Project the current sky onto ground, vertical and upward normals once
// per lighting update. A quadratic through the three values keeps curved
// stone and tree trunks smooth even where the normal crosses horizontal.
function diffuseLight(thaw=0){
 const u=uniforms,fill=u.uSkyFill.value.elements,key=u.uSunFill.value.elements;
 const snow=season===3?night*(1-thaw):0,dusk=u.uEvening.value,cloud=u.uWeather.value.y;
 const open=1-night*.315,clear=(1-night)*(1-cloud);
 const direct=(.957+.224*dusk)*(1-.858*night)*(1-.42*u.uBlueHour.value);
 const low=(1-u.uSun.value.y)*clear;
 // Open shade receives a larger share of the blue vault than a soffit
 // does. Project the difference once, alongside the original light cues.
 // Keep the snowy ground reflector and the blue-hour gate independent.
 const dry=clear*(season===3?.23:1);
 // The underside of an arcade sees lit ground, while the upper side
 // sees the sky. Integrate that colour once per change of weather.
 const bounce=clear*(season===3?.048:season===2?.047:.034);
 // Lift the underside of a crown and the faces looking away from the
 // sun. Keep the snowy reflector and the night fixtures independent.
 const shade=clear*(season===3?.245:1)*(.011+.032*dusk);
 const openWall=night*.016+snow*.012;
 const keyLight=clear*(1-u.uBlueHour.value);
 let groundGain=1;
 for(let i=0;i<3;i++){
  const sky=u.uAmbient.value.getComponent(i),ground=u.uGround.value.getComponent(i);
  const sun=u.uDirect.value.getComponent(i),horizon=u.uHorizon.value.getComponent(i);
  const vault=i===0?-.098:i===1?.011:.143;
  const returnLight=i===0?.081:i===1?.043:.014;
  const floor=(.194+.806*mix(ground,sky,.24))*(.389+.036*cloud+.55*shade)*open*(1+.117*snow)+sun*(.043*clear+returnLight*dry)+ground*bounce;
  const wall=(.194+.806*mix(ground,sky,.65))*(.536+.028*cloud+.023*night+shade)*open*(1+.18*snow);
  const top=(.194+.806*sky)*(.711+.447*shade)*open*(1+.275*snow)*(1+vault*dry*.81);
  // At low sun the warm pavement bounce can overtake the red channel
  // of an upright surface. Share it with the wall to keep irradiance
  // increasing from soffit to sky along a curved normal.
  const side=max(wall*(1+vault*dry*.67)+(.014+.021*cloud)*night*sky+
    (.41*bounce+openWall)*mix(ground,sky,.45),mix(floor,top,.25));
  // At y = -1 the quadratic's slope is (3*(side-floor)-(top-side))/2.
  // A strong sunrise used to make it negative under eaves and along
  // curved columns. Limit the whole bounce together to keep its hue.
  groundGain=min(groundGain,(side-(top-side)*.34)/floor);
  fill[i]=side;
  fill[i+3]=floor;
  fill[i+6]=top;
  // Direct energy, diffuse return from a sunlit path behind the eye,
  // and a softer return from the band of sky just above the sun.
  key[i]=(sun*direct*(1+(.042-.029*i)*keyLight))**2;
  // As sunlight grazes the pavement, the open sky still lights the
  // reverse side of a column. Retain its cooler cast through sunset.
  key[i+3]=(.032*ground+.059*sun)*clear+returnLight*dry*ground+
    low*dusk*(1-u.uBlueHour.value)*(.066*sky-.024*sun);
  key[i+6]=horizon*low*(.027+.066*dusk)
 }
 for(let i=0;i<3;i++){
  const floor=groundGain*fill[i+3],top=fill[i+6];
  fill[i+3]=.5*(top-floor);
  fill[i+6]=.5*(top+floor)-fill[i]
 }
}
let lightingIndoor=null,lightingRevision=0;
function lightChanges(){
 const a=lightCue(),snow=season===3&&night>0;setU('uIndoor',indoor?1:0);
 hemi.color.set(indoor?'#fff8ee':night===1?'#a2b9f4':snow?'#ccdefe':night?'#e2dfea':'#fbfbff');
 hemi.groundColor.set(indoor?'#ead7c9':snow?a[5]:night===1?'#5065a1':'#d5c9bf');
 hemi.intensity=indoor?2.5:2.0-night*(snow?.54:.83);
 sunLamp.color.set(indoor?'#fff6ed':a[2]);sunLamp.intensity=indoor?1.16:1.99-night*1.32;
 lightingIndoor=indoor;lightingRevision++;
}


const terrainLevelGL=`
// Decode the two height ranges packed into the skyline atlas.
float gradeOf(vec4 field){
 float code=field.a*255.;
 return (code-64.+4.*max(0.,code-193.))/3.;
}
`;
// Optical distance in metres. Keep nearby faces clear, with faster
// extinction beyond the first row of trees. Also used by additive lights.
const fogGL=`
uniform float uFogDensity;
float fogTransmission(float metres){
 float depth=uFogDensity*max(0.,metres-6.);
 return exp(-depth*(.62+.31*depth));
}
`;
const sharedGL=terrainLevelGL+fogGL+`
uniform sampler2D uGrain, uSunMap, uAO, uStreet;
uniform sampler2D uPriorSunMap;
uniform mat4 uPriorSunMatrix;
uniform mat3 uPriorShadowBasis;
uniform float uShadowHistory;
uniform vec4 uWeather,uGrowth;
uniform float uTime,uNight,uEvening,uSeason,uIndoor,uShadowOn,uTap,uReflection,uClip,uLow;
uniform float uFineLight,uBlueHour,uMorningMist,uSeasonTurn,uWet;
#ifdef WINTER_GROUND
#define uSeason 3.
#endif
uniform vec3 uDirect,uAmbient,uGround,uZenith,uHaze,uHorizon,uSun;
uniform mat4 uSunMatrix;
uniform mat3 uShadowBasis;
uniform mat3 uSkyFill,uSunFill;
uniform vec4 uMapSize;
uniform vec2 uShadowPitch;
float snowLoad(){return uSeason>2.5?1.-uSeasonTurn:0.;}
float hash12(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(0.1031,0.11369,0.13787));a+=dot(a,a.yzx+19.19);return fract((a.x+a.y)*a.z);}
float no(vec2 p){return texture2D(uGrain,p*0.001953125).r;}
// Each strike lives inside its cell, expanding and fading before the
// next impact. The caller rejects distant, sub-pixel ripples.
vec2 rainRing(vec2 p){
 vec3 seed=texture2D(uGrain,(floor(p)+.5)*.001953125,-5.).rgb;
 float age=fract(seed.z+uTime*(.94+.44*seed.x));
 vec2 radius=fract(p)-.5-(seed.xy-.5)*.46;
 float r=length(radius),phase=r-.26*age;
 float wave=phase*(1.-smoothstep(.0,.063,abs(phase)));
 return radius/max(.001,r)*wave*(1.-age)*28.;
}
vec2 mapUV(vec2 xz){return vec2(0.,1.)+(xz-uMapSize.xy)/uMapSize.zw*vec2(1.,-1.);}
bool snowDusk(){return uBlueHour>.0001;}
// At dusk the warm fluorescent and sodium fixtures stand out against
// skylight on the snow. Keep coloured bridge LEDs and traffic lamps intact.
vec3 lampSpill(vec3 source){
 if(uSeason<2.5)return source*uNight;
 float white=smoothstep(.37,.82,min(source.r,min(source.g,source.b))/max(.001,max(source.r,max(source.g,source.b))));
 vec3 tint=mix(vec3(1.),vec3(1.238,.99,.713),white*(1.-uSeasonTurn));
 return source*tint*(uNight+.242*uEvening*smoothstep(.0,.27,uNight));
}
// Street luminaires are baked from their actual in-game mounting points.
vec3 pavementLight(vec3 p,float height){
 if(uNight<.01||uIndoor>.5||height>12.)return vec3(0.);
 vec2 q=mapUV(p.xz);
 if(min(q.x,q.y)<.0||max(q.x,q.y)>1.)return vec3(0.);
 return lampSpill(texture2D(uStreet,q).rgb)*(1.-smoothstep(1.4,12.,height));
}
uniform vec4 uLampSite[4],uLampTone[4];
// Short-range direct spill. Downlights illuminate the sill below them.
// Low spotlights can also rake up the face of a stone sign.
vec3 localLight(vec3 p,vec3 n,vec3 viewRay,vec3 albedo,float distanceToEye,float gloss){
 if(uLampTone[0].x<=0.||uReflection>.5||uLow>.5||distanceToEye>32.)return vec3(0.);
 vec3 color=vec3(0.),bounce=reflect(viewRay,n);
 for(int i=0;i<4;i++){
  if(uLampTone[i].x<=0.)break;
  vec3 v=uLampSite[i].xyz-p;
  float d2=dot(v,v),s=d2*uLampSite[i].w;
  if(s>=1.)continue;
  vec3 l=v*inversesqrt(max(.001,d2));
  float beam=mix(1.,smoothstep(-.14,.49,l.y),uLampTone[i].a);
  float gain=beam*(1.-s)*(1.-s)/(1.+s*5.23);
  float diffuse=max(.0,dot(l,n));
  float h=max(.0,dot(bounce,l));
  h*=h;h*=h;h*=h;
  float shine=h*h*(.12+.88*h*h)*gloss;
  color+=uLampTone[i].rgb*gain*(albedo*(.09+.91*diffuse)+shine);
 }
 return lampSpill(color)*(1.-smoothstep(16.,32.,distanceToEye));
}
// Receiver-plane filtering. Project the normal onto the tangent plane of
// the orthographic sun camera, then use the appropriate receiver depth at
// *each* texel. A fixed depth bias otherwise detaches a curb's entire shadow.
float shTap(sampler2D depths,vec2 q,float z,vec2 slope){
 vec2 uv=q/uTap-.5, f=fract(uv), r=(floor(uv)+.5)*uTap;
 vec4 depth=vec4(texture2D(depths,r).x,texture2D(depths,r+vec2(uTap,0.)).x,
                 texture2D(depths,r+vec2(0.,uTap)).x,texture2D(depths,r+vec2(uTap)).x);
 vec4 pass=step(vec4(z-dot(slope,f))+vec4(0.,slope.x,slope.y,slope.x+slope.y),depth);
 return mix(mix(pass.x,pass.y,f.x),mix(pass.z,pass.w,f.x),f.y);
}
// Separable quadratic PCF. The nine distinct depth texels have continuous
// weights at pixel boundaries. Offset each by its receiver-plane slope so a
// shallow paving stone does not shade itself near the tip of a long shadow.
vec3 shadowRow(sampler2D depths,vec2 uv,float z,float dx){
 vec2 offset=vec2(uTap,0.);
 vec3 light=vec3(texture2D(depths,uv-offset).x,texture2D(depths,uv).x,texture2D(depths,uv+offset).x);
 return step(z+vec3(-dx,0.,dx),light);
}
float filteredShadow(sampler2D depths,vec2 uv,float z,vec2 slope){
 vec2 p=uv/uTap,r=floor(p)+.5,f=p-r;
 vec2 a=.5*(.5-f)*(.5-f),c=.5*(.5+f)*(.5+f);
 vec2 b=1.-a-c;
 vec2 centre=r*uTap,off=vec2(0.,uTap);
 float depth=z-dot(slope,f);
 vec3 band=shadowRow(depths,centre-off,depth-slope.y,slope.x)*a.y
          +shadowRow(depths,centre,depth,slope.x)*b.y
          +shadowRow(depths,centre+off,depth+slope.y,slope.x)*c.y;
 return dot(band,vec3(a.x,b.x,c.x));
}
float mapVisibility(sampler2D depths,mat4 sunMatrix,mat3 basis,vec3 p,vec3 n){
 float spacing=uShadowPitch.x;
 // The sun moves every frame, its depth grid does not. Transform the
 // normal with the actual light camera that wrote the current map.
 vec3 receiver=basis*n;
 float ca=receiver.z;
 float incidence=max(.001,abs(ca));
 float offset=min(.031,spacing*(.067+.119*(1.-incidence)));
 vec3 v=(sunMatrix*vec4(p+n*offset,1.)).xyz*.5+.5;
 float border=max(abs(v.x-.5),abs(v.y-.5))*2.;
 if(border>.998||v.z>1.0||v.z<0.)return 1.;
 float dz=spacing*uShadowPitch.y;
 // The winter sun is only 4.2 degrees above the horizon. Clamping the
 // receiver slope at 12 degrees shadowed perfectly flat snow and let
 // light through occluders. Keep the full slope down to the lowest sun
 // in the weather cycle, then bound the singularity on edge-on faces.
 vec2 slope=receiver.xy*(sign(ca)*dz/max(incidence,.04));
 float depth=v.z-.006*uShadowPitch.y-dz*(.088+.198*(1.-incidence));
 float res=uLow>.5||uReflection>.5?shTap(depths,v.xy,depth,slope):filteredShadow(depths,v.xy,depth,slope);
 return mix(res,1.,smoothstep(.80,1.,border));
}
float directShadow(vec3 p,vec3 n){
 if(uShadowOn<.5||uIndoor>.5)return 1.;
 float light=mapVisibility(uSunMap,uSunMatrix,uShadowBasis,p,n);
 if(uShadowHistory<=0.)return light;
 float last=mapVisibility(uPriorSunMap,uPriorSunMatrix,uPriorShadowBasis,p,n);
 return mix(light,last,uShadowHistory);
}
// Pose and contact shading use a cheaper four-tap lookup.
float characterShade(vec3 p,float bias){
 vec3 v=(uSunMatrix*vec4(p,1.)).xyz*.5+.5;
 float lit=shTap(uSunMap,v.xy,v.z-bias*uShadowPitch.y,vec2(0.));
 if(uShadowHistory<=0.)return lit;
 vec3 prev=(uPriorSunMatrix*vec4(p,1.)).xyz*.5+.5;
 return mix(lit,shTap(uPriorSunMap,prev.xy,prev.z-bias*uShadowPitch.y,vec2(0.)),uShadowHistory);
}
uniform vec4 uFlow;
uniform vec4 uCloudDeck;
uniform sampler2D uCloud;
uniform float uPaneMip;
vec2 skyUV(vec3 ray);
// Project the same sky that the player sees onto a high cloud deck.
// Its low-frequency optical depth gives a broad penumbra that crosses
// the lawns and buildings continuously. Keep the projection world-fixed
// so turning around or using the mirrored camera cannot move a shadow.
float cloudSun(vec3 p){
 if(uSun.y<=.1)return 1.064;
 vec3 ray=normalize(uSun*max(72.,458.-p.y)+vec3(p.x,0.,p.z)*uSun.y);
 vec2 uv=.5+.5*skyUV(ray);
 float cover=textureLod(uCloud,uv,4.25).g;
 return 1.064-.367*smoothstep(.084,.84,cover)*smoothstep(.1,.36,uSun.y);
}
// Swatches are stored as display colours. Sum direct light, ground return
// and open-sky illumination in an approximate linear-light space. The soft
// shoulder below preserves texture in pale south-facing stone and winter snow.
vec3 illuminate(vec3 c,vec3 n,vec3 p,float sh,float ao){
 float up=clamp(n.y*.5+.5,.0,1.);
 if(uIndoor>.5){
  float k=.69+.265*up+.135*max(0.,dot(normalize(vec3(-.23,.6,.5)),n));
  return c*vec3(1.06,1.016,.965)*k;
 }
 float face=dot(uSun.xz,n.xz);
 float sun=max(0.,face+uSun.y*n.y);
 vec3 amb=uSkyFill*vec3(1.,n.y,n.y*n.y);
 amb+=uSunFill[1]*max(.0,-face)+uSunFill[2]*max(.0,face);
 float exposure=sun*sh*mix(.58,1.,ao);
 // Direct light and open shade are independent. The sky occupies less
 // of the hemisphere beneath a canopy, where bounced daylight is warmer
 // at ground level. Snow, overcast weather and artificial light retain
 // their original fill. Use a continuous function through sunrise.
 float dry=(1.-uWeather.y)*(1.-uNight)*(1.-uGrowth.w);
 float rake=1.-smoothstep(.16,.73,uSun.y);
 float diffuseShade=1.-smoothstep(.0,.51,exposure);
 float shelter=clamp((1.-ao)*2.21,.0,1.);
 amb*=1.-dry*(.057+.073*rake+diffuseShade*(.109+.13*shelter));
 amb+=uGround*dry*(.026+.055*rake)*(1.-up)*ao;
 exposure*=1.+dry*(.096+.24*rake);
 if(uFineLight>.5){
  float clear=(1.-uWeather.y)*(1.-uNight);
  if(exposure>.002&&clear>.02)exposure*=mix(1.,cloudSun(p),clear);
  // In the penumbra the sky is the principal light. Keep the return
  // from the ground warmer under a soffit than on horizontal paving.
  float cool=clear*up*(1.-min(exposure*2.,1.));
  amb*=vec3(1.)+vec3(-.034,.004,.028)*cool;
 }
 return c*sqrt(max(vec3(0.),amb*amb*(ao*ao)+uSunFill[0]*exposure));
}
vec3 rollWhite(vec3 c){
 vec3 high=max(c-.797,vec3(0.));
 return c-high*high/(.283+high);
}
vec3 surfaceTone(vec3 col){
 // Keep blacks legible under the canopy, with cool open shadows. Neutral
 // concrete stays grey; the warm shift is concentrated in sunlit values.
 vec3 c=clamp(col,0.,1.);
 // Preserve dark bark, bronze and the recesses of a night facade.
 float l=dot(c,vec3(.239,.667,.094));
 float toe=1.-smoothstep(.036,.32,l);
 col+=.261*(c-.48)*c*(1.-c)*(1.-.84*uNight)*(1.-.76*toe);
 col+=vec3(.014,.016,.021)*toe*(.46+.54*uNight)+vec3(.005,.012,.011)*toe*uNight;
 col=mix(col,vec3(l),.053*(1.-.61*uNight));
 col+=vec3(.008,.009,.011)*(1.-l)*(1.-uNight);
 return rollWhite(col);
}
// Use the same horizon in the sky, on distant geometry and in the lake.
// Low banks of mist drift slowly across the view, even at a fixed hour.
vec3 fogLight(vec3 ray){
 vec2 uv=ray.xz/(1.+max(.0,ray.y));
 vec2 wind=uv*9.6+vec2(.009,.004)*uTime;
 float bank=no(wind)*.68+no(wind*2.31)*.32-.5;
 float height=smoothstep(-.025,.37,ray.y+bank*.09);
 return mix(uHaze,uZenith,height)+bank*vec3(.113,.105,.092);
}
vec3 air(vec3 col,vec3 p,float r){
 if(uIndoor>.5)return col;
 col=surfaceTone(col);
 // All haze terms vanish within six metres, including the rain veil.
 // Use the material's existing distance for close portraits and props.
 if(r<=6.)return col;
 vec3 v=p-cameraPosition;
 float ds=clamp(dot(v,uSun)/max(r,.001),0.,1.);
 float elevation=abs(v.y)/max(1.,r);
 // The water material already applies air between the player and the
 // ripple. On the mirrored view only integrate from that intersection
 // to the far bank. The clip plane sits 4 cm below the water.
 if(uReflection>.5)r*=clamp((p.y-uClip-.04)/max(.001,v.y),.0,1.);
 if(uFogDensity>0.)return mix(fogLight(normalize(v)),col,fogTransmission(r));
 float sun=ds*ds;sun=sun*sun*ds;
 float sunset=uEvening*(1.-uNight*.52);
 float haze=1.-exp(-max(0.,r-6.)*(.00109+.00059*smoothstep(105.,635.,r)+.00079*uNight+.00016*uEvening+.00065*sun));
 // Preserve contrast across sunlit courts while the distant residential
 // ridges still recede in haze. The effect falls away in rain and dusk.
 float clearDay=(1.-uWeather.y)*(1.-uNight)*(1.-.73*uEvening);
 haze*=1.-clearDay*(.168+.127*smoothstep(15.,97.,cameraPosition.y))*(1.-smoothstep(315.,971.,r));
 haze+=uWeather.y*(1.-haze)*smoothstep(6.,350.,r)*.53;
 vec3 clouds=mix(uHaze,uHorizon,.20+.47*sun);
 clouds+=vec3(.061,.007,-.048)*sunset*sun;
 // At eye level the first row of trees and the distant bank see very
 // different paths through the air. Backscatter cools the shaded side
 // of the avenue, while forward scatter follows the actual sun.
 float level=1.-smoothstep(.02,.267,elevation);
 // Ground mist thins above the treetops. Use the same optical path
 // through the lake reflection as through the air above the far bank.
 if(uMorningMist>0.){
  float veil=uMorningMist*level*smoothstep(19.,197.,r);
  haze+=.64*veil*(1.-haze);
  clouds=mix(clouds,uHorizon,.39*veil);
 }
 float layer=level*smoothstep(47.,237.,r)*(1.-smoothstep(352.,724.,r));
 float dry=(1.-uWeather.y)*(1.-uBlueHour);
 float glint=sunset*sun*dry;
 haze+=(1.-haze)*layer*(.067*clearDay+.044*dry*sunset+.053*glint+.101*uNight*dry);
 clouds+=vec3(.079,.036,-.013)*glint+vec3(-.118,-.027,.046)*(1.-ds)*clearDay;
 // The low sun lights a long column of air in a street. Weight it by
 // view direction, never by a screen coordinate or the time of a turn.
 float lowPath=(1.-smoothstep(.19,.58,uSun.y))*dry*(1.-uNight)*sun;
 haze+=(1.-haze)*.133*lowPath*smoothstep(7.,108.,r);
 clouds=mix(clouds,uDirect+vec3(.124,.1,.064),.51*lowPath);
 // A denser layer near eye level separates successive tree lines.
 // Roofs seen above it and the near bank keep their local contrast.
 if(uFineLight>.5){
  // The near trees already receive shafts in the optics pass. Keep
  // the brightest dust behind them, over the ridge beyond the lake.
  float depth=smoothstep(109.,319.,r);
  float dust=level*sunset*dry*sun;
  // The near sun path is resolved from the shadow map. Keep its
  // radiance out of the first row of tree trunks and campus facades.
  haze*=1.-.17*(1.-level)*(1.-uWeather.y)-.313*glint*(1.-depth);
  haze+=(1.-haze)*depth*(.208*dust+.05*level*dry*(1.-uNight));
  clouds+=vec3(.23,.119,.029)*dust*(.44+.56*depth);
 }
 if(snowDusk()){
  clouds=mix(clouds,mix(uHaze,uHorizon,.063+.54*sun),uBlueHour);
  // Cool the distance slightly; shallow mist catches the last rose light
  // along the road while the top edges of the buildings remain distinct.
  float low=1.-smoothstep(.015,.148,elevation);
  // The low, rose-coloured veil hangs over the water. Let it fall off
  // behind the far shore before it saturates the distant silhouettes.
  float veil=low*smoothstep(24.,178.,r)*(1.-.67*smoothstep(221.,536.,r));
  clouds+=vec3(.111,.053,.019)*veil*uBlueHour;
  haze*=mix(1.,.845+.13*smoothstep(90.,315.,r)+.30*veil,uBlueHour);
 }
 // The late sun is much brighter than the air in front of a solid
 // building. The farthest towers were inheriting the full sun halo.
 // Separate their silhouette from the sky beyond the university.
 if(r>287.){
  float ridge=smoothstep(287.,986.,r)*(1.-.91*uNight)*(1.-.79*uWeather.y);
  vec3 veil=mix(uHaze,uHorizon,.037+.338*sun)*(.872-.072*sunset);
  veil+=vec3(.154,.049,.013)*glint;
  clouds=mix(clouds,veil,ridge);
 }
 return mix(col,clouds,clamp(haze,0.,.997));
}
vec3 air(vec3 col,vec3 p){return air(col,p,length(p-cameraPosition));}
vec3 skyLight(vec3 ray){
 if(uFogDensity>0.)return fogLight(ray);
 float u=clamp(ray.y,.0,1.);
 float alignment=dot(uSun,ray);
 float ds=clamp(alignment,0.,1.);
 // Rayleigh and forward scattering are evaluated in the same view
 // direction for the sky, window reflections and the water fallback.
 // A deeper upper sky over the warm, narrow band seen from the east
 // lawns at sunset. Apply the same gradient to water and glass.
 float afterglow=uWeather.w*(1.-uBlueHour)*uEvening*(1.-smoothstep(-.83,-.29,uSun.x));
 float falloff=exp(-u*(3.33+afterglow*1.71+.73*uEvening*(1.-uWeather.w)));
 vec3 c=mix(uZenith,uHorizon,falloff);
 // Deeper blue at right angles to the sun. Keep the horizon, cloudy
 // weather and low sun neutral, including in glass and lake reflections.
 float crossLight=(1.-alignment*alignment)*(1.-uWeather.y)*(1.-.77*uEvening)*(1.-uNight);
 c*=1.-vec3(.136,.074,.019)*crossLight*smoothstep(.018,.51,u);
 if(uBlueHour<.9999){
  float d2=ds*ds,d6=d2*d2*d2;
  float glow=d6*.111+pow(ds,34.)*.248+pow(ds,105.)*.334;
  c+=uDirect*glow*(1.-uNight*.81)*(1.-.24*afterglow);
  float band=exp(-abs(ray.y-.068)*6.32);
  c+=vec3(.213,.049,-.073)*uEvening*band*(.159+.841*d2);
  c+=vec3(.23,-.047,-.108)*afterglow*ds*ds*exp(-abs(u-.126)*9.);
  c+=vec3(.037,.064,.053)*(1.-uNight)*u*(1.-u);
 }
 if(snowDusk()){
  // Cold upper air above a belt of rose-coloured backscatter. The
  // brightest horizon stays to the south-west, including in reflections.
  float west=ds*ds;
  vec3 low=mix(vec3(.625,.641,.858),uHorizon,.23+.77*west);
  vec3 blue=mix(uZenith,vec3(.253,.473,.827),exp(-2.12*u));
  blue=mix(blue,low,exp(-3.39*u*u-2.72*u));
  blue+=vec3(.218,.048,-.161)*exp(-abs(u-.101)*7.6)*(.31+.69*west);
  blue+=vec3(.347,.324,.163)*pow(ds,21.)+vec3(.26,.202,.173)*pow(ds,126.);
  c=mix(c,blue,uBlueHour);
 }
 return c;
}
vec2 skyUV(vec3 ray){
 // Use the same projected direction for cloud shadows, mirrors and glass.
 float y=max(.0,ray.y);
 vec2 uv=(ray.xz+uCloudDeck.xy*y)/(1.+y*(1.+uCloudDeck.z));
 return mat2(uFlow.x,uFlow.y,-uFlow.y,uFlow.x)*uv*(1.-.167*uBlueHour);
}
vec3 cloudColor(vec3 layer,float ds,float y){
 float gain=1./max(.059,layer.g);
 float bright=clamp(mix(layer.r,layer.b,uFlow.z)*gain,.0,1.);
 float soft=sqrt(bright);
 vec3 white=mix(vec3(.356,.463,.606),vec3(1.128,1.114,1.078),soft);
 vec3 warm=mix(vec3(.341,.331,.462),vec3(1.267,.94,.689),soft);
 vec3 dusk=mix(white,warm,uEvening);
 vec3 dim=mix(vec3(.049,.072,.136),vec3(.213,.272,.371),.64*bright+.35*ds);
 vec3 puff=mix(dusk,dim,uNight);
 puff+=uDirect*pow(ds,9.)*(.093+.225*(1.-layer.g))*(1.-uNight);
 puff=mix(uHorizon,puff,.56+.44*smoothstep(.116,.503,y));
 if(snowDusk()){
  vec3 shade=mix(vec3(.315,.354,.597),vec3(.195,.298,.56),smoothstep(.13,.59,y));
  vec3 lit=mix(vec3(1.04,.603,.672),vec3(1.31,.693,.403),ds*ds);
  puff=mix(puff,mix(shade,lit,soft*(.573+.493*ds)),uBlueHour);
 }
 return puff;
}
float cloudAlpha(float coverage,float y){
 float alpha=smoothstep(.056,.924,coverage)*(.49+.51*coverage);
 // A clear summer morning has thin banks, especially above the main
 // court. The same density reaches the sky, windows and the lake.
 float low=1.-smoothstep(.35,.77,uSun.y);
 float clearing=uGrowth.y*(1.-uNight)*(1.-uWeather.y);
 float veil=1.-clearing*(.176+.597*low*(1.-smoothstep(.29,.89,uEvening)));
 return alpha*mix(uFlow.w,1.,.43*coverage)*veil*mix(smoothstep(.098,.273,y),.91*smoothstep(.022,.144,y),uBlueHour);
}
// In blue hour the cloud deck reaches much lower. Start at zero opacity
// on both presets so the horizon cannot cut a hard line across a pane.
bool reflectedClouds(float y){return uFogDensity==0.&&y>(snowDusk()?.022:.098);}
vec3 skyReturn(vec3 ray,bool pane){
 float ds=max(.0,dot(uSun,ray));
 vec3 c=skyLight(ray);
 if(reflectedClouds(ray.y)&&uLow<.5&&uReflection<.5){
  // Neighbouring fragments at a muntin can shade stone or a different
  // pane. Their rays cannot supply the derivatives of this reflection.
  // Use the sphere projection's local scale for glass. Moving water
  // still needs the wider footprint of the waves themselves.
  vec2 uv=.5+.5*skyUV(ray);
  vec3 depth=pane?textureLod(uCloud,uv,max(.0,uPaneMip-log2(1.+ray.y*(1.+uCloudDeck.z)))).rgb
                 :texture2D(uCloud,uv,1.88).rgb;
  c=mix(c,cloudColor(depth,ds,ray.y),cloudAlpha(depth.g,ray.y)*.89);
 }
 return c;
}
vec3 skyReturn(vec3 ray){return skyReturn(ray,false);}
// Both the terrain plan and the slightly raised direction arrows use the
// same worn thermoplastic finish. Breaks are stable in world space.
vec3 wornMark(vec3 paint,vec2 g,vec3 fleck,float distanceToEye){
 float near=1.-smoothstep(14.,56.,distanceToEye);
 vec3 wear=texture2D(uGrain,g*vec2(.0037,.0051)).rgb-.5;
 float abrasion=wear.g+.58*wear.b+.61*fleck.g;
 float gap=smoothstep(.444,.786,abrasion)*near;
 float film=.952+.13*wear.r+.181*fleck.b;
 return mix(paint*film,vec3(.408,.421,.436)*(1.+.33*fleck.r),gap*.88);
}
float slim(vec2 uv,vec2 border){vec2 m=smoothstep(border*.42,border+fwidth(uv)*.55,min(fract(uv),1.-fract(uv)));return min(m.x,m.y);}
vec3 leafPalette(vec3 c,float n){
 vec3 spring=mix(c*vec3(1.04,.971,1.036),vec3(.56,.623,.33),n*.235);
 vec3 autumn=mix(c,vec3(.718,.427,.166)*(.72+.51*n),.55*n+.17);
 vec3 bare=mix(c,vec3(.409,.424,.331),.42);
 vec3 winter=mix(bare,mix(c,vec3(.56,.62,.58),.55),snowLoad());
 c+=uGrowth.x*(spring-c)+uGrowth.z*(autumn-c)+uGrowth.w*(winter-c);
 return mix(c,vec3(dot(c,vec3(.213,.715,.072))),.091);
}
`;
// Disk projection of the cloud layer with separate inscattering terms for
// the overhead and low sun. The horizon and zenith both remain continuous.
const skyMat=makeShader(`varying vec3 v;void main(){v=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_Position=p.xyww;}`,
sharedGL+`
varying vec3 v;
uniform float uSkyTime;

// Wisps higher than the mapped cumulus, projected onto a sloping sheet.
// Perspective gathers fine fibres at the horizon without angular seams.
vec3 winterClouds(vec3 sky,vec3 ray,float sun,float y,float lower){
 vec2 p=mat2(.694,.72,-.72,.694)*ray.xz*(2.979/(.239+y));
 p=p*vec2(.78,1.38)+vec2(22.48,39.693)-vec2(.006,.0025)*uSkyTime;
 vec2 bend=texture2D(uGrain,(p*.458+61.78)*.001953125).gb-.5;
 p+=bend*1.26;
 if(uLow<.5&&uReflection<.5){
  vec2 eddy=texture2D(uGrain,(p*5.13+31.82)*.001953125).gb-.5;
  p+=(eddy+.37*(texture2D(uGrain,p*.034).bg-.5))*.245;
 }
 mat2 winds=mat2(1.691,1.281,-1.281,1.691);
 float density=.465*no(p);
 p=winds*p+42.211;
 density+=.29*no(p);
 p=winds*p+8.705;
 density+=.174*no(p);
 if(uLow<.5&&uReflection<.5)density+=.085*(no(winds*p)-.5);
 float altitude=smoothstep(.021,.111,y)*(1.-smoothstep(.298,.692,y));
 float bank=smoothstep(.365,.68,density)*altitude*(1.-.939*lower);
 vec3 dusk=mix(vec3(.417,.413,.611),vec3(.627,.321,.517),sun*sun);
 vec3 fringe=mix(vec3(.894,.566,.683),vec3(1.276,.591,.383),sun*sun);
 float red=(1.-smoothstep(.477,.708,density))*(.79+.281*sun);
 vec3 cloud=mix(dusk,fringe,red);
 return mix(sky,cloud,bank*(.57+.23*sun));
}
// The atlas already contains the high and grazing sun solutions. Modulate
// them with the thickness towards today's light, at the scales of a small
// curl and of the bank behind it. Work in the wind-rotated sky projection
// so the bright lip stays attached as the camera or its reflection moves.
vec3 billowLight(vec3 puff,vec2 uv,float density,float cut,float ds){
 float light=(1.-uWeather.y)*(1.-uNight+.24*uBlueHour);
 if(light<.001)return puff;
 vec2 toSun=.5+.5*skyUV(uSun)-uv;
 vec2 stepSun=toSun*inversesqrt(.00056+dot(toSun,toSun));
 float nearCloud=textureLod(uCloud,uv+stepSun*.0091,2.2).g;
 float bank=textureLod(uCloud,uv+stepSun*.036,4.1).g;
 float shade=smoothstep(.074,.93,.667*nearCloud+.333*bank);
 float rim=4.*cut*(1.-cut);
 float exposed=smoothstep(.035,.635,density-nearCloud);
 vec3 pearl=mix(vec3(.46,.52,.61),vec3(.99,.57,.264),uEvening);
 vec3 lining=mix(pearl,vec3(1.,.593,.508),uBlueHour);
 float forward=ds*ds;
 float glint=rim*(1.-.84*shade)*forward;
 glint+=exposed*(.128+.432*forward+.237*uBlueHour)*(1.-.42*bank);
 puff*=1.-vec3(.231,.206,.154)*cut*(.49+.923*shade)*light;
 return puff+lining*(glint*light);
}
// Lunar markings use the tangent frame of the moving light. The noise
// already has mipmaps. Keep only the frequencies resolved by a pixel.
vec3 lunarSurface(vec3 ray,float width,vec3 sky){
 vec3 east=normalize(cross(uSun,vec3(0.,1.,0.)));
 vec3 up=cross(east,uSun);
 vec2 face=vec2(dot(ray,east),dot(ray,up))/.0132;
 vec3 n=vec3(face,sqrt(max(0.,1.-dot(face,face))));
 float phase=dot(n,vec3(-.732,.194,.653));
 float terminator=.043+width*.46;
 float direct=smoothstep(-terminator,terminator,phase);
 vec2 uv=face+vec2(.23,-.16)*n.z;
 float lod=log2(max(.001,width));
 float seas=textureLod(uGrain,(uv*2.47+17.11)*.001953125,max(.0,lod+1.30)).r;
 vec2 hills=textureLod(uGrain,(uv*8.59+9.13)*.001953125,max(.0,lod+3.10)).gb;
 float rock=smoothstep(.319,.646,.674*seas+.326*hills.x);
 float albedo=.846+.121*rock+.096*(hills.y-.5)+.035*n.z;
 vec3 sunlit=vec3(1.,.979,.917)*albedo*(.898+.102*sqrt(max(.0,phase)));
 return mix(sky+vec3(.026,.033,.05)*albedo,sunlit,direct);
}
// A fixed star catalogue in a stereographic projection. Broaden
// subpixel stars as the lens widens while conserving their light.
vec3 starField(vec3 ray,float pixel){
 vec2 st=ray.xz*(112./(1.+ray.y));
 float star=hash12(floor(st));
 if(star<.967)return vec3(0.);
 float intensity=(star-.967)/.033;
 vec2 offset=.33*(fract(star*vec2(331.7,797.31))-.5);
 vec2 q=fract(st)-.5-offset;
 float r2=dot(q,q);
 float footprint=pixel*112./(1.+ray.y);
 float core=.0031+.0045*intensity*intensity;
 // Cap magnification in photo mode. A star stays a point source.
 float variance=min(core+.139*footprint*footprint,.72*footprint*footprint);
 float psf=exp(-.5*r2/variance)*min(1.,core/variance)*(1.-smoothstep(.062,.11,r2));
 float radiance=.257+.475*intensity*intensity+.032*sin(1436.*star+uSkyTime*.82);
 return mix(vec3(.682,.823,1.),vec3(1.,.924,.78),fract(97.*star))*(radiance*psf);
}
void main(){
 vec3 ray=normalize(v);
 vec3 c=skyLight(ray);
 if(uFogDensity>0.){
  gl_FragColor=vec4(c+(hash12(gl_FragCoord.xy)-.5)*.003,1.);
  return;
 }
 float y=max(ray.y,0.);
 float ds=clamp(dot(uSun,ray),0.,1.);
 vec2 uv=skyUV(ray);
 vec2 wind=uv*132.+vec2(.034,.008)*uSkyTime;
 vec2 shear=texture2D(uGrain,wind*.001953125).gb-.5;
 // Break up the optical depth at billow edges. Keep the day and low-sun
 // radiance premultiplied when displacing the same sample in all channels.
 float billow=.0;
 if((snowDusk()||uFineLight>.5)&&uLow<.5&&uReflection<.5){
  vec3 wisps=texture2D(uGrain,wind*.000772).rgb-.5;
  vec3 curls=texture2D(uGrain,wind*.00531).rgb-.5;
  billow=.163*wisps.g+.093*shear.r+.051*curls.g;
  shear=1.91*shear+4.8*wisps.rb+.917*curls.bg;
 }
 vec2 cloudUV=.5+uv*.5+shear*.0017;
 vec3 layer=texture2D(uCloud,cloudUV).rgb;
 layer*=1.+4.*layer.g*(1.-layer.g)*billow;
 float cut=cloudAlpha(layer.g,y);
 if(cut>.002){
  vec3 puff=cloudColor(layer,ds,y);
  puff*=1.+.342*billow;
  if(uFineLight>.5)puff=billowLight(puff,cloudUV,layer.g,cut,ds);
  c=mix(c,puff,cut*(.974-.21*uNight));
 }
 if(snowDusk())c=mix(c,winterClouds(c,ray,ds,y,cut),uBlueHour);
 if(uBlueHour<.9999&&uReflection<.5&&(uLow<.5||uEvening>.35)){
  // Stretch the existing high veil into finer strands in colder air.
  // Keep some warp to break up the radial pattern near the horizon.
  float stream=uCloudDeck.w;
  vec2 jet=mat2(.935,.356,-.356,.935)*uv*(vec2(11.7,19.1)+vec2(-5.35,12.8)*stream)
          -uSkyTime*vec2(.003,.002);
  float cirrus;
  if(uLow>.5){
   // The low-cost pass reuses the much finer cumulus displacement.
   // Keep that warp below one cirrus cell to avoid sharp patches that
   // blink as the camera moves through a fraction of a pixel.
   jet+=shear*vec2(.19,.36);
   cirrus=.68*no(jet)+.32*no(jet*2.24+15.74);
  }else{
   vec2 bend=texture2D(uGrain,(jet*vec2(.28,.18)+41.3)*.001953125).gb-.5;
   jet+=bend*vec2(1.162,1.749)*(1.-.573*stream);
   cirrus=.52*no(jet)+.305*no(jet*2.24+15.74)+.175*no(jet*5.31-3.1);
  }
  vec3 haze=mix(uHorizon,vec3(1.),.62*(1.-uNight));
  float amber=uEvening*(1.-uNight)*(1.-uWeather.y);
  float belt=smoothstep(.038,.129,y)*(1.-smoothstep(.264,.69,y));
  float scatter=amber*belt*(.18+.82*ds*ds*ds);
  vec3 blush=mix(vec3(.635,.414,.519),vec3(1.17,.554,.281),ds*ds);
  float veil=(.142-.104*uNight)*smoothstep(.076,.411,y)+.413*scatter;
  veil+=stream*(.139+.134*amber)*smoothstep(.061,.257,y)*(1.-.71*uNight)*(1.-uWeather.y);
  if(uLow>.5)veil*=smoothstep(.35,.71,uEvening);
  c=mix(c,mix(haze,blush,amber),smoothstep(.423+.048*stream,.752,cirrus)*veil*(1.-cut)*(1.-uBlueHour));
 }
 if(uFineLight>.5){
  float belt=exp(-abs(y-.105)*6.5);
  float low=uEvening*(1.-uWeather.y)*(1.-uNight);
  c+=vec3(.22,.091,-.022)*belt*low*(.34+.66*ds*ds)*(1.-cut);
  c-=vec3(.044,.023,.011)*smoothstep(.11,.52,y)*(1.-cut)*(1.-uNight);
 }
 c=rollWhite(c);
 float radius=length(ray-uSun);
 float moon=1.-smoothstep(.006,.0085,radius);
 float halo=exp(-radius*(24.+15.*uNight))*(.49-.23*uNight);
 // In automatic time the same direction carries the last sunlight
 // and then the moon. Fade the disc in continuously across twilight.
 float lunar=smoothstep(.564,.943,uNight);
 if(uFineLight<.5&&(uSeason<2.5||uWeather.w>.5))lunar=0.;
 if(lunar>.0){
  float footprint=max(length(dFdx(ray)),length(dFdy(ray)));
  float edge=max(.00012,.68*footprint);
  float disk=1.-smoothstep(.0132-edge,.0132+edge,radius);
  float aureole=.176*exp(-radius*23.)+.067*exp(-radius*5.41);
  if(disk>.0)c=mix(c,lunarSurface(ray,footprint/.0132,c+vec3(.82,.88,1.)*aureole),lunar*disk*(1.-cut));
  halo=mix(halo,aureole*(1.-.95*disk),lunar);
  moon*=1.-lunar;
  if(uFineLight>.5&&y>.045&&radius>.018){
   float visible=lunar*smoothstep(.045,.38,y)*(1.-cut)*(1.-uBlueHour);
   c+=starField(ray,footprint)*visible*smoothstep(.018,.074,radius);
  }
 }
 c+=mix(vec3(1.,.942,.783),vec3(.85,.95,1.),uNight)*(halo+moon*(1.37-.59*uNight))*(1.-.93*cut);
 if(uWeather.w>.5&&uEvening>.04){
  // The amber disk and its broad forward-scattered aureole fade behind
  // the same clouds that shade the horizon.
  float low=smoothstep(.04,.89,uEvening)*(1.-smoothstep(.16,.69,uNight));
  float disk=1.-smoothstep(.015,.018,radius);
  c+=vec3(1.,.57,.23)*low*(disk+.26*exp(-radius*7.))*(1.-cut)*(1.-uBlueHour);
 }
 if(uFineLight<.5&&uNight>.05&&y>.03&&uBlueHour<.9999){
  vec2 s=ray.xz/(y+.43)*381.;
  float star=hash12(floor(s));
  float light=step(.9953,star)*(1.-smoothstep(.03,.39,length(fract(s)-.5)))*(.46+.14*sin(star*97.+uSkyTime*.86));
  c+=light*uNight*smoothstep(.05,.36,y)*(1.-cut)*(1.-uBlueHour);
 }
 if(uWeather.y>.001){
  vec2 flow=uv*8.4+vec2(.012,.005)*uSkyTime;
  float fog=.65*no(flow)+.35*no(flow*2.27+shear);
  vec3 deck=mix(uHorizon,uZenith,smoothstep(.0,.57,y+.125*(fog-.5)));
  deck*=.772+.331*fog+.139*layer.g;
  c=mix(c,deck,uWeather.y*(.94-.19*cut));
 }
 c+=(hash12(gl_FragCoord.xy)-.5)*.003;
 gl_FragColor=vec4(c,1.);
}`,{side:T.BackSide,depthWrite:false},'sky');
const sky=new T.Mesh(new T.SphereGeometry(2200,24,12),skyMat);sky.renderOrder=200;sky.frustumCulled=false;scene.add(sky);
// Slope is (bottom - top) / maximum. Here it is expressed in
// twentieths so a signed byte reproduces each original diameter.
const poleGL=`
attribute float taper;
float poleRadius(float y){
 return 1.-max(0.,.1*taper*y);
}
`;
const surfaceVS=`
#ifndef USE_INSTANCING
 uniform float uSeasonTurn;
#endif
#ifdef PLANT_BATCH
 uniform vec4 uGrowth;
 vec2 bloomAxis(float row){
  ${bloomAxisGL()}
 }
#endif
#ifdef PROFILE
 ${poleGL}
#endif
attribute vec4 finish;
#if __VERSION__ >= 300 && !defined(USE_INSTANCING)
 uniform highp sampler2D uFacePalette;
#endif
varying vec4 vC;
varying vec3 vN,vP;
varying vec2 vUV;
varying float vPane;
#if defined(PRIMITIVE) && !defined(PLANT_BATCH)
 uniform float uFineLight;
 varying vec4 vSection,vChamfer;
#endif
void main(){
 vec4 p=vec4(position,1.);
 vec3 norm=normal;
 vUV=uv;vPane=-1.;
 #ifdef PLANT_BATCH
 vPane=position.y;
 #endif
 #ifdef USE_INSTANCING
 mat3 m=mat3(instanceMatrix);
 #ifdef PLANT_BATCH
 if(uv.x>=16.&&uv.x<17.){
  float bulge=(uv.x-16.)*(1.-smoothstep(1.45,4.67,distance(instanceMatrix[3].xyz,cameraPosition)));
  p.xyz+=normal*bulge;
  vPane=p.y;vUV.x=6.+p.y;
 }else if(uv.y>14.){
  float row=floor(uv.y*.25+.5);
  vUV.y-=row*4.;
  // Leave the cut flowers in arrangements open. In the beds the petals
  // fold up around each throat in spring and curl in as they dry out.
  if(finish.a*255.>30.5&&uGrowth.y<1.){
   vec2 radius=position.xz-bloomAxis(row);
   float r=length(radius);
   float vigour=.812+.346*fract(dot(instanceMatrix[3].xz,vec2(.953,3.917))+.279*row);
   float pinch=vigour*dot(uGrowth.xzw,vec3(.373,.112,.476));
   float pitch=vigour*dot(uGrowth.xzw,vec3(.263,-.104,.102));
   p.xz-=pinch*radius;p.y+=pitch*r;
   // Inverse transpose of the radial contraction and the conical lift.
   norm.xz=(norm.xz-pitch*norm.y*radius/max(.001,r))/(1.-pinch);
   vPane=p.y;
  }
 }
 #endif
 #ifdef BOX_VIEW
 // One of each pair of opposite faces can face a perspective camera.
 // Rotate the positive face by a half-turn about a tangent when the
 // observer is on the other side. The winding and outward normal agree.
 // Box normals use one axis. Inverse scaling would multiply the
 // result by a positive scalar that the later normalize discards.
 norm=m*normal;
 if(dot(norm,cameraPosition-instanceMatrix[3].xyz)<0.){
  p.xyz*=2.*normal.zxy-1.;
  norm=-norm;
 }
 #else
 #ifdef PROFILE
 if(taper!=0.){
  p.xz*=poleRadius(p.y);
  if(normal.y==0.)norm=normalize(vec3(normal.x,.05*taper,normal.z));
 }
 #endif
 norm=m*(norm/max(vec3(.000001),vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
 #endif
 #if defined(PRIMITIVE) && !defined(PLANT_BATCH)
 // A metric cross section on each face of a box. Use the actual flipped
 // corner and work before translation for millimetre details across campus.
 vSection=vec4(0.);vChamfer=vec4(0.);
 if(uFineLight>.5&&all(equal(abs(position),vec3(.5)))){
  float code=floor(finish.a*255.+.5);
  if(code==2.)vPane=fract(dot(instanceMatrix[3].xyz,vec3(.926,3.327,2.105)));
  if(code<=3.||code==11.||code==18.||code==19.||code==34.||code==36.||code==39.||code>=47.&&code<=51.){
   vec3 u=abs(normal.x)>.5?m[2]:m[0],d=m*p.xyz;
   vec3 size=vec3(length(u),length(abs(normal.y)>.5?m[2]:m[1]),length(norm));
   float width=min(size.x,min(size.y,size.z));
   if(width>.009){
    u/=size.x;
    vec3 v=cross(norm/size.z,u);
    vSection=vec4(dot(u,d),dot(v,d),size.xy*.5);
    float radius=code==3.||code==36.?.0054:code==2.?.0075:.017;
    vChamfer=vec4(u,min(radius,width*.19));
   }
  }
 }
 // The face is known only after BOX_VIEW selects the camera-facing side.
 // Keep the same metric coordinates for the full boxes and their mirrors.
 float panel=finish.a*255.;
 if(panel>46.5&&panel<51.5){
  vec3 size=vec3(length(m[0]),length(m[1]),length(m[2]));
  if(panel<48.5&&abs(normal.z)>.5&&p.z>0.){
   float r=min(.402*size.y,.246*size.x);
   vUV=vec2((panel<47.5?p.x:-p.x)+.109,p.y)*size.xy/r;
   // Consistent enamel per bank even across a batch boundary.
   vPane=2.+.4*fract(dot(floor(instanceMatrix[3].xz*.083),vec2(.364,.197)));
  }else if(panel>48.5&&abs(normal.y)>.5&&p.y>0.){
   float r=panel<49.5?.392*min(size.x,size.z):panel<50.5?.157*size.x:.156*size.z;
   vUV=p.xz*size.xz/r;
   vPane=3.;
  }else if(abs(normal.y)<.5){
   vUV=vec2(abs(normal.z)>.5?p.x:p.z,p.y);
   vPane=4.;
  }
 }
 #endif
 // An affine position always has w=1, including the three-component
 // columns used for the fixed geometry. Do not propagate a padded w.
 p=vec4((instanceMatrix*p).xyz,1.);
 if(abs(finish.a*255.-5.)<.5||abs(finish.a*255.-44.)<.5){
  vec2 cell=floor(vec2(dot(instanceMatrix[3].xz,vec2(.31,.29)),instanceMatrix[3].y*.26));
  vec3 a=fract(vec3(cell.xyx)*vec3(.1031,.11369,.13787));a+=dot(a,a.yzx+19.19);vPane=fract((a.x+a.y)*a.z);
 }
 #endif
 vC=finish;
 #if __VERSION__ >= 300 && !defined(USE_INSTANCING)
  // Ordinary normalized RGBA attributes never exceed one. Static faces
  // can instead supply a single unnormalized 16-bit swatch number.
  if(finish.x>=2.){
   int id=int(finish.x)-2;
   vC=texelFetch(uFacePalette,ivec2(id&255,id>>8),0);
  }
 #endif
 #ifndef USE_INSTANCING
 // Winter caps retreat towards the stone, handrail or stem carrying
 // them. The last step across 04:00 must not shed a whole white layer.
 if(abs(vC.a*255.-58.)<.5){
  float dry=step(32768.,uv.y);
  vec2 travel=vec2(floor(uv.x/256.),mod(uv.x,256.))-128.;
  p.xz+=travel*(uSeasonTurn/128.);
  p.y-=(uv.y-32768.*dry)*(uSeasonTurn/8192.);
  vC.a=(10.-3.*dry)/255.;
  vUV=vec2(0.);
 }
 #endif
 vN=normalize(mat3(modelMatrix)*norm);
 vP=(modelMatrix*p).xyz;
 gl_Position=campusClip(vP);
 #ifndef USE_INSTANCING
 // Court lines follow the surface within 1.5 mm. A small bias in clip
 // space keeps far paint stable without lifting it into the sun map.
 if(abs(vC.a*255.-54.)<.5){
  vC.a=7./255.;
  gl_Position.z-=4.8e-7*gl_Position.w;
 }
 #endif
}`;
// Settling snow and airborne particles use the same roof outlines.
const shelterGL=`
uniform vec4 uPavilionRoof,uHallRoof,uHallAxis,uBochuanRoof,uLingxiRoof;
uniform vec4 uTrainingFrame,uGradPorch,uHaishanRoof,uCultureRoof;
uniform vec2 uPavilionAxis;
vec2 gradLocal(vec2 delta){
 float s=uGradPorch.w,c=sqrt(max(.0,1.-s*s));
 return mat2(c,s,-s,c)*delta;
}
vec2 lingxiLocal(vec2 v){
 float a=uLingxiRoof.w;
 return mat2(cos(a),sin(a),-sin(a),cos(a))*v;
}
float shelterEdge(vec3 p){
 if(p.y<uHaishanRoof.z&&abs(p.z+743.305)<7.2&&abs(p.x-87.)<16.)
  return max(abs(p.z+743.305)-6.395,max(uHaishanRoof.x-p.x,p.x-uHaishanRoof.y));
 if(p.y<uCultureRoof.z&&abs(p.z-uCultureRoof.w)<5.8&&abs(p.x-200.)<26.)
  return max(abs(p.z-uCultureRoof.w)-4.945,max(uCultureRoof.x-p.x,p.x-uCultureRoof.y));
 // The red piers are set inside a 2.06 m recess. Keep snow and rain
 // outside the glazing, including when the camera is under the canopy.
 vec3 recess=p-uGradPorch.xyz;
 if(recess.y<6.74&&dot(recess.xz,recess.xz)<45.){
  vec2 q=gradLocal(recess.xz);
  return max(abs(q.x)-5.705,abs(q.y-1.03)-1.03);
 }
 // Two heights at the north library entrance. The projecting canopy
 // follows the curved colonnade, the reading atrium has a higher roof.
 vec2 bc=p.xz-uBochuanRoof.xy;
 if(abs(bc.x)<14.&&bc.y> -1.4&&bc.y<42.7&&p.y<uBochuanRoof.w){
  float walk=p.y<uBochuanRoof.z?max(abs(bc.x)-13.76,max(-bc.y-.33-.00472*bc.x*bc.x,bc.y-20.77)):1.;
  float roof=max(abs(bc.x)-13.2,abs(bc.y-29.083)-13.2);
  return min(walk,roof);
 }
 vec2 lx=p.xz-uLingxiRoof.xy;
 if(p.y<uLingxiRoof.z&&dot(lx,lx)<169.){
  vec2 door=lingxiLocal(lx);
  return max(abs(door.x)-10.98,abs(door.y+1.367)-3.983);
 }
 // Lingxi west: daylight passes through the upper glass, precipitation
 // stops there. Only the narrower pitched canopy extends into the square.
 if(p.y<uLingxiRoof.z-2.846&&abs(lx.x+56.)<10.&&abs(lx.y+13.)<13.){
  vec2 west=lingxiLocal(lx);
  float high=max(abs(west.x)-10.075,abs(west.y+56.966)-5.645);
  float low=p.y<uLingxiRoof.z-18.028-.12356*abs(west.x)?
      max(abs(west.x)-4.354,abs(west.y+57.733)-5.999):1.;
  return min(high,low);
 }
 // The open training-hall passage and its western connector meet at
 // a stepped joint. Treat the shared span as a single continuous roof.
 vec2 t=p.xz-uTrainingFrame.xy;
 if(abs(t.x-118.)<67.&&abs(t.y-65.)<25.&&p.y<23.11){
  vec2 r=vec2(dot(t,uTrainingFrame.zw*vec2(1.,-1.)),dot(t,uTrainingFrame.wz));
  if(r.y>70.)return max(abs(r.x-138.184)-28.076,abs(r.y-84.8825)-3.2425);
  if(p.y<(r.x<70.39?21.44:21.51)){
   float north=max(44.88-r.y,min(r.x-70.48,45.47-r.y));
   float south=max(r.y-59.101,min(70.39-r.x,r.y-56.94));
   return max(abs(r.x-117.93)-63.25,max(north,south));
  }
 }
 vec3 q=p-uPavilionRoof.xyz;
 if(q.y<0.&&dot(q.xz,q.xz)<uPavilionRoof.w*uPavilionRoof.w){
  vec2 d=abs(vec2(dot(q.xz,uPavilionAxis*vec2(1.,-1.)),dot(q.xz,uPavilionAxis.yx)));
  return max(d.y,.8660254*d.x+.5*d.y)-.8660254*uPavilionRoof.w;
 }
 q=p-uHallRoof.xyz;
 // The wing passages are offset from the main hall, with much lower
 // ceilings. Keep the two courts under open sky right up to each lintel.
 if(q.y<0.&&abs(q.z)<15.&&abs(q.x)<58.){
  float depth=dot(q.xz,uHallAxis.yx);
  float x=dot(q.xz,uHallAxis.xy*vec2(1.,-1.));
  if(q.y< -2.25&&abs(x)>40.)
   return max(min(abs(x+50.9),abs(x-54.36))-2.34,abs(depth+4.465)-4.15);
  return max(abs(x)-uHallAxis.z,max(depth-uHallAxis.w,-depth-uHallRoof.w));
 }
 if(p.y<4.85&&abs(p.z-34.909)<5.6)
  return max(abs(p.x-65.03)-6.85,abs(p.z-34.909)-4.75);
 return 1.;
}`;
// Geometry checks can load these shaders without the play-session track map.
const snowPathGL=typeof trackGL==='string'?trackGL:'float trackMark(vec3 p,float d){return 0.;}';
const solidMat=makeShader(surfaceVS,sharedGL+shrubPaletteGL()+hydrangeaGL()+shelterGL+snowPathGL+turfPaletteGL()+`
uniform vec3 uGateBase;
uniform vec2 uGateAxis;
uniform float uGateLift;
varying vec4 vC;
varying vec3 vN,vP;
varying vec2 vUV;
varying float vPane;
#ifdef PLANT_BATCH
 uniform sampler2D uLeaves;
#endif
#if defined(PRIMITIVE) && !defined(PLANT_BATCH)
 varying vec4 vSection,vChamfer;
#endif
`+glazingGL+roomIlluminationGL()+`
#ifndef PRIMITIVE
// A shadow texel spans multiple folds in the stone. A hard depth test
// makes the carving shadow itself in steps. Soften each of the four
// depths over one texel while retaining cast shadows from the visor.
float reliefVisibility(sampler2D depths,mat4 sunMatrix,mat3 basis,vec3 p,vec3 n){
 vec3 v=(sunMatrix*vec4(p,1.)).xyz*.5+.5;
 float border=max(abs(v.x-.5),abs(v.y-.5))*2.;
 if(border>.998||v.z>1.||v.z<0.)return 1.;
 vec2 uv=v.xy/uTap-.5,f=fract(uv),r=(floor(uv)+.5)*uTap;
 vec4 depth=vec4(texture2D(depths,r).x,texture2D(depths,r+vec2(uTap,0.)).x,
                 texture2D(depths,r+vec2(0.,uTap)).x,texture2D(depths,r+vec2(uTap)).x);
 vec3 receiver=basis*n;
 vec2 slope=receiver.xy/max(.48,receiver.z);
 vec4 gap=(v.z-depth)/(uShadowPitch.x*uShadowPitch.y)
          +vec4(0.,slope.x,slope.y,slope.x+slope.y)-dot(slope,f);
 vec4 pass=1.-smoothstep(.08,1.42,gap);
 float sun=mix(mix(pass.x,pass.y,f.x),mix(pass.z,pass.w,f.x),f.y);
 return mix(sun,1.,smoothstep(.8,1.,border));
}
float carvedShadow(vec3 p,vec3 n){
 if(uShadowOn<.5||uIndoor>.5)return 1.;
 float lit=reliefVisibility(uSunMap,uSunMatrix,uShadowBasis,p,n);
 if(uShadowHistory<=0.)return lit;
 return mix(lit,reliefVisibility(uPriorSunMap,uPriorSunMatrix,uPriorShadowBasis,p,n),uShadowHistory);
}
#endif
void main(){
 if(uReflection>.5&&vP.y<uClip)discard;
 vec3 n=normalize(vN);
 #ifdef PLANT_BATCH
 // Needles use negative U. Keep the curved lighting of the whole spray
 // even when the observer looks through its underside.
 bool sprout=vUV.x<-.5;
 vec4 tuft;
 vec4 winterTip=vec4(.0);
 if(sprout){
  vec2 branch=vec2(vUV.x+2.,vUV.y);
  tuft=texture2D(uLeaves,(vec2(1.,2.)+branch)/3.);
  if(tuft.a<.214+.221*smoothstep(.409,.496,abs(branch.x-.5)))discard;
 }else if(vUV.y>=-2.){
   if(!gl_FrontFacing)n=-n;
 }
 #else
 if(!gl_FrontFacing)n=-n;
 #endif
 vec3 p=vP,delta=p-cameraPosition;float ds=length(delta);vec3 rd=delta/max(.0001,ds);
 float m=floor(vC.a*255.+.5);vec3 c=vC.rgb;
 #if defined(PRIMITIVE) && !defined(PLANT_BATCH)
 if(m>=47.&&m<=51.){
  // Fine wire would flicker long before the enclosure disappears.
  // Average it over the pixel footprint on the wall or roof itself.
  if(vPane>1.5&&vPane<3.5){
   vec2 q=vUV;
   if(m==50.)q.x=abs(q.x)-.226/.157;
   if(m==51.)q.y=abs(q.y)-.218/.156;
   float r=length(q),foot=max(.001,fwidth(r));
   float bed=1.-smoothstep(.912-foot,1.023+foot,r);
   vec3 rotor=vec3(.343,.394,.397);
   if(foot<.36&&r<1.21){
    float a=atan(q.y,q.x+.00002),spin=cos(5.*(a-.629*r*r-.215-.176*r));
    float blade=smoothstep(-.26-3.*foot,.08+3.*foot,spin);
    float metal=clamp((.056+foot*.5-abs(r-.969))/foot,0.,min(1.,.112/foot));
    float hub=1.-smoothstep(.181-foot,.198+foot,r);
    float grill=abs(fract((r-.313)*8.403+.5)-.5)*.119;
    float thread=clamp((.011+foot*.5-grill)/foot,0.,min(1.,.022/foot));
    float radial=abs(sin(5.*(a-.132)))*r*.2;
    float rib=clamp((.012+foot*.5-radial)/foot,0.,min(1.,.024/foot));
    vec3 vanes=mix(vec3(.221,.264,.281),vec3(.398,.455,.476),blade);
    vanes=mix(vanes,vec3(.784,.812,.789),max(thread,rib));
    vanes=mix(vanes,vec3(.622,.681,.693),hub);
    rotor=mix(mix(vanes,vec3(.677,.731,.726),metal),rotor,smoothstep(.074,.36,foot));
   }
   c=mix(c,rotor,bed);
   if(vPane<2.5){
    // Painted service hatch, two-colour badge and intake slots.
    vec2 px=max(vec2(.002),fwidth(q));
    float seam=clamp((.015+px.x*.5-abs(q.x-1.212))/px.x,0.,min(1.,.03/px.x));
    float mark=max(abs(q.x-1.682)-.301,abs(q.y-.678)-.107);
    float stamp=1.-smoothstep(-.015,.015+.47*foot,mark);
    vec3 enamel=vPane<2.18?vec3(.216,.391,.482):vPane<2.31?vec3(.173,.448,.432):vec3(.582,.291,.234);
    vec3 badge=mix(vec3(.849,.693,.421),enamel,smoothstep(.616-.5*px.y,.616+.5*px.y,q.y));
    if(foot<.08&&stamp>0.){
     vec2 d=q-vec2(1.493,.708);
     float cap=1.-smoothstep(.043-.5*foot,.045+.5*foot,length(d));
     float dash=max(abs(d.x-.24)-.122,abs(d.y)-.008);
     float rule=1.-smoothstep(-.5*foot,.5*foot,dash);
     badge=mix(badge,vec3(.871,.903,.882),.95*max(cap,rule));
    }
    c=mix(c,badge,stamp);
    float slot=abs(fract((q.y+.614)*6.7+.5)-.5)/6.7;
    float cut=clamp((.026+.5*px.y-slot)/px.y,0.,min(1.,.052/px.y));
    float hatch=max(abs(q.x-1.682)-.283,abs(q.y+.31)-.349);
    float opening=1.-smoothstep(-.031,.024+.41*foot,hatch);
    c*=1.-.36*seam-opening*(.09+.487*cut);
    if(foot<.08){
     float lip=clamp((.016+.5*px.y-abs(slot-.046))/px.y,0.,min(1.,.032/px.y));
     c*=1.+opening*.164*lip;
     vec2 pin=vec2(q.x-1.332,abs(q.y)-.963);
     float head=1.-smoothstep(.023-.5*foot,.027+.5*foot,length(pin));
     c*=1.-head*(.387+.182*smoothstep(-.024,.024,pin.y));
    }
   }
  }else if(vPane>3.5){
   float foot=max(.001,fwidth(vUV.y));
   float slot=abs(fract(vUV.y*13.+.5)-.5)/13.;
   float gap=clamp((.017+foot*.5-slot)/foot,0.,min(1.,.034/foot));
   float bevel=clamp((.007+foot*.5-abs(slot-.024))/foot,0.,min(1.,.014/foot));
   float edge=max(abs(vUV.x*1.186),abs(vUV.y));
   float border=1.-smoothstep(.321,.345+.5*foot,edge);
   float fold=1.-smoothstep(.008,.016+.5*foot,abs(edge-.368));
   c*=1.+border*(.21*bevel-.442*gap-.089)-.17*fold;
  }
  m=3.;
 }
 #endif
 // Glazed spandrels use the same weather and shadow path as windows.
 // glassTone reads the unmodified finish to suppress a room behind them.
 if(m==40.||m==42.||m==43.||m==44.||m==46.)m=5.;
 float st=hash12(floor(vec2(p.x*.28+p.z*.27+.52,p.y*.249+.18)));
 vec2 uv=(abs(n.y)>.55)?p.xz:vec2(abs(n.x)>.62?p.z:p.x,p.y);
 #ifndef PRIMITIVE
 // A slanted continuous vein across the chipped shoulder of a stone.
 if(m==10.&&vUV.x>235.5&&vUV.x<237.5&&vUV.y<9.5)
  uv=vec2(.872*p.x+.491*p.z,.698*p.z+.873*p.y-.472*p.x);
 #endif
 bool fabric=m==56.||m==57.;
 vec4 flecks=texture2D(uGrain,uv*(fabric?vec2(1.71,.94):vec2(.116)))-.5;
 #ifndef PRIMITIVE
 // The first projection compresses to a line on the steep, wetted
 // side of the larger stones. Blend in the orthogonal cut at grazing
 // angles. Both projections use the same grain and mip chain.
 if(m==10.&&vUV.x>235.5&&vUV.x<237.5&&vUV.y<9.5&&ds<17.&&uLow<.5){
  float incidence=abs(dot(n,vec3(-.354,-.694,.627)));
  vec2 cut=vec2(dot(p,vec3(-.24,.87,.418)),dot(p,vec3(.476,.29,-.793)));
  float edge=(1.-smoothstep(.04,.671,incidence))*(1.-smoothstep(6.,17.,ds));
  flecks=mix(flecks,texture2D(uGrain,cut*.131)-.5,edge*.811);
 }
 #endif
 vec3 granules=flecks.rgb;
 float grit=granules.r;
 float tint=no(uv*.92+2.45)+.33*no(uv*4.6)-.665;
 float ao=1.,glass=0.,glint=0.,emission=0.,rebound=0.;
 // The street atlas, snow cover and the patina at a wall's foot use
 // the same ground height. Sample it once, only on paths that need it.
 float above=-10000.;
 vec3 sheen=vec3(0.);
 #ifndef PLANT_BATCH
 #ifndef PRIMITIVE
 if(m==41.){
  // A thin warm strip in a pale metal channel. Integrate the filament
  // across its footprint so the reflected roofline survives mip scale.
  float pitch=max(.01,fwidth(vUV.y)),r=abs(vUV.y-.5);
  float strip=clamp((.5*(.34+pitch)-r)/pitch,0.,min(1.,.34/pitch));
  float halo=(1.-smoothstep(.06,.52,r))*.32;
  vec3 rail=illuminate(vec3(.764,.767,.752),n,p,directShadow(p,n),.931);
  float level=smoothstep(.097,.527,uNight)*(.69+.31*smoothstep(.004,.512,uNight));
  vec3 hot=c*vec3(1.35,1.24,1.13)*(strip+halo);
  gl_FragColor=vec4(air(rail*(1.-.52*strip*level)+hot*level,p,ds),1.);
  return;
 }
 // Only polygon batches carry tunnel coordinates or facade grids.
 if(m==39.){
  // Coordinates may span one stone at a window or many courses across
  // an unbroken wall. Differentiate before wrapping to avoid mip seams.
  vec2 foot=max(fwidth(vUV),vec2(.0001)),gap=vec2(.015,.025);
  vec2 cell=fract(vUV),edge=min(cell,1.-cell);
  vec2 seam=clamp((.5*(gap+foot)-edge)/foot,vec2(0.),min(vec2(1.),gap/foot));
  seam=mix(seam,gap,smoothstep(vec2(.46),vec2(1.),foot));
  float bevel=clamp((.5*(.009+foot.y)-abs(.983-cell.y))/foot.y,0.,min(1.,.009/foot.y));
  c*=1.+.098*bevel-.507*(seam.x+seam.y-seam.x*seam.y);
  m=34.;
 }
 if(m==38.){
  float s=vUV.x-1.859947,depth=min(s,310.-s);
  float d=vUV.y,shade=smoothstep(-1.76,12.55,depth);
  float lamp=.5-.5*cos(s*.85127),pool=lamp*lamp;
  float bounce=1.,nearWall=0.;
  if(d<15.){
   float a=abs(d),aa=clamp(fwidth(d),.014,.26);
   float divider=abs(abs(a-6.535)-1.745);
   float solid=1.-smoothstep(.056,.086+aa,abs(a-11.554));
   float dash=1.-smoothstep(.052,.082+aa,divider);
   float run=abs(mod(s+1.4,10.)-5.);
   dash*=max(1.-smoothstep(1.83,2.06,run),1.-smoothstep(16.,18.,abs(depth)));
   float yellow=1.-smoothstep(.06,.092+aa,abs(a-1.36));
   float hatch=1.-smoothstep(.224,.266+aa,abs(mod(s-.76*d+1.14,2.94)-1.47));
   float tyre=abs(abs(mod(a-1.3,3.49)-1.745)-.832);
   float join=smoothstep(0.,17.,min(s+180.,460.-s));
   c=mix(vec3(.458,.461,.485),c,join);
   c*=.968+.236*grit+.092*tint-.128*(1.-smoothstep(.12,.51,tyre));
   float stroke=max(max(solid,dash),step(a,1.295)*hatch);
   c=mix(c,vec3(.896,.887,.823),stroke*min(1.,.58+join));
   c=mix(c,vec3(.938,.688,.248),yellow);
   nearWall=smoothstep(8.7,11.7,a)+1.-smoothstep(1.5,4.71,a);
   bounce=1.-.362*smoothstep(11.33,11.79,a);
   bounce-=.281*(1.-smoothstep(1.2,1.65,a))*smoothstep(-1.2,.15,depth);
  }else if(d<45.){
   float a=abs(d-30.);
   c*=.90+.144*grit+.091*tint;
   if(a>11.85&&a<12.19){
    float drain=abs(mod(s,9.14)-4.57);
    if(drain<.384)c*=.29+.37*step(.52,fract(s*12.5));
   }
   bounce=.961-.55*smoothstep(12.35,12.75,a);
  }else if(d<75.){
   float h=d-60.,strip=abs(mod(h-.134,1.396)-.698);
   float joint=abs(fract(s/3.32)-.5);
   c*=.985+.141*grit+.079*tint-.159*(1.-smoothstep(.041,.063,strip));
   c*=.592+.408*smoothstep(.07,1.11,h);
   c*=1.-.148*smoothstep(.494,.499,joint);
   bounce=1.-.311*smoothstep(4.51,5.44,h);
   nearWall=smoothstep(1.,4.92,h)*1.95;
  }else if(d<105.){
   float a=abs(d-90.);
   float joint=abs(fract(s/5.17)-.5);
   c*=.879+.157*grit+.121*tint-.218*smoothstep(.488,.499,joint);
   nearWall=2.06*(1.-smoothstep(.23,1.52,min(abs(a-11.27),abs(a-2.21))));
  }else if(d<135.)c*=.96+.122*grit+.092*tint;
  else{
   gl_FragColor=vec4(air(c*1.17,p,ds),1.);return;
  }
  vec3 colour=c*vec3(.46,.479,.454)*(.827+.184*lamp+.313*pool*nearWall);
  if(shade<1.){
   vec3 outer=illuminate(c,n,p,directShadow(p,n),.943);
   outer*=1.-.242*smoothstep(-1.08,2.62,depth);
   float arm=.5+.5*cos((depth+15.5)*.19635);
   outer+=uNight*(vec3(.04,.044,.052)+vec3(.19,.159,.108)*arm*arm*(.55+.45*nearWall));
   colour=mix(outer,colour,shade);
  }
  colour*=bounce;
  gl_FragColor=vec4(mix(air(colour,p,ds),colour,.6*shade),1.);
  return;
 }
 // Facade grids occupy 20–29. Beds of flowering shrubs and conifers
 // share their batches with the existing near and far street greenery.
 if(m>19.5&&m<29.5){
  vec2 f=fract(vUV);
  float blockId=floor(dot(n.xz,p.xz)*.476+.356);
  float seed=hash12(floor(vUV)+vec2(blockId,blockId*.39));
  float halfW=.306,halfH=.301;
  if(m==21.){halfW=.334;halfH=.309;}
  if(m==22.){halfW=.479;halfH=.368;}
  if(m==23.){halfW=.265;halfH=.322;}
  vec2 k=abs(f-vec2(.5,.516))-vec2(halfW,halfH);
  float b=max(k.x,k.y),aa=max(.002,.43*length(fwidth(vUV)));
  vec3 frameColor=m==22.?vec3(.28,.33,.38):mix(c,vec3(.92,.91,.86),.5);
  c*=.86+.14*smoothstep(.002,.07,f.y);
  if(m==23.){vec2 t=uv*vec2(3.3,9.2);t.x+=floor(t.y)*.5;c*=.95+.07*slim(t,vec2(.06,.13));}
  // Beishan A/B. The cream plaster surround is flush above the sill.
  // Filter in bay space, including on the rotated hillside elevations.
  if(m==24.){
   float surround=1.-smoothstep(.032-aa,.032+aa,b);
   c=mix(c,vec3(.925,.892,.827),surround);
  }
  c=mix(c,frameColor,1.-smoothstep(.016-aa,.016+aa,b));
  vec3 pane=vec3(.34,.46,.54)*(.72+seed*.46);
  if(seed>.72&&f.y>.52+(seed-.83)*1.8)pane=mix(pane,vec3(.86,.77,.61),.62);
  float bar=min(abs(f.x-.5),abs(f.y-.648));
  if(m==22.)bar=min(bar,abs(abs(f.x-.5)-.24));
  // Graduate teaching bar. A narrow opening sash and its short
  // fanlight run down the left of each large fixed classroom pane.
  if(m==25.){
   bar=min(abs(f.x-.367),max(abs(f.y-.651),f.x-.37));
   float sill=step(k.x,.022)*(1.-smoothstep(.006,.023+aa,abs(f.y-.205)));
   c=mix(c,vec3(.78,.764,.694),sill*.68);
  }
  glass=(1.-smoothstep(-.017-aa,-.017+aa,b))*smoothstep(.005-aa,.015+aa,bar);
  c=mix(c,pane,glass);st=seed;
  // Light on the reveal and sill belongs to the same occupied bay. Fade
  // to its area average once the frame is smaller than a pixel.
  if(uSeason>2.5&&uNight>.01){
   float rim=exp(-12.4*max(.0,b));
   rebound=rim*smoothstep(.32,.526,seed)*(.151-.073*glass)*(.765+.235*uNight);
   rebound*=(1.-smoothstep(.104,.437,aa))*smoothstep(.01,.42,uNight)*(1.-uSeasonTurn);
  }
  ao*=.77+.23*smoothstep(-.06,.015,b);
  ao*=1.-.18*(1.-smoothstep(.016,.065,abs(f.y-(.50-halfH))))*step(k.x,.035);
  // Reveal thickness in bay coordinates. Keep the glazing grid fixed
  // under the modelled sill and mullions, including on a rotated side wall.
  if(uIndoor<.5&&uReflection<.5&&ds<77.){
   float detail=(1.-smoothstep(33.,77.,ds))*(1.-smoothstep(.026,.084,aa));
   vec3 tangent=normalize(vec3(vN.z,0.,-vN.x));
   vec2 oblique=vec2(dot(tangent,rd),rd.y)/max(.265,abs(dot(n,rd)));
   vec2 shift=oblique*(m==22.?.019:.041);
   vec2 inside=f-vec2(.5,.516)+shift;
   vec2 depth=abs(inside)-vec2(halfW,halfH);
   float face=1.-smoothstep(-.014-aa,-.014+aa,b);
   float inner=max(depth.x,depth.y);
   float reveal=face*smoothstep(-.021-aa,-.021+aa,inner);
   float cover=1.-detail*reveal;
   glass*=cover;
   float ledge=smoothstep(.005,.038,depth.y-depth.x)*(1.-step(.0,inside.y));
   float side=step(depth.y,depth.x)*dot(tangent,uSun)*sign(-inside.x);
   vec3 inset=frameColor*(.61+.154*side+.37*ledge+.11*granules.g);
   c=mix(c,inset,1.-cover);
   float seam=1.-smoothstep(.002,.008+aa,abs(b-.015));
   float lip=1.-smoothstep(.003,.012+aa,abs(f.y-(.5-halfH)));
   float under=smoothstep(.002,.024,.49-halfH-f.y)*(1.-smoothstep(.0,.184,.49-halfH-f.y));
   float trail=smoothstep(.24,.64,no(uv*vec2(22.7,1.96))+.47*tint);
   float runs=under*trail*(1.-smoothstep(.002,.071,abs(k.x)));
   c*=1.+detail*(.121*lip*step(k.x,.034)-.159*seam-.177*runs);
   ao*=1.-detail*(.123*reveal+.122*under*step(k.x,.023));
  }
 }else
 #endif
 #ifndef PRIMITIVE
 if(m==59.){
  // Float leaves are waxy and palmately veined. Keep their pattern
  // attached to the pad as the camera and the water both move.
  vec2 disc=(vUV-127.)/108.;
  float r=length(disc);
  vec3 fresh=c*vec3(.792,.902,.862)+vec3(.054,.035,.011);
  vec3 summer=c*vec3(.511,.758,.81)+vec3(.0,.024,.057);
  float gold=smoothstep(.137,.938,r*.887+.522*grit+.38*tint);
  vec3 fall=mix(vec3(.424,.473,.194),vec3(.739,.422,.087),gold);
  c=fresh*uGrowth.x+summer*uGrowth.y+fall*uGrowth.z+vec3(.321,.302,.153)*uGrowth.w;
  float lip=smoothstep(.923,1.,r);
  c*=.781+.194*r+.198*grit+.226*tint;
  c+=vec3(.094,.069,.01)*lip;
  if(ds<18.&&uReflection<.5&&uLow<.5&&r>.014){
   float angle=atan(disc.y,disc.x)*2.546479;
   // A slight tangential drift breaks the grid between neighbouring
   // rays. Stop before small veins can alias in a distant reflection.
   angle+=disc.x*(.497*disc.y+.243)+.069*grit+.042*tint;
   float lane=floor(angle+.5),stem=abs(angle-lane);
   float branch=hash12(vec2(lane,vC.g));
   float curve=fract((6.+branch*2.)*r-1.744*stem+.131*tint+.063*grit+branch)-.5;
   float footprint=length(fwidth(disc));
   float pixel=min(1.,footprint*2.627/max(.1,r));
   float open=1.-smoothstep(.164,.69,pixel);
   float spine=1.-smoothstep(.003,.024+.268*pixel,stem);
   float lateral=(1.-smoothstep(.009,.049+.433*pixel,abs(curve)))*(1.-smoothstep(.09,.48,stem));
   float rib=(spine+.41*lateral)*open*(1.-smoothstep(6.,15.,ds));
   c+=vec3(.096,.097,.04)*rib;
   c+=vec3(.083,.037,-.014)*smoothstep(.277,.501,grit-.19*tint)*open;
   n=normalize(n+vec3(disc.x,.08,disc.y)*(.109*rib+.051*grit));
   // Water beads up on this cuticle. Resolve the darker meniscus and
   // a pin of light opposite it only while the drop spans pixels.
   if(uWet>.09&&ds<7.&&footprint<.026){
    vec2 cell=disc*6.693;
    float seed=hash12(floor(cell)+vC.gb*19.1);
    vec2 q=(fract(cell)-.5+vec2(.17,-.176)*cos(seed*63.))/(.038+.156*seed);
    float d=dot(q,q);
    if(d<1.24){
     float bead=(1.-smoothstep(.557,1.24,d))*smoothstep(.387,.814,seed)
       *smoothstep(.09,.57,uWet)*(1.-smoothstep(.008,.026,footprint))*(1.-smoothstep(4.,7.,ds));
     c*=1.+bead*(.212+.461*q.x-.194*q.y-.391*d);
     vec2 fleck=q+vec2(.313,-.279);
     c+=vec3(.421,.476,.504)*bead*(1.-smoothstep(.0,.148,dot(fleck,fleck)));
    }
   }
  }
  float oblique=clamp(1.-abs(dot(n,rd)),0.,1.);
  sheen=uHorizon*(.009+.026*oblique*oblique+.106*pow(max(0.,dot(reflect(rd,n),uSun)),52.))*(1.-uNight);
 }else if(m==60.){
  vec2 arc=(vUV-127.)/127.;
  float t=arc.y,edge=abs(arc.x);
  float lip=smoothstep(.483,1.,t+.117*edge+.073*tint);
  float stripe=arc.x*4.38+.53+.16*t;
  float aa=fwidth(stripe);
  float ridge=(1.-smoothstep(.019,.046+.4*aa,abs(fract(stripe)-.5)))*(1.-smoothstep(.13,.64,aa));
  vec3 blush=mix(vec3(1.,.938,.819),c,.064+.789*lip);
  c=blush*(.896+.161*t+.088*edge+.069*ridge+.082*grit);
  ao=.793+.207*smoothstep(.03,.652,t);
  // A petal transmits some of the light incident on its back face.
  sheen=c*vec3(.467,.363,.334)*(.512+.582*max(.0,dot(-n,uSun)))*(1.-uNight);
 }else
 #endif
 if(m==18.||m==19.||m==45.){
  // Stack-bond facing tiles and the narrow, upright courses over windows.
  // Integrate the 5 mm joints over the pixel footprint. Blend each axis
  // to its mean coverage independently as the courses go subpixel.
  vec2 freq=vec2(4.88,16.67);
  if(m==19.)freq=freq.yx;
  if(m==45.)freq=vec2(2.76); // square tile on the graduate lecture hall
  vec2 grid=uv*freq,foot=max(fwidth(grid),vec2(.0001));
  vec2 gap=.005*freq,edge=abs(fract(grid+.5)-.5);
  vec2 seam=clamp((.5*(gap+foot)-edge)/foot,vec2(0.),min(vec2(1.),gap/foot));
  vec2 weight=1.-smoothstep(vec2(.46),vec2(1.),foot);
  seam=mix(gap,seam,weight);
  float amount=seam.x+seam.y-seam.x*seam.y;
  float variation=(hash12(floor(grid))-.5)*min(weight.x,weight.y);
  // The small square tiles on the lecture wing read as a continuous
  // pale surface beyond the court. Keep their grout, not a checkerboard.
  float contrast=m==45.?.034:.175;
  vec3 tile=c*(1.+contrast*variation+.048*granules.g);
  vec3 joint=mix(c*.518,vec3(.41,.388,.36),.35);
  c=mix(tile,joint,amount);
  glint=.046*(1.-amount);
 }else if(m==1.){
  vec2 u=uv*vec2(3.93,12.54);
  // Differentiate the continuous brick grid before staggering the row.
  // The half-brick joint would otherwise erase detail on alternating pixels.
  vec2 footprint=fwidth(u);
  u.x+=.5*mod(floor(u.y),2.);
  float k=hash12(floor(u));
  vec2 q=fract(u);
  vec2 seam=smoothstep(vec2(.046,.106)*.42,vec2(.046,.106)+footprint*.55,min(q,1.-q));
  float rim=min(seam.x,seam.y),closeUp=1.-smoothstep(.21,.67,length(footprint));
  float bevel=(smoothstep(.79,.928,q.y)-smoothstep(.928,.994,q.y))*.092
       -(1.-smoothstep(.103,.204,q.y))*.113;
  vec3 unit=c*(.907+.173*k+.098*granules.g+.055*tint+bevel);
  vec3 mortar=mix(c,vec3(.694,.655,.588),.572)*(.837+.172*grit);
  c=mix(c,mix(mortar,unit,rim),closeUp);
 }else if(m==0.||m==4.||m==14.){
  vec2 u=uv*(m==4.?vec2(.65,.65):vec2(.97,1.78));
  if(m==14.){u=uv*vec2(4.1,6.7);u.x+=.5*mod(floor(u.y),2.);}
  float rim=1.-slim(u,vec2(.005,.011));
  float span=length(fwidth(u));
  float cut=(hash12(floor(u))-.5)*(1.-smoothstep(.38,.93,span));
  c*=1.-.19*rim*(1.-smoothstep(.07,.24,span))+.047*cut;
  if(ds<53.&&uLow<.5){
   vec3 sandGrain=texture2D(uGrain,uv*.141).rgb-.5;
   float sand=sandGrain.r;
   float flake=(no(uv*8.+27.)-.5)*.10+(no(uv*2.24)-.5)*.068+.097*sand;
   float blemish=smoothstep(.749,.936,no(uv*vec2(23.,1.7))+.32*grit);
   float pores=smoothstep(.334,.593,granules.g-.68*sandGrain.g);
   float lip=(1.-smoothstep(.008,.037,abs(fract(u.y+.5)-.5)))*(1.-smoothstep(.04,.16,span));
   float highlights=lip*sign(.5-fract(u.y))*.071;
   c*=1.+(flake-.066*blemish-.116*pores+highlights)*(1.-smoothstep(18.,53.,ds));
  }
 }else if(m==34.){
  // Uninterrupted polished granite on the gym forecourt. The dark mica,
  // fine feldspar and pores sit at different scales. Use the grain map's
  // mip levels to keep the oblique view over the top of the cap stable.
  float fres=pow(clamp(1.-abs(dot(rd,n)),0.,1.),3.);
  float close=1.-smoothstep(8.,30.,ds);
  c*=.984+.074*granules.g+.064*no(uv*3.27);
  if(ds<30.&&uReflection<.5){
   vec3 crystal=texture2D(uGrain,uv*.509+granules.rb*.003).rgb-.5;
   float mica=smoothstep(.204,.43,crystal.r-.354*crystal.g);
   float feldspar=smoothstep(.183,.396,crystal.b+.4*granules.b);
   c*=1.+close*(.106*crystal.b+.061*crystal.g-.214*mica+.117*feldspar);
   c+=close*vec3(.038,.016,.012)*crystal.x;
  }
  vec3 ray=reflect(rd,n);
  float polish=(.024+.173*fres)*(1.+close*(.153*granules.g+.109*tint));
  sheen=mix(uGround*(.49-.23*uNight),skyLight(ray),smoothstep(-.17,.15,ray.y))*polish;
  #ifndef PRIMITIVE
  // Polished floor in the new east passage. Project the reflection onto
  // the *vertical* wall of the lobby, including the open door, its pair
  // of side lights and the two sconces. A sky lookup alone reflects blue
  // through the ceiling. No capture, framebuffer or CPU work per frame.
  if(uLow<.5&&abs(p.y-1.196)<.018&&abs(p.x-65.98)<3.103&&
      abs(p.z-34.909)<4.58&&n.y>.97&&abs(ray.x)>.045){
   float dir=ray.x>0.?1.:-1.;
   float span=((dir>0.?68.767:62.947)-p.x)/ray.x;
   vec2 qp=vec2(p.z-34.909,p.y-1.196)+span*ray.zy;
   float blur=.033+.047*abs(span);
   float z=abs(qp.x),height=qp.y;
   float inner=1.-smoothstep(-blur,blur,max(z-.89,height-2.339));
   float outer=1.-smoothstep(-blur,blur,max(abs(z-2.985)-.861,abs(height-1.729)-1.636));
   float source=inner+outer*.475*step(0.,dir);
   float radius=length((vec2(z,height)-vec2(1.477,2.32))*vec2(1.34,.89));
   float fixture=1.-smoothstep(.113,.247+blur,radius);
   float openSky=clamp(1.-smoothstep(2.93,3.57,height),.0,1.);
   vec3 entrance=mix(uHorizon,uDirect,.55)*source*openSky;
   float sunward=smoothstep(.39,.954,uSun.x*dir);
   float shaft=pow(max(0.,dot(ray,uSun)),42.)*inner*(1.-uWeather.y);
   vec3 bounce=entrance*(.286+sunward*.618)*(1.-.71*uNight);
   bounce+=uDirect*shaft*1.034*(1.-uNight);
   bounce+=fixture*vec3(1.,.719,.427)*(.218+.58*uNight)*step(0.,dir);
   float trace=smoothstep(-.2,.43,span)*(1.-smoothstep(7.,13.,span));
   sheen=mix(sheen,(.053*uAmbient+bounce)*(.346+.371*fres)*(.979+.15*granules.g),trace);
   polish=mix(polish,.187+.098*fres,trace);
  }
  #endif
  c*=1.-polish;
  glint=.114+.072*fres;
 }else if(m==2.){
  vec2 board=uv;
  #if defined(PRIMITIVE) && !defined(PLANT_BATCH)
  // Lay the grain along a board even on tilted armrests and park furniture.
  if(vChamfer.w>0.)board=(vSection.z>vSection.w?vSection.xy:vSection.yx)+vec2(2.17,1.41)*vPane;
  #endif
  float knot=no(board*vec2(1.37,2.52));
  float grain=no(board*vec2(1.82,59.)+vec2(.0,knot*3.21));
  float strand=sin(board.y*281.+knot*6.1+grain*2.86);
  float pore=(.5-.5*strand)*(.19+grain)*smoothstep(.25,.64,knot);
  float foot=fwidth(board.y);
  c*=.847+.226*grain+.132*knot+.056*granules.g-.102*pore*(1.-smoothstep(.14,.68,foot*53.));
  if(uFineLight>.5&&ds<12.){
   float vein=sin(board.y*1077.+17.2*knot+4.8*grain);
   float satin=(.5+.5*vein)*smoothstep(.33,.91,grain);
   c*=1.+(.104*satin-.039*vein)*(1.-smoothstep(.0005,.0032,foot))*(1.-smoothstep(6.,12.,ds));
  }
 }else if(m==12.||m==15.||m==16.){
  // Fissures and peeling patches stay continuous around the cylindrical trunk.
  vec2 cut=vec2(p.x*.765+p.z*.925,p.y);
  float knot=no(cut*vec2(19.,2.53))+no(cut*vec2(9.,1.12));
  float scale=no(vec2(cut.x*69.+knot*3.5,cut.y*4.21));
  float ridged=no(vec2(cut.x*39.-knot*4.,cut.y*1.9));
  #ifndef BOX_VIEW
  if(m==15.){
   float patches=no(cut*vec2(5.02,3.67))*.63+no(cut*vec2(18.3,10.8))*.269+.09*scale;
   vec3 bark=mix(vec3(.38,.35,.30),vec3(.56,.55,.45),smoothstep(.396,.478,patches));
   bark=mix(bark,vec3(.79,.75,.61),smoothstep(.544,.618,patches));
   c=mix(bark,c,.248)*(.86+.153*scale+.153*ridged);
  }else if(m==16.)c*=vec3(1.13,.986,.893)*(.615+.3*scale+.284*ridged+.096*knot);
  else
  #endif
  if(c.g>.696)c*=.813+.119*scale+.094*ridged+.061*knot;
  else c*=.711+.235*scale+.23*ridged+.078*knot;
  if(uSeason>2.5){
   // Pale reflected light reaches even the underside of the forks.
   vec3 pale=c*vec3(1.061,1.083,1.104)*(.964+.124*ridged);
   c=mix(c,pale+vec3(.031,.041,.061)*(.83+.381*scale),1.-uSeasonTurn);
  }
  #ifndef BOX_VIEW
  // On the two branch templates the grain follows the branch axis,
  // including near-horizontal arms. Fold the strip at the back seam.
  if(vUV.x<-.5&&ds<5.&&uLow<.5&&uReflection<.5){
   vec2 along=vec2(71.*abs(vUV.x+1.5),29.*vUV.y)+.49*cut+vec2(.68*knot,1.21*scale);
   vec2 grooves=texture2D(uGrain,along*.001953125).rg-.5;
   float collar=1.-smoothstep(.047,.237,vUV.y);
   c*=1.+(1.-smoothstep(2.,5.,ds))*(.552*grooves.r+.209*grooves.g-.147*collar);
  }
  #endif
 }else if(m==3.){
  float fres=pow(clamp(1.-abs(dot(rd,n)),0.,1.),3.);
  vec3 ray=reflect(rd,n);
  float rough=.091*granules.g+.058*tint;
  float polish=(.087+.223*fres)*(1.+rough);
  sheen=mix(uGround*(.54-.23*uNight),skyLight(ray),smoothstep(-.21,.17,ray.y))*polish;
  c*=(1.+rough)*(1.-polish);
  glint=.261*(1.+rough*1.87);
 }
 else if(m==5.||m==17.){glass=1.;if(vPane>-.01)st=vPane;}
 else if(m==6.){
  emission=.95;
  #ifdef PRIMITIVE
  if(vUV.x< -2.5){
   // Rolled prismatic glass, in coordinates relative to the retaining lip.
   // Filter the ribs by their screen projection, even through a long lens.
   vec2 q=vUV+vec2(4.,0.);
   float edge=smoothstep(.42,1.,dot(q,q));
   float phase=16.*q.y,foot=fwidth(phase);
   float relief=.5+.5*cos(phase*6.283185);
   float ridge=(relief*relief-.375)*(1.-smoothstep(.14,.68,foot));
   c*=mix(vec3(.913,.884,.829),vec3(.442,.398,.353),edge)+.123*ridge;
   c+=vec3(.051,.064,.092)*(1.-abs(dot(n,rd)));
  }else if(vUV.x< -1.5){
   // Opal diffusers: warmer near the sockets, a softly lit centre and
   // a view-dependent reflection of the open sky above the two arms.
   float rim=1.-clamp(abs(dot(n,rd)),.0,1.);
   float y=clamp(vUV.y,.0,1.);
   float inner=smoothstep(.0,.41,min(y,1.-y));
   c*=mix(vec3(.75,.654,.592),vec3(1.,.991,.947),.33+.67*inner);
   c+=vec3(.016,.04,.097)*rim*rim+.092*inner*vec3(1.,.785,.587)*uNight;
  }
  #endif
 }
 #endif
 #ifndef BOX_VIEW
 #ifndef PLANT_BATCH
 else
 #endif
 if(m==31.||m==35.){
  // Only the closed mopheads carry their local XZ coordinates around
  // U=6. The bedding flowers also use finish 35, with separate cup UVs.
  float lip=smoothstep(-.584,.947,n.y+.33*tint);
  #ifdef PLANT_BATCH
  bool head=m==35.&&vUV.x>4.5&&vUV.x<7.5;
  if(vUV.x>4.5)lip=smoothstep(-.124,.674,vPane+.21*tint);
  if(head)lip=smoothstep(-.548,.825,vPane+.171*(vUV.x-6.)-.137*vUV.y+.21*tint);
  #else
  const bool head=false;
  #endif
  // The shaded flowers persist below their three-dimensional sepals
  // as these fold away before dawn. Give both the same ripening clock.
  vec3 petals=vec3(.337,.334,.246)*uGrowth.w;
  if(head){
   if(uGrowth.x>0.)petals+=uGrowth.x*mix(vec3(.213,.347,.17),vec3(.591,.693,.378),lip);
   if(uGrowth.y>0.)petals+=uGrowth.y*mix(c*vec3(.713,.731,.822),mix(c,vec3(1.,.96,1.),.327),lip);
   if(uGrowth.z>0.)petals+=uGrowth.z*mix(vec3(.397,.341,.244)+.103*c,driedHydrangea(c),lip);
  }else{
   if(uGrowth.x>0.){
    vec3 bud=mix(vec3(.297,.428,.211),vec3(.532,.619,.319),lip);
    float blush=m==31.?smoothstep(.248,.566,c.r-c.g)*smoothstep(.503,.973,lip):0.;
    petals+=uGrowth.x*mix(bud,mix(c,vec3(.932,.721,.658),.587),blush);
   }
   if(uGrowth.y>0.)petals+=uGrowth.y*mix(c*.813,c*.961+vec3(.094,.074,.079),lip);
   if(uGrowth.z>0.)petals+=uGrowth.z*mix(vec3(.347,.269,.186),vec3(.585,.472,.264)+.189*c,lip);
  }
  c=petals;
  if(m==35.&&uSeason<2.5&&ds<(head?32.:8.)&&uLow<.5&&uReflection<.5){
   vec2 q;
   if(head){
    // Equal-area projection keeps the floret spacing continuous over
    // the shoulder. Its derivatives also work through the photo zoom.
    vec3 local=normalize(vec3(vUV.x-6.,vPane,vUV.y));
    vec2 disc=local.xz*sqrt(2./max(.073,1.+local.y));
    q=disc*3.51+.238*vec2(sin(5.3*disc.y),cos(5.9*disc.x))+vC.rb*3.11;
   }else q=uv*30.7+texture2D(uGrain,uv*.044).gb*.536;
   vec2 a=floor(q);
   float theta=hash12(a+3.48)*1.57;
   float ca=cos(theta),sa=sin(theta);
   vec2 cell=fract(q)-.5;
   vec2 r=mat2(ca,-sa,sa,ca)*cell;
   vec2 f=abs(r)*(1.+.326*uGrowth.x);
   vec2 ridge=f.x>f.y?vec2(sign(r.x),0.):vec2(0.,sign(r.y));
   vec2 slope=mat2(ca,sa,-sa,ca)*(r-.229*ridge);
   vec3 heart=uGrowth.x*vec3(.12,.127,.038)+uGrowth.y*vec3(.338,.289,.16)-uGrowth.z*c*.553;
   if(head){
    float l=length(vec2(max(f.x,f.y)-.224,min(f.x,f.y)*1.129));
    vec2 dx=dFdx(q),dy=dFdy(q);
    float pixel=max(length(dx),length(dy)),aa=clamp(.49*pixel,.017,.216);
    float rim=1.-smoothstep(.204-aa,.237+aa,l);
    float pollen=(1.-smoothstep(.031,.103,length(r)))*(1.-smoothstep(.069,.236,pixel));
    float amount=(1.-uGrowth.w)*(1.-smoothstep(22.,32.,ds))*(1.-smoothstep(.242,.771,pixel));
    // Offset the lower whorl by half a cell. Only the upper sepals,
    // never the gaps behind them, carry the individual floret colour.
    vec2 b=.5-abs(cell);
    float lower=length(vec2(max(b.x,b.y)-.213,min(b.x,b.y)*1.19));
    float under=1.-smoothstep(.147-aa,.231+aa,lower);
    float edge=smoothstep(.118-aa,.232+aa,l);
    float vein=1.-smoothstep(.01,.052+aa,min(f.x,f.y));
    rim*=1.-smoothstep(.407,.5,max(abs(cell.x),abs(cell.y)));
    vec3 paper=c*(.881+.228*hash12(a)+.118*edge-.112*vein)+vec3(.048,.04,.044);
    vec3 sepal=mix(c*(.561+.319*under),paper,rim);
    c=mix(c,sepal+heart*pollen,amount);
    // Fold each sepal in its own tangent plane. The projected gradients
    // turn with the instance, including on the sides of a tilted flower.
    vec3 u=cross(dFdy(p),n),v=cross(n,dFdx(p));
    vec3 s=u*dx.x+v*dy.x,t=u*dx.y+v*dy.y;
    vec3 fold=(s*slope.x+t*slope.y)*inversesqrt(max(1e-16,max(dot(s,s),dot(t,t))));
    n=normalize(n+fold*(2.19*amount*rim));
    if(abs(dot(rd,n))<(.271-.49*rim)*amount)discard;
   }else{
    float l=length(vec2(max(f.x,f.y)-.229,min(f.x,f.y)*1.271));
    float rim=1.-smoothstep(.132,.256,l),pollen=1.-smoothstep(.023,.109,length(r));
    float amount=(1.-uGrowth.w)*(1.-smoothstep(2.,8.,ds))*(1.-smoothstep(.126,.46,length(fwidth(q))));
    vec3 sepal=c*(.737+.283*rim+.145*hash12(a))+vec3(.069,.061,.071)*rim;
    c=mix(c,sepal+heart*pollen,amount);
    vec3 fold=abs(n.y)>.55?vec3(slope.x,0.,slope.y):abs(n.x)>.62?
     vec3(0.,slope.y,slope.x):vec3(slope,0.);
    n=normalize(n+fold*(1.79*amount*rim));
   }
  }
  c*=.98+.132*no(p.xz*5.37)+.081*granules.y;
 }
 #ifdef PLANT_BATCH
 else if(m==13.&&vUV.x>4.5&&uGrowth.w<1.){
  // Only the modelled bedding flowers carry the local calyx height.
  // Other petal finishes include indoor ornaments and the lotus pond.
  float y=vPane,lip=smoothstep(-.104,.641,y+.19*tint);
  vec3 edge=uGrowth.x*vec3(.211,.168,.133)+uGrowth.y*vec3(.085,.068,.041)+uGrowth.z*vec3(.124,.076,.018);
  vec3 fresh=mix(c,vec3(.648,.375,.144),(.642-.278*lip)*uGrowth.z);
  fresh=mix(fresh*.682,fresh*.946+edge,lip);
  fresh=mix(fresh,vec3(.284,.382,.164),1.-smoothstep(-.549,-.152,y));
  c=mix(fresh,c,uGrowth.w);
 }
 #endif
 #endif
 else if(m==8.||m==30.){
  // A single planar grid streaks down the sides of an oval. Fade between
  // the three projections with the actual (inverse scaled) surface normal.
  vec3 coarse=texture2D(uGrain,vec2(.61*p.x+.83*p.z,p.y+.78*p.x-.47*p.z)*.0063).rgb-.5;
  float shrubTone=no(p.xz*.137);
  #ifdef PLANT_BATCH
  // The deciduous and evergreen patches grow through each other here.
  // Let chlorosis spread across adjacent leaves instead of turning
  // one entire mound yellow while its neighbours stay dark green.
  bool clipped=vUV.y>1.5&&vUV.y<2.&&vUV.x>4.5&&vUV.x<7.5;
  if(clipped)winterTip.rgb=coarse;
  if(vUV.x>7.5||vUV.y< -2.){
   float growth=clamp(.376+.284*n.y+.25*coarse.g+.19*coarse.x,0.,1.);
   float maturity=smoothstep(.234,.943,shrubTone+.274*growth+.37*coarse.r);
   float flush=uGrowth.x*(.102+.229*growth);
   float fall=uGrowth.z*(.052+.284*maturity*growth+(m==8.?.036:0.));
   c+=flush*(vec3(.456,.611,.232)-c)+fall*(vec3(.627,.441,.107)-c);
   c*=1.-uGrowth.w*vec3(.171,.165,.067);
  }else
  #endif
  if(m==8.)c=shrubPalette(c,shrubTone,.328+.251*n.y+.297*coarse.r+.267*coarse.g);
  else if(uSeason>2.5)c*=mix(vec3(.86,.88,.96),vec3(1.),uSeasonTurn);
  c*=.982+.194*coarse.x+.182*coarse.b+.086*grit+.048*n.y;
  #ifdef PLANT_BATCH
  // The large folded leaves in the flower beds are single blades,
  // so give them a midrib and arching veins instead of the hedge stamp.
  bool folded=vUV.x>4.5&&vUV.y< -2.;
  if(folded&&vUV.x>10.){
   // The narrow leaves read light along the blade, with a shaded
   // sheath at ground level and a paler waxy edge on each fold.
   float t=clamp(vUV.y+4.,0.,1.),x=abs(vUV.x-12.);
   float edge=smoothstep(.57,.94,x);
   float sheen=(1.-smoothstep(.0,.22,x))*(1.-smoothstep(.14,.93,fwidth(vUV.x)));
   float light=smoothstep(.06,.88,t);
   c=c*(.451+.681*light+.157*edge+.119*grit);
   c+=vec3(.126,.177,.078)*(.37*sheen+.225*light+.29*edge);
   n=normalize(n+vec3(.037*grit,.183*(1.-x),.042*tint));
  }else if(folded){
   float t=clamp(vUV.y+4.,0.,1.),x=abs(vUV.x-6.);
   float blade=t*(1.-t);
   float relief=.0;
   if(ds<12.&&uLow<.5&&uReflection<.5){
    float rib=(t-.13*x-.074*x*x)*8.4;
    float aa=clamp(fwidth(rib),.02,1.);
    float fade=(1.-smoothstep(.16,.86,aa))*(1.-smoothstep(7.,12.,ds));
    float border=3.84*blade+.014*grit;
    float vein=1.-smoothstep(.014,.068+.36*aa,abs(fract(rib+.5)-.5));
    float margin=border-x;
    if(margin+fade*(.024*vein+.017*tint)<-.024-(1.-fade)*.38)discard;
    float centre=1.-smoothstep(.006,.032+.058*aa,x);
    relief=fade*(.128*vein+.294*centre+.149*(1.-smoothstep(.0,.078,margin)));
   }
   c=c*(.647+.451*t+.276*blade+.089*grit)+vec3(.231,.284,.124)*relief;
   n=normalize(n+vec3(.044*grit,.087*(1.-x),.052*tint));
  }else
  #endif
  if(ds<27.&&uReflection<.5){
   bool deciduous=m==8.&&uGrowth.w<1.&&uIndoor<.5;
   vec3 q=p*.657+coarse*.004;
   #ifdef PLANT_BATCH
   q*=clipped?1.118:1.433;
   if(vUV.x>4.5&&vUV.y>2.){
    q*=vec3(2.972,1.699,2.942);q.xz+=vec2(.262,-.387)*q.y;
   }
   #endif
   vec3 w=n;
   #ifdef PLANT_BATCH
   if(clipped)w+=.181*coarse.bgr;
   #endif
   w*=w;w*=w;
   #ifdef PLANT_BATCH
   if(deciduous&&!clipped)w*=mix(w,vec3(1.),uGrowth.w);
   #else
   if(deciduous)w*=mix(w,vec3(1.),uGrowth.w);
   #endif
   w/=max(.001,w.x+w.y+w.z);
   float surface;
   if(uLow>.5){
    vec2 facet=w.y>max(w.x,w.z)?q.xz:(w.x>w.z?q.zy:q.xy);
    surface=texture2D(uGrain,facet).a;
   }else{
    vec3 foliage=vec3(texture2D(uGrain,q.zy).a,texture2D(uGrain,q.xz).a,texture2D(uGrain,q.xy).a);
    surface=dot(foliage,w);
   }
   float fade=1.-smoothstep(11.,27.,ds);
   #ifdef PLANT_BATCH
   // Erode only the silhouette. The shaded core still supports the
   // hydrangeas, also when the foreground blades leave the detail band.
   if(vUV.x>7.5&&uLow<.5&&ds<12.){
    float fringe=(1.-smoothstep(.0,.48,abs(dot(n,rd))))*(1.-smoothstep(6.,12.,ds));
    if(surface<.553*fringe)discard;
    c*=1.+.077*fringe;
   }
   if(clipped){
    float edge=abs(dot(n,rd));
    if(uLow<.5&&edge<.36&&ds<11.&&surface<.38){
     float margin=(1.-smoothstep(.031,.36,edge))*(1.-smoothstep(6.,11.,ds));
     if(surface<.38*margin)discard;
    }
    winterTip.w=(surface-.506)*fade;
    clippedLeaves(c,n,rd,coarse,surface,5.263*(vUV.y-1.75),ds);
   }
   else
   #endif
   if(deciduous){
    // Read the folds and veins of the existing leaf stamp on the sides
    // as well as on the sunlit crown. Its mipmaps fade to a neutral mean.
    float edge=smoothstep(.61,.961,surface)*fade;
    vec3 rim=uGrowth.x*vec3(.095,.107,.04)+uGrowth.y*vec3(.067,.096,.044)
     +uGrowth.z*mix(vec3(.135,.117,.041),vec3(.184,.096,.035),shrubTone);
    float relief=mix((surface-.505)*1.118,(surface-.494)*1.036,uGrowth.w);
    c=c*(1.+relief*fade)+rim*edge;
    c+=uGrowth.w*vec3(.103,.124,.038)*smoothstep(.6,.972,surface)*fade;
    #ifdef PLANT_BATCH
    // Open tiny notches only on the outer silhouette. The walled core,
    // roots and shadow caster remain continuous behind the new shoots.
    if(vUV.x>4.5&&abs(vUV.y)<1.5&&surface<.43&&uLow<.5){
     float silhouette=1.-smoothstep(.045,.365,abs(dot(n,rd)));
     if(surface<.428*silhouette*fade*(1.-uGrowth.w))discard;
    }
    #endif
   }else{
    c*=1.+(surface-.494)*1.036*fade;
    c+=vec3(.103,.124,.038)*smoothstep(.6,.972,surface)*fade;
   }
  }
  #ifdef PLANT_BATCH
  if(sprout){
   float light=tuft.r/tuft.a;
   c*=.366+.867*light+.12*vUV.y+.132*vPane;
   c+=vec3(.081,.103,.023)*smoothstep(.68,1.,light)*vUV.y;
   n=normalize(n+.264*vec3(grit,tint,coarse.b));
  }
  // At a distance the leaf relief subsides into broad clusters.
  // Read them from the alpha of the grain already used for this face.
  if(clipped){
   float mass=mix(.179,.837,smoothstep(11.,28.,ds))*(1.-smoothstep(41.,62.,ds));
   c*=1.+mass*(flecks.a-.009+.146*coarse.g);
  }
  if(vUV.x>4.5&&vUV.y>2.)c*=.846+.361*(vUV.y-3.);
  if(vUV.x>4.5&&uGrowth.w<1.){
   float crown=smoothstep(-.81,.85,vPane+.241*coarse.y);
   c*=mix(mix(vec3(.712,.836,.963),vec3(1.085,1.069,.955),crown),vec3(1.),uGrowth.w);
   n=normalize(n+.176*coarse*(1.-uGrowth.w));
  }
  if(vUV.x>1.45&&vUV.x<4.5){
   // Fine, deep-green needles trail from each bent outer edge. The
   // grain mask is fixed to the branch, also in the lake reflection.
   vec2 sprig=vec2(vUV.x-3.,vUV.y);
   vec2 coord=vec2(sprig.x,.927*sprig.y-.26*abs(sprig.x));
   vec3 ridge=texture2D(uGrain,coord*vec2(.033,.152)+vC.br*2.893).rgb-.5;
   float limit=max(abs(sprig.x)*.981,abs(sprig.y-.083)*.875);
   if(limit+.581*ridge.r+.328*ridge.g>.814)discard;
   c*=.924+.318*ridge.r+.225*ridge.b;
  }
  #endif
 }
 #ifndef PLANT_BATCH
 #ifdef PROFILE
 else if(m==52.){
  float h=vUV.y;
  float strap=1.-smoothstep(.043,.06,abs(h-1.298));
  vec3 webbing=c.g>.35?vec3(.163,.253,.218):vec3(.766,.547,.227);
  float hem=1.-smoothstep(.015,.028,abs(h-.415));
  float shadow=1.-smoothstep(.034,.102,abs(h-1.295));
  c=mix(c*(.884+.133*h-.243*shadow),webbing,max(strap,.68*hem));
  if(ds<15.&&uReflection<.5&&uLow<.5){
   // Rolled edge of an overlapping turn. The fractional turn lines
   // up exactly at the texture seam. Fade at the pixel footprint.
   float phase=11.*h-vUV.x;
   float aa=clamp(.5*fwidth(phase),.004,.46);
   float lip=fract(phase)-.5;
   float edge=(1.-smoothstep(.27,.49,aa))*(1.-strap);
   c*=1.+.136*granules.g+.077*grit+
     (.161*smoothstep(-.17-aa,.01-aa,lip)-.263*smoothstep(.0,.085,lip))*
       edge*(1.-smoothstep(.044,.194+aa,abs(lip)));
   float piping=abs(.025-abs(h-1.298));
   float stitch=.65+.32*cos(vUV.x*490.08845);
   float thread=1.-smoothstep(.001,.0037,piping);
   c+=vec3(.169,.153,.112)*thread*stitch*(1.-smoothstep(.012,.053,aa));
  }
 }
 #endif
 else if(m==7.&&uIndoor<.5&&n.y>.925&&c.r>.766&&c.g>.576&&ds<66.){
  // Road markings are horizontal, unlike signs and furniture on walls.
  above=p.y-gradeOf(texture2D(uOcc,mapUV(p.xz)));
  if(abs(above)<.46){
   c=mix(c,wornMark(c,p.xz,granules,ds),1.-smoothstep(42.,66.,ds));
   ao=texture2D(uAO,mapUV(p.xz)).r;
  }
 }
 else if(m==9.&&n.y>.83){
  vec3 rubber=texture2D(uGrain,p.xz*.211).rgb-.5;
  float worn=no(p.xz*vec2(.413,.182))-.5;
  c*=.974+.115*worn+.171*rubber.b;
  c+=.069*granules.g+.058*rubber.r;
 }
 #ifndef PRIMITIVE
 else if(m==53.){
  // The nosing has its own bevel. Keep the reveal, paired grip grooves
  // and sealant continuous through the white runners on the red bays.
  float h=(vUV.y-64.)*.0038;
  float top=smoothstep(-.011,.014,h);
  float recess=1.-smoothstep(.0,.077,abs(h+.042));
  c*=.96+.086*top-.093*recess+.09*granules.g;
  ao*=.831+.169*smoothstep(.0,.16,min(vUV.y,230.-vUV.y)*.004);
  if(ds<64.&&uReflection<.5){
   vec2 d=max(vec2(.00004),fwidth(vUV)*vec2(.0625,.0038));
   float g=abs(fract(vUV.x*.0625+.5)-.5);
   float gap=clamp((.5*(.0055+d.x)-g)/d.x,0.,min(1.,.0055/d.x));
   float edge=1.-smoothstep(.001,.01+.87*d.x,g);
   float foot=abs(abs(h-.065)-.014);
   float grip=clamp((.5*(.008+d.y)-foot)/d.y,0.,min(1.,.008/d.y));
   float heel=clamp((.5*(.016+d.y)-abs(h-.061))/d.y,0.,min(1.,.016/d.y));
   float width=1.-smoothstep(.017,.191,d.y);
   float chalk=1.-smoothstep(.003,.073+1.1*d.y,abs(h+.006));
   float drip=1.-smoothstep(.007,.029,abs(h+.041));
   c*=1.+(1.-smoothstep(25.,64.,ds))*
     (.081*heel-.195*grip-.358*gap-.04*edge+width*(.094*chalk-.118*drip));
   c+=vec3(.038,.04,.036)*chalk*width;
  }
 }
 else if(m==37.){
  // The walk outside the south gate has a muted, light centre and flush
  // shoulders. Keep the assumed joints faint. Signed lateral distance
  // stays continuous as the path winds or passes under dense crowns.
  float side=abs(vUV.x);
  float edge=smoothstep(.699,.707,side);
  vec2 cut=vec2(vUV.x*2.132+.5,vUV.y*2.452);
  vec2 aa=max(vec2(.001),fwidth(cut));
  vec2 sep=.5-abs(fract(cut)-.5);
  vec2 width=vec2(.005,.006);
  vec2 joint=(1.-smoothstep(width-.54*aa,width+.54*aa,sep))*min(vec2(1.),2.*width/aa);
  float fade=1.-smoothstep(9.,32.,ds);
  float variation=hash12(floor(cut)+vec2(14.63,32.9))-.5;
  float gritBand=smoothstep(.546,.846,side+.08*tint+.08*grit);
  c*=.989+.074*granules.g+.059*tint+.032*edge;
  c*=1.+fade*(.042*variation-.182*max(joint.x,joint.y*(1.-edge)));
  c-=vec3(.055,.061,.069)*gritBand*(.921+.65*granules.b+1.09*tint);
  c+=fade*vec3(.028,.023,.018)*granules.r;
  ao=texture2D(uAO,mapUV(p.xz)).r;
 }
 else if(m==32.||m==33.){
  // vUV follows metres along the kerb, so the running bond takes each
  // corner with the pavement. Fade the grout before it aliases.
  vec2 tile=vUV*(m==32.?vec2(4.16667,8.33333):vec2(1.667,2.5));
  vec2 pixel=max(fwidth(tile),vec2(.002));
  if(m==32.)tile.x+=.5*mod(floor(tile.y),2.);
  vec2 d=.5-abs(fract(tile)-.5);
  vec2 joint=m==32.?vec2(.014,.027):vec2(.005,.008);
  vec2 smoothGap=1.-smoothstep(joint-.54*pixel,joint+.54*pixel,d);
  vec2 mortar=smoothGap*min(vec2(1.),2.*joint/pixel);
  float nearPaver=1.-smoothstep(.29,1.06,max(pixel.x,pixel.y));
  float change=hash12(floor(tile)+vec2(23.7,17.4))-.5;
  c*=.987+nearPaver*((m==32.?.112:.059)*change-.271*max(mortar.x,mortar.y));
  c+=vec3(.005,.001,-.007)*change*nearPaver+.037*granules.g;
  ao=texture2D(uAO,mapUV(p.xz)).r;
 }
 else if(m==61.){
  // Damp leaf mould under the mondo grass. Resolve individual fibres
  // and the shadow of a rosette only within a few steps of the bank.
  float fade=1.-smoothstep(5.,18.,ds);
  c*=.95+.171*tint-.23*uWet;
  if(fade>.0&&uReflection<.5){
   vec4 crumb=texture2D(uGrain,p.xz*vec2(.369,.442))-.5;
   vec2 cell=fract(vUV*vec2(.2,1./17.)+vec2(.5,.026)+crumb.rg*.124)-.5;
   float root=1.-smoothstep(.046,.487,length(cell));
   c*=1.+fade*(.379*crumb.r+.358*crumb.g+.513*grit-.198*root);
   c+=fade*vec3(.127,.101,.056)*smoothstep(.149,.376,crumb.a+crumb.r);
   ao*=1.-fade*(.047+.284*root);
   n=normalize(n+vec3(crumb.r,.0,crumb.g)*(.537*fade));
  }
 }
 #endif
 #endif
 else if(m==10.){
  c*=.93+.14*no(uv*.55);
  #ifndef PRIMITIVE
  // Keep byte rows 10 and above free for the bridge deck.
  // The last columns of row zero carry dry stalks above the winter ice.
  if(vUV.x>234.5&&vUV.x<237.5&&vUV.y<9.5){
   if(vUV.x<235.5){
    // Continue the living lawn all the way to an uneven wet margin.
    vec2 g=p.xz;
    float soil=no(g*.19+3.82)-.5,tuft=no(g*1.26)-.5;
    vec3 grass=turfTint(soil,no(g*.085)-.5,no(g*.29+.1)-.5,tuft,false);
    float band=vUV.y+3.91*tuft+2.03*grit+2.85*tint;
    float edge=smoothstep(3.97,7.32,band);
    vec3 dry=vec3(.504,.397,.254)*(.938+.42*soil+.22*granules.b);
    c=mix(grass,dry,edge);
    c*=1.+.207*grit+.163*granules.g-.286*smoothstep(7.19,9.62,band);
   }else{
    // Fine pale seams through weathered gneiss. The water-darkened
    // footing reaches only a few centimetres above the soil.
    float bare=smoothstep(.24,5.,vUV.y+.624*grit);
    float bedding=dot(p,vec3(.238,.932,-.38));
    float r=no(p.xz*4.17+p.yy*7.56)-.5;
    float seam=abs(fract(bedding*3.78+.168*r+.159*tint)-.5);
    float dust=1.-smoothstep(.007,.063,seam);
    float near=1.-smoothstep(6.,21.,ds);
    c*=.933+.067*tint+.069*grit+.071*r+near*(.087*granules.b+.139*dust);
    c+=vec3(.034,.016,-.001)*smoothstep(.125,.437,r-.136*granules.g);
    c*=mix(vec3(.676,.73,.741),vec3(1.),bare);
    n=normalize(n+near*(.085*granules.gbr+vec3(.036,.127,.035)*tint));
    glint=.021+.109*(1.-bare);
    if(vUV.x>236.5){
     // Iron-rich bedding and a narrow olive wash along the pool.
     // Mica remains cool at grazing angles on the exposed top.
     float vein=cos(31.2*bedding+1.79*r+1.32*tint);
     float moss=smoothstep(.201,.45,r-.47*tint+.246*granules.g);
     c*=1.+near*(.048*vein+.089*tint+.121*grit);
     c=mix(c,vec3(.311,.334,.174)*(.86+.24*grit),moss*(.58-.389*bare)*near);
     glint+=.031+.076*uWet;
    }
   }
  }else if(vUV.x>183.5&&vUV.x<224.5&&vUV.y<8.5){
   // Split each plume along a pale rib, breaking the outer silhouette
   // into overlapping curls. Reuse the grain atlas. As the fronds shrink
   // their footprint averages into a single, narrower head of seeds.
   float side=step(204.,vUV.x);
   float x=.125*(vUV.x-192.-24.*side),u=abs(x),t=.125*vUV.y;
   float drift=t-.221*u+.045*u*u-.046*x-.017*tint;
   vec2 silk=vec2(u*6.1,drift*73.)+vec2(side*13.,step(0.,x)*71.);
   vec3 tuft=texture2D(uGrain,silk*.001953125).rgb-.5;
   float detail=1.-smoothstep(.026,.088,fwidth(t));
   float dry=dot(uGrowth,vec4(.843,.848,1.,.91));
   float hair=dot(tuft,vec3(.944,.434,.757));
   float barb=abs(fract(drift*25.+.37*tuft.r+.413*step(0.,x))-.5);
   float w=.544-.117*t+.228*(1.-u)+detail*(.72*hair+.167*grit+.217-.783*barb);
   if(u>max(.109,w*dry))discard;
   float vein=1.-smoothstep(.016,.096,u);
   c*=.978+.074*grit+.161*granules.b+detail*(.26*hair-.133*tuft.g+.125-.441*barb)+.162*vein;
   c*=1.+uGrowth.y*vec3(-.038,.015,-.053)+uGrowth.w*vec3(.084,.119,.151);
   n=normalize(n*.463+vec3(.24*x,.726+.231*t,.144*x)+tuft*.252);
   c*=1.+.23*smoothstep(.217,1.,dot(uSun,rd))*(1.-uNight);
  }else if(vUV.x>240.&&vUV.y<1.){
   c*=1.+uGrowth.x*vec3(.163,.091,-.079);
   float straw=.51*uGrowth.z+.82*uGrowth.w;
   c=mix(c,vec3(.988,.756,.491)*(.824+.31*tint),straw);
  }
  #endif
  if(n.y>.90&&c.g>c.r+.054&&ds<53.){
   // Include the 22.5 degree grass bank below the canteen lettering.
   // Upright turf catches the light in alternating directions.
   vec3 fibre=texture2D(uGrain,uv*vec2(.163,.049)).rgb-.5;
   float closeUp=1.-smoothstep(21.,53.,ds);
   // Vary the lay within a broad mowing pass. Avoid a repeated dark
   // band every metre across both natural pitches and the fields at 77.
   float lay=sin(p.x*1.27+2.6*tint+.72*fibre.g);
   c*=1.+closeUp*(.305*fibre.r+.102*granules.b+.017*lay);
   c+=vec3(.021,.035,.012)*closeUp*fibre.b;
   if(ds<12.&&uLow<.5&&uReflection<.5){
    vec3 tips=texture2D(uGrain,uv*vec2(.41,.167)+.007*fibre.gb).bgr-.5;
    float moss=1.-smoothstep(4.,12.,ds);
    c+=moss*(vec3(.102,.097,.048)*tips.b+vec3(.042,.075,.007)*tips.g);
   }
  }
 }
 // Short pile scatters skylight along a grazing edge. Use the existing
 // grain sample, keeping road paint and brick weathering off the fabric.
 if(fabric){
  float fuzz=1.-abs(dot(n,rd));
  c*=1.+.139*grit+.036*granules.g+.083*fuzz*fuzz;
  c+=vec3(.031,.021,.015)*fuzz*fuzz;
 }else if(m!=7.&&m!=6.&&m!=5.)c*=1.+.108*grit+.093*tint;
 if(uIndoor<.5&&uReflection<.5&&ds<85.&&!fabric&&m!=5.&&m!=6.&&m!=7.){
  float fade=1.-smoothstep(40.,85.,ds);
  above=p.y-gradeOf(texture2D(uOcc,mapUV(p.xz)));
  float h=max(0.,above);
  float dirt=1.-smoothstep(.0,.78+.38*tint,h);
  float upright=1.-smoothstep(.46,.83,abs(n.y));
  float age=no(uv*vec2(3.7,.64))-.495;
  float damp=(.055*age+.128*grit+.087*tint-.217)*dirt;
  c*=1.+(damp+.072*age)*upright*fade;
  ao*=1.-.21*(1.-smoothstep(.0,.28,h))*upright*fade;
  #ifndef PLANT_BATCH
  if(uFineLight>.5&&upright>.86&&glass<.99&&(m<2.5||m==34.||m>=18.&&m<30.)){
   // A wall facing an open lawn receives more skylight than a recessed
   // entry. Keep the darkening on the diffuse finish, off the windows.
   vec2 outwards=n.xz*3.11,side=vec2(-outwards.y,outwards.x);
   float mask=.46*courtyardMask(p,outwards*2.54)
             +.27*(courtyardMask(p,outwards+side)+courtyardMask(p,outwards-side));
   ao*=1.-.257*mask*fade*(1.-glass);
  }
  #endif
 }
 #ifdef PLANT_BATCH
 if(m==31.||m==13.||m==35.){
  if(vUV.x>8.76){
   // Inset a soft five-fold throat and dots of pollen. Isotropic widths
   // remove the bright centre as it shrinks to a handful of pixels.
   vec2 v=vUV-vec2(10.,0.);
   float r=length(v),aa=length(fwidth(v));
   float mu=v.y/max(.001,r),q=mu*mu;
   float curl=.5+.5*mu*(q*(16.*q-20.)+5.);
   float t=r+curl*(.175+.166*curl);
   if(t>1.011+.035*grit+.021*v.x)discard;
   float sharp=1.-smoothstep(.108,.375,aa);
   float rim=smoothstep(.75,1.076,t);
   float seam=smoothstep(.625,1.,curl)*smoothstep(.21,.691,r);
   vec3 glow=mix(vec3(.228,.158,.142),vec3(.133,.098,.053),uGrowth.z+uGrowth.w);
   float vein=cos(34.*mu+1.37*grit)*.026*sharp;
   vec3 bloom=c*(.588+.49*smoothstep(.132,.883,t)-.144*seam+vein)+glow*(rim+.173*grit);
   float heart=1.-smoothstep(.101,.187,r);
   vec2 bead=fract(10.7*v+vec2(.42,.19))-.5;
   float seeds=1.-smoothstep(.173,.472,length(bead));
   vec3 pollen=mix(vec3(.806,.457,.069),vec3(1.,.864,.381),seeds);
   float eye=heart*sharp*(1.-uGrowth.w);
   c=mix(mix(c,bloom,.436+.564*sharp),pollen,eye);
   n=normalize(n+.074*vec3(tint,grit,grit));
  }else if(m==13.&&vUV.y>8.5){
   // Double peonies have a blade coordinate on each individual petal.
   float x=vUV.x-3.,t=vUV.y-9.;
   float crease=5.71*x+.28*t+.063*tint;
   float fade=(1.-smoothstep(.16,.67,fwidth(crease)))*(1.-smoothstep(4.,11.,ds));
   float vein=(1.-smoothstep(.017,.136,abs(fract(crease)-.5)))*fade;
   float roll=.5+.5*cos(x*8.12+.43*t);
   c*=.84+.151*t+.084*roll+.077*vein+.086*grit;
   c+=vec3(.04,.027,.019)*t*t;
   sheen=c*vec3(.492,.357,.259)*(.582+.53*max(0.,dot(-n,uSun)))*(1.-uNight);
   ao*=.739+.261*smoothstep(.0,.772,t);
  }else if(vUV.x>7.89){
   c=mix(vec3(.134,.276,.077),vec3(.232,.417,.128),smoothstep(-1.93,-.48,vUV.y));
  }else if(m==31.&&vUV.y>1.51){
   float d=vUV.y-6.;
   c*=mix(.712+.432*smoothstep(-2.31,.381,d),1.,uGrowth.w);
   c+=vec3(.407,.238,.33)*smoothstep(.063,.874,d)*(1.-uGrowth.w);
  }
 }
 #endif
 bool shrub=m==8.||m==30.||m==31.||m==35.;
 #ifndef PLANT_BATCH
 if(uWet>.001&&uIndoor<.5&&ds<89.&&(m==0.||m==1.||m==2.||m==34.)){
  float exposed=smoothstep(-.17,.23,shelterEdge(p));
  float wet=uWet*exposed*(1.-smoothstep(52.,89.,ds));
  float pooling=smoothstep(.11,.91,n.y);
  wet*=clamp(.51+.51*pooling+.35*tint,.0,1.)*mix(uWet,1.,pooling);
  c*=1.-wet*(m==1.?.25:.15);
  float grazing=1.-abs(dot(n,rd));
  c=mix(c,uHorizon,wet*grazing*grazing*(.081+.17*pooling));
  glint+=.23*wet;
 }
 #endif
 if(uSeason>2.5&&uSeasonTurn<1.&&(n.y>.21||shrub)&&m!=5.&&m!=6.&&uIndoor<.5&&m!=7.&&m!=56.){
  vec3 bareColour=c,bareNormal=n;
  float bareGlint=glint;
  // Snow catches on the roof and outer walk. Feather its edge just
  // inside the eaves, keeping the benches and central planks dry.
  float flank=n.y+.26*tint+.18*grit;
  float cover=.875*smoothstep(.549,.855,flank);
  if(shrub){
   #ifdef PLANT_BATCH
   if(vUV.y>1.5&&vUV.y<2.&&vUV.x>4.5&&vUV.x<7.5){
    // Snow catches on upward blades and gathers in the hollows.
    // Read the same projections as the leaves to avoid sliding stripes.
    float seat=.58*vPane+.42*n.y+.541*winterTip.r+.185*winterTip.g;
    cover=.961*smoothstep(.231,.766,seat+.431*winterTip.w);
    c*=.96+.271*winterTip.b+.117*winterTip.w;
    c+=vec3(.013,.032,.047)*(1.-cover);
    n=normalize(mix(n,vec3(.19*winterTip.g+.91*n.x,.49*n.y+.48*vPane+.219,.849*n.z+.145*winterTip.r),cover));
   }else
   #endif
   {
   // A hedge holds a continuous blanket across the clipped tips. Vary
   // the depth in leaf-sized patches, independent of the facet edges.
   vec2 cut=vec2(.79*p.x+.615*p.z,p.y-.513*p.x+.657*p.z);
   // Turn the projection on edge-on surfaces so deep green branches
   // are still dusted in patches, without a continuous diagonal stripe.
   #ifdef PLANT_BATCH
   if(abs(dot(n,vec3(-.472,-.641,.606)))<.231)cut=vec2(.88*p.x-.48*p.z,p.y+.31*p.x+.55*p.z);
   #endif
   vec4 bed=texture2D(uGrain,cut*.0249)-.5;
   float lobe=.329*bed.r+.185*bed.g;
   float tip=0.;
   if(ds<32.&&uLow<.5&&uReflection<.5)
    tip=(texture2D(uGrain,cut*.581).a-.496)*(1.-smoothstep(13.,32.,ds));
   float seat=n.y;
   #ifdef PLANT_BATCH
   if(vUV.x>4.5){
    float local=vPane;
    // Dried flower cups expose both sides. The same thin deposit
    // covers the lip whichever side is being viewed.
    if(m==31.||m==35.){
     seat=.586+.327*local+.201*abs(n.y);
     n=normalize(vec3(n.x,.462+.631*abs(n.y),n.z));
    }else if(vUV.x>10.&&vUV.y< -2.){
     // Snow lodges on the crest of each blade and slips from the
     // exposed tip. Leave the upright centre and sheath dark green.
     float t=clamp(vUV.y+4.,0.,1.);
     float crest=smoothstep(.17,.5,t)*(1.-smoothstep(.72,1.,t));
     seat=.441*crest+.528*n.y-.286-.161*abs(vUV.x-12.);
     n=normalize(n+vec3(.0,.18*crest,.0));
    }else{
     seat=local*.982+.249;
     n=normalize(vec3(.813*n.x,.181*n.y+.755*local+.221,.813*n.z));
    }
   }else if(sprout){
    seat=.296+.742*vPane+.228*n.y+.142*(vUV.y-.674);
    lobe*=1.253;
    n=normalize(vec3(.875*n.x,.418+n.y,.875*n.z));
   }else if(vUV.x>1.45){
    float rim=max(abs(vUV.x-3.),.738*abs(vUV.y-.092));
    seat=mix(seat,.582-.531*rim,.629);
    lobe*=1.798;
    c=mix(c,vec3(.196,.328,.251),.34);
   }
   #endif
   float cap=seat+lobe+.244*tip+.127*grit;
   cover=.955*smoothstep(.137,.681,cap);
   c*=.935+.22*bed.b+.167*tip;
   c+=vec3(.014,.033,.038)*(1.-cover);
   n=normalize(n+vec3(.23*bed.x,.248*cover,.22*bed.y));
   }
  }else if(m==12.||m==15.||m==16.){
   // A narrow broken shelf of snow follows the real upper side of
   // each limb, including the long shallow shoulders of the ginkgo.
   vec2 q=vec2(p.x+.71*p.z,p.y+.543*p.x-.711*p.z);
   float drift=no(q*6.21)-.5;
   cover=.955*smoothstep(.208,.546,n.y+.265*drift+.179*grit);
   n=normalize(n+vec3(.138*drift,.386*cover,.156*grit));
  }
  // Wind-scoured patches remain on the steps and elevated walks. On
  // foliage the broken snow line follows the smaller branches and leaves.
  float dust=.064*granules.g+.079*tint;
  if(ds<66.&&uLow<.5&&uReflection<.5){
   vec2 crust=texture2D(uGrain,p.xz*vec2(.0059,.0073)).gb-.5;
   dust+=(.124*crust.x+.061*crust.y)*(1.-smoothstep(21.,66.,ds));
  }
  if((m==0.||m==34.)&&above< -9999.)above=p.y-gradeOf(texture2D(uOcc,mapUV(p.xz)));
  if(m==32.||m==33.||m==37.||((m==0.||m==34.)&&above<3.))
   cover*=.54+.439*smoothstep(-.078,.096,dust);
  if(m==9.)cover*=.429+.245*smoothstep(-.061,.064,dust);
  #ifndef PRIMITIVE
  if(m==10.&&vUV.y>9.5){
   // The curved deck on Xiuyuan Road is above the DEM. Its UVs follow
   // the span, with byte rows 10..210 spanning both 4.12 m carriageways.
   // Align four swept ruts to the same wheel offsets as land.wheelPaths.
   float side=(vUV.y-110.)*.0412;
   vec2 rut=texture2D(uGrain,vec2(vUV.x*.0038,side*.013)).rg-.5;
   float track=abs(abs(abs(side+.061*rut.r)-1.879)-.724);
   float swept=1.-smoothstep(.09,.379,track+.065*rut.g+.27*dust);
   float bank=smoothstep(3.35,4.11,abs(side)+.22*rut.r+.8*dust);
   float snow=.155+.092*rut.g+.68*dust+.54*bank;
   cover=clamp(snow,.014,.87)*(1.-.915*swept);
   c*=1.+.138*granules.b+.128*rut.g-.086*swept;
   glint=.089+.117*swept;
  }
  #endif
  float edge=shelterEdge(p);
  if(edge<.06)cover*=smoothstep(-.36,0.,edge+.16*tint+.042*grit);
  float stamped=.0;
  if(uLow<.5&&uReflection<.5&&n.y>.64&&ds<10.)
   stamped=trackMark(p,ds)*smoothstep(.013,.31,cover);
  // Melt the relief and the rim as well as the white colour. Otherwise
  // the same bed flips its lighting when the winter program switches.
  if(uSeasonTurn>0.){
   c=mix(c,bareColour,uSeasonTurn);
   n=mix(n,bareNormal,uSeasonTurn);
   n*=inversesqrt(max(.000001,dot(n,n)));
   glint=mix(glint,bareGlint,uSeasonTurn);
   stamped*=1.-uSeasonTurn;
  }
  cover*=(1.-.807*stamped)*(1.-uSeasonTurn);
  c=mix(c,vec3(.929,.955,.988)*(1.+dust),cover)*(1.-.188*stamped);
  sheen*=1.-cover;
  glint*=1.-.83*cover;
 }
 // Round only the lighting normal. Keep material projections, occluders,
 // silhouettes and the shadow bias on the original architectural planes.
 vec3 planeNormal=n;
 #if defined(PRIMITIVE) && !defined(PLANT_BATCH)
 if(vChamfer.w>0.&&ds<37.){
  float px=max(.0006,ds*.00082),r=vChamfer.w;
  vec2 gap=vSection.zw-abs(vSection.xy);
  float fade=(1.-smoothstep(16.,37.,ds))*r/(r+.56*px);
  if(min(gap.x,gap.y)<r+px){
   vec2 turn=sign(vSection.xy)*(1.-smoothstep(vec2(-.23*px),vec2(r+px),gap))*fade;
   vec3 roll=vChamfer.xyz*turn.x+cross(vN,vChamfer.xyz)*turn.y;
   n=normalize(n+.88*roll);
   float edge=length(turn);
   float rim=clamp(.4+.64*n.y,.0,1.);
   float polish=m==3.||m==36.?.14:m==2.?.052:.025;
   sheen+=polish*edge*rim*mix(uHorizon,uZenith,.32)*(.94-.35*uNight);
   ao*=1.-.13*edge*(1.-rim);
  }
 }
 #endif
 float facingSun=dot(n,uSun);
 float sh=0.;
 #ifndef PRIMITIVE
 if(m==55.){
  if(facingSun>.001)sh=carvedShadow(p,n);
  if(ds<28.){
   vec2 stoneUV=p.xy+p.z*vec2(.627,-.339);
   vec3 grain=texture2D(uGrain,stoneUV*1.82).rgb-.5;
   c*=1.+(.017*grain.r+.009*grain.b+.004*grit)*(1.-smoothstep(7.,28.,ds));
  }
 }else
 #endif
 if(facingSun>.001||glass>.003)sh=directShadow(p,planeNormal);
 float glancing=sh*smoothstep(.001,.116,facingSun);
 vec3 o=illuminate(c,n,p,sh,ao);
 // Return a little amber light from the recessed lining. Keep the
 // outside dimmer and let the snow on the crown retain its sky colour.
 if(fabric)o+=c*vec3(.131,.073,.029)*uNight*(m==56.?1.:.52-.39*max(n.y,0.));
 // The reflected sky has already been lit. Apply local occlusion to
 // the return, without multiplying it by the sun for a second time.
 o+=sheen*(.36+.64*ao)*(.74+.26*glancing);
 // Warm transmission through backlit leaves, including their reflection.
 if(uFineLight>.5&&m==8.&&uGrowth.w<1.&&uIndoor<.5){
  float facing=max(0.,dot(rd,uSun));
  float wrap=facing*facing*facing*(.38+.62*abs(dot(n,uSun)));
  o+=c*vec3(.59,.48,.22)*wrap*ao*(1.-uNight)*(1.-uWeather.y)*(1.-uGrowth.w);
 }
 #ifndef PLANT_BATCH
 // Light returned by the open apron and the pair of brass lanterns at the
 // southwest gate. Use the actual pier and lintel coordinates in westGate.
 // A narrow sky opening remains below the cap, on either side of the arch.
 vec3 gate=p-uGateBase;
 if(uIndoor<.5&&ds<51.&&abs(gate.y)<7.2+uGateLift&&dot(gate.xz,gate.xz)<115.&&
    (m==34.||m==11.||m==3.||m==0.||m==6.)){
  float depth=dot(gate.xz,uGateAxis.yx);
  vec2 bay=abs(vec2(dot(gate.xz,uGateAxis*vec2(1.,-1.)),depth));
  float lateral=abs(bay.x-5.642);
  // The raised lintel and both sconces share the additional course.
  // Recover their original light-space ordinate above the extended plaque.
  float y=gate.y-uGateLift*smoothstep(.50,3.678+uGateLift,gate.y);
  float fade=(1.-smoothstep(29.,51.,ds))*(1.-smoothstep(7.24,7.62,bay.x))*(1.-smoothstep(1.44,1.7,bay.y));
  // The opal strip sits proud of the plaque on both faces. Its brass
  // caps shade the ends. The hand-painted ink is a separate flat finish.
  float lit=fade*smoothstep(.03,.61,uNight);
  float height=abs(y-4.217);
  if(m==6.){
   if(lateral<.14&&height<.36){
    float core=(1.-smoothstep(.072,.343,height))*(1.-.49*smoothstep(.074,.127,lateral));
    c*=mix(vec3(1.),vec3(.63,.46,.35)+vec3(.43,.47,.44)*core,lit);
   }
  }else{
   float side=abs(dot(n.xz,uGateAxis.yx));
   float lip=smoothstep(5.38,5.83,y)*(1.-smoothstep(5.83,5.94,y));
   float lintel=smoothstep(5.84,5.94,y)*(1.-smoothstep(6.55,6.67,y));
   float roll=smoothstep(6.23,6.65,y);
   float shaft=(1.-smoothstep(.606,.707,lateral))*smoothstep(.12,.94,y)*(1.-smoothstep(4.29,5.52,y));
   float pier=shaft*(.34+.66*side)*(.83+.17*smoothstep(.67,.89,bay.y));
   float skylight=(.074+.113*roll)*lintel*side+.136*pier;
   float rim=(1.-smoothstep(.0,.076,abs(y-5.843)))+.83*smoothstep(6.51,6.68,y);
   float bounce=(1.-uNight)*(1.-.65*uWeather.y)*fade;
   o*=1.-.21*lip*(1.-smoothstep(.74,1.36,bay.y))*fade;
   o+=c*bounce*(vec3(.69,.73,.81)*skylight+uDirect*(.142*rim+.067*pier*side));
   vec3 q=vec3(lateral,max(height-.275,.0)*.77,bay.y-1.104);
   float brass=(.18+.82*side)*smoothstep(.39,.84,bay.y)/(1.+8.4*dot(q,q));
   // The short reverse plaque has a lower drip. A soft penumbra beneath
   // each lip leaves room for the first brush stroke on the porcelain.
   float below=depth>.0?3.678+uGateLift-gate.y:2.999-gate.y;
   float drip=smoothstep(-.014,.03,below)*(1.-smoothstep(.03,.246,below));
   brass*=1.-.72*drip*(1.-smoothstep(.304,.38,lateral));
   if(uLow<.5&&m==34.&&lintel>.0&&bay.y>1.38){
    // Runoff stays pinned to the granite cap. Two elongated frequencies
    // break up the streaks without projecting them onto either inscription.
    float u=dot(gate.xz,uGateAxis*vec2(1.,-1.));
    float streak=no(vec2(47.*u,1.39*y))*.36+no(vec2(7.8*u,1.63*y))*.64;
    float dirt=smoothstep(.47,.84,streak)*(.45+.55*roll);
    o*=1.-vec3(.15,.16,.17)*dirt*lintel*fade*side;
   }
   // Return from the round downlight and the two short strips under
   // the drip. The front of the lintel itself sees the open sky.
   vec2 lamp=vec2(bay.x,bay.y*1.39);
   vec2 strip=vec2(max(.0,abs(bay.x-6.713)-.32),bay.y-1.09);
   float centre=(1.-smoothstep(5.47,5.87,y))/(1.+1.33*dot(lamp,lamp));
   float wings=1./(1.+9.4*dot(strip,strip));
   float soffit=smoothstep(5.12,5.46,y)*(1.-smoothstep(5.78,5.88,y));
   float pool=(.41*centre+.28*wings)*soffit;
   float cool=.32*lintel*side+.61*soffit+shaft*(1.-.73*side);
   o+=c*lit*(vec3(1.,.607,.247)*(.62*brass+pool)+vec3(.034,.071,.148)*cool);
  }
 }
 // Light grazing the main entrance. The square pier spacing and the
 // pendant positions match portico() in the building's local frame.
 vec3 entry=p-uHallRoof.xyz;
 if(ds<122.&&uIndoor<.5&&uNight>.001&&dot(entry.xz,entry.xz)<225.&&abs(entry.y)<8.){
  float x=dot(entry.xz,uHallAxis.xy*vec2(1.,-1.));
  float z=dot(entry.xz,uHallAxis.yx),h=entry.y+7.019;
  if(z>-.21&&abs(x)<12.35){
   float side=abs(x)-min(floor(abs(x)/4.018),1.)*4.018-2.009;
   float height=abs(h-4.298);
   float lit=smoothstep(.0,.67,uNight)*(1.-smoothstep(85.,122.,ds));
   lit*=smoothstep(-.21,.33,z)*(1.-smoothstep(10.63,12.35,abs(x)));
   if(m==6.){
    // Light through the cylindrical milk glass falls off as the ray
    // grazes the copper stiles. Retain the ivory centre of each pendant.
    vec3 opal=vec3(.61,.43,.276);
    if(z>4.3){
     vec2 centre=vec2(side*sign(x),z-4.672);
     vec2 ray=vec2(dot(rd.xz,uHallAxis.xy*vec2(1.,-1.)),dot(rd.xz,uHallAxis.yx));
     float edge=abs(centre.x*ray.y-centre.y*ray.x);
     float core=(1.-.74*smoothstep(.031,.222,edge))*(1.-.82*smoothstep(.054,.568,height));
     // Leave headroom for the glow sprite, strongest on the lamp axis.
     opal+=vec3(.327,.266,.303)*core;
    }else opal+=vec3(.412,.431,.474)*(1.-smoothstep(6.53,6.794,h));
    c*=mix(vec3(1.),opal,lit);
   }else{
    vec3 q=vec3(side,max(0.,height-.533)*.51,z-4.727);
    float column=1./(1.+2.53*dot(q,q));
    float front=max(.0,dot(n.xz,uHallAxis.yx));
    float neck=smoothstep(5.64,6.64,h)*(1.-smoothstep(6.93,7.72,h));
    // Five octagons on the centreline of the bays, offset by half a
    // bay from the four wall lights. Keep the drip outside their pools.
    float bay=abs(x)-min(floor(abs(x)/4.018+.5),2.)*4.018;
    vec2 lamp=vec2(bay,z-2.55);
    float ceiling=neck*(1.-smoothstep(4.15,5.37,z));
    float pendant=1./(1.+1.67*dot(lamp,lamp));
    float porch=(1.-smoothstep(2.91,6.69,h))*(1.-smoothstep(3.22,8.44,z));
    float beam=column*(.405+.37*neck)*(.32+.68*front);
    beam+=ceiling*(.074+.48*pendant)+.072*porch;
    // Horizontal treads see the sconces. The risers face the square.
    float steps=smoothstep(3.66,5.02,z)*(1.-smoothstep(5.04,8.04,z))*(1.-smoothstep(1.19,1.69,h));
    beam+=steps*max(.0,n.y)*.151/(1.+.91*side*side);
    o+=lit*((c*.84+.15)*vec3(1.,.63,.302)*beam+c*vec3(.033,.057,.094)*steps*front);
   }
  }
 }
 if(m==1.&&uSeason>2.5&&uNight>.01&&ds<245.){
  vec2 delta=p.xz-uLingxiRoof.xy;
  if(abs(delta.x)<31.&&abs(delta.y)<70.){
   // Reflected light on the red brick at the east entrance. The six
   // reveals in each cheek are paired on the same spacing as lingxi().
   vec2 wall=lingxiLocal(delta);
   float h=p.y-uLingxiRoof.z+23.297;
   float facing=smoothstep(-12.,-2.,wall.y)*(1.-smoothstep(1.4,5.,wall.y));
   vec3 bay=readingRecess(wall.x,h);
   float spill=(1.-smoothstep(.36,1.52,bay.x))*(1.-smoothstep(.84,2.05,abs(bay.y)));
   spill*=.232+.616*smoothstep(.066,.563,bay.z);
   spill*=smoothstep(2.65,4.12,h)*(1.-smoothstep(22.26,23.24,h));
   float reveal=exp(-.514*abs(abs(wall.x)-10.98))*(1.-smoothstep(19.,24.,h));
   float strength=facing*(.68+.32*uNight)*smoothstep(.01,.42,uNight)*(1.-smoothstep(177.,245.,ds))*(1.-uSeasonTurn);
   o+=strength*c*(vec3(.231,.138,.103)+vec3(.248,.24,.123)*(spill+.53*reveal));
  }
 }
 // Under the graduate portico: the canopy shades the upper stone and
 // jambs. Two opal strips bounce warm light onto the red piers at dusk.
 // The frame comes from the mapped doorway, not a screen-space effect.
 #ifndef PLANT_BATCH
 vec3 porch=p-uGradPorch.xyz;
 if(ds<50.&&dot(porch.xz,porch.xz)<77.&&abs(porch.y-3.2)<4.2&&m!=6.&&glass<.01){
  vec2 local=gradLocal(porch.xz);
  float x=abs(local.x),z=local.y;
  float bay=(1.-smoothstep(5.69,5.88,x))*smoothstep(-.21,.07,z)*(1.-smoothstep(2.12,3.12,z));
  float below=6.74-porch.y;
  float interior=bay*smoothstep(-.03,.05,below)*(1.-smoothstep(35.,50.,ds));
  float corner=(1.-smoothstep(.0,.53,min(abs(below),abs(x-5.69))))*.23;
  float foot=1.-smoothstep(.0,.42,abs(porch.y));
  o*=1.-interior*(.083+corner+.154*foot);
  vec2 light=vec2(x-2.319,z-1.03);
  float pool=1./(1.+dot(light,light)*.84+below*below*.143);
  float wash=1.-smoothstep(.12,1.26,abs(x-4.24));
  float raised=smoothstep(.0,6.74,porch.y);
  vec3 warmth=vec3(1.,.694,.39)*uNight;
  o+=c*interior*(warmth*(.67*pool+.21*wash*raised)+vec3(.04,.047,.051)*(1.-raised)*(1.-uNight));
 }
 #endif
 if(uIndoor>.5&&abs(p.x-6300.)<3.){
  o=dormLight(o,p,n,rd,m);glint=0.;glass=0.;
 }else if(uIndoor>.5&&uChamber.x>0.&&abs(p.x-uChamber.x)<38.){
  o=roomLight(o,p,n,rd,m);glint=0.;
 }
 if(glass>.003)o=mix(o,glassTone(c,rd,n,p,st)*(.86+.14*sh),glass*.96);
 #ifndef PRIMITIVE
 if(rebound>.0)o+=rebound*vec3(1.,.643,.317);
 if(m==17.&&uNight>.01){
  // The sports hall has continuous glazing. Carry the interior galleries
  // and lighting across the mullions, with parallax behind the curtain wall.
  float localX=p.x+rd.x*3.6;
  float localY=p.y+rd.y*3.6;
  float span=fract((localX+1.45)/5.6),tier=fract((localY+1.22)/4.72);
  float arc=sin((localX-317.)*.078);
  float edge=max(.008,.62*fwidth(tier));
  float rail=smoothstep(.044,.086,abs(tier-.13));
  rail*=smoothstep(.007,.023,abs(tier-.359));
  float pier=smoothstep(.019,.066,abs(span-.5));
  float lamp=1.-smoothstep(.013,.021+edge,abs(tier-.864));
  lamp*=1.-smoothstep(.28,.37,abs(fract(span+.5)-.5));
  vec3 glow=mix(vec3(.162,.231,.313),vec3(.793,.65,.421),(.5+.36*arc)*mix(.59,1.,tier));
  glow*=.48+.47*rail*pier;
  glow+=vec3(.967,.87,.593)*lamp*.68;
  o=mix(o,glow,.88*uNight);
 }
 #endif
 #endif
 if(uNight>.01&&uIndoor<.5&&ds<135.){
  if(above< -9999.)above=p.y-gradeOf(texture2D(uOcc,mapUV(p.xz)));
  float layer=max(0.,above);
  o+=pavementLight(p,layer)*(c*.66+.114)*(.64+.36*n.y)*(1.-smoothstep(96.,135.,ds));
  o+=localLight(p,n,rd,c*(1.-.63*glass),ds,.082+glint*1.28+.65*glass);
 }
 #ifndef PLANT_BATCH
 if(m==36.){
  // Dark cast bronze in the shade. Diffuse skylight across the upper
  // planes and a warm ground return under the shoulders pick out the
  // relief without a second environment map or an extra drawing pass.
  vec3 reflected=reflect(rd,n);
  float top=smoothstep(-.36,.57,reflected.y);
  float band=smoothstep(-.14,.39,reflected.x)*smoothstep(-.34,.36,reflected.y);
  float rim=pow(1.-clamp(abs(dot(rd,n)),0.,1.),2.);
  float rough=.96+.156*granules.g+.069*tint;
  vec3 bounce=mix(vec3(.054,.034,.021),vec3(.106,.143,.185),top);
  o+=bounce*(.211+.537*band+.364*rim)*rough*(1.-.882*uNight);
  o*=rough;
  glint=.302;
 }
 if(glint>.0&&glancing>.0){
  float finish=m==3.?58.:m==34.?36.:24.;
  float power=mix(finish,24.,smoothstep(14.,56.,ds));
  float spec=pow(max(0.,dot(reflect(rd,n),uSun)),power);
  o+=uDirect*spec*glancing*glint*(.69+.31*power/24.);
 }
 if(emission>.0)o=mix(o,c*1.2+vec3(.1,.06,.0),.18+.82*uNight);
 #endif
 gl_FragColor=vec4(air(o,p,ds),1.);
}`,{},'surface');


const shapeBank=new Map();
// The many rails, posts and wheels share a few cylinder templates.
// Both caps are planar with affine UVs: fan from a rim vertex to save
// two triangles per end and all the repeated centre vertex transforms.
// A pointed end also has one zero-area side triangle per segment.
function roundSolid(top,bottom,sides){
 const g=new T.CylinderGeometry(top,bottom,1,sides),index=g.index.array;
 const compact=[];
 for(const group of g.groups){
  const {start,count,materialIndex}=group;
  group.start=compact.length;
  if(!materialIndex){
   for(let i=start;i<start+count;i+=6){
    if(top)compact.push(index[i],index[i+1],index[i+2]);
    if(bottom)compact.push(index[i+3],index[i+4],index[i+5])
   }
  }else{
   const anchor=index[start+(materialIndex===1?0:1)];
   for(let i=start+3;i<start+count-3;i+=3)compact.push(anchor,index[i],index[i+1])
  }
  group.count=compact.length-group.start
 }
 g.setIndex(compact);
 return g
}
function geomOf(type){
 if(!shapeBank.has(type)){
  let g;
  if(type==='b')g=new T.BoxGeometry(1,1,1);
  else if(type.startsWith('air-guard'))g=intakeGeometry(Number(type.split(':')[1])||0);
  else if(type.startsWith('goal-')){
   const [frame,level]=type.split(':');
   g=goalFrame(...frame.slice(5).split(',').map(Number),Number(level)||0);
  }
  else if(type.startsWith('tree-guard'))g=treeGuardShape(Number(type.split(':')[1])||0);
  else if(type.startsWith('bench-iron'))g=benchIron(Number(type.split(':')[1])||0);
  else if(type.startsWith('lamp-')){
   const [part,level]=type.split(':');
   const band=Number(level)||0;
   g=part.startsWith('lamp-road-')?streetLightShape(part.slice(10),band):lampTemplate(part==='lamp-glass',band);
  }
  else if(type[0]==='o'){let n=+type.slice(1);g=new T.SphereGeometry(1,n,ceilN(n*.61))}
  else {const [,n,a,b]=type.split(':');g=roundSolid(a/20,b/20,+n)}
  shapeBank.set(type,g);
 }
 return shapeBank.get(type);
}
function ceilN(n){return Math.ceil(n)}
// One identity transform owns the visible subset of the static campus. Its
// objects have no children or scene events. Dynamic meshes use normal add /
// remove. Compacting this list avoids traversing every campus building on
// every camera, shadow pass and indoor frame.
const staticStage=new T.Group();
staticStage.name='校园固定景物';
staticStage.matrixAutoUpdate=staticStage.matrixWorldAutoUpdate=false;
scene.add(staticStage);
let sceneryIndex=null;
// The visibility index needs these same local boxes just once, after
// assembly. Feed its position-attribute cache during the sphere pass.
let assemblyBoxes=new WeakMap();
// Fixed faces, terrain and local tree patches use raw XYZ triples.
// Match Three's box midpoint and test every vertex in double precision,
// including points outside the index or the current winter draw range.
function staticSphere(g){
 const p=g.attributes?.position,a=p?.array,base=T.BufferAttribute.prototype;
 if(!(a instanceof Float32Array||a instanceof Int16Array)||!a.length||!p.isBufferAttribute||p.isGLBufferAttribute||
    p.itemSize!==3||p.count*3!==a.length||p.normalized||g.morphAttributes?.position||
    p.getX!==base.getX||p.getY!==base.getY||p.getZ!==base.getZ||
    g.computeBoundingSphere!==T.BufferGeometry.prototype.computeBoundingSphere)return g.computeBoundingSphere();
 const n=a.length;
 let x0=a[0],x1=x0,y0=a[1],y1=y0,z0=a[2],z1=z0,r2=0;
 for(let i=3;i<n;i+=3){
  const x=a[i],y=a[i+1],z=a[i+2];
  x0=min(x0,x);x1=max(x1,x);
  y0=min(y0,y);y1=max(y1,y);
  z0=min(z0,z);z1=max(z1,z)
 }
 const cx=(x0+x1)*.5,cy=(y0+y1)*.5,cz=(z0+z1)*.5;
 for(let i=0;i<n;i+=3){
  const x=cx-a[i],y=cy-a[i+1],z=cz-a[i+2];
  r2=max(r2,x*x+y*y+z*z)
 }
 // Preserve diagnostics for non-finite data.
 if(!Number.isFinite(r2))return g.computeBoundingSphere();
 const sphere=g.boundingSphere||(g.boundingSphere=new T.Sphere());
 sphere.center.set(cx,cy,cz);sphere.radius=sqrt(r2);
 if(assemblyBoxes){
  const b=new T.Box3();
  b.min.set(x0,y0,z0);b.max.set(x1,y1,z1);
  assemblyBoxes.set(p,b)
 }
}
function staticItem(mesh,lod=0,shade=true){
 mesh.updateMatrix();mesh.updateMatrixWorld(true);
 mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false;
 mesh.visible=false;sceneryIndex=null;
 if(shade)mesh.layers.enable(2);
 if(mesh.isInstancedMesh){if(!mesh.boundingSphere)mesh.computeBoundingSphere()}
 else staticSphere(mesh.geometry);
 const local=mesh.isInstancedMesh?mesh.boundingSphere:mesh.geometry.boundingSphere;
 const sphere=mesh.userData.localPatch?local.clone().applyMatrix4(mesh.matrixWorld):local,c=sphere.center;
 savedMeshes.push({obj:mesh,x:c.x,y:c.y,z:c.z,r:sphere.radius,lod});
}
function flatGeom(p,n,c,uv,idx){
 let g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 if(n)g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
 if(c)g.setAttribute('finish',new T.Uint8BufferAttribute(c,4,true));
 if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 if(idx)g.setIndex(idx);
 return g;
}
// A six-sided 5 cm grab rail can be conspicuous at arm's length
// even while a much taller lamp across the road only covers a pixel.
// Use the larger horizontal radius for turned parts. On oval meshes
// include the vertical axis as well. Keep authored polygons and
// structural profiles unchanged.
function curveBands(o,m,stride){
 if(o.lod===8||o.cycleRef||m[3*stride/4]>3800)return;
 if(o.kind==='tree-guard')return {scale:7.61};
 const ball=o.kind[0]==='o',limb=o.kind.endsWith(':limb');
 if(!(ball||o.kind.startsWith('c:')))return;
 const n=ball?+o.kind.slice(1):+o.kind.split(':')[1];
 if(limb)return {scale:n===5?7.63:4.47};
 const c=stride/4;
 let radius=0;
 for(let i=0;i<m.length;i+=stride){
  for(let j=i;j<i+stride-c;j+=c){
   if(!ball&&j===i+c)continue;
   radius=max(radius,m[j]**2+m[j+1]**2+m[j+2]**2)
  }
 }
 radius=sqrt(radius);
 let fine=0;
 // Only the round templates chosen automatically in Builder. Modelled
 // polygon columns and long runs can keep their original top mesh.
 if(m.length<=stride*48){
  if(ball&&radius<.72)fine=n===6?10:n===9?14:0;
  if(!ball&&radius<.36)fine=n===6?12:n===7?14:n===10?18:0
 }
 return {scale:min(10.15,max(1.32,.634/(radius+.035))),fine}
}

// Reuse colour and transform buffers for every resolution. Never decimate
// structural runs (LOD 8), borrowed bicycle parts or handmade silhouettes.
function roundedDetail(o,original,curve){
 if(o.kind.startsWith('dut-plant-')&&typeof courtPlantDetail==='function'){
  const levels=courtPlantDetail(o.kind,original);
  return o.kind==='dut-plant-shrub'&&typeof hedgeTips!=='undefined'?hedgeTips.topiary(hedgeTips.crown(levels)):levels
 }
 if(o.kind==='air-guard'||o.kind.startsWith('lamp-')||o.kind.startsWith('goal-')||o.kind==='bench-iron'||o.kind==='tree-guard'){
  const levels=[original],count=o.kind==='air-guard'?3:4;
  for(let i=1;i<count;i++){
   const shape=geomOf(o.kind+':'+i);
   if(shape.attributes.finish){levels.push(shape);continue}
   const g=new T.BufferGeometry();
   g.index=shape.index;g.attributes={...shape.attributes,finish:original.attributes.finish};
   levels.push(g);
  }
  return levels;
 }
 const ball=o.kind[0]==='o',pole=o.kind.startsWith('c:');
 if((!ball&&!pole)||o.lod===8||o.cycleRef)return;
 const n=ball?+o.kind.slice(1):+o.kind.split(':')[1];
 const cache=new Map([[n,original]]);
 function version(target){
  const count=min(target,curve?.fine||n);
  if(!cache.has(count)){
   const master=geomOf(ball?'o'+count:o.kind.replace(/^c:\d+:/,'c:'+count+':'));
   const g=new T.BufferGeometry();g.index=master.index;g.attributes={...master.attributes};
   g.setAttribute('finish',original.attributes.finish);
   if(original.attributes.taper)g.setAttribute('taper',original.attributes.taper);
   cache.set(count,g);
  }
  return cache.get(count);
 }
 if(curve?.fine){
  const close=version(curve.fine),levels=[close,original,version(ball?6:n>=10?7:5),version(ball?5:n>=10?5:4)];
  const bounds=original.boundingSphere.clone();
  for(const g of levels){
   if(!g.boundingSphere)g.computeBoundingSphere();
   bounds.union(g.boundingSphere)
  }
  for(const g of levels)g.boundingSphere=bounds;
  return levels
 }
 return ball?[original,version(n>=12?9:7),version(n>=12?7:6),version(n>=12?6:5)]:
             [original,version(n>=16?10:7),version(n>=16?7:5),version(n>=16?6:4)]
}
// Split dense decorative runs along their long axis. A lamp post or a
// distant flowerbed across the road no longer forces every tiny screw on
// a 96 m block to be submitted. Do not split a guardrail or a borrowable bike.
function detailParts(o){
 const t=o.transforms,stride=o.stride,origin=3*stride/4;
 const crown=o.kind==='dut-plant-cypress'||o.kind==='dut-plant-spire',petals=o.kind==='dut-plant-bloom';
 const intake=o.kind==='air-guard';
 // Top-facing fans are large and close together. A wall unit has a
 // much smaller radius and can share a band with its nearest neighbours.
 const roof=intake&&abs(t[stride/2+1])>.1;
 const small=roof?4:intake?11:crown?4:petals?51:124;
 if(o.count<small||o.profile||o.cycleRef||!intake&&!crown&&o.lod!==1&&o.lod!==2||t[origin]>3800)return [null];
 const out=[];
 function partition(list,depth){
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity,y0=Infinity,y1=-Infinity;
  for(let i of list){
   const k=i*stride+origin,x=t[k],z=t[k+2];
   x0=min(x0,x);x1=max(x1,x);z0=min(z0,z);z1=max(z1,z);
   if(intake){y0=min(y0,t[k+1]);y1=max(y1,t[k+1])}
  }
  const w=x1-x0,h=z1-z0,rise=y1-y0;
  const span=roof?3.7:intake?8.4:crown?11:petals?6:list.length>430?24:41;
  if(list.length<small||max(w,h,rise)<span||depth===(intake?8:4)){out.push(depth?list:null);return}
  const vertical=rise>max(w,h);
  const axis=vertical?origin+1:w>h?origin:origin+2,middle=(vertical?y0+y1:w>h?x0+x1:z0+z1)*.5;
  const a=[],b=[];
  // A piece of street furniture can straddle the partition. Cut by
  // its centre once for the frame, feet and boards in the same band.
  for(const i of list){
   const root=o.fixtureCentres?.get(i);
   const v=root?(vertical?root.y:axis===origin?root.x:root.z):t[i*stride+axis];
   (v<middle?a:b).push(i)
  }
  if(!a.length||!b.length){out.push(depth?list:null);return}
  partition(a,depth+1);partition(b,depth+1)
 }
 const ids=new Uint32Array(o.count);for(let i=0;i<ids.length;i++)ids[i]=i;
 partition(ids,0);return out
}
// Reuse the two existing front-sided programs. PRIMITIVE is also present
// in the fragment stage, where Three's vertex instancing define is absent.
// tests/shader_batches.py checks the actual post-assembly finish and UV data.
const closedMaterial=makeShader(surfaceVS,solidMat.fragmentShader,{side:T.FrontSide,defines:{PRIMITIVE:1,PROFILE:1}},'instances');
closedMaterial.defaultAttributeValues={...closedMaterial.defaultAttributeValues,taper:[0]};
const reflectedPrimitive=makeShader(surfaceVS,solidMat.fragmentShader,{defines:{PRIMITIVE:1}},'instances');
// The box batches are axis-aligned in their own local frames. Keep the
// three faces with positive normals, letting the vertex shader pick the side.
// Mirrored transforms still use all six. The sun makes its own selection
// in orthographic space, independent of the viewer and the lake camera.
const viewBoxMaterial=makeShader(surfaceVS,solidMat.fragmentShader,{side:T.FrontSide,defines:{PRIMITIVE:1,BOX_VIEW:1}},'instances');
// Open-sided plant clumps use neither window tracing nor interior lighting.
// Preserve double-sided winding, textured foliage and snow on the canopy.
const plantMaterial=makeShader(surfaceVS,solidMat.fragmentShader,{defines:{PRIMITIVE:1,PLANT_BATCH:1}},'instances');
const pairedBoxes=[],cutSolids=[],clippedCrowns=[];
// A clipped triangle may land on the other side of a sample after
// subpixel rounding. Keep whole boxes across the shadow-map boundary
// and at the light's near plane, where the back face can be exposed.
function prepareBoxDepth(cam){
 if(!pairedSun){fullBoxDepth(true);return}
 const v=cam.matrixWorldInverse.elements,m=cam.projectionMatrix.elements;
 const width=(1-abs(m[12]))/abs(m[0]),height=(1-abs(m[13]))/abs(m[5]);
 const vertical=abs(v[6])>.99999;
 const full=geomOf('b').index;
 function enclosed(p,r,s,t){
  const x=v[0]*p.x+v[4]*p.y+v[8]*p.z+v[12];
  const y=v[1]*p.x+v[5]*p.y+v[9]*p.z+v[13];
  const z=v[2]*p.x+v[6]*p.y+v[10]*p.z+v[14];
  const dx=s===undefined?r:abs(v[0])*r+abs(v[4])*s+abs(v[8])*t;
  const dy=s===undefined?r:abs(v[1])*r+abs(v[5])*s+abs(v[9])*t;
  const dz=s===undefined?r:abs(v[2])*r+abs(v[6])*s+abs(v[10])*t;
  return abs(x)+dx<width-.03&&abs(y)+dy<height-.03&&
   z+dz< -cam.near-.125&&z-dz> -cam.far+.125
 }
 for(const obj of pairedBoxes){
  if(!obj.visible)continue;
  if(!vertical&&!obj.userData.borrowable){
   const ball=obj.boundingSphere;
   if(enclosed(ball.center,ball.radius))continue;
   const b=campusSight.bounds(obj);
   if(b&&enclosed(b,b.r,b.s,b.t))continue
  }
  obj.geometry.index=full;
  cutSolids.push(obj.geometry)
 }
}
function restoreBoxDepth(){
 if(!pairedSun){fullBoxDepth(false);return}
 for(const g of cutSolids)g.index=boxSides;
 cutSolids.length=0
}
let boxSides;
function frontPairs(shape){
 if(boxSides)return boxSides;
 const normals=shape.getAttribute('normal'),all=shape.index.array,idx=[];
 for(let i=0;i<all.length;i+=3){
  const a=all[i];
  if(normals.getX(a)+normals.getY(a)+normals.getZ(a)>.5)idx.push(a,all[i+1],all[i+2]);
 }
 if(idx.length!==18)throw Error('长方体面索引不匹配');
 return boxSides=new T.Uint16BufferAttribute(idx,1);
}
function fullBoxDepth(full){
 const index=full?geomOf('b').index:boxSides;
 for(const obj of pairedBoxes)obj.geometry.index=index
}
// Primitive batches contain only affine transforms. Work directly on their
// packed columns and skip already enclosed spheres before the union step.
// This preserves Three's insertion order, safe outer radius and LOD distances.
// Three r160 binds a mat4 as four consecutive attributes. With a 12-float
// buffer each column receives xyz exactly (no half precision or rounding).
// WebGL fills the fourth component with 1, so both the colour and depth
// passes must explicitly restore the affine bottom row. Keep full matrices
// if changing the bundled engine ever alters the binding or depth path.
const affineDepth=T.ShaderChunk.project_vertex.replace(
 'mvPosition = instanceMatrix * mvPosition;',
 'mvPosition = vec4( (instanceMatrix * mvPosition).xyz, 1.0 );');
const compactTransforms=T.REVISION==='160'&&affineDepth!==T.ShaderChunk.project_vertex&&
 T.ShaderLib.depth.vertexShader.includes('#include <project_vertex>');
function readAffine(i,m){
 const a=this.instanceMatrix.array,k=i*12;
 m.set(a[k],a[k+3],a[k+6],a[k+9],a[k+1],a[k+4],a[k+7],a[k+10],
       a[k+2],a[k+5],a[k+8],a[k+11],0,0,0,1);
}
function writeAffine(i,m){
 const a=this.instanceMatrix.array,t=m.elements;
 for(let k=i*12,j=0;j<16;j+=4,k+=3){a[k]=t[j];a[k+1]=t[j+1];a[k+2]=t[j+2]}
}
function setPlacement(mesh,transforms,stride){
 mesh.instanceMatrix=new T.InstancedBufferAttribute(transforms,stride);
 mesh.count=mesh.instanceMatrix.count;
 if(stride===12){mesh.getMatrixAt=readAffine;mesh.setMatrixAt=writeAffine}
}
function batchSphere(mesh){
 const source=mesh.geometry.boundingSphere,center=source.center;
 const a=mesh.instanceMatrix.array,target=new T.Sphere(),one=new T.Sphere();
 const stride=mesh.instanceMatrix.itemSize,col=stride/4;
 for(let i=0;i<a.length;i+=stride){
  const j=i+col,k=j+col,p=k+col;
  const sx=a[i]**2+a[i+1]**2+a[i+2]**2,sy=a[j]**2+a[j+1]**2+a[j+2]**2;
  const sz=a[k]**2+a[k+1]**2+a[k+2]**2;
  one.radius=source.radius*sqrt(max(sx,sy,sz));
  one.center.set(
   a[i]*center.x+a[j]*center.y+a[k]*center.z+a[p],
   a[i+1]*center.x+a[j+1]*center.y+a[k+1]*center.z+a[p+1],
   a[i+2]*center.x+a[j+2]*center.y+a[k+2]*center.z+a[p+2]);
  const margin=target.radius-one.radius;
  if(margin>=0&&target.center.distanceToSquared(one.center)<=margin*margin)continue;
  target.union(one)
 }
 mesh.boundingSphere=target
}
// Adjacent railings, facade strips and the rings of a seated student's
// coat often repeat a complete vertex. Every fixed detail level can share
// those corners. Keep both words of floating UVs, including signed zero.
// A hash collision can only miss a reuse. Borrowable bikes edit vertices
// by their original offsets and must keep the full ranges.
function compactStaticFaces(q,scratch){
 if(q.count<128||q.cycleRef)return;
 const p=new Uint32Array(q.p.buffer),n=q.n,c=new Uint32Array(q.c.buffer);
 const wide=q.uv instanceof Float32Array;
 const uv=q.uv&&(wide?new Uint32Array(q.uv.buffer):new Uint16Array(q.uv.buffer));
 // The hash requires empty slots, but every remap entry is overwritten
 // before the triangle pass. Large faces keep their own wide indices.
 const slots=scratch?scratch.slots.fill(0):new Uint32Array(1024);
 const remap=scratch&&q.count<=scratch.map.length?scratch.map:new q.idx.constructor(q.count);
 let used=0;
 for(let i=0;i<q.count;i++){
  const a=i*3,slot=Math.imul((p[a]*17+p[a+1]*7+p[a+2])^c[i],0x9e3779b1)>>>22;
  const j=slots[slot]-1,b=j*3;
  if(j>=0&&c[i]===c[j]&&p[a]===p[b]&&p[a+1]===p[b+1]&&p[a+2]===p[b+2]&&
     n[a]===n[b]&&n[a+1]===n[b+1]&&n[a+2]===n[b+2]&&
     (!uv||(wide?uv[i*2]===uv[j*2]&&uv[i*2+1]===uv[j*2+1]:uv[i]===uv[j]))){
   remap[i]=j;continue
  }
  if(i!==used){
   const k=used*3;
   p[k]=p[a];p[k+1]=p[a+1];p[k+2]=p[a+2];
   n[k]=n[a];n[k+1]=n[a+1];n[k+2]=n[a+2];
   c[used]=c[i];
   if(wide){uv[used*2]=uv[i*2];uv[used*2+1]=uv[i*2+1]}
   else if(uv)uv[used]=uv[i]
  }
  slots[slot]=used+1;remap[i]=used++
 }
 if(used===q.count)return;
 for(let i=0;i<q.indexCount;i++)q.idx[i]=remap[q.idx[i]];
 q.count=used
}
// Reuse an exact four-byte finish across static vertices. Preserve the
// direct RGBA path for mutable meshes and palettes too large for a word.
function facePalette(){
 const ids=new Map(),words=[];
 function encode(g){
  const source=g.attributes.finish.array;
  const packed=new Uint32Array(source.buffer,source.byteOffset,source.length/4);
  const codes=new Uint16Array(packed.length);
  for(let i=0;i<codes.length;){
   const word=packed[i];
   let id=ids.get(word);
   if(id===undefined){
    if(words.length>=65534)return;
    id=words.length+2;ids.set(word,id);words.push(word)
   }
   // One lookup for a contiguous group of identical RGBA words.
   do{codes[i++]=id}while(i<codes.length&&packed[i]===word)
  }
  g.setAttribute('finish',new T.BufferAttribute(codes,1))
 }
 function texture(){
  if(!words.length)return null;
  const h=Math.ceil(words.length/256),rgba=new Uint8Array(h*256*4);
  new Uint32Array(rgba.buffer).set(words);
  const t=new T.DataTexture(rgba,256,h,T.RGBAFormat);t.needsUpdate=true;
  return t
 }
 return {encode,texture}
}
// Fittings with the same number of sides need not own a draw for
// every pair of end diameters. The builder already stores r / max(r)
// in twentieths. Keep that exact difference on the instance and use
// the maximum radius for bounds, including both rims and both caps.
function combineTapers(){
 if(!pairedSun)return;
 const groups=new Map();
 for(const [key,b] of batches){
  if(b.mirrored||b.cycleRef||b.count>30||b.lod===8||b.stride!==12||!b.kind.startsWith('c:'))continue;
  const spec=b.kind.split(':');
  if(spec.length!==4||b.transforms[9]>=3800)continue;
  const a=Number(spec[2]),d=Number(spec[3]);
  if(min(a,d)<=0||max(a,d)!==20)continue;
  const id=key.slice(0,key.indexOf('/'))+'/'+spec[1]+'/'+b.lod;
  let list=groups.get(id);
  if(!list)groups.set(id,list=[]);
  list.push({key,b,slope:d-a});
 }
 for(const list of groups.values()){
  if(list.length<2)continue;
  let n=0;
  for(const {b} of list)n+=b.count;
  if(n>68)continue;
  const {key,b}=list[0],kind='c:'+b.kind.split(':')[1]+':20:20';
  const m=new Float32Array(12*n),c=new Uint8Array(4*n),profile=new Int8Array(n);
  let start=0;
  for(const {key:id,b:row,slope} of list){
   m.set(row.m,12*start);c.set(row.a,4*start);
   profile.fill(slope,start,start+row.count);start+=row.count;
   if(id!==key)batches.delete(id)
  }
  batches.set(key,{kind,lod:b.lod,capacity:n,count:n,stride:12,transforms:m,finishes:c,profile})
 }
}

async function commitGeometry(checkpoint){
 batchSpares.clear();
 combineTapers();
 let done=0,total=batches.size+triBatches.size;
 // Shared static primitives. Only transforms + a packed colour/material occupy instance buffers.
 for(let o of batches.values()){
  if(checkpoint&&!(++done%56))await checkpoint(done/total);
  const shape=geomOf(o.kind),plant=o.kind.startsWith('dut-plant-'),closed=!o.mirrored&&!plant;
  if(!shape.boundingSphere)shape.computeBoundingSphere();
  const parts=detailParts(o);
  if(o.fixtureCentres)o.fixtureCentres=null;
  for(const ids of parts){
   // Fixed vertex paint lets every batch of a fitting use exactly one
   // geometry per detail level. Only its instance transforms are local.
   const shared=!!shape.attributes.finish;
   const n=ids?ids.length:o.count,g=shared?shape:new T.BufferGeometry();
   const reuse=o.capacity===n,stride=o.stride;
   const finish=shared?null:ids?new Uint8Array(n*4):reuse?o.finishes:resizeBatch(o.finishes,Uint8Array,n*4);
   const m=ids?new Float32Array(n*stride):reuse?o.transforms:resizeBatch(o.transforms,Float32Array,n*stride);
   if(!shared){
    g.index=shape.index;g.attributes={...shape.attributes};g.boundingSphere=shape.boundingSphere;
    g.setAttribute('finish',new T.InstancedBufferAttribute(finish,4,true))
   }
   if(o.profile)g.setAttribute('taper',new T.InstancedBufferAttribute(o.profile,1));
   const paired=closed&&o.kind==='b';
   if(paired){
    g.index=frontPairs(shape);
    // Alias the existing normals, with no new vertex storage. Other
    // instances get a zero vector in the shared depth shader.
    if(pairedSun)g.setAttribute('sunFace',g.attributes.normal)
   }
   // The builder already populated each matrix in GPU order. Avoid writing
   // a second full set of identities only to overwrite them immediately.
   const mesh=new T.InstancedMesh(g,paired?viewBoxMaterial:closed?closedMaterial:plant?plantMaterial:reflectedPrimitive,0);
   if(paired)pairedBoxes.push(mesh);
   setPlacement(mesh,m,stride);
   if(ids){
    const rgba=finish&&new Uint32Array(finish.buffer),original=new Uint32Array(o.finishes.buffer);
    for(let i=0;i<n;i++){
     const source=ids[i];if(rgba)rgba[i]=original[source];
     for(let j=0;j<stride;j++)m[i*stride+j]=o.transforms[source*stride+j]
    }
   }
   if(o.cycleRef){o.cycleRef.attr=mesh.instanceMatrix;mesh.userData.borrowable=true}
   if(typeof hedgeTips!=='undefined'){
    const mophead=o.kind==='dut-plant-mophead';
    if(mophead||o.kind[0]==='o'||o.kind==='dut-plant-shrub')hedgeTips.record(mesh,mophead)
   }
   const curve=curveBands(o,m,stride);
   const levels=roundedDetail(o,g,curve);
   if(curve?.fine)mesh.geometry=levels[0];
   batchSphere(mesh);
   staticItem(mesh,o.lod);
   const row=savedMeshes[savedMeshes.length-1];
   row.rounded=levels;
   if(curve&&levels)row.curveScale=curve.scale;
   if(o.kind==='tree-guard')row.rooted=true;
   if(plant){
    // Select detail by the size of the individual plants. The broad phase
    // still uses the full bounding sphere, even for the thinnest flower bed.
    let radius=0;
    const c=stride/4;
    for(let i=0;i<m.length;i+=stride)
     radius=max(radius,m[i]**2+m[i+2]**2,m[i+c+1]**2,m[i+2*c]**2+m[i+2*c+2]**2);
    const size=sqrt(radius);
    row.plantScale=o.kind==='dut-plant-mophead'?3.92:o.kind==='dut-plant-bloom'?8.81:o.kind==='dut-plant-fan'?3.926:
     shape.userData.crown?clamp(6.4/size,3.23,7.18):
     o.kind==='dut-plant-boxwood'?clamp(4.18/size,3.75,6.34):
     o.kind==='dut-plant-juniper'?clamp(3.146/size,2.24,6.07):clamp(1.921/size,1.5,5.81);
   }
   if(shape.userData.crown){
    g.userData.crown=shape.userData.crown;clippedCrowns.push(mesh)
   }
   if(o.kind==='air-guard'){
    let r2=0;
    for(let j=0;j<m.length;j+=stride)r2=max(r2,m[j]**2+m[j+1]**2+m[j+2]**2);
    row.intake=sqrt(r2)
   }else if(o.kind.startsWith('goal-')){
    row.curveScale=4.64
   }else if(o.kind.startsWith('lamp-road-')){
    row.rooted=true;row.curveScale=4.05
   }else if(o.kind==='bench-iron'||o.kind.startsWith('lamp-'))row.fittings=true
  }
  o.transforms=o.finishes=null;
 }
 batches.clear();
 const palette=renderer.capabilities.isWebGL2===false?null:facePalette();
 // Only the upload owns this workspace. A 16-bit map can name
 // all vertices of a batch with at most 65,536 source addresses.
 const scratch={slots:new Uint32Array(1024),map:new Uint16Array(65536)};
 for(let q of triBatches.values()){
  if(checkpoint&&!(++done%64))await checkpoint(done/total);
  compactStaticFaces(q,scratch);
  const geo=q.geometry();
  if(q.cycleRef){q.cycleRef.attr=geo.attributes.position;geo.userData.borrowable=true}
  if(!q.cycleRef)palette?.encode(geo);
  staticItem(new T.Mesh(geo,solidMat),q.lod)
 }
 triBatches.clear();
 if(palette){const texture=palette.texture();if(texture)setU('uFacePalette',texture)}
}
// Keep double precision for checks at the exact edge of a visibility band.
// Do not touch the far-away mesh objects when the player takes a step.
function indexScenery(){
 const count=savedMeshes.length,info=new Float64Array(count*7),kind=new Uint8Array(count),objects=[];
 const ids=()=>count<65536?new Uint16Array(count):new Uint32Array(count);
 // One byte per batch: zero means detached, positive values give the
 // selected level plus one. Keep two lists so returning from the lake
 // never needs to solve the same distance selection a second time.
 const selection=()=>({ids:ids(),level:new Uint8Array(count),size:0,members:[],only:[],changed:[]});
 const current=selection();
 for(let i=0,j=0;i<count;i++,j+=7){
  const a=savedMeshes[i];
  info[j]=a.x;info[j+1]=a.y;info[j+2]=a.z;info[j+3]=a.r;
  info[j+4]=a.tile?-1:a.lod;
  objects.push(a.obj);
  const model=a.obj.userData.parked;
  kind[i]=a.x>4000?0:a.tile?1:a.bareCount?2:a.fittings?4:
    model!=null?5:a.obj.userData.poolKind!=null?6:a.plantScale?7:a.curveScale?8:a.intake?9:a.rounded?3:0;
  // Only paired canopies need a cell centre. For rounded batches
  // pack the immutable detail scale and root flag in those slots.
  if(a.lod===5||a.lod===7){info[j+5]=a.cellX||0;info[j+6]=a.cellZ||0}
  else if(kind[i]>=3){
   // Resolve trim by vehicle size. A long bicycle rack should not
   // promote all its tyres when just one end is near the eye.
   info[j+5]=kind[i]===5?(model===3?5:model===2?1.75:2.5):kind[i]===6?16:
     kind[i]===7?a.plantScale:kind[i]===8?a.curveScale:1;
   info[j+6]=kind[i]===8&&a.rooted?1:0
  }
  if(a.obj.visible){current.level[i]=255;current.ids[current.size++]=i}
 }
 return sceneryIndex={info,kind,objects,current,next:selection(),bands:new Uint8Array(count),near:ids()}
}
// Rerendering the same two views only changes membership and detail
// where the reflection differs. Keep both ordered lists intact so
// visibility, parent links and draw ranges are restored on every swap.
function applySelection(index,cached=false){
 const {current,next,objects,kind}=index;
 const add=next.only,drop=current.only,changes=next.changed;
 if(!cached){
  let incoming=0,outgoing=0,update=0,restore=0;
  for(let k=0;k<current.size;k++){
   const i=current.ids[k];
   if(!next.level[i])drop[outgoing++]=objects[i]
  }
  for(let k=0;k<next.size;k++){
   const i=next.ids[k],obj=objects[i],was=current.level[i];
   next.members[k]=obj;
   if(!was)add[incoming++]=obj;
   if(was===next.level[i]||!kind[i])continue;
   changes[update++]=i;
   // Hidden meshes retain their detail. Only shared meshes can
   // require a different tile, crown or outline on the way back.
   if(was)current.changed[restore++]=i
  }
  add.length=incoming;drop.length=outgoing;
  changes.length=update;current.changed.length=restore;
  next.members.length=next.size
 }
 for(let k=0;k<drop.length;k++){drop[k].visible=false;drop[k].parent=null}
 for(let k=0;k<add.length;k++){add[k].visible=true;add[k].parent=staticStage}
 for(let k=0;k<changes.length;k++){
  const i=changes[k],obj=objects[i],level=next.level[i],a=savedMeshes[i];
  if(kind[i]===1)obj.geometry.index=a.tile.levels[level-1];
  else if(kind[i]===2)obj.geometry.drawRange.count=level===2?a.bareCount:a.fullCount;
  else obj.geometry=a.rounded[level-1]
 }
 staticStage.children=next.members;
 index.current=next;index.next=current
}
const mirrorRanges=[287,91,47,135,500,250,80,302,222];
// Keep the distance bands steady under small head bobs, touch corrections
// and cycle sway. Only the LOD eye has a dead zone. Frustum and occlusion
// tests conservatively include the exact pose. Shadows and reflection
// projections use their own cameras.
// The same sample drives near/far canopy pairs and both reflection passes.
const bandEye=V3(Infinity,Infinity,Infinity);
function fitVisibleFrame(pos,isMirror=false){
 if(pos.x>4000||bandEye.distanceToSquared(pos)>.34*.34)bandEye.copy(pos);
 // A zoomed view resolves individual spokes even from across a path.
 // Quantize lens changes so minor breathing does not churn the bands.
 const zoom=isMirror||activeScene!=='walk'?1:
   min(quality?4:2,max(1,floor(2*camera.projectionMatrix.elements[5])*.25));
 fitVisible(bandEye,isMirror,!isMirror,zoom)
}
// Upgrade to finer geometry immediately, but give a retreating camera a
// small margin. Crossing the same boundary repeatedly can otherwise change
// the shape of lamp caps, crowns and curved railings on every other frame.
const roundBands=[17,48,118],intakeBands=[4.7,10.2,21.2],terrainBands=[125,238,462,850];
function steadyDetail(bands,i,level,distance,limits){
 if(level&&bands[i]===level&&distance<limits[level-1]*1.055)level--;
 bands[i]=level+1;
 return level
}
function fitVisible(pos,isMirror=false,stable=false,zoom=1){
 let high=pos.y-terrain(pos.x,pos.z),inside=pos.x>4000;
 let base=quality===0?490:quality>1?1030:757;
 const saving=visualOptions.conserve;
 const detail=isMirror?1:(visualOptions.distance||1);
 const index=sceneryIndex||indexScenery(),last=index.last;
 const x=pos.x,y=pos.y,z=pos.z;
 for(let s of lightMeshes)s.visible=!isMirror&&night>.02;
 // Turning in place changes screen visibility, but not the distance bands.
 // Reapply lamp visibility above even when the camera stays completely still.
 const samePose=last&&last.x===x&&last.y===y&&last.z===z&&last.high===high&&
    last.quality===quality&&last.saving===saving&&last.season===season;
 if(samePose&&last.isMirror===isMirror&&last.detail===detail&&last.zoom===zoom&&last.stable===stable)return;
 // Re-entering the other view still restores attachments and detail below.
 // An ordinary mirror does not write hysteresis bands, so its round trip at
 // the same eye can retain both culling revisions. Never reuse across travel.
 const swap=samePose&&last.isMirror!==isMirror&&!(isMirror?stable:last.stable);
 const prior=swap&&index.other;
 index.other=swap?last:null;
 index.last=prior&&prior.detail===detail&&prior.zoom===zoom&&prior.stable===stable?prior:
   {x,y,z,high,isMirror,quality,detail,saving,season,stable,zoom};
 if(index.last===prior)return applySelection(index,true);
 if(stable&&(index.fidelity!==detail||index.tier!==quality||index.eco!==saving||
    last&&(last.x-x)**2+(last.z-z)**2>32**2)){
  index.bands.fill(0);index.fidelity=detail;index.tier=quality;index.eco=saving
 }
 const groveRange=isMirror?125:(saving?79:quality===0?123:quality===1?188:271)*detail;
 let maxD=isMirror?mirrorRanges:[(saving?374:base)+high*3.3,saving?70:quality===0?104:187,saving?33:quality===0?56:98,quality===0?152:246,max(base+high*4.4,1280.),groveRange+128,quality===0?56:93,quality===0?387+min(max(0,high-12)*2.6,483):730+high*2,quality===0?315:quality===1?395:472];
 // Do not shorten the bridge, hillside contours or trunk proxy band below
 // their safe limits. LOD 8 includes long continuous railings and approach paths.
 if(!isMirror&&detail!==1){
  for(const i of [1,2,3,6])maxD[i]*=detail;
  maxD[0]=max(351,maxD[0]*detail);
  maxD[7]=max(groveRange+128,maxD[7]*detail);
  maxD[8]=max(315,maxD[8]*detail);
 }
 const fidelity=isMirror?1.36:(saving?1.47:quality===0?1:quality===1?.64:.39)/detail;
 const roundScale=fidelity/zoom;
 const {info,kind,near,anchor,next}=index;
 const height2=high*high*.52,grove2=groveRange*groveRange;
 // A conservative list shared by the normal and mirror passes, still in
 // scene order. A mesh can only enter if its anchor distance is below the
 // current range plus its radius and camera travel. Include a little extra
 // range for changing terrain heights; recheck the exact limits every move.
 const travel=20;
 let reuse=anchor&&inside===anchor.inside&&
  (x-anchor.x)**2+(y-anchor.y)**2+(z-anchor.z)**2<=travel*travel;
 if(reuse&&!inside)for(let i=0;i<maxD.length;i++){
  if(abs(maxD[i])>anchor.ranges[i]){reuse=false;break}
 }
 if(!reuse){
  const ranges=maxD.map((d,i)=>max(abs(d),mirrorRanges[i])+12);
  index.anchor={x,y,z,inside,ranges};index.nearCount=0
 }
 const total=reuse?index.nearCount:kind.length;
 next.level.fill(0);
 let count=0;
 for(let k=0;k<total;k++){
  const i=reuse?near[k]:k,j=i*7,cx=info[j],lod=info[j+4];
  let visible=false,d=0;
  if(inside){
   if(!reuse&&cx>4000&&abs(cx-x)<38+travel+1)near[index.nearCount++]=i;
   visible=cx>4000&&abs(cx-x)<38
  }else if(cx<4000){
   const dx=cx-x,dz=info[j+2]-z,dy=info[j+1]-y;
   d=dx*dx+dz*dz+dy*dy;
   const limit=lod<0?Infinity:maxD[lod]+info[j+3];
   // Include both tree resolutions, even if only one passes below.
   if(!reuse&&(lod<0||d<(index.anchor.ranges[lod]+info[j+3]+travel+1)**2))near[index.nearCount++]=i;
   visible=d<limit*limit;
   if(visible&&(lod===5||lod===7)){
    const far=dist2(x,z,info[j+5],info[j+6])+height2>grove2;
    visible=far===(lod===7)
   }
  }
  if(!visible)continue;
  let lodIndex=0;
  if(kind[i]===9){
   // A few metres of facade can contain stacks of AC units on many
   // floors. Test actual eye height as well as range. The host case
   // includes the distant grille and never needs this draw at scale.
   const a=savedMeshes[i],reach=intakeBands[2]/roundScale;
   if(d>(a.r+a.intake*reach)**2)continue;
   const m=a.obj.instanceMatrix,step=m.itemSize,v=m.array,offset=step*3/4;
   let nearest=Infinity;
   for(let j=0;j<v.length;j+=step){
    const k=j+offset,rad2=v[j]**2+v[j+1]**2+v[j+2]**2;
    nearest=min(nearest,((v[k]-x)**2+(v[k+1]-y)**2+(v[k+2]-z)**2)/rad2)
   }
   if(nearest>reach*reach)continue;
   const metric=sqrt(nearest)*roundScale;
   const level=metric>intakeBands[1]?2:!quality||metric>intakeBands[0]?1:0;
   lodIndex=stable?steadyDetail(index.bands,i,level,metric,intakeBands):level
  }else if(kind[i]===1){
   const b=savedMeshes[i].tile;
   const h=max(0,high*.72-25);
   const meters2=(max(0,abs(b.x-x)-b.w)**2+max(0,abs(b.z-z)-b.h)**2+h*h)*fidelity*fidelity;
   const level=meters2<125**2?0:meters2<238**2?1:meters2<462**2?2:meters2<850**2?3:4;
   lodIndex=stable?steadyDetail(index.bands,i,level,sqrt(meters2),terrainBands):level
  }else if(kind[i]===2){
   lodIndex=season===3?1:0
  }else if(kind[i]>=3){
   const radius=kind[i]===6?.54:info[j+3];
   const scale=info[j+5];
   let edge=max(0,sqrt(d)-radius)*roundScale*scale;
   // A 96 m batch may surround the eye while its nearest lamp is
   // several streets away. Reserve the finest trim for a nearby base.
   // Retain the wider silhouette bands and their hysteresis as usual.
   if(kind[i]===4&&edge<18&&quality){
    const m=index.objects[i].instanceMatrix,v=m.array,step=m.itemSize;
    let closest=32*32;
    for(let k=3*step/4;k<v.length&&closest>16*16;k+=step)
     closest=min(closest,(v[k]-x)**2+(v[k+2]-z)**2);
    edge=max(edge,sqrt(closest))
   }
   // A tall tree's sphere can overlap the eye even across a road.
   // Reserve detailed roots and bindings for the nearest stands.
   if(info[j+6]&&edge<125){
    const m=index.objects[i].instanceMatrix,step=m.itemSize,v=m.array;
    let closest=Infinity;
    for(let k=step*3/4;k<v.length;k+=step)
     closest=min(closest,(v[k]-x)**2+(v[k+2]-z)**2);
    edge=max(edge,(sqrt(closest)-.8)*roundScale*scale)
   }
   const level=edge>118?3:edge>48?2:edge>17||quality===0&&lod!==0?1:0;
   lodIndex=stable?steadyDetail(index.bands,i,level,edge,roundBands):level;
   // Only a nearby cluster gets the subdivided crown. Retire the
   // displacement by 4.67 m, before returning to its 44 faces at 5.1 m.
   if(!lodIndex&&kind[i]===7&&quality===2&&!isMirror&&!saving&&savedMeshes[i].rounded?.[4]){
    const m=index.objects[i].instanceMatrix,v=m.array,step=m.itemSize;
    for(let k=3*step/4;k<v.length;k+=step){
     if((v[k]-x)**2+(v[k+1]-y)**2+(v[k+2]-z)**2<26){lodIndex=4;break}
    }
   }
  }
  next.ids[count++]=i;
  next.level[i]=lodIndex+1
 }
 next.size=count;
 applySelection(index)
}
const lightMeshes=[],windowSpill=[];
// Read packed glazing once, using the same bay seed as surfaceVS. Ignore
// vents, thin transoms and interior sets. Bright panes share the lamp
// buffer. Ground floor windows cast light into the existing street map.
function litBays(positions,sizes,colours){
 if(tinyDevice)return;
 const fract=x=>x-floor(x);
 for(const {obj} of savedMeshes){
  if(!obj.isInstancedMesh||obj.material!==viewBoxMaterial)continue;
  const finish=obj.geometry.attributes.finish.array,t=obj.instanceMatrix.array;
  const stride=obj.instanceMatrix.itemSize,sy=stride/4,sz=2*sy,origin=3*sy;
  for(let i=0;i<obj.count;i++){
   if(finish[i*4+3]!==MM.glass&&finish[i*4+3]!==MM.curtainedGlass)continue;
   const j=i*stride,k=j+origin,x=t[k],y=t[k+1],z=t[k+2],h=t[j+sy+1];
   if(x>1100||h<1.05||h>4.1||t[j+sz]**2+t[j+sz+2]**2>.079)continue;
   const w=hypot(t[j],t[j+2]);
   if(w<.72||w>4.76)continue;
   const cell=floor(x*.31+z*.29),storey=floor(y*.26);
   const a=fract(cell*.1031),b=fract(storey*.11369),c=fract(cell*.13787);
   const q=a*(b+19.19)+b*(c+19.19)+c*(a+19.19);
   const seed=fract((a+b+2*q)*(c+q));
   if(seed<.528)continue;
   const size=clamp(sqrt(w*h),1.,2.89),white=smooth((fract(seed*6.36)-.27)/.6);
   positions.push(x,y,z);sizes.push(-size);
   colours.push(255,round(151+49*white),round(69+84*white));
   const above=y-terrain(x,z);
   if(above>1.1&&above<4.53)windowSpill.push(x,z,size)
  }
 }
}
function bakeStreetLight(){
 if(uniforms.uStreet.value)return;
 const w=compactMaps?896:1280,h=round(w*2200/2560);
 const lights=makeCanvas(w,h),g=projected(lights);
 g.fillStyle='black';g.fillRect(-1500,-1360,2560,2200);
 g.globalCompositeOperation='lighter';
 if(windowSpill.length){
  const s=makeCanvas(32),a=s.getContext('2d'),warm=a.createRadialGradient(16,16,0,16,16,16);
  warm.addColorStop(0,'rgba(255,171,98,.121)');
  warm.addColorStop(.46,'rgba(255,171,98,.059)');
  warm.addColorStop(1,'rgba(255,171,98,0)');
  a.fillStyle=warm;a.fillRect(0,0,32,32);
  for(let i=0;i<windowSpill.length;i+=3){
   const r=2.72+windowSpill[i+2]*1.44;
   g.drawImage(s,windowSpill[i]-r,windowSpill[i+1]-r,2*r,2*r)
  }
  windowSpill.length=0
 }
 // Reuse one small footprint per lamp colour instead of constructing a
 // canvas gradient for each post on the first evening. A high street arm
 // lights a broader pool than a wall sconce. Let adjacent pools overlap.
 const stamps=new Map();
 function lampStamp(r,green,b,street){
  const id=(r<<16|green<<8|b)+(street?0x1000000:0);
  if(stamps.has(id))return stamps.get(id);
  const patch=makeCanvas(32),ctx=patch.getContext('2d');
  const gradient=ctx.createRadialGradient(16,16,0,16,16,16);
  const curve=street?[[0,1],[.19,.935],[.43,.611],[.68,.23],[.88,.042],[1,0]]:
                     [[0,1],[.23,.81],[.56,.31],[.81,.066],[1,0]];
  for(const [t,k] of curve)
   gradient.addColorStop(t,'rgba('+r+','+green+','+b+','+k+')');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,32,32);
  stamps.set(id,patch);return patch
 }
 g.save();
 for(const [x,y,z,r,col] of glows){
  if(x<-1500||x>1060||z<-1360||z>840||!Number.isFinite(x+y+z+r))continue;
  const height=y-terrain(x,z);
  if(height>32||height<-.1)continue;
  const [a,b,c]=rgb(col);
  const street=height>3.1&&height<10.6&&r>1.13&&r<2.45&&a>c+21&&b>168;
  const radius=clamp((street?1.38:.88)*height+2.97*r,2.2,22);
  g.globalAlpha=clamp((.16+.113*r)*(1.14-.013*height),.074,.54);
  const patch=lampStamp(a,street?round(b*.932):b,street?round(c*.817):c,street);
  g.drawImage(patch,x-radius,z-radius,2*radius,2*radius)
 }
 g.restore();
 if(typeof sportsFloodlights==='function')sportsFloodlights(g);
 setU('uStreet',canvasTex(lights,false,1))
}
// The lamp and window sprites have no depth writes. Keep their single
// additive draw, but only send occupied blocks in reach of the current lens.
// Positions, hues and radii stay on the GPU. Only crossing a block's
// visibility boundary writes the short list of indices.
function glowVisibility(geometry,lamps,total){
 const tiles=new Map(),pos=geometry.attributes.position,point=V3();
 for(let i=0;i<total;i++){
  point.fromBufferAttribute(pos,i);
  const key=floor(point.x/56)*10000+floor(point.z/56);
  let tile=tiles.get(key);
  if(!tile)tiles.set(key,tile={bounds:new T.Box3(),ids:[],lights:0,count:0});
  tile.bounds.expandByPoint(point);tile.ids.push(i);
  if(i<lamps)tile.lights++
 }
 const groups=Array.from(tiles.values());
 // Radii are measured in world space at unit lens scale in the vertex
 // shader. Pad the frustum by the maximum point radius in screen pixels
 // as well, including off-centre views on phones.
 const frustum=new T.Frustum(),matrix=mat4(),prior=mat4(),priorProjection=mat4();
 const ids=total<65535?new Uint16Array(total):new Uint32Array(total);
 const index=new T.BufferAttribute(ids,1).setUsage(T.DynamicDrawUsage);
 geometry.setIndex(index);geometry.setDrawRange(0,0);
 let previous=null,width=0,height=0;
 return function(renderer,scene,cam){
  const windows=season===3&&quality>0&&!visualOptions.conserve;
  if(previous===windows&&width===screenCanvas.width&&height===screenCanvas.height&&
     prior.equals(cam.matrixWorldInverse)&&priorProjection.equals(cam.projectionMatrix))return;
  previous=windows;width=screenCanvas.width;height=screenCanvas.height;
  prior.copy(cam.matrixWorldInverse);priorProjection.copy(cam.projectionMatrix);
  matrix.multiplyMatrices(priorProjection,prior);
  const e=matrix.elements,dx=width/(width+201),dy=height/(height+201);
  for(let j=0;j<16;j+=4){e[j]*=dx;e[j+1]*=dy}
  frustum.setFromProjectionMatrix(matrix);
  // The shader's 280 m cutoff is measured along the camera's *forward*
  // axis, with a 19 cm bias towards the eye. Keep an extra metre.
  const m=prior.elements;
  frustum.planes[4].setComponents(m[2],m[6],m[10],m[14]+281);
  let changed=false;
  for(const g of groups){
   const n=windows?g.ids.length:g.lights;
   const visible=n&&frustum.intersectsBox(g.bounds)?n:0;
   if(g.count!==visible){g.count=visible;changed=true}
  }
  if(!changed)return;
  let count=0;
  for(const g of groups)for(let j=0;j<g.count;j++)ids[count++]=g.ids[j];
  geometry.setDrawRange(0,count);
  if(count){
   index.clearUpdateRanges();index.addUpdateRange(0,count);index.needsUpdate=true
  }
 }
}
function createGlows(){
 let a=[],b=[],c=[];
 for(const [x,y,z,r,col,dx,dz] of glows){
  if(dx===undefined){a.push(x,y,z);b.push(r);c.push(...rgb(col))}
  else for(const s of [-1,1]){
   a.push(x+s*dx,y,z+s*dz);b.push(r*.71);c.push(...rgb(col))
  }
 }
 const lamps=b.length;
 litBays(a,b,c);
 const all=b.length;
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(a,3));geo.setAttribute('strength',new T.Float32BufferAttribute(b,1));geo.setAttribute('hue',new T.Uint8BufferAttribute(c,3,true));
 const mat=makeShader(`
  ${fogGL}
  attribute float strength;attribute vec3 hue;varying vec3 vHue;varying float vWindow;uniform float uNight,uSeason,uSeasonTurn,uLevel;
  uniform vec4 uWeather;
  void main(){
   vec4 p=modelViewMatrix*vec4(position,1.);
   // Bias toward the eye along the ray. The projected glow stays centred
   // on its bulb, including at the edges of a wide phone camera.
   vWindow=step(strength,.0);
   p.xyz*=1.-min(.2,(.19+.224*vWindow)/max(.15,-p.z));
   float z=max(.15,-p.z);
   float frost=uSeason>2.5?1.-uSeasonTurn:0.;
   if(z>=280.){gl_Position=vec4(2.,2.,2.,1.);return;}
   gl_Position=projectionMatrix*p;
   if(vWindow>.5){
    if(z>215.||z<3.){gl_Position=vec4(2.,2.,2.,1.);return;}
    gl_PointSize=clamp(uLevel*(-strength)*3.26/z,2.,172.);
    vHue=hue*frost*(.113+.029*uNight)*smoothstep(3.,14.,z)*(1.-smoothstep(97.,215.,z))*smoothstep(.02,.38,uNight);
    if(uFogDensity>0.)vHue*=fogTransmission(length(p.xyz));
    return;
   }
   // A wider aureole in humid air, anchored to the emitter in both
   // a wide walking view and a longer photographic lens.
   float spread=mix(1.87,2.74,uWeather.x);
   float zoom=clamp(projectionMatrix[1][1]*.565,.77,1.71);
   if(uFogDensity>0.){
    // Bright filaments carry farther than reflected light. Small marker
    // lamps stay dim so a row of them cannot turn into a solid stripe.
    float d=length(p.xyz);
    float lamp=smoothstep(.6,1.46,strength);
    float distant=smoothstep(98.,197.,d);
    float scatter=mix(2.7,7.+5.3*distant,lamp)*clamp(projectionMatrix[1][1]*.58,.8,3.);
    gl_PointSize=clamp(uLevel*strength*scatter/z,2.,199.);
    float gain=mix(.27,1.18+.91*distant,lamp)*smoothstep(.02,.57,uNight);
    vHue=mix(hue,vec3(1.,.925,.787),.37*lamp)*gain*sqrt(fogTransmission(d))*(1.-smoothstep(185.,280.,d));
    return;
   }
   gl_PointSize=clamp(uLevel*strength*mix(spread*zoom,2.83,frost)/z,2.,199.);
   vHue=hue*(.15+uNight*.7)*(1.-smoothstep(90.,280.,z))*smoothstep(.02,.23,uNight);
   if(frost>0.){
    float neutral=smoothstep(.37,.82,min(hue.r,min(hue.g,hue.b))/max(.001,max(hue.r,max(hue.g,hue.b))));
    vHue*=mix(vec3(1.),mix(vec3(1.),vec3(1.25,1.012,.77),neutral)*(1.34-.22*uNight),frost);
   }
  }
 `,`varying vec3 vHue;varying float vWindow;uniform float uSeason,uSeasonTurn,uFogDensity;uniform vec4 uWeather;
  void main(){
   float r=length(gl_PointCoord-.5)*2.;
   float halo;
   if(vWindow>.5)halo=exp(-r*r*5.72)*(1.-smoothstep(.86,1.,r));
   else if(uFogDensity>0.){
    float core=.77*exp(-r*r*288.);
    halo=(core+.39*exp(-r*5.4)+.128*exp(-r*r*3.8))*(1.-smoothstep(.74,1.,r));
   }
   else{
    float taper=max(0.,1.-r*r);
    halo=taper*taper*(.86/(1.+31.*r*r)+(.115+.093*uWeather.x)/(1.+4.8*r*r));
    if(uSeason>2.5){
     float core=exp(-r*r*84.);
     float ice=(.74*pow(max(0.,1.-r),3.3)+.32*core+.113*exp(-r*r*3.7))*(1.-smoothstep(.78,1.,r));
     halo=mix(ice,halo,uSeasonTurn);
    }
   }
   gl_FragColor=vec4(vHue,halo);
  }`,
 {transparent:true,blending:T.AdditiveBlending,depthWrite:false});
 let pts=new T.Points(geo,mat);
 pts.onBeforeRender=glowVisibility(geo,lamps,all);
 scene.add(pts);lightMeshes.push(pts)
}
// Identical lettering shares one rectangle even if the model repeats it at
// every entrance. Sort complete rows before rasterizing to cap GPU memory.
// Scale the largest plaques first, retaining enough pixels for small notices.
function layoutSigns(){
 const size=min(maxTex,[2048,3072,4096][textureTier]),pad=3,unique=new Map();
 for(const it of signs){
  const {x,y,z,w,h,a,text,style,fg,bg}=it;
  if(!w||!h||!text)continue;
  if(![w,h,a,x,y,z].every(Number.isFinite)){console.error('无效铭牌位置',text);continue}
  const vertical=h>w*1.5&&Array.from(text).length>1;
  let oh=round(clamp(h*108,36,178)),ow=round(clamp(oh*w/h,42,1160));
  if(h>w*1.5){oh=round(clamp(text.length*54,60,644));ow=round(clamp(oh*w/h,45,147))}
  // The cat portrait camera can fill the view with a palm-sized plaque.
  // Share both inscriptions across the wooden houses in the existing atlas.
  if(textureTier&&style==='kai'&&w<.2&&h<.1&&!vertical){
   ow=max(ow,round(w*2048));oh=max(oh,round(h*2048))
  }
  // A single waist-high marker fills the view from the path. Resolve
  // the cut enamel and calligraphy at arm's length in the shared atlas.
  if(textureTier&&(style==='magnolia'&&text==='玉兰花枝'||style==='kai'&&text==='玉兰大道')){
   ow=round(372*w);oh=round(372*h)
  }
  if(textureTier&&style==='guide'){
   ow=max(ow,round(301*w));oh=max(oh,round(301*h))
  }
  if(style==='dut')ow=oh=180;
  if(style==='riser'){ow=512;oh=16}
  // Pack the inscription sideways in a normal row. Match its resolution
  // to the short screen edge so small displays don't fade it across the road.
  if(style==='westName'){
   ow=clamp(min(innerWidth,innerHeight),360,810);oh=round(ow*36/270)
  }
  const k=[text,style,ow,oh,vertical].join('\0');
  let slot=unique.get(k);
  if(!slot){
   const weight=clamp(Math.pow(94/min(oh,ow),.43),.78,1.67);
   slot={text,style,ow,oh,vertical,weight,copies:[]};unique.set(k,slot)
  }
  slot.copies.push(it);
 }
 const order=[...unique.values()].sort((a,b)=>b.oh-a.oh||b.ow-a.ow);
 function pack(ratio){
  let x=pad,y=pad,lh=0;
  for(const item of order){
   const factor=item.style==='westName'?1:min(1,ratio*item.weight);
   item.w=max(12,round(item.ow*factor));item.h=max(12,round(item.oh*factor));
   if(x+item.w+pad>size){x=pad;y+=lh+pad*2;lh=0}
   item.x=x;item.y=y;x+=item.w+pad*2;lh=max(lh,item.h);
  }
  return y+lh+pad;
 }
 let height=0,r=1,ratio;
 do{
  ratio=r; height=pack(r);r*=min(.96,sqrt(size/height)*.978);
 }while(height>size&&r>.08);
 if(height>size)throw Error('铭牌图集超出设备范围');
 // Keep the chosen size of every glyph and the original order of the
 // transparent meshes. Only the painter walks the compacted rows.
 const rows=[],free=[],sorted=order.slice().sort((a,b)=>b.h-a.h);
 const gap=2*pad,leastH=gap+(sorted[sorted.length-1]?.h||0);
 let leastW=size,bottom=0;
 for(const slot of sorted)leastW=min(leastW,slot.w+gap);
 function offer(row,x,y,w,h){
  if(w>=leastW&&h>=leastH)free.push({row,x,y,w,h})
 }
 for(const slot of sorted){
  const w=slot.w+gap,h=slot.h+gap;
  // Reuse space below narrow vertical plaques as well as at row ends.
  // Limit the search even when the campus has many distinct inscriptions.
  let index=-1,area=Infinity;
  for(let i=max(0,free.length-32);i<free.length;i++){
   const r=free[i];
   if(r.w>=w&&r.h>=h&&r.w*r.h<area){index=i;area=r.w*r.h}
  }
  let cell;
  if(index<0){
   cell={row:[],x:0,y:bottom,w:size,h};
   rows.push(cell.row);bottom+=h
  }else{
   cell=free[index];free[index]=free[free.length-1];free.pop()
  }
  const {row,x,y}=cell;
  slot.x=x+pad;slot.y=y+pad;row.push(slot);
  offer(row,x,y+h,w,cell.h-h);
  offer(row,x+w,y,cell.w-w,cell.h)
 }
 let paintOrder;
 if(bottom>0&&bottom<height){height=bottom;paintOrder=rows.flat()}
 else{
  pack(ratio);
  paintOrder=order.slice().sort((a,b)=>a.y-b.y||b.h-a.h)
 }
 height=min(size,Math.ceil(height/4)*4);
 return {order,paintOrder,size,pad,height,seal:DUT_SEAL,name:DUT_NAME,count:signs.length,
  edge:min(innerWidth,innerHeight)}
}

// These functions also run on the painting thread. They receive
// plain glyph positions and the two local outlines, never any game state.
async function paintSignMask({order,paintOrder=order,size,pad,height,seal:DUT_SEAL,name:DUT_NAME},checkpoint){
 const fonts={sans:'"Microsoft YaHei","PingFang SC",sans-serif',kai:'KaiTi,"STKaiti","SimSun",serif',brush:'STXingkai,KaiTi,"STKaiti",serif',serif:'"STZhongsong","SimSun",serif'};
 // Keep only the tallest packed row in RGBA. The final row may include
 // three extra blank lines from aligning the mask height to four texels.
 let rowHeight=pad*2+3;
 for(const slot of order)rowHeight=max(rowHeight,slot.h+pad*2+3);
 const atlas=makeCanvas(size,rowHeight),ctx=atlas.getContext('2d',{willReadFrequently:true});
 const data=new Uint8Array(size*height);
 let done=0,top=0,end=0,font='';
 ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';
 const flush=bottom=>maskRows(ctx,data,3,size,height,top,bottom-top,
  checkpoint&&(()=>checkpoint(.96*done/max(1,order.length))));
 for(const slot of paintOrder){
  const {x,y,w,h,text,style,vertical}=slot;
  // A shorter inscription can sit beneath the first one in this strip.
  // Flush only once the next row begins, below every mark already drawn.
  if(end&&y>end){
   await flush(y-pad);
   // The tallest slot leads each strip. Clear all pixels about to be
   // read, including up to three lines of alignment on the final strip.
   ctx.clearRect(0,0,size,h+pad*2+3);
   top=y-pad
  }
  end=max(end,y+h+pad);
  if(checkpoint&&!(++done%15))await checkpoint(.96*done/order.length);
  const chars=Array.from(text);
  let fs=round(min(vertical?w*.89:h*.86,vertical?h*.92/chars.length:w*.98/(chars.length*.97)));
  fs=max(6,fs);
  const next=(style==='brush'?'normal ':'bold ')+fs+'px '+(fonts[style]||fonts.sans);
  if(next!==font)ctx.font=font=next;
  ctx.save();ctx.translate(x+w/2,y+h/2-top);
  if(style==='dut'&&typeof DUT_SEAL==='string'&&typeof Path2D!=='undefined'){
   ctx.scale(w/187.02,h/187.02);ctx.translate(-105.795,-102.166);
   ctx.fill(new Path2D(DUT_SEAL))
  }else if(style==='westName'){
   ctx.rotate(-Math.PI/2);ctx.scale(h/36,w/270);ctx.translate(-18,-135);
   ctx.fill(new Path2D(DUT_NAME))
  }else if(style==='riser'){
   // Original sea, mountain and gull motif. Each atlas tile is one
   // narrow slice. Clip in atlas space so the adjacent signs stay clean.
   ctx.beginPath();ctx.rect(-w/2,-h/2,w,h);ctx.clip();
   ctx.scale(w/512,h/16);ctx.translate(-256,(Number(text.slice(-1))-7.5)*16);
   const stroke=path=>ctx.fill(new Path2D(path));
   stroke('M0 69L54 48 70 53 101 32 143 57 176 47 216 65 249 59 301 79 330 70 378 55 394 59 440 33 459 40 473 34 512 48V93H0Z');
   stroke('M229 73L280 39 299 57 328 27 386 69 342 53 313 60 280 49Z');
   ctx.beginPath();ctx.arc(214,36,17,0,Math.PI*2);ctx.fill();
   for(const [a,b] of [[135,25],[173,36],[374,28],[412,16]]){
    ctx.save();ctx.translate(a,b);stroke('M-21 -5Q-7 -6 0 0Q6 -8 21 -5Q7 -1 0 7Q-7 -1 -21 -5');ctx.restore()
   }
   for(let i=0;i<7;i++){
    ctx.save();ctx.translate(74*i,0);
    stroke('M0 104Q15 95 38 102T74 103V108Q59 116 38 108T0 110ZM-18 119H24L15 123H-23ZM33 119H48L40 123H28Z');
    ctx.restore()
   }
  }else if(style==='magnolia')magnoliaMask(ctx,w,h,text==='玉兰花枝');
  else if(vertical){for(let i=0;i<chars.length;i++)ctx.fillText(chars[i],0,(i-(chars.length-1)/2)*h/chars.length)}
  else if(w>h*chars.length*.91&&chars.length>1&&/[\u4e00-\u9fff]/.test(text)){
   let gap=(w-fs*.96)/(chars.length-1);
   for(let i=0;i<chars.length;i++)ctx.fillText(chars[i],(i-(chars.length-1)/2)*gap,h*.025)
  }else ctx.fillText(text,0,h*.027,w*.98);
  ctx.restore();
 }
 await flush(height);
 atlas.width=atlas.height=1;
 return data
}
async function signPainter({data}){
 try{
  const mask=await paintSignMask(data);
  postMessage(mask,[mask.buffer])
 }catch{postMessage(null)}
}
function warmSigns(){
 // Let browsers without offscreen 2D, restrictive hosts and smaller
 // devices use the same row-by-row painter on the main thread.
 if(thinDevice||navigator.hardwareConcurrency<4||typeof Worker==='undefined'||
    typeof OffscreenCanvas==='undefined'||typeof Path2D==='undefined')return null;
 const layout=layoutSigns();
 const ready=new Promise(resolve=>{
  let url,worker,timer;
  function finish(value){
   clearTimeout(timer);
   worker?.terminate();
   if(url)URL.revokeObjectURL(url);
   resolve(value)
  }
  try{
   const code=['"use strict";const {min,max,round}=Math,makeCanvas=(w,h)=>new OffscreenCanvas(w,h);',
    maskRows,magnoliaMask,paintSignMask,signPainter,'self.onmessage=signPainter;'].join('\n');
   url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
   worker=new Worker(url);
   worker.onmessage=({data})=>finish(data instanceof Uint8Array&&data.length===layout.size*layout.height?data:null);
   worker.onerror=e=>{e.preventDefault();finish(null)};
   worker.onmessageerror=()=>finish(null);
   timer=setTimeout(()=>finish(null),16000);
   const {paintOrder,...sheet}=layout;
   const order=paintOrder.map(({x,y,w,h,text,style,vertical})=>({x,y,w,h,text,style,vertical}));
   worker.postMessage({...sheet,order})
  }catch{finish(null)}
 });
 return {layout,ready}
}
async function drawSigns(checkpoint,prepared){
 // A resize can change the west gate nameplate resolution while the
 // campus builds. Keep the rectangles and their texels from one layout.
 const current=prepared?.layout.count===signs.length&&prepared.layout.edge===min(innerWidth,innerHeight);
 const layout=current?prepared.layout:layoutSigns(),{order,size,height}=layout;
 const warmed=current?await prepared.ready:null;
 const data=warmed||await paintSignMask(layout,checkpoint&&(f=>checkpoint(.8*f)));
 const list=new Map();
 // Store the two colours per sign independently of the glyph mask.
 let sample;
 const swatches=new Map([[null,[0,0,0,0]]]);
 function rgba(color){
  if(color==null)return swatches.get(null);
  if(!swatches.has(color)){
   // Reuse the model palette for opaque swatches. Reserve canvas
   // readback for CSS colours with named components or transparency.
   if(typeof color==='number'||/^#[a-f\d]{6}$/i.test(color))swatches.set(color,[...rgb(color),255]);
   else{
    sample??=makeCanvas(1).getContext('2d',{willReadFrequently:true});
    sample.clearRect(0,0,1,1);sample.fillStyle='#fff';sample.fillStyle=color;
    sample.fillRect(0,0,1,1);swatches.set(color,Array.from(sample.getImageData(0,0,1,1).data))
   }
  }
  return swatches.get(color)
 }
 let done=0;
 for(const {x,y,w,h,style,copies} of order){
  if(checkpoint&&!(++done%15))await checkpoint(.8+.2*done/order.length);
  for(const it of copies){
   const {x:cx,y:cy,z:cz,w:ww,h:hh,a}=it;
   const key=batchKey(cx,cz);
   let entry=list.get(key);if(!entry)list.set(key,entry={p:[],uv:[],idx:[],ink:[],back:[]});
   const n=entry.p.length/3,ink=rgba(it.fg),back=rgba(it.bg);
   for(let [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
    const dz=(it.floor?-1:it.slope||0)*(v-.5)*hh;
    const px=cx+cos(a)*(u-.5)*ww+sin(a)*dz,pz=cz-sin(a)*(u-.5)*ww+cos(a)*dz;
    // A path marking faces up. Terrain-relative paint follows a sloping
    // segment, leaving the height of the original anchor unchanged.
    const lift=it.floor==='terrain'?terrain(px,pz)-terrain(cx,cz):it.floor?0:(v-.5)*hh;
    entry.p.push(px,cy+lift,pz);
    // Store exact atlas texels. Even the largest sheet fits in 16 bits.
    if(style==='westName')entry.uv.push(x+(1-v)*w,height-y-(1-u)*h);
    else entry.uv.push(x+(it.mirror?1-u:u)*w,height-y-(1-v)*h);
    entry.ink.push(...ink);entry.back.push(...back);
   }
   entry.idx.push(n,n+1,n+2,n,n+2,n+3);
  }
 }
 shapeStats.plaques=order.length;shapeStats.signTexels=size*height;
 const tex=packedMask(data,size,height,8);
 const signMat=makeShader(`varying vec2 st;varying vec3 vP;varying vec4 ink,back;
  attribute vec4 inkColor,backColor;
  void main(){ink=inkColor;back=backColor;st=uv;vP=position;gl_Position=campusClip(vP);}`,sharedGL+`
  varying vec2 st;varying vec3 vP;varying vec4 ink,back;
  uniform sampler2D atlas;
  uniform vec2 atlasStep;
  // Dark paint belongs in the same light as the stone behind it. An
  // unconditional return to the original swatch makes charcoal as bright
  // as shaded limestone at twilight. Only pale lettering reflects much
  // of the diffuse fill. The backing has no independent light source.
  vec3 lettering(vec3 pigment,vec3 light,float bounce){
   float luma=dot(pigment,vec3(.239,.667,.094));
   // Keep the return from a saturated red or blue front as well.
   float peak=max(pigment.r,max(pigment.g,pigment.b));
   float pale=smoothstep(.24,.71,max(luma,.62*peak+.71*(peak-luma)));
   vec3 fill=mix(vec3(.986),uAmbient,.14+.07*uNight)*(1.-.29*uNight);
   return pigment*mix(light,max(light,fill),pale*bounce);
  }
  void main(){
   // The winding matches the visible face. Compute derivatives before
   // the alpha test, so letters at the edge of a quad have a stable normal.
   vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));
   bool plaque=uIndoor<.5&&n.y<=.8;
   vec2 footprint=fwidth(st);
   float span=max(min(footprint.x,footprint.y),.39*max(footprint.x,footprint.y));
   float mask=texture2D(atlas,st*atlasStep,plaque?-.38:0.).r;
   if(uReflection>.5&&vP.y<uClip)discard;
   float cut=.26;
   if(plaque){
    // Preserve fractional strokes as the view turns oblique. Fade out
    // before the coarse atlas mips start mixing neighbouring notices.
    float detail=1.-smoothstep(2.,6.,span);
    mask+=mask*(1.-mask)*detail*(mask-.02);
    // Suppress stray coverage from adjacent glyphs before fading. A
    // fixed alpha test after the fade would make dark strokes pop off.
    // At arm's length a single atlas texel can span several screen
    // pixels. Narrow its soft edge, retaining the original area when
    // the sign is oblique or its strokes approach one screen pixel.
    float width=max(footprint.x,footprint.y);
    float zoom=1.-smoothstep(.19,.94,width);
    float stroke=.146+.458*width;
    mask=mix(mask,smoothstep(.496-stroke,.496+stroke,mask),.861*zoom);
    float edge=mix(.26,.045,detail);
    mask*=smoothstep(.43*edge,edge,mask);
    mask*=1.-smoothstep(5.5,11.,span);
    cut=.004;
   }
   float a=mask*ink.a;
   float weight=a+back.a*(1.-a);if(weight<cut)discard;
   vec3 lit=mix(back.rgb,ink.rgb,a/weight);
   if(plaque){
    float sun=dot(n,uSun)>.001?directShadow(vP,n):0.;
    vec3 light=illuminate(vec3(1.),n,vP,sun,1.)+.64*pavementLight(vP,2.5);
    vec3 front=lettering(ink.rgb,light,.79);
    lit=back.a>0.?mix(lettering(back.rgb,light,.23),front,a/weight):front;
   }else if(uIndoor<.5){
    // Paint on a track follows the grain and the shade of the running surface.
    float ao=texture2D(uAO,mapUV(vP.xz)).r;
    float granule=texture2D(uGrain,vP.xz*.216).g;
    lit*=.89+.15*granule;
    weight*=.67+.31*smoothstep(.09,.32,granule);
    lit=illuminate(lit,n,vP,directShadow(vP,n),ao)+pavementLight(vP,0.)*(lit*.75+.14);
   }
   gl_FragColor=vec4(air(lit,vP),weight);
  }`,{uniforms:{...uniforms,atlas:{value:tex},atlasStep:{value:new T.Vector2(1/size,1/height)}},transparent:true,side:T.FrontSide},'signs');
 for(let item of list.values()){
  const g=flatGeom(item.p,null,null,null,item.idx);
  g.setAttribute('uv',new T.Uint16BufferAttribute(item.uv,2));
  g.setAttribute('inkColor',new T.Uint8BufferAttribute(item.ink,4,true));
  g.setAttribute('backColor',new T.Uint8BufferAttribute(item.back,4,true));
  staticItem(new T.Mesh(g,signMat),3,false)
 }
}
let shadowRT,shadowX=1e7,shadowZ=1e7,shadowPreset=-1;
const shadowDirection=V3();
let lastShadowFrame=-1,priorShadowRT=null,shadowHistoryReady=false;
function releaseShadowHistory(lost=false){
 if(priorShadowRT&&!lost)priorShadowRT.dispose();
 priorShadowRT=null;shadowHistoryReady=false;
 setU('uPriorSunMap',null);setU('uShadowHistory',0)
}
const sunCam=new T.OrthographicCamera(-115,115,115,-115,1,550);
sunCam.layers.set(2);
const shadowMat=new T.MeshDepthMaterial({side:T.DoubleSide,depthPacking:T.BasicDepthPacking,colorWrite:false});
const pairedSun=compactTransforms&&renderer.capabilities.isWebGL2!==false;
if(compactTransforms&&!pairedSun)shadowMat.onBeforeCompile=shader=>{
 shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',affineDepth)
};
if(pairedSun){
 shadowMat.defaultAttributeValues={sunFace:[0,0,0],taper:[0]};
 shadowMat.onBeforeCompile=shader=>{
  // Orthographic rays are parallel. Only the face nearer the sun can
  // supply the minimum depth of a closed box. Match r160's opposite
  // vertex order, including the diagonal on each of its six quads.
  shader.vertexShader='#ifdef USE_INSTANCING\n'+poleGL+'\nattribute vec3 sunFace;\n#endif\n'+
   shader.vertexShader.replace('#include <project_vertex>',`
    #ifdef USE_INSTANCING
     transformed.xz*=poleRadius(transformed.y);
     vec3 face=abs(sunFace);vec3 axis=mat3(instanceMatrix)*face;
     if(dot(face,face)==1.&&(mat3(modelViewMatrix)*axis).z<0.)
      transformed*=face.y>.5?vec3(1.,-1.,-1.):vec3(-1.,1.,-1.);
    #endif
   `+affineDepth)
 }
}
// Both passes only write depth. Three r160 accepts zero colour outputs on
// its multiple render target, but may set up draw buffers again on rebind.
function bindShadowTarget(target){
 renderer.setRenderTarget(target);
 if(target.isWebGLMultipleRenderTargets){
  const gl=renderer.getContext();
  gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE)
 }
}
function makeShadowTarget(size){
 function attachDepth(target){
  const depth=new T.DepthTexture(size,size,T.UnsignedIntType);
  depth.minFilter=depth.magFilter=T.NearestFilter;
  target.depthTexture=depth;
  return target
 }
 if(renderer.capabilities.isWebGL2&&T.WebGLMultipleRenderTargets){
  const gl=renderer.getContext();
  const target=attachDepth(new T.WebGLMultipleRenderTargets(size,size,0,{depthBuffer:true}));
  try{
   bindShadowTarget(target);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE||gl.isContextLost())return target
  }finally{renderer.setRenderTarget(null)}
  target.dispose()
 }
 // Compatibility path for a different Three version or incomplete target.
 return attachDepth(new T.WebGLRenderTarget(size,size,{
  minFilter:T.NearestFilter,magFilter:T.NearestFilter,
  format:renderer.capabilities.isWebGL2?T.RedFormat:T.RGBAFormat,depthBuffer:true
 }))
}
function refreshShadow(pos,force=false){
 if(indoor||!visualOptions.shadows){
  if(priorShadowRT)releaseShadowHistory();
  shadowPreset=-1;setU('uShadowOn',0);return
 }
 const size=min(maxTex,visualOptions.shadowLimit||4096,quality===0?1024:quality===2?4096:2048);
 if(!shadowRT||shadowRT.width!==size){
  releaseShadowHistory();
  if(shadowRT)shadowRT.dispose();
  shadowRT=makeShadowTarget(size);setU('uTap',1/size);force=true
 }
 setU('uShadowOn',1);
 const h=pos.y-terrain(pos.x,pos.z);
 let span=h>42?min(560,188+h*.8):quality===2?123:quality===0?73:96;
 const targetX=pos.x,targetZ=pos.z,key=sunSlot*256+season*64+period*12+quality*2+(h>42?1:0);
 // A vertical flight changes the required footprint even when x and z
 // stay fixed. Keep a margin so each metre of ascent does not re-render
 // the map, and measure horizontal travel against the actual depth map.
 const age=elapsed-lastShadowFrame,angle2=shadowDirection.distanceToSquared(uniforms.uSun.value);
 const moving=activeScene==='walk'&&campusWeather.clock==='auto';
 const nearby=!force&&shadowPreset===key&&abs(span-sunCam.right)<sunCam.right*.125&&
    dist2(shadowX,shadowZ,targetX,targetZ)<(sunCam.right*.3)**2;
 // Reuse both maps for all the intervening frames. A regular cadence
 // keeps the transition speed predictable even near noon. Linear weights
 // avoid the repeated stop/start of easing every individual clock sample.
 const cadence=quality===2?.35:quality===1?.5:.8;
 // Keep a common scale while climbing inside the existing coverage band.
 // A larger altitude change starts a new pair instead of blending scales.
 if(nearby&&h>42)span=sunCam.right;
 const continuous=moving&&nearby&&age>=0&&
    age<=cadence+.24&&angle2<.025*.025;
 if(continuous&&(age+1e-7<cadence||angle2<1e-13)){
  setU('uShadowHistory',shadowHistoryReady?max(0,1-age/cadence):0);
  return
 }
 if(!moving&&priorShadowRT)releaseShadowHistory();
 if(nearby&&!moving&&angle2<1e-13)return;
 // A cut, teleport, explicit light choice, first-frame batch, change of
 // resolution or major clock correction must start from one fresh map.
 shadowHistoryReady=continuous&&!!shadowRT.depthTexture;
 if(shadowHistoryReady){
  const next=priorShadowRT||makeShadowTarget(size);
  priorShadowRT=shadowRT;shadowRT=next;
  uniforms.uPriorSunMatrix.value.copy(uniforms.uSunMatrix.value);
  uniforms.uPriorShadowBasis.value.copy(uniforms.uShadowBasis.value);
  setU('uPriorSunMap',priorShadowRT.depthTexture)
 }
 setU('uShadowHistory',shadowHistoryReady?1:0);
 shadowDirection.copy(uniforms.uSun.value);lastShadowFrame=elapsed;
 shadowPreset=key;shadowX=targetX;shadowZ=targetZ;
 const aim=V3(targetX,terrain(targetX,targetZ)+4,targetZ);
 sunCam.position.copy(aim).addScaledVector(uniforms.uSun.value,span+195);
 sunCam.left=-span;sunCam.right=span;sunCam.bottom=-span;sunCam.top=span;sunCam.far=2*span+390;
 sunCam.lookAt(aim);sunCam.updateProjectionMatrix();sunCam.updateMatrixWorld();
 uniforms.uShadowBasis.value.setFromMatrix4(sunCam.matrixWorldInverse);
 const projection=uniforms.uSunMatrix.value;
 projection.multiplyMatrices(sunCam.projectionMatrix,sunCam.matrixWorldInverse);
 // Pin the depth grid to the landscape. Crossing a tile boundary while
 // cycling no longer changes the sampling phase on every railing and leaf.
 for(const i of [12,13]){
  const offset=projection.elements[i]*size*.5;
  sunCam.projectionMatrix.elements[i]+=(round(offset)-offset)*2/size;
 }
 sunCam.projectionMatrixInverse.copy(sunCam.projectionMatrix).invert();
 projection.multiplyMatrices(sunCam.projectionMatrix,sunCam.matrixWorldInverse);
 uniforms.uShadowPitch.value.set(2*span/size,1/(sunCam.far-sunCam.near));
 scene.overrideMaterial=shadowMat;
 try{
  prepareBoxDepth(sunCam);
  // Depth-only rendering cannot see the needle cutouts. Use the continuous
  // body underneath them, so no rectangular shadows appear in the crown.
  for(const o of clippedCrowns)if(o.visible)o.geometry.drawRange.count=o.geometry.userData.crown;
  bindShadowTarget(shadowRT);campusSight.draw(sunCam);renderer.setRenderTarget(null);
  if(typeof canopyPass==='function')canopyPass(false);
 }finally{
  for(const o of clippedCrowns)if(o.visible)o.geometry.drawRange.count=Infinity;
  restoreBoxDepth();
  scene.overrideMaterial=null;renderer.setRenderTarget(null)
 }
 setU('uSunMap',shadowRT.depthTexture);
}
