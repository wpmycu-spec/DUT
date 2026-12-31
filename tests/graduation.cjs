// node tests/graduation.cjs [path/to/campus.cast]
// Run both graduate costumes through the real player controller and the
// meshopt archive. Only texture decoding and GPU drawing are stubbed.
'use strict';
const assert=require('node:assert/strict');
const {join}=require('node:path'),{readFileSync}=require('node:fs');
const T=require('../assets/three.min.js');
const file=name=>readFileSync(join(__dirname,'..',name),'utf8');
const decoder=Function(file('assets/meshopt_decoder.js')+'\nreturn MeshoptDecoder')();
const src=['student_mesh','avatar','campus_pose','campus_archive','campus_cast']
 .map(key=>file('src/'+key+'.js')).join('\n');
const {CampusCast,buildAvatars}=Function('THREE','MeshoptDecoder','Image',src+
 '\nreturn {CampusCast,buildAvatars}')(T,decoder,class{async decode(){}});
const archive=readFileSync(process.argv[2]||join(__dirname,'../assets/campus.cast'));
(async()=>{
 CampusCast.receive(archive);
 assert.ok(await CampusCast.load());
 assert.equal(CampusCast.mortarboard('qinghe'),null);
 const studio=buildAvatars(null,null,true);
 for(const [key,student] of [['graduate','chenzhou'],['alumna','qinghe']]){
  const who=CampusCast.get(student);
  const p={id:'self',character:student,look:who.look,color:who.color,x:0,y:0,z:0,
   yaw:.46,room:'',action:'cheer',costume:'graduate'};
  const prop=CampusCast.mortarboard(key);
  assert.equal(prop.key,key);
  const cap=prop.mesh.geometry;
  assert.equal(cap.index.count%3,0);
  assert(cap.index.count>300);
  const {position}=cap.attributes;
  for(const [frame,hatAway] of [false,true,false].entries()){
   studio.update([{...p,hatAway}],frame/30,1/30);
   const body=studio.actor('self').getObjectByName(key);
   const rig=body.skeleton,head=rig.getBoneByName('Skull'),hat=rig.getBoneByName('CapTop');
   assert.equal(rig.bones.length,32);
   rig.update();
   const size=hat.matrixWorld.determinant()/head.matrixWorld.determinant();
   assert(Math.abs(size-(hatAway?1e-9:1))<1e-6,'independent toss and reseat');
   if(hatAway)continue;
   const bone=rig.bones.indexOf(hat);
   const g=body.geometry,attrs=g.attributes;
   let count=0,indices=0;
   for(let i=0;i<attrs.skinIndex.count;i++){
    if(attrs.skinIndex.getX(i)!==bone)continue;
    assert.equal(attrs.skinWeight.getX(i),1);
    const source=new T.Vector3().fromBufferAttribute(attrs.position,i);
    const copy=new T.Vector3().fromBufferAttribute(position,count++);
    copy.y+=prop.pivot;
    assert(source.distanceTo(copy)<1e-6,'extracted tassel and hat match the worn mesh');
   }
   assert.equal(position.count,count);
   for(let i=0;i<g.index.count;i+=3){
    let n=0;
    for(let j=0;j<3;j++)if(attrs.skinIndex.getX(g.index.getX(i+j))===bone)n++;
    assert(n===0||n===3,'cap faces must not bridge to hair');
    indices+=n;
   }
   assert.equal(cap.index.count,indices);
  }
  prop.mesh.traverse(o=>o.material.dispose());cap.dispose();
 }
 studio.dispose();
 console.log('PASS graduate cap geometry, toss visibility and return');
})().catch(e=>{console.error(e);process.exitCode=1});
