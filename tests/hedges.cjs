// node tests/hedges.cjs
// Production geometry, packed leaf mask and a dense path of clipped hedges.
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path');
const root=join(__dirname,'..'),T=require(join(root,'assets/three.min.js'));
const src=['core','maincourt','shrubs'].map(f=>readFileSync(join(root,'src',f+'.js'),'utf8')).join('\n');
const lighting=readFileSync(join(root,'src','shading.js'),'utf8');
const textureFactory=lighting.slice(lighting.indexOf('function packedMask('),lighting.indexOf('async function maskTex('));
const build=Function('THREE','WORLD','compactTransforms',src+textureFactory+`
 const shapeBank=new Map(),cycleRecord=null;
 const renderer={capabilities:{isWebGL2:true,getMaxAnisotropy:()=>4}};
 const uniforms={},sharedGL='',tinyDevice=false,visualOptions={meadows:true,conserve:false};
 let quality=0,indoor='';
 function makeShader(vertexShader,fragmentShader,opts){return new T.ShaderMaterial({vertexShader,fragmentShader,...opts})}
 function groundShade(){}
 function visit(x,tier,conserve=false,height=1.6){
  quality=tier;visualOptions.conserve=conserve;
  hedgeTips.hide();hedgeTips.update({x,y:terrain(x,0)+height,z:0});
  return scene.children.find(o=>o.isMesh)
 }
 function family(type){
  const shape=courtPlantTemplate(type);
  shape.computeBoundingSphere();
  shape.setAttribute('finish',new T.InstancedBufferAttribute(new Uint8Array(4),4,true));
  const levels=courtPlantDetail('dut-plant-'+type,shape);
  return type==='shrub'?hedgeTips.crown(levels):levels
 }
 function row(court,...args){
  if(court)courtHedge(B,...args);else B.hedge(...args);
  return {batches,next:rand(),occupied:solids.items.length+reserved.items.length+walkable.items.length}
 }
 return {family,bloomAxes,topiary:hedgeTips.topiary,mask:fillHedgeMask,record:hedgeTips.record,visit,row,terrain,randomSeed,B,batches,rand}
`);
const world=require(join(root,'assets/world.json'));
const {family,topiary,mask,record,visit,randomSeed}=build(T,world);
const shrubs=family('shrub'),g=shrubs[0];
// A new near mesh can still use the first plant's shared distance bands.
// Their shape and the UV strip used for leaf shading are applied only once.
const poses=shrubs.map(m=>m.attributes.position.array.slice());
for(const [level,shape] of family('shrub').entries()){
 const {position,uv}=shape.attributes;
 if(level)assert.deepEqual(position.array,poses[level]);
 for(let i=0;i<uv.count;i++){
  assert(uv.getY(i)>1.5&&uv.getY(i)<2);
  assert(Math.abs(uv.getX(i)-6-position.getY(i))<1e-6);
 }
}

// The bookstall, hillside and stadium beds cover both planting axes.
// A change in the number of visual crowns must not move later scenery.
for(const args of [[-62.956,171.957,7.865,.703,.93,.136],[-512.73,-339.3,1.54,.89,42.63,.09],
 [268.49,218.36,1.46,.51,7.23,0]]){
 const [x,z,w,h,d,yaw]=args,wide=w>d,c=Math.cos(yaw),s=Math.sin(yaw);
 const legacy=Math.min(24,Math.max(1,Math.round(w/.86)))*Math.min(5,Math.max(1,Math.round(d/.88)));
 const stream=randomSeed(19490415);
 for(let i=0;i<=legacy;i++)stream();
 const expected=stream(),runs=[];
 for(const compact of [false,true]){
  const sample=build(T,world,compact),{batches,next,occupied}=sample.row(compact,...args);
  assert.equal(next,expected,'hedge moved the campus random stream');
  assert.equal(occupied,0,'decorative crowns changed collision or planting');
  const crowns=[],order=[],colors=new Set();
  for(const b of batches.values()){
   assert.equal(b.kind,'dut-plant-shrub','angular plinth under the leaves');
   const step=b.stride/4;
   for(let i=0;i<b.count;i++){
    const k=i*b.stride,cols=[];
    for(let j=0;j<4;j++)cols.push(...b.m.slice(k+j*step,k+j*step+3));
    const [u,y,v]=cols.slice(9),ry=cols[4],base=sample.terrain(u,v);
    assert(y-ry<=base+.01&&y+ry>=base+.35*h,'floating or buried crown');
    const tint=b.a.slice(i*4,i*4+4);
    assert.equal(tint[3],8);colors.add(tint.join());
    order.push(...cols,...tint);
    // Measure the actual yaw and projection, even at the coarsest level.
    for(const shape of [shrubs[0],shrubs[3]]){
     const p=shape.attributes.position;
     let lo=Infinity,hi=-Infinity;
     for(let j=0;j<p.count;j++){
      const dx=u-x+p.getX(j)*cols[0]+p.getZ(j)*cols[6];
      const dz=v-z+p.getX(j)*cols[2]+p.getZ(j)*cols[8];
      const a=dx*c-dz*s,b=dx*s+dz*c;
      assert(Math.abs(a)<w*.5+.28&&Math.abs(b)<d*.5+.28,'crown over pavement');
      lo=Math.min(lo,wide?a:b);hi=Math.max(hi,wide?a:b)
     }
     if(shape===shrubs[3]&&b.lod===0)crowns.push({lo,hi})
    }
   }
  }
  assert(colors.size>1,'uniform hedge tint');
  if(wide)assert(order.length/16<=15,'bookstall hedge budget');
  for(let i=-49;i<=49;i++){
   const t=i*Math.max(w,d)/100;
   assert(crowns.some(c=>c.lo<t&&c.hi>t),'break in distant hedge');
  }
  runs.push(order)
 }
 assert.deepEqual(runs[0],runs[1],'court and street hedges differ across GPU layouts')
}
// The library's raised planters stay on the slab, not on the terrain
// below. Neither these nor the locally seeded gate hedges use world RNG.
{
 const {B,batches,rand}=build(T,world,true);
 B.frame(17,22,1.43,4).leafBed(0,3.407,0,2.998,.325,6.467,'#638146');
 for(const b of batches.values()){
  assert.equal(b.kind,'dut-plant-shrub');
  for(let i=10;i<b.m.length;i+=12)assert(Math.abs(b.m[i]-7.407)<1e-5)
 }
 assert(batches.size);
 B.hedge(0,0,3.631,.78,1.25,0,randomSeed(435101));
 assert.equal(rand(),randomSeed(19490415)())
}
// Coarse meshes borrow the near mesh's culling sphere. Check all levels
// and the surface orientation before the fragment shader flips back faces.
for(let i=0;i<4;i++){
 const {position:p,normal:n}=shrubs[i].attributes,order=shrubs[i].index.array;
 assert(p.count<=[24,17,11,7][i]);
 // The two close levels should read as clipped rounds from any street
 // direction, without isolated tips projecting out from the solid core.
 if(i<2)for(let j=0;j<360;j++){
  const yaw=j*Math.PI/180,dx=Math.cos(yaw),dz=Math.sin(yaw);
  let reach=-Infinity;
  for(let k=0;k<p.count;k++)reach=Math.max(reach,p.getX(k)*dx+p.getZ(k)*dz);
  assert(reach>.9&&reach<1.1,'angular silhouette at '+j+' degrees')
 }
 const seen=new Map();
 for(let j=0;j<order.length;j+=3){
  const [a,b,c]=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(p,order[j+k]));
  assert(b.sub(a).cross(c.sub(a)).dot(a)>0,'inward or degenerate shrub face');
  for(let k=j;k<j+3;k++){
   const v=new T.Vector3().fromBufferAttribute(p,order[k]),normal=new T.Vector3().fromBufferAttribute(n,order[k]);
   assert(g.boundingSphere.distanceToPoint(v)<1e-5,'coarse crown outside the near bound');
   assert(Math.abs(normal.length()-1)<1e-5);
   const key=v.toArray().join();
   if(seen.has(key))assert(normal.dot(seen.get(key))>.95,'hard seam across the clipped crown');
   seen.set(key,normal)
  }
 }
}
// Verify the shared positions and normals actually addressed by every
// distance level, including the smaller silhouettes retained for mirrors.
const budgets={groundcover:[18,10,10,10],rosette:[56,14,10,8],salvia:[192,30,18,18],shrub:[44,30,18,10],mophead:[110,48,18,10],bloom:[150,48,18,8],
 spike:[432,208,32,20],cypress:[1360,270,42,20],spire:[388,84,24,20],fan:[130,48,20,8]};
for(const type of ['fir','twig','spray','boxwood','juniper',...Object.keys(budgets)]){
 const sets=family(type),bound=sets[0].boundingSphere;
 for(const [level,shape] of sets.entries()){
  const name=type+'/'+level,order=shape.index.array;
  const {position:p,normal:n,uv}=shape.attributes;
  assert.equal(p.count,n.count,name);assert.equal(p.count,uv.count,name);
  if(budgets[type])assert(order.length/3<=budgets[type][level],name);
  const cap=shape.userData.crown;
  if(['cypress','spire','fan'].includes(type)){
   assert(cap>0&&cap%3===0,name+' solid depth prefix');
   assert.equal(cap<order.length,level<2,name+' needle detail');
  }
  if(cap&&cap<order.length){
   // Each two-sided spray is a strip of two or four triangles. Its
   // centre vein must start inside the actual opaque depth surface.
   const tree=new T.Mesh(shape,new T.MeshBasicMaterial({side:T.DoubleSide}));
   const point=i=>new T.Vector3().fromBufferAttribute(p,i);
   shape.setDrawRange(0,cap);
   for(let j=cap;j<order.length;){
    const a=order[j],span=order[j+6]===a+2?4:2;
    const vein=point(a).lerp(point(a+span),.5);
    const ray=new T.Raycaster(new T.Vector3(),vein.clone().normalize());
    const hit=ray.intersectObject(tree,false)[0];
    assert(hit&&hit.distance>=vein.length()-1e-5,name+' detached spray');
    j+=3*span
   }
   shape.setDrawRange(0,Infinity)
  }
  const solid=cap??(type==='shrub'||type==='mophead'?order.length:0);
  const seams=new Map();
  for(let j=0;j<p.count;j++){
   const v=new T.Vector3().fromBufferAttribute(p,j);
   assert(bound.distanceToPoint(v)<1e-5,name+' outside distance bound');
   assert(Math.abs(new T.Vector3().fromBufferAttribute(n,j).length()-1)<1e-5,name+' bad normal');
   if(type!=='bloom')assert(uv.getY(j)<14,name+' collides with the flower axes');
  }
  for(let j=0;j<order.length;j+=3){
   const [a,b,c]=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(p,order[j+k]));
   const face=b.sub(a).cross(c.sub(a));
   assert(face.lengthSq()>1e-14,name+' degenerate face');
   if(cap){
    for(let k=j;k<j+3;k++)assert.equal(uv.getX(order[k])<-.5,j>=cap,name+' misplaced needles');
   }
   if(j>=solid)continue;
   assert(face.dot(a)>0,name+' inverted face');
   for(let k=0;k<3;k++){
    const x=order[j+k],y=order[j+(k+1)%3];
    const key=Math.min(x,y)+' '+Math.max(x,y),pair=seams.get(key)||[0,0];
    pair[x<y?0:1]++;seams.set(key,pair)
   }
  }
  for(const [a,b] of seams.values())assert(a===1&&b===1,name+' opening under crown or duplicate face');
 }
}
// The same UV row must select the stem for the whole cup. The four
// extremes enclose the intervening growth poses, including a mirror LOD.
{
 const sample=build(T,world),levels=sample.family('bloom'),axes=sample.bloomAxes();
 const bound=levels[0].boundingSphere;
 for(const [level,shape] of levels.entries()){
  const {position:p,uv}=shape.attributes;
  const rows=new Map(),axesUsed=new Set();
  for(let i=0;i<p.count;i++){
   const u=uv.getX(i),v=uv.getY(i);
   if(u<8.76){assert(v<0);continue}
   const row=Math.round(v/4),axis=row-4;
   assert(level===3?axis===3:axis>=0&&axis<3);
   rows.set(i,row);
   const [x,y,z]=axes[axis],dx=p.getX(i)-x,dz=p.getZ(i)-z,r=Math.hypot(dx,dz);
   assert(Math.abs((level===3?1.031:.569)*Math.hypot(u-10,v-4*row)-r)<1e-6,'pollen moved off the petal');
   if(r<1e-6){
    assert(Math.abs(p.getY(i)-y-.035)<1e-6,'cup separated from the sepal');
    axesUsed.add(axis)
   }
   for(const [pinch,pitch] of [[.373,.263],[0,0],[.112,-.104],[.476,.102]]){
    const rim=new T.Vector3().fromBufferAttribute(p,i).addScaledVector(new T.Vector3(-pinch*dx,pitch*r,-pinch*dz),1.158);
    assert(bound.distanceToPoint(rim)<1e-6,'seasonal rim outside the clump')
   }
  }
  assert.equal(axesUsed.size,level===3?1:3);
  for(let i=0;i<shape.index.count;i+=3){
   const row=k=>rows.get(shape.index.getX(i+k));
   assert(row(0)===row(1)&&row(0)===row(2),'triangle straddles two flower axes')
  }
 }
}
// The four-lobed cup folds around a root measured in unscaled head space.
// Verify every actual centre against a two-sided raycast, including the
// mirrored member of each pair, without relying on the shader's colour.
{
 const sample=build(T,world),head=sample.family('mophead')[0];
 head.attributes.finish.setXYZW(0,.56,.42,.77,35/255);
 const clump=new T.InstancedMesh(head,new T.MeshBasicMaterial(),1);
 clump.setMatrixAt(0,new T.Matrix4().makeScale(.17,.154,.17).setPosition(0,.53,0));
 sample.record(clump,true);
 const tips=sample.visit(0,2).geometry;
 const {position,blade,coat}=tips.attributes;
 assert.equal(coat.getW(0),2);
 const hull=new T.Mesh(head,new T.MeshBasicMaterial({side:T.DoubleSide}));
 assert.equal(blade.count,44*5);
 for(let i=0;i<blade.count;i+=5){
  const d=new T.Vector3().fromBufferAttribute(position,i).normalize();
  const s=Math.sign(blade.getW(i));
  d.addScaledVector(new T.Vector3(-d.z,0,d.x).normalize(),s*.168).normalize();
  const hit=new T.Raycaster(new T.Vector3(),d).intersectObject(hull,false)[0];
  assert(hit);
  for(let v=0;v<5;v++){
   const code=s*blade.getW(i+v);
   assert(Math.abs(2*(code-1-v)-hit.distance)<1e-5,'detached hydrangea floret')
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
// Clustering the same number of leaves can leave large bare patches even
// when mean and contrast are right. Inspect 8 by 8 tiles on the close mip.
let blank=0;
for(let y=0;y<512;y+=8)for(let x=0;x<512;x+=8){
 let filled=false;
 for(let row=y;row<y+8&&!filled;row++)for(let col=x;col<x+8;col++){
  if(bytes[(row*512+col)*4+3]!==61){filled=true;break}
 }
 if(!filled)blank++;
}
assert(blank<20,'gaps between stems '+blank);

// Move from an open stretch to a dense garden. The range may change by
// no more than the distance travelled when a new set enters the buffer.
const batch=new T.InstancedMesh(g,new T.MeshBasicMaterial(),371);
const finish=new T.InstancedBufferAttribute(new Uint8Array(batch.count*4),4,true);
g.setAttribute('finish',finish);
for(let i=0;i<batch.count;i++){
 batch.setMatrixAt(i,new T.Matrix4().makeScale(.43,.36,.41).setPosition((i%53-26)*.73,.4,1+Math.floor(i/53)*.63));
 finish.setXYZW(i,.31,.53,.22,8/255)
}
const shell=topiary(shrubs)[4];
assert.equal(topiary(shrubs).length,5);
assert.equal(shell.attributes.finish,finish);
assert.equal(topiary(family('shrub'))[4].attributes.position,shell.attributes.position);
record(batch);
assert(!visit(0,0)&&!visit(0,2,true),'shoots allocated on lightweight preset');
// Both shoots occupy a folded diamond. A clear margin along all four
// sides lets the bilinear sampler and mips taper down to individual tips.
const texture=visit(0,1).material.uniforms.uSprays.value;
assert(texture.format===T.RedFormat&&texture.generateMipmaps);
const {width,height,data}=texture.image;
assert.deepEqual([width,height,data.byteLength],[256,128,32768]);
let coverage=[0,0],different=0;
for(let y=0;y<128;y++)for(let x=0;x<128;x++){
 const k=y*width+x;
 if(Math.abs(x-64)+Math.abs(y-64)>61)assert.equal(data[k]|data[k+128],0,'clipped outer leaf');
 for(const i of [0,1])if(data[k+128*i]>85)coverage[i]++;
 if(Math.abs(data[k]-data[k+128])>55)different++
}
assert(coverage.every(n=>n>2600&&n<6700)&&different>1200,'indistinct shoots '+coverage+' / '+different);
assert.equal(visit(0,2).material.uniforms.uSprays.value,texture,'new texture on quality change');
// Measure the contact surface independently, on all 44 leaf axes. The
// higher band should flatten back to the base without opening a seam.
{
 const {position,blade,bud,leafFrame}=visit(0,2).geometry.attributes;
 const shape=shell.clone(),{position:p,normal:n,uv}=shape.attributes;
 const xyz=(attr,i)=>new T.Vector3().fromBufferAttribute(attr,i);
 const body=new T.Mesh(shape,new T.MeshBasicMaterial({side:T.DoubleSide}));
 const box=new T.Box3().setFromBufferAttribute(g.attributes.position);
 const links=new Map(),order=shape.index.array;
 assert(p.count<=58&&order.length<=112*3);
 for(let i=0;i<order.length;i++){
  const a=order[i],b=order[i%3===2?i-2:i+1],key=a*p.count+b;
  assert(!links.has(key)&&a!==b,'repeated edge');
  links.set(key,b*p.count+a)
 }
 for(const back of links.values())assert(links.has(back),'open edge');
 const sockets=[];
 for(let i=0;i<position.count;i+=5){
  const axis=xyz(position,i).normalize();
  const turn=bud.getW(i)?0:.168*Math.sign(blade.getW(i));
  axis.addScaledVector(new T.Vector3(-axis.z,0,axis.x).normalize(),turn).normalize();
  sockets.push({ray:new T.Raycaster(new T.Vector3(),axis),w:leafFrame.getW(i)})
 }
 assert.equal(sockets.length,44);
 for(let j=0;j<=24;j++){
  const t=j/24;
  for(let k=g.attributes.position.count;k<p.count;k++){
   const v=xyz(shell.attributes.position,k).addScaledVector(xyz(n,k),t*(uv.getX(k)-16));
   assert(box.distanceToPoint(v)<1e-5&&g.boundingSphere.distanceToPoint(v)<1e-5);
   p.setXYZ(k,v.x,v.y,v.z)
  }
  for(let k=0;k<order.length;k+=3){
   const a=xyz(p,order[k]),b=xyz(p,order[k+1]),c=xyz(p,order[k+2]);
   assert(b.sub(a).cross(c.sub(a)).dot(a)>0,'folded face')
  }
  for(const {ray,w} of sockets){
   const radius=Math.floor(w)/4096+(w%1-.125)*.5*t;
   const gap=radius-ray.intersectObject(body,false)[0].distance;
   assert(gap<0&&gap>-.003,'leaf socket left the crown '+gap)
  }
 }
}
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
  assert.equal(o.material.uniforms.uRounded.value,tier===2?1:0);
  if(last!=null)assert(Math.abs(range-last)<=1/16+1e-6,'hedge detail popped');
  assert(o.geometry.instanceCount<=(tier===1?56:108)&&o.geometry.index.count/3<=180);
  low=Math.min(low,range);high=Math.max(high,range);last=range
 }
 assert(high-low>1&&low>0,'path failed to exercise the density limit')
}
assert(visit(0,2,false,7.4).material.uniforms.uHedgeReach.value<.12);
assert(!visit(0,2,false,7.6).visible&&!visit(0,0).visible&&!visit(0,2,true).visible);
console.log('PASS four shrub silhouettes, closed crowns, needle and petal detail, culling bounds, shared grain, density transitions and mobile budget');
