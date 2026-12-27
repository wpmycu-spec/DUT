// The enrolment preview has its own tiny scene. Re-use the exact in-world
// skeleton, face, clothing and gestures. It also works during campus building.
let creator=null,studio=null;
const disciplines=['工程力学','机械设计','建筑学','船舶与海洋工程','计算机科学','土木工程','数学','化学工程'];
function portraitStudio(){
 const s=new T.Scene(),cam=new T.PerspectiveCamera(40,1,.05,15);
 const model=buildAvatars(B,null,true),hemiLight=new T.HemisphereLight(0xfff7ed,0xd8dcec,2.21);
 const key=new T.DirectionalLight(0xfff5df,2.12),edge=new T.DirectionalLight(0xfaffff,2.57);
 key.position.set(-3,6,4);edge.position.set(2,4,-5);
 s.add(model.root,key,edge,hemiLight);
 const stage=new T.Mesh(new T.CylinderGeometry(.536,.548,.046,64),new T.MeshStandardMaterial({color:0xf7efd7,roughness:.72}));
 stage.position.y=-.025;s.add(stage);
 const ring=new T.Mesh(new T.TorusGeometry(.516,.009,8,90),new T.MeshStandardMaterial({color:0xddaf65,metalness:.66,roughness:.3}));
 ring.position.y=.001;ring.rotation.x=-PI/2;s.add(ring);
 const r=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
 r.domElement.id='previewBody';r.domElement.setAttribute('aria-label','拖动旋转人物');
 r.domElement.onpointerdown=e=>{if(!creator)return;creator.drag=e.clientX;r.domElement.setPointerCapture(e.pointerId)};
 r.domElement.onpointermove=e=>{
  if(creator?.drag!=null){
   creator.yaw+=(e.clientX-creator.drag)*.016;creator.drag=e.clientX
  }
 };
 r.domElement.onpointerup=r.domElement.onpointercancel=r.domElement.onlostpointercapture=()=>{if(creator)creator.drag=null};
 return {s,model,r,cam,stage,t:0,w:0,h:0}
}
// A card is rendered only when that one card opens. Store no nickname,
// biography or network identifier in the cache. Studio and card are never
// rendered at the same time, so they can share a single WebGL context.
const portraitCache=new Map();
let studioTimer=0,studioRetryAt=0;
function discardStudio(){
 clearTimeout(studioTimer);
 if(!studio)return;
 const r=studio.r;studio=null;
 try{r.dispose();r.forceContextLoss?.()}catch(_){}
}
function standbyStudio(){
 if(!studio)return;
 clearTimeout(studioTimer);
 try{
  studio.r.setSize(1,1,false);studio.w=studio.h=0;
  studioTimer=setTimeout(()=>{if(!creator)discardStudio()},90000)
 }catch(_){discardStudio()}
}
function prepareStudio(){
 clearTimeout(studioTimer);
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
 el.replaceChildren();el.textContent='暂时无法显示预览，仍可保存装扮。';
 el.classList.add('missingPreview');
}
function studentPortrait(p){
 if(!p||typeof p!=='object')return '';
 let used=false;
 try{
  const color=clamp(p.color|0,0,31),extra=clamp(p.extra|0,0,3),look=clamp(p.look|0,0,8388607);
  const key=look*128+color*4+extra;
  if(portraitCache.has(key)){
   const src=portraitCache.get(key);portraitCache.delete(key);portraitCache.set(key,src);return src;
  }
  if(creator||!prepareStudio())return '';
  used=true;
  const {s,r,cam,model}=studio,scale=studentDyes.height[(look>>>10)&7]/165;
  r.setPixelRatio(1);r.setSize(240,288,false);
  cam.aspect=5/6;cam.updateProjectionMatrix();
  cam.position.set(0,1.343*scale,1.516*scale);cam.lookAt(0,1.311*scale,0);
  model.update([{id:'self',x:0,y:0,z:0,yaw:.036,color,extra,look,action:'idle'}],.84,.016);
  r.render(s,cam);
  const src=r.domElement.toDataURL('image/png');
  if(!src.startsWith('data:image/png;base64,')||r.getContext().isContextLost())return '';
  portraitCache.set(key,src);
  if(portraitCache.size>8)portraitCache.delete(portraitCache.keys().next().value);
  return src;
 }catch(_){return ''}
 finally{if(used)standbyStudio()}
}
window.addEventListener('pagehide',()=>{
 portraitCache.clear();
 if(!creator)discardStudio()
});
function drawCreator(dt){
 if(!creator||!studio)return;
 try{
  if(studio.r.getContext?.()?.isContextLost?.())throw Error('lost');
  drawCreatorFrame(dt)
 }catch(_){
  discardStudio();studioRetryAt=Date.now()+10000;hasNoPreview()
 }
}
function drawCreatorFrame(dt){
 if(!creator||!studio)return;
 const {s,r,cam,model}=studio,canvas=r.domElement,w=canvas.clientWidth,h=canvas.clientHeight;
 if(!h||!w)return;
 if(studio.w!==w||studio.h!==h){
  studio.w=w;studio.h=h;
  r.setPixelRatio(min(2,window.devicePixelRatio||1));r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()
 }
 const up=creator.close,scale=studentDyes.height[(creator.look>>>10)&7]/165;
 // Fixed full-body framing makes height choices immediately visible. The
 // portrait framing follows the face, keeping eyes and hair in the shot.
 cam.position.set(0,up?1.29*scale:1.11,(up?1.712*scale:3.32)*max(1,(up?.82:.527)/cam.aspect));
 cam.lookAt(0,up?1.235*scale:.921,0);
 studio.t+=dt;
 const t=studio.t,opts=creator;
 model.update([{id:'self',x:0,y:0,z:0,yaw:opts.yaw+(reduceMotion()?0:.094*sin(t*.72)),color:opts.color,extra:opts.extra,look:opts.look,
  action:opts.next>t?opts.motion:'idle'}],t,dt);
 r.render(s,cam);
}
const enrolmentRoles=['在校生','毕业生','准大一新生','游客'];
const studioChoices={
 hair:['短发','长发','丸子头','棒球帽'],
 coats:['卫衣','短袖','羽绒服','学士服','西装','婚纱','实验服','运动装'],
 colors:['海蓝','杏黄','湖绿','樱粉','米白','藤紫','墨黑','枫红'],
 tint:['原发色','墨黑','栗棕','琥珀','浅金','梅子','靛蓝','银灰'],
 skin:['杏桃','象牙','暖白','蜜桃','小麦','琥珀','可可','黑檀'],
 face:['圆脸','瓜子脸','团子脸','方圆脸'],
 features:['明眸','丹凤眼','星星眼','小雀斑'],
 mood:['微笑','大笑','眨眼','害羞','委屈','认真','惊讶','猫猫嘴'],
 bag:['双肩包','不背包','邮差包','登山包'],
 frames:['不戴','圆框','金丝框','墨镜']
};
const creatorBits={f:'face',q:'features',m:'mood',s:'skin',l:'height',o:'outfit',b:'bag',g:'frames',t:'tint'};
function openCreator(method='edit'){
 const editing=activeScene==='walk';
 closePage();hideChat();releaseMotion();
 // Enter on the letter can leave focus inside the name field behind
 // the dialog. Only transfer text focus when no touch keyboard is expected.
 const fromName=!touched&&document.activeElement===dom('recipient');
 prepareStudio();
 const opt=studioChoices;
 const row=(values,key)=>values.map((title,i)=>btn('style',title,'','chip',key+i)).join('');
 const group=(title,content,cls='looks')=>`<div class="styleGroup"><div class="lookLabel">${title}</div><div class="${cls}">${content}</div></div>`;
 const palette=(names,swatches,key,title)=>group(title,
  names.map((n,i)=>{
   const dye=typeof swatches[i]==='string'?swatches[i]:'#'+swatches[i].toString(16).padStart(6,'0');
   return `<button class="dye" data-act="style" data-val="${key+i}" style="--color:${dye}" title="${n}" aria-label="${n+title}"></button>`;
  }).join(''),'dyes');
 const tabs=['形象','五官','穿搭','档案'];
 creator={editing,method,fromName,color:profile.color,extra:profile.extra,look:profile.look||0,yaw:.16,close:false,tab:0,
  motion:'wave',next:(studio?.t||0)+1.72};
 const box=dom('atelier');box.hidden=false;
 box.innerHTML=`<section class="workshop">
  <div class="turntable">
   <div class="proof">${campusEmblem}<span>云游大工</span><small>LINGSHUI</small></div>
   <div id="turntable"></div>
   <div class="orbitKeys">
    <button data-act="spin" data-val="-1" aria-label="向左转">${ico('left')}</button>
    <button data-act="portrait" id="faceScale">${ico('focus',16)} 半身</button>
    <button data-act="spin" data-val="1" aria-label="向右转">${ico('right')}</button>
   </div>
  </div>
  <div class="wardrobe">
   <header class="lookHeader"><div class="kicker">凌水校区　/　${editing?'个人档案':'新生登记'}</div>
   <h2>${editing?'更换装扮':'创建你的角色'}</h2></header>
   <div class="idLine">
    <label>昵称<input id="nick" value="${esc(profile.name)}" placeholder="取个昵称" maxlength="16" required autocomplete="nickname"></label>
    <label>身份<select id="role"><option value="">选填</option>${enrolmentRoles.map(m=>'<option'+(m===profile.role?' selected':'')+'>'+m+'</option>').join('')}</select></label>
   </div>
   <div class="lookTabs" aria-label="装扮与档案">
    ${tabs.map((name,i)=>`<button data-act="style" data-val="tab${i}" aria-controls="lookPage${i}">${name}</button>`).join('')}
   </div>
   <div id="lookPages">
    <div id="lookPage0" class="lookPage">
     ${group('发型',row(opt.hair,'h'))}
     ${palette(opt.tint,studentDyes.tint,'t','发色')}
     ${palette(opt.colors,studentDyes.cloth,'c','服装配色')}
     ${group('头饰',row(['自然','眼镜','猫耳','耳机'],'a'))}
    </div>
    <div id="lookPage1" class="lookPage" hidden>
     ${group('脸型',row(opt.face,'f'))}
     ${group('五官',row(opt.features,'q'))}
     ${group('表情',row(opt.mood,'m'))}
     ${palette(opt.skin,studentDyes.skin,'s','肤色')}
    </div>
    <div id="lookPage2" class="lookPage" hidden>
     ${group('服装',row(opt.coats,'o'))}
     ${group('书包',row(opt.bag,'b'))}
     ${group('眼镜 <small>可和猫耳、耳机叠戴</small>',row(opt.frames,'g'))}
     <div class="styleGroup"><label for="heightDial" class="heightTitle">身高 <output id="heightValue" for="heightDial"></output></label>
     <div class="heightScale">${btn('style','−','','stepHeight','shorter')}<input type="range" min="150" max="185" step="5" id="heightDial">${btn('style','+','','stepHeight','taller')}</div></div>
    </div>
    <div id="lookPage3" class="lookPage" hidden>
     <div class="idLine enrolment">
      <label class="wide">学院<input maxlength="24" id="college" value="${esc(profile.college)}" placeholder="填写学院名称" autocomplete="off"></label>
      <label>专业<input id="major" maxlength="24" value="${esc(profile.major)}" list="majors" placeholder="选择或填写" autocomplete="off"></label>
      <datalist id="majors">${disciplines.map(m=>'<option value="'+m+'"></option>').join('')}</datalist>
      <label>入学年份<input id="year" maxlength="4" value="${esc(profile.year)}" placeholder="如 2026" inputmode="numeric" autocomplete="off"></label>
      <label class="wide">个性签名<input id="motto" maxlength="40" value="${esc(profile.motto)}" placeholder="留一句话" autocomplete="off"></label>
     </div>
     <div class="sampleMajor"><span>以上均为选填</span>${btn('style','选工程力学','','quickMajor','mechanics')}</div>
    </div>
   </div>
   <footer class="lookFooter">
    <div class="lookActions">
     ${btn('randomLook','随机搭配','restart','hollow')}${btn('saveLook',editing?'保存装扮':method==='ride'?'上车报到':'进入校园','arrow','primary')}
    </div>
    <div id="roleTip" role="status"></div>
   </footer>
  </div>
  <button data-act="cancelLook" class="cross" aria-label="返回">${ico('x')}</button>
 </section>`;
 if(studio)dom('turntable').append(studio.r.domElement);else hasNoPreview();
 dom('heightDial').oninput=e=>{
  const n=studentDyes.height.indexOf(+e.target.value);
  if(n<0)return;
  creator.close=false;creator.yaw=.096;creator.look=styleWith(creator.look,'height',n);
  highlightStyle();drawCreator(.001)
 };
 dom('year').oninput=e=>e.target.value=e.target.value.normalize('NFKC').replace(/[^0-9]/g,'').slice(0,4);
 dom('nick').oninput=dom('year').onchange=()=>{if(dom('roleTip')?.classList.contains('warning'))highlightStyle()};
 highlightStyle();drawCreator(.016);
 if(editing)dom('hud').hidden=true;
 else dom('prologue').inert=true;
 box.tabIndex=-1;
 (fromName?dom('nick'):box).focus({preventScroll:true});
}
function highlightStyle(){
 const c=creator,a=decodeStyle(c.look),h=studentDyes.height[a.height];
 const selected=new Set(['h'+(c.color>>3),'a'+c.extra,'c'+(c.color%8),'tab'+c.tab]);
 if(c.extra===1)a.frames=1;
 for(const [k,key] of Object.entries(creatorBits))selected.add(k+a[key]);
 for(const el of dom('atelier').querySelectorAll('[data-act="style"]')){
  const k=el.dataset.val,on=selected.has(k);
  if(k==='taller'||k==='shorter'){
   el.disabled=k==='taller'?h===185:h===150;el.setAttribute('aria-label',k==='taller'?'增高五厘米':'降低五厘米');continue;
  }
  if(k==='mechanics')continue;
  el.classList.toggle('chosen',on);el.setAttribute('aria-pressed',String(on));
 }
 for(let i=0;i<4;i++)dom('lookPage'+i).hidden=i!==c.tab;
 dom('heightDial').value=h;put('heightValue',h+' cm');
 dom('faceScale').innerHTML=ico('focus',16)+(c.close?' 全身':' 半身');
 dom('roleTip').classList.remove('warning');
 const tip=joinCampus&&net.worldAvailable()?'主世界公开游戏名片和活动，请用昵称，勿填联系方式。':'联机公开名片，请用昵称，勿填学号和联系方式。';
 put('roleTip',a.outfit===3&&c.extra>1&&c.tab!==3?'学位帽会暂时收起头饰，换装后恢复。':tip);
}
function creatorAction(cmd,k){
 const c=creator;if(!c)return;
 if(cmd==='style'){
  const n=+k[1];
  if(k.startsWith('tab')){
   c.tab=+k[3];c.close=c.tab===1;c.yaw=.064;c.next=0;
   dom('lookPages').scrollTop=0;
  }else if(k==='mechanics'){
   dom('major').value='工程力学';
  }else if(k==='shorter'||k==='taller'){
   const h=clamp(+dom('heightDial').value+(k==='taller'?5:-5),150,185);
   c.close=false;c.yaw=.096;c.look=styleWith(c.look,'height',studentDyes.height.indexOf(h));
  }else{
   if(k[0]==='h')c.color=n*8+c.color%8;
   if(k[0]==='c')c.color=c.color-c.color%8+n;
   if(k[0]==='a'){
    if(n===1)c.look=styleWith(c.look,'frames',0);
    else if(n>1&&c.extra===1)c.look=styleWith(c.look,'frames',1);
    c.extra=n;
   }
   const field=creatorBits[k[0]];
   if(field&&Number.isInteger(n)){
    if(field==='outfit'&&n>=3&&n<=5&&decodeStyle(c.look).bag===0)c.look=styleWith(c.look,'bag',1);
    if(field==='frames'&&c.extra===1)c.extra=0;
    c.look=styleWith(c.look,field,n);
    if(field==='frames'&&c.extra===0&&n===1){c.extra=1;c.look=styleWith(c.look,field,0)}
    if(field==='bag'||field==='outfit')c.close=false;
    if(field==='frames')c.close=true;
   }
   c.motion=k[0]==='c'?'wave':'idle';c.next=(studio?.t||0)+1;c.yaw=k[0]==='b'?PI-.5:.096;
  }
  highlightStyle();soundCue('tick')
 }else if(cmd==='spin')c.yaw+=Number(k)*PI/4;
 else if(cmd==='portrait'){c.close=!c.close;highlightStyle()}
 else if(cmd==='randomLook'){
  const random=n=>floor(Math.random()*n);
  c.color=random(32);c.extra=[0,0,2,3][random(4)];c.look=random(8388608);
  const a=decodeStyle(c.look);
  if(a.outfit>=3&&a.outfit<=5)c.look=styleWith(c.look,'bag',1);
  if(a.outfit===3)c.extra=0;
  c.motion='heart';c.close=false;c.next=(studio?.t||0)+1.93;c.yaw=0;highlightStyle();soundCue('pop')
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
   Object.assign(profile,{enrolled:true,name:n,color:c.color,extra:c.extra,look:c.look,year,
    role:onText(dom('role').value,8),college:onText(dom('college').value,24),major:onText(dom('major').value,24),motto:onText(dom('motto').value,40)});
   if(!profile.admittedDay)profile.admittedDay=calendarDate();
   dom('recipient').value=n;paperMajor();
   saveProgress();soundCue('stamp')
  }
  creator=null;standbyStudio();dom('atelier').hidden=true;dom('atelier').replaceChildren();
  if(c.editing){
   dom('hud').hidden=false;
   if(save){walker.third=true;doGesture('wave');updateHUD(true)}
   else openPage('profile');
   const back=save?dom('view'):dom('page').querySelector('[data-act=edit]');
   back?.focus({preventScroll:true});
  }else{
   dom('prologue').inert=false;
   if(save)enterGame(c.method);
   else{
    const link=c.fromName?dom('recipient'):c.method==='ride'?
     dom(dom('document').hidden?'returning':'document').querySelector('[data-act=ride]'):dom('fastStart');
    link?.focus({preventScroll:true})
   }
  }
 }
}
