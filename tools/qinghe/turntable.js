// Orthographic inspection with the same skin and lighting as the standing sheet.
function turntable({renderer,scene,camera,unit,model,T,animations}){
  const $=id=>document.getElementById(id);
  const label=$('direction'),host=$('volume'),canvas=renderer.domElement;
  const spin=$('spin'),line=$('lines'),play=$('play'),scrub=$('scrub');
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label','晴禾的三维试样。拖动或按方向键旋转，滚轮缩放。');
  host.replaceChildren(canvas);
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
  renderer.setClearColor(0xfffdfb,1);
  const rad=Math.PI/180;
  const views=[{focus:.845,span:1.86},{focus:1.355,span:.833},{focus:1.504,span:.451}];
  let yaw=0,pitch=0,view=0,zoom=1,last=0,frame=0,hold=null,spinning=false,playing=false;
  let action=null,duration=0;
  const angles=Array.from(document.querySelectorAll('[data-yaw]'));
  const modes=Array.from(document.querySelectorAll('[data-focus]'));
  const mixer=new T.AnimationMixer(model);
  // Pose() sets a light finger curl, etc. Keep that for the printed view
  // only. An omitted glTF channel always means the original bind transform.
  const neutral=[];
  model.traverse(o=>{if(o.isBone)neutral.push([o,o.quaternion.clone()])});
  const wire=new T.MeshBasicMaterial({wireframe:true,color:0x46507a,transparent:true,opacity:.28,depthWrite:false});
  const layers=[];
  model.traverse(o=>{
    if(o.isMesh&&o.name){
      o.frustumCulled=false;
      const m=o.isSkinnedMesh?new T.SkinnedMesh(o.geometry,wire):new T.Mesh(o.geometry,wire);
      if(o.isSkinnedMesh)m.bind(o.skeleton,o.bindMatrix);
      m.visible=false;m.frustumCulled=false;m.renderOrder=4;
      layers.push([o,m]);
    }
  });
  for(const [o,m] of layers)o.add(m);
  function shot(){
    return action&&view===0?{focus:.935,span:2.045}:views[view];
  }
  function draw(){
    if(document.hidden||!host.clientHeight||!host.clientWidth)return;
    const {focus}=shot();
    model.rotation.y=yaw*rad;
    camera.position.set(0,focus+4*Math.sin(pitch*rad),4*Math.cos(pitch*rad));
    camera.lookAt(0,focus,0);
    renderer.render(scene,camera);
    label.textContent=Math.round(((yaw%360)+540)%360-180)+'°';
    for(const button of angles){
      const active=!spinning&&Math.abs(Math.sin((+button.dataset.yaw-yaw)*rad*.5))<.001;
      button.setAttribute('aria-pressed',String(active));
    }
    for(const b of modes)b.setAttribute('aria-pressed',String(+b.dataset.focus===view));
  }
  function size(){
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h)return;
    const span=shot().span/zoom*Math.max(1,(view?.98:action?.92:.48)*h/w);
    renderer.setSize(w,h,false);
    camera.top=span/2;camera.bottom=-camera.top;
    camera.right=camera.top*w/h;camera.left=-camera.right;
    camera.updateProjectionMatrix();
    unit.value=span/canvas.height;
    draw();
  }
  function schedule(){
    spin.textContent=spinning?'暂停旋转':'自动旋转';
    spin.setAttribute('aria-pressed',String(spinning));
    play.textContent=playing?'暂停':'播放';
    if(!playing&&!spinning){
      if(frame)cancelAnimationFrame(frame);
      frame=0;
    }else if(!frame){
      last=performance.now();frame=requestAnimationFrame(tick);
    }
  }
  function stop(){spinning=playing=false;schedule()}
  function stopSpin(){spinning=false;schedule()}
  function seek(time){
    if(action){
      action.enabled=true;action.time=Math.max(0,Math.min(time,duration));
      mixer.update(0);
    }
    scrub.value=time;
    $('time').value=time.toFixed(2)+(action?' / '+duration.toFixed(1):'')+' 秒';
  }
  function select(name,autoplay){
    mixer.stopAllAction();
    const clip=animations.find(c=>c.name===name);
    for(const [joint,q] of neutral){
      if(clip)joint.quaternion.identity();
      else joint.quaternion.copy(q);
    }
    action=clip?mixer.clipAction(clip).reset().setLoop(T.LoopOnce,1):null;
    duration=clip?clip.duration:0;
    if(action){
      action.clampWhenFinished=true;action.play();action.paused=true;
      scrub.max=duration;
    }
    playing=!!action&&autoplay;
    scrub.disabled=play.disabled=!action;
    for(const b of document.querySelectorAll('[data-clip]'))
      b.setAttribute('aria-pressed',String(b.dataset.clip===name));
    seek(0);schedule();size();
  }
  function tick(t){
    const dt=Math.max(0,Math.min(120,t-last));
    if(spinning)yaw-=dt*.024;
    if(playing){
      const next=action.time+dt*.001;
      if(next>=duration){
        // Game samples include noncyclic gestures. Hold their last frame.
        if(action.getClip().name==='lift')seek(next%duration);
        else{playing=false;seek(duration)}
      }else seek(next);
    }
    last=t;draw();
    frame=0;
    if(playing||spinning)frame=requestAnimationFrame(tick);
    if(!playing&&play.textContent==='暂停')schedule();
  }
  const titles={idle:'待机',lift:'抬臂',wave:'挥手',cheer:'欢呼',run:'跑步',bike:'骑行',walk:'行走'};
  for(const clip of animations){
    const b=document.createElement('button');
    b.dataset.clip=clip.name;b.textContent=titles[clip.name]||clip.name;
    b.setAttribute('aria-pressed','false');play.before(b);
  }
  $('motion').hidden=!animations.length;
  for(const b of document.querySelectorAll('[data-clip]'))b.onclick=()=>select(b.dataset.clip,true);
  scrub.oninput=()=>{playing=false;schedule();seek(+scrub.value);draw()};
  play.onclick=()=>{
    if(!action)return;
    if(action.time>=duration)seek(0);
    playing=!playing;schedule();
  };
  spin.onclick=()=>{spinning=!spinning;schedule();draw()};
  line.onclick=()=>{
    for(const [,m] of layers)m.visible=!m.visible;
    line.setAttribute('aria-pressed',String(layers[0][1].visible));draw();
  };
  for(const b of angles)b.onclick=()=>{stopSpin();yaw=+b.dataset.yaw;pitch=0;draw()};
  for(const b of modes)b.onclick=()=>{view=+b.dataset.focus;zoom=1;size()};
  canvas.onpointerdown=e=>{stopSpin();hold=[e.clientX,e.clientY,yaw,pitch];canvas.setPointerCapture(e.pointerId)};
  canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=()=>hold=null;
  canvas.onpointermove=e=>{
    if(!hold)return;
    yaw=hold[2]+.44*(e.clientX-hold[0]);
    pitch=Math.max(-23,Math.min(22,hold[3]+.14*(e.clientY-hold[1])));
    draw();
  };
  canvas.onkeydown=e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();stopSpin();yaw+=e.key==='ArrowRight'?10:-10;draw();
    }
  };
  canvas.onwheel=e=>{e.preventDefault();zoom=Math.min(1.95,Math.max(.69,zoom*Math.exp(-.001*e.deltaY)));size()};
  canvas.ondblclick=()=>{stopSpin();yaw=0;pitch=0;zoom=1;size()};
  new ResizeObserver(size).observe(host);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else size()});
  size();
  return {size,stop};
}
