// Persistent solo progress. A game save never contains invite keys, live chat,
// coordinates from other players or photos. Unlocks are derived, not trusted.
const lakeTrial=typeof CAMPUS_TRIAL!=='undefined'&&!!CAMPUS_TRIAL;
const SAVE_ID=lakeTrial?'dut.lingshui.cast.preview.1':'dut.lingshui.walk.2';
// The September drive and the first steps in the snow meet at the existing
// fade when the passenger steps out. The walk then follows the regular clock.
const arrivalHour=7.55;
const scoreKeys=['focusCount','attended','skipped','answers','selfStudy','experiments','examPass','meals','lap','photographs','wedding','portraits','met','group','rides','flights','gestures','bell','guide','chat','viewings','dojo'];
const topics=['visits','rooms','pets','photos','dishes','stamps','found','moments','terms','collections','tourMarks'];
const taskTopics=['enrolled','opened','arrived','fullRide','third','viewChosen','invert','still','audio','walkMusic','autoQuality','showTags','showCompass','showTips','immersive','statsView','subtitles','lens','shadows','reflections','meadows','chatBanners','dynamicLook','rawLook','showReticle','boolLeft','showLandmarks'];
const extraControls={
 keyTurn:['键盘转头速度',.35,2.25,.05,'×'],
 verticalSense:['上下视角速度',.35,2.3,.05,'×'],bikeTurn:['骑车转向速度',.55,1.8,.05,'×'],
 flightSpeed:['飞行速度',.25,1.75,.05,'×'],orbitDistance:['第三人称镜头距离',.65,1.55,.05,'×'],
 deadZone:['摇杆中心死区',.025,.305,.01,'%'],thumbScale:['摇杆与动作键',.8,1.15,.05,'%']
};
// This is a bundle of ordinary preferences, not another renderer tier.
// Keep fine geometry and lettering. Spend less on pixels, shadows, the lake
// and distant crowds. A phone browser may omit its CPU or memory hints.
const phoneHD={quality:2,frames:60,scale:.94,autoQuality:true,goalFPS:0,shadowLimit:2048,reflectionLimit:15,
 shadows:true,reflections:true,meadows:true,crowd:.75,distance:1};
const defaultPhoneHD=matchMedia('(pointer:coarse)').matches&&!matchMedia('(any-pointer:fine)').matches&&
 min(screen.width,screen.height)<600&&!tinyDevice&&textureTier>0&&maxTex>=8192;
// Keep the v2 wardrobe wire format. Only the three height bits are user
// adjustable. Rebuild the identity bits from the roster, even on import.
function savedCharacter(d={}){
 // Save readers can also run without the 3D engine (export and recovery).
 if(typeof CampusCast==='undefined')return {character:'qinghe',look:0x580000,color:0,extra:0};
 const valid=Number.isInteger(d.look)&&d.look>=0&&d.look<=0x7fffff;
 const entry=typeof d.character==='string'?CampusCast.get(d.character):d.midolan===true?CampusCast.get('midolan'):
  valid&&d.enrolled!==false&&d.xiyu!==true?CampusCast.forLook(d.look,d.color,d.extra):CampusCast.get('qinghe');
 const look=valid?(entry.look&~(7<<10))|(d.look&(7<<10)):entry.look;
 return {character:entry.key,look,color:entry.color,extra:0}
}
function firstSave(fresh=true){
 return {version:2,bindings:{},name:'',...savedCharacter(),badge:'',enrolled:false,opened:false,arrived:false,fullRide:false,third:false,viewChosen:false,
  fov:64,frames:0,goalFPS:0,shadowLimit:0,reflectionLimit:0,scale:1,crowd:1,distance:1,subtitleSize:1,touchSensitivity:1.14,volWorld:86,volVoice:90,volMusic:70,volFX:91,
  keyTurn:1,verticalSense:1,bikeTurn:1,flightSpeed:1,orbitDistance:1,deadZone:.085,thumbScale:1,
  lens:true,shadows:true,reflections:true,meadows:true,chatBanners:true,dynamicLook:true,rawLook:false,showReticle:true,boolLeft:false,showLandmarks:true,
  quality:defaultQuality,sensitivity:.55,autoQuality:true,invert:false,audio:true,walkMusic:true,still:matchMedia('(prefers-reduced-motion: reduce)').matches,
  ...(fresh&&defaultPhoneHD?phoneHD:{}),
  immersive:false,showCompass:true,showTags:true,showTips:true,statsView:false,subtitles:true,
  season:3,period:2,weather:'auto',weatherPhase:0,skyTime:'auto',skyHour:18.62,autoSeason:true,
  kp:0,walked:0,cycled:0,term:1,plan:{papers:[],date:'',legacy:false},
  major:'',role:'',motto:'',college:'',year:'',pace:5.6,paceVersion:1,spent:0,gifts:0,extras:{},focusEarned:[],last:null,catNames:{},records:[],owned:[],trail:'',
  termDone:[],termSkip:[],questions:[],subjects:[0,1,2],studyCount:0,loadTests:[],labCorrect:false,
  bestRun:0,chain:0,article:0,tipRead:[],admittedDay:'',awardedDay:'',
  ...Object.fromEntries(scoreKeys.map(k=>[k,0])),...Object.fromEntries(topics.map(k=>[k,[]]))}
}
function shortName(value){
 let a=onText(value,16),out='';
 for(const c of a)if(out.length+c.length<=16)out+=c;
 return out.trim()
}
function calendarDate(){
 const d=new Date();return d.getFullYear()+' 年 '+(d.getMonth()+1)+' 月 '+d.getDate()+' 日'
}
function cleanProgress(d){
 if(!d||d.version!==2||typeof d!=='object'||Array.isArray(d))throw Error('请使用《云游大工》导出的存档文件');
 // Even a partial old save should keep its original fallbacks on import.
 const p=firstSave(false),num=(n,k)=>Number.isFinite(n)?clamp(n,0,k):0;
 function list(items,n=120){return Array.isArray(items)?items.slice(0,n):[]}
 function smallIDs(items,limit){return [...new Set(list(items,limit).filter(x=>Number.isInteger(x)&&x>=0&&x<limit))]}
 p.bindings=checkedBinds(d.bindings);
 p.name=shortName(d.name);Object.assign(p,savedCharacter(d));
 p.badge=onText(d.badge,24);p.trail=trailData.some(t=>t.id===d.trail)?d.trail:'';
 if(['在校生','毕业生','准大一新生','游客'].includes(d.role))p.role=d.role;
 p.college=onText(d.college??'',24);p.major=onText(d.major??'',24);p.motto=onText(d.motto??'',40);
 if(/^\d{4}$/.test(String(d.year)))p.year=String(d.year);
 p.frames=[0,24,30,45,60,90,120].includes(d.frames)?d.frames:0;
 p.goalFPS=[0,24,30,45,60].includes(d.goalFPS)?d.goalFPS:0;
 p.shadowLimit=[0,512,1024,2048].includes(d.shadowLimit)?d.shadowLimit:0;
 p.reflectionLimit=[0,6,10,15].includes(d.reflectionLimit)?d.reflectionLimit:0;
 p.crowd=[.25,.5,.75,1].includes(d.crowd)?d.crowd:1;
 p.distance=clamp(num(d.distance,1.2)||1,.65,1.2);
 p.subtitleSize=clamp(num(d.subtitleSize,1.45)||1,.85,1.45);
 p.scale=clamp(num(d.scale,1.28)||1,.55,1.28);p.touchSensitivity=clamp(num(d.touchSensitivity,3)||1.14,.38,3);
 for(const k of ['volWorld','volVoice','volMusic','volFX'])if(Number.isFinite(d[k]))p[k]=round(num(d[k],100));
 // Adopt the new default once. Subsequent slider choices of 4.9 or 5.2
 // must round-trip even though they match a previous default.
 if(d.paceVersion||!(d.pace===5.2||Object.hasOwn(d,'toggleRun')&&d.pace===4.9))
  p.pace=clamp(num(d.pace,6.4)||p.pace,2.1,6.4);
 for(const [key,[,lo,hi]] of Object.entries(extraControls)){
  if(Number.isFinite(d[key]))p[key]=clamp(d[key],lo,hi)
 }
 p.spent=floor(num(d.spent,1e6));p.gifts=floor(num(d.gifts,1e6));
 p.focusEarned=list(d.focusEarned).filter(x=>typeof x==='string'&&/^[A-Za-z0-9_-]{8,42}$/.test(x)).slice(-64);
 for(const k of ['dorm','events','focus','bridgegame','catclub','album','school','day']){
  const o=d.extras?.[k];if(!o||typeof o!=='object'||Array.isArray(o))continue;
  const json=JSON.stringify(o);if(json.length>48200)continue;
  p.extras[k]=JSON.parse(json,(key,value)=>['__proto__','prototype','constructor'].includes(key)?undefined:value)
 }
 const gate=d.extras?.gate;
 if(gate&&typeof gate==='object'&&!Array.isArray(gate)&&['cat','guard'].includes(gate.path)&&[1,2,3].includes(gate.stage)){
  p.extras.gate={path:gate.path,stage:gate.stage};
  const saved=p.extras.gate;
  if(gate.stage===3&&[1,2].includes(gate.reply))saved.reply=gate.reply;
  if(gate.stage===3&&['one','two','z1','z2','grad'].includes(gate.room)){
   saved.room=gate.room;
   if(['bo','five'].includes(gate.plan)){
    saved.plan=gate.plan;
    if(gate.met===true){
     saved.met=true;
     if(typeof gate.photo==='boolean')saved.photo=gate.photo;
     if(gate.kept===true){
      saved.kept=true;
      if([1,2,3].includes(gate.again))saved.again=gate.again
     }
    }
   }
  }
 }
 // HD 10 preserves extras.album across a rollback, even though that
 // version does not display the new composition challenges.
 if(p.extras.album?.framing!=null)p.extras.album.framing=framingUI.clean(p.extras.album.framing);
 for(const key of taskTopics)if(typeof d[key]==='boolean')p[key]=d[key];
 // Earlier wardrobe edits showed the new guest for a wave but saved the
 // old camera. Default those saves to third person until the player opts out.
 if(!p.viewChosen&&typeof CampusCast!=='undefined'&&CampusCast.isGuest(p.character))p.third=true;
 if(!p.name)p.enrolled=false;
 for(const key of [...scoreKeys,'kp','studyCount','article','chain'])p[key]=floor(num(d[key],1e7));
 for(const key of ['walked','cycled','bestRun'])p[key]=num(d[key],1e9);
 p.sensitivity=clamp(num(d.sensitivity,2.4)||.55,.2,2.4);p.fov=clamp(num(d.fov,88)||64,46,88);
 p.season=floor(num(d.season,3));p.period=floor(num(d.period,3));p.quality=floor(num(d.quality,2));
 // Preserve the starting view. Roaming converts presets to moving light.
 p.weather=['season','clear','rain','snow','fog','auto'].includes(d.weather)?d.weather:'season';
 p.skyTime=['fixed','sunrise','sunset','auto'].includes(d.skyTime)?d.skyTime:'fixed';
 p.skyHour=Number.isFinite(d.skyHour)&&d.skyHour>=0&&d.skyHour<24?d.skyHour:10;
 p.autoSeason=d.autoSeason===true;
 if(Number.isFinite(d.weatherPhase)&&d.weatherPhase>=0&&d.weatherPhase<1)p.weatherPhase=d.weatherPhase;
 p.term=max(1,floor(num(d.term,99)));p.labCorrect=d.labCorrect===true;
 for(const k of ['admittedDay','awardedDay'])p[k]=onText(d[k],26);
 for(const k of ['stamps','found','moments','dishes','tipRead','collections'])p[k]=[...new Set(list(d[k]).filter(x=>typeof x==='string').map(x=>onText(x,42)))];
 p.rooms=list(d.rooms).filter(x=>typeof x==='string'&&Object.hasOwn(roomNames,x));p.rooms=[...new Set(p.rooms)];
 p.visits=STOPS.filter(s=>list(d.visits).includes(s.id)).map(s=>s.id);
 p.tourMarks=p.visits.filter(id=>list(d.tourMarks).includes(id));
 for(const k of ['pets','photos'])p[k]=smallIDs(d[k],kittens.length);
 // Keep a previously earned title only with a complete original roster.
 // New residents still need to be met and photographed individually.
 if(list(d.owned).includes('paws')&&p.pets.filter(i=>i<36).length===36)p.owned.push('paws');
 for(const k of ['subjects','termDone','termSkip','questions','loadTests','terms'])p[k]=smallIDs(d[k],k==='terms'?100:k==='loadTests'?3:k==='questions'?80:9);
 if(p.subjects.length!==3)p.subjects=[0,1,2];
 p.termDone=p.termDone.filter(i=>p.subjects.includes(i));
 p.termSkip=p.termSkip.filter(i=>p.subjects.includes(i)&&!p.termDone.includes(i));
 p.terms=p.terms.filter(i=>i>0&&i<=p.term);
 p.plan=readCurriculum(p,d);
 if(!p.plan.legacy)p.awardedDay=p.plan.date;
 p.questions=p.questions.filter(i=>i<72);
 for(let i=0;i<kittens.length;i++){
  const name=shortName(d.catNames?.[i]);if(name)p.catNames[i]=name;
 }
 p.records=list(d.records,25).filter(o=>typeof o?.text==='string').map(o=>({text:onText(o.text,62),delta:floor(num(o.delta,999)),term:floor(num(o.term,99))}));
 if(d.last&&['x','z','yaw','pitch'].every(k=>Number.isFinite(d.last[k]))){
  const x=clamp(d.last.x,groundBounds.west,groundBounds.east);
  p.last={x,z:clamp(d.last.z,groundBounds.north,southLimit(x)),yaw:d.last.yaw%TAU,pitch:clampWalkPitch(d.last.pitch)};
  if(Number.isFinite(d.last.floor))p.last.floor=clamp(d.last.floor,-100,350);
  if(typeof d.last.view==='string'&&SCENIC_VIEWS.some(v=>v.id===d.last.view)){
   p.last.view=d.last.view;
   if(Number.isFinite(d.last.lens))p.last.lens=clamp(d.last.lens,22,92)
  }
 }
 return p
}
// One local writer at a time, even on file: and private HTTP where Web Locks
// may be absent. The short lease gives crash recovery. Comparing the full
// previous record fences stale tabs even after that lease has expired.
const saveLeaseKey=SAVE_ID+'.writer',saveLeaseMs=5000;
const saveTab=Math.random().toString(36).slice(2); // coordination only
const otherSave='另一页正在保存或已更新进度，本页暂停自动保存。';
let localSaves=true,restoringProgress=false,savePause='',lastRecord=null,saveLease='',savePulse=0,saveRetry=0,saveWarned=false;
function readProgress(){
 try{
  lastRecord=localStorage.getItem(SAVE_ID);
  if(lastRecord!==null)return cleanProgress(JSON.parse(lastRecord))
 }catch(e){
  localSaves=false;
  savePause='原存档无法读取，已保留原数据并暂停自动保存。'
 }
 return firstSave();
}
let profile=readProgress();
const firstLakeTrial=lakeTrial&&lastRecord===null;
if(firstLakeTrial){
 // The standalone character build starts at the lake. Keep all ordinary
 // campus saves and any later wardrobe changes in this trial untouched.
 if(CAMPUS_TRIAL==='midolan'||CAMPUS_TRIAL==='glm')Object.assign(profile,savedCharacter({character:CAMPUS_TRIAL}));
 Object.assign(profile,{name:CampusCast.get(profile.character).name,arrived:true,enrolled:true,opened:true,
  third:true,showTips:false,season:0,autoSeason:false,period:0,
  skyTime:'fixed',weather:'clear',skyHour:9.8,audio:false,fov:48,orbitDistance:.8,
  last:{x:-329.56,z:-313.63,floor:4.65,yaw:-1.15,pitch:.198}});
}
function releaseProgress(){
 clearTimeout(savePulse);clearTimeout(saveRetry);savePulse=saveRetry=0;
 try{if(saveLease&&localStorage.getItem(saveLeaseKey)===saveLease)localStorage.removeItem(saveLeaseKey)}catch{}
 saveLease=''
}
function warnProgress(){
 if(saveWarned||!savePause||activeScene!=='walk')return;
 saveWarned=true;toast(savePause+'可在「设置与存档」导出本页进度。','save',7200)
}
function pauseProgress(reason){
 releaseProgress();localSaves=false;savePause=reason;warnProgress()
}
function checkProgress(){
 if(savePause)return;
 try{
  if(localStorage.getItem(SAVE_ID)!==lastRecord||saveLease&&localStorage.getItem(saveLeaseKey)!==saveLease)
   pauseProgress(otherSave)
 }catch{releaseProgress();localSaves=false}
}
function renewProgress(){
 const key=(Date.now()+saveLeaseMs)+':'+saveTab;
 localStorage.setItem(saveLeaseKey,key);saveLease=key;
 clearTimeout(savePulse);
 savePulse=setTimeout(()=>{
  checkProgress();
  if(saveLease)try{renewProgress()}catch{releaseProgress();localSaves=false}
 },2000)
}
function writeProgress(replace=false){
 if(!replace&&savePause){warnProgress();return}
 try{
  const record=JSON.stringify(profile);
  if(!replace){
   checkProgress();
   if(savePause)return;
   const owner=localStorage.getItem(saveLeaseKey),left=parseInt(owner,10)-Date.now();
   if(owner&&owner!==saveLease&&left>0&&left<=saveLeaseMs){
    // The previous page might just have crashed. Recover if its lease expires
    // without another write. A live owner renews before this check.
    localSaves=false;
    if(!saveRetry)saveRetry=setTimeout(()=>{
     saveRetry=0;
     try{
      const next=localStorage.getItem(saveLeaseKey),time=parseInt(next,10)-Date.now();
      if(next!==owner&&time>0&&time<=saveLeaseMs){pauseProgress(otherSave);return}
     }catch{localSaves=false;return}
     saveProgress()
    },left+75);
    return
   }
  }
  clearTimeout(saveRetry);saveRetry=0;
  if(replace||!saveLease)renewProgress();
  if(localStorage.getItem(saveLeaseKey)!==saveLease||!replace&&localStorage.getItem(SAVE_ID)!==lastRecord){
   pauseProgress(otherSave);return
  }
  if(record!==lastRecord||replace)localStorage.setItem(SAVE_ID,record);
  lastRecord=record;localSaves=true;savePause='';saveWarned=false
 }catch{releaseProgress();localSaves=false}
}
function saveProgress(){
 // Do not replace the last playable position with an unpainted arrival.
 // Initial registration is saved independently by the wardrobe.
 if(restoringProgress||activeScene==='walk'&&typeof firstFrame!=='undefined'&&firstFrame.pendingEntry)return;
 if(activeScene==='walk'&&finished){
  if(!walker.fly){
   const {x,z,yaw,pitch,floor}=outsidePose();
   if(x<1000){
    profile.last={x,z,yaw,pitch,floor};
    if(scenicWalk.active)scenicWalk.remember(profile.last)
   }
  }
  // Neither a shared sky nor a festival should overwrite a solo walk.
  const daylight=(typeof campusWeather!=='undefined'&&campusWeather.personal)||modulesUI.events?.outsideSky();
  if(daylight)Object.assign(profile,daylight);
  else{
   profile.period=period;profile.season=season;
   if(typeof campusWeather!=='undefined')Object.assign(profile,campusWeather.capture())
  }
 }
 writeProgress()
}
function exportProgress(){
 saveProgress();const j=JSON.stringify(profile,null,2);
 downloadFile(new Blob([j],{type:'application/json'}),'云游大工-存档-'+profile.term+'.json')
}
let pendingSave=null;
async function importProgress(file){
 if(!file)return;
 try{
  pendingSave=null;
  if(file.size>131072)throw Error('存档文件过大');
  const loaded=cleanProgress(JSON.parse(await file.text()));
  if(!loaded.name||!loaded.enrolled)throw Error('存档还没有完成建角');
  pendingSave=loaded;openPage('restore')
 }catch(e){toast('未导入，请检查存档文件','hint')}
}
function confirmRestore(){
 if(!pendingSave)return;
 const loaded=pendingSave;
 modulesUI.events?.cancel?.();joinCampus=false;
 net.disconnect();resetActivity();clearRoute();closePage();scenicWalk.clear();
 profile=loaded;pendingSave=null;
 profile.owned=earned().map(a=>a[0]);
 writeProgress(true); // Only the explicit replacement confirmation takes ownership.
 // Sound and plugin setup can request a save before the imported position
 // and season have replaced the current scene. Do not capture that old scene.
 restoringProgress=true;
 try{
  applyQuality();captionsStyle();setSound(profile.audio);
  for(const plugin of pluginList)plugin.initialize?.();
  arrive(true)
 }finally{restoringProgress=false}
 saveProgress();toast(localSaves?'已载入 '+profile.name+' 的手册':'本页已载入，未能自动保存，请导出进度。','book')
}
const awardList=[
 ['first','新生报到','凌水新同学','踏进校园',()=>+profile.arrived,1,'mail'],
 ['tour','凌水脚印','校园向导','到访 12 个地点',()=>profile.visits.length,12,'pin'],
 ['campus','全景漫游','大工活地图','走访地图上的每一站',()=>profile.visits.length,STOPS.length,'map'],
 ['class','教室里的第一声到','早八幸存者','在教室首次签到',()=>profile.attended,1,'learn'],
 ['study','坐到闭馆','阅览室常客','完成 3 次自习',()=>profile.selfStudy,3,'book'],
 ['lab','动手量一量','小小实验员','完成一次简支梁实验报告',()=>profile.experiments,1,'lab'],
 ['perfect','写满的试卷','卷面很整洁','通过期末考试',()=>profile.examPass,1,'calendar'],
 ['diploma','毕业快乐','凌水校友','修完培养方案的九门课并确认毕业',()=>+!!profile.plan.date,1,'learn'],
 ['degree','保研资格','云端准研究生','在培养方案中确认毕业，获得游戏保研资格',()=>+hasRecommendation(),1,'learn'],
 ['twoYears','厚积薄发','高年级同学','通过 4 个学期的考试',()=>profile.terms.length,4,'learn'],
 ['takeaway','柜门轻轻关','带饭搭子','从西南门校内侧的外卖柜取一份午饭',()=>+profile.moments.includes('west-meal'),1,'food'],
 ['kitten','伸出友谊之手','猫猫搭子','摸到第一只猫',()=>profile.pets.length,1,'cat'],
 ['kitty','食堂外的朋友圈','猫言猫语','认识 8 只不同的猫',()=>profile.pets.length,8,'cat'],
 ['paws','大工猫咪点名册','全校猫缘第一','摸过全部校园猫',()=>profile.owned.includes('paws')?kittens.length:profile.pets.length,kittens.length,'cat'],
 ['names','今天有新名字啦','校园起名师','给 3 只猫取名',()=>Object.keys(profile.catNames).length,3,'heart'],
 ['portraits','请看镜头','猫咪摄影师','拍下 6 只不同的校园猫',()=>profile.photos.length,6,'photo'],
 ['couple','喜结连理','连理摄影师','帮南门的新人拍一张照片',()=>profile.wedding,1,'camera'],
 ['triple','三张才够','首席跟拍','集齐新人的三种姿势',()=>profile.moments.filter(k=>k.startsWith('wed')).length,3,'heart'],
 ['dinner','吃饭研究所','五史堂试菜官','在五史堂试菜三次',()=>profile.dojo,3,'food'],
 ['chef','吃遍凌水','食堂美食家','抽到八种不同午饭',()=>profile.dishes.length,8,'food'],
 ['run','第一圈','风一样的同学','完成 400 米跑圈挑战',()=>profile.lap,1,'run'],
 ['sprint','风在耳边','凌水飞毛腿','跑完三圈',()=>profile.lap,3,'run'],
 ['road','我在大工走过','两千米选手','徒步 2000 米',()=>floor(profile.walked),2000,'compass'],
 ['bike','单车日记','两轮追风','骑行 1500 米',()=>floor(profile.cycled),1500,'bike'],
 ['explorer','门里的风景','串门高手','进入所有类型的室内场景',()=>profile.rooms.length,Object.keys(roomNames).length,'door'],
 ['framing','镜头里的凌水','凌水取景师','在「凌水寻景」完成五处取景挑战',()=>framingUI.count(),5,'viewpoint'],
 ['seasons','一年四季','凌水追光者','每个季节都按一次快门',()=>profile.moments.filter(k=>k.startsWith('season')).length,4,'sun'],
 ['notes','遗落的手记','校园寻宝家','找齐 5 页手记',()=>profile.found.length,5,'search'],
 ['secret','石桌上的纸条','材料力学课代表','找到林间笔记并完成实验',()=>+(profile.found.includes('beam')&&profile.experiments>0),1,'lab'],
 ['riddle','在门口问个路','门卫老朋友','跟两座校门的师傅聊聊',()=>profile.moments.filter(x=>x.startsWith('guard-')).length,2,'chat'],
 ['heart','一起长大','连理同窗','与在线同学合影',()=>profile.group,1,'people'],
 ['witness','桥上的晚风','旧时光收藏家','黄昏去大工桥看看',()=>+profile.moments.includes('duskbridge'),1,'moon'],
 ...[
  ['deskPost','凌工路二号','小凌的同桌','陪小凌读完五封纸条，回七舍收好最后一封','mail'],
  ['studentDay','从早八到晚归','凌水生活家','完成「大工学生的一天」，在七舍写下日记','tasks'],
  ['focus25','把今天读完','自律搭子','完成一次 25 分钟专注自习','clock'],
  ['roomie','四把钥匙','西山好室友','在线上和一位室友同住','home'],
  ['truss','承重挑战','连理筑桥师','完成一次桥梁极限加载','lab'],
  ['speech','从听众到讲者','返校分享人','获得游戏保研资格后到海宇楼分享','learn'],
  ['bus','坐到底站','校车熟客','坐一次旧线校车，抵达终点','route'],
  ['concert','湖畔节拍','凌水乐迷','在校园音乐会完成八拍','sun'],
  ['climb','西山的坡','西山登山运动员','完成西山爬坡赛','bike'],
  ['fresh','社团见面日','社团新星','参加一次迎新招新','flag'],
  ['graduate','学士帽飞了','凌水毕业生','完成毕业抛帽','learn'],
  ['snow','初雪约定','滚雪球高手','完成雪地活动','star'],
  ['newyear','零点的主楼','跨年搭子','在主楼广场留下跨年愿望','clock'],
  ['studioClass','大家靠近点','班级摄影师','拍一次班级合影','camera']
 ].map(([id,name,title,what,icon])=>[id,name,title,what,()=>+profile.moments.includes(id),1,icon]),
 ...trailData.map(t=>['trail-'+t.id,t.name,t.title,'打卡「'+t.name+'」全部地点',()=>t.stops.filter(id=>profile.visits.includes(id)).length,t.stops.length,'flag'])
];
function earned(){return awardList.filter(k=>k[4]()>=k[5])}
function wearTitle(){return profile.owned.includes(profile.badge)?awardList.find(k=>k[0]===profile.badge)?.[2]||'凌水新同学':'凌水新同学'}
profile.owned=earned().map(a=>a[0]);
function evaluateAwards(){
 let last='';
 for(const row of awardList){
  if(profile.owned.includes(row[0])||row[4]()<row[5])continue;
  profile.owned.push(row[0]);last=row[0];
  if(row[0]==='degree'){profile.awardedDay=profile.plan.date;profile.badge='degree'}
  if(row[0]!=='first')toast('解锁称号　'+row[2],row[6],3600);
 }
 if(last){soundCue('win');saveProgress()}
}
function collect(k,id){
 if(profile[k].includes(id))return false;
 profile[k].push(id);evaluateAwards();saveProgress();return true;
}
function count(k,n=1){profile[k]+=n;evaluateAwards();saveProgress()}
function points(amount,why){
 if(amount<=0)return;
 profile.kp+=amount;profile.records.unshift({text:why,delta:amount,term:profile.term});profile.records.length=min(25,profile.records.length);
 toast(why+'　+'+amount+' 学识点','learn');
 evaluateAwards();saveProgress();soundCue('stamp')
}
function visitStop(id,quiet=false){
 const s=stop(id);if(!s)return;
 if(id==='oldbridge'&&campusWeather.period===1)collect('moments','duskbridge');
 if(collect('visits',s.id)){
  if(!quiet&&id!=='west')toast('已打卡　'+s.name,'pin');
  if(profile.trail)nextTrailPoint();
 }
}
function exportCard(){
 if(!hasRecommendation())return;
 const c=makeCanvas(1440,938),g=c.getContext('2d');
 const ga=g.createLinearGradient(0,0,1440,938);ga.addColorStop(0,'#124f5c');ga.addColorStop(.78,'#0d2b42');ga.addColorStop(1,'#1e4751');g.fillStyle=ga;g.fillRect(0,0,c.width,c.height);
 g.save();paintWoodcut(g,c.width,c.height);g.restore();
 g.strokeStyle='#d9b97b';g.lineWidth=2;g.strokeRect(36,36,1368,866);g.strokeRect(47,47,1346,844);
 function line(t,h,y,color='#fae7bd',font='serif'){
  g.textAlign='center';g.fillStyle=color;g.font='bold '+h+'px '+font;g.fillText(t,720,y,1150);
 }
 line('云 游 大 工　　·　　凌 水 校 区',33,164);line('保研纪念卡',94,317);
 g.strokeStyle='#d9b97b66';g.beginPath();g.moveTo(339,389);g.lineTo(1101,389);g.stroke();
 line(profile.name+' 同学',61,507,'#fffaeb');
 const s=curriculumStatus();
 const line2=s.graduated?'修完 '+s.completed+' 门课　·　'+s.earned+' 学分':'第 '+profile.term+' 学期　·　'+profile.kp+' 学识点';
 line((profile.major||'校园漫游')+'　·　'+line2,35,617,'#f9efda');
 line(profile.awardedDay?profile.awardedDay+'　　获游戏内保研资格':'已获游戏内保研资格',27,720);
 line('本卡仅记录《云游大工》游戏经历，不作真实学业证明',22,832,'#efefdb');
 c.toBlob(blob=>{if(blob)downloadFile(blob,'云游大工·保研纪念卡.png')});
}

function couponBalance(){
 return max(0,120+profile.kp+profile.visits.length*3+profile.lap*5+profile.gifts-profile.spent)
}
function spendCoupons(n){
 if(!Number.isInteger(n)||n<0||n>couponBalance())return false;
 profile.spent+=n;saveProgress();return true
}
function giftCoupons(n){if(Number.isInteger(n)&&n>0){profile.gifts+=n;saveProgress()}}
