// Time and precipitation are local scenery. They never change collision,
// campus events, or the room clock. The default preserves the four original
// seasons and the task timetable. Only animated choices need ticking.
const campusWeather=(()=>{
 const weather=uniforms.uWeather.value;
 const colors=new WeakMap(),sky=V3(),moon=V3();
 const dawn=['#4668a0','#ffdaa8','#ffb476','#b7c5ed','#ecbfb1','#c88d76',null,.16,.98];
 const sunset=['#3c508b','#ffd7aa','#ff9854','#a6b4e0','#e7b5a5','#c5816e',null,.27,1];
 const blue=['#162e65','#d7a8b4','#fa966b','#96b0de','#919bbe','#796282',null,.68,.63];
 const times=[0,4.7,5.45,6,7.6,10,12.15,14.65,16.65,18,18.62,19.65,24];
 const cues=[daylight[3],daylight[3],blue,dawn,schoolLight[1].sky,daylight[0],schoolLight[2].sky,
  schoolLight[3].sky,daylight[1],sunset,blue,daylight[3],daylight[3]];
 const skyNames={season:'应季',clear:'晴朗',rain:'下雨',snow:'飘雪',auto:'自动天气'};
 const timeNames={fixed:'固定时段',sunrise:'日出',sunset:'日落',auto:'自动昼夜'};
 const horizonZ=[-.096,-.315,.156,.471];
 const dayWhite=new T.Color('#fbfbff'),nightWhite=new T.Color('#a2b9f4');
 let kind='season',mode='fixed',hour=10,front=0,fall=1,dirty=false,prevLight=-1;
 function inks(a){
  if(!colors.has(a))colors.set(a,a.slice(0,6).map(colV));
  return colors.get(a)
 }
 function capture(){return {weather:kind,skyTime:mode,skyHour:hour}}
 function restore(p={}){
  kind=Object.hasOwn(skyNames,p.weather)?p.weather:'season';
  mode=Object.hasOwn(timeNames,p.skyTime)?p.skyTime:'fixed';
  hour=mode==='sunrise'?6:mode==='sunset'?18:Number.isFinite(p.skyHour)?clamp(p.skyHour,0,23.999):10;
  front=0;dirty=true;
  update(0)
 }
 function chooseSky(value){
  if(!Object.hasOwn(skyNames,value))return;
  kind=value;front=0;dirty=true;update(0)
 }
 function chooseTime(value){
  if(!Object.hasOwn(timeNames,value))return;
  if(mode==='fixed')hour=[10,16.65,18.38,21][period];
  mode=value;
  if(mode==='sunrise'||mode==='sunset')hour=mode==='sunrise'?6:18;
  setLighting(period,sunSlot);
  dirty=true;update(0)
 }
 function sunPosition(){
  // The sun crosses the southern sky from east to west. Both lights
  // skim the horizon at the changeover, without interpolating through
  // a zero direction. Winter's noon is lower than summer's.
  const arc=(hour-6)*PI/12,alt=sin(arc);
  const meridian=schoolLight[2].sun[season],south=horizonZ[season];
  // Sunset falls north of west over the lake in summer, south of west
  // in winter. Both arcs meet at the horizon throughout the year.
  sky.set(cos(arc),.119+max(0,alt)*meridian[1],mix(south,meridian[2],max(0,alt))).normalize();
  moon.set(cos(arc),.119+max(0,-alt)*.79,mix(south,-.47,max(0,-alt))).normalize();
  uniforms.uSun.value.copy(sky).lerp(moon,smooth(-alt/.175)).normalize()
 }
 function illuminate(cover){
  let a=lightCue(),b=a,k=0;
  if(mode!=='fixed'){
   let i=1;while(i<times.length-1&&hour>times[i])i++;
   a=cues[i-1];b=cues[i];k=smooth((hour-times[i-1])/(times[i]-times[i-1]));
   sunPosition();
   // Change the light on the clouds without spinning the whole sky.
   cloudBearing=.13;
   cloudFlow.z=1-smooth((uniforms.uSun.value.y-.12)*2.1);
   sunLamp.position.copy(uniforms.uSun.value).multiplyScalar(150)
  }
  night=mix(a[7],b[7],k);
  setU('uNight',night);setU('uEvening',mix(a[8],b[8],k)*(1-cover*.76));
  const left=inks(a),right=inks(b);
  for(let i=0;i<lightKeys.length;i++)uniforms[lightKeys[i]].value.copy(left[i]).lerp(right[i],k);
  const u=uniforms;
  if(cover>0){
   sky.set(.43,.535,.653).multiplyScalar(1-.78*night);
   u.uZenith.value.lerp(sky,.93*cover);
   sky.set(.836,.878,.91).multiplyScalar(1-.56*night);
   u.uHorizon.value.lerp(sky,.91*cover);u.uHaze.value.lerp(sky,.83*cover);
   u.uDirect.value.multiplyScalar(1-.75*cover);
   u.uGround.value.multiplyScalar(1-.12*cover)
  }
  if(scene.fog){
   const haze=u.uHaze.value;
   scene.fog.color.setRGB(haze.x,haze.y,haze.z,T.SRGBColorSpace);
   scene.fog.density=.0013+.00155*cover
  }
  if(indoor)return;
  // Standard character materials and the custom campus shaders share
  // direction, colour temperature and cloud attenuation.
  const sun=u.uDirect.value,ground=u.uGround.value;
  hemi.color.copy(dayWhite).lerp(nightWhite,night);
  hemi.groundColor.setRGB(ground.x,ground.y,ground.z,T.SRGBColorSpace);
  hemi.intensity=2.02-night*(season===3?.54:.83)+cover*.12;
  sunLamp.color.setRGB(sun.x,sun.y,sun.z,T.SRGBColorSpace);
  sunLamp.intensity=1.99-night*1.32
 }
 function update(dt){
  const moving=mode==='auto',variable=kind==='auto';
  // Re-selecting the current season or leaving a building also rewrites
  // the base lamps. Reapply the cloud cover and solar angle just once.
  if(!dirty&&prevLight===lightingRevision&&!moving&&!variable)return;
  if(moving)hour=(hour+dt/30)%24; // 12 real minutes per day.
  let rain=kind==='rain'?1:0,cover=rain|| (kind==='snow'?.57:0);
  let particle=kind==='snow'?1:rain?2:0;
  fall=kind==='clear'&&season===3?0:1;
  if(variable){
   // Cloud precedes precipitation and lingers as the front passes.
   front=(front+dt)%240;
   const cloud=smooth(front/36)*smooth((174-front)/45);
   const shower=smooth((front-17)/29)*smooth((147-front)/46);
   rain=season===3?0:shower;
   cover=cloud*(season===3?.67:.94);
   // Fade seasonal leaves out before switching the same particle buffer.
   particle=season===3?1:front>=16&&front<149?2:0;
   fall=particle?shower:max(smooth((16-front)/13),smooth((front-149)/22))
  }
  weather.set(rain,cover,particle,mode!=='fixed'?1:0);
  if(kind==='season'&&mode==='fixed'){
   if(dirty)setLighting(period,sunSlot)
  }else illuminate(cover);
  dirty=false;prevLight=lightingRevision
 }
 function timeText(){
  if(mode==='fixed')return '';
  if(mode!=='auto')return timeNames[mode];
  const m=floor(hour*60);
  return String(floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
 }
 return {capture,restore,chooseTime,chooseSky,update,timeText,skyNames,timeNames,
  get weather(){return kind},get clock(){return mode},get fade(){return fall},
  get icon(){return weather.x>.05?'rain':weather.z===1&&fall>.04?'snow':weather.y>.22?'cloud':''}}
})();
