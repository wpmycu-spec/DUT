// A read-only record of credits. The school module owns enrolment, attendance,
// exam receipts and graduation. Opening a row only looks up the course.
const curriculumUI=(()=>{
 let filter='all',picked=-1;
 const fixed=c=>c.attended||c.skipped;
 const termOf=s=>s.courses.filter(c=>c.selected);
 function priority(s){
  const term=termOf(s),needed=term.filter(c=>!c.term);
  return needed.find(c=>c.skipped)||needed.find(c=>!fixed(c))||
   (term.some(c=>c.term&&!fixed(c))&&s.courses.find(c=>!c.term&&!c.selected))||
   needed[0]||term.find(c=>!fixed(c))||term[0];
 }
 // Gold ink on the edge of the handbook. Everything is local to the page.
 function cap(){
  return '<svg class="cp-cap" viewBox="0 0 150 116" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+
   '<path d="M4 79l49 24 88-28M13 87l38 20 71-22M7 73l46 21 90-28M14 67l41 18 82-25" opacity=".4"/>'+
   '<g transform="rotate(-10 74 46)" stroke-width="1.6"><path d="M38 42v22q34 18 70 0V42" fill="#17525a"/>'+
   '<path d="M5 32L72 9l70 24-70 22z" fill="#21626a"/><path d="M72 32l46 8v24m0 5-4 14 4 3 4-3z"/>'+
   '<circle cx="118" cy="66" r="2.8"/><ellipse cx="72" cy="32" rx="4" ry="2"/></g>'+
   '<path d="M20 9v14M13 16h14m93 75v11m-5.5-5.5h11" stroke-width="1.8"/></svg>'
 }
 function record(s){
  const marks=s.courses.map((_,i)=>'<i'+(i<s.completed?' class="filled"':'')+'></i>').join('');
  const title=s.graduated?'毕业快乐，'+(profile.name||'同学')+'！':s.ready?'学分已修满，准备毕业':s.legacy?'已保留原有的游戏保研资格':
   '修完 '+s.total+' 门，毕业获游戏保研资格';
  const line=s.graduated?(s.date?s.date+'　':'')+'已毕业，已获游戏保研资格。':
   s.ready?(s.legacy?'保研资格已保留。确认毕业后可以参加毕业典礼。':'确认毕业后即可获得游戏保研资格，保存保研纪念卡。'):
   '每学期选 3 门。期末 3 题答对 2 题，签到或补课的课程就会自动打勾。学分不重复计算。'+
    (s.legacy?'还差 '+(s.required-s.earned)+' 学分可以毕业。':'');
  const actions=(s.ready&&!s.graduated?btn('graduatePlan','确认毕业','learn','gilded small'):'')+
   (s.graduated?btn('planCeremony','参加毕业典礼','learn','gilded small'):'')+
   (s.degree?btn('degree','保存保研纪念卡','save','quiet small'):'');
  return '<section class="cp-record'+(s.graduated?' is-grad':'')+'">'+cap()+
   '<div class="cp-score"><div><strong>'+s.earned+'</strong> / '+s.required+' 学分</div>'+
    '<div class="cp-tally" role="progressbar" aria-label="毕业学分" aria-valuenow="'+s.earned+'" aria-valuemax="'+s.required+'">'+marks+'</div>'+
    '<small>已修 '+s.completed+' / '+s.total+' 门　·　通过 '+profile.terms.length+' 学期</small></div>'+
   '<div class="cp-result"><h3>'+esc(title)+'</h3><p>'+esc(line)+'</p>'+
    (actions?'<div class="row wrap">'+actions+'</div>':'')+'</div></section>'
 }
 function thisTerm(s){
  const term=termOf(s),a=term.filter(c=>c.attended).length,missed=term.filter(c=>c.skipped).length;
  const locked=term.every(fixed),next=priority(s);
  const change=next&&!next.selected,makeup=term.find(c=>c.skipped&&!c.term);
  const available=term.filter(c=>!c.term&&!c.skipped).reduce((v,c)=>v+c.credits,0);
  const tip=s.graduated?'个人典礼全年开放，'+(profile.moments.includes('graduate')?'首次抛帽奖励已领取。':'首次抛帽得 12 张纪念券。'):
   s.ready?'所有课程均已修完。':
   makeup?'先补上'+syllabus[makeup.id][0]+'。不补课，本期最多新增 '+available+' 学分。':
   change?'把修完的课换成未修课程吧。':
   locked?'可以参加期末考试了。':!next.term&&!fixed(next)?'下一门 · '+syllabus[next.id][0]:'完成本学期的点名后即可考试。';
  const controls=s.graduated?btn('enterSpot','去海宇楼分享','door','minor small','haiyu'):
   (makeup?btn('planClass','去补课','learn','primary small',makeup.id):'')+
   (s.ready||locked?'':btn('planElect','优先选未修','calendar',change?'primary small':'minor small'))+
   (!s.ready&&locked?btn('planExam',makeup?'直接考试':'期末考试','calendar',makeup?'minor small':'primary small'):'');
  return '<div class="cp-term"><div><b>'+(s.graduated?'毕业之后':s.ready?'毕业申请':'本学期签到 '+a+' / '+term.length+(missed?'　缺席 '+missed+' 门':''))+
   '</b><span>'+esc(tip)+'</span></div><div class="row wrap">'+controls+
   btn('gradeBook','成绩单','book','hollow small')+'</div></div>'
 }
 function row(c,open){
  const state=c.term?'第 '+c.term+' 学期修完':c.skipped?'缺席 · 待补课':c.attended?'签到 · 待考':c.selected?'待签到':'未选';
  const kind=c.term?'earned':c.skipped?'missed':c.selected?'active':'';
  return '<button class="cp-row '+kind+'" data-act="curriculum-course" data-val="'+c.id+'" aria-expanded="'+open+'"'+
   (open?' aria-controls="cpDetail"':'')+'><i aria-hidden="true">'+(c.term?ico('check',16):'')+'</i>'+
   '<b>'+esc(syllabus[c.id][0])+'</b><small>'+c.credits+' 学分</small><span>'+state+'</span>'+ico('right',15)+'</button>'
 }
 function details(c,s){
  const [name,when,spot,topic]=syllabus[c.id],locked=termOf(s).every(fixed);
  const drills=courseCodes[c.id],done=schoolRecord().done;
  const hint=c.term?'第 '+c.term+' 学期已获得 '+c.credits+' 学分。'+
   (s.ready?'想复习时，随时可以翻开练习册。':c.selected&&!fixed(c)?'可在点名前换成未修课程。':'重复修读不再加学分。'):
   c.skipped?'这门课缺席了。期末前补课，通过考试后才能拿到学分。':
   c.attended?'已签到。'+(locked?'通过本学期期末考试即可获得学分。':'等三门课都点完名，就可以参加期末考试。'):
   c.selected?'上课签到后，通过本学期期末考试即可获得学分。':
   locked?'本学期已点完名。先通过期末考试，下学期再选这门课。':
   '可优先排进选课草稿。确认选课后，就能去教室签到。';
  const act=c.selected&&!s.ready?
    btn('planClass',c.attended?'回课堂复习':c.skipped?'去补课':'签到上课',c.attended?'restart':'learn','primary small',c.id):
    !c.term&&!locked?btn('planElect','优先选这门','plus','primary small',c.id):'';
  return '<article id="cpDetail" class="cp-detail" aria-labelledby="cpName">'+
   '<header><small>'+esc(when)+'　·　'+esc(stop(spot).name)+'</small><h3 id="cpName">'+esc(name)+'</h3></header>'+
   '<figure>'+classDrawing(c.id).svg+'<figcaption>'+esc(topic)+'</figcaption></figure>'+
   '<p>'+esc(hint)+'</p><div class="row wrap">'+act+
   btn('courseFilter','练习 '+drills.filter(n=>done.includes(n)).length+' / '+drills.length,'book','minor small',c.id)+'</div></article>'
 }
 function list(s){
  const term=termOf(s),missing=s.courses.filter(c=>!c.term);
  if(!missing.length&&filter==='needed')filter='all';
  const groups=[['all','全部',s.courses],['term','本学期',term],['needed','未修完',missing]];
  const courses=groups.find(g=>g[0]===filter)[2];
  const next=priority(s);
  const active=picked===null?null:courses.find(c=>c.id===picked)||(courses.includes(next)?next:courses[0]);
  const buttons=groups.map(([id,title,items])=>
   '<button data-act="curriculum-filter" data-val="'+id+'" aria-pressed="'+(id===filter)+'"'+(!items.length?' disabled':'')+'>'+title+' '+items.length+'</button>').join('');
  return '<div class="cp-list'+(active?'':' is-closed')+'"><div class="cp-label"><h3>课程清单</h3><div role="group" aria-label="筛选课程">'+buttons+
   '</div></div>'+courses.map(c=>{
    const open=c===active;
    return row(c,open)+(open?details(c,s):'')
   }).join('')+'</div>'
 }
 function page(){
  const s=curriculumStatus();
  return sectionTop('我的学业　/　第 '+profile.term+' 学期','培养方案管理',btn('school','回课表','back','hollow small'))+
   '<div class="cp-book">'+record(s)+thisTerm(s)+list(s)+'</div>'
 }
 function action(cmd,v){
  if(panelKey!=='curriculum')return;
  const p=dom('page'),box=p.querySelector('.cp-list');
  if(!box)return;
  if(cmd==='curriculum-filter'&&['all','term','needed'].includes(v)){filter=v;picked=-1}
  else if(cmd==='curriculum-course'&&syllabus[+v]&&String(+v)===String(v)){
   const current=box.querySelector('.cp-row[aria-expanded=true]');
   picked=current&&+current.dataset.val===+v?null:+v;
  }
  else return;
  box.outerHTML=list(curriculumStatus());
  const target=p.querySelector('[data-act="'+cmd+'"][data-val="'+v+'"]');
  if(!target)return;
  target.focus({preventScroll:true});
  // A phone folds the preview into the list. Keep the selected row visible
  // even when a previous preview above it has just collapsed.
  const item=target.getBoundingClientRect(),view=p.getBoundingClientRect();
  const detail=cmd==='curriculum-course'&&p.querySelector('#cpDetail')?.getBoundingClientRect();
  const bottom=detail&&detail.top>=item.bottom-1?detail.bottom:item.bottom;
  p.scrollTop+=min(item.top-view.top-7,max(0,bottom-view.bottom+8));
 }
 function unmount(to){if(to!=='curriculum'){filter='all';picked=-1}}
 return {page,action,unmount}
})();
