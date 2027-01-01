// node tests/street_furniture.cjs — inspect the actual instance buffers and ground plan.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const T=require('../assets/three.min.js'),world=require('../assets/world.json');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8');
const code=['core','grading','terraces','west','streets','cycling'].map(read).join('\n');
const split=read('shading').match(/^function detailParts\b[^]*?^\}/m)[0];
const {B,batches,batchKey,benchIron,benchSpots,detailParts,groundPaint,segD2,signs,courts}=Function('THREE','WORLD',code+'\n'+split+`
 fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
 beichenPaintedFence=()=>{};
 return {B,batches,batchKey,benchIron,benchSpots,detailParts,groundPaint,segD2,signs,
   courts(){eastNeighborhood(B);northCourtyards(B)}}
`)(T,world);

// Straddle both cell boundaries and force a split through the middle bench.
for(const x of [-47.9,-36,-30,-24,0,24,30,36,47.9])B.bench(x,0);
const seat=batches.get(batchKey(0,0)+'/b/1'),parts=detailParts(seat);
assert.equal(benchSpots.length,9);
assert.equal(seat.count,9*16,'slats, rails, legs and back supports left their distance band');
assert.equal(batches.get(batchKey(0,0)+'/bench-iron/1').count,9);
assert(parts.length>1);
for(const ids of parts)assert.equal(new Set(ids.map(i=>Math.floor(i/16))).size*16,ids.length,'split a frame');
for(const [level,budget] of [584,112,32,32].entries()){
 const g=benchIron(level);
 assert(g.index.count>0&&g.index.count<=budget*3);
}
function boxes(x,z,lod){
 const batch=batches.get(batchKey(x,z)+'/b/'+lod),out=[],mats=batch.m;
 for(let i=0;i<batch.count;i++){
  const m=new T.Matrix4().fromArray(mats,i*batch.stride);
  if(Math.hypot(m.elements[12]-x,m.elements[14]-z)<1)out.push(m);
 }
 return out;
}
function grounded(m){
 let high=-Infinity;
 for(const x of [-.5,.5])for(const z of [-.5,.5]){
  const p=new T.Vector3(x,-.5,z).applyMatrix4(m);
  high=Math.max(high,p.y-B.g(p.x,p.z));
 }
 assert(high<=.001&&high>-.02,'base floats or is buried');
}
const size=w=>m=>Math.abs(new T.Vector3().setFromMatrixColumn(m,0).length()-w)<.001;
const frame=boxes(0,0,1);
assert.equal(frame.filter(size(1.86)).length,8,'seat and back boards');
assert.equal(frame.filter(size(.066)).length,4,'legs');
assert.equal(frame.filter(size(.072)).length,2,'back supports');
// The steepest hillside bench used to leave a gap under one of its feet.
const sx=-716.9305,sz=-1037.8554;
B.bench(sx,sz,-.524344);
const feet=boxes(sx,sz,2).filter(size(.119));
assert.equal(feet.length,4);feet.forEach(grounded);
courts();
for(const [x,z] of [[212.92,169.89],[299.1,341.99],[470.28,-627.36]]){
 const body=boxes(x,z,1);
 assert.equal(body.filter(size(.507)).length,2);
 grounded(body.find(size(.98)));
 assert.deepEqual(signs.filter(s=>Math.hypot(s.x-x,s.z-z)<.6).map(s=>s.text).sort(),['其他垃圾','可回收物']);
}

// Keep each surveyed lane. The same cut must reach the actual kerb on
// its two edges and down the centre, including the short, curved end.
const land=read('land');
const cut=Function('THREE','WORLD',code+'\n'+land.slice(0,land.indexOf('const closeSurface'))+
 land.slice(land.indexOf('function projected('),land.indexOf('async function createLand('))+`
 recordPlan=true;
 const ctx={beginPath(){},moveTo(){},lineTo(){},stroke(){}};
 for(const rd of world.roads){
  if(!rd.below&&!['footway','path','steps','pedestrian'].includes(rd.k))
   stamp(ctx,rd.p,surfaceColors.road,rd.w)
 }
 recordPlan=false;
 return kerbEnds;
`)(T,world);
let ends=0;
for(const {p,w,type} of groundPaint){
 if(![3.69,3.62].includes(w)||!['brick','path'].includes(type)||p.length!==2)continue;
 if(!p.every(([x,z])=>x>245&&x<410&&z< -375&&z> -660))continue;
 const masks=cut(p,w,type);
 for(const k of [0,1]){
  const [x,z]=p[k],dx=p[1-k][0]-x,dz=p[1-k][1]-z,d=Math.hypot(dx,dz);
  const road=[33174909,33174908].map(id=>world.roads.find(r=>r.id===id))
   .find(r=>r.p.some((b,i)=>i&&segD2(x,z,r.p[i-1],b)<r.w**2/4));
  if(!road)continue;
  assert(masks?.length,'missing kerb');
  const line=road.p;
  for(let j=-8;j<=8;j++){
   const u=x-dz*w*j/(16*d),v=z+dx*w*j/(16*d);
   for(let i=0;i<=600;i++){
    const a=u+dx*i/(100*d),b=v+dz*i/(100*d);
    const inside=line.some((q,t)=>t&&segD2(a,b,line[t-1],q)<road.w**2/4);
    assert.equal(masks.some(m=>segD2(a,b,m.a,m.b)<m.w**2/4),inside,'missed or overcut the street edge')
   }
  }
  ends++;
 }
}
assert.equal(ends,19);
console.log('PASS bench batches and feet, paired bins, 19 Dongshan lane ends');
