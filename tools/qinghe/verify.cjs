/* Reopen a review GLB and compare every clip sample to the live controller.
 * Usage: node tools/qinghe/verify.cjs motion.glb movie/samples.json
 * Only image decoding is omitted. The glTF interpolants and mixer are real. */
'use strict';
const {readFileSync}=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict'),root=path.resolve(__dirname,'../..');
const T=require(path.join(root,'assets/three.min.js'));
const raw=readFileSync(process.argv[2]),samples=JSON.parse(readFileSync(process.argv[3]));
const lib=readFileSync(path.join(root,'assets/three-gltf.min.js'),'utf8');
global.createImageBitmap=async()=>({width:1024,height:1024});
const {GLTFLoader}=Function('THREE','self',lib+'\nreturn MidolanThree')(T,{URL});
async function check(){
 const {scene,animations}=await new GLTFLoader().parseAsync(
  raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'');
 const mixer=new T.AnimationMixer(scene);
 const bones=samples.names.map(name=>scene.getObjectByName(name));
 assert(bones.every(b=>b?.isBone)&&animations.length>0);
 const point=new T.Vector3(),expected=new T.Vector3(),basis=new T.Matrix4();
 for(const clip of animations){
  const frames=samples.frames.filter(f=>f.name===clip.name);
  const a=mixer.clipAction(clip).setLoop(T.LoopOnce,1);
  a.clampWhenFinished=true;a.play();a.paused=true;
  let worst=0,element=0;
  for(const frame of frames){
   a.time=frame.frame/samples.nominalFPS;
   mixer.update(0);scene.updateMatrixWorld(true);
   for(let i=0;i<bones.length;i++){
    const m=bones[i].matrixWorld,r=basis.fromArray(frame.world[i]);
    worst=Math.max(worst,point.setFromMatrixPosition(m).distanceTo(expected.setFromMatrixPosition(r)));
    for(let j=0;j<16;j++)element=Math.max(element,Math.abs(m.elements[j]-r.elements[j]));
   }
  }
  assert.equal(clip.duration,frames.at(-1).frame/samples.nominalFPS);
  assert(worst<4e-5&&element<5e-5,clip.name+' deviates from the controller: '+worst+', '+element);
  console.log(clip.name,frames.length,'frames, max origin error',(worst*1000).toFixed(5),'mm');
  mixer.stopAllAction();
 }
}
check().catch(e=>{console.error(e);process.exitCode=1});
