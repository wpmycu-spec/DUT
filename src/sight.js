// Conservative visibility. Distance bands, shadow casters and the reflected
// view are independent. Only the inside of a large, opaque, stationary box
// can cover cells. No gate, hedge, railing, tree card, parked cycle or
// window cutout is approximated by an enclosing wall.
const campusSight=(()=>{
 const W=64,H=36,depth=new Float64Array(W*H),point=new Float64Array(8);
 const ret=[],weights=new Float64Array(12);
 const view=new T.Frustum(),pv=mat4(),halfW=W*.5,halfH=H*.5;
 let coverage=0,records=null;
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
   const row=savedMeshes[i],o=row.obj;
   o.userData.drawIndex=i;
   if(row.x>3800||!o.frustumCulled){items.push(null);continue}
   const box=local(o.geometry).clone();
   if(row.rounded)for(const other of row.rounded)box.union(local(other));
   if(o.userData.localPatch)box.applyMatrix4(o.matrixWorld);
   let {x:x0,y:y0,z:z0}=box.min,{x:x1,y:y1,z:z1}=box.max;
   const walls=(!row.lod&&o.material===viewBoxMaterial&&!o.userData.borrowable)?[]:null;
   if(o.isInstancedMesh){
    // For an affine instanced transform, the absolute linear coefficients
    // map local half-extents directly to the world-aligned enclosing box.
    const cx=(x0+x1)*.5,cy=(y0+y1)*.5,cz=(z0+z1)*.5;
    const rx=(x1-x0)*.5,ry=(y1-y0)*.5,rz=(z1-z0)*.5;
    x0=y0=z0=Infinity;x1=y1=z1=-Infinity;
    const v=o.instanceMatrix.array;
    for(let j=0;j<v.length;j+=16){
     const x=v[j]*cx+v[j+4]*cy+v[j+8]*cz+v[j+12],
           y=v[j+1]*cx+v[j+5]*cy+v[j+9]*cz+v[j+13],
           z=v[j+2]*cx+v[j+6]*cy+v[j+10]*cz+v[j+14];
     const dx=abs(v[j])*rx+abs(v[j+4])*ry+abs(v[j+8])*rz,
           dy=abs(v[j+1])*rx+abs(v[j+5])*ry+abs(v[j+9])*rz,
           dz=abs(v[j+2])*rx+abs(v[j+6])*ry+abs(v[j+10])*rz;
     x0=min(x0,x-dx);y0=min(y0,y-dy);z0=min(z0,z-dz);
     x1=max(x1,x+dx);y1=max(y1,y+dy);z1=max(z1,z+dz);
     if(!walls||v[j+5]<2.7||abs(v[j+1])+abs(v[j+9])+abs(v[j+4])+abs(v[j+6])>1e-6)continue;
     const wx=v[j]*v[j]+v[j+2]*v[j+2],wz=v[j+8]*v[j+8]+v[j+10]*v[j+10];
     if(max(wx,wz)<4.6*4.6||min(wx,wz)<.08*.08)continue;
     const c=j+(wx>wz?0:8),d=c===j?c+8:c-8;
     walls.push(x,y,z,v[c]*.487,v[c+2]*.487,v[j+5]*.487,v[d]*.5,v[d+2]*.5)
    }
   }
   // Include wind, snow on leaves, and up to half a metre of lateral
   // motion for a camera-facing twig. Allow for projection rounding too.
   const pad=row.lod===5||row.lod===7?.72:.075;
   items.push({x:(x0+x1)*.5,y:(y0+y1)*.5,z:(z0+z1)*.5,
    r:(x1-x0)*.5+pad,s:(y1-y0)*.5+pad,t:(z1-z0)*.5+pad,
    walls:walls?.length?walls:null});
  }
  records=items
 }
 // The eye is strictly outside the solid. The polygon is deliberately inset
 // from the edges. Store the farthest depth of that polygon rather than a sample.
 function stamp(x,y,z,s,t,h,u,v,p){
  const d=p[3]*x+p[7]*y+p[11]*z+p[15];
  const du=p[3]*s+p[11]*t,dv=p[7]*h;
  const half=abs(du)+abs(dv);
  if(d>235||d-1.04*half-abs(p[3]*u+p[11]*v)<.8)return;
  const back=d+half+.24;
  const a=p[0]*x+p[4]*y+p[8]*z+p[12],b=p[1]*x+p[5]*y+p[9]*z+p[13];
  const au=p[0]*s+p[8]*t,av=p[4]*h,bu=p[1]*s+p[9]*t,bv=p[5]*h;
  if(abs(a)>d+half+abs(au)+abs(av)||abs(b)>d+half+abs(bu)+abs(bv))return;
  let l=W,r=0,bot=H,top=0;
  for(let j=0;j<4;j++){
    const m=j===0||j===3?-1:1,n=j<2?-1:1;
    const w=1/(d+m*du+n*dv);
    const xx=halfW*(1+(a+m*au+n*av)*w),yy=halfH*(1+(b+m*bu+n*bv)*w);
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
  const left=max(0,floor(halfW*(1+(A-ax)/(A-ax<0?near:far))));
  const right=min(W-1,floor(halfW*(1+(A+ax)/(A+ax>0?near:far))));
  const bot=max(0,floor(halfH*(1+(B-ay)/(B-ay<0?near:far))));
  const top=min(H-1,floor(halfH*(1+(B+ay)/(B+ay>0?near:far))));
  if(top<bot||right<left||(top-bot+1)*(right-left+1)>coverage)return false;
  for(let v=bot;v<=top;v++)for(let u=left;u<=right;u++)if(depth[v*W+u]>=near)return false;
  return true
 }
 function outside(b,planes){
  for(let k=0;k<6;k++){
   const h=planes[k],n=h.normal;
   if(n.x*b.x+n.y*b.y+n.z*b.z+h.constant+abs(n.x)*b.r+abs(n.y)*b.s+abs(n.z)*b.t<0)return true
  }
  return false
 }
 function filter(cam){
  const list=staticStage.children;
  if(indoor||!records||records.length!==savedMeshes.length)return list;
  view.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  // The orthographic shadow and reflected camera have different clipping
  // rules. Reuse tight batch bounds there, never player-space occlusion.
  const occlude=cam===camera&&cam.near<=.5,p=pv.elements;
  if(occlude)depth.fill(Infinity);
  coverage=0;
  let n=0;
  for(let i=0;i<list.length;i++){
   const o=list[i];
   // Static batches have no descendants. Avoid testing buildings for the
   // canopy-only depth layer and vice versa.
   if(!occlude&&!o.layers.test(cam.layers))continue;
   const b=records[o.userData.drawIndex];
   if(!b){ret[n++]=o;continue}
   if(outside(b,view.planes))continue;
   const g=b.walls;
   // Never rely on a wall that Three itself might cull.
   if(occlude&&g&&o.visible&&o.layers.test(cam.layers)&&o.material===viewBoxMaterial&&o.material.visible&&view.intersectsObject(o)){
    for(let j=0;j<g.length;j+=8)stamp(g[j],g[j+1],g[j+2],g[j+3],g[j+4],g[j+5],g[j+6],g[j+7],p)
   }
   ret[n++]=o
  }
  if(coverage>=10){
   let k=0;
   for(let i=0;i<n;i++){
    const o=ret[i],b=records[o.userData.drawIndex];
    if(!b||!hidden(b,p))ret[k++]=o
   }
   n=k
  }
  ret.length=n;
  return ret
 }
 function draw(cam=camera){
  const old=staticStage.children;
  staticStage.children=filter(cam);
  try{renderer.render(scene,cam)}finally{staticStage.children=old}
 }
 return {prepare,filter,draw}
})();
