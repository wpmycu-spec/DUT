// Two radio walks on the same paths and floor tests as the map. A visit to
// the ordinary pin does not complete a listening stop. Never move a walker
// or switch their sound setting until they choose that control.
const toursUI=(()=>{
 const trips=[
  {id:'first',title:'初见凌水',tag:'新生篇',lead:'从校门认到教室，再顺着晚饭的香气去西山。',stops:['west','main','one','xi','ginkgo','five']},
  {id:'again',title:'故地重游',tag:'校友篇',lead:'沿着当年赶课的路慢慢走，把错过的风景看一遍。',stops:['south','shui','track','bo','lake','bridge','ling']}
 ];
 const scripts={
 "west": "这里是西南门。顺着书阳路往东走，左边是主楼，右边是伯川图书馆。",
 "main": "主楼中间的木门开着呢。走上台阶，看看门厅地上的八角拼花吧。",
 "one": "主楼背后就是一馆。要是去二馆上课，还得往西北走一段。",
 "xi": "从一馆往西走，就到西山了。宿舍楼前的这段坡，以后可要天天爬啦。",
 "ginkgo": "七舍前面这排银杏，到了深秋，整条路都是金黄的。到时候，一起来拍照吧！",
 "five": "看见雨棚上那三个字了吗？五史堂到了。快进去吧，室友给你留了座。",
 "south": "那年拍毕业照，我们挤在连和理两个字中间。今天，刚好站下一对新人。",
 "shui": "从南门进来，这条路叫水杉路。当年只顾着骑车赶早课，哪有空抬头看啊。",
 "track": "顺着蓝跑道，绕到北边的弯道。往东看，那是刘长春体育馆的弧顶。",
 "bo": "伯川图书馆的南门，我走过无数次了。你还记得，在这儿借的第一本书吗？",
 "lake": "从题字石往西走，红色栈道在湖面上拐了个弯。你看，水里的亭子还在。",
 "bridge": "一看见这道红拱，我就认出了彩虹桥。咱们过了桥，再去西部校区看看吧。",
 "ling": "令希图书馆门前的台阶，以前总是两步并作一步。今天，真想在这儿坐一会儿。"
};
 const details={
  west:'面向校门，右手边的门柱上写着校名。进门留意书阳路的蓝色路牌。',
  main:'从广场中轴往北看，穿过门廊就能进主楼。出门向南，过书阳路是伯川。',
  one:'找到第一教学馆的正门。记住入口的浅色壁柱，下次可以直接从地图进教室。',
  xi:'向西看楼间的石阶和挡墙。青云路的喷泉就在七舍银杏路东侧。',
  ginkgo:'沿七舍前的银杏往北走。想看黄叶，可在「天气」里切到金秋。',
  five:'坡顶和坡脚都有入口，从左侧高地能直接走进一楼。试试从另一侧下楼。',
  south:'找到「连」和「理」之间的空隙。靠近摄影师，还能帮新人拍三种姿势。',
  shui:'沿水杉向西北走，两排树会把视线引向伯川。穿过路口时留意车辆。',
  track:'看看蓝跑道、红色半圆区和北面的看台。在起点还可以跑一圈 400 米。',
  bo:'试着从南门进馆。走到另一头，伯川北门和主楼广场隔着书阳路相望。',
  lake:'顺着红色栈道和白色虚线找湖心亭。亭子北边的白桥是步桥。',
  bridge:'修远路上的红拱才是彩虹桥。沿车道上桥，看看两侧的蓝白路灯。',
  ling:'认一认红砖、大片玻璃和平台上的书形标志。台阶上也能回望西部校区。'
 };
 const tripFor=id=>trips.find(trip=>trip.stops.includes(id));
 const marked=id=>profile.tourMarks.includes(id);
 const countOf=trip=>trip.stops.filter(marked).length;
 const complete=trip=>countOf(trip)===trip.stops.length;
 const sequence=n=>String(n).padStart(2,'0');
 let choice='',owner=null,showCard=false,note='',guideAudio=null;
 function selected(){
  if(owner!==profile){owner=profile;choice='';showCard=false}
  return trips.find(t=>t.id===choice)||tripFor(route?.target.tour)||
   trips.find(t=>countOf(t)&&!complete(t))||trips[profile.role==='毕业生'?1:0]
 }
 function routeButton(id){
  return `<button class="route-listen small" data-act="tours-jump" data-val="${id}" aria-label="到${esc(stop(id).name)}听讲解">${ico('sound',16)}听这一站</button>`
 }
 function mapButton(id){return tripFor(id)?routeButton(id):''}
 function ribbon(){
  const n=trips.reduce((total,t)=>total+countOf(t),0);
  return `<button class="tour-ribbon" data-act="page" data-val="tours"><i>${ico('sound',23)}</i>
   <span><b>听见凌水</b><small>新生篇 · 校友篇　${n} / 13 站</small></span><em>有声导览 ${ico('right',16)}</em></button>`
 }
 function page(){
  const t=selected(),n=countOf(t),done=complete(t),key=route?.target.tour;
  const next=t.stops.includes(key)?key:t.stops.find(id=>!marked(id))||t.stops[0];
  if(showCard&&done)return walkStudio.page(t);
  const tabs=trips.map(k=>`<button class="tour-tab" aria-pressed="${t===k}" data-act="tours-select" data-val="${k.id}">${k.tag}<span>${countOf(k)} / ${k.stops.length}</span></button>`).join('');
  const hero=`<section class="walk-cover ${t.id}"><div class="walk-chapters" role="group" aria-label="选择导览">${tabs}</div>
   <h3>${t.title}</h3><p>${t.lead}</p>
   <div class="walk-count" aria-label="已听 ${n} 站，共 ${t.stops.length} 站">${t.stops.map((id,i)=>`<span class="${marked(id)?'listened':''}">${marked(id)?ico('check',15):sequence(i+1)}</span>`).join('')}</div>
   <div class="row wrap">${done?btn('tours-print','领取纪念明信片','mail','gilded'):btn('tours-jump',n?'继续导览':'到首站听讲解','play','gilded',next)}
    ${key&&key===next?btn('tours-route','查看指路','route','quiet',key):btn('tours-go','步行到'+stop(next).name,'route','quiet',next)}</div>
   </section>`;
  return sectionTop('凌水校区　/　有声导览','听见凌水',btn('page','打卡路线','back','minor small','trails'))+hero+
   `<p class="walk-help">选「指路」自己走，到站自动讲解。选「前往」直接到站。集齐本篇足迹可保存纪念明信片。${profile.audio&&profile.volVoice?'':'当前为文字导览，可在声音设置里打开人声。'}</p>
   <ol class="walk-list">${t.stops.map((id,i)=>{
    const place=stop(id),here=key===id,badge=marked(id);
    return `<li class="${badge?'marked':''}">
     <i aria-label="第 ${i+1} 站">${sequence(i+1)}</i>
     <div><h3>${esc(place.name)}${badge?'<small>'+ico('check',13)+' 已到站</small>':''}</h3><p>${details[id]}</p>
      ${badge?`<details><summary>讲解词</summary><p>${esc(scripts[id])}</p></details>`:''}</div>
     <div class="row">
      ${here?btn('tours-stop','取消指路','x','hollow small'):btn('tours-go','指路','route','hollow small',id)}
      ${btn('tours-jump','前往','pin','minor small',id)}</div></li>`
   }).join('')}</ol><p class="muted">故事由虚构的同学讲述。校园参考不同时期的地图和照片，路线供游戏内探索。</p>`
 }
 function mount(){
  const sheet=dom('walkPrint'),t=selected();
  if(!sheet){
   if(typeof walkVignette==='function'){
    const art=walkVignette(t.id);
    art.className='walk-art';art.setAttribute('aria-hidden','true');
    dom('page').querySelector('.walk-cover')?.append(art)
   }
   return
  }
  if(complete(t))walkStudio.mount(t)
 }
 function unmount(next){
  walkStudio.unmount();
  if(next!=='tours')showCard=false
 }
 function dismiss(){
  if(guideAudio&&voiceNow===guideAudio)stopVoice();
  guideAudio=null;note='';
  const b=dom('walkNote');b.hidden=true;b.replaceChildren()
 }
 function listen(){
  if(!note||!profile.audio||!profile.volVoice||inConcert||calling||modulesUI.events?.playing()||document.hidden)return;
  if(voiceNow&&voiceNow!==guideAudio)return;
  guardVoice('tour_'+note);
  guideAudio=voiceNow
 }
 function reached(id){
  const trip=tripFor(id);
  if(!trip||mode||indoor||!finished||activeScene!=='walk'||walker.fly)return;
  dismiss();
  const i=trip.stops.indexOf(id),place=stop(id);
  choice=trip.id;owner=profile;note=id;
  if(!marked(id)){profile.tourMarks.push(id);saveProgress();soundCue('stamp')}
  const after=trip.stops[i+1]||trip.stops.find(k=>!marked(k));
  const next=after?btn('tours-go','下站指路','route','',after)+btn('tours-jump','直达下一站','next','jump',after):'';
  const card=complete(trip)?btn('tours-print','明信片','mail','souvenir'):'';
  const box=dom('walkNote');
  box.innerHTML=`<header><button data-act="page" data-val="tours" aria-label="查看导览路线">
    <small>${sequence(i+1)} / ${sequence(trip.stops.length)}</small>${esc(place.name)}${ico('right',14)}</button>${card}
    <button data-act="tours-close" aria-label="结束本站讲解">${ico('x',18)}</button></header>
    <p aria-live="polite">${esc(scripts[id])}</p>
    <div>${btn('tours-listen','重听','sound')}
    ${btn('tours-face','看地标','focus')+next}</div>`;
  dom('tutorial').hidden=true;dom('landmark').hidden=true;box.hidden=false;
  hud();listen()
 }
 function hud(){
  if(!note)return;
  const target=stop(note);
  if(mode||panelKey||nowChatting||walker.fly||indoor||dist2(walker.x,walker.z,target.x,target.z)>34**2)return dismiss();
  dom('walkNote').querySelector('[data-act=tours-listen]').hidden=!profile.audio||!profile.volVoice
 }
 function action(cmd,val){
  const op=cmd.slice(6);
  if(op==='select'&&trips.some(t=>t.id===val)){
   choice=val;owner=profile;openPage('tours');
   dom('page').querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
  }
  if(op==='go'||op==='jump'){
   const t=tripFor(val);if(!t)return;
   dismiss();profile.trail='';choice=t.id;owner=profile;
   if(op==='go'){
    saveProgress();startRoute({...stop(val),tour:val})
   }else{
    moveTo(val);reached(val)
   }
  }
  if(op==='stop'&&route?.target.tour){clearRoute();saveProgress();openPage('tours',{keep:true})}
  if(op==='route'&&route?.target.tour)routeView();
  if(op==='close')dismiss();
  if(op==='listen')listen();
  if(op==='face'&&note){
   const t=stop(note),p=walker;
   p.orbit=null;p.yaw=atan2(t.tx-p.x,p.z-t.tz);p.pitch=t.pitch;
   if(!p.bike)p.facing=PI-p.yaw;
   queueDraw()
  }
  if(op==='print'&&complete(selected())){
   showCard=true;openPage('tours');
   dom('walkPrint')?.scrollIntoView({block:'nearest'})
  }
  if(op==='back'){showCard=false;openPage('tours')}
  if(['save','share','preview','fit','done','reset'].includes(op))return walkStudio.action(op)
 }
 return {page,action,mount,unmount,hud,dismiss,reached,ribbon,mapButton}
})();
