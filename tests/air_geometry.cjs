'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const T=require('../assets/three.min.js');
const src=['core','fittings'].map(k=>fs.readFileSync(path.join(__dirname,'../src',k+'.js'),'utf8')).join('\n');
const {B,MM,batches,intakeGeometry}=Function('THREE','WORLD',src+
 '\nconst cycleRecord=null;return {B,MM,batches,intakeGeometry}')(T,require('../assets/world.json'));
const a=new T.Vector3(),d=a.clone(),e=a.clone(),n=a.clone();
const bands=[];
for(let l=0;l<3;l++){
 const g=intakeGeometry(l),idx=g.index.array,{position:p,normal:q,finish}=g.attributes;
 bands.push(idx.length/3);
 assert(p.count===q.count&&p.count===finish.count);
 for(let i=0;i<p.count;i++){
  n.fromBufferAttribute(q,i);
  assert(Math.abs(n.length()-1)<.0001,'unnormalized normal');
  a.fromBufferAttribute(p,i);
  assert(Math.hypot(a.x,a.y)<=1.034&&a.z<.177&&a.z>-.012,'unbounded fan');
  assert.equal(finish.array[i*4+3],MM.metal);
 }
 for(let i=0;i<idx.length;i+=3){
  a.fromBufferAttribute(p,idx[i]);
  d.fromBufferAttribute(p,idx[i+1]).sub(a);
  e.fromBufferAttribute(p,idx[i+2]).sub(a);
  d.cross(e).normalize();
  for(let j=i;j<i+3;j++){
   n.fromBufferAttribute(q,idx[j]);
   assert(d.dot(n)>.04,'backwards or degenerate face '+[l,i,j,d.dot(n)]);
  }
 }
}
assert(bands.every((n,i)=>n>0&&n<=[1600,420,56][i]),'fan triangle budget');
const dims=[[.776,.487,.31],[1.032,.682,.242],[.82,.55,.216],[.988,.637,.427],
 [.6285,.487,.31],[.618,.524,.356]];
const decks=[[1.521,.963,1.643,'ventRoof'],[3.76,.15,2.4,'ventPair'],[1.66,.127,3.21,'ventTandem'],
 [1.963,.924,2.532,'ventTandem'],[1.7,.193,1.79,'ventPair'],[3.61,.193,1.79,'ventPair']];
const mat=new T.Matrix4();
for(const yaw of [0,-.527,Math.PI/2,Math.PI,3.817])for(const side of [-1,1]){
 const b=B.frame(219.14,316.653,yaw,14.327);
 for(const [w,h,z] of dims){
  b.airUnit(-.786,1.17,.42,w,h,z,'#caccbf',side);
  const box=[...batches.values()].find(q=>q.kind==='b');
  assert.equal(box.a[3],side===1?MM.airRight:MM.airLeft);
  const c=[...batches.values()].find(q=>q.kind==='air-guard');
  mat.fromArray(c.m,16*(c.count-1));
  const centre=b.wp([-.786+side*.109*w,1.17,.42+z/2]);
  assert(a.setFromMatrixPosition(mat).distanceTo(d.set(...centre))<.00004,'intake not flush');
  const r=mat.getMaxScaleOnAxis();
  assert(r*1.034+.109*w<w/2&&r*1.034<h/2,'guard clips edge');
  a.set(0,0,1).transformDirection(mat);
  assert(a.distanceTo(d.set(Math.sin(yaw),0,Math.cos(yaw)))<.00001,'reversed outlet');
  batches.clear()
 }
 for(const [w,h,z,layout] of decks){
  b.extractor(1.32,4.642,.931,w,h,z,'#cecec6',layout);
  const boxes=[...batches.values()].filter(q=>q.kind==='b');
  assert.equal(boxes[0].a[3],MM[layout]);
  const c=[...batches.values()].filter(q=>q.kind==='air-guard');
  assert.equal(c.reduce((n,e)=>n+e.count,0),layout==='ventRoof'?1:2);
  for(const g of c)for(let i=0;i<g.count;i++){
   mat.fromArray(g.m,i*16);
   a.set(0,0,1).transformDirection(mat);
   assert(a.distanceTo(d.set(0,1,0))<.00001,'reversed roof fan');
   assert(Math.abs(mat.elements[13]-(b.y+4.642+h/2))<.00001,'roof fan hovering');
   d.setFromMatrixPosition(mat).sub(a.set(...b.wp([1.32,4.642,.931])));
   const r=mat.getMaxScaleOnAxis();
   assert(Math.abs(d.x*b.c-d.z*b.s)+r*1.034<w/2&&Math.abs(d.z*b.c+d.x*b.s)+r*1.034<z/2,'overhanging fan');
  }
  batches.clear()
 }
}
console.log('外机护网与扇叶面数',bands,'，5 种朝向、',10*dims.length,'套墙面机位及',10*decks.length,'组屋面机位通过');
