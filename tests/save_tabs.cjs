// Node 18+. Real save/import code with a deterministic per-origin localStorage
// and suspended pages. No IndexedDB, Web Locks, browser or network required.
// node tests/save_tabs.cjs
'use strict';
const {readFileSync}=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const source=name=>readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8');
const core=source('core'),bounds=core.slice(core.indexOf('const groundBounds='),core.indexOf('function passable('));
const player=source('player'),placement=player.slice(player.indexOf('function clampWalkPitch('),player.indexOf('function outsidePose('));
const entry=source('main'),saves=[bounds,placement,source('school'),source('awards').split('const awardList=')[0]].join('\n');
const handlers=entry.slice(entry.indexOf("window.addEventListener('storage'"),entry.indexOf("screenCanvas.addEventListener('webglcontextlost'"));
const gameKey='dut.lingshui.walk.2';
const base={version:2,enrolled:true,arrived:true,name:'校园角色',major:'力学',kp:5,term:2};
function origin(initial=JSON.stringify(base),denied=false){
  const store=new Map([[gameKey,initial]]),pages=new Set(),jobs=new Map();
  let clock=1e12;
  function advance(ms){
    const end=clock+ms;
    for(;;){
      const item=Array.from(jobs).filter(([fn,j])=>!j.page.frozen&&j.due<=end).sort((a,b)=>a[1].due-b[1].due)[0];
      if(!item)break;
      jobs.delete(item[0]);clock=Math.max(clock,item[1].due);item[0]();
    }
    clock=end;
  }
  function page(){
    const listeners={},tab={fire:(type,ev={})=>listeners[type]?.(ev),frozen:false};
    function update(k,v){
      if(denied)throw Error('storage disabled');
      if(store.get(k)===v)return;
      if(v===undefined)store.delete(k);else store.set(k,v);
      for(const other of pages)if(other!==tab&&!other.frozen)other.fire('storage',{key:k});
    }
    const globals={
      window:{addEventListener:(k,f)=>listeners[k]=f},Date:{now:()=>clock},
      localStorage:{getItem:k=>{if(denied)throw Error('storage disabled');return store.get(k)??null},
        setItem:update,removeItem:k=>update(k,undefined)},
      setTimeout(fn,ms){jobs.set(fn,{page:tab,due:clock+ms});return fn},
      clearTimeout(fn){jobs.delete(fn)},Blob,activeScene:'walk',finished:true,walker:{fly:true},period:0,season:1,min:Math.min,
      defaultQuality:1,matchMedia:()=>({matches:false}),onText:(s,n)=>(s||'').slice(0,n),trailData:[],
      clamp:(n,a,b)=>Math.max(a,Math.min(n,b)),floor:Math.floor,round:Math.round,max:Math.max,
      checkedBinds:()=>({}),kittens:[],STOPS:[],roomNames:{},modulesUI:{},pluginList:[],TAU:Math.PI*2,
      toast(){},earned:()=>[],openPage(){},closePage(){},downloadFile:file=>tab.file=file,
      net:{disconnect(){}},scenicWalk:{clear(){}},resetActivity(){},clearRoute(){},applyQuality(){},captionsStyle(){},
      setSound:()=>tab.run('saveProgress()'),arrive:()=>tab.run('saveProgress()')
    };
    const ctx=vm.createContext(globals);
    tab.run=s=>vm.runInContext(s,ctx);
    tab.run(saves+'\n'+handlers);
    tab.save=kp=>tab.run('profile.kp='+kp+';saveProgress()');
    tab.hide=()=>{tab.fire('pagehide');tab.frozen=true};
    tab.show=()=>{tab.frozen=false;tab.fire('pageshow',{persisted:true})};
    tab.load=async data=>{
      ctx.file={size:10,text:async()=>JSON.stringify(data)};
      await tab.run('importProgress(file)');
    };
    pages.add(tab);return tab;
  }
  return {page,advance,read:()=>JSON.parse(store.get(gameKey)),raw:()=>store.get(gameKey)};
}
async function test(){
  // The southeast garden protrudes past the usual map edge. Changing
  // weather in the air must leave the last safe ground pose intact.
  const world=origin(),visitor=world.page();
  visitor.run(`function outsidePose(){return {x:468,z:650,yaw:1,pitch:0}}
   walker.fly=false;saveProgress();walker.fly=true;season=2;period=3;saveProgress()`);
  visitor.hide();
  const back=world.page();
  assert.equal(back.run('profile.last.z'),650);
  assert.equal(back.run('profile.season'),2);
  assert.equal(back.run('profile.period'),3);
  assert.equal(back.run('cleanProgress({...profile,last:{...profile.last,x:50}}).last.z'),612);
  assert.equal(back.run('cleanProgress({...profile,last:{...profile.last,z:999}}).last.z'),657);
  // A saved view at either travel limit must survive both import validation
  // and placement. The long lens makes even a small change visible.
  const framing=origin().page();
  framing.run(`const SCENIC_VIEWS=[{id:'lake'}],B={},PI=Math.PI,activeCycle=null,cats=null,indoor='';
    const findFree=(x,z)=>[x,z],floorAt=()=>0,passable=()=>true,releaseMotion=()=>{};
    let sprintLock,shadowPreset,mirrorTime,fovBase;`);
  for(const [pitch,want] of [[1.39,1.39],[-1.36,-1.36],[99,1.39],[-99,-1.36]]){
    await framing.load({...base,last:{x:-329.56,z:-313.63,yaw:1,pitch,view:'lake',lens:22}});
    assert.equal(framing.run('pendingSave.last.pitch'),want);
    assert.equal(framing.run('pendingSave.last.lens'),22);
    assert.equal(framing.run(`{const p=pendingSave.last;placeWalker(p.x,p.z,p.yaw,p.pitch);walker.pitch}`),want);
  }
  console.log('PASS saved walking pitch, lens and out-of-range imports');
  const w=origin(),a=w.page();a.save(5);
  const b=w.page();b.save(11);
  w.advance(6000);
  assert.equal(w.read().kp,5);
  assert(!b.run('localSaves'));
  a.save(18);b.save(12);b.run('exportProgress()');
  assert.equal(JSON.parse(await b.file.text()).kp,12);
  assert.equal(w.read().kp,18);
  b.run(`walker.fly=false;let period=1,season=2,scene={x:9,z:6,yaw:0,pitch:0};
   function outsidePose(){return scene}
   arrive=()=>{scene=profile.last;season=profile.season;period=profile.period;saveProgress()}`);
  await b.load({...base,kp:30,name:'确认导入',period:3,season:1,last:{x:100,z:-80,yaw:.2,pitch:.1}});
  assert.equal(w.read().kp,18); // no write before explicit replacement
  b.run('confirmRestore()');a.save(19);a.hide();
  assert.equal(w.read().name,'确认导入');assert.equal(w.read().kp,30);
  assert.equal(w.read().last.x,100);assert.equal(w.read().season,1);assert.equal(w.read().period,3);
  b.hide();
  const c=w.page();c.save(32);
  assert.equal(w.read().kp,32); // ordinary reload can write immediately
  b.show();b.save(31);
  assert.equal(w.read().kp,32);assert(!b.run('localSaves'));
  c.frozen=true; // a process that died without pagehide
  const d=w.page();d.save(34);
  assert.equal(w.read().kp,32);w.advance(5250);
  assert.equal(w.read().kp,34);assert(d.run('localSaves'));
  c.show();c.save(36);assert.equal(w.read().kp,34);
  d.run("pauseProgress('临时访客')");d.save(41);
  assert.equal(w.read().kp,34);
  const f=origin(),e=f.page();e.save(19);e.hide();
  const r=f.page();await r.load({...base,kp:80});r.run('confirmRestore()');r.hide();
  // Both pages have now released their leases. Only a content comparison
  // prevents the original page from undoing this import on a BFCache return.
  e.show();e.save(20);assert.equal(f.read().kp,80);
  const newer=origin('{"version":3,"extra":"future"}'),q=newer.page();
  q.save(1);assert.equal(newer.raw(),'{"version":3,"extra":"future"}');
  await q.load(base);await q.load({version:99});assert(!q.run('pendingSave'));
  await q.load(base);q.run('confirmRestore()');assert.equal(newer.read().kp,5);
  const disabled=origin('',true).page();disabled.save(14);disabled.run('exportProgress()');
  assert(!disabled.run('localSaves'));assert.equal(JSON.parse(await disabled.file.text()).kp,14);
  console.log('PASS  active writer, old tab, export, confirmed import, reload, BFCache, crash, newer format and denied storage');
}
test().catch(e=>{console.error(e);process.exitCode=1});
