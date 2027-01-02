// node tests/east_survey.cjs
// DL-GX-122 — compare built geometry, not a copy of the design table.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const T=require('../assets/three.min.js'),world=require('../assets/world.json');
const modules=['core','grading','arrival','maincourt','avenue','streets','sports',
 'mobility','cycling','west','terraces','life','player'];
const source=modules.map(k=>fs.readFileSync(path.join(__dirname,'../src',k+'.js'),'utf8')).join('\n');
const profile={walked:0,cycled:0,pace:4.9};
const scene=Function('THREE','WORLD','navigator','matchMedia','profile',source+`
 let elapsed=0,indoor='',guards=[];
 fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
 const result=[],oldFace=polygonFace,oldBox=Builder.prototype.box,oldCyl=Builder.prototype.cyl;
 for(const b of world.buildings){
  alignNorthFootprint(b);
  const p=b.p;
  alignNorthFootprint(b);
  if(b.p!==p)throw Error('reapplied footprint '+b.id);
  const shell=markPoly(objects,p);
  if(!/^大工东山(5|9|10|11|15)栋$/.test(b.n))continue;
  const faces=[],boxes=[],pipes=[];
  polygonFace=function(p,c,m){
   faces.push({p,m,lod:forcedLOD});
   return oldFace.apply(this,arguments)
  };
  Builder.prototype.box=function(x,y,z,w,h,d,c,a=0){
   boxes.push({p:this.wp([x,y,z]),w,h,d,yaw:this.a+a});
   return oldBox.apply(this,arguments)
  };
  Builder.prototype.cyl=function(x,y,z,r0,r1,h){
   pipes.push({p:this.wp([x,y,z]),h});
   return oldCyl.apply(this,arguments)
  };
  try{
   if(!northBuilding(B,b,bounds(p)))throw Error('missing building '+b.id)
  }finally{polygonFace=oldFace;Builder.prototype.box=oldBox;Builder.prototype.cyl=oldCyl}
  if(forcedLOD)throw Error('leaking near detail '+b.id);
  result.push({b,shell,faces,boxes,pipes});
 }
 beichenPaintedFence=()=>{};
 beichenRoad(B);eastNeighborhood(B);
 return {B,result,terrain,passable,canTakeOff,flightFloor,floorAt,walker,pressed,travelSteps};
`)(T,world,{maxTouchPoints:0},()=>({matches:false}),profile);
const {result,terrain,passable,flightFloor,floorAt,walker,pressed,travelSteps}=scene;
// Northwest wall corner, long and short sides (omitting No. 11's
// projecting centre), south lights per row, north half-landing grilles,
// roof stacks. Corners include the two local pedestrian setbacks.
const expected=new Map([
 [1384290196,[202.95,-509.99,29.04,8.94,12,8,3]],
 [1384290197,[251.46,-511.38,59.82,9.52,22,0,5]],
 [1384290188,[252.06,-472.03,61.16,7.78,19,0,8]],
 [1384290191,[253.71,-433.68,44.03,8.96,18,12,4]],
 [1384290190,[255.33,-395.12,44.03,8.96,18,12,4]]
]);
const near=(a,b,r,label)=>assert(Math.abs(a-b)<r,label+' '+a+' expected '+b);
const dist=(u,v)=>Math.hypot(u[0]-v[0],u.at(-1)-v.at(-1));
// Group same-facing rectangles in the local axes of each building.
// Shared edges are fine. Shared *areas* let the depth test alternate
// between a sill and a step, or the underside of a header and its reveal.
function checkPlanes(frame,faces,boxes,label){
 const groups=new Map();
 const local=([x,y,z])=>[(x-frame.x)*frame.c-(z-frame.z)*frame.s,y,
  (x-frame.x)*frame.s+(z-frame.z)*frame.c];
 function put(k,sign,level,lo,hi){
  const key=[k,sign,Math.round(level*1e6)].join('/'),other=groups.get(key)||[];
  const u=(k+1)%3,v=(k+2)%3;
  for(const [a,b] of other){
   const overlap=i=>Math.min(b[i],hi[i])-Math.max(a[i],lo[i]);
   if(overlap(u)>.0001&&overlap(v)>.0001)assert.fail(label+' coplanar faces '+[key,lo,hi,a,b]);
  }
  other.push([lo,hi]);groups.set(key,other);
 }
 for(const {p} of faces){
  if(p.length!==4)continue;
  const q=p.map(local),[a,b,c]=q;
  const lo=a.map((_,i)=>Math.min(...q.map(x=>x[i]))),hi=a.map((_,i)=>Math.max(...q.map(x=>x[i])));
  const k=lo.findIndex((x,i)=>hi[i]-x<1e-6);
  if(k<0)continue;
  const u=(k+1)%3,v=(k+2)%3;
  const cross=(b[u]-a[u])*(c[v]-a[v])-(c[u]-a[u])*(b[v]-a[v]);
  if(Math.abs(Math.abs(cross)-(hi[u]-lo[u])*(hi[v]-lo[v]))<1e-7)put(k,Math.sign(cross),lo[k],lo,hi);
 }
 for(const {p,w,h,d,yaw} of boxes){
  if(Math.abs(Math.sin(2*(yaw-frame.a)))>1e-6)continue;
  const c=local(p),size=Math.abs(Math.cos(yaw-frame.a))>.5?[w,h,d]:[d,h,w];
  const lo=c.map((x,i)=>x-size[i]/2),hi=c.map((x,i)=>x+size[i]/2);
  for(let k=0;k<3;k++){
   put(k,-1,lo[k],lo,hi);put(k,1,hi[k],lo,hi);
  }
 }
}
let faceCount=0,boxCount=0,doorRise=0,flues=0;
assert.equal(result.length,5);
for(const {b,shell,faces,boxes,pipes} of result){
 const [x,z,w,d,lights,grilles,stacks]=expected.get(b.id);
 const [nw,sw]=b.p,ne=b.p.at(-1);
 const l=b.n,frame=scene.B.frame((nw[0]+ne[0])/2,(nw[1]+ne[1])/2,-Math.atan2(ne[1]-nw[1],ne[0]-nw[0]));
 checkPlanes(frame,faces,boxes,l);
 assert.equal(b.l,3,l);
 near(nw[0],x,.02,l);near(nw[1],z,.02,l);
 near(dist(nw,ne),w,.02,l);near(dist(nw,sw),d,.02,l);
 for(const u of [-.46,0,.46]){
  assert(!frame.free(w*u,d*.55),l+' hollow footprint');
  assert(frame.free(w*u,d+1.78),l+' blocked south lane');
 }
 assert(passable(...b.door,.373),l+' blocked north approach');
 assert(scene.canTakeOff({x:b.door[0],z:b.door[1],y:floorAt(...b.door)}),l+' door not clear of roof');
 assert(Math.cos(b.face)<-.99&&b.door[1]<nw[1]-2,l+' south door');
 const slopes=faces.filter(({p,m})=>m==='shingle'&&p.length===4);
 assert.equal(slopes.length,2,l+' pitched roof');
 for(const {p,lod} of slopes){
  const v=p.map(q=>new T.Vector3(...q));
  const n=new T.Triangle(v[0],v[1],v[2]).getNormal(new T.Vector3());
  assert(n.y>.7&&n.y<.96&&Math.abs(n.z)>.33,l+' bad pitch');
  near(Math.max(...v.map(q=>q.y)),b.roofSections.at(-1)[1],.73,l+' skyline');
  assert.equal(lod,0,l+' roof absent at distance');
 }
 const ridge=Math.max(...slopes.flatMap(({p})=>p.map(q=>q[1])));
 const midsurface=terrain(...frame.pt(0,d/2));
 assert(ridge-midsurface>11.7&&ridge-midsurface<13.1,l+' height');
 assert.equal(boxes.filter(({p,d})=>d===1.051&&p[1]>ridge).length,stacks,l+' stacks');
 const tops=pipes.filter(({p,h})=>p[1]>ridge&&h>.1);
 assert.equal(tops.length,[1384290196,1384290197].includes(b.id)?stacks*2:0,l+' chimney pipes');
 flues+=tops.length;
 const highest=Math.max(...boxes.concat(pipes).map(({p,h})=>p[1]+h*.5),ridge);
 assert(flightFloor(...frame.pt(0,d/2))>=highest,l+' flight through chimney');
 assert(shell.p===b.p&&shell.roof>=highest,l+' stale occupancy');
 const windows=faces.filter(({m,p})=>['glass','smokedGlass'].includes(m)&&p.length===4);
 const front=windows.filter(({p})=>p[1][0]>p[0][0]+.8);
 assert.equal(front.length,3*lights,l+' south lights');
 const north=windows.filter(({p})=>p[0][0]>p[1][0]+.8&&p[2][1]-p[0][1]<1);
 assert.equal(north.length,grilles,l+' decorative lights on the landings');
 const open=windows.filter(({p})=>Math.abs(p[1][0]-p[0][0])>.48&&Math.abs(p[1][2]-p[0][2])>.19);
 assert.equal(open.length,b.id===1384290190?2:b.id===1384290191?1:0,l+' open casements');
 for(const {p} of windows){
  for(const [u,y,v] of p)assert(y>=terrain(u,v)+.05,l+' window intersects grade '+[u,v]);
 }
 if(b.id===1384290188){
  assert.equal(b.p.length,8);
  near(dist(b.p[2],b.p[3]),.68,.005,'No. 11 south return');
  const treads=boxes.filter(t=>t.h===.189);
  assert.equal(treads.length,72,'No. 11 twin stair stacks');
  for(const s of [-1,1])assert(!frame.free(s*17,-.63),'walk through stairs');
  for(const s of [-1,1])for(const dx of [-.22,0,.22]){
   const u=s*12.824+dx;
   let y=frame.floor(u,-3.12);
   for(let j=1;j<=132;j++){
    const v=-3.12+.02*j,next=frame.floor(u,v);
    assert(frame.free(u,v,.36),'No. 11 stair pier blocks the door');
    doorRise=Math.max(doorRise,Math.abs(next-y));y=next;
   }
  }
  assert(doorRise<.16,'No. 11 entrance step '+doorRise);
 }
 for(const {p} of faces){
  const v=p.map(q=>new T.Vector3(...q));
  for(let j=2;j<v.length;j++){
   const area=new T.Triangle(v[0],v[j-1],v[j]).getArea();
   assert(area>1e-7,l+' invalid face '+JSON.stringify(p));
  }
 }
 faceCount+=faces.length;boxCount+=boxes.length;
}
assert(faceCount<13000&&boxCount<2900,'unexpected geometry growth');
for(const [x,z,y] of [[252,-472,30.88],[265,-472,31.24],[277,-472,31.36],
 [296,-472,31.54],[265,-464,31.49],[286,-464,31.89],[302,-464,31.75]]){
 near(terrain(x,z),y-12.8,.07,'No. 11 grade '+[x,z])
}
for(const x of [210.33,224.53]){
 const rise=floorAt(x,-524.13)-floorAt(x,-519.38);
 assert(rise>1.47&&rise<1.82,'No. 5 lost the back terrace');
}
assert(!passable(218.24,-521.03),'walk through retaining wall');
const routes=[
 [[210.33,-525.7],[210.33,-511.03]],[[224.53,-525.7],[224.53,-511.03]],
 [[201.46,-525.7],[235.51,-525.44]],[[201.43,-515.96],[233.59,-516.32]],
 [[233.59,-516.32],[234.05,-498.55]],[[253.55,-398.84],[306.72,-399.73]],
 [[252.18,-437.43],[311.87,-438.46]],[[252,-474.94],[315.2,-476.04]],
 [[252.7,-514.52],[314.55,-515.72]],[[251.97,-523.24],[252.7,-514.52]],
 [[301.92,-452.8],[303.96,-382.91]],[[254.06,-396.77],[254.3,-382.01]],
 [[252,-435.46],[252.5,-422.38]],[[237.07,-516.61],[237.07,-497.12]]
];
let peak=0,runs=0;
for(const route of routes)for(const hz of [30,60])for(const bike of [false,true])for(const reverse of [false,true]){
 const [[x,z],[u,v]]=reverse?route.slice().reverse():route;
 const floor=floorAt(x,z),limit=hz*(3+Math.hypot(x-u,z-v)/3.5);
 assert(passable(x,z,.36),'blocked starting point '+[x,z]);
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
assert(peak>.1&&peak<.21,'stair discontinuity '+peak);
console.log('PASS Dongshan houses, entry grades, flight, walks and rides',{runs,peak,doorRise,flues,faceCount,boxCount});
