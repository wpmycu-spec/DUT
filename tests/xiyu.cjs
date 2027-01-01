/* Run with node tests/xiyu.cjs. Exercise the archived GLB reader, pose
 * adapter and actor pool. The browser owns PNG sampling, simulated here only
 * at the Image boundary so that this check needs no GPU or running campus. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const base=path.join(__dirname,'..');
const T=require(path.join(base,'assets','three.min.js'));
const model=fs.readFileSync(path.join(base,'assets','xiyu.glb'));
const code=['avatar','xiyu'].map(n=>fs.readFileSync(path.join(base,'src',n+'.js'),'utf8')).join('\n');
let decodes=0;
class Atlas{
 async decode(){assert.ok(this.src.startsWith('blob:'));decodes++}
}
// Xiyu is an offline authoring example. Connect its old rig to a private
// preview only. Sending an old player flag must never add it to the game.
const {loadCharacters}=require('./character_fixture.cjs');

async function verify(){
 const ordinary=await loadCharacters(),preview={
  ...ordinary,
  get(key){return key==='xiyu'?{...ordinary.get('qinghe'),key}:ordinary.get(key)},
  actor(key,options){
   if(key!=='xiyu')return ordinary.actor(key,options);
   const {trunk,head,hair,limbs}=options;
   const {mesh,pose}=Xiyu.create(trunk,head,hair,limbs);
   return {mesh,key,level(){},
    player(_a,_b,_c,_d,s,t,dt,fresh){pose(s,t,dt,fresh)},
    dispose(){mesh.removeFromParent();mesh.skeleton.dispose();mesh.material.dispose()}};
  }
 };
 assert(!ordinary.list.some(p=>p.key==='xiyu'));
 const {Xiyu,buildAvatars}=Function('THREE','document','Image','CampusCast',
  code+'\nreturn {Xiyu,buildAvatars}')(T,{},Atlas,preview);
 const meshInfo=JSON.parse(model.subarray(20,20+model.readUInt32LE(12)).toString());
 const indices=meshInfo.meshes.reduce((total,m)=>total+meshInfo.accessors[m.primitives[0].indices].count,0);
 Xiyu.receive('data:application/gzip;base64,'+zlib.gzipSync(model).toString('base64'));
 const cast=buildAvatars(null,null,true);
 const self={id:'self',x:0,y:0,z:0,yaw:0,look:11393,action:'idle'};
 const visible=id=>cast.actor(id).children.filter(o=>o.visible).map(o=>o.name);
 cast.update([{...self,xiyu:true}]);
 assert.equal(decodes,0);
 assert(!visible('self').includes('Xiyu'));
 assert(await Xiyu.load());
 assert(await Xiyu.load());
 assert.equal(decodes,1);
 self.character='xiyu';
 cast.update([self]);
 assert.deepEqual(visible('self'),['Xiyu']);
 const skin=cast.actor('self').getObjectByName('Xiyu');
 assert.equal(skin.geometry.index.count,indices);
 assert.equal(skin.skeleton.bones.length,meshInfo.skins[0].joints.length);
 skin.skeleton.computeBoneTexture();
 let frame=0;
 for(const action of ['idle','walk','run','sit','bike','wave','crouch','jump']){
  self.action=action;
  for(let i=0;i<24;i++){
   self.z+=action==='run'?.063:action==='walk'?.026:0;
   cast.update([self],++frame/48,1/48);
   skin.skeleton.update();
   assert.ok(skin.skeleton.boneMatrices.every(Number.isFinite),action);
   assert.ok(Number.isFinite(cast.top('self')));
  }
  assert.ok(visible('self').includes('Xiyu')&&!visible('self').includes('body'));
 }
 self.action='idle';
 cast.update([]);
 cast.update([{...self,character:'qinghe',id:'visitor',xiyu:true}]);
 assert(!visible('visitor').includes('Xiyu'));
 assert(cast.actor('visitor').children.some(o=>o.userData.campusCast==='qinghe'));
 cast.update([self]);
 assert.equal(cast.actor('self').getObjectByName('Xiyu').geometry,skin.geometry);
 self.character='yuning';
 cast.update([self]);
 assert(!visible('self').includes('Xiyu'));
 cast.dispose();
 console.log('PASS archived Xiyu loads once, follows the rig in isolation and stays out of the game');
}
verify().catch(error=>{console.error(error);process.exitCode=1});
