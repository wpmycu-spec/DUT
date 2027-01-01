// node tests/west_garden.cjs — the Xiuqi and Huiying fork inside 西便门.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
const env={THREE:require('../assets/three.min.js'),WORLD:JSON.parse(read('assets/world.json')),
  atob:s=>Buffer.from(s,'base64').toString('latin1'),profile:{pace:4.9,walked:0,cycled:0,still:true},
  guards:[],indoor:'',elapsed:0,panelKey:'',soundCue(){},navigator:{maxTouchPoints:0},
  matchMedia:()=>({matches:false})};
const source=['core','content','arrival','grading','terraces','xishan','west','maincourt','southroad',
  'mobility','cycling','player'].map(k=>read('src/'+k+'.js')).join('\n');
const {B,walker,pressed,travelSteps,panels,signs,treeList,level,returns}=Function(...Object.keys(env),source+`
  fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
  const panels=[],face=polygonFace;
  polygonFace=function(p,c,m){
    if(m==='walkStone'&&c==='#c8ae93')panels.push({p,lod:forcedLOD});
    return face.apply(this,arguments);
  };
  const beam=B.beam,returns=[],lane=B.data.roads.find(r=>r.id===1108279698);
  B.beam=function(a,b,w,d){
    if(w===.175&&d===.171&&a[2]<-24){
      const dx=b[0]-a[0],dz=b[2]-a[2],scale=w*.5/hypot(dx,dz);
      // Protect both corners, including on the diagonal approach.
      for(const r of [-scale,scale]){
        const x=a[0]+r*dz,z=a[2]-r*dx;
        const gap=min(...lane.p.slice(1).map((p,i)=>sqrt(segD2(x,z,lane.p[i],p))))-lane.w*.5;
        returns.push(gap)
      }
    }
    return beam.apply(this,arguments)
  };
  try{westGarden(B)}finally{polygonFace=face;delete B.beam}
  return {B,walker,pressed,travelSteps,panels,signs,treeList,level:forcedLOD,returns};
`)(...Object.values(env));
assert.equal(level,0);
assert.equal(returns.length,6);
assert(returns.every(g=>g>.02&&g<.14),'granite kerbs at 尚书路 '+returns);
let samples=0;
for(const {p,lod} of panels){
  assert.equal(lod,2);
  const [a,b,c]=p;
  assert((b[2]-a[2])*(c[0]-a[0])>(b[0]-a[0])*(c[2]-a[2]),'inverted corner '+a);
  for(const k of [2,3])for(let i=0;i<=5;i++)for(let j=0;j<=5-i;j++){
    const [x,y,z]=p[0].map((v,q)=>(i*v+j*p[k-1][q]+(5-i-j)*p[k][q])/5);
    const gap=y-B.g(x,z);
    assert(gap>.004&&gap<.031,'loose or buried paving at '+[x,z,gap]);
    samples++;
  }
}
assert(samples>1800);
for(const [id,point] of [[1123482445,0],[33126279,4]]){
  const road=B.data.roads.find(r=>r.id===id),[a,b]=road.p.slice(point,point+2);
  const axis=Math.atan2(a[1]-b[1],b[0]-a[0]);
  const pair=signs.filter(t=>t.text===road.n);
  assert.equal(pair.length,2,'missing second blade face for '+road.n);
  assert(Math.cos(pair[0].a-pair[1].a)<-.999);
  for(const t of pair){
    assert(Math.abs(Math.cos(t.a-axis))>.999,'wrong road tangent for '+road.n);
    assert(t.y-t.h/2-B.g(t.x,t.z)>2.36,'low service road blade');
  }
}
const plate=signs.find(t=>t.text==='机动车高峰期禁行');
assert(plate&&signs.some(t=>t.text==='工作日')&&signs.some(t=>t.text==='全路段'));
// A returning student must see the workday plate past the dark lamp
// and the tree that previously covered it at the near end of the zebra.
for(const [x,z] of [[-102.229,122.016],[-108.706,121.753]]){
  const dx=x-plate.x,dz=z-plate.z,d=Math.hypot(dx,dz);
  assert((dx*Math.sin(plate.a)+dz*Math.cos(plate.a))/d>.89);
  const blue=signs.filter(t=>['修齐路','汇英路'].includes(t.text));
  const corners=blue.flatMap(t=>[-1,0,1].map(s=>({x:t.x+s*.79*Math.cos(t.a),z:t.z-s*.79*Math.sin(t.a)})));
  for(const p of [...treeList,...corners,{x:-114.741,z:120.37}]){
    const u=p.x-plate.x,v=p.z-plate.z,t=(u*dx+v*dz)/(d*d);
    if(t>0&&t<1)assert(Math.hypot(u-dx*t,v-dz*t)>.15+(1-t)*.42,'obscured workday sign');
  }
}
for(const [x,z] of [[-116.645,126.794],[-112.69,123.287],[-114.741,120.37],[-110.691,121.308]])
  assert(!B.free(x,z,.01),'non-solid roadside feature '+[x,z]);
const walks=[
  [[-135.3,130.981],[-116.02,128.964],[-109.499,128.093],[-108.79,126.848],[-115.81,116.322]],
  [[-115.764,140.229],[-115.764,128.66],[-109.731,128.17],[-108.23,125.11],[-101.26,120.22]],
  [[-120.87,108.137],[-108.69,125.317],[-101.55,120.397]],
  [[-134.036,136.1],[-93.7,131.9],[-81.3,139.8]],
  [[-117.89,103.23],[-102.2,126.6],[-93.7,131.9],[-81.3,139.8]],
  [[-123.467,105.136],[-109.54,124.97],[-108.912,127.42],[-115.93,128.996]]
];
let runs=0;
for(const pts of walks)for(const reverse of [true,false])for(const bike of [false,true])for(const hz of [30,60]){
  const path=reverse?[...pts].reverse():pts,[x,z]=path[0],floor=B.floor(x,z);
  Object.assign(walker,{x,z,floor,y:floor,bike,vx:0,vz:0,vy:0,jump:0,grounded:true,fly:false});
  pressed.clear();pressed.add('KeyW');
  for(const [u,v] of path.slice(1)){
    let steps=0;
    while(Math.hypot(u-walker.x,v-walker.z)>(bike?.48:.18)){
      walker.yaw=Math.atan2(u-walker.x,walker.z-v);
      travelSteps(1/hz);
      assert(++steps<hz*16,'blocked fork at '+[walker.x,walker.z]+' toward '+[u,v]);
    }
  }
  runs++;
}
console.log({runs,samples});
