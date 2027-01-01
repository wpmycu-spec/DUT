// node tests/season_hedges.cjs
// The hand-cut crowns on the ginkgo walk are faces, not round plant meshes.
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path');
const root=join(__dirname,'..'),T=require(join(root,'assets/three.min.js'));
const src=['core','terraces','shrubs'].map(name=>readFileSync(join(root,'src',name+'.js'),'utf8')).join('\n');
const fixture=Function('THREE','WORLD',src+`
 const uniforms={uSeason:{value:0}},tinyDevice=false,visualOptions={meadows:true},sharedGL='',indoor='';
 let quality;
 function groundShade(){throw Error('seasonal shoots changed the ground shadow map')}
 function packedMask(data,w,h){return new T.DataTexture(data,w,h,T.RedFormat)}
 function makeShader(vertexShader,fragmentShader,opts){return new T.ShaderMaterial({vertexShader,fragmentShader,...opts})}
 const walk=seventhLane(B),x=-5.965,z=22.41,f=walk.frame(x,z,PI/2,walk.g(x,z));
 const tops=[];
 f.box=()=>{};
 f.face=p=>{if(p.length===4&&p[0][2]<0&&p[2][2]>0)tops.push(p)};
 xishanClipped(f,3.42,.821,-.104,.959,5,randomSeed(73773));
 function view(s,q,throughLens=false){
  quality=q;uniforms.uSeason.value=s;
  hedgeTips.hide();hedgeTips.update(throughLens?camera.position:{x:f.x,y:f.y+1.66,z:f.z});
  return scene.children.find(a=>a.isMesh)
 }
 return {f,tops,view,camera,record:hedgeTips.record}
`);
const {f,tops,view,camera,record}=fixture(T,require(join(root,'assets/world.json')));
assert.equal(tops.length,5);
assert(!view(0,0),'lightweight view allocated a shoot pool');
const mesh=view(0,1),g=mesh.geometry;
assert.equal(g.instanceCount,tops.length);
const {position,origin,sizeSeed,uv,blade,bud}=g.attributes;
assert.equal(bud.count,position.count);
assert.equal(g.index.count/3,176);
const shoots=new Set();
let lips=0;
for(let i=0;i<position.count;i++){
 const id=bud.getW(i),petal=new T.Vector3().fromBufferAttribute(bud,i);
 if(!uv.getX(i))assert.equal(petal.length(),0,'free-floating base');
 else{
  if(id)shoots.add(id);
  if(uv.getX(i)===1&&petal.length()>80)lips++;
  assert(petal.length()<124,'signed bud offset overflow');
 }
}
assert.equal(lips,44,'missing lower or upper whorl');
assert.equal(shoots.size,4);
for(let i=0;i<g.index.count;i+=3){
 const keys=[0,1,2].map(k=>bud.getW(g.index.getX(i+k)));
 assert.equal(new Set(keys).size,1,'partial blossom across a triangle');
}
for(let i=0;i<g.instanceCount;i++){
 const dx=origin.getX(i)-f.x,dz=origin.getZ(i)-f.z,u=dx*f.c-dz*f.s;
 const top=tops.find(([a,b])=>a[0]<u&&u<b[0]);
 assert(top&&Math.abs(dx*f.s+dz*f.c)<.001,'shoot outside hedge');
 const y=origin.getY(i)-f.y,size=new T.Vector3().fromBufferAttribute(sizeSeed,i);
 assert(y+size.y<=Math.min(top[0][1],top[1][1])+.001,'shoot not seated on lower shoulder');
 for(let j=0;j<position.count;j++){
  const root=new T.Vector3().fromBufferAttribute(position,j).applyAxisAngle(T.Object3D.DEFAULT_UP,sizeSeed.getW(i)).multiply(size);
  const span=Math.max(Math.hypot(blade.getX(j),blade.getZ(j))*1.103,Math.hypot(bud.getX(j),bud.getZ(j))*.0005);
  assert(Math.abs(root.z)+span<.515,'shoot over pavement');
 }
}
for(const q of [1,2])for(const s of [0,1,2,3,1,3,0]){
 assert.equal(view(s,q),mesh,'scene resources replaced on season change');
 assert.equal(g.instanceCount,s===3?0:5,'incorrect season at a stationary camera');
 assert.equal(mesh.visible,s!==3);
}
// Put existing shrubs and a hydrangea bed in the same cell. Only large
// green crowns and flowers within a few metres should get extra detail.
function bed(blue){
 const n=blue?4:64,geometry=new T.BufferGeometry();
 const batch=new T.InstancedMesh(geometry,new T.MeshBasicMaterial(),n);
 const finish=new T.InstancedBufferAttribute(new Uint8Array(n*4),4,true);
 geometry.setAttribute('finish',finish);
 for(let i=0;i<n;i++){
  const flower=blue&&i>=2,r=flower?.14:blue&&i===1?.25:.431;
  const x=blue?f.x+(i===3?7:0):f.x+2+(i%8)*.41;
  batch.setMatrixAt(i,new T.Matrix4().makeScale(r,flower?.118:.33,r).setPosition(x,f.y+(blue?.3:1.7),f.z+Math.floor(i/8)*.46));
  finish.setXYZW(i,.243,.398,.171,(flower?35:8)/255)
 }
 record(batch,blue);return geometry
}
const shrubs=bed(false);bed(true);
for(const q of [1,2]){
 const counts=[];
 for(const s of [3,1,3]){
  view(s,q);
  const heads=g.attributes.coat;
  const n=g.instanceCount;
  assert.equal(n,q===1?56:s===3?64:71);
  assert.deepEqual(Array.from({length:n},(_,i)=>heads.getW(i)).filter(Boolean).sort(),s===3?[]:[1,2]);
  if(s===3)counts.push(origin.array.slice(0,4*n))
 }
 assert.deepEqual(counts[1],counts[0],'seasonal anchors displaced winter shoots')
}
// Use the measured-shrub strip for this run. A position-only visit
// gives the full density-limited list before each series of camera cuts.
shrubs.setAttribute('uv',new T.Float32BufferAttribute([6,1.75],2));
camera.position.set(f.x,f.y+1.66,f.z);
camera.near=.18;
const streams=[origin,sizeSeed,g.attributes.coat],sphere=new T.Sphere();
const lens=new T.Matrix4(),frustum=new T.Frustum();
for(const s of [1,2,3,0])for(const tier of [2,1]){
 view(s,tier);
 const all=streams.map(a=>a.clone()),n=g.instanceCount,reach=mesh.material.uniforms.uHedgeReach.value;
 let skipped=0,kept=0;
 for(let j=0;j<24;j++){
  const a=Math.floor(j/2)*Math.PI/6;
  camera.aspect=j%2?9/16:16/9;camera.fov=j%2?27:63;
  camera.updateProjectionMatrix();
  camera.lookAt(f.x+Math.cos(a),f.y+1.49,f.z+Math.sin(a));camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  view(s,tier,true);
  assert.equal(mesh.visible,g.instanceCount>0);
  assert.equal(mesh.material.uniforms.uHedgeReach.value,reach);
  let k=0;
  for(let i=0;i<n;i++){
   const kind=all[2].getW(i),limit=kind>1.5?Math.min(3.65,reach):reach;
   sphere.center.fromBufferAttribute(all[0],i);
   sphere.radius=1.214*Math.max(all[1].getX(i),all[1].getY(i),all[1].getZ(i))+(kind<0?.5:.07);
   const selected=k<g.instanceCount&&origin.getX(k)===sphere.center.x&&origin.getY(k)===sphere.center.y&&
     origin.getZ(k)===sphere.center.z&&g.attributes.coat.getW(k)===kind;
   if(sphere.center.distanceTo(camera.position)<limit&&frustum.intersectsSphere(sphere))
    assert(selected,'visible shoot missing at a lens edge');
   if(!selected)continue;
   for(let t=0;t<3;t++)for(let h=0;h<4;h++)assert.equal(streams[t].array[4*k+h],all[t].array[4*i+h]);
   k++
  }
  assert.equal(k,g.instanceCount,'anchor order changed');
  skipped+=n-k;kept+=k;
  // The first cut can precede upload of the longer position-only list.
  if(!j)for(const b of streams)assert.equal(b.updateRanges[0].count,n*4);
  for(const b of streams)b.clearUpdateRanges();
  const versions=streams.map(b=>b.version);
  view(s,tier,true);
  assert.deepEqual(streams.map(b=>b.version),versions,'stationary camera uploaded again')
 }
 assert(kept>0&&skipped>kept,'turn did not trim the draw')
}
console.log('PASS clipped hedge placement, flower bases, curb clearance, hydrangeas and winter instance order');
