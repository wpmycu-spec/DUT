// A short composition exercise at five existing street-level viewpoints.
// Keep only the best rating for each place. Photos stay in the session album.
const framingUI=(()=>{
 const locations=[
  {id:'west',name:'西南门',caption:'把门楣的灯和两侧门柱一起留在画面里。',yaw:-12,pitch:6,zoom:1},
  {id:'main',name:'主楼广场',caption:'让台阶引着视线，一直走到主楼正中。',yaw:15,pitch:-8,zoom:1.1},
  {id:'bochuan',name:'伯川图书馆',caption:'把镜头抬高一点，给屋顶留一线天空。',yaw:-18,pitch:-11,zoom:1.2},
  {id:'lake',name:'凌水湖畔',caption:'让红色桥拱和湖心亭隔着水面相望。',yaw:9,pitch:7,zoom:1},
  {id:'ling',name:'令希图书馆',caption:'从台阶望向长窗，把视线收在红砖之间。',yaw:13,pitch:9,zoom:1.3}
 ];
 const byId=id=>locations.find(row=>row.id===id);
 const best=row=>profile.extras.album?.framing?.[row.id]||0;
 const count=()=>locations.filter(best).length;
 const total=()=>locations.reduce((n,row)=>n+best(row),0);
 function clean(data){
  const safe={};
  for(const {id} of locations){
   const n=data?.[id];
   if(Number.isInteger(n)&&n>=1&&n<=3)safe[id]=n
  }
  return safe
 }
 function starsMarkup(n){
  return '<span class="frame-stars" aria-label="'+n+' 颗星">'+[1,2,3].map(i=>
   '<i'+(i<=n?' class="lit"':'')+'>'+ico('star',15)+'</i>').join('')+'</span>'
 }
 function link(compact=false){
  if(compact)return btn('framing-book','凌水寻景 '+count()+'/5','viewpoint','atlas-task');
  return '<button class="frame-link" data-act="framing-book">'+ico('viewpoint',22)+
   '<span><b>凌水寻景</b><small>调镜头，拍下五处校园风景</small></span><strong>'+count()+' / 5</strong>'+ico('right',16)+'</button>'
 }
 function page(){
  const n=count();
  const cards=locations.map((row,i)=>{
   const rank=best(row);
   return '<button data-act="framing-begin" data-val="'+row.id+'" class="frame-card">'+
    '<img alt="" decoding="async" data-view="'+row.id+'"><span class="frame-copy"><small>0'+(i+1)+'</small><b>'+row.name+'</b>'+
    starsMarkup(rank)+'</span><span class="frame-go">'+(rank?'再拍':'去拍')+ico('arrow',16)+'</span></button>'
  }).join('');
  return sectionTop('凌水照相馆　/　取景挑战','凌水寻景',btn('page','看相册','photo','hollow small','album'))+
   '<div class="frame-intro"><div><h3>'+(n===5?'五景集齐，获得「凌水取景师」':'把五处风景收进镜头')+'</h3>'+
   '<p>选一处前往机位。拖动镜头，让金色菱形对准圆心，再用变焦滑块调到提示倍率。按下快门，至少一星就能集章。</p></div>'+
   '<div class="frame-score">'+ico('star',21)+'<b>'+total()+'</b> / 15</div></div>'+
   '<p class="frame-fine">前往机位会结束当前导航，保留季节和天色。星级随进度保存，照片请在离开前下载。</p>'+
   '<div class="frame-choices">'+cards+'</div><div class="row wrap frame-footer">'+scenicWalk.link()+
   (n===5?btn('page','佩戴称号','trophy','minor small','awards'):'')+'</div>'
 }
 function begin(row){
  if(!row||activeScene!=='walk'||creator)return;
  scenicWalk.go(row.id,true);
  startCamera();
  if(mode?.kind!=='camera')return;
  mode.assignment=row;
  mode.grid=true;
  mode.yaw=walker.yaw+row.yaw*deg;
  mode.pitch=walker.pitch+row.pitch*deg;
  mode.zoom=row.zoom===1?1.32:.84;
  drawActivity()
 }
 // Rotation around a fixed eye. The target and preview get the same
 // portrait-lens correction in freeView, so rotating a phone costs no stars.
 function reading(m){
  const row=m.assignment;
  const dx=walker.yaw-m.yaw;
  const x=atan2(sin(dx),cos(dx))/deg,y=(walker.pitch-m.pitch)/deg;
  const zoom=m.zoom-row.zoom;
  const miss=max(hypot(x,y)/7,abs(zoom)/.16);
  const stars=miss<=.24?3:miss<=.56?2:miss<=1?1:0;
  const horizontal=abs(x)>abs(y);
  const dir=horizontal?(x>0?'右':'左'):(y>0?'上':'下');
  const hint=stars===3?'构图就绪，按下快门':abs(zoom)/.16>hypot(x,y)/7?
   (zoom>0?'缩小':'放大')+'到 '+row.zoom.toFixed(2)+'×':
   touched?'向'+(profile.invert&&!horizontal?(y>0?'下':'上'):dir)+'滑动取景':'按方向键向'+dir+'微调';
  return {x,y,hint,stars}
 }
 function meter(m){
  const marker=dom('frameAim');
  if(!marker||m.review)return;
  const {x,y,hint,stars}=reading(m);
  // Clip to an inset rectangle so the target always indicates the way back.
  const h=max(.05,Math.tan(camera.fov*.5*deg));
  const dx=x*deg/(h*camera.aspect),dy=-y*deg/h;
  const k=42/max(1,abs(dx),abs(dy));
  const u=round(500+dx*k*10)/10,v=round(500+dy*k*10)/10;
  if(u!==m.aimX||v!==m.aimY){
   marker.style.left=u+'%';marker.style.top=v+'%';m.aimX=u;m.aimY=v
  }
  if(stars!==m.aimStars){
   marker.parentElement.classList.toggle('ready',stars>0);
   dom('frameRating').innerHTML=starsMarkup(stars);
   m.aimStars=stars
  }
  put('frameHint',hint)
 }
 function guide(m){
  m.aimX=m.aimY=m.aimStars=undefined;
  const photo=SCENIC_VIEWS.find(v=>v.id===m.assignment.id);
  return '<div class="frame-tips"><div><b>'+m.assignment.name+'</b><span id="frameRating"></span></div>'+
   '<figure><img alt="" decoding="async" src="'+photo.image+'"><figcaption>取景参考</figcaption></figure>'+
   '<p>'+m.assignment.caption+'</p><div><strong id="frameHint" aria-live="polite">拖动镜头对准圆心</strong>'+
   '<small>目标 '+m.assignment.zoom.toFixed(2)+'×</small></div></div>'
 }
 function capture(m,item){
  const row=m.assignment;
  if(!row||m.self||indoor||m.kind!=='camera')return;
  const {stars,hint}=reading(m);
  item.framing={stars,hint};
  if(stars<=best(row))return;
  const album=profile.extras.album??={};
  (album.framing??={})[row.id]=stars;
  // remember() counts this photograph next, saving the new rating and title together.
 }
 function result(item){
  const {stars:n,hint}=item.framing;
  const next=locations.find(r=>!best(r));
  return '<div class="frame-result"><span>'+starsMarkup(n)+'<b>'+(n?'已集章 · '+count()+' / 5':hint)+'</b></span>'+
   (n&&next?btn('framing-begin','下一景','arrow','minor small',next.id):btn('framing-book','看进度','book','minor small'))+'</div>'
 }
 function action(cmd,val){
  if(cmd==='framing-begin')begin(byId(val));
  if(cmd==='framing-book'){
   if(mode)resetActivity();
   openPage('framing')
  }
 }
 return {link,page,action,count,clean,guide,meter,capture,result}
})();
