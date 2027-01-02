// Campus coordinates are metres in a tangent plane centred on the main building.
// East is +X; south is +Z. All vertices are constructed in real 3-D, in local frames.
// Shared by the water jets, the ambient spray and the local score.
const fountainShow={x:97.4,z:218.6,phrase:8};
const qingyunPool={x:-296.94,z:-90.27,waterY:.475,radius:2.79};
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
// Level a stair foot or a parking pad, then blend the surrounding grid
// back into the slope before building terrain, paving and colliders.
function levelStrip(x,z,yaw,halfWidth,halfDepth=0){
 const {step,nx,x0,z0}=dem,c=cos(yaw),s=sin(yaw),h=round(terrain(x,z)*100);
 const radius=hypot(halfWidth,halfDepth)+step*1.4;
 for(let j=max(0,Math.ceil((z-radius-z0)/step));j<dem.nz&&z0+j*step<z+radius;j++){
  for(let i=max(0,Math.ceil((x-radius-x0)/step));i<nx&&x0+i*step<x+radius;i++){
   const dx=x0+i*step-x,dz=z0+j*step-z,id=j*nx+i;
   const distance=hypot(max(0,abs(dx*c-dz*s)-halfWidth),max(0,abs(dx*s+dz*c)-halfDepth));
   heights[id]=round(mix(heights[id],h,smooth((1.4-distance/step)/.65)));
  }
 }
}
// Split a convex decal at the same X, Z and diagonal seams as terrain().
// Interpolate its texture coordinates at each cut, then sample the new
// vertices. Raised decks and sloped ramps keep their designed elevations.
function drapeFace(points,color,material,uv,emit=polygonFace){
 const {x0,z0,step}=dem;
 const lift=([x,y,z])=>y-terrain(x,z),offset=lift(points[0]);
 if(points.some(p=>abs(lift(p)-offset)>.001))return emit(points,color,material,uv);
 const axes=[p=>p[0]-x0,p=>p[2]-z0,p=>p[0]+p[2]-x0-z0];
 function cut(poly,axis){
  for(;axis<3;axis++){
   const coord=axes[axis],values=poly.map(coord);
   const seam=(floor((min(...values)+.00001)/step)+1)*step;
   if(max(...values)<=seam+.00001)continue;
   const left=[],right=[];
   for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[j],b=poly[i],s=values[j]-seam,t=values[i]-seam;
    if(s*t<0&&abs(s)>.00001&&abs(t)>.00001){
     const p=a.map((v,k)=>mix(v,b[k],s/(s-t)));
     left.push(p);right.push(p);
    }
    if(t<=.00001)left.push(b);
    if(t>=-.00001)right.push(b);
   }
   cut(left,axis+1);cut(right,axis);
   return;
  }
  emit(poly.map(([x,,z])=>[x,terrain(x,z)+offset,z]),color,material,
              uv?poly.map(p=>[p[3],p[4]]):null);
 }
 cut(uv?points.map((p,i)=>p.concat(uv[i])):points,0);
}
// Preserve the very last row and column where the four-metre mesh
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
 return mix(here,far,t)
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
 if(index===solids||index===waters)routeCells.cover(item,routeBarrier);
 else if(index===walkable)routeCells.cover(item,routeDeck);
 index.add(item,p,index===reserved?7:1.4,item);return item
}
function contains2(it,x,z,r=0){
 return x>=it.l-r&&x<=it.r+r&&z>=it.t-r&&z<=it.b+r&&inPoly(x,z,it.p,r)
}
function overlaps(index,x,z,r=0){for(let it of index.at(x,z))if(contains2(it,x,z,r))return true;return false}
function nearTube(x,z){return x< -580&&x> -815&&z< -17&&z> -670}
// A single XZ can belong to a footbridge or to the street below it.
// With no previous elevation (a teleport), always choose the upper walkable surface.
function floorAt(x,z,fromY=Infinity){
 if(nearTube(x,z)&&typeof boyuanTube!=='undefined'){
  const lower=boyuanTube.probe(x,z,fromY);
  if(lower!==null)return lower;
 }
 const g=terrain(x,z);
 // Sole, tyre and shadow probes often sample the same empty pavement.
 // Only the campus floor owns this index. Custom road surfaces keep
 // their own height rules. The mask covers every deck and its margins.
 if(!(routeCells.at(x,z)&routeDeck))return g;
 let h=g;
 for(const it of walkable.at(x,z)){
  if(it.h<=h||it.clearance&&it.h-fromY>2&&it.h-g>2.5)continue;
  if(contains2(it,x,z,.017))h=it.surface?max(h,it.surface(x,z)):it.h;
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
 if(nearTube(x,z)&&typeof boyuanTube!=='undefined'){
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
// Route probes are only a few centimetres apart. A two-metre grid
// rules out expensive polygon tests on open ground. Keep a separate
// bit for stairs and decks so a clear path never implies a flat floor.
const routeBarrier=1,routeDeck=2,routeRadius=.35,routeEdge=.08;
const routeCells=(()=>{
 const {west,east,north,south}=groundBounds;
 const stride=floor((east-west)/32)+1,rows=floor((south-north)/2)+1;
 const cells=new Uint32Array(stride*rows); // 16 cells per word
 function cover(it,flag){
  // Include the full probe radius and a centimetre for rounding.
  // Removed temporary props only leave an extra checked cell.
  const pad=(flag===routeBarrier?routeRadius:routeEdge)+.01;
  const l=max(0,floor((it.l-pad-west)*.5)),r=min(stride*16-1,floor((it.r+pad-west)*.5));
  const t=max(0,floor((it.t-pad-north)*.5)),b=min(rows-1,floor((it.b+pad-north)*.5));
  for(let j=t;j<=b;j++)for(let i=l;i<=r;i++)cells[j*stride+(i>>4)]|=flag<<((i&15)*2)
 }
 function at(x,z){
  // The tunnel, interiors and irregular south boundary have their own
  // height and clearance rules. Always run the exact checks there.
  if(!(x>=west&&x<=east&&z>=north&&z<=south)||nearTube(x,z))return routeBarrier|routeDeck;
  const i=floor((x-west)*.5),j=floor((z-north)*.5);
  return cells[j*stride+(i>>4)]>>>((i&15)*2)&3
 }
 return {cover,at}
})();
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
 const gallery=B.haishanPass;
 if(gallery&&z<gallery.south&&z>gallery.north&&x>=gallery.left&&x<=gallery.right)
  return gallery.top-.5;
 const arts=B.culturePass;
 if(arts&&z<arts.b&&z>arts.t&&x>=arts.l&&x<=arts.r)
  return x<182?arts.height-1.198:arts.height;
 const hall=typeof mainHallCeiling==='function'?mainHallCeiling(x,z):Infinity;
 return min(hall,B.pavilionCeiling?.(x,z)??Infinity);
}
function canTakeOff(p){
 return !Number.isFinite(outdoorCeiling(p.x,p.z))&&flightFloor(p.x,p.z)<p.y+2&&
  !(typeof boyuanTube!=='undefined'&&boyuanTube.inside(p.x,p.z,p.y))
}
// Shared by the game and street preview. Indoor corridors use shorter strides.
function walkingSpeed(inside,fast,pace=5.6,stroll=false){
 if(stroll&&!fast)return 1.45;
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
const MM={stone:0,brick:1,wood:2,metal:3,roof:4,glass:5,lit:6,flat:7,leaf:8,track:9,lawn:10,white:11,bark:12,petal:13,shingle:14,plane:15,cedar:16,atrium:17,tile:18,soldier:19,evergreen:30,summerBloom:31,walkBrick:32,walkStone:33,granite:34,hydrangea:35,bronze:36,gardenWalk:37,tunnel:38,ashlar:39,smokedGlass:40,trimLight:41,curtainedGlass:44,squareTile:45,foyerGlass:46,airLeft:47,airRight:48,ventRoof:49,ventPair:50,ventTandem:51,wrap:52,terrace:53,overprint:54,carvedStone:55,fleece:56,plush:57,snowBank:58,lily:59,lotus:60,mulch:61};
const palette=new Map();
function rgb(c){
 const current=palette.get(c);if(current)return current;
 let n=typeof c==='number'?c:typeof c==='string'&&c.length===7&&c[0]==='#'?parseInt(c.slice(1),16):new T.Color(c||'#ccc').getHex();
 let v=[n>>16&255,n>>8&255,n&255];palette.set(c,v);return v
}
// For a run of details in one district, go directly to the last
// matching batch. Keep string keys and insertion order in the map.
// Special fixtures, indoor rooms and mutable bikes use the original path.
class BuilderMap extends Map{
 constructor(){super();this.recent=[]}
 set(key,batch){
  if(this.has(key))this.recent.length=0;
  return super.set(key,batch)
 }
 delete(key){this.recent.length=0;return super.delete(key)}
 clear(){this.recent.length=0;super.clear()}
}
const batches=new BuilderMap(),triBatches=new BuilderMap(),savedMeshes=[],shapeStats={boxes:0,fine:0,facades:0,faces:0};
const tmpMat=mat4(),tmpQ=new T.Quaternion(),Yaxis=V3(0,1,0);
let forcedLOD=0;
function batchCoord(t){return floor((t+48)/96)}
function batchKey(x,z){return x>4000?'r'+round(x/100):batchCoord(x)+'x'+batchCoord(z)}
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
  // Small clusters still start at eight. Leave a quarter of headroom
  // when the many district buffers coexist before the upload.
  const capacity=8+Math.trunc(this.capacity*1.25);
  // Full affine matrices have three implicit zeros, so only the
  // compact layout can safely reuse a previously written buffer.
  const allocate=this.stride===12?growBatch:resizeBatch;
  this.transforms=allocate(this.transforms,Float32Array,capacity*this.stride);
  this.finishes=growBatch(this.finishes,Uint8Array,capacity*4);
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
  if(source.byteLength>=4096&&source.buffer.transferToFixedLength)
   return new Type(source.buffer.transferToFixedLength(length*Type.BYTES_PER_ELEMENT));
  if(source.length>length)return source.slice(0,length)
 }
 const array=new Type(length);if(source)array.set(source);return array
}
// The same capacities recur across district batches. Keep one spare per
// type and size only while building the campus. Spare arrays may contain
// old vertices. Only use them for fields written in full before upload.
const batchSpares=new Map([Float32Array,Uint8Array,Int16Array,Uint16Array].map(Type=>[Type,new Map()]));
function growBatch(source,Type,length){
 const slots=batchSpares.get(Type);
 if(!slots||length*Type.BYTES_PER_ELEMENT>131072)return resizeBatch(source,Type,length);
 let array=slots.get(length);
 if(array)slots.delete(length);else array=new Type(length);
 if(source){
  array.set(source);
  if(slots.size<24)slots.set(source.length,source)
 }
 return array
}
function instance(kind,x,y,z,w,h,d,c,yaw,m,lod=0,quat=null,fixture=null){
 if(!Number.isFinite(x+y+z+w+h+d)||!Number.isFinite(yaw)||
    (quat&&!Number.isFinite(quat.x+quat.y+quat.z+quat.w)))throw new Error('模型坐标或朝向不合法 '+kind+' '+[x,y,z,w,h,d,yaw]);
 if(abs(w*h*d)<1e-10)return;
 // Keep structural pickets and their handrails in the same distance band.
 // Otherwise thin rods vanished at 56 m, leaving the rail apparently broken.
 const tall=max(abs(w),abs(h),abs(d));
 let level=forcedLOD||lod;
 if(level!==8&&!cycleRecord&&x<3800&&m==='metal'&&kind==='b'&&!fixture&&
    min(abs(w),abs(d))<=.16&&tall>=.418&&tall<5.6&&y-terrain(x,z)<4.65)level=8;
 const last=x<=4000&&!cycleRecord&&!fixture?(batches.recent[level]??=new Map()):null;
 const i=last&&batchCoord(x),j=last&&batchCoord(z);
 let o=last?.get(kind);
 if(!o||o.ix!==i||o.iz!==j){
  const id=(cycleRecord?.batch||fixture?.key||batchKey(x,z))+'/'+kind+'/'+level+(cycleRecord?'/park':'');
  o=batches.get(id);
  if(!o){o=new CampusBatch(kind,level,!!cycleRecord);batches.set(id,o)}
  if(last){o.ix=i;o.iz=j;last.set(kind,o)}
 }
 if(fixture)(o.fixtureCentres??=new Map()).set(o.count,fixture);
 if(cycleRecord)cycleRange(o,o.count*16,16,true);
 if(quat)tmpMat.makeRotationFromQuaternion(quat);else tmpMat.makeRotationY(yaw);
 o.append(tmpMat.elements,w,h,d,x,y,z,rgb(c),MM[m]??0);
 shapeStats.boxes++;
}
// Non-instanced geometry (balconies, window bays, bicycle spokes).
// Keep finish colours packed and allocate UVs only on batches with windows.
class CampusFaces{
 constructor(lod){this.count=0;this.indexCount=0;this.capacity=0;this.lod=lod}
 ensure(n,needsUV,triangles=n-2){
  if(this.count+n>this.capacity){
   const size=max(this.count+n,32+Math.trunc(this.capacity*1.22));
   this.p=growBatch(this.p,Float32Array,size*3);
   this.n=growBatch(this.n,Int16Array,size*3);
   this.c=growBatch(this.c,Uint8Array,size*4);
   if(this.uv)this.uv=resizeBatch(this.uv,this.uv.constructor,size*2);
   this.capacity=size
  }
  // A quad needs six indices. Long polygon fans can approach three
  // indices per vertex. Grow those separately, preserving the index type.
  const end=this.indexCount+3*triangles;
  if(!this.idx||end>this.idx.length||this.capacity>=65535&&this.idx instanceof Uint16Array){
   const size=max((this.capacity*3+1)>>1,end,this.idx?Math.trunc(this.idx.length*1.35):0);
   this.idx=growBatch(this.idx,this.capacity<65535?Uint16Array:Uint32Array,size);
  }
  // Window UVs count whole bays and floors. WebGL reads unnormalised
  // bytes as the same floats, including the zeros of neighbouring faces.
  if(needsUV&&!this.uv)this.uv=new Uint8Array(this.capacity*2)
 }
 // Reuse a curved mesh in the local frame. Store each shared vertex once
 // and keep the result in the same spatial draw as neighbouring faces.
 appendSurface(frame,g){
  const {position,normal,finish}=g.attributes,base=this.count;
  const p=position.array,n=normal.array,indices=g.index.array;
  const {x,y,z,c,s}=frame;
  this.ensure(position.count,false,indices.length/3);
  for(let i=0,j=base*3;i<p.length;i+=3,j+=3){
   this.p[j]=x+c*p[i]+s*p[i+2];this.p[j+1]=y+p[i+1];this.p[j+2]=z-s*p[i]+c*p[i+2];
   this.n[j]=round(32767*(c*n[i]+s*n[i+2]));this.n[j+1]=round(32767*n[i+1]);
   this.n[j+2]=round(32767*(c*n[i+2]-s*n[i]));
  }
  this.c.set(finish.array,base*4);
  for(let i=0;i<indices.length;i++)this.idx[this.indexCount++]=base+indices[i];
  this.count+=position.count;
  shapeStats.faces+=indices.length/3;
 }
 geometry(){
  const g=new T.BufferGeometry(),n=this.count;
  function attribute(a,size,count,norm=false){
   const end=size*count;
   return new T.BufferAttribute(a.length>end*1.04?resizeBatch(a,a.constructor,end):a.subarray(0,end),size,norm)
  }
  g.setAttribute('position',attribute(this.p,3,n));
  g.setAttribute('normal',attribute(this.n,3,n,true));
  g.setAttribute('finish',attribute(this.c,4,n,true));
  if(this.uv)g.setAttribute('uv',attribute(this.uv,2,n));
  if(this.walls)g.userData.walls=new Float64Array(this.walls);
  g.setIndex(attribute(this.idx,1,this.indexCount));
  this.p=this.n=this.c=this.idx=this.uv=null;
  return g
 }
}
function faceBatch(x,z){
 const cache=!cycleRecord&&x<=4000&&triBatches.recent;
 const i=cache&&batchCoord(x),j=cache&&batchCoord(z);
 let bb=cache&&cache[forcedLOD];
 if(bb&&bb.ix===i&&bb.iz===j)return bb;
 const k=(cycleRecord?.batch||batchKey(x,z))+'/'+forcedLOD;
 bb=triBatches.get(k);
 if(!bb){bb=new CampusFaces(forcedLOD);triBatches.set(k,bb)}
 if(cache){bb.ix=i;bb.iz=j;cache[forcedLOD]=bb}
 return bb
}
// Unspecified normals are packed immediately. Keep the two edge
// vectors private to this synchronous cross product.
const faceU=new T.Vector3(),faceV=new T.Vector3();
function polygonFace(points,c,m,uv=null,nrm=null,bb=null){
 if(points.length<3)return;
 const [a,b,d]=points;
 if(!bb)bb=faceBatch(a[0],a[2]);
 bb.ensure(points.length,!!uv);
 const normals=Array.isArray(nrm)?nrm:null;
 const normal=normals?normals[0]:nrm||faceU.set(b[0]-a[0],b[1]-a[1],b[2]-a[2])
   .cross(faceV.set(d[0]-a[0],d[1]-a[1],d[2]-a[2])).normalize();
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
 }
 // The panes on a continuous facade are shaded on the solid wall.
 // Keep only rectangular, upright, opaque quads, never the bounding
 // rectangle of separate bays or a facade with a real opening.
 if(points.length===4&&bb.lod===0&&!cycleRecord&&a[0]<3800&&
    (mat>=20&&mat<=23||mat===MM.brick||mat===MM.stone||mat===MM.glass||mat===MM.ashlar)){
  const e=points[3];
  if(a[1]===b[1]&&d[1]===e[1]&&e[0]===a[0]&&e[2]===a[2]&&b[0]===d[0]&&b[2]===d[2]){
   // Take the actual uploaded corners. Inset by the same 2.6% as
   // the box faces. Zero thickness distinguishes a two-sided sheet.
   const i=start*3,p=bb.p,x=p[i],y=p[i+1],z=p[i+2];
   const u=p[i+3]-x,v=p[i+5]-z,h=p[i+7]-y;
   if(abs(h)>2.7&&u*u+v*v>4.6*4.6)
    (bb.walls??=[]).push(x+u*.5,y+h*.5,z+v*.5,u*.487,v*.487,abs(h)*.487,0,0)
  }
 }
 shapeStats.faces++;
}
// At a sloping verge the first row of glass must end on a sill, not
// in the soil. Keep whole upper storeys and the original occupied-room
// seeds. End groups of lower bays on a stepped masonry water table.
// All coordinates remain in the original wall's batch, with byte UVs.
function bankWindows(p,h,bays,rows,colour,style,first){
 const [[x,y,z],[u,v,w]]=p;
 if(forcedLOD===4||x>3800||y!==v||bays<1||rows<1||!Number.isInteger(bays)||!Number.isInteger(rows))return false;
 const a=(u-x)/bays,b=(w-z)/bays,pitch=h/rows,length=hypot(a,b);
 if(length<.1||pitch<.36)return false;
 const nx=-b/length,nz=a/length;
 // Match the bottom of the outside frame in the facade shader.
 const sill=style===2?.132:style===3?.178:style===1?.191:.199;
 const rim=style===2?.499:style===3?.286:style===1?.355:.327;
 const start=y+sill*pitch-.159;
 let lifts=null,highest=0;
 for(let i=0;i<bays;i++){
  const cx=x+(i+.5)*a,cz=z+(i+.5)*b;
  let grade=-Infinity;
  // Include the edge of the stone reveal as well as its face. The
  // floor and the planting follow the same triangulated height field.
  for(let j=-2;j<=2;j++){
   const xx=cx+a*rim*j*.5,zz=cz+b*rim*j*.5;
   grade=max(grade,terrain(xx,zz),terrain(xx+.13*nx,zz+.13*nz))
  }
  if(grade<=start)continue;
  const top=(grade+.159-y)/pitch,skip=floor(top);
  let cut=Math.ceil((top-skip-sill)*8/(1-sill));
  if(cut>4)cut=8;
  const rise=min(rows*8,8*skip+max(0,cut));
  if(!lifts)lifts=new Uint16Array(bays);
  lifts[i]=rise;highest=max(highest,rise)
 }
 if(!lifts)return false;
 const batch=faceBatch(x,z);
 const at=(i,t)=>[i===bays?u:x+i*a,y+pitch*t,i===bays?w:z+i*b];
 function panel(i,j,lo,hi,paint=colour,m=20+style,left=first+i,base=floor(lo),right=first+j,top=hi){
  const uv=[[left,base],[right,base],[right,top],[left,top]];
  polygonFace([at(i,lo),at(j,lo),at(j,hi),at(i,hi)],paint,m,uv,null,batch);
 }
 const split=Math.ceil(highest/8);
 if(split<rows)panel(0,bays,split,rows);
 for(let i=0;i<bays;){
  const lo=lifts[i]/8,upper=Math.ceil(lo);
  let j=i+1;
  while(j<bays&&lifts[j]===lifts[i])j++;
  if(lo>0){
   const wide=clamp(round((j-i)*length/.964),1,255),courses=clamp(round(lo*pitch/.341),1,255);
   panel(i,j,0,lo,style===3?'#927d70':'#9b9388',MM.ashlar,0,0,wide,courses)
  }
  if(lo<upper)panel(i,j,lo,upper);
  if(upper<split)panel(i,j,upper,split);
  i=j
 }
 return true
}
let treeList=[];
// Lamp heads, in the local upright frame. Y, reach, half width,
// half length, profile height, enamel, squared lip, halo radius, light.
// The glow, pavement lighting and the housing share the same placement.
const streetHeads={
 city:[[8.827,2.268,.248,.658,.114,'#637784',false,1.701,'#ffdc94']],
 south:[[8.079,1.927,.195,.556,.136,'#838e92',false,2.37,'#ffdf9c']],
 mall:[[8.316,2.494,.241,.612,.147,'#596767',false,1.384,'#ffe1ae']],
 west:[[8.563,2.63,.27,.686,.117,'#256392',false,2.61,'#ffda95']],
 arch:[[8.051,2.22,.217,.496,.112,'#235f93',false,2.23,'#ffdda4']],
 north:[-1,1].map(k=>[8.037,k*2.21,.206,.523,.12,'#bec6c6',false,1.51,'#ffdda4']),
 twin:[[6.978,-1.716,.151,.375,.075,'#1c5486',true,1.44,'#ffefc0'],
       [6.648,1.249,.151,.375,.075,'#1c5486',true,1.44,'#ffefc0']],
 bridge:[[7.74,-1.941,.147,.399,.087,'#1c5486',true,1.46,'#fff1c8'],
         [5.77,1.069,.147,.358,.086,'#1c5486',true,1.46,'#fff1c8']]
};
streetHeads.northBlue=streetHeads.north;
// Each row keeps its cultivar. New shoots and shaded growth use related
// tones, with seasonal colour still supplied by the common leaf material.
const hedgeTones=[
 ['#526d32','#456035','#637f40'],['#497044','#3c613c','#5b804c'],
 ['#63813e','#536e39','#738f4a'],['#617a32','#526839','#718843'],
 ['#476c35','#3d5b32','#567b43']
];
class Builder{
 constructor(x=0,z=0,a=0,y=0){this.x=x;this.z=z;this.y=y;this.a=a;this.c=cos(a);this.s=sin(a);this.data=world}
 pt(x,z){return [this.x+this.c*x+this.s*z,this.z-this.s*x+this.c*z]}
 wp([x,y,z]){return [this.x+this.c*x+this.s*z,this.y+y,this.z-this.s*x+this.c*z]}
 coords(p){return p.map(v=>this.pt(v[0],v[1]))}
 frame(x,z,a=0,y=0){const [u,v]=this.pt(x,z);return new Builder(u,v,this.a+a,this.y+y)}
 continuous(build){const was=forcedLOD;forcedLOD=8;try{return build()}finally{forcedLOD=was}}
 rand(){return rand()}
 // Walkers and cyclists query the campus root in world coordinates.
 // Only local building frames need a transformed point and height offset.
 g(x,z){return this===B?terrain(x,z):terrain(...this.pt(x,z))-this.y}
 floor(x,z){return this===B?floorAt(x,z):floorAt(...this.pt(x,z))-this.y}
 free(x,z,r=.32){return this===B?passable(x,z,r):passable(...this.pt(x,z),r)}
 box(x,y,z,w,h,d,c,a=0,m='stone'){
  let [u,v]=this.pt(x,z);let width=max(w,h,d),lod=width<.68?2:width<3.3&&min(w,h,d)<.15&&m!=='glass'?1:0;
  instance('b',u,y+this.y,v,w,h,d,c,this.a+a,m,lod)
 }
 // A split housing and its guard share a common centre and radius.
 // The guard is a separate near detail, always in front of the casing.
 airUnit(x,y,z,w,h,d,c,side=-1){
  this.box(x,y,z,w,h,d,c,0,side<0?'airLeft':'airRight');
  this.guardFan(x+.109*w*side,y,z+d*.5,min(.402*h,.246*w),false);
 }
 // Pair of angle brackets for units without a projecting sill. Front
 // and back are local Z positions, not offsets from the wall centre.
 wallShoes(x,y,w,back,front){
  const z=(back+front)*.5;
  for(const side of [-1,1]){
   const u=x+side*.349*w;
   this.box(u,y-.024,z,.058,.055,front-back,'#818b8c',0,'metal');
   this.beam([u,y-.245,back],[u,y-.039,front-.073],.034,.036,'#6d787c')
  }
 }
 extractor(x,y,z,w,h,d,c,layout='ventRoof'){
  this.box(x,y,z,w,h,d,c,0,layout);
  const top=y+h*.5;
  if(layout==='ventRoof')this.guardFan(x,top,z,.392*min(w,d),true);
  else for(const s of [-1,1]){
   if(layout==='ventPair')this.guardFan(x+s*w*.226,top,z,w*.157,true);
   else this.guardFan(x,top,z+s*d*.218,d*.156,true);
  }
 }
 guardFan(x,y,z,r,roof){
  const [u,v]=this.pt(x,z);
  if(roof)tmpQ.setFromUnitVectors(V3(0,0,1),Yaxis);
  instance('air-guard',u,this.y+y,v,r,r,r,'#bdc7c5',this.a,'metal',2,roof?tmpQ:null);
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
 drape(p,c,m='stone',uv=null){drapeFace(p.map(t=>this.wp(t)),c,m,uv)}
 // A curved blade or chipped stone can bend across its diagonal. The
 // triangles share positions, but their light-facing normals differ.
 facets(p,c,m='stone',batch=null){
  const v=p.map(t=>this.wp(t));
  for(let i=2;i<v.length;i++)polygonFace([v[0],v[i-1],v[i]],c,m,null,null,batch)
 }
 facade(a,b,h,bays,floors,color,variant=0,first=0){
  const p=[a,b,[b[0],b[1]+h,b[2]],[a[0],a[1]+h,a[2]]].map(t=>this.wp(t));
  if(!bankWindows(p,h,bays,floors,color,variant,first))
   polygonFace(p,color,20+variant,[[first,0],[first+bays,0],[first+bays,floors],[first,floors]]);
  shapeStats.facades++
 }
 sign(x,y,z,w,h,text,fg='#ffffff',bg=null,yaw=0,style='sans'){
  let [u,v]=this.pt(x,z);signs.push({x:u,y:y+this.y,z:v,w,h,text:String(text),fg,bg,a:yaw+this.a,style})
 }
 // Pin the inner edge of the address plate to the projecting right jamb.
 // The facade behind it can be recessed, glazed or interrupted by a pier.
 doorPlate(inner,y,front,w,h,text,fg,bg){
  const x=inner+.04+w/2;
  this.box(x,y,front+.022,w+.048,h+.048,.062,'#bfc4bf',0,'metal');
  this.sign(x,y,front+.064,w,h,text,fg,bg);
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
 hedgeCrown(x,y,z,rx,ry,rz,color,lod){
  if(typeof courtClump==='function')courtClump(this,x,y,z,rx,ry,rz,color,'leaf','shrub',lod);
  else this.oval(x,y,z,rx,ry,rz,color,'leaf',8)
 }
 // Raised planters and individually measured edges have a fixed height
 // and tint. Stay in their frame, independent of terrain and world RNG.
 leafBed(x,y,z,w,h,d,color,yaw=0){
  const f=this.frame(x,z,yaw,y),r=randomSeed(Math.imul(round(f.x*100),3571)^round(f.z*100));
  const nx=max(1,round(w/1.433)),nz=max(1,round(d/1.433)),dx=w/nx,dz=d/nz;
  const lod=max(w,h,d)<.68?2:0,edgeX=w*.5+.09,edgeZ=d*.5+.09;
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
   const u=(i+.5-nx*.5+.048*(r()-.5))*dx,v=(j+.5-nz*.5+.048*(r()-.5))*dz;
   const rx=min(edgeX,dx*((nx>1?.687:.538)+.049*r())),rz=min(edgeZ,dz*((nz>1?.687:.538)+.049*r()));
   f.hedgeCrown(clamp(u,rx-edgeX,edgeX-rx),0,clamp(v,rz-edgeZ,edgeZ-rz),rx,h*(.553+.092*r()),rz,color,lod)
  }
 }
 hedge(x,z,w,h,d,a=0,draw=rand){
  const f=this.frame(x,z,a,this.g(x,z)),colors=pick(hedgeTones,draw);
  // Keep one world draw per original planting cell. Split long runs along
  // Z with a local seed so no later path, tree or building gets reshuffled.
  const r=randomSeed(Math.imul(round(f.x*100),17431)^round(f.z*100));
  const nx=min(24,max(1,round(w/.86))),rows=min(5,max(1,round(d/.88)));
  const nz=max(rows,min(32,round(d/1.36))),dx=w/nx,dz=d/nz;
  const along=w>=d,n=along?nx:nz,depth=along?nz:nx,lean=r()<.5?-1:1;
  // Limit the overhang of the last shoots on each side of the walkway.
  const edgeX=w*.5+.15,edgeZ=d*.5+.15;
  function crown(t,out,length,width,height,tone,lod){
   const sx=min(edgeX,dx*(along?length:width)),sz=min(edgeZ,dz*(along?width:length));
   const u=clamp(dx*(along?t:out),sx-edgeX,edgeX-sx);
   const v=clamp(dz*(along?out:t),sz-edgeZ,edgeZ-sz);
   // Bury each root at its own grade, including on the long hillside beds.
   const ry=height*(lod?.666:.708),y=f.g(u,v)+height*1.015-ry;
   f.hedgeCrown(u,y,v,sx,ry,sz,tone,lod)
  }
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
   const k=along?i:j,edge=along?j:i,shape=j<rows?draw():r();
   const t=k+.5-n*.5,out=edge+.5-depth*.5;
   // A broad crown spans two adjacent stems, retaining a continuous
   // silhouette when the smaller outer branches drop out in the distance.
   if(k%2===0){
    const pair=k+1<n,length=(pair?1.188:n===1?.541:.723)+.107*r();
    const width=(depth===1?.551:.702)+.079*r();
    crown(t+(pair?.5:0)+.097*(r()-.5),out+.122*(r()-.5),length,width,
     h*(.786+.216*shape),colors[shape<.213?1:shape>.723?2:0],0)
   }
   if(n===1||edge>0&&edge<depth-1||k%2===0&&depth>1&&r()>.432)continue;
   const side=depth===1?(k%2?lean:-lean):edge===0?-1:1;
   crown(t+.552*(r()-.5),out+side*(.173+r()*.164),.408+.194*r(),.253+.106*r(),
    h*(.585+.486*r()),colors[shape<.416?1:shape>.799?2:0],1)
  }
 }
 streetLight(style,yaw=0,scale=1){
  const base=this.frame(0,0,yaw);
  instance('lamp-road-'+style,this.x,this.y,this.z,1,scale,1,'#ffffff',base.a,'metal',1);
  for(const [y,z,,d,h,,,strength,color] of streetHeads[style])
   base.light(0,(y-.906*h)*scale,z+Math.sign(z)*d*.134,strength,color)
 }
 lamp(x,z,h=4.3){buildLamp(this.frame(x,z,0,this.g(x,z)),h)}
 bench(x,z,yaw=0){buildBench(this.frame(x,z,yaw,this.g(x,z)))}
 water(p,y,{circulating=false}={}){ponds.push({p:this.coords(p),y:y+this.y,circulating})}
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
// A short quilted guard on staked saplings. Sink the hems into the
// bark and roll them back over the outside, leaving the actual buttress
// roots exposed. Profile height doubles as the unscaled binding UV.
function treeGuardShape(level){
 const rows=[
  [[.318,.51],[.318,1.21],[.323,1.252],[.339,1.267],[.372,1.219],
   [.413,1.186],[.432,1.192],[.468,1.151],[.67,1.044],[.91,1.013],
   [1.19,.963],[1.226,.971],[1.239,.957],[1.248,1.067],[1.257,1.088],
   [1.34,1.088],[1.351,1.067],[1.36,.961],[1.383,.976],[1.396,.932],[1.396,.41]],
  [[.318,.51],[.318,1.26],[.491,1.14],[1.237,.965],[1.253,1.082],
   [1.341,1.082],[1.361,.967],[1.396,.946],[1.396,.41]],
  [[.318,.51],[.318,1.318],[.493,1.193],[1.27,1.059],[1.396,.967],[1.396,.41]],
  [[.318,.485],[.318,1.40],[1.396,1.013],[1.396,.41]]
 ][level],n=[24,12,8,6][level];
 const p=[],uv=[],index=[];
 for(let j=0;j<rows.length;j++){
  const [y,radius]=rows[j];
  for(let i=0;i<=n;i++){
   const a=TAU*(i%n)/n;
   const fold=level||y<.37||y>1.24?0:.017*sin(a*7+2.69*y)+.008*cos(11*a-y);
   const r=radius+fold;
   const v=p.length/3;
   p.push(sin(a)*r,y,cos(a)*r);uv.push(i/n,y);
   if(j&&i)index.push(v-n-2,v-n-1,v-1,v-1,v-n-1,v)
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setIndex(index);g.computeVertexNormals();
 const normals=g.attributes.normal,head=V3(),tail=V3();
 for(let i=0;i<rows.length;i++){
  const a=i*(n+1),b=a+n;
  head.fromBufferAttribute(normals,a).add(tail.fromBufferAttribute(normals,b)).normalize();
  normals.setXYZ(a,head.x,head.y,head.z);normals.setXYZ(b,head.x,head.y,head.z)
 }
 return g
}
function fitTreeGuard(f,height,teal=false){
 // Cherry and magnolia trunks use the same .019 girth factor.
 // Allow for fluted bark, seam thickness and coarse profile chords.
 const r=.019*height+.029;
 instance('tree-guard',f.x,terrain(f.x,f.z),f.z,r,teal?1.071:1,r,teal?'#316966':'#254e63',f.a,'wrap',1);
 return r
}


// A pair of opal lanterns and a single casting, in metres at the standard
// 4.30 m height. Share the indexed profiles across the whole campus. Each
// level keeps the globes seated in their cups and the arms on the column.
function lampTemplate(glass,level){
 const p=[],normal=[],idx=[],segments=[12,8,6,5][level];
 function lathe(x,profile,count=segments){
  // One vertex at a closed pole and no duplicate seam. Average slopes,
  // not lengths, so long straight shafts do not flatten the cap normals.
  const slope=profile.slice(1).map(([r,y],i)=>atan2(profile[i][0]-r,y-profile[i][1]));
  let previous=0;
  for(let i=0;i<profile.length;i++){
   const [r,y]=profile[i],start=p.length/3;
   const a=(slope[max(i-1,0)]+slope[min(i,slope.length-1)])*.5;
   if(!r){p.push(x,y,0);normal.push(0,i?1:-1,0)}
   else for(let j=0;j<count;j++){
    const u=sin(j*TAU/count),v=cos(j*TAU/count);
    p.push(x+r*u,y,r*v);normal.push(u*cos(a),sin(a),v*cos(a));
   }
   if(i)for(let j=0;j<count;j++){
    const k=(j+1)%count;
    if(profile[i-1][0])idx.push(previous+j,previous+k,r?start+j:start);
    if(r)idx.push(start+j,profile[i-1][0]?previous+k:previous,start+k);
   }
   previous=start
  }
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
 // Each globe sits in a cast collar. Slim curved stays span the gap
 // between the lower socket and the folded lip of the rain cap.
 const globe=[[.096,4.031],[.133,4.071],[.154,4.137],[.157,4.206],
  [.147,4.262],[.128,4.303],[.111,4.323]];
 function stay(x,a){
  const u=sin(a),v=cos(a);
  for(let i=0;i<globe.length;i++){
   const [r,y]=globe[i],start=p.length/3;
   for(let j=0;j<4;j++){
    const cs=j===0?1:j===2?-1:0,sn=j===1?1:j===3?-1:0;
    p.push(x+u*(r+.003+.005*cs)+v*.006*sn,y,v*(r+.003+.005*cs)-u*.006*sn);
    normal.push(u*cs+v*sn,0,v*cs-u*sn);
    if(!i)continue;
    const k=start+j,l=start+(j+1)%4;
    idx.push(k-4,l-4,k,k,l-4,l)
   }
  }
 }
 if(!glass){
  const foot=level===0?[[.247,-.087],[.247,.068],[.221,.098],[.201,.224],[.213,.241],[.207,.269],
   [.151,.282],[.121,.365],[.104,.625],[.124,.666],[.122,.719],[.076,.772]]:
   level===1?[[.247,-.087],[.214,.24],[.136,.287],[.107,.681],[.076,.775]]:
   [[.247,-.087],[.16,.291],[.077,.756]];
  lathe(0,[...foot,[.055,3.496],...(level<2?[[.084,3.53],[.081,3.588]]:[]),
   [.055,3.746],...(!level?[[.061,3.774],[.044,3.792],[.039,3.821],[.009,3.865],[0,3.866]]:[[.008,3.843]])]);
 }
 for(const s of [-1,1]){
  const x=s*.385;
  if(glass){
   lathe(x,!level?globe:level<2?[[.075,3.988],[.131,4.065],[.156,4.204],[.14,4.288],[.083,4.347]]:
     [[.078,3.988],[.156,4.197],[.098,4.347]],level?segments:18);
  }else{
   arm(s,false);
   if(!level)arm(s,true);
   if(!level)for(let j=0;j<4;j++)stay(x,(j+.5)*TAU/4);
   lathe(x,!level?[[0,3.919],[.046,3.939],[.053,3.963],[.071,3.971],[.098,4.015],
    [.112,4.021],[.115,4.047],[.109,4.053],[.081,4.054]]:
    level<2?[[.008,3.919],[.069,3.949],[.112,4.048]]:
     [[.01,3.926],[.123,4.049]]);
   lathe(x,!level?[[.097,4.295],[.142,4.3],[.165,4.311],[.168,4.323],[.161,4.335],
    [.131,4.34],[.092,4.376],[.047,4.393],[.03,4.397],[.017,4.428],[0,4.433]]:
    level<2?[[.092,4.288],[.164,4.31],[.13,4.36],[.015,4.415]]:
     [[.092,4.282],[.161,4.315],[.008,4.401]]);
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
 if(glass){
  const uv=[];
  for(let i=0;i<p.length;i+=3)uv.push(-2,(p[i+1]-4.04)/.27);
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 }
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
// A free-standing fixture belongs to one cell, even across a tile seam.
// Keep its frame with its panels instead of treating the struts as railings.
const fixtureEuler=new T.Euler(0,0,0,'YXZ');
function furnitureParts(b){
 const anchor={key:batchKey(b.x,b.z),x:b.x,y:b.y,z:b.z};
 return (x,y,z,w,h,d,c,pitch=0,m='metal',lod=1)=>{
  const [u,v]=b.pt(x,z);
  if(pitch)tmpQ.setFromEuler(fixtureEuler.set(pitch,b.a,0));
  instance('b',u,b.y+y,v,w,h,d,c,b.a,m,lod,pitch?tmpQ:null,anchor)
 }
}
const benchRake=-atan2(.073,.608);
// One set of ironwork shared by all the benches. The timber and the
// individual feet still follow the exact slope and contact map below.
function benchIron(level){
 const p=[],n=[],idx=[];
 function join(start,count){
  for(let i=0;i<count;i++){
   const a=start+i,b=start+(i+1)%count;
   idx.push(a-count,b-count,a,a,b-count,b)
  }
 }
 function arch(x,points,r,w,count){
  for(let i=0;i<points.length;i++){
   const [z,y]=points[i],a=points[max(0,i-1)],b=points[min(i+1,points.length-1)];
   const angle=atan2(b[1]-a[1],b[0]-a[0]),cs=cos(angle),sn=sin(angle);
   const start=p.length/3;
   for(let j=0;j<count;j++){
    const u=cos((j+.5)*TAU/count),v=sin((j+.5)*TAU/count);
    p.push(x+r*u,y+cs*w*v,z-sn*w*v);
    n.push(u,cs*v,-sn*v)
   }
   if(i)join(start,count)
  }
 }
 function rivet(x,y,z,pitch,r=.016){
  const count=6,start=p.length/3,u=cos(pitch),v=sin(pitch),h=r*.35;
  for(let j=0;j<count;j++){
   const c=cos(TAU*j/count),s=sin(TAU*j/count);
   p.push(x+c*r,y+s*r*u,z+s*r*v);
   n.push(.8*c,.8*s*u-.6*v,.8*s*v+.6*u);
   idx.push(start+j,start+(j+1)%count,start+count)
  }
  p.push(x,y-h*v,z+h*u);n.push(0,-v,u)
 }
 for(const x of [-.728,.728]){
  const side=x*1.109;
  const arm=!level?[[-.269,.606],[-.219,.628],[.121,.649],[.172,.645],
    [.189,.625],[.19,.59],[.163,.488],[.178,.446]]:
    level===1?[[-.269,.615],[.135,.65],[.187,.632],[.169,.446]]:
    [[-.269,.614],[.173,.649],[.168,.446]];
  arch(side,arm,.029,.021,level?4:8);
  if(level<2){
   // The cast return lands on the seat rail. A smaller open brace
   // links the legs, with a gap underneath the wooden slats.
   arch(side,level?[[-.19,.471],[-.129,.558],[.005,.641]]:
     [[-.19,.471],[-.16,.519],[-.136,.552],[-.091,.59],[.005,.641]],.012,.013,level?4:6);
   arch(x,level?[[-.196,.289],[0,.377],[.196,.289]]:
     [[-.196,.289],[-.151,.338],[-.098,.369],[.098,.369],[.151,.338],[.196,.289]],.024,.018,level?4:6)
  }
  if(!level){
   // Six-sided heads leave room for the matching nuts on the back.
   const u=cos(benchRake),v=sin(benchRake);
   for(let i=0;i<5;i++)rivet(x,.4817,-.212+i*.105,-PI/2,.009);
   for(let i=0;i<3;i++){
    const y=.61+i*.133,z=-.252-i*.015;
    rivet(x,y-v*.0254,z+u*.0254,benchRake);
    rivet(x,y+v*.0314,-.258+(y-.33)*v/u-u*.0314,benchRake+PI)
   }
   rivet(side,.587,.21,0)
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
 g.setIndex(idx);
 return g
}
function buildBench(b){
 const c='#344143',oak=['#995630','#aa683e','#a05b32','#b67143','#9f5c36'];
 const part=furnitureParts(b);
 for(let i=0;i<5;i++)part(0,.45,-.212+i*.105,1.86,.063,.094,oak[i],0,'wood');
 for(let i=0;i<3;i++)part(0,.61+i*.133,-.252-i*.015,1.86,.112,.05,oak[i+1],benchRake,'wood');
 // The seat stays level. Set each foot into its own patch of sloping
 // ground, except for seats placed explicitly on raised decks.
 const graded=abs(b.g(0,0))<.01;
 const contact=typeof groundShade==='function'&&abs(b.g(0,0))<.12;
 if(contact)groundShade(b.x,b.z,1.48,.64,b.a,.54);
 instance('bench-iron',b.x,b.y,b.z,1,1,1,'#435051',b.a,'metal',1);
 for(let s of [-.728,.728]){
  part(s,.373,0,.069,.114,.514,c);
  for(let a of [-.193,.193]){
   const y=graded?clamp(b.g(s,a),-.31,.307):0;
   // A shoe can straddle the low edge of a cross-slope. Leave the
   // upper face level and allow its skirt to follow the lowest corner.
   const base=graded?min(y-.0085,b.g(s-.0595,a-.0645)-.003,b.g(s-.0595,a+.0645)-.003,
    b.g(s+.0595,a-.0645)-.003,b.g(s+.0595,a+.0645)-.003):y-.0085;
   part(s,(y+.313)/2,a,.066,.382-y,.068,c);
   part(s,(base+y+.0425)*.5,a,.119,y+.0425-base,.129,'#505b57',0,'metal',2);
   if(contact)groundShade(...b.pt(s,a),.249,.225,b.a,.95);
  }
  part(s,.634,-.2945,.072,hypot(.608,.073),.062,c,benchRake);
  const u=s*1.109;
  part((s+u)*.5,.606,-.281,abs(u-s)+.013,.045,.041,c,0,'metal',2);
  part(u,.668,-.0305,.075,.031,hypot(.02,.375),oak[1],-atan2(.02,.375),'wood',2);
 }
 b.block(0,0,1.8,.39);benchSpots.push({x:b.x,z:b.z,a:b.a,y:b.y})
}
const benchSpots=[];
