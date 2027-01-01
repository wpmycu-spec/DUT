// The full-page poster is independent of WebGL. Prepare the real first
// camera behind it and pace submissions on GPU completion, not wall time.
const firstFrame=(()=>{
 const gl=renderer.capabilities.isWebGL2&&renderer.getContext?.();
 const enabled=!!(gl&&gl.fenceSync&&renderer.compile);
 let ready=!enabled,busy=false,painting=false,failed=false,serial=0,foregroundAt=0;
 let oldestAt=0,newestAt=0,progressAt=0,polledAt=0,drainUntil=0,confirming=null;
 const pending=[];
 let welcome=null,entered=ready,reveal=null;
 // Compile the display variants while the CPU assembles the campus.
 // Poll completion in separate tasks on drivers with KHR support.
 const compiling=new Set(),walkPrograms=[];
 let warmed=0,walkIndex=0;
 function canWarm(){
  return enabled&&!gl.isContextLost()&&renderer.properties&&gl.getExtension('KHR_parallel_shader_compile')
 }
 function submit(probe,cam=camera){
  renderer.compile(probe,cam,scene);
  const props=renderer.properties.get(probe.material);
  // A transparent double-sided pane may have a front and a back program.
  for(const program of props.programs?.values()||[props.currentProgram]){
   if(program?.isReady&&!compiling.has(program)){compiling.add(program);warmed++}
  }
 }
 // The first pan can reveal an entire new program (a coloured fence,
 // instanced umbrella, or a skinned classmate). Compile just the measured
 // variants during construction, without attaching or drawing hidden objects.
 // The original mesh keeps Three's instancing and vertex attribute flags.
 function anticipate(probe){
  if(!enabled||ready||tinyDevice||walkPrograms.some(o=>o.material===probe.material&&
    o.type===probe.type&&!!o.isInstancedMesh===!!probe.isInstancedMesh&&!!o.instanceColor===!!probe.instanceColor))return;
  walkPrograms.push(probe);
  warmWalk()
 }
 function warmWalk(){
  if(walkIndex>=walkPrograms.length||!canWarm())return;
  for(;walkIndex<walkPrograms.length;walkIndex++)submit(walkPrograms[walkIndex])
 }
 // Built-in materials get a different colour transform in reflections.
 // Reuse the first lake view's target and let the driver work while the
 // street view is drawn. Raw programs need no second compilation.
 function warmReflection(){
  if(!mirrorBuffer||!walkPrograms.length||!canWarm())return;
  const target=renderer.getRenderTarget();
  try{
   renderer.setRenderTarget(mirrorBuffer);
   for(const probe of walkPrograms){
    if(!probe.material.isRawShaderMaterial)submit(probe,mirrorCam)
   }
  }finally{renderer.setRenderTarget(target)}
 }
 function warm(secondary){
  if(!canWarm()||!solidMat.isRawShaderMaterial)return;
  if(!terrainMaterial)terrainMaterial=makeGroundMaterial(!profile.arrived||profile.season===3);
  const empty=new T.BufferGeometry();
  function schedule(mat){
   if(mat)submit(new T.Mesh(empty,mat))
  }
  if(secondary){
   schedule(canopyMaterial);schedule(streams.children[0]?.material);
   // The paper boat itself remains lazy until the player reaches the shore.
   if(!tinyDevice&&typeof campusSecrets!=='undefined')
    anticipate(new T.Mesh(empty,campusSecrets.paperMaterial()));
   return
  }
  for(const mat of [solidMat,viewBoxMaterial,closedMaterial,plantMaterial,skyMat])schedule(mat);
  // Compile both ground variants before entering the first walk. Restore
  // the real material defines and leave its selected program current.
  if(!tinyDevice){
   const chosen=terrainMaterial.defines;
   try{
    terrainMaterial.defines=chosen.WINTER_GROUND?{}:{WINTER_GROUND:1};
    schedule(terrainMaterial)
   }finally{terrainMaterial.defines=chosen}
  }
  schedule(terrainMaterial)
 }
 function whenReady(callback){
  if(ready)callback();else welcome=callback
 }
 function reset(){
  ++serial;ready=!enabled;busy=painting=failed=false;pending.length=0;confirming=null;
  oldestAt=newestAt=progressAt=polledAt=drainUntil=0;
  compiling.clear();warmed=walkIndex=0;
  reveal?.();
  dom('preparing').hidden=true
 }
 // Dissolve the existing poster over the completed framebuffer. Never
 // lower the canvas opacity, which would expose a dark clear colour in
 // between a bright loading photo and the first street view.
 function finishPoster(panel){
  function end(){
   document.removeEventListener('pointerdown',end,true);
   document.removeEventListener('keydown',end,true);
   panel.hidden=true;panel.style.pointerEvents='';
   dom('gpuView').removeAttribute('src');
   reveal=null;
   if(anim){anim.onfinish=anim.oncancel=null;anim.cancel()}
  }
  let anim;
  if(!panel.animate||document.hidden||reduceMotion()){end();return}
  panel.style.pointerEvents='none';
  anim=panel.animate([{opacity:1},{opacity:0}],{duration:540,easing:'ease-out'});
  anim.onfinish=anim.oncancel=reveal=end;
  document.addEventListener('pointerdown',end,true);
  document.addEventListener('keydown',end,true)
 }
 function check(id){
  if(id!==serial||gl.isContextLost())throw Error('WebGL 2 中断')
 }
 function submitted(){
  if(!enabled||!ready||busy||pending.length>=2||document.hidden||metrics.exposing)return;
  const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
  if(!fence)return;
  newestAt=performance.now();
  if(!pending.length)oldestAt=progressAt=polledAt=newestAt;
  pending.push(fence)
 }
 function focusChanged(){
  confirming=null;oldestAt=newestAt=progressAt=polledAt=foregroundAt=performance.now();
  drainUntil=foregroundAt+100
 }
 // A context can already be unusable while the browser still has the
 // webglcontextlost event queued. Do not submit even an unfenced frame.
 function lost(){return !!gl&&gl.isContextLost()}
 function backlog(overlap=false,confirmation=null){
  if(failed||lost())return true;
  const queued=pending.length;
  while(pending.length){
   const status=gl.clientWaitSync(pending[0],0,0);
   if(status===gl.TIMEOUT_EXPIRED){
    // A late signal at vsync can halve the walking cadence. Let one
    // short frame overlap the next submission. Bound both depth and age
    // and return to draining after a stall instead of queuing stale input.
    const now=performance.now(),age=now-oldestAt;
    if(age>=48)drainUntil=now+1000;
    // Use submission age to limit latency, but time a hang from the
    // last completed fence. A second submission must not extend this
    // deadline, and time spent behind a slow first frame is not a hang.
    if(queued>pending.length)progressAt=now;
    if(now-progressAt<30000){
     polledAt=now;
     return !overlap||pending.length>1||age>(queued===2?36:24)||now<drainUntil
    }
    // After a long compositor stall the first poll can still see the old
    // status. Give the browser one task to deliver the signal. No new
    // draws, no extension of the deadline on a regularly polled queue.
    const fence=pending[0];
    if(now-polledAt>1000&&confirmation!==fence){
     if(confirming!==fence){
      confirming=fence;
      setTimeout(()=>{
       if(confirming!==fence)return;
       confirming=null;
       if(!document.hidden&&pending[0]===fence)backlog(false,fence)
      },16)
     }
     return true
    }
   }
   confirming=null;gl.deleteSync(pending.shift());oldestAt=newestAt;
   if(status===gl.WAIT_FAILED||status===gl.TIMEOUT_EXPIRED){
    if(!gl.isContextLost()){
     while(pending.length)gl.deleteSync(pending.pop());
     failed=true;
     window.campusError('画面暂停，显卡长时间未响应。可以用省电模式重新入校。')
    }
    return true
   }
  }
  return false
 }
 function take(dt,opts){
  if(lost())return true;
  if(ready)return false;
  if(busy||failed||metrics.contextLost)return true;
  busy=true;
  const id=++serial;
  run(dt,opts,id).catch(e=>{
   if(id!==serial||gl.isContextLost())return;
   busy=painting=false;failed=true;dom('preparing').hidden=true;
   console.error(e);
   window.campusError('图形准备中断 · '+dom('gpuStage').textContent+'\n'+(e.message||e))
  });
  return true
 }
 async function run(dt,opts,id){
  const panel=dom('preparing'),start=performance.now();
  // A player may have browsed other covers before choosing the lake.
  // Start the dissolve from the same viewpoint as the first live frame.
  const lake=activeScene==='walk'&&scenicWalk.viewpoint()?.id==='lake';
  const img=document.querySelector(lake?'#winterScenery picture:first-child img':'#winterScenery .current img');
  if(img){
   const poster=dom('gpuView');
   // Carry the cover's crop into the loading screen, including a
   // rotation while the GPU is still preparing the real scene.
   for(const key of ['--focus','--tablet'])poster.style.setProperty(key,img.parentElement.style.getPropertyValue(key));
   poster.src=img.currentSrc||img.src
  }
  panel.hidden=false;
  function stage(label,pct){
   check(id);
   put('gpuStage',label);
   dom('gpuBar').style.width=pct+'%';
   put('gpuPercent',pct+'%');
   screenCanvas.dataset.stage=label
  }
  const yieldTask=()=>new Promise(resolve=>setTimeout(resolve,4));
  function guard(time){
   check(id);
   if(!document.hidden&&performance.now()-max(time,foregroundAt)>45000)
    throw Error('等待显卡响应超时，可使用省电重启。')
  }
  // A sync may time out several times while Edge compiles a new pipeline.
  // Poll in separate browser tasks. Never block the UI with finish/readPixels.
  async function drain(){
   check(id);
   const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
   gl.flush();
   let since=performance.now();
   try{
    do{
     await yieldTask();
     if(document.hidden)since=performance.now();
     guard(since);
     if(!fence)break;
     const status=gl.clientWaitSync(fence,0,0);
     if(status===gl.WAIT_FAILED)throw Error('图形队列同步失败');
     if(status!==gl.TIMEOUT_EXPIRED)break
    }while(true)
   }finally{if(fence&&id===serial&&!gl.isContextLost())gl.deleteSync(fence)}
  }
  // Keep Three's original transforms, layer tests, frustum, opaque order,
  // transparency sort and double-sided passes. Only the final calls to
  // renderBufferDirect are sliced. Do not upload every map and precompile
  // every shader before the first shadow draw. A previously unused material
  // can be quite expensive even if it paints only a few pixels.
  const encountered=new Set();
  let batches=0,maxCalls=0,maxFaces=0;
  async function paint(label,begin,end,draw){
   let first=0,total=0,restarts=0;
   const prefix=[];
   for(;;){
    check(id);
    const startAt=first,old=renderer.renderBufferDirect,clear=renderer.autoClear;
    let index=0,faces=0,calls=0,stop=false,changed=false;
    stage(label,begin+(total?floor((end-begin)*first/total):0));
    renderer.autoClear=first===0;
    renderer.renderBufferDirect=function(cam,world,g,mat,o,group){
     const current=index++;
     if(stop)return;
     // A skipped prefix is valid only for the exact same draw list.
     // A swap of two equally sized groups would pass a count-only check.
     if(current<startAt){
      const prev=prefix[current];
      if(prev.o!==o||prev.g!==g||prev.mat!==mat||prev.start!==group?.start||
         prev.count!==group?.count||prev.side!==mat.side)changed=stop=true;
      return
     }
     const available=(g.index||g.attributes.position)?.count||0;
     const n=max(0,min(available-g.drawRange.start,g.drawRange.count,group?.count??Infinity));
     const count=o.isInstancedMesh?o.count:g.isInstancedBufferGeometry?g.instanceCount:1;
     const weight=Math.ceil(n/3)*(Number.isFinite(count)?count:1);
     const key=mat.id*4+Number(!!o.isInstancedMesh)*2+Number(!!o.instanceColor);
     const cold=!encountered.has(key)&&mat.isShaderMaterial;
     if(calls&&(calls>=56||faces+weight>76000||cold)){
      stop=true;return
     }
     prefix[current]={o,g,mat,start:group?.start,count:group?.count,side:mat.side};
     old.call(this,cam,world,g,mat,o,group);
     encountered.add(key);
     calls++;faces+=weight;first++;
     if(cold)stop=true
    };
    try{draw()}finally{renderer.renderBufferDirect=old;renderer.autoClear=clear}
    maxCalls=max(maxCalls,calls);maxFaces=max(maxFaces,faces);batches++;
    if(changed||total&&index!==total){
     // Never combine a partial target with a different visibility list.
     // Repaint only this target, clearing it on the next first batch.
     await drain();check(id);
     first=total=prefix.length=0;
     if(++restarts<=2)continue;
     // Continuous invalidation: submit this one pass atomically, as in
     // an ordinary frame. Retain the GPU fence and real error checks.
     try{renderer.autoClear=true;draw()}finally{renderer.autoClear=clear}
     await drain();check(id);return
    }
    total=index;
    await drain();
    if(first>=total)return
   }
  }
  stage('准备校园视野',2);
  await waitFrame();await yieldTask();check(id);
  if(!warmed&&finished){warm(false);warm(true)}
  warmWalk();
  async function finishPrograms(begin,end){
   const count=compiling.size;
   let since=performance.now();
   while(compiling.size){
    if(document.hidden)since=performance.now();
    guard(since);
    const start=performance.now();
    for(const program of compiling){
     if(!program.isReady())continue;
     if(!gl.getProgramParameter(program.program,gl.LINK_STATUS)){
      check(id);
      throw Error('显卡未能完成场景编译，请使用省电重启。')
     }
     // Three also defers the driver log and attribute/uniform locations
     // until first use. Resolve them here, in short slices after linking.
     program.getUniforms?.();
     compiling.delete(program);
     if(performance.now()-start>5)break
    }
    stage('整理光影与建筑',begin+floor((end-begin)*(1-compiling.size/count)));
    if(compiling.size)await yieldTask()
   }
  }
  await finishPrograms(3,15);
  // From this point all sliced renders must refer to one sun and season.
  painting=true;
  const water=prepareCampusView(dt,opts)?.mirrorWater;
  const p=camera.position;
  await paint('日影与树影',16,35,()=>refreshShadow(p,true));
  if(water){
   await paint('湖面与岸边光色',35,56,()=>updateReflections(true,water));
   warmReflection();
   fitVisibleFrame(p)
  }else if(!indoor)updateReflections(true,water);
  stage(season===3?'铺设雪地':'整理草木',water?56:35);
  updateMeadow(p);hedgeTips.update(p);sky.position.copy(p);
  await paint('校道与街景',water?57:36,97,()=>campusSight.draw());
  if(compiling.size)await finishPrograms(97,97);
  stage('调整光色',98);
  campusLens.draw();
  if(campusLens.active)await drain();
  const error=gl.getError();
  if(error!==gl.NO_ERROR)throw Error('WebGL 2 · 0x'+error.toString(16));
  stage('校园已就绪',100);
  metrics.prev=metrics.start=metrics.next=0;
  metrics.cool=performance.now()+2500;
  console.info('CAMPUS READY',JSON.stringify({ms:round(performance.now()-start),width:screenCanvas.width,height:screenCanvas.height,
   quality,shadow:shadowRT?.width||0,mirror:mirrorBuffer?.width||0,batches,maxCalls,maxFaces,programs:renderer.info.programs.length}));
  screenCanvas.dataset.stage='校园漫游';
  finishPoster(panel);ready=true;busy=painting=false;entered=true;
  if(activeScene==='walk')saveProgress();
  const show=welcome;welcome=null;show?.()
 }
 return {take,reset,warm,anticipate,submitted,backlog,focusChanged,whenReady,get painting(){return painting},get lost(){return lost()},
  get pendingEntry(){return !entered},get busy(){return busy||failed}}
})();
