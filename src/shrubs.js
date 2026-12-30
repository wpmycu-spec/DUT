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

function shrubPaletteGL(){return `
// Keep the hedge and the individual shoots in the same colour family.
// The existing red-leaf cultivar above No. 7 stays burgundy even in May.
vec3 shrubPalette(vec3 c,float bedTone,float tip){
 if(uSeason>2.5||uIndoor>.5)return leafPalette(c,bedTone);
 float red=smoothstep(.027,.128,c.r-c.g);
 tip=clamp(tip,.0,1.);
 if(uSeason<.5){
  vec3 flush=mix(vec3(.523,.682,.323),vec3(.768,.369,.268),red);
  c=mix(c,flush,tip*(.331+.237*bedTone));
 }else if(uSeason<1.5){
  vec3 shade=c*vec3(.729,.926,.922)+vec3(.0,.018,.034);
  c=mix(shade,c*vec3(.999,1.102,.928)+vec3(.043,.047,.011),tip);
 }else{
  // The exposed tips turn first. Preserve green runs between copper,
  // red-leaved and honey-coloured patches on the same street.
  float turn=smoothstep(.316,.758,bedTone+.227*tip+.247*red);
  vec3 rust=mix(vec3(.736,.497,.158),vec3(.623,.183,.099),max(red,smoothstep(.531,.813,bedTone)));
  c=mix(c,rust,turn*(.216+.691*tip));
 }
 return mix(c,vec3(dot(c,vec3(.213,.715,.072))),.091);
}
`}

// Small shoots at the silhouettes of clipped boxwood. Reuse the existing
// ellipsoids and rounded shrub templates as anchors. A single buffer covers
// only the nearest crowns, without changing seeds or collision footprints.
const hedgeTips=(()=>{
 const cells=new Map(),hydrangeas=new WeakSet(),step=16,maxCount=108,flowerReach=3.65;
 let pool=null,headShape=null;
 function index(x,z,batch,anchor){
  const key=floor(x/step)*10000+floor(z/step);
  let entry=cells.get(key);
  if(!entry){entry=[];cells.set(key,entry)}
  entry.push(batch,anchor)
 }
 // The hand-cut ginkgo avenue hedges use five continuous faces, not
 // ellipsoids. Bury a low crown between each pair of surveyed shoulders.
 // Use the lower top so leaves recede into the slope as detail falls away.
 function clipped(frame,left,right){
  if(tinyDevice)return;
  const [x,z]=frame.pt((left[0][0]+right[0][0])*.5,0);
  const y=frame.y+min(left[2][1],right[2][1])-.193;
  const rx=(right[0][0]-left[0][0])*.45;
  const rz=.923*min(-left[1][2],-right[1][2],left[4][2],right[4][2]);
  index(x,z,null,{x,y,z,rx,rz,yaw:frame.a})
 }
 function record(batch,mophead=false){
  if(tinyDevice)return;
  if(mophead){hydrangeas.add(batch);headShape=batch.geometry}
  const a=batch.instanceMatrix.array,c=batch.geometry.attributes.finish.array;
  const col=batch.instanceMatrix.itemSize/4;
  for(let i=0;i<batch.count;i++){
   const head=mophead&&c[i*4+3]===MM.hydrangea;
   if(!head&&c[i*4+3]!==MM.leaf)continue;
   const k=4*col*i,p=k+3*col,x=a[p],z=a[p+2],height=a[k+col+1];
   if(x>3400||height<(head?.095:.119)||height>1.046)continue;
   const radius=hypot(a[k],a[k+2]);
   if(radius<(head?.103:mophead?.31:.23)||radius>1.63)continue;
   const depth=hypot(a[k+2*col],a[k+2*col+2]);
   if(depth<.001)continue;
   if(!mophead&&depth>.21&&depth<2.4&&a[p+1]-height-terrain(x,z)<.28)
    groundShade(x,z,1.42*radius,1.42*depth,atan2(-a[k+2],a[k]),.64);
   index(x,z,batch,i)
  }
 }
 function create(){
  const r=randomSeed(648912),base=[],delta=[],normal=[],uv=[],bud=[],idx=[];
  // All flower heads use the same indexed near mesh. Measure the root
  // of each floret against that exact surface once, before applying any
  // instance's yaw or non-uniform scale.
  function seat(dir,axis,j){
   if(!headShape?.index)return .94;
   const ray=new T.Ray(V3(),dir.clone().addScaledVector(axis,j*.168).normalize());
   const a=V3(),b=V3(),c=V3(),hit=V3();
   const idx=headShape.index.array,p=headShape.attributes.position;
   for(let i=0;i<idx.length;i+=3){
    a.fromBufferAttribute(p,idx[i]);
    b.fromBufferAttribute(p,idx[i+1]);
    c.fromBufferAttribute(p,idx[i+2]);
    if(ray.intersectTriangle(a,b,c,false,hit))return hit.length()
   }
   return .94
  }
  // Opposite pairs of leaves, each folded along its rib. The blades
  // share a buried root, so even a small crown cannot expose a cut stem.
  for(let i=0;i<22;i++){
   const phi=i*2.39996+.48*r(),height=-.4+1.4*(i+r())/22,span=sqrt(1-height*height);
   const dir=V3(cos(phi)*span,height,sin(phi)*span);
   const axis=V3(-sin(phi),0,cos(phi)),up=axis.clone().cross(dir);
   const extension=.061+.031*r(),collar=.936+.041*r(),bloom=i>8&&i%3===1?i:0;
   for(let j=-1;j<=1;j+=2){
    const tilt=.39*(r()-.5),length=extension*(.85+r()*.29);
    const end=dir.clone().multiplyScalar(.57+.31*r()).addScaledVector(axis,j*.786+tilt).addScaledVector(up,.31+r()*.42).normalize();
    const side=axis.clone().addScaledVector(up,j*.43).cross(end).normalize();
    const norm=end.clone().cross(side).normalize();
    if(norm.dot(dir)<0)norm.negate();
    const k=base.length/3,shade=r(),radius=seat(dir,axis,j);
    for(const [along,across,rib] of [[0,0,0],[.47,-.278,0],[.49,0,1],[.53,.292,0],[1,0,0]]){
     const pos=dir.clone().multiplyScalar(along?collar+.042*along:.796);
     const dv=end.clone().multiplyScalar(length*along).addScaledVector(side,length*across);
     dv.addScaledVector(dir,length*(.094*rib+.112*abs(across)));
     // Both members of the pair can carry a full four-lobed floret.
     // Sign selects the member, integer part selects one of the five
     // corners, fraction stores the distance to the flower head.
     delta.push(...dv.toArray(),j*(1+base.length/3-k+.5*radius));
     base.push(...pos.toArray());
     normal.push(...norm.clone().addScaledVector(side,.949*across).normalize().toArray());
     uv.push(along,.842*shade+.158*rib);
     // Four shoots can open on a hedge. On the much smaller hydrangea
     // heads all 22 pairs form cupped florets with the same eight facets.
     // XYZ are half-millimetre offsets. W selects early hedge blossoms.
     if(along){
      const lip=axis.clone().multiplyScalar((along-.5)*.076).addScaledVector(up,across*.131);
      if(j<0)lip.applyAxisAngle(dir,PI*.25);
      lip.addScaledVector(dir,.038-.026*rib+.007*j);
      bud.push(round(2000*lip.x),round(2000*lip.y),round(2000*lip.z),bloom)
     }else bud.push(0,0,0,bloom)
    }
    idx.push(k,k+1,k+2,k+1,k+4,k+2,k+2,k+4,k+3,k,k+2,k+3)
   }
  }
  const g=new T.InstancedBufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(base,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
  g.setAttribute('blade',new T.Float32BufferAttribute(delta,4));
  g.setAttribute('bud',new T.Int8BufferAttribute(bud,4));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.instanceCount=0;
  const reach={value:0};
  const attributes=['origin','sizeSeed','coat'].map(key=>{
   const buf=new T.InstancedBufferAttribute(new Float32Array(maxCount*4),4);
   buf.setUsage(T.DynamicDrawUsage);g.setAttribute(key,buf);return buf;
  });
  const mat=makeShader(`
    uniform float uSeason,uHedgeReach;
    attribute vec4 blade;
    attribute vec4 origin,sizeSeed,coat,bud;
    varying vec3 vP,vN;
    varying vec4 vC;varying vec2 floret;
    vec3 turnHedge(vec3 v,float a){
     float c=cos(a),s=sin(a);
     return vec3(c*v.x+s*v.z,v.y,c*v.z-s*v.x);
    }
    void main(){
     vec3 root=turnHedge(position,sizeSeed.w)*sizeSeed.xyz;
     vec3 limb=turnHedge(blade.xyz,sizeSeed.w);
     vec3 n=turnHedge(normal,sizeSeed.w);
     float tip=uv.x*uv.x;
     vC=vec4(coat.rgb*(.759+.463*uv.y+.278*uv.x)+uv.x*vec3(.056,.067,.015),.673*uv.x+.327*uv.y);
     // Withdraw the shoots into the shrub continuously. The last metre
     // of the search circle is reserved for refreshing the CPU candidate list.
     float d=distance(cameraPosition,origin.xyz);
     // The fourth coat component distinguishes ordinary shrubs (0),
     // hydrangea foliage (1) and the much smaller flower heads (2).
     bool head=coat.a>1.5;
     float reach=head?min(uHedgeReach,${flowerReach}):uHedgeReach;
     float detail=1.-smoothstep((head?.72:.61)*reach,reach,d);
     floret=vec2(3.);
     if(head){
      // Fold each pair over the curved flower head rather than pushing
      // two thin diamonds out along the same radial line.
      vec3 ray=normalize(position);
      vec3 side=normalize(vec3(-ray.z,0.,ray.x));
      vec3 d=normalize(ray+side*(.168*sign(blade.w)));
      vec3 across=normalize(cross(d,side));
      vec3 tangent=cross(across,d);
      float v=floor(abs(blade.w));
      floret=v<1.5?vec2(-1.,-1.):v<2.5?vec2(-1.,1.):
              v<3.5?vec2(0.):v<4.5?vec2(1.,-1.):vec2(1.);
      float petal=abs(floret.x);
      float open=uSeason<.5?.016:uSeason<1.5?.023:.019;
      root=d*sizeSeed.xyz*(2.*fract(abs(blade.w)));
      vec3 lip=tangent*floret.x+across*floret.y;
      limb=lip*open+d*(-.00074+.009*petal);
      n=normalize(d-lip*.224);
      vec3 colour=uSeason<.5?vec3(.633,.732,.416):uSeason<1.5?
       mix(coat.rgb,vec3(.969,.947,.998),.124+.233*uv.y):vec3(.768,.621,.425);
      vC=vec4(colour*(.824+.237*uv.y),-1.);
     }else if(uSeason<.5){
      // Keep the darker, blue-green hydrangea leaves vegetative. The
      // flowering heads on those beds have their own placement and tint.
      if(bud.w>0.&&coat.a<.5&&coat.g>=coat.r&&fract(sizeSeed.w*.649+bud.w*.197)>.374){
       limb=turnHedge(bud.xyz*.0005,sizeSeed.w);
       n=normalize(root)-limb*12.;
       vec3 cup=mix(coat.rgb,vec3(.688,.429,.127),smoothstep(.0,.37,uv.x));
       vC=vec4(mix(cup,vec3(.873,.802,.617),smoothstep(.014,.059,length(limb)))*(.781+.223*uv.y),-1.);
      }else{
       limb.xz*=.857;
       limb.y+=uv.x*(.022+.021*uv.y);
       n.y+=.126;
      }
     }else if(uSeason<1.5){
      // Long summer shoots are broad at the shoulder and sag at the tip.
      limb.xz*=1.103;
      limb.y+=uv.x*.039-tip*.055;
      n.y-=.12*tip;
     }else if(uSeason<2.5){
      limb.y+=uv.x*.03-tip*(.056+.021*uv.y);
      limb.xz*=1.-.154*tip;
      n.y-=.41*tip;
     }else{
      // On a snow-covered hedge the leading leaves bend down under
      // their load. Shorter shoots at the sides keep their olive backs.
      float cap=smoothstep(.03,.72,root.y/sizeSeed.y);
      root.y*=1.-.105*cap;
      limb.y+=tip*(.022*uv.y-.049*cap);
      limb.xz*=1.+.15*cap;
     }
     vec3 pos=root*(.79+.21*detail)+limb*detail;
     vP=origin.xyz+turnHedge(pos,origin.w);
     // Squat hedges need the inverse scale so the top faces the sky.
     vec3 outward=normalize(root/(sizeSeed.xyz*sizeSeed.xyz));
     vN=turnHedge(normalize(n*.71+outward*.891),origin.w);
     gl_Position=campusClip(vP);
    }`,sharedGL+shrubPaletteGL()+`
    varying vec3 vP,vN;
    varying vec4 vC;varying vec2 floret;
    void main(){
     vec3 n=normalize(vN);
     vec3 base=vC.w<0.?vC.rgb:shrubPalette(vC.rgb,no(vP.xz*.137),vC.w);
     if(floret.x<1.5){
      vec2 q=abs(floret);
      float d=length(vec2(max(q.x,q.y)-.434,1.166*min(q.x,q.y)));
      if(d>.454)discard;
      float lip=smoothstep(.276,.454,d);
      float gold=1.-smoothstep(.082,.191,length(q));
      base=mix(base+.116*lip,vec3(.959,.813,.477),gold);
     }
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
     if(uSeason<2.5&&vC.w>=0.)c+=base*(.094+.15*max(0.,dot(n,-uSun)))*(1.-uNight);
     if(uNight>.01)c+=pavementLight(vP,1.)*base*.48;
     gl_FragColor=vec4(air(c,vP),1.);
    }`,{uniforms:{...uniforms,uHedgeReach:reach}});
  const mesh=new T.Mesh(g,mat);
  mesh.name='近处冬青嫩枝';mesh.frustumCulled=false;mesh.visible=false;
  mesh.matrixAutoUpdate=false;scene.add(mesh);
  return {g,mesh,attributes,reach,r:0,x:Infinity,z:Infinity,px:Infinity,pz:Infinity}
 }
 function replenish(data,x,z,r,winter){
  data.x=x;data.z=z;data.r=r;data.winter=winter;
  const list=[],limit=quality===2?maxCount:56;
  for(let u=floor((x-r)/step);u<=floor((x+r)/step);u++)for(let v=floor((z-r)/step);v<=floor((z+r)/step);v++){
   const items=cells.get(u*10000+v);if(!items)continue;
   for(let j=0;j<items.length;j+=2){
    const batch=items[j],i=items[j+1];
    if(winter&&(!batch||hydrangeas.has(batch)))continue;
    const mat=batch?.instanceMatrix,k=mat&&(i+.75)*mat.itemSize;
    const d=mat?dist2(x,z,mat.array[k],mat.array[k+2]):dist2(x,z,i.x,i.z);
    if(d>=r*r)continue;
    const head=batch&&batch.geometry.attributes.finish.array[i*4+3]===MM.hydrangea;
    if(head&&d>(flowerReach+1.1)**2)continue;
    list.push({batch,i,d,head})
   }
  }
  if(list.length>limit)list.sort((a,b)=>a.d-b.d);
  data.target=max(1.,(list.length>limit?sqrt(list[limit].d):r)-1.1);
  const [origin,sizeSeed,coat]=data.attributes;
  let count=0;
  for(let j=0;j<min(limit,list.length);j++){
   const {batch,i,head}=list[j];
   if(!batch){
    origin.setXYZW(count,i.x,i.y,i.z,i.yaw);
    sizeSeed.setXYZW(count,i.rx,.193,i.rz,(i.x*3.759+i.z*17.345)%TAU);
    coat.setXYZW(count,.354,.446,.214,0);
    count++;continue
   }
   const a=batch.instanceMatrix.array,c=batch.geometry.attributes.finish.array;
   const col=batch.instanceMatrix.itemSize/4,k=i*4*col,p=k+3*col;
   const x0=a[p],z0=a[p+2],rx=hypot(a[k],a[k+2]),rz=hypot(a[k+2*col],a[k+2*col+2]);
   const seed=(x0*3.759+z0*17.345)%TAU;
   origin.setXYZW(count,x0,a[p+1],z0,atan2(-a[k+2],a[k]));
   sizeSeed.setXYZW(count,rx,a[k+col+1],rz,seed);
   coat.setXYZW(count,c[i*4]/255,c[i*4+1]/255,c[i*4+2]/255,head?2:+hydrangeas.has(batch));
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
  const winter=uniforms.uSeason?.value===3;
  const r=quality===2?13:winter?9:11;
  const a=pool||(pool=create());
  const changed=a.r!==r||a.winter!==winter;
  if(changed||dist2(p.x,p.z,a.x,a.z)>1.)replenish(a,p.x,p.z,r,winter);
  // The nearest 56/108 plants can change every metre. Move the shared
  // retreat distance at walking speed instead of popping a whole hedge.
  const moved=hypot(p.x-a.px,p.z-a.pz);
  a.px=p.x;a.pz=p.z;
  a.range=changed||moved>1.1?a.target:clamp(a.target,a.range-moved,a.range+moved);
  a.reach.value=mix(.025,a.range,smooth((7.5-elevation)*.4));
  a.mesh.visible=!!a.g.instanceCount
 }
 return {record,clipped,hide,update}
})();
