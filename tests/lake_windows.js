// Test-only renderer. Keep the real glass, mullions, backing and source draw
// order. Compare identical rays against the same geometry with a nearer depth
// range. This reference camera is never used for playing or exported frames.
window.lakeWindowTest=async (full,qualityLevel,stillWater=false)=>{
 if(full)await initWorld();
 else{
  fitStreetGrades();adjustXishanTerrain();indexCampusRoads();
  await buildXishan(B);await commitGeometry()
 }
 const footprint=world.buildings.find(b=>+b.id===544330656).p;
 const bounds=new T.Box3(),level=B.g(-363,-324)+.08;
 for(const [x,z] of footprint)bounds.expandByPoint(V3(x,0,z));
 bounds.expandByScalar(2);
 const base=B.g(-488,-306);
 bounds.min.y=base+(full?4.25:.25);bounds.max.y=base+19.5;
 const gl=renderer.getContext(),stage=new T.Scene();
 const layouts=new Set([solidMat,viewBoxMaterial,closedMaterial,reflectedPrimitive]);
 if(!full){
  // Only the fragment output changes. Coverage is resolved by WebGL, so
  // the comparison sees fractional strokes as well as entire lost panes.
  for(const m of layouts){
   m.uniforms={...m.uniforms,lo:{value:bounds.min},hi:{value:bounds.max}};
   m.fragmentShader=`
    varying vec4 vC;varying vec3 vP;uniform vec3 lo,hi;
    void main(){
     if(any(lessThan(vP,lo))||any(greaterThan(vP,hi)))discard;
     // The ground-floor cafe occupies only a few percent of the glazing.
     // Measure its three lake-facing windows separately from the upper bays.
     float height=vP.y-lo.y;
     bool cafe=height<3.&&vP.z> -311.&&vP.x> -462.;
     float glass=abs(vC.a*255.-5.)<.5?1.:0.;
     gl_FragColor=vec4(height>=4.?glass:0.,cafe?glass:0.,0.,1.);
    }`
  }
  renderer.setClearColor(0)
 }
 season=3;quality=qualityLevel;setLighting(2);resize();
 const W=gl.drawingBufferWidth,H=gl.drawingBufferHeight;
 const buffer=qualityLevel===2?new T.WebGLRenderTarget(960,600):new T.WebGLRenderTarget(640,384),marks=[];
 // The lakeside windows run along sides 3 to 6 of this footprint. Skip
 // transoms, the north wall and other buildings inside its bounding box.
 // Sample the inner area to exclude the mullions as the camera turns.
 function mark(pos,w,h){
  if(!bounds.containsPoint(pos)||w.length()<.6||h.y<1.5)return;
  for(let i=3;i<=6;i++){
   const [x,z]=footprint[i],[u,v]=footprint[i+1],a=u-x,b=v-z;
   const t=clamp(((pos.x-x)*a+(pos.z-z)*b)/(a*a+b*b),0,1);
   if(hypot(pos.x-x-t*a,pos.z-z-t*b)<2){
    marks.push({pos,w,h});return
   }
  }
 }
 if(full)for(const {obj} of savedMeshes){
  if(!layouts.has(obj.material))continue;
  const {position,finish}=obj.geometry.attributes;
  if(!finish)continue;
  if(obj.isInstancedMesh){
   const m=mat4();
   for(let i=0;i<obj.instanceMatrix.count;i++){
    if(finish.array[i*4+3]!==5)continue;
    obj.getMatrixAt(i,m);
    const front=V3().setFromMatrixColumn(m,2);
    if(front.x>.005&&front.length()<.5)
     mark(V3().setFromMatrixPosition(m).addScaledVector(front,.5),
       V3().setFromMatrixColumn(m,0),V3().setFromMatrixColumn(m,1))
   }
  }else if(obj.geometry.index){
   const idx=obj.geometry.index.array,point=i=>V3().fromBufferAttribute(position,i);
   for(let j=0;j+5<idx.length;j+=3){
    const i=idx[j];
    if(finish.array[i*4+3]!==5||idx[j+3]!==i||idx[j+4]!==idx[j+2])continue;
    const p=point(i),w=point(idx[j+1]).sub(p),h=point(idx[j+5]).sub(p);
    if(w.z<0)mark(p.lerp(point(idx[j+2]),.5),w,h)
   }
  }
 }
 const probe=(cam,target)=>{
  const w=target?target.width:W,h=target?target.height:H;
  const a=V3(Infinity,Infinity,0),b=V3(-Infinity,-Infinity,0);
  for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])
   for(const z of [bounds.min.z,bounds.max.z]){
    const p=V3(x,y,z).project(cam);
    p.set((p.x+1)*w/2,(p.y+1)*h/2,0);a.min(p);b.max(p)
   }
  const x=max(0,floor(a.x)-2),y=max(0,floor(a.y)-2);
  const dx=min(w,Math.ceil(b.x)+2)-x,dy=min(h,Math.ceil(b.y)+2)-y;
  if(dx<=0||dy<=0)throw Error('Dining hall outside the camera');
  fitVisibleFrame(camera.position,!!target);
  stage.children=staticStage.children.filter(m=>layouts.has(m.material));
  const draw=eye=>{
   const pixels=new Uint8Array(dx*dy*4);
   renderer.setRenderTarget(target);
   renderer.setScissor(x,y,dx,dy);renderer.setScissorTest(true);
   renderer.render(stage,eye);
   gl.readPixels(x,y,dx,dy,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   return pixels
  };
  const normal=draw(cam),reference=cam.clone();
  // All corners of this particular hall are beyond 32 m at every pose.
  reference.near=32;reference.updateProjectionMatrix();
  const truth=draw(reference);
  renderer.setScissorTest(false);renderer.setRenderTarget(null);
  let glass=0,loss=0,extra=0,missing=0,cafe=0,cafeError=0;
  for(let i=0;i<truth.length;i+=4){
   const d=truth[i]-normal[i];
   glass+=truth[i];loss+=max(0,d);extra+=max(0,-d);
   cafe+=truth[i+1];cafeError+=abs(truth[i+1]-normal[i+1]);
   if(d>96)missing++
  }
  return {glass:glass/255,loss:loss/255,extra:extra/255,missing,near:cam.near,
          cafe:cafe/255,cafeError:cafeError/255}
 };
 function read(pixels,mirror,eye=camera,width=W,height=H,clip=null){
  const p=V3(),result=[];
  for(const {pos,w,h} of marks){
   let sum=0,n=0;
   for(let i=-6;i<=6;i++)for(let j=-5;j<=5;j++){
    p.copy(pos).addScaledVector(w,i*.06).addScaledVector(h,j*.065);
    if(mirror)p.y=2*level-p.y;
    p.project(eye);
    const x=floor((p.x+1)*width/2),y=floor((p.y+1)*height/2);
    if(x<0||y<0||x>=width||y>=height)continue;
    if(clip&&(x<clip.x||y<clip.y||x>=clip.x+clip.z||y>=clip.y+clip.w))continue;
    const k=4*(y*width+x);
    sum+=.2126*pixels[k]+.7152*pixels[k+1]+.0722*pixels[k+2];n++
   }
   result.push(n===143?round(100*sum/n)/100:null)
  }
  return result
 }
 window.panLake=([pose,delta,index,period])=>{
  const [x,y,z,a,b,c,f]=pose,ground=terrain(x,z);
  const yaw=atan2(a-x,z-c)+delta*deg,r=hypot(a-x,z-c);
  if(!index)setLighting(period);
  elapsed=13.64+(stillWater?0:index/30);
  gaze(x,y+ground,z,x+sin(yaw)*r,b+ground,z-cos(yaw)*r,f);
  let row,png;
  if(full){
   if(stillWater){
    // Change only the view. Keep the sun, scene and waves at one instant
    // and make just the mirror clock eligible for its next real update.
    if(!index){
     prepareCampusView(0,{});refreshShadow(camera.position,true)
    }else mirrorTime=elapsed-.081; // A repeated yaw can reuse the mirror for 80 ms.
    if(!updateReflections(!index))throw Error('Expected fresh mirror');
    fitVisibleFrame(camera.position);renderer.render(streams,camera)
   }else actualRender(index?1/30:.03,!index);
   const pixels=new Uint8Array(W*H*4);
   gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   row={water:read(pixels,true),mirror:uniforms.uMirrorOn.value};
   if(!stillWater)row.main=read(pixels,false);
   // A covered mirror texel is distinct from the animated water in the
   // final frame. Reuse the matrix that produced this particular map.
   if(mirrorBuffer&&row.mirror>0){
    const {width,height}=mirrorBuffer,texels=new Uint8Array(width*height*4);
    renderer.readRenderTargetPixels(mirrorBuffer,0,0,width,height,texels);
    row.reflection=read(texels,false,mirrorCam,width,height,
     mirrorBuffer.scissorTest?mirrorBuffer.scissor:null);
    row.refreshed=mirrorTime===elapsed
   }
   png=screenCanvas.toDataURL('image/png').split(',')[1]
  }else{
   camera.near=.18;camera.updateProjectionMatrix();
   row={main:probe(camera,null)};
   if(qualityLevel){
    aimMirror(camera,level);
    row.reflection=probe(mirrorCam,buffer)
   }
  }
  if(gl.isContextLost()||gl.getError())throw Error('Lake sweep WebGL error');
  return [{delta,...row},png]
 };
 return {W,H,depth:gl.getParameter(gl.DEPTH_BITS),level,marks:marks.map(m=>m.pos.toArray())}
};
