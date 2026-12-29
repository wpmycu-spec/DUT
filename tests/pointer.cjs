// Simulate both pointer lock APIs, including late failures after the menu opens.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const script=fs.readFileSync(path.join(__dirname,'../src/pointer.js'),'utf8');
function mock(mode){
 const mouse={pointerType:'mouse',button:0},flags=new Set(),log=[],calls=[],moves=[];
 let can=true,timer=null,raw=true;
 const target=()=>({listeners:{},addEventListener(k,f){this.listeners[k]=f},send(k,properties={}){this.listeners[k]?.(properties)}});
 const document=target(),window=target(),canvas=target();
 Object.assign(document,{body:{classList:{remove(...cs){for(const c of cs)flags.delete(c)},add(c){flags.add(c)}}},
  exitPointerLock(){document.pointerLockElement=null;document.send('pointerlockchange')}});
 canvas.focus=()=>{};
 if(mode)canvas.requestPointerLock=(opt)=>{
  calls.push(opt?.unadjustedMovement===true);
  return mode(opt)
 };
 const context=vm.createContext({document,window,innerHeight:720,innerWidth:1024,abs:Math.abs,max:Math.max,
  setTimeout(f){timer=f;return 1},clearTimeout(){timer=null}});
 const view=vm.runInContext(script+'\ncreateMouseLook',context)(canvas,()=>can,(x,y)=>moves.push([x,y]),(...a)=>log.push(a),()=>raw);
 return {view,document,window,canvas,flags,log,calls,moves,context,
  grant(){document.pointerLockElement=canvas;document.send('pointerlockchange')},
  go(){canvas.send('pointerdown',mouse)},disallow(){can=false},defaultInput(){raw=false},expire(){timer?.()},
  step(x,y,target=canvas){document.send('mousemove',{target,clientX:x,clientY:y,movementX:x,movementY:y})}}
}
async function run(){
 {
  const f=mock(()=>undefined);
  let reads=0,w=1024;
  Object.defineProperties(f.context,{
   innerWidth:{get(){reads++;return w}},innerHeight:{get(){reads++;return 720}}
  });
  f.go();f.grant();
  for(let i=0;i<8000;i++)f.step(.125,-.25);
  f.step(850,1);
  assert.equal(f.moves.length,8000);
  assert.equal(reads,2,'measured viewport in high-rate mouse loop');
  assert.equal(f.moves.reduce((n,v)=>n+v[0],0),1000);
  w=1920;f.window.send('resize');f.step(850,1);
  assert.deepEqual(f.moves.at(-1),[850,1]);assert.equal(reads,4);
 }
 {
  const f=mock(opts=>opts?Promise.reject(Error('unsupported')):Promise.resolve());
  f.go();f.go();f.document.send('pointerlockerror');await Promise.resolve();
  f.document.send('pointerlockerror');assert.deepEqual(f.calls,[true,false]);
  assert.equal(f.view.active(),false);f.grant();assert.deepEqual(f.log,[[true,false]]);
  f.step(7,-11);f.step(Infinity,0);f.step(870,4);f.step(0,0);
  assert.deepEqual(f.moves,[[7,-11]]);
  let handled=false;
  f.document.send('keydown',{code:'Escape',stopImmediatePropagation(){handled=true}});
  f.step(3,4);assert.equal(f.moves.length,1);assert.ok(handled);
  assert.ok(!f.view.active()&&!f.flags.size)
 }
 {
  const f=mock(opts=>{if(opts)throw Error('legacy')});
  f.go();f.grant();assert.deepEqual(f.calls,[true,false]);assert.ok(f.flags.has('fps'));
  f.window.send('blur');assert.equal(f.view.locked(),false);f.defaultInput();
  f.go();f.document.send('pointerlockerror');assert.deepEqual(f.calls,[true,false,false]);
  assert.ok(f.flags.has('freelook'));f.canvas.send('pointerdown',{button:2,pointerType:'mouse'});
  assert.ok(!f.view.active())
 }
 {
  const f=mock();f.canvas.send('pointerdown',{button:0,pointerType:'touch'});
  assert.equal(f.view.active(),false);f.go();
  assert.ok(f.flags.has('freelook'));f.step(5,5);f.step(12,8);f.step(31,5,{});f.step(200,150);f.step(205,144);
  assert.deepEqual(f.moves,[[7,3],[5,-6]]);
  f.document.hidden=true;f.document.send('visibilitychange');assert.equal(f.view.active(),false)
 }
 {
  const f=mock(()=>Promise.reject(Error('permission')));f.go();f.view.release();await Promise.resolve();
  f.grant();assert.deepEqual(f.calls,[true]);assert.equal(f.view.active(),false);assert.ok(!f.flags.size)
 }
 {
  const f=mock(()=>Promise.reject(Error('permission')));f.go();
  await Promise.resolve();await Promise.resolve();f.document.send('pointerlockerror');
  assert.deepEqual(f.log,[[true,true]]);f.disallow();f.step(1,1);assert.equal(f.view.active(),false)
 }
 {
  const f=mock(()=>undefined);f.go();f.expire();assert.ok(f.flags.has('freelook'));f.grant();
  assert.deepEqual([...f.flags],['fps']);f.disallow();f.step(1,1);assert.equal(f.moves.length,0);assert.equal(f.view.active(),false)
 }
 {
  // A rapid Tab open/close can queue both pointerlockchange events until
  // after the new lock is granted. Both then report the same canvas.
  const f=mock(()=>Promise.resolve());
  f.document.exitPointerLock=()=>{f.document.pointerLockElement=null};
  f.go();f.grant();f.view.release();f.view.acquire();f.grant();
  const changes=f.log.length;
  f.document.send('pointerlockchange');
  assert.ok(f.view.locked());assert.equal(f.log.length,changes);
  f.view.release();f.view.acquire();
  f.document.send('pointerlockchange'); // earlier unlock before the new grant
  f.grant();assert.ok(f.view.locked());
  f.view.release();f.view.acquire();f.expire();
  f.document.send('pointerlockchange'); // delayed unlock after a fallback
  assert.ok(f.view.active()&&!f.view.locked())
 }
 console.log('PASS · 原始输入、拒绝回退、旧浏览器、超时与迟到授权、菜单、失焦和 Esc')
}
run().catch(e=>{console.error(e);process.exitCode=1});
