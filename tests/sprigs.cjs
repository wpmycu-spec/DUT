// Actual branch-tip topology, camera changes, wall clearance and budgets.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8');
const T=require('../assets/three.min.js');
const game=Function('THREE','WORLD',read('core')+'\n'+read('sprigs')+`
 let quality=2;
 const uniforms={uSeasonTurn:{value:0},uTime:{value:0}};
 const tinyDevice=false,visualOptions={conserve:false};
 function campusClothingLight(){}
 return {uniforms,sprigGeometry,seasonalSprigs,wall:p=>markPoly(solids,p),visualOptions,set:q=>quality=q}
`)(T,require('../assets/world.json'));
function garden(locations){
 let root,tick;
 const tips=game.seasonalSprigs({add:o=>root=o,tick:f=>tick=f});
 for(const row of locations)tips.plant(...row);
 tips.finish();
 const camera=new T.PerspectiveCamera(57,16/9,.05,600);
 function show(season=0,extra={}){
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
  tick(2,.01,{camera,season,...extra});
  return root.visible?root.children.filter(m=>m.visible):[]
 }
 return {camera,show,root}
}
const near=garden(Array.from({length:7},(_,i)=>[i-3,0,-5,0,i]));
const types=new Map(),bindings=new Map();
const seats=new Map(),arm=new T.Vector3(.3125,.875,.8125),goal=new T.Vector3(),p=new T.Vector3();
for(const [s,expected] of [
 ['spring','Pine','springWillow','cherry','fan','magnolia'],
 ['plane','Pine','greenWillow','fruit','fan','leaf'],
 ['amber','Pine','goldWillow','gold'],
 ['snow','snowWillow','snowPine']
].entries()){
 const visible=near.show(s);
 assert.deepEqual(visible.map(m=>m.name).sort(),expected.sort());
 assert.equal(visible.reduce((n,m)=>n+m.count,0),7);
 for(const m of visible){
  if(types.has(m.name))assert.equal(types.get(m.name),m.geometry);
  types.set(m.name,m.geometry)
 }
 const versions=ms=>ms.map(m=>[m.name,m.count,m.instanceMatrix.version,m.instanceColor.version]);
 const version=versions(visible);
 for(const {name,geometry:g,material} of visible){
  assert(!g.attributes.twigSeat);
  if(!seats.has(name))seats.set(name,g.userData.seats);
  const shader={vertexShader:T.ShaderLib.lambert.vertexShader,uniforms:{}};
  material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.uSeasonTurn,game.uniforms.uSeasonTurn);
 }
 // Entering and leaving dawn must work without a camera move. Do not
 // invalidate the branch matrices every frame, or reallocate the target.
 for(const mix of [.001,.42,1,1,.42,0,.12,0]){
  game.uniforms.uSeasonTurn.value=mix;
  const ms=near.show(s);
  assert.deepEqual(versions(ms),version,'static camera re-uploaded branch matrices or colours');
  for(const {name,geometry:g} of ms){
   const attr=g.attributes.twigSeat;
   if(!mix||name==='Pine'){assert(!attr);continue}
   assert(attr.normalized&&attr.array instanceof Int8Array);
   assert.equal(attr.count,g.attributes.position.count);
   if(bindings.has(name)){assert.equal(bindings.get(name),attr);continue}
   bindings.set(name,attr);
   const rows=seats.get(name);
   for(let i=0;i<rows.length;i+=5){
    goal.fromArray(rows,i+2);
    for(let j=rows[i];j<rows[i+1];j++){
     p.fromBufferAttribute(attr,j).multiply(arm);
     assert(p.z>0&&p.distanceTo(goal)<.005,name+' folded to a different fork');
    }
   }
  }
 }
}
const v=new T.Vector3(),triangle=new T.Triangle();
let triangles=0,bytes=0;
for(const [name,g] of types){
 const {position,normal,color}=g.attributes;
 assert(normal.normalized&&normal.array instanceof Int16Array);
 bytes+=position.array.byteLength+normal.array.byteLength+color.array.byteLength+g.index.array.byteLength;
 assert.equal(position.count,normal.count);
 assert.equal(position.count,color.count);
 assert(color.normalized&&color.array instanceof Uint8Array);
 assert(g.index.count/3>=200&&g.index.count/3<=1500,name+' '+g.index.count/3);
 for(let i=0;i<position.count;i++){
  assert(v.fromBufferAttribute(position,i).length()<1.45,name);
  assert(Math.abs(v.fromBufferAttribute(normal,i).length()-1)<1e-4,name)
 }
 for(let i=0;i<g.index.count;i+=3){
  triangle.setFromAttributeAndIndices(position,...g.index.array.subarray(i,i+3));
  assert(triangle.getArea()>1e-11,'collapsed triangle in '+name);
  triangles++
 }
}
assert.equal(bindings.size,types.size-1);
const peak=bytes+[...bindings.values()].reduce((n,a)=>n+a.array.byteLength,0);
assert(peak<=450405,'including all folded targets, the old branch geometry took 450405 bytes');
assert.notDeepEqual(types.get('magnolia').attributes.position.array,types.get('cherry').attributes.position.array);
assert.notDeepEqual(types.get('fan').attributes.color.array,types.get('gold').attributes.color.array);
assert(types.get('snowPine').index.count>types.get('Pine').index.count);
assert(types.get('fruit').index.count>types.get('leaf').index.count);
console.log(types.size,'seasonal models,',triangles,'triangles checked');
// A change in aspect ratio or FOV can expose a new side of a tree
// without moving the camera or changing the detail radius.
const side=garden([[8.8,0,-6,0,6]]);
assert(!side.show().length);
side.camera.fov=90;
assert.equal(side.show().length,1);
side.camera.aspect=.8;
assert(!side.show().length);
side.camera.aspect=2;
assert.equal(side.show().length,1);
for(const key of ['ride','indoor']){
 assert(!side.show(0,{[key]:true}).length);
 assert.equal(side.show().length,1)
}
game.visualOptions.conserve=true;
assert(!side.show().length);
game.visualOptions.conserve=false;
assert.equal(side.show().length,1);
side.camera.position.y=27;
assert(!side.show().length);
// Never attach a new twig through a wall or to the back of the camera.
game.wall([[-1,-4.4],[1,-4.4],[1,-4.1],[-1,-4.1]]);
const edge=garden([[0,0,-5,0,6],[-3,0,-6,0,4],[0,0,5,0,1]]);
assert.deepEqual(edge.show().map(m=>m.name),['fan']);
const dense=garden(Array.from({length:64},(_,i)=>[.01*i,0,-1.92-.093*i,0,1]));
for(const [q,budget] of [5,12,20].entries()){
 game.set(q);
 const count=dense.show().reduce((n,m)=>n+m.count,0);
 assert(count>0&&count<=budget);
}
const distant=garden([[0,0,-17,0,4]]);
assert(!distant.show().length);
distant.camera.fov=26;
assert.equal(distant.show().length,1);
// A small tilt at long focal length exposes the tip of a willow at
// the top of the screen. Rolling the camera keeps its forward vector
// unchanged but exchanges the narrow and wide sides of the frustum.
{
 const d=20.4,theta=Math.PI/12+Math.asin(1.865/d);
 const x=Math.PI/(2*38.1),y=Math.PI*3;
 const willow=garden([[x,y,0,Math.PI-.31,2]]);
 willow.camera.fov=30;
 willow.camera.position.set(x,y-d*Math.sin(theta),d*Math.cos(theta));
 willow.show(1);
 willow.camera.rotation.x=.02658;
 assert.equal(willow.show(1)[0]?.name,'greenWillow');
 const rolled=garden([[0,7.8,-18,0,6]]);
 rolled.camera.fov=30;
 assert(!rolled.show().length);
 rolled.camera.rotation.z=Math.PI/2;
 assert.equal(rolled.show()[0]?.name,'magnolia');
}
console.log('PASS seasonal swaps, static and wide lenses, close-ups, obstruction, height, indoor and quality caps');
