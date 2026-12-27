/* node tests/cat_model.cjs — geometry and pose checks for all resident coats,
 * using the shipped Three.js and the public cat controller. No WebGL needed. */
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const T=require('../assets/three.min.js');
const source=readFileSync(join(__dirname,'../src/cats.js'),'utf8');
const build=Function('THREE','roadHash','waters','overlaps',source+'\nreturn buildCats')(
  T,{at:()=>[]},{},()=>false);
const scene=new T.Scene(),spots=Array.from({length:9},(_,i)=>({name:'cat'+i,x:64*i,z:0,kind:i%8}));
let tick;
const cats=build({floor:()=>0,free:()=>true,add:o=>scene.add(o),tick:f=>tick=f},spots);
function frame(i,z,t,dt=0){
  tick(t,dt,{x:spots[i].x,z,h:.45});
  scene.updateMatrixWorld(true);
  const visible=[];
  scene.traverseVisible(o=>{if(o.isSkinnedMesh)visible.push(o)});
  assert.equal(visible.length,1);
  const m=visible[0];
  m.skeleton.update();
  assert(m.skeleton.boneMatrices.every(Number.isFinite));
  return m;
}
const v=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),face=new T.Vector3();
function verify(mesh,near){
  const {position:p,normal:n,skinIndex:j,skinWeight:w,color}=mesh.geometry.attributes;
  const ids=mesh.geometry.index.array,uses=new Uint16Array(p.count);
  assert.equal(mesh.skeleton.bones.length,34);
  assert.equal(color.count,p.count);
  assert(p.count<(near?14000:3200));
  assert(ids.length/3<(near?25600:5700));
  for(let i=0;i<p.count;i++){
    assert(Math.abs(v.fromBufferAttribute(n,i).length()-1)<1e-5);
    assert(j.getX(i)<34&&j.getY(i)<34);
    assert(Math.abs(w.getX(i)+w.getY(i)-1)<1e-5);
  }
  for(let k=0;k<ids.length;k+=3){
    face.setScalar(0);
    for(let r=k;r<k+3;r++){
      assert(ids[r]<p.count);
      uses[ids[r]]++;
      face.add(v.fromBufferAttribute(n,ids[r]));
    }
    a.fromBufferAttribute(p,ids[k]);
    b.fromBufferAttribute(p,ids[k+1]).sub(a);
    c.fromBufferAttribute(p,ids[k+2]).sub(a);
    assert(b.cross(c).dot(face)>0,'collapsed or reversed surface');
  }
  assert(uses.every(x=>x>=2),'unused vertex or detached triangular hair');
}
const coats=new Set(),near=[],far=[];
for(let i=0;i<spots.length;i++){
  cats.focus(-1);
  const distant=frame(i,10,1);
  far.push(distant.geometry);
  verify(distant,false);
  cats.focus(i);
  const m=frame(i,1.2,1.1);
  near.push(m.geometry);
  verify(m,true);
  const colors=m.geometry.attributes.color.array;
  coats.add(colors.reduce((sum,x)=>sum+x,0));
  const bone=name=>m.skeleton.getBoneByName(name);
  for(let k=1;k<=14;k++)frame(i,1.2,1.1+.1*k,.1);
  assert(Math.max(bone('paw11').position.y,bone('paw-11').position.y)>.16);
  cats.pet(i);
  for(let k=1;k<=6;k++)frame(i,1.2,2.5+.1*k,.1);
  assert(bone('eye1').scale.y<.01&&bone('blink1').scale.y>.99);
  assert(bone('tongue').scale.y>.1);
}
assert.equal(coats.size,8);
assert.equal(new Set(near).size,8);
assert.equal(new Set(far).size,8);
assert.equal(new Set([...near,...far]).size,16);

// A rigid seam can disappear in the bind pose and fold over at full stride.
// Compare the animated front legs to the blended normals seen by the shader.
cats.focus(-1);
const runner=frame(0,3.4,0);
const {attributes:attr,index}=runner.geometry;
const front=attr.skinIndex,weights=attr.skinWeight,indices=index.array;
const points=new Map(),faces=[];
for(let i=0;i<front.count;i++){
  if(/^upper-?11$/.test(runner.skeleton.bones[front.getX(i)].name)){
    points.set(i,{p:new T.Vector3(),n:new T.Vector3()});
  }
}
for(let i=0;i<indices.length;i+=3){
  if(points.has(indices[i]))faces.push([points.get(indices[i]),points.get(indices[i+1]),points.get(indices[i+2])]);
}
assert(faces.length);
const matrix=new T.Matrix4(),rot=runner.skeleton.bones.map(()=>new T.Matrix3());
for(let k=0;k<48;k++){
  frame(0,3.4,k/30,1/30);
  rot.forEach((r,i)=>r.setFromMatrix4(matrix.fromArray(runner.skeleton.boneMatrices,16*i)));
  for(const [i,{p,n}] of points){
    runner.getVertexPosition(i,p).applyMatrix4(runner.matrixWorld);
    n.fromBufferAttribute(attr.normal,i).applyMatrix3(rot[front.getX(i)]);
    v.fromBufferAttribute(attr.normal,i).applyMatrix3(rot[front.getY(i)]);
    n.lerp(v,weights.getY(i)).normalize();
  }
  for(const [p,q,r] of faces){
    face.subVectors(q.p,p.p).cross(a.subVectors(r.p,p.p));
    assert(face.dot(v.addVectors(p.n,q.n).add(r.n))>0,'folded foreleg');
  }
}
assert(cats.loc(0)[1]>.4);
console.log('All 8 coats passed both distances, reusable geometry, waving, petting and a full gait check.');
