// node tests/gait.cjs
// Measure the production third-person character on a level test deck. No
// access to the procedural gait clock, contact flags or controller internals.
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path');
const root=join(__dirname,'..');
const source=['core','avatar','player'].map(file=>readFileSync(join(root,'src',file+'.js'),'utf8')).join('\n');
const T=require(join(root,'assets/three.min.js'));
async function checkGait(){
const cast=await require('./character_fixture.cjs').loadCharacters();
const game=Function('CampusCast','THREE','WORLD','matchMedia','navigator',source+`
  B.step(0,0,120,120,100);
  const profile={pace:4.9,color:2,pets:[],walked:0,sensitivity:1,touchSensitivity:1},pluginList=[];
  const wearTitle=()=>'',publicActivity=()=>'',campusArea=()=>'';
  let elapsed=0,indoor='',activeScene='walk',fovBase=64;
  return {sprint:v=>sprintLock=v,B,walker,profile,pressed,stick,localAvatar,travelSteps,lookAround,
    touch:v=>dragging=v?{touch:true}:null,avatars:buildAvatars(B)};
`)(cast,T,require(join(root,'assets/world.json')),()=>({matches:false}),{});
const {walker:p,profile,pressed,stick,localAvatar,travelSteps,avatars}=game;
const {min,max,cos,sin,atan2,abs,hypot}=Math;
const deck=100;
let t=0;
function reset(height=0,bag=0,outfit=7){
  Object.assign(p,{x:0,y:deck,z:0,yaw:Math.PI,pitch:0,orbit:null,facing:0,turnTo:null,speed:0,vx:0,vz:0,floor:deck,third:true});
  profile.look=height<<10|bag<<16|outfit<<13;
  pressed.clear();game.sprint(false);stick.y=0;avatars.update([],t);
  return frame(1/60).feet;
}
function frame(dt,peer=null){
  if(!peer)travelSteps(dt);
  const actor=peer||localAvatar();
  t+=dt;avatars.update([actor],t,dt);
  const root=avatars.root;
  root.updateMatrixWorld(true);
  const bone=name=>root.getObjectByName(name);
  function limb(side){
    const b=bone('鞋'+side);
    // The two lowest rings of the actual bevel. Tilted shoes may rock from
    // heel to toe, so track each possible contact point between frames.
    const rim=[[-.0905,-.049425],[-.0905,.117425],[-.085985,-.08303],[-.085985,.15103]]
      .map(([y,z])=>new T.Vector3(0,y,z).applyMatrix4(b.matrixWorld));
    const gap=min(...rim.map(pt=>pt.y-deck));
    assert(gap>=-.001&&gap<.33,actor.action+' sole gap '+gap);
    return {rim,down:gap<.004,shoe:b.position.clone(),hand:bone('手'+side).position.clone(),
      elbow:bone('小臂'+side).position.clone(),hip:bone('大腿'+side).position.clone(),
      shoulder:bone('衣袖'+side).position.clone().applyMatrix4(bone('衣身').matrix),
      knee:bone('小腿'+side).position.clone(),stretch:bone('大腿'+side).scale.y};
  }
  return {feet:[limb(-1),limb(1)],yaw:actor.yaw,lean:bone('衣身').rotation.x,action:actor.action,speed:p.speed};
}
function cruise(hz,speed,height){
  reset(height,height%4,height);
  profile.pace=max(2.1,min(speed,6.4));
  if(speed>6.4&&speed<9.4)stick.y=-speed/9.4;
  else if(speed<2.1)stick.y=-speed/profile.pace;
  else pressed.add('KeyW');
  game.sprint(speed>6.4);
  const contacts=[];
  let wristHeight=-Infinity,armLength;
  let previous,flight=0,counter=0,maxSlide=0,opposed=0,single=0,balanced=0;
  const n=3*hz;
  for(let i=-hz;i<n;i++){
    const current=frame(1/hz);
    if(i>=0){
      const [a,b]=current.feet;
      // Wrist and elbow both live in chest space. The palm clears the
      // shirt on the return stroke without stretching the forearm.
      for(const {elbow,hand} of current.feet){
        const reach=hand.distanceTo(elbow);
        armLength??=reach;
        assert(abs(reach-armLength)<.0001,'forearm stretches during a stride');
        if(speed>4&&abs(hand.z)<.055)assert(abs(hand.x)>.201,'hand crossed the hem');
        wristHeight=max(wristHeight,hand.y);
      }
      if(!a.down&&!b.down)flight++;
      if((b.hand.z-a.hand.z)*(b.shoe.z-a.shoe.z)<0)counter++;
      if((b.shoulder.z-a.shoulder.z)*(b.hip.z-a.hip.z)<0)opposed++;
      if(a.down!==b.down){
        single++;
        if((a.hip.x+b.hip.x)*(b.down?1:-1)>0)balanced++;
      }
      for(let j=0;j<2;j++){
        const x=previous.feet[j],y=current.feet[j];
        if(y.down&&!x.down)contacts.push(i);
        if(y.down&&x.down){
          const delta=y.rim.map((pt,k)=>hypot(pt.x-x.rim[k].x,pt.z-x.rim[k].z));
          maxSlide=max(maxSlide,min(...delta));
        }
        assert(y.stretch<1.15,'extended support leg');
      }
    }
    previous=current;
  }
  assert(abs(speed-p.speed)<.001,'travel speed changed');
  if(speed>4)assert(wristHeight>.251,'running wrist never reached the chest');
  assert(counter/n>.66,'arm and opposite leg lost their rhythm');
  assert(opposed/n>.87,'hips and shoulders failed to counter-rotate');
  assert(single>0&&balanced/single>.88,'weight shifted off the supporting foot');
  assert(maxSlide<.018,'slip '+maxSlide);
  if(speed<=2.1)assert(flight===0,'walking without support');
  if(speed>4)assert(flight>n*.24&&flight<n*.76,'running flight');
  const rate=hz*(contacts.length-1)/(contacts.at(-1)-contacts[0]);
  assert(rate>=1.8&&rate<=5,'cadence '+rate);
  return {rate,flight:flight/n,lean:previous.lean,maxSlide};
}
function settled(feet,rest){
  // Each shoe has its own offset in the relaxed stance. Check both
  // coordinates against the initial planted pose after a stop.
  for(const [i,f] of feet.entries()){
    assert(f.down&&f.shoe.distanceTo(rest[i].shoe)<.001,'incomplete stop');
  }
  assert(abs((feet[0].shoe.z+feet[1].shoe.z)*.5-.024)<.001);
}
function changes(hz,height,legacy=false){
  const rest=reset(height,height%4,height);
  profile.pace=legacy?5.2:5.6;
  let last;
  for(const key of ['KeyW','fast','KeyW','KeyS','KeyW','KeyD','KeyA','']){
    pressed.clear();
    stick.y=0;
    game.sprint(key==='fast');
    if(key==='fast'&&legacy)stick.y=-8.4/9.4;
    else if(key==='fast')pressed.add('KeyW');
    else if(key)pressed.add(key);
    for(let j=0;j<Math.ceil(.64*hz);j++){
      const current=frame(1/hz);
      if(last){
        const diff=current.yaw-last.yaw;
        assert(abs(atan2(sin(diff),cos(diff)))<=15.01/hz,'snapped heading');
        for(const [i,f] of current.feet.entries()){
          assert(f.stretch<1.15);
          for(const joint of ['shoe','hand','knee']){
            // A planted shoe moves back at ground speed in avatar space.
            // Keep the same 1.2 m/s headroom above the old 8.4 m/s run.
            const extra=joint==='shoe'?max(0,current.speed-8.4,last.speed-8.4):0;
            assert(f[joint].distanceTo(last.feet[i][joint])<(9.6+extra)/hz,'abrupt '+joint+' at '+key);
          }
        }
      }
      last=current;
    }
  }
  assert.equal(last.action,'idle');
  settled(last.feet,rest);
}
// Ctrl used to freeze the legs while the controller kept its full sprint
// speed. Crouch should shorten steps without clearing a held Shift.
function crouching(hz,height,ctrl){
  const rest=reset(height,1,7);
  profile.pace=5.6;
  pressed.add('ShiftLeft');pressed.add('KeyW');
  for(let i=0;i<hz;i++)frame(1/hz);
  pressed.add(ctrl);
  let previous,slip=0,contacts=[0,0];
  for(let i=0;i<3*hz;i++){
    const sample=frame(1/hz);
    assert.equal(sample.action,'crouch');
    if(i>=hz){
      assert(sample.speed>1&&sample.speed<2,'unreachable crouched stride');
      assert(sample.feet.some(f=>f.down),'airborne in a crouch');
      for(const [j,foot] of sample.feet.entries()){
        const last=previous.feet[j];
        if(foot.down&&!last.down)contacts[j]++;
        if(foot.down&&last.down)slip=max(slip,min(...foot.rim.map((p,k)=>
          hypot(p.x-last.rim[k].x,p.z-last.rim[k].z))));
      }
    }
    previous=sample;
  }
  assert(contacts.every(n=>n>=2),'missing alternating steps');
  assert(slip<.018,'crouched sole slid '+slip);
  pressed.delete(ctrl);
  for(let i=0;i<hz;i++)previous=frame(1/hz);
  assert.equal(previous.action,'run');
  assert(abs(previous.speed-9.4)<.001);
  pressed.clear();
  for(let i=0;i<hz;i++)previous=frame(1/hz);
  settled(previous.feet,rest);
}
// A ground-only modifier makes the slow walk reachable at the default
// travel setting. Sprint and crouch still have their original priorities.
reset();
profile.pace=5.6;
pressed.add('KeyW');
for(const [key,down,target] of [['KeyQ',true,1.45],['ShiftLeft',true,9.4],['ShiftLeft',false,1.45],
    ['KeyC',true,1.48],['KeyC',false,1.45],['KeyQ',false,5.6]]){
  if(down)pressed.add(key);else pressed.delete(key);
  for(let i=0;i<40;i++)frame(1/60);
  assert(abs(p.speed-target)<.001,key+' speed '+p.speed);
  assert.equal(profile.pace,5.6);
}
const remap=Function(readFileSync(join(root,'src/bindings.js'),'utf8')+'\nreturn checkedBinds;')();
assert.deepEqual(remap({A:'Q',B:'Z'}),{A:'Q',B:'Z',Q:'A'});
assert.deepEqual(remap({A:'Q',Q:'A'}),{A:'Q',Q:'A'});

for(const hz of [22,30,60]){
  crouching(hz,1,'ControlLeft');crouching(hz,7,'ControlRight');crouching(hz,0,'KeyC');
  const results=[1.45,2.1,5.6,9.4].map(speed=>cruise(hz,speed,0));
  for(const previous of [5.2,8.4])cruise(hz,previous,0);
  for(let j=1;j<results.length;j++){
    assert(results[j].rate>results[j-1].rate);
    assert(results[j].lean>results[j-1].lean);
  }
  for(let i=0;i<8;i++){changes(hz,i,true);changes(hz,i)}
  console.log(hz+' Hz',results.map(x=>x.rate.toFixed(2)).join(' / '),'steps per second, all heights');
}
// A brief gap in an interpolated network stream should not reset the walk.
// A stopped stream, a reused slot and a teleport should not carry a foot lock.
reset();
const remote={...localAvatar(),id:'classmate',yaw:0,action:'idle'};
const remoteRest=frame(1/60,remote).feet;
remote.action='walk';
for(let i=0;i<36;i++){remote.z+=.07;frame(1/60,remote)}
const heldPose=frame(0,remote);
for(const [i,f] of frame(0,remote).feet.entries()){
  assert(f.shoe.distanceTo(heldPose.feet[i].shoe)<1e-8,'paused view moved');
}
for(let i=0;i<3;i++){
  const sample=frame(1/60,remote);
  assert(sample.lean>.065&&heldPose.lean>.065,'single missing snapshot reset movement');
}
for(let i=0;i<30;i++)frame(1/60,remote);
settled(frame(1/60,remote).feet,remoteRest);
for(let i=0;i<36;i++){remote.z+=.08;frame(1/60,remote)}
remote.z+=14;
settled(frame(1/60,remote).feet,remoteRest);
// Reverse faces the camera in any compass direction. A tap shorter than
// the turn must finish at rest. Free orbit afterwards must not turn the feet.
for(const hz of [22,30,60,120])for(const yaw of [0,-1.81,Math.PI,5.31]){
  reset();
  p.yaw=yaw;p.facing=Math.PI-yaw;
  const dt=1/hz,step=n=>{for(let i=0;i<n;i++)travelSteps(dt)};
  pressed.add('KeyS');step(1);pressed.clear();step(hz);
  assert(abs(p.yaw-yaw)<1e-8&&cos(p.facing+yaw)>.99999,'tap S at '+hz);
  assert(p.z*cos(yaw)-p.x*sin(yaw)>0&&p.speed<.01);
  const heading=p.facing;
  p.yaw+=.86;step(hz);
  assert(abs(p.facing-heading)<1e-6,'orbit dragged the idle player');
  pressed.add('KeyW');step(hz);
  assert(cos(p.facing+p.yaw)<-.999,'forward after facing camera');
  pressed.clear();pressed.add('KeyS');step(Math.ceil(hz*.36));
  assert(cos(p.facing+p.yaw)>.998&&p.speed>4,'moving towards camera');
  pressed.add('KeyD');step(hz);
  assert(abs(cos(p.facing+p.yaw)-Math.SQRT1_2)<.01,'diagonal movement');
  pressed.delete('KeyD');p.third=false;step(hz);
  assert(cos(p.facing+p.yaw)<-.999,'first person still backs up');
}
// Use real mouse and thumb input to orbit. Walking forward must no
// longer point the player down the camera axis. Keep the pitch even
// after a four-second rest and interrupt a return without any jump.
for(const hz of [15,30,60,120])for(const touch of [false,true]){
  reset();
  const dt=1/hz,step=n=>{for(let i=0;i<n;i++)travelSteps(dt)};
  const angle=touch?-Math.PI/2:Math.PI*2.5;
  game.touch(touch);game.lookAround(-angle/.00366,53);game.touch(false);
  const yaw=p.yaw,pitch=p.pitch;
  if(touch)stick.y=-1;else pressed.add('KeyW');
  step(hz*5);
  assert(Math.abs(p.x)<.001&&p.z>22&&cos(p.facing)>.999,'forward moved into the lens');
  assert.equal(p.yaw,yaw);
  stick.y=0;pressed.clear();step(Math.floor(hz*3.8));
  assert.equal(p.yaw,yaw,'returned while still active');
  game.touch(true);step(hz*5);game.touch(false);
  assert.equal(p.yaw,yaw,'stationary finger was ignored');
  step(hz*4);assert(Math.abs(p.yaw-yaw)<1e-6,'moved before four seconds');
  step(Math.round(hz*.4));
  assert(Math.abs(p.yaw-yaw)>.1&&Math.abs(p.yaw-yaw)<1.3,'wrong arc or instant snap');
  const stop=p.yaw;
  pressed.add('KeyW');step(hz);pressed.clear();step(hz*3);
  assert.equal(p.yaw,stop,'renewed input did not interrupt return');
  step(hz*3);
  assert(cos(p.yaw)<-.999999&&Math.abs(p.x)<.001&&p.pitch===pitch,'return changed course or pitch');
  p.third=false;game.lookAround(-Math.PI/2/.00366,0);
  pressed.add('KeyW');step(hz);pressed.clear();step(hz*6);
  assert(p.x< -4&&Math.abs(cos(p.yaw))<.0001,'changed first-person control');
}
console.log('PASS third-person side view, independent movement and interruptible four-second idle return');
// Heading follows the resolved displacement when moving along a wall.
reset();
game.B.block(0,1.75,16,.25);
pressed.add('KeyW');
for(let i=0;i<80;i++)frame(1/60);
assert(p.speed<.001&&frame(1/60).feet.every(f=>f.down),'walking through a wall');
pressed.add('KeyD');
for(let i=0;i<35;i++)frame(1/60);
assert(p.x<-.5&&abs(p.facing+Math.PI/2)<.02,'facing into the wall');
console.log('Third-person walking, running, starts, turns, stops and peer recovery passed');
}
checkGait().catch(e=>{console.error(e);process.exitCode=1});
