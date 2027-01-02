/* Exercise the real offline load and character pool, replacing only the
 * browser's image decoder. Run with node tests/midolan.cjs. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {gzipSync}=require('node:zlib'),base=path.resolve(__dirname,'..');
const T=require(path.join(base,'assets/three.min.js'));
const {shutterGap}=require('./character_fixture.cjs');
const src=name=>fs.readFileSync(path.join(base,name),'utf8');
const data=fs.readFileSync(path.join(base,'assets/midolan.glb'));
const doc=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)));
assert.deepEqual(doc.animations.map(c=>c.name),['Idle','Wave','Peace','Step','Walk','Run','Turn']);
assert.equal(doc.asset.extras.license,src('tools/xiyu/ATELIER-LICENSE.txt'));
assert.equal(doc.images.length,1);
assert.ok(doc.images.every(i=>i.bufferView!=null&&!i.uri));
const source=['assets/three-gltf.min.js','assets/meshopt_decoder.js',...['avatar','midolan_motion','midolan','campus_archive','campus_pose','gentian','campus_cast'].map(n=>'src/'+n+'.js')].map(src).join('\n');
let decodes=0;
class Image {
 set src(url){
  this.url=url;
  if(url.startsWith('data:image/webp')){
   this.height=1;queueMicrotask(()=>this.onload());
  }
 }
 async decode(){assert(this.url.startsWith('blob:'))}
}
global.createImageBitmap=async blob=>{
 const bytes=Buffer.from(await blob.arrayBuffer());
 assert.equal(bytes.subarray(8,16).toString(),'WEBPVP8L');
 decodes++;
 return {width:4096,height:4096};
};
const build=Function('THREE','document','Image','self',source+'\nreturn {Midolan,CampusCast,buildAvatars}');
const {Midolan,CampusCast,buildAvatars}=build(T,{},Image,{URL});
async function test(){
 Midolan.receive('data:application/gzip;base64,'+gzipSync(data).toString('base64'));
 CampusCast.receive(fs.readFileSync(path.join(base,'assets/campus.cast')),{
  gentian:fs.readFileSync(path.join(base,'assets/gentian.cast')),
  reen:fs.readFileSync(path.join(base,'assets/reen.cast'))
 });
 assert(await CampusCast.load());
 assert.deepEqual(CampusCast.list.map(c=>c.key),[
  'midolan','gentian','reen','glm','qinghe','yuning','linyue','jiangxu','xiacheng','zhixia','taotao','chenzhou','wenyu'
 ]);
 // Display order must not change persisted IDs, wire slots or the legacy default.
 assert.deepEqual(Object.fromEntries(CampusCast.list.map(c=>[c.key,c.look&31])),{
  qinghe:0,xiacheng:1,linyue:2,yuning:3,chenzhou:4,zhixia:5,jiangxu:6,taotao:7,wenyu:8,midolan:9,gentian:10,reen:11,glm:12
 });
 assert.equal(CampusCast.get('unknown').key,'qinghe');
 assert.equal(CampusCast.forLook(0).key,'qinghe');
 assert.equal(CampusCast.forLook(0x58001f).key,'qinghe');
 assert.deepEqual(CampusCast.list.filter(c=>CampusCast.isGuest(c.key)).map(c=>c.key),['midolan','gentian','reen','glm']);
 assert(!CampusCast.isGuest('unknown'));
 assert.equal(CampusCast.residents.length,9);
 assert(!CampusCast.residents.includes(CampusCast.get('midolan')));
 for(const c of CampusCast.list)for(let height=0;height<8;height++){
  const look=(c.look&~0x1c00)|(height<<10);
  assert.equal(CampusCast.forLook(look),c);
  const robe=(look&~(31<<13))|(3<<13)|(1<<16);
  assert.equal(CampusCast.graduateLook(look),false);
  assert.equal(CampusCast.graduateLook(robe),true);
  assert.equal(CampusCast.forLook(robe),c);
 }
 // Unknown slots and old outfits still use the legacy peer path.
 for(const look of [0,0x16000,0x59601f,0x5b6000,0x100596000,NaN]){
  assert.equal(CampusCast.graduateLook(look),false);
 }
 const cast=buildAvatars(null,null,true),p={id:'self',x:0,y:0,z:0,yaw:0,look:0x580000,character:'qinghe',action:'idle'};
 const visible=id=>cast.actor(id).children.filter(o=>o.visible).map(o=>o.name);
 cast.update([p]);
 assert.deepEqual(visible('self'),['校园角色 · 晴禾'.replace('晴禾','qinghe')]);
 assert.equal(decodes,0);
 p.character='midolan';p.look=CampusCast.get('midolan').look;
 cast.update([p]);
 assert.ok(await Midolan.load());
 cast.update([p]);
 assert.deepEqual(visible('self'),['Midolan']);
 const actor=cast.actor('self'),surface=actor.getObjectByName('MidolanSurface');
 assert.equal(surface.geometry.index.count,76842*3);
 assert.equal(surface.skeleton.bones.length,175);
 assert.equal(surface.skeleton,actor.getObjectByName('MidolanInk').skeleton);
 const studio=buildAvatars(null,null,true);
 studio.update([p]);
 const copy=studio.actor('self').getObjectByName('MidolanSurface');
 assert.notEqual(copy.skeleton,surface.skeleton);
 assert.equal(copy.geometry,surface.geometry);
 assert.equal(decodes,1);
 // A guest on the wire uses the same scheduler as a campus student.
 // Her attached skeleton also follows changes to the world transform.
 const jobs=[],view=new T.PerspectiveCamera(60,16/9,.18,900);
 view.position.set(0,1.6,0);view.updateMatrixWorld();
 const crew=buildAvatars({floor:()=>0,tick:f=>jobs.push(f),add(){}});
 const visitor={id:'guest',look:p.look,x:0,y:0,z:-35,yaw:0,room:'',action:'idle'};
 let clock=0;
 function renderPeer(night){
  crew.update([visitor],++clock/60,1/60,view);
  for(const job of jobs)job(clock/60,1/60,{camera:view,night,person:{},mirrorWater:null});
  const guest=crew.actor(visitor.id).getObjectByName('MidolanSurface');
  crew.root.updateMatrixWorld();guest.skeleton.update();
  if(!guest.skeleton.boneTexture)guest.skeleton.computeBoneTexture();
  return guest;
 }
 for(let i=0;i<100;i++)renderPeer(0);
 const guest=renderPeer(0),tex=guest.skeleton.boneTexture,ver=tex.version;
 for(let i=0;i<60;i++)renderPeer(1);
 assert.equal(tex.version-ver,15);
 assert.equal(guest.material.color.r,1-.57);
 visitor.action='run';visitor.x+=.01;renderPeer(0);
 assert.equal(tex.version-ver,16);
 crew.update([],clock/60);
 // Different distances must not replace the hero's shared GPU index.
 const peer=Midolan.create();
 const other=peer.mesh.getObjectByName('MidolanSurface');
 const indices=new Set();
 for(const [tier,budget] of [77000,21000,6500,2500].entries()){
  peer.level(tier);
  const g=other.geometry;
  assert(g.index.count>0&&g.index.count<=3*budget);
  indices.add(g.index);
  assert.equal(g.attributes.position,surface.geometry.attributes.position);
  assert.equal(g.attributes.skinIndex,surface.geometry.attributes.skinIndex);
  assert.equal(g.attributes.skinWeight,surface.geometry.attributes.skinWeight);
  assert.equal(surface.geometry.index.count,76842*3);
  assert.equal(peer.mesh.getObjectByName('MidolanInk').visible,tier===0);
  assert(g.index.array.every(i=>i<g.attributes.position.count));
 }
 assert.equal(indices.size,4);
 peer.level(0);assert.equal(other.geometry,surface.geometry);peer.dispose();
 let t=0;
 const wrist=k=>surface.skeleton.getBoneByName('Hand'+k).getWorldPosition(new T.Vector3());
 for(const action of ['idle','wave','peace','heart','photo','cheer','jump','step','walk','run','turn','bike','sit','crouch','idle']){
  p.action=action;p.motion=action;p.motionId=(p.motionId||0)+1;
  for(let i=0;i<36;i++){
   if(action==='run'||action==='bike')p.z+=.2;
   if(action==='walk')p.z+=.06;
   cast.update([p],t+=1/30,1/30);
   cast.root.updateMatrixWorld(true);surface.skeleton.update();
   assert.ok(surface.skeleton.boneMatrices.every(Number.isFinite),action);
   assert.ok(Number.isFinite(cast.top('self')));
  }
  if(action==='photo'){
   const gap=shutterGap(actor,surface,'Index03R');
   assert(gap<.002,'Midolan fingertip to shutter gap '+gap);
  }
  for(const k of ['L','R']){
   const hand=wrist(k);
   if(action==='heart'||action==='photo'){
    assert.ok(hand.z>.14&&hand.z<.43,action+' prop depth');
    assert.ok(Math.abs(hand.x)<.256&&hand.x*(k==='L'?1:-1)>.035);
    assert.ok(action==='heart'?hand.y>.97&&hand.y<1.23:hand.y>1.22&&hand.y<1.46);
   }
   if(action==='cheer'||action==='jump')assert(hand.y>1.48,action+' raised wrist');
  }
  assert.ok(visible('self').includes('Midolan')&&!visible('self').includes('body'));
 }
 // Recycle an actor between an authored guest, a network look and the
 // ordinary graduation outfit. Keep resources shared but state per actor.
 let released=0;
 surface.material.addEventListener('dispose',()=>released++);
 cast.update([]);
 assert.equal(released,1);
 cast.update([{...p,character:undefined,id:'guest'}]);
 assert.deepEqual(visible('guest'),['Midolan']);
 cast.update([{...p,costume:'graduate'}]);
 assert.deepEqual(visible('self'),['校园角色 · alumna']);
 cast.update([p]);
 const again=cast.actor('self').getObjectByName('MidolanSurface');
 assert.equal(again.geometry,surface.geometry);
 assert.notEqual(again.skeleton,surface.skeleton);
 for(const c of CampusCast.residents){
  cast.update([{...p,character:c.key,look:c.look}]);
  assert.deepEqual(visible('self'),['校园角色 · '+c.key]);
  const body=cast.actor('self').getObjectByName(c.key);
  const skeleton=body.skeleton;
  skeleton.update();
  assert.ok(skeleton.boneMatrices.every(Number.isFinite),c.key);
  assert.equal(cast.actor('self').getObjectByName('MidolanSurface'),undefined);
 }
 for(const c of CampusCast.list){
  const peer={...p,id:'peer',character:undefined,look:c.look};
  const robe=(peer.look&~(31<<13))|(3<<13)|(1<<16);
  cast.update([{...peer,look:robe}]);
  assert.deepEqual(visible('peer'),['校园角色 · '+(c.male?'graduate':'alumna')]);
  cast.update([peer]);
  // This fixture deliberately omits the GLM decoder. Its network code
  // survives the visual fallback. glm_motion.cjs exercises the loaded rig.
  assert.deepEqual(visible('peer'),[c.key==='midolan'?'Midolan':'校园角色 · '+(c.key==='glm'?'qinghe':c.key)]);
  assert.equal(CampusCast.forLook(peer.look).key,c.key);
 }
 // Work in the admission letter's frame. Both sets of fingertips must
 // reach the cover while leaving the gold title clear, also on a crouch.
 const point=new T.Vector3();
 for(const c of CampusCast.list)for(const action of ['idle','crouch']){
  const player={...p,character:c.key,look:c.look,motion:action,action,costume:'fresh'};
  cast.update([player],t+=1/30,1/30);
  const root=cast.actor('self');root.updateMatrixWorld(true);
  const body=root.getObjectByName(c.key==='midolan'?'MidolanSurface':c.key==='glm'?'qinghe':c.key);
  const cover=root.getObjectByName('letter');
  assert.ok(cover.visible);
  const joint=cover.skeleton.bones[cover.geometry.attributes.skinIndex.getX(0)];
  const space=joint.matrixWorld.clone().invert().multiply(body.matrixWorld);
  const {position,skinIndex}=body.geometry.attributes;
  const gap=[Infinity,Infinity];
  for(let i=0;i<position.count;i++){
   const bone=body.skeleton.bones[skinIndex.getX(i)].name;
   if(!/^(Hand|Knuckles|Digits|Thumb|Index|Middle|Ring|Little)/.test(bone))continue;
   const {x,y,z}=body.getVertexPosition(i,point).applyMatrix4(space);
   const d=Math.max(Math.abs(x)-.213,Math.abs(y)-.126,Math.abs(z)-.011);
   const side=x>0?1:0;
   gap[side]=Math.min(gap[side],d);
   assert.ok(Math.abs(x)>.124,c.key+' '+action+' title');
  }
  assert.ok(gap.every(d=>d>-.002&&d<.003),c.key+' '+action+' letter '+gap);
 }
 assert.equal(decodes,1);
 studio.dispose();cast.dispose();
 console.log('PASS twelve models + GLM fallback, wire IDs, Midolan 7 clips, seat, cycling, disposal and costume events');
}
test().catch(e=>{console.error(e);process.exitCode=1});
