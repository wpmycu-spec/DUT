// node tests/stadium_walks.cjs
// Use the real world, raised steps and movement integrator without a GPU.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const load=k=>fs.readFileSync(path.join(root,'src',k+'.js'),'utf8');
const env={
  THREE:require(path.join(root,'assets/three.min.js')),
  WORLD:JSON.parse(fs.readFileSync(path.join(root,'assets/world.json'),'utf8')),
  atob:s=>Buffer.from(s,'base64').toString('latin1'),
  profile:{walked:0,cycled:0,pace:4.9,chain:0,lap:0},elapsed:0,indoor:'',guards:[],
  document:{getElementById:()=>null},put(){},soundCue(){},count:k=>env.profile[k]++,points(){},
  modulesUI:{day:{event(){}}},
  navigator:{maxTouchPoints:0},matchMedia:()=>({matches:false})
};
const src=['core','grading','arrival','sports','mobility','cycling','player','activities'].map(load).join('\n');
const {trackPosition,pressed,walker,passable,floorAt,travelSteps,benchSpots,signs,triBatches,MM,seat,lap}=vm.compileFunction(src+`
  // Record activity state while leaving DOM and audio out of this check.
  startActivity=m=>{mode=m};drawActivity=()=>{};
  fitStreetGrades();indexCampusRoads();
  buildSports(B);
  return {trackPosition,pressed,walker,passable,floorAt,travelSteps,benchSpots,signs,triBatches,MM,
    lap:hz=>{
      mode={kind:'run',distance:0,time:0,heat:0,streak:0,hits:0,count:0,beat:0,last:-1};
      runPush();
      for(let i=0;i<90*hz&&!mode.done;i++){
        if(Math.abs(mode.beat-Math.round(mode.beat))<.05)runPush();
        tickLap(mode,1/hz);
        if(mode.distance>0&&!passable(walker.x,walker.z,.346))throw Error('Lap blocked');
      }
      const result=mode;mode=null;return result
    },
    seat:b=>{takeSeat(b);const s=mode.spot;mode=null;return s}};
`,Object.keys(env))(...Object.values(env));
const L=42.195;
// Compare the packed Float32 coordinates, including elevation. Every edge
// of the eight blue lanes should meet a white separator with no overlap.
const rubber=new Set(),paint=new Set();
for(const {count,p,c} of triBatches.values())for(let i=0;i<count;i++){
  const x=p[3*i],y=p[3*i+1],z=p[3*i+2];
  if(x<155||x>249||z<187||z>365||Math.abs(y-.023)>.001)continue;
  const key=x+','+y+','+z;
  if(c[4*i+3]===MM.track)rubber.add(key);
  if(c[4*i+3]===MM.flat)paint.add(key);
}
assert(rubber.size>2400,'undersampled edge');
for(const key of rubber)assert(paint.has(key),'separated lane stripe at '+key);
let samples=0;
function checkLane(x,z){
  assert(passable(x,z,.38),'blocked lane '+[x,z]);
  assert(Math.abs(floorAt(x,z))<.005,'raised lane '+[x,z]);samples++;
}
for(let i=0;i<4000;i++){
  const [x,z]=trackPosition(i*.1);
  // Radius of a 400 m measuring line is 36.80 m at each end. The runner
  // stays in the middle of lane 1, on a slightly larger 37.11 m circle.
  const u=x-202,v=z-276,w=Math.sign(v)*Math.max(0,Math.abs(v)-L);
  assert(Math.abs(Math.hypot(u,w)-37.11)<1e-7);
  for(let lane=0;lane<8;lane++){
    const q=1.22*lane/37.11;
    checkLane(x+u*q,z+w*q)
  }
}
for(let lane=0;lane<9;lane++)for(let k=0;k<=1000;k++)checkLane(164.89-lane*1.22,218.195+k*.1);
for(const hz of [30,60]){
  const m=lap(hz);
  assert(m.done&&m.distance===400&&m.hits>50,'unreachable finish');
  assert(Math.hypot(walker.x-164.89,walker.z-318.195)<.02,'off finish line')
}
assert.equal(env.profile.lap,2);
// Both uprights and the landing bed must be solid, with a clear path around them.
for(const x of [210.64,212.8,214.96])assert(!passable(x,220.663,.212));
assert(!passable(212.8,218.7,.212));
const marker=signs.find(s=>s.text==='B3');
assert(marker&&marker.x>202&&marker.z<192&&Math.sin(marker.a)<0&&Math.cos(marker.a)>0,'B3 must face the north bend');
const spots=benchSpots.filter(b=>b.x>260&&b.x<262&&b.z>226&&b.z<326);
assert.equal(spots.length,16);
const routes=[[[202,171],[202,214],[202,219]],
  [[203,222],[207.88,222],[207.88,215.34],[217.42,215.34],[217.42,222],[203,222]]];
for(const z of [226.4,325.6])assert(!passable(257,z,.27),'open side parapet');
for(let i=0;i<8;i++){
  const z=232.6+i*12.4,aisle=z+(i<4?6.2:-6.2);
  for(const x of [252.92,254.42,255.31])assert(Math.abs(floorAt(x,z)-1.166)<.002,'sunk terrace');
  assert(!passable(252.32,z,.28),'open gallery railing');
  routes.push([[250.4,aisle],[255.23,aisle],[255.23,z],[252.96,z]])
}
for(const b of spots){
  const {x,y,z,yaw}=seat(b);
  assert(Math.abs((floorAt(x,z)-y)-.44)<.02,'seat and hip disagree');
  for(const d of [.315,.508]){
    const floor=floorAt(x+Math.sin(yaw)*d,z+Math.cos(yaw)*d);
    assert(Math.abs(floor-y)<.037,'feet would float above the tread')
  }
  for(const d of [.49,1.1,1.64,2.22]){
    const u=x+d*Math.sin(yaw),v=z+d*Math.cos(yaw);
    assert(passable(u,v,.34)&&floorAt(u,v)<y+.081,'blocked portrait camera')
  }
  const aisle=276+Math.max(-3,Math.min(3,Math.round((b.z-276)/12.4)))*12.4;
  routes.push([[250.4,aisle],[260.19,aisle],[260.19,b.z]]);
}
let walks=0,highest=0;
for(const route of routes)for(const hz of [30,60])for(const reverse of [false,true]){
  const [start,...waypoints]=reverse?route.slice().reverse():route;
  const [x,z]=start,floor=floorAt(x,z);
  assert(passable(x,z,.312),'blocked approach '+start);
  Object.assign(walker,{x,z,floor,y:floor,vx:0,vz:0,vy:0,jump:0,bike:false,fly:false,grounded:true});
  pressed.clear();pressed.add('KeyW');
  for(const [u,v] of waypoints){
    let n=0;
    while(Math.hypot(walker.x-u,walker.z-v)>.19){
      const h=walker.floor;
      walker.yaw=Math.atan2(u-walker.x,walker.z-v);
      travelSteps(1/hz);
      highest=Math.max(highest,Math.abs(h-walker.floor));
      assert(++n<hz*12,'stuck '+[walker.x,walker.z]+' heading to '+[u,v]);
    }
  }
  walks++
}
assert(highest<.23,'skipped step');
console.log('PASS',rubber.size,'shared vertices,',samples,'lane samples,',spots.length,'seats,',walks,'walks, max step',highest.toFixed(3),'m');
