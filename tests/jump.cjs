// node tests/jump.cjs
// Use the campus builders, swept player controller and real ground surface.
// No renderer or timers. Test a walking start with both forward and reverse input.
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path');
const root=join(__dirname,'..');
const source=['core','grading','arrival','maincourt','academic','mobility','cycling','shuyang','southroad','player']
 .map(name=>readFileSync(join(root,'src',name+'.js'),'utf8')).join('\n');
const env={
 THREE:require(join(root,'assets/three.min.js')),WORLD:require(join(root,'assets/world.json')),
 matchMedia:()=>({matches:false}),navigator:{maxTouchPoints:0},document:{querySelector:()=>null},
 profile:{walked:0,cycled:0,pace:5.6,fov:62},elapsed:0,indoor:'',guards:[],panelKey:'',
 soundCue:()=>{},shadowPreset:0,mirrorTime:0,cats:null,fovBase:60,studentDyes:{height:[165]},
 guideBrief:()=>{},updateHUD:()=>{},toast:()=>{},count:()=>{}
};
const game=Function(...Object.keys(env),source+`
 fitStreetGrades();indexCampusRoads();
 buildMainCourt(B);buildNavalEngineering(B,world.buildings.find(b=>b.id===1381605728));
 buildAcademic(B);buildShuyang(B);
 const rooms={low:{x:5100,ceiling:()=>2.22}};
 let eye;
 function gaze(x,y,z,tx,ty,tz,fov){eye=[x,y,z,fov]}
 return {B,walker,pressed,placeWalker,passable,floorAt,hopUp,travelSteps,releaseMotion,walkingView,changeTravel,flightFloor,flyStep,airSpeed,
  bridge:(x,z,w,d,top)=>{B.step(x,z,w,d,top);walkable.items.at(-1).clearance=true},
  wall:(x,z,w,d,roof)=>{const p=rectAt(x,z,w,d);B.barrier(p);objects.add({...bounds(p),p,roof},p)},
  gate:arrivalFilm.landing,touch:(v,aspect)=>{touched=v;camera.aspect=aspect},
  sprint:v=>sprintLock=v,viewZ:()=>eye[2],viewY:()=>eye[1],eye:()=>eye,enter:()=>indoor='low'};
`)(...Object.values(env));
const {B,walker:p,pressed,placeWalker,passable,floorAt,hopUp,travelSteps,releaseMotion}=game;
const times=[.158,1/7,1/12,1/24,1/60,1/120];
const {abs,sin,cos,PI}=Math;
let runs=0;
function check(x,z,yaw,dt,reverse,jump,canCross,run=false){
 const nx=sin(yaw),nz=-cos(yaw),start=run?3.2:2;
 const label=JSON.stringify({x,z,yaw,dt,reverse,jump,run});
 placeWalker(x-nx*start,z-nz*start,yaw+(reverse?PI:0));
 game.sprint(run);
 assert(abs(p.x-x+nx*start)<1e-6&&abs(p.z-z+nz*start)<1e-6,'blocked start '+label);
 pressed.add(reverse?'KeyS':'KeyW');
 if(jump)hopUp();
 let high=0;
 for(let t=0;t<.88;t+=dt){
   const before=p.grounded;
   travelSteps(dt);
   high=Math.max(high,p.jump);
   assert(passable(p.x,p.z,.284,p.floor,p.jump),'foot clipped '+label);
   if(!before&&p.grounded)assert.equal(p.y,p.floor,'floating on touchdown '+label);
 }
 assert(p.grounded&&!p.jump&&!p.vy&&passable(p.x,p.z,.284,p.floor),'unsafe landing '+label);
 const progress=nx*(p.x-x)+nz*(p.z-z);
 assert(canCross?progress>.48:progress<0,'wrong side '+progress+' '+label);
 if(jump)assert(high>.78&&high<.83,'frame-dependent apex '+label);
 runs++;
}
const low=[
 [-6.881,135.544,0],                    // 主楼广场南端石球
 [-32.953,99.667,PI/2],                 // 主楼西侧黑白路锥
 [25.954,97.144,PI/2],                  // 广场东侧短栏
 [-281.084,-235.428,PI/2],              // 船舶工程学院花坛边
 [-69.94,-475.71,0],                    // 教学区路桩
 [8.323,152.386,0],                     // 书阳路花箱之间
 [157.205,160.745,0]                    // 书阳路人行道旁
];
for(const [x,z,a] of low){
 assert(!passable(x,z,.284)&&!passable(x,z,.284,Infinity,.4),'ground clearance '+[x,z]);
 for(const dt of times)for(const dir of [0,PI])for(const back of [false,true]){
  check(x,z,a+dir,dt,back,false,false);
  check(x,z,a+dir,dt,back,true,true);
 }
}
// A continuous high rail on the same road, and a low-looking object
// without any clearance annotation. A raised deck never becomes a step.
const deck=B.frame(518,-820,0,100);
deck.step(0,0,72,40,0);
deck.block(0,0,13,.18,0,.67);
deck.block(10,0,7,.12);
deck.step(20,0,7,3,.72);
deck.railing(30,0,7,.12,0);
deck.block(-10,0,6,.18,0,.78);
deck.pond([[-23,-2],[-17,-2],[-17,2],[-23,2]],.1);
deck.block(-30,0,7,.18,0,.67);
deck.block(-30,0,.12,.12);
for(const dt of times)for(const dir of [0,PI]){
 check(518,-820,dir+.32,dt,false,true,true,true);
 for(const x of [488,498,508,528,538,548])check(x,-820,dir,dt,false,true,false,true);
 check(70,152.33,dir,dt,false,true,false);
}
// A stopped or interrupted jump must never finish inside a rail. Remaining
// motion, turning around, or teleporting to a new scene must be safe.
for(const dir of [0,PI]){
 placeWalker(518,-820+cos(dir)*2,dir);
 pressed.add('KeyW');hopUp();
 for(let i=0;i<23;i++)travelSteps(1/60);
 assert(!passable(p.x,p.z,.284,p.floor)&&p.jump>.67);
 releaseMotion();hopUp();
 for(let i=0;i<30;i++)travelSteps(1/60);
 assert(p.grounded&&passable(p.x,p.z,.284,p.floor)&&cos(dir)*(p.z+820)>.36);
 pressed.add('KeyS');travelSteps(.1);
 assert(cos(dir)*(p.z+820)>.75,'stuck after a short landing');
}
// Steep diagonal approaches can travel metres parallel to the rail. Losing
// lift may displace the walker across it, never back along its length.
for(const stop of [0,.41]){
 placeWalker(518,-819.6,1.24);
 game.sprint(true);pressed.add('KeyW');hopUp();
 for(let i=0;i<120;i++){
  if(stop&&i/120>=stop)releaseMotion();
  const x=p.x;travelSteps(1/120);
  assert(p.x>=x-.01,'snapped backwards along the rail');
 }
 assert(p.grounded&&passable(p.x,p.z,.284,p.floor));
}
// Losing speed above a glancing rail or a pair of rails used to snap the
// walker more than half a metre in one frame. Include a solid upright
// close to one edge, where the shortest possible step would clip a corner.
const lanes=B.frame(480,-770,0,100);
lanes.step(0,0,140,32,0);
lanes.block(0,0,15,.202,.006,.703);
lanes.block(25,0,15,.202,.01,.694);
lanes.block(25,-.36,15,.141,-.03,.64);
lanes.block(50,0,15,.202,.01,.694);
lanes.block(50,-.36,.29,.141,-.03);
for(const [x,z,yaw,dt,stop,side] of [
 [0,.4,1.24,1/30,.41,false],
 [25.51458,.57194,-1.21913,1/120,.49,true],
 [50.194146,1.124186,-.137908,1/60,.52,false]
]){
 placeWalker(480+x,-770+z,yaw);
 game.sprint(true);pressed.add('KeyW');hopUp();
 let crossed=false;
 for(let t=0;t<1.2&&!p.grounded;t+=dt){
  if(t>stop){pressed.clear();if(side)pressed.add('KeyA')}
  const a=p.x,b=p.z;
  travelSteps(dt);
  assert(Math.hypot(p.x-a,p.z-b)<=dt*9.4+.001,'jump pulled the player back on landing');
  assert(passable(p.x,p.z,.284,p.floor,p.jump),'stepped through a post');
  if(p.jumpFrom)crossed=true;
 }
 assert(crossed&&p.grounded&&!p.jumpFrom&&passable(p.x,p.z,.284,p.floor),'rail landing');
}
// A level change or teleport midway over a post must discard its old landing.
placeWalker(518,-818,0);
pressed.add('KeyW');hopUp();
for(let i=0;i<23;i++)travelSteps(1/60);
assert(!passable(p.x,p.z,.284,p.floor));
placeWalker(528,-818,0);
hopUp();
for(let i=0;i<8;i++)travelSteps(1/7);
assert(p.grounded&&p.x===528&&p.z===-818);
placeWalker(518,-822,0);
p.third=true;
assert(game.walkingView()&&game.viewZ()>-819,'low rail collapsed the orbit');
p.pitch=1;
game.walkingView();
assert(game.viewZ()<-820,'camera clipped a rail when looking up');
placeWalker(518,-818,0);
p.bike=true;pressed.add('KeyW');hopUp();
for(let i=0;i<12;i++)travelSteps(1/7);
assert(p.grounded&&!p.jump&&p.z>-819.1,'bike bypassed the rail');
// Flight starts from the current deck. Arming it must neither change the view
// nor turn an existing bicycle brake press into an ascent.
const toggle=()=>game.changeTravel('fly');
function advance(duration,step,tick=travelSteps){
 for(let t=0;t<duration-1e-10;t+=step)tick(Math.min(step,duration-t));
}
// A long, level test strip leaves room for the fastest 1.75x pass.
B.step(500,-735,360,6,100);
for(const fast of [false,true]){
 const low=fast?62:27,high=fast?72:31;
 const at=h=>game.airSpeed({y:100+h,floor:100},fast);
 assert.equal(at(.62),low);assert.equal(at(2.5),low);
 assert.equal(at(6.5),(low+high)/2);
 assert.equal(at(10.5),high);assert.equal(at(50),high);
 assert(at(2.51)-low<.0001&&high-at(10.49)<.0001,'abrupt cruise transition');
 for(let i=0;i<80;i++)assert(at(2.5+i*.1)<at(2.6+i*.1));
}
// Measure displacement, including acceleration and the first frame after
// releasing Shift, instead of comparing the controller with its own target.
for(const dt of times)for(const fast of [false,true])for(const scale of [.25,.75,1,1.75])for(const high of [false,true]){
 const normal=high?31:27,speed=fast?(high?72:62):normal;
 env.profile.flightSpeed=scale;
 placeWalker(365,-735,PI/2);
 toggle();hopUp();advance(.8,dt);
 if(high){pressed.add('Space');advance(3/scale,dt);releaseMotion()}
 if(fast)pressed.add('ShiftLeft');
 pressed.add('KeyW');advance(1,dt);
 assert(abs(p.x-365-speed*scale*(1-(1-Math.exp(-13))/13))<1e-6,'flight run-up drift');
 assert(abs(p.y-(high?116:102.5))<1e-7,'cruise changed hover height');
 // Keep the same speed setting while measuring inertia on W release.
 pressed.delete('KeyW');advance(1,dt);
 assert(abs(p.x-365-speed*scale)<.003,'flight stopping distance');
 if(fast){
  pressed.add('KeyW');advance(.5,dt);
  pressed.delete('ShiftLeft');
  const start=p.x;travelSteps(dt);
  assert(abs((p.x-start)/dt-normal*scale)<.001,'boost remained on the first frame after Shift release');
 }
 toggle();assert(p.grounded&&p.y===100);
}
// Vertical controls share the speed preference and keep both altitude stops.
for(const dt of times)for(const scale of [.25,1,1.75])for(const fast of [false,true]){
 const pilot={launch:1,y:180,floor:100};
 const climb=dir=>t=>game.flyStep(pilot,0,0,t,dir,fast,scale);
 advance(1,dt,climb(1));
 assert(abs(pilot.y-180-(fast?13.5:4.5)*scale)<1e-7);
 advance(1,dt,climb(-1));
 assert(abs(pilot.y-180)<1e-7);
 pilot.y=343.99;advance(.1,dt,climb(1));assert.equal(pilot.y,344);
 pilot.y=100.63;advance(.1,dt,climb(-1));assert.equal(pilot.y,100.62);
}
// At maximum boost one long frame can travel over 17 m. Approach a 6 cm
// facade from both sides, head-on and at an angle, including after descent.
B.step(605,-821,88,60,100);
game.wall(605,-821,77,.06,108);
env.profile.flightSpeed=1.75;
for(const dt of times)for(const sign of [-1,1])for(const angle of [0,.37])for(const height of [.62,2.5]){
 placeWalker(595,-821+sign*6,sign>0?angle:PI-angle);
 game.changeTravel('fly',true);advance(.8,dt);
 if(height<2.5){pressed.add('KeyC');advance(.6,dt);releaseMotion()}
 pressed.add('ShiftRight');pressed.add('KeyW');advance(.3,dt);releaseMotion();
 const gap=(p.z+821)*sign;
 assert(gap>=.29-1e-6&&gap<.76,'low boost passed through a thin wall or stopped early');
 assert(abs(p.y-100-height)<1e-6,'boost climbed the facade');
 if(angle)assert(p.x>603,'blocked tangential flight along a wall');
 toggle();assert(p.grounded&&passable(p.x,p.z,.284,p.floor));
}
console.log('Flight passed 96 scaled speed runs and 48 thin-wall approaches at 6 frame rates.');
env.profile.flightSpeed=1;
game.wall(518,-828,12,1,108);
game.wall(502,-828,9,1,104);
// Move in 5 mm increments from a wall to full arm extension. The
// eye should stay still against the wall and then follow the player.
placeWalker(518,-825.6,PI,.338);p.third=true;
let lastEye;
for(let i=0;i<=480;i++){
 p.z=-825.6+.005*i;
 assert(game.walkingView());
 const eye=game.viewZ();
 assert(eye>-827.5+.14,'clipped the wall');
 if(i)assert(abs(eye-lastEye)<.008,'stepped orbit at '+p.z);
 lastEye=eye;
}
assert(abs(p.z-lastEye-3.55)<.001,'camera failed to return to full extension');
// Back into a wall while looking up. Keep the camera outside the wall
// and move continuously to eye height as the avatar leaves the frame.
placeWalker(518,-824.1,PI,1.36);p.third=true;pressed.add('KeyS');
assert(game.walkingView());
for(let i=0;i<64;i++){
 const [x,y,z]=game.eye();
 travelSteps(1/60);game.walkingView();
 const [u,v,w]=game.eye();
 assert(w>-827.5&&Math.hypot(u-x,v-y,w-z)<.33,'orbit jumped while backing up');
}
assert(!game.walkingView(),'avatar obstructed the eye at a wall');
// Lift beside a post, a low roof, the main hall canopy and the mobile
// entrance. Changing the input mode alone must not move the eye or zoom.
const gate=game.gate;
for(const [x,z,yaw,pitch,phone] of [
 [528,-821.6,0,0],[502,-825.305,PI,-.14],[-1.86,20.19,PI,-1.34],
 [gate.x,gate.z,gate.yaw,gate.pitch,true]
]){
 game.touch(!!phone,phone ? .43 : 1.78);
 placeWalker(x,z,yaw,pitch);p.third=true;
 game.walkingView();let previous=game.eye();
 toggle();game.walkingView();assert.deepEqual(game.eye(),previous,'arming moved the camera');
 hopUp();game.walkingView();assert.deepEqual(game.eye(),previous,'takeoff moved the camera before lift');
 for(let i=0;i<48;i++){
  travelSteps(1/60);game.walkingView();
  const eye=game.eye();
  assert(Math.hypot(...eye.slice(0,3).map((v,k)=>v-previous[k]))<.33,'camera jumped during lift '+JSON.stringify({x,z,i,previous,eye}));
  if(phone)assert(abs(eye[3]-previous[3])<1,'mobile gate zoom jumped during lift');
  if(x===502)assert(eye[2]>-827.5||eye[1]>104,'camera passed through a low roof');
  previous=eye;
 }
 assert(p.fly&&abs(p.y-p.floor-2.5)<1e-6,'third-person takeoff height');
}
game.touch(false,1.78);
// The horizontal reach of a steeply pitched orbit can be much shorter
// than the camera distance. A wall behind the eye should not pull it in.
placeWalker(518,-825.7,PI,-1.18);p.third=true;
toggle();hopUp();advance(.8,1/60);
assert(game.walkingView()&&game.viewY()>108&&game.viewZ()>-827.5,'false wall hit looking down');
placeWalker(534,-811,0,1.36);toggle();hopUp();advance(.8,1/60);
for(const altitude of [2.5,.62]){
 if(altitude===.62){pressed.add('KeyC');advance(1,1/60);releaseMotion()}
 assert(abs(p.y-p.floor-altitude)<1e-7);
 assert(game.walkingView()&&game.viewZ()-p.z>3&&game.viewY()>=p.floor+.279,'orbit collapsed looking up');
}
for(const dt of times){
 // A brief descent takes control immediately. Releasing C must not restart
 // the automatic climb, and landing must allow a fresh full takeoff.
 placeWalker(534,-811,0);p.third=true;toggle();hopUp();advance(17/60,dt);
 game.walkingView();const [x,y,z]=game.eye(),altitude=p.y;
 pressed.add('KeyC');travelSteps(1/60);game.walkingView();
 const [u,v,w]=game.eye();
 assert(Math.hypot(u-x,v-y,w-z)<.15,'early descent snapped the camera');
 releaseMotion();advance(.8,dt);
 assert(abs(p.y-altitude+.075)<1e-7,'automatic lift resumed after descent');
 toggle();assert(p.grounded&&p.y===100);
 toggle();hopUp();advance(.8,dt);
 assert(abs(p.y-102.5)<1e-7,'second takeoff lost lift');
 // The street preview reuses its object and only resets the height and
 // launch clock. Exercise the shared controller with that same lifecycle.
 const preview={x:534,z:-811,y:100,floor:100,launch:0};
 const flight=lift=>t=>game.flyStep(preview,0,0,t,lift,false);
 advance(.3,dt,flight(0));advance(.25,dt,flight(-1));
 assert(abs(preview.y-100.62)<1e-7&&preview.launch<1,'preview descent interrupted camera easing');
 preview.y=preview.floor;preview.launch=0;
 advance(.8,dt,flight(0));
 assert(abs(preview.y-102.5)<1e-7,'second preview takeoff lost lift');
 placeWalker(518,-818,0,.25);p.third=false;p.bike=true;
 pressed.add('Space');toggle();advance(1,dt);
 assert(p.flyReady&&!p.fly&&!p.bike&&p.grounded&&p.y===100&&p.pitch===.25);
 pressed.clear();pressed.add('KeyW');advance(1,dt);
 assert(p.z>-820&&!p.fly,'armed flight bypassed ground collisions');
 toggle();assert(!p.flyReady&&!p.fly);
 placeWalker(518,-823,0,.18);game.walkingView();
 const eye=game.viewY();
 toggle();hopUp();game.walkingView();
 assert(p.fly&&!p.grounded&&p.y===100&&game.viewY()===eye,'instant takeoff or camera drop');
 advance(.4,dt);game.walkingView();
 assert(abs(game.viewY()-eye-1.25)<1e-7,'uneven ascent');
 advance(1,dt);assert(abs(p.y-102.5)<1e-7,'tap hover');
 pressed.add('KeyW');advance(1.1,dt);
 assert(p.z>=-827.25&&p.z<-826.4&&abs(p.y-102.5)<1e-7,'low flight entered a wall');
 releaseMotion();p.yaw=PI;p.third=true;game.walkingView();
 assert(game.viewZ()>-827.5,'orbit crossed a wall');
 p.yaw=0;pressed.add('Space');advance(3,dt);releaseMotion();
 assert(abs(p.y-116)<1e-7,'held climb');
 pressed.add('KeyW');advance(.7,dt);releaseMotion();
 assert(p.z<-829,'high flight failed to clear a roof');
 toggle();assert(p.grounded&&!p.fly&&p.y===p.floor&&passable(p.x,p.z,.284,p.floor));
 placeWalker(518,-823,0);toggle();pressed.add('Space');hopUp();advance(1,dt);
 assert(abs(p.y-103.4)<1e-7,'held takeoff rate');
 pressed.clear();pressed.add('KeyC');advance(2,dt);
 assert(abs(p.y-100.62)<1e-7,'descent clipped the deck');
}
// An open-sided pavilion and a footbridge allow walking below them. A
// low flight may not slip in from the side and then rise through the roof.
assert(game.flightFloor(-1.86,15.19)>=B.mainHallTop,'main lobby flight clearance');
game.bridge(535,-828,6,2,106);
B.pavilionTop=107;B.pavilionCeiling=(x,z)=>x>541&&z<-827?103:Infinity;
for(const x of [535,545]){
 placeWalker(x,-823,0);toggle();hopUp();advance(.9,.1);
 pressed.add('KeyW');advance(.9,.1);releaseMotion();
 assert(p.z>=-827&&p.z<-826,'entered a covered area in flight');
 pressed.add('Space');advance(2,.1);releaseMotion();
 pressed.add('KeyW');advance(.27,.1);releaseMotion();
 assert(p.z<-828,'failed to pass above a roof');
}
placeWalker(545,-828,0);
toggle();hopUp();advance(.8,.016);
assert(p.flyReady&&!p.fly&&p.y===100,'took off through a roof');
// First-person Ctrl should move the eye continuously, even with the
// student's body hidden. A paused draw must not advance the easing.
for(const hz of [22,60,120]){
 placeWalker(518,-824.1,PI,0);p.third=false;
 game.walkingView(0);
 let last=game.viewY();
 const standing=last;
 for(const crouch of [true,false]){
  if(crouch)pressed.add('ControlLeft');
  else pressed.clear();
  for(let i=0;i<hz/2;i++){
   game.walkingView(1/hz);
   const eye=game.viewY(),change=eye-last;
   assert(change*(crouch?-1:1)>=-1e-8&&abs(change)<3.1/hz,'abrupt crouch view');
   game.walkingView(0);assert.equal(game.viewY(),eye);
   last=eye;
  }
  assert(abs((standing-last)-(crouch?.503:0))<.001,'crouch eye height');
 }
}
game.enter();
B.block(5100,0,5,.16,0,.45);
placeWalker(5100,2,0);p.third=false;
pressed.add('KeyW');hopUp();
for(let i=0;i<60;i++){
 travelSteps(1/60);game.walkingView();
 assert(game.viewY()<=2.22&&p.z>.36,'indoor head or obstacle clearance');
}
console.log(runs+' walking and jumping trials, including 7 campus sites, short landings, camera and bicycle clearance.');
