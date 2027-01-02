// node tests/avatar_guest_visibility.cjs
// Drive the player's real roster, preview and phone LOD path. Node replaces
// DOM image decoding only. The production GLB and .cast take their own paths.
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path');
const T=require('../assets/three.min.js');
const asset=file=>readFileSync(join(__dirname,'../assets',file));
const src=['assets/three-gltf.min.js','assets/meshopt_decoder.js',
  ...['avatar','glm_motion','glm','campus_pose','campus_archive','gentian','campus_cast']
    .map(file=>'src/'+file+'.js')].map(file=>readFileSync(join(__dirname,'..',file),'utf8')).join('\n');
global.createImageBitmap=async blob=>{
  const bytes=Buffer.from(await blob.arrayBuffer());
  return {width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20)};
};
const budget={phoneBudget:2,conserve:false};
const errors=[];
const log=Object.create(console);
log.error=(...args)=>errors.push(args);
const {buildAvatars,CampusCast,Glm}=Function('THREE','document','self','Image','visualOptions','console',
  src+'\nreturn {buildAvatars,CampusCast,Glm}')(T,{readyState:'complete'},{URL},class{async decode(){}},budget,log);
const deck={floor:()=>0,add(){},tick(){}};
const camera=new T.PerspectiveCamera(64,16/9,.1,120);
camera.updateMatrixWorld(true);
const dt=1/60;
async function check(){
  CampusCast.receive(asset('campus.cast'));
  assert(await CampusCast.load());
  const c=CampusCast.get('glm'),look=c.look;
  assert.equal(look&31,12);
  const peer={id:'peer',x:0,y:0,z:-2,yaw:0,look,color:c.color,room:'',action:'idle'};
  const team=buildAvatars(deck),actor=()=>team.actor(peer.id);
  let t=0;
  function frame(others=[]){
    team.update([peer,...others],t+=dt,dt,camera);
    team.root.updateMatrixWorld(true);
  }
  // A peer can arrive before the guest tag or with a damaged download.
  // A single failed decode cannot hide them forever or rewrite the profile.
  frame();
  assert(!actor().visible);
  assert.equal(await Glm.load(),false);
  assert(Glm.failed&&errors.length===1&&String(errors[0][1]).includes('Missing GLM'));
  frame();
  assert(actor().visible&&actor().getObjectByName('qinghe'));
  assert.equal(peer.look,look);
  Glm.receive(asset('glm.glb'));
  frame();
  assert(await Glm.load());
  frame();
  assert(!actor().getObjectByName('qinghe'));
  const skin=actor().getObjectByName('GlmSurface').skeleton;
  function triangles(obj){
    let total=0;
    obj.getObjectByName('GLM').traverseVisible(part=>{
      if(part.isSkinnedMesh)total+=part.geometry.index.count/3;
    });
    return total;
  }
  const near=triangles(actor());
  const self={...peer,id:'self',character:'glm',z:-4};
  const classmates=Array.from({length:4},(_,i)=>({...peer,id:'peer'+i,look:0,x:5+i}));
  function sample(distance){
    peer.z=-distance;
    frame([self,...classmates]);
    assert.equal(actor().getObjectByName('GlmSurface').skeleton,skin);
    const own=team.actor('self');
    assert.notEqual(own.getObjectByName('GlmSurface').skeleton,skin);
    assert.equal(triangles(own),near,'phone budget reduced the local player');
    return triangles(actor());
  }
  const levels=[2,3.1,10.1,20.1].map(sample);
  assert(near>250000&&levels[0]===near);
  assert(levels[1]>40000&&levels[1]<80000);
  assert(levels[2]>10000&&levels[2]<30000);
  assert(levels[3]>0&&levels[3]<10000);
  assert.equal(sample(2),near);
  assert.equal(sample(2.8),near,'near threshold flicker');
  assert.equal(sample(3.2),levels[1]);
  assert.equal(sample(2.8),levels[1],'return threshold flicker');
  budget.phoneBudget=0;
  assert.equal(sample(4),near,'desktop conversation');
  budget.conserve=true;
  assert.equal(sample(4),levels[1],'conservation budget');
  peer.action='heart';
  for(let i=0;i<50;i++)frame();
  assert(!actor().getObjectByName('heart')?.visible,'second heart covers the gesture');
  peer.action='photo';
  for(let i=0;i<50;i++)frame();
  assert(actor().getObjectByName('photo')?.visible,'camera never shown');
  const studio=buildAvatars(deck,null,true);
  const p={...self,x:0,z:0,motion:'heart',motionId:9,motionTime:1.65,expression:'happy'};
  studio.update([p],t,dt);
  const shown=studio.actor('self');
  assert.equal(triangles(shown),near);
  const face=shown.getObjectByName('headFace_1');
  assert.deepEqual(face.morphTargetInfluences,[1,1,1]);
  const wrist=shown.getObjectByName('GlmSurface').skeleton.getBoneByName('HandL');
  const still=wrist.quaternion.clone();
  studio.update([p],t+.25,.125);
  assert(wrist.quaternion.equals(still),'manual preview position advanced');
  p.motionTime=0;
  studio.update([p],t+.5,.125);
  assert(wrist.quaternion.angleTo(still)>.01,'preview seek ignored');
  studio.dispose();
  team.update([],t,dt);
  assert(Glm.release()&&errors.length===1);
  console.log('PASS GLM wire, failure recovery, photo, gesture, studio seek and mobile tiers',levels);
}
check().catch(error=>{console.error(error);process.exitCode=1});
