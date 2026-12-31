// Proximity interactions. All prompts come from the same scene as collisions.
// A secondary action stays reachable at a busy doorway or a shared bench.
const studentNotes=[
 ['beam','树影下的笔记','arch','从木拱向东南走，在林间找一张石桌。','桌上画了简支梁和一个箭头。旁边的人写着，“算完 2 kN，记得抬头看看树。”','',116.931,385.993,3.1],
 ['book','红色书签','bo','沿伯川阅览室的中央走道往里走，绿灯尽头有一本书。','信封上一共五个字，凌工路二号。拿到录取通知那天，我把这行地址念给家里人听了三遍。','read',5000,-5.06,1.85],
 ['moment','跨中弯矩','ling','从令希阅览室进门，向右走，沿楼梯上二楼，在荐读墙等我。','梁上有 2 kN 的力，左右支座反力各 1 kN。跨中弯矩是 1.60 kN·m。看了这页，实验报告就差最后一笔了。','lingread',5608.45,-9.60,2.12],
 ['arch','拱桥模型','museum','在校史馆绕过沙盘，找一找《结构之美》。','第一次做桥梁模型，宿舍四个人轮着吹干胶水。结果比老师要求多扛了两瓶水。','museum',5400,-6.31,2.04],
 ['letter','给未来的我','haiyu','到海宇楼 602 的讲台后面，转身望向座位。','从坐在最后一排，到站在第一排的前面。原来走得最远的一条路，只有几米。','haiyu',5997.6,-5.96,1.85]
];
const nameCardForGate={west:'西南门',south:'南门',north:'北门',east:'东门'};
const guardianLines={
 welcome:'哎，新同学，来，进来吧！',main:'你顺着书阳路往前走，左手边就是主楼。',xi:'去西山啊？那坡儿挺陡，推着车上去吧。',
 bell:'哎，同学，慢点儿！',case:'东西都拿齐了吧？可别落在车上了。',kitty:'那只小橘猫啊，比我来得还早呢！',
 south:'站到“连理”两个字中间，新人也想和你拍一张。拍完记得给别人让个位置啊。',north:'去海山楼往南走，研教在另一侧。天凉就穿严实点。',east:'路上留神骑车的同学。从这往西走，先到体育馆，再到主楼。'
};
let offers=[],hintTag='',reviewNote=0,lectureStage=0;
function catName(i){return profile.catNames[i]||modulesUI.catclub?.publicName?.(i)||catSpots[i]?.name||'校园猫'}
// The outdoor waypoint is the unobstructed gap on the path. Measure reach
// from the actual table so the book is equally usable from all four stools.
function noteReach(n,x,z){
 const table=n[0]==='beam'&&B.studyTable;
 return n[8]-hypot(x-(table?table.x:n[6]),z-(table?table.z:n[7]))
}
// Reading an old entry in the handbook does not put the player beside it.
function nearStudentNote(n){
 return !walker.bike&&!walker.fly&&indoor===n[5]&&(n[0]!=='moment'||walker.y>=3)&&
  noteReach(n,walker.x,walker.z)>0
}
function scanActivities(){
 if(activeScene!=='walk'||mode||panelKey||creator){offers=[];return}
 const p=walker,{x,z}=p,here=indoor,next=[];
 const add=(s,icon,rank,fn)=>{if(s&&typeof fn==='function')next.push({s,icon,rank,fn})};
 if(!p.fly){
  if(!p.bike){
   for(let a of interacts){
    if(here?abs(a.x-rooms[here].x)>36:a.x>3900)continue;
    let d=hypot(a.x-x,a.z-z);
    if(d<a.r&&abs(p.y-floorAt(a.x,a.z))<2.4)
     add(a.id==='exit'?'回到校园':a.label,'door',.57+d*.37,()=>useDoor(a))
   }
   for(const [i,n] of studentNotes.entries()){
    if(nearStudentNote(n))add('翻开「'+n[1]+'」','book',.08,()=>readNote(i));
   }
   if(here==='lab'){
    const bench=hypot(x-5100,z+4.4);
    add(bench>4?'去实验台':'给简支梁加载','lab',bench<4?.33:4,startLab);
    add('连理造桥赛','people',5.1,()=>openPage('bridgegame'));
   }else if(here==='class')add('签到上课','learn',3,()=>openPage('school'));
   else if(foodPlaces.includes(here))add(fifthDining(here)?'五史堂试菜':'抽取'+mealTime(),'food',3,()=>schoolClick('lunch',''));
   else if(readingPlaces.includes(here)){
    add('读一篇笔记','book',4.59,()=>startQuestions('read'));
   }else if(here==='museum')add('看主楼沙盘','campus',3.67,()=>startActivity({kind:'model',turn:0,distance:1}));
   else if(here==='haiyu')add(hasRecommendation()?'回校分享':'令希力智讲坛','learn',4.1,startLecture);
   for(const stair of rooms[here]?.stairs||[]){
    const d=hypot(x-stair.x,z-stair.z);
    if(d<stair.range)add(stair.label,stair.up?'up':'down',d<1.85?.35:3.6+d*.07,()=>{
     if(indoor===here)enterRoom(stair.to,'five')
    })
   }
   if(!here){
    const mealSide=modulesUI.takeaway?.nearby(p);
    if(mealSide)add(mealSide<0?'西南门取餐':'帮室友存餐','food',.37,modulesUI.takeaway.begin);
    const cycle=nearbyCycle(p,3.9);
    if(cycle)add(cyclePrompt(cycle),'bike',2.58,()=>changeTravel('bike'));
    for(const g of guards){
     let d=hypot(x-g.x,z-g.z);if(d>5.65)continue;
     add('和'+g.name+'聊聊','chat',.69+d*.22,()=>speakGuard(g))
    }
    for(const a of campusBus?.stops||[]){
     if(dist2(x,z,a.x,a.z)<5.6**2)add('坐校车 · '+a.name,'route',.61,()=>startActivity({kind:'busstop',a}))
    }
    if(dist2(x,z,wedding.x,wedding.z)<11.8**2)add('帮新人拍连理照','heart',.39,()=>startActivity({kind:'couple'}));
    if(dist2(x,z,164.9,318.195)<11.2**2)add('400 米跑圈挑战','run',.48,prepareLap);
    for(let i=0;i<catSpots.length;i++){
     const [ax,az]=cats.loc(i),d=hypot(x-ax,z-az);if(d>4.36||abs(floorAt(ax,az)-p.y)>1.96)continue;
     if(quarrels.some(q=>q.i===i)&&typeof cats.duet==='function')add('两只猫在拌嘴','chat',1.11,()=>watchCats(i));
     add('看看'+catName(i),'cat',1.25+d*.194,()=>visitKitty(i))
    }
    let bench=null,nearest=2.29**2;
    for(const b of benchSpots){
     let d=dist2(x,z,b.x,b.z);
     if(d<nearest&&abs(p.y-b.y)<.97){bench=b;nearest=d}
    }
    if(bench)add('坐下歇歇','sun',1.35+nearest*.28,()=>takeSeat(bench))
   }
  }
  for(const plugin of pluginList)plugin.offers?.(add);
 }
 offers=next.sort((a,b)=>a.rank-b.rank).filter((a,i,ls)=>ls.findIndex(b=>b.s===a.s)===i).slice(0,4);
 const stamp=keyName('E')+'|'+offers.map(q=>q.s).join('|');
 if(stamp===hintTag)return;
 hintTag=stamp;const h=dom('hint');h.hidden=!offers.length;
 if(offers.length)h.innerHTML=ico(offers[0].icon,20)+'<span>'+esc(offers[0].s)+'</span><kbd>'+keyName('E')+'</kbd>';
 dom('also').innerHTML=offers.slice(1).map((q,i)=>btn('other',q.s,q.icon,'',i+1)).join('')
}
function doInteract(index=0){
 if(mode){
  if(mode.kind==='kitty')petCat();
  else if(mode.kind==='takeaway')modulesUI.takeaway.action();
  else if(mode.kind==='lab')labAction('loadBeam',(mode.load+1)%3);
  else if(mode.kind==='busstop')boardCoach(1);
  else if(mode.kind==='couple')startCamera(true);
  else if(mode.kind==='run')runPush();
  else if(mode.kind==='camera'||mode.kind==='wed')modulesUI.album?.snap();
  else resetActivity();
 }else if(!panelKey){
  if(!index)scanActivities();
  const target=offers[index];if(target)target.fn();
  else if(walker.bike)changeTravel('bike');
  else if(!indoor&&walker.fly)toast(walkHelp('按 F 落地后可以互动'),'fly');
  else toast('靠近建筑入口、同学或校园猫再试试','hint')
 }
}
function startActivity(a){
 toursUI.dismiss();
 if(mode)resetActivity();
 closePage();hideChat();freeMouse.release();releaseMotion();endQuarrel();
 walker.gesture='';mode=a;a.began=elapsed;
 dom('hud').hidden=true;dom('activity').hidden=false;
 dom('chatLine').hidden=true;dom('overhead').replaceChildren();drawActivity()
}
function resetActivity(){
 const m=mode;
 if(!m)return;
 activityModule()?.end?.();
 if(m.kind==='debate')endQuarrel();
 if(m.kind==='kitty')cats?.focus(-1);
 if(m.kind==='guard')stopVoice();
 if(m.kind==='lab')rooms.lab.load(0);
 if(m.kind==='lecture')rooms.haiyu.lecture?.('');
 if(m.kind==='bus'){
  const b=campusBus.leave();if(b)placeWalker(b.x,b.z,b.yaw,.01)
 }
 if(m.kind==='run'){walker.speed=0;walker.third=profile.third;evaluateAwards();saveProgress()}
 mode=null;releaseMotion();dom('activity').hidden=true;dom('activity').replaceChildren();
 dom('hud').hidden=activeScene!=='walk'||!!creator;
 // The viewfinder owns its own zoom. Closing it restores the walker's
 // wheel setting, including manually composed shots away from the atlas.
 if(m.kind!=='camera'&&m.kind!=='wed')fovBase=profile.fov;
 hintTag='#';
 if(activeScene==='walk'&&finished)updateHUD(true)
}
function activityModule(){
 if(!mode)return;
 return modulesUI[['camera','wed'].includes(mode.kind)?'album':mode.kind]
}
function rotateActivity(dx,dy,touch=false){
 let m=mode;
 if(activityModule()?.rotate?.(dx,dy,touch))return true;
 if(m.kind==='bus'){m.dx=clamp(m.dx-dx,-2.79,2.46);m.dy=clamp(m.dy+dy,-.52,.45);return true}
 if(['kitty','lab','sit','debate','model'].includes(m.kind)){
  // Keep the orbit on the open side of a seat, clear of the backrest
  // and of the retaining wall immediately behind the east stands.
  const limit=m.kind==='debate'?.66:m.kind==='sit'?1.45:2.01;
  m.turn=clamp((m.turn||0)+(touch?dx:-dx),-limit,limit);
  m.tilt=clamp((m.tilt||0)-dy,-.19,.9);return true
 }
 return true;
}
function visitKitty(i){
 let p=catSpots[i];if(!p)return;
 startActivity({kind:'kitty',i,p,turn:0,tilt:0,distance:1,tapped:false});cats.focus(i);soundCue('meow')
}
function petCat(){
 if(mode?.kind!=='kitty')return;
 const m=mode,first=!m.tapped;cats.pet(m.i);m.tapped=true;
 const changed=collect('pets',m.i);
 modulesUI.catclub?.pet?.(m.i);modulesUI.day.event('cat',m.i);
 if(changed)toast(catName(m.i)+' 进了你的图鉴','cat');
 else toast(catName(m.i)+' 把耳朵贴到了你的手心','heart');
 modulesUI.gate?.meet('cat',m.i);
 soundCue('pet');
 // Only the first pat reveals new controls. On a return visit, the
 // player might already have started typing a name before this pat.
 if(!first)return;
 const draft=dom('rename')?.value;
 const focused=document.activeElement?.matches('[data-act=petCat]:focus-visible');
 drawActivity();
 if(draft!=null)dom('rename').value=draft;
 if(focused)dom('activity').querySelector('[data-act=petCat]').focus({preventScroll:true})
}
function nameKitten(i){
 // The field encounter can stay open underneath the handbook.
 const book=panelKey==='cats';
 const name=shortName(dom(book?'catBookName':'rename')?.value);
 if(!name)return toast('写下你给它取的名字吧','cat');
 if(!profile.pets.includes(i))return toast('先摸摸它，认识一下','cat');
 profile.catNames[i]=name;saveProgress();evaluateAwards();soundCue('stamp');toast('下次见，'+name,'heart');
 if(mode?.kind==='kitty'&&mode.i===i)drawActivity();
 if(book)openPage('cats',{keep:true})
}
function takeSeat(b){
 const spot={x:b.x+.084*sin(b.a),y:b.y,z:b.z+.084*cos(b.a),yaw:b.a};
 startActivity({kind:'sit',spot,turn:0,tilt:0,portrait:walker.third})
}
function startCamera(wed=false,self=false,peer=''){
 if(!modulesUI.album)return toast('相机尚未就绪','photo');
 if(mode)resetActivity();closePage();modulesUI.album.begin(wed,self,peer)
}
function speakGuard(g,line=''){
 if(!line){
  line=g.gate==='west'?(modulesUI.gate?.asking(g)?'xi':'welcome'):g.gate
 }
 g.hello(line);collect('moments','guard-'+g.gate);
 if(g.gate==='west')modulesUI.gate?.meet('guard',g);
 if(mode?.kind!=='guard')startActivity({kind:'guard',g,line});
 else {mode.line=line;drawActivity()}
 if(g.gate==='west')guardVoice(line)
}
function readNote(i){
 const n=studentNotes[i];reviewNote=i;
 if(collect('found',n[0]))points(3,'手记 · '+n[1]);
 soundCue('page');openPage('note')
}
function startLecture(){
 let grad=hasRecommendation();
 rooms.haiyu.lecture?.(grad?'校友分享 · 我在凌水的一天':'结构力学 · 一座桥能承受什么');
 startActivity({kind:'lecture',grad,part:0})
}


// The stadium's measuring line is 30 cm from the curb. Distance is measured
// on it while the character runs in lane one, 61 cm from the same curb.
function trackPosition(metres){
 const straight=84.39,r=36.8,R=37.11,len=2*straight+TAU*r;
 let s=((metres%400)+400)%400*len/400,a;
 if(s<PI*r){a=s/r;return [202-R*cos(a),318.195+R*sin(a),PI-a]}
 s-=PI*r;
 if(s<straight)return [202+R,318.195-s,0];
 s-=straight;
 if(s<PI*r){a=s/r;return [202+R*cos(a),233.805-R*sin(a),-a]}
 return [202-R,233.805+(s-PI*r),-PI];
}
function lapDisplay(secs){return floor(secs/60)+'′'+(secs%60).toFixed(2).padStart(5,'0')+'″'}
function prepareLap(){
 closePage();clearRoute();startActivity({kind:'run',distance:0,time:0,heat:0,streak:0,hits:0,clock:0,beat:0,last:-1,count:0,done:false,started:false});
 placeWalker(164.89,318.195,PI,-.04);walker.third=true;drawActivity()
}
function runPush(){
 const m=mode;if(m?.kind!=='run')return;
 if(m.done){resetActivity();prepareLap();return}
 if(!m.started){m.started=true;m.count=2.5;drawActivity();soundCue('stamp');return}
 if(m.count>0)return;
 const step=round(m.beat);
 if(m.last===step)return;
 m.last=step;
 if(abs(m.beat-step)<.207){m.heat=min(1,m.heat+.135);m.hits++;m.streak++;soundCue('pop')}
 else{m.heat=max(0,m.heat-.052);m.streak=0;soundCue('tick')}
 const t=dom('streak');if(t)t.textContent=m.streak?'精准 × '+m.streak:'别着急';
}
function tickLap(m,dt){
 if(!m.started||m.done)return;
 if(m.count>0){
  const n=Math.ceil(m.count);m.count=max(0,m.count-dt);put('lapTime',m.count?Math.ceil(m.count):'起跑');
  if(n!==Math.ceil(m.count))soundCue(m.count?'tick':'bell');return;
 }
 m.time+=dt;m.heat=max(0,m.heat-dt*.104);m.beat+=dt*(1.55+m.heat*.26);
 const speed=5.4+m.heat*3.38,ds=min(400-m.distance,dt*speed);
 m.distance+=ds;
 const [x,z,yaw]=trackPosition(m.distance),y=floorAt(x,z);
 Object.assign(walker,{x,z,y,floor:y,pitch:.035,yaw,facing:PI-yaw,speed,phase:walker.phase+ds*3.54});
 profile.walked+=ds;
 put('lapTime',lapDisplay(m.time));put('lapDist',floor(m.distance)+' / 400 m');
 const a=dom('stride');if(a)a.style.transform='scale('+(1.82-.82*abs(cos(m.beat*PI)))+')';
 if(dom('lapBar'))dom('lapBar').style.width=m.distance/4+'%';
 if(m.distance>=399.999999){
  m.done=true;walker.speed=0;walker.gesture='cheer';walker.gestureUntil=elapsed+4;
  const best=profile.bestRun;
  if(!best||best>m.time)profile.bestRun=m.time;
  m.record=profile.bestRun===m.time;profile.chain=max(profile.chain,m.hits);
  count('lap');modulesUI.day.event('lap',m.time);if(profile.lap===1)points(5,'第一次完成 400 米');
  soundCue('win');drawActivity()
 }
}
function runnerPanel(){
 const m=mode;
 if(!m.started)return `<div class="field-pane"><small>中心田径场　/　第一道</small><h3>一圈，400 米</h3><p>自动沿跑道前进。圆环收拢时按空格或轻点加速，越准跑得越快。</p>${profile.bestRun?'<p>个人最好　'+lapDisplay(profile.bestRun)+'</p>':''}${btn('runPush','准备起跑','run','gilded')}</div>`;
 if(m.done)return `<div class="field-pane"><small>${m.record?'新的个人最好成绩':'冲线啦'}</small><h2>${lapDisplay(m.time)}</h2><p>400 米　·　踩准 ${m.hits} 拍　·　累计 ${profile.lap} 圈</p><div class="row center">${btn('runPush','再来一圈','restart','quiet')}${btn('done','走一走','check','gilded')}</div></div>`;
 return `<div class="scope-title"><small id="lapDist">0 / 400 m</small><strong id="lapTime">3</strong><div class="meter"><div id="lapBar"></div></div></div>
 <div id="strideBar"><b id="streak">圆环收拢时按下</b><button data-act="runPush" aria-label="踩准节拍加速"><i id="stride"></i>${ico('run',26)}</button><small>空格 · 加速</small></div>`
}
function openBusMap(id){
 const a=campusBus?.stops.find(s=>s.id===id);if(!a)return;
 if(indoor)exitRoom();
 resetActivity();closePage();clearRoute();placeWalker(a.x,a.z,a.yaw||0,0);onTravel(a.name+'站');
 startActivity({kind:'busstop',a})
}
function boardCoach(dir){
 const a=mode?.a;if(!a||!campusBus.board(a.id,dir))return;
 clearRoute();soundCue('door');
 startActivity({kind:'bus',dx:0,dy:0,sample:null});tickBus(mode,0);
 if(mode?.kind==='bus')modulesUI.day.event('bus')
}
function tickBus(m,dt){
 const o=campusBus.sample(dt,m.dx,m.dy);
 if(!o){resetActivity();return}
 if(m.sample?.next!==o.next)put('coachTo','开往 '+o.to);
 if(o.holding&&!m.sample?.holding)soundCue('bell');
 m.sample=o;
 put('coachName',o.holding?'已到 '+o.station:'下一站 '+o.next);
 put('coachLeft',o.holding?'停站中':meters(o.remaining));
 if(dom('coachBar'))dom('coachBar').style.width=(100*sat(o.progress))+'%';
 if(o.arrived){resetActivity();soundCue('door');collect('moments','bus');showLandmark(o.station,'校车终点')}
}
function tickActivities(dt){
 const m=mode;
 if(!m)return;
 if(m.kind==='run')tickLap(m,dt);
 if(m.kind==='bus')tickBus(m,dt);
 if(m.kind==='lab'){
  m.dwell+=dt;
  if(m.dwell>.55&&collect('loadTests',m.load))drawActivity()
 }
}
// The name field and wrapped actions can take half a landscape phone.
// Read the final layout once, ignoring the animated entrance transform.
function fieldBottom(m){
 if(m.fieldWidth!==innerWidth||m.fieldHeight!==innerHeight){
  const pane=dom('activity').querySelector('.field-pane');
  m.bottom=clamp((pane?.offsetTop??innerHeight)/innerHeight,.36,1);
  m.fieldWidth=innerWidth;m.fieldHeight=innerHeight
 }
 return m.bottom
}
function liftSubject(mid,scale=1){
 // Tilt around the chosen eye so the collision-tested arm stays in place.
 const t=Math.tan(camera.fov*deg*.5)/scale;
 if(scale!==1){camera.fov=2*Math.atan(t)/deg;camera.updateProjectionMatrix()}
 camera.rotateX(-min(.295,Math.atan((1-2*mid)*t)));camera.updateMatrixWorld()
}
function guardView(m){
 const g=m.g;
 if(!m.eye){
  // Use the side the visitor approached from. Pull in before a railing
  // or booth and try an adjacent line when there is no room to stand.
  const dx=walker.x-g.x,dz=walker.z-g.z,start=atan2(dx,dz);
  const reach=clamp(hypot(dx,dz),2.06,2.85);
  let best=-Infinity;
  for(const offset of [0,.34,-.34,.76,-.76,1.29,-1.29,1.98,-1.98,PI]){
   const fx=sin(start+offset),fz=cos(start+offset);
   let d=0;
   for(let s=.31;s<reach+.15;s+=.15){
    const arm=min(s,reach),x=g.x+arm*fx,z=g.z+arm*fz;
    if(!passable(x,z,.15,g.y)||floorAt(x,z,g.y)>g.y+.72)break;
    d=arm
   }
   const score=min(d,2.04)-.29*abs(offset);
   if(score>best){best=score;m.eye={fx,fz,d:max(1.03,d)}}
   if(best>=2.04)break
  }
 }
 const {fx,fz,d}=m.eye,bottom=fieldBottom(m),height=1.51;
 const span=max(1.13/(bottom-.046),1.26/camera.aspect);
 const tangent=span/(2*d),top=.048+max(0,.065/camera.aspect-.05);
 const pitch=atan2(1.83-height,d-.133)-Math.atan((1-2*top)*tangent);
 gaze(g.x+fx*d,g.y+height,g.z+fz*d,g.x,g.y+height+d*Math.tan(pitch),g.z,2*Math.atan(tangent)/deg);
 m.focus=portraitFocus(g.x+fx*.09,g.y+1.546,g.z+fz*.09,.87)
}
function activityView(){
 const m=mode;if(!m)return;
 if(activityModule()?.view)return activityModule().view();
 switch(m.kind){
 case 'kitty':{
  const [x,z]=cats.loc(m.i),y=floorAt(x,z),d=m.distance*max(1.23,min(2.01,.91/camera.aspect));
  frameKitty(m,x,y,z,d);
  if(!metrics.exposing){
   const b=fieldBottom(m);
   liftSubject(max(.283,.47*b),clamp(1.24*b,.65,1))
  }
  m.focus=portraitFocus(x,y+.34,z+.19,.68);return false;
 }
 case 'model':{
  const x=5400,z=-1.453;gaze(x+sin(m.turn)*2.5,1.87+m.tilt,z+cos(m.turn)*2.5,x,.93,z,51);return false;
 }
 case 'debate':return frameDebate();
 case 'couple':{
  const v=wedding.views[0];gaze(...v.eye,...v.look,v.fov);
  const b=fieldBottom(m);
  liftSubject(max(.304,.51*b),min(1,1.52*b));
  m.focus=portraitFocus(...v.look,.73);return false;
 }
 case 'guard':guardView(m);return false;
 case 'lab':{
  const a=clamp(m.turn||0,-.51,.51),h=m.tilt||0,d=clamp(2.68/camera.aspect,3.56,5.83);
  gaze(5100+sin(a)*d,1.93+h,-4.4+cos(a)*d,5100,1.14,-4.4,clamp(58/max(.66,camera.aspect),54,83));
  return false;
 }
 case 'sit':{
  const {x,y,z,yaw}=m.spot,a=yaw+m.turn;
  if(m.portrait){
   gaze(x+2.22*sin(a),y+1.25+m.tilt,z+2.22*cos(a),x,y+.63,z,49);return true
  }
  gaze(x+.15*sin(a),y+1.22,z+.15*cos(a),x+sin(a),y+1.19-m.tilt,z+cos(a),touchLens(fovBase));return false;
 }
 case 'run':
  if(m.done){
   gaze(walker.x+1.68,walker.y+1.55,walker.z+3.48,walker.x,walker.y+.68,walker.z,47);return true;
  }
  return walkingView();
 case 'bus':campusBus.sample(0,m.dx,m.dy);return false;
 case 'lecture':gaze(6000,2.19,2.02,5999.54,1.05,-7.04,57);return false;
 }
}
function gateFollowUp(kind,id){
 return modulesUI.gate?.ready(kind,id)?btn('gate-open','听小凌说','chat','gilded small'):''
}
function fieldControls(m){
 if(activityModule()?.controls)return activityModule().controls();
 const shot=btn('snap','拍照','camera','quiet small');
 switch(m.kind){
 case 'kitty':{
  const name=catName(m.i),p=m.p,follow=gateFollowUp('cat',m.i);
  return `<div class="scope-title"><small>${catKinds[p.kind]} · ${cats.temper(m.i)}</small><strong>${esc(name)}</strong></div>
   <div class="field-pane"><p>${esc(p.story)}</p><div class="row center wrap">${follow}${btn('petCat',m.tapped?'再摸摸':'摸摸它','heart',follow?'quiet small':'gilded small')}${shot}${btn('petInfo','图鉴','cat','quiet small',m.i)}</div>
   ${profile.pets.includes(m.i)?`<div class="row kittyName"><input id="rename" aria-label="给猫咪起名" placeholder="给它起个名字" maxlength="16" value="${esc(profile.catNames[m.i]||'')}">${btn('nameCat','取名','check','quiet small',m.i)}</div>`:''}
   ${modulesUI.catclub?.button?.(m.i)||''}</div>`;
 }
 case 'debate':return debateControls();
 case 'guard':{
  const g=m.g,west=g.gate==='west',follow=gateFollowUp('guard',g);
  return `<div class="field-pane"><small>${nameCardForGate[g.gate]}　/　${g.name}</small><h4>“${guardianLines[m.line]}”</h4>
  <div class="row wrap center">${follow}${west?[['main','主楼怎么走'],['xi','西山远吗'],['case','我的行李'],['kitty','那只小橘']].map(([a,s])=>btn('askGuard',s,'','quiet small',a)).join(''):btn('askWay','帮我指路','route','quiet small',({south:'south',east:'gym',north:'grad'})[g.gate])}
  ${btn('done','谢谢师傅','wave',follow?'quiet small':'gilded small')}</div></div>`
 }
 case 'couple':return `<div class="field-pane wide"><small>南门　/　喜结连理</small><h4>“同学，能帮我们拍张照吗？”</h4><p>当年报到那天，我们就在这儿认识。今天想再站到「连理」中间去。</p>
 <div class="row center wrap">${btn('wedding','好呀，看镜头','camera','gilded small')}${btn('weddingTogether','一起合影','people','quiet small')}</div></div>`;
 case 'busstop':{
  const stops=campusBus.stops,i=stops.indexOf(m.a);
  return `<div class="field-pane wide"><small>凌水校车　/　旧线纪念</small><h3>${m.a.name}站</h3>
   <p>车里可以转头看风景。按 E 就近下车，也可以直达下一站。</p>
   <div class="row center wrap">${i<stops.length-1?btn('board','往'+stops.at(-1).name,'route','gilded small',1):''}${i>0?btn('board','往'+stops[0].name,'route','quiet small',-1):''}</div></div>`
 }
 case 'bus':return `<div class="scope-title"><small id="coachTo">校车旧线</small><strong id="coachName">车门正在关闭</strong><div class="meter"><div id="coachBar"></div></div></div><div class="compact-field"><span id="coachLeft"></span>${shot}${btn('busNext','下一站','next','quiet small')}${btn('done','下车','door','gilded small')}</div>`;
 case 'run':return runnerPanel();
 case 'lab':return labControls();
 case 'model':return `<div class="field-pane"><small>校史馆　/　主楼沙盘</small><p>1949 年，学校诞生。穿过前厅，绕到沙盘后面找一座小小的拱桥。</p>${shot} ${btn('done','接着逛','check','gilded small')}</div>`;
 case 'sit':return `<div class="compact-field">${btn('turnSeat',m.portrait?'看风景':'看自己','eye','quiet small')}${shot}${btn('done','起身','up','gilded small')}</div>`;
 case 'lecture':{
  const lines=m.grad?['“我第一堂课也坐在最后一排。”','“今天我想讲的，是宿舍四人合做的那座桥。”','“等下一次来到海宇楼，希望讲台上是你。”']:['把一根筷子平放在两个支点上，试着向下压。','用三根筷子组成三角形，在结点施力，筷子主要受拉或受压。','典型的桁架由三角形组成。到了实验室，你也可以搭一座。'];
  return `<div class="field-pane"><small>令希力智讲坛　/　${m.grad?esc(profile.name)+' 的校友分享':'结构力学'}</small><h4>${lines[m.part]}</h4>${btn('lectureNext',m.part===2?'收好笔记':'下一段','arrow','gilded small')}</div>`
 }
 }
 return '';
}
function drawActivity(){
 if(!mode)return;
 const area=dom('activity');area.hidden=false;
 area.className='doing-'+mode.kind;
 area.innerHTML=fieldControls(mode)+btn('done','退出','x','quiet exit-activity');
 mode.fieldWidth=0;
}
function activityClick(cmd,v){
 if(cmd==='interact')doInteract();
 else if(cmd==='other')doInteract(+v);
 else if(cmd==='done')resetActivity();
 else if(cmd==='wedding'||cmd==='weddingTogether')startCamera(true,cmd==='weddingTogether');
 else if(cmd==='askGuard'&&mode?.kind==='guard')speakGuard(mode.g,v);
 else if(cmd==='askWay'){resetActivity();startRoute(stop(v))}
 else if(cmd==='runPush')runPush();
 else if(cmd==='turnSeat'&&mode?.kind==='sit'){mode.portrait=!mode.portrait;drawActivity()}
 else if(cmd==='board')boardCoach(+v);
 else if(cmd==='busNext')campusBus?.skip();
 else if(cmd==='goBus')openBusMap(v);
 else if(cmd==='lectureNext'&&mode?.kind==='lecture'){
  if(mode.part<2){mode.part++;drawActivity()}
  else{if(collect('moments',mode.grad?'speech':'lecture'))points(6,mode.grad?'校友分享':'听讲座');resetActivity()}
 }else if(cmd==='petCat')petCat();
 else if(cmd==='nameCat')nameKitten(+v);
 else if(cmd==='replayMeow'&&mode?.kind==='debate')watchCats(mode.i);
 else if(cmd==='mediate'&&mode?.kind==='debate'){
  let id=mode.i;resetActivity();visitKitty(id);petCat()
 }else if(cmd==='snap')modulesUI.album?.snap?.();
 else return false;
 return true;
}
