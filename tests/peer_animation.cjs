// node tests/peer_animation.cjs — use real models and a deterministic join clock.
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path');
const T=require('../assets/three.min.js');
const avatar=readFileSync(join(__dirname,'../src/avatar.js'),'utf8');
const {loadCharacters}=require('./character_fixture.cjs');
function uniforms(mat){
 const shader={...T.ShaderLib.basic,uniforms:{}};
 mat.onBeforeCompile(shader);
 return shader.uniforms;
}
async function test(){
 const cast=await loadCharacters(),mode={},ctx={indoor:'',night:0,person:{},mirrorWater:null};
 const ticks=[],traffic={players:[]},scene=new T.Scene(),camera=new T.PerspectiveCamera(60,16/9,.18,900);
 let queries=0,clock=0,expense=0,frame=0,reduced=false;
 const {buildAvatars:build,campusJoints}=Function('CampusCast','THREE','mode','mirrorTarget','performance','reduceMotion',avatar+'\nreturn {buildAvatars,campusJoints}')(
  cast,T,mode,()=>{queries++;return ctx.mirrorWater},{now:()=>clock+=expense},()=>reduced);
 // The same nearby walker should have identical foot placement even
 // when first seen far away, with only a simplified sole available.
 function approaching(distance){
  const local=[],stage=new T.Scene();
  const group=build({floor:()=>0,add:o=>stage.add(o),tick:f=>local.push(f)});
  const peer={id:'buddy',room:'read',x:0,y:0,yaw:0,action:'walk',costume:'graduate',
   character:'yuning',look:cast.get('yuning').look,color:0};
  const result=[];
  for(let i=0;i<=28;i++){
   peer.z=i*3/60;
   camera.position.set(0,1.5,peer.z+(i?4:distance));camera.updateMatrixWorld();
   group.update([peer],i/60,1/60,camera);
   for(const tick of local)tick(i/60,1/60,{...ctx,camera,indoor:'read'});
   stage.updateMatrixWorld();
   const skin=group.actor(peer.id).getObjectByName('alumna');
   if(!i)result.push(skin.geometry.index.count);
   else for(const id of ['ShoeL','ShoeR'])
    result.push(skin.skeleton.getBoneByName(id).matrixWorld.toArray());
  }
  group.update([],1,1/60,camera);
  return result;
 }
 const [nearSize,...direct]=approaching(4),[farSize,...promoted]=approaching(80);
 assert(farSize<nearSize);
 assert.deepEqual(promoted,direct,'near shoes kept distant contact geometry');
 const crowd=build({traffic,floor:()=>0,add:o=>scene.add(o),tick:f=>ticks.push(f)});
 ctx.camera=camera;
 camera.position.set(5010,1.6,24);
 const peers=Array.from({length:49},(_,i)=>({
  id:'p'+i,room:'read',color:i%6,look:cast.residents[i%3].look,
  x:5010+(i%7-3)*1.2,y:0,z:24-10-5*(i/7|0),yaw:.05*i,action:'walk'
 }));
 const self={...peers[0],x:5010,z:22,id:'self'};
 const all=[...peers].reverse().concat(self);
 const skin=p=>crowd.actor(p.id).children.find(o=>o.userData.campusCast).children[0];
 const batches=()=>crowd.root.children.filter(o=>o.isInstancedMesh&&o.material.userData.campusCast&&o.visible);
 function draw(list=all,dt=1/60){
  camera.updateMatrixWorld();
  const t=++frame/60,water=crowd.update(list,t,dt,camera);
  assert.deepEqual(traffic.players,list);
  for(const tick of ticks)tick(t,dt,ctx);
  scene.updateMatrixWorld();
  return water;
 }
 // Joining a busy room must not block the local camera or the traffic
 // roster. A distant arrival that leaves during decode must never appear.
 expense=6;draw();
 assert(crowd.actor('self').visible);
 assert(crowd.actor('p3').visible);
 assert.equal(peers.filter(p=>crowd.actor(p.id)?.visible).length,1);
 assert.equal(crowd.top('p48'),undefined);
 const replacement={...peers[48],id:'late',z:22,x:5011};
 draw([replacement,...all.slice(1)]);
 assert(crowd.actor('late').visible);
 assert.equal(crowd.actor('p48'),undefined);
 expense=0;
 draw();
 assert.equal(peers.filter(p=>crowd.actor(p.id)?.visible).length,13);
 for(let i=0;i<3;i++)draw();
 assert.equal(crowd.actor('late'),undefined);
 for(const p of all)assert(Number.isFinite(crowd.top(p.id)));
 // Read back every matrix and joint offset in the interleaved stream.
 // A batch can combine gestures but must not share their blink or drape.
 const matrix=new T.Matrix4();
 function checkRows(){
  const groups=batches();
  assert(groups.length>1);
  assert(skin(self).visible);
  let atlas,stream,total=0;
  const expected=new Map();
  for(const p of peers)if(!skin(p).visible)expected.set(p.x+','+p.z,p);
  for(const mesh of groups){
   const u=uniforms(mesh.material);
   atlas??=u.boneTexture.value;
   assert.equal(u.boneTexture.value,atlas);
   const attr=mesh.instanceColor;
   stream??=attr.data;
   assert.equal(stream,attr.data);
   assert.equal(mesh.instanceMatrix.data,stream);
   assert(Number.isFinite(mesh.boundingSphere.radius));
   for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,matrix);
    const e=matrix.elements;
    const x=Math.round((mesh.position.x+e[12])*10)/10,z=mesh.position.z+e[14];
    const k=x+','+z,p=expected.get(k);
    assert(p,'missing or repeated instance '+k);
    expected.delete(k);
    const body=skin(p),rig=body.skeleton,face=uniforms(body.material);
    assert.equal(mesh.geometry,body.geometry);
    assert.equal(attr.getY(i),Math.fround(face.castFace.value.y));
    assert.equal(attr.getZ(i),Math.fround(face.castDrape.value));
    if(!rig.boneTexture)rig.computeBoneTexture();
    const start=attr.getX(i)*12,bytes=rig.boneTexture.image.data;
    assert.equal(start,total);
    assert.deepEqual(atlas.image.data.subarray(start,start+bytes.length),bytes);
    total+=bytes.length;
   }
  }
  assert.equal(expected.size,0);
  assert(total>0&&total<=atlas.image.data.length);
  return atlas;
 }
 const old=checkRows(),v=old.version;
 for(const tick of ticks)tick(frame/60,0,ctx);
 assert.equal(old.version,v,'same pose uploaded for a second pass');
 const picked=skin(peers[3]),rig=picked.skeleton;
 assert(Object.getOwnPropertyDescriptor(rig,'bones').get,'rendering allocated detached bone objects');
 const skull=rig.getBoneByName('Skull'),before=skull.getWorldPosition(new T.Vector3());
 assert(skull.isBone&&Number.isFinite(picked.getVertexPosition(0,new T.Vector3()).length()));
 let releases=0;
 old.addEventListener('dispose',()=>releases++);
 campusJoints.release(scene);
 assert.equal(releases,1,'one shared palette must be released exactly once');
 assert.equal(rig.boneTexture,null);
 draw();checkRows();
 for(const [i,p] of peers.entries())p.action=['run','bike','heart','sit','walk'][i%5];
 for(let i=0;i<20;i++)draw();
 checkRows();
 assert.equal(skull,rig.getBoneByName('Skull'));
 assert(skull.getWorldPosition(new T.Vector3()).distanceTo(before)>.001,'picked joint stopped following the pose');
 ctx.mirrorWater={y:-2};draw();
 assert.equal(batches().length,0);
 assert(all.every(p=>skin(p).visible));
 ctx.mirrorWater=null;mode.kind='camera';draw();assert.equal(batches().length,0);
 mode.kind=null;
 // Count real skeleton updates for still, moving and offscreen peers.
 const near=peers[3],far=peers[45];
 for(const p of all)p.action='idle';
 for(let i=0;i<110;i++)draw();
 function version(p){
  const rig=skin(p).skeleton;rig.update();
  if(!rig.boneTexture)rig.computeBoneTexture();
  return rig.boneTexture.version;
 }
 function count(advance=()=>{}){
  const list=[self,near,far],before=list.map(version);
  for(let i=0;i<60;i++){advance();draw();list.forEach(version)}
  return list.map((p,i)=>version(p)-before[i]);
 }
 const shadows=crowd.root.getObjectByName('同学脚下的影子');
 const n=shadows.count;
 assert.deepEqual(count(),[60,30,15]);
 assert.equal(shadows.count,n);
 assert.deepEqual(count(()=>{far.x+=.001}),[60,30,60]);
 far.action='run';camera.rotation.y=Math.PI;draw();
 queries=0;
 const hidden=count(()=>{far.z-=.01});
 assert(queries===60&&hidden[2]>=11&&hidden[2]<=13);
 assert.equal(crowd.actor(far.id).position.z,far.z);
 const last=version(far);
 camera.rotation.y=0;draw();
 assert.equal(version(far),last+1,'camera cut kept a stale pose');
 ctx.mirrorWater={y:0};camera.rotation.y=Math.PI;
 assert.equal(draw(),ctx.mirrorWater);
 assert.deepEqual(count(),[60,30,60]);
 camera.rotation.y=0;ctx.mirrorWater=null;
 // The frame preference can change without a new network sample.
 // A paused reader still reacts on the very next packet.
 reduced=true;
 for(const p of peers)p.action='sit';
 for(let i=0;i<210;i++)draw();
 assert.deepEqual(count(),[60,0,0]);
 const stopped=version(far);
 far.studying=true;draw();assert.equal(version(far),stopped+1);
 far.studying=false;reduced=false;draw();
 assert.equal(version(far),stopped+2);
 for(const p of all)p.action='run';
 draw();const group=batches()[0];
 const palette=uniforms(group.material).boneTexture.value;
 let freed=0;
 for(const item of [group,group.material,palette])item.addEventListener('dispose',()=>freed++);
 draw([]);
 assert.equal(freed,3);
 assert.equal(crowd.root.children.length,1);
 // Multi-view captures request every character immediately, even on a cut.
 mode.kind='camera';draw(all,0);
 assert(all.every(p=>crowd.actor(p.id)?.visible&&skin(p).visible));
 console.log('PASS 50 actors, cold admission, shared palette, wake-up and mirror fallback');
}
test().catch(e=>{console.error(e);process.exitCode=1});
