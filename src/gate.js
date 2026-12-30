// A short walk from the arrival film into the first desk letter. Keep the
// choice local. Looking at a cat's handbook entry never advances the walk.
const gateUI=(()=>{
 const state=()=>profile.extras.gate;
 // No timer or calendar check. A fresh page or a trip back to the title
 // screen ends the visit, even if the player returns on the same day.
 let finishedHere=null,metHere=null,view='';
 const souvenirCameras=new WeakSet();
 function waiting(){
  const s=state();
  return s?.stage===3&&s!==finishedHere&&!s.reply
 }
 function leave(){finishedHere=metHere=null}
 function unmount(destination){if(destination!=='gate')view=''}
 const gateGuard=()=>guards.find(g=>g.gate==='west'&&g.name==='西南门保安');
 const kitten=()=>catSpots.findIndex(c=>c.place==='west'&&c.name==='团长');
 function matches(path,id){
  return state()?.path===path&&(path==='guard'?id===gateGuard():id>=0&&id===kitten())
 }
 function asking(g){return state()?.stage===1&&matches('guard',g)}
 function meet(path,id){
  if(state()?.stage!==1||!matches(path,id))return;
  state().stage=2;
  if(route?.target.gateStory)clearRoute();
  saveProgress()
 }
 function ready(path,id){return state()?.stage===2&&matches(path,id)}
 function guide(path){
  const i=kitten(),cat=path==='cat';
  const target=cat?catSpots[i]:gateGuard();
  if(!target)return toast('西南门还在准备，稍后再试。','hint');
  // Stop on the approach side of the guard booth, within talking range.
  const [x,z]=cat?[target.x,target.z]:findFree(target.x-2,target.z,.36,2);
  profile.extras.gate={path,stage:1};
  profile.trail='';saveProgress();
  toast(cat?'靠近'+catName(i)+'，看看它，再摸摸它。':'靠近西南门保安，和他聊聊。',cat?'cat':'chat',4500);
  return startRoute({x,z,id:cat?'cat'+i:'gate-guard',cat:cat?i:null,
   name:cat?catName(i):target.name,reach:cat?2.8:2,gateStory:true})
 }
 // The original destination never changes. The other stop can be
 // chosen once, on a later visit, without replacing the first memory.
 const other=s=>s.plan==='bo'?'five':'bo';
 const atPlace=id=>id==='bo'?indoor==='read':id==='five'&&fifthDining(indoor);
 // Leaving after the activity can happen before the conversation. Never
 // skip that conversation or mark it kept on the player's behalf.
 const returned=s=>s?.kept&&s!==metHere;
 function outing(s){
  if(!s?.again)return s;
  return {...s,plan:other(s),met:s.again>=2,kept:s.again===3}
 }
 function recall(){
  const s=state();
  if(!returned(s))return '';
  const library=s.plan==='bo';
  // Only a shutter in the first meeting is recorded. An ordinary camera
  // or an older save tells us nothing about the player's photos.
  const line=library?
   (s.photo?'那天在伯川拍完照片，我翻过一页纸。':'伯川那盏绿罩台灯下，我翻过一页纸。')+
    '小凌在第三行点的句号，隔着纸也摸得着。':
   '五史堂里，餐盘碰得叮当响。隔着两排桌子，我还是听出了小凌的声音。'+
    (s.photo?'拍完照片，小凌才肯把筷子放下。':'那双筷子，还举得老高。');
  const action=s.again?btn('gate-first','翻看那天','book','hollow small'):
   btn('gate-again',library?'这回约五史堂':'这回约伯川','chat','minor small');
  return '<aside class="gate-recall"><small>'+ico('book',16)+'　手账夹页 · '+stop(s.plan).name+'</small><p>'+
   line+'</p>'+action+'</aside>'
 }
 function photo(){
  const s=state();
  if(!s?.met||s.again||s.photo||!atPlace(s.plan)||!souvenirCameras.has(mode))return;
  s.photo=true;saveProgress()
 }
 // Only completed activities count, even with the timetable paused.
 function record(kind){
  const s=state();
  if(s?.stage!==3||s.met&&s.again!==1)return false;
  if(kind==='class'&&indoor==='class'&&!s.room&&doorDest[roomOrigin]==='class'){
   s.room=roomOrigin;return true
  }
  const {plan}=outing(s);
  if(!atPlace(plan)||kind!==(plan==='bo'?'read':'taste'))return false;
  if(s.again)s.again=2;
  else {s.met=true;s.photo=false;metHere=s}
  saveProgress();return true
 }
 function link(){
  const s=outing(state());
  if(!s?.room||s.kept)return '';
  return btn('gate-talk',s.met?'和小凌碰头':s.plan?'看课后约定 · '+(s.plan==='bo'?'伯川':'五史堂'):'小凌在等你','chat','minor small')
 }
 function instruction(icon,hint){
  return hint?'<div class="gate-hint">'+ico(icon,17)+'<span>'+esc(hint)+'</span></div>':''
 }
 // The same doodle identifies a seat in class and in both memories.
 function deskSketch(cat){
  const drawing=cat?
   '<path fill="#f6d198" d="M44 38q-1-20 18-19 20 0 19 18l-3 5H47z"/>'+
   '<path fill="#fff7dc" d="M36 31l1-14 8 6q5-2 10 0l8-6-1 14c4 14-28 14-26 0Z"/>'+
   '<path d="M40 31q2 2 4 0m9 0q2 2 4 0m-10 3h3m17-14-1 5m7-2-3 4M79 36q14 2 11-9-1-4-5-1M26 19h5l-6 6h5m-13-15 6-1-6 8 7-1"/>' :
   '<path fill="#f6d198" d="M42 17l33 4-1 22-32-4z"/><path fill="#fff7dc" d="M42 17l8-5 32 4-7 5m7-5-1 21-7 6"/>'+
   '<path d="M54 14l1-7 14 2-1 7M47 19l-1 20m24-18-1 19M32 24l-16-2m15 8-24-2m24 8-9-1M53 26l10 1v6l-11-1z"/>';
  return '<svg aria-hidden="true" class="gate-sketch" viewBox="0 0 112 66" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">'+
   '<path stroke="#b4563e" d="M27 46q22-3 61-1l-2 4-58 1zM34 51l-2 11m48-12 2 12M93 44l4-33 6 1-6 35-8 1"/>'+
   drawing+'</svg>'
 }
 function afterClass(s){
  const cat=s.path==='cat',library=s.plan==='bo',here=atPlace(s.plan);
  const place=stop(s.plan||s.room).name;
  let lines,buttons,hint='',title='下课，一起走吗？';
  if(!s.plan){
   lines=[cat?'我一眼就认出了猫爪印便签。小椅子上蜷着一只猫。':
    '过道边的座位果然空着。小凌推来一只纸折的小箱子。“看，能走直线。”',
    '下课铃响了。小凌的肚子也响了。',
    '“笔记第三行，你记全了吗？要不……先吃饭？”'];
   buttons=btn('gate-five','先去五史堂','food','primary')+btn('gate-bo','一起去伯川','book','minor')
  }else if(!s.met){
   title=s.again?'这回，换我留座':library?'绿罩台灯那一排':'找那双筷子';
   lines=s.again?[library?'上回隔着两排桌子，小凌喊得半个食堂都回了头。':
    '上回在伯川，咱俩趴在桌上对笔记，肚子叫了好几回。',
    library?'我给小凌发了条消息。“这回去伯川补那半行。你找绿罩台灯，我给你留座。”':
     '我给小凌发了条消息。“这回先吃。五史堂，我去占座！”']:
    [library?'“伯川一楼，绿罩台灯那排。你带上本子，我给你留个位置。”':
     '“五史堂见！上西山慢点走。人多找不着我的话，就看谁把筷子举得最高。”'];
   // A reply might arrive after either outing. Let it change the current
   // exchange, without changing a conversation already in the notebook.
   if(s.reply===1&&cat)lines.push(s.again?'小凌发来一张歪嘴猫。“胡子还空着呢，今天带笔了吗？”':
    '小凌又发来那张猫脸。“铅笔我带了，胡子可归你画。”');
   if(s.reply===1&&!cat)lines.push(s.again?'小凌回我。“你带路我就放心了。走错了，咱俩再去问师傅。”':
    '小凌发来一个向左拐的箭头。“说好你带路，可别跟着我的箱子走。”');
   if(s.reply===2)lines.push(s.again?'小凌回了一个笑脸。“好，咱们都有空的时候见。”':'小凌又捎来一句。“你先忙，哪天有空都行。”');
   hint=library?'进伯川阅览室，选「读一篇笔记」并答题。':'进五史堂，抽一道菜，再点「替五史堂试菜」。';
   buttons=here?(library?btn('selfStudy','读一篇笔记','book','primary'):btn('lunch','五史堂试菜','food','primary')):
    btn('gate-way','指路到'+place,'route','primary');
   buttons+=btn('day','稍后再去','back','minor')
  }else{
   title=s.again?'小凌，这儿！':'给你留了个位置';
   if(s.again){
    lines=library?['小凌在过道里东张西望。我刚想喊，才想起这儿可不是五史堂。',
     cat?'我把画着小椅子的便签举过头顶，指了指身边的空座。':'我把那只小纸箱举过头顶，指了指身边的空座。',
     '小凌挨着我坐下，在本子上写了四个字，推过来。“看见你啦。”']:
     ['“小凌！这儿！”我举起筷子。报到那天是小凌喊我，这回轮到我了。',
      '“上回在伯川那么小声，今天倒是整排都听见了。”小凌笑着指指空椅子。“这儿有人吗？”',
      '“有啊。”我拉开椅子。“给你留的。”']
   }else{
    lines=library?['小凌把本子转了半圈。第三行只记了前半句。我低头一看，巧了，我只记了后半句。',
     '两份笔记往灯下一拼，刚好凑成一行。小凌捏着铅笔，郑重地补了个句号。']:
     ['我端着餐盘找了半圈。人堆里，忽然冒出来一双筷子。',
      '“'+profile.name+'！这儿！”报到那天，我得回头才知道是谁在喊。今天，光听声音就认出来了。'];
    lines.push(cat?'小凌把那张猫爪印便签贴到我的本子上。“座位给你，猫也归你。”':
     '小凌把那只纸箱子塞给我。“拿着，这个不用两个人抬。”')
   }
   buttons=btn(s.kept?'day':'gate-keep',s.kept?'回到校园任务':'收好这段回忆','check','primary');
   if(here&&!s.kept){
    buttons+=btn('gate-photo',s.photo&&!s.again?'再拍一张':'拍张留念','camera','minor')
   }
  }
  return sectionTop('小凌　/　'+place,title,btn('day','返回任务','back','hollow small'))+
   '<article class="gate-note"><small>'+ico(s.plan?(library?'book':'food'):'learn',18)+'　'+
   esc(place)+' · '+(s.again?'第二次见面':s.met?'课后回忆':'课后约定')+'</small>'+lines.map(line=>'<p>'+esc(line)+'</p>').join('')+
   instruction(library?'book':'food',hint)+
   '<div class="row wrap">'+buttons+deskSketch(cat)+'</div></article>'
 }
 function action(key){
  const s=state();
  if(key==='gate-first'&&panelKey==='day'&&s?.again){
   view='first';return openPage('gate')
  }
  if(key==='gate-again'&&panelKey==='day'&&returned(s)&&!s.again){
   s.again=1;saveProgress();view='class';return openPage('gate')
  }
  if(key==='gate-talk'&&s?.room&&['day','lesson','lunch'].includes(panelKey)){
   view='class';return openPage('gate')
  }
  if(key==='gate-post'&&state()?.stage===3&&panelKey==='day'&&state()!==finishedHere){
   view='post';return openPage('gate')
  }
  if(key==='gate-open'){
   view='';
   if(mode?.kind==='guard'||mode?.kind==='kitty')resetActivity();
   return openPage('gate')
  }
  if(panelKey!=='gate')return;
  if(view==='class'&&s?.room){
   if(!s.plan&&(key==='gate-bo'||key==='gate-five')){
    s.plan=key.slice(5);saveProgress();return openPage('gate')
   }
   const visit=outing(s);
   if(visit.plan&&!visit.met&&key==='gate-way')return modulesUI.day.guideTo(visit.plan);
   if(visit.met&&!visit.kept&&atPlace(visit.plan)&&key==='gate-photo'){
    startCamera();
    if(mode?.kind==='camera'&&!s.again)souvenirCameras.add(mode)
   }
   if(visit.met&&!visit.kept&&key==='gate-keep'){
    if(s.again)s.again=3;else s.kept=true;
    saveProgress();openPage('day')
   }
   return
  }
  if(!s&&(key==='gate-cat'||key==='gate-guard'))return guide(key.slice(5));
  if(s?.stage===1&&key==='gate-guide')return guide(s.path);
  if(key==='gate-finish'&&s?.stage===2){
   s.stage=3;finishedHere=s;saveProgress();soundCue('stamp');openPage('day')
  }
  if(view==='post'&&waiting()&&(key==='gate-yes'||key==='gate-later')){
   s.reply=key==='gate-yes'?1:2;
   saveProgress();soundCue('page');
   openPage('gate')
  }
 }
 function card(){
  const {path,stage}=state()||{},cat=path==='cat';
  const visit=outing(state());
  const memories=(stage===3?btn('gate-open','看回忆','right','hollow small'):'')+
   (visit?.kept?btn('gate-talk','课后回忆 · '+(visit.plan==='bo'?'伯川':'五史堂'),'book','hollow small'):'');
  if(waiting())return '<aside class="gate-invite">'+ico('mail',22)+
   '<div><small>小凌的留言　/　西南门</small><strong>'+(cat?'它又盖了一枚章':'找到那只轮子了')+'</strong></div>'+
   '<div class="gate-links">'+btn('gate-post','拆开看看','mail','minor small')+memories+'</div></aside>';
  const line=stage===3?(cat?'沾了爪印的报到单':'只有一只轮子的箱子'):
   stage===2?'小凌有话对你说':stage===1?(cat?'和小凌去摸摸'+catName(kitten()):'陪小凌去找西南门保安'):
   profile.role==='毕业生'?'回忆报到那天':'“'+profile.name+'！等一下！”';
  return '<aside class="gate-invite">'+ico(cat?'cat':'chat',22)+
   '<div><small>西南门　/　第一次有人喊我</small><strong>'+esc(line)+'</strong></div>'+
   '<div class="gate-links">'+(stage===3?memories:btn('gate-open',stage?'继续故事':'回头看看','right','minor small'))+
   (state()?.reply?btn('gate-post','看留言','mail','hollow small'):'')+'</div></aside>'
 }
 function page(){
  if(view==='first')return afterClass({...state(),again:0});
  if(view==='class')return afterClass(outing(state()));
  const reading=view==='post';
  const {path='',stage=0}=state()||{},cat=path==='cat';
  let text,actions,caption,hint='';
  if(reading){
   const reply=state().reply;
   caption=cat?'第二枚章　·　西南门':'失物招领　·　西南门';
   text=cat?['“'+profile.name+'，那位向导又来了。在我笔记本上盖了个章。”',
    '“这回它跟了我一路。下次一起给它画张像？”']:
    ['“'+profile.name+'，找到小轮子了！师傅从抽屉里一掏，嘿，正好安上。”',
     '“箱子能走直线了。我倒想绕个远，咱俩再走一趟？”'];
   const yes=cat?'我来画胡子':'这回我带路';
   if(reply)text.push(reply===1?(cat?'我回了「我来画胡子」。小凌发来一张歪歪的猫脸，特地空着两边。':'我回了「这回我带路」。小凌说，走错了就再去问师傅。'):
    '我回了「下回吧」。小凌说，好，以后顺路的日子还长。');
   actions=reply?btn('day','回到校园任务','back','primary'):
    btn('gate-yes',yes,'chat','primary')+btn('gate-later','下回吧','mail','minor')
  }else if(!stage){
   caption='报到那天　·　西南门外';
   text=['“'+profile.name+'！等一下！你的报到单！”',
    '一个同学拖着箱子追上来。箱子只剩一只轮子，走两步，就往左拐。',
    '“我叫小凌。刚跟家里说我认得路……你知道怎么去西山吗？”'];
   actions=btn('gate-cat','跟那只猫走？','cat','primary')+btn('gate-guard','一起去问路','chat','minor')
  }else if(stage===1){
   caption='同行　·　'+(cat?'临时向导':'两个人的行李');
   text=[cat?'“好啊。要是它带咱俩去食堂呢？”':'“我扶箱子。你先问，还是我先问？”'];
   hint=cat?'找到'+catName(kitten())+'，靠近后选「看看」，再摸摸它。':'走到西南门保安身边，和他聊聊。';
   actions=btn('gate-guide','继续指路','route','primary')
  }else{
   caption='报到那天　·　'+(cat?'第一枚章':'一人一边');
   text=cat?['报到单刚放到箱子上，一只猫爪就按了上去。','“还没报到，它先给你盖了个章。”小凌在爪印旁画了把小椅子。',
    '“明早我也画一张，贴在旁边的桌上。你看见了就来坐。”']:
    ['“推着车上去……”小凌低头看了看箱子。“师傅，独轮车也行吗？”',
     '我笑着拎起另一头。“一、二，走！”这回，箱子总算走了条直线。',
     '“明早上课，我给你留个座。过道边上，好找。”'];
   actions=stage===2?btn('gate-finish','说好了，明早见','check','primary'):btn('day','回到校园任务','back','primary')
  }
  return sectionTop('报到续篇　/　'+(reading?'回访':stage>=2?'尾声':stage?'同行':'初遇'),reading?'又在校门口':'第一次有人喊我',btn('day','返回任务','back','hollow small'))+
   '<article class="gate-scene"><figure>'+gateFilm(path,reading?1:stage,reading)+'<figcaption>'+caption+'</figcaption></figure>'+
   '<section><small>小凌　·　新同学</small>'+text.map(t=>'<p>'+esc(t)+'</p>').join('')+
   instruction('route',hint)+
   '<div class="row wrap">'+actions+'</div></section></article>'
 }
 function memory(){
  if(!state()?.room)return '';
  return state().path==='cat'?'那张猫爪印便签，你一眼就认出来了吧？':'过道边的座位好找吧？'
 }
 function journal(path){
  if(!path)return '';
  return '<p>'+(path==='cat'?'报到单上多了一枚爪印。我没舍得擦。':'一人拎一边，原来一只坏箱子也能走直线。')+
   '通知书里说的，第一次喊我名字的朋友，我知道是谁了。小凌。</p>'
 }
 return {page,action,card,meet,asking,ready,memory,journal,waiting,leave,unmount,record,link,recall,photo}
})();
