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
 profile:{walked:0,cycled:0,pace:5.2,fov:62},elapsed:0,indoor:'',guards:[],panelKey:'',
 soundCue:()=>{},shadowPreset:0,mirrorTime:0,cats:null,fovBase:60,studentDyes:{height:[165]}
};
const game=Function(...Object.keys(env),source+`
 fitStreetGrades();indexCampusRoads();
 buildMainCourt(B);buildNavalEngineering(B,world.buildings.find(b=>b.id===1381605728));
 buildAcademic(B);buildShuyang(B);
 const rooms={low:{x:5100,ceiling:()=>2.22}};
 let cameraZ,cameraY;
 function gaze(x,y,z){cameraZ=z;cameraY=y}
 return {B,walker,pressed,placeWalker,passable,floorAt,hopUp,travelSteps,releaseMotion,walkingView,
  sprint:v=>sprintLock=v,viewZ:()=>cameraZ,viewY:()=>cameraY,enter:()=>indoor='low'};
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
  assert(Math.hypot(p.x-a,p.z-b)<=dt*8.4+.001,'jump pulled the player back on landing');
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
game.enter();
B.block(5100,0,5,.16,0,.45);
placeWalker(5100,2,0);p.third=false;
pressed.add('KeyW');hopUp();
for(let i=0;i<60;i++){
 travelSteps(1/60);game.walkingView();
 assert(game.viewY()<=2.22&&p.z>.36,'indoor head or obstacle clearance');
}
console.log(runs+' walking and jumping trials, including 7 campus sites, short landings, camera and bicycle clearance.');
