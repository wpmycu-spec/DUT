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
  if(left>0||dragging||stick.pointer!=null||pressed.size||hud.querySelector(':focus-visible')){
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
 const full=()=>document.fullscreenElement||document.webkitFullscreenElement;
 function fullButton(){
  return compactBtn('fullscreen',full()?'退出全屏':'全屏',full()?'exitFull':'full')
 }
 async function landscape(){
  // Browsers may require fullscreen or an installed application. A physical
  // rotation is always sufficient, even with no Screen Orientation API.
  try{await screen.orientation?.lock?.('landscape')}catch(_){}
 }
 async function fullscreen(turn=false){
  const root=document.documentElement;
  try{
   if(full()&&!turn){
    await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
    return
   }
   if(!full()){
    if(root.requestFullscreen)await root.requestFullscreen({navigationUI:'hide'});
    else if(root.webkitRequestFullscreen)await root.webkitRequestFullscreen();
    else throw Error('unavailable')
   }
   if(touched||turn)await landscape()
  }catch(_){
   if(!turn)toast(touched?'浏览器不支持当前全屏请求。可在主世界首页选择“添加到桌面”。':'请使用浏览器的全屏功能。','full',4200)
  }
 }
 function bindRotation(){
  const shield=dom('rotatePhone'),turn=dom('turnScreen');
  const portrait=matchMedia('(orientation: portrait)'),coarse=matchMedia('(pointer: coarse)');
  const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
  let resume=false;
  turn.hidden=!screen.orientation?.lock||!document.fullscreenEnabled;
  turn.addEventListener('click',async()=>{
   await fullscreen(true);
   if(shield.open)put('rotateHelp','若未自动旋转，请关闭竖屏锁定并横握手机')
  });
  shield.addEventListener('cancel',e=>e.preventDefault());
  function orient(){
   const stop=portrait.matches&&(coarse.matches||navigator.maxTouchPoints>0&&!matchMedia('(any-pointer:fine)').matches);
   if(stop===shield.open)return;
   metrics.turnPhone=stop;
   metrics.next=metrics.prev=metrics.start=0;
   if(fieldRun)fieldRun.prev=0;
   if(stop){
    close();releaseMotion();hideChat();
    if(inField(document.activeElement))document.activeElement.blur();
    resume=activeScene==='ride'&&!introState.paused;
    if(resume)pauseFilm(true);
    if(dom('installGuide').open)dom('installGuide').close();
    shield.showModal();
   }else{
    shield.close();
    if(resume&&activeScene==='ride'&&!document.hidden)pauseFilm(false);
    queueResize();wake()
   }
  }
  window.addEventListener('resize',orient);
  for(const query of [coarse,portrait])query.addEventListener?.('change',orient);
  orient();
  if(standalone&&coarse.matches)landscape();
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
 function bind(){
  bindRotation();
  if(touched)put('pcExperience','横屏游玩');
  document.addEventListener('pointerdown',e=>{
   if(menu&&!e.target.closest?.('#quickMenu,#toggleHudHeader,#actionbar,#here,.tool-tray'))close();
   wake()
  },true);
  document.addEventListener('keydown',wake,true);
  // Browsers shrink or move the visual viewport independently of the
  // layout viewport. Keep the canvas stable while a text field has focus.
  function fit(){
   fitChatInput();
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
  window.visualViewport?.addEventListener('scroll',fitChatInput);
  window.addEventListener('resize',fit);
  document.addEventListener('focusout',()=>requestAnimationFrame(fit));
  document.addEventListener('visibilitychange',()=>{
   if(document.hidden)close();
   else{fit();wake()}
  });
  const fullMode=matchMedia('(display-mode: fullscreen)'),hint=dom('fullscreenHint');
  let hintTimer;
  function refreshFullscreen(){
   clearTimeout(hintTimer);
   hint.hidden=touched||activeScene!=='walk'||!(full()||fullMode.matches);
   if(!hint.hidden){
    hint.textContent=walkHelp(profile.dynamicLook?'Tab 开关设置　｜　L 释放鼠标':'Tab 开关设置');
    hintTimer=setTimeout(()=>hint.hidden=true,4200)
   }
   if(panelKey==='settings'){
    const key=dom('page').querySelector('[data-act=fullscreen]');
    if(key)key.innerHTML=ico(full()?'exitFull':'full',18)+(full()?'退出全屏':'全屏')
   }else if(!hud.hidden)updateHUD(true);
   fit()
  }
  for(const name of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(name,refreshFullscreen);
  fullMode.addEventListener?.('change',refreshFullscreen);
  fit()
 }
 return {close,toggle,task,sync,bind,fullButton,fullscreen,wake,viewportChanged,get expanded(){return !!menu}}
})();
