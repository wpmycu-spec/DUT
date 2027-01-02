
document.body.insertAdjacentHTML('beforeend',`<style>
body.riding #tips{display:none}
body.riding #foot{left:16px;bottom:15px;transform:none}
body.riding #foot #hint{font-size:12px;padding:9px 13px;background:#143d49cc;color:#fff7e8;border:1px solid #fff5}
body.riding #center{display:none}
@media(max-width:760px),(pointer:coarse){body.riding #foot{left:auto;right:13px;bottom:45px}body.riding #foot #hint{font-size:0}body.riding #foot #hint:after{content:'下车';font-size:14px}}

*{box-sizing:border-box}body{font:14px "Microsoft YaHei",system-ui;color:white;background:#234553;overflow:hidden;user-select:none}button,select{border:1px solid #fff5;border-radius:12px;color:white;background:#163c47d9;padding:11px 14px;font:inherit;cursor:pointer}button:hover{background:#255c60}option{background:#153744}#bar{z-index:2;position:fixed;top:17px;left:17px;display:flex;flex-wrap:wrap;align-items:center;gap:6px;max-width:96%}#foot{position:fixed;bottom:18px;left:50%;transform:translateX(-50%);text-align:center;max-width:92vw;width:max-content}#tips{background:#142933bd;border-radius:24px;padding:11px 25px;font-size:13px;letter-spacing:.03em}#hint{background:#fff2ca;color:#213e41;font-weight:700;margin:6px;border-radius:20px}#view{cursor:grab;touch-action:none}#view:active{cursor:grabbing}#cover{position:fixed;inset:0;color:#fff;background:radial-gradient(circle at 65% 0,#467486,#112e43);display:grid;place-content:center;text-align:center;letter-spacing:.24em}#cover h1{font:44px "STKaiti",KaiTi;letter-spacing:.22em;margin-bottom:20px}#brand{font:bold 22px 'STKaiti',serif;letter-spacing:.15em;text-shadow:0 2px 6px #123;margin:0 9px}#location{position:fixed;bottom:85px;right:24px;font-weight:700;text-shadow:0 1px 7px #000}#center{position:fixed;top:50%;left:50%;border:1px solid white;box-shadow:0 0 4px #0007;width:5px;height:5px;border-radius:50%;pointer-events:none}#flash{display:none;position:fixed;inset:0;background:white;pointer-events:none}#walk{position:fixed;display:none;left:25px;bottom:90px;touch-action:none} .fps #view,.freelook #view{cursor:crosshair}@media(max-width:760px),(pointer:coarse){#bar{left:10px;top:12px;gap:4px}#jumpTo{max-width:186px}#brand{display:none}#tips{display:none}#location{bottom:24px}#walk{bottom:22px;border-radius:30px;padding:16px}#foot{bottom:90px}#walk{display:block}#tips{font-size:11px}button,select{font-size:12px;padding:6px}}
</style><div id="bar"><b id="brand">云游大工</b><button id="trySound">开启声音</button><select id="jumpTo" aria-label="地点"></select><button id="cycle">B · 骑车</button><button id="angle">V · 第三人称</button><button id="light">晴昼</button><button id="spring">春日</button><button id="catsBtn">找猫猫</button><button id="photo">拍照</button><button id="flyBtn">F · 飞行</button><button id="home" hidden>回到校园</button></div><div id="location"></div><div id="center"></div><button id="walk">按住前进</button><div id="foot"><button id="hint" hidden></button><div id="tips">WASD 移动　点击画面进入 FPS　Esc 释放鼠标　按住 Shift 冲刺　E 互动　滚轮变焦　H 隐藏界面</div></div><div id="cover" style="z-index:3"><h1>云游大工</h1><p id="now">凌水校区 · 自由漫游试玩</p></div><div id="flash"></div>`);
let tp={x:0,z:0,y:0,yaw:0,pitch:0},before=null,closeMode='',viewI=0,catI=-1,pressed={},running=false,mouse=null,fly=false,third=false,bike=false,hintFn=null,ld=0;
const opt=dom('jumpTo'),amb=createAmbience(),streetStudent=CampusCast.get('qinghe');
let audible=false,flyReady=false,blockedUntil=0;
dom('flyBtn').insertAdjacentHTML('afterend','<button id="rise" hidden>↑ 起飞</button><button id="lower" hidden>↓ 下降</button>');
function tryTakeoff(direct=false){
 if(indoor||fly||(!direct&&!flyReady))return;
 if(!canTakeOff(tp)){blockedUntil=elapsed+2;tryHints();return}
 if(bike){bike=false;useCycle(null)}
 blockedUntil=0;
 closeMode='';flyReady=false;fly=true;tp.floor=floorAt(tp.x,tp.z,tp.y);
 startLift(tp,direct);
 setControls();tryHints()
}
for(const [id,key] of [['rise','Space'],['lower','KeyC']]){
 const btn=dom(id);btn.style.touchAction='none';
 btn.onpointerdown=e=>{
  e.preventDefault();btn.setPointerCapture(e.pointerId);
  if(key==='Space')tryTakeoff();
  pressed[key]=true
 };
 btn.onpointerup=btn.onpointercancel=btn.onlostpointercapture=()=>pressed[key]=false;
 if(key==='Space')btn.onclick=()=>tryTakeoff()
}
dom('trySound').onclick=()=>{audible=amb.enable(!audible);dom('trySound').textContent=audible?'静音':'开启声音';if(audible)amb.play('pop')};
function updateMenu(){opt.innerHTML='<option value="">地图直达 · 选个地方</option>'+STOPS.map(t=>'<option value="'+t.id+'">'+t.name+'</option>').join('')+Object.keys(rooms).map(r=>'<option value="@'+r+'">室内 · '+roomNames[r]+'</option>').join('')}
function goPoint(x,z,yaw,pitch=.03,fromY=Infinity){
 blockedUntil=0;if(activeCycle)useCycle(null);
 bike=flyReady=fly=false;[tp.x,tp.z]=findFree(x,z,.36,175,fromY);
 tp.y=tp.floor=floorAt(tp.x,tp.z,fromY);tp.yaw=yaw;tp.pitch=pitch;
 closeMode='';cats.focus(-1);fovBase=61;dom('home').hidden=!indoor;setControls();shadowPreset=-1
}
function hop(id){closeMode='';if(id[0]==='@'){if(!indoor)before={...tp};indoor=id.slice(1);let a=rooms[indoor];goPoint(a.x,a.z,0,-.025);third=false;bike=false}else{indoor='';let t=stop(id);goPoint(t.x,t.z,atan2(t.tx-t.x,t.z-t.tz),t.pitch)}setControls();opt.value='';opt.blur()}
function resumeTry(){if(closeMode){cats.focus(-1);closeMode='';dom('home').textContent='回到校园';dom('home').hidden=!indoor;return}if(indoor&&before){indoor='';goPoint(before.x,before.z,before.yaw,before.pitch)}}
function setControls(){
 document.body.classList.toggle('riding',bike);dom('cycle').textContent=bike?'B · 下车':'B · 骑车';
 dom('walk').textContent=bike?'按住骑行':'按住前进';dom('angle').textContent=third?'V · 第一人称':'V · 第三人称';
 dom('flyBtn').textContent=fly?'F · 落地':flyReady?'取消待飞':'F · 飞行';
 dom('rise').hidden=dom('lower').hidden=!(flyReady||fly);dom('rise').textContent=fly?'↑ 上升':'↑ 起飞';
}
function cameraTry(){
 if(closeMode==='wed'){let v=wedding.views[viewI];gaze(...v.eye,...v.look,v.fov);return}
 if(closeMode==='kitty'){let [x,z]=cats.loc(catI),y=floorAt(x,z);gaze(x+.05,y+.39,z+1.2,x,y+.258,z,34);return}
 const rise=fly?smooth(tp.launch):0;
 let {x,z,y,pitch,yaw}=tp,fx=sin(yaw),fz=-cos(yaw),d=third?(indoor?2.12:mix(4.2,4.93,rise)):0;
 for(let i=.4;i<d;i+=.22){
  const a=x-fx*i,b=z-fz*i;
  if(fly?flightFloor(a,b,.17)>y+.9:!passable(a,b,.17,y)){d=max(0,i-.22);break}
 }
 let e=y+(bike?1.64:1.65);
 if(d<.83)gaze(x,e,z,x+fx,e+Math.tan(pitch),z+fz,fovBase);
 else{
  let a=clamp(pitch-mix(.345,.14,rise),-1.32,.165),arm=d*cos(a);
  let py=y+1.1-d*sin(a),px=x-fx*arm,pz=z-fz*arm;
  py=clamp(py,floorAt(px,pz,y)+.32,indoor?(rooms[indoor].ceiling?.(px,pz)??y+2.75):Infinity);
  gaze(px,py,pz,x,y+1.1,z+0.001,clamp(fovBase,49,85))
 }
 return d>=.83
}
function tryStep(ts){
 let t=ts*.001,dt=clamp(t-(tryStep.last||t),.001,.155);tryStep.last=t;elapsed+=dt;
 const k=(...a)=>+a.some(m=>pressed[m]);
 let u=k('KeyW','ArrowUp')-k('KeyS','ArrowDown'),v=k('KeyD')-k('KeyA');
 if(bike){tp.yaw+=v*dt*1.95;v=0;if(k('Space'))u=0}
 let moving=u||v;tp.yaw+=2*dt*(k('ArrowRight')-k('ArrowLeft'));
 if(moving&&closeMode)resumeTry();
 const fast=k('ShiftLeft','ShiftRight');
 let mult=dt*(fly?airSpeed(tp,fast):bike?ridingSpeed(tp,fast,u<0):walkingSpeed(indoor,fast,undefined,k('KeyQ')))/max(1,hypot(u,v));
 let dx=(u*sin(tp.yaw)+v*cos(tp.yaw))*mult,dz=(v*sin(tp.yaw)-u*cos(tp.yaw))*mult;
 if(fly)flyStep(tp,dx,dz,dt,k('Space','PageUp')-k('KeyC','KeyQ','PageDown'),fast);
 else{
  let n=max(1,Math.ceil(hypot(dx,dz)/.132));
  for(let i=0;i<n;i++)for(let [a,b] of [[dx/n,0],[0,dz/n]]){if(!a&&!b)continue;let nx=tp.x+a,nz=tp.z+b;if(indoor&&(abs(nx-rooms[indoor].x)>16||abs(nz)>15))continue;if(passable(nx,nz,.294,tp.y)&&floorAt(nx,nz,tp.y)-floorAt(tp.x,tp.z,tp.y)<.29){tp.x=nx;tp.z=nz}}
  tp.y=mix(tp.y,floorAt(tp.x,tp.z,tp.y),1-exp(-dt*24));
 }
 const visible=cameraTry();
 if((t-(tryStep.up||0))>.13){tryStep.up=t;tryHints()}
 avatars.update(visible?[{x:tp.x,y:tp.y,z:tp.z,character:streetStudent.key,look:streetStudent.look,color:streetStudent.color,yaw:PI-tp.yaw,id:'me',flying:fly,action:bike?'bike':moving&&!fly?'run':'idle'}]:[],elapsed,dt);
 const grip=avatars.handlebar;
 if(grip){grip.visible=bike&&!third&&!fly&&!closeMode;if(grip.visible){grip.position.copy(camera.position);grip.quaternion.copy(camera.quaternion);grip.rotateX(-clamp(tp.pitch,-.39,.44)*.51)}}
 if(audible)amb.update({x:tp.x,z:tp.z,fountainClock:elapsed,altitude:fly?tp.y-tp.floor:0,speed:moving?bike?7:3.8:0,night,indoor,ride:false,season,bike,standing:!fly}); actualRender(dt);requestAnimationFrame(tryStep)
}
function tryHints(){
 if(closeMode&&fps.active())fps.release();
 let {x,z}=tp,nearest=Infinity,tag='';
 hintFn=null;
 function offer(label,fn,d=0){if(d<nearest){tag=label;hintFn=fn;nearest=d}}
 if(closeMode==='wed')offer('E · 换个姿势　　Esc 返回',()=>{viewI=(viewI+1)%3;wedding.pose(viewI)});
 else if(closeMode==='kitty')offer('E · 摸摸它　　Esc 返回',()=>{cats.pet(catI);if(audible)amb.play('pet')});
 else if(!fly){
  const cycle=!indoor&&!bike&&nearbyCycle(tp,3.9);
  if(cycle)offer('E · '+cyclePrompt(cycle),()=>dom('cycle').click(),.056);
  if(bike)offer('E · 下车　空格刹车　G 响铃',()=>dom('cycle').click(),.01);
  for(let it of interacts){let d=hypot(it.x-x,it.z-z);if(d<it.r)offer('E · '+it.label,()=>it.id==='exit'?resumeTry():hop('@'+it.id),d)}
  if(hypot(x-wedding.x,z-wedding.z)<10)offer('E · 帮新人拍照',()=>{closeMode='wed';dom('home').textContent='返回';dom('home').hidden=false},.07);
  catSpots.forEach((c,i)=>{let [a,b]=cats.loc(i),d=hypot(x-a,z-b);if(d<3.6)offer('E · 摸摸'+c.name,()=>{catI=i;cats.focus(i);cats.pet(i);if(audible)amb.play('meow');closeMode='kitty';dom('home').textContent='返回';dom('home').hidden=false},d)});
  if(indoor==='lab'&&hypot(x-5100,z+4.4)<4.3)offer('E · 加载砝码　'+ld+' kN',()=>rooms.lab.load(ld=(ld+1)%3));
 }
 dom('hint').hidden=!tag;dom('hint').textContent=tag;
 const blocked=(flyReady||elapsed<blockedUntil)&&!canTakeOff(tp);
 const note=fly&&flightSprintNote(tp);
 dom('location').textContent=blocked?'请走到开阔处起飞':flyReady?'按 F、空格或点 ↑ 起飞':note||locateName(x,z);
 dom('tips').textContent=fly?'WASD 飞行　空格上升　C 下降　'+(note?'':'按住 Shift 冲刺　')+'F 落地'+(fps.active()?'　Esc 释放鼠标':''):
  fps.active()?'移动鼠标看四周　Esc 释放鼠标　WASD 移动　按住 Shift 冲刺　E 互动　H 隐藏界面':'WASD 移动　点击画面进入 FPS　Esc 释放鼠标　按住 Shift 冲刺　E 互动　滚轮变焦　H 隐藏界面';
}
dom('photo').title='P · 保存照片';opt.onchange=()=>opt.value&&hop(opt.value);dom('cycle').onclick=()=>{if(indoor){dom('location').textContent='先回室外再骑车';return}
 if(fly)goPoint(tp.x,tp.z,tp.yaw,tp.pitch,tp.y);
 flyReady=false;
 closeMode='';bike=!bike;third=bike;useCycle(bike?nearbyCycle(tp,3.9):null);if(bike&&audible)amb.play('bell');setControls();tryHints()};
dom('angle').onclick=()=>{third=!third;setControls()};
dom('flyBtn').onclick=()=>{
 if(indoor)return;
 if(fly)goPoint(tp.x,tp.z,tp.yaw,tp.pitch,tp.y);
 else{
  closeMode='';if(bike){bike=false;useCycle(null)}
  flyReady=!flyReady;setControls()
 }
 tryHints()
};
dom('light').onclick=()=>{setLighting((period+1)%4);dom('light').textContent=periods[period]};
dom('spring').onclick=()=>{season=(season+1)%4;dom('spring').textContent=seasons[season]};
dom('home').onclick=resumeTry;dom('hint').onclick=()=>hintFn?.();
dom('catsBtn').onclick=()=>{catI=(catI+1)%catSpots.length;let c=catSpots[catI];indoor='';goPoint(c.x,c.z+2.25,0,-.47);third=false;bike=false;setControls()};
dom('photo').onclick=()=>{cameraTry();actualRender(.016,true);let a=document.createElement('a');a.download='云游大工-'+locateName(tp.x,tp.z)+'.png';a.href=screenCanvas.toDataURL();a.click();dom('flash').style.display='block';setTimeout(()=>dom('flash').style.display='none',110)};
const fps=createMouseLook(screenCanvas,()=>running&&!closeMode,(x,y)=>{
 const gain=.0027*clamp(fovBase/61,.38,1.25);
 tp.yaw+=x*gain;tp.pitch=clamp(tp.pitch-y*gain,-1.38,1.38)
},(on,free)=>{if(running&&dom('fpsBtn')){dom('fpsBtn').textContent=on?(free?'鼠标跟随':'Esc · 释放'):'FPS 视角';tryHints()}});
const fpsBtn=document.createElement('button');fpsBtn.id='fpsBtn';fpsBtn.textContent='FPS 视角';
if(!matchMedia('(pointer:coarse)').matches)dom('bar').append(fpsBtn);
fpsBtn.onclick=()=>{if(fps.active())fps.release();else fps.acquire()};
screenCanvas.onpointerdown=e=>{if(e.pointerType==='mouse')return;mouse=e;screenCanvas.setPointerCapture(e.pointerId)};screenCanvas.onpointerup=screenCanvas.onpointercancel=()=>mouse=null;
screenCanvas.onpointermove=e=>{if(mouse){tp.yaw-=(e.clientX-mouse.clientX)*.004;tp.pitch=clamp(tp.pitch+(e.clientY-mouse.clientY)*.003,-1.28,1.31);mouse=e}};
screenCanvas.onwheel=e=>{fovBase=clamp(fovBase+e.deltaY*.036,26,93)};
dom('walk').onpointerdown=e=>{dom('walk').setPointerCapture(e.pointerId);pressed.KeyW=true};dom('walk').onpointerup=dom('walk').onpointercancel=()=>pressed.KeyW=false;
window.onkeydown=e=>{
 if(!running||e.target===opt)return;
 const rise=e.code==='Space'||e.code==='PageUp';
 if(rise||e.code==='KeyF')e.preventDefault();
 if(e.repeat)return;
 pressed[e.code]=true;
 if(e.code==='KeyG'&&bike){if(!audible)dom('trySound').click();amb.play('bell');return}
 if(e.code==='KeyF'){if(fly)dom('flyBtn').click();else tryTakeoff(true);return}
 if(rise){tryTakeoff();return}
 if(e.code==='KeyL'){fpsBtn.click();return}
 const btn={KeyE:'hint',KeyB:'cycle',KeyV:'angle',KeyP:'photo'}[e.code];
 if(btn){dom(btn).click();e.preventDefault()}if(e.code==='Escape')resumeTry();if(e.code==='KeyH')for(let i of ['bar','foot','location','center'])dom(i).style.visibility=dom(i).style.visibility?'':'hidden'};
function releaseTryKeys(){pressed={};mouse=null}
window.onkeyup=e=>{
 // Space can also click the focused flight button on release.
 if(e.code==='Space'&&pressed.Space)e.preventDefault();
 pressed[e.code]=false
};
window.onblur=releaseTryKeys;window.onresize=()=>resize();
document.addEventListener('visibilitychange',releaseTryKeys);
async function startStreetPreview(){
 dom('now').textContent='载入校园角色';
 const node=dom('media-cast'),url=node?.textContent;
 if(!url||url.length!==Number(node.dataset.size))throw Error('校园角色文件不完整');
 const clothes=dom('media-wardrobe');
 if(!clothes?.textContent||clothes.textContent.length!==Number(clothes.dataset.size))throw Error('校园便装文件不完整');
 CampusCast.receive(url,null,clothes.textContent);
 node.remove();clothes.remove();
 if(!await CampusCast.load())throw Error('校园角色载入失败');
 await initWorld(async(p,s)=>{dom('now').textContent=s+'　'+round(p*100)+'%';await waitFrame()});
 updateMenu();season=1;dom('spring').textContent=seasons[season];hop('main');tryStep(performance.now());dom('cover').remove();running=true;window.previewReady=true
}
window.onload=()=>startStreetPreview().catch(e=>{
 dom('now').textContent='加载失败 '+e.message;window.error=e.stack;console.error(e.stack)
});

