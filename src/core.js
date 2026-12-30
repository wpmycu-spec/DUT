// Campus coordinates are metres in a tangent plane centred on the main building.
// East is +X; south is +Z. All vertices are constructed in real 3-D, in local frames.
// Shared by the water jets, the ambient spray and the local score.
const fountainShow={x:97.4,z:218.6,phrase:8};
const T=THREE,PI=Math.PI,TAU=PI*2,deg=PI/180;
const {abs,sin,cos,atan2,sqrt,hypot,floor,round,min,max,pow,exp}=Math;
const clamp=(x,a,b)=>min(b,max(a,x)),sat=x=>clamp(x,0,1),mix=(a,b,t)=>a+(b-a)*t;
const smooth=x=>(x=sat(x),x*x*(3-2*x));
const nearAng=(a,b)=>a+atan2(sin(b-a),cos(b-a));
function randomSeed(seed=1){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)}
const rand=randomSeed(19490415),pick=(arr,r=rand)=>arr[floor(r()*arr.length)];
const V3=(...a)=>new T.Vector3(...a), mat4=()=>new T.Matrix4();
// South entrance. This is the wall face, distinct from the alignment
// origin of the parallel carriageway and the hotel gate.
const southStone={x:353.778,z:531.85,a:.0125};
const dom=id=>document.getElementById(id);
// Callers without a scheduler (including geometry tools) still build in a
// single synchronous pass. In the game, yield between complete, ordered
// batches without changing the random stream or parking decisions.
function assembleInStages(parts,checkpoint){
 if(!checkpoint){
  let step;
  do{step=parts.next()}while(!step.done);
  return step.value
 }
 return (async()=>{
  for(let part=parts.next();;part=parts.next()){
   if(part.done)return part.value;
   await checkpoint(part.value)
  }
 })()
}
function buildSections(B,steps,checkpoint){
 function* parts(){
  for(let i=0;i<steps.length;i++){
   steps[i](B);
   yield (i+1)/steps.length
  }
 }
 return assembleInStages(parts(),checkpoint)
}
const waitFrame=()=>new Promise(r=>requestAnimationFrame(()=>r()));
function makeCanvas(w,h=w){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
// The flags are indexed cloth grids with tightly packed float attributes.
// Accumulate the same area-weighted normals directly in their reusable
// buffers, avoiding three attribute reads and writes per face vertex.
function updateCloth(g){
 const {position,normal}=g.attributes,p=position.array,n=normal.array,idx=g.index.array;
 n.fill(0);
 for(let i=0;i<idx.length;i+=3){
  const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3;
  const ux=p[c]-p[b],uy=p[c+1]-p[b+1],uz=p[c+2]-p[b+2];
  const vx=p[a]-p[b],vy=p[a+1]-p[b+1],vz=p[a+2]-p[b+2];
  const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
  n[a]+=x;n[a+1]+=y;n[a+2]+=z;
  n[b]+=x;n[b+1]+=y;n[b+2]+=z;
  n[c]+=x;n[c+1]+=y;n[c+2]+=z
 }
 for(let i=0;i<n.length;i+=3){
  const x=n[i],y=n[i+1],z=n[i+2],inv=1/(sqrt(x*x+y*y+z*z)||1);
  n[i]=x*inv;n[i+1]=y*inv;n[i+2]=z*inv
 }
 position.needsUpdate=normal.needsUpdate=true
}
// Both forecourts use one double-sided 30 x 20 flag pattern. The small
// stars each point at the centre of the large star.
let nationalFlagTexture;
function nationalFlagMap(){
 if(nationalFlagTexture)return nationalFlagTexture;
 if(typeof document==='undefined')return null; // headless geometry checks
 const canvas=makeCanvas(600,400),g=canvas.getContext('2d');
 g.scale(20,20);g.fillStyle='#df2121';g.fillRect(0,0,30,20);
 g.fillStyle='#ffdc52';
 for(const [x,y,r] of [[5,5,3],[10,2,1],[12,4,1],[12,7,1],[10,9,1]]){
  const a=r===3?-PI/2:atan2(5-y,5-x);
  g.beginPath();
  for(let i=0;i<10;i++){
   const b=a+i*PI/5,rad=r*(i%2?.381966:1);
   g.lineTo(x+rad*cos(b),y+rad*sin(b));
  }
  g.fill();
 }
 nationalFlagTexture=new T.CanvasTexture(canvas);
 nationalFlagTexture.colorSpace=T.SRGBColorSpace;
 return nationalFlagTexture
}
function fromB64(str){let bin=atob(str),buf=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)buf[i]=bin.charCodeAt(i);return new Int16Array(buf.buffer)}
const world=WORLD,dem=world.dem,heights=fromB64(dem.h),remotes=fromB64(dem.far);
function terrain(x,z){
 if(x>3800)return 0;
 const u=clamp((x-dem.x0)/dem.step,0,dem.nx-1.001),v=clamp((z-dem.z0)/dem.step,0,dem.nz-1.001);
 const sx=floor(u),sz=floor(v),i=sx+dem.nx*sz,fx=u-sx,fz=v-sz;
 const a=heights[i],b=heights[i+1],c=heights[i+dem.nx],d=heights[i+dem.nx+1];
 return (fx+fz<1?a+(b-a)*fx+(c-a)*fz:d+(c-d)*(1-fx)+(b-d)*(1-fz))*.01;
}
// Preserve the very last row and column where the four-metre survey
// meets the coarser 60 m elevation grid. Never let the outdoor grid
// affect interiors, which share a separate coordinate range.
function outerHeight(x,z){
 const w=dem.nx-1,d=dem.nz-1;
 const px=clamp(x,dem.x0,dem.x0+w*dem.step),pz=clamp(z,dem.z0,dem.z0+d*dem.step);
 const dx=abs(x-px),dz=abs(z-pz),t=smooth(max(dx,dz)/175);
 const sx=(px-dem.x0)/dem.step,sz=(pz-dem.z0)/dem.step;
 const i=min(floor(sx),w-1),j=min(floor(sz),d-1),idx=i+j*dem.nx;
 const here=mix(mix(heights[idx],heights[idx+1],sx-i),mix(heights[idx+dem.nx],heights[idx+dem.nx+1],sx-i),sz-j)*.01;
 if(!t)return here;
 const u=clamp(x/60+80,0,160),v=clamp(z/60+80,0,160);
 const ix=min(floor(u),159),iz=min(floor(v),159),k=ix+iz*161;
 const far=mix(mix(remotes[k],remotes[k+1],u-ix),mix(remotes[k+161],remotes[k+162],u-ix),v-iz);
 return mix(here,far*.85,t)
}
function dist2(x,z,a,b){return (x-a)**2+(z-b)**2}
function segD2(x,z,a,b){let ux=b[0]-a[0],uz=b[1]-a[1],u=sat(((x-a[0])*ux+(z-a[1])*uz)/(ux*ux+uz*uz||1));return dist2(x,z,a[0]+ux*u,a[1]+uz*u)}
function inPoly(x,z,p,r=0){
 let ok=false;
 for(let i=0,j=p.length-1;i<p.length;j=i++){
  let a=p[i],b=p[j];
  if(r>0&&segD2(x,z,a,b)<r*r)return true;
  if((a[1]>z)!=(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])ok=!ok;
 }return ok;
}
function bounds(p){
 let l=1e6,r=-l,t=l,b=r;
 for(let v of p){l=min(l,v[0]);t=min(t,v[1]);r=max(r,v[0]);b=max(b,v[1])}
 return {l,r,t,b,x:(l+r)/2,z:(t+b)/2,w:r-l,d:b-t}
}
function rectAt(x,z,w,d,a=0){
 let c=cos(a),s=sin(a);return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[x+(c*w*i+s*d*j)*.5,z+(c*d*j-s*w*i)*.5])
}
class Spatial{
 constructor(sz=15){this.sz=sz;this.hash=new Map();this.items=[]}
 add(it,p,pad=1.4,bb=bounds(p)){
  this.items.push(it);const k=this.sz;
  for(let i=floor((bb.l-pad)/k);i<=floor((bb.r+pad)/k);i++)for(let j=floor((bb.t-pad)/k);j<=floor((bb.b+pad)/k);j++){
   let key=i*10000+j;if(!this.hash.has(key))this.hash.set(key,[]);this.hash.get(key).push(it)
  }
 }
 at(x,z){return this.hash.get(floor(x/this.sz)*10000+floor(z/this.sz))||EMPTY}
}
const EMPTY=[],solids=new Spatial(),walkable=new Spatial(8),reserved=new Spatial(25),waters=new Spatial(18),planting=new Spatial(18),interacts=[],features=[],groundPaint=[],signs=[],ponds=[],glows=[],ticks=[],entityGroups=[];
const roadHash=new Spatial(20),objects=new Spatial(24);
function indexCampusRoads(){
 for(let rd of world.roads){
  if(rd.below)continue;
  for(let i=1;i<rd.p.length;i++){
   let a=rd.p[i-1],b=rd.p[i];roadHash.add({rd,a,b},[a,b],rd.w*.5+10)
  }
 }
}
function isRoad(x,z,r=0){for(let {rd,a,b} of roadHash.at(x,z)){if(segD2(x,z,a,b)<(rd.w*.5+r)**2)return true}return false}
function nearestRd(x,z,maxDist=35){
 let cur=null,best=maxDist**2;for(let v of roadHash.at(x,z)){
  let d=segD2(x,z,v.a,v.b);if(d<best){best=d;cur=v.rd}
 }return cur
}
function markPoly(index,p,h=0){
 if(p.length<3)return;
 const item={...bounds(p),p,h};
 index.add(item,p,index===reserved?7:1.4,item);return item
}
function contains2(it,x,z,r=0){
 return x>=it.l-r&&x<=it.r+r&&z>=it.t-r&&z<=it.b+r&&inPoly(x,z,it.p,r)
}
function overlaps(index,x,z,r=0){for(let it of index.at(x,z))if(contains2(it,x,z,r))return true;return false}
// A single XZ can belong to a footbridge or to the street below it.
// With no previous elevation (a teleport), always choose the upper walkable surface.
function floorAt(x,z,fromY=Infinity){
 if(x< -580&&x> -815&&z< -17&&z> -670&&typeof boyuanTube!=='undefined'){
  const lower=boyuanTube.probe(x,z,fromY);
  if(lower!==null)return lower;
 }
 const g=terrain(x,z);let h=g;
 for(const it of walkable.at(x,z)){
  if(it.h<=h||it.clearance&&it.h-fromY>2&&it.h-g>2.5)continue;
  if(contains2(it,x,z,.017))h=it.h;
 }
 return h;
}
// The paths inside the triangular garden extend past the main map
// edge. Follow the verge to its far corner, with a small flight margin.
const groundBounds={west:-1238,east:740,north:-1168,south:612};
function southLimit(x,base=groundBounds.south){
 return max(base,min(657,612+.645*(x-383),657-1.28*(x-484)))
}
// Lift is the height of the feet above the current path. Keep it separate
// from fromY, which selects a deck and is also used by spawns and routes.
function passable(x,z,r=.32,fromY=Infinity,lift=0,canCross=null){
 if(!Number.isFinite(x+z))return false;
 if(x< -580&&x> -815&&z< -17&&z> -670&&typeof boyuanTube!=='undefined'){
  const lower=boyuanTube.probe(x,z,fromY,r);
  if(lower!==null)return lower;
 }
 if(x<4000&&(x<groundBounds.west||x>groundBounds.east||z<groundBounds.north||z>groundBounds.south&&z>southLimit(x)))return false;
 for(const it of solids.at(x,z)){
  if(it.underpass&&fromY>=it.h)continue;
  if(it.clearance&&it.h-fromY>2&&it.h-terrain(x,z)>2.5)continue;
  if(!contains2(it,x,z,r))continue;
  if(!(it.hurdle&&lift>=it.hurdle)||canCross&&!canCross(it,x,z,r))return false;
 }
 for(let it of waters.at(x,z))if(contains2(it,x,z,r*.78)&&floorAt(x,z,fromY)<it.h+.015)return false;
 return true;
}
function findFree(x,z,r=.36,limit=60,fromY=Infinity){
 // Saved altitude only selects the appropriate deck. The terrain always
 // supplies the actual foot height, even for a save from an older map.
 const ok=(a,b)=>passable(a,b,r,Number.isFinite(fromY)?floorAt(a,b,fromY):Infinity);
 if(ok(x,z))return [x,z];
 for(let d=.45;d<limit;d+=.55)for(let i=0;i<24;i++){
  let t=TAU*i/24,xx=x+sin(t)*d,zz=z+cos(t)*d;
  if(ok(xx,zz))return [xx,zz]
 }return [x,z]
}
function outdoorCeiling(x,z){
 const hall=typeof mainHallCeiling==='function'?mainHallCeiling(x,z):Infinity;
 return min(hall,B.pavilionCeiling?.(x,z)??Infinity);
}
function canTakeOff(p){
 return !Number.isFinite(outdoorCeiling(p.x,p.z))&&flightFloor(p.x,p.z)<p.y+2&&
  !(typeof boyuanTube!=='undefined'&&boyuanTube.inside(p.x,p.z,p.y))
}
// Shared by the game and street preview. Indoor corridors use shorter strides.
function walkingSpeed(inside,fast,pace=5.6){
 return inside?(fast?5.8:3.4):fast?9.4:pace
}
// Hold the low speed through takeoff, then ease to full cruise at 10.5 m.
function airSpeed(p,fast){
 return mix(fast?62:27,fast?72:31,smooth((p.y-p.floor-2.5)/8))
}
// Only a successful direct launch gets a short cue. It belongs to this
// flight, not the one-time tutorial or the player's saved progress.
function startLift(p,direct){
 p.launch=0;
 p.sprintNoteUntil=direct?elapsed+2.4:0
}
function flightSprintNote(p){return elapsed<p.sprintNoteUntil?'按住 Shift 冲刺':''}
function flightFloor(x,z,r=.26){
 // Flight stays outside covered passages, even when approaching a portal
 // horizontally. Walking and landing still select the appropriate deck.
 const floor=floorAt(x,z);
 let h=floor;
 if(B.pavilionTop>h&&Number.isFinite(B.pavilionCeiling(x,z)))h=B.pavilionTop;
 if(B.mainHallTop>h&&Number.isFinite(mainHallCeiling(x,z)))h=B.mainHallTop;
 for(const b of objects.at(x,z)){
  if(b.canopy&&b.canopy.h>h&&contains2(b.canopy,x,z,r))h=b.canopy.h;
  // A custom footprint may include a walkable courtyard or arch.
  if(b.roof>h&&contains2(b,x,z,r)&&!passable(x,z,r,floor))h=b.roof;
 }
 return h
}
function flyStep(p,dx,dz,dt,lift,fast,rate=1){
 let rise=0;
 if(p.launch<1){
  const before=p.launch;
  // Both modes reuse their pilot. A new launch restores automatic lift.
  // Descending interrupts the climb but keeps the camera easing for .8 s.
  if(!before)p.cancelLift=false;
  if(lift<0&&p.y-p.floor>=.62)p.cancelLift=true;
  const t=min(dt,(1-before)*.8);
  p.launch=min(1,before+t/.8);
  if(!p.cancelLift){
   rise=2.5*(smooth(p.launch)-smooth(before));
   dt-=t;
  }
 }
 rise+=lift*dt*(fast?13.5:4.5)*rate;
 // Sweep the footprint even on a long frame. Slide along facades instead
 // of lifting the player to the roof the moment they fly into a wall.
 function move(mx,mz){
  const x=clamp(p.x+mx,groundBounds.west,groundBounds.east);
  const z=clamp(p.z+mz,groundBounds.north,southLimit(x));
  const h=flightFloor(x,z);
  if(h>p.y+.28)return false;
  p.x=x;p.z=z;p.floor=h;return true
 }
 if(dx||dz){
  const n=Math.ceil(hypot(dx,dz)/.46),mx=dx/n,mz=dz/n;
  for(let i=0;i<n;i++)if(!move(mx,mz)&&mx&&mz){move(mx,0);move(0,mz)}
 }
 const clearance=min(.62,2.5*smooth(p.launch));
 p.y=clamp(p.y+rise,p.floor+clearance,344);
}
const scene=new T.Scene(),camera=new T.PerspectiveCamera(61,1,.045,5200);
const hemi=new T.HemisphereLight('#fff7ed','#ced1d1',1.86),sunLamp=new T.DirectionalLight('#ffebcd',2.15);
scene.add(hemi,sunLamp);
// The root stays at the origin. Descendants manage their own updates.
scene.matrixAutoUpdate=false;
const MM={stone:0,brick:1,wood:2,metal:3,roof:4,glass:5,lit:6,flat:7,leaf:8,track:9,lawn:10,white:11,bark:12,petal:13,shingle:14,plane:15,cedar:16,atrium:17,tile:18,soldier:19,evergreen:30,summerBloom:31,walkBrick:32,walkStone:33,granite:34,hydrangea:35,bronze:36,gardenWalk:37,tunnel:38,ashlar:39,smokedGlass:40,trimLight:41};
const palette=new Map();
function rgb(c){
 if(palette.has(c))return palette.get(c);
 let n=typeof c==='number'?c:typeof c==='string'&&c.length===7&&c[0]==='#'?parseInt(c.slice(1),16):new T.Color(c||'#ccc').getHex();
 let v=[n>>16&255,n>>8&255,n&255];palette.set(c,v);return v
}
const batches=new Map(),triBatches=new Map(),savedMeshes=[],shapeStats={boxes:0,fine:0,facades:0,faces:0};
const tmpMat=mat4(),tmpQ=new T.Quaternion(),Yaxis=V3(0,1,0);
let forcedLOD=0;
function batchKey(x,z){return x>4000?'r'+round(x/100):floor((x+48)/96)+'x'+floor((z+48)/96)}
// Build into the native GPU layout from the first instance. A campus with
// half a million transforms would otherwise retain millions of boxed
// coordinates until the last draw call was assembled.
class CampusBatch{
 constructor(kind,lod,mutable=false){
  this.kind=kind;this.lod=lod;this.count=0;this.capacity=0;
  // Decide the layout before allocating. Borrowable bicycles edit full
  // matrices in place. CPU-only scene builders also use the full layout.
  this.stride=!mutable&&typeof compactTransforms!=='undefined'&&compactTransforms?12:16
 }
 get m(){return this.transforms.subarray(0,this.count*this.stride)}
 get a(){return this.finishes.subarray(0,this.count*4)}
 grow(){
  const capacity=8+Math.trunc(this.capacity*1.4);
  this.transforms=resizeBatch(this.transforms,Float32Array,capacity*this.stride);
  this.finishes=resizeBatch(this.finishes,Uint8Array,capacity*4);
  this.capacity=capacity
 }
 append(a,w,h,d,x,y,z,col,m){
  if(w*h*d<0)this.mirrored=true;
  if(this.count===this.capacity)this.grow();
  const step=this.stride/4,k=this.count*4,t=this.transforms,c=this.finishes;
  let j=this.count*this.stride;
  t[j]=a[0]*w;t[j+1]=a[1]*w;t[j+2]=a[2]*w;j+=step;
  t[j]=a[4]*h;t[j+1]=a[5]*h;t[j+2]=a[6]*h;j+=step;
  t[j]=a[8]*d;t[j+1]=a[9]*d;t[j+2]=a[10]*d;j+=step;
  t[j]=x;t[j+1]=y;t[j+2]=z;if(step===4)t[j+3]=1;
  c[k]=col[0];c[k+1]=col[1];c[k+2]=col[2];c[k+3]=m;
  this.count++
 }
}
// Builders own these arrays until upload. Moving large buffers while
// growing or trimming also releases the old storage before the next GC.
// A Uint16 -> Uint32 index upgrade must convert values, not raw bytes.
function resizeBatch(source,Type,length){
 if(source&&source.constructor===Type){
  if(source.byteLength>=16384&&source.buffer.transferToFixedLength)
   return new Type(source.buffer.transferToFixedLength(length*Type.BYTES_PER_ELEMENT));
  if(source.length>length)return source.slice(0,length)
 }
 const array=new Type(length);if(source)array.set(source);return array
}
function instance(kind,x,y,z,w,h,d,c,yaw,m,lod=0,quat=null){
 if(!Number.isFinite(x+y+z+w+h+d)||!Number.isFinite(yaw)||
    (quat&&!Number.isFinite(quat.x+quat.y+quat.z+quat.w)))throw new Error('模型坐标或朝向不合法 '+kind+' '+[x,y,z,w,h,d,yaw]);
 if(abs(w*h*d)<1e-10)return;
 // Keep structural pickets and their handrails in the same distance band.
 // Otherwise thin rods vanished at 56 m, leaving the rail apparently broken.
 const tall=max(abs(w),abs(h),abs(d));
 let level=forcedLOD||lod;
 if(level!==8&&!cycleRecord&&x<3800&&m==='metal'&&kind==='b'&&
    min(abs(w),abs(d))<=.16&&tall>=.418&&tall<5.6&&y-terrain(x,z)<4.65)level=8;
 let id=batchKey(x,z)+'/'+kind+'/'+level+(cycleRecord?'/park':''),o=batches.get(id);
 if(!o){o=new CampusBatch(kind,level,!!cycleRecord);batches.set(id,o)}
 if(cycleRecord)cycleRange(o,o.count*16,16,true);
 if(quat)tmpMat.makeRotationFromQuaternion(quat);else tmpMat.makeRotationY(yaw);
 o.append(tmpMat.elements,w,h,d,x,y,z,rgb(c),MM[m]??0);
 shapeStats.boxes++;
}
// Non-instanced geometry (balconies, window bays, bicycle spokes).
// Keep finish colours packed and allocate UVs only on batches with windows.
class CampusFaces{
 constructor(lod){this.count=0;this.indexCount=0;this.capacity=0;this.lod=lod}
 ensure(n,needsUV){
  if(this.count+n>this.capacity){
   const size=max(this.count+n,32+Math.trunc(this.capacity*1.55));
   this.p=resizeBatch(this.p,Float32Array,size*3);
   this.n=resizeBatch(this.n,Int16Array,size*3);
   this.c=resizeBatch(this.c,Uint8Array,size*4);
   this.idx=resizeBatch(this.idx,size<65535?Uint16Array:Uint32Array,size*3);
   if(this.uv)this.uv=resizeBatch(this.uv,this.uv.constructor,size*2);
   this.capacity=size
  }
  // Window UVs count whole bays and floors. WebGL reads unnormalised
  // bytes as the same floats, including the zeros of neighbouring faces.
  if(needsUV&&!this.uv)this.uv=new Uint8Array(this.capacity*2)
 }
 geometry(){
  const g=new T.BufferGeometry(),n=this.count;
  function attribute(a,size,count,norm=false){
   const end=size*count;
   return new T.BufferAttribute(a.length>end*1.08?resizeBatch(a,a.constructor,end):a.subarray(0,end),size,norm)
  }
  g.setAttribute('position',attribute(this.p,3,n));
  g.setAttribute('normal',attribute(this.n,3,n,true));
  g.setAttribute('finish',attribute(this.c,4,n,true));
  if(this.uv)g.setAttribute('uv',attribute(this.uv,2,n));
  g.setIndex(attribute(this.idx,1,this.indexCount));
  this.p=this.n=this.c=this.idx=this.uv=null;
  return g
 }
}
function polygonFace(points,c,m,uv=null,nrm=null,bb=null){
 if(points.length<3)return;
 const [a,b,d]=points;
 if(!bb){
  const k=batchKey(a[0],a[2])+'/'+forcedLOD;
  bb=triBatches.get(k);
  if(!bb){bb=new CampusFaces(forcedLOD);triBatches.set(k,bb)}
 }
 bb.ensure(points.length,!!uv);
 const normals=Array.isArray(nrm)?nrm:null;
 let normal=normals?normals[0]:nrm||V3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).cross(V3(d[0]-a[0],d[1]-a[1],d[2]-a[2])).normalize();
 let color=rgb(c),mat=typeof m==='number'?m:MM[m]??0;
 if(cycleRecord)cycleRange(bb,bb.count*3,3*points.length,false);
 const start=bb.count,ix=round(32767*normal.x),iy=round(32767*normal.y),iz=round(32767*normal.z);
 for(let i=0;i<points.length;i++){
  let p=points[i];
  if(!Number.isFinite(p[0]+p[1]+p[2]+normal.x+normal.y+normal.z))throw new Error('面坐标不合法 '+p);
  const j=bb.count++,l=j*3,k=j*4;
  bb.p[l]=p[0];bb.p[l+1]=p[1];bb.p[l+2]=p[2];
  if(normals){
   const n=normals[i];
   bb.n[l]=round(32767*n.x);bb.n[l+1]=round(32767*n.y);bb.n[l+2]=round(32767*n.z)
  }else{bb.n[l]=ix;bb.n[l+1]=iy;bb.n[l+2]=iz}
  bb.c[k]=color[0];bb.c[k+1]=color[1];bb.c[k+2]=color[2];bb.c[k+3]=mat;
  if(uv){
   const u=uv[i][0],v=uv[i][1];
   // Promote the entire batch before a fractional or out-of-range write.
   if(bb.uv instanceof Uint8Array&&((u&255)!==u||(v&255)!==v))bb.uv=new Float32Array(bb.uv);
   bb.uv[j*2]=u;bb.uv[j*2+1]=v
  }
  if(i>1){bb.idx[bb.indexCount++]=start;bb.idx[bb.indexCount++]=j-1;bb.idx[bb.indexCount++]=j}
 }shapeStats.faces++;
}
let treeList=[];
class Builder{
 constructor(x=0,z=0,a=0,y=0){this.x=x;this.z=z;this.y=y;this.a=a;this.c=cos(a);this.s=sin(a);this.data=world}
 pt(x,z){return [this.x+this.c*x+this.s*z,this.z-this.s*x+this.c*z]}
 wp([x,y,z]){return [this.x+this.c*x+this.s*z,this.y+y,this.z-this.s*x+this.c*z]}
 coords(p){return p.map(v=>this.pt(v[0],v[1]))}
 frame(x,z,a=0,y=0){const [u,v]=this.pt(x,z);return new Builder(u,v,this.a+a,this.y+y)}
 continuous(build){const was=forcedLOD;forcedLOD=8;try{return build()}finally{forcedLOD=was}}
 rand(){return rand()}
 g(x,z){return terrain(...this.pt(x,z))-this.y}
 floor(x,z){return floorAt(...this.pt(x,z))-this.y}
 free(x,z,r=.32){return passable(...this.pt(x,z),r)}
 box(x,y,z,w,h,d,c,a=0,m='stone'){
  let [u,v]=this.pt(x,z);let width=max(w,h,d),lod=width<.68?2:width<3.3&&min(w,h,d)<.15&&m!=='glass'?1:0;
  instance('b',u,y+this.y,v,w,h,d,c,this.a+a,m,lod)
 }
 cyl(x,y,z,r0,r1,h,c,s=12,m='stone'){
  let [u,v]=this.pt(x,z),rad=max(r0,r1);if(rad<.00001)return;
  const segments=rad<.14?7:rad<.36?10:rad<1.8?min(18,s):s;
  const key='c:'+round(segments)+':'+round(r0/rad*20)+':'+round(r1/rad*20);
  instance(key,u,y+this.y,v,rad,h,rad,c,this.a,m,rad<.1?2:rad<.35?1:0)
 }
 oval(x,y,z,rx,ry,rz,c,m='flat',sides=10){
  let [u,v]=this.pt(x,z),r=max(rx,ry,rz);
  instance(r<.13?'o6':sides>=18?'o18':r>1?'o12':'o9',u,y+this.y,v,rx,ry,rz,c,this.a,m,r<.35?2:r<1?1:0)
 }
 beam(a,b,w,d,c,m='metal',rod=0){
  let u=this.wp(a),v=this.wp(b),t=V3(v[0]-u[0],v[1]-u[1],v[2]-u[2]),len=t.length();
  if(len<1e-6)return;t.multiplyScalar(1/len);
  if(!rod&&abs(t.y)<.999999){const x=V3(t.z,0,-t.x).normalize(),z=x.clone().cross(t);tmpQ.setFromRotationMatrix(tmpMat.makeBasis(x,t,z))}
  else tmpQ.setFromUnitVectors(Yaxis,t);
  instance(!rod?'b':'c:'+(w<.08?6:min(12,rod))+':20:20',(v[0]+u[0])/2,(v[1]+u[1])/2,(v[2]+u[2])/2,w,len,d,c,0,m,len<.8||w<.036?2:len<3.1||w<.14?1:0,tmpQ);
 }
 rod(a,b,r,c,s=8,m='metal'){this.beam(a,b,r,r,c,m,s)}
 face(p,c,m='stone',batch=null){polygonFace(p.map(t=>this.wp(t)),c,m,null,null,batch)}
 // A curved blade or chipped stone can bend across its diagonal. The
 // triangles share positions, but their light-facing normals differ.
 facets(p,c,m='stone',batch=null){
  const v=p.map(t=>this.wp(t));
  for(let i=2;i<v.length;i++)polygonFace([v[0],v[i-1],v[i]],c,m,null,null,batch)
 }
 facade(a,b,h,bays,floors,color,variant=0){
  let p=[a,b,[b[0],b[1]+h,b[2]],[a[0],a[1]+h,a[2]]].map(t=>this.wp(t));
  polygonFace(p,color,20+variant,[[0,0],[bays,0],[bays,floors],[0,floors]]);shapeStats.facades++
 }
 sign(x,y,z,w,h,text,fg='#ffffff',bg=null,yaw=0,style='sans'){
  let [u,v]=this.pt(x,z);signs.push({x:u,y:y+this.y,z:v,w,h,text:String(text),fg,bg,a:yaw+this.a,style})
 }
 block(x,z,w,d,a=0,hurdle=0){this.barrier(rectAt(x,z,w,d,a),hurdle)}
 barrier(p,hurdle=0){
  // Both grids use the very same static footprint with different search
  // margins. Elevated railings below retain separate clearance records.
  const q=this.coords(p),item=markPoly(solids,q);
  if(!item)return;
  // Only explicitly measured low objects may be cleared. Never infer
  // height from a narrow footprint (trunks, bridge edges, walls).
  if(hurdle>0&&hurdle<=.75)item.hurdle=hurdle;
  reserved.add(item,q,7,item)
 }
 clear(x,z,w,d,a=0){markPoly(reserved,this.coords(rectAt(x,z,w,d,a)))}
 step(x,z,w,d,y,a=0){markPoly(walkable,this.coords(rectAt(x,z,w,d,a)),y+this.y)}
 deck(x,z,w,d,y,a=0){markPoly(walkable,this.coords(rectAt(x,z,w,d,a)),y+this.y).clearance=true}
 railing(x,z,w,d,y,a=0){
  const p=this.coords(rectAt(x,z,w,d,a));
  markPoly(solids,p,y+this.y).clearance=true;markPoly(reserved,p)
 }
 tree(x,z,h,type='decid',form){let [u,v]=this.pt(x,z);dropTree(u,v,h,type,form)}
 hedge(x,z,w,h,d,a=0){
  const local=this.frame(x,z,a,this.g(x,z)),clr=pick(['#526d32','#497044','#63813e','#617a32','#476c35']);
  const nx=min(24,max(1,round(w/.86))),nz=min(5,max(1,round(d/.88)));
  local.box(0,h*.394,0,w*.868,h*.653,d*.823,clr,0,'leaf');
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
   let px=(i+.5-nx*.5)*w/nx,pz=(j+.5-nz*.5)*d/nz;
   const shape=rand();
   local.oval(px,h*(.571+shape*.048),pz,w/nx*.655,h*(.372+shape*.092),d/nz*.621,clr,'leaf',8)
  }
 }
 lamp(x,z,h=4.3){buildLamp(this.frame(x,z,0,this.g(x,z)),h)}
 bench(x,z,yaw=0){buildBench(this.frame(x,z,yaw,this.g(x,z)))}
 water(p,y){ponds.push({p:this.coords(p),y:y+this.y})}
 pond(p,y){markPoly(waters,this.coords(p),y+this.y)}
 light(x,y,z,size=1,color='#ffdc94'){glows.push([...this.wp([x,y,z]),size,color])}
 ground(p,type='paving'){if(p.length>2)groundPaint.push({p:this.coords(p),type,w:0})}
 path(p,w,type='path'){if(p.length>=2)groundPaint.push({p:this.coords(p),type,w})}
 portal(x,z,label,roomId){let [u,v]=this.pt(x,z);interacts.push({x:u,z:v,id:roomId,label,kind:'door',r:roomId==='exit'?1.9:4.3})}
 landmark(x,z,name){let [u,v]=this.pt(x,z);features.push({x:u,z:v,name})}
 add(obj){
  if(this.x||this.y||this.z||this.a){let root=new T.Group();root.position.set(this.x,this.y,this.z);root.rotation.y=this.a;root.add(obj);scene.add(root);entityGroups.push(root)}
  else{scene.add(obj);entityGroups.push(obj)}
 }
 tick(fn){ticks.push(fn)}
}
const B=new Builder();
function dropTree(x,z,h,type,form){
 const tree={x,z,y:terrain(x,z),h,type};
 if(form)tree.form=form;
 treeList.push(tree);
 planting.add(tree,[[x,z]],7);
 if(h>4.7){const r=clamp(h*.014,.085,.27);markPoly(solids,rectAt(x,z,r*1.53,r*1.53))}
}
// A pair of opal lanterns and a single casting, in metres at the standard
// 4.30 m height. Share the indexed profiles across the whole campus. Each
// level keeps the globes seated in their cups and the arms on the column.
function lampTemplate(glass,level){
 const p=[],normal=[],idx=[],segments=[10,8,6,5][level];
 function lathe(x,profile){
  const part=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),segments);
  const first=p.length/3,pos=part.attributes.position.array;
  for(let i=0;i<pos.length;i+=3)p.push(pos[i]+x,pos[i+1],pos[i+2]);
  normal.push(...part.attributes.normal.array);
  for(const i of part.index.array)idx.push(first+i);
 }
 // The swept iron arms turn upwards at both sockets. A narrow second
 // brace shares their end points but leaves an open arch between them.
 function arm(s,brace){
  const steps=brace?4:[5,3,2,1][level],n=brace?4:level<2?6:4;
  const r=brace?.014:.034;
  for(let i=0;i<=steps;i++){
   const t=i/steps,bow=brace?-.135:.075,dy=brace?.62:.394;
   const x=.385*t,y=3.984-dy*(1-t)+bow*t*(1-t);
   const a=atan2(dy+bow*(1-2*t),.385),u=-sin(a),v=cos(a);
   const base=p.length/3;
   for(let j=0;j<n;j++){
    const angle=j*TAU/n,cs=cos(angle),sn=sin(angle);
    p.push(s*(x+r*u*cs),y+r*v*cs,r*sn);
    normal.push(s*u*cs,v*cs,sn);
    if(!i)continue;
    const k=base+j,l=base+(j+1)%n;
    if(s>0)idx.push(k-n,l-n,k,k,l-n,l);
    else idx.push(k-n,k,l-n,k,l,l-n);
   }
  }
 }
 if(!glass){
  const foot=level===0?[[.247,-.087],[.247,.068],[.221,.098],[.201,.224],[.213,.241],[.207,.269],
   [.151,.282],[.121,.365],[.104,.625],[.124,.666],[.122,.719],[.076,.772]]:
   level===1?[[.247,-.087],[.214,.24],[.136,.287],[.107,.681],[.076,.775]]:
   [[.247,-.087],[.16,.291],[.077,.756]];
  lathe(0,[...foot,[.055,3.496],...(level<2?[[.084,3.53],[.081,3.588]]:[]),
   [.055,3.746],[.008,3.843]]);
 }
 for(const s of [-1,1]){
  const x=s*.385;
  if(glass){
   lathe(x,level<2?[[.075,3.988],[.131,4.065],[.156,4.204],[.14,4.288],[.083,4.347]]:
     [[.078,3.988],[.156,4.197],[.098,4.347]]);
  }else{
   arm(s,false);
   if(!level)arm(s,true);
   lathe(x,level<2?[[.008,3.919],[.069,3.949],[.106,4.008],[.112,4.048],[.072,4.054]]:
     [[.01,3.926],[.123,4.049]]);
   lathe(x,level<2?[[.092,4.288],[.164,4.31],[.154,4.341],[.062,4.385],[.015,4.415]]:
     [[.092,4.282],[.161,4.315],[.008,4.401]]);
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
 g.setIndex(idx);
 return g;
}
function buildLamp(b,h){
 const scale=h/4.3;
 instance('lamp-frame',b.x,b.y,b.z,scale,scale,scale,'#354b4c',b.a,'metal',1);
 instance('lamp-glass',b.x,b.y,b.z,scale,scale,scale,'#ffeab7',b.a,'lit',1);
 if(typeof groundShade==='function'&&abs(b.g(0,0))<.21)
  groundShade(b.x,b.z,.9*scale,.9*scale,0,1);
 // The ground atlas and local lighting use a single source per post.
 // Only the two visible halos need the half-span of the physical fixture.
 glows.push([b.x,b.y+4.19*scale,b.z,1.7*scale,'#ffe2aa',.385*scale*b.c,-.385*scale*b.s]);
}
function buildBench(b){
 const c='#344143',oak=['#995630','#aa683e','#a05b32','#b67143','#9f5c36'];
 for(let i=0;i<5;i++)b.box(0,.45,-.212+i*.105,1.86,.063,.094,oak[i],0,'wood');
 for(let i=0;i<3;i++)b.box(0,.61+i*.133,-.252-i*.015,1.86,.112,.05,oak[i+1],0,'wood');
 // The seat stays level. Set each foot into its own patch of sloping
 // ground, except for seats placed explicitly on raised decks.
 const graded=abs(b.g(0,0))<.01;
 const contact=typeof groundShade==='function'&&abs(b.g(0,0))<.12;
 if(contact)groundShade(b.x,b.z,1.48,.64,b.a,.54);
 for(let s of [-.728,.728]){
  b.box(s,.373,0,.069,.114,.514,c,0,'metal');
  for(let a of [-.193,.193]){
   const y=graded?clamp(b.g(s,a),-.23,.214):0;
   b.box(s,(y+.313)/2,a,.066,.382-y,.068,c,0,'metal');
   b.box(s,y+.017,a,.119,.051,.129,'#505b57',0,'metal');
   if(contact)groundShade(...b.pt(s,a),.249,.225,b.a,.95);
  }
  b.beam([s,.33,-.258],[s,.938,-.331],.072,.062,c);
  const u=s*1.109;
  b.beam([u,.438,.176],[u,.66,.137],.043,.046,c);
  b.beam([u,.633,-.267],[u,.659,.199],.065,.041,c);
  b.beam([u,.658,-.229],[u,.682,.182],.075,.031,oak[1],'wood');
  for(let j=0;j<3;j++)b.box(s,.611+j*.133,-.224-j*.015,.024,.023,.01,'#b79058',0,'metal')
 }
 b.block(0,0,1.8,.39);benchSpots.push({x:b.x,z:b.z,a:b.a,y:b.y})
}
const benchSpots=[];


