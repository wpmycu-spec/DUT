// node tests/avatar_passes.cjs. A mirror, shadow and display pass may share
// a single animation step. Compare the actual texture with Three's reference.
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path');
const T=require('../assets/three.min.js');
const source=['student_mesh','avatar'].map(k=>readFileSync(join(__dirname,'../src',k+'.js'),'utf8')).join('\n');
const build=Function('THREE','quality','activeScene',source+'\nreturn buildAvatars')(T,2,'walk');
const scene=new T.Scene(),camera=new T.PerspectiveCamera(61,16/9,.04,900),ticks=[];
scene.matrixAutoUpdate=false;
const crowd=build({add:m=>scene.add(m),tick:f=>ticks.push(f),floor:()=>0});
const people=Array.from({length:36},(_,i)=>({id:'p'+i,room:'',color:i%32,extra:i%4,
 look:(92575+i*542657)&0x7fffff,x:i%6-2.5,z:-3-4*Math.floor(i/6),y:0,yaw:0,action:'idle'}));
const reference=new T.Skeleton(),identity=new T.Matrix4();
let samples=0,serial=0;
const textures=new Map();
function draw(list,changed){
 scene.updateMatrixWorld();
 for(const p of list){
  const actor=crowd.actor(p.id),body=actor.getObjectByName('body'),rig=body.skeleton;
  assert(body.visible&&actor.visible);
  if(!rig.boneTexture)rig.computeBoneTexture();
  const version=rig.boneTexture.version;
  rig.update();
  assert.equal(rig.boneTexture.version,version+Number(changed));
  if(changed)textures.set(rig,rig.boneTexture.version);
  else assert.equal(textures.get(rig),rig.boneTexture.version);
  reference.bones=rig.bones;reference.boneInverses=rig.boneInverses;
  reference.boneMatrices=new Float32Array(rig.boneMatrices.length);
  reference.update();
  assert.equal(rig.boneMatrices,rig.boneTexture.image.data);
  for(let j=0;j<reference.boneMatrices.length;j++)
    assert(rig.boneMatrices[j]===reference.boneMatrices[j],'world transform mismatch');
  actor.traverseVisible(o=>{
   if(!o.isSkinnedMesh)return;
   assert.equal(o.skeleton,rig);assert(o.bindMatrix.equals(identity));
   o.skeleton.update();assert.equal(rig.boneTexture.version,textures.get(rig));
  });
  samples++;
 }
}
function frame(list,eye){
 const t=++serial/60;
 camera.position.set(0,1.6,eye);
 for(const tick of ticks)tick(t,1/60,{camera,night:serial%2,person:{}});
 for(const [i,p] of list.entries()){
  p.action=['walk','wave','run','bike','heart','photo','idle'][(serial+i)%7];
  p.x+=.017;p.yaw+=.03;
 }
 crowd.update(list,t,1/60);
 draw(list,true);draw(list,false);draw(list,false);
}
frame(people,65);frame(people,0);
const p=people[0],obj=crowd.actor(p.id),rig=obj.getObjectByName('body').skeleton;
const before=rig.boneMatrices.slice();
scene.position.x=1;scene.updateMatrix();
draw(people,true);assert.notDeepEqual(rig.boneMatrices,before);draw(people,false);
scene.updateMatrixWorld(true);draw(people,true);
frame([],0);assert.equal(crowd.root.children.length,1);
frame(people.slice(0,4),0);
for(let i=0;i<5;i++){p.look=(i*1495341)&0x7fffff;frame(people,i-2)}
console.log('PASS mirror and display share one bone upload per pose, including forced transforms, LOD, outfits and pool reuse',samples);
