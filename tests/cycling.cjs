// node tests/cycling.cjs
// Exercise the production controls and collision code against small fixtures
// on the campus map. No renderer, timer or network service is required.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const code=['core','cycling','player']
  .map(name=>fs.readFileSync(path.join(root,'src',name+'.js'),'utf8')).join('\n');
const game=Function('WORLD','THREE','matchMedia','navigator','document',code+`
 const profile={pace:4.9,cycled:0,walked:0,fov:62,sensitivity:1},cats=null,guards=[];
 let elapsed=0,activeScene='walk',indoor='',shadowPreset=-1,mirrorTime=0,fovBase=0;
 const count=()=>{},soundCue=()=>{},toast=()=>{},guideBrief=()=>{},updateHUD=()=>{};
 function park(x,z){
   const b={};
   cycleRecord=parkCycle(B.frame(x,z,0,floorAt(x,z)));
   cycleRange(b,0,32,true);
   cycleRecord=null;
   const a=new THREE.InstancedBufferAttribute(new Float32Array(32),16);
   a.array[13]=1;a.array[29]=2;
   b.cycleRef.attr=a;
   return a.array;
 }
 return {sprint:v=>sprintLock=v,walker,pressed,stick,travelSteps,lookAround,changeTravel,placeWalker,B,ridingSpeed,passable,floorAt,park};
`)(require(path.join(root,'assets/world.json')),require(path.join(root,'assets/three.min.js')),
  ()=>({matches:false}),{maxTouchPoints:0},{querySelector:()=>null});
const {walker:p,pressed,stick,travelSteps:step,changeTravel,placeWalker,B,ridingSpeed,floorAt}=game;
const east=Math.PI/2,z=149;
const advance=(hz,n=hz)=>{for(let i=0;i<n;i++)step(1/hz)};
function frameRates(){
  B.step(90,-51,96,96,100);
  // Mount facing the view, steer with the thumb and hold the final
  // heading while stopped. A previous camera pan cannot pull it back.
  for(const hz of [15,60,120]){
    placeWalker(90,-51,0);p.third=true;
    game.lookAround(-east/.00366*64/62,0);
    changeTravel('bike');
    assert(p.bike&&Math.abs(p.yaw-east)<1e-6&&Math.abs(p.facing-east)<1e-6);
    stick.y=-1;advance(hz);
    assert(p.x>93&&Math.abs(p.z+51)<1e-6,'bike ignored the view');
    stick.x=.65;advance(hz,Math.ceil(hz*.5));
    const course=p.yaw;
    assert(course>east+.3&&p.z> -51,'steering did not turn both the view and the bike');
    stick.x=stick.y=0;pressed.add('Space');advance(hz);
    assert(Math.cos(p.facing+course)<-.999,'rider not aligned after braking');
    pressed.clear();advance(hz,hz*6);
    assert(Math.abs(p.yaw-course)<1e-6);
    p.third=false;
  }
  for(const reverse of [false,true]){
    const key=reverse?'KeyS':'KeyW';
    let reference;
    for(const hz of [144,120,60,24,12,8,7]){
      function hold(sec){
        for(let t=0;t<sec-1e-9;t+=1/hz)step(Math.min(sec-t,1/hz));
      }
      function start(bike){
        placeWalker(90,-51,0);
        if(bike)changeTravel('bike');
        pressed.add(key);pressed.add('ShiftLeft');
      }
      start(false);hold(.25);
      const first=p.z;
      pressed.clear();hold(.5);
      const stop=p.z;
      start(false);pressed.add('ArrowRight');hold(2);
      const walk=[p.x,p.z];
      start(true);hold(1);pressed.add('KeyD');hold(2);
      const bike=[p.x,p.z];
      if(!reference)reference={first,stop,walk,bike};
      const drift=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
      assert(Math.abs(first-reference.first)<.001&&Math.abs(stop-reference.stop)<.002,'keyboard run-up or stop at '+hz);
      assert(drift(walk,reference.walk)<.025,'walking turn at '+hz);
      assert(drift(bike,reference.bike)<.04,'riding turn at '+hz);
    }
  }
  placeWalker(90,-51,0);changeTravel('bike');
  let probes=0;
  B.traffic={blocked(x,z,r){probes++;return z-r< -51.84}};
  advance(60);
  assert.equal(probes,0,'polled traffic while parked');
  p.vz=-15.8;pressed.add('KeyW');pressed.add('ShiftLeft');step(.158);
  assert(!p.speed&&probes>0&&probes<10,'repeated an already blocked tyre sweep');
  B.traffic=null;
  // Contact caches distinguish decks by exact elevation. A descent to
  // zero must finish, even on a display with a short frame interval.
  for(const bike of [false,true])for(const hz of [30,144]){
    placeWalker(90,-51,0);
    if(bike)changeTravel('bike');
    p.y=.14;p.floor=0;
    step(1/hz);
    assert(p.y>0&&p.y<.14,'lost step smoothing');
    advance(hz);
    assert.equal(p.y,p.floor,'continued adjusting elevation after coming to rest');
  }
}
function start(x,reverse=false){
  placeWalker(x,z,reverse?-east:east);
  changeTravel('bike');
  assert(p.bike);
  pressed.add(reverse?'KeyS':'KeyW');
  game.sprint(true);
}
function brake(){
  const distances=[];
  for(const hz of [7,12,24,60,120]){
    start(-24);
    advance(hz);
    const x=p.x;
    assert(p.speed>12);
    pressed.add('Space');
    advance(hz,hz*2);
    assert.equal(p.speed,0,'throttle held through the brake at '+hz+' Hz');
    distances.push(p.x-x);
    pressed.delete('Space');
    advance(hz);
    assert(p.speed>12,'releasing the brake lost the forward key');
  }
  assert(Math.min(...distances)>0&&Math.max(...distances)<.82);
  assert(Math.max(...distances)-Math.min(...distances)<.015,'stop distance depends on framerate');
  placeWalker(-20,z,east);
  changeTravel('bike');
  stick.y=-.23;
  advance(60);
  assert(p.speed>1&&p.speed<3,'partial thumbstick input lost');
  pressed.add('Space');
  advance(60);
  assert.equal(p.speed,0,'touch brake failed to override thumbstick');
}
function turns(){
  // Change heading while coasting at speed. From the first frame the
  // displacement must agree with the tyre probes, including in reverse.
  for(const hz of [7,12,24,30,60,120])for(const reverse of [false,true]){
    start(-24,reverse);
    advance(hz);
    const {x,z:z0}=p;
    p.yaw+=.37;
    step(1/hz);
    const dx=p.x-x,dz=p.z-z0;
    assert(Math.abs(dx*Math.cos(p.yaw)+dz*Math.sin(p.yaw))<1e-6,'tyres slid sideways');
    assert(Math.hypot(dx,dz)*hz>11,'lost momentum while steering');
  }
}
function obstacles(){
  B.frame(12,z).block(0,0,1.8,5);
  const street={x:9,y:floorAt(9,z),z},car={...street,u:0,v:1,width:1,half:2.2};
  const traffic=B.traffic={walkers:[],nearby:[],blocked(x,z,r,lead,y){
    return this.nearby.some(c=>Math.abs(c.y-y)<2.65&&Math.abs(x-c.x)<c.width+r&&Math.abs(z-c.z)<c.half+r);
  }};
  for(const reverse of [false,true]){
    for(const [kind,limit] of [['wall',11.1],['car',8],['guard',8.69],['walker',8.69]]){
      traffic.nearby=kind==='car'?[car]:[];
      traffic.walkers=kind==='walker'?[{...street,r:.31}]:[];
      B.dutyPosts=kind==='guard'?[street]:[];
      start(3,reverse);
      advance(7,12);
      assert(p.x>limit-1.2&&p.x+.813<limit,kind+' tyre contact');
      assert.equal(p.vx,0,'blocked velocity kept accelerating');
      const x=p.x;
      pressed.clear();pressed.add(reverse?'KeyW':'KeyS');
      step(.016);
      assert(p.x<x,kind+' blocked the escape');
      p.bank=.12;changeTravel('bike');
      assert(!p.bike&&!p.speed&&!p.bank,'dismounted with stale motion');
    }
  }
  B.dutyPosts=[];
  traffic.walkers=[{...street,r:.31,y:street.y+6}];
  traffic.nearby=[{...car,y:car.y-6}];
  start(3);
  advance(7,12);
  assert(p.x>10,'other deck blocked this street');
}
function parking(){
  // The previous fixture has a wall at x=11.1. A student can lean over
  // the stand to borrow a bike but the bike needs a little more room.
  const buffer=game.park(11.95,z);
  const backup=buffer.slice();
  function checkWheels(){
    for(const axle of [-.813,.813]){
      const x=p.x+axle*Math.sin(p.facing),v=p.z+axle*Math.cos(p.facing);
      assert(game.passable(x,v,.005,p.floor),'wheel inside stand');
    }
  }
  placeWalker(10.68,z,east);
  changeTravel('bike');
  assert(p.bike&&p.x>=9.85&&p.x<=10.28);
  assert(buffer[13]===-3000&&buffer[29]===-3000);
  checkWheels();
  changeTravel('bike');
  assert.deepEqual(buffer,backup,'return did not restore parked geometry');
  placeWalker(10.68,z,0);
  changeTravel('bike');
  p.yaw=east;
  step(.033);
  checkWheels();
  placeWalker(-20,z,east);
  assert(!p.bike);
  assert.deepEqual(buffer,backup,'teleport stranded a borrowed bike');

  // Two parallel rows leave 88 cm of clear pavement. The bike fits
  // along this gap but cannot be spawned across it.
  for(const side of [-1,1])B.frame(-8+side*1.34,z).block(0,0,1.8,5);
  placeWalker(-8,z,east);
  changeTravel('bike');
  assert(p.bike&&Math.abs(Math.sin(p.yaw))<.05,'could not mount in a narrow aisle');
  checkWheels();
  pressed.add('KeyW');
  advance(24,10);
  checkWheels();
  assert(Math.abs(p.z-z)>1,'failed to roll out of the aisle');
}
function uphill(){
  const x=-40,ground=floorAt(x,z);
  B.frame(x,z).step(1,0,.7,2,ground+.2);
  const forward=ridingSpeed({x,z,floor:ground,yaw:east},false);
  const backward=ridingSpeed({x,z,floor:ground,yaw:-east},false,true);
  const down=ridingSpeed({x,z,floor:ground,yaw:-east},false);
  assert(forward<down&&Math.abs(forward-backward)<.001,'reversed slope while backing uphill');
}
frameRates();
brake();
turns();
obstacles();
parking();
uphill();
console.log('Cycling controls, braking, tyre clearance, dismount and slope checks passed.');
