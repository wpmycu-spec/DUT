// node tests/phone_clarity.cjs — drive the real frame scheduler, adaptive
// choices and renderer sizing. The virtual clock is independent of GPU speed.
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8');
const main=read('main'),draw=read('render');
const code=main.slice(main.indexOf('const metrics='),main.indexOf('function dispatched('))+
 main.slice(main.indexOf('let lastSaveTime='),main.indexOf('function sceneLoop('))+
 draw.slice(draw.indexOf('function resize('),draw.indexOf('function gaze('));
function phone(options={},prefs={}){
 let clock=0,ratio=0,forced=0;
 const sizes=[],canvas={clientHeight:412,width:0,height:0};
 const renderer={info:{render:{calls:500,triangles:500000}},getPixelRatio:()=>ratio,
  setDrawingBufferSize(w,h,r){ratio=r;canvas.width=Math.floor(w*r);canvas.height=Math.floor(h*r);sizes.push(canvas.width)}};
 const profile={quality:2,scale:.94,frames:60,goalFPS:0,autoQuality:true,lens:true,shadows:true,
  reflections:true,meadows:true,shadowLimit:2048,reflectionLimit:15,crowd:.75,distance:1,...prefs};
 const c=vm.createContext({
  profile,renderer,screenCanvas:canvas,visualOptions:{},quality:1,renderScale:1,shadowRT:null,mirrorBuffer:null,
  window:{campusScreen:{handheld:true}},mobileHUD:{resting:()=>false},
  shadowPreset:-1,mirrorTime:0,devicePixelRatio:2.75,innerWidth:915,innerHeight:412,maxTex:16384,
  thinDevice:true,coarseScreen:true,tinyDevice:false,textureTier:1,defaultPhoneHD:true,
  performance:{now:()=>clock},document:{hidden:false},clearTimeout,max:Math.max,min:Math.min,sqrt:Math.sqrt,floor:Math.floor,
  clamp:(x,a,b)=>Math.min(b,Math.max(a,x)),firstFrame:{busy:false,backlog:()=>false},fieldRun:null,
  finished:true,activeScene:'walk',creator:null,panelKey:'',nowChatting:false,mode:null,dragging:null,elapsed:0,
  camera:{updateProjectionMatrix(){}},setU(){},pluginList:[],net:{status:()=>({state:'offline'})},introState:{paused:false},
  saveProgress(){},refreshCommunity(){},stepWalkPan(){},travelSteps(){},tickActivities(){},updateDebate(){},
  updateHUD(){},evaluateAwards(){},renderWalk(dt,force){if(force)forced++},...options
 });
 const api=vm.runInContext(code+'\napplyQuality();({sceneStep,applyQuality,metrics})',c);
 function run(ms,dt=1000/60,pan=false){
  for(let i=0;i<Math.round(ms/dt);i++){
   clock+=dt;c.dragging=pan?{pan:true,movedAt:clock}:null;api.sceneStep(clock)
  }
 }
 run(4000);
 return {c,run,sizes,api,get forced(){return forced}}
}
{
 const {c,api,run,sizes}=phone();
 const original={...c.profile};
 assert.deepEqual(sizes,[1720]);
 run(3000,50,true);assert.equal(api.metrics.phone.step,0);
 run(5500,50,true);assert.equal(api.metrics.phone.step,1);
 assert.equal(c.quality,2);assert.equal(c.visualOptions.distance,.9);
 assert.equal(c.visualOptions.reflectionLimit,10);assert.equal(c.visualOptions.crowd,.75);
 assert.deepEqual(sizes,[1720],'short pressure should not replace the native drawing buffer');
 run(13000,1000/60,true);
 assert.equal(api.metrics.phone.step,0,'holding a camera finger cannot starve recovery');
 assert.equal(c.visualOptions.distance,1);assert.equal(c.visualOptions.reflectionLimit,15);
 assert.deepEqual(c.profile,original);assert.deepEqual(sizes,[1720])
}
{
 const p=phone(),{c,run,api,sizes}=p;
 c.shadowPreset=88;c.mirrorTime=21;
 run(23500,50,true);
 assert.ok(sizes.length>1&&Math.min(...sizes)>=1200);
 assert.equal(c.quality,1);assert.equal(c.shadowPreset,88);assert.equal(c.mirrorTime,21);
 run(32000,1000/60,true);
 assert.equal(c.quality,2);assert.equal(api.metrics.phone.step,0);
 assert.equal(sizes.at(-1),1720);assert.equal(p.forced,1,'no extra forced shadow/mirror passes')
}
{
 const {c,run,api,sizes}=phone();
 run(40000,90,true);
 assert.ok(api.metrics.conserve&&!c.visualOptions.shadows&&!c.visualOptions.reflections&&!c.visualOptions.meadows);
 assert.equal(c.visualOptions.lakeOutline,true);
 assert.equal(c.quality,0);assert.equal(c.renderScale,.55);
 for(let i=1;i<sizes.length;i++)assert.ok(sizes[i]<sizes[i-1]&&sizes[i]/sizes[i-1]>.88,sizes.join(','));
 run(95000,1000/60,true);
 assert.equal(api.metrics.phone.step,0);assert.equal(c.quality,2);assert.equal(c.renderScale,.94);
 assert.ok(c.visualOptions.shadows&&c.visualOptions.reflections&&c.visualOptions.meadows);
 assert.equal(c.visualOptions.lakeOutline,false);
 assert.equal(sizes.at(-1),1720)
}
{
 const {c,run,api,sizes}=phone({},{shadowLimit:512,reflectionLimit:6,distance:.65});
 run(6000,50,true);
 assert.equal(c.visualOptions.shadowLimit,512);assert.equal(c.visualOptions.reflectionLimit,6);
 assert.equal(c.visualOptions.distance,.65);
 c.panelKey='settings';run(12000,100,true);
 assert.deepEqual(sizes,[1720]);c.profile.autoQuality=false;api.applyQuality();
 assert.equal(api.metrics.phone,null);
 c.panelKey='';run(25000,100,true);assert.deepEqual(sizes,[1720]);
 c.profile.autoQuality=true;api.applyQuality(true);run(100);
 assert.equal(c.visualOptions.lakeOutline,false,'restored context must keep the simplest surface');
 assert.equal(api.metrics.phone,null);assert.ok(api.metrics.recovering&&api.metrics.conserve&&c.quality===0)
}
{
 const {c,api,run}=phone({},{reflections:false});
 run(4000,500,true);
 assert.ok(api.metrics.conserve&&!c.visualOptions.reflections);
 assert.equal(c.visualOptions.lakeOutline,false,'automatic fallback cannot override the manual choice')
}
{
 const {c,api,run,sizes}=phone(),prefs={...c.profile};
 run(1400,280,true);
 assert.equal(c.quality,2,'Keep detail while checking for sustained pressure');
 run(280,280,true);
 assert.ok(api.metrics.conserve&&!c.visualOptions.shadows);
 assert.equal(c.renderScale,.55);assert.equal(c.quality,0);
 assert.equal(api.metrics.phone.next,null);assert.equal(sizes.length,2);
 assert.deepEqual(c.profile,prefs);
 api.applyQuality(false,true);
 assert.equal(c.quality,0);assert.equal(c.renderScale,.55);
 assert.ok(api.metrics.conserve&&api.metrics.phone.step>0);
 run(95000,1000/60,true);
 assert.equal(api.metrics.phone.step,0);assert.equal(c.quality,2);
 assert.equal(c.renderScale,.94);assert.ok(!api.metrics.conserve);
 assert.deepEqual(c.profile,prefs)
}
{
 const {c,api,run}=phone();
 // The queued transition must not leak out of a menu or a background tab.
 for(const pause of ['menu','background']){
  for(let i=0;i<160&&api.metrics.phone.next===null;i++)run(50,50,true);
  assert.equal(api.metrics.phone.next,1);
  if(pause==='menu'){c.panelKey='map';run(900);c.panelKey=''}
  else api.metrics.start=api.metrics.prev=api.metrics.next=0;
  run(1000);
  assert.equal(api.metrics.phone.step,0);assert.equal(api.metrics.phone.next,null)
 }
 // Explicit quality changes cancel in-flight adaptation.
 run(15000,50,true);assert.ok(api.metrics.phone.step>0);
 c.profile.quality=1;api.applyQuality();run(200);
 assert.equal(c.quality,1);assert.equal(c.visualOptions.distance,1);assert.equal(api.metrics.phone,null)
}
for(const [ctx,prefs] of [[{defaultPhoneHD:false},{}],[{thinDevice:false},{}],[{devicePixelRatio:1},{}],
 [{},{quality:1}],[{},{scale:.6}],[{},{autoQuality:false}]]){
 assert.equal(phone(ctx,prefs).api.metrics.phone,null)
}
{
 let idle=false,draws=0;
 const {c,run,api,sizes}=phone({mobileHUD:{resting:()=>idle},renderWalk:()=>draws++});
 assert.equal(c.visualOptions.phoneBudget,1);
 const start=draws;
 idle=true;run(3000,1000/120);
 assert(Math.abs(draws-start-90)<=1,'phone rest cap');
 assert.equal(api.metrics.slow,0);
 assert.equal(api.metrics.good,0);
 const quiet=draws;
 idle=false;run(1000/120,1000/120);
 assert.equal(draws,quiet+1,'first touch waited behind idle deadline');
 run(2000,1000/120);
 assert(Math.abs(draws-quiet-121)<=1,'active 60 Hz');
 run(2200,90,true);
 assert.ok(api.metrics.phone.step>=2&&c.visualOptions.phoneBudget===2,'sustained severe load');
 const reduced=sizes.length;
 idle=true;run(16000,1000/120);
 assert.equal(sizes.length,reduced,'idle samples changed the quality tier');
 c.profile.autoQuality=false;api.applyQuality();
 assert.equal(c.visualOptions.phoneBudget,0);
 assert(c.visualOptions.handheld,'handheld density is independent of auto quality');
 const manual=draws;
 run(2000,1000/120);assert(Math.abs(draws-manual-120)<=1);
 c.window.campusScreen.handheld=false;c.profile.autoQuality=true;api.applyQuality();
 assert.equal(c.visualOptions.phoneBudget,0,'changed a non-phone renderer');
}
console.log('PASS dense phone visibility, resolution and tier steps, prolonged pan, severe stalls, recovery, manual limits and unchanged desktop path');
