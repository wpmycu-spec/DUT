// Keep the two touch menus independent of the live roster and game clock.
// Pointer capture stays on the original buttons while the world is updating.
const mobileHUD=(()=>{
 const hud=dom('hud'),header=dom('toggleHudHeader'),quick=dom('quickMenu');
 let menu='',touchMode=false,lastInput=0,idleTimer=0,taskTimer=0,lastTask='',viewTimer=0,viewWidth=innerWidth;
 const idleDelay=4600;
 function checkIdle(){
  idleTimer=0;
  if(!touched||hud.hidden||displayOff||menu||panelKey||nowChatting)return;
  const left=lastInput+idleDelay-performance.now();
  if(left>0||dragging||walker.inspection?.held||stick.pointer!=null||pressed.size||hud.querySelector(':focus-visible')){
   idleTimer=setTimeout(checkIdle,max(400,left));return
  }
  hud.classList.add('at-rest')
 }
 function wake(){
  if(!touched||hud.hidden)return;
  lastInput=performance.now();
  if(hud.classList.contains('at-rest'))hud.classList.remove('at-rest');
  if(!idleTimer)idleTimer=setTimeout(checkIdle,idleDelay)
 }
 function resting(){
  return touched&&hud.classList.contains('at-rest')&&!menu&&!dragging&&!pressed.size&&
   stick.pointer==null&&!walker.inspection?.held&&!walker.gesture&&!walker.fly&&!walker.jump&&walker.speed<.03
 }
 function button(el,open,label,icon){
  el.setAttribute('aria-expanded',String(open));
  el.title=(open?'收起':'展开')+label;
  el.setAttribute('aria-label',el.title);
  el.innerHTML=ico(open?'x':icon,21)
 }
 function show(next){
  if(next===menu)return;
  menu=next;
  if(next){
   hud.dataset.menu=next;
   releaseMotion();dom('tutorial').hidden=true
  }else delete hud.dataset.menu;
  button(header,next==='tools','顶部工具栏','menu');
  button(quick,next==='actions','动作菜单','grid');
  wake()
 }
 function close(restore=false){
  if(!menu)return;
  const trigger=menu==='tools'?header:quick;
  show('');
  if(restore)trigger.focus({preventScroll:true})
 }
 function toggle(cmd){
  if(!touched||displayOff||nowChatting||panelKey||hud.hidden)return;
  const next=cmd==='quickActions'?'actions':'tools';
  show(menu===next?'':next)
 }
 function task(key){
  // The walking distance changes every metre. Expand only on a new
  // objective, never on every progress tick.
  if(key===lastTask)return;
  lastTask=key;clearTimeout(taskTimer);
  hud.classList.toggle('task-peek',!!key&&touched);
  if(key&&touched)taskTimer=setTimeout(()=>hud.classList.remove('task-peek'),4100)
 }
 function sync(){
  if(touched&&hud.style.getPropertyValue('--thumb-scale')!==String(profile.thumbScale))
   hud.style.setProperty('--thumb-scale',profile.thumbScale);
  if(!touched||displayOff){close();hud.classList.remove('at-rest')}
  if(touched!==touchMode){
   touchMode=touched;
   if(touched)wake()
  }
 }
 const display=window.campusScreen;
 const shield=dom('rotatePhone'),turn=dom('turnScreen'),cancel=dom('cancelScreen');
 const portrait=matchMedia('(orientation: portrait)');
 let playing=false,waiting=null,resume=false,failed=false,requesting=false;
 function fullButton(){
  if(display.installed&&!display.full)return '';
  return compactBtn('fullscreen',display.full?'退出全屏':'全屏',display.full?'exitFull':'full')
 }
 async function landscape(){
  // A physical rotation is sufficient if this browser cannot lock.
  try{await screen.orientation?.lock?.('landscape')}catch(_){}
 }
 async function fullscreen(turning=false){
  if(display.full&&!turning){
   try{await (document.exitFullscreen||document.webkitExitFullscreen).call(document)}
   catch(_){toast('请使用浏览器的退出全屏功能。','full',4200)}
   return
  }
  if(requesting)return;
  requesting=true;
  const ok=await (display.early||display.request());
  display.early=null;requesting=false;
  failed=!ok;
  if(ok&&(turning||display.handheld))landscape();
  if(!ok&&!turning)toast('请使用浏览器的全屏功能。','full',4200);
  orient()
 }
 function requirePlay(next){
  const first=!playing;
  playing=true;
  if(!display.handheld||display.ready&&!portrait.matches){
   display.early=null;
   return true
  }
  // Hold the actual entry (including room join, film and creator) until
  // permission is granted. Never auto-request again after a user exits.
  waiting=next;
  if(first&&(display.early||navigator.userActivation?.isActive!==false))fullscreen(true);
  if(!requesting||portrait.matches)orient();
  return false
 }
 function endPlay(){
  playing=failed=false;waiting=null;
  orient()
 }
 function orient(){
  if(!dom('fatal').hidden)return;
  const rotate=display.handheld&&portrait.matches;
  const blocked=playing&&display.handheld&&!display.ready;
  const stop=rotate||blocked;
  if(stop){
   const canAsk=!display.ready&&display.supported;
   shield.classList.toggle('need-full',!rotate);
   turn.hidden=!canAsk&&!(rotate&&screen.orientation?.lock&&display.ready);
   cancel.hidden=!(waiting&&!creator&&activeScene==='intro'&&!introState.queue&&!rotate);
   put('rotateTitle',rotate?'请横屏游玩':waiting?'全屏进入校园':'已暂停漫游');
   put('turnScreen',rotate?(display.ready?'切换横屏':'全屏并旋转'):waiting?'全屏进入':'全屏继续');
   put('rotateHelp',rotate?'关闭竖屏锁定，将手机横过来':!canAsk?
    '当前浏览器无法全屏。请换用支持全屏的浏览器，或在 Safari 点「分享」→「添加到主屏幕」，再从图标打开。':
    failed?'请允许此页面全屏，再点一次下方按钮。若在应用内打开，请改用系统浏览器。':
    '手机需在横屏全屏模式下游玩');
  }
  if(stop!==shield.open||stop!==!!metrics.turnPhone){
   metrics.turnPhone=stop;
   metrics.next=metrics.prev=metrics.start=0;
   if(fieldRun)fieldRun.prev=0;
   if(stop){
    close();releaseMotion();hideChat();
    if(inField(document.activeElement))document.activeElement.blur();
    if(activeScene==='ride'&&!introState.paused){resume=true;pauseFilm(true)}
    if(dom('installGuide').open)dom('installGuide').close();
    shield.showModal()
   }else{
    shield.close();
    if(resume&&activeScene==='ride'&&!document.hidden)pauseFilm(false);
    resume=false;
    queueResize();wake()
   }
  }
  if(!stop&&waiting&&!document.hidden){
   const next=waiting;waiting=null;next()
  }
 }
 function bindRotation(){
  turn.addEventListener('click',()=>fullscreen(true));
  cancel.addEventListener('click',endPlay);
  shield.addEventListener('cancel',e=>e.preventDefault());
  for(const query of [...display.queries,portrait])query.addEventListener?.('change',orient);
  window.addEventListener('resize',orient);
  window.addEventListener('pageshow',orient);
  document.addEventListener('visibilitychange',orient);
  orient();
  if(display.ready&&display.handheld)landscape();
  document.body.classList.add('orientation-ready')
 }
 function viewportChanged(){
  clearTimeout(viewTimer);
  if(!touched||viewWidth!==innerWidth){
   viewWidth=innerWidth;
   queueResize()
  }else{
   // Browser chrome animates through many heights in quick succession.
   // Let CSS fill the screen during that motion. Reallocate WebGL and its
   // bloom buffers once, alongside the first stable frame.
   viewTimer=setTimeout(queueResize,110)
  }
 }
 // iOS can move only visualViewport while editing a name or searching
 // the map. Keep the active field above the keyboard without shrinking
 // the WebGL canvas or changing the scroll position of the whole page.
 let raised=null,raisedY=0,fieldFrame=0;
 function fitField(){
  fieldFrame=0;
  const vv=window.visualViewport,field=document.activeElement;
  const form=touched&&!nowChatting&&vv&&Math.abs(vv.scale-1)<.01&&innerHeight-vv.height>48&&
   field?.matches('textarea,input:not([type=range])')&&field.closest('.workshop,#book,#document');
  if(raised&&raised!==form){
   raised.style.removeProperty('translate');raised=null;raisedY=0
  }
  if(!form)return;
  const rect=field.getBoundingClientRect(),pad=max(0,min(12,(vv.height-rect.height)/2));
  const y=round(clamp(0,vv.offsetTop+pad-rect.top+raisedY,vv.offsetTop+vv.height-pad-rect.bottom+raisedY));
  if(raisedY!==y){
   form.style.translate=y?'0 '+y+'px':'';
   raised=y?form:null;raisedY=y
  }
 }
 function updateField(){
  if(!fieldFrame&&(raised||inField(document.activeElement)))fieldFrame=requestAnimationFrame(fitField)
 }
 function bind(){
  bindRotation();
  if(touched)put('pcExperience',!display.handheld||display.ready?'横屏游玩':
   display.supported?'横屏游玩 · 入校自动全屏':'请从主屏幕打开游戏');
  document.addEventListener('pointerdown',e=>{
   if(menu&&!e.target.closest?.('#quickMenu,#toggleHudHeader,#actionbar,#here,.tool-tray'))close();
   wake()
  },true);
  document.addEventListener('keydown',wake,true);
  // Browsers shrink or move the visual viewport independently of the
  // layout viewport. Keep the canvas stable while a text field has focus.
  function fit(){
   fitChatInput();updateField();
   if(!touched){
    document.body.style.removeProperty('--game-height');
    document.body.classList.remove('short-view','tight-view');
    return
   }
   if(inField(document.activeElement)||nowChatting)return;
   const vv=window.visualViewport;
   // Some browsers resize only visualViewport when the toolbars slide
   // in. A CSS height query alone would leave the full-size controls.
   const height=vv&&Math.abs(vv.scale-1)<.01?Math.round(vv.height):innerHeight;
   document.body.classList.toggle('short-view',height<320);
   document.body.classList.toggle('tight-view',height<232);
   if(vv&&Math.abs(vv.scale-1)<.01){
    // Prefer native dvh during rotation. A pixel measurement from the
    // previous orientation can otherwise survive for a frame.
    const size=CSS.supports('height','100dvh')&&Math.abs(vv.height-innerHeight)<1?'':Math.round(vv.height)+'px';
    if(document.body.style.getPropertyValue('--game-height')!==size){
     document.body.style.setProperty('--game-height',size);
     viewportChanged()
    }
   }
  }
  window.visualViewport?.addEventListener('resize',fit);
  window.visualViewport?.addEventListener('scroll',()=>{fitChatInput();updateField()});
  document.addEventListener('focusin',updateField);
  window.addEventListener('resize',fit);
  document.addEventListener('focusout',()=>requestAnimationFrame(fit));
  document.addEventListener('visibilitychange',()=>{
   if(document.hidden)close();
   else{fit();wake()}
  });
  const fullMode=matchMedia('(display-mode: fullscreen)'),hint=dom('fullscreenHint');
  let hintTimer;
  function refreshFullscreen(){
   orient();
   clearTimeout(hintTimer);
   hint.hidden=touched||activeScene!=='walk'||!(display.full||fullMode.matches);
   if(!hint.hidden){
    hint.textContent=walkHelp(profile.dynamicLook?'Tab 开关设置　｜　L 释放鼠标':'Tab 开关设置');
    hintTimer=setTimeout(()=>hint.hidden=true,4200)
   }
   if(panelKey==='settings'){
    const key=dom('page').querySelector('[data-act=fullscreen]');
    if(key)key.innerHTML=ico(display.full?'exitFull':'full',18)+(display.full?'退出全屏':'全屏')
   }else if(!hud.hidden)updateHUD(true);
   fit()
  }
  for(const name of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(name,refreshFullscreen);
  fullMode.addEventListener?.('change',refreshFullscreen);
  fit()
 }
 return {close,toggle,task,sync,bind,fullButton,fullscreen,requirePlay,endPlay,wake,resting,viewportChanged,orient,get expanded(){return !!menu}}
})();
