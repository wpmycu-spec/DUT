// Test-only helpers inserted into a temporary inspector. Nothing is added to
// the exported application. The CPU counts below describe positions and
// triangle submissions for visible static batches, before and after culling.
window.campusProfile=(()=>{
 const samples={
  ...testPts, rainbow:[-397,1.65,-448,-451.11,1.7,-421,64],
  westIn:[-90.1,1.65,160,2,1.67,141,64],
  hill:[-301,1.65,-24,-465,4,-18,64]
 };
 const frustum=new T.Frustum(),matrix=mat4();
 const round2=x=>Math.round(x*100)/100;
 function place(key,tier,periodKey,seasonKey,conserve){
  if(!Object.hasOwn(samples,key))throw Error('Unknown view '+key);
  quality=tier;season=seasonKey;visualOptions.conserve=conserve;
  visualOptions.shadows=visualOptions.meadows=visualOptions.reflections=!conserve;
  const [x,y,z,tx,ty,tz,fov]=samples[key];
  const h=terrain(x,z);
  indoor=x>4000?'room':'';
  elapsed=10;
  setLighting(periodKey);
  resize();gaze(x,h+y,z,tx,h+ty,tz,fov);
  if(Math.abs(camera.aspect-innerWidth/innerHeight)>1e-6)throw Error('Camera and performance viewport differ');
  fitVisible(camera.position);
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
 }
 function staticBudget(selected){
  const byLevel={},byType={};let calls=0,tri=0,active=0;
  function tot(table,k,n,draws){
   const entry=table[k]??={tri:0,calls:0};entry.tri+=n;entry.calls+=draws
  }
  for(const row of savedMeshes){
   const m=row.obj;if(!m.visible||selected&&!selected.has(m))continue;
   active++;
   if(m.frustumCulled&&!frustum.intersectsObject(m))continue;
   const g=m.geometry;
   const full=g.index?.count??g.attributes.position.count;
   const groups=Array.isArray(m.material)?g.groups:null,draws=groups?groups.length:1;
   const count=groups?groups.reduce((s,g)=>s+g.count,0):min(full-g.drawRange.start,g.drawRange.count);
   const n=(m.count??1)*count/3;
   const kind=row.tile?'terrain':m.userData.probeKind?.split(':')[0]??([5,7].includes(row.lod)?'trees':'custom');
   if(!(n>=0&&Number.isFinite(n)))throw Error('Invalid triangle count');
   calls+=draws;tri+=n;tot(byType,kind,n,draws);tot(byLevel,row.lod,n,draws)
  }
  return {tri,calls,active,byLevel,byType}
 }
 function measureCPU(){
  const baseline=staticBudget();
  // Count the actual draw ranges while they are bound. The scene must
  // return to full ranges before another camera or a reference render.
  const render=renderer.render;
  let submissions;
  try{
   renderer.render=()=>{submissions=staticBudget(new Set(staticStage.children))};
   campusSight.draw()
  }finally{renderer.render=render}
  if(baseline.tri<submissions.tri||baseline.calls<submissions.calls)throw Error('Visibility grew');
  submissions.uncut={tri:baseline.tri,calls:baseline.calls};
  for(let j=0;j<3;j++)fitVisible(camera.position);
  const times=[];
  for(let j=0;j<7;j++){
   const t0=performance.now();
   for(let k=0;k<5;k++)fitVisible(camera.position);
   times.push((performance.now()-t0)/5)
  }
  // A stationary camera can reuse distance bands while the screen-space
  // filter still handles turns. Time a short dolly separately, restoring
  // the exact original setup before testing the screen-space filter.
  const moving=[],p=camera.position.clone();
  for(let j=0;j<7;j++){
   const t0=performance.now();
   for(let k=0;k<5;k++){p.x+=.06;fitVisible(p)}
   moving.push((performance.now()-t0)/5)
  }
  fitVisible(camera.position);
  const cover=[],turn=[],heading=camera.quaternion.clone();
  try{
   renderer.render=()=>{};
   for(let j=0;j<7;j++){
    const t0=performance.now();
    for(let k=0;k<5;k++)campusSight.draw();
    cover.push((performance.now()-t0)/5)
   }
   for(let j=0;j<7;j++){
    const t0=performance.now();
    for(let k=0;k<5;k++){
     camera.rotateY(.003);camera.updateMatrixWorld();
     campusSight.draw()
    }
    turn.push((performance.now()-t0)/5)
   }
  }finally{
   camera.quaternion.copy(heading);camera.updateMatrixWorld();
   renderer.render=render
  }
  return {...submissions,fitMs:round2(times.sort((a,b)=>a-b)[3]),moveMs:round2(moving.sort((a,b)=>a-b)[3]),
   sightMs:round2(cover.sort((a,b)=>a-b)[3]),turnMs:round2(turn.sort((a,b)=>a-b)[3])};
 }
 let passes=null;
 function initGL(){
  const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
  const render=renderer.render;
  renderer.render=function(scene,cam){
   const target=renderer.getRenderTarget();
   const v=render.call(renderer,scene,cam);
   const {calls,triangles}=renderer.info.render;
   if(passes)passes.push({pass:!target?'main':cam===sunCam?'shadow':'reflection',tri:triangles,calls});
   return v
  };
  return {vendor:gl.getParameter(ext?ext.UNMASKED_VENDOR_WEBGL:gl.VENDOR),
   device:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),
   api:gl.getParameter(gl.VERSION),maxTexture:maxTex}
 }
 function draw(first=false,dt=.0333){
  const gl=renderer.getContext(),pixels=new Uint8Array(4);
  elapsed+=dt;passes=[];
  const t0=performance.now();
  actualRender(dt,first);
  const submitted=performance.now();
  // A single synchronous pixel read forces completion on deferred GL
  // backends. This deliberately serializes rendering, so is NOT player FPS.
  gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  const end=performance.now(),err=gl.getError();
  if(gl.isContextLost()||err!==gl.NO_ERROR)throw Error('WebGL error '+err);
  if(!passes.length||passes.at(-1).pass!=='main')throw Error('Main frame missing');
  let variety;
  if(first){
   const sample=makeCanvas(26,20),dc=sample.getContext('2d');
   dc.drawImage(screenCanvas,0,0,26,20);
   variety=new Set(new Uint32Array(dc.getImageData(0,0,26,20).data.buffer)).size;
   if(variety<14)throw Error('Blank frame, '+variety+' colours')
  }
  const {geometries,textures}=renderer.info.memory;
  return {submitMs:round2(submitted-t0),completeMs:round2(end-t0),passes,
   geometries,textures,programs:renderer.info.programs.length,variety,
   width:screenCanvas.width,height:screenCanvas.height}
 }
 function compareSight(reference=()=>renderer.render(scene,camera)){
  // Freeze camera, uniforms and animated meshes. Render once with every
  // distance-qualified object and once with the additional screen filter.
  const gl=renderer.getContext(),w=screenCanvas.width,h=screenCanvas.height;
  const old=staticStage.children;
  function capture(draw){
   const rgba=new Uint8Array(w*h*4);
   draw();
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
   const err=gl.getError();
   if(gl.isContextLost()||err)throw Error('WebGL '+err);
   if(old!==staticStage.children)throw Error('Lost static group');
   return {rgba,tri:renderer.info.render.triangles,calls:renderer.info.render.calls}
  }
  const a=capture(campusSight.draw),b=capture(reference);
  let diff=0,peak=0;
  for(let i=0;i<a.rgba.length;i+=4){
   let p=0;
   for(let k=0;k<4;k++)p=max(p,abs(a.rgba[i+k]-b.rgba[i+k]));
   if(p>0)diff++;peak=max(p,peak)
  }
  return {optimized:a.tri,reference:b.tri,savedCalls:b.calls-a.calls,pixels:w*h,diff,peak}
 }
 function compareBoxes(){
  // Same instant and matrices, rerender the main camera with the complete
  // six-sided reference. Count visible differences, including fine railings.
  const gl=renderer.getContext(),w=screenCanvas.width,h=screenCanvas.height;
  const meshes=savedMeshes.map(row=>row.obj).filter(o=>o.visible&&o.material===viewBoxMaterial);
  function capture(){
   const rgba=new Uint8Array(w*h*4);
   renderer.render(scene,camera);
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
   const err=gl.getError();if(err)throw Error('WebGL '+err);
   return {rgba,tri:renderer.info.render.triangles}
  }
  const a=capture();
  for(const m of meshes)m.material=closedMaterial;
  fullBoxDepth(true);
  let b;
  try{b=capture()}finally{
   fullBoxDepth(false);for(const m of meshes)m.material=viewBoxMaterial
  }
  let diff=0,noticeable=0,sum=0;
  for(let i=0;i<a.rgba.length;i+=4){
   let peak=0;for(let k=0;k<3;k++){
    const e=abs(a.rgba[i+k]-b.rgba[i+k]);sum+=e;peak=max(peak,e)
   }
   if(peak>0)diff++;
   if(peak>12)noticeable++
  }
  return {optimized:a.tri,reference:b.tri,pixels:w*h,diff,noticeable,mae:sum/(w*h*3)}
 }

 let errorBound;
 function compareGroves(){
  const gl=renderer.getContext(),w=screenCanvas.width,h=screenCanvas.height;
  const patches=savedMeshes.filter(a=>a.lod===5||a.lod===7).map(a=>a.obj);
  if(!errorBound){
   const point=new T.Vector3();
   let peak=0,peakLeaf=0,coordinates=0;
   for(const mesh of patches){
    const attr=mesh.geometry.attributes.position,world=mesh.userData.reference;
    for(let i=0;i<attr.count;i++){
     point.fromBufferAttribute(attr,i);
     const uv=mesh.geometry.attributes.uv.array,shade=mesh.geometry.attributes.shade.array;
     const leaf=mesh.userData.localPatch&&shade[4*i+3]<230;
     if(leaf){
      const u=uv[2*i],v=uv[2*i+1];
      point.x+=((((u>>3)+4)&7)-4)/7;
      point.y+=((((v>>2)+4)&7)-4)/7;
      point.z+=(((((u>>6)|((v>>3)&4))+4)&7)-4)/7
     }
     point.applyMatrix4(mesh.matrixWorld);
     if(leaf)peakLeaf=max(peakLeaf,abs(point.x-world.getX(i)),abs(point.y-world.getY(i)),abs(point.z-world.getZ(i)));
     peak=max(peak,abs(point.x-world.getX(i)),abs(point.y-world.getY(i)),abs(point.z-world.getZ(i)));
     coordinates+=3
    }
   }
   if(peakLeaf>.00023)throw Error('Leaf position precision '+peakLeaf);
   errorBound={peakWorldMM:peak*1000,peakLeafMM:peakLeaf*1000,coordinates}
  }
  function capture(){
   const rgba=new Uint8Array(w*h*4);
   renderer.render(scene,camera);
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
   const err=gl.getError();if(err||gl.isContextLost())throw Error('WebGL '+err);
   return rgba
  }
  // Both passes use the same off-screen targets, shadows and simulation.
  // Recompute bounds in local space and restore every buffer even on error.
  const a=capture(),stored=[];
  let b;
  try{
   for(const m of patches)if(m.visible){
    const geom=m.geometry;
    stored.push([m,geom.attributes.position,geom.boundingSphere,m.matrix.clone()]);
    geom.setAttribute('position',m.userData.reference);
    geom.boundingSphere=null;geom.computeBoundingSphere();
    m.matrix.identity();m.matrixWorld.identity()
   }
   b=capture()
  }finally{
   for(const [m,position,sphere,matrix] of stored){
    m.geometry.setAttribute('position',position);
    m.geometry.boundingSphere=sphere;
    m.matrix.copy(matrix);m.matrixWorld.copy(matrix)
   }
  }
  let diff=0,noticeable=0,sum=0;
  for(let i=0;i<a.length;i+=4){
   const r=abs(a[i]-b[i]),g=abs(a[i+1]-b[i+1]),b0=abs(a[i+2]-b[i+2]);
   if(r+g+b0)diff++;
   if(max(r,g,b0)>20)noticeable++;
   sum+=r+g+b0
  }
  return {...errorBound,pixels:w*h,diff,noticeable,mae:sum/(w*h*3)}
 }
 return {place,measureCPU,initGL,draw,compareBoxes,compareSight,compareGroves,stats:()=>({mesh:savedMeshes.length,trees:treeList.length,
    signs:signs.length,...shapeStats})}
})();
