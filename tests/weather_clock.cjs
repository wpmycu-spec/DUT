// Exercise the real lighting, fog and moving sky without a browser or timers.
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path');
const read=name=>readFileSync(join(__dirname,'../src',name+'.js'),'utf8');
const T=require('../assets/three.min.js'),map=require('../assets/world.json');
const shader=read('shading');
const part=(a,b)=>shader.slice(shader.indexOf(a),shader.indexOf(b,shader.indexOf(a)));
const build=Function('THREE','WORLD',[
 read('core'),
 'const thinDevice=false,grain=null,terrainMaterial={defines:{}};let mirrorTime=0,shadowPreset=0;',
 part('let quality=','function makeNoise('),part("reg('uFacePalette'","reg('uDormSun'"),
 part("reg('uCloud'",'async function prepareSky('),
 part('const daylight=','const terrainLevelGL='),read('weather'),
 `const w=campusWeather;
 let time=0,paused=false;
 function set(s,p,sky){season=s;setLighting(p);w.roam(sky)}
 set(3,2,{skyTime:'auto',skyHour:18.62});
 const swatch=()=>lightKeys.flatMap(key=>uniforms[key].value.toArray());
 return {w,set,swatch,get deck(){return cloudDeck.toArray()},
   fixed(s,slot){season=s;setLighting(0,slot);return swatch()},join(t){time=t;w.joinWorld(()=>time,()=>paused)},
   pause(v){paused=v},get season(){return season},get lights(){return lightingRevision},
   sample(t,delta=0){
    elapsed+=delta;time=t;w.update(delta);cloudDrift(w.skySeconds());
    const read=k=>uniforms[k].value.toArray();
    return {season,period:w.period,slot:w.sunSlot,icon:w.icon,clock:w.timeText(),...w.capture(),
     light:read('uDirect'),sun:read('uSun'),flow:read('uFlow'),deck:read('uCloudDeck'),cloud:uniforms.uSkyTime.value,
     ground:!!terrainMaterial.defines.WINTER_GROUND,mask:read('uWeather'),wet:uniforms.uWet.value,haze:scene.fog.density,
     turn:uniforms.uSeasonTurn.value,growth:read('uGrowth'),fill:read('uSkyFill'),bounce:hemi.intensity,
     mist:uniforms.uMorningMist.value,fog:uniforms.uFogDensity.value,
     fade:w.fade,night}
   }}`].join('\n'));
const make=()=>build(T,map);
const day=1440,year=4*day,epoch=Math.ceil(1700000000/(year*2))*year*2;
const seconds=h=>(h-4)*60+24/Math.sqrt(3)*(Math.sin((h-6)*Math.PI/6)+Math.sqrt(3)/2);
test('24-minute day, longer dawn and dusk, uniform real-time ceremonies',()=>{
 const local=make(),host=make();
 assert.equal(local.w.dayMinutes,24);
 local.set(0,0,{skyTime:'auto',skyHour:4});host.join(epoch);
 let last=0;
 for(const [t,h] of [[0,4],[132,6],[264,8],[492,12],[720,16],[852,18],[984,20],[1212,0],[1440,4]]){
  for(const s of [local.sample(0,t-last),host.sample(epoch+t)]){
   assert(Math.abs(s.skyHour-h)<1e-8,'bad hour '+t+' -> '+s.skyHour)
  }
  last=t
 }
 for(const h of [6,18]){
  local.set(1,0,{skyTime:'auto',skyHour:h});
  for(const step of [11,3,24,3,11]){
   const before=local.w.secondsSince(h);local.w.update(step);
   assert(Math.abs(local.w.secondsSince(h)-before-step)<1e-8)
  }
 }
 const world=make();world.join(epoch);
 let prev=4,rate=0;
 for(let i=1;i<=day*4;i++){
  const value=world.sample(epoch+i/4).skyHour;
  const speed=(value-prev+(value<prev?24:0))*4;
  assert(speed>1/68&&speed<1/52);
  if(rate)assert(Math.abs(rate-speed)<.00001,'clock discontinuity');
  rate=speed;prev=value
 }
});

test('saved school hours and the moving clock share the twelve seasonal light cues',()=>{
 const scene=make();
 for(const [slot,h] of [[1,7.6],[2,12.15],[3,14.65]]){
  const swatches=[];
  for(let season=0;season<4;season++){
   const expected=scene.fixed(season,slot);
   assert.equal(expected.length,18);
   const palette=t=>{
    scene.set(season,0,{skyTime:'auto',skyHour:t,weatherPhase:.12});
    return scene.swatch()
   };
   const current=palette(h);
   assert(current.every((c,i)=>c>=0&&c<=1&&Math.abs(c-expected[i])<1e-8));
   for(const other of swatches){
    // A blue or amber tint on a single material is insufficient.
    assert(current.slice(0,6).some((c,i)=>Math.abs(c-other[i])>.026),'same sky');
    assert(current.slice(9).some((c,i)=>Math.abs(c-other[i+9])>.026),'same ambient light');
   }
   swatches.push(current);
   for(const t of [h-.001,h+.001])
    assert(palette(t).every((c,i)=>Math.abs(c-current[i])<.0001),'visible jump at '+h);
  }
 }
});

test('old single-player presets start moving, while film and festival clocks remain fixed',()=>{
 const a=make();
 for(const [p,h] of [10,16.65,18.38,21].entries()){
  a.set(2,p,{skyTime:'fixed',weather:'snow',autoSeason:false,skyHour:1});
  const s=a.sample(0,seconds(h+1)-seconds(h));
  assert(s.autoSeason&&s.weather==='auto'&&s.skyTime==='auto');
  assert(Math.abs(s.skyHour-h-1)<1e-10);
  a.w.restore({skyTime:'fixed',weather:'clear'});
  const frozen=a.w.capture();
  a.w.update(1900);
  assert.deepEqual(a.w.capture(),frozen)
 }
 for(const [skyTime,h] of [['sunrise',6],['sunset',18],['auto',5.12]]){
  a.set(1,0,{skyTime,skyHour:5.12,weatherPhase:.37});
  assert.equal(a.w.hour,h);
  assert.equal(a.w.capture().weatherPhase,.37)
 }
});
test('each moving sky has its own projection and fixed photos reset it before the first render',()=>{
 const a=make(),decks=[];
 for(let s=0;s<4;s++){
  a.set(s,0,{skyTime:'auto',skyHour:12.15,weatherPhase:.08});
  const now=a.sample(0).deck;
  for(const prev of decks)assert(now.some((v,i)=>Math.abs(v-prev[i])>.1));
  decks.push(now);
  a.fixed(s,2);
  assert(a.deck.every(v=>v===0))
 }
});
test('a suspended laptop and a late arrival draw the same four seasons, clouds and lamps',()=>{
 const a=make(),b=make();
 b.set(1,1,{skyTime:'sunset',weatherPhase:.81});
 a.join(epoch-80);b.join(epoch);
 const initial=a.lights;
 for(let i=0;i<=year;i+=.5){
  const t=epoch+i;
  const x=a.sample(t,.034);
  if(i%45===0||i%day===0||i%day===day-1)assert.deepEqual(x,b.sample(t,1200));
  assert.equal(x.season,Math.floor(i/day)%4);
  assert.equal(x.ground,x.season===3);
  const stamped=x.skyHour<4?x.skyHour+24:x.skyHour;
  assert(Math.abs(seconds(stamped)-i%day)<1e-7);
  assert.equal(x.clock,Math.floor(stamped+1e-9)%24+'点');
  assert(x.sun.every(Number.isFinite)&&Math.abs(Math.hypot(...x.sun)-1)<1e-8);
  const [u,v,z,veil]=x.deck;
  assert(Math.hypot(u,v)<1+z&&veil>=0&&veil<=1,'clouds left the projected sky');
  assert(x.haze>=.0013&&x.haze<.003+.0028*x.mist);
  assert(x.mist>=0&&x.mist<=1&&x.fog===0);
  if(x.mist)assert(x.skyHour>4.7&&x.skyHour<7.65&&x.mask[0]===0);
  if(i%day===0){
   assert(x.fade<.001&&x.mask[0]<.001&&x.mask[1]>.8);
   assert.equal(x.skyHour,4)
  }
 }
 assert.equal(a.lights-initial,5,'only rebind the landscape at actual season changes');
 const t=epoch+year;
 // A late sample must not swap the ground program twice at 04:00.
 const x=a.sample(t);
 assert.deepEqual(x,a.sample(t-.6));
 assert.deepEqual(a.sample(t+year*17+490),b.sample(t+year*17+490));
 assert.notEqual(a.sample(t+year*17+490).weatherPhase,a.sample(t+year*17+490+day).weatherPhase)
});
test('season changes retain moon position and the snow bounce fades before the calendar turns',()=>{
 const a=make();
 a.join(epoch-60);
 for(let i=0;i<4;i++){
  const t=epoch+i*day;
  const frames=[seconds(3.5),seconds(3.75),-1/60,0,1/60,seconds(4.25),seconds(4.5)].map(dt=>a.sample(t+dt));
  const [early,settling,before,at,after,rising,late]=frames;
  assert.equal(before.season,(i+3)%4);
  assert.equal(at.season,i);
  assert.equal(early.turn,0);assert.equal(late.turn,0);
  assert(settling.turn>.3&&settling.turn<.45&&Math.abs(settling.turn-rising.turn)<1e-6);
  assert.equal(at.turn,1);
  for(const adjacent of [before,after]){
   assert(Math.abs(at.bounce-adjacent.bounce)<.0001);
   for(const k of ['sun','flow','deck','fill'])assert(at[k].every((v,j)=>Math.abs(v-adjacent[k][j])<.0002),k);
  }
 }
 // A fixed winter photograph must never inherit the automatic thaw,
 // including when a player chooses it exactly at the seasonal boundary.
 const b=make();
 b.set(3,2,{skyTime:'auto',skyHour:4});
 assert.equal(b.sample(0).turn,1);
 b.w.cycleSeasons(false);
 assert.equal(b.sample(0).turn,0);
 b.w.cycleSeasons(true);
 assert.equal(b.sample(0).turn,1);
 b.w.chooseTime('fixed');
 assert.equal(b.sample(0).turn,0);
 assert(b.sample(0).deck.every(v=>v===0),'the moving projection leaked into the fixed sky');
 b.w.restore({skyTime:'auto',skyHour:4,autoSeason:false});
 assert.equal(b.sample(0).turn,0)
});
test('accumulated local time, saved time and season weights agree on the same dawn',()=>{
 const local=make(),saved=make(),host=make();
 host.join(epoch);
 for(const step of [.5,1/30,1/60])for(let s=0;s<4;s++){
  const start=host.sample(epoch+year*(1+s)+day-90).skyHour,frames=Math.round(90/step);
  local.set(s,0,{skyTime:'auto',skyHour:start});
  for(let i=1;i<frames;i++)local.w.update(step);
  const before=local.sample(0),at=local.sample(0,step);
  assert.equal(before.season,s);
  assert.equal(at.season,(s+1)%4);
  assert.equal(at.skyHour,4);
  saved.set(at.season,0,at);
  host.join(epoch+(s+1)*day);
  for(const v of [saved.sample(0),host.sample(epoch+(s+1)*day)]){
   assert.deepEqual(at.growth,v.growth);
   assert.deepEqual(at.sun,v.sun)
  }
  assert(before.growth.every((v,i)=>Math.abs(v-at.growth[i])<.006));
  assert.equal(local.sample(0,step).season,at.season);
 }
 local.set(1,0,{skyTime:'auto',skyHour:4-5e-10});
 assert.equal(local.sample(0,1/60).season,2);
 local.set(3,0,{skyTime:'auto',skyHour:3.99});
 assert.equal(local.sample(0,3*day-seconds(3.99)).season,3);
});
test('bud, leaf and dormant weights cross each dawn continuously and match on a late join',()=>{
 const early=make(),late=make();
 early.join(epoch-170);
 for(let season=0;season<4;season++){
  const boundary=epoch+season*day;
  let last=null;
  for(let dt=-100;dt<=100;dt+=.25){
   const t=boundary+dt,s=early.sample(t,.25),v=s.growth;
   assert(v.every(x=>x>=0&&x<=1));
   assert(Math.abs(v.reduce((a,b)=>a+b)-1)<1e-8);
   if(last)assert(v.every((w,i)=>Math.abs(w-last[i])<.005));
   if(s.skyHour<2.68||s.skyHour>5.32)assert.equal(v[s.season],1);
   if(s.season===3)assert.equal(v[3],1,'winter renders only the dormant prefix');
   if(dt===0){
    if(season===0||season===3)assert.equal(v[3],1);
    else assert.equal(v[season],.5);
   }
   if(dt%17===0){
    late.join(t);
    assert.deepEqual(v,late.sample(t).growth)
   }
   last=v;
  }
 }
 // Manually frozen views return to a single palette in the same frame.
 const shot=make();
 shot.set(2,0,{skyTime:'auto',skyHour:4});
 assert.deepEqual(shot.sample(0).growth,[0,.5,.5,0]);
 shot.w.cycleSeasons(false);
 assert.deepEqual(shot.sample(0).growth,[0,0,1,0]);
 shot.w.cycleSeasons(true);
 shot.w.chooseTime('fixed');
 assert.deepEqual(shot.sample(0).growth,[0,0,1,0])
});
test('daybreak mist rolls in gradually and a dense local fog never leaks to a peer',()=>{
 const a=make(),b=make();
 a.join(epoch);b.join(epoch);
 let prev=0;
 for(let i=0;i<=240;i++){
  const s=a.sample(epoch+i);
  assert(Math.abs(s.mist-prev)<.035,'mist jumped at dawn');
  prev=s.mist;
 }
 // Choose a morning that overlaps the maximum of the 527 s weather front.
 const t=epoch+year*1+132;
 const dawn=a.sample(t);
 assert.deepEqual(dawn,b.sample(t,1200));
 assert(dawn.mist>.99&&dawn.icon==='fog'&&dawn.skyTime==='auto');
 a.w.preview();a.w.chooseSky('fog');
 const local=a.sample(t+1),outside=b.sample(t+1);
 assert(local.fog>.01&&!local.mist&&!local.fade&&outside.mist>.99&&!outside.fog);
 a.w.resume();
 assert.deepEqual(a.sample(t+1),outside);
 assert.equal(a.sample(t+150).mist,0);
});
test('a warm shower becomes snow in winter. Local clocks and frame budgets cannot change it',()=>{
 const a=make();
 a.join(epoch);
 for(let season=0;season<4;season++){
  const t=epoch+day*season+100;
  const sample=t+(527+208-t%527)%527;
  const x=a.sample(sample,199);
  assert.equal(x.icon,season===3?'snow':'rain');
  assert.equal(x.mask[0],season===3?0:1);
  assert.deepEqual(x,a.sample(sample,day));
  const clear=a.sample(sample+100);
  assert.equal(clear.mask[0],0);assert.equal(clear.mask[1],0)
 }
});
test('the ground stays wet after the last drops, with faster summer drying and no state on rejoin',()=>{
 const a=make(),b=make();
 const tails=[];
 for(let s=0;s<4;s++){
  const at=(phase,h=14)=>{
   const v={weather:'auto',weatherPhase:phase/527,skyTime:'auto',skyHour:h,autoSeason:true};
   a.set(s,0,v);
   return a.sample(0)
  };
  assert.equal(at(0).wet,0);
  assert.equal(at(218).wet,s===3?0:1);
  let last=1;
  for(let phase=220;phase<=359;phase++){
   const {wet,mask}=at(phase);
   assert(wet>=mask[0]&&wet<=last&&wet>=0&&wet<=1);
   if(phase>=249)assert.equal(mask[0],0);
   last=wet;
  }
  assert.equal(last,0);
  const dry=at(276),dark=at(276,23);
  if(s<3)assert(dark.wet>dry.wet&&dry.wet>.01&&dry.wet<.56);
  else assert.equal(dark.wet,0);
  tails.push(dry.wet);
  assert.equal(at(265,4).wet,0);
 }
 assert(tails[0]>tails[2]&&tails[2]>tails[1]);
 a.join(epoch);b.join(epoch);
 const t=epoch+day*2+100,now=t+(527+259-t%527)%527;
 a.sample(now-50);
 const late=b.sample(now,1900);
 assert(late.wet>.3&&late.mask[0]===0);
 assert.deepEqual(a.sample(now),late);
 b.w.preview();b.w.chooseSky('clear');
 assert.equal(b.sample(now+1).wet,0);
 b.w.resume();assert.equal(b.sample(now+2).wet,a.sample(now+2).wet)
});
test('local previews are untimed, an event can borrow the sky and disconnect restores personal time',()=>{
 const a=make(),w=a.w,b=make(),saved=w.capture();
 a.join(epoch);b.join(epoch);
 w.preview();w.chooseSky('snow');w.chooseTime('sunrise');
 const until=epoch+year*2;
 assert.equal(a.sample(epoch+181,181).skyTime,'sunrise');
 assert.equal(a.sample(until,year).weather,'snow');
 assert(w.previewing);
 w.resume();
 assert.deepEqual(a.sample(until),b.sample(until));
 assert(!w.previewing);
 w.preview();w.chooseTime('sunset');w.resume();
 assert.equal(w.clock,'auto');
 a.pause(true);w.restore({weather:'snow',skyTime:'sunrise'});
 a.sample(until+5000,90);
 assert.equal(w.hour,6);
 a.pause(false);
 assert.deepEqual(a.sample(until+5000),b.sample(until+5000));
 w.preview();w.chooseSky('rain');
 assert.deepEqual(w.leaveWorld(),{season:3,period:2,sunSlot:0,...saved});
 assert(!w.shared&&!w.previewing)
});

test('season shifts follow the shared 04:00 boundary, and only a newer decision ends a preview',()=>{
 const a=make(),b=make(),base={revision:4,weather:'snow',seasonOffset:2};
 a.join(epoch);b.join(epoch);
 assert(a.w.applyWorldWeather(base));
 const t=epoch+day-.05;
 const before=a.sample(t);
 assert.equal(before.season,2);
 assert.equal(before.weather,'snow');
 assert(Math.abs(before.skyHour-b.sample(t).skyHour)<1e-8);
 const dawn=a.sample(t+.05);
 assert.equal(dawn.season,3);assert.equal(dawn.skyHour,4);
 assert.equal(a.sample(epoch+2*day).season,0);
 a.w.preview();a.w.chooseSky('rain');
 assert(!a.w.applyWorldWeather(base));
 assert(!a.w.applyWorldWeather({...base,revision:3}));
 for(const bad of [-1,4,'1',.5,null])assert(!a.w.applyWorldWeather({...base,revision:5,seasonOffset:bad}));
 assert.equal(a.sample(epoch+4*day,2*day).weather,'rain');
 assert(a.w.previewing);
 const next={...base,revision:5,seasonOffset:1};
 assert(a.w.applyWorldWeather(next));
 assert(!a.w.previewing);assert.equal(a.season,1);assert.equal(a.w.weather,'snow');
 a.w.preview();a.w.chooseSky('clear');
 assert(a.w.applyWorldWeather({...next,weather:'rain',revision:6}));
 assert(!a.w.previewing);assert.equal(a.w.weather,'rain');assert.equal(a.season,1);
 const late=make();late.join(epoch+5*day+10);
 late.w.applyWorldWeather({...next,weather:'rain',revision:6});
 assert.equal(late.season,2);assert.equal(late.w.weather,'rain');
});
