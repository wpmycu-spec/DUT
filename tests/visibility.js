// This oracle inspects the unsorted mesh records independently of the
// renderer's packed culling index. Check actual attachments as well as flags.
window.inspectVisibility=()=>{
 const before={quality,night,season,options:{...visualOptions}},p=V3();
 let views=0,checks=0,active=0,smallest=Infinity,largest=0;
 const r=randomSeed(115827),placement=mat4();
 const fail=(i,why)=>{throw Error('View '+views+' mesh '+i+': '+why)};
 // Check the apparent size of each flower bed from its raw instance
 // transforms. Reuse this independent result over all lens changes.
 const plants=new Map();
 for(const [id,row] of savedMeshes.entries()){
  const o=row.obj,kind=o.userData.probeKind;
  if((row.lod===5||row.lod===7)&&row.rounded)fail(id,'canopy cell overlaps rounded detail');
  if(!kind?.startsWith('dut-plant-'))continue;
  let radius=0;
  for(let j=0;j<o.count;j++){
   o.getMatrixAt(j,placement);
   radius=Math.max(radius,placement.getMaxScaleOnAxis())
  }
  const name=kind.slice(10);
  const scale=name==='mophead'?3.92:name==='bloom'?8.81:name==='fan'?3.926:
    name==='cypress'||name==='spire'||name==='privet'?clamp(6.4/radius,3.23,7.18):
    name==='boxwood'?clamp(4.18/radius,3.75,6.34):
    name==='juniper'?clamp(3.146/radius,2.24,6.07):clamp(1.921/radius,1.5,5.81);
  if(!(abs(row.plantScale-scale)<1e-6))fail(id,'bad plant size '+name);
  if(row.rounded.some(g=>g.drawRange.count!==Infinity))fail(id,'clipped foliage');
  plants.set(o,scale)
 }
 if(plants.size<100)fail(-1,'insufficient plants');
 // Measure the radius using the original world matrices, including
 // horizontal rails where the tall column is almost parallel to X.
 const curved=new Map(),roots=new Map(),axis=V3();
 for(const [id,row] of savedMeshes.entries()){
  const o=row.obj,kind=o.userData.probeKind,wood=o.geometry.attributes.wood;
  const guard=kind==='tree-guard',pole=kind?.startsWith('lamp-road-');
  const goal=kind?.startsWith('goal-');
  if(!row.rounded||row.x>=3800||!wood&&!guard&&!pole&&!goal&&!/^(o\d+$|c:)/.test(kind))continue;
  let scale,radius=0;
  if(goal)scale=4.64;
  else if(wood||guard||pole){
   const centres=[];
   for(let j=0;j<o.count;j++){
    o.getMatrixAt(j,placement);
    centres.push([placement.elements[12],placement.elements[14]])
   }
   roots.set(o,centres);
   scale=pole?4.05:guard?7.61:Math.round(255*wood.getW(0))%16===7?4.14:5.22
  }else if(kind.endsWith(':limb')){
   scale=kind.startsWith('c:5:')?7.63:4.47
  }else{
   for(let j=0;j<o.count;j++){
    o.getMatrixAt(j,placement);
    for(let k=0;k<3;k++)if(kind[0]==='o'||k!==1)
     radius=Math.max(radius,axis.setFromMatrixColumn(placement,k).length())
   }
   scale=clamp(.634/(radius+.035),1.32,10.15)
  }
  if(!(abs(row.curveScale-scale)<1e-6))fail(id,'apparent size of '+kind);
  curved.set(o,scale)
 }
 if(curved.size<100||roots.size<10)fail(-1,'missing curved models or tree trunks');
 function compare(x,y,z,mirror){
  p.set(x,y,z);fitVisible(p,mirror);views++;
  const attached=staticStage.children;
  let size=0;
  const h=y-terrain(x,z),inside=x>4000,s=visualOptions.conserve;
  const q=quality,k=visualOptions.distance;
  const base=[490,757,1030][q];
  const grove=mirror?125:(s?79:[123,188,271][q])*k;
  const farRange=(s?374:base)+3.3*h;
  const treeline=q?730+h*2:387+min(max(0,h-12)*2.6,483);
  const limits=mirror?[287,91,47,135,500,250,80,302,222]:[
   k===1?farRange:max(351,k*farRange),k*(s?70:q?187:104),k*(s?33:q?98:56),
   k*(q?246:152),max(1280,base+h*4.4),grove+128,k*(q?93:56),
   k===1?treeline:max(grove+128,k*treeline),max(315,k*[315,395,472][q])
  ];
  const detail=mirror?1.36:(s?1.47:[1,.64,.39][q])/k;
  for(let i=0;i<savedMeshes.length;i++){
   const a=savedMeshes[i],o=a.obj;
   const dist=Math.hypot(a.x-x,a.y-y,a.z-z);
   let ok=inside?a.x>4000&&Math.abs(a.x-x)<38:
     a.x<4000&&(a.tile!=null||dist<limits[a.lod]+a.r);
   if(a.lod===5||a.lod===7){
    const far=(x-a.cellX)**2+(z-a.cellZ)**2+h*h*.52>grove**2;
    ok=ok&&!inside&&far===(a.lod===7)
   }
   if(ok&&o.userData.probeKind==='air-guard'){
    let nearest=Infinity;
    for(let j=0;j<o.count;j++){
     o.getMatrixAt(j,placement);
     const origin=axis.setFromMatrixPosition(placement);
     nearest=Math.min(nearest,origin.distanceTo(p)/placement.getMaxScaleOnAxis())
    }
    const metric=nearest*detail;
    ok=metric<=21.2;
    const band=metric>10.2?2:!q||metric>4.7?1:0;
    if(ok&&o.geometry!==a.rounded[band])fail(i,'fan detail or altitude')
   }
   if(o.visible!==ok||o.parent!==(ok?staticStage:null))fail(i,'attachment or visible flag');
   checks++;
   if(!ok)continue;
   if(attached[size++]!==o)fail(i,'missing, duplicated or reordered');
   if(!o.matrixWorld.equals(o.matrix))fail(i,'local transform');
   if(!inside&&a.tile){
    const b=a.tile,metric=detail*Math.hypot(max(0,abs(b.x-x)-b.w),max(0,abs(b.z-z)-b.h),max(0,h*.72-25));
    const level=[125,238,462,850,Infinity].findIndex(t=>metric<t);
    if(o.geometry.index!==b.levels[level])fail(i,'terrain tessellation')
   }
   if(!inside&&(a.lod===5||a.lod===7)){
    const g=o.geometry,draw=g.drawRange,full=g.attributes.position.count/4*6;
    if(a.lod===5&&(!Number.isInteger(a.bareCount)||!a.bareCount||a.bareCount%6||a.bareCount>full))fail(i,'winter tree count');
    const need=a.lod===5&&season===3?a.bareCount:full;
    if(need>g.index.count||draw.start!==0||draw.count!==need)fail(i,'seasonal foliage range')
   }
   if(!inside&&a.rounded&&o.userData.probeKind!=='air-guard'){
    const loan=o.userData.poolKind!=null;
    let edge=max(0,dist-(loan?.54:a.r));
    const stems=roots.get(o);
    if(stems){
     let nearest=Infinity;
     for(const [u,v] of stems)nearest=min(nearest,Math.hypot(u-x,v-z));
     edge=max(edge,nearest-.8)
    }
    const d=detail*edge*(plants.get(o)||curved.get(o)||1);
    const [near,medium,far]=loan?[1.0625,3,7.375]:o.userData.parked===3?[3.4,9.6,23.6]:
      o.userData.parked===2?[68/7,192/7,472/7]:o.userData.parked!=null?[6.8,19.2,47.2]:[17,48,118];
    let level=d>far?3:d>medium?2:d>near||!q&&a.lod?1:0;
    if(!level&&['lamp-frame','lamp-glass','bench-iron'].includes(o.userData.probeKind)){
     let nearby=false;
     for(let n=0;n<o.count;n++){
      o.getMatrixAt(n,placement);
      if(Math.hypot(placement.elements[12]-x,placement.elements[14]-z)<=17)nearby=true;
     }
     if(!nearby)level=1;
    }
    if(!level&&q===2&&!s&&!mirror&&a.rounded[4]&&o.userData.probeKind==='dut-plant-shrub'){
     for(let n=0;n<o.count;n++){
      o.getMatrixAt(n,placement);
      if(axis.setFromMatrixPosition(placement).distanceTo(p)<Math.sqrt(26)){
       level=4;break
      }
     }
    }
    if(o.geometry!==a.rounded[level])fail(i,'curved details')
   }
  }
  if(attached.length!==size||!size)fail(-1,'invalid child count '+size);
  for(const light of lightMeshes)if(light.visible!==(!mirror&&night>.02))fail(-1,'lamp');
  active+=size;smallest=min(smallest,size);largest=max(largest,size)
 }
 try{
  // Zoom without moving the camera, make a mirror round trip and zoom
  // back out. The lens must participate in both saved selection keys.
  const loan=savedMeshes.find(row=>row.obj.userData.poolKind===4);
  if(!loan)fail(-1,'no helmet rental');
  const oldEye=bandEye.clone(),projection=camera.projectionMatrix.clone(),oldScene=activeScene;
  try{
   activeScene='walk';quality=2;visualOptions.distance=1;visualOptions.conserve=false;
   p.set(loan.x+9.8,loan.y,loan.z);
   for(const [fov,mirror,expected] of [
     [65,false,2],[14,false,0],[14,true,3],[14,false,0],
     [14,true,3],[65,false,2],[14,false,0],[65,false,2]
   ]){
    camera.projectionMatrix.elements[5]=1/Math.tan(fov*Math.PI/360);
    fitVisibleFrame(p,mirror);
    if(!loan.obj.visible||loan.obj.geometry!==loan.rounded[expected])fail(-1,'rental zoom '+fov+'/'+mirror);
   }
  }finally{
   bandEye.copy(oldEye);camera.projectionMatrix.copy(projection);activeScene=oldScene
  }
  // Repeated views, including lamps or winter changes without a camera
  // move. Cross the distance-cache boundary from both sides, preserving
  // scene order during the normal / reflected / normal sequence.
  quality=0;season=1;night=0;
  visualOptions.conserve=false;visualOptions.distance=1;
  for(const key of ['main','lake','read']){
   const [x,eye,z]=testPts[key],y=terrain(x,z)+eye;
   compare(x,y,z,false);compare(x,y,z,false);
   night=1-night;compare(x,y,z,false);
   season=season===3?1:3;compare(x,y,z,false);
   if(x>4000){
    for(const d of [2,10,5,0])compare(x+d,y,z,false);
    continue
   }
   for(const d of [.01,1,7,16,19.999,20,20.001,22,13,1,0]){
    compare(x+d,terrain(x+d,z)+eye,z,false)
   }
   compare(x,y+3.4,z,false);compare(x,y,z,true);compare(x,y,z,false)
  }
  for(const q of [0,1,2]){
   quality=q;
   for(const range of [.65,1,1.2]){
    visualOptions.distance=range;
    for(const key of ['west','main','lake','lake2','bird','bc','road','read','class','field','gym','labroom']){
     season=views%4;
     visualOptions.conserve=r()<.31;night=r()>.5?1:0;
     const [x,y,z]=testPts[key],h=terrain(x,z)+y;
     compare(x,h,z,false);
     if(key.startsWith('lake')){
      // Reuse both selections, then invalidate one while the other is
      // current. Check every attachment, level and draw range on return.
      compare(x,h,z,true);compare(x,h,z,false);compare(x,h,z,true);
      visualOptions.distance=range===1?.65:1;
      compare(x,h,z,false);compare(x,h,z,true);
      visualOptions.distance=range;season=3;
      compare(x,h,z,false);compare(x,h,z,true);compare(x,h,z,false)
     }
    }
    for(let i=0;i<7;i++){
     const x=-1200+1800*r(),z=-905+1400*r();
     compare(x,terrain(x,z)+r()**4*470,z,i%3===0)
    }
   }
  }
 }finally{
  quality=before.quality;night=before.night;season=before.season;Object.assign(visualOptions,before.options)
 }
 return {views,checks,active,smallest,largest,parking:inspectParking(),foliage:inspectCanopies()}
};

// Clip the surface polygons against the six homogeneous camera halfspaces.
// Production uses triangle outcodes. This slower, separate implementation
// guards against a false negative when a bank or the viewer is over water.
window.inspectMirrors=()=>{
 const saved={indoor,quality,season,reflections:visualOptions.reflections};
 const cam=new T.PerspectiveCamera(65,1.8,.045,5200);
 let views=0,old=0,active=0,visible=0,patches=0;
 const pv=new T.Matrix4();
 const exact=s=>{
  let p=s.p.map(([x,z])=>new T.Vector4(x,s.y,z,1).applyMatrix4(pv));
  for(const i of ['x','y','z'])for(const dir of [-1,1]){
   const poly=[];
   for(let j=0;j<p.length;j++){
    const a=p[j],b=p[(j+1)%p.length],u=a.w+a[i]*dir,v=b.w+b[i]*dir;
    if(u>=0)poly.push(a);
    if((u<0)!==(v<0))poly.push(a.clone().lerp(b,u/(u-v)))
   }
   p=poly;if(!p.length)return false
  }
  return p.length>=3
 };
 const inspect=()=>{
  cam.updateMatrixWorld();pv.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
  views++;
  const p=cam.position,target=mirrorTarget(cam);
  let usedToDraw=false;
  for(const a of ponds){
   const dist=hypot(max(0,abs(p.x-a.x)-a.w*.5),max(0,abs(p.z-a.z)-a.d*.5));
   if(dist>=min(165,a.localRadius||Infinity)||p.y<=a.y||p.y>=104)continue;
   usedToDraw=true;patches++;
   if(!exact(a))continue;
   visible++;
   if(!waterInView(a,waterView))throw Error('Clipped visible water near '+[a.x,a.z])
  }
  if(usedToDraw)old++;
  if(target){
   if(!usedToDraw||target.y>=p.y||!(target.strength>0&&target.strength<=1))throw Error('Invalid water surface');
   active++
  }
  return target
 };
 try{
  quality=1;indoor='';season=1;visualOptions.reflections=true;
  for(const a of ponds)if(!a.waterIndices.length||a.area<=0)throw Error('Missing water mesh');
  for(const aspect of [.49,1.8]){
   cam.aspect=aspect;cam.updateProjectionMatrix();
   for(const [x,y,z,tx,ty,tz] of Object.values(testPts)){
    if(x>4000)continue;
    const h=terrain(x,z);
    cam.position.set(x,h+y,z);cam.lookAt(tx,h+ty,tz);inspect();
    for(let k=0;k<8;k++){
     cam.lookAt(x+cos(k*PI/4),h+y+(k%3-1)*.41,z+sin(k*PI/4));inspect()
    }
   }
   const [x,y,z,tx,ty,tz]=testPts.lake,h=terrain(x,z);
   cam.position.set(x,h+y,z);cam.lookAt(tx,h+ty,tz);
   if(!inspect())throw Error('Missing lake reflections');
   cam.lookAt(x,h+y+1,z+.01);
   if(inspect())throw Error('Upward camera should skip the mirror');
  }
  // East-bank PC camera looking back at the path. The long triangles
  // straddle different frustum planes but miss the image completely.
  cam.aspect=16/9;cam.fov=35.6;cam.near=.18;cam.updateProjectionMatrix();
  cam.position.set(-329.56,terrain(-329.56,-313.63)+1.663,-313.63);
  cam.rotation.set(-26*deg,195*deg,0,'YXZ');
  if(inspect())throw Error('Rendered a lake reflection when looking at the dry path');
  cam.lookAt(-390.21,cam.position.y+2.247,-338.9);
  if(!inspect())throw Error('No lake reflection on turning back');
  visualOptions.reflections=false;
  if(mirrorTarget(cam))throw Error('Disabled mirror still active');
  if(!active||old<=active||!visible)throw Error('Missing mirror coverage');
  return {views,old,active,visible,patches}
 }finally{
  indoor=saved.indoor;quality=saved.quality;season=saved.season;visualOptions.reflections=saved.reflections
 }
};

// Parked bodies must share the road fleet's vertex buffers. A distant
// change of index buffer must not remove a whole wheel or an entire car.
function inspectParking(){
 const kinds=new Map(),matrix=new T.Matrix4(),point=new T.Vector3(),cars=[0,0,0,0],levels=[];
 let gap=0,sinking=0,tyres=0,rows=0;
 const outliers=[];
 for(const a of savedMeshes){
  const obj=a.obj,k=obj.userData.parked;
  if(k==null)continue;
  rows++;
  const ensure=(ok,why)=>{if(!ok)throw Error(obj.name+' '+why)};
  ensure(obj.isInstancedMesh&&obj.count&&obj.instanceColor?.count===obj.count,'instance count');
  ensure(a.rounded?.length===4,'missing detail levels');
  const attr=obj.geometry.attributes;
  if(kinds.has(k))ensure(attr.position===kinds.get(k),'duplicate geometry');
  else{
   kinds.set(k,attr.position);
   const counts=levels[k]=a.rounded.map(g=>g.index.count/3);
   ensure(counts[0]>counts[1]&&counts[1]>counts[2]&&counts[2]>counts[3],'trim counts '+counts);
   for(const g of a.rounded){
    const wheels=new Set();
    ensure(g.attributes.position===attr.position,'contact geometry');
    for(const id of g.index.array){
     ensure(id<attr.position.count,'draw range');
     if(attr.axle.getW(id)>0)wheels.add(attr.axle.getX(id)+'/'+attr.axle.getZ(id));
    }
    ensure(wheels.size===(k===3?2:4),'wheel count')
   }
  }
  for(let i=0;i<obj.count;i++){
   ensure(attr.motion.getZ(i)<0&&attr.motion.getX(i)===0,'motion');
   obj.getMatrixAt(i,matrix);
   ensure(matrix.determinant()>.89&&matrix.determinant()<1.03,'invalid body scale');
   point.setFromMatrixPosition(matrix);
   ensure(!passable(point.x,point.z,.21,point.y),'missing collision at '+[point.x,point.z]);
   cars[k]++;
   for(const x of (k===3?[0]:[-1,1]))for(const z of (k===3?[-.579,.579]:k===2?[-1.723,1.667]:[-1.385,1.368])){
    point.set(x*(k===2?.883:.847),k===3?.001:.002,z).applyMatrix4(matrix);
    const d=point.y-floorAt(point.x,point.z,point.y);
    tyres++;gap=max(gap,d);sinking=min(sinking,d);
    if(abs(d)>(k===3?.006:.034))outliers.push([point.x,point.z,d].map(v=>round(v*1000)/1000))
   }
  }
 }
 if(cars[0]+cars[1]!==B.mobility.cars||cars[2]!==B.mobility.shuttles||kinds.size!==4||cars[3]!==27)throw Error('Incomplete parking list '+cars);
 if(outliers.length)throw Error('Parking contact exceeds tolerance '+JSON.stringify(outliers.slice(0,8)));
 return {cars,rows,levels,tyres,gap,sinking}
}

function inspectCanopies(){
 let shared,cards=0,packed=0,patches=0,ss=0;
 const v=new T.Vector3();
 let proxies=0;
 for(const row of savedMeshes){
  if(row.lod!==5&&row.lod!==7)continue;
  const mesh=row.obj,g=mesh.geometry,attr=g.attributes.position;
  if(shared&&shared!==g.index)throw Error('Duplicate grove index');
  shared=g.index;patches++;
  if(mesh.userData.localPatch){
   if(!(attr.array instanceof Int16Array)||attr.normalized)throw Error('Bad local positions');
   packed++
  }
  if(attr.count%4||attr.count!==g.attributes.shade.count||attr.count!==g.attributes.uv.count)throw Error('Card allocation');
  // A leaf card has four corners of one tile, optionally flipped.
  // Proxy stems use the same bytes as a single full-precision horizontal
  // coordinate and the two otherwise unused shade markers for height.
  const uv=g.attributes.uv,u=uv.array,shade=g.attributes.shade.array;
  if(!(u instanceof Uint8Array)||uv.normalized||uv.itemSize!==2)throw Error('Unpacked grove UV');
  for(let p=0;p<u.length;p+=8){
   const k=2*p+3,s=shade[k];
   if(s===254){
    proxies++;
    const a=u[p]*256+u[p+1],b=u[p+2]*256+u[p+3],c=u[p+4]*256+u[p+5],d=u[p+6]*256+u[p+7];
    if(shade[k+4]!==254||shade[k+8]!==255||shade[k+12]!==255||
       !(a<d&&d<32768&&32768<=c&&c<b)||a+b!==65535||c+d!==65535)throw Error('Grove stem encoding')
   }else{
    const x=u[p]&7,y=u[p+1]&3;
    if(s>=192||shade[k+4]!==s||shade[k+8]!==s||shade[k+12]!==s||
       y>2||(y&1)||(u[p+2]&7)!==(x^1)||(u[p+3]&3)!==y||(u[p+4]&7)!==(x^1)||
       (u[p+5]&3)!==y+1||(u[p+6]&7)!==x||(u[p+7]&3)!==y+1)throw Error('Grove tile encoding');
    for(let i=p;i<p+8;i+=2){
     const dx=(u[i]>>3)&7,dy=(u[i+1]>>2)&7,dz=(u[i]>>6)|((u[i+1]>>3)&4);
     // The next bit belongs to the winter draw range. Check all four
     // corners, including near-only sprays after the last dormant fork.
     const seasonal=row.lod===5&&p/8*6>=row.bareCount;
     if((u[i+1]>>6)!==+seasonal)throw Error('Grove seasonal flag');
     if(dx===4||dy===4||dz===4)throw Error('Grove precision bits')
    }
   }
  }
  const end=attr.count*1.5;
  if(end>g.index.count||g.index.array[end-1]!==attr.count-1)throw Error('Grove draw prefix');
  if(row.lod===5&&row.fullCount!==end)throw Error('Wrong leaf count');
  for(let k=0;k<attr.count;k++){
   v.fromBufferAttribute(attr,k).applyMatrix4(mesh.matrixWorld);
   if(!((v.x-row.x)**2+(v.y-row.y)**2+(v.z-row.z)**2<=(row.r+.0002)**2))throw Error('Outside foliage sphere');
   if(abs(v.x-row.cellX)>80||abs(v.z-row.cellZ)>80||v.y< -42||v.y>170)throw Error('Misplaced grove');
  }
  cards+=attr.count/4;ss+=attr.array.byteLength
 }
 if(patches<200||packed/patches<.95||cards<350000)throw Error('Incomplete grove data');
 if(proxies!==treeList.length*2)throw Error('Grove stem count');
 return {patches,packed,cards,proxies,bytes:ss+shared.array.byteLength}
}

// A rolling plan must look the same from either approach. Recreate it from
// scratch after every shift, checking all RGBA channels including contact AO.
window.inspectGroundCache=()=>{
 const w=closeSurface.width,ctx=closeSurface.getContext('2d',{willReadFrequently:true});
 const read=()=>new Uint32Array(ctx.getImageData(0,0,w,w).data.buffer);
 if(closeTex.wrapS!==T.RepeatWrapping||closeTex.wrapT!==T.RepeatWrapping)throw Error('Expected repeating local plan');
 let views=0;
 for(const [x,z] of [[0,72],[24,72],[0,72],[-24,48],[-48,24],[-24,48],[-312,-360],[-312,-384],[-336,-360],[-480,-288],[-456,-312]]){
  detailPlan({x,z});
  const v=closeTex.version,actual=read();
  detailPlan({x:x+15.9,z:z-15.9});detailPlan({x:5000,z:0});
  if(closeTex.version!==v)throw Error('Unnecessary ground refresh');
  closeCentre.set(10000,10000);
  detailPlan({x,z});
  if(closeTex.version===v||closeCentre.x!==x||closeCentre.y!==z)throw Error('Missed ground refresh');
  const fresh=read();
  for(let j=0;j<fresh.length;j++)if(actual[j]!==fresh[j])throw Error('Changed plan pixel '+[x,z,j]);
  views++;
 }
 return {width:w,views,pixels:views*w*w}
};

// Light-quality reflections use a cached all-around skyline. Test the
// second profile during a walk, plus sensor turns and energy-saving options.
window.inspectShore=()=>{
 if(tinyDevice)return {tinyDevice:true};
 const saved={quality,indoor,elapsed,options:{...visualOptions},cam:camera.clone(),map:uniforms.uMirrorMap.value};
 const state=uniforms.uShore.value,shore=state.clone();
 const [x,y,z,tx,ty,tz,fov]=testPts.lake;
 function view(d=0,turn=0){
  const h=terrain(x,z+d);
  gaze(x,h+y,z+d,tx,h+ty,tz+turn,fov);lowWaterline.update(camera.position)
 }
 try{
  quality=0;indoor='';visualOptions.reflections=true;visualOptions.conserve=false;
  view();
  const map=uniforms.uMirrorMap.value;
  if(!map?.isDataTexture||state.x< -1e3)throw Error('Missing skyline');
  const arch=uniforms.uBridgeArch.value,frame=uniforms.uBridgeFrame.value,deck=uniforms.uBridgeDeck.value;
  if(state.z!==1||frame.x!==B.rainbow.x||frame.y!==B.rainbow.z||deck.z!==B.rainbow.deckY||
     Math.abs(arch.y-arch.z*B.rainbow.span**2-B.rainbow.foot)>.001||uniforms.uPavilionRoof.value.w<=0)
   throw Error('Lake landmarks do not match their model frames');
  const v=map.version;
  for(let i=-7;i<=7;i++)view(0,i);
  if(map.version!==v)throw Error('Skyline changed when turning');
  elapsed+=.5;view(3);
  if(map.version!==v+1)throw Error('Missed shore update');
  const a=state.y;
  elapsed+=.1;view(3);
  if(!(state.y>0&&state.y<1&&state.y!==a))throw Error('No shore interpolation');
  const {data,width,height}=map.image;
  let opaque=0,leaves=0;
  for(let i=0;i<data.length;i+=4){
   if(data[i+3]>100)opaque++;
   if(data[i+1]>90)leaves++;
  }
  if(!leaves||leaves>=opaque||opaque===width*height)throw Error('Expected both buildings and trees on shore');
  // Independent column-by-column reference. The real pass now advances
  // in range order and writes packed words. Verify all four channels,
  // including the open gaps between the pavement and the leaves.
  const occ=uniforms.uOcc.value.image,rows=height/2;
  const grade=code=>code<=193?(code-64)/3:43+(code-193)*5/3;
  for(let code=0;code<256;code++){
   if(Math.abs(skylineGrade(code)-grade(code))>1e-9)throw Error('Shore elevation code '+code)
  }
  const ref=new Uint8Array(rows*width*4),eye=camera.position;
  const above=max(.16,eye.y-state.x);
  for(let i=0;i<width;i++){
   const angle=(i+.5)*TAU/width;
   const dx=cos(angle)*occ.width/2560,dz=-sin(angle)*occ.height/2200;
   for(let d=262;d>5;d-=d>125?4.19:2.48){
    const x=floor((eye.x+1500)*occ.width/2560+d*dx),z=floor((840-eye.z)*occ.height/2200+d*dz);
    if(x<0||x>=occ.width||z<0||z>=occ.height)continue;
    const k=4*(z*occ.width+x),ground=grade(occ.data[k+3])-state.x;
    const tree=occ.data[k+1]/7,roof=occ.data[k]>5?occ.data[k]/2.7:0;
    if(ground<.38&&!tree&&!roof)continue;
    const hue=roof?occ.data[k+2]:0;
    const row=h=>round(sqrt((above+max(0,h))*(rows*rows/.64/d)));
    const stop=min(rows,row(ground+max(tree,roof)));
    for(let j=row(0);j<stop;j++){
     const leaf=tree&&j>=row(ground+tree*.28);
     if(!leaf&&!roof&&j>=row(ground))continue;
     ref.set(leaf?[119+tree*2,255,0,213]:[roof?135+hue%37:98,0,hue,238],4*(j*width+i))
    }
   }
  }
  const start=(1-a)*ref.length;
  if(!ref.every((value,i)=>value===data[start+i]))throw Error('Packed shoreline changed colour or coverage');
  for(const key of ['reflections','conserve']){
   visualOptions[key]=!visualOptions[key];view();
   if(state.x> -1e3||state.z!==0||map.version!==v+1)throw Error('Unneeded shore '+key);
   visualOptions[key]=!visualOptions[key]
  }
  Object.assign(visualOptions,{conserve:true,reflections:false,lakeOutline:true});
  setU('uMirrorMap',null);
  view(13);
  if(state.z!==2||Math.abs(state.x-B.rainbow.base)>.21||uniforms.uMirrorMap.value||map.version!==v+1)
   throw Error('Landmark outlines must not rebuild or bind the mirror');
  view(700);
  if(state.z||map.version!==v+1)throw Error('Landmark outline escaped the lake');
  Object.assign(visualOptions,{conserve:false,reflections:true,lakeOutline:false});
  quality=1;view();
  if(state.x> -1e3||state.z!==0||map.version!==v+1)throw Error('Duplicate high-quality mirror');
  return {width,height,opaque,leaves,checked:ref.length}
 }finally{
  quality=saved.quality;indoor=saved.indoor;elapsed=saved.elapsed;
  Object.assign(visualOptions,saved.options);camera.copy(saved.cam);
  state.copy(shore);setU('uMirrorMap',saved.map)
 }
};

// In every time and season, the direction in sky texture coordinates
// should still agree with the light used to cast the building shadows.
window.inspectDaylight=()=>{
 const hold={period,sunSlot,season,elapsed};
 let cases=0,worst=0;
 try{
  for(season=0;season<4;season++)for(const [phase,slot] of [[0,0],[0,1],[0,2],[0,3],[1,0],[2,0],[3,0]]){
   setLighting(phase,slot);
   const sun=uniforms.uSun.value,lamp=sunLamp.position.clone().normalize(),flow=uniforms.uFlow.value;
   if(period!==phase||sunSlot!==slot||uniforms.uSeason.value!==season||lamp.distanceTo(sun)>1e-6||sun.y<.05)throw Error('Inconsistent sun cues');
   const low=slot===1||phase===1||phase===2;
   const target=low?atan2(1.73,-3.88):atan2(.8734,.6582);
   if(flow.z!==Number(low)||flow.w<.6||flow.w>1)throw Error('Cloud light / opacity');
   for(elapsed of [0,468.91,1406.72,35000]){
    cloudDrift();
    const d=abs(nearAng(target,atan2(sun.z,sun.x)+atan2(flow.y,flow.x))-target);
    if(abs(1-hypot(flow.x,flow.y))>1e-6||!(d<=.157)||!elapsed&&d>1e-6)throw Error('Cloud lighting misaligned');
    worst=max(d,worst);cases++;
   }
  }
  if(worst<.15)throw Error('Expected drifting clouds');
  return {cases,driftDegrees:round(worst*100/deg)/100}
 }finally{
  season=hold.season;elapsed=hold.elapsed;setLighting(hold.period,hold.sunSlot)
 }
};

// Compare the walking cache with a campus-wide search. Track each physical
// bulb through rank changes so swapping two uniforms doesn't count as a pop.
window.inspectLamps=()=>{
 const hold={night,quality,indoor,save:visualOptions.conserve};
 const sites=uniforms.uLampSite.value,tones=uniforms.uLampTone.value;
 const fixtures=glows.map(([x,y,z,r,c])=>({x,y,z,r,h:y-terrain(x,z),rgb:rgb(c),cost:max(0,1.23-r)*1.8}))
   .filter(a=>a.h>=.04&&a.h<=12.6);
 let samples=0,transitions=0,maxJump=0,lit=0;
 try{
  night=1;quality=1;indoor='';visualOptions.conserve=false;
  const p=V3();
  for(const key of ['xibed','west','lake','shui','bo','five','bridge']){
   let last=null;
   const {x,z}=stop(key);
   for(let j=-192;j<=192;j++){
    p.set(x+.12*j,terrain(x+.12*j,z-.07*j)+1.663,z-.07*j);
    porchLights.update(p);
    if(j%12===0){
     const near=[];
     for(const a of fixtures){
      const d=hypot(a.x-p.x,a.y-p.y,a.z-p.z)+a.cost;
      if(d<26)near.push({a,d})
     }
     near.sort((a,b)=>a.d-b.d);
     const limit=near[4]?.d??26;
     // Compare each tint to the independent full list. At the 26 m
     // boundary the two fades can multiply to less than 1e-14 even
     // though a real fixture occupies the slot (shui, sample 0).
     const fade=u=>u>=1?1:u<=0?0:u*u*(3-2*u);
     const used=new Set();
     for(const {a,d} of near.slice(0,4)){
      if(limit-d<=1e-10)continue;
      const index=sites.findIndex((b,i)=>!used.has(i)&&tones[i].x>0&&b.x===a.x&&b.y===a.y&&b.z===a.z);
      if(index<0)throw Error('Missing lamp at '+key+' '+j);
      used.add(index);
      const power=(.413+.114*min(a.r,2.2))*fade((limit-d)/3.64)*fade((26-d)/9);
      const actual=tones[index].toArray();
      for(let k=0;k<3;k++){
       const want=power*a.rgb[k]/255;
       if(abs(actual[k]-want)>max(1.e-20,want*1.e-7))throw Error('Lamp fade at '+key+' '+j)
      }
     }
     if(tones.some((t,i)=>!used.has(i)&&t.x>1.e-19))throw Error('Unexpected lamp at '+key+' '+j)
    }
    const row=new Map();
    sites.forEach((a,i)=>{
     const t=tones[i];
     if(![...a,...t].every(Number.isFinite)||a.w<=0||t.x<0||t.x>1)throw Error('Lamp data');
     if(t.x>0)row.set([a.x,a.y,a.z].join(','),t.x)
    });
    if(row.size)lit++;
    if(last)for(const id of new Set([...last.keys(),...row.keys()])){
     if(last.has(id)!==row.has(id))transitions++;
     maxJump=max(maxJump,abs((last.get(id)||0)-(row.get(id)||0)))
    }
    last=row;samples++
   }
  }
  if(!transitions||!lit||!(maxJump<.14))throw Error('Unexpected lamp handover '+[transitions,lit,maxJump]);
  for(const state of ['day','room','low','saver']){
   const {x,z}=stop('xibed');p.set(x,terrain(x,z)+1.663,z);
   night=1;indoor='';quality=2;visualOptions.conserve=false;porchLights.update(p);
   if(tones[0].x<.1)throw Error('Missing dorm light');
   if(state==='day')night=0;
   if(state==='room')indoor='dorm';
   if(state==='low')quality=0;
   if(state==='saver')visualOptions.conserve=true;
   porchLights.update(p);
   if(tones.some(t=>t.x||t.y||t.z))throw Error('Leaked local light into '+state)
  }
  return {samples,lit,transitions,maxJump}
 }finally{
  night=hold.night;quality=hold.quality;indoor=hold.indoor;visualOptions.conserve=hold.save;
  porchLights.update(camera.position)
 }
};

// Compare the glow index with the original, unpartitioned point cloud.
// Reproject every centre, allowing for the sprite radius at the screen edge.
window.inspectGlows=()=>{
 const pts=lightMeshes[0],geo=pts.geometry,attr=geo.attributes;
 const count=attr.position.count,seen=new Uint8Array(count),p=V3();
 const previous={quality,season,conserve:visualOptions.conserve};
 let views=0,original=0,submitted=0,centres=0;
 const lens=new T.PerspectiveCamera(60,1,.18,5200);
 try{
  for(const key of ['west','road','main','lake','bc','bird'])for(const aspect of [.46,1,16/9,2.2]){
   const [x,y,z]=testPts[key],height=terrain(x,z)+y;
   lens.position.set(x,height,z);lens.aspect=aspect;
   for(let n=0;n<12;n++){
    season=n%3===1?1:3;quality=n%4===1?0:2;visualOptions.conserve=n===4;
    const windows=season===3&&quality>0&&!visualOptions.conserve;
    lens.rotation.set(n%5===0?-.54:.145,n*PI/6,0,'YXZ');
    lens.fov=37+5*n;lens.updateProjectionMatrix();lens.updateMatrixWorld();
    pts.onBeforeRender(renderer,scene,lens);
    const version=geo.index.version;
    pts.onBeforeRender(renderer,scene,lens);
    if(geo.index.version!==version)throw Error('Repeated glow upload');
    seen.fill(0);views++;
    const size=geo.drawRange.count;
    for(let i=0;i<size;i++){
     const id=geo.index.array[i];
     if(id>=count||seen[id]++||!windows&&attr.strength.getX(id)<0)throw Error('Invalid glow index');
    }
    submitted+=size;
    for(let i=0;i<count;i++){
     const strength=attr.strength.getX(i),bay=strength<0;
     if(bay&&!windows)continue;
     original++;
     p.fromBufferAttribute(attr.position,i).applyMatrix4(lens.matrixWorldInverse);
     const d=-p.z;
     if(d<=0)continue;
     p.multiplyScalar(1-min(.2,(bay?.414:.19)/max(.15,d)));
     if(-p.z>=280||bay&&(-p.z>215||-p.z<3))continue;
     p.applyMatrix4(lens.projectionMatrix);
     if(abs(p.x)>1+199/screenCanvas.width||abs(p.y)>1+199/screenCanvas.height||abs(p.z)>1)continue;
     centres++;
     if(!seen[i])throw Error('Lost glow at '+[key,n,aspect,i])
    }
   }
  }
  if(!centres||submitted<centres||submitted>=original*.5)throw Error('Unexpected glow coverage '+[centres,submitted,original]);
  return {count,views,original,submitted,centres}
 }finally{
  quality=previous.quality;season=previous.season;visualOptions.conserve=previous.conserve
 }
};
