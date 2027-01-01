// node tests/avatar_arms.cjs
// Sample the fitted bones, during speed and action changes.
'use strict';
const assert=require('node:assert/strict'),{readFileSync}=require('node:fs'),{join}=require('node:path');
const T=require('../assets/three.min.js');
async function check(CampusCast){
 const source=readFileSync(join(__dirname,'../src/avatar.js'),'utf8');
 const build=Function('THREE','CampusCast','reduceMotion',source+'\nreturn buildAvatars')(T,CampusCast,()=>false);
 const cast=build({floor:()=>0,add(){},tick(){}});
 const dt=1/120,actor={id:'self',x:0,y:0,z:0,yaw:0,extra:0,room:''};
 const at=(m,name)=>new T.Vector3().setFromMatrixPosition(m(name));
 const angle=(m,name)=>new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(m(name)));
 function sample(action,speed,i){
  actor.z+=speed*dt;actor.action=action;
  cast.update([actor],i*dt,dt);
  const rig=cast.actor(actor.id).getObjectByName(actor.character).skeleton;
  const m=name=>rig.getBoneByName(name).matrixWorld;
  const local=m('Torso').clone().invert();
  return ['L','R'].map(k=>{
   const shoulder=at(m,'Upper'+k).applyMatrix4(local),elbow=at(m,'Lower'+k).applyMatrix4(local);
   const arm=elbow.clone().sub(shoulder),palm=angle(m,'Hand'+k).invert();
   const knuckles=palm.clone().multiply(angle(m,'Knuckles'+k));
   const thumb=palm.clone().multiply(angle(m,'Thumb'+k));
   return {pitch:Math.atan2(arm.z,-arm.y),knuckles,thumb,elbow};
  });
 }
 for(const who of CampusCast.residents){
  Object.assign(actor,{character:who.key,color:who.color,look:who.look});
  let ref;
  // At 5.6 m/s ordinary movement still sends walk. The arm and grip
  // must match a runner covering the same distance, including braking.
  for(const action of ['run','walk']){
   cast.update([],0);actor.z=0;
   const rows=[sample('idle',0,0)];
   for(let i=1;i<=160;i++){
    const now=sample(i<=112?action:'idle',i<=112?5.6:0,i);
    for(const [j,l] of now.entries()){
     const prev=rows[i-1][j];
     for(const joint of ['knuckles','thumb']){
      assert(l[joint].angleTo(prev[joint])<.21,who.key+' snapped '+joint+' at '+i);
      if(ref)assert(l[joint].angleTo(ref[i][j][joint])<1e-6,who.key+' grip depends on action label');
     }
     if(ref)assert(l.elbow.distanceTo(ref[i][j].elbow)<1e-5,who.key+' elbow depends on action label');
     if(i>44&&i<=112){
      const change=l.pitch-2*prev.pitch+rows[i-2][j].pitch;
      assert(Math.abs(change)<.029,who.key+' discontinuous swing at '+i);
     }
    }
    rows.push(now);
   }
   assert(rows[112][0].knuckles.angleTo(rows[160][0].knuckles)>.6,who.key+' did not release grip');
   ref=rows;
  }
 }
 cast.update([],0);
 console.log('PASS',CampusCast.residents.length,'students, front and back swing, fast walk, run and brake');
}
require('./character_fixture.cjs').loadCharacters().then(check).catch(e=>{console.error(e);process.exitCode=1});
