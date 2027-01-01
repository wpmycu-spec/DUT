// node tests/detail.js — checks terrain LOD joins, in metres. No browser needed.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const world=JSON.parse(read('assets/world.json'));
const elevation=Buffer.from(world.dem.h,'base64');
const {nx,nz,step}=world.dem;
const context=vm.createContext({T:require(path.join(root,'assets/three.min.js')),floor:Math.floor,min:Math.min,max:Math.max,abs:Math.abs});
const file=read('src/land.js');
const build=vm.runInContext(file.slice(file.indexOf('function terrainPyramid('),file.indexOf('async function createRelief('))+'\n({terrainPyramid,terrainLayout,terrainTile})',context);
function check(data,w,h){
 const edges=new Map(),stride=w+1,N=(w+1)*(h+1);
 let area=0;
 function add(a,b){
  const id=Math.min(a,b)*N+Math.max(a,b);
  let state=edges.get(id);
  if(!state)edges.set(id,state=[a,b,0]);
  if(state[2])assert.ok(state[2]===1&&a===state[1]&&b===state[0],'Overlapping triangles');
  state[2]++;
 }
 for(let i=0;i<data.length;i+=3){
  const a=data[i],b=data[i+1],c=data[i+2];
  assert.ok(a<N&&b<N&&c<N);
  const dy=(Math.floor(b/stride)-Math.floor(a/stride))*(c%stride-a%stride)-(b%stride-a%stride)*(Math.floor(c/stride)-Math.floor(a/stride));
  assert.ok(dy>0,'Flipped or zero-area triangle');
  area+=dy;add(a,b);add(b,c);add(c,a)
 }
 assert.equal(area,w*h*2);
 let boundary=0;
 for(let [a,b,n] of edges.values()){
  if(n===2)continue;
  const x=a%stride,z=Math.floor(a/stride),dx=Math.abs(x-b%stride),dz=Math.abs(z-Math.floor(b/stride));
  assert.ok(dx+dz===1&&(dx===0&&(!x||x===w)||dz===0&&(!z||z===h)),'Gap, T-junction or skipped perimeter vertex '+[a,b,x,z,dx,dz,w,h]);
  boundary++;
 }
 assert.equal(boundary,2*(w+h));
}
const heights=Int16Array.from({length:nx*nz},(_,i)=>elevation.readInt16LE(i*2)),layouts=new Map();
let tiles=0,total=[0,0,0,0,0],maxSlopeError=0;
for(let y=0;y<nz-1;y+=64)for(let x=0;x<nx-1;x+=64){
 const w=Math.min(64,nx-1-x),h=Math.min(64,nz-1-y);
 const tag=w+'x'+h;
 if(!layouts.has(tag))layouts.set(tag,build.terrainLayout(w,h));
 const layout=layouts.get(tag),geo=build.terrainTile(layout,world.dem,heights,x,y,w,h);
 assert.equal(geo.index,layout.base);
 const {position,normal}=geo.attributes;
 assert(normal.normalized&&normal.array.BYTES_PER_ELEMENT===2);
 let idx=[];
 for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
  const k=j*(w+1)+i,ix=x+i,iz=y+j,v=iz*nx+ix;
  assert.equal(position.getX(k),Math.fround(world.dem.x0+ix*step));
  assert.equal(position.getY(k),Math.fround(heights[v]*.01));
  assert.equal(position.getZ(k),Math.fround(world.dem.z0+iz*step));
  const dx=(heights[v-(ix?1:0)]-heights[v+(ix<nx-1?1:0)])*.01;
  const dz=(heights[v-(iz?nx:0)]-heights[v+(iz<nz-1?nx:0)])*.01;
  const len=Math.hypot(dx,step*2,dz);
  maxSlopeError=Math.max(maxSlopeError,Math.abs(dx/len-normal.array[k*3]/32767),
    Math.abs(2*step/len-normal.array[k*3+1]/32767),Math.abs(dz/len-normal.array[k*3+2]/32767));
  if(j<h&&i<w){let a=i+j*(w+1);idx.push(a,a+1+w,a+1,a+1+w,a+2+w,a+1)}
 }
 // Recover every oriented pair independently of its submission order.
 // A compact run must not change a vertex, diagonal or winding.
 const sorted=new Uint16Array(idx.length),seen=new Set(),pairs=geo.index.array;
 assert.equal(pairs.length,idx.length);
 for(let t=0;t<pairs.length;t+=6){
  const start=pairs[t],x=start%(w+1),z=Math.floor(start/(w+1));
  assert(x<w&&z<h&&!seen.has(start));seen.add(start);
  sorted.set(pairs.subarray(t,t+6),6*(z*w+x))
 }
 assert.deepEqual(Array.from(sorted),idx);
 if(!(w%4||h%4))for(let t=0;t<pairs.length;t+=48){
  const a=pairs[t];
  for(let i=0;i<8;i++){
   const b=pairs[t+6*i];
   assert(Math.abs(a%(w+1)-b%(w+1))<4&&Math.abs(Math.floor(a/(w+1))-Math.floor(b/(w+1)))<2)
  }
 }
 const {levels}=build.terrainPyramid(geo,w,h,x*step,y*step,step,layout);
 for(let k=0;k<levels.length;k++){
  const t=levels[k].array;if(k)assert.ok(t.length<=levels[k-1].array.length);
  check(t,w,h);total[k]+=t.length/3;
 }
 tiles++;
}
assert.ok(maxSlopeError<.00001527);
console.log(layouts.size,'种共享索引。法线分量最大误差',maxSlopeError);
console.log('地形接缝检查通过。',tiles,'个地块 × 5 档，三角形计数',total);

// Independent reference: visit both triangles on every shared edge.
// A peak in any of the four children must reach both parents, even in
// short strips at the south edge. Check the full pyramid before LOD cuts.
for(const [w,h] of [[2,2],[16,16],[24,15],[64,38]]){
 const layout=build.terrainLayout(w,h),stride=w+1;
 const dem={nx:stride,nz:h+1,x0:0,z0:0,step};
 const height=new Int16Array(stride*dem.nz);
 for(let seed=0;seed<8;seed++){
  for(let i=0;i<height.length;i++)height[i]=Math.round(96*Math.sin(i*.373+seed)+137*Math.cos(i*.201-seed));
  const geo=build.terrainTile(layout,dem,height,0,0,w,h);
  build.terrainPyramid(geo,w,h,0,0,step,layout);
  const y=i=>geo.attributes.position.getY(i);
  const expected=layout.boundary.slice();
  for(let layer=2;layer<=w*w;layer*=2){
   function visit(a,b,c,size){
    if(size<layer)return;
    const m=(a+b)/2;
    if(size===layer){
     expected[m]=Math.max(expected[m],Math.abs(y(m)-(y(a)+y(b))*.5),
       size>2?expected[(a+c)/2]:0,size>2?expected[(b+c)/2]:0);
    }else{visit(c,a,m,size/2);visit(b,c,m,size/2)}
   }
   for(const args of layout.roots)visit(...args)
  }
  assert.deepEqual(layout.err,expected)
 }
}

// Equal counts can encode different ground. A mirrored peak changes the
// selected diagonals while retaining the same number of triangles.
{
 const n=16,layout=build.terrainLayout(n,n),stride=n+1;
 function peak(i,j){
  const dem={nx:stride,nz:stride,x0:0,z0:0,step};
  const h=new Int16Array(stride*stride);
  h[j*stride+i]=400;
  const g=build.terrainTile(layout,dem,h,0,0,n,n);
  return build.terrainPyramid(g,n,n,0,0,step,layout).levels[1]
 }
 const left=peak(4,6),again=peak(4,6),right=peak(12,10);
 assert.equal(left,again);
 assert.equal(left.count,right.count);
 assert.notDeepEqual([...left.array],[...right.array])
}

// Match the GPU sub-image to the exact cells repainted by detailPlan.
// Include negative world coordinates, wrapped edges and a changed direction.
for(const size of [1024,1536]){
 let dirty=[],read=null,uploads=0,stripSource;
 const ctx={save(){},restore(){},setTransform(){},beginPath(){},clip(){},fillRect(){},
  rect(...args){dirty.push(args)},
  getImageData(x,y,w,h){read=[x,y,w,h];return {width:w,height:h}}
 };
 const centre=new context.T.Vector2(),tex={},renderer={capabilities:{isWebGL2:true},
  copyTextureToTexture(offset,source,target){
   const {width:w,height:h}=source.image;
   stripSource=source;assert.equal(target,tex);
   assert.deepEqual(read,[offset.x,size-offset.y-h,w,h]);
   assert.equal(w*h,size*size/4);
   assert.equal(dirty.length,4);
   for(const [x,y,a,b] of dirty){
    assert(x>=read[0]&&x+a<=read[0]+w&&y>=read[1]&&y+b<=read[1]+h)
   }
   uploads++
  }
 };
 const code=file.slice(file.indexOf('let planStrip;'),file.indexOf('function projected('));
 const plan=vm.runInNewContext(code+'\ndetailPlan',{
  T:context.T,renderer,closeSurface:{width:size,getContext:()=>ctx},closeCentre:centre,closeTex:tex,
  tinyDevice:true,surfaceColors:{lawn:'#80994e'},pavement:{at:()=>[]},
  floor:Math.floor,max:Math.max,round:Math.round,abs:Math.abs
 });
 for(const webgl of [true,false])for(let i=-5;i<=5;i++){
  renderer.capabilities.isWebGL2=webgl;
  for(const [dx,dz] of [[24,0],[-24,0],[0,-24],[0,24],[24,-24],[48,0],[0,-120]]){
   centre.set(24*i,-24*i);dirty=[];uploads=0;tex.needsUpdate=false;read=null;
   plan({x:centre.x+dx,z:centre.y+dz});
   const strip=webgl&&Math.abs(dx)+Math.abs(dz)===24;
   assert.equal(uploads,strip?1:0);assert.equal(tex.needsUpdate,!strip);
   if(strip)assert.equal(stripSource.image,null)
  }
 }
}

// Check that the horizon joins the measured ground with one raw DEM
// vertex per edge and cannot hide cracks under an overlapping plane.
{
 const {x0,z0}=world.dem,x1=x0+(nx-1)*step,z1=z0+(nz-1)*step;
 const core=read('src/core.js'),dem=world.dem;
 const sample=core.slice(core.indexOf('function outerHeight('),core.indexOf('function dist2('));
 const grid=file.slice(file.indexOf('function hillsGrid('),file.indexOf('function buildHills('));
 const cast=b=>new Int16Array(b.buffer,b.byteOffset,b.byteLength/2);
 const T=context.T;
 const {pos,idx,horizonRange}=vm.runInNewContext(sample+grid+'\n({...hillsGrid(),horizonRange})',{
  T,atan2:Math.atan2,TAU:2*Math.PI,
  dem,heights:cast(elevation),remotes:cast(Buffer.from(dem.far,'base64')),
  floor:Math.floor,min:Math.min,max:Math.max,abs:Math.abs,
  clamp:(x,l,r)=>Math.max(l,Math.min(r,x)),mix:(a,b,t)=>a+(b-a)*t,
  smooth:x=>(x=Math.min(1,Math.max(0,x)),x*x*(3-2*x))
 });
 const N=pos.length/3,edges=new Map(),count=2*(nx+nz-2);
 let area=0,off=0,joins=0;
 for(let i=0;i<N;i++){
  const x=pos[3*i],y=pos[3*i+1],z=pos[3*i+2];
  assert.ok(Number.isFinite(x+y+z)&&y>=-40&&y<600);
  const border=Math.max(x0-x,z0-z,x-x1,z-z1);
  assert.ok(border>=0);
  off=Math.max(off,border);
  if(i<count){
   assert.equal(border,0);
   assert.ok(Number.isInteger((x-x0)/step)&&Number.isInteger((z-z0)/step));
   const index=(z-z0)/step*nx+(x-x0)/step;
   assert.ok(Math.abs(y-elevation.readInt16LE(2*index)*.01)<1e-7);
  }
 }
 for(let k=0;k<idx.length;k+=3){
  const a=idx[k],b=idx[k+1],c=idx[k+2];
  const part=(pos[b*3+2]-pos[a*3+2])*(pos[c*3]-pos[a*3])-(pos[b*3]-pos[a*3])*(pos[c*3+2]-pos[a*3+2]);
  assert.ok(part>0,'Bad winding in outer mesh');
  area+=part*.5;
  for(const [i,j] of [[a,b],[b,c],[c,a]]){
   const id=Math.min(i,j)*N+Math.max(i,j);
   if(edges.has(id)){
    assert.deepEqual(edges.get(id),[j,i]);
    edges.set(id,null)
   }else edges.set(id,[i,j])
  }
 }
 for(const pair of edges.values()){
  if(!pair)continue;
  const [i,j]=pair;
  if(i<count&&j<count){
   assert.ok(Math.abs(i-j)===1||Math.abs(i-j)===count-1);
   joins++;
  }else for(const v of [i,j]){
   const x=pos[3*v],z=pos[3*v+2];
   assert.equal(Math.max(x0-x,z0-z,x-x1,z-z1),off);
  }
 }
 assert.equal(joins,count);
 assert.ok(Math.abs(area-2*off*(x1-x0+z1-z0+2*off))<.001);
 console.log('远山接合通过。',joins,'个接点，',idx.length/3,'个三角形');
 // Rebuild the original sector draws using lists and compare exact
 // submission order, including both copies at the wraparound seam.
 const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3)).setIndex(idx);
 const select=horizonRange(g),ids=g.index.array,n=idx.length;
 const radii=[1550,2100,2850,3900,Infinity];
 const bands=Array.from({length:64},()=>({indices:[],boxes:radii.map(()=>new T.Box3())}));
 const point=new T.Vector3(),p=g.attributes.position;
 for(let i=0;i<n;i+=3){
  const a=idx[i],b=idx[i+1],c=idx[i+2];
  const x=(p.getX(a)+p.getX(b)+p.getX(c))/3-(x0+x1)/2;
  const z=(p.getZ(a)+p.getZ(b)+p.getZ(c))/3-(z0+z1)/2;
  const band=bands[Math.floor((Math.atan2(z,x)/Math.PI+1)*32)%64];
  const r=Math.max(Math.abs(x),Math.abs(z));
  const box=band.boxes[radii.findIndex(limit=>r<limit)];
  band.indices.push(a,b,c);
  for(const j of [a,b,c])box.expandByPoint(point.fromBufferAttribute(p,j))
 }
 const ordered=new ids.constructor(n);
 let at=0;
 for(const band of bands){
  band.start=at;ordered.set(band.indices,at);at+=band.indices.length;band.end=at;
  for(const box of band.boxes)box.expandByScalar(.5)
 }
 const frustum=new T.Frustum(),pv=new T.Matrix4();
 function originalArc(){
  frustum.setFromProjectionMatrix(pv);
  const active=bands.filter(b=>b.boxes.some(box=>!box.isEmpty()&&frustum.intersectsBox(box)));
  // Try all starts. On ties the original draw favours the unwrapped arc.
  let start=0,count=Infinity;
  for(let i=0;i<active.length;i++){
   const length=active.at(i-1).end+(i?n:0)-active[i].start;
   if(length<count){start=active[i].start;count=length}
  }
  return {start,count:active.length?count:0}
 }
 // Every rejected triangle must have all three vertices outside one
 // common clip plane. Compute clip codes independently of the bounds.
 const codes=new Uint8Array(N),v=new T.Vector4();
 let wrapped=0,drawn=0,before=0,views=0;
 function checkView(cam){
  cam.updateMatrixWorld();pv.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
  const old=originalArc();select(cam);
  assert(g.index.array===ids&&ids.length===2*n);
  for(let i=0;i<n;i++)if(ids[i]!==ordered[i]||ids[i+n]!==ordered[i])assert.fail('Horizon index '+i);
  const {start,count}=g.drawRange;
  assert(count>=0&&start>=0&&start<n&&count<=n&&start+count<=ids.length&&!(start%3||count%3));
  assert(count<=old.count,'Horizon grew');
  assert(!count||(start+n-old.start)%n+count<=old.count,'Horizon changed draw order');
  wrapped+=start+count>n;drawn+=count;before+=old.count;views++;
  for(let i=0;i<N;i++){
   const {x,y,z,w}=v.fromBufferAttribute(p,i).setW(1).applyMatrix4(pv);
   codes[i]=(x< -w)|((x>w)<<1)|((y< -w)<<2)|((y>w)<<3)|((z< -w)<<4)|((z>w)<<5)
  }
  for(let i=start+count;i<start+n;i+=3)
   assert(codes[ids[i]]&codes[ids[i+1]]&codes[ids[i+2]],'Visible hill omitted')
 }
 const cam=new T.PerspectiveCamera(65,1,.18,5200);
 for(const [x,y,z,aspect,tilt] of [[0,51,0,1.78,0],[-364,-8,-338,2.16,.3],
     [-1223,36,592,.44,-.2],[739,208,-1167,3.4,0],[-312,1184,-293,1,-1.45],[3,30,25,1.6,1.48]]){
  cam.position.set(x,y,z);cam.aspect=aspect;cam.updateProjectionMatrix();
  for(let j=0;j<24;j++){
   cam.rotation.set(tilt,j*Math.PI/12,0,'YXZ');checkView(cam)
  }
 }
 // Full-ring aerial, short uphill view, off-axis reflection and orthographic.
 for(const [x,y,z,tilt,yaw,fov,aspect,near,far] of [
    [-578,1692,772,-1.075,5.211,128,2.35,1.9,5451],[691,1276,-1120,.232,5.461,66,2.97,4.1,1409]]){
  const eye=new T.PerspectiveCamera(fov,aspect,near,far);
  eye.position.set(x,y,z);eye.rotation.set(tilt,yaw,0,'YXZ');checkView(eye)
 }
 cam.position.set(-364,-8,-338);cam.rotation.set(.12,Math.PI*.5,Math.PI,'YXZ');
 cam.setViewOffset(1536,960,365,192,811,442);checkView(cam);
 const ortho=new T.OrthographicCamera(-1510,580,900,-1550,.18,12000);
 ortho.position.set(-700,1900,-380);ortho.rotation.set(-1.34,2.1,-.2,'YXZ');checkView(ortho);
 assert(wrapped>0&&drawn<views*n*.6&&drawn<before*.95);
 console.log('远山视锥通过。',views,'个视角，平均提交',Math.round(before/(views*3)),'→',Math.round(drawn/(views*3)),'个三角形')
}
