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
const bridge=B.rainbow;
assert(Math.abs(B.floor(bridge.x,bridge.z)-bridge.deckY)<.002);
assert(Math.abs(bridge.c**2+bridge.s**2-1)<1e-7);
assert(bridge.foot>bridge.base&&bridge.foot<bridge.deckY&&bridge.crown>bridge.deckY);
assert(bridge.span<bridge.deckHalf&&bridge.ribOffset-bridge.ribHalfWidth>bridge.deckWidth*.5);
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
// Turning and feeding move the head beyond the rest pose. Verify the
// moving culling bounds in world space for each actual instance.
const flocks=scene.children.filter(m=>m.isInstancedMesh&&/^凌水湖 · (黑天鹅|灰绒幼鹅|鸭群)$/.test(m.name));
assert.equal(flocks.reduce((n,m)=>n+m.count,0),11);
const adults=flocks.filter(m=>m.name==='凌水湖 · 黑天鹅').map(m=>m.geometry);
assert.equal(adults.length,3);
assert.equal(new Set(adults.map(g=>g.attributes.position)).size,3);
assert(adults.every(g=>g.index===adults[0].index&&g.attributes.color===adults[0].attributes.color));
const wakes=scene.getObjectByName('凌水湖 · 水鸟尾迹');
const shade=scene.getObjectByName('湖心亭 · 座椅与柱脚');
assert(!wakes.visible&&!shade.visible&&flocks.every(m=>!m.visible));
frame(-379.75,-339.5,1);
assert(wakes.visible&&shade.visible&&flocks.every(m=>m.visible));
frame(-379.75,-339.5,1,'room');
assert(!wakes.visible&&!shade.visible&&flocks.every(m=>!m.visible));
const v=new THREE.Vector3(),matrix=new THREE.Matrix4(),geometry=wakes.geometry;
const {position,color}=geometry.attributes;
assert(wakes.material.forceSinglePass&&wakes.material.vertexColors);
assert(color.itemSize===4&&color.count===position.count);
for(let j=0;j<color.count;j+=3)assert(color.getW(j)===0&&color.getW(j+2)===0);
let least=Infinity,most=0;
for(let i=0;i<64;i++){
  for(const tick of ticks)tick(.5*i,.016,{x:-332.48,z:-232.16,season:i%4,night:.72,indoor:''});
  assert(!shade.visible&&wakes.visible&&wakes.geometry===geometry);
  for(const flock of flocks){
    assert(flock.frustumCulled&&flock.visible);
    const p=flock.geometry.attributes.position;
    for(let k=0;k<flock.count;k++){
      flock.getMatrixAt(k,matrix);
      for(let j=0;j<p.count;j++){
        v.fromBufferAttribute(p,j).applyMatrix4(matrix);
        assert(flock.boundingSphere.containsPoint(v),'水鸟超出可见范围 '+flock.name)
      }
    }
  }
  const active=geometry.drawRange.count;
  assert(active>0&&active<=geometry.index.count);
  for(let j=0;j<active;j++){
    v.fromBufferAttribute(position,geometry.index.getX(j));
    assert(geometry.boundingSphere.containsPoint(v),'水纹超出可见范围')
  }
  least=Math.min(least,active);most=Math.max(most,active);
}
assert(most>least,'低头觅食时应有额外水纹');
console.log('四季切换、室内外显隐、池塘、水禽路径、座席和通行检查通过');
