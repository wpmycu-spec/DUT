// node tests/sports_survey.cjs
// The narrow cut between both courts, plus the stair on the west ridge.
// Use local game coordinates and the production movement/roof indexes.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const env={
  THREE:require('../assets/three.min.js'),WORLD:JSON.parse(read('assets/world.json')),
  atob:s=>Buffer.from(s,'base64').toString('latin1'),
  navigator:{maxTouchPoints:0},matchMedia:()=>({matches:false}),
  guards:[],elapsed:0,indoor:'',profile:{walked:0,cycled:0,pace:4.9}
};
const code=['core','grading','terraces','xishan','west','arrival','sports','cycling',
  'shilin','player','streets','blocks','mobility','content'].map(k=>read('src/'+k+'.js')).join('\n');
const {B,fields,walker,travelSteps,pressed,floorAt,flightFloor,signs,treeList,triBatches,MM}=
  Function(...Object.keys(env),code+`
    fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
    buildSports(B);buildShilin(B);
    const district=buildWest(B);
    const hall=district.buildings.find(b=>b.n==='西部体育中心');
    // Only the two custom buildings need secondaryBlocks in this test.
    world.buildings=[hall,world.buildings.find(b=>b.id===233806531)];
    genericCampus(B);
    return {B,fields:sportsSites,walker,travelSteps,pressed,floorAt,flightFloor,signs,treeList,triBatches,MM}
  `)(...Object.values(env));

const pitch=B.frame(...fields.seven),gate=pitch.frame(31.145,0,Math.PI/2);
const court=B.frame(...fields.mingde),west=B.frame(-925,-470,1.345);
const gym=west.frame(463.722,-57.067,-Math.PI/2),tennis=B.frame(-1109.8,-388.93,-.208);
const names=s=>signs.filter(v=>v.text===s);
assert.equal(names('西北门').length,2);
const plaque=names('77足球场')[0];
assert(plaque&&plaque.z>gate.z&&plaque.y-pitch.g(0,0)<.73&&Math.sin(plaque.a)>.99);
const [c1,c2,c3]=['C1','C2','C3'].map(k=>names(k)[0]);
assert(c1.z<c2.z&&c2.z<c3.z&&Math.abs(c2.z-276)<.02);
const avenue=treeList.filter(t=>t.z>=-624&&t.z<-558.41&&t.x>143&&t.x<155&&t.h>10);
for(const s of [-1,1])assert(avenue.filter(t=>s*(t.x-149)>0).length>=9,'missing canopy');
for(const [site,w,d,limit] of [[pitch,63.05,69.6,.04],[court,45.14,27,.01]]){
  const centre=site.g(0,0);
  for(let i=0;i<=170;i++)for(let j=0;j<=170;j++)
    assert(Math.abs(site.g(w*(i/170-.5),d*(j/170-.5))-centre)<limit,'regraded playing field');
}
const drop=pitch.g(0,0)-B.g(149,gate.z);
assert(drop>.32&&drop<.42,'lost the footway below the wall');
let profiles=0,runs=0,samples=0,peak=0;
function profile(frame,x,a,b,steps){
  let count=0,y=frame.floor(x,a);
  const n=Math.ceil(Math.abs(b-a)/.046);
  for(let j=1;j<=n;j++){
    const z=a+(b-a)*j/n,h=frame.floor(x,z);
    assert(frame.free(x,z,.343),'blocked '+frame.pt(x,z));
    if(h-y>.07)count++;
    peak=Math.max(peak,Math.abs(h-y));
    assert(Math.abs(h-y)<.19,'sudden drop at '+frame.pt(x,z));
    y=h;samples++;
  }
  profiles++;
  assert.equal(count,steps,'lost or buried treads on '+frame.pt(x,a));
}
function walk(frame,x,a,b){
  for(const hz of [30,60])for(const reverse of [true,false]){
    const [[u,v],[tx,tz]]=frame.coords([[x,reverse?b:a],[x,reverse?a:b]]);
    const floor=floorAt(u,v);
    Object.assign(walker,{x:u,z:v,floor,y:floor,yaw:Math.atan2(tx-u,v-tz),
      vx:0,vy:0,vz:0,jump:0,grounded:true,bike:false,fly:false});
    pressed.clear();pressed.add('KeyW');
    let ticks=0;
    while(Math.hypot(tx-walker.x,tz-walker.z)>.19){
      const last=walker.floor;
      travelSteps(1/hz);
      peak=Math.max(peak,Math.abs(last-walker.floor));
      assert(++ticks<hz*23,'stuck on '+[walker.x,walker.z]);
    }
    runs++;
  }
}
for(const x of [-1.2,-.6,0,.6,1.2]){
  profile(gate,x,7.75,-2,3);
  profile(gym,x,23.37,53.65,27);
  walk(gate,x,7.75,-2);
  walk(gym,x,23.37,53.65);
}
for(const x of [6.77,7.7,8.63]){
  profile(court,x,-22,-10,0);
  walk(court,x,-22,-10);
}
for(const x of [143,143.4,148.6,154.4])walk(B,x,-621,-558.5);
walk(tennis,40.71,-16.1,15.1);
assert(peak<.202,'walking over a skipped stair');

// The flight hull must clear actual packed roof vertices. Check the
// curved shell and pool at both edges, not just at their centre points.
let vertices=0;
for(const {count,p,c} of triBatches.values())for(let i=0;i<count;i++){
  if(c[i*4+3]!==MM.metal)continue;
  const [x,y,z]=p.subarray(3*i,3*i+3);
  if(x<270||x>381||z<202||z>333||y<10)continue;
  assert(flightFloor(x,z,.12)>=y-.02,'unprotected roof at '+[x,y,z]);
  vertices++;
}
assert(vertices>8000);
const clearance=(x,z)=>flightFloor(...gym.pt(x,z))-gym.g(0,0);
assert(clearance(14,0)>17.9&&clearance(-24,0)>14.8&&clearance(-24,0)<15.5);
assert(clearance(-9,0)<5.5&&clearance(-9,-17)>11.4,'open slot missing');
assert(flightFloor(...tennis.pt(46,-9))>flightFloor(...tennis.pt(46,12))+1.9);
console.log('PASS',profiles,'profiles,',samples,'samples,',runs,'round-trip legs, peak',
  peak.toFixed(3),'m,',vertices,'roof vertices');
