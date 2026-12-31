// node tests/campus_cache.cjs [path/to/campus.cast]
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path'),{gunzipSync}=require('node:zlib');
const T=require('../assets/three.min.js');
const read=p=>readFileSync(join(__dirname,'..',p),'utf8');
const src=['assets/meshopt_decoder.js',...['avatar','campus_pose','campus_archive','campus_cast']
 .map(n=>'src/'+n+'.js')].map(read).join('\n');
const cast=Function('THREE','Image',src+'\nreturn CampusCast')(T,class{async decode(){}});
const packed=readFileSync(process.argv[2]||join(__dirname,'../assets/campus.cast'));
const raw=gunzipSync(packed),meta=JSON.parse(raw.subarray(8,8+raw.readUInt32LE(4)));
const keys=Object.keys(meta.models),disposed=new Set();
function watch(obj){
 obj.addEventListener('dispose',()=>{
  assert(!disposed.has(obj),'one disposal per resource');
  disposed.add(obj);
 });
 return obj;
}
function cycle(){
 for(const key of keys)if(key!=='qinghe')cast.actor(key).dispose();
}
(async()=>{
 cast.receive(packed);assert(await cast.load());
 const hero=cast.actor('qinghe'),peer=cast.actor('qinghe');
 const live=hero.mesh.children[0],close=watch(live.geometry),map=watch(live.material.map);
 assert.equal(peer.mesh.children[0].geometry,close);
 const seats=[cast.actor('qinghe'),cast.actor('qinghe')];
 for(const actor of seats){
  actor.pose({});
  const rig=actor.mesh.children[0].skeleton;
  rig.computeBoneTexture();
  const texture=watch(rig.boneTexture);
  actor.freeze();actor.freeze();
  assert(disposed.has(texture));
  assert(!actor.mesh.children[0].isSkinnedMesh);
 }
 const baked=watch(seats[0].mesh.children[0].geometry);
 assert.notEqual(baked,close);
 assert.equal(baked,seats[1].mesh.children[0].geometry);
 // Fitting one chair must not move another seated reader or a live peer.
 const copies=[cast.actor('qinghe'),cast.actor('qinghe')];
 const origin=close.attributes.position.getX(0),rest=baked.attributes.position.getX(0);
 let fits=0;
 for(const actor of copies){
  actor.pose({});
  actor.freeze('seat:class',points=>{points[0]+=.02;fits++});
 }
 const adjusted=watch(copies[0].mesh.children[0].geometry);
 assert.equal(fits,1);
 assert.equal(adjusted,copies[1].mesh.children[0].geometry);
 assert(Math.abs(adjusted.attributes.position.getX(0)-rest-.02)<1e-6);
 assert.equal(close.attributes.position.getX(0),origin);
 assert.equal(baked.attributes.position.getX(0),rest);
 copies[0].dispose();assert(!disposed.has(adjusted));
 copies[1].dispose();assert(disposed.has(adjusted));
 seats[0].dispose();seats[0].dispose();
 const props=['graduate','alumna'].map(k=>cast.mortarboard(k)).filter(Boolean);
 for(const {mesh} of props)watch(mesh.geometry);
 const rim=hero.mesh.children[1];
 hero.level(1);assert(!rim.parent);
 const middle=watch(live.geometry);
 assert.notEqual(middle,close);
 cycle();
 assert(!disposed.has(close),'peer still wears the same skin');
 hero.level(0);
 assert.equal(live.geometry,close);
 peer.dispose();peer.dispose();
 cycle();
 assert(!disposed.has(close),'hero still wears the same skin');
 hero.level(1);hero.dispose();
 cycle();
 if(keys.length>10)assert(disposed.has(close),'an unused close-up is evicted');
 assert(!disposed.has(baked)&&!disposed.has(map)&&!disposed.has(middle));
 for(const {mesh} of props){
  assert(!disposed.has(mesh.geometry),'airborne caps own their buffers');
  mesh.traverse(o=>o.material.dispose());mesh.geometry.dispose();
 }
 seats[1].dispose();
 assert(disposed.has(baked)&&!disposed.has(map));
 // Repeatedly changing through the whole selection grid stays warm.
 const portraits=new Map();
 for(let i=0;i<2;i++)for(const {key} of cast.residents){
  const actor=cast.actor(key),g=actor.mesh.children[0].geometry;
  if(i)assert.equal(g,portraits.get(key));
  else portraits.set(key,g);
  actor.dispose();
 }
 console.log('PASS campus cache, shared skins, static readers and '+props.length+' detachable caps');
})().catch(error=>{console.error(error);process.exitCode=1});
