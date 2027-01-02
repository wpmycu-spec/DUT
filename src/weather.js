// Roaming uses a moving sky. In a room the host clock drives the landscape,
// never the other way around. Films, activities and photo presets stay local.
const campusWeather=(()=>{
 const weather=uniforms.uWeather.value;
 const colors=new WeakMap(),sky=V3(),moon=V3();
 const dawn=['#4668a0','#ffdaa8','#ffb476','#b7c5ed','#ecbfb1','#c88d76',null,.16,.98];
 // Keep one dawn clock. Only the sky, ground and reflected light
 // change with the season, as they do in the daytime presets.
 const dawnLight=[dawn,
  ['#365e97','#ffe1ba','#ffc28d','#b6d4ef','#e4c9bf','#b18e79'],
  ['#3e598a','#ffd1a2','#ffac6b','#b7c9eb','#e1baae','#c58263'],
  ['#304f88','#ffdad2','#ffb886','#bfd9fa','#c3c6dd','#b9c6e4']
 ];
 const sunset=['#193971','#ffd2a5','#ff8846','#9bacdc','#d8958c','#ba7362',null,.27,1];
 const blue=['#162e65','#d7a8b4','#fa966b','#96b0de','#919bbe','#796282',null,.68,.63];
 const times=[0,4.7,5.45,6,7.6,10,12.15,14.65,16.65,18,18.62,19.65,24];
 const cues=morningLight.map((morning,s)=>[daylight[3],daylight[3],blue,dawn,
  schoolLight[1].sky[s],morning,schoolLight[2].sky[s],schoolLight[3].sky[s],
  daylight[1],sunset,blue,daylight[3],daylight[3]]);
 const skyNames={season:'应季',clear:'晴朗',rain:'下雨',snow:'飘雪',fog:'大雾',auto:'自动天气'};
 const timeNames={fixed:'固定时段',sunrise:'日出',sunset:'日落',auto:'自动昼夜'};
 // Offset the fronts from the day length. A shower on the first morning
 // won't arrive at the same hour the next day.
 const dayMinutes=24,secondsPerHour=dayMinutes*60/24,seasonHour=4,forecastSeconds=527;
 const daySeconds=dayMinutes*60;
 // Seconds since 04:00 as a smooth, strictly increasing function of
 // solar hour. Each 04–08 and 16–20 band gains 10% over a uniform clock,
 // borrowed equally from midday and midnight. No jumps at the edges.
 const rate=PI/6,stretch=(4*secondsPerHour*.10)/sqrt(3),startAngle=sin((seasonHour-6)*rate);
 function secondsAt(h){
  return (h-seasonHour)*secondsPerHour+stretch*(sin((h-6)*rate)-startAngle)
 }
 function phaseAt(h){return secondsAt(h<seasonHour?h+24:h)}
 function dialAt(seconds){
  // The derivative is bounded between 52 and 68 s/hour. Three Newton
  // iterations give a common dial for local play and any arrival time.
  let h=seasonHour+seconds/secondsPerHour;
  for(let i=0;i<3;i++)
   h-=(secondsAt(h)-seconds)/(secondsPerHour+stretch*rate*cos((h-6)*rate));
  // Snap only rounding noise at exact hour marks, including midnight.
  const mark=round(h);
  return (abs(h-mark)<1e-10?mark:h)%24
 }
 function secondsSince(h){return secondsAt(hour)-secondsAt(h)}
 const presetHours=[10,16.65,18.38,21];
 const horizonZ=[-.096,-.315,.156,.471];
 // The same bank of clouds should not sit over the pavilion all year.
 // Cross the change in wind before sunrise, in the map shared by cloud
 // shadow, sky, glass and water, without moving the solar azimuth.
 const prevailing=[-.376,.096,.346,.394];
 // Clear July paving dries first. The front is longer than any drying
 // interval, so even the drying tail can be read directly from the clock.
 const dryAt=[326,294,314];
 const dayWhite=new T.Color('#fbfbff'),nightWhite=new T.Color('#a2b9f4');
 const winterSun=V3(...winterEvenings[2][6]).normalize();
 const winterBearing=atan2(1.73,-3.88)-atan2(winterSun.z,winterSun.x);
 let kind='season',mode='fixed',hour=10,front=0,rotate=false,fall=1,mist=0,dirty=false,prevLight=-1;
 // Selecting the same dawn or dusk again can restart a local performance.
 let clockRevision=0,world=null,phase=phaseAt(hour);
 function inks(a){
  if(a===dawn)a=dawnLight[season];
  if(a===daylight[1])a=eveningLight[season][1];
  if(a===sunset&&season!==3)a=eveningLight[season][2];
  if(!colors.has(a))colors.set(a,a.slice(0,6).map(colV));
  return colors.get(a)
 }
 function capture(){return {weather:kind,skyTime:mode,skyHour:hour,weatherPhase:front/forecastSeconds,autoSeason:rotate}}
 function restore(p={}){
  clockRevision++;
  kind=Object.hasOwn(skyNames,p.weather)?p.weather:'season';
  mode=Object.hasOwn(timeNames,p.skyTime)?p.skyTime:'fixed';
  hour=mode==='sunrise'?6:mode==='sunset'?18:Number.isFinite(p.skyHour)&&p.skyHour>=0&&p.skyHour<24?p.skyHour:10;
  phase=phaseAt(hour);
  rotate=p.autoSeason===true;
  front=Number.isFinite(p.weatherPhase)&&p.weatherPhase>=0&&p.weatherPhase<1?p.weatherPhase*forecastSeconds:0;
  dirty=true;
  update(0)
 }
 // Start moving from the preset in a legacy save. Preserve the phase of
 // an automatic walk, including the very first blue hour at the lake.
 function roam(p){
  const skyHour=p.skyTime==='auto'?p.skyHour:p.skyTime==='sunrise'?6:p.skyTime==='sunset'?18:presetHours[period];
  restore({weather:'auto',skyTime:'auto',skyHour,weatherPhase:p.weatherPhase,autoSeason:true})
 }
 function joinWorld(now,paused,outside,report){
  if(!world)world={now,paused,personal:outside||{season,period,...capture()},slot:sunSlot,local:false,last:0,seasonOffset:0,
   weather:'auto',revision:-1};
  if(!applyWorldWeather(report))update(0)
 }
 // Acknowledgement and room updates may arrive in either order. A new
 // decision ends any local preview. Ordinary roster updates do not.
 function applyWorldWeather(report){
  if(!world||!report||typeof report.weather!=='string'||!Object.hasOwn(skyNames,report.weather)||
     !Number.isSafeInteger(report.revision)||report.revision<0||report.revision<=world.revision)return false;
  // Old hosts use the unshifted calendar. Never let a malformed offset
  // select an undefined seasonal palette.
  const offset=report.seasonOffset===undefined?0:report.seasonOffset;
  if(!Number.isInteger(offset)||offset<0||offset>3)return false;
  world.revision=report.revision;world.weather=report.weather;world.seasonOffset=offset;
  world.local=false;dirty=true;
  if(!world.paused())update(0);
  return true
 }
 function leaveWorld(){
  const {personal,slot}=world;
  world=null;
  return {...personal,sunSlot:slot}
 }
 function preview(){
  if(world&&!world.paused())world.local=true
 }
 function resume(){
  if(!world){roam(capture());return}
  world.local=false;dirty=true;update(0)
 }
 function followWorld(){
  if(!world||world.local||world.paused())return false;
  let t=world.now();
  // A delayed SSE frame near dawn must not swap the entire canopy back
  // and forth. Accept a large clock correction from a restarted host.
  if(t<world.last&&world.last-t<2)t=world.last;
  if(t===world.last&&!dirty)return true;
  if(abs(t-world.last)>2){
   clockRevision++;mirrorTime=-100;shadowPreset=-1
  }
  world.last=t;
  kind=world.weather;mode='auto';rotate=true;
  // Anchor day zero at 04:00. No local time zone, join order, frame count
  // or accumulated delta enters the forecast, even after a suspended tab.
  const next=(floor(t/daySeconds)+world.seasonOffset)%4;
  phase=t%daySeconds;hour=dialAt(phase);
  front=t%forecastSeconds;
  if(next!==season){
   season=next;setLighting(period,sunSlot);mirrorTime=-100
  }
  dirty=true;
  return true
 }
 function chooseSky(value){
  if(!Object.hasOwn(skyNames,value)||kind===value)return;
  kind=value;front=0;dirty=true;update(0)
 }
 function cycleSeasons(on){
  if(rotate!==on)dirty=true;
  rotate=on;
  if(rotate&&mode!=='auto')chooseTime('auto')
 }
 function chooseTime(value){
  if(!Object.hasOwn(timeNames,value))return;
  clockRevision++;
  if(mode==='fixed')hour=presetHours[period];
  mode=value;
  if(mode==='sunrise'||mode==='sunset')hour=mode==='sunrise'?6:18;
  phase=phaseAt(hour);
  setLighting(period,sunSlot);
  dirty=true;update(0)
 }
 // The moon keeps moving through the same sky as the calendar turns.
 // Meet the neighbouring season halfway at 04:00, before sunrise.
 function nightValue(values){
  const h=hour-seasonHour;
  if(!rotate||mode!=='auto'||abs(h)>=1)return values[season];
  return mix(values[season],values[(season+(h<0?1:3))%4],smooth(.5-.5*abs(h)))
 }
 // A bare crown is a subset of the summer geometry. Lose the last leaves
 // before the winter draw range shrinks, and open the buds only after it
 // expands again. In the two leafy transitions each side meets halfway.
 // Resolve from the clock, including when joining a room mid-transition.
 function grow(moving){
  const h=hour-seasonHour;
  if(!rotate||!moving||season===3||abs(h)>=1.32)return seasonGrowth();
  const next=(season+(h<0?1:3))%4;
  const t=abs(h)/1.32;
  seasonGrowth(next,next===3?1-smooth(t):smooth(.5-.5*t))
 }
 function sunPosition(){
  // The sun crosses the southern sky from east to west. Both lights
  // skim the horizon at the changeover, without interpolating through
  // a zero direction. Winter's noon is lower than summer's.
  const arc=(hour-6)*PI/12,alt=sin(arc);
  const meridian=schoolLight[2].sun[season],south=nightValue(horizonZ);
  // Sunset falls north of west over the lake in summer, south of west
  // in winter. Both arcs meet at the horizon throughout the year.
  sky.set(cos(arc),.119+max(0,alt)*meridian[1],mix(south,meridian[2],max(0,alt))).normalize();
  moon.set(cos(arc),.119+max(0,-alt)*.79,mix(south,-.47,max(0,-alt))).normalize();
  uniforms.uSun.value.copy(sky).lerp(moon,smooth(-alt/.175)).normalize()
 }
 function illuminate(cover,twilight){
  let a=lightCue(),b=a,k=0;
  const u=uniforms;
  if(mode!=='fixed'){
   let i=1;while(i<times.length-1&&hour>times[i])i++;
   a=cues[season][i-1];b=cues[season][i];k=smooth((hour-times[i-1])/(times[i]-times[i-1]));
   sunPosition();
   if(twilight)u.uSun.value.lerp(winterSun,twilight).normalize();
   // Change the light on the clouds without spinning the whole sky.
   cloudBearing=mix(nightValue(prevailing),winterBearing,twilight);
   cloudFlow.w=nightValue(cloudOpacity);
   cloudFlow.z=1-(1-twilight)*smooth((u.uSun.value.y-.12)*2.1);
   sunLamp.position.copy(u.uSun.value).multiplyScalar(150)
  }
  const blueHour=winterEvenings[2];
  night=mix(mix(a[7],b[7],k),blueHour[7],twilight);
  const evening=mix(mix(a[8],b[8],k),blueHour[8],twilight);
  setU('uNight',night);setU('uEvening',evening*(1-cover*.76));
  setU('uBlueHour',mode==='fixed'?+(season===3&&period===2):twilight);
  const left=inks(a),right=inks(b);
  for(let i=0;i<lightKeys.length;i++){
   const v=u[lightKeys[i]].value.copy(left[i]).lerp(right[i],k);
   if(twilight)v.lerp(inks(blueHour)[i],twilight)
  }
  if(kind==='fog'){
   // Match the grey sky to the distant shore. At night, light scattered
   // by the streets stays close to the ground, below the darker sky.
   u.uHaze.value.set(.825,.852,.863).lerp(sky.set(.465,.431,.403),night);
   u.uHorizon.value.copy(u.uHaze.value);
   u.uZenith.value.set(.652,.701,.741).lerp(sky.set(.099,.107,.128),night);
   u.uDirect.value.multiplyScalar(.083);
   u.uAmbient.value.lerp(u.uHaze.value,.39);
   u.uGround.value.lerp(u.uHaze.value,.19)
  }else if(cover>0){
   sky.set(.43,.535,.653).multiplyScalar(1-.78*night);
   u.uZenith.value.lerp(sky,.93*cover);
   sky.set(.836,.878,.91).multiplyScalar(1-.56*night);
   u.uHorizon.value.lerp(sky,.91*cover);u.uHaze.value.lerp(sky,.83*cover);
   u.uDirect.value.multiplyScalar(1-.75*cover);
   u.uGround.value.multiplyScalar(1-.12*cover)
  }
  const thaw=season===3?u.uSeasonTurn.value:0;
  diffuseLight(thaw);
  if(scene.fog){
   const haze=u.uHaze.value;
   scene.fog.color.setRGB(haze.x,haze.y,haze.z,T.SRGBColorSpace);
   scene.fog.density=kind==='fog'?u.uFogDensity.value:.0013+.00155*cover+(indoor?0:.0028*mist)
  }
  if(indoor)return;
  // Standard character materials and the custom campus shaders share
  // direction, colour temperature and cloud attenuation.
  const sun=u.uDirect.value,ground=u.uGround.value;
  hemi.color.copy(dayWhite).lerp(nightWhite,night);
  hemi.groundColor.setRGB(ground.x,ground.y,ground.z,T.SRGBColorSpace);
  hemi.intensity=2.02-night*(season===3?mix(.54,.83,thaw):.83)+cover*.12;
  sunLamp.color.setRGB(sun.x,sun.y,sun.z,T.SRGBColorSpace);
  sunLamp.intensity=1.99-night*1.32
 }
 function update(dt){
  if(followWorld())dt=0;
  const moving=mode==='auto',variable=kind==='auto';
  // Re-selecting the current season or leaving a building also rewrites
  // the base lamps. Reapply the cloud cover and solar angle just once.
  if(!dirty&&prevLight===lightingRevision&&(!dt||!moving&&!variable))return;
  if(moving&&dt>0){
   // Advance only in simulation time. Change the landscape at the darkest
   // part of the night, before dawn, even if a step crosses midnight.
   // Apply rounding once, before both the calendar and the leaf blend
   // read the hour. Repeated half-second steps can stop just shy of 4.
   let next=phase+dt;
   const boundary=daySeconds*round(next/daySeconds);
   if(abs(next-boundary)<1e-7)next=boundary;
   const days=floor(next/daySeconds);
   phase=next%daySeconds;hour=dialAt(phase);
   if(rotate&&days){
    season=(season+days)%4;
    setLighting(period,sunSlot);
    mirrorTime=-100
   }
  }
  // Let the first snow linger long enough to cross the gate. Blending
  // by local hour makes the same blue hour recur every winter and resume
  // at the correct point, including when the player skips the film.
  const twilight=moving&&season===3?smooth((hour-17.08)/1.54)*smooth((20.87-hour)/1.72):0;
  let rain=kind==='rain'?1:0,cover=rain|| (kind==='snow'?.57:0);
  let particle=kind==='snow'?1:rain?2:0;
  fall=kind==='clear'&&season===3?0:1;
  // Ease the snow, lake ice, lilies and their reflected light over the
  // existing cloud front. No second scene or saved frame is required.
  const turn=rotate&&moving?1-smooth(abs(hour-seasonHour)/.42):0;
  setU('uSeasonTurn',turn);
  grow(moving);
  mist=0;
  if(kind==='fog'){cover=1;fall=0}
  if(variable){
   // Give the first walk a clear sky. A short shower passes between
   // two longer sunny stretches. Thin cloud returns without a downpour.
   front=(front+dt)%forecastSeconds;
   const cloud=smooth((front-132)/57)*smooth((294-front)/55)
    +.31*smooth((front-342)/42)*smooth((449-front)/51);
   const shower=smooth((front-173)/25)*smooth((249-front)/29);
   rain=season===3?0:shower;
   cover=cloud*(season===3?.67:.94);
   // When the gentler front passes at dawn, keep a low bank over the
   // water. Leave the sun and nearby path visible. No extra random clock.
   if(moving&&hour>4.7&&hour<7.65){
    mist=smooth((hour-4.7)/1.03)*smooth((7.65-hour)/1.52)
        *smooth((front-282)/76)*smooth((520-front)/88);
    cover+=mist*.16;
   }
   // Fade leaves out before reusing their particle buffer for rain.
   // In winter leave a few flakes drifting in the clear light.
   particle=season===3?1:front>=173&&front<249?2:0;
   fall=season===3?mix(.27+.48*twilight,1,shower):particle?shower:max(smooth((173-front)/19),smooth((front-249)/26));
   if(rotate&&moving){
    // Before dawn, thin cloud softens the change of canopy. Let the
    // old particles settle before switching from leaves to snow or rain.
    cover=max(cover,.82*turn);rain*=1-turn;fall*=1-turn
   }
  }
  // A passing shower leaves damp paving, not more falling drops.
  // Recover the wet state directly instead of integrating per client.
  let wet=rain;
  if(variable&&season<3&&front>220){
   const end=dryAt[season]+(moving?18*smooth((abs(hour-12)-4.5)/2.5):18*night);
   if(front<end)wet=max(wet,smooth((end-front)/(end-220))*(1-turn))
  }
  setU('uWet',wet);
  weather.set(rain,cover,particle,mode!=='fixed'?1:0);
  setU('uMorningMist',indoor?0:mist);
  setU('uFogDensity',kind==='fog'&&!indoor?.011:0);
  if(kind==='season'&&mode==='fixed'){
   if(dirty)setLighting(period,sunSlot)
  }else illuminate(cover,twilight);
  dirty=false;prevLight=lightingRevision
 }
 // Keep high clouds, reflections and stars in phase on different clients.
 // Fold at dawn so the GPU gets short, continuous seconds instead of a
 // Unix timestamp with too few fractional bits for a smooth pan.
 function skySeconds(){
  if(!world||world.local||world.paused())return elapsed;
  const span=4*daySeconds;
  return span-abs(world.last%(2*span)-span)
 }
 function timeText(){
  if(mode==='fixed')return '';
  if(mode!=='auto')return timeNames[mode];
  // Absorb floating-point drift at hour boundaries without rounding the saved time.
  return floor(hour+1e-9)%24+'点'
 }
 // Keep the stored fixed preset intact while the moving sun drives local
 // activities, window lighting and achievements. The thresholds coincide
 // with dawn, dinner, blue hour and night in the lighting curve above.
 function currentPeriod(){
  if(mode==='fixed')return period;
  const h=hour+1e-9;
  if(h<seasonHour||h>=19.65)return 3;
  return h>=18.62?2:h>=16?1:0
 }
 function currentSlot(){
  if(mode==='fixed')return sunSlot;
  if(currentPeriod()!==0)return 0;
  const h=hour+1e-9;
  return h<10?1:h<14?2:3
 }
 function skyIcon(){
  if(kind==='fog'||mist>.27)return 'fog';
  if(weather.x>.05)return 'rain';
  if((weather.z===1||season===3&&weather.z===0)&&fall>.04)return 'snow';
  return weather.y>.22?'cloud':''
 }
 // A postcard and the toolbar should describe the same sky. Preserve
 // the clock and named school hours, including during a passing shower.
 function lightText(clock=timeText()){
  if(clock||sunSlot)return clock||schoolLight[sunSlot].label;
  const icon=skyIcon();
  if(icon==='fog')return skyNames.fog;
  if(icon==='rain')return ['雨天','暮雨','蓝调','夜雨'][period];
  if(icon==='snow')return ['飘雪','暮雪','蓝调','夜雪'][period];
  if(icon==='cloud'&&(period===0||period===3))return period?'云夜':'多云';
  return periods[period]
 }
 return {capture,restore,roam,joinWorld,leaveWorld,applyWorldWeather,preview,resume,chooseTime,chooseSky,cycleSeasons,update,skySeconds,timeText,lightText,
  get worldWeather(){return world?.weather||'auto'},get worldRevision(){return world?.revision??-1},
  skyNames,timeNames,dayMinutes,seasonHour,secondsSince,
  get automatic(){return rotate&&mode==='auto'&&kind==='auto'},
  get shared(){return !!world},get previewing(){return !!world?.local},get personal(){return world?.personal},
  get period(){return currentPeriod()},get sunSlot(){return currentSlot()},
  get hour(){return hour},get clockRevision(){return clockRevision},
  get weather(){return kind},get clock(){return mode},get autoSeason(){return rotate},get fade(){return fall},
  get haze(){return kind==='fog'?1:mist},get icon(){return skyIcon()}}
})();
