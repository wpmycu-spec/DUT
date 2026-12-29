// node tests/hedges.cjs
// Production geometry, packed leaf mask and a dense path of clipped hedges.
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path');
const root=join(__dirname,'..'),T=require(join(root,'assets/three.min.js'));
const src=['core','maincourt','shrubs'].map(f=>readFileSync(join(root,'src',f+'.js'),'utf8')).join('\n');
const build=Function('THREE','WORLD',src+`
 const uniforms={},sharedGL='',tinyDevice=false,visualOptions={meadows:true,conserve:false};
 let quality=0,indoor='';
 function makeShader(vertexShader,fragmentShader,opts){return new T.ShaderMaterial({vertexShader,fragmentShader,...opts})}
 function groundShade(){}
 function visit(x,tier,conserve=false,height=1.6){
  quality=tier;visualOptions.conserve=conserve;
  hedgeTips.hide();hedgeTips.update({x,y:terrain(x,0)+height,z:0});
  return scene.children.find(o=>o.isMesh)
 }
 return {template:i=>courtPlantTemplate('shrub',i),mask:fillHedgeMask,record:hedgeTips.record,visit}
`);
const world=require(join(root,'assets/world.json'));
const {template,mask,record,visit}=build(T,world);

// Coarse meshes borrow the near mesh's culling sphere. Check all levels
// and the surface orientation before the fragment shader flips back faces.
const g=template(0);
g.computeBoundingSphere();
for(let i=0;i<4;i++){
 const {position:p,normal:n}=template(i).attributes;
 assert(p.count/3<=[44,30,18,10][i]);
 // The two close levels should read as clipped rounds from any street
 // direction, without isolated tips projecting out from the solid core.
 if(i<2)for(let j=0;j<360;j++){
  const yaw=j*Math.PI/180,dx=Math.cos(yaw),dz=Math.sin(yaw);
  let reach=-Infinity;
  for(let k=0;k<p.count;k++)reach=Math.max(reach,p.getX(k)*dx+p.getZ(k)*dz);
  assert(reach>.9&&reach<1.1,'angular silhouette at '+j+' degrees')
 }
 const seen=new Map();
 for(let j=0;j<p.count;j+=3){
  const [a,b,c]=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(p,j+k));
  assert(b.sub(a).cross(c.sub(a)).dot(a)>0,'inward or degenerate shrub face');
  for(let k=j;k<j+3;k++){
   const v=new T.Vector3().fromBufferAttribute(p,k),normal=new T.Vector3().fromBufferAttribute(n,k);
   assert(g.boundingSphere.distanceToPoint(v)<1e-5,'coarse crown outside the near bound');
   assert(Math.abs(normal.length()-1)<1e-5);
   const key=v.toArray().join();
   if(seen.has(key))assert(normal.dot(seen.get(key))>.95,'hard seam across the clipped crown');
   seen.set(key,normal)
  }
 }
}
const bytes=new Uint8Array(512*512*4).fill(61);
mask(bytes,512);
let mean=0,energy=0;
for(let k=0;k<bytes.length;k+=4){
 assert(bytes[k]===61&&bytes[k+1]===61&&bytes[k+2]===61,'grain channels changed');
 mean+=bytes[k+3]/(512*512);energy+=bytes[k+3]**2/(512*512)
}
assert(mean>124&&mean<132,'incorrect average leaf brightness for distant mipmaps');
assert(energy-mean*mean>35**2,'flat leaf texture');

// Move from an open stretch to a dense garden. The range may change by
// no more than the distance travelled when a new set enters the buffer.
const batch=new T.InstancedMesh(g,new T.MeshBasicMaterial(),371);
const finish=new T.InstancedBufferAttribute(new Uint8Array(batch.count*4),4,true);
g.setAttribute('finish',finish);
for(let i=0;i<batch.count;i++){
 batch.setMatrixAt(i,new T.Matrix4().makeScale(.43,.36,.41).setPosition((i%53-26)*.73,.4,1+Math.floor(i/53)*.63));
 finish.setXYZW(i,.31,.53,.22,8/255)
}
record(batch);
assert(!visit(0,0)&&!visit(0,2,true),'shoots allocated on lightweight preset');
// The CPU/older-engine layout has a fourth component per column. Each
// seed and shoot must match when the same anchor uses affine columns.
const packed=build(T,world),full=batch.instanceMatrix.array;
const affine=full.filter((_,i)=>i%4!==3);
packed.record({count:batch.count,geometry:g,instanceMatrix:new T.InstancedBufferAttribute(affine,12)});
for(const x of [-19,-7,0,4,17]){
 const a=visit(x,2),b=packed.visit(x,2);
 assert.equal(b.geometry.instanceCount,a.geometry.instanceCount);
 for(const [name,attr] of Object.entries(a.geometry.attributes)){
  if(!attr.isInstancedBufferAttribute)continue;
  const n=a.geometry.instanceCount*attr.itemSize;
  assert.deepEqual(b.geometry.attributes[name].array.subarray(0,n),attr.array.subarray(0,n),name)
 }
}
for(const tier of [1,2]){
 let last,low=Infinity,high=0;
 for(let i=-424;i<=160;i++){
  const o=visit(i/16,tier),range=o.material.uniforms.uHedgeReach.value;
  if(last!=null)assert(Math.abs(range-last)<=1/16+1e-6,'hedge detail popped');
  assert(o.geometry.instanceCount<=(tier===1?56:108)&&o.geometry.index.count/3<=180);
  low=Math.min(low,range);high=Math.max(high,range);last=range
 }
 assert(high-low>1&&low>0,'path failed to exercise the density limit')
}
assert(visit(0,2,false,7.4).material.uniforms.uHedgeReach.value<.12);
assert(!visit(0,2,false,7.6).visible&&!visit(0,0).visible&&!visit(0,2,true).visible);
console.log('PASS four shrub silhouettes, culling bounds, shared grain, density transitions and mobile budget');
