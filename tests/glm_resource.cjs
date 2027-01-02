// node tests/glm_resource.cjs [path/to/glm.glb.gz]
// Exercise the bundled loader, motions, palette and distance tiers. Node
// substitutes only the browser's PNG decoder and the DOM-ready signal.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {gzipSync,gunzipSync}=require('node:zlib'),base=path.resolve(__dirname,'..');
const T=require(path.join(base,'assets/three.min.js'));
const read=name=>fs.readFileSync(path.join(base,name),'utf8');
const data=fs.readFileSync(path.join(base,'assets/glm.glb'));
const gltf=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)));
const actions=['Idle','Walk','Run','Turn','Heart','Tails','Eyes','Arrival'];
const totals=[317944,65999,19277,7758],draws=[12,9,9,9];
assert.deepEqual(gltf.animations.map(c=>c.name),actions);
assert.equal(gltf.animations.reduce((n,c)=>n+c.channels.length,0),3163);
assert.equal(gltf.asset.extras.license,read('tools/xiyu/ATELIER-LICENSE.txt'));
assert.equal(gltf.asset.extras.spdx,'LicenseRef-MITNC-1.1');
assert.equal(gltf.images.length,3);
assert.ok(gltf.images.every(i=>i.bufferView!=null&&!i.uri&&i.mimeType==='image/png'));
assert.equal(gltf.skins[0].joints.length,292);
const payload=gzipSync(data,{level:7});
assert(payload.length<10*1024*1024);
let ready,parsed,decodes=0,mapSize=2048;
const document={readyState:'loading',addEventListener(event,callback){
 assert.equal(event,'DOMContentLoaded');ready=callback;
}};
global.createImageBitmap=async blob=>{
 const bytes=Buffer.from(await blob.arrayBuffer());
 assert.equal(bytes.subarray(1,4).toString(),'PNG');
 const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);
 assert.deepEqual([width,height],[mapSize,mapSize]);decodes++;
 return {width,height};
};
const source=['assets/three-gltf.min.js','src/avatar.js','src/glm_motion.js','src/glm.js'].map(read).join('\n');
const {Glm,MidolanThree,campusJoints}=Function('THREE','document','self',source+
 '\nreturn {Glm,MidolanThree,campusJoints}')(T,document,{URL});
const proto=MidolanThree.GLTFLoader.prototype,parse=proto.parseAsync;
proto.parseAsync=async function(...args){return parsed=await parse.apply(this,args)};
// Optional independent source check. Compare the complete, hierarchical
// GLB takes here, before the campus changes root travel or solves contacts.
async function compare(file,packed){
 const input=fs.readFileSync(file),bytes=input[0]===31?gunzipSync(input):input;
 assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),gltf.asset.extras.sha256);
 mapSize=4096;
 const original=await new MidolanThree.GLTFLoader().parseAsync(
  bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 function sampler({scene,animations}){
  let skeleton;
  scene.traverse(o=>{if(o.isSkinnedMesh)skeleton=o.skeleton});
  const {bones}=skeleton,mixer=new T.AnimationMixer(scene);
  return {bones,begin(i){
   mixer.stopAllAction();
   const clip=mixer.clipAction(animations[i]);
   clip.setLoop(T.LoopOnce,1).play();clip.clampWhenFinished=true;
  },set(time){
   mixer.setTime(time);bones[0].updateMatrixWorld(true);
  }};
 }
 const a=sampler(original),b=sampler(packed),pa=new T.Vector3(),pb=new T.Vector3();
 assert.deepEqual(a.bones.map(x=>x.name),b.bones.map(x=>x.name));
 let count=0,max=0,where;
 for(const [i,clip] of original.animations.entries()){
  assert.equal(clip.duration,packed.animations[i].duration);
  a.begin(i);b.begin(i);
  for(let frame=0;frame<=Math.round(clip.duration*120);frame++){
   const t=frame/120;
   a.set(t);b.set(t);count++;
   for(let k=0;k<a.bones.length;k++){
    pa.setFromMatrixPosition(a.bones[k].matrixWorld);
    pb.setFromMatrixPosition(b.bones[k].matrixWorld);
    const mm=1000*pa.distanceTo(pb);
    assert(Number.isFinite(mm));
    if(k<24)assert(mm<1e-6,'Main joint moved: '+a.bones[k].name);
    if(mm>max){max=mm;where=[clip.name,frame,a.bones[k].userData.name]}
   }
  }
 }
 assert.equal(count,3560);
 assert(max<.36,JSON.stringify({max,where}));
 console.log(count,'samples × 292 joint origins at 120 Hz, max',max.toFixed(5),'mm',where);
}
function player(lod){
 const light={value:0},actor=Glm.create(undefined,undefined,undefined,undefined,light,lod);
 const obj=new T.Group(),parts=[],s={obj};
 obj.add(actor.mesh);
 obj.traverse(o=>{if(o.isSkinnedMesh)parts.push(o)});
 const surface=obj.getObjectByName('GlmSurface'),sk=surface.skeleton;
 assert.equal(parts.length,12);
 assert.ok(parts.every(o=>o.skeleton===sk));
 assert.equal(new Set(parts.map(o=>o.material.map).filter(Boolean)).size,3);
 assert.equal(actor.key,'glm');
 assert.equal(actor.mesh.userData.campusCast,'glm');
 assert.equal(actor.eye,1.431677*(1.65/1.6167));
 assert.equal(actor.top,1.649*(1.65/1.6167));
 assert.equal(sk.bones.length,292);
 assert.equal(sk.bones.at(-1).name,'Tail12');
 function pose(motion,time,expression){
  Object.assign(s,{motion,motionTime:time,expression});
  actor.pose(s,time,1/60,true);
  obj.updateMatrixWorld(true);
  sk.update();
  if(!sk.boneTexture)sk.computeBoneTexture();
  assert.equal(sk.boneTexture.image.width,3);
  assert.equal(sk.boneTexture.image.height,292);
  assert(sk.boneTexture.image.data.every(Number.isFinite));
 }
 function checkLevel(i){
  const show=parts.filter(o=>o.visible);
  assert.equal(show.length,draws[i]);
  assert.equal(show.reduce((n,o)=>n+o.geometry.index.count/3,0),totals[i]);
  for(const o of show){
   const g=o.geometry;
   const n=g.attributes.position.count;
   assert(g.index.array.every(k=>k<n));
   if(o.morphTargetInfluences)assert.equal(g.morphAttributes.position.length,o.morphTargetInfluences.length);
  }
 }
 return {actor,light,sk,parts,surface,obj,pose,checkLevel};
}
async function test(){
 assert(Glm.available&&!Glm.ready&&!Glm.failed);
 const pending=Glm.load();
 assert.equal(pending,Glm.load());
 assert(!Glm.ready&&!decodes&&ready);
 Glm.receive('data:application/gzip;base64,'+payload.toString('base64'));
 document.readyState='complete';ready();
 assert(await pending);
 assert(Glm.ready&&!Glm.failed&&decodes===3);
 assert.equal(pending,Glm.load());
 const a=player(0),b=player(3);
 assert.notEqual(a.sk,b.sk);
 assert.notEqual(a.sk.bones[0],b.sk.bones[0]);
 assert.notEqual(a.surface.material,b.surface.material);
 assert.equal(a.surface.material.map,b.surface.material.map);
 assert.equal(a.surface.geometry.attributes.position,b.surface.geometry.attributes.position);
 assert.notEqual(a.surface.geometry.index,b.surface.geometry.index);
 assert(!Glm.release());
 a.checkLevel(0);b.checkLevel(3);
 b.obj.position.set(98,1.25,-510);
 b.pose('idle',0,'closed');
 const fixed=b.sk.boneMatrices.slice();
 // The preview strips root travel. Its joint offsets, orientations,
 // eyelids, mouth and sleeve shape keys match Three's independent mixer.
 const reference=MidolanThree.clone(parsed.scene);
 const other=reference.getObjectByName('GlmSurface').skeleton;
 const mixer=new T.AnimationMixer(reference);
 for(const [i,clip] of parsed.animations.entries()){
  const t=clip.name==='Heart'?1.65:clip.duration*.549;
  mixer.stopAllAction();mixer.clipAction(clip).play();mixer.setTime(t);
  a.actor.level(i%4);a.checkLevel(i%4);a.pose(clip.name.toLowerCase(),t);
  b.checkLevel(3);
  for(let k=0;k<292;k++){
   const bone=a.sk.bones[k],expected=other.bones[k];
   assert.equal(bone.name,expected.name);
   if(k)assert(bone.position.distanceTo(expected.position)<2e-6,bone.name);
   else assert(bone.position.length()<1e-7);
   assert(Math.abs(bone.quaternion.dot(expected.quaternion))>.999997,bone.name);
  }
  for(const o of a.parts.filter(o=>o.morphTargetInfluences)){
   const values=reference.getObjectByName(o.name).morphTargetInfluences;
   assert(o.morphTargetInfluences.every((x,k)=>Math.abs(x-values[k])<2e-5),o.name);
  }
 }
 assert.deepEqual(b.sk.boneMatrices,fixed);
 a.light.value=1;a.actor.level(0);a.checkLevel(0);
 assert(a.surface.material.color.r<b.surface.material.color.r*.5);
 const palette=a.sk.boneTexture;
 campusJoints.release(a.obj);
 assert.equal(a.sk.boneTexture,null);
 a.pose('idle',.1,'happy');
 assert.notEqual(a.sk.boneTexture,palette);
 assert.deepEqual(a.obj.getObjectByName('headFace_1').morphTargetInfluences,[1,1,1]);
 assert.deepEqual(b.obj.getObjectByName('headFace_1').morphTargetInfluences,[1,1,0]);
 a.actor.dispose();a.actor.dispose();
 assert.equal(a.obj.children.length,0);
 assert(!Glm.release());
 b.pose('run',.49);b.actor.dispose();
 assert(Glm.release());
 const c=player(2);
 c.checkLevel(2);c.pose('heart',1.65);c.actor.dispose();
 assert.equal(decodes,3);
 console.log('GLM v003:',payload.length,'gzip bytes, LOD',totals,'independent palettes and all eight clips passed');
 if(process.argv[2])await compare(process.argv[2],parsed);
}
test().catch(error=>{console.error(error);process.exitCode=1});
