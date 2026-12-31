// node tests/avatar_motion.cjs
// Measure the bones used to draw the student. No access to the gesture,
// breathing or weight transfer clocks.
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path');
const T=require('../assets/three.min.js');
const source=['student_mesh','avatar'].map(n=>readFileSync(join(__dirname,'..','src',n+'.js'),'utf8')).join('\n');
let still=false;
const {buildAvatars,packWardrobe}=Function('THREE','reduceMotion',source+
  '\nreturn {buildAvatars,packWardrobe}')(T,()=>still);
const actor={id:'self',x:0,y:0,z:0,yaw:0,color:0,room:'',extra:0};
const cast=buildAvatars({floor:()=>0,add(){},tick(){}});
const sides=[-1,1];
let time=0,count=0;
function reset(face,outfit,height,bag=1){
  cast.update([],time);
  const code=outfit===8?1:outfit===9?7:outfit;
  const look=face|(height<<10)|(code<<13)|(bag<<16);
  Object.assign(actor,{x:0,y:0,z:0},packWardrobe({look,extra:0,summer:outfit>7}));
  time=0;
}
function pose(action='idle',dt=1/60,speed=0){
  actor.flying=action==='fly';actor.action=actor.flying?'idle':action;
  actor.z+=speed*dt;
  cast.update([actor],time+=dt,dt);
  cast.root.updateMatrixWorld(true);
  const mesh=cast.actor(actor.id).getObjectByName('body'),rig=mesh.skeleton;
  const bone=name=>rig.getBoneByName(name);
  const at=(name,x=0,y=0,z=0)=>new T.Vector3(x,y,z).applyMatrix4(bone(name).matrixWorld).sub(actor);
  rig.update();
  assert(rig.boneMatrices.every(Number.isFinite),'invalid pose '+action);
  count++;
  const limbs=sides.map(u=>{
    const shoulder=bone('衣袖'+u),elbow=bone('小臂'+u),palm=bone('手'+u);
    const hip=at('大腿'+u),knee=at('小腿'+u),shoe=at('鞋'+u);
    return {hip,knee,shoe,shoulder:at('衣袖'+u),hand:at('手'+u),roll:palm.quaternion.clone(),
      upper:shoulder.position.distanceTo(elbow.position),lower:elbow.position.distanceTo(palm.position),
      bend:180-hip.clone().sub(knee).angleTo(shoe.clone().sub(knee))*180/Math.PI};
  });
  return {limbs,head:at('脑袋'),at};
}

// The relaxed knee should stay slightly ahead of the supporting knee.
// Inhaling must not unplant either shoe or force the knees straight.
for(let face=0;face<4;face++)for(let outfit=0;outfit<10;outfit++){
  reset(face,outfit,[1,0,7][outfit%3]);
  const first=pose();
  for(let i=0;i<96;i++){
    const {limbs,head}=pose('idle',.125),[a,b]=limbs;
    const hip=b.hip.y-a.hip.y,shoulder=b.shoulder.y-a.shoulder.y;
    assert(hip*shoulder<0&&Math.abs(hip)<.026,'shoulders should balance hips');
    const [support,free]=hip<0?[a,b]:[b,a];
    assert(support.bend>1&&free.bend>support.bend+3&&free.bend<20,'resting knees');
    assert(Math.abs(head.y-first.head.y)<.025,'exaggerated breathing');
    for(const [j,l] of limbs.entries()){
      assert(l.shoe.distanceTo(first.limbs[j].shoe)<.0001,'unplanted resting foot');
      assert(Math.abs(l.bend-first.limbs[j].bend)<2,'breathing through knees');
      assert(sides[j]*(l.hand.x-l.hip.x)>.087,'hand in thigh');
      assert(l.hand.y>l.knee.y+.18&&l.hand.y<l.hip.y,'resting hand position');
    }
  }
}

// Starts, reversals and interruption before a prop has reached its final
// position. Distances are player-relative and measured in real metres.
const sequence=[['idle',.5],['jump',.79],['idle',.6],['crouch',.5],['idle',.4],
  ['cheer',.5],['heart',.2],['photo',.8],['crouch',.16],['wave',.73],['sit',.74],
  ['idle',.6],['fly',.72],['fly',.57,27],['idle',.9],['heart',.6],['idle',.6]];
for(const hz of [22,60,120])for(const height of [1,0,7])for(const face of [0,1]){
  reset(face,face?7:0,height,face?1:0);
  let last=pose(),apex=0,landing=Infinity,baseline=last.head.y,previous;
  for(const [action,seconds,v] of sequence){
    for(let k=0;k<Math.round(hz*seconds);k++){
      const now=pose(action,1/hz,v);
      assert(now.head.distanceTo(last.head)*hz<5.2,action+' head jumped');
      if(previous==='jump'&&k<hz*.26)landing=Math.min(landing,now.head.y);
      for(let j=0;j<2;j++){
        const p=last.limbs[j],q=now.limbs[j];
        assert(q.upper>.222&&q.upper<.30&&q.lower>.214&&q.lower<.26,action+' arm length');
        assert(q.hand.distanceTo(p.hand)*hz<10.6,action+' wrist jumped');
        assert(q.roll.angleTo(p.roll)*hz<37,action+' palm flipped');
        assert(q.knee.distanceTo(p.knee)*hz<6.5,action+' knee jumped');
        assert(q.shoe.distanceTo(p.shoe)*hz<6.2,action+' ankle jumped');
        if(action==='jump')apex=Math.max(apex,q.hand.y-now.head.y);
        if(action==='photo'&&k>hz*.49){
          const grip=now.at('相机',.129*sides[j],0,.002);
          assert(q.hand.distanceTo(grip)<.001,'missed camera');
        }
      }
      last=now;
    }
    if(previous==='jump')assert(Math.abs(last.head.y-baseline)<.018,'failed to recover from landing');
    previous=action;
  }
  assert(apex>.13&&baseline-landing>.02,'missing lift or landing');
}

// Measure after the torso's height and breathing scales. Lengths in
// local space alone miss a forearm shortening as it turns horizontal.
for(const face of [0,1])for(const outfit of [0,1,2,4,6,7,8,9])for(const bag of [0,3]){
  reset(face,outfit,bag?1:7,bag);
  time=3.78;
  const first=pose(),elbow=first.at('小臂-1');
  const upper=elbow.distanceTo(first.limbs[0].shoulder);
  const lower=elbow.distanceTo(first.limbs[0].hand);
  let raised=false;
  for(let frame=0;frame<120;frame++){
    const step=pose('idle',1/30),joint=step.at('小臂-1');
    const {hand,shoulder}=step.limbs[0];
    assert(Math.abs(joint.distanceTo(shoulder)/upper-1)<.015,'upper arm stretched while reaching');
    assert(Math.abs(joint.distanceTo(hand)/lower-1)<.015,'forearm shortened while reaching');
    if(hand.y>shoulder.y-.15)raised=true;
  }
  assert(raised,'strap was not reached');
}

// Interrupt a shoulder-strap adjustment. A brief stop should let the
// hand settle at the hip instead of restarting the reach midway through.
for(const hz of [30,60,120,240])for(const change of ['remove','walk','photo']){
  reset(0,0,0,0);
  time=change==='photo'?7:5.38;
  let last=pose('idle',1/hz);
  if(change!=='photo')assert(last.limbs[0].hand.y>1.1,'missed strap setup');
  if(change==='remove')actor.look|=1<<16;
  for(let j=0;j<hz*1.14;j++){
    const action=change!=='remove'&&j<hz*.61?change:'idle';
    const now=pose(action,1/hz,action==='walk'?1.48:0);
    for(const [i,l] of now.limbs.entries()){
      const prev=last.limbs[i];
      assert(l.hand.distanceTo(prev.hand)*hz<5,change+' interrupted wrist');
      assert(l.roll.angleTo(prev.roll)*hz<20,change+' wrist reversed');
      if(change==='photo'){
        const forearm=l.hand.clone().sub(now.at('小臂'+sides[i]));
        const palm=now.at('手'+sides[i],0,-.075).sub(l.hand);
        assert(forearm.angleTo(palm)<.97,'bent wrist while lowering camera');
      }
    }
    last=now;
  }
  assert(last.limbs[0].hand.y<last.limbs[0].hip.y,'hand raised again after interruption');
}

// A remote update can change speed in a single frame. The arms must
// still enter and leave the bent-elbow running pose progressively.
for(const hz of [30,60,120]){
  reset(1,7,1);
  let last=pose();
  for(const speed of [1.36,9.8,1.35,8.6,1.48]){
    const action=speed>2?'run':'walk';
    for(let j=0;j<hz*.51;j++){
      const now=pose(action,1/hz,speed);
      for(const [i,l] of now.limbs.entries())
        assert(l.roll.angleTo(last.limbs[i].roll)*hz<31,'abrupt sprint posture');
      last=now;
    }
  }
}

// A peer may arrive partway through a stride. A paused update must not
// advance an interrupted gesture, and reduced motion shows the final pose.
const preview=buildAvatars({},null,true);
for(const height of [1,0,7]){
  preview.update([]);
  preview.update([{...actor,look:(height<<10)|(1<<16),flying:false,action:'walk'}],.87,1/60);
  preview.root.updateMatrixWorld(true);
  const rig=preview.actor(actor.id).getObjectByName('body').skeleton;
  rig.update();
  assert(rig.boneMatrices.every(Number.isFinite),'invalid first frame in moving preview');
}
reset(2,7,7);
pose('walk',0);
pose('walk',1/60,1.3);
const hold=pose('cheer',1/30);
for(const [i,l] of pose('cheer',0).limbs.entries())
  assert(l.hand.distanceTo(hold.limbs[i].hand)<1e-7,'paused gesture moved');
still=true;
const fixed=pose('photo');
for(const [i,l] of pose('photo',.1).limbs.entries()){
  assert(l.hand.distanceTo(fixed.limbs[i].hand)<1e-6,'motion despite reduced setting');
  assert(l.hand.distanceTo(fixed.at('相机',.129*sides[i],0,.002))<.001,'missing reduced pose');
}
console.log('Standing posture, anatomy, dynamic gestures and interrupted transitions',count,'frames');
