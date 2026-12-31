// node tests/field_future.cjs
// Check the stepped apron, the second building grid and the pool effects
// with the same collision and player code used by the walkable campus.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const env={
  THREE:require(path.join(root,'assets/three.min.js')),
  WORLD:JSON.parse(read('assets/world.json')),atob:s=>Buffer.from(s,'base64').toString('latin1'),
  profile:{walked:0,cycled:0,pace:4.9},guards:[],indoor:'',elapsed:0,quality:2,
  navigator:{maxTouchPoints:0},matchMedia:()=>({matches:false})
};
const code=['core','grading','terraces','xishan','maincourt','west','cycling','player','mobility','arrival','dorms','avenue']
  .map(name=>read('src/'+name+'.js')).join('\n');
const api=vm.compileFunction(code+`
  fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
  buildXishan(B);
  const first=entityGroups.length,start=ticks.length;
  buildXishanServices(B);
  const flows=[];
  for(const group of entityGroups.slice(first))group.traverse(obj=>{if(obj.isLineSegments)flows.push(obj)});
  const updates=ticks.slice(start);
  xishanCanal(B);
  return {B,pressed,walker,travelSteps,interacts,signs,triBatches,MM,flows,updates,ponds,passable,floorAt,lod:forcedLOD,
    plaza:xiuqiSouth(B).frame(-36,-20,0,1.68),side:B.frame(-232.26,-8.87,PI+.011,1.68).frame(0,12.507),
    lamps:entityGroups.filter(o=>o.material?.blending===T.AdditiveBlending&&o.isMesh),quality:v=>quality=v};
`,Object.keys(env))(...Object.values(env));
const {B,pressed,walker,travelSteps,interacts,passable,floorAt,plaza,side}=api;
const edge=(x,z,u,v)=>B.frame((x+u)/2,(z+v)/2,Math.atan2(z-v,u-x));
const food=edge(-471.39,-301.28,-456.99,-303.21),north=edge(-484.01,-367.96,-500.39,-367.15);
assert.equal(api.lod,0);
const future=interacts.filter(it=>it.id==='future'),canteen=interacts.filter(it=>it.id==='five');
assert.equal(future.length,1);
assert.equal(canteen.length,4);
for(const d of [...future,...canteen])assert(passable(d.x,d.z,.34),d.label);
const names=api.signs.filter(s=>s.text==='第五食堂');
assert(names.some(s=>s.z< -366)&&names.some(s=>s.z> -310),'Missing second inscription');
const seal=api.signs.find(s=>s.style==='dut'&&Math.hypot(s.x-plaza.x,s.z-plaza.z)<8);
assert(seal&&Math.abs(seal.w-seal.h*Math.hypot(1,seal.slope))<.001,'Distorted seal on sloping stone');
assert(!plaza.free(-24.4,10.3)&&!plaza.free(25.7,10.3),'Walkable basin');
assert(!plaza.free(-3.4,3.4)&&plaza.free(1.6,3.4,.45),'Name stone intrudes on entry');
assert(!side.free(-4.957,2.71,.054)&&!side.free(-.171,2.71,.054),'Missing cheek');
let runs=0,distance=0,peak=0;
function route(q,points,bike=false){
  for(const reverse of [true,false])for(const hz of [30,60]){
    const path=q.coords(points);
    if(reverse)path.reverse();
    const [[x,z],...rest]=path,floor=floorAt(x,z);
    Object.assign(walker,{x,z,floor,y:floor,vx:0,vy:0,vz:0,speed:0,jump:0,bike,grounded:true,fly:false});
    pressed.add('KeyW');
    for(const [u,v] of rest){
      let count=0;
      while(Math.hypot(u-walker.x,v-walker.z)>(bike?.51:.164)){
        const {x,z,floor}=walker;
        walker.yaw=Math.atan2(u-x,z-v);
        travelSteps(1/hz);
        distance+=Math.hypot(x-walker.x,z-walker.z);
        peak=Math.max(peak,Math.abs(walker.floor-floor));
        assert(++count<hz*20,'Route stalled '+JSON.stringify({points,reverse,hz,x,z,u,v}));
      }
    }
    pressed.clear();runs++;
  }
}
for(const dx of [-.616,0,.616]){
  route(plaza,[[1.66+dx,18],[1.66+dx,1.14]]);
  route(plaza,[[-18.76+dx,16],[-18.76+dx,2.705],[-13.24,2.705]]);
  route(plaza,[[32.778+dx,14.235],[32.778+dx,4.283],[29.191,4.283]]);
  route(plaza,[[-31.74,2.508+dx],[-22.25,2.508+dx]]);
  route(side,[[-2.589+dx,6.65],[-2.589+dx,.977]]);
  route(food,[[dx-.345,8.44],[dx-.345,2.16]]);
}
route(side,[[12.92,1.21],[-9.53,1.21],[-10.03,.949],[-11.18,.949],[-11.82,1.21],[-13.54,1.21],[-14.78,.114]]);
route(plaza,[[1.72,18.17],[1.72,2.09]],true);
route(north,[[-8.927,2.62],[3.129,2.62]]);
// Along the diagonal walk the end fitting of the handrail must clear a
// pedestrian even when their centre follows the surveyed line exactly.
const diagonal=env.WORLD.roads.find(r=>r.id===-15).p.slice(2,4);
const [[x,z],[u,v]]=diagonal;
for(let i=0;i<=96;i++){
  assert(passable(x+(u-x)*i/96,z+(v-z)*i/96,.34),'Apron handrail projects into the footpath');
}
route(B,diagonal);
assert(peak<.288,'Skipped stair '+peak);
let samples=0,highest=0;
function edges(q,l,r,t,b){
  const step=.12;
  for(let x=l;x<r;x+=step)for(let z=t;z<b;z+=step){
    if(!q.free(x,z,.312))continue;
    const y=q.floor(x,z);
    for(const [u,v] of [[x+step,z],[x,z+step]]){
      if(!q.free(u,v,.312))continue;
      const jump=Math.abs(y-q.floor(u,v));
      assert(jump<.289,'Unprotected edge '+[x,z,u,v,jump]);
      highest=Math.max(highest,jump);samples++;
    }
  }
}
edges(plaza,-31,35,-7,15);
edges(side,-15,14,0,6);
edges(food,-9,9,0,10);
edges(north,-8,8,0,4);
console.log('PASS',runs,'approaches,',distance.toFixed(1),'m,',samples,'adjacent samples, max',highest.toFixed(3),'m.');

// Read the submitted normals at the top and foot of the glass corner. A
// flat normal per chord would break reflections even with coincident edges.
const [cx,cz]=plaza.pt(22.14,-2.685),angles=new Set();
for(const b of api.triBatches.values())for(let i=0;i<b.count;i++){
  if(b.c[4*i+3]!==api.MM.glass)continue;
  const x=b.p[3*i]-cx,z=b.p[3*i+2]-cz,r=Math.hypot(x,z);
  if(Math.abs(r-2.812)>.0001)continue;
  assert((x*b.n[3*i]+z*b.n[3*i+2])/(32767*r)>.9998,'Broken curtain reflection');
  angles.add(Math.round(Math.atan2(z,x)*100));
}
assert(angles.size>=10,'Curve missing from the static mesh');

// Every live pool writes only the visible part of its preallocated buffer.
// The phone omits fine spray. Both recirculating courts stay open in snow.
assert.equal(api.flows.length,2);
assert.equal(api.ponds.filter(p=>p.circulating).length,2);
let t=0;
for(const flow of api.flows){
  const {x,z}=flow.parent.position,g=flow.geometry;
  const update=(quality,opts={})=>{
    api.quality(quality);t+=.16;
    const ctx={x,z,night:1,season:1,indoor:'',...opts};
    for(const tick of api.updates)tick(t,.16,ctx);
    return g.drawRange.count;
  };
  const full=update(2),p=g.attributes.position;
  assert(flow.visible&&full>0&&full<=p.count&&full%2===0,'Invalid spray range');
  for(let i=0;i<full;i++){
    const point=new env.THREE.Vector3().fromBufferAttribute(p,i);
    assert(g.boundingSphere.containsPoint(point)&&point.y>.035,'Invalid jet position');
  }
  const low=update(0);
  assert(low>0&&low<full,'Missing reduced spray');
  assert.equal(p.updateRanges[0].count,low*p.itemSize);
  const begin=p.array.slice();
  assert.equal(update(0,{season:3}),low);
  assert(flow.visible);
  assert.notDeepEqual(p.array,begin);
  const version=p.version;
  const camera=new env.THREE.PerspectiveCamera(55,1,.18,300);
  camera.position.set(x,3,z-15);camera.updateMatrixWorld();
  for(const opts of [{season:3,indoor:'room'},{indoor:'room'},{x:x+190},{camera}]){
    update(1,opts);
    assert(!flow.visible&&p.version===version,'Culled pool still active');
  }
}
const glow=api.lamps.find(o=>o.name.startsWith('未来学习中心'));
assert(glow);
for(const [night,indoor,visible] of [[0,'',false],[.5,'',true],[1,'room',false]]){
  const ctx={night,indoor,season:1,x:plaza.x,z:plaza.z};
  t+=.12;for(const tick of api.updates)tick(t,.12,ctx);
  assert.equal(glow.visible,visible);
}
console.log('PASS continuous curtain, two pools, night lighting and indoor culling.');
