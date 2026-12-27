// 连理造桥赛. All coordinates below are in the truss plane, in metres.
// This file has no runtime dependencies until the page is opened.
const trussUI=(()=>{
  'use strict';
  const steel=[[48,3],[76,4],[102,5]], cases=['跨中','左偏','双点'], names=['细管','中管','粗管'];
  const patterns={pratt:'普拉特',howe:'豪式',ridge:'折顶式',blank:'空白'};
  const forces=[[[3,1]],[[2,1]],[[2,.5],[4,.5]]];
  const E=206e6, FY=235000, EPS=1e-7, BUDGET=440, MAX_BARS=42, PITCH=2;
  const xy=n=>[n%7*PITCH,Math.floor(n/7)*PITCH];
  const fixed=Array.from({length:6},(_,i)=>[i,i+1,1]);
  const sortLayout=a=>a.sort((u,v)=>u[0]-v[0]||u[1]-v[1]);
  function preset(name){
    if(name==='blank')return [];
    const list=[],put=(a,b,s=1)=>list.push([Math.min(a,b),Math.max(a,b),s]);
    if(name==='ridge'){
      const top=[0,8,16,17,18,12,6];
      for(let i=0;i<6;i++)put(top[i],top[i+1]);
      for(let i=1;i<=5;i++)put(i,i+7,0);
      for(let i=2;i<=4;i++)put(i+7,i+14,0);
      for(let i=8;i<=11;i++)put(i,i+1,0);
      for(const [a,b] of [[8,2],[9,3],[11,3],[12,4],[16,10],[18,10]])put(a,b,0);
    }else{
      for(let i=0;i<7;i++)put(i,i+7);
      for(let i=0;i<6;i++){
        put(i+7,i+8);
        if((i<3)===(name==='pratt'))put(i+1,i+7);else put(i,i+8);
      }
    }
    return sortLayout(list);
  }
  function validEdge(a,b,s){
    if(![a,b,s].every(Number.isInteger)||a<0||a>=b||b>=21||b<7||s<0||s>=3)return false;
    const dx=Math.abs(b%7-a%7),dy=Math.floor(b/7)-Math.floor(a/7);
    return dx*dx+dy*dy<=5&&(dx===1||dy===1);
  }
  function properties([a,b,s]){
    const [u,v]=xy(a),[x,y]=xy(b),L=Math.hypot(x-u,y-v);
    const d=steel[s][0]*.001,i=d-2*steel[s][1]*.001;
    const A=Math.PI*(d*d-i*i)/4,I=Math.PI*(d**4-i**4)/64;
    const k=E*A/L,pull=FY*A,buckling=Math.PI**2*E*I/(L*L);
    return {a,b,s,L,kg:L*A*7850,k,pull,push:Math.min(pull,buckling),buckling,cx:(x-u)/L,cy:(y-v)/L};
  }
  function mass(layout){
    return fixed.concat(layout).reduce((sum,e)=>sum+properties(e).kg,0);
  }
  function validLayout(layout){
    if(!Array.isArray(layout)||layout.length>MAX_BARS)return false;
    const keys=new Set();
    for(const edge of layout){
      if(!Array.isArray(edge)||edge.length!==3||!validEdge(...edge))return false;
      const key=edge[0]*21+edge[1];
      if(keys.has(key))return false;
      keys.add(key);
    }
    return mass(layout)<=BUDGET+EPS;
  }

  // Cholesky with two right hand sides: gravity and one kN of live load.
  // Tiny pivots identify a movable linkage even on overbraced layouts.
  function stiffness(K,weight,unit,n){
    const L=new Float64Array(n*n);
    for(let i=0;i<n;i++)for(let j=0;j<=i;j++){
      let v=K[i*n+j];
      for(let k=0;k<j;k++)v-=L[i*n+k]*L[j*n+k];
      if(i===j){
        if(v<EPS)return {bad:i};
        L[i*n+i]=Math.sqrt(v);
      }else L[i*n+j]=v/L[j*n+j];
    }
    function solve(rhs){
      const x=rhs.slice();
      for(let i=0;i<n;i++){
        let sum=0;
        for(let j=0;j<i;j++)sum+=x[j]*L[i*n+j];
        x[i]=(x[i]-sum)/L[i*n+i];
      }
      for(let i=n-1;i>=0;i--){
        let sum=0;
        for(let j=i+1;j<n;j++)sum+=x[j]*L[j*n+i];
        x[i]=(x[i]-sum)/L[i*n+i];
      }
      return x;
    }
    return {d:solve(weight),u:solve(unit)};
  }
  function solve(layout,trial=0){
    if(!validLayout(layout)||!Number.isInteger(trial)||trial<0||trial>=3)return null;
    const bars=fixed.concat(sortLayout(layout.slice())).map(properties);
    const nodes=Array.from(new Set(bars.flatMap(b=>[b.a,b.b]))).sort((a,b)=>a-b);
    const dofs=nodes.flatMap(q=>[2*q,2*q+1]).filter(i=>![0,1,13].includes(i)), n=dofs.length;
    const map=new Int8Array(42).fill(-1);
    dofs.forEach((v,i)=>map[v]=i);
    const unit=new Float64Array(n),dead=new Float64Array(n),weights=new Float64Array(21);
    let kg=0;
    for(const [j,w] of forces[trial])unit[map[j*2+1]]=-w;
    bars.forEach((b,i)=>{
      const {a,cx,cy}=b;
      kg+=b.kg;
      for(const node of [a,b.b]){
        const w=(b.kg+(i<6?40:0))*.00981*.5;
        weights[node]+=w;
        if(map[2*node+1]>=0)dead[map[2*node+1]]-=w;
      }
      b.parts=[[2*a,-cx],[2*a+1,-cy],[2*b.b,cx],[2*b.b+1,cy]]
        .filter(([j,v])=>map[j]>=0&&v).map(([j,v])=>[map[j],v]);
    });
    const lost=[],stages=[],removed=new Set();
    let p=0,bad=-1;
    for(let i=0;i<=bars.length;i++){
      if(removed.size&&bars.length-removed.size<n)break;
      const K=new Float64Array(n*n);
      for(let id=0;id<bars.length;id++){
        if(removed.has(id))continue;
        const {k,parts}=bars[id];
        for(const [j,t] of parts)for(const [h,w] of parts)K[j*n+h]+=t*w*k;
      }
      const response=stiffness(K,dead,unit,n);
      if(response.bad!==undefined){bad=Math.floor(dofs[response.bad]/2);break}
      const axial=[],{d,u}=response;
      let next=Infinity;
      const limits=bars.map((bar,id)=>{
        if(removed.has(id)){axial.push(null);return Infinity}
        let f0=0,df=0;
        for(const [j,v] of bar.parts){f0+=v*d[j];df+=v*u[j]}
        f0*=bar.k;df*=bar.k;
        axial.push([f0,df]);
        const f=f0+p*df;
        const at=f>=bar.pull-EPS||f<=-bar.push+EPS?p:df>1e-9?(bar.pull-f0)/df:df< -1e-9?(-bar.push-f0)/df:Infinity;
        next=Math.min(next,at);
        return at;
      });
      if(!Number.isFinite(next)||next<0||next>10000)return null;
      const stage={p,end:next,d,u,axial};
      stages.push(stage);
      p=next;
      limits.forEach((threshold,id)=>{
        if(threshold>p+EPS)return;
        const [f0,df]=axial[id],b=bars[id],f=f0+p*df;
        lost.push({id,p,f,why:f>=0?'受拉屈服':b.buckling<b.pull?'压杆屈曲':'受压屈服'});
        removed.add(id);
      });
    }
    // A free bar or a missing diagonal may leave a singular initial matrix.
    // Surface a relevant unbraced joint instead of assigning fictitious loads.
    for(const q of nodes){
      if(q===0||q===6)continue;
      const attached=bars.filter(b=>b.a===q||b.b===q);
      if(!attached.some(b=>attached.some(c=>Math.abs(b.cx*c.cy-c.cx*b.cy)>.01))){bad=q;break}
    }
    return {bars,kg,nodes,dofs,map,weights,lost,stages,bad,limit:p,trial,stable:p>=.001,score:Math.round(p*1000)};
  }
  function sample(model,target){
    const p=Math.max(0,Math.min(target,model.limit)),collapse=model.stable&&target+EPS>=model.limit;
    // Keep the equilibrium just before the first rupture at the terminal load.
    const stage=model.stages.find(t=>t.end>p+EPS||collapse&&t.end+EPS>=p)||model.stages.at(-1);
    const delta=new Float64Array(42);
    if(stage)model.dofs.forEach((d,i)=>delta[d]=stage.d[i]+p*stage.u[i]);
    const load=model.bars.map((b,id)=>{
      const pair=stage?.axial[id];
      if(!pair)return null;
      const f=pair[0]+p*pair[1];
      return {f,use:Math.abs(f)/(f>0?b.pull:b.push)};
    });
    const down=forces[model.trial].reduce((sum,[n,f])=>sum-f*delta[2*n+1],0)*1000;
    const broken=model.lost.filter(e=>e.p<=p+EPS);
    return {p,down,load,delta,broken,collapse};
  }

  // Only the single-player board and three local records go into the save.
  // Room codes, other students' names and server identities stay in memory.
  const localBoard=()=>({layout:preset('pratt'),case:0,p:0,score:0,auto:false,lead:true,members:[]});
  const nodeName=i=>String.fromCharCode(65+i);
  const memberName=b=>nodeName(b.a)+'–'+nodeName(b.b);
  const limitText=n=>(n/1000).toFixed(2);
  const trialOK=i=>Number.isInteger(i)&&i>=0&&i<3;
  const keys=['studio','crew','rank','help'];
  let personal=localBoard(),history=[],best=[null,null,null],room=null,scores=[],online=false;
  let localOwner=null,localSource=null,stamp='',chart=null,frame=null,tab='studio',section=1,selected=-1,inspectId=-1;
  let root=null,canvas=null,controller=null,observer=null,renderFrame=0,pointer=null,hover=null,geometry=null,film=null;
  let busy=false,serverWait=0,latest=null,nextLoad=0,lastPoll=0,feedback='',notified='',automatic=false;
  // A comparison is a personal, temporary reference to an already visible
  // result. It never changes the crew's truss or requests the other design.
  let contest=null;
  const board=()=>room||personal;
  const active=()=>Boolean(root&&root.isConnected);
  const tip=text=>toast(text,'lab',2600);
  function restore(){
    const src=profile.extras?.bridgegame;
    // Two different v2 saves can both lack a saved blueprint. In that case a
    // shared undefined value still must not carry the other player's load over.
    if(localOwner===profile&&src===localSource)return;
    localOwner=profile;notified='';feedback='';contest=null;section=1;
    personal=localBoard();history=[];best=[null,null,null];localSource=src;
    if(validLayout(src?.layout)&&trialOK(src.case)){
      personal.layout=sortLayout(src.layout.slice());personal.case=src.case;
    }
    for(let i=0;i<3;i++){
      const item=src?.best?.[i];
      if(!item||!validLayout(item.layout))continue;
      const metric=solve(item.layout,i);
      if(metric?.stable&&metric.score===item.score)
        best[i]={layout:sortLayout(item.layout.slice()),score:metric.score,g:Math.round(metric.kg*1000)};
    }
  }
  function store(){
    profile.extras??={};
    localSource={case:personal.case,layout:personal.layout,best};
    profile.extras.bridgegame=localSource;
    saveProgress();
  }
  function refreshModel(){
    const b=board(),key=JSON.stringify([b.layout,b.case]);
    if(key!==stamp){
      stamp=key;chart=solve(b.layout,b.case);
      inspectId=-1;selected=-1;film=null;hover=null;
    }
    frame=sample(chart,b.p);
  }
  function complete(){
    const b=board();
    if(!frame.collapse||!b.score||Math.abs(chart.score-b.score)>1)return;
    const signature=(b.code||'me')+'/'+b.score+'/'+stamp;
    if(signature===notified)return;
    notified=signature;inspectId=selected=-1;
    if(collect('moments','truss'))points(6,'首次完成连理造桥赛');
    if(!room){
      const old=best[b.case],g=Math.round(chart.kg*1000);
      if(!old||b.score>old.score||b.score===old.score&&g<old.g){
        best[b.case]={g,score:b.score,layout:b.layout};feedback='刷新个人纪录';store();
      }
    }
    if(tab==='studio'&&active()){
      soundCue('land');
      startReplay(false);
    }
  }
  function changed(){
    const was=frame?.p||0;
    refreshModel();
    if(!frame.collapse){notified='';feedback='';film=null}
    if(frame.collapse)complete();
    else if(was!==frame.p&&active()&&tab==='studio')soundCue('tick');
    paint();
  }
  function safeDuel(d){
    if(!d)return null;
    if(d.phase==='waiting'&&typeof d.ticket==='string'&&/^T[A-Z2-9]{6}$/.test(d.ticket))
      return {phase:d.phase,ticket:d.ticket};
    if(d.phase==='countdown'&&Number.isInteger(d.count)&&d.count>0&&d.count<=3)
      return {phase:d.phase,count:d.count};
    if(!['running','finished'].includes(d.phase)||!Number.isInteger(d.n)||d.n<=0||d.n>1e7)return null;
    if(d.phase==='finished'&&(!d.failed||!Number.isInteger(d.g)||d.g<=0||d.g>BUDGET*1000))return null;
    return {phase:d.phase,n:d.n,failed:!!d.failed,g:d.g};
  }
  function safeRoom(raw){
    if(!raw||typeof raw.code!=='string'||!/^[A-Z2-9]{6}$/.test(raw.code)||
       !Number.isInteger(raw.v)||!validLayout(raw.layout)||!trialOK(raw.case)||
       !Number.isFinite(raw.p)||raw.p<0||raw.p>10100||
       !Number.isFinite(raw.score)||!Array.isArray(raw.members))return null;
    return {code:raw.code,v:raw.v,case:raw.case,lead:!!raw.lead,undo:!!raw.undo,
      duel:safeDuel(raw.duel),layout:sortLayout(raw.layout.slice()),p:raw.p,auto:!!raw.auto,score:raw.score,
      members:raw.members.slice(0,4).filter(m=>m&&typeof m.name==='string').map(m=>({
        name:m.name.slice(0,24),self:!!m.self,edits:Number(m.edits)||0,loads:Number(m.loads)||0
      }))};
  }
  function duelChanged(before){
    const after=room?.duel?.phase;
    if(before===after)return;
    if(after==='countdown'||after==='waiting'||(!before&&after)){
      contest=null;selected=inspectId=-1;hover=pointer=null;
    }
    if(before&&!after&&before!=='finished'&&room&&active())
      tip('对赛已解除，回到本队试验。');
    if(after&&after!=='waiting'&&tab==='crew'&&(before==='waiting'||!before)&&active()){
      tab='studio';rebuild();
      const page=root.closest('#page');if(page)page.scrollTop=0;
    }
  }
  function readSocial(force=false){
    const state=typeof net!=='undefined'&&typeof net.social==='function'?net.social():null;
    const enabled=!!(state?.enabled&&state.features?.includes('bridge')),reply=enabled?state.bridge:null;
    if(!force&&reply===latest&&enabled===online)return;
    const old=online;online=enabled;
    if(enabled&&Date.now()<serverWait&&(room?.code!==reply?.room?.code))return;
    latest=reply;
    scores=(Array.isArray(reply?.scores)?reply.scores:[]).slice(0,15).filter(s=>s&&
      Number.isInteger(s.score)&&s.score>0&&s.score<=1e7&&Number.isInteger(s.rank)&&s.rank>0&&
      Number.isInteger(s.g)&&s.g>0&&s.g<=BUDGET*1000&&trialOK(s.case)&&typeof s.name==='string');
    const forget=contest?.name&&!scores.some(s=>s.case===contest.case&&s.name===contest.name&&!s.self);
    if(!enabled)contest=null;
    else if(forget)contest.name='';
    const fresh=safeRoom(reply?.room);
    if(fresh&&room?.code===fresh.code&&fresh.v<=room.v){
      if(fresh.v===room.v&&JSON.stringify(fresh.members)!==JSON.stringify(room.members)){
        room.members=fresh.members;paint();return;
      }
      if(tab==='rank'||forget)paint();
      return;
    }
    if(!room&&!fresh&&old===online){
      if(tab==='rank'||forget)paint();
      return;
    }
    const previous=room?.code,phase=room?.duel?.phase;
    room=fresh;duelChanged(phase);
    if(previous!==room?.code){
      personal.auto=false;selected=-1;inspectId=-1;hover=null;film=null;
      if(previous&&!room&&active())tip('已回到个人图纸，原来的设计还在。');
    }
    changed();
  }
  async function send(payload){
    if(!online)return;
    if(busy){tip('上一步还在同步，请稍后重试。');return}
    busy=true;const version=room&&{code:room.code,v:room.v};
    const old=room?.code;
    try{
      const result=await net.act('bridge',{...version,...payload});
      if(!result?.ok){tip(result?.message||'连接繁忙，请再试一次。');return}
      if(!online)return;
      const next=safeRoom(result.room);
      if(next&&next.code===room?.code&&room.v>next.v)return;
      if(next||payload.op==='leave'){
        const phase=room?.duel?.phase;
        room=next;serverWait=Date.now()+1600;duelChanged(phase);
        if(old!==room?.code){
          personal.auto=false;tab=room?'studio':'crew';
          selected=-1;inspectId=-1;film=null;rebuild();
        }
        changed();
      }else readSocial(true);
    }catch(e){
      tip('联机请求未完成，重连后会同步图纸。');
    }finally{busy=false}
  }
  function modify(op,args={}){
    const b=board();
    if(room){send({op,...args});return}
    let save=false;
    if(op==='load'||op==='auto'){
      if(!chart.stable||b.score)return;
      if(op==='auto'){
        b.auto=args.value;nextLoad=performance.now()+840;
      }else{
        b.p+=args.step;
        if(b.p+EPS>=chart.limit){b.auto=false;b.score=chart.score}
      }
    }else if(op==='unload'){
      b.auto=false;b.p=0;b.score=0;
    }else if(b.p||b.auto)return;
    else if(op==='undo'){
      const item=history.pop();if(!item)return;
      b.layout=item.layout;b.case=item.case;save=true;
    }else{
      let layout=b.layout,trial=b.case;
      if(op==='case')trial=args.case;
      else if(op==='preset')layout=preset(args.name);
      else if(op==='best'){trial=args.case;layout=best[trial]?.layout}
      else if(op==='put'){
        const {a,b:to,s}=args;
        layout=layout.filter(e=>e[0]!==a||e[1]!==to);
        if(s>=0)layout.push([a,to,s]);
        sortLayout(layout);
      }
      if(!trialOK(trial)||!validLayout(layout))return;
      if(JSON.stringify(b.layout)===JSON.stringify(layout)&&trial===b.case)return;
      history.push({layout:b.layout,case:b.case});if(history.length>24)history.shift();
      b.layout=layout;b.case=trial;save=true;
    }
    if(save){store();soundCue('tick')}
    changed();
  }
  function fit(a,b,s){
    if(a>b)[a,b]=[b,a];
    if(a===b)return;
    if(b<7){tip('桥面下弦是固定杆，试试连接上方节点。');return}
    if(!validEdge(a,b,Math.max(0,s))){
      tip('单杆最长 4.47 m，经过中间节点时要拆成两段。');return;
    }
    const layout=board().layout,e=layout.find(e=>e[0]===a&&e[1]===b);
    if(!e&&s===-1){tip('两点之间还没有杆。');return}
    if(e?.[2]===s){tip('这里已经是这款钢管。');return}
    if(!e&&layout.length>=MAX_BARS){tip('最多可装 42 根活动杆。');return}
    if(s>=0){
      const over=chart.kg+(properties([a,b,s]).kg-(e?properties(e).kg:0))-BUDGET;
      if(over>EPS){tip('超出钢材 '+over.toFixed(1)+' kg，试试细一点的管。');return}
    }
    modify('put',{a,b,s});
  }

  function tick(){
    if(!active())return;
    const t=performance.now();
    if(t-lastPoll>410){lastPoll=t;readSocial()}
    if(!room&&personal.auto&&tab==='studio'&&t>=nextLoad){
      nextLoad=t+830;modify('load',{step:20});
    }
  }
  function onEvent(e){
    if((active()||room||contest)&&(e?.topic==='bridge'||e?.topic==='social'&&e.type==='update'))readSocial();
  }
  function onStatus(){
    if(active()||room||contest)readSocial();
  }
  function page(){
    return '<div class="trg" id="trussPlay"></div>';
  }
  function mount(){
    root=document.getElementById('trussPlay');if(!root)return;
    tab='studio';automatic=false;selected=-1;inspectId=-1;hover=null;
    restore();refreshModel();readSocial(true);refreshModel();rebuild();
  }
  function cleanup(){
    controller?.abort();observer?.disconnect();
    controller=null;observer=null;canvas=null;geometry=null;pointer=null;hover=null;
    cancelAnimationFrame(renderFrame);renderFrame=0;
  }
  function unmount(){
    cleanup();root=null;personal.auto=false;film=null;
  }

  // Layout uses the existing handbook. The board stays mounted during edits
  // so a partner's update cannot steal touch capture or reset the scroll area.
  const button=(key,title,value='',disabled=false,cls='',icon='')=>
    btn('bridgegame-'+key,title,icon,'trg-btn '+cls,value,disabled);
  const mark='<svg viewBox="0 0 48 36" width="38" height="31" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="2.4"><path d="M3 27h42M6 27l11-16h14l11 16M17 11v16l14-16v16M3 32h7m28 0h7"/><circle cx="17" cy="11" r="2.5" fill="#f4ce80"/><circle cx="31" cy="11" r="2.5" fill="#f4ce80"/></g></svg>';
  const titles=['试验台','桥队','成绩','玩法'];
  const round=x=>Number.isFinite(x)?x.toFixed(1):'—';
  // Zero force is a property of the current load case, not of the tube.
  const axialLabel=f=>Math.abs(f)<=EPS?'零杆 · 轴力 0 kN':
    (f>0?'受拉 ':'受压 ')+(Math.abs(f)<.05?'小于 0.05':round(Math.abs(f)))+' kN';
  const crewTitle=()=>room?'桥队 '+room.members.length+'/4':'四人桥队';
  function rebuild(){
    if(!active())return;
    cleanup();
    const title=esc(crewTitle());
    root.innerHTML='<header class="trg-head"><div class="trg-brand">'+mark+
      '<div><small>工程力学实验室</small><h2>连理造桥赛</h2></div></div>'+
      '<nav aria-label="造桥赛">'+keys.map((k,i)=>button('tab',i===1?title:titles[i],k,false,k===tab?'trg-current':'')).join('')+'</nav></header>'+
      (tab==='studio'?'<div class="trg-meter"></div><div class="trg-tools"></div>'+
      '<div class="trg-stage"><canvas role="img" aria-label="十二米桁架桥。连接两颗铆钉添杆，点已有杆件更换钢管。也可用下方选点工具。" tabindex="0"></canvas></div>'+
      '<div class="trg-out" aria-live="polite"></div><div class="trg-tests"></div><div class="trg-context"></div>':
      '<div class="trg-detail"></div>');
    controller=new AbortController();
    root.addEventListener('change',choiceChanged,{signal:controller.signal});
    root.addEventListener('keydown',e=>{
      if(['trgCode','trgTicket'].includes(e.target.id)&&e.key==='Enter'&&!e.repeat&&!e.isComposing){
        e.preventDefault();action(e.target.id==='trgCode'?'bridgegame-join':'bridgegame-accept');
      }
    },{signal:controller.signal});
    root.addEventListener('click',e=>{
      const log=e.target.closest('.trg-log');
      if(log&&!log.open&&e.target.closest('summary')){
        requestAnimationFrame(()=>{if(log.isConnected&&log.open)log.scrollIntoView({block:'nearest'})});
      }
    },{signal:controller.signal});
    if(tab==='studio'){
      canvas=root.querySelector('canvas');
      for(const [type,fn] of Object.entries({pointerdown:press,pointermove:drag,pointerup:release,
        pointercancel:cancelDrag,pointerleave:leaveCanvas,contextmenu:e=>e.preventDefault()}))
        canvas.addEventListener(type,fn,{signal:controller.signal});
      if(typeof ResizeObserver!=='undefined'){
        observer=new ResizeObserver(size);observer.observe(canvas);
      }else window.addEventListener('resize',size,{signal:controller.signal});
      size();
    }
    paint();
  }
  function select(name,options,selected,locked,label){
    return '<label class="trg-select"><span>'+label+'</span><select aria-label="'+label+'" data-trg="'+name+'" '+(locked?'disabled':'')+'>'+
      Object.entries(options).map(([k,v])=>'<option value="'+esc(k)+'" '+(String(selected)===k?'selected':'')+
        (k===''?' disabled':'')+'>'+esc(v)+'</option>').join('')+'</select></label>';
  }
  function peak(){
    let k=-1;
    for(let i=0;i<frame.load.length;i++)
      if(frame.load[i]&&(k<0||frame.load[i].use>frame.load[k].use))k=i;
    return k;
  }
  function readout(){
    const b=board(),initial=frame.p===0;
    const label=i=>memberName(chart.bars[i]);
    const warning=!chart.stable||frame.collapse;
    let caption='',body='',extra='';
    if(selected>=0&&initial){
      caption='起点 '+nodeName(selected);
      body='再点另一颗铆钉。'+(section<0?'将拆下两点之间的杆。':'将装上 '+names[section]+'。')+'点原点可取消。';
    }else if(!chart.stable){
      const node=chart.bad>=0?nodeName(chart.bad):'';
      caption=chart.lost.length?'自重下已破坏':'结构会晃动';
      body=node?'检查红圈 '+node+' 附近的支撑，用不共线的杆件组成三角形。':'补上斜撑，让桥面各点都能把力传到两岸。';
      if(!b.layout.length)body='先连接 A 和 H，再连接 H 和 B，搭出左端的第一个三角形。';
    }else if(inspectId>=0&&chart.bars[inspectId]){
      const t=chart.bars[inspectId],d=frame.load[inspectId],loss=frame.broken.find(e=>e.id===inspectId);
      const f=loss?.f??d?.f??0,tension=f>=0,buckle=!tension&&t.buckling<t.pull;
      caption=label(inspectId)+'  ·  '+names[t.s]+' '+t.L.toFixed(2)+' m'+(loss?' · 已失效':'');
      body=(loss?'加载到 '+loss.p.toFixed(2)+' kN 时，':'')+
        axialLabel(f)+(Math.abs(f)<=EPS?'。换一组荷载或连接方式再试试。':
          '，'+(buckle?'屈曲':'屈服')+'上限 '+round(tension?t.pull:t.push)+' kN。');
      extra=button('deselect','返回','',false,'trg-outline');
    }else if(frame.collapse){
      const first=chart.lost[0];
      caption='极限 '+limitText(b.score||chart.score)+' kN';
      body='首坏 '+label(first.id)+'，'+first.why+'。'+(first.why==='压杆屈曲'?'分段支撑或增大管径。':
        first.id<6?'提高桁架或增加传力路径。':'给危险杆换粗管或分担轴力。');
      extra=button('replay',film?'看断前':'慢放','',false,'trg-outline','restart');
      if(feedback)caption+=' · '+feedback;
    }else if(initial&&room?.duel){
      caption=room.duel.phase==='waiting'?'等待对手':'双方图纸已锁定';
      body=room.duel.phase==='waiting'?'把七位对赛码告诉另一队队长。':'双方按相同工况每轮加 20 kN，直到两桥都失稳。';
    }else if(initial){
      caption=room?'协作中':'结构稳定';
      body=section===-1?'点杆身拆除。深色桥面下弦固定。':'点两颗铆钉装杆，也能拖线。点已有的杆可换管径。';
    }else{
      const i=peak(),t=chart.bars[i],d=frame.load[i];
      caption='最危险  '+label(i)+'  '+Math.round(d.use*100)+'%';
      body=axialLabel(d.f)+'，'+
        (frame.broken.length?'已断 '+frame.broken.length+' 杆。':'尚未断杆。')+'点杆身查看内力。';
    }
    return '<div class="trg-result'+(warning?' trg-warn':'')+'"><div><strong>'+esc(caption)+'</strong><span>'+esc(body)+'</span></div>'+extra+'</div>';
  }
  function paint(){
    if(!active()||!root.querySelector('.trg-head')||!chart)return;
    const before=document.activeElement;
    const focus=before&&root.contains(before)&&before.matches('button:focus-visible')?before.dataset:null;
    const selectedTab=root.querySelector('nav .trg-current');if(selectedTab)selectedTab.setAttribute('aria-current','page');
    const nav=root.querySelector('button[data-val="crew"]');if(nav)nav.textContent=crewTitle();
    const b=board();
    if(tab!=='studio'){
      const content=root.querySelector('.trg-detail');if(!content)return;
      if(tab==='crew'&&(!room||room.lead&&!room.duel&&!room.p&&!room.auto)&&content.querySelector('input:focus'))return;
      content.innerHTML=tab==='crew'?teamPage():tab==='rank'?rankPage():guide();
      return;
    }
    const free=editable(),used=chart.kg/BUDGET*100,stage=frame.collapse?'失稳前位移':frame.p?'加载点位移':'自重位移';
    root.querySelector('.trg-meter').innerHTML=
      '<div><small>附加荷载</small><strong>'+esc(frame.collapse?limitText(b.score||chart.score):String(frame.p))+' <i>kN</i></strong></div>'+
      '<div><small>'+stage+'</small><strong>'+(chart.stable?Math.abs(frame.down).toFixed(2):'—')+' <i>mm</i></strong></div>'+
      '<div class="trg-budget"><div><small>用钢量</small> <strong>'+round(chart.kg)+' <i>/ 440 kg</i></strong></div>'+
      '<span><b style="width:'+Math.min(100,used)+'%"></b></span></div>';
    root.querySelector('.trg-tools').innerHTML='<div class="trg-tool-group">'+
      names.map((name,i)=>button('tube',name,i,!free,section===i?'trg-current':'')).join('')+
      button('tube','拆杆',-1,!free,section===-1?'trg-remove':'')+
      button('undo','撤销','',!free||!(room?b.undo:history.length),'','left')+'</div>'+
      '<div class="trg-tool-group">'+select('preset',{'':'换蓝图',...patterns},'',!free||!b.lead,'蓝图')+
      select('case',cases,b.case,!free||!b.lead,'工况')+'</div>';
    root.querySelector('.trg-out').innerHTML=readout();
    const stop=frame.collapse||!chart.stable;
    const tests=root.querySelector('.trg-tests');
    tests.classList.toggle('trg-dueling',!!room?.duel);
    tests.innerHTML=room?.duel?duelPanel():button('load','+5 kN',5,stop||b.auto,'trg-outline')+
      button('load','+20 kN',20,stop||b.auto,'trg-outline')+
      button('auto',b.auto?'暂停':'自动加载','',stop,'trg-solid',b.auto?'pause':'play')+
      button('unload',frame.collapse?'再改一版':'卸载','',free||!b.lead&&!frame.collapse,'trg-light');
    const old=root.querySelector('.trg-context details')?.open;
    const ctx=root.querySelector('.trg-context');
    const config=section>=0?'Φ'+steel[section][0]+' × '+steel[section][1]+' mm':'拆除';
    ctx.innerHTML='<div class="trg-strip"><span><b class="trg-tens">━</b> 拉　<b class="trg-comp">━</b> 压　<b>━</b> 零杆　<b class="trg-risk">━</b> 临界</span>'+
      '<span>'+esc(free?config:!frame.p?'准备加载':film?'断后示意':'变形放大 '+gain(frame).toFixed(1)+' 倍')+'</span>'+
      button('tools',automatic?'收起选点':'按编号选点')+'</div>'+
      (automatic?manualTools(free):'')+
      targetMark()+
      (room?'<div class="trg-roster">'+b.members.map((m,i)=>'<span>'+esc((!i?'队长 · ':'')+m.name+(m.self?'（我）':''))+'</span>').join('')+'</div>':'')+
      (frame.broken.length?ruptureTable(old):'');
    for(const el of root.querySelectorAll('[data-act="bridgegame-tube"]')){
      el.setAttribute('aria-pressed',String(Number(el.dataset.val)===section));
    }
    if(focus&&!before.isConnected){
      const replacement=Array.from(root.querySelectorAll('button:not(:disabled)')).find(el=>
        el.dataset.act===focus.act&&el.dataset.val===focus.val);
      replacement?.focus({preventScroll:true});
    }
    size();
  }
  function manualTools(free){
    return '<div class="trg-nodes">'+Array.from({length:21},(_,i)=>{
      const j=14-(Math.floor(i/7)*7)+i%7;
      return button('pin',nodeName(j),j,!free,j===selected?'trg-current':'');
    }).join('')+'</div>';
  }
  // Both branches of the piecewise-linear load/displacement curve are
  // evaluated at each breakpoint. A vertical jump in displacement occurs at
  // constant applied load after the failed members have been removed.
  function trace(){
    const data=[];
    for(const stage of chart.stages){
      if(stage.p>frame.p+EPS||frame.collapse&&stage.p+EPS>=chart.limit)break;
      for(const p of [stage.p,Math.min(stage.end,frame.p)]){
        const mm=-1000*forces[chart.trial].reduce((y,[j,k])=>{
          const i=chart.map[2*j+1];
          return y+k*(stage.d[i]+p*stage.u[i]);
        },0);
        data.push({p,mm});
      }
    }
    if(data.length<2)return '';
    const dx=Math.max(.01,...data.map(t=>t.mm)),dy=Math.max(1,frame.p);
    const coords=data.map(({mm,p})=>[42+258*mm/dx,115-85*p/dy]);
    const [x,y]=coords.at(-1);
    const line=coords.map(pt=>pt.map(n=>n.toFixed(2)).join(',')).join(' ');
    const breaks=coords.slice(1,-1).map(([a,b])=>'<circle cx="'+a+'" cy="'+b+'" r="3" fill="#c37835"/>').join('');
    const status=frame.collapse?'失稳':'当前',p=frame.p.toFixed(2);
    const first=frame.broken[0];
    const after=frame.p-first.p;
    const summary=after>.005?'首根失效后还承受了 '+after.toFixed(2)+' kN。':'第一批超限杆退出后，结构随即失稳。';
    return '<div class="trg-curve"><svg viewBox="0 0 318 145" role="img" aria-label="附加荷载随加载点位移的变化">'+
      '<path stroke="#d0ddd9" stroke-dasharray="2 3" d="M42 30H300V115M42 72H300M171 30V115" fill="none"/>'+
      '<path d="M42 22V115H306" stroke="#517580" fill="none"/>'+
      '<path d="M42 115 L'+line+' L'+x+' 115Z" fill="#eed895" fill-opacity=".48"/>'+
      '<polyline points="'+line+'" fill="none" stroke="#126e74" stroke-width="2.7" stroke-linejoin="round"/>'+
      breaks+'<circle cx="'+x+'" cy="'+y+'" r="4.1" fill="#ad472c"/>'+
      '<g font-size="11.5" fill="#34515d"><text x="2" y="13">荷载 / kN</text>'+
      '<text x="37" y="34" text-anchor="end">'+round(dy)+'</text><text x="35" y="120" text-anchor="end">0</text>'+
      '<text x="170" y="136" text-anchor="middle">加载点位移 / mm</text>'+
      '<text x="300" y="136" text-anchor="end">'+dx.toFixed(2)+'</text></g></svg>'+
      '<div><strong>首坏 '+first.p.toFixed(2)+' kN</strong><strong>'+status+' '+p+' kN</strong><span>'+
      (frame.collapse?summary:'橙点表示杆件失效后，同一荷载下的位移变化。')+'</span></div></div>';
  }
  function matchResult(){
    if(room?.duel||!contest||contest.case!==board().case||!online)return null;
    return comparison(contest.score,contest.g);
  }
  function comparison(target,g){
    const now=frame.collapse?chart.score:Math.round(frame.p*1000);
    const gap=now-target,saved=g-Math.round(chart.kg*1000);
    const weight=Math.abs(gap)<10?Math.abs(gap)+' N':(Math.abs(gap)/1000).toFixed(3)+' kN';
    const steel=Math.abs(saved)<100?Math.abs(saved)+' g':round(Math.abs(saved)/1000)+' kg';
    const verdict=gap>0?'多撑 '+weight:gap<0?(frame.collapse?'少撑 ':'还差 ')+weight:
      !frame.collapse?'达到目标':!saved?'荷载、用钢均相同':(saved>0?'省钢 ':'多用钢 ')+steel;
    const label=!frame.collapse?gap>0?'超过目标':'挑战 '+limitText(target)+' kN':
      gap>0?'本桥后倒':gap<0?'本桥先倒':'同时失稳';
    return {target,now,verdict,label};
  }
  const bar=(text,n,max)=>'<div><span>'+esc(text)+'</span><span class="trg-track"><span style="width:'+
    (100*n/max)+'%"></span></span><b>'+(n/1000).toFixed(3)+' kN</b></div>';
  function duelLabel(){
    const d=room.duel;
    if(d.phase==='waiting')return '待应赛';
    if(d.phase==='countdown')return '开赛倒计时　'+d.count;
    if(d.phase==='running')return d.failed?'对桥先倒':room.score?'本桥先倒':'同步加荷';
    const gap=room.score-d.n||d.g-Math.round(chart.kg*1000);
    return gap>0?'本队胜出':gap<0?'对方胜出':'两队平手';
  }
  function duelPanel(){
    const d=room.duel;
    let row='',aside='',title=duelLabel();
    const waiting=d.phase==='waiting',finished=d.phase==='finished';
    if(waiting||d.phase==='countdown'){
      if(waiting){
        title='对赛码　'+d.ticket;
        aside=button('copyduel','复制');
      }
      if(room.lead)aside+=button('withdraw','撤回对赛');
      row='<p>'+(waiting?'五分钟内有效。另一队应赛后倒数三秒。':'服务器同步加荷，当前工况为'+cases[room.case]+'。')+'</p>';
    }else{
      const n=room.score||room.p*1000,span=Math.max(n,d.n,finished?1:200000);
      if(finished){
        title+=' · '+comparison(d.n,d.g).verdict;
        aside=button('unload','再改一版');
      }else title+=' · '+(room.score?'等待对桥极限':'每轮加 20 kN');
      row=bar(room.score?'本桥已倒':'本桥',n,span)+bar(d.failed?'对桥已倒':'对桥',d.n,span);
    }
    return '<section class="trg-match trg-duel" aria-live="polite" aria-label="两支桥队实时对赛"><div>'+
      '<strong>'+esc(title)+'</strong><span>'+aside+'</span></div>'+row+'</section>';
  }
  function targetMark(){
    if(room?.duel)return '';
    const match=matchResult();
    if(match){
      const {target,now,verdict,label}=match,max=Math.max(now,target);
      return '<section class="trg-match" aria-label="模拟同场加载">'+
        '<div><strong>'+esc(frame.collapse?label+' · '+verdict:verdict)+'</strong>'+
        button('endmatch','结束比拼')+'</div>'+bar('本桥',now,max)+bar(contest.name||'目标纪录',target,max)+'</section>';
    }
    const trial=board().case,first=scores.find(s=>s.case===trial),mine=best[trial];
    const rival=room?first:mine;
    const target=rival&&rival.score>0?rival.score:100000;
    const name=rival?(room?'联机领先成绩':'个人最佳'):'入门挑战';
    const total=frame.collapse?chart.score:frame.p*1000;
    const delta=total-target;
    const deltaText=frame.collapse?delta>0?'高出 '+limitText(delta)+' kN':delta<0?'相差 '+limitText(-delta)+' kN':
      feedback||'达到目标':delta>=0?'已达到':'还差 '+limitText(-delta)+' kN';
    const width=Math.max(0,Math.min(100,total/target*100));
    return '<div class="trg-target"><span>'+name+' · '+limitText(target)+' kN</span>'+
      '<span class="trg-track"><span style="width:'+width+'%"></span></span><strong>'+esc(deltaText)+'</strong></div>';
  }
  function ruptureTable(open){
    return '<details class="trg-log" '+(open?'open':'')+'><summary>查看破坏过程 · '+frame.broken.length+' 根杆</summary>'+trace()+
      '<ol>'+frame.broken.map(e=>'<li><strong>'+e.p.toFixed(2)+' kN</strong>'+
        button('findbar',memberName(chart.bars[e.id])+' · '+e.why,e.id,!chart.stable,'trg-locate')+
        '<span>轴力 '+round(Math.abs(e.f))+' kN</span></li>').join('')+'</ol>'+
      '<p>渐进移除超限杆。刚度矩阵失去正定性时判整桥失稳，断后动画仅示意。</p></details>';
  }
  function duelCard(){
    const heading='<article class="trg-card"><h3>双队实时对赛</h3>';
    if(room.duel)return heading+duelPanel()+'</article>';
    const note=!room.lead?'请队长约赛。':room.p||room.auto?'先回试验台卸载。':
      !chart.stable?'先加固桥梁，再来约赛。':'';
    if(note)return heading+'<p>每队 1 到 4 人。双方同时加荷，看谁的桥后倒。'+note+'</p></article>';
    return heading+'<p>每队 1 到 4 人。两队选同一工况，先由一方发码，另一方应赛。服务器同时加载至两桥都倒。只共享试验读数和结果，图纸留在本队。</p>'+
      '<div class="trg-actions">'+button('offer','生成对赛码','',false,'trg-solid')+
      '<span>或</span><input id="trgTicket" aria-label="对方七位对赛码" maxlength="7" autocomplete="off" spellcheck="false" autocapitalize="characters" placeholder="对方七位对赛码">'+
      button('accept','应赛','',false,'trg-outline')+'</div></article>';
  }
  function teamPage(){
    if(!online)return '<article class="trg-card"><h3>最多四人，一起搭桥</h3><p>个人试验台可以完全离线使用。多人搭桥需要进入支持造桥赛的主世界。旧版轻量房间只能一起逛校园。</p>'+
      '<p>连接后由一人建队，伙伴输入六位桥队码即可一起接杆、换管和加砝码。</p>'+
      button('online','前往联机','',false,'trg-solid','people')+'</article>';
    if(!room)return '<div class="trg-pair"><article class="trg-card"><h3>建一支桥队</h3>'+
      '<p>把当前个人图纸复制到试验台。把生成的桥队码告诉同一主世界的朋友，最多四人。</p>'+
      button('create','用这张图建队','',false,'trg-solid','people')+'</article>'+
      '<article class="trg-card"><h3>加入同学的桥队</h3><label><span>六位桥队码</span>'+
      '<input id="trgCode" maxlength="6" autocomplete="off" spellcheck="false" autocapitalize="characters" placeholder="例如 2K4P8T"></label>'+
      button('join','加入桥队','',false,'trg-solid','arrow')+'</article></div>'+
      '<p class="trg-muted">每支队伍有独立的共享图纸。队员均可改杆和加荷，队长还可更换工况和蓝图。断开连接后回到个人图纸。</p>';
    return '<article class="trg-card"><h3>桥队码　<strong>'+esc(room.code)+'</strong> '+button('copy','复制','',false,'trg-outline')+
      '</h3><p>仅分享给想邀请的同学。加载期间无法入队。最后一人离开时共享图纸会清空，成绩保留在房主的服务器上。</p>'+
      '<ol class="trg-table">'+room.members.map((m,i)=>'<li><strong>'+esc(m.name+(m.self?'（我）':''))+
        '</strong><span>'+(i?'队员':'队长')+'</span><span>'+m.edits+' 次修改　'+m.loads+' 次加载</span></li>').join('')+
      '</ol><p>自动加载由服务器推进，收起试验台仍会继续。队长离开后，最早加入的同学接任。</p>'+
      '<div class="trg-actions">'+button('tab','回试验台','studio',false,'trg-solid')+button('leave','离开桥队','',false,'trg-outline')+'</div></article>'+duelCard();
  }
  function rankPage(){
    const trial=board().case;
    let out='<article class="trg-card"><h3>我的单人纪录</h3><p>按失稳时的附加荷载排名。同一工况下，极限相同时用钢更少者排在前面。</p><ol class="trg-table">';
    for(let i=0;i<3;i++){
      const record=best[i],info=record?limitText(record.score)+' kN · '+(record.g/1000).toFixed(1)+' kg':'等待首测';
      out+='<li><strong>'+cases[i]+'</strong><span>'+info+'</span>'+
        button('best','复用',i,!record||!!room||personal.p>0||personal.auto,'trg-outline')+'</li>';
    }
    out+='</ol><p class="trg-muted">在单人试验台卸载后可复用纪录图纸，原设计可撤销找回。</p></article>'+
      '<article class="trg-card"><h3>好友与队员 · 联机成绩</h3>';
    if(!online)out+='<p>加入主世界后，在桥队完成试验即可与同一世界的在线好友比拼。</p>'+button('tab','了解桥队','crew',false,'trg-light');
    else{
      out+=room?.duel?'<p>实时对赛结束并卸载后，可以用个人纪录模拟比拼。</p>':
        '<p>每种工况显示前四条和自己的名次。在当前工况下点「比拼」，按同学的纪录模拟同场加载，看谁后倒。只有你能看到这次比较。</p>';
      for(const t of [trial,(trial+1)%3,(trial+2)%3]){
        const items=scores.filter(s=>s.case===t);
        if(!items.length)continue;
        out+='<h4>'+cases[t]+(t===trial?' · 当前':'')+'</h4><ol class="trg-table">'+items.map(s=>'<li><strong>'+s.rank+'. '+esc(s.name.slice(0,24))+
          (s.self?'（我）':'')+'</strong><span>'+limitText(s.score)+' kN<small class="trg-score">'+round(s.g/1000)+' kg · '+esc(s.crew)+' 人</small></span>'+
          (s.self||room?.duel||t!==trial?'<small></small>':button('match','比拼',scores.indexOf(s),false,'trg-outline'))+'</li>').join('')+'</ol>';
      }
      if(!scores.length)out+='<p>还没有成绩。自己建队试一次，或等伙伴一起上场。</p>';
    }
    return out+'</article>';
  }
  function guide(){
    return '<article class="trg-card"><h3>让桥多扛一块砝码</h3><p>先试试预装的普拉特桥。点“自动加载”，找到第一根失效的杆。再点“再改一版”，试着改变传力路径。</p>'+
      '<ol><li>桥长 12 m，网格间距 2 m。下排 A 至 G 的六根桥面杆固定。轻点两颗铆钉或拖动即可装杆。交叉处没有铆钉便不连接。键盘可按 A 至 U 选点，用 1、2、3 选管，Delete 拆杆。</li>'+
      '<li>选管径再点已有杆件可换管。细管省钢，粗管更抗屈曲。最多增加 42 根活动杆，桥面钢材也计入 440 kg。</li>'+
      '<li>跨中在 D 点加载，左偏在 C 点，双点由 C 和 E 平分。可逐步加 5 或 20 kN，也可自动加至失稳。1 kN 约等于 102 kg 重物的重力。</li>'+
      '<li>线上四人可分工负责左右边跨、中段和加荷。打开“桥队”建队，让同一主世界的同学输入六位桥队码。</li>'+
      '<li>想实时比一场？各建一队，单人也可以成队。两队用同一工况，在“桥队”页底部生成或输入七位对赛码。应赛后倒数三秒，服务器每轮给两桥加 20 kN。即使同一轮失稳，也先比极限荷载，精确到 1 N。荷载相同时用钢少的赢，用钢量也相同则平手。</li></ol>'+
      button('tab','回到试验台','studio',false,'trg-solid')+'</article>'+
      '<article class="trg-card"><h3>力学小抄</h3><p>平面铰接桁架，左铰右滚。按钢材密度 7850 kg/m³ 和桥面铺装 20 kg/m 计自重。用刚度法求位移和轴力，正值代表受拉。加载后的蓝灰杆在当前工况下轴力为零。</p>'+
      '<p>三种圆钢管的外径 × 壁厚依次为 48 × 3、76 × 4、102 × 5 mm。弹性模量 206 GPa，屈服强度 235 MPa。拉杆上限为 A fᵧ，压杆上限取 A fᵧ 与 π²EI/L² 中的较小值。</p>'+
      '<p>在破坏过程里点杆号，可定位失效杆，查看轴力和上限。每次加荷都求中间的临界荷载。超限杆退出，重新分配内力，能继续承载就继续。刚度矩阵奇异即结束。失稳前位移是加载点沿荷载方向的加权平均。</p>'+
      '<p class="trg-muted">本模型忽略连接偏心、面外失稳、初始缺陷和动力冲击。动画放大变形，坍落仅作示意，不能用于工程设计。</p></article>';
  }

  function choiceChanged(e){
    const field=e.target?.dataset?.trg,v=e.target?.value,b=board();
    if(!b.lead||!editable())return;
    selected=inspectId=-1;
    if(field==='case'&&trialOK(Number(v)))modify('case',{case:Number(v)});
    else if(field==='preset'&&Object.hasOwn(patterns,v)){
      e.target.value='';
      if(v==='blank')section=1;
      modify('preset',{name:v});
    }
  }
  function editable(){
    return !room?.duel&&!board().p&&!board().auto&&!film;
  }
  function pickPin(id){
    if(!editable()||!Number.isInteger(id)||id<0||id>=21)return;
    inspectId=-1;
    const start=selected;
    selected=selected<0?id:-1;
    if(start>=0&&start!==id)fit(start,id,section);
    paint();
  }
  function pickBar(id){
    const b=chart.bars[id];if(!b)return;
    selected=-1;inspectId=id;
    if(editable()&&id>=6&&b.s!==section)fit(b.a,b.b,section);
    else if(editable()&&id<6&&section<0)tip('下排桥面杆为固定杆，不能拆除。');
    paint();
  }
  function action(cmd,val){
    if(!active()||!cmd.startsWith('bridgegame-'))return;
    const key=cmd.slice(11),i=Number(val),b=board();
    switch(key){
      case 'tab':
        if(keys.includes(val)&&val!==tab){
          tab=val;selected=inspectId=-1;film=null;
          if(!room)personal.auto=false;
          rebuild();
          const page=root.closest('#page');if(page)page.scrollTop=0;
        }
        break;
      case 'tube':
        if(!editable()||![-1,0,1,2].includes(i))return;
        section=i;inspectId=-1;paint();break;
      case 'pin':pickPin(i);break;
      case 'match':{
        const record=scores[i];
        if(!online||room?.duel||!record||record.self||record.case!==b.case)return;
        const {score,g,name}=record;
        contest={score,g,name,case:b.case};
        action('bridgegame-tab','studio');break;
      }
      case 'endmatch':contest=null;paint();break;
      case 'best':
        if(!room&&editable()&&trialOK(i)&&best[i]){
          modify('best',{case:i});action('bridgegame-tab','studio');
        }
        break;
      case 'deselect':inspectId=selected=-1;paint();break;
      case 'undo':if(editable())modify('undo');break;
      case 'unload':inspectId=selected=-1;modify('unload');break;
      case 'tools':
        automatic=!automatic;paint();
        if(automatic)root.querySelector('.trg-nodes')?.scrollIntoView({block:'nearest'});
        break;
      case 'load':
        if(!b.auto&&(i===5||i===20)){inspectId=selected=-1;modify('load',{step:i})}
        break;
      case 'auto':selected=inspectId=-1;modify('auto',{value:!b.auto});break;
      case 'findbar':
        if(!chart.stable||!frame.broken.some(e=>e.id===i))return;
        film=null;cancelAnimationFrame(renderFrame);renderFrame=0;
        inspectId=i;selected=-1;paint();
        root.querySelector('.trg-stage')?.scrollIntoView({block:'center'});break;
      case 'replay':
        if(!frame.collapse)return;
        if(film){film=null;cancelAnimationFrame(renderFrame);renderFrame=0}
        else startReplay(true);
        paint();break;
      case 'online':openPage('online');break;
      case 'create':
        if(!room)send({op:'create',case:personal.case,layout:personal.layout});break;
      case 'join':{
        const code=root.querySelector('#trgCode')?.value.trim().toUpperCase();
        if(!code||!/^[A-Z2-9]{6}$/.test(code)){tip('输入同学给你的六位桥队码。');return}
        if(!room)send({op:'join',code});break;
      }
      case 'offer':if(room?.lead&&editable())send({op:'offer'});break;
      case 'withdraw':if(room?.lead&&room.duel&&!room.p)send({op:'withdraw'});break;
      case 'accept':{
        const ticket=root.querySelector('#trgTicket')?.value.trim().toUpperCase();
        if(!ticket||!/^T[A-Z2-9]{6}$/.test(ticket)){tip('请填对方的七位对赛码，首字母为 T。');return}
        if(room?.lead&&editable())send({op:'accept',ticket});break;
      }
      case 'copyduel':
        if(room?.duel?.ticket)copyString(room.duel.ticket).then(ok=>tip(ok?'已复制对赛码。':'复制失败，请手动记下七位对赛码。'));
        break;
      case 'copy':
        if(room)copyString(room.code).then(ok=>tip(ok?'已复制桥队码。':'复制失败，请手动记下六位桥队码。'));
        break;
      case 'leave':if(room)send({op:'leave'});break;
    }
  }
  function keydown(e){
    if(!active()||tab!=='studio'||e.altKey||e.metaKey||e.ctrlKey||e.repeat||e.isComposing)return false;
    const k=e.key.toUpperCase();
    if(k==='ESCAPE'&&(selected>=0||inspectId>=0)){
      action('bridgegame-deselect');return true;
    }
    if(!editable())return false;
    if(/^[A-U]$/.test(k)){pickPin(k.charCodeAt(0)-65);return true}
    if(/^[1-3]$/.test(k)){action('bridgegame-tube',Number(k)-1);return true}
    if(k==='DELETE'){action('bridgegame-tube',-1);return true}
    return false;
  }

  // The elevation is a lightweight vector scene. Physical lengths are projected
  // with one scale for x and y. The pointer target is larger than the pin.
  function size(){
    if(!canvas||!active())return;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const ratio=Math.min(2,window.devicePixelRatio||1);
    if(!geometry||w!==geometry.w||h!==geometry.h||ratio!==geometry.ratio){
      const unit=Math.min(w*.0678,h*.137),ox=w/2-6*unit,oy=h*.736;
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
      const ctx=canvas.getContext('2d');
      ctx.setTransform(ratio,0,0,ratio,0,0);
      geometry={w,h,ratio,unit,ox,oy,ctx};
      geometry.backdrop=landscape();
    }
    draw();
  }
  function gain(sample){
    let max=.00001;
    if(!sample.p)return 0;
    for(let i=0;i<42;i+=2)max=Math.max(max,Math.hypot(sample.delta[i],sample.delta[i+1]));
    return Math.min(40,.45/max);
  }
  const screenPos=([x,y])=>[geometry.ox+x*geometry.unit,geometry.oy-y*geometry.unit];
  function location(id,zoom){
    if(film?.points[id])return screenPos([film.points[id].x,film.points[id].y]);
    const [x,y]=xy(id);
    return screenPos([x+zoom*frame.delta[2*id],y+zoom*frame.delta[2*id+1]]);
  }
  function target(e){
    const r=canvas.getBoundingClientRect();
    const x=(e.clientX-r.left)*geometry.w/r.width,y=(e.clientY-r.top)*geometry.h/r.height;
    const zoom=gain(frame),touch=e.pointerType!=='mouse',can=editable();
    let node=-1,bar=-1,dist=Math.min(geometry.unit*.76,touch?21:15);
    if(can)for(let i=0;i<21;i++){
      const [u,v]=location(i,zoom),d=Math.hypot(u-x,v-y);
      if(d<=dist){dist=d;node=i}
    }
    dist=touch?11:8;
    if(node<0&&!film)chart.bars.forEach((seg,id)=>{
      const [a,b]=location(seg.a,zoom),[c,d]=location(seg.b,zoom);
      const m=c-a,n=d-b,k=Math.max(0,Math.min(1,((x-a)*m+(y-b)*n)/(m*m+n*n)));
      const far=Math.hypot(x-a-k*m,y-b-k*n);
      if(far<=dist){dist=far;bar=id}
    });
    return {x,y,node,bar};
  }
  function press(e){
    if(!geometry||film||pointer||e.button!==0)return;
    const hit=target(e);
    pointer={...hit,id:e.pointerId,dragged:false,stamp};hover=hit;
    canvas.setPointerCapture(e.pointerId);
    canvas.focus({preventScroll:true});e.preventDefault();draw();
  }
  function drag(e){
    if(!geometry||film||(pointer&&pointer.id!==e.pointerId))return;
    const prev=hover;hover=target(e);
    if(pointer&&Math.hypot(pointer.x-hover.x,pointer.y-hover.y)>8)pointer.dragged=true;
    const on=hover.node>=0||hover.bar>=0;
    canvas.style.cursor=on?'pointer':selected>=0?'crosshair':'default';
    if(!pointer&&selected<0&&prev?.node===hover.node&&prev?.bar===hover.bar)return;
    if(hover.bar>=0){
      const id=hover.bar,b=chart.bars[id],d=frame.load[id];
      canvas.title=memberName(b)+' · '+names[b.s]+(d?' · '+axialLabel(d.f):'');
    }else canvas.removeAttribute('title');
    draw();
  }
  function release(e){
    if(!pointer||pointer.id!==e.pointerId||!geometry)return;
    const p=pointer,hit=target(e);pointer=null;hover=null;
    if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
    if(p.stamp!==stamp){tip('图纸已更新，请重新选点。');draw();return}
    if(!p.dragged&&p.node>=0&&hit.node===p.node){pickPin(hit.node);return}
    if(editable()&&p.node>=0&&hit.node>=0&&p.node!==hit.node){
      selected=inspectId=-1;fit(p.node,hit.node,section);paint();return;
    }
    if(!p.dragged&&p.bar>=0&&hit.bar===p.bar){pickBar(hit.bar);return}
    if(!p.dragged){selected=inspectId=-1;paint()}else draw();
  }
  function cancelDrag(){pointer=null;hover=null;draw()}
  function leaveCanvas(){if(!pointer){hover=null;draw()}}


  const ink='#1e4252',pullColor='#047a79',pushColor='#b66425',danger='#c5353f';
  function line(c,x1,y1,x2,y2,color,width=1){
    c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.lineWidth=width;c.strokeStyle=color;c.stroke();
  }
  function disc(c,x,y,r,color){
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();
  }
  function polygon(c,pts,color){
    c.beginPath();c.moveTo(pts[0],pts[1]);
    for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
    c.closePath();c.fillStyle=color;c.fill();
  }
  function print(c,text,x,y,color,size=12,align='center'){
    c.font='bold '+size+'px system-ui,sans-serif';c.textAlign=align;c.textBaseline='middle';
    c.fillStyle=color;c.fillText(text,x,y);
  }
  function landscape(){
    const {w,h,ratio,ox,oy,unit}=geometry;
    const bg=document.createElement('canvas');bg.width=canvas.width;bg.height=canvas.height;
    const c=bg.getContext('2d');c.scale(ratio,ratio);
    const sky=c.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#c6e3f1');sky.addColorStop(.54,'#fff9e7');sky.addColorStop(.79,'#f3e6bc');
    sky.addColorStop(.805,'#94cad1');sky.addColorStop(1,'#609fac');
    c.fillStyle=sky;c.fillRect(0,0,w,h);
    const xSun=w*.862,ySun=h*.167;
    disc(c,xSun,ySun,h*.12,'#fff0b555');disc(c,xSun,ySun,h*.082,'#fff8d8');
    c.lineCap='round';
    for(const [x,y,f] of [[.039,.23,.078],[.094,.216,.057],[.61,.117,.101],[.627,.094,.049],[.742,.295,.095],[.732,.31,.14]]){
      line(c,w*x,h*y,w*(x+f),h*y,'#ffffffe1',h*.016);
    }
    for(let n=0;n<3;n++){
      const pts=[0,.81*h];
      for(let j=0;j<=90;j++){
        const d=j/90;
        const level=.58+.067*n+.058*Math.sin(9*d+1.9*n)+.022*Math.sin(29*d+n)+.01*Math.sin(55*d+n);
        pts.push(w*d,level*h);
      }
      pts.push(w,h*.81);
      polygon(c,pts,['#c3d7d5','#b1cecf','#9bbdbe'][n]);
    }
    // A distant, stylised campus façade beyond the water.
    const tower=(x,y,s)=>{
      c.save();c.translate(x,y);c.scale(s,s);
      const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
      box(-84,-39,168,39,'#e9e4d1');
      for(let j=0;j<4;j++)for(let i=0;i<21;i++)box(-81+i*7.9,-35+j*9,4,6,'#a5c1c7');
      box(-86,-42,172,3,'#f1eeda');box(-28,-64,56,64,'#eeeada');
      for(let i=-3;i<=3;i++)box(6.45*i-1.7,-59,3.4,40,'#91aeba');
      box(-29,-69,58,5,'#fff6dd');box(-24,-73,48,4,'#e6dec6');
      box(-32,-23,64,23,'#e6ddc4');
      for(let i=-3;i<=3;i++)box(7*i-2,-17,4,17,'#8eaeb7');
      box(-34,-25,68,4,'#fff4db');
      for(let i=-3;i<=3;i++)box(7*i-1.8,-22,3.6,2,'#cbad72');
      c.restore();
    };
    c.save();c.globalAlpha=.86;tower(w*.196,h*.786,Math.min(.97,h/290,w/540));
    for(let i=0;i<27;i++){
      const x=(.54+.019*i)*w,y=h*.778,f=(1+.29*Math.sin(i*5))*h*.061;
      c.fillStyle='#b4ccca';c.fillRect(x,y-f*1.7,.019*w,f*1.7);
      c.fillStyle='#e0e8d9';c.fillRect(x,y-f*1.7,.014*w,h*.005);
    }
    for(let j=0;j<2;j++)for(let i=0;i<55;i++){
      const x=w*(i/54+.01*j),f=h*(.03+.036*Math.abs(Math.sin(i*9+j)));
      const y=h*.80-j*2;
      if(i%3===0)polygon(c,[x-f*.56,y,x,y-2.8*f,x+f*.56,y],j?'#78aba6':'#7aa29b');
      else disc(c,x,y-f*.33,f*.83,j?'#84b4aa':'#73a59c');
    }
    c.restore();
    c.fillStyle='#f0efe0';c.fillRect(0,h*.796,w,h*.016);
    c.fillStyle='#80acbc';c.fillRect(0,h*.808,w,h*.013);
    for(let i=0;i<68;i++){
      const u=((i*419)%89)/89,v=((i*673)%83)/83,x=w*u,y=h*(.822+.176*v);
      line(c,x,y,x+w*(.006+.046*v),y,i%3?'#ccedef78':'#477f8e65',1.2);
    }
    const bw=ox+h*.037;
    for(const side of [0,1]){
      c.save();if(side){c.translate(w,0);c.scale(-1,1)}
      const top=oy+14;
      c.fillStyle='#9ca6a9';c.fillRect(0,top,bw,h-top);
      for(let i=0;i<7;i++){
        const y=top+i*11;
        line(c,0,y,bw,y,'#647e8899',1);
        for(let j=0;j<bw;j+=23){
          const x=j+(i%2)*11;line(c,x,y,x,y+11,'#6d818c99');
        }
      }
      c.fillStyle='#627f88';c.fillRect(bw-7,top,7,h-top);
      c.fillStyle='#bdc1b8';c.fillRect(0,top-5,bw+4,7);
      c.fillStyle='#f4e9cc';c.fillRect(0,top-6,bw+4,2);
      c.fillStyle='#425e67';c.fillRect(0,oy-1,ox-10,7);
      c.fillStyle='#c2b89d';c.fillRect(0,oy-2,ox-10,2);
      for(let x=4;x<ox-9;x+=16)line(c,x,oy-9,x,oy-2,ink,1.5);
      line(c,0,oy-9,ox-11,oy-9,ink,1.5);
      if(!side)polygon(c,[ox,oy-2,ox-9,oy+8,ox+9,oy+8],ink);
      c.restore();
    }
    const yD=h*.929,left=bw+12,right=w-left;
    if(w>260){
      const mid=w*.5;
      for(const d of [-1,1]){
        const x=d<0?left:right;
        line(c,x,yD,mid+d*28,yD,'#e3faf1');
        line(c,x,yD-4,x,yD+4,'#e3faf1');
        polygon(c,[x,yD,x-6*d,yD+2.5,x-6*d,yD-2.5],'#e3faf1');
      }
      print(c,'12 m',mid,yD,'#fffde3',13);
    }
    c.setLineDash([2,4]);c.lineCap='butt';
    for(let i=0;i<7;i++)line(c,ox+i*2*unit,oy-4*unit,ox+i*2*unit,oy,'#57819762');
    for(let i=0;i<3;i++)line(c,ox,oy-i*2*unit,w-ox,oy-i*2*unit,'#5286986e');
    return bg;
  }
  function beam(c,id,[x,y],[u,v],fragment=false){
    const b=chart.bars[id],d=frame.load[id];
    let selectedBar=inspectId===id||hover?.bar===id&&editable()&&selected<0;
    let tone=!d?'#8c9c9e':Math.abs(d.f)<=EPS?'#476268':d.use>=.85?danger:d.f<0?pushColor:pullColor;
    if(!frame.p&&id<6)tone=ink;
    if(!chart.stable)tone=id<6?ink:'#5f7d85';
    if(fragment)tone='#b23a3e';
    const core=(3.7+2.12*b.s)*Math.min(1,geometry.unit/28+.17);
    const dx=u-x,dy=v-y,L=Math.hypot(dx,dy);
    if(L<.1)return;
    const rx=dy/L,ry=-dx/L;
    if(selectedBar)line(c,x,y,u,v,'#fff6b3',core+7);
    line(c,x,y+1,u,v+1,'#16405572',core+2);
    line(c,x,y,u,v,tone,core);
    line(c,x+rx*core*.21,y+ry*core*.21,u+rx*core*.21,v+ry*core*.21,'#ffffff59',core*.24);
    if(fragment)disc(c,u,v,core*.54,'#ffd49a');
  }
  function draw(){
    if(!geometry||!canvas||!frame||!chart)return;
    const {ctx:c,w,h,unit}=geometry;
    const zoom=gain(frame),free=editable(),small=w<455;
    c.drawImage(geometry.backdrop,0,0,w,h);c.lineCap='round';c.lineJoin='round';
    const nodes=Array.from({length:21},(_,id)=>location(id,zoom));
    // The right pin runs on a sliding bearing. Its seat follows the roller.
    const [tx,ty]=nodes[6],railL=w-geometry.ox;
    line(c,Math.min(railL-10,tx-10),ty+11,Math.max(railL+9,tx+10),ty+11,'#2f5963',3);
    polygon(c,[tx,ty-2,tx-9,ty+8,tx+9,ty+8],ink);
    for(let j=-1;j<=1;j++)disc(c,tx+j*6,ty+9,2.1,'#faf5d7');
    if(frame.p&&!film){
      c.save();c.setLineDash([3,5]);
      for(const b of chart.bars){
        const a=screenPos(xy(b.a)),d=screenPos(xy(b.b));
        line(c,...a,...d,'#58768497',1.2);
      }
      c.restore();
    }
    for(let j=0;j<6;j++){
      if(film?.failed.has(j))continue;
      const [x,y]=nodes[j],[u,v]=nodes[j+1];
      line(c,x,y,u,v,'#344b59',10);line(c,x,y+5,u,v+5,'#edae54',1.5);
    }
    if(film){
      for(const link of film.links){
        beam(c,link.id,screenPos([link.a.x,link.a.y]),screenPos([link.b.x,link.b.y]),link.split);
      }
    }else chart.bars.forEach((b,id)=>{
      const [x,y]=nodes[b.a],[u,v]=nodes[b.b];
      if(!frame.load[id]&&frame.broken.some(e=>e.id===id)){
        const dx=u-x,dy=v-y;
        beam(c,id,[x,y],[x+.43*dx,y+.43*dy+5],true);
        beam(c,id,[u,v],[u-.43*dx,v-.43*dy+5],true);
      }else beam(c,id,[x,y],[u,v]);
    });
    if(!film){
      for(const [q,frac] of forces[chart.trial]){
        const [x,y]=nodes[q],cy=y-13;
        if(frame.p){
          const n=Math.min(5,1+Math.floor(frame.p*frac/32)),hw=Math.min(unit*.62,19);
          c.fillStyle='#604828';c.fillRect(x-hw-2,cy-2,2*hw+4,4);
          for(let i=0;i<n;i++){
            c.fillStyle=i%2?'#cb742a':'#dc9335';c.fillRect(x-hw,cy-7-i*6,hw*2,5.5);
            c.fillStyle='#f6c678';c.fillRect(x-hw,cy-7-i*6,hw*2,1.5);
          }
        }else{
          const d=Math.min(28,unit);
          line(c,x,cy-d,x,cy-4,ink,2.7);
          polygon(c,[x-6,cy-9,x+6,cy-9,x,cy],ink);
        }
      }
    }else{
      for(const obj of film.weights){
        const [x,y]=screenPos([obj.x,obj.y]);
        c.save();c.translate(x,y);c.rotate(obj.roll);
        c.fillStyle='#ad6028';c.fillRect(-12,-8,24,16);
        for(let i=0;i<3;i++)line(c,-12,i*5-7,12,i*5-7,'#f3c16e',2);
        c.restore();
      }
    }
    let q=pointer?.node>=0&&pointer.dragged?pointer.node:selected;
    if(q>=0&&hover&&free){
      const to=hover.node>=0?nodes[hover.node]:[hover.x,hover.y];
      c.setLineDash([4,5]);line(c,...nodes[q],...to,section<0?danger:ink,3);c.setLineDash([]);
    }
    for(let i=0;i<21;i++){
      const [x,y]=nodes[i],used=chart.nodes.includes(i),pick=i===selected||hover?.node===i||pointer?.node===i;
      if(!free&&!used)continue;
      const r=free?(small?7.5:9.3):(small?5:6.5);
      if(pick)disc(c,x,y,r+4,'#fff3ae');
      if(!chart.stable&&i===chart.bad){disc(c,x,y,r+5,danger);disc(c,x,y,r+2,'#ffecdf')}
      if(film){
        disc(c,x,y,3.9,ink);disc(c,x,y,2.1,'#cbdbd9');continue;
      }
      const dark=used||pick;
      disc(c,x,y,r+1.1,dark?ink:'#71929c');
      disc(c,x,y,r,pick?'#ffe179':used?'#fdfbf0':'#e4f2f5');
      print(c,nodeName(i),x,y-.2,dark?ink:'#456b7c',free?(small?10:11):(small?8:9));
    }
    if(film){
      for(const ripple of film.ripples){
        const life=film.t-ripple.t;if(life>.48)continue;
        const [x,y]=screenPos([ripple.x,-.72]);
        c.save();c.globalAlpha=1-life/.48;
        for(const u of [-1,1]){
          c.beginPath();c.ellipse(x+u*life*53,y+2,life*51+1,life*6+1,0,0,Math.PI*2);c.strokeStyle='#f6ffec';c.lineWidth=1.6;c.stroke();
          for(let j=1;j<=4;j++)disc(c,x+life*u*(33+j*12),y+life*(280*life-63-11*j),1.5,'#fff9e2');
        }
        c.restore();
      }
    }
    const text=(film?'慢放 · 坍落示意':!chart.stable?'待加固':frame.collapse?'极限前一刻':frame.p?'加载中':'构造图')+'　/　'+cases[chart.trial];
    c.fillStyle='#f8fbf0d9';c.beginPath();
    const boxWidth=small?122:145;
    if(c.roundRect)c.roundRect(9,8,boxWidth,22,6);else c.rect(9,8,boxWidth,22);
    c.fill();
    print(c,text,9+boxWidth*.5,19.5,ink,small?10:11);
    const match=room?.duel?{label:duelLabel()}:matchResult();
    if(match&&w>=256){
      const bw=small?107:139;
      c.fillStyle='#154f5de8';c.beginPath();
      if(c.roundRect)c.roundRect(w-bw-9,8,bw,22,6);else c.rect(w-bw-9,8,bw,22);
      c.fill();
      print(c,match.label,w-bw*.5-9,19.5,'#fff7d9',small?10:11);
    }
  }


  // Post-failure positions are an illustration, never used for grading. A
  // failed member becomes two hinged pieces. The rest are length constrained,
  // with a fixed pin at A and a vertical-only restraint at G.
  function startReplay(manual){
    if(!frame.collapse||!canvas||!active())return;
    if(!manual&&(profile.still||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches))return;
    cancelAnimationFrame(renderFrame);
    const points=[],links=[],weights=[],particles=[];
    function particle(x,y,id=-1,m=1,vx=0,vy=0){
      const a={x,y,px:x-vx/90,py:y-vy/90,wx:id===0?0:1/m,wy:id===0||id===6?0:1/m};
      particles.push(a);return a;
    }
    const broken=new Set(frame.broken.map(e=>e.id));
    const zoom=gain(frame);
    for(const id of chart.nodes){
      const [x,y]=xy(id),x0=x+zoom*frame.delta[2*id],y0=y+zoom*frame.delta[2*id+1];
      const live=forces[chart.trial].find(pair=>pair[0]===id)?.[1]||0;
      const p=particle(x0,y0,id,1+3*live,.04*Math.sin(id*3),-live*.83);
      points[id]=p;
      if(live){
        const mass=particle(x0,y0+.62,-1,1,.18*Math.cos(id*2),-.32);
        mass.pin=id;mass.roll=0;weights.push(mass);
      }
    }
    chart.bars.forEach((bar,id)=>{
      const a=points[bar.a],b=points[bar.b];
      if(!broken.has(id)){links.push({id,a,b,L:bar.L});return}
      const px=(bar.cy||.16)*.22,py=-bar.cx*.16;
      for(const [s,t,d] of [[a,b,-1],[b,a,1]]){
        const end=particle(s.x+(t.x-s.x)*.46+px*d,s.y+(t.y-s.y)*.46+py*d,-1,.56,px*3*d,-.89);
        links.push({id,a:s,b:end,L:bar.L*.46,split:true});
      }
    });
    film={points,links,failed:broken,weights,particles,ripples:[],t:0,acc:0,previous:performance.now()+340};
    renderFrame=requestAnimationFrame(playback);
  }
  function stepFilm(f){
    const dt=1/90;
    f.t+=dt;
    for(const p of f.particles){
      const wet=p.y< -.71,damp=wet?.8:.997;
      const vx=(p.x-p.px)*damp,vy=(p.y-p.py)*damp;
      p.px=p.x;p.py=p.y;
      if(p.wx)p.x+=vx;
      if(p.wy)p.y+=vy-(wet?4:9.81)*dt*dt;
      if(!wet&&p.y<=-.71&&!p.hit){p.hit=true;f.ripples.push({x:p.x,t:f.t})}
    }
    for(const m of f.weights)m.roll+=(m.y< -1.52?.08:.66)*dt;
    for(let k=0;k<8;k++){
      for(const l of f.links){
        const {a,b,L}=l,dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
        const inv=(a.wx+b.wx)*dx*dx+(a.wy+b.wy)*dy*dy;
        if(inv<1e-10)continue;
        const amt=(d-L)*d/inv;
        a.x+=amt*dx*a.wx;a.y+=amt*dy*a.wy;
        b.x-=amt*dx*b.wx;b.y-=amt*dy*b.wy;
      }
      for(const m of f.weights){
        // Short contact while the deck is still under the load pallet.
        const here=f.points[m.pin];
        if(Math.abs(m.x-here.x)<.46&&m.y<here.y+.26&&!f.failed.has(m.pin)&&!f.failed.has(m.pin-1)){
          m.y=here.y+.26;m.py=here.py+.26;
          const a=f.points[m.pin-1],b=f.points[m.pin+1];
          m.roll=Math.atan2(a.y-b.y,b.x-a.x);
        }
      }
      for(const p of f.particles){
        if(p.y< -1.76){p.y=-1.76;p.py=Math.max(p.py,-1.79)}
      }
    }
  }
  function playback(now){
    renderFrame=0;
    if(!active()||!canvas||!film||!frame.collapse)return;
    if(now>film.previous){
      film.acc+=Math.min(.085,(now-film.previous)*.00061);film.previous=now;
      while(film.acc>=1/90){stepFilm(film);film.acc-=1/90}
      draw();
    }
    if(film.t<1.94)renderFrame=requestAnimationFrame(playback);
  }

  if(typeof document==='undefined')return {solve,sample,preset,properties,mass,validLayout,validEdge};
  return {page,mount,unmount,action,keydown,tick,onStatus,onEvent};
})();
