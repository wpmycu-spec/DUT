// Node 18+. Scripted host replies and timers only. No HTTP or graphical render.
// node tests/network_identity.cjs
'use strict';
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {webcrypto} = require('node:crypto');
const src = name => readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8');
const tick = () => new Promise(resolve=>setImmediate(resolve));

function client(replies,query='',marker=true,origin='http://127.0.0.1:19490'){
  const original='a'.repeat(64),key='dut.community.v2';
  const storage=new Map([[key,original]]),requests=[],timeouts=new Map(),streams=[];
  const location=new URL(origin+'/'+query),listeners=new Map();
  const ctx=vm.createContext({
    crypto:webcrypto,URL,location,ReadableStream,AbortController,TextDecoder,TextEncoder,performance,
    navigator:{onLine:true},
    addEventListener(type,fn){listeners.set(type,fn)},
    removeEventListener(type,fn){if(listeners.get(type)===fn)listeners.delete(type)},
    setInterval(){},clearInterval(){},
    setTimeout(fn,ms){timeouts.set(fn,ms);return fn},clearTimeout(fn){timeouts.delete(fn)},
    localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
    document:{querySelector:s=>s.includes('campus-world')?
      {content:marker===true?location.origin+'/':marker}:marker?{content:'2'}:null},
    async fetch(url,opts){
      requests.push({url,opts});
      if(!url.startsWith('/events?'))return {status:204};
      const reply=replies.shift(),status=reply==='new-database'?200:reply;
      if(status==='off')throw Error('host stopped');
      if(status==='full')return {status:503,headers:{get:k=>k==='X-Campus-Error'?'full':null}};
      if(status!==200)return {status};
      const id=reply==='new-database'?'newaccount':
        opts.headers['X-Campus-Account']===original?'localaccount':'guestaccount';
      return {status,headers:{get:()=> 'text/event-stream'},body:new ReadableStream({
        start(ctrl){
          streams.push(ctrl);
          const data={welcome:{version:2,id,line:1,sync:42,invisible:id==='localaccount'}};
          ctrl.enqueue(new TextEncoder().encode('data: '+JSON.stringify(data)+'\n\n'));
        }
      })};
    },
    panelKey:'',activeScene:'walk',mode:null,creator:null,indoor:'',overlayStamp:'',profile:{chatBanners:true},
    stop(){},V3(){},toast(){},put(){},ico(){return ''},esc:x=>x,sectionTop(){return ''},
    openPage(k){ctx.panelKey=k},btn:(id,label)=>label,
    dom:()=>({dataset:{},classList:{remove(){}},setAttribute(){},replaceChildren(){}}),
    pluginList:[],pauseProgress(){ctx.paused=true},
    localAvatar:()=>({name:'模拟角色',title:'新同学',x:1,y:2,z:3,yaw:0,action:'idle',major:'示例专业'})
  });
  ctx.window=ctx;
  vm.runInContext(src('network')+'\n'+src('socialui'),ctx);
  const run=s=>vm.runInContext(s,ctx);
  const api=run('net');
  async function fire(ms){
    const f=Array.from(timeouts).find(([fn,t])=>t===ms)?.[0];
    assert(f,'expected retry in '+ms+'ms');
    timeouts.delete(f);f();await tick();
  }
  async function event(type){
    if(type==='online'||type==='offline')ctx.navigator.onLine=type==='online';
    if(type==='hidden'||type==='visible'){
      ctx.document.hidden=type==='hidden';
      type='visibilitychange';
    }
    listeners.get(type)?.({type,persisted:true});await tick();
  }
  return {ctx,api,run,fire,streams,event,timeouts,requests,
    account:()=>storage.get(key),
    keys:()=>requests.filter(r=>r.url.startsWith('/events?')).map(r=>r.opts.headers['X-Campus-Account']),
    posts:()=>requests.filter(r=>r.url.startsWith('/sync?')).length};
}
async function test(){
  const a=client([409,409,200]);
  assert(!a.api.connectGuest().ok);
  a.run('connectCampus()');await tick();await a.fire(900);
  assert(a.api.status().canJoinGuest&&!a.api.status().online&&!a.api.status().guest);
  assert.equal(a.ctx.panelKey,'online');
  assert.match(a.run("communityPage('online')"),/不会沿用原身份的隐身、屏蔽/);
  assert.equal(a.posts(),0);
  const account=a.account();
  assert.deepEqual(a.keys(),[account,account]);
  await a.run("socialClick('connectGuest')");await tick();
  assert(a.api.status().online&&a.api.status().temporary&&a.api.status().guest);
  assert(!a.api.social().invisible&&a.ctx.paused);
  assert.equal(a.posts(),1);
  assert.equal(a.account(),account);
  assert.notEqual(a.keys()[2],account);
  a.api.disconnect();
  assert(!a.api.status().canJoinGuest&&!a.api.connectGuest().ok);
  // A private, explicitly joined invitation still stops after four retries.
  const b=client([409,200,200,'off','off','off','off',200],'?key=123456');
  b.run('connectCampus()');await tick();await b.fire(900);
  assert(b.api.status().online&&!b.api.status().temporary&&b.api.social().invisible);
  const id=b.api.status().id;
  b.streams.at(-1).close();await tick();
  assert.equal(b.api.status().state,'retrying');
  assert.equal(b.api.social().people.length,0);
  await b.fire(700);assert(b.api.status().online&&b.api.status().id===id);
  b.streams.at(-1).close();await tick();
  for (const t of [700,1500,2800,5000])await b.fire(t);
  assert.equal(b.api.status().state,'error');assert(!b.api.status().canJoinGuest);
  b.run('connectCampus()');await tick();
  assert(b.api.status().online&&b.api.status().id===id&&b.api.social().invisible);
  assert(b.keys().every(k=>k===b.account()));
  b.api.disconnect();
  const c=client([409,409,200]);
  c.run('connectCampus()');await tick();await c.fire(900);
  await c.run("socialClick('connect')");await tick();
  assert(c.api.status().online&&c.api.social().invisible&&!c.api.status().guest);
  c.api.disconnect();
  const d=client([200,'new-database','new-database']);
  d.run('connectCampus()');await tick();
  assert(d.api.social().invisible&&d.posts()===1);
  d.streams.at(-1).close();await tick();await d.fire(700);
  assert.equal(d.api.status().state,'error');
  assert.match(d.api.status().message,/身份记录已变/);
  assert(!d.api.status().canJoinGuest&&d.posts()===1); // no pose under the replacement identity
  d.run('connectCampus()');await tick(); // explicit new admission
  assert(d.api.status().id==='newaccount'&&!d.api.social().invisible&&d.posts()===2);
  d.api.disconnect();
  console.log('PASS  duplicate tab consent, guest, reload race, reconnect, restart and changed database');
  for(const [query,marker] of [['',false],['?lite=1',false],['?anything=1',true],['?lite=1&x=1',true],
    ['?lite=1&lite=1',true],['','https://unknown.invalid/']]){
    const f=client([],query,marker);
    assert(!f.api.worldAvailable()&&!f.api.invite()&&!f.api.connect().ok);
    assert(!f.requests.length&&!f.timeouts.size);
  }

  // The camera and canvas encoder can block the JS task queue. A timer may
  // resume before the stream's already buffered heartbeat is dispatched.
  const lag=client([200,200,200]);
  let now=0,check;
  lag.ctx.performance={now:()=>now};
  lag.ctx.setInterval=(fn,ms)=>{if(ms===1000)check=fn;return fn};
  lag.run('connectCampus()');await tick();
  assert(lag.api.status().online&&check);
  now+=18000;check();check();
  assert(lag.api.status().online,'Do not discard a live session before pending reads finish');
  assert.equal(lag.timeouts.size,1);
  lag.streams.at(-1).enqueue(new TextEncoder().encode(': heartbeat\n\n'));await tick();
  now+=200;await lag.fire(200);
  assert(lag.api.status().online&&lag.keys().length===1&&!lag.timeouts.size);
  // The very same timeout must reconnect if no further data is delivered.
  now+=17000;check();now+=200;await lag.fire(200);
  assert.equal(lag.api.status().state,'retrying');
  await lag.fire(700);
  assert(lag.api.status().online&&lag.keys().length===2);
  now+=17000;check();
  const stale=[...lag.timeouts.keys()][0];
  assert(stale);
  await lag.event('pagehide');
  assert(!lag.timeouts.size&&lag.api.status().waiting);
  await lag.event('pageshow');
  now+=17000;check();
  const pending=[...lag.timeouts.keys()][0];
  stale();check();
  assert(lag.api.status().online&&lag.keys().length===3);
  assert(lag.timeouts.size===1&&lag.timeouts.has(pending));
  lag.api.disconnect();
  assert(!lag.api.status().online&&!lag.timeouts.size);
  console.log('PASS  queued heartbeat after long frame, lost transport, replacement stream and disconnect');

  // Framing can last most of a heartbeat period. A slow readback must not
  // run into the existing server's 35 s inactivity limit. No photo fields
  // or new endpoint are needed to keep the session alive.
  const shutter=client([200]);
  let at=0,watch,ack;
  shutter.ctx.performance={now:()=>at};
  shutter.ctx.setInterval=(fn,ms)=>{if(ms===1000)watch=fn;return fn};
  shutter.api.beforeCapture();
  assert.equal(shutter.requests.length,0);
  shutter.run('connectCampus()');await tick();
  assert.equal(shutter.posts(),1);
  const lastPost=()=>shutter.requests.filter(r=>r.url.startsWith('/sync?')).at(-1);
  const originalPose=lastPost().opts.body;
  at=4000;shutter.api.beforeCapture();assert.equal(shutter.posts(),1);
  const deliver=shutter.ctx.fetch;
  shutter.ctx.fetch=(url,opts)=>{
    if(!url.startsWith('/sync?'))return deliver(url,opts);
    const reply=deliver(url,opts);
    return new Promise(resolve=>{ack=()=>resolve(reply)});
  };
  at=17500;shutter.api.beforeCapture();shutter.api.beforeCapture();
  assert.equal(shutter.posts(),2);
  assert.equal(lastPost().opts.body,originalPose);
  assert.equal(lastPost().opts.headers['X-Campus-Sync'],'43');
  at+=19500;watch();
  shutter.streams.at(-1).enqueue(new TextEncoder().encode(': heartbeat\n\n'));ack();await tick();
  at+=200;await shutter.fire(200);
  assert(shutter.api.status().online&&shutter.keys().length===1);
  assert.equal(shutter.posts(),2);
  at+=500;watch();assert.equal(shutter.posts(),3);
  // Even with regular inbound messages, a POST that never finishes has
  // to trigger reconnect. Its eventual reply cannot revive the old stream.
  at+=16000;
  shutter.streams.at(-1).enqueue(new TextEncoder().encode(': heartbeat\n\n'));await tick();
  watch();at+=200;await shutter.fire(200);
  assert.equal(shutter.api.status().state,'retrying');
  ack();await tick();
  assert.equal(shutter.api.status().state,'retrying');
  shutter.api.disconnect();shutter.api.beforeCapture();
  assert(!shutter.timeouts.size&&shutter.posts()===3);
  console.log('PASS  slow shutter, standard pose only, no burst, delayed and missing acknowledgements');

  const cold=client([200,200],'?lite=1');
  assert(cold.api.worldAvailable()&&cold.api.invite()===cold.ctx.location.origin+'/');
  await cold.event('offline');cold.run('connectCampus()');await tick();
  assert(cold.api.status().waiting&&!cold.api.status().online&&!cold.requests.length&&!cold.timeouts.size);
  await cold.event('online');assert(cold.api.status().online&&cold.posts()===1);
  await cold.event('pagehide');assert(cold.api.status().waiting&&!cold.api.status().online);
  await cold.event('online');assert.equal(cold.keys().length,1);
  await cold.event('pageshow');assert(cold.api.status().online&&cold.posts()===2);
  assert(cold.keys().every(k=>k===cold.account()));
  assert(cold.requests.every(r=>/^\/(events|leave|sync)\?id=dut_/.test(r.url)&&r.opts.mode==='same-origin'));
  await cold.event('offline');cold.run('disconnectCampus()');await cold.event('online');
  assert.equal(cold.keys().length,2);assert(!cold.timeouts.size&&!cold.api.status().online);
  const away=client([200,200,200]);
  away.run('connectCampus()');await tick();
  const leaves=()=>away.requests.filter(r=>r.url.startsWith('/leave?'));
  await away.event('hidden');await away.event('visible');
  assert.equal(leaves().length,0);assert(!away.timeouts.size&&away.api.status().online);
  await away.event('hidden');await away.fire(12000);
  assert.equal(leaves().length,1);assert(away.api.status().waiting&&!away.api.status().online);
  assert(leaves()[0].opts.keepalive);
  assert.equal(leaves()[0].opts.headers['X-Campus-Sync'],'42');
  await away.event('online');assert.equal(away.keys().length,1);
  await away.event('visible');assert(away.api.status().online);
  await away.event('hidden');await away.event('freeze');
  assert.equal(leaves().length,2);assert(!away.timeouts.size&&away.api.status().waiting);
  await away.event('resume');assert.equal(away.keys().length,2);
  await away.event('visible');assert(away.api.status().online);
  assert.equal(away.keys().length,3);
  assert(away.keys().every(k=>k===away.account()));
  await away.event('hidden');away.api.disconnect();await away.event('visible');
  assert.equal(away.keys().length,3);assert(!away.timeouts.size&&!away.api.status().online);
  console.log('PASS  brief app switches, background leave, freeze, visibility restore and explicit disconnect');
  const long=client([200,...Array(7).fill('off'),200]);
  long.run('connectCampus()');await tick();
  long.streams[0].close();await tick();
  for(const ms of [700,1500,2800,5000,10000,20000]){
    assert.equal(long.timeouts.size,1);
    await long.fire(ms);
  }
  for(let i=0;i<2;i++){
    assert.equal(long.timeouts.size,1);
    const [ms]=long.timeouts.values();
    assert(ms>=25000&&ms<=30000);await long.fire(ms);
  }
  assert(long.api.status().online&&long.api.social().invisible&&long.keys().every(k=>k===long.account()));
  long.streams.at(-1).close();await tick();
  assert.equal(long.timeouts.size,1);
  long.api.disconnect();assert.equal(long.timeouts.size,0);
  const down=client([503,503,200]);
  down.run('connectCampus()');await tick();
  assert.equal(down.api.status().state,'retrying');
  await down.fire(700);await down.fire(1500);
  assert(down.api.status().online&&down.posts()===1);
  down.api.disconnect();
  for(const code of [401,403,404,410,422,'full']){
    const denied=client([code]);
    denied.run('connectCampus()');await tick();await denied.event('offline');await denied.event('online');
    assert(!denied.timeouts.size&&!denied.api.status().online&&!denied.posts()&&denied.keys().length===1);
    if(code==='full')assert.match(denied.api.status().message,/主世界已满/);
  }
  const ipOrigin='https://8.8.8.8';
  for(const query of ['', '?lite=1']){
    const world=client([200],query,true,ipOrigin);
    assert(world.api.worldAvailable()&&world.api.invite()===ipOrigin+'/');
    world.run('connectCampus()');await tick();
    assert(world.api.status().online&&world.requests[0].url.startsWith('/events?id='));
    world.api.disconnect();
  }
  const inviteQuery='?key='+'a'.repeat(32);
  const privateRoom=client([200],inviteQuery,true,ipOrigin);
  assert(!privateRoom.api.worldAvailable()&&privateRoom.api.invite()===ipOrigin+'/'+inviteQuery);
  assert(!privateRoom.api.connect('https://8.8.4.4/'+inviteQuery).ok);
  const standalone=client([],'',false,ipOrigin);
  assert(!standalone.api.worldAvailable()&&!standalone.api.connect().ok);
  console.log('PASS  configured main world only, Lite, offline entry, page restore, backoff, opt-out, terminal errors');
}
test().catch(e=>{console.error(e);process.exitCode=1});
