// 凌水校历 · 北京时间。活动在行走场景叠加，离开即回收临时装置。
// The JS calendar is the offline fallback; the Python host always checks its own clock.
const eventsUI=(()=>{
 const DAY=86400, BJ=28800, BEAT=.625, CAP_TIME=1.52;
 const gates=[
  [-225,-29,.70],[-271.7,-29,3.32],[-309.9,-27.9,6.79],[-351.1,-26.9,11.14],
  [-403.2,-24.4,12.28],[-456.4,-21.9,17.01],[-510.3,-19.3,19.71],[-557.8,-17.1,21.21],
  [-561,-54.1,21.06],[-564.1,-90,21.46],[-566.8,-121,23.28],[-569.1,-147,24.26]
 ];
 const ascent=(gates[gates.length-1][2]-gates[0][2]).toFixed(1);
 const clubs=['力学工坊','光影社','骑行社'],wishes=['门门顺利','实验有解','猫猫健康','一路有伴'];
 const questions=[
  ['简支梁跨中放一只熟睡的猫，两端各分担多少猫重？','一端全扛','各一半',1],
  ['拍下猫咪起跳的一瞬间，哪档快门更容易定格？','1/1000 秒','1/15 秒',0],
  ['骑到西山坡顶，前面马上右转。何时减速？','拐弯时急刹','入弯前减速',1]
 ];
 const tracks=[-8,-3,2],bases=[59,45];
 const info={
  concert:['凌水湖音乐会','sound','每晚 20:00–21:00','凌水湖南岸','湖面有风，岸边有回声。跟着光圈打拍子，16 拍里接住 8 拍。每攒满 24 拍，舞台加演一场烟花。','赴约听歌'],
  climb:['西山爬坡赛','bike','每周五全天','西山生活区','从坡脚到一舍、四舍路口，约 463 米，净爬升 '+ascent+' 米。骑过 11 道计时门，第七门向右转。按完赛用时排名。','前往发车'],
  hunt:['周末看猫','cat','周六和周日','全校园','沿着图鉴中的足迹去校园里散步，找找还没见过的小伙伴。','打开猫咪图鉴'],
  study:['伯川集体自习','book','1 月与 7 月 1–14 日','伯川图书馆','游戏期末周，大家一起坐满伯川。到馆后选座，完成 25 分钟专注，给全服的复习记录添一笔。','去伯川落座'],
  fresh:['新生报到与社团招新','mail','9 月 1–30 日','主楼广场','带上你的红色通知书，签到盖章。逛逛三家社团，答对一道小题就能加入。每场选一家，先练习再决定。','去报到'],
  graduate:['毕业典礼','learn','6 月 1–30 日','主楼广场','在广场边领一套典礼期间穿的学士服，沿花道走到主楼前抛起学士帽。别忘了拍一张毕业照。','领取学士服'],
  snow:['初雪大作战','star','12 月 1–7 日','主楼广场','游戏初雪周，大家一起堆雪人，6 团雪堆成一只。瞄准亮靶得 1 分，击中对面参赛同学得 2 分。左右走动能闪避。','去打雪仗'],
  newyear:['主楼跨年倒计时','clock','12 月 31 日 23:30 至次日 00:15','主楼广场','把新年愿望挂上主楼前的灯牌。北京时间零点，和大家一起看烟花。练习场会把等待缩短到 15 秒。','去许愿'],
  bridge:['连理造桥赛','lab','全年开放','工程力学实验室','一起搭桥，再逐级加载，看看哪座桥能撑到最后。工程力学专题，支持单人设计或最多四人合作。','进入造桥赛']
 };
 const keys=Object.keys(info);
 const secs=()=>performance.now()/1000,pad=n=>String(n).padStart(2,'0');
 const stamp=t=>floor((t+BJ)/DAY)*DAY-BJ, date=t=>new Date((t+BJ)*1000);
 const md=t=>(date(t).getUTCMonth()+1)+' 月 '+date(t).getUTCDate()+' 日';
 const clock=t=>[date(t).getUTCHours(),date(t).getUTCMinutes(),date(t).getUTCSeconds()].map(pad).join(':');
 const dur=t=>t>=3600?floor(t/3600)+' 时 '+floor(t%3600/60)+' 分':pad(floor(t/60))+':'+pad(floor(t%60));
 const raceTime=ms=>floor(ms/60000)+':'+pad(floor(ms/1000)%60)+'.'+String(floor(ms%1000)).padStart(3,'0');
 const lit=t=>[0,1,2,1][floor(t/3)%4];
 const valid=k=>typeof k==='string'&&Object.hasOwn(info,k);
 const number=(v,limit=1e9)=>Number.isSafeInteger(v)&&v>=0&&v<=limit?v:0;
 function slots(t){
  const d=date(t),a=stamp(t),m=d.getUTCMonth()+1,n=d.getUTCDate(),w=d.getUTCDay(),b=a-(n-1)*DAY;
  const list={concert:[a+72000,a+75600]};
  if(w===5)list.climb=[a,a+DAY];
  if(!w||w===6){const start=w?a:a-DAY;list.hunt=[start,start+DAY*2]}
  if((m===1||m===7)&&n<=14)list.study=[b,b+DAY*14];
  if(m===6||m===9)list[m===6?'graduate':'fresh']=[b,b+DAY*30];
  if(m===12&&n<=7)list.snow=[b,b+DAY*7];
  if(m===12&&n===31)list.newyear=[a+DAY-1800,a+DAY+900];
  if(m===1&&n===1)list.newyear=[a-1800,a+900];
  return list;
 }
 function liveAt(t){
  const keys=slots(t);
  for(const k of Object.keys(keys))if(t<keys[k][0]||t>=keys[k][1])delete keys[k];
  return keys;
 }
 // Calendar dates preview a programme. Admission and rewards always use
 // the actual clock, including the first fifteen minutes of 1 January.
 function nextOpening(k,t){
  const day=stamp(t),d=date(t),y=d.getUTCFullYear(),today=slots(t)[k];
  if(today&&today[0]>t)return today[0];
  if(k==='concert')return day+DAY+72000;
  if(k==='climb'||k==='hunt'){
   const n=((k==='climb'?5:6)-d.getUTCDay()+7)%7;
   return day+(n||7)*DAY;
  }
  const starts={study:[[1,1],[7,1]],fresh:[[9,1]],graduate:[[6,1]],snow:[[12,1]],newyear:[[12,31,23,30]]};
  if(starts[k])for(let i=0;i<2;i++)for(const [m,n,h=0,u=0] of starts[k]){
   const a=Date.UTC(y+i,m-1,n,h,u)/1000-BJ;
   if(a>t)return a;
  }
 }
 function scheduleHint(k,t){
  if(k==='bridge'||k==='hunt')return '';
  const span=liveAt(t)[k],preview=day!==stamp(t)?'预览 '+md(day)+'，按当前北京时间参加。':'';
  if(span){
   const remain=Math.ceil(span[1]-t);
   if(remain<=120)return preview+'本场还剩 '+dur(remain)+'，请在结束前完成。';
   const end=date(span[1]);
   return preview+'本场至 '+(end.getUTCHours()||end.getUTCMinutes()?md(span[1])+' '+clock(span[1]).slice(0,5):md(span[1]-1)+' 24:00')+'。';
  }
  const n=nextOpening(k,t),last=slots(t)[k],closed=last&&t>=last[1];
  const year=date(t).getUTCFullYear()!==date(n).getUTCFullYear()?date(n).getUTCFullYear()+' 年 ':'';
  return preview+(closed?'今天这场已结束。':'')+'下次开放于 '+year+md(n)+' '+clock(n).slice(0,5)+'。';
 }
 let offset=0,seen=0,chosen='',day=0,monthOpen=false,pageEpoch='',lastPanel=-10;
 let session=null,hud=null,owner=null;
 function worldSnapshot(){
  const v=net.social();
  return v.enabled&&v.features?.includes('events')&&net.status().online&&Number.isFinite(v.events?.now)?v.events:null;
 }
 function now(){
  const v=worldSnapshot();
  if(!v){seen=0;return Date.now()/1000}
  if(v.now!==seen){seen=v.now;offset=seen-secs()}
  return secs()+offset;
 }
 function memory(){
  if(!profile.extras)profile.extras={};
  if(owner!==profile){
   const old=profile.extras.events,clean={};
   for(const key of keys){
    const val=old?.[key];
    if(!Array.isArray(val)||val.length!==4||!number(val[0],1e11))continue;
    clean[key]=[val[0],number(val[1]),number(val[2]),Number.isInteger(val[3])&&val[3]>=0&&val[3]<4?val[3]:-1];
   }
   profile.extras.events=clean;owner=profile;
  }
  return profile.extras.events;
 }
 const board=k=>worldSnapshot()?.boards?.[k];
 function mineFor(k,start){
  const a=worldSnapshot()?board(k):null,local=memory()[k];
  const arr=a?(a.start===start?a.mine:null):local?.[0]===start?local.slice(1):null;
  return Array.isArray(arr)?[number(arr[0]),number(arr[1]),pickIndex(arr[2],4)?arr[2]:-1]:[0,0,-1];
 }
 function pickIndex(i,max){return Number.isInteger(i)&&i>=0&&i<max}
 function iconButton(cmd,label,icon,val='',cc='ev-icon'){
  return '<button data-act="events-'+cmd+'" data-val="'+esc(val)+'" class="'+cc+'" title="'+esc(label)+'" aria-label="'+esc(label)+'">'+ico(icon,17)+'</button>';
 }
 function ev(cmd,label,icon='',value='',cc='primary small',disabled=false){
  return btn('events-'+cmd,label,icon,cc,value,disabled);
 }
 function calendar(t){
  const d=date(day),first=day-(d.getUTCDate()-1)*DAY,ref=monthOpen?first:day,
   start=ref-(date(ref).getUTCDay()+6)%7*DAY,today=stamp(t),ym=d.getUTCFullYear()+' 年 '+(d.getUTCMonth()+1)+' 月';
  let out='<div class="ev-sheet"><div class="ev-days-head">'+iconButton('step','上一'+(monthOpen?'月':'周'),'left',-1)+
   '<button data-act="events-month" class="ev-month" aria-expanded="'+monthOpen+'">'+ym+ico(monthOpen?'up':'down',14)+'</button>'+
   iconButton('step','下一'+(monthOpen?'月':'周'),'right',1)+
   '<button data-act="events-today" class="ev-today">今天</button><span id="ev-time">北京时间 '+clock(t)+'</span></div><div class="ev-week'+(monthOpen?' ev-full':'')+'">';
  for(const c of '一二三四五六日')out+='<span>'+c+'</span>';
  for(let i=0;i<(monthOpen?42:7);i++){
   const a=start+i*DAY,v=date(a),items=Object.keys(slots(a)),label=md(a)+' '+items.map(k=>info[k][0]).join('、');
   out+='<button class="'+(a===today?'ev-this ':'')+(v.getUTCMonth()!==d.getUTCMonth()?'ev-out ':'')+
    '" title="'+esc(label)+'" aria-label="'+esc(label)+'" aria-pressed="'+(a===day)+'" data-act="events-day" data-val="'+a+'">'+v.getUTCDate()+
    '<i>'+items.map((_,j)=>'<em class="ev-dot-'+j+'"></em>').join('')+'</i></button>';
  }
  return out+'</div></div>';
 }
 function poster(k){
  // One line-drawn elevation, with different skies for each edition.
  const dark=['concert','newyear','snow','study'].includes(k);
  let out='<svg class="ev-print" viewBox="0 0 300 136" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.15"><g opacity=".93">'+
   '<circle cx="212" cy="51" r="35" fill="'+(dark?'#f9dca5':'#ffdfa4')+'" stroke="none"/><path d="M2 104 Q73 23 167 82 T312 48 L313 133H0Z" fill="#163f48" stroke="none" opacity=".73"/>';
  for(let i=0;i<27;i++){
   const x=(37*i+6)%298,y=(i*19%57)+8;
   if(dark)out+='<circle cx="'+x+'" cy="'+y+'" r="'+(i%4?.72:1.27)+'" fill="currentColor" stroke="none"/>';
   if(i%4)out+='<path d="M'+x+' 119v-'+(14+i%7)+'l-4 3 4-20 4 20-4-3" opacity=".72"/>';
  }
  if(k==='concert'){
   out+='<path d="M39 122L43 90h168l3 32M30 90Q126 87 128 52Q131 87 224 90L203 96H47Z" fill="#153a44"/><path d="M82 81Q129 74 128 51Q129 74 171 81M128 54v-6M30 92h194M36 121h182M90 96v24m12-24v24m51-24v24m12-24v24"/>';
   for(let i=0;i<5;i++)out+='<path d="M'+(13+17*i)+' '+(122+3*i)+'h152m8 0h37"/>';
   out+='<path d="M249 74v-38l25-6v34m-25-20 25-6"/><ellipse cx="244" cy="74" rx="5.5" ry="3.7" fill="currentColor"/><ellipse cx="269" cy="64" rx="5.5" ry="3.7" fill="currentColor"/>';
  }else{
   out+='<path d="M45 126V74H112V58H133V46H156V58H177V74H246V126Z" fill="#163b46"/><path d="M39 75h73m-5-16h74m-4 16h74M133 47l11-18 12 18M144 28V18l14 3-14 3M120 67v56m48-56v56M43 125h202M106 129h78M98 133h94"/>';
   for(let j=0;j<3;j++)for(let i=0;i<15;i++){
    const x=i*13+51,y=j*13+82;
    out+='<rect x="'+x+'" y="'+y+'" width="5" height="9" fill="currentColor" opacity="'+((i+j)%3?'.25':'.92')+'"/>';
   }
  }
  return out+'</g></svg>';
 }
 function scoreText(k,score,aux=0,n=-1){
  if(k==='climb')return score?raceTime(score):'还未完赛';
  if(k==='concert')return score+' 拍';
  if(k==='snow')return score+' 分';
  if(k==='fresh')return clubs[n]||(aux?'已报到':'待报到');
  if(k==='graduate')return score?'已抛帽':aux?'待抛帽':'待领学士服';
  return wishes[n]||'待许愿';
 }
 function progress(k,t){
  if(k==='bridge'||k==='hunt')return '';
  if(k==='study'){
   const a=net.social().study;
   return '<div class="ev-stats"><b>伯川阅览室</b><span>'+(!a?'单人也能专注自习':number(a.busy?.read?.length)+' 人在座 · 考试周已完成 '+number(a.exam?.completed)+' 次')+'</span></div>';
  }
  const a=worldSnapshot(),p=board(k),b=memory()[k],current=liveAt(t)[k];
  if(!a&&(!b||!b[0]))return '<p class="ev-fine">单人记录保存在本机。加入同一主世界后，可以和同学一起参加。</p>';
  const start=p?.start||(!a&&b?.[0]);
  if(!start)return '<p class="ev-fine">全服还没有这项活动的记录。</p>';
  const mine=mineFor(k,start),past=start!==current?.[0];
  const label=(a?'全服':'单人')+(past?'上次记录':'本场进度');
  const dateLabel=(date(start).getUTCFullYear()!==date(t).getUTCFullYear()?date(start).getUTCFullYear()+' 年 ':'')+md(start);
  let out='<div class="ev-stats"><b>'+label+'</b><span>'+dateLabel+'　'+(p?number(p.players)+' 人':'我的记录')+'</span></div>';
  if(p&&k!=='climb'){
   const total=number(p.score),aux=number(p.aux),s=['fresh','newyear'].includes(k)?(k==='fresh'?clubs:wishes):[];
   const summary=k==='concert'?'一起接住 '+total+' 拍 · 加演 '+floor(total/24)+' 次':
    k==='snow'?'合力堆好 '+floor(aux/6)+' 只 · 红队 '+number(p.teams?.[0])+' : '+number(p.teams?.[1])+' 蓝队':k==='graduate'?'已有 '+aux+' 人领取学士服，'+total+' 人抛帽':
    s.map((v,i)=>v+' '+number(p.teams?.[i])).join('　');
   out+='<p class="ev-summary">'+summary+'</p>';
  }
  if(mine[0]||mine[1]||mine[2]>=0)out+='<div class="ev-mine"><span>'+ico(info[k][1],16)+' 我的记录</span><b>'+
   scoreText(k,...mine)+(k==='concert'?' · 单场最佳 '+mine[1]+' 拍':k==='snow'?' · 贡献 '+mine[1]+' 团雪':'')+'</b></div>';
  if(p&&Array.isArray(p.top)){
   out+='<div class="ev-rank">'+p.top.slice(0,5).map((r,i)=>'<div><span><i>'+(i+1)+'</i>'+esc(String(r?.[0]||'匿名同学').slice(0,20))+
    (r?.[2]?' · 我':'')+'</span><b>'+scoreText(k,number(r?.[1]))+'</b></div>').join('')+'</div>';
   if(!p.top.length)out+='<p class="ev-fine">还没有人上榜。</p>';
  }
  return out;
 }
 function menu(t,active){
  const schedule=slots(day),all=[...new Set([...Object.keys(schedule),...keys])];
  return '<div class="ev-nav"><p>'+md(day)+' · '+Object.keys(schedule).length+' 场活动</p>'+all.map((k,i)=>{
   const selected=schedule[k],present=day===stamp(t)&&active[k];
   const title=info[k][0],label=k==='fresh'?'报到与招新':k==='newyear'?'跨年倒计时':title;
   const tag=present?'进行中':k==='bridge'?'常驻':selected?(t>=selected[1]?'已结束':k==='concert'?'20:00':k==='newyear'?'跨年':'全天'):'';
   return (i===Object.keys(schedule).length?'<p>更多活动</p>':'')+'<button data-act="events-select" data-val="'+k+
    '" title="'+title+'" aria-pressed="'+(k===chosen)+'">'+ico(info[k][1],18)+'<span>'+label+'</span>'+(tag?'<small class="'+(present?'ev-live':'')+'">'+tag+'</small>':'')+'</button>';
  }).join('')+'</div>';
 }
 function page(){
  const t=now(),active=liveAt(t),a=worldSnapshot();
  if(!day)day=stamp(t);
  if(!chosen)chosen=session?.key||Object.keys(active).filter(k=>k!=='hunt').at(-1)||'concert';
  const k=chosen,[title,icon,time,place,desc,call]=info[k],live=active[k],same=session?.key===k;
  const other=k==='study'||k==='bridge'||k==='hunt',saved=profile.moments.includes(k);
  const again=live&&!other?mineFor(k,live[0]):null;
  const callNow=k==='graduate'&&again?.[1]?'再去毕业花道':k==='newyear'&&again?.[0]?'再看跨年夜':
    k==='fresh'&&again?.[1]?'回招新现场':call;
  let buttons='';
  if(same)buttons+=ev('resume','继续活动','play',k,'primary')+ev('exit','结束活动','x',k,'hollow small');
  else{
   if(other||live)buttons+=ev('join',callNow,icon,k,'primary');
   if(!other)buttons+=ev('try',k==='newyear'?'体验倒计时':live?'单人练习':'进入练习场','play',k,live?'hollow small':'primary');

  }
  const status=same?(session.personal?'个人典礼':session.practice?'练习进行中':'已在现场'):live?'正在举行':k==='bridge'?'常驻活动':k==='study'?'日常自习':k==='hunt'?'校园猫咪图鉴':'全年可练习';
  const label=a?'全服同步':'单人校历';
  pageEpoch=stamp(t)+'|'+Object.keys(active).join()+'|'+label;
  return '<section class="ev-panel">'+sectionTop('凌水校历　/　'+label,'校园活动',btn('page',a?'联机大厅':'加入主世界','people','minor small','online'))+
   calendar(t)+'<div class="ev-body">'+menu(t,active)+'<article><header class="ev-hero ev-theme-'+k+'">'+poster(k)+
   '<div><small>'+ico(icon,16)+status+'</small><h3>'+title+'</h3><span>'+place+'</span></div></header>'+
   '<div class="ev-current">'+ico('calendar',16)+time+(saved?'<span>'+ico('check',15)+' 已留念</span>':'')+'</div><p class="ev-desc">'+desc+'</p>'+
   '<p class="ev-fine" id="ev-when">'+scheduleHint(k,t)+'</p>'+
   '<div class="row wrap ev-cta">'+buttons+'</div>'+
   (!other?'<p class="ev-fine">'+(live?'本场记录计入'+(a?'同一房主的全服榜。':'本机存档。'):'')+
   (!saved?'首次正式完成可领 12 纪念券。':'')+'练习不计榜单与活动奖励。</p>':'')+
   '<div id="ev-board">'+progress(k,t)+'</div></article></div></section>';
 }
 function mount(){lastPanel=-10}
 function unmount(){lastPanel=-10}
 function refreshPage(reset=false){
  if(reset){day=stamp(now());chosen=session?.key||'';monthOpen=false}
  if(panelKey==='events')openPage('events',{keep:true});
 }
 function panelTick(u){
  if(panelKey!=='events'||u-lastPanel<.48)return;
  lastPanel=u;
  const t=now(),epoch=stamp(t)+'|'+Object.keys(liveAt(t)).join()+'|'+(worldSnapshot()?'全服同步':'单人校历');
  if(pageEpoch!==epoch){
   if(day===Number(pageEpoch.split('|')[0]))day=stamp(t);
   refreshPage();return
  }
  const timer=dom('ev-time'),board=dom('ev-board'),when=dom('ev-when');
  if(timer)timer.textContent='北京时间 '+clock(t);
  if(when)when.textContent=scheduleHint(chosen,t);
  if(board){
   const text=progress(chosen,t);
   if(board.innerHTML!==text)board.innerHTML=text;
  }
 }

 // Event sessions leave the walking controls, camera and multiplayer actors active.
 const distance=(x,z)=>hypot(walker.x-x,walker.z-z);
 const at=(x,z,r)=>!indoor&&!walker.fly&&distance(x,z)<=r;
 const home={concert:[-335.1,-229.8,-341.1,-246.8,.054],climb:[-225,-29,-272,-29,-.038],
  fresh:[-4.9,64,-8.5,61,-.05],graduate:[-4.9,64,-8.5,61,-.05],
  snow:[-3,59,-3,45,-.048],newyear:[-3,63,-3,38,.246]};
 function initialize(){
  if(hud)return;
  hud=document.createElement('aside');hud.id='ev-hud';hud.hidden=true;
  hud.setAttribute('aria-label','校园活动');document.body.append(hud);
 }
 // A festival borrows the landscape. Only the settings explicitly edited
 // by the player should cross from that scene into a save or the next walk.
 function outsideSky(){
  const s=session;
  if(!s?.atmosphere)return null;
  const a={period:s.period,season:s.season,...s.atmosphere};
  const current=campusWeather.capture();
  if(s.manualSky){a.weather=current.weather;a.weatherPhase=current.weatherPhase}
  if(s.manualClock){a.period=period;a.skyTime=current.skyTime;a.skyHour=current.skyHour}
  if(s.manualSeason){a.season=season;a.autoSeason=current.autoSeason}
  return a
 }
 // Release a temporary setting before editing it. Enabling automatic
 // daylight at a midnight event must resume the player's own clock.
 function beginSkyEdit(key,rotate=false){
  const s=session;
  if(!s?.atmosphere)return;
  const a=campusWeather.capture(),before=s.atmosphere;
  if(key==='sky'&&!s.manualSky){
   a.weather=before.weather;a.weatherPhase=before.weatherPhase;s.manualSky=true
  }
  const releaseTime=!s.manualClock&&(key==='period'||key==='solar'||key==='cycleSeasons'&&rotate);
  const releaseSeason=!s.manualSeason&&(key==='season'||key==='cycleSeasons');
  if(releaseSeason){
   season=s.season;a.autoSeason=before.autoSeason;s.manualSeason=true
  }
  if(releaseTime){
   a.skyTime=before.skyTime;a.skyHour=before.skyHour;s.manualClock=true;
   setLighting(s.period,s.sunSlot)
  }else if(releaseSeason)setLighting(period,sunSlot);
  campusWeather.restore(a)
 }
 // Disconnecting during an activity changes its return sky, not the show.
 function setOutsideSky({season,period,sunSlot,...sky}){
  const s=session;
  s.season=season;s.period=period;s.sunSlot=sunSlot;s.atmosphere=sky;
  s.manualSeason=s.manualClock=s.manualSky=false
 }
 function restoreClock(clock){
  const s=session;
  if(!s?.atmosphere)return false;
  s.period=clock.period;s.sunSlot=0;s.manualClock=false;
  s.atmosphere.skyTime=clock.skyTime;s.atmosphere.skyHour=clock.skyHour;
  return true
 }
 function cancel(reason=''){
  const s=session;if(!s)return;
  const sky=outsideSky();
  session=null;
  if(s.shared&&s.ready)net.act('events',{op:'leave',key:s.key,joined:s.joined});
  if(s.key==='concert')playConcert(false);
  if(s.key==='climb')sprintLock=false;
  if(sky){
   season=sky.season;setLighting(sky.period,s.manualClock?0:s.sunSlot);
   campusWeather.restore(sky);
   mirrorTime=-100;queueDraw()
  }
  if(s.third!=null&&walker.third===s.newThird)walker.third=s.third;
  if(s.art)s.art.dispose();
  if(hud){hud.hidden=true;hud.innerHTML='';hud.className=''}
  if(reason!=='travel'&&activeScene==='walk')updateHUD(true);
  if(sky||(!s.practice&&s.done))saveProgress();
 }
 function expired(s,t=now()){
  if(s.practice||t>=s.begin&&t<s.end)return false;
  if(s===session){
   const title=info[s.key][0];
   cancel();
   toast('「'+title+'」已过活动时间，已有记录会保留。校历中可继续练习。','calendar',4600);
   refreshPage();
  }
  return true;
 }
 function pose(q){
  const s=session;if(!s||indoor)return;
  if(s.ready&&s.shared&&!s.error&&!mode)q.activity=info[s.key][0];
  if(s.key==='graduate'&&s.mine[1]){
   q.costume='graduate';
   q.hatAway=secs()<s.celebrate+CAP_TIME;
   q.look=((q.look||0)&~(31<<13))|(3<<13)|(1<<16);
   if(secs()<s.celebrate+6&&!walker.bike&&!walker.fly&&walker.speed<.2&&!mode){
    q.action='cheer';q.yaw=atan2(camera.position.x-q.x,camera.position.z-q.z);
   }
  }else if(s.key==='fresh'&&!s.mine[1]&&!walker.fly&&!walker.bike)q.costume='fresh';
  if(!mode&&!walker.bike&&!walker.fly&&s.cheer>secs())q.action='cheer';
 }
 function setNote(s,text,life=2.2){s.note=text;s.until=secs()+life;s.nextDraw=0}
 function reward(s){
  if((!s.practice||s.personal)&&collect('moments',s.key)){
    giftCoupons(12);toast('首次完成「'+info[s.key][0]+'」　+12 纪念券','star',3500);
  }
 }
 function complete(s,message){
  if(!s.done){
   s.done=true;reward(s);
   soundCue('win');
  }
  setNote(s,message,3.6);
 }
 function remember(s){
  if(!s.shared&&!s.practice){memory()[s.key]=[s.begin,...s.mine];saveProgress()}
 }
 function viewSession(s){
  const k=s.key;
  if(k==='climb'||k==='graduate'||k==='fresh'){
   s.third=walker.third;s.newThird=true;walker.third=true;
  }
  if(k==='snow'||k==='newyear'||k==='concert'){
   if(campusWeather.previewing)campusWeather.resume();
   s.atmosphere=campusWeather.capture();
   if(k!=='concert')season=3;
   setLighting(k==='snow'?0:3);campusWeather.restore();
  }
  if(k==='climb'){
   walker.bike=true;walker.facing=PI-walker.yaw;
   s.guide=true;s.next=1;s.prev=[walker.x,walker.z];
   releaseMotion();
  }
 }
 function ready(s,r={}){
  if(s!==session)return;
  s.ready=true;s.busy=false;s.u=secs();
  if(Array.isArray(r.mine))s.mine=mineForReply(r.mine);
  // Also cover an acknowledged result whose reply arrived after the local
  // player had closed the event. A saved award cannot grant a second coupon.
  if(!s.practice&&!profile.moments.includes(s.key)){
   const [score,aux]=s.mine;
   if(s.key==='concert'?aux>=8:s.key==='snow'?score>0&&aux>=3:score>0)reward(s);
  }
  if(s.key==='climb'){s.go=s.u+3;s.last=s.u}
  if(s.key==='concert'){
   s.hits=0;s.tap=-1;s.combo=0;s.peak=0;s.pulse=-1;s.startMusic=s.u;
   playConcert(true);
  }
  if(s.key==='newyear'){
   s.midnight=s.practice?now()+15:s.begin+1800;
   s.year=date(s.practice?Date.UTC(date(now()).getUTCFullYear()+1,0,1)/1000:s.midnight).getUTCFullYear();
   s.done=!!s.mine[0];
   s.rang=now()>=s.midnight;
   if(s.rang&&now()>=s.midnight+75){
    s.burst=s.u;setNote(s,'零点烟花回放 · 新年快乐！',3.5);
   }
  }
  if(s.key==='snow'){
   s.team=pickIndex(s.mine[2],2)?s.mine[2]:0;
   s.mine[2]=s.team;s.localHits=0;s.localRoll=0;
   if(s.team===1)placeWalker(-3,45,PI,-.048);
   s.lastShot=s.u-.5;
  }
  if((s.key==='graduate'||s.key==='fresh')&&s.mine[1]){
   const grad=s.key==='graduate';
   s.done=!!s.mine[0];
   if(s.done){
    const x=grad?-3:tracks[s.mine[2]]??-3;
    placeWalker(x,45,0,.045);
    setNote(s,grad?'欢迎回来！再抛一次帽子吧。':'已经报到，欢迎回社团留影。',3);
   }else{
    walker.orbit=null;walker.yaw=atan2(-3-walker.x,walker.z-45);walker.pitch=.025;
    setNote(s,grad?'学士服已穿好，继续走到花道尽头。':'报到完成，走近摊位继续选社团。',3);
   }
  }
  s.art=stage(s);
  if(s.key!=='climb'&&!passable(walker.x,walker.z,.32)){
   placeWalker(walker.x,walker.z,walker.yaw,walker.pitch);
  }
  updateHUD(true);display(s,true);
 }
 function mineForReply(a){return [number(a[0]),number(a[1]),pickIndex(a[2],4)?a[2]:-1]}
 async function register(s){
  if(s!==session||s.busy)return;
  s.busy=true;
  const sent=secs();
  const r=await net.act('events',{op:'start',key:s.key});
  // The player may have closed the event while the start request was in
  // flight. Withdraw only that registration, even after a quick restart.
  if(s!==session){
   if(r.ok)net.act('events',{op:'leave',key:s.key,joined:r.now});
   return;
  }
  s.busy=false;
  if(r.ok){
   s.joined=r.now;
   ready(s,r);
   if(s.key==='climb'&&Number.isFinite(r.go)&&Number.isFinite(r.now)){
    s.go=(sent+s.u)/2+clamp(r.go-r.now,2.8,3.2);
   }
  }else if((r.retry||s.attempt<2)&&s.attempt++<7){
   s.tryAt=secs()+.47;setNote(s,r.message||'等待同步…');
  }else fail(s,r.message||'未能加入本场活动');
 }
 function fail(s,text){
  if(session!==s)return;
  s.error=text;s.busy=false;
  if(s.key==='climb'){releaseMotion();sprintLock=false}
  if(s.key==='concert')playConcert(false);
  display(s,true);
 }
 function pinToStart(){
  const p=walker;
  [p.x,p.z]=gates[0];p.floor=p.y=floorAt(p.x,p.z);
  p.speed=p.vx=p.vz=0;
 }
 function begin(k,practice,personal=false){
  if(!valid(k))return;
  if(k==='hunt'){cancel();openPage('cats');return}
  if(k==='study'){cancel();enterRoom('read','bo',true);openPage('focus');return}
  if(k==='bridge'){cancel();openPage('bridgegame');return}
  const t=now(),span=liveAt(t)[k];
  if(!practice&&!span){toast('当前未开放，可以先练习。','clock');refreshPage();return}
  cancel();
  moveTo(k==='concert'?'lake':k==='climb'?'xi':'main');
  const [x,z,tx,tz,pitch]=home[k];
  placeWalker(x,z,atan2(tx-x,z-tz),pitch);
  chosen=k;day=stamp(t);
  const s=session={
   key:k,practice,personal,shared:!practice&&!!worldSnapshot(),begin:span?.[0]||t,end:practice?Infinity:span[1],
   mine:practice?[0,0,-1]:mineFor(k,span[0]),period,season,sunSlot,ready:false,done:false,busy:false,
   error:'',note:'',until:0,seq:'',attempt:0,tryAt:secs()+.42,nextDraw:0,celebrate:-1e6,burst:-1e6
  };
  viewSession(s);initialize();
  if(s.shared)display(s,true);else ready(s);
 }
 async function submit(s,op,fields={},offline=()=>({})){
  if(s!==session||s.busy||s.error||expired(s))return null;
  let r;
  if(s.shared){
   s.busy=true;
   r=await net.act('events',{op,key:s.key,joined:s.joined,...fields});
   if(session!==s)return null;
   s.busy=false;
   if(!r.ok){
    if(r.expired)fail(s,r.message||'本场活动已结束');
    else if(!r.retry)setNote(s,r.message||'请再试一次');
    if(r.retry&&op==='finish')return r;
    return null;
   }
  }else r={ok:true,...offline()};
  if(Array.isArray(r.mine))s.mine=mineForReply(r.mine);
  remember(s);
  return r;
 }
 function crew(s){
  const p=s.shared?board(s.key):null;
  return p?.start===s.begin?p:null;
 }
 function sum(s,i=0){
  const p=crew(s);return max(s.mine[i],number(i===0?p?.score:p?.aux));
 }
 async function beat(s){
  const u=secs(),delta=u-s.startMusic-4*BEAT,i=round(delta/(2*BEAT)),err=abs(delta-2*BEAT*i);
  if(s.tap===i||s.busy||s.finished)return;
  if(i<0||i>=16||err>.236){
   s.combo=0;setNote(s,delta<0?'等光圈合拢再拍':'差一点，再等下一拍',.68);return;
  }
  const r=await submit(s,'tap',{i},()=>({mine:[s.mine[0]+1,max(s.mine[1],s.hits+1),-1],hits:s.hits+1}));
  if(!r||session!==s)return;
  s.combo=i===s.tap+1?s.combo+1:1;s.tap=i;s.peak=max(s.peak,s.combo);
  s.hits=number(r.hits,16);s.pulse=u;s.cheer=u+.45;
  setNote(s,(err<.089?'正中节拍':'接住了')+(s.combo>1?' · '+s.combo+' 连击':''),.85);
  soundCue('pop');
  if(s.hits===8)complete(s,'湖畔有回声 · 接住 8 拍！');
 }
 function concertTick(s,t,u){
  const age=u-s.startMusic,beat=(age-4*BEAT)/(2*BEAT);
  s.beat=beat;
  const count=floor(sum(s)/24);
  if(s.lastChorus!=null&&count>s.lastChorus)s.burst=u;
  s.lastChorus=count;
  if(beat>15.67&&!s.finished&&!s.busy){
   s.finished=true;s.nextDraw=0;
   if(s.hits>=8)s.burst=u;
  }
 }
 async function collectAtDesk(s){
  if(!at(-8.5,61,5.1)){setNote(s,'再靠近一点报到台');return}
  if(!await submit(s,'collect',{},()=>({mine:[0,1,-1]}))||s!==session)return;
  soundCue('stamp');setNote(s,s.key==='fresh'?'报到成功，选一家社团吧！':'学士服已穿好，到花道尽头抛帽吧！',3);
  walker.orbit=null;walker.yaw=atan2(-3-walker.x,walker.z-45);walker.pitch=.025;
 }
 function nearestClub(){
  let k=0;for(let i=1;i<3;i++)if(distance(tracks[i],45)<distance(tracks[k],45))k=i;
  return k;
 }
 async function joinClub(s,a){
  const i=nearestClub();
  if(s.mine[0]||!s.mine[1]||!at(tracks[i],45,3.05)||!pickIndex(a,2))return;
  if(a!==questions[i][3]){setNote(s,'再想想，换个答案试试');return}
  if(!await submit(s,'club',{i,answer:a},()=>({mine:[1,1,i]}))||s!==session)return;
  s.burst=secs();s.cheer=secs()+2;
  complete(s,'欢迎加入'+clubs[i]+'！');
 }
 async function toss(s){
  if(!at(-3,45,4.1)){setNote(s,'请走到花道尽头');return}
  if(!s.mine[0]&&!await submit(s,'toss',{},()=>({mine:[1,1,-1]})))return;
  if(s!==session)return;
  releaseMotion();walker.orbit=null;walker.yaw=0;walker.pitch=.363;walker.third=true;
  s.celebrate=secs();s.burst=secs();
  complete(s,'毕业快乐！给这一刻留张照片吧。');
 }
 async function snow(s,i){
  const u=secs(),t=now(),team=s.team;
  if(u-s.lastShot<.84||s.busy)return;
  if(!at(-3,bases[team],7.8)){setNote(s,'回到己方阵地再出手');return}
  s.lastShot=u;
  if(i<0){
   const r=await submit(s,'roll',{},()=>({mine:[s.mine[0],s.mine[1]+1,team]}));
   if(!r||s!==session)return;
   s.localRoll++;s.art?.roll?.();soundCue('land');
   setNote(s,'雪球 +1　·　'+s.mine[1]+' 团雪');
  }else{
   if(!pickIndex(i,3))return;
   const target=team===0?i:2-i,hit=+(target===lit(t)||target===lit(t-.4));
   const r=await submit(s,'throw',{i:target},()=>({hit,mine:[s.mine[0]+hit,s.mine[1],team]}));
   if(!r||s!==session)return;
   s.art?.ball?.(team,target,true);s.cheer=u+.6;s.localHits+=number(r.hit,2);
   soundCue('pop');setNote(s,['擦肩而过','命中雪靶 · +1','击中对手 · +2'][r.hit]||'再试一次',1.05);
  }
  if(s.mine[0]>0&&s.mine[1]>=3&&!s.done)complete(s,'初雪战报 · 雪人有你的一份！');
 }
 async function wish(s,i){
  if(!pickIndex(i,4)||s.mine[0])return;
  if(!await submit(s,'wish',{i},()=>({mine:[1,0,i]}))||s!==session)return;
  s.cheer=secs()+1.5;s.burst=secs();
  complete(s,'心愿已点亮 · '+wishes[i]);
 }
 function onEvent(e){
  // Take the clock sample on receipt even while the book is closed.
  if(e?.topic==='social'&&e.type==='update'){now();return}
  const s=session;
  if(s?.shared&&s.ready&&s.key==='snow'&&e?.topic==='events'&&e.type==='ball'&&
     pickIndex(e.team,2)&&pickIndex(e.lane,3)){
   s.art?.ball?.(e.team,e.lane,false);
   if(e.hit){
    s.frost=secs()+.58;
    setNote(s,'被雪球击中！向左右闪避',1.65);
   }
  }
 }
 function onStatus(status){
  const s=session;
  if(s?.shared&&status&&!status.online&&!s.error)fail(s,'连接已断开。重新加入后可继续，练习无需联机。');
 }
 // The finish is committed only after the host saw the ordered checkpoints.
 async function finishRace(s){
  if(s.busy)return;
  const r=await submit(s,'finish',{},()=>({time:s.time,mine:[min(s.mine[0]||s.time,s.time),s.mine[1]+1,-1]}));
  if(session!==s)return;
  if(r?.ok){
   s.finished=true;s.time=number(r.time)||s.time;
   s.burst=secs();
   complete(s,'冲线！ '+raceTime(s.time));
  }else if(r?.retry&&secs()<s.finishAt+3.5)s.retryAt=secs()+.32;
  else fail(s,s.note||'未通过计时门校验，请重新发车。');
 }
 function pathGap(x,z,i){
  const a=gates[i-1],b=gates[i],dx=b[0]-a[0],dz=b[1]-a[1];
  const d=hypot(dx,dz),k=clamp(((x-a[0])*dx+(z-a[1])*dz)/(d*d),0,1);
  return {gap:hypot(x-a[0]-dx*k,z-a[1]-dz*k),x:a[0]+dx*k,z:a[1]+dz*k,remain:d*(1-k)};
 }
 function guide(s,dt){
  // Short look-ahead on the measured centre line. Players still pedal, brake
  // and steer. Any manual steering immediately takes precedence.
  if(!s.guide||abs(stick.x)>.12||held('KeyA','KeyD','ArrowLeft','ArrowRight'))return;
  const i=s.next,p=walker,b=gates[i],ahead=clamp(2.8+p.speed*.71,4,11);
  let {x,z,remain}=pathGap(p.x,p.z,i),k=min(1,ahead/max(.01,remain));
  x+=(b[0]-x)*k;z+=(b[1]-z)*k;
  if(remain<ahead&&i+1<gates.length){
   const c=gates[i+1],v=(ahead-remain)/hypot(c[0]-b[0],c[1]-b[1]);
   x+=(c[0]-b[0])*v;z+=(c[1]-b[1])*v;
  }
  const yaw=travelYaw(p),a=nearAng(yaw,atan2(x-p.x,p.z-z));
  p.yaw+=clamp((a-yaw)*(1-exp(-dt*8.4)),-dt*1.84,dt*1.84);
 }
 function raceTick(s,u,dt){
  if(s.finished)return;
  const p=walker,previousStep=s.interval||dt;
  s.interval=dt;
  if(s.time){
   if(!s.busy&&u>=s.retryAt)finishRace(s);
   return;
  }
  if(!p.bike||indoor||p.fly||u-s.go>300)return fail(s,'请全程骑车，五分钟内冲线。');
  if(u<s.go){
   pinToStart();guide(s,dt);
   s.last=u;return;
  }
  const moved=distance(...s.prev),gap=pathGap(p.x,p.z,s.next).gap;
  // sceneStep ticks plugins before movement. Use the previous step as well,
  // so a single long frame followed by a short one doesn't cancel a legal ride.
  if(moved>max(.9,17.2*max(previousStep,dt,u-s.last)+.56)||gap>9.1)
   return fail(s,'偏离赛道，或骑行中途更换了位置。');
  s.prev=[p.x,p.z];s.last=u;
  const b=gates[s.next],final=s.next===gates.length-1;
  if(distance(b[0],b[1])<=(final?3.5:7.5)){
   if(final){
    s.time=round((u-s.go)*1000);s.finishAt=u;s.retryAt=u;
    sprintLock=false;releaseMotion();finishRace(s);return;
   }
   s.next++;soundCue('bell');s.nextDraw=0;
  }
  guide(s,dt);
 }

 // Temporary crowd-safe scenery. Small repeated parts are instanced within
 // each moving subassembly. No scene geometry survives a finished session.
 function stage(s){
  const root=new T.Group(),shapes=new Map(),mats=new Map(),parts=new Map(),updates=[],artists=[];
  // Temporary props participate in normal walking and bike collision checks.
  // Keep exact references so clearing a scene never removes a campus object.
  const temporary=new Set();
  function block(x,z,w,d,a=0){
   temporary.add(markPoly(solids,rectAt(x,z,w,d,a)));
  }
  function clearProps(){
   if(!temporary.size)return;
   const release=list=>{
    for(let i=list.length-1;i>=0;i--)if(temporary.has(list[i]))list.splice(i,1);
   };
   release(solids.items);
   for(const [key,list] of solids.hash){
    release(list);
    if(!list.length)solids.hash.delete(key);
   }
   temporary.clear();
  }
  root.name='凌水活动 · '+info[s.key][0];scene.add(root);
  const gold='#ffc564',red='#c94338',blue='#173f59',cream='#fff3cf',pine='#125761',ink='#12283e';
  const W=V3(0,1,0),temp=new T.Object3D();
  function group(parent,x=0,y=0,z=0,a=0){
   const g=new T.Group();g.position.set(x,y,z);g.rotation.y=a;parent.add(g);return g;
  }
  function base(x,z,a=0){return group(root,x,floorAt(x,z)+.04,z,a)}
  function material(c){
   if(typeof c!=='string')return c;
   if(!mats.has(c))mats.set(c,c.startsWith('!')?new T.MeshBasicMaterial({color:c.slice(1),toneMapped:false}):
      new T.MeshLambertMaterial({color:c}));
   return mats.get(c);
  }
  function shape(k){
   if(!shapes.has(k))shapes.set(k,k==='box'?new T.BoxGeometry():k==='ball'?new T.SphereGeometry(1,18,12):
    k==='ring'?new T.TorusGeometry(1,.059,7,32):new T.CylinderGeometry(k==='cone'?.02:1,1,1,16));
   return shapes.get(k);
  }
  function part(g,kind,c,x,y,z,w,h,d,angle=0,tilt=0){
   temp.position.set(x,y,z);temp.scale.set(w,h,d);
   if(angle?.isQuaternion)temp.quaternion.copy(angle);else temp.rotation.set(tilt,0,angle);
   temp.updateMatrix();
   let byMat=parts.get(g);
   if(!byMat)parts.set(g,byMat=new Map());
   let byKind=byMat.get(c);
   if(!byKind)byMat.set(c,byKind={});
   (byKind[kind]??=[]).push(temp.matrix.clone());
  }
  const box=(g,c,x,y,z,w,h,d,a=0,t=0)=>part(g,'box',c,x,y,z,w,h,d,a,t);
  const orb=(g,c,x,y,z,w,h=w,d=w)=>part(g,'ball',c,x,y,z,w,h,d);
  const cyl=(g,c,x,y,z,r,h,a=0,t=0)=>part(g,'cyl',c,x,y,z,r,h,r,a,t);
  function pole(g,c,a,b,r){
   const v=V3(...b).sub(V3(...a)),d=v.length(),p=V3(...a).lerp(V3(...b),.5);
   cyl(g,c,p.x,p.y,p.z,r,d,new T.Quaternion().setFromUnitVectors(W,v.normalize()));
  }
  function ring(g,c,x,y,z,r,t=0){part(g,'ring',c,x,y,z,r,r,r,0,t)}
  function sign(g,x,y,z,w,h,text,bg=blue,fg=cream,lit=false,size=1){
   const cv=makeCanvas(w/h>4?1024:640,clamp(round((w/h>4?1024:640)*h/w),72,720)),ctx=cv.getContext('2d');
   const tx=new T.CanvasTexture(cv);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;
   const m=new T.MeshBasicMaterial({map:tx,transparent:!bg,side:T.DoubleSide,toneMapped:false});
   const o=new T.Mesh(new T.PlaneGeometry(w,h),m);g.add(o);o.position.set(x,y,z);
   let prev=null;
   function write(v){
    if(prev===v)return;
    prev=v;
    const W=cv.width,H=cv.height;
    ctx.clearRect(0,0,W,H);
    if(bg){
     ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
     ctx.strokeStyle=fg;ctx.globalAlpha=.59;ctx.lineWidth=max(1.6,H*.014);
     ctx.strokeRect(H*.049,H*.049,W-H*.098,H*.902);ctx.globalAlpha=1;
    }
    ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle';ctx.shadowColor=fg;ctx.shadowBlur=lit?H*.085:0;
    ctx.font='bold '+round(min(H*.66,W/(String(v).length+.15))*size)+'px "Noto Sans CJK SC","Microsoft YaHei",sans-serif';
    ctx.fillText(v,W/2,H*.493,W*.936);ctx.shadowBlur=0;tx.needsUpdate=true;
   }
   write(text);return write;
  }
  function flush(){
   for(const [g,a] of parts)for(const [c,b] of a)for(const [k,matrices] of Object.entries(b)){
    const mesh=new T.InstancedMesh(shape(k),material(c),matrices.length);
    matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.computeBoundingSphere();g.add(mesh);
   }
   parts.clear();
  }
  function dispose(){
   scene.remove(root);
   clearProps();
   // Actor materials and geometry are shared with the rest of the campus.
   // Detach them before disposing of lights, signs and instruments.
   for(const actor of artists){actor.mesh.removeFromParent();actor.dispose()}
   artists.length=0;
   const assets=new Set([...mats.values(),...shapes.values()]);
   root.traverse(o=>{
    if(o.geometry)assets.add(o.geometry);
    if(o.material){assets.add(o.material);if(o.material.map)assets.add(o.material.map)}
    if(o.isInstancedMesh)assets.add(o);
   });
   for(const obj of assets)obj.dispose();
   updates.length=0;
  }
  const tick=(t,u)=>{for(const fn of updates)fn(t,u)};
  const out={dispose,tick};
  function sparkle(x,y,z,r=8,festival=false){
   const still=reduceMotion(),N=still?30:festival?339:186,tail=festival&&!still?7:1;
   const rng=randomSeed(1107),pts=new Float32Array(N*tail*3),cols=new Float32Array(N*tail*3);
   const geometry=new T.BufferGeometry();
   geometry.setAttribute('position',new T.BufferAttribute(pts,3).setUsage(T.DynamicDrawUsage));
   geometry.setAttribute('color',new T.BufferAttribute(cols,3));
   const tex=makeCanvas(48),c=tex.getContext('2d'),a=c.createRadialGradient(24,24,2,24,24,24);
   a.addColorStop(0,'#fff');a.addColorStop(.4,'#ffffffd8');a.addColorStop(1,'#ffffff00');c.fillStyle=a;c.fillRect(0,0,48,48);
   const mat=new T.PointsMaterial({map:new T.CanvasTexture(tex),vertexColors:true,transparent:true,size:r*(festival?.074:.054),
    depthWrite:false,blending:festival?T.AdditiveBlending:T.NormalBlending});
   const sparks=new T.Points(geometry,mat);sparks.frustumCulled=false;root.add(sparks);
   const palette=[0xffcf79,0xff868c,0xb4f4ff,0xf4dad2,0x7cffe5];
   const paths=Array.from({length:N},(_,i)=>{
    const band=i%3,v=rng()*2-1,a=rng()*TAU,d=(.68+.33*rng())*r,f=d*sqrt(1-v*v);
    const color=new T.Color(palette[festival?band:floor(rng()*5)]);
    for(let j=0;j<tail;j++){
     color.clone().multiplyScalar(exp(-j*.59)).toArray(cols,(i*tail+j)*3);
    }
    return [sin(a)*f,v*d,cos(a)*f,band,festival?0:rng()*.5];
   });
   updates.push((t,u)=>{
    let dt=u-s.burst;
    if(s.key==='newyear'&&t>=s.midnight&&t<s.midnight+75)dt=(t-s.midnight)%3.5;
    if(dt<0||dt>3.42){sparks.visible=false;return}
    sparks.visible=true;mat.opacity=clamp((3.42-dt)/1.1,0,1);
    for(let i=0;i<N;i++){
     const [vx,vy,vz,b,lag]=paths[i],age=dt-lag-b*(festival?.67:.12);
     const X=x+(festival?(b-1)*r*1.44:0),Y=y+(festival&&b===1?.37*r:0);
     for(let j=0;j<tail;j++){
      const ii=(i*tail+j)*3,a=age-.029*j;
      if(a<0||a>2.14||a<.06&&i>=15){pts[ii+1]=-300;continue}
      const f=still?.8:1-exp(-a*2.19);
      pts[ii]=X+vx*f;pts[ii+1]=Y+vy*f-.13*r*a*a;pts[ii+2]=z+vz*f;
     }
    }
    geometry.attributes.position.needsUpdate=true;
   });
  }
  function festivalRope(g,x1,x2,y,z,drop,n){
   const point=t=>[x1+(x2-x1)*t,y-sin(t*PI)*drop,z];
   for(let i=1;i<=n;i++){
    const a=point((i-1)/n),b=point(i/n);pole(g,ink,a,b,.022);
    if(i<n)orb(g,i%2?'!#fff3c6':'!#ffbd73',b[0],b[1]-.089,b[2],.093,.127,.093);
   }
  }
  function concert(){
   const g=group(root,-341.1,floorAt(-335.1,-229.8)-.08,-246.8,.34),sides=[-1,1];
   block(-341.1,-246.8,12.35,4.68,.34);
   const glow=['!#ffd884','!#73e8d6','!#f28ea7','!#fef2d4'];
   box(g,ink,0,.23,0,12.25,.65,4.52);box(g,'#9f6747',0,.61,0,12.4,.14,4.67);
   box(g,glow[1],0,.53,2.34,12.41,.055,.06);
   box(g,glow[0],0,.2,2.34,12.41,.032,.06);
   for(let i=-5;i<=5;i++)orb(g,ink,i,.19,2.29,.27,.265,.20);
   for(const sign of sides){
    const x=5.67*sign;
    for(const z of [-1.79,-1.36]){
     for(const j of sides)cyl(g,'#55606d',x+j*.21,3.39,z,.049,5.58);
     for(let i=0;i<9;i++)pole(g,'#55606d',[x+(i%2?.21:-.21),.67+i*.61,z],[x+(i%2?-.21:.21),1.28+i*.61,z],.036);
    }
    for(let i=0;i<3;i++){
     box(g,ink,sign*5.11,1.13+i*.92,1.21,1.08,.89,1.02);
     cyl(g,'#313340',sign*5.11,1.13+i*.92,1.74,.33,.068,0,PI*.5);
     cyl(g,'#151c27',sign*5.11,1.13+i*.92,1.78,.152,.06,0,PI*.5);
    }
    for(let i=0;i<4;i++)orb(g,glow[i],x,2.35+i*.91,-1.09,.175);
    box(g,glow[1],x,3.46,-1.28,.053,5.43,.08);
   }
   for(let i=0;i<2;i++)box(g,ink,0,6.18+i*.3,-1.58,11.99,.18,.55);
   for(let i=-6;i<=6;i++){
    cyl(g,ink,i*.83,5.95,-1.11,.197,.34,0,.37);
    orb(g,glow[(i+12)%4],i*.83,5.82,-1.02,.18,.099,.164);
   }
   festivalRope(g,-5.67,5.67,6.47,-1.87,.71,18);
   box(g,ink,0,3.27,-1.87,10.3,4.85,.27);
   sign(g,0,4.46,-1.696,7.68,1.04,'凌 水 湖 音 乐 会',null,'#ffe6a6',true);
   sign(g,0,3.51,-1.689,5.6,.5,'L I N G S H U I    /    L I V E',null,'#77f5dc',true);
   const bars=[];
   for(let i=0;i<29;i++){
    const b=group(g,(i-14)*.33,1.08,-1.69);
    box(b,glow[i%4],0,.48,0,.21,.96,.046);bars.push(b);
   }
   // Three players on the same metre grid as their instruments. Only the
   // hands follow the keys and strings. Shoes stay planted on the stage.
   const band=['jiangxu','taotao','zhixia'].map((key,i)=>{
    const mount=group(g,(i-1)*3.12,.68,i===1?.66:.1),scale=i?1.031:1.116;
    return {key,mount,scale,pose:{left:{},right:{},body:[0,0,0],head:[0,0,0]}}
   });
   const guitar=group(band[0].mount,0,1.014,.249);
   guitar.rotation.z=.371;
   // Walnut sides, a light binding, six tuners and a rosewood bridge.
   for(const [x,y,w,h] of [[-.216,-.02,.19,.216],[.01,.01,.157,.172]]){
    orb(guitar,'#783b27',x,y,0,w,h,.071);
    orb(guitar,cream,x,y,.028,w*.966,h*.966,.054);
    orb(guitar,'#d98c51',x,y,.04,w*.93,h*.925,.048);
   }
   orb(guitar,ink,-.118,0,.084,.065,.065,.009);
   ring(guitar,cream,-.118,0,.096,.067);
   box(guitar,'#59352d',-.264,0,.093,.032,.125,.021);
   box(guitar,'#774532',.311,0,.03,.631,.072,.05);
   box(guitar,'#422d29',.311,0,.065,.623,.063,.018);
   box(guitar,'#834a30',.685,0,.047,.146,.085,.035);
   for(let i=0;i<15;i++)box(guitar,'#dac9a9',.604-.039*i,.001,.076,.004,.065,.005);
   for(const j of sides)for(let i=0;i<3;i++)
    cyl(guitar,gold,.644+.043*i,.047*j,.049,.011,.018);
   for(let i=0;i<6;i++)box(guitar,cream,.195,(i-2.5)*.009,.091,.918,.0019,.0019);
   const mic=band[1].mount;
   pole(mic,ink,[0,.02,.332],[0,1.302,.332],.013);
   cyl(mic,ink,0,.019,.332,.134,.026);
   cyl(mic,gold,0,1.29,.332,.021,.025);
   pole(mic,ink,[0,1.297,.332],[0,1.382,.214],.023);
   orb(mic,'#868e97',0,1.394,.191,.043);
   ring(mic,'#3c4556',0,1.394,.191,.043,.62);
   const keys=band[2].mount;
   box(keys,ink,0,.958,.386,1.38,.126,.432);
   box(keys,'#a54344',0,1.026,.517,1.367,.03,.121);
   for(let i=0;i<26;i++){
    const x=(i-12.5)*.049;
    box(keys,cream,x,1.026,.319,.0465,.043,.234);
    if(i<25&&i%7!==2&&i%7!==6)box(keys,'#202432',x+.0245,1.056,.364,.026,.039,.143);
   }
   for(const j of sides)pole(keys,ink,[j*.515,.025,.387],[-j*.466,.912,.387],.031);
   let lastTime;
   function play(t,a,b){
    if(typeof CampusCast==='undefined'||!CampusCast.ready)return;
    const dt=lastTime==null?0:clamp(t-lastTime,0,.1);lastTime=t;
    for(const [i,{key,mount,scale,pose}] of band.entries()){
     if(!artists[i]){
      const actor=artists[i]=CampusCast.actor(key,{lod:0});
      actor.mesh.scale.setScalar(scale);mount.add(actor.mesh);
     }
     pose.time=t;pose.dt=dt;
     pose.head[0]=(i===2?.263:i===0?.106:-.067)+.055*sin(a+.41*i)*b;
     pose.head[1]=.112*sin(a*.25+.51*i)*b;
     pose.head[2]=.062*sin(a*.5+i)*b;
     pose.blink=b*max(0,1-abs((t+i*1.65)%4.07-.11)/.098);
     const lean=pose.body[0]=i===2?.102:i===0?.043:.018;
     const hip=[0,.843,0];
     function hand(side,wrist,palm,grip,pole){
      campusArm(side>0?pose.left:pose.right,side,i===0,wrist.map(k=>k/scale),
       pole||[side*.312,.941,.105],palm,grip,hip,lean);
     }
     if(i===0){
      const slide=.036*sin(a*.25)*b,stroke=.059*sin(a)*b;
      guitar.rotation.z=.371+.018*sin(a*.5)*b;
      const at=(x,y,z)=>[x*cos(guitar.rotation.z)-y*sin(guitar.rotation.z),
       1.014+x*sin(guitar.rotation.z)+y*cos(guitar.rotation.z),.249+z];
      hand(1,at(.385+slide,-.06,.003),[-2.88,-.119,-.266],.76,[.385,.951,.118]);
      hand(-1,at(-.161,.063+stroke,.127),[-.384,.089,.532],.4,[-.308,1.015,.114]);
     }else if(i===1){
      const wave=sin(a*.5)*b;
      hand(-1,[-.044,1.213,.311],[-2.04,.183,.535],.84);
      hand(1,[.355+.046*wave,1.133+.156*wave,.253],[-1.72-.61*wave,-.498,-.517],.117);
     }else for(const side of sides){
      const key=.061*sin(a*.5+side)*b,press=.012*cos(2*a+side)*b;
      hand(side,[side*.157+key,1.103+press,.243],[-1.08,-side*1.31,-side*.062],.16)
     }
     artists[i].pose(pose);
    }
   }
   const cones=[];
   if(!reduceMotion()){
    const geo=new T.CylinderGeometry(.092,1.41,5.26,18,1,true);
    for(let i=0;i<4;i++){
     const holder=group(g,(i-1.5)*2.42,5.88,-1.02);
     const j=new T.Mesh(geo,new T.MeshBasicMaterial({color:glow[i].slice(1),opacity:.082,transparent:true,
      depthWrite:false,blending:T.AdditiveBlending}));
     j.position.y=-2.63;holder.add(j);holder.rotation.x=-.36;cones.push(holder);
    }
   }
   sparkle(-341,15,-257,6.4,true);
   updates.push((t,u)=>{
    const a=TAU*(u-s.startMusic)/BEAT,b=reduceMotion()?0:1;
    bars.forEach((o,i)=>{o.scale.y=.32+(1.04+sin(.61*i+a*.5)*.58+sin(.83*i-a)*.30)*(.54+b*.31)});
    cones.forEach((o,i)=>{o.rotation.z=.51*sin(i*1.86+a*.104)});
    play(t,a,b);
   });
  }
  function race(){
   const marks=[];
   for(let i=0;i<gates.length;i++){
    const [x,z]=gates[i],a=gates[i?i-1:0],b=gates[i||1],final=i===gates.length-1;
    const yaw=atan2(a[0]-b[0],a[1]-b[1]),g=base(x,z,yaw),c=final?red:i===7?'#f29132':pine;
    marks.push(g);
    const width=6.1;
    for(const side of [-1,1]){
     const p=width*side*.5;
     box(g,c,p,1.73,0,.35,4.05,.38);box(g,cream,p,.28,0,.431,.59,.471);
     box(g,'!#ffdb84',p,1.96,.215,.082,2.63,.05);
     for(let j=0;j<3;j++)box(g,cream,p,.61+j*.312,.219,.316,.115,.054);
    }
    box(g,c,0,3.91,0,width+.74,.951,.45);
    sign(g,0,3.91,.24,width+.69,.91,final?'终 点   /   FINISH':i===7?'07   右 转   →':i?'西山爬坡赛　'+pad(i):'西 山 爬 坡 赛',c);
    const line=group(g,0,.008,0);
    for(let j=0;j<16;j++)for(let row=0;row<2;row++)
     box(line,(j+row)%2?cream:c,(j-7.5)*.362,.003,row*.251,.36,.025,.244);
    if(i===0)continue;
    const n=floor(hypot(a[0]-b[0],a[1]-b[1])/11);
    for(let j=1;j<n;j++){
     const x=mix(a[0],b[0],j/n),z=mix(a[1],b[1],j/n),o=base(x,z,yaw);
     const h1=floorAt(x+sin(yaw),z+cos(yaw)),h2=floorAt(x-sin(yaw),z-cos(yaw));
     o.rotation.order='YXZ';o.rotation.x=-atan2(h1-h2,2);o.position.y+=.047;
     for(const v of [-1,1])pole(o,'!#f7cf6f',[v*.56,0,.288],[0,0,-.273],.083);
    }
   }
   updates.push(()=>marks.forEach((o,i)=>{o.visible=i>=s.next-1&&i<=s.next+2}));
   sparkle(-570,22,-152,4);
  }

  function desk(x,z,title,c,type){
   const g=base(x,z);
   block(x,z,3.55,1.25);
   box(g,'#e8c9a3',0,.806,0,3.59,.18,1.27);box(g,c,0,.39,0,3.48,.768,1.22);
   for(const v of [-1,1]){
    cyl(g,cream,v*1.664,1.302,-.21,.048,2.59);
    box(g,c,0,2.759,v*.601,4.09,.117,1.42,0,v*.454);
    box(g,c,0,2.31,v*1.203,4.09,.33,.076);
   }
   sign(g,0,2.346,1.26,3.88,.517,title,c,cream);
   sign(g,0,.443,.634,2.445,.358,type||'连 理 同 窗',null,cream);
   for(let i=0;i<3;i++){
    box(g,cream,-.98,.95+i*.078,.184,.721,.059,.47);box(g,red,-.98,1+i*.079,.18,.723,.013,.47);
   }
   for(let i=0;i<4;i++)cyl(g,ink,.92+i*.125,1.119,-.1,.045,.433,.12*i);
   box(g,cream,1.126,1.031,-.1,.615,.334,.263);
   box(g,ink,0,1.137,.293,.572,.483,.109,0,-.286);
   box(g,cream,0,1.137,.345,.498,.422,.109,0,-.286);
   for(let j=0;j<4;j++)box(g,c,0,1.031+j*.071,.438-.02*j,.38,.016,.026);
   for(let j=0;j<13;j++)orb(g,'!#ffdb83',j*.302-1.812,2.014,1.26,.043);
  }
  function commencement(){
   const grad=s.key==='graduate';
   desk(-8.5,61,grad?'学 士 服 领 取':'新 生 报 到',grad?pine:red,grad?'凌水 · 六月':'欢迎新同学');
   const g=base(-3,42);
   if(!grad){
    for(let i=0;i<3;i++)desk(tracks[i],42,clubs[i],[blue,pine,'#a63c35'][i],['一起搭座桥','一起看世界','一起上西山'][i]);
   }else{
    const t=base(-3,40);
    box(t,pine,0,3.3,0,12,.97,.44);sign(t,0,3.30,.24,11.92,.918,'毕 业 快 乐    /    前 程 似 锦',pine,cream);
    for(const v of [-1,1]){
     block(-3+v*5.71,40,.575,.45);
     box(t,pine,v*5.71,1.53,0,.576,3.06,.442);
     for(let j=0;j<2;j++)box(t,gold,v*(5.62+.18*j),1.53,.24,.024,2.74,.042);
     for(let j=0;j<6;j++){
      const x=v*(3.369+j*.13),z=3.85+j*2.47;
      block(x-3,40+z,.52,.52);
      cyl(t,pine,x,.305,z,.274,.61);
      for(let r=0;r<6;r++){
       const dx=x+sin(r*2.63)*.27,dz=z+.23*cos(r*2.63),h=1+.21*cos(r*1.45);
       pole(t,'#407452',[x,.56,z],[dx,h,dz],.025);
       orb(t,r%2?'#ef927b':'#f2d297',dx,h,dz,.157);
      }
     }
    }
    // Keep the lofted cap in the event scene even in first person. Take
    // off from the actual graduate and only seek the head on final approach.
    const caps=new Map(),start=new T.Object3D(),land=new T.Object3D();
    const target=new T.Matrix4(),spin=new T.Quaternion(),turn=new T.Euler();
    let prop,launched;
    function headFrame(out){
     const body=avatars?.actor('self')?.getObjectByName(prop.key);
     const head=body?.skeleton?.getBoneByName('Skull');
     if(head){
      body.updateWorldMatrix(true,false);
      target.multiplyMatrices(body.matrixWorld,head.matrixWorld);
      target.decompose(out.position,out.quaternion,out.scale);
      out.translateY(prop.rise*out.scale.y);
     }else{
      const ratio=studentModelScale((profile.look>>>10)&7);
      out.position.set(walker.x,walker.y+prop.pivot*ratio,walker.z);
      out.rotation.set(0,walker.facing,0);
      out.scale.setScalar(ratio);
     }
    }
    updates.push((t,u)=>{
     const a=(u-s.celebrate)/CAP_TIME;
     if(prop)prop.mesh.visible=false;
     if(a<0||a>=1||typeof CampusCast==='undefined'||!CampusCast.ready)return;
     if(launched!==s.celebrate){
      const key=CampusCast.get(profile.character).male?'graduate':'alumna';
      prop=caps.get(key);
      if(!prop){
       prop=CampusCast.mortarboard(key);
       if(!prop)return;
       root.add(prop.mesh);caps.set(key,prop);
      }
      headFrame(start);
      launched=s.celebrate;
     }
     const hat=prop.mesh,arc=4*a*(1-a),ease=T.MathUtils.smoothstep(a,.68,1);
     hat.visible=true;
     hat.position.copy(start.position);
     hat.quaternion.copy(start.quaternion);
     hat.scale.copy(start.scale);
     if(ease>0){
      headFrame(land);
      hat.position.lerp(land.position,ease);
      hat.quaternion.slerp(land.quaternion,ease);
      hat.scale.lerp(land.scale,ease);
     }
     hat.position.y+=1.1975*arc;
     if(!reduceMotion()){
      hat.position.x+=.346*arc;
      hat.position.z-=.164*arc;
      hat.quaternion.multiply(spin.setFromEuler(turn.set(.39*arc,a*TAU,-.31*sin(a*TAU))));
     }
    });
   }
   for(const v of [-1,1]){
    const x=v*8.37;
    for(let j=0;j<3;j++){
     const z=.2+7.27*j;
     block(x-3,z+42,.114,.114);
     cyl(g,gold,x,1.94,z,.059,3.98);
     box(g,j%2?red:pine,x-.55*v,2.497,z,1.063,2.14,.044);
     sign(g,x-.55*v,2.497,z+.038,.87,.461,grad?'毕业':'迎新',null);
     if(j>0){
      const side=group(g,x,0,z,PI/2);
      festivalRope(side,0,7.27,3.88,0,.714,11);
     }
    }
   }
   sparkle(-3,3.48,45,2.83);
  }
  function snow(){
   const g=base(-3,52),teams=['#c8423a','#285e9d'],golden='!#ffd458';
   const all=[],targets=[],balls=[];
   const patch=new T.Mesh(new T.CircleGeometry(9,56),new T.MeshLambertMaterial({
    color:'#e3f2ff',transparent:true,opacity:.79,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
   patch.rotation.x=-PI/2;patch.position.y=.028;patch.scale.set(1.043,1.171,1);g.add(patch);
   for(const v of [-1,1]){
    const model=group(g,v*8.63,.017,0,-v*1.37),pieces=Array.from({length:6},()=>group(model));
    block(-3+v*8.63,52,1.19,1.51);
    all.push(pieces);const white='#f8faff',hat=v<0?teams[0]:teams[1];
    orb(pieces[0],white,0,.39,0,.763,.711,.72);
    orb(pieces[1],white,0,1.189,0,.532);
    orb(pieces[2],white,0,1.923,0,.443);
    for(const j of [-1,1]){
     orb(pieces[3],ink,j*.17,1.99,.385,.048);
     pole(pieces[3],'#7a4534',[j*.32,1.23,.033],[j*.912,1.594,.016],.045);
     pole(pieces[3],'#7a4534',[j*.76,1.514,.016],[j*.811,1.729,.021],.033);
    }
    part(pieces[3],'cone','#ed8234',0,1.92,.548,.083,.326,.083,0,PI/2);
    for(let j=-2;j<=2;j++)orb(pieces[3],ink,j*.056,1.781+.012*j*j,.419,.019);
    for(let i=0;i<3;i++)orb(pieces[4],ink,0,.88+i*.239,.485,.057);
    cyl(pieces[4],hat,0,1.57,0,.43,.173);box(pieces[4],hat,.216,1.324,.476,.18,.52,.095,.293);
    cyl(pieces[5],hat,0,2.172,0,.423,.133);orb(pieces[5],hat,0,2.307,0,.387,.261,.371);
    orb(pieces[5],cream,0,2.591,0,.129);
    for(let j=0;j<7;j++)orb(g,white,v*(6.83+.399*j),.02,.924*cos(j*3.14),.436+.18*sin(j),.31,.461);
   }
   for(let team=0;team<2;team++){
    const d=team?1:-1,p=group(g,0,.083,bases[team]-52,team?0:PI);
    for(let i=0;i<3;i++){
     const x=i*5-5,c=teams[team],j=group(p,x*d,0,0);
     ring(j,c,0,.02,0,1.47,PI/2);
     const stand=group(j,0,0,-2.81);
     block(tracks[i],bases[team]-2.81*d,1.24,.14);
     cyl(stand,ink,0,.751,0,.048,1.53);cyl(stand,c,0,1.674,0,.734,.118,0,PI/2);
     ring(stand,cream,0,1.674,.063,.56);ring(stand,cream,0,1.674,.063,.293);
     orb(stand,cream,0,1.674,.06,.106);
     const indicator=group(stand,0,1.674,.16);ring(indicator,golden,0,0,0,.925);
     orb(indicator,golden,0,1.211,0,.118);
     targets.push([team,i,indicator]);
    }
    for(const v of [-1,1]){
     block(-3+v*7.5,bases[team],.124,.124);
     cyl(p,teams[team],v*7.5,1.652,0,.065,3.29);
     sign(p,v*7.5,2.659,.064,1.57,.814,team?'蓝队':'红队',teams[team]);
    }
   }

   out.ball=(team,i,local)=>{
    if(balls.length>14)return;
    const x=tracks[i],a=V3(local?walker.x:-3,1.39,local?walker.z:bases[team]);
    const b=V3(x,.984,bases[1-team]),q=new T.Mesh(shape('ball'),material('!#ffffff'));
    q.scale.setScalar(.235);q.position.copy(a);root.add(q);
    balls.push({q,a,b,u:secs(),d:.535});
   };
   out.roll=()=>{
    const a=V3(walker.x,.33,walker.z),b=V3(-3+((floor(max(0,sum(s,1)-1)/6)%2)?8.63:-8.63),.33,52);
    const q=new T.Mesh(shape('ball'),material('!#ffffff'));q.scale.setScalar(.34);root.add(q);
    balls.push({q,a,b,u:secs(),d:.847,rolling:true});
   };
   updates.push((t,u)=>{
    const n=sum(s,1);
    all.forEach((pieces,i)=>pieces.forEach((o,j)=>{
     const sets=floor(n/6),last=sets%2;
     o.visible=i===last&&n%6?j<n%6:i<sets;
    }));
    for(const [team,i,h] of targets){
     h.visible=team!==s.team&&i===lit(t);
     h.scale.setScalar(reduceMotion()?1:1+.077*cos(u*6));
    }
    for(let i=balls.length-1;i>=0;i--){
     const {q,a,b,u:birth,d,rolling}=balls[i],p=(u-birth)/d;
     if(p>1){root.remove(q);balls.splice(i,1);continue}
     q.position.copy(a).lerp(b,p);
     q.position.y+=rolling?0:6.9*p*(1-p);
    }
   });
  }
  function countdown(){
   const g=base(-3,41);
   block(-3,41,9.54,.345);
   for(const side of [-1,1]){
    block(-3+side*7.63,41,.42,.42);
    box(g,red,side*7.63,2.67,0,.42,5.34,.42);
    box(g,gold,side*7.63,5.36,0,.55,.143,.51);
    for(let i=0;i<3;i++){
     const x=side*(6.8-.68*i),y=3.89-i*.41;
     cyl(g,gold,x,(y+4.95)*.5,0,.019,4.95-y);
     orb(g,'!#ff6041',x,y,.13,.274,.397,.273);
     cyl(g,'!#ffcf5b',x,y+.357,.13,.133,.103);
     cyl(g,'!#ffcf5b',x,y-.372,.13,.152,.109);
    }
   }
   box(g,red,0,5.1,0,15.74,.41,.6);festivalRope(g,-7.65,7.65,5.59,0,.41,19);
   box(g,ink,0,2.784,0,9.54,3.978,.338);
   sign(g,0,4.126,.19,8.49,.534,'凌 水 之 夜    /    '+s.year,null,'#ffcb73',true);
   const count=sign(g,0,2.765,.201,8.896,1.72,'00:00',null,'#ffedb1',true);
   const totals=sign(g,0,1.373,.198,7.72,.613,'愿你所愿',null,'#ffd39b');
   updates.push((t,u)=>{
    count(t<s.midnight?dur(Math.ceil(s.midnight-t)):'新 年 快 乐');
    totals('点亮了 '+sum(s)+' 个愿望');
   });
   sparkle(-3,34,4,13,true);
  }
  if(s.key==='concert')concert();
  if(s.key==='climb')race();
  if(s.key==='fresh'||s.key==='graduate')commencement();
  if(s.key==='snow')snow();
  if(s.key==='newyear')countdown();
  flush();return out;
 }

 function objective(s){
  if(!s.mine[1])return [-8.5,61,'报到台',5.10];
  if(s.key==='graduate')return [-3,45,'毕业花道',4.1];
  const i=nearestClub();
  return [tracks[i],45,clubs[i],3.05];
 }
 function controls(s){
  const k=s.key,go=(cmd,label,icon='',v='',cc='gilded small')=>ev(cmd,label,icon,v,cc);
  if(!s.ready&&!s.error)return '';
  if(s.error)return go('again','重试','restart')+go('exit','返回校历','calendar','','quiet small');
  if(k==='climb'){
   if(s.finished)return go('again','再爬一次','restart')+go('exit','查看记录','trophy','','quiet small');
   return go('guide',s.guide?'转向辅助开':'转向辅助手动','route','','quiet small')+
    go('fast',sprintLock?'停止加速':'加速骑行','bike','','gilded small');
  }
  if(k==='concert')return s.finished?
   go('again','再来一首','restart')+go('snap','拍照','camera','','quiet small'):
   go('tap',touched?'跟拍':'跟拍  J','sound')+go('snap','拍照','camera','','quiet small');
  if(k==='fresh'||k==='graduate'){
   if(k==='fresh'&&s.done)return go('snap','社团留影','camera')+go('exit','校历','calendar','','quiet small');
   const [x,z,name,r]=objective(s);
   if(!at(x,z,r))return go('aim','看向'+name,'compass','','quiet small');
   if(!s.mine[1])return go('collect',k==='graduate'?'穿上学士服':'签到盖章','mail');
   if(k==='graduate')return go('toss',s.done?'再抛一次':'抛起学士帽','learn')+go('snap','合影','camera','','quiet small');
   const i=nearestClub(),q=questions[i];
   return go('club',q[1],'',0)+go('club',q[2],'',1);
  }
  if(k==='newyear')return s.mine[0]?go('snap','拍照留念','camera')+
   (now()>=s.midnight+75?go('replay','再看烟花','star','','quiet small'):''):
   wishes.map((w,i)=>go('wish',w,'',i,'quiet small')).join('');
  return go('roll','滚雪球','star')+[0,1,2].map(i=>go('throw',['左','中','右'][i]+(touched?'':' '+(i+1)),'',i,'quiet small')).join('');
 }
 const realHUD=()=>!panelKey&&!displayOff&&!mode&&!creator&&activeScene==='walk';
 function display(s,force=false){
  if(s!==session||!hud)return;
  const u=secs(),t=now(),k=s.key;
  hud.hidden=!realHUD();
  if(hud.hidden)return;
  if(!force&&u<s.nextDraw)return;
  s.nextDraw=u+(k==='climb'||k==='concert'?.043:.125);
  if(!s.ui){
   const [title,icon]=info[k];
   hud.innerHTML='<div class="ev-top">'+iconButton('details','查看校历','calendar')+'<strong>'+title+'</strong><span>'+
    (s.personal?'个人典礼':s.practice?'练习':s.shared?'全服':'单人')+'</span>'+iconButton('stop','结束活动','x')+'</div>'+
    '<div class="ev-hud-value"><b></b><span></span></div><div class="ev-progress"><div></div><i></i></div>'+
    '<p class="ev-help"></p><div class="ev-actions"></div><p class="ev-msg" aria-live="polite"></p>';
   const q=a=>hud.querySelector(a);
   s.ui={value:q('.ev-hud-value b'),sub:q('.ev-hud-value span'),help:q('.ev-help'),actions:q('.ev-actions'),
    msg:q('.ev-msg'),bar:q('.ev-progress'),progress:q('.ev-progress div'),pin:q('.ev-progress i')};
  }
  const a=s.ui;
  let value='',sub='',help='',progress=0,pin=null,note=s.until>u?s.note:'';
  if(s.error){value='活动暂停';help=s.error}
  else if(!s.ready){value='正在就位';help=s.key==='climb'?'停在起点，等倒计时开始。':'等待全服同步，请稍候。'}
  else if(k==='concert'){
   const beat=s.beat??-2,delta=abs(round(beat)-beat);
   value=s.finished?s.hits+' / 16 拍':beat<-.18?'预备 '+max(1,Math.ceil(-2*beat))+' 拍':s.hits+' / 16 拍';
   sub=s.finished?'最佳连击 '+s.peak:'加演 '+(sum(s)%24)+' / 24';
   help=s.finished?s.hits>=8?'演出成功！留下听完，或再挑战一遍。':'接住 8 拍就能完成。再来一首吧。':
    '光点划过金色区域时，点「跟拍」'+(touched?'。':'或按 J。');
   if(!s.finished){progress=.396;pin=beat<-.5?0:beat>15.5?1:beat+.5-floor(beat+.5)}
   else progress=s.hits/16;
   hud.classList.toggle('ev-beat',!s.finished&&beat>-.5&&delta<.19);
  }else if(k==='climb'){
   const b=gates[s.next],d=distance(b[0],b[1]);
   value=s.time?raceTime(s.time):u<s.go?'发车倒数 '+Math.ceil(s.go-u):raceTime(round((u-s.go)*1000));
   sub=s.finished?'最佳 '+raceTime(s.mine[0]):s.time?'正在校验':round(pace())+' km/h';
   progress=s.finished?1:(s.next-1+sat(1-d/hypot(b[0]-gates[s.next-1][0],b[1]-gates[s.next-1][1])))/(gates.length-1);
   help=s.finished?'完赛 · 净爬升 '+ascent+' 米':s.time?'等待服务器确认成绩。':u<s.go?'保持起点位置。按住 '+keyName('W')+' 或向前推动摇杆骑行。':
    '第 '+s.next+' / 11 门　'+Math.ceil(d)+' m　'+(s.next===7?'准备右转':s.next===11?'冲刺！':s.guide?'沿箭头骑行':'手动转向');
   if(!note&&!s.time)note=touched?'摇杆前推，点加速冲刺':keyName('W')+' 骑行 · 按住 Shift 冲刺 · 空格刹车';
  }else if(k==='fresh'||k==='graduate'){
   const [x,z,name,r]=objective(s),d=distance(x,z),graduate=k==='graduate';
   const p=crew(s);
   value=s.done?graduate?'毕业快乐':clubs[s.mine[2]]||'报到成功':name;
   sub=s.done?(p?number(p.score)+' 位同学':'已完成'):d<r?'已到达':Math.ceil(d)+' m';
   progress=s.done?1:s.mine[1]?.5:.1;
   help=!s.mine[1]?graduate?'先到报到台领取学士服。':'拿着通知书，到报到台签到。':s.done?graduate?'再抛起一次帽子，趁着礼花拍一张。':'入社成功！和同学们拍张照吧。':
    graduate?'沿花道走到主楼前，抛起你的学士帽。':d<r?questions[nearestClub()][0]:'靠近力学工坊、光影社或骑行社，选择心仪的社团。';
  }else if(k==='snow'){
   const n=sum(s,1),p=crew(s),mine=s.mine,team=s.team;
   const totals=p?.teams||[mine[0],0];
   value=(team?'蓝队':'红队')+' · '+mine[0]+' 分';sub='红 '+number(totals[0])+' : '+number(totals[1])+' 蓝';
   progress=n%6/6;
   help='堆好 '+floor(n/6)+' 只雪人，下只 '+n%6+'/6。瞄准亮靶投球，左右走动闪避。';
   if(!note)note='个人目标　雪球 '+min(3,mine[1])+'/3　命中 '+min(1,mine[0])+'/1';
   hud.classList.toggle('ev-frost',u<s.frost);
  }else if(k==='newyear'){
   const remaining=s.midnight-t;
   value=remaining>0?dur(Math.ceil(remaining)):s.year+' 新年快乐';
   sub=sum(s)+' 个愿望';
   help=s.mine[0]?'愿你「'+(wishes[s.mine[2]]||'事事顺心')+'」。'+(remaining>0?'看主楼前的倒计时吧！':'我们明年再见。'):'选一句新年愿望，点亮广场上的灯牌。';
   progress=1-sat(remaining/(s.practice?15:1800));
  }
  const left=Math.ceil(s.end-t);
  if(!s.practice&&left>0&&left<=90&&!s.error&&!(s.until>u))note='本场还剩 '+dur(left)+'，请在结束前完成。';
  a.value.textContent=value;a.sub.textContent=sub;a.help.textContent=help;
  a.msg.hidden=!note;if(a.msg.textContent!==note)a.msg.textContent=note;
  const markup=controls(s);
  if(markup!==s.seq){a.actions.innerHTML=markup;s.seq=markup}
  if(k==='snow'&&s.ready&&!s.error){
   const target=s.team?2-lit(t):lit(t);
   for(const b of a.actions.querySelectorAll('[data-act="events-throw"]'))b.classList.toggle('ev-target',+b.dataset.val===target);
  }
  a.bar.classList.toggle('ev-tempo',pin!=null);a.bar.hidden=!s.ready||!!s.error;
  a.progress.style.width=progress*100+'%';
  a.pin.hidden=pin==null;if(pin!=null)a.pin.style.left=(pin*100)+'%';
 }
 function pace(){return walker.speed*3.6}
 function tick(dt){
  const u=secs();panelTick(u);
  const s=session;if(!s)return;
  const t=now();
  if(expired(s,t))return;
  if(s.error){display(s);return}
  if(!s.ready){
   if(s.key==='climb'&&walker.bike&&!indoor)pinToStart();
   if(u>=s.tryAt)register(s);
   display(s);return;
  }
  if(s.key==='climb')raceTick(s,u,dt);
  else{
   const [x,z]=home[s.key];
   if(indoor||walker.fly||distance(x,z)>(s.key==='concert'?17:35)){
    cancel();toast('已离开活动现场。','calendar');return;
   }
   if(s.key==='concert')concertTick(s,t,u);
   if(s.key==='newyear'&&t>=s.midnight&&!s.rang){
    soundCue('win');s.rang=true;s.cheer=u+3;
   }
  }
  s.art?.tick(t,u);
  display(s);
 }
 function offers(add){
  if(indoor||walker.fly)return;
  const s=session;
  if(!s){
   const active=liveAt(now());
   for(const k of ['concert','climb','newyear','fresh','graduate','snow']){
    if(!active[k])continue;
    const [x,z]=home[k];
    // Friday's start zone includes the Xishan rack. Leave the bike
    // loan (rank 2.58) first there, with the race still on the menu.
    if(at(x,z,k==='climb'?10:17))add('参加'+info[k][0],info[k][1],k==='climb'?2.7:1.5,()=>begin(k,false));
   }
   return;
  }
  if(!s.ready||s.error||s.busy)return;
  if(s.key==='fresh'||s.key==='graduate'){
   const [x,z,name,r]=objective(s);
   if(!at(x,z,r))return;
   if(!s.mine[1])add(s.key==='fresh'?'报到盖章':'领取学士服','mail',.3,()=>collectAtDesk(s));
   else if(s.key==='graduate')add('抛起学士帽','learn',.3,()=>toss(s));
  }
 }
 function keydown(e){
  const s=session;
  if(!s||!realHUD()||s.error||!s.ready)return false;
  const code=e.code;
  let command='',i=0;
  if(s.key==='concert'&&code==='KeyJ'&&!s.finished)command='tap';
  else if(s.key==='snow'){
   if(code==='KeyJ')command='roll';
   if(/^Digit[123]$/.test(code)){command='throw';i=Number(code.slice(-1))-1}
  }
  if(!command)return false;
  if(!e.repeat)action('events-'+command,String(i));
  return true;
 }
 function action(cmd,val){
  const key=cmd.slice(7),s=session,n=Number(val);
  if(key==='select'&&valid(val)){chosen=val;refreshPage();return}
  if(key==='today'){day=stamp(now());monthOpen=false;chosen='';refreshPage();return}
  if(key==='month'){monthOpen=!monthOpen;refreshPage();return}
  if(key==='step'&&abs(n)===1){
   if(monthOpen){
    const d=date(day);day=Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+n,1)/1000-BJ;
   }else day+=n*7*DAY;
   chosen=Object.keys(slots(day)).at(-1);refreshPage();return;
  }
  if(key==='day'&&Number.isFinite(n)&&abs(n-day)<50*DAY){
   day=stamp(n);monthOpen=false;chosen=Object.keys(slots(day)).at(-1);refreshPage();return;
  }
  if(key==='join'||key==='try'){begin(val,key==='try');return}
  if(!s)return;
  if(key==='resume'){closePage();return}
  if(key==='details'){chosen=s.key;openPage('events');return}
  if(key==='again'){begin(s.key,s.practice,s.personal);return}
  if(key==='stop'||key==='exit'){
   cancel();
   if(key==='exit')openPage('events',{keep:true});else toast('已结束活动。','calendar');
   return;
  }
  if(!s.ready||s.busy||s.error)return;
  if(key==='snap'){cameraUI.snap();return}
  if(key==='replay'&&s.key==='newyear'&&now()>=s.midnight+75){
   s.burst=secs();setNote(s,'零点烟花回放',3);return;
  }
  if(key==='guide'&&s.key==='climb')s.guide=!s.guide;
  if(key==='fast'&&s.key==='climb')sprintLock=!sprintLock;
  if(key==='tap'&&s.key==='concert')beat(s);
  if(key==='roll'&&s.key==='snow')snow(s,-1);
  if(key==='throw'&&s.key==='snow')snow(s,n);
  if(key==='wish'&&s.key==='newyear')wish(s,n);
  if(s.key==='fresh'||s.key==='graduate'){
   if(key==='collect'&&!s.mine[1])collectAtDesk(s);
   if(key==='toss'&&s.key==='graduate'&&s.mine[1])toss(s);
   if(key==='club'&&s.key==='fresh')joinClub(s,n);
   if(key==='aim'){
    const [x,z]=objective(s);
    walker.orbit=null;walker.yaw=atan2(x-walker.x,walker.z-z);walker.pitch=.038;
   }
  }
  s.nextDraw=0;
 }
 return {initialize,page,mount,unmount,tick,action,keydown,offers,cancel,pose,onEvent,onStatus,
  commencement:()=>{if(profile.plan.date)begin('graduate',true,true)},
  playing:()=>!!session,holdsLight:()=>!!session?.atmosphere,outsideSky,setOutsideSky,beginSkyEdit,restoreClock};
})();
