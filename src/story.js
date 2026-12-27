// Original keepsake. The little stepped portico, the sea and gulls are a
// game emblem, deliberately distinct from a university seal.
const campusEmblem=`<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true">
 <circle cx="50" cy="50" r="46"/><circle cx="50" cy="50" r="41" stroke-width="1.1"/>
 <path d="M17 61h66M21 59V39h16v-8h26v8h16v20M37 57V39h26v18M33 44h-7v12m41-12h7v12M43 45h14M45 49v9m10-9v9M39 25q5-4 11 1 6-5 11-1M20 66q7-3 15 0t15 0 15 0 15 0M26 71q5-2 11 0t13 0 13 0 11 0" stroke-linejoin="round"/>
 <path d="M35 78h30" stroke-width="1.3"/></svg>`;
function archEtching(){
 const r=randomSeed(1949),segment=(a,b,c,d)=>'M'+a+' '+b+'h'+c+'v'+d+'h-'+c+'z';
 let path='M0 177h900M0 182h900M0 191h900M280 172h340M310 168h280M337 164h226M335 159h230M80 96V68h160V52h60V24h300V52h60V68h160v35M300 29h300M300 35h300M450 24V0M80 73h159M241 57h58m301 0h59m1 16h160M300 24v139m300-139v139M240 52v116m420-116v116';
 let shaded='',garden='';
 for(let i=-14;i<=14;i++){
  let x=450+i*25.75;
  for(let j=0;j<6;j++){
   let y=38+j*20;
   if(abs(i)>=8&&j===0||abs(i)>=11&&j===1||abs(i)<=3&&j>=4)continue;
   path+=segment(x-7.4,y,14.8,14)+'M'+x+' '+y+'v14m-8 -11h16M'+(x-9)+' '+(y+15)+'h18';
   shaded+=segment(x-7.4,y,14.8,14);
  }
 }
 path+='M356 159V118h188v41M351 113h198v7H351zM356 110v-5h188v5M350 110h200M299 55h302';
 for(let i=0;i<=5;i++){
  const x=365+i*34;
  path+=segment(x-3,120,6,39)+'M'+(x-5)+' 124h10M'+(x-5)+' 156h10';
  if(i<5){path+=segment(x+6,125,22,32)+'M'+(x+17)+' 125v32m-11 -24h22m-22 7h22';shaded+=segment(x+6,125,22,32)}
 }
 for(let s of [1,-1]){
  const x=t=>s===1?t:900-t;
  for(let i=0;i<35;i++){
   const a=round(11+r()*314),b=round(143+r()*22),h=round(13+r()*54+(a<170?17:1));
   garden+='M'+x(a)+' '+b+'v-'+h;
   for(let j=1;j<8;j++){
    const w=round((2+r()*7)*j*.38),y=round(b-h+h*.12*j);
    garden+='M'+x(a-w)+' '+(y+6)+'L'+x(a)+' '+(y-3)+'L'+x(a+w)+' '+(y+6);
   }
  }
  path+='M'+x(13)+' 161H'+x(268)+'L'+x(183)+' 188M'+x(285)+' 165L'+x(230)+' 191M'+x(349)+' 177L'+x(318)+' 191';
  for(let i=0;i<4;i++){
   let a=x(43+46*i),b=14+round(r()*34);
   path+='M'+a+' '+b+'q10-5 15 4q6-9 14-6';
  }
 }
 return `<svg viewBox="0 0 900 195" aria-hidden="true" stroke="currentColor" stroke-width="1.19" fill="none"><path d="${shaded}" fill="currentColor" opacity=".32"/><path d="${path}" stroke-linecap="round"/><path d="${garden}" opacity=".77" stroke-width="1.48"/></svg>`;
}
function prepareStationery(){
 for(let a of document.querySelectorAll('[data-icon]'))a.innerHTML=ico(a.dataset.icon);
 for(let a of document.querySelectorAll('.emblem'))a.innerHTML=campusEmblem;
 let engrave=archEtching();
 for(let a of document.querySelectorAll('.engrave'))a.innerHTML=engrave;
 let speck=makeCanvas(180),g=speck.getContext('2d'),pixels=g.createImageData(180,180),r=randomSeed(110);
 for(let j=0;j<pixels.data.length;j+=4){
  const t=round(255*r());pixels.data.set([t,t,t,round(60*r())],j)
 }
 g.putImageData(pixels,0,0);
 document.documentElement.style.setProperty('--speck','url('+speck.toDataURL()+')');
 drawWoodcut()
}
// Faint contour lines are sampled from the very same terrain that will be
// walked. A few seed pods and sprays of ginkgo sit outside the paper.
let stationeryRatio=0,woodTimer=0;
function refreshDesk(){
 clearTimeout(woodTimer);
 if(activeScene!=='intro')return;
 woodTimer=setTimeout(()=>{if(activeScene==='intro'&&abs(innerWidth/max(innerHeight,1)-stationeryRatio)>.05)drawWoodcut()},165)
}
function drawWoodcut(){
 const paper=dom('woodcut'),aspect=stationeryRatio=innerWidth/max(1,innerHeight);
 // Preserve the proportions of the leaves when the phone is rotated.
 // Cap the canvas by the viewport and release it once the bus departs.
 const h=min(tinyDevice?840:1200,round(innerHeight*min(2,devicePixelRatio||1))),w=min(1920,max(1,round(h*aspect)));
 paper.width=w;paper.height=h;
 paintWoodcut(paper.getContext('2d',{willReadFrequently:true}),w,h,aspect);
}
// Paint directly into an exported keepsake, without retaining a full-sized
// title canvas during gameplay or rescaling it to the current phone viewport.
function paintWoodcut(g,w,h,aspect=w/h,card=false){
 const r=randomSeed(216);
 g.scale(w/1920,h/1200);
 g.lineCap='round';g.lineJoin='round';
 for(let j=-1;j<80;j++){
  g.beginPath();
  for(let x=-10;x<=1930;x+=7){
   let v=terrain(x*.97-1177,j*21-928);
   let y=j*18.5+sin(x*.006+.45*sin(x*.003+j*.12))*(48+31*sin(j*.027))+v*3.2-67;
   if(x===-10)g.moveTo(x,y);else g.lineTo(x,y);
  }
  g.strokeStyle=j%5?'#d3ebe512':'#d3ebe51c';g.lineWidth=j%5?.97:1.61;g.stroke();
 }
 const beam=g.createLinearGradient(30,10,1140,720);
 for(let [i,c] of [[0,'#d1efd305'],[.13,'#ffe2a905'],[.14,'#ffedbc12'],[.235,'#fef5da13'],[.24,'#191e3009'],[.39,'#191e3001'],[.4,'#ffe2a90d'],[.69,'#ffe2a900'],[1,'#ffe2a900']])beam.addColorStop(i,c);
 g.fillStyle=beam;g.fillRect(0,0,1920,1200);
 function fan(x,y,ang,scale){
  g.save();g.translate(x,y);g.rotate(ang);g.scale(scale,scale);
  g.shadowColor='#09161d7d';g.shadowBlur=14;g.shadowOffsetY=10;
  g.beginPath();g.moveTo(-22,80);g.quadraticCurveTo(-13,38,0,0);g.lineWidth=2.6;g.strokeStyle='#b77328';g.stroke();
  g.beginPath();g.moveTo(0,0);
  const surface=g.createRadialGradient(0,0,1,0,0,133);
  surface.addColorStop(0,'#b57525');surface.addColorStop(.65,'#f0b940');surface.addColorStop(1,'#f7d36a');
  for(let j=0;j<=115;j++){
   const a=(j/115-.5)*2.32,rr=112+19*cos(a*1.6)+4*sin(a*17)+7*r()-27*exp(-abs(a)*26);
   g.lineTo(sin(a)*rr,-cos(a)*rr)
  }
  g.closePath();g.fillStyle=surface;g.fill();g.shadowColor='#0000';g.clip();
  for(let j=0;j<158;j++){
   const a=(j/158-.5)*2.36;
   g.beginPath();g.moveTo(-4,3);g.quadraticCurveTo(sin(a)*42,-cos(a)*37,sin(a)*151,-cos(a)*151);
   g.strokeStyle=j%3===0?'#fffab353':'#82542528';g.lineWidth=.41+r()*1.15;g.stroke();
  }
  g.restore();
 }
 function twig(x,y,a,d,w,n){
  const ex=x+cos(a)*d,ey=y+sin(a)*d;
  g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(mix(x,ex,.46)+4,mix(y,ey,.5)-5,ex,ey);
  g.lineWidth=w;g.strokeStyle=n>1?'#142c2cba':'#2c5246b8';g.stroke();
  if(n>0){
   twig(ex,ey,a+(r()-.5)*.86,d*.796,w*.74,n-1);
   twig(mix(x,ex,.58),mix(y,ey,.58),a+.77,d*.59,w*.65,n-1);
   twig(mix(x,ex,.87),mix(y,ey,.87),a-.88,d*.72,w*.62,n-1);
  }else{
   for(let j=0;j<4;j++){
    g.save();g.translate(ex,ey);g.rotate(a+(j-1.5)*.89);
    let l=38+r()*72,k=l*.339;
    g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(l*.56,-k,l,0);g.quadraticCurveTo(l*.36,k*.88,0,0);
    let leaf=g.createLinearGradient(0,-k*.43,0,k*.39);
    leaf.addColorStop(0,'rgba(102,152,97,.59)');leaf.addColorStop(.49,'rgba(38,98,76,.61)');leaf.addColorStop(.50,'rgba(23,70,62,.64)');leaf.addColorStop(1,'rgba(36,100,69,.46)');
    g.fillStyle=leaf;g.fill();g.restore()
   }
  }
 }
 const ratio=clamp(aspect/1.6,.16,1.46);
 g.save();g.globalAlpha=aspect<.86?.65:.94;
 g.scale(1,ratio);
 twig(-56,10,.63,199,13,4);
 g.translate(0,1200/ratio-1200);twig(1972,1183,-2.51,182,13,4);
 g.restore();
 g.save();g.scale(1,ratio);
 if(card){
  fan(182,914/ratio,.64,.68);fan(254,961/ratio,1.73,.38);fan(1720,311/ratio,1.23,.57)
 }else if(aspect<.91){
  fan(154,1022/ratio,.64,.81);fan(285,1046/ratio,1.73,.461);
  fan(1714,199/ratio,.63,.664)
 }else{
  fan(317,959/ratio,.64,.84);fan(428,991/ratio,1.73,.461);fan(1648,327/ratio,1.23,.623)
 }
 g.restore();
 for(let j=0;j<375;j++){
  let x=r()*1920,y=r()*1200;
  g.fillStyle='rgba(255,232,166,'+(.07+.35*r())+')';g.beginPath();g.arc(x,y,.36+1.53*r(),0,TAU);g.fill();
 }
}
function filmClock(t){
 const pad=s=>String(s).padStart(2,'0');
 return pad(floor(t/60))+'∶'+pad(floor(t%60))
}
function paintRideKey(){
 const b=dom('rideVersion'),p=profile.fullRide;
 b.hidden=!arrivalFilm.full;
 b.innerHTML=ico('restart',14)+(p?'全程 1′24″':'短片 53″');
 b.title=p?'全程跟车，点此换成短片':'报到短片，点此换成全程跟车';
 b.setAttribute('aria-pressed',String(p));b.setAttribute('aria-label',b.title)
}
const introState={film:arrivalFilm,opened:false,transition:false,queue:'',clock:0,paused:false,lookX:0,lookY:0,voice:false};
function letterName(){
 const value=shortName(dom('recipient').value);
 if(value&&!profile.enrolled)profile.name=value;
}
function unseal(){
 if(introState.transition||activeScene!=='intro')return;
 introState.transition=true;introState.opened=true;
 dom('parcel').classList.add('opening');soundCue('page');
 setTimeout(()=>{
  dom('parcel').hidden=true;dom('document').hidden=false;
  dom('parcel').classList.remove('opening');
  dom('recipient').value=profile.name||'';dom('recipient').readOnly=profile.enrolled;
  introState.transition=false;
  if(!profile.opened){profile.opened=true;saveProgress()}
 },reduceMotion()?0:1030);
}
function foldLetter(){
 if(activeScene!=='intro'||dom('document').hidden)return;
 letterName();dom('document').hidden=true;
 dom('parcel').hidden=false;soundCue('page');
 dom('unseal').innerHTML='再读一次 '+ico('mail');
 dom('returning').hidden=false;
 dom('returning').innerHTML=btn('ride','上车报到','train');
}
function beginEntry(method){
 if(introState.transition||introState.queue||activeScene!=='intro')return;
 if(!dom('document').hidden)letterName();
 if(creator)return;
 unlockAudio();
 if(!profile.enrolled){openCreator(method);return}
 enterGame(method)
}
function enterGame(method){
 if(!finished){
  introState.queue=method;dom('prologue').classList.add('queued');introProgress(null,'正在准备，完成后自动进入…');
  dom('prologue').hidden=false;return;
 }
 introState.queue='';dom('prologue').classList.remove('queued');dom('prologue').hidden=true;
 clearTimeout(woodTimer);dom('woodcut').width=dom('woodcut').height=1;
 if(method==='ride'){
  activeScene='ride';season=1;indoor='';setLighting(0);shadowPreset=-1;
  Object.assign(introState,{clock:0,paused:false,lookX:0,lookY:0,voice:false,greeted:false,dragResume:false});
  const cut=introState.film=profile.fullRide&&arrivalFilm.full||arrivalFilm;
  const chapters=cut.chapters||[0,7.05,21.1,27.3,41.05];
  for(let i=0;i<chapters.length;i++)dom('chapters').children[i].dataset.val=chapters[i];
  put('chapterNo',cut===arrivalFilm?'序 章　/　九 月':'九月　/　全程跟车');
  dom('cinema').classList.remove('paused');dom('chapters').hidden=true;dom('scrub').max=cut.duration;
  metrics.prev=metrics.start=0;soundscape.pause(false);
  dom('cinema').hidden=false;dom('captions').hidden=!profile.subtitles;dom('playKey').innerHTML=ico('pause');dom('playKey').title='暂停';
  filmFrame(0);return;
 }
 arrive(method==='resume')
}
function introProgress(f,label){
 if(f!=null){
  dom('loadPct').style.width=round(f*100)+'%';put('loadingNum',round(f*100)+'%');
 }
 if(introState.queue)label='即将进入校园';
 put('loadingText',label);
 if(f===1)document.querySelector('.postFooter').classList.add('done');
}
function filmFrame(dt){
 let s=introState;
 if(!s.paused)s.clock+=dt;
 const film=s.film,welcome=film.welcome??43.82;
 if(s.clock>=film.duration){arrive(false);return}
 const info=film.sample(s.clock,s.lookX,s.lookY,profile.still);
 if(!s.paused&&!dragging){
  s.lookX*=exp(-dt*1.22);s.lookY*=exp(-dt*1.22)
 }
 if(!s.paused&&s.clock>=welcome&&s.clock<welcome+3.54){
  if(!s.greeted){s.greeted=true;guards.find(g=>g.id==='west-1')?.hello()}
  if(!s.voice&&s.clock<welcome+3.46){
   s.voice=true;guardVoice('welcome',s.clock-welcome)
  }
 }
 put('filmPlace',info.location);put('captions',s.clock>=welcome&&s.clock<welcome+3.54?'“新同学吧？来，进来吧！”':info.caption);
 dom('cut').style.opacity=info.fade;dom('filmProgress').style.width=(s.clock/film.duration*100)+'%';
 dom('scrub').value=s.clock;dom('scrub').setAttribute('aria-valuetext',info.location+'，第 '+floor(s.clock)+' 秒');
 if(s.paused){
  const cuts=dom('chapters').children;
  for(let i=0;i<cuts.length;i++)cuts[i].classList.toggle('current',s.clock>=+cuts[i].dataset.val&&(!cuts[i+1]||s.clock<+cuts[i+1].dataset.val))
 }
 put('filmTime',filmClock(s.clock)+'　/　'+filmClock(Math.ceil(film.duration)));
 dom('filmTip').style.opacity=s.clock<7||s.paused?'1':'0';
 put('filmTip',s.paused?'已暂停　·　拖动查看四周':'拖动屏幕，看向车窗外');
 soundscape.update({x:camera.position.x,z:camera.position.z,night,indoor:'',speed:s.paused?0:info.speed,ride:!info.walking,standing:true,bike:false,season});
 actualRender(s.paused?0:min(.158,dt),false,{ride:!info.walking});
}
function pauseFilm(value=!introState.paused){
 const s=introState;s.paused=!!value;
 dom('cinema').classList.toggle('paused',s.paused);dom('chapters').hidden=!s.paused;
 dom('playKey').innerHTML=ico(s.paused?'play':'pause');dom('playKey').title=s.paused?'继续':'暂停';
 put('filmTip',s.paused?'已暂停　·　选择一段重看':'拖动屏幕，看向车窗外');
 dom('filmTip').style.opacity=s.clock<7||s.paused?'1':'0';
 soundscape.pause(s.paused);
 if(s.paused)voiceNow?.pause();else if(voiceNow&&profile.audio)voiceNow.play().catch(()=>{});
 metrics.prev=metrics.start=0;queueDraw()
}
function seekFilm(sec,play=false){
 if(activeScene!=='ride'||!Number.isFinite(sec))return;
 stopVoice();
 const s=introState;
 s.clock=clamp(sec,0,s.film.duration-.01);
 s.lookX=s.lookY=0;s.voice=s.greeted=false;
 if(play){s.dragResume=false;pauseFilm(false)}
 else if(!s.paused){s.dragResume=true;pauseFilm(true)}
 queueDraw()
}
function arrive(resume=false){
 arrivalFilm.end();stopVoice();soundscape.pause(false);metrics.prev=metrics.start=0;
 dom('cinema').hidden=true;dom('prologue').hidden=true;
 activeScene='walk';dom('hud').hidden=false;
 season=profile.season;indoor='';setLighting(profile.period);modulesUI.day.restoreTime();
 const p=arrivalFilm.landing,old=resume&&profile.last;
 const t=old||p;placeWalker(t.x,t.z,t.yaw,t.pitch,t.floor);
 walker.third=!!(resume&&profile.third);
 displayOff=profile.immersive;dom('backUI').hidden=!displayOff;queueDraw();
 profile.arrived=true;saveProgress();updateHUD(true);
 if(!resume){
  visitStop('west');showLandmark('大连理工大学','凌水校区 · 书阳路');
  guideBrief('welcome')
 }else toast('欢迎回来，'+profile.name,'heart');
 if(resume&&profile.trail)nextTrailPoint();
 // Direct entry, a returning student and the end of either film all land
 // here. No profile is sent from the title screen or during registration.
 if(net.status().state==='offline'){
  if(net.worldAvailable()){
   if(joinCampus)connectCampus()
  }else if(net.invite())openPage('online')
 }
}

function paintEntry(){
 paintRideKey();
 const p=profile;
 dom('fastStart').innerHTML=(p.arrived?'继续漫游':p.enrolled?'直接进入':'创建角色')+' '+ico('next');
 dom('unseal').innerHTML=(p.opened?'重读通知书':'拆开通知书')+' '+ico('arrow');
 paperMajor();
 dom('returning').hidden=!p.opened;
 if(p.opened)dom('returning').innerHTML=btn('ride','上车报到','train');
 const b=dom('joinMode');b.hidden=!net.worldAvailable();
 if(!b.hidden){
  b.innerHTML=ico(joinCampus?'people':'person',18)+(joinCampus?'主世界':'单人漫游');
  b.title=joinCampus?'入校自动加入主世界，公开游戏名片和活动。点击改为单人漫游':'单人漫游，点击改为入校加入主世界';
  b.setAttribute('aria-pressed',String(joinCampus))
 }
 document.body.classList.toggle('reduced',p.still)
}
function toTitle(){
 fieldRun=null;dom('paceReport').hidden=true;
 saveProgress();modulesUI.events?.cancel?.('travel');resetActivity();hideChat();closePage();clearRoute();
 freeMouse.release();releaseMotion();endQuarrel();stopVoice();playConcert(false);
 net.disconnect();if(activeCycle)useCycle(null);
 soundscape.enable(false);audioUp=false;
 activeScene='intro';indoor='';roomOrigin='';outdoorEntry=null;
 dom('cinema').hidden=true;dom('hud').hidden=true;dom('landmark').hidden=true;
 dom('overhead').replaceChildren();dom('prologue').hidden=false;dom('parcel').hidden=false;dom('document').hidden=true;
 drawWoodcut();paintEntry();paintSoundButtons();introProgress(1,entryText())
}
function worldEntryNote(){
 if(!net.worldAvailable())return net.invite()?'私有邀请 · 入校后可选择加入房间':'主世界未配置 · 可单人体验';
 if(!joinCampus)return '单人漫游 · 可在「同学在线」加入主世界';
 return navigator.onLine===false?'网络已断开 · 恢复后自动加入主世界':'入校自动加入主世界 · 公开游戏名片和活动'
}
function entryText(){
 if(!localSaves)return net.worldAvailable()||net.invite()?'无法自动保存，请从手册导出存档':'主世界未配置 · 存档需手动导出';
 return !net.worldAvailable()&&!net.invite()?'非官方漫游 · 主世界未配置，可单人体验':worldEntryNote()
}
// The reader shares the title screen's hand-drawn emblem and etching.
// Generate on demand. No SVG foreign content, font download or third party
// screenshot service, and no image retained when the dialog closes.
function paperMajor(){
 const major=profile.major||'工程力学';
 put('dearMajor',major);
 dom('dearMajor').classList.toggle('long',Array.from(major).length>13)
}
function keepsakeSheet(student,major){
 const paper=makeCanvas(1280,1680),g=paper.getContext('2d',{alpha:false});
 const book='"Songti SC","Noto Serif CJK SC","STZhongsong","SimSun",serif',brush='"KaiTi","STKaiti",'+book;
 const red='#992e26',teal='#1e535d',umber='#855124',ink='#2c3839';
 const bg=g.createLinearGradient(0,0,1160,1680);
 for(const [at,c] of [[0,'#f6e8cb'],[.43,'#fff8e7'],[1,'#f5e5c2']])bg.addColorStop(at,c);
 g.fillStyle=bg;g.fillRect(0,0,1280,1680);
 const r=randomSeed(19490901);
 g.fillStyle='#a0734021';
 for(let j=0;j<20500;j++)g.fillRect(1280*r(),1680*r(),.5+r(),1+r()*2.4);
 function line(x1,y1,x2,y2,w,color){
  g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke()
 }
 function label(text,x,y,sz,width,colour,font=book,style=500,align='center'){
  g.font=style+' '+sz+'px '+font;g.fillStyle=colour;g.textAlign=align;g.textBaseline='middle';
  g.fillText(text,x,y,width)
 }
 function tracing(selector,x,y,width,color){
  const svg=dom('letterStock').querySelector(selector+' svg');
  if(!svg)return;
  const scale=width/svg.viewBox.baseVal.width;
  g.save();g.translate(x,y);g.scale(scale,scale);g.strokeStyle=g.fillStyle=color;g.lineCap='round';g.lineJoin='round';
  for(const el of svg.querySelectorAll('path,circle')){
   const p=new Path2D(el.getAttribute('d')||'');
   if(el.localName==='circle')p.arc(+el.getAttribute('cx'),+el.getAttribute('cy'),+el.getAttribute('r'),0,TAU);
   g.globalAlpha=el.hasAttribute('opacity')?+el.getAttribute('opacity'):1;
   g.lineWidth=+(el.getAttribute('stroke-width')||svg.getAttribute('stroke-width')||1);
   if(el.getAttribute('fill')==='currentColor')g.fill(p);
   g.stroke(p)
  }
  g.restore()
 }
 // Three ruled borders and the four foliate corner marks.
 for(const [d,w,c] of [[37,4,'#ac743d'],[48,1.4,'#a87640'],[59,2.1,'#be945d']]){
  g.lineWidth=w;g.strokeStyle=c;g.strokeRect(d,d,1280-2*d,1680-2*d)
 }
 for(const sx of [-1,1])for(const sy of [-1,1]){
  g.save();g.translate(sx===1?59:1221,sy===1?59:1621);g.scale(sx,sy);
  g.fillStyle='#ae7944';
  for(const a of [.1,.46,.79,1.12,1.46]){
   g.save();g.rotate(a);g.beginPath();g.moveTo(7,0);g.quadraticCurveTo(37,-10,74,0);g.quadraticCurveTo(37,11,7,0);g.fill();g.restore()
  }
  g.restore()
 }
 tracing('.emblem',335,120,148,teal);
 label('大 连 理 工 大 学',721,174,62,452,teal,book,700);
 label('DALIAN UNIVERSITY OF TECHNOLOGY',721,231,22,461,teal,'Georgia,serif',500);
 label('录 取 通 知 书',640,392,100,904,red,book,700);
 line(220,493,422,493,2,'#b78b59');line(858,493,1060,493,2,'#b78b59');
 label('云 游 大 工　·　游 戏 纪 念',640,493,28,389,umber,book,600);
 const nameSize=min(54,768/max(1,Array.from(student).length));
 g.font='700 '+nameSize+'px '+brush;
 const nameWidth=clamp(g.measureText(student).width+36,196,765);
 label(student,148+nameWidth*.5,621,nameSize,nameWidth-24,teal,brush,700);
 line(148,663,148+nameWidth,663,1.9,'#ae8655');
 label('同学，',166+nameWidth,621,47,161,ink,book,600,'left');
 // Keep the major inline for short names, flowing long programmes onto
 // a dedicated second line so all 24 characters remain visible.
 const long=Array.from(major).length>10;
 if(long){
  label('祝贺你被大连理工大学凌水校区',233,744,45,848,ink,book,500,'left');
  label(major+'专业录取。',146,823,45,984,red,book,700,'left')
 }else{
  const prefix='祝贺你被',suffix='专业录取。';
  g.font='700 48px '+book;
  const mw=min(439,g.measureText(major).width);
  label(prefix,233,749,46,186,ink,book,500,'left');label(major,428,749,48,mw,red,book,700,'left');
  label(suffix,439+mw,749,46,234,ink,book,500,'left')
 }
 const y=long?902:837;
 label('请于九月一日，携此信至凌水校区报到。',146,y,46,997,ink,book,500,'left');
 label('愿你在这里，既能算出一座桥的挠度，',233,y+102,46,900,ink,book,500,'left');
 label('也能记住桥上吹过的风。',146,y+184,46,985,ink,book,500,'left');
 label('云游大工 · 迎新处',892,1221,40,441,ink,brush,600);
 g.save();g.translate(1022,1212);g.rotate(-.184);
 for(const [radius,w] of [[112,5],[101,1.8]]){
  g.lineWidth=w;g.strokeStyle='#b64132bd';g.beginPath();g.arc(0,0,radius,0,TAU);g.stroke()
 }
 label('凌 水 初 见',0,-34,32,187,'#a9382e',brush,700);
 label('09  ·  01',0,43,33,151,'#a9382e','Georgia,serif',600);g.restore();
 tracing('.engrave',71,1297,1138,'#a4713e');
 label('《云游大工》虚拟校园纪念　·　无实际录取效力',640,1584,25,982,'#805533',book);
 return paper
}
let letterPrint=null;
function readLetter(){
 const panel=dom('letterReview'),picture=dom('paperImage'),save=dom('saveLetter');
 if(!panel||panel.open||dom('document').hidden||introState.queue||creator)return;
 const student=shortName(dom('recipient').value)||profile.name||'凌水新生';
 const major=profile.major||'工程力学';
 const ticket=letterPrint={};
 const reset=()=>{
  if(ticket.url)URL.revokeObjectURL(ticket.url);
  if(ticket!==letterPrint)return;
  letterPrint=null;picture.onclick=null;picture.hidden=true;picture.removeAttribute('src');picture.alt='';
  picture.classList.remove('large');save.disabled=true;
  dom('zoomLetter').setAttribute('aria-pressed','false');put('zoomLetter','放大')
 };
 const fail=()=>{if(ticket===letterPrint)put('paperMessage','纪念图生成失败，请返回信纸后再试。')};
 panel.addEventListener('close',reset,{once:true});
 put('paperMessage','正在印制纪念图…');panel.showModal();
 dom('zoomLetter').disabled=true;
 ticket.frame=requestAnimationFrame(()=>{
  if(!panel.open||ticket!==letterPrint)return;
  try{
   const paper=keepsakeSheet(student,major);
   paper.toBlob(blob=>{
    paper.width=paper.height=1;
    if(!panel.open||ticket!==letterPrint)return;
    if(!blob){fail();return}
    ticket.blob=blob;ticket.url=URL.createObjectURL(blob);
    picture.alt=student+'同学，祝贺你被'+major+'专业录取。请于九月一日，携此信至大连理工大学凌水校区报到。游戏纪念。';
    picture.src=ticket.url;picture.hidden=false;picture.onclick=()=>letterAction('zoomLetter');
    dom('zoomLetter').disabled=save.disabled=false;
    dom('paperScroll').scrollTo(0,0);put('paperMessage','')
   },'image/png')
  }catch{fail()}
 })
}
function letterAction(key){
 const panel=dom('letterReview'),image=dom('paperImage'),wrap=dom('paperScroll');
 if(key==='closeLetter'){panel.close();return}
 if(key==='saveLetter'&&letterPrint?.blob){
  downloadFile(letterPrint.blob,'云游大工-录取纪念.png')
 }
 if(key==='zoomLetter'&&!image.hidden){
  const focus=(wrap.scrollTop+wrap.clientHeight*.5)/max(image.clientHeight,wrap.clientHeight);
  const zoom=image.classList.toggle('large');
  dom('zoomLetter').setAttribute('aria-pressed',String(zoom));put('zoomLetter',zoom?'还原':'放大');
  wrap.scrollTo(max(0,(wrap.scrollWidth-wrap.clientWidth)*.5),max(0,image.clientHeight*focus-wrap.clientHeight*.5))
 }
}
