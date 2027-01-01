// node tests/touch_pan.cjs — exercise the shipped input handlers with a
// deterministic display clock. These are angle and event checks, not GPU FPS.
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8');
const player=read('player'),main=read('main'),sense=.00366*1.14;
const blocking=main.slice(main.indexOf('function sceneInputBlocked()'),main.indexOf('function wheelPixels('));
const handlers=main.slice(main.indexOf('const views=new Map()'),main.indexOf("screenCanvas.addEventListener('wheel'"));
const pan=player.slice(player.indexOf('function clampWalkPitch('),player.indexOf('function placeWalker('))+
 player.slice(player.indexOf('function lookAround('));
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
function input(){
 const events={};let now=0,targets=0;
 const ctx={
  screenCanvas:{setPointerCapture(){},addEventListener:(key,fn)=>events[key]=fn},
  performance:{now:()=>now},freeMouse:{locked:()=>false},pickStudent(){targets++},unlockAudio(){},
  firstFrame:{busy:false},metrics:{},panelKey:'',nowChatting:false,creator:null,mode:null,dragging:null,stick:{},activeScene:'walk',
  walker:{yaw:0,pitch:0},fovBase:64,profile:{touchSensitivity:1.14,verticalSense:1,sensitivity:.55},
  max:Math.max,min:Math.min,abs:Math.abs,hypot:Math.hypot,exp:Math.exp,
  dist2:(x,y,u,v)=>(x-u)**2+(y-v)**2,clamp:(x,a,b)=>Math.max(a,Math.min(b,x))
 };
 vm.runInNewContext(blocking+'\n'+pan+'\n'+handlers,ctx);
 function event(type,x,y=0,id=1,opts={}){
  events[type]({type,button:0,pointerType:'touch',pointerId:id,clientX:x,clientY:y,...opts})
 }
 function tick(dt){
  now+=1000*dt;
  if(ctx.dragging?.pan)ctx.stepWalkPan(ctx.dragging,dt)
 }
 return {ctx,event,tick,picks:()=>targets,yaw:()=>ctx.walker.yaw/sense,pitch:()=>ctx.walker.pitch/sense}
}
for(const hz of [24,30,45,60,90,120,144]){
 const s=input(),{ctx,event,tick}=s;
 event('pointerdown',120,225);event('pointermove',129,226);
 close(s.yaw(),9); // first motion is visible immediately
 for(let i=1;i<=16;i++)event('pointermove',129+i*3,226+i);
 close(s.yaw(),9);
 tick(1/hz);assert.ok(s.yaw()>=53&&s.yaw()<=57);
 if(hz<=30)close(s.yaw(),57);
 tick(1/hz);close(s.yaw(),57);close(s.pitch(),-17);
 // An opposite swipe plus a final segment reported only at pointerup.
 event('pointermove',80,215);tick(1/hz);event('pointerup',79,213);
 close(s.yaw(),-41);close(s.pitch(),12);
 for(let i=0;i<14;i++)tick(1/hz);
 close(s.yaw(),-41);close(s.pitch(),12);assert.equal(s.picks(),0);
 assert.equal(ctx.dragging,null);
}
{
 const s=input(),{event,ctx,tick}=s;
 ctx.profile.invert=true;ctx.profile.verticalSense=1.4;ctx.fovBase=48;
 event('pointerdown',190,8);event('pointerup',230,28);
 close(s.yaw(),30);close(s.pitch(),21);assert.equal(s.picks(),0);
 event('pointerdown',150);event('pointermove',151,0,1,{getCoalescedEvents:()=>[{clientX:215,clientY:0}]});
 event('pointerup',151);assert.equal(s.picks(),0);
 event('pointerdown',151);event('pointerup',151);assert.equal(s.picks(),1);
 for(const reason of ['lostpointercapture','pointercancel']){
  event('pointerdown',110);event('pointermove',132);event('pointermove',160);
  const last=s.yaw();event(reason,0);tick(.016);close(s.yaw(),last);
  event('pointerup',199);close(s.yaw(),last)
 }
}
{
 const s=input(),{event,tick}=s;
 event('pointerdown',300);event('pointermove',345);event('pointermove',355);tick(1/60);
 event('pointerdown',460,0,2);event('pointermove',421,0,2);
 event('pointerup',360);close(s.yaw(),60);
 event('pointermove',441,0,2);event('pointerup',445,0,2);
 close(s.yaw(),84);assert.equal(s.picks(),0)
}
{
 // Uneven groups with the same underlying speed. Compare RMS jitter against
 // the previous direct-delta path at the same display tick.
 function stream(hz,events,limit){
  const s=input();s.event('pointerdown',0);let x=0,last=0,raw=0,pan=0,peak=0;
  const mean=events.reduce((a,b)=>a+b)/events.length;
  for(let i=0;i<240;i++){
   const dx=events[i%events.length];x+=dx;
   if(dx)s.event('pointermove',x);
   s.tick(1/hz);
   const out=s.yaw();peak=Math.max(peak,Math.abs(out-x));
   raw+=(dx-mean)**2;pan+=(out-last-mean)**2;last=out
  }
  s.event('pointerup',x);close(s.yaw(),x);
  assert.ok(peak<=4.00001);assert.ok(pan<raw*.75);
  assert.ok(Math.sqrt(pan/240)*sense*180/Math.PI<limit);
  console.log('Synthetic',hz,'Hz, degrees/step RMS error:',
   ...[raw,pan].map(v=>(Math.sqrt(v/240)*sense*180/Math.PI).toFixed(3)),
   'max queued CSS px',peak.toFixed(2))
 }
 stream(60,[2,12,6,10,4,8],.37);stream(120,[6,0],.08);
 stream(90,[4,0,4],.11);stream(60,[9,11,20,10,10,20],.52)
}
// Real update intervals can alternate even at a constant frame cap.
// Equal finger speed must produce equal yaw per second, without a heartbeat
// from the longer refresh intervals or a delayed kick at release.
for(const times of [[1/90,2/90],[2/165,3/165,3/165,3/165],[1/120,1/60,1/90,1/45]]){
 const s=input();s.event('pointerdown',0);
 let x=0;
 for(let i=0;i<200;i++){
  const dt=times[i%times.length];x+=dt*400;
  s.event('pointermove',x);s.tick(dt);close(s.yaw(),x)
 }
 s.event('pointerup',x);close(s.yaw(),x)
}
{
 const s=input();
 // A slightly noisy tap stays put. A slow drag still includes its lead-in.
 s.event('pointerdown',350,190);s.event('pointermove',350.7,189.4);s.tick(1/60);
 s.event('pointerup',351,190.2);close(s.yaw(),0);close(s.pitch(),0);assert.equal(s.picks(),1);
 s.event('pointerdown',350);
 for(let i=1;i<=24;i++){s.event('pointermove',350+i*.4);s.tick(1/90)}
 s.event('pointerup',359.6);close(s.yaw(),9.6);assert.equal(s.picks(),1)
}
{
 const a=input(),b=input();
 for(const s of [a,b]){
  s.ctx.profile.touchSensitivity=3;s.ctx.profile.verticalSense=2.3;
  s.ctx.fovBase=88;s.event('pointerdown',0,0)
 }
 // A fast horizontal pan must not disturb a slower vertical sweep.
 for(let i=1;i<=60;i++){
  const x=Math.sin(i*.5)*72,y=Math.sin(i*.18)*23,dt=i%3?1/120:1/60;
  a.event('pointermove',x,y);b.event('pointermove',0,y);a.tick(dt);b.tick(dt);
  close(a.pitch(),b.pitch());
  const wanted=.00366*3*1.1;
  assert.ok(Math.abs(a.ctx.walker.yaw-x*wanted)<=Math.PI/180+1e-9);
  assert.ok(Math.abs(a.ctx.walker.pitch+y*wanted*2.3)<=Math.PI/180+1e-9)
 }
 a.event('pointerup',0,0);a.tick(1/120);close(a.yaw(),0);close(a.pitch(),0)
}
// Short turns can wait for a third sustained slow sampling window. Very low
// frame rates, other inputs and manual quality locks retain normal behaviour.
function adaptive(ms,pan,autoQuality=true){
 const code=main.slice(main.indexOf('const metrics='),main.indexOf('function dispatched('));
 const ctx={profile:{frames:60,quality:2,autoQuality},thinDevice:true,quality:2,renderScale:.94,
 renderer:{info:{render:{}}},mode:null,dragging:pan?{pan:true}:null,max:Math.max,min:Math.min};
 const api=vm.runInNewContext(code+'\n({recordPerformance,metrics})',ctx);
 let t=1;
 return ()=>{
  const start=api.metrics.start;
  do{
   if(ctx.dragging)ctx.dragging.movedAt=t;
   api.recordPerformance(t,ms);t+=ms
  }while(api.metrics.start===start);
  return api.metrics.scale
 }
}
for(const [ms,pan,auto,expected] of [[50,true,true,[1,1,1,.87]],[80,true,true,[1,1,.87]],[50,false,true,[1,1,.87]],[80,true,false,[1,1,1,1]]]){
 const sample=adaptive(ms,pan,auto);
 assert.deepEqual(expected.map(()=>sample()),expected);
}
{
 const events={},style={},stick={pointer:null,x:0,y:0},metrics={};
 let writes=0,measures=0,last='';
 Object.defineProperty(style,'transform',{set(v){writes++;last=v}});
 const target={addEventListener:(key,f)=>events[key]=f};
 const joy={...target,clientWidth:100,setPointerCapture(){},classList:{add(){},remove(){}},
  getBoundingClientRect(){measures++;return {left:0,top:0,width:100,height:100}}};
 const ctx={stick,metrics,firstFrame:{busy:false},joy,knob:{style},profile:{deadZone:.1},pad:null,document:target,
  hudTaps:new Map(),holds:new Map(),min:Math.min,max:Math.max,hypot:Math.hypot,unlockAudio(){}};
 const actions=main.slice(main.indexOf('function stickBounds('),main.indexOf("extra.addEventListener('pointerdown'"));
 const end=main.indexOf("for(let name of ['pointercancel','pointerup','lostpointercapture'])");
 vm.runInNewContext(blocking+actions+main.slice(end,main.indexOf("window.addEventListener('blur'",end)),ctx);
 const event=(type,x,id=4)=>events[type]({type,button:0,pointerId:id,clientX:x,clientY:50});
 metrics.turnPhone=true;event('pointerdown',84);assert.equal(stick.pointer,null);assert.equal(writes,0);
 metrics.turnPhone=false;event('pointerdown',84);assert.equal(writes,1);assert.equal(stick.x,1);
 for(let j=0;j<50;j++)event('pointermove',50-j);
 event('pointermove',84,5);
 assert.equal(stick.x,-1);assert.equal(writes,1);assert.equal(measures,1);
 metrics.stickDraw();assert.equal(last,'translate(-34px,0px)');assert.equal(writes,2);
 event('pointermove',84);ctx.pad=null;joy.clientWidth=150;
 metrics.stickDraw();assert.equal(measures,2);assert.equal(last,'translate('+(150*.34)+'px,0px)');
 event('pointermove',1);event('pointercancel',1);
 assert.equal(metrics.stickDraw,null);assert.equal(last,'');assert.equal(stick.pointer,null);assert.equal(stick.x,0);
}
console.log('PASS touch batching, joystick display, reversal, final coordinates, handoff, cancellation, adaptive quality');
