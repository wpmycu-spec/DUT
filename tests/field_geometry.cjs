// node tests/field_geometry.cjs — packed field markings, tube joints and attachment of all nets.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const T=require('../assets/three.min.js');
const src=['core','fittings','grading','sports','cycling'].map(k=>
  fs.readFileSync(path.join(__dirname,'../src',k+'.js'),'utf8')).join('\n');
const nets=[];
const {batches,triBatches,goalFrame,terrain,MM,B,sportsSites}=Function('THREE','WORLD','staticItem','flatGeom',src+
 '\nfitStreetGrades();indexCampusRoads();buildSports(B);return {batches,triBatches,goalFrame,terrain,MM,B,sportsSites}')(
  T,require('../assets/world.json'),
  mesh=>{if(mesh.name==='球门网')nets.push(mesh.geometry)},
  (p,n,c,uv,idx)=>{
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(idx);
    return g;
  });
const a=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3(),norm=new T.Vector3();
const goalTypes=new Set(),corners=[],cornersSeen=new Set();
let placements=0,maxCount=0,lower=0;
function key(x,y,z){return [x,y,z].map(t=>t.toFixed(3)).join(',')}
for(const b of batches.values()){
 if(!b.kind.startsWith('goal-'))continue;
 const args=b.kind.slice(5).split(',').map(Number),[width,h,d]=args;
 const top=d*(h>2.1?.57:.287);
 assert.equal(b.lod,8);
 for(let i=0;i<b.count;i++){
  const mat=new T.Matrix4().fromArray(b.m,16*i);
  for(const s of [-1,1])for(const [y,z]of [[h,0],[h,top],[.067,d],[.067,0]]){
   a.set(s*width/2,y,z).applyMatrix4(mat);
   corners.push(a.clone());
  }
  placements++;
 }
 if(goalTypes.has(b.kind))continue;
 goalTypes.add(b.kind);
 let last=Infinity;
 for(let level=0;level<4;level++){
  const g=goalFrame(...args,level),{position:p,normal:n,finish:m}=g.attributes,idx=g.index.array;
  const size=idx.length/3;
  assert(size<last&&size>0,'detail bands not decreasing');
  last=size;
  if(!level)maxCount=Math.max(maxCount,size);
  if(level===3)lower=Math.max(lower,size);
  assert.equal(p.count,n.count);assert.equal(m.count,n.count);
  for(let j=0;j<p.count;j++){
   assert(Math.abs(norm.fromBufferAttribute(n,j).length()-1)<.0001);
   assert.equal(m.array[j*4+3],MM.metal);
  }
  for(let i=0;i<idx.length;i+=3){
   a.fromBufferAttribute(p,idx[i]);
   u.fromBufferAttribute(p,idx[i+1]).sub(a);
   v.fromBufferAttribute(p,idx[i+2]).sub(a);
   norm.fromBufferAttribute(n,idx[i]);
   assert(u.cross(v).dot(norm)>1e-9,'inverted tube or fascia');
  }
  // At the shared 45° seam, every point of each horizontal end must
  // coincide with a point of the upright, including the two outer tips.
  const seen=new Map();
  for(let j=0;j<p.count;j++){
   const {x,y,z}=a.fromBufferAttribute(p,j);
   if(Math.abs(y-h)>.063||Math.abs(Math.abs(x)-width/2-(y-h))>.00001)continue;
   if(Math.abs(Math.hypot(y-h,z)-.062)>.00001)continue;
   const k=key(x,y,z);
   seen.set(k,(seen.get(k)||0)+1);
  }
  assert.equal(seen.size,2*[16,10,6,4][level]);
  for(const num of seen.values())assert.equal(num,2,'open goal post');
 }
}
for(const g of nets){
 const {position:p,uv}=g.attributes;
 for(let i=0;i<p.count;i++){
  a.fromBufferAttribute(p,i);
  for(const point of corners)if(a.distanceTo(point)<.00026){
    assert(Number.isInteger(uv.getX(i))&&Number.isInteger(uv.getY(i)),'cut mesh at goal corner');
    cornersSeen.add(point);
  }
 }
}
assert.equal(corners.length,cornersSeen.size);
let steps=0,prints=0;
const heights=new Map();
// At the west runway the stripes and two boards now share the rubber
// surface. Count duplicate corners too, including each T junction.
const [wx,wz,yaw]=sportsSites.west;
const runway=B.frame(wx,wz,yaw,terrain(wx,wz)).frame(0,-62.4);
const cuts=[-15.91,-14.785,-14.575,-2.825,-2.615,23.17];
const inlays=new Map();
for(let i=1;i<cuts.length;i++)for(const x of [cuts[i-1],cuts[i]]){
 const edges=[-.751,-.667,.667,.751];
 if(i%2===0)edges.push(-.667,.667);
 for(const z of edges){
  const p=runway.wp([x,.014,z]).map(Math.fround).join();
  inlays.set(p,(inlays.get(p)||0)+1);
 }
}
for(const [kind,b] of triBatches){
 for(let i=0;i<b.count;i++){
  const m=b.c[4*i+3];
  if(m===MM.flat&&b.c[4*i]===254&&b.c[4*i+1]===251&&b.c[4*i+2]===240){
   const p=b.p.subarray(3*i,3*i+3).join();
   if(inlays.has(p))inlays.set(p,inlays.get(p)-1);
  }
  if(m===MM.overprint){
   const [x,y,z]=b.p.subarray(3*i,3*i+3),k=Math.round((y-terrain(x,z))*10000);
   heights.set(k,(heights.get(k)||0)+1);prints++;
  }
  if(m===MM.terrace){
   const y=b.uv[i*2+1];assert([0,62,66,230].includes(y));
   steps++;
  }
 }
}
assert.equal(placements,30);
assert.equal(goalTypes.size,8);
assert(maxCount<=1400&&lower<=112,'frame triangle budget');
assert(steps>18000&&prints>15000,'missing bevels or markings');
assert([...inlays.values()].every(n=>n===0),'missing or duplicated runway inlay');
// The remaining overprinted markings sit 1.5 mm above a playing surface.
// All measurements use the packed positions, including the sloped courts.
const surfaces=[.002,.023,.027,.032,.035,.038,.043,.044];
assert.deepEqual([...heights.keys()].sort((a,b)=>a-b),surfaces.map(x=>Math.round((x+.0015)*10000)));
for(const kind of ['natural','western','fu']){
 const b=triBatches.get('比赛用球 · '+kind);
 assert.equal(b.lod,2);
 const box=new T.Box3();
 for(let i=0;i<b.count;i++)if(b.c[i*4+3]!==MM.lawn){
  const [x,y,z]=b.p.subarray(i*3,i*3+3);
  box.expandByPoint(a.set(x,y-terrain(x,z),z));
 }
 assert(Math.abs(box.min.y-.032)<.002,'ball not grounded');
 assert(box.getSize(a).toArray().every(t=>t>.212&&t<.225),'incorrect shape');
}
console.log('PASS',placements,'goals,',cornersSeen.size,'net corners,',steps/12,'step panels,',prints,'marking vertices');
