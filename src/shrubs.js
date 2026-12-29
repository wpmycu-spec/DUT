// Reuse the empty fourth channel of the tiled grain map. Opposite pairs of
// oval leaves overlap along each short stem. Dark rims, a sunward half and
// a midrib are baked once, then filtered by the ordinary grain mip chain.
// Pixel stamps avoid a new canvas allocation or a retained texture.
function fillHedgeMask(bytes,n){
 const rand=randomSeed(705433),wrap=n-1,shapes=[];
 for(let i=0;i<24;i++){
  const a=TAU*i/24,c=cos(a),s=sin(a);
  for(let j=0;j<3;j++){
   const length=7+j*2.75,width=length*(.398+.035*j);
   const stamp=[];
   for(let y=-13;y<=13;y++)for(let x=-13;x<=13;x++){
    const u=(x*c+y*s)/length,v=(-x*s+y*c)/width;
    // A pointed tip and a wider shoulder. Bake both halves of the
    // folded blade into the same mip chain used on low-end phones.
    const edge=1.-u*u-v*v*(1.+.28*u+.46*u*u);
    if(edge<.01)continue;
    const side=abs(v),ridge=max(0,1-side*width);
    const slope=clamp(v*4,-1,1)*(.76*c-.64*s);
    const veins=max(0,cos((u-.59*side-.15*side*side)*18))*(1-ridge);
    const value=.675+(.419+.065*veins)*sqrt(edge)+.191*ridge+.223*slope+.068*u-.059*side;
    stamp.push(x,y,value)
   }
   shapes.push(stamp)
  }
 }
 function leaf(x,y,a,light){
  const shape=shapes[((round(a*24/TAU)%24+24)%24)*3+floor(rand()*3)];
  const cx=round(x),cy=round(y);
  for(let j=0;j<shape.length;j+=3){
   const sx=cx+shape[j],sy=cy+shape[j+1];
   const k=((sy&wrap)*n+(sx&wrap))*4+3;
   const under=(((sy+2)&wrap)*n+((sx-1)&wrap))*4+3;
   bytes[under]=max(36,bytes[under]*.675);
   bytes[k]=min(249,light*shape[j+2])
  }
 }
 for(let i=0;i<610;i++){
  let x=rand()*n,y=rand()*n;
  const a=rand()*TAU,level=87+rand()*58+i*.053;
  for(let j=0;j<3;j++){
   for(let k=-1;k<=1;k+=2){
    const dir=a+k*(.83+.69*rand());
    leaf(x+cos(dir)*8,y+sin(dir)*8,dir,level+rand()*30)
   }
   x+=cos(a)*11;y+=sin(a)*11
  }
  leaf(x,y,a,level+19)
 }
}

// Small shoots at the silhouettes of clipped boxwood. Reuse the existing
// ellipsoids and rounded shrub templates as anchors. A single buffer covers
// only the nearest crowns, without changing seeds or collision footprints.
const hedgeTips=(()=>{
 const cells=new Map(),step=16,maxCount=108;
 let pool=null;
 function record(batch){
  if(tinyDevice)return;
  const a=batch.instanceMatrix.array,c=batch.geometry.attributes.finish.array;
  const col=batch.instanceMatrix.itemSize/4;
  for(let i=0;i<batch.count;i++){
   if(c[i*4+3]!==8)continue;
   const k=4*col*i,p=k+3*col,x=a[p],z=a[p+2],height=a[k+col+1];
   if(x>3400||height<.119||height>1.046)continue;
   const radius=hypot(a[k],a[k+2]);
   if(radius<.23||radius>1.63)continue;
   const depth=hypot(a[k+2*col],a[k+2*col+2]);
   if(depth<.001)continue;
   if(depth>.21&&depth<2.4&&a[p+1]-height-terrain(x,z)<.28)
    groundShade(x,z,1.42*radius,1.42*depth,atan2(-a[k+2],a[k]),.64);
   const tag=floor(x/step)*10000+floor(z/step);
   let entry=cells.get(tag);
   if(!entry){entry=[];cells.set(tag,entry)}
   entry.push(batch,i)
  }
 }
 function create(){
  const r=randomSeed(648912),base=[],delta=[],normal=[],uv=[],idx=[];
  // Opposite pairs of leaves, each folded along its rib. The blades
  // share a buried root, so even a small crown cannot expose a cut stem.
  for(let i=0;i<22;i++){
   const phi=i*2.39996+.48*r(),height=-.4+1.4*(i+r())/22,span=sqrt(1-height*height);
   const dir=V3(cos(phi)*span,height,sin(phi)*span);
   const axis=V3(-sin(phi),0,cos(phi)),up=axis.clone().cross(dir);
   const extension=.061+.031*r(),collar=.936+.041*r();
   for(let j=-1;j<=1;j+=2){
    const tilt=.39*(r()-.5),length=extension*(.85+r()*.29);
    const end=dir.clone().multiplyScalar(.57+.31*r()).addScaledVector(axis,j*.786+tilt).addScaledVector(up,.31+r()*.42).normalize();
    const side=axis.clone().addScaledVector(up,j*.43).cross(end).normalize();
    const norm=end.clone().cross(side).normalize();
    if(norm.dot(dir)<0)norm.negate();
    const k=base.length/3,shade=r();
    for(const [along,across,rib] of [[0,0,0],[.47,-.278,0],[.49,0,1],[.53,.292,0],[1,0,0]]){
     const pos=dir.clone().multiplyScalar(along?collar+.042*along:.796);
     const dv=end.clone().multiplyScalar(length*along).addScaledVector(side,length*across);
     dv.addScaledVector(dir,length*(.094*rib+.112*abs(across)));
     base.push(...pos.toArray());delta.push(...dv.toArray());
     normal.push(...norm.clone().addScaledVector(side,.949*across).normalize().toArray());
     uv.push(along,.842*shade+.158*rib)
    }
    idx.push(k,k+1,k+2,k+1,k+4,k+2,k+2,k+4,k+3,k,k+2,k+3)
   }
  }
  const g=new T.InstancedBufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(base,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
  g.setAttribute('blade',new T.Float32BufferAttribute(delta,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.instanceCount=0;
  const reach={value:0};
  const attributes=['origin','sizeSeed','coat'].map(key=>{
   const size=key==='coat'?3:4;
   const buf=new T.InstancedBufferAttribute(new Float32Array(maxCount*size),size);
   buf.setUsage(T.DynamicDrawUsage);g.setAttribute(key,buf);return buf;
  });
  const mat=makeShader(`
    uniform float uSeason,uHedgeReach;
    attribute vec3 blade,coat;
    attribute vec4 origin,sizeSeed;
    varying vec3 vP,vC,vN;
    vec3 turnHedge(vec3 v,float a){
     float c=cos(a),s=sin(a);
     return vec3(c*v.x+s*v.z,v.y,c*v.z-s*v.x);
    }
    void main(){
     vec3 root=turnHedge(position,sizeSeed.w)*sizeSeed.xyz;
     vec3 limb=turnHedge(blade,sizeSeed.w);
     // Withdraw the shoots into the shrub continuously. The last metre
     // of the search circle is reserved for refreshing the CPU candidate list.
     float d=distance(cameraPosition,origin.xyz);
     float detail=1.-smoothstep(.61*uHedgeReach,uHedgeReach,d);
     // On a snow-covered hedge the leading leaves bend down under
     // their load. Shorter shoots at the sides keep their olive backs.
     if(uSeason>2.5){
      float tip=uv.x*uv.x;
      float cap=smoothstep(.03,.72,root.y/sizeSeed.y);
      root.y*=1.-.105*cap;
      limb.y+=tip*(.022*uv.y-.049*cap);
      limb.xz*=1.+.15*cap;
     }
     vec3 pos=root*(.79+.21*detail)+limb*detail;
     vP=origin.xyz+turnHedge(pos,origin.w);
     vec3 n=turnHedge(normal,sizeSeed.w);
     // Squat hedges need the inverse scale so the top faces the sky.
     vec3 outward=normalize(root/(sizeSeed.xyz*sizeSeed.xyz));
     vN=turnHedge(normalize(n*.71+outward*.891),origin.w);
     vC=coat*(.759+.463*uv.y+.278*uv.x)+uv.x*vec3(.056,.067,.015);
     gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
    }`,sharedGL+`
    varying vec3 vP,vC,vN;
    void main(){
     vec3 n=normalize(vN);
     vec3 base=leafPalette(vC,no(vP.xz*.137));
     if(uSeason>2.5){
      // Match snow on the underlying clipped hedge. Snow sits on the
      // upward leaves. Below the cap a few dark tips remain exposed.
      vec2 cut=vec2(.79*vP.x+.615*vP.z,vP.y-.513*vP.x+.657*vP.z);
      vec4 bed=texture2D(uGrain,cut*.0249)-.5;
      float tip=texture2D(uGrain,cut*.581).a-.496;
      float cap=smoothstep(.168,.652,n.y+.329*bed.r+.185*bed.g+.244*tip);
      base=mix(base*(.924+.217*tip),vec3(.918,.953,.988)*(.997+.119*bed.b),.96*cap);
      n=normalize(n+vec3(.23*bed.x,.248*cap,.22*bed.y));
     }
     float light=directShadow(vP,n);
     vec3 c=illuminate(base,n,vP,light,1.);
     if(uSeason<2.5)c+=base*(.094+.15*max(0.,dot(n,-uSun)))*(1.-uNight);
     if(uNight>.01)c+=pavementLight(vP,1.)*base*.48;
     gl_FragColor=vec4(air(c,vP),1.);
    }`,{uniforms:{...uniforms,uHedgeReach:reach}});
  const mesh=new T.Mesh(g,mat);
  mesh.name='近处冬青嫩枝';mesh.frustumCulled=false;mesh.visible=false;
  mesh.matrixAutoUpdate=false;scene.add(mesh);
  return {g,mesh,attributes,reach,r:0,x:Infinity,z:Infinity,px:Infinity,pz:Infinity}
 }
 function replenish(data,x,z,r){
  data.x=x;data.z=z;data.r=r;
  const list=[],limit=quality===2?maxCount:56;
  for(let u=floor((x-r)/step);u<=floor((x+r)/step);u++)for(let v=floor((z-r)/step);v<=floor((z+r)/step);v++){
   const items=cells.get(u*10000+v);if(!items)continue;
   for(let j=0;j<items.length;j+=2){
    const batch=items[j],i=items[j+1],mat=batch.instanceMatrix,k=(i+.75)*mat.itemSize;
    const d=dist2(x,z,mat.array[k],mat.array[k+2]);
    if(d<r*r)list.push({batch,i,d})
   }
  }
  if(list.length>limit)list.sort((a,b)=>a.d-b.d);
  data.target=max(1.,(list.length>limit?sqrt(list[limit].d):r)-1.1);
  const [origin,sizeSeed,coat]=data.attributes;
  let count=0;
  for(let j=0;j<min(limit,list.length);j++){
   const {batch,i}=list[j];
   const a=batch.instanceMatrix.array,c=batch.geometry.attributes.finish.array;
   const col=batch.instanceMatrix.itemSize/4,k=i*4*col,p=k+3*col;
   const x0=a[p],z0=a[p+2],rx=hypot(a[k],a[k+2]),rz=hypot(a[k+2*col],a[k+2*col+2]);
   const seed=(x0*3.759+z0*17.345)%TAU;
   origin.setXYZW(count,x0,a[p+1],z0,atan2(-a[k+2],a[k]));
   sizeSeed.setXYZW(count,rx,a[k+col+1],rz,seed);
   coat.setXYZ(count,c[i*4]/255,c[i*4+1]/255,c[i*4+2]/255);
   count++
  }
  for(const buf of data.attributes){
   buf.clearUpdateRanges?.();
   if(count)buf.addUpdateRange?.(0,count*buf.itemSize);
   buf.needsUpdate=true
  }
  data.g.instanceCount=count
 }
 function hide(){if(pool)pool.mesh.visible=false}
 function update(p){
  if(!quality||!visualOptions.meadows||visualOptions.conserve||indoor||!cells.size)return;
  const elevation=p.y-terrain(p.x,p.z);
  if(elevation>=7.5)return;
  const r=quality===2?13:9;
  const a=pool||(pool=create());
  const changed=a.r!==r;
  if(changed||dist2(p.x,p.z,a.x,a.z)>1.)replenish(a,p.x,p.z,r);
  // The nearest 56/108 plants can change every metre. Move the shared
  // retreat distance at walking speed instead of popping a whole hedge.
  const moved=hypot(p.x-a.px,p.z-a.pz);
  a.px=p.x;a.pz=p.z;
  a.range=changed||moved>1.1?a.target:clamp(a.target,a.range-moved,a.range+moved);
  a.reach.value=mix(.025,a.range,smooth((7.5-elevation)*.4));
  a.mesh.visible=!!a.g.instanceCount
 }
 return {record,hide,update}
})();
