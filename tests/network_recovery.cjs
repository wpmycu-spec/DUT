// Reproducible mobile lifecycle and interrupted-stream checks. No network,
// graphics, browser profile or wall-clock waits. Run with Node.js 18+.
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path'),vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const source=readFileSync(join(__dirname,'../src/network.js'),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));

function phone({query='',replies=[],sync=[],chat=204,act=200,legacy=false}={}){
  const location=new URL('http://127.0.0.1:19490/'+query);
  const events=[],posts=[],listeners=new Map(),timers=new Map(),storage=new Map();
  const who={name:'测试员',x:1,y:1,z:2,yaw:0,action:'walk',room:''};
  let now=0,wall=Date.now(),watch;
  const ctx=vm.createContext({
    URL,TextDecoder,TextEncoder,AbortController,ReadableStream,crypto:webcrypto,
    performance:{now:()=>now},Date:class extends Date{static now(){return wall}},
    location,navigator:{onLine:true},
    document:{hidden:false,querySelector:q=>legacy?null:{content:q.includes('campus-world')?location.origin+'/':'2'}},
    localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},
    addEventListener:(name,fn)=>listeners.set(name,fn),
    removeEventListener:(name,fn)=>{if(listeners.get(name)===fn)listeners.delete(name)},
    setInterval:fn=>watch=fn,clearInterval:()=>{watch=null},
    setTimeout:(fn,ms)=>{timers.set(fn,ms);return fn},clearTimeout:fn=>timers.delete(fn),
    async fetch(url,options){
      assert.equal(options.mode,'same-origin');
      const path=url.split('?')[0];
      if(path!=='/events'){
        posts.push({path,options});
        return {status:path==='/chat'?chat:path==='/act'?act:path==='/sync'?sync.shift()??204:204};
      }
      const s={url,options},status=replies.shift()??200;
      events.push(s);
      if(typeof status==='number'&&status!==200)return {status};
      return {status:200,headers:{get:()=> 'text/event-stream'},body:new ReadableStream({
        start(ctrl){
          s.close=()=>ctrl.close();
          s.push=line=>ctrl.enqueue(new TextEncoder().encode(line+'\n\n'));
          if(status==='pending')s.push(': keepalive');
          else if(legacy)s.push('data: {"players":[]}');
          else s.push('data: '+JSON.stringify({welcome:{id:'mobileTest1',version:2,sync:100+events.length}}));
        }
      })};
    }
  });
  ctx.window=ctx;
  const net=vm.runInContext(source+'\ncreateCampusNetwork()',ctx);
  function timer(ms){return Array.from(timers.keys()).find(fn=>timers.get(fn)===ms)}
  return {net,events,who,posts,timer,timers,ctx,
    sent:path=>posts.filter(p=>p.path===path).map(p=>p.options),
    connect:async()=>{net.update(who,0);assert(net.connect().ok);await tick()},
    advance(ms,sleep=false){wall+=ms;if(!sleep)now+=ms},
    check:async()=>{watch?.();await tick()},
    fire:async ms=>{const fn=timer(ms);assert.ok(fn,'Expected timer '+ms);timers.delete(fn);fn();await tick()},
    event:async type=>{
      if(type==='online'||type==='offline')ctx.navigator.onLine=type==='online';
      if(type==='visible'||type==='hidden'){ctx.document.hidden=type==='hidden';type='visibilitychange'}
      listeners.get(type)?.({type,persisted:true});await tick();
    }
  }
}

test('sleep can pause both JS timers and performance.now, but a brief switch keeps the stream',async()=>{
  const p=phone({query:'?lite=1'});
  await p.connect();
  await p.event('hidden');p.advance(3500,true);await p.event('visible');
  assert.equal(p.events.length,1);
  await p.event('hidden');p.advance(45000,true);p.who.x=36;p.net.update(p.who,.1);
  await p.event('visible');await p.event('online');await p.event('pageshow');
  assert.equal(p.events.length,2);
  const [first,second]=p.events;
  assert(first.options.signal.aborted&&!second.options.signal.aborted);
  assert.equal(first.url,second.url);
  for(const k of ['X-Campus-Account','X-Campus-Session'])assert.equal(first.options.headers[k],second.options.headers[k]);
  assert.equal(p.sent('/sync').length,2);
  assert.equal(JSON.parse(p.sent('/sync')[1].body).x,36);
  assert.equal(p.sent('/sync')[1].headers['X-Campus-Sync'],'102');
  p.net.disconnect();
});

test('missed online notification, freeze without resume, BFCache, explicit opt-out',async()=>{
  const p=phone();await p.connect();
  await p.event('offline');await p.check();
  assert.equal(p.events.length,1);
  p.ctx.navigator.onLine=true;await p.check();await p.check();
  assert.equal(p.events.length,2);
  await p.event('hidden');await p.event('freeze');await p.event('visible');
  assert.equal(p.events.length,3);
  await p.event('pagehide');await p.check();await p.event('online');
  assert.equal(p.events.length,3);
  await p.event('pageshow');await p.event('resume');
  assert.equal(p.events.length,4);
  await p.event('offline');p.net.disconnect();await p.event('online');await p.check();
  assert.equal(p.events.length,4);
  assert.equal(p.net.status().state,'offline');
});

test('a late visible event never reopens a page already restored by pageshow',async()=>{
  const p=phone();await p.connect();
  await p.event('hidden');await p.event('pagehide');p.advance(35000,true);
  p.ctx.document.hidden=false;
  await p.event('pageshow');await p.event('visible');
  assert.equal(p.events.length,2);assert.equal(p.sent('/sync').length,2);
  assert.equal(p.sent('/leave').length,1);
  p.net.disconnect();
});

test('a queued retry cannot replace a live stream or leave the current session',async()=>{
  const p=phone({replies:[503,200,'pending',200]});await p.connect();
  const old=p.timer(700);assert(old);
  await p.event('offline');await p.event('online');old();await tick();
  assert.equal(p.events.length,2);assert(p.net.status().online);
  await p.event('offline');await p.event('online');
  assert.equal(p.events.length,3);
  await p.event('pagehide');await p.event('pageshow');
  assert(p.net.status().online);
  assert(!p.sent('/leave').some(req=>!req.headers['X-Campus-Sync']));
  p.events[2].push('data: {"welcome":{"id":"anotherUser","version":2,"sync":999}}');
  await tick();
  assert.equal(p.net.status().id,'mobileTest1');
  p.net.disconnect();
  assert.equal(p.sent('/leave').at(-1).headers['X-Campus-Sync'],'104');
  assert.equal(p.timers.size,0);
});

test('private invitation needs actual admission, legacy room accepts its first roster',async()=>{
  for(const legacy of [false,true]){
    const p=phone({query:'?key=123456',replies:['pending',200],legacy});await p.connect();
    for(let i=0;i<3;i++){
      p.advance(6000);p.events[0].push(': transport');await tick();await p.check()
    }
    await p.fire(200);await p.fire(700);
    assert.equal(p.events.length,2);assert(p.net.status().online);
    p.advance(16000);p.events[1].push(': transport');await tick();await p.check();
    assert.equal(p.timers.size,0);assert(p.net.status().online);
    p.net.disconnect();
  }
});

test('a v2 invitation never uploads a pose when the replacement stream lacks its welcome',async()=>{
  const p=phone({query:'?key=123456',replies:[200,'pending']});await p.connect();
  p.events[0].close();await tick();await p.fire(700);
  p.events[1].push('data: {"players":[]}');await tick();
  assert.equal(p.sent('/sync').length,1);
  assert.equal(p.net.status().state,'error');
  assert.equal(p.timers.size,0);
});

test('a short gateway outage at a v2 invitation does not imply a full legacy room',async()=>{
  const p=phone({query:'?key=123456',replies:[503,200]});await p.connect();
  assert.equal(p.net.status().state,'retrying');
  await p.fire(700);assert(p.net.status().online);p.net.disconnect();
  const classic=phone({query:'?key=123456',replies:[503],legacy:true});await classic.connect();
  assert.equal(classic.net.status().state,'error');assert.equal(classic.timers.size,0);
});

test('a stale chat or action never replays, and a short account conflict rechecks once',async()=>{
  for(const command of ['/chat','/act']){
    const p=phone({replies:[200,409,200],chat:409,act:409});await p.connect();
    if(command==='/chat')assert(p.net.say('打招呼').ok);
    else assert(!(await p.net.act('friend',{})).ok);
    await tick();assert.equal(p.net.status().state,'retrying');
    await p.fire(700);await p.fire(900);
    assert(p.net.status().online&&!p.net.status().guest);assert.equal(p.sent(command).length,1);
    p.net.disconnect();
  }
  const p=phone({replies:[200,409,409]});await p.connect();
  p.events[0].close();await tick();await p.fire(700);await p.fire(900);
  assert.equal(p.net.status().state,'error');assert(!p.net.status().canJoinGuest);
  assert.equal(p.timers.size,0);
});

test('throttled poses coalesce until the next full acknowledgement',async()=>{
  const p=phone({sync:[429,429,204]});await p.connect();
  for(let i=1;i<=24;i++){
    p.advance(125);p.who.x=i;p.net.update(p.who,.125);await tick();
  }
  const sent=p.sent('/sync');
  assert.equal(JSON.parse(sent[1].body).x,4);
  assert.equal(JSON.parse(sent[2].body).x,12);
  assert.equal(sent[2].headers['X-Campus-Sync'],'101');
  assert.equal(sent[3].headers['X-Campus-Sync'],'102');
  assert(p.net.status().online);
  p.net.disconnect();
});
