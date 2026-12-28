// Shared reading rooms. The solo clock belongs to the save. A shared clock
// and its seat belong to the host, even if this browser goes to sleep.
const focusUI=(()=>{
 const halls={
  read:{name:'伯川图书馆',stop:'bo',detail:'绿罩台灯 · 长桌阅览区'},
  lingread:{name:'令希图书馆',stop:'ling',detail:'红砖中庭 · 二层阅览廊'},
  future:{name:'未来学习中心',stop:'future',detail:'桥梁模型 · 两侧靠窗桌'}
 };
 const duration=25*60;
 const validRoom=id=>typeof id==='string'&&Object.hasOwn(halls,id);
 const chairs=id=>validRoom(id)?rooms[id]?.seats||[]:[];
 const seat=(room,n)=>Number.isInteger(n)?chairs(room)[n-1]:null;
 const pad=i=>String(i).padStart(2,'0');
 const validId=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{8,42}$/.test(s);
 const active=()=>mode?.kind==='focus';
 const now=()=>Date.now()/1000;
 const social=()=>net.social?.()||{};
 const shared=()=>net.status().online&&social().enabled&&social().study||null;
 const loading=()=>!shared()&&social().enabled&&social().features?.includes('study');
 const onlineFriends=()=>(social().friends||[]).filter(c=>c?.online&&validId(c.id));
 const card=id=>id&&(social().people||[]).find(c=>c.id===id);
 const onlineSeats=id=>shared()?.busy?.[id]||[];
 const selfAt=(room,n)=>session?.room===room&&session.seat===n;
 const screenName=id=>onText(card(id)?.name||'同学',16);
 const zoneName=n=>n>30?'二楼左廊':n>18?'二楼右廊':'中庭长桌';
 const label=(id,n)=>halls[id].name+(n?' · '+pad(n)+' 座':'');
 const zone=(room,seats)=>room==='lingread'?zoneName(seats?.id||1):seats?.desk||'';
 const hostTime=()=>shared()?net.now():now()+offset;
 const remaining=()=>session?Math.max(0,Math.min(duration,Math.ceil(session.due-(session.shared?hostTime():now())))):duration;
 const clock=n=>pad(Math.floor(n/60))+':'+pad(n%60);
 const stopped=()=>!!session?.shared&&!shared();
 const canRetry=()=>['offline','error'].includes(net.status().state);
 let session=null,owner=null,offset=0,latest=-Infinity,lastSnapshot=null,chosen='',number=0;
 let ready=false,pending=false,confirmStop=false,release=null,wake=null,overlay=null,lastTick=0;
 let signature='',inviteSent=new Set(),acks=new Map(),synced=false;
 let roster=null,rosterRoom='',actors=new Map();
 let liveFlags='';
 const controlState=()=>[stopped(),canRetry(),!!social().invisible,!remaining(),session?.room,session?.seat].join('.');
 function timer(t,remote){
  if(!t||!validId(t.id)||!validRoom(t.room)||t.seat!==null&&!seat(t.room,t.seat))return null;
  if(!Number.isFinite(t.start)||!Number.isFinite(t.due)||Math.abs(t.due-t.start-duration)>.05)return null;
  if(!remote&&(t.start>now()+5||!t.id.startsWith('local_')))return null;
  return {id:t.id,room:t.room,seat:t.seat,start:t.start,due:t.due,shared:remote};
 }
 function saveSolo(){
  if(!profile.extras)profile.extras={};
  if(session&&!session.shared){
   const {id,room,seat,start,due}=session;
   profile.extras.focus={id,room,seat,start,due};
  }else delete profile.extras.focus;
  saveProgress();
 }
 function queue(){
  clearTimeout(wake);
  if(!session||session.shared)return;
  wake=setTimeout(()=>{if(owner===profile)refreshClock()},Math.max(20,(session.due-now())*1000+12));
 }
 function receiveAward(id,remote){
  if(!validId(id)||activeScene!=='walk'||!profile.enrolled)return;
  profile.focusEarned??=[];
  if(!profile.focusEarned.includes(id)){
   profile.focusEarned=[...profile.focusEarned.slice(-63),id];
   profile.focusCount=(profile.focusCount||0)+1;
   profile.selfStudy=(profile.selfStudy||0)+1;
   points(16,'专注自习 25 分钟');
   collect('moments','focus25');modulesUI.day.event('focus');
  }
  // A lost reply may cause another delivery, but not another reward.
  if(remote&&shared()&&localSaves&&!(acks.get(id)>now())){
   acks.set(id,now()+12);
   net.act('study',{op:'ack',id}).then(r=>{if(!r.ok)acks.delete(id)});
  }
 }
 function prepare(){
  if(owner===profile)return;
  owner=profile;latest=-Infinity;lastSnapshot=null;offset=0;signature='';synced=false;
  roster=null;rosterRoom='';actors.clear();inviteSent.clear();
  clearTimeout(release);clearTimeout(wake);release=null;pending=confirmStop=false;acks.clear();
  chosen='';number=0;session=timer(profile.extras?.focus,false);
  if(session)session.seat=null;
  queue();
 }
 function apply(value,serverTime){
  const stamp=Number(serverTime);
  if(Number.isFinite(stamp)&&stamp>0){
   if(stamp<latest)return;
   latest=stamp;offset=net.now()-now();
  }
  const next=timer(value,true);
  if(value&&!next)return;
  if(!next&&!session?.shared)return;
  const before=session;
  session=next;
  if(before?.id!==next?.id){
   inviteSent.clear();confirmStop=false;
   if(before&&!before.shared)saveSolo();
  }
  if(!session?.seat||session?.room!==indoor||active()&&session?.id!==mode.timer){
   clearTimeout(release);release=null;
   if(active())resetActivity();
  }else if(active())mode.spot=seat(session.room,session.seat);
  queue();
 }
 function sync(){
  prepare();
  const data=shared();
  if(!data){
   if(lastSnapshot){lastSnapshot=null;latest=-Infinity;synced=false}
   return;
  }
  if(data!==lastSnapshot){
   lastSnapshot=data;
   apply(data.mine,data.updated);
   // A restored seat is held briefly. Never teleport on an incoming packet.
   if(!synced&&session?.shared&&session.seat&&!active())deferRise();
   synced=true;
  }
  if(session&&!session.shared&&active()){
   session.seat=null;resetActivity();saveSolo();
   toast('单人番茄钟继续计时，下一轮即可加入在线自习。','clock');
  }
  for(const id of data.done||[])receiveAward(id,true);
  for(const id of acks.keys())if(!data.done?.includes(id))acks.delete(id);
 }
 function refreshClock(){
  if(!ready)return;
  prepare();
  if(activeScene!=='walk'){if(overlay&&!overlay.hidden)overlay.hidden=true;return}
  if(!session&&!active()&&panelKey!=='focus'&&overlay?.hidden)return;
  const t=remaining();
  if(!t&&stopped()&&canRetry()){
   // The host still owns the receipt. A student who is offline when this
   // expires can start a new solo timer without being paid twice.
   session=null;clearTimeout(release);release=null;
   if(active())resetActivity();
   if(panelKey==='focus')redraw();
   toast('联机自习已到时，重连原世界后领取本轮奖励。','clock',5200);
  }else if(session&&!t&&!session.shared){
   const id=session.id;session=null;
   clearTimeout(release);release=null;
   if(active())resetActivity();
   if(profile.extras)delete profile.extras.focus;
   receiveAward(id,false);
   if(panelKey==='focus')redraw();
  }else if(session&&!session.shared&&!wake)queue();
  if(overlay){
   const show=!!session&&!mode&&!displayOff&&!panelKey&&!creator;
   if(overlay.hidden===show)overlay.hidden=!show;
   if(show)put('focus-short-time',t?clock(t):'等待重连');
  }
  if(active()&&session&&liveFlags!==controlState())drawActivity();
  if(active()||panelKey==='focus'){
   put('focus-time',clock(t));
   const ring=document.getElementById('focus-progress');
   if(ring)ring.style.setProperty('--focus-arc',((1-t/duration)*360)+'deg');
  }
 }
 function tick(){
  const ms=performance.now();
  if(ms-lastTick<220&&owner===profile)return;
  lastTick=ms;prepare();
  if(shared()!==lastSnapshot||shared()?.done?.length)sync();
  refreshClock();
 }
 function initialize(){
  prepare();if(ready)return;
  ready=true;
  overlay=document.createElement('aside');overlay.id='focus-small';overlay.hidden=true;
  overlay.innerHTML=ico('clock',17)+'自习 <b id="focus-short-time"></b>';
  document.body.append(overlay);
  const back=()=>{if(!document.hidden){sync();refreshClock()}};
  window.addEventListener('pageshow',back);document.addEventListener('visibilitychange',back);
 }
 function occupied(room){
  const rows=new Map();
  for(const pair of onlineSeats(room)){
   if(Array.isArray(pair)&&seat(room,pair[0])&&pair[1]!==net.status().id)
    rows.set(pair[0],validId(pair[1])?pair[1]:'');
  }
  // A lightweight room cannot arbitrate reservations. Mark nearby seated
  // people as busy, with no claim of host-side occupancy.
  if(!shared()&&net.status().online){
   for(const p of net.peers()){
    if(p.room!==room||p.action!=='sit')continue;
    const spot=chairs(room).find(s=>Math.abs(s.y-p.y)<.5&&dist2(s.x,s.z,p.x,p.z)<.16);
    if(spot)rows.set(spot.id,'');
   }
  }
  return rows;
 }
 function nearest(room,other,except=0){
  const used=occupied(room);
  let best=Infinity,pick=0;
  for(const s of chairs(room)){
   if(s.id===except||used.has(s.id))continue;
   const cost=other?dist2(s.x,s.z,other.x,other.z)+5*(s.y-other.y)**2+(other.desk&&other.desk!==s.desk?7:0):s.id;
   if(cost<best){pick=s.id;best=cost}
  }
  return pick;
 }
 function selectRoom(room,n=0){
  chosen=room;confirmStop=false;
  number=n||((session?.room===room&&session.seat)||nearest(room,indoor===room?walker:null));
 }
 function invitationRows(){
  const list=(shared()?.inbox||[]).filter(i=>validId(i.id)&&validId(i.uid)&&seat(i.room,i.seat));
  return list.map(i=>`<div class="focus-letter"><span>${ico('mail',16)} <b>${esc(screenName(i.uid))}</b> 约你在${label(i.room,i.seat)}旁边自习</span>
    <span class="row">${btn('focus-join','去选座','arrow','primary small',i.id)}${btn('focus-pass','婉拒','','hollow small',i.id)}</span></div>`).join('');
 }
 function chairButton(s,used){
  const mine=selfAt(chosen,s.id),taken=used.has(s.id),picked=number===s.id&&!taken;
  const hint=(chosen==='lingread'?zoneName(s.id)+' ':'')+s.desk+' 桌 '+pad(s.id)+' 座';
  const description=hint+(mine?' · 我的座位':taken?' · '+(used.get(s.id)?screenName(used.get(s.id)):'已占用'):picked?' · 已选':' · 空闲');
  return `<button data-act="focus-seat" data-val="${s.id}" type="button" class="focus-chair${mine?' focus-mine':''}"
    aria-label="${esc(description)}" title="${esc(description)}" aria-pressed="${picked}" ${taken?'disabled':''}>${pad(s.id)}</button>`;
 }
 function plan(used){
  const group=chairs(chosen),ling=chosen==='lingread';
  const table=code=>{
   const rows=group.filter(s=>s.desk===code),n=rows.length/2;
   const seats=row=>rows.filter(s=>s.row===row).map(s=>chairButton(s,used)).join('');
   return `<div class="focus-table" style="--focus-columns:${n}"><div>${seats(0)}</div>
    <span>${code}</span><div>${seats(1)}</div></div>`;
  };
  const view=ling?`<div class="focus-floor focus-gallery">
    <section class="focus-west"><small>二楼左廊</small>
     <div class="focus-route"><svg viewBox="0 0 84 58" aria-hidden="true"><path d="M8 55V39a34 34 0 0 1 68 0v16M30 55V39a12 12 0 0 1 24 0v16M8 49h22M8 39h22M54 49h22M54 39h22M42 5v22M18 15l15.5 15.5M66 15 50.5 30.5M10.6 26l20.3 8.4M29 7.6l8.5 20.3M73.4 26l-20.3 8.4M55 7.6l-8.5 20.3"/></svg><small>旋梯</small></div>${table('W1')+table('W2')}</section>
    <section class="focus-center"><small>中庭长桌</small>${['C1','C2','C3'].map(table).join('')}</section>
    <section class="focus-east"><small>二楼右廊</small>${table('E1')+table('E2')}
     <div class="focus-route"><svg viewBox="0 0 84 58" aria-hidden="true"><path d="M12 3h60v52H12zM12 10h60M12 18h60M12 26h60M12 34h60M12 42h60M12 50h60"/></svg><small>直梯</small></div></section></div>`:
    `<div class="focus-floor">${['A1','B1','A2','B2','A3','B3'].map(table).join('')}</div>`;
  return `<div class="focus-plan"><div class="focus-scheme"><span>${halls[chosen].detail}</span>
   <div><i></i>空座<i class="focus-color"></i>已选<i class="focus-busy"></i>在座</div></div>
   ${view}<div class="focus-entry">${ico('door',15)} 阅览室入口</div></div>`;
 }
 function classmates(used){
  if(!shared()||indoor!==chosen||!used.size)return [];
  const friends=new Set(onlineFriends().map(f=>f.id));
  return [...used].filter(([,id])=>id&&friends.has(id)&&card(id));
 }
 function together(used){
  const list=classmates(used);
  if(!list.length)return '';
  const buttons=list.map(([n,id])=>btn('focus-beside',screenName(id)+' · '+pad(n)+' 座','','minor small',n,!number));
  return `<div class="focus-together"><small>同馆好友　点名字选附近空座</small>
   <div>${buttons.join('')}</div></div>`;
 }
 function sheet(used){
  const spot=seat(chosen,number),ok=!!spot&&!used.has(number);
  const remote=!!shared(),here=indoor===chosen,localOnline=remote&&session&&!session.shared;
  const peerNames=spot?chairs(chosen).filter(s=>s.desk===spot.desk&&used.get(s.id)).map(s=>screenName(used.get(s.id))):[];
  const heading=spot?zone(chosen,spot)+(chosen==='lingread'?' · '+spot.desk:'')+' 桌':'本馆暂时满座';
  const note=stopped()?'联机计时由房主保留。重连原世界后可以继续或领取学识点。':
   localOnline?'单人番茄钟仍在计时。下一轮可选在线座位。':
   loading()?'正在同步座位表…':remote?'落座后，同馆可见的同学能看到你和座号。断线两分钟后让座，计时继续。':
   '本轮使用本机时钟。加入主世界后，可邀请在线好友同桌自习。';
  const startText=here?(session?'回座继续自习':'开启 25 分钟番茄钟'):'进入'+halls[chosen].name;
  const action=stopped()?btn('page','前往联机','people','primary','online'):
    btn(here?'focus-start':'focus-enter',startText,here?'play':'door','primary','',!!(here&&(!ok||pending||localOnline||loading())));
  return `<aside class="focus-sheet">
    <div class="focus-ticket"><div><b>${spot?pad(number):'—'}</b><small>${heading}</small></div>
     <svg aria-hidden="true" viewBox="0 0 96 98" class="focus-lamp">
      <path fill="#f5cc82" opacity=".14" d="M13 27h68l16 61H-6z"/>
      <path d="M48 22v58m-9-50v-7h18v7m20-5v27" fill="none" stroke="#f9d694" stroke-width="2.4"/>
      <circle cx="77" cy="54" r="2" fill="#f9d694"/>
      <path d="M7 27Q7 6 25 6h44q17 0 17 21z" fill="#44a286" stroke="#cfe1b4" stroke-width="1.7"/>
      <path d="M15 20q1-9 10-9h40" fill="none" stroke="#e3f4c9" stroke-width="2.5" stroke-linecap="round"/>
      <path fill="#ffe6a1" d="M15 28h63l-7 4H21zm8 55c3-7 13-7 20-8l3-7h4l3 7c8 1 17 1 20 8z"/>
      <path stroke="#f7d488" stroke-width="2.7" d="M21 86h55"/>
     </svg></div>
    <div class="focus-facts">
     <div>${ico('clock',17)} <span>${session?'本轮剩余':'专注时长'}</span><b id="focus-time">${clock(remaining())}</b></div>
     <div>${ico('learn',17)} <span>完成奖励</span><b>+16 学识点</b></div>
     ${peerNames.length?`<div class="focus-near">${ico('people',17)} <span>同桌　${esc(peerNames.join('、'))}</span></div>`:''}
    </div>
    ${together(used)}${action}
    ${session&&!stopped()?(confirmStop?
     `<p>结束本轮将无法获得奖励。</p><div class="row">${btn('focus-stop','确认结束','','danger small')+btn('focus-cancel','保留计时','','hollow small')}</div>`:
     btn('focus-confirm','提前结束','','hollow small')):''}
    <p>${note}</p>
   </aside>`;
 }
 function fingerprint(){
  const friends=shared()&&indoor===chosen?onlineFriends().map(f=>[f.id,f.name]):null;
  return JSON.stringify([!!shared(),loading(),session?.id,session?.seat,shared()?.busy,shared()?.inbox,chosen,number,friends]);
 }
 function page(){
  prepare();if(!chosen)selectRoom(validRoom(indoor)?indoor:session?.room||'read');
  const used=occupied(chosen);
  if(!seat(chosen,number)||used.has(number))number=nearest(chosen,seat(chosen,number));
  const tabs=Object.keys(halls).map(id=>{
   const left=chairs(id).length-occupied(id).size-(session?.room===id&&session.seat?1:0);
   return `<button data-act="focus-room" data-val="${id}" aria-pressed="${chosen===id}">
    <b>${halls[id].name}</b><small>${id===indoor?'本馆 · ':''}${left>0?left+' 空座':'已满座'}</small></button>`;
  }).join('');
  const sum=(profile.focusCount||0)*25;
  const line=shared()?'在线自习':loading()?'正在连接':stopped()?'等待重连':'单人自习';
  const jump=shared()?btn('page','同学录','people','minor small','online'):btn('page','联机自习','people','minor small','online');
  signature=fingerprint();
  return `<div class="focus-page">${sectionTop(line+'　/　已专注 '+sum+' 分钟','自习选座',jump)}
   ${invitationRows()}<div class="focus-tabs">${tabs}</div>
   <div class="focus-body">${plan(used)}${sheet(used)}</div></div>`;
 }
 function redraw(){
  if(panelKey!=='focus')return;
  const wrap=document.querySelector('#page .focus-page');
  if(!wrap)return;
  const target=document.activeElement?.dataset;
  const before=target?.act,val=target?.val;
  wrap.outerHTML=page();
  if(before?.startsWith('focus-')){
   const after=[...document.querySelectorAll('#page .focus-page button')].find(el=>el.dataset.act===before&&el.dataset.val===val);
   after?.focus({preventScroll:true});
  }
 }
 function unmount(){
  chosen='';number=0;confirmStop=false;signature='';
 }

 function visit(room,n=0){
  if(!validRoom(room))return;
  if(indoor!==room)enterRoom(room,halls[room].stop,true);
  if(indoor!==room)return;
  selectRoom(room,n);
  if(panelKey==='focus')redraw();else openPage('focus');
 }
 function onInvite(kind,peer){
  if(kind!=='study')return;
  const room=validRoom(peer?.room)?peer.room:validRoom(indoor)?indoor:'read';
  const origin=seat(room,onlineSeats(room).find(p=>p[1]===peer?.id)?.[0]);
  visit(room,nearest(room,origin||(Number.isFinite(peer?.x+peer?.y+peer?.z)?peer:null),origin?.id));
 }
 function findAisle(spot){
  for(const r of [.84,1.08,1.34,1.69])for(const da of [0,.36,-.36,.78,-.78,1.3,-1.3]){
   const a=spot.yaw+da,x=spot.x-Math.sin(a)*r,z=spot.z-Math.cos(a)*r;
   if(passable(x,z,.39,spot.y)&&Math.abs(floorAt(x,z,spot.y)-spot.y)<.12)
    return {x,z,yaw:Math.atan2(spot.x-x,z-spot.z)};
  }
 }
 function framing(spot,shot=0){
  if(shot===2)return 0;
  // Choose the outer end of the desk on BOTH sides of each table so
  // classmates are behind the reader, rather than obscuring the camera.
  const side=spot.col<(spot.desk.startsWith('W')?1.5:1)?-1:1;
  const along=spot.desk.startsWith('C')?-Math.sin(spot.yaw):Math.cos(spot.yaw);
  return side*Math.sign(along)*(shot===1?2.53:.82);
 }
 function settle(){
  const spot=session&&seat(session.room,session.seat);
  if(!spot||session.room!==indoor||active()||activeScene!=='walk')return;
  clearTimeout(release);release=null;confirmStop=false;
  const landing=findAisle(spot);
  if(landing)placeWalker(landing.x,landing.z,landing.yaw,-.17);
  startActivity({kind:'focus',timer:session.id,spot,angle:framing(spot),tilt:0,shot:0,drawer:'',quiet:false});
  // The student may switch immediately to a textbook tab, before the next
  // requestAnimationFrame. Make the seated pose available to the heartbeat.
  if(session.shared&&typeof localAvatar==='function')net.update(localAvatar(),0);
  refreshClock();
 }
 async function start(){
  if(pending||!number||!validRoom(chosen)||chosen!==indoor||stopped()||loading())return;
  const room=chosen,n=number,saved=owner;
  if(occupied(room).has(n)){redraw();return}
  if(selfAt(room,n)&&(!shared()||session.shared)){settle();return}
  if((shared()&&!session)||session?.shared){
   pending=true;redraw();
   const payload={op:session?'sit':'start',room,seat:n,id:session?.id||''};
   let r;
   try{
    r=await net.act('study',payload);
    if(r.code==='walk'&&indoor===room){
     // An enterRoom() may have preceded the next 125 ms position frame.
     await new Promise(resolve=>setTimeout(resolve,340));
     if(owner===saved&&indoor===room&&panelKey==='focus')r=await net.act('study',payload);
    }
   }finally{pending=false}
   if(owner!==saved||saved!==profile)return;
   if(!r.ok){
    if(r.code==='taken')number=nearest(room,seat(room,n),n);
    toast(r.message||'暂时没能选中该座位，请再试一次。','hint');redraw();return;
   }
   apply(r.mine,r.now);
   if(!selfAt(room,n))return;
   if(indoor!==room||panelKey!=='focus'){deferRise();return}
  }else if(!shared()){
   const t=now();
   session=session?{...session,room,seat:n}:{
    id:'local_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,11),
    start:t,due:t+duration,room,seat:n,shared:false
   };
   saveSolo();queue();
  }else return;
  settle();
 }
 async function abandon(){
  if(!session||pending||stopped())return;
  const current=session;
  if(current.shared){
   pending=true;
   const r=await net.act('study',{op:'stop',id:current.id});
   pending=false;
   if(!r.ok){toast(r.message,'hint');return}
   if(current.id!==session?.id&&session)return;
   apply(null,r.now);
  }else{
   session=null;saveSolo();clearTimeout(wake);
  }
  clearTimeout(release);release=null;confirmStop=false;
  if(active())resetActivity();
  redraw();refreshClock();toast('已结束本轮，未获得学识点。','clock');
 }
 function deferRise(){
  if(!session?.seat)return;
  clearTimeout(release);
  const key=session.id;
  release=setTimeout(async()=>{
   release=null;
   if(active()||session?.id!==key||!session.seat||owner!==profile)return;
   if(session.shared){
    if(!shared())return;
    const r=await net.act('study',{op:'rise',id:key,room:session.room,seat:session.seat});
    if(r.ok&&!active()&&session?.id===key)apply(r.mine,r.now);
   }else{session.seat=null;saveSolo()}
   if(panelKey==='focus')redraw();
  },3000);
 }
 function end(){
  if(!active()||!session||session.id!==mode.timer||!session.seat)return;
  deferRise();
  toast('计时继续，3 秒内可以回到原座。','clock',2300);
 }
 function offers(add){
  // Leaving Lingxi seat 19 also puts the walker within reach of the
  // gallery's engineering note. Keep the promised three-second shortcut.
  if(session?.seat&&session.room===indoor&&release&&!stopped()){
   add('回到 '+pad(session.seat)+' 座 · '+clock(remaining()),'clock',.04,settle);return;
  }
  if((shared()?.inbox||[]).length){
   add('查看自习邀请','mail',2.17,()=>openPage('focus'));return;
  }
  if(!validRoom(indoor))return;
  const room=indoor;
  const n=nearest(room,walker),s=seat(room,n);
  const close=s&&dist2(walker.x,walker.z,s.x,s.z)<2.7&&Math.abs(s.y-walker.y)<.47;
  add(close?'选座自习 · '+pad(n)+' 座':session?'自习 · '+clock(remaining()):'选座自习 · 25 分钟',
   'clock',close?1.4:5.8,()=>visit(room,n));
 }
 function pose(q){
  if(!active()||!session?.seat||mode.timer!==session.id||indoor!==session.room)return;
  const {x,y,z,yaw}=mode.spot;
  Object.assign(q,{x,y,z,yaw,action:'sit',studying:true,activity:'专注自习'});
 }
 function peers(crowd){
  if(!validRoom(indoor)||!shared())return crowd;
  const rows=onlineSeats(indoor);
  if(!rows.length)return crowd;
  // Server seat coordinates are canonical in every line. Never infer an
  // anonymous reader's identity or invent a study buddy for an empty seat.
  if(roster!==social()||rosterRoom!==indoor){
   roster=social();rosterRoom=indoor;actors.clear();
   const visible=new Map((roster.people||[]).map(c=>[c.id,c]));
   for(const [n,id] of rows){
    const spot=seat(indoor,n),p=visible.get(id);
    if(!spot||!p||!id)continue;
    const {x,y,z,yaw}=spot;
    actors.set(id,{id,name:p.name,title:p.title,color:p.color,extra:p.extra,look:p.look||0,
     x,y,z,yaw,room:indoor,action:'sit',studying:true});
   }
  }
  if(!actors.size)return crowd;
  // Defer to a newer movement frame if a same-line classmate just stood up.
  const moving=new Set();
  for(const p of crowd)if(actors.has(p.id)&&!p.studying)moving.add(p.id);
  const readers=[];
  for(const p of actors.values())if(!moving.has(p.id))readers.push(p);
  for(const p of crowd)if(!actors.has(p.id)||moving.has(p.id))readers.push(p);
  return readers;
 }
 function view(){
  if(!active()||!mode.spot)return;
  const {x,y,z,yaw}=mode.spot,dx=Math.sin(yaw),dz=Math.cos(yaw);
  const aspect=camera.aspect;
  if(mode.shot===2){
   const a=yaw+mode.angle;
   // Keep both pages in view in portrait without placing the lower edge
   // of the book behind the controls in landscape.
   const portrait=Math.max(0,Math.min(1,(1.26-aspect)/.72));
   const forward=.18-.132*portrait,aim=.378+.048*portrait;
   const px=x+dx*forward,pz=z+dz*forward;
   const fov=Math.min(98,Math.max(58,Math.atan(.505/aspect)*360/Math.PI));
   gaze(px,y+1.27+.105*portrait,pz,px+Math.sin(a)*aim,y+.76+.12*portrait+mode.tilt,pz+Math.cos(a)*aim,fov);
   return false;
  }
  const behind=mode.shot===1;
  const a=yaw+mode.angle,radius=behind?1.64:1.16;
  const eye=behind?2.22:1.54,forward=behind?.387:.195;
  const tx=x+dx*forward,tz=z+dz*forward;
  let dist=radius;
  // The end chairs in the galleries are nearest the wall. Avoid pushing
  // an orbit through the window when the camera is dragged in portrait.
  const center=rooms[session.room].x;
  const [w,d]=session.room==='read'?[10.38,11.17]:session.room==='future'?[10.18,10.03]:[12.9,11.48];
  const ax=Math.sin(a),az=Math.cos(a);
  for(const [delta,unit,edge] of [[tx-center,ax,w],[tz,az,d]]){
   if(Math.abs(unit)>.0001)dist=Math.min(dist,(edge-Math.sign(unit)*delta)/Math.abs(unit));
  }
  const fov=Math.min(behind?90:76,Math.max(50,Math.atan((behind?.36:.331)/aspect)*360/Math.PI));
  gaze(tx+ax*dist,y+eye+mode.tilt,tz+az*dist,tx,y+1.084,tz,fov);
  return true;
 }
 function rotate(dx,dy,touch=false){
  if(!active())return false;
  if(touch){
   dx=-dx;
   if(mode.shot!==2)dy=-dy
  }
  mode.angle-=dx;
  if(mode.shot===2)mode.angle=Math.max(-1.05,Math.min(1.05,mode.angle));
  mode.tilt=Math.max(-.19,Math.min(.64,mode.tilt+dy));
  return true;
 }
 function friendDrawer(){
  const names=onlineFriends();
  return `<div class="focus-drawer"><div class="spread"><strong>约好友来同桌</strong>
   ${btn('focus-hide','收起','x','hollow small')}</div>
   <p>好友收到 3 分钟有效的邀请后，可以自己选座、开始计时。</p>
   <div class="focus-friends">${names.length?names.map(f=>{
     const sent=inviteSent.has(f.id);
     return `<div class="spread"><span>${esc(onText(f.name,16))}</span>
      ${btn('focus-invite',sent?'已邀请':'邀请',sent?'check':'mail','minor small',f.id,sent)}</div>`;
    }).join(''):'<p>还没有在线好友。可以先在同学录里加好友。</p>'}</div></div>`;
 }
 function controls(){
  if(!active()||!session)return '';
  liveFlags=controlState();
  const time=remaining(),title=label(session.room,session.seat);
  const state=stopped()?(canRetry()?'已断线 · 重连后结算':'正在重连'):!time?'正在结算':session.shared?'在线自习':'单人自习';
  const box=mode.drawer==='friends'?friendDrawer():mode.drawer==='stop'?
   `<div class="focus-drawer"><strong>提前结束这轮自习？</strong><p>本轮不会获得学识点。只想暂时起身，可以退出镜头，保留计时。</p>
    <div class="row">${btn('focus-stop','确认结束','','danger small')+btn('focus-hide','继续自习','','primary small')}</div></div>`:'';
  const tools=mode.quiet?btn('focus-quiet','展开','eye','quiet small'):
   btn('focus-camera',['看同桌','看书页','看自己'][mode.shot],'eye','quiet small')+
   (stopped()?btn('focus-reconnect','重连','restart','quiet small','',!canRetry()):
    session.shared?btn('focus-friends','约好友','people','quiet small','',social().invisible):'')+
   btn('focus-quiet','收起','','quiet small')+(stopped()?'':btn('focus-confirm','提前结束','','quiet small'));
  return `<div class="focus-overlay${mode.quiet?' focus-quiet':''}">
    <div class="focus-live">
     <span id="focus-progress" style="--focus-arc:${(1-time/duration)*360}deg">${ico('book',18)}</span>
     <div><b role="timer" id="focus-time">${clock(time)}</b>
     <small>${state}　·　${title}</small></div></div>
    <div class="focus-tools">${tools}</div>${box}</div>`;
 }
 async function sendInvite(id){
  if(!session?.shared||!active()||inviteSent.has(id)||!onlineFriends().some(f=>f.id===id))return;
  const r=await net.act('study',{op:'invite',id:session.id,target:id});
  if(r.ok){
   inviteSent.add(id);
   setTimeout(()=>{inviteSent.delete(id);if(active()&&mode.drawer==='friends')drawActivity()},180000);
  }
  toast(r.ok?'已邀请好友来同桌自习。':r.message,'mail');
  if(active())drawActivity();
 }
 async function reply(id,accept){
  if(pending||!validId(id))return;
  pending=true;
  const r=await net.act('study',{op:'reply',id,accept});
  pending=false;
  if(!r.ok){toast(r.message,'hint');return}
  if(!accept||panelKey!=='focus')return;
  const place=seat(r.room,r.seat);
  if(!place)return;
  const near=nearest(r.room,place,r.seat);
  visit(r.room,near);
  toast(near?'已为你选中离好友近的空位，确认后开始。':'本馆已满，可以稍候或改选其他馆。','book');
 }
 function action(cmd,val){
  if(cmd==='focus-room'&&validRoom(val)){selectRoom(val);redraw()}
  if(cmd==='focus-seat'&&seat(chosen,+val)&&!occupied(chosen).has(+val)){number=+val;redraw()}
  if(cmd==='focus-beside'&&classmates(occupied(chosen)).some(([n])=>n===+val)){
   number=nearest(chosen,seat(chosen,+val),+val);redraw();
  }
  if(cmd==='focus-enter')visit(chosen,number);
  if(cmd==='focus-start')return start();
  if(cmd==='focus-join'||cmd==='focus-pass')return reply(val,cmd==='focus-join');
  if(cmd==='focus-stop')return abandon();
  if(cmd==='focus-confirm'||cmd==='focus-cancel'){
   if(active()){mode.drawer=cmd==='focus-confirm'?'stop':'';drawActivity()}
   else{confirmStop=cmd==='focus-confirm';redraw()}
  }
  if(!active())return;
  if(cmd==='focus-invite')return sendInvite(val);
  if(cmd==='focus-reconnect'&&stopped()&&canRetry()){
   if(typeof connectCampus==='function')connectCampus();else net.connect();
   return;
  }
  if(cmd==='focus-camera'){
   mode.shot=(mode.shot+1)%3;mode.tilt=0;
   mode.angle=framing(mode.spot,mode.shot);
  }
  if(cmd==='focus-quiet'){mode.quiet=!mode.quiet;mode.drawer=''}
  if(cmd==='focus-friends'||cmd==='focus-hide')mode.drawer=cmd==='focus-hide'?'':'friends';
  if(['focus-camera','focus-quiet','focus-friends','focus-hide'].includes(cmd))drawActivity();
 }
 function onEvent(e){
  if(!ready||!e)return;
  if(e.topic==='study'&&e.type==='invite')toast('收到好友的自习邀请，打开自习选座查看。','mail',5000);
  if(e.topic==='social'&&e.type==='update'){
   sync();
   if(panelKey==='focus'&&signature!==fingerprint())redraw();
   if(active()&&(mode.drawer==='friends'||liveFlags!==controlState()))drawActivity();
  }
 }
 function onStatus(s){
  if(!ready)return;
  if(!s.online&&active()&&mode.drawer)mode.drawer='';
  if(!s.online)sync();
  if(panelKey==='focus'&&signature!==fingerprint())redraw();
  if(active()&&(!s.online||!synced))drawActivity();
 }
 return {initialize,page,mount:refreshClock,unmount,action,onEvent,onStatus,onInvite,tick,offers,view,pose,peers,rotate,end,controls};
})();
