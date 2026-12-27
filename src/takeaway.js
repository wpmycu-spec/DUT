// Southwest gate, cabinet 74. Each side has its own hinge. A single
// compartment is seen through either side, with no network or real order.
const takeawayUI=(()=>{
 function nearby(p){
  const f=westMeals.frame;
  if(!f||abs(p.x-f.x)>7||abs(p.z-f.z)>6||abs(p.y-f.y)>1.47)return 0;
  const dx=p.x-f.x,dz=p.z-f.z,u=dx*f.c-dz*f.s,v=dx*f.s+dz*f.c;
  return abs(u)<5.03&&abs(v)<3.35&&abs(v)>.24?(v<0?-1:1):0
 }
 function begin(){
  const side=nearby(walker);
  if(!side||walker.fly||walker.bike||indoor||mode||panelKey)return;
  const door=westMeals.doors[side<0?0:1];
  startActivity({kind:'takeaway',door,side,stage:0,t:0,angle:0,slide:0});
  pose(mode,0,0)
 }
 // The cabinet and paper bag are in batched instance matrices. Animate
 // only their ranges and restore the original floats on every exit route.
 function shift(group,angle,dx,dz,dy,restore=false){
  const {x,z}=group.origin,c=cos(angle),s=sin(angle);
  for(const [ref,q] of group.ranges){
   const attr=ref.attr;if(!attr)continue;
   const {start,end}=q,buf=attr.array;
   if(restore){
    if(!q.backup)continue;
    buf.set(q.backup,start);q.backup=null
   }else{
    const orig=q.backup??=buf.slice(start,end);
    for(let i=start,j=0;i<end;i+=16,j+=16){
     for(let k=0;k<12;k+=4){
      const a=orig[j+k],b=orig[j+k+2];
      buf[i+k]=c*a+s*b;buf[i+k+2]=c*b-s*a
     }
     const u=orig[j+12]-x,v=orig[j+14]-z;
     buf[i+12]=x+c*u+s*v+dx;
     buf[i+13]=orig[j+13]+dy;
     buf[i+14]=z+c*v-s*u+dz
    }
   }
   attr.addUpdateRange?.(start,end-start);attr.needsUpdate=true
  }
 }
 function pose(m,open,slide){
  const q=m.door.origin;
  if(m.lastOpen!==open){
   shift(m.door,-1.858*open,0,0,0);m.lastOpen=open
  }
  if(m.lastSlide!==slide){
   const t=m.side<0?slide:1-slide,d=.704*t;
   shift(westMeals.bag,0,q.s*d,q.c*d,t>=1?-3000:.016*sin(t*PI)+.178*smooth((t-.64)/.36));
   m.lastSlide=slide
  }
 }
 function end(){
  shift(mode.door,0,0,0,0,true);
  shift(westMeals.bag,0,0,0,0,true);
  shadowPreset=-1
 }
 function finish(m){
  const taking=m.side<0;
  const first=collect('moments',taking?'west-meal':'west-store');
  resetActivity();
  if(taking)toast(first?'纸袋还是暖的。餐取好了，柜门也关好了。':'取餐完成，柜门已关好。','food');
  else toast('餐放好了。穿过西南门，沿校内围栏可以走到取餐面。','food',4300)
 }
 function tick(dt){
  const m=mode;
  if(m?.kind!=='takeaway'||m.t<=0)return;
  m.t=profile.still?0:max(0,m.t-dt);
  const x=smooth(1-m.t/m.duration);
  pose(m,m.stage===1?x:m.stage===2?1:1-x,m.stage===1?0:m.stage===2?x:1);
  if(!m.t){
   if(m.stage===3)finish(m);else drawActivity()
  }
 }
 function action(){
  const m=mode;
  if(m?.kind!=='takeaway'||m.t>0||m.stage>=3)return true;
  m.stage++;
  m.t=m.duration=m.stage===2?.56:.39;
  soundCue(m.stage===2?'pop':'door');
  drawActivity();tick(0);
  return true
 }
 function view(){
  const m=mode,q=m.door.origin;
  const d=max(.965,.68/max(.28,camera.aspect));
  const eye=q.wp([.377,1.29,d]),target=q.wp([.167,.996,.005]);
  gaze(...eye,...target,41);
  return false
 }
 function controls(){
  const m=mode,taking=m.side<0,n=westMeals.number;
  const label=m.stage===0?'打开 '+n+' 号柜':m.stage===1?(taking?'取出纸袋':'放入纸袋'):'关好柜门';
  const title=taking?'西南门取餐':'帮室友存餐';
  const note=m.stage===0?(taking?'你的午饭送到了。':'这边是校外的存餐面。'):
   m.stage===1?(taking?'里面有一袋热乎的小笼包。':'纸袋要平放，别洒了汤汁。'):'离开前，记得关好柜门。';
  return '<div class="scope-title"><small>西南门　/　'+(taking?'校内侧':'校外侧')+'</small><strong>'+title+'</strong></div>'+
   '<div class="field-pane"><p>'+note+'</p>'+
    btn('takeaway-next',label,m.stage===1?'food':'door','gilded small','',m.t>0)+'</div>'
 }
 return {nearby,begin,controls,view,action,tick,end}
})();
