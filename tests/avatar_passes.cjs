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
const textures=new Map(),highest=new WeakMap();
function highestJoint(g){
 if(!highest.has(g)){
  const index=g.attributes.skinIndex.array;
  let k=0;
  for(let i=0;i<index.length;i++)k=Math.max(k,index[i]);
  highest.set(g,k);
 }
 return highest.get(g);
}
function draw(list,changed){
 scene.updateMatrixWorld();
 for(const p of list){
  const actor=crowd.actor(p.id),body=actor.getObjectByName('body'),rig=body.skeleton;
  assert(body.visible&&actor.visible);
  if(!rig.boneTexture)rig.computeBoneTexture();
  const {width,height}=rig.boneTexture.image;
  assert.equal(width,3);assert.equal(height,rig.bones.length);
  assert.equal(rig.boneMatrices.length,16*height);
  const version=rig.boneTexture.version;
  rig.update();
  assert.equal(rig.boneTexture.version,version+Number(changed));
  if(changed)textures.set(rig,rig.boneTexture.version);
  else assert.equal(textures.get(rig),rig.boneTexture.version);
  reference.bones=rig.bones;reference.boneInverses=rig.boneInverses;
  reference.boneMatrices=new Float32Array(rig.boneMatrices.length);
  reference.update();
  const gpu=rig.boneTexture.image.data;
  assert.equal(gpu.length,12*height);
  for(let i=0;i<height;i++){
    const base=16*i;
    for(let j=0;j<3;j++){
      const texel=12*i+4*j;
      for(let k=0;k<3;k++)assert.equal(gpu[texel+k],reference.boneMatrices[base+4*j+k]);
      assert.equal(gpu[texel+3],reference.boneMatrices[base+12+j]);
      assert.equal(reference.boneMatrices[base+4*j+3],0);
    }
    assert.equal(reference.boneMatrices[base+15],1);
  }
  for(let j=0;j<reference.boneMatrices.length;j++)
    assert(rig.boneMatrices[j]===reference.boneMatrices[j],'world transform mismatch');
  actor.traverseVisible(o=>{
   if(!o.isSkinnedMesh)return;
   assert.equal(o.skeleton,rig);assert(o.bindMatrix.equals(identity));
   assert(highestJoint(o.geometry)<height,'missing joint for '+o.name+' during '+p.action);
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

// Walk away long enough to retire the hand and knee joints. A brief
// reversal must reuse the old storage. Re-enter on a bicycle, then wave.
const row=[p],body=crowd.actor(p.id).getObjectByName('body'),skeleton=body.skeleton;
const shadow=crowd.root.getObjectByName('同学脚下的影子').instanceMatrix;
function pose(action,z,steps){
 p.look=(7<<13)|(1<<16)|2;
 p.action=action;camera.position.set(0,1.6,z);
 for(let i=0;i<steps;i++){
  const t=++serial/30;
  for(const tick of ticks)tick(t,1/30,{camera,night:0,person:{}});
  crowd.update(row,t,1/30);
 }
 draw(row,true);draw(row,false);
 assert.equal(body.skeleton,skeleton);
 return skeleton.boneTexture;
}
const close=pose('run',0,6);
let disposed=0;
close.addEventListener('dispose',()=>disposed++);
assert.equal(pose('walk',65,8),close);
assert.equal(pose('idle',0,2),close);
const away=pose('idle',65,100);
assert.equal(disposed,1);assert(away.image.height<close.image.height);
const version=shadow.version;
assert.equal(pose('idle',65,2),away);
assert.equal(shadow.version,version,'stationary contact shadow uploaded again');
p.x+=1;pose('idle',65,1);
assert(shadow.version>version);
const riding=pose('bike',0,3);
assert(riding.image.height>away.image.height);
assert.equal(pose('wave',0,15),riding);
console.log('PASS compact bone texture grows and retires safely, stationary shadows stay resident');
