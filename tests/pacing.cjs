// Deterministic scheduler tests. Synthetic times check decisions, not device FPS.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const file=fs.readFileSync(path.join(__dirname,'../src/main.js'),'utf8');
const methods=file.slice(file.indexOf('const metrics='),file.indexOf('function dispatched('))
  +'\n'+file.slice(file.indexOf('let lastSaveTime='),file.indexOf('function sceneLoop('));
{
 const source=fs.readFileSync(path.join(__dirname,'../src/shading.js'),'utf8');
 const choose=source.slice(source.indexOf('function initialDetail('),source.indexOf('const defaultQuality='));
 function tier(tinyDevice,thinDevice,textureTier,maxTex,cores,ram){
  const select=vm.runInNewContext(choose+'\ninitialDetail',{tinyDevice,thinDevice,textureTier,maxTex,compactMaps:textureTier<2});
  return select(cores,ram)
 }
 assert.equal(tier(true,true,1,16384,8,8),0,'recovery must stay light');
 assert.equal(tier(false,true,1,16384,8,8),1,'capable tablet');
 for(const args of [[8192,8,8],[16384,4,8],[16384,8,4],[16384,8,undefined]])
  assert.equal(tier(false,true,1,...args),0,'limited touch device');
 assert.equal(tier(false,false,0,16384,12,8),0,'minimal texture budget');
 assert.equal(tier(false,false,2,16384,8,4),1,'limited desktop memory');
 assert.equal(tier(false,false,2,16384,4,8),1,'ordinary desktop');
 assert.equal(tier(false,false,2,16384,8,8),2,'fine desktop');
 console.log('PASS default detail levels on ten hardware profiles')
}
// Exercise the real drawing-buffer calculation without a GPU. A repeated
// visualViewport notification must not resize (and clear) a paused canvas.
{
 const source=fs.readFileSync(path.join(__dirname,'../src/render.js'),'utf8');
 const canvas={width:0,height:0,clientHeight:390};
 let ratio=0,resizes=0;
 const renderer={
  getPixelRatio:()=>ratio,
  setDrawingBufferSize(w,h,r){
   resizes++;ratio=r;canvas.width=Math.floor(w*r);canvas.height=Math.floor(h*r)
  }
 };
 const c=vm.createContext({
  visualOptions:{reflections:true},maxTex:4096,quality:0,devicePixelRatio:3,renderScale:1,
  innerWidth:844,innerHeight:390,screenCanvas:canvas,renderer,
  tinyDevice:false,thinDevice:true,coarseScreen:true,textureTier:1,
  camera:{updateProjectionMatrix(){}},setU(){},
  max:Math.max,min:Math.min,sqrt:Math.sqrt,floor:Math.floor,
  clamp:(n,a,b)=>Math.max(a,Math.min(b,n))
 });
 const resize=vm.runInContext(source.slice(source.indexOf('function resize('),source.indexOf('function gaze('))+'\nresize',c);
 resize();resize();
 assert.deepEqual([ratio,resizes,canvas.width,canvas.height],[1.125,1,949,438]);
 for(const opts of [{coarseScreen:false},{tinyDevice:true},{textureTier:0},{devicePixelRatio:1},
   {visualOptions:{reflections:true,conserve:true}},{visualOptions:{}}]){
  const key=Object.keys(opts)[0],old=c[key];
  Object.assign(c,opts);resize();assert.equal(ratio,1,key);c[key]=old
 }
 c.renderScale=.87;resize();assert.ok(ratio<1);
 c.renderScale=1;
 for(const [tier,cap] of [[1,1.42],[2,2]]){
  c.quality=tier;resize();assert.equal(ratio,cap)
 }
 c.quality=0;c.innerWidth=1440;canvas.clientHeight=900;resize();
 assert.ok(canvas.width*canvas.height<=984000);
 console.log('PASS touch pixel budget, dense and low-memory displays, adaptive fallback and stable resize')
}
function simulated({fps=0,tier=1,auto=false,scale=1,touch=false,online=false}={}){
 let draws=0,forced=0,sends=0,disposed=0,uiFrames=0,t=0,largestStep=0,worldTime=0;
 const target=(width)=>({width,dispose:()=>disposed++});
 const context=vm.createContext({
  profile:{frames:fps,quality:tier,autoQuality:auto,statsView:false,scale,shadows:true,reflections:true,meadows:true},
  quality:tier,thinDevice:touch,defaultPhoneHD:false,maxTex:4096,visualOptions:{},renderScale:scale,shadowRT:target(4096),
  mirrorBuffer:target(960),shadowPreset:0,mirrorTime:0,performance:{now:()=>t},
  waterfowlMirror:{releases:[],reset(lost=false){this.releases.push(lost)}},
  max:Math.max,min:Math.min,resize(){},clearTimeout,dom:()=>null,document:{hidden:false},
  screenCanvas:{width:460,height:390},renderer:{info:{render:{calls:104,triangles:35000}}},
  firstFrame:{busy:false,backlog:()=>false,reset(){}},
  camera:{position:{}},fieldRun:null,finished:true,creator:null,panelKey:'',mode:null,
  nowChatting:false,dragging:null,elapsed:0,activeScene:'walk',pluginList:[],introState:{paused:false},
  net:{status:()=>({state:online?'open':'offline',online}),update(){sends++}},
  localAvatar(){},setU(){},updateHUD(){},evaluateAwards(){},saveProgress(){},refreshCommunity(){},
  tickActivities(){},updateDebate(){},drawCreator(){uiFrames++},
  travelSteps(dt){largestStep=Math.max(largestStep,dt)},
  renderWalk(dt,force){draws++;if(force)forced++},
  filmFrame(dt){worldTime+=dt;draws++}
 });
 const api=vm.runInContext(methods+'\napplyQuality();({metrics,sceneStep,applyQuality,queueDraw,frameGoal});',context);
 function frames(n,ms){for(let i=0;i<n;i++)api.sceneStep(t+=ms)}
 return {api,context,frames,stats:()=>({draws,forced,sends,disposed,largestStep,uiFrames,worldTime})}
}
// A change to the frame clock must not force a fresh campus render
// behind Settings or silently restore an automatically lowered tier.
{
 const s=simulated({tier:2,auto:true}),c=s.context,m=s.api.metrics;
 const diary=fs.readFileSync(path.join(__dirname,'../src/diary.js'),'utf8');
 let delayed=null;
 Object.assign(c,{panelKey:'settings',syncSettings(){},clamp:(v,a,b)=>Math.max(a,Math.min(v,b)),
  setTimeout(fn){delayed=fn;return 1},clearTimeout(){delayed=null}});
 const click=vm.runInContext(diary.slice(diary.indexOf('function diaryClick('))+'\ndiaryClick',c);
 s.frames(6,34);
 const start=s.stats().forced;
 c.quality=m.quality=1;c.renderScale=m.scale=.75;c.mirrorTime=42;c.shadowPreset=831;
 for(const [key,n] of [['capFPS',30],['goalFPS',30],['goalFPS',45],['capFPS',60]]){
  m.stalls=700;m.slow=1;m.points.push(888);
  click(key,String(n));
  assert.equal(delayed,null);
  assert(!m.stalls&&!m.slow&&!m.points.length);
  s.frames(6,34);
  assert.equal(s.stats().forced,start);
  assert.deepEqual([c.quality,m.scale,c.renderScale,c.shadowPreset,c.mirrorTime],[1,.75,.75,831,42])
 }
 assert.equal(s.api.frameGoal(),45);
 click('quality','0');
 const waiting=delayed;
 assert.equal(typeof waiting,'function');
 click('capFPS','24');assert.equal(waiting,delayed);
 delayed();
 assert.equal(c.quality,0);assert.equal(s.api.frameGoal(),24);
 assert.deepEqual(c.waterfowlMirror.releases,[false]);
 s.frames(6,34);
 assert.equal(s.stats().forced,start+1);
 s.api.applyQuality(true);
 click('goalFPS','60');
 delayed();
 assert(!m.recovering)
}
// Keeping the letter open on a high refresh display or scrubbing a paused
// film generates many immediate redraws. None may charge future play time.
for(const hz of [60,90,120,144,165]){
 for(const fps of [24,30,45,60]){
  const s=simulated({fps}),{context:c,api}=s;
  c.activeScene='intro';c.finished=false;
  s.frames(hz*5,1000/hz);c.finished=true;s.frames(hz*12,1000/hz);
  c.activeScene='walk';api.queueDraw();
  s.frames(Math.ceil(hz/8),1000/hz);
  assert.ok(s.stats().draws>=2,'frozen after title '+JSON.stringify({hz,fps,...s.stats()}));
  const first=s.stats().draws;
  s.frames(hz*6,1000/hz);
  assert.ok(Math.abs(s.stats().draws-first-6*fps)<=2,'inaccurate cap '+JSON.stringify({hz,fps,first,...s.stats()}));
  c.activeScene='ride';c.introState.paused=true;
  for(let i=0;i<hz*3;i++){api.queueDraw();s.frames(1,1000/hz)}
  c.introState.paused=false;api.queueDraw();s.frames(hz,1000/hz);
  assert.ok(s.stats().worldTime>.90&&s.stats().worldTime<1.08,'stuck after seeking '+JSON.stringify({hz,fps,...s.stats()}));
  c.activeScene='walk';c.panelKey='map';
  for(let i=0;i<hz*2;i++){api.queueDraw();s.frames(1,1000/hz)}
  s.frames(hz,1000/hz);c.panelKey='';
  const last=s.stats().draws;s.frames(Math.ceil(hz/8),1000/hz);
  assert.ok(s.stats().draws-last>=2,'frozen after resizing menu')
 }
}
for(let cap of [0,24,30,45,60,90,120]){
 const s=simulated({fps:cap});s.frames(1200,1000/120);
 const expected=(cap||120)*10;
 assert.ok(Math.abs(s.stats().draws-expected)<=2,JSON.stringify({cap,expected,...s.stats()}));
 assert.equal(s.stats().forced,1)
}
{
 const s=simulated({tier:2,auto:true}),{context:c,api:{metrics:m}}=s;
 s.frames(3,16.7);
 c.shadowPreset=81;c.mirrorTime=12;
 const count=s.stats().forced;
 // Measure the first two automatic downshifts in a desktop walk.
 // Neither changes the offscreen targets or the light direction.
 for(const scale of [.87,.74]){
  for(let i=0;i<100&&!m.deferDisplay;i++)s.frames(1,80);
  assert(m.deferDisplay);s.frames(1,80);
  assert.equal(c.quality,2);assert.equal(c.renderScale,scale);
  assert.equal(c.shadowPreset,81);assert.equal(c.mirrorTime,12);
  assert.equal(s.stats().forced,count);assert.equal(s.stats().disposed,0);
  assert(!m.viewportDirty&&!m.screenDirty)
 }
 s.api.queueDraw();m.deferDisplay=true;s.frames(1,80);
 assert.equal(s.stats().forced,count+1,'lost an explicit redraw');
 c.panelKey='settings';m.deferDisplay=true;s.frames(1,80);
 assert.equal(s.stats().forced,count+2,'paused resize requires a fresh frame')
}
{
 const s=simulated({tier:2,auto:true}),{context:c,api:{metrics:m}}=s;
 s.frames(280,1000/60);
 s.frames(1,744);s.frames(110,16.7);
 assert.equal(c.quality,2);assert.equal(c.renderScale,1);
 s.frames(800,80);
 assert.equal(c.quality,0);assert.ok(c.renderScale<=.59&&c.renderScale>=.55);assert.ok(m.conserve);
 assert.ok(!c.visualOptions.shadows&&!c.visualOptions.meadows);
 assert.equal(s.stats().disposed,2,'Must dispose both full-resolution off-screen targets');
 s.frames(11200,1000/60);
 assert.equal(c.quality,2);assert.equal(c.renderScale,1);
 assert.ok(c.visualOptions.shadows&&c.visualOptions.meadows&&!m.conserve);
 c.mode={kind:'camera'};s.frames(800,125);
 assert.ok(c.quality===2&&c.renderScale===1);
 c.mode=null;c.profile.autoQuality=false;
 s.frames(720,100);
 assert.ok(c.quality===2&&c.renderScale===1)
}
{
 const s=simulated({tier:2,auto:true});
 assert.equal(s.api.frameGoal(),45);
 assert.equal(simulated({touch:true}).api.frameGoal(),30);
 s.context.profile.goalFPS=30;
 s.frames(600,1000/30);
 assert.equal(s.context.quality,2);assert.equal(s.context.renderScale,1);
 s.context.profile.goalFPS=60;
 assert.equal(s.api.frameGoal(),60);
 // Even if the typical frame is fine, one long frame out of four is jarring.
 for(let i=0;i<600;i++)s.frames(1,i%4===0?91:16);
 assert.ok(s.context.quality<2&&s.context.renderScale<1);
 s.api.applyQuality(true);
 assert.equal(s.api.frameGoal(),30);
 s.context.profile.frames=24;
 assert.equal(s.api.frameGoal(),24);
 s.api.applyQuality();
 s.frames(1200,1000/60);
 assert.equal(s.context.renderScale,1);
 assert.equal(s.context.quality,2)
}
{
 const s=simulated({tier:2,auto:true,scale:.55});
 s.frames(10,6150);
 assert.equal(s.context.quality,0,'Severe sustained stalls must not reset adaptive sampling indefinitely');
 assert.equal(s.context.renderScale,.55);
 assert.ok(s.stats().largestStep<=.158)
}
{
 const s=simulated({tier:2,auto:true}),{context:c,api:{metrics:m}}=s;
 const requested={...c.profile};
 s.frames(8,17);
 s.frames(1,16000);
 assert.equal(c.quality,2,'A single long pause must not force economy');
 s.frames(2,17);
 s.frames(1,820);c.panelKey='settings';s.frames(2,1400);c.panelKey='';
 s.frames(1,2700);s.frames(1,970);
 assert.equal(c.quality,2,'Time in the menu must not count toward the stall budget');
 s.frames(1,960);
 assert.equal(c.quality,0);assert.ok(m.conserve&&!c.visualOptions.shadows);
 assert.equal(c.renderScale,.58);assert.equal(s.stats().disposed,2);
 assert.deepEqual(c.profile,requested);
 s.frames(10800,1000/60);
 assert.equal(c.quality,2);assert.equal(c.renderScale,1);assert.ok(!m.conserve);
 for(const mode of ['focus','camera','wed']){
  c.mode={kind:mode};s.frames(5,1300);
  assert.equal(c.quality,2,mode)
 }
 c.mode=null;c.profile.autoQuality=false;s.frames(10,1500);
 assert.equal(c.quality,2);assert.equal(c.renderScale,1)
}
{
 const s=simulated({online:true}),c=s.context;
 s.frames(6,17);const before=s.stats().draws;
 c.panelKey='settings';s.frames(600,1000/60);
 assert.equal(s.stats().draws,before);assert.ok(Math.abs(s.stats().sends-150)<=1);
 s.api.queueDraw();s.frames(60,17);
 assert.equal(s.stats().draws,before+1);
 c.document.hidden=true;c.panelKey='';s.frames(25,8100);
 c.document.hidden=false;s.api.metrics.contextLost=true;s.frames(60,16.7);
 assert.equal(s.stats().draws,before+1);
 s.api.metrics.contextLost=false;c.creator={};s.frames(360,1000/60);
 assert.equal(s.stats().draws,before+1);assert.ok(Math.abs(s.stats().uiFrames-180)<=1);
 c.creator=null;c.mode={kind:'focus',quiet:true};
 const n=s.stats().draws;s.frames(600,1000/60);
 assert.ok(Math.abs(s.stats().draws-n-120)<=1);
 c.mode=null;c.activeScene='ride';c.introState.paused=true;s.frames(120,1000/60);
 assert.equal(s.stats().worldTime,0);s.api.queueDraw();s.frames(120,1000/60);
 assert.equal(s.stats().worldTime,0);
 c.introState.paused=false;s.frames(1,8000);
 assert.ok(s.stats().worldTime<=1.12&&s.stats().worldTime>.02);
}
{
 const s=simulated({tier:2}),c=s.context;
 assert.equal(s.stats().disposed,0);assert.equal(c.shadowRT.width,4096);
 Object.assign(c.profile,{reflectionLimit:10,shadowLimit:1024});s.api.applyQuality();
 assert.equal(c.shadowRT,null);assert.equal(c.visualOptions.shadowLimit,1024);
 assert.equal(c.visualOptions.reflectionLimit,10);assert.equal(c.mirrorBuffer.width,960);
 c.shadowRT={width:1024,dispose:()=>assert.fail('reused target freed')};
 s.api.applyQuality();assert.equal(s.stats().disposed,1)
}
// Input stays responsive while all existing GL submissions are in flight.
// A self-timer can fire inside the update. Nothing else may replace that
// frame until the shutter releases, but the room must keep getting poses.
{
 const s=simulated({online:true}),c=s.context;
 c.pluginList.push({tick(){s.api.metrics.exposing=true}});
 s.frames(1,17);
 s.api.queueDraw();s.frames(2700,1000/60);
 assert.equal(s.stats().draws,0);
 assert.ok(s.stats().sends>=250);
 c.pluginList.length=0;s.api.metrics.exposing=false;
 s.frames(1,17);assert.equal(s.stats().draws,1);
}
// No duplicate draw or simulation debt should be issued during GPU startup.
{
 const s=simulated({tier:2}),c=s.context;
 c.firstFrame.busy=true;s.frames(150,16.7);
 assert.equal(s.stats().draws,0);
 c.firstFrame.busy=false;c.firstFrame.backlog=()=>true;
 let thumb=0;
 s.api.metrics.stickDraw=()=>{thumb++;s.api.metrics.stickDraw=null};
 s.frames(15,16.7);assert.equal(s.stats().draws,0);
 assert.equal(thumb,1,'the touch control must follow the finger during a GPU stall');
 c.firstFrame.backlog=()=>false;
 s.frames(3,16.7);assert.equal(s.stats().draws,3);
 assert.equal(c.quality,2)
}
// A display-only tick may need to move a thumb, but must not query the
// graphics driver. A missed deadline should be retried on the next tick.
for(const [hz,fps] of [[90,60],[120,60],[144,60],[165,90],[240,120]]){
 const s=simulated({fps}),c=s.context,dt=1000/hz;
 let polls=0,wait=false,controls=0;
 c.firstFrame.backlog=()=>{polls++;return wait};
 s.api.metrics.stickDraw=()=>controls++;
 s.frames(5*hz,dt);
 assert.equal(controls,5*hz);
 assert.equal(polls,s.stats().draws);
 assert(Math.abs(polls-fps*5)<=1);
 wait=true;s.api.queueDraw();s.frames(1,dt);
 const before=s.stats().draws;wait=false;s.frames(1,dt);
 assert.equal(s.stats().draws,before+1)
}
// Use the real loop and fence queue with a serial GPU clock. These are
// decisions per display tick, not a measurement of hardware frame rates.
function delayedGPU(cost,options){
 const s=simulated(options),c=s.context,live=new Set(),errors=[],checks=[];
 c.dom=()=>({});
 c.setTimeout=(fn,ms)=>{assert.equal(ms,16);checks.push(fn)};
 let available=0,peak=0,fail=false;
 const gl={SYNC_GPU_COMMANDS_COMPLETE:1,TIMEOUT_EXPIRED:2,WAIT_FAILED:3,ALREADY_SIGNALED:4,
  isContextLost:()=>false,
  fenceSync(){
   available=Math.max(available,c.performance.now())+cost;
   const sync={done:available};
   live.add(sync);peak=Math.max(peak,live.size);
   return sync
  },
  clientWaitSync(sync,flags,timeout){
   assert(live.has(sync));assert.equal(flags,0);assert.equal(timeout,0);
   return fail?3:c.performance.now()<sync.done?2:4
  },
  deleteSync(sync){assert(live.delete(sync))}
 };
 Object.assign(c.renderer,{capabilities:{isWebGL2:true},compile(){},getContext:()=>gl});
 c.window={campusError:x=>errors.push(x)};
 c.firstFrame=vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/firstframe.js'),'utf8')
   .replace('const firstFrame=','').replace('let ready=!enabled','let ready=true'),c);
 const draw=c.renderWalk;
 c.renderWalk=(...args)=>{draw(...args);c.firstFrame.submitted()};
 return {...s,live,errors,checks,peak:()=>peak,fail(){fail=true}}
}
for(const hz of [60,90,120]){
 const step=1000/hz,s=delayedGPU(step*1.1);
 s.frames(hz*10,step);
 assert.equal(s.peak(),2);
 assert(s.stats().draws>hz*8.9&&s.stats().draws<=hz*10/1.1+2);
 s.context.panelKey='map';s.frames(15,step);
 assert.equal(s.live.size,0)
}
for(const guard of ['camera','focus','wed','conserve','recovering','forced']){
 const s=delayedGPU(19);
 if(guard==='conserve'||guard==='recovering')s.api.metrics[guard]=true;
 else if(guard!=='forced')s.context.mode={kind:guard};
 for(let i=0;i<90;i++){
  if(guard==='forced')s.api.queueDraw();
  s.frames(1,1000/60)
 }
 assert.equal(s.peak(),1,guard)
}
{
 const s=delayedGPU(85);
 s.frames(4,17);assert.equal(s.stats().draws,2);
 s.frames(6,17);assert.equal(s.stats().draws,2);
 s.frames(1,17);assert.equal(s.live.size,1);
 s.frames(2,17);assert.equal(s.live.size,1);
 assert(!s.errors.length)
}
{
 const s=delayedGPU(1600,{tier:2,auto:true}),c=s.context;
 s.frames(2,17);s.frames(80,17);
 assert.equal(c.quality,2,'Polling the same GPU work cannot trigger a preset change');
 s.frames(100,17);
 assert.equal(c.quality,2,'One completed fence is insufficient to drop to economy');
 s.frames(12,17);
 // Both original fences blocked one opportunity to draw. Only a second
 // independently delayed draw completes the two-stall condition.
 assert.equal(s.stats().draws,3);assert.equal(c.quality,2);
 s.frames(95,17);
 assert.equal(s.stats().draws,4);assert.equal(c.quality,0);
 assert.ok(s.api.metrics.conserve&&!s.errors.length);
 assert.equal(c.profile.quality,2);assert.equal(s.live.size,1)
}
{
 const s=simulated({tier:2,auto:true,touch:true}),c=s.context;
 c.activeScene='ride';
 s.frames(1,17);s.frames(2,1300);
 assert.equal(c.quality,0);assert.ok(s.api.metrics.conserve);
 assert.equal(c.profile.quality,2)
}
{
 // A slow software renderer can complete two frames in 34 seconds.
 // Only 17 seconds of that time belong to each command stream.
 const s=delayedGPU(17000);
 s.frames(2,17);assert.equal(s.live.size,2);
 s.frames(1,17000);assert.equal(s.live.size,1);
 s.frames(1,13000);
 assert.equal(s.errors.length,0,'A completed frame is progress, even with a second fence in flight');
 assert.equal(s.stats().draws,2);
 s.frames(1,4000);assert.equal(s.stats().draws,3);assert.equal(s.live.size,1)
}
{
 const s=delayedGPU(17000);
 s.frames(2,17);s.frames(1,17000);
 const [stuck]=s.live;stuck.done=Infinity;
 s.frames(1,29999);assert.equal(s.errors.length,0);
 s.frames(1,1);assert.equal(s.errors.length,1);assert.equal(s.live.size,0)
}
{
 const s=delayedGPU(Infinity);
 s.frames(2,17);s.frames(1,29982);s.frames(1,1);
 assert.equal(s.errors.length,1,'A second fence must not reset the first timeout');
 assert.equal(s.checks.length,0,'A responsive event loop keeps the exact 30 second deadline');
 assert.equal(s.live.size,0,'No queued fence survives a fatal timeout');
 s.frames(20,17);assert.equal(s.stats().draws,2);assert.equal(s.errors.length,1)
}
for(const outcome of ['stalled','signalled','refocused','reset']){
 const s=delayedGPU(Infinity);
 s.frames(2,17);s.frames(1,29983);
 assert.equal(s.checks.length,1,'Confirm a stale result at the original deadline');
 s.frames(1,16);
 assert.equal(s.checks.length,1);assert.equal(s.stats().draws,2);assert.equal(s.live.size,2);
 if(outcome==='signalled')for(const fence of s.live)fence.done=s.context.performance.now();
 if(outcome==='refocused')s.context.firstFrame.focusChanged();
 if(outcome==='reset'){s.context.firstFrame.reset();s.live.clear()}
 s.checks.shift()();
 assert.equal(s.checks.length,0,'One bounded recheck per stalled queue');
 assert.equal(s.errors.length,Number(outcome==='stalled'));
 assert.equal(s.live.size,outcome==='refocused'?2:0);
 if(outcome==='signalled'){
  s.frames(1,17);assert.equal(s.stats().draws,3)
 }
}
{
 const s=delayedGPU(100000),c=s.context;
 s.frames(1,17);c.document.hidden=true;
 s.frames(1,70000);c.document.hidden=false;c.firstFrame.focusChanged();
 s.frames(2,17);assert.equal(s.stats().draws,1);assert(!s.errors.length);
 s.fail();s.frames(2,17);assert.equal(s.errors.length,1)
}
console.log('PASS bounded, nonblocking fence overlap, overload, focus, timeouts and single-frame modes');
// A real device may report loss in the middle of a draw or a frame
// before it dispatches webglcontextlost. A distinct JS error must still
// report the failure and stop rendering, even after successful recovery.
{
 const s=simulated(),c=s.context,queue=[],failures=[],errors=[];
 let lost=true;
 const gl={isContextLost:()=>lost};
 Object.assign(c.renderer,{capabilities:{isWebGL2:true},getContext:()=>gl});
 c.firstFrame=vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/firstframe.js'),'utf8')
   .replace('const firstFrame=',''),c);
 Object.assign(c,{requestAnimationFrame:fn=>queue.push(fn),freeMouse:{release(){}},releaseMotion(){},
  console:{error:err=>errors.push(err)},window:{campusError:msg=>failures.push(msg)}});
 const loop=vm.runInContext(file.slice(file.indexOf('function sceneLoop('),file.indexOf('async function startCampus('))+';sceneLoop',c);
 const render=c.renderWalk;
 assert(c.firstFrame.lost&&c.firstFrame.take(0,{}));
 loop(16);assert.equal(s.stats().draws,0);
 function advance(t){assert.equal(queue.length,1);queue.shift()(t)}
 lost=false;advance(32);assert.equal(s.stats().draws,1);
 c.renderWalk=()=>{lost=true;throw TypeError('interrupted WebGL call')};
 advance(48);advance(64);
 assert.equal(errors.length+failures.length,0);
 lost=false;c.renderWalk=render;advance(80);assert.equal(s.stats().draws,2);
 c.renderWalk=()=>{throw Error('application error')};
 advance(96);
 assert.equal(queue.length,0);assert.equal(errors.length,1);
 assert.equal(failures.length,1);assert.match(failures[0],/application error/);
}
// A lost WebGL context already owns no usable framebuffer handles. Normal
// preset changes still dispose live targets in syncDisplay (tested above).
{
 const s=simulated({tier:2}),c=s.context,events={},values={},scene={};
 let releases=0,checks=0;
 c.mobileHUD={orient(){
  assert(!s.api.metrics.contextLost,'checked fullscreen before graphics recovery');
  assert.equal(s.api.metrics.restoreCount,++checks);
 }};
 Object.assign(c,{scene,campusJoints:{release(root){assert.equal(root,scene);releases++}}});
 c.screenCanvas.addEventListener=(key,fn)=>{events[key]=fn};
 Object.assign(c,{setU:(k,v)=>values[k]=v,closeTrip(){},dom:()=>({}),concert:null,calling:null,voiceNow:null,
  freeMouse:{release(){}},releaseMotion(){},toast(){}});
 const i=file.indexOf("screenCanvas.addEventListener('webglcontextlost'");
 vm.runInContext(file.slice(i,file.indexOf('\n}',i)),c);
 events.webglcontextlost();
 assert.equal(releases,1);
 assert(s.api.metrics.contextLost);
 assert.equal(c.shadowRT,null);assert.equal(c.mirrorBuffer,null);
 assert.deepEqual(c.waterfowlMirror.releases,[true]);
 assert.deepEqual(values,{uSunMap:null,uShadowOn:0,uMirrorMap:null,uMirrorOn:0});
 events.webglcontextrestored();
 assert.equal(s.stats().disposed,0);
 assert.equal(s.api.metrics.restoreCount,1);
 assert.equal(c.quality,2);assert(!s.api.metrics.recovering&&!s.api.metrics.contextLost);
 assert.equal(c.renderScale,1);assert(c.visualOptions.shadows&&c.visualOptions.reflections&&c.visualOptions.meadows);
 c.profile.autoQuality=true;s.api.applyQuality();
 s.frames(1,95000);s.frames(2,1200);
 assert.equal(c.quality,0);assert.ok(s.api.metrics.conserve);
 for(const repeated of [false,true]){
  events.webglcontextlost();events.webglcontextrestored();
  assert.equal(s.api.metrics.recovering,repeated);
  assert.equal(c.profile.quality,2);assert.equal(c.quality,0);
  assert.equal(c.renderScale,.58,'A restore must not increase the last adaptive pixel budget');
  assert.ok(s.api.metrics.conserve&&!c.visualOptions.reflections&&!c.visualOptions.shadows)
 }
 assert.equal(releases,3);assert.equal(checks,3,'missing fullscreen check after restoration');
 s.frames(10800,1000/60);
 assert.equal(c.quality,2);assert.equal(c.renderScale,1);assert.ok(!s.api.metrics.recovering)
}
console.log('PASS · 限帧、后台、手册、建角、自习、过场、画质下降与恢复、目标缓冲释放');
