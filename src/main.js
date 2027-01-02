// One clock, one input router and a single renderer for every campus activity.
const modulesUI={framing:framingUI,tours:toursUI,...(typeof transferUI==='undefined'?{}:{transfer:transferUI}),
 day:dayUI,...(typeof gateUI==='undefined'?{}:{gate:gateUI}),curriculum:curriculumUI,takeaway:takeawayUI,
 dorm:roomiesUI,focus:focusUI,events:eventsUI,weather:weatherUI,album:cameraUI,bridgegame:trussUI};
const pluginList=Object.values(modulesUI);
function sceneInputBlocked(){
 return firstFrame.busy||metrics.exposing||metrics.contextLost||metrics.turnPhone||metrics.modal?.open
}
// A conventional wheel notch (100 px or three lines) and a sequence of
// fine touchpad samples should change the lens or map by the same amount.
function wheelPixels(e){
 if(e.ctrlKey||e.metaKey)return 0;
 const unit=e.deltaMode===1?100/3:e.deltaMode===2?100:1;
 if(!e.deltaY||abs(e.deltaY)<abs(e.deltaX))return 0;
 return clamp(e.deltaY*unit,-400,400)
}
const freeMouse=createMouseLook(screenCanvas,
 ()=>activeScene==='walk'&&!panelKey&&!mode&&!creator&&!nowChatting&&profile.dynamicLook&&!sceneInputBlocked(),
 (x,y)=>lookAround(-x*.74,-y*.74),
 (on,alt)=>{if(on)guideBrief(alt?'fallback':'fps')},()=>profile.rawLook,()=>!!walker.inspection);
const movingKeys=new Set(['KeyW','KeyA','KeyS','KeyD','KeyC','KeyQ','KeyI','KeyK','ArrowUp','ArrowDown','ArrowLeft','ArrowRight',
 'ShiftLeft','ShiftRight','ControlLeft','ControlRight','Space','PageUp','PageDown']);
const shortcuts={KeyV:'angle',KeyF:'fly',KeyB:'bike',KeyG:'bell',KeyX:'gestures',KeyP:'camera',KeyJ:'handbook',KeyT:'day',
 KeyO:'online',Enter:'chat',KeyM:'map',KeyR:'exit',KeyH:'immersive',KeyL:'lockView',KeyE:'interact'};
const inField=el=>el?.matches?.('input,textarea,select,[contenteditable]');
const metrics={fps:0,frames:0,points:[],slow:0,good:0,stalls:0,start:0,next:0,prev:0,startup:0,readyAt:0,tri:0,calls:0,
 scale:1,quality:1,cool:0,conserve:false,recovering:false,restoreCount:0,deferDisplay:false,viewportDirty:true,screenDirty:true,contextLost:false,exposing:false};
let debounceScale=0;
function queueDraw(){metrics.screenDirty=true}
// Changing a WebGL drawing buffer discards the retained colour image.
// Coalesce resize, quality and camera changes. Commit only alongside a draw,
// so a stalled frame, paused ride or open menu cannot present an empty canvas.
function queueResize(){metrics.viewportDirty=true;queueDraw()}
function fitBackBuffer(){
 if(!metrics.viewportDirty)return;
 metrics.viewportDirty=false;
 if(mode?.kind==='wed'||mode?.kind==='camera'){mode.layout=null;return}
 resize();
 // The deferred quality change may also lift the 30 Hz recovery cap.
 if(panelKey==='settings'&&dom('settingsMetrics'))syncVisualSummary()
}
function syncDisplay(inFrame=false){
 const m=metrics;m.deferDisplay=false;
 visualOptions.conserve=m.conserve;
 // A transient budget for touch screens. Never bake the automatic
 // limits into an imported profile, or override a fixed preset.
 visualOptions.handheld=typeof window!=='undefined'&&!!window.campusScreen?.handheld;
 visualOptions.phoneBudget=visualOptions.handheld&&profile.autoQuality?
  (m.phone?.step||quality<2||m.conserve?2:1):0;
 visualOptions.distance=m.conserve?min(.8,profile.distance||1):(profile.distance||1);
 visualOptions.crowd=m.conserve?min(.5,profile.crowd||1):(profile.crowd||1);
 visualOptions.shadows=profile.shadows&&!m.conserve;
 visualOptions.lens=profile.lens!==false;
 visualOptions.reflections=profile.reflections&&!m.conserve;
 // An automatic downshift can retain the two landmark silhouettes in the
 // surface shader. Respect both manual opt-out and context-loss recovery.
 visualOptions.lakeOutline=profile.reflections&&m.conserve&&!m.recovering;
 visualOptions.shadowLimit=profile.shadowLimit||0;
 visualOptions.reflectionLimit=profile.reflectionLimit||0;
 visualOptions.meadows=profile.meadows&&!m.conserve;
 // Spare the lettering and foreground first. These temporary limits can
 // only lower the requested costs. The user's preset stays intact.
 if(m.phone?.step){
  visualOptions.distance=max(.65,visualOptions.distance*.90);
  visualOptions.shadowLimit=min(2048,visualOptions.shadowLimit||4096);
  visualOptions.reflectionLimit=min(10,visualOptions.reflectionLimit||30)
 }
 renderScale=max(.55,min(m.recovering?.78:1.28,m.scale*profile.scale));
 const shadowWidth=min(maxTex,visualOptions.shadowLimit||4096,quality===0?1024:quality===2?4096:2048);
 if(shadowRT&&(!visualOptions.shadows||shadowRT.width!==shadowWidth)){
  if(typeof releaseShadowHistory==='function')releaseShadowHistory();
  shadowRT.dispose();shadowRT=null;setU('uSunMap',null);setU('uShadowOn',0)
 }
 if(mirrorBuffer&&(!visualOptions.reflections||!quality||(mirrorBuffer.width>640)!==(quality===2))){
  mirrorBuffer.dispose();mirrorBuffer=null;setU('uMirrorMap',null);setU('uMirrorOn',0);
  waterfowlMirror.reset()
 }
 if(inFrame){
  // An adaptive step is already inside a live draw. The shadow and mirror
  // passes track tier and target changes themselves. Keep their caches
  // when only the viewport changes.
  m.viewportDirty=true
 }else{
  shadowPreset=-1;mirrorTime=-100;
  queueResize()
 }
}
// Timing-only changes start a fresh sampling window. Retain the
// current adaptive tier, shadow map and reflection behind the menu.
function resetPacing(){
 const m=metrics;
 if(m.phone)m.phone.next=null;
 m.cool=performance.now()+2500;m.next=m.prev=m.start=0;m.good=m.slow=m.stalls=0;
 m.points.length=0
}
function applyQuality(protect=false,restored=false){
 // Restoring an overloaded GPU must not jump straight back to the saved
 // ceiling. Honour explicit settings (including a queued slider change).
 const keep=restored&&profile.autoQuality&&!debounceScale;
 clearTimeout(debounceScale);debounceScale=0;
 const m=metrics;
 m.recovering=protect===true;
 if(!keep||m.recovering){
  m.scale=keep?min(m.scale,1):1;
  quality=m.quality=m.recovering?0:profile.quality;m.conserve=m.recovering;
  m.phone=thinDevice&&profile.autoQuality&&quality===2&&defaultPhoneHD&&devicePixelRatio>=2&&profile.scale>=.85?
   {step:0,next:null,panAt:-Infinity,riseAt:-Infinity,retryAt:0}:null
 }
 resetPacing();syncDisplay()
}
function queueQuality(){
 clearTimeout(debounceScale);debounceScale=setTimeout(applyQuality,145)
}
function performanceText(detail=false){
 const m=metrics;
 let result=(m.fps>0?m.fps.toFixed(m.fps<10?1:0)+' FPS':'采样中')+' · '+screenCanvas.width+'×'+screenCanvas.height+' · '+['轻量','均衡','精细'][quality];
 if(m.conserve)result+=m.recovering?' · 恢复保护':' · 自动省电';
 if(detail)result+='。上次主视图提交 '+m.calls+' 次绘制、'+(m.tri/10000).toFixed(1)+' 万个三角形。'+(m.startup?'场景准备约 '+(m.startup/1000).toFixed(1)+' 秒。':'');
 return result
}
function frameGoal(){
 const goal=profile.goalFPS||(thinDevice?30:45);
 return min(profile.frames||60,metrics.recovering?30:60,goal)
}
// Fine, balanced and light start at 2, 1.42 and 1.125 pixels per CSS px
// on dense phones. Reset the multiplier at those boundaries so a tier
// change doesn't also compound the previous resolution cuts.
const phoneSteps=[
 [2,1],[2,1],[2,.92],[2,.84],[2,.77],
 [1,1],[1,.91],[1,.83],
 [0,1],[0,.90],[0,.81],[0,.73],[0,.65],[0,.58],[0,.58,true]
];
function planPhoneStep(t,target,median,count){
 const m=metrics,p=m.phone;
 if(p.next!==null)return;
 const severe=median>1000/(target*.55),turning=t-p.panAt<140;
 const drop=severe&&count>=5?1:turning&&!severe?3:2;
 if(m.slow>=drop&&p.step<phoneSteps.length-1){
  // At very low frame rates take a real pixel saving on the first step.
  p.next=severe&&!p.step?2:p.step+1;
  p.deadline=t+(severe?0:450)
 }else if(p.step&&m.good>=(m.fps>=target*1.2?3:5)&&t>=p.retryAt){
  p.next=p.step-1;
  p.deadline=t+850
 }
}
function commitPhoneStep(t,paused){
 const m=metrics,p=m.phone;
 if(dragging?.pan&&dragging.movedAt!=null)p.panAt=dragging.movedAt;
 if(paused||!m.prev||!m.start||!profile.autoQuality){
  p.next=null;m.good=m.slow=0;return
 }
 // Prefer a quiet moment between swipes. Bound the wait in both
 // directions so an unbroken drag can still regain full clarity.
 if(p.next===null||t<p.deadline&&t-p.panAt<140)return;
 if(p.next<p.step)p.riseAt=t;
 else if(t-p.riseAt<6500)p.retryAt=t+12000;
 p.step=p.next;p.next=null;
 const [tier,scale,conserve=false]=phoneSteps[p.step];
 quality=m.quality=tier;m.scale=scale;m.conserve=conserve;
 m.good=m.slow=m.start=0;m.cool=t+(scale===1&&tier===2?1800:1000);
 syncDisplay(true)
}
// At four frames a second or below, walking down the normal ladder can
// take minutes. Count consecutive *presentable* frames, never fence polls.
// A single compile, resume or teleport cannot spend the whole budget.
function relieveStalls(t,paused){
 const m=metrics,gap=t-m.prev;
 if(gap<250||!m.prev||!m.start||paused||m.conserve||!profile.autoQuality){
  m.stalls=0;return
 }
 m.stalls+=min(gap,750);
 if(m.stalls<1500)return;
 m.stalls=0;
 if(m.phone){
  m.phone.next=phoneSteps.length-1;m.phone.deadline=t;
  return
 }
 // Same floor and gradual recovery as normal adaptation. We are already
 // past the GPU fence and about to paint, so no blank resize is exposed.
 quality=m.quality=0;m.scale=.58;m.conserve=true;
 m.start=m.slow=m.good=0;m.cool=t+2700;
 syncDisplay(true)
}
function recordPerformance(t,gap){
 const m=metrics;
 m.calls=renderer.info.render.calls;m.tri=renderer.info.render.triangles;
 if(!m.start||!Number.isFinite(gap)||gap<=0){m.start=t;m.frames=0;m.points=[];return}
 m.points.push(gap);m.frames++;
 // Respond within a second to sustained, very slow phone frames.
 // Isolated stalls and high-refresh timing jitter use the full window.
 if(t-m.start<1190&&(t-m.start<850||!m.phone||m.frames<6||
    gap<70||!m.points.every(ms=>ms>=70)))return;
 m.fps=1000*m.frames/max(1,t-m.start);m.start=t;m.frames=0;
 if(profile.statsView)put('fpsCounter',performanceText());
 // Use sustained sampling windows so an isolated shader compile or photo
 // doesn't decide the next quality level.
 const sorted=m.points.sort((a,b)=>a-b);m.points=[];
 if(!profile.autoQuality||m.cool>t||m.resting||mode?.kind==='focus'||mode?.kind==='wed'||mode?.kind==='camera'||!sorted.length){
  m.slow=m.good=0;return
 }
 const target=frameGoal();
 const median=sorted[(sorted.length-1)>>1];
 // Uniformly slow renders and repeated long stalls need different tests.
 // Ignore isolated events (asset upload, shader compile, OS hiccup).
 const stutters=sorted.length>=8&&sorted[Math.floor(sorted.length*.85)]>2200/target&&m.fps<target*.82;
 const sluggish=median>1000/(target*.78)||stutters;
 m.slow=sluggish?m.slow+1:0;
 m.good=!sluggish&&m.fps>=target*.955?m.good+1:0;
 if(m.phone){
  if(!mode)planPhoneStep(t,target,median,sorted.length);
  return
 }
 // Give a brief touch turn one more sample window before reallocating the
 // viewport. Sustained stalls and severe slowdowns keep the normal fallback.
 if(dragging?.pan&&t-dragging.movedAt<120&&
    (m.good>=7||m.slow===2&&m.fps>=target*.6))return;
 let change=false;
 if(m.slow>=2){
  if(m.scale>.77&&renderScale>.62){m.scale=max(.74,m.scale-.13);change=true}
  else if(quality){quality--;m.scale=min(1,m.scale+.09);change=true}
  else if(m.scale>.59&&renderScale>.57){m.scale=max(.58,m.scale-.09);change=true}
  else if(!m.conserve){m.conserve=true;change=true}
 }else if(m.good>=7){
  if(m.conserve){m.conserve=false;m.recovering=false;change=true}
  else if(m.scale<.999){m.scale=min(1,m.scale+.066);change=true}
  else if(quality<profile.quality){quality++;m.scale=.88;change=true}
 }
 if(change){
  m.good=m.slow=0;m.cool=t+2700;m.quality=quality;
  // Resizing a WebGL canvas clears its pixels. Defer that until the next
  // paint so a slow device never shows a blank frame between presets.
  m.deferDisplay=true;
 }
}
function dispatched(f){
 if(f?.catch)f.catch(e=>{console.error(e);toast('没能完成这次操作，请重试。','hint')})
}
function dispatch(cmd,v='',el=null){
 if(!cmd||firstFrame.busy||metrics.exposing)return;
 if(metrics.turnPhone&&(creator||activeScene!=='intro')&&!cmd.startsWith('offline'))return;
 arrivalHints.hide();
 if(cmd==='skipHints')return;
 if(cmd.startsWith('offline')){mobileHUD.close();return offlineAction(cmd)}
 if(cmd==='toggleHudHeader'||cmd==='quickActions')return mobileHUD.toggle(cmd);
 mobileHUD.close();
 if(dom('letterReview')?.open){letterAction(cmd);return}
 if(dom('beforeTrip').open){quickAction(cmd,v,el);return}
 if(cmd==='starProject'){
  freeMouse.release();releaseMotion();hideChat();
  const scene=dom('starScene');
  if(!scene.hasAttribute('src'))scene.src=SCENIC_VIEWS.find(view=>view.id==='lake').image;
  const dialog=dom('starCard');dialog.showModal();metrics.modal=dialog;return
 }
 if(!creator&&cmd==='launch'&&(activeScene==='intro'||activeScene==='ride')){openTrip();return}
 if(cmd==='sound'){setSound(!profile.audio);return}
 unlockAudio();
 if(creator){creatorAction(cmd,v);return}
 if(activeScene==='intro'){
  if(cmd==='winterView')return changeWinterView(Number(v));
  if(cmd==='pickView')return changeWinterView(Number(v)-winterRequest);
  if(cmd==='unseal')unseal();
  if(cmd==='readLetter')readLetter();
  if(cmd==='fold')foldLetter();
  if(cmd==='filmEdit'&&arrivalFilm.full&&!introState.queue){
   profile.fullRide=!profile.fullRide;paintRideKey();saveProgress();
   toast(profile.fullRide?'全程跟车，沿凌水路连续行驶。':'新生短片，保留校门和报到的重要时刻。','train')
  }
  if(cmd==='ride')beginEntry('ride');
  if(cmd==='enterGate')beginEntry('gate');
  if(cmd==='lakeStart')beginEntry('fresh');
  if(cmd==='startNow'||cmd==='skipIntro')beginEntry(gateEntryRequested?'gate':canResume()?'resume':'fresh');
  if(cmd==='joinMode'&&net.worldAvailable()){
   joinCampus=!joinCampus;paintEntry();if(window.gameStarted)introProgress(1,entryText());
   toast(joinCampus?'入校自动加入主世界，其他同学可看到你的玉兰卡和活动。':'已选单人漫游。入校后可从「同学在线」加入主世界。','people',4200);
  }
  return
 }
 if(activeScene==='ride'){
  if(cmd==='pause')pauseFilm();
  if(cmd==='cutTo')seekFilm(+v,true);
  if(cmd==='leaveRide')arrive(false);
  return
 }
 if(activeScene!=='walk')return;
 const action=cmd.split('-')[0];
 if(cmd.includes('-')&&modulesUI[action])return dispatched(modulesUI[action].action?.(cmd,v,el));
 if(cmd==='page'){
  if(v==='online'){socialTab='world';socialFilter=''}
  if(v==='map')openMapAt();else openPage(v)
 }
 else if(cmd==='close')closePage();
 else if(cmd==='lessTips')dom('tutorial').hidden=true;
 else if(cmd==='roam'&&arrivalStart){
  leaveArrival();
  toast(touched?'想看剧情，点小地图 → 西南门 → 校门故事':'随时按 '+keyName('T')+'，在校园任务里继续剧情。','hint',4200)
 }
 else if(cmd==='map')openMapAt();
 else if(cmd==='routeView')routeView();
 else if(cmd==='handbook')openPage('scenery');
 else if(cmd==='day')openPage('day');
 else if(cmd==='settings'||cmd==='school'||cmd==='weather'||cmd==='gestures')openPage(cmd);
 else if(cmd==='camera')startCamera();
 else if(cmd==='angle'||cmd==='bike'||cmd==='fly')changeTravel(cmd,!touched||v==='keyboard');
 else if(cmd==='exit')exitRoom();
 else if(cmd==='sprint'){sprintLock=!sprintLock;updateHUD(true)}
 else if(cmd==='hop')hopUp();
 else if(cmd==='bell')ringBell();
 else if(cmd==='lockView'){if(freeMouse.active())freeMouse.release();else if(profile.dynamicLook)freeMouse.acquire();else toast('请先在操作设置中开启鼠标跟随','eye')}
 else if(cmd==='immersive')setImmersive(!displayOff);
 else if(cmd==='petInfo'){watchCat=+v;openPage('cats')}
 else if(cmd==='hold')return;
 else if(!activityClick(cmd,v)&&!mapClick(cmd,v)&&!schoolClick(cmd,v)&&!diaryClick(cmd,v))dispatched(socialClick(cmd,v));
}
// Separate pointer capture lets the other thumb steer, jump or brake.
// This button stays mounted when the action bar or online count changes.
function bindLookCamera(key){
 let drag=null;
 const available=()=>activeScene==='walk'&&!mode&&!creator&&!panelKey&&!nowChatting&&!displayOff&&!sceneInputBlocked();
 function begin(held,yaw=0,pitch=0){
  const old=walker.inspection;
  const approach=!walker.third||reduceMotion()?1:old?old.approach*old.weight:0;
  walker.inspection={yaw,pitch,approach,weight:1,time:null,held}
 }
 function exit(){
  // A key may be pressed mid-drag. Its pointerup must not start a new view.
  cancel();
  const v=walker.inspection;
  if(!v)return;
  if(reduceMotion()||v.time>=inspectionDelay)walker.inspection=null;
  else v.time=inspectionDelay;
  updateHUD(true)
 }
 function tap(){
  const p=walker;
  if(p.inspection)return exit();
  // Look straight at the face, including after the player has backed up.
  begin(false,nearAng(0,-p.facing-p.yaw),.16-p.pitch);
  updateHUD(true)
 }
 function cancel(){
  if(!drag)return;
  const id=drag.id;drag=null;
  if(walker.inspection)walker.inspection.held=false;
  key.classList.remove('dragging');
  if(key.hasPointerCapture(id))key.releasePointerCapture(id)
 }
 key.addEventListener('pointerdown',e=>{
  if(drag||e.button!==0||!available())return;
  e.preventDefault();key.setPointerCapture(e.pointerId);
  const touch=e.pointerType!=='mouse',v=walker.inspection;
  if(v)v.held=true;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:e.timeStamp,moved:false,
   yaw:v?v.yaw*v.weight:0,pitch:v?v.pitch*v.weight:0,
   gain:turnSensitivity(touch)*(touch?3.25:-4.5)};
  key.classList.add('dragging')
 });
 function move(e){
  if(e.pointerId!==drag?.id)return;
  if(!available()){cancel();return}
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.moved){
   if(dx*dx+dy*dy<25)return;
   drag.moved=true;
   begin(true)
  }
  const v=walker.inspection;
  if(!v){cancel();return}
  v.yaw=nearAng(0,drag.yaw+dx*drag.gain);
  const pitch=walker.pitch+drag.pitch-dy*drag.gain*.52*(profile.verticalSense||1)*(profile.invert?-1:1);
  v.pitch=clamp(pitch,-.94,.5)-walker.pitch
 }
 key.addEventListener('pointermove',move);
 key.addEventListener('pointerup',e=>{
  move(e);
  if(e.pointerId!==drag?.id)return;
  const short=!drag.moved&&e.timeStamp-drag.start<520;
  cancel();
  if(short)tap()
 });
 for(const name of ['pointercancel','lostpointercapture'])key.addEventListener(name,e=>{
  if(e.pointerId===drag?.id)cancel()
 });
 // Mouse and touch already handled pointerup, including a second finger
 // without a click. Leave native keyboard/assistive activation available.
 key.addEventListener('click',e=>{if(!e.detail&&!drag&&available())tap()});
 key.addEventListener('contextmenu',e=>e.preventDefault());
 return {cancel,exit}
}
function bindCampusEvents(){
 bindLaunch();
 mobileHUD.bind();
 dom('starCard').addEventListener('click',e=>{
  if(e.target===e.currentTarget)e.currentTarget.close()
 });
 function inputMode(touch){
  if(touch===touched)return;
  touched=touch;
  if(!touch)releaseMotion();
  if(finished&&activeScene==='walk'&&!mode&&!panelKey){
   dom('tutorial').hidden=true;
   updateHUD(true)
  }
 }
 // Browsers may omit click for a second finger while a thumb steers.
 // Leave primary taps, mouse and keyboard activation to the native button.
 const hudTaps=new Map();
 let handledTouch=null;
 document.addEventListener('pointerdown',e=>{
  // Switching the HUD rebuilds its buttons. Do not remove a pressed
  // control from the document before pointerup on a hybrid laptop.
  if(e.isPrimary&&!e.target.closest?.('button,a,input,select,textarea,[role="dialog"]'))
   inputMode(e.pointerType==='touch'||e.pointerType==='pen')
  if(e.pointerType!=='touch'||e.button!==0)return;
  if(e.isPrimary){handledTouch=null;return}
  if(activeScene!=='walk'||mode||panelKey||creator||nowChatting||sceneInputBlocked())return;
  const el=e.target.closest?.('#hud button[data-act],#chatDock');
  if(!el||el.disabled||el.closest('#touchExtra'))return;
  e.preventDefault();el.setPointerCapture(e.pointerId);
  hudTaps.set(e.pointerId,{el,x:e.clientX,y:e.clientY,t:e.timeStamp,hint:el.id==='hint'?hintTag:null})
 },true);
 document.addEventListener('pointermove',e=>{
  const tap=hudTaps.get(e.pointerId);
  if(tap&&dist2(e.clientX,e.clientY,tap.x,tap.y)>100)tap.moved=true
 },true);
 document.addEventListener('keydown',e=>{
  if(!e.isComposing&&!inField(e.target)&&movingKeys.has(e.code))inputMode(false)
 },true);
 document.addEventListener('click',e=>{
  const el=e.target.closest?.('button[data-act]');if(!el||el.disabled)return;
  // Some engines still send a compatibility click after our pointer event.
  if(e.pointerType==='touch'&&e.detail&&(el.closest('#touchExtra')||e.pointerId===handledTouch))return;
  dispatch(el.dataset.act,el.dataset.val||'',el);
  if(e.detail>0&&document.activeElement===el&&!el.classList.contains('await-key'))el.blur()
 });
 // A drag between two descendants produces a click on their common
 // ancestor. Only dismiss the book when both ends were on the backdrop.
 const panel=dom('panel');
 let onShade=false;
 panel.addEventListener('pointerdown',e=>{
  onShade=e.isPrimary&&e.button===0&&e.target===panel
 },true);
 panel.addEventListener('click',e=>{
  if(onShade&&e.target===panel&&document.elementFromPoint(e.clientX,e.clientY)===panel)closePage();
  onShade=false
 });
 // In a short desktop window the handbook and map categories form
 // horizontal rows. Keep trackpad pans and modified wheels native.
 panel.addEventListener('wheel',e=>{
  if(e.defaultPrevented||e.deltaX||e.shiftKey||e.altKey)return;
  const row=e.target.closest?.('#tabs,#placeTabs'),pixels=wheelPixels(e);
  if(!row||!pixels||row.scrollWidth<=row.clientWidth+1||row.scrollHeight>row.clientHeight+1)return;
  e.preventDefault();row.scrollLeft+=pixels
 },{passive:false});
 const scrub=dom('scrub');
 scrub.addEventListener('input',()=>seekFilm(scrub.valueAsNumber));
 function settleScrub(){
  if(activeScene!=='ride')return;
  if(introState.dragResume&&!document.hidden)pauseFilm(false);
  introState.dragResume=false
 }
 scrub.addEventListener('change',settleScrub);
 scrub.addEventListener('pointercancel',settleScrub);
 scrub.addEventListener('pointerup',()=>scrub.blur());
 dom('chatForm').addEventListener('submit',sendChat);
 dom('importFile').addEventListener('change',e=>importProgress(e.target.files[0]));
 dom('page').addEventListener('input',e=>{if(e.target.id==='benchCursor')inspectInterval(e.target);else if(e.target.dataset.tune)setDial(e.target)});
 dom('page').addEventListener('change',e=>{if(e.target.dataset.tune)saveProgress()});
 document.addEventListener('focusin',e=>{if(inField(e.target))releaseMotion()});
 document.addEventListener('focusout',e=>{
  if(captureKey&&e.target.classList?.contains('await-key'))cancelCapture()
 });
 document.addEventListener('keydown',e=>{
  if(firstFrame.busy||metrics.exposing)return;
  if(metrics.turnPhone||dom('installGuide').open||dom('starCard').open||dom('beforeTrip').open||dom('letterReview')?.open||dom('walkZoom')?.open)return;
  if(e.isComposing||e.altKey||e.metaKey||e.keyCode===229)return;
  if(e.code==='Tab'&&e.ctrlKey)return;
  // Only the scene and the settings panel itself own the shortcut.
  // Shift+Tab enters the controls, where Tab keeps its usual focus order.
  if(e.code==='Tab'&&!e.shiftKey&&!captureKey&&activeScene==='walk'&&
     !creator&&!mode&&!nowChatting&&!mobileHUD.expanded&&(!panelKey||panelKey==='settings')&&
     (e.target===document.body||e.target===screenCanvas||e.target===dom('book'))){
   e.preventDefault();
   if(e.repeat)return;
   if(panelKey)closePage({resumeLook:true});
   else openPage('settings');
   return
  }
  if(handleBinding(e)){e.preventDefault();return}
  const walkKeys=!mode||mode.kind==='camera'||mode.kind==='wed';
  const k=activeScene==='walk'&&walkKeys&&!creator&&!nowChatting?mappedCode(e.code):e.code;
  if(k==='Tab'&&(creator||panelKey||nowChatting)){
   const stage=creator?'atelier':nowChatting?'chatBox':'book';
   const all=[...dom(stage).querySelectorAll('button:not([disabled]), input, a, select, textarea')].filter(a=>a.offsetWidth&&a.offsetHeight);
   if(!all.length)return;
   if(!dom(stage).contains(e.target)||
      (e.shiftKey&&(e.target===all[0]||e.target===dom(stage)))||(!e.shiftKey&&e.target===all.at(-1))){
    e.preventDefault();all[e.shiftKey?all.length-1:0].focus()
   }
   return;
  }
  if(e.ctrlKey&&!['ControlLeft','ControlRight'].includes(k)&&inField(e.target))return;
  // A focused zoom slider keeps its native arrow keys. Its shutter
  // shortcut is still available after fine-tuning with the keyboard.
  if(e.target?.id==='lc-zoom'&&k==='KeyP'&&!e.ctrlKey&&!panelKey&&
     (mode?.kind==='camera'||mode?.kind==='wed')){
   if(!e.repeat)cameraUI.snap();
   e.preventDefault();return
  }
  // Range controls use native arrows, but have no text edit to cancel.
  // Esc still belongs to the settings, film or camera behind the slider.
  const leaveRange=k==='Escape'&&e.target?.type==='range'&&
   (panelKey==='settings'||e.target===scrub||e.target.id==='lc-zoom');
  if(inField(e.target)&&!leaveRange&&!(e.target===scrub&&k==='Space')){
   if(k==='Escape'){
    if(nowChatting)hideChat();
    else if(creator)dom('atelier').focus({preventScroll:true});
    else e.target.blur();
    e.preventDefault()
   }
   else if(k==='Enter'&&!e.repeat&&e.target.id==='catBookName'){nameKitten(watchCat);e.preventDefault()}
   else if(k==='Enter'&&!e.repeat&&e.target.id==='rename'){nameKitten(mode?.i);e.preventDefault()}
   else if(k==='Enter'&&!e.repeat&&e.target.id==='recipient'){beginEntry('ride');e.preventDefault()}
   else if(k==='Enter'&&!e.repeat&&e.target.id==='joinText'){dispatch('connectURL');e.preventDefault()}
   return
  }
  if(e.ctrlKey&&!movingKeys.has(k))return;
  if(creator){if(k==='Escape'&&!e.repeat)creatorAction('cancelLook','');return}
  if(nowChatting){if(k==='Escape')hideChat();return}
  if((k==='Space'||k==='Enter')&&e.target?.closest?.('button,a'))return;
  if(activeScene==='intro'){
   if(e.repeat)return;
   if(k==='Escape'&&!introState.queue)foldLetter();
   if(dom('document').hidden&&(k==='ArrowLeft'||k==='ArrowRight'))changeWinterView(k==='ArrowLeft'?-1:1);
   if(k==='Enter'&&!introState.queue)dispatch(dom('document').hidden?'startNow':'ride');
   return
  }
  if(activeScene==='ride'){
   if(k==='Space'){if(!e.repeat)pauseFilm();e.preventDefault()}
   if(k==='Escape'&&!e.repeat)arrive(false);
   return
  }
  if(activeScene!=='walk')return;
  for(const plugin of pluginList)if(plugin.keydown?.(e,k)){e.preventDefault();return}
  if(!panelKey&&!mode&&walker.inspection&&(k==='KeyH'||k==='Escape'&&!mobileHUD.expanded)){
   e.preventDefault();
   if(!e.repeat)lookControl.exit();
   return
  }
  if(k==='Escape'&&!e.repeat){
   if(mobileHUD.expanded){mobileHUD.close(true);e.preventDefault();return}
   if(panelKey)closePage();else if(mode)resetActivity();else if(displayOff)setImmersive(false);else openPage('settings');
   e.preventDefault();return
  }
  if(panelKey){
   if(!e.repeat&&((k==='KeyM'&&panelKey==='map')||k==='KeyJ'||(k==='KeyO'&&panelKey==='online')||(k==='KeyT'&&panelKey==='day')))closePage();
   return
  }
  if(mode){
   if(!e.repeat){
    if(k==='KeyE')doInteract();
    if(k==='KeyP')dispatch('snap');
    if(k==='Space'&&mode.kind==='run')runPush();
   }
   if(k==='Space')e.preventDefault();
   return
  }
  if(k==='ShiftLeft'||k==='ShiftRight'){
   if(!e.repeat)pressed.add(k);
   e.preventDefault();return
  }
  if(movingKeys.has(k)){
   if(!e.repeat&&(k==='Space'||k==='PageUp'&&walker.flyReady))hopUp();
   // A small tap may begin and end between two animation frames.
   if(!e.repeat&&(k==='KeyS'||k==='ArrowDown')&&walker.third&&!walker.bike&&!walker.fly&&
      !held('KeyW','ArrowUp','KeyA','KeyD'))walker.turnTo=-walker.yaw;
   pressed.add(k);e.preventDefault();return
  }
  if(shortcuts[k]){e.preventDefault();if(!e.repeat)dispatch(shortcuts[k],k==='KeyF'?'keyboard':'')}
 });
 document.addEventListener('keyup',e=>pressed.delete(mappedCode(e.code)));
 dom('radar').addEventListener('contextrestored',()=>{stillRadar=null;miniRefresh=0});
 const lookCamera=dom('lookCamera'),lookControl=bindLookCamera(lookCamera);
 const views=new Map(),holds=new Map();
 let downTarget=null,pad=null;
 stick.cancelPointers=()=>{lookControl.cancel();views.clear();holds.clear();hudTaps.clear();downTarget=pad=metrics.stickDraw=null;joy.classList.remove('pressed')};
 screenCanvas.addEventListener('pointerdown',e=>{
  if(panelKey||creator||activeScene==='intro'||sceneInputBlocked())return;
  if(nowChatting){hideChat();return}
  if(e.button!==0)return;
  unlockAudio();const touch=e.pointerType!=='mouse';
  const x=freeMouse.locked()?innerWidth/2:e.clientX,y=freeMouse.locked()?innerHeight/2:e.clientY;
  // A second camera finger can take over a pan. It must not turn a
  // two-finger gesture into a tap on the student under the release point.
  downTarget=dragging?null:{id:e.pointerId,x,y,t:performance.now(),locked:freeMouse.locked()};
  if(!touch&&!mode&&activeScene==='walk'&&profile.dynamicLook){
   if(downTarget){downTarget.follow=true;downTarget.dx=downTarget.dy=0}
   return
  }
  screenCanvas.setPointerCapture(e.pointerId);
  const view={pointer:e.pointerId,x:e.clientX,y:e.clientY,touch,pan:e.pointerType==='touch'&&activeScene==='walk'&&!mode};
  views.set(e.pointerId,view);
  if(!dragging)dragging=view
 });
 function dragMove(e){
  // Under pointer lock clientX/Y stay fixed. Count relative motion even
  // when the lock is acquired between pointerdown and pointerup.
  if(downTarget?.follow&&downTarget.id===e.pointerId){
   const a=downTarget;
   if(freeMouse.locked()){
    a.dx+=e.movementX||0;a.dy+=e.movementY||0;
    if(a.dx*a.dx+a.dy*a.dy>=49)downTarget=null
   }else if(a.locked||dist2(e.clientX,e.clientY,a.x,a.y)>=49)downTarget=null;
   return
  }
  const view=views.get(e.pointerId);if(!view)return;
  const dx=e.clientX-view.x,dy=e.clientY-view.y;
  view.x=e.clientX;view.y=e.clientY;
  if(view!==dragging)return;
  if(downTarget&&!downTarget.locked){
   const a=downTarget;
   if(dist2(view.x,view.y,a.x,a.y)>=49||view.pan&&e.getCoalescedEvents?.().some(s=>dist2(s.clientX,s.clientY,a.x,a.y)>=49))
    downTarget=null
  }
  if(view.pan&&!mode&&activeScene==='walk'){panWalk(view,dx,dy);return}
  // Touch steers the camera in the swipe direction, as with pointer lock.
  const direction=dragging.touch?-1:1;
  lookAround(dx*direction,dy*direction);
  // A drag only changes the view. The regular frame loop already moves
  // the camera. Forcing a full pass here would redraw every shadow map.
  if(activeScene==='ride'&&introState.paused)queueDraw()
 }
 screenCanvas.addEventListener('pointermove',dragMove,{passive:true});
 function dragEnd(e){
  if(e.type==='pointerup'&&dragging?.pointer===e.pointerId&&dragging.pan&&activeScene==='walk'&&!mode){
   // Some browsers put the last position only on pointerup. Never reuse
   // cancellation coordinates, or carry motion over to a different finger.
   dragMove(e);stepWalkPan(dragging)
  }
  views.delete(e.pointerId);
  if(dragging?.pointer===e.pointerId)dragging=views.values().next().value||null;
  if(downTarget?.id!==e.pointerId)return;
  const a=downTarget;downTarget=null;
  if(e.type!=='pointerup'||panelKey||creator||mode||activeScene!=='walk'||sceneInputBlocked()||
     a.locked&&!freeMouse.locked()||performance.now()-a.t>520)return;
  if(a.locked||hypot(e.clientX-a.x,e.clientY-a.y)<7)pickStudent(a.x,a.y)
 }
 for(const evt of ['pointerup','pointercancel','lostpointercapture'])screenCanvas.addEventListener(evt,dragEnd);
 screenCanvas.addEventListener('wheel',e=>{
  if(panelKey||nowChatting||creator||activeScene!=='walk'||sceneInputBlocked())return;
  const pixels=wheelPixels(e);
  if(!pixels)return;
  e.preventDefault();
  if(mode){if(['camera','wed'].includes(mode.kind))modulesUI.album.wheel(pixels);return}
  scenicWalk.zoom(pixels*.025)
 },{passive:false});
 const joy=dom('joystick'),knob=joy.querySelector('b'),extra=dom('touchExtra');
 // These surfaces are entirely driven by pointer events. Claim the
 // gesture at the start, so Chromium does not treat a pan as a page fling
 // and consume the next tap on a HUD button or the camera shutter.
 for(const surface of [screenCanvas,joy,extra,lookCamera])surface.addEventListener('touchstart',e=>{
  if(e.cancelable&&!panelKey&&!creator&&activeScene!=='intro')e.preventDefault()
 },{passive:false});
 // Keep the latest analogue value immediately. Only the visual knob
 // waits for a paint, independently of the world cap and GPU backlog.
 function stickBounds(){
  return pad??={rect:joy.getBoundingClientRect(),radius:max(1,joy.clientWidth*.34)}
 }
 function paintStick(){
  metrics.stickDraw=null;
  if(stick.pointer==null)return;
  const r=stickBounds().radius;
  knob.style.transform='translate('+stick.x*r+'px,'+stick.y*r+'px)'
 }
 function moveStick(e){
  if(e.pointerId!==stick.pointer)return;
  // Avoid synchronously measuring the HUD on every thumb movement.
  // The phone's transparent border expands the hit area, not the stick travel.
  const b=stickBounds();
  const r=b.radius,dx=(e.clientX-b.rect.left-b.rect.width*.5)/r,dy=(e.clientY-b.rect.top-b.rect.height*.5)/r;
  const d=hypot(dx,dy);
  const factor=d>profile.deadZone?(min(1,d)-profile.deadZone)/(1-profile.deadZone)/d:0;
  const x=dx*factor,y=dy*factor;
  if(stick.x===x&&stick.y===y)return;
  stick.x=x;stick.y=y;metrics.stickDraw=paintStick
 }
 joy.addEventListener('pointerdown',e=>{
  if(stick.pointer!=null||e.button!==0||sceneInputBlocked())return;
  pad=null;
  joy.setPointerCapture(e.pointerId);stick.pointer=e.pointerId;joy.classList.add('pressed');unlockAudio();moveStick(e);
  metrics.stickDraw?.()
 });
 joy.addEventListener('pointermove',moveStick);
 extra.addEventListener('pointerdown',e=>{
  const key=e.target.closest('button[data-act]');if(!key||key.disabled||e.button!==0||sceneInputBlocked())return;
  const {act,val}=key.dataset;
  // Secondary fingers do not produce click while a thumb steers. Capture
  // on the persistent parent in case the player mounts or lands mid-touch.
  if(e.pointerType==='touch'&&(act==='hop'||act==='sprint')){
   e.preventDefault();extra.setPointerCapture(e.pointerId);dispatch(act);return
  }
  if(act!=='hold'||!val)return;
  if(val==='Space'&&walker.flyReady)hopUp();
  e.preventDefault();holds.set(e.pointerId,val);pressed.add(val);extra.setPointerCapture(e.pointerId)
 });
 for(let name of ['pointercancel','pointerup','lostpointercapture'])document.addEventListener(name,e=>{
  if(e.pointerId===stick.pointer){
   stick.pointer=pad=metrics.stickDraw=null;stick.x=stick.y=0;knob.style.transform='';joy.classList.remove('pressed')
  }
  const key=holds.get(e.pointerId);
  if(key){
   holds.delete(e.pointerId);
   if(![...holds.values()].includes(key))pressed.delete(key)
  }
  const tap=hudTaps.get(e.pointerId);
  if(!tap)return;
  hudTaps.delete(e.pointerId);
  if(name!=='pointerup')return;
  handledTouch=e.pointerId;
  if(tap.moved||e.timeStamp-tap.t>520||dist2(e.clientX,e.clientY,tap.x,tap.y)>100)return;
  if(tap.hint!=null&&tap.hint!==hintTag)return;
  const {el}=tap;
  if(!el.disabled&&el.contains(document.elementFromPoint(e.clientX,e.clientY)))
   dispatch(el.dataset.act,el.dataset.val||'',el)
 },true);
 window.addEventListener('blur',()=>{releaseMotion();cancelCapture()});
 let layoutFrame=0;
 function resizeInterface(){
  layoutFrame=0;
  if(metrics.turnPhone)return;
  if(panelKey)revealActiveChapter();
  if(panelKey==='map')paintMap(document.activeElement!==dom('placeQuery'));
  if(activeScene==='walk')updateHUD(true)
 }
 window.addEventListener('resize',()=>{
  pad=null;
  if(stick.pointer!=null)metrics.stickDraw=paintStick;
  mobileHUD.viewportChanged();
  if(!touched)resizeInterface();
  else if(!layoutFrame)layoutFrame=requestAnimationFrame(resizeInterface)
 });
 document.addEventListener('visibilitychange',()=>{
  firstFrame.focusChanged();
  releaseMotion();metrics.next=metrics.prev=metrics.start=0;if(fieldRun)fieldRun.prev=0;
  if(document.hidden){
   if(activeScene==='walk'&&finished)saveProgress();
   tripResume=false;
   if(activeScene==='ride'){introState.dragResume=false;if(!introState.paused)pauseFilm(true)}
   concert?.pause();calling?.audio?.pause();voiceNow?.pause();
  }else{
   queueDraw();
   if((activeScene==='walk'||activeScene==='intro')&&profile.audio){
    if(activeScene==='walk'&&inConcert)playConcert(true);
    voiceNow?.play().catch(()=>{})
   }
  }
 });
 window.addEventListener('storage',e=>{
  if(e.key===null||e.key===SAVE_ID||e.key===saveLeaseKey&&saveLease)checkProgress()
 });
 function updateEntryNetwork(){
  if(activeScene==='walk')return;
  if(activeScene==='intro'&&window.gameStarted&&!introState.queue)introProgress(1,entryText());
  put('tripWorld',worldEntryNote())
 }
 window.addEventListener('online',updateEntryNetwork);
 window.addEventListener('offline',updateEntryNetwork);
 window.addEventListener('pageshow',e=>{if(e.persisted){checkProgress();updateEntryNetwork()}});
 window.addEventListener('pagehide',()=>{
  try{if(finished&&activeScene==='walk')saveProgress()}finally{releaseProgress()}
 });
 screenCanvas.addEventListener('webglcontextlost',()=>{
  const now=performance.now();
  metrics.repeated=metrics.lastLoss!=null&&now-metrics.lastLoss<90000;
  metrics.lastLoss=now;
  metrics.contextLost=true;firstFrame.reset();
  campusJoints.release(scene);
  // The lost context has already released its render targets. Disposing
  // their stale WebGL handles after restoration causes INVALID_OPERATION.
  if(typeof releaseShadowHistory==='function')releaseShadowHistory(true);
  shadowRT=mirrorBuffer=null;
  waterfowlMirror.reset(true);
  if(typeof campusLens!=='undefined')campusLens.reset();
  setU('uSunMap',null);setU('uShadowOn',0);
  setU('uMirrorMap',null);setU('uMirrorOn',0);
  closeTrip(false);
  if(dom('letterReview')?.open)dom('letterReview').close();
  if(finished&&activeScene==='walk')saveProgress();
  concert?.pause();calling?.audio?.pause();voiceNow?.pause();
  if(activeScene==='ride'&&!introState.paused)pauseFilm(true);
  freeMouse.release();releaseMotion()
 });
 screenCanvas.addEventListener('webglcontextrestored',()=>{
  if(!metrics.contextLost)return;
  metrics.contextLost=false;metrics.restoreCount++;dom('fatal').hidden=true;
  // After a second interruption in quick succession keep the existing
  // save and temporarily reduce the GPU load for this walk.
  const protect=!!(metrics.repeated||metrics.recovering);
  applyQuality(protect,true);
  mobileHUD.orient();
  if(!document.hidden&&activeScene==='walk'&&profile.audio&&inConcert)playConcert(true);
  toast(protect?'本次以轻量画面恢复，已保留原画质设置。':'正在恢复校园画面','check')
 });
}

let lastSaveTime=0,lastAwardTime=0;
function sceneStep(t){
 const m=metrics;
 m.stickDraw?.();
 if(fieldRun&&(document.hidden||m.contextLost||panelKey||mode||creator||activeScene!=='walk'))fieldRun.prev=0;
 if(document.hidden||m.contextLost||firstFrame.busy)return;
 if(m.turnPhone||m.exposing){
  // Keep the room alive without advancing the film or overwriting a
  // high-resolution photograph that the GPU is still drawing.
  if(finished&&activeScene==='walk'&&t-m.prev>=160){
   if(net.status().state!=='offline')net.update(localAvatar(),min(.2,(t-m.prev)*.001));
   m.prev=t
  }
  return
 }
 if(!creator&&(!finished||activeScene==='intro')){m.next=m.prev=m.start=0;return}
 const reading=activeScene==='walk'&&(panelKey||m.modal?.open||mode?.review&&(mode.kind==='wed'||mode.kind==='camera'));
 const focusLimit=mode?.kind==='focus'&&!dragging&&!m.screenDirty;
 const cap=m.recovering?min(profile.frames||60,30):profile.frames;
 // A stationary phone can keep the live campus at 30 Hz without
 // biasing quality estimates. A touch or an explicit redraw immediately
 // changes the clock, including on displays refreshing at 90 or 120 Hz.
 const resting=!!(visualOptions.phoneBudget&&activeScene==='walk'&&!reading&&!fieldRun&&!creator&&
  !mode&&!nowChatting&&!m.screenDirty&&!(profile.goalFPS>30)&&mobileHUD.resting());
 if(resting!==!!m.resting){
  m.resting=resting;m.start=m.slow=m.good=0
 }
 const limit=creator?30:reading&&!m.screenDirty?15:focusLimit?min(cap||60,mode.quiet?12:24):
  resting?min(cap||60,30):cap;
 // On high-refresh displays many ticks only update the touch controls.
 // Poll GL only when the scene is due. A blocked draw must not consume
 // the deadline or add simulation debt after a resize or a paused film.
 let next=0;
 if(limit){
  const step=1000/limit;
  const reset=m.limit!==limit||!m.next||t-m.next>=step||m.screenDirty&&m.next>t+.8;
  const due=reset?t:m.next;
  if(t+.8<due)return;
  next=due+step
 }
 const walking=activeScene==='walk'&&!creator&&!mode&&!reading&&!m.screenDirty&&!m.conserve&&!m.recovering&&!nowChatting;
 if(firstFrame.backlog(walking))return;
 m.next=next;m.limit=limit;
 const paused=creator||reading||mode||resting||activeScene==='ride'&&introState.paused;
 relieveStalls(t,paused);
 if(m.phone)commitPhoneStep(t,paused);
 // A change to just the render scale must not re-bake a 4096² shadow
 // map or force another reflection in the frame trying to relieve load.
 // Keep pending explicit redraws, including a paused view behind a menu.
 if(m.deferDisplay&&!creator&&activeScene!=='intro')syncDisplay(activeScene==='walk'&&!reading);
 const gap=m.prev?max(.02,t-m.prev):16,dt=min(.158,gap*.001);
 m.prev=t;
 if(creator){
  if(typeof campusSecrets!=='undefined')campusSecrets.pause();m.screenDirty=false;drawCreator(dt);m.start=0;
  if(finished&&activeScene==='walk'&&net.status().online)net.update(localAvatar(),dt);
  return
 }
 if(activeScene==='ride'){
  if(introState.paused&&!m.screenDirty)return;
  // Camera timing is independent of the fixed collision step. A long
  // compilation stall cannot skip the couple or the guard's greeting.
  const filmDt=introState.paused?0:min(gap*.001,1.12);
  elapsed+=filmDt;
  fitBackBuffer();m.screenDirty=false;filmFrame(filmDt);
  if(activeScene==='ride'&&!introState.paused)recordPerformance(t,gap);
  return
 }
 if(activeScene!=='walk')return;
 for(const p of pluginList)p.tick?.(dt);
 if(m.exposing)return; // the self-timer may have just fired
 refreshCommunity();
 if(!reading){
  elapsed+=dt;
  if(!mode&&!nowChatting){
   if(dragging?.pan)stepWalkPan(dragging,dt);
   travelSteps(dt)
  }
  tickActivities(dt);updateDebate(dt);if(typeof campusSecrets!=='undefined')campusSecrets.tick(dt);
  fitBackBuffer();renderWalk(dt,m.screenDirty);updateHUD();recordPerformance(t,gap);if(fieldRun&&!mode)testFrame(t);
  m.screenDirty=false;
 }else{
  if(typeof campusSecrets!=='undefined')campusSecrets.pause();m.start=0;
  if(m.screenDirty){fitBackBuffer();renderWalk(0,true);m.screenDirty=false}
  else if(net.status().state!=='offline')net.update(localAvatar(),dt)
 }
 if(t>lastAwardTime+2400){
  lastAwardTime=t;evaluateAwards();
  if(t>lastSaveTime+10000){lastSaveTime=t;saveProgress()}
 }
}
function sceneLoop(t){
 try{sceneStep(t)}
 catch(e){
  // An in-flight draw can fail just before the loss event. Keep one
  // animation loop for the restored context. Other errors still stop it.
  if(!metrics.contextLost&&!firstFrame.lost){
   console.error(e);freeMouse.release();releaseMotion();
   if(activeScene==='walk')saveProgress();
   window.campusError('场景已暂停。请重新载入。'+(e.message||e));
   return
  }
 }
 requestAnimationFrame(sceneLoop)
}
async function startCampus(){
 const start=performance.now();
 const media=receiveCampusMedia();
 // Load the same cast for the editor, the player's card and the campus.
 // World construction overlaps decompression. Never start with a stand-in.
 const loading=media.then(async ok=>{
  if(!ok)return false;
  const rig=studioRig(profile.character);
  const [cast,guest]=await Promise.all([CampusCast.load(),rig?rig.load():true]);
  return cast&&guest;
 }).then(ok=>{
  if(ok)refreshCastPortraits();
  return ok
 });
 introProgress(.01,'准备校园');
 prepareStationery();applyQuality(tinyDevice&&(rescueBoot||profile.autoQuality));updateAudioMix();paintSoundButtons();initOffline();paintEntry();
 bindCampusEvents();requestAnimationFrame(sceneLoop);
 const earlyAction=window.campusConnect?.();
 if(earlyAction)dispatch(earlyAction);
 // Embedded previews can postpone the first animation frame. Keep the
 // first paint opportunity, but never depend on a frame to start building.
 await Promise.race([waitFrame().then(waitFrame),new Promise(resolve=>setTimeout(resolve,100))]);
 await initWorld(async(f,what)=>{
  introProgress(f,what);
  // Yield to pending inputs without coupling CPU-side construction to the
  // current display cadence (a throttled tab may receive no animation frames).
  // Also service normal timers. A chain of scheduler continuations
  // can otherwise hold the letter seal closed for the whole build.
  await new Promise(resolve=>setTimeout(resolve,0))
 });
 if(document.readyState==='loading')introProgress(.96,'正在载入语音和相册');
 if(!await media)return;
 if(!await loading){
  window.campusError('校园人物未能载入。请用新版浏览器重新打开完整游戏文件。');
  return
 }
 for(const p of pluginList)p.initialize?.();
 metrics.startup=performance.now()-start;metrics.readyAt=performance.now();
 window.gameStarted=true;introProgress(1,entryText());
 if(introState.queue)enterGame(introState.queue);
 else if(lakeTrial&&!creator&&activeScene==='intro'&&dom('document').hidden&&canResume()){
  const startTrial=()=>{
   dispatch('startNow');
   if(firstLakeTrial&&activeScene==='walk')openCreator('trial')
  };
  if(mobileHUD.requirePlay(startTrial))startTrial()
 }
}
startCampus().catch(e=>{console.error(e);window.campusError('校园加载遇到问题。请检查浏览器的硬件加速，并重新载入。'+(e.message||e))});
