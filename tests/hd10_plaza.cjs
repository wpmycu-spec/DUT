// node tests/hd10_plaza.cjs
// Run the real four-season assembly with no renderer. The late meshes
// should never extend the collision grid or change the existing floor.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),THREE=require('../assets/three.min.js');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const env={THREE,WORLD:JSON.parse(read('assets/world.json')),solidMat:new THREE.MeshBasicMaterial(),
  atob:s=>Buffer.from(s,'base64').toString('latin1'),quality:2};
const src=['core','grading','maincourt','cycling'].map(f=>read('src/'+f+'.js')).join('\n');
const {B,MM,ticks,scene,passable,floorAt,savedMeshes}=Function(...Object.keys(env),src+`
  // Capture the real static LOD registration without the WebGL renderer.
  function staticItem(obj){savedMeshes.push({obj})}
  fitStreetGrades();indexCampusRoads();buildMainCourt(B);
  return {B,MM,ticks,scene,passable,floorAt,savedMeshes};
`)(...Object.values(env));
const axis=B.frame(-5.38,100.75,-.0431),porch=B.frame(-1.86,19.19,.0091);
const details=()=>scene.children.filter(m=>m.name.startsWith('主楼')&&m.name.endsWith(' · 雪沿'));
const route=[axis.pt(0,39.65),axis.pt(0,-20.386),porch.pt(-9.83,12.76),porch.pt(0,10)];
for(const s of [-1,1]){
  for(const z of [34.826,-25.762]){
    assert(!passable(...axis.pt(0,z),.284),'石球处的原有碰撞丢失');
    for(let i=-8;i<=8;i++)route.push(axis.pt(.803*s,z+.239*i));
  }
}
for(let j=0;j<7;j++)route.push(porch.pt(0,4.92+.419*(j+.5)));
function walk(){
  return route.map(([x,z])=>{
    assert(passable(x,z,.284),'不可通行 '+x+', '+z);
    return floorAt(x,z);
  });
}
function frame([x,z],season,indoor=''){
  // Keep the interior painting out of this canvas-free test.
  const ctx={x,z,h:8.3,season,night:.49,indoor};
  for(const tick of ticks)tick(1.87,.016,ctx);
  return details().filter(o=>o.visible);
}
const levels=walk();
for(const p of route.slice(0,4))for(const s of [0,1,2])assert.equal(frame(p,s).length,0);
assert.equal(details().length,0,'非冬季不应预建局部雪层');
const stops=[...route.slice(0,3),axis.pt(5,0)];
for(const p of stops)assert(frame(p,3).length>0);
const meshes=details(),original=meshes.map(m=>m.geometry);
assert.equal(meshes.length,4);
function checkGeometry(name,geometry){
  const {attributes:a,index,boundingSphere:b}=geometry;
  assert.equal(a.normal.count,a.position.count);
  assert.equal(a.finish.count,a.position.count);
  assert(b.radius>0&&Number.isFinite(b.radius));
  assert(a.position.array.every(Number.isFinite));
  assert(index.array.every(i=>i<a.position.count));
  assert(index.count>0&&index.count%3===0);
  assert.equal(a.normal.normalized,true);
  for(let i=0;i<a.normal.count;i++){
    const n=Math.hypot(a.normal.getX(i),a.normal.getY(i),a.normal.getZ(i));
    assert(n>.999&&n<1.001,name+' 法线 '+i);
  }
  const size=index.array.byteLength+Object.values(a).reduce((n,v)=>n+v.array.byteLength,0);
  console.log(name,a.position.count,'个顶点',index.count/3,'个三角形',size,'字节');
  return size;
}
const figure=savedMeshes.find(m=>m.obj.name==='主楼广场 · 毛泽东石像');
assert(figure?.rounded,'石像缺少远近档');
const near=figure.rounded[0],far=figure.rounded.at(-1);
assert.equal(new Set(figure.rounded).size,2,'只需复用两档石像网格');
assert(figure.obj.geometry===near,'初始石像未使用近景网格');
assert.equal(figure.obj.material,env.solidMat);
assert(far.attributes.position.count<near.attributes.position.count,'石像远景未减面');
const top=B.g(axis.x,axis.z)+5.16,halfWidth=2.31/2-.039,halfDepth=2.23/2-.039;
for(const g of [near,far]){
  checkGeometry(figure.obj.name+(g===near?' 近景':' 远景'),g);
  const finish=g.attributes.finish.array;
  for(let i=3;i<finish.length;i+=4)assert.equal(finish[i],MM.carvedStone,'雕像石材错误');
  g.computeBoundingBox();
  assert(g.boundingBox.min.y>=top-.025&&Math.abs(g.boundingBox.max.y-top-7.1)<.01,'石像高度异常');
  const feet=new Set(),p=g.attributes.position;
  for(let i=0;i<p.count;i++)if(p.getY(i)<=top){
    const dx=p.getX(i)-axis.x,dz=p.getZ(i)-axis.z;
    const x=axis.c*dx-axis.s*dz,z=axis.s*dx+axis.c*dz;
    assert(Math.abs(x)<halfWidth&&Math.abs(z)<halfDepth,'鞋底超出顶石平面');
    feet.add(Math.sign(x));
  }
  assert(feet.has(-1)&&feet.has(1),'两只鞋底均应接触顶石');
}
let bytes=0;
for(const m of meshes){
  assert.equal(m.material,env.solidMat);
  bytes+=checkGeometry(m.name,m.geometry);
}
console.log('局部雪层合计 '+bytes+' 字节');
assert(bytes<=.38*1024*1024,'雪层超过预算');
for(const p of stops){
  for(const s of [0,1,2])assert.equal(frame(p,s).length,0);
  assert.equal(frame(p,3,'room').length,0);
  assert(frame(p,3).length>0);
  assert.deepEqual(walk(),levels);
}
assert.equal(frame([370,500],3).length,0);
assert.equal(details().length,4);
details().forEach((m,i)=>assert.equal(m.geometry,original[i]));
console.log('主楼中轴、石球两侧、正门七级台阶、四季显隐、远近切换和几何复用通过。');
