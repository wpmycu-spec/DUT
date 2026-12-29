// Compact appearance shared by the creator, multiplayer and the camera.
// The original 32 hairstyles / jacket colours and four extras stay intact.
const studentStyle={
  face:[0,2],features:[2,2],mood:[4,3],skin:[7,3],height:[10,3],
  outfit:[13,3],bag:[16,2],frames:[18,2],tint:[20,3]
};
const studentDyes={
  cloth:['#3576cf','#efa153','#4dbb9c','#f291ae','#f1e8d6','#9172cf','#333747','#da4f55'],
  skin:[0xffcc9f,0xffe0c8,0xffd4b4,0xf3b98c,0xd99a6c,0xb97550,0x8a533c,0x603b30],
  tint:[0x332429,0x201d26,0x703f2b,0xae6540,0xd8ad78,0x8c455c,0x424c75,0xd2ced1],
  height:[165,150,155,160,170,175,180,185]
};
// At unit scale the standing mesh measures 160 cm from sole to short hair.
// The default selection (165 cm) is also a height, not the mesh's unit size.
function studentModelScale(height){
  return studentDyes.height[height]/160;
}
function decodeStyle(value){
  const fields={};
  for(const [key,[shift,bits]] of Object.entries(studentStyle))fields[key]=(value>>>shift)&((1<<bits)-1);
  return fields;
}
function styleWith(value,field,n){
  const [shift,bits]=studentStyle[field],mask=(1<<bits)-1;
  return ((value&~(mask<<shift))|((n&mask)<<shift))&0x7fffff;
}

// The studio normally stores round glasses in "extra" OR the frame field.
// The 8 × 3 unused combinations with both set cover two more cuts, each
// with four frame options and three headgear options. Save and send the
// original 23 bits and 2 accessory bits, even for a summer outfit.
function unpackWardrobe(look,extra){
  const frame=look>>>18&3;
  if(extra!==1||!frame)return {look,extra,summer:false};
  const slot=look>>>13&7,round=frame===1&&(slot&3)===1;
  look=styleWith(styleWith(look,'outfit',slot<4?1:7),'frames',round?0:slot&3);
  return {look,extra:frame===1?+round:frame,summer:true};
}
function packWardrobe({look,extra,summer}){
  if(!summer)return {look,extra};
  const frame=extra===1?1:look>>>18&3;
  const slot=((look>>>13&7)===7?4:0)+frame;
  return {look:styleWith(styleWith(look,'outfit',slot),'frames',Math.max(1,extra)),extra:1};
}
function masculineFace(face){return face===0||face===3}

// Decode only the head or haircut requested for a close-up. Each source
// is shared across actors, outfits and portrait renderers.
const studentMeshes=[];
function studentMesh(index){
  if(studentMeshes[index])return studentMeshes[index];
  const record=studentMeshRecords[index],data=atob(record.data);
  let pos=0;
  function unpack(out,stride){
    for(let i=0;i<out.length;i++){
      let bits=0,shift=0,b;
      do{
        b=data.charCodeAt(pos++);
        bits|=(b&127)<<shift;
        shift+=7;
      }while(b&128);
      out[i]=(i<stride?0:out[i-stride])+((bits>>>1)^-(bits&1));
    }
    return out;
  }
  const p=unpack(new Int16Array(record.vertices*record.stride),record.stride);
  const tri=unpack(new Uint16Array(record.faces*3),1);
  return studentMeshes[index]={...record,p,tri};
}
const faceColumns=[.0,.042,.088,.141,.202,.28,.361,.448,.537,.63,.721,.802,.873,.929,.969,.992,1.0];
const faceSheets=[];
function studentHead(face){
  if(faceSheets[face])return faceSheets[face];
  const mesh=studentMesh(+masculineFace(face)),p=new Float32Array(mesh.p.length);
  const {tri}=mesh;
  const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
  const bell=t=>Math.exp(-t*t);
  for(let i=0;i<p.length;i+=3){
    const x=mesh.p[i]*.0001,y=mesh.p[i+1]*.0001,z=mesh.p[i+2]*.0001;
    const u=Math.abs(x),front=smooth((z-.084)/.079),jaw=smooth((-y-.063)/.133)*front;
    // Turn the sockets with the eyes. Keep the bridge and temples fixed
    // while rolling the outer corners back into the sides of the head.
    const orbit=front*Math.exp(-(((u-.101)/.078)**4+((y+.031)/.047)**4));
    const cheek=front*bell((u-.109)/.079)*bell((y+.084)/.031);
    // Leave a small break below the tip and the lower lip. Fit the actual
    // skin before projecting the nostrils and the moving lip ribbons.
    const nose=front*bell(u/.029)*(.003*bell((y+.092)/.014)-.005*bell((y+.116)/.010));
    const chin=smooth((-y-.128)/.067)*front;
    const fold=front*bell(u/.049)*bell((y+.149)/.012);
    // Bring the underside of the jaw back towards the ear and blend into
    // the shared throat ring. The shirt opening stays in torso coordinates.
    const throat=smooth((-y-.087)/.083)*(1-smooth((z-.105)/.095));
    const tip=smooth((-y-.17)/.027)*front;
    p[i]=x*(1+jaw*[-.049,-.047,-.023,.112][face]+.08*chin);
    p[i+1]=y+jaw*[-.002,0,-.002,-.003][face]+.008*chin+.018*throat;
    p[i+2]=z+jaw*[.002,.001,.0004,.003][face]+cheek*[0,0,.003,-.001][face]
      -orbit*(.006+.265*(u-.091))+nose-.0038*fold-.005*chin-.033*throat-.012*tip;
  }
  // The two source heads have different triangle spacing at the jaw hinge.
  // Relax just that crease, leaving the ear folds and open neck rim intact.
  const hinge=new Map();
  for(let i=0;i<mesh.ear[0];i++){
    const weight=smooth((-p[3*i+1]-.063)/.052)*smooth((.167-p[3*i+2])/.074);
    if(weight)hinge.set(i,{weight,adj:[]});
  }
  for(let i=0;i<tri.length;i+=3)for(let j=0;j<3;j++)
    hinge.get(tri[i+j])?.adj.push(3*tri[i+(j+1)%3]);
  const prev=p.slice();
  for(let step=0;step<3;step++){
    prev.set(p);
    for(const [index,{weight,adj}] of hinge)for(let k=0;k<3;k++){
      const i=index*3+k;
      let sum=0;
      for(const j of adj)sum+=prev[j+k];
      p[i]+=.58*weight*(sum/adj.length-prev[i]);
    }
  }
  // Only the forward-facing triangles under the painted details are queried.
  // Project the lip and brow ribbons when tailoring the outfit.
  const rows=Array.from({length:26},()=>[]),bin=y=>Math.max(0,Math.min(25,Math.floor(100*y+18)));
  for(let i=0;i<tri.length;i+=3){
    const a=tri[i]*3,b=tri[i+1]*3,c=tri[i+2]*3;
    if(Math.max(p[a+2],p[b+2],p[c+2])<.122)continue;
    const x=p[a],y=p[a+1],ax=p[b]-x,ay=p[b+1]-y,bx=p[c]-x,by=p[c+1]-y;
    const det=ax*by-bx*ay;
    if(det<1e-11)continue;
    const line=[x,y,p[a+2],by/det,-bx/det,-ay/det,ax/det,p[b+2]-p[a+2],p[c+2]-p[a+2]];
    const low=bin(Math.min(y,p[b+1],p[c+1])),high=bin(Math.max(y,p[b+1],p[c+1]));
    for(let j=low;j<=high;j++)rows[j].push(line);
  }
  function surface(x,y){
    let z=.1;
    for(const v of rows[bin(y)]){
      const dx=x-v[0],dy=y-v[1],s=dx*v[3]+dy*v[4],t=dx*v[5]+dy*v[6];
      if(s>=-.00001&&t>=-.00001&&s+t<=1.00001)z=Math.max(z,v[2]+v[7]*s+v[8]*t);
    }
    return z;
  }
  return faceSheets[face]={...mesh,p,surface,earShade:atob(mesh.earShade)};
}

// Full stride (two steps) in metres for a 165 cm student. Divide
// speed by stature first, then scale distance back for the actual shoe.
// Keep fast runners from simply stepping faster on a short rig.
function studentStride(v){
  const walkHz=Math.min(1.48,.51+.457*v),runHz=.53+.51*Math.sqrt(v)+.034*v;
  return Math.max(.51,v/Math.min(2.34,Math.max(walkHz,runHz)));
}

// Shape the light already on the cloth. A warm midtone, a narrow cool
// half-shadow and a dark grazing edge keep silhouettes clear on a bright
// background. Use the lit colour so lamp spill and room lights still work.
// Inline in the existing Phong pass, without duplicating skinned meshes.
function portraitFinish(material,studio){
  const light=material.onBeforeCompile;
  material.defaultAttributeValues={portraitPart:[0,0]};
  material.customProgramCacheKey=()=>studio?'dut-portrait':'dut-student-phong';
  material.onBeforeCompile=(shader,renderer)=>{
    light.call(material,shader,renderer);
    const part='varying vec3 vPortraitPart;\n';
    shader.vertexShader=part+'attribute vec2 portraitPart;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n vPortraitPart=vec3(portraitPart,position.y);');
    shader.fragmentShader=part+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float closeUp=1.-smoothstep(9.,81.,dot(vViewPosition,vViewPosition));
      if(closeUp>0.){
        float viewDot=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        float shade=dot(outgoingLight,vec3(.3,.55,.15))/(.024+dot(diffuseColor.rgb,vec3(.3,.55,.15)));
        float lightBand=smoothstep(.763,.842,shade);
        vec3 ramp=mix(vec3(.937,.838,.919),vec3(1.047,1.027,1.012),lightBand);
        float outline=1.-smoothstep(.075,.282,viewDot);
        vec3 finish=outgoingLight*ramp*(1.-.61*outline);
        if(vPortraitPart.x<.5){
          // The second byte on cloth holds the contact shade at the cut.
          finish*=1.-vPortraitPart.y*vec3(.00184,.00189,.00151);
        }else if(vPortraitPart.x<2.5){
          // Roll the face into the shade without a hard band through the
          // cheek. Reflections in the eyes survive a turn away from the key.
          float eye=step(1.5,vPortraitPart.x);
          float bounce=.245+.245*eye;
          vec3 pigment=diffuseColor.rgb;
          vec3 soft=mix(outgoingLight,pigment*vec3(1.104,1.043,1.074)
            *(.49+.51*smoothstep(.03,.7,shade)),bounce);
          float key=smoothstep(.59,1.139,shade);
          vec3 tint=mix(vec3(.972,.829,.897),vec3(1.054,1.038,1.048),key);
          float edge=(1.-viewDot)*(1.-viewDot);
          vec3 glint=vec3(1.,.84,.72)*vPortraitPart.y*(.00046*key*viewDot);
          finish=mix(soft*tint+glint+.042*edge*key*vec3(.9,.76,1.),soft*1.042,eye)*(1.-.22*outline);
        }else if(vPortraitPart.x>2.5){
          float rim=(1.-viewDot)*(1.-viewDot);
          finish=outgoingLight*mix(vec3(.78,.7,.84),vec3(1.025,1.035,1.15),smoothstep(.62,.98,shade));
          // A band of light breaks into filaments across the curved sections.
          // Use the rest coordinates so the shine follows a turning head.
          float u=vPortraitPart.y, y=vPortraitPart.z;
          float warp=sin(.42*u+7.*y);
          float lock=sin(.156*u+1.7*warp);
          float detail=1.-smoothstep(1.5,5.,fwidth(u));
          float reed=detail*sin(1.17*u+.52*warp);
          float band=abs(y-.142+.009*warp+.006*lock+.002*reed);
          float sheen=(1.-smoothstep(.003,.033,band))*(.67+.16*lock+.17*warp+.17*reed);
          float silk=(1.-smoothstep(.002,.008,band))*.159;
          vec3 satin=vec3(.074,.056,.079)+diffuseColor.rgb*.472;
          finish=finish*(1.+.048*lock+.032*reed+.027*warp)+satin*(sheen+silk)*viewDot;
          finish=(finish+rim*vec3(.024,.021,.029))*(1.-.454*outline);
        }
        outgoingLight=mix(outgoingLight,finish,closeUp);
      }
      #include <opaque_fragment>
    `);
  };
}

// Lingshui classmates share fitted geometry by appearance. Every actor
// keeps one skeleton. No network, textures or UI required.
function buildAvatars(B,staff=null,preview=false,previewLOD=0){
  const T=THREE, PI=Math.PI, TAU=2*PI;
  const {sin,cos,sqrt,abs,min,max,atan2,exp}=Math;
  const clamp=(x,l=0,h=1)=>max(l,min(h,x));
  const smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
  const lerp=(a,b,k)=>a+(b-a)*k;
  const zero=[0,0,0],V=(...a)=>new T.Vector3(...a);
  const colors=studentDyes.cloth;
  const swatches=colors.map((hex,i)=>{
    const c=new T.Color(hex);
    return [c,c.clone().multiplyScalar(.68),c.clone().lerp(new T.Color('#fff4dc'),.32),
      new T.Color(i===4?'#355678':'#fff9e8'),new T.Color(i===6?'#ffb555':'#fff6dc'),
      // The engineering hood has a yellow edge and a dark woven lining.
      // Tint that lining with the selected dye, keeping the ivory option
      // deep purple so it remains distinct from the white shirt.
      new T.Color(['#243852','#614538','#174746','#602c4b','#302843','#3f285c','#202437','#6a293f'][i])];
  });
  const cloth=-1,cuff=-2,highlight=-3,letters=-4,stitch=-5,stole=-6;
  const skin=0xffcc9f,skinShadow=0xe89675,cream=0xfff6e2,ink=0x30202a,denim=0x304362,
    navy=0x20324d,sole=0xf6eee1,red=0xe94267,dark=0x283044,silver=0xc8d2d9,bronze=0xf6bb56;
  const material=new T.MeshPhongMaterial({vertexColors:true,shininess:11,specular:0x12131a});
  if(!preview&&typeof campusClothingLight==='function')campusClothingLight(material);
  portraitFinish(material,preview);
  const students=new T.Group();students.name=staff?'大工保卫':'连理同行';if(!preview)B.add(students);
  let camera=null;
  if(!preview&&typeof B.tick==='function')B.tick((_,__,ctx)=>{
    camera=ctx.camera;
    // Activity cameras may switch the time of day after the pose update.
    // Apply the fill to the frame being drawn, including the first photo.
    const n=ctx.night||0;
    material.emissive.setRGB(n*.013,n*.011,n*.013);
  });

  // Geometry is authored in joint-local coordinates. Binding a zero pose allows
  // the legs and sleeves to stretch smoothly to their IK targets each frame.
  const joints=[],parents=[];
  function slot(label,parent=-1){parents.push(parent);joints.push(label);return joints.length-1}
  const trunk=slot('衣身'),head=slot('脑袋',trunk),hair=slot('发梢',head),mouth=slot('笑',head);
  const limbs=[-1,1].map(s=>({
    s,eye:slot('眼睛'+s,head),blink:slot('弯弯眼'+s,head),
    upper:slot('衣袖'+s,trunk),lower:slot('小臂'+s,trunk),palm:slot('手'+s,trunk),
    thigh:slot('大腿'+s),shin:slot('小腿'+s),shoe:slot('鞋'+s)
  }));
  const love=slot('爱心',trunk),photo=slot('相机',trunk),flash=slot('闪光',photo);
  const cheer=slot('加油',head),frame=slot('自行车架'),fork=slot('转向柱'),front=slot('前轮',fork),rear=slot('后轮'),crank=slot('曲柄');
  const hem=slot('裙摆'),waist=slot('袍腰',hem),letter=slot('录取通知书',trunk);
  const mortar=slot('学士帽',head),chignon=slot('发髻',head);
  const ped=[slot('左踏板'),slot('右踏板')];
  if(!staff)for(const a of limbs){
    a.focus=slot('瞳孔'+a.s,a.eye);
    a.grasp=slot('环握'+a.s,fork);
  }
  const neckRoot=staff?0:slot('颈根',trunk),headDepth=-.01;
  const baseBones=joints.length;
  for(const a of limbs){
    a.leg=slot('股骨'+a.s);a.knee=slot('膝盖'+a.s);
  }
  const legBones=joints.length;
  for(const a of limbs){
    a.arm=slot('上臂'+a.s,trunk);a.elbow=slot('肘弯'+a.s,trunk);a.fore=slot('前臂'+a.s,trunk);
  }
  const armBones=joints.length;
  if(!staff)for(const a of limbs)a.shoulder=slot('肩峰'+a.s,trunk);
  // Fit the garment to the natural rest length before posing it. Bone
  // extension then measures only stride and riding, not tailoring.
  const thighLength=.374,shinLength=.374;
  // Joint centres are inside the sleeve cap. Both the pose solver and
  // the skin must use the same socket, including while reaching for props.
  const shoulderSpan=[.169,.151,.154,.175];
  const shoulderOf=s=>staff?.18:shoulderSpan[s.design.face];
  const lipLine=-.13;
  const fit=new Float32Array(joints.length).fill(1);
  for(const a of limbs){
    fit[a.thigh]=thighLength/.26;fit[a.shin]=shinLength/.255;
  }
  // Primitives are copied into each skinned mesh. Retain the small set of
  // unit shells across LOD changes, so a crowded room needs only one of each.
  const spheres=new Map(),cylinders=new Map(),tubes=new Map(),rims=new Map();
  // No UVs are sampled on the figure. Weld longitude and both poles so
  // recomputing normals after shaping a lock of hair leaves no dark seam.
  function roundShell(u,v){
    const p=[0,1,0],index=[],bottom=1+(v-1)*u;
    for(let j=1;j<v;j++){
      const t=PI*j/v,r=sin(t);
      for(let i=0;i<u;i++){
        const a=i*TAU/u,k=1+(j-1)*u+i,next=1+(j-1)*u+(i+1)%u;
        p.push(-r*cos(a),cos(t),r*sin(a));
        if(j===1)index.push(0,k,next);
        else index.push(next-u,k-u,next,k-u,k,next);
        if(j===v-1)index.push(next,k,bottom);
      }
    }
    p.push(0,-1,0);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setIndex(index);
    return g;
  }
  // For glints, blush and tiny buttons occupying only a pixel or two.
  const bead=new T.BufferGeometry();
  bead.setAttribute('position',new T.Float32BufferAttribute([
    0,1,0, 0,-1,0, 1,0,0, 0,0,-1, -1,0,0, 0,0,1
  ],3));
  bead.setIndex([0,2,3,0,3,4,0,4,5,0,5,2, 1,3,2,1,4,3,1,5,4,1,2,5]);
  const empty=new T.BufferGeometry(),sections=new Map();
  if(!staff&&!preview&&typeof firstFrame!=='undefined')
    firstFrame.anticipate(new T.SkinnedMesh(empty,material));
  let starShape;
  const templates=new Map(),painted=new Map(),cacheColors=new Map();
  function rgb(hex){
    if(!cacheColors.has(hex))cacheColors.set(hex,new T.Color(hex));
    return cacheColors.get(hex);
  }
  const shadowsBySkin=[0xe89675,0xeab6a0,0xe4936e,0xda9169,0xbb7350,0x94543b,0x723b2c,0x4a251f];
  const gripTints=[];
  function gripInk(tone,tag){
    const shades=gripTints[tone]??=[];
    return shades[tag]??=rgb(studentDyes.skin[tone]).clone().lerp(rgb(shadowsBySkin[tone]),(tag-8)/31);
  }
  // All stamped shells are indexed triangles. Accumulate their area normals
  // directly into the upload buffer. No vector accessors in the face loop.
  function surfaceNormals(g,reduced){
    const index=g.index.array,p=g.attributes.position.array;
    const v=new Float32Array(p.length);
    for(let i=0;i<index.length;i+=3){
      const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3;
      const x=p[c]-p[b],y=p[c+1]-p[b+1],z=p[c+2]-p[b+2];
      const u=p[a]-p[b],t=p[a+1]-p[b+1],w=p[a+2]-p[b+2];
      const nx=y*w-z*t,ny=z*u-x*w,nz=x*t-y*u;
      v[a]+=nx;v[a+1]+=ny;v[a+2]+=nz;
      v[b]+=nx;v[b+1]+=ny;v[b+2]+=nz;
      v[c]+=nx;v[c+1]+=ny;v[c+2]+=nz;
    }
    const out=reduced?new Int8Array(v.length):v;
    for(let i=0;i<v.length;i+=3){
      const x=v[i],y=v[i+1],z=v[i+2],m=1/(sqrt(x*x+y*y+z*z)||1);
      if(reduced){
        out[i]=Math.round(Math.fround(x*m)*127);
        out[i+1]=Math.round(Math.fround(y*m)*127);
        out[i+2]=Math.round(Math.fround(z*m)*127);
      }else{out[i]=x*m;out[i+1]=y*m;out[i+2]=z*m}
    }
    g.setAttribute('normal',new T.BufferAttribute(out,3,reduced));
  }

  // Distant sections have no shared vertices. Keep a bounded cache of their
  // finished attributes and shift only the indices when packing a crowd.
  let streetPieces;
  function streetBody(style,look,worn,hairTone){
    streetPieces??=new Map();
    const {face,features,mood,skin,tint,outfit,bag}=decodeStyle(look);
    const male=masculineFace(face),cap=style===3&&outfit!==3&&outfit!==5;
    const kinds=[],colors=[];
    let size=0,length=0;
    function add(type,key,tone){
      const tag=type+key;
      let cut=streetPieces.get(tag);
      if(!cut){
        cut=finishTemplate(sew(type,style,2,look,worn));
        if(streetPieces.size===60)streetPieces.delete(streetPieces.keys().next().value);
        streetPieces.set(tag,cut);
      }
      size+=cut.tones.length;length+=cut.bare;kinds.push(cut);colors.push(tone);
    }
    add('mask',(look&1023)*32+tint*4+(tint?0:style));
    add('locks',[style,style===0&&male?face:'x',style===1&&face===2&&outfit!==5,outfit===3,cap],hairTone);
    add('coat',[outfit,bag,male,bag===0&&(style===1||style===2),!!(look&0x800000)],studentDyes.skin[skin]);
    if(worn.extra===1||worn.frames===1)add('specs',0);
    if(worn.extra===2)add('catband',+cap);
    if(worn.extra===3)add('headset',style+4*cap);
    if(worn.frames>1)add(worn.frames===3?'sun':'gold',0);
    const g=new T.BufferGeometry(),tones=new Uint8Array(size);
    const Index=size<65536?T.Uint16BufferAttribute:T.Uint32BufferAttribute;
    g.setIndex(new Index(length,1));
    const fields=Object.keys(kinds[0].g.attributes);
    for(const k of fields){
      const a=kinds[0].g.attributes[k];
      const n=size*a.itemSize;
      g.setAttribute(k,new a.constructor(a.constructor===T.BufferAttribute?new a.array.constructor(n):n,a.itemSize,a.normalized));
    }
    const index=g.index.array,ink=g.attributes.color.array;
    let start=0,next=0;
    for(let i=0;i<kinds.length;i++){
      const cut=kinds[i],p=cut.g;
      for(const k of fields){
        const a=p.attributes[k];
        g.attributes[k].array.set(a.array,start*a.itemSize);
      }
      tones.set(cut.tones,start);
      const idx=p.index.array;
      for(let j=0;j<idx.length;j++)index[next++]=start+idx[j];
      if(colors[i]!=null){
        const c=rgb(colors[i]),r=Math.round(c.r*65535),b=Math.round(c.b*65535),green=Math.round(c.g*65535);
        for(let j=start;j<start+cut.tones.length;j++)if(tones[j]===255){
          tones[j]=0;ink[j*3]=r;ink[j*3+1]=green;ink[j*3+2]=b;
        }
      }
      start+=cut.tones.length;
    }
    return {g,tones,bare:length};
  }
  function buildTemplate(name,style,lod,look=0,worn=null){
    return finishTemplate(sew(name,style,lod,look,worn));
  }
  function finishTemplate(steps){
    let part;
    do part=steps.next();while(!part.done);
    return part.value;
  }
  function* sew(name,style,lod,look=0,worn=null){
    // At medium and long distances eyewear and headgear are rigid to the
    // head. Build them into the very same indexed body, so an individual
    // keeps one skeleton and one body draw in both the main and mirror views.
    const reduced=!!worn,far=reduced&&lod===2;
    const {face,features,mood,skin:skinI,tint,outfit,bag}=decodeStyle(look);
    const graduate=outfit===3,bridal=outfit===5;
    const summer=!!(look&0x800000),sundress=summer&&outfit===1,varsityTop=summer&&outfit===7;
    const near=lod===0,mid=lod<=1,long=!staff&&style===1,bun=!staff&&style===2,cap=!!staff||style===3&&!graduate&&!bridal;
    const brunette=long||bun,masculine=!staff&&masculineFace(face);
    const tails=long&&face===2&&!graduate&&!bridal;
    const imported=near&&!staff&&(tails||face===0&&style===0&&!graduate&&!bridal);
    const skin=staff?staff.tones[style&1]:studentDyes.skin[skinI];
    const skinShadow=shadowsBySkin[skinI];
    const hairTone=tint?studentDyes.tint[tint]:[0x37212c,face===2?0x40203f:0x64392b,0x472d31,0x282330][style];
    if(far&&name==='body'&&worn.crowded&&!staff)return streetBody(style,look,worn,hairTone);
    const hairLight=tint?[0,0x4c4553,0xa36041,0xe99560,0xf2ce98,0xc87698,0x707eb9,0xfcf1ee][tint]:[0x664137,0x914f35,0x7c4b3f,0x49333c][style];
    const n=near?12:mid?8:6,v=near?8:mid?5:4;
    const P=[],C=[],D=[],K=[],I=[],matrix=new T.Matrix4(),scale=V(),normal=V();
    const quat=new T.Quaternion(),angles=new T.Euler(),axis=V(0,1,0);
    // Two bytes per near vertex identify a surface and a coordinate across
    // a strand or the contact shade on fabric. All share a single draw.
    const finish=near&&['body','bike','blueBike','yellowBike','handlebar'].includes(name)?[]:null;
    const cuffs=name==='handlebar'?[]:null;
    let sockets,summerPleats,flex,wrists,faceSpan,crownSpan,collar;
    let partID=0;
    // Marker 255 is private to cached sections, cleared when packing.
    const tagged=name==='coat'?skin:name==='locks'?hairTone:null;
    function point(k,x,y,z,tone){
      if(partID===3&&near&&!imported&&(k===head||k===hair)&&tone===hairTone){
        if(staff)z+=.019*smooth((z-.076)/.126)*(1-smooth((y-.033)/.129));
        else{
          // Lift the part over the crown, then guide the fringe under the bill.
          const brim=graduate||cap,fringe=brim?smooth((z-.041)/.105):smooth((z-.066)/.139);
          const brow=smooth((y-.012)/.083)*(1-smooth((y-.172)/.075));
          const room=brim?(masculine?.031:.039):long?.007:masculine?.015:bun?.025:.029;
          z+=fringe*(.019*(1-smooth((y-.033)/.129))+room*brow*(brim?1:1-.86*smooth((abs(x)-.103)/.082)));
          if(!masculine&&!long&&!brim)y+=.011*smooth((y-.13)/.11);
          if(cap&&z>0&&y>.074){
            const shell=.247*sqrt(max(0,1-(x/.26)**2));
            z-=max(0,z-shell)*smooth((y-.074)/.028);
          }
        }
        x*=1+.039*smooth((abs(x)-.119)/.07)*smooth((z-.024)/.084)*smooth((.101-y)/.06)*smooth((y+.193)/.121);
      }
      if(finish)finish.push(tone===skin?1:partID===3&&tone!==hairTone?0:partID,0);
      // Let the cloth of a mortarboard press the crown of the hair down.
      // The fringe and ears below the band keep their original silhouette.
      if(!staff&&(k===trunk||k===hem||k===waist)){
        // The shoulders differ most at the seam. Preserve the shared
        // collar and the fitted waist where props and bags need clearance.
        const shoulder=k===trunk?smooth((y-.19)/.198)*smooth((abs(x)-.069)/.117):0;
        x*=.931+shoulder*(masculine?.036:-.018);z*=.89;
      }
      if(graduate&&k===head&&y>.049&&(tone===hairTone||tone===hairLight)){
        const taper=1-.119*smooth((y-.049)/.076)-.048*smooth((y-.101)/.093);
        const brow=near&&!staff?smooth((z-.043)/.092)*(1-smooth((y-.117)/.039)):0;
        x*=taper;z*=taper+(1-taper)*brow;if(y>.088)y=.088+(y-.088)*.809;
        if(near&&!staff&&z>0&&y>.087){
          const shell=.241*sqrt(max(0,1-(x/.267)**2));
          z-=max(0,z-shell)*smooth((y-.087)/.033);
        }
      }
      const c=tone<0?swatches[0][-tone-1]:rgb(tone);
      P.push(x,y*fit[k],z);
      C.push(Math.round(c.r*65535),Math.round(c.g*65535),Math.round(c.b*65535));
      const wrist=name==='handlebar'&&tone===navy?7:0;
      D.push(tone===tagged?255:tone<0?-tone:wrist);K.push(k);
    }
    function stamp(k,g,x,y,z,w,h,d,tone,rx=0,ry=0,rz=0,q=null){
      const start=P.length/3,p=g.attributes.position;
      if(q)matrix.makeRotationFromQuaternion(q);else matrix.makeRotationFromEuler(angles.set(rx,ry,rz,'YXZ'));
      matrix.scale(scale.set(w,h,d));
      const t=matrix.elements,xyz=p.array;
      for(let i=0;i<xyz.length;i+=3){
        const a=xyz[i],b=xyz[i+1],c=xyz[i+2];
        point(k,t[0]*a+t[4]*b+t[8]*c+x,t[1]*a+t[5]*b+t[9]*c+y,t[2]*a+t[6]*b+t[10]*c+z,tone);
      }
      if(g.index){const f=g.index.array;for(let i=0;i<f.length;i++)I.push(start+f[i])}
      else for(let i=0;i<p.count;i++)I.push(start+i);
    }
    function orb(k,c,x,y,z,w,h,d,rx=0,ry=0,rz=0,u=n,a=v){
      if(reduced){
        const r=max(w,h,d);
        if(far&&r<.067)return stamp(k,bead,x,y,z,w,h,d,c,rx,ry,rz);
        u=min(u,r<.067?5:far?7:9);
        a=min(a,r<.067?3:far?4:6);
      }
      const id=u*100+a;
      if(!spheres.has(id))spheres.set(id,roundShell(u,a));
      stamp(k,spheres.get(id),x,y,z,w,h,d,c,rx,ry,rz);
    }
    function bar(k,c,A,Z,r,sides=near?7:5){
      if(reduced)sides=min(sides,far?4:5);
      if(!cylinders.has(sides))cylinders.set(sides,new T.CylinderGeometry(1,1,1,sides));
      const delta=V(Z[0]-A[0],Z[1]-A[1],Z[2]-A[2]),h=delta.length();
      if(h<.00001)return;
      quat.setFromUnitVectors(axis,delta.multiplyScalar(1/h));
      stamp(k,cylinders.get(sides),(Z[0]+A[0])*.5,(Z[1]+A[1])*.5,(Z[2]+A[2])*.5,r,h,r,c,0,0,0,quat);
    }
    function arc(k,c,a,b,d,r,steps=near?6:4,sides=near?5:4){
      if(reduced){steps=min(steps,far?3:5);sides=min(sides,4)}
      const label=[...a,...b,...d,steps,r,sides].join('|');
      let g=tubes.get(label);
      if(!g){
        const curve=new T.QuadraticBezierCurve3(V(...a),V(...b),V(...d));
        g=new T.TubeGeometry(curve,steps,r,sides);
        if(tubes.size<240)tubes.set(label,g);
      }
      stamp(k,g,0,0,0,1,1,1,c);
    }
    function loft(k,c,rows,count=n,power=.89,bottom=true,top=bottom,rise=0,armholes=false){
      if(reduced)count=min(count,k===head?(far?9:14):(far?6:9));
      // All rows at the same resolution use the same cross section.
      const key=count*16+power;
      let section=sections.get(key);
      if(!section){
        section=new Float64Array(count*2);
        for(let i=0;i<count;i++){
          const a=i*TAU/count,sn=sin(a),cs=cos(a);
          section[2*i]=Math.sign(sn)*abs(sn)**power;
          section[2*i+1]=Math.sign(cs)*abs(cs)**power;
        }
        sections.set(key,section);
      }
      for(let j=0;j<rows.length;j++){
        const [y,w,d,z=0,x=0,tone=c]=rows[j],a0=P.length/3;
        for(let i=0;i<count;i++)point(k,x+w*section[2*i],y,z+d*section[2*i+1],tone);
        if(j)for(let i=0;i<count;i++){
          // Leave a four-by-four opening for each bound armhole.
          if(armholes&&j>13&&j<=17&&i%10>=3&&i%10<7)continue;
          if(rise&&j>=rows.length-3){
            const column=rise>0?i:count-1-i;
            if(column>count/2&&column<count-1)continue;
          }
          const a=a0-count+i,b=a0-count+(i+1)%count;
          I.push(a,b,a+count,b,b+count,a+count);
        }
        if((bottom&&j===0)||(top&&j===rows.length-1))for(let i=1;i<count-1;i++){
          if(!j)I.push(a0,a0+i+1,a0+i);else I.push(a0,a0+i,a0+i+1);
        }
      }
    }
    function cushion(k,c,x,y,z,w,h,d){
      const L=w*.5,H=h*.5,R=d*.5;
      loft(k,c,[[y-H,L*.79,R*.71,z,x],[y-H*.79,L*.998,R*.996,z,x],
        [y+.705*H,L,R,z,x],[y+H,L*.76,R*.71,z,x]],near?12:8,.51);
    }
    function emblem(k,c,x,y,z,r,turn=0){
      if(!starShape){
        const shape=new T.Shape();
        for(let i=0;i<=10;i++){
          const t=i*PI/5,R=i%2?.44:1;
          if(i===0)shape.moveTo(0,1);else shape.lineTo(R*sin(t),R*cos(t));
        }
        starShape=new T.ExtrudeGeometry(shape,{depth:.115,bevelSize:.057,bevelThickness:.06,bevelSegments:1});
      }
      stamp(k,starShape,x,y,z,r,r,r,c,0,0,turn);
    }
    // Paint in linear colour on the existing skinned surface. Soft cheeks,
    // highlights and the darker roots need neither maps nor another draw.
    function glaze(a,b,t,light=1,j=C.length-3){
      const c=rgb(a),d=rgb(b);
      C[j]=Math.round(clamp(lerp(c.r,d.r,t)*light)*65535);
      C[j+1]=Math.round(clamp(lerp(c.g,d.g,t)*light)*65535);
      C[j+2]=Math.round(clamp(lerp(c.b,d.b,t)*light)*65535);
    }
    // A tiny pear cut. The ten-point girdle and shoulder sections are
    // taken from our Sculta pendant, in mm. Share the bezel edge with
    // the stone, keeping the backing closed in side and rear views.
    function pendant(side){
      const pear=[[0,6],[-2.65,2.03],[-3.63,-.48],[-3.04,-2.97],[-1.83,-4.22],
        [0,-4.62],[1.83,-4.22],[3.04,-2.97],[3.63,-.48],[2.65,2.03]];
      const mm=bridal?.00355:.00302,x=side*.247,y=-.08-8.62*mm;
      const sea=[0x59a5ed,0x46decd,0xc786da,0xec9676][features];
      const gem=bridal?0x69cbf4:sea;
      const sections=[[-1.02,.66,0xad672f],[-.54,1,0xe9a74b],[.31,1.025,bronze],
        [.61,.92,cream],[.64,.879,gem],[1.54,.526,0xdafaff]];
      const n=pear.length;
      for(let j=0;j<sections.length;j++){
        const [z,r,tone]=sections[j],first=P.length/3;
        for(let i=0;i<n;i++){
          const u=pear[i][0]*r,v=(pear[i][1]+1)*r-1;
          point(head,x+mm*(.816*u+.577*z*side),y+mm*v,.035+mm*(.816*z-.577*u*side),tone);
          if(j===4)glaze(gem,0x18285a,(i===1||i===6)?.75:i%2?.23:.41);
          if(j===5)glaze(gem,0xfffdf7,i===1||i===2||i===6?.98:.22);
          if(j){
            const a=first+i-n,b=first+(i+1)%n-n;
            I.push(a,b,b+n,a,b+n,a+n);
          }
        }
        if(!j||j===sections.length-1)for(let i=1;i<n-1;i++){
          if(!j)I.push(first,first+i+1,first+i);else I.push(first,first+i,first+i+1);
        }
      }
      // A pearl stud and a welded jump ring fasten it to the lobe.
      const cy=y+6.37*mm;
      orb(head,cream,x,-.08,.032,.0084,.0084,.007,0,0,0,7,4);
      for(let i=0;i<8;i++){
        const a=i*TAU/8;
        for(const r of [.94,1.8]){
          const u=cos(a)*r;
          point(head,x+.816*mm*u,cy+sin(a)*r*mm,.035-.577*side*mm*u,bronze);
        }
      }
      for(let i=0;i<8;i++){
        const first=P.length/3-16,a=first+i*2,b=first+2*((i+1)%8);
        I.push(a,a+1,b,b,a+1,b+1,b,a+1,a,b+1,a+1,b);
      }
    }
    function* drawHead(){
      function joinRing(start,count,baseTip=false,endTip=false){
        for(let i=0;i<count;i++){
          const a=start-count+i,b=start-count+(i+1)%count;
          if(baseTip)I.push(start-1,b+count,a+count);
          else if(endTip)I.push(a,b,start);
          else I.push(a,b,a+count,b,b+count,a+count);
        }
      }
      const lustre=tint?[0,0xaaa2bb,0xffc18c,0xffda99,0xffefbe,0xffabc8,0xadcaff,0xfffaff][tint]:
        [0xd29878,0xffba78,0xe29b8f,0xb4a6c4][style];
      // Taper both ends of a swept lock or a brush stroke. The section rolls
      // with the tangent, keeping the broad side against the face or scalp.
      function sweep(k,tone,A,B,Z,w,d,axis=[0,0,1],steps=7,sides=6){
        const a=V(...A),b=V(...B),z=V(...Z),up=V(...axis);
        const curve=new T.QuadraticBezierCurve3(a,b,z);
        const p=V(),u=V(),v=V(),q=V(),tangent=V();
        const lock=tone===hairTone&&k!==mouth&&d>.01;
        for(let j=0;j<=steps;j++){
          const t=j/steps,first=P.length/3;
          curve.getPoint(t,p);
          if(!j||j===steps){
            point(k,p.x,p.y,p.z,tone);
            if(j)joinRing(first,sides,false,true);
            continue;
          }
          tangent.subVectors(b,a).multiplyScalar(1-t).addScaledVector(q.subVectors(z,b),t).normalize();
          u.crossVectors(up,tangent).normalize();v.crossVectors(tangent,u);
          const size=sin(PI*t)**(lock?.58:.48)*(1.18-.39*t);
          for(let i=0;i<sides;i++){
            const angle=i*TAU/sides,x=cos(angle),y=sin(angle);
            q.copy(p).addScaledVector(u,size*w*x).addScaledVector(v,size*d*y);
            point(k,q.x,q.y,q.z,tone);
            if(near&&lock){
              finish[finish.length-1]=Math.round(118+116*x);
              const shine=max(y,0)**3*(.025+.17*sin(PI*t)**20);
              glaze(tone,lustre,shine,.68+.33*y);
            }
          }
          joinRing(first,sides,j===1);
        }
      }
      const spot=(x,y)=>exp(-x*x-y*y);
      if(name==='locks')return yield* drawLocks(joinRing,sweep,spot,lustre);
      // Students use the welded mesh up close. Retain inexpensive cross
      // sections for distant classmates and the separate uniformed cast.
      partID=1;
      const [chin,angle,jaw,lower,upper,cheek]=[
        [.029,-.205,.078,.143,.192,.224],[.024,-.201,.069,.132,.182,.223],
        [.032,-.193,.087,.154,.201,.233],[.046,-.207,.107,.166,.207,.232]
      ][face];
      // Keep a distinct chin, lip line and nose tip even on a coarse head.
      // The attendants' smile and moustache sit higher on their own rig.
      const cut=[[angle+.011,chin,.032,.149],[angle+.022,jaw,.081,.119],
        [face===3?-.161:-.155,lower,.148,.057],
        ...(staff?[[-.11,upper,.191,.015],[-.073,.216,.201,.012]]:
          [[lipLine,(upper+lower)/2,.176,.041],[-.096,upper,.2,.019]]),
        [-.051,cheek,.206,.01],[.016,.232,.21,.008],[.078,.224,.197,.005],
        [.138,.19,.161,0],[.188,.133,.109,0],[.216,.039,.038,0]];
      const carved=near&&!staff;
      const rosy=mood===2||mood===3;
      const blush=[0xf18977,0xfc9486,0xff998a,0xe68269,0xd47756,0xbe6f52,0x995043,0x854343][skinI];
      const tipWidth=[.019,.018,.019,.021][face],apex=staff?.051:.098;
      const liftJaw=(y,z)=>.032*smooth((-y-.045)/.108)*smooth((.174-z)/.204);
      const ridge=(x,y)=>staff?.023*spot(x/.017,(y+apex)/.018):
        .024*spot(x/.023,(y+.096)/.016)+.01*spot(x/.019,(y+.051)/.023);
      const cheekStart=P.length;
      let rows;
      // Follow the same triangles as the skin. The intersection of the
      // ring diagonal and a horizontal scan determines which slope to use.
      function uniformSurface(x,y){
        const u=abs(x);
        let i=1,j=1;
        while(i<rows.length-1&&rows[i][0]<y)i++;
        const a=rows[i-1],b=rows[i],t=clamp((y-a[0])/(b[0]-a[0])),w=lerp(a[1],b[1],t);
        while(j<faceColumns.length-1&&w*faceColumns[j]<u)j++;
        const l=faceColumns[j-1],span=faceColumns[j]-l,d=clamp((u/w-l)/span)*w;
        const f=min(d/a[1],1-t);
        return lerp(a[j+2],b[j+2],t)+f*(a[j+3]-a[j+2])+(d-f*a[1])/b[1]*(b[j+3]-b[j+2]);
      }
      const surface=carved?studentHead(face).surface:uniformSurface;
      function skinTone(u,y,z,jawline,paint,i){
        const warmth=spot((u-.123)/.073,(y+.067+.16*(.1-u))/.032);
        const nose=spot(u/.028,(y+apex)/.016),orbit=spot((u-.096)/.063,(y+.006)/.021);
        const light=smooth((z-.038)/.093);
        const shade=.114*smooth((y-.026)/.081)+.281*orbit
          +.147*spot((u-tipWidth*.77)/.006,(y+apex+.011)/.0035)
          +.103*spot((u-.027)/.016,(y+.049)/.039)
          +.123*spot(u/.032,(y-lipLine+.016)/.006)+.056*spot((u-.162)/.051,(y+.122)/.052);
        const glow=.132*spot(u/.012,(y+apex-.003)/.007)+.057*spot(u/.014,(y+.048)/.031)
          +.092*spot((u-.126)/.039,(y+.052)/.012)+.043*spot(u/.039,(y+.162)/.009);
        finish[finish.length-1]=Math.round(255*light*clamp(glow*6.5+.055*spot(u/.037,(y+.036)/.042)));
        const gain=1.021+light*(glow-shade)-.14*jawline-.058*(1-light);
        if(paint){
          const orbitTint=(masculine?.039:.192)*orbit;
          paint.mix[i]=light*((masculine?.23:.48)*warmth+.28*nose+orbitTint)+.053*jawline;
          paint.mix[i+1]=light*(.79*warmth+.28*nose+orbitTint)+.053*jawline;
          paint.mix[i+2]=gain;
          paint.shine[i/3]=finish[finish.length-1];
        }else{
          const flush=(staff?.17:rosy?.79:masculine?.23:.48)*warmth+.28*nose+(masculine?.039:.192)*orbit;
          glaze(skin,blush,light*flush+.053*jawline,gain);
        }
      }
      if(carved){
        const mesh=studentHead(face),{p,tri,ear}=mesh,start=cheekStart/3;
        // Four fixed head shapes share lighting across complexions. Keep
        // both blush strengths in double precision until the final glaze.
        const cached=mesh.paint,paint=cached||{mix:new Float64Array(p.length),shine:new Uint8Array(p.length/3)};
        collar={mesh,start,weights:[]};
        for(let i=0;i<p.length;i+=3){
          const x=p[i],u=abs(x),y=p[i+1],z=p[i+2];
          point(head,x,y,z,skin);
          if(!cached)skinTone(u,y,z,smooth((-y-.056)/.14)*smooth((.206-z)/.173),paint,i);
          finish[finish.length-1]=paint.shine[i/3];
          glaze(skin,blush,paint.mix[rosy?i+1:i],paint.mix[i+2]);
          if(i>=3*ear[0]&&i<3*ear[1]){
            // The source ear UVs resolve the folds much more precisely
            // than a generic circular shadow. Tint the relief with the
            // selected complexion, including the inside of the helix.
            const shade=mesh.earShade.charCodeAt(i/3-ear[0])/255;
            glaze(skin,skinShadow,.058+.831*shade,1.049-.318*shade);
          }
        }
        if(!cached)mesh.paint=paint;
        for(const [i,d,w] of mesh.neck){
          K[start+i]=neckRoot;collar.weights.push([start+i,w]);
          glaze(skin,skinShadow,.78-.107*d,.717+.039*d,3*(start+i));
        }
        for(let i=0;i<tri.length;i++)I.push(start+tri[i]);
      }else if(near){
        rows=cut.map(([y,w,d,z])=>[y,w,z-d,...faceColumns.map(r=>
          z+d*sqrt(1-r*r)+ridge(w*r,y))]);
        const side=faceColumns.length-1,half=side+8,count=2*half;
        for(let j=0;j<rows.length;j++){
          const row=rows[j],[y,w,rear]=row,first=P.length/3;
          for(let i=0;i<count;i++){
            const a=min(i,count-i),front=a<=side,q=(a-side)*PI/16;
            const u=w*(front?faceColumns[a]:cos(q)),x=i<=half?u:-u;
            const z=front?row[a+3]:lerp(row[side+3],rear,sin(q));
            const jawline=smooth((-y-.036)/.16)*(.56*smooth((.21-z)/.215)+.44*smooth((.15-z)/.135));
            point(head,x,y+liftJaw(y,z),z,skin);
            if(front)skinTone(u,y,z,jawline);
          }
          if(j)for(let k=0;k<half;k++)for(const sign of [1,-1]){
            const a=first-count+(sign*k+count)%count,b=first-count+(sign*(k+1)+count)%count;
            if(sign>0)I.push(a,b,a+count,b,b+count,a+count);
            else I.push(b,a,a+count,b,a+count,b+count);
          }
          if(!j||j===rows.length-1)for(let i=1;i<count-1;i++){
            if(!j)I.push(first,first+i+1,first+i);else I.push(first,first+i,first+i+1);
          }
        }
      }else{
        const start=P.length;
        loft(head,skin,far?cut.filter((_,i)=>i!==1&&i!==7&&i!==9):cut,mid?16:10,.986);
        for(let i=start;i<P.length;i+=3){
          const u=abs(P[i]),y=P[i+1],z=P[i+2];
          P[i+1]+=liftJaw(y,z);
          if(z<.107)continue;
          if(u<.001)P[i+2]+=ridge(u,y);
          if(staff)continue;
          if(y===-.051&&u>.05)glaze(skin,blush,rosy?.53:.29,1,i);
          else if(y>.01)glaze(skin,skinShadow,.28,1,i);
        }
      }
      const cheekEnd=P.length;
      if(carved)faceSpan=[cheekStart,cheekEnd];
      yield;
      const iris=[masculine?0x637fef:face===2?0xff7028:0xfaa259,0x5ed8c8,0xe882ce,0xea9251][features];
      const twilight=[masculine?0x211f42:0x282038,0x203258,0x4b2c63,0x643044][features];
      const pupil=0x211625,lipsTint=skinI>4?0x854240:0xc36760;
      // Thin ribbons curl around the same surface as the underlying eye.
      function ribbon(k,c,steps,outline){
        for(let i=0;i<=steps;i++){
          const j=P.length/3,t=i*2/steps-1;
          for(const h of [0,1])point(k,...outline(t,h),c);
          if(i)I.push(j-2,j,j+1,j-2,j+1,j-1);
        }
      }
      for(const {s,eye,blink,focus} of limbs){
        if(near)yield;
        partID=1;
        if(mid&&!near)orb(head,skin,s*.225,-.039,.01,.037,.055,.037,.19,.29*s,-.19*s,7,4);
        if(near){
          if(staff){
            // Roll a continuous helix around the ear canal. Tuck the root
            // behind the jaw and taper the lobe into the earring.
            const sides=15;
            const ear=[[.12,-.034,.4],[.81,-.017,.38],[1,.008,.17],[.94,.025,.07],
              [.78,.032,.012],[.597,.027,.31],[.45,.016,.69],[.271,.019,.51],[.13,.022,.22]];
            for(let j=0;j<ear.length;j++){
              const [r,h,shade]=ear[j],first=P.length/3;
              for(let i=0;i<sides;i++){
                const a=s*TAU*i/sides,v=r*sin(a),u=.041*r*cos(a)*(1+.15*v);
                const d=h-.003*v+.004*cos(a)-(long&&s>0?.012:.004);
                point(head,s*(.222+.56*u+.829*d+.007*v),-.039+.055*v,.007-.829*u+.56*d-.009*v,skin);
                glaze(skin,skinShadow,shade,.969+.051*v);
              }
              if(j)joinRing(first,sides);
              if(j===ear.length-1)for(let i=1;i<sides-1;i++)I.push(first,first+i,first+i+1);
            }
          }
          const earStart=P.length;
          if(bridal||sundress&&!masculine)pendant(s);
          else if(!masculine){
            const x=s*.246;
            orb(head,bronze,x,-.081,.026,.011,.011,.01,0,0,0,6,4);
            orb(head,cream,x,-.08,.032,.008,.009,.007,0,0,0,6,4);
          }
          if(!staff){
            for(let i=earStart;i<P.length;i+=3){
              P[i]-=s*(masculine?.046:.04);P[i+1]-=masculine?.001:.007;P[i+2]+=masculine?.034:.014;
            }
            // A short recessed crescent underneath each wing. It follows
            // the bridge width and sits flush with the rounded base.
            const rim=P.length/3;
            ribbon(head,skinShadow,6,(t,h)=>{
              const u=t*s,x=s*tipWidth*(.692+.26*u);
              const y=-apex-.009+.0011*(1-u*u)+.00042*u+(h-.5)*.00186*(1-u*u);
              return [x,y,surface(x,y)+.00071];
            });
            for(let j=0;j<=6;j++)for(let h=0;h<2;h++){
              const v=1-(j/3-1)**2;
              glaze(skinShadow,lipsTint,.135+.29*v,.975-.163*v+.032*h,3*(rim+2*j+h));
            }
          }
          const brow=mood===4||mood===6?.013:mood===5?-.011:features===3?-.004:0;
          const dye=tint===4?0xa97758:tint===7?0x846a74:hairTone,first=P.length/3;
          // Raise the ridge over the outer iris. The tail bends around the
          // temple, while the front tapers into the bridge of the nose.
          const [span,rise,curve,peak,slope,thick]=[
            [.059,.007,.005,.54,.0064,.0034],
            [.059,.017,.01,.38,.0035,.0063],
            [.058,.024,.01,.21,-.0001,.0031],
            [.063,.015,.0055,.36,.005,.0106]
          ][face];
          ribbon(head,dye,16,(t,h)=>{
            const u=t*s,x=s*(.098+span*u);
            const arch=curve*(1-u*u)+slope*u-(face===0?.002:face===2?.001:.008)*smooth((u-peak)/(1-peak));
            const taper=sqrt(max(0,1-u*u))*(1-.35*u)*(1-.51*smooth((u-.44)/.56));
            const y=rise+arch+brow*(.46-.73*u)+(h-.5)*thick*taper;
            return [x,y,surface(x,y)+(masculine?.0036:.0022)];
          });
          for(let j=0;j<=16;j++)for(const h of [0,1]){
            const side=(j/8-1)*s;
            const root=smooth((-side-.32)/.68);
            glaze(dye,skin,.022+.364*root+.048*h,1-.129*(1-h),(first+2*j+h)*3);
          }
        }
        if(staff){
          orb(eye,ink,0,0,0,.03,.015,.012,0,0,0,9,6);
          if(near)orb(eye,0xefe5d5,-.006,.004,.012,.004,.004,.003,0,0,0,6,4);
          arc(blink,ink,[-.026,0,.004],[0,.006,.009],[.026,0,.004],.004);
          continue;
        }
        if(near){
          if(features===3)for(let i=0;i<5;i++){
            const x=.102+.013*i,y=-.066-.01*(i%2)-.003*sin(i*4);
            orb(head,skinI>4?0x693828:0xae6749,s*x,y,surface(x,y),.003,.0026,.0018,0,.57*s,0,5,3);
          }
          partID=2;
          const classic=face===0||face===2;
          const depth=(x,y)=>.008-2.92*x*x-.274*y*y;
          // Fit the two original lid openings, keeping the alternate
          // presets independently adjustable for expression and colour.
          const [arch,cant,power,tilt,rim,irisX,irisY,lashSize]=[
            [.033,.006,.563,0,.062,.0314,.055,.027],
            [.067,.008,.693,-.07,.05,.0322,.069,.031],
            [.055,-.003,.691,-.19,.067,.0326,.061,.024],
            [.061,.006,.636,.12,.041,.0294,.069,.024]
          ][face];
          const upper=t=>.005+cant*t*s+arch*(features===1?.892:1)*(1-t*t)**power*(1+tilt*t*s);
          const lower=t=>.005+cant*t*s-rim*(1-t*t)**.738*(1+.087*t*s);
          // Sclera in shade under the lid, with a warmer reflected edge.
          const white=0xfffbf5;
          for(let i=0;i<=16;i++){
            const j=P.length/3,t=i/8-1,x=.052*t;
            for(const v of [0,.35,.63,.84,1]){
              const y=lerp(lower(t),upper(t),v);
              point(eye,x,y,depth(x,y),white);
              glaze(white,0x735372,.046+.21*t*t+.73*smooth((v-.49)/.51));
            }
            if(i)for(let a=j;a<j+4;a++)I.push(a-5,a,a+1,a-5,a+1,a-4);
          }
          // Dark limbus, cool upper iris and a warm inner crescent. Only
          // the coloured disk and its reflections move when posing.
          const start=P.length/3,count=36;
          const centre=classic?.002:.012;
          point(focus,-.0037*s,centre,.0109,pupil);
          for(const radius of [.312,.366,.436,.545,.698,.82,.929,1]){
            const first=P.length/3;
            for(let j=0;j<count;j++){
              const a=TAU*j/count,u=cos(a),v=sin(a);
              const x=(features===1?.0287:irisX)*radius*u-.0037*s;
              const y=clamp(centre+irisY*radius*v,lower(x/.052)+.001,upper(x/.052)-.002);
              const arc=classic?smooth(-.101-1.27*v):smooth(.193-.953*v),grain=.088*cos(13*a+radius*3.2)+.057*sin(7*a);
              const flare=spot((u+.39*s)/.49,(v+.86)/.4),gleam=smooth((-v-.57)/.43);
              point(focus,x,y,depth(x,y)+.0015+.0012*(1-radius),pupil);
              if(radius<.35||radius===1)glaze(pupil,twilight,.25+.18*arc);
              else if(radius===.698&&v<-.41)glaze(iris,0xffe7c8,.021+.245*flare+.041*gleam+.165*grain,.88+.145*gleam);
              else{
                const band=radius<.4?.105:radius<.5?.39:radius<.6?.57:radius<.9?.86:.175;
                const strength=(.032+arc*(1.13+grain)+.195*flare+grain*.154)*band;
                glaze(twilight,iris,clamp(strength),.673+.446*arc+.31*grain);
              }
            }
            if(first===start+1)for(let j=0;j<count;j++)I.push(start,first+j,first+(j+1)%count);
            else for(let j=0;j<count;j++){
              const a=first-count+j,b=first-count+(j+1)%count;
              I.push(a,a+count,b,b,a+count,b+count);
            }
          }
          // Preserve the catchlight aspect when the eyelid is narrower.
          const gleam=masculine?1.06:.853;
          if(features===2){
            const first=P.length/3;
            point(focus,-.01,.033,.012,cream);
            for(let j=0;j<8;j++){
              const a=j*PI/4,r=j%2?.0029:.009;
              point(focus,-.01+r*cos(a),.033+2.21*gleam*r*sin(a),.0114,cream);
              I.push(first,first+1+j,first+1+(j+1)%8);
            }
          }else orb(focus,white,-.021,.013,.0112,.0076,.0098*gleam,.0016,0,0,-.39,10,5);
          if(!classic){
            orb(focus,0xffead9,.011,-.018,.0106,.0029,.0058*gleam,.0014,0,0,0,7,4);
            ribbon(focus,0xfff4df,7,(u,h)=>{
              const x=.009*u-.0055*s,y=-.026+.005*u*u+h*.0034*(1-u*u);
              return [x,y,depth(x,y)+.0026];
            });
            orb(focus,0xfee7c7,-.013,-.025,.011,.002,.0036,.0012,0,0,0,5,3);
          }
          const lash=!masculine;
          const weight=t=>lashSize*(1+.55*t*s)*sqrt(1-t*t);
          // Roll the edge of the upper lid back under the brow. Wrap the
          // lower one around the cornea and feather it into the cheek.
          partID=1;
          for(const top of [true,false]){
            const first=P.length/3;
            ribbon(eye,skin,16,(t,h)=>{
              const x=.052*t,v=top?upper(t):lower(t),k=1-t*t;
              const fold=top?h:1-h;
              const y=top?v+weight(t)-.003+h*(.004+.023*k):v-(1-h)*(.004+.021*k);
              return [x,y,depth(x,v)+(top?.0018:.0006)-fold*(.003+.009*k)];
            });
            for(let i=0;i<=16;i++){
              const u=(i/8-1)*s;
              const base=3*(first+2*i);
              if(top){
                glaze(skin,skinShadow,.81+.12*u,.755,base);
                glaze(skin,skinShadow,.37,.924,base+3);
              }else glaze(skin,blush,.33,1.14,base+3);
            }
          }
          partID=2;
          const liner=P.length/3;
          ribbon(eye,pupil,16,(t,h)=>{
            const x=.052*t,y=upper(t)-.003+h*weight(t);
            return [x,y,depth(x,upper(t))+.0038];
          });
          for(let j=0;j<=16;j++)for(let h=0;h<2;h++){
            const f=(j/8-1)*s;
            glaze(pupil,lipsTint,h*.104+.54*smooth((-f-.51)/.49),1,3*(liner+2*j+h));
          }
          ribbon(eye,skinI>4?0x73392e:0xc78378,12,(u,h)=>{
            const t=(classic?.506:.725)*u+(classic?-.159:.087)*s,k=1-u*u;
            const x=.052*t,y=upper(t)+weight(t)+(.013+.004*h*k);
            return [x,y,depth(x,upper(t))+.0024];
          });
          const water=P.length/3;
          ribbon(eye,skinI>4?0x713744:0xb77468,16,(t,h)=>{
            const x=.052*t,y=lower(t)-.002+h*.005*(.64+.36*t*s);
            return [x,y,depth(x,y)+.0029];
          });
          for(let j=0;j<=16;j++)for(let h=0;h<2;h++){
            const f=(j/8-1)*s;
            glaze(skinI>4?0x954748:0xda9a87,pupil,.54*smooth((f-.51)/.49),h?.98:1.11,3*(water+2*j+h));
          }
          if(classic){
            // Follow the lash line to the outer canthus. Short layered
            // tips turn back around the eyeball in profile.
            for(let j=0;j<(lash?3:1);j++)ribbon(eye,pupil,10,(t,h)=>{
              const v=.5*(1+t*s),u=1-v,k=sin(PI*v);
              const x=s*(.031*u+[.066,.063,.062][j]*v);
              const a=upper(.596*s)+.008;
              const y=a*u*u+2*u*v*(a-.017-.011*j)+v*v*((lash?.001:.011)+[0,.009,-.009][j]);
              const width=(j?.008:.026)*k;
              return [x,y+width*(h-.5),depth(x,y)+.0047+(lash?.012:.004)*v];
            });
          }else if(lash){
            // The tips sweep upward from the outer third of the liner.
            const y=upper(.54*s);
            sweep(eye,pupil,[s*.027,y+.01,.011],[s*.045,y-.015,.009],[s*.062,y+.016,-.001],.0056,.002,[0,0,1],7,4);
            sweep(eye,pupil,[s*.026,y+.016,.012],[s*.038,y+.005,.01],[s*.051,y+.041,.002],.003,.0017,[0,0,1],6,4);
            ribbon(eye,0x623748,5,(t,h)=>{
              const v=.5*(1+t*s),a=.59+.247*v;
              return [s*.052*a,lower(.59*s)+.001-.004*sin(v*PI)+h*.0061*(1-v),depth(.052*a,-.027)+.003];
            });
          }
          sweep(blink,ink,[-.05,-.008,.003],[0,.035,.012],[.05,-.008,.003],.007,.003);
          if(lash)sweep(blink,ink,[s*.024,.007,.009],[s*.042,-.003,.006],[s*.057,.013,-.002],.003,.002,[0,0,1],6,4);
        }else{
          // The impression of the iris survives the transition to street
          // distance. Weld the upper lid, white and shadow into one strip
          // and use a small, graded fan instead of stacked spheres.
          const steps=mid?8:6,wide=features===1?.027:.031;
          const arch=t=>.006+(features===1?.058:.069)*(1-t*t);
          for(let i=0;i<=steps;i++){
            const j=P.length/3,t=2*i/steps-1,x=.053*t,d=1-t*t;
            const z=.008-.007*t*t,y=arch(t);
            point(eye,x,.006-.052*d,z,0xfff6ef);
            point(eye,x,y,z,0xc0a7b7);
            point(eye,x+.005*s*t*t,y+.016*(.7+.3*t*s),z,pupil);
            if(i)for(let a=j;a<=j+1;a++)I.push(a-3,a,a+1,a-3,a+1,a-2);
          }
          const centre=P.length/3,n=mid?12:9;
          point(focus,-.003*s,.016,.014,pupil);
          for(let i=0;i<n;i++){
            const a=i*TAU/n,x=wide*cos(a)-.003*s,y=min(.016+.061*sin(a),arch(x/.053)+.005);
            point(focus,x,y,.011-.004*(x/wide)**2,pupil);
            if(y<.012)glaze(twilight,iris,clamp(-y*18),.9);
            I.push(centre,centre+1+i,centre+1+(i+1)%n);
          }
          const shine=P.length/3;
          point(focus,-.017,.034,.0145,cream);point(focus,-.009,.015,.015,cream);
          point(focus,-.001,.034,.015,cream);point(focus,-.009,.053,.0145,cream);
          I.push(shine,shine+1,shine+2,shine,shine+2,shine+3);
          ribbon(blink,ink,4,(t,h)=>[t*.047,.011-.018*t*t+.011*h,.009-.006*t*t]);
          ribbon(head,hairTone,4,(t,h)=>{
            const x=s*.093+.055*t,y=(masculine?.018:.034)-.013*t*t+.004*t*s+.009*h*(1-.79*t*t);
            return [x,y,.221-2.11*x*x];
          });
        }
      }
      partID=1;
      const lips=skinI===7?0xad6059:skinI>4?0x954958:masculine?0xcd8a77:0xe68078;
      if(staff)arc(mouth,0x7e4037,[-.046,.006,.003],[0,-.008,.007],[.046,.006,.003],.004);
      else if(near){
        // Set the corners back against the cheek. The upper lip turns
        // under the cupid's bow, with a lighter roll on the lower lip.
        const laugh=mood===1,surprise=mood===6,open=laugh||surprise;
        const width=surprise?.023:laugh?.055:mood===5?.036:[.043,.039,.036,.046][face];
        const rise=mood===4?-.011:mood===5?-.001:surprise?0:laugh?.011:[.0001,.0039,.0013,.0014][face];
        const smile=t=>rise*t*t+(surprise?.012*sqrt(1-t*t):mood===7?.004*cos(TAU*t):mood===2?.003*t:
          -.0015*(1-t*t)+(face===3?.0015*t:face===1?.0007*sin(PI*t):0));
        const dip=t=>open?(laugh?.023*(1-t*t):.032*sqrt(1-t*t)):.0029*(1-t*t);
        const bow=t=>.0049+.0021*spot((abs(t)-.29)/.23,0)-.00186*spot(t/.18,0);
        const lipFullness=[.408,1.024,.706,.495][face];
        function lip(tone,curve,push){
          ribbon(mouth,tone,18,(t,h)=>{
            const y=smile(t)+curve(t,h),x=width*t;
            return [x,y,surface(x,y+lipLine)-.202+.00132+push*(1-t*t)];
          });
        }
        // Turn the colour and gloss over the actual volume of the lip.
        // Each roll meets the mouth seam and softens into the surrounding skin.
        function roll(top,tone){
          for(let j=0;j<=18;j++){
            const t=j/9-1,x=width*t,k=1-t*t,edge=smooth((abs(t)-.47)/.53);
            for(let i=0;i<4;i++){
              const v=(top?i:3-i)/3;
              const y=smile(t)+(top?v*bow(t)*lipFullness*k:-dip(t)-v*.0087*lipFullness*k);
              const h=.00026+(1-v)*.00064+sin(PI*v)*lipFullness*(top?.00114:.00183);
              const n=P.length/3;
              point(mouth,x,y,surface(x,y+lipLine)-.202+.00085+k*h,tone);
              const gloss=(top?.025:.335)*sin(PI*v)*k*k;
              glaze(tone,skin,clamp(.068+.65*v**3+.29*edge),.879+gloss+.12*k);
              finish[finish.length-1]=Math.round(255*gloss);
              if(j&&i)I.push(n-5,n-1,n,n-5,n,n-4);
            }
          }
        }
        roll(true,lips);
        if(open){
          // The open mouth follows the cheek in depth as well as width.
          // Short, curved strips keep the centre clear of the moving jaw.
          for(let j=0;j<4;j++){
            const first=P.length/3;
            lip(0x5d2036,(t,h)=>(j+h-4)*.25*dip(t),.0018);
            for(let i=0;i<=18;i++)for(let h=0;h<2;h++){
              const glow=smooth((2.3-j-h)/2.4)*(1-.68*(i/9-1)**2);
              glaze(0x5d2036,0xf78e98,glow,1,(first+i*2+h)*3);
            }
          }
          if(laugh)lip(cream,(t,h)=>-.316*dip(t)*(1-h),.003);
        }else lip(masculine?0x8e594e:0x973b4c,(t,h)=>(h-1)*dip(t),.00135);
        roll(false,skinI>4?0xb76d66:masculine?0xeea28f:0xf78c8f);
        if(!surprise&&!masculine){
          ribbon(mouth,skinI>4?0xe29179:0xffc2aa,8,(u,h)=>{
            const t=.175*u-.086,x=width*t,y=smile(t)-dip(t)-.0043+.0008*u*u+.00185*h*(1-u*u);
            return [x,y,surface(x,y+lipLine)-.19833];
          });
        }
      }else if(mood===1){
        // Bow the top and lower lip independently, curving the teeth and
        // tongue back at the corners of a laughing mouth.
        for(const [tone,y0,y1] of [[cream,.003,-.007],[0x802135,-.007,-.023],[0xfd8893,-.023,-.033]]){
          const steps=6;
          for(let i=0;i<=steps;i++){
            const j=P.length/3,t=2*i/steps-1;
            for(const y of [y1,y0]){
              const h=lerp(y,.012,t*t);
              point(mouth,.049*t,h,.004+(h<0?.57:.31)*h-.005*t*t,tone);
            }
            if(i)I.push(j-2,j,j+1,j-2,j+1,j-1);
          }
        }
      }else if(mood===6){
        orb(mouth,0x812638,0,-.007,-.002,.023,.026,.009,.51);
        if(mid)orb(mouth,0xf89090,0,-.019,-.002,.015,.009,.006,.51);
      }else if(mood===7){
        for(const s of [-1,1])arc(mouth,lips,[s*.034,.004,.002],[s*.018,-.022,-.006],[0,.004,.004],.0053);
      }else if(mood===4)arc(mouth,lips,[-.024,-.013,-.004],[.002,.011,.008],[.022,-.009,-.003],.0052);
      else if(mood===5)arc(mouth,lips,[-.02,-.006,.001],[0,-.009,0],[.021,-.004,.001],.005);
      else ribbon(mouth,0xa24a5b,6,(t,h)=>[.045*t,.008*t*t-.004+.0052*h*(1-.53*t*t),.004-.007*t*t]);
      if(name==='mask')return;
      yield;
      yield* drawLocks(joinRing,sweep,spot,lustre,cheekStart,cheekEnd);
    }
    function* drawLocks(joinRing,sweep,spot,lustre,cheekStart,cheekEnd){
      if(imported){
        partID=3;
        const {p,tri,tails:tailStart}=studentMesh(2+Number(masculine)),start=P.length/3;
        const tucked=tails&&(look&tuckedHair);
        for(let i=0;i<p.length;i+=5){
          if(i&&i%4500===0)yield;
          const x=p[i]*.0001,y=p[i+1]*.0001,z=p[i+2]*.0001,t=sin(.55*p[i+3]);
          // Sweep back from the ties around the outside of the earcups.
          const tail=i/5>=tailStart;
          const clearance=tucked&&tail?.132*smooth((.176-y)/.142)*(.71+.29*smooth((y+.29)/.21)):0;
          point(tail?hair:head,x,y,z-clearance,hairTone);
          finish[finish.length-1]=p[i+3];
          const light=.053*spot((y-.133-.01*t)/.041,0)+.023*smooth((y-.044)/.13);
          glaze(hairTone,lustre,light,p[i+4]*.005);
        }
        for(let i=0;i<tri.length;i++)I.push(start+tri[i]);
        crownSpan=[3*start,3*(start+min(tailStart,p.length/5))];
        fringeShadow(start,cheekStart,cheekEnd);
        return;
      }
      partID=3;
      // A single hairline runs past the temples and ears to the nape.
      // Curl the part into a small, off-centre whorl. Folding the strand
      // coordinate back on itself keeps the fine grain within one byte.
      const count=near?48:mid?16:10,rows=near?10:mid?7:5;
      const hairline=P.length/3+count;
      const crop=style===0&&masculine,swept=crop&&face===3;
      const crown=near&&!staff,partX=swept?-.076:crop?-.021:long?.053:bun?.023:cap?0:.068;
      function comb(a,t){
        const bend=.39*sin(3*a+.75*t)+.18*cos(5*a-1.2*t);
        return Math.round(124+69*Math.asin(sin(4*a+bend)));
      }
      for(let j=0;j<rows;j++){
        const t=max(0,(j-1)/(rows-1)),first=P.length/3;
        for(let i=0;i<count;i++){
          const a=TAU*i/count,u=sin(a),v=cos(a);
          const part=swept?-.285:crop?-.066:brunette?(bun?.1:-.05):.34;
          const fringe=(cap?.028:swept?.098:crop?.059:.056)*smooth((v-.65)/.35)*max(0,1-abs(u-part));
          const rear=smooth((.88-v)/1.25);
          const temple=crown&&!long?(crop||cap?.046:.056)*spot((v-.074)/.31,0):
            crown&&u<0?.017*spot((v-.072)/.274,0):0;
          const rim=(cap?.072:.061)+fringe+temple-(long&&!tails?.061:crop?.205:.221)*smooth((.88-v)/1.87)
            -(crown&&long&&u<0?.04*spot((v-.37)/.262,0):0);
          // Roll the inside edge of the short cut into the nape.
          const taper=crown&&!long;
          const tuck=crop||taper?smooth((.31-v)/1.14)*(1-smooth(t/.46)):0;
          const belt=crop?(j?.99-.11*tuck:.849-.48*tuck):
            taper?(j?1-.081*tuck:.875-.466*tuck):j?1:.875;
          const angle=lerp(Math.asin((rim-.027)/.233),PI/2,t);
          if(crown){
            const flow=cos(10*a+.7*sin(3*a)-.54*cos(5*a)+.66*t);
            const depth=.55*flow+.31*sin(6*a+1.25*t)+.14*cos(17*a);
            const curl=(bun?-.52:.42)*t*t-.12*sin(t*PI)*u;
            const r=belt*cos(angle)*(1+(.012+.028*rear)*depth);
            const root=graduate?0:smooth(t)*t;
            const x=.256*sin(a+curl)*r+partX*root;
            const y=.027+(cap?.201:.231)*sin(angle)+(.008*depth+.004*sin(4*a))*r+
              (j?.007*tuck*flow:.028*tuck);
            const z=-.017+.247*cos(a+curl)*r-(bun?.063:.009)*root;
            // Keep the temple covered where the mortarboard compresses
            // the crown above it. Stay inside the lower band of the cap.
            const pad=graduate?1+.134*smooth((y-.042)/.059)*(1-smooth((y-.15)/.058))*(.56+.44*smooth((v+.65)/.56)):1;
            const fold=cap&&masculine&&!j?1-.39*smooth((.24-v)/.31):1;
            if(taper&&j<3&&v<.135){
              // The inner edge rolls into the lifted jaw. Taper the next
              // two rings to a shallower, broken outline behind the ears.
              const fade=smooth((.135-v)/.42),back=smooth((-.196-v)/.805);
              const ends=.008*back*sin(14*a+.89*sin(5*a))-.004*cos(9*a-.5);
              const edge=-.08-(crop?.052:bun?.035:.041)*back+ends+.002*flow;
              const depth=.218-.117*back*back;
              const w=j===0?.15-.128*back:j===1?depth-.054*back:.222-.065*back;
              const h=j===0?edge+.023:j===1?edge:edge*.745;
              point(head,fold*lerp(x*pad,w*u,fade),lerp(y,h,fade),fold*lerp(z*pad,w*v-.012,fade),hairTone);
            }else point(head,x*pad*fold,y,z*pad*fold,hairTone);
            finish[finish.length-1]=comb(a,t);
            const gleam=exp(-(((y-.14+.014*depth)/.031)**2));
            glaze(hairTone,lustre,(.033+.045*max(0,flow))*gleam,.73+.17*smooth(t*2.2)+.14*depth);
          }else{
            const flow=cos(12*a+(bun?-2.8:2.3)*t+.68*sin(4*a));
            const streak=smooth((flow+.28)/1.28);
            const r=belt*cos(angle)*(1+(.017+.023*rear)*flow);
            const x=.256*u*r,y=.027+(cap?.201:.232)*sin(angle),z=-.017+.247*v*r-(bun?.046:0)*t*t;
            point(head,x,y,z,hairTone);
            if(near)finish[finish.length-1]=Math.round((a+.016*sin(6*a)+.006*t)*37);
            if(near)glaze(hairTone,lustre,(.011+.14*streak)*sin(PI*t)**6,.67+.25*smooth(t*2.2)+.17*flow);
          }
        }
        if(j)joinRing(first,count);
      }
      point(head,crown?partX:0,cap?.228:.259,crown?(bun?-.08:-.026):bun?-.063:-.017,hairTone);
      joinRing(P.length/3-1,count,false,true);
      // Comb the fringe across the forehead from an off-centre part.
      // Each section broadens above the brow then peels into finer ends.
      function tress(k,A,B,C,Z,w,d,axis,detail=false){
        if(detail&&!near)return;
        const curve=new T.CubicBezierCurve3(V(...A),V(...B),V(...C),V(...Z));
        const up=axis?V(...axis):V(),p=V(),q=V(),tan=V(),u=V(),v=V();
        const steps=near?(detail?9:14)-(crop?1:0):mid?5:4,sides=near?(detail?5:7):4;
        // Sweep front locks over the turned collar, leaving the nape tucked
        // inside the hood. The hair at the temple stays anchored to the head.
        if(near&&long&&k===hair&&axis&&axis[2]<.5&&Z[1]<-.25){
          const thick=outfit===2||outfit===0;
          const sweep=outfit===2?.598:outfit===0?.506:graduate?.404:.355;
          curve.v2.z=min(curve.v2.z,-.67*sweep);
          curve.v3.z=-sweep+.025;
          if(thick)curve.v2.y+=.087;
          if(bag===0||bag===3)curve.v3.y=.75*Z[1];
        }
        const sideLock=near&&long&&k===hair&&axis&&axis[2]>.5&&Z[1]<-.3;
        const tucked=sideLock&&(outfit===2||outfit===0||bag===0||bag===3);
        if(tucked){
          // A raised collar or shoulder strap carries the lengths back.
          // Keep the short tendrils in front of the pinna.
          const sign=Math.sign(C[0]),d=outfit===2?.601:outfit===0?.519:.42;
          curve.v1.set(sign*.298,.042,.062);
          curve.v2.set(sign*(.344+abs(Z[0])*.11),-.121,-d*.678);
          curve.v3.set(sign*(.179+abs(Z[0])*.22),Z[1]*.887,-d);
        }else if(sideLock){
          const depth=graduate||outfit===4?.262:bridal?.277:.186;
          const outer=abs(Z[0])>.23;
          curve.v2.z=outer?-.057:.011;
          curve.v2.x+=Math.sign(C[0])*(outer?.098:.065);
          curve.v3.z=max(curve.v3.z,depth+(outer?-.016:.037));
        }
        for(let j=0;j<=steps;j++){
          const t=j/steps,first=P.length/3;
          curve.getPoint(t,p);
          if(sideLock&&!tucked)p.z+=.063*smooth((-p.y-.156)/.143);
          if(!j||j===steps){
            point(near&&k===hair&&!j?head:k,p.x,p.y,p.z,hairTone);
            if(j)joinRing(first,sides,false,true);
            continue;
          }
          curve.getTangent(t,tan);
          if(!axis)up.set(p.x,p.y-.026,p.z+.016);
          u.crossVectors(up,tan).normalize();v.crossVectors(tan,u);
          const size=crop?sin(PI*t)**.78*(1.27-.51*t):
            near?sin(PI*t)**.69*(1.39-.78*t):sin(PI*t)**.61*(1.33-.69*t);
          for(let i=0;i<sides;i++){
            const a=TAU*i/sides,x=cos(a),y=sin(a);
            q.copy(p).addScaledVector(u,w*x*size).addScaledVector(v,d*size*(y-.42*x*x));
            point(near&&k===hair&&t<.31?head:k,q.x,q.y,q.z,hairTone);
            if(near){
              finish[finish.length-1]=Math.round(118+116*x);
              const band=q.y-.127+.39*q.x*q.x-.012*x;
              const sheen=exp(-((band/.024)**2))+.26*exp(-(((band-.055)/.01)**2));
              const tip=smooth((t-.61)/.39);
              const glint=max(y,0)*(.02+.118*sheen+.091*tip);
              glaze(hairTone,lustre,glint,.68+.31*y+.22*x*y-.12*t);
            }
          }
          joinRing(first,sides,j===1);
        }
      }
      for(const s of [-1,1]){
        if(crown&&!long&&!cap){
          // Shorter, finer hairs bridge the combed crown and the nape.
          for(let j=0;j<5;j++){
            const x=.028+.036*j,v=.027*j,h=-.153+.01*j+.008*sin(4.7*j+.63*s);
            tress(head,[s*x,.088,-.19+v*.55],[s*(x+.012),.015,-.23+v],
              [s*(x-.004),h+.032,-.116+v*.59],[s*(x-.017),h,-.035-.004*j],
              .034-.002*j,.023,[s*.5,0,-1],true);
          }
        }
        if(crown&&crop){
          tress(head,[s*.167,.152,.051],[s*.252,.103,.092],[s*.222,.002,.094],
            [s*(swept?.215:.207),swept?-.048:-.062,.083],swept?.031:.036,.018,[s,0,.55],true);
          tress(head,[s*.193,.128,.062],[s*.258,.082,.054],[s*.243,.048,.103],
            [s*(swept?.215:.237),swept?-.004:-.017,.112],.016,.009,[s,0,.67],true);
        }else if(crown&&!long){
          // Start the sideburn under the upper layers. A second, finer
          // end curls behind the first, just clear of the earpiece.
          tress(head,[s*.171,.145,.05],[s*.235,.091,.123],[s*.24,.013,.083],
            [s*.206,-.061,.085],.035,.019,[s,0,.55],true);
          tress(head,[s*.195,.101,.021],[s*.254,.052,.064],[s*.233,.029,.099],
            [s*.22,-.024,.118],.014,.009,[s,0,.67],true);
        }else if(!far&&!long){
          sweep(head,hairTone,[s*.192,.126,.095],[s*.248,.034,.082],
            [s*.219,-.047,.069],.047,.022,[s,0,.34],near?8:5,near?7:5);
        }
        if(bun){
          const side=[s*.58,.16,1],part=.026;
          if(near){
            const root=[.023,.233,.012];
            tress(head,root,[s*.141,.291,.127],[s*.241,.135,.183],[s*.225,.028,.056],.079,.032);
            tress(head,root,[s*.032,.279,.206],[s*.14,.093,.269],[s*.218,.027,.113],.07,.039);
            tress(head,[.025,.222,.077],[s*.042,.209,.237],[s*.05,.102,.261],
              [s*.177,.045,.169],.02,.012,null,true);
            tress(head,[s*.156,.155,.137],[s*.212,.083,.147],[s*.227,-.027,.093],
              [s*.185,-.13,.122],.021,.015,side,true);
          }else sweep(head,hairTone,[part,.194,.099],[s*.078,.139,.299],
            [s*.233,.02,.096],.064,.044,side,6,5);
        }
      }
      // Follow the actual crown rings into the lengths. The edges of
      // each raised section tuck into the underlying hair, and both
      // surfaces use the same joint at the transition behind the ears.
      const lengths=crown?[]:null;
      function layers(){
        const top=8,last=top+lengths.length;
        for(let lock=0;lock<7;lock++){
          const centre=12+lock*4+.7*sin(lock*4);
          const width=(long?2.12:2.45)+.49*sin(2.6*lock);
          let prev;
          for(let j=0;j<last;j++){
            const t=j/(last-1),first=P.length/3,tip=j===last-1;
            const band=j<top?hairline+(top-1-j)*count:lengths[j-top];
            const drift=(long?.76:1.06)*sin(PI*t+.8*lock)-.67*cos(4*t-lock)+
              (bun?1.71*sin(PI*t):swept?-1.09*t:0);
            const lift=sin(PI*(.09+.91*t))**.64;
            for(const f of tip?[0]:[-1,-.27,.34,1]){
              const col=clamp(centre+drift+width*f*lift,10,37.99);
              const idx=Math.floor(col),p=(band+idx)*3;
              const at=i=>lerp(P[p+i],P[p+i+3],col-idx);
              const a=TAU*col/count;
              const h=!j||abs(f)===1?-.009:tip?(long?.004:-.023):(long?.021:cap?.009:.023)*lift;
              const fall=(tip?1:smooth((t-.71)/.29)*.38)*(long?(bag===0||bag===3?.018:.046):bun?.009:crop?.019:.012)*(1+.59*cos(lock*(face===0?1.73:2.19)));
              const tucked=!long&&tip&&cos(a)<-.034;
              const ridge=tucked?-.016:h;
              point(j<=top?head:hair,at(0)+ridge*sin(a),at(1)-(tucked?-.009+.12*fall:fall),at(2)+ridge*cos(a),hairTone);
              finish[finish.length-1]=Math.round(124+72*f);
              const sheen=exp(-(((t-.35+.09*cos(lock))/.12)**2));
              glaze(hairTone,lustre,(.022+.095*sheen)*max(0,1-f*f),.917-.47*f*f+.166*f);
            }
            if(j)for(let i=0;i<3;i++){
              I.push(prev+i,first+(tip?0:i),prev+i+1);
              if(!tip)I.push(prev+i+1,first+i,first+i+1);
            }
            prev=first;
          }
        }
      }
      yield;
      if(tails){
        // Keep the silhouette of the twin tails at street distance.
        for(const side of [-1,1]){
          tress(head,[0,.218,.06],[side*.091,.275,.178],[side*.173,.121,.236],[side*.162,-.008,.162],.075,.034);
          tress(head,[0,.207,.103],[side*.239,.205,.16],[side*.241,.01,.149],[side*.151,-.17,.192],.037,.029);
          tress(hair,[side*.15,.164,-.06],[side*.408,.176,-.159],[side*.496,-.079,-.157],[side*.326,-.331,-.112],.099,.088);
          if(mid)tress(hair,[side*.167,.147,-.022],[side*.319,.14,-.183],[side*.376,-.141,-.196],[side*.254,-.28,-.176],.078,.069);
        }
        tress(head,[0,.226,.084],[-.05,.212,.246],[.08,.105,.281],[-.041,.014,.26],.058,.024);
      }else if(long){
        const part=near?[.048,.225,-.008]:[.053,.222,-.021];
        if(!far)tress(head,part,[-.088,.294,.084],[-.198,.142,.184],[-.215,.016,.094],.073,.028);
        tress(head,part,[-.02,.292,.116],[-.166,.15,.248],[-.187,-.005,.149],.061,.027);
        tress(head,part,[.026,.29,.139],[-.091,.146,.289],[-.161,.016,.188],.054,.026);
        tress(head,part,[.064,.287,.16],[.004,.119,.29],[-.09,.024,.216],.038,.026);
        if(!far)tress(head,part,[.15,.288,.082],[.252,.126,.133],[.226,-.049,.089],.079,.031);
        tress(head,part,[.132,.261,.181],[.18,.112,.237],[.208,-.055,.133],.063,.032);
        tress(head,part,[.091,.257,.172],[.099,.092,.25],[.162,.027,.182],.037,.021);
        tress(head,[.042,.23,.068],[.067,.204,.229],[.044,.092,.243],[.001,.004,.221],.014,.011,null,true);
        tress(head,[.049,.219,.084],[.015,.18,.24],[.042,.077,.267],[-.037,.028,.228],.009,.005,null,true);
        tress(head,[.008,.21,.119],[-.049,.174,.241],[-.069,.108,.252],[-.125,.042,.21],.013,.008,null,true);
        tress(head,[.076,.193,.112],[.09,.168,.249],[.089,.093,.217],[.12,.054,.201],.012,.006,null,true);
        tress(head,[-.084,.201,.108],[-.162,.151,.202],[-.216,.058,.163],[-.173,-.066,.158],.016,.009,null,true);
        if(near)tress(head,[.123,.185,.067],[.253,.083,.147],[.274,-.044,.066],
          [.25,-.125,.079],.03,.018,[.83,0,.49],true);
        if(near&&!graduate&&!bridal){
          arc(head,bronze,[-.205,.055,.156],[-.176,.076,.206],[-.151,.088,.204],.004,5,4);
          arc(head,cream,[-.195,.09,.164],[-.18,.077,.194],[-.164,.053,.202],.0026,4,4);
          blossom([-.178,.075,.192],-.745,.19,.36,.033);
        }
        // Extend the back half of the hairline, sharing vertices at the
        // nape. Only the free lengths move when the student turns or rides.
        const trim=Math.floor(count*.225),width=count-2*trim+1;
        const rows=near?7:mid?5:4;
        const puff=outfit===2,hood=outfit===0;
        let outer=hairline+trim,inner=outer-count;
        for(let j=1;j<=rows;j++){
          const t=j/rows,first=P.length/3;
          if(near)lengths.push(first-trim);
          for(let layer=0;layer<(!near&&j===rows?1:2);layer++)for(let i=0;i<width;i++){
            const a=(i+trim)*TAU/count,u=sin(a),v=cos(a);
            if(near){
              const wave=cos(10*a+.7*sin(3*a)-.54*cos(5*a)+.75*sin(5*t));
              const turn=a+.058*sin(5*t+.3)+.052*cos(3*a)*t;
              const curl=.018*sin(1.9*PI*t)+.021*cos(5*a+t)*t*t;
              const thin=layer*(1-t**5),r=.25+curl+.012*wave-.052*thin-.006*(j===rows);
              const x=r*sin(turn)*(1+.073*t*t);
              const z=-.017+(r-.035*thin)*cos(turn)-.127*t*t;
              const tucked=u<0?smooth((v+.52)/.79)*(1-.69*t):0;
              const cover=u>0?smooth((v+.5)/.76)*smooth(1-t*2.9):0;
              let px=x+.033*tucked+.018*cover,py,pz=z-.109*tucked+.023*cover;
              // Spread the free ends over the back. As the hair turns
              // over the raised collar the sides flatten into a fan.
              const across=1-2*i/(width-1),edge=across*across;
              const waveEnd=.015*wave-.017*cos(6*a+.5)+.018*sin(13*a+1.6);
              if(bag===0||bag===3)py=-(bag===0?.302:.237)*t+(waveEnd+.023*edge)*t*t*t;
              else py=-.555*t+(.104*edge+.018*wave-.024*cos(6*a+.5)+.036*sin(13*a+1.6))*t**4;
              const bend=smooth(((puff?.006:hood?.004:-.011)-py)/(puff?.284:hood?.291:.357));
              const back=(puff?.566:hood?.483:.369)+.044*t*t+(graduate?.073*t:0)+(bag===2&&!bridal?.06*t:0);
              const shell=-back+.067*edge-.012*wave+.046*thin+.012*sin(5*a-t);
              const drift=.022*t*sin(6*t+2*a)+.019*wave*t*t*across;
              px=lerp(px,((bridal?.262:.306)-.058*t*t)*across+drift,.713*bend);
              pz=lerp(pz,shell,bend);
              point(j===1?head:hair,px,py,pz,hairTone);
              finish[finish.length-1]=comb(a,-t);
              const sheen=smooth(1-abs(t-.655+.093*wave)/.218);
              glaze(hairTone,lustre,(.017+.018*wave)*sin(PI*t)**2+.038*sheen,.804+.165*wave-.23*layer);
              continue;
            }
            const wave=cos(12*a+.72*sin(5*t)+.68*sin(4*a));
            const flow=.013*wave+.008*cos(7*a-2*t);
            const curl=.014*sin(1.8*PI*t)+.009*cos(3*a)*t;
            const r=.251+curl+flow-.057*layer-.022*(j===rows);
            const x=r*u,y=-.546*t+(.028*abs(u)+.05*wave)*t**4;
            const z=-.019+(r-.048*layer)*v-.131*t*t;
            point(j===1?head:hair,x,y,z,hairTone);
          }
          const inside=!near&&j===rows?first:first+width;
          for(let i=0;i<width-1;i++){
            const a=outer+i,b=first+i,c=inner+i,d=inside+i;
            I.push(a,b,a+1,a+1,b,b+1,c,c+1,d,c+1,d+1,d);
          }
          const end=width-1;
          I.push(outer,inner,first,outer+end,first+end,inner+end);
          if(j<rows)I.push(inner,inside,first,inner+end,first+end,inside+end);
          outer=first;inner=inside;
        }
        for(const s of [-1,1]){
          const front=[s*.43,.02,1],side=[s,0,.27];
          if(near&&s<0){
            // Tuck one side behind the ear. Keep the tendrils nearest
            // the hairpin fixed while the loose lengths drift freely.
            tress(head,[-.058,.219,.081],[-.254,.146,.148],[-.268,.034,-.021],
              [-.236,-.118,-.122],.044,.027,side);
            tress(hair,[-.119,.207,-.012],[-.286,.14,.027],[-.297,-.155,-.19],
              [-.24,-.425,-.135],.046,.028,side);
            tress(head,[-.157,.116,.164],[-.239,.041,.167],[-.188,-.081,.132],
              [-.161,-.174,.154],.018,.01,front,true);
            tress(head,[-.14,.161,.151],[-.232,.092,.142],[-.247,.045,.099],
              [-.224,-.027,.077],.025,.014,side,true);
            tress(head,[-.194,.1,.117],[-.237,.08,.141],[-.232,-.064,.096],
              [-.188,-.113,.098],.01,.008,front,true);
            tress(hair,[-.191,.071,-.012],[-.313,-.069,-.134],[-.257,-.24,.041],
              [-.139,-.36,-.044],.024,.014,side,true);
            tress(hair,[-.226,.04,-.039],[-.261,-.093,-.104],[-.182,-.147,-.053],
              [-.141,-.195,-.144],.014,.011,side,true);
            tress(hair,[-.221,.053,-.053],[-.234,-.095,-.111],[-.183,-.188,-.141],
              [-.204,-.268,-.104],.016,.011,side,true);
            continue;
          }
          const end=s>0?.142:.115;
          tress(hair,[s*.136,.198,.103],[s*.294,.065,.12],
            [s*.218,-.263,.089],[s*end,-.48,.287],.034,.022,front);
          tress(hair,[s*.144,.209,.064],[s*.335,.064,.063],
            [s*.205,-.305,.029],[s*.299,-.426,.216],.04,.028,front);
          tress(head,[s*.126,.191,.079],[s*.22,.156,.147],
            [s*.248,.021,.053],[s*.198,-.116,.118],.02,.012,front,true);
          tress(hair,[s*.181,.127,.086],[s*.309,-.041,.061],
            [s*.249,-.233,-.107],[s*.295,-.318,-.076],.059,.03,side,true);
          tress(head,[s*.176,.151,.11],[s*.239,.017,.134],
            [s*.191,-.128,.104],[s*.162,-.182,.146],.012,.007,front,true);
          tress(hair,[s*.173,.146,.143],[s*.244,-.041,.136],
            [s*.128,-.226,.118],[s*.178,-.409,.263],.008,.006,front,true);
          tress(hair,[s*.21,.117,.084],[s*.34,-.122,.063],
            [s*.112,-.334,.206],[s*.209,-.499,.284],.018,.01,front,true);
          tress(hair,[s*.186,.15,.048],[s*.371,-.02,.049],
            [s*.182,-.201,-.084],[s*.295,-.289,-.11],.011,.007,side,true);
        }
      }else if(bun){
        if(near){
          // A single set of swept rings turns six sections of hair into
          // the tucked centre. Lean the upper coil back towards the nape.
          const coil=[
            [.235,.71,0],[.257,.85,.17],[.284,.953,.44],[.316,1,.81],
            [.346,.923,1.22],[.369,.704,1.73],[.377,.39,2.31],[.37,.17,2.93]
          ];
          const steps=30,fullness=[.915,1.01,1.044,1.029,.996],shine=[.005,.092,.189,.071,.021];
          point(chignon,0,.219,-.087,hairTone);
          for(let j=0;j<coil.length;j++){
            const [h,r,turn]=coil[j],start=P.length/3,t=j/(coil.length-1);
            for(let i=0;i<steps;i++){
              const a=TAU*i/steps,p=a+turn+.091*sin(3*a+.7*t)+.091*cos(2*a+1.08*t);
              const lobe=i%5,f=fullness[lobe];
              const size=r*f*(1+.038*sin(3*a-1.5*t)+.051*cos(2*a));
              const x=size*sin(p),z=size*cos(p);
              const y=h+.009*x+.018*z+.005*r*sin(3*p+.5)-.022*(1-f);
              point(chignon,.014*t+.117*x,y,-.083-.029*t+.101*z,hairTone);
              finish[finish.length-1]=comb(a,t);
              const gleam=exp(-(((y-.332-.013*x+.008*sin(2*a))/.026)**2));
              const sheen=shine[lobe]*(.18+.82*gleam);
              glaze(hairTone,lustre,sheen,(.46+3.63*(f-.89))*(j===7?.61:1));
            }
            joinRing(start,steps,!j);
          }
          point(chignon,.012,.354,-.113,hairTone);
          joinRing(P.length/3-1,steps,false,true);
          // The gown's veil already has a flower clasp. Give it a narrow
          // ivory band instead of tying a second bow over the comb.
          const satin=bridal?cream:cloth,edge=0xffd88b;
          loft(chignon,satin,[[.217,.085,.079,-.085],[.235,.109,.101,-.086],
            [.249,.108,.103,-.085],[.253,.091,.089,-.085,0,edge]],16,1,false,false);
          if(!bridal){
            // The two loops open out from the pinched knot. The split
            // ends of the ribbon follow the curve of the back of the head.
            const loops=[[.005,.225,.207,.012,.008],[.032,.229,.214,.023,.016],
              [.074,.241,.211,.039,.028],[.099,.244,.194,.044,.021],
              [.111,.245,.185,.042,.011],[.117,.246,.181,.031,0]];
            const ends=[[.009,.222,.207,.012],[.024,.197,.234,.015],
              [.047,.167,.271,.017],[.071,.132,.276,.019],
              [.079,.124,.28,.02],[.084,.118,.282,.02]];
            for(const s of [-1,1]){
              for(let j=0;j<loops.length;j++){
                const [x,y,z,h,d]=loops[j],start=P.length/3;
                for(let i=0;i<12;i++){
                  const a=i*PI/6,u=cos(a),v=s*sin(a);
                  const fold=abs(u)<.1&&v<0;
                  point(chignon,s*(x+.19*h*u),y+h*u+.038*x*s,-z+d*(fold?-.38:v),
                    j===4?highlight:v>0||fold?cuff:cloth);
                }
                if(j)joinRing(start,12);
              }
              for(let j=0;j<ends.length;j++){
                const [x,y,z,w]=ends[j],start=P.length/3,tip=j===ends.length-1;
                for(let i=0;i<8;i++){
                  const a=i*PI/4,u=cos(a),v=sin(a)*s;
                  const flair=j<3?0:.011*(1-abs(u));
                  point(chignon,s*(x+w*u+.003*sin(j+s)-flair*.41),y+.009*s*j/5+.008*u+flair,
                    -z+(tip?0:.003*v)+.004*u*u+(u>.5?.002:0),
                    j===4?edge:u<-.5?cuff:u>.5?highlight:cloth);
                }
                if(j)joinRing(start,8);
              }
            }
            orb(chignon,cuff,0,.226,-.207,.024,.022,.027,0,0,0,7,4);
            for(let i=0;i<5;i++){
              const a=i*TAU/5+.28;
              stamp(chignon,bead,-.012*sin(a),.226+.012*cos(a),-.234,.011,.016,.008,cream,0,0,a);
            }
            orb(chignon,bronze,0,.226,-.241,.009,.009,.008,0,0,0,6,4);
          }
          for(const s of [-1,1]){
            tress(head,[s*.15,.151,.125],[s*.219,.011,.147],[s*.192,-.09,.135],
              [s*.152,-.151,.152],.011,.007,[s*.45,0,1],true);
          }
          tress(head,[.019,.225,.125],[.013,.144,.24],[.022,.1,.254],
            [-.051,.034,.209],.015,.008,null,true);
          if(!graduate&&!bridal){
            arc(head,bronze,[.187,.086,.193],[.172,.124,.225],[.126,.145,.216],.0036,5,4);
            blossom([.162,.118,.218],.64,.29,-.27,.039);
          }
        }else{
          orb(chignon,cloth,0,.227,-.072,.103,.044,.094,0,0,0,9,5);
          orb(chignon,hairTone,0,.289,-.092,.12,.097,.104,0,0,.16,10,6);
        }
      }else if(crop){
        // CC0 VRoid Beta hair, madjin/vrm-samples@e16eb18. Cubics fitted
        // through the strand cross-sections, trimmed clear of the frames.
        if(face===0){
          // HairSample_Male with a lifted crown and two fine split ends.
          tress(head,[-.027,.238,.027],[-.099,.274,.159],[-.127,.122,.239],[-.089,.033,.219],.046,.024);
          tress(head,[-.028,.238,.029],[.07,.284,.141],[-.014,.121,.279],[.093,.041,.213],.054,.027);
          tress(head,[-.022,.238,.025],[.127,.279,.131],[.169,.129,.216],[.229,.017,.118],.058,.027);
          tress(head,[-.021,.238,.027],[-.072,.264,.157],[-.202,.126,.166],[-.245,.018,.089],.049,.025);
          if(near){
            tress(head,[-.006,.238,.028],[-.022,.272,.191],[-.018,.112,.299],[.072,.038,.217],.027,.015,null,true);
            tress(head,[.01,.227,.051],[-.074,.275,.161],[-.029,.095,.281],[-.057,.047,.225],.024,.013,null,true);
            tress(head,[0,.228,.054],[-.092,.273,.168],[-.201,.108,.197],[-.157,.038,.166],.035,.016,null,true);
            tress(head,[.007,.228,.055],[.094,.257,.185],[.19,.081,.206],[.177,.019,.167],.034,.017,null,true);
            tress(head,[-.007,.228,.053],[-.005,.284,.201],[-.057,.097,.284],[-.004,-.003,.233],.032,.015,null,true);
            tress(head,[-.007,.237,.043],[.038,.264,.164],[.141,.105,.258],[.151,.055,.184],.026,.014,null,true);
            tress(head,[-.003,.252,.018],[-.133,.278,.119],[-.211,.189,.064],[-.245,.061,.091],.032,.017,null,true);
            tress(head,[0,.243,.004],[-.152,.289,.067],[-.276,.154,.008],[-.273,.048,-.045],.032,.016,null,true);
            tress(head,[.002,.239,.02],[.171,.279,.112],[.252,.103,.072],[.272,.017,.022],.035,.017,null,true);
            tress(head,[0,.242,-.009],[-.168,.265,-.064],[-.262,.132,-.074],[-.254,.023,-.144],.033,.02,null,true);
            tress(head,[0,.24,-.017],[.156,.264,-.113],[.235,.133,-.129],[.241,.014,-.143],.037,.019,null,true);
            tress(head,[-.029,.235,.018],[.02,.311,.023],[.072,.289,.06],[.132,.243,.067],.016,.008,null,true);
            tress(head,[-.026,.227,.065],[-.116,.264,.173],[-.156,.13,.245],[-.126,.041,.198],.015,.008,null,true);
            tress(head,[.039,.237,.053],[-.054,.244,.201],[-.01,.086,.267],[.044,.033,.221],.013,.007,null,true);
          }
        }else{
          // Sakurada_Fumiriya with a deep part and two finer sweeps.
          tress(head,[-.087,.213,.086],[-.109,.225,.184],[-.089,.116,.243],[-.187,.036,.147],.041,.021);
          tress(head,[-.084,.215,.086],[.048,.307,.187],[.184,.1,.238],[.231,.034,.107],.062,.027);
          tress(head,[-.078,.217,.096],[-.123,.215,.193],[-.192,.085,.162],[-.231,.039,.093],.046,.022);
          tress(head,[-.08,.217,.092],[-.067,.268,.236],[-.012,.101,.302],[.124,.046,.193],.052,.023);
          if(near){
            tress(head,[-.081,.21,.103],[-.073,.218,.208],[-.141,.148,.211],[-.222,.053,.121],.022,.012,null,true);
            tress(head,[-.08,.216,.073],[.098,.307,.164],[.221,.172,.123],[.251,.034,.051],.059,.024,null,true);
            tress(head,[-.081,.212,.094],[.025,.276,.232],[.093,.108,.241],[.176,.049,.155],.03,.014,null,true);
            tress(head,[-.072,.212,.093],[-.134,.198,.178],[-.236,.113,.098],[-.246,.038,.042],.032,.016,null,true);
            tress(head,[-.069,.222,.068],[-.172,.242,.11],[-.246,.114,.046],[-.253,.036,-.031],.04,.021,null,true);
            tress(head,[-.065,.226,.055],[-.196,.222,.118],[-.272,.103,-.048],[-.231,.015,-.122],.034,.018,null,true);
            tress(head,[-.079,.215,.088],[-.018,.299,.207],[.104,.151,.258],[.197,.034,.142],.055,.024,null,true);
            tress(head,[-.079,.212,.097],[.142,.238,.189],[.202,.102,.159],[.235,.007,.104],.034,.015,null,true);
            tress(head,[-.075,.219,.081],[-.079,.208,.208],[-.093,.107,.24],[-.115,.074,.207],.021,.011,null,true);
            tress(head,[-.078,.218,.076],[.156,.302,.097],[.273,.126,-.028],[.236,.053,-.121],.043,.021,null,true);
            tress(head,[-.075,.227,.078],[-.136,.266,.021],[-.233,.172,-.09],[-.194,.059,-.162],.032,.017,null,true);
            tress(head,[-.068,.229,.052],[.054,.315,-.042],[.214,.174,-.176],[.146,.023,-.231],.038,.022,null,true);
            tress(head,[-.084,.212,.092],[-.061,.246,.228],[-.045,.094,.284],[.057,.019,.225],.019,.011,null,true);
            tress(head,[-.079,.205,.083],[-.062,.217,.219],[-.085,.097,.243],[-.015,.067,.223],.013,.007,null,true);
            tress(head,[-.083,.207,.103],[-.031,.293,.197],[.085,.121,.276],[.151,.057,.181],.018,.009,null,true);
          }
        }
      }else if(!cap){
        if(near){
          // Lift the side part at its roots. Shorter sections curve back
          // over each temple, leaving the tips free above the eyebrows.
          const part=[.065,.237,.003];
          tress(head,part,[-.072,.278,.091],[-.228,.149,.158],[-.223,.034,.063],.076,.031);
          tress(head,part,[.041,.253,.197],[-.164,.091,.256],[-.223,.044,.09],.075,.042);
          tress(head,part,[.133,.266,.141],[.229,.137,.19],[.23,-.005,.081],.063,.033);
          tress(head,[.053,.22,.061],[.1,.208,.229],[.13,.071,.225],
            [.204,.026,.128],.042,.026,null,true);
          tress(head,[.064,.213,.068],[.04,.152,.26],[-.049,.082,.258],
            [-.144,.027,.165],.037,.022,null,true);
          tress(head,[.064,.202,.086],[.055,.139,.276],[.013,.075,.257],
            [-.066,.033,.216],.019,.011,null,true);
          tress(head,[.065,.187,.107],[.071,.126,.257],[.081,.064,.234],
            [.139,.035,.181],.015,.01,null,true);
          tress(head,[-.081,.205,.075],[-.199,.234,.151],[-.234,.116,.127],
            [-.236,.007,.021],.022,.013,null,true);
        }else{
          sweep(head,hairTone,[.083,.184,.125],[-.036,.126,.291],
            [-.213,.041,.107],.066,.052,[-.2,.28,1],6,5);
          sweep(head,hairTone,[.052,.19,.127],[.168,.157,.227],
            [.222,.014,.094],.062,.049,[.5,.34,1],5,5);
        }
      }else if(!staff){
        if(near){
          tress(head,[.115,.139,.122],[.047,.136,.233],[-.081,.066,.249],
            [-.216,.019,.074],.05,.03,[-.4,.15,1]);
          tress(head,[.11,.142,.132],[.094,.117,.239],[.026,.053,.245],
            [-.109,.041,.193],.022,.013,[0,.12,1],true);
          tress(head,[.105,.124,.12],[.143,.092,.207],[.18,.05,.152],
            [.204,-.02,.095],.019,.013,[.42,.1,1],true);
        }else sweep(head,hairTone,[.094,.126,.13],[-.046,.091,.284],
          [-.214,.032,.093],.049,.031,[-.4,.15,1],5);
        const panels=[[.103,.259,.25],[.126,.266,.256],[.161,.263,.251],[.211,.24,.22],
          [.253,.18,.17],[.28,.089,.083],[.284,.031,.029]];
        if(near)panels[0].push(0,0,cuff);
        loft(head,cloth,panels,near?24:12);
        orb(head,cuff,0,.113,.234,.206,.017,.137,.095,0,0,near?20:10,6);
        orb(head,stitch,0,.284,0,.023,.012,.023,0,0,0,near?7:9,near?4:5);
        if(mid){
          emblem(head,letters,0,.169,.254,.042,.13);
          orb(head,hairTone,0,.131,-.249,.067,.038,.012,0,0,0,near?10:12,near?5:7);
          bar(head,cuff,[-.072,.119,-.251],[.072,.119,-.251],.013,6);
          if(near){
            for(let i=-1;i<=1;i++)orb(head,stitch,i*.031,.12,-.264,.005,.005,.004,0,0,0,5,3);
            // Cut the seams to the actual cap profile. The stitches on
            // the curved bill are flat ribbons just above its top surface.
            for(const i of [2,5,10,14,19,22]){
              const a=TAU*i/24,u=sin(a),v=cos(a),start=P.length/3;
              for(const [y,w,d] of panels){
                const k=P.length/3;
                for(const s of [-1,1])point(head,(w+.001)*Math.sign(u)*abs(u)**.89+s*.0016*v,
                  y+.0008,(d+.001)*Math.sign(v)*abs(v)**.89-s*.0016*u,cuff);
                if(k>start)I.push(k-2,k-1,k,k-1,k+1,k);
              }
            }
            for(let i=-7;i<7;i++){
              const k=P.length/3;
              for(const a of [i,i+.74])for(const d of [.881,.914]){
                const z=d*cos(a*PI/14);
                point(head,.206*d*sin(a*PI/14),.122-.013*z,.234+.137*z,highlight);
              }
              I.push(k,k+1,k+2,k+2,k+1,k+3);
            }
            for(const s of [-1,1])orb(head,cuff,s*.245,.192,.02,.011,.01,.01,0,0,0,6,3);
          }
        }
      }
      if(crown&&!graduate)layers();
      if(crown)fringeShadow(hairline-count,cheekStart,cheekEnd);
    }
    function fringeShadow(first,cheekStart,cheekEnd){
      // Project the lower edge of the actual fringe into head space.
      // A short penumbra shades the brow and temples. This is baked at
      // fitting time and needs no shadow texture, pass or pose update.
      const edge=new Float32Array(35).fill(.108);
      for(let i=3*first;i<P.length;i+=3){
        const x=P[i],y=P[i+1],z=P[i+2];
        if(y<-.056||y>.144||abs(x)>.202||z<.181-1.82*x*x)continue;
        const u=17+Math.round(x*80);
        edge[u]=min(edge[u],y-.011-.34*max(0,z-.212));
      }
      for(let i=cheekStart;i<cheekEnd;i+=3){
        const x=P[i],y=P[i+1],z=P[i+2];
        if(z<.096||y<-.054||y>.162||abs(x)>.198)continue;
        const u=17+Math.round(x*80);
        const rim=.5*edge[u]+.25*(min(edge[u-1],edge[u]+.026)+min(edge[u+1],edge[u]+.026));
        const f=smooth((y-rim+.032)/.047)*smooth((y+.052)/.039);
        C[i]*=1-.216*f;C[i+1]*=1-.342*f;C[i+2]*=1-.291*f;
      }
    }
    // A cupped enamel flower in the local tangent plane of its hairpin.
    // Each petal has a warm throat, a raised porcelain edge and a back.
    function blossom(origin,bearing,tilt,spin,size){
      const [x,y,z]=origin,s=sin(bearing),c=cos(bearing),u=sin(tilt),v=cos(tilt);
      function at(a,b,d){
        const r=d*v-b*u;
        return [x+size*(c*a+s*r),y+size*(b*v+d*u),z+size*(c*r-s*a)];
      }
      function petal(turn,w,h,leaf){
        const sa=sin(turn),ca=cos(turn),first=P.length/3;
        function vertex(a,b,d,tone){
          point(head,...at(w*a*ca+h*b*sa,h*b*ca-w*a*sa,d),tone);
        }
        const edge=leaf?0xffdc87:0xfffaf3,root=leaf?0xc07a3d:0xe7ad92;
        vertex(0,.46,.26,leaf?bronze:0xffe5d8);
        vertex(0,.51,-.11,root);
        vertex(0,.02,0,root);
        vertex(.26,.44,.09,edge);
        vertex(.28,.77,.17,edge);
        vertex(.12,.99,.24,edge);
        vertex(-.16,.97,.27,edge);
        vertex(-.3,.68,.16,edge);
        vertex(-.24,.39,.08,edge);
        for(let i=0;i<7;i++){
          const a=first+2+i,b=first+2+(i+1)%7;
          I.push(first,a,b,first+1,b,a);
        }
      }
      for(const turn of [spin+.63,spin+3.14])petal(turn,.53,1.19,true);
      for(let i=0;i<5;i++)petal(spin+i*TAU/5,1.11,i%2?.92:1,false);
      orb(head,bronze,...at(0,0,.235),size*.29,size*.29,size*.29,0,0,0,7,4);
      stamp(head,bead,...at(-.091,.093,.48),size*.09,size*.09,size*.09,cream);
    }
    function regalia(){
      if(graduate){
        // Cloth cap, bevelled square mortarboard and the golden tassel.
        loft(mortar,0x262c43,[[.122,.26,.241],[.159,.264,.246],[.227,.229,.225],[.25,.192,.187]],near?24:mid?16:10,.86);
        // A square board with a point over the forehead, as seen from
        // both the front and the oblique graduation-photo camera.
        loft(mortar,0x1f243b,[[.243,.362,.356],[.249,.382,.373],[.274,.382,.373]],4,1);
        loft(mortar,0x30334a,[[.274,.382,.373],[.282,.37,.362]],4,1);
        if(mid)arc(mortar,0x252a41,[-.222,.132,.137],[0,.127,.367],[.222,.132,.137],.012);
        orb(mortar,bronze,0,.29,0,.019,.011,.019,0,0,0,8,5);
        if(near){
          // The stitched edge continues around the back for group photos.
          loft(mortar,0x41455c,[[.13,.265,.248],[.135,.266,.249],[.14,.264,.247]],24,.86);
          bar(mortar,0x995621,[-.286,.183,.171],[-.286,.197,.171],.017,9);
        }
        if(mid){
          arc(mortar,bronze,[0,.297,0],[-.232,.293,.052],[-.287,.278,.108],.006);
          bar(mortar,bronze,[-.287,.278,.108],[-.287,.211,.171],.0055);
          orb(mortar,bronze,-.286,.21,.171,.017,.02,.017);
          loft(mortar,0xf7b94c,[[.088,.024,.018,.171,-.293],[.095,.027,.022,.171,-.293],[.208,.011,.011,.171,-.286]]);
          if(near)for(let j=-2;j<=2;j++)bar(mortar,j%2?0xca8225:0xffdd79,[-.286+.004*j,.192,.183],[-.294+j*.011,.089,.192-.002*j*j],.0036,5);
        }
      }else if(bridal){
        const frost=0xfffaf2,pearl=0xf4e5d4;
        if(near){
          // Pin the first pleats to the comb. Below the crown the cloth
          // shares the moving hair frame so the waves travel together.
          const root=bun?.039:.012,depth=long?.016:0;
          // Height, half width, centre and edge depths, lift at the sides.
          const silk=[
            [.181,.062,.227+root,.218+root,0],
            [.15,.116,.259+root,.219+root,0],
            [.103,.175,.286+.72*root,.209+.71*root,0],
            [.046,.224,.313+.4*root,.196+.53*root,0],
            [-.113,.262,.381,.258,.012],
            [-.217,.275,.439,.328,.025],
            [-.344,.274,.491+depth*.5,.417,.043],
            [-.47,.281,.530+depth*.78,.471,.073],
            [-.584,.294,.551+depth,.489,.112],
            [-.678,.308,.557+depth,.485,.151],
            [-.71,.311,.559+depth,.485,.165],
            [-.722,.312,.559+depth,.484,.168],
            [-.73,.313,.559+depth,.484,.17],
            [-.743,.314,.560+depth,.484,.174]
          ];
          const steps=42,columns=steps+1;
          for(let side=0;side<2;side++)for(let j=0;j<silk.length;j++){
            const [y,w,d,edge,lift]=silk[j],k=j<4?head:hair;
            const open=smooth((.18-y)/.7),lace=smooth((-y-.57)/.16);
            for(let i=0;i<=steps;i++){
              const u=i*2/steps-1,angle=1.18*u,x=sin(angle)/.925;
              const sweep=(1-cos(angle))/.619;
              const wave=cos(7*PI*u+.27*sin(4*PI*u)*open);
              const scallop=sqrt(.5+.5*wave);
              const back=d+(edge-d)*sweep+(.004+.012*open)*wave;
              const tone=j===11?0xf2cf93:i===0||i===steps?pearl:frost;
              const under=side&&j&&j<silk.length-1&&i&&i<steps;
              const X=(w-(under?.002:0))*x,Y=y+lift*x*x-.032*scallop*lace,Z=-back+(under?.003:0);
              point(k,X,Y,Z,tone);
              if(j<10&&i>0&&i<steps)glaze(0xe0d4de,frost,.68+.29*wave,side?.91:1);
              if(j&&i){
                const b=P.length/3-1,a=b-columns;
                if(side)I.push(a-1,b-1,a,a,b-1,b);
                else I.push(a-1,a,b-1,a,b,b-1);
              }
            }
          }
          // A porcelain comb gathers both layers below the bun.
          const z=-.231-root;
          bar(head,bronze,[0,.176,z+.047],[0,.187,z-.003],.011,6);
          for(const s of [-1,1]){
            arc(head,bronze,[0,.184,z],[s*.077,.211,z-.004],[s*.11,.147,z+.017],.005,7,5);
            stamp(head,bead,s*.086,.174,z+.006,.012,.013,.012,frost);
          }
          blossom([0,.189,z],PI,.623,.17,.059);
        }else{
          orb(head,0xeaded7,0,-.058,-.242,.276,.285,.092,.141);
          orb(hair,0xe8d9d3,0,-.325,-.258,.281,.324,.108,.092);
          if(mid){
            for(let k=-3;k<=3;k++){
              const x=k*.078,y=-.561+.016*k*k,z=-.299+.004*k*k;
              orb(hair,frost,x,y,z,.061,.078,.056,0,0,.09*k,9,6);
            }
            for(const side of [-1,1]){
              orb(head,frost,.237*side,.025,-.111,.043,.201,.115,.292,0,side*.047);
              orb(hair,pearl,.25*side,-.285,-.169,.049,.248,.086,.187);
              arc(head,bronze,[.219*side,.113,.095],[.153*side,.19,.238],[0,.192,.222],.008);
            }
          }
        }
        if(mid){
          if(near){
            // Trace the high points of the fringe on each hairstyle.
            // Bend both ends under the flowers at the temples.
            const gilt=0xf1b65e,light=0xffdf92;
            function mount(a,h=0,d=0){
              const f=abs(a);
              const r=bun?.241+.025*smooth((f-.018)/.35)+.009*smooth((f-.72)/.19):
                long?.248+.025*smooth((a-.23)/.48)+.014*smooth((-a-.75)/.34):
                .238+.016*smooth((f-.09)/.42)+.017*smooth((a-.53)/.28);
              const room=(long?.006:masculine?.013:bun?.024:.028)*(1-smooth((f-.33)/.56));
              const radius=r+room-.26*h+d-.04*smooth((f-1.03)/.21);
              return [sin(a)*radius,.17-.028*a*a+h,cos(a)*radius];
            }
            for(let j=-12;j<=12;j++){
              const start=P.length/3,a=j*.103;
              for(const [h,d,c] of [[-.008,-.009,0xbd7131],[-.005,.004,gilt],
                [.002,.007,light],[.006,.002,0xffedba],[.005,-.011,0xcd873a]])
                point(head,...mount(a,h,d),c);
              if(j>-12)for(let i=0;i<5;i++){
                const x=start+i,y=start+(i+1)%5;
                I.push(x-5,x,y-5,y-5,x,y);
              }
            }
            for(const s of [-1,1]){
              const wire=(a,h,b,y,c,k,r=.0039)=>arc(head,gilt,mount(s*a,h),
                mount(s*b,y),mount(s*c,k),r,5,5);
              wire(0,.003,.212,.045,0,.094,.0048);
              wire(.097,.034,.159,.046,.265,.068);
              wire(.265,.068,.406,.018,.241,0);
              wire(.33,.026,.421,.048,.532,.044);
              wire(.532,.044,.614,.004,.48,0);
              wire(.56,.018,.655,.036,.77,.016,.0032);
              for(const [a,h,r] of [[.265,.067,.013],[.532,.044,.011],[.77,.016,.012]])
                orb(head,frost,...mount(a*s,h),r,r*1.08,r,0,0,0,8,5);
              blossom(mount(s*.949,0,.005),s*.836,.27,.36*s,.039);
            }
            // Cut the aquamarine on both faces. The high, cool facets
            // pick up a small reflection just inside the gold setting.
            const [,y,z]=mount(0,.046,.003),back=P.length/3;
            const facets=[[0,.04,0xb6fbff],[-.011,.02,0x8fdff0],[-.018,0,0x469ecd],[-.014,-.017,0x79deed],
              [0,-.037,0x4e99c5],[.014,-.017,0x399aba],[.018,0,0x7de5f6],[.011,.02,0x5fb3d6]];
            point(head,0,y,z-.011,0x5995b9);
            for(const [x,h,c] of facets)point(head,x,y+h,z-.26*h,c);
            for(const [x,h] of facets)point(head,.57*x,y+.51*h,z+.012-.13*h,h>=0?0xe2ffff:0x78d6f4);
            point(head,0,y,z+.016,0x97e8f2);
            for(let i=0;i<8;i++){
              const a=back+1+i,b=back+1+(i+1)%8;
              I.push(back,b,a,a,b,a+8,b,b+8,a+8,back+17,a+8,b+8);
            }
            const flash=P.length/3;
            point(head,-.005,y+.014,z+.01,0xffffff);
            point(head,-.01,y+.008,z+.01,0xbff8ff);
            point(head,-.007,y+.003,z+.014,0xffffff);
            point(head,-.004,y+.009,z+.012,0xffffff);
            I.push(flash,flash+1,flash+2,flash,flash+2,flash+3);
            orb(head,frost,...mount(0,.094),.01,.011,.01,0,0,0,7,4);
            orb(head,frost,...mount(0,.007,.006),.009,.009,.009,0,0,0,7,4);
          }else{
            for(let k=-3;k<=3;k++){
              const x=k*.044,y=.269-.025*abs(k),z=.223-.006*k*k;
              bar(head,bronze,[x,.184-.004*k*k,z],[x,y,z],.005);
              orb(head,k?frost:0xc4edfa,x,y,z,.016,.019,.015);
              if(k<3)bar(head,bronze,[x,y-.011,z],[x+.044,.184-.004*(k+1)**2,.223-.006*(k+1)**2],.0045);
            }
          }
        }
      }
    }
    function drawBag(){
      const heavy=outfit===2,more=heavy?.053:0;
      if(bag===1)return;
      if(bag===2){
        // A broad webbing sling bends over the shoulder and wraps the
        // shirt front. Clear the folded lapels, bib and padded jacket.
        const leather=0x955737,canvas=0xe2ae71;
        const rise=heavy?.021:0,edge=heavy?.022:0;
        const front=heavy?.044:graduate?.037:outfit===4||bridal||outfit===6?.022:.008;
        const back=graduate?.059:bridal?.031:heavy?.027:0;
        const x=-.194-edge;
        if(reduced){
          cushion(trunk,leather,x,.015,-.066,.116,.213,.236);
          cushion(trunk,canvas,x-.036,.075,-.066,.076,.094,.243);
          arc(trunk,leather,[x,.084,.048],[.036,.259,.263+front],[.14,.441,.088+more],.019);
          arc(trunk,leather,[x,.084,-.178],[.074,.279,-.206-back],[.14,.441,.088+more],.019);
          return;
        }
        loft(trunk,leather,[
          [-.089,.033,.091,-.066,x],[-.072,.056,.118,-.066,x],
          [.046,.059,.123,-.066,x],[.116,.05,.116,-.066,x]
        ],near?12:8,.46);
        loft(trunk,canvas,[
          [.007,.042,.088,-.066,x-.018],[.025,.051,.121,-.066,x-.018],
          [.105,.05,.122,-.066,x-.018],[.127,.04,.111,-.066,x-.018]
        ],near?12:8,.4);
        if(mid){
          loft(trunk,leather,[
            [.079,.019,.015,.033,x],[.117,.023,.017,.085+edge,-.16-edge],
            [.166,.026,.012,(outfit===7?.148:.124)+front*.77,-.108],
            [.208,.027,.011,(outfit===7?.154:.141)+front*.82,-.069],[.265,.029,.012,.153+front,-.01],
            [.352,.026,.013,.136+front,.074],[.41,.023,.012,.097+front,.124],
            [.435+rise,.021,.014,.068+more,.139]
          ],8,.55);
          arc(trunk,leather,[.132,.405+rise,.094+front],[.16,.532+rise,-.013],[.128,.406+rise,-.102-more],.02,7,6);
          loft(trunk,leather,[
            [.073,.022,.015,-.176,x],[.126,.027,.012,-.157-back*.6,-.143],
            [.211,.029,.011,-.159-back,-.058],[.278,.028,.012,-.154-back,-.001],
            [.361,.026,.011,-.139-back*.61,.086],
            [.431+rise,.021,.013,-.089-more,.132]
          ],8,.55);
          cushion(trunk,leather,x-.067,.051,-.066,.018,.104,.042);
          orb(trunk,bronze,x-.079,.018,-.066,.009,.015,.016,0,0,0,7,4);
          if(near){
            for(const s of [-1,1])bar(trunk,leather,[x,.126,.082*s-.066],[x-.067,.103,.082*s-.066],.006,5);
            bar(trunk,bronze,[.009,.322,.155+front],[.045,.283,.155+front],.0054,6);
            bar(trunk,bronze,[-.009,.301,.161+front],[.027,.262,.161+front],.0054,6);
          }
        }
        return;
      }
      const trail=bag===3;
      const fabric=trail?0x395d57:brunette?0x996247:0x344762;
      const seam=trail?0x293d37:brunette?0x70412d:navy;
      const pocket=trail?0x628677:brunette?0xc48b61:0x536f8f,depth=trail?.039:0;
      if(near){
        // The canvas tapers towards the shoulder yoke. Leave the front
        // panel broad enough for the embroidered patch and zip pocket.
        const z=-.166-more-depth,w=.152+depth*.5,d=.0775+depth*.5;
        loft(trunk,fabric,[[-.001-depth*.5,w*.77,d*.79,z],[.019-depth*.5,w,d,z],
          [.16,w,d*1.05,z],[.295,w*.962,d,z],[.346+depth*.4,w*.85,d*.924,z],
          [.381+depth*.5,w*.61,d*.75,z],[.39+depth*.5,w*.38,d*.633,z]],16,.592);
        arc(trunk,seam,[-.053,.38,z],[0,.477+depth,z],[.053,.38,z],.01,6,5);
      }else cushion(trunk,fabric,0,.194,-.166-more-depth,.304+depth,.39+depth,.155+depth);
      if(!mid)return;
      const back=-.24-more-depth*1.5;
      loft(trunk,pocket,[[.042,.093,.016,back],[.055,.118,.031,back],[.098,.123,.034,back],
        [.18,.119,.032,back],[.208,.096,.022,back]],near?12:8,.47);
      cushion(trunk,cream,0,.28,back-.006,.139,.061,.023);
      if(near){
        // Reverse the horizontal axis for the embroidery on the rear.
        stitched(.262,back-.02,navy,-.643);
        arc(trunk,seam,[-.107,.16,back-.027],[0,.175,back-.043],[.107,.16,back-.027],.0046,8,5);
        for(const s of [-1,1]){
          arc(trunk,seam,[s*.142,.16,back+.028],[s*.134,.37,back-.013],
            [s*.039,.386+depth*.5,back+.026],.005,6,5);
        }
        // A reflective strip and a little enamel mountain on the pocket.
        bar(trunk,cream,[-.09,.087,back-.033],[.09,.087,back-.033],.0045,5);
        for(const s of [-1,1])bar(trunk,cream,[.058+s*.024,.109,back-.035],[.058,.135,back-.035],.0043,4);
        stamp(trunk,bead,.028,.133,back-.036,.009,.009,.006,bronze);
      }else if(!reduced)cushion(trunk,cloth,0,.28,back-.019,.089,.019,.008);
      bar(trunk,bronze,[-.083,.164,back-.032],[-.074,.122,back-.043],.007);
      // Follow the outer face of wide formal lapels and the gathered tulle.
      const wide=graduate||outfit===4||outfit===6||bridal;
      const shoulderX=wide?.153:.139,shoulderZ=wide?.153:.113+more;
      for(const s of [-1,1]){
        arc(trunk,fabric,[s*.108,.349,-.173-more],[s*shoulderX,.566+more,.035+more],[s*shoulderX,.345,shoulderZ],.024,near?9:5);
        if(reduced){
          arc(trunk,fabric,[s*shoulderX,.35,shoulderZ],[s*.132,.185,.149+more],[s*.175,.105,.008],.018);
        }else{
          // Wrap the webbing around the waist into the lower corners
          // of the pack. Raising an elbow reveals this entire section.
          const side=heavy?.221:outfit===6?.192:.182;
          const anchor=near?[
            [.032,.012,.028,-.162-more,s*(.123+depth*.5)],
            [.05,.014,.033,-.12-more,s*(side-.023)],
            [.069,.014,.036,-.071-more*.6,s*(side-.005)]
          ]:[];
          loft(trunk,fabric,[
            ...anchor,[.097,.014,.035,.002,s*side],
            [.153,.017,.022,.084+more,s*(heavy?.182:.161)],
            [.221,.021,.012,.115+more,s*.141],[.264,.023,.014,.126+more,s*.14],
            [.296,.024,.014,wide?.14:.127+more,s*(wide?.145:.139)],
            [.329,.023,.014,wide?.151:.121+more,s*(wide?.151:.139)],
            [.361,.022,.015,shoulderZ,s*shoulderX]
          ],near?8:6,.5);
          for(const t of [-1,1])bar(trunk,bronze,[s*.14+t*.021,.238,.138+more],[s*.14+t*.021,.27,.138+more],.004,4);
          for(const y of [.238,.27])bar(trunk,bronze,[s*.14-.023,y,.14+more],[s*.14+.023,y,.14+more],.004,4);
          if(near&&!wide)bar(trunk,pocket,[s*.138,.278,.14+more],[s*.138,.354,.128+more],.004,5);
        }
        if(trail){
          cushion(trunk,0xceb883,s*.166,.113,-.2-more,.073,.157,.098);
          bar(trunk,0xbab89f,[s*.163,.17,-.201-more],[s*.163,.266,-.201-more],.031,9);
          bar(trunk,navy,[s*.163,.254,-.201-more],[s*.163,.277,-.201-more],.026,9);
        }
      }
      if(trail){
        bar(trunk,0xcb9160,[-.169,.019,back],[.169,.019,back],.054,12);
        for(const x of [-.1,.1])bar(trunk,0x695850,[x-.014,.019,back],[x+.014,.019,back],.057,12);
      }
    }
    function stitched(y,z,colour,scale=1){
      if(!near){bar(trunk,colour,[-.069,y+.02,z],[.069,y+.02,z],.015);return}
      // Raised D U T embroidery, following the curvature of the chest.
      const size=abs(scale),r=.006*size,point=(x,a)=>[x*scale,y+a*size,z-(scale<0?.92:1.84)*x*x*scale];
      const text=(x,a,X,b)=>bar(trunk,colour,point(x,a),point(X,b),r,5);
      text(-.07,.001,-.07,.052);
      arc(trunk,colour,point(-.07,.052),point(-.007,.029),point(-.07,.001),r,8,5);
      text(-.016,.052,-.016,.018);text(.016,.052,.016,.018);
      arc(trunk,colour,point(-.016,.018),point(0,-.01),point(.016,.018),r);
      text(.039,.048,.079,.048);text(.059,.048,.059,0);
    }
    // Gold DUT embroidery along the flared sleeve, repeated around the
    // circumference. Align strokes to the curvature of the fabric.
    function cuffLetters(k){
      for(let n=0;n<3;n++){
        function point(x,y){
          const a=n*TAU/3+x*.145,r=.099+y*.0014;
          return [r*sin(a),-.208+y*.009,r*cos(a)];
        }
        const stroke=(x,y,u,v)=>bar(k,bronze,point(x,y),point(u,v),.0029,4);
        stroke(-5,0,-5,4);
        stroke(-5,4,-3.4,4);stroke(-3.4,4,-2.5,3.1);stroke(-2.5,3.1,-2.5,.9);
        stroke(-2.5,.9,-3.4,0);stroke(-3.4,0,-5,0);
        stroke(-1,4,-1,0);stroke(-1,0,1,0);stroke(1,0,1,4);
        stroke(2.5,4,5,4);stroke(3.75,4,3.75,0);
      }
    }
    function academicHood(){
      // DLUT graduation photographs, June 2024, frames 13 and 16.
      // The gold border narrows into a V in front. The hood hangs in a
      // longer rounded point down the back, clear of the backpack straps.
      const gold=0xffda4d,embroidery=0xac76a8;
      if(bag===1||bag===2){
        loft(trunk,stole,[
          [.092,.016,.009,-.198],[.143,.074,.016,-.197],[.253,.12,.023,-.178],
          [.372,.156,.028,-.127],[.423,.158,.028,-.079],[.439,.138,.026,-.055]
        ],near?16:9,.68);
        for(const u of [-1,1]){
          loft(trunk,gold,[
            [.094,.005,.004,-.206,u*.006],[.148,.016,.007,-.211,u*.045],
            [.246,.019,.009,-.199,u*.078],[.371,.02,.01,-.154,u*.098],
            [.438,.024,.011,-.093,u*.101]
          ],near?11:6,.67);
          if(near)arc(trunk,embroidery,[u*.11,.293,-.18],[u*.126,.33,-.172],[u*.113,.358,-.153],.004);
        }
      }
      for(const u of [-1,1]){
        loft(trunk,stole,[
          [.182,.008,.01,.134,u*.006],[.236,.037,.015,.152,u*.045],
          [.316,.05,.015,.132,u*.099],[.387,.051,.019,.092,u*.137],
          [.429,.041,.023,.044,u*.136],[.443,.039,.023,-.009,u*.13],
          [.447,.037,.016,-.056,u*.124]
        ],near?14:9,.54);
        loft(trunk,gold,[
          [.223,.011,.008,.163,u*.009],[.252,.025,.009,.166,u*.028],
          [.328,.024,.009,.151,u*.073],[.393,.025,.011,.128,u*.109],
          [.433,.025,.013,.104,u*.11],[.451,.024,.013,.048,u*.103],
          [.448,.023,.013,-.065,u*.098]
        ],near?12:7,.67);
        if(mid){
          arc(trunk,0x74669a,[u*.043,.22,.169],[u*.112,.291,.158],[u*.174,.392,.096],.004);
          if(near)for(let i=0;i<3;i++){
            const x=u*(.07+.036*i),y=.247+.051*i,z=.17-.016*i;
            for(let n=0;n<4;n++)orb(trunk,embroidery,x+.008*cos(n*PI/2),y+.008*sin(n*PI/2),z,.0048,.005,.004,0,0,0,5,3);
          }
        }
      }
      if(mid){
        orb(trunk,bronze,.107,.178,.106,.031,.032,.012,0,.49);
        orb(trunk,navy,.112,.178,.117,.022,.023,.006,0,.49);
        emblem(trunk,bronze,.115,.178,.123,.018);
      }
    }
    // Skin in a common coordinate system. The rim under the ears is taken
    // straight from the head. Interpolate the lower neck to the garment.
    function fitCollar(first,count){
      const {start,mesh,weights}=collar;
      const height=outfit===2?.599:.59,n=mesh.rim.length;
      const bottom=P.length/3;
      for(let i=0;i<count;i++){
        const j=(first+i)*3;
        point(neckRoot,P[j]/headWidth[face],(P[j+1]-height)/(.476*headHeight[face]),
          (P[j+2]-headDepth)/.456,skin);
        for(let k=0;k<3;k++)C[C.length-3+k]=C[j+k];
      }
      let previous=mesh.rim.map(i=>start+i);
      for(let j=1;j<=4;j++){
        const t=j/5,ring=[];
        for(let i=0;i<n;i++){
          const a=3*(start+mesh.rim[i]),v=count*i/n,h=Math.floor(v);
          const b=3*(bottom+h),c=3*(bottom+(h+1)%count);
          function at(k){
            const p=lerp(P[b+k],P[c+k],v-h);
            return lerp(P[a+k],p,k===1?t:t*(.19+.81*t));
          }
          const index=P.length/3;
          ring.push(index);
          weights.push([index,Math.round(mesh.gain[i]*(1-smooth(t)))]);
          point(neckRoot,at(0),at(1),at(2),skin);
          const front=cos(i*TAU/n),shade=(1-t)*(.61+.16*front);
          glaze(skin,skinShadow,shade+.082*(1-front),.8+.2*t);
        }
        for(let i=0;i<n;i++){
          const k=(i+1)%n;
          I.push(ring[i],ring[k],previous[i],ring[k],previous[k],previous[i]);
        }
        previous=ring;
      }
      // Connect to the 16, 20 or 24 stitches around the opening.
      for(let i=0,j=0;i<count||j<n;){
        const a=bottom+i%count,b=previous[j%n];
        if((i+1)*n<=(j+1)*count)I.push(a,bottom+(++i)%count,b);
        else I.push(a,previous[(++j)%n],b);
      }
    }
    function neck(count=8){
      if(reduced){
        loft(trunk,skin,[[.422,.079,.064],[.581,.04,.045,.007]],6);
        return;
      }
      // Fan the neck out over the shoulders. The front descends to the
      // sternum, while the nape rises behind the jaw. The wedding dress
      // shows the collarbones so it shares this surface with the neck.
      const clavicle=bridal&&!far;
      const opening=varsityTop?[.483,.072,.067,0,.044]:outfit===0?[.483,.06,.057,-.001,.04]:
        outfit===2?[.496,.053,.05,0,.021]:
        outfit===1||outfit===7?[.482,.059,.055,0,.033]:[.482,.058,.055,0,.023];
      const sections=[
        ...(clavicle?[[.355,.154,.112,0,0],[.398,.178,.122,0,.001],
          [.432,.154,.111,0,.009],[.451,.109,.088,-.001,.013],
          [.457,.087,.071,-.001,.019],[.476,.063,.055,-.002,.022]]:
          near?[opening]:[[.402,.109,.079,0,.009],opening]),
        [.502,.047,.048,-.002,.018],[.522,.043,.046,.002,.012],
        [.544,.046,.047,.008,.007],[.583,.042,.043,.012,0]
      ];
      if(collar)sections.length=clavicle?6:1;
      const rim=P.length;
      for(let j=0;j<sections.length;j++){
        const [height,w,d,z,drop]=sections[j],first=P.length/3;
        for(let i=0;i<count;i++){
          const a=i*TAU/count,u=sin(a),v=cos(a),front=max(0,v);
          const y=height-drop*front*front;
          const hollow=near?front**4*.003*smooth((.49-y)/.06):0;
          const taper=near&&!staff&&!masculine?1-.1*smooth((height-.49)/.022):1;
          const throat=staff?0:smooth((height-.489)/.04)*(.001+.005*front);
          point(trunk,w*u*taper,y,z+throat+d*v*(.59+.41*taper)-hollow,skin);
          if(near){
            const shade=smooth((y-.476)/.041);
            const occlusion=.805*shade+.16*(1-front);
            const tendon=.05*exp(-(((abs(u)-.54-.16*v)/.17)**2+((y-.482)/.028)**2));
            const light=1+tendon-.264*shade;
            glaze(skin,skinShadow,occlusion,light);
          }
          if(j){
            const a=first-count+i,b=first-count+(i+1)%count;
            I.push(a,b,a+count,b,b+count,a+count);
          }
        }
      }
      if(collar)fitCollar(P.length/3-count,count);
      return rim;
    }
    // One continuous pleated surface from waist to hem. Let the folds
    // flatten naturally as they approach the waistband. The binding
    // shares every ridge, even when the skirt is gathered over the lap.
    function skirt(base,trim){
      const flare=bridal?.383:.263;
      const folds=near?(bridal?16:14):mid?5:3,count=folds*4;
      const shade=bridal?0xe3cbb7:0x191e31,light=bridal?0xfffcf7:0x30374e;
      const border=bridal?0xe0bc86:0x555066;
      const rows=near?[
        [-.475,flare-.004,.219,trim],[-.469,flare,.227,trim],[-.459,flare+.002,.23,border],
        [-.453,flare,.229,trim],[-.446,flare,.228],[-.397,flare*.967,.223],
        [-.275,flare*.812,.195],[-.132,bridal?.246:.219,.169],
        [-.063,.198,.153],[.017,.181,.14],[.049,.154,.115]
      ]:[
        [-.475,flare,.228,trim],[-.456,flare,.23,trim],[-.438,flare,.227],
        [-.275,flare*.812,.195],[-.104,.217,.166],[.044,.157,.121]
      ];
      // Seen end-on when seated, a recessed lining closes the folded
      // rim. Give it its own normals so it cannot darken the outer hem.
      const centre=P.length/3;
      point(hem,0,-.464,0,shade);
      for(let row=-1;row<rows.length;row++){
        const [y,w,d,edge]=rows[max(0,row)];
        const start=P.length/3,fall=smooth((.022-y)/.438);
        for(let i=0;i<count;i++){
          const a=i*TAU/count,fold=fall*cos(a*folds);
          const tone=edge||(i%4===2?shade:i%4===0?light:base);
          point(hem,(w+.012*fold)*sin(a),y-(bridal?.005:0)*fold,(d+.013*fold)*cos(a),tone);
          const j=start+i,k=start+(i+1)%count;
          if(row<0)I.push(centre,k,j);
          if(row>0)I.push(j-count,k-count,j,k-count,k,j);
        }
      }
    }
    function bowTie(y,z){
      // Folded grosgrain wings widen away from the knot. Keep the darker
      // pinches on the inside, away from a suit's red lapel flower.
      for(const s of [-1,1]){
        loft(trunk,graduate?0xb52340:0x90223a,[
          [y-.033,.008,.007,z-.008,s*.067],[y-.021,.035,.014,z-.002,s*.043],
          [y,.039,.015,z,s*.042],[y+.023,.034,.014,z-.002,s*.044],
          [y+.035,.008,.006,z-.008,s*.067]
        ],near?9:6,.57);
        if(near)for(const t of [-1,1])bar(trunk,t>0?0xd94855:0x752033,
          [s*.014,y+t*.003,z+.014],[s*.057,y+t*.014,z+.012],.0028,4);
      }
      cushion(trunk,graduate?0xe14950:0xb43141,0,y,z+.017,.039,.042,.023);
    }
    // Short, raised strips of fabric. The ridge and both edges follow
    // the same cloth surface, including at the corners of a letter.
    function binding(tone,path,r,surface,closed=false){
      const first=P.length/3,n=path.length;
      for(let i=0;i<n;i++){
        const [x,y]=path[i],p=path[i?i-1:closed?n-1:0],q=path[i<n-1?i+1:closed?0:i];
        const from=1/(Math.hypot(x-p[0],y-p[1])||1),to=1/(Math.hypot(q[0]-x,q[1]-y)||1);
        const dx=(x-p[0])*from+(q[0]-x)*to,dy=(y-p[1])*from+(q[1]-y)*to;
        // Mitre the corners, capping the join at an acute bend.
        const k=(closed||i>0&&i<n-1)?2*r/max(1.2,dx*dx+dy*dy):r;
        for(const u of [-1,0,1]){
          const X=x+u*dy*k,Y=y-u*dx*k;
          point(trunk,X,Y,surface(X,Y)+(u?0:r*.26),tone);
        }
        if(i||closed)for(let j=0;j<2;j++){
          const a=first+3*((i+n-1)%n)+j,b=first+3*i+j;
          I.push(a,a+1,b,a+1,b+1,b);
        }
      }
    }
    function varsity(y){
      const face=(x,h)=>.1385+.044*(h-.225)-1.88*x*x;
      const stroke=(path,loop=false)=>{
        const edge=path.map(([x,h])=>[x,y+h+.004-.71*x*x]);
        binding(cuff,edge.map(([x,h])=>[x,h-.0027]),.007,(x,h)=>face(x,h)-.0014,loop);
        binding(letters,edge,.0064,face,loop);
      };
      stroke([[-.081,0],[-.081,.054],[-.057,.054],[-.047,.048],[-.042,.04],
        [-.042,.014],[-.047,.006],[-.057,0]],true);
      stroke([[-.018,.059],[-.018,.011],[-.008,0],[.008,0],[.018,.011],[.018,.059]]);
      stroke([[.036,.052],[.084,.052]]);
      stroke([[.06,.052],[.06,-.005]]);
    }
    // A patch curves around the torso. Fold the edges into the
    // garment and let the corners rise independently of the centre.
    function patchFront(rows,curve,offset=0){
      const span=[-1,-.91,-.48,0,.48,.91,1];
      for(let j=0;j<rows.length;j++){
        const [y,w,z,tone,lift=0]=rows[j];
        for(const u of span){
          const x=offset+u*w,i=P.length/3;
          point(trunk,x,y+lift*u*u,z-curve*x*x-(abs(u)===1?.01:0),tone);
          if(j&&u!==-1){
            const a=i-span.length;
            I.push(a-1,a,i-1,a,i,i-1);
          }
        }
      }
    }
    // A continuous satin strip turns around each bow loop. The valley
    // at the knot opens into two soft ridges at the folded end.
    function ribbonBow(side,rear){
      const length=rear?.136:.084,height=rear?.043:.029,depth=rear?-.181:.157;
      const rows=[[.05,.37,.009],[.42,.77,.019],[.86,1,.014],[1,.91,.006],
        [.99,.82,-.005],[.68,.64,-.012],[.08,.31,.001]];
      for(let j=0;j<rows.length;j++){
        const [t,width,d]=rows[j];
        for(let i=0;i<5;i++){
          const v=i*.5-1,x=side*t*length*(1-.065*v*v*t);
          const rise=(rear?.074:.06)+t*height*.23;
          const ridge=i%2?.005:i===2?-.004:-.002;
          const z=depth+(rear?-1:1)*(d+(j<4?ridge:0)-x*x*.82);
          point(trunk,x,rise+v*width*height,z,j<4?(i%2?highlight:cloth):cuff);
          if(i&&j){
            const n=P.length/3-1;
            if((side<0)===rear)I.push(n-6,n-1,n-5,n-5,n-1,n);
            else I.push(n-6,n-5,n-1,n-5,n,n-1);
          }
        }
      }
    }
    // The armhole turns around a closed shoulder. The pivot sits under
    // its cap, so an arm can swing through without opening the side seam.
    let deltoids;
    function armhole(s,start){
      const ring=near?[
        [.169,.295,0],[.162,.304,.045],[.145,.323,.076],[.123,.352,.096],
        [.114,.386,.092],[.115,.414,.078],[.116,.434,.064],[.118,.453,.039],
        [.121,.461,0],[.121,.454,-.039],[.12,.44,-.064],[.118,.419,-.079],
        [.117,.386,-.092],[.123,.352,-.096],[.145,.323,-.076],[.162,.304,-.045]
      ]:[
        [.167,.295,0],[.141,.323,.076],[.114,.386,.092],[.114,.42,.078],[.119,.449,.046],
        [.119,.461,0],[.119,.449,-.046],[.114,.42,-.078],[.114,.386,-.092],[.143,.323,-.076]
      ];
      const rows=near?[
        [-.003,1.04,1.042,letters],[.004,1.036,1.037,letters],
        [.014,.963,.979,letters],[.014,.946,.961,skin],
        [.03,.86,.842,skin]
      ]:[[-.011,.978,.98,letters],[.017,.98,.954,letters],[.017,.922,.92,skin],[.061,.59,.53,skin]];
      const first=P.length/3,n=ring.length;
      for(let j=0;j<rows.length;j++){
        const [shift,height,depth,tone]=rows[j];
        for(let i=0;i<n;i++){
          const [x,y,z]=ring[i];
          const shoulder=lerp(x,.123,smooth((shift-.017)/.038));
          const tuck=.006*smooth((.344-y)/.046)*smooth((shift-.003)/.013);
          point(trunk,s*(shoulder+shift-tuck),.384+(y-.384)*height,z*depth,tone);
          if(near&&!j){
            // Match the 16 stitches to the perimeter of the four by
            // four opening in the front, shoulder and back panels.
            const row=13+min(4,max(0,min(i,16-i)-2));
            const col=i<=8?5-min(i,2,8-i):5+min(i-8,2,16-i);
            const k=start+3*(row*20+(20+s*col)%20);
            P[k]=P[P.length-3];P[k+1]=P[P.length-2];P[k+2]=P[P.length-1];
          }
          if(near&&tone===skin)glaze(skin,skinShadow,.28*smooth((.369-y)/.082));
          if(j){
            const a=first+(j-1)*n+i,b=first+(j-1)*n+(i+1)%n;
            if(s>0)I.push(a,a+n,b,b,a+n,b+n);
            else I.push(a,b,a+n,b,b+n,a+n);
          }
        }
      }
      const end=P.length/3;
      if(mid)(deltoids??=[]).push([first+(near?3:2)*n,end,s]);
      if(near)return;
      point(trunk,s*.19,.383,0,skin);
      for(let i=0;i<n;i++){
        const a=end-n+i,b=end-n+(i+1)%n;
        if(s>0)I.push(a,end,b);else I.push(a,b,end);
      }
    }
    // Sample two points on the same face of each ring. The tape follows
    // the folds and the raised outseam of the shorts, including the hem.
    function raceTape(k,start,count,first,last,s){
      const side=(count+2*s)%count;
      for(let row=first;row<=last;row++){
        const p=start+3*(row*count+side),q=p+3*s,i=P.length/3;
        const t=(row-first)/(last-first);
        const tip=k===trunk&&row===last;
        const width=k===trunk?(tip?.07:.22+.29*t):.25;
        const edge=k===trunk?(row>=last-1?1.036:.96):.36+.12*t;
        for(const u of [edge-width,edge]){
          const j=P.length;
          point(k,0,0,0,letters);
          P[j]=1.012*lerp(P[p],P[q],u);
          P[j+1]=lerp(P[p+1],P[q+1],u);
          P[j+2]=1.012*lerp(P[p+2],P[q+2],u);
          if(k!==trunk)P[j]+=.0016*s;
          if(k!==trunk&&row>=last-3)onRise(j/3,s*.087+P[j]*.919,P[j+1],P[j+2]*.919);
        }
        if(row>first){
          if(s>0)I.push(i-2,i-1,i,i-1,i+1,i);
          else I.push(i-2,i,i-1,i-1,i,i+1);
        }
      }
    }
    function singlet(knit){
      const rows=[
        [-.022,.052,.044,0,0,navy],[-.013,.124,.069,0,0,navy],
        [.001,.172,.113,0,0,navy],[.004,.178,.122,0,0,cuff],
        [.013,.18,.129,0,0,cuff],[.021,.182,.134],
        ...(near?[[.041,.182,.137,0,0,cloth,0,.001],
          [.062,.176,.136,0,0,cloth,0,-.002],[.074,.175,.137,0,0,cloth,0,.001]]:[]),
        [.101,.167,.137],[.158,.153,.136],[.225,.158,.138],
        [.264,.167,.139],[.318,.169,.14],[.364,.168,.136,0,0,cloth,.008],
        [.409,.158,.123,0,0,cloth,.018],[.446,.141,.111,0,0,cloth,.037],
        [.461,.124,.103,0,0,cloth,.057],[.466,.114,.102,0,0,cuff,.057],
        [.468,.111,.101,0,0,letters,.057],[.478,.098,.093,0,0,letters,.056],
        [.48,.094,.088,0,0,cuff,.055],[.483,.049,.046,0,0,cloth,.036]
      ];
      const start=P.length;
      knit(rows,near?20:12);
      for(const s of [-1,1]){
        armhole(s,start);
        if(near)raceTape(trunk,start,20,4,14,s);
      }
      if(!mid)return;
      varsity(.27);
      // Race bib 49, for the year the university was founded.
      patchFront([[.121,.072,.129,cuff],[.126,.082,.14,cuff],[.13,.083,.141,cream],
        [.213,.083,.141,cream],[.218,.082,.141,navy],[.224,.08,.14,navy],
        [.226,.077,.129,cuff]],2.29);
      const number=[
        [[-.023,.198],[-.048,.17],[-.048,.166],[-.01,.166]],[[-.021,.201],[-.021,.141]],
        [[.044,.141],[.044,.192],[.037,.199],[.02,.199],[.013,.192],
          [.013,.174],[.02,.168],[.044,.168]]
      ];
      for(const path of number)binding(navy,path,.0058,x=>.143-2.29*x*x);
      if(!near)return;
      for(const s of [-1,1])for(const t of [-1,1])
        stamp(trunk,bead,s*.066,.171+t*.034,.132,.004,.004,.003,bronze);
      // Turn the same two numerals around for the screen print on the back.
      if(bag===1||bag===2){
        const back=P.length;
        // Subdivide broad strokes to keep the print above the centre
        // of the back without floating off the narrower side panels.
        for(const path of number){
          const print=[];
          for(const [u,v] of path){
            const x=u*2.13,y=(v-.17)*2.13+.272,last=print[print.length-1];
            if(last&&(abs(x-last[0])>.032||abs(y-last[1])>.08))
              print.push([(x+last[0])*.5,(y+last[1])*.5]);
            print.push([x,y]);
          }
          binding(letters,print,.0125,x=>.144-2.06*x*x);
        }
        for(let j=back;j<P.length;j+=3){P[j]*=-1;P[j+2]*=-1}
      }
    }
    // The seven rings around the elbow blend towards the bisector,
    // maintaining one surface all the way from the wrist to the shoulder.
    function bareArm(a){
      const n=10,first=P.length/3;
      const lower=[
        [-.252,.016,.019],[-.245,.022,.026],[-.232,.024,.031],
        [-.219,.024,.031],[-.206,.026,.032,0,a.s*.001],
        [-.179,.029,.035,0,a.s*.001],[-.152,.034,.04,0,a.s*.001],
        [-.12,.041,.046,0,a.s*.002],[-.096,.044,.048,0,a.s*.002]
      ];
      const centre=[
        [-.075,.045,.049,.0005,a.s*.002],[-.046,.045,.048,.002,a.s*.003],
        [-.019,.042,.043,.001,a.s*.002],[0,.039,.04,-.003],
        [.019,.038,.041,-.002,-a.s*.001],[.046,.041,.046,.001,-a.s*.002],
        [.075,.046,.05,.001,-a.s*.003]
      ];
      const upper=varsityTop?[
        [-.11,.05,.055,.001,-a.s*.003],[-.089,.052,.058,.001,-a.s*.002],
        [-.074,.056,.057,0,a.s*.001],[-.059,.061,.062,0,a.s*.002],
        [-.046,.065,.066,-.001,a.s*.001],[-.032,.068,.072,-.001,-a.s*.001],
        [-.018,.064,.074,-.001,a.s*.003],
        [-.005,.049,.074,-.001,a.s*.002],[.002,.019,.073,-.001,-a.s*.001]
      ]:[[-.108,.05,.054,.001,-a.s*.003],[-.075,.052,.059],[-.039,.053,.059],[.026,.04,.04]];
      for(const row of upper)row[0]+=.205;
      loft(a.elbow,skin,[...lower,...centre,...upper],n,.966,true,!varsityTop);
      (wrists??=[]).push([first,3*n,0]);
      // The forearm broadens over the radius and narrows at the wrist.
      // Preserve the soft inner crease and the point of the outer elbow.
      for(let i=first;i<P.length/3;i++){
        const j=i*3,y=P[j+1],x=a.s*P[j],z=P[j+2];
        const root=y>0?smooth((y-.117)/.079):0;
        const width=masculine?1:.813+.092*root+.085*smooth((-y-.105)/.115);
        const depth=masculine?1:.86+.073*root+.038*smooth((-y-.105)/.115);
        const tip=smooth(1-abs(y)/.035)*smooth((-z-.006)/.029);
        const along=smooth(1-abs(y+.056)/.111)*smooth((x+.005)/.044);
        P[j]=P[j]*width+a.s*.002*along;
        P[j+2]=z*depth-.004*tip+.0018*along;
        const shade=smooth((-x+.024)/.071)*smooth((y+.163)/.296);
        const cuff=varsityTop?0:smooth((y-.031)/.06);
        if(shade||cuff)glaze(skin,skinShadow,.22*shade+.255*cuff,1,j);
      }
      const start=first+lower.length*n,end=start+centre.length*n;
      const split=start+(centre.length>>1)*n;
      K.fill(a.fore,first,split);K.fill(a.arm,split);
      (flex??=[]).push({start,mid:a.elbow,n});
      for(let i=start;i<end;i++){
        const j=i*3,y=P[j+1];
        const f=smooth(1-abs(y)/.07);
        const crease=smooth((P[j+2]+.005)/.039)*smooth(1-abs(y-.005)/.025);
        glaze(skin,skinShadow,.121*f+.218*crease,1,j);
      }
      if(!varsityTop)return;
      // Tilt the last cross sections under the armpit, then stitch the
      // open shoulder directly to the singlet. The seam follows the pose.
      const s=a.s,top=P.length/3-10,edge=deltoids.find(r=>r[2]===s);
      edge.push(top);
      const tilt=[.035,.029,.025,.018,.013,.006],inside=[.043,.041,.038,.033,.024,.012];
      const inset=[-.009,.014,.021,.018,.015,.01];
      for(let i=0;i<10;i++){
        const u=s*sin(i*TAU/10);
        for(let j=0;j<tilt.length;j++){
          const k=(top-10*j+i)*3;
          P[k+1]+=u*(u<0?inside[j]:tilt[j]);
          if(u<0)P[k]+=s*u*u*inset[j];
        }
      }
      const arm=i=>top+(i*s+10)%10;
      const rim=i=>edge[1]-16+(4+i)%16;
      for(let i=0,j=0;i<16||j<10;){
        const a=rim(i),b=arm(j),c=(i+1)*10<(j+1)*16?rim(++i):arm(++j);
        if(s>0)I.push(a,b,c);else I.push(a,c,b);
      }
    }
    // Author each close leg as a single ankle-to-hip mesh in knee space.
    // A pair of extra sections softens the calf and another rounds the patella.
    function bindLeg(a,first,start,n){
      const split=first+(start+5)*n;
      K.fill(a.shin,first,split);K.fill(a.leg,split);
      (flex??=[]).push({start:first+start*n,mid:a.knee,n,knee:true});
    }
    function legSurface(a,tone,rows,start,n){
      const first=P.length/3;
      const pants=tone!==skin&&!graduate&&!bridal;
      loft(a.knee,tone,rows,n,tone===skin?.967:.896,true,!pants,pants?a.s:0);
      bindLeg(a,first,start,n);
      return first*3;
    }
    function bareLeg(a){
      // A shallow roll above the shoe and a raised knit cuff. Let the calf
      // narrow as it meets the Achilles tendon, especially in the low socks.
      const s=a.s,high=!sundress&&!varsityTop,y=high?-.241:sundress?-.297:-.313;
      const w=high?.041:.033,d=w+.003,white=0xf5faff;
      const tab=[
        [-.392,.035,.039,0,0,0xc3cddd],[-.353,.033,.036,-.001,0,white],
        [y-.027,w,d+.003,-.003,0,white],[y-.023,w+.003,d+.004,-.003,0,white],
        [y-.018,w+.003,d+.004,-.003,0,cuff],[y-.012,w+.003,d+.004,-.003,0,cloth],
        [y-.01,w+.003,d+.004,-.003,0,white],[y-.003,w+.003,d+.004,-.003,0,white],
        [y,w+.001,d+.002,-.003,0,white],[y+.001,w-.002,d-.001,-.003]
      ];
      if(!high)tab.push([-.26,.035,.04,-.005],[-.226,.04,.044,-.008,s*.002]);
      tab.push([-.211,.043,.048,-.009,s*.003],[-.19,.047,.052,-.011,s*.004]);
      const start=tab.length;
      const leg=tab.concat([
        [-.158,.051,.056,-.013,s*.004],[-.124,.052,.057,-.012,s*.004],
        [-.089,.05,.054,-.007,s*.002],[-.033,.044,.048,.001,-s*.002],
        [-.016,.045,.049,.004,-s*.002],[0,.047,.05,.006,-s*.003],
        [.016,.048,.051,.006,-s*.004],[.033,.049,.052,.004,-s*.004],
        [.089,.057,.06,0,-s*.003],[.124,.063,.066,-.001,-s*.002],
        [.158,.068,.07,-.002],[.205,.073,.076,-.003,s*.001],
        [.224,.072,.074,-.003,s*.002],[.241,.066,.068,-.003],[.268,.058,.059,-.005]
      ]);
      const n=10,first=legSurface(a,skin,leg,start,n);
      for(let j=9;j<leg.length;j++){
        const [h,,,cz,cx=0]=leg[j];
        const calf=smooth((h+.246)/.135)*smooth((-.023-h)/.089);
        const joint=smooth(1-abs(h-.006)/.066),quad=smooth((h-.026)/.127);
        const bulk=masculine?1.023:.944;
        for(let i=0;i<n;i++){
          const k=first+(j*n+i)*3,u=s*sin(TAU*i/n),v=cos(TAU*i/n);
          // Offset the medial calf head towards the heel. Keep the tibial
          // crest straight and put the patella just above the bend axis.
          const x=P[k]-cx,z=P[k+2]-cz;
          const inside=max(0,-u),back=max(0,-v),front=max(0,v);
          const patella=joint*front**4;
          P[k]=cx+x*(bulk+.048*quad*inside+.079*calf*inside*back);
          P[k+2]=cz+z*bulk+.004*patella-.005*calf*back*inside;
          if(j<start)P[k+1]-=.011*inside*calf;
          const blush=.34*joint*(.25+.75*abs(v))+.12*inside+.17*quad+.095*calf*back;
          const shine=.104*patella*max(0,1-abs(h-.015)/.026)+.051*calf*front;
          glaze(skin,skinShadow,blush,1+shine-.1*quad-.038*back-.046*joint,k);
        }
      }
    }
    function trouserLeg(a,twill,formal,puff,rolled){
      const s=a.s,n=12,short=outfit===1;
      const sock=formal||staff?0x1b2030:0xf0fcff;
      const fold=short?0x8298b4:rolled?0x516b88:puff?0x19273d:twill;
      const hemY=staff?-.317:short?-.283:rolled?-.313:puff?-.325:-.349;
      const w=puff?.047:formal?.056:.05;
      const cuffRows=[
        [-.392,.034,.038,0,0,formal?sock:0xc1cddd],
        [hemY,.036,.039,-.001,0,sock],[hemY,w-.005,w,-.001,0,fold],
        [hemY+.004,w+.002,w+.006,-.001,0,fold],[hemY+.021,w+.003,w+.007,-.002,0,fold],
        [hemY+.024,w,w+.005,-.002,0,twill],[hemY+.026,w-.002,w+.003,-.002],
        [hemY+.043,w+.004,w+.007,-.005],
        [-.223,.056,.061,-.007,s*.003],[-.205,.058,.063,-.009,s*.004]
      ];
      const start=cuffRows.length;
      const leg=cuffRows.concat([
        [-.17,.061,.066,-.01,s*.004],[-.133,.062,.065,-.009,s*.004],
        [-.094,.06,.061,-.005,s*.002],[-.034,.055,.058,.001,-s*.001],
        [-.016,.055,.059,.003,-s*.002],[0,.056,.06,.004,-s*.003],
        [.016,.057,.061,.004,-s*.003],[.033,.058,.063,.002,-s*.002],
        [.094,.066,.065,0],[.133,.07,.071,0,s*.001],
        [.17,.074,.074,-.001,s*.003],[.221,.079,.08,-.003,s*.002],
        [.26,.081,.087,-.008,-s*.002],...(!graduate&&!bridal?[[.298,.083,.09,-.009,-s*.004]]:[]),
        [.32,.083,.089,-.008,-s*.006],
        [.371,.081,.083,-.004,-s*.01],[.397,.067,.068,-.003,-s*.014]
      ]);
      const first=legSurface(a,twill,leg,start,n);
      for(let j=2;j<leg.length;j++){
        const [y,,,cz,cx=0]=leg[j];
        const knee=smooth(1-abs(y)/.115),shin=smooth((-y-.015)/.137);
        const thigh=smooth((y-.03)/.212);
        for(let i=0;i<n;i++){
          const k=first+(j*n+i)*3,u=s*sin(TAU*i/n),v=cos(TAU*i/n);
          const inside=max(0,-u),back=max(0,-v);
          // Break the fabric behind the knee. Keep a central pressed
          // crease for formal trousers and a gentler outseam for denim.
          const wrinkle=knee*back*(j%2?.0015:-.002)*(1+.37*u);
          const roll=(j===7?.003:0)*sin(4*TAU*i/n+.68);
          const gain=(staff?(style&1?1.046:1.086):masculine?1:.952)+.025*thigh+.036*shin*inside;
          P[k]=cx+(P[k]-cx)*gain+s*u*(wrinkle+roll);
          P[k+2]=cz+(P[k+2]-cz)*gain+v*(wrinkle+roll+(formal?.005*max(0,v)**8:0));
          if(j===7)P[k+1]+=.008*u-.002*v;
          const edge=formal?abs(v)**16:max(0,u)**18;
          const lit=1+.089*edge-.083*inside+wrinkle*29-.084*thigh+.046*knee*v;
          const col=j<=4?fold:twill;
          glaze(col,col,0,lit,k);
        }
      }
      if(!graduate&&!bridal)trouserRise(a,n);
      // The pressed front crease and the denim side seam follow the same
      // weights as the cloth on either side of the bend.
      if(formal||rolled){
        const shade=formal?0x3c4662:short?0x617896:0x3d5271;
        const seam=P.length/3,rows=[],edge=formal?0:s>0?3:9;
        for(let j=6;j<leg.length-(graduate||bridal?4:5);j++){
          const k=first+3*(j*n+edge);
          rows.push([P[k+1],0,0,P[k+2],P[k]]);
        }
        crease(a.knee,shade,rows,formal?0:s);
        bindLeg(a,seam,start-6,2);
      }
    }
    // Close a rounded end with a single pole instead of a planar rim.
    function midCap(k,ring,y,top){
      const tip=P.length/3;
      point(k,0,y,0,skin);
      for(let i=0;i<6;i++){
        const a=ring+i,b=ring+(i+1)%6;
        if(top)I.push(a,b,tip);else I.push(a,tip,b);
      }
    }
    // At the middle distance there are no extra bend bones. Round the
    // two ends around the same pivot, keeping both widths in agreement.
    function midArm(a){
      const r=masculine?.039:.034,d=r+.003,s=a.s;
      const shoulder=varsityTop?[
        [-.028,.063,.067,0,s*.003],
        [.005,.067,.071,0,-s*.007],[.035,.055,.054,0,-s*.021],[.051,.023,.027,0,-s*.037]
      ]:[[-.076,r+.013,d+.016],[.026,.04,.04]];
      const first=P.length/3;
      loft(a.upper,skin,[[-.221,r*.762,d*.762],[-.203,r,d],
        [varsityTop?-.121:-.154,r+.008,d+.011],...shoulder],6,.97,false,varsityTop);
      midCap(a.upper,first,-.23,false);
      loft(a.lower,skin,[[-.25,.019,.023],[-.221,.024,.03],[-.159,r-.006,d-.003],
        [-.069,r+.006,d+.006,.001,s*.002],[0,r,d],[.021,r*.771,d*.771]],6,.97,true,false);
      midCap(a.lower,P.length/3-6,.033,true);
    }
    function sprintArm(a){
      if(!near)return midArm(a);
      bareArm(a);
      if(a.s>0)loft(a.lower,cloth,[[-.208,.027,.031],[-.205,.034,.036],
        [-.196,.034,.037,0,0,letters],[-.191,.035,.038,0,0,letters],
        [-.19,.035,.038],[-.171,.037,.041],[-.169,.029,.035]],10);
    }
    function midThigh(a){
      const first=P.length/3;
      loft(a.thigh,skin,[[-.281,.037,.039],[-.26,.047,.05],
        [-.208,.055,.061,-.003],[-.099,.068,.071,-.003]],6,.94,false);
      midCap(a.thigh,first,-.293,false);
    }
    function midCalf(a,rows){
      loft(a.shin,cream,[...rows,[-.088,.055,.06,-.009,a.s*.002,skin],
        [0,.047,.05,0,0,skin],[.021,.037,.039,0,0,skin]],6,.94,false);
      midCap(a.shin,P.length/3-6,.032,true);
    }
    function sprintLeg(a){
      const s=a.s,count=near?10:6;
      if(near)bareLeg(a);
      else midThigh(a);
      // The outseam curves up over the stride. Carry its binding around
      // the whole opening, including the inside below the waistband.
      const start=P.length;
      const shorts=near?[
        [-.128,.064,.067,-.004],[-.131,.084,.087,-.004,0,letters],[-.125,.085,.088,-.004,0,letters],
        [-.124,.085,.088,-.004,0,cloth],[-.113,.086,.089,-.004,0,cloth],
        [-.111,.086,.09,-.004],[-.077,.088,.092,-.005,-s*.005],[-.058,.088,.092,-.005,-s*.005],[-.024,.089,.092,-.004,-s*.009],
        [.027,.078,.081,-.003,-s*.012]
      ]:[[-.13,.081,.084,-.004,0,letters],[-.12,.084,.087,-.004,0,cloth],
        [-.11,.084,.088,-.004],[-.033,.089,.092,-.004,-s*.009],[.027,.078,.081,-.003,-s*.012]];
      loft(a.thigh,navy,shorts,count,.91,!near,!near,near?s:0);
      for(let i=0;i<count;i++){
        const rise=.033*max(0,s*sin(i*TAU/count))**5;
        for(let row=0;row<shorts.length-(near?4:2);row++)P[start+3*(row*count+i)+1]+=rise;
      }
      if(near){
        trouserRise(a,count);
        raceTape(a.thigh,start,count,4,shorts.length-1,s);
      }
      if(!near)midCalf(a,[[-.267,.037,.042],[-.21,.041,.045,-.003],[-.207,.038,.042,-.003,0,skin]]);
    }
    function summerBlouse(knit,count){
      const cotton=0xfffcf6,start=P.length;
      const rows=near?[
        [.121,.123,.099],[.151,.127,.104,0,0,0xe2dfe0],[.16,.129,.109],
        [.182,.135,.115],[.215,.145,.125],[.287,.17,.14],[.338,.181,.139],
        [.408,.19,.129,0,0,cotton,.057],[.414,.189,.132,0,0,stole,.059],
        [.419,.189,.133,0,0,cloth,.061],[.428,.189,.132,0,0,cloth,.061],
        [.429,.189,.133,0,0,letters,.061],[.436,.185,.133,0,0,letters,.061],
        [.438,.184,.131,0,0,cloth,.061],[.453,.162,.123,0,0,cloth,.058],
        [.471,.115,.104,0,0,cloth,.046],[.479,.093,.081,0,0,cuff,.041],
        [.483,.049,.047,0,0,cloth,.033]
      ]:[
        [.121,.125,.101],[.17,.132,.11],[.297,.175,.14],[.406,.19,.131,0,0,cotton,.057],
        [.42,.192,.134,0,0,cloth,.063],[.456,.161,.122,0,0,cloth,.055],[.483,.047,.046,0,0,cuff,.033]
      ];
      knit(rows,count,cotton);
      if(near){
        for(let i=0;i<count;i++){
          const u=sin(i*TAU/count),v=cos(i*TAU/count);
          // Let the cotton gather above the sash without moving the neckline.
          const crease=smooth(1-abs(abs(u)-.61)/.29);
          for(let j=2;j<=6;j++){
            const k=start+3*(j*count+i),tuck=crease*(1-smooth((j-2)/3));
            P[k]-=.004*u*tuck;P[k+2]-=.006*v*tuck;
            glaze(cotton,0x98a1b8,.18*tuck+.075*u*u+.16*smooth((j-5)/2),1,k);
          }
          for(let j=7;j<=15;j++){
            const k=start+3*(j*count+i);
            P[k+1]+=(v>0?.085*abs(u)*(1-abs(u)):-.054*abs(v))*(1-smooth((j-13)/3));
          }
        }
      }
      if(near){
        // The ivory insert follows the same neckline as the sailor collar.
        const v=P.length/3;
        for(let j=0;j<=4;j++){
          for(let i=-j;i<=j;i++){
            const k=start+3*((j+13)*count+(count+i)%count);
            point(trunk,P[k]/.931,P[k+1]+.0017,P[k+2]/.89+.001,cotton);
          }
          const prev=v+(j-1)**2,next=v+j*j;
          for(let i=0;i<j*2-1;i++){
            const a=prev+i,b=next+i;
            I.push(a,b+1,b);
            if(i)I.push(a-1,a,b);
            if(i===j*2-2)I.push(a,b+2,b+1);
          }
        }
        const ink=(x,y)=>.143+.212*(y-.287)-2.06*x*x;
        const stitch=line=>binding(stole,line,.0024,ink);
        stitch([[.062,.241],[.062,.261],[.07,.261],[.074,.257],[.074,.246],[.07,.241],[.062,.241]]);
        stitch([[.082,.261],[.082,.245],[.086,.241],[.092,.241],[.095,.245],[.095,.261]]);
        stitch([[.102,.261],[.118,.261]]);
        stitch([[.11,.261],[.11,.241]]);
      }
      if(!mid)return;
      // The folded loops and hanging tails meet at one clasp.
      for(const s of [-1,1]){
        if(near){
          // The gathered folds open into a rounded loop pressed back
          // towards the collar. Let the tails hang at different lengths.
          const loop=[[.005,.009,.152],[.026,.015,.163],[.049,.025,.166],
            [.065,.028,.16],[.075,.024,.146],[.068,.019,.132],
            [.043,.014,.13],[.009,.007,.14]];
          for(let j=0;j<loop.length;j++){
            const [x,h,z]=loop[j];
            for(let k=0;k<5;k++){
              const u=k*.5-1,v=P.length/3;
              const rise=.361+.215*x+.002*s;
              const crest=.006*(1-u*u)-.011*(k===2?1:0)*(1-smooth(x/.081));
              point(trunk,s*x*(1-.104*u*u+.045*u),rise+u*h,z+crest,k===3&&j>1&&j<4?cuff:stole);
              if(j&&k){
                if(s>0)I.push(v-6,v-1,v-5,v-5,v-1,v);
                else I.push(v-6,v-5,v-1,v-5,v,v-1);
              }
            }
          }
          const tails=[[.01,.359,.149,.008],[.021,.338,.153,.013],
            [.028,.316,.149,.015],[.037,.297,.144,.016],[.049,s>0?.278:.269,.142,.015]];
          for(let j=0;j<tails.length;j++){
            const [x,y,z,w]=tails[j];
            for(let k=0;k<5;k++){
              const u=k*.5-1,v=P.length/3;
              const notch=j===4?.01*(1-abs(u))+.004*u:.003*u;
              point(trunk,s*(x+u*w),y+notch,z-.004*u+.004*(1-u*u),k===1&&j===2?cuff:stole);
              if(j&&k){
                if(s>0)I.push(v-6,v-1,v-5,v-5,v-1,v);
                else I.push(v-6,v-5,v-1,v-5,v,v-1);
              }
            }
          }
        }else{
          orb(trunk,stole,s*.032,.366,.14,.035,.018,.012,0,0,.2*s,6,3);
          bar(trunk,stole,[s*.006,.36,.142],[s*.043,.288,.142],.012,4);
        }
      }
      if(!near)orb(trunk,bronze,0,.36,.159,.014,.015,.01,0,0,0,7,3);
      else{
        // The brooch picks up the sea glass of the matching earrings.
        const gem=[0x59a5ed,0x46decd,0xc786da,0xec9676][features];
        const jewel=P.length/3,n=10;
        const rings=[[.019,.022,.157,0xa06430],[.018,.021,.167,0xfac268],
          [.015,.018,.171,cream],[.013,.016,.172,gem],[.009,.011,.179,gem]];
        for(let j=0;j<rings.length;j++){
          const [w,h,z,tone]=rings[j];
          for(let i=0;i<n;i++){
            const a=i*TAU/n,x=sin(a),y=cos(a),k=P.length/3,q=jewel+j*n+(i+1)%n;
            point(trunk,w*x,.363+h*y,z,tone);
            if(j===3)glaze(gem,0x1d2c57,i%2?.62:.25);
            if(j===4)glaze(gem,0xfffdf1,i===9||i===5?.77:i===2?.02:.21);
            if(j)I.push(k-n,k,q-n,q-n,k,q);
          }
        }
        const top=P.length/3;
        point(trunk,-.002,.363,.182,gem);
        for(let i=0;i<n;i++)I.push(top,top-n+(i+1)%n,top-n+i);
        stamp(trunk,bead,-.005,.371,.18,.004,.004,.002,0xfffeef);
        bar(trunk,bronze,[0,.346,.162],[0,.336,.16],.0027,5);
        orb(trunk,cream,0,.331,.16,.0065,.0085,.0065,0,0,0,6,3);
        binding(0xe6dcda,[[0,.16],[0,.182],[0,.215],[0,.287],[0,.34]],.0024,
          (x,y)=>.142-.21*max(0,.287-y)-.18*max(0,.204-y));
        for(const y of [.19,.248,.3])
          orb(trunk,bronze,0,y,.144-.21*max(0,.287-y)-.18*max(0,.204-y),.006,.006,.004,0,0,0,6,3);
      }
    }
    function summerSkirt(){
      // The closed shorts continue up into a soft lining under the pleats.
      const lining=stole;
      if(!far)loft(trunk,lining,[[-.042,.109,.043],[-.016,.132,.051],[.026,.138,.06],[.108,.121,.069]],near?10:6);
      const rings=near?[
        [.166,.12,.099,0,cuff],[.163,.125,.101,0,stole],[.16,.126,.102,0,stole],
        [.13,.133,.109,0,stole],[.126,.133,.109,0,cuff],[.121,.135,.109,0,cloth],
        [.112,.185,.119,.002],[-.166,.198,.128,.012],[-.193,.208,.128,.013],
        [-.197,.21,.129,.013,letters],[-.202,.211,.129,.013],
        [-.216,.215,.13,.013],[-.219,.216,.131,.014,letters],
        [-.228,.218,.131,.014,letters],[-.231,.219,.131,.014],[-.247,.222,.13,.014,cuff],
        [-.244,.217,.127,.012,cuff],[-.142,.128,.033,.002,stole]
      ]:far?[
        [.154,.129,.103,0,cuff],[.104,.186,.127,0,cloth],[-.241,.229,.151,.002,cloth],[-.142,.128,.033,0,stole]
      ]:[
        [.163,.125,.102,0,stole],[.123,.136,.109,0,cuff],[.109,.184,.123,0,cloth],
        [-.213,.217,.124,.007],[-.222,.218,.125,.007,letters],[-.246,.224,.127,.007,cuff],
        [-.142,.128,.033,0,stole]
      ];
      const count=near?48:far?12:20,step=near?6:far?1:2,folds=[1,.55,-1,.25];
      let first;
      for(let j=0;j<rings.length;j++){
        const [y,w,d,p,tone]=rings[j],row=P.length/3;
        if(j===step+1)first=row;
        for(let i=0;i<count;i++){
          const a=i*TAU/count,x=sin(a),z=cos(a),fold=folds[i%4];
          const width=j===step?.136+.05*smooth((.68-z)/1.32):w;
          const h=j===step?y-.168*smooth((.61-z)/1.2):y<0?y-.007*x*x-.002*fold:y;
          const shade=tone||(i%4===2?cuff:near&&j===14&&i%4===0?highlight:cloth);
          point(trunk,(width+p*fold)*Math.sign(x)*abs(x)**.81/.931,h,
            (d+p*fold)*Math.sign(z)*abs(z)**.74/.89,shade);
          if(j){
            const k=row+i,q=row+(i+1)%count;
            I.push(k-count,k,q-count,q-count,k,q);
          }
        }
      }
      const end=P.length/3;
      point(trunk,0,-.116,0,stole);
      for(let i=0;i<count;i++)I.push(end,end-count+(i+1)%count,end-count+i);
      summerPleats={first,end,count};
      if(near){
        // Paired oval links on the ribbon waistband.
        for(const s of [-1,1]){
          const link=[];
          for(let i=0;i<10;i++){
            const a=i*TAU/10;
            link.push([s*(.014+.0165*cos(a)),.143+.0105*sin(a)+.001*cos(a)]);
          }
          const start=P.length;
          binding(0xf8c984,link,.00245,(x,y)=>.125-.22*(y-.13)-1.7*x*x+s*(y-.143)*.22,true);
          for(let k=start;k<P.length;k+=3)glaze(0xcd8745,0xffedb1,smooth((P[k+1]-.131)/.021),1,k);
        }
      }
    }
    function summerLeg(a){
      const k=a.thigh,s=a.s,lining=stole,n=near?10:6;
      if(far){
        loft(k,skin,[[-.282,.05,.053],[-.138,.063,.063],[-.133,.065,.067,0,0,lining],[.016,.055,.054,0,0,lining]],5);
        loft(a.shin,skin,[[-.264,.043,.045],[.023,.057,.059]],5);
        return;
      }
      if(near)bareLeg(a);
      else midThigh(a);
      loft(k,lining,[[-.136,.07,.073,-.004],[-.132,.072,.075,-.004],
        [-.065,.07,.072,-.003,-s*.003],[.012,.059,.056,0,-s*.004]],near?12:n);
      if(!near)midCalf(a,[[-.267,.037,.041],[-.201,.04,.045,-.003],[-.198,.038,.043,-.003,0,skin]]);
    }
    function summerSleeve(a){
      const s=a.s,n=near?16:6,start=P.length;
      loft(a.upper,0xfffcf6,near?[
        [-.046,.036,.039,0,0,cuff],[-.084,.068,.069,0,0,cuff],[-.088,.074,.075,0,0,stole],
        [-.085,.077,.078,0,0,cloth],[-.081,.076,.077,0,0,cloth],
        [-.077,.075,.076,0,0,letters],[-.072,.074,.075,0,0,cloth],
        [-.07,.073,.074],[-.052,.07,.074],
        [-.021,.077,.081,0,-s*.004],[.004,.078,.081,0,-s*.009],[.025,.072,.075,0,-s*.019],
        [.041,.052,.058,0,-s*.032],[.047,.026,.036,0,-s*.045]
      ]:[[-.092,.081,.081,0,0,cloth],[-.079,.082,.084],[-.018,.074,.08],
        [.015,.075,.075,0,-s*.012],[.046,.046,.05,0,-s*.033]],n,1,!near,true);
      if(near)for(let j=1;j<=9;j++)for(let i=0;i<n;i++){
        const k=start+3*(j*n+i),t=i*TAU/n,fall=smooth((10-j)/4);
        const edge=j<8,fold=(edge?.0026:.006)*cos(t*5)*fall;
        P[k]+=fold*sin(t);P[k+2]+=fold*cos(t);
        P[k+1]+=(edge?.004:.008)*s*sin(t)*fall+(edge?.51:.53)*fold;
      }
    }
    function summerStreet(){
      // The sailor collar follows the blouse down to the front knot.
      return [[.111,.118,.095],[.291,.177,.141],[.398,.192,.136],[.41,.194,.136,0,0,cloth]];
    }
    // The rise of a pair of trousers is a single panel. The inner arc
    // of the last complete leg ring becomes the seam under the seat. Its
    // outer arc continues to the waist, meeting the opposite leg down
    // the front and back centre lines, even on a long forward stride.
    let riseWeights,garmentEnd;
    function onRise(i,x,y,z){
      const w=(.62+.32*smooth((z+.061)/.132)+.044*min(1,abs(x)/.165))*smooth((.039-y)/.107);
      (riseWeights??=[]).push([i,x,y,z,w]);
    }
    function trouserRise(a,count){
      const s=a.s,first=K.length-4*count;
      const end=count/2+2,offset=K[first]===a.leg?thighLength:0;
      const half=staff?.168:(outfit===7?.166:.157)*(masculine?1:.976);
      const width=[1,.997,.948,.815],height=[-.073,-.044,-.011,.039],depth=[.106,.111,.108,.077];
      const link=(i,j)=>first+j*count+(count+s*(i-1))%count;
      for(let row=0;row<4;row++)for(let i=0;i<(row?end+1:count);i++){
        const v=link(i,row),j=3*v;
        const angle=PI*min(i/end,1),t=cos(angle);
        const centre=i===0||i>=end;
        const x=centre?0:s*half*width[row]*sin(angle)**.86;
        let y=height[row]+(row<2?.017-.008*row:0)*sin(angle);
        let z=depth[row]*Math.sign(t)*abs(t)**.88-.009;
        if(!row){
          if(i>end){
            const q=(i-end)/(count-end);
            z=lerp(-.078,.053,q);
            y-=.03*sin(PI*q);
          }else{
            z-=.014*t**13;
            z-=.009*max(0,t)**12;
          }
        }else if(row===1&&t<0){
          z-=.002*t;
          y-=.004*t;
        }
        // Leave slack below the front waistband when the thigh folds
        // onto a seat. Keep the centre-back seam against the saddle.
        const drape=smooth((z+.002)/.066);
        if(row<3)y-=(row?.011:.006)*drape;
        else z-=.034*drape;
        P[j]=(x-s*.087)/.919;P[j+1]=y+offset;P[j+2]=z/.919;
        // Occlusion under the jacket and between the inner seams.
        const fold=1-smooth(abs(x)/.05);
        finish[2*v+1]=Math.round(95*smooth((y+.094)/.096)+72*fold*smooth((.02-y)/.116));
        onRise(v,x,y,z);
      }
    }
    function* drawOutfit(){
      const robe=graduate||bridal,sport=outfit===7,coat=outfit===6,tux=outfit===4,puff=outfit===2;
      const base=graduate?0x202638:tux?0x29324a:bridal||coat?0xfffcf3:cloth;
      const trim=graduate?0x353d52:tux?0x141827:bridal?0xe9dbc9:coat?0xd4dfe6:cuff;
      const pants=tux||graduate?0x263048:bridal?0xf7ede1:sport?navy:denim;
      const jersey=(outfit===1&&!sundress)||sport,hoodie=outfit===0;
      const collarSides=near?(hoodie?24:jersey||sundress?20:16):8;
      const neckline=neck(collarSides);
      const casual=near&&(hoodie||outfit===1&&!sundress);
      // A neckline dips in front and meets the shoulder high at each
      // side. Bend whole rings together so that a woven stripe follows
      // the same curve as the fabric below it.
      function knit(rows,sides=near?20:12,tone=base,join=near){
        const start=P.length;
        loft(trunk,tone,rows,sides,.89,true,!join,0,near&&varsityTop);
        // Reduced meshes may use fewer sides than requested.
        const count=(P.length-start)/(3*rows.length);
        // Ease the rolled hem up at the side seams. The tuck tapers
        // out towards the front, clear of the lettering and pockets.
        if(near&&!puff&&rows[0][0]<0)for(let i=0;i<count;i++){
          const a=i*TAU/count,x=sin(a),z=cos(a),side=x*x;
          const lift=.012*side-.008+.002*sin(3*a),rise=.01*side+.006*sin(2*a);
          for(let j=0;j<rows.length&&rows[j][0]<.157;j++){
            const k=start+3*(j*count+i),tuck=rows[j][7];
            P[k+1]+=lift*smooth((.157-rows[j][0])/.073);
            if(tuck){
              const fold=tuck*side*(.17+3.2*z*z);
              P[k]+=fold*x*.62;
              P[k+2]+=fold*z;
              P[k+1]+=rise;
            }
          }
        }
        for(let i=0;i<count;i++){
          const z=cos(i*TAU/count),fall=z>0?z*z:-.21*z;
          for(let j=0;j<rows.length;j++){
            const drop=rows[j][6];
            if(drop)P[start+3*(j*count+i)+1]-=drop*fall;
          }
        }
        if(casual&&rows[0][0]<0){
          // Release the hip folds into the side seams. A shallow
          // diagonal trough at each armhole rolls up to the collar.
          for(let i=0;i<count;i++){
            const angle=i*TAU/count,u=sin(angle),v=cos(angle),side=u*u;
            const sweep=4*side*v*v,bias=.027*side+.008*u+.011*v;
            for(let row=0;row<rows.length;row++){
              const y=rows[row][0],p=start+3*(row*count+i);
              if(y>=.315&&y<=.463){
                const width=abs(P[p]),channel=width+.54*(y-.315)-.145;
                const fold=.0045*smooth(1-abs(channel)/.04);
                P[p]-=u*fold;P[p+2]-=v*fold;
                const shoulder=side*smooth((.46-y)/.025)*smooth((y-.34)/.076);
                P[p]+=.004*u*shoulder;P[p+2]+=.005*v*shoulder;
                P[p+1]+=.009*shoulder;
                if(abs(u)>.915&&y<.38){
                  // Carry the underarm shade through later dye changes.
                  const ink=swatches[0][-cuff-1];
                  D[p/3]=-cuff;
                  C[p]=Math.round(ink.r*65535);C[p+1]=Math.round(ink.g*65535);C[p+2]=Math.round(ink.b*65535);
                }
              }else if(y>=.095&&y<=.225){
                const f=sweep*(y===.095?.002:y===.118?-.006:y===.157?.004:-.001);
                P[p]+=u*f;P[p+2]+=v*f;
                P[p+1]+=bias*smooth((y-.078)/.11)*smooth((.323-y)/.104);
              }
            }
          }
        }
        // Duplicate the exact boundary for a crisp fabric edge without
        // cutting into the throat. The two surfaces keep separate normals.
        if(join)P.copyWithin(P.length-3*count,neckline,neckline+3*count);
      }
      if(varsityTop)singlet(knit);
      else if(jersey||hoodie){
        // A fitted hem, room above the waist and a soft raglan shoulder.
        // The chest panel and collar share vertices from the outset.
        const lower=hoodie?[
          [-.035,.187,.139,0,0,cuff],[-.03,.198,.144,0,0,cuff],
          [.022,.196,.144,0,0,cuff]
        ]:[
          [-.025,.185,.137],[-.022,.195,.142],[-.009,.196,.143],[.013,.196,.143]
        ];
        if(near){
          if(hoodie)lower.splice(2,0,[-.02,.199,.145,0,0,cuff],[-.018,.199,.145,0,0,highlight],
            [-.013,.199,.145,0,0,highlight],[-.011,.199,.145,0,0,cuff]);
          else lower.splice(3,0,[-.005,.196,.143,0,0,cuff],[.001,.196,.143]);
        }
        // Running shorts sit a little wider at the hip. Leave room
        // for the waistband as the chest twists to hold a prop.
        if(sport)for(const row of lower)row[1]+=.014;
        const body=[
          ...lower,[.04,sport?.214:hoodie?.198:.191,.144],
          ...(near?[[.061,sport?.204:hoodie?.192:.183,.141,0,0,cloth,0,.004],
            [.074,sport?.198:hoodie?.187:.176,.139,0,0,cloth,0,-.009],
            [.095,sport?.186:hoodie?.181:.169,.137,0,0,cloth,0,.004]]:[]),
          [.157,hoodie?.165:.155,hoodie?.135:.131],
          [.225,hoodie?.166:.159,.136],[.315,.18,.14],
          [.368,.193,.134,0,0,cloth,.011],[.415,.197,.121,0,0,cloth,.028],
          [.442,.172,.114,0,0,cloth,.032],[.463,.129,.103,0,0,cloth,.036]
        ];
        if(casual)body.splice(lower.length+4,0,[.118,hoodie?.174:.162,hoodie?.136:.133]);
        if(hoodie){
          knit([...body,[.471,.099,.087,0,0,cloth,.043],[.474,.046,.044,0,0,cloth,.046]],near?20:12,base,false);
        }else{
          const rim=sport?letters:cuff;
          const edge=near?[
            [.466,.124,.106,0,0,rim,.037],[.473,.114,.106,0,0,rim,.037],
            [.475,.11,.104,0,0,letters,.037],[.481,.1,.1,0,0,letters,.037],
            [.483,.096,.098,0,0,rim,.037],[.487,.086,.087,0,0,rim,.036],
            [.488,.072,.073,0,0,rim,.036],[.483,.049,.046,0,0,rim,.036]
          ]:[[.466,.124,.106,0,0,rim,.037],[.48,.105,.102,0,0,letters,.037],[.485,.048,.045,0,0,rim,.036]];
          knit([...body,...edge],near?collarSides:12);
        }
      }else if(!puff&&!sundress){
        const start=P.length;
        const rows=tux?[[-.047,.183,.138],[-.035,.197,.144],[.038,.191,.144]]:
          coat?[[-.113,.207,.159],[-.102,.216,.166],[.038,.193,.149]]:
          bridal?[[.036,.154,.124],[.111,.146,.125],[.176,.151,.135]]:
          [[-.015,.149,.109],[.021,.176,.138],[.101,.16,.139]];
        const yoke=bridal?[[.228,.159,.141],[.308,.184,.152],[.356,.19,.141],[.379,.173,.119]]:
          [[.166,.151,.132],[.298,.177,.14],
          [.37,.195,.133],[.421,.194,.114],[.448,graduate?.17:.155,.099],[.458,.104,.085],
          [.453,.048,.046]];
        if(near&&bridal){
          // Shape the satin edging and bodice together. Keep the inside
          // lip below the clavicle all the way to the sleeve.
          yoke.splice(3,1,[.378,.186,.137,0,0,trim],[.381,.187,.139,0,0,0xbb9072],
            [.386,.188,.141,0,0,0xfbe5bd],[.397,.18,.131],[.396,.165,.103,0,0,trim]);
          loft(trunk,base,[...rows,...yoke],28,.89,true,false);
          for(let j=start;j<P.length;j+=3)if(P[j+1]>.348){
            const x=abs(P[j]),heart=P[j+2]>0?max(0,1-x/.114):0;
            P[j+1]-=(.036*heart*heart+.01*smooth((x-.075)/.097))*smooth((P[j+1]-.313)/.057);
          }
        }else loft(trunk,base,[...rows,...yoke],near?20:mid?12:8);
        // Subtle shading under the arm and where the fabric turns
        // towards the side seam. Only these fixed-colour panels use it.
        if(near)for(let j=start;j<P.length;j+=3){
          if(P[j+1]>.32)continue;
          const shade=1-4.6*P[j]*P[j];
          for(let k=0;k<3;k++)C[j+k]=Math.round(C[j+k]*shade);
        }
      }
      if(robe)skirt(base,trim);
      if(sundress){
        summerBlouse(knit,collarSides);
        summerSkirt();
      }else if(hoodie){
        // Let the folded hood drape down to the shoulder blades. A
        // rolled lining wraps under the drawcords and around the nape.
        loft(trunk,cloth,[[.285,.043,.018,-.128],[.303,.102,.042,-.128],
          [.36,.16,.071,-.116],[.416,.187,.086,-.104],[.464,.18,.086,-.091],
          [.489,.155,.079,-.079],[.498,.119,.055,-.071]],near?16:8,.84);
        knit([
          [.421,.128,.109,0,0,cuff,.047],[.442,.149,.129,0,0,cuff,.056],
          [.458,.155,.137,0,0,cloth,.06],[.478,.153,.142,0,0,cloth,.062],
          [.495,.146,.139,0,0,cloth,.06],[.5,.131,.124,0,0,cloth,.051],
          [.497,.12,.112,0,0,cuff,.049],[.487,.084,.085,0,0,cuff,.04],
          [.479,.044,.044,0,0,cuff,.035]
        ],near?collarSides:12);
        if(mid){
          if(near)for(const s of [-1,1]){
            orb(trunk,bronze,s*.057,.428,.136,.011,.011,.006,0,0,0,8,4);
            const tip=.309+s*.013;
            arc(trunk,cream,[s*.057,.428,.141],[s*.046,.377,.156],[s*.064,tip,.14],.0052);
            bar(trunk,bronze,[s*.064,tip+.006,.14],[s*.065,tip-.012,.14],.0065,6);
          }
          // A soft kangaroo pocket with slant openings and a woven tab.
          if(near){
            patchFront([[.031,.11,.137,cuff,.005],[.039,.122,.15,cuff,.005],
              [.044,.128,.155,cloth,.005],[.061,.127,.156,cloth,.003],
              [.124,.086,.149,cloth],[.134,.078,.144,cloth],[.137,.071,.132,cuff]],1.86);
            for(const s of [-1,1])
              binding(cuff,[[s*.12,.056],[s*.108,.077],[s*.081,.124]],.004,
                (x,y)=>.165-.11*y-1.86*x*x);
            binding(bronze,[[.067,.054],[.098,.054]],.0058,x=>.158-1.86*x*x);
            varsity(.208);
          }else{
            loft(trunk,cloth,[[.034,.114,.012,.13],[.042,.129,.022,.13],
              [.068,.126,.025,.126],[.124,.085,.024,.124],[.137,.074,.018,.123]],8,.55);
            stitched(.22,.143,letters);
          }
        }
      }else if(jersey){
        if(mid&&!varsityTop){
          if(near)varsity(sport?.279:.245);
          else stitched(sport?.284:.257,.145,letters);
          if(sport){
            for(const s of [-1,1]){
              const panel=[[.003,.009,.005,.101,s*.162],[.042,.01,.006,near?.109:.101,s*.159],
                [.156,.01,.006,.093,s*.122],[.225,.011,.006,.095,s*.124],
                [.338,.01,.006,.101,s*.141]];
              if(near)panel.push([.367,.01,.006,.095,s*.146],[.395,.011,.006,.096,s*.132],
                [.422,.012,.006,.095,s*.102]);
              loft(trunk,letters,panel,near?6:4,.62);
            }
            if(near){
              // A flexible race number with a bound edge and four pins.
              patchFront([[.088,.092,.137,cuff],[.092,.101,.145,cuff],[.099,.102,.146,cream],
                [.208,.102,.146,cream],[.212,.102,.146,cuff],[.22,.095,.142,cuff],
                [.222,.089,.129,cuff]],2.04);
              const number=path=>binding(navy,path,.007,x=>.147-2.04*x*x);
              number([[-.026,.189],[-.061,.147],[-.012,.147]]);
              number([[-.026,.19],[-.026,.117]]);
              number([[.056,.118],[.056,.18],[.047,.189],[.024,.189],[.016,.18],
                [.016,.158],[.024,.15],[.056,.15]]);
              for(const s of [-1,1])for(const t of [-1,1])
                stamp(trunk,bead,s*.081,.155+t*.044,.134,.005,.005,.004,bronze);
            }else{
              cushion(trunk,cream,0,.155,.141,.206,.127,.017);
              // Race bib 49, the university's founding year.
              for(const [x,y,X,Y] of [[-.026,.188,-.065,.145],[-.065,.145,-.014,.145],[-.026,.188,-.026,.119],
                [.019,.148,.019,.187],[.019,.187,.063,.187],[.063,.187,.063,.122],[.019,.148,.063,.148]]){
                bar(trunk,navy,[x,y,.154],[X,Y,.154],.007);
              }
            }
          }else{
            if(near){
              const start=P.length;
              cushion(trunk,letters,.092,.04,.153,.047,.026,.007);
              bar(trunk,cuff,[.079,.04,.158],[.105,.04,.158],.003,5);
              for(let j=start;j<P.length;j+=3)P[j+2]-=1.53*P[j]*P[j];
            }
          }
        }
      }else if(puff){
        // The face of each baffle bulges around its stitch ring. Pull
        // the top of the yoke up to a folded stand collar.
        const baffles=P.length,seam=near?cuff:cloth;
        const lower=[[-.04,.187,.151,0,0,seam],[-.026,.211,.169],[.009,.218,.174],[.041,.213,.169],
          [.057,.196,.158,0,0,seam],[.075,.202,.168],[.107,.204,.172],[.132,.198,.167],
          [.15,.178,.154,0,0,seam],[.175,.187,.169],[.213,.194,.174],[.237,.192,.167],[.248,.181,.154,0,0,seam]];
        const stripe=[[near?.251:.247,.181,.154],[.266,.197,.167],[.299,.207,.173],
          [.327,.207,.164],[near?.337:.339,.19,.154]];
        const yoke=[[near?.34:.338,.19,.154],[.355,.209,.169],[.383,.21,.166]];
        const stride=3*collarSides;
        const rim=[[.479,.146,.149,0,0,trim,.01],[.497,.125,.129,0,0,trim,.016],
          [.502,.09,.094,0,0,trim,.023],[.499,.047,.049,0,0,trim,.026]];
        if(near){
          for(const row of stripe)row.push(0,0,highlight);
          const quilt=[...lower,...stripe,...yoke,
            [.41,.206,.151,0,0,cloth,.012],[.431,.186,.144,0,0,cloth,.028]];
          knit([...quilt,[.445,.161,.145,0,0,trim,.037],
            [.459,.166,.16,0,0,trim,.031],...rim],collarSides);
          // Compress the filling under the zip and let each channel
          // turn upwards as it reaches the side seam.
          for(let j=baffles;j<baffles+stride*quilt.length;j+=3){
            const x=P[j],y=P[j+1],side=smooth((abs(x)-.045)/.155);
            P[j+1]+=(side*(.006+.004*sin(27*y))+x*.021)*smooth((.403-y)/.033);
            if(P[j+2]>0){
              const zip=.89*(.158+.005*smooth(y/.22));
              P[j+2]=lerp(P[j+2],zip,.94*smooth(1-abs(x)/.087));
            }
          }
          loft(trunk,trim,[[.275,.065,.032,-.145],[.303,.122,.05,-.152],
            [.367,.182,.072,-.139],[.415,.198,.091,-.115],[.47,.186,.09,-.097],
            [.5,.148,.079,-.089],[.51,.104,.054,-.077]],12,.84);
        }else{
          loft(trunk,cloth,lower,10);
          loft(trunk,highlight,stripe,10);
          loft(trunk,cloth,[...yoke,[.421,.203,.148],[.449,.165,.132],[.455,.135,.106]],10);
          orb(trunk,trim,0,.433,-.089,.215,.097,.153);
          knit([[.397,.164,.146],[.427,.171,.157],...rim],10,trim);
        }
        if(mid){
          if(near){
            // Sample the front of the quilt to seat the zipper tape.
            let previous=-1;
            for(const row of [1,4,8,12,15,17,20,22]){
              const p=baffles+row*stride,y=P[p+1],z=P[p+2]/.89,k=P.length/3;
              for(const x of [-.016,-.005,0,.005,.016])
                point(trunk,x,y,z+.012-abs(x)*.42,x?cuff:silver);
              if(previous>=0)for(let i=0;i<4;i++){
                const a=previous+i,b=k+i;
                I.push(a,a+1,b,a+1,b+1,b);
              }
              previous=k;
            }
            bar(trunk,bronze,[0,.41,.174],[.013,.365,.186],.008);
          }else{
            cushion(trunk,cuff,0,.195,.17,.032,.445,.016);
            bar(trunk,silver,[0,-.02,.179],[0,.404,.179],.004);
            bar(trunk,bronze,[0,.41,.182],[.013,.365,.187],.008);
          }
          for(const s of [-1,1]){
            if(near){
              binding(cuff,[[s*.15,.029],[s*.13,.064],[s*.107,.104],[s*.087,.142]],.014,
                (x,y)=>.137+.66*(.15-abs(x))-.16*(y-.029));
            }else bar(trunk,cuff,[s*.154,.034,.127],[s*.089,.141,.157],.014);
            if(near){
              // The piping climbs the folded collar before turning inward.
              loft(trunk,highlight,[[.407,.003,.003,.151,s*.008],
                [.427,.004,.004,.157,s*.014],[.452,.004,.004,.151,s*.028],
                [.466,.005,.005,.143,s*.046],[.477,.006,.005,.124,s*.064],
                [.482,.004,.004,.105,s*.076]],5);
              bar(trunk,cloth,[s*.151,.028,.132],[s*.084,.135,.163],.009);
              bar(trunk,bronze,[s*.091,.138,.168],[s*.091,.116,.172],.005,5);
            }
          }
          emblem(trunk,letters,-.068,.289,.17,.028);
        }
      }else if(bridal){
        // The satin belt covers the top of the skirt including the first
        // row of pleats. Its bows use the same dye as the student's sash.
        loft(trunk,cloth,near?[
          [.008,.197,.16,0,0,cuff],[.017,.201,.162],[.076,.181,.155],
          [.09,.171,.15],[.099,.165,.144,0,0,cuff],[.109,.154,.134]
        ]:[[.008,.197,.16],[.023,.201,.162],[.089,.172,.148],[.109,.154,.134]],near?20:12);
        if(mid){
          for(const s of [-1,1]){
            if(near){
              ribbonBow(s,false);
              ribbonBow(s,true);
              binding(0xefe3d5,[[s*.062,.102],[s*.064,.166],[s*.069,.215],[s*.079,.263],
                [s*.091,.307],[s*.098,.347],[s*.105,.38]],.0017,
                (x,y)=>.129+.132*(y-.109)-1.93*x*x-.339*max(0,y-.307));
            }else{
              arc(trunk,trim,[0,.348,.154],[s*.096,.413,.149],[s*.181,.391,.046],.01);
              orb(trunk,highlight,s*.039,.062,.163,.039,.026,.017,0,.09*s,s*.25,8,5);
              orb(trunk,highlight,s*.066,.076,-.162,.073,.043,.033,0,0,s*.225,9,5);
            }
            loft(hem,cloth,[
              [-.147,.018,.008,-.177,s*.114],[-.137,.032,.009,-.183,s*.099],
              [-.036,.037,.009,-.172,s*.076],[.043,.023,.013,-.163,s*.031]
            ],near?8:6,.55);
            if(near){
              // The chain turns over the collarbone. Grade the pearls down
              // towards the clasp, keeping them clear of the bodice.
              const p=[s*.045,.424,.105],q=[s*.077,.442,.067],nape=[s*.08,.463,0];
              arc(trunk,bronze,[0,.412,.116],[s*.022,.414,.111],p,.0017,4,4);
              arc(trunk,bronze,p,[s*.063,.431,.091],q,.0017,4,4);
              arc(trunk,bronze,q,[s*.094,.453,.034],nape,.0017,5,4);
              arc(trunk,bronze,nape,[s*.068,.472,-.056],[0,.478,-.057],.0017,5,4);
              for(const [x,y,z,r] of [[.015,.414,.113,.007],[.03,.418,.11,.0065],
                [.045,.424,.105,.006],[.058,.43,.093,.0055],[.07,.437,.078,.005]])
                orb(trunk,0xfffbf4,s*x,y,z,r,r,r,0,0,0,6,3);
            }else for(let i=1;i<=5;i++)
              orb(trunk,cream,s*i*.018,.407+.0019*i*i,.137-.0024*i*i,.01,.011,.01,0,0,0,7,4);
          }
          if(near){
            // The drop echoes the pale blue jewel on the coronet.
            loft(trunk,bronze,[[.387,.004,.004,.121],[.392,.011,.006,.122],
              [.402,.012,.006,.12],[.416,.003,.003,.115]],8);
            orb(trunk,0xc4edfa,0,.398,.125,.008,.009,.005,-.23,0,0,8,4);
            bar(trunk,bronze,[0,.061,.162],[0,.061,.181],.021,10);
            orb(trunk,cream,0,.061,.183,.013,.013,.007,0,0,0,6,4);
            loft(trunk,cloth,[[.047,.015,.01,-.193,0,cuff],[.054,.022,.017,-.196],
              [.09,.022,.017,-.196],[.1,.015,.011,-.193]],8,.68);
          }else{
            orb(trunk,bronze,0,.406,.141,.017,.021,.009,0,0,0,8,5);
            orb(trunk,bronze,0,.06,.174,.022,.021,.01,0,0,0,8,5);
            orb(trunk,cream,0,.061,.185,.013,.013,.007,0,0,0,8,4);
            cushion(trunk,cloth,0,.062,-.197,.039,.045,.032);
          }
        }
      }else{
        if(graduate)academicHood();
        const shirt=coat?0x80abc4:cream;
        loft(trunk,shirt,[[tux?.181:.217,.004,.006,.139],[.36,.092,.042,.11],
          [.412,.093,.05,.1],[.431,.084,.044,.095],[.44,.058,.028,.079]]);
        const facing=near?[
          [.425,.108,.118,0,0,shirt,.02],[.462,.11,.119,0,0,shirt,.021],
          [.478,.098,.108,0,0,shirt,.021],[.487,.078,.088,0,0,shirt,.022],
          [.483,.045,.045,0,0,shirt,.023]
        ]:[[.431,.105,.122],[.47,.102,.112,0,0,shirt,.021],[.483,.045,.047,0,0,shirt,.023]];
        knit(facing,collarSides,shirt);
        // Join the five samples across each folded strip, reversing the
        // winding on its mirrored half.
        function joinFold(s){
          const a=P.length/3-1;
          if(s>0)I.push(a-6,a-5,a-1,a-5,a,a-1);
          else I.push(a-6,a-1,a-5,a-5,a-1,a);
        }
        // Turn down the collar from the neckband over the shirt front.
        // Its points tuck between the lapel and the wings of the bow.
        function collar(s){
          const edge=[
            [.076,.376,.137,.08,.376,.132],[.06,.399,.147,.088,.406,.124],
            [.033,.426,.147,.09,.431,.11],[.018,.442,.13,.085,.456,.087],
            [.01,.454,.118,.074,.476,.058],[.008,.462,.094,.059,.481,.044]
          ];
          for(let j=0;j<edge.length;j++){
            const [x,y,z,X,Y,Z]=edge[j];
            for(const u of [0,.17,.63,.97,1]){
              const f=u*(1-u),offset=u===0||u===1?-.004:.001;
              point(trunk,s*lerp(x,X,u),lerp(y,Y,u),lerp(z,Z,u)+offset+.047*f,
                offset<0?0xe0d5d4:0xfffdf6);
              if(j&&u)joinFold(s);
            }
          }
        }
        // Two folded loops meet beneath a narrow satin knot. A pair of
        // ridges opens outwards from the pinch, catching the light.
        function silkBow(y,z){
          const wine=graduate?0xb52340:0x922039,shine=graduate?0xff6260:0xe24357;
          const turns=[[.05,.011,.007],[.31,.019,.015],[.83,.028,.013],
            [1,.029,.006],[.98,.027,-.005],[.69,.022,-.01],[.05,.009,-.006]];
          for(const s of [-1,1]){
            const start=P.length/3;
            for(let j=0;j<turns.length;j++){
              const [t,w,d]=turns[j];
              for(let i=0;i<5;i++){
                const v=i*.5-1,f=i%2?1:i===2?-1:0;
                const x=(.007+.071*t)*(1-.065*v*v);
                point(trunk,s*x,y+w*v+.004*t,z+d-.012*t*t+(j<4?.004*f:0),wine);
                glaze(wine,shine,j<4&&i===3?.4:.08,j>3?.63:.96+.23*f);
                if(j&&i)joinFold(-s);
              }
            }
            // The upper and lower returns are visible in profile.
            for(const i of [0,4]){
              const a=start+i,d=s*(i?5:-5),b=d>0?a:a+30;
              I.push(b,b+d,b+6*d,b+d,b+5*d,b+6*d,b+d,b+2*d,b+5*d,
                b+2*d,b+4*d,b+5*d,b+2*d,b+3*d,b+4*d);
            }
          }
          loft(trunk,graduate?0xe14950:0xb43141,[
            [y-.018,.012,.009,z+.013,0,wine],[y-.014,.017,.013,z+.014],
            [y+.012,.017,.013,z+.014],[y+.017,.013,.009,z+.013,0,shine]],8,.61);
        }
        for(const s of [-1,1]){
          if(tux){
            // Notched satin lapels, pocket square and boutonnière.
            loft(trunk,0x181e32,[[.171,.003,.005,.15,s*.004],[.26,.019,.012,.145,s*.055],
              [.361,.036,.02,.119,s*.117],[.383,.021,.019,.116,s*.104],
              [.395,.029,.021,.108,s*.114],[.452,.014,.01,.084,s*.079]],8);
            if(near)arc(trunk,0x52596d,[s*.013,.181,.149],[s*.109,.303,.152],[s*.15,.36,.119],.002);
          }else if(coat){
            loft(trunk,trim,[
              [.206,.003,.006,.152,s*.004],[.269,.019,.01,.151,s*.041],
              [.368,.042,.019,.124,s*.112],[.387,.022,.017,.118,s*.092],
              [.398,.031,.02,.109,s*.115],[.457,.022,.015,.083,s*.087],
              [.475,.012,.01,.074,s*.067]
            ],near?10:7,.64);
            if(mid){
              arc(trunk,0xb5c7d2,[s*.009,.216,.158],[s*.101,.304,.16],[s*.145,.366,.13],.004);
              const x=s*.094;
              if(near){
                patchFront([[-.054,.041,.154,trim,.004],[-.045,.056,.166,0xe7edf1,.008],
                  [.046,.057,.158,0xebf1f4],[.052,.058,.162,0xb5c7d2],
                  [.06,.058,.163,trim],[.064,.053,.146,trim]],1.86,x);
              }else{
                const start=P.length;
                loft(trunk,0xecf1f4,[[-.044,.044,.009,.15,x],[-.033,.056,.012,.15,x],
                  [.048,.057,.011,.148,x],[.052,.059,.013,.15,x,0xb5c7d2],
                  [.058,.059,.013,.15,x,0xb5c7d2],[.061,.054,.008,.149,x]],6,.48);
                for(let j=start;j<P.length;j+=3)P[j+2]-=1.74*P[j]*P[j];
              }
            }
          }
          if(mid&&!coat){
            if(near)collar(s);
            else loft(trunk,0xfffdf5,[[.374,.003,.004,.144,s*.077],[.415,.029,.009,.146,s*.058],
              [.444,.034,.012,.117,s*.055],[.471,.012,.01,.083,s*.052]],7);
          }
        }
        if(mid){
          if(tux){
            if(near){
              silkBow(.422,.159);
              // Scalloped petals curl around one pearl. Angle the small
              // rosette and folded pocket square with the satin lapel.
              const start=P.length/3,count=25;
              for(let j=0;j<4;j++)for(let i=0;i<count;i++){
                const a=i*TAU/count+.32+.046*j,fold=i%5===0;
                const edge=fold?.016:i%5===1||i%5===4?.025:.028;
                const r=j===0?.004:j===1?.014:j===2?edge:edge*.86;
                const x=r*cos(a),y=r*sin(a),z=j===0?.153:j===1?.16:j===2?.155:.14;
                point(trunk,.105+x,.332+y,z-.31*x-.24*y+(fold?-.004:0),
                  j===0?0x981c36:j===3?0xa72a43:fold?0xbe2143:j===1?0xda334a:0xf36373);
                if(j){
                  const b=start+(j-1)*count+i,c=start+(j-1)*count+(i+1)%count;
                  I.push(b,b+count,c,c,b+count,c+count);
                }
              }
              orb(trunk,cream,.105,.332,.159,.008,.008,.007,0,0,0,6,4);
              orb(trunk,0x426858,.124,.315,.136,.01,.024,.007,0,.29,-.71,7,3);
              const fold=P.length;
              loft(trunk,cream,[[.255,.025,.006,.15,.119],[.269,.026,.005,.151,.119],
                [.288,.002,.002,.153,.112]],6,.65);
              for(let j=fold;j<P.length;j+=3)P[j+2]-=2.86*P[j]*P[j];
              binding(trim,[[.085,.252],[.114,.256],[.136,.259],[.15,.262]],.007,x=>.163-2.83*x*x);
              for(let i=0;i<3;i++)orb(trunk,trim,0,.343-.047*i,.154-.002*i,.005,.006,.005,0,0,0,6,4);
              binding(trim,[[-.027,-.037],[-.011,-.023],[-.005,.007],[-.005,.163]],.0028,
                (x,y)=>.147-.074*y-2.2*x*x);
              for(const s of [-1,1]){
                const welt=[[s*.063,.052],[s*.098,.06],[s*.139,.07]];
                binding(0x1a2239,welt,.009,x=>.147-2.08*x*x);
                binding(0x424c67,welt,.0022,x=>.15-2.08*x*x);
              }
            }else{
              bowTie(.417,.159);
              for(let k=0;k<5;k++)orb(trunk,0xc44855,.103+.016*sin(k*TAU/5),.333+.016*cos(k*TAU/5),.155,.014,.013,.012,0,0,0,7,4);
              orb(trunk,cream,.103,.333,.169,.009,.009,.008,0,0,0,6,4);
              orb(trunk,0x426858,.122,.313,.141,.01,.024,.007,0,0,-.67,7,4);
              cushion(trunk,cream,.118,.281,.119,.068,.018,.013);
              cushion(trunk,trim,.118,.27,.12,.079,.012,.018);
            }
          }else if(graduate){
            if(near)silkBow(.411,.165);
            else bowTie(.402,.165);
            orb(trunk,bronze,0,.221,.168,.012,.013,.01,0,0,0,8,5);
            loft(trunk,trim,near?[
              [.025,.193,.153,0,0,base],[.036,.195,.156],[.042,.193,.156,0,0,0x50596e],
              [.071,.18,.15],[.08,.174,.147,0,0,stole],[.088,.165,.141,0,0,base]
            ]:[[.025,.193,.153],[.037,.194,.156],[.08,.174,.147],[.088,.165,.141]],near?16:10);
          }else{
            if(near){
              for(const y of [.308,.362])orb(trunk,cream,0,y,.154,.005,.006,.004,0,0,0,6,4);
              patchFront([[.204,.034,.137,cuff],[.208,.042,.145,cuff],
                [.244,.042,.146,cuff],[.254,.035,.138,cuff]],2.12,-.085);
              binding(cream,[[-.114,.227],[-.084,.227],[-.056,.227]],.012,x=>.148-2.12*x*x);
              binding(navy,[[-.104,.227],[-.075,.227]],.0024,x=>.151-2.12*x*x);
              bar(trunk,silver,[-.085,.244,.134],[-.085,.268,.121],.005,6);
              bar(trunk,navy,[.086,.17,.122],[.086,.262,.129],.0058);
              bar(trunk,red,[.103,.17,.113],[.103,.246,.118],.0058);
              patchFront([[.154,.027,.134,trim],[.16,.037,.148,0xe3eaf0],
                [.195,.036,.149,0xe3eaf0],[.202,.034,.149,trim]],2.18,.095);
              binding(trim,[[0,-.1],[0,.038],[0,.166],[0,.191]],.005,(x,y)=>.157-.11*y);
            }else{
              cushion(trunk,cuff,-.089,.231,.146,.08,.052,.008);
              cushion(trunk,cream,-.089,.226,.152,.057,.024,.007);
              bar(trunk,navy,[.087,.176,.133],[.087,.263,.133],.006);
              bar(trunk,red,[.105,.176,.122],[.105,.248,.122],.006);
              cushion(trunk,0xe3eaf0,.098,.179,.135,.067,.044,.009);
              bar(trunk,trim,[0,.191,.143],[0,-.1,.165],.004,5);
            }
          }
          // Seat the buttons in the placket, allowing for the different
          // depths of the jacket, the long coat and the academic sash.
          for(let i=0;i<(tux?2:3);i++){
            const y=.147-i*.069,tone=coat?silver:bronze;
            if(near){
              const z=coat?.158-.11*y:graduate?[.137,.151,.146][i]:.152-.077*y;
              bar(trunk,tone,[0,y,z-.004],[0,y,z+.004],.009,8);
            }else orb(trunk,tone,0,y,.153,.009,.011,.01,0,0,0,8,5);
          }
        }
      }
      garmentEnd=K.length;
      yield;drawBag();
      // Six sides cover the width of a classmate's sleeve at street
      // distance. Keep the authored cross-sections through each bend.
      const limbShape=(bone,tone,rows)=>loft(bone,tone,rows,near?10:6);
      // Tip the cross sections over the arm so the hem and the folds
      // turn towards the inside of the elbow. Both sides of the moving
      // joint use radial normals, as at the wrist.
      function sleeve(bone,s,rows,sides=10,elbow=0,tone=cloth){
        const start=P.length;
        loft(bone,tone,rows,sides,.969,elbow>=0,true);
        const radial=wrists??=[];
        if(elbow){
          const ring=elbow>0?0:rows.length+elbow;
          radial.push([start/3+ring*sides,abs(elbow)*sides,0,s,elbow>0?1:-1]);
        }
        if(elbow>=0){
          const edge=start/3+(rows.length-3)*sides+(s<0?sides/2:0)+1;
          radial.push([edge,sides/2-1,0],[edge+sides,sides/2-1,0]);
        }
        for(let i=0;i<sides;i++){
          const x=s*sin(i*TAU/sides),z=cos(i*TAU/sides);
          for(let j=0;j<rows.length;j++){
            const p=start+3*(j*sides+i),row=rows[j];
            const under=smooth((-x+.16)/1.028);
            const elbowFold=bone===limbs[s>0?1:0].upper?smooth(1-abs(row[0]+.205)/.063):smooth(1-abs(row[0])/.07);
            if(finish)finish[2*p/3+1]=Math.round(136*under+66*elbowFold*max(0,z));
            P[p+1]+=(row[6]||0)*x+(row[7]||0)*z;
            if(row[8]){
              const fold=row[8]*(z*z-.35*x*z);
              P[p]+=fold*s*x;P[p+2]+=fold*z;
            }
          }
        }
      }
      for(const a of limbs){
        yield;
        const s=a.s,tee=outfit===1||sport||bridal,first=P.length/3;
        if(casual&&s>0){
          // An enamel star sewn to the outer face of the right sleeve.
          const x=hoodie?.061:.064;
          bar(a.upper,cuff,[x-.009,-.053,.036],[x,-.053,.042],.024,10);
          bar(a.upper,letters,[x,-.053,.042],[x+.003,-.053,.044],.02,10);
          const centre=P.length/3;
          point(a.upper,x+.004,-.053,.045,cuff);
          for(let i=0;i<10;i++){
            const t=i*PI/5,r=i%2?.006:.015,u=r*sin(t);
            point(a.upper,x+.004+.555*u,-.053+r*cos(t),.045-.832*u,cuff);
            I.push(centre,centre+(i+1)%10+1,centre+i+1);
          }
        }
        if(varsityTop)sprintArm(a);
        else if(tee){
          if(near)bareArm(a);
          else midArm(a);
          if(sundress)summerSleeve(a);
          else{
            const w=bridal?.084:masculine?.074:.069,edge=bridal?cream:letters,rim=bridal?cream:cuff;
            const band=near?[
              [-.093,.035,.036,0,0,rim],[-.13,w-.006,w-.005,0,0,rim],[-.128,w,w,0,0,rim],
              [-.123,w+.001,w+.001,0,0,rim],[-.122,w+.001,w+.001,0,0,edge],
              [-.107,w+.002,w+.002,0,0,edge],[-.105,w,w]
            ]:[[-.129,w-.003,w-.002,0,0,rim],[-.124,w,w,0,0,edge],[-.104,w,w]];
            if(casual){
              for(const row of band){row[6]=-.006;row[7]=.003}
              sleeve(a.upper,s,[...band,
                [-.067,.077,.078,0,-s*.001,cloth,-.005,-.002,.001],
                [-.021,.079,.081,0,-s*.004,cloth,-.006,-.003],
                [.011,.078,.081,0,-s*.009,cloth,-.007],
                [.032,.066,.073,0,-s*.015,cloth,-.004],
                [.043,.046,.056,0,-s*.033,cloth,-.006],
                [.049,.022,.035,0,-s*.054,cloth,-.003]],12);
            }
            else loft(a.upper,base,[...band,[-.068,w+.002,w+.004],[-.024,w+.005,w+.008,0,-s*.003],
              [.003,.076,.082,0,-s*.008],[.021,.069,.073,0,-s*.015],
              [.035,.052,.058,0,-s*.029],[.043,.029,.036,0,-s*.042]],near?12:6);
          }
          if(sundress&&near&&s>0){
            loft(a.lower,bronze,[[-.193,.028,.035],[-.19,.034,.038],[-.181,.035,.039],
              [-.178,.029,.036]],10,1,false);
            stamp(a.lower,bead,.035,-.186,.002,.006,.009,.008,cream);
          }else if(!sundress&&mid&&s>0&&!reduced){
            bar(a.lower,bronze,[0,-.194,0],[0,-.172,0],.039,10);
            if(!bridal){
              if(near){
                bar(a.lower,bronze,[.035,-.183,0],[.048,-.183,0],.026,12);
                bar(a.lower,navy,[.047,-.183,0],[.051,-.183,0],.022,12);
                bar(a.lower,cream,[.052,-.183,0],[.052,-.171,-.006],.002,4);
                bar(a.lower,cream,[.052,-.183,0],[.052,-.18,.008],.002,4);
              }else orb(a.lower,navy,.044,-.183,0,.011,.025,.025,0,0,0,8,4);
            }
          }
        }else if(near&&hoodie){
          sleeve(a.upper,s,[[-.23,.024,.026,-.003],[-.209,.058,.058,-.002],
            [-.183,.066,.067,-.001,0,cloth,.005,.009],[-.157,.069,.07,0,0,cloth,-.006,.003,-.003],
            [-.143,.066,.067,0,0,cloth,-.009,-.003,-.004],[-.129,.071,.072,0,0,cloth,-.01,-.004,.002],
            [-.066,.071,.074],[-.016,.08,.082,0,-s*.004,cloth,-.008],
            [.012,.079,.081,0,-s*.009,cloth,-.008],[.031,.067,.073,0,-s*.017,cloth,-.006],
            [.041,.048,.053,0,-s*.033,cloth,-.006],[.049,.023,.035,0,-s*.054]],10,3);
          // Turn the ribbing back inside the cuff, then let the fleece
          // ease out over it without a separate cap across the wrist.
          sleeve(a.lower,s,[[-.191,.026,.026,0,0,cuff],[-.202,.047,.047,0,0,cuff],
            [-.198,.054,.054,0,0,cuff],[-.191,.056,.056,0,0,cuff],
            [-.19,.056,.056,0,0,highlight],[-.184,.058,.058,0,0,highlight],
            [-.183,.058,.058,0,0,cuff],[-.16,.061,.061,0,0,cuff,.002],
            [-.155,.066,.067,0,0,cloth,.004],[-.14,.069,.07,0,0,cloth,.006,.002],
            [-.119,.065,.066,0,0,cloth,.008,.004,-.002],
            [-.067,.067,.069],[-.039,.068,.069,-.001,0,cloth,.003,-.004,-.003],
            [-.023,.065,.068,-.001,0,cloth,-.006,.007,.002],
            [.003,.064,.065,-.002],[.027,.051,.054,-.004],[.045,.024,.029,-.004]],10,-4);
        }else if(near&&puff){
          // Share a stitch ring between adjacent down panels, letting
          // the compressed parts run obliquely around the arm.
          sleeve(a.upper,s,[[-.233,.032,.035,-.004],[-.212,.067,.068,-.003],
            [-.191,.082,.083,-.002,0,cloth,.002,.008],[-.153,.092,.093,0,0,cloth,-.006,.009],
            [-.124,.09,.09,0,0,cloth,-.011,.008],[-.107,.082,.082,0,0,cuff,-.013,.007],
            [-.094,.089,.09,0,0,cloth,-.012,.006],[-.073,.097,.097,0,0,cloth,-.01,.006],
            [-.033,.098,.098,0,-s*.003],[.006,.093,.094,0,-s*.007,cloth,-.005],
            [.032,.082,.082,0,-s*.013,cloth,-.007],[.044,.059,.062,0,-s*.032,cloth,-.006],
            [.051,.027,.039,0,-s*.05]],10,3);
          sleeve(a.lower,s,[[-.195,.026,.026,0,0,cuff],[-.208,.054,.054,0,0,cuff],
            [-.19,.06,.06,0,0,cuff],[-.183,.073,.074,0,0,cloth,.004],
            [-.153,.082,.083,0,0,cloth,.007,.003],[-.121,.081,.082,0,0,cloth,.01,.004],
            [-.102,.073,.074,0,0,cuff,.013,.005],[-.09,.08,.081,0,0,cloth,.012,.005],
            [-.067,.085,.085,0,0,cloth,.007,.003],[-.025,.083,.084,-.001],
            [.002,.079,.079,-.002],[.025,.066,.068,-.004],
            [.042,.044,.047,-.005],[.052,.019,.022,-.005]],10,-4);
        }else if(puff){
          // Three pressure seams interrupt the down filling. Leave one
          // soft round cap over the shoulder rather than a flat cut.
          for(const limb of [a.upper,a.lower])for(let j=0;j<2;j++){
            const y=-.045-j*.115,w=limb===a.upper?.092:.079,hem=j&&limb===a.lower?.021:0;
            const rows=[[y-.058+hem,w*.77,w*.76],[y-.045+hem,w,w],[y+.006,w+.005,w+.003],[y+.048,w,w]];
            if(!j&&limb===a.upper)rows.push([.027,.082,.084,0,-s*.008],[.043,.064,.061,0,-s*.017],[.055,.034,.036,0,-s*.032]);
            else rows.push([y+.07,w*.74,w*.74]);
            limbShape(limb,cloth,rows);
          }
          limbShape(a.lower,cuff,[[-.208,.046,.046],[-.204,.056,.056],[-.19,.065,.065]]);
        }else{
          const wide=graduate?.006:0;
          const elbow=near?[[.016,.056,.057,-.003],[.035,.042,.043,-.003],[.047,.019,.022,-.004]]:[[.039,.046,.046]];
          const top=[[-.067,.068+wide,.071+wide],[-.018,.076+wide,.08+wide,0,-s*.004],
            [.01,.074,.079,0,-s*.01],[.029,.061,.067,0,-s*.021],[.044,.036,.045,0,-s*.038]];
          if(near)sleeve(a.upper,s,[
            [-.227,.026,.03,-.003],[-.211,.054,.055,-.002],[-.193,.06,.061,-.001],
            [-.174,.063,.064,0,0,base,-.007,.006,-.002],
            [-.156,.061,.063,0,0,base,-.008,.008,-.003],
            [-.136,.064,.066,0,0,base,-.006,.001,.002],...top
          ],10,3,base);
          else limbShape(a.upper,base,[[-.211,.044,.044],[-.191,.061,.061],[-.16,.065,.066],...top]);
          if(graduate){
            const bell=[[-.155,.098,.098],[-.069,.073,.074],[.004,.064,.064],...elbow];
            if(near){
              // One rolled edge around the lining. The gold thread
              // follows the same circular section as the flared cuff.
              sleeve(a.lower,s,[
                [-.19,.026,.026,0,0,0x181e31],[-.208,.081,.081,0,0,0x181e31],
                [-.214,.09,.09,0,0,bronze],[-.212,.097,.097,0,0,bronze],
                [-.21,.098,.098,0,0,stole],[-.173,.104,.104,0,0,stole],
                [-.16,.104,.104,0,0,stole],[-.158,.102,.102,0,0,stole],...bell
              ],16,-4,base);
              cuffLetters(a.lower);
            }else{
              limbShape(a.lower,base,[[-.185,.095,.096],...bell]);
              limbShape(a.lower,stole,[[-.214,.095,.095],[-.178,.102,.102],[-.156,.102,.102]]);
              if(mid){
                bar(a.lower,bronze,[0,-.215,0],[0,-.211,0],.097);
                bar(a.lower,0x181e31,[0,-.217,0],[0,-.209,0],.089,12);
              }
            }
          }else{
            if(near)sleeve(a.lower,s,[[-.181,.044,.046],[-.161,.055,.057],
              [-.122,.057,.06],[-.08,.061,.064],
              [-.053,.063,.065,-.001,0,base,-.006,.004,-.002],
              [-.027,.061,.063,-.001,0,base,.006,-.005,.002],
              [-.004,.059,.06,-.002],...elbow],10,-4,base);
            else limbShape(a.lower,base,[[-.18,.045,.045],[-.166,.059,.059],
              [-.148,hoodie?.068:.06,hoodie?.067:.061],[-.113,.064,.065],
              [-.061,.067,.067],[-.008,.063,.064],...elbow]);
            if(near){
              // Turn the edge in towards the wrist and dye the stripe
              // directly on the cuff to keep it continuous at grazing angles.
              const band=tux?[[-.209,.04,.041,0,0,cream],[-.207,.045,.046,0,0,cream],
                [-.198,.047,.047,0,0,cream],[-.199,.053,.053],[-.195,.055,.055]]:
                [[-.202,.047,.047],[-.198,.054,.054]];
              loft(a.lower,trim,[[-.191,.026,.026],...band,[-.163,.058,.059],[-.156,.054,.056]],10,.89,false);
              if(tux)for(let j=0;j<2;j++)stamp(a.lower,bead,s*(.053+j*.003),-.19+j*.017,0,.005,.007,.007,bronze);
            }else{
              limbShape(a.lower,trim,[[-.202,.049,.048],[-.195,.055,.055],[-.164,.063,.063],[-.156,.06,.06]]);
              if(tux&&mid)limbShape(a.lower,cream,[[-.211,.044,.045],[-.196,.053,.054]]);
            }
          }
        }
        // Round the heel of the hand so the wrist can turn back on the
        // forearm for a photograph without leaving a pointed cap exposed.
        if(!tee){
          if(near)(wrists??=[]).push([P.length/3,20,0]);
          limbShape(a.lower,skin,[[-.25,.017,.019],[-.24,.023,.027],[-.222,.025,.031],[-.189,.031,.034]]);
        }
        if(near){
          // Carry each knuckle across the palm and split the last ring into
          // four closed loops. Adjacent fingers still share the web edge.
          const vertex=(x,y,z,shade)=>{
            point(a.palm,x,y,masculine?z:z*.94,skin);
            glaze(skin,skinShadow,shade);
            return P.length/3-1;
          };
          const join=(upper,lower)=>{
            for(let i=0;i<upper.length;i++){
              const j=(i+1)%upper.length;
              I.push(upper[i],lower[i],upper[j],upper[j],lower[i],lower[j]);
            }
          };
          const cap=(ring,tip)=>{
            for(let j=0;j<ring.length;j++)I.push(ring[j],tip,ring[(j+1)%ring.length]);
          };
          const edges=[.038,.0193,.0005,-.0173,-.033];
          const wrist=vertex(0,.025,.001,.04);
          wrists.push([wrist+1,26,s]);
          const pad=[[.014,.017,.022,0],[.001,.019,.026,.04],
            [-.025,.021,.036,.43],[-.055,.0145,.039,1]];
          let palm,thumb;
          for(let row=0;row<pad.length;row++){
            const [y,w,d,t]=pad[row],ring=[];
            for(let i=0;i<26;i+=row<2?2:1){
              const q=i<13?i:25-i,u=q/6-1;
              const f=min(3,Math.floor(q/3)),v=q/3-f;
              const arc=(q+.5)*PI/13,notch=1-sin(PI*v);
              const base=row===2?smooth(1-q/3):0;
              const z=lerp(.002+d*cos(arc),lerp(edges[f],edges[f+1],v),t)-.0036*base;
              const width=lerp(w*sin(arc),w*(1-.31*notch-.23*u**6),t);
              const cup=.001+.007*t-.0025*t*u*u;
              const x=(i<13?width:-width)+s*cup;
              const shade=t*(.32*notch+.11*u*u)+(s*x<0?.13*smooth(t*1.8):0);
              ring.push(vertex(x,y+t*(.004*u+.0045*u*u)-.008*base,z,shade));
            }
            if(!palm)cap(ring.slice().reverse(),wrist);
            else if(palm.length===ring.length)join(palm,ring);
            else{
              // Double the resolution near the knuckles, leaving an
              // eight-sided opening for the base of the thumb.
              for(let i=1;i<palm.length-1;i++){
                const a=palm[i],b=palm[i+1],m=ring[2*i+1];
                I.push(a,ring[2*i],m,a,m,b,b,m,ring[2*i+2]);
              }
              thumb=[palm[0],palm[1],ring[2],ring[1],ring[0],ring[25],ring[24],palm[12]];
            }
            palm=ring;
          }
          // Curl increases towards the little finger. Tilt the cross
          // sections with that curve so the fingertips remain rounded.
          const fingers=[[-.055,-.119,.011,.0031],[-.056,-.129,.014,.0009],
            [-.054,-.123,.017,-.0009],[-.048,-.106,.021,-.0041]];
          const taper=[[.147,.995],[.412,.991],[.646,.909],[.838,.842],[.936,.749],[.982,.432]];
          for(let f=0;f<4;f++){
            const i=f*3,half=(edges[f]-edges[f+1])*.5,z0=edges[f]-half;
            let prev=palm.slice(i,i+4).concat(palm.slice(22-i,26-i));
            const [y0,y1,bend,fan]=fingers[f];
            for(const [t,r] of taper){
              const ring=[],w=half*r,curl=s*(.008+.0029*sin(t*PI)-bend*t*t);
              const y=lerp(y0,y1,t),z=z0+fan*t;
              for(let j=0;j<8;j++){
                const angle=TAU*(j+.5)/8,side=cos(angle);
                const x=sin(angle)*w*(1.19-.166*t);
                const shade=(.38-.22*t)*abs(side)+.127*t+(x*s<0?.083:0);
                ring.push(vertex(x+curl,y-s*x*.39*t,z+side*w,shade));
                if(t>.8&&t<.97&&s*x>.8*w)glaze(skin,cream,.158);
              }
              join(prev,ring);prev=ring;
            }
            cap(prev,vertex(s*(.008-bend),y1,z0+fan,.17));
          }
          // Fan the thumb out from the heel and turn it in at the tip.
          for(const [y,z,x,w,d,tilt] of [[-.025,.039,.003,.012,.014,1.07],
            [-.039,.047,.005,.0117,.012,.665],[-.053,.05,.009,.0102,.0107,.341],
            [-.064,.05,.011,.0095,.0094,-.081],[-.07,.049,.012,.006,.006,-.186]]){
            const ring=[],dy=d*sin(tilt),dz=d*cos(tilt);
            for(let j=0;j<8;j++){
              const angle=TAU*j/8,side=cos(angle);
              ring.push(vertex(w*sin(angle)-s*x,y+dy*side,z+dz*side,.23-.2*side));
              if(y<-.05&&side>.69)glaze(skin,cream,.139);
            }
            join(thumb,ring);thumb=ring;
          }
          cap(thumb,vertex(-s*.012,-.072,.048,.16));
        }else{
          loft(a.palm,skin,[[-.123,.009,.024,.005,-s*.007],[-.102,.013,.036,.003],
            [-.06,.015,.04,.003,s*.006],[-.029,.021,.043,.005],[.004,.021,.026],[.026,.016,.019]],5);
          if(!reduced)loft(a.palm,skin,[[-.069,.007,.007,.046,-s*.015],
            [-.047,.012,.012,.045,-s*.011],[-.028,.013,.015,.036,-s*.006],
            [-.011,.011,.012,.02,-s*.002]],5,.94,true,false);
        }
        if(varsityTop)sprintLeg(a);
        else if(sport){
          if(near)bareLeg(a);
          else midThigh(a);
          // Give the shorts a flared, bound edge. The calf sits behind
          // the shin and tapers into the rib of the striped crew sock.
          const shorts=[[-.156,.082,.083,-.004,0,cloth],[-.149,.085,.086,-.004,0,cloth],
            [-.147,.085,.086,-.004],[-.083,.085,.089,-.005,-s*.004],
            ...(near?[[-.061,.086,.09,-.004],[-.051,.086,.09,-.004],[-.006,.084,.087,-.003]]:[]),[.031,.077,.077,-.003,-s*.004]];
          loft(a.thigh,pants,shorts,near?10:6,.89,true,!near,near?s:0);
          if(near)trouserRise(a,10);
          if(near)raceTape(a.thigh,P.length-3*shorts.length*10,10,2,shorts.length-1,s);
          if(!near)midCalf(a,[[-.267,.036,.042],[-.181,.046,.048,-.005],
            [-.179,.046,.048,-.005,0,cloth],[-.173,.047,.049,-.005,0,cloth],[-.172,.047,.049,-.005],
            [-.166,.047,.05,-.005],[-.165,.043,.046,-.005,0,skin]]);
        }else if(sundress)summerLeg(a);
        else if(near&&!robe)trouserLeg(a,outfit===1?0x506985:puff?0x28384e:pants,tux,puff,outfit===1||hoodie);
        else{
          const summer=outfit===1,rolled=summer||outfit===0,formal=graduate||tux;
          const twill=summer?0x506985:puff?0x28384e:pants;
          // Round both caps about the moving knee. Offset the bulk of
          // the thigh and calf slightly back from the patella.
          const thigh=[[-.297,.019,.02],[-.28,.047,.05],[-.259,.058,.061],[-.208,.064,.07,-.004],
            [-.128,.078,.087,-.007,s*.003],[-.059,.081,.085,-.006,-s*.006],[.023,.074,.077,-.004,-s*.009]];
          limbShape(a.thigh,twill,thigh);
          const hemY=summer?-.197:rolled?-.215:puff?-.226:-.237;
          const sock=formal?0x1b2030:near?0xf0fcff:cream,fold=summer?0x8298b4:rolled?0x516b88:puff?0x19273d:twill;
          const w=puff?.047:formal?.059:.054;
          const bottom=mid&&!reduced&&!bridal?[
            [-.267,.037,.041,0,0,near&&!formal?0xc1cddd:sock],
            [hemY,.041,.045,-.001,0,sock],[hemY,w-.005,w,-.001,0,fold],
            [hemY+.003,w+.001,w+.006,-.001,0,fold],[hemY+.017,w+.002,w+.007,-.002,0,fold],
            [hemY+.019,w,w+.005,-.002,0,twill],[hemY+.021,w-.003,w+.002,-.002]
          ]:[[-.267,.038,.044],[hemY,w,w+.005]];
          const shin=[[-.162,.053,.06,-.007],[-.112,.061,.067,-.01,s*.002],
            [-.079,.062,.068,-.01,s*.002],[-.034,.056,.061,-.004],[0,.056,.058],
            [.019,.046,.048],[.035,.02,.021]];
          limbShape(a.shin,twill,[...bottom,...shin]);
        }
        if(lod===1)midJoins(a,first);
        shoes(a,tux||graduate);
      }
    }
    // Lay a seam along the same rings as the leg, so the narrow strip
    // stays flush through the taper and the curve of the calf.
    function crease(k,tone,rows,side){
      const first=P.length/3,u=side*.955,z=side?.352:1;
      for(const [y,w,d,cz=0,cx=0] of rows){
        const i=P.length/3,b=tone===letters?.0036:.0017;
        for(const sign of [-1,1])point(k,cx+u*(w+.0009)+sign*b*z,y,cz+(d+.0009)*z-sign*b*u,tone);
        if(i>first)I.push(i-2,i-1,i,i-1,i+1,i);
      }
    }
    // Give matching directions to the normals on overlapping caps.
    // Their axes point at slightly different angles in a resting pose.
    function midJoins(a,first){
      const radial=wrists??=[];
      for(let i=first;i<K.length;){
        const k=K[i],y=P[i*3+1];
        let j=i+1;
        while(j<K.length&&K[j]===k&&P[j*3+1]===y)j++;
        const elbow=(k===a.upper&&y>=-.211&&y<-.177)||(k===a.lower&&y>-.039&&y<=.011);
        const wrist=(k===a.lower&&y<-.216)||(k===a.palm&&y>=0);
        const knee=(k===a.thigh&&y>=-.382&&y<-.336)||(k===a.shin&&y>-.051&&y<.011);
        if(elbow)radial.push([i,j-i,0,a.s,k===a.upper?1:-1]);
        else if(wrist||knee)radial.push([i,j-i,k===a.palm?a.s:0]);
        i=j;
      }
    }
    function shoes(a,leather){
      const first=P.length;
      shoePanels(a,leather);
      shapeShoe(a.s,first,leather);
    }
    // Fit the sole, vamp, laces and heel counter to one shoe last. Keep
    // both toe and heel contact heights and lengths used by soleHeight.
    function shapeShoe(side,first,leather){
      const width=(masculine?.842:.766)*(leather||bridal?.968:1);
      for(let k=first;k<P.length;k+=3){
        const y=P[k+1],z=P[k+2],inStep=smooth((y+.038)/.055);
        const heel=smooth((.035-z)/.088),toe=smooth((z-.089)/.062);
        const arch=smooth(1-abs(z-.008)/.074);
        const inside=smooth(-side*P[k]/.044);
        const shape=width*(1-.134*heel-.21*toe-.108*arch*inside);
        P[k]=P[k]*(shape+(1-shape)*.49*inStep)-side*.006*toe*smooth((y+.064)/.032);
        P[k+1]+=.009*inStep*smooth((z-.007)/.04)-.004*toe*smooth((y+.061)/.02);
      }
    }
    function shoePanels(a,leather){
      const k=a.shoe,sneaker=!leather&&!bridal;
      const rubber=leather?0x211f29:bridal?0xcbac85:0x85828a;
      const welt=leather?0x372a2b:sole,upper=leather?0x483a40:bridal?0xfff5e2:0xfffcf5;
      if(lod===1){
        // Use one continuous last between the tread and the cuff.
        loft(k,rubber,[[-.0905,.0755*.79,.1175*.71,.034],[-.085985,.0755*.998,.1175*.996,.034],
          [-.081,.072,.114,.034,0,welt],[-.064,.069,.115,.034,0,welt],
          [-.046,.067,.112,.032,0,upper],[.002,.054,.078,.002,0,upper],
          [.017,.05,.063,-.006,0,sneaker?cuff:upper],[.014,.031,.034,0,0,upper]],8,.51,true,false);
        if(!bridal){
          // A small folded panel follows the taper of the vamp.
          const tone=leather?0x222333:outfit===7?0x626f93:0x9098af;
          const start=P.length/3;
          for(const [y,z,w] of [[-.045,.148,.039],[.009,.074,.032]]){
            point(k,-w,y,z-.011,tone);point(k,0,y,z,tone);point(k,w,y,z-.011,tone);
          }
          for(let i=start;i<start+2;i++)I.push(i,i+1,i+3,i+1,i+4,i+3);
          for(const y of [-.033,-.018,-.003]){
            const z=.151-(y+.045)*1.37,j=P.length/3,c=leather?0x171823:cream;
            point(k,-.033,y-.003,z-.005,c);point(k,.033,y-.003,z-.005,c);point(k,0,y+.004,z-.004,c);
            I.push(j,j+1,j+2);
          }
        }
        return;
      }
      // Preserve the exact two contact rims used by soleHeight and
      // stepLift. Bevel the tread into a thinner, inset midsole.
      loft(k,rubber,[[-.0905,.0755*.79,.1175*.71,.034],[-.085985,.0755*.998,.1175*.996,.034],
        [-.082,.072,.114,.034,0,welt],[-.073,.064,.106,.034,0,welt]],near?12:8,.51);
      if(!near){
        loft(k,upper,[[-.078,.069,.114,.034],[-.039,.066,.11,.03],[.024,.049,.065,-.006]],6,.76);
        if(mid&&sneaker)bar(k,cuff,[-.031,.003,-.073],[.031,.003,-.073],.011,4);
        return;
      }
      const start=P.length,runner=outfit===7,winter=outfit===2,lab=outfit===6;
      const leatherTone=graduate?0x573c40:0x333849;
      const body=leather?leatherTone:bridal?0xfff6ee:winter?0xc3d0e1:0xfafcff;
      const band=leather?0x24202d:bridal?0xebc699:lab?0x899fb4:winter?0x36435c:cuff;
      const lining=leather?0x14131c:bridal?0xd8b89c:0x354257;
      const shadow=leather?0x211e2b:bridal?0xecd5be:winter?0x657c96:0xd0d9e5;
      loft(k,body,[[-.082,.071,.117,.034,0,welt],[-.064,.069,.115,.034,0,welt],[-.061,.067,.114,.034,0,shadow],
        [-.045,.068,.111,.032],[-.033,.065,.104,.025],[-.017,.058,.089,.013],[.006,.054,.073,-.002],
        [.017,.052,.065,-.006,0,band],[.022,.047,.057,-.006,0,band],[.017,.028,.031,0,0,lining]],n,.69,false);
      // Sample the same diagonal as the instep on both edges of each
      // overlay. The two edges can taper independently around the shoe.
      function panel(tone,columns,lift=.001,top=tone){
        const first=P.length/3,stride=n*3;
        for(const [u,low,high,tip=u] of columns){
          for(let side=0;side<2;side++){
            const x0=side?tip:u,y0=side?high:low;
            const i=Math.floor(x0),t=x0-i,j=Math.floor(y0),r=y0-j,b=start+j*stride;
            const p=b+3*((n+i)%n),q=b+3*((n+i+1)%n);
            function at(d){
              return t+r<=1?P[p+d]*(1-t-r)+P[q+d]*t+P[p+stride+d]*r:
                P[q+stride+d]*(t+r-1)+P[q+d]*(1-r)+P[p+stride+d]*(1-t);
            }
            const x=at(0),z=at(2);
            point(k,x*(1+lift*15),at(1)+lift,z+(z-.026)*lift*10,side?top:tone);
          }
          const f=P.length/3-4;
          if(f>=first)I.push(f,f+2,f+1,f+2,f+3,f+1);
        }
      }
      if(bridal){
        // Fold the same satin as the sash towards a small gold clasp.
        panel(0xd9a464,[[-2,3.2,3.4],[-1.5,4.17,4.43],[-1,4.86,5.16],[0,5.02,5.37],
          [1,4.86,5.16],[1.5,4.17,4.43],[2,3.2,3.4]],.0014,0xffdfaa);
        const bow=[[-1,4.86,5.2],[-.82,4.68,5.19],[0,5.04,5.2],[.82,4.68,5.19],[1,4.86,5.2]];
        panel(cuff,bow,.0027,highlight);
        panel(highlight,bow.map(([u,low,fold])=>[u,fold,2*fold-low]),.0027,cloth);
        stamp(k,bead,0,-.009,.101,.0095,.009,.01,bronze,.315,.28,.32);
        return;
      }
      // Turn each strip up over the ridge at the centre of the tongue.
      function lace(width,y,h,slope=0){
        return [[-width,y-slope,y+h-slope],[0,y+.18,y+h+.18],[width,y+slope,y+h+slope]];
      }
      if(leather){
        // Light rolls across a polished toe, ending at the cap seam.
        for(let i=-2;i<=2;i++)glaze(body,0xe0e4ff,i===-1?.053:i===0?.037:.008,1,start+3*(4*n+(n+i)%n));
        panel(shadow,[[-2,2.6,2.72],[-1.5,3.03,3.16],[-1,3.6,3.74],[0,3.78,3.92],
          [1,3.6,3.74],[1.5,3.03,3.16],[2,2.6,2.72]],.0015);
        if(graduate){
          panel(0x32232a,[[-2,3,3.59],[-1.5,4,4.58],[-1,4.81,5.43],[0,5.02,5.62],
            [1,4.81,5.43],[1.5,4,4.58],[2,3,3.59]],.0017,0x613d42);
          panel(0xbe8647,[[-.62,5.07,5.29],[0,5.18,5.4],[.62,5.07,5.29]],.0029,0xffdf95);
        }else{
          for(let i=0;i<4;i++)panel(0x121323,lace(.78,4.42+i*.49,.14),.0017);
        }
        return;
      }
      const casual=lab||outfit===1,stripe=lab?0x93adbf:cloth;
      const tongue=winter?0x587399:runner?0x55647e:lab?0xacc4d3:0xaeaec0;
      // Let the quarter sweep up into a coloured heel counter. The
      // reflective chevron stays visible from the walking camera.
      const edge=runner?2.77:winter?3.1:3.47;
      const curve=casual?[[3.32,4.65,5.03],[3.55,4.39,5.69],[4,4.05,6.21],[5,3.71,6.49],[6,3.41,6.36]]:
        [[1.79,2.52,2.65],[2,2.59,3],[2.5,2.76,3.38],[3,3,runner?4.44:4.04],
          [3.5,3.22,runner?4.89:5.18],[4,edge,5.94],[5,edge,6.49],[6,edge-.2,6.36]];
      panel(lab?0x627f97:cuff,[...curve,...curve.slice(0,-1).reverse().map(([u,a,b])=>[n-u,a,b])],.0021,stripe);
      panel(sole,[[5.38,5.09,5.42],[6,4.78,5.15],[6.62,5.09,5.42]],.0035);
      panel(band,[[5.75,5.91,7.32],[6,5.87,7.43],[6.25,5.91,7.32]],.0032,stripe);
      const toeSeam=winter?0x94a5b9:runner?0xa0aec0:0xc9d1da;
      panel(toeSeam,[[-1.91,2.57,2.68],[-1.52,2.99,3.15],[-1,3.38,3.54],[0,3.71,3.87],
        [1,3.38,3.54],[1.52,2.99,3.15],[1.91,2.57,2.68]],.0014);
      // Taper the tongue where it disappears under the collar.
      panel(tongue,[[-.82,3.99,5,-1],[0,4.14,5],[.82,3.99,5,1]],.0007);
      panel(tongue,[[-1,5,6],[0,5,6],[1,5,6]],.0007);
      panel(tongue,[[-1,6,6.79,-.87],[0,6,7],[1,6,6.79,.87]],.0007,band);
      if(casual){
        for(let i=0;i<4;i++)panel(0xc9d8eb,lace(.86,4.29+i*.64,.26),.0018,0xffffff);
      }else{
        panel(0xd2ddef,lace(.82,4.23,.25),.0017,0xffffff);
        for(let i=0;i<2;i++){
          const y=4.71+i*.96;
          panel(0xb7c5df,lace(.82,y,.246,-.48),.0018,0xffffff);
          panel(0xe1eaf7,lace(.82,y,.246,.48),.0027,0xffffff);
        }
      }
    }

    // A complete, articulated silhouette for people occupying a few dozen
    // pixels. Colours, cuffs, hat, satchel and both feet still travel with
    // their own joints. Keep the same moving hem on gowns and robes.
    function streetOutfit(){
      const sport=outfit===7,coat=outfit===6,tux=outfit===4,puff=outfit===2,hood=outfit===0;
      const robe=graduate||bridal,formal=graduate||tux,short=sport||outfit===1||bridal;
      const base=graduate?0x202638:tux?0x29324a:coat||bridal?cream:sundress?0xfffcf6:cloth;
      const pants=formal?0x263048:bridal?cream:outfit===1?0x506985:denim;
      const trim=graduate?stole:tux?0x171d2d:coat?0xaebed0:bridal?cloth:cuff;
      const opening=puff?.495:.482,neckW=puff?.058:varsityTop||sundress?.072:.064;
      const collar=formal?cream:coat?0x82a4bb:0;
      const w=puff?.216:hood?.202:varsityTop?.184:.19;
      const body=sundress?summerStreet():[
        [coat?-.102:robe?.015:-.03,bridal?.18:puff?.213:coat?.219:.201,.143,0,0,hood||puff?trim:base],
        [.143,puff?.209:hood?.188:.175,.142]];
      if(puff)body.push([.237,.203,.142],[.246,.214,.145,0,0,highlight],
        [.316,.214,.145,0,0,highlight],[.325,.205,.142]);
      if(!sundress)body.push([collar?.409:.391,w,.142]);
      if(hood||puff)body.push([.451,.166,.108,0,0,trim]);
      if(collar)body.push([.437,.107,.103],[.444,.101,.096,0,0,collar]);
      if(varsityTop)body.push([.463,.1,.083]);
      if(bridal)body.push([.42,.174,.122],[.42,.167,.116,0,0,skin],[.452,.109,.083,0,0,skin]);
      const rim=puff||hood?trim:varsityTop?letters:bridal?skin:sundress?cloth:collar||base;
      body.push([opening,neckW,neckW-.006,0,0,rim]);
      loft(trunk,base,body,6,.68,true,false);
      // Stop both surfaces at the same sloping neckline. Duplicate the
      // edge to keep the shirt's colours and normals separate from skin.
      const seam=P.length,stride=6*3;
      function dip(row,dy){P[seam-row*stride+1]-=dy}
      if(collar){dip(2,.023);dip(3,.022)}
      if(hood||puff||varsityTop)dip(2,varsityTop?.056:.044);
      if(sundress){dip(2,.054);dip(3,.054)}
      if(bridal){dip(2,.021);dip(3,.03);dip(4,.03)}
      loft(trunk,skin,[[opening,neckW,neckW-.006],[.583,.041,.046,.01]],6,.68,false);
      const drop=puff?.018:varsityTop?.044:formal||coat?.025:.033;
      for(let i=0;i<6;i++){
        const j=seam+3*i+1;
        P[j]-=i===0?drop:i===1||i===5?drop*.56:.005;
        P[j-stride]=P[j];
      }
      if(sundress)summerSkirt();
      if(robe){
        const radius=bridal?.383:.263;
        loft(hem,base,[[-.47,radius,.23],[-.156,.22,.173],[.057,.166,.124]],6);
      }
      if(hood||puff)loft(trunk,trim,[[.322,.112,.074,-.104],[.414,.189,.126,-.085],
        [.473,.178,.105,-.081],[.507,.099,.081,-.07]],5,.78);
      // Flat, wide strokes bend at the centre of the chest. They read
      // even on the first frame, before the embroidered version loads.
      function band(tone,xy,rise=0,z=.146){
        for(let i=0;i<xy.length;i+=2){
          const x=xy[i],y=xy[i+1],k=P.length/3;
          point(trunk,x,y+rise,z-.299*abs(x),tone);
          if(i>=4){
            const dx=xy[i-2]-xy[i-4],dy=xy[i-1]-xy[i-3];
            if(dx*(y-xy[i-3])>dy*(x-xy[i-4]))I.push(k-2,k-1,k);
            else I.push(k-1,k-2,k);
          }
        }
      }
      if(hood||sport||outfit===1&&!sundress){
        const y=sport?.257:hood?.211:.23;
        band(letters,[-.088,0,-.073,.015,-.088,.075,-.073,.06,-.052,.075,-.058,.06,
          -.037,.06,-.052,.054,-.037,.015,-.052,.021,-.052,0,-.058,.015,-.088,0,-.073,.015],y);
        band(letters,[-.011,.075,-.026,.075,-.011,.015,-.026,0,0,.015,0,0,.01,.015,.025,0,.01,.075,.025,.075],y,.148);
        band(letters,[.035,.06,.035,.075,.089,.06,.089,.075],y);
        band(letters,[.054,0,.07,0,.054,.06,.07,.06],y);
      }
      if(puff)band(trim,[-.008,-.026,.008,-.026,-.008,.395,.008,.395],0,.151);
      if(sport){
        band(cream,[-.09,.099,-.09,.217,0,.099,0,.217,.09,.099,.09,.217]);
        band(navy,[-.04,.119,-.024,.119,-.04,.197,-.024,.197],0,.151);
        band(navy,[-.039,.197,-.043,.177,-.074,.151,-.051,.163,-.01,.151,-.01,.163],0,.151);
        band(navy,[.009,.197,.025,.182,.009,.145,.025,.16,.067,.145,.051,.16,
          .067,.197,.051,.182,.009,.197,.025,.182],0,.151);
        band(navy,[.051,.119,.067,.119,.051,.145,.067,.145],0,.151);
      }
      if(sundress)for(const s of [-1,1])
        band(stole,[0,.36,s*.027,.354,s*.033,.266,s*.055,.273],0,.145);
      if(collar){
        const w=graduate?.097:.079;
        band(collar,[-w,.41,0,.19,0,.413,w,.41]);
        for(const s of [-1,1]){
          band(graduate?0xffda4d:coat?0xc3d5df:0x131a2e,
            [0,.19,s*.016,.186,s*w,.41,s*(w+.034),.41],0,.148);
          if(formal)band(0xb92138,[0,.381,0,.418,s*.068,.365,s*.068,.425],0,.154);
        }
        if(coat)band(0xb9c4cf,[-.009,-.096,.009,-.096,-.009,.19,.009,.19]);
      }
      if(bridal)loft(trunk,cloth,[[.024,.191,.152],[.047,.19,.159],[.099,.184,.151]],6,.68);
      if(bag===2)cushion(trunk,0xab7344,-.167,.032,-.04,.126,.215,.23);
      else if(bag!==1){
        const trail=bag===3&&!sundress;
        cushion(trunk,bag===3?0x395d57:brunette?0x8e5f43:0x344762,0,.194,trail?-.205:-.166,
          trail?.343:.304,trail?.429:.39,trail?.194:.155);
      }
      // A shallow fan facing down from the joint ring rounds the elbow
      // and knee at large bends, with only two more faces than a flat cap.
      function tip(k,c,first,y,n=5){
        const pole=P.length/3;
        point(k,0,y,0,c);
        for(let i=0;i<n;i++)I.push(pole,first+(i+1)%n,first+i);
      }
      for(const a of limbs){
        const s=a.s,elbow=P.length/3;
        if(varsityTop)loft(a.upper,skin,[[-.207,.045,.047],[-.004,.065,.067],[.043,.04,.042,0,-s*.024]],5,.89,false,true);
        else if(short){
          const y=sundress?-.085:bridal?-.112:-.128;
          const sleeve=[[-.207,.045,.047,0,0,skin],[y,.05,.053,0,0,skin]];
          if(outfit===1){
            const edge=sundress?cloth:letters;
            sleeve.push([y,.082,.085,0,0,edge],[y+.017,.082,.085,0,0,edge]);
          }
          sleeve.push([outfit===1?y+.02:y,.082,.085],[-.009,.084,.081,0,-s*.005],
            [.04,.044,.045,0,-s*.03]);
          loft(a.upper,base,sleeve,5,.89,false,true);
        }else{
          const r=puff?.098:.079;
          loft(a.upper,base,[[-.207,r-.019,r-.017],[-.023,r,r,0,-s*.003],
            [.022,r*.83,r*.83,0,-s*.015],[.044,r*.49,r*.5,0,-s*.036]],5,.89,false,true);
        }
        tip(a.upper,short?skin:base,elbow,short?-.231:-.239);
        if(short)loft(a.lower,skin,[[-.238,.025,.03],[.012,.046,.047]],5);
        else{
          const w=graduate?.092:puff?.065:.05;
          loft(a.lower,base,[[-.227,w,w,0,0,trim],[-.148,w+.01,w+.01],
            [.013,puff?.073:.057,puff?.075:.059]],5);
        }
        const palm=P.length/3;
        loft(a.palm,skin,[[-.088,.019,.04,.004,s*.002],[.026,.023,.031]],4,.89,false,true);
        tip(a.palm,skin,palm,-.126,4);
        if(sundress)summerLeg(a);
        else{
          const knee=P.length/3;
          if(sport)loft(a.thigh,skin,[[-.261,.05,.052],[-.147,.068,.07],
            [-.144,.084,.085,0,0,navy],[.025,.078,.08,0,-s*.006,navy]],5,.89,false,true);
          else loft(a.thigh,pants,[[-.261,.055,.058],[.025,.08,.082,-.002,-s*.006]],5,.89,false,true);
          tip(a.thigh,sport?skin:pants,knee,-.287);
          loft(a.shin,sport?skin:pants,[[-.26,sport?.041:.049,sport?.043:.052],
            [-.093,.061,.064,-.008],[.012,.052,.054]],sport?4:5,.89,false,true);
        }
        const foot=P.length;
        loft(a.shoe,formal?0x211c25:sole,[[-.09,.071,.122,.029,0,formal?0x18151e:0x888691],
          [-.061,.075,.124,.029],[.023,.053,.069,-.003,0,formal?pants:bridal?cream:silver]],5,.58);
        // Ease the two front corners around the toe and lower the vamp.
        for(let j=foot;j<foot+30;j+=15){P[j+5]+=.032;P[j+14]+=.032}
        P[foot+31]-=.034;
        shapeShoe(s,foot,formal);
      }
    }
    // Local coordinates run out along the grip, up from the rubber and
    // forward over the bar. A single palm branches into four bent fingers.
    // Both camera views use the same anatomy, with fewer rings on a rider.
    function wrapGrip(k,s,radius,first=false){
      const reverse=first?s>0:s<0,segments=first?4:2;
      const axis=V(),up=V(),ahead=V(),origin=V(),p=V();
      if(first){
        const start=V(s*.193,.016,.002),tip=V(s*.332,.021,.039);
        origin.lerpVectors(start,tip,.425);
        axis.subVectors(tip,start).normalize();
        ahead.crossVectors(axis,V(0,1,0)).normalize().multiplyScalar(-s);
        up.crossVectors(ahead,axis).multiplyScalar(-s);
        const roll=axis.clone().multiplyScalar(s);
        ahead.applyAxisAngle(roll,.59);up.applyAxisAngle(roll,.59);
      }else{
        axis.set(0,0,-1);up.set(s,0,0);ahead.set(0,-1,0);
      }
      function vertex(x,y,z,shade=0,tone=skin){
        p.copy(origin).addScaledVector(axis,x).addScaledVector(up,y).addScaledVector(ahead,z);
        point(k,p.x,p.y,p.z,tone);
        if(tone===skin){
          const step=Math.round(clamp(shade)*31);
          D[D.length-1]=8+step;
          glaze(skin,skinShadow,step/31);
        }
        return P.length/3-1;
      }
      let index=first?cuffs:I;
      function tri(a,b,c){
        if(reverse)index.push(a,c,b);
        else index.push(a,b,c);
      }
      function bridge(a,b){
        for(let i=0;i<a.length;i++){
          const j=(i+1)%a.length;
          tri(a[i],b[i],a[j]);tri(a[j],b[i],b[j]);
        }
      }
      function end(ring,top){
        for(let i=1;i<ring.length-1;i++){
          if(top)tri(ring[0],ring[i+1],ring[i]);
          else tri(ring[0],ring[i],ring[i+1]);
        }
      }
      let last;
      if(first){
        // A tapered forearm and the turned edge of the sleeve follow the
        // same arc into the wrist. Leave room for the thenar pad.
        for(const [z,cx,y,w,d,c] of [
          [-.263,.078,-.115,.054,.048,cloth],[-.189,.046,.006,.05,.046,cloth],
          [-.123,.021,.024,.043,.038,cloth],
          [-.097,.013,.027,.04,.036,cloth],[-.09,.01,.027,.036,.032,navy],
          [-.077,.006,.028,.035,.031,navy],[-.074,.005,.028,.035,.031,cloth],
          [-.07,.004,.028,.033,.029,cloth],[-.069,.004,.028,.024,.019,navy]
        ]){
          const ring=[];
          for(let i=0;i<16;i++){
            const a=TAU*i/16;
            ring.push(vertex(cx+w*sin(a),y+d*cos(a),z,0,c));
          }
          if(last)bridge(last,ring);
          else end(ring,false);
          last=ring;
        }
      }
      // Four slightly unequal fingers. The wrist starts round,
      // then flattens at the palm heel and rises over the knuckles.
      const edges=[-.039,-.0188,.0015,.0208,.0384],cols=4*segments;
      index=I;last=null;
      const palm=[
        [-.087,.003,.023,.006,.05],[-.077,.003,.023,.007,.049],
        [-.061,.003,.026,.007,.047],
        [-.049,.001,.035,.004,.046],[-.032,0,.039,.003,.044],
        [-.018,0,.039,.013,.043],[-.008,0,.039,.019,.041],
        [0,0,.039,radius,.04]
      ];
      if(first){
        palm.splice(0,2,[-.255,.076,.036,-.135,-.074],[-.189,.046,.032,-.017,.035],
          [-.13,.024,.03,.001,.046],
          [-.098,.013,.027,.007,.047],[-.077,.006,.025,.008,.046]);
      }
      for(let j=0;j<palm.length;j++){
        if(!first&&(j===1||j===3||j===6))continue;
        const [z,mid,w,lo,hi]=palm[j],ring=[],t=clamp((z+.077)/.077);
        for(let i=0;i<=2*cols+1;i++){
          const top=i<=cols,q=top?i:2*cols+1-i;
          const f=min(3,Math.floor(q/segments)),u=q/segments-f,a=2*q/cols-1;
          const along=lerp(edges[f],edges[f+1],u);
          const digit=smooth((t-.21)/.79);
          const x=lerp(mid+w*sin(a*1.47),along,digit);
          const arch=lerp(sqrt(max(.001,1-((x-mid)/w)**2)),.76+.24*sin(u*PI),digit);
          const soft=.5*(hi+lo)+.5*(top?1:-1)*(hi-lo)*arch;
          const y=soft+(top?.0026*sin(u*PI)*t-.004*t*a*a:0);
          const shadow=top?.25*digit*(1-sin(u*PI))+.23*abs(a)**4+.19*smooth((-z-.074)/.096):.32+.31*t;
          ring.push(vertex(x,y,z,shadow));
        }
        if(last)bridge(last,ring);
        else if(first)end(ring,false);
        else (sockets??=[]).push({ring,s});
        last=ring;
      }
      const bands=first?[.07,.188,.309,.379,.46,.581,.695,.76,.826,.923,.971,1]:
        [.157,.31,.466,.636,.785,.932,1];
      for(let digit=0;digit<4;digit++){
        const i=digit*segments,j=i+segments;
        let prev=last.slice(i,j+1).concat(last.slice(2*cols+1-j,2*cols+2-i));
        const width=(edges[digit+1]-edges[digit])*.498;
        const extent=[2.89,3.07,2.96,2.57][digit];
        for(const t of bands){
          const arc=t*extent,ring=[];
          const x0=(edges[digit]+edges[digit+1])*.5+.0013*sin(t*PI);
          const end=smooth((t-.904)/.105),scale=(1-.18*t)*(1-.82*end);
          const joint=exp(-(((t-.38)/.09)**2))+exp(-(((t-.747)/.077)**2));
          for(let q=0;q<prev.length;q++){
            const a=TAU*(q+.5)/prev.length,outer=sin(a),side=-cos(a);
            const x=x0+side*width*scale;
            const r=radius+width*(.92-.18*t)+outer*width*scale*(.935+.074*joint);
            const shadow=(.32+.26*t)*(1-outer)+.18*joint+.13*smooth((t-.87)/.13);
            ring.push(vertex(x,r*cos(arc),r*sin(arc),shadow));
          }
          bridge(prev,ring);prev=ring;
        }
        end(prev,true);
      }
      // The thumb passes under the inner end of the grip, opposite the
      // four fingers. Roll each cross-section with the local tangent.
      const thumb=[
        [-.01,.024,-.055,.008],[-.019,.022,-.046,.014],
        [-.031,.017,-.037,.0165],[-.04,.01,-.031,.014],
        [-.044,.001,-.03,.012],[-.044,-.012,-.026,.0116],
        [-.043,-.022,-.018,.011],[-.04,-.029,-.009,.0095],
        [-.037,-.031,-.003,.006],[-.036,-.031,0,.0027]
      ];
      const dir=V(),u=V(),v=V(),q=V();
      last=null;
      for(let i=0;i<thumb.length;i++){
        if(!first&&(i===1||i===5||i===8))continue;
        const row=thumb[i],ring=[],n=first?12:7;
        dir.fromArray(thumb[min(i+1,thumb.length-1)]).sub(q.fromArray(thumb[max(i-1,0)])).normalize();
        u.set(1,0,0).addScaledVector(dir,-dir.x).normalize();v.crossVectors(dir,u);
        for(let j=0;j<n;j++){
          const a=j*TAU/n;
          q.fromArray(row).addScaledVector(u,row[3]*sin(a)).addScaledVector(v,row[3]*cos(a));
          const shade=.1+.12*sin(i*1.47)**2+.52*smooth((.031-sqrt(q.y*q.y+q.z*q.z))/.015);
          ring.push(vertex(q.x,q.y,q.z,shade));
        }
        if(last)bridge(last,ring);
        else end(ring,false);
        last=ring;
      }
      end(last,true);
    }
    function drawBike(){
      const spoke=0xb9c7d0,paint=0xebb434;
      for(const k of [front,rear]){
        const hoop=(r,w,c)=>stamp(k,new T.TorusGeometry(r,w,near?(w<.01?4:7):far?3:5,near?32:far?14:18),0,0,0,1,1,1,c,0,PI/2);
        hoop(.294,.023,dark);
        if(mid)hoop(.266,.009,spoke);
        bar(k,navy,[-.054,0,0],[.054,0,0],.038);
        const count=near?9:far?2:4;
        for(let i=0;i<count;i++){
          const y=.272*cos(i*PI/count),z=.272*sin(i*PI/count);
          bar(k,spoke,[0,y,z],[0,-y,-z],.004,4);
        }
        if(near)orb(k,bronze,0,.226,0,.014,.029,.013,0,0,0,7,5);
      }
      let joint=frame;
      const pipe=(y,z,Y,Z,r=.022,c=paint,x=0,X=x)=>bar(joint,c,[x,y,z],[X,Y,Z],r);
      pipe(.316,-.496,.295,0,.019);
      pipe(.316,-.496,.582,-.113,.019);
      pipe(.295,0,.766,-.138,.028);
      pipe(.295,0,.559,.373,.032);
      pipe(.475,-.086,.521,.358,.026);
      joint=fork;
      pipe(.554,.369,.855,.307,.02,navy);
      pipe(.855,.307,.901,.386,.015,silver);
      bar(fork,navy,[-.242,.901,.386],[.242,.901,.386],.017);
      for(const s of [-1,1]){
        pipe(.575,.359,.316,.496,.018,paint,0,.046*s);
        bar(fork,dark,[s*.166,.901,.386],[s*.269,.901,.386],near?.02:.026,near?12:5);
      }
      if(near)for(const a of limbs)wrapGrip(a.grasp,a.s,.02);
      cushion(frame,navy,0,.752,-.126,.171,.067,.22);
      if(far){
        // A dark open-topped basket and its coloured plate remain legible
        // beyond the point where individual wires become sub-pixel.
        loft(fork,dark,[[.653,.143,.096,.539],[.8,.162,.117,.539],[.8,.141,.098,.539],[.68,.13,.085,.539]],6,.53);
        bar(fork,cloth,[-.075,.759,.658],[.075,.759,.658],.021);
      }else{
        cushion(fork,dark,0,.658,.539,.299,.022,.204);
        cushion(fork,cloth,0,.756,.659,.151,.047,.013);
        for(const s of [-1,1]){
          pipe(.673,.438,.801,.426,.008,dark,.145*s,.159*s);
          pipe(.673,.641,.801,.652,.008,dark,.145*s,.159*s);
          pipe(.801,.426,.801,.652,.009,dark,.159*s);
          pipe(.801,.539+.113*s,.801,.539+.113*s,.009,dark,-.159,.159);
          if(mid)pipe(.723,.539+.109*s,.723,.539+.109*s,.005,dark,-.155,.155);
        }
      }
      if(mid){
        for(let i=-2;i<=2;i++)pipe(.669,.642,.803,.654,.0047,dark,.049*i,.053*i);
        orb(fork,0xfff6bf,0,.615,.428,.045,.036,.039);
        if(near){
          for(const u of [-1,1]){
            pipe(.888,.396,.876,.466,.008,navy,u*.146,u*.225);
            arc(fork,dark,[u*.155,.89,.397],[u*.13,.903,.573],[u*.04,.636,.388],.0038);
          }
          orb(fork,bronze,.139,.928,.386,.03,.024,.027,0,0,0,10,6);
        }
        joint=frame;
        orb(frame,0xf3494d,0,.71,-.213,.033,.023,.027,0,0,0,near?8:n,near?5:v);
        pipe(.372,.001,.342,-.49,.008,dark,.062);
        pipe(.218,.001,.29,-.49,.008,dark,.062);
      }
      bar(crank,navy,[.047,0,0],[.085,0,0],.083,near?18:10);
      if(!far)bar(crank,silver,[.084,0,0],[.091,0,0],.047,near?13:8);
      for(const s of [-1,1])bar(crank,navy,[s*.097,0,0],[s*.097,s*.121,0],.016);
      for(const k of ped)cushion(k,dark,0,0,0,.141,.039,.092);
    }
    // Use the rider's ordinary steering, front and rear wheel bones. The
    // battery and footboard remain rigid while the handlebars follow a turn.
    function drawElectric(blue){
      const paint=blue?0x119be3:0xefb428,trim=blue?0xe8f6fb:0xffdb77;
      const rubber=0x252b32,steel=0x9eaeb8;
      for(const sign of [-1,1]){
        const k=sign>0?front:rear,parent=sign>0?fork:frame,z=sign*.496;
        const disc=(r,w,tone)=>bar(k,tone,[-w,0,0],[w,0,0],r,near?(r<.08?16:24):12);
        disc(.196,.042,rubber);disc(.164,.044,trim);disc(.153,.046,paint);
        disc(.065,.063,dark);
        stamp(k,new T.TorusGeometry(.186,.026,near?7:5,near?32:16),0,0,0,1,1,1,rubber,0,PI/2);
        for(const s of [-1,1]){
          bar(parent,rubber,[s*.064,.213,z],[s*.064,.406,z-.11*sign],.022);
          if(near)orb(k,bronze,.048*s,.103,.048,.006,.018,.031,0,0,0,7,5);
        }
        if(mid)for(const s of [-1,0,1]){
          const x=s*.044;
          arc(parent,paint,[x,.367,z-.181],[x,.517,z],[x,.367,z+.181],.026);
        }
      }
      cushion(frame,navy,0,.198,.015,.242,.128,.546);
      cushion(frame,rubber,0,.269,.015,.33,.04,.592);
      cushion(frame,paint,0,.475,-.316,.243,.376,.306);
      cushion(frame,rubber,0,.693,-.302,.287,.107,.413);
      cushion(frame,0xe44e42,0,.508,-.518,.163,.049,.058);
      bar(frame,navy,[0,.224,.219],[0,.461,.405],.062);
      bar(fork,paint,[0,.426,.403],[0,.953,.291],.049);
      bar(fork,rubber,[0,.923,.302],[0,1.029,.271],.033);
      if(near)for(const a of limbs)wrapGrip(a.grasp,a.s,.02);
      cushion(fork,rubber,0,1.043,.271,.136,.061,.105);
      for(const s of [-1,1]){
        bar(frame,trim,[s*.125,.264,-.219],[s*.125,.52,-.517],.016);
        bar(fork,rubber,[0,1.023,.272],[s*.225,1.034,.238],.016);
        bar(fork,rubber,[s*.178,1.034,.23123],[s*.307,1.04,.21423],near?.02:.024,near?12:5);
        if(mid){
          bar(fork,steel,[s*.173,1.024,.246],[s*.281,1.015,.314],.006);
          bar(frame,rubber,[s*.088,.228,-.203],[s*.088,.213,-.496],.021);
          cushion(frame,trim,.123*s,.602,-.316,.008,.027,.211);
          bar(frame,trim,[s*.125,.565,-.308],[s*.125,.504,-.358],.012);
          bar(frame,trim,[s*.125,.504,-.358],[s*.125,.504,-.293],.012);
          bar(frame,trim,[s*.125,.504,-.293],[s*.125,.446,-.335],.012);
        }
      }
      loft(fork,blue?rubber:paint,[[.626,.15,.114,.523],[.775,.162,.133,.523],
        [.775,.147,.118,.523],[.651,.136,.104,.523]],8,.43);
      for(const s of [-1,1]){
        bar(fork,rubber,[s*.159,.844,.392],[s*.159,.844,.654],.011);
        bar(fork,rubber,[-.159,.844,.523+s*.131],[.159,.844,.523+s*.131],.011);
        for(const j of [-1,0,1])bar(fork,rubber,[s*.158,.772,.523+j*.128],[s*.158,.844,.523+j*.128],.009);
      }
      cushion(fork,paint,0,.728,.653,.222,.063,.01);
      cushion(fork,trim,0,.728,.661,.095,.016,.007);
      orb(fork,cream,0,.606,.635,.074,.038,.036);
      if(near){
        cushion(fork,0x6ee4cd,0,1.076,.259,.069,.01,.035);
        cushion(frame,0x2a968e,0,.454,-.555,.133,.076,.013);
        bar(frame,rubber,[-.097,.61,-.565],[.097,.61,-.565],.016);
        for(const s of [-1,1])bar(frame,rubber,[s*.09,.575,-.458],[s*.09,.61,-.565],.016);
      }
    }
    // First-person version of the shared bicycle. Coordinates are local to the
    // centre clamp, looking down -Z. Both brakes have a continuous cable.
    function drawHandlebar(){
      const rubber=0x222b32,grip=0x273845,paint=style===1?0x119be3:style===2?0xefb428:0xebb434,alloy=0x839099;
      const rod=(a,b,r,c=rubber,s=10)=>bar(frame,c,a,b,r,s);
      const bend=(a,b,d,r,c=rubber)=>arc(frame,c,a,b,d,r,10,9);
      rod([0,-.26,-.055],[0,-.059,.004],.033,paint,16);
      rod([0,-.109,-.012],[0,-.016,.003],.025,rubber,16);
      rod([0,-.067,0],[0,.005,0],.034,rubber,16);
      rod([0,-.055,0],[0,-.042,0],.035,paint,16);
      if(style){
        cushion(frame,paint,0,.014,0,.133,.048,.101);
        cushion(frame,grip,0,.038,.003,.119,.015,.084);
        cushion(frame,0x111f2b,0,.046,.004,.101,.006,.065);
        for(let j=-2;j<=2;j++)cushion(frame,0x80e4cf,j*.016,.05,.005,.012,.004,.024);
        cushion(frame,alloy,0,.05,.027,.036,.004,.004);
      }else{
        cushion(frame,grip,0,.009,0,.06,.032,.074);
        cushion(frame,paint,0,.027,.002,.052,.008,.054);
        cushion(frame,0xdceadb,0,.033,.005,.042,.005,.033);
        // A miniature route icon, not a scannable code.
        for(let j=-1;j<=1;j++)for(let i=-2;i<=2;i++)if((i*j+j+3)%3)
          cushion(frame,rubber,i*.007,.036,.005+j*.007,.005,.003,.005);
      }
      const basket=0x222c35;
      cushion(frame,basket,0,-.203,-.179,.301,.017,.205);
      if(style){
        for(const s of [-1,1]){
          cushion(frame,basket,.154*s,-.144,-.179,.015,.11,.223);
          cushion(frame,basket,0,-.144,-.179+.108*s,.31,.11,.014);
        }
        cushion(frame,paint,0,-.094,-.288,.322,.016,.016);
      }
      for(let i=-4;i<=4;i++)rod([i*.03,-.194,-.269],[i*.03,-.194,-.083],.0021,alloy,5);
      for(let j=0;j<3;j++){
        const y=-.187+j*.069,x=.149+j*.007;
        for(const s of [-1,1]){
          const z=-.18+s*(.102+.005*j);
          rod([-x,y,z],[x,y,z],j===2?.0055:.003,basket,8);
          rod([s*x,y,-.282-.005*j],[s*x,y,-.078+.005*j],j===2?.0055:.003,basket,8);
        }
      }
      for(const s of [-1,1]){
        for(let j=-3;j<=3;j++){
          rod([j*.049,-.199,-.18+.102*s],[j*.054,-.049,-.18+.112*s],.0036,basket,6);
          rod([s*.149,-.199,-.18+j*.034],[s*.163,-.049,-.18+j*.037],.003,basket,6);
        }
        bend([.012*s,.001,0],[.118*s,.011,-.025],[.247*s,.018,.017],.013,grip);
        const tip=[s*.332,.021,.039];
        rod([.193*s,.016,.002],tip,.019,rubber,13);
        rod([.185*s,.016,.001],[.197*s,.016,.003],.022,paint);
        rod([.168*s,.014,-.009],[.183*s,.017,0],.021,alloy);
        for(let j=1;j<6;j++)rod([s*(.288+.006*j),.021,.028+.0017*j],
          [s*(.291+.006*j),.021,.029+.0017*j],.0204,grip,11);
        orb(frame,rubber,...tip,.021,.021,.022);
        bend([.176*s,.014,-.016],[.193*s,.015,-.073],[.289*s,.008,-.032],.0063,alloy);
        bend([.193*s,.013,-.031],[.094*s,.075,-.074],[.032*s,-.126,-.056],.003,0x31393f);
        wrapGrip(frame,s,.019,true);
      }
      // Thumb-operated brass bell with a steel striker.
      rod([.124,.006,-.006],[.124,.032,-.015],.016,alloy);
      orb(frame,0x334354,.124,.034,-.015,.031,.023,.031);
      orb(frame,0xc7d3da,.124,.056,-.015,.007,.003,.007);
      rod([.139,.035,.003],[.169,.028,.031],.006,alloy);
      cushion(frame,rubber,.17,.026,.032,.023,.011,.016);
    }
    function drawHeart(){
      const outline=new T.Shape();
      outline.moveTo(0,-.113);
      outline.bezierCurveTo(-.032,-.074,-.125,-.033,-.119,.041);
      outline.bezierCurveTo(-.114,.112,-.03,.114,0,.056);
      outline.bezierCurveTo(.032,.114,.114,.112,.119,.041);
      outline.bezierCurveTo(.125,-.033,.032,-.074,0,-.113);
      const g=new T.ExtrudeGeometry(outline,{depth:.034,curveSegments:near?8:5,bevelThickness:.018,bevelSize:.01,bevelSegments:2});
      stamp(love,g,0,0,-.016,1,1,1,red);
      orb(love,0xffb0ae,-.066,.054,.036,.009,.022,.005,0,0,-.704);
      if(mid){
        emblem(love,bronze,.157,.089,.015,.025,.33);
        emblem(love,cream,-.165,.051,.01,.019,-.175);
      }
    }
    function drawCamera(){
      cushion(photo,navy,0,0,0,.251,.135,.091);
      cushion(photo,silver,0,.047,.004,.253,.054,.092);
      cushion(photo,0x434448,-.095,0,.015,.055,.124,.089);
      bar(photo,silver,[0,0,.04],[0,0,.084],.058,near?22:12);
      bar(photo,0x111824,[0,0,.081],[0,0,.091],.047,near?22:12);
      orb(photo,0x2e5e72,0,0,.092,.034,.034,.012);
      orb(photo,0xd1ebf6,-.012,.012,.104,.011,.011,.003);
      cushion(photo,0xfff8c7,.081,.047,.054,.048,.027,.012);
      cushion(photo,0xbf4646,-.088,.08,.006,.028,.017,.023);
      if(mid)arc(photo,dark,[-.085,-.056,.021],[0,-.261,.035],[.104,-.06,.018],.005);
      emblem(flash,0xfff5c0,.002,0,0,.109,.12);
    }
    function drawCheer(){
      for(const s of [-1,1]){
        emblem(cheer,bronze,.344*s,.214,0,.049,.18*s);
        emblem(cheer,cream,.286*s,.301,.006,.028,-.3*s);
      }
    }
    // Accessories have their own skinned mesh, preserving the same 32 cached
    // body styles as classmates change clothes and wearables independently.
    function drawSpecs(){
      const key=far?3:lod;
      if(!rims.has(key))rims.set(key,new T.TorusGeometry(.063,near?.005:.0065,near?7:far?3:4,near?28:mid?16:9));
      const rim=rims.get(key);
      const lacquer=0x3e2833;
      arc(head,lacquer,[-.033,-.011,.245],[0,.004,.254],[.033,-.011,.245],.0052);
      for(const s of [-1,1]){
        stamp(head,rim,s*.091,-.016,.229,1,.805,1,lacquer,0,.294*s);
        if(!mid)continue;
        bar(head,bronze,[s*.15,-.011,.21],[s*.173,-.009,.196],.0063);
        arc(head,lacquer,[s*.172,-.009,.196],[s*.238,.006,.133],[s*.252,-.009,.015],.0053);
        if(near){
          // Brass hinge and a short skylight reflection along the lens.
          arc(head,0xd5edf6,[s*.133,.005,.222],[s*.126,.018,.225],[s*.11,.023,.23],.0025,4);
          bar(head,bronze,[s*.15,-.005,.214],[s*.165,-.005,.21],.006,7);
          orb(head,0xffdfab,s*.034,-.026,.239,.006,.011,.007,0,.2*s,-s*.29,8,5);
          orb(head,cream,s*.161,-.007,.211,.003,.003,.003);
        }
      }
    }
    function drawCatBand(){
      const b=cap?.034:0,velvet=0x353348;
      for(const s of [-1,1]){
        arc(head,velvet,[s*.248,.042,.053],[s*.242,.262+b,.073],[0,.265+b,.078],.018);
        if(near)arc(head,0x726384,[s*.249,.047,.068],[s*.242,.262+b,.089],[0,.265+b,.094],.0043);
        loft(head,velvet,[
          [.18+b,.064,.035,.101,s*.155],[.212+b,.089,.05,.1,s*.161],
          [.245+b,.08,.049,.103,s*.169],[.348+b,.031,.023,.111,s*.213],
          [.364+b,.016,.015,.111,s*.218],[.368+b,.006,.004,.111,s*.218]
        ],near?16:9,.77);
        loft(head,0xff9f9e,[
          [.22+b,.05,.012,.146,s*.172],[.24+b,.056,.017,.146,s*.176],
          [.314+b,.016,.009,.14,s*.211],[.325+b,.004,.003,.139,s*.213]
        ],near?12:7);
        if(near){
          arc(head,0xffded2,[.145*s,.249+b,.163],[.17*s,.263+b,.163],[.186*s,.286+b,.156],.0038);
          if(s<0){
            // A single enamel star on the left velvet ear.
            emblem(head,bronze,-.202,.224+b,.151,.024,.29);
            orb(head,cream,-.202,.224+b,.156,.007,.007,.004,0,0,0,7,4);
          }
        }
      }
    }
    function drawHeadset(){
      const leather=0x282534,b=cap?.038:bun?.009:-.012;
      for(const s of [-1,1]){
        const r=s*(long?.276:.26);
        arc(head,leather,[r,.028,.014],[r,.285+b,.047],[0,.282+b,.048],.028,near?11:6);
        if(mid)arc(head,cloth,[r+s*.022,.055,.015],[r+s*.019,.302+b,.047],[0,.304+b,.048],.012,near?11:6);
        if(near){
          arc(head,highlight,[r+s*.026,.067,.028],[r+s*.018,.302+b,.06],[0,.304+b,.061],.0038,12);
          bar(head,bronze,[r+s*.017,.086,.014],[r+s*.033,.068,.014],.019,9);
        }
        orb(head,leather,r,.001,.002,.047,.107,.1,0,0,0,near?16:8,near?13:6);
        bar(head,silver,[r,.001,.004],[r+s*.055,.001,.004],.094,near?22:10);
        bar(head,cloth,[r+s*.037,.001,.004],[r+s*.074,.001,.004],.089,near?22:10);
        orb(head,highlight,r+s*.068,.001,.004,.018,.078,.078);
        if(mid){
          bar(head,navy,[r+s*.012,.111,.013],[r+s*.046,.061,.008],.02,8);
          bar(head,navy,[r+s*.08,.001,.004],[r+s*.087,.001,.004],.052,near?19:9);
          for(let j=-2;j<=2;j++){
            const h=(2.8-abs(j))*.009;
            bar(head,cream,[r+s*.088,.001-h,.004+j*.012],[r+s*.088,.001+h,.004+j*.012],.0035,5);
          }
        }
      }
    }
    function angularFrames(sun){
      const color=sun?0x252639:0xb37a42;
      // Wrap the rim, lens and highlights around the same curved surface.
      // The bevel is a closed strip so no eye shows around the lens corners.
      const steps=near?28:mid?16:8,power=sun?.58:.72;
      const inner=sun?.83:.884;
      const profile=near?[[1,-.006,color],[1,.003,color],[.955,.008,sun?0x444054:0xf6c983],
        [inner,.006,color],[inner,-.004,color]]:[[1,-.004,color],[1,.006,color],[inner,.006,color]];
      const width=profile.length;
      for(const s of [-1,1]){
        const v=(u,y,d=0)=>[s*(.094+u),y,.228-u*.329-u*u*.76+d];
        const start=P.length/3;
        for(let i=0;i<steps;i++){
          const a=TAU*i/steps,x=sin(a),y=cos(a);
          const u=.069*Math.sign(x)*abs(x)**power,h=.047*Math.sign(y)*abs(y)**power;
          for(const [radius,z,tone] of profile){
            point(head,...v(u*radius*(1+h*1.06),h*radius-.016+.037*u,z),tone);
          }
          const j=start+i*width,k=start+(i+1)%steps*width;
          for(let l=0;l<(near?width:width-1);l++){
            const p=j+l,q=k+l,next=(l+1)%width;
            if(s>0)I.push(p,j+next,q,q,j+next,k+next);
            else I.push(p,q,j+next,q,k+next,j+next);
          }
        }
        if(sun){
          const center=P.length/3;
          point(head,...v(0,-.016,.005),0x32445a);
          for(let i=0;i<steps;i++){
            const k=3*(start+width*i+(near?3:2)),a=center+1+i,b=center+1+(i+1)%steps;
            point(head,P[k],P[k+1],P[k+2]-.004,P[k+1]>-.012?0x18223c:0x52687b);
            if(s>0)I.push(center,b,a);else I.push(center,a,b);
          }
        }
        arc(head,color,[0,.005,.251],v(-.053,.009),v(-.065,-.002),.0056);
        if(mid){
          arc(head,color,v(.066,.012),[s*.231,.009,.163],[s*.256,-.003,.012],.0059);
          bar(head,sun?0x849fb2:0xffecd7,v(.021,.013,.009),v(.042,-.008,.009),.0034,5);
          orb(head,bronze,...v(.066,.009,.007),.007,.006,.005,0,0,0,7,4);
          if(near&&sun)bar(head,0xc2dce6,v(.006,.013,.01),v(.018,.001,.01),.002,5);
        }
      }
    }
    function drawLetter(){
      // Red presentation folder with gold foil details. The strokes are
      // modelled in the same local frame as the hands and need no font.
      const foil=0xffd482;
      cushion(letter,0xc53839,0,0,0,.426,.252,.022);
      if(!mid)return;
      for(const a of [-1,1]){
        bar(letter,foil,[-.196,a*.101,.013],[.196,a*.101,.013],.0023);
        bar(letter,foil,[a*.196,-.101,.013],[a*.196,.101,.013],.0023);
      }
      emblem(letter,foil,0,.062,.014,.022);
      if(!near){
        bar(letter,foil,[-.114,-.018,.014],[.114,-.018,.014],.014);return;
      }
      // 录 取 通 知 书, sketched in six-by-eight ems.
      const strokes=[
        ['16 46 44','15 45','04 64','34 30 20','13 22','02 32','33 60','43 53'],
        ['07 37','16 11','36 30','15 35','13 33','01 32','46 66 53 41','45 60'],
        ['07 16','04 14 11 20 60','27 67 55','46 55','21 25 65 61','45 41','24 64','23 63'],
        ['17 06','16 36','24 26','04 34','24 22 01','22 31','41 46 66 61 41'],
        ['06 46 43','03 63 60 50','37 30','56 65']
      ];
      for(let j=0;j<5;j++)for(const line of strokes[j]){
        const pts=line.split(' ').map(q=>[(j-2)*.052+(Number(q[0])-3)*.0068,-.039+Number(q[1])*.008,.015]);
        for(let k=1;k<pts.length;k++)bar(letter,foil,pts[k-1],pts[k],.0022,5);
      }
      bar(letter,foil,[-.08,-.071,.014],[.08,-.071,.014],.0026,5);
    }
    if(name==='body'){
      yield* drawHead();partID=0;yield;
      if(staff){
        // Use the same knee solver for uniform trousers. The cuff and
        // reflective bands are part of the sleeve, carried through the
        // elbow instead of rotating two separate caps into each other.
        function sleeve(a,colour,rows,bend){
          const first=K.length,n=10,start=first+bend*n,split=start+3*n;
          loft(a.elbow,colour,rows,n,.958);
          K.fill(a.fore,first,split);K.fill(a.arm,split);
          (flex??=[]).push({start,mid:a.elbow,n});
        }
        staff.uniform({trunk,head,limbs,near,mid,style,loft,bar,orb,cushion,arc,sleeve,trouserLeg});
      }
      else {
        regalia();
        if(far)streetOutfit();
        else{yield;yield* drawOutfit()}
        if(worn){
          if(worn.extra===1||worn.frames===1)drawSpecs();
          if(worn.extra===2)drawCatBand();
          if(worn.extra===3)drawHeadset();
          if(worn.frames>1)angularFrames(worn.frames===3);
        }
      }
    }
    else if(name==='mask'||name==='locks')yield* drawHead();
    else if(name==='coat'){regalia();streetOutfit()}
    else if(name==='gold')angularFrames(false);
    else if(name==='sun')angularFrames(true);
    else if(name==='letter')drawLetter();
    else if(name==='specs')drawSpecs();
    else if(name==='catband')drawCatBand();
    else if(name==='headset')drawHeadset();
    else if(name==='bike')drawBike();
    else if(name==='blueBike'||name==='yellowBike')drawElectric(name==='blueBike');
    else if(name==='handlebar')drawHandlebar();
    else if(name==='heart')drawHeart();
    else if(name==='photo')drawCamera();
    else if(name==='cheer')drawCheer();
    if(staff&&name==='body')for(let i=0;i<K.length;i++){
      if(K[i]!==trunk)continue;
      const j=i*3,y=P[j+1];
      const fit=smooth((y+.117)/.18)*smooth((.373-y)/.25);
      P[j]*=1-(style&1?.135:.075)*fit;
      P[j+2]*=1-(style&1?.115:.083)*fit;
    }
    const hips=!staff&&near&&(outfit===0||outfit===1&&!sundress||outfit===7);
    // Shape the cloth and its trim together, after fitting the lettering,
    // lapels and pockets. Work in torso space so all layers follow the
    // same ribcage, lumbar curve and flare above the hips.
    if(!staff&&(name==='body'||name==='coat')){
      const ease=outfit===4||outfit===6?.79:outfit===2?.5:graduate||bridal?.42:outfit===0?.75:1;
      for(let i=0;i<K.length;i++){
        if(K[i]!==trunk&&K[i]!==hem&&K[i]!==waist)continue;
        const j=i*3,y=P[j+1];
        if(y<=-.09||y>=.44)continue;
        const x=P[j],z=P[j+2];
        const shoulder=smooth((y-.19)/.169)*smooth((.44-y)/.056)*smooth((abs(x)-.059)/.104);
        const waistline=smooth((y+.03)/.17)*smooth((.277-y)/.139);
        const chest=smooth((y-.15)/.119)*smooth((.419-y)/.132);
        const lower=smooth((y+.09)/.081)*smooth((.128-y)/.114);
        const front=smooth((z+.032)/.106),back=smooth((.022-z)/.117);
        // A straight grade across the bib keeps each printed stroke on
        // the panel, even when a long edge has no intermediate vertex.
        const slope=outfit===4||outfit===6?.013:masculine?.011:.032;
        const dart=y<.09?-.012*smooth((y+.066)/.156):y<.303?
          -.012+slope*(y-.09)/.213:(slope-.012)*(.44-y)/.137;
        P[j]=x*(1+(masculine?.026:-.084)*shoulder+ease*((masculine?.043:-.054)*chest
          -(masculine?.038:.116)*waistline+(masculine?-.055:-.052)*lower));
        P[j+2]=z+ease*(waistline*.021*back+dart*front-.008*lower*back);
        if(near&&i<garmentEnd&&K[i]===trunk&&!finish[2*i]){
          const side=smooth((abs(x)-.084)/.088)*smooth((.122-abs(z))/.093);
          const sleeve=side*smooth((y-.089)/.165)*smooth((.436-y)/.097);
          const sideFold=side*waistline*(.42+.58*smooth((.066-z)/.109));
          const gather=lower*smooth((.154-abs(x))/.103)*smooth((.085-y)/.107);
          finish[2*i+1]=Math.round(149*sleeve+92*sideFold+58*gather);
        }
        if(hips&&i<garmentEnd&&K[i]===trunk&&y<.105){
          const tuck=!masculine&&outfit===1?.017:outfit===0?.005:0;
          const flare=smooth((.105-y)/.103);
          P[j+1]+=tuck*flare;
          P[j+2]+=.004*flare*front;
          // Lift the front of the jersey with the leading thigh. Fade
          // below the pockets and race number, keeping the trim pinned.
          const pull=.49*smooth((.091-y)/.118)*smooth((z+.038)/.122);
          if(pull>.003)(riseWeights??=[]).push([i,P[j],P[j+1],P[j+2],pull]);
        }
      }
    }
    // Sleeves occupy the tail of the index buffer. Showing the bare
    // forearms only changes the draw range, with no extra draw or rebind.
    yield;
    const g=new T.BufferGeometry(),bare=I.length;
    if(cuffs)I.push(...cuffs);
    g.setIndex(I);
    g.setAttribute('position',new T.Float32BufferAttribute(P,3));
    // Rigid weights are exactly one or zero. Normalised attributes keep
    // these values exact and avoid retaining 32-bit weights per vertex.
    const joints=new Uint8Array(K.length*4),weights=new Uint8Array(K.length*4);
    for(let i=0;i<K.length;i++){
      joints[4*i]=K[i];weights[4*i]=255;
      // The waist stays fitted while the lower pleats swing away from
      // the moving legs. Blend the fold tips back into the waistband.
      if(K[i]===hem&&P[3*i+1]>-.182){
        const gain=Math.round(smooth((P[3*i+1]+.182)/.207)*255);
        joints[4*i+1]=waist;weights[4*i]=255-gain;weights[4*i+1]=gain;
      }
      // Feather the free lengths into roots which follow the head.
      if(near&&long&&K[i]===hair&&P[3*i+1]>-.168){
        const w=Math.round(255*smooth((P[3*i+1]+.168)/.17));
        joints[4*i+1]=head;weights[4*i]=255-w;weights[4*i+1]=w;
      }
    }
    if(collar)for(const [i,w] of collar.weights){
      const j=i*4;
      joints[j+1]=head;weights[j]=255-w;weights[j+1]=w;
    }
    g.setAttribute('color',new T.Uint16BufferAttribute(C,3,true));
    if(finish)g.setAttribute('portraitPart',new T.Uint8BufferAttribute(finish,2));
    g.setAttribute('skinIndex',new T.BufferAttribute(joints,4));
    g.setAttribute('skinWeight',new T.BufferAttribute(weights,4,true));
    yield;surfaceNormals(g,reduced);
    // A little shared curvature softens the lighting where individual
    // swept locks meet. Keep the tips and the moving tails independent.
    if(crownSpan){
      const n=g.attributes.normal.array;
      for(let i=crownSpan[0];i<crownSpan[1];i+=3){
        const x=P[i],y=P[i+1],z=P[i+2];
        const blend=(masculine?.284:.229)*smooth((y-.018)/.174)*smooth((.264-z)/.126);
        normal.set(x,1.17*(y-.029),z-(masculine?.047:.067)).normalize();
        normal.set(lerp(n[i],normal.x,blend),lerp(n[i+1],normal.y,blend),lerp(n[i+2],normal.z,blend)).normalize();
        normal.toArray(n,i);
      }
    }
    // Transfer the broad planes of a smooth oval to the cheeks. Preserve
    // the geometric normals at the nose, lips, jaw and silhouette.
    if(faceSpan){
      const n=g.attributes.normal.array;
      for(let i=faceSpan[0];i<faceSpan[1];i+=3){
        const x=P[i],y=P[i+1],z=P[i+2],u=abs(x);
        if(z<.078||y<-.198)continue;
        const broad=smooth((z-.078)/.102)*smooth((y+.201)/.036);
        const blend=broad*(.293+.434*smooth((u-.012)/.039));
        const sx=x*.89,sy=.692*(y+.015),sz=z-.005;
        const w=blend/sqrt(sx*sx+sy*sy+sz*sz);
        normal.set(n[i]*(1-blend)+sx*w,n[i+1]*(1-blend)+sy*w,n[i+2]*(1-blend)+sz*w).normalize();
        normal.toArray(n,i);
      }
    }
    // The forearm and palm turn independently. Give both overlapping
    // rings radial normals to soften the lighting across their end caps.
    if(wrists)for(const [start,count,side,arm,sleeve] of wrists){
      const n=g.attributes.normal;
      for(let i=start;i<start+count;i++){
        const x=P[3*i]-side*.0005,z=P[3*i+2]-(side?.002:0);
        // Match the two pressed halves of the sleeve in the relaxed pose.
        const slope=sleeve?sleeve*(z*.153-x*arm*.112):0;
        normal.set(x,slope,z).normalize();
        n.setXYZ(i,normal.x,normal.y,normal.z);
      }
    }
    // The jersey edging and the shoulder turn in different spaces.
    // Aim the bridge normals along the deltoid instead of across the seam.
    if(deltoids)for(const [start,end,s,top] of deltoids){
      const n=g.attributes.normal;
      for(let i=start;i<end;i++){
        normal.set((P[i*3]-s*.139)*.61,(P[i*3+1]-.375)*.773,P[i*3+2]).normalize();
        n.setXYZ(i,normal.x,normal.y,normal.z);
      }
      if(!near)continue;
      const a=limbs[s>0?1:0],p=g.attributes.position;
      // Move the top six rings from elbow space to the shoulder socket.
      // The inner edge follows the chest a little longer than the outside.
      const blend=[248,192,142,71,25,6],inside=[255,188,124,68,27,13];
      for(let row=0;row<blend.length;row++)for(let j=0;j<10;j++){
        const i=top-10*row+j,k=i*4;
        const outside=smooth(.55+.56*s*sin(TAU*j/10));
        const w=Math.round(lerp(inside[row],blend[row],outside));
        p.setY(i,p.getY(i)-.205);
        joints[k]=a.upper;joints[k+1]=a.shoulder;
        weights[k]=255-w;weights[k+1]=w;
      }
      for(let i=top-20;i<top+10;i++){
        const u=s*sin(TAU*(i-top)/10),j=i*3;
        if(i>=top){
          normal.set(s*(.016+.008*u),u*.051,P[j+2]).normalize();
        }else{
          const a=i<top-10?.25:.72;
          normal.set(P[j]+s*a*.037,a*.046*max(0,u),P[j+2]).normalize();
        }
        n.setXYZ(i,normal.x,normal.y,normal.z);
      }
    }
    if(flex){
      const elbowRamp=[29,103,188,255,188,103,29];
      const kneeRamp=[33,66,101,192,222,255,222,192,101,64,33];
      for(const {start,mid,n,knee} of flex){
        let k=4*start;
        for(const blend of knee?kneeRamp:elbowRamp)for(let i=0;i<n;i++,k+=4){
          joints[k+1]=mid;weights[k]=255-blend;weights[k+1]=blend;
        }
      }
    }
    // The shared centre line has symmetric influences. Towards the
    // outseams the leg takes over and follows the hip socket into a seat.
    if(riseWeights)for(const [i,x,y,z,w] of riseWeights){
      const p=g.attributes.position,j=i*4;
      const left=Math.round(255*w*(1-smooth((x+.051)/.102))),right=Math.round(255*w)-left;
      const width=1-.081*(left+right)/255;
      p.setXYZ(i,(x-.087*(right-left)/255)/width,y,z/width);
      joints[j]=trunk;joints[j+1]=limbs[0].thigh;joints[j+2]=limbs[1].thigh;
      weights[j]=255-left-right;weights[j+1]=left;weights[j+2]=right;
    }
    // Compute the pleats as one smooth surface before converting their
    // offsets to hip space. Blend the centre fold between both thighs.
    if(summerPleats){
      const {first,end,count}=summerPleats,p=g.attributes.position;
      for(let i=first;i<=end;i++){
        const x=p.getX(i),z=p.getZ(i),u=(i-first)%count;
        const t=cos(TAU*u/count),mix=smooth((x+.081)/.162);
        const pull=i>=end-count?1:.191+.487*smooth((t+.26)/1.03);
        const left=Math.round(255*pull*(1-mix)),right=Math.round(255*pull)-left;
        joints[4*i]=hem;joints[4*i+1]=limbs[0].thigh;joints[4*i+2]=limbs[1].thigh;
        weights[4*i]=255-left-right;weights[4*i+1]=left;weights[4*i+2]=right;
        p.setX(i,(x-.087*(right-left)/255)/(1-.081*pull));
        p.setZ(i,z/(1-.081*pull));
      }
    }
    // Make the wrist follow both joints. Form the normals on the relaxed
    // hand, then express its innermost ring in elbow space, just beneath
    // the sleeve. Neither a bend nor a turn opens the seam.
    if(sockets)for(const {ring,s} of sockets){
      const lower=limbs[s>0?1:0].lower,{position:p,normal:n}=g.attributes;
      for(const i of ring){
        joints[4*i]=lower;
        p.setXYZ(i,(p.getX(i)-s*.028)/.827,-.222,(p.getZ(i)+.003)/.827);
        normal.fromBufferAttribute(n,i);normal.y=-.13;normal.normalize();
        n.setXYZ(i,normal.x,normal.y,normal.z);
      }
    }
    return {g,tones:new Uint8Array(D),bare};
  }
  function getGeometry(name,choice,lod,tone=0){
    const model=name==='streetBike'?'bike':name;
    const style=model==='catband'||model==='headset'?choice>>3:0;
    if(model!=='bike'&&model!=='headset')choice=0;
    const key=name+'-'+style+'-'+lod,dye=choice&7,uid=key+'-'+dye+'-'+tone;
    if(painted.has(uid))return painted.get(uid);
    if(!templates.has(key))templates.set(key,buildTemplate(model,style,lod,0,model===name?null:{extra:0,frames:0}));
    const fit=templates.get(key);
    const geometry=dye||tone?recolour(fit,dye,tone):fit.g;
    painted.set(uid,geometry);return geometry;
  }
  function recolour({g,tones},dye,tone=0){
    const out=new T.BufferGeometry();
    out.setIndex(g.index);
    for(const [k,v] of Object.entries(g.attributes))out.setAttribute(k,v);
    const tint=g.attributes.color.clone();
    for(let i=0;i<tones.length;i++){
      if(!tones[i])continue;
      const c=tones[i]>=8?gripInk(tone,tones[i]):swatches[dye][tones[i]-1];
      tint.setXYZ(i,c.r,c.g,c.b);
    }
    out.setAttribute('color',tint);
    return out;
  }

  // A look excludes height (a rig transform), the garment dye, and separate
  // glasses. Index and shape buffers can then be shared by all matching
  // classmates, even if they change colours while standing together.
  const tuckedHair=1<<18;
  const wardrobe=new Map(),spare=new Map(),pending=new Map();
  let retained=0,scheduled=false;
  function remember(look,style,lod,layers,sku,fit){
    const g=fit.g;
    fit.sku=sku;fit.look=look;fit.style=style;fit.lod=lod;fit.layers=layers;
    fit.refs=0;fit.dyes=[g];fit.bytes=g.index.array.byteLength+fit.tones.byteLength;
    for(const a of Object.values(g.attributes))fit.bytes+=a.array.byteLength;
    wardrobe.set(sku,fit);
    return fit;
  }
  // Keep recently vacated outfits for a return visit or an LOD reversal.
  // Only unreferenced entries count against this small byte budget.
  function park(fit){
    spare.set(fit.sku,fit);retained+=fit.bytes;
    while(retained>(preview?1100000:9000000)||spare.size>72){
      const old=spare.values().next().value;
      spare.delete(old.sku);wardrobe.delete(old.sku);retained-=old.bytes;
      for(const g of old.dyes)if(g)g.dispose();
    }
  }
  function relinquish(s){
    if(s.own&&!--s.own.refs)park(s.own);
    s.own=null;
  }
  function paintedBody(fit,dye){
    if(fit.dyes[dye])return fit.dyes[dye];
    const out=recolour(fit,dye);
    fit.bytes+=out.attributes.color.array.byteLength;
    return fit.dyes[dye]=out;
  }

  // The camera, local player and special poses always resolve immediately.
  // A new peer can wear the same outfit at street resolution while the
  // detailed mesh is sewn between frames. One pending job per unique cut.
  const idle=typeof requestIdleCallback==='function'?requestIdleCallback:null;
  const staged=!preview&&!staff&&(idle||typeof requestAnimationFrame==='function');
  function schedule(){
    if(scheduled)return;
    scheduled=true;
    if(idle)idle(prepare,{timeout:48});
    else requestAnimationFrame(()=>prepare(null));
  }
  function prepare(deadline){
    scheduled=false;
    const start=performance.now(),budget=deadline&&!deadline.didTimeout?3.5:2;
    for(const [sku,job] of pending){
      // Drop unused requests. Finish a partially built piece across short
      // doorway and distance changes, without ever binding it to an ID.
      if(job.frame!==serial&&(!job.steps||serial-job.frame>12)){
        pending.delete(sku);continue;
      }
      job.steps??=sew('body',job.style,job.lod,job.look,job.worn);
      let part;
      do{
        part=job.steps.next();
        if(part.done){
          park(remember(job.look,job.style,job.lod,job.layers,sku,part.value));
          pending.delete(sku);
        }
        if(performance.now()-start>=budget||(deadline&&!deadline.didTimeout&&deadline.timeRemaining()<1)){
          if(pending.size)schedule();
          return;
        }
      }while(!part.done);
    }
  }
  function selectBody(s,lod,pack,gradual){
    const style=s.style>>3;
    // Glasses are separate meshes. Reuse one of their masked-out bits
    // only in the local cut, so loose and tucked tails can coexist.
    const tuck=!lod&&s.extra===3&&style===1&&s.design.face===2;
    const look=(s.look&~((7<<10)|(3<<18)))|(tuck?tuckedHair:0);
    const layers=pack?1+s.frames+4*s.extra:0;
    // The extra bit for summer clothing lives only in this local cache.
    const sku=look+0x1000000*(style+4*(lod+3*layers));
    let fit=s.own;
    if(fit?.sku!==sku){
      fit=wardrobe.get(sku);
      if(!fit){
        if(gradual&&lod<2){
          let job=pending.get(sku);
          if(!job){
            job={look,style,lod,layers,worn:pack?{extra:s.extra,frames:s.frames}:null};
            pending.set(sku,job);schedule();
          }
          job.frame=serial;
          // Keep the current silhouette on screen when just the distance
          // changes. A different outfit must show its own colours at once.
          if(s.own&&s.own.look===look&&s.own.style===style&&
             (!s.own.layers||s.own.layers===1+s.frames+4*s.extra)){
            fit=s.own;lod=fit.lod;pack=!!fit.layers;
          }else return selectBody(s,2,true,false);
        }else{
          pending.delete(sku);
          const worn=pack?{extra:s.extra,frames:s.frames,crowded:seen.size>16}:null;
          fit=remember(look,style,lod,layers,sku,buildTemplate('body',style,lod,look,worn));
        }
      }
      if(fit!==s.own){
        if(spare.delete(fit.sku))retained-=fit.bytes;
        relinquish(s);fit.refs++;s.own=fit;
      }
    }
    s.lod=lod;s.pack=pack;
  }

  const px=new Uint8Array(42*42*4);
  for(let y=0;y<42;y++)for(let x=0;x<42;x++){
    const d=((x-20.5)**2+(y-20.5)**2)/441;
    px.set([255,255,255,255*max(0,1-d)**1.7],4*(y*42+x));
  }
  const tex=new T.DataTexture(px,42,42,T.RGBAFormat);
  tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
  const shadows=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-PI/2),
    new T.MeshBasicMaterial({map:tex,color:0x272633,transparent:true,opacity:.42,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}),150);
  shadows.name='同学脚下的影子';shadows.count=0;shadows.frustumCulled=false;
  shadows.instanceMatrix.setUsage(T.DynamicDrawUsage);students.add(shadows);
  if(!staff&&!preview&&typeof firstFrame!=='undefined')firstFrame.anticipate(shadows);
  const shadowMatrix=new T.Matrix4(),shadowScale=V(),shadowAngle=new T.Euler();
  function mark(x,y,z,yaw,w,d,pitch=0){
    shadowMatrix.makeRotationFromEuler(shadowAngle.set(pitch,yaw,0,'YXZ')).scale(shadowScale.set(w,1,d)).setPosition(x,y+.017,z);
    shadows.setMatrixAt(shadows.count++,shadowMatrix);
  }
  const down=V(0,-1,0),direction=V();
  function link(b,x,y,z,X,Y,Z,length){
    b.position.set(x,y,z);
    direction.set(X-x,Y-y,Z-z);
    const d=max(.0002,direction.length());
    b.scale.y=d/length;
    b.quaternion.setFromUnitVectors(down,direction.multiplyScalar(1/d));
  }
  // In the rest pose every joint is at the origin. The inverse matrices
  // stay constant across all figures, but the bones and poses are private.
  const bindPose=joints.map(()=>new T.Matrix4());
  // A reflection and the street view can draw the very same pose. Three
  // counts them as separate renders. Propagate the rig once per pose and
  // honour explicit scene/parent updates even between simulation steps.
  let serial=0,propagated=-1,revision=0;
  if(!staff&&!preview){
    const propagate=students.updateMatrixWorld;
    students.updateMatrixWorld=function(force){
      if(!force&&!this.matrixWorldNeedsUpdate&&propagated===serial)return;
      propagate.call(this,force);
      propagated=serial;revision++;
    };
  }
  function updateBones(){
    if(this.poseRevision===revision)return;
    // Each inverse bind matrix is identity. Copy the current world matrices
    // directly into Three's live buffer, which may have grown for a texture.
    const {bones,boneMatrices,boneTexture}=this;
    for(let i=0;i<bones.length;i++)bones[i].matrixWorld.toArray(boneMatrices,i*16);
    if(boneTexture)boneTexture.needsUpdate=true;
    this.poseRevision=revision;
  }
  function makeSkeleton(rig){
    const skeleton=new T.Skeleton(rig,bindPose.slice(0,rig.length));
    if(!staff&&!preview)skeleton.update=updateBones;
    return skeleton;
  }
  function newActor(){
    const obj=new T.Group(),rig=joints.slice(0,baseBones).map(label=>{const b=new T.Bone();b.name=label;return b});
    for(let i=0;i<baseBones;i++)(parents[i]<0?obj:rig[parents[i]]).add(rig[i]);
    const skeleton=makeSkeleton(rig),meshes=Object.create(null);
    if(!staff)for(const a of limbs){
      rig[a.upper].scale.set(.837,1,.837);
      rig[a.lower].scale.set(.827,1,.827);
    }
    return {obj,rig,skeleton,meshes,slot:null,stamp:-1,style:0,lod:2,yTop:0,
      raise:0,sitting:0,seat:0,pedal:0,shift:0,
      stride:{time:0,pace:0,coast:0,feet:[{},{}]}};
  }
  const extras=['','specs','catband','headset'],frames=['','specs','gold','sun'];
  const identity=new T.Matrix4();
  function show(s,name,active){
    let mesh=s.meshes[name];
    if(!active){if(mesh)mesh.visible=false;return}
    const asset=name==='extra'?extras[s.extra]:name==='frames'?frames[s.frames]:
      name==='bike'&&s.electric?(s.electric===1?'blueBike':'yellowBike'):
      name==='bike'&&s.pack&&s.lod===2?'streetBike':name;
    const skin=name==='bike'&&!s.lod?s.design.skin:0,key=s.style+32*s.lod+128*skin;
    let geometry;
    if(name==='body')geometry=paintedBody(s.own,s.style&7);
    else{
      if(mesh&&mesh.userData.asset===asset&&mesh.userData.key===key){mesh.visible=true;return}
      geometry=getGeometry(asset,s.style,s.lod,skin);
    }
    if(!mesh){
      mesh=new T.SkinnedMesh(geometry,material);
      mesh.bind(s.skeleton,identity);
      // All poses, including seats, raised hands and the handlebars, fit
      // this actor-local sphere. Cull each camera independently, including
      // reflections, without reskinning the cloth just to estimate bounds.
      mesh.name=name;mesh.receiveShadow=true;
      mesh.boundingSphere=new T.Sphere(V(0,.93,0),1.47);
      s.meshes[name]=mesh;s.obj.add(mesh);
    }
    if(name!=='body'){mesh.userData.asset=asset;mesh.userData.key=key}
    if(mesh.geometry!==geometry)mesh.geometry=geometry;
    mesh.visible=true;
  }
  // Close trousers use the knee joints only. Sleeve and wrist joints
  // are appended on demand without rebuilding any existing poses.
  function extendLimbs(s,count){
    const {rig,skeleton}=s;
    for(let k=rig.length;k<count;k++){
      const bone=new T.Bone();bone.name=joints[k];rig.push(bone);
      (parents[k]<0?s.obj:rig[parents[k]]).add(bone);
      skeleton.bones.push(bone);skeleton.boneInverses.push(bindPose[k]);
    }
    // Keep every pooled mesh on the original skeleton. A square bone
    // texture often already has space for the extra joint matrices.
    if(skeleton.boneMatrices.length<16*count){
      skeleton.dispose();skeleton.init();
    }
    skeleton.poseRevision=-1;
  }
  const aim=V();
  function roundBend(pivot,mid,u,v,leg){
    pivot.position.copy(v.position);
    pivot.scale.copy(u.scale);pivot.quaternion.copy(u.quaternion);
    aim.copy(down).applyQuaternion(u.quaternion);
    direction.copy(down).applyQuaternion(v.quaternion);
    // The projection along the bisector contracts with cos(half angle).
    // Leave some thickness at full flexion, even in a low riding pose.
    const f=max(0,.5-.5*aim.dot(direction)),bend=sqrt(f);
    mid.position.copy(v.position).addScaledVector(direction.sub(aim),(leg?.014:.0097)*bend*(1+.1*f));
    const width=(leg?.93:staff?1:.832)*(1+.182*f);
    mid.scale.set(width,sqrt(1-.846*f)*(u.scale.y+v.scale.y)*.5,width);
    mid.quaternion.slerpQuaternions(u.quaternion,v.quaternion,.5);
  }
  function bendPose(s,a,legs){
    const rig=s.rig;
    const count=s.design.varsityTop?joints.length:armBones;
    if(rig.length<count)extendLimbs(s,count);
    const fore=rig[a.fore],upper=rig[a.upper],lower=rig[a.lower],elbow=rig[a.elbow];
    // Turning the palm can roll the watch nearly 180 degrees. The skin
    // around the elbow follows the bend without winding around the wrist.
    fore.position.copy(lower.position);fore.scale.copy(lower.scale);
    fore.quaternion.setFromUnitVectors(aim.copy(down).applyQuaternion(upper.quaternion),
      direction.copy(down).applyQuaternion(lower.quaternion)).multiply(upper.quaternion);
    roundBend(rig[a.arm],elbow,upper,fore,false);
    if(s.design.varsityTop){
      // The cap follows a fraction of the humerus as it rotates up.
      const cap=rig[a.shoulder];
      cap.position.copy(upper.position);cap.scale.copy(upper.scale);
      const lift=smooth((.81-aim.copy(down).applyQuaternion(upper.quaternion).dot(down))/1.53);
      cap.position.y+=.026*lift;
      cap.position.x+=a.s*.009*lift;
      cap.quaternion.identity().slerp(upper.quaternion,.404);
    }
    if(legs)roundBend(rig[a.leg],rig[a.knee],rig[a.thigh],rig[a.shin],true);
  }
  function solveLeg(s,i,hipY,hipZ,fy,fz,turn,spread,bike,roll=0,foot=null){
    const a=limbs[i],k=s.rig,side=a.s;
    // Shift the pelvis onto the stance leg, counter-rotating relative
    // to the shoulders. The foot target remains fixed on the pavement.
    const x=side*spread,hipX=side*.087+s.shift;
    if(foot){
      hipY+=side*s.shift*.36;
      hipZ+=side*s.stride.drive*s.stride.power*.012;
    }
    const dy=fy-hipY,dz=fz-hipZ,dist2=max(.00001,dy*dy+dz*dz);
    const length=staff?.381:bike?.361:.374;
    // Let the knee straighten progressively near maximum extension.
    const room=length*length-.25*(dist2+(x-hipX)**2);
    const bend=foot?sqrt(lerp(max(0,room),.5*(room+sqrt(room*room+.000103))+.000115,foot.weight)/dist2):
      sqrt(max(0,length*length/dist2-.25));
    const covered=s.design.outfit===3||s.design.outfit===5;
    k[a.thigh].scale.x=k[a.thigh].scale.z=covered?.76:.919;
    k[a.shin].scale.x=k[a.shin].scale.z=covered?.78:.938;
    const ky=hipY+lerp(dy*.5+dz*bend,-.025+side*.004,s.seat);
    const kz=hipZ+lerp(dz*.5-dy*bend,.265+side*.007,s.seat);
    // The femur slopes gently inwards. Fade the offset into the planted
    // stride, where the knee has to track the shoe through turns.
    const align=staff||bike||s.flying?0:1-(foot?foot.weight:0);
    const kneeX=lerp(foot?(x+hipX)*.5:x,(x+hipX)*.5-side*(masculineFace(s.design.face)?.008:.016),align);
    link(k[a.thigh],hipX,hipY,hipZ,kneeX,ky,kz,thighLength);
    link(k[a.shin],kneeX,ky,kz,x,fy,fz,shinLength);
    k[a.shoe].position.set(x,fy,fz);
    k[a.shoe].rotation.set(turn,foot?foot.yawLocal:bike?0:side*.061,roll,'YXZ');
  }
  function poseArms(s,i,A,X,Y,Z,elbowX,elbowY,elbowZ,fx,roll=0,twist=0,order='XZY'){
    const a=limbs[i],b=s.rig,u=a.s;
    link(b[a.upper],u*shoulderOf(s),.384,0,u*elbowX,elbowY,elbowZ,.205);
    link(b[a.lower],u*elbowX,elbowY,elbowZ,u*X,Y,Z,.245);
    // The bicycle's palm centre is on the grip. The forearm ends
    // behind it at the wrist, so hands() has already posed the palm.
    if(A!=='bike'){
      b[a.palm].position.set(u*X,Y,Z);
      // Local -Y runs along the fingers and +Z towards the thumb. Apply
      // pronation about that long axis before aiming the hand at its grip.
      if(staff){
        // The hand signal is centred on the palm, with +Y along the
        // fingers. Keep that axis in line with the swinging forearm.
        const dy=Y-elbowY,dz=Z-elbowZ;
        const fall=smooth((-dy-.102)/.151);
        b[a.palm].rotation.set(atan2(dz,dy),u*(.89-.47*fall),-atan2(u*(X-elbowX),sqrt(dy*dy+dz*dz)),'XZY');
      }else b[a.palm].rotation.set(fx,twist,roll,order);
    }else if(!staff&&(!s.lod||u>0&&!s.pack&&s.lod===1&&(s.design.outfit===1||s.design.outfit===7))){
      // Project the back of the hand onto the wrist cross-section so the
      // watch follows pronation without shifting the elbow or wrist.
      const arm=b[a.lower],back=gripTarget.set(1,0,0).applyQuaternion(b[a.palm].quaternion);
      const x=direction.set(1,0,0).applyQuaternion(arm.quaternion).dot(back);
      const z=direction.set(0,0,1).applyQuaternion(arm.quaternion).dot(back);
      arm.rotateY(-atan2(z,x));
    }
    if(!staff){
      const grip=A==='heart'||A==='bike';
      if(A==='cheer')b[a.palm].scale.set(1.19,.59,1);
      else if(s.fresh)b[a.palm].scale.set(1.04,.59,1);
      else if(A==='photo')b[a.palm].scale.set(1.079,i?.638:.696,1);
      else b[a.palm].scale.set(grip?1.1:1,grip?.65:1,1);
    }
  }
  const gripTarget=V(),inverseChest=new T.Quaternion();
  function hands(s,i,A,time,g,sundress,settleSide) {
    const u=limbs[i].s,shoulder=shoulderOf(s);
    if(staff){
      const pose=staff.gesture(s,u,time);
      if(pose){poseArms(s,i,A,...pose);return}
    }
    if(s.flying){
      const v=s.glide,lift=.056*sin(2.38*time+.92*u),tip=.054*sin(1.89*time-.37*u);
      // Hover with relaxed elbows. Reach the leading arm further forward
      // as the other trails in the turn, keeping the palms towards the ground.
      const reach=.134*u*v,x=.522+.049*v,y=.194+.221*v+lift+.052*u,z=-.077+.15*v+reach+tip;
      const ey=.241+.104*v+.37*lift,ez=.016+.34*reach;
      const bank=1.482+atan2(y-ey,sqrt((x-.357)**2+(z-ez)**2));
      poseArms(s,i,A,x,y,z,.357,ey,ez,0,u*bank,-u*atan2(z-ez,x-.357),'YZX');
      return;
    }
    const raised=A==='cheer'||A==='jump';
    const robe=s.design.outfit===3||s.design.outfit===5||sundress,lap=A==='crouch'&&robe;
    if(A==='bike'||s.studying||s.fresh||A==='photo'||A==='heart'||raised||A==='crouch'){
      // Place the wrists on the prop, including its rotation and pulse.
      // Desk and bicycle targets start outside the student's chest space.
      const chest=s.rig[trunk];
      let pitch,roll,twist,prop,flare;
      if(A==='bike'){
        const a=limbs[i],steering=s.rig[fork],palm=s.rig[a.palm];
        const grasp=s.lod===0&&a.grasp!=null&&s.rig[a.grasp];
        // First line up with the swept bar, then roll around its axis.
        // In fork space +Z on the hand always points in towards the stem.
        const sweep=s.electric?u*atan2(.017,.129):0;
        const rise=s.electric?u*atan2(.006,sqrt(.129**2+.017**2)):0;
        // As the outside grip moves away, roll the wrist forward and
        // open the elbow. Let the inside elbow settle close to the ribs.
        const open=max(0,(s.electric?.21:.32)-u*s.steer)**2;
        const dip=s.electric?-.472+.77*open:-.012+.39*open;
        flare=(s.electric?.125:.111)+1.5*open;
        // Open the inside elbow above the pleats without moving the grip.
        if(sundress&&!s.electric)flare+=1.34*max(0,u*s.steer);
        palm.rotation.set(dip-PI/2,sweep,rise,'YZX');
        palm.rotateY(-u*PI/2);
        palm.position.set(u*(s.electric?.239:.219),s.electric?1.039:.907,s.electric?.224:.386)
          .applyQuaternion(steering.quaternion).add(steering.position)
          .sub(chest.position).applyQuaternion(inverseChest).divide(chest.scale);
        if(grasp){
          grasp.quaternion.copy(palm.quaternion);
          gripTarget.set(u*.028,.064,-.003).applyQuaternion(grasp.quaternion).add(grasp.position)
            .applyQuaternion(steering.quaternion).add(steering.position)
            .sub(chest.position).applyQuaternion(inverseChest).divide(chest.scale);
        }else gripTarget.copy(palm.position);
        palm.quaternion.premultiply(steering.quaternion).premultiply(inverseChest);
      }else if(s.studying){
        // Trace a line on the right page while the other hand holds the
        // opposite corner. Rise slightly towards the spine of the book.
        const x=i?.158:.133+.024*sin(time*1.56),z=i?.372:.403+.031*sin(time*.73);
        gripTarget.set(u*x,.916+(.158-x)*.194,z);
        pitch=-1.757;roll=-u*(.832+.917*(s.torsoHeight-1));twist=-1.416*u;
      }else if(raised){
        const jump=A==='jump',beat=jump?time*3.9:time*9.4;
        const x=jump?.472+.038*u:.33+.036*sin(beat-.8+u*.38),z=.034+.052*u;
        // Reach almost to full extension in mid-air. For a cheer, pump
        // the fists just out of phase with the upward push of the legs.
        const y=jump?.384+sqrt(.497**2-(x-shoulder)**2-z*z)+.009*sin(beat+u):
          .768+.044*sin(beat-.46+.28*u)+.022*u*s.flair;
        gripTarget.set(x*u,y,z);
      }else if(A==='crouch'&&!s.fresh){
        if(lap)gripTarget.set(.083*u,.314+.008*u,.328-.019*u);
        else gripTarget.set(.182*u,.152,.381);
        pitch=lap?-1.912:-1.344;roll=lap?-.798*u:-.157*u;twist=lap?-1.319*u:-.44*u;
      }else{
        // Wrap the fingers over the front, with the thumbs behind. The
        // shutter hand reaches higher than the hand steadying the body.
        prop=s.rig[s.fresh?letter:A==='photo'?photo:love];
        if(s.fresh){
          gripTarget.set(.202*u,-.047,.013);
          pitch=-2.287;roll=-.642*u;twist=.871*u;
        }else if(A==='photo'){
          gripTarget.set(.129*u,0,.002);
          pitch=i?-3.055:-2.819;roll=i?-.192:.267;twist=i?-.536:.315;
        }else{
          gripTarget.set(.116*u,-.025,-.005);
          pitch=-2.09;roll=-.5*u;twist=.611*u;
        }
        gripTarget.multiply(prop.scale).applyQuaternion(prop.quaternion).add(prop.position);
      }
      if(s.studying)gripTarget.sub(chest.position).applyQuaternion(inverseChest).divide(chest.scale);
      // Splay the elbows to clear a desk or lift the arms, otherwise tuck
      // them down. Project the hint perpendicular to the shoulder-wrist line.
      const {x,y,z}=gripTarget,dx=x*u-shoulder,dy=y-.384,d2=max(.0001,dx*dx+dy*dy+z*z);
      const reach=clamp((d2+.272**2-.244**2)/(2*d2));
      const out=A==='bike'?flare:s.studying||raised||lap?1:s.fresh?.851:.45;
      const down=s.studying?.17:raised?.25:lap?.595:1;
      const along=(out*dx-down*dy-.12*z)/d2;
      const ax=out-along*dx,ay=-down-along*dy,az=-.12-along*z;
      // Keep a soft bend on the far arm as it nears full extension.
      const slack=.272**2-reach*reach*d2;
      const fold=A==='bike' ? .5*(slack+sqrt(slack*slack+.000022))+.000068 : max(0,slack);
      const bend=sqrt(fold/max(.0001,ax*ax+ay*ay+az*az));
      const ex=shoulder+reach*dx+bend*ax,ey=.384+reach*dy+bend*ay,ez=reach*z+bend*az;
      if(raised){
        // Stack the fist above the elbow.
        pitch=-atan2(z-ez,ey-y);
        roll=atan2(x-u*ex,sqrt((y-ey)**2+(z-ez)**2));
        twist=-u*(A==='jump'?1.18:.42);
      }
      poseArms(s,i,A,x*u,y,z,ex,ey,ez,pitch,roll,twist);
      if(prop)s.rig[limbs[i].palm].quaternion.premultiply(prop.quaternion);
      return;
    }
    const free=max(0,-u*settleSide),weight=max(0,u*settleSide);
    const male=masculineFace(s.design.face),forearm=staff?.268:male?.236:.223;
    const rest=.062+u*(.03*cos(time*1.47-.09)+.03*s.flair)+.013*sin(time*2.06)
      +.088*weight-.064*free;
    const flex=g?g.amount*(.122+.941*g.jog+.154*g.dash):0;
    const theta=g?lerp(rest,.128+.138*g.jog+.064*g.dash,g.amount)
      +u*g.drive*g.power*(.703+.19*g.jog+.053*s.flair):rest;
    // The forearm and wrist trail the shoulder at the two reversals.
    const tip=theta-.231-.178*free-.069*weight-flex+(g?u*g.power*(.445*(g.follow-g.drive)+(.161-.053*g.jog)*g.drive):0);
    // A satchel sits below one elbow. Swing around it with a slightly
    // raised arm, keeping the forearm and thumb outside the front flap.
    const satchel=s.design.bag===2&&u<0;
    const outfit=s.design.outfit,padded=outfit===2;
    const room=satchel?(padded?.126:.094):outfit===5?.082:sundress?
      .053+(i?0:.024*s.raise)+(g ? .058*abs(g.cross)*g.amount : 0):robe?.05:
      (padded?.04:outfit===0?.017:outfit===6?.012:0)+(s.design.bag===3?.027:0);
    // A relaxed upper arm hangs close to the ribs. Give the wrist more
    // room than the elbow over flared hems, and less under a heavy sleeve.
    const elbow=staff?.241:shoulder+.033+room*(satchel?.87:padded?.94:.52)+.006*weight+.004*free;
    const upper=staff?.271:sqrt((male?.257:.246)**2-(elbow-shoulder)**2);
    const y=.384-upper*cos(theta),z=-upper*sin(theta);
    const tuck=g?g.power*(.029+.012*g.jog-(.025+.019*g.jog)*u*g.drive):0;
    const x=(staff?.24:male?.209:.197)+room+.009*weight-(room?.008:male?.012:.021)*free-tuck*((satchel||robe)?.21:1);
    const curl=g?g.jog*g.amount:0;
    const twist=staff?0:-u*(.39+.254*free+.079*weight+.217*curl+(g ? .12*g.follow*g.power : 0));
    const bank=staff?0:u*clamp((x-elbow)/forearm,-.213,.085);
    const pitch=tip+(staff?-.093:.042-.057*curl+.134*free+.044*weight);
    if(i&&s.raise){
      // Lift the elbow before the hand. Rotate a constant-length forearm
      // through a forward arc, then sweep it sideways around the elbow.
      const e=smooth(s.raise/.86),w=smooth((s.raise-.11)/.89),arc=sin(PI*e);
      const beat=8.52*time+.36*sin(time*2.19),sweep=sin(beat)*(.88+.12*cos(time*2.19));
      const ax=lerp(elbow-shoulder,.185+.012*sweep,e)+.064*arc;
      const ay=lerp(y-.384,.108+.017*cos(beat*.5),e);
      const az=lerp(z,.061+.009*cos(beat),e)+.035*arc;
      const reach=lerp(sqrt(upper*upper+(elbow-shoulder)**2),.259,e)/sqrt(ax*ax+ay*ay+az*az);
      const ex=shoulder+ax*reach,ey=.384+ay*reach,ez=az*reach;
      const tilt=w*(.261+.436*sweep),lift=lerp(-tip,2.97+.053*cos(beat),w);
      const radius=forearm*cos(tilt);
      poseArms(s,i,A,ex+(x-elbow)*(1-w)+forearm*sin(tilt),ey-radius*cos(lift),ez+radius*sin(lift),
        ex,ey,ez,-lift+lerp(pitch-tip,-.061,w),lerp(bank,-.145*cos(beat),w)+tilt,
        lerp(twist,-1.38+.072*sweep,w));
      return;
    }
    if(s.seat||!i&&s.strap){
      // Swing the free hand forward around the elbow to catch a shoulder
      // strap. Carry that pose into the seat transition if we sit down.
      const w=i?0:s.strap,sweep=sin(PI*w),puff=s.design.outfit===2;
      // Solve backwards from the strap so both arm lengths reach it.
      const holdX=male?.287:.276,angle=puff?2.41:2.495;
      const reach=sqrt(forearm**2-(holdX-.131)**2);
      const ex=lerp(elbow,holdX,w)+.024*sweep;
      const ez=lerp(z,(puff?.187:.14)-reach*sin(angle),w)+.026*sweep;
      const ey=lerp(y,.29+reach*cos(angle),w),dx=lerp(x-elbow,.131-holdX,w);
      const radius=sqrt(forearm**2-dx**2),lift=lerp(-tip,angle,w);
      // As the hips settle, the arms clear the knees before coming to
      // rest. Leave extra space over the folds of a long gown.
      const seat=s.seat,arc=sin(PI*seat);
      const restY=(sundress?.113:robe?.095:.085)/s.torsoHeight,restZ=(robe?.245:.225)/s.torsoHeight;
      poseArms(s,i,A,lerp(ex+dx,.107+.008*u,seat)+.038*arc,
        lerp(ey-radius*cos(lift),restY+.004*u,seat)+.109*arc,
        lerp(ez+radius*sin(lift),restZ+.014*u,seat)+.068*arc,
        lerp(ex,.237,seat),lerp(ey,.202,seat)+.026*arc,lerp(ez,robe?.081:.043,seat)+.072*arc,
        lerp(-lift+lerp(pitch-tip,.12,w),-1.28,seat),lerp(lerp(bank,.54,w),-.396*u,seat),
        lerp(lerp(twist,-.71,w),-1.29*u,seat));
      const palm=s.rig[limbs[i].palm];
      if(w)palm.scale.set(1+.14*w,1-.2*w,1);
      return;
    }
    poseArms(s,i,A,x,y-forearm*cos(tip),z-forearm*sin(tip),elbow,y,z,pitch,bank,twist);
    if(g&&!staff){
      const palm=s.rig[limbs[i].palm];
      palm.scale.set(1+.22*curl,1-.26*curl,1);
    }
  }

  const actions=new Set(['idle','walk','run','bike','crouch','jump','wave','heart','sit','cheer','photo']);
  const headHeight=[1.012,1.01,.974,1.01],headWidth=[.38,.406,.394,.412],studyLift=[.011,.011,.006,.013];
  const eyeSpacing=[.0915,.094,.091,.092],eyeDepth=[.199,.198,.2,.199],hairTop=[.259,.261,.388,.298];
  const irisWidth=[1.013,1.026,1.049,1.],irisHeight=[1,.954,1.13,.984];
  // Retain the selected level under a footbridge. Preview models have
  // no campus dependency and the indoor floor follows the room itself.
  const groundAt=(x,z,from)=>typeof floorAt==='function'?floorAt(x,z,from):B.floor(x,z);
  function soleHeight(turn,slope=0,lateral=0){
    // The shoe has a bevelled rubber sole with two possible lines of
    // contact. A toe-off rotates about the front edge, a heel strike about
    // the rear. The same support calculation holds on a sloped pavement.
    const a=Math.hypot(cos(turn+slope)/cos(slope),lateral),b=sin(turn+slope)/cos(slope);
    return .034*b+max(.0905*a+.08342*abs(b),.08599*a+.11704*abs(b));
  }
  // On stairs the lowest part of a tilted shoe can be a bevel sitting
  // beyond the heel. Probe the actual contact rim after ankle rotation.
  const tread=[
    [0,-.0905,-.04942],[0,-.0905,.11742],[0,-.08599,-.08304],[0,-.08599,.15104],
    [.05965,-.0905,.034],[-.05965,-.0905,.034]
  ];
  // The local player has the camera directly behind the heels. Include
  // the rounded corners that can touch a narrow riser before the centre.
  const soleRim=[];
  for(let j=0;j<12;j++){
    const x=sin(TAU*j/12),z=cos(TAU*j/12);
    const w=.0755*Math.sign(x)*abs(x)**.51,d=.1175*Math.sign(z)*abs(z)**.51;
    soleRim.push([.79*w,-.0905,.034+.71*d],[.998*w,-.085985,.034+.996*d],
      [w,-.0538425,.034+d],[.075*Math.sign(x)*abs(x)**.75,-.033,.034+.118*Math.sign(z)*abs(z)**.75]);
  }
  // The rounded heel tab also catches a riser on the way down.
  for(const y of [-.024,-.009,.006]){
    soleRim.push([0,y,y===-.009?-.085:-.084],[.024,y,-.0834],[-.024,y,-.0834]);
  }
  // Include the two ends of the stitched heel when clearing a stair edge.
  soleRim.push([-.026,-.016,-.08876],[.026,-.016,-.08876]);
  function stepLift(X,Z,y0,yaw,turn,roll,size,from,exact){
    const cy=cos(yaw),sy=sin(yaw),cp=cos(turn),sp=sin(turn),cr=cos(roll),sr=sin(roll);
    let lift=0;
    for(const [x,y,z] of exact?soleRim:tread){
      const u=x*cr-y*sr,v=x*sr+y*cr,w=v*sp+z*cp;
      const h=groundAt(X+size*(u*cy+w*sy),Z+size*(w*cy-u*sy),from);
      const rise=h-y0-size*(v*cp-z*sp);
      if(rise>lift&&rise<.345&&abs(h-from)<.47)lift=rise;
    }
    return lift;
  }
  // Test both sides of a tyre's contact patch on segmented bridge decks.
  // Pitch and roll use the same YXZ order as the animated frame.
  const wheelRim=Array.from({length:21},(_,i)=>[
    .318-.317*cos((i-10)*.054),.317*sin((i-10)*.054)
  ]);
  function wheelLift(p,front,heading,pitch,roll,steer,height,radius){
    const ch=cos(heading),sh=sin(heading),cp=cos(pitch),sp=sin(pitch);
    const cr=cos(roll),sr=sin(roll),cs=front?cos(steer):1,ss=front?sin(steer):0;
    let lift=0;
    const exact=p.id==='self',scale=radius/.317;
    for(let i=exact?0:1;i<wheelRim.length;i+=exact?1:3){
      const point=wheelRim[i],y=.001+(point[0]-.001)*scale,d=point[1]*scale+(front?.143:-.496);
      const x=d*ss,z=d*cs+(front?.353:0);
      const u=x*cr-y*sr,v=x*sr+y*cr,w=v*sp+z*cp;
      const h=groundAt(p.x+u*ch+w*sh,p.z+w*ch-u*sh,p.y);
      const rise=h-height-v*cp+z*sp;
      if(rise>lift&&rise<.249&&abs(h-p.y)<.47)lift=rise;
    }
    return lift;
  }
  // Keep the relaxed foot targets through the first and final steps.
  function stanceWidth(s){return staff?.094:masculineFace(s.design.face)?.106:.078}
  function stanceSide(s){
    const face=s.design.face;
    return (face===1||face===3?-1:1)*(s.flair<-.54?-1:1);
  }
  function stanceDepth(s,u){
    return staff?.024:.024-u*stanceSide(s)*(masculineFace(s.design.face)?.034:.057);
  }
  // Derive the walk, jog and sprint from the distance the controller or
  // interpolated peer actually covered. No step clock is sent over the wire.
  function stridePose(s,p,A,dt,reset,metres,size,cs,sn,rate){
    const g=s.stride;
    const moving=A==='walk'||A==='run';
    if(reset)g.time=0;
    if((!moving&&A!=='idle')||s.flying||s.fresh){g.time=0;return null}
    if(!moving&&!g.time)return null;
    const v=preview&&moving?(A==='run'?5.4:1.46):dt>.001?min(11,metres/(dt*size)):0;
    const go=moving&&(v>.065||dt===0);
    if(!g.time){
      if(!go)return null;
      s.phase=s.seed%1<.5?0:.5;
      g.length=g.coast=g.pivot=g.cross=g.corner=g.push=g.stop=0;g.pace=v;
      // Begin with the shoe already on the ground at the last idle pose.
      for(let i=0;i<2;i++){
        const f=g.feet[i],u=limbs[i].s,x=u*stanceWidth(s),z=stanceDepth(s,u);
        f.restX=x;f.restZ=z;
        f.locked=!preview;f.dx=f.dz=f.da=f.release=0;f.yaw=s.heading;
        f.xLocal=x;f.zLocal=z;
        f.x=s.x+size*(cs*x+sn*z);f.z=s.z+size*(cs*z-sn*x);
      }
    }
    // Ignore the short gaps between network snapshots, without continuing
    // to march through a wall or animating a paused photograph.
    g.coast=go?.078:moving?max(0,g.coast-dt):0;
    const active=g.coast>0;
    if(active)g.stop=0;
    else if(!g.stop){
      // Retain each actual ankle pose when braking, including a touchdown
      // mid-turn. The lower foot carries the weight until its partner lands.
      g.stop=g.time;g.support=g.feet[0].lift<=g.feet[1].lift?0:1;
      for(const f of g.feet){
        f.sx=f.xLocal;f.sz=f.zLocal;f.sy=f.lift;f.pitch=f.turn;f.yaw0=f.yawLocal;
      }
    }
    g.time=clamp(g.time+dt*(active?6.8:-3.35));
    if(g.time<=0)return null;
    g.amount=smooth(g.time);g.adjust=dt*(2.58+.307*min(14,abs(rate)));
    const pace=g.pace=lerp(g.pace,go?v:active?g.pace:0,1-exp(-dt*(p.id==='self'?12:9)));
    g.push=lerp(g.push,go?clamp((v-pace)*.027,-.054,.042):0,1-exp(-dt*17));
    g.corner=lerp(g.corner,clamp(abs(rate)/9),1-exp(-dt*18));
    const jog=g.jog=smooth((pace-1.5)/2.5),dash=g.dash=smooth((pace-4.12)/4.33);
    if(go&&v>0){
      const base=studentStride(v),stride=lerp(base,min(base,1.344),smooth((2.94-v*size)/.776));
      g.length=g.length?lerp(g.length,stride,1-exp(-dt*13)):stride;
      s.phase=(s.phase+dt*min(2.61,v/g.length+g.corner*.69+.078*min(10,abs(rate))))%1;
    }
    const heading=metres>.001?((p.x-s.x)*sn+(p.z-s.z)*cs)/metres:1;
    const cross=metres>.001?((p.x-s.x)*cs-(p.z-s.z)*sn)/metres:0;
    g.pivot=lerp(g.pivot,1-clamp(heading),1-exp(-dt*21));
    g.cross=lerp(g.cross,cross,1-exp(-dt*22));
    // Phase zero is mid-stance. The support part shortens at running
    // speeds while the swing remains long enough for a full knee recovery.
    const support=.697-.052*smooth((pace-2.14)/1.17);
    // Keep a short double-support interval even on a tight walking turn.
    // Shorter steps let the free foot land sooner on the new heading.
    g.walk=smooth((2.855-pace*size)/.629);
    g.duration=max(.514*g.walk,min(.61,support/max(.51,g.length))*(1-.415*g.pivot));
    g.lengthScale=1-.175*g.pivot-.343*g.corner;
    g.reach=min(support,g.length*g.duration)*g.lengthScale;
    const a=s.phase*TAU;
    g.drive=-sin(a-.106);
    g.follow=-sin(a-.529);
    g.step=g.amount*(.48+.52*smooth(pace/1.36))*(1-.47*g.pivot);
    g.power=g.step*(.53+.29*jog+.18*dash);
    return g;
  }
  // Integral of a smoothstep speed ramp, with zero acceleration at both ends.
  function rollFoot(t){return t*(2-t*t*(2-t))}
  function strideFoot(g,i,p,phase,size,cs,sn,theta,hipY){
    const f=g.feet[i],u=limbs[i].s;
    const {jog,dash,duration,amount}=g;
    if(g.stop){
      const t=1-g.time/g.stop,last=i===g.support;
      const q=clamp(last?(t-.455)/.545:t/.455),step=smooth(q);
      const move=clamp((abs(f.sz-f.restZ)+abs(f.sx-f.restX))/.162);
      f.xLocal=lerp(f.sx,f.restX,step);f.zLocal=lerp(f.sz,f.restZ,step);
      f.yawLocal=lerp(f.yaw0,u*.061,step);f.turn=f.pitch*(1-step);
      f.lift=f.sy*(1-(last?smooth(t/.22):step))+.04*move*Math.pow(sin(PI*q),1.25);
      f.weight=amount;f.landing=false;if(f.lift>.004)f.locked=false;
      return f;
    }
    const q=(phase+(i?0:.5))%1;
    const h=.5+(q<.5?q:q-1)/duration,t=clamp((q-duration*.5)/(1-duration));
    const stance=h>=0&&h<=1;
    const heel=-.155+.077*jog+.039*dash,toe=.364+.211*jog+.122*dash;
    const mid=(-.028-.031*jog-.012*dash)*g.lengthScale;
    let z,angle,lift=0;
    if(stance){
      angle=heel*(1-smooth(h/.224))+toe*smooth((h-.538)/.462);
      z=mid+g.reach*(.5-h);
    }else{
      // Match the relative speed of the pavement on takeoff and landing.
      // Round the two changes of direction before the shin comes through.
      const end=mid-g.reach*.5,start=mid+g.reach*.5;
      const slope=max(.01,g.reach*(1-duration)/duration);
      const back=min(.092*slope,(.028+.033*jog+.023*dash)*g.lengthScale);
      const front=min(.092*slope,(.024+.019*jog+.014*dash)*g.lengthScale);
      const up=2*back/slope,down=2*front/slope;
      if(t<up)z=end-back*rollFoot(t/up);
      else if(t>1-down)z=start+front*rollFoot((1-t)/down);
      else z=lerp(end-back,start+front,smooth((t-up)/(1-down-up)));
      angle=toe*(1-smooth((t-.191)/.55))+heel*smooth((t-.543)/.304)
        +(.052+.217*jog+.195*dash)*sin(PI*clamp(t/.523))**2;
      lift=(.064+.094*jog+.051*dash)*Math.pow(sin(PI*t),1.25)*(1+(.237+.114*jog)*cos(PI*t));
    }
    const x=lerp(f.restX,u*.094,amount);
    // Lead into the new heading, keeping both knees on their own side.
    const lead=u*clamp(.105*u*g.cross,-.019,.077);
    z=lerp(f.restZ,z,amount);
    // Lock the contact point in world space. Catch the descending heel
    // a little earlier in sharp turns. Limit the correction on reversals.
    const plant=stance||((t<.148||t>.824)&&lift*g.step<.0047);
    f.landing=plant&&!f.locked&&!preview;
    if(plant&&!preview){
      if(!f.locked){
        f.x=p.x+size*(cs*(x+lead)+sn*z);f.z=p.z+size*(cs*z-sn*(x+lead));
        f.yaw=theta;f.locked=true;
      }
      // Pivot on the heel of a leading shoe and the ball of a trailing
      // one. The contact can stay put through a turn as the heel lifts.
      const raw=f.yaw-theta,turn=atan2(sin(raw),cos(raw));
      f.da=clamp(turn,-.657,.657);
      if(f.da!==turn){
        const fulcrum=(z>0?-.04942:.11742)*size;
        const from=f.yaw+u*.061,to=theta+f.da+u*.061;
        f.x+=fulcrum*(sin(from)-sin(to));f.z+=fulcrum*(cos(from)-cos(to));
        f.yaw=theta+f.da;
      }
      const a=(f.x-p.x)/size,b=(f.z-p.z)/size;
      const dx=cs*a-sn*b-x,dz=cs*b+sn*a-z;
      f.dx=clamp(dx*u,-.117-.059*g.walk,.151+.097*g.walk)*u;
      const extension=.207+.163*g.walk;
      f.dz=clamp(dz,max(-extension,f.dz-g.adjust),min(extension,f.dz+g.adjust));
      // Release an unreachable anchor instead of dragging the sole.
      f.release=min(.022,.177*(abs(dx-f.dx)+abs(dz-f.dz)));
    }else{
      f.locked=false;
      if(t>.43)f.dx=f.dz=f.da=f.release=0;
    }
    const k=plant?1:1-smooth(t/.43);
    const yaw=f.yawLocal=u*.061+k*f.da;
    const pivot=max(0,abs(yaw-u*.061)-.116)*g.step;
    angle=angle*g.step+g.walk*(.288*pivot+2.77*k*f.release);
    // Rotate about the heel or the toe of the actual bevelled sole.
    const offset=(1-cos(angle))*(angle>0?.15104:-.08304)+.085985*sin(angle);
    f.xLocal=x+k*f.dx+(plant?0:amount*lead*smooth((t-.45)/.45))+sin(yaw)*offset;
    f.turn=angle;
    // Roll off a planted foot as the hips pivot beyond it.
    f.weight=amount;
    const settle=!stance&&g.time<1?.022*sin(PI*g.time)*sin(PI*t):0;
    f.lift=g.step*lift+(1-g.walk)*(.023*pivot+k*f.release)+settle;
    // Limit ankle reach in the horizontal plane before solving the knee.
    const rise=hipY-.001-f.lift-soleHeight(angle);
    const limit=sqrt(max(.025,(staff?.804:.794)**2-rise*rise-(f.xLocal-u*.087)**2));
    f.zLocal=clamp(z+k*f.dz+cos(yaw)*offset,-limit,limit);
    return f;
  }
  // Lending is local. A remote student's ordinary bicycle must not change
  // colour or pose when someone on this device borrows an electric one.
  function electricLoan(){
    return typeof activeCycle!=='undefined'&&activeCycle?.electric?(activeCycle.blue?1:2):0
  }
  function animate(s,p,t,dt,fresh,immediate){
    const r=s.rig,A=actions.has(p.action)?p.action:'idle';
    const {face,features,mood,height,outfit}=s.design,masculine=!staff&&masculineFace(face);
    const stature=staff?1.026+.015*sin(s.seed):studentModelScale(height);
    s.fresh=p.costume==='fresh'&&(A==='idle'||A==='crouch');
    s.studying=A==='sit'&&p.studying===true;
    const cycle=A==='bike',crouch=A==='crouch',sit=A==='sit',jump=A==='jump';
    s.electric=cycle&&!preview&&!staff&&(p.id==='self'||p.id==='me')?electricLoan():0;
    const radius=s.electric?.212:.317;
    const cheery=A==='cheer',wave=A==='wave',heart=A==='heart',shutter=A==='photo';
    const dy=p.y,theta=Number.isFinite(p.yaw)?p.yaw:0;
    const cs=cos(theta),sn=sin(theta);
    const outdoors=!preview&&!p.room&&p.x<4000&&typeof B.floor==='function';
    s.flying=!staff&&!preview&&(p.flying===true||p.activity==='飞行'||
      (p.room===''&&p.id!=='self'&&!p.costume&&A==='idle'&&outdoors&&dy-groundAt(p.x,p.z,dy)>.905));
    let pitch=0,axleHeight=dy;
    if(cycle&&outdoors){
      const rearY=groundAt(p.x-.496*sn,p.z-.496*cs,dy),frontY=groundAt(p.x+.496*sn,p.z+.496*cs,dy);
      if(abs(rearY-dy)<.429&&abs(frontY-dy)<.429){
        pitch=clamp(atan2(rearY-frontY,.992),-.409,.409);
        axleHeight=.5*(rearY+frontY);
      }
    }
    if(fresh){
      s.phase=s.seed%1;s.x=p.x;s.z=p.z;s.roll=0;s.steer=0;s.tilt=0;s.turn=0;s.heading=theta;
      s.raise=s.sitting=s.pedal=0;
      // Consecutive classroom ids differ by only .0271 in seed space.
      // Scatter their gestures around a cycle without a random frame clock.
      s.flair=staff?0:2*(s.seed*22.806%1)-1;
    }
    const moved=Math.hypot(p.x-s.x,p.z-s.z);
    const tracked=dt>.001&&moved<max(2,dt*(s.flying?92:17));
    const angular=theta-s.heading,rate=tracked?atan2(sin(angular),cos(angular))/dt:0;
    const speed=tracked?moved/dt:0;
    // Ease the gesture only on free limbs. New peers, teleports, studio
    // portraits and hands bound to a desk or a prop need a complete pose.
    const reset=fresh||!tracked&&dt>0;
    if(immediate||reset||s.flying||s.fresh||!wave&&A!=='idle'&&A!=='walk'&&A!=='run'){
      s.raise=wave&&(immediate||!fresh||p.id!=='self')?1:0;
    }else s.raise=clamp(s.raise+dt*(wave?2.73:-2.886));
    const greeting=smooth(s.raise);
    if(sit&&(fresh||s.action!==A))s.onBench=p.activity==='休息'||moved>.095;
    if(immediate||reset||s.studying||s.fresh||s.flying||!sit&&A!=='idle')s.sitting=sit?1:0;
    else s.sitting=clamp(s.sitting+dt*(sit?1.96:-2.55));
    const seat=s.seat=smooth(s.sitting),settle=seat?sin(PI*seat):0;
    s.pedal=cycle&&!s.electric&&!reset?lerp(s.pedal,smooth(speed/3.1),1-exp(-dt*8.6)):0;
    s.glide=s.flying?lerp(fresh?0:s.glide||0,clamp(speed/19),1-exp(-dt*6.2)):0;
    s.heading=theta;
    s.turn=lerp(s.turn,clamp(rate,-2.84,2.84),1-exp(-dt*10.6));
    // Bicycle yaw follows curvature. Slow turns use more steering lock,
    // fast turns use a deeper lean. Avoid snapping across the ±π boundary.
    const sideSpeed=((p.x-s.x)*sn+(p.z-s.z)*cs)<0?-1:1;
    const lock=cycle?clamp(atan2(s.turn*.992*sideSpeed,max(1.4,speed)),-.409,.409):0;
    const tilt=cycle?-clamp(s.turn*speed*sideSpeed*.032,-.18,.18):
      s.flying?-clamp(.142*s.turn,-.293,.293):0;
    s.steer=lerp(s.steer,lock,1-exp(-dt*16));
    s.tilt=lerp(s.tilt,tilt,1-exp(-dt*9.5));
    if(cycle&&outdoors&&!s.lod&&abs(s.steer)>.001){
      // The front axle sweeps a small arc around the fork. On a bend,
      // compensate for the cross-slope as well as the bicycle's bank.
      const left=groundAt(p.x-cs*.203,p.z+sn*.203,dy);
      const right=groundAt(p.x+cs*.203,p.z-sn*.203,dy);
      const cross=abs(right-left)<.188?(right-left)/.406:0;
      const cp=cos(pitch),sr=sin(s.tilt),cr=cos(s.tilt),sf=sin(s.steer);
      const horizontal=sr/cp-cross*cr,vertical=cr/cp+cross*sr;
      const normal=horizontal*sf;
      const error=clamp(.143*normal-radius*(Math.hypot(vertical,normal)-vertical),-.049,.049);
      const k=error*cp/(.849+.143*cos(s.steer));
      pitch+=k;axleHeight-=k*.496/cp;
    }
    if(cycle&&outdoors&&!s.lod){
      const front=wheelLift(p,true,theta,pitch,s.tilt,s.steer,axleHeight,radius);
      const rear=wheelLift(p,false,theta,pitch,s.tilt,s.steer,axleHeight,radius);
      if(max(front,rear)>.001){
        pitch+=clamp((rear-front)*cos(pitch)/(.849+.143*cos(s.steer)),-.12,.12);
        axleHeight+=.5*(front+rear)+.001;
      }
    }
    // Seats and bikes keep their physical dimensions. In those poses the
    // torso carries the height adjustment and the hands target fixed props.
    const scale=cycle?1:lerp(stature,1,seat);
    s.torsoHeight=stature/scale;
    const upright=staff?1:1.055+.049*seat;
    s.obj.scale.setScalar(scale);
    r[trunk].scale.set(s.torsoHeight,s.torsoHeight*upright,s.torsoHeight);
    s.obj.position.set(p.x,axleHeight,p.z);s.obj.rotation.set(pitch,theta,cycle||s.flying?s.tilt:0,'YXZ');
    if(fresh||s.action!==A){
      s.start=t;s.action=A;
    }
    const portrait=preview||typeof mode!=='undefined'&&(mode?.kind==='camera'||mode?.kind==='wed');
    const still=immediate&&!staff&&typeof reduceMotion==='function'&&reduceMotion();
    const age=max(0,t-s.start),time=(still?0:t)*(1+.042*s.flair)+s.seed+5.3*s.flair;
    const g=stridePose(s,p,A,dt,reset,tracked?moved:0,stature,cs,sn,rate);
    const moving=cycle||!!g;
    if(cycle){
      // Wheel rotation follows distance, including reversing. A rider can stop
      // on a hill for a group photograph without pedalling in place.
      const d=tracked?moved*sideSpeed/max(.904,cos(pitch)):0;
      // Change gear on fast straights. The cranks stay below 108 rpm
      // while the wheels always turn by the actual tyre travel.
      const ratio=max(4.83,abs(d)/max(.001,dt*1.8));
      s.phase=(s.phase+1+d/ratio)%1;
      s.roll=(s.roll+d/radius)%TAU;
    }
    s.x=p.x;s.z=p.z;
    const idle=time*1.87,phase=moving&&!s.electric?s.phase*TAU:idle;
    const nod=g?lerp(sin(idle),sin(phase),g.amount):sin(phase);
    const bounce=g?lerp(cos(2*idle),cos(2*phase),g.amount):cos(2*phase);
    const breath=sin(time*2.06),breathing=.0033*breath;
    const bob=s.flying?.018*sin(time*3.46):cycle?.006*s.pedal*bounce:cheery?.033*sin(9.4*time):breathing*(1-seat);
    // Preserve the formal pair stance in front of the wedding backdrop.
    const suitShot=p.costume==='suit',gownShot=p.costume==='gown';
    // Settle over one hip, shoulders counterbalancing the weight transfer.
    // Fade back into the planted gait before the first foot takes off.
    const rest=!staff&&!s.flying&&!s.fresh&&(A==='idle'||wave||sit||g)?
      (1-seat)*(1-greeting)*(1-(g?.amount||0)):0;
    const poise=rest*((suitShot||gownShot)?.36:portrait?.74:1);
    // Let one leg take the weight. The free shoulder and wrist fall
    // forward a little. Keep the same stance while changing clothes.
    const side=stanceSide(s);
    const settleSide=side*poise*(portrait?1.24:1);
    const balance=poise*(.009*sin(time*.763)+.004*s.flair)+settleSide*(masculine?.03:.037);
    const adjust=(time+12)%12;
    s.strap=poise&&!portrait&&!still&&(s.design.bag===0||s.design.bag===3)&&outfit!==3&&outfit!==5?
      poise*smooth((adjust-4)/.63)*smooth((7.4-adjust)/.68):0;
    // Lengthen the standing stride without lifting seated riders off
    // their saddles or benches. The soles keep their old world anchors.
    const rise=staff?.24:cycle?0:crouch?.181:.235*(1-seat);
    const hipY=rise-.006*abs(settleSide)+(g?lerp(.608+breathing,.586+(.018-.039*g.jog-.009*g.dash)*cos(2*phase)-.038*g.corner+.192*min(0,g.push),g.step):
      (s.electric?.793:cycle?.824:crouch?.337:suitShot?.618:lerp(.608,.516,seat))+bob);
    const hipZ=s.electric?-.238:cycle?-.123:crouch?-.119:
      (sit&&s.onBench?.276*(1-smooth((s.sitting-.21)/.79)):.072*settle)-.015*seat;
    const lean=s.flying?.355+.582*s.glide:s.electric?.2:
      cycle?.302+s.pedal*(.078+.016*bounce):crouch?.45:s.studying?.193:
      seat?seat*(.055+.02*sin(time*1.51))+.246*settle:shutter?.086:
      (g?g.amount*(.046+.135*g.jog+.077*g.dash+.021*g.jog*sin(2*phase-.21)+g.push):0)+
      poise*((mood===3?.054:mood===5?-.018:.009)-.012*breath);
    const swing=g?.power||0,drive=cycle?s.pedal*sin(phase):0;
    const twist=g?g.drive*swing*(1+.21*g.jog):cycle?.34*drive+.66*s.steer:0;
    const sway=balance+(g?cos(phase-.118)*g.step*(.028-.012*g.jog):cycle?.013*drive:
      greeting?.018*greeting*sin(time*4.1):heart?.018*sin(time*2.95):0);
    s.shift=g?balance+(sway-balance)*.72:cycle?sway*.39:balance;
    const bodyRoll=cycle?-.21*s.tilt-.028*drive:
      balance*1.65-(g?(sway-balance)*.65+g.step*s.turn*(.012+.009*g.jog):0)-(s.flying?0:.017*s.turn)+.072*greeting+
      (heart?.066*sin(time*2.95):.013*sin(time*1.4));
    // Lift the shoulders a little under the veil, leaving the skirt,
    // foot contacts and the distance between the pair untouched.
    const shoulderLift=gownShot?.039:0;
    r[trunk].position.set(sway,hipY+shoulderLift,hipZ);
    const chestYaw=twist*.139+balance*2.3+.058*settleSide-.042*s.strap+(g?.077*g.step*g.cross:0);
    r[trunk].rotation.set(lean,chestYaw,bodyRoll,'YXZ');
    if(cycle||s.studying)inverseChest.copy(r[trunk].quaternion).invert();
    const sundress=s.design.sundress;
    if(sundress){
      // Ease the cloth after braking while the planted foot catches up.
      // Spread the folds across a sidestep and trail them in flight.
      const fold=r[hem],bend=cycle||crouch?1:seat;
      const stride=g?(g.stop?sqrt(g.amount):g.amount)*(.41+.33*g.jog):jump?.67:0;
      const cross=g?abs(g.cross)*g.amount:0;
      // The back settles on the seat while each front panel follows its pedal.
      const lift=cycle?.109:crouch?.08:.087*seat;
      const offset=cycle?-.025:crouch?.046:.024*seat+(g?-.064:.015)*stride;
      const pitch=s.flying?.17+.29*s.glide:cycle?-.715:crouch?-.44:-.034-.43*seat-.11*stride;
      const spread=s.flying?1.49:cycle?1.18:1+.1*seat+(g?1.255:1)*stride;
      fold.position.set(sway*.7,hipY+lift,hipZ+offset);
      fold.rotation.set(pitch,.042*twist,bodyRoll*.44);
      fold.scale.set(1-.087*bend-.113*stride+.169*cross,cycle?.82:crouch?.905:1-.3*seat,spread);
    }
    if(outfit===3||outfit===5){
      // Gather the long robe over a lap, lift it off both pedals and
      // let it spread along the length of a stride. The waist stays fitted.
      const width=g?1.032+g.amount*(.103+.077*g.jog):s.flying?1.13:cheery||jump||moving||crouch?1.135:1.032+.052*seat;
      const drape=s.flying?.913:cycle?.421:g?1.444-g.amount*(.521+.252*g.jog):jump?.818:crouch?.868:lerp(1.444,.93,seat);
      const reach=s.flying?1.453:cycle?1.488:g?1.009+g.amount*(.518+.413*g.jog):jump?1.455:crouch?1.94:lerp(1.009,1.744,seat);
      const swingX=s.flying?.42:cycle?-.732:g?-.032-g.amount*(.006+.069*g.jog):jump?-.395:crouch?-.345:cheery?-.175:lerp(-.032,-.22,seat)-.029*greeting;
      // Lift the pleats over the knees, with the hem still falling toward
      // the ground. Undo that displacement on the blended waistband.
      const fold=r[hem],band=r[waist],bend=crouch?1:seat;
      const lift=.121*bend,forward=.112*bend;
      fold.position.set(sway*.61,hipY+(crouch?.032:.023)+lift,hipZ+forward);
      fold.rotation.set(swingX-.017*twist,twist*.061,bodyRoll*.44);
      fold.scale.set(width,drape,reach+.018*bounce);
      band.position.set(0,-lift,-forward);
      if(bend)band.position.applyQuaternion(band.quaternion.copy(fold.quaternion).invert()).divide(fold.scale);
      band.rotation.set(-swingX*bend,0,0);
      band.scale.set(1/width,lerp(1,1/drape,bend),1/fold.scale.z);
    }
    if(s.fresh){
      r[letter].position.set(0,.303,.279);
      r[letter].rotation.set(-.084,0,.017*sin(time*1.58));
    }
    const angle=heart?.113*sin(time*2.95):cheery?.058*sin(time*9.4):lerp(.018*nod,.132+.022*sin(time*4.1),greeting);
    // Keep the eye line and the collar stable when switching face shape.
    const faceY=staff?.566:headHeight[face]*.476;
    // The raised winter collar needs a little more clearance when
    // looking down. Keep the IK shoulder sockets fixed in every outfit.
    const headY=staff?.656:outfit===2?.599:.59;
    r[head].scale.set(staff?.393:headWidth[face],faceY,staff?.47:.456);
    // Reach a little forward over the book. The raised collar needs
    // different clearance under each jaw, especially at the back of the neck.
    const lift=s.studying?(outfit===2?studyLift[face]:.008):0;
    const depth=staff?.015:headDepth;
    r[head].position.set(0,headY+.0035*breath+lift,depth+(s.studying?.029:0));
    if(!staff&&!s.lod){
      r[neckRoot].scale.copy(r[head].scale);
      r[neckRoot].position.set(0,headY,depth);
    }
    // Occasionally look up from the path. In a portrait keep the gaze
    // on the lens and preserve intentional expressions through exposure.
    const glance=portrait?0:poise*smooth((sin(time*.841)-.43)/.57);
    // Follow the hand tracing the right page. A taller reader looks
    // down more steeply because all seats use the same desk height.
    const bow=s.studying?.437+.886*(s.torsoHeight-1)-.019*sin(time*.73):-lean*.824;
    const look=s.studying?-.079-.071*sin(time*1.56):cycle||shutter||s.fresh?0:
      (portrait?.023:.056)*sin(time*1.13)*(g?1-g.amount:1)+.238*glance*(s.flair<0?-1:1);
    const tiltFace=rest*(mood===2?.103:mood===3?-.082:mood===4?.067:mood===7?-.063:.036*s.flair)-.031*settleSide;
    r[head].rotation.set(bow+(shutter?.076:heart?.052:-.016)+.014*sin(time*2.1)
      +rest*(mood===3?.1:mood===6?-.058:0)-.052*glance,
      -chestYaw+(s.studying||s.fresh||portrait?0:s.turn*.078)+look,
      angle+tiltFace-bodyRoll*.66-(cycle||s.flying?s.tilt*.39:0),'YXZ');
    if(preview&&p.inspectFace)r[head].quaternion.copy(r[trunk].quaternion).invert();
    // Let the free ends fall from the temples as the head bows. Shorten
    // the hanging section slightly where it comes to rest on the shoulders.
    if(!s.lod&&(s.style>>3)===1&&!staff){
      // Reverse most of the head's turn at the ends. Blended roots
      // still follow the comb, leaving a little motion over the collar.
      const q=r[head].rotation;
      const breeze=s.flying?.206:cycle?.068:.024;
      r[hair].rotation.set(-.93*q.x+breeze+bounce*(.011+.031*swing),
        -.91*q.y+.018*nod,-.82*q.z-.019*twist,'ZXY');
      r[hair].position.set(0,0,face===2&&outfit!==3&&outfit!==5?0:s.studying?.001:.064);
      r[hair].scale.y=1;
    }else{
      const fall=s.studying?-.758*r[head].rotation.x:s.flying?.372:cycle?.119:.018;
      r[hair].rotation.set(fall+bounce*(.012+.067*swing),.029*nod-.23*look,-.042*twist-.33*tiltFace,'XYZ');
      r[hair].position.set(0,s.studying?.207*sin(r[hair].rotation.x):0,s.studying?-.017:0);
      r[hair].scale.y=s.studying?.904:1;
    }
    if(staff)r[mouth].position.set(0,-.105,.204);
    else r[mouth].position.set(0,lipLine,s.lod?.219:.202);
    r[mouth].scale.set(cheery||wave||heart?1.055:1,cheery||wave?1.094:1,1);
    const blinkT=(time+9.6)%9.6;
    const closed=mood===1||mood===3||cheery;
    const smile=heart&&cos(age*3)>.47||wave&&age>.31&&age<.69;
    const blink=closed?1:portrait||still?0:smile?1:
      smooth(1-min(abs(blinkT-1.24),abs(blinkT-6.63))/.116);
    const wheel=phase;
    if(cycle){
      r[fork].rotation.y=s.steer;
      r[fork].position.set(-.353*sin(s.steer),0,.353*(1-cos(s.steer)));
      if(!staff&&!s.lod)for(const a of limbs){
        if(s.electric)r[a.grasp].position.set(a.s*.239,1.034+.006*61/129,.23123-.017*61/129);
        else r[a.grasp].position.set(a.s*.219,.901,.386);
      }
      r[front].position.set(0,radius+.001,.496);r[rear].position.set(0,radius+.001,-.496);
      r[front].rotation.x=r[rear].rotation.x=s.roll;
      r[crank].position.set(0,.295,0);r[crank].rotation.x=wheel;
    }
    if(heart){
      r[love].position.set(.011*sin(time*2.95),.302+.016*sin(time*4),.328);
      r[love].rotation.z=.075*sin(time*2.95-.38);
      r[love].scale.setScalar(1+.057*sin(time*5.3));
    }
    if(shutter){
      // Align the top of the camera with the open eye, leaving clearance
      // for the rims of the glasses and the underside of a baseball cap.
      r[photo].position.set(-.034,r[head].position.y-.043,.19);
      r[photo].rotation.x=-.068;
      r[photo].scale.setScalar(.85);
      r[flash].position.set(.081,.045,.064);
      r[flash].rotation.z=time*2;
      r[flash].scale.setScalar(.0001+smooth(1-abs((age%1.76)-.51)/.18));
    }
    if(cheery){
      r[cheer].position.set(0,.03*sin(9.4*time),.018);
      r[cheer].scale.setScalar(.99+.066*cos(9.4*time));
    }
    if(g){
      // Let the swinging leg pass outside the pivot foot. The gap grows
      // as the shoes pass each other, easing away again on a long stride.
      const oldA=g.feet[0],oldB=g.feet[1],ax=oldA.xLocal,az=oldA.zLocal,bx=oldB.xLocal,bz=oldB.zLocal;
      const a=strideFoot(g,0,p,s.phase,stature,cs,sn,theta,hipY);
      const b=strideFoot(g,1,p,s.phase,stature,cs,sn,theta,hipY);
      const overlap=.079+.088*smooth((.421-abs(a.zLocal-b.zLocal))/.226)+a.xLocal-b.xLocal;
      if(overlap>0){
        const free=a.landing?1:b.landing?0:smooth(.5+12*(a.lift-b.lift));
        a.xLocal-=overlap*free;b.xLocal+=overlap*(1-free);
        if(a.landing){a.x-=cs*overlap*stature;a.z+=sn*overlap*stature}
        if(b.landing){b.x+=cs*overlap*stature;b.z-=sn*overlap*stature}
      }
      // Cap sudden reversals of the ankle path while keeping the two
      // targets apart. The player and camera still turn at their own rate.
      if(g.corner>.012&&dt>0){
        const limit=dt*(6.28+1.93*g.jog+.62*g.dash);
        const travel=max((a.xLocal-ax)**2+(a.zLocal-az)**2,(b.xLocal-bx)**2+(b.zLocal-bz)**2);
        if(travel>limit*limit){
          const k=limit/sqrt(travel);
          a.xLocal=lerp(ax,a.xLocal,k);a.zLocal=lerp(az,a.zLocal,k);
          b.xLocal=lerp(bx,b.xLocal,k);b.zLocal=lerp(bz,b.zLocal,k);
        }
      }
    }
    let ground=axleHeight;
    if(jump&&outdoors){
      const h=groundAt(p.x,p.z,dy);if(isFinite(h)&&dy-h<4&&dy>h)ground=h;
    }
    if(!s.flying)mark(p.x,ground,p.z,theta,cycle?.77:.87,cycle?1.93:.82,pitch);
    for(let i=0;i<2;i++){
      const a=limbs[i],u=a.s,closing=(shutter||mood===2)&&i?1:blink;
      const e=staff?.091:eyeSpacing[features],t=staff?.201:eyeDepth[features]-(s.lod?0:.006);
      r[a.eye].position.set(u*e,staff?-.019:features===3?-.026:-.031,t);
      r[a.eye].rotation.set(0,(staff||s.lod?.38:masculine?.505:.54)*u,(mood===5?-.111:mood===4?.102:features===1?.085:.015)*u);
      const open=closing>.78?.001:1;
      r[a.eye].scale.set(open*irisWidth[features]*(staff||s.lod?1:[1.019,1.075,.979,1.075][face]),
        max(.001,1-closing)*irisHeight[features]*(mood===5?.629:1)*(staff?1:s.studying?.319:.341)*
        (s.lod?(masculine?.89:1.032):[1.069,1.032,1.147,.865][face]),open);
      r[a.blink].position.copy(r[a.eye].position);
      r[a.blink].rotation.copy(r[a.eye].rotation);
      r[a.blink].scale.setScalar(closing>.78?1:.001);
      if(!staff){
        r[a.blink].scale.y*=.508;
        // Lead the idle glance with the eyes. Each iris travels under
        // the lid so a blink, wink or change of outfit cannot detach it.
        if(s.studying)r[a.focus].position.set(-.0021*sin(time*1.56+.29)-.0008*u,-.0029,0);
        else r[a.focus].position.set(glance*.0032*(s.flair<0?-1:1),glance*.0017,0);
      }
      hands(s,i,A,time,g,sundress,settleSide);
      if(cycle&&!s.lod&&!staff)r[a.palm].scale.setScalar(.0001);
      const foot=g?g.feet[i]:null;
      let fy=.091,fz=stanceDepth(s,u),turn=0,spread=stanceWidth(s),heelRoll=0;
      if(cycle){
        if(s.electric){
          fy=.289+.0905;fz=.026+u*.018;spread=.082;
        }else{
          const y=.295+.121*u*cos(wheel),z=.121*u*sin(wheel);
          // The pedal follows the shoe pitch while remaining centred under
          // the ball of the foot. Both hinge positions share a single phase.
          turn=.046+.081*sin(wheel)*u;
          r[ped[i]].position.set(u*.127,y,z);
          r[ped[i]].rotation.x=turn;
          fy=y+.11*cos(turn)+.048*sin(turn);fz=z-.048*cos(turn)+.11*sin(turn);spread=.127;
        }
        mark(p.x+.496*sn*u*cos(pitch),ground-.496*u*sin(pitch),p.z+.496*cs*u*cos(pitch),theta,.233,.444,pitch);
      }else if(s.flying){
        const kick=.038*sin(time*2.46)*u;
        fz=-.148-.242*s.glide+.078*u+kick;
        fy=.166+.154*s.glide+.073*u-.435*kick;
        turn=.495+.268*s.glide-.116*u;spread=.117;
      }else if(seat){
        // A bench supplies a new origin. The shoes are already in front
        // of the seat. For an in-place gesture, step each foot out in turn.
        const step=sit&&s.onBench?1:smooth((s.sitting-(i?.24:0))/.46);
        fz=lerp(fz,.288-.032*u,step);spread=lerp(spread,.107,step);
        fy+=.032*sin(PI*step);
      }else if(crouch){
        fz=.034*u;spread=.15;
      }else if(jump){
        fz=u>0?.199:-.188;fy=u>0?.191:.132;turn=u>0?-.179:.383;spread=.145;
      }else if(foot){
        fy+=foot.lift;fz=foot.zLocal;turn=foot.turn;spread=foot.xLocal*u;
      }else if(greeting||cheery){
        const w=cheery?1:greeting;
        spread=cheery?.151:lerp(spread,.115,w);fz=lerp(fz,.018*u,w);
        fy+=.014*sin(PI*w);
      }
      if(!cycle&&!jump&&!s.flying){
        const size=s.obj.scale.y;
        const X=p.x+size*(cs*u*spread+sn*fz),Z=p.z+size*(-sn*u*spread+cs*fz);
        const yaw=theta+(foot?foot.yawLocal:u*.061);
        let y=dy,slope=0,lateral=0;
        if(outdoors&&!sit){
          const sn=sin(yaw),cs=cos(yaw);
          const rear=groundAt(X-sn*.077*size,Z-cs*.077*size,dy);
          const toe=groundAt(X+sn*.144*size,Z+cs*.144*size,dy);
          if(abs(toe-dy)<.47&&abs(rear-dy)<.47){
            if(abs(toe-rear)<.079){
              slope=atan2(toe-rear,.221*size);
              y=rear+(toe-rear)*(.077/.221);
              if(!s.lod){
                const d=u*.072*size,edge=groundAt(X+cs*d,Z-sn*d,dy);
                if(abs(edge-y)<.033)lateral=clamp((edge-y)/d,-.341,.341);
              }
            }else{
              // A stair nosing is a step, not an artificial steep ramp.
              // Include only a tread the turned shoe actually reaches.
              y=foot&&!s.lod&&p.id==='self'?min(rear,toe):max(rear,toe);
            }
          }
        }
        const planted=fy<.147;
        turn-=slope;
        heelRoll=atan2(lateral,cos(turn)-Math.tan(slope)*sin(turn));
        fy+=soleHeight(turn,slope,lateral)-.09+(y-dy)/size;
        if(outdoors&&!sit&&!s.lod){
          const lift=stepLift(X,Z,dy+fy*size,yaw,turn,heelRoll,size,dy,p.id==='self');
          if(lift>.0005){fy+=(lift+.001)/size;y+=lift}
        }
        if(planted){
          const shift=(.034+(foot?clamp(.47*foot.turn,-.082,.044):0))*size;
          mark(X+sin(yaw)*shift,y,Z+cos(yaw)*shift,yaw,.261*size,.372*size,-slope);
          // The soft shadow follows a swinging foot for its first few
          // centimetres. Leave a print only during the anchored stance.
          if(p.id==='self'&&!preview&&foot?.locked&&typeof snowTracks!=='undefined')snowTracks.shoe(i,X,y,Z,yaw,size);
        }
      }
      // Continue the stride solver's pelvis tilt smoothly as both feet
      // come to rest, without moving either shoe on the ground.
      solveLeg(s,i,foot?hipY:hipY+u*balance*.36,hipZ,fy,fz,turn,spread,cycle,heelRoll,foot);
      if(!s.lod){
        if(staff||outfit===1||outfit===5||outfit===7)bendPose(s,a,outfit!==5);
        else if(outfit!==3){
          if(!r[a.knee])extendLimbs(s,legBones);
          roundBend(r[a.leg],r[a.knee],r[a.thigh],r[a.shin],true);
        }
      }
    }
    const style=s.style>>3;
    let top=staff?.233:hairTop[style];
    if(s.extra===2)top=max(top,style===3?.402:.368);
    if(s.extra===3)top=max(top,style===3?.354:.316);
    const capped=outfit===3&&p.hatAway!==true;
    r[mortar].scale.setScalar(capped?1:.001);
    r[chignon].scale.setScalar(capped?.001:1);
    if(capped)top=.319;
    if(outfit===5)top=max(.296,top);
    s.yTop=axleHeight+(hipY+shoulderLift)*s.obj.scale.y+((headY*cos(lean)+top*faceY)*upright-r[head].position.z*sin(lean))*stature+.007;
    if(cycle||s.flying){
      r[head].updateWorldMatrix(true,false);
      s.yTop=r[head].matrixWorld.elements[13]+top*stature*faceY+.018;
    }
    if(capped){
      // A mortarboard corner can become the highest point of a bowed head.
      r[head].updateWorldMatrix(true,false);
      const e=r[head].matrixWorld.elements;
      s.yTop=max(s.yTop,e[13]+e[5]*.282+max(abs(e[1])*.382,abs(e[9])*.373)+.008);
    }
    show(s,'frames',!s.pack&&s.frames>0&&s.extra!==1);show(s,'letter',s.fresh);
    show(s,'body',true);show(s,'extra',!s.pack&&!!s.extra);show(s,'bike',cycle);show(s,'heart',heart);
    show(s,'photo',shutter);show(s,'cheer',cheery);
  }
  // A bounded pool keeps reconnects inexpensive. IDs remain opaque; no labels
  // or user-entered strings are ever rendered by these meshes.
  const active=new Map(),pool=[],seen=new Set(),closest=[];
  function update(players,t=0,dt=.016667){
    ++serial;seen.clear();shadows.count=0;
    dt=clamp(Number.isFinite(dt)?dt:.016667,0,.111);
    t=Number.isFinite(t)?t:0;
    const list=Array.isArray(players)?players:[];
    if(!preview&&!staff&&B.traffic)B.traffic.players.length=0;
    for(const p of list){
      if(seen.size>=50)break;
      if(!p||p.id==null||!Number.isFinite(p.x+p.y+p.z))continue;
      seen.add(p.id);
    }
    // Large study rooms benefit from lighter meshes behind the first
    // few desks. A narrow photo lens still resolves distant accessories.
    const special=preview||staff||typeof activeScene!=='undefined'&&activeScene==='ride'||
      typeof mode!=='undefined'&&(mode?.kind==='camera'||mode?.kind==='wed'||mode?.kind==='dorm');
    const immediate=special||typeof reduceMotion==='function'&&reduceMotion();
    const saver=!special&&typeof visualOptions!=='undefined'&&visualOptions?.conserve;
    const compact=seen.size>16&&typeof quality==='number'&&quality===0;
    const zoom=camera?.fov?clamp(.567/Math.tan(camera.fov*PI/360),1,2.65):1;
    const groupScale=(saver?.57:compact?.66:1)*zoom;
    // Preserve the nearest four classmates within conversation range even
    // in a full classroom. Do not change the number of people in the world.
    const eye=camera?.position;
    let priority=0;
    if((compact||saver)&&eye){
      closest.length=0;
      for(const p of list){
        if(!p||p.id==='self'||!seen.has(p.id))continue;
        const d=(eye.x-p.x)**2+(eye.y-p.y)**2+(eye.z-p.z)**2;
        if(d<6.1**2)closest.push(d);
      }
      closest.sort((a,b)=>a-b);
      priority=closest[min(closest.length,4)-1]||0;
    }
    for(const [id,s] of active){
      if(seen.has(id))continue;
      // Three.js walks child matrices even when a whole group is hidden.
      // Detach the dormant rig, retaining it for the next room or reconnect.
      s.obj.visible=false;students.remove(s.obj);active.delete(id);pool.push(s);
      relinquish(s);
      s.meshes.body.geometry=empty;
    }
    for(const p of list){
      if(!p||!seen.has(p.id)||!Number.isFinite(p.x+p.y+p.z))continue;
      let s=active.get(p.id),fresh=!s;
      if(!s){
        s=pool.pop()||newActor();
        students.add(s.obj);active.set(p.id,s);s.slot=p.id;s.level=2;
        let h=0;for(const c of String(p.id))h=(h*31+c.charCodeAt(0))>>>0;
        s.seed=(h%967)*.0271;
      }
      if(s.stamp===serial)continue;
      if(staff){s.duty=p.duty;s.weight=p.weight}
      else if(!preview&&B.traffic)B.traffic.players.push(p);
      s.stamp=serial;s.style=clamp(p.color|0,0,31);
      const raw=staff?0:clamp(p.look|0,0,0x7fffff),extra=staff?0:clamp(p.extra|0,0,3);
      const dress=p.costume==='graduate'?3:p.costume==='suit'?4:p.costume==='gown'?5:0;
      const key=raw+(extra<<23)+(dress<<25);
      if(s.appearance!==key){
        const outfit=unpackWardrobe(raw,extra);
        const look=dress?styleWith(styleWith(outfit.look,'outfit',dress),'bag',1):outfit.look;
        s.appearance=key;s.design=decodeStyle(look);
        s.look=look|(!dress&&outfit.summer?0x800000:0);
        s.design.sundress=!dress&&outfit.summer&&s.design.outfit===1;
        s.design.varsityTop=!dress&&outfit.summer&&s.design.outfit===7;
        s.frames=s.design.frames;s.extra=outfit.extra;
        if((dress||s.design.outfit===3)&&s.extra>1)s.extra=0;
      }
      const d=camera?.position?camera.position.distanceToSquared(s.obj.position.set(p.x,p.y,p.z)):0;
      const busy=seen.size>16&&p.id!=='self';
      const near=busy?5.8*groupScale:11*zoom,mid=busy?17*groupScale:39*zoom;
      const lod=preview?previewLOD:d<=priority||d<(near+(s.level===0?2:0))**2?0:d<(mid+(s.level===1?4:0))**2?1:2;
      const peer=!special&&!p.costume&&p.id!=='self'&&p.id!=='me';
      s.level=lod;
      selectBody(s,lod,peer&&lod>0,staged&&peer);
      s.obj.visible=true;animate(s,p,t,dt,fresh,immediate);
    }
    shadows.visible=shadows.count>0;students.visible=active.size>0;
    if(shadows.visible){
      const a=shadows.instanceMatrix;
      if(a.clearUpdateRanges){a.clearUpdateRanges();a.addUpdateRange(0,shadows.count*a.itemSize)}
      a.needsUpdate=true;
    }
  }
  if(staff)return {update};
  // A second, isolated figure for character creation. It owns its scene graph
  // and does not register a camera, traffic target, or terrain dependency.
  const api={root:students,update,top:id=>active.get(id)?.yTop,actor:id=>active.get(id)?.obj,colors:colors.slice()};
  if(preview)return api;
  // A detached handlebar stays visible in first-person mode even when the
  // player's full body is hidden. Parent code owns its camera transform.
  const handlebar=new T.Group();
  const grips=[buildTemplate('handlebar',0,0)];
  const grip=new T.Mesh(grips[0].g,material);
  // The first-person arms use the same dyes and skin as the portrait.
  // Update one colour buffer when the outfit changes, keeping one mesh.
  let worn=-1;
  function dressHands(person){
    const look=person?.look|0,tone=look>>>7&7,dye=person?.color&7;
    const coat=person?.extra===1&&(look>>>18&3)?1:look>>>13&7;
    const model=electricLoan(),id=model*512+coat*64+tone*8+dye;
    if(id===worn)return;
    worn=id;
    const gripFit=grips[model]??=buildTemplate('handlebar',model,0);
    grip.geometry=gripFit.g;
    const short=coat===1||coat===5||coat===7;
    grip.geometry.setDrawRange(0,short?gripFit.bare:Infinity);
    const sleeve=coat===3?rgb(0x202638):coat===4?rgb(0x29324a):
      coat===6?rgb(0xe9eced):swatches[dye][0];
    const edge=coat===3?swatches[dye][-stole-1]:coat===4||coat===6?rgb(cream):swatches[dye][1];
    const attr=gripFit.g.attributes.color;
    for(let i=0;i<gripFit.tones.length;i++){
      const tag=gripFit.tones[i];
      if(!tag)continue;
      const c=tag>=8?gripInk(tone,tag):tag===7?edge:sleeve;
      attr.setXYZ(i,c.r,c.g,c.b);
    }
    attr.needsUpdate=true;
  }
  handlebar.name='第一人称 · 单车车把';handlebar.visible=false;
  handlebar.add(grip);B.add(handlebar);
  let prevAngle,barTurn=0;
  B.tick((_,dt,ctx)=>{
    if(!handlebar.visible){prevAngle=undefined;barTurn=0;return}
    dressHands(ctx.person);
    const heading=ctx.person?.yaw;
    const delta=Number.isFinite(heading)&&Number.isFinite(prevAngle)?heading-prevAngle:0;
    prevAngle=heading;
    const rate=dt>.001?atan2(sin(delta),cos(delta))/dt:0;
    const still=typeof reduceMotion==='function'&&reduceMotion();
    barTurn=lerp(barTurn,still?0:clamp(rate*.071,-.141,.141),1-exp(-dt*11));
    grip.rotation.y=barTurn;
    const fov=Math.tan(ctx.camera.fov*PI/360);
    const coverage=max(.25,.379/ctx.camera.aspect);
    // The outdoor camera uses an 18 cm near plane. Move the entire grip
    // assembly back into view at the same projected size, including at
    // wide FOV, full steering, or a lean into a turn.
    const scale=max(min(.39,.18*fov/coverage),2.21*(ctx.camera.near||.045)*fov/coverage);
    grip.scale.setScalar(scale);
    grip.position.set(0,-coverage*.719*scale,-coverage*scale/fov);
  });
  return {handlebar,...api};
}
