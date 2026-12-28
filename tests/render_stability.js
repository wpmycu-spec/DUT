// Count distance-band transitions directly on the real batches. Exclude
// ordinary frustum changes caused by the movement of the actual camera.
window.checkBands=tier=>{
 const n=savedMeshes.length,previous=new Int32Array(n);
 const result={poses:0,raw:0,stable:0,rawInView:0};
 const f=new T.Frustum(),pv=mat4();
 function state(a){
  if(!a.obj.visible)return -1;
  if(a.tile)return a.tile.levels.indexOf(a.obj.geometry.index);
  return a.obj.geometry.id
 }
 function counts(key,stabilized){
  const [x,y,z,tx,ty,tz,fov]=testPts[key],p=camera.position;
  const fit=stabilized?fitVisibleFrame:fitVisible;
  let earlier=new Set();
  for(let i=0;i<25;i++)for(const step of [0,1,2]){
   const d=i*.8+(step===1?.065:-.065),h=terrain(x+d,z)+(step===1?.036:-.036);
   gaze(x+d,y+h,z,tx+d,ty+h,tz,fov);
   if(stabilized&&step===1&&key.startsWith('lake'))fit(p,true);
   fit(p);
   let seen;
   if(!stabilized){
    seen=new Set();
    f.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const m of campusSight.filter(camera))if(f.intersectsObject(m))seen.add(m)
   }
   if(stabilized&&bandEye.distanceToSquared(p)>.34**2)throw Error('stale LOD eye');
   for(let j=0;j<n;j++){
    const a=savedMeshes[j],id=state(a);
    if(step&&id!==previous[j]){
     if(stabilized)result.stable++;
     else{
      result.raw++;
      if(seen.has(a.obj)||earlier.has(a.obj))result.rawInView++
     }
    }
    previous[j]=id
   }
   if(!step&&stabilized)result.poses++;
   earlier=seen
  }
 }
 for(const key of ['west','main','lake','lake2','road','bc','five','gym']){
  campusProfile.place(key,tier==='eco'?0:tier,2,3,tier==='eco');
  counts(key,false);counts(key,true)
 }
 // Entering another interior or teleporting must never wait for a timer.
 for(const key of ['read','class','main','lake']){
  campusProfile.place(key,quality,2,3,visualOptions.conserve);
  fitVisibleFrame(camera.position);
  if(!bandEye.equals(camera.position)||staticStage.children.length===0)throw Error('stale view on teleport')
 }
 return result
};

// Count real cache misses during a two-second approach at the default
// walking speed, using player.js's first-person head motion.
window.checkWalk=fps=>{
 const [x,y,z]=testPts.road,p=camera.position;
 const speed=4.9,hz=.969+.811*sqrt(speed);
 function count(fit){
  campusProfile.place('road',1,0,0,false);
  let misses=0;
  for(let frame=1;frame<=2*fps;frame++){
   const sec=frame/fps,at=z-speed*sec,bob=sin(2*PI*hz*sec)*speed*.005;
   p.set(x,terrain(x,at)+y+bob,at);
   const old=sceneryIndex.last;
   fit(p);
   if(old!==sceneryIndex.last)misses++;
   if(fit===fitVisibleFrame&&p.distanceTo(bandEye)>.34)throw Error('stale walking view')
  }
  return misses
 }
 return {raw:count(fitVisible),stable:count(fitVisibleFrame)}
};

const auxiliaryPass=cam=>cam===mirrorCam?'mirror':cam.layers.isEnabled(3)?'canopy':'solids';

// Count static submissions on the actual light and reflected cameras.
// The CPU inspector replaces only the framebuffer and Three's draw call.
window.checkAuxBudget=()=>{
 const f=new T.Frustum(),pv=mat4(),report={};
 const draw=campusSight.draw,bind=renderer.setRenderTarget;
 try{
  shadowRT={width:1024,depthTexture:null};visualOptions.shadowLimit=1024;
  renderer.setRenderTarget=()=>{};
  campusSight.draw=cam=>{
   const stats=report[auxiliaryPass(cam)]??={views:0,dropped:0,droppedTri:0,total:0,tri:0};
   const selected=new Set(campusSight.filter(cam));
   f.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
   stats.views++;
   for(const m of staticStage.children){
    if(!m.visible||!m.layers.test(cam.layers)||m.frustumCulled&&!f.intersectsObject(m))continue;
    const g=m.geometry,count=g.index?.count??g.attributes.position.count;
    const n=(m.count??1)*min(count-g.drawRange.start,g.drawRange.count)/3;
    if(n<=0)continue;
    stats.total++;stats.tri+=n;
    if(!selected.has(m)){stats.dropped++;stats.droppedTri+=n}
   }
  };
  const keys=['west','main','lake','lake2','road','rainbow','hill','gym','bird','bc','five','lab','field','south','lx','gate'];
  for(const [clock,s] of [[2,3],[0,1]])for(const q of [0,1,2])for(const key of keys){
   campusProfile.place(key,q,clock,s,false);
   const p=camera.position;
   fitVisibleFrame(p);
   refreshShadow(p,true);
   if(q&&updateReflections(true))fitVisibleFrame(p)
  }
 }finally{
  renderer.setRenderTarget=bind;campusSight.draw=draw;
  shadowRT=null;shadowPreset=-1;mirrorBuffer?.dispose();mirrorBuffer=null;mirrorTime=-100;
  setU('uSunMap',null);setU('uShadowOn',0);setU('uMirrorMap',null);setU('uMirrorOn',0)
 }
 return report
};

// Keep all dynamic geometry, weather, light and time frozen. The only
// difference is whether static batches are trimmed for the auxiliary views.
window.checkAuxiliary=(key,q)=>{
 campusProfile.place(key,q,2,3,false);
 visualOptions.shadowLimit=1024;
 const gl=renderer.getContext(),p=camera.position;
 const list=staticStage.children,draw=campusSight.draw;
 const w=screenCanvas.width,h=screenCanvas.height;
 const report={draws:0,original:0,triangles:0,fullTriangles:0,diff:0,mirror:false,passes:{}};
 prepareCampusView(.016,{});
 function capture(full,record=true){
  campusSight.draw=cam=>{
   if(full)renderer.render(scene,cam);else draw(cam);
   if(record){
    const name=auxiliaryPass(cam);
    const {calls,triangles}=renderer.info.render;
    (report.passes[name]??={})[full?'full':'filtered']=[calls,triangles];
    if(cam===mirrorCam)report.mirror=true;
    report[full?'original':'draws']+=calls;
    report[full?'fullTriangles':'triangles']+=triangles
   }
   if(staticStage.children!==list)throw Error('lost scene after offscreen pass')
  };
  try{
   refreshShadow(p,true);
   if(updateReflections(true))fitVisibleFrame(p)
  }finally{campusSight.draw=draw}
  sky.position.copy(p);draw();
  const rgba=new Uint8Array(w*h*4);
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
  if(gl.isContextLost()||gl.getError()||staticStage.children!==list)throw Error('WebGL pass failed');
  return rgba
 }
 const a=capture(false),b=capture(true);
 if(new Set(new Uint32Array(a.buffer)).size<14)throw Error('blank frame');
 // SwiftShader can round a colour channel differently on consecutive
 // identical draws, even without MSAA. When a frame differs, reverse the
 // order and require overlapping samples for *each* channel (ABBA).
 if(a.some((v,j)=>v!==b[j])){
  const d=capture(true,false),c=capture(false,false);
  let jitter=0,peak=0;
  for(let j=0;j<a.length;j+=4){
   let gap=0,span=0;
   for(let k=j;k<j+4;k++){
    const lo=min(a[k],c[k]),hi=max(a[k],c[k]),refLo=min(b[k],d[k]),refHi=max(b[k],d[k]);
    gap=max(gap,lo-refHi,refLo-hi);span=max(span,hi-lo,refHi-refLo)
   }
   if(gap)report.diff++;
   if(span)jitter++;
   peak=max(peak,span)
  }
  report.jitter=jitter;report.peak=peak
 }
 return report
};

// A turn between portrait and landscape must take effect even if the prior
// reflection is under its frame-rate limit. A second identical frame is free.
window.checkMirrorSize=()=>{
 const old=campusSight.draw,bind=renderer.setRenderTarget;
 const sizes=[];
 try{
  campusProfile.place('lake',1,2,3,false);
  renderer.setRenderTarget=()=>{};
  campusSight.draw=()=>{};
  for(const [q,w,h] of [[1,390,844],[1,844,390],[1,390,844],[2,390,844],[1,390,844]]){
   quality=q;camera.aspect=w/h;camera.updateProjectionMatrix();
   if(!updateReflections())throw Error('missed mirror resize');
   const map=mirrorBuffer;
   if(updateReflections()||map!==mirrorBuffer)throw Error('repeated mirror submission');
   sizes.push([map.width,map.height])
  }
 }finally{
  renderer.setRenderTarget=bind;campusSight.draw=old;
  mirrorBuffer?.dispose();mirrorBuffer=null;mirrorTime=-100;
  setU('uMirrorMap',null);setU('uMirrorOn',0)
 }
 return sizes
};
