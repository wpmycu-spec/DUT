// Local discoveries use no map pins, save keys, network events or new colliders.
// The cover builders pass their actual frames. Register only the centre,
// elevation and local axes, never the builder or its map data.
const campusSecrets=(()=>{
 const covers=new Spatial(6);
 let last=false,px=0,py=0,pz=0,checking=false,underfoot=null,next=0,visits=0;
 let thump=null,note=null,rings=null,boat=null,leaves=null;
 function cover({x,y,z,c,s},w,d=0){
  covers.add({x,y,z,c,s,w,d,after:0},[[x,z]],2.36)
 }
 function onFoot(p){
  return activeScene==='walk'&&!indoor&&!panelKey&&!mode&&!creator&&!nowChatting&&
   !document.hidden&&p.grounded&&!p.fly&&!p.bike&&abs(p.y-p.floor)<.27
 }
 function hideTap(){
  note?.remove();note=null;thump=null;
  if(rings)for(const m of rings)m.visible=false
 }
 function pause(){
  hideTap();checking=last=false
 }
 function ringPair(){
  const g=new T.RingGeometry(.943,1,40);
  return [0,1].map(i=>{
   const m=new T.Mesh(g,new T.MeshBasicMaterial({
    color:i?'#fff7cf':'#ffca72',transparent:true,depthWrite:false,side:T.DoubleSide
   }));
   m.visible=false;m.name='轻跺 · '+(i+1);m.renderOrder=6;
   B.add(m);return m
  })
 }
 function say(){
  // Two little soles also carry the timing with the sound muted. Use the
  // HUD's existing live region, without any input capture or scheduled task.
  const el=document.createElement('div');
  el.className='notice cover-luck';el.dataset.field='1';
  const sole='<path d="M4 15C2 12 1 10 1 7C1 1 8-1 11 3Q14 7 12 14L4 15M5 17L12 16L12 20Q9 24 6 21Z"/>';
  el.innerHTML='<svg width="34" height="34" viewBox="0 0 36 34" fill="currentColor" aria-hidden="true">'+
   '<g transform="translate(1 9) rotate(-9)">'+sole+'</g><g transform="translate(35 3) scale(-1 1) rotate(-9)">'+sole+'</g></svg>'+
   '<span><b>东北人不能踩井盖！</b><small>没事儿，跺两下，平平安安。</small></span>';
  if(reduceMotion())el.classList.add('still');
  const box=dom('messages');box.append(el);
  while(box.children.length>3)box.firstElementChild.remove();
  return el
 }
 function tap(a){
  underfoot=a;
  if(elapsed<next||elapsed<a.after)return;
  // Once per crossing. Returning immediately, shuffling on the rim or
  // hopping to the neighbouring grate should not start a new duet.
  next=elapsed+12;a.after=elapsed+48;
  thump={t:elapsed,second:false};checking=false;
  if(!displayOff&&visits++%3===0)note=say();
  soundCue('land');
  if(!reduceMotion()){
   rings??=ringPair();
   // Pitch the two pulses onto the same slope as the iron. Rotate the
   // original +Z ring normal, without adding a hovering horizontal disc.
   const {x,y,z}=a;
   const n=V3(terrain(x-.34,z)-terrain(x+.34,z),.68,terrain(x,z-.34)-terrain(x,z+.34)).normalize();
   for(const m of rings){
    m.position.set(x,y+(a.d?.054:a.w>.4?.058:.037),z);
    m.quaternion.setFromUnitVectors(V3(0,0,1),n)
   }
  }
 }
 function beat(){
  if(!thump)return;
  const t=elapsed-thump.t;
  if(t>3.28){hideTap();return}
  if(displayOff&&note){note.remove();note=null}
  if(t>=.302&&!thump.second){
   thump.second=true;soundCue('land');note?.classList.add('second')
  }
  if(t>2.94)note?.classList.add('leave');
  if(!rings)return;
  for(let i=0;i<2;i++){
   const m=rings[i],u=(t-i*.302)*2;
   m.visible=u>=0&&u<1&&!reduceMotion();
   if(!m.visible)continue;
   m.scale.setScalar(.18+.49*(1-(1-u)**2));m.material.opacity=.68*(1-u)**2
  }
 }
 // Segment against the actual disc or rotated grate. A shallow crossing
 // of the rim can be shorter than one frame even at a walking pace.
 function touches(a,x,z,u=x,v=z){
  const dx=u-x,dz=v-z;
  if(!a.d){
   const t=sat(((a.x-x)*dx+(a.z-z)*dz)/(dx*dx+dz*dz||1));
   return dist2(x+t*dx,z+t*dz,a.x,a.z)<=a.w*a.w
  }
  // The rectangle's two axes plus the segment's perpendicular are
  // sufficient separating axes. Degenerate segments test a single point.
  const mx=(x+u)*.5-a.x,mz=(z+v)*.5-a.z;
  const ax=mx*a.c-mz*a.s,az=mx*a.s+mz*a.c;
  const bx=dx*a.c-dz*a.s,bz=dx*a.s+dz*a.c;
  return abs(ax)<=a.w+.5*abs(bx)&&abs(az)<=a.d+.5*abs(bz)&&
   abs(ax*bz-az*bx)<=a.w*abs(bz)+a.d*abs(bx)
 }
 function ground(p){
  checking=false;
  if(!onFoot(p)){pause();return}
  const delta=dist2(px,pz,p.x,p.z);
  // On a long last stride the segment can still start inside the lid.
  // Arm the next crossing only after this exit has finished.
  const exited=underfoot&&dist2(underfoot.x,underfoot.z,p.x,p.z)>1.44;
  if(exited)underfoot=null;
  const moved=last&&!exited&&delta>.000001&&delta<2.25&&abs(p.floor-py)<.38&&p.speed>.05;
  const here=covers.at(p.x,p.z);
  if(here.length&&(!last||delta>.000001)&&!underfoot){
   // In first person there is no shoe mesh. Sample the ground contact
   // after collision resolution, including short segments between renders.
   // Never infer a walk from placement, a teleport or the first frame.
   checking=moved;
   for(const a of here){
    if(abs(p.floor-a.y)>.18||dist2(p.x,p.z,a.x,a.z)>4.2)continue;
    if(!touches(a,p.x,p.z,moved?px:p.x,moved?pz:p.z))continue;
    if(moved)tap(a);else underfoot=a;
    break
   }
  }
  last=true;px=p.x;py=p.floor;pz=p.z
 }
 function shoe(x,y,z,yaw,k){
  // In third person, an actual planted heel or toe can just catch the
  // edge of a cover when the avatar's centreline passes alongside it.
  if(!checking||underfoot)return;
  const dx=sin(yaw)*k,dz=cos(yaw)*k;
  for(const a of covers.at(x,z)){
   if(abs(y-a.y)>.18)continue;
   if(touches(a,x-.063*dx,z-.063*dz,x+.125*dx,z+.125*dz)){
    tap(a);return
   }
  }
 }
 // Folded faces share one tiny vertex-colour mesh. Keeping the creases
 // separate gives the paper and the fan-shaped leaves their own highlights.
 let paper;
 function paperMaterial(){
  return paper??=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 }
 function folds(){
  const positions=[],colours=[];
  function face(col,...a){
   const c=new T.Color(col);
   for(let i=2;i<a.length;i++)for(const v of [a[0],a[i-1],a[i]]){
    positions.push(...v);colours.push(c.r,c.g,c.b)
   }
  }
  function mesh(name,count=0){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
   g.setAttribute('color',new T.Float32BufferAttribute(colours,3));
   g.computeVertexNormals();
   const material=paperMaterial();
   const m=count?new T.InstancedMesh(g,material,count):new T.Mesh(g,material);
   m.visible=false;m.name=name;B.add(m);return m
  }
  return {face,mesh}
 }
 // At the southern inscription, the game already keeps the water open
 // for the swan family, even in winter. Stay in the strip by the shore.
 function paperBoat(){
  const {face,mesh}=folds(),y=terrain(-363,-324)+.08;
  const top=[-.018,.302,0],bow=[.344,.162,0],stern=[-.344,.162,0];
  for(const side of [-1,1]){
   const z=side*.127,mid=[0,.089,z],l=[-.219,-.014,z*.64],r=[.219,-.014,z*.64];
   face('#e9dee0',stern,l,mid);face('#fff7e0',mid,r,bow);
   face('#f9efd8',l,r,mid);
   face('#c7d3da',stern,mid,[-.126,.018,0]);
   face('#e1e7ef',bow,[.126,.018,0],mid);
   face('#fff4df',[-.252,.052,0],top,[0,.052,side*.044]);
   face('#e2eef4',[0,.052,side*.044],top,[.252,.052,0]);
   // A blue ruled margin and a folded vermilion heart on the sail.
   const edge=(x,h)=>[x,h,side*(.044*(.302-h)/.25-.173*(x+.072*(h-.052))+.002)];
   for(const h of [.121,.147])face('#5096b6',edge(.008,h),edge(.112,h),edge(.105,h+.006),edge(.008,h+.006));
   const v=[[-.009,.198],[.002,.215],[.023,.215],[.036,.2],[.05,.215],[.071,.215],[.081,.197],[.036,.155]];
   for(let j=0;j<7;j++)face(j<3?'#ce3a32':'#ec5444',edge(...v[j]),edge(...v[j+1]),edge(.036,.184));
   face('#d6403c',edge(...v[7]),edge(...v[0]),edge(.036,.184))
  }
  const hull=mesh('凌水湖 · 纸船');
  const ring=new T.Mesh(new T.RingGeometry(.968,1,48),new T.MeshBasicMaterial({
   color:'#c4eff5',transparent:true,side:T.DoubleSide,depthWrite:false
  }));
  ring.rotation.x=-PI*.5;ring.visible=false;ring.renderOrder=5;ring.name='纸船 · 回波';B.add(ring);
  let wait=0,drift=0;
  function hide(){
   hull.visible=ring.visible=false;wait=drift=0
  }
  function step(p,dt,active){
   const still=reduceMotion(),t=still?0:elapsed;
   if(active){
    if(dist2(p.x,p.z,-334,-234.4)<15&&p.speed<.12)wait+=dt;else wait=0;
    drift=clamp(drift+dt*(wait>.98?.48:-.29),0,1)
   }
   const u=still?1:smooth(drift);
   hull.visible=true;
   hull.position.set(-332.04-2.05*u+.124*sin(.7*t),y+.008+.011*sin(t*3.1),-237.12+.99*u+.083*cos(.84*t));
   hull.rotation.set(.044*sin(t*2.16),.85-.96*u+.156*sin(t*.72),.034*cos(t*2.97),'YXZ');
   ring.visible=!still&&u>.02;
   if(!ring.visible)return;
   const r=(t*.63)%1;
   ring.position.copy(hull.position);ring.position.y=y+.025;
   ring.scale.set(.31+r*.58,.102+r*.42,1);
   ring.material.opacity=.43*(1-r)*u*(1-.63*night)
  }
  return {hide,step}
 }
 // Seven pairs of fan leaves lie on the seventh hall road. A passing
 // footstep briefly turns them into butterflies. One instanced draw.
 function ginkgoWings(){
  const {face,mesh}=folds();
  const vein=[0,.002,0],tip=[];
  for(let i=0;i<=16;i++){
   const a=(i-8)*.115,r=i===8?.085:.124+.009*sin(i*.8);
   const v=[r*cos(a),i%2?.006:.012,r*sin(a)];
   if(i)face(i%2?'#f6ac1c':'#ffe07b',vein,tip[i-1],v);
   if(i%4===2){
    const [x,y,z]=v;
    face('#cc7119',[0,.004,0],[x*.83,y*.83+.004,z*.83-.002],[x*.83,y*.83+.004,z*.83+.002])
   }
   tip.push(v)
  }
  face('#a45a1b',[-.008,0,-.032],[.007,0,-.028],[.004,.004,.029],[-.004,.004,.029]);
  const wings=mesh('七舍 · 银杏化蝶',14);
  wings.frustumCulled=false;wings.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const pose=new T.Object3D(),home=seventhLane(B);
  let age=-1,direction=1,drawn=false;
  function hide(){
   wings.visible=false;age=-1;drawn=false
  }
  function step(p,dt,active){
   const still=reduceMotion();
   wings.visible=true;
   if(active&&!still&&age<0&&p.speed>.24&&dist2(p.x,p.z,-357.33,-83.5)<22){
    age=0;direction=p.z< -83.5?1:-1
   }
   if(drawn&&(age<0||age>5.6)&&!still)return;
   if(still&&age<0&&drawn)return;
   if(still)age=-1;
   if(age>=0)age+=dt;
   for(let i=0;i<7;i++){
    const phase=i*2.395,u=sat((age-.064*i)/5.15),rise=sin(PI*u);
    const h=rise**.67,spread=sin(phase)*1.135;
    const a=spread*(1+.81*u)+h*.49*cos(phase+11*u);
    // Lift first, then scatter. Staying near the original patch for a
    // second makes the folded wings readable before they cross the lane.
    const b=16.6+1.16*cos(phase)+direction*((8+2*sin(phase))*smooth((u-.16)/.84)+.46*h*sin(phase+13*u));
    const x=home.x+home.c*a+home.s*b,z=home.z-home.s*a+home.c*b;
    const y=terrain(x,z)+.021+h*(1.46+.52*cos(phase)+.16*sin(phase+18*u));
    const flap=.036+h*(.69+.46*sin(21*age+phase)),size=.98+.15*cos(phase);
    pose.position.set(x,y,z);pose.scale.setScalar(size);
    for(let j=0;j<2;j++){
     pose.rotation.set(h*.41*cos(phase+17*u),phase+h*4.07,j?PI-flap:flap,'YXZ');
     pose.updateMatrix();wings.setMatrixAt(2*i+j,pose.matrix)
    }
   }
   wings.instanceMatrix.needsUpdate=true;drawn=true
  }
  return {hide,step}
 }
 function tick(dt){
  const p=walker,active=onFoot(p);
  if(active)beat();else pause();
  if(indoor||activeScene!=='walk'){
   if(boat)boat.hide();
   if(leaves)leaves.hide();
   return
  }
  const shore=dist2(p.x,p.z,-334,-236.45),lane=dist2(p.x,p.z,-357.33,-83.5);
  if(shore<22*22){
   boat??=paperBoat();boat.step(p,dt,active)
  }else if(boat)boat.hide();
  if(season===2&&lane<26*26){
   leaves??=ginkgoWings();leaves.step(p,dt,active)
  }else if(leaves)leaves.hide()
 }
 return {cover,tick,ground,shoe,pause,paperMaterial}
})();
