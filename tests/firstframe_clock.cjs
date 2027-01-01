// Run with node tests/firstframe_clock.cjs. Use the real startup loop and
// clock listener. The renderer records the retained target instead of pixels.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8');

async function run(scenario){
 const noop=()=>{},els={},pixels=[],calls=[];
 let target=[],passes=0,joins=0,received=false,clears=0,weather,boot;
 let resolve,reject;
 const ready=new Promise((ok,fail)=>{resolve=ok;reject=fail});
 const status={online:true,state:'online'};
 const climate={shared:false,joinWorld(){joins++;climate.shared=true}};
 const gl={
  TIMEOUT_EXPIRED:2,WAIT_FAILED:3,NO_ERROR:0,
  isContextLost:()=>false,getExtension:()=>null,getError:()=>0,
  fenceSync:()=>({}),flush:noop,deleteSync:noop,
  clientWaitSync(){
   if(passes===1&&!received){
    received=true;
    weather.onStatus(status);
    if(scenario==='cancel'){
     Object.assign(status,{online:false,state:'offline'});
     weather.onStatus(status)
    }
   }
   return 1
  }
 };
 const direct=(cam,scene,g,mat,obj)=>pixels.push(obj.id);
 const renderer={capabilities:{isWebGL2:true},getContext:()=>gl,compile:noop,
  autoClear:true,renderBufferDirect:direct,info:{programs:[]}};
 const objects=Array.from({length:140},(_,id)=>({id}));
 const geometry={index:{count:3},drawRange:{start:0,count:3}},mat={id:1};
 const world={
  renderer,performance,console:{info:noop,error:noop},floor:Math.floor,round:Math.round,
  min:Math.min,max:Math.max,document:{hidden:false,querySelector:()=>null,
   removeEventListener:noop},setTimeout:fn=>setImmediate(fn),waitFrame:noop,
  dom:key=>els[key]??={style:{},removeAttribute:noop},put:(k,v)=>{world.dom(k).textContent=v},
  window:{campusError:reason=>reject(Error(reason))},screenCanvas:{dataset:{}},
  activeScene:'walk',finished:false,metrics:{},camera:{position:{}},scene:{},
  indoor:false,quality:2,season:0,mirrorBuffer:null,shadowRT:{width:4096},
  prepareCampusView:()=>({mirrorWater:null}),updateReflections:noop,updateMeadow:noop,
  sky:{position:{copy:noop}},hedgeTips:{update:noop},campusSight:{draw:noop},
  campusLens:{draw:noop},scenicWalk:{viewpoint:()=>null},saveProgress:noop,
  campusWeather:climate,net:{social:()=>({}),status:()=>status,hasClock:()=>true,now:()=>1e9},
  eventsUI:{outsideSky:()=>null,holdsLight:()=>false},queueDraw:noop,
  shadowPreset:0,mirrorTime:0,panelKey:'',
  refreshShadow(){
   assert(++passes<=10,'first frame stalled');
   if(renderer.autoClear){pixels.length=0;clears++}
   // An immediate clock change would alter the list at the next batch.
   target=objects.slice(0,climate.shared?112:128);
   if(scenario==='shrink'&&passes>=2)target.length=74;
   if(scenario==='swap'&&passes>=2)target.reverse();
   if(scenario==='empty'&&passes>=2)target=[];
   if(scenario==='churn')target=objects.slice(passes);
   for(const obj of target)renderer.renderBufferDirect(null,null,geometry,mat,obj);
   calls.push(pixels.length)
  }
 };
 [boot,weather]=vm.runInNewContext(read('firstframe')+'\n'+read('weatherui')+'\n[firstFrame,weatherUI]',world);
 boot.whenReady(resolve);
 assert.equal(boot.take(0,{}),true);
 const alarm=setTimeout(()=>reject(Error('startup timeout')),3000);
 try{await ready}finally{clearTimeout(alarm)}
 assert(received);
 assert.equal(joins,0,'clock changed during a partial render');
 assert.equal(boot.painting,false);
 assert.equal(renderer.autoClear,true);
 assert.equal(renderer.renderBufferDirect,direct);
 assert.deepEqual(pixels,target.map(o=>o.id),'mixed or missing objects');
 if(scenario==='clock'||scenario==='cancel'){
  assert.equal(clears,1);assert.deepEqual(calls,[56,112,128])
 }else assert(clears>=2,'stale target was not cleared');
 weather.tick();
 assert.equal(joins,scenario==='cancel'?0:1);
 console.log('PASS',scenario,{passes,clears,drawn:pixels.length})
}
(async()=>{
 for(const scenario of ['clock','cancel','shrink','swap','empty','churn'])await run(scenario)
})().catch(err=>{console.error(err);process.exitCode=1});
