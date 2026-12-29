// node tests/pitch_details.cjs — check the assembled 77 pitches, including
// their actual terrain height and the centre of the usable bench.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const T=require('../assets/three.min.js');
const src=['core','grading','sports','cycling','shilin'].map(k=>
  fs.readFileSync(path.join(__dirname,'../src',k+'.js'),'utf8')).join('\n');
const {b,faces,benchSpots,terrain,MM}=Function('THREE','WORLD',src+`
  fitStreetGrades();indexCampusRoads();buildSports(B);buildShilin(B);
  return {b:B.frame(...sportsSites.seven),faces:triBatches.get('七七足球场 · 训练间隙'),benchSpots,terrain,MM}
`)(T,require('../assets/world.json'));
assert(faces&&faces.lod===2,'pitch details should only appear nearby');
assert(faces.indexCount/3<4800,'pitch detail triangle budget');

// Curved blades, the two halves of a handle and both colours of panel
// must agree with the packed winding, including at the tips and seams.
const a=new T.Vector3(),ab=a.clone(),ac=a.clone(),normal=a.clone();
for(let k=0;k<faces.indexCount;k+=3){
  const i=faces.idx[k],j=faces.idx[k+1],l=faces.idx[k+2];
  a.fromArray(faces.p,3*i);
  ab.fromArray(faces.p,3*j).sub(a);
  ac.fromArray(faces.p,3*l).sub(a);
  normal.fromArray(faces.n,3*i);
  assert(ab.cross(ac).dot(normal)>0,'collapsed triangle or reversed normal');
}

const local=(x,z)=>[(x-b.x)*b.c-(z-b.z)*b.s,(x-b.x)*b.s+(z-b.z)*b.c];
const [eastX,eastZ]=b.pt(30.38,-10.277);
const bench=benchSpots.find(({x,z})=>Math.hypot(x-eastX,z-eastZ)<.01);
assert(bench,'east bench missing');
const balls=[new T.Box3(),new T.Box3()],verges=new Set(),point=new T.Vector3();
let bottom=Infinity;
for(let i=0;i<faces.count;i++){
  const u=faces.p[3*i],y=faces.p[3*i+1],v=faces.p[3*i+2],m=faces.c[4*i+3];
  const [x,z]=local(u,v),h=y-terrain(u,v);
  if(m===MM.leaf||m===MM.summerBloom){
    assert(Math.abs(x)>31.53&&Math.abs(x)<33.9&&Math.abs(z)>3,'plant across fence, gate or path');
    assert(h>-.05&&h<.8,'verge planting too tall or buried');
    verges.add(Math.sign(x));
  }else if(x>29){
    const dx=u-bench.x,dz=v-bench.z,along=dx*Math.cos(bench.a)-dz*Math.sin(bench.a);
    assert(along>-.76&&along<-.34&&Math.abs(dx*Math.sin(bench.a)+dz*Math.cos(bench.a))<.21,
      'kit overlaps armrest, player or edge of bench');
    assert(y-bench.y>=.479&&y-bench.y<.8,'kit below bench or too tall');
    bottom=Math.min(bottom,y-bench.y);
  }else if(m!==MM.lawn){ // Exclude the contact shadows.
    balls[+(x>0)].expandByPoint(point.set(x,h,z));
  }
}
assert(Math.abs(bottom-.4815)<.003,'kit does not rest on the seat');
assert.equal(verges.size,2);
for(const [i,box] of balls.entries()){
  const {x,z}=box.getCenter(point),s=i?1:-1;
  assert(s*x>2&&s*x<28.5&&-s*z>2.8&&-s*z<30.3,'ball outside its pitch');
  assert(box.getSize(point).toArray().every(d=>d>.212&&d<.225),'unexpected ball size');
  assert(Math.abs(box.min.y-.027)<.002,'ball does not rest on the raised turf');
  assert(b.free(x,z,.4),'blocked by ball');
}
for(let x=-38.1;x<=34.5;x+=.125)assert(b.free(x,0,.4),'gate or cross-field route blocked');
for(const x of [-38.1,-34.35,34.62,29])for(let z=-18;z<=18;z+=.125)
  assert(b.free(x,z,.32),'blocked sideline or footpath '+[x,z]);
console.log('PASS two grounded footballs, clear seat, both verges and cross-field gates');
