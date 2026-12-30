// node tests/haiyu_depth.cjs — Haiyu's glass, stairwell and low roof
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const T=require('../assets/three.min.js');
const source=['core','grading','maincourt','academic'].map(file=>
  fs.readFileSync(path.join(__dirname,'../src',file+'.js'),'utf8')).join('\n');
const {batches,triBatches,MM,wing}=Function('THREE','WORLD',source+`
  const cycleRecord=null;
  fitStreetGrades();
  const info=world.buildings.find(b=>b.id===1381605733),[a,b]=info.p;
  academicBuilding(B,info,bounds(info.p));
  return {batches,triBatches,MM,wing:B.frame(...a,-atan2(b[1]-a[1],b[0]-a[0]))};
`)(T,require('../assets/world.json'));

// Use the actual float positions of assembled polygons and box transforms.
const surfaces=[],panes=[];
function surface(a,b,c,material){
  const t=new T.Triangle(a,b,c);
  if(t.getArea()<.09)return;
  const n=t.getNormal(new T.Vector3());
  const face={t,n,material};
  surfaces.push(face);
  if(material===MM.glass&&Math.abs(n.y)<.001)panes.push(face);
}
for(const q of triBatches.values()){
  const v=i=>new T.Vector3().fromArray(q.p,q.idx[i]*3);
  for(let j=0;j<q.indexCount;j+=3)surface(v(j),v(j+1),v(j+2),q.c[q.idx[j]*4+3]);
}
const g=new T.BoxGeometry(),m=new T.Matrix4();
for(const q of batches.values())if(q.kind==='b'){
  const v=i=>new T.Vector3().fromBufferAttribute(g.attributes.position,g.index.array[i]).applyMatrix4(m);
  for(let k=0;k<q.count;k++){
    m.fromArray(q.transforms,k*16);
    for(let j=0;j<36;j+=3)surface(v(j),v(j+1),v(j+2),q.finishes[k*4+3]);
  }
}

// Two 24-bit depth increments at 200 m with the outdoor near plane.
// Cast from each pane centre, ignoring oblique edges and thin hardware.
const gap=2*200**2/(.18*(2**24-1)),hit=new T.Vector3(),ray=new T.Ray();
const conflicts=[];
function check(face,p=face.t.getMidpoint(new T.Vector3())){
  const {n}=face;
  for(const s of surfaces){
    if(s===face||s.n.dot(n)<.99999||Math.abs(s.n.dot(p)-s.n.dot(s.t.a))>gap)continue;
    for(const slope of n.y>.99?[0]:[0,.51,-.51]){
      ray.direction.set(-n.x+n.z*slope,-n.y,-n.z-n.x*slope).normalize();
      ray.origin.copy(p).addScaledVector(ray.direction,-gap);
      if(ray.intersectTriangle(s.t.a,s.t.b,s.t.c,false,hit)){
        const dz=hit.distanceTo(p);
        if(dz<gap)conflicts.push([p.toArray(),dz,s.material]);
      }
    }
  }
}
assert(panes.length>=790,'missing window ribbons');
for(const pane of panes)check(pane);
for(const x of [4,13,22]){
  const [u,v]=wing.pt(x,-.028);
  const roof=surfaces.find(s=>s.material===MM.roof&&s.n.y>.99&&
    s.t.containsPoint(new T.Vector3(u,s.t.a.y,v)));
  assert(roof,'missing wing roof over its return');
  check(roof,new T.Vector3(u,roof.t.a.y,v));
}
assert.equal(conflicts.length,0,'parallel surfaces at Haiyu '+JSON.stringify(conflicts.slice(0,2)));
console.log('Haiyu window triangle centres',panes.length,'and three CAE roof edges passed');
