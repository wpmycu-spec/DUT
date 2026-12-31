// 凌水照相馆。排队和服装只作用于本地取景，原地的网络角色保持真实坐标。
// Photos are ephemeral JPEGs. Neither a room host nor a game save receives them.
const cameraUI=(()=>{
 const themes={
  wed:['连理新人','替新人按快门','喜结连理','heart'],
  love:['情侣婚纱','情侣婚纱照','在连与理之间，遇见你。','heart'],
  fun:['室友搞怪','室友搞怪婚纱照','说好一起早八，谁也别迟到。','people'],
  grad:['毕业纪念','毕业纪念照','山海相逢，毕业快乐！','learn'],
  fresh:['新生入学','新生入学照','你好，大工。今天起，我是大工人。','mail'],
  class:['全班合照','全班集体照','这一班人，要常常见面。','campus']
 };
 const couplePoses=['并肩牵手','合捧爱心','捧花对望'];
 const actions=[['wave','挥手'],['heart','比心'],['cheer','欢呼'],['idle','微笑']];
 const pairPoses={
  love:[['双人比心','heart','heart'],['向你招手','heart','wave'],['相视一笑','idle','idle']],
  fun:[['宿舍最美','cheer','heart'],['互拍表情包','photo','cheer'],['是谁在卷','crouch','wave']],
  grad:[['学士合照','idle','wave'],['毕业快乐','cheer','cheer'],['比个心吧','heart','heart']],
  fresh:[['我被录取了','idle','idle'],['迎新志愿者','idle','wave'],['你好同学','wave','wave']],
  class:[['看镜头','idle'],['一二三','wave'],['毕业季','heart']]
 };
 const formats=[[16/9,'16∶9'],[4/3,'4∶3'],[1,'1∶1'],[3/4,'3∶4']];
 const papers=[
  ['暖白','#fff9ec','#153f4d','#56716d','#a04133','#c8b994'],
  ['海蓝','#123e50','#fff6df','#bededc','#efc482','#55818c'],
  ['胭脂','#fff1e9','#753540','#966765','#ac3746','#dcb7a6'],
  ['校徽','#fffcf5','#163e56','#426982','#a3352c','#b9bcb7'],
  ['封面','#192e52'],
  ['原片','#e2e5e6']
 ];
 const capacity=9,roll=[];
 const classSize=30,classActivity='参加南门班照';
 // The standing row groups around the gaps in the six letters. These are
 // spacing values at the row itself, accounting for the distance to the wall.
 const backRow=[.435,1.891,2.66,3.431,4.571,5.334,6.102,7.518,8.349];
 const openClass=m=>m?.kind==='wed'&&m.style==='class'&&m.classReady;
 const canJoin=()=>net.status().online&&net.social().enabled&&!net.social().invisible;
 let serial=0,chosen=0,draft=null,initialized=false;
 const active=()=>mode?.kind==='camera'||mode?.kind==='wed';
 const inStudio=()=>mode?.kind==='wed';
 const suggestion=studio=>innerWidth<innerHeight?(studio?1:3):
  (studio||typeof scenicWalk!=='undefined'&&scenicWalk.active?0:1);
 const inAlbum=()=>typeof panelKey!=='undefined'&&panelKey==='album';
 const selected=id=>roll.find(o=>o.id===Number(id));
 const viewing=()=>inAlbum()?chosen:active()?mode.review:0;
 const photoBtn=(op,label,icon='',cls='',value='',disabled=false)=>btn('album-'+op,label,icon,cls,value,disabled);
 const pairStyles=style=>style==='fun'||style==='love';
 const selfStyle=()=>walker.fly?'空中取景':mode.self?'人像合影':scenicWalk.viewpoint()?.title||'自由取景';
 const dateCode=d=>[d.getFullYear(),d.getMonth()+1,d.getDate()].map(n=>String(n).padStart(2,'0')).join('.');
 const todayPlace=()=>indoor?interiorName():scenicWalk.viewpoint()?.title||locateName(walker.x,walker.z);
 function fieldNote(m){
  const spot=!inStudio()&&!m.assignment&&!m.self&&scenicWalk.viewpoint();
  if(!spot)return '';
  if(m.stone)return '让积雪勾出石沿，给校名两侧留一点空白。';
  return formats[m.ratio][0]<1?spot.portraitTip:spot.tip
 }
 const studioDistance=()=>!indoor&&!walker.fly&&dist2(walker.x,walker.z,wedding.x,wedding.z)<17*17;
 const idSort=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;

 function begin(wed=false,self=false,peerId=''){
  if(!finished||activeScene!=='walk')return;
  initialize();
  if(wed&&!studioDistance())moveTo('south');
  const studio=!!wed,paired=typeof peerId==='string'&&!!peerId;
  const s={kind:studio?'wed':'camera',self:!walker.fly&&(!!self||paired),pose:'wave',
   index:0,style:studio?(paired?'love':'wed'):'',partner:paired?peerId:'',
   include:paired,classReady:false,part:'',seat:0,swap:false,zoom:1,ratio:suggestion(studio),customRatio:false,
   yaw:walker.yaw,pitch:walker.pitch,lift:0,pan:0,grid:false,timer:false,due:0,
   review:0,actors:[],real:[],label:'',warning:'',lastCheck:-1000};
  // The atlas shows the couple at South Gate. Keep them in this first
  // exposure until the photographer explicitly chooses the bare stone.
  // Decide before startActivity builds the viewfinder, so its controls
  // only need to be laid out once. Leave photo invitations intact.
  s.stone=!studio&&!s.self&&studioDistance()&&scenicWalk.viewpoint()?.id!=='lianli';
  clearWalkNotices();
  startActivity(s);
  if(studio)stage();
  else if(s.stone)wedding.studio('stone')
 }
 function stage(){
  if(!inStudio())return;
  const m=mode;
  if(m.style!=='wed')m.self=true;
  wedding.studio(m.style==='wed'&&!m.self?'':m.style);
  wedding.pose(m.style==='wed'?m.index:0);
  m.pan=m.lift=0;m.zoom=1;m.layout=null;
 }
 function end(){
  if(!active())return;
  if(inStudio()){wedding.studio();wedding.pose(0)}
  else if(mode.stone)wedding.studio();
  screenCanvas.classList.remove('lc-film');
  for(const key of ['top','left','width','height'])screenCanvas.style.removeProperty(key);
  queueResize();mirrorTime=-100;shadowPreset=-1;
  if(!inAlbum())draft=null;
 }
 // The viewfinder and exported frame have the same aspect, even on portrait
 // phones. The engine's regular resize() takes over again on leaving the camera.
 function fitFilm(){
  if(metrics.exposing||mode.review)return;
  const base=dom('lc-space');
  if(!base||!base.clientWidth||!base.clientHeight)return;
  if(!mode.customRatio&&mode.ratio!==suggestion(inStudio())){
   mode.ratio=suggestion(inStudio());
   const btn=dom('activity').querySelector('.lc-format');
   if(btn)btn.innerHTML=ico('full',18)+formats[mode.ratio][1];
   const note=dom('lc-atlas-tip');
   if(note)note.textContent=fieldNote(mode)
  }
  const ratio=formats[mode.ratio][0],key=[base.clientWidth,base.clientHeight,ratio,quality,renderScale,innerWidth,innerHeight].join('/');
  if(mode.layout===key&&mode.box===base&&abs(camera.aspect-ratio)<.001&&screenCanvas.width===mode.w)return;
  mode.layout=key;mode.box=base;
  const r=base.getBoundingClientRect(),w=min(r.width,r.height*ratio),h=w/ratio;
  const l=r.x+(r.width-w)/2,t=r.y+(r.height-h)/2;
  const style={left:l+'px',top:t+'px',width:w+'px',height:h+'px'};
  screenCanvas.classList.add('lc-film');
  Object.assign(screenCanvas.style,style);
  const frame=dom('lc-glass');if(frame)Object.assign(frame.style,style);
  const dpr=min(window.devicePixelRatio||1,quality===0?1.15:quality===2?2:1.6,sqrt(2016000/(w*h)))*renderScale;
  const width=max(2,round(w*dpr)),height=max(2,round(h*dpr));
  if(screenCanvas.width!==width||screenCanvas.height!==height||renderer.getPixelRatio()!==1)
   renderer.setDrawingBufferSize(width,height,1);
  mode.w=screenCanvas.width;camera.aspect=ratio;camera.updateProjectionMatrix();setU('uLevel',h*dpr);
 }
 function pose(q){
  if(!active())return;
  q.action=walker.fly?'idle':walker.bike?'bike':mode.self?mode.pose:'photo';
  if(inStudio())q.yaw=atan2(wedding.x-walker.x,wedding.z-walker.z);
  // The public activity acts as a voluntary sign-up, scoped to this
  // location and this theme. No photos or signatures are transmitted.
  if(openClass(mode)&&canJoin()){q.activity=classActivity;q.action='photo'}
 }
 // Keep local and network positions separate. Only accepted partners or
 // visually nearby classmates of the same room can join a staged portrait.
 function companions(m){
  m.part='';
  if(!m.self)return [];
  if(openClass(m)){
   if(!canJoin())return [];
   const allowed=new Set(net.social().people.filter(c=>c.activity===classActivity).map(c=>c.id));
   const list=net.peers().filter(p=>allowed.has(p.id)&&p.room===''&&p.action==='photo'&&
      dist2(p.x,p.z,wedding.x,wedding.z)<17*17&&abs(p.y-walker.y)<2.44);
   if(list.length<classSize)return list;
   // Always include this player. If a second class is at the same spot,
   // the same visible roster is split identically on each client.
   const self=net.status().id;
   const ids=[self,...list.map(p=>p.id)].sort();
   const group=floor(ids.indexOf(self)/classSize);
   const seats=new Set(ids.slice(group*classSize,(group+1)*classSize));
   m.part='第 '+(group+1)+' 组 · ';
   return list.filter(p=>seats.has(p.id))
  }
  if(!m.include||m.style==='class'&&!m.partner)return [];
  const list=[];
  for(const p of net.peers()){
   if(p.room!==myRoomId()||!Number.isFinite(p.x+p.y+p.z))continue;
   if(m.partner===p.id){list.unshift(p);continue}
   if(m.partner)continue;
   if(abs(p.y-walker.y)>2.44||dist2(p.x,p.z,walker.x,walker.z)>5.6**2)continue;
   list.push(p)
  }
  if(m.partner&&!list.some(p=>p.id===m.partner))return [];
  if(!m.partner)list.sort((a,b)=>dist2(a.x,a.z,walker.x,walker.z)-dist2(b.x,b.z,walker.x,walker.z));
  return list.slice(0,1)
 }
 function me(){
  return {id:'self',name:profile.name,color:profile.color,extra:profile.extra,look:profile.look||0};
 }
 // Studio stand-ins keep the same face across seats and sessions. Build
 // their wardrobe once. Player appearances and network packets stay untouched.
 const classmates=Array.from({length:classSize},(_,i)=>{
  const colors=[13,2,16,27,5,12,19,7,14,1,21,8,26,0,20,22];
  const pick=choices=>choices[i%choices.length];
  const extra=pick([0,1,0,2,0,3,0]);
  let look=styleWith(0,'face',i%4);
  look=styleWith(look,'features',pick([3,0,2,0,1]));
  look=styleWith(look,'mood',pick([0,0,7,0,0,2,0,0,0,0,6]));
  look=styleWith(look,'skin',pick([0,2,1,2,0,3,1,4,2,5,0]));
  look=styleWith(look,'height',pick([0,5,3,1,4,6,2]));
  look=styleWith(look,'tint',pick([2,0,3,4,1,0,0,5,1,0,2,6,0]));
  if(!extra&&i%3===0)look=styleWith(look,'frames',2);
  const bag=pick([1,0,2,1,3,1,0,1,0]);
  look=styleWith(look,'bag',bag);
  const coat=pick([0,2,0,0,2,2,0]),summer=pick([1,7,0,1,1,0]);
  return {id:'photo:classmate:'+i,color:pick(colors),extra,look,
    winter:styleWith(look,'outfit',coat),summer:styleWith(look,'outfit',summer)};
 });
 function classmate(i){
  const {id,color,extra,look,winter,summer}=classmates[i];
  return {id,color,extra,look:season===3?winter:season===1?summer:look};
 }
 function group(m){
  const peers=companions(m),out=m.self?[me(),...peers]:[];
  m.warning='';
  if(m.self&&m.include&&!openClass(m)&&!peers.length)m.warning=m.partner?'同伴暂时离开了取景区':'附近还没有同伴';
  m.real=peers.map(p=>p.id);
  if(peers.length){
   const selfId=net.status().id;
   if(selfId)out.sort((a,b)=>idSort({id:a.id==='self'?selfId:a.id},{id:b.id==='self'?selfId:b.id}))
  }
  if(pairStyles(m.style)&&out.length<2)out.push(classmate(1));
  if(m.style==='class'){
   while(out.length<classSize)out.push(classmate(out.length));
   if(m.seat){
    const i=out.findIndex(p=>p.id==='self'),j=(i+m.seat)%classSize;
    [out[i],out[j]]=[out[j],out[i]]
   }
  }
  if(m.swap&&out.length>1)[out[0],out[1]]=[out[1],out[0]];
  return out
 }
 const zoomed=fov=>clamp(2*Math.atan(Math.tan(.5*fov*deg)/mode.zoom)/deg,9,125);
 // Like the 2024 graduation gallery, 18 classmates stand along the
 // upper bank and 12 crouch on the low step. Keep the stair ends free.
 function southView(m,list){
  const type=m.style,isClass=type==='class',npc=type==='wed',i=m.index;
  const shot=wedding.views[npc?i:0];
  let eye=shot.eye,look=shot.look,fov=shot.fov;
  if(isClass){
   eye=wedding.stagePoint(0,14.24,3.861);
   look=wedding.stagePoint(0,1.615,2.336);
   fov=2*Math.atan(max(.438,.798/camera.aspect))/deg;
  }else if(!npc){
   const side=i===2&&type!=='fresh';
   eye=wedding.stagePoint(-3.023+(side?.28:0),4.86,1.861);
   look=wedding.stagePoint(-3.023,.697,1.785);
   fov=max(34,2*Math.atan(.486/camera.aspect)/deg)
  }
  const turn=m.pan+(isClass?0:-.021*m.lift),d=hypot(eye[0]-look[0],eye[2]-look[2]);
  gaze(eye[0]+turn*d,eye[1]+m.lift*d,eye[2],...look,zoomed(fov));
  if(!isClass)m.focus=portraitFocus(...look,npc?.65:.56);
  const pair=pairPoses[type]?.[i];
  m.actors=list.map((player,k)=>{
   let action=m.pose,costume='',side=k?1:-1,offset,depth,turn=0;
   if(isClass){
    const row=k>=18,col=row?k-18:k;
    offset=(row?(floor(col/2)+.5)*.956:backRow[floor(col/2)])*(col%2?1:-1);
    depth=row?3.796:1.568;
    action=row?'crouch':i===0?'idle':i===1?(k%2?'wave':'heart'):'heart';
    if(i===2)costume='graduate';
   }else if(npc){
    offset=-3.023+(k===0?1:-1)*(m.swap&&list.length===1?-1:1)*1.107;depth=.746;
    action=k===0?m.pose:'heart';
   }else{
    offset=-3.023+(list.length===1?0:side*(type==='love'?.382:.444));depth=.728;
    action=pair[1+k]||'idle';
    if(type==='grad')costume='graduate';
    if(type==='fresh'&&action==='idle')costume='fresh';
    if(pairStyles(type))costume=(type==='love'?k===0:k===1)?'gown':'suit';
    if(type==='love'&&i===2)turn=-side*.786;
   }
   const [x,,z]=wedding.stagePoint(offset,depth);
   const yaw=atan2(camera.position.x-x,camera.position.z-z)+turn;
   return {...player,x,z,y:floorAt(x,z)+.009,yaw,action,costume}
  });
 }
 function freeView(m){
  const p=walker,y=p.y+walkEyeHeight(p);
  const scenic=typeof scenicWalk!=='undefined'&&scenicWalk.active;
  const shot=scenic&&scenicWalk.framedLens(camera.aspect);
  const lens=shot?shot.fov:scenic?fovBase:touchLens(fovBase);
  const yaw=m.yaw+(shot?shot.yaw-p.yaw:0),pitch=m.pitch+(shot?shot.pitch-p.pitch:0);
  gaze(p.x,y,p.z,p.x+sin(yaw),y+Math.tan(pitch),p.z-cos(yaw),zoomed(lens||64));
  m.actors=[];m.real=[]
 }
 // A short, collision-tested arm, anchored to the player's feet. A narrow
 // corridor can shorten it. If no angle fits, revert to the supported view.
 function placeTripod(m,count){
  const p=walker,goal=p.bike?4.4:3.14;
  let best=null;
  for(const angle of [0,.23,-.23,.56,-.56,1.02,-1.02,1.57,-1.57,2.22,-2.22,PI]){
   const yaw=m.yaw+angle,fx=sin(yaw),fz=-cos(yaw),right=cos(yaw),back=sin(yaw);
   for(const shift of count===2?[0,.445,-.445]:[0]){
    const x=p.x+right*shift,z=p.z+back*shift;
    const sites=[];
    for(let k=0;k<count;k++){
     const u=count===2?(k?.445:-.445):0,xx=x+u*right,zz=z+u*back,h=floorAt(xx,zz,p.floor);
     if(abs(h-p.floor)>.253||!passable(xx,zz,.251,p.floor))break;
     sites.push([xx,h,zz])
    }
    if(sites.length<count)continue;
    let r=0;
    for(let s=.207;s<=goal;s+=.149){
     const a=x-s*fx,b=z-s*fz;
     if(!passable(a,b,.182,p.floor)||floorAt(a,b,p.floor)>p.floor+.64)break;
     r=s
    }
    const score=min(2.24,r)-abs(angle)*.49-abs(shift)*.19;
    if(r>(count===2?1.11:.885)&&(!best||score>best.score))best={score,sites,x,z,fx,fz,r};
    if(best&&best.score>=2.239)return best
   }
  }
  return best
 }
 // Check the whole sight line. A step from a reading room onto its open
 // terrace can put only one end of the arm under the ceiling.
 function tripodCeiling(t,floorY){
  const target=floorY+1.04,steps=Math.ceil(t.r/.25);
  let top=Infinity;
  for(let i=1;i<=steps;i++){
   const f=i/steps,x=t.x-t.r*f*t.fx,z=t.z-t.r*f*t.fz;
   const roof=indoor?rooms[indoor].ceiling?.(x,z)??floorY+2.78:outdoorCeiling(x,z);
   if(Number.isFinite(roof))top=min(top,target+(roof-.1-target)/f)
  }
  return top
 }
 function selfie(m,list){
  const p=walker,key=[indoor,p.x,p.z,p.floor,p.bike,m.yaw,list.length].join('/');
  if(m.tripodKey!==key){
   m.tripodKey=key;m.plan=placeTripod(m,list.length);
   if(!m.plan&&list.length===2)m.plan=placeTripod(m,1);
   if(m.plan)m.plan.top=tripodCeiling(m.plan,p.floor);
  }
  const t=m.plan;
  if(!t){m.warning='这里放不下脚架，请移到空地';freeView(m);return}
  if(t.sites.length<list.length){
   list=[me()];m.real=[];m.warning='这里站不开两人，请移到空地'
  }
  const {x,z,fx,fz,r}=t;
  const h=1.11+r*(.106+m.lift);
  const y=min(t.top,p.floor+max(.68,h)),cx=x-r*fx,cz=z-r*fz;
  const vFov=2*Math.atan(max(p.bike?1.57:1.237,(list.length===2?1.217:.816)/camera.aspect)/r)/deg;
  gaze(cx,y,cz,x,p.floor+1.04,z,zoomed(vFov));
  m.focus=portraitFocus(x,p.floor+1.4,z,.58);
  m.actors=list.map((q,k)=>{
   const [x,y,z]=t.sites[k],yaw=atan2(cx-x,cz-z);
   return {...q,x,y,z,yaw,faceLens:true,action:p.bike&&list.length===1?'bike':k?'heart':m.pose}
  })
 }
 function view(){
  if(!active())return;
  fitFilm();
  const m=mode,list=group(m);
  m.focus=null;
  if(inStudio())southView(m,list);
  else if(m.self)selfie(m,list);
  else freeView(m);
  if(m.assignment&&!metrics.exposing&&!m.review)framingUI.meter(m);
  if(!metrics.exposing&&!m.review&&performance.now()-m.lastCheck>350){
   let info=m.actors.length?(m.style==='wed'?'与新人合影':m.actors.length===1?'单人入镜':m.actors.length+' 人入镜'):'';
   if(inStudio()&&m.style==='class')info=m.part+(m.real.length?'在线 ':'本人 ')+(m.real.length+1)+' 人';
   else if(m.real.length)info+=(info?' · ':'')+'在线同学 '+m.real.length+' 人';
   const standins=m.actors.length-m.real.length-1;
   if(standins>0)info+=(info?' · ':'')+'游戏同学 '+standins+' 人';
   const cropped=m.style==='class'?m.actors.some(p=>!onFilm(p)):
    m.real.length&&!m.actors.some(p=>m.real.includes(p.id)&&onFilm(p));
   put('lc-roster',m.warning||(cropped?'有人在画面外，试试缩小倍率':info));m.lastCheck=performance.now()
  }
  return m.actors.length>0
 }
 function crowd(list,local){
  if(!active()||!mode.self&&!inStudio())return list;
  // Preserve the exact local outfit chosen in the character editor. Do not
  // rewrite live network objects while applying a temporary studio costume.
  return mode.actors.map(p=>p.id==='self'?{...local,...p,look:local.look??p.look}:p)
 }
 function rotate(dx,dy,touch=false){
  if(!active())return false;
  if(metrics.exposing||mode.review||mode.due)return true;
  // Studio and selfie shots move the eye around a fixed subject. A higher
  // eye looks down; a free camera instead raises the look target directly.
  if(touch){
   if(inStudio())dx=-dx;
   if(inStudio()||mode.self)dy=-dy
  }
  if(inStudio()){
   mode.pan=clamp(mode.pan-dx*.4,-.23,.23);
   mode.lift=clamp(mode.lift+dy*.44,-.162,.28)
  }else{
   mode.yaw-=dx*min(1,1/mode.zoom);
   if(mode.self)mode.lift=clamp(mode.lift+dy,-.298,.84);
   else mode.pitch=clamp(mode.pitch+dy*(profile.invert&&!touch?-1:1)*min(1,1/mode.zoom),-1.36,1.387)
  }
  return true
 }
 const scaleLabel=m=>m.zoom.toFixed(m.assignment?2:1)+'×';
 const zoomLimit=m=>m.assignment?1.65:m.self||inStudio()?1.68:4;
 const zoomProgress=m=>100*(round(m.zoom*100)-72)/(round(zoomLimit(m)*100)-72)+'%';
 function setZoom(value){
  if(metrics.exposing||!Number.isFinite(value))return;
  mode.zoom=clamp(value,.72,zoomLimit(mode));
  const input=dom('lc-zoom');
  if(input){
   input.value=String(round(mode.zoom*100));
   input.style.setProperty('--progress',zoomProgress(mode))
  }
  put('lc-scale',scaleLabel(mode))
 }
 function wheel(deltaY){
  if(!active())return false;
  if(!mode.review&&!mode.due)setZoom(mode.zoom*exp(-clamp(deltaY,-400,400)*.0017));
  return true
 }

 // Use the vector strokes and the little red seal from the start screen.
 // Read each local transform, independent of layout and device scale, so
 // printing still works when the title is hidden or the phone is rotated.
 function paintTitle(g,x,y,width){
  const root=document.querySelector('.titleInk h1 svg');
  if(!root)return;
  function draw(el,fill,stroke){
   g.save();
   const transforms=el.transform?.baseVal;
   for(let j=0;j<(transforms?.numberOfItems||0);j++){
    const q=transforms.getItem(j).matrix;
    g.transform(q.a,q.b,q.c,q.d,q.e,q.f)
   }
   fill=el.getAttribute('fill')||fill;stroke=el.getAttribute('stroke')||stroke;
   if(el.hasAttribute('stroke-width'))g.lineWidth=Number(el.getAttribute('stroke-width'));
   if(el.localName==='path'){
    const shape=new Path2D(el.getAttribute('d'));
    if(fill&&fill!=='none'){g.fillStyle=fill;g.fill(shape)}
    if(stroke&&stroke!=='none'){g.strokeStyle=stroke;g.stroke(shape)}
   }
   for(const child of el.children)draw(child,fill,stroke);
   g.restore()
  }
  g.save();g.translate(x,y);g.rotate(-.046);
  g.scale(width/root.viewBox.baseVal.width,width/root.viewBox.baseVal.width);
  g.lineJoin=g.lineCap='round';draw(root,'#fffaf0',null);g.restore()
 }
 function coverFrame(item,img){
  const w=img.width,h=img.height,cv=makeCanvas(w,h);
  const g=cv.getContext('2d',{alpha:false});g.drawImage(img,0,0,w,h);
  const tall=w/h<1.1,u=min(w,h),edge=u*.063;
  const logo=tall?w*.59:w*.324;
  // Leave the moon and its aureole visible when the night view points
  // west. The lettering stays in the open sky on the opposite side.
  const right=!tall&&item.moon&&item.moon[0]<.415&&item.moon[1]<.39;
  const x=tall?(w-logo)*.5:right?w-edge-logo:edge,y=h*(tall?.092:right?.063:.144);
  const veil=g.createLinearGradient(right?w:0,0,tall?0:w*(right?.38:.62),tall?h*.45:h*.145);
  veil.addColorStop(0,'#071731bb');veil.addColorStop(.48,'#0b203858');veil.addColorStop(1,'#0b183000');
  g.fillStyle=veil;g.fillRect(0,0,w,h);
  const lower=g.createLinearGradient(0,h,0,h*.695);
  lower.addColorStop(0,'#05152ee8');lower.addColorStop(.47,'#07162f72');lower.addColorStop(1,'#06153000');
  g.fillStyle=lower;g.fillRect(0,0,w,h);
  g.shadowColor='#07132788';g.shadowBlur=u*.014;g.shadowOffsetY=u*.003;
  paintTitle(g,x,y,logo);
  const letter=(text,X,Y,px,colour,font,maxWidth,align='left',weight=500)=>{
   g.fillStyle=colour;g.textAlign=align;g.textBaseline='middle';
   g.font=weight+' '+round(px)+'px '+font;g.fillText(text,X,Y,maxWidth)
  };
  const cream='#ffebbc',white='#fffaf1';
  const song='"STZhongsong","Songti SC","SimSun",serif',roman='Georgia,"Times New Roman",serif';
  const cx=x+logo*.48,sub=y+logo*.296;
  letter('凌 水 校 区     L I N G S H U I   C A M P U S',cx,sub,logo*.035,cream,song,logo*.656,'center',600);
  g.shadowBlur=g.shadowOffsetY=0;
  g.strokeStyle='#ffe1aba8';g.lineWidth=max(1,u*.00115);g.fillStyle=cream;
  for(const d of [-1,1]){
   g.beginPath();g.moveTo(cx+d*logo*.38,sub);g.lineTo(cx+d*logo*.468,sub);g.stroke();
   g.save();g.translate(cx+d*logo*.38,sub);g.rotate(PI/4);g.fillRect(-u*.0026,-u*.0026,u*.0052,u*.0052);g.restore()
  }
  const message=item.text.trim()||item.place||'大连理工大学';
  const textWidth=w-edge*2;
  const size=min(u*(tall?.051:.046),textWidth/max(1,Array.from(message).length));
  letter(message,edge,h-edge*1.98,size,white,'"KaiTi","STKaiti",'+song,textWidth,'left',600);
  const foot=h-edge*.985;
  letter(item.place+'　·　'+item.light,edge,foot,u*.0235,cream,song,textWidth*.71,'left',600);
  letter(item.date,w-edge,foot,u*.0235,cream,roman,textWidth*.26,'right');
  return cv
 }
 // Draw the inscription in a separate paper margin, so no face, cat or
 // stone lettering is covered by the date or the player's own caption.
 function printFrame(item,img){
  if(item.paper===4)return coverFrame(item,img);
  const w=img.width,h=img.height,margin=round(w*.018),width=w+2*margin,portrait=w/h<1.15;
  const strip=round(width*(portrait?.189:.137)),height=h+margin+strip;
  const cv=makeCanvas(width,height),g=cv.getContext('2d',{alpha:false});
  const [,paper,ink,muted,seal,line]=papers[item.paper];
  g.fillStyle=paper;g.fillRect(0,0,width,height);g.drawImage(img,margin,margin,w,h);
  const y=margin+h;
  const serif='"STKaiti","KaiTi","Songti SC","Noto Serif CJK SC",serif';
  const sans='"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
  function write(text,x,Y,size,maxWidth,font,c,align='left',weight=500){
   size=round(size);
   g.textAlign=align;g.textBaseline='middle';g.fillStyle=c;
   g.font=weight+' '+size+'px '+font;
   const len=g.measureText(text).width;
   if(len>maxWidth){
    size=max(10,floor(size*maxWidth/len));
    g.font=weight+' '+size+'px '+font
   }
   g.fillText(text,x,Y,maxWidth)
  }
  // A line drawing of the flat eaves, central bay and flanking wings of
  // the main building. It also serves as a compact printer's mark.
  const markW=width*(portrait?.102:.085),markL=width*.033;
  if(item.paper===3)universitySeal(g,markL+markW*.5,y+strip*.5,markW);
  else{
   g.save();g.translate(markL,y+strip*.515);g.scale(markW/100,markW/100);
   g.lineWidth=1.6;g.strokeStyle=ink;g.lineJoin='round';
   const path=(...p)=>{g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.stroke()};
   path(0,24,100,24);path(4,21,96,21);path(6,21,6,-8,32,-8,32,-21,68,-21,68,-8,94,-8,94,21);
   path(3,-10,31,-10,31,-23,69,-23,69,-10,97,-10);
   path(28,-19,72,-19);path(30,-15,70,-15);path(30,17,70,17);
   for(let j=0;j<6;j++)path(33+j*6.8,-14,33+j*6.8,17);
   for(const a of [11,18,25,75,82,89])for(const b of [-3,5,13])path(a,b,a,b+4);
   path(50,-23,50,-34);g.fillStyle=seal;g.fillRect(50,-34,11,6);g.restore();
  }
  const textX=markL+markW+width*.024;
  g.strokeStyle=line;g.lineWidth=max(1,width*.0009);
  g.beginPath();g.moveTo(textX-width*.011,y+.224*strip);g.lineTo(textX-width*.011,y+.78*strip);g.stroke();
  const stamp=strip*.47,sx=width*.968-stamp,sy=y+strip*.268;
  g.save();g.translate(sx+stamp/2,sy+stamp/2);g.rotate(-.089);g.strokeStyle=seal;g.lineWidth=stamp*.035;
  g.strokeRect(-stamp*.5,-stamp*.5,stamp,stamp);g.lineWidth=stamp*.012;
  g.strokeRect(-stamp*.441,-stamp*.441,stamp*.882,stamp*.882);
  Array.from('凌水留影').forEach((char,j)=>write(char,(j%2-.5)*stamp*.407,(floor(j/2)-.5)*stamp*.408,stamp*.366,stamp*.395,serif,seal,'center',700));
  g.restore();
  const dateEnd=sx-.022*width,dateSize=width*(portrait?.023:.019);
  const caption=item.text.trim()||item.place||'凌水校区';
  write(caption,textX,y+.346*strip,width*(portrait?.043:.034),dateEnd-textX,serif,ink,'left',650);
  write('大连理工大学  ·  '+item.place,textX,y+.706*strip,width*(portrait?.022:.018),dateEnd-textX-width*.176,sans,muted);
  write(item.date,dateEnd,y+.706*strip,dateSize,width*.167,'Georgia,serif',ink,'right',600);
  return cv
 }
 function encodeImage(cv,quality=.941){
  const url=cv.toDataURL('image/jpeg',quality);
  if(!url.startsWith('data:image/jpeg;'))throw Error('JPEG');
  return url
 }
 function editPrint(item){
  if(item.paper===5){
   // A plain export is the untouched on-device JPEG, without a second encode.
   item.print=item.raw;item.file=null;item.dirty=false;
   const preview=dom('lc-print');
   if(preview&&viewing()===item.id)preview.src=item.print;
   return
  }
  const img=draft?.id===item.id?draft.img:new Image();
  const repaint=()=>{
   if(!item.dirty||!roll.includes(item))return;
   try{
    const copy=printFrame(item,img);
    item.print=encodeImage(copy);
    item.file=null;item.dirty=false;
    copy.width=copy.height=1;
    const preview=dom('lc-print');
    if(preview&&viewing()===item.id)preview.src=item.print;
   }catch{toast('相框更新失败，请重试','hint')}
  };
  if(img.naturalWidth){repaint();return}
  if(viewing()===item.id)draft={id:item.id,img};
  img.onload=repaint;
  img.onerror=()=>{item.dirty=false;toast('照片读取失败','hint')};
  img.src=item.raw
 }
 function schedule(item){
  item.dirty=true;clearTimeout(item.timer);
  item.timer=setTimeout(()=>{if(roll.includes(item))editPrint(item)},130)
 }
 function blobFile(item){
  if(!item.file){
   const buf=fromImage(item.print);
   item.file=new Blob([buf],{type:'image/jpeg'})
  }
  return item.file
 }
 function fromImage(data){
  const bytes=atob(data.slice(data.indexOf(',')+1)),buf=new Uint8Array(bytes.length);
  for(let i=0;i<buf.length;i++)buf[i]=bytes.charCodeAt(i);
  return buf
 }
 async function exportPhoto(item,share){
  if(!item)return;
  if(item.dirty){
   clearTimeout(item.timer);editPrint(item);
   if(item.dirty){toast('照片正在冲印，请稍后再试','clock');return}
  }
  const blob=blobFile(item),name='云游大工-'+item.date+'-'+String(item.id).padStart(2,'0')+'.jpg';
  if(share){
   if(navigator.share&&typeof File!=='undefined'){
    try{
     const files=[new File([blob],name,{type:'image/jpeg'})];
     if(!navigator.canShare||navigator.canShare({files})){
      await navigator.share({files});return
     }
    }catch(e){if(e?.name==='AbortError')return}
   }
   toast('浏览器无法分享图片。请保存或长按照片，再到朋友圈选图。','save',5100);return
  }
  downloadFile(blob,name);
  if(touched)toast('若没有开始下载，请长按照片保存到相册。','save',3800)
 }
 function onFilm(p){
  const v=V3(p.x,p.y+1.025,p.z).project(camera);
  return v.z>=-1&&v.z<=1&&abs(v.x)<.963&&abs(v.y)<.963
 }
 function dormPortrait(){
  return indoor==='dorm'&&mode?.kind==='dorm'&&mode.spot&&mode.shot===2&&onFilm(mode.spot)
 }
 function roomiesInFrame(){
  return dormPortrait()&&net.peers().some(p=>p.room==='dorm'&&onFilm(p))
 }
 function remember(item){
  if(mode?.assignment)framingUI.capture(mode,item);
  count('photographs');collect('moments','season'+season);
  if(active()&&!inStudio())modulesUI.day.event('photo',item.id);
  if(active()){
   if(mode.self&&mode.actors.some(p=>p.id==='self'&&onFilm(p))){
    count('portraits');
    if(mode.real.length&&mode.actors.some(p=>mode.real.includes(p.id)&&onFilm(p))){
     count('group');
     item.withPartner=!!mode.partner&&mode.actors.some(p=>p.id===mode.partner&&onFilm(p))
    }
   }
   if(inStudio()){
    if(mode.style==='wed'){
     count('wedding');collect('moments','wed'+mode.index)
    }else collect('moments','studio'+mode.style[0].toUpperCase()+mode.style.slice(1))
   }
  }else if(dormPortrait()){
   count('portraits');
   if(roomiesInFrame())count('group')
  }else if(mode?.kind==='kitty'||mode?.kind==='debate'){
   const storeCat=i=>{if(Number.isInteger(i)&&i>=0&&i<catSpots.length)collect('photos',i)};
   storeCat(mode.i);if(mode.kind==='debate')storeCat(calling?.row?.j)
  }
 }
 function defaultWords(){
  if(inStudio())return themes[mode.style][2];
  if(mode?.kind==='dorm'&&mode.spot)return roomiesInFrame()?
   '椅子一转，又是当年坐在一起的我们。':'那盏台灯下，有我的大学四年。';
  if(mode?.kind==='kitty'&&Number.isInteger(mode.i))return '今天遇见了'+catName(mode.i);
  if(mode?.kind==='debate')return '大工猫猫，今天谁说了算？';
  if(active()&&mode.real.length)return '和你一起，走过凌水。';
  return ['把春天寄给你。','凌水的风，刚好吹到这里。','水杉又红了。','在大工，等一场雪。'][season]||'大工，你好。'
 }
 // The retained drawing buffer belongs to this shot until readback.
 // Only the 3D image is captured. Chat and UI stay private.
 function takeFrame(){
  const aspect=camera.aspect,level=uniforms.uLevel.value;
  const longSide=thinDevice?1440:1920,area=thinDevice?1740000:3100000;
  const h=min(longSide,longSide/aspect,sqrt(area/aspect));
  const w=max(1,round(h*aspect)),height=max(1,round(h));
  try{
   renderer.setDrawingBufferSize(w,height,1);setU('uLevel',height);
   // A different film resolution needs a fresh reflection, but it does
   // not change the position of a single shadow texel. Keep the same
   // sun/terrain cache and invalidation rules as the live viewfinder.
   mirrorTime=-100;
   renderWalk(.016);
   const gl=renderer.getContext();
   if(gl.isContextLost()||gl.drawingBufferWidth<1||gl.drawingBufferHeight<1)throw Error('Renderer');
   return gl
  }finally{
   // A live viewfinder handles its own size in fitFilm(). Enqueuing a
   // world redraw here would render the full exposure a second time
   // behind an opaque print. A quick snapshot outside it still needs
   // the normal viewport restored on the next frame.
   if(active())mode.layout=null;
   else queueResize();
   setU('uLevel',level);
   camera.aspect=aspect;camera.updateProjectionMatrix()
  }
 }
 // A synchronous drawImage can block networking for the entire GPU draw.
 // Poll a fence without spinning. The existing room timers can then send
 // heartbeats and process acknowledgements even on software renderers.
 async function waitForFilm(gl,shot){
  const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
  if(!fence)throw Error('Camera fence');
  const start=performance.now(),generation=metrics.restoreCount,panel=dom('photoWait');
  let shown=false;
  try{
   gl.flush();
   for(;;){
    await new Promise(resolve=>setTimeout(resolve,shown?32:8));
    if(generation!==metrics.restoreCount||gl.isContextLost()||shot!==mode||
       activeScene!=='walk'||shown&&!panel.open)return false;
    const result=gl.clientWaitSync(fence,0,0);
    if(result===gl.ALREADY_SIGNALED||result===gl.CONDITION_SATISFIED)return true;
    const ms=performance.now()-start;
    if(result!==gl.TIMEOUT_EXPIRED||ms>90000)throw Error('Camera timeout');
    if(ms>250&&!shown&&!document.hidden&&!metrics.turnPhone){
     panel.showModal();shown=true
    }
   }
  }finally{
   if(shown&&panel.open)panel.close();
   if(generation===metrics.restoreCount&&!gl.isContextLost())gl.deleteSync(fence)
  }
 }
 async function expose(){
  if(metrics.exposing||!finished||activeScene!=='walk'||panelKey||active()&&mode.review)return;
  if(active()){
   if(mode.due){mode.due=0;drawActivity()}
   view();
   if(mode.include&&!openClass(mode)&&!mode.real.length&&mode.partner){
    if(mode.style==='class'){
     mode.partner='';mode.include=false;drawActivity();
     toast('同伴离开了。可以等对方回来再约，或直接和游戏同学合照。','people',4200);return
    }
    drawActivity();toast('同伴暂时离开了取景区。等对方回来，或切到单人模式。','people',4200);return
   }
  }
  metrics.exposing=true;
  try{
   net.beforeCapture();
   const gl=takeFrame();
   if(gl.fenceSync&&!await waitForFilm(gl,mode))return;
   const raw=makeCanvas(gl.drawingBufferWidth,gl.drawingBufferHeight);
   const g=raw.getContext('2d',{alpha:false});if(!g)throw Error('2D canvas');
   g.drawImage(screenCanvas,0,0,raw.width,raw.height);
   const place=inStudio()?'南门 · 连理':mode?.assignment?.name||todayPlace();
   const item={id:++serial,place,date:dateCode(new Date()),text:defaultWords(),paper:inStudio()&&pairStyles(mode.style)?2:inStudio()&&mode.style==='grad'?3:0,
    title:mode?.assignment?'凌水寻景':inStudio()?themes[mode.style][1]:active()?selfStyle():place};
   item.light=seasons[season]+' '+campusWeather.lightText();
   if(!indoor&&season===3&&night>.98){
    const m=camera.position.clone().addScaledVector(uniforms.uSun.value,380).project(camera);
    if(m.z>0&&m.z<1&&abs(m.x)<=1&&abs(m.y)<=1)item.moon=[(m.x+1)*.5,(1-m.y)*.5]
   }
   if(!inStudio()&&!mode?.self&&typeof scenicWalk!=='undefined'&&scenicWalk.active)item.paper=4;
   const frame=printFrame(item,raw);
   item.print=encodeImage(frame);item.raw=encodeImage(raw,.961);
   const thumb=makeCanvas(364,round(364*raw.height/raw.width));
   thumb.getContext('2d').drawImage(raw,0,0,thumb.width,thumb.height);
   item.thumb=encodeImage(thumb,.836);
   for(const c of [raw,thumb,frame])c.width=c.height=1;
   if(roll.length>=capacity){
    const old=roll.pop();clearTimeout(old.timer);if(chosen===old.id)chosen=0
   }
   roll.unshift(item);remember(item);
   soundCue('shutter');
   const flash=dom('flash');
   if(flash&&!reduceMotion()){
    flash.classList.remove('fire');void flash.offsetWidth;flash.classList.add('fire')
   }
   if(active()){
    mode.review=item.id;mode.themeSent=false;drawActivity();
    // Review pauses the world loop. Fade the fountain at the transition
    // even if the screen doesn't need another render.
    tickSounds()
   }
   else toast('照片已放进本次相册，可在手册里题字、保存。','photo',3400)
  }catch(e){
   console.warn('Camera capture failed',e);
   toast('暂时没拍成，请降低画质再试。','hint',3800)
  }finally{metrics.exposing=false;metrics.prev=metrics.start=metrics.next=0}
 }
 function snap(){
  if(metrics.exposing||!finished||activeScene!=='walk'||panelKey)return;
  if(active()){
   if(mode.review)return;
   if(mode.due){mode.due=0;drawActivity();return}
   if(mode.timer){mode.due=performance.now()+3000;drawActivity();return}
  }
  expose()
 }
 function tick(){
  if(invitation)showInvite();
  if(!active()||!mode.due)return;
  if(panelKey||document.hidden){mode.due=0;drawActivity();return}
  const t=mode.due-performance.now();
  if(t>0)put('lc-count',Math.ceil(t/1000));else expose()
 }

 // An approved shoot has a short-lived optional invitation. The instruction
 // names a theme only. JPEGs, captions and avatar data stay out of the message.
 let invitation=null;
 function clearInvite(){
  invitation=null;dom('lc-invite')?.remove()
 }
 function sendOption(m,item){
  if(!inStudio()||m.review!==item.id||!item.withPartner||!m.partner||!net.social?.().enabled)return '';
  const label=themes[m.style][1];
  return '<div class="lc-send">'+photoBtn('send',m.themeSent?'主题已发送':'邀请同伴拍同款','people','',item.id,!!m.themeSent)+
   '<span>只发「'+esc(label)+'」主题。照片和题字留在本机。</span></div>'
 }
 async function sendTheme(item,el){
  if(!inStudio()||!item?.withPartner||!mode.partner||mode.themeSent||mode.sending||mode.review!==item.id)return;
  const m=mode;
  if(!companions(m).some(q=>q.id===m.partner)){
   toast('同伴已离开，照片仍保留在本机。','people');return
  }
  m.sending=true;if(el)el.disabled=true;
  try{
   const r=await net.act('posePhoto',{target:m.partner,theme:m.style});
   if(r?.ok){
    m.themeSent=true;
    if(el)el.innerHTML=ico('check',17)+'已发送主题';
    toast('主题已送达。照片和题字仍只在本机。','heart',4000)
   }else toast(r?.message||'同款主题暂时无法送达，可以直接保存照片。','hint',4000)
  }catch{
   toast('同款主题暂时无法送达，可以直接保存照片。','hint',4000)
  }finally{m.sending=false;if(el)el.disabled=!!m.themeSent}
 }
 function showInvite(){
  const v=invitation;
  if(!v)return;
  if(Date.now()>v.until||!net.status().online||net.social?.().blocked?.some(p=>p.id===v.id)){
   clearInvite();return
  }
  const el=dom('lc-invite');
  if(!el)return;
  const hide=activeScene!=='walk'||creator||panelKey&&!inAlbum()||!panelKey&&
   (mode&&!active()||active()&&mode.due||!mode&&displayOff)||document.activeElement?.id==='lc-caption';
  if(el.hidden!==!!hide)el.hidden=!!hide;
 }
 function leaveClass(){
  if(openClass(mode)){
   mode.classReady=false;
   if(!mode.review)drawActivity()
  }
 }
 function onStatus(s){if(!s?.online){clearInvite();leaveClass()}}
 function onEvent(e){
  if(e?.topic!=='social')return;
  if(e.type==='update'){if(net.social().invisible)leaveClass();showInvite();return}
  if(e.type!=='posePhoto'||!Object.hasOwn(themes,e.theme)||typeof e.from?.id!=='string'||!e.from.id||
   e.from.id===net.status().id||!net.status().online)return;
  clearInvite();
  invitation={id:e.from.id,theme:e.theme,until:Date.now()+60000};
  const el=document.createElement('aside');
  el.id='lc-invite';el.setAttribute('role','status');
  el.innerHTML='<div><strong>'+esc(e.from.name||'同伴')+' 邀你拍「'+esc(themes[e.theme][1])+'」</strong>'+
   '<small>仅接收主题，自己取景拍摄。照片和题字留在本机。</small></div>'+
   '<div class="lc-choices">'+photoBtn('decline','跳过','','quiet small')+
    photoBtn('accept','去南门拍同款','camera','gilded small')+'</div>';
  document.body.append(el);showInvite()
 }
 function acceptInvite(){
  const v=invitation;
  clearInvite();
  if(!v||Date.now()>v.until||!net.status().online||
   !net.peers().some(p=>p.id===v.id&&p.room===myRoomId())||net.social?.().blocked?.some(p=>p.id===v.id)){
   toast('同学已离开或邀请超时。可以重新约一张。','people');return
  }
  begin(true,true,v.id);
  if(inStudio())action('album-theme',v.theme)
 }

 // The same viewer appears immediately after a posed shot and in the album.
 // A real <img> also enables Save to Photos on long press in mobile browsers.
 function viewer(item,book=false){
  const id=String(item.id),index=roll.indexOf(item);
  const browse=book&&roll.length>1?'<nav class="lc-turn" aria-label="浏览照片">'+
   photoBtn('turn','上一张','left','','-1')+'<span>'+(index+1)+' / '+roll.length+'</span>'+
   photoBtn('turn','下一张','right','','1')+'</nav>':'';
  return '<section class="lc-review '+(book?'lc-book':'lc-fresh')+'">'+
   '<figure class="lc-full"><img draggable="false" id="lc-print" alt="'+esc(item.place+'的纪念照')+'" src="'+item.print+'"></figure>'+
   '<div class="lc-paper"><div class="lc-return">'+photoBtn('back',book?'相册':'再拍一张','back','lc-link')+'<span>'+esc(item.title)+'</span></div>'+
   (book?browse:item.framing?framingUI.result(item):sendOption(mode,item))+'<div class="lc-edit"><div><label for="lc-caption">写在照片上</label>'+
   '<input id="lc-caption" type="text" data-image="'+id+'" value="'+esc(item.text)+'" maxlength="32" autocomplete="off" '+(item.paper===5?'disabled ':'')+'placeholder="留一句话给未来的自己"></div>'+
   '<div class="lc-swatches" aria-label="选择照片样式">'+papers.map(([name,bg],i)=>
    '<button data-act="album-paper" data-val="'+i+'" aria-pressed="'+(item.paper===i)+'" style="--lc-paper:'+bg+'"><i></i>'+name+'</button>').join('')+
   '</div></div><div class="lc-export">'+photoBtn('save','保存照片','save','primary',id)+photoBtn('share','分享','fly','hollow',id)+'</div>'+
   '<p class="lc-advice">可长按照片保存，在朋友圈选图发布。照片只留在本次游戏中。</p></div></section>'
 }
 function studioButtons(m){
  const cls=m.style==='class',npc=m.style==='wed',variants=npc?couplePoses:pairPoses[m.style].map(p=>p[0]),label=variants[m.index];
  const swatch=variants.map((text,j)=>{
   const collected=npc&&profile.moments?.includes('wed'+j);
   return '<button data-act="album-variant" data-val="'+j+'" aria-pressed="'+(j===m.index)+'"><i>0'+(j+1)+
    '</i>'+esc(text)+(collected?'<span>'+ico('check',14)+' 已拍</span>':'')+'</button>'
  }).join('');
  return '<h4>合影主题</h4><div class="lc-styles">'+Object.entries(themes).map(([k,[name,,_,icon]])=>
    photoBtn('theme',name,icon,k===m.style?'lc-selected':'',k)).join('')+'</div>'+
   '<h4>动作与站位</h4><div class="lc-variants">'+swatch+'</div><div class="lc-rack">'+
    photoBtn('pose',label,'wave','lc-flex')+
    (npc?photoBtn('self',m.self?'退出合影':'我也入镜','person',m.self?'lc-selected':''):'')+
    (m.self&&(cls||npc||pairStyles(m.style)||m.include)?photoBtn('swap',pairStyles(m.style)?'换装':'换位','restart'):'')+'</div>'+
    (m.self?'<div class="lc-team">'+(cls?photoBtn('enroll',m.classReady?'退出班照':'加入班照','people',m.classReady?'lc-selected':''):
       photoBtn('peer',m.include?'同伴入镜':'附近同学','people',m.include?'lc-selected':''))+
       '<span id="lc-roster"></span></div>':'<p class="lc-note">按下快门，收集新人的三种姿势。</p>')+
    (cls?'<p class="lc-consent">每组 30 人。加入后，南门已报名的同学可以和你合影。切换主题即退出。</p>':'')
 }
 function campusButtons(m){
  const alone=!m.self,d=walker.fly||walker.bike&&m.self;
  return '<h4>人物</h4><div class="lc-styles lc-people">'+
   photoBtn('people','风景','focus',alone?'lc-selected':'','view')+
   photoBtn('people','自拍','person',m.self&&!m.include?'lc-selected':'','self',walker.fly)+
   photoBtn('people','同伴','people',m.include?'lc-selected':'','pair',walker.fly)+'</div>'+
   (m.self&&!d?'<h4>摆个动作</h4><div class="lc-styles lc-actions">'+actions.map(([key,text])=>
    photoBtn('gesture',text,'',m.pose===key?'lc-selected':'',key)).join('')+'</div>':'')+
   '<div class="lc-team">'+photoBtn('south',studioDistance()?'连理照相馆':'去南门合影','heart')+
    (m.self?'<span id="lc-roster"></span>':studioDistance()?
     photoBtn('stone',m.stone?'显示婚礼':'只拍校名石','focus'):'<span>拖动画面取景</span>')+'</div>'
 }
 function controls(){
  if(!active())return '';
  const m=mode,photo=selected(m.review);
  if(photo)return viewer(photo);
  const south=inStudio(),last=roll[0],note=fieldNote(m);
  const controls=m.assignment?framingUI.guide(m):south?studioButtons(m):campusButtons(m);
  const title=m.assignment?.name||(south?'南门 · 连理':todayPlace());
  return '<div class="lc-shell'+(south?' lc-studio':'')+(m.style==='class'?' lc-class':'')+'"><div class="lc-head">'+ico('camera',20)+'<b>凌水照相馆</b><span>'+esc(title)+'</span></div>'+
   '<div id="lc-space"></div><div id="lc-glass" class="'+(m.grid?'lc-grid':'')+'"><i></i><i></i><i></i><i></i>'+
    (m.assignment?'<div class="frame-target" aria-hidden="true"><b id="frameAim"></b></div>':'')+
    (m.due?'<b id="lc-count">3</b>':'')+'</div>'+
   '<div class="lc-deck">'+photoBtn('format',formats[m.ratio][1],'full','lc-format')+
    '<label class="lc-scale"><input id="lc-zoom" type="range" min="72" max="'+round(zoomLimit(m)*100)+'" aria-label="变焦" style="--progress:'+zoomProgress(m)+'" value="'+round(m.zoom*100)+'"><span id="lc-scale">'+scaleLabel(m)+'</span></label>'+
    photoBtn('grid','网格','focus',m.grid?'lc-selected':'')+photoBtn('timer',m.timer?'3 秒':'倒计时','clock',m.timer?'lc-selected':'')+'</div>'+
   '<aside class="lc-dock"><div class="lc-picks">'+controls+
    (note?'<p class="lc-shot-note"><b>取景笔记</b><span id="lc-atlas-tip">'+esc(note)+'</span></p>':
     '<p class="lc-guide">'+(south?'调整姿势或左右拖动，换个角度。':m.assignment?'拖动取景，方向键微调。用滚轮或滑块变焦，按 '+keyName('P')+' 拍摄。':'拖动取景，使用滑块或滚轮变焦。')+'</p>')+'</div>'+
   '<div class="lc-fire"><button data-act="album-list" aria-label="打开相册" class="lc-previous">'+
    (last?'<img src="'+last.thumb+'" alt="">':ico('photo',23))+'<span>相册</span></button>'+
    '<button data-act="album-snap" aria-label="'+(m.due?'取消倒计时':'按下快门')+'" title="拍照 '+keyName('P')+'" class="lc-shutter">'+(m.due?ico('x',27):'')+'</button>'+
    (m.assignment?'<button data-act="framing-book">'+ico('viewpoint',23)+'<span>换景</span></button>':
     '<button data-act="album-invite" aria-label="去联机页邀请同学合影">'+ico('people',23)+'<span>邀同学</span></button>')+'</div></aside></div>'
 }
 function page(){
  const item=selected(chosen);
  if(item)return viewer(item,true);
  return '<section class="lc-album">'+sectionTop('我的手册　/　影像','凌水相册',photoBtn('begin','打开相机','camera','primary small'))+
   '<div class="lc-banner"><div>'+ico('heart',21)+'<span>南门 · 连理</span></div><p>给新人拍照，或者穿上学士服，和全班同学留个纪念。</p>'+
    photoBtn('south','去南门合影','arrow','gilded small')+'</div>'+
   framingUI.link()+'<div class="lc-meta"><strong>本次拍摄　'+roll.length+' / '+capacity+'</strong><span>仅保留最近九张。刷新或离开游戏前，请保存喜欢的照片。</span></div>'+
   (roll.length?'<div class="lc-tiles">'+roll.map(p=>'<button data-act="album-open" data-val="'+p.id+'"><img src="'+p.thumb+'" alt="'+esc(p.title)+'"><span><b>'+esc(p.place)+'</b><small>'+p.date+'</small></span></button>').join('')+'</div>':
    '<div class="lc-blank">'+ico('photo',44)+'<h3>第一张，留给哪里？</h3><p>'+(touched?'点「打开相机」':'按 '+keyName('P'))+' 取景。猫猫特写和长椅上的风景，也可以随手拍。</p></div>')+'</section>'
 }
 function initialize(){
  if(initialized)return;initialized=true;
  // Browsers which overlay the soft keyboard leave the layout viewport
  // unchanged. Keep the title field inside the smaller visible rectangle.
  const adjustPaper=()=>{
   const box=document.querySelector('.lc-fresh'),v=window.visualViewport;
   if(!box||!v)return;
   const editing=document.activeElement?.id==='lc-caption'&&v.height<innerHeight*.84;
   box.style.top=editing?v.offsetTop+'px':'';
   box.style.height=editing?v.height+'px':'';
   if(editing)box.scrollTop=box.scrollHeight;
  };
  if(window.visualViewport){
   window.visualViewport.addEventListener('resize',adjustPaper);
   document.addEventListener('focusout',e=>{if(e.target.id==='lc-caption')requestAnimationFrame(adjustPaper)})
  }
  document.addEventListener('input',e=>{
   const el=e.target;
   if(el.id==='lc-zoom'&&active())setZoom(Number(el.value)/100);
   if(el.id==='lc-caption'){
    const item=selected(el.dataset.image);if(!item)return;
    item.text=el.value.replace(/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/gu,'').slice(0,32);
    schedule(item)
   }
  })
 }
 function mount(){initialize()}
 function unmount(){chosen=0;draft=null}
 function albumView(id=0){
  // openPage() unmounts even the current tab. This is a local navigation
  // within one album, so leave the outer handbook and its tabs in place.
  chosen=id;
  if(!inAlbum()){openPage('album');return}
  const panel=dom('page');
  panel.innerHTML=page();panel.scrollTop=0;
  panel.querySelector('.lc-link')?.focus({preventScroll:true})
 }
 function resetLens(m){
  m.zoom=1;m.lift=0;m.pan=0;m.yaw=walker.yaw;m.pitch=walker.pitch;m.tripodKey='';m.layout=null
 }
 function action(cmd,val,el){
  const op=cmd.slice('album-'.length);
  const current=selected(viewing());
  if(op==='decline'){clearInvite();return}
  if(op==='accept'){acceptInvite();return}
  if(op==='send')return sendTheme(selected(val),el);
  if(op==='begin'){begin();return}
  if(op==='south'){
   const id=active()&&mode.include?mode.partner:'';
   begin(true,!!id,id);return
  }
  if(op==='list'){albumView();return}
  if(op==='open'&&selected(val)){albumView(Number(val));return}
  if(op==='turn'&&inAlbum()&&current&&roll.length>1){
   draft=null;
   albumView(roll[(roll.indexOf(current)+(val==='1'?1:-1)+roll.length)%roll.length].id);return
  }
  if(op==='back'){
   draft=null;
   if(inAlbum()){albumView();return}
   if(active()){mode.review=0;mode.layout=null;drawActivity()}
   return
  }
  if(op==='save'||op==='share'){exportPhoto(selected(val),op==='share');return}
  if(op==='paper'&&current&&papers[Number(val)]){
   current.paper=Number(val);current.dirty=true;
   if(dom('lc-caption'))dom('lc-caption').disabled=current.paper===5;
   document.querySelectorAll('.lc-swatches button').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.val===val)));
   clearTimeout(current.timer);editPrint(current);return
  }
  if(!active())return;
  const m=mode;
  if(op==='snap'){snap();return}
  if(m.review)return;
  if(op==='invite'){openPage('online');return}
  m.due=0;m.lastCheck=-1000;
  if(op==='format'){m.customRatio=true;m.ratio=(m.ratio+1)%formats.length}
  if(op==='grid')m.grid=!m.grid;
  if(op==='stone'&&!inStudio()&&studioDistance()&&!m.self){
   m.stone=!m.stone;wedding.studio(m.stone?'stone':'')
  }
  if(op==='timer')m.timer=!m.timer;
  if(op==='theme'&&inStudio()&&Object.hasOwn(themes,val)){
   if(m.style===val&&m.classReady)return;
   if(val==='class'&&!m.partner)m.include=false;
   m.style=val;m.index=0;m.swap=false;m.seat=0;m.classReady=false;
   m.self=val!=='wed'||m.include;
   stage()
  }
  if(op==='pose'&&inStudio()){m.index=(m.index+1)%3;stage()}
  if(op==='variant'&&inStudio()&&[0,1,2].includes(Number(val))){m.index=Number(val);stage()}
  if(op==='enroll'&&inStudio()&&m.style==='class'){
   if(!m.classReady&&!canJoin()){
    toast(net.social().invisible?'请先关闭隐身，再加入班照。':'请加入主世界后再报名。也可以直接和游戏同学拍照。','people',4200);
    return
   }
   m.classReady=!m.classReady;m.seat=0;
   toast(m.classReady?'已加入南门班照，在场的同学可以与你合影。':'已退出南门班照。','people');
  }
  if(op==='swap'){
   if(m.style==='class')m.seat=(m.seat+1)%classSize;
   else m.swap=!m.swap;
   stage()
  }
  if(op==='self'&&m.style==='wed'){
   m.self=!m.self;if(!m.self){m.include=false;m.partner=''}stage()
  }
  if(op==='peer'||op==='people'){
   if(op==='peer')m.include=!m.include;
   else{
    m.self=val!=='view'&&!walker.fly;
    m.include=m.self&&val==='pair';
    if(!inStudio()&&studioDistance()){
     m.stone=!m.self&&scenicWalk.viewpoint()?.id!=='lianli';wedding.studio(m.stone?'stone':'')
    }
   }
   if(!m.include)m.partner='';
   if(m.include&&!companions(m).length){
    m.include=false;m.partner='';
    toast('附近还没有可入镜的同学，可以到联机页邀请。','people',3600)
   }
   resetLens(m)
  }
  if(op==='gesture'&&actions.some(a=>a[0]===val))m.pose=val;
  drawActivity()
 }
 function keydown(e,key=e.code){
  if(!e.isComposing&&mode?.assignment&&!mode.review&&!mode.due&&!panelKey&&e.code.startsWith('Arrow')){
   const step=(e.shiftKey ? .25 : 1)*deg;
   if(e.code==='ArrowLeft')mode.yaw-=step;
   if(e.code==='ArrowRight')mode.yaw+=step;
   if(e.code==='ArrowUp')mode.pitch=min(1.387,mode.pitch+step);
   if(e.code==='ArrowDown')mode.pitch=max(-1.36,mode.pitch-step);
   return true
  }
  if(e.repeat||e.isComposing)return false;
  if(inAlbum()){
   if(!chosen&&key==='KeyP'){action('album-begin');return true}
   if(e.code==='Escape'&&chosen){action('album-back');return true}
   if(chosen&&['ArrowLeft','ArrowRight'].includes(e.code)){
    action('album-turn',e.code==='ArrowRight'?'1':'-1');return true
   }
   return false
  }
  if(!active()||panelKey)return false;
  if(e.target?.closest?.('button')&&['Enter','Space'].includes(e.code))return false;
  if(e.code==='Escape'&&mode.review){action('album-back');return true}
  if(e.code==='Escape'&&mode.due){mode.due=0;drawActivity();return true}
  if(mode.review)return false;
  if(['KeyP','Enter','Space'].includes(key)){snap();return true}
  if(key==='KeyE'&&inStudio()){action('album-pose');return true}
  if(key==='KeyG'){action('album-grid');return true}
  if(e.code==='Minus'||e.code==='Equal'){wheel(e.code==='Minus'?96:-96);return true}
  return false
 }
 return {begin,snap,wheel,controls,view,pose,end,rotate,action,page,mount,unmount,keydown,tick,initialize,crowd,onStatus,onEvent,
  frameById:id=>selected(id)?.raw||''}
})();
