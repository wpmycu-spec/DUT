// Run on the packed geometry emitted by the same room builder as terrace.cjs.
'use strict';
const assert=require('node:assert/strict'),T=require('../assets/three.min.js');
const {build}=require('./terrace.cjs');
const {stage:{entries,rooms,switchRoom},batches,triBatches,MM}=build();
const near=(a,b)=>Math.abs(a-b)<.0004;
function pieces(id){
 const parts=[];
 for(const [key,q] of batches)if(key.startsWith(id+'/'))for(let i=0;i<q.count;i++){
  const m=q.transforms.subarray(i*q.stride,(i+1)*q.stride);
  const axis=j=>Math.hypot(m[j],m[j+1],m[j+2]);
  parts.push({kind:q.kind,m,x:m[12],y:m[13],z:m[14],w:axis(0),h:axis(4),d:axis(8),finish:q.finishes[4*i+3]});
 }
 return parts;
}
const study=pieces('r58'),hall=pieces('r59'),lecture=pieces('r60');
for(const [parts,w,n] of [[study,3.715,6],[hall,1.126,24],[lecture,2.85,10]]){
 const tops=parts.filter(p=>near(p.w,w));
 assert.equal(tops.length,n);assert(tops.every(p=>p.finish===MM.wood));
}
// A point in a closed cushion has an odd number of exits along a generic ray.
const cloth=triBatches.get('r58/0'),v=i=>new T.Vector3().fromArray(cloth.p,3*i);
function insidePad(point){
 const ray=new T.Ray(point,new T.Vector3(.013,1,.043).normalize()),hit=new T.Vector3();
 let hits=0;
 for(let k=0;k<cloth.indexCount;k+=3){
  const i=cloth.idx[k];
  if(cloth.c[4*i+3]!==MM.plush||Math.abs(cloth.p[3*i]-point.x)>1||
     Math.abs(cloth.p[3*i+2]-point.z)>1)continue;
  if(ray.intersectTriangle(v(i),v(cloth.idx[k+1]),v(cloth.idx[k+2]),false,hit))hits++;
 }
 return hits%2===1;
}
assert.equal(entries.future.seats.length,36);
for(const seat of entries.future.seats){
 const post=study.find(p=>near(p.x,seat.x)&&near(p.z,seat.z)&&near(p.w,.04));
 const brace=study.find(p=>near(p.x,seat.x)&&Math.abs(p.z-seat.z)<.25&&near(p.w,.118));
 assert(post&&brace&&brace.finish===MM.metal);
 for(const p of [post,brace]){
  const at=t=>new T.Vector3(p.x+t*p.m[4],p.y+t*p.m[5],p.z+t*p.m[6]);
  assert(insidePad(at(.5)));if(p===brace)assert(insidePad(at(-.5)));
 }
}
const feet=study.filter(p=>near(p.w,1.417));
assert.equal(feet.length,4);
for(const p of feet){
 assert(p.y-p.h/2<=.002&&p.finish===MM.metal);
 assert(insidePad(new T.Vector3(p.x,p.y+p.h/2,p.z)));
}
const wheels=lecture.filter(p=>p.kind.startsWith('c:6:')&&near(p.w,.035)&&p.finish===MM.flat);
assert.equal(wheels.length,150);
for(const {m,y} of wheels){
 let bottom=Infinity;
 for(let j=0;j<6;j++)bottom=Math.min(bottom,y+m[1]*Math.sin(j*Math.PI/3)+m[9]*Math.cos(j*Math.PI/3));
 assert(bottom<=.002&&bottom>-.004);
}
const tissues=hall.filter(p=>near(p.w,.242)&&near(p.h,.176));
assert.equal(tissues.length,12);
for(const p of tissues){
 const desk=hall.find(t=>near(t.w,1.126)&&Math.abs(t.x-p.x)<.56&&Math.abs(t.z-p.z)<.43);
 assert(desk&&Math.abs(p.y-p.h/2-desk.y-desk.h/2)<.001);
}
const R=rooms.get(entries.seven.x);
const menu=R.root.children.find(m=>m.geometry?.attributes.position.getZ(0)<-7.6&&near(m.geometry.attributes.position.getY(0),1.118));
assert(menu&&!menu.material.map);switchRoom(R);
assert.equal(menu.material.map.image.width,1024);
const {position:p,uv}=menu.geometry.attributes,boards=new Set(),recipes=new Set();
const lips=hall.filter(b=>near(b.w,.587)&&near(b.h,.016));
assert.equal(lips.length,25);
for(const lip of lips){
 let lo=Infinity,hi=-Infinity;
 for(let i=0;i<p.count;i++){
  if(Math.abs(p.getX(i)+R.X-lip.x)>lip.w/2||Math.abs(p.getZ(i)-lip.z)>lip.d/2)continue;
  lo=Math.min(lo,p.getY(i));hi=Math.max(hi,p.getY(i));recipes.add(Math.floor(uv.getX(i)*8));
 }
 assert(near(lo,lip.y+lip.h/2+.001)&&hi>lo+.035&&hi<1.205);
 const terminal=hall.find(b=>near(b.w,.313)&&Math.abs(b.x-lip.x)<.45);
 if(terminal)assert(lip.z+lip.d/2<terminal.z-terminal.d/2);
}
for(let i=0;i<p.count;i++)if(near(p.getZ(i),-9.507)&&p.getY(i)>2.7)
 boards.add(Math.floor(uv.getX(i)*3)+'/'+Math.floor((1-uv.getY(i))*3));
assert.equal(recipes.size,8);assert.equal(boards.size,5);
console.log('PASS · 36 seat supports, 4 sofa feet, 150 wheels, 40 desks, 12 tissues, 25 pans, 5 boards');
