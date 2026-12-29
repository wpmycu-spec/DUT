// Conservative visibility. Distance bands, shadow casters and the reflected
// view are independent. Only the inside of a large, opaque, stationary box
// can cover cells. No gate, hedge, railing, tree card, parked cycle or
// window cutout is approximated by an enclosing wall.
const campusSight=(()=>{
 // One extra cell outside each screen edge. A wide wall can then
 // occlude a batch straddling an edge without relying on clipped pixels.
 const guard=1,W=96+2*guard,H=54+2*guard;
 const depth=new Float64Array(W*H),point=new Float64Array(8);
 const weights=new Float64Array(12);
 const view=new T.Frustum(),pv=mat4(),halfW=W*.5-guard,halfH=H*.5-guard;
 // Keep the two perspective views and both first-frame depth layers
 // independent. Only cache static batches and ranges, never pixels.
 const pass=()=>({ret:[],trimmed:[],starts:[],counts:[],lastView:mat4(),lastProjection:mat4()});
 const main=pass(),mirror=pass(),solids=pass(),canopy=pass();
 let coverage=0,records=null,nearClearance=.55;
 // A block of railings or a facade can extend a long way past the screen.
 // Preserve the original vertex order and one draw per batch. Only the
 // ends of the submitted range can shrink, never an interior gap.
 const faceStep=64*3;
 function pack(out,i,x0,y0,z0,x1,y1,z1){
  out[i]=(x0+x1)*.5;out[i+1]=(y0+y1)*.5;out[i+2]=(z0+z1)*.5;
  out[i+3]=(x1-x0)*.5+.075;out[i+4]=(y1-y0)*.5+.075;out[i+5]=(z1-z0)*.5+.075
 }
 function faceBounds(geo,index=geo.index){
  const idx=index.array,p=geo.attributes.position.array;
  const out=new Float32Array(Math.ceil(idx.length/faceStep)*6);
  for(let start=0,k=0;start<idx.length;start+=faceStep,k+=6){
   let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
   const end=min(idx.length,start+faceStep);
   for(let i=start;i<end;i++){
    const j=idx[i]*3,x=p[j],y=p[j+1],z=p[j+2];
    x0=min(x0,x);y0=min(y0,y);z0=min(z0,z);
    x1=max(x1,x);y1=max(y1,y);z1=max(z1,z)
   }
   pack(out,k,x0,y0,z0,x1,y1,z1)
  }
  return out
 }
 // Include every detail mesh. An odd-sided pole and its coarser version
 // need not have identical extrema. Never retain source vertices here.
 async function prepare(checkpoint){
  const cache=new WeakMap(),items=[];
  function local(geo){
   const p=geo.attributes.position;
   if(!cache.has(p))cache.set(p,new T.Box3().setFromBufferAttribute(p));
   return cache.get(p)
  }
  for(let i=0;i<savedMeshes.length;i++){
   if(checkpoint&&i%128===0)await checkpoint(i/savedMeshes.length);
   const row=savedMeshes[i],o=row.obj,geo=o.geometry;
   o.userData.drawIndex=i;
   if(row.x>3800||!o.frustumCulled){items.push(null);continue}
   const box=local(geo).clone();
   if(row.rounded)for(const other of row.rounded)box.union(local(other));
   if(o.userData.localPatch)box.applyMatrix4(o.matrixWorld);
   let {x:x0,y:y0,z:z0}=box.min,{x:x1,y:y1,z:z1}=box.max;
   const walls=(!row.lod&&o.material===viewBoxMaterial&&!o.userData.borrowable)?[]:null;
   const step=o.isInstancedMesh?(o.material===viewBoxMaterial?16:8):faceStep;
   let runs=null;
   if(o.isInstancedMesh){
    // For an affine instanced transform, the absolute linear coefficients
    // map local half-extents directly to the world-aligned enclosing box.
    const cx=(x0+x1)*.5,cy=(y0+y1)*.5,cz=(z0+z1)*.5;
    const rx=(x1-x0)*.5,ry=(y1-y0)*.5,rz=(z1-z0)*.5;
    x0=y0=z0=Infinity;x1=y1=z1=-Infinity;
    const v=o.instanceMatrix.array,stride=o.instanceMatrix.itemSize,col=stride/4;
    // Only fixed primitive batches. The bike pool edits transforms, and
    // custom shaders can move a vertex beyond its original mesh bounds.
    if(o.material.defines?.PRIMITIVE&&!o.userData.borrowable&&o.count===o.instanceMatrix.count&&o.count>=2*step)
     runs=new Float32Array(Math.ceil(o.count/step)*6);
    let a0=Infinity,b0=Infinity,c0=Infinity,a1=-Infinity,b1=-Infinity,c1=-Infinity,k=0;
    for(let j=0;j<v.length;j+=stride){
     const b=j+col,h=b+col,p=h+col;
     const x=v[j]*cx+v[b]*cy+v[h]*cz+v[p],
           y=v[j+1]*cx+v[b+1]*cy+v[h+1]*cz+v[p+1],
           z=v[j+2]*cx+v[b+2]*cy+v[h+2]*cz+v[p+2];
     const dx=abs(v[j])*rx+abs(v[b])*ry+abs(v[h])*rz,
           dy=abs(v[j+1])*rx+abs(v[b+1])*ry+abs(v[h+1])*rz,
           dz=abs(v[j+2])*rx+abs(v[b+2])*ry+abs(v[h+2])*rz;
     x0=min(x0,x-dx);y0=min(y0,y-dy);z0=min(z0,z-dz);
     x1=max(x1,x+dx);y1=max(y1,y+dy);z1=max(z1,z+dz);
     if(runs){
      a0=min(a0,x-dx);b0=min(b0,y-dy);c0=min(c0,z-dz);
      a1=max(a1,x+dx);b1=max(b1,y+dy);c1=max(c1,z+dz);
      if((j+stride)%(step*stride)===0||j+stride===v.length){
       pack(runs,k,a0,b0,c0,a1,b1,c1);k+=6;
       a0=b0=c0=Infinity;a1=b1=c1=-Infinity
      }
     }
     if(!walls||v[b+1]<2.7||abs(v[j+1])+abs(v[h+1])+abs(v[b])+abs(v[b+2])>1e-6)continue;
     const wx=v[j]*v[j]+v[j+2]*v[j+2],wz=v[h]*v[h]+v[h+2]*v[h+2];
     if(max(wx,wz)<4.6*4.6||min(wx,wz)<.08*.08)continue;
     const c=wx>wz?j:h,d=wx>wz?h:j;
     walls.push(x,y,z,v[c]*.487,v[c+2]*.487,v[b+1]*.487,v[d]*.487,v[d+2]*.487)
    }
   }else if(row.tile){
    // All terrain levels share vertices but have different triangle
    // order. Index buffers may be shared across tiles, so key locally.
    // Leave unseen levels unallocated during the initial campus build.
    runs=new Map();
    for(const level of row.tile.levels)runs.set(level,null)
   }else if(o.material===solidMat&&geo.index?.count>=2*faceStep&&!geo.userData.borrowable&&!o.userData.localPatch&&
            !row.rounded&&!row.bareCount)runs=faceBounds(geo);
   // Include wind, snow on leaves, and up to half a metre of lateral
   // motion for a camera-facing twig. Allow for projection rounding too.
   const pad=row.lod===5||row.lod===7?.72:.075;
   items.push({x:(x0+x1)*.5,y:(y0+y1)*.5,z:(z0+z1)*.5,
    r:(x1-x0)*.5+pad,s:(y1-y0)*.5+pad,t:(z1-z0)*.5+pad,
    walls:walls?.length?walls:null,runs,step});
  }
  records=items;main.revision=mirror.revision=solids.revision=canopy.revision=null
 }
 // The eye is strictly outside the solid. The polygon is deliberately inset
 // from the edges. Store the farthest depth of that polygon rather than a sample.
 function stamp(x,y,z,s,t,h,u,v,p){
  const d=p[3]*x+p[7]*y+p[11]*z+p[15];
  if(d>235)return;
  const du=abs(p[3]*s+p[11]*t),dv=abs(p[7]*h),dw=abs(p[3]*u+p[11]*v);
  const extent=1.04*(du+dv+dw);
  if(d+extent<.8)return;
  if(d-extent<.8){
   const dx=camera.position.x-x,dz=camera.position.z-z;
   clipFace(x,y,z,s,t,h,u,v,dx*u+dz*v,p);
   if(u*u+v*v>1.5)clipFace(x,y,z,u,v,h,s,t,dx*s+dz*t,p);
   return
  }
  // Project the two inset walls towards the eye. At a corner, a single
  // central plane would miss the entire side of a deep building.
  const dx=camera.position.x-x,dz=camera.position.z-z;
  const a=dx*u+dz*v>=0?1:-1;
  face(x+a*u,y,z+a*v,s,t,h,p);
  if(u*u+v*v>1.5){
   const b=dx*s+dz*t>=0?1:-1;
   face(x+b*s,y,z+b*t,u,v,h,p)
  }
 }
 // A long wall can pass behind the camera. Only trust the part in
 // front of the eye, and only from outside the original closed box.
 function clipFace(x,y,z,s,t,h,u,v,side,p){
  const r=u*u+v*v;
  if(abs(side)<=r/.974+nearClearance*Math.sqrt(r))return;
  const sign=side>0?1:-1;
  x+=sign*u;z+=sign*v;
  const d=p[3]*x+p[7]*y+p[11]*z+p[15],w=p[3]*s+p[11]*t;
  const zMin=.8+abs(p[7]*h),half=abs(w);
  if(d+half<=zMin)return;
  if(d-half<zMin){
   const scale=.5+.5*(d-zMin)/half;
   const shift=w>0?1-scale:scale-1;
   x+=s*shift;z+=t*shift;s*=scale;t*=scale
  }
  face(x,y,z,s,t,h,p)
 }
 function face(x,y,z,s,t,h,p){
  const d=p[3]*x+p[7]*y+p[11]*z+p[15];
  const du=p[3]*s+p[11]*t,dv=p[7]*h;
  const half=abs(du)+abs(dv);
  const back=d+half+.24;
  const a=p[0]*x+p[4]*y+p[8]*z+p[12],b=p[1]*x+p[5]*y+p[9]*z+p[13];
  const au=p[0]*s+p[8]*t,av=p[4]*h,bu=p[1]*s+p[9]*t,bv=p[5]*h;
  if(abs(a)>d+half+abs(au)+abs(av)||abs(b)>d+half+abs(bu)+abs(bv))return;
  let l=W,r=0,bot=H,top=0;
  for(let j=0;j<4;j++){
    const m=j===0||j===3?-1:1,n=j<2?-1:1;
    const w=1/(d+m*du+n*dv);
    const xx=guard+halfW*(1+(a+m*au+n*av)*w),yy=guard+halfH*(1+(b+m*bu+n*bv)*w);
    l=min(l,xx);r=max(r,xx);bot=min(bot,yy);top=max(top,yy);
    point[j*2]=xx;point[j*2+1]=yy
  }
  // Clip *before* forming the linear cell index. A polygon crossing the
  // left edge must never fill cells in the preceding row at screen right.
  l=max(0,Math.ceil(l));r=min(W,floor(r));bot=max(0,Math.ceil(bot));top=min(H,floor(top));
  if(r<=l||top<=bot)return;
  const area=(point[2]-point[0])*(point[5]-point[3])-(point[3]-point[1])*(point[4]-point[2]);
  if(abs(area)<.0001)return;
  const sign=area>0?1:-1;
  for(let e=0;e<4;e++){
   const i=e*2,j=(i+2)&7;
   const a=sign*(point[i+1]-point[j+1]),b=sign*(point[j]-point[i]);
   weights[e*3]=a;weights[e*3+1]=b;
   weights[e*3+2]=min(0,a)+min(0,b)-a*point[i]-b*point[i+1]-.015*(abs(a)+abs(b));
  }
  for(let yy=bot;yy<top;yy++){
   const c=weights[1]*yy+weights[2],f=weights[4]*yy+weights[5],i=weights[7]*yy+weights[8],m=weights[10]*yy+weights[11];
   for(let xx=l;xx<r;xx++){
    const idx=yy*W+xx;
    if(depth[idx]<=back||c+xx*weights[0]<0||f+xx*weights[3]<0||i+xx*weights[6]<0||m+xx*weights[9]<0)continue;
    if(depth[idx]===Infinity)coverage++;
    depth[idx]=back
   }
  }
 }
 // A full screen-space rectangle encloses the projected box. If it touches
 // even one sky cell, or crosses the near plane, keep the entire batch.
 function hidden(b,p){
  const {x,y,z,r,s,t}=b;
  const w=p[3]*x+p[7]*y+p[11]*z+p[15],dw=abs(p[3])*r+abs(p[7])*s+abs(p[11])*t;
  const near=w-dw;if(near<=.8)return false;
  const far=w+dw,A=p[0]*x+p[4]*y+p[8]*z+p[12],B=p[1]*x+p[5]*y+p[9]*z+p[13];
  const ax=abs(p[0])*r+abs(p[4])*s+abs(p[8])*t,ay=abs(p[1])*r+abs(p[5])*s+abs(p[9])*t;
  // Pad the real viewport by one occlusion cell. A box crossing
  // an edge is safe to skip only when the offscreen guard is covered too.
  const left=max(0,guard+floor(halfW*(1+(A-ax)/(A-ax<0?near:far))));
  const right=min(W-1,guard+floor(halfW*(1+(A+ax)/(A+ax>0?near:far))));
  const bot=max(0,guard+floor(halfH*(1+(B-ay)/(B-ay<0?near:far))));
  const top=min(H-1,guard+floor(halfH*(1+(B+ay)/(B+ay>0?near:far))));
  // Keep grazing objects that only touch the outer pair of screen
  // cells. Only larger projected overlaps use the offscreen guard.
  if(right<guard+2||left>=W-guard-2||top<guard+2||bot>=H-guard-2||
     (top-bot+1)*(right-left+1)>coverage)return false;
  for(let v=bot;v<=top;v++)for(let u=left;u<=right;u++)if(depth[v*W+u]>=near)return false;
  return true
 }
 // The absolute normal projects box half-extents onto a plane. Cache
 // both signs once per camera, including during a continuous pan.
 const planes=new Float64Array(6*7);
 function projectPlanes(){
  for(let k=0,i=0;k<6;k++,i+=7){
   const h=view.planes[k],n=h.normal;
   planes[i]=n.x;planes[i+1]=n.y;planes[i+2]=n.z;planes[i+3]=h.constant;
   planes[i+4]=abs(n.x);planes[i+5]=abs(n.y);planes[i+6]=abs(n.z)
  }
 }
 function outside(b){
  const {x,y,z,r,s,t}=b;
  for(let i=0;i<42;i+=7){
   if(planes[i]*x+planes[i+1]*y+planes[i+2]*z+planes[i+3]+
      planes[i+4]*r+planes[i+5]*s+planes[i+6]*t<0)return true
  }
  return false
 }
 const part={x:0,y:0,z:0,r:0,s:0,t:0};
 function clipped(a,i){
  part.x=a[i];part.y=a[i+1];part.z=a[i+2];
  part.r=a[i+3];part.s=a[i+4];part.t=a[i+5];
  return outside(part)||coverage>=10&&hidden(part,pv.elements)
 }
 function trim(o,b,record){
  const g=o.geometry,step=b.step;
  if(o.isInstancedMesh?o.count!==o.instanceMatrix.count:g.drawRange.start||g.drawRange.count!==Infinity)return true;
  let runs=b.runs;
  if(runs instanceof Map){
   runs=b.runs.get(g.index);
   if(runs===undefined)return true;
   if(runs===null){
    runs=faceBounds(g);b.runs.set(g.index,runs)
   }
  }
  let end=runs.length;
  while(end&&clipped(runs,end-6))end-=6;
  if(!end)return false;
  if(!record)return true;
  // WebGL2 instancing starts at zero. Indexed geometry can also skip
  // leading triangles. Neither change uploads or reorders a GPU buffer.
  const {trimmed,counts,starts}=record,i=trimmed.length;
  if(o.isInstancedMesh){
   if(end===runs.length)return true;
   counts[i]=end/6*step
  }else{
   let first=0;
   while(first<end-6&&clipped(runs,first))first+=6;
   if(!first&&end===runs.length)return true;
   starts[i]=first/6*step;
   counts[i]=min(g.index.count,end/6*step)-starts[i]
  }
  trimmed.push(o);
  return true
 }
 function filter(cam,projection=cam.projectionMatrix,record=false,result=main){
  const {ret,trimmed}=result;
  trimmed.length=0;result.revision=null;
  const list=staticStage.children;
  if(indoor||!records||records.length!==savedMeshes.length)return list;
  view.setFromProjectionMatrix(pv.multiplyMatrices(projection,cam.matrixWorldInverse));
  projectPlanes();
  // The orthographic shadow and reflected camera have different clipping
  // rules. Reuse tight batch bounds there, never player-space occlusion.
  const occlude=cam===camera&&cam.near<=.5,p=pv.elements;
  if(occlude){
   depth.fill(Infinity);
   // At very wide aspect ratios the corners of the near plane can
   // reach a wall even when the centre ray still has ample clearance.
   const m=projection.elements;
   nearClearance=max(.55,cam.near*Math.hypot(1,
    (1+guard/halfW+abs(m[8]))/m[0],(1+guard/halfH+abs(m[9]))/m[5]))
  }
  coverage=0;
  let n=0;
  for(let i=0;i<list.length;i++){
   const o=list[i];
   // Static batches have no descendants. Avoid testing buildings for the
   // canopy-only depth layer and vice versa.
   if(!occlude&&!o.layers.test(cam.layers))continue;
   const b=records[o.userData.drawIndex];
   if(!b){ret[n++]=o;continue}
   if(outside(b))continue;
   const g=b.walls;
   // Never rely on a wall that Three itself might cull.
   if(occlude&&g&&o.visible&&o.layers.test(cam.layers)&&o.material===viewBoxMaterial&&o.material.visible&&view.intersectsObject(o)){
    for(let j=0;j<g.length;j+=8)stamp(g[j],g[j+1],g[j+2],g[j+3],g[j+4],g[j+5],g[j+6],g[j+7],p)
   }
   ret[n++]=o
  }
  let k=0;
  for(let i=0;i<n;i++){
   const o=ret[i],b=records[o.userData.drawIndex];
   if(b&&coverage>=10&&hidden(b,p))continue;
   if(b?.runs&&!trim(o,b,record&&result))continue;
   ret[k++]=o
  }
  ret.length=k;
  return ret
 }
 function draw(cam=camera,projection=cam.projectionMatrix){
  const old=staticStage.children;
  // Reuse a view only for the exact pose, projection, layer mask and
  // distance bands. Actors, wind, lighting and all draws still run.
  const result=cam===camera?main:cam.isPerspectiveCamera?mirror:cam.layers.isEnabled(3)?canopy:solids;
  const {ret,trimmed,starts,counts,lastView,lastProjection}=result;
  const sample=!indoor&&viewBoxMaterial.visible&&sceneryIndex?.last;
  const same=sample&&sample===result.revision&&result.layerMask===cam.layers.mask&&
    lastView.equals(cam.matrixWorldInverse)&&lastProjection.equals(projection);
  const list=same?ret:filter(cam,projection,true,result);
  if(!same&&sample&&list===ret){
   result.revision=sample;result.layerMask=cam.layers.mask;
   lastView.copy(cam.matrixWorldInverse);lastProjection.copy(projection)
  }
  try{
   staticStage.children=list;
   for(let i=0;i<trimmed.length;i++){
    const o=trimmed[i];
    if(o.isInstancedMesh)o.count=counts[i];
    else o.geometry.setDrawRange(starts[i],counts[i])
   }
   renderer.render(scene,cam)
  }finally{
   staticStage.children=old;
   for(const o of trimmed){
    if(o.isInstancedMesh)o.count=o.instanceMatrix.count;
    else o.geometry.setDrawRange(0,Infinity)
   }
  }
 }
 function bounds(o){return records?.[o.userData.drawIndex]}
 return {prepare,filter,draw,bounds}
})();
