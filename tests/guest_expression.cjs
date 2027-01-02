// Verify the first guest paint, per-wearer expressions and delayed cloth.
// Run with node tests/guest_expression.cjs. The canvas records uploads,
// while bone checks read the real three guest assets, not synthetic rigs.
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path'),{gzipSync}=require('node:zlib');
const T=require('../assets/three.min.js');
const bytes=file=>readFileSync(join(__dirname,'..',file));
const src=file=>bytes(file).toString();
const guestKeys=['gentian','reen'];
let decoded=0;
class Sheet {
 async decode(){
  await new Promise(done=>setImmediate(done));
  const buffer=Buffer.from(this.src.split(',')[1],'base64');
  assert.equal(buffer.toString('ascii',1,4),'PNG');
  this.width=buffer.readUInt32BE(16);this.height=buffer.readUInt32BE(20);decoded++;
 }
}
const dom={createElement(type){
 assert.equal(type,'canvas');
 const image={width:0,height:0,copies:0,drawn:0};
 image.getContext=()=>({drawImage(sheet){
  assert(sheet.width>0&&sheet.height>0,'unpainted source');
  if(sheet===image)image.copies++;else image.drawn++;
 }});
 return image;
}};
function source(names){return names.map(name=>src('src/'+name+'.js')).join('\n')}
const code=source(['avatar','campus_pose','campus_archive','gentian']);
const Atelier=Function('THREE','Image','document','globalThis',code+'\nreturn Atelier')(T,Sheet,dom,{document:dom});
const matrix=(skin,key)=>skin.skeleton.getBoneByName(key).matrixWorld;
const axis=(skin,key)=>matrix(skin,'Skull').clone().invert().multiply(matrix(skin,key)).elements[8];
function track(key,hz){
 const actor=Atelier.create(key,{value:0},0,false);
 const out=[],m=actor.skin,dt=1/hz;
 for(let frame=1;frame<=2*hz;frame++){
  const time=frame/hz,turn=time<=.5?1:0;
  actor.pose({turn,time,dt,expression:'open'});
  m.skeleton.update();
  assert(m.skeleton.boneMatrices.every(Number.isFinite),key+' invalid cloth');
  const local=matrix(m,'Waist').clone().invert().multiply(matrix(m,'Fold36'));
  out.push(local.elements[12]);
 }
 actor.dispose();
 return out;
}
async function guests(){
 await Atelier.load(Object.fromEntries(guestKeys.map(k=>[k,bytes('assets/'+k+'.cast')])),()=>({}));
 assert.equal(decoded,5,'the first rendered frame requires all face and pupil charts');
 for(const key of guestKeys){
  const a=Atelier.create(key,{value:0},0,true),b=Atelier.create(key,{value:0},2,false);
  const first=a.skin.material.map;
  assert.equal(first.image.width,1024);assert.equal(first.image.drawn,key==='reen'?3:2);
  assert.equal(first.image.copies,key==='reen'?4:2);
  assert.equal(first,b.skin.material.map);
  let disposed=0;first.addEventListener('dispose',()=>disposed++);
  await first.userData.ready;
  const full=a.skin.material.map;
  assert.equal(disposed,1);assert.notEqual(first,full);
  assert.equal(full,b.skin.material.map);assert.equal(full.image.width,2048);
  assert.equal(full.image.drawn,first.image.drawn);
  b.level(0);
  for(const [expression,weights] of [['closed',[0,1,0,1]],['soft',[1,0,1,0]],
    ['wink',[0,0,0,1]],['wink-r',[0,1,0,0]],['open',[0,0,0,0]]]){
   a.pose({expression});b.pose({expression:'open'});
   assert.deepEqual(a.skin.morphTargetInfluences,weights);
   assert.deepEqual(b.skin.morphTargetInfluences,[0,0,0,0]);
  }
  a.pose({time:3,dt:1/60,lookAhead:.25,blink:.75});
  assert(axis(a.skin,'EyeL')>.10);assert.deepEqual(a.skin.morphTargetInfluences,[.5,.5,.5,.5]);
  a.pose({time:3,dt:1/60,faceFront:true,lookAhead:.25});
  assert(Math.abs(axis(a.skin,'EyeL'))<1e-6,'lens lock');
  a.pose({time:3,dt:1/60,expression:'look'});
  assert(axis(a.skin,'EyeL')<-.15);
  if(key==='reen'){
   a.pose({action:'photo',cameraGrip:1,time:2,dt:1/60});
   for(const k of ['L','R']){
    const hand=matrix(a.skin,'Hand'+k),cuff=matrix(a.skin,'Cuff'+k),s=k==='L'?1:-1;
    assert((cuff.elements[12]-hand.elements[12])*s>.05,'bell collapsed on the lens');
   }
  }
  a.dispose();b.dispose();
  const x=track(key,30),y=track(key,60),z=track(key,120);
  assert(x[14]>.01&&x[15]>.009,'no cloth carry after turn');
  assert(Math.abs(x.at(-1))<.00005,'cloth never settled');
  const delta=Math.max(...x.map((v,i)=>Math.max(Math.abs(v-y[2*i+1]),Math.abs(v-z[4*i+3]))));
  assert(delta<.003,'frame-rate-dependent hem '+delta);
  console.log('PASS',key,'first/close paint, eye rig, 30/60/120 Hz hem delta (mm)',(1000*delta).toFixed(3));
 }
 assert.equal(decoded,10,'high texture decoded more than once per guest');
}
async function midolan(){
 const sourceText=src('assets/three-gltf.min.js')+'\n'+source(['avatar','midolan_motion','midolan']);
 class WebP {set src(url){this.height=1;queueMicrotask(()=>this.onload())}}
 const model=Function('THREE','document','self','reduceMotion','Image',sourceText+'\nreturn Midolan')(T,{},{URL},()=>true,WebP);
 const bitmap=global.createImageBitmap;
 global.createImageBitmap=async()=>({width:4096,height:4096});
 try{
  model.receive('data:application/gzip;base64,'+gzipSync(bytes('assets/midolan.glb'),{level:1}).toString('base64'));
  assert(await model.load());
  const a=model.create(),b=model.create(),obj=new T.Group();
  obj.add(a.mesh,b.mesh);
  const actor=which=>which.mesh.getObjectByName('MidolanSurface');
  function face(who,expression){
   who.pose({obj,action:'idle',expression},0,0,false);
   obj.updateMatrixWorld(true);actor(who).skeleton.update();
  }
  const bone=(k,who=a)=>actor(who).skeleton.getBoneByName(k);
  face(a,'open');face(b,'open');
  const open=bone('LidUpperL').position.y,neutral=bone('EyeL').quaternion.clone();
  face(a,'closed');const closed=bone('LidUpperL').position.y;
  assert(open-closed>.05,'lid did not seal');
  assert.equal(bone('LidUpperL',b).position.y,open,'a peer inherited the blink');
  face(a,'wink');assert.equal(bone('LidUpperL').position.y,closed);
  assert.equal(bone('LidUpperR').position.y,open);
  face(a,'look');assert(bone('EyeL').quaternion.angleTo(neutral)>.14);
  face(a,'open');assert.equal(bone('LidUpperL').position.y,open);
  assert(bone('EyeL').quaternion.equals(neutral));
  a.dispose();b.dispose();
  console.log('PASS Midolan paused expression changes, independent eyes and neutral restoration');
 }finally{global.createImageBitmap=bitmap}
}
guests().then(midolan).catch(error=>{console.error(error);process.exitCode=1});
