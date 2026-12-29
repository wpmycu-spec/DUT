// A short walk from the arrival film into the first desk letter. Keep the
// choice local. Looking at a cat's handbook entry never advances the walk.
const gateUI=(()=>{
 const state=()=>profile.extras.gate;
 const kitten=()=>catSpots.findIndex(c=>c.place==='west'&&c.name==='团长');
 function matches(path,id){
  return state()?.path===path&&(path==='guard'?id==='west':id>=0&&id===kitten())
 }
 function meet(path,id){
  if(state()?.stage!==1||!matches(path,id))return;
  state().stage=2;
  if(route?.target.gateStory)clearRoute();
  saveProgress()
 }
 function ready(path,id){return state()?.stage===2&&matches(path,id)}
 function guide(path){
  const i=kitten(),cat=path==='cat';
  const target=cat?catSpots[i]:guards.find(g=>g.gate==='west');
  if(!target)return toast('西南门还在准备，稍后再试。','hint');
  // Stop on the approach side of the guard booth, within talking range.
  const [x,z]=cat?[target.x,target.z]:findFree(target.x-2,target.z,.36,2);
  profile.extras.gate={path,stage:1};
  profile.trail='';saveProgress();
  toast(cat?'靠近'+catName(i)+'，看看它，再摸摸它。':'靠近西南门保安，和他聊聊。',cat?'cat':'chat',4500);
  return startRoute({x,z,id:cat?'cat'+i:'gate-guard',cat:cat?i:null,
   name:cat?catName(i):target.name,reach:cat?2.8:2,gateStory:true})
 }
 function action(key){
  if(key==='gate-open'){
   if(mode?.kind==='guard'||mode?.kind==='kitty')resetActivity();
   return openPage('gate')
  }
  if(panelKey!=='gate')return;
  const s=state();
  if(!s&&(key==='gate-cat'||key==='gate-guard'))return guide(key.slice(5));
  if(s?.stage===1&&key==='gate-guide')return guide(s.path);
  if(key==='gate-finish'&&s?.stage===2){
   s.stage=3;saveProgress();soundCue('stamp');openPage('day')
  }
 }
 function card(){
  const {path,stage}=state()||{},cat=path==='cat';
  const line=stage===3?(cat?'沾了爪印的报到单':'只有一只轮子的箱子'):
   stage===2?'小凌有话对你说':stage===1?(cat?'和小凌去摸摸'+catName(kitten()):'陪小凌去找西南门保安'):
   profile.role==='毕业生'?'回忆报到那天':'“'+profile.name+'！等一下！”';
  return '<aside class="gate-invite">'+ico(cat?'cat':'chat',22)+
   '<div><small>西南门　/　第一次有人喊我</small><strong>'+esc(line)+'</strong></div>'+
   btn('gate-open',stage===3?'看回忆':stage?'继续故事':'回头看看','right','minor small')+'</aside>'
 }
 function page(){
  const {path='',stage=0}=state()||{},cat=path==='cat';
  let text,actions,caption;
  if(!stage){
   caption='九月一日　·　西南门外';
   text=['“'+profile.name+'！你掉了一张报到单！”',
    '一个同学拖着箱子追上来。箱子只剩一只轮子，走两步，就往左拐。',
    '“我叫小凌。刚跟家里说我认得路……其实我连门往哪边开都不知道。”'];
   actions=btn('gate-cat','跟那只猫走？','cat','primary')+btn('gate-guard','一起去问路','chat','minor')
  }else if(stage===1){
   caption='同行　·　'+(cat?'临时向导':'两个人的行李');
   text=cat?['“好啊。要是它带咱俩去食堂呢？”','跟着指引找到'+catName(kitten())+'，靠近后选「看看」，再摸摸它。']:
    ['“我扶箱子。你先问，还是我先问？”','跟着指引走到西南门保安身边，和他聊聊。'];
   actions=btn('gate-guide','继续指路','route','primary')
  }else{
   caption='九月一日　·　'+(cat?'第一枚章':'一人一边');
   text=cat?['报到单刚放到箱子上，一只猫爪就按了上去。','“得，咱俩还没进校，它先给你盖了个章。”',
    '小凌在爪印旁边画了一把小椅子。“明早上课，看见这个记号就坐我旁边。”']:
    ['师傅一挥手，我俩同时开口，又同时让对方先说。','小凌笑得直不起腰。我俩一人拎起箱子一边，走得比有轮子还快。',
     '“明早上课，我给你留个座。靠过道的，放得下咱俩的箱子。”'];
   actions=stage===2?btn('gate-finish','说好了，明早见','check','primary'):btn('day','回到校园任务','back','primary')
  }
  return sectionTop('报到续篇　/　'+(stage>=2?'尾声':stage?'同行':'初遇'),'第一次有人喊我',btn('day','返回任务','back','hollow small'))+
   '<article class="gate-scene"><figure>'+gateFilm(path,stage)+'<figcaption>'+caption+'</figcaption></figure>'+
   '<section><small>小凌　·　新同学</small>'+text.map(t=>'<p>'+esc(t)+'</p>').join('')+
   '<div class="row wrap">'+actions+'</div></section></article>'
 }
 function memory(){
  if(state()?.stage!==3)return '';
  return state().path==='cat'?'我在空座上画了个猫爪印，认出来了吧？':'今天没带箱子，过道边的座位还是给你留着。'
 }
 function journal(path){
  if(!path)return '';
  return '<p>'+(path==='cat'?'报到单上多了一枚爪印。我没舍得擦。':'一人拎一边，原来一只坏箱子也能走直线。')+
   '通知书里说的，第一次喊我名字的朋友，我知道是谁了。小凌。</p>'
 }
 return {page,action,card,meet,ready,memory,journal}
})();
