// Public locations are deliberately coarse. An icon on the map is pinned
// to a well-known meeting point, not to a remote player's actual position.
const campusDistricts=[
 ['主楼广场','main'],['西南门','west'],['南门','south'],['凌水湖','island'],['彩虹桥','bridge'],
 ['伯川图书馆','bo'],['令希图书馆','ling'],['西部校区','z2'],['西山生活区','xi'],['学生宿舍','xibed'],
 ['西山生活区','tower'],['西山生活区','stair'],['西山生活区','central'],['五史堂','five'],
 ['中心田径场','track'],['体育馆','gym'],['北山生活区','shan'],['北山生活区','seven'],['东山片区','shuiyi'],
 ['教学区','one'],['教学区','lab'],['教学区','hall'],['研教楼','grad'],['西部校区','zhiyuan']
].map(([name,id])=>({name,id,s:stop(id)})).filter(d=>d.s);
const districtStop=name=>campusDistricts.find(a=>a.name===name)?.id||'';
const indoorDistricts={class:'教学区',class_two:'教学区',class_z1:'教学区',class_z2:'西部校区',class_grad:'研教楼',dorm:'学生宿舍',read:'伯川图书馆',lingread:'令希图书馆',five:'五史堂',fivebase:'五史堂',five2:'五史堂',five3:'五史堂',canteen:'西山生活区',shuiyi:'东山片区',seven:'北山生活区',westfood:'西部校区',westfood2:'西部校区',future:'西山生活区'};
function campusArea(x,z,room){
 if(room)return indoorDistricts[room]||'教学区';
 let best=Infinity,name='主楼广场';
 for(let a of campusDistricts){
  let d=dist2(x,z,a.s.x,a.s.z);
  if(d<best){best=d;name=a.name}
 }
 return name;
}
function publicActivity(q){
 if(mode)return ({wed:'南门拍照',camera:'校园摄影',lab:'实验课',focus:'专注自习',bus:'坐校车',sit:'休息',lecture:'听讲座',run:'操场跑圈',guard:'问路',kitty:'摸猫',debate:'围观校园猫'})[mode.kind]||'自由探索';
 if(['lesson','school'].includes(panelKey))return '上课学习';
 if(panelKey==='bridgegame')return '合作搭桥';
 if(panelKey==='lunch')return '试菜';
 if(walker.fly)return '飞行';
 if(walker.bike)return '骑车';
 if(q.room)return q.room==='dorm'?'在宿舍':'室内参观';
 return '自由探索'
}
function drawCommunityMap(g,X,Z,w,h,m){
 if(m.group!=='全部'||m.query)return;
 let used=[];
 for(const o of net.social().areas){
  const id=districtStop(o.area),s=stop(id);if(!s||o.count<1)continue;
  const x=X(s.x),y=Z(s.z)+16;
  if(x<12||x>w-12||y<10||y>h-12||used.some(([u,v])=>abs(x-u)<39&&abs(y-v)<21))continue;
  used.push([x,y]);
  const text=String(o.count);g.font='bold 11px sans-serif';
  const a=g.measureText(text).width*.5+11;
  g.fillStyle='#106357';g.strokeStyle='#fffbe6';g.lineWidth=1.6;
  g.beginPath();g.roundRect(x-a,y-10,2*a,20,10);g.fill();g.stroke();
  g.fillStyle='#9fe8bb';g.beginPath();g.arc(x-a+7,y,2.4,0,TAU);g.fill();
  g.fillStyle='#fff';g.fillText(text,x+3.5,y+.7);
  m.last.push([x-a,y-10,x+a,y+10,id]);
 }
}
let socialTab='world',socialFocus='',socialFilter='',socialDirty=false,communityTick=0,contactStamp='';
let directoryScroll=null;
let pendingPhoto='',photoUntil=0,nowChatting=false,pendingJoinURL='';
const chatHistory=[],chatBubbles=new Map(),nameNodes=new Map(),tagList=[];
const net=createCampusNetwork(statusChanged,receiveMessage,receiveNotice);
const socialKinds={friend:'加为好友',team:'一起组队',photo:'一起合影'};
let lastStatus='offline',joinCampus=net.worldAvailable();
function statusChanged(state){
 if(state.chatError)toast(state.chatError,'chat');
 if(state.state!==lastStatus){
  if(activeScene==='walk'&&state.state!=='connecting')toast(state.message,'people',3400);
  if(state.online&&state.guest)pauseProgress('访客进度仅保留在本页。');
  if(state.canJoinGuest||!state.online&&socialTab==='invite')socialTab='world';
  lastStatus=state.state;overlayStamp='';
  for(const p of pluginList)p.onStatus?.(state);
  if(state.state==='offline'||state.state==='error'){
   hideChat();chatHistory.length=0;chatBubbles.clear();tagList.length=0;nameNodes.clear();
   dom('overhead').replaceChildren();dom('chatHistory').replaceChildren();socialFocus=socialFilter=pendingPhoto='';directoryScroll=null;
   dom('chatLine').replaceChildren();dom('chatRecent')?.replaceChildren();
   dom('say').value='';
   if(panelKey==='contact'||panelKey==='report'||state.canJoinGuest&&!panelKey&&!mode&&!creator&&activeScene==='walk')
    openPage('online')
  }
  renderChatDock()
 }
 if(nowChatting)put('chatOnline',state.online?displayOnlineCount(state,net.social())+' 人在线':state.message);
 socialDirty=true;
}
function receiveNotice(e){
 if(e.topic==='social'){
  socialDirty=true;
  if(e.type==='posePhoto')modulesUI.album?.onEvent?.(e);
  const photoPeer=e.kind==='photo'&&(e.type==='request'||e.type==='accepted')&&e.from?.id;
  if(e.type!=='update'&&e.message)toast(e.message,'people',5100,photoPeer);
  if(e.type==='request'){soundCue('pop');overlayStamp=''}
  if(e.type==='accepted'&&e.kind==='photo'&&e.from?.id){
   pendingPhoto=e.from.id;photoUntil=Date.now()+120000;
   toast('合影约好了。在「同学在线」点一起拍照。','camera',6400,pendingPhoto)
  }
  if(e.type==='update'){
   for(const p of pluginList)p.onEvent?.(e);
   const blocked=new Set(net.social().blocked.map(p=>p.id));
   if(pendingPhoto&&(blocked.has(pendingPhoto)||net.social().invisible||Date.now()>=photoUntil||
      !net.social().people.some(p=>p.id===pendingPhoto)))pendingPhoto='';
   if(blocked.size){
    const before=chatHistory.length;
    for(let i=chatHistory.length-1;i>=0;i--)if(blocked.has(chatHistory[i].id))chatHistory.splice(i,1);
    for(const id of blocked)chatBubbles.delete(id);
    if(before!==chatHistory.length){
     renderChatDock();
     if(nowChatting)showChatLog(false);else dom('chatHistory').replaceChildren()
    }
   }
  }
 }else for(const p of pluginList)p.onEvent?.(e);
}
function connectCampus(value,guest=false){
 if(indoor==='dorm'){toast('请先从本机寝室回到校园再加入联机。','home');return}
 net.update(localAvatar(),0);const ans=guest?net.connectGuest():net.connect(value);
 pendingJoinURL=ans.open||'';
 if(!ans.ok)toast(ans.message,'people',5200);
 if(ans.ok)joinCampus=true;
 if(panelKey==='online')openPage('online',{keep:true})
}
function disconnectCampus(){
 if(indoor==='dorm')exitRoom();
 joinCampus=false;net.disconnect();socialTab='world';
 if(panelKey)openPage('online')
}
function chatChannel(){
 const s=net.social();
 if(indoor==='dorm')return 'dorm-'+(s.dorm?.visit?.created||s.dorm?.home?.created||'');
 return s.split?'line-'+s.line:'campus'
}
function channelMessages(){
 const current=chatChannel();
 return chatHistory.filter(c=>c.channel===current)
}
let previewTimer=0,previewMessage=null,dockMessages=null;
function renderChatDock(){
 const dock=dom('chatDock');
 if(!dock)return;
 dock.hidden=!net.status().online;
 if(dock.hidden||nowChatting||!profile.chatBanners){
  previewMessage=null;clearTimeout(previewTimer);dock.classList.remove('preview')
 }
 if(dock.hidden){dockMessages=null;return}
 const s=net.social();
 put('chatScope',indoor==='dorm'?'寝室频道':s.split?'第 '+s.line+' 线':'同学频道');
 put('chatVerb',s.invisible?'查看':'聊天');
 const rows=[],line=dom('chatLine');
 if(profile.chatBanners){
  const channel=chatChannel();
  for(let i=chatHistory.length-1;i>=0&&rows.length<3;i--){
   if(chatHistory[i].channel===channel)rows.unshift(chatHistory[i])
  }
 }
 const latest=rows[rows.length-1];
 if(latest!==previewMessage)dock.classList.remove('preview');
 const label=dom('chatScope').textContent+' · '+dom('chatVerb').textContent;
 if(dock.ariaLabel!==label)dock.setAttribute('aria-label',label);
 line.hidden=!latest;
 // Roster and movement updates refresh this dock too. Keep the same
 // text nodes (and live-region announcements) until a message changes.
 if(rows.length===dockMessages?.length&&rows.every((c,i)=>c===dockMessages[i]))return;
 dockMessages=rows;
 const rowClass=c=>c?.own?'chat-summary own':'chat-summary';
 const summary=c=>'<b>'+esc(c.own?'我':c.name)+'</b><span>'+esc(c.text)+'</span>';
 dom('chatRecent').innerHTML=rows.slice(0,-1).map(c=>'<span class="'+rowClass(c)+'">'+summary(c)+'</span>').join('');
 line.className=rowClass(latest);
 line.innerHTML=latest?summary(latest):''
}
function receiveMessage(c){
 if(net.social().blocked.some(p=>p.id===c.id))return;
 c.channel=chatChannel();
 c.at=new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false});
 chatHistory.push(c);if(chatHistory.length>80)chatHistory.shift();
 chatBubbles.set(c.id,{msg:c.text,until:performance.now()+5800});
 if(c.own)count('chat');
 if(nowChatting)showChatLog(c.own,c);
 else{
  renderChatDock();
  if(touched&&profile.chatBanners&&!panelKey&&!mode&&activeScene==='walk'){
   const dock=dom('chatDock');
   if(!dock||dock.hidden)return;
   previewMessage=c;dock.classList.add('preview');
   clearTimeout(previewTimer);
   previewTimer=setTimeout(()=>{dock.classList.remove('preview');previewMessage=null},4800)
  }
 }
}
function showChatLog(snap=false,added=null){
 const a=dom('chatHistory'),end=a.scrollHeight-a.scrollTop-a.clientHeight<66,old=a.scrollTop;
 const history=channelMessages();
 const row=c=>`<article class="say-line ${c.own?'own':''}"><div>${c.own?'我':btn('contact',c.name,'','',c.id)}<small>${esc(c.at)}</small></div><p>${esc(c.text)}</p></article>`;
 // Keep previous names interactive and avoid announcing up to 80 old lines
 // to assistive technology for every new message on a busy public world.
 if(added&&a.firstElementChild?.classList.contains('say-line')){
  if(a.childElementCount>=history.length)a.firstElementChild.remove();
  a.insertAdjacentHTML('beforeend',row(added))
 }else a.innerHTML=history.map(row).join('')||'<p class="chat-welcome">聊天记录仅在本次连接期间保留。</p>';
 a.scrollTop=(snap||end)?a.scrollHeight:old;
}
function hideChat(){
 if(!nowChatting)return;
 nowChatting=false;dom('chatBox').hidden=true;dom('say').blur();dom('hud').classList.remove('typing','chat-keyboard');releaseMotion();
 renderChatDock()
}
function fitChatInput(){
 if(!nowChatting)return;
 const vv=window.visualViewport||{height:innerHeight,offsetTop:0},box=dom('chatBox');
 const height=floor(vv.height),full=document.body.clientHeight;
 const log=dom('chatHistory'),resize=box.style.getPropertyValue('--keyboard')!==height+'px';
 // Keep following the latest reply as the keyboard opens. Do not jump to
 // the bottom when someone is scrolling back through older messages.
 const follow=resize&&log.scrollHeight-log.scrollTop-log.clientHeight<32;
 dom('hud').classList.toggle('chat-keyboard',height<280||max(innerHeight,full)-height>48);
 if(resize)box.style.setProperty('--keyboard',height+'px');
 box.style.setProperty('--shift',max(0,round(full-vv.height-vv.offsetTop))+'px');
 if(follow)log.scrollTop=log.scrollHeight
}
function chatAllowed(){
 return activeScene==='walk'&&!creator&&(!mode||mode.kind==='dorm'&&mode.spot);
}
function openChat(){
 toursUI.dismiss();
 if(!net.status().online){openPage('online');return}
 if(!chatAllowed())return;
 freeMouse.release();closePage();releaseMotion();dom('chatLine').hidden=true;
 clearTimeout(previewTimer);previewMessage=null;dom('chatDock')?.classList.remove('preview');
 nowChatting=true;dom('chatBox').hidden=false;dom('hud').classList.add('typing');
 const s=net.social();
 put('chatHeading',dom('chatScope').textContent);
 put('chatOnline',displayOnlineCount(net.status(),s)+' 人在线');
 put('chatNote',s.invisible?'隐身中，只能阅读消息。':indoor==='dorm'?'只发给同一间寝室的人。':s.split?'本线公开 · 每条最多 120 字':'全校公开 · 请勿发送个人隐私');
 dom('say').disabled=dom('chatForm').querySelector('button').disabled=!!s.invisible;showChatLog(true);
 fitChatInput();if(!s.invisible)dom('say').focus({preventScroll:true})
}
function sendChat(e){
 e.preventDefault();if(!nowChatting)return;
 const input=dom('say'),out=net.say(input.value);
 if(!out.ok)toast(out.message,'chat');else input.value='';
 input.focus({preventScroll:true})
}
function visibleCard(id){
 const s=net.social();
 // Never fall back to a stale movement snapshot after a visibility change.
 return s.enabled?s.blocked.find(p=>p.id===id)||s.people.find(p=>p.id===id)||s.friends.find(p=>p.id===id):
   net.peers().find(p=>p.id===id);
}
function showContact(id){
 if(!visibleCard(id))return toast('这位同学已经离开了','people');
 if(panelKey!=='report')directoryScroll=panelKey==='online'?dom('page').scrollTop:null;
 socialFocus=id;openPage('contact')
}
function contactState(){
 const s=net.social(),has=list=>list.some(o=>o.id===socialFocus);
 return JSON.stringify([visibleCard(socialFocus),s.enabled,has(s.friends),has(s.blocked),has(s.team),!!s.dorm?.home,s.openVisits?.includes(socialFocus)])
}
function canTravelTo(s,p){
 return p.online!==false&&(!s.enabled||p.canMeet||s.openVisits?.includes(p.id))
}
function contactPage(s,p){
 const back=btn('returnRoster','同学在线','back','hollow small');
 if(!p)return sectionTop('同学的玉兰卡','对方已经离开',back);
 const friend=s.friends.some(o=>o.id===p.id),blocked=s.blocked.some(o=>o.id===p.id),teammate=s.team.some(o=>o.id===p.id);
 if(blocked)return sectionTop('已屏蔽的同学',p.name,back)+btn('unblock','解除屏蔽','check','hollow',p.id);
 const label=[p.online===false?'离线':p.area||'身边的同学',friend?'好友':'',teammate?'同游队友':''].filter(Boolean).join(' · ');
 let content=sectionTop(label,'同学的玉兰卡',back)+campusCard(p);
 const action=(cmd,n,icon,cls='minor')=>btn(cmd,n,icon,cls+' small',p.id);
 const offline=p.online===false,meetable=canTravelTo(s,p);
 if(!offline)content+=`<div class="row wrap center card-tools">
  ${s.enabled?action('hello','打招呼','wave','primary'):'早上好！'}
  ${s.enabled&&!friend?action('befriend','加好友','person'):''}
  ${s.enabled&&!teammate?action('askTeam','组队邀请','people'):''}
  ${s.enabled?action('askPhoto','合影邀请','camera'):''}
  ${meetable?action('meet','传送到身边','pin'):districtStop(p.area)?btn('locate','去同一区域','map','minor small',districtStop(p.area)):''}
  ${s.dorm?.home?action('dorm-invite','邀来串寝','home'):''}</div>`;
 if(!offline&&s.enabled)content+=`<p class="muted">${esc(p.activity||'自由探索')} · ${meetable?'可直接传送到这位同学身边。':'暂未开放传送，可先组队或约在附近地标。'}</p>`;
 if(!offline&&!s.enabled)content+='<p class="muted">兼容房间会向全员同步游戏位置。好友、屏蔽和举报请使用主世界。</p>';
 if(s.enabled)content+=`<div class="row wrap card-tools">${friend?action('removeFriend','移除好友','x','hollow'):''}${offline?'':action('report','举报','flag','hollow')+action('block','屏蔽','x','danger')}</div>`;
 return content;
}
function peopleList(rows){
 const s=net.social();
 const key=socialFilter.trim().toLowerCase();
 const a=rows.filter(p=>!key||[p.name,p.id,p.area,p.college,p.major,p.year,p.role,p.title,p.motto].some(v=>String(v||'').toLowerCase().includes(key)));
 return a.map(p=>{
  const c=avatars.colors[p.color%8]||'#558277';
  const state=p.online===false?'离线':p.area||roomTitle(p.room||'')||'校园漫游';
  const detail=[p.year?p.year+' 级':'',p.major||p.college||p.role].filter(Boolean).join(' · ')||p.title||'凌水新同学';
  const travel=canTravelTo(s,p)?btn('meet','传送','pin','minor small visit-player',p.id):'';
  return `<div class="person-entry"><button class="person-row" data-act="contact" data-val="${esc(p.id)}" aria-label="查看${esc(p.name)}的玉兰卡">
  <i aria-hidden="true" style="--avatar:${typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)?c:'#448777'}">${esc(Array.from(p.name||'凌')[0])}</i>
  <span><b>${esc(p.name)}</b><small class="player-id">ID ${esc(p.id)}</small><small class="person-detail">${esc(detail)}</small></span>
  <em>${esc(state)}<small>${esc(p.activity)}</small></em><span class="roster-card-link">玉兰卡${ico('right',14)}</span></button>${travel}</div>`
 }).join('')||'<p class="empty">'+(key?'没找到这位同学。':'这里暂时只有你。邀请朋友一起逛逛吧。')+'</p>';
}
function socialRows(){
 const s=net.social();
 return !s.enabled?net.peers():socialTab==='friends'?s.friends:socialTab==='team'?s.team.filter(o=>o.id!==net.status().id):s.people;
}
// Separate from the live directory: a past visit grants no card, location
// or invitation actions. An older host can omit the entire section.
function recentLogins(s){
 if(socialTab!=='world'||!Array.isArray(s.recentLogins))return '';
 const rows=s.recentLogins.slice(0,5).map(p=>{
  if(!/^p_[0-9a-f]{22}$/.test(p?.id)||!Number.isSafeInteger(p.time)||p.time<=0||p.time>253402271999)return '';
  const iso=new Date(p.time*1000).toISOString();
  const local=new Date((p.time+8*3600)*1000).toISOString();
  return `<li><span><b>${esc(p.name||'同学')}</b><small>ID ${esc(p.id)}</small></span>
   <time datetime="${iso}">${local.slice(0,10)} ${local.slice(11,16)}</time></li>`
 }).join('');
 return `<div class="chapter spread"><h3>最近登录</h3><small>北京时间</small></div>
  ${rows?'<ul>'+rows+'</ul>':'<p class="muted">暂时没有其他同学的公开登录记录。</p>'}`;
}
function currentInvites(s){
 let html='';
 if(s.inbox.length)html+='<div class="chapter"><h3>收到的邀请</h3></div>';
 for(let item of s.inbox){
  const note=item.kind==='team'?'同意后将尝试前往对方身边。组队期间，队员可互相会合。':
   item.kind==='photo'?'同意后将尝试前往合影，双方可在 2 分钟内互相会合。':
   s.share?'你已开启好友会合，新好友也能获得你的游戏位置。':'成为好友后，你可以在「隐私」里选择是否开放游戏内会合。';
  html+=`<article class="noteline spread invite-row"><div><small>${esc(socialKinds[item.kind])}</small><h4>${btn('contact',item.from.name,'','',item.from.id)}</h4></div>
   <div class="row wrap">${btn('decline','婉拒','','hollow small',item.id)}${btn('accept','同意','check','primary small',item.id)}</div>
   <small class="invite-note">${note}</small></article>`
 }
 if(pendingPhoto&&Date.now()<photoUntil&&visibleCard(pendingPhoto)){
  html+=`<div class="spread noteline"><p>和 ${esc(visibleCard(pendingPhoto).name)} 的合影邀请已确认。</p>${btn('joinPhoto','一起拍照','camera','primary small',pendingPhoto)}</div>`
 }
 if(s.study?.inbox?.length)html+=btn('page','自习邀请 · '+s.study.inbox.length,'book','minor small','focus');
 if(s.dorm?.inbox?.length)html+=btn('page','寝室邀请 · '+s.dorm.inbox.length,'home','minor small','dorm');
 return html;
}
function districtList(s){
 return `<div class="district-list">${s.areas.map(a=>{
  const id=districtStop(a.area);
  const activities=[...new Set(s.people.filter(p=>p.area===a.area).map(p=>p.activity).filter(Boolean))].slice(0,2);
  return `<button data-act="teleport" data-val="${esc(id)}" ${id?'':'disabled'}><div class="spread"><strong>${esc(a.area)}</strong><b>${a.count} 人</b></div><small>${esc(activities.join(' · ')||'校园生活')}</small></button>`
 }).join('')}</div>`;
}
function sharePanel(){
 const url=net.invite();
 return sectionTop('面向同学的链接','邀请同学',btn('online','返回','back','hollow small'))+
 `<section class="tile share-card"><div id="shareCode"></div><h3>${net.worldAvailable()?'邀请同学加入主世界':'私有房间邀请'}</h3>
 <p>${url.includes('127.0.0.1:')?'当前链接只在本机有效。请让房主通过局域网地址或自己的 HTTPS 域名开放游戏。':url.startsWith('https')?'同学从这个地址进入。请只发给你想邀请的人。':'让同学和房主连在同一个可信的局域网，在手机浏览器中打开。'}</p>
 <input id="inviteText" value="${esc(url)}" readonly aria-label="邀请地址"><div class="row wrap center">${btn('copyRoom','复制链接','copy','minor small')}${navigator.share?btn('shareRoom','分享给同学','people','primary small'):''}</div></section>`
}
function displayOnlineCount(a,s){
 return a.online?Math.max(a.count,s.presenceCount||0):0
}
function worldMarkup(s,a){
 const f=s.friends.filter(p=>p.online).length;
 const roomName=net.worldAvailable()?'主世界':s.enabled?'邀请房间':'兼容房间';
 let html=`<div class="world-status"><div><small>${roomName}${s.split?'　/　第 '+s.line+' 线':''}${s.invisible?'　/　隐身':''}${s.packed?'　/　省流':''}</small>
 <h3><strong id="onlineTotal" title="退出后人数保留 3 分钟">${displayOnlineCount(a,s)}</strong> <span>人在线　·　<span id="friendTotal">${f}</span> 位好友${a.temporary?'　·　临时访客':''}</span></h3>
 <div id="myPlayerId">我的 ID　${esc(a.id)}</div></div>
 <div class="row wrap">${btn('chat','聊天','chat','gilded small')}${btn('inviteRoom','邀请同学','copy','quiet small')}</div></div>`;
 html+=currentInvites(s);
 if(s.enabled)html+=`<div class="chips soc-tabs">${[['world','全校'],['areas','区域'],['friends','好友'],['team','队伍 '+(s.team.length||'')],['privacy','隐私']].map(([id,n])=>btn('socialTab',n,'',socialTab===id?'chosen':'',id)).join('')}</div>`;
 if(s.enabled&&socialTab==='privacy'){
  html+=`<div class="tile pref-stack">${switchRow('invisible','隐身','隐藏玉兰卡与角色，退出队伍并取消好友、组队及合影邀请。隐身时只读聊天。'+(s.recentLogins?'同时移除最近登录记录。':''),s.invisible,'privacy')}
  ${switchRow('share','向好友开放会合','仅游戏内位置，不读取设备定位。',s.share,'privacy')}
  ${s.openVisits?switchRow('strangers','允许同学找我和陌生人邀请','同学可看见远处的绿点并传送到你身边。关闭后，只有获准会合的同学能传送，只有好友能邀请你。',s.strangers,'privacy'):
    switchRow('strangers','允许陌生人邀请','关闭后仅好友可以邀请你参与活动。',s.strangers,'privacy')}
  ${typeof s.packed==='boolean'?switchRow('packed','联机省流','压缩收到的附近同学移动数据，人数和刷新速度不变。此浏览器会记住选择。',s.packed,'dataSaver'):''}</div>
  ${modulesUI.transfer?btn('page','更换设备','lock','hollow small','transfer'):''}
  <h3 class="chapter">已屏蔽</h3>${s.blocked.map(p=>`<div class="record spread"><span>${esc(p.name)}</span>${btn('unblock','解除屏蔽','','hollow small',p.id)}</div>`).join('')||'<p class="muted">暂时没有屏蔽任何人。</p>'}`;
  if(s.split)html+='<div class="chips">'+s.lines.map(l=>btn('changeLine','第 '+l.line+' 线　'+l.count+' 人','',l.line===s.line?'chosen':'',l.line)).join('')+'</div>';
 }else{
  if(s.enabled&&socialTab==='areas'){
   html+=`<div class="chapter spread"><h3>大家在哪儿</h3>${btn('map','看地图','map','hollow small')}</div><p class="muted">点区域前往附近地标。名册只统计真人，同屏优先显示身边 ${s.viewLimit||49} 位同学。</p>`+districtList(s);
   return html;
  }
  if(s.enabled&&socialTab==='team'){
   html+=`<div class="spread chapter"><h3>同游小队</h3>${s.team.length?btn('leaveTeam','退出队伍','x','hollow small'):btn('socialTab','去邀请人','people','minor small','world')}</div>
    <p class="muted">最多 6 人。点玉兰卡邀请组队，接受邀请后可以互相会合。</p>`;
  }
  if(s.enabled&&socialTab==='friends')html+='<p class="muted">好友信息保存在这台房主服务器。使用同一浏览器回来还会记得你。</p>';
  html+=`<div class="chapter spread"><h3>${s.enabled?({world:'在线同学',friends:'好友名册',team:'队员'})[socialTab]:'同一房间'}</h3>${btn('page','我的玉兰卡','person','hollow small','profile')}</div>
   <p class="roster-hint">${s.openVisits?'点「传送」到同学身边。可在「隐私」里关闭公开寻人。':'点昵称或头顶的名字查看玉兰卡。'}</p>
   <label class="find">${ico('search',16)}<input id="peopleQuery" type="search" maxlength="64" value="${esc(socialFilter)}" autocomplete="off" placeholder="${s.enabled?'搜昵称、ID、学院、专业、年份或区域':'搜昵称或 ID'}" aria-label="搜索同学"></label>
   <div id="peopleList">${peopleList(socialRows())}</div>`;
  if(s.enabled&&socialTab==='world')html+='<section id="recentLogins">'+recentLogins(s)+'</section>';
 }
 return html;
}
function communityPage(key){
 const a=net.status(),s=net.social(),p=visibleCard(socialFocus);
 if(key==='report')return sectionTop('仅发送给房主','举报 '+(p?.name||'该同学'),btn('contact','返回','back','hollow small',socialFocus))+
  `<div class="tile report-form"><p>请描述发生的情况、地点或时间，不要写个人隐私信息。房主会收到双方的游戏标识和这段说明。</p><textarea id="reportText" maxlength="120" aria-label="举报说明" placeholder="用 1 至 120 字描述发生了什么"></textarea>
  ${btn('submitReport','提交给房主','flag','danger',socialFocus)}</div>`;
 if(key==='contact')return contactPage(s,p);
 if(a.online&&socialTab==='invite')return sharePanel();
 const address=net.invite(),home=net.worldAvailable(),busy=['connecting','retrying'].includes(a.state);
 const label=a.online?'已连接':a.waiting?'等待联网':busy?(a.state==='connecting'?'正在连接':'正在重连'):a.state==='error'?'未连接':'单人漫游';
 let out=sectionTop('凌水校区　/　'+label,'同学在线',a.online||busy?btn('disconnect','切换为单人','x','hollow small'):'');
 if(a.online)return out+'<div id="campusSocial">'+worldMarkup(s,a)+'</div>';
 if(a.canJoinGuest)return out+`<section class="tile login">
  <i>${ico('people',32)}</i><h3>这份联机身份正在使用</h3>
  <p>如果刚刚刷新或关闭另一个页面，请先重试原身份。</p>
  <div class="row wrap center">${btn('connect','重试原身份','restart','primary')}${btn('guestOffline','继续单人漫游','back','hollow')}</div>
  <p>也可以用临时访客加入。本页角色的昵称、装扮、学院、专业、年份、签名、学识点和活动区域会公开，附近同学可以看见你。</p>
  <p><strong>访客不会沿用原身份的隐身、屏蔽、好友和寝室权限。</strong>退出后不能恢复此访客。请手动导出要保留的游戏进度。</p>
  ${btn('connectGuest','同意公开本页的玉兰卡，以访客加入','person','minor')}</section>`;
 const classic=!!address&&document.querySelector('meta[name="campus-service"]')?.content!=='2';
 return out+`<section class="tile login">
  <i>${ico('people',32)}</i><h3>${esc(busy?a.message:home?'加入主世界':address?'同学发来的邀请':'主世界尚未配置')}</h3>
  ${a.state==='error'?'<p>'+esc(a.message)+'</p>':''}
  ${classic?'<p>轻量兼容房间会向所有同房玩家发送游戏坐标和昵称。仅在可信局域网使用。</p>':'<p>联机后会公开你的玉兰卡、活动和大致区域。附近的同学可以看到你的小人和动作。浏览器不会请求现实定位。</p>'}
  ${address?btn('connect',a.waiting?'等待联网':busy?'正在连接…':home?'加入主世界':'加入房间','people','primary','',busy):'<p>可以先单人漫游。房主用发布包里的 start-world 脚本开启服务后，用浏览器打开房主提供的主世界地址。</p><input id="joinText" type="url" maxlength="260" autocomplete="off" placeholder="粘贴局域网房间邀请地址" aria-label="局域网邀请地址">'+btn('connectURL','检查邀请地址','arrow','minor')}
  ${pendingJoinURL?'<p>确认下面是你认识的房主地址后，在新窗口打开。</p><a target="_blank" rel="noopener noreferrer" href="'+esc(pendingJoinURL)+'">'+esc(pendingJoinURL)+'</a>':''}
  <p>${btn(!busy&&a.state==='error'?'guestOffline':'close',busy?'返回校园':'继续单人漫游','back','hollow small')}</p></section>`
}

function mountCommunity(key){
 socialDirty=false;
 if(key==='contact'){contactStamp=contactState();return}
 if(key!=='online')return;
 const input=dom('peopleQuery');
 if(input){
  input.oninput=()=>{
   socialFilter=input.value;
   const list=dom('peopleList');
   list._markup=peopleList(socialRows());
   list.innerHTML=list._markup;
  };
  input.onblur=()=>{if(dom('campusSocial')?._markup===null)socialDirty=true};
 }
 if(dom('shareCode')){
  const canvas=net.qr(187);
  if(canvas)dom('shareCode').append(canvas);
  dom('inviteText').onclick=e=>e.currentTarget.select()
 }
}
function refreshCommunity(){
 if(!socialDirty)return;
 const t=performance.now();
 if(communityTick>t)return;
 communityTick=t+580;
 if(panelKey==='map'){paintMap();socialDirty=false;return}
 // An open card should follow consent changes and team membership without
 // replacing the reader's controls on unrelated directory or activity updates.
 if(panelKey==='contact'){
  if(contactStamp!==contactState())openPage('contact',{keep:true});
  socialDirty=false;return
 }
 if(panelKey==='online'&&socialTab!=='invite'){
  const a=net.status(),el=dom('campusSocial'),focus=document.activeElement;
  // A directory replacement between pointerdown and click loses the tap.
  if(a.online&&el?.querySelector('button:active'))return;
  if(a.online&&el&&focus?.id==='peopleQuery'){
   // Keep search focus and IME composition while players arrive and leave.
   put('onlineTotal',displayOnlineCount(a,net.social()));
   put('friendTotal',net.social().friends.filter(p=>p.online).length);
   const list=dom('peopleList'),rows=peopleList(socialRows());
   if(list._markup!==rows){list.innerHTML=rows;list._markup=rows}
   const recent=dom('recentLogins'),visits=recentLogins(net.social());
   if(recent&&recent._markup!==visits){recent.innerHTML=visits;recent._markup=visits}
   // The search results are current. Rebuild the rest once focus leaves
   // the input, or refresh the results if a new directory arrives first.
   el._markup=null;socialDirty=false;
   return
  }
  if((!el||a.online)&&focus?.matches('input,textarea,select,[contenteditable]'))return;
  if(!el||!a.online){if(!dom('joinText')?.value)openPage('online',{keep:true});return}
  // Refresh only after the server's social snapshot actually changes. Movement
  // packets are handled independently, including while reading the handbook.
  const h=worldMarkup(net.social(),a);
  if(el._markup!==h){
   const button=el.contains(focus)&&focus.matches('button[data-act]')?focus:null;
   const scope=button?.closest('#peopleList')?'#peopleList button[data-act]':'button[data-act]';
   el.innerHTML=h;el._markup=h;mountCommunity('online');
   if(button)for(const b of el.querySelectorAll(scope)){
    if(b.dataset.act===button.dataset.act&&b.dataset.val===button.dataset.val){
     b.focus({preventScroll:true});break
    }
   }
  }
 }
 socialDirty=false;
}
async function changeWorld(command,data={},success=''){
 const result=await net.act(command,data);
 const photoPeer=result.ok&&(command==='invite'&&data.kind==='photo'?data.target:
    command==='respond'&&data.accept&&result.kind==='photo'&&result.target);
 toast(result.message||success||(result.ok?'已完成':'操作失败，请重试'),result.ok?'check':'hint',undefined,photoPeer);
 socialDirty=true;
 return result;
}
async function inviteFriend(id,kind){
 if(kind==='friend')return changeWorld('friend',{target:id},'好友申请已发送');
 if(kind==='hello'){
  const sent=await changeWorld('hello',{target:id},'已打招呼');
  if(sent.ok&&activeScene==='walk'&&!mode&&!creator)doGesture('wave');
  return sent
 }
 if(kind==='study'){openPage('focus');return}
 return changeWorld('invite',{target:id,kind},'邀请已发送')
}
async function replyInvite(id,accept){
 const result=await changeWorld('respond',{id,accept});
 if(!accept||!result.ok||!result.target||activeScene!=='walk')return;
 if(result.kind==='team')await meetPeer(result.target);
 if(result.kind==='photo'){
  pendingPhoto=result.target;photoUntil=Date.now()+120000;
  await joinPhoto(result.target)
 }
}
async function joinPhoto(id){
 if(!id||!await meetPeer(id))return;
 const t=performance.now()+3000;
 while(!net.peers().some(p=>p.id===id&&p.room===myRoomId())&&performance.now()<t)await new Promise(r=>setTimeout(r,115));
 if(mode||panelKey||creator||activeScene!=='walk')return;
 if(!net.peers().some(p=>p.id===id&&p.room===myRoomId())){
  toast('正在等同伴出现。稍后可以在同学在线里再试一次。','people');return
 }
 // The invitation and directions are obsolete once both classmates are in frame.
 for(const n of dom('messages').querySelectorAll('[data-photo-peer]'))if(n.dataset.photoPeer===id)n.remove();
 startCamera(!indoor&&dist2(walker.x,walker.z,wedding.x,wedding.z)<17**2,true,id)
}
async function socialClick(cmd,v){
 if(cmd==='chat')openChat();
 else if(cmd==='chatClose')hideChat();
 else if(cmd==='online'){socialTab='world';socialFilter='';openPage('online')}
 else if(cmd==='contact')showContact(v);
 else if(cmd==='returnRoster'){
  if(directoryScroll==null){socialTab='world';socialFilter=''}
  openPage('online');
  if(directoryScroll!=null){
   dom('page').scrollTop=directoryScroll;
   const button=Array.from(dom('page').querySelectorAll('.person-row')).find(o=>o.dataset.val===socialFocus);
   button?.focus({preventScroll:true})
  }
  directoryScroll=null
 }
 else if(cmd==='socialTab'||cmd==='inviteRoom'){socialTab=cmd==='inviteRoom'?'invite':v;socialFilter='';openPage('online')}
 else if(cmd==='connect')connectCampus();
 else if(cmd==='connectGuest')connectCampus(undefined,true);
 else if(cmd==='guestOffline'){joinCampus=false;net.disconnect();closePage()}
 else if(cmd==='connectURL')connectCampus(dom('joinText')?.value);
 else if(cmd==='disconnect')disconnectCampus();
 else if(cmd==='copyRoom'){
  const ok=await copyString(net.invite());
  toast(ok?'邀请地址已复制':'请选中地址手动复制','copy');
  if(!ok)dom('inviteText')?.select();
 }else if(cmd==='shareRoom'){
  try{await navigator.share({title:'云游大工',text:'在凌水见！',url:net.invite()})}catch(e){if(e.name!=='AbortError')toast('请复制邀请地址','copy')}
 }else if(cmd==='hello'||cmd==='befriend'||cmd==='askTeam'||cmd==='askPhoto'){
  await inviteFriend(v,({hello:'hello',befriend:'friend',askTeam:'team',askPhoto:'photo'})[cmd]);
 }else if(cmd==='meet')await meetPeer(v);
 else if(cmd==='accept'||cmd==='decline')await replyInvite(v,cmd==='accept');
 else if(cmd==='joinPhoto')await joinPhoto(v);
 else if(cmd==='leaveTeam')await changeWorld('leaveTeam');
 else if(cmd==='privacy')await changeWorld('privacy',{[v]:!net.social()[v]});
 else if(cmd==='dataSaver'){
  const result=await net.setDataSaver(!net.social().packed);
  toast(result.message,result.ok?'check':'hint');socialDirty=true
 }
 else if(cmd==='changeLine')await changeWorld('line',{line:+v});
 else if(cmd==='report'){socialFocus=v;openPage('report')}
 else if(cmd==='submitReport'){
  const reason=dom('reportText').value.trim();
  if(!reason){toast('请写下举报说明','flag');return}
  if((await changeWorld('report',{target:v,reason})).ok)openPage('online')
 }else if(cmd==='block'||cmd==='unblock'||cmd==='removeFriend'){
  let ans=cmd==='removeFriend'?await changeWorld('remove',{target:v}):await changeWorld('block',{target:v,blocked:cmd==='block'});
  if(ans.ok)openPage('online',{keep:true})
 }
}
const projection=V3(),tagDepth=V3();
let nextTagTest=0,tagFrame=0,pendingNearTags;
function nameVisible(x,y,z,d){
 const eye=camera.position;
 // The collision hash rejects peers behind walls without a scene-wide raycast.
 if(d<1.5||d>48)return d<=48;
 const n=Math.ceil(d/.96);
 for(let j=1;j<n;j++){
  const f=j/n,a=mix(eye.x,x,f),b=mix(eye.z,z,f);
  if(!indoor&&floorAt(a,b)>mix(eye.y,y,f)+.1)return false;
  if(!passable(a,b,.02,mix(eye.y,y,f)))return false;
 }
 return true;
}
function playerTag(area,id,distant,group=false){
 let state=nameNodes.get(id);
 if(!state||state.anchor.parentNode!==area){
  // Move a plain wrapper. The interactive button keeps its text, focus,
  // form-control styles and hit target as the camera moves.
  const anchor=document.createElement('div'),b=document.createElement('button');
  anchor.className='tag-anchor';
  b.dataset.act=group?'page':'contact';b.dataset.val=group?'online':id;
  state={id,anchor,b};nameNodes.set(id,state);
  anchor.append(b);area.append(anchor)
 }
 state.frame=tagFrame;
 if(state.distant!==distant){
  state.box=distant?{id,group}:{id};
  state.message=state.title=null;
  state.distant=distant;state.text=null;state.clear=undefined;
  state.sx=state.sy=state.radius=state.below=undefined;
  state.b.className=group?'tag distant tag-count':distant?'tag distant':'tag';
  state.b.removeAttribute('title')
 }
 return state
}
// A pick box belongs to the current button. Refresh its coordinates every
// frame, even when overlapping text is hidden or the DOM needs no update.
function tagBox(state,sx,sy,bottom,width,d){
 const box=state.box;
 box.sx=sx;box.sy=sy;box.bottom=bottom;box.width=width;box.d=d;
 tagList.push(box)
}
function crowdedName(placed,x,y){
 for(const p of placed)if(abs(p.sx-x)<92&&abs(p.sy-y)<29)return true;
 return false
}
// Prefer the actual projection, then the closest open positions. Equal
// distances favour horizontal offsets so small groups line up side by side.
const markerOffsets=[];
// Seven steps reach past the stacked phone header, compass and chat dock.
for(let y=-7;y<=7;y++)for(let x=-7;x<=7;x++)markerOffsets.push([x,y]);
markerOffsets.sort(([x,y],[u,v])=>x*x+y*y-u*u-v*v||Math.abs(y)-Math.abs(v));
function firstMarkerGroup(groups,ax,ay,step){
 for(let i=0;i<groups.length;i++){
  const g=groups[i];
  if(abs(g.ax-ax)<step&&abs(g.ay-ay)<step)return g;
 }
}
let markerObstacles=[],markerViewport='';
function drawDistantPlayers(area,w,h,placed,refresh,s,blocked){
 if(indoor||!profile.showTags||s.invisible||!s.beacons||!Array.isArray(s.openVisits)||!s.openVisits.length)return;
 // Use the same public, filtered directory as the teleport buttons. Markers
 // have no 3D model or occlusion test and stay visible across hills.
 let allowed,team,friends;
 const radius=touched?18:14,step=2*radius+4,edge=radius+4;
 // Two markers can only overlap in the same or adjacent columns.
 // Keep the exact pixel test and the original placement priority.
 const columns=[];
 function available(x,y){
  if(x<edge||x>w-edge||y<edge||y>h-edge)return false;
  const col=Math.floor(x/step);
  for(let i=col-1;i<=col+1;i++)for(let dot=columns[i];dot;dot=dot.next){
   if(abs(dot.sx-x)<step&&abs(dot.sy-y)<step)return false;
  }
  for(let i=0;i<placed.length;i++){
   const p=placed[i];
   if(abs(p.sx-x)<56+radius&&abs(p.sy-14-y)<16+radius)return false;
  }
  for(const r of markerObstacles)if(x>r.left-edge&&x<r.right+edge&&y>r.top-edge&&y<r.bottom+edge)return false;
  return true
 }
 // Priorities change layout only. A team or friend record alone cannot
 // reveal a location, including anonymously in a group count.
 const candidates=[];
 for(const p of s.people){
  const id=p.id,point=s.beacons[id],state=nameNodes.get(id);
  if(state?.frame===tagFrame||blocked?.has(id)||p.online===false||p.invisible||
     !Array.isArray(point)||point.length!==3||!point.every(Number.isFinite))continue;
  allowed??=new Set(s.openVisits);
  if(!allowed.delete(id))continue;
  const [x,y,z]=point;
  const d=hypot(camera.position.x-x,camera.position.z-z);
  if(d<.8)continue;
  projection.set(x,y+2.1,z).applyMatrix4(camera.matrixWorldInverse);
  if(projection.z>=0)continue;
  projection.applyMatrix4(camera.projectionMatrix);
  if(abs(projection.x)>1||abs(projection.y)>1)continue;
  const ax=clamp(round((1+projection.x)*w*.5),edge,w-edge);
  const ay=clamp(round((1-projection.y)*h*.5),edge,h-edge);
  team??=new Set(s.team.map(p=>p.id));friends??=new Set(s.friends.map(p=>p.id));
  const priority=team.has(id)?0:friends.has(id)?1:2;
  // Keep an existing dot in a near tie, so a small step does not reassign
  // the same tap target to another person in the crowd.
  const distance=state?.distant&&abs(state.distance-d)<1?state.distance:d;
  const rank=distance-(state?.distant?2:0);
  candidates.push({id,name:p.name,ax,ay,d,distance,rank,priority})
 }
 // A room of nearby classmates already has names. Don't measure the HUD
 // after moving those labels unless a distant marker needs an open spot.
 if(!candidates.length){markerViewport='';return}
 const viewport=w+'x'+h+'-'+touched+'-'+nowChatting;
 if(refresh||viewport!==markerViewport){
  markerViewport=viewport;
  markerObstacles=['hudHeader','utilityActions','dayGuide','minimap','tutorial','objective',
    'chatDock','chatBox','actionbar','quickMenu','joystick','touchExtra','travel','interact'].map(dom)
   .filter(el=>el&&!el.hidden).map(el=>el.getBoundingClientRect()).filter(r=>r.width&&r.height);
  if(touched&&dom('chatDock')?.classList.contains('preview'))markerObstacles.push(dom('chatLine').getBoundingClientRect())
 }
 candidates.sort((a,b)=>a.priority-b.priority||a.rank-b.rank||(a.id<b.id?-1:a.id>b.id?1:0));
 const groups=[];
 for(const point of candidates){
  const {ax,ay}=point;
  let group=firstMarkerGroup(groups,ax,ay,step);
  if(!group){group={ax,ay,rows:[],priority:0};groups.push(group)}
  group.rows.push(point);
  if(point.priority<2)group.priority++
 }
 function place({id,name,ax,ay,d,distance},count=0){
  let sx=ax,sy=ay;
  if(!available(sx,sy)){
   let found=false;
   for(let i=1;i<markerOffsets.length;i++){
    const slot=markerOffsets[i];
    sx=ax+slot[0]*step;sy=ay+slot[1]*step;
    if(available(sx,sy)){found=true;break}
   }
   if(!found)return
  }
  const col=Math.floor(sx/step);
  columns[col]={sx,sy,next:columns[col]};
  // '+' is outside the ID alphabet. A summary never reuses a contact.
  if(count)id='+'+id;
  const state=playerTag(area,id,true,!!count),b=state.b;
  if(b.hidden)b.hidden=false;
  state.distance=distance;
  const meters=count||round(d);
  if(state.meters!==meters||!count&&state.text!==name){
   const label=count?'这个方向还有 '+count+' 人，查看在线名单':name+' · '+meters+' 米';
   if(count){
    b.textContent='+'+count;b.title=label;
   }else{
    if(state.text===null)b.innerHTML='<i></i><small></small>';
    b.lastElementChild.textContent=label
   }
   state.text=name;state.meters=meters;
   b.setAttribute('aria-label',count?label:'查看玉兰卡 · '+label);
  }
  if(state.radius!==radius||state.sx!==sx||state.sy!==sy){
   if(state.radius!==radius)b.style.setProperty('--reach',radius+'px');
   if(state.sx!==sx&&!count)b.style.setProperty('--marker-x',sx+'px');
   state.radius=radius;state.sx=sx;state.sy=sy;
   const below=sy<radius+40;
   if(state.below!==below){state.below=below;b.classList.toggle('below',below)}
   state.anchor.style.transform='translate('+sx+'px,'+sy+'px) translate(-50%,-50%)'
  }
  tagBox(state,sx,sy-radius,sy+radius,radius,d)
 }
 // Keep a small cluster near its projection instead of spreading a crowd
 // across the screen. Full teams (up to six players) still fit individually.
 for(const {rows,priority} of groups){
  const limit=max(touched?3:5,min(priority,8));
  const shown=rows.length<=limit+1?rows.length:limit;
  for(let i=0;i<shown;i++)place(rows[i]);
  if(shown<rows.length)place(rows[0],rows.length-shown)
 }
}
function refreshTags(){
 const area=dom('overhead'),now=performance.now();
 const waiting=pendingNearTags;
 pendingNearTags=undefined;
 tagList.length=0;
 if(panelKey||creator||mode||displayOff||!net.status().online){
  if(area.childElementCount)area.replaceChildren();nameNodes.clear();return;
 }
 ++tagFrame;
 const w=innerWidth,h=innerHeight,expensive=now>nextTagTest;
 const s=net.social(),peers=net.peers(),room=myRoomId();
 let blocked;
 for(const p of s.blocked)(blocked??=new Set()).add(p.id);
 // A movement snapshot can briefly outlive a directory or privacy change.
 const visible=s.enabled&&peers.length?new Set():null;
 if(visible)for(const p of s.people)if(!p.invisible&&p.online!==false)visible.add(p.id);
 if(expensive)nextTagTest=now+275;
 for(const [id,msg] of chatBubbles)if(msg.until<=now)chatBubbles.delete(id);
 const placed=[];
 for(const obj of peers){
  if(obj.invisible||obj.online===false)(blocked??=new Set()).add(obj.id);
  if(obj.room!==room||blocked?.has(obj.id)||visible&&!visible.has(obj.id))continue;
  const {x,z,id}=obj;
  const d=hypot(camera.position.x-x,camera.position.z-z);
  // Admit names at 46 m, retain them up to the 48 m occlusion limit.
  // Camera bob near either edge cannot flip between a name and a beacon.
  if(d<.37||d>48||(d>46&&nameNodes.get(id)?.distant!==false&&!waiting?.has(id)))continue;
  const top=avatars.top(id);
  if(!Number.isFinite(top)){
   // A new arrival can still be waiting for a model. Retain the near
   // threshold without showing a beacon or hit box through a wall.
   (pendingNearTags??=new Set()).add(id);
   (blocked??=new Set()).add(id);
   continue;
  }
  projection.set(x,top+.19,z).project(camera);
  if(projection.z< -1||projection.z>=1||abs(projection.x)>1.09||abs(projection.y)>1.6)continue;
  const sx=round((1+projection.x)*w*.5),sy=round((1-projection.y)*h*.5);
  tagDepth.set(x,obj.y,z).project(camera);
  const bottom=round((1-tagDepth.y)*h*.5),width=clamp((bottom-sy)*.186,10,125);
  const state=playerTag(area,id,false);
  if(expensive||state.clear===undefined)state.clear=nameVisible(x,top,z,d);
  const b=state.b;
  if(!state.clear||bottom<0||sy>h){if(!b.hidden)b.hidden=true;continue}
  tagBox(state,sx,sy-5,bottom+7,width,d);
  const message=chatBubbles.get(id)?.msg||'';
  if(!profile.showTags||sy<24||(touched&&(sx<0||sx>w))||!message&&crowdedName(placed,sx,sy)){
   if(!b.hidden)b.hidden=true;continue;
  }
  placed.push(state);if(b.hidden)b.hidden=false;
  if(state.text!==obj.name||state.title!==obj.title||state.message!==message){
   state.text=obj.name;state.title=obj.title;state.message=message;
   b.innerHTML=(message?'<span>'+esc(message)+'</span>':'')+'<i></i>'+esc(obj.name);
   b.title='查看玉兰卡 · '+obj.name;
   b.setAttribute('aria-label',b.title+(message?'，'+message:''));
  }
  const scale=clamp(1.16-d/90,.76,1);
  const sameSpace=state.sx===sx&&state.scale===scale&&state.width===w&&state.bubble===!!message;
  if(sameSpace&&state.sy===sy&&state.touch===touched)continue;
  state.sx=sx;state.sy=sy;state.scale=scale;state.width=w;state.touch=touched;state.bubble=!!message;
  if(message&&!sameSpace){
   // Keep the speech bubble in the viewport even as the camera pans past
   // its speaker. The pointer stays aimed at the tag. No forced layout read.
   b.style.setProperty('--space-l',((sx-8)/scale)+'px');
   b.style.setProperty('--space-r',((w-sx-8)/scale)+'px');
  }
  const offset=touched?'clamp('+(8-sx)+'px,-50%,calc('+(w-sx-8)+'px - 100%))':'-50%';
  state.anchor.style.transform='translate('+sx+'px,'+sy+'px) translate('+offset+',-100%) scale('+scale+')';
 }
 drawDistantPlayers(area,w,h,placed,expensive,s,blocked);
 for(const state of nameNodes.values())if(state.frame!==tagFrame){
  state.anchor.remove();nameNodes.delete(state.id)
 }
}
function pickStudent(x,y){
 let found;
 for(let box of tagList)if(abs(box.sx-x)<box.width&&box.sy<y&&box.bottom>y&&(!found||box.d<found.d))found=box;
 if(found){if(found.group)dispatch('page','online');else showContact(found.id);return true}
 return false
}
