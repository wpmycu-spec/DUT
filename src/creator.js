// The enrolment preview has its own tiny scene. Re-use the exact in-world
// skeleton, face, clothing and gestures. It also works during campus building.
let creator=null,studio=null;
function studioRig(key){
 return key==='midolan'?Midolan:key==='glm'?Glm:null;
}
function portraitStudio(){
 const s=new T.Scene(),cam=new T.PerspectiveCamera(40,1,.05,15);
 // Keep a cool outline on dark hair and a soft bounce under the chin.
 // A lower overhead contribution preserves the seams of ivory outfits.
 const model=buildAvatars(B,null,true),hemiLight=new T.HemisphereLight(0xfff7ef,0xf2dbdc,1.59);
 const key=new T.DirectionalLight(0xfff2e4,1.67),edge=new T.DirectionalLight(0xdceaff,2.19);
 const fill=new T.DirectionalLight(0xe4f1ff,.67);
 key.position.set(-4,4,5);edge.position.set(3,3,-5);fill.position.set(4,.2,5);
 s.add(model.root,key,edge,fill,hemiLight);
 const stage=new T.Mesh(new T.CylinderGeometry(.536,.548,.046,64),new T.MeshStandardMaterial({color:0xe0d7be,roughness:.72}));
 stage.position.y=-.025;s.add(stage);
 const ring=new T.Mesh(new T.TorusGeometry(.516,.009,8,90),new T.MeshStandardMaterial({color:0xddaf65,metalness:.66,roughness:.3}));
 ring.position.y=.001;ring.rotation.x=-PI/2;s.add(ring);
 const r=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
 r.domElement.id='previewBody';r.domElement.setAttribute('aria-label','拖动旋转人物');
 r.domElement.onpointerdown=e=>{
  if(!creator||!e.isPrimary)return;
  if(creator.motion==='turn')creator.next=0;
  creator.yaw=creator.turn;creator.drag=e.clientX;r.domElement.setPointerCapture(e.pointerId)
 };
 r.domElement.onpointermove=e=>{
  if(e.isPrimary&&creator?.drag!=null){
   creator.yaw+=(e.clientX-creator.drag)*.016;creator.drag=e.clientX
  }
 };
 r.domElement.onpointerup=r.domElement.onpointercancel=r.domElement.onlostpointercapture=e=>{if(e.isPrimary&&creator)creator.drag=null};
 // A paused preview may never submit a draw to discover a lost canvas.
 // Leave the renderer alive so Three can rebuild the same context.
 r.domElement.addEventListener('webglcontextlost',()=>{
  campusJoints.release(s);
  if(!creator||studio?.r!==r)return;
  studio.lost=true;hasNoPreview();
 });
 r.domElement.addEventListener('webglcontextrestored',()=>{
  if(studio?.r!==r)return;
  studio.measure=true;studio.w=0;
  if(studio.lost&&creator){
   studio.lost=false;
   const host=dom('turntable');
   host.replaceChildren(r.domElement);host.classList.remove('missingPreview');
  }
 });
 return {s,model,r,cam,stage,ring,focusPoint:new T.Vector3(),t:0,w:0,h:0,settle:0}
}
// In a portrait the focus follows the skull, not the neutral standing
// height. Use the pivot plane instead of the nose to keep a profile
// centred as the figure turns. This is only queried on a zoomed stage.
function studioHead(actor,key,eye,out){
 if(!actor)return false;
 if(key==='midolan'||key==='glm'){
  const head=actor.getObjectByName('Head');
  if(!head)return false;
  // Track the joint plane rather than the iris as the gaze changes.
  head.localToWorld(out.set(0,key==='glm'?.057677:.0754,0));
  return true;
 }
 const skin=actor.getObjectByName(key),rig=skin?.skeleton;
 if(!rig)return false;
 const skull=rig.getBoneByName('Skull');
 if(!skull)return false;
 const bind=rig.boneInverses[rig.bones.indexOf(skull)];
 // The campus skeleton has detached bones in mesh coordinates.
 out.set(0,eye+bind.elements[13],0).applyMatrix4(skull.matrixWorld);
 skin.localToWorld(out);
 return true;
}
// A one-person section of the campus bench, with the same height, depth
// and 84 mm setback as buildBench / takeSeat. Share one draw for all bars.
function studioSeat(){
 const geo=new T.BoxGeometry(1,1,1,4,4,4),pos=geo.attributes.position,norm=geo.attributes.normal;
 const v=new T.Vector3(),inner=new T.Vector3(),n=new T.Vector3();
 for(let i=0;i<pos.count;i++){
  v.fromBufferAttribute(pos,i);
  inner.copy(v).clampScalar(-.458,.458);
  n.subVectors(v,inner).normalize();
  v.copy(inner).addScaledVector(n,.042);
  pos.setXYZ(i,v.x,v.y,v.z);norm.setXYZ(i,n.x,n.y,n.z);
 }
 const seat=new T.InstancedMesh(geo,new T.MeshStandardMaterial({roughness:.71}),22);
 const node=new T.Object3D(),oak=[0xa56845,0xae7047,0xa96a43,0xb6794d,0xad7049],steel=0x3f5156;
 let i=0;
 function slat(x,y,z,w,h,d,color,angle=0){
  node.position.set(x,y,z-.084);node.scale.set(w,h,d);node.rotation.x=angle;
  node.updateMatrix();seat.setMatrixAt(i,node.matrix);seat.setColorAt(i++,new T.Color(color));
 }
 for(let j=0;j<5;j++)slat(0,.45,-.212+j*.105,.91,.063,.094,oak[j]);
 for(let j=0;j<3;j++)slat(0,.61+j*.133,-.252-j*.015,.91,.112,.05,oak[j+1],-.112);
 for(const x of [-.308,.308]){
  slat(x,.373,0,.06,.114,.491,steel);
  slat(x,.636,-.295,.053,.611,.051,steel,-.12);
  slat(x,.277,0,.043,.043,.399,steel);
  for(const z of [-.193,.193]){
   slat(x,.188,z,.055,.36,.058,steel);
   slat(x,.017,z,.092,.034,.094,0x495856);
  }
 }
 seat.name='校园长椅';
 return seat
}
let studioRetryAt=0;
function discardStudio(){
 if(!studio)return;
 studio.resize?.disconnect();
 studio.model.dispose?.();
 for(const prop of [studio.bench,studio.ring,studio.stage])if(prop){
  prop.dispose?.();prop.geometry.dispose();prop.material.dispose()
 }
 const r=studio.r;studio=null;
 try{r.dispose();r.forceContextLoss?.()}catch(_){}
}
function prepareStudio(){
 if(!studio&&Date.now()<studioRetryAt)return false;
 try{
  if(!studio)studio=portraitStudio();
  if(studio.r.getContext?.()?.isContextLost?.())throw Error('lost');
  return true;
 }catch(_){
  discardStudio();studioRetryAt=Date.now()+10000;
  return false;
 }
}
function hasNoPreview(){
 const el=dom('turntable');if(!el)return;
 el.replaceChildren();el.textContent='暂时无法显示预览，仍可保存角色。';
 el.classList.add('missingPreview');
}
// The game, student card and roster all use the same character key. A
// remote card and an older save may only have the compact appearance code.
function studentPortrait(p){
 if(!p)return '';
 return (p.character?CampusCast.get(p.character):CampusCast.forLook(p.look,p.color,p.extra)).portrait||''
}
function refreshCastPortraits(){
 if(creator){
  for(const card of dom('castList').children){
   const person=CampusCast.get(card.dataset.val),image=card.querySelector('img');
   if(person.portrait&&!image.hasAttribute('src'))image.src=person.portrait;
  }
  const key=creator.character,rig=studioRig(key),name=CampusCast.get(key).name;
  const waiting=!!rig&&!rig.ready;
  dom('turntable').setAttribute('aria-busy',String(!CampusCast.ready||waiting));
  put('castStatus',!CampusCast.ready?'正在加载校园角色…':!waiting?'':rig.available?'正在载入'+name+'…':name+'载入失败，请重新打开游戏。');
  if(CampusCast.ready&&waiting&&rig.available&&creator.loading!==key){
   const session=creator;
   session.loading=key;
   rig.load().then(()=>{
    if(session.loading===key)session.loading=null;
    if(creator===session&&creator.character===key)refreshCastPortraits();
   });
  }
  drawCreator(.016);
 }else if(typeof panelKey!=='undefined'&&panelKey==='profile'){
  const slot=dom('page')?.querySelector('.student-card .portrait'),src=studentPortrait(profile);
  if(slot&&src&&!slot.querySelector('img')){
   const img=new Image();img.alt='角色形象';img.src=src;slot.replaceChildren(img)
  }
 }
}
window.addEventListener('pagehide',()=>{
 if(!creator)discardStudio();
 else if(studio)studio.last=null;
});
function drawCreator(dt){
 if(!creator||!CampusCast.ready||!studio||studio.lost)return;
 const rig=studioRig(creator.character);
 if(rig&&!rig.ready)return;
 try{
  drawCreatorFrame(dt)
 }catch(_){
  discardStudio();studioRetryAt=Date.now()+10000;hasNoPreview()
 }
}
function drawCreatorFrame(dt){
 if(!creator||!studio)return;
 // Direct renders can resize synchronously.
 // While the workshop is open, read CSS sizes only after its layout changes.
 const {s,r,cam,model}=studio,opts=creator,inspect=opts.tab===1;
 let {w,h,margin}=studio;
 if(!studio.resize||studio.measure){
  w=r.domElement.clientWidth;h=r.domElement.clientHeight;
  if(!h||!w)return;
  margin=opts.orbit.offsetLeft?0:opts.orbit.offsetHeight;
  studio.measure=false;
 }
 const low=typeof quality!=='undefined'&&quality===0;
 const detail=!low&&w>=320?(inspect?1.5:1.35):1;
 const ratio=min(low?1.25:2,max(window.devicePixelRatio||1,detail),
  Math.sqrt((low?600000:1250000)/(w*h)));
 const resized=studio.w!==w||studio.h!==h||r.getPixelRatio()!==ratio;
 if(resized){
  studio.w=w;studio.h=h;
  r.setDrawingBufferSize(w,h,ratio);
 }
 const still=reduceMotion(),ease=still?1:1-exp(-dt*14);
 const t=studio.t+=dt,move=opts.next>t?opts.motion:'idle';
 // These two clips end facing the opposite way. Hand the completed turn
 // to the outer guide just once. Drag, cancel and tab switches clear next.
 if(opts.character==='glm'&&move==='idle'&&(studio.move==='turn'||studio.move==='arrival')&&
    opts.motion===studio.move&&opts.next>0&&opts.motionId===studio.last?.motionId){
  opts.turn+=PI;opts.yaw+=PI;
 }
 if(studio.move!==move){highlightMove(move);studio.move=move}
 const up=opts.focus=mix(opts.focus,+opts.close,ease);
 const glm=opts.character==='glm',guest=glm||opts.character==='midolan';
 const expression=inspect?opts.expression:'';
 if(move==='turn'&&!guest){
  // A full turn in the studio is an orbit, never a network gesture.
  const u=1-(opts.next-t)/4;
  opts.turn=opts.yaw+2*PI*u*u*(3-2*u)
 }else opts.turn=mix(opts.turn,nearAng(opts.turn,opts.yaw),opts.drag!=null?1:ease);
 const scale=studentModelScale((opts.look>>>10)&7),prev=studio.last;
 // Leave room for a jump, for the handlebars and for a raised wrist.
 const framingMove=move==='bike'?3:move==='jump'?2:move==='cheer'||move==='wave'?1:0;
 const wide=studio.wide=mix(studio.wide||0,framingMove===3?1:0,ease);
 const lift=studio.lift=mix(studio.lift||0,move==='sit'?-.129:framingMove===2?.179:framingMove===1?.062:0,ease);
 const tracking=Math.abs(wide-(studio.prevWide||0))>.0002||Math.abs(lift-(studio.prevLift||0))>.0001;
 const framing=resized||tracking||margin!==studio.margin||up!==studio.focus||scale!==studio.scale||
  inspect!==prev?.inspectFace||prev?.character!==opts.character;
 if(framing){
  studio.prevWide=wide;studio.prevLift=lift;
  studio.margin=margin;studio.focus=up;studio.scale=scale;
  // Keep the full-body podium above the buttons. In a close-up the image
  // continues to the frame edge, including the strip behind the controls.
  const crop=max(1,h-studio.margin*(1-up)),aspect=w/crop;
  // A longer lens keeps the feet in proportion. Frame the plinth
  // and the tallest bun together without filling the top with sky.
  const portrait=(4.735+2.62*(scale-1)+4.53*lift)*max(1,.569/aspect);
  const distance=mix(portrait,max(portrait,4.37/aspect),wide);
  // A longer lens and a level view keep the nose in proportion at 90°.
  // Shift the frame up in narrow panels without tilting the camera.
  cam.fov=inspect?mix(25,12,up):25;
  const lens=Math.tan(25*PI/360)/Math.tan(cam.fov*PI/360);
  cam.setViewOffset(w,crop,0,inspect?up*crop*clamp((.85-aspect)*.38,0,.083):0,w,h);
  const coil=opts.character==='reen'||glm;
  const close=inspect?(coil?1.32:1.15)*max(1,.92/aspect):(coil?1.83:1.68)*max(1,.64/aspect);
  // Centre the eyes while leaving a margin for the ribbon and high bun.
  // Both measurements are in the 165 cm rest pose, before height scaling.
  const person=CampusCast.get(opts.character);
  const eyes=person.eye??1.46,crown=person.top??1.675;
  const focus=inspect?max(eyes-.020,crown-(coil?.246:.215)):max(eyes-.147,crown-(coil?.349:.314));
  cam.position.set(0,mix(1.128+lift,(focus+(inspect?0:.06))*scale,up),lens*mix(distance,close*scale,up));
  cam.lookAt(0,mix(.831+.663*(scale-1)+lift,focus*scale,up),0);
 }
 const action=baseStudioAction(move,opts.character);
 const flight=move==='jump'?clamp(1-(opts.next-t)/.88,0,1):0;
 const {look,character,color,turn:yaw}=opts;
 if(action==='sit'&&!studio.bench)s.add(studio.bench=studioSeat());
 if(studio.bench){
  studio.bench.visible=action==='sit';
  studio.bench.rotation.y=yaw;
 }
 // Inspection locks the face, but breathing and hair motion continue.
 // Only reuse an idle pose in reduced motion. After a turn the shoulder
 // lean needs time to settle, even when the orbit snaps into position.
 if(still&&prev){
  if(!studio.still||prev.yaw!==yaw)studio.settle=t+1.8;
  else if(!framing&&t>=studio.settle&&move==='idle'&&prev.motion===move&&action==='idle'&&prev.action===action&&
     prev.look===look&&prev.expression===expression)return;
 }
 if(r.getContext?.()?.isContextLost?.())return;
 const pose={id:'self',x:0,y:1.04*flight*(1-flight),z:0,yaw,inspectFace:inspect,color,look,character,extra:0,action,
  motion:move,motionId:opts.motionId,expression};
 model.update([pose],t,dt);
 const shift=studio.focusPoint;
 const follow=up>.001&&move!=='idle'&&(move!=='turn'||glm);
 const eye=CampusCast.get(character).eye??1.466;
 if(follow&&studioHead(model.actor('self'),character,eye,shift)){
  shift.y-=eye*scale;
  cam.position.add(shift.multiplyScalar(up));
  try{r.render(s,cam)}finally{cam.position.sub(shift)}
 }else r.render(s,cam);
 studio.still=still;studio.last=pose;
}
const enrolmentRoles=['在校生','毕业生','准大一新生','游客'];
const studioMoves={
 idle:['站立','person'],wave:['挥手','wave'],heart:['比心','heart'],turn:['转身','restart'],
 walk:['散步','route'],run:['跑步','run'],bike:['骑车','bike'],jump:['跳跃','jump'],
 crouch:['蹲下','down'],sit:['坐下','pause'],cheer:['欢呼','star'],photo:['拍照','camera'],
 peace:['比耶','wave'],step:['提步','route'],
 eyes:['眼神','eye'],tails:['摇尾','wave'],arrival:['行进急停','flag']
};
const glmDurations={idle:0,eyes:4,tails:3.2,heart:4,walk:4,run:4.2,turn:2.7,arrival:8.9};
const studyOnly=new Set(['eyes','tails','arrival']);
const basicExpressions=[['正视','open'],['侧看','look'],['闭眼','closed'],['眨眼','wink']];
const glmExpressions=[['自然','auto'],['正视','open'],['半睁','soft'],['闭眼','closed'],['微笑','smile'],
 ['看左','look-l'],['看右','look-r'],['闭左眼','wink-l'],['闭右眼','wink-r'],['笑眯眼','happy']];
function baseStudioAction(move,key){
 return move==='turn'||move==='peace'||move==='step'||studyOnly.has(move)||(key==='glm'&&move==='heart')?'idle':move;
}
function highlightMove(action){
 for(const el of dom('studioMoves').children){
  const on=el.dataset.val===action;
  el.classList.toggle('chosen',on);el.setAttribute('aria-pressed',String(on));
 }
}
const castWash={
 midolan:'#e7e1f3',gentian:'#d4e6ff',reen:'#f0dbf4',glm:'#e2daf8',qinghe:'#d6e7f4',yuning:'#d6e8d6',linyue:'#dcefea',
 jiangxu:'#dedff1',xiacheng:'#fbe7c2',zhixia:'#f5dddb',taotao:'#f7dcd5',chenzhou:'#d8e5f4',wenyu:'#f3e1d0'
};
function castCard(item){
 return `<button class="castChoice" data-act="style" data-val="${item.key}" aria-label="${item.name} · ${item.by}" style="--wash:${castWash[item.key]}">
  <img alt="" draggable="false"><span><b>${item.name}</b><small>${item.by}</small></span>${ico('check',15)}</button>`
}
function openCreator(method='edit'){
 const editing=activeScene==='walk',card=editing&&method==='card';
 if(editing&&mode)resetActivity();
 closePage();hideChat();releaseMotion();
 // Enter on the letter can leave focus inside the name field behind
 // the dialog. Only transfer text focus when no touch keyboard is expected.
 const trigger=document.activeElement;
 const fromName=!touched&&trigger===dom('recipient');
 prepareStudio();
 const tabs=['角色','近看','动作','档案'];
 const selected=CampusCast.get(profile.character);
 creator={editing,method,fromName,trigger:trigger?.closest?.('.entryPoints button'),
  character:selected.key,color:selected.color,look:profile.look,looks:new Map(),
  yaw:0,turn:0,close:false,focus:0,tab:0,expression:'open',motion:'idle',motionId:0,next:0};
 const winter=(method==='fresh'||method==='gate')&&!profile.enrolled;
 const destination=method==='fresh'?'凌水湖畔':method==='gate'?'西南门':'凌水校区';
 const initialRole=profile.role||(!editing&&!profile.enrolled?'准大一新生':'');
 const box=dom('atelier');box.classList.toggle('winter',winter);box.hidden=false;
 const title=card?'编辑玉兰卡':editing?'更换角色':'选择你的角色';
 box.setAttribute('aria-label',title);
 box.innerHTML=`<section class="workshop">
  <div class="turntable">
   <div class="proof">${campusEmblem}<span id="castName"></span><small id="castClub"></small></div>
   <div id="turntable"></div>
   <div id="castStatus" role="status"></div>
   <div class="orbitKeys">
    <button data-act="spin" data-val="-1" aria-label="向左转">${ico('left')}</button>
    <button data-act="portrait" id="faceScale">${ico('focus',16)} 半身</button>
    <button data-act="spin" data-val="1" aria-label="向右转">${ico('right')}</button>
   </div>
  </div>
  <div class="wardrobe">
   <header class="lookHeader"><div class="kicker">${destination}　/　${editing?'个人档案':'入校登记'}</div>
   <h2>${title}</h2></header>
   <div class="idLine">
    <label>昵称<input id="nick" value="${esc(profile.name)}" placeholder="取个昵称" maxlength="16" required autocomplete="nickname"></label>
    <label>身份<select id="role"><option value="">选填</option>${enrolmentRoles.map(m=>'<option'+(m===initialRole?' selected':'')+'>'+m+'</option>').join('')}</select></label>
    ${method==='ride'?'<button id="returnVoice" data-act="returnVoice">'+ico('learn',17)+'<span></span></button>':''}
   </div>
   <div class="lookTabs" aria-label="角色与档案">
    ${tabs.map((name,i)=>`<button data-act="style" data-val="tab${i}" aria-controls="lookPage${i}">${name}</button>`).join('')}
   </div>
   <div id="lookPages">
    <div id="lookPage0" class="lookPage">
     <div id="castList" role="group" aria-label="校园角色">${CampusCast.list.map(castCard).join('')}</div>
    </div>
    <div id="lookPage1" class="lookPage" hidden>
     <div class="castSwitch">
      <button data-act="cycleCast" data-val="-1" aria-label="上一个角色">${ico('left')}</button>
      <strong id="castCaption"></strong>
      <button data-act="cycleCast" data-val="1" aria-label="下一个角色">${ico('right')}</button>
     </div>
     <div class="castAngle" role="group" aria-label="观察角度">
      ${[['正面',0],['斜侧',.5],['左侧',1],['背面',2],['右侧',3]].map(([name,i])=>btn('angle',name,'','chip',i)).join('')}
     </div>
     <div id="castExpression" class="castAngle" role="group" aria-label="表情预览"></div>
     <div class="heightField"><label for="heightDial" class="heightTitle">身高 <output id="heightValue" for="heightDial"></output></label>
      <div class="heightScale">${btn('style','−','','stepHeight','shorter')}<input type="range" min="150" max="185" step="5" id="heightDial">${btn('style','+','','stepHeight','taller')}</div>
     </div>
    </div>
    <div id="lookPage2" class="lookPage" hidden>
     <div id="studioMoves" role="group" aria-label="预览动作">
      ${Object.entries(studioMoves).map(([id,[label,icon]])=>btn('previewMove',label,icon,'chip',id)).join('')}
     </div>
    </div>
    <div id="lookPage3" class="lookPage" hidden>
     <div class="idLine enrolment">
      <label class="wide">学院<input maxlength="24" id="college" value="${esc(profile.college)}" placeholder="填写学院名称" autocomplete="off"></label>
      <label>专业<input id="major" maxlength="24" value="${esc(profile.major)}" placeholder="选填" autocomplete="off"></label>
      <label>入学年份<input id="year" maxlength="4" value="${esc(profile.year)}" placeholder="如 2026" inputmode="numeric" autocomplete="off"></label>
      <label class="wide">个性签名<input id="motto" maxlength="40" value="${esc(profile.motto)}" placeholder="留一句话" autocomplete="off"></label>
     </div>
     <p class="optionalProfile">档案均可留空，入校后也能补充。</p>
    </div>
   </div>
   <footer class="lookFooter">
    <div class="lookActions">
     ${btn('randomLook','随机角色','restart','hollow')}
     ${btn('saveLook',card?'保存玉兰卡':editing?'保存角色':method==='ride'?'上车报到':'进入校园','arrow','primary')}
    </div>
    <div id="roleTip" role="status"></div>
   </footer>
  </div>
  <button data-act="cancelLook" class="cross" aria-label="返回">${ico('x')}</button>
 </section>`;
 creator.orbit=box.querySelector('.orbitKeys');
 // Keep the September portrait for registration. Winter arrivals use
 // the selected view without decoding a second image on the first frame.
 let photo;
 if(winter){
  const scene=document.querySelector('#winterScenery .current img');
  photo=new Image();photo.alt='';photo.src=scene.currentSrc||scene.src;
  const focus=scene.naturalWidth>scene.naturalHeight?WINTER_VIEWS[winterView].focus:50;
  photo.style.setProperty('--focus',focus+'%')
 }else photo=dom('studioCard').content.firstElementChild.cloneNode();
 box.querySelector('.turntable').prepend(photo);
 if(studio){
  const view=studio;
  dom('turntable').append(view.r.domElement);
  if(typeof ResizeObserver==='function'){
   view.resize?.disconnect();
   view.measure=true;
   view.resize=new ResizeObserver(()=>{view.measure=true});
   view.resize.observe(view.r.domElement);
   view.resize.observe(creator.orbit);
  }
 }else hasNoPreview();
 if(method==='ride'){
  dom('role').onchange=paintStoryRole;
  paintStoryRole();
 }
 dom('heightDial').oninput=()=>creatorAction('style','height');
 dom('year').oninput=e=>e.target.value=e.target.value.normalize('NFKC').replace(/[^0-9]/g,'').slice(0,4);
 dom('nick').oninput=dom('year').onchange=()=>{if(dom('roleTip')?.classList.contains('warning'))highlightStyle()};
 highlightStyle();refreshCastPortraits();
 if(editing)dom('hud').hidden=true;
 else dom('prologue').inert=true;
 box.tabIndex=-1;
 (fromName?dom('nick'):box).focus({preventScroll:true});
}
function paintStoryRole(){
 const role=dom('role').value,alum=role==='毕业生',button=dom('returnVoice');
 if(!alum)creator.otherRole=role;
 button.setAttribute('aria-pressed',String(alum));
 button.querySelector('span').textContent=alum?'已选毕业生，将播放返校旁白':'选「毕业生」，听一段返校旁白';
}
function highlightStyle(){
 const c=creator,person=CampusCast.get(c.character),h=studentDyes.height[(c.look>>>10)&7];
 const guest=person.key==='midolan',glm=person.key==='glm',moves=dom('studioMoves');
 moves.classList.toggle('guest',guest||glm);
 const expressions=dom('castExpression');
 const mode=glm?'glm':'basic';
 if(expressions.dataset.mode!==mode){
  expressions.dataset.mode=mode;
  expressions.innerHTML=(glm?glmExpressions:basicExpressions).map(([name,id])=>btn('expression',name,'','chip',id)).join('');
 }
 for(const el of expressions.children){
  const on=el.dataset.val===c.expression;
  el.classList.toggle('chosen',on);el.setAttribute('aria-pressed',String(on));
 }
 for(const el of moves.querySelectorAll('[data-val=peace],[data-val=step]'))el.hidden=!guest;
 for(const el of moves.children)if(studyOnly.has(el.dataset.val))el.hidden=!glm;
 put('castName',person.name);put('castClub',person.by);put('castCaption',person.name+' · '+person.by);
 for(const el of dom('atelier').querySelectorAll('[data-act="style"]')){
  const k=el.dataset.val,on=k===person.key||k==='tab'+c.tab;
  if(k==='taller'||k==='shorter'){
   el.disabled=k==='taller'?h===185:h===150;el.setAttribute('aria-label',k==='taller'?'增高五厘米':'降低五厘米');continue;
  }
  el.classList.toggle('chosen',on);el.setAttribute('aria-pressed',String(on));
 }
 for(let i=0;i<4;i++)dom('lookPage'+i).hidden=i!==c.tab;
 dom('heightDial').value=h;put('heightValue',h+' cm');
 dom('faceScale').innerHTML=ico('focus',16)+(c.close?' 全身':c.tab===1?' 特写':' 半身');
 dom('roleTip').classList.remove('warning');
 const tip=joinCampus&&net.worldAvailable()?'请用昵称。主世界同学可查看你的玉兰卡、寻找你并传送到身边，可在「隐私」中关闭。':
  joinCampus||net.status().online?'联机公开玉兰卡，请用昵称，勿填学号和联系方式。':
  '单人漫游不会公开玉兰卡。请用昵称，勿填学号和联系方式。';
 put('roleTip',tip);
}
// Keep unsaved height edits per person until the user saves or cancels.
function chooseCharacter(person){
 const c=creator;
 // The trial starts with the current character's name. A typed nickname
 // belongs to the player and must survive all subsequent selections.
 const nick=dom('nick');
 if(c.method==='trial'&&nick.value===CampusCast.get(c.character).name)nick.value=person.name;
 c.looks.set(c.character,c.look);
 c.character=person.key;c.look=c.looks.get(person.key)??person.look;c.color=person.color;
 c.close=c.tab===1;c.yaw=c.turn=c.next=0;
 c.motion='idle';c.expression='open';c.motionId++;
 highlightStyle();refreshCastPortraits()
}
function creatorAction(cmd,k){
 const c=creator;if(!c)return;
 if(cmd==='style'){
  if(k.startsWith('tab')){
   c.tab=+k[3];c.close=c.tab===1;c.yaw=0;c.next=0;
   dom('lookPages').scrollTop=0;highlightStyle();
  }else if(k==='shorter'||k==='taller'||k==='height'){
   const h=clamp(+dom('heightDial').value+(k==='taller'?5:k==='shorter'?-5:0),150,185);
   c.close=false;c.look=(c.look&~(7<<10))|(studentDyes.height.indexOf(h)<<10);
   highlightStyle();
  }else chooseCharacter(CampusCast.get(k));
  if(k!=='height')soundCue('tick');
 }else if(cmd==='previewMove'&&studio&&Object.hasOwn(studioMoves,k)){
  c.motion=k;c.motionId++;c.close=false;c.yaw=k==='turn'?c.turn:0;
  const span=c.character==='glm'?glmDurations[k]:undefined;
  c.next=k==='idle'?0:studio.t+(span??(k==='jump'?.88:4));
  if(k==='bike')c.yaw=-PI*.24;
  if(k==='sit')c.yaw=-PI*.18;
  soundCue('tick');highlightStyle();
 }else if(cmd==='returnVoice'&&c.method==='ride'){
  dom('role').value=dom('role').value==='毕业生'?c.otherRole||'':'毕业生';
  paintStoryRole();soundCue('tick')
 }else if(cmd==='expression'){
  c.expression=k;c.close=true;c.next=0;highlightStyle()
 }else if(cmd==='angle'){c.yaw=-Number(k)*PI/2;c.close=true;highlightStyle()}
 else if(cmd==='spin'){
  if(c.motion==='turn'&&c.next){c.next=0;c.yaw=c.turn}
  c.yaw+=Number(k)*PI/4
 }else if(cmd==='portrait'){c.close=!c.close;highlightStyle()}
 else if(cmd==='randomLook'||cmd==='cycleCast'){
  const list=CampusCast.list,i=list.indexOf(CampusCast.get(c.character));
  const shift=cmd==='randomLook'?1+floor(Math.random()*(list.length-1)):Number(k);
  chooseCharacter(list[(i+shift+list.length)%list.length]);soundCue('pop')
 }else if(cmd==='cancelLook'||cmd==='saveLook'){
  const save=cmd==='saveLook';
  if(save){
   const n=shortName(dom('nick').value);
   function warn(message,target){
    put('roleTip',message);dom('roleTip').classList.add('warning');dom(target).focus()
   }
   if(!n){warn('请给角色取个昵称。','nick');return}
   const year=dom('year').value;
   if(year&&!/^\d{4}$/.test(year)){
    c.tab=3;highlightStyle();warn('入学年份可留空，填写时请输入四位数字。','year');return
   }
   if(profile.character!==c.character){
    profile.viewChosen=false;
    if(CampusCast.isGuest(c.character))chooseTravelView(true);
   }
   Object.assign(profile,{enrolled:true,name:n,character:c.character,color:c.color,look:c.look,extra:0,year,
    role:onText(dom('role').value,8),college:onText(dom('college').value,24),major:onText(dom('major').value,24),motto:onText(dom('motto').value,40)});
   if(!profile.admittedDay)profile.admittedDay=calendarDate();
   dom('recipient').value=n;
   saveProgress();soundCue('stamp')
  }
  creator=null;discardStudio();dom('atelier').hidden=true;dom('atelier').replaceChildren();
  if(c.editing){
   dom('hud').hidden=false;
   if(c.method==='card'||!save&&c.method!=='trial'){
    openPage('profile');
    const back=dom('page').querySelector(c.method==='card'?'[data-act=editCard]':'[data-act=edit]');
    back?.focus({preventScroll:true})
   }else{
    if(!profile.viewChosen||profile.third)doGesture('wave');
    updateHUD(true);
    dom('view').focus({preventScroll:true})
   }
  }else{
   dom('prologue').inert=false;
   if(save)enterGame(c.method);
   else{
    mobileHUD.endPlay();
    const link=c.trigger||(c.fromName?dom('recipient'):c.method==='ride'?
     (dom('document').hidden?dom('unseal'):dom('document').querySelector('[data-act=ride]')):dom('fastStart'));
    link?.focus({preventScroll:true})
   }
  }
 }
}
