// Probe each reveal independently of the implementation. The masonry
// and glazing must close the entire wall in one packed geometry batch.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const T=require('../assets/three.min.js');
const read=file=>fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
const wall=Function('THREE','WORLD',read('src/core.js')+`
 const cycleRecord=null;
 return (angle,variant,steps,grade,level=0)=>{
  const f=B.frame(43,81,angle,1.3);
  terrain=(x,z)=>1.3+grade(f.c*(x-f.x)-f.s*(z-f.z),f.s*(x-f.x)+f.c*(z-f.z));
  triBatches.clear();
  const panels=[],face=polygonFace;
  polygonFace=function(p,c,m,uv){
   panels.push({p,uv,m});
   return face.apply(this,arguments)
  };
  try{
   forcedLOD=level;
   f.facade([-24,0,0],[24,0,0],steps*3,12,steps,'#c3ab97',variant,17);
  }finally{polygonFace=face;forcedLOD=0}
  return {panels,batches:triBatches,f,stone:MM.ashlar};
 };
`)(T,JSON.parse(read('assets/world.json')));
let cut=0,open=0;
for(const variant of [0,1,2,3,4,5])for(const angle of [-1.9,.37,2.45])for(const steps of [1,2,6]){
 const grade=(u,v)=>.84+.176*u+.26*Math.sin(u*.5)+.15*v;
 const {f,panels,batches,stone}=wall(angle,variant,steps,grade);
 assert.equal(batches.size,1);
 const batch=batches.values().next().value;
 assert(batch.uv instanceof Uint8Array&&batch.idx instanceof Uint16Array);
 const spans=Array.from({length:12},()=>[]);
 const out=([x,y,z])=>[f.c*(x-f.x)-f.s*(z-f.z),y-f.y,f.s*(x-f.x)+f.c*(z-f.z)];
 for(const {p,uv,m} of panels){
  const [a,b,c,d]=p.map(out),first=Math.round((a[0]+24)/4),end=Math.round((b[0]+24)/4);
  assert(end>first&&c[1]>a[1]);
  assert(Math.abs(a[2])+Math.abs(c[2])<1e-8);
  assert(Math.abs(b[1]-a[1])+Math.abs(d[1]-c[1])<1e-8);
  assert(uv.flat().every(i=>i===(i&255)));
  for(let i=first;i<end;i++)spans[i].push([a[1],c[1]]);
  if(m===stone){cut++;continue}
  assert.equal(m,20+variant);
  assert.equal(uv[0][0],17+first);
  assert.equal(uv[1][0],17+end);
  assert.equal(c[1],3*uv[2][1]);
  const h=(c[1]-a[1])/(uv[2][1]-uv[0][1]);
  const margin=.5-[.301,.309,.368,.322,.301,.301][variant];
  const sill=a[1]+margin*h;
  for(let i=first;i<end;i++){
   const x=-22+4*i;
   const edge=(.016+[.306,.334,.479,.265,.306,.306][variant])*4;
   for(let j=-12;j<=12;j++)assert(sill>grade(x+edge*j/12,.13)+.08,'glazing in soil');
   open++;
  }
 }
 for(const coverage of spans){
  coverage.sort(([a],[b])=>a-b);
  let y=0;
  for(const [lo,hi] of coverage){assert(Math.abs(lo-y)<1e-6,'wall gap or overlap');y=hi}
  assert.equal(y,3*steps)
 }
}
assert(cut&&open);
assert.equal(wall(1.2,2,6,()=>-1).panels.length,1);
assert.equal(wall(1.2,3,6,()=>7,4).panels.length,1);
console.log('PASS terraced openings',open,'stepped bases',cut);
