// All movement, including the camera, uses metres in the campus tangent plane.
const walker={x:0,y:0,z:0,yaw:0,pitch:0,inspection:null,facing:0,turnTo:null,bike:false,fly:false,flyReady:false,launch:1,third:false,phase:0,
 speed:0,vx:0,vz:0,vy:0,bank:0,floor:0,stepOffset:0,stepVelocity:0,jump:0,jumpFrom:null,crouchEye:0,gesture:'',gestureUntil:0,grounded:true};
const pressed=new Set(),stick={x:0,y:0,pointer:null};
const reduceMotion=()=>profile?.still??matchMedia('(prefers-reduced-motion:reduce)').matches;
// A Windows touch digitizer (including virtual displays) does not imply
// that the player is holding a phone. Follow the active pointer on hybrids.
let touched=matchMedia('(pointer:coarse)').matches||
 (navigator.maxTouchPoints>0&&!matchMedia('(any-pointer:fine)').matches&&innerWidth<1000);
let outdoorEntry=null,roomOrigin='',mode=null,dragging=null,sprintLock=false,displayOff=false,glassAim=null;
let gestureClock=0,lastGuardAt=-120;
const held=(...ks)=>+ks.some(k=>pressed.has(k));
// C is the remappable way to stay low while moving. Ctrl+W can close
// a browser tab before the game gets a chance to consume the keystroke.
const crouchHeld=()=>pressed.has('KeyC')||pressed.has('ControlLeft')||pressed.has('ControlRight');
// Only the on-screen control latches. Each physical Shift releases independently.
const sprinting=()=>sprintLock||pressed.has('ShiftLeft')||pressed.has('ShiftRight');
function releaseMotion(){
 stick.cancelPointers?.();
 pressed.clear();walker.turnTo=null;dragging=null;stick.x=stick.y=0;stick.pointer=null;
 if(walker.fly)sprintLock=false;
 const b=document.querySelector('#joystick b');if(b)b.style.transform='';
 walker.vx=walker.vz=walker.speed=0
}
// Input, save validation and placement must agree at both tilt limits.
function clampWalkPitch(pitch){return clamp(pitch,-1.36,1.39)}
function placeWalker(x,z,yaw=0,pitch=0,fromY=Infinity){
 const p=walker;
 if(!Number.isFinite(x+z+yaw+pitch))return;
 if(typeof snowTracks!=='undefined')snowTracks.reset();
 if(activeCycle)useCycle(null);
 let [xx,zz]=findFree(x,z,Number.isFinite(fromY)?.284:.36,60,fromY);
 let f=floorAt(xx,zz,fromY);
 if(!indoor&&!passable(xx,zz,.284,f)){
  // A newer building can cover the old position entirely.
  const s=stop('west');[xx,zz]=findFree(s.x,s.z);f=floorAt(xx,zz)
 }
 if(!indoor&&B.traffic?.blocked(xx,zz,.36,0,f)){
  for(const t of [1.7,-1.7,3.2,-3.2,5.1,-5.1]){
   const a=xx+t*cos(yaw),b=zz+t*sin(yaw);
   const h=floorAt(a,b,f);
   if(abs(h-f)<1.5&&passable(a,b,.38,h)&&!B.traffic.blocked(a,b,.5,0,h)){xx=a;zz=b;f=h;break}
  }
 }
 Object.assign(p,{x:xx,z:zz,y:f,floor:f,yaw,pitch:clampWalkPitch(pitch),inspection:null,facing:PI-yaw,turnTo:null,
  speed:0,vx:0,vz:0,vy:0,phase:0,stepOffset:0,stepVelocity:0,jump:0,jumpFrom:null,crouchEye:0,bank:0,grounded:true,fly:false,flyReady:false,launch:1,sprintNoteUntil:0,bike:false,gesture:'',gestureUntil:0});
 sprintLock=false;releaseMotion();shadowPreset=-1;mirrorTime=-100;fovBase=profile.fov;
 cats?.focus(-1);
}
function outsidePose(){
 const {x,z,yaw,pitch,third,floor}=walker;
 return indoor&&outdoorEntry?{...outdoorEntry}:{x,z,yaw,pitch,third,floor};
}
function streetArrival(s){
 return {x:s.x,z:s.z,yaw:atan2(s.tx-s.x,s.z-s.tz),pitch:s.pitch,third:walker.third}
}
function moveTo(id){
 const s=stop(id);if(!s)return;
 modulesUI.events?.cancel?.('travel');
 resetActivity();closePage();hideChat();clearRoute();
 const a=streetArrival(s);
 indoor='';roomOrigin='';outdoorEntry=null;walker.third=profile.third;
 placeWalker(a.x,a.z,a.yaw,a.pitch);
 onTravel(s.name);visitStop(id);saveProgress()
}
function onTravel(name){
 if(!panelKey&&!mode&&typeof screenCanvas!=='undefined')screenCanvas.focus?.({preventScroll:true});
 toursUI.dismiss();soundCue('pop');showLandmark(name,indoor?'室内 · '+(stop(roomOrigin)?.name||'凌水'):'凌水校区　/　'+seasons[season]);
 updateHUD(true);
 // Re-visiting a stop or leaving a room does not trigger a new check-in.
 if(!indoor&&profile.trail&&!route)nextTrailPoint(true)
}
function doorByStop(s){
 if(!s||!doorDest[s.id])return null;
 const list=interacts.filter(o=>o.id===doorDest[s.id]&&!(s.id==='five'&&o.level===1));
 return list.sort((a,b)=>dist2(a.x,a.z,s.tx,s.tz)-dist2(b.x,b.z,s.tx,s.tz))[0];
}
function doorPlace(it){
 let best=Infinity,k='';
 for(const s of STOPS)if(doorDest[s.id]===it.id){
  let d=min(dist2(it.x,it.z,s.x,s.z),dist2(it.x,it.z,s.tx,s.tz));
  if(d<best){best=d;k=s.id}
 }
 return k;
}
function useDoor(it){
 if(it.id==='exit')exitRoom();else if(it.id==='dorm')modulesUI.dorm?.enter();else if(it.id==='five'&&it.level===1)enterRoom('fivebase','five');
 else enterRoom(it.id,doorPlace(it));
}
function roomArrival(room){
 // An invited player may switch back to third person right at the doorway.
 const inset=room.thirdZ!=null&&(profile.third||CampusCast.isGuest(profile.character));
 return {x:room.x,z:inset?room.thirdZ:room.z,yaw:room.yaw||0};
}
function chooseTravelView(third){
 walker.inspection=null;
 walker.third=profile.third=third;
 walker.turnTo=null;
 // Someone changing outfits immediately inside the door is still on the
 // first-person spawn. Leave every point they walked to alone.
 const room=indoor&&rooms[indoor];
 if(third&&room?.thirdZ!=null&&walker.x===room.x&&walker.z===room.z){
  placeWalker(room.x,room.thirdZ,walker.yaw,walker.pitch)
 }
}
function enterRoom(key,origin='',fromMap=false){
 const room=rooms[key];if(!room)return;
 modulesUI.events?.cancel?.('travel');
 const landmark=stop(origin)||(key==='fivebase'||fifthDining(key)?stop('five'):STOPS.find(s=>doorDest[s.id]===key));
 const back=fromMap&&landmark?streetArrival(landmark):outsidePose();
 resetActivity();closePage();hideChat();clearRoute();
 outdoorEntry=back;roomOrigin=landmark?.id||'';indoor=key;
 const entry=roomArrival(room);
 walker.third=profile.third;placeWalker(entry.x,entry.z,entry.yaw,-.038);
 if(roomOrigin)visitStop(roomOrigin);
 collect('rooms',key);onTravel(interiorName());soundCue('door');
 if(key==='lab')rooms.lab.load(0);
 guideBrief('room');
}
function interiorName(){
 if(indoor==='class'&&roomOrigin)return stop(roomOrigin)?.name+' · 教室';
 return roomNames[indoor]||'';
}
function exitRoom(){
 if(!indoor)return;
 const a=outdoorEntry||streetArrival(stop('west'));
 resetActivity();closePage();hideChat();
 outdoorEntry=null;indoor='';roomOrigin='';
 placeWalker(a.x,a.z,a.yaw,a.pitch,a.floor);walker.third=profile.third;
 soundCue('door');onTravel(locateName(walker.x,walker.z))
}
function myRoomId(){
 return indoor==='class'&&roomOrigin&&roomOrigin!=='one'?'class_'+roomOrigin:indoor;
}
function roomTitle(id){
 if(id==='class')return '第一教学馆 · 教室';
 if(id.startsWith('class_'))return (stop(id.slice(6))?.name||'教学楼')+' · 教室';
 return roomNames[id]||'';
}
async function meetPeer(id){
 const old=net.status();
 const res=net.social().enabled?await modulesUI.dorm.meet(id):{ok:true,pos:net.peers().find(s=>s.id===id)};
 if(!res||activeScene!=='walk'||!old.online||net.status().id!==old.id||creator)return false;
 const q=res.pos;
 if(!res.ok||!q||q.id!==id||![q.x,q.z,q.y,q.yaw].every(Number.isFinite)){
  toast(res.message||'暂时无法会合，请先邀请对方组队。','people');return false
 }
 if(q.room==='dorm'&&indoor!=='dorm'){
  toast('请先接受室友的串寝邀请。','home');openPage('dorm');return false
 }
 modulesUI.events?.cancel?.('travel');
 resetActivity();closePage();hideChat();clearRoute();
 const key=q.room.startsWith('class_')?'class':q.room;
 if(key&&rooms[key]){
  if(myRoomId()!==q.room)enterRoom(key,q.room.startsWith('class_')?q.room.slice(6):'',true);
 }else if(!q.room){
  indoor='';outdoorEntry=null;roomOrigin='';walker.third=profile.third;
 }else return;
 const frameRoommate=indoor==='dorm'&&walker.third;
 let found=null,best=-1;
 for(let offset of [1.45,2.18,3.8,6]){
  for(let i=0;i<24;i++){
   let a=q.yaw-1.55+i*TAU/24,x=q.x+offset*sin(a),z=q.z+offset*cos(a);
   if(indoor==='dorm'&&!rooms.dorm.contains(x,z))continue;
   const h=floorAt(x,z,q.y);
   if(indoor&&(abs(x-rooms[indoor].x)>16||abs(z)>15)||!passable(x,z,.38,h))continue;
   if(abs(h-q.y)>1.5||B.traffic?.blocked(x,z,.56,0,h))continue;
   if(!frameRoommate){found={x,z};break}
   // A clear spot for feet beside a bunk may put the camera inside it.
   // Rank nearby options by the same arm sweep used by walkingView.
   const reach=orbitLimit({x,z,floor:h},(q.x-x)/offset,(q.z-z)/offset,2.34,-.511,h+1.01,h+walkEyeHeight(walker),false);
   if(reach>best){found={x,z};best=reach}
   if(reach>=2.2)break;
  }
  if(found&&(!frameRoommate||best>=1.6||offset>=2.18))break
 }
 if(!found&&q.y>terrain(q.x,q.z)+4&&!indoor){
  placeWalker(q.x+2,q.z, -PI/2,0);
  walker.fly=true;walker.grounded=false;walker.y=clamp(q.y,walker.floor+.62,344);
 }else{
  const {x,z}=found||(indoor==='dorm'?roomArrival(rooms.dorm):{x:q.x+2,z:q.z});
  placeWalker(x,z,atan2(q.x-x,z-q.z),-.173,q.y);
 }
 count('met');toast('已到 '+q.name+' 身旁，可以一起合影了','people',undefined,id);updateHUD(true);return true
}
function changeTravel(key,directFlight=false){
 const p=walker;
 if(mode)resetActivity();
 if(key==='angle'){
  chooseTravelView(!p.third);profile.viewChosen=true;saveProgress();
  toast(p.third?'第三人称':'第一人称','eye')
 }else if(indoor){toast('先回到室外，再骑车或起飞','door');return}
 else if(key==='bike'){
  if(p.fly){toast('请先落地','fly');return}
  if(!p.grounded)return;
  const source=p.bike?null:nearbyCycle(p,3.9);
  if(!p.bike&&!mountCycle(p)){toast('车头被挡住了，挪到空地再骑','bike');return}
  p.flyReady=false;p.bike=!p.bike;useCycle(source);p.gesture='';p.facing=PI-p.yaw;p.vx=p.vz=p.bank=p.speed=0;
  if(p.bike){count('rides');soundCue('bell');guideBrief('bike')}
  else toast('已下车','bike')
 }else if(key==='fly'){
  if(!p.fly){
   if(directFlight)return takeOff(true);
   // Touch still waits for the separate up button.
   if(p.bike){p.bike=false;useCycle(null);p.vx=p.vz=p.bank=p.speed=0}
   p.flyReady=!p.flyReady;
   if(p.flyReady){p.gesture='';guideBrief('fly')}
  }else{
   let [x,z]=findFree(p.x,p.z,.4,175,p.y);
   if(!passable(x,z,.31,floorAt(x,z,p.y))){toast('这里没有落脚点，请移到附近的路面');return}
   // Clear movement and the touch toggle on landing, keeping a physical hold.
   const shifts=['ShiftLeft','ShiftRight'].filter(k=>pressed.has(k));
   placeWalker(x,z,p.yaw,p.pitch,p.y);
   for(const k of shifts)pressed.add(k);
   soundCue('land');toast('已落地','down')
  }
 }
 updateHUD(true)
}
function doGesture(name,hold=false){
 if(!['heart','wave','cheer','photo','crouch','sit','idle'].includes(name))return;
 if(walker.bike||walker.fly){toast('请先下车或落地');return}
 if(name==='idle')name='';
 walker.gesture=name;walker.gestureUntil=hold?Infinity:elapsed+4;
 if(name&&name!=='crouch'&&!mode)walker.third=true;
 if(name)count('gestures');
 updateHUD(true)
}
function takeOff(direct=false){
 const p=walker;
 if(!p.grounded||p.fly||indoor||mode||panelKey)return;
 if(!canTakeOff(p)){toast('上方有遮挡，请走到开阔处起飞','fly');return}
 if(p.bike){p.bike=false;useCycle(null);p.vx=p.vz=p.bank=p.speed=0}
 // The ascent is integrated by flyStep. A ground speed toggle never
 // carries into the air, even when taking off in the middle of a run.
 sprintLock=false;p.flyReady=false;p.fly=true;p.grounded=false;p.gesture='';
 startLift(p,direct);
 count('flights');guideBrief('fly');updateHUD(true)
}
function hopUp(){
 const p=walker;
 if(!p.grounded||p.bike||p.fly||mode||panelKey)return;
 if(p.flyReady)return takeOff();
 p.jump=.001;p.vy=4.15;p.grounded=false;p.gesture='';soundCue('jump')
}
// Only for a heel caught on descent. Scan once for nearby footing, not
// just the nearest edge of a single rail: there may be a post behind it.
function hurdleLanding(p,h,top){
 let best=1.02,goal;
 for(let i=0;i<16;i++){
  const u=sin(i*PI/8),v=cos(i*PI/8);
  let y=h;
  for(let d=.036;d<best;d+=.074){
   const x=p.x+u*d,z=p.z+v*d,next=floorAt(x,z,y);
   // The extra 3 mm cover a rounded corner between two 74 mm samples.
   if(next>y+.288||next<y-1.65||!passable(x,z,.287,y,top)||B.traffic?.blocked(x,z,.27,0,next))break;
   if(passable(x,z,.284,y)){best=d;goal={x,z};break}
   y=next
  }
 }
 return goal
}
// The inspection camera is a lens offset only. Heading, the network
// pose, saved view and compass continue to use the normal walk controls.
const inspectionDelay=3,inspectionEase=.32;
function stepInspection(p,dt,moving){
 const v=p.inspection;
 v.approach=min(1,v.approach+dt/.2);
 if(v.held||v.time===null&&!moving)return;
 // Once the player sets off, count three seconds of actual play. Paused
 // scenes never call travelSteps. Picking up the camera restarts the wait.
 v.time=(v.time??0)+dt;
 if(v.time<=inspectionDelay)return;
 if(reduceMotion()||v.time>=inspectionDelay+inspectionEase){p.inspection=null;return}
 v.weight=1-smooth((v.time-inspectionDelay)/inspectionEase)
}
function travelSteps(dt){
 const p=walker;
 // Keep crouched strides short enough for the supporting leg to reach
 // the ground. Leave the sprint toggle alone when Ctrl is released.
 const low=p.grounded&&!p.bike&&!p.fly&&crouchHeld();
 const run=!low&&sprinting();
 let u=held('KeyW','ArrowUp')-held('KeyS','ArrowDown')-stick.y;
 let v=held('KeyD')-held('KeyA')+stick.x;
 let n=max(1,hypot(u,v));u/=n;v/=n;
 const turn=held('ArrowRight')-held('ArrowLeft');
 const bike=p.bike,air=p.fly,brake=bike&&held('Space'),yaw0=p.yaw;
 // A scenic stop borrows a first-person lens only while framing the shot.
 if((u||v)&&!p.third&&profile.third&&typeof scenicWalk!=='undefined'&&scenicWalk.viewpoint())p.third=true;
 p.yaw+=dt*turn*(bike?1.65*(profile.bikeTurn||1):2.07*(profile.keyTurn||1));
 p.pitch=clampWalkPitch(p.pitch+dt*1.21*(profile.keyTurn||1)*(profile.verticalSense||1)*(held('KeyI')-held('KeyK')));
 if(!air&&bike){
  // Use the moving turn rate on the first throttle sample too. Waiting
  // for last frame's measured speed costs a full frame on a slow display.
  p.yaw+=v*dt*(p.speed>.64||!brake&&abs(u)>.1?1.66:1.28)*(profile.bikeTurn||1);
  p.bank=mix(p.bank,clamp((v+turn)*-.133,-.16,.16),1-exp(-dt*6.3));v=0;
 }
 if((u||v||air)&&p.gesture)p.gesture='';
 // A parked bike needs no grade or tyre probes until it rolls or turns.
 const speed=air?airSpeed(p,run)*(profile.flightSpeed||1):
  bike?(u||p.vx||p.vz?ridingSpeed(p,run,u<0):0):
  low?1.48:walkingSpeed(indoor,run,profile.pace,pressed.has('KeyQ'));
 // Release the boost on this frame, retaining direction and normal inertia.
 if(!run){
  const current=hypot(p.vx,p.vz);
  if(current>speed){p.vx*=speed/current;p.vz*=speed/current}
 }
 // Match the former 60 Hz walking run-up with continuous integration.
 // Its effective time constant was 1 / (60 * (exp(22 / 60) - 1)).
 const rate=brake?23.2:air?13:bike?5.8:26.6;
 const accel=1-exp(-dt*rate),sn=sin(p.yaw),cs=cos(p.yaw);
 // Keyboard steering spans the frame, whereas a mouse turn has already
 // taken place. Aim the travel at the midpoint of that swept heading.
 const turning=!air&&p.yaw!==yaw0,mid=.5*(p.yaw+yaw0);
 const midSin=turning?sin(mid):sn,midCos=turning?cos(mid):cs;
 const targetX=brake?0:(u*midSin+v*midCos)*speed,targetZ=brake?0:(v*midSin-u*midCos)*speed;
 const x0=p.x,z0=p.z,y0=p.y;
 // Tyres roll along the steering direction. Carry forward momentum
 // through a turn without letting the old sideways component slide the
 // bicycle into the inside of a gate or around a sharp corner.
 const rolling=bike?turning?p.vx*sin(yaw0)-p.vz*cos(yaw0):p.vx*sn-p.vz*cs:0;
 const vx=bike?rolling*midSin:p.vx,vz=bike?-rolling*midCos:p.vz;
 p.vx=mix(vx,targetX,accel);p.vz=mix(vz,targetZ,accel);
 if(bike&&turning){
  const forward=p.vx*midSin-p.vz*midCos;
  p.vx=forward*sn;p.vz=-forward*cs;
 }
 if(hypot(p.vx,p.vz)<.028)p.vx=p.vz=0;
 // Integrate the exponential response for walking as well as riding.
 // Multiplying end velocity by dt overstates the first step after a hitch.
 const dx=targetX*dt+(vx-targetX)*accel/rate;
 const dz=targetZ*dt+(vz-targetZ)*accel/rate;
 if(air){
  const lift=held('Space','PageUp')-held('KeyC','KeyQ','PageDown');
  flyStep(p,dx,dz,dt,lift,run,profile.flightSpeed||1);
  const facing=hypot(p.vx,p.vz)>1?atan2(p.vx,p.vz):PI-p.yaw;
  p.facing=mix(p.facing,nearAng(p.facing,facing),1-exp(-dt*10));
 }else{
  let floorY=p.floor,contact=bike&&(dx||dz)?cycleContact(p.x,p.z,p.floor,sn,-cs):0;
  const steps=max(1,Math.ceil(hypot(dx,dz)/.124)),sx=dx/steps,sz=dz/steps;
  const jumping=!p.grounded,stepTime=dt/steps,gravity=10.45;
  const probe=jumping&&!indoor&&!bike?canCross:null;
  let over=0;
  // At first contact, project to when the feet descend to the same height.
  // Short or grazing jumps should slide against the near face as usual.
  function canCross(it,x,z,r){
   over=max(over,it.hurdle);
   if(p.jumpFrom)return true;
   const t=(p.vy+sqrt(p.vy*p.vy+2*gravity*(p.jump-it.hurdle)))/gravity;
   return !contains2(it,x+p.vx*t,z+p.vz*t,r)
  }
  function tryMove(dx,dz){
   const x=p.x+dx,z=p.z+dz;
   if(indoor&&(abs(x-rooms[indoor].x)>16||abs(z)>15))return false;
   over=0;
   if(!passable(x,z,bike?.33:.284,floorY,probe?p.jump:0,probe))return false;
   const nh=floorAt(x,z,floorY);
   if(nh>floorY+.288||nh<floorY-1.65)return false;
   if(!indoor&&B.traffic?.blocked(x,z,.27,0,nh)&&!B.traffic.blocked(p.x,p.z,.23,0,floorY))return false;
   if(bike){
    const next=cycleContact(x,z,nh,sn,-cs);
    // Refuse new contacts. An already crowded tyre can roll away.
    const leading=dx*sn-dz*cs>=0?1:2;
    if((next&~contact)||(next&leading))return false;
    contact=next;
   }
   if(jumping){
    if(!over)p.jumpFrom=null;
    else if(!p.jumpFrom)p.jumpFrom={x:p.x,z:p.z,floor:floorY,top:over};
    else p.jumpFrom.top=over;
   }
   p.x=x;p.z=z;floorY=nh;return true
  }
  function advance(mx,mz){
   if(tryMove(mx,mz))return true;
   // Slide along an open axis, without testing the same blocked move
   // twice when the input was already parallel to it.
   const movedX=mx&&mz&&tryMove(mx,0),movedZ=mx&&mz&&tryMove(0,mz);
   if(bike){if(!movedX)p.vx=0;if(!movedZ)p.vz=0}
   return movedX||movedZ
  }
  for(let j=0;j<steps&&(dx||dz||jumping);j++){
   // Sample the ballistic arc at the same time as each horizontal step.
   // A long frame must neither skip a fence nor shorten the jump.
   if(jumping){
    p.jump+=stepTime*(p.vy-.5*gravity*stepTime);
    p.vy-=stepTime*gravity;
   }
   // The next identical ground sample cannot clear a blocked path.
   // Keep sampling a jump: the feet might still rise above the obstacle.
   if((dx||dz)&&!advance(sx,sz)&&!jumping)break;
   // Support the feet only while stepping off the top. Limit that step
   // to walking pace, even on a frame with no directional input.
   if(p.jumpFrom&&p.vy<0&&!passable(p.x,p.z,.284,floorY,p.jump)){
    const from=p.jumpFrom,spot=from.spot||hurdleLanding(p,floorY,from.top);
    if(spot){
     from.spot=spot;
     const u=spot.x-p.x,v=spot.z-p.z,k=min(1,5.2*stepTime/hypot(u,v));
     const lift=p.jump;
     p.jump=from.top;
     if(tryMove(u*k,v*k)){
      if(!p.jumpFrom)p.jump=lift;
      continue
     }
     p.jump=lift;
    }
    // A wall or a second obstacle may block the nearest exit. Replay
    // the movement on the entry side, preserving motion along the rail.
    const mx=p.x-from.x,mz=p.z-from.z,n=Math.ceil(hypot(mx,mz)/.124);
    p.x=from.x;p.z=from.z;floorY=from.floor;p.jumpFrom=null;
    for(let i=0;i<n;i++)advance(mx/n,mz/n);
   }
  }
  if(jumping&&p.jump<=0){p.jump=0;p.grounded=true;p.vy=0;soundCue('land')}
  // Smooth only the change in footing, even in mid-air. The exact critically
  // damped response keeps the view continuous across takeoff and landing
  // without filtering the jump itself or changing collision heights.
  if(bike)p.stepOffset=p.stepVelocity=0;
  else{
   const rate=30,decay=exp(-rate*dt),offset=p.stepOffset+(p.floor-floorY);
   const v=p.stepVelocity+rate*offset;
   p.stepOffset=(offset+v*dt)*decay;
   p.stepVelocity=(p.stepVelocity-rate*v*dt)*decay;
  }
  p.floor=floorY;
  if(jumping){
   // Let the airborne avatar follow the view, returning the feet to the
   // real tread at contact. Never lower the shoes through a hurdle.
   const lift=p.jump+clamp(p.stepOffset,-.28,.28)*smooth(p.jump/.42);
   p.y=p.floor+max(p.jumpFrom?.top||0,lift);
  }else if(p.y!==p.floor&&dt>0){
   // Finish the descent exactly. A residual near zero otherwise keeps
   // invalidating the shoe and tyre contact caches on every frame.
   p.y=mix(p.y,p.floor,1-exp(-dt*32));
   if(abs(p.y-p.floor)<1e-6)p.y=p.floor;
  }
 }
 const delta=hypot(p.x-x0,p.z-z0),previous=p.facing;
 // A straight step towards the camera is also a way to turn for a portrait.
 // Finish a short tap even after braking. Store the world angle at release
 // so orbiting the camera around a stationary player still works.
 const orbit=p.third&&!bike&&!air;
 if(!orbit||u||v)p.turnTo=orbit&&u<0&&!v?-p.yaw:null;
 let looking=p.turnTo;
 p.speed=min(speed*1.16,delta/max(dt,.002));
 if(p.speed>.17){
  // Match the visible footfall to the cadence in the soundscape. A high
  // traversal speed should not shake the first-person view 8 times a second.
  p.phase+=bike?delta*.651:dt*PI*min(3.197,.969+.811*sqrt(p.speed));
  if(!air){
   if(bike)profile.cycled+=delta;
   else profile.walked+=delta;
   if(!indoor&&typeof dayUI!=='undefined')dayUI.walk(delta,bike);
   // Follow the displacement after collision resolution. Limit half turns
   // without steering first-person movement or changing bicycle handling.
   const reversing=orbit&&targetX*p.vx+targetZ*p.vz<0&&delta>hypot(dx,dz)-.001;
   looking??=reversing?atan2(targetX,targetZ):orbit?atan2(p.x-x0,p.z-z0):PI-p.yaw;
  }
 }else if(!p.third||bike)p.facing=PI-p.yaw;
 if(looking!=null){
  const angle=nearAng(p.facing,looking)-p.facing;
  const change=angle*(1-exp(-dt*(p.turnTo==null?15:19)));
  p.facing+=orbit?clamp(change,-dt*15,dt*15):change;
  if(abs(angle)<.001)p.turnTo=null;
 }
 // Keep free look at a wall. The physical bicycle may only swing if both
 // tyres clear it, even when the rider turns the camera while stopped.
 if(bike&&previous!==p.facing&&cycleContact(p.x,p.z,p.floor,sin(p.facing),cos(p.facing))){
  p.facing=cycleContact(p.x,p.z,p.floor,sn,-cs)?previous:PI-p.yaw;
 }
 if(p.inspection)stepInspection(p,dt,p.speed>.17||air&&abs(p.y-y0)>dt*.17);
 if(elapsed>p.gestureUntil)p.gesture='';
 if(!air&&bike&&p.speed>2&&elapsed-lastGuardAt>23){
  for(const g of guards)if(dist2(p.x,p.z,g.x,g.z)<50){
   g.hello('bell');lastGuardAt=elapsed;
   toast(g.name+'　哎，同学，慢点儿！','chat');
   if(g.gate==='west')guardVoice('bell');break;
  }
 }
}
function walkerAction(){
 if(mode?.kind==='sit')return 'sit';
 if(mode?.kind==='kitty')return 'crouch';
 if(['wed','camera'].includes(mode?.kind))return mode.self?mode.pose||'wave':'photo';
 if(walker.bike)return 'bike';
 if(!walker.grounded)return 'jump';
 if(walker.gesture)return walker.gesture;
 if(crouchHeld())return 'crouch';
 const fast=mode?.kind==='run'||sprinting();
 return fast&&walker.speed>3.28?'run':walker.speed>.17?'walk':'idle'
}
// Widen the vertical lens gradually as the available horizontal view narrows.
// Keep the player's own lens setting and the scenic camera bookmarks intact.
function touchLens(fov){
 if(!touched)return fov;
 const aspect=camera.aspect;
 const normal=min(92,fov+15*smooth((1-aspect)/.54));
 if(indoor||aspect>=1.32||walker.fly&&walker.launch>=1)return normal;
 // Match the film handoff until the player turns away or walks toward the gate.
 const gate=arrivalFilm.landing;
 const distance=hypot(walker.x-gate.x,walker.z-gate.z);
 if(distance>=9)return normal;
 const facing=cos(walker.yaw-gate.yaw);
 const weight=smooth((9-distance)/8)*smooth((facing-.56)/.42);
 return mix(normal,max(normal,arrivalFilm.gateFov(aspect)),weight*(walker.fly?1-smooth(walker.launch):1))
}
// Sweep the camera's horizontal projection, including its endpoint. At a
// steep pitch the eye can be metres above a wall but still on its near side.
function orbitLimit(p,fx,fz,d,tilt,target,head,air){
 const scale=cos(tilt),drop=sin(tilt);
 // Test the padding beyond the requested eye too. Otherwise the first
 // contact at full extension abruptly takes 20 cm off the camera arm.
 const padding=.2,end=d+padding;
 let limit=d,free=0,hit=Infinity;
 while(free<end){
  const s=hit===Infinity?min(free+.17,end):(free+hit)*.5;
  const arm=s*scale,x=p.x-fx*arm,z=p.z-fz*arm,y=target-s*drop-.145;
  let clear;
  if(air){
   const roof=flightFloor(x,z,.145);
   clear=roof<=y;
   // Ease back out as the sightline clears the top edge of a wall.
   if(clear&&roof>p.floor+.28&&y-roof<1.5)limit=min(limit,mix(max(0,s-padding),d,smooth((y-roof)/1.5)));
  }else{
   const floor=floorAt(x,z,p.floor);
   clear=floor<=head+.46&&passable(x,z,.145,p.floor,y-floor)
  }
  if(clear)free=s;
  else hit=s;
  // Refine only the first obstructed interval. A coarse sample alone
  // makes the eye jump one full step at a time when backing up to a wall.
  if(hit-free<.004)return min(limit,max(0,free-padding))
 }
 return limit
}
// The camera and the viewfinder share a standing eye, including student
// height. Sitting on the bicycle fixes the eye relative to the saddle.
function walkEyeHeight(p,crouch=false){
 return p.bike?1.66:(crouch?1.16:1.663)*studentDyes.height[(profile.look>>>10)&7]/165
}
function walkingView(dt=1/60){
 const p=walker,v=!mode&&p.inspection;
 const weight=v?v.weight:0,extension=p.third?1:weight;
 const yaw=v?p.yaw+v.yaw*weight:p.yaw,fx=sin(yaw),fz=-cos(yaw);
 const fov=typeof scenicWalk!=='undefined'&&scenicWalk.active?fovBase:touchLens(fovBase);
 const rise=p.fly?smooth(p.launch):0;
 // First-person players can inspect themselves without toggling or
 // saving third person. Always use the ordinary wall and ceiling tests.
 const armLength=indoor?2.34:p.bike?4.7:3.55;
 let distance=profile.orbitDistance||1;
 if(v){
  // Fit a full standing figure, or leave room for both wheels. Keep a
  // closer custom lens, and do not change the player's saved distance.
  const reach=(p.bike?1.98:1.38)/Math.tan(clamp(fov,52,76)*PI/360);
  distance=mix(distance,min(distance,reach/mix(armLength,4.93,rise)),smooth(v.approach)*weight)
 }
 distance*=extension;
 let d=armLength*distance;
 const crouch=!p.fly&&!p.bike&&walkerAction()==='crouch';
 // Track the same rise and fall as the third-person pelvis. This also
 // works when the avatar is culled in first person or behind a wall.
 p.crouchEye=reduceMotion()||p.fly||p.bike?+crouch:sat(p.crouchEye+dt*(crouch?3.32:-3.66));
 const squat=smooth(p.crouchEye);
 const head=mix(walkEyeHeight(p),walkEyeHeight(p,true),squat);
 const ground=p.bike?p.y:p.floor+p.stepOffset+p.jump;
 const base=p.fly?p.y:ground;
 const h=base+head,angle=v?clampWalkPitch(p.pitch+v.pitch*weight):p.pitch;
 let tilt=clamp(angle-.338,-1.31,.189);
 const chest=p.bike?1.05:1.01-.21*squat;
 let target=base+chest,ceiling=Infinity,first=0;
 if(d&&rise<1){
  d=orbitLimit(p,fx,fz,d,tilt,ground+chest,ground+head,false);
  first=1-smooth((d-.32)/.96);
  d*=1-first;
 }
 if(extension&&rise){
  // Solve both ends of the move before extending the camera past a fence.
  // At a covered entrance, pull the eye out from under the roof first.
  const reach=4.93*distance,arm=d*cos(tilt);
  const skyTilt=min(clamp(angle-.14,-1.51,1.31),Math.asin(clamp((target-p.floor-.28)/reach,-1,1)));
  let air=orbitLimit(p,fx,fz,reach,skyTilt,target,h,true);
  const visible=smooth((air-.32)/.96);
  air*=visible;
  let blend=rise;
  if(rise<1&&arm){
   const cap=outdoorCeiling(p.x-fx*arm,p.z-fz*arm);
   if(Number.isFinite(cap)){
    blend=smooth(p.launch/.4);
    ceiling=mix(cap,max(cap,h,target-air*sin(skyTilt)),smooth((p.launch-.4)/.6));
   }
  }
  first=mix(first,1-visible,blend);
  d=mix(d,air,blend);
  tilt=mix(tilt,skyTilt,blend);
 }
 // Backing into a wall brings the eye up to first-person height before
 // the arm runs out of room. Hide the avatar while the eye is inside it.
 tilt=mix(tilt,angle,first);
 target=mix(target,h,first);
 const bob=!reduceMotion()&&!p.fly&&!d&&p.grounded?sin(p.phase*2)*min(p.bike?.011:.026,p.speed*.005):0;
 let ay=min(h+bob,ceiling);
 if(!d&&!p.fly&&p.jump>0)ay=min(ay,indoor?rooms[indoor].ceiling?.(p.x,p.z)??Infinity:outdoorCeiling(p.x,p.z));
 if(!d)gaze(p.x,ay,p.z,p.x+fx,ay+Math.tan(angle),p.z+fz,fov);
 else{
  // Orbit an upper-body point so neither the rider nor the rear wheel slips
  // under the HUD when a high landmark had been in view before mounting.
  const arm=d*cos(tilt);
  let py=target-d*sin(tilt),px=p.x-fx*arm,pz=p.z-fz*arm;
  py=max(py,(rise===1?terrain(px,pz):floorAt(px,pz,p.floor))+.28);
  // Keep the orbit arm below the lights, including when only one
  // end of it is still underneath a portal.
  if(rise<1&&typeof boyuanTube!=='undefined'&&
    (boyuanTube.inside(px,pz,p.floor)||boyuanTube.inside(p.x,p.z,p.floor)))py=min(py,p.floor+4.54);
  if(rise<1)py=min(py,ceiling,outdoorCeiling(px,pz),outdoorCeiling(p.x,p.z),outdoorCeiling((px+p.x)/2,(pz+p.z)/2));
  if(indoor)py=min(py,rooms[indoor].ceiling?.(px,pz)??p.y+2.78);
  // Aim above the back of the rider to expose the road ahead. Keep the
  // collision-tested camera position, and ease off in a confined room.
  if(touched)target+=arm*(.045+.13*smooth((1.4-camera.aspect)/.92))*smooth((d-1.9)/1.45);
  const minFov=mix(mix(fov,64,smooth(d/.73)),49,smooth((d-2.34)/1.21));
  gaze(px,py,pz,p.x,target,p.z,clamp(fov,minFov,touched?92:87));
 }
 return d>=.73
}
function localAvatar(){
 let p=walker,action=walkerAction(),q={id:'self',name:profile.name,title:wearTitle(),x:p.x,y:p.y,z:p.z,
  character:profile.character,color:profile.color,extra:0,yaw:p.facing,room:myRoomId(),action};
 if(mode?.kind==='sit')Object.assign(q,mode.spot);
 if(mode?.self)q.yaw=atan2(camera.position.x-p.x,camera.position.z-p.z);
 if(p.fly){q.action='idle';q.flying=true}
 if(mode?.kind==='bus'&&mode.sample){
  const b=mode.sample;Object.assign(q,{x:b.x,y:b.y,z:b.z,yaw:b.yaw,action:'sit'})
 }
 for(const k of ['look','role','major','college','motto','year'])q[k]=profile[k];
 q.pets=profile.pets.length;q.kp=profile.kp;q.area=campusArea(q.x,q.z,q.room);
 q.activity=publicActivity(q);
 for(const plugin of pluginList)plugin.pose?.(q);
 return q;
}
const walkingPeers=[];
function renderWalk(dt,force=false){
 if(!finished||activeScene!=='walk')return;
 const p=walker;
 if(!mode&&typeof scenicWalk!=='undefined')scenicWalk.step(dt);
 const visible=activityView()??walkingView(dt);
 let local=localAvatar();
 net.update(local,dt);
 const room=myRoomId(),eye=camera.position;
 let crowd=walkingPeers;
 crowd.length=0;
 for(const q of net.peers())if(q.room===room&&Number.isFinite(q.y)&&dist2(q.x,q.z,eye.x,eye.z)<205*205)crowd.push(q);
 if(modulesUI.focus)crowd=modulesUI.focus.peers(crowd);
 const mirrorSelf=!visible&&!mode&&indoor==='dorm'&&rooms.dorm?.canReflect?.();
 if(visible||mirrorSelf)crowd.unshift(local);
 if(modulesUI.album)crowd=modulesUI.album.crowd(crowd,local);
 const tracking=season===3&&quality>0&&!visualOptions.conserve&&!indoor&&!p.fly&&(!mode||mode.kind==='run');
 snowTracks.begin(p,elapsed,tracking,visible,studentModelScale((profile.look>>>10)&7));
 const mirrorWater=avatars.update(crowd,elapsed,dt,camera);
 walkingPeers.length=0;
 const mirrorOnly=mirrorSelf&&avatars.actor('self');
 if(mirrorOnly)mirrorOnly.visible=false;
 snowTracks.finish(p);
 const handle=avatars.handlebar;
 if(handle){
  handle.visible=p.bike&&!visible&&!mode&&!p.fly;
  if(handle.visible){
   handle.position.copy(camera.position);handle.quaternion.copy(camera.quaternion);
   handle.rotateZ(reduceMotion()?0:p.bank);
   handle.rotateX(-clamp(p.pitch,-.39,.44)*.51);
  }
 }
 actualRender(dt,force,{person:local,mirrorOnly,mirrorWater,focus:mode?.focus,speaker:mode?.kind==='guard'?mode.g:null});
 refreshTags();tickSounds()
}
function lookAround(dx,dy){
 const touch=!!dragging?.touch;
 const sense=turnSensitivity(touch);
 dy*=profile.verticalSense||1;
 if(touch&&profile.invert)dy=-dy;
 if(activeScene==='ride'){
  // Let a laptop in a short window still pan from the dashboard to
  // the skyline in one drag. Touch and normal-height views keep their scale.
  if(!touch)dy*=clamp(512/max(1,innerHeight),1,1.55);
  introState.lookX=clamp(introState.lookX-dx*sense,-1.28,1.28);
  introState.lookY=clamp(introState.lookY+dy*sense,-.46,.46);return;
 }
 if(mode&&rotateActivity(dx*sense,dy*sense,touch))return;
 const zoom=turnZoom();
 walker.yaw-=dx*sense*zoom;
 walker.pitch=clampWalkPitch(walker.pitch+dy*sense*zoom*(profile.invert&&!touch?-1:1))
}
function turnSensitivity(touch){return .00366*(touch?profile.touchSensitivity:profile.sensitivity)}
function turnZoom(){return clamp(fovBase/64,.44,1.1)}
// Android can deliver several samples together, then none on the following
// display tick. Move on the first sample. Combine later samples per drawn
// frame, without a separate rAF callback or another scene submission.
function panWalk(view,dx,dy){
 if(!dx&&!dy)return;
 if(!view.started){
  // A thumb settling on a name tag can move a fraction of a CSS pixel.
  // Keep that displacement for a deliberate drag without nudging a tap.
  dx+=view.dx||0;dy+=view.dy||0;
  if(dx*dx+dy*dy<2.25){view.dx=dx;view.dy=dy;return}
  view.started=true;view.dx=view.dy=view.tailX=view.tailY=0;
  view.firstX=dx;view.firstY=dy;
  lookAround(-dx,-dy)
 }else{
  view.dx+=dx;view.dy+=dy
 }
 view.movedAt=performance.now()
}
function panTail(delta,tail,previous,blend,limit){
 const total=tail+delta;
 // Stop at the finger. Never predict past the latest sample, carry a
 // stationary axis, or keep the old velocity across a decisive reversal.
 if(!blend||delta*total<=0||previous*delta<0&&abs(delta)>=2)return 0;
 const hold=tail+(delta-previous)*blend;
 return total>0?clamp(hold,0,min(total*.5,limit)):clamp(hold,max(total*.5,-limit),0)
}
function stepWalkPan(view,dt=0){
 if(!view.started)return;
 // A 60 fps cap on a 90 Hz display alternates short and long frames.
 // Compare velocities over the actual draw interval. Blend up to 1/120 s
 // of incoming motion and return any remainder on the first quiet frame.
 const blend=dt>0&&dt<.032?min(1,1/(120*dt)):0;
 const x=view.dx+view.tailX,y=view.dy+view.tailY;
 const first=view.firstX!=null;
 if(first){
  view.vx=blend?view.firstX/dt:0;view.vy=blend?view.firstY/dt:0;
  view.firstX=view.firstY=null
 }
 if(!x&&!y&&!view.dx&&!view.dy){
  if(!first)view.vx=view.vy=0;
  return
 }
 // A single scalar delay would let a fast horizontal swipe kick the
 // vertical axis. Bound each independently to four pixels and one degree.
 const unit=Math.PI/180/(turnSensitivity(true)*turnZoom());
 view.tailX=panTail(view.dx,view.tailX,view.vx*dt,blend,min(4,unit));
 view.tailY=panTail(view.dy,view.tailY,view.vy*dt,blend,min(4,unit/(profile.verticalSense||1)));
 view.dx=view.dy=0;
 const sx=x-view.tailX,sy=y-view.tailY;
 view.vx=blend?view.vx*.25+sx/dt*.75:0;
 view.vy=blend?view.vy*.25+sy/dt*.75:0;
 if(sx||sy)lookAround(-sx,-sy)
}
