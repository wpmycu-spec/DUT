// node tests/gym_walks.cjs
// Closed-loop walks across the gym forecourt with the production stepper.
// Only the first sports stage is needed. No rendering or traffic.
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const env={
  THREE:require(path.join(root,'assets/three.min.js')),
  WORLD:JSON.parse(read('assets/world.json')),
  atob:value=>Buffer.from(value,'base64').toString('latin1'),
  profile:{walked:0,cycled:0,pace:4.9},elapsed:0,indoor:'',guards:[],
  navigator:{maxTouchPoints:0},matchMedia:()=>({matches:false})
};
const load=k=>read('src/'+k+'.js');
const src=['core','grading','arrival','sports','mobility','cycling','player'].map(load).join('\n');
const {walker,pressed,passable,floorAt,travelSteps,B,benchSpots}=vm.compileFunction(src+`
  fitStreetGrades();
  indexCampusRoads();
  assembleSports(B).next();
  return {walker,pressed,passable,floorAt,travelSteps,B,benchSpots};
`,Object.keys(env))(...Object.values(env));
const hall=B.frame(317.7,242.05,Math.PI-.009);
const pt=(x,z)=>hall.pt(x,z);
const routes=[],add=(name,points,rise=0)=>routes.push({name,points,rise});
for(const s of [-1,1]){
  for(const z of [40.91,41.45,42.81,43.69,45.49]){
    add('stairs '+s+' v'+z,[pt(7.88*s,72.8),pt(7.88*s,z),pt(36.35*s,z),pt(36.35*s,36.89)],6.18);
  }
  for(const x of [30.88,34.6,39.75])add('lateral '+s+' u'+x,[pt(s*x,45.32),pt(s*x,36.95),pt(-s*x,36.95)]);
  for(const x of [1.32,6.43,11.98])add('five steps '+s+' u'+x,[pt(s*x,50.71),pt(s*x,40.88)],.9);
}
for(const x of [312.54,313.77,315.05])add('cross '+x,[[x,139.47],[x,185.6],[x,198.03]],B.g(317.7,242.05)+.9-floorAt(x,139.47));
for(const x of [264.87,266.34,267.71])add('west '+x,[[x,139.47],[x,184],[x,208.38]]);
for(const z of [166.5,167.32,191.4,192.39])add('open paving '+z,[[268.14,z],[333.25,z]]);
add('Houde',[[334.18,162.7],[334.18,194.92],[360.22,194.92]]);
add('memorial',[[313.77,163.39],[313.77,186.65],[304.18,186.65],[304.18,183.82],[301.95,183.82],[299.9,182.03]]);
assert(benchSpots.length>=2,'missing seats by the western garden');
for(const [i,b] of benchSpots.entries()){
 const u=b.x+Math.sin(b.a)*.86,v=b.z+Math.cos(b.a)*.86;
 assert(passable(u,v,.384),'seat approach unavailable');
 // takeSeat offsets the sitter by 84 mm. The front camera adds 2.22 m.
 for(const d of [.67,1.093,1.51,1.92,2.304]){
   assert(passable(b.x+Math.sin(b.a)*d,b.z+Math.cos(b.a)*d,.341),'seat view obstructed '+i);
 }
 add('seat '+i,[[u,v+2],[u,v]]);
}
let maxDelta=0,runs=0,covered=0,scan=0,total=0;
// Check step counts beside both rails as well as along the centre lines.
const sample=(p,q,n)=>{
 const N=Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/.057);
 let edges=0,prev;
 for(let i=0;i<=N;i++){
   const x=p[0]+(q[0]-p[0])*i/N,z=p[1]+(q[1]-p[1])*i/N,y=floorAt(x,z,prev);
   assert(passable(x,z,.367,prev),'blocked '+[x,z]);
   if(i){
    assert(y-prev>=-.001&&y-prev<.188,'skipped stair '+[x,z]);
    if(y-prev>.06)edges++;
   }
   prev=y;scan++;
 }
 assert.equal(edges,n);
 total++;
};
for(let i=-24;i<=24;i++)sample(pt(i*.49,50),pt(i*.49,41),5);
for(const s of [-1,1])for(let k=0;k<=14;k++){
 const z=40.91+k*.331;
 sample(pt(s*7.65,z),pt(s*36.36,z),30);
}
for(const {name,points,rise} of routes)for(const hz of [30,60])for(const dir of [-1,1]){
 const route=dir<0?[...points].reverse():points,[x,z]=route[0],floor=floorAt(x,z);
 assert(passable(x,z,.31),name+' spawn '+[x,z]);
 Object.assign(walker,{x,z,y:floor,floor,vx:0,vz:0,vy:0,jump:0,bike:false,fly:false,grounded:true});
 pressed.clear();pressed.add('KeyW');
 let frames=0;
 for(const [u,v] of route.slice(1)){
   while(Math.hypot(u-walker.x,v-walker.z)>.215){
     const {x:a,z:b,floor:h}=walker;
     walker.yaw=Math.atan2(u-a,b-v);
     travelSteps(1/hz);
     covered+=Math.hypot(walker.x-a,walker.z-b);
     maxDelta=Math.max(maxDelta,Math.abs(walker.floor-h));
     assert(++frames<37*hz,name+' at '+[a,b]+' towards '+[u,v]);
   }
 }
 if(rise)assert(Math.abs(walker.floor-floor-dir*rise)<.065,name+' rise');
 runs++;
}
assert(maxDelta<.23,'skipping steps');
console.log({runs,covered,maxDelta,profiles:total,samples:scan,seats:benchSpots.length});
