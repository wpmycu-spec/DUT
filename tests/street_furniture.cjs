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

// Check the whole cut including the short outer curve at the road joint.
let ends=0;
for(const {p,w,type} of groundPaint){
 if(w||!['brick','path'].includes(type)||!p.every(([x,z])=>x>245&&x<410&&z< -375&&z> -660))continue;
 const dx=p.at(-1)[0]-p[0][0],dz=p.at(-1)[1]-p[0][1];
 if(Math.abs(dx)<40)continue;
 for(const id of [33174909,33174908]){
  const road=world.roads.find(r=>r.id===id),line=road.p;
  const gap=([x,z])=>Math.sqrt(Math.min(...line.slice(1).map((b,i)=>segD2(x,z,line[i],b))))-road.w/2;
  const cut=p.filter(v=>Math.abs(gap(v))<.01);
  if(!cut.length)continue;
  const ux=cut.at(-1)[0]-cut[0][0],uz=cut.at(-1)[1]-cut[0][1];
  const width=Math.abs(uz*dx-ux*dz)/Math.hypot(dx,dz);
  assert(Math.abs(width-(p[0][0]<300?3.69:3.62))<1e-5,'lane width');
  for(let i=1;i<cut.length;i++){
   const mid=cut[i].map((x,j)=>(x+cut[i-1][j])/2);
   assert(Math.abs(gap(mid))<.006,'lane crosses asphalt or ends short');
  }
  ends++;
 }
}
assert.equal(ends,19);
console.log('PASS bench batches and feet, paired bins, 19 Dongshan lane ends');
