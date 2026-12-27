// Pointer, key and touch controls all drive the same actions. Keep the campus
// free of floating objectives until the player asks for a walk.
let panelKey='',previousFocus=null,landmarkTimer=0,guideTimer=0,overlayStamp='',hudRefresh=0,miniRefresh=0;
let audioUp=false,voiceNow=null,concert=null,inConcert=false;
const soundscape=createAmbience();
const panelSections=[
 ['map','校园地图','map'],['profile','我的校园卡','person'],['day','校园任务','tasks'],['online','同学在线','people'],['trails','打卡路线','route'],['school','我的学业','learn'],
 ['dorm','我的寝室','home'],['cats','校园猫','cat'],['events','校园活动','calendar'],['awards','成就称号','trophy'],['album','纪念相册','photo'],['settings','设置帮助','setting']
];
function toast(msg,icon='hint',time=2720,photoPeer=''){
 if(!msg)return;
 let root=dom('messages'),line=document.createElement('div');
 for(const it of root.children)if(it.textContent===msg)return;
 if(photoPeer)line.dataset.photoPeer=photoPeer;
 if(!photoPeer&&(['pin','flag','learn','check','cat','heart','train'].includes(icon)||msg.startsWith('解锁称号')))line.dataset.field='1';
 line.className='notice';line.innerHTML=ico(icon,18)+'<span>'+esc(msg)+'</span>';root.append(line);
 while(root.children.length>3)root.firstElementChild.remove();
 setTimeout(()=>{line.classList.add('leave');setTimeout(()=>line.remove(),420)},time)
}
function showLandmark(title,label=''){
 const a=dom('landmark');
 a.hidden=displayOff||!profile.showLandmarks;a.innerHTML=`<small>${esc(label)}</small><strong>${esc(title)}</strong>`;
 a.getAnimations?.().forEach(anim=>anim.cancel());a.classList.remove('name-in');void a.offsetWidth;a.classList.add('name-in');
 clearTimeout(landmarkTimer);landmarkTimer=setTimeout(()=>a.hidden=true,3900)
}
function guideBrief(k,always=false){
 if(!profile.showTips||displayOff||!always&&profile.tipRead.includes(k))return;
 const hints={
 welcome:touched?'推摇杆走路，滑动空白处看风景。':profile.dynamicLook?'按 WASD 走路，点画面用鼠标看四周，Esc 放开鼠标。按 M 打开地图，按 T 领校园任务。':'按 WASD 走路，按住鼠标拖动看四周。按 M 打开地图，按 T 领校园任务。',
 fly:touched?'用摇杆移动，按箭头升降。再点落地就能回到地面。':'空格上升，C 下降。'+(profile.toggleRun?'点按 Shift 切换加速':'按住 Shift 加速')+'，F 落地。',
 bike:touched?'推摇杆骑行，左右打方向。点车铃提醒前面的同学。':'W 骑行，A D 转向，空格刹车，G 响铃，B 下车。',
 room:touched?'靠近感兴趣的地方，点屏幕下方的提示。':'按 E 互动，靠近门口可以出门。也可以按 R 直接回到室外。',
 minimal:touched?'轻点右上角眼睛图标恢复界面。':'按 H 恢复界面，Esc 可以释放鼠标。',
 fps:'鼠标已接管视角，按 Esc 释放。按 M 打开地图，按 T 领校园任务。',
 fallback:'浏览器未允许锁定。鼠标仍能转动视角，按 Esc 停止跟随。'
 };
 const t=dom('tutorial');if(!hints[k])return;
 const start=touched&&k==='welcome'?btn('day','校园任务','','try-day'):'';
 t.innerHTML=ico('hint',17)+'<span>'+esc(touched?hints[k]:walkHelp(hints[k]))+'</span>'+start+btn('lessTips','知道了','','');
 t.hidden=false;if(!profile.tipRead.includes(k))profile.tipRead.push(k);
 clearTimeout(guideTimer);guideTimer=setTimeout(()=>t.hidden=true,k==='welcome'?10400:6100)
}
function updateAudioMix(){
 soundscape.mixVolume(profile.volWorld/100,profile.volFX/100);
 if(concert)concert.volume=profile.volMusic/100;
 if(voiceNow)voiceNow.volume=profile.volVoice/100;
}
function unlockAudio(){
 if(profile.audio&&!audioUp)audioUp=soundscape.enable(true);
}
function soundCue(name){if(profile.audio&&audioUp)soundscape.play(name)}
function stopVoice(){if(voiceNow){voiceNow.pause();voiceNow=null}}
function guardVoice(key,offset=0){
 if(!profile.audio||!CAMPUS_VOICE[key])return;
 stopVoice();voiceNow=new Audio(CAMPUS_VOICE[key]);voiceNow.volume=profile.volVoice/100;
 const v=voiceNow;
 v.onended=v.onerror=()=>{if(voiceNow===v)voiceNow=null};
 // Seeking in the film also seeks the greeting, including on engines that
 // defer their first seek until the media metadata has loaded.
 if(offset>.025){
  const align=()=>{if(voiceNow===v)try{v.currentTime=offset}catch{}};
  if(v.readyState)align();else v.addEventListener('loadedmetadata',align,{once:true})
 }
 v.play().catch(()=>{})
}
function playConcert(on){
 inConcert=on;
 if(!on){if(concert)concert.pause();concert=null;return}
 if(!CAMPUS_VOICE.lake)return;
 if(!concert){concert=new Audio(CAMPUS_VOICE.lake);concert.volume=profile.volMusic/100;concert.loop=true}
 if(profile.audio)concert.play().catch(()=>{if(profile.audio)toast('点一下声音开关，再进入音乐会','sound')});
}
function paintSoundButtons(){
 for(const b of document.querySelectorAll('.soundKey')){
  b.innerHTML=ico(profile.audio?'sound':'mute',19);
  b.title=profile.audio?'关闭声音':'开启声音';b.setAttribute('aria-label',b.title)
 }
}
function setSound(on){
 const changed=profile.audio!==!!on;
 profile.audio=!!on;updateAudioMix();
 if(on){unlockAudio();if(!audioUp)toast('当前浏览器无法播放环境音','mute');if(inConcert)playConcert(true)}
 else{audioUp=soundscape.enable(false);stopVoice();concert?.pause()}
 if(activeScene==='ride'&&on&&changed)introState.voice=false;
 if(calling?.audio)calling.audio.muted=!on;
 paintSoundButtons();saveProgress()
}
function tickSounds(){
 if(!profile.audio||!audioUp)return;
 const p=walker;
 soundscape.update({x:p.x,z:p.z,speed:mode?.kind==='bus'?mode.sample?.speed||0:panelKey?0:p.speed,night,indoor,ride:mode?.kind==='bus',season,bike:p.bike,standing:p.grounded&&!p.fly})
}
function ringBell(){
 if(!walker.bike)return;
 unlockAudio();soundCue('bell');B.traffic?.ringBell?.(walker);count('bell')
}
function pageMarkup(key){
 if(key==='map')return mapPanel();
 if(modulesUI[key]?.page)return modulesUI[key].page();
 if(key==='school')return schoolPage();
 if(key==='lunch')return lunchPage();
 if(key==='lesson')return lessonPage();
 if(key==='elect')return electionPage();
 if(['online','contact','report'].includes(key))return communityPage(key);
 return diaryPage(key)
}
function openPage(key,opts={}){
 if(activeScene!=='walk'||creator||!key)return;
 if(!panelKey)previousFocus=document.activeElement;
 cancelCapture();modulesUI[panelKey]?.unmount?.(key);
 const p=dom('page'),wrapper=dom('panel'),sy=opts.keep?p.scrollTop:0;
 const oldKey=panelKey;panelKey=key;freeMouse.release();hideChat();releaseMotion();
 dom('tutorial').hidden=true;dom('landmark').hidden=true;dom('chatLine').hidden=true;dom('overhead').replaceChildren();
 if(oldKey!==key)soundCue('page');
 let section=({lesson:'school',curriculum:'school',elect:'school',lunch:'trails',restore:'settings',weather:'settings',gestures:'profile',note:'trails',notes:'trails',bus:'trails',contact:'online',report:'online',transfer:'online',focus:'school',bridgegame:'school',catclub:'cats'})[key]||key;
 const tabs=dom('tabs');
 if(!tabs.childElementCount)tabs.innerHTML='<button class="tab-head" data-act="page" data-val="profile">'+campusEmblem+'<strong>云游大工</strong></button>'+
  panelSections.map(([k,name,icon])=>btn('page',name,icon,'',k)).join('')+'<small>凌 水 校 区</small>';
 for(const tab of tabs.querySelectorAll('button:not(.tab-head)')){
  const current=tab.dataset.val===section;
  tab.classList.toggle('is-active',current);
  if(current)tab.setAttribute('aria-current','page');else tab.removeAttribute('aria-current');
 }
 p.className='sheet-'+key;
 p.innerHTML=pageMarkup(key);
 wrapper.hidden=false;dom('book').focus({preventScroll:true});
 dom('book').dataset.chapter=key;
 if(key==='map')hookMap();
 if(key==='online'||key==='contact'||key==='report')mountCommunity(key);
 modulesUI[key]?.mount?.();
 p.scrollTop=sy;
 if(tabs.scrollWidth>tabs.clientWidth){
  const sel=tabs.querySelector('.is-active');if(sel)tabs.scrollLeft=sel.offsetLeft-(tabs.clientWidth-sel.offsetWidth)*.5;
 }
 tickSounds()
}
function closePage(){
 if(!panelKey)return;
 cancelCapture();const old=panelKey;panelKey='';
 modulesUI[old]?.unmount?.();if(old==='map')mapState.pointer=null;
 if(old==='restore')pendingSave=null;
 dom('panel').hidden=true;dom('page').replaceChildren();releaseMotion();
 if(previousFocus?.isConnected&&previousFocus!==document.body)previousFocus.focus({preventScroll:true});
 previousFocus=null;
 if(!mode&&activeScene==='walk')updateHUD(true)
}
function setImmersive(on){
 displayOff=!!on;profile.immersive=displayOff;saveProgress();
 if(activeScene==='walk'){
  if(on&&!touched)toast(walkHelp('按 H 恢复界面'),'eye',1900);
  dom('tutorial').hidden=true;dom('landmark').hidden=true;updateHUD(true)
 }
}
function renderTools(){
 refreshKeyTips();
 const p=walker,a=net.status(),home=net.worldAvailable();
 const staff=a.online?(home&&innerWidth>=378?'主世界 ':'')+a.count:
  a.waiting?'断网':a.state==='retrying'?'重连':a.state==='connecting'?'连接中':a.state==='error'?'未连接':home?'单人':'联机';
 const first=compactBtn('online',staff,'people','O','peopleCount'+(a.online?' live':''));
 const title=touched?'手册':'校园手册';
 dom('utilities').innerHTML=first+(a.online?compactBtn('chat','聊天','chat','↵','chat-quick'):'')+
  compactBtn('camera','拍照','camera','P','photo-quick')+
  compactBtn('page',title,'book','J','journal','profile')+
  compactBtn('immersive','沉浸','eye','H','circle-icon')+
  compactBtn('settings','设置','setting','','circle-icon');
 const peers=dom('utilities').firstElementChild;
 const status=a.online?(home?'主世界':'房间')+' · '+a.count+' 人在线':a.message;
 peers.setAttribute('aria-label','同学在线 · '+status);
 peers.title=status+(touched?'':'  '+keyName('O'));
 let items=[['map','地图','map','M','mobile-map'],['angle',p.third?'第一人称':'第三人称','eye','V',p.third?'lit':'']];
 if(!indoor){
  if(!p.fly)items.push(['bike',p.bike?'下车':'骑车','bike','B',p.bike?'lit':'']);
  if(p.bike)items.push(['bell','车铃','bell','G','']);
  else items.push(['fly',p.fly?'落地':'飞行','fly','F',p.fly?'lit':''])
 }else items.push(['exit','回校园','door','R','']);
 if(!p.fly&&!p.bike)items.push(['gestures','动作','wave','X','']);
 items.push(['camera','拍照','camera','P','mobile-camera']);
 dom('actionbar').innerHTML=items.map(row=>compactBtn(...row)).join('');
 let extra=compactBtn('sprint',sprintLock?'减速':'加速','run','',sprintLock?'lit':'');
 if(p.fly)extra+=compactBtn('hold','上升','up','','','Space')+compactBtn('hold','下降','down','','','KeyC');
 else if(p.bike)extra+=compactBtn('hold','刹车','down','','','Space');
 else extra+=compactBtn('hop','跳跃','up');
 dom('touchExtra').innerHTML=extra;
 const hud=dom('hud');hud.classList.toggle('immersive',displayOff);hud.classList.toggle('isRiding',p.bike);hud.classList.toggle('isTouch',touched);
 hud.classList.toggle('isInside',!!indoor);
 hud.classList.toggle('isLeft',profile.boolLeft);
 dom('reticle').hidden=!profile.showReticle;
 dom('fpsCounter').hidden=!profile.statsView;
 dom('backUI').hidden=!displayOff;dom('minimap').hidden=!!indoor||!profile.showCompass;
 dom('weather').innerHTML=ico(period<2?'sun':'moon',16)+'<span>'+seasons[season]+' · '+(schoolLight[sunSlot]?.label||periods[period])+'</span>';
}
function updateHUD(force=false){
 if(!finished||activeScene!=='walk'||mode||panelKey||creator)return;
 const p=walker,now=performance.now();
 if(!force&&now<hudRefresh)return;
 hudRefresh=now+140;
 modulesUI.day.updateLight();
 const a=net.status(),tag=[a.count,a.state,a.waiting,net.social().total,indoor,p.bike,p.fly,p.third,sprintLock,period,sunSlot,season,displayOff,profile.showCompass].join('|');
 if(force||overlayStamp!==tag){renderTools();overlayStamp=tag}
 if(!indoor&&!p.fly){
  const near=closestStop(p.x,p.z);
  if(near.d<min(8.8,near.s.id==='ginkgo'?5.7:8.3)&&abs(p.floor-floorAt(near.s.x,near.s.z))<2.87)visitStop(near.s.id)
 }
 put('loc',indoor?interiorName():locateName(p.x,p.z));
 scanActivities();routeUpdate();modulesUI.day.hud();
 if(force||now>miniRefresh){miniRefresh=now+225;paintMini()}
 const travel=dom('travel');
 travel.hidden=!p.fly&&!p.bike;
 if(!travel.hidden)travel.textContent=p.fly?'离地 '+round(p.y-terrain(p.x,p.z))+' m':round(p.speed*3.6)+' km/h';
}
async function copyString(text){
 if(!text)return false;
 try{await navigator.clipboard.writeText(text);return true}
 catch(e){
  let ta=document.createElement('textarea');ta.value=text;ta.style.cssText='position:fixed;left:0;top:0;opacity:.01';
  document.body.append(ta);ta.focus();ta.select();let ok=false;
  try{ok=document.execCommand('copy')}catch(e){}ta.remove();return ok
 }
}
