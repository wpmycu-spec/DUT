// Camera bookmarks are ordinary, walkable places. No panorama replaces
// the live scene. The return point only lives in this tab and is never
// exported as part of the student's profile or sent to other players.
const scenicWalk=(()=>{
 let home=null,frame=null,etchings,seasonFilter='all';
 const lake=SCENIC_VIEWS.find(row=>row.id==='lake');
 // The map identifies a place even after zooming out of its exact lens.
 function atLakeView({x,z}){return dist2(x,z,lake.camera[0],lake.camera[2])<.18}
 // Small engravings on the eight swatches, drawn in the ink of each card.
 function drawing(index){
  if(etchings)return etchings[index];
  const rays=(path,n)=>Array.from({length:n},(_,j)=>
   '<path transform="rotate('+j*360/n+')" d="'+path+'"/>').join('');
  const blossom=(x,y,scale)=>`<g transform="translate(${x} ${y}) scale(${scale})"><circle r="1.7"/>${rays('M-1 -2Q-9 -10 -3 -15L0 -13L3 -15Q9 -10 1 -2',5)}</g>`;
  const motif=[
   '<path d="M105 97Q72 78 61 53L45 35M82 80Q82 54 93 33M72 71L43 62"/>'+blossom(39,31,1.23)+blossom(90,28,.68)+blossom(42,61,.64),
   '<path d="M63 70C55 60 46 51 62 24C78 51 70 63 63 70ZM55 66C38 62 33 48 33 32Q46 35 53 45M70 66Q91 61 92 32Q77 36 73 45M45 59L20 50Q29 78 63 70Q97 78 106 50L82 59M27 79H69M79 79H100M43 86H88"/>',
   '<path d="M89 96Q70 79 69 65Q39 72 18 43Q32 13 60 10L62 36L67 11Q96 13 111 35Q96 60 69 65M69 65Q50 60 26 34M69 65L40 21M69 65L52 14M69 65Q69 47 78 15M69 65L94 20M69 65Q87 53 104 30"/>',
   '<g transform="translate(68 47) rotate(14)">'+rays('M0 0V-41M-9 -33L0 -25L9 -33M-14 -24L0 -12L14 -24M-6 -3L0 -8L6 -3',6)+'</g>',
   '<circle cx="71" cy="46" r="19"/><g transform="translate(71 46)">'+rays('M0 -27V-38',12)+'</g>',
   '<path d="M20 67Q44 61 62 65T118 62M23 77H70M75 77H97M40 84H83M40 57A28 28 0 0 1 96 57ZM33 49H107M30 41H110M17 28H42M22 21H55"/>',
   '<path d="M14 74H115M22 67V42H42V31H53V23H84V31H95V42H110V67ZM52 67V46H85V67M47 46H90M57 50V64M64 50V64M72 50V64M80 50V64M28 49H36M28 55H36M99 49H105M99 55H105M19 35Q30 24 40 31M84 12L86 16L90 18L86 20L84 24L82 20L78 18L82 16Z"/>',
   '<path d="M77 15A30 30 0 1 0 104 57A32 32 0 0 1 77 15ZM95 19L97 27L105 29L97 31L95 39L93 31L85 29L93 27ZM35 12L36 18L42 19L36 21L35 27L33 21L27 19L33 18ZM23 54L24 59L29 60L24 61L23 66L22 61L17 60L22 59Z"/>'
  ];
  etchings=motif.map(paths=>'<svg class="sky-etching" viewBox="0 0 120 100" aria-hidden="true" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.6">'+paths+'</svg>');
  return etchings[index]
 }
 function cards(coverOnly=false){
  const list=coverOnly?WINTER_VIEWS.map(v=>SCENIC_VIEWS.find(s=>s.id===v.id)):SCENIC_VIEWS;
  const current=coverOnly?null:viewpoint();
  return '<div class="view-cards">'+list.map((s,i)=>{
   const light=schoolLight[s.slot]?.label||periods[s.time];
   const title=esc(s.title),when=seasons[s.season]+' · '+light,tip=esc(s.tip);
   const mark=s.walk?Math.floor(s.second/60).toString().padStart(2,'0')+':'+String(s.second%60).padStart(2,'0'):'';
   const here=current===s;
   const image=`<img decoding="async" width="640" height="360" alt="" data-view="${s.id}">`;
   const copy=coverOnly?image+`<span class="view-legend"><strong>${title}</strong><small>${when}</small></span><span class="view-arrow">${ico('arrow',17)}</span>`:
    `<span class="atlas-photo">${image}</span>
     <span class="atlas-copy"><span class="atlas-title"><strong>${title}</strong>${ico(here?'pin':'arrow',16)}</span>
     <small><span>${s.walk?'漫步 '+mark:String(i+1).padStart(2,'0')}</span>${when}</small>
     <span class="atlas-tip">${tip}</span></span>`;
   return `<button class="view-card" data-act="scenicGo" data-val="${s.id}" data-season="${s.season}"${s.walk?' data-stop="'+s.walk+'"':''}
    ${here?'aria-current="location" title="当前机位，点此恢复构图"':''}
    aria-label="${here?'重新取景，':'前往'}${title}，${when}${coverOnly?'':'。'+tip}">${copy}</button>`
  }).join('')+'</div>'
 }
 // Avoid copying the embedded WebPs into a large HTML string on each visit.
 // Filtering leaves the same decoded images, buttons and keyboard focus in place.
 function mount(page){
  for(const img of page.querySelectorAll('img[data-view]')){
   const shot=SCENIC_VIEWS.find(s=>s.id===img.dataset.view);
   if(shot)img.src=shot.image
  }
  if(seasonFilter!=='all'&&page.classList.contains('sheet-scenery'))filter(seasonFilter)
 }
 function filter(value){
  const page=dom('page');
  const choices=page.querySelectorAll('[data-act=scenicFilter]');
  if(!Array.from(choices).some(b=>b.dataset.val===value))return;
  seasonFilter=value;
  for(const b of choices)b.setAttribute('aria-pressed',String(b.dataset.val===value));
  let count=0;
  for(const card of page.querySelectorAll('.view-card')){
   card.hidden=value==='walk'?!card.dataset.stop:value!=='all'&&card.dataset.season!==value;
   if(!card.hidden)count++
  }
  page.querySelector('.atlas-total').textContent=count+' 个机位';
  page.querySelector('.atlas-intro').textContent=value==='walk'?
    '按实拍顺序，从主楼广场走到二馆。卡片上的时间对应原片，点照片可直接入景。':
    '点照片前往机位，季节和天色随之切换。'
 }
 function link(){
  return home?btn('scenicBack','返回原处','back','minor small'):''
 }
 function preview(){
  return '<div class="spread view-heading"><h3>走进封面</h3><p>点照片，回到初雪那天。</p></div>'+cards(true)
 }
 function page(){
  const choices=['全部',...seasons].map((label,i)=>
   `<button data-act="scenicFilter" data-val="${i?i-1:'all'}" aria-pressed="${!i}">${label}</button>`).join('')+
   '<button class="atlas-walk" data-act="scenicFilter" data-val="walk" aria-pressed="false">实景漫步</button>';
  return '<header class="atlas-head"><h2>取景地图鉴</h2><div class="atlas-tools">'+
   link()+framingUI.link(true)+btn('weather','四季与光线','dusk','atlas-light')+'</div></header>'+
   '<p class="atlas-intro">点照片前往机位，季节和天色随之切换。</p>'+
   '<div class="atlas-bar"><div role="group" aria-label="按季节或漫步路线筛选">'+choices+'</div>'+
   '<span class="atlas-total" role="status">'+SCENIC_VIEWS.length+' 个机位</span></div>'+cards()+
   '<p class="view-caption">'+(touched?'横握手机，点「拍照」。切换到「3∶4」可拍竖幅。':'按 '+esc(keyName('P'))+' 拍照，可选「封面」或「原片」。')+'走动后恢复常用视角。</p>'
 }
 function prepare(){
  resetActivity();closePage();hideChat();clearRoute();
  indoor='';roomOrigin='';outdoorEntry=null;
  dom('tutorial').hidden=true;
  frame=null
 }
 // Keep a landscape's off-centre subject inside the frame on a tablet.
 // Blend the two sight lines in world space, so even a view across north
 // cannot swing through the opposite direction while the window is resized.
 function composition(view,aspect){
  const [,y,,tx,ty,tz,fov]=view.camera;
  const portrait=view.target;
  const w=sat((aspect-.82)/(16/9-.82));
  const dx=mix(portrait[0],tx,w)-walker.x,dz=mix(portrait[2],tz,w)-walker.z;
  const dh=mix(portrait[1],ty,w)-y;
  // The lake is also the loading photograph. Its 16:9 cover fills the
  // height of a landscape tablet and the width of a wide phone. Match
  // that scale through the dissolve while keeping the bridge in view.
  let lens=mix(view.vertical,fov,view===lake?sat((aspect-.82)/.28):w);
  if(view===lake&&aspect>16/9)
   lens=max(22,2*Math.atan(Math.tan(fov*PI/360)*16/9/aspect)*180/PI);
  // Tall phones would crop the two sides of the 9:16 shot. Keep its
  // horizontal coverage and allow extra sky and ground instead.
  if(aspect<9/16)
   lens=min(92,2*Math.atan(Math.tan(lens*PI/360)*9/16/max(.36,aspect))*180/PI);
  return {yaw:atan2(dx,-dz),pitch:atan2(dh,hypot(dx,dz)),fov:lens}
 }
 function frameAt(view,aspect){
  const {yaw,pitch,fov}=composition(view,aspect);
  walker.yaw=yaw;walker.facing=PI-yaw;walker.pitch=pitch;fovBase=fov;
  frame={x:walker.x,z:walker.z,view,aspect,yaw,pitch,fov}
 }
 function viewpoint(){
  return frame&&!frame.moving&&!walker.third&&!walker.fly&&!walker.bike&&!indoor&&
   dist2(walker.x,walker.z,frame.x,frame.z)<.18?frame.view:null
 }
 function composed(){
  return !frame.manual&&abs(frame.yaw-walker.yaw)<=.0001&&abs(frame.pitch-walker.pitch)<=.0001
 }
 function framedLens(aspect){
  if(!viewpoint()||!composed()||abs(fovBase-frame.fov)>.001)return null;
  return composition(frame.view,aspect)
 }
 // A wheel adjustment is local to this shot. Walking away should still
 // release the narrow lens, and a resize must not undo manual framing.
 function zoom(delta){
  const here=viewpoint();
  // A wheel event during the first strides must not cancel the handoff
  // below walking range. Ease into the requested lens without a snap.
  if(!here&&frame&&(fovBase<41||frame.walkLens!==undefined)){
   frame.walkLens=clamp((frame.walkLens??fovBase)+delta,41,92);
   return
  }
  const lens=clamp(fovBase+delta,here?22:41,92);
  if(lens===fovBase)return;
  if(here){frame.manual=true;frame.fov=lens}
  fovBase=lens
 }
 // Save only the current position's lens. The return link and its sky
 // stay local to the excursion. Recompose untouched shots on a new screen.
 function remember(spot){
  const view=viewpoint();
  if(!view||abs(fovBase-frame.fov)>.001)return;
  spot.view=view.id;
  if(!composed())spot.lens=fovBase
 }
 function resume(spot){
  if(!spot?.view)return;
  const view=SCENIC_VIEWS.find(v=>v.id===spot.view);
  if(!view||dist2(walker.x,walker.z,view.camera[0],view.camera[2])>=.18)return;
  const aspect=innerWidth/max(1,innerHeight);
  walker.third=false;
  if(Number.isFinite(spot.lens)){
   fovBase=spot.lens;
   frame={x:walker.x,z:walker.z,view,aspect,manual:true,fov:fovBase}
  }else frameAt(view,aspect)
 }
 function standAt(view){
  const [x,,z]=view.camera;
  placeWalker(x,z);walker.third=false;
  frameAt(view,innerWidth/max(1,innerHeight))
 }
 // Use the album's exact red-bridge composition, including portrait framing.
 // Do not run a teleport, change the clock or save a temporary gate position.
 function landAtLake(previous){
  if(previous&&!atLakeView(previous))
   home={...previous,third:profile.third,shared:campusWeather.shared,season,period,sunSlot,fov:profile.fov,...campusWeather.capture()};
  standAt(lake)
 }
 function go(id,keepLight=false){
  const view=SCENIC_VIEWS.find(row=>row.id===id);
  if(!view||activeScene!=='walk')return;
  // The weather and photo quests can pick a card outside the last filter.
  if(seasonFilter!=='all'&&!(seasonFilter==='walk'&&view.walk))seasonFilter=String(view.season);
  // Capture the player's sky and pose after releasing any event override.
  modulesUI.events?.cancel?.('travel');
  // Recentring at the current stop needs no return link. Choosing a
  // different sky at that same spot still needs an undo for the weather.
  if(!home&&(!keepLight||viewpoint()!==view)){
   home={...outsidePose(),shared:campusWeather.shared,season,period,sunSlot,fov:frame?.moving?profile.fov:fovBase,...campusWeather.capture()};
   remember(home)
  }
  prepare();
  if(!keepLight){campusWeather.preview();modulesUI.day.manualTime();season=view.season;setLighting(view.time,view.slot||0);campusWeather.restore()}
  standAt(view);
  if(id==='lake')visitStop('lake',true);
  onTravel(view.title);queueDraw();saveProgress()
 }
 function back(){
  if(!home)return;
  modulesUI.events?.cancel?.('travel');
  const s=home;home=null;prepare();
  if(campusWeather.shared)campusWeather.resume();
  else if(!s.shared){season=s.season;setLighting(s.period,s.sunSlot);campusWeather.restore(s)}
  placeWalker(s.x,s.z,s.yaw,s.pitch,s.floor);walker.third=s.third;fovBase=s.fov;
  resume(s);
  onTravel(locateName(walker.x,walker.z));queueDraw();saveProgress()
 }
 function step(dt){
  if(!frame)return;
  // Once a player edits the preference or travels elsewhere the normal camera
  // owns the lens again. Do not write a postcard FOV into their preferences.
  if(abs(fovBase-frame.fov)>.001){frame=null;return}
  if(viewpoint()){
   const aspect=innerWidth/max(1,innerHeight);
   if(abs(aspect-frame.aspect)>.001&&composed())
    frameAt(frame.view,aspect);
   return
  }
  frame.moving=true;
  // While the scenic camera is active the walking camera uses the lens
  // directly. Ease all the way to the effective touch lens before handing
  // back the saved base setting, or a narrow window widens in one frame.
  const base=frame.walkLens??profile.fov,target=touchLens(base);
  fovBase=frame.fov=mix(fovBase,target,reduceMotion()?1:1-exp(-dt*4.8));
  if(abs(fovBase-target)<.08){fovBase=base;frame=null}
 }
 return {go,landAtLake,atLakeView,back,link,step,viewpoint,framedLens,zoom,remember,resume,preview,page,drawing,mount,filter,clear(){home=frame=null;seasonFilter='all'},get active(){return !!frame}}
})();
