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
function launchSummary(){
 const el=dom('tripState');if(!el)return;
 const preset=Object.keys(travelPresets).find(id=>Object.entries(travelPresets[id]).every(([k,val])=>profile[k]===val));
 for(const b of dom('beforeTrip').querySelectorAll('[data-act=quickProfile]')){
  const on=b.dataset.val===preset&&!metrics.recovering;
  b.classList.toggle('chosen',on);b.setAttribute('aria-pressed',String(on))
 }
 const p=profile;
 el.textContent=metrics.recovering?'本次暂用省电画面。选择画面方案可以恢复常规设置。':
  (preset?'':'自定 · ')+['轻量','均衡','精细'][p.quality]+' · '+(p.frames?p.frames+' FPS':'不限帧率')+' · 渲染 '+round(p.scale*100)+'%';
}
function openTrip(){
 const dialog=dom('beforeTrip');if(dialog.open||creator||introState.queue||metrics.contextLost)return;
 const ride=activeScene==='ride';
 tripResume=ride&&!introState.paused;
 if(tripResume)pauseFilm(true);
 const sw=(k,n)=>switchRow(k,n,'',profile[k],'tripToggle');
 dialog.innerHTML=`<header class="spread"><div><small>云游大工　/　新生报到</small>
  <h2 id="tripTitle">${ride?'剧情与画面':'行前设置'}</h2></div>
  <button class="hollow" data-act="closeTrip" aria-label="关闭设置">${ico('x')}</button></header>
  <section tabindex="-1"><h3>画面方案</h3>
  <div class="trip-presets chips${touched?' with-phone':''}">${btn('quickProfile','省电','leaf','','eco')}${btn('quickProfile',travelPresets.normal.quality?'均衡':'轻量','setting','','normal')}${touched?btn('quickProfile','高清','phone','','phone'):''}${btn('quickProfile','精细','sun','','fine')}</div>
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
 dialog.querySelector('section').scrollTop=0
}
function closeTrip(allowResume=true){
 const dialog=dom('beforeTrip');if(!dialog.open)return;
 if(dialog.close)dialog.close();else dialog.removeAttribute('open');
 dialog.replaceChildren();
 if(allowResume&&tripResume&&activeScene==='ride'&&!metrics.contextLost&&!document.hidden)pauseFilm(false);
 tripResume=false
}
function quickAction(cmd,v,el){
 if(cmd==='closeTrip')return closeTrip();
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
 launchSummary();saveProgress()
}
function bindLaunch(){
 const d=dom('beforeTrip');
 d.addEventListener('cancel',e=>{e.preventDefault();closeTrip()});
 d.addEventListener('input',e=>{
  if(e.target.dataset.tune)setDial(e.target);
  if(e.target.dataset.tune==='volMusic'&&activeScene==='intro')unlockAudio()
 });
 d.addEventListener('change',e=>{if(e.target.dataset.tune)saveProgress()});
 d.addEventListener('click',e=>{
  if(e.target!==d)return;
  const r=d.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeTrip()
 });
 captionsStyle()
}
