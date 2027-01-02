// Offline card studio. Use the exact deployed meshes, shader paths and poses.
const T=THREE,B={}, {PI,sin,exp,min,max}=Math;
const mix=(a,b,k)=>a+(b-a)*k,clamp=(x,a,b)=>max(a,min(b,x));
const nearAng=(a,b)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a));
const reduceMotion=()=>true,dom=id=>document.getElementById(id);

const castCards=(()=>{
  // Camera orbit, turn back toward the lens, roll, pitch, vertical span
  // in the 165 cm fitting space. Keep both eyes clear of the fringe.
  const cuts={
    qinghe:  [ 15,-9,-2, 1,.541], xiacheng:[ 14,-7, 3,-1,.528],
    yuning:  [-15, 8,-3, 1,.518], zhixia:  [ 11,-6, 2, 1,.516],
    taotao:  [-14, 7, 3,-2,.561], linyue:  [-18,10,-1,-2,.491],
    chenzhou:[ 12,-7, 0, 1,.480], jiangxu: [-16, 8, 2, 0,.491],
    wenyu:   [ 18,-9,-2, 0,.486],
    guard:   [-14, 7, 0, 0,.500], guardF:  [ 12,-6,-1, 0,.515],
    coach:   [ 17,-8, 1,-1,.492], shirt:   [-15, 8, 1, 1,.493],
    chef:    [-12, 6,-1, 0,.510], barista: [ 15,-8,-2, 1,.516],
    baker:   [-14, 7, 2,-1,.522], bride:   [-15, 8, 2, 1,.525],
    groom:   [ 14,-7,-1, 0,.492], alumna:  [ 10,-6, 1, 0,.558],
    graduate:[-11, 7,-1, 0,.524],
    midolan: [  9, 0, 0, 0,.536], gentian: [ -7, 0, 0, 0,.573],
    reen:    [  8, 0, 0, 0,.674], glm:     [ -4, 0, 0, 0,.589],
  };
  let options,stage,camera,figure;
  const rad=T.MathUtils.degToRad;
  const frame=document.createElement('canvas');
  const ctx=frame.getContext('2d',{willReadFrequently:true});
  const proofs=[];
  async function init({cast,models,studies,...settings}){
    options=settings;
    CampusCast.receive(cast,Object.keys(studies).length?studies:null);
    const loading=[CampusCast.load()];
    if(models.midolan){Midolan.receive(models.midolan);loading.push(Midolan.load())}
    if(models.glm){Glm.receive(models.glm);loading.push(Glm.load())}
    if(!(await Promise.all(loading)).every(Boolean))throw Error('Incomplete cast');
    studio=stage=portraitStudio();
    stage.stage.visible=stage.ring.visible=false;
    stage.r.setClearColor(0,0);
    camera=new T.OrthographicCamera(-1,1,1,-1,.01,12);
  }

  async function pose(key){
    if(figure){figure.dispose();figure=null}
    stage.model.update([],0,0);
    const person=CampusCast.get(key);
    const [angle,turn,roll,nod,span]=cuts[key];
    let actor,scale=1,eye;
    if(CampusCast.isGuest(key)){
      if(person.key!==key)throw Error('Missing guest '+key);
      // Hold the authored opening gesture at the point of finger contact.
      const heart=key==='glm';
      const player={id:'self',x:0,y:0,z:0,yaw:0,look:person.look,character:key,color:person.color,
        action:'idle',motion:heart?'heart':'idle',motionId:1,inspectFace:true,
        motionTime:heart?1.65:0,expression:heart?'auto':'open'};
      for(let i=1;i<=3;i++)stage.model.update([player],i/60,1/60);
      actor=stage.model.actor('self');
      eye=person.eye??1.466;
      scale=studentModelScale((person.look>>>10)&7);
    }else{
      // The same campus rig drives all students, staff and ceremony outfits.
      figure=CampusCast.actor(key,{studio:true});
      actor=figure.mesh;stage.s.add(actor);
      figure.pose({time:0,dt:0,blink:0,head:[rad(nod),rad(turn),rad(roll)]});
      eye=figure.eye;
    }
    const pending=new Set();
    actor.traverse(o=>{
      const ready=o.material?.map?.userData?.ready;
      if(ready)pending.add(ready);
    });
    await Promise.all(pending);
    stage.s.updateMatrixWorld(true);
    const focus=new T.Vector3();
    if(!studioHead(actor,key,eye,focus)||!Number.isFinite(focus.y)||focus.y<1||focus.y>2)
      throw Error('Missing focus on '+key);
    return {focus,scale,span,angle:rad(angle)};
  }

  function draw({focus,angle},width,height,span,y,ratio){
    stage.r.setDrawingBufferSize(width,height,ratio);
    const h=span*.5,w=h*width/height;
    camera.left=-w;camera.right=w;camera.top=h;camera.bottom=-h;
    camera.position.set(focus.x-4*sin(angle),y,focus.z+4*Math.cos(angle));
    camera.lookAt(focus.x,y,focus.z);camera.updateProjectionMatrix();
    stage.r.render(stage.s,camera);
    const gl=stage.r.getContext();
    if(gl.isContextLost()||gl.getError()||stage.r.info.render.triangles<100)throw Error('Card render failed');
    frame.width=width;frame.height=height;
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(stage.r.domElement,0,0,width,height);
  }

  function bounds(){
    const {width:w,height:h}=frame;
    const data=ctx.getImageData(0,0,w,h).data;
    let top=h,last=0,count=0;
    for(let a=3;a<data.length;a+=4)if(data[a]>32){
      const row=Math.floor(a/(4*w));
      top=min(row,top);last=max(row,last);count++;
    }
    return {top,last,count};
  }

  async function capture(key){
    const profile=await pose(key);
    const {scale,span,focus}=profile;
    // Measure the top of the posed silhouette, including hats, horns,
    // ahoge and flyaways. No background matting or image-space warps.
    draw(profile,432,512,.90*scale,focus.y,1);
    const edge=bounds().top;
    if(edge<2||edge>=256)throw Error('Invalid crown measurement '+key);
    const above=(.5-edge/512)*.90;
    const top=focus.y+above*scale;
    const wide=['gentian','reen','glm'].includes(key);
    const [width,height]=wide?[360,432]:[288,336];
    const images={};
    let margin;
    async function shoot(kind,w,h,field,ratio){
      const room=kind==='card'?.043:.051;
      draw(profile,w,h,field*scale,top-(.5-room)*field*scale,ratio);
      const data=frame.toDataURL('image/webp',.955);
      if(!data.startsWith('data:image/webp;base64,'))throw Error('WebP unavailable');
      const img=new Image();
      img.src=data;await img.decode();
      // Check decoded alpha at final asset resolution, after compression.
      ctx.clearRect(0,0,w,h);ctx.drawImage(img,0,0);
      const box=bounds();
      if(box.top<h*.024||box.top>h*.076||box.last<h*.975||box.count<w*h*.105)
        throw Error('Framing '+key+' '+kind+' '+JSON.stringify(box));
      images[kind]=data.split(',')[1];
      if(kind==='card'){
        margin=box.top;
        if(options.sheet)proofs.push({img,key});
      }
    }
    const field=max(span,above/.439);
    await shoot('card',width,height,field,3);
    if(options.album)await shoot('bust',672,736,field+.115,2);
    return {images,margin,size:width+'x'+height};
  }

  function finish(){
    if(figure)figure.dispose();
    discardStudio();
    const sheets={};
    for(let start=0;start<proofs.length;start+=12){
      const group=proofs.slice(start,start+12);
      frame.width=240*min(group.length,4);frame.height=320*Math.ceil(group.length/4);
      ctx.fillStyle='#fcfbf8';ctx.fillRect(0,0,frame.width,frame.height);
      ctx.font='500 16px "Microsoft YaHei",sans-serif';
      for(const [i,{img,key}] of group.entries()){
        const x=(i%4)*240,y=Math.floor(i/4)*320;
        const width=280*img.width/img.height;
        ctx.fillStyle='#e4edf3';ctx.fillRect(x,y,240,280);
        ctx.imageSmoothingQuality='high';
        ctx.drawImage(img,x+(240-width)*.5,y,width,280);
        ctx.fillStyle='#203345';ctx.fillText(options.names[key]+'   '+key,x+14,y+305);
      }
      sheets['cards-'+(1+start/12)]=frame.toDataURL().split(',')[1];
    }
    return sheets;
  }
  return {init,capture,finish};
})();
