// Available while the campus is still building, as well as inside the
// arrival film. It edits the same preferences used by the in-game diary.
const travelPresets={
 eco:{quality:0,frames:30,scale:.78,autoQuality:true,goalFPS:0,shadowLimit:0,reflectionLimit:0,shadows:false,reflections:false,meadows:false,crowd:.5,distance:.8},
 normal:{quality:defaultPhoneHD?1:min(1,defaultQuality),frames:0,scale:1,autoQuality:true,goalFPS:0,shadowLimit:0,reflectionLimit:0,shadows:true,reflections:true,meadows:true,crowd:1,distance:1},
 phone:phoneHD,
 fine:{quality:2,frames:0,scale:1,autoQuality:true,goalFPS:0,shadowLimit:0,reflectionLimit:0,shadows:true,reflections:true,meadows:true,crowd:1,distance:1}
};
const launchKeys=['fullRide','still','audio','subtitles','statsView','autoQuality'];
let tripResume=false;
function captionsStyle(){
 document.body.classList.toggle('reduced',profile.still);
 dom('captions').hidden=!profile.subtitles;
 dom('captions').style.setProperty('--letter-scale',profile.subtitleSize);
}
// Both phone windows use one set of navigation, presets and saved values.
// The title screen keeps a single scroll surface so offline status can change
// in place and a slider never loses pointer capture to a re-render.
const tripSections=[
 ['visual','画面','photo','画面方案'],['controls','视角','viewpoint','触屏视角'],
 ['audio','声音','sound','声音与字幕'],['arrival','入校','mail','入校与存档']
];
function touchRail(title,items,current,trip=false){
 const action=trip?'tripSection':'settingsTab';
 return `<aside class="pref-rail">
  <h2${trip?' id="tripTitle"':''}>${campusEmblem}${title}</h2>
  <nav aria-label="设置分类">${items.map(([key,name,icon])=>
   `<button data-act="${action}" data-val="${key}" aria-pressed="${key===current}">${ico(icon,19)}${name}</button>`).join('')}</nav>
  ${trip?'<footer>'+btn('closeTrip',tripResume?'继续播放':'完成','check')+'</footer>':''}
  ${yulanBranch}</aside>`
}
function currentPreset(){
 return Object.keys(travelPresets).find(id=>Object.entries(travelPresets[id]).every(([k,val])=>profile[k]===val))
}
function presetCaption(preset){
 if(metrics.recovering)return '正在使用省电保护，选择方案可恢复画质。';
 const p=profile;
 return (preset==='phone'?'手机高清':(preset?'':'自定 · ')+['轻量','均衡','精细'][p.quality])+
  ' · 渲染 '+round(p.scale*100)+'% · '+(p.frames?'上限 '+p.frames+' 帧':'不限帧率')
}
function touchPresets(){
 const preset=currentPreset();
 const list=[['eco','省电','leaf'],['normal',travelPresets.normal.quality?'均衡':'轻量','setting'],['phone','高清','phone'],['fine','精细','sun']];
 return `<div class="pref-presets" role="group" aria-label="画面方案">${list.map(([id,label,icon])=>
  `<button data-act="quickProfile" data-val="${id}" aria-pressed="${preset===id&&!metrics.recovering}">${ico(icon,19)}${label}${id==='phone'&&defaultPhoneHD?'<small>推荐</small>':''}</button>`).join('')}</div>
  <p id="tripState" role="status">${presetCaption(preset)}</p>`
}
function launchSummary(){
 const el=dom('tripState');if(!el)return;
 const preset=currentPreset(),root=el.closest('#beforeTrip,#page');
 for(const b of root.querySelectorAll('[data-act=quickProfile]')){
  const on=b.dataset.val===preset&&!metrics.recovering;
  b.classList.toggle('chosen',on);b.setAttribute('aria-pressed',String(on))
 }
 const p=profile;
 el.textContent=root.querySelector('.pref-presets')?presetCaption(preset):
  metrics.recovering?'本次暂用省电画面。选择画面方案可以恢复常规设置。':
  (preset?'':'自定 · ')+['轻量','均衡','精细'][p.quality]+' · '+(p.frames?p.frames+' FPS':'不限帧率')+' · 渲染 '+round(p.scale*100)+'%';
}
function phoneTrip(ride,sw){
 return `${touchRail(ride?'剧情设置':'行前设置',tripSections,'visual',true)}
  <div class="pref-head"><h3 id="tripHeading">画面方案</h3>
   <small id="tripSave">${localSaves?'自动保存到本机':'本机保存不可用'}</small>
   <button class="pref-cross" data-act="closeTrip" aria-label="关闭设置">${ico('x')}</button></div>
  <section class="trip-scroll" tabindex="-1" aria-labelledby="tripHeading">
   <article data-group="visual">${touchPresets()}
    ${sw('autoQuality','自动调节画质','掉帧时降低分辨率，流畅后逐步恢复。')}
    ${sw('statsView','显示帧率','漫游时显示帧率、分辨率和画质档位。')}</article>
   <article data-group="controls">
    ${settingRange('touchSensitivity')}${settingRange('verticalSense')}${settingRange('fov')}
    ${sw('still','减弱晃动与转镜','减少步行起伏，放缓剧情转镜。')}</article>
   <article data-group="audio">
    ${sw('audio','开启游戏声音')}${settingRange('volMusic')}${settingRange('volVoice')}
    ${sw('subtitles','显示剧情字幕')}${settingRange('subtitleSize')}</article>
   <article data-group="arrival">
    ${ride||!arrivalFilm.full?'':sw('fullRide','全程跟车','沿凌水路行驶约 1 分 24 秒。关闭后播放 53 秒短片。')}
    <p id="tripWorld">${esc(worldEntryNote())}</p>
    <p>入校后点设置，可调整摇杆、骑车转向、画面细节和各项音量。</p>
    ${offlineMarkup()}</article>
  </section>`
}
function selectTripSection(scroll,key){
 const groups=scroll.children;
 if(key){
  const target=Array.from(groups).find(g=>g.dataset.group===key);
  if(target)scroll.scrollTop=target.offsetTop
 }
 const edge=scroll.scrollTop+scroll.clientHeight*.4;
 let index=0;
 while(index+1<groups.length&&groups[index+1].offsetTop<=edge)index++;
 const current=tripSections[index];
 if(scroll.dataset.active===current[0])return;
 scroll.dataset.active=current[0];put('tripHeading',current[3]);
 for(const b of dom('beforeTrip').querySelectorAll('[data-act=tripSection]'))
  b.setAttribute('aria-pressed',String(b.dataset.val===current[0]))
}
function openTrip(){
 const dialog=dom('beforeTrip');if(dialog.open||creator||introState.queue||metrics.contextLost)return;
 const ride=activeScene==='ride';
 tripResume=ride&&!introState.paused;
 if(tripResume)pauseFilm(true);
 const sw=(k,n,hint='')=>switchRow(k,n,hint,profile[k],'tripToggle');
 dialog.classList.toggle('touch-settings',touched);
 dialog.innerHTML=touched?phoneTrip(ride,sw):`<header class="spread"><div><small>云游大工　/　新生报到</small>
  <h2 id="tripTitle">${ride?'剧情与画面':'行前设置'}</h2></div>
  <button class="hollow" data-act="closeTrip" aria-label="关闭设置">${ico('x')}</button></header>
  <section tabindex="-1"><h3>画面方案</h3>
  <div class="trip-presets chips">${btn('quickProfile','省电','leaf','','eco')}${btn('quickProfile',travelPresets.normal.quality?'均衡':'轻量','setting','','normal')}${btn('quickProfile','精细','sun','','fine')}</div>
  <p id="tripState" role="status"></p>
  <div class="pref-stack">${sw('autoQuality','自动调节画质')}${sw('statsView','漫游时显示帧率')}</div>
  <h3>报到与视角</h3><div class="pref-stack">
  ${ride||!arrivalFilm.full?'':switchRow('fullRide','全程跟车','沿凌水路连续行驶，约 1 分 24 秒。关闭后播放 53 秒短片。',profile.fullRide,'tripToggle')}
  ${sw('still','减弱晃动与转镜')}${sw('audio','开启游戏声音')}
  ${settingRange('volMusic')}${settingRange('volVoice')}${sw('subtitles','显示报到字幕')}
  ${settingRange('subtitleSize')}${settingRange(touched?'touchSensitivity':'sensitivity')}${settingRange('verticalSense')}
  </div>
  <p>进入校园后，在手册的「设置与帮助」里还能调按键、骑行、视野、人流和各项音量。</p>
  <p id="tripWorld">${esc(worldEntryNote())}</p>
  ${offlineMarkup()}</section>
  <footer class="spread"><small>${localSaves?'设置在本机保存':'浏览器未允许本机存档'}</small>${btn('closeTrip',tripResume?'继续播放':'完成','check','primary small')}</footer>`;
 launchSummary();
 if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');
 const scroll=dialog.querySelector('section');scroll.scrollTop=0;
 if(touched)scroll.addEventListener('scroll',()=>selectTripSection(scroll),{passive:true})
}
function closeTrip(allowResume=true){
 const dialog=dom('beforeTrip');if(!dialog.open)return;
 if(dialog.close)dialog.close();else dialog.removeAttribute('open');
 dialog.replaceChildren();
 if(allowResume&&tripResume&&activeScene==='ride'&&!metrics.contextLost&&!document.hidden)pauseFilm(false);
 tripResume=false
}
function saveTripSettings(){
 saveProgress();
 put('tripSave',localSaves?'自动保存到本机':'本机保存不可用')
}
function quickAction(cmd,v,el){
 if(cmd==='closeTrip')return closeTrip();
 if(cmd==='tripSection')return selectTripSection(dom('beforeTrip').querySelector('section'),v);
 if(cmd==='quickProfile'&&Object.hasOwn(travelPresets,v)){
  Object.assign(profile,travelPresets[v]);applyQuality();
  dom('beforeTrip').querySelector('[data-val=autoQuality]').setAttribute('aria-checked','true')
 }else if(cmd==='tripToggle'&&launchKeys.includes(v)){
  if(v==='audio')setSound(!profile.audio);else profile[v]=!profile[v];
  if(v==='autoQuality')applyQuality();
  if(v==='fullRide')paintRideKey();
  if(v==='still'||v==='subtitles'){captionsStyle();queueDraw()}
  el?.setAttribute('aria-checked',String(profile[v]))
 }else return;
 launchSummary();saveTripSettings()
}
function bindLaunch(){
 const d=dom('beforeTrip');
 d.addEventListener('cancel',e=>{e.preventDefault();closeTrip()});
 d.addEventListener('input',e=>{
  if(e.target.dataset.tune)setDial(e.target);
  if(e.target.dataset.tune==='volMusic'&&activeScene==='intro')unlockAudio()
 });
 d.addEventListener('change',e=>{if(e.target.dataset.tune)saveTripSettings()});
 d.addEventListener('click',e=>{
  if(e.target!==d)return;
  const r=d.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeTrip()
 });
 captionsStyle()
}
