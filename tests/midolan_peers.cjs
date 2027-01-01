// Run with node tests/midolan_peers.cjs. Keep Three's mixer as an
// independent reference for the seven full takes and their crossfades.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {gzipSync}=require('node:zlib'),base=path.resolve(__dirname,'..');
const T=require(path.join(base,'assets/three.min.js'));
const src=name=>fs.readFileSync(path.join(base,name),'utf8');
const source=['assets/three-gltf.min.js','src/avatar.js','src/midolan_motion.js','src/midolan.js'].map(src).join('\n');
const build=Function('THREE','document','self','reduceMotion',source+'\nreturn {Midolan,MidolanThree}');
let reduced=false,glb;
const {Midolan,MidolanThree}=build(T,{},{URL},()=>reduced);
global.Image=class {set src(url){this.height=1;queueMicrotask(()=>this.onload())}};
global.createImageBitmap=async()=>({width:4096,height:4096});
const loader=MidolanThree.GLTFLoader.prototype,parse=loader.parseAsync;
loader.parseAsync=async function(...args){return glb=await parse.apply(this,args)};

async function test(){
 const data=fs.readFileSync(path.join(base,'assets/midolan.glb'));
 Midolan.receive('data:application/gzip;base64,'+gzipSync(data,{level:1}).toString('base64'));
 assert(await Midolan.load());
 function peer(limbs){
  const actor=Midolan.create(undefined,undefined,undefined,limbs),obj=new T.Group(),state={obj};
  obj.add(actor.mesh);
  const body=obj.getObjectByName('MidolanSurface'),sk=body.skeleton;
  function draw(){
   obj.updateMatrixWorld(true);sk.update();
   if(!sk.boneTexture)sk.computeBoneTexture();
  }
  function step(action,motionId,dt){
   state.action=action;state.motionId=motionId;
   actor.pose(state,0,dt,false);draw();
  }
  return {obj,actor,sk,step,draw,body,state};
 }
 const a=peer(),b=peer(),c=peer();
 c.actor.level(3);
 const model=MidolanThree.clone(glb.scene),ref=new T.Group();
 ref.add(model);ref.scale.copy(a.actor.mesh.scale);
 const skeleton=model.getObjectByName('MidolanSurface').skeleton;
 const mixer=new T.AnimationMixer(model),dt=1/30;
 let previous,id=0;
 for(const clip of glb.animations){
  const action=clip.name.toLowerCase(),current=mixer.clipAction(clip).play();
  id++;let u=0;
  for(let i=0;i<126;i++){
   if(previous&&i<5){
    u=Math.min(1,u+dt*6);
    current.weight=u*u*(3-2*u);previous.weight=1-current.weight;
    if(i===4)previous.stop();
   }
   mixer.update(dt);ref.updateMatrixWorld(true);skeleton.update();
   // A desynchronised peer uses the same take between two identical poses.
   a.step(action,id,dt);b.step(action,id,dt*.73);c.step(action,id,dt);
   assert.deepEqual(a.sk.boneMatrices,skeleton.boneMatrices,action+' frame '+i);
   assert.deepEqual(a.sk.boneTexture.image.data,c.sk.boneTexture.image.data);
  }
  previous=current;
 }
 reduced=true;
 a.step('idle',0,dt);
 const tex=a.sk.boneTexture,version=tex.version,still=tex.image.data.slice();
 for(let i=0;i<12;i++){
  a.actor.level(i%4);a.step('idle',0,dt);a.draw();
  b.step('run',id+1,dt);
 }
 assert.equal(tex.version,version);
 assert.deepEqual(tex.image.data,still);
 // A stationary pose still follows a moving or turning parent.
 a.obj.position.x=2;a.obj.rotation.y=.7;a.draw();
 assert.equal(tex.version,version+1);assert.notDeepEqual(tex.image.data,still);
 a.obj.position.x=0;a.obj.rotation.y=0;a.obj.updateWorldMatrix(true,true);a.sk.update();
 assert.deepEqual(tex.image.data,still);
 // Recreate the texture from the CPU palette without advancing the pose.
 a.sk.dispose();a.draw();
 assert.notEqual(tex,a.sk.boneTexture);assert.deepEqual(a.sk.boneTexture.image.data,still);
 // Reduced motion still needs a planted stride while the actor travels.
 // Use foot positions in the actor frame. A moving or turning parent can
 // change the palette without the wearer taking a single step.
 const quiet=peer(),gait=quiet.state.stride={time:1,pace:0,stop:0};
 const shoe=quiet.sk.getBoneByName('FootL'),foot=new T.Vector3();
 for(const [action,pace] of [['walk',1.45],['walk',5.6],['run',9.4]]){
  gait.pace=pace;gait.stop=0;
  let lo=Infinity,hi=-Infinity;
  for(let i=0;i<30;i++){
   quiet.step(action,0,dt);
   const z=foot.setFromMatrixPosition(shoe.matrixWorld).z;
   lo=Math.min(lo,z);hi=Math.max(hi,z);
  }
  assert(hi-lo>.24,'frozen reduced-motion '+action+' at '+pace);
  // The final network segment still moves after announcing idle.
  foot.setFromMatrixPosition(shoe.matrixWorld);
  for(let i=0;i<3;i++)quiet.step('idle',0,dt);
  assert(foot.distanceTo(shoe.getWorldPosition(new T.Vector3()))>.005);
  gait.stop=1;
  for(let i=0;i<12;i++)quiet.step('idle',0,dt);
  const cached=quiet.sk.boneTexture.version;
  gait.time=0;
  for(let i=0;i<12;i++)quiet.step(i<6?'walk':'idle',0,dt);
  assert.equal(quiet.sk.boneTexture.version,cached,'idle kept animating');
  assert.deepEqual(quiet.sk.boneTexture.image.data,still);
  gait.time=1;
 }
 quiet.actor.dispose();
 reduced=false;
 a.step('idle',0,dt);
 assert.notDeepEqual(a.sk.boneTexture.image.data,still);
 // Re-pressing a key during its own fade must not rewind a weighted take.
 const moving=peer(),stride=moving.state.stride={time:1,pace:0};
 const tips=['FootL','FootR','HandL','HandR'].map(n=>moving.sk.getBoneByName(n));
 const last=tips.map(()=>new T.Vector3()),point=new T.Vector3(),sole=[];
 const pos=moving.body.geometry.attributes.position;
 for(let i=0;i<pos.count;i+=8)if(pos.getY(i)<.012)sole.push(i);
 assert(sole.length>20);
 let frames=0;
 function travel(action,pace,n){
  stride.pace=pace;stride.stop=action==='idle'?1:0;
  for(let i=0;i<n;i++){
   moving.step(action,0,1/60);
   for(const [j,bone] of tips.entries()){
    point.setFromMatrixPosition(bone.matrixWorld);
    // A planted foot must move back by 9.4 / 60 m in a sprinting
    // actor's frame. Bound the recovery and the drive separately.
    const returning=point.z>last[j].z;
    const limit=j>=2?.085:Math.max(.115,pace/60*(returning?.84:1.035));
    if(frames)assert(point.distanceTo(last[j])<limit,bone.name+' snap at '+frames);
    last[j].copy(point);
   }
   for(const k of sole){
    moving.body.getVertexPosition(k,point).applyMatrix4(moving.body.matrixWorld);
    assert(point.y>-.003,'buried sole at '+frames);
   }
   frames++;
  }
 }
 travel('idle',0,13);travel('run',9.4,45);
 for(const pause of [1,3,6,10,30]){
  travel('idle',0,pause);travel('run',9.4,36);
 }
 travel('walk',1.45,36);travel('walk',3.4,42);travel('idle',0,22);
 // Compare ground speed to the actual deformed sole. Measure the
 // same vertex only when it stays in contact across both frames.
 const soleLast=sole.map(()=>new T.Vector3());
 for(const [action,pace] of [['walk',1.45],['walk',5.6],['run',9.4]]){
  travel(action,pace,45);
  let samples=0,slide=0,contacts=0;
  for(let i=0;i<120;i++){
   travel(action,pace,1);
   let planted=false;
   for(const [j,k] of sole.entries()){
    moving.body.getVertexPosition(k,point).applyMatrix4(moving.body.matrixWorld);
    if(i&&Math.max(point.y,soleLast[j].y)<.009){
     slide+=Math.abs(pace+60*(point.z-soleLast[j].z));
     samples++;planted=true;
    }
    soleLast[j].copy(point);
   }
   if(planted)contacts++;
  }
  assert(contacts>15&&samples>40&&slide/samples<(pace<2?.3:.8),
   pace+' m/s support '+samples+' samples in '+contacts+' frames, slip '+slide/samples);
  // Both feet return to the standing take without dragging them
  // simultaneously across the pavement while they are in contact.
  let drag=0;
  for(let i=0;i<20;i++){
   travel('idle',0,1);
   let contact=0,total=0;
   for(const [j,k] of sole.entries()){
    moving.body.getVertexPosition(k,point).applyMatrix4(moving.body.matrixWorld);
    if(Math.max(point.y,soleLast[j].y)<.009){
     total+=Math.abs(point.z-soleLast[j].z);contact++;
    }
    soleLast[j].copy(point);
   }
   if(contact)drag+=total/contact;
  }
  assert(drag<.08,'stop after '+pace+' m/s dragged '+drag+' m');
 }
 // Two identical travel clocks. The turning wearer gets a delayed
 // response at the tips without disturbing the other wearer's take.
 const inside=peer([]),outside=peer([]);
 const quat=(peer,name)=>peer.sk.getBoneByName(name).quaternion.clone().normalize();
 const gap=name=>quat(inside,name).angleTo(quat(outside,name));
 for(const p of [inside,outside])p.state.stride={time:1,pace:4.7,push:0};
 for(let frame=0;frame<105;frame++){
  inside.state.turn=frame<50?2.1:0;
  for(const p of [inside,outside])p.step('walk',0,dt);
  if(frame===0)assert(gap('HairUpper')>gap('HairTail'));
  if(frame===49)assert(gap('HairTail')>.04&&gap('HairTail')<.104);
  if(frame===52)assert(gap('HairUpper')<gap('HairTail'));
  for(const name of ['FootL','FootR'])assert(inside.sk.getBoneByName(name).quaternion
    .equals(outside.sk.getBoneByName(name).quaternion));
 }
 assert(gap('HairTail')<.001);
 for(const p of [a,b,c,moving,inside,outside])p.actor.dispose();
 console.log('PASS Midolan full takes against Three, independent peers, frozen palettes and regeneration');
}
test().catch(e=>{console.error(e);process.exitCode=1});
