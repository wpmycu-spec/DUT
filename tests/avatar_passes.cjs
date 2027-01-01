// node tests/avatar_passes.cjs. A mirror, shadow and display pass may share
// a single animation step. Compare the actual texture with Three's reference.
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path');
const T=require('../assets/three.min.js');
const source=readFileSync(join(__dirname,'../src/avatar.js'),'utf8');
async function checkPasses(){
const cast=await require('./character_fixture.cjs').loadCharacters();
const build=Function('CampusCast','THREE','quality','activeScene',source+'\nreturn buildAvatars')(cast,T,2,'walk');
const scene=new T.Scene(),camera=new T.PerspectiveCamera(61,16/9,.04,900),ticks=[];
scene.matrixAutoUpdate=false;
const crowd=build({add:m=>scene.add(m),tick:f=>ticks.push(f),floor:()=>0});
const people=Array.from({length:36},(_,i)=>({id:'p'+i,room:'',color:i%32,extra:i%4,
 look:(92575+i*542657)&0x7fffff,x:i%6-2.5,z:-3-4*Math.floor(i/6),y:0,yaw:0,action:'idle'}));
const reference=new T.Skeleton(),identity=new T.Matrix4();
let samples=0,serial=0;
const textures=new Map(),highest=new WeakMap(),strides=new Set();
function highestJoint(g){
 if(!highest.has(g)){
  const {skinIndex,skinWeight}=g.attributes,index=skinIndex.array;
  assert.equal(skinIndex.itemSize,skinWeight.itemSize);
  strides.add(skinIndex.itemSize);
  const w=new T.Vector4(),joint=new T.Vector4();
  for(let i=0;i<skinIndex.count;i++){
   w.fromBufferAttribute(skinWeight,i);joint.fromBufferAttribute(skinIndex,i);
   assert(Math.abs(w.manhattanLength()-1)<1e-6,'lost a skin weight');
   for(let j=skinIndex.itemSize;j<4;j++){
    assert.equal(w.getComponent(j),0);
    assert.equal(joint.getComponent(j),0);
   }
  }
  let k=0;
  for(let i=0;i<index.length;i++)k=Math.max(k,index[i]);
  highest.set(g,k);
 }
 return highest.get(g);
}
const figure=obj=>obj.children.find(o=>o.userData.campusCast).children[0];
function draw(list,changed,worldOnly=false){
 scene.updateMatrixWorld();
 for(const p of list){
  const actor=crowd.actor(p.id),body=figure(actor);
  assert(body.visible&&actor.visible);
  assert.equal(body.name,cast.forLook(p.look).key);
  const checked=new Set();
  actor.traverseVisible(mesh=>{
  if(!mesh.isSkinnedMesh)return;
  const rig=mesh.skeleton;
  assert(mesh.bindMatrix.equals(identity));
  assert(highestJoint(mesh.geometry)<rig.bones.length,'missing joint for '+mesh.name+' during '+p.action);
  if(checked.has(rig)){
    rig.update();
    assert.equal(rig.boneTexture.version,textures.get(rig));
    return;
  }
  checked.add(rig);
  // A world translation changes props bound in world space. The new
  // actor-space skin must keep its original pose and reuse its upload.
  const dirty=changed&&(!worldOnly||mesh.bindMode!=='detached');
  if(!rig.boneTexture)rig.computeBoneTexture();
  const {width,height}=rig.boneTexture.image;
  assert.equal(width,3);assert.equal(height,rig.bones.length);
  assert.equal(rig.boneMatrices.length,16*height);
  const version=rig.boneTexture.version;
  rig.update();
  assert.equal(rig.boneTexture.version,version+Number(dirty));
  if(dirty)textures.set(rig,rig.boneTexture.version);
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
  });
  assert(checked.has(body.skeleton));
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
const p=people[0],obj=crowd.actor(p.id),rig=figure(obj).skeleton;
const before=rig.boneMatrices.slice();
scene.position.x=1;scene.updateMatrix();
draw(people,true,true);assert.deepEqual(rig.boneMatrices,before);draw(people,false);
scene.updateMatrixWorld(true);draw(people,true,true);
frame([],0);assert.equal(crowd.root.children.length,1);
frame(people.slice(0,4),0);
for(let i=0;i<5;i++){p.look=(i*1495341)&0x7fffff;frame(people,i-2)}
for(const width of [1,4])assert(strides.has(width),'missing skin stride '+width);
console.log('PASS mirror and display share one bone upload per pose, including forced transforms, LOD, outfits and pool reuse',samples);

// All LODs of a wearer share one bone texture. A character swap
// must release that texture, even if the new skeleton has the same size.
const row=[p],shadow=crowd.root.getObjectByName('同学脚下的影子').instanceMatrix;
p.look=cast.get('qinghe').look;
function pose(action,z,steps){
 p.action=action;camera.position.set(0,1.6,z);
 for(let i=0;i<steps;i++){
  const t=++serial/30;
  for(const tick of ticks)tick(t,1/30,{camera,night:0,person:{}});
  crowd.update(row,t,1/30);
 }
 draw(row,true);draw(row,false);
 return figure(crowd.actor(p.id));
}
const body=pose('run',0,6),close=body.skeleton.boneTexture;
let disposed=0;
close.addEventListener('dispose',()=>disposed++);
const counts=[body.geometry.index.count];
for(const d of [13,31,65]){
 assert.equal(pose('walk',d,8),body);
 counts.push(body.geometry.index.count);
 assert.equal(body.skeleton.boneTexture,close);
 assert(counts.at(-1)<counts.at(-2),'did not switch mesh at '+d);
}
assert.equal(pose('idle',0,2).geometry.index.count,counts[0]);
assert.equal(pose('idle',65,100).skeleton.boneTexture,close);
const version=shadow.version;
assert.equal(pose('idle',65,2),body);
assert.equal(shadow.version,version,'stationary contact shadow uploaded again');
p.x+=1;pose('idle',65,1);
assert(shadow.version>version);
// Prop palettes exclude the CPU-only guides. Check each vertex against
// its named controller, including expansion and reactivation after retirement.
function propRig(name,labels,rows){
 const actor=crowd.actor(p.id),mesh=actor.getObjectByName(name);
 assert(mesh.visible);
 const {bones,boneTexture}=mesh.skeleton,index=mesh.geometry.attributes.skinIndex;
 assert.equal(boneTexture.image.height,rows);
 const used=new Set();
 for(let i=0;i<index.count;i++)used.add(bones[index.getX(i)]);
 assert.equal(used.size,labels.length);
 for(const label of labels)assert(used.has(actor.getObjectByName(label)),name+' lost '+label);
 return mesh.skeleton;
}
pose('heart',0,15);
const props=propRig('heart',['爱心'],5);
pose('photo',0,27);assert.equal(propRig('photo',['相机','闪光'],5),props);
p.costume='fresh';pose('idle',0,2);delete p.costume;
assert.equal(propRig('letter',['录取通知书'],5),props);
assert.equal(pose('bike',0,3).skeleton.boneTexture,close);
assert.equal(propRig('bike',['自行车架','转向柱','前轮','后轮','曲柄','车座','左踏板','右踏板'],13),props);
pose('idle',0,100);assert.equal(props.boneTexture,null);
pose('cheer',0,18);assert.equal(propRig('cheer',['加油'],5),props);
assert.equal(pose('wave',0,15).skeleton.boneTexture,close);
assert.equal(disposed,0);
p.look=cast.get('wenyu').look;
assert.notEqual(pose('walk',0,1).skeleton.boneTexture,close);
assert.equal(disposed,1);
console.log('PASS all four LODs share pose storage, retired textures freed and stationary shadows cached');
// A planted shoe or parked bike may reuse the complete static terrain
// solution. Check deck and garment changes, motion and reduced motion.
{
 let calls=0,still=false;
 const ground=(x,z,y)=>{calls++;return (y>2?4:0)+.031*z+.016*x};
 const make=Function('CampusCast','THREE','floorAt','reduceMotion',source+'\nreturn buildAvatars')(cast,T,ground,()=>still);
 const crew=make({floor:ground,add(){},tick(){}});
 const local={id:'self',x:0,y:0,z:0,yaw:0,look:0,color:0,room:'',action:'idle'};
 let t=0;
 function advance(n=1){
  calls=0;
  for(let i=0;i<n;i++)crew.update([local],t+=1/30,1/30);
  crew.root.updateMatrixWorld(true);
  return calls;
 }
 assert(advance()>100);
 assert.equal(advance(30),0,'probed the same footprint twice');
 local.y=4;
 assert(advance()>100,'reused footprint on another deck');
 const who=crew.actor('self'),model=figure(who);
 assert.equal(model.name,'qinghe');
 local.look=cast.get('zhixia').look;
 advance();
 assert(!model.parent?.parent,'old wearer retained in the scene');
 const wearer=figure(who);
 assert.equal(wearer.name,'zhixia');
 assert.equal(who.children.filter(o=>o.userData.campusCast).length,1);
 const tail=wearer.skeleton.bones.find(b=>b.name==='Tips');
 assert(tail);
 const turns=[];
 local.action='run';
 for(let i=0;i<48;i++){
  local.x+=.15;advance();
  turns.push(tail.matrixWorld.elements[14]);
 }
 assert(Math.max(...turns)-Math.min(...turns)>.001,'hair tip stayed rigid');
 still=true;local.action='idle';advance(20);
 const freeze=tail.matrixWorld.clone();
 advance(20);
 // Allow 0.1 mm of damping left over from the run at this point.
 assert(tail.matrixWorld.elements.every((x,i)=>Math.abs(x-freeze.elements[i])<.0001),
   'idle hair moving with reduced motion');
 local.action='bike';
 assert(advance()>=44);
 assert.equal(advance(30),0,'probed the same tyre patches twice');
 local.yaw+=.04;
 assert(advance()>=44,'ignored steering motion');
 assert(advance()>=44,'stopped fitting before the fork settled');
 advance(58);
 assert.equal(advance(30),0,'fork settling kept the parked bicycle probing terrain');
 local.z+=.12;local.yaw+=.24;
 assert(advance()>=44,'ignored a moving turn');
 assert(advance()>=44,'stopped fitting before the bank settled');
 advance(58);
 assert.equal(advance(30),0,'bank settling kept the parked bicycle probing terrain');
 local.y=0;
 assert(advance()>=44,'reused tyre contacts on another deck');
 local.x+=1e-7;
 assert(advance()>=44,'ignored a change in tyre position');
 console.log('PASS hair physics and reduced motion, stationary feet and wheel support');

 // Crossing two metres in one display frame is normal on a fast bike.
 // Compare the wheel and pedal phase on the same straight at each rate.
 local.room='test';local.yaw=0;
 for(const speed of [15.8,-15.8,15.8*1.21]){
  let reference;
  for(const hz of [144,60,10,8,7]){
   crew.update([],t);local.z=0;crew.update([local],t,.01);
   for(let i=0;i<hz;i++){
    local.z+=speed/hz;
    crew.update([local],t+=1/hz,1/hz);
   }
   const rider=crew.actor('self'),turn=name=>rider.getObjectByName(name).rotation.x;
   const angle=turn('后轮'),crank=turn('曲柄');
   assert(Math.abs(angle-speed/.317%(2*Math.PI))<1e-6,'lost wheel travel at '+hz);
   reference??=crank;
   assert(Math.abs(crank-reference)<1e-6,'pedalling cadence changed at '+hz);
   local.z+=50;crew.update([local],t+=1/hz,1/hz);
   assert.equal(turn('后轮'),angle,'teleport turned the wheels');
  }
 }
 console.log('PASS downhill, forward and reversing wheel travel at 7–144 Hz');
}
}
checkPasses().catch(e=>{console.error(e);process.exitCode=1});
