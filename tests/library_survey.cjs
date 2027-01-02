// node tests/library_survey.cjs
// Build the library AND the later academic planting pass. The latter used
// to drop an otherwise plausible tree straight into the western walk.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const T=require('../assets/three.min.js');
const env={
  THREE:T, WORLD:JSON.parse(read('assets/world.json')),
  atob:s=>Buffer.from(s,'base64').toString('latin1'),
  navigator:{maxTouchPoints:0},matchMedia:()=>({matches:false})
};
const modules=['core','grading','maincourt','teaching','fountains','libraries','academic','content','mobility','cycling','player'];
const model=Function(...Object.keys(env),modules.map(n=>read('src/'+n+'.js')).join('\n')+`
  const solidMat=new T.MeshBasicMaterial();
  fitStreetGrades();indexCampusRoads();
  buildLibraries(B);buildAcademic(B);
  return {B,groundPaint,segD2,inPoly,treeList,triBatches,MM,scene,forcedLOD};
`)(...Object.values(env));
const {B,groundPaint,segD2,inPoly,treeList,triBatches,MM,scene}=model;
assert.equal(model.forcedLOD,0,'library left near-detail mode active');

const approach=[[-46.076,204.23],[-39.33,216.473],[-35.155,227.214],[-33.7,237.744],
  [-31.62,237.76],[-28.382,237.78],[-28.245,239.807]];
const paints=groundPaint.filter(({p})=>p.some(([x,z])=>x< -17&&x> -60&&z>190&&z<250));
function painted(x,z){
  return paints.some(({w,p,type})=>['path','paving','squaretile'].includes(type)&&
    (w?p.slice(1).some((b,i)=>segD2(x,z,p[i],b)<(w*.5)**2):inPoly(x,z,p)));
}
let samples=0,clear=Infinity;
for(let j=1;j<approach.length;j++){
  const p=approach[j-1],q=approach[j],dx=q[0]-p[0],dz=q[1]-p[1],d=Math.hypot(dx,dz);
  const margin=j<4?1.45:.73;
  for(const tree of treeList){
    const gap=Math.sqrt(segD2(tree.x,tree.z,p,q));
    clear=Math.min(clear,gap);
    assert(gap>=margin+.46,'new tree inside the walkway '+[tree.x,tree.z]);
  }
  for(const side of [-margin,0,margin]){
    const n=Math.ceil(d/.109);
    for(let i=0;i<=n;i++){
      const x=p[0]+dx*i/n+side*dz/d,z=p[1]+dz*i/n-side*dx/d;
      assert(B.free(x,z,.32),'blocked walkway '+[x,z]);
      assert(painted(x,z),'unpainted grass gap '+[x,z]);
      samples++;
    }
  }
}
const outline=env.WORLD.buildings.find(item=>item.id===300180517).p;
const sides=[];
for(const s of [-1,1]){
  const [a,d]=s<0?[outline[2],outline[3]]:[outline[5],outline[4]];
  const side=z=>a[0]+(z-a[1])*(d[0]-a[0])/(d[1]-a[1]);
  for(const z of [191.3,204.5,211.2,226.36,230.94]){
    const x=side(z);
    assert(!B.free(x-s*.062,z,.021),'wall lacks collision at '+[x,z]);
    assert(B.free(x+s*.062,z,.021),'wall overhangs the survey line at '+[x,z]);
    sides.push({x,z,s});
  }
  const wing=B.frame((side(231.546)+4+s*23.655)/2,231.546,0,B.g(4,234));
  assert(!wing.free(0,.112,.15),'missing glazing collision');
  let h=wing.floor(0,2.15),risers=0;
  for(let j=1;j<=39;j++){
    const z=2.15-j*.04,y=wing.floor(0,z);
    assert(wing.free(0,z,.29),'side landing obstructed');
    assert(y-h<.16&&y>=h-.001,'incorrect side step '+[s,z,y-h]);
    if(y-h>.1)risers++;
    h=y;
  }
  assert.equal(risers,4);
}
console.log('PASS Bochuan western infill, paving and side doors,',samples,'samples. Nearest trunk',clear.toFixed(2),'m');

const b=B.frame(-925,-470,1.345,B.g(-925,-470));
const q=b.frame(0,-51.174,Math.PI);
scene.updateMatrixWorld(true);
const roof=scene.getObjectByName('令希西门 · 高位采光顶');
assert(roof&&roof.material.transparent&&roof.material.opacity<.5&&!roof.material.depthWrite);
assert.equal(roof.material.side,T.DoubleSide);
const ray=new T.Raycaster(new T.Vector3(...q.wp([.81,6,4])),new T.Vector3(0,1,0),0,18);
const sky=ray.intersectObject(roof);
assert(sky.length&&Math.abs(sky[0].point.y-q.y-20.451)<.002,'west sky panel level');
for(const s of [-1,1]) {
  assert(!b.free(s*14.651,6.935),'walk through east planter');
  assert(!b.free(s*35.483,4.347),'walk through cedar');
  for(const [x,z] of [[15.15,17.05],[25.16,17.16],[31.07,28.85],[21.55,4.972]])
    assert(b.free(s*x,z,.32),'unseen pot left a collision '+[s,x,z]);
}

// Pick the actual drawn, upward-facing dressed panels. The joint field
// and the warm border must meet on precisely the contact plane.
const panels=[],wings=[];
for(const batch of triBatches.values()){
  if(batch.lod||!batch.count)continue;
  const geo=batch.geometry();
  geo.computeBoundingBox();
  const {min,max}=geo.boundingBox;
  if(min.x<34&&max.x> -24&&min.z<232&&max.z>187){
    wings.push(new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide})));
  }
  if(min.x> -870||max.x< -948||max.z< -512||min.z> -422)continue;
  panels.push(new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide})));
}
for(const {x,z,s} of sides){
  const p=new T.Vector3(x+s*.4,B.g(4,234)+11.19,z);
  const ray=new T.Raycaster(p,new T.Vector3(-s,0,0),0,.67);
  const matches=ray.intersectObjects(wings,false).filter(h=>Math.abs(h.point.x-x)<.002);
  assert.equal(matches.length,1,'detached west or east wall '+[x,z]);
}
console.log('PASS',sides.length,'side-wall contacts with way 300180517');
let probes=0;
for(const x of [-33.78,-23.51,-9.22,-6.823,-.119,2.028,6.448,10.328,15.358,25.125,32.288]){
  for(const z of [9.09,9.746,11.685,20.51,28.318,30.675,36.46,37.129]){
    const pos=new T.Vector3(...b.wp([x,2.935,z]));
    const hits=new T.Raycaster(pos,new T.Vector3(0,-1,0),0,.595).intersectObjects(panels,false);
    const stone=hits.filter(h=>h.object.geometry.attributes.finish.array[4*h.face.a+3]===MM.ashlar);
    assert.equal(stone.length,1,'missing or doubled course '+[x,z]);
    assert(Math.abs(stone[0].point.y-b.y-b.floor(x,z))<.002,'floating tile '+[x,z]);
    probes++;
  }
}
console.log('PASS Lingxi skylight, shrub beds, clear approaches and',probes,'slope / paving matches');
