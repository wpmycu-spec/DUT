// node tests/hd10_lake.cjs
// Keep the production geometry path enabled, including its material guard.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const THREE=require('../assets/three.min.js');
const controls={conserve:false};
const env={THREE,WORLD:JSON.parse(read('assets/world.json')),solidMat:new THREE.MeshBasicMaterial(),
  atob:s=>Buffer.from(s,'base64').toString('latin1'),visualOptions:controls,quality:2};
const src=['core','grading','terraces','xishan','west','lake','avenue','cycling'].map(n=>read('src/'+n+'.js')).join('\n');
const {B,scene,ticks,ponds,passable,benchSpots}=Function(...Object.keys(env),src+`
  fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();buildLake(B);
  return {B,scene,ticks,ponds,passable,benchSpots};
`)(...Object.values(env));
const tiles=scene.children.filter(m=>m.name==='凌水湖 · 冬岸积雪');
assert(tiles.length>0);
const marks=tiles.map(m=>m.geometry);
for(const m of tiles){
  assert.equal(m.material,env.solidMat);
  assert(!m.visible);
  const {index,attributes:{position:p,normal:n,finish:c},boundingSphere}=m.geometry;
  assert(Number.isFinite(boundingSphere.radius)&&boundingSphere.radius>0);
  assert.equal(p.count,n.count);assert.equal(p.count,c.count);
  assert(p.array.every(Number.isFinite)&&n.array.every(Number.isFinite));
  assert(index.array.every(i=>i<p.count));
  assert.equal(index.count%3,0);
}
assert.equal(ponds.length,4);
assert.equal(B.winterShore.paths.length,2);
assert.equal(B.winterShore.ellipses.length,2);
const seats=benchSpots.filter(b=>Math.hypot(b.x+379.75,b.z+339.50)<4);
assert.equal(seats.length,5);
function frame(x,z,season,indoor=''){
  const ctx={x,z,night:.72,season,indoor};
  for(const tick of ticks)tick(1.87,.016,ctx);
  let count=0;
  for(const [i,m] of tiles.entries()){
    assert.equal(m.geometry,marks[i]);
    if(m.visible)count+=m.geometry.index.count/3;
  }
  return count;
}
const points=[[-330.52,-288.38],[-386.31,-294.52],[-404.5,-391.35],[-395.7,-327.25],[-379.75,-339.50],
  [-419.2,-377.4],[-418.28,-381.5]];
for(const [x,z] of points){
  assert(passable(x,z,.25));
  controls.conserve=false;
  const full=frame(x,z,3);
  assert(full>0);
  for(const season of [0,1,2])assert.equal(frame(x,z,season),0);
  assert.equal(frame(x,z,3,'room'),0);
  controls.conserve=true;
  const compact=frame(x,z,3);
  assert(compact>0&&compact<=full);
  controls.conserve=false;assert.equal(frame(x,z,3),full);
  console.log('冬季湖岸',x,z,'近景三角面数',full,'省电模式',compact);
}
assert.equal(frame(1,68,3),0);
console.log('四季切换、室内外显隐、池塘、水禽路径、座席和通行检查通过');
