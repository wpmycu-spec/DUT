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
 // The five existing stamps are the pages of the guide. A photograph
 // taken before meeting Xiaoling still counts. No images enter the save.
 function author(){
  const gate=profile.extras.gate;
  return gate?.stage===3?gate.path:''
 }
 function margin(id){
  switch(id){
   case 'west':return author()==='cat'?'团长要是睡着了，别叫醒它。门岗那儿也能问路。':'行李箱少了只轮子？去门岗问问，师傅会替你收好。';
   case 'main':return '主楼的台阶很宽。拍合照时，给跑去按快门的人留个空。';
   case 'bochuan':return '找座位，先看绿罩台灯那一排。摊开的本子旁边，给你留了一把椅子。';
   case 'lake':return '从这儿绕到红桥要多走一段。我们俩都舍不得把这条弯路擦掉。';
   case 'ling':return '看见红砖和长窗就到了。进门前，记得把书包里那袋薯片吃完。'
  }
 }
 function passage(path,n){
  const lead=path==='cat'?'“要是明年来报到的人，赶上团长睡午觉呢？”':
   '“拖着箱子还得腾出手找路，咱俩可吃过这个亏。”';
  return [
   lead+'小凌摊开五张空白卡片。“你拍照，我在背面写两句。等明年，放一本在门岗。”',
   '第一张的背面写得密密麻麻。小凌看了好半天，把它擦得只剩两行。“迷着路呢，哪有工夫看这么多字。”',
   path==='cat'?'团长踩过第二张。小凌沿着爪印描了个圈。“好，向导签过字了。”':
    '小凌在第二张背面画了只行李箱，安上四个轮子，又在旁边添了两个。“这回连备用的都有了。”',
   '第三张背面也有一幅西南门的小地图。“怎么每张都画？”小凌说，“怕有人跟我一样，从中间翻起。”',
   '小凌把最后一张卡片递给我。“封面写什么？”我想起报到那天，写了五个字。小凌念出来，笑了。“同学，等一下！”',
   '合上册子，我仿佛看见了又一个九月。“同学，等一下！”这回是我先开口。我把第一本递给校门口的新生，顺手拎起箱子的另一头。“去西山吗？一起走吧。”'
  ][n];
 }
 function guidebook(path,n){
  if(!path)return '';
  // A player can take all five shots in succession, or already have
  // the stamps when meeting Xiaoling. Let them read every earlier page.
  const turn=(step,label,icon)=>'<button data-act="framing-turn" data-val="'+step+'" aria-label="'+label+'"'+
   (step>0?' disabled':'')+'>'+ico(icon,17)+'</button>';
  const pages=n?'<span class="frame-turns">'+turn(-1,'上一页','left')+
   '<span>'+(n+1)+'</span> / '+(n+1)+turn(1,'下一页','right')+'</span>':'';
  return '<aside class="frame-booklet"><header><b>'+ico('book',17)+'小凌的认路册</b>'+pages+
   '</header><p aria-live="polite">'+passage(path,n)+'</p></aside>'
 }
 function turnPage(el,step){
  const book=el?.closest('.frame-booklet'),path=author();
  if(!book||!path||abs(step)!==1)return;
  const turns=book.querySelector('.frame-turns'),page=turns.querySelector('span');
  const i=Number(page.textContent)-1+step;
  if(i<0||i>count())return;
  page.textContent=i+1;
  book.querySelector('p').textContent=passage(path,i);
  turns.firstElementChild.disabled=i===0;
  turns.lastElementChild.disabled=i===count();
 }
 function link(compact=false){
  if(compact)return btn('framing-book','凌水寻景 '+count()+'/5','viewpoint','atlas-task');
  const path=author(),n=count();
  const hint=!path?'调镜头，拍下五处校园风景':n===5?'小凌的认路册 · 翻到最后一页':
   n?'翻看小凌的批注，接着拍下一处':path==='cat'?'小凌说，趁团长午睡，咱们给新生拍本认路册吧。':
    '小凌说，给拖着箱子找路的新生拍本认路册吧。';
  return '<button class="frame-link" data-act="framing-book">'+ico('viewpoint',22)+
   '<span><b>凌水寻景</b><small>'+hint+'</small></span><strong>'+n+' / 5</strong>'+ico('right',16)+'</button>'
 }
 function page(){
  const n=count(),path=author();
  const cards=locations.map((row,i)=>{
   const rank=best(row);
   return '<button data-act="framing-begin" data-val="'+row.id+'" class="frame-card">'+
    '<img alt="" decoding="async" data-view="'+row.id+'"><span class="frame-copy"><small>0'+(i+1)+'</small><b>'+row.name+'</b>'+
    starsMarkup(rank)+'</span><span class="frame-go">'+(rank?'再拍':'去拍')+ico('arrow',16)+'</span>'+
    (rank&&path?'<span class="frame-margin">'+margin(row.id)+'</span>':'')+'</button>'
  }).join('');
  return sectionTop('凌水照相馆　/　取景挑战','凌水寻景',btn('page','看相册','photo','hollow small','album'))+
   guidebook(path,n)+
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
  item.framing={stars,hint,id:row.id};
  if(stars<=best(row))return;
  const album=profile.extras.album??={};
  (album.framing??={})[row.id]=stars;
  // remember() counts this photograph next, saving the new rating and title together.
 }
 function result(item){
  const {stars:n,hint,id}=item.framing;
  const next=locations.find(r=>!best(r));
  const line=n&&author()&&margin(id);
  return '<div class="frame-result"><span>'+starsMarkup(n)+'<b>'+(n?'已集章 · '+count()+' / 5':hint)+'</b></span>'+
   (n&&next?btn('framing-begin','下一景','arrow','minor small',next.id):btn('framing-book',line?'翻开认路册':'看进度','book','minor small'))+'</div>'+
   (line?'<p class="frame-margin">小凌写道　'+line+'</p>':'')
 }
 function action(cmd,val,el){
  if(cmd==='framing-turn')turnPage(el,Number(val));
  if(cmd==='framing-begin')begin(byId(val));
  if(cmd==='framing-book'){
   if(mode)resetActivity();
   openPage('framing')
  }
 }
 return {link,page,action,count,clean,guide,meter,capture,result}
})();
