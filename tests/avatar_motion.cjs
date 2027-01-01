// node tests/avatar_motion.cjs
// Measure the detached joints that deform the campus skin. Never sample
// internal animation clocks or the proxy axes that only pose a held prop.
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path');
const T=require('../assets/three.min.js');
async function check(CampusCast){
let still=false;
const source=readFileSync(join(__dirname,'../src/avatar.js'),'utf8');
const {buildAvatars,studentModelScale}=Function('THREE','reduceMotion','CampusCast',source+
  '\nreturn {buildAvatars,studentModelScale}')(T,()=>still,CampusCast);
const actor={id:'self',x:0,y:0,z:0,yaw:0,color:0,room:'',extra:0};
const cast=buildAvatars({floor:()=>0,add(){},tick(){}});
const sides=[-1,1],profiles=CampusCast.residents;
let time=0,count=0,size=1;
function reset(profile,height){
  cast.update([],time);
  size=studentModelScale(height);
  Object.assign(actor,{x:0,y:0,z:0,character:profile.key,color:profile.color,
    look:profile.look&~(7<<10)|height<<10});
  time=0;
}
// The hip pivot is lower on a long-cut shirt. Check the end of the
// hanging hand against that pivot, not the cuff of the old wardrobe.
const tips=new WeakMap();
function fingertip(mesh,k){
  const g=mesh.geometry,rig=mesh.skeleton;
  if(!tips.has(g))tips.set(g,{});
  const ids=tips.get(g);
  if(ids[k]===undefined){
    const joint=name=>rig.bones.indexOf(rig.getBoneByName(name+k));
    const wrist=new T.Vector3().setFromMatrixPosition(rig.boneInverses[joint('Hand')]).negate();
    const digit=joint('Digits'),p=new T.Vector3();
    let far=0;
    for(let i=0;i<g.attributes.skinIndex.count;i++){
      if(g.attributes.skinIndex.getX(i)!==digit)continue;
      const d=p.fromBufferAttribute(g.attributes.position,i).distanceToSquared(wrist);
      if(d>far){ids[k]=i;far=d}
    }
    assert(far>0,'no finger vertices on '+mesh.name);
  }
  return mesh.getVertexPosition(ids[k],new T.Vector3()).applyMatrix4(mesh.matrixWorld).sub(actor);
}
function pose(action='idle',dt=1/60,speed=0){
  actor.flying=action==='fly';actor.action=actor.flying?'idle':action;
  actor.z+=speed*dt;
  cast.update([actor],time+=dt,dt);
  cast.root.updateMatrixWorld(true);
  const root=cast.actor(actor.id);
  const mesh=root.getObjectByName(actor.character),rig=mesh.skeleton;
  function at(name,x=0,y=0,z=0){
    const p=new T.Vector3(x,y,z);
    const bone=rig.getBoneByName(name);
    if(bone)p.applyMatrix4(bone.matrixWorld).applyMatrix4(mesh.matrixWorld);
    else p.applyMatrix4(root.getObjectByName(name).matrixWorld);
    return p.sub(actor);
  }
  rig.update();
  assert(rig.boneMatrices.every(Number.isFinite),'invalid pose '+action);
  count++;
  const limbs=sides.map(u=>{
    const k=u>0?'L':'R';
    const shoulder=at('Upper'+k),elbow=at('Lower'+k),hand=at('Hand'+k);
    const hip=at('Thigh'+k),knee=at('Calf'+k),shoe=at('Shoe'+k),knuckle=at('Knuckles'+k);
    const matrix=rig.getBoneByName('Hand'+k).matrixWorld;
    const roll=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(matrix));
    const finger=knuckle.clone().sub(hand);
    const pad=Math.max(0,finger.length()/size-.059)+(u>0?.006:0);
    const contact=at('Torso',0,pad,0).sub(at('Torso')).add(hand);
    return {hip,knee,shoe,shoulder,elbow,hand,roll,finger,contact,tip:fingertip(mesh,k),
      upper:shoulder.distanceTo(elbow),lower:elbow.distanceTo(hand),
      bend:180-hip.clone().sub(knee).angleTo(shoe.clone().sub(knee))*180/Math.PI};
  });
  return {limbs,head:at('Skull'),at};
}
// The relaxed knee should stay slightly ahead of the supporting knee.
// Inhaling must not unplant either shoe or force the knees straight.
for(const who of profiles)for(let height=0;height<8;height++){
  reset(who,height);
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
      assert(sides[j]*(l.hand.x-l.hip.x)>.087*size,'hand in thigh');
      assert(l.hand.y>l.knee.y+.18&&l.tip.y<l.hip.y,'resting hand position '+who.key);
    }
  }
}

// Starts, reversals and interruption before a prop has reached its final
// position. Distances are player-relative and measured in real metres.
const sequence=[['idle',.5],['jump',.79],['idle',.6],['crouch',.5],['idle',.4],
  ['cheer',.5],['heart',.2],['photo',.8],['crouch',.16],['wave',.73],['sit',.74],
  ['idle',.6],['fly',.72],['fly',.57,27],['idle',.9],['heart',.6],['idle',.6]];
for(const hz of [22,60,120])for(const height of [1,0,7])for(const who of profiles){
  reset(who,height);
  let last=pose(),apex=0,landing=Infinity,baseline=last.head.y,previous;
  const rest=last.limbs;
  for(const [action,seconds,v] of sequence){
    for(let k=0;k<Math.round(hz*seconds);k++){
      const now=pose(action,1/hz,v);
      assert(now.head.distanceTo(last.head)*hz<5.2,action+' head jumped');
      if(previous==='jump'&&k<hz*.26)landing=Math.min(landing,now.head.y);
      for(let j=0;j<2;j++){
        const p=last.limbs[j],q=now.limbs[j];
        assert(q.upper/size>.21&&q.upper/size<.27&&q.lower/size>.20&&q.lower/size<.24,action+' arm length');
        assert(Math.abs(q.upper-rest[j].upper)<.0002&&Math.abs(q.lower-rest[j].lower)<.0002,
          who.key+' stretched an arm during '+action);
        assert(q.hand.distanceTo(p.hand)*hz<10.6,action+' wrist jumped');
        assert(q.roll.angleTo(p.roll)*hz<37,action+' palm flipped');
        assert(q.knee.distanceTo(p.knee)*hz<6.5,action+' knee jumped');
        assert(q.shoe.distanceTo(p.shoe)*hz<6.2,action+' ankle jumped');
        if(action==='jump')apex=Math.max(apex,q.hand.y-now.head.y);
        if(action==='photo'&&k>hz*.30){
          const wrist=q.hand.clone().sub(q.elbow).angleTo(q.finger);
          assert(wrist<(k>hz*.49?.82:.93),who.key+' bent camera wrist '+wrist);
        }
        if(action==='photo'&&k>hz*.49){
          const grip=now.at('相机',.129*sides[j],0,.002);
          assert(q.contact.distanceTo(grip)<.001,'missed camera');
        }
      }
      last=now;
    }
    if(previous==='jump')assert(Math.abs(last.head.y-baseline)<.018,'failed to recover from landing');
    previous=action;
  }
  assert(apex>.13&&baseline-landing>.02,'missing lift or landing');
}


// Interrupt the shutter reach before the viewfinder reaches the eye.
// A short walk or a second gesture must return both hands to the sides.
// The previous wardrobe's strap is absent on the new fitted meshes.
for(const hz of [30,60,120,240])for(const change of ['idle','walk','wave']){
  for(const who of profiles){
    reset(who,0);
    let last=pose('idle',1/hz);
    for(let j=0;j<hz*.223;j++)last=pose('photo',1/hz);
    for(let j=0;j<hz*1.32;j++){
      const action=j<hz*.61?change:'idle';
      const now=pose(action,1/hz,action==='walk'?1.48:0);
      for(const [i,l] of now.limbs.entries()){
        const prev=last.limbs[i];
        assert(l.hand.distanceTo(prev.hand)*hz<5,change+' interrupted wrist '+who.key);
        assert(l.roll.angleTo(prev.roll)*hz<20,change+' wrist reversed '+who.key);
        if(change==='idle'){
          const forearm=l.hand.clone().sub(l.elbow);
          assert(forearm.angleTo(l.finger)<.97,'bent wrist while lowering camera '+who.key);
        }
      }
      last=now;
    }
    for(const [i,l] of last.limbs.entries())
      assert(l.tip.y<l.hip.y&&sides[i]*(l.hand.x-l.hip.x)>.087,'hand raised again after interruption');
  }
}

// A remote update can change speed in a single frame. The arms must
// still enter and leave the bent-elbow running pose progressively.
for(const hz of [30,60,120])for(const who of profiles){
  reset(who,1);
  let last=pose();
  for(const speed of [1.36,9.8,1.35,8.6,1.48]){
    const action=speed>2?'run':'walk';
    for(let j=0;j<hz*.51;j++){
      const now=pose(action,1/hz,speed);
      for(const [i,l] of now.limbs.entries())
        assert(l.roll.angleTo(last.limbs[i].roll)*hz<31,'abrupt sprint posture '+who.key);
      last=now;
    }
  }
}

// Look at the fitted leg, including the transition into the last contact.
// The guide alone can have a bent knee when the visible skin is locked.
for(const who of profiles){
  const dt=1/60;
  reset(who,0);
  let prev=pose();
  for(const speed of [1.55,5.6,9.4]){
    const steady=[];
    for(let i=0;i<85;i++){
      const now=pose(speed>6?'run':'walk',dt,speed);
      if(i>=35)steady.push(now);
      if(i>=35)for(const [j,foot] of now.limbs.entries()){
        assert(foot.bend>4,who.key+' straightened knee');
        assert(Math.abs(foot.bend-prev.limbs[j].bend)<23,who.key+' knee snapped');
      }
      prev=now;
    }
    // Once up to speed the trunk counters the weight transfer. The
    // hands still swing through a full arc as the head steadies.
    const span=values=>Math.max(...values)-Math.min(...values);
    const hips=span(steady.map(f=>f.limbs[0].hip.x));
    const head=span(steady.map(f=>f.head.x));
    assert(hips>.02&&head<hips*(speed<2?.8:.55),who.key+' lateral head sway at '+speed);
    for(const i of [0,1]){
      const reach=span(steady.map(f=>f.limbs[i].hand.z));
      assert(reach>.18&&reach<.36,who.key+' wrist swing at '+speed);
    }
  }
  for(const wait of [1,3,6,9]){
    for(let i=0;i<wait;i++)prev=pose();
    for(let i=0;i<28;i++){
      const now=pose('walk',dt,5.6);
      for(const [j,foot] of now.limbs.entries())
        assert(foot.shoe.distanceTo(prev.limbs[j].shoe)<.19,who.key+' rewound the returning foot');
      prev=now;
    }
  }

  // One foot supports the pivot, the other clears the ground. Both
  // return to the original height without a second rotation of the root.
  reset(who,0);
  const stand=pose(),rise=[0,0];
  for(let i=0;i<66;i++){
    if(i<24)actor.yaw+=Math.PI/48;
    const now=pose();
    const lift=now.limbs.map((foot,j)=>foot.shoe.y-stand.limbs[j].shoe.y);
    for(let j=0;j<2;j++)rise[j]=Math.max(rise[j],lift[j]);
    assert(Math.min(...lift)<.003,who.key+' pivot has no support');
    if(i===65)assert(lift.every(v=>Math.abs(v)<.001));
  }
  assert(rise.every(v=>v>.014),who.key+' turned on two flat feet');
  actor.yaw=0;

  // An idle flag can precede the final part of the network interpolation.
  // A peer traversing those last centimetres must still walk them.
  actor.id='peer';
  function braking(last){
    reset(who,0);pose();
    for(let i=0;i<60;i++)pose('walk',dt,4);
    return Array.from({length:7},()=>pose(last,dt,4).limbs);
  }
  const continued=braking('walk'),coasted=braking('idle');
  for(let i=0;i<7;i++)for(let j=0;j<2;j++)
    assert(continued[i][j].shoe.distanceTo(coasted[i][j].shoe)<.001,who.key+' stopped before arrival');
  actor.id='self';
}

// A peer may arrive partway through a stride. A paused update must not
// advance an interrupted gesture. Reduced motion shows the final pose.
const preview=buildAvatars({},null,true);
for(const height of [1,0,7])for(const who of profiles){
  preview.update([]);
  preview.update([{...actor,character:who.key,look:who.look&~(7<<10)|height<<10,flying:false,action:'walk'}],.87,1/60);
  preview.root.updateMatrixWorld(true);
  const rig=preview.actor(actor.id).getObjectByName(who.key).skeleton;
  rig.update();
  assert(rig.boneMatrices.every(Number.isFinite),'invalid first frame in moving preview');
}
preview.dispose();
for(const who of profiles){
  still=false;
  reset(who,7);
  pose('walk',0);
  pose('walk',1/60,1.3);
  const hold=pose('cheer',1/30);
  for(const [i,l] of pose('cheer',0).limbs.entries())
    assert(l.hand.distanceTo(hold.limbs[i].hand)<1e-7,'paused gesture moved');
  still=true;
  const fixed=pose('photo');
  for(const [i,l] of pose('photo',.1).limbs.entries()){
    assert(l.hand.distanceTo(fixed.limbs[i].hand)<1e-6,'motion despite reduced setting');
    assert(l.contact.distanceTo(fixed.at('相机',.129*sides[i],0,.002))<.001,'missing reduced pose');
  }
}
console.log('Standing posture, anatomy, dynamic gestures and interrupted transitions',count,'frames');
}
require('./character_fixture.cjs').loadCharacters().then(check).catch(e=>{console.error(e);process.exitCode=1});
