// Reproducible mobile lifecycle and interrupted-stream checks. No network,
// graphics, browser profile or wall-clock waits. Run with Node.js 18+.
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path'),vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const source=readFileSync(join(__dirname,'../src/network.js'),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));

function phone({query='',replies=[],sync=[],chat=204,act=200,legacy=false,header=null,time}={}){
  const location=new URL('http://127.0.0.1:19490/'+query);
  const events=[],posts=[],listeners=new Map(),timers=new Map(),storage=new Map();
  const who={name:'测试员',x:1,y:1,z:2,yaw:0,action:'walk',room:''};
  let now=0,wall=Date.now(),watch;
  const ctx=vm.createContext({
    URL,TextDecoder,TextEncoder,AbortController,ReadableStream,crypto:webcrypto,atob,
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
      return {status:200,headers:{get:key=>key==='X-Campus-Time'?header:'text/event-stream'},body:new ReadableStream({
        start(ctrl){
          s.close=()=>ctrl.close();
          s.push=line=>ctrl.enqueue(new TextEncoder().encode(line+'\n\n'));
          if(status==='pending')s.push(': keepalive');
          else if(legacy)s.push('data: '+JSON.stringify({players:[],time}));
          else s.push('data: '+JSON.stringify({welcome:{id:'mobileTest1',version:2,sync:100+events.length,packed:false,time}}));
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

function classmate(id,x=0){
  return {id,name:'同学',title:'',room:'',color:2,x,y:0,z:0,yaw:0,action:'walk'};
}
async function deliver(p,packet,ms=0){
  p.advance(ms);
  p.events.at(-1).push('data: '+JSON.stringify(packet));
  await tick();
}
const motion=(...move)=>({patch:2,players:[],gone:[],move});
const row=(slot,x,yaw=0,flags=1)=>[slot,x,0,0,yaw,flags];

test('independent pose intervals, shortest turns and exact landing on intermittent packets',async()=>{
  const p=phone();await p.connect();
  const a={...classmate('studentA'),yaw:3.1},b=classmate('studentB');
  await deliver(p,{players:[b,a]});
  const peers=p.net.peers(),[second,first]=peers;
  await deliver(p,motion(row(1,1000)),60);
  await deliver(p,motion(row(0,1000,-3100)),65);
  p.net.update(p.who,.0625);
  assert.equal(first.x,.5);
  assert(Math.abs(first.yaw-Math.PI)<1e-9);
  assert(second.x>.5);
  await deliver(p,motion(row(0,1000,-3100,2)),30);
  p.net.update(p.who,.0625);
  assert.equal(first.x,1);assert.equal(first.yaw,-3.1);assert.equal(first.action,'run');
  assert.equal(second.x,1);assert.equal(p.net.peers(),peers);
  await deliver(p,{patch:1,players:[],gone:[],move:[[a.id,44,0,0,0,'idle',false]]},125);
  assert.equal(first.x,44);
  p.net.disconnect();
});

test('a steady walking turn survives uneven delivery without coasting past a stop',async()=>{
  for(const [ms,jitter] of [[100,0],[125,0],[100,20],[125,20]]){
    const p=phone();await p.connect();
    await deliver(p,{players:[{...classmate('studentA'),yaw:3.1}]});
    const [v]=p.net.peers();
    // 4 m/s, 1 rad/s at 60 fps. Alternate early/late arrivals and cross ±π.
    let index=1,last=0,x=0,yaw=3100,frames=0,error=0,turn=0,lag=0;
    for(let f=1;f<=180;f++){
      const t=f*1000/60,emit=index*ms,arrival=emit+(index%2?jitter:-jitter);
      if(arrival<=t){
        const theta=3.1+emit*.001;
        x=4*emit;yaw=Math.round(1000*Math.atan2(Math.sin(theta),Math.cos(theta)));
        await deliver(p,motion(row(0,x,yaw)),arrival-last);
        last=arrival;index++;
      }
      const before=v.x,heading=v.yaw;
      p.net.update(p.who,1/60);
      assert(v.x>=before&&v.x<=x/1000+1e-9);
      if(f>60){
        const a=v.yaw-heading;
        error+=((v.x-before)*15-1)**2;
        turn+=(Math.atan2(Math.sin(a),Math.cos(a))*60-1)**2;
        lag=Math.max(lag,t-v.x*250);frames++;
      }
    }
    const limit=jitter ? .30 : .06;
    assert(Math.sqrt(error/frames)<limit&&Math.sqrt(turn/frames)<limit,ms+' ms ±'+jitter);
    assert(lag<=ms+jitter+10);
    await deliver(p,motion(row(0,x,yaw,0)),ms);
    assert.equal(v.action,'idle');
    p.net.update(p.who,.165);
    for(let i=0;i<30;i++)p.net.update(p.who,.1);
    assert.equal(v.x,x/1000);assert.equal(v.yaw,yaw/1000);
    p.net.disconnect();
  }
});

test('an interrupted blend cannot move a departed, teleported or replacement actor',async()=>{
  const p=phone();await p.connect();
  const a=classmate('studentA'),b=classmate('studentB'),c=classmate('studentC');
  await deliver(p,{players:[c,b,a]});
  const [third,second,first]=p.net.peers();
  await deliver(p,motion(row(0,1000),row(1,2000),row(2,3000)),125);
  p.net.update(p.who,.03125);
  assert.deepEqual([first.x,second.x,third.x],[.25,.5,.75]);
  await deliver(p,{...motion(),gone:[b.id],players:[{...c,room:'read',x:5000}]});
  // Duplicate rows must use only the final target. A transient teleport
  // must not cancel a blend or disturb the time of the next sample.
  await deliver(p,motion(row(0,99000),row(0,1000)));
  p.net.update(p.who,.03125);
  assert.deepEqual([first.x,second.x,third.x],[.5,.5,5000]);
  await deliver(p,{...motion(),players:[{...b,x:4}]});
  const replacement=p.net.peers().find(o=>o.id===b.id);
  assert.notEqual(replacement,second);
  await deliver(p,motion(row(0,80000),row(1,6000),row(2,5002000)),125);
  p.net.update(p.who,.0625);
  assert.deepEqual([first.x,second.x,replacement.x,third.x],[80,.5,5,5001]);
  await p.event('offline');await p.event('online');
  p.net.update(p.who,.2);
  assert.deepEqual([replacement.x,third.x],[5,5001]);
  assert.equal(p.net.peers().length,0);
  p.net.disconnect();
});

test('only acknowledged public fields can be reused for a compact upload',async()=>{
  const p=phone({sync:[204,423,204]});
  Object.assign(p.who,{name:' 同学<甲> ',title:'',look:0x7fffff,x:5000,room:'read',
                       action:'sit',studying:true,motto:'好好学习',privateValue:'never share'});
  await p.connect();
  const last=()=>JSON.parse(p.sent('/sync').at(-1).body);
  const move=async patch=>{
    Object.assign(p.who,patch);
    p.advance(125);p.net.update(p.who,.125);await tick();
  };
  assert.equal(last().name,'同学甲');assert(!('privateValue' in last()));
  await move({name:'同学甲',x:5000.0001,privateValue:'still private'});
  assert.equal(p.sent('/sync').length,1);
  await move({x:5000.001});assert.deepEqual(last(),[5000.001,1,2,0]);
  // A refused upload never establishes a baseline.
  await move({x:5000.002});assert.equal(last().x,5000.002);
  await move({x:5000.003});assert.deepEqual(last(),[5000.003,1,2,0]);
  await move({look:0x3fffff});assert.equal(last().look,0x3fffff);
  await move({studying:false});assert.equal(last().studying,false);
  await move({motto:'明天见'});assert.equal(last().motto,'明天见');
  assert(!('privateValue' in last()));
  p.net.disconnect();
});

test('mixed roster patches use the previous sorted IDs and invalidate them before packed movement',async()=>{
  const p=phone();await p.connect();
  const a=classmate('studentA'),b=classmate('studentB'),c=classmate('studentC');
  await deliver(p,{players:[b,a]});
  await deliver(p,motion(row(1,11000)),125);
  await deliver(p,{...motion(row(1,23000)),gone:[a.id],players:[c]},125);
  const [second,third]=p.net.peers();
  assert.equal(second.id,b.id);assert.equal(second.x,23);assert.equal(third.id,c.id);
  const bytes=Buffer.alloc(13);
  bytes[0]=0;bytes.writeIntBE(-31000,1,3);bytes[12]=2;
  await deliver(p,{m:bytes.toString('base64')},125);
  assert.equal(second.x,-31);assert.equal(second.action,'run');assert.equal(third.x,0);
  await deliver(p,{players:[c,a]},125);
  await deliver(p,motion(row(0,21000)),125);
  assert.equal(p.net.peers().find(v=>v.id===a.id).x,21);
  assert.equal(third.x,0);
  await deliver(p,{...motion(),players:[{...a,name:'新昵称',room:'read',x:5000}]},125);
  const person=p.net.peers().find(v=>v.id===a.id);
  assert.equal(person.name,'新昵称');assert.equal(person.x,5000);
  await deliver(p,motion(row(0,5000000,0,24)),125);
  assert(person.studying);assert.equal(person.action,'sit');
  // An out-of-room coordinate must never reach a view. Keep the wire slot
  // available for recovery when the next sample is valid again.
  await deliver(p,motion(row(0,0)),125);
  assert.equal(p.net.peers().length,1);assert.equal(p.net.peers()[0],third);
  await deliver(p,motion(row(0,5001000)),125);
  assert.equal(p.net.peers().find(v=>v.id===a.id).x,5001);
  assert(p.net.status().online);p.net.disconnect();
});

test('movement never admits missing identities, invalid actions or non-numeric positions',async()=>{
  for(const move of [row(2,9000),row(0,9000,0,15),row(0,9000,0,33)]){
    const p=phone();await p.connect();
    await deliver(p,{players:[classmate('studentA'),{...classmate('studentB'),name:'<bad>'}]});
    assert.equal(p.net.peers().length,1);
    await deliver(p,motion(move),125);
    assert.equal(p.net.status().state,'retrying');assert.equal(p.net.peers().length,0);
    p.net.disconnect();
  }
  const p=phone();await p.connect();
  for(const x of ['NaN','1000',null,false,1.25]){
    await deliver(p,{players:[classmate('studentA')]});
    await deliver(p,motion(row(0,x)),125);
    assert.equal(p.net.peers().length,0);
    assert(p.net.status().online);
  }
  await deliver(p,{players:[{...classmate('studentA'),name:'<bad>'},classmate('studentB')]});
  await deliver(p,motion(row(0,31000)),125);
  const [b]=p.net.peers();
  assert.equal(b.id,'studentB');assert.equal(b.x,0);
  await deliver(p,motion(row(1,17000)),125);
  assert.equal(b.x,17);
  assert.equal(p.net.peers().length,1);
  p.net.disconnect();
});

test('world seconds and LAN milliseconds advance without the device wall clock',async()=>{
  const t=1661234567.25;
  for(const legacy of [false,true]){
    const p=phone({query:'?key=123456',legacy,header:String(t*1000),time:legacy?(t-7200)*1000:t});
    await p.connect();
    assert(p.net.hasClock());
    assert.equal(p.net.now(),t);
    p.advance(3600000,true);
    p.advance(1750);
    assert.equal(p.net.now(),t+1.75);
    p.net.disconnect();
    assert(!p.net.hasClock());
  }
  const old=phone({query:'?key=123456',legacy:true,time:(t-86400)*1000});
  await old.connect();
  assert(!old.net.hasClock(),'do not use the cached roster');
  for(const time of ['bad',null,-1,77,1e18]){
    old.events[0].push('data: '+JSON.stringify({players:[],time}));
    await tick();
    assert(!old.net.hasClock());
  }
  old.events[0].push('data: '+JSON.stringify({players:[],time:t*1000}));
  await tick();
  assert.equal(old.net.now(),t);
  old.net.disconnect();
});
