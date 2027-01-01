// node tests/academic_curbs.cjs
// Slice the actual uploaded geometry normal to each continuous road bend.
// A partial overlap between stripes can be just as visible as a gap.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const T=require('../assets/three.min.js');
const src=['core','grading','academic'].map(k=>fs.readFileSync(path.join(__dirname,'../src',k+'.js'),'utf8')).join('\n');
const {roads,triBatches,batches,terrain,passable,forcedLOD}=Function('THREE','WORLD',src+`
 const cycleRecord=null;
 fitStreetGrades();indexCampusRoads();
 assembleAcademic(B).next();
 return {roads:world.roads,triBatches,batches,terrain,passable,forcedLOD};
`)(T,require('../assets/world.json'));
assert.equal(forcedLOD,0,'Street stones changed the following detail level');
const palette=new Map([
 [0xece9d6,'edge'],[0xe3d5ae,'walk'],[0xe7a43a,'centre'],[0x66686a,'lip'],
 ...[0xc4bfb3,0xbcbdb5,0xadaca5,0xc3c4be].map(c=>[c,'curb'])
]);
const tag=(a,j)=>palette.get(a[4*j]<<16|a[4*j+1]<<8|a[4*j+2]);
const tris=[];
for(const q of triBatches.values()){
 for(let i=0;i<q.indexCount;i+=3){
  const key=tag(q.c,q.idx[i]);
  if(!key||q.n[3*q.idx[i]+1]<30000)continue;
  const p=[0,1,2].map(j=>new T.Vector3().fromArray(q.p,3*q.idx[i+j]));
  // Long straight markings still split along every crossed DEM edge.
  if(key!=='curb'){
   const [a,b,c]=p;
   const height=q=>q.y-terrain(q.x,q.z);
   const h=height(a),at=height(a.clone().add(b).add(c).multiplyScalar(1/3));
   assert((a.x-b.x)*(c.z-b.z)>(a.z-b.z)*(c.x-b.x),'Folded road marking');
   assert(h>.029&&h<.059&&Math.max(Math.abs(height(b)-h),Math.abs(height(c)-h),
    Math.abs(at-h))<.0001,'Marking cuts through the road profile');
  }
  tris.push({key,p})
 }
}
const matrix=new T.Matrix4();
for(const b of batches.values())if(b.kind==='b'){
 const m=b.m,col=b.a;
 for(let j=0;j<b.count;j++)if(tag(col,j)==='curb'){
  matrix.fromArray(m,j*16);
  const [a,c,d,e]=[[-.5,-.5],[-.5,.5],[.5,.5],[.5,-.5]].map(([x,y])=>
   new T.Vector3(x,y,-.5).applyMatrix4(matrix));
  tris.push({key:'curb',p:[a,c,d],beam:true},{key:'curb',p:[d,e,a],beam:true})
 }
}
function local([x,z],tx,tz){
 return tris.filter(({p:[q]})=>Math.abs(q.x-x)<8&&Math.abs(q.z-z)<8).map(({key,p,beam})=>({
  key,beam,p:p.map(q=>({s:(q.x-x)*tx+(q.z-z)*tz,u:(q.x-x)*tz-(q.z-z)*tx,
   h:q.y-terrain(q.x,q.z)}))
 }))
}
function section(patches,s){
 const hits={};
 for(const {key,p} of patches){
  const points=[];
  for(let i=0;i<3;i++){
   const a=p[i],b=p[(i+1)%3];
   if((a.s<s)===(b.s<s))continue;
   const t=(s-a.s)/(b.s-a.s);
   points.push(a.u+(b.u-a.u)*t)
  }
  if(points.length===2)(hits[key]??=[]).push(points.sort((a,b)=>a-b))
 }
 for(const key in hits){
  const spans=[];
  for(const r of hits[key].sort((a,b)=>a[0]-b[0])){
   const end=spans.at(-1);
   if(!end||end[1]+.0001<r[0])spans.push(r);
   else{
    assert(end[1]-r[0]<.0001,key+' folds over itself');
    end[1]=Math.max(end[1],r[1])
   }
  }
  hits[key]=spans;
 }
 return hits
}
function direction(a,b){
 const x=b[0]-a[0],z=b[1]-a[1],d=Math.hypot(x,z);
 return [x/d,z/d]
}
let cuts=0,curbTops=0,maxLiftError=0;
for(const [id,corner,kerbs,lines] of [
 [33126278,1,1,'edge'],[33126278,2,2,'edge'],[33126278,6,2,'edge'],[33126278,7,2,'edge'],
 [331262781,3,2,null],[331262781,5,2,'edge'],[33126275,2,2,'edge'],[33126275,6,2,'walk']
]){
 const {p,w,n}=roads.find(r=>r.id===id),v=p[corner];
 const [a,b]=direction(p[corner-1],v),[c,d]=direction(v,p[corner+1]);
 const [tx,tz]=direction([0,0],[a+c,b+d]),patches=local(v,tx,tz);
 const name=n+' '+v;
 for(const {key,p,beam} of patches){
  if(beam||!p.every(q=>Math.abs(q.s)<1.94))continue;
  const h={edge:.048,walk:.042,lip:.03,centre:.045,curb:.115}[key];
  for(const q of p)assert(Math.abs(q.h-h)<.0001,name+' '+key+' vertex off grade');
  if(key!=='curb')continue;
  curbTops++;
  const u=p.reduce((n,q)=>n+q.u/3,0),s=p.reduce((n,q)=>n+q.s/3,0);
  const ground=(u,s)=>terrain(v[0]+tz*u+tx*s,v[1]-tx*u+tz*s);
  const y=p.reduce((n,q)=>n+(ground(q.u,q.s)+q.h)/3,0);
  maxLiftError=Math.max(maxLiftError,Math.abs(y-ground(u,s)-h))
 }
 for(let j=-75;j<=75;j++){
  const t=j*.007+.00023,hit=section(patches,t),where=name+' at '+t;
  const check=(key,count,width,radius)=>{
   const spans=hit[key]||[];
   assert.equal(spans.length,count,where+' '+key+' interrupted');
   for(const [a,b] of spans){
    assert(Math.abs(b-a-width)<.006,where+' '+key+' wrong width');
    assert(Math.abs(Math.abs((a+b)/2)-radius)<.153,where+' '+key+' off route')
   }
   if(count===2)assert(spans[0][1]<0&&spans[1][0]>0,where+' missing side')
  };
  check('curb',kerbs,.225,w/2+.065);
  check('lip',kerbs,.166,w/2-.13);
  if(lines==='edge')check(lines,2,.124,w/2-.36);
  if(lines==='walk')check(lines,2,.11,w/2-.29);
  if(id===33126278||id===33126275&&corner===2)check('centre',1,.152,0);
  cuts++;
 }
}
assert(curbTops>75&&maxLiftError<.008,'Curved kerbs must follow the slope');
// The break at the north side of Chuyang is an actual walk to the halls.
// Require a low stone on each side and clear space across the whole cut.
const opening=local([-194,-127.1],1,0).filter(t=>t.key==='curb');
for(const side of [-1,1]){
 const near=opening.flatMap(t=>t.p).filter(q=>Math.abs(q.u)<1&&q.s*side>0);
 assert(near.some(q=>Math.abs(q.s)<5&&q.h<.028),'Missing dropped stone at the footpath');
}
for(const [x,z,r] of [[-194,-127.1,1.76],[-133.2,-121.9,3.05],[-58.5,-122.7,3.05],
 [-60.8,-213.3,2.75],[-213.9,-208.5,2.8],[-67,-462.2,2.95]]){
 const stones=local([x,z],1,0).filter(t=>t.key==='curb');
 for(let i=-30;i<=30;i++){
  const dx=r*i/30;
  const spans=section(stones,dx).curb||[];
  assert(spans.every(([a,b])=>a>r||b< -r),'Raised kerb across an opening at '+x+','+z);
  assert(passable(x+dx,z,.32)&&passable(x,z+dx,.32),'Blocked crossing');
 }
}
const count=[...triBatches.values()].reduce((n,q)=>n+q.indexCount/3,0)
 +[...batches.values()].reduce((n,b)=>n+12*b.count,0);
assert(count<60000&&batches.size+triBatches.size<=75,'Academic road geometry budget');
console.log('Academic road bends',cuts,'sections,',curbTops,'curb tops, worst rise error',maxLiftError.toFixed(4),'m');
