// Exterior stands must not become campus obstacles, map entries or routes.
// Run the actual packed canopy builder on the graded DEM with no WebGL.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const T=require('../assets/three.min.js'),world=require('../assets/world.json');
const source=k=>fs.readFileSync(path.join(__dirname,'..','src',k+'.js'),'utf8');
const land=source('land');
const setup=['core','grading','terraces','west','blocks','groves'].map(source).join('\n')+
 '\n'+land.slice(land.indexOf('async function groundMask('),land.indexOf('function terrainPyramid('));
const build=Function('THREE','WORLD','assert',setup+`
 const renderer={},sharedGL='',shapeBank=new Map(),cycleRecord=null;
 const trees=[],shade=[],materials={};
 foliageSheet=()=>null;
 newBoles=()=>({plant(cell,met,x,y,z){trees.push([x,y,z])},finish(){}});
 function setU(){}
 function groundShade(x,z){shade.push([x,z])}
 function reg(k,v){materials[k]={value:v}}
 function makeShader(){return new T.ShaderMaterial()}
 function staticItem(obj,lod){
  obj.geometry.computeBoundingSphere();
  savedMeshes.push({obj,lod,r:obj.geometry.boundingSphere.radius})
 }
 let plantMask;
 const surfaceColors={lawn:'lawn'};
 return (async()=>{
  fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();
  const W=B.frame(-925,-470,1.345);let seq=0;
  westRoads((p,w,walk)=>world.roads.push({id:-7100-seq++,w,k:walk?'footway':'living_street',
    p:W.coords(p).map(a=>a.map(v=>round(v*100)/100))}));
  indexCampusRoads();
  const paint=[];
  for(const b of world.buildings){
   const bb=bounds(b.p);objects.add({...bb,p:b.p},b.p,6);
   paint.push({...bb,p:b.p,w:0},{p:b.p,w:4})
  }
  for(const rd of world.roads)if(!rd.below)paint.push({p:rd.p,w:rd.w+(rd.k==='footway'?0:3.15)});
  plantMask=await groundMask(paint);
  // A mapped sentinel exercises the original stem encoding in the same run.
  B.tree(0,0,7.8,'decid');
  const state=()=>JSON.stringify([treeList,planting.items,solids.items,walkable.items,groundPaint,interacts,world.roads]);
  const original=state(),slope=heights.slice(),rng=randomSeed(19490415);
  const list=districtPlanting();
  assert.deepEqual(list,districtPlanting());
  assert.equal(rand(),rng());
  assert(list.length>380&&list.length<820);
  for(const {x,y,z,h} of list){
   assert.equal(y,terrain(x,z));
   assert(max(groundBounds.west-x,x-groundBounds.east,groundBounds.north-z,z-southLimit(x))>2.7);
   assert(!passable(x,z)&&isGrass(x,z)&&!isRoad(x,z,2.6)&&!overlaps(objects,x,z,2.8));
  }
  for(const [a,b] of [[765,-1100],[773,-296],[-1268,-268],[-1272,6],[789,520],[-375,638],[-950,675]])
   assert(list.filter(t=>dist2(t.x,t.z,a,b)<65**2&&t.h>3.5).length>=6,'missing stand at '+[a,b]);
  await createGroves();
  assert.equal(state(),original);
  assert.deepEqual(heights,slope);
  assert.equal(rand(),rng());
  assert.equal(trees.length,1+list.filter(t=>t.form==='verge').length);
  return {list,savedMeshes,terrain,isRoad,groundBounds,southLimit}
 })()
`);
async function test(){
 const {list,savedMeshes,terrain,isRoad,groundBounds,southLimit}=await build(T,world,assert);
 let shared,paired=0,proxies=0,cards=0,low=0,edges=0;
 const near=new Set();
 for(const {obj,lod,bareCount,fullCount} of savedMeshes){
  const g=obj.geometry,{position,uv,shade}=g.attributes;
  if(shared)assert.equal(g.index,shared);
  shared=g.index;
  assert.equal(uv.count,position.count);assert.equal(shade.count,position.count);
  assert.equal(g.drawRange.count,position.count*1.5);
  if(lod===5)assert.equal(fullCount,g.drawRange.count);
  for(let j=0;j<position.count;j+=4){
   cards++;
   if(shade.array[4*j+3]===254){proxies++;continue}
   const a=position.array.subarray(3*j,3*j+12),b=uv.array.subarray(2*j,2*j+8),c=shade.array.subarray(4*j,4*j+16);
   const stamp=[obj.position.x,obj.position.z,...a,...b,...c].join(',');
   if(lod===5)near.add(stamp);
   else if(near.has(stamp))paired++;
   for(let i=j;i<j+4;i++)assert.equal(uv.getY(i)>>6,+(lod===5&&j*1.5>=bareCount));
   if(Math.abs(obj.position.x)<90&&Math.abs(obj.position.z)<90)continue;
   const quad=Array.from({length:4},(_,i)=>new T.Vector3().fromBufferAttribute(position,j+i).multiply(obj.scale).add(obj.position));
   for(const [i,j] of [[0,1],[1,2],[2,3],[3,0],[0,2]]){
    for(let n=0;n<4;n++){
     const {x,y,z}=quad[i].clone().lerp(quad[j],n*.25);
     assert(Number.isFinite(x+y+z));
     assert(Math.max(groundBounds.west-x,x-groundBounds.east,groundBounds.north-z,z-southLimit(x))>.3);
     edges++;
     if(y-terrain(x,z)>2.35)continue;
     assert(!isRoad(x,z,1.72),'low vegetation above pavement at '+[x,z]);
     low++
    }
   }
  }
 }
 assert.equal(proxies,2);
 assert.equal(paired,5*list.filter(t=>t.form==='copse').length);
 assert(cards<15800&&low>15000);
 console.log(list.length,'perimeter plants,',paired,'identical near/far sprays,',cards,'cards,',edges,'edge samples,',low,'at pedestrian height.');
}
test().catch(e=>{console.error(e);process.exitCode=1});
