// Advance the audio clock over several tracks without rendering a campus or
// waiting for four minutes. The browser suite also checks the actual PCM.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const score=fs.readFileSync(path.join(__dirname,'../src/score.js'),'utf8');
const timers=new Set();
const {walkMiniature,createWalkPlayer}=Function('setInterval','clearInterval',score+
  '\nreturn {walkMiniature,createWalkPlayer}')(fn=>{timers.add(fn);return fn},fn=>timers.delete(fn));
const pieces=[null,walkMiniature(1),walkMiniature(2)];
for(const {notes,length} of pieces.slice(1)){
  assert(length>70&&length<100);
  assert(notes.length>160);
  let last=-1;
  for(const [at,part,key,level,seconds,pan] of notes){
    assert(last<=at&&at<length&&key>=28&&key<100&&level>0&&level<.7);
    assert(seconds>0&&seconds<5&&Math.abs(pan)<=1&&part);
    last=at;
  }
}
function testClock(fail=false){
  const events=[],sources=[];
  let requests=0;
  const ctx={currentTime:0,createGain:()=>({connect(){},disconnect(){},gain:{
    setValueAtTime(){},linearRampToValueAtTime(){}
  }}),async decodeAudioData(){
    requests++;
    if(fail)throw Error('unsupported');
    return {duration:84};
  },createBufferSource(){
    const src={connect(){},disconnect(){},start(at){events.push([at,0]);sources.push(this)},
      stop(){this.stopped=true;this.onended()}};
    return src;
  }};
  const play=(_,note,origin)=>events.push([origin+note[0],note[1]]);
  const player=createWalkPlayer(ctx,{},play,1,'data:audio/mpeg;base64,AAA=');
  async function to(end){
    while(ctx.currentTime<end){
      ctx.currentTime+=.315;
      for(const timer of timers)timer();
      await Promise.resolve();
    }
  }
  return {player,events,to,sources,requests:()=>requests};
}

// Drive UI turns independently of the audio clock. A cold instrument must
// yield even on a fast test machine, so advance the slice clock explicitly.
function coldStart(){
  const turns=[],ports=new Set();
  class Channel{
    constructor(){
      const input=this.port1={close(){ports.delete(input)}};
      const output=this.port2={close(){ports.delete(output)},postMessage(){
        turns.push(()=>{if(ports.has(input))input.onmessage()});
      }};
      ports.add(input);ports.add(output);
    }
  }
  function drain(){
    let n=0;
    while(turns.length){assert(++n<2000,'idle sample task kept posting messages');turns.shift()()}
    assert.equal(ports.size,0);
  }
  function node(){
    const el={connect(){},disconnect(){},stop(){}};
    for(const id of 'gain frequency Q threshold knee ratio attack release pan playbackRate'.split(' '))
      el[id]={setValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){},setTargetAtTime(){}};
    return el;
  }
  let active,clock=0;
  class Context{
    constructor(){
      active=this;
      this.currentTime=0;this.state='running';this.sampleRate=44100;
      this.starts=[];this.buffers=[];
      this.createGain=this.createBiquadFilter=this.createDynamicsCompressor=this.createStereoPanner=this.createConvolver=node;
    }
    createBuffer(ch,length,rate){
      const pcm=Array.from({length:ch},()=>new Float32Array(length));
      this.buffers.push(...pcm);
      return {duration:length/rate,getChannelData:i=>pcm[i]};
    }
    createBufferSource(){
      const src=node();
      src.start=(at,offset)=>{
        assert(src.buffer,'started an unfinished sample');
        this.starts.push({at,offset,loop:!!src.loop,rate:src.playbackRate.value});
      };
      return src;
    }
    suspend(){this.state='suspended'}
    resume(){this.state='running'}
    close(){this.state='closed'}
  }
  const env={AudioContext:Context,addEventListener(){},removeEventListener(){}};
  const audio=fs.readFileSync(path.join(__dirname,'../src/audio.js'),'utf8');
  const {createEntryScore,createAmbience}=Function('MessageChannel','performance','window','document',
    'setTimeout','setInterval','clearInterval','fountainShow','qingyunPool',
    score+'\n'+audio+'\nreturn {createEntryScore,createAmbience}')(Channel,{now:()=>clock+=.6},env,env,
    fn=>fn(),fn=>{timers.add(fn);return fn},fn=>timers.delete(fn),{x:100,z:0},{x:300,z:0});
  for(const track of [1,2]){
    const ctx=new Context(),player=createEntryScore(ctx,{}).walk({},track);
    player.enable(true);
    assert.equal(ctx.buffers.length,0,'synthesized on the first frame');
    turns.shift()();
    assert(!ctx.starts.length&&turns.length,'completed all samples in one UI task');
    player.enable(false);drain();
    assert.equal(ctx.starts.length,0,'a cancelled track started playing');
    player.enable(true);drain();player.stop();
    const offline=new Context();offline.startRendering=()=>{};
    const reference=createEntryScore(offline,{}).walk({},track);
    reference.enable(true);reference.stop();
    assert(ctx.starts.length>=5);
    assert.deepEqual(ctx.starts,offline.starts);
    assert.equal(ctx.buffers.length,offline.buffers.length);
    ctx.buffers.forEach((pcm,i)=>assert(Buffer.from(pcm.buffer).equals(Buffer.from(offline.buffers[i].buffer))));
  }
  const graph=createAmbience();
  assert(graph.enable(true));graph.opening();
  assert.equal(active.buffers.length,0,'built wind or room on the title click');
  turns.shift()();graph.pause(true);drain();
  assert.equal(timers.size,0);assert.equal(active.starts.length,0);
  graph.pause(false);active.currentTime=.15;drain();
  assert.equal(active.starts.filter(s=>s.loop).length,6);
  assert(!active.starts[0].loop&&active.starts[0].offset===0&&active.starts[0].at>=.15,'lost the cold attack');
  graph.land(true);graph.update({walkMusic:true,season:3});
  assert(turns.length,'missing winter work');
  const before=active.starts.length;
  graph.enable(false);drain();
  assert.equal(active.starts.length,before);assert.equal(timers.size,0);
  console.log('PASS cold title, spring and winter, matching PCM, suspend, cancel and clean ports');
}
// A nearby pair can start a conversation automatically. Muting interaction
// sound in the book must not depend on a new animation frame.
function catMix(){
  const source=id=>fs.readFileSync(path.join(__dirname,'../src',id+'.js'),'utf8'),ui=source('ui');
  const call=source('catcalling')+'\n'+ui.slice(ui.indexOf('function updateAudioMix('),ui.indexOf('function unlockAudio('))+
    ui.slice(ui.indexOf('function freeWalkMusic('),ui.indexOf('function ringBell('));
  const profile={audio:true,volFX:91,volWorld:86,volVoice:90,volMusic:70,walkMusic:true};
  const env={profile,activeScene:'walk',audioUp:true,panelKey:'',mode:null,indoor:'',creator:null,
    inConcert:false,concert:null,voiceNow:null,nowChatting:false,modulesUI:{},B:{},night:0,season:3,elapsed:10,
    walker:{x:-490,y:0,z:-283.55},hypot:Math.hypot,sat:t=>Math.min(1,Math.max(0,t)),
    abs:Math.abs,floorAt:()=>0,dist2:(x,z,a,b)=>(x-a)**2+(z-b)**2,
    cats:{loc:i=>spots[i].slice(2,4),duet:()=>({ax:-327.85,az:-355.7})},CAMPUS_VOICE:{},
    Audio:class{play(){return Promise.resolve()}pause(){}removeAttribute(){}},
    soundscape:{hush(){},mixVolume(){},update(m){env.mix=m}}};
  const vm=require('node:vm'),content=source('content');
  const spots=vm.runInNewContext(content.slice(content.indexOf('const kittens='),content.indexOf('function makeCats('))+'\nkittens');
  vm.runInNewContext(call+'\nthis.current=()=>calling;this.pair=()=>{callPair(quarrels.find(q=>q.i===15));return calling.audio}',env);
  const dining=spots.filter(c=>c[4]==='five');
  assert(dining.length>=2);
  for(const spot of dining){
    [env.walker.x,env.walker.z]=spot.slice(2,4);
    env.updateDebate(.02);
    assert.equal(env.current(),null,'no animation or quarrel audio at the fifth dining hall')
  }
  Object.assign(env.walker,{x:-327.85,z:-353.36});
  env.updateDebate(.02);
  const audio=env.current().audio;
  assert(audio&&env.current().row.i===15&&!env.mode,'the lakeside pair starts without interaction');
  env.tickSounds();assert(!env.mix.walkMusic);
  env.panelKey='settings';profile.volFX=0;env.updateAudioMix();
  assert.equal(audio.volume,0);
  env.tickSounds();assert(!env.mix.walkMusic,'a menu must still be quiet');
  env.panelKey='';env.tickSounds();
  assert(env.mix.walkMusic&&env.freeWalkMusic()&&env.mix.fountainClock===env.elapsed);
  profile.volFX=60;env.updateAudioMix();env.tickSounds();
  assert(audio.volume>0&&!env.mix.walkMusic);
  audio.paused=true;env.tickSounds();assert(env.mix.walkMusic);
  profile.audio=false;env.updateAudioMix();assert.equal(audio.volume,0);
  assert.equal(env.pair(),null);
  profile.audio=true;env.updateAudioMix();env.tickSounds();
  assert(env.mix.walkMusic,'an encounter started under master mute has no recording');
  profile.volFX=0;env.pair();env.tickSounds();
  assert(env.mix.walkMusic,'silent cats should not suppress music');
  env.walker.x+=15;env.updateDebate(.02);
  assert.equal(env.current(),null);
  console.log('PASS ordinary fifth-hall cats, automatic lakeside pair, audio levels and distance cleanup');
}
async function test(){
  catMix();
  coldStart();
  for(const fail of [false,true]){
    const {player,to,sources,requests,events}=testClock(fail);
    assert.equal(timers.size,0);
    player.enable(true);player.enable(true);
    assert.equal(timers.size,1);
    const count=pieces[1].notes.length+pieces[2].notes.length;
    await to(151);
    assert.equal(requests(),0,'decoded the MP3 before it was needed');
    await to(164);
    assert.equal(requests(),1);
    assert.equal(sources.length,fail?0:1);
    const notes=events.filter(e=>e[1]!==0);
    assert.deepEqual(notes.slice(0,count).map(e=>e[1]),pieces.slice(1).flatMap(p=>p.notes.map(n=>n[1])));
    if(!fail){
      assert.equal(notes.length,count);
      assert(Math.abs(events.at(-1)[0]-159.382)<.01);
      await to(247);
    }
    assert(events.length>count+1,'playlist did not wrap');
    player.enable(false);
    const n=events.length;
    await to(301);
    assert.equal(events.length,n,'queued notes under a silent menu');
    player.enable(true);
    await to(303);
    assert(events.length>n&&events[n][0]>=297,'replayed notes from before the menu');
    player.stop();
    assert.equal(timers.size,0);
    assert(sources.every(s=>s.stopped));
  }
  console.log('PASS outdoor scores, deferred decode, fades, repeat, mute, cleanup and unsupported MP3');
}
test().catch(error=>{console.error(error);process.exitCode=1});
