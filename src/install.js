// Installing a shortcut and downloading a personal offline copy are
// independent. Never put a query, private invitation or session identifier
// into the manifest, and never create a worker while offering installation.
const campusInstall=(()=>{
 let site='',base='/',prompt=null,asking=false,installed=false,available=false,changed;
 const hintKey='dut.lingshui.install-hint.1.'+location.pathname;
 const hint=dom('installHint'),instructions=dom('installGuide');
 function collapseHint(){
  hint.classList.remove('expanded');
  try{localStorage.setItem(hintKey,'1')}catch(_){}
 }
 function showButton(show){
  available=show;overlayStamp='';
  hint.hidden=!show;
  dom('rotatePhone').querySelector('[data-act=offlineInstall]').hidden=!show
 }
 function attachManifest(){
  if(!document.querySelector('link[rel=manifest]')){
   for(const [name,content] of [['mobile-web-app-capable','yes'],['apple-mobile-web-app-capable','yes'],
    ['apple-mobile-web-app-title','云游大工'],['apple-mobile-web-app-status-bar-style','black-translucent']]){
    const el=document.createElement('meta');el.name=name;el.content=content;document.head.append(el)
   }
   for(const [rel,href] of [['manifest',base+'campus-offline.webmanifest'],['apple-touch-icon',base+'campus-180.png']]){
    const link=document.createElement('link');
    link.rel=rel;link.href=href;
    if(rel==='manifest'&&site==='shared')link.crossOrigin='use-credentials';
    if(rel==='apple-touch-icon')link.sizes='180x180';
    document.head.append(link)
   }
  }
 }
 function offer(){
  showButton(!installed&&navigator.onLine!==false);
  if(!available)return;
  if(!touched||activeScene!=='intro'||dom('beforeTrip').open||dom('parcel').hidden)return;
  try{
   if(localStorage.getItem(hintKey))return;
   localStorage.setItem(hintKey,'1')
  }catch(_){/* Browsers with private storage can still use the home page. */}
  hint.classList.add('expanded')
 }
 function guide(){
  const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||
    navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
  const steps=apple?[
   '用 Safari 打开首页，点「分享」'+ico('share',17)+'。',
   '向下滑动，选择「添加到主屏幕」。',
   '若有「作为网页 App 打开」，开启后点「添加」。'
  ]:[
   '在 Chrome 或 Edge 中打开首页，点浏览器菜单 '+ico('more',17)+'。',
   '选择「安装应用」或「添加到主屏幕」，按系统提示确认。',
   '如果浏览器里没有安装选项，仍可用链接直接游玩。'
  ];
  instructions.querySelector('ol').innerHTML=steps.map(t=>'<li>'+t+'</li>').join('');
  const icon=instructions.querySelector('img');
  if(!icon.hasAttribute('src'))icon.src=base+'campus-180.png';
  if(site==='shared')instructions.querySelector('p').textContent='这个入口需要联网。请保留原邀请链接，以便在验证过期时重新打开。';
  if(site==='static')instructions.querySelector('p').textContent='从桌面打开时请保持联网。个人进度保存在当前浏览器或桌面应用里。';
  if(activeScene==='walk'){freeMouse.release();releaseMotion();hideChat()}
  if(!instructions.open){instructions.showModal();metrics.modal=instructions}
 }
 async function action(cmd){
  if(cmd==='offlineDismiss'){collapseHint();return}
  if(cmd==='offlineInstall'&&available&&!asking&&!installed){
   collapseHint();
   const p=prompt;prompt=null;
   if(p){
    asking=true;
    try{
     await p.prompt();
     const choice=await p.userChoice;
     if(choice?.outcome==='accepted')installedApp();
     return
    }catch(_){/* Use the browser menu instead. */}
    finally{asking=false}
   }
   guide();
   return
  }
 }
 function installedApp(){
  installed=true;prompt=null;showButton(false);
  if(instructions.open)instructions.close();
  changed()
 }
 function init(type,onChange,waitForSource=false){
  if(site)return;
  site=type;changed=onChange;
  if(site==='static')base='./';
  installed=matchMedia('(display-mode: standalone)').matches||!!navigator.standalone;
  window.addEventListener('beforeinstallprompt',e=>{
   if(installed||!available&&!waitForSource)return;
   e.preventDefault();prompt=e
  });
  window.addEventListener('appinstalled',installedApp);
  instructions.addEventListener('click',e=>{if(e.target===instructions)instructions.close()});
  for(const state of ['offline','online'])window.addEventListener(state,()=>{
   if(!waitForSource)offer();
   changed()
  });
  attachManifest();
  if(!waitForSource){offer();return}
  // A worker may have supplied a saved copy. Capture the browser's
  // single-use prompt now, but only offer it on a live response.
  return ()=>{waitForSource=false;offer()}
 }
 return {init,action,get ready(){return !!site},get available(){return available}}
})();
