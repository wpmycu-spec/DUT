// node tests/entry_support.cjs — Xishan hall piers and the medical centre approach.
'use strict';
// Probe walls, caps, supports and the active collision boundaries on the graded site.
const fs=require('node:fs'),assert=require('node:assert/strict');
const mods=['core','grading','terraces','dorms','maincourt','west','xishan','cycling','training'];
const src=mods.map(k=>fs.readFileSync(__dirname+'/../src/'+k+'.js','utf8')).join('\n');
const {abs,min,max,hypot}=Math;
const env=Function('THREE','WORLD',src+`
  fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
  const box=Builder.prototype.box,beam=Builder.prototype.beam;
  const pillars=[],bars=[],sills=[],posts=[],gardens=[];
  Builder.prototype.box=function(x,y,z,w,h,d,c,a,m){
    const row={f:this,x,y,z,w,h,d,lod:forcedLOD};
    if(w===.242&&h===3.198)pillars.push(row);
    if(w===.267||c==='#a3a6a4')sills.push(row);
    if(h>.6&&w===.06&&d===.066&&m==='metal')posts.push(row);
    if(c==='#9c9586'&&h===1.397&&d===2.392)gardens.push(row);
    return box.apply(this,arguments)
  };
  Builder.prototype.beam=function(a,b,w,d,c,m){
    if(c==='#565f63'&&w>.06&&w<.09&&d>.08&&a[2]>22&&a[2]<23)
      bars.push({a,b,w,d,f:this,lod:forcedLOD});
    return beam.apply(this,arguments)
  };
  try{buildDorms(B);buildWest(B);for(const ignored of assembleTraining(B)){}}
  finally{Object.assign(Builder.prototype,{box,beam})}
  return {pillars,bars,sills,posts,gardens,level:forcedLOD,passable};
`)(require('../assets/three.min.js'),require('../assets/world.json'));
const {pillars,bars,sills,posts,gardens,level,passable}=env;
assert.equal(level,0);assert.equal(pillars.length,54);assert.equal(bars.length,4);assert.equal(gardens.length,4);
// Follow the full footprint of a pier across a short landing and its lower treads.
let samples=0;
for(const {f,x,y,z,w,h,d}of pillars){
 const support=sills.find(t=>t.f===f&&abs(t.x-x)<.3);
 for(let i=0;i<=128;i++)for(const side of [-1,0,1]){
  const u=x+side*.499*w,v=z+d*(i/128-.5);
  const ground=f.floor(u,v),bottom=y-h*.5;
  if(bottom-ground>.005){
   assert(support,'missing support at '+f.pt(u,v));
   assert(abs(support.z-v)<=support.d*.5+.001&&abs(support.x-u)<=support.w*.5+.001,'plinth narrower than pier');
   assert(support.y+support.h/2>=bottom-.001&&support.y-support.h/2<=ground+.001,'detached plinth');
  }
  samples++;
 }
}
// Project the four corners of each sloping cap onto the collision plane.
let railLo=10,railHi=-10;
for(const {f,a,b,w,d,lod} of bars){
 assert.equal(lod,8);
 const x=a[0],s=(b[1]-a[1])/(b[2]-a[2]),pad=d*.5*abs(s)/hypot(1,s),at=z=>a[1]+s*(z-a[2]);
 const support=posts.filter(p=>p.f===f&&p.x===x);
 assert(support.length>=2);
 for(const p of support){
  assert.equal(p.lod,8);assert(abs(at(p.z)-p.y-p.h/2)<.001);
  for(const side of [-1,1])for(const end of [-1,1]){
   const y=f.floor(x+side*p.w/2,p.z+end*p.d/2);
   assert(y>=p.y-p.h/2&&y<p.y-p.h/2+.06,'post contact');
  }
 }
 for(let j=0;j<=300;j++){
  const z=a[2]+(b[2]-a[2])*j/300;
  const gap=at(z)-f.floor(x,z);railLo=min(railLo,gap);railHi=max(railHi,gap);
  assert(gap>.78&&gap<1.16,'low handrail');
  assert(!passable(...f.pt(x,z),.001));
  for(const side of [-1,1]){
   assert(!passable(...f.pt(x+side*(w/2-.001),z),.0001),'palm edge');
   assert(passable(...f.pt(x+side*(w/2+.001),z),.0001),'side barrier');
  }
 }
 for(const [z,side]of [[a[2]-pad,-1],[b[2]+pad,1]]){
  assert(!passable(...f.pt(x,z-side*.002),.0001),'rail end');
  assert(passable(...f.pt(x,z+side*.002),.0001),'phantom wall past end')
 }
}
// A buried planter should never leave an invisible pedestrian barrier.
let lip=10,bottom=-10;
for(const {f,x,y,z,w,h,d}of gardens){
 for(let j=0;j<=128;j++)for(let k=0;k<=12;k++){
  const u=x+w*(j/128-.5),v=z+d*(k/12-.5),surface=f.floor(u,v);
  assert(!passable(...f.pt(u,v),.02),'unprotected planter');
  lip=min(lip,y+h*.5-surface);bottom=max(bottom,y-h*.5-surface);
 }
}
assert(lip>.1&&bottom<-.1);
console.log('PASS hall piers, four planters and rails',{samples,railLo,railHi,lip,bottom});
