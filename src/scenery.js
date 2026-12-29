// Camera bookmarks are ordinary, walkable places. No panorama replaces
// the live scene. The return point only lives in this tab and is never
// exported as part of the student's profile or sent to other players.
const scenicWalk=(()=>{
 let home=null,frame=null;
 // Small engravings on the eight swatches, drawn in the ink of each card.
 function drawing(index){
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
  return '<svg class="sky-etching" viewBox="0 0 120 100" aria-hidden="true" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.6">'+motif[index]+'</svg>'
 }
 function cards(coverOnly=false){
  const list=coverOnly?WINTER_VIEWS.map(v=>SCENIC_VIEWS.find(s=>s.id===v.id)):SCENIC_VIEWS;
  return '<div class="view-cards">'+list.map((s,i)=>
   `<button class="view-card" data-act="scenicGo" data-val="${s.id}" aria-label="前往${esc(s.title)}，${seasons[s.season]}${periods[s.time]}">
   <img decoding="async" alt="" src="${s.image}">
   <span class="view-no">${(i+1).toString().padStart(2,'0')}</span>
   <span class="view-legend"><strong>${esc(s.title)}</strong><small>${seasons[s.season]}　·　${periods[s.time]}</small></span>
   <span class="view-arrow">${ico('arrow',17)}</span></button>`).join('')+'</div>'
 }
 function link(){
  return home?btn('scenicBack','返回取景前的位置','back','minor small'):''
 }
 function preview(){
  return '<div class="spread view-heading"><h3>走进封面</h3>'+btn('scenery','全部取景地','arrow','hollow small')+
   '</div>'+cards(true)+'<div class="spread wrap view-after"><p>点击照片，前往同一机位并切换天色。</p>'+link()+'</div>'
 }
 function page(){
  return sectionTop('凌水校区　/　四季漫游','校园取景地',btn('weather','四季与光线','dusk','hollow small'))+
   '<div class="spread wrap view-after"><p>点照片前往同一机位，季节和天色会随之切换。走动后恢复常用视角。</p>'+link()+'</div>'+
   framingUI.link()+cards()+'<p class="muted view-caption">'+(touched?'点击拍照':'按 '+esc(keyName('P'))+' 拍照')+'，可以把眼前的校园做成封面，也能保存无字原片。</p>'
 }
 function prepare(){
  resetActivity();closePage();hideChat();clearRoute();
  indoor='';roomOrigin='';outdoorEntry=null;
  dom('tutorial').hidden=true;
  frame=null
 }
 function revised(view){return view.id==='main'||view.id==='lake'||view.id==='ling'}
 // Keep a landscape's off-centre subject inside the frame on a tablet.
 // Blend the two sight lines in world space, so even a view across north
 // cannot swing through the opposite direction while the window is resized.
 function composition(view,aspect){
  const [,y,,tx,ty,tz,fov]=view.camera;
  const portrait=view.target||[tx,ty,tz];
  const cover=view.cover&&view.target;
  const w=cover?sat((aspect-.82)/(16/9-.82)):(aspect<.92?0:1);
  const dx=mix(portrait[0],tx,w)-walker.x,dz=mix(portrait[2],tz,w)-walker.z;
  const dh=mix(portrait[1],ty,w)-y;
  let lens=mix(view.vertical||max(58,fov),fov,w);
  // Tall phones would crop the two sides of the 9:16 shot. Keep its
  // horizontal coverage and allow extra sky and ground instead.
  if(cover&&aspect<9/16)
   lens=min(92,2*Math.atan(Math.tan(lens*PI/360)*9/16/max(.36,aspect))*180/PI);
  return {yaw:atan2(dx,-dz),pitch:atan2(dh,hypot(dx,dz)),fov:lens}
 }
 function frameAt(view,aspect){
  const {yaw,pitch,fov}=composition(view,aspect);
  walker.yaw=yaw;walker.facing=PI-yaw;walker.pitch=pitch;fovBase=fov;
  frame={x:walker.x,z:walker.z,view,aspect,yaw,pitch,fov}
 }
 function framedLens(aspect){
  if(!frame||frame.moving||!frame.view.cover||!revised(frame.view)||abs(frame.yaw-walker.yaw)>.0001||
     abs(frame.pitch-walker.pitch)>.0001||abs(fovBase-frame.fov)>.001)return null;
  return composition(frame.view,aspect)
 }
 function go(id,keepLight=false){
  const view=SCENIC_VIEWS.find(row=>row.id===id);
  if(!view||activeScene!=='walk')return;
  // Capture the player's sky and pose after releasing any event override.
  modulesUI.events?.cancel?.('travel');
  if(!home)home={...outsidePose(),season,period,sunSlot,fov:fovBase,...campusWeather.capture()};
  prepare();
  if(!keepLight){modulesUI.day.manualTime();season=view.season;setLighting(view.time);campusWeather.restore()}
  if(revised(view)){
  const [x,,z]=view.camera;
  placeWalker(x,z);walker.third=false;
  frameAt(view,innerWidth/max(1,innerHeight));
  }else{
  const [x,y,z,tx,ty,tz,fov]=view.camera;
  const tall=innerWidth/innerHeight<.92;
  const aim=tall&&view.target?view.target:[tx,ty,tz];
  placeWalker(x,z);walker.third=false;
  const dx=aim[0]-walker.x,dz=aim[2]-walker.z;
  walker.yaw=atan2(dx,-dz);walker.facing=PI-walker.yaw;
  walker.pitch=atan2(aim[1]-y,hypot(dx,dz));
  fovBase=tall?(view.vertical||max(58,fov)):fov;
  frame={x:walker.x,z:walker.z,fov:fovBase,view};
  }
  onTravel(view.title);queueDraw();saveProgress()
 }
 function back(){
  if(!home)return;
  modulesUI.events?.cancel?.('travel');
  const s=home;home=null;prepare();
  season=s.season;setLighting(s.period,s.sunSlot);campusWeather.restore(s);
  placeWalker(s.x,s.z,s.yaw,s.pitch,s.floor);walker.third=s.third;fovBase=s.fov;
  onTravel(locateName(walker.x,walker.z));queueDraw();saveProgress()
 }
 function step(dt){
  if(!frame)return;
  // Once a player edits the zoom or travels elsewhere the normal camera
  // owns the lens again. Do not write a postcard FOV into their preferences.
  if(abs(fovBase-frame.fov)>.001){frame=null;return}
  if(!frame.moving&&!walker.third&&!walker.fly&&!walker.bike&&
     dist2(walker.x,walker.z,frame.x,frame.z)<.18){
   if(!revised(frame.view))return;
   const aspect=innerWidth/max(1,innerHeight);
   if(frame.view.cover&&abs(aspect-frame.aspect)>.001&&
      abs(frame.yaw-walker.yaw)<.0001&&abs(frame.pitch-walker.pitch)<.0001)
    frameAt(frame.view,aspect);
   return
  }
  frame.moving=true;
  fovBase=frame.fov=mix(fovBase,profile.fov,reduceMotion()?1:1-exp(-dt*4.8));
  if(abs(fovBase-profile.fov)<.08){fovBase=profile.fov;frame=null}
 }
 return {go,back,link,step,framedLens,preview,page,drawing,clear(){home=frame=null},get active(){return !!frame}}
})();
