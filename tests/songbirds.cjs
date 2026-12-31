// Check the actual vertex skin, contacts and flight paths, without a GPU.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8');
const T=require('../assets/three.min.js'),world=require('../assets/world.json');
const game=Function('THREE','WORLD',read('core')+'\n'+read('songbirds')+`
 function campusClothingLight(){}
 return {songbirdShape,songbirdRig,songbirdSites,buildSongbirds}
`)(T,world);
for(const large of [true,false]){
 const shape=game.songbirdShape(large),g=shape.g;
 const {mesh,pose}=game.songbirdRig(shape,new T.MeshLambertMaterial());
 const {position,normal,skinIndex}=g.attributes;
 assert(position.count===normal.count&&position.count===skinIndex.count);
 assert(g.index.count<3*3650);
 const tri=new T.Triangle();
 for(let i=0;i<g.index.count;i+=3){
  tri.setFromAttributeAndIndices(position,...g.index.array.subarray(i,i+3));
  assert(tri.getArea()>1e-12,'collapsed feather');
 }
 const p=new T.Vector3(),bounds=new T.Box3();
 function frame(peck,flight,flap){
  pose(1.7,.58,peck,flight,flap,.1);
  mesh.updateMatrixWorld(true);mesh.skeleton.update();
  bounds.makeEmpty();
  let tip=1;
  for(let i=0;i<position.count;i++){
   mesh.getVertexPosition(i,p);
   assert(Number.isFinite(p.x+p.y+p.z));
   if(skinIndex.getX(i)===1)tip=Math.min(tip,p.y);
   bounds.expandByPoint(p)
  }
  return tip
 }
 const head=frame(0,0,0),length=bounds.max.z-bounds.min.z;
 assert(large?length>.42&&length<.50:length>.14&&length<.20);
 assert(bounds.min.y>=0&&bounds.min.y<.002);
 for(let i=0;i<=16;i++){
  const bill=frame(i/16,0,0);
  assert(bounds.min.y>=-1e-5,'bill or feather underground');
  if(i===16)assert(bill<.005&&bill<head*.1,bill)
 }
 frame(0,1,0);
 const span=bounds.max.x-bounds.min.x;
 assert(large?span>.48&&span<.62:span>.204&&span<.29);
 console.log(large?'喜鹊':'树麻雀',g.index.count/3,'triangles, length and wingspan (m)',length,span);
}
const scene=new T.Scene();
let tick;
const B={add:m=>scene.add(m),floor:()=>0,free:()=>true,tick:f=>tick=f};
const sites=game.buildSongbirds(B),root=scene.getObjectByName('林间小鸟');
assert(sites.length>=12&&sites.some(s=>s.name==='湖东'));
assert.equal(game.songbirdSites({...B,free:()=>false}).length,0);
const blocked=game.songbirdSites({...B,floor:(x,z)=>x*3+z*3});
assert.equal(blocked.length,0,'unsuitable steps');
// A blocked endpoint can send adjacent birds off at different angles.
// Check the complete flight lines, including staggered departures.
const gaps=game.songbirdSites({...B,free:(x,z)=>Math.sin(x*.59+z*.21)<.96});
for(const {birds,big} of gaps)for(const [i,p] of birds.entries()){
 for(const q of birds.slice(i+1))for(let a=0;a<=20;a++)for(let b=0;b<=20;b++){
  const dx=p.x+p.vx*a/20-q.x-q.vx*b/20,dz=p.z+p.vz*a/20-q.z-q.vz*b/20;
  assert(Math.hypot(dx,dz)>(big?.76:.36),'overlapping flight paths')
 }
}
for(const site of sites){
 const a=site.birds[0],ctx={x:a.x,z:a.z,h:1.68,night:0,rain:0};
 const rig=root.children.find(o=>o.name===(site.big?'喜鹊':'树麻雀'));
 tick(0,0,ctx);assert(root.visible&&rig.visible);
 ctx.person={x:a.x,y:0,z:a.z,flying:true};
 tick(0,0,ctx);assert.equal(a.start,null);
 ctx.person.flying=false;
 let last=rig.position.clone(),peak=0;
 for(let i=0;i<110;i++){
  tick(i/60,1/60,ctx);
  assert(rig.visible&&rig.position.distanceTo(last)<.19,'flight discontinuity');
  peak=Math.max(peak,rig.position.y);last.copy(rig.position);
 }
 assert(peak>1.82&&peak<2.1);
 assert(Math.hypot(rig.position.x-a.x-a.vx,rig.position.z-a.z-a.vz)<.15);
 assert(rig.position.y<.1&&a.away&&a.start===null);
 ctx.person={x:a.x+a.vx,y:0,z:a.z+a.vz};
 for(let i=0;i<=100;i++)tick(2+i/60,1/60,ctx);
 assert(Math.hypot(rig.position.x-a.x,rig.position.z-a.z)<.15);
 assert(!a.away&&a.start===null);
 tick(3,0,{...ctx,indoor:'read'});assert(!root.visible);
 tick(3,0,{...ctx,night:.95});assert(!root.visible);
 tick(3,0,{...ctx,rain:1});assert(!root.visible);
}
tick(4,0,{x:0,z:500,h:3});assert(!root.visible);
// At the bridge, zoom reaches a second group on the north shore.
// The two rigs must stay with the nearby birds in the main view, even
// if the lake needs another pair behind the camera in its reflection.
{
 const bridge=sites.find(site=>site.name==='彩虹桥');
 const north=sites.find(site=>site.name==='湖北');
 assert.equal(bridge.birds.length,2);assert.equal(north.birds.length,2);
 const camera=new T.PerspectiveCamera(60,16/9,.18,620);
 const active=()=>root.children.filter(m=>root.visible&&m.name==='喜鹊'&&m.visible);
 for(const mirrorWater of [null,{y:0}]){
  const arm=mirrorWater?3.5:-4.6;
  const x=bridge.x+arm*.786,z=bridge.z+arm*.618,h=1.65;
  const ctx={camera,x,z,h,night:0,rain:0,mirrorWater};
  camera.position.set(x,h,z);camera.lookAt(bridge.x,.28,bridge.z);camera.updateMatrixWorld();
  for(const fov of [65,51,48,43,42,40,29,42,48,51,65]){
   camera.fov=fov;camera.updateProjectionMatrix();
   tick(4,0,ctx);
   const flock=active();
   assert.equal(flock.length,2);
   assert(flock.every(m=>m.position.distanceTo(camera.position)<7),'far birds replaced the bridge pair')
  }
  tick(4,0,{...ctx,night:.92});assert.equal(active().length,2);
  tick(4,0,{x:north.x,z:north.z,h,night:.92,rain:0});
  assert(!root.visible,'new flock after a night-time teleport')
 }
}
console.log('PASS feeding spots, nearby takeoff and landing, night, rain, interiors and distant culling');
