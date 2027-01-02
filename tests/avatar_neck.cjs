// node tests/avatar_neck.cjs
// Bend the packed necks, including asymmetric collars and ceremony outfits.
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {gunzipSync}=require('node:zlib');
const {join}=require('node:path');
const T=require('../assets/three.min.js');
const {loadCharacters}=require('./character_fixture.cjs');

function check(cast){
 const raw=gunzipSync(readFileSync(join(__dirname,'../assets/campus.cast')));
 const {models}=JSON.parse(raw.subarray(8,8+raw.readUInt32LE(4)));
 const a=new T.Vector3(),b=new T.Vector3(),normal=new T.Vector3();
 const poses=[[0,0,0],[0,.46,.11],[0,-.46,-.11],[-.38,.19,.08],[.36,.32,.07],
  [.36,-.32,-.07],[.49,-.15,0],[.54,0,0]];
 let samples=0,minArea=Infinity;
 const keys=Object.keys(models).concat(cast.pedestrians.filter(c=>c.face).map(c=>c.key));
 for(const key of keys){
  const actor=cast.actor(key);
  const mesh=actor.mesh.getObjectByName(key),g=mesh.geometry;
  const {position,skinIndex,skinWeight,paint}=g.attributes;
  const joint=name=>mesh.skeleton.bones.indexOf(mesh.skeleton.getBoneByName(name));
  const skull=joint('Skull'),torso=joint('Torso');
  // The lit transition rows are driven by both joints. Include the
  // adjacent lower and upper rows so a broken seam isn't invisible.
  const band=new Set();
  for(let i=0;i<position.count;i++){
   if(paint.getX(i)!==1||skinWeight.getX(i)===1)continue;
   assert.equal(skinIndex.getX(i),skull,key);
   assert.equal(skinIndex.getY(i),torso,key);
   assert.equal(skinWeight.getZ(i),0,key);
   band.add(i);
  }
  assert(band.size>=40,key+' missing blended jaw');
  const faces=[],points=new Map(),idx=g.index.array;
  const prev=i=>new T.Vector3().fromBufferAttribute(position,i);
  for(let j=0;j<idx.length;j+=3){
   const i=idx[j],k=idx[j+1],l=idx[j+2];
   if(!band.has(i)&&!band.has(k)&&!band.has(l))continue;
   for(const v of [i,k,l])if(!points.has(v))points.set(v,new T.Vector3());
   const start=prev(i),n=prev(k).sub(start).cross(prev(l).sub(start));
   assert(n.lengthSq()>1e-15,key+' degenerate throat');
   faces.push([points.get(i),points.get(k),points.get(l),n.divideScalar(n.lengthSq())]);
  }
  for(const head of poses){
   actor.pose({head});mesh.skeleton.update();
   for(const [i,p] of points)mesh.getVertexPosition(i,p);
   const turn=new T.Quaternion().setFromEuler(new T.Euler(...head));
   for(const [p,q,r,direction] of faces){
    // A signed area on the moving normal catches folds before the
    // triangle disappears behind the cheek in a single camera view.
    normal.copy(direction).applyQuaternion(turn);
    const area=a.subVectors(q,p).cross(b.subVectors(r,p)).dot(normal);
    minArea=Math.min(minArea,area);
    assert(area>.05,key+' folded throat at '+head+' ('+area+')');
    samples++;
   }
  }
  actor.dispose();
 }
 console.log('PASS',keys.length,'necks,',samples,'triangles checked, min relative area',minArea.toFixed(3));
}
loadCharacters().then(check).catch(e=>{console.error(e);process.exitCode=1});
