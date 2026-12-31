// A small, offline turntable using the game's own avatar renderer and IK.
async function turntable(){
 const T=THREE,get=id=>document.getElementById(id),canvas=get('portrait');
 const model=get('model');
 Xiyu.receive(model.textContent);model.remove();
 if(!await Xiyu.load())throw Error('无法解压模型，请用新版浏览器打开。');
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
 const world=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.05,19);
 const avatar=buildAvatars({floor:()=>0},null,true);
 const actor={id:'self',x:0,y:0,z:0,yaw:0,xiyu:true,look:11393,action:'idle'};
 const key=new T.DirectionalLight(0xfff4df,1.72),edge=new T.DirectionalLight(0xc9dcff,1.32);
 key.position.set(-2,3,2);edge.position.set(1,2,-3);
 world.add(avatar.root,key,edge,new T.HemisphereLight(0xfff7ef,0xf2dede,1.64));
 const seat=new T.Group();
 function wood(radius,base,y,h,ink){
  const part=new T.Mesh(new T.CylinderGeometry(radius,base,h,48),new T.MeshStandardMaterial({color:ink,roughness:.75}));
  part.position.y=y;seat.add(part);
 }
 wood(.142,.143,.382,.071,0x387178);wood(.144,.144,.341,.016,0xc59753);
 wood(.14,.132,.173,.32,0x1a4151);wood(.133,.144,.014,.028,0xcca464);
 world.add(seat);
 const target=new T.Vector3();
 const clamp=(a,lo,hi)=>Math.min(hi,Math.max(lo,a));
 let aspect=1,angle=.34,tilt=.035,zoom=1,drag,framing='all';
 let paused=matchMedia('(prefers-reduced-motion: reduce)').matches,spin=false;
 let needsPose=true,t=1.1,previous=0,dirty=true;
 function size(){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  aspect=w/h;renderer.setPixelRatio(Math.min(2,2300/w,Math.max(1.25,devicePixelRatio)));
  renderer.setSize(w,h,false);dirty=true;
 }
 function mark(id,key,value){
  for(const button of get(id).children)button.setAttribute('aria-pressed',String(button.dataset[key]===value));
 }
 function autoplay(on){
  spin=on;get('orbit').setAttribute('aria-pressed',String(on));
 }
 function pause(on){
  paused=on;
  const b=get('playback');b.setAttribute('aria-pressed',String(on));
  b.querySelector('use').setAttribute('href',on?'#play':'#pause');
  b.querySelector('span').textContent=on?'播放':'暂停';
 }
 function frame(next){
  framing=next;zoom=1;tilt=next==='side'?0:.035;
  angle=next==='side'?Math.PI/2:next==='face'?.195:actor.action==='bike'?1.02:.34;
  mark('framing','frame',framing);autoplay(false);needsPose=dirty=true;
 }
 function action(name){
  actor.action=name;mark('poses','pose',name);
  frame('all');needsPose=true;
  if(name==='sit')angle=.87;
  if(name==='run'||name==='walk')angle=.78;
 }
 get('poses').onclick=e=>{const name=e.target.closest('button')?.dataset.pose;if(name)action(name)};
 get('framing').onclick=e=>{const aim=e.target.closest('button')?.dataset.frame;if(aim)frame(aim)};
 get('reset').onclick=()=>{action('idle');t=1.1};
 get('orbit').onclick=()=>autoplay(!spin);
 get('playback').onclick=()=>pause(!paused);
 canvas.onpointerdown=e=>{
  if(!e.isPrimary)return;
  autoplay(false);canvas.setPointerCapture(e.pointerId);
  drag=[e.clientX,e.clientY,angle,tilt];
 };
 canvas.onpointermove=e=>{
  if(!drag||!e.isPrimary)return;
  angle=drag[2]+(drag[0]-e.clientX)*.009;
  tilt=clamp(drag[3]+(e.clientY-drag[1])*.003,-.13,.47);dirty=true;
 };
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>drag=null;
 canvas.onwheel=e=>{
  e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.0011),.8,framing==='all'?3.25:1.32);dirty=true;
 };
 window.addEventListener('keydown',e=>{
  if(e.target.tagName==='BUTTON'&&e.key===' ')return;
  if(e.key===' ')pause(!paused);
  else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   angle+=(e.key==='ArrowRight'?1:-1)*.17;autoplay(false);dirty=true;
  }else if(e.key==='Home')frame('all');
  else return;
  e.preventDefault();
 });
 function move(dt){
  t+=dt;
  const speed={walk:1.25,run:3.25,bike:3.55}[actor.action]||0;
  actor.z+=dt*speed;actor.inspectFace=framing==='side'||framing==='face';
  avatar.update([actor],t,dt);
 }
 function draw(){
  const bike=actor.action==='bike',sitting=actor.action==='sit',wave=actor.action==='wave';
  seat.visible=sitting;seat.position.set(0,0,actor.z+.02);
  const face=framing==='face'||framing==='side',half=framing==='half',top=avatar.top('self');
  const range=(face?Math.max(.64,1.024/aspect):half?1.034:wave?2.231:bike?2.183:1.975)/zoom;
  const aimY=face?top-.248:half?top-.417:Math.max(.79,range/2*.806);
  const z=bike?.157:sitting?.071:0;
  target.set(0,framing==='all'?aimY+clamp((zoom-1)*.43,0,.6):aimY,actor.z+z);
  const reach=Math.cos(tilt)*5;
  camera.position.set(Math.sin(angle)*reach,5*Math.sin(tilt),Math.cos(angle)*reach).add(target);
  camera.lookAt(target);
  const centre=face?.613:.65;
  camera.left=-centre*range*aspect;camera.right=(1-centre)*range*aspect;
  camera.top=range*.5;camera.bottom=-range*.5;camera.updateProjectionMatrix();
  renderer.render(world,camera);
  document.querySelector('.hint').hidden=face;
  get('ground').style.opacity=framing==='all'&&Math.abs(zoom-1)<.05?'1':'0';
 }
 function animate(ms){
  const dt=Math.min(.066,(ms-previous)/1000);
  if(dt<.014){requestAnimationFrame(animate);return}
  previous=ms;
  if(spin){angle+=dt*.53;dirty=true}
  if(needsPose||!paused){
   if(needsPose)for(let i=0;i<16;i++)move(.026);
   else move(dt);
   needsPose=false;dirty=true;
  }
  if(dirty){draw();dirty=false}
  requestAnimationFrame(animate);
 }
 new ResizeObserver(size).observe(canvas);
 size();pause(paused);frame('all');action('idle');animate(performance.now());
 get('loading').hidden=true;
}
turntable().catch(error=>{
 document.getElementById('loading').textContent='载入失败，请确认浏览器支持 WebGL 和 gzip 解压。';
 console.error(error);
});
