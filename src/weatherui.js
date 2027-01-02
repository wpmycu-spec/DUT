// A shared walk borrows the host clock. Keep personal lighting and activity
// overrides off the wire and return to them when leaving the room.
const weatherUI=(()=>{
 const climate=campusWeather;
 const held=()=>activeScene!=='walk'||eventsUI.holdsLight();
 // Timetables and fixed photo presets may retain the preference for
 // later. The switch reflects whether the calendar can advance now.
 const cycling=()=>climate.autoSeason&&climate.clock==='auto';
 let pendingStatus=false,publishing=false;
 const adminText='当前为管理员权限';
 function canPublish(){
  const s=net.status();
  return !!(s.online&&!s.guest&&net.social()?.weatherAdmin===true)
 }
 function showRole(){
  const badge=dom('weatherAdminBadge');
  if(badge){
   const permitted=canPublish();
   if(badge.hidden===permitted){badge.hidden=!permitted;badge.textContent=permitted?adminText:''}
  }
 }
 function acceptWeather(report){
  if(typeof firstFrame!=='undefined'&&firstFrame.painting){pendingStatus=true;return}
  if(!climate.shared||!net.status().online)return;
  if(climate.applyWorldWeather(report)){
   mirrorTime=-100;overlayStamp='';queueDraw();
   if(!held())updateSkyButton()
  }
  if(panelKey==='weather')refresh()
 }
 function onEvent(event){
  if(event.topic!=='social'||event.type!=='update')return;
  const current=net.social();
  if(current.worldWeather&&net.status().online){
   showRole();
   if(current.worldWeather.revision>climate.worldRevision)acceptWeather(current.worldWeather);
   else if(panelKey==='weather'&&dom('weatherAdminHint')?.hidden===canPublish())refresh()
  }
 }
 function canSetSeason(){
  return Number.isInteger(net.social()?.worldWeather?.seasonOffset)
 }
 async function publishSky(cmd,value){
  if(publishing||!canPublish())return;
  const changingSeason=cmd==='season';
  if(changingSeason){
   if(!canSetSeason()||!['0','1','2','3'].includes(String(value)))return
  }else if(!Object.hasOwn(climate.skyNames,value))return;
  if(held()){toast('请先退出当前活动再更换全服天色。','hint');return}
  const owner=net.status().id;
  publishing=true;
  if(panelKey==='weather')refresh();
  try{
   const result=changingSeason?await net.act('setSeason',{season:+value}):await net.act('setWeather',{weather:value});
   if(!net.status().online||net.status().id!==owner)return;
   if(!result.ok){toast(result.message||'天色未能同步，请重试。','hint',3500);return}
   const report=result.worldWeather;
   if(!report||!Number.isSafeInteger(report.revision))return;
   acceptWeather(report);
   if(report.revision===climate.worldRevision){
    // New hosts send one public notice to everyone, including the sender.
    if(report.seasonOffset===undefined)toast('全服天气已切换为'+climate.skyNames[value],'check',2800);
    soundCue('tick')
   }
  }catch{
   toast('全服天色未确认，请检查联机状态。','hint',3200)
  }finally{
   publishing=false;
   if(panelKey==='weather')refresh()
  }
 }
 function onStatus(state){
  // Admission can finish between two shadow batches. Continue receiving
  // network traffic, but wait for the next simulation tick to move the sun.
  if(typeof firstFrame!=='undefined'&&firstFrame.painting){pendingStatus=true;return}
  pendingStatus=false;
  showRole();
  if(state.online&&net.hasClock()&&activeScene==='walk'){
   climate.joinWorld(net.now,held,eventsUI.outsideSky(),net.social()?.worldWeather)
  }else if(climate.shared&&(state.state==='offline'||state.state==='error')){
   const sky=climate.leaveWorld();
   if(eventsUI.holdsLight())eventsUI.setOutsideSky(sky);
   else{season=sky.season;setLighting(sky.period,sky.sunSlot);climate.restore(sky)}
   modulesUI.day.restoreTime()
  }else if(!climate.shared)return;
  shadowPreset=-1;mirrorTime=-100;queueDraw();
  if(panelKey==='weather')refresh()
 }
 // Describe the actual sky during an automatic forecast or a local preview.
 const conditions={rain:'阵雨',snow:'飘雪',cloud:'多云'};
 function condition(icon=climate.icon){
  if(icon==='fog')return climate.weather==='fog'?'大雾':'晨雾';
  return conditions[icon]||(night>.71?'晴夜':'晴朗')
 }
 function source(){
  if(eventsUI.holdsLight())return '活动天色';
  if(climate.previewing)return '本机预览';
  if(climate.shared)return net.status().online?'全服同步':'正在重连';
  return climate.automatic?'自动轮转':'自选天色'
 }
 function page(){
  climate.update(0);
  function options(cmd,items,current,icons){
   return '<div class="sky-options">'+Object.entries(items).map(([key,text])=>
    '<button data-act="'+cmd+'" data-val="'+key+'" aria-pressed="'+(key===current)+'">'+ico(icons[key],18)+text+'</button>'
   ).join('')+'</div>'
  }
  const calendar=['校道花开','绿荫与音乐喷泉','西山银杏正黄','操场铺了层薄雪'];
  const day=['日光落在教学楼','云边一抹霞光','路灯初亮','去湖畔看星星'];
  return '<header class="atlas-head"><h2>四季与光线</h2><div class="atlas-tools">'+
  scenicWalk.link()+btn('scenery','取景地图鉴','scenery','atlas-light')+'</div></header>'+
  '<section class="climate"><div class="sky-live"><b id="skySource"></b><span id="skyNow"></span>'+
  '<button id="skyResume" data-act="weather-resume" hidden></button></div>'+
  '<div id="weatherAdminHint" role="status" hidden><b></b><span></span></div>'+options('sky',climate.skyNames,climate.weather,{season:'leaf',clear:'sun',rain:'rain',snow:'snow',fog:'fog',auto:'cloud'})+
  options('solar',climate.timeNames,climate.clock,{fixed:'clock',sunrise:'sunrise',sunset:'dusk',auto:'restart'})+
  `<p>自动昼夜每 ${climate.dayMinutes} 分钟循环一次。清晨和黄昏各 4 分 24 秒，白天和夜晚各 7 分 36 秒。清晨偶有薄雾，春夏秋有阵雨，冬天会飘雪。</p>`+
  switchRow('autoSeason','四季轮转',`每天凌晨 ${climate.seasonHour} 点换季，开启后昼夜也会自动变化。`,cycling(),'cycleSeasons')+'</section>'+
  [['选择季节',seasons,calendar,season],['一天之中',periods,day,climate.clock==='fixed'?period:-1]].map(([head,list,desc,idx],t)=>`<h3 class="chapter">${head}</h3><div class="swatches">${list.map((label,i)=>`<button class="weather-swatch tone-${i+4*t} ${idx===i?'chosen':''}" aria-pressed="${idx===i}" data-act="${t?'period':'season'}" data-val="${i}">${scenicWalk.drawing(i+4*t)}<span>${idx===i?ico('check',19):ico(t&&i>1?'moon':'sun',18)}</span><strong>${label}</strong><small>${desc[i]}</small></button>`).join('')}</div>`).join('')+
  '<p class="muted" id="skyNote"></p>'+scenicWalk.preview();
 }
 // Keep the original controls, scroll position and keyboard focus in place
 // while a shared setting or the season changes behind the handbook.
 function putAdminText(el,text){if(el.textContent!==text)el.textContent=text}
 function refresh(){
  const shared=climate.shared,show=source();
  const name=condition();
  const when=climate.timeText()||(sunSlot?schoolLight[sunSlot].label:periods[period]);
  put('skySource',show);
  put('skyNow',seasons[season]+' · '+when+' · '+name);
  const admin=canPublish(),hint=dom('weatherAdminHint');
  hint.hidden=!admin;
  if(admin){
   putAdminText(hint.querySelector('b'),adminText);
   putAdminText(hint.querySelector('span'),publishing?'正在同步全服天色…':canSetSeason()?'天气和季节对全服生效':'下方六项天气对全服生效')
  }else{
   putAdminText(hint.querySelector('b'),'');putAdminText(hint.querySelector('span'),'')
  }
  const button=dom('skyResume');
  button.hidden=eventsUI.holdsLight()||(shared?!climate.previewing:climate.automatic);
  put('skyResume',shared?'恢复同步':'恢复自动');
  put('skyNote',eventsUI.holdsLight()?'活动期间使用专属天色，结束后自动恢复。':
   admin?'全服天气为'+climate.skyNames[climate.worldWeather]+'。'+(canSetSeason()?'换季后，游戏时间凌晨 4 点继续轮转。':'')+'时段设置只影响自己。':
   shared?'个人设置不限时。点「恢复同步」或管理员切换天气、季节时，重新跟随全服。':'手选只对本次漫游生效。下次入校，四季、天气和昼夜会自动变化。');
  const values={sky:admin?climate.worldWeather:climate.weather,solar:climate.clock,season,period:climate.clock==='fixed'?period:-1};
  for(const el of dom('page').querySelectorAll('.sky-options button,.weather-swatch')){
   const {act,val}=el.dataset,yes=String(values[act])===val;
   if(act==='sky'||act==='season')el.disabled=admin&&(publishing||held());
   if(el.getAttribute('aria-pressed')===String(yes))continue;
   el.setAttribute('aria-pressed',yes);
   if(el.classList.contains('weather-swatch')){
    el.classList.toggle('chosen',yes);
    el.querySelector('span').innerHTML=ico(yes?'check':act==='period'&&+val>1?'moon':'sun',yes?19:18)
   }
  }
  dom('page').querySelector('[data-act=cycleSeasons]').setAttribute('aria-checked',cycling())
 }
 let next=0;
 function tick(){
  if(pendingStatus){onStatus(net.status());return}
  if(!climate.shared){
   // A legacy server may supply its first fresh timestamp after admission.
   if(net.hasClock()&&net.status().online)onStatus(net.status());
   return
  }
  if(panelKey!=='weather'||performance.now()<next)return;
  next=performance.now()+1000;
  const before=season,preview=climate.previewing;
  climate.update(0);refresh();
  if(before!==season||preview!==climate.previewing)queueDraw()
 }
 function action(cmd,v){
  if(canPublish()&&(cmd==='sky'||cmd==='season'&&canSetSeason())){publishSky(cmd,v);return}
  if(cmd==='weather-resume'){
   if(eventsUI.holdsLight())return;
   modulesUI.day.manualTime();climate.resume()
  }else{
   if(climate.shared&&!climate.previewing&&!held()&&(cmd==='solar'||cmd==='sky'&&climate.weather==='auto')&&v==='auto')return;
   const rotate=!cycling();
   climate.preview();
   eventsUI.beginSkyEdit(cmd,rotate);
   if(cmd==='sky')climate.chooseSky(v);
   else if(cmd==='cycleSeasons'){
    if(rotate)modulesUI.day.manualTime();
    climate.cycleSeasons(rotate)
   }else if(cmd==='solar'){
    modulesUI.day.manualTime();climate.chooseTime(v)
   }else{
    if(cmd==='season'){climate.cycleSeasons(false);season=+v}
    else{modulesUI.day.manualTime();climate.chooseTime('fixed')}
    setLighting(cmd==='period'?+v:period,cmd==='season'?sunSlot:0);
    climate.update(0)
   }
  }
  shadowPreset=-1;mirrorTime=-100;overlayStamp='';
  saveProgress();queueDraw();soundCue('tick');
  if(panelKey==='weather')refresh();
  else openPage('weather')
 }
 return {page,mount:refresh,onStatus,onEvent,tick,action,source,condition}
})();
