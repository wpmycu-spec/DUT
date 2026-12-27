// Independent geometric test. A finite depth requires all four rays for a
// cell to hit the SAME opaque solid before that depth. The reference works in
// each box's coordinate frame with a ray/slab test, not a projected polygon.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),T=require(path.join(root,'assets/three.min.js'));
let seed=372822;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const camera=new T.PerspectiveCamera(64,1.6,.05,5200);
const savedMeshes=[],viewBoxMaterial=new T.MeshBasicMaterial(),staticStage={children:[]};
const source=fs.readFileSync(path.join(root,'src/sight.js'),'utf8');
const hook='return {prepare,filter,draw}';
assert.ok(source.includes(hook));
const context=vm.createContext({T,camera,savedMeshes,staticStage,viewBoxMaterial,indoor:'',
 mat4:()=>new T.Matrix4(),min:Math.min,max:Math.max,abs:Math.abs,floor:Math.floor,
 renderer:{render(){throw Error('lost context')}},scene:{}});
const api=vm.runInContext(source.replace(hook,'return {prepare,filter,draw,depth,W,H}')+'\ncampusSight',context);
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
function hit(origin,u,limit){
 const start=[origin.x,origin.y,origin.z],dir=[u.x,u.y,u.z];
 let a=0,b=limit;
 for(let i=0;i<3;i++){
  if(Math.abs(dir[i])<1e-10){if(Math.abs(start[i])>.5)return false;continue}
  const s=(-.5-start[i])/dir[i],t=(.5-start[i])/dir[i];
  a=Math.max(a,Math.min(s,t));b=Math.min(b,Math.max(s,t));
  if(a>b)return false
 }
 return b>=camera.near&&a<=limit
}
async function check(){
 await api.prepare();
 let checked=0,dropped=0,empty=0,views=0;
 const {W,H,depth}=api,up=new T.Vector3(),right=new T.Vector3(),forward=new T.Vector3(),dir=new T.Vector3();
 const grid=new Uint8Array(W*H);
 function inspect(){
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
  const list=api.filter(camera);
  dropped+=savedMeshes.length-list.length;
  let count=0;
  grid.fill(0);views++;
  const ry=Math.tan(camera.fov*Math.PI/360),rx=ry*camera.aspect;
  for(const shape of shapes){
   if(!shape.o.visible)continue;
   const m=shape.inv.clone().multiply(camera.matrixWorld);
   const origin=new T.Vector3().setFromMatrixPosition(m);
   up.setFromMatrixColumn(m,1).multiplyScalar(ry);
   right.setFromMatrixColumn(m,0).multiplyScalar(rx);
   forward.setFromMatrixColumn(m,2).negate();
   for(let j=0;j<depth.length;j++){
    if(!Number.isFinite(depth[j])||grid[j])continue;
    let corners=0;
    for(let k=0;k<4;k++){
     const u=2*(j%W+(k&1))/W-1,v=2*(Math.floor(j/W)+(k>>1))/H-1;
     dir.copy(forward).addScaledVector(up,v).addScaledVector(right,u);
     if(!hit(origin,dir,depth[j]))break;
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
 for(let i=0;i<168;i++){
  camera.fov=33+rand()*65;camera.aspect=[.4,.71,1.33,1.78,2.58,3.1][i%6];
  camera.position.set(-18+36*rand(),-1+10*rand(),-12+24*rand());
  camera.lookAt(-14+28*rand(),-8+21*rand(),-26+24*rand());
  inspect()
 }
 for(const s of shapes)s.o.visible=false;
 inspect();assert.ok(depth.every(x=>x===Infinity),'Invisible walls or parked objects cast an occlusion');
 const original=staticStage.children;
 assert.throws(()=>api.draw(),/lost context/);assert.equal(original,staticStage.children);
 assert.ok(checked>20000&&empty&&dropped>0);
 console.log('PASS screen clipping and occlusion', {views,checked,empty,dropped})
}
check().catch(e=>{console.error(e);process.exitCode=1});
