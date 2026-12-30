// node tests/streetlights.cjs
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const T=require('../assets/three.min.js');
const text=name=>fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8');
const {make,heads,Builder,MM,glows}=Function('THREE','WORLD',text('core')+'\n'+text('streetlights')+
 '\nconst cycleRecord=null;return {make:streetLightShape,heads:streetHeads,Builder,MM,glows}')(T,require('../assets/world.json'));

// Start with the indexed islands. Match the two copies of the seal at
// the glass/metal boundary, where the material changes discontinuously.
function components(g){
 const idx=g.index.array,p=g.attributes.position,verts=Array.from({length:p.count},(_,i)=>new T.Vector3().fromBufferAttribute(p,i));
 const ids=Array.from(verts,(_,i)=>i),leader=i=>ids[i]===i?i:ids[i]=leader(ids[i]);
 const unique=new Map(),parts=new Map();
 for(let i=0;i<verts.length;i++){
  const key=verts[i].toArray().map(x=>x.toFixed(6)).join(',');
  if(unique.has(key))ids[i]=leader(unique.get(key));else unique.set(key,i)
 }
 for(let i=0;i<idx.length;i+=3){
  ids[leader(idx[i+1])]=leader(idx[i]);ids[leader(idx[i+2])]=leader(idx[i])
 }
 for(let i=0;i<idx.length;i+=3){
  const id=leader(idx[i]),part=parts.get(id)||{tri:[],box:new T.Box3()};
  const points=[0,1,2].map(n=>verts[idx[i+n]]);
  part.tri.push(points);
  for(const p of points)part.box.expandByPoint(p);
  parts.set(id,part)
 }
 return [...parts.values()]
}

function cross(A,B){
 const edge=new T.Ray(),target=new T.Vector3(),span=new T.Box3();
 for(const tri of A.tri){
  if(!span.setFromPoints(tri).intersectsBox(B.box))continue;
  for(let i=0;i<3;i++){
   edge.origin.copy(tri[i]);edge.direction.subVectors(tri[(i+1)%3],tri[i]);
   const l=edge.direction.lengthSq();edge.direction.normalize();
   if(!edge.intersectsBox(B.box))continue;
   for(const [x,y,z] of B.tri)if(edge.intersectTriangle(x,y,z,false,target)&&target.distanceToSquared(edge.origin)<=l+1e-10)return true
  }
 }
}
let checked=0,rays=0,shells=0;
for(const [style,rows] of Object.entries(heads))for(let level=0;level<4;level++){
 const g=make(style,level),parts=components(g),id=style+'/'+level;
 const idx=g.index.array,{position:p,normal,finish}=g.attributes;
 const caps=rows.length===1?[1860,310,135,65]:[2720,450,228,105];
 assert(idx.length>0&&idx.length%3===0&&idx.length<=3*caps[level],id+' triangle budget');
 assert.equal(normal.count,p.count);
 assert.equal(finish.count,p.count);
 const v=new T.Vector3(),u=v.clone(),w=v.clone(),n=v.clone();
 for(let i=0;i<idx.length;i+=3){
  v.fromBufferAttribute(p,idx[i]);
  u.fromBufferAttribute(p,idx[i+1]).sub(v);
  w.fromBufferAttribute(p,idx[i+2]).sub(v);
  u.cross(w);
  assert(u.lengthSq()>1e-19,id+' collapsed face');
  for(let j=i;j<i+3;j++){
   n.fromBufferAttribute(normal,idx[j]);
   assert(Math.abs(n.length()-1)<1e-5&&u.dot(n)>0,id+' reversed face');
   assert.equal(finish.getW(idx[j]),finish.getW(idx[i]))
  }
 }
 // AABB overlap alone lets a bolt float over a curved cover. Test
 // contacts between actual triangle edges and the neighbouring skin.
 const start=parts.findIndex(part=>part.box.min.y<0);
 assert(start>=0,id+' missing footing');
 const connected=parts.splice(start,1);
 for(const part of connected)for(let i=parts.length-1;i>=0;i--){
  const other=parts[i];
  if(part.box.intersectsBox(other.box)&&(cross(part,other)||cross(other,part))){
   connected.push(other);parts.splice(i,1)
  }
 }
 assert.equal(parts.length,0,id+' detached pieces');
 shells+=connected.length;
 // The glow has to lie inside a lamp, even after placing and scaling
 // a post on an incline. A vertical ray from below must hit glass first.
 const f=new Builder(4.42,-3.37,.743,2.163),turn=-1.25,scale=7.42/7.71;
 const worldFromLamp=new T.Matrix4().makeRotationY(f.a+turn).scale(v.set(1,scale,1)).setPosition(f.x,f.y,f.z);
 const lampFromWorld=worldFromLamp.invert();
 const mesh=new T.Mesh(g,new T.MeshBasicMaterial()),ray=new T.Raycaster();
 glows.length=0;
 f.streetLight(style,turn,scale);
 assert.equal(glows.length,rows.length);
 for(const [x,y,z] of glows){
  const origin=v.set(x,y,z).applyMatrix4(lampFromWorld);
  for(const side of [-1,1]){
   ray.set(w.copy(origin).addScaledVector(u.set(0,side,0),.5),n.copy(u).negate());
   const hit=ray.intersectObject(mesh)[0];
   assert(hit&&hit.distance>.201&&hit.distance<.5,id+' light outside housing');
   assert.equal(finish.array[hit.face.a*4+3],side>0?MM.metal:MM.lit,id+' wrong surface');
   rays++
  }
 }
 checked++
}
console.log(checked,'road lamp meshes,',shells,'connected parts,',rays,'housing and glass rays.');
