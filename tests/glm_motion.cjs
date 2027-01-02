// node tests/glm_motion.cjs
// End-to-end rig tests. The actual roster, GLB, animation sampler and
// avatar scheduler run together. Only image decoding and the page are mocked.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..');
const {shutterGap}=require('./character_fixture.cjs');
const T=require(path.join(base,'assets/three.min.js'));
const read=file=>fs.readFileSync(path.join(base,file));
const source=['assets/three-gltf.min.js','assets/meshopt_decoder.js',
  ...['avatar','midolan_motion','midolan','glm_motion','glm','campus_archive',
      'campus_pose','gentian','campus_cast'].map(n=>'src/'+n+'.js')].map(file=>read(file).toString()).join('\n');
global.createImageBitmap=async()=>({width:2048,height:2048});
class Image{
 set src(url){this.height=1;queueMicrotask(()=>this.onload?.())}
 async decode(){}
}
let reduced=false;
const {Glm,CampusCast,buildAvatars,studentDyes}=Function('THREE','document','self','Image','reduceMotion',
  source+'\nreturn {Glm,CampusCast,buildAvatars,studentDyes};')(T,{},{URL},Image,()=>reduced);
const V=()=>new T.Vector3(),M=()=>new T.Matrix4();
function fixture(preview,height=160,floor=()=>0,z=0){
 const cast=preview?buildAvatars(null,null,true):buildAvatars({floor,tick(){},add(){}});
 const look=CampusCast.get('glm').look&~(7<<10)|studentDyes.height.indexOf(height)<<10;
 const p={id:'self',x:0,y:0,z,yaw:0,look,action:'idle',motionId:0};
 if(preview)p.character='glm';
 let time=0;
 const f={p,cast};
 function step(dt=1/60,speed=0){
  p.z+=speed*dt*Math.cos(p.yaw);p.x+=speed*dt*Math.sin(p.yaw);
  p.y=floor(p.x,p.z);
  cast.update([p],time+=dt,dt);
  cast.root.updateMatrixWorld(true);
  f.actor=cast.actor('self');
  f.skin=f.actor.getObjectByName('GlmSurface').skeleton;
  f.skin.update();
  assert(f.skin.boneMatrices.every(Number.isFinite),'Invalid joint matrix in '+p.action);
  assert(Number.isFinite(cast.top('self')));
 }
 function go(kind,n=48,speed=0,dt=1/60){
  p.action=kind;
  for(let i=0;i<n;i++)step(dt,speed);
 }
 function point(name){
  return f.skin.getBoneByName(name).getWorldPosition(V()).sub(f.actor.position);
 }
 function select(filter){
  const vertices=[];
  f.actor.getObjectByName('GLM').traverse(mesh=>{
   if(!mesh.isSkinnedMesh||!mesh.visible)return;
   const {position,skinIndex}=mesh.geometry.attributes;
   for(let i=0;i<position.count;i++){
    const name=f.skin.bones[skinIndex.getX(i)].name;
    if(filter(name,position.getY(i),i))vertices.push({name,mesh,i,v:V()});
   }
  });
  assert(vertices.length>20);
  return vertices;
 }
 function dispose(){if(preview)cast.dispose();else cast.update([],time)}
 step();
 return Object.assign(f,{step,go,point,select,dispose});
}
function world({mesh,i,v}){return mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld)}
const letterLimit=new T.Vector3(.213,.126,.011);
function letter(f,hands){
 const joint=f.actor.getObjectByName('录取通知书');
 assert(f.actor.getObjectByName('letter').visible&&joint);
 const inverse=joint.matrixWorld.clone().invert();
 const gap=[Infinity,Infinity,Infinity,Infinity];
 for(const item of hands){
  const p=world(item).applyMatrix4(inverse);
  const d=Math.max(Math.abs(p.x)-letterLimit.x,Math.abs(p.y)-letterLimit.y,Math.abs(p.z)-letterLimit.z);
  const side=item.name.endsWith('L')?1:0;
  assert(p.x*(side?1:-1)>.124,'Finger crossing the admission letter title');
  const slot=side+(item.name.startsWith('Thumb')?2:0);
  gap[slot]=Math.min(gap[slot],d);
 }
 for(const d of gap)assert(d>-.002&&d<.003,'Letter contact gap '+d);
}
function checkProps(){
 for(const h of studentDyes.height){
  const f=fixture(true,h),{p,go,step,actor}=f;
  const hands=f.select(n=>/^(Hand|Index|Middle|Ring|Little|Thumb)/.test(n));
  p.costume='fresh';
  for(const action of ['idle','crouch']){
   go(action,1);
   for(let k=0;k<7;k++){
    step(1/24);letter(f,hands);
   }
  }
  p.costume=null;go('photo');
  const gap=shutterGap(actor,actor.getObjectByName('GlmLocks'),'Index03R');
  assert(gap<.001,'Right index misses shutter at '+h+' cm by '+gap);
  go('cheer');
  for(const n of ['HandR','HandL'])assert(f.point(n).y>1.48*h/165,'Cheer height '+n);
  go('wave');
  assert(f.point('HandR').y-f.point('HandL').y>.35);
  for(const action of ['sit','crouch']){
   go(action);
   const pelvis=f.point('Pelvis');
   assert(pelvis.y>.45&&pelvis.y<.77,'Pelvis '+action);
   for(const n of ['FootR','FootL'])assert(f.point(n).y>.085&&f.point(n).y<.152);
  }
  f.dispose();
 }
}
function checkBike(){
 const inverse=M();
 let worstGrip=0,worstSole=0;
 for(const h of [150,160,185]){
  const f=fixture(false,h),{actor,p,go,step}=f;
  const hands=f.select(n=>/^(Hand|Index|Middle|Ring|Little|Thumb)/.test(n));
  const soles=f.select((n,y)=>/^(Toe|Foot)/.test(n)&&y<.005);
  go('bike',52,4.7);
  const fork=actor.getObjectByName('转向柱');
  // The world-space names are the avatar guide's, the hand labels
  // are the character's anatomical left and right.
  const pedals=['左踏板','右踏板'].map(name=>actor.getObjectByName(name));
  for(let i=0;i<102;i++){
   p.yaw+=(i<27?0:i<69?.052:-.052);
   step(1/60,4.7);
   if(i%3)continue;
   inverse.copy(fork.matrixWorld).invert();
   const grips=[Infinity,Infinity,Infinity,Infinity];
   for(const item of hands){
    const v=world(item).applyMatrix4(inverse);
    if(Math.abs(v.x)<.166||Math.abs(v.x)>.269)continue;
    const d=Math.hypot(v.y-.901,v.z-.386)-.0205;
    const slot=(v.x>0?1:0)+(item.name.startsWith('Thumb')?2:0);
    grips[slot]=Math.min(grips[slot],d);
   }
   for(const g of grips)worstGrip=Math.max(worstGrip,Math.abs(g));
   for(let j=0;j<2;j++){
    inverse.copy(pedals[j].matrixWorld).invert();
    let floor=Infinity;
    for(const item of soles){
     if(item.name.endsWith(j?'R':'L'))continue;
     const v=world(item).applyMatrix4(inverse);
     if(Math.abs(v.x)<.052&&Math.abs(v.z)<.033)floor=Math.min(floor,v.y-.0195);
    }
    worstSole=Math.max(worstSole,Math.abs(floor));
   }
  }
  f.dispose();
 }
 console.log('GLM contact error in mm', {bar:+(1000*worstGrip).toFixed(3),pedal:+(1000*worstSole).toFixed(3)});
 assert(worstGrip<.003,'Handlebar contact '+worstGrip);
 assert(worstSole<.002,'Lost pedal '+worstSole);
}
function checkStudio(){
 const f=fixture(true),{p,actor,step}=f;
 const state=name=>actor.getObjectByName(name).morphTargetInfluences;
 p.motion='heart';p.motionTime=1.65;p.expression='auto';step();
 const bend=state('SleeveBishopR')[0];
 assert(bend>.6);
 const q=f.skin.getBoneByName('EyeL').quaternion;
 const manual={open:[0,0,0],soft:[.52,.52,0],closed:[1,1,0],
  'wink-l':[1,0,.84],'wink-r':[0,1,.84],smile:[0,0,1],happy:[1,1,1]};
 for(const [mode,weights] of Object.entries(manual)){
  p.expression=mode;step();
  for(const face of ['headFace_1','headFace_2'])assert.deepEqual(state(face),weights);
  assert.equal(state('SleeveBishopR')[0],bend);
  assert.equal(state('PenSleeveBishopR')[0],bend);
 }
 p.expression='look-l';step();
 const left=q.clone();p.expression='look-r';step();
 assert(left.angleTo(q)>.2,'Eyes must track both directions');
 p.expression='auto';
 for(const [name,span] of [['turn',2.4],['arrival',8.6]]){
  p.motion=name;p.motionId++;p.motionTime=0;step();
  const root=f.skin.getBoneByName('Root');
  assert(Math.abs(root.quaternion.w)>.999);
  p.motionTime=span;step();
  const end=f.skin.boneMatrices.slice();
  assert(root.position.length()<1e-8&&Math.abs(root.quaternion.y)>.999);
  p.motionTime=undefined;
  // No blank frame or second half-turn when playback reaches the end.
  p.motionId++;
  for(let j=0;j<Math.ceil((span+.45)*30);j++)step(1/30);
  for(let j=0;j<end.length;j++)assert(Math.abs(f.skin.boneMatrices[j]-end[j])<.0001,'End hold '+name);
  const direction=root.getWorldQuaternion(new T.Quaternion());
  // A completed turn hands the facing direction to the orbit. A cancelled
  // turn or a switch to a face angle must discard the unfinished yaw.
  p.yaw+=Math.PI;p.motion='idle';step();
  assert(root.getWorldQuaternion(new T.Quaternion()).angleTo(direction)<.0005,'Half-turn yaw applied twice');
  p.motion=name;p.motionTime=span*.72;step();
  p.motionTime=undefined;p.motion='idle';p.yaw=0;p.motionId++;step();
  assert(root.quaternion.angleTo(new T.Quaternion())<.0005,'Interrupted motion rotated the camera');
 }
 f.dispose();
}
function locomotion(hz,reducedMotion){
 reduced=reducedMotion;
 const f=fixture(false),{p,step,go}=f,dt=1/hz;
 const sole=f.select((n,y,i)=>/^(Toe|Foot)/.test(n)&&y<.01&&!(i%4));
 const previous=sole.map(()=>V());
 const wrists=['HandR','HandL'],last=wrists.map(k=>f.point(k));
 let low=0,jump=0,worstSlide=0,worstDrag=0;
 function sample(pace,discard=false){
  step(dt,pace);
  let slip=0,count=0;
  for(const [j,item] of sole.entries()){
   const v=world(item),before=previous[j];
   if(Math.max(v.y,before.y)<.006){
    count++;slip+=Math.hypot(v.x-before.x,v.z-before.z);
   }
   before.copy(v);low=Math.min(low,v.y);
  }
  for(const [j,key] of wrists.entries()){
   const v=f.point(key);
   if(!discard)jump=Math.max(jump,v.distanceTo(last[j]));
   last[j].copy(v);
  }
  return count?slip/count:null;
 }
 for(const [kind,pace] of [['walk',1.45],['walk',5.6],['run',9.4]]){
  p.action=kind;
  for(let i=0;i<hz;i++)sample(pace,i===0);
  let total=0,contacts=0;
  for(let i=0;i<2*hz;i++){
   const d=sample(pace);
   if(d!==null){total+=d;contacts++}
  }
  assert(contacts>=hz*.21,'No support interval at '+pace);
  worstSlide=Math.max(worstSlide,total/(contacts*dt));
  p.action='idle';
  let drag=0;
  for(let i=0;i<hz*.53;i++)drag+=sample(0)??0;
  if(!reducedMotion)worstDrag=Math.max(worstDrag,drag);
 }
 console.log('GLM walk + run',hz,'Hz',reducedMotion?'reduced':'full',{
  slideMps:+worstSlide.toFixed(4),stopMM:+(1000*worstDrag).toFixed(2),
  deepestMM:+(-1000*low).toFixed(2),wristMM:+(1000*jump).toFixed(2)
 });
 assert(low>-.003,'Planted shoe submerged '+low);
 assert(worstSlide<.11,'Support sliding '+worstSlide);
 assert(worstDrag<.087,'Both feet dragged after braking '+worstDrag);
 if(!reducedMotion)assert(jump*hz<6.5,'Arm transition popped '+jump);
 if(reducedMotion){
  const frozen=f.skin.boneMatrices.slice();go('idle',20);
  assert.deepEqual(f.skin.boneMatrices,frozen);
 }
 f.dispose();reduced=false;
}
function checkGround(){
 const grades=[(x,z)=>z*.2,(x,z)=>-z*.2,(x,z)=>Math.floor(z/.5)*.12];
 let below=0;
 for(const floor of grades){
  const f=fixture(false,160,floor,.18);
  const sole=f.select((n,y)=>/^(Foot|Toe)/.test(n)&&y<.009);
  f.p.action='walk';
  for(let i=0;i<130;i++){
   f.step(1/60,1.45);
   let bottom=Infinity;
   for(const pt of sole){
    const v=world(pt);bottom=Math.min(bottom,v.y-floor(v.x,v.z));
   }
   below=Math.max(below,-bottom);
   assert(bottom<.011,'Unsupported foot on grade '+bottom);
  }
  f.dispose();
 }
 assert(below<.003,'Heel crossing the step edge '+below);
 const f=fixture(false),feet=['FootR','FootL'],last=feet.map(f.point);
 let motion=0,maxDelta=0;
 for(let i=0;i<176;i++){
  f.p.yaw+=i<72?.04:i<144?-.04:0;f.step();
  for(const [j,n] of feet.entries()){
   const p=f.point(n),d=p.distanceTo(last[j]);
   motion+=d;maxDelta=Math.max(maxDelta,d);last[j].copy(p);
  }
 }
 assert(maxDelta<.023&&motion>.25,'Pivot foot jumped or never moved '+maxDelta);
 console.log('GLM grade and stair penetration (mm)',+(below*1000).toFixed(3),'pivot max delta (mm)',+(maxDelta*1000).toFixed(3));
 f.dispose();
}
async function test(){
 Glm.receive(read('assets/glm.glb'));
 CampusCast.receive(read('assets/campus.cast'));
 assert(await Glm.load());assert(await CampusCast.load());
 checkStudio();reduced=true;checkStudio();reduced=false;checkProps();checkBike();checkGround();
 locomotion(60,false);locomotion(30,false);locomotion(60,true);
 console.log('PASS GLM studio, non-looping turns, expression controls, admissions, shutter, bicycle and travel');
}
test().catch(e=>{console.error(e);process.exitCode=1});
