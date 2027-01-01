// Independent geometric test. A finite depth requires all four rays for a
// cell to hit the SAME opaque solid before that depth. The reference works in
// each box's coordinate frame with a ray/slab test, not a projected polygon.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),T=require(path.join(root,'assets/three.min.js'));
let seed=372822;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const camera=new T.PerspectiveCamera(64,1.6,.18,5200);
const savedMeshes=[],viewBoxMaterial=new T.MeshBasicMaterial(),solidMat=new T.MeshBasicMaterial(),staticStage={children:[]};
viewBoxMaterial.defines={PRIMITIVE:1,BOX_VIEW:1};
const source=fs.readFileSync(path.join(root,'src/sight.js'),'utf8');
const hook='return {prepare,filter,draw,bounds}';
assert.ok(source.includes(hook));
const context=vm.createContext({T,camera,savedMeshes,staticStage,viewBoxMaterial,solidMat,indoor:'',sceneryIndex:null,
 mat4:()=>new T.Matrix4(),min:Math.min,max:Math.max,abs:Math.abs,floor:Math.floor,
 renderer:{render(){throw Error('lost context')}},scene:{}});
const api=vm.runInContext(source.replace(hook,
 'return {prepare,filter,draw,depth,W,H,guard,view,pack,clipped,copyInstances,uploadBlocks,hidden,part,fill(d){depth.fill(d);coverage=Number.isFinite(d)?depth.length:0}}')+'\ncampusSight',context);
// Cover one, two and several cells. Exposing even an interior sample
// must keep the whole range, including at equal occluder depth.
function smallOccluders(){
 const {W,H,guard,depth}=api,p=new T.Matrix4().elements;
 p[0]=1/(W/2-guard);p[5]=1/(H/2-guard);
 // Anchor the first box to a cell edge even on an odd-height grid.
 const cx=Math.floor(W/2),cy=Math.floor(H/2);
 p[12]=(cx-W/2)*p[0];p[13]=(cy-H/2)*p[5];
 for(const width of [1,2,3,9])for(const height of [1,2,5]){
  const box={x:width/2,y:height/2,z:0,r:width/2-.25,s:height/2-.25,t:0};
  api.fill(.9);
  assert.ok(api.hidden(box,p));
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const k=(cy+y)*W+cx+x;
   depth[k]=1;assert.ok(!api.hidden(box,p),[width,height,x,y].join(','));
   depth[k]=.9
  }
 }
 roofEdge(0);
 console.log('PASS occlusion rectangles, opposite corners and interior openings')
}
function roofEdge(inset){
 // At the west gate, a roof strip roughly 170 m away skims the left
 // edge. Keep the whole range until both ends are inside the screen.
 const {W,H,guard}=api,p=new T.Matrix4().elements,half=W/2-guard;
 p[15]=170;p[0]=170/half;p[5]=170/(H/2-guard);
 api.fill(167);
 const strip=Object.assign(api.part,{x:0,y:0,z:0,r:7,s:.25,t:.125});
 assert.ok(api.hidden(strip,p));
 for(const side of [-1,1]){
  strip.x=side*(half-6-inset);
  assert.equal(api.hidden(strip,p),false)
 }
 api.fill(Infinity);
}
smallOccluders();
// The accelerator may keep an extra group, but must not clip even a
// fraction of a 1/16 m cell from a padded building or moving branch.
function quantizedBounds(){
 const data=new Int16Array(6);
 for(const pad of [.075,.72])for(let i=0;i<1024;i++){
  const lo=[-1500+i*2.43,-11+i*.117,839-i*2.14];
  const hi=lo.map((x,j)=>x+(j+1)*(i%17)*.718);
  api.pack(data,0,...lo,...hi,pad);
  for(let j=0;j<3;j++){
   const a=lo[j]-pad-data[j]/16,b=data[j+3]/16-hi[j]-pad;
   assert.ok(a>=-1e-10&&b>=-1e-10&&a<.06251&&b<.06251)
  }
 }
 for(const [x,y,z] of [[-2048,0,0],[0,2048,0],[0,0,-3000]]){
  api.pack(data,0,x,y,z,x+1,y+1,z+1);
  assert.equal(api.clipped(data,0,5000),false,'overflow wrapped a culling bound')
 }
 console.log('PASS outward-rounded bounds and out-of-range fallback')
}
quantizedBounds();
// Packed and joined spans can start at different transform and colour
// offsets. Compare both copy paths, including the untouched neighbours.
for(const n of [1,2,27,28,29,48,49,256]){
 const from=Float32Array.from({length:12*(n+5)},(_,i)=>Math.sin(i)*140);
 const paint=Uint8Array.from({length:4*(n+7)},(_,i)=>37*i+11);
 const matrix=new Float32Array(12*(n+12)).fill(-1000);
 const tint=new Uint8Array(4*(n+12)).fill(193);
 const expected=matrix.slice(),colours=tint.slice(),to=9;
 expected.set(from.subarray(36,36+12*n),12*to);
 colours.set(paint.subarray(20,20+4*n),4*to);
 api.copyInstances(matrix,tint,from,paint,36,20,to,n);
 assert.deepEqual(matrix,expected);
 assert.deepEqual(tint,colours)
}
console.log('PASS short and long instance copies, independent offsets and adjacent slots');
// Sparse writes may skip clean slots, but an interrupted draw must keep
// both ends until the driver consumes them.
for(const stride of [4,12]){
 const data=new T.InstancedInterleavedBuffer(new Float32Array(512*stride),stride);
 const ranges=()=>data.updateRanges.map(r=>[r.start/stride,r.count/stride]);
 api.uploadBlocks(data,18,427,31,400);
 assert.deepEqual(ranges(),[[18,13],[400,27]]);
 api.uploadBlocks(data,70,80,0,0);
 assert.deepEqual(ranges(),[[18,409]]);
 data.clearUpdateRanges();
 api.uploadBlocks(data,0,65,15,35);
 assert.deepEqual(ranges(),[[0,65]]);
}
console.log('PASS sparse transform and colour uploads across interrupted draws');
function hiddenGroups(){
 const scene=new T.Scene(),room=new T.Group(),cats=new T.Group(),manual=new T.Group();
 const desk=new T.Mesh(),bone=new T.Bone();
 scene.matrixAutoUpdate=false;manual.matrixWorldAutoUpdate=false;
 room.add(desk);cats.add(bone);scene.add(room,cats,manual);
 room.visible=false;bone.visible=false;
 const previous=context.scene,render=context.renderer.render;
 context.scene=scene;
 let visits=0;
 const update=bone.updateMatrixWorld;
 bone.updateMatrixWorld=function(force){visits++;update.call(this,force)};
 try{
  context.renderer.render=s=>s.updateMatrixWorld();
  for(let i=1;i<=30;i++){
   room.position.x=i;desk.position.y=i+1;
   cats.position.z=-i;bone.position.x=i+2;
   api.draw()
  }
  assert.equal(visits,0);assert.equal(desk.matrixWorld.elements[12],0);
  assert.ok(room.matrixWorldAutoUpdate&&cats.matrixWorldAutoUpdate);
  room.visible=bone.visible=true;
  api.draw();
  assert.equal(visits,1);
  assert.deepEqual(desk.matrixWorld.elements.slice(12,15),[30,31,0]);
  assert.deepEqual(bone.matrixWorld.elements.slice(12,15),[32,0,-30]);
  // Even a hidden branch must inherit an explicit change at the root.
  room.visible=bone.visible=false;scene.position.x=4;scene.updateMatrix();
  api.draw();assert.equal(visits,2);assert.equal(desk.matrixWorld.elements[12],34);
  context.renderer.render=()=>{assert.equal(cats.matrixWorldAutoUpdate,false);throw Error('interrupted')};
  assert.throws(()=>api.draw(),/interrupted/);
  assert.ok(room.matrixWorldAutoUpdate&&cats.matrixWorldAutoUpdate);
  assert.equal(manual.matrixWorldAutoUpdate,false)
 }finally{context.scene=previous;context.renderer.render=render}
 console.log('PASS hidden groups, first visible pose, root motion and interrupted matrix updates')
}
hiddenGroups();
const shapes=[];
function add(x,y,z,w,h,d,yaw,stable=true){
 const o=new T.InstancedMesh(new T.BoxGeometry(),viewBoxMaterial,1);
 const mat=new T.Matrix4().makeRotationY(yaw).scale(new T.Vector3(w,h,d)).setPosition(x,y,z);
 o.setMatrixAt(0,mat);o.computeBoundingSphere();o.updateMatrixWorld();
 o.userData.borrowable=!stable;
 savedMeshes.push({x,y,z,lod:0,obj:o});staticStage.children.push(o);
 if(stable)shapes.push({inv:new T.Matrix4().fromArray(o.instanceMatrix.array).invert(),o})
}
add(-11,1,-6,17,13,1,.02); // cross left edge, must not wrap right
add(12,3,-9,17,10,.36,-.41);
add(0,3,-15,7,7,6,.55);
add(0,3,-2,14,9,2,.01,false);
for(let n=0;n<6;n++)add(-20+40*rand(),3+4*rand(),-20-30*rand(),6+20*rand(),7+10*rand(),.32+rand()*11,rand()*Math.PI);
function addPanel(){
 const build=Function('THREE','WORLD',fs.readFileSync(path.join(root,'src/core.js'),'utf8')+
  '\nconst cycleRecord=null;return (points,mat,lod)=>{const q=new CampusFaces(lod);polygonFace(points,"#fafafa",mat,null,null,q);return q.geometry()}')(T,require('../assets/world.json'));
 const points=[[-17,-4,-19],[10,-4,-11],[10,9,-11],[-17,9,-19]];
 const g=build(points,20,0);
 assert.equal(g.userData.walls.length,8);
 for(const [p,m,l] of [
  [points,'leaf',0],[points,20,1],[[...points,[-17,1,-19]],20,0],
  [[[-17,-3,-19],...points.slice(1)],20,0],
  [points.map(([x,y,z])=>[x,y*.1,z]),20,0],
  [points.map(([x,y,z])=>[x*.1,y,z*.1]),20,0]
 ])assert(!build(p,m,l).userData.walls);
 const o=new T.Mesh(g,solidMat);
 solidMat.side=T.DoubleSide;
 g.computeBoundingSphere();o.updateMatrixWorld();
 savedMeshes.push({x:-3.5,y:2.5,z:-15,lod:0,obj:o});staticStage.children.push(o);
 const inv=new T.Matrix4().makeBasis(new T.Vector3(27,0,8),new T.Vector3(0,13,0),
  new T.Vector3(-8,0,27).normalize()).setPosition(-3.5,2.5,-15).invert();
 shapes.push({inv,o,flat:true});
 return o
}
const panel=addPanel();
function hit(origin,u,limit,flat){
 if(flat){
  const t=-origin.z/u.z;
  return t>=camera.near&&t<=limit&&Math.abs(origin.x+t*u.x)<=.5&&Math.abs(origin.y+t*u.y)<=.5
 }
 const start=[origin.x,origin.y,origin.z],dir=[u.x,u.y,u.z];
 let a=0,b=limit;
 for(let i=0;i<3;i++){
  if(Math.abs(dir[i])<1e-10){if(Math.abs(start[i])>.5)return false;continue}
  const s=(-.5-start[i])/dir[i],t=(.5-start[i])/dir[i];
  a=Math.max(a,Math.min(s,t));b=Math.min(b,Math.max(s,t));
  if(a>b)return false
 }
 // Only the entering face is drawn. The far face cannot stand in for
 // a front surface cut by the near plane.
 return a>=camera.near&&a<=limit
}
async function check(){
 await api.prepare();
 let checked=0,dropped=0,empty=0,views=0;
 const {W,H,guard,depth}=api,up=new T.Vector3(),right=new T.Vector3(),forward=new T.Vector3(),dir=new T.Vector3();
 const grid=new Uint8Array(W*H);
 function inspect(margin=0){
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
  const list=api.filter(camera,undefined,false,undefined,undefined,margin);
  dropped+=savedMeshes.length-list.length;
  let count=0;
  grid.fill(0);views++;
  const ry=Math.tan(camera.fov*Math.PI/360),rx=ry*camera.aspect;
  for(const shape of shapes){
   if(!shape.o.visible)continue;
   const m=shape.inv.clone().multiply(camera.matrixWorld);
   const origin=new T.Vector3().setFromMatrixPosition(m),aim=new T.Vector3();
   // Check lines from displaced eyes to both a finite target at
   // the recorded depth and the limiting ray to a point at infinity.
   const probes=[];
   if(margin){
    const L=new T.Matrix3().setFromMatrix4(shape.inv);
    for(const sign of [-1,1])for(const direction of [[1,0,0],[0,1,0],[0,0,1],[1,1,1],[-1,1,1],[1,1,-1],[1,-1,1]]){
     const e=new T.Vector3(...direction).setLength(sign*(margin-.002)).applyMatrix3(L);
     probes.push({e,p:origin.clone().add(e)})
    }
   }
   up.setFromMatrixColumn(m,1).multiplyScalar(ry);
   right.setFromMatrixColumn(m,0).multiplyScalar(rx);
   forward.setFromMatrixColumn(m,2).negate();
   for(let j=0;j<depth.length;j++){
    if(!Number.isFinite(depth[j])||grid[j])continue;
    let corners=0;
    sample:for(let k=0;k<4;k++){
     // Include the offscreen guard. Its corners lie outside [-1,1].
     const u=2*(j%W+(k&1)-guard)/(W-2*guard)-1;
     const v=2*(Math.floor(j/W)+(k>>1)-guard)/(H-2*guard)-1;
     dir.copy(forward).addScaledVector(up,v).addScaledVector(right,u);
     if(!hit(origin,dir,depth[j],shape.flat))break;
     for(const {p,e} of probes){
      aim.copy(dir).addScaledVector(e,-1/depth[j]);
      if(!hit(p,aim,depth[j],shape.flat)||!hit(p,dir,1e5,shape.flat))break sample
     }
     corners++
    }
    if(corners===4)grid[j]=1
   }
  }
  for(let i=0;i<depth.length;i++)if(Number.isFinite(depth[i])){
   assert.ok(grid[i],'No supporting solid at view '+views+', cell '+i);
   count++
  }
  checked+=count;
  if(!count)empty++
 }
 inspect();
 // Pan almost parallel to the long left wall, including points where
 // the near rectangle reaches past the face on an ultrawide display.
 camera.fov=98;camera.aspect=3.1;
 for(const z of [-5.43,-5.21,-4.91,-4.71,-4.29]){
  camera.position.set(-10,1,z);camera.lookAt(-17,1,-7.2);inspect();inspect(.148);inspect(.168)
 }
 for(let i=0;i<168;i++){
  camera.fov=33+rand()*65;camera.aspect=[.4,.71,1.33,1.78,2.58,3.1][i%6];
  camera.position.set(-18+36*rand(),-1+10*rand(),-12+24*rand());
  camera.lookAt(-14+28*rand(),-8+21*rand(),-26+24*rand());
  inspect();inspect(.148)
 }
 for(const s of shapes)s.o.visible=false;
 inspect();assert.ok(depth.every(x=>x===Infinity),'Invisible walls or parked objects cast an occlusion');
 panel.visible=true;
 for(const z of [0,-30]){
  camera.position.set(0,1,z);camera.lookAt(-3.5,2.5,-15);
  inspect(.148);assert(depth.some(Number.isFinite),'Both sides of a solid panel must cover cells');
  solidMat.transparent=true;
  inspect();assert(depth.every(x=>x===Infinity),'Transparent panel must never hide a cell');
  solidMat.transparent=false;
 }
 panel.visible=false;
 const original=staticStage.children;
 assert.throws(()=>api.draw(),/lost context/);assert.equal(original,staticStage.children);
 assert.ok(checked>20000&&empty&&dropped>0);
 console.log('PASS screen clipping and occlusion', {views,checked,empty,dropped})
}

// The same static batches feed the sun, mirror, first frame and main view.
// A wall hides the middle group from the player only. The final group is
// off screen to the right, and has a short, non-aligned tail.
async function ranges(){
 savedMeshes.length=staticStage.children.length=0;
 camera.position.set(0,0,0);camera.lookAt(0,0,-1);
 camera.fov=60;camera.aspect=1.6;camera.updateProjectionMatrix();camera.updateMatrixWorld();
 add(0,0,-8,22,14,1,0);
 function save(obj){
  obj.updateMatrixWorld();
  savedMeshes.push({x:0,y:0,z:-8,lod:1,obj});staticStage.children.push(obj);
  return obj
 }
 function boxes(borrowable){
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),viewBoxMaterial,81);
  for(let i=0;i<mesh.count;i++){
   const [x,z]=i<32?[0,-3]:i<64?[0,-30]:[44,-5];
   mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(x,0,z))
  }
  mesh.userData.borrowable=borrowable;
  mesh.computeBoundingSphere();
  return save(mesh)
 }
 function faces(borrowable){
  const g=new T.BufferGeometry(),positions=[],indices=[];
  for(const [x,z,count] of [[-44,-5,64],[0,-3,64],[0,-30,64],[44,-5,23]]){
   const k=positions.length/3;
   positions.push(x-.5,0,z,x+.5,0,z,x,.5,z);
   for(let j=0;j<count;j++)indices.push(k,k+1,k+2)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setIndex(indices);g.userData.borrowable=borrowable;
  return save(new T.Mesh(g,solidMat))
 }
 const fixed=boxes(false),bike=boxes(true),wall=faces(false),spokes=faces(true);
 const edge=save(new T.InstancedMesh(new T.BoxGeometry(),viewBoxMaterial,1));
 const x=-30*Math.tan(camera.fov*Math.PI/360)*camera.aspect;
 edge.setMatrixAt(0,new T.Matrix4().makeTranslation(x,0,-30));
 edge.computeBoundingSphere();
 const old=staticStage.children,shadow=new T.OrthographicCamera(-10,10,8,-8,.1,100);
 const mirror=camera.clone();
 await api.prepare();
 assert.ok(api.filter(camera).includes(edge),'trimmed a grazing primitive across the viewport edge');
 const full=()=>{
  assert.equal(staticStage.children,old);assert.equal(fixed.count,81);
  assert.deepEqual(wall.geometry.drawRange,{start:0,count:Infinity})
 };
 const record=(cam,n,start,count,fail=false)=>{
  let called=false;
  context.renderer.render=()=>{
   called=true;
   assert.ok(staticStage.children.includes(fixed)&&staticStage.children.includes(wall));
   assert.equal(fixed.count,n);
   assert.deepEqual(wall.geometry.drawRange,{start:start*3,count:count*3});
   assert.equal(bike.count,81);
   assert.deepEqual(spokes.geometry.drawRange,{start:0,count:Infinity});
   if(fail)throw Error('lost context')
  };
  api.filter(cam);full();
  if(fail)assert.throws(()=>api.draw(cam),/lost context/);
  else api.draw(cam);
  assert.ok(called);full()
 };
 record(camera,32,64,64);
 record(shadow,64,64,128);
 record(mirror,64,64,128);
 record(camera,32,64,64,true);
 record(camera,32,64,64);
 // An idle player should not trigger a new wall projection every tick.
 // Validate the actual submitted ranges as well as the work skipped.
 let screens=0,paints=0;
 const project=api.view.setFromProjectionMatrix;
 api.view.setFromProjectionMatrix=function(...args){screens++;return project.apply(this,args)};
 context.sceneryIndex={last:{}};
 context.renderer.render=()=>{
  paints++;
  assert.equal(fixed.count,32);assert.equal(bike.count,81);
  assert.deepEqual(wall.geometry.drawRange,{start:192,count:192});
  if(paints===30)throw Error('lost context')
 };
 for(let i=0;i<29;i++){api.draw();full()}
 assert.equal(paints,29);assert.equal(screens,1);
 assert.throws(()=>api.draw(),/lost context/);full();
 camera.rotateY(.001);camera.updateMatrixWorld();api.draw();full();
 assert.equal(screens,2);
 camera.zoom=1.01;camera.updateProjectionMatrix();api.draw();full();
 assert.equal(screens,3);
 context.sceneryIndex.last={};api.draw();full();
 assert.equal(screens,4);
 camera.layers.enable(4);api.draw();full();
 assert.equal(screens,5);
 api.filter(mirror);api.draw();full();
 assert.equal(screens,7);
 // Alternating a lake reflection with a moving sun must not evict
 // the still view. Occluded walls have different ranges in each pass.
 const eyeSample=context.sceneryIndex.last,waterSample={},submissions={eye:0,mirror:0,sun:0};
 context.renderer.render=(_,cam)=>{
  const eye=cam===camera;
  submissions[eye?'eye':cam===mirror?'mirror':'sun']++;
  assert.equal(fixed.count,eye?32:64);
  assert.deepEqual(wall.geometry.drawRange,{start:192,count:eye?192:384});
  assert.equal(bike.count,81)
 };
 for(let i=0;i<120;i++){
  if(i%20===0){
   shadow.rotateY(.0001);shadow.updateMatrixWorld();api.draw(shadow);full()
  }
  if(i%2===0){
   context.sceneryIndex.last=waterSample;
   api.draw(mirror);full();
   context.sceneryIndex.last=eyeSample
  }
  api.draw();full()
 }
 assert.deepEqual(submissions,{eye:120,mirror:60,sun:6});
 assert.equal(screens,7+6+1);
 context.sceneryIndex.last=waterSample;
 mirror.rotateY(.0001);mirror.updateMatrixWorld();api.draw(mirror);full();
 mirror.zoom=1.01;mirror.updateProjectionMatrix();api.draw(mirror);full();
 context.sceneryIndex.last=eyeSample;api.draw();full();
 assert.equal(screens,16);
 // First-frame preparation submits many slices of the same two depth
 // layers. Reuse their static ranges, but honour even a tiny sun rotation.
 const beforeSun=screens;
 for(let i=0;i<2;i++){
  shadow.rotateY(.0001);shadow.updateMatrixWorld();
  for(let j=0;j<10;j++){
   shadow.layers.disable(3);api.draw(shadow);full();
   shadow.layers.enable(3);api.draw(shadow);full()
  }
 }
 assert.equal(screens-beforeSun,4);
 assert.equal(submissions.sun,46);
 console.log('PASS independent reflected and shadow batches, solar turns and first-frame replay');
 context.sceneryIndex=null;
 camera.zoom=1;camera.layers.set(0);camera.updateProjectionMatrix();
 api.view.setFromProjectionMatrix=project;
 console.log('PASS stationary replay, restoration, tiny turn, FOV, detail, layer and mirror invalidation')
 camera.lookAt(44,0,-5);camera.updateMatrixWorld();
 record(camera,81,192,23);
 console.log('PASS indexed and instanced ranges, independent cameras, bike pool, context restoration')
}
// Strided views must point to the same first instance in both buffers.
// In particular, test a short tail after switching the visible side and
// a partial winter group in a cell using local Int16 coordinates.
async function slices(){
 savedMeshes.length=staticStage.children.length=0;
 camera.position.set(0,0,0);camera.lookAt(0,0,-1);
 camera.fov=60;camera.aspect=1.6;camera.updateProjectionMatrix();camera.updateMatrixWorld();
 const groups=[];
 for(const stride of [12,16]){
  const count=89,g=new T.BoxGeometry(),o=new T.InstancedMesh(g,viewBoxMaterial,count);
  const m=new Float32Array(stride*count),ink=new Uint8Array(4*count);
  for(let j=0;j<count;j++){
   const i=j*stride,col=stride/4;
   m[i]=m[i+col+1]=m[i+2*col+2]=1;
   m[i+3*col]=j<32?-44:j<48?0:44;m[i+3*col+2]=-5;
   if(stride===16)m[i+15]=1;
   ink[j*4]=j;ink[j*4+3]=255
  }
  o.instanceMatrix=new T.InstancedBufferAttribute(m,stride);
  g.setAttribute('finish',new T.InstancedBufferAttribute(ink,4,true));
  const alt=new T.BufferGeometry();
  alt.index=g.index;alt.attributes={...g.attributes};
  savedMeshes.push({x:0,y:0,z:-5,lod:1,obj:o,rounded:[g,alt]});
  staticStage.children.push(o);groups.push({o,g,alt,m,ink,stride})
 }
 const p=[],idx=[];
 for(let i=0;i<67;i++){
  const x=i<32?-44:i>=64?44:0,j=4*i;
  p.push(x*512,0,0,x*512+512,0,0,x*512+512,512,0,x*512,512,0);
  idx.push(j,j+1,j+2,j,j+2,j+3)
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Int16BufferAttribute(p,3));geo.setIndex(idx);
 const shrub=new T.Mesh(geo,solidMat);
 shrub.position.set(0,0,-5);shrub.scale.setScalar(1/512);
 shrub.userData.localPatch=true;shrub.updateMatrixWorld();
 geo.setDrawRange(0,35*6);savedMeshes.push({x:0,y:0,z:-5,lod:5,obj:shrub,bareCount:35*6});
 staticStage.children.push(shrub);
 await api.prepare();
 context.sceneryIndex={last:{}};
 function checkDraw(cam,first,count,start,faces,fail=false){
  const old=geo.drawRange.count;
  context.renderer.render=()=>{
   assert.equal(staticStage.children.length,3);
   for(const {o,m,ink,stride} of groups){
    const matrix=o.instanceMatrix,tint=o.geometry.attributes.finish;
    assert.equal(o.count,count);assert.equal(matrix.offset,first*stride);
    assert.equal(tint.offset,first*4);assert.equal(tint.normalized,true);
    assert.equal(matrix.array,m);assert.equal(tint.array,ink);
    assert.equal(matrix.data.stride,stride);assert.equal(tint.data.stride,4);
    assert.equal(tint.array[tint.offset],first)
   }
   assert.deepEqual(geo.drawRange,{start:start*6,count:faces*6});
   if(fail)throw Error('lost context')
  };
  if(fail)assert.throws(()=>api.draw(cam),/lost context/);else api.draw(cam);
  for(const {o,g,alt} of groups){
   assert.equal(o.count,89);assert.equal(o.instanceMatrix.offset,0);
   assert.equal(g.attributes.finish,alt.attributes.finish);assert.equal(g.attributes.finish.offset,0)
  }
  assert.deepEqual(geo.drawRange,{start:0,count:old})
 }
 checkDraw(camera,32,16,32,3,true);
 checkDraw(camera,32,16,32,3);
 for(const {o,alt} of groups)o.geometry=alt;
 geo.setDrawRange(0,67*6);context.sceneryIndex.last={};
 const mirror=camera.clone();mirror.lookAt(44,0,-5);mirror.updateMatrixWorld();
 checkDraw(mirror,48,41,64,3);
 checkDraw(camera,32,16,32,32);
 checkDraw(mirror,48,41,64,3,true);
 checkDraw(camera,32,16,32,32);
 // A new pool can use exactly the previous camera. Only that pass may
 // drop batches wholly below its clip, down to the padding on the cards.
 context.mirrorCam=mirror;
 context.uniforms={uClip:{value:1.73},uReflection:{value:1}};
 for(const [line,n] of [[1.73,0],[1.71,1],[.57,3],[1.73,0]]){
  context.uniforms.uClip.value=line;
  context.renderer.render=()=>assert.equal(staticStage.children.length,n);
  api.draw(mirror)
 }
 checkDraw(camera,32,16,32,32);
 context.uniforms.uReflection.value=0;
 checkDraw(mirror,48,41,64,3);
 delete context.mirrorCam;delete context.uniforms;
 context.sceneryIndex=null;
 console.log('PASS strided matrices and tint, shared tree index, winter tail and mirror replay')
}
// A wall fills both edges. One range in each long row is wholly in
// the three-cell guard, its neighbours are fully behind the wall.
// Keep both edge ranges even when a winter prefix ends inside one.
async function canopyRows(){
 savedMeshes.length=staticStage.children.length=0;
 camera.position.set(0,0,0);camera.lookAt(0,0,-1);
 camera.fov=60;camera.aspect=1.6;camera.updateProjectionMatrix();camera.updateMatrixWorld();
 add(0,0,-8,30,20,1,0);
 const g=new T.BufferGeometry(),p=[],idx=[],total=50*8+3;
 for(let i=0;i<total;i++){
  const row=Math.floor(i/8),inset=row===19||row===46?1.5:7,j=i*4;
  // The last three cards stand in front of the wall in summer.
  const x=row===50?0:(row<32?-1:1)*(1-2*inset/(api.W-2*api.guard))*160/camera.projectionMatrix.elements[0];
  const z=row===50?-4:-160;
  p.push(x,0,z,x+.1,0,z,x+.1,.1,z,x,.1,z);
  idx.push(j,j+1,j+2,j,j+2,j+3)
 }
 // Inspect the uncompressed draw range, including the partial tail.
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setIndex(new T.Uint32BufferAttribute(idx,1));
 const obj=new T.Mesh(g,solidMat);
 savedMeshes.push({x:0,y:0,z:-82,lod:5,obj});staticStage.children.push(obj);
 await api.prepare();
 for(const [length,end] of [[total,total],[49*8+2,47*8],[46*8+3,46*8+3],[39*8+1,20*8],[19*8,0],[total,total]]){
  g.setDrawRange(0,length*6);
  context.renderer.render=()=>{
   assert.equal(staticStage.children.includes(obj),!!end);
   if(end)assert.deepEqual(g.drawRange,{start:19*8*6,count:(end-19*8)*6})
  };
  api.draw();
  assert.deepEqual(g.drawRange,{start:0,count:length*6})
 }
 console.log('PASS long canopy rows, both guard strips and partial winter ranges')
}
// Terrain tiles can share index buffers but not elevations. Conversely,
// two levels of one tile may have the same index count in a different order.
async function terrain(){
 savedMeshes.length=staticStage.children.length=0;
 camera.position.set(0,0,0);camera.lookAt(0,0,-1);camera.updateMatrixWorld();
 const band=i=>Array.from({length:64*3},(_,j)=>i*3+j%3);
 const first=new T.Uint16BufferAttribute([...band(0),...band(1)],1);
 const next=new T.Uint16BufferAttribute([...band(1),...band(0)],1);
 const levels=[first,next,next];
 const tiles=[false,true].map(flip=>{
  const g=new T.BufferGeometry(),p=[];
  for(const y of flip?[0,40]:[40,0])p.push(-1,y,-4,1,y,-4,0,y+.1,-6);
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(first);
  const obj=new T.Mesh(g,solidMat);
  savedMeshes.push({x:0,y:20,z:-5,lod:4,obj,tile:{levels}});
  staticStage.children.push(obj);
  return g
 });
 await api.prepare();
 const old=staticStage.children;
 for(const [idx,starts] of [[first,[192,0]],[next,[0,192]],[first,[192,0]],[first.clone(),null]]){
  for(const g of tiles)g.setIndex(idx);
  context.renderer.render=()=>{
   assert.equal(staticStage.children.length,2);
   for(const [i,g] of tiles.entries()){
    assert.equal(g.index,idx);
    assert.deepEqual(g.drawRange,starts?{start:starts[i],count:192}:{start:0,count:Infinity})
   }
   throw Error('lost context')
  };
  assert.throws(()=>api.draw(),/lost context/);
  assert.equal(staticStage.children,old);
  for(const g of tiles)assert.deepEqual(g.drawRange,{start:0,count:Infinity})
 }
 console.log('PASS shared terrain indices, changing levels, unknown topology and range restoration')
}
// A facade with both ends in view keeps the original triangles on each
// side of a large gap. Adjacent opaque boxes share an upload without
// changing the door/window paint order or absorbing a movable bicycle.
async function groupedDraws(){
 savedMeshes.length=staticStage.children.length=0;
 camera.position.set(0,0,0);camera.rotation.set(0,0,0);camera.updateMatrixWorld();
 context.sceneryIndex={last:{}};
 const facade=new T.BufferGeometry(),faces=[];
 facade.setAttribute('position',new T.Float32BufferAttribute([
  -1,0,-6,1,0,-6,0,1,-6,70,0,-6,72,0,-6,71,1,-6],3));
 for(let i=0;i<18*64;i++)faces.push(...(i<64||i>=17*64?[0,1,2]:[3,4,5]));
 // Force the disjoint-range fallback even when this shorter wall
 // would now fit the 16-bit packed index stream.
 facade.setIndex(new T.Uint32BufferAttribute(faces,1));
 const wall=new T.Mesh(facade,solidMat),groups=facade.groups;
 function save(o){
  savedMeshes.push({x:0,y:0,z:-6,lod:1,obj:o});staticStage.children.push(o)
 }
 save(wall);
 const mat=context.viewBoxMaterial=new T.ShaderMaterial({defines:{PRIMITIVE:1,BOX_VIEW:1}});
 const shape=new T.BoxGeometry(),objects=[],expected=[];
 for(const id of [5,3,1,2,4,0,6]){
  const g=new T.BufferGeometry(),n=3+id,bike=id===3,stride=bike?16:12;
  g.attributes={...shape.attributes};g.index=shape.index;
  const o=new T.InstancedMesh(g,mat,0),z=-10-id;
  o.userData.borrowable=bike;
  const t=new Float32Array(n*stride),c=new Uint8Array(n*4);
  for(let j=0;j<n;j++){
   const a=j*stride;
   t[a]=t[a+stride/4+1]=t[a+stride/2+2]=1;
   t[a+stride*3/4]=j/16;t[a+stride*3/4+2]=z;
   if(bike)t[a+15]=1;
   c[j*4]=id;c[j*4+1]=j
  }
  o.count=n;o.instanceMatrix=new T.InstancedBufferAttribute(t,stride);
  g.setAttribute('finish',new T.InstancedBufferAttribute(c,4,true));
  o.boundingSphere=new T.Sphere(new T.Vector3(.25,0,z),1.5);
  save(o);objects.push(o)
 }
 for(let id=0;id<7;id++)for(let j=0;j<3+id;j++)expected.push([id,j,j/16,-10-id]);
 await api.prepare();
 const old=objects.map(o=>[o.instanceMatrix,o.geometry,o.count]);
 const mirror=camera.clone();
 const original=staticStage.children;
 const streams=new Map();
 for(const [cam,fail] of [[camera,true],[camera,false],[mirror,false],[camera,false]]){
  context.renderer.render=()=>{
   assert.equal(wall.material[0],solidMat);
   assert.deepEqual(Array.from(facade.groups,g=>[g.start,g.count]),[[0,192],[17*192,192]]);
   const ordered=staticStage.children.filter(o=>o!==wall).sort((a,b)=>b.boundingSphere.center.z-a.boundingSphere.center.z);
   assert.equal(ordered.length,3);assert(ordered[1].userData.borrowable);
   const matrix=ordered[0].instanceMatrix.data;
   if(streams.has(cam))assert.equal(matrix,streams.get(cam));
   streams.set(cam,matrix);
   const actual=[];
   for(const o of ordered){
    const m=o.instanceMatrix,c=o.geometry.attributes.finish;
    for(let j=0;j<o.count;j++){
     const a=(m.offset||0)+(j+.75)*m.itemSize,b=(c.offset||0)+j*4;
     actual.push([c.array[b],c.array[b+1],m.array[a],m.array[a+2]])
    }
   }
   assert.deepEqual(actual,expected);
   if(fail)throw Error('interrupted draw')
  };
  if(fail)assert.throws(()=>api.draw(cam),/interrupted draw/);
  else api.draw(cam);
  assert.equal(staticStage.children,original);
  assert.equal(wall.material,solidMat);assert.equal(facade.groups,groups);
  for(const [i,o] of objects.entries()){
   assert.equal(o.instanceMatrix,old[i][0]);assert.equal(o.geometry,old[i][1]);assert.equal(o.count,old[i][2])
  }
 }
 // A slight camera move forces a new frustum test without changing
 // the order of these objects. Reuse the buffer even across reflections.
 const data=streams.get(camera),version=data.version;
 assert.notEqual(data,streams.get(mirror));
 data.clearUpdateRanges();
 camera.position.x=.01;camera.updateMatrixWorld();api.draw();
 assert.equal(data.version,version);assert.equal(data.updateRanges.length,0);
 // Drop one group after the bicycle, then restore it. Only the second
 // slot should be dirty. Simulate the driver consuming that short range.
 const tail=objects[0];
 tail.visible=false;camera.position.x=.02;camera.updateMatrixWorld();
 const verify=context.renderer.render;
 context.renderer.render=()=>{
  assert.equal(data.updateRanges.length,1);
  const span=data.updateRanges[0];
  assert(span.start>0&&span.count>0&&span.count<data.array.length);
  data.clearUpdateRanges()
 };
 api.draw();assert.equal(data.version,version+1);
 tail.visible=true;context.renderer.render=verify;
 camera.position.x=0;camera.updateMatrixWorld();api.draw();
 assert.equal(data.version,version+2);
 context.viewBoxMaterial=viewBoxMaterial;
 console.log('PASS disjoint facade ranges, ordered box colours, moving bike and interrupted draw')
}
async function middleRanges(name='finish'){
 savedMeshes.length=staticStage.children.length=0;
 camera.position.set(0,0,0);camera.rotation.set(0,0,0);camera.updateMatrixWorld();
 context.sceneryIndex={last:{}};
 const paint=new T.ShaderMaterial(name==='wood'?{}:{defines:{PRIMITIVE:1,BOX_VIEW:1}});
 if(name==='finish')context.viewBoxMaterial=paint;
 const rows=[0,1,2].map(id=>{
  // Two visible ends, two completely offscreen runs, partial final group.
  const g=new T.BoxGeometry(),n=211,t=new Float32Array(n*12),ink=new Uint8Array(n*4);
  const o=new T.InstancedMesh(g,paint,0);
  for(let j=0;j<n;j++){
   const a=j*12;
   t[a]=t[a+4]=t[a+8]=1;
   t[a+9]=j>=24&&j<88?-90:j>=128&&j<184?90:j/128;
   t[a+11]=-9-id;ink[j*4]=j;ink[j*4+1]=id
  }
  if(id===2)g.setIndex(null);
  o.instanceMatrix=new T.InstancedBufferAttribute(t,12);o.count=n;
  g.setAttribute(name,new T.InstancedBufferAttribute(ink,4,true));
  o.boundingSphere=new T.Sphere(new T.Vector3(0,0,-9-id),92);
  savedMeshes.push({x:0,y:0,z:-9-id,lod:1,obj:o});staticStage.children.push(o);
  return o
 });
 await api.prepare();
 const original=rows.map(o=>[o.instanceMatrix,o.geometry.attributes[name]]);
 const expected=Array.from({length:211},(_,i)=>i).filter(i=>i<24||i>=88&&i<128||i>=184);
 const old=staticStage.children;
 let stream,fail=false;
 context.renderer.render=(_,cam)=>{
  for(let i=0;i<rows.length;i++){
   const o=rows[i],m=o.instanceMatrix,c=o.geometry.attributes[name];
   if(!o.visible||!staticStage.children.includes(o))continue;
   if(cam!==camera){assert.equal(m,original[i][0]);continue}
   assert.equal(o.count,expected.length);
   if(stream)assert.equal(stream,m.data);
   stream=m.data;
   for(const [j,k] of expected.entries()){
    assert.equal(m.array[m.offset+12*j+9],k/128);
    assert.equal(c.array[c.offset+4*j],k);
    assert.equal(c.array[c.offset+4*j+1],i);
   }
  }
  if(fail)throw Error('cancelled')
 };
 const clean=()=>{
  assert.equal(staticStage.children,old);
  for(const [i,o] of rows.entries()){
   assert.equal(o.instanceMatrix,original[i][0]);assert.equal(o.count,211);
   assert.equal(o.geometry.attributes[name],original[i][1])
  }
 };
 api.draw();clean();
 const version=stream.version;
 api.draw(camera.clone());api.draw();clean();
 camera.position.x=.02;camera.updateMatrixWorld();api.draw();clean();
 assert.equal(stream.version,version,'stationary ranges were uploaded again');
 fail=true;assert.throws(()=>api.draw(),/cancelled/);clean();fail=false;
 staticStage.children=old.slice(1);context.sceneryIndex.last={};api.draw();
 staticStage.children=old;context.sceneryIndex.last={};api.draw();clean();
 assert(stream.version>version);
 context.viewBoxMaterial=viewBoxMaterial;
 console.log('PASS interior spans, shared transforms and paint, cached turns and interrupted draws',name)
}
// Rooms are stored several kilometres east of the campus. At that
// distance 16-bit bounds would wrap a chair row into the opposite wall.
async function diningRoom(){
 savedMeshes.length=staticStage.children.length=0;
 const paint=context.viewBoxMaterial=new T.ShaderMaterial({defines:{PRIMITIVE:1,BOX_VIEW:1}});
 const x=6500,g=new T.BoxGeometry(),n=81,v=new Float32Array(n*12),tint=new Uint8Array(n*4);
 const o=new T.InstancedMesh(g,paint,0);
 for(let j=0;j<n;j++){
  const h=12*j;
  v[h]=v[h+4]=v[h+8]=.5;v[h+9]=x+j*.001;
  v[h+11]=j<21||j>=66?-6:7;
  tint[4*j+2]=j;
 }
 o.instanceMatrix=new T.InstancedBufferAttribute(v,12);o.count=n;
 g.setAttribute('finish',new T.InstancedBufferAttribute(tint,4,true));
 o.boundingSphere=new T.Sphere(new T.Vector3(x,0,0),8);
 savedMeshes.push({obj:o,x,y:0,z:0,lod:1});staticStage.children.push(o);
 context.indoor='five2';context.sceneryIndex={last:{}};
 camera.position.set(x,0,0);camera.rotation.set(0,0,0);camera.updateMatrixWorld();
 await api.prepare();
 const original=o.instanceMatrix,color=g.attributes.finish;
 const near=Array.from({length:n},(_,j)=>j);
 let expected;
 context.renderer.render=()=>{
  assert.equal(o.count,expected.length);
  const c=g.attributes.finish;
  for(const [j,k] of expected.entries()){
   assert.equal(c.array[c.offset+4*j+2],k);
   assert.equal(o.instanceMatrix.array[o.instanceMatrix.offset+j*12+9],v[k*12+9]);
  }
 };
 for(const turn of [0,Math.PI,0]){
  camera.rotation.y=turn;camera.updateMatrixWorld();
  expected=near.filter(k=>turn?k>=21&&k<66:k<21||k>=66);
  api.draw();api.draw();
  assert.equal(o.count,n);assert.equal(o.instanceMatrix,original);assert.equal(g.attributes.finish,color)
 }
 camera.rotation.y=0;camera.position.x=0;camera.updateMatrixWorld();
 context.viewBoxMaterial=viewBoxMaterial;context.indoor='';
 console.log('PASS indoor rows, full coordinates, facing away and reversed')
}
async function faceRanges(){
 savedMeshes.length=staticStage.children.length=0;
 camera.position.set(0,0,0);camera.rotation.set(0,0,0);camera.updateMatrixWorld();
 context.sceneryIndex={last:{}};
 // Two distant gaps between visible patches, then a short final batch.
 const runs=[...Array(31).keys()],p=[];
 const seen=i=>i<4||i>=12&&i<18||i>=26;
 for(const i of runs){
  const y=seen(i)?0:i<12?120:-120;
  p.push(-1,y,-8,1,y,-8,0,y+.1,-8);
 }
 const band=i=>Array.from({length:i===30?27:192},(_,j)=>i*3+j%3);
 // The short level retains only 219 of its 1179 indices.
 const orders=[runs,[...runs.slice(0,30).reverse(),30],[0,4,5,6,7,8,30]];
 const levels=orders.map(order=>new T.Uint16BufferAttribute(order.flatMap(band),1));
 const meshes=[false,true].map(tile=>{
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(levels[0]);
  const obj=new T.Mesh(g,solidMat);
  savedMeshes.push({x:0,y:0,z:-8,lod:4,obj,tile:tile?{levels}:null});
  staticStage.children.push(obj);
  return g
 });
 await api.prepare();
 let stream,mirrorStream,fail=false;
 context.renderer.render=(_,cam)=>{
  let base=0;
  for(const [i,g] of meshes.entries()){
   const j=i?level:0;
   if(cam!==camera&&cam!==context.mirrorCam){assert.equal(g.index,levels[j]);continue}
   const expected=orders[j].filter(seen).flatMap(band);
   const expectedStream=cam===camera?(stream??=g.index):(mirrorStream??=g.index);
   assert.equal(g.index,expectedStream);
   assert.deepEqual(g.drawRange,{start:base,count:expected.length});
   assert.deepEqual(Array.from(g.index.array.subarray(base,base+expected.length)),expected);
   base+=expected.length;
  }
  if(fail)throw Error('cancelled')
 };
 function check(){
  for(const [i,g] of meshes.entries()){
   assert.equal(g.index,levels[i?level:0]);
   assert.deepEqual(g.drawRange,{start:0,count:Infinity})
  }
 }
 let level=0;
 api.draw();check();
 const before=stream.version;
 api.draw(camera.clone());check();
 const prev=context.uniforms;
 context.mirrorCam=camera.clone();
 context.uniforms={uReflection:{value:1},uClip:{value:-200}};
 api.draw(context.mirrorCam);check();
 assert(mirrorStream&&mirrorStream!==stream);
 delete context.mirrorCam;context.uniforms=prev;
 camera.position.x=.017;camera.updateMatrixWorld();api.draw();check();
 assert.equal(stream.version,before);
 level=1;meshes[1].setIndex(levels[1]);context.sceneryIndex.last={};
 fail=true;assert.throws(()=>api.draw(),/cancelled/);check();
 assert(stream.version>before);
 fail=false;api.draw();check();
 level=2;meshes[1].setIndex(levels[2]);context.sceneryIndex.last={};api.draw();check();
 console.log('PASS packed facade and terrain indices, changing levels, mirrored and interrupted draws')
}
// The reprojected frustum must include every visible vertex, even at
// extreme aspect ratios and after roll. The merged paint order must
// follow the precise view, including a reversal inside a cached turn.
async function shortTurns(){
 const mat=context.viewBoxMaterial=new T.ShaderMaterial({defines:{PRIMITIVE:1,BOX_VIEW:1}});
 const boxes=[],points=[],shape=new T.BoxGeometry(),stage=staticStage.children;
 const saved=camera.clone(),previous=context.renderer.render,scene=context.scene;
 const project=api.view.setFromProjectionMatrix;
 function add(o){
  savedMeshes.push({x:0,y:0,z:-12,lod:1,obj:o});
  stage.push(o)
 }
 savedMeshes.length=stage.length=0;
 context.scene=new T.Scene();context.sceneryIndex={last:{}};
 camera.position.set(0,0,0);camera.rotation.set(0,0,0);camera.zoom=1;
 for(let j=0;j<6;j++){
  const g=new T.BufferGeometry(),x=(j-2.5)*.52;
  g.attributes={...shape.attributes};g.index=shape.index;
  const o=new T.InstancedMesh(g,mat,0);
  o.instanceMatrix=new T.InstancedBufferAttribute(new Float32Array([1,0,0,0,1,0,0,0,1,x,0,-16]),12);
  g.setAttribute('finish',new T.InstancedBufferAttribute(new Uint8Array([j,80,80,255]),4,true));
  o.count=1;o.boundingSphere=new T.Sphere(new T.Vector3(x,0,-16),1);
  add(o);boxes.push(o)
 }
 for(const fov of [37,68,99])for(const aspect of [.46,1.6,2.45])for(let i=0;i<28;i++){
  const z=8+i*21,h=Math.tan(fov*Math.PI/360)*z;
  const p=new T.Vector3(aspect*h*((i&1)?-1:1),h*((i&2)?-1:1),-z);
  const o=new T.Mesh(new T.BoxGeometry(.025,.025,.025).translate(p.x,p.y,p.z),solidMat);
  add(o);points.push({p,o})
 }
 await api.prepare();
 let tests=0,painted=0,projections=0,skipped=0;
 const lens=new T.Matrix4(),frustum=new T.Frustum();
 const direct=()=>{
  camera.updateMatrixWorld();
  const before=projections;
  api.draw();assert.equal(staticStage.children,stage);
  if(projections===before)skipped++;
  return projections-before
 };
 api.view.setFromProjectionMatrix=function(...a){projections++;return project.apply(this,a)};
 context.renderer.render=(_,cam)=>{
  if(cam!==camera)return;
  painted++;lens.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
  frustum.setFromProjectionMatrix(lens);
  const actual=new Set(staticStage.children);
  for(const {p,o} of points)if(frustum.containsPoint(p)){
   assert.ok(actual.has(o),'lost a visible corner sample');tests++
  }
  const merged=staticStage.children.filter(o=>o.material===mat);
  assert.equal(merged.length,1);
  const tone=merged[0].geometry.attributes.finish;
  const expected=boxes.map((o,j)=>({j,d:o.boundingSphere.center.clone().applyMatrix4(lens).z}))
    .sort((a,b)=>a.d-b.d||a.j-b.j).map(a=>a.j);
  assert.deepEqual(expected,boxes.map((_,j)=>tone.array[tone.offset+j*4]),'stale near-to-far order')
 };
 try{
  for(const fov of [37,68,99])for(const aspect of [.46,1.6,2.45]){
   camera.fov=fov;camera.aspect=aspect;camera.updateProjectionMatrix();
   camera.rotation.set(0,0,0);assert.equal(direct(),1);
   const mirror=camera.clone();
   for(let j=0;j<80;j++){
    const t=(j-20)*.14;
    camera.rotation.set(.011*Math.sin(.61*t),.023*Math.sin(t),.019*Math.cos(t),'YXZ');
    if(j%4===0){
     mirror.rotateY(.037);mirror.updateMatrixWorld();
     api.draw(mirror)
    }
    direct()
   }
  }
  // Stable outdoor bands permit short movements, including a camera
  // orbit. The same projection must never survive a long step or cut.
  context.sceneryIndex.last={stable:true};
  camera.fov=68;camera.aspect=1.6;camera.updateProjectionMatrix();
  camera.rotation.set(0,0,0);assert.equal(direct(),1);
  const start=skipped;
  for(let i=0;i<108;i++){
   camera.position.set(.132*Math.sin(.21*i),.04*Math.sin(.55*i),.071*Math.cos(.23*i));
   camera.rotation.set(.003*Math.cos(.67*i),.005*Math.sin(.41*i),-.002*Math.cos(.29*i));
   direct()
  }
  assert.ok(skipped-start>46);
  // Keep the current view covered while reserving extra room in the
  // direction of travel. A reversal can leave that border immediately.
  for(const axis of ['rotateY','rotateX'])for(const side of [-1,1]){
   context.sceneryIndex.last={stable:true};
   camera.position.set(0,0,0);camera.rotation.set(0,0,0);assert.equal(direct(),1);
   const before=skipped;
   for(let i=0;i<36;i++){camera[axis](side*.003);direct()}
   assert.ok(skipped-before>=29,'steady pan failed to reuse the reserved edge');
   context.sceneryIndex.last={stable:true};assert.equal(direct(),1);
   camera[axis](side*.003);assert.equal(direct(),1);
   // A shifted viewport edge may still be several cells inside the
   // conservative lens. It needs the same care as a stationary edge.
   roofEdge(3.5);
   camera[axis](-side*.006);assert.equal(direct(),1)
  }
  // Moving through a new distance band must always retraverse. Between
  // bands verify near-screen corners through steps, bob and reversals.
  camera.near=.18;camera.updateProjectionMatrix();
  for(const step of [.093,.186,.27]){
   let band=-Infinity;
   const before=skipped;
   for(let i=0;i<48;i++){
    const t=(step*i)%2.8,x=t<1.4?t-.7:2.1-t;
    camera.position.set(x,.02*Math.sin(.3*i),.12*x);
    camera.rotation.set(.001*Math.cos(.12*i),.00042*(i-24),0);
    if(Math.abs(x-band)>.34){
     band=x;context.sceneryIndex.last={stable:true};assert.equal(direct(),1)
    }else direct()
   }
   assert.ok(skipped-before>10,'short walks should reuse a conservative selection')
  }
  camera.position.x+=.36;assert.equal(direct(),1);
  context.sceneryIndex.last={};camera.position.set(0,0,0);assert.equal(direct(),1);
  camera.position.x=.001;assert.equal(direct(),1);
  camera.zoom=1.008;camera.updateProjectionMatrix();assert.equal(direct(),1);
  context.sceneryIndex.last={};assert.equal(direct(),1);
  camera.layers.enable(1);assert.equal(direct(),1);
  camera.setViewOffset(1400,800,6,4,1390,790);
  for(let j=0;j<5;j++){camera.rotateY(.0001);assert.equal(direct(),1)}
  assert.ok(tests>20000&&skipped>300,{tests,skipped});
 }finally{
  camera.copy(saved);context.renderer.render=previous;context.scene=scene;
  api.view.setFromProjectionMatrix=project;context.viewBoxMaterial=viewBoxMaterial;
  context.sceneryIndex=null
 }
 console.log('PASS short turns',painted,'views,',skipped,'reused,',tests,'corner probes')
}
// A sidestep replaces an interior range with another the same length.
// A joined draw must refresh both its transforms and paint even though
// the source buffer, its offset and its count are identical.
async function joinedSlices(){
 const saved=camera.clone(),previous=context.renderer.render,stage=staticStage.children;
 savedMeshes.length=stage.length=0;
 context.sceneryIndex={last:{}};
 camera.position.set(-1.5,0,0);camera.rotation.set(0,0,0);
 camera.fov=32;camera.aspect=camera.zoom=1;camera.near=.18;
 camera.clearViewOffset();camera.updateProjectionMatrix();camera.updateMatrixWorld();
 const mat=context.viewBoxMaterial=new T.ShaderMaterial({defines:{PRIMITIVE:1,BOX_VIEW:1}});
 const shape=new T.BoxGeometry(),x=k=>k<12||k>=84?0:k<36?-4:k<60?60:4;
 for(let i=0;i<4;i++){
  const g=new T.BufferGeometry(),v=new Float32Array(96*12),tone=new Uint8Array(96*4);
  g.attributes={...shape.attributes};g.index=shape.index;
  const o=new T.InstancedMesh(g,mat,0),z=-10-i*.1;
  for(let k=0;k<96;k++){
   const j=k*12;
   v[j]=v[j+4]=v[j+8]=.04;v[j+9]=x(k);v[j+11]=z;
   tone[4*k]=i;tone[4*k+1]=k
  }
  o.count=96;o.instanceMatrix=new T.InstancedBufferAttribute(v,12);
  g.setAttribute('finish',new T.InstancedBufferAttribute(tone,4,true));
  o.boundingSphere=new T.Sphere(new T.Vector3(0,0,z),64);
  savedMeshes.push({x:0,y:0,z,lod:1,obj:o});stage.push(o)
 }
 await api.prepare();
 const original=stage.map(o=>[o.instanceMatrix,o.geometry]);
 let stream,fail=false;
 context.renderer.render=()=>{
  assert.equal(staticStage.children.length,1);
  const o=staticStage.children[0],m=o.instanceMatrix,c=o.geometry.attributes.finish;
  assert.equal(o.count,4*48);
  if(stream)assert.equal(stream,m.data);
  stream=m.data;
  const gap=camera.position.x>0?12:36;
  for(let j=0;j<o.count;j++){
   const i=j%48,k=i<gap?i:i+48;
   assert.equal(m.array[m.offset+12*j+9],x(k));
   assert.equal(c.array[c.offset+4*j],Math.floor(j/48));
   assert.equal(c.array[c.offset+4*j+1],k)
  }
  if(fail)throw Error('cancelled')
 };
 const clean=()=>{
  assert.equal(staticStage.children,stage);
  for(const [i,o] of stage.entries()){
   assert.equal(o.count,96);assert.equal(o.instanceMatrix,original[i][0]);assert.equal(o.geometry,original[i][1])
  }
 };
 try{
  api.draw();clean();
  const version=stream.version;
  api.draw();clean();assert.equal(stream.version,version);
  camera.position.x=1.5;camera.updateMatrixWorld();
  fail=true;assert.throws(()=>api.draw(),/cancelled/);clean();
  assert.ok(stream.version>version);
  fail=false;api.draw();clean()
 }finally{
  camera.copy(saved);context.renderer.render=previous;
  context.viewBoxMaterial=viewBoxMaterial;context.sceneryIndex=null
 }
 console.log('PASS joined equal-length ranges, paint refresh and cancellation')
}
// An intervening movable object breaks a continuous run. Without that
// barrier the first draw can overwrite pages cached by the second one.
async function boxPages(){
 const saved=camera.clone(),prior=context.renderer.render,stage=staticStage.children;
 savedMeshes.length=stage.length=0;
 const previous=context.viewBoxMaterial,mat=context.viewBoxMaterial=new T.ShaderMaterial({defines:{PRIMITIVE:1,BOX_VIEW:1}});
 camera.position.set(0,0,0);camera.rotation.set(0,0,0);camera.updateMatrixWorld();
 const mirror=camera.clone(),shape=new T.BoxGeometry(),sizes=[58,62,1,71,72];
 for(const [id,n] of sizes.entries()){
  const g=new T.BufferGeometry(),v=new Float32Array(n*12),ink=new Uint8Array(n*4),z=-12-id;
  for(let k=0;k<n;k++){
   v[k*12]=v[k*12+4]=v[k*12+8]=.01;
   v[k*12+9]=k/128;v[k*12+11]=z;ink[k*4]=id;ink[k*4+1]=k
  }
  g.attributes={...shape.attributes,finish:new T.InstancedBufferAttribute(ink,4,true)};g.index=shape.index;
  const o=new T.InstancedMesh(g,mat,0);o.count=n;o.userData.borrowable=id===2;
  o.instanceMatrix=new T.InstancedBufferAttribute(v,12);
  o.boundingSphere=new T.Sphere(new T.Vector3(0,0,z),1);
  savedMeshes.push({x:0,y:0,z,lod:1,obj:o});stage.push(o)
 }
 await api.prepare();
 const original=stage.map(o=>[o.instanceMatrix,o.geometry]);
 let fail=false;
 context.renderer.render=(_,cam)=>{
  const ordered=staticStage.children.filter(o=>o.visible).sort((a,b)=>b.boundingSphere.center.z-a.boundingSphere.center.z);
  const groups=stage[2].visible?[[0,1],[2],[3,4]]:[[0,1,3,4]];
  assert.equal(ordered.length,groups.length);
  for(const [i,ids] of groups.entries()){
   const o=ordered[i],m=o.instanceMatrix,c=o.geometry.attributes.finish;
   if(ids.length>1)assert.equal(m.data.count,cam===camera?6144:3072);
   let k=0;
   for(const id of ids)for(let j=0;j<sizes[id];j++,k++){
    assert.equal(m.array[(m.offset||0)+k*12+9],j/128);
    assert.equal(m.array[(m.offset||0)+k*12+11],-12-id);
    assert.equal(c.array[(c.offset||0)+4*k],id);assert.equal(c.array[(c.offset||0)+4*k+1],j)
   }
   assert.equal(o.count,k)
  }
  if(fail)throw Error('interrupted pages')
 };
 try{
  for(const visible of [true,false,true,false,true]){
   stage[2].visible=visible;context.sceneryIndex={last:{}};
   for(const cam of [camera,mirror]){
    fail=!visible&&cam===camera;
    if(fail)assert.throws(()=>api.draw(cam),/interrupted pages/);else api.draw(cam);
    assert.equal(staticStage.children,stage);
    for(const [i,o] of stage.entries()){
     assert.equal(o.count,sizes[i]);assert.equal(o.instanceMatrix,original[i][0]);assert.equal(o.geometry,original[i][1])
    }
   }
  }
 }finally{
  camera.copy(saved);context.renderer.render=prior;context.viewBoxMaterial=previous;context.sceneryIndex=null
 }
 console.log('PASS joined box pages, barrier changes, mirror and interrupted draws')
}
// Only adjacent, far rows with the same template may share a draw.
// Let a dense facade reclaim the borrowed space, then verify the plants
// and their paint on return, including a template switch in the same slot.
async function joinedPlants(){
 const saved=camera.clone(),previous=context.renderer.render,stage=staticStage.children;
 savedMeshes.length=stage.length=0;
 context.sceneryIndex={last:{}};
 camera.position.set(0,0,0);camera.rotation.set(0,0,0);
 camera.fov=55;camera.aspect=camera.zoom=1;camera.clearViewOffset();
 camera.updateProjectionMatrix();camera.updateMatrixWorld();
 context.viewBoxMaterial=new T.ShaderMaterial({defines:{PRIMITIVE:1,BOX_VIEW:1}});
 const plant=context.plantMaterial=new T.ShaderMaterial({defines:{PRIMITIVE:1,PLANT_BATCH:1}});
 const shapes=[new T.BoxGeometry(),new T.BoxGeometry(2,1,1)];
 const dense=new T.ShaderMaterial({defines:{PRIMITIVE:1}});
 function add(id,n,material){
  const shape=shapes[id<5?0:1],v=new Float32Array(n*12),tone=new Uint8Array(n*4);
  const z=-10-id;
  for(let j=0;j<n;j++){
   const k=j*12;
   v[k]=v[k+4]=v[k+8]=.25;v[k+11]=z;
   v[k+9]=j>=12&&j<52?90:id/16;
   tone[4*j]=id;tone[4*j+1]=j
  }
  const finish=new T.InstancedBufferAttribute(tone,4,true);
  const level=()=>{
   const g=new T.BufferGeometry();
   g.attributes={...shape.attributes,finish};g.index=shape.index;
   return g
  };
  const near=level(),far=level();
  const o=new T.InstancedMesh(id===2?near:far,material,0);
  o.instanceMatrix=new T.InstancedBufferAttribute(v,12);o.count=n;
  o.boundingSphere=new T.Sphere(new T.Vector3(0,0,z),92);
  savedMeshes.push({x:0,y:0,z,lod:1,obj:o,rounded:[near,near,near,far]});
  stage.push(o)
 }
 for(let i=0;i<7;i++)add(i,i?1:64,plant);
 add(7,9600,dense);
 await api.prepare();
 const facade=stage.pop(),original=stage.map(o=>[o.instanceMatrix,o.geometry.attributes.finish]);
 let fail=false,stream;
 context.renderer.render=(_,cam)=>{
  const unjoined=cam!==camera||stage.includes(facade),split=stage[2].geometry===savedMeshes[2].rounded[0];
  const plants=staticStage.children.filter(o=>o.material===plant);
  const groups=unjoined?stage.slice(0,7).map((_,i)=>[i]):
   split?[[0,1],[2],[3,4],[5,6]]:[[0,1,2,3,4],[5,6]];
  assert.equal(plants.length,groups.length);
  for(const [i,ids] of groups.entries()){
   const o=plants[i],m=o.instanceMatrix,g=o.geometry,c=g.attributes.finish;
   assert.equal(g.attributes.position,shapes[ids[0]<5?0:1].attributes.position);
   if(ids.length>1||!ids[0]&&cam===camera){
    stream??=m.data;assert.equal(m.data,stream);
    assert.equal(stream.count,12288)
   }
   let k=0;
   for(const id of ids)for(let j=0;j<(id?1:64);j++){
    if(cam===camera&&j>=12&&j<52)continue;
    assert.equal(m.array[(m.offset||0)+k*12+9],j>=12&&j<52?90:id/16);
    assert.equal(c.array[(c.offset||0)+k*4],id);
    assert.equal(c.array[(c.offset||0)+k*4+1],j);
    k++
   }
   assert.equal(o.count,k)
  }
  if(fail)throw Error('cancelled')
 };
 function check(){
  assert.equal(staticStage.children,stage);
  for(let i=0;i<7;i++){
   const o=stage[i];
   assert.equal(o.instanceMatrix,original[i][0]);assert.equal(o.count,i?1:64);
   assert.equal(o.geometry.attributes.finish,original[i][1])
  }
 }
 try{
  api.draw();check();const version=stream.version;
  api.draw(camera.clone());api.draw();check();assert.equal(stream.version,version);
  for(const level of [3,0]){
   stage[2].geometry=savedMeshes[2].rounded[level];context.sceneryIndex.last={};
   api.draw();check()
  }
  stage.push(facade);context.sceneryIndex.last={};fail=true;
  assert.throws(()=>api.draw(),/cancelled/);check();fail=false;
  stage.pop();context.sceneryIndex.last={};api.draw();check()
 }finally{
  camera.copy(saved);context.renderer.render=previous;context.sceneryIndex=null;
  context.viewBoxMaterial=viewBoxMaterial;delete context.plantMaterial
 }
 console.log('PASS far plant order, template changes, mirror, shared capacity and interrupted draws')
}
// Validate the reflection scissor independently by projecting water samples.
// In particular the second, slightly higher pool still uses this texture.
// Include camera roll, near-plane intersections, portrait and very wide views.
function mirrorSamples(){
 const file=fs.readFileSync(path.join(root,'src/render.js'),'utf8');
 const source=file.slice(file.indexOf('const mirrorWindow='),file.indexOf('const mirrorDirection='));
 const windowFor=vm.runInNewContext(source+'\nmirrorWindow',{...context,V3:()=>new T.Vector3()});
 const cam=new T.PerspectiveCamera(64,1.6,.18,5200),pv=new T.Matrix4(),q=new T.Vector4();
 const tex={scissor:new T.Vector4()},level=4.25;
 const water=[{l:-36,r:36,t:-37,b:-4,y:level},{l:41,r:58,t:-13,b:0,y:level+.176},
  {l:-500,r:500,t:-500,b:500,y:level+3}];
 for(const s of water){
  s.p=[[s.l,s.t],[s.r,s.t],[s.r,s.b],[s.l,s.b]];
  s.waterIndices=[0,1,2,0,2,3]
 }
 let reduced=0,samples=0;
 for(let i=0;i<960;i++){
  const [W,H]=[[960,600],[640,384],[384,384]][i%3];tex.width=W;tex.height=H;
  cam.position.set(rand()*94-42,level-.05-rand()**3*21,rand()*56-25);
  cam.lookAt(rand()*65-24,level+rand()*8-4,rand()*33-34);
  cam.aspect=[.45,1.78,2.6][i%3];cam.fov=42+rand()*48;cam.rotateZ(rand()-.5);
  cam.updateProjectionMatrix();cam.updateMatrixWorld();
  // Exercise both half-texel limits of the off-axis mirror projection.
  if(i%3){
   cam.projectionMatrix.elements[8]+=(i&1?1:-1)/W;
   cam.projectionMatrix.elements[9]+=(i&2?1:-1)/H;
   cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
  }
  pv.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
  const streaks=!!(i&1),du=streaks?.027:.019,dv=streaks?.052:.038;
  const lens=windowFor(tex,cam.projectionMatrix,pv,level,water,streaks);
  if(!tex.scissorTest){assert.equal(lens,cam.projectionMatrix);continue}
  const {x,y,z:w,w:h}=tex.scissor;reduced++;
  assert(x>=0&&x+w<=W&&w>0&&y>=0&&y+h<=H&&h>0);
  // The culling frustum and the GPU window must project to the same edges.
  const matrix=lens.clone().multiply(cam.projectionMatrixInverse.clone());
  for(const u of [-1,1])for(const v of [-1,1]){
   q.set((2*x+w*(u+1))/W-1,(2*y+h*(v+1))/H-1,.5,1).applyMatrix4(matrix);
   assert(Math.abs(q.x-u)<1e-8&&Math.abs(q.y-v)<1e-8)
  }
  for(const s of water.slice(0,2))for(let j=0;j<=8;j++)for(let k=0;k<=8;k++){
   q.set(s.l+(s.r-s.l)*j/8,s.y,s.t+(s.b-s.t)*k/8,1).applyMatrix4(pv);
   if(q.w<.001)continue;
   const u=W*(.5+.5*q.x/q.w),v=H*(.5+.5*q.y/q.w);
   if(u< -du*W||u>(1+du)*W||v< -dv*H||v>(1+dv)*H)continue;
   assert(x===0||u-du*W>x+1);
   assert(y===0||v-dv*H>y+1);
   assert(x+w===W||u+du*W<x+w-1);
   assert(y+h===H||v+dv*H<y+h-1);
   samples++
  }
 }
 assert(reduced>400&&samples>8000);
 console.log('PASS 960 mirror poses,',reduced,'smaller draw areas,',samples,'water samples with wave and streak margins')
}
// Three's separating-axis triangle/box test is independent of the lake's
// half-plane clipping. Include a corner missed by three different edges
// and a visible triangle with every vertex outside the viewport.
function waterCorners(){
 const file=fs.readFileSync(path.join(root,'src/render.js'),'utf8');
 const code=file.slice(file.indexOf('const waterView='),file.indexOf('function waterFade('));
 const visible=vm.runInNewContext(code+'\nwaterInView',{...context});
 const view=new T.Frustum().setFromProjectionMatrix(new T.Matrix4());
 const inner=new T.Box3(new T.Vector3(-1,-1,-1),new T.Vector3(1,1,1));
 const outer=inner.clone().expandByScalar(.016);
 const surface={y:0,p:[],waterIndices:[0,1,2],outcodes:new Uint8Array(3)};
 const check=p=>{surface.p=p;return visible(surface,view)};
 assert(!check([[1.1,1.1],[2,.5],[.5,2]]),'reflected a dry corner');
 assert(check([[1.1,1.1],[1.5,.1],[.1,1.5]]),'dropped a visible corner');
 assert(check([[1.01,0],[2,-1],[2,1]]),'lost the shoreline tolerance');
 assert(check([[-5,-3],[5,-3],[0,5]]),'dropped a triangle covering the viewport');
 let hits=0,misses=0;
 for(let i=0;i<2000;i++){
  const p=Array.from({length:3},()=>[rand()*12-6,rand()*12-6]);
  const triangle=new T.Triangle(...p.map(([x,z])=>new T.Vector3(x,0,z)));
  if(inner.intersectsTriangle(triangle)){assert(check(p));hits++}
  else if(!outer.intersectsTriangle(triangle)){assert(!check(p));misses++}
 }
 assert(hits>300&&misses>300);
 console.log('PASS water corners,',hits,'visible triangles,',misses,'dry triangles')
}
function mirrorGrid(){
 const file=fs.readFileSync(path.join(root,'src/render.js'),'utf8');
 const source=file.slice(file.indexOf('const mirrorDirection='),file.indexOf('function resize('));
 const eye=new T.PerspectiveCamera(62,16/9,.18,5200),mirror=new T.PerspectiveCamera();
 eye.position.set(-322,6.4,-360);
 const level=4.73,previous=new T.Matrix4(),vp=new T.Matrix4(),capture=new T.Vector4();
 const water={y:level,strength:1,area:8000,w:90,d:170};
 const sim={...context,camera:eye,mirrorCam:mirror,mirrorBuffer:null,mirrorTime:-100,reflectionLevel:-999,
  uniforms:{uMirrorMatrix:{value:vp},uMirrorCapture:{value:capture}},V3:()=>new T.Vector3(),hypot:Math.hypot,round:Math.round,
  visualOptions:{},thinDevice:true,quality:1,elapsed:3,season:1,night:0,mirrorTarget:()=>water,
  lowWaterline:{update(){}},setU(){},mirrorWindow(){},ponds:[],streams:{},floating:{},sky:{position:new T.Vector3()},
  fitVisibleFrame(){},renderer:{setRenderTarget(){}},campusSight:{draw(){}},releaseViewDepth:null};
 const update=vm.runInNewContext(source+'\nupdateReflections',sim);
 const ray=new T.Vector4(),oldRay=ray.clone();
 let count=0;
 function sample(reset=false,force=false){
  sim.elapsed+=.08;
  previous.copy(vp);
  const lens=eye.projectionMatrix.clone();
  assert.ok(update(force));assert.ok(!update());
  assert.ok(eye.projectionMatrix.equals(lens));
  const m=mirror.projectionMatrix,undo=m.clone().multiply(mirror.projectionMatrixInverse);
  assert.ok(undo.elements.every((v,i)=>Math.abs(v-+(i%5===0))<1e-9));
  oldRay.set(0,0,-1,0).applyMatrix4(mirror.matrixWorld);
  ray.copy(oldRay).applyMatrix4(vp);oldRay.applyMatrix4(previous);
  for(const [i,pixels] of [[0,sim.mirrorBuffer.width],[1,sim.mirrorBuffer.height]]){
   const shift=(m.elements[8+i]-lens.elements[8+i])*pixels*.5;
   assert.ok(Math.abs(shift)<.500001);
   if(reset)assert.equal(shift,0);
   else{
    const move=(ray.getComponent(i)/ray.w-oldRay.getComponent(i)/oldRay.w)*pixels*.5;
    assert.ok(Math.abs(move-Math.round(move))<1e-8);count++
   }
  }
 }
 for(const [aspect,tier] of [[2.16,1],[.5,1],[1.77,2]]){
  eye.rotation.set(.07,-1.44,0,'YXZ');
  sim.quality=tier;eye.aspect=aspect;eye.updateProjectionMatrix();sample(true);
  for(const angle of [.035,.07,.14,.28,2.2,4.9,1.5,-2.1,-5.2,-2.1,1.5,4.9,0]){
   eye.rotation.set(.07+angle*.002,-1.44+angle*Math.PI/180,0,'YXZ');sample()
  }
  const stable=vp.clone();sample();assert.ok(vp.equals(stable));
  eye.position.x+=.4;sample(true);
  eye.rotateY(.4);sample(true);
  eye.zoom+=.1;eye.updateProjectionMatrix();assert.ok(!update());sample(true);
  sim.elapsed+=.3;eye.rotateY(.012);sample(true);
  sim.elapsed-=.5;eye.rotateY(.012);sample(true);
  eye.rotateY(.012);sample(true,true)
 }
 // Turn and rise together as in a walking jump. The fixed world point
 // under the centre of the new image must land on the old texel grid.
 for(const lift of [.07,.15,.23,.12,.03,-.03,-.13,-.25,-.19]){
  const before=vp.clone();
  eye.position.x+=.071;eye.position.y+=lift;eye.rotateY(.003);
  sim.elapsed+=.075;assert.ok(update());
  const point=new T.Vector4(0,0,-capture.w,1).applyMatrix4(mirror.matrixWorld);
  const a=point.clone().applyMatrix4(before),b=point.clone().applyMatrix4(vp);
  for(const [axis,size] of [['x',sim.mirrorBuffer.width],['y',sim.mirrorBuffer.height]]){
   const step=.5*size*(b[axis]/b.w-a[axis]/a.w);
   assert.ok(Math.abs(step-Math.round(step))<1e-7,'subpixel shift at the reflected bank');
  }
 }
 assert.ok(mirror.projectionMatrix.elements[0]<eye.projectionMatrix.elements[0]);
 assert.ok(mirror.projectionMatrix.elements[5]<eye.projectionMatrix.elements[5]);
 assert.equal(sim.mirrorBuffer.samples,0);
 // The stored eye belongs to the actual mirror capture, not an intervening
 // frame. When the camera walks the uniform must move with the map.
 const held=capture.clone();
 assert.equal(held.w,110);
 eye.position.x+=.06;sim.elapsed+=.01;
 assert.ok(!update()&&capture.equals(held));
 sample(true,true);
 assert.deepEqual(capture.toArray().slice(0,3),eye.position.toArray());
 for(const pool of [{...water,area:120},{...water,circulating:true}]){
  assert.ok(update(true,pool));assert.equal(capture.w,0)
 }
 assert.ok(update(true));assert.equal(capture.w,held.w);
 // Switch on a wider footprint before another refresh would normally
 // be due. The map must be repainted once, even at the same timestamp.
 sim.night=.3;assert.ok(update());assert.ok(!update());
 sim.quality=1;sim.night=0;sample(true);
 sim.night=.3;assert.ok(!update());
 sim.season=3;assert.ok(update());assert.ok(!update());
 sim.quality=2;assert.ok(update(true));
 let captures=0;
 for(let k=0;k<60;k++){
  sim.elapsed+=1/60;
  if(update())captures++
 }
 assert.equal(captures,12);
 sim.elapsed+=1/30;eye.rotateY(.005);assert.ok(update());
 sim.elapsed+=1/30;eye.position.z+=.01;assert.ok(update());
 sim.elapsed+=1/30;assert.ok(!update());assert.ok(update(true));
 sim.visualOptions.reflectionLimit=6;
 sim.elapsed+=.125;assert.ok(!update());
 sim.elapsed+=.05;assert.ok(update());
 console.log('PASS 60 stationary frames,',captures,'reflections, full turn and walk rate, explicit refresh and preset limit');
 // Browser timestamps are usually rounded to a fraction of a millisecond.
 // A 33.3 ms pair should occupy two frames, without borrowing the same
 // tolerance on every capture and drifting over the user's rate limit.
 for(const [hz,tier,limit] of [[60,2,0],[90,2,0],[120,2,0],[60,1,0],[60,2,6],[60,2,10]]){
  for(const scale of [1000,10000]){
   sim.quality=tier;sim.visualOptions.reflectionLimit=limit;sim.elapsed=0;
   assert(update(true));
   const rate=limit||(tier===2?30:15);
   let frames=0;
   for(let i=1;i<=hz*3;i++){
    sim.elapsed=Math.round(i*scale/hz)/scale;
    eye.rotateY(.002);
    if(update()){
     frames++;
     assert(sim.elapsed+.0008>=frames/rate,'reflection clock raced ahead');
     assert(!update(),'same timestamp submitted twice')
    }
   }
   assert.equal(frames,3*rate,'unstable pan at '+hz+' Hz, '+scale+' ticks/s')
  }
 }
 console.log('PASS rounded frame clocks at 60, 90 and 120 Hz, balanced and custom mirror caps');
 console.log('PASS reflected grid alignment',count,'axes, bounded shifts, resets and inverse projection')
}
check().then(ranges).then(slices).then(canopyRows).then(terrain).then(groupedDraws)
 .then(()=>middleRanges()).then(()=>middleRanges('wood')).then(diningRoom).then(faceRanges)
 .then(shortTurns).then(joinedSlices).then(boxPages).then(joinedPlants).then(mirrorSamples).then(mirrorGrid).then(waterCorners)
 .catch(e=>{console.error(e);process.exitCode=1});
