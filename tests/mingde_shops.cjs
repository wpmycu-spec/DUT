// node tests/mingde_shops.cjs
// Actual display materials, door approaches, parked vehicles and sloping
// stairs. No renderer or traffic needed.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const T=require('../assets/three.min.js'),world=require('../assets/world.json');
const modules=['core','grading','arrival','maincourt','avenue','streets','sports','mobility',
 'cycling','west','terraces','life','player','blocks'];
const code=modules.map(k=>fs.readFileSync(path.join(__dirname,'../src',k+'.js'),'utf8')).join('\n');
world.buildings=world.buildings.filter(b=>[300180523,300184006].includes(b.id));
const profile={walked:0,cycled:0,pace:4.9};
const api=Function('THREE','WORLD','profile','navigator','matchMedia',code+`
 let elapsed=0,indoor='',guards=[];
 fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
 const oldFace=polygonFace,seed=randomSeed,panes=[],roofs=[];
 let draws=0;
 randomSeed=k=>{
  const r=seed(k);
  return k===1748?()=>{draws++;return r()}:r;
 };
 polygonFace=function(p,c,m,uv){
  if(m===42||m===43)panes.push({p,m,uv});
  if(m==='shingle')roofs.push(p);
  return oldFace.apply(this,arguments);
 };
 genericCampus(B);
 return {B,draws,panes,roofs,objects,signs,forcedLOD,groundPaint,terrain,passable,
  flightFloor,canTakeOff,floorAt,isRoad,walker,pressed,travelSteps,walkable};
`)(T,world,profile,{maxTouchPoints:0},()=>({matches:false}));
const {B,passable,flightFloor,floorAt,walker,pressed,travelSteps}=api;
assert.equal(api.draws,10,'the two shops shifted the next roof seed');
assert.equal(api.forcedLOD,0);
const corner=world.buildings.find(b=>b.id===300180523);
const dining=world.buildings.find(b=>b.id===300184006);
assert.equal(corner.l,3);
assert.equal(corner.n,'1949咖啡厅');
assert(api.signs.some(s=>s.text===corner.n&&s.w>3));
assert(!api.signs.some(s=>s.text==='大工商店'));
assert(Math.cos(corner.face)>.69&&Math.sin(corner.face)>.69,'lost diagonal entrance');
assert.equal(dining.l,1);
assert(Math.sin(dining.face)>.998,'dining entrance not on Mingde');
const frames=[];
for(const b of [corner,dining]){
 const shop=b===corner;
 const shell=api.objects.items.find(o=>o.id===b.id);
 const f=B.frame(...b.door,b.face).frame(0,shop?-3.736:-2.29);
 frames.push(f);
 assert(shell.p===b.p&&shell.roof>api.terrain(shell.x,shell.z)+5);
 assert(!passable(shell.x,shell.z));
 assert(flightFloor(shell.x,shell.z)>=shell.roof);
 assert(passable(...b.door,.36)&&!f.free(0,.5,.08));
 assert(api.canTakeOff({x:b.door[0],z:b.door[1],y:floorAt(...b.door)}));
 const {x,z}=shell.canopy;
 assert(passable(x,z,.28)&&!api.canTakeOff({x,z,y:floorAt(x,z)}));
 const panes=api.panes.filter(d=>d.m===(shop?42:43));
 const doors=panes.filter(d=>d.uv[0][1]>=128);
 assert.equal(doors.length,12);
 assert(panes.length>=24);
 for(const {p,uv} of panes){
  assert.equal(uv[0][1]%128,doors[0].uv[0][1]%128,'inconsistent room height across the shop');
  for(const [u,y,v] of p)assert(y>api.terrain(u,v),'buried display');
 }
}
assert.equal(api.roofs.length,4);
for(const p of api.roofs){
 const v=p.map(a=>new T.Vector3(...a));
 const n=new T.Triangle(v[0],v[1],v[2]).getNormal(new T.Vector3());
 assert(n.y>.75&&n.y<.99,'inverted or flat slope');
}
const [front,food]=frames;
assert.equal(B.courtCars.length,2);
assert.equal(B.gradCycles.length,3);
for(const {frame:f} of [...B.courtCars,...B.gradCycles]){
 assert(!f.free(0,0,.09),'missing vehicle footprint');
 assert(!api.isRoad(f.x,f.z,.71),'vehicle in travel lane');
}
for(const {frame:f} of B.courtCars){
 for(const x of [-.89,.89])for(const z of [-2.21,2.21])assert(!api.isRoad(...f.pt(x,z),1.22),'parked car blocks sidewalk');
}
assert(passable(143.4,-135.61,.48),'old shuttle stop blocked');
for(let x=-5.19;x<5.2;x+=.24)assert(!api.isRoad(...front.pt(x,5.06),.38),'steps in carriageway');
for(const x of [-3.91,0,3.91]){
 let changes=0;
 for(let z=2.27;z<=5.32;z+=.013){
  const dy=front.floor(x,z)-front.floor(x,z+.013);
  if(dy>.087)changes++;
  assert(dy<.196&&dy>-.012,'broken stair at '+[x,z,dy]);
 }
 assert.equal(changes,8,'lost a riser');
}
const lanes=[
 [front.pt(0,1.21),front.pt(0,8.32)],
 [food.pt(0,1.17),food.pt(0,8.11)],
 [food.pt(-13.71,7.77),food.pt(13.71,7.77)],
 [[151.24,-143.09],[151.73,-167.88]],
 [[147.38,-139.62],[136.8,-139.31]],
 [[155.97,-134.08],[156.87,-199.33]]
];
let runs=0,peak=0;
for(const route of lanes)for(const hz of [30,60])for(const bike of [false,true])for(const reverse of [false,true]){
 const [[x,z],[u,v]]=reverse?route.slice().reverse():route;
 const floor=floorAt(x,z),limit=hz*(3+Math.hypot(x-u,z-v)/3.5);
 assert(passable(x,z,.36),'blocked start '+[x,z]);
 Object.assign(walker,{x,z,y:floor,floor,vx:0,vz:0,vy:0,jump:0,bike,fly:false,grounded:true});
 pressed.clear();pressed.add('KeyW');
 let frames=0;
 while(Math.hypot(u-walker.x,v-walker.z)>(bike?.68:.21)){
  const prev=walker.floor;
  walker.yaw=Math.atan2(u-walker.x,walker.z-v);
  travelSteps(1/hz);
  peak=Math.max(peak,Math.abs(walker.floor-prev));
  assert(Number.isFinite(walker.floor+walker.x+walker.z));
  assert(++frames<limit,'stuck at '+[walker.x,walker.z]+' towards '+[u,v]);
 }
 runs++;
}
assert(peak>.105&&peak<.197,'stair discontinuity '+peak);
console.log('PASS Mingde corner and shops',{runs,peak,panes:api.panes.length});
