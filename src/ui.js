// Pointer, key and touch controls all drive the same actions. Keep the campus
// free of floating objectives until the player asks for a walk.
let panelKey='',previousFocus=null,resumeSettingsLook=false,landmarkTimer=0,guideTimer=0,overlayStamp='',hudRefresh=0,miniRefresh=0;
let audioUp=false,voiceNow=null,concert=null,inConcert=false;
const soundscape=createAmbience();
const panelSections=[
 ['漫游',[['map','校园地图','map'],['scenery','取景地图鉴','scenery'],['trails','打卡路线','route'],['album','纪念相册','photo']]],
 ['校园生活',[['profile','我的角色','person'],['online','同学在线','people'],['school','我的学业','learn'],['dorm','我的寝室','home'],['cats','校园猫','cat']]],
 ['活动与荣誉',[['day','校园任务','tasks'],['events','校园活动','calendar'],['awards','成就称号','trophy']]],
 ['系统',[['settings','设置帮助','setting']]]
];
// A map jump and its first stamp refer to the same place. The stamp
// comes first when entering a room and last when landing outdoors.
function stampLandmark(name){
 const a=dom('landmark');
 if(a.hidden||!name||!a.textContent.includes(name))return false;
 a.querySelector('small').append(' · 已打卡');
 return true
}
function toast(msg,icon='hint',time=2720,photoPeer=''){
 if(!msg)return;
 let root=dom('messages'),line=document.createElement('div');
 for(const it of root.children)if(it.textContent===msg)return;
 if(icon==='pin'&&msg.startsWith('已打卡　')&&activeScene==='walk'){
  line.dataset.stamp=msg.slice('已打卡　'.length);
  if(stampLandmark(line.dataset.stamp))return
 }
 if(photoPeer)line.dataset.photoPeer=photoPeer;
 if(!photoPeer&&(['pin','flag','learn','check','cat','heart','train'].includes(icon)||msg.startsWith('解锁称号')||msg==='已下车'))line.dataset.field='1';
 // A previous entry prompt should not resurface after a shorter live notice.
 if(touched&&activeScene==='walk'){
  for(const note of root.querySelectorAll('.notice:not(.cover-luck,[data-photo-peer])'))note.remove()
 }
 line.className='notice';line.innerHTML=ico(icon,18)+'<span>'+esc(msg)+'</span>';root.append(line);
 if(!panelKey&&activeScene==='walk'&&
    (['eye','run','bike','flag','pin'].includes(icon)||msg.startsWith('欢迎回来，')))line.dataset.walk='1';
 while(root.children.length>3)root.firstElementChild.remove();
 setTimeout(()=>{line.classList.add('leave');setTimeout(()=>line.remove(),420)},time)
}
function showLandmark(title,label=''){
 const a=dom('landmark');
 const building=indoor&&stop(roomOrigin)?.name;
 if(building&&title.includes(building)&&label.includes(building))label='室内';
 a.hidden=displayOff||!profile.showLandmarks;a.innerHTML=`<small>${esc(label)}</small><strong>${esc(title)}</strong>`;
 for(const note of dom('messages').querySelectorAll('[data-stamp]'))if(stampLandmark(note.dataset.stamp))note.remove();
 a.getAnimations?.().forEach(anim=>anim.cancel());a.classList.remove('name-in');void a.offsetWidth;a.classList.add('name-in');
 clearTimeout(landmarkTimer);landmarkTimer=setTimeout(()=>a.hidden=true,3900)
}
// Only the first landing creates this invitation. A glance around or a
// dismissed movement tip leaves it open. Walk away without starting a route.
let arrivalStart=null;
function offerStory(){
 arrivalStart={x:walker.x,z:walker.z};
 dom('arrivalChoice').hidden=false
}
function leaveArrival(){
 if(!arrivalStart)return;
 arrivalStart=null;
 const choice=dom('arrivalChoice');
 if(choice.contains(document.activeElement))screenCanvas.focus({preventScroll:true});
 choice.hidden=true;
 if(dom('tutorial').dataset.hint==='welcome')dom('tutorial').hidden=true;
 arrivalHints.hide()
}
// Anchor the first-visit notes to the actual controls, including safe areas.
// Measure only while visible, never on the animation loop.
const arrivalHints=(()=>{
 let timer,observer;
 function hide(){
  if(!timer)return;
  clearTimeout(timer);timer=0;observer?.disconnect();observer=null;
  dom('arrivalHints').hidden=true
 }
 function place(){
  if(dom('arrivalHints').hidden)return;
  const rect=id=>dom(id).getBoundingClientRect();
  const frame=rect('hud'),edge=rect('hudHeader'),chat=rect('chatDock'),day=rect('dayGuide'),choice=rect('tutorial');
  for(const [id,target] of [['mapHint','minimap'],['weatherHint','weather']]){
   const tip=dom(id),anchor=rect(target);
   tip.hidden=!anchor.width;
   if(tip.hidden)continue;
   const w=tip.offsetWidth,y=anchor.bottom+16,cx=anchor.left+anchor.width/2;
   let l=min(edge.left,anchor.left),r=edge.right;
   if(id==='mapHint'){
    if(chat.width&&chat.top<y+tip.offsetHeight&&chat.bottom>y)l=max(l,chat.right+5)
   }else{
    if(day.width&&day.top<y+tip.offsetHeight&&day.bottom>y)r=min(r,day.left-6);
    if(touched&&choice.width)l=max(l,choice.right+5)
   }
   const x=clamp(cx-w/2,l,r-w);
   tip.style.left=Math.round(x-frame.left)+'px';
   tip.style.top=Math.round(y-frame.top)+'px';
   tip.style.setProperty('--point',Math.round(clamp(cx-x,10,w-12))+'px')
  }
 }
 function show(){
  if(!profile.showTips||displayOff||panelKey||creator||activeScene!=='walk'||!dom('walkNote').hidden)return;
  hide();dom('arrivalHints').hidden=false;place();
  if(window.ResizeObserver){
   observer=new ResizeObserver(place);
   for(const id of ['hud','hudHeader','minimap','weather','tutorial','dayGuide','chatDock'])observer.observe(dom(id))
  }
  timer=setTimeout(hide,8000)
 }
 return {show,hide}
})();
function guideBrief(k,always=false){
 if(!profile.showTips||displayOff||!dom('walkNote').hidden||!always&&profile.tipRead.includes(k))return;
 const hints={
 welcome:touched?'推摇杆移动，滑动看四周。':profile.dynamicLook?'WASD 走路，点击画面环顾\nTab 设置　L 释放鼠标\nM 地图与导览　T 校园任务':'WASD 走路，拖动鼠标环顾\nTab 设置　M 地图　T 校园任务',
 fly:touched&&!flightSprintNote(walker)?'点 ↑ 起飞，长按继续升高。按 ↓ 下降，在动作菜单里落地。':'空格上升，C 下降，再按 F 落地。',
 bike:touched?'摇杆转向，长按刹车。在动作菜单里下车。':'按 W 蹬车，A D 转向。下坡前按住空格刹车，按 B 下车。',
 room:touched?'靠近感兴趣的地方，点屏幕下方的提示。':'按 E 互动，靠近门口可以出门。也可以按 R 直接回到室外。',
 minimal:touched?'轻点右上角眼睛图标恢复界面。':'按 H 恢复界面，按 Tab 打开设置。',
 fps:'移动鼠标环顾四周。\nTab 打开设置　L 释放鼠标',
 fallback:'浏览器未允许锁定，鼠标仍能转动视角。\nTab 打开设置　L 停止跟随'
 };
 const t=dom('tutorial');if(!hints[k])return;
 if(k!=='welcome')arrivalHints.hide();
 const start=k==='welcome'&&!arrivalStart?btn('day','校园任务','','try-day'):'';
 const tip=touched?esc(hints[k]):esc(walkHelp(hints[k])).replace(/[A-Z0-9][A-Za-z0-9]*/g,'<kbd>$&</kbd>');
 t.innerHTML=ico('hint',17)+'<span>'+tip+'</span>'+start+btn('lessTips','知道了');
 t.dataset.hint=k;t.hidden=false;if(!profile.tipRead.includes(k))profile.tipRead.push(k);
 clearTimeout(guideTimer);guideTimer=setTimeout(()=>t.hidden=true,k==='welcome'&&!touched?10400:6100)
}
function updateAudioMix(){
 soundscape.mixVolume(profile.volWorld/100,profile.volFX/100,profile.volMusic/100,profile.volVoice/100);
 syncCatVolume();
 if(concert){concert.volume=profile.volMusic/100;concert.muted=!profile.audio||!profile.volMusic}
 if(voiceNow){voiceNow.volume=profile.volVoice/100;voiceNow.muted=!profile.audio||!profile.volVoice}
}
function unlockAudio(){
 if(!profile.audio)return;
 // A queued early tap can leave the context suspended until a fresh gesture.
 audioUp=soundscape.enable(true);
 if(audioUp&&activeScene==='intro')soundscape.opening()
}
function soundCue(name){if(profile.audio&&audioUp)soundscape.play(name)}
function stopVoice(){
 if(voiceNow){voiceNow.pause();voiceNow=null;soundscape.voice(false)}
}
function guardVoice(key,offset=0){
 if(!profile.audio||!CAMPUS_VOICE[key])return;
 stopVoice();voiceNow=new Audio(CAMPUS_VOICE[key]);
 const v=voiceNow;
 v.volume=profile.volVoice/100;v.muted=!profile.volVoice;
 v.onplaying=()=>{if(voiceNow===v)soundscape.voice(true)};
 v.onpause=()=>{if(voiceNow===v)soundscape.voice(false)};
 const finish=()=>{if(voiceNow===v){voiceNow=null;soundscape.voice(false)}};
 v.onended=v.onerror=finish;
 // Seeking in the film also seeks the line, including on engines that
 // defer their first seek until the media metadata has loaded.
 if(offset>.025){
  const align=()=>{if(voiceNow===v)try{v.currentTime=offset}catch{}};
  if(v.readyState)align();else v.addEventListener('loadedmetadata',align,{once:true})
 }
 v.play().catch(e=>{if(e.name!=='AbortError')finish()})
}
function playConcert(on){
 inConcert=on;
 if(activeScene==='walk')tickSounds();
 if(!on){if(concert)concert.pause();concert=null;return}
 soundscape.hush();
 if(!CAMPUS_VOICE.lake)return;
 if(!concert){concert=new Audio(CAMPUS_VOICE.lake);concert.volume=profile.volMusic/100;concert.muted=!profile.volMusic;concert.loop=true}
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
function freeWalkMusic(){
 return activeScene==='walk'&&!mode&&!panelKey&&!indoor&&!walker.fly&&!creator&&
   !voiceNow&&!inConcert&&!catAudioFocus()&&!nowChatting&&!modulesUI.events?.playing()
}
function tickSounds(){
 if(!profile.audio||!audioUp)return;
 if(!freeWalkMusic())soundscape.hush();
 const p=walker,outside=!indoor&&!panelKey&&!creator&&!inConcert&&!catAudioFocus()&&!modulesUI.events?.playing();
 soundscape.update({x:p.x,z:p.z,yaw:p.yaw,floor:p.floor,
  walkMusic:profile.walkMusic&&outside&&(!mode||mode.kind==='bus'),
  // Keep the water score in sync while composing a photo, then fade in review.
  fountainClock:outside&&(!mode||mode.kind==='camera'&&!mode.review)?elapsed:null,altitude:p.fly?p.y-p.floor:0,
  traffic:!mode&&!indoor&&!panelKey&&!inConcert&&!p.fly?B.traffic?.nearby:null,
  speed:mode?.kind==='bus'?mode.sample?.speed||0:panelKey?0:p.speed,
  night,indoor,ride:mode?.kind==='bus',season,bike:p.bike,standing:p.grounded&&!p.fly})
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
function clearWalkNotices(){
 for(const el of dom('messages').querySelectorAll('[data-walk]'))el.remove()
}
function revealActiveChapter(){
 const tabs=dom('tabs'),focus=document.activeElement,nearest={block:'nearest',inline:'nearest'};
 // Resizing can move the keyboard cursor below the fold, or leave it
 // on a chapter that the reader has not opened yet.
 if(tabs.scrollWidth>tabs.clientWidth||tabs.scrollHeight>tabs.clientHeight)
  (tabs.querySelector('button:focus-visible')||tabs.querySelector('.is-active'))?.scrollIntoView(nearest);
 if(focus?.matches('#settingsBody :focus-visible'))focus.scrollIntoView(nearest)
}
function openPage(key,opts={}){
 if(activeScene!=='walk'||creator||!key)return;
 if(key==='gate')leaveArrival();
 arrivalHints.hide();
 mobileHUD.close();
 if(!panelKey){
  clearWalkNotices();
  previousFocus=document.activeElement;
  // After a pointer click, Space belongs to jumping / braking / flight.
  // Retain a button only when keyboard navigation gave it visible focus.
  if(previousFocus?.matches?.('button:not(:focus-visible)'))previousFocus=screenCanvas
 }
 toursUI.dismiss();
 cancelCapture();modulesUI[panelKey]?.unmount?.(key);
 const p=dom('page'),wrapper=dom('panel'),book=dom('book'),sy=opts.keep?p.scrollTop:0;
 // Settings redraws (e.g. switching tabs) must preserve the original mouse state.
 if(key!==panelKey)resumeSettingsLook=!panelKey&&key==='settings'&&freeMouse.active();
 const oldKey=panelKey;panelKey=key;freeMouse.release();hideChat();releaseMotion();
 // Cancel and chapter changes dismiss a pending import just like Escape.
 if(oldKey==='restore'&&key!=='restore')pendingSave=null;
 dom('tutorial').hidden=true;dom('landmark').hidden=true;dom('chatLine').hidden=true;dom('overhead').replaceChildren();
 if(oldKey!==key)soundCue('page');
 let section=({framing:'album',gate:'day',lesson:'school',curriculum:'school',elect:'school',lunch:'trails',restore:'settings',weather:'scenery',gestures:'profile',note:'trails',notes:'trails',bus:'trails',tours:'trails',contact:'online',report:'online',transfer:'online',focus:'school',bridgegame:'school',catclub:'cats'})[key]||key;
 const tabs=dom('tabs'),focus=document.activeElement;
 // After keyboard navigation, Tab should continue from the chosen chapter.
 // The book itself owns the Tab shortcut only when opened from the scene.
 const byKey=oldKey&&focus?.matches?.('#book button:focus-visible')&&
  (tabs.contains(focus)||key==='settings'&&oldKey!==key);
 if(!tabs.childElementCount)tabs.innerHTML='<button class="tab-head" data-act="page" data-val="profile">'+campusEmblem+'<strong>云游大工</strong></button>'+
  panelSections.map(([label,items])=>'<div class="tab-group" role="group" aria-label="'+label+'">'+
   items.map(([k,name,icon])=>btn('page',name,icon,'',k)).join('')+'</div>').join('');
 for(const tab of tabs.querySelectorAll('button:not(.tab-head)')){
  const current=tab.dataset.val===section;
  tab.classList.toggle('is-active',current);
  if(current)tab.setAttribute('aria-current','page');else tab.removeAttribute('aria-current');
 }
 // Fix the layout before revealing/focusing the book. A key press on a
 // hybrid device must not resize an already open touch settings window.
 book.dataset.chapter=key;
 if(oldKey!==key){
  const phone=key==='settings'&&touched;
  book.classList.toggle('touch-settings',phone);
  book.classList.toggle('in-handbook',phone&&!!oldKey)
 }
 p.className='sheet-'+key;
 p.innerHTML=pageMarkup(key);
 if(key==='settings')syncSettings();
 if(key==='scenery'||key==='weather'||key==='framing')scenicWalk.mount(p);
 wrapper.hidden=false;
 const target=byKey&&tabs.querySelector('.is-active')||book;
 target.focus({preventScroll:true});
 if(key==='map')hookMap();
 if(key==='online'||key==='contact'||key==='report')mountCommunity(key);
 modulesUI[key]?.mount?.();
 p.scrollTop=sy;
 if(oldKey!==key)revealActiveChapter();
 tickSounds()
}
function closePage({resumeLook=false}={}){
 if(!panelKey)return;
 cancelCapture();const old=panelKey;panelKey='';
 modulesUI[old]?.unmount?.();if(old==='map')mapState.pointer=null;
 if(old==='restore')pendingSave=null;
 dom('panel').hidden=true;dom('page').replaceChildren();releaseMotion();
 if(previousFocus?.isConnected&&previousFocus!==document.body)previousFocus.focus({preventScroll:true});
 previousFocus=null;
 if(!mode&&activeScene==='walk')updateHUD(true);
 if(resumeLook&&resumeSettingsLook)freeMouse.acquire();
 resumeSettingsLook=false
}
function setImmersive(on){
 displayOff=!!on;profile.immersive=displayOff;saveProgress();
 if(activeScene==='walk'){
  if(on&&!touched)toast(walkHelp('按 H 恢复界面'),'eye',1900);
  dom('tutorial').hidden=true;dom('landmark').hidden=true;updateHUD(true)
 }
}
// Keep the pressed element, pointer capture and keyboard focus through peer
// updates and resizes. Only the row whose available actions changed remounts.
const toolMarkup=new Map();
function paintTools(id,html){
 if(toolMarkup.get(id)===html)return false;
 dom(id).innerHTML=html;
 toolMarkup.set(id,html);
 return true
}
function renderTools(){
 refreshKeyTips();
 const p=walker,a=net.status(),home=net.worldAvailable(),flight=p.flyReady||p.fly;
 const tutorial=dom('tutorial');
 if(!tutorial.hidden&&((tutorial.dataset.hint==='bike'&&!p.bike)||(tutorial.dataset.hint==='fly'&&!flight)||
   (tutorial.dataset.hint==='welcome'&&(p.bike||flight))))tutorial.hidden=true;
 const onlineCount=displayOnlineCount(a,net.social());
 const staff=a.online?(!touched&&home&&innerWidth>660?'主世界 ':'')+onlineCount:
  a.waiting?'断网':a.state==='retrying'?'重连':a.state==='connecting'?'连接中':a.state==='error'?'未连接':home?'单人':'联机';
 const first=compactBtn('online','','people','O','peopleCount');
 const cameraKey=dom('lookCamera'),observing=!!p.inspection;
 const exitKeys=observing?keyName('H')+' Escape':null;
 if(cameraKey.getAttribute('aria-pressed')!==String(observing)||cameraKey.getAttribute('aria-keyshortcuts')!==exitKeys){
  cameraKey.setAttribute('aria-pressed',String(observing));
  if(exitKeys)cameraKey.setAttribute('aria-keyshortcuts',exitKeys);
  else cameraKey.removeAttribute('aria-keyshortcuts');
  cameraKey.title=observing?walkHelp('再点一下或按 H、Esc 退出观察，开始移动 3 秒后自动回正'):'拖动摄像头观察角色，轻点看正面，再点回正'
 }
 // Keep weather and settings mounted across player-count and travel updates.
 // A live refresh must not interrupt a tap or steal the keyboard focus.
 const actions=dom('utilityActions');
 const book=compactBtn('handbook','手册','book','J','journal');
 const eye=compactBtn('immersive','沉浸','eye','H','circle-icon');
 const install=campusCopy.canInstall?compactBtn('offlineInstall','添加到桌面','phone','','install-game'):'';
 const rebuilt=paintTools('utilityActions',first+(touched?
  '<div class="tool-tray">'+book+eye+mobileHUD.fullButton()+install+'</div>':
  (a.online?compactBtn('chat','聊天','chat','↵','chat-quick'):'')+
  compactBtn('camera','拍照','camera','P','photo-quick')+book+eye+install));
 const peers=actions.firstElementChild;
 peers.classList.toggle('live',a.online);
 const label=peers.querySelector('span');
 if(label.textContent!==String(staff))label.textContent=staff;
 const status=a.online?(home?'主世界':'房间')+' · '+onlineCount+' 人在线':a.message;
 peers.setAttribute('aria-label','同学在线 · '+status);
 peers.title=status+(onlineCount>a.count?'（退出后保留 3 分钟）':'')+(touched?'':'  按 '+keyName('O')+' 查看');
 if(rebuilt&&!touched&&a.online){
  const hint=document.createElement('small');
  hint.className='roster-key';
  hint.append('按 ',peers.querySelector('kbd'),' 查看');
  peers.append(hint)
 }
 renderChatDock();
 let items=[['map','地图','map','M','mobile-map'],['angle',p.third?'第一人称':'第三人称','viewpoint','V',p.third?'lit':'']];
 if(!indoor){
  if(!flight)items.push(['bike',p.bike?'下车':'骑车','bike','B',p.bike?'lit':'']);
  if(p.bike)items.push(['bell',touched?'车铃':'响铃','bell','G','']);
  else items.push(['fly',p.fly?'落地':p.flyReady?'取消':'飞行','fly','F',flight?'lit':''])
 }else items.push(['exit','回校园','door','R','']);
 if(!flight&&!p.bike)items.push(['gestures','动作','wave','X','']);
 items.push(['camera','拍照','camera','P','mobile-camera']);
 paintTools('actionbar',items.map(row=>compactBtn(...row)).join(''));
 // A speed toggle can fire while the other thumb is holding a brake or
 // a flight key. Change pressed state in place, not the row of controls.
 let extra=compactBtn('sprint',p.bike||flight?'加速':'奔跑','run');
 if(flight)extra+=compactBtn('hold','上升','up','','','Space')+compactBtn('hold','下降','down','','','KeyC');
 else if(p.bike)extra+=compactBtn('hold','刹车','brake','','','Space');
 else extra+=compactBtn('hop','跳跃','jump');
 paintTools('touchExtra',extra);
 const sprint=dom('touchExtra').firstElementChild;
 if(sprint.getAttribute('aria-pressed')!==String(sprintLock)){
  sprint.classList.toggle('lit',sprintLock);
  sprint.setAttribute('aria-pressed',String(sprintLock));
  sprint.title=p.bike||flight?(sprintLock?'恢复常速':'加速'):(sprintLock?'切换为步行':'切换为奔跑')
 }
 // Keep the legend mounted for the entire ride, including subsequent trips.
 // Real key labels come from the same bindings as the input router.
 const travel=dom('travel');
 travel.hidden=!flight&&!p.bike;
 if(travel.hidden)put('travel','');
 const key=k=>'<kbd>'+esc(keyName(k))+'</kbd>';
 const bikeKeys=touched?'':`<span class="pedal">${key('W')} 骑行</span>
  <span class="steer">${key('A')}${key('D')} 转向</span>
  <span class="brake"><kbd>空格</kbd> 刹车</span>`;
 paintTools('travel',p.bike?`<span class="velo"><strong id="bikeSpeed">0</strong> km/h</span>${bikeKeys}`:'');
 if(!touched){
  for(const b of dom('hud').querySelectorAll('#actionbar button,#utilities button')){
   const hotkey=b.querySelector('kbd')?.textContent;
   if(hotkey)b.setAttribute('aria-keyshortcuts',hotkey==='↵'?'Enter':hotkey)
  }
  for(const id of ['minimap','place'])dom(id).setAttribute('aria-keyshortcuts',keyName('M'));
  dom('backUI').setAttribute('aria-keyshortcuts',keyName('H'));
  dom('dayGuide').setAttribute('aria-keyshortcuts',keyName('T'))
 }
 const hud=dom('hud');hud.classList.toggle('immersive',displayOff);hud.classList.toggle('isRiding',p.bike);hud.classList.toggle('isTouch',touched);
 hud.classList.toggle('isInside',!!indoor);
 hud.classList.toggle('isLeft',profile.boolLeft);
 mobileHUD.sync();
 dom('reticle').hidden=!profile.showReticle||observing;
 dom('fpsCounter').hidden=!profile.statsView;
 dom('backUI').hidden=!displayOff;dom('minimap').hidden=!!indoor||!profile.showCompass;
 updateSkyButton()
}
function updateSkyButton(){
 const weather=dom('weather'),clock=campusWeather.timeText(),source=weatherUI.source();
 const current=campusWeather.icon,name=touched?weatherUI.condition(current):seasons[season];
 const when=touched?clock:campusWeather.lightText(clock);
 const sky=when?name+' · '+when:name;
 const icon=current||(clock?night>.71?'moon':campusWeather.clock==='sunrise'?'sunrise':night>.1?'dusk':'sun':
  period===0?'sun':period===3?'moon':'dusk');
 if(weather.textContent!==sky||weather.dataset.iconName!==icon||weather.dataset.sky!==campusWeather.weather||weather.dataset.source!==source){
  if(weather.dataset.iconName!==icon){
   weather.innerHTML=ico(icon,19)+'<span></span>'+ico('right',13);
   weather.dataset.iconName=icon
  }
  weather.dataset.sky=campusWeather.weather;
  const label=weather.querySelector('span'),timed=campusWeather.clock==='auto';
  weather.classList.toggle('timed',timed);
  if(touched&&clock){
   const gap=document.createElement('span');
   gap.className='sky-gap';gap.textContent=' · ';
   label.replaceChildren(name,gap,clock)
  }else if(timed){
   const seasonName=document.createElement('span');
   seasonName.textContent=name+' · ';
   label.replaceChildren(seasonName,clock)
  }else label.textContent=sky;
  weather.dataset.source=source;
  weather.title=source+' · 切换季节、天气和光线';
  weather.setAttribute('aria-label',sky+'，'+weather.title)
 }
}
function updateHUD(force=false){
 if(!finished||activeScene!=='walk'||mode||panelKey||creator)return;
 // Use the scene's frame timestamp. Carry the radar deadline forward so
 // rounding and high-refresh displays don't turn a 60 Hz target into 30 Hz.
 const now=metrics.prev;
 if(force||now>=hudRefresh){
  hudRefresh=now+140;
  updateWalkInfo(force)
 }
 if(!nowChatting&&(force||now+.8>=miniRefresh)){
  const step=1000/(visualOptions.conserve?30:60);
  if(force||!miniRefresh||now-miniRefresh>=step)miniRefresh=now;
  miniRefresh+=step;
  paintMini()
 }
}
function updateWalkInfo(force){
 const p=walker;
 if(arrivalStart&&(p.fly||p.flyReady||p.bike||indoor||route||profile.extras.gate||
    dist2(p.x,p.z,arrivalStart.x,arrivalStart.z)>1.2**2))leaveArrival();
 modulesUI.day.updateLight();
 walkRecovery.remember();
 const a=net.status(),tag=[a.count,a.state,a.waiting,net.social().total,net.social().presenceCount,indoor,p.bike,p.flyReady,p.fly,p.third,!!p.inspection,sprintLock,period,sunSlot,season,displayOff,profile.showCompass].join('|');
 if(force||overlayStamp!==tag){renderTools();overlayStamp=tag}
 else if(campusWeather.clock==='auto'||campusWeather.weather==='auto')updateSkyButton();
 if(!indoor&&!p.fly){
  const near=closestStop(p.x,p.z);
  if(near.d<visitRadius(near.s)&&abs(p.floor-floorAt(near.s.x,near.s.z))<2.87){
   visitStop(near.s.id);
   if(profile.audio&&audioUp&&p.grounded&&p.speed>.23&&freeWalkMusic())
    soundscape.landmark(near.s.id,night,elapsed)
  }
 }
 put('loc',indoor?interiorName():locateName(p.x,p.z));
 scanActivities();routeUpdate();modulesUI.day.hud();toursUI.hud();
 if(p.flyReady)put('travel',touched?'点 ↑ 起飞':'按空格起飞');
 if(p.fly){
  const height=max(0,p.y-p.floor),note=flightSprintNote(p);
  put('travel','离地 '+(height<10?height.toFixed(1):round(height))+' m'+(note?'　'+note:''))
 }
 if(p.bike){
  const speed=round(p.speed*3.6),travel=dom('travel');
  put('bikeSpeed',speed);
  const braking=!!held('Space');
  travel.classList.toggle('braking',braking);
  dom('touchExtra').classList.toggle('braking',braking);
  travel.style.setProperty('--speed',min(100,round(speed*100/60))+'%')
 }else dom('touchExtra').classList.remove('braking');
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
