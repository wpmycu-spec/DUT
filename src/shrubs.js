// Reuse the empty fourth channel of the tiled grain map. Opposite pairs of
// oval leaves overlap along each short stem. Dark rims, a sunward half and
// a midrib are baked once, then filtered by the ordinary grain mip chain.
// Pixel stamps avoid a new canvas allocation or a retained texture.
function hedgeLeafStamps(){
 const shapes=[];
 for(let i=0;i<24;i++){
  const a=TAU*i/24,c=cos(a),s=sin(a);
  for(let j=0;j<3;j++){
   const length=8+j*2.19,width=length*(.508+.038*j);
   const stamp=[];
   for(let y=-13;y<=13;y++)for(let x=-13;x<=13;x++){
    const u=(x*c+y*s)/length,v=(-x*s+y*c)/width+(j-1)*.19*u*u;
    // The rib bends towards the tip. Opposite veins break the flat
    // highlight on the higher half without a separate normal map.
    const edge=1.-u*u-v*v*(1.-.236*u+.961*u*u);
    if(edge<.01)continue;
    const side=abs(v),ridge=max(0,1-side*width);
    const slope=clamp(v*5,-1,1)*(.71*c-.61*s);
    const veins=max(0,cos((u-.39*side-.316*side*side)*20))*(1-ridge);
    const value=.736+(.293+.077*veins)*sqrt(edge)+.167*ridge+.19*slope+.128*u-.044*side;
    stamp.push(x,y,value)
   }
   shapes.push(stamp)
  }
 }
 return shapes
}
function fillHedgeMask(bytes,n){
 const rand=randomSeed(705433),wrap=n-1,empty=bytes[3],shapes=hedgeLeafStamps();
 function leaf(x,y,a,light){
  const shape=shapes[((round(a*24/TAU)%24+24)%24)*3+floor(rand()*3)];
  const cx=round(x),cy=round(y);
  for(let j=0;j<shape.length;j+=3){
   const sx=cx+shape[j],sy=cy+shape[j+1];
   const k=((sy&wrap)*n+(sx&wrap))*4+3;
   const under=(((sy+2)&wrap)*n+((sx-1)&wrap))*4+3;
   bytes[under]=max(37,bytes[under]*.641);
   bytes[k]=min(249,light*shape[j+2])
  }
 }
 for(let i=0;i<523;i++){
  let x=rand()*n,y=rand()*n;
  // Look for a bare patch before layering a second stem on top.
  // Only move this cluster. The seed, stamp count and mip chain stay fixed.
  for(let j=0;j<5&&bytes[(floor(y)*n+floor(x))*4+3]!==empty;j++){
   x=(x+.317*n)%n;y=(y+.473*n)%n
  }
  const a=rand()*TAU,level=78+rand()*68+i*.061;
  for(let j=0;j<3;j++){
   for(let k=-1;k<=1;k+=2){
    const dir=a+k*(.63+.58*rand());
    leaf(x+cos(dir)*9,y+sin(dir)*9,dir,level+rand()*30)
   }
   x+=cos(a)*13;y+=sin(a)*13
  }
  leaf(x,y,a,level+19)
 }
}

// Two opposite sprays inside the four sloping faces of a folded shoot.
// Keep cutouts and leaf light in one byte. The small mip chain (43 KiB)
// is only created for the nearby detail pool, never in economy mode.
function hedgeSprays(){
 const bytes=new Uint8Array(256*128),shapes=hedgeLeafStamps(),rand=randomSeed(54102);
 // Fit the whole leaf in the diamond rather than shearing the outer
 // tips along its four straight boundaries. The diagonal extrema are
 // shared by every use of a stamp across the two cutouts.
 const margins=shapes.map(shape=>{
  let xl=0,xr=0,yl=0,yr=0;
  for(let j=0;j<shape.length;j+=3){
   const x=shape[j]+shape[j+1],y=shape[j]-shape[j+1];
   xl=min(xl,x);xr=max(xr,x);yl=min(yl,y);yr=max(yr,y)
  }
  return [68-xl,188-xr,-60-yl,60-yr]
 });
 for(let row=0;row<2;row++){
  function ink(x,y,value){
   if(abs(x-64)+abs(y-64)>61)return;
   bytes[y*256+x+row*128]=min(255,round(value))
  }
  function stem(x,y,u,v){
   const length=Math.ceil(hypot(u-x,v-y));
   for(let i=0;i<=length;i++){
    const a=round(mix(x,u,i/length)),b=round(mix(y,v,i/length));
    ink(a,b,129);ink(a-1,b,98);
   }
  }
  function leaf(x,y,a,tone){
   const size=floor(rand()*3),id=((round(a*24/TAU)+24)%24)*3+size;
   const shape=shapes[id],m=margins[id],r=6+2.13*size;
   const cx=x+r*cos(a),cy=y+r*sin(a);
   const along=clamp(cx+cy,m[0],m[1]),across=clamp(cx-cy,m[2],m[3]);
   const u=round((along+across)*.5),v=round((along-across)*.5);
   for(let i=shape.length-3;i>=0;i-=3){
    const px=u+shape[i],py=v+shape[i+1];
    // A thin contact shadow separates neighbouring blades, even when
    // the twig is viewed directly from above.
    const k=(py-1)*256+px+row*128;
    if(bytes[k])bytes[k]=max(87,bytes[k]*.743);
    ink(px,py,tone*shape[i+2])
   }
  }
  const drift=row?7:-5;
  stem(64,4,64+drift,99);
  for(let j=0;j<6;j++)for(const sign of [-1,1]){
   const h=18+j*14+4*rand()+sign*(row?3.1:1.6),x=64+drift*(h-4)/95;
   const spread=sin(.584*j+.116);
   const a=PI*.5-sign*((row?.411:.639)+.323*rand()+.532*spread);
   const r=6+spread*((row?19:25)+rand()*6),u=x+r*cos(a),v=h+r*sin(a);
   stem(x,h,u,v);
   const light=125+35*rand()+h*.277;
   if(j>0&&j<5){
    leaf(mix(x,u,.479),mix(h,v,.479),a+.826*sign,light*.893);
    leaf(mix(x,u,.752),mix(h,v,.752),a-.617*sign,light*.902);
   }
   leaf(u,v,a+(row?.19:.363)*sign,light*1.129);
   leaf(x,h,a+.063,light)
  }
  leaf(64+drift,98,PI*.5+.035*drift,191)
 }
 return packedMask(bytes,256,128,1)
}

function hydrangeaGL(){return `
// Keep the close petals and their underlying head in the same autumn tint.
vec3 driedHydrangea(vec3 petal){
 float rose=smoothstep(-.109,.233,petal.r-.43*petal.g-.57*petal.b);
 return mix(vec3(.652,.531,.347),vec3(.758,.474,.433),rose);
}
`}
function shrubPaletteGL(){return `
// Keep the hedge and the individual shoots in the same colour family.
// The existing red-leaf cultivar above No. 7 stays burgundy even in May.
vec3 shrubPalette(vec3 c,float bedTone,float tip){
 if(uGrowth.w>=1.||uIndoor>.5)return leafPalette(c,bedTone);
 vec3 colour=vec3(0.);
 float red=smoothstep(.027,.128,c.r-c.g);
 tip=clamp(tip,.0,1.);
 if(uGrowth.x>0.){
  vec3 flush=mix(vec3(.593,.744,.353),vec3(.781,.417,.326),red);
  colour+=uGrowth.x*mix(c*vec3(.912,1.,1.148),flush,tip*(.32+.26*bedTone));
 }
 if(uGrowth.y>0.){
  vec3 shade=c*vec3(.664,.874,1.017)+vec3(.0,.018,.067);
  colour+=uGrowth.y*mix(shade,c*vec3(.977,1.108,.975)+vec3(.035,.054,.024),tip);
 }
 if(uGrowth.z>0.){
  // A single bed ripens from the outside in. Keep the cool growth
  // under the new shoots, even when the tips have turned amber.
  float turn=smoothstep(.371,.821,bedTone+.274*tip+.229*red);
  vec3 bronze=mix(vec3(.846,.63,.176),vec3(.746,.283,.173),
                  max(red,smoothstep(.614,.947,bedTone)));
  colour+=uGrowth.z*mix(c*vec3(.756,.904,1.156),bronze,turn*smoothstep(.077,.863,tip)*.928);
 }
 colour=mix(colour,vec3(dot(colour,vec3(.213,.715,.072))),.064);
 if(uGrowth.w>0.){
  vec3 bare=mix(c,vec3(.409,.424,.331),.42);
  colour+=uGrowth.w*mix(bare,vec3(dot(bare,vec3(.213,.715,.072))),.091);
 }
 return colour;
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
  // Leave room for the longest summer spray beside the kerb.
  const rz=.837*min(-left[1][2],-right[1][2],left[4][2],right[4][2]);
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
    groundShade(x,z,1.852*radius,1.852*depth,atan2(-a[k+2],a[k]),.824);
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
   const phi=i*2.39996+.393*r(),height=-.337+1.337*(i+r())/22,span=sqrt(1-height*height);
   const dir=V3(cos(phi)*span,height,sin(phi)*span);
   const axis=V3(-sin(phi),0,cos(phi)),up=axis.clone().cross(dir);
   const extension=.092+.042*r(),collar=.947+.059*r(),bloom=i>8&&i%3===1?i:0;
   for(let j=-1;j<=1;j+=2){
    const tilt=.39*(r()-.5),length=extension*(.85+r()*.29);
    const end=dir.clone().multiplyScalar(.196+.205*r()).addScaledVector(axis,j*.786+tilt).addScaledVector(up,.31+r()*.42).normalize();
    const side=dir.clone().cross(end).normalize();
    const norm=end.clone().cross(side).normalize();
    if(norm.dot(dir)<0)norm.negate();
    const k=base.length/3,shade=r(),radius=seat(dir,axis,j);
    for(const [along,across,rib] of [[0,0,0],[.47,-.278,0],[.49,0,1],[.53,.292,0],[1,0,0]]){
     const pos=dir.clone().multiplyScalar(along?collar+.041*along:.796);
     const dv=end.clone().multiplyScalar(length*along).addScaledVector(side,length*across*1.879);
     dv.addScaledVector(dir,length*(.076*rib-.064*abs(across)));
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
  const soft=typeof renderer!=='undefined'&&!!renderer.getContext?.()?.getContextAttributes?.()?.antialias;
  const mat=makeShader(hydrangeaGL()+`
    uniform float uSeason,uSeasonTurn,uHedgeReach,uTime;uniform vec4 uGrowth;
    attribute vec4 blade;
    attribute vec4 origin,sizeSeed,coat,bud;
    varying vec3 vP,vN;
    varying vec4 vC;varying vec3 floret;
    vec3 turnHedge(vec3 v,vec2 a){
     return vec3(a.x*v.x+a.y*v.z,v.y,a.x*v.z-a.y*v.x);
    }
    void main(){
     // Withdraw the shoots into the shrub continuously. The last metre
     // of the search circle is reserved for refreshing the CPU candidate list.
     float d=distance(cameraPosition,origin.xyz);
     // The fourth coat component distinguishes ordinary shrubs (0),
     // hydrangea foliage (1) and the much smaller flower heads (2).
     bool head=coat.a>1.5;
     float reach=head?min(uHedgeReach,${flowerReach}):uHedgeReach;
     float detail=(1.-uSeasonTurn)*(1.-smoothstep((head?.72:.61)*reach,reach,d));
     // All vertices of a crown retire together. Skip the rotations,
     // wind and lighting varyings when every triangle is below the hull.
     if(detail<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
     vec3 root,limb,n;
     float spread=0.,tip=uv.x*uv.x;
     float corner=floor(abs(blade.w));
     float seed=fract(sizeSeed.w*2.87+(uv.y-(corner==3.?.158:0.))*.73);
     floret=vec3(3.+(corner==2.?-.5:corner==4.?.5:0.),uv.x,seed);
     if(head){
      // Fold each pair over the curved flower head rather than pushing
      // two thin diamonds out along the same radial line.
      vec3 ray=normalize(position);
      vec3 side=normalize(vec3(-ray.z,0.,ray.x));
      vec3 d=normalize(ray+side*(.168*sign(blade.w)));
      vec3 across=normalize(cross(d,side));
      vec3 tangent=cross(across,d);
      floret.xy=corner<1.5?vec2(-1.,-1.):corner<2.5?vec2(-1.,1.):
              corner<3.5?vec2(0.):corner<4.5?vec2(1.,-1.):vec2(1.);
      float petal=abs(floret.x);
      float open=dot(uGrowth.xyz,vec3(.016,.023,.019));
      root=d*sizeSeed.xyz*(2.*fract(abs(blade.w)));
      // Give each sepal cross its own turn and degree of opening.
      // Its raycast centre stays fixed against the measured head.
      vec2 rim=floret.xy+.84*(seed-.5)*vec2(-floret.y,floret.x);
      vec3 lip=tangent*rim.x+across*rim.y;
      limb=lip*open*(.843+.241*seed)+d*(-.00074+(.0067+.0043*seed)*petal);
      n=normalize(d-lip*(.177+.081*seed));
      vec3 colour=uGrowth.x*vec3(.633,.732,.416)
       +uGrowth.y*mix(coat.rgb,vec3(.969,.947,.998),.124+.233*uv.y)
       +uGrowth.z*driedHydrangea(coat.rgb)+uGrowth.w*vec3(.337,.334,.246);
      vC=vec4(colour*(.824+.149*uv.y+.088*seed),-1.);
     }else{
      // Split leaf pairs around the crown, keeping the two halves
      // of the early hedge buds together. Share the rotation.
      float angle=sizeSeed.w+((uSeason<.5&&bud.w>0.)?0.:sign(blade.w)*.745);
      vec2 spin=vec2(cos(angle),sin(angle));
      root=turnHedge(position,spin)*sizeSeed.xyz;
      limb=turnHedge(blade.xyz,spin);
      n=turnHedge(normal,spin);
      float exposure=.211+.261*position.y+.167*uv.y+.192*uv.x;
      vC=vec4(coat.rgb*(.703+.271*uv.y+.213*uv.x)+uv.x*vec3(.018,.023,.011),exposure);
      spread=smoothstep(.2,.493,min(sizeSeed.y,min(sizeSeed.x,sizeSeed.z)));
      if(uSeason<2.5)limb*=(1.+2.237*spread)*(.927+.146*seed);
      if(uSeason<.5){
       // Keep the darker, blue-green hydrangea leaves vegetative. The
       // flowering heads on those beds have their own placement and tint.
       if(bud.w>0.&&coat.a<.5&&coat.g>=coat.r&&fract(sizeSeed.w*.649+bud.w*.197)>.374){
        limb=turnHedge(bud.xyz*.0005,spin);
        floret.y+=2.;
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
       limb.y+=uv.x*.036-tip*(.039+.027*uv.y);
       limb.xz*=1.-.105*tip;
       n.y-=.259*tip;
      }else{
       // On a snow-covered hedge the leading leaves bend down under
       // their load. Shorter shoots at the sides keep their olive backs.
       float cap=smoothstep(.03,.72,root.y/sizeSeed.y);
       root.y*=1.-.105*cap;
       limb.y+=tip*(.022*uv.y-.049*cap);
       limb.xz*=1.+.15*cap;
      }
     }
     vec3 pos=root*(.79+.21*detail)+limb*detail;
     if(floret.x>1.5&&floret.y<1.5){
      if(uSeason<2.5){
       // Small, coherent movements at the tips only. Let the outer
       // shoots catch light while the sheltered stems stay anchored.
       float wind=sin(dot(origin.xz,vec2(.67,.52))+uTime*1.8+1.8*position.y);
       pos+=detail*spread*(root*.116*uv.x+vec3(.009,.003,.004)*tip*wind);
      }
      // Bend longer lateral sprays around the crown. An elliptical
      // clipping volume also keeps the curb clear below overhanging tips.
      float limit=1.139+.075*seed;
      pos*=min(1.,limit/max(.001,length(pos/sizeSeed.xyz)));
     }
     vec2 yaw=vec2(cos(origin.w),sin(origin.w));
     vP=origin.xyz+turnHedge(pos,yaw);
     // Squat hedges need the inverse scale so the top faces the sky.
     vec3 outward=normalize(root/(sizeSeed.xyz*sizeSeed.xyz));
     vN=turnHedge(normalize(n*.437+outward*.957),yaw);
     gl_Position=campusClip(vP);
    }`,sharedGL+shrubPaletteGL()+`
    varying vec3 vP,vN;
    uniform sampler2D uSprays;
    varying vec4 vC;varying vec3 floret;
    void main(){
     vec3 n=normalize(vN);
     float coverage=1.;
     vec3 base=vC.w<0.?vC.rgb:shrubPalette(vC.rgb,no(vP.xz*.137),vC.w);
     if(floret.x<1.5){
      vec2 q=abs(floret.xy);
      float d=length(vec2(max(q.x,q.y)-.434,1.166*min(q.x,q.y)));
      if(d>.454)discard;
      float lip=smoothstep(.276,.454,d);
      float gold=1.-smoothstep(.082,.191,length(q));
      vec3 heart=mix(vec3(.878,.657,.284),vec3(.997,.917,.653),floret.z);
      base=mix(base+.116*lip,heart,gold);
     }else if(floret.y<1.5){
      vec2 q=floret.xy-vec2(3.,.5);
      if(fract(floret.z*2.)<.5)q.x=-q.x;
      vec2 uv=vec2(.25+.5*(q.x+step(.5,floret.z)),q.y+.5);
      float leaf=texture2D(uSprays,uv).r;
      #ifdef SOFT_SPRAYS
       coverage=smoothstep(.182,.532,leaf);
       if(coverage<.09)discard;
      #else
       if(leaf<.333)discard;
      #endif
      base*=.488+.972*leaf;
      base+=vec3(.081,.082,.036)*smoothstep(.608,.973,leaf);
     }else{
      // The small spring cups use their own rounded rim within the
      // diamond. Its narrow foot stays attached beneath the leaves.
      vec2 q=floret.xy-vec2(3.,2.5);
      float edge=dot(q,q*vec2(1.,.588));
      if(edge>.178)discard;
      base*=.971+.126*smoothstep(.08,.178,edge);
     }
     if(uSeason>2.5){
      // Match snow on the underlying clipped hedge. Snow sits on the
      // upward leaves. Below the cap a few dark tips remain exposed.
      vec2 cut=vec2(.79*vP.x+.615*vP.z,vP.y-.513*vP.x+.657*vP.z);
      vec4 bed=texture2D(uGrain,cut*.0249)-.5;
      float tip=texture2D(uGrain,cut*.581).a-.496;
      float cap=(1.-uSeasonTurn)*smoothstep(.168,.652,n.y+.329*bed.r+.185*bed.g+.244*tip);
      base=mix(base*(.924+.217*tip),vec3(.918,.953,.988)*(.997+.119*bed.b),.96*cap);
      n=normalize(n+vec3(.23*bed.x,.248*cap,.22*bed.y));
     }
     float light=directShadow(vP,n);
     vec3 c=illuminate(base,n,vP,light,1.);
     if(uSeason<2.5&&vC.w>=0.)c+=base*(.06+.164*max(0.,dot(n,-uSun)))*(1.-uNight);
     if(uNight>.01)c+=pavementLight(vP,1.)*base*.48;
     gl_FragColor=vec4(air(c,vP),coverage);
    }`,{uniforms:{...uniforms,uHedgeReach:reach,uSprays:{value:hedgeSprays()}},
          alphaToCoverage:soft,defines:soft?{SOFT_SPRAYS:1}:{}});
  const mesh=new T.Mesh(g,mat);
  mesh.name='近处冬青嫩枝';mesh.frustumCulled=false;mesh.visible=false;
  mesh.matrixAutoUpdate=false;scene.add(mesh);
  return {g,mesh,attributes,reach,r:0,x:Infinity,z:Infinity,px:Infinity,pz:Infinity,stock:[],list:[]}
 }
 function replenish(data,x,z,r,winter){
  data.x=x;data.z=z;data.r=r;data.winter=winter;
  // The dense beds can contribute hundreds of candidates. Reuse
  // their records across cell crossings, retaining the stable tie order.
  const {list,stock}=data,limit=quality===2?maxCount:56;
  list.length=0;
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
    const row=stock[list.length]??={};
    row.batch=batch;row.i=i;row.d=d;row.head=head;list.push(row)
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
