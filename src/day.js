// One student's day. Progress is private to the local save, including when
// visiting a shared world. Only actions in the game can complete a task.
// The timetable is narrative time. No real-time deadlines or daily resets.
const dayUI=(()=>{
 const commute=80;
 const times=['07:30','08:00','11:50','14:00','17:20','21:30'];
 const titles=['赶早八','第一节课','今天吃什么','午后两小时','下课以后','晚安，七舍'];
 const icons=['bike','learn','food','book','camera','home'];
 const places=[
  ['one'],['one','two','z1','z2','grad'],['five','central','westmeal','nine','seven','shuiyi'],
  ['bo','ling','future','lab'],['lake','track'],['xibed']
 ];
 const endings=['明早，给室友也占个座。','下次试试没吃过的那家窗口。','明天想慢一点，走路去上课。'];
 const keyOf=i=>['road','course','lunch','study','after','end'][i];
 const valid=(x,n)=>Number.isInteger(x)&&x>=0&&x<n;
 const completed=(r,i)=>i===0?r.road>=commute:r[keyOf(i)]!=null;
 function next(r){
  for(let i=0;i<6;i++)if(!completed(r,i))return i;
  return 6
 }
 function progress(r){
  let sum=0;
  for(let i=0;i<6;i++)if(completed(r,i))sum++;
  return sum
 }
 const extra=r=>Number(r.cat!=null)+Number(!!r.bus)+Number(r.bookmark===2);
 // Preserve punctuation in private notes. Strip controls before saving
 // and escape the final string at each HTML insertion.
 const cleanLine=txt=>typeof txt==='string'?[...txt.replace(/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/gu,'').trim()].slice(0,48).join(''):'';
 const lastLine=r=>r.line||endings[r.end];
 const reward=r=>12+extra(r)*3;
 let data=null,owner=null,stamp='',writing=false,review=-1,showErrand=false;
 function cleanRun(r){
  if(!r||typeof r!=='object'||Array.isArray(r))return null;
  const a={
   road:Number.isFinite(r.road)?clamp(r.road,0,commute):0,
   foot:Number.isFinite(r.foot)?clamp(r.foot,0,1e7):0,
   ride:Number.isFinite(r.ride)?clamp(r.ride,0,1e7):0,
   pet:onText(typeof r.pet==='string'?r.pet:'',16),
   gate:['cat','guard'].includes(r.gate)?r.gate:null,
   chapter:valid(r.chapter,deskLetters.length)?r.chapter:0,
   bookmark:valid(r.course,syllabus.length)&&valid(r.bookmark,3)?r.bookmark:0,
   rode:r.rode===true,cat:valid(r.cat,kittens.length)?r.cat:null,bus:r.bus===true,
   lap:r.after==='track'&&Number.isFinite(r.lap)&&r.lap>0&&r.lap<999?r.lap:0,
   plan:places.map((ids,i)=>ids.includes(r.plan?.[i])?r.plan[i]:ids[0]),
   course:valid(r.course,syllabus.length)?r.course:null,
   lunch:valid(r.lunch,dishes.length)?r.lunch:null,
   study:[...places[3],'focus'].includes(r.study)?r.study:null,
   after:places[4].includes(r.after)?r.after:null,
   classroom:places[1].includes(r.classroom)?r.classroom:'one',
   hall:places[2].includes(r.hall)?r.hall:'five',
   mood:valid(r.mood,4)?r.mood:1,
   startPeriod:valid(r.startPeriod,4)?r.startPeriod:0,
   startTime:['fixed','auto','sunrise','sunset'].includes(r.startTime)?r.startTime:null,
   startHour:Number.isFinite(r.startHour)&&r.startHour>=0&&r.startHour<24?r.startHour:10,
   paused:r.paused===true
  };
  const aLetter=deskLetters[a.chapter];
  if(a.bookmark===2&&aLetter.replies){
   if(valid(r.reply,aLetter.replies.length))a.reply=r.reply;
   else a.bookmark=1
  }
  // The commute follows the selected classroom, including after a reload.
  a.plan[0]=a.plan[1];
  a.selected=valid(r.selected,6)&&!completed(a,r.selected)&&r.selected<=4?r.selected:next(a);
  if(next(a)===5&&(valid(r.end,endings.length)||r.end===endings.length&&cleanLine(r.line))){
   if(r.end===endings.length)a.line=cleanLine(r.line);
   a.end=r.end;
   a.date=typeof r.date==='string'&&/^\d{4} 年 \d{1,2} 月 \d{1,2} 日$/.test(r.date)?r.date:'';
  }
  return a
 }
 function initialize(){
  if(owner===profile)return;
  owner=profile;dayTicket.clear();writing=showErrand=false;review=-1;stamp='';
  const raw=profile.extras.day||{},r=cleanRun(raw.run);
  const history=Array.isArray(raw.history)?raw.history.slice(0,7).map(cleanRun).filter(a=>a&&next(a)===6):[];
  const days=valid(raw.days,1e6)?max(history.length,raw.days):history.length;
  // Old diaries knew only the red bookmark. A skipped invitation does not
  // advance the sequence. Keep its cursor even after older diaries age out.
  const mail=valid(raw.mail,days+1)?raw.mail:Number(history.some(h=>h.bookmark===2));
  data=profile.extras.day={
   history,days,mail,
   run:r&&r.end==null?r:null,follow:raw.follow===true,compact:raw.compact===true
  };
  lightPending=!!(data.run&&!data.run.paused&&data.follow);
  // Older in-progress days saved only the preset to return to. An
  // explicit null in newer saves means the timetable hasn't started yet.
  if(lightPending&&!Object.hasOwn(raw.run,'startTime'))r.startTime='fixed'
 }
 const active=()=>data?.run&&!data.run.paused&&owner===profile&&activeScene==='walk'?data.run:null;
 const nearby=(id,radius)=>!indoor&&!walker.fly&&dist2(walker.x,walker.z,stop(id).x,stop(id).z)<radius*radius;
 const home=()=>indoor==='dorm'||nearby('xibed',14)&&!walker.bike;
 // Include the promenade, pavilion, and viewing points on both banks. Exclude
 // the neighbouring dining hall, classrooms, and photos staged at South Gate.
 function byLake(){
  if(indoor||walker.fly)return false;
  return nearby('lake',36)||nearby('island',36)||nearby('bridge',28)||
   walker.x>-448&&walker.x< -277&&walker.z> -446&&walker.z< -176&&overlaps(waters,walker.x,walker.z,23)
 }
 function changeLight(value,slot=0){
  if(campusWeather.clock!=='fixed')campusWeather.chooseTime('fixed');
  if(period===value&&sunSlot===slot)return;
  setLighting(value,slot);shadowPreset=-1;mirrorTime=-100;queueDraw();
 }
 // Borrow only the clock. Preserve changes to weather and season while
 // following a timetable, including after reloading an unfinished day.
 function releaseClock(r){
  if(!r.startTime)return;
  const clock={period:r.startPeriod,skyTime:r.startTime,skyHour:r.startHour};
  r.startTime=null;
  if(campusWeather.shared){Object.assign(campusWeather.personal,clock);return}
  if(eventsUI.restoreClock(clock))return;
  setLighting(clock.period);
  campusWeather.restore({...campusWeather.capture(),...clock});
  shadowPreset=-1;mirrorTime=-100;queueDraw()
 }
 // Called after a step, never from the camera's capture pass. Let the player
 // review a photo, finish lab work or leave a race before changing the light.
 let lightPending=false;
 function schedule(){
  lightPending=!!(active()&&data.follow);
  if(lightPending&&!mode)applyLight()
 }
 function applyLight(){
  if(campusWeather.shared){lightPending=false;return}
  if(eventsUI.holdsLight())return;
  lightPending=false;
  const r=active();
  if(!r||!data.follow)return;
  if(!r.startTime){
   const clock=campusWeather.capture();
   r.startPeriod=period;r.startTime=clock.skyTime;r.startHour=clock.skyHour
  }
  // Selecting a later errand doesn't fast-forward the rest of the day.
  const stage=next(r);
  changeLight(stage===5?3:stage===4?1:0,[1,1,2,3,0,0][stage])
 }
 function updateLight(){if(lightPending)applyLight()}
 function manualTime(){
  if(campusWeather.shared||!active()||!data.follow)return;
  data.run.startTime=null;
  lightPending=false;data.follow=false;
  toast('已改用手选天色，可以在校园任务里重新开启。','sun')
 }
 function mark(r,i){
  if(r.selected===i)r.selected=next(r);
  // Keep the early walk's line to the classroom after the distance goal.
  if(route?.target.day&&!route.target.errand&&route.target.id!==r.plan[r.selected])clearRoute();
  const n=progress(r);
  schedule();saveProgress();
  const tail=n===5?'回七舍写日记':titles[r.selected];
  toast('完成「'+titles[i]+'」　'+n+' / 6　·　接下来 '+tail,'check',4100)
 }
 // Called only for actual outdoor displacement from the walk integrator.
 function walk(m,bike){
  const r=active();if(!r)return;
  if(bike)r.ride+=m;else r.foot+=m;
  if(r.road>=commute)return;
  r.road=min(commute,r.road+m);
  if(bike)r.rode=true;
  if(r.road>=commute)mark(r,0)
 }
 function event(kind,id){
  if(kind==='photo')gateUI.photo();
  const r=active();if(!r)return;
  const place=i=>places[i].find(k=>doorDest[k]===indoor);
  if(kind==='class'&&indoor==='class'&&r.course==null&&profile.subjects.includes(id)){
   r.classroom=places[1].includes(roomOrigin)?roomOrigin:'one';
   r.course=id;mark(r,1)
  }else if(kind==='taste'&&foodPlaces.includes(indoor)&&r.lunch==null&&valid(id,dishes.length)){
   r.hall=fifthDining(indoor)?'five':place(2);r.lunch=id;mark(r,2)
  }else if(r.study==null&&(kind==='read'&&readingPlaces.includes(indoor)||kind==='lab'&&indoor==='lab'||kind==='focus')){
   r.study=kind==='focus'?'focus':place(3);mark(r,3)
  }else if(r.after==null&&(kind==='photo'&&byLake()||kind==='lap')){
   r.after=kind==='lap'?'track':'lake';
   if(kind==='lap')r.lap=id;else dayTicket.remember(r,id);
   mark(r,4)
  }else if(kind==='cat'&&r.cat==null&&valid(id,kittens.length)){
   r.cat=id;r.pet=onText(catName(id),16);toast('支线完成 · 摸到了'+catName(id)+'，晚归时多领 3 张纪念券。','cat');saveProgress()
  }else if(kind==='bus'&&!r.bus){
   r.bus=true;toast('支线完成 · 搭上旧线校车，晚归时多领 3 张纪念券。','train');saveProgress()
  }
 }
 function offers(add){
  const r=active();
  if(!r)return;
  if(next(r)===5&&home())add('写下今天 · 晚安七舍','book',.02,()=>{writing=true;openPage('day')});
  else if(r.selected===4&&r.plan[4]==='lake'&&byLake()&&!walker.bike)add('拍下凌水湖 · 今日任务','camera',.94,()=>startCamera());
  else if(walker.bike&&r.selected>0){
   const a=doorByStop(stop(r.plan[r.selected]));
   if(a&&dist2(a.x,a.z,walker.x,walker.z)<(a.r+2)**2)add('下车进楼','bike',.25,()=>changeTravel('bike'))
  }
 }
 function start(){
  if(data.run)return;
  // Vary the suggested destinations on repeat visits. Both options remain open.
  const loop=data.days%2;
  data.run=cleanRun({plan:['one','one',loop?'central':'five',loop?'lab':'bo',loop?'track':'lake','xibed'],
    mood:season,startPeriod:period,chapter:data.mail%deskLetters.length});
  review=-1;writing=false;
  schedule();saveProgress();soundCue('page');openPage('day')
 }
 function finish(id,line=''){
  const r=active();
  if(!r||!writing||next(r)!==5||!home()||!(valid(id,endings.length)||id===endings.length&&line))return;
  if(line)r.line=line;
  if(route?.target.day)clearRoute();
  if(data.follow)releaseClock(r);
  r.end=id;r.date=calendarDate();
  if(!data.days&&profile.extras.gate?.stage===3)r.gate=profile.extras.gate.path;
  if(r.bookmark===2)data.mail++;
  data.history.unshift(r);data.history.length=min(7,data.history.length);
  data.run=null;data.days++;writing=false;review=0;lightPending=false;
  // Archive and credit in a single saved state before any follow-up UI.
  giftCoupons(reward(r));
  collect('moments','studentDay');
  if(data.mail>=deskLetters.length)collect('moments','deskPost');
  saveProgress();soundCue('win');openPage('day')
 }
 function hint(r,i){
  switch(i){
   case 0:return '在校园里步行或骑行 '+commute+' 米。可以从七舍出发，也可以从脚下这条路开始。';
   case 1:return '进任一教学楼的教室，签到或复习，提交一道课堂题。答错也能看解析。';
   case 2:return '在任一食堂抽份午饭，点「开吃」或「替五史堂试菜」。';
   case 3:return r.plan[3]==='lab'?'在实验台记下三档读数，提交一份正确的简支梁报告。也可以去阅览室答题。':
    '在阅览室读一篇笔记并答题，或完成一次专注自习。喜欢动手也可以去力学楼交实验报告。';
   case 4:return r.plan[4]==='track'?'在中心田径场的起点参加 400 米挑战，跑完一圈。也可以去凌水湖拍张照。':
    '在凌水湖岸、湖心亭或彩虹桥用游戏相机拍张照。想运动就去中心田径场跑完一圈。';
   case 5:return '在西山七舍门前下车，或走进寝室，选一句话收好今天的日记。'
  }
 }
 function result(r,i){
  switch(i){
   case 0:return r.rode?'单车和脚步，凑够了上课路上的 '+commute+' 米。':'走过了上课路上的 '+commute+' 米。';
   case 1:return stop(r.classroom).name+' · '+syllabus[r.course][0];
   case 2:return stop(r.hall).name+' · '+dishes[r.lunch][0];
   case 3:return r.study==='focus'?'安静读完了 25 分钟。':r.study==='lab'?'在力学楼交了简支梁实验报告。':stop(r.study).name+' · 读完一篇自习笔记';
   case 4:return r.after==='track'?'中心田径场 · 跑完了 400 米。':'凌水湖畔 · 按下了一次快门。';
   case 5:return lastLine(r)
  }
 }
 function label(r,i){
  if(!r)return ['步行或骑行 '+commute+' 米','去教室答一道随堂题','到食堂抽一份午饭','去自习，或做一次实验','湖边拍照，或跑 400 米','回七舍写日记'][i];
  const id=r.plan[i];
  if(completed(r,i))return result(r,i);
  if(i===0)return '步行或骑行　'+floor(r.road)+' / '+commute+' 米';
  if(i===1)return '在教室提交一道课堂题';
  if(i===2)return '抽取午饭，再尝一口';
  if(i===3)return id==='lab'?'提交简支梁实验报告':'读笔记并答题，或交实验报告';
  if(i===4)return id==='track'?'完成 400 米跑圈挑战':'在凌水湖畔拍照';
  return next(r)===5?'到七舍门前写日记':'完成前五件事后开启'
 }
 function currentAction(r){
  const i=r.selected;
  if(i===0)return indoor?['走出房间','door',exitRoom]:walker.fly?['回到地面','down',()=>changeTravel('fly')]:null;
  if(i===1&&indoor==='class')return ['选一门课','learn',()=>openPage('school')];
  if(i===2&&indoor==='fivebase')return ['上楼到餐厅','up',()=>enterRoom('five','five')];
  if(i===2&&foodPlaces.includes(indoor))return ['打开餐窗','food',()=>schoolClick('lunch','')];
  if(i===3&&r.plan[3]!=='lab'&&readingPlaces.includes(indoor))return ['读一篇笔记','book',()=>startQuestions('read')];
  if(i===3&&r.plan[3]==='lab'&&indoor==='lab')return ['去实验台','lab',startLab];
  if(i===4&&r.plan[4]==='lake'&&byLake())return ['打开相机','camera',()=>startCamera()];
  if(i===4&&r.plan[4]==='track'&&nearby('track',11.2))return walker.bike?['下车','bike',()=>changeTravel('bike')]:['准备跑圈','run',prepareLap];
  if(i===5&&home())return ['写下今天','book',()=>{writing=true;openPage('day')}];
  if(i===5&&nearby('xibed',14)&&walker.bike)return ['下车','bike',()=>changeTravel('bike')];
  return null
 }
 function goToDoor(id){
  const s=stop(id),a=doorByStop(s);
  // The tourist viewpoint can be on the far side of an entire forecourt.
  // A task ends inside the door's prompt radius, including on a raised stoop.
  if(a){
   const [x,z]=findFree(a.x,a.z,.36,a.r);
   const reach=a.r-hypot(x-a.x,z-a.z)-.46;
   if(reach>.6&&passable(x,z,.32))return {...s,x,z,reach,day:true,entry:true}
  }
  return {...s,day:true}
 }
 // Only announce a bend on the actual collision-tested walk outline. The
 // HUD arrow still points at the next reachable point, including on stairs.
 // With the map's inverted Z axis a clockwise (right) turn has positive cross.
 function turnHint(r){
  const path=r.outline;
  if(!active()||data.compact||r.pending||r.off||r.air||path.length<2)return '';
  const looking=atan2(sin(r.angle),cos(r.angle));
  if(abs(looking)>2.38)return '转身，跟着箭头走';
  if(abs(looking)>.89)return looking<0?'向左转':'向右转';
  if(r.d<11&&r.target.errand&&!r.target.entry)return walker.bike?'靠近石桌后先下车':'到石桌旁翻开手记';
  if(r.d<11&&r.target.entry){
   if(walker.bike)return '到门前先下车';
   const homecoming=r.target.id==='xibed';
   return (touched?'靠近后点提示':'靠近后按 '+keyName('E')+' ')+(homecoming?'写日记':'进门')
  }
  if(r.d<14)return '目的地就在前面';
  for(let i=r.idx;i<path.length-1;i++){
   const a=path[i-1],b=path[i],c=path[i+1],d=r.d-b.left;
   if(d>45)break;
   const x=b.x-a.x,z=b.z-a.z,X=c.x-b.x,Z=c.z-b.z;
   const angle=atan2(x*Z-z*X,x*X+z*Z);
   // Suppress minor corrections around trees and fence posts.
   if(abs(angle)<.54||hypot(X,Z)<1.4)continue;
   const turn=angle<0?'左转':'右转';
   return d<3?'前面'+turn:round(d)+' 米后'+turn
  }
  return '沿箭头方向走'
 }
 const seals=[...'凌工路二号'];
 function letterStamps(r){
  const done=r.chapter+Number(r.bookmark===2);
  return '<div class="day-stamps" role="img" aria-label="同桌的托付，已完成 '+done+' 封，共五封">'+
   seals.map((c,i)=>'<span aria-hidden="true" class="'+(i<done?'posted':i===done?'next':'')+'">'+(i<done?c:i+1)+'</span>').join('')+'</div>'
 }
 function replyFor(r){
  const a=deskLetters[r.chapter];
  return a.replies?'「'+a.options[r.reply]+'」':''
 }
 // A player can re-read a collected note anywhere. Only show the
 // classmate's action when both the correct page and its desk are here.
 function atLetter(r){
  const n=deskLetters[r.chapter].note;
  return r.bookmark===1&&panelKey==='note'&&studentNotes[reviewNote]===n&&nearStudentNote(n)
 }
 function bookAction(){
  const r=active();
  if(!r||!atLetter(r))return '';
  const a=deskLetters[r.chapter];
  if(!a.options)return '<div class="row day-reply">'+btn('day-return','替同桌收好书签','mail','primary')+'</div>';
  return '<fieldset class="day-reply"><legend>'+a.question+'</legend><div class="row wrap">'+
   a.options.map((t,i)=>btn('day-answer',t,a.replies?'mail':'','minor',i)).join('')+
   '</div><small role="status" id="dayRetry"></small></fieldset>'
 }
 function deliver(r,key,i){
  if(!atLetter(r))return;
  const a=deskLetters[r.chapter];
  if(key==='day-answer'){
   if(!a.options||!valid(i,a.options.length))return;
   if(a.replies)r.reply=i;
   else if(i!==a.answer){put('dayRetry',a.retry);return}
  }else if(a.options)return;
  if(route?.target.errand)clearRoute();
  r.bookmark=2;showErrand=true;saveProgress();soundCue('stamp');openPage('day')
 }
 function errandRoute(a,hop){
  const n=a.note,id=n[2];
  profile.trail='';saveProgress();
  if(n[5]){
   if(hop)return enterRoom(n[5],id,true);
   return startRoute({...goToDoor(id),errand:true})
  }
  // The map stop is the wooden arch. The paper is at a stone table a
  // short walk away. Even a quick trip ends at the arch, not on the note.
  if(hop)moveTo(id);
  const [x,z]=findFree(n[6],n[7],.36,n[8]);
  const reach=max(.46,noteReach(n,x,z)-.46);
  return startRoute({...stop(id),x,z,reach,name:a.place,day:true,errand:true})
 }
 function errand(r){
  const a=deskLetters[r.chapter],n=a.note;
  const accepted=r.bookmark===1,found=r.bookmark===2;
  const back=btn('day-back','返回任务','back','hollow small');
  const head=sectionTop('同桌的托付　/　第 '+(r.chapter+1)+' 封',a.title,back);
  const response=a.replies?a.replies[r.reply]:a.thanks;
  let tools='';
  if(!r.paused&&!found){
   if(!accepted)tools=btn('day-accept','好，我去看看','mail','primary')+btn('day-back','改天再说','back','hollow');
   else if(nearStudentNote(n))tools=btn('day-open','翻开「'+n[1]+'」','book','primary');
   else if(n[5]===indoor&&n[5])tools=btn('close','去找手记','search','primary');
   else tools=btn('day-find','指路到'+a.place,'route','primary')+
    btn('day-visit',n[5]?(['read','lingread','museum'].includes(n[5])?'直接进馆':'直接进楼'):'传送到木拱','pin','hollow');
  }else if(found)tools=btn('close',indoor?'继续逛逛':'回校园','check','primary');
  const future=r.chapter===deskLetters.length-1?(data.mail>=deskLetters.length?'又一起走完了这段路。':'五个字集齐了。今晚写完日记，就能解锁「小凌的同桌」。'):
   '今晚写完日记，下一天上完课，再看小凌的纸条。';
  return head+'<article class="day-letter day-fold"><section>'+
   '<small>'+ico('mail',17)+'　同桌小凌 · 游戏角色</small>'+
   (found&&a.replies?'<p class="day-answer">我写下了'+replyFor(r)+'</p>':'')+
   '<p>“'+(!found&&r.chapter===0&&data.mail===0?gateUI.memory():'')+(found?response:a.invitation)+'”</p>'+
   (accepted?'<h3>'+a.where+'</h3><p>'+a.directions+'</p>':'')+
   letterStamps(r)+'<small>'+(found?'回七舍时多领 3 张纪念券。'+future:
    '每个游戏日能完成一封，回七舍时多领 3 张纪念券。今天跳过，下一天还能接着帮忙。')+'</small>'+
   '</section></article><div class="row wrap center day-finish">'+tools+'</div>'
 }
 function followUp(i){
  const r=active();
  if(!r||!completed(r,i))return '';
  const note=i===1&&!r.bookmark?btn('day-letter','同桌的托付','mail','hollow small'):'';
  return btn('day','下一件事 · '+titles[r.selected],'tasks','minor small')+note
 }
 function guideTo(id){
  profile.trail='';saveProgress();
  return startRoute(goToDoor(id))
 }
 async function leaveDorm(r){
  moveTo('xibed');
  // A player who went to class first does not need another trip there.
  const id=r.plan.find((id,i)=>i>0&&i<5&&!completed(r,i));
  if(!id)return;
  const {x,z,yaw,pitch}=walker;
  const pending=guideTo(id),plan=route;
  await pending;
  // Aim down the first walkable segment, never through the building. If
  // the player has already started looking around, leave the camera alone.
  if(plan!==route||!plan?.outline[1]||panelKey||mode||indoor||walker.fly||
     x!==walker.x||z!==walker.z||walker.yaw!==yaw||walker.pitch!==pitch)return;
  const a=plan.outline[1];
  walker.orbit=null;walker.yaw=atan2(a.x-x,z-a.z);walker.facing=PI-walker.yaw;walker.pitch=-.026;
  updateHUD(true);saveProgress()
 }
 function jump(r){
  const id=r.plan[r.selected];
  if(r.selected===0)return leaveDorm(r);
  else if(id==='xibed'||!doorDest[id])moveTo(id);
  else enterRoom(doorDest[id],id,true)
 }
 function action(key,val){
  const i=+val,r=data.run;
  if(dayTicket.active()){
   if(panelKey==='day')return dayTicket.action(key);
   return
  }
  if(key==='day-ticket'&&panelKey==='day'&&data.history[review]){
   const h=data.history[review];
   return dayTicket.open(h,data.days-review,lastLine(h),extra(h))
  }
  if(key==='day-letter'&&active()&&r.course!=null&&(panelKey==='day'||panelKey==='lesson')){
   showErrand=true;writing=false;review=-1;openPage('day');return
  }
  if((key==='day-return'||key==='day-answer')&&active())return deliver(r,key,val===''?NaN:i);
  if(panelKey!=='day')return;
  if(key==='day-start')return start();
  if(key==='day-log'&&valid(i,data.history.length)){review=i;writing=false;openPage('day');return}
  if(key==='day-back'){review=-1;writing=showErrand=false;openPage('day');return}
  if(key==='day-clock'){
   data.follow=!data.follow;
   if(active()&&!data.follow)releaseClock(r);
   schedule();saveProgress();openPage('day',{keep:true});return
  }
  if(!r||review!==-1)return;
  if(key==='day-pause'){
   r.paused=!r.paused;
   if(r.paused&&route?.target.day)clearRoute();
   if(r.paused&&data.follow)releaseClock(r);
   schedule();saveProgress();openPage('day');return
  }
  if(!active())return;
  if(key==='day-open'&&r.bookmark===1){
   const n=deskLetters[r.chapter].note;
   if(nearStudentNote(n))return readNote(studentNotes.indexOf(n));
   return
  }
  if(showErrand){
   if(key==='day-accept'&&r.course!=null&&!r.bookmark){r.bookmark=1;saveProgress();openPage('day');return}
   if(r.bookmark!==1)return;
   const a=deskLetters[r.chapter];
   if(key==='day-find'||key==='day-visit')return errandRoute(a,key==='day-visit');
   return
  }
  if(key==='day-finish'&&valid(i,endings.length))return finish(i);
  if(key==='day-personal'&&writing){
   const input=dom('dayLine');
   input?.focus({preventScroll:true});
   input?.parentElement.scrollIntoView({block:'center'});
   return
  }
  if(key==='day-write'&&writing){
   const input=dom('dayLine'),line=cleanLine(input?.value);
   if(line)return finish(endings.length,line);
   if(input){
    input.setCustomValidity('写一句话，或者选上面的一句。');
    input.oninput=()=>input.setCustomValidity('');
    input.focus();input.reportValidity()
   }
   return
  }
  if(key==='day-pin'&&valid(i,6)&&!completed(r,i)&&i<=max(4,next(r))){
   if(route?.target.day&&route.target.id!==r.plan[i])clearRoute();
   r.selected=i;writing=false;saveProgress();openPage('day');return
  }
  const task=r.selected;
  if(key==='day-place'&&places[task].includes(val)){
   if(route?.target.day&&route.target.id!==val)clearRoute();
   r.plan[task]=val;
   if(task===1)r.plan[0]=val;
   saveProgress();openPage('day',{keep:true});return
  }
  if(key==='day-guide')return guideTo(r.plan[task]);
  if(key==='day-go')return jump(r);
  if(key==='day-do')return currentAction(r)?.[2]();
  if(key==='day-size'){data.compact=!data.compact;saveProgress();openPage('day',{keep:true})}
 }
 function nearbyLetter(r){
  const a=r?.bookmark===1?deskLetters[r.chapter]:null;
  return a&&(a.note[5]?indoor===a.note[5]:nearby('arch',38))?a:null
 }
 function letterHint(r){
  const a=nearbyLetter(r);
  if(!a)return '';
  const ready=nearStudentNote(a.note);
  // The stairs and the exhibit can be easy to miss. Keep the relevant
  // line above the timetable when entering the correct building.
  return '<aside class="day-nearby"><div><b>同桌的托付 · '+a.title+'</b><small>'+
   (ready?'就在这里，可以翻开手记了。':walker.bike?'到石桌旁先下车。':a.directions)+'</small></div>'+
   btn(ready?'day-open':'day-letter',ready?'翻开手记':'看纸条',ready?'book':'mail','minor small')+'</aside>'
 }
 function hud(){
  if(!data)return;
  const r=active(),el=dom('dayGuide'),k=keyName('T');
  const short=!r||data.compact,mail=gateUI.waiting();
  const helping=nearbyLetter(r);
  const id=r?[k,+mail,r.selected,r.selected===0?floor(r.road):'',progress(r),r.plan[r.selected],+short,r.bookmark,r.chapter,+!!helping,indoor].join('.'):[k,+mail,!!data.run,data.days].join('.');
  if(stamp===id)return;
  stamp=id;
  const s=r?.selected;
  const brief=helping?helping.prompt:r?[floor(r.road)+' / '+commute+' 米','去教室答题','食堂尝午饭',r.plan[3]==='lab'?'提交报告':'自习或实验',r.plan[4]==='track'?'跑完一圈':'湖边拍照','回七舍写日记'][s]:data.run?'继续任务':'校园任务';
  const count=r?progress(r)+' / 6':'';
  el.className=r?'in-day':'';
  mobileHUD.task(r&&!short?[s,r.chapter,count,!!helping].join('/'):'');
  const title=(mail?'小凌有新留言　':'')+'大工学生的一天　'+brief+(r?'　'+count:'');
  el.title=title+'　'+k;el.setAttribute('aria-label',title);
  el.innerHTML=ico(mail?'mail':r?icons[s]:'tasks',17)+'<span>'+(short&&r?'任务':!r&&mail?'小凌留言':brief)+'</span>'+
   (r?'<b>'+count+'</b>':'')+'<kbd>'+k+'</kbd>';
 }
 // A small two-colour woodcut of the main entrance, drawn at booklet size.
 // Reused paths keep the printed windows crisp without a second WebGL scene.
 function skyline(){
  const wing=(x,y,n,rows)=>{
   let windows='';
   for(let j=0;j<n;j++)for(let k=0;k<rows;k++){
    const u=x+6+j*12,v=y+6+k*12;
    windows+='M'+u+' '+v+'h6v8h-6z'
   }
   return '<path d="M'+x+' 141V'+y+'h'+(n*12+6)+'V141" fill="#f7dca7"/>'+
    '<path d="'+windows+'" fill="#245568"/><path d="M'+(x-2)+' '+y+'h'+(n*12+10)+'" stroke="#fff3cf" stroke-width="4"/>'
  };
  const tree=(x,h)=>'<path d="M'+x+' '+(143-h)+'l-10 23 5-1-10 19 8-2-11 20h36l-11-21 8 3-10-20 5 2Z"/>';
  return '<svg class="day-sky" viewBox="0 0 398 163" aria-hidden="true">'+
   '<circle cx="286" cy="62" r="46" fill="#ecab61"/><path d="M0 120Q40 94 64 90T158 89L215 100Q296 51 398 81V163H0" fill="#5a8580"/>'+
   '<path d="M33 75h90m-58-8h22M202 35h60m-49-6h24m85 22h46" stroke="#fff5d6" stroke-opacity=".5" stroke-width="2"/>'+
   '<path d="M127 38q6-1 9 4 4-7 11-7m10-12q4-1 7 3 2-5 8-5" fill="none" stroke="#f9e5bc" stroke-width="1.8"/>'+
   wing(40,81,8,5)+wing(273,81,8,5)+wing(137,57,11,6)+
   '<path fill="#184854" d="M134 73h145v3H134zm33 32h80v32h-80z"/>'+
   '<path d="M164 108h86m-87 4h88m-78 0v25m22-25v25m23-25v25m22-25v25m-75 0h84m-89 5h94" fill="none" stroke="#f7dca7" stroke-width="4"/>'+
   '<g fill="#143f49">'+[40,66,99,115,286,301,352,382].map((x,i)=>tree(x,[67,51,57,44,46,61,49,70][i])).join('')+
   '<path d="M0 139Q67 120 168 145H242Q334 119 398 137V163H0"/>'+
   '</g><path d="M170 149h70m-94 5h118" stroke="#f7dca7" stroke-opacity=".46" stroke-width="2"/></svg>'
 }
 function toggle(cmd,enabled,text){
  return '<button class="day-toggle" data-act="day-'+cmd+'" aria-pressed="'+enabled+'"><i></i>'+text+'</button>'
 }
 function timetable(r){
  const lines=times.map((t,i)=>{
   const done=r&&completed(r,i),selected=r&&!r.paused&&i===r.selected,locked=r&&i===5&&next(r)<5;
   const pin=r&&!r.paused&&!done&&!locked;
   const node=pin?'button':'div';
   return '<li><'+node+' class="day-stop'+(done?' is-done':selected?' is-now':'')+'" '+
    (pin?'data-act="day-pin" data-val="'+i+'" aria-pressed="'+!!selected+'"':'')+'>'+
    '<time>'+t+'</time><i>'+ico(done?'check':locked?'lock':icons[i],18)+'</i><span><strong>'+titles[i]+'</strong>'+
    '<small>'+esc(label(r,i))+'</small></span>'+(pin?ico(selected?'flag':'right',15):'')+'</'+node+'></li>'
  });
  return '<ol class="day-rail">'+lines.join('')+'</ol>'
 }
 function banner(r,headline,subtitle,control=''){
  const tag=r?'第 '+String(data.days+1).padStart(2,'0')+' 天　/　'+(r.paused?'已暂停':times[r.selected]):'凌 水 校 区　　·　　行 程 邀 请';
  return '<div class="day-hero">'+skyline()+'<section><small>'+tag+'</small><h3>'+esc(headline)+'</h3><p>'+esc(subtitle)+'</p>'+control+'</section></div>'
 }
 function live(r){
  const s=r.selected,act=currentAction(r),id=r.plan[s],target=stop(id);
  const here=act&&s!==0&&(s===5||s===4&&(id==='lake'?byLake():nearby('track',11.2))||
   (s===1||id==='five'?roomOrigin===id:indoor===doorDest[id]));
  const alt=places[s];
  const spots=alt.length<2?'':'<div class="day-choose" role="group" aria-label="建议地点">'+alt.map(k=>
   '<button data-act="day-place" data-val="'+k+'" aria-pressed="'+(k===id)+'">'+esc(stop(k).name)+'</button>').join('')+'</div>';
  const buttons='<div class="row wrap day-actions">'+(act?btn('day-do',act[0],act[1],'gilded small'):'')+
   (s===3&&readingPlaces.includes(indoor)?btn('page','专注 25 分钟','clock','quiet small','focus'):'')+
   (!here?btn('day-guide','指路到'+target.name,'route',act?'quiet small':'gilded small'):'')+
   (!here?btn('day-go',s===0?'从七舍出发':s===5?'传送到门前':doorDest[id]?'直接进楼':'传送到场地','pin','quiet small'):'')+
   '</div>';
  const hereCopy=here?'已到，可以'+act[0]+'。':act&&s!==0?'也可直接在这里完成。':'';
  return banner(r,titles[s],hereCopy+hint(r,s),spots+buttons)
 }
 function sideNotes(r){
  const cat=r?.cat!=null,bus=!!r?.bus;
  const book=r?.bookmark||0;
  const a=deskLetters[r?.chapter??data.mail%deskLetters.length];
  const text=book===2?'收好了「'+a.title+'」':book===1?'去'+a.place+'找手记':r?.course!=null?'小凌来信 · '+a.title:'上完第一节课，看看同桌的纸条';
  return '<section class="day-extras"><div class="spread"><h3>顺路做点小事</h3><small>每项 +3 券</small></div>'+
   '<p>'+ico(cat?'check':'cat',18)+'<span>'+(cat?'和'+esc(catName(r.cat))+'打了招呼':'摸摸一只校园猫')+'</span>'+
   (!cat&&r&&!r.paused?btn('page','找猫','right','small','cats'):'')+'</p>'+
   '<p>'+ico(bus?'check':'train',18)+'<span>'+(bus?'坐上了凌水旧线校车':'到站牌边搭一次校车')+'</span>'+
   (!bus&&r&&!r.paused?btn('page','车站','right','small','bus'):'')+'</p>'+
   '<p>'+ico(book===2?'check':'mail',18)+'<span>'+text+'</span>'+
   (r?.course!=null&&!r.paused?btn('day-letter',book===2?'回信':'看看','right','small'):'')+'</p></section>'
 }
 function shelf(){
  if(!data.history.length)return '';
  return '<section class="day-logs"><h3>翻看日记</h3>'+data.history.map((r,i)=>
   '<button class="spread" data-act="day-log" data-val="'+i+'"><span>第 '+(data.days-i)+' 天　'+seasons[r.mood]+'<small>'+
   (r.study==='lab'?'实验室':'自习')+' · '+(r.after==='track'?'跑道':'湖畔')+'</small></span>'+ico('right',16)+'</button>').join('')+'</section>'
 }
 function journal(r,editing,number){
  const heading=editing?'给明天的自己留句话':'第 '+number+' 天的日记';
  const info=editing?'西山七舍　/　写下今天':(r.date||seasons[r.mood])+'　/　西山七舍';
  const back=btn('day-back','返回任务','back','hollow small');
  const controls=editing?'<div class="row wrap day-compose">'+btn('day-personal','自己写一句','mail','primary small')+back+'</div>':back;
  return sectionTop(info,heading,controls)+
   '<div class="day-letter"><section><small>'+esc(profile.name)+'　·　'+seasons[r.mood]+'</small><h3>从早八到晚归</h3>'+
   ((r.foot+r.ride)>.5?'<small class="day-meters">'+(r.foot>=.5?'步行 '+meters(r.foot)+'　':'')+(r.ride>=.5?'骑行 '+meters(r.ride):'')+'</small>':'')+
   gateUI.journal(editing?(!data.days&&profile.extras.gate?.stage===3?profile.extras.gate.path:null):r.gate)+
   '<p>今天'+(r.rode?'骑上了单车':'是走着去上课的')+'。在'+stop(r.classroom).name+'听了节'+syllabus[r.course][0]+
   '，午饭在'+stop(r.hall).name+'吃到了'+dishes[r.lunch][0]+'。</p><p>'+
   (r.study==='lab'?'下午在力学楼交了简支梁实验报告，记得最清楚的是那根弯下去的钢梁。':r.study==='focus'?'难得有完整的二十五分钟，只听见翻书声。':'在'+stop(r.study).name+'读完了笔记。')+
   (r.bus?'还搭了一趟旧线校车。':'')+(r.cat!=null?'路上还摸到了'+esc(r.pet||catName(r.cat))+'。':'')+
   (r.bookmark===2?deskLetters[r.chapter].journal+replyFor(r):'')+
   (r.after==='track'?'在中心田径场跑完 400 米'+(r.lap?'，用时 '+lapDisplay(r.lap):'')+'。一停下来，肚子又饿了。':'路过凌水湖，给今天的湖面拍了张照片。')+
   '</p>'+(r.bookmark===2?letterStamps(r):'')+'<p>回到七舍，'+(editing?'今天就写到这里。':'最后记一句。'+esc(lastLine(r)))+'</p></section>'+
   (editing?'<fieldset><legend>选一句或自己写，收下 '+reward(r)+' 张纪念券</legend>'+endings.map((t,i)=>btn('day-finish',t,'mail','',i)).join('')+
   '<div class="day-personal"><input id="dayLine" maxlength="48" autocomplete="off" aria-label="自己写一句" placeholder="或者，自己写一句…">'+
   btn('day-write','写进日记','check','primary small')+'</div>'+
   '<small>日记仅写入个人存档。手册保留最近 7 篇。</small></fieldset>':
   '<div class="day-seal"><b>今日事毕</b><span>6 / 6　·　支线 '+extra(r)+' / 3　·　已领 '+reward(r)+' 张纪念券</span></div>')+
   '</div>'+(editing?'':gateUI.recall())+'<div class="row center wrap day-finish">'+
   (editing?'':(!data.run?btn('day-start','再过一天','sun','primary'):'')+btn('day-ticket','制作纪念票','mail','minor')+btn('page','成就称号','trophy','hollow small','awards')+btn('close','回校园','arrow','hollow'))+'</div>'
 }
 function page(){
  initialize();
  const r=data.run;
  if(dayTicket.active())return dayTicket.page();
  if(showErrand&&active()&&r.course!=null)return errand(r);
  if(review>=0&&data.history[review])return journal(data.history[review],false,data.days-review);
  if(writing&&active()&&next(r)===5&&home())return journal(r,true);
  const intro=!r,paused=!!r?.paused;
  const meeting=gateUI.link(),bothKept=profile.extras.gate?.again===3;
  // Offer a photo walk beside the first class, then keep its one entry
  // in the usual place alongside the other campus memories.
  const gate=profile.extras.gate,firstClass=!data.days&&gate?.stage===3&&!gate.room;
  const showWalk=intro&&firstClass&&!gateUI.waiting();
  const showGateFirst=gateUI.waiting()||(!r&&!data.days&&!profile.extras.gate)||[1,2].includes(profile.extras.gate?.stage);
  const controls=btn(paused?'day-pause':'day-start',paused?'继续今天':data.days?'开启新的一天':'开始今天','play','gilded');
  const shots=showWalk?framingUI.count():0;
  const walk=shots===5?'翻开认路册':shots?'接着拍 · '+shots+'/5':'和小凌去拍照';
  const invitation=shots===5?'上课前要不要翻翻咱们做的认路册？':
   gate?.path==='cat'?'也可以趁团长午睡，给新生拍本认路册。':'也可以给拖着箱子找路的新生拍本认路册。';
  const first=paused?banner(r,'歇一会儿，进度还在','暂停期间不记录任务。回来时从「'+titles[r.selected]+'」继续。',controls):
   showWalk?banner(null,'今天先去哪儿？','小凌给你留了座。主楼背后就是一馆。'+invitation,
    '<div class="row wrap day-actions">'+controls+btn('framing-book',walk,'viewpoint','quiet')+'</div>'):
   banner(null,'从早八到晚归',firstClass?
    '小凌给你留了座。主楼背后就是一馆。点「开始今天」，再选「指路到第一教学馆」。下课记得看同桌的纸条。':
    '赶一节课，试一道菜，再去湖边吹吹风。夜里回到西山七舍，把这一天写进日记。',controls);
  const n=r?progress(r):0;
  return sectionTop('校园任务　/　'+(data.days?'已写 '+data.days+' 篇日记':'凌水生活'),'大工学生的一天',
   r&&!paused?btn('day-pause','暂停','pause','hollow small'):data.days?btn('day-log','最近日记','book','hollow small',0):'')+
   (showGateFirst?gateUI.card():'')+
   (bothKept?'':gateUI.recall())+
   (meeting?'<div class="gate-next">'+meeting+'</div>':'')+
   (intro||paused?first:live(r)+letterHint(r))+
   '<div class="day-grid"><section><div class="spread"><h3>今天的日程</h3><b>'+n+' / 6</b></div>'+
    '<small>'+(r&&!paused?'点选未完成的任务可更换指引。':'前五项顺序自由，进度随存档保留。')+'</small>'+
    timetable(r)+'</section><aside><div class="day-info"><h3>把今天带回寝室</h3>'+
    '<p>完成日记可得 <b>'+reward(r||{bus:false})+' 张纪念券</b>，首次完成解锁「凌水生活家」。</p>'+
    (campusWeather.shared?'<small>联机时天色随校园变化，任务进度照常记录。</small>':toggle('clock',data.follow,'天色跟随日程'))+
    (r?toggle('size',data.compact,'精简任务提示'):'')+
    '<small>时刻为游戏设定，不用等待。传送可以赶路，任务要自己完成。</small></div>'+
    sideNotes(r)+(showGateFirst?'':gateUI.card())+(bothKept?gateUI.recall():'')+(showWalk?'':framingUI.link())+shelf()+'</aside></div>'
 }
 function unmount(destination){if(destination!=='day'){dayTicket.clear();writing=showErrand=false;review=-1}}
 return {initialize,page,guideTo,mount:dayTicket.mount,unmount,action,offers,walk,event,turnHint,hud,manualTime,updateLight,restoreTime:schedule,followUp,bookAction}
})();
