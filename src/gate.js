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
 const returned=s=>s?.met&&s!==metHere;
 function outing(s){
  if(!s?.again)return s;
  return {...s,plan:other(s),met:s.again>=2,kept:s.again===3}
 }
 function recall(){
  const s=state();
  if(!returned(s))return '';
  const library=s.plan==='bo';
  // Older meetings did not record the shutter. Don't infer a missed shot.
  let line=library?'伯川那排绿罩台灯，我一眼就认得出咱俩坐过的地方。':
   '上西山那段坡走得我直喘气。进了五史堂，一抬头就看见小凌在挥筷子。';
  if(s.photo===true)line=library?'在伯川拍完照片，小凌又把本子推过来。“等会儿，第三行是不是还差个负号？”':
   '在五史堂拍完照片，我才腾出手来吃饭。小凌还举着筷子，问我下回占哪排。';
  if(s.photo===false)line=library?'那天在伯川没拍照。倒是记住了那盏绿罩台灯，还有小凌一直没抄全的第三行。':
   '上回在五史堂光顾着吃，没拍照。现在一上西山那段坡，就想起小凌隔着两排桌子朝我挥筷子。';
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
  return btn('gate-talk',s.met?'和小凌碰头':s.plan?'看课后约定':'小凌在等你','chat','minor small')
 }
 function afterClass(s){
  const cat=s.path==='cat',library=s.plan==='bo',place=stop(s.room).name;
  const here=atPlace(s.plan);
  let lines,buttons;
  if(!s.plan){
   lines=[cat?'小凌把笔记本推过来。那把小椅子上多了一只睡得四仰八叉的猫。':'小凌把草稿纸折成一只小箱子，顺着桌面推过来。“看，这个能走直线。”',
    '“你一会儿有课吗？我想去伯川补笔记，又有点饿。你呢？”'];
   buttons=btn('gate-five','先去五史堂','food','primary')+btn('gate-bo','一起去伯川','book','minor')
  }else if(!s.met){
   lines=library?['“伯川一楼见。你找绿罩台灯那排，我在那儿给你留个位置。”',
    '进伯川图书馆的阅览室，读一篇笔记并答题。']:['“那我先去排队。你慢慢走，上西山那段坡还挺长的。”',
    '走进五史堂，抽一道菜，再点「替五史堂试菜」。'];
   buttons=here?btn('close',library?'去读笔记':'去试菜','arrow','primary'):
    btn('gate-way','指路到'+stop(s.plan).name,'route','primary');
   buttons+=btn('day','改天再去','back','minor')
  }else{
   lines=library?['我刚放下笔，小凌就把本子转了半圈。“第三行，我一直没跟上。你这儿怎么记的？”',
    '我把那一行指给小凌看。我们拿同一支铅笔，把两份笔记拼成了完整的一页。']:
    ['我端着餐盘找了半圈，才看见小凌举着筷子，隔着两排桌子朝我挥手。',
     '“快坐。我刚跟对面说，这儿有人了。”报到那天还不敢开口问路的人，今天嗓门倒挺大。'];
   if(s.again){
    lines=library?['小凌先到了，给我把旁边的椅子拉出来。“这回你没走错吧？”',
     '“上次是你在五史堂喊我。这儿可不能喊。”我把声音压得很低，俩人还是笑了。']:
     ['五史堂正赶上饭点。小凌把书包从旁边的椅子上拿下来，冲我招手。',
      '“今天不用补笔记？”“补完了。第三行这回我可没落下。”']
   }else lines.push(cat?'临走，小凌在我的课表上补了两只猫耳朵。':'临走，小凌把那只纸箱子塞给我。“拿着，今天不用两个人抬。”');
   buttons=btn(s.kept?'day':'gate-keep',s.kept?'回到校园任务':'收好这段回忆','check','primary');
   if(here&&view!=='first'){
    lines.push(library?'“拍张桌子的照片吧。下回还是这盏灯。”':'“把这排座位拍下来吧。下回谁先到，谁占座。”');
    buttons+=btn('gate-photo','拍张留念','camera','minor')
   }
  }
  const where=s.met?stop(s.plan).name:place;
  return sectionTop('小凌　/　'+where,s.met?'给你留了个位置':'下课，一起走吗？',btn('day','返回任务','back','hollow small'))+
   '<article class="gate-note"><small>'+ico(s.plan?(library?'book':'food'):'learn',18)+'　'+
   esc(place)+' · 课后约定</small>'+lines.map(line=>'<p>'+esc(line)+'</p>').join('')+
   '<div class="row wrap">'+buttons+'</div></article>'
 }
 function action(key){
  const s=state();
  if(key==='gate-first'&&panelKey==='day'&&s?.again){
   view='first';return openPage('gate')
  }
  if(key==='gate-again'&&panelKey==='day'&&returned(s)&&!s.again){
   s.kept=true;s.again=1;saveProgress();view='class';return openPage('gate')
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
   if(visit.met&&atPlace(visit.plan)&&key==='gate-photo'){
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
  if(waiting())return '<aside class="gate-invite">'+ico('mail',22)+
   '<div><small>小凌的留言　/　西南门</small><strong>'+(cat?'它又盖了一枚章':'找到那只轮子了')+'</strong></div>'+
   btn('gate-post','拆开看看','mail','minor small')+'</aside>';
  const line=stage===3?(cat?'沾了爪印的报到单':'只有一只轮子的箱子'):
   stage===2?'小凌有话对你说':stage===1?(cat?'和小凌去摸摸'+catName(kitten()):'陪小凌去找西南门保安'):
   profile.role==='毕业生'?'回忆报到那天':'“'+profile.name+'！等一下！”';
  return '<aside class="gate-invite">'+ico(cat?'cat':'chat',22)+
   '<div><small>西南门　/　第一次有人喊我</small><strong>'+esc(line)+'</strong></div>'+
   '<div class="gate-links">'+btn('gate-open',stage===3?'看回忆':stage?'继续故事':'回头看看','right','minor small')+
   (outing(state())?.kept?btn('gate-talk','课后回忆','book','hollow small'):'')+
   (state()?.reply?btn('gate-post','看留言','mail','hollow small'):'')+'</div></aside>'
 }
 function page(){
  if(view==='first')return afterClass({...state(),again:0});
  if(view==='class')return afterClass(outing(state()));
  const reading=view==='post';
  const {path='',stage=0}=state()||{},cat=path==='cat';
  let text,actions,caption;
  if(reading){
   const reply=state().reply;
   caption=cat?'第二枚章　·　西南门':'失物招领　·　西南门';
   text=cat?['“'+profile.name+'，我又碰见那位向导了。今天它踩在我笔记本上，左一枚，右一枚。”',
    '“上回咱俩跟着它，这回它跟了我一路。下次一起去给它画张像？”']:
    ['“'+profile.name+'，门卫师傅叫住我，从抽屉里摸出一只小轮子。你猜怎么着？还真是我箱子上的！”',
     '“箱子能走直线了。我倒想绕个远，咱俩再走一趟那条路？”'];
   const yes=cat?'我来画胡子':'这回我带路';
   if(reply)text.push(reply===1?(cat?'我回了「我来画胡子」。小凌发来一张歪歪扭扭的猫脸，特地给我空了两边。':'我回了「这回我带路」。小凌说，好啊，走错了就再去问师傅。'):
    '我回了「下回吧」。小凌说，好，反正以后顺路的日子还长。');
   actions=reply?btn('day','回到校园任务','back','primary'):
    btn('gate-yes',yes,'chat','primary')+btn('gate-later','下回吧','mail','minor')
  }else if(!stage){
   caption='报到那天　·　西南门外';
   text=['“'+profile.name+'！你掉了一张报到单！”',
    '一个同学拖着箱子追上来。箱子只剩一只轮子，走两步，就往左拐。',
    '“我叫小凌。刚跟家里说我认得路……你知道怎么去西山吗？”'];
   actions=btn('gate-cat','跟那只猫走？','cat','primary')+btn('gate-guard','一起去问路','chat','minor')
  }else if(stage===1){
   caption='同行　·　'+(cat?'临时向导':'两个人的行李');
   text=cat?['“好啊。要是它带咱俩去食堂呢？”','跟着指引找到'+catName(kitten())+'，靠近后选「看看」，再摸摸它。']:
    ['“我扶箱子。你先问，还是我先问？”','跟着指引走到西南门保安身边，和他聊聊。'];
   actions=btn('gate-guide','继续指路','route','primary')
  }else{
   caption='报到那天　·　'+(cat?'第一枚章':'一人一边');
   text=cat?['报到单刚放到箱子上，一只猫爪就按了上去。','“得，咱俩还没进校，它先给你盖了个章。”',
    '小凌在爪印旁边画了一把小椅子。“明早上课，看见这个记号就坐我旁边。”']:
    ['“西山？”师傅一指坡顶，“箱子一人抬一边，省劲儿！”','小凌笑得直不起腰。我俩一人拎起箱子一边，走得比有轮子还快。',
     '“明早上课，我给你留个座。靠过道的，放得下咱俩的箱子。”'];
   actions=stage===2?btn('gate-finish','说好了，明早见','check','primary'):btn('day','回到校园任务','back','primary')
  }
  return sectionTop('报到续篇　/　'+(reading?'回访':stage>=2?'尾声':stage?'同行':'初遇'),reading?'又在校门口':'第一次有人喊我',btn('day','返回任务','back','hollow small'))+
   '<article class="gate-scene"><figure>'+gateFilm(path,reading?1:stage)+'<figcaption>'+caption+'</figcaption></figure>'+
   '<section><small>小凌　·　新同学</small>'+text.map(t=>'<p>'+esc(t)+'</p>').join('')+
   '<div class="row wrap">'+actions+'</div></section></article>'
 }
 function memory(){
  if(state()?.stage!==3)return '';
  return state().path==='cat'?'那张猫爪印便签，你一眼就认出来了吧？':'今天没带箱子，过道边的座位还是给你留着。'
 }
 function journal(path){
  if(!path)return '';
  return '<p>'+(path==='cat'?'报到单上多了一枚爪印。我没舍得擦。':'一人拎一边，原来一只坏箱子也能走直线。')+
   '通知书里说的，第一次喊我名字的朋友，我知道是谁了。小凌。</p>'
 }
 return {page,action,card,meet,asking,ready,memory,journal,waiting,leave,unmount,record,link,recall,photo}
})();
