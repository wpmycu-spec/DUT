// Cross seams on both axes. Check the actual texture (including mipmaps)
// against a cold redraw, not just the canvas or the list of update calls.
window.checkPlanCrossings=()=>{
 const gl=renderer.getContext(),fbo=gl.createFramebuffer(),width=closeSurface.width;
 const saved=gl.getParameter(gl.FRAMEBUFFER_BINDING);
 const ctx=closeSurface.getContext('2d',{willReadFrequently:true});
 const read=()=>new Uint32Array(ctx.getImageData(0,0,width,width).data.buffer);
 const same=(a,b,label)=>{
  for(let i=0;i<a.length;i++)if(a[i]!==b[i])throw Error(label+' at '+i)
 };
 function capture(){
  renderer.initTexture(closeTex);
  const texture=renderer.properties.get(closeTex).__webglTexture,levels=[];
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
  try{
   for(let s=width,k=0;s>=1;s>>=1,k++){
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,k);
    const data=new Uint8Array(s*s*4);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Missing mip '+k);
    gl.readPixels(0,0,s,s,gl.RGBA,gl.UNSIGNED_BYTE,data);
    levels.push(new Uint32Array(data.buffer))
   }
  }finally{gl.bindFramebuffer(gl.FRAMEBUFFER,saved)}
  if(gl.getError())throw Error('Error reading ground texture');
  return levels
 }
 const old=renderer.copyTextureToTexture;
 let uploads=0,mips=0;
 renderer.copyTextureToTexture=function(offset,source,target){
  if(target===closeTex){uploads++;if(target.generateMipmaps)mips++}
  return old.call(this,offset,source,target)
 };
 try{
  detailPlan({x:-312,z:-360});renderer.initTexture(closeTex);
  for(const [dx,dz,steps] of [[1,0,9],[-1,0,5],[0,-1,6],[-1,-1,8],[1,1,10],[0,1,2],[6,-7,0]]){
   const ox=closeCentre.x,oz=closeCentre.y,before=read(),v=closeTex.version;
   const x=ox+24*dx,z=oz+24*dz;
   uploads=mips=0;
   // Approach from the wrong direction first. A turn without going
   // back through the centre must discard the old prediction.
   for(let j=0;j<5;j++)detailPlan({x:ox-13-j*.2,z:oz});
   for(let i=0;i<steps;i++)detailPlan({x:ox+dx*(13+i*.25),z:oz+dz*(13+i*.25)});
   if(uploads||closeTex.version!==v||closeCentre.x!==ox||closeCentre.y!==oz)throw Error('Early tile commit');
   same(before,read(),'Preview changed current plan');
   detailPlan({x,z});
   if(steps&&(uploads!==(dx&&dz?7:4)||mips!==1))throw Error('Plan uploads '+uploads+' / '+mips);
   const pixels=read(),live=capture();
   closeCentre.set(10000,10000);detailPlan({x,z});
   same(pixels,read(),'Ground after crossing');
   const reference=capture();
   for(let i=0;i<reference.length;i++)same(live[i],reference[i],'Ground mip '+i)
  }
  // Interrupt the second transfer and check the full rebuild at the
  // original position, including the texture's mip policy.
  const x=closeCentre.x,z=closeCentre.y,source=read();
  for(let j=0;j<5;j++)detailPlan({x:x+13+j*.25,z});
  let calls=0;
  renderer.copyTextureToTexture=function(...args){
   if(++calls===2)throw Error('interrupted plan upload');
   return old.apply(this,args)
  };
  try{detailPlan({x:x+24,z})}catch(e){if(e.message!=='interrupted plan upload')throw e}
  if(calls!==2||!closeTex.generateMipmaps||planStrip.image)throw Error('Incomplete plan recovery');
  detailPlan({x,z});same(source,read(),'Recovered plan');capture();
  return {width}
 }finally{renderer.copyTextureToTexture=old;gl.deleteFramebuffer(fbo)}
};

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

// Alternating static views may reuse their visibility selections only if
// their attachments, geometry, index buffers and draw ranges stay identical.
window.checkViewCycle=()=>{
 campusProfile.place('lake',2,0,1,false);
 const p=camera.position,samples=[],snapshots=[];
 function verify(reflected){
  fitVisibleFrame(p,!!reflected);
  const sample=sceneryIndex.last,list=staticStage.children;
  if(!samples[reflected]){
   samples[reflected]=sample;
   snapshots[reflected]=list.map(m=>[m,m.geometry,m.geometry.index,m.geometry.drawRange.count]);
   return
  }
  if(sample!==samples[reflected]||list.length!==snapshots[reflected].length)throw Error('unstable distance bands');
  list.forEach((m,i)=>{
   const [obj,g,index,count]=snapshots[reflected][i];
   if(!m.visible||m.parent!==staticStage||m!==obj||m.geometry!==g||g.index!==index||g.drawRange.count!==count)
    throw Error('different static batch '+i)
  })
 }
 for(let i=0;i<3;i++){verify(0);verify(1)}
 verify(0);
 for(const change of [()=>season=3,()=>quality=1,()=>p.x+=.5,()=>visualOptions.distance=.8]){
  change();fitVisibleFrame(p,true);fitVisibleFrame(p);
  if(samples.includes(sceneryIndex.last))throw Error('stale distance bands');
  samples[0]=sceneryIndex.last
 }
 visualOptions.distance=1;
 const draw=campusSight.draw,bind=renderer.setRenderTarget;
 try{
  shadowRT={width:1024,depthTexture:null};visualOptions.shadowLimit=1024;
  renderer.setRenderTarget=()=>{};
  campusSight.draw=()=>{};
  const base=terrain(p.x,p.z);
  return [45,46,344,45,1.66].map(h=>{
   p.y=base+h;refreshShadow(p);
   return sunCam.right
  })
 }finally{
  renderer.setRenderTarget=bind;campusSight.draw=draw;
  shadowRT=null;shadowPreset=-1;
  setU('uSunMap',null);setU('uShadowOn',0)
 }
};

// Check the very first pose after changing rooms or entering a portrait.
// Run the same Three update with every hidden parent enabled afterwards.
window.checkEntityPoses=()=>{
 const draw=renderer.render,rows=[];
 scene.updateMatrixWorld();
 try{
  for(const key of ['road','class','lake','dorm','portrait','road','portrait']){
   if(key==='portrait'){
    const shot=wedding.views[0];indoor='';
    gaze(...shot.eye,...shot.look,shot.fov)
   }else if(key==='dorm'){
    indoor='room';gaze(6300,1.6,2.7,6300,1.3,0)
   }else campusProfile.place(key,1,0,1,false);
   elapsed+=.07;
   const prepared=prepareCampusView(.07,{});
   if(prepared.mirrorWater!==mirrorTarget(camera))throw Error('Stale reflection at '+key);
   const roots=scene.children.map(o=>[o,o.matrixWorldAutoUpdate]),pose=new Map();
   let skipped=0;
   renderer.render=()=>{
    for(const [o,enabled] of roots)if(enabled&&!o.matrixWorldAutoUpdate){
     o.traverseVisible(item=>{
      if(item.isMesh||item.isLight||item.isLine||item.isPoints)throw Error('Visible object paused')
     });
     o.traverse(item=>{if(item.matrixAutoUpdate)skipped++})
    }
    scene.updateMatrixWorld();
    for(const [o] of roots)if(o!==staticStage)o.traverseVisible(item=>pose.set(item,item.matrixWorld.clone()))
   };
   campusSight.draw();
   if(!skipped||!pose.size||roots.some(([o,on])=>o.matrixWorldAutoUpdate!==on))
    throw Error('Missing or unrecovered hidden group in '+key);
   scene.updateMatrixWorld();
   for(const [o,world] of pose)if(!o.matrixWorld.equals(world))throw Error('First visible pose in '+key+' '+o.name);
   rows.push([key,skipped,pose.size])
  }
  return rows
 }finally{renderer.render=draw}
};

// Count static submissions on the actual light and reflected cameras.
// The CPU inspector replaces only the framebuffer and Three's draw call.
window.checkAuxBudget=()=>{
 const f=new T.Frustum(),pv=mat4(),report={};
 const draw=campusSight.draw,bind=renderer.setRenderTarget;
 try{
  shadowRT={width:1024,depthTexture:null};visualOptions.shadowLimit=1024;
  renderer.setRenderTarget=()=>{};
  campusSight.draw=(cam,scope)=>{
   const stats=report[auxiliaryPass(cam)]??={views:0,dropped:0,droppedTri:0,total:0,tri:0};
   const selected=new Set(campusSight.filter(cam,scope));
   if(cam===mirrorCam){
    const {width,height,scissor,scissorTest}=mirrorBuffer;
    const area=width*height;
    stats.pixels=(stats.pixels||0)+area;
    stats.drawn=(stats.drawn||0)+(scissorTest?scissor.z*scissor.w:area)
   }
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
 const draw=campusSight.draw;
 const w=screenCanvas.width,h=screenCanvas.height;
 const report={draws:0,original:0,triangles:0,fullTriangles:0,diff:0,mirror:false,passes:{}};
 prepareCampusView(.016,{});
 // The stable main view and its reflection own distinct lists. A draw
 // must give back exactly the list (and order) that it received.
 const list=staticStage.children,main=list.slice();
 function capture(full,record=true){
  campusSight.draw=(cam,scope)=>{
   const passList=staticStage.children;
   if(cam===mirrorCam){
    const limited=mirrorBuffer.scissorTest;
    mirrorBuffer.scissorTest=false;
    renderer.setRenderTarget(mirrorBuffer);
    if(!full&&limited){
     // A stale full-size frame must never hide an out-of-bounds tap.
     // Poison unused texels, then let the mirror draw only its window.
     const clear=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha();
     renderer.setClearColor(0xff00ff,1);renderer.clear();renderer.setClearColor(clear,alpha);
     mirrorBuffer.scissorTest=true;renderer.setRenderTarget(mirrorBuffer)
    }
   }
   if(full)renderer.render(scene,cam);else draw(cam,scope);
   if(record){
    const name=auxiliaryPass(cam);
    const {calls,triangles}=renderer.info.render;
    (report.passes[name]??={})[full?'full':'filtered']=[calls,triangles];
    if(cam===mirrorCam)report.mirror=true;
    report[full?'original':'draws']+=calls;
    report[full?'fullTriangles':'triangles']+=triangles
   }
   if(staticStage.children!==passList)throw Error('lost scene after offscreen pass')
  };
  try{
   refreshShadow(p,true);
   if(updateReflections(true))fitVisibleFrame(p)
  }finally{campusSight.draw=draw}
  sky.position.copy(p);draw();
  const rgba=new Uint8Array(w*h*4);
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
  if(gl.isContextLost()||gl.getError()||staticStage.children!==list||list.length!==main.length||
     main.some((m,i)=>list[i]!==m||!m.visible||m.parent!==staticStage))throw Error('WebGL pass failed');
  return rgba
 }
 const a=capture(false),b=capture(true);
 if(new Set(new Uint32Array(a.buffer)).size<14)throw Error('blank frame');
 // SwiftShader can round a colour channel differently on consecutive
 // identical draws, even without MSAA. Reverse the order (ABBA) and look
 // for an exact match per channel, never a tolerance on the number of
 // different pixels or the size of a colour change.
 if(a.some((v,j)=>v!==b[j])){
  const d=capture(true,false),c=capture(false,false);
  let jitter=0,peak=0;
  const different=new Map();
  for(let j=0;j<a.length;j+=4){
   let span=0;
   for(let k=j;k<j+4;k++){
    span=max(span,abs(a[k]-c[k]),abs(b[k]-d[k]));
    if(a[k]!==b[k]&&a[k]!==d[k]&&c[k]!==b[k]&&c[k]!==d[k])
     different.set(k,[[a[k],c[k]],[b[k],d[k]]])
   }
   if(span)jitter++;
   peak=max(peak,span)
  }
  // Only repeat if identical passes themselves varied. Keep just the
  // unmatched channels. A fixed one-bit regression will still fail.
  for(let i=0;jitter&&different.size&&i<4;i++){
   const filtered=capture(false,false),reference=capture(true,false);
   for(const [k,[left,right]] of different){
    left.push(filtered[k]);right.push(reference[k]);
    if(left.some(x=>right.includes(x)))different.delete(k)
   }
   report.repeats=i+1
  }
  report.diff=new Set(Array.from(different.keys(),k=>k>>2)).size;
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

// A step larger than the eye's dead zone can still cross an individual
// mesh threshold and immediately reverse. Exercise a real lamp batch, with
// an intervening reflected pass. The finer mesh must eventually retire.
window.checkReversal=()=>{
 campusProfile.place('west',1,0,1,false);
 const a=savedMeshes.find(o=>o.rounded&&o.obj.userData.probeKind==='lamp-frame'&&o.x<1000);
 if(!a)throw Error('missing lamp batch');
 const p=V3(a.x,a.y,a.z);
 function visit(offset,stabilize){
  p.x=a.x+a.r+(48+offset)/.64;
  if(stabilize){fitVisibleFrame(p,true);fitVisibleFrame(p)}
  else fitVisible(p);
  if(!a.obj.visible)throw Error('lamp outside test view');
  return a.rounded.indexOf(a.obj.geometry)
 }
 const path=[-1,.42,-.42,.52,-.54,.53,3.5,-2];
 return {raw:path.map(v=>visit(v,false)),stable:path.map(v=>visit(v,true))}
};

// Exercise the real indexed GL draw. A purely geometric inclusion test
// would miss a stale index buffer when the camera jumps to a new district.
window.checkGlowPass=()=>{
 const source=lightMeshes[0],stage=new T.Scene(),gl=renderer.getContext();
 const geo=source.geometry,base=geo.clone().setIndex(null);
 const narrow=new T.Points(geo,source.material),wide=new T.Points(base,source.material);
 narrow.onBeforeRender=source.onBeforeRender;
 const lamps=base.attributes.strength.array.findIndex(r=>r<0);
 const total=base.attributes.position.count;
 if(lamps<=0||lamps>=total)throw Error('Missing window lights');
 const original=renderer.getRenderTarget(),color=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha();
 const report={frames:0,full:0,submitted:0,lit:0,diff:0};
 try{
  renderer.setRenderTarget(null);renderer.setClearColor(0,0);
  for(const [name,level,snow,eco] of [['west',2,3,false],['lake',1,1,false],['main',1,3,false],
        ['main',0,3,true],['rainbow',2,3,false],['west',1,1,false]]){
   campusProfile.place(name,level,3,snow,eco);
   const width=screenCanvas.width,height=screenCanvas.height;
   const count=snow===3&&!eco&&level>0?total:lamps;
   base.setDrawRange(0,count);
   function draw(obj){
    stage.add(obj);renderer.clear();renderer.render(stage,camera);stage.remove(obj);
    const rgba=new Uint8Array(width*height*4);
    gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
    if(gl.getError()||gl.isContextLost())throw Error('Glow draw failed');
    return rgba
   }
   const filtered=draw(narrow),full=draw(wide);
   for(let j=0;j<full.length;j+=4){
    if(full[j]+full[j+1]+full[j+2]>0)report.lit++;
    if(filtered[j]!==full[j]||filtered[j+1]!==full[j+1]||filtered[j+2]!==full[j+2])report.diff++
   }
   report.frames++;report.full+=count;report.submitted+=geo.drawRange.count
  }
  return report
 }finally{
  renderer.setClearColor(color,alpha);renderer.setRenderTarget(original);base.dispose()
 }
};
