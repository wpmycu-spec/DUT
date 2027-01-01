// Conservative visibility. Distance bands, shadow casters and the reflected
// view are independent. Only the interior of an opaque, stationary box
// or a continuous wall quad can cover cells. Never bridge an opening.
const campusSight=(()=>{
 // One extra cell outside each screen edge. A wide wall can then
 // occlude a batch straddling an edge without relying on clipped pixels.
 const guard=1,W=144+2*guard,H=81+2*guard,wallReach=312;
 const depth=new Float64Array(W*H),point=new Float64Array(8),inverse=new Float64Array(4);
 const weights=new Float64Array(12);
 const view=new T.Frustum(),pv=mat4(),halfW=W*.5-guard,halfH=H*.5-guard;
 let occlusionEye;
 const shortlist=[],order=[],identity=mat4();
 // Keep the two perspective views and both first-frame depth layers
 // independent. Only cache static batches and ranges, never pixels.
 const pass=()=>({ret:[],trimmed:[],starts:[],counts:[],original:[],slices:[],gaps:[],split:0,joins:0,joined:[],
  lastView:mat4(),lastProjection:mat4()});
 const main=pass(),mirror=pass(),solids=pass(),canopy=pass();
 let edgeX=guard,edgeY=guard;
 let coverage=0,records=null,nearClearance=.55,edgeDistance=0,inset=0;
 // A block of railings or a facade can extend a long way past the screen.
 // Preserve the original vertex order. Long indexed facades can also
 // skip a large hidden section between their two visible ends.
 // Each bound represents sixteen triangles or eight foliage cards.
 // Long gaps can still fall back to two draws without a staging buffer.
 const faceStep=16*3,splitGroups=768*3/faceStep;
 // Distant plants can borrow the end of the instance stream.
 // Original range packing always has priority, even on dense streets.
 const packedCapacity=12288,plantBase=packedCapacity-3072,indexCapacity=294912;
 // Only culling boxes use a 1/16 m grid, never the campus vertices.
 // Round both ends outwards, including all motion and projection slack.
 // An unrepresentable range must stay visible instead of wrapping around.
 function pack(out,i,x0,y0,z0,x1,y1,z1,pad=.075){
  if(out.BYTES_PER_ELEMENT===2&&!(min(x0,y0,z0)-pad>-2048&&max(x1,y1,z1)+pad<=32767/16)){
   out[i]=-32768;return
  }
  out[i]=floor((x0-pad)*16);out[i+1]=floor((y0-pad)*16);out[i+2]=floor((z0-pad)*16);
  out[i+3]=Math.ceil((x1+pad)*16);out[i+4]=Math.ceil((y1+pad)*16);out[i+5]=Math.ceil((z1+pad)*16)
 }
 // Test a row of neighbouring ranges against one conservative envelope
 // before walking a long hidden run. The original bounds still determine
 // each cut at the ends. The minimum X retains any overflow sentinel.
 const blockSize=8,blockStride=6*blockSize;
 function envelope(runs){
  // Only long batches repay a second set of bounds. Short rows, terrain
  // levels and the distant indoor coordinate grid keep the direct scan.
  if(!(runs instanceof Int16Array)||runs.length<6*blockStride)return null;
  const data=new Int16Array(floor(runs.length/blockStride)*6);
  for(let j=0,k=0;k<data.length;j+=blockStride,k+=6){
   let x=runs[j],y=runs[j+1],z=runs[j+2],u=runs[j+3],v=runs[j+4],w=runs[j+5];
   for(let i=j+6;i<j+blockStride;i+=6){
    x=min(x,runs[i]);y=min(y,runs[i+1]);z=min(z,runs[i+2]);
    u=max(u,runs[i+3]);v=max(v,runs[i+4]);w=max(w,runs[i+5])
   }
   data[k]=x;data[k+1]=y;data[k+2]=z;
   data[k+3]=u;data[k+4]=v;data[k+5]=w
  }
  return data
 }
 // All tree cells share the same index prefix. Measure complete groups
 // of cards in their own buffer. The final winter group may end early.
 // Keep the same slack as the cell for wind, snow and camera-facing stems.
 function treeBounds(o){
  const p=o.geometry.attributes.position.array,span=faceStep/6*4*3;
  const out=new Int16Array(Math.ceil(p.length/span)*6);
  const {position:b,scale:s}=o;
  for(let start=0,k=0;start<p.length;start+=span,k+=6){
   const end=min(p.length,start+span);
   let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
   for(let j=start;j<end;j+=3){
    x0=min(x0,p[j]);y0=min(y0,p[j+1]);z0=min(z0,p[j+2]);
    x1=max(x1,p[j]);y1=max(y1,p[j+1]);z1=max(z1,p[j+2])
   }
   pack(out,k,b.x+s.x*x0,b.y+s.y*y0,b.z+s.z*z0,b.x+s.x*x1,b.y+s.y*y1,b.z+s.z*z1,.72)
  }
  return out
 }
 function faceBounds(geo,index=geo.index,Bounds=Int16Array){
  const idx=index.array,p=geo.attributes.position.array;
  const out=new Bounds(Math.ceil(idx.length/faceStep)*6);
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
 // WebGL has no baseInstance. Give a fixed batch two strided views into
 // its original arrays so the matrix and finish can start at the same
 // nonzero instance. Three r160 keys GPU storage by the underlying buffer
 // and vertex bindings by attribute identity. Keep each offset immutable.
 function instanceViews(row){
  const o=row.obj,attrs=o.geometry.attributes;
  const name=attrs.wood?'wood':'finish',tone=attrs[name],matrix=o.instanceMatrix;
  // The two-buffer view cannot shift a third per-instance stream.
  // Tapered fittings can still drop a trailing run of instances.
  if(T.REVISION!=='160'||o.instanceColor||attrs.taper||!tone?.isInstancedBufferAttribute||
    !matrix.isInstancedBufferAttribute||matrix.meshPerAttribute!==1||tone.meshPerAttribute!==1||
    tone.count!==o.count||row.rounded?.some(g=>g.attributes[name]!==tone))return null;
  function view(attr){
   const data=new T.InstancedInterleavedBuffer(attr.array,attr.itemSize);
   return new T.InterleavedBufferAttribute(data,attr.itemSize,0,attr.normalized)
  }
  const tint=view(tone),base=view(matrix);
  o.instanceMatrix=base;attrs[name]=tint;
  if(row.rounded)for(const g of row.rounded)g.attributes[name]=tint;
  return {name,tint,base,last:null}
 }
 function sliceOf(views,first){
  if(views.last?.first===first)return views.last;
  const shift=a=>new T.InterleavedBufferAttribute(a.data,a.itemSize,a.itemSize*first,a.normalized);
  return views.last={first,views,matrix:shift(views.base),tone:shift(views.tint)}
 }
 // Include every detail mesh. An odd-sided pole and its coarser version
 // need not have identical extrema. Never retain source vertices here.
 async function prepare(checkpoint,cache=new WeakMap()){
  const items=[];
  function local(geo){
   const p=geo.attributes.position;
   if(!cache.has(p))cache.set(p,new T.Box3().setFromBufferAttribute(p));
   return cache.get(p)
  }
  for(let i=0;i<savedMeshes.length;i++){
   if(checkpoint&&i%128===0)await checkpoint(i/savedMeshes.length);
   const row=savedMeshes[i],o=row.obj,geo=o.geometry;
   o.userData.drawIndex=i;
   const room=row.x>3800;
   if(!o.frustumCulled||room&&!o.material.defines?.PRIMITIVE&&o.material!==solidMat){items.push(null);continue}
   // Rooms use isolated coordinates several km beyond the outdoor map.
   // Keep their complete world positions on the same 1/16 metre grid.
   const Bounds=room?Int32Array:Int16Array;
   const box=local(geo).clone();
   if(row.rounded)for(const other of row.rounded)box.union(local(other));
   if(o.userData.localPatch)box.applyMatrix4(o.matrixWorld);
   let {x:x0,y:y0,z:z0}=box.min,{x:x1,y:y1,z:z1}=box.max;
   let walls=null;
   if(!room&&!row.lod&&!geo.userData.borrowable&&!o.userData.borrowable){
    if(o.material===viewBoxMaterial)walls=[];
    else if(!o.isInstancedMesh&&o.material===solidMat&&geo.userData.walls&&!o.userData.localPatch&&
       o.matrixWorld.equals(identity)&&!row.rounded&&!row.bareCount)walls=geo.userData.walls
   }
   const cards=row.lod===5||row.lod===7;
   // A camera can see just the head of a lamp or the end of a row.
   // Cull curved fittings individually and nearby posts in pairs.
   const step=!o.isInstancedMesh?faceStep:o.userData.parked!=null?1:
    room?(o.material===viewBoxMaterial?3:1):geo.attributes.wood||o.material===viewBoxMaterial?2:1;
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
    if((o.material.defines?.PRIMITIVE||geo.attributes.wood||o.userData.parked!=null)&&
       !o.userData.borrowable&&o.count===o.instanceMatrix.count&&o.count>=2*step)
     runs=new Bounds(Math.ceil(o.count/step)*6);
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
   }else if(cards)runs=treeBounds(o);
   else if(row.tile){
    // All terrain levels share vertices but have different triangle
    // order. Index buffers may be shared across tiles, so key locally.
    // Leave unseen levels unallocated during the initial campus build.
    runs=new Map();
    for(const level of row.tile.levels)runs.set(level,null)
   }else if(o.material===solidMat&&geo.index?.count>=2*faceStep&&!geo.userData.borrowable&&!o.userData.localPatch&&
            !row.rounded&&!row.bareCount)runs=faceBounds(geo,geo.index,Bounds);
   // Include wind, snow on leaves, and up to half a metre of lateral
   // motion for a camera-facing twig. Allow for projection rounding too.
   const pad=(cards||o.userData.localPatch)?.72:.075;
   const plant=typeof plantMaterial!=='undefined'&&o.material===plantMaterial;
   items.push({x:(x0+x1)*.5,y:(y0+y1)*.5,z:(z0+z1)*.5,
    r:(x1-x0)*.5+pad,s:(y1-y0)*.5+pad,t:(z1-z0)*.5+pad,
    walls:walls?.length?walls:null,planes:0,runs,blocks:envelope(runs),step,cards,views:runs&&o.isInstancedMesh?instanceViews(row):null,
    block:o.material===viewBoxMaterial||plant?{o,plant,far:plant&&row.rounded?.[3],slot:0,depth:0,
     fixed:o.isInstancedMesh&&!o.userData.borrowable&&o.matrixWorld.equals(identity)&&
      o.instanceMatrix.itemSize===12&&geo.attributes.finish?.normalized&&
      geo.attributes.finish.itemSize===4&&geo.attributes.finish.array.BYTES_PER_ELEMENT===1}:null,
    waterClip:!!(row.tile||cards||geo.attributes.wood||o.material===solidMat||o.material.defines?.PRIMITIVE)});
  }
  pan.objects.length=pan.blocks.length=pan.slots.length=0;pan.ready=false;
  records=items;main.revision=mirror.revision=solids.revision=canopy.revision=null
 }
 // The eye is strictly outside the solid. The polygon is deliberately inset
 // from the edges. Every cell must be entirely behind the inset face.
 function stamp(x,y,z,s,t,h,u,v,p){
  const d=p[3]*x+p[7]*y+p[11]*z+p[15];
  if(d>wallReach)return;
  const du=abs(p[3]*s+p[11]*t),dv=abs(p[7]*h),dw=abs(p[3]*u+p[11]*v);
  const extent=1.04*(du+dv+dw);
  if(d+extent<.8)return;
  if(inset||d-extent<.8){
   if(inset&&abs(s*u+t*v)>1e-5*Math.sqrt((s*s+t*t)*(u*u+v*v)))return;
   const dx=occlusionEye.x-x,dz=occlusionEye.z-z;
   clipFace(x,y,z,s,t,h,u,v,dx*u+dz*v,p);
   if(u*u+v*v>1.5)clipFace(x,y,z,u,v,h,s,t,dx*s+dz*t,p);
   return
  }
  // Project the two inset walls towards the eye. At a corner, a single
  // central plane would miss the entire side of a deep building.
  const dx=occlusionEye.x-x,dz=occlusionEye.z-z;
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
  // A wall has no thickness. Use a perpendicular to its span for
  // the distance test, without moving the face towards the viewer.
  if(!r)side=(occlusionEye.x-x)*t-(occlusionEye.z-z)*s;
  const radius=Math.sqrt(r||s*s+t*t);
  if(abs(side)<=r/.974+nearClearance*radius)return;
  if(inset){
   // Keep the depth of thin walls. A displaced ray hits the same plane
   // at most inset / cos(angle) away. Bound the slope along each axis
   // over the whole face, using the farthest edge from the eye.
   const eye=occlusionEye,run=Math.sqrt(s*s+t*t),gap=abs(side)/radius-(r?radius:0);
   const a=(abs((eye.x-x)*s+(eye.z-z)*t)/run+run)/gap,b=(abs(eye.y-y)+h)/gap;
   const k=1-inset*Math.sqrt(1+a*a)/run;
   h-=inset*Math.sqrt(1+b*b);
   if(k<=0||h<=0)return;
   s*=k;t*=k
  }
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
    const w=inverse[j]=1/(d+m*du+n*dv);
    const xx=guard+halfW*(1+(a+m*au+n*av)*w),yy=guard+halfH*(1+(b+m*bu+n*bv)*w);
    l=min(l,xx);r=max(r,xx);bot=min(bot,yy);top=max(top,yy);
    point[j*2]=xx;point[j*2+1]=yy
  }
  // Clip *before* forming the linear cell index. A polygon crossing the
  // left edge must never fill cells in the preceding row at screen right.
  l=max(0,Math.ceil(l));r=min(W,floor(r));bot=max(0,Math.ceil(bot));top=min(H,floor(top));
  if(r<=l||top<=bot)return;
  const ux=point[2]-point[0],uy=point[3]-point[1],vx=point[6]-point[0],vy=point[7]-point[1];
  const area=ux*vy-uy*vx;
  if(abs(area)<.0001)return;
  const sign=area>0?1:-1;
  for(let e=0;e<4;e++){
   const i=e*2,j=(i+2)&7;
   const a=sign*(point[i+1]-point[j+1]),b=sign*(point[j]-point[i]);
   weights[e*3]=a;weights[e*3+1]=b;
   weights[e*3+2]=min(0,a)+min(0,b)-a*point[i]-b*point[i+1]-.015*(abs(a)+abs(b));
  }
  // A long facade viewed along a street may recede by a hundred metres.
  // 1/w is affine on the projected plane, so its minimum over a cell is
  // at a corner. Use that far corner, never the centre or the near edge.
  const a1=inverse[1]-inverse[0],a2=inverse[3]-inverse[0];
  const dx=(a1*vy-a2*uy)/area,dy=(a2*ux-a1*vx)/area;
  const base=inverse[0]-dx*point[0]-dy*point[1]+min(0,dx)+min(0,dy);
  const closest=d-half+.24;
  for(let yy=bot;yy<top;yy++){
   const row=base+dy*yy;
   // Intersect the four inset half-planes once per scanline. A
   // closed interval of integer cells is safe only if all four of
   // their corners passed the same tests as a point-by-point scan.
   let from=l,to=r;
   for(let e=0;e<12;e+=3){
    const slope=weights[e],edge=weights[e+1]*yy+weights[e+2];
    if(slope>0)from=max(from,Math.ceil(-edge/slope));
    else if(slope<0)to=min(to,1+floor(-edge/slope));
    else if(edge<0){to=from;break}
   }
   for(let xx=from;xx<to;xx++){
    const idx=yy*W+xx;
    if(depth[idx]<=closest)continue;
    if(depth[idx]===Infinity)coverage++;
    const inv=row+dx*xx;
    depth[idx]=min(depth[idx],inv>0?min(back,1/inv+.24):back)
   }
  }
 }
 // A full screen-space rectangle encloses the projected box. If it touches
 // even one sky cell, or crosses the near plane, keep the entire batch.
 function hidden(b,p,block=false){
  const {x,y,z,r,s,t}=b;
  const w=p[3]*x+p[7]*y+p[11]*z+p[15],dw=abs(p[3])*r+abs(p[7])*s+abs(p[11])*t;
  const near=w-dw;if(near<=.8)return false;
  const far=w+dw,A=p[0]*x+p[4]*y+p[8]*z+p[12],B=p[1]*x+p[5]*y+p[9]*z+p[13];
  // A clear cell at the projected centre disproves full coverage. This
  // cheap rejection must never replace the full rectangle for a hit.
  if(b===part){
   const iw=1/w;
   // A child centred outside the grid already crosses the protected
   // border. Only truncate positive coordinates inside the small grid.
   const u=W*.5+halfW*A*iw,v=H*.5+halfH*B*iw;
   if(u<0||u>=W||v<0||v>=H||depth[(v|0)*W+(u|0)]>=near)return false
  }
  const ax=abs(p[0])*r+abs(p[4])*s+abs(p[8])*t,ay=abs(p[1])*r+abs(p[5])*s+abs(p[9])*t;
  // Exposed sky or ground at the first corner already disproves
  // coverage. A visible batch needn't project the opposite corner.
  // Keep edge-on trim across the whole protected strip. Clamping to
  // the outermost cell is needed only for an unprotected batch.
  const protect=b===part||near<edgeDistance;
  let left=guard+floor(halfW*(1+(A-ax)/(A-ax<0?near:far)));
  let bot=guard+floor(halfH*(1+(B-ay)/(B-ay<0?near:far)));
  if(protect){
   if(left<edgeX||bot<edgeY)return false
  }else{left=max(0,left);bot=max(0,bot)}
  if(left>=W-guard-3||bot>=H-guard-3||depth[bot*W+left]>=near)return false;
  let right=guard+floor(halfW*(1+(A+ax)/(A+ax>0?near:far)));
  let top=guard+floor(halfH*(1+(B+ay)/(B+ay>0?near:far)));
  if(protect){
   if(right>=W-edgeX||top>=H-edgeY)return false
  }else{right=min(W-1,right);top=min(H-1,top)}
  // A child entirely inside the three-cell border must stay visible
  // even when the parent straddles it and the wall fills that border.
  if(block&&(left<guard+3||bot<guard+3||right>=W-guard-3||top>=H-guard-3))return false;
  if(right<guard+3||top<guard+3||(top-bot+1)*(right-left+1)>coverage||
     depth[top*W+right]>=near)return false;
  // Both ends of a one- or two-cell row or column were checked above.
  if(top===bot&&right-left<=1||left===right&&top-bot<=1)return true;
  for(let row=bot*W;row<=top*W;row+=W)
   for(let k=row+left;k<=row+right;k++)if(depth[k]>=near)return false;
  return true
 }
 // The absolute normal projects box half-extents onto a plane. Cache
 // both signs once per camera, including during a continuous pan.
 const planes=new Float64Array(6*7),corner=new Uint8Array(6*7);
 function projectPlanes(){
  for(let k=0,i=0;k<6;k++,i+=7){
   const h=view.planes[k],n=h.normal;
   planes[i]=n.x;planes[i+1]=n.y;planes[i+2]=n.z;planes[i+3]=h.constant;
   planes[i+4]=abs(n.x);planes[i+5]=abs(n.y);planes[i+6]=abs(n.z);
   corner[i]=n.x<0?0:3;corner[i+1]=n.y<0?1:4;corner[i+2]=n.z<0?2:5
  }
 }
 function outside(b){
  const {x,y,z,r,s,t}=b;
  // A child range cannot cross a plane that fully contains the parent.
  // Leave sqrt(3)/16 m slack for outward rounding of packed corners.
  // Store only crossing planes, in traversal order. Three bits per
  // plane (1..6) let every child walk the list without a bit scan.
  let mask=0,shift=0;
  for(let i=0,plane=1;i<42;i+=7,plane++){
   const d=planes[i]*x+planes[i+1]*y+planes[i+2]*z+planes[i+3];
   const radius=planes[i+4]*r+planes[i+5]*s+planes[i+6]*t;
   if(d+radius<0)return true;
   if(d-radius<.11){mask|=plane<<shift;shift+=3}
  }
  b.planes=mask;
  return false
 }
 const part={x:0,y:0,z:0,r:0,s:0,t:0};
 // Test each plane's positive corner in packed 1/16 m units.
 // Each octal digit is one plane. Read the lowest digit first.
 function clipped(a,i,line,mask=0o654321,block=false){
  if(a[i]===-32768)return false;
  if(a[i+4]<line*16)return true;
  for(;mask;mask>>>=3){
   const k=((mask&7)-1)*7;
   if(planes[k]*a[i+corner[k]]+planes[k+1]*a[i+corner[k+1]]+
      planes[k+2]*a[i+corner[k+2]]+planes[k+3]*16< -1e-7)return true;
  }
  if(coverage<10)return false;
  const x=a[i],y=a[i+1],z=a[i+2],u=a[i+3],v=a[i+4],w=a[i+5];
  part.x=(u+x)/32;part.y=(v+y)/32;part.z=(w+z)/32;
  // Expand a grouped projection by 1 mm so rounding at a cell edge
  // cannot narrow the rectangle around any one of its children.
  const slack=block?.001:0;
  part.r=(u-x)/32+slack;part.s=(v-y)/32+slack;part.t=(w-z)/32+slack;
  return hidden(part,pv.elements,block)
 }
 function skipHead(a,i,end,line,mask,blocks){
  while(i<end){
   if(blocks&&i%blockStride===0&&i+blockStride<=end&&clipped(blocks,i/blockSize,line,mask,true)){
    i+=blockStride;continue
   }
   if(!clipped(a,i,line,mask))break;
   i+=6
  }
  return i
 }
 function skipTail(a,end,line,mask,blocks){
  while(end){
   if(blocks&&end%blockStride===0&&clipped(blocks,(end-blockStride)/blockSize,line,mask,true)){
    end-=blockStride;continue
   }
   if(!clipped(a,end-6,line,mask))break;
   end-=6
  }
  return end
 }
 // Probe once per minimum gap. Grow a hit up to the first visible
 // group on either side. One extra draw must save at least 768 faces.
 // Both ranges share the original index buffer and material.
 function splitFacade(o,runs,first,end,line,record,mask){
  const stride=splitGroups*6;
  let gap=0,cut=0;
  for(let i=first+stride;i<end-6;i+=max(stride,gap+6)){
   if(!clipped(runs,i,line,mask))continue;
   let a=i;
   while(a>first+6&&clipped(runs,a-6,line,mask))a-=6;
   i+=6;
   while(i<end-6&&clipped(runs,i,line,mask))i+=6;
   if(i-a>gap){gap=i-a;cut=a}
  }
  if(gap<stride)return;
  const part=record.gaps[record.split++]??={groups:[{materialIndex:0},{materialIndex:0}]};
  part.obj=o;part.original=o.geometry.groups;
  const a=part.groups[0],b=part.groups[1];
  a.start=first/6*faceStep;a.count=(cut-first)/6*faceStep;
  b.start=(cut+gap)/6*faceStep;b.count=min(o.geometry.index.count,end/6*faceStep)-b.start
 }
 const splitMaterial=[solidMat];
 // A row of windows can have both ends in view and most of its middle
 // behind another building. Keep the original order, including coplanar
 // trim. Each eye owns its own index stream. A mirror update must
 // leave even the cached, nonzero offsets of the regular view intact.
 const spans=[];
 function interior(runs,first,end,line,step,limit,mask,blocks){
  let n=0,kept=0,start=first/6*step;
  // Probe alternate bounds outside, then walk to both edges of
  // each gap. Unprobed groups keep their original triangles.
  const stride=indoor?6:12;
  let prev=first;
  for(let k=first+stride;k<end-6;k+=stride){
   if(!clipped(runs,k,line,mask)){prev=k;continue}
   let left=k;
   while(left>prev+6&&clipped(runs,left-6,line,mask))left-=6;
   const stop=left/6*step;
   spans[n++]=start;spans[n++]=stop;kept+=stop-start;
   k=skipHead(runs,k+6,end-6,line,mask,blocks);
   start=k/6*step;prev=k
  }
  if(!n)return limit-start;
  spans[n++]=start;spans[n++]=limit;spans.length=n;
  return kept+limit-start
 }
 // Retain a slot without another upload only when its input, destination
 // and every contributing range match. Invalidate unused trailing slots.
 function sameSpans(slot,source,base){
  const ids=slot.ids;
  let same=slot.source===source&&slot.base===base&&ids.length===spans.length;
  for(let j=0;j<spans.length;j++){
   if(ids[j]!==spans[j])same=false;
   ids[j]=spans[j]
  }
  ids.length=spans.length;slot.source=source;slot.base=base;
  return same
 }
 // Twelve floats per transform and four bytes per finish. Short spans
 // can copy four elements at a time without creating two array views.
 // Source offsets count elements, the destination counts instances.
 function copyInstances(m,c,v,t,a,b,to,count){
  if(count>28){
   m.set(v.subarray(a,a+12*count),12*to);
   c.set(t.subarray(b,b+4*count),4*to);
   return
  }
  for(let k=12*to,end=k+12*count;k<end;k+=4,a+=4){
   m[k]=v[a];m[k+1]=v[a+1];m[k+2]=v[a+2];m[k+3]=v[a+3]
  }
  for(let k=4*to,end=k+4*count;k<end;k+=4,b+=4){
   c[k]=t[b];c[k+1]=t[b+1];c[k+2]=t[b+2];c[k+3]=t[b+3]
  }
 }
 function packInstances(o,b,first,end,line,limit,i){
  const {views,step,runs}=b,start=first/6*step,n=limit-start;
  // Trunks and fittings both use immutable 3x4 transforms and four
  // normalized material bytes. Charge short rows by vertex cost too.
  if(!views||views.base.itemSize!==12||views.tint.itemSize!==4||!views.tint.normalized||
     views.tint.array.BYTES_PER_ELEMENT!==1||n<(b.block&&!b.block.plant&&!indoor?64:4))return false;
  const cost=o.geometry.index?.count??o.geometry.attributes.position.count,base=main.used;
  if(n*cost<(indoor?684:1056)||base>=packedCapacity)return false;
  const count=interior(runs,first,end,line,step,limit,b.planes,b.blocks);
  if((n-count)*cost<(indoor?384:576)||base+count>packedCapacity)return false;
  const {matrix,tint,batches}=main.packed??=blockStream(packedCapacity);
  const slot=batches[main.slots++]??={ids:[]};
  if(slot.base!==base){
   slot.matrix=new T.InterleavedBufferAttribute(matrix,12,12*base);
   slot.tone=new T.InterleavedBufferAttribute(tint,4,4*base,true)
  }
  slot.views=views;
  if(!sameSpans(slot,views,base)){
   let to=base;
   const v=views.base.array,t=views.tint.array,m=matrix.array,c=tint.array;
   for(let j=0;j<spans.length;j+=2){
    const a=spans[j],z=spans[j+1];
    copyInstances(m,c,v,t,12*a,4*a,to,z-a);
    to+=z-a
   }
   main.begin=min(main.begin,base);main.end=to
  }
  main.used+=count;
  main.counts[i]=count;main.slices[i]=slot;
  return true
 }
 // Geometry with shared vertices needs only a list of visible indices.
 // Keep its 16-bit indices (including terrain level changes) exact and
 // limit staging to 576 KiB for the eye and 192 KiB for the water.
 function packFaces(record,g,runs,first,end,line,limit,i,mask,blocks){
  const mirrorPass=record===mirror,capacity=mirrorPass?98304:indexCapacity;
  const index=g.index,base=record.written,n=limit-first/6*faceStep;
  // Short spans are cheap to upload when most of the indices can be
  // skipped. Keep the same 768-index minimum saving at every length.
  if(T.REVISION!=='160'||g.groups.length||index.array.BYTES_PER_ELEMENT!==2||
     base>=capacity||n<1024)return false;
  const count=interior(runs,first,end,line,faceStep,limit,mask,blocks);
  // A smaller gap could not pay for a second draw either. Keep the
  // split fallback for overflow and unsupported index formats.
  if(n-count<768)return null;
  // Reflections change often. Only repack when at least a quarter drops.
  if(mirrorPass&&3*(n-count)<count)return false;
  if(base+count>capacity)return false;
  const stream=record.faces??={
   data:new T.BufferAttribute(new Uint16Array(capacity),1).setUsage(T.DynamicDrawUsage),jobs:[]
  };
  const job=stream.jobs[record.parts++]??={ids:[]};
  if(!sameSpans(job,index,base)){
   let to=base;
   for(let j=0;j<spans.length;j+=2){
    const a=spans[j],z=spans[j+1];
    stream.data.array.set(index.array.subarray(a,z),to);
    to+=z-a
   }
   record.lo=min(record.lo,base);record.hi=to
  }
  record.starts[i]=base;record.counts[i]=count;record.slices[i]=index;
  record.written+=count;
  return true
 }
 // If no cell in the projected batch can conceal even its farthest
 // point, all the interior groups survive the centre-depth probe. The
 // extra 1/16 metre encloses the rounded corners of every packed group.
 function exposed(b,p){
  const {x,y,z}=b,r=b.r+.0625,s=b.s+.0625,t=b.t+.0625;
  const w=p[3]*x+p[7]*y+p[11]*z+p[15],dw=abs(p[3])*r+abs(p[7])*s+abs(p[11])*t;
  const near=w-dw,far=w+dw;
  if(near<=.8)return false;
  const a=p[0]*x+p[4]*y+p[8]*z+p[12],u=abs(p[0])*r+abs(p[4])*s+abs(p[8])*t;
  const h=p[1]*x+p[5]*y+p[9]*z+p[13],v=abs(p[1])*r+abs(p[5])*s+abs(p[9])*t;
  const left=max(0,guard+floor(halfW*(1+(a-u)/(a-u<0?near:far))));
  const right=min(W-1,guard+floor(halfW*(1+(a+u)/(a+u>0?near:far))));
  const low=max(0,guard+floor(halfH*(1+(h-v)/(h-v<0?near:far))));
  const high=min(H-1,guard+floor(halfH*(1+(h+v)/(h+v>0?near:far))));
  // Keep the original path when the projected area costs more than
  // twelve depth reads per range. Each range occupies six integers.
  if((high-low+1)*(right-left+1)>b.runs.length*2)return false;
  for(let row=low*W;row<=high*W;row+=W)
   for(let j=row+left;j<=row+right;j++)if(depth[j]<far)return false;
  return true
 }
 function trim(o,b,record,line){
  const mask=b.planes;
  if(!mask&&b.y-b.s>=line&&(coverage<10||b.runs.length>=16*6&&exposed(b,pv.elements)))return true;
  const g=o.geometry,step=b.step;
  if(o.isInstancedMesh?o.count!==o.instanceMatrix.count:g.drawRange.start||!b.cards&&g.drawRange.count!==Infinity)return true;
  let runs=b.runs;
  if(runs instanceof Map){
   runs=b.runs.get(g.index);
   if(runs===undefined)return true;
   if(runs===null){
    runs=faceBounds(g);b.runs.set(g.index,runs)
   }
  }
  const length=g.drawRange.count;
  let end=b.cards?min(runs.length,Math.ceil(length/step)*6):runs.length;
  end=skipTail(runs,end,line,mask,b.blocks);
  if(!end)return false;
  if(!record)return true;
  const {trimmed,counts,starts,original,slices}=record,i=trimmed.length;
  let first=0;
  if(!o.isInstancedMesh||b.views)
   first=skipHead(runs,first,end-6,line,mask,b.blocks);
  if(o.isInstancedMesh){
   if(record===main&&packInstances(o,b,first,end,line,min(o.count,end/6*step),i)){
    trimmed.push(o);return true
   }
   // Avoid a new vertex binding to save only a handful of triangles.
   let skip=first/6*step;
   if(skip*(g.index?.count??g.attributes.position.count)<192)skip=0;
   if(!skip&&end===runs.length)return true;
   counts[i]=min(o.count,end/6*step)-skip;
   slices[i]=skip?sliceOf(b.views,skip):null
  }else{
   slices[i]=null;
   const packed=(record===main||record===mirror&&line!==-Infinity)&&packFaces(record,g,runs,first,end,line,min(g.index.count,length,end/6*step),i,mask,b.blocks);
   if(packed){
    original[i]=length;trimmed.push(o);return true
   }
   if(packed!==null&&end-first>=(splitGroups+2)*6&&o.material===solidMat&&!g.groups.length)
    splitFacade(o,runs,first,end,line,record,mask);
   if(!first&&end/6*step>=min(g.index.count,length))return true;
   starts[i]=first/6*step;
   counts[i]=min(g.index.count,length,end/6*step)-starts[i];
   original[i]=length
  }
  trimmed.push(o);
  return true
 }
 // Some shore tiles and stairs are wholly below the water. Cull only
 // batches whose own material discards every such fragment. A change
 // of water level invalidates a cached selection even for the same eye.
 function waterLine(cam){
  return typeof mirrorCam!=='undefined'&&cam===mirrorCam&&uniforms.uReflection.value>.5?
   uniforms.uClip.value:-Infinity
 }
 function filter(cam,projection=cam.projectionMatrix,record=false,result=main,line=waterLine(cam),margin=0){
  const {ret,trimmed}=result;
  trimmed.length=result.split=result.joins=0;result.revision=null;
  const list=staticStage.children;
  if(!records||records.length!==savedMeshes.length)return list;
  // The wall tests and their projection must agree on the centre of
  // the guard volume. The actual render always uses the player's eye.
  const shifted=margin&&projection===pan.pad;
  occlusionEye=shifted?pan.eye:cam.position;
  view.setFromProjectionMatrix(pv.multiplyMatrices(projection,shifted?pan.anchor:cam.matrixWorldInverse));
  // The Minkowski sum with a ball of possible eye positions lies
  // inside these translated planes, including the two depth planes.
  inset=margin;edgeDistance=0;
  // A pan can carry the true viewport edge across the reserved strip.
  // Protect thin trim through the whole strip, including a reversal.
  const border=projection===pan.pad&&!margin?2*(pan.widen-1):0;
  edgeX=guard+Math.ceil(halfW*border);edgeY=guard+Math.ceil(halfH*border);
  if(margin)for(const plane of view.planes)plane.constant+=margin;
  projectPlanes();
  // The orthographic shadow and reflected camera have different clipping
  // rules. Reuse tight batch bounds there, never player-space occlusion.
  const occlude=!indoor&&cam===camera&&cam.near<=.5,p=pv.elements;
  if(occlude){
   depth.fill(Infinity);
   // At very wide aspect ratios the corners of the near plane can
   // reach a wall even when the centre ray still has ample clearance.
   const m=projection.elements;
   nearClearance=max(.55,cam.near*Math.hypot(1,
    (1+guard/halfW+abs(m[8]))/m[0],(1+guard/halfH+abs(m[9]))/m[5]));
   if(margin){
    // The eye can approach the supporting wall by the full margin.
    // Do not use screen-edge occlusion until the offscreen guard is
    // wide enough to cover that same movement at the nearest depth.
    nearClearance+=margin;
    edgeDistance=margin*max(halfW*Math.hypot(1,m[0]),halfH*Math.hypot(1,m[5]))/guard
   }
  }
  coverage=0;
  const current=sceneryIndex?.current;
  const ids=current?.size===list.length?current.ids:null;
  let n=0;
  for(let i=0;i<list.length;i++){
   const o=list[i];
   // Static batches have no descendants. Avoid testing buildings for the
   // canopy-only depth layer and vice versa.
   if(!occlude&&!o.layers.test(cam.layers))continue;
   const b=records[ids?ids[i]:o.userData.drawIndex];
   if(!b){shortlist[n]=null;ret[n++]=o;continue}
   if(b.waterClip&&b.y+b.s<line||outside(b))continue;
   const g=b.walls;
   // Never rely on a wall that Three itself might cull.
   if(occlude&&g&&o.visible&&o.layers.test(cam.layers)&&o.material.visible&&
      (o.material===viewBoxMaterial||o.material===solidMat&&o.material.side===T.DoubleSide&&
       !o.material.transparent&&o.material.depthWrite&&!o.geometry.drawRange.start&&o.geometry.drawRange.count===Infinity)&&
      view.intersectsObject(o)){
    for(let j=0;j<g.length;j+=8)stamp(g[j],g[j+1],g[j+2],g[j+3],g[j+4],g[j+5],g[j+6],g[j+7],p)
   }
   shortlist[n]=b;ret[n++]=o
  }
  let k=0;
  order.length=0;
  result.used=result.slots=result.end=0;result.begin=Infinity;
  result.written=result.parts=result.hi=0;result.lo=Infinity;
  for(let i=0;i<n;i++){
   const o=ret[i],b=shortlist[i];
   if(b&&coverage>=10&&hidden(b,p))continue;
   if(b?.runs&&!trim(o,b,record&&result,b.waterClip?line:-Infinity))continue;
   if(b?.block&&(!b.block.plant||result===main)){b.block.slot=k;order.push(b.block)}
   ret[k++]=o
  }
  if(result.packed){
   const packed=result.packed,{batches}=packed;
   for(let k=result.slots;k<batches.length&&batches[k].source;k++)batches[k].source=null;
   if(result.end){
    // Only a write to the original ranges can change a joined row's
    // source. Sorting the plants may update the same VBO independently.
    packed.revision=(packed.revision||0)+1;
    if(result.end>plantBase&&result.plants)
     for(const job of result.plants.batches)job.sources.length=0
   }
  }
  if(result.faces){
   const {jobs}=result.faces;
   for(let k=result.parts;k<jobs.length&&jobs[k].source;k++)jobs[k].source=null;
   if(result.hi)uploadBlocks(result.faces.data,result.lo,result.hi)
  }
  ret.length=k;
  return ret
 }
 // Sort the two opaque materials independently, exactly as Three r160
 // does. Only neighbouring rows can share a draw. Detailed plant meshes
 // and mutable bikes retain their slots and separate runs on either side.
 const centre=new T.Vector3(),fullView=new T.Frustum(),projectionView=mat4();
 // A 128-instance page holds 6 KiB of transforms. A busy street can
 // spend several pages on one uninterrupted run of small opaque rows.
 const boxPage=128;
 const plants=[],byDepth=(a,b)=>a.depth-b.depth||a.o.id-b.o.id;
 function blockStream(size){
  const matrix=new T.InstancedInterleavedBuffer(new Float32Array(size*12),12);
  const tint=new T.InstancedInterleavedBuffer(new Uint8Array(size*4),4);
  matrix.setUsage(T.DynamicDrawUsage);tint.setUsage(T.DynamicDrawUsage);
  return {matrix,tint,batches:[]}
 }
 // Reuse the slot geometry. When a different plant template moves
 // into it, update its shared vertices without touching the source VAO.
 function sameTemplate(g,source){
  const a=g.attributes,b=source.attributes;
  return g.index===source.index&&a.position===b.position&&a.normal===b.normal&&a.uv===b.uv
 }
 function blockBatch(stream,slot,source,base){
  const job=stream.batches[slot]??={geometry:new T.BufferGeometry(),
   sources:[],offsets:[],sizes:[],versions:[]};
  const g=job.geometry;
  if(!sameTemplate(g,source)){
   const tone=g.attributes.finish;
   g.index=source.index;g.attributes={...source.attributes,finish:tone}
  }
  if(job.base!==base){
   job.base=base;
   job.matrix=new T.InterleavedBufferAttribute(stream.matrix,12,base*12);
   g.attributes.finish=new T.InterleavedBufferAttribute(stream.tint,4,base*4,true)
  }
  return job
 }
 function uploadBlocks(data,first,end,gapStart,gapEnd){
  // Preserve writes still pending after a cancelled view or staged draw.
  const old=data.updateRanges[0];
  const stride=data.stride||1,a=first*stride,b=end*stride;
  if(old){
   const last=data.updateRanges.at(-1);
   const right=max(b,last.start+last.count);
   old.start=min(old.start,a);old.count=right-old.start;
   data.updateRanges.length=1
  }else if(gapEnd-gapStart>=boxPage){
   data.addUpdateRange(a,(gapStart-first)*data.stride);
   data.addUpdateRange(gapEnd*data.stride,(end-gapEnd)*data.stride)
  }else data.addUpdateRange(a,b-a);
  data.needsUpdate=true
 }
 function joinBlocks(result,cam,currentProjection){
  const keep=result===main&&pan.ready,rows=keep?pan.blocks:order;
  if(T.REVISION!=='160'||!viewBoxMaterial.isShaderMaterial||renderer.sortObjects===false||
     !cam.isPerspectiveCamera||scene.overrideMaterial||rows.length<4)return;
  // The main and mirror box streams still own at most 9216 transforms
  // and tints. Only the main view borrows space for distant foliage.
  const list=result.ret;
  const direct=cam.projectionMatrix===currentProjection;
  const lens=direct?pv:projectionView.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
  const frustum=direct?view:fullView.setFromProjectionMatrix(lens);
  const fit=result.packed&&result.used<=plantBase;
  let count=0,leaves=0,other=0;
  for(let i=0;i<rows.length;i++){
   const block=rows[i],o=block.o;
   if(keep)block.slot=pan.slots[i];
   if(block.plant&&!fit||o.material!==(block.plant?plantMaterial:viewBoxMaterial)||!o.visible||!o.layers.test(cam.layers)){
    if(keep)shortlist[other++]=block;
    continue
   }
   if(o.renderOrder||!block.fixed&&!o.matrixWorld.equals(identity))return;
   if(!frustum.intersectsSphere(o.boundingSphere)){
    if(keep)shortlist[other++]=block;
    continue
   }
   block.depth=centre.copy(o.boundingSphere.center).applyMatrix4(lens).z;
   if(block.plant)plants[leaves++]=block;
   else order[count++]=block
  }
  order.length=count;plants.length=leaves;
  if(count>1)joinRuns(result,order,false,currentProjection===null);
  if(leaves>1)joinRuns(result,plants,true,currentProjection===null);
  if(keep){
   // Start the next small turn close to depth order. Restore every
   // candidate, including those outside the previous exact frustum.
   // All depths and the complete ordering are recomputed on each turn.
   for(let i=0;i<rows.length;i++){
    const b=i<count?order[i]:i<count+leaves?plants[i-count]:shortlist[i-count-leaves];
    rows[i]=b;pan.slots[i]=b.slot
   }
  }
  if(!result.joins)return;
  let n=0;
  for(let i=0;i<list.length;i++)if(list[i])list[n++]=list[i];
  list.length=n
 }
 // Neighbouring rows usually cross only a handful of times during a
 // guarded turn. Fall back to the standard sort for a disordered list.
 function sortTurn(list){
  let moves=4*list.length;
  for(let i=1;i<list.length;i++){
   const item=list[i];let j=i;
   if(byDepth(item,list[j-1])>=0)continue;
   do{list[j]=list[j-1];j--;moves--}while(j&&byDepth(item,list[j-1])<0);
   list[j]=item;
   if(moves<0){list.sort(byDepth);return}
  }
 }
 function joinRuns(result,order,plant,turn){
  if(turn)sortTurn(order);else order.sort(byDepth);
  const slots=result===main?24:12,list=result.ret;
  // Under pressure keep the pages for short rows. With at most four
  // rows per two pages, allowing a quarter page more helps small views.
  const maxRow=plant?Infinity:order.length>slots*4?boxPage:boxPage*1.25;
  const limit=plant?packedCapacity:2*boxPage*slots;
  let stream=plant?result.plants:result.stream,nextSlot=0,base=plant?plantBase:0;
  // At most two uploads per buffer. Skip the widest unchanged region
  // when it saves at least a full page (6 KiB of transforms).
  let firstDirty=Infinity,endDirty=0,gapStart=0,gapEnd=0;
  for(let i=0;i<order.length-1&&nextSlot<slots&&base<limit;i++){
   const head=order[i].o,capacity=limit-base;
   if(!order[i].fixed||head.count>=capacity||head.count>maxRow||plant&&head.geometry!==order[i].far)continue;
   let end=i+1,count=head.count;
   while(end<order.length){
    const o=order[end].o;
    if(count+o.count>capacity||o.count>maxRow||!order[end].fixed||o.geometry.index!==head.geometry.index||
       plant&&(o.geometry!==order[end].far||!sameTemplate(o.geometry,head.geometry)))break;
    count+=o.count;end++
   }
   if(end===i+1)continue;
   if(!stream){
    if(plant){
     const {matrix,tint}=result.packed;
     stream=result.plants={matrix,tint,batches:[]}
    }else stream=result.stream=blockStream(limit)
   }
   const {matrix,tint}=stream;
   const job=blockBatch(stream,plant?nextSlot:base/boxPage,head.geometry,base);
   nextSlot++;
   result.joined[result.joins++]=job;
   job.head=head;job.count=count;
   // A small turn may keep exactly the same runs in the same slots.
   // Instance views have immutable offsets. A changed start, length or
   // depth order invalidates both the placement and its matching paint.
   const {sources,offsets,sizes,versions}=job;
   let to=base;
   for(let j=i;j<end;j++){
    const {o,slot}=order[j],m=o.instanceMatrix,k=j-i;
    // A packed row can replace a span with another of exactly the same
    // length. Matrix and paint buffers are always updated together.
    const version=result.packed&&m.data===result.packed.matrix?result.packed.revision:0;
    if(sources[k]!==m||offsets[k]!==to||sizes[k]!==o.count||versions[k]!==version){
     const c=o.geometry.attributes.finish,a=m.offset||0,b=c.offset||0;
     if(o.count===m.count&&o.count===c.count){
      matrix.array.set(m.array,12*to);
      tint.array.set(c.array,4*to)
     }else copyInstances(matrix.array,tint.array,m.array,c.array,a,b,to,o.count);
     sources[k]=m;offsets[k]=to;sizes[k]=o.count;versions[k]=version;
     if(endDirty&&to-endDirty>gapEnd-gapStart){gapStart=endDirty;gapEnd=to}
     firstDirty=min(firstDirty,to);endDirty=to+o.count
    }
    to+=o.count;
    if(j!==i)list[slot]=null
   }
   sources.length=end-i;
   if(plant)base=to;
   else{
    // A box binding stays at a fixed offset. A longer run overwrites
    // every old binding it spans. Invalidate those before reusing them.
    const next=max(base/boxPage+1,Math.ceil(to/boxPage));
    for(let j=base/boxPage+1;j<next;j++){
     const old=stream.batches[j];
     if(old)old.sources.length=0
    }
    base=next*boxPage
   }
   i=end-1
  }
  // A short list may move into a former neighbour's space. Do not
  // reuse its old paint after that slot becomes active again.
  if(plant&&stream)for(let i=nextSlot;i<stream.batches.length&&stream.batches[i].sources.length;i++)
   stream.batches[i].sources.length=0;
  if(endDirty){
   // Combine the borrowed tail and any dirty prefix in one submission.
   if(plant&&result.end){
    if(firstDirty-result.end>gapEnd-gapStart){gapStart=result.end;gapEnd=firstDirty}
    firstDirty=result.begin;result.end=0
   }
   uploadBlocks(stream.matrix,firstDirty,endDirty,gapStart,gapEnd);
   uploadBlocks(stream.tint,firstDirty,endDirty,gapStart,gapEnd)
  }
 }
 // Three updates whole skeletons before it tests visibility. The campus
 // root is stationary. Defer only invisible groups (or groups with no
 // visible children) for this draw. Keep all animation ticks and let
 // Three propagate the current pose on the first visible frame.
 const sleeping=[],visibleChild=o=>o.visible;
 function pauseHiddenGroups(){
  if(!scene.matrixWorldAutoUpdate||scene.matrixAutoUpdate||scene.matrixWorldNeedsUpdate)return;
  const roots=scene.children;
  for(let i=0;i<roots.length;i++){
   const o=roots[i];
   if(!o.isGroup||!o.matrixWorldAutoUpdate||o.visible&&o.children.some(visibleChild))continue;
   sleeping.push(o);o.matrixWorldAutoUpdate=false
  }
 }
 // A short turn can reuse a conservative selection without re-testing
 // thousands of bounds. Never reuse a pixel or a depth ordering. The
 // projection and all distance bands must stay fixed.
 const pan={ready:false,margin:0,widen:1.024,sx:0,sy:0,eye:new T.Vector3(),objects:[],blocks:[],slots:[],
  anchor:mat4(),previous:mat4(),pad:mat4(),delta:mat4()};
 // Return the normal or expanded lens for a fresh traversal. A fully
 // contained turn needs neither, but must still sort for the actual eye.
 function turnLens(cam,projection,unchanged,sample){
  if(indoor||!cam.isPerspectiveCamera||projection!==cam.projectionMatrix)return projection;
  // A new distance band needs a fresh traversal. It can still prepare a
  // guard volume on that frame if the same walk and lens continue.
  if(!unchanged&&!(sample?.stable&&main.revision?.stable&&main.layerMask===cam.layers.mask&&
     main.lastProjection.equals(projection)))return projection;
  const p=projection.elements,a=cam.matrixWorld.elements,b=pan.previous.elements;
  if(p[8]||p[9]||p[1]||p[4]||p[3]||p[7]||p[11]!==-1||p[15]||
     !(p[0]>0&&p[5]>0&&p[10]<-1&&p[14]<0))return projection;
  const step=(a[12]-b[12])**2+(a[13]-b[13])**2+(a[14]-b[14])**2;
  const u=1/p[0],v=1/p[5];
  // Only normal gameplay uses stable distance bands. Keep cuts, the
  // passenger camera, fast travel and unusual near planes independent.
  if(!unchanged&&!step)return projection;
  if(step&&(!main.revision.stable||step>.31**2||cam.near<.12||
     cam.near*Math.hypot(1,u,v)>.6))return projection;
  const r=pan.delta.multiplyMatrices(main.lastView,cam.matrixWorld).elements;
  // The trace is 1 + 2 cos(angle). Skip large or sudden turns.
  if(!(r[0]+r[5]+r[10]>2.99986))return projection;
  const turnX=-r[8],turnY=-r[9];
  if(pan.ready&&unchanged){
   pan.delta.multiplyMatrices(pan.anchor,cam.matrixWorld);
   // A perspective frustum is convex. Test both ends of all four
   // corner rays in the expanded frustum, leaving numerical slack.
   const widen=pan.widen;
   let covered=pan.margin?r[12]**2+r[13]**2+r[14]**2<(pan.margin-.002)**2:!step;
   for(let i=0;covered&&i<4;i++){
    const x=i&1?u:-u,y=i&2?v:-v,w=r[10]-r[2]*x-r[6]*y;
    if(!(w>.921&&w<1.079&&abs(r[0]*x+r[4]*y-r[8]-pan.sx*w)<(widen-.0001)*u*w&&
         abs(r[1]*x+r[5]*y-r[9]-pan.sy*w)<(widen-.0001)*v*w)){covered=false;break}
   }
   if(covered)return null
  }
  const n=.92*p[14]/(p[10]-1),f=1.08*p[14]/(p[10]+1);
  const travel=Math.sqrt(step);
  pan.widen=1.024;pan.eye.copy(cam.position);
  pan.anchor.copy(cam.matrixWorldInverse);
  if(travel>.046){
   // Centre the guard on a short stretch of the walk. Half of 31.2 cm
   // plus 1.2 cm of head motion fits the existing 16.8 cm allowance.
   // Only reuse the result after the exact pose passes the checks above.
   const frames=min(3,floor(.312/travel)),half=.5*frames;
   const dx=(a[12]-b[12])*half,dy=(a[13]-b[13])*half,dz=(a[14]-b[14])*half;
   pan.eye.x+=dx;pan.eye.y+=dy;pan.eye.z+=dz;
   const m=pan.anchor.elements;
   for(let i=0;i<3;i++)m[12+i]-=dx*m[i]+dy*m[i+4]+dz*m[i+8];
   pan.margin=travel*half+.012;pan.widen=1+.005*frames
  }else pan.margin=step?min(.168,max(.046,4.2*travel)):0;
  // Shift the existing border towards the turn by up to three steps.
  // The angular derivative of tan at each edge is 1+tan². Keep at
  // least 0.4% on the opposite side for rounding and small reversals.
  const sx=pan.sx=step?0:max(-.02*u,min(.02*u,3*turnX*(1+u*u)));
  const sy=pan.sy=step?0:max(-.02*v,min(.02*v,3*turnY*(1+v*v)));
  const x=pan.widen*u,y=pan.widen*v;
  pan.pad.makePerspective((sx-x)*n,(sx+x)*n,(sy+y)*n,(sy-y)*n,n,f);
  return pan.pad
 }
 // joinBlocks compacts the list and overwrites the shared sort scratch.
 // Retain the original slots, including objects rejected by the previous
 // exact frustum, even if reflections or shadow passes intervene.
 function saveTurn(list){
  const {objects,blocks,slots}=pan;
  objects.length=list.length;
  for(let i=0;i<list.length;i++)objects[i]=list[i];
  blocks.length=slots.length=order.length;
  for(let j=0;j<order.length;j++){
   blocks[j]=order[j];slots[j]=order[j].slot
  }
 }
 function restoreTurn(){
  const {objects}=pan;
  main.joins=0;
  main.ret.length=objects.length;
  for(let i=0;i<objects.length;i++)main.ret[i]=objects[i];
  return main.ret
 }
 function draw(cam=camera,projection=cam.projectionMatrix){
  const old=staticStage.children;
  // Reuse sorted draws only for an exact pose, projection, layer mask
  // and distance bands. Actors, wind, lighting and all draws still run.
  const result=cam===camera?main:cam.isPerspectiveCamera?mirror:cam.layers.isEnabled(3)?canopy:solids;
  const {ret,trimmed,starts,counts,original,slices,lastView,lastProjection}=result;
  const sample=viewBoxMaterial.visible&&sceneryIndex?.last,line=waterLine(cam);
  const unchanged=sample&&sample===result.revision&&result.layerMask===cam.layers.mask&&result.line===line&&
    lastProjection.equals(projection);
  const same=unchanged&&lastView.equals(cam.matrixWorldInverse);
  const lens=result===main&&!same?turnLens(cam,projection,unchanged,sample):projection;
  const list=same?ret:lens?filter(cam,lens,true,result,line,lens===pan.pad?pan.margin:0):restoreTurn();
  if(result===main&&!same){
   pan.ready=lens!==projection&&list===ret;
   pan.previous.copy(cam.matrixWorld);
   if(pan.ready&&lens)saveTurn(list)
  }
  if(!same&&sample&&list===ret){
   result.revision=sample;result.layerMask=cam.layers.mask;result.line=line;
   lastView.copy(cam.matrixWorldInverse);lastProjection.copy(projection)
  }
  let restoreTrellis;
  try{
   staticStage.children=list;
   for(let i=0;i<trimmed.length;i++){
    const o=trimmed[i];
    if(o.isInstancedMesh){
     const cut=slices[i];
     o.count=counts[i];
     if(cut){
      o.instanceMatrix=cut.matrix;
      o.geometry.attributes[cut.views.name]=cut.tone
     }
    }
    else{
     if(slices[i])o.geometry.index=result.faces.data;
     o.geometry.setDrawRange(starts[i],counts[i])
    }
   }
   if(!same&&list===ret){
    joinBlocks(result,cam,lens);
    if(result.end){
     uploadBlocks(result.packed.matrix,result.begin,result.end);
     uploadBlocks(result.packed.tint,result.begin,result.end);
     result.end=0
    }
   }
   for(let i=0;i<result.joins;i++){
    const job=result.joined[i],o=job.head;
    job.oldMatrix=o.instanceMatrix;job.oldGeometry=o.geometry;job.oldCount=o.count;
    o.instanceMatrix=job.matrix;o.geometry=job.geometry;o.count=job.count
   }
   for(let i=0;i<result.split;i++){
    const {obj,groups}=result.gaps[i];
    obj.geometry.groups=groups;obj.material=splitMaterial
   }
   pauseHiddenGroups();
   // Three uploads instance attributes before an object's onBeforeRender.
   if(typeof B!=='undefined')restoreTrellis=B.trellisView?.(cam,projection);
   renderer.render(scene,cam)
  }finally{
   restoreTrellis?.();
   for(let i=0;i<sleeping.length;i++)sleeping[i].matrixWorldAutoUpdate=true;
   sleeping.length=0;
   staticStage.children=old;
   for(let i=0;i<result.joins;i++){
    const job=result.joined[i],o=job.head;
    o.instanceMatrix=job.oldMatrix;o.geometry=job.oldGeometry;o.count=job.oldCount
   }
   for(let i=0;i<result.split;i++){
    const {obj,original}=result.gaps[i];
    obj.geometry.groups=original;obj.material=solidMat
   }
   for(let i=0;i<trimmed.length;i++){
    const o=trimmed[i];
    if(o.isInstancedMesh){
     const cut=slices[i];
     if(cut){
      o.instanceMatrix=cut.views.base;
      o.geometry.attributes[cut.views.name]=cut.views.tint
     }
     o.count=o.instanceMatrix.count
    }
    else{
     if(slices[i])o.geometry.index=slices[i];
     o.geometry.setDrawRange(0,original[i])
    }
   }
  }
 }
 function bounds(o){return records?.[o.userData.drawIndex]}
 return {prepare,filter,draw,bounds}
})();
