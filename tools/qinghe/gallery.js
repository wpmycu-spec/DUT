// Offline desktop turntable. The full campus is not constructed for a
// fitting session. Only the person on stage owns a pose and drawing buffers.
const gallery=(()=>{
 const el=id=>document.getElementById(id),roster=JSON.parse(el('roster').textContent);
 const view=el('view'),cards=el('cards'),moves=el('moves');
 const order=['gait','idle','wave','heart','walk','run','bike','sit','crouch','photo','cheer','jump','turn','peace','step','eyes','tails','arrival'];
 const lengthGLM={idle:4,eyes:4,heart:4,tails:3.2,turn:2.4,arrival:8.6,walk:2,run:1.4};
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const dressing={alumna:['qinghe','graduate'],graduate:['chenzhou','graduate'],
                  bride:['yuning','gown'],groom:['chenzhou','suit']};
 const pressed=(element,state)=>element.setAttribute('aria-pressed',String(state));
 const clampGallery=(x,a,b)=>Math.max(a,Math.min(b,x));
 const players=CampusCast.list.map(person=>roster.find(c=>c.key===person.key));
 const first=roster.find(c=>c.key===location.hash.slice(1))||roster.find(c=>c.key==='glm')||players[0];
 let st,figure,selected,group,player,move='idle',serial=0,time=0,local=0;
 let width=1,height=1,frame=0,previous=0,advance=true,paused=still,spinning=false;
 let yaw=0,target=0,pitch=0,zoom=0,zoomGoal=0,drag=null;
 let panX=0,panY=0,span=1,rate=1,tabbing=false;
 let lane=null,velocity=0;
 let duration=0;
 function expression(id){
  if(!player)return;
  player.expression=id;
  for(const b of el('facePad').children)pressed(b,b.value===id);
  if(paused)update(0);
  redraw();
 }
 function faces(){
  const pad=el('facePad'),glm=selected.key==='glm';
  pad.replaceChildren();pad.toggleAttribute('data-extended',glm);
  pad.hidden=!selected.playable||move==='gait';
  if(pad.hidden)return;
  const looks=glm?glmExpressions:[['自然','auto'],...basicExpressions];
  for(const [name,id] of looks){
   const b=document.createElement('button');
   b.type='button';b.textContent=name;b.value=id;b.onclick=()=>expression(id);
   pressed(b,id==='auto');pad.append(b);
  }
 }

 // A normal walking actor travels across level ground. Move its parent
 // back by the same distance to keep the camera on the turntable. This
 // exercises world-space contacts, including Midolan's retargeted steps.
 function walk(dt){
  if(!lane){
   const root=new T.Group();
   st.s.add(root);
   lane={root,model:buildAvatars({add:o=>root.add(o),tick(){},floor:()=>0})};
  }
  // Split a slow preview or a manual 30 Hz step into controller samples.
  const count=Math.max(1,Math.ceil(dt*60-1e-8)),h=dt/count;
  for(let i=count-1;i>=0;i--){
   const t=(local-i*h+1e-9)%6;
   const target=t<.3?0:t<1.9?1.45:t<3?5.6:t<3.85?9.4:t<4.5?0:t<5.2?5.6:0;
   if(target<=5.6)velocity=Math.min(5.6,velocity);
   const change=(target-velocity)*(1-Math.exp(-26.6*h));
   const distance=target*h-change/26.6;
   velocity+=change;
   if(velocity<.028)velocity=0;
   player.z+=distance;
   player.action=target>5.6&&distance>3.28*h?'run':distance>.17*h?'walk':'idle';
   lane.root.position.z=-player.z;
   lane.model.update([player],time-i*h,h);
  }
 }

 function fillGroup(playable){
  group=playable?players:roster.filter(c=>!c.playable);
  pressed(el('people'),playable);pressed(el('support'),!playable);
  cards.classList.toggle('npcs',!playable);
  cards.replaceChildren();
  for(const item of group){
   const b=document.createElement('button'),title=document.createElement('b'),img=new Image();
   b.style.setProperty('--card','#'+item.accent);
   title.textContent=item.name;img.alt='';img.src=item.image;img.draggable=false;
   b.append(img,title);b.title=item.role;b.onclick=()=>choose(item.key);
   cards.append(b);
  }
 }
 function go(key,instant=false){
  if(!selected)return;
  if(move==='gait'&&lane)lane.model.update([],time,0);
  if(key==='gait'){
   st.model.update([],time,0);
   velocity=0;
  }
  if(key==='turn'||key==='arrival')spin(false);
  move=key;local=0;serial++;advance=true;
  duration=selected.key==='glm'?(lengthGLM[key]||0):0;
  el('takeLine').hidden=!duration;
  if(duration){el('take').max=duration;el('take').value=0}
  if(player){
   player.y=player.z=0;
   player.inspectFace=false;
   player.action=baseStudioAction(key,selected.key);
   player.motion=key;player.motionId=serial;
   player.expression='auto';player.motionTime=undefined;
  }
  faces();
  if(key==='sit'&&!st.bench)st.s.add(st.bench=studioSeat());
  if(st.bench)st.bench.visible=key==='sit';
  const radius=key==='bike'?2.02:1;
  st.stage.scale.set(radius,1,radius);st.ring.scale.set(radius,radius,1);
  for(const b of moves.children)pressed(b,b.value===key);
  if(key!=='idle')zoomGoal=0;
  if(key==='gait')orbit(-PI/2,instant);
  else if(key==='bike'||key==='sit')orbit(key==='bike'?-.99:-.59,instant);
  else if(instant)orbit(-.32,true);
  if(instant||paused)zoom=zoomGoal;
  redraw();
 }
 function choose(key,compare=false){
  const item=roster.find(c=>c.key===key);
  if(!item||!st)return;
  if(!selected||item.playable!==selected.playable)fillGroup(item.playable);
  selected=item;
  const idx=group.indexOf(item);
  for(const [i,b] of Array.from(cards.children).entries())pressed(b,i===idx);
  const card=cards.children[idx];
  const box=card.getBoundingClientRect(),panel=cards.getBoundingClientRect();
  if(box.left<panel.left||box.right>panel.right)cards.scrollLeft+=box.left-panel.left-(panel.width-box.width)*.5;
  if(box.top<panel.top||box.bottom>panel.bottom)cards.scrollTop+=box.top-panel.top-(panel.height-box.height)*.5;
  el('part').textContent=(item.playable?'PLAYER':'CAMPUS')+'　'+String(idx+1).padStart(2,'0')+'　／　'+group.length;
  el('mark').textContent=item.roman;el('name').textContent=item.name;
  el('who').textContent=item.role+(item.height?'　·　'+item.height+' cm':'');
  el('story').textContent=item.caption;el('detail').textContent=item.detail;
  document.documentElement.style.setProperty('--tone','#'+item.accent);
  el('swatch').replaceChildren(...item.palette.map(v=>{
   const s=document.createElement('span');s.style.backgroundColor='#'+v;return s;
  }));
  if(figure){figure.dispose();figure=null}
  st.model.update([],time,0);player=null;
  if(item.playable||dressing[key]){
   const [character,costume]=dressing[key]||[key,''];
   const {look,color}=CampusCast.get(character);
   player={id:'self',x:0,y:0,z:0,yaw:0,look,color,character,costume};
  }else{
   figure=CampusCast.actor(key,{studio:true});
   figure.mesh.scale.setScalar(item.height/165);st.s.add(figure.mesh);
  }
  moves.replaceChildren();
  for(const m of order){
   if(figure&&!['idle','turn'].includes(m))continue;
   if((m==='peace'||m==='step')&&key!=='midolan')continue;
   if(studyOnly.has(m)&&key!=='glm')continue;
   const b=document.createElement('button');
   b.textContent=m==='gait'?'慢走 · 跑步 · 急停':studioMoves[m][0];b.value=m;
   b.onclick=()=>{if(paused)pause(false);go(m)};
   moves.append(b);
  }
  // The arrow keys are for comparing silhouettes. Keep the lens, orbit,
  // and any shared gesture when the previous character leaves the stage.
  const angle=target,close=zoomGoal,phase=local%6;
  if(!compare)pitch=panX=panY=0;
  spin(false);
  go(compare&&Array.from(moves.children).some(b=>b.value===move)?move:'idle',true);
  if(compare){
   target=yaw=angle;
   zoomGoal=zoom=close;
   // A paused comparison should stay on the same part of the stride.
   // Rebuild the new actor's contact history for at most one short lap.
   if(paused&&move==='gait'&&phase>.001){
    local=phase;walk(phase);advance=false;
   }
  }
 }
 function offset(i){choose(group[(group.indexOf(selected)+group.length+i)%group.length].key,true)}
 function orbit(a,instant=false){
  target=yaw+Math.atan2(Math.sin(a-yaw),Math.cos(a-yaw));
  if(instant||still)yaw=target;
  spin(false);
 }
 function spin(on){
  if(on&&move==='turn')go('idle');
  spinning=on;pressed(el('spin'),on);redraw();
 }
 function pause(on){
  paused=on;el('play').textContent=on?'▶　播放':'Ⅱ　暂停';
  previous=0;redraw();
 }
 function scale(n){zoomGoal=clampGallery(n,-.18,1.13);if(still)zoom=zoomGoal;redraw()}
 function reset(){
  pitch=panX=panY=0;scale(0);orbit(-.32);go('idle',true);
 }
 function step(){
  // Each click advances the same controller by one 30 Hz sample even
  // if two keystrokes arrive before the browser can draw another frame.
  pause(true);spin(false);
  advance=false;
  update(1/30);
 }
 function update(dt){
  local+=dt;time+=dt;
  if(move==='gait'&&player)return walk(dt);
  if(figure){
   const beat=(time+1.7)%4.8;
   figure.pose({time,dt,head:[.008*Math.cos(time*2.2),.061*Math.sin(time*1.6),.011],
    blink:Math.max(0,1-Math.abs(beat-.119)/.096)});
  }else{
   const flight=move==='jump'?Math.min(1,local%1.48/.88):0;
   player.y=1.04*flight*(1-flight);
   player.inspectFace=zoom>.76&&move==='idle';
   if(duration){
    const finish=move==='turn'||move==='arrival';
    if(local>=duration&&finish&&!paused)pause(true);
    player.motionTime=finish||paused?Math.min(local,duration):local%duration;
    if(!finish&&local>duration&&!paused)local=player.motionTime;
    el('take').value=player.motionTime;
    el('position').value=player.motionTime.toFixed(2)+' / '+duration.toFixed(2)+' s';
   }
   if(move==='jump')player.action=flight===1?'idle':'jump';
   st.model.update([player],time,dt);
  }
 }
 function dressCamera(){
  const {cam,focusPoint:point}=st,who=selected;
  const h=player?studentModelScale((player.look>>>10)&7):who.height/165;
  const eyes=(figure?figure.eye:CampusCast.get(player.character).eye)||1.477;
  const hand=move==='wave'||move==='cheer',rise=move==='jump'?.26:hand?.14:0;
  const seated=move==='sit',riding=move==='bike';
  const centre=.834*h+rise*.47-(seated?.13:move==='crouch'?.2:0);
  const far=Math.max(2.105*h+rise-(seated?.224:move==='crouch'?.292:0),(riding?2.62:1.24)*h*height/width);
  const near=Math.max(.52,.48*height/width)*h;
  span=far*Math.pow(near/far,zoom);
  const amount=(far-span)/(far-near);
  // A seated or pedalling face can be a whole head below and in front
  // of the neutral pose. Follow its true centre even at a side angle.
  const actor=figure?figure.mesh:(move==='gait'?lane:st).model.actor('self');
  if(amount<=0||!studioHead(actor,who.key,eyes,point))point.set(0,eyes*h,0);
  const focus=centre+(point.y+.012*h-centre)*amount+panY;
  const tilt=.068*(1-Math.min(1,amount))+pitch;
  const distance=span/(2*Math.tan(cam.fov*PI/360));
  const spinAngle=move==='turn'&&who.key!=='midolan'&&who.key!=='glm'?local*PI*.5:0;
  const a=yaw+spinAngle,z=distance*Math.cos(tilt);
  const dx=point.x*amount+panX*Math.cos(a),dz=point.z*amount+panX*Math.sin(a);
  cam.position.set(dx-Math.sin(a)*z,focus+distance*Math.sin(tilt),dz+Math.cos(a)*z);
  cam.lookAt(dx,focus,dz);
  view.classList.toggle('zoomed',zoom>.105);
 }
 function draw(){
  dressCamera();st.r.render(st.s,st.cam);
 }
 function tick(at){
  frame=0;
  const dt=previous?Math.min(.1,Math.max(.001,(at-previous)/1000)):1/60;
  previous=at;
  if(spinning)target=yaw+=.46*dt;
  const k=1-Math.exp(-dt*12);
  yaw+=(target-yaw)*k;zoom+=(zoomGoal-zoom)*k;
  if(!paused||advance)update((advance?1/60:dt)*rate);
  advance=false;
  draw();
  const deg=Math.round((yaw*180/PI%360+360)%360)%360;
  for(const b of el('tools').querySelectorAll('[data-yaw]'))pressed(b,!spinning&&deg===(+b.dataset.yaw+360)%360);
  pressed(el('near'),Math.abs(zoom-1)<.01);pressed(el('far'),Math.abs(zoom)<.01);
  if(!paused||spinning||Math.abs(target-yaw)>.0001||Math.abs(zoomGoal-zoom)>.0001)redraw();
 }
 function redraw(){
  if(st&&selected&&!frame&&!document.hidden)frame=requestAnimationFrame(tick);
 }
 function resize(){
  if(!st)return;
  width=Math.max(view.clientWidth,1);height=Math.max(view.clientHeight,1);
  const dpr=Math.min(2,Math.max(1.3,devicePixelRatio),Math.sqrt(1800000/(width*height)));
  st.r.setDrawingBufferSize(width,height,dpr);
  st.cam.fov=17;st.cam.aspect=width/height;st.cam.updateProjectionMatrix();
  redraw();
 }
 function controls(){
  const c=st.r.domElement;
  c.oncontextmenu=e=>e.preventDefault();
  c.onpointerdown=e=>{
   if(!e.isPrimary)return;
   const pan=e.shiftKey||e.button===2;
   if(!pan&&move==='turn')go('idle');
   c.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,pan};
   c.style.cursor=pan?'move':'grabbing';
   target=yaw;spin(false);
  };
  c.onpointermove=e=>{
   if(!drag||!e.isPrimary)return;
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
   if(drag.pan){
    panX=clampGallery(panX-span*dx/height,-.87,.87);
    panY=clampGallery(panY+span*dy/height,-1.85,.72);
   }else{
    yaw=target=yaw+dx*.013;
    pitch=clampGallery(pitch+dy*.004,-.24,.62);
   }
   drag.x=e.clientX;drag.y=e.clientY;redraw();
  };
  c.onpointerup=c.onpointercancel=c.onlostpointercapture=()=>{drag=null;c.style.cursor=''};
  c.onwheel=e=>{e.preventDefault();scale(zoomGoal-e.deltaY*.0012)};
  c.addEventListener('webglcontextlost',e=>{
   e.preventDefault();el('busy').hidden=false;el('busy').textContent='正在恢复画面…';
  });
  c.addEventListener('webglcontextrestored',()=>{el('busy').hidden=true;redraw()});
  for(const b of el('tools').querySelectorAll('[data-yaw]'))b.onclick=()=>{
   if(move==='turn')go('idle');
   pitch=0;orbit(+b.dataset.yaw*PI/180);
  };
  el('spin').onclick=()=>spin(!spinning);
  el('reset').onclick=reset;
  el('far').onclick=()=>{panX=panY=0;scale(0)};
  el('near').onclick=()=>{panX=panY=0;scale(1)};
  el('more').onclick=()=>scale(zoomGoal+.17);el('less').onclick=()=>scale(zoomGoal-.17);
  el('play').onclick=()=>{if(paused&&duration&&local>=duration)local=0;pause(!paused)};
  el('take').oninput=e=>{
   if(!duration)return;
   pause(true);advance=false;local=Number(e.target.value);update(0);redraw();
  };
  el('step').onclick=step;
  el('rate').onclick=()=>{
   rate=rate===.25?1:rate/2;
   el('rate').textContent=rate+'×';
   el('rate').setAttribute('aria-label','当前 '+rate+' 倍速，点击切换');
  };
  document.addEventListener('pointerdown',()=>{tabbing=false},true);
  el('people').onclick=()=>{if(!selected.playable)choose(players[0].key)};
  el('support').onclick=()=>{if(selected.playable)choose(roster.find(c=>!c.playable).key)};
  document.addEventListener('keydown',e=>{
   if(e.altKey||e.ctrlKey||e.metaKey||el('notices').open||e.target===el('take'))return;
   if(e.key==='ArrowRight'||e.key==='ArrowLeft'){offset(e.key==='ArrowRight'?1:-1);e.preventDefault()}
   if(e.code==='Tab')tabbing=true;
   if(e.code==='Period'){e.preventDefault();step()}
   if(e.code==='Space'&&!(tabbing&&e.target.matches('button'))){
    e.preventDefault();
    if(!e.repeat)el('play').click();
   }
  });
  document.addEventListener('visibilitychange',()=>{previous=0;redraw()});
  new ResizeObserver(resize).observe(view);resize();
 }
 async function start(){
  el('creditsBtn').onclick=()=>{
   el('attribution').textContent=el('credits').textContent;el('notices').showModal();
  };
  el('dismiss').onclick=()=>el('notices').close();
  const take=id=>{const m=el(id),v=m.textContent;m.remove();return v};
  CampusCast.receive(take('cast'),{gentian:take('gentian'),reen:take('reen')});
  Midolan.receive(take('guest'));
  Glm.receive(take('glm'));
  if(!(await Promise.all([CampusCast.load(),Midolan.load(),Glm.load()])).every(Boolean))throw Error('Models');
  st=portraitStudio();view.append(st.r.domElement);
  controls();choose(first.key);pause(paused);
  el('busy').hidden=true;
 }
 const ready=start().catch(e=>{
  console.error(e);
  el('busy').hidden=false;
  el('busy').textContent='模型载入失败。请把完整 HTML 保存到电脑，用新版 Chrome 或 Edge 打开，并启用硬件加速。';
  throw e;
 });
 return {ready,choose,go,pause,step,orbit,scale};
})();
