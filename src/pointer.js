// Relative mouse movement for desktop. Pointer Lock requires a foreground user
// gesture. Restricted embedded browsers can still use free movement, without
// holding a button. Touch and pen gestures remain independent.
function createMouseLook(surface,allowed,look,notify=()=>{},raw=()=>false){
 let fallback=false,requested=false,granted=false,old=null,waiting=0,attempt=0,pending=false;
 const locked=()=>document.pointerLockElement===surface;
 const active=()=>locked()||fallback;
 function haveFocus(){
  if(!allowed()){release();return false}
  return true;
 }
 function shut(){
  attempt++;pending=false;
  fallback=requested=granted=false;old=null;clearTimeout(waiting);
  document.body.classList.remove('fps','freelook');notify(false,false)
 }
 function release(){
  if(locked())document.exitPointerLock?.();
  shut()
 }
 function denied(){
  if(!requested||locked())return;
  requested=false;pending=false;fallback=allowed();
  if(!fallback)return;
  old=null;document.body.classList.add('freelook');notify(true,true)
 }
 // Some browsers implement Pointer Lock but not unadjusted movement.
 // Promise and legacy event paths can both report the same rejection.
 function request(unadjusted){
  const id=++attempt;pending=true;
  const fail=()=>{
   if(id!==attempt||!requested||locked())return;
   if(unadjusted&&allowed())request(false);
   else denied()
  };
  try{
   const p=unadjusted?surface.requestPointerLock({unadjustedMovement:true}):surface.requestPointerLock();
   if(p?.catch)p.catch(fail);
   else pending=false
  }catch{fail()}
 }
 function acquire(){
  if(!allowed()||requested||locked())return;
  if(fallback){release();return}
  requested=true;surface.focus({preventScroll:true});clearTimeout(waiting);
  if(!surface.requestPointerLock){denied();return}
  waiting=setTimeout(denied,1250);
  request(!!raw())
 }
 document.addEventListener('pointerlockerror',()=>{if(!pending)denied()});
 document.addEventListener('pointerlockchange',()=>{
  // Events report the current lock, not the transition that queued them.
  // A quick menu toggle can deliver the old unlock during the new request,
  // or report the same new lock twice.
  if(!locked()){if(granted)shut();return}
  if(!allowed()||(!requested&&!fallback&&!granted)){release();return}
  if(granted)return;
  clearTimeout(waiting);
  granted=true;pending=requested=fallback=false;old=null;
  document.body.classList.remove('freelook');document.body.classList.add('fps');
  notify(true,false)
 });
 document.addEventListener('mousemove',e=>{
  if(!active())return;
  if(!haveFocus())return;
  let dx=e.movementX,dy=e.movementY;
  if(fallback){
   if(e.target!==surface){old=null;return}
   const curr=[e.clientX,e.clientY],was=old;old=curr;
   if(!was)return;
   dx=curr[0]-was[0];dy=curr[1]-was[1];
  }
  if(Number.isFinite(dx+dy)&&(dx||dy)&&abs(dx)<max(448,innerWidth*.78)&&abs(dy)<max(378,innerHeight*.78))look(dx,dy)
 });
 surface.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='mouse'||!allowed())return;
  if(e.button===2){release();return}
  if(e.button===0&&!active())acquire();
 });
 surface.addEventListener('contextmenu',e=>e.preventDefault());
 window.addEventListener('blur',release);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)release()});
 document.addEventListener('keydown',e=>{
  if(e.code==='Escape'&&active()&&!e.repeat){release();e.stopImmediatePropagation()}
 },true);
 return {active,locked,acquire,release}
}
