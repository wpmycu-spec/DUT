// The enrolment preview has its own tiny scene. Re-use the exact in-world
// skeleton, face, clothing and gestures. It also works during campus building.
let creator=null,studio=null;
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
  creator.yaw=creator.turn;creator.drag=e.clientX;r.domElement.setPointerCapture(e.pointerId)
 };
 r.domElement.onpointermove=e=>{
  if(e.isPrimary&&creator?.drag!=null){
   creator.yaw+=(e.clientX-creator.drag)*.016;creator.drag=e.clientX;
   if(studio.gen)highlightGenAngle(creator);
  }
 };
 r.domElement.onpointerup=r.domElement.onpointercancel=r.domElement.onlostpointercapture=e=>{if(e.isPrimary&&creator)creator.drag=null};
 // A paused preview may never submit a draw to discover a lost canvas.
 // Leave the renderer alive so Three can rebuild the same context.
 r.domElement.addEventListener('webglcontextlost',()=>{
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
 return {s,model,r,cam,stage,ring,t:0,w:0,h:0,settle:0}
}
// A card is rendered only when that one card opens. Store no nickname,
// biography or network identifier in the cache. Studio and card are never
// rendered at the same time, so they can share a single WebGL context.
const portraitCache=new Map();
let studioTimer=0,studioRetryAt=0;
function discardStudio(){
 clearTimeout(studioTimer);
 if(!studio)return;
 studio.resize?.disconnect();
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
  const {s,r,cam,model}=studio,scale=studentModelScale((look>>>10)&7);
  r.setDrawingBufferSize(240,288,1);
  cam.fov=40;cam.aspect=5/6;cam.clearViewOffset();
  // Keep the card framed on the eyes without clipping a bun or headband.
  cam.position.set(0,1.491*scale,.768*scale);cam.lookAt(0,1.447*scale,0);
  model.update([{id:'self',x:0,y:0,z:0,yaw:.036,color,extra,look,action:'idle'}],.84,.016);
  r.render(s,cam);
  const src=r.domElement.toDataURL('image/png');
  if(!src.startsWith('data:image/png;base64,')||r.getContext().isContextLost())return '';
  portraitCache.set(key,src);
  // A remote student's card can be the first use of this outfit. Replace
  // only that still-open portrait once the embedded eye charts have decoded.
  if(isGentian(look,extra,color)&&gentianAtlas?.userData.onReady){
   gentianAtlas.userData.onReady.push(()=>{
    if(portraitCache.get(key)!==src)return;
    portraitCache.delete(key);
    for(const image of document.querySelectorAll('.student-card .portrait img')){
     if(image.src===src)image.src=studentPortrait({look,extra,color})||src;
    }
   });
  }
  if(portraitCache.size>8)portraitCache.delete(portraitCache.keys().next().value);
  return src;
 }catch(_){return ''}
 finally{if(used)standbyStudio()}
}
window.addEventListener('pagehide',()=>{
 portraitCache.clear();
 if(!creator)discardStudio();
 else if(studio)studio.last=null;
});
function drawCreator(dt){
 if(!creator||!studio||studio.lost)return;
 try{
  drawCreatorFrame(dt)
 }catch(_){
  discardStudio();studioRetryAt=Date.now()+10000;hasNoPreview()
 }
}
function drawCreatorFrame(dt){
 if(!creator||!studio)return;
 // Direct renders (including card capture tools) can resize synchronously.
 // While the workshop is open, read CSS sizes only after its layout changes.
 const {s,r,cam,model}=studio,opts=creator,inspect=opts.tab===1;
 let {w,h,margin}=studio;
 if(!studio.resize||studio.measure){
  w=r.domElement.clientWidth;h=r.domElement.clientHeight;
  if(!h||!w)return;
  margin=opts.orbit.offsetLeft?0:opts.orbit.offsetHeight;
  studio.measure=false;
 }
 const gen=isGentian(opts.look,opts.extra,opts.color);
 const ratio=min(2,max(window.devicePixelRatio||1,gen?2:inspect&&w>=320?1.5:1));
 const resized=studio.w!==w||studio.h!==h||r.getPixelRatio()!==ratio;
 if(resized){
  studio.w=w;studio.h=h;
  r.setDrawingBufferSize(w,h,ratio);
 }
 const still=reduceMotion(),ease=still?1:1-exp(-dt*14);
 const up=opts.focus=mix(opts.focus,+opts.close,ease);
 opts.turn=mix(opts.turn,nearAng(opts.turn,opts.yaw),opts.drag!=null?1:ease);
 const scale=studentModelScale((opts.look>>>10)&7),prev=studio.last;
 const ride=opts.previewAction==='bike';
 const framing=gen!==studio.gen||ride!==studio.ride||resized||margin!==studio.margin||up!==studio.focus||scale!==studio.scale||inspect!==prev?.inspectFace;
 if(framing){
  studio.gen=gen;
  studio.stage.scale.set(ride?1.18:1,1,ride?1.94:1);
  studio.ring.scale.set(ride?1.18:1,ride?1.94:1,1);
  studio.stage.rotation.y=studio.ring.rotation.z=0;
  studio.ride=ride;studio.margin=margin;studio.focus=up;studio.scale=scale;
  // Keep the full-body podium above the buttons. In a close-up the image
  // continues to the frame edge, including the strip behind the controls.
  const crop=max(1,h-studio.margin*(1-up)),aspect=w/crop;
  // A longer lens keeps the feet in proportion. Frame the plinth
  // and the tallest bun together without filling the top with sky.
  const distance=ride?4.86*max(1,.94/aspect):(4.735+2.62*(scale-1))*max(1,.569/aspect);
  // A longer lens and a level view keep the nose in proportion at 90°.
  // Shift the frame up in narrow panels without tilting the camera.
  cam.fov=gen&&!ride?mix(11,9,up):inspect?mix(25,12,up):25;
  const lens=Math.tan(25*PI/360)/Math.tan(cam.fov*PI/360);
  cam.setViewOffset(w,crop,0,inspect?up*crop*clamp((.85-aspect)*.38,0,.083):0,w,h);
  const close=inspect?(gen?1.075:.848)*max(1,.812/aspect):1.396*max(1,.64/aspect);
  cam.position.set(0,mix(1.128,(inspect?1.443:1.483)*scale,up),lens*mix(distance,close*scale,up));
  cam.lookAt(0,mix(.831+.663*(scale-1),(inspect?1.443:1.424)*scale,up),0);
 }
 const t=studio.t+=dt,action=opts.previewAction||(opts.next>t?opts.motion:'idle');
 const yaw=opts.turn+(still||inspect||gen?0:.094*sin(t*.72));
 if(ride){
  studio.stage.rotation.y=yaw;studio.ring.rotation.z=yaw;
 }
 const expression=gen&&inspect?genExpressions[opts.expressionIndex||0]:'';
 const {look,extra}=opts.dressed||packWardrobe(opts);
 // Inspection locks the face, but breathing and hair motion continue.
 // Only reuse an idle pose in reduced motion. After a turn the shoulder
 // lean needs time to settle, even when the orbit snaps into position.
 if(still&&prev){
  if(!studio.still||prev.yaw!==yaw)studio.settle=t+1.8;
  else if(!framing&&t>=studio.settle&&action==='idle'&&prev.action===action&&
     prev.color===opts.color&&prev.look===look&&prev.extra===extra&&prev.expression===expression)return;
 }
 if(r.getContext?.()?.isContextLost?.())return;
 const pose={id:'self',x:0,y:0,z:0,yaw,inspectFace:inspect,color:opts.color,look,extra,action,expression};
 model.update([pose],t,dt);
 if(gen&&gentianAtlas?.userData.onReady){studio.last=null;return}
 r.render(s,cam);
 studio.still=still;studio.last=pose;
}
const enrolmentRoles=['在校生','毕业生','准大一新生','游客'];
const studioChoices={
 hair:['短发','长发','丸子头','棒球帽'],
 coats:['卫衣','短袖','羽绒服','学士服','西装','婚纱','实验服','运动装','海风裙装','运动背心'],
 colors:['海蓝','杏黄','湖绿','樱粉','米白','藤紫','墨黑','枫红'],
 tint:['原发色','墨黑','栗棕','琥珀','浅金','梅子','靛蓝','银灰'],
 skin:['杏桃','象牙','暖白','蜜桃','小麦','琥珀','可可','黑檀'],
 face:['清俊','清雅','甜美','英朗'],
 features:['明眸','丹凤眼','星星眼','小雀斑'],
 mood:['微笑','大笑','眨眼','害羞','委屈','认真','惊讶','猫猫嘴'],
 bag:['双肩包','不背包','邮差包','登山包'],
 frames:['不戴','圆框','金丝框','墨镜']
};
const creatorBits={f:'face',q:'features',m:'mood',s:'skin',l:'height',o:'outfit',b:'bag',g:'frames',t:'tint'};
function openCreator(method='edit'){
 const editing=activeScene==='walk',card=editing&&method==='card';
 if(editing&&mode)resetActivity();
 closePage();hideChat();releaseMotion();
 // Enter on the letter can leave focus inside the name field behind
 // the dialog. Only transfer text focus when no touch keyboard is expected.
 const trigger=document.activeElement;
 const fromName=!touched&&trigger===dom('recipient');
 prepareStudio();
 const opt=studioChoices;
 const row=(values,key)=>values.map((title,i)=>btn('style',title,'','chip',key+i)).join('');
 const group=(title,content,cls='looks')=>`<div class="styleGroup"><div class="lookLabel">${title}</div><div class="${cls}">${content}</div></div>`;
 const palette=(names,swatches,key,title)=>group(title+'<small id="shade'+key+'"></small>',
  names.map((n,i)=>{
   const dye=typeof swatches[i]==='string'?swatches[i]:'#'+swatches[i].toString(16).padStart(6,'0');
   return `<button class="dye" data-act="style" data-val="${key+i}" style="--color:${dye}" title="${n}" aria-label="${n+title}"></button>`;
  }).join(''),'dyes');
 const tabs=['形象','五官','穿搭','档案'];
 creator={editing,method,fromName,trigger:trigger?.closest?.('.entryPoints button'),color:profile.color,...unpackWardrobe(profile.look||0,profile.extra),yaw:.16,turn:.16,close:false,focus:0,tab:0,
  starterHair:!editing&&!profile.enrolled&&!profile.look&&!profile.color&&!profile.extra,
  motion:'wave',next:(studio?.t||0)+1.72};
 // A new arrival at the gate or lake starts dressed for the selected season.
 // Registration and existing wardrobes keep their exact saved preferences.
 const winter=(method==='fresh'||method==='gate')&&!profile.enrolled;
 const destination=method==='fresh'?'凌水湖畔':method==='gate'?'西南门':'凌水校区';
 const initialRole=profile.role||(!editing&&!profile.enrolled?'准大一新生':'');
 if(winter&&!profile.look)creator.look=styleWith(creator.look,'outfit',2);
 const box=dom('atelier');box.classList.toggle('winter',winter);box.hidden=false;
 const title=card?'编辑玉兰卡':editing?'更换装扮':'创建你的角色';
 box.setAttribute('aria-label',title);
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
   <header class="lookHeader"><div class="kicker">${destination}　/　${editing?'个人档案':'入校登记'}</div>
   <h2>${title}</h2></header>
   <div class="idLine">
    <label>昵称<input id="nick" value="${esc(profile.name)}" placeholder="取个昵称" maxlength="16" required autocomplete="nickname"></label>
    <label>身份<select id="role"><option value="">选填</option>${enrolmentRoles.map(m=>'<option'+(m===initialRole?' selected':'')+'>'+m+'</option>').join('')}</select></label>
    ${method==='ride'?'<button id="returnVoice" data-act="returnVoice">'+ico('learn',17)+'<span></span></button>':''}
   </div>
   <div class="lookTabs" aria-label="装扮与档案">
    ${tabs.map((name,i)=>`<button data-act="style" data-val="tab${i}" aria-controls="lookPage${i}">${name}</button>`).join('')}
   </div>
   <div id="lookPages">
    <div id="lookPage0" class="lookPage">
     ${group('人物',row(['男生','女生'],'p')+btn('style','发电机','','chip genChoice','gen'))}
     <div id="genActions" hidden></div>
     ${group('发型',row(opt.hair,'h'))}
     ${palette(opt.tint,studentDyes.tint,'t','发色')}
     ${palette(opt.colors,studentDyes.cloth,'c','服装配色')}
     ${group('头饰',row(['自然','眼镜','猫耳','耳机'],'a'))}
    </div>
    <div id="lookPage1" class="lookPage" hidden>
     <div class="genNote" id="genFace" hidden></div>
     ${group('脸型<small>一键塑形</small>',row(opt.face,'f'))}
     ${group('五官',row(opt.features,'q'))}
     ${group('表情',row(opt.mood,'m'))}
     ${palette(opt.skin,studentDyes.skin,'s','肤色')}
    </div>
    <div id="lookPage2" class="lookPage" hidden>
     <p class="genNote">发电机使用整套服装，可调整身高。选择男生或女生后可自由搭配。</p>
     ${group('服装',row(opt.coats,'o'))}
     ${group('书包',row(opt.bag,'b'))}
     ${group('眼镜 <small>可和猫耳、耳机叠戴</small>',row(opt.frames,'g'))}
     <div class="styleGroup"><label for="heightDial" class="heightTitle">身高 <output id="heightValue" for="heightDial"></output></label>
     <div class="heightScale">${btn('style','−','','stepHeight','shorter')}<input type="range" min="150" max="185" step="5" id="heightDial">${btn('style','+','','stepHeight','taller')}</div></div>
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
     ${btn('randomLook','随机搭配','restart','hollow')}${btn('saveLook',card?'保存玉兰卡':editing?'保存装扮':method==='ride'?'上车报到':'进入校园','arrow','primary')}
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
function paintStoryRole(){
 const role=dom('role').value,alum=role==='毕业生',button=dom('returnVoice');
 if(!alum)creator.otherRole=role;
 button.setAttribute('aria-pressed',String(alum));
 button.querySelector('span').textContent=alum?'已选毕业生，将播放返校旁白':'选「毕业生」，听一段返校旁白';
}
function highlightStyle(){
 const c=creator,a=decodeStyle(c.look),h=studentDyes.height[a.height];
 c.dressed=packWardrobe(c);
 const gen=isGentian(c.look,c.extra,c.color);
 const panel=dom('genActions'),facePanel=dom('genFace');
 dom('lookPages').classList.toggle('genActive',gen);
 panel.hidden=facePanel.hidden=!gen;
 if(gen&&!panel.childElementCount){
  const choices=(names,prefix)=>'<div class="looks">'+names.map((name,i)=>btn('style',name,'','chip',prefix+i)).join('')+'</div>';
  panel.innerHTML=`<div class="genTitle"><b>发电机</b><small>GEN　/　YF–05</small></div>
   <p>银白双马尾 · 蓝色绣球花 · 黑蓝层裙</p>
   <div class="lookLabel">动作预览</div>
   ${choices(['站立','走路','骑车','挥手'],'pose')}
   <div class="lookLabel">观察角度</div>
   ${choices(['正面','斜侧','侧面','背面'],'angle')}`;
  facePanel.innerHTML=`<div class="genTitle"><b>发电机</b><small>表情预览</small></div>
   ${choices(['正视','侧看','闭眼','眨眼'],'expression')}
   <div class="lookLabel">观察角度</div>
   ${choices(['正面','左斜','右斜','侧面'],'turnFace')}
   <p>拖动可转动视角。进入校园后，角色会自然眨眼。</p>`;
 }else if(!gen&&panel.childElementCount){
  panel.replaceChildren();facePanel.replaceChildren();
 }
 const selected=new Set([masculineFace(a.face)?'p0':'p1','h'+(c.color>>3),'a'+c.extra,'c'+(c.color%8),'tab'+c.tab]);
 if(c.extra===1)a.frames=1;
 if(c.summer)a.outfit=a.outfit===1?8:9;
 for(const [k,key] of Object.entries(creatorBits))selected.add(k+a[key]);
 if(gen){
  selected.clear();selected.add('gen');selected.add('tab'+c.tab);
  selected.add('pose'+genPoses.indexOf(c.previewAction||'idle'));
  selected.add('expression'+(c.expressionIndex||0));
 }
 for(const el of dom('atelier').querySelectorAll('[data-act="style"]')){
  const k=el.dataset.val,on=selected.has(k);
  if(k==='h1')el.textContent=a.face===2&&a.outfit!==3&&a.outfit!==5?'双马尾':studioChoices.hair[1];
  if(k==='h0')el.textContent=a.face===0?'碎发':a.face===3?'侧分':studioChoices.hair[0];
  if(k==='taller'||k==='shorter'){
   el.disabled=k==='taller'?h===185:h===150;el.setAttribute('aria-label',k==='taller'?'增高五厘米':'降低五厘米');continue;
  }
  el.classList.toggle('chosen',on);el.setAttribute('aria-pressed',String(on));
  if(on&&el.classList.contains('dye'))put('shade'+k[0],el.title)
 }
 for(let i=0;i<4;i++)dom('lookPage'+i).hidden=i!==c.tab;
 if(gen)highlightGenAngle(c);
 dom('heightDial').value=h;put('heightValue',h+' cm');
 dom('faceScale').innerHTML=ico('focus',16)+(c.close?' 全身':c.tab===1?' 特写':' 半身');
 dom('roleTip').classList.remove('warning');
 const tip=joinCampus&&net.worldAvailable()?'请用昵称。主世界同学可查看你的玉兰卡、寻找你并传送到身边，可在「隐私」中关闭。':
  joinCampus||net.status().online?'联机公开玉兰卡，请用昵称，勿填学号和联系方式。':
  '单人漫游不会公开玉兰卡。请用昵称，勿填学号和联系方式。';
 put('roleTip',a.outfit===3&&c.extra>1&&c.tab!==3?'学位帽会暂时收起头饰，换装后恢复。':tip);
}
const genPoses=['idle','walk','bike','wave'],genExpressions=['open','look','closed','wink'];
const genAngles={angle:[0,-PI/4,PI/2,PI],turnFace:[0,-PI/4,PI/4,PI/2]};
function highlightGenAngle(c){
 const panel=c.tab===1?'genFace':'genActions',key=c.tab===1?'turnFace':'angle';
 for(const el of dom(panel).querySelectorAll('[data-val^="'+key+'"]')){
  const target=genAngles[key][+el.dataset.val.at(-1)];
  const chosen=Math.abs(c.yaw-nearAng(c.yaw,target))<.012;
  el.classList.toggle('chosen',chosen);el.setAttribute('aria-pressed',String(chosen));
 }
}
function creatorAction(cmd,k){
 const c=creator;if(!c)return;
 if(cmd==='style'){
  const n=+k[1];
  if(k==='gen'){
   if(!isGentian(c.look,c.extra,c.color)){
    const {look,extra,summer,color,starterHair}=c;
    c.previousLook={look,extra,summer,color,starterHair};
    c.look=styleWith(genLook,'height',decodeStyle(look).height);
    c.color=genColor;c.extra=0;c.summer=false;c.starterHair=false;
   }
   c.close=false;c.yaw=0;c.next=0;c.previewAction='';c.expressionIndex=0;
  }else if(k.startsWith('angle')||k.startsWith('turnFace')){
   c.yaw=genAngles[k.slice(0,-1)][+k.at(-1)];c.next=0;
  }else if(k.startsWith('expression')){
   c.expressionIndex=+k.at(-1);c.close=true;c.next=0;
  }else if(k.startsWith('pose')){
   c.previewAction=genPoses[+k[4]];c.next=0;c.close=false;
   c.yaw=c.previewAction==='bike'?1.12:c.previewAction==='walk'?.54:0;
  }else if(k.startsWith('tab')){
   c.previewAction='';
   c.tab=+k[3];c.close=c.tab===1;c.yaw=c.close||isGentian(c.look,c.extra,c.color)?0:.064;c.next=0;
   dom('lookPages').scrollTop=0;
  }else if(k==='shorter'||k==='taller'){
   const h=clamp(+dom('heightDial').value+(k==='taller'?5:-5),150,185);
   c.close=false;c.yaw=.096;c.look=styleWith(c.look,'height',studentDyes.height.indexOf(h));
  }else{
   if(k[0]==='p'){
    if(isGentian(c.look,c.extra,c.color)){
     const height=decodeStyle(c.look).height;
     Object.assign(c,c.previousLook||{look:0,extra:0,summer:false,color:0,starterHair:true});
     c.look=styleWith(c.look,'height',height);c.previewAction='';
    }
    const face=decodeStyle(c.look).face;
    if(masculineFace(face)!==(n===0)){
     c.look=styleWith(c.look,'face',face^2);
     // Only the first untouched presets have matching hair. Once the
     // player makes a choice, keep it through all subsequent changes.
     if(c.starterHair)c.color=n*8+c.color%8;
    }
   }
   if(k[0]==='h'){c.starterHair=false;c.color=n*8+c.color%8}
   if(k[0]==='c')c.color=c.color-c.color%8+n;
   if(k[0]==='a'){
    if(n===1)c.look=styleWith(c.look,'frames',0);
    else if(n>1&&c.extra===1)c.look=styleWith(c.look,'frames',1);
    c.extra=n;
   }
   const field=creatorBits[k[0]];
   if(field&&Number.isInteger(n)){
    if(field==='outfit'&&n>=3&&n<=5&&decodeStyle(c.look).bag===0)c.look=styleWith(c.look,'bag',1);
    if(field==='face'&&c.starterHair)c.color=(masculineFace(n)?0:8)+c.color%8;
    if(field==='frames'&&c.extra===1)c.extra=0;
    if(field==='outfit')c.summer=n===8||n===9;
    c.look=styleWith(c.look,field,field==='outfit'&&c.summer?(n===8?1:7):n);
    if(field==='frames'&&c.extra===0&&n===1){c.extra=1;c.look=styleWith(c.look,field,0)}
    if(field==='bag'||field==='outfit')c.close=false;
    if(field==='frames')c.close=true;
   }
   c.motion=k[0]==='c'?'wave':'idle';c.next=(studio?.t||0)+1;
   if(c.tab!==1)c.yaw=k[0]==='b'?PI-.5:.096;
  }
  highlightStyle();soundCue('tick')
 }else if(cmd==='returnVoice'&&c.method==='ride'){
  dom('role').value=dom('role').value==='毕业生'?c.otherRole||'':'毕业生';
  paintStoryRole();soundCue('tick')
 }else if(cmd==='spin'){
  c.yaw+=Number(k)*PI/4;
  if(isGentian(c.look,c.extra,c.color))highlightGenAngle(c);
 }else if(cmd==='portrait'){c.close=!c.close;highlightStyle()}
 else if(cmd==='randomLook'){
  c.previewAction='';
  const random=n=>floor(Math.random()*n);
  c.starterHair=false;
  c.color=random(32);c.extra=[0,0,2,3][random(4)];c.look=random(8388608);
  const a=decodeStyle(c.look);
  c.summer=(a.outfit===1||a.outfit===7)&&random(2)===1;
  if(a.outfit>=3&&a.outfit<=5)c.look=styleWith(c.look,'bag',1);
  if(a.outfit===3)c.extra=0;
  if(isGentian(c.look,c.extra,c.color))c.look=styleWith(c.look,'frames',0);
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
   if(c.editing&&isGentian(c.look,c.extra,c.color)&&!isGentian(profile.look,profile.extra,profile.color)){
    walker.third=profile.third=true;
   }
   Object.assign(profile,{enrolled:true,name:n,color:c.color,...packWardrobe(c),year,
    role:onText(dom('role').value,8),college:onText(dom('college').value,24),major:onText(dom('major').value,24),motto:onText(dom('motto').value,40)});
   if(!profile.admittedDay)profile.admittedDay=calendarDate();
   dom('recipient').value=n;
   saveProgress();soundCue('stamp')
  }
  creator=null;discardStudio();dom('atelier').hidden=true;dom('atelier').replaceChildren();
  if(c.editing){
   dom('hud').hidden=false;
   if(c.method==='card'||!save){
    openPage('profile');
    const back=dom('page').querySelector(c.method==='card'?'[data-act=editCard]':'[data-act=edit]');
    back?.focus({preventScroll:true})
   }else{
    walker.third=true;doGesture('wave');updateHUD(true);
    dom('view').focus({preventScroll:true})
   }
  }else{
   dom('prologue').inert=false;
   if(save)enterGame(c.method);
   else{
    const link=c.trigger||(c.fromName?dom('recipient'):c.method==='ride'?
     (dom('document').hidden?dom('unseal'):dom('document').querySelector('[data-act=ride]')):dom('fastStart'));
    link?.focus({preventScroll:true})
   }
  }
 }
}
