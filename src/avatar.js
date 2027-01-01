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
// The studio encodes round glasses without headgear as extra=1, frames=0.
// Use the alternate representation only for this exact fixed ensemble.
// Older clients still see a silver-haired student in a long dress.
const genLook=2|(5<<4)|(2<<7)|(5<<13)|(1<<16)|(1<<18)|(7<<20);
const genColor=14;
function isGentian(look,extra,color){
  return color===genColor&&extra===0&&(look&~(7<<10))===genLook;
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
    // Fill out the cheeks below the eyes and ease into the small chin.
    // Keep the bridge and the frame contact points at the temples fixed.
    const fullness=smooth((u-.053)/.081)*bell((y+.103)/.054)*smooth((z-.037)/.088);
    p[i]=x*(1+jaw*[.051,.065,.074,.141][face]+.073*chin+.042*fullness);
    p[i+1]=y+jaw*[.001,.002,.001,-.001][face]+.011*chin+.018*throat;
    p[i+2]=z+jaw*[.002,.001,.0004,.003][face]+cheek*[.002,.002,.004,.0015][face]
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

// A joint matrix is affine, including after applying its inverse bind.
// Put translation in the spare channel of each basis vector. Keep Three's
// full CPU matrices for picking, pose queries and bind-pose inspection.
const campusJoints={
  shader(shader){
    shader.vertexShader=shader.vertexShader.replace('#include <skinning_pars_vertex>',`
      #ifdef USE_SKINNING
        uniform mat4 bindMatrix,bindMatrixInverse;
        uniform highp sampler2D boneTexture;
        mat4 getBoneMatrix(const in float i){
          int j=int(i);
          vec4 a=texelFetch(boneTexture,ivec2(0,j),0);
          vec4 b=texelFetch(boneTexture,ivec2(1,j),0);
          vec4 c=texelFetch(boneTexture,ivec2(2,j),0);
          return mat4(vec4(a.xyz,0.),vec4(b.xyz,0.),vec4(c.xyz,0.),vec4(a.w,b.w,c.w,1.));
        }
      #endif
    `);
  },
  write(rig){
    const src=rig.boneMatrices,dst=rig.boneTexture.image.data;
    for(let i=0,k=0;i<src.length;i+=16,k+=12){
      dst[k]=src[i];dst[k+1]=src[i+1];dst[k+2]=src[i+2];dst[k+3]=src[i+12];
      dst[k+4]=src[i+4];dst[k+5]=src[i+5];dst[k+6]=src[i+6];dst[k+7]=src[i+13];
      dst[k+8]=src[i+8];dst[k+9]=src[i+9];dst[k+10]=src[i+10];dst[k+11]=src[i+14];
    }
  },
  texture(){
    const n=this.bones.length;
    this.boneTexture=new THREE.DataTexture(new Float32Array(n*12),3,n,THREE.RGBAFormat,THREE.FloatType);
    campusJoints.write(this);
    this.boneTexture.needsUpdate=true;
    return this;
  },
  // Non-identity bind poses (cats) still use Three's inverse bind step.
  update(){
    THREE.Skeleton.prototype.update.call(this);
    if(this.boneTexture)campusJoints.write(this);
  }
};

// Shape the light already on the cloth. A warm midtone, a narrow cool
// half-shadow and a dark grazing edge keep silhouettes clear on a bright
// background. Use the lit colour so lamp spill and room lights still work.
// Inline in the existing Phong pass, without duplicating skinned meshes.
function portraitFinish(material,studio){
  const light=material.onBeforeCompile;
  material.defaultAttributeValues={portraitPart:[0,0]};
  material.customProgramCacheKey=()=>studio?'dut-portrait-2':'dut-student-phong-2';
  material.onBeforeCompile=(shader,renderer)=>{
    light.call(material,shader,renderer);
    campusJoints.shader(shader);
    const part='varying vec3 vPortraitPart;\n';
    // Most vertices follow just one joint. Blend only nonzero weights,
    // then reuse that transform for both the point and the normal.
    // These meshes bind at identity and do not have tangent maps.
    shader.vertexShader=shader.vertexShader.replace('#include <skinbase_vertex>',`
      #ifdef USE_SKINNING
        mat4 pose=getBoneMatrix(skinIndex.x);
        if(skinWeight.x<1.){
          pose*=skinWeight.x;
          if(skinWeight.y>0.)pose+=skinWeight.y*getBoneMatrix(skinIndex.y);
          if(skinWeight.z>0.)pose+=skinWeight.z*getBoneMatrix(skinIndex.z);
          if(skinWeight.w>0.)pose+=skinWeight.w*getBoneMatrix(skinIndex.w);
        }
      #endif
    `).replace('#include <skinnormal_vertex>',`
      #ifdef USE_SKINNING
        // The face, pupils and clothes use different scales on each
        // axis. Transform their normals by the cofactor matrix. The
        // common determinant cancels when Three normalizes the result.
        vec3 a=pose[0].xyz,b=pose[1].xyz,c=pose[2].xyz;
        mat3 surface=mat3(cross(b,c),cross(c,a),cross(a,b));
        objectNormal=mat3(bindMatrixInverse)*(surface*objectNormal);
      #endif
    `).replace('#include <skinning_vertex>',`
      #ifdef USE_SKINNING
        transformed=(bindMatrixInverse*(pose*vec4(transformed,1.))).xyz;
      #endif
    `);
    shader.vertexShader=part+'attribute vec2 portraitPart;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n vPortraitPart=vec3(portraitPart,position.y);');
    shader.fragmentShader=part+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float closeUp=1.-smoothstep(9.,81.,dot(vViewPosition,vViewPosition));
      if(closeUp>0.){
        float viewDot=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        float shade=dot(outgoingLight,vec3(.3,.55,.15))/(.024+dot(diffuseColor.rgb,vec3(.3,.55,.15)));
        float lightBand=smoothstep(.654,.958,shade);
        vec3 ramp=mix(vec3(.921,.852,.935),vec3(1.042,1.025,1.014),lightBand);
        float outline=1.-smoothstep(.075,.282,viewDot);
        vec3 finish=outgoingLight*ramp*(1.-.61*outline);
        if(vPortraitPart.x<.5){
          // The second byte on cloth holds the contact shade at the cut.
          float fold=vPortraitPart.y;
          float edge=(1.-viewDot)*(1.-viewDot);
          finish+=edge*(.017+.064*lightBand)*(vec3(.27,.35,.44)+.42*diffuseColor.rgb);
          finish*=1.-fold*vec3(.00184,.00189,.00151);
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
          vec3 enamel=soft*1.042;
          if(eye>.5){
            // A cool sky reflection slides across the cornea as the
            // camera moves. Leave the warm lower iris and lashes crisp.
            vec3 ray=reflect(-normalize(vViewPosition),normal);
            float sky=smoothstep(.05,.62,ray.y+.15*ray.x)*(1.-smoothstep(.63,.98,ray.y));
            enamel+=vec3(.037,.062,.096)*sky*key*viewDot;
          }
          finish=mix(soft*tint+glint+.042*edge*key*vec3(.9,.76,1.),enamel,eye)*(1.-.22*outline);
        }else if(vPortraitPart.x>3.5){
          // Gentle highlight roll-off on the back of a gripping hand.
          // Soft reflected light on the rounded edges of the palm.
          float contact=vPortraitPart.y/255.;
          vec3 hand=outgoingLight*vec3(.964,.892,.88);
          // Retain the selected skin tone under cool street lamps.
          float dusk=1.-smoothstep(.17,.68,shade);
          hand+=diffuseColor.rgb*vec3(.153,.064,.013)*dusk*(.61+.39*viewDot);
          float peak=max(hand.r,max(hand.g,hand.b));
          hand/=1.+.68*max(0.,peak-.87);
          vec3 soft=vec3(1.)-contact*vec3(.391,.581,.559);
          float rim=pow(1.-viewDot,3.);
          finish=hand*soft*(1.-.27*outline)+.031*rim*vec3(1.,.68,.51);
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
          float band=abs(y-.142-.018*normal.y+.009*warp+.006*lock+.002*reed);
          float sheen=(1.-smoothstep(.003,.038,band))*(.67+.16*lock+.17*warp+.17*reed);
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
  // A single block typeface for the front bib and the larger back print.
  const digits=[
    [[-.023,.198],[-.048,.17],[-.048,.166],[-.01,.166]],[[-.021,.201],[-.021,.17],[-.021,.14]],
    [[.044,.14],[.044,.167],[.044,.191],[.037,.199],[.02,.199],[.013,.192],
      [.013,.174],[.02,.168],[.044,.168]]
  ];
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
  const hem=slot('裙摆'),waist=slot('袍腰',hem),train=staff?-1:slot('后褶',hem);
  const mortar=slot('学士帽',head),chignon=slot('发髻',head);
  const neckRoot=slot('颈根',trunk),headDepth=-.01;
  if(!staff)for(const a of limbs)a.focus=slot('瞳孔'+a.s,a.eye);
  // A walking classmate only needs the clothing rig. Keep optional
  // joints in consecutive blocks so a first gesture or bicycle ride can
  // extend it in place, without rebinding the body or any accessories.
  const walkingBones=joints.length;
  const love=staff?neckRoot:slot('爱心',trunk),photo=slot('相机',trunk),flash=slot('闪光',photo);
  const cheer=slot('加油',head),letter=slot('录取通知书',trunk);
  const propBones=joints.length;
  const frame=slot('自行车架'),fork=slot('转向柱'),front=slot('前轮',fork),rear=slot('后轮'),crank=slot('曲柄');
  const saddle=slot('车座'),seatRake=.138/(.766-.295);
  // At full steering lock the rear of the front tyre sweeps past
  // the ball of the leading foot. Keep both pedals outside that arc.
  const crankLength=.16,pedalOffset=.148;
  const ped=[slot('左踏板'),slot('右踏板')];
  if(!staff)for(const a of limbs)a.grasp=slot('环握'+a.s,fork);
  const patrol={height:.637,y:.535,x:[.434,.421],z:.47,depth:.002,top:.282};
  const patrolFace=style=>style&1?1:3;
  const baseBones=joints.length;
  // The close hand has a joint at the knuckles, a second at the
  // middle phalanges, and an independent opposing thumb.
  if(!staff)for(const a of limbs){
    a.knuckles=slot('指根'+a.s,a.palm);
    a.digits=slot('指节'+a.s,a.knuckles);
    a.thumb=slot('拇指'+a.s,a.palm);
  }
  const leaf=staff?-1:slot('银杏挂坠',trunk);
  const handBones=joints.length;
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
  // The knee takes over at the patella. Ease further down the calf
  // than up the thigh to clear the inside bend on the higher pedal.
  const kneeRamp=[9,39,74,108,149,188,222,255,222,186,140,94,62,34,14];
  const shoeSides=24,shoePower=.784;
  // Joint centres are inside the sleeve cap. Both the pose solver and
  // the skin must use the same socket, including while reaching for props.
  const shoulderSpan=[.172,.153,.156,.178];
  const shoulderOf=s=>staff?.18:s.gen?.096:shoulderSpan[s.design.face];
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
  // The closed cross section has no UV seam. Share the last edge with
  // the first and use a separate flat rim only when the ends are visible.
  function strip(p,sides,steps,caps=false){
    const faces=[];
    for(let row=0;row<steps;row++)for(let j=0;j<sides;j++){
      const a=row*sides+j,b=row*sides+(j+1)%sides;
      faces.push(a,a+sides,b,a+sides,b+sides,b);
    }
    if(caps){
      const top=2*sides,bottom=3*sides;
      p.push(...p);
      for(let j=1;j<sides-1;j++){
        faces.push(top,top+j,top+j+1,bottom,bottom+j+1,bottom+j);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setIndex(faces);
    return g;
  }
  function post(sides){
    const p=[];
    for(const y of [.5,-.5])for(let i=0;i<sides;i++){
      const a=i*TAU/sides;
      p.push(sin(a),y,cos(a));
    }
    return strip(p,sides,1,true);
  }
  function curvedStrip(curve,r,sides,steps){
    const p=[],center=V(),{normals,binormals}=curve.computeFrenetFrames(steps,false);
    for(let i=0;i<=steps;i++){
      curve.getPointAt(i/steps,center);
      const n=normals[i],b=binormals[i];
      for(let j=0;j<sides;j++){
        const a=j*TAU/sides,x=-r*cos(a),y=r*sin(a);
        p.push(center.x+x*n.x+y*b.x,center.y+x*n.y+y*b.y,center.z+x*n.z+y*b.z);
      }
    }
    return strip(p,sides,steps);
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
    if(tone===8)return rgb(0x1c1a29);
    const shades=gripTints[tone]??=[];
    return shades[tag]??=rgb(studentDyes.skin[tone]).clone().lerp(rgb(shadowsBySkin[tone]),(tag-8)/31);
  }
  // Mesh coordinates are authored relative to each joint. A signed
  // normalised short spans a metre on either side at 0.031 mm spacing.
  // Pack only after smoothing and changing joint space. Keep longer
  // props in floats, without clipping even a single point.
  function packLocal(g,key){
    const a=g.attributes[key].array;
    if(key==='position')for(let i=0;i<a.length;i++)if(abs(a[i])>1)return;
    const packed=new Int16Array(a.length);
    for(let i=0;i<a.length;i++)packed[i]=Math.round(a[i]*32767);
    g.setAttribute(key,new T.BufferAttribute(packed,3,true));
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

  // The matching source head and fixed crown move as one shell. Skip
  // enclosed triangles only after using the complete surface for normals.
  // The face starts the body. Hair follows the lids, lips and earrings.
  function trimCrown(g,skin,locks,offset){
    const a=g.index.array;
    let read=0,write=0;
    for(const sheet of [skin,locks]){
      const base=sheet===skin?0:offset,ranges=sheet.covered;
      for(let i=0;i<ranges.length;i+=2){
        const end=base+3*ranges[i];
        a.copyWithin(write,read,end);
        write+=end-read;read=base+3*ranges[i+1];
      }
    }
    a.copyWithin(write,read);
    g.setIndex(new T.BufferAttribute(a.slice(0,write+a.length-read),1));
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
  // A portrait can have more than 100k indices. Grow a typed staging
  // buffer instead of growing boxed arrays and scanning them for a
  // maximum on every change of outfit. Select width by vertex count.
  class Faces {
    constructor(capacity,copy){
      this.indices=new Uint32Array(capacity);
      this.length=copy?.length||0;
      if(copy)this.indices.set(copy);
    }
    push(){
      const end=this.length+arguments.length;
      if(end>this.indices.length){
        const data=new Uint32Array(max(end,this.indices.length*2));
        data.set(this.indices);
        this.indices=data;
      }
      for(let i=0;i<arguments.length;i++)this.indices[this.length++]=arguments[i];
    }
    slice(count){
      const data=this.indices.subarray(0,this.length);
      return count<65536?new Uint16Array(data):data.slice();
    }
  }
  // The local fitting room and the local player each need only the
  // last face. Never retain a separate copy per visiting classmate.
  let portrait,gentian;
  function genRig(){
    return gentian??=makeGentian({preview,joints,parents,head,hair,trunk,hem,waist,train,limbs,link});
  }
  function buildTemplate(name,style,lod,look=0,worn=null,local=false){
    return finishTemplate(sew(name,style,lod,look,worn,local));
  }
  function finishTemplate(steps){
    let part;
    do part=steps.next();while(!part.done);
    return part.value;
  }
  function* sew(name,style,lod,look=0,worn=null,local=false){
    // At medium and long distances eyewear and headgear are rigid to the
    // head. Build them into the very same indexed body, so an individual
    // keeps one skeleton and one body draw in both the main and mirror views.
    if(name==='body'&&!staff&&(look&genCut))return yield* genRig().sew(lod);
    const reduced=!!worn,far=reduced&&lod===2;
    const officer=staff&&lod===0;
    const design=decodeStyle(look);
    if(officer){design.face=patrolFace(style);design.skin=style&1?4:5}
    const {face,features,mood,skin:skinI,tint,outfit,bag}=design;
    const graduate=outfit===3,bridal=outfit===5;
    const summer=!!(look&0x800000),sundress=summer&&outfit===1,varsityTop=summer&&outfit===7;
    const near=lod===0,mid=lod<=1,long=!staff&&style===1,bun=!staff&&style===2,cap=!!staff||style===3&&!graduate&&!bridal;
    const brunette=long||bun,masculine=(!staff||officer)&&masculineFace(face);
    const tails=long&&face===2&&!graduate&&!bridal;
    const imported=near&&!staff&&(tails||face===0&&style===0&&!graduate&&!bridal);
    const skin=staff?staff.tones[style&1]:studentDyes.skin[skinI];
    const skinShadow=shadowsBySkin[skinI];
    const hairTone=officer?(masculine?0x30232a:0x432933):tint?studentDyes.tint[tint]:[0x37212c,face===2?0x40203f:0x64392b,0x472d31,0x282330][style];
    if(far&&name==='body'&&worn.crowded&&!staff)return streetBody(style,look,worn,hairTone);
    const hairLight=tint?[0,0x4c4553,0xa36041,0xe99560,0xf2ce98,0xc87698,0x707eb9,0xfcf1ee][tint]:[0x664137,0x914f35,0x7c4b3f,0x49333c][style];
    const n=near?12:mid?8:6,v=near?8:mid?5:4;
    // Jewellery follows dress and complexion, brows follow the hair
    // dye. Leave the fringe, neck and their shadows to this outfit.
    const key=local&&near&&!staff?
      (look&1023)+1024*(style+4*tint+32*(bridal?2:sundress&&!masculine?1:0)):-1;
    const faceCut=key>=0&&portrait?.key===key?portrait:null;
    const P=faceCut?faceCut.P.slice():[],C=faceCut?faceCut.C.slice():[];
    const K=faceCut?faceCut.K.slice():[];
    const I=new Faces(name==='body'?(near?98304:mid?12288:6144):1536,faceCut?.I);
    const D=faceCut?faceCut.D.slice():[],matrix=new T.Matrix4(),scale=V(),normal=V();
    const quat=new T.Quaternion(),angles=new T.Euler(),axis=V(0,1,0),delta=V();
    // Two bytes per near vertex identify a surface and a coordinate across
    // a strand or the contact shade on fabric. All share a single draw.
    const finish=faceCut?faceCut.finish.slice():
      near&&['body','bike','rental','handlebar'].includes(name)?[]:null;
    const cuffs=name==='handlebar'?[]:null;
    let sockets,summerPleats,flex,wrists,fingerSpans,sleeveCaps,faceSpan,crownSpan,collar,zipPin;
    let partID=0;
    // Marker 254 is the rider's frame enamel. Marker 255 is private
    // to cached sections and is cleared when packing.
    const tagged=name==='coat'?skin:name==='locks'?hairTone:null;
    function shoulderWidth(x,y){
      // Carry the side seam from waist to the shoulder cap. Pull the
      // print and its piping through the same profile as the jersey.
      const outer=smooth((abs(x)-.069)/.117),ribs=smooth((y-.028)/.114)*smooth((.382-y)/.194);
      return .931+outer*(smooth((y-.19)/.198)*(masculine?.036:-.018)+ribs*(masculine?.031:-.011));
    }
    let lastTone,r16,g16,b16;
    function point(k,x,y,z,tone){
      if(partID===3&&near&&!imported&&(k===head||k===hair)&&tone===hairTone){
        if(staff){
          z+=.031*smooth((z-.074)/.109)*(1-smooth((y-.079)/.119));
          if(masculine){
            const nape=smooth((-.022-z)/.137)*smooth((.096-y)/.173);
            z*=1-.255*nape;
            x*=1-.086*nape;
          }
          const f=smooth((y-.081)/.047);
          z-=f*max(0,z-.263*sqrt(max(0,1-(x/.255)**2)));
        }else{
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
      // Fit both the skin and its facial details together. The same
      // source head remains unchanged in the player cache.
      if(officer&&partID===1&&k===head){
        if(y>.034)z-=.018*smooth((y-.034)/.049)*smooth((z-.048)/.072);
        if(masculine&&y<-.06){
          const jaw=smooth((-y-.06)/.101)*smooth((z-.023)/.116);
          x*=1+.112*jaw;y-=.009*jaw;z+=.003*jaw;
        }
      }
      if(finish)finish.push(tone===skin?1:partID===3&&tone!==hairTone?0:partID,0);
      // Let the cloth of a mortarboard press the crown of the hair down.
      // The fringe and ears below the band keep their original silhouette.
      if(!staff&&(k===trunk||k===hem||k===waist)){
        // The shoulders differ most at the seam. Preserve the shared
        // collar and the fitted waist where props and bags need clearance.
        x*=k===trunk?shoulderWidth(x,y):.931;
        z*=.89;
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
      // Neighbouring rows usually start with the same base colour.
      if(tone!==lastTone){
        const c=tone<0?swatches[0][-tone-1]:rgb(tone);
        r16=Math.round(c.r*65535);g16=Math.round(c.g*65535);b16=Math.round(c.b*65535);
        lastTone=tone;
      }
      P.push(x,y*fit[k],z);
      C.push(r16,g16,b16);
      const wrist=name==='handlebar'?(tone===navy?7:tone===0xebb434?254:0):0;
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
      if(!near){
        const r=max(w,h,d);
        if(r<(mid?.025:.067))return stamp(k,bead,x,y,z,w,h,d,c,rx,ry,rz);
        u=min(u,r<.067?5:far?7:9);
        a=min(a,r<.067?3:far?4:6);
      }
      const id=u*100+a;
      if(!spheres.has(id))spheres.set(id,roundShell(u,a));
      stamp(k,spheres.get(id),x,y,z,w,h,d,c,rx,ry,rz);
    }
    function bar(k,c,A,Z,r,sides=near?7:5){
      if(!near){
        if(r<.012){sides=3;r*=1.135}
        else sides=min(sides,mid?5:4);
      }
      if(!cylinders.has(sides))cylinders.set(sides,post(sides));
      const h=delta.set(Z[0]-A[0],Z[1]-A[1],Z[2]-A[2]).length();
      if(h<.00001)return;
      quat.setFromUnitVectors(axis,delta.multiplyScalar(1/h));
      stamp(k,cylinders.get(sides),(Z[0]+A[0])*.5,(Z[1]+A[1])*.5,(Z[2]+A[2])*.5,r,h,r,c,0,0,0,quat);
    }
    function arc(k,c,a,b,d,r,steps=near?6:4,sides=near?5:4){
      if(!near){
        steps=min(steps,mid?5:3);
        if(r<.012){sides=3;r*=1.135}
        else sides=min(sides,4);
      }
      const label=[...a,...b,...d,steps,r,sides].join('|');
      let g=tubes.get(label);
      if(!g){
        const curve=new T.QuadraticBezierCurve3(V(...a),V(...b),V(...d));
        g=curvedStrip(curve,r,sides,steps);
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
      if(!near&&min(w,h,d)<.036)
        return loft(k,c,[[y-H,L,R,z,x],[y+H,L,R,z,x]],8,.41);
      loft(k,c,[[y-H,L*.79,R*.71,z,x],[y-H*.79,L*.998,R*.996,z,x],
        [y+.705*H,L,R,z,x],[y+H,L*.76,R*.71,z,x]],near?12:8,.51);
    }
    // Small reliefs need only two shared rims. Keep both sides visible
    // through hand turns without triangulating a bevel at every corner.
    function relief(k,c,x,y,z,outline,depth){
      const start=P.length/3,n=outline.length,a=start+2,b=a+n;
      point(k,x,y,z-depth,c);point(k,x,y,z+depth,c);
      for(const d of [-depth*.52,depth*.52])
        for(const p of outline)point(k,x+p.x,y+p.y,z+d,c);
      for(let i=0;i<n;i++){
        const j=(i+1)%n;
        I.push(start,a+i,a+j,start+1,b+j,b+i,a+i,b+i,a+j,b+i,b+j,a+j);
      }
    }
    function emblem(k,c,x,y,z,r,turn=0){
      if(!near){
        const outline=[];
        for(let i=0;i<10;i++){
          const t=i*PI/5-turn,w=r*(i%2?.49:1.08);
          outline.push({x:w*sin(t),y:w*cos(t)});
        }
        return relief(k,c,x,y,z+.057*r,outline,.118*r);
      }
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
      const lustre=officer?(masculine?0x81645b:0xb17a6b):tint?[0,0xaaa2bb,0xffc18c,0xffda99,0xffefbe,0xffabc8,0xadcaff,0xfffaff][tint]:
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
      if(faceCut){
        faceSpan=faceCut.faceSpan;
        collar={...faceCut.collar,weights:faceCut.collar.weights.slice()};
        return yield* drawLocks(joinRing,sweep,spot,lustre,...faceSpan);
      }
      // Both casts use the welded face up close. At street distance,
      // retain the original cross sections for each silhouette.
      partID=1;
      const [chin,angle,jaw,lower,upper,cheek]=[
        [.029,-.205,.078,.143,.192,.224],[.024,-.201,.069,.132,.182,.223],
        [.032,-.193,.087,.154,.201,.233],[.046,-.207,.107,.166,.207,.232]
      ][face];
      // Keep a distinct chin, lip line and nose tip even on a coarse head.
      // The distant attendants use a higher smile and bridge.
      const cut=[[angle+.011,chin,.032,.149],[angle+.022,jaw,.081,.119],
        [face===3?-.161:-.155,lower,.148,.057],
        ...(staff?[[-.11,upper,.191,.015],[-.073,.216,.201,.012]]:
          [[lipLine,(upper+lower)/2,.176,.041],[-.096,upper,.2,.019]]),
        [-.051,cheek,.206,.01],[.016,.232,.21,.008],[.078,.224,.197,.005],
        [.138,.19,.161,0],[.188,.133,.109,0],[.216,.039,.038,0]];
      const rosy=mood===2||mood===3;
      const blush=[0xf18977,0xfc9486,0xff998a,0xe68269,0xd47756,0xbe6f52,0x995043,0x854343][skinI];
      const tipWidth=[.019,.018,.019,.021][face],apex=.098;
      const liftJaw=(y,z)=>.032*smooth((-y-.045)/.108)*smooth((.174-z)/.204);
      const ridge=(x,y)=>staff?.023*spot(x/.017,(y+.051)/.018):
        .024*spot(x/.023,(y+.096)/.016)+.01*spot(x/.019,(y+.051)/.023);
      const cheekStart=P.length;
      const surface=near?studentHead(face).surface:null;
      function skinTone(u,y,z,jawline,paint,i){
        const warmth=spot((u-.124)/.081,(y+.075+.103*(.1-u))/.035);
        const nose=spot(u/.028,(y+apex)/.016),orbit=spot((u-.096)/.063,(y+.006)/.021);
        const light=smooth((z-.038)/.093);
        const shade=.114*smooth((y-.026)/.081)+.238*orbit
          +.12*spot((u-tipWidth*.77)/.007,(y+apex+.011)/.0041)
          +.103*spot((u-.027)/.016,(y+.049)/.039)
          +.123*spot(u/.032,(y-lipLine+.016)/.006)+.056*spot((u-.162)/.051,(y+.122)/.052);
        const glow=.146*spot(u/.012,(y+apex-.003)/.007)+.073*spot(u/.014,(y+.048)/.031)
          +.092*spot((u-.126)/.039,(y+.052)/.012)+.043*spot(u/.039,(y+.162)/.009);
        finish[finish.length-1]=Math.round(255*light*clamp(glow*6.5+.055*spot(u/.037,(y+.036)/.042)));
        const gain=1.01+light*(glow-shade)-.19*jawline-.077*(1-light);
        const orbitTint=(masculine?.039:.192)*orbit;
        paint.mix[i]=light*((masculine?.466:.617)*warmth+.33*nose+orbitTint)+.053*jawline;
        paint.mix[i+1]=light*(.906*warmth+.35*nose+orbitTint)+.053*jawline;
        paint.mix[i+2]=gain;
        paint.shine[i/3]=finish[finish.length-1];
      }
      if(near){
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
          if(officer&&masculine&&z>.124){
            const stubble=smooth((-y-.06)/.101)*smooth((u-.033)/.067)*.083;
            const fold=.079*spot((u-.115)/.049,(y+.062)/.008);
            const shade=1-stubble-fold;
            for(let j=C.length-3;j<C.length;j++)C[j]*=shade;
          }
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
      }else{
        const start=P.length;
        // End inside the crown above the tallest exposed hairline.
        cut.length=9;
        loft(head,skin,far?cut.filter((_,i)=>i!==1&&i!==7):cut,mid?16:10,.986,true,false);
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
      if(near)faceSpan=[cheekStart,cheekEnd];
      yield;
      // Walnut through chestnut for 明眸, with a cooler shadow under the
      // lashes. Keep the same pigments on the smaller street-distance fan.
      const natural=!officer&&features===0,brown=[0x895737,0x985e3b,0xac6e39,0x754835][face];
      const iris=officer?(masculine?0x946944:0xc88348):[brown,0x5ed8c8,0xe882ce,0xea9251][features];
      const twilight=officer?(masculine?0x232339:0x392339):[0x30232c,0x203258,0x4b2c63,0x643044][features];
      const pupil=0x211625,lipsTint=skinI>4?0x854240:0xc36760;
      // Thin ribbons curl around the same surface as the underlying eye.
      function ribbon(k,c,steps,outline){
        for(let i=0;i<=steps;i++){
          const j=P.length/3,t=i*2/steps-1;
          for(const h of [0,1])point(k,...outline(t,h),c);
          if(i)I.push(j-2,j,j+1,j-2,j+1,j-1);
        }
      }
      for(const {s,eye,blink,focus=eye} of limbs){
        if(near)yield;
        partID=1;
        if(mid&&!near)orb(head,skin,s*.225,-.039,.01,.037,.055,.037,.19,.29*s,-.19*s,7,4);
        if(near){
          const earStart=P.length;
          if(bridal||sundress&&!masculine)pendant(s);
          else if(!masculine){
            const x=s*.246;
            orb(head,bronze,x,-.081,.026,.011,.011,.01,0,0,0,6,4);
            orb(head,cream,x,-.08,.032,.008,.009,.007,0,0,0,6,4);
          }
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
          const brow=mood===4||mood===6?.013:mood===5?-.008:features===3?-.002:0;
          const dye=tint===4?0xa97758:tint===7?0x846a74:hairTone,first=P.length/3;
          // Raise the ridge over the outer iris. The tail bends around the
          // temple, while the front tapers into the bridge of the nose.
          const [span,rise,curve,peak,slope,thick]=officer&&masculine?
            [.071,.011,.006,.52,.006,.012]:[
            [.059,.013,.007,.49,.0032,.0041],
            [.059,.017,.01,.38,.0035,.0063],
            [.058,.024,.01,.21,-.0001,.0031],
            [.061,.016,.008,.39,.003,.0081]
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
        if(staff&&!near){
          orb(eye,ink,0,0,0,.03,.015,.012,0,0,0,9,6);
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
          const [arch,cant,power,tilt,rim,irisX,irisY,lashSize]=officer&&masculine?
            [.059,.007,.692,.024,.049,.0286,.056,.021]:[
            [.049,.004,.654,0,.061,.0342,.06,.022],
            [.071,.005,.678,-.068,.053,.0348,.072,.027],
            [.061,-.002,.652,-.124,.067,.035,.068,.023],
            [.069,.003,.65,.039,.052,.034,.072,.023]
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
              glaze(white,0x805974,.042+.18*t*t+.67*smooth((v-.49)/.51));
            }
            if(i)for(let a=j;a<j+4;a++)I.push(a-5,a,a+1,a-5,a+1,a-4);
          }
          // Dark limbus, cool upper iris and a warm inner crescent. Only
          // the coloured disk and its reflections move when posing.
          const start=P.length/3,count=officer?24:32;
          const centre=officer&&masculine?.01:classic?.002:.012;
          point(focus,-.0037*s,centre,.0109,pupil);
          for(const radius of [.312,.366,.436,.545,.698,.82,.929,1]){
            const first=P.length/3;
            for(let j=0;j<count;j++){
              const a=TAU*j/count,u=cos(a),v=sin(a);
              const x=(features===1?.0316:irisX)*radius*u-.0037*s;
              const y=clamp(centre+irisY*radius*v,lower(x/.052)+.001,upper(x/.052)-.002);
              const arc=classic?smooth(-.048-1.26*v):smooth(.218-.973*v);
              const grain=.125*cos(11*a+radius*2.7)+.078*sin(7*a+.42);
              const flare=spot((u+.39*s)/.49,(v+.86)/.4),gleam=smooth((-v-.57)/.43);
              point(focus,x,y,depth(x,y)+.0015+.0012*(1-radius),pupil);
              if(radius<.35||radius===1)glaze(pupil,twilight,.26+.26*arc,.88+.113*arc);
              else if(radius===.698&&v<-.41){
                // A muted amber crescent between the radial fibres. The
                // white key reflection below should remain the brightest spot.
                if(natural)glaze(iris,0xe8b078,.032+.165*flare+.052*gleam+.24*grain,.84+.079*gleam);
                else glaze(iris,0xffe8cb,.033+.429*flare+.051*gleam+.17*grain,.932+.151*gleam);
              }else{
                const band=radius<.4?.128:radius<.5?.323:radius<.6?.59:radius<.9?.763:.12;
                const strength=(.051+arc*(1.19+grain)+.268*flare+grain*.18)*band;
                glaze(twilight,iris,clamp(strength),.673+.446*arc+.31*grain);
              }
            }
            if(first===start+1)for(let j=0;j<count;j++)I.push(start,first+j,first+(j+1)%count);
            else for(let j=0;j<count;j++){
              const a=first-count+j,b=first-count+(j+1)%count;
              I.push(a,a+count,b,b,a+count,b+count);
            }
          }
          // A convex, opaque reflection follows the cornea. Its back
          // is embedded in the iris, so only draw the visible cap.
          const gleam=masculine?1.078:.984;
          function glimmer(x,y,w,h,tone,steps,slant=0){
            const first=P.length/3,z=depth(x,y)+.0047;
            point(focus,x,y,z,tone);
            for(let i=0;i<steps;i++){
              const t=TAU*i/steps,u=w*cos(t),v=h*sin(t);
              point(focus,x+u+slant*v,y+v,z-.00093,tone);
              I.push(first,first+1+i,first+1+(i+1)%steps);
            }
          }
          if(features===2){
            const first=P.length/3;
            point(focus,-.01,.033,.012,cream);
            for(let j=0;j<8;j++){
              const a=j*PI/4,r=j%2?.0029:.009;
              point(focus,-.01+r*cos(a),.033+2.21*gleam*r*sin(a),.0114,cream);
              I.push(first,first+1+j,first+1+(j+1)%8);
            }
          }else if(natural)glimmer(-.016,.019,.0064,.0113*gleam,white,14,.132);
          else glimmer(-.0174,.017,.0084,.0147*gleam,white,14,.132);
          if(classic){
            // A small cool reflection opposite the key light. Keep
            // the long lower crescent only on the rounder eye shape.
            glimmer(.014,-.0216,.0036,.006*gleam,0xfff5e8,8);
            glimmer(-.003,.028,.00225,.0039*gleam,0xf3eefe,6);
          }
          if(!classic){
            glimmer(.011,-.018,.0031,.0058*gleam,0xffead9,8);
            ribbon(focus,0xfff4df,7,(u,h)=>{
              const x=.009*u-.0055*s,y=-.026+.005*u*u+h*.0034*(1-u*u);
              return [x,y,depth(x,y)+.0026];
            });
            glimmer(-.013,-.025,.0021,.0036*gleam,0xfff0d5,6);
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
          const steps=mid?8:6,wide=features===1?.03:.034;
          const arch=t=>.006+(features===1?.058:.069)*(1-t*t);
          for(let i=0;i<=steps;i++){
            const j=P.length/3,t=2*i/steps-1,x=.053*t,d=1-t*t;
            const z=.008-.007*t*t,y=arch(t);
            point(eye,x,.006-.052*d,z,0xfff6ef);
            point(eye,x,y,z,0xc0a7b7);
            point(eye,x+.005*s*t*t,y+.016*(.7+.3*t*s),z,pupil);
            if(i)for(let a=j;a<=j+1;a++)I.push(a-3,a,a+1,a-3,a+1,a-2);
          }
          const centre=P.length/3,n=mid?10:8;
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
          ribbon(blink,ink,mid?4:2,(t,h)=>[t*.047,.011-.018*t*t+.011*h,.009-.006*t*t]);
          ribbon(head,hairTone,4,(t,h)=>{
            const x=s*.093+.055*t,y=(masculine?.018:.034)-.013*t*t+.004*t*s+.009*h*(1-.79*t*t);
            return [x,y,.221-2.11*x*x];
          });
        }
      }
      partID=1;
      const lips=skinI===7?0xad6059:skinI>4?0x954958:masculine?0xcd8a77:0xe68078;
      if(staff&&!near)arc(mouth,0x7e4037,[-.046,.006,.003],[0,-.008,.007],[.046,.006,.003],.004);
      else if(near){
        // Set the corners back against the cheek. The upper lip turns
        // under the cupid's bow, with a lighter roll on the lower lip.
        const laugh=mood===1,surprise=mood===6,open=laugh||surprise;
        const width=surprise?.023:laugh?.055:mood===5?.036:officer&&masculine?.05:[.045,.043,.04,.046][face];
        const rise=officer?.007:mood===4?-.011:mood===5?-.001:surprise?0:laugh?.012:mood===7?.002:[.009,.01,.0086,.0077][face];
        const smile=t=>rise*t*t+(surprise?.012*sqrt(1-t*t):mood===7?.004*cos(TAU*t):mood===2?.003*t:
          -.0015*(1-t*t)+(face===3?.0015*t:face===1?.0007*sin(PI*t):0));
        const dip=t=>open?(laugh?.023*(1-t*t):.032*sqrt(1-t*t)):(officer?.009:.0029)*(1-t*t);
        const bow=t=>.0049+.0021*spot((abs(t)-.29)/.23,0)-.00186*spot(t/.18,0);
        const lipFullness=officer&&masculine?.416:[.408,1.024,.706,.495][face];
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
              const gloss=(top?.033:.372)*sin(PI*v)*k*k;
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
      else ribbon(mouth,0xa24a5b,mid?6:4,(t,h)=>[.045*t,.008*t*t-.004+.0052*h*(1-.53*t*t),.004-.007*t*t]);
      if(officer&&masculine){
        // The clipped chevron follows the face, with a darker root
        // and a broken edge along the lower third.
        for(const side of [-1,1]){
          const dye=0x4b3333;
          for(let i=0;i<=20;i++){
            const j=P.length/3,t=(side===1?i:20-i)/20;
            const u=.003+.069*t,k=sin(PI*t)**.54;
            for(let h=0;h<=3;h++){
              const v=h/3,x=side*(u+.0035*k*(1-v));
              const y=-.119-.006*t**2+.0025*k+(v-.446)*.01*k+.0009*cos(5.8*i+v)*k;
              point(head,x,y,surface(x,y)+.0016+.0013*k*sin(PI*v),dye);
              glaze(dye,skin,.051+.11*cos(4.2*i)+.31*v**3+.16*(1-k),.904);
            }
            if(i)for(let a=j;a<j+3;a++)I.push(a-4,a,a+1,a-4,a+1,a-3);
          }
        }
      }
      if(name==='mask')return;
      // Collar fitting appends weights and the hairline shades the
      // forehead in place. Keep a pristine copy before either operation.
      if(key>=0)portrait={key,P:P.slice(),C:C.slice(),K:K.slice(),I:I.slice(K.length),
        D:D.slice(),finish:finish.slice(),faceSpan,collar:{...collar,weights:collar.weights.slice()}};
      yield;
      yield* drawLocks(joinRing,sweep,spot,lustre,cheekStart,cheekEnd);
    }
    function* drawLocks(joinRing,sweep,spot,lustre,cheekStart,cheekEnd){
      if(imported){
        partID=3;
        const locks=studentMesh(2+Number(masculine)),{p,tri,tails:tailStart}=locks,start=P.length/3;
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
        crownSpan={start:3*start,end:3*(start+min(tailStart,p.length/5)),offset:I.length-tri.length,locks};
        fringeShadow(start,cheekStart,cheekEnd);
        return;
      }
      partID=3;
      // A single hairline runs past the temples and ears to the nape.
      // Curl the part into a small, off-centre whorl. Folding the strand
      // coordinate back on itself keeps the fine grain within one byte.
      const count=near?48:mid?16:10,rows=near?10:mid?7:5;
      const hairline=P.length/3+count;
      const crop=!staff&&style===0&&masculine,swept=crop&&face===3;
      const crown=near,partX=swept?-.076:crop?-.021:long?.053:bun?.023:cap?0:.068;
      // Retain the silhouette of the fine, swept tips on the simplified
      // crown when dropping the individual locks in the distance.
      const crest=!near&&crop&&!graduate?.019:0;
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
              const ends=(officer?.003:.008)*back*sin(14*a+.89*sin(5*a))-.004*cos(9*a-.5);
              const edge=-.08-(officer?.037:crop?.052:bun?.035:.041)*back+ends+.002*flow;
              const depth=.218-.117*back*back;
              const w=j===0?.15-.128*back:j===1?depth-.054*back:.222-.065*back;
              const h=j===0?edge+.023:j===1?edge:edge*.745;
              point(head,fold*lerp(x*pad,w*u,fade),lerp(y,h,fade),fold*lerp(z*pad,w*v-.012,fade),hairTone);
            }else point(head,x*pad*fold,y,z*pad*fold,hairTone);
            finish[finish.length-1]=comb(a,t);
            const gleam=exp(-(((y-(officer?.036:.14)+.014*depth)/.031)**2));
            glaze(hairTone,lustre,(.033+.045*max(0,flow))*gleam,.73+.17*smooth(t*2.2)+.14*depth);
          }else{
            const flow=cos(12*a+(bun?-2.8:2.3)*t+.68*sin(4*a));
            const streak=smooth((flow+.28)/1.28);
            const r=belt*cos(angle)*(1+(.017+.023*rear)*flow);
            const x=.256*u*r,y=.027+(cap?.201:.232)*sin(angle),z=-.017+.247*v*r-(bun?.046:0)*t*t;
            point(head,x,y+crest*smooth(t),z,hairTone);
            if(mid)glaze(hairTone,lustre,(.011+.086*streak)*sin(PI*t)**4,.75+.19*smooth(t*2.2)+.109*flow);
          }
        }
        if(j)joinRing(first,count);
      }
      point(head,crown?partX:0,cap?.228:.259+crest,crown?(bun?-.08:-.026):bun?-.063:-.017,hairTone);
      joinRing(P.length/3-1,count,false,true);
      // Comb the fringe across the forehead from an off-centre part.
      // Each section broadens above the brow then peels into finer ends.
      function tress(k,A,B,C,Z,w,d,axis,detail=false){
        if(detail&&!near)return;
        const curve=new T.CubicBezierCurve3(V(...A),V(...B),V(...C),V(...Z));
        const up=axis?V(...axis):V(),p=V(),q=V(),tan=V(),u=V(),v=V();
        const steps=near?(detail?9:14)-(crop?1:0):mid?5:3,sides=near?(detail?5:7):4;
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
              const band=q.y-(officer?.062:.127)+.39*q.x*q.x-.012*x;
              const sheen=exp(-((band/.024)**2))+.26*exp(-(((band-.055)/.01)**2));
              const tip=smooth((t-.61)/.39);
              const glint=max(y,0)*(.02+(officer?.073:.118)*sheen+.091*tip);
              glaze(hairTone,lustre,glint,.68+.31*y+.22*x*y-.12*t);
            }else if(mid){
              const gleam=max(y,0)*(.017+.063*spot((q.y-.128)/.033,0));
              glaze(hairTone,lustre,gleam,.87+.148*y-.055*t);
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
        if(officer){
          // Tuck a dark underlayer from the temple down behind the ear.
          tress(head,[s*.158,.113,.092],[s*.213,.071,.133],
            [s*.206,-.02,.088],[s*.19,-.05,.066],.047,.032,[s,0,.51],true);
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
      }else if(officer){
        if(!masculine){
          // A low twist. Spiral the bands of hair into the centre of the
          // knot. Both the grain and the light follow the same winding.
          const rings=[[-.141,.42],[-.179,.78],[-.211,.967],[-.241,1],
            [-.27,.964],[-.295,.786],[-.314,.541],[-.319,.316],[-.311,.145]];
          const count=36;
          for(let j=0;j<rings.length;j++){
            const [z,r]=rings[j],start=P.length/3;
            for(let i=0;i<count;i++){
              const a=i*TAU/count,t=j/8,wave=cos(7*a+.39*sin(3*a));
              const q=a-1.55*t,k=r*(1+.054*wave);
              point(head,.111*k*sin(q),-.017+.095*k*cos(q),z-.005*wave*r,hairTone);
              finish[finish.length-1]=Math.round(125+117*sin(7*a));
              glaze(hairTone,lustre,.072*max(0,wave)*sin(PI*t)**.9,.59+.28*wave+.18*r);
            }
            if(j)joinRing(start,count);
          }
          point(head,0,-.017,-.307,hairTone);
          joinRing(P.length/3-1,count,false,true);
        }
        if(!masculine)for(const s of [-1,1]){
          tress(head,[s*.031,.134,.173],[s*.094,.093,.235],[s*.165,.077,.166],
            [s*.191,.035,.089],.026,.013,[s*.52,.13,1],true);
        }
        const sign=masculine?1:-1;
        tress(head,[sign*.096,.142,.13],[sign*.027,.127,.224],[-sign*.111,.073,.218],
          [-sign*.198,.022,.082],.05,.025,[-sign*.4,.12,1]);
        tress(head,[sign*.058,.12,.162],[sign*.049,.106,.235],[-sign*.036,.063,.24],
          [-sign*.128,.039,.175],.02,.011,[0,.1,1],true);
        if(!masculine){
          tress(head,[-.08,.112,.178],[-.046,.069,.246],[.017,.046,.238],
            [.076,.031,.202],.012,.009,[0,.1,1],true);
          tress(head,[.116,.121,.122],[.18,.073,.168],[.219,.006,.119],
            [.187,-.092,.095],.018,.012,[.76,.03,.66],true);
        }
        tress(head,[sign*.066,.137,.132],[sign*.109,.09,.218],[sign*.187,.061,.159],
          [sign*.204,-.004,.089],.029,.015,[sign*.48,.15,1]);
      }else if(!staff){
        if(near){
          tress(head,[-.087,.108,.161],[-.164,.108,.197],[-.211,.05,.128],
            [-.216,-.012,.073],.028,.02,[-.68,.06,.74]);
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
          // Follow the rounded front panel all the way up the star.
          const start=P.length;
          emblem(head,letters,0,.169,0,.042,.13);
          for(let j=start;j<P.length;j+=3){
            const x=abs(P[j]),y=P[j+1];
            let i=1;
            while(i<panels.length-1&&panels[i][0]<y)i++;
            const lo=panels[i-1],hi=panels[i],t=(y-lo[0])/(hi[0]-lo[0]);
            P[j+2]+=lerp(lo[2],hi[2],t)+.003-(near?.107:.231)*x;
          }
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
        {
          // Pin the first pleats to the comb. Below the crown the cloth
          // shares the moving hair frame so the waves travel together.
          // Far coats share one template across hairstyles.
          const root=far?.03:bun?.039:.012,depth=far||long?.016:0;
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
          const steps=near?42:mid?14:6,columns=steps+1;
          const levels=near?null:mid?[0,2,3,4,7,10,13]:[0,3,4,13];
          const rows=levels?levels.length:silk.length;
          for(let side=0;side<2;side++)for(let row=0;row<rows;row++){
            const j=levels?levels[row]:row;
            const [y,w,d,edge,lift]=silk[j],k=j<4?head:hair;
            const open=smooth((.18-y)/.7),lace=smooth((-y-.57)/.16);
            for(let i=0;i<=steps;i++){
              const u=i*2/steps-1,angle=1.18*u,x=sin(angle)/.925;
              const sweep=(1-cos(angle))/.619;
              const wave=cos((mid?7:3)*PI*u+.27*sin(4*PI*u)*open);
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
          if(near){
            const z=-.231-root;
            bar(head,bronze,[0,.176,z+.047],[0,.187,z-.003],.011,6);
            for(const s of [-1,1]){
              arc(head,bronze,[0,.184,z],[s*.077,.211,z-.004],[s*.11,.147,z+.017],.005,7,5);
              stamp(head,bead,s*.086,.174,z+.006,.012,.013,.012,frost);
            }
            blossom([0,.189,z],PI,.623,.17,.059);
          }else if(mid)for(const s of [-1,1])
            arc(head,bronze,[.219*s,.113,.095],[.153*s,.19,.238],[0,.192,.222],.008);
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
    function sling(x,front,back,rise){
      // A flat webbing strip wraps the shoulder. Its diagonal edges
      // turn horizontal on top before crossing the back of the coat.
      const path=[
        [x,.087,.046,0],[-.143,.136,.109+front,.012],[-.071,.213,.149+front,.014],
        [.015,.302,.151+front,.014],[.094,.389,.135+front,.012],
        [.135,.436+rise,.082+rise,.006],[.137,.459+rise,0,.004],
        [.129,.426+rise,-.103-back,.007],[.083,.362,-.142-back,.013],
        [-.014,.268,-.157-back,.014],[-.12,.16,-.158-back,.012],[x,.08,-.157,0]
      ];
      for(let j=0;j<path.length;j++){
        const [u,y,z,dy]=path[j],i=P.length/3;
        point(trunk,u-.016,y+dy,z,0x955737);
        point(trunk,u+.016,y-dy,z,0x955737);
        if(j)I.push(i-2,i-1,i,i-1,i+1,i);
      }
    }
    // The cloth badge and piping lie on the actual canvas. Use the same
    // letter pattern as the campus jersey, at the size of a woven label.
    function packTrim(first,rows,w,depth,seam,pocket){
      const surface=panelDepth(first,16,rows,-1),start=P.length;
      const cloth=(x,y)=>surface(x,y)+.0037;
      for(let i=first/3;i<K.length;i++){
        const x=abs(P[3*i])/w,y=P[3*i+1];
        finish[2*i+1]=Math.round(105*smooth((.098-y)/.098)+67*smooth((x-.61)/.29)
          +92*smooth((.235-y)/.056)*smooth((.88-x)/.31));
      }
      for(const s of [-1,1]){
        const edge=[[.12,.88],[.2,.87],[.295,.82],[.346+depth*.4,.69],
          [.367+depth*.46,.54],[.379+depth*.5,.39],[.384+depth*.5,.24]]
          .map(([y,t])=>[s*t*w,y]);
        binding(seam,edge,.005,cloth);
        binding(pocket,edge.map(([x,y])=>[x-s*.008,y-.006]),.00145,cloth);
      }
      const rim=[];
      for(const [j,[y,w]] of [[.249,.058],[.255,.07],[.301,.07],[.307,.058]].entries()){
        rim.unshift([-w,y]);rim.push([w,y]);
        for(let i=-2;i<=2;i++){
          const x=w*i*.5,k=K.length;
          point(trunk,x,y,cloth(x,y),cream);
          if(j&&i>-2)I.push(k-6,k-5,k,k-6,k,k-1);
        }
      }
      // Split the long seams at the same folds as the label itself.
      rim.splice(4,0,[-.029,.249],[0,.249],[.029,.249]);
      rim.push([.029,.307],[0,.307],[-.029,.307]);
      binding(0xd4a979,rim,.0021,(x,y)=>surface(x,y)+.0054,true);
      varsity(.26,.569,(x,y)=>surface(x,y)+.007);
      for(let j=start;j<P.length;j+=3){P[j]*=-1;P[j+2]*=-1}
    }
    // A miniature of Rainbow Bridge on the zip pocket. Project the thread
    // onto the pocket's own shell, then turn the pattern to face the back.
    function lakePocket(first,seam){
      const surface=panelDepth(first,12,5,-1),start=P.length;
      const ink=(x,y)=>surface(x,y)+.003;
      const zip=[[-.098,.157],[-.078,.162],[-.046,.166],[0,.168],[.046,.166],[.078,.162],[.098,.157]];
      binding(seam,zip,.0055,ink);
      binding(0xbbb9ab,zip,.0014,(x,y)=>surface(x,y)+.0052);
      const span=[];
      for(let i=-5;i<=5;i++)span.push([-.023+.007*i,.095+.039*(1-i*i/25)]);
      for(const i of [2,4,6,8]){
        const [x,y]=span[i];
        binding(cream,[[x,.102],[x,y]],.0012,ink);
      }
      binding(0xfe9072,span,.0036,(x,y)=>surface(x,y)+.0047);
      binding(cream,[[-.092,.101],[-.056,.102],[0,.102],[.043,.101]],.0025,
        (x,y)=>surface(x,y)+.0065);
      binding(0xb6dce4,[[-.084,.085],[-.036,.084],[.019,.085]],.002,ink);
      binding(cream,[[-.041,.074],[.007,.074]],.0015,ink);
      binding(cream,[[.008,.139],[.016,.136],[.021,.131],[.026,.138],[.035,.142]],.002,ink);
      bar(trunk,bronze,[-.076,.13,ink(-.076,.13)-.004],[-.076,.13,ink(-.076,.13)+.001],.01,12);
      // Record the centre of the slider before grading. The same point
      // sets the pivot after the torso has been fitted to the wearer.
      zipPin=P.length;
      const x=.078,y=.162,front=surface(x,y),k=K.length;
      point(trunk,x,y,front+.012,bronze);
      for(let i=0;i<8;i++){
        const t=TAU*i/8;
        point(trunk,x+.008*cos(t),y+.008*sin(t),front+.001,i<4?cream:0x99522f);
        I.push(k,k+1+i,k+1+(i+1)%8);
      }
      for(let j=start;j<P.length;j+=3){P[j]*=-1;P[j+2]*=-1}
      // A split, scalloped ginkgo leaf and its curved brass stem hang
      // from the slider. Fold the two lobes towards the central vein.
      arc(leaf,bronze,zero,[.004,-.008,-.002],[0,-.019,-.001],.002,4,5);
      const rim=[[0,.018],[.024,.001],[.022,-.006],[.017,-.011],[.014,-.012],
        [.012,-.015],[.005,-.017],[.002,-.015],[0,-.009],[-.004,-.016],
        [-.01,-.017],[-.016,-.013],[-.017,-.01],[-.023,-.007],[-.025,0]];
      const a=K.length;
      relief(leaf,0xf6ab35,0,-.036,-.001,rim.map(([x,y])=>({x,y})),.003);
      for(let i=a+2;i<K.length;i++){
        const j=3*i,u=abs(P[j])/.025;
        P[j+2]-=.002*u;
        glaze(0xc56d24,0xffea83,.26+.62*u+.11*((i-a)%rim.length%2));
      }
      for(const [x,y] of [rim[2],rim[5],rim[10],rim[13]]){
        const k=K.length;
        point(leaf,0,-.021,-.003,0xd98121);
        point(leaf,.89*x+.0007,y-.034,-.0048,0xffeca4);
        point(leaf,.89*x-.0007,y-.034,-.0048,0xffd466);
        I.push(k,k+1,k+2);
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
        const x=-.194-edge,first=P.length;
        // The satchel rests against the back of the hip. Turn its front
        // corner in under the elbow, carrying the clasp and the lower
        // sling with it, without rotating the strap across the chest.
        function settleBag(){
          for(let j=first;j<P.length;j+=3){
            const z=P[j+2]+.066,dx=P[j]-x,t=smooth((.212-P[j+1])/.094);
            P[j]+=(.163*z-.0134*dx)*t;
            P[j+1]+=.067*z*t;
            P[j+2]-=(.044+.163*dx+.0134*z)*t;
          }
        }
        if(reduced){
          cushion(trunk,leather,x,.015,-.066,.116,.213,.236);
          cushion(trunk,canvas,x-.036,.075,-.066,.076,.094,.243);
          sling(x,front,outfit===0||heavy?.06:back,rise);
          settleBag();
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
        settleBag();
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
        const first=P.length;
        const rows=[[-.001-depth*.5,w*.77,d*.79,z],[.019-depth*.5,w,d,z],
          [.16,w,d*1.05,z],[.225,w*.973,d*1.034,z],[.295,w*.962,d,z],[.346+depth*.4,w*.85,d*.924,z],
          [.381+depth*.5,w*.61,d*.75,z],[.39+depth*.5,w*.38,d*.633,z]];
        loft(trunk,fabric,rows,16,.592);
        packTrim(first,rows.length,w,depth,seam,pocket);
        arc(trunk,seam,[-.053,.38,z],[0,.477+depth,z],[.053,.38,z],.01,6,5);
      }else cushion(trunk,fabric,0,.194,-.166-more-depth,.304+depth,.39+depth,.155+depth);
      if(!mid)return;
      const back=-.24-more-depth*1.5;
      const panel=P.length;
      loft(trunk,pocket,[[.042,.093,.016,back],[.055,.118,.031,back],[.098,.123,.034,back],
        [.18,.119,.032,back],[.208,.096,.022,back]],near?12:8,.47);
      if(near){
        // Deepen the turned-under perimeter, leaving the canvas face soft.
        for(let i=panel/3;i<K.length;i++){
          const y=P[3*i+1],edge=abs(P[3*i])/.115;
          finish[2*i+1]=Math.round(79*edge*edge+99*smooth((.082-y)/.04)+41*smooth((y-.18)/.028));
        }
        lakePocket(panel,seam);
      }else{
        cushion(trunk,cream,0,.28,back-.006,.139,.061,.023);
        if(!reduced)cushion(trunk,cloth,0,.28,back-.019,.089,.019,.008);
        bar(trunk,bronze,[-.083,.164,back-.032],[-.074,.122,back-.043],.007);
      }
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
          const side=heavy?.196:.174;
          const anchor=near?[
            [.032,.012,.028,-.162-more,s*(.123+depth*.5)],
            [.05,.014,.033,-.12-more,s*(side-.023)],
            [.069,.014,.036,-.071-more*.6,s*(side-.005)]
          ]:[];
          loft(trunk,fabric,[
            ...anchor,[.097,.014,.035,.002,s*side],
            [.153,.017,.022,.084+more,s*(heavy?.18:.158)],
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
          if(near){
            cushion(trunk,0xceb883,s*.166,.113,-.2-more,.073,.157,.098);
            bar(trunk,0xbab89f,[s*.163,.17,-.201-more],[s*.163,.266,-.201-more],.031,9);
            bar(trunk,navy,[s*.163,.254,-.201-more],[s*.163,.277,-.201-more],.026,9);
          }else{
            // Bottle and canvas holster share a single profile.
            const z=-.2-more,x=s*.166;
            loft(trunk,0xceb883,[[.035,.032,.042,z,x],[.177,.036,.049,z,x],
              [.19,.031,.032,z,x,0xbab89f],[.254,.031,.032,z,x,0xbab89f],[.277,.026,.026,z,x,navy]],5);
          }
        }
      }
      if(trail){
        bar(trunk,0xcb9160,[-.169,.019,back],[.169,.019,back],.054,12);
        for(const x of [-.1,.1])bar(trunk,0x695850,[x-.014,.019,back],[x+.014,.019,back],.057,12);
      }
    }
    // Flat, wide strokes bend at the centre of the chest. They read
    // even on the first frame, before the embroidered version loads.
    function band(tone,xy,rise=0,z=.146){
      for(let i=0;i<xy.length;i+=2){
        const x=xy[i],y=xy[i+1],k=P.length/3;
        point(trunk,x,y+rise,z-(far?.299:reduced?.228:.162)*abs(x),tone);
        if(i>=4){
          const dx=xy[i-2]-xy[i-4],dy=xy[i-1]-xy[i-3];
          if(dx*(y-xy[i-3])>dy*(x-xy[i-4]))I.push(k-2,k-1,k);
          else I.push(k-1,k-2,k);
        }
      }
    }
    function kitLetters(tone,y,z=.146){
      band(tone,[-.088,0,-.073,.015,-.088,.075,-.073,.06,-.052,.075,-.058,.06,
        -.037,.06,-.052,.054,-.037,.015,-.052,.021,-.052,0,-.058,.015,-.088,0,-.073,.015],y,z);
      band(tone,[-.011,.075,-.026,.075,-.011,.015,-.026,0,0,.015,0,0,.01,.015,.025,0,.01,.075,.025,.075],y,z+.002);
      band(tone,[.035,.06,.035,.075,.089,.06,.089,.075],y,z);
      band(tone,[.054,0,.07,0,.054,.06,.07,.06],y,z);
    }
    function kitBib(){
      // Split the bib at the waist tuck, so it cannot cover the 49.
      for(const [a,b] of [[.099,.153],[.153,.217]])
        band(cream,[-.09,a,-.09,b,0,a,0,b,.09,a,.09,b]);
      band(navy,[-.04,.119,-.024,.119,-.04,.197,-.024,.197],0,.155);
      band(navy,[-.039,.197,-.043,.177,-.074,.151,-.051,.163,-.01,.151,-.01,.163],0,.155);
      band(navy,[.009,.197,.025,.182,.009,.145,.025,.16,.067,.145,.051,.16,
        .067,.197,.051,.182,.009,.197,.025,.182],0,.155);
      band(navy,[.051,.119,.067,.119,.051,.145,.067,.145],0,.155);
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
      const height=officer?patrol.height:outfit===2?.599:.59,n=mesh.rim.length;
      const width=officer?patrol.x[style&1]:headWidth[face],scaleY=officer?patrol.y:.476*headHeight[face];
      const bottom=P.length/3;
      for(let i=0;i<count;i++){
        const j=(first+i)*3;
        point(neckRoot,P[j]/width,(P[j+1]-height)/scaleY,
          (P[j+2]-(officer?patrol.depth:headDepth))/(officer?patrol.z:.456),skin);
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
          const front=cos(i*TAU/n),shade=(1-t)*(.63+.21*front);
          glaze(skin,skinShadow,shade+.082*(1-front),.67+.33*t);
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
        loft(trunk,skin,[[.422,.079,.064],[.581,.04,.045,.007]],6,.89,false,true);
        return;
      }
      // Fan the neck out over the shoulders. The front descends to the
      // sternum, while the nape rises behind the jaw. The wedding dress
      // shows the collarbones so it shares this surface with the neck.
      const clavicle=bridal&&!far;
      const opening=officer?[.499,masculine?.066:.058,.061,.001,.045]:varsityTop?[.483,.072,.067,0,.044]:outfit===0?[.483,.06,.057,-.001,.04]:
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
      const flare=bridal?.37:.266;
      const folds=near?(bridal?16:14):mid?4:3,step=near?6:4,count=folds*step;
      const shade=bridal?0xebd2c2:0x181f30,light=bridal?0xfffdf6:0x2b334a;
      const border=bridal?0xe1b269:0x665267;
      const rows=near?[
        [-.477,flare-.005,.218,trim],[-.473,flare,.228,trim],
        [-.47,flare+.002,.231,border],[-.466,flare+.002,.231,border],
        [-.463,flare,.23,trim],[-.458,flare-.001,.23,light],
        [-.446,flare-.004,.229,light],[-.444,flare-.005,.229,border],
        [-.441,flare-.006,.228,trim],[-.435,flare-.007,.228],
        [-.39,flare*.957,.221],[-.337,bridal?.333:.246,.21],[-.287,bridal?.31:.239,.20],
        [-.24,bridal?.287:.232,.19],[-.209,bridal?.272:.227,.183],
        [-.175,bridal?.254:.221,.176],[-.14,bridal?.236:.214,.169],
        [-.105,bridal?.218:.205,.161],[-.074,bridal?.202:.195,.154],
        [-.044,bridal?.188:.185,.147],[-.014,bridal?.177:.18,.141],
        [.027,bridal?.162:.174,bridal?.131:.14],[.066,bridal?.15:.164,bridal?.124:.132]
      ]:[
        [-.475,flare,.228,trim],[-.456,flare,.23,trim],[-.438,flare,.227],
        [-.275,flare*.812,.195],[-.104,.217,.166],[.044,.157,.121]
      ];
      // Fasten the top edge to the bodice so the moving skirt never
      // emerges through the sash. Only the free length follows the knees.
      const centre=K.length;
      point(hem,0,-.26,0,shade);
      // The lining turns up inside the skirt. A solid disc across the
      // opening would show a sharp diagonal under the back pleats.
      if(near)for(let i=0;i<count;i++){
        const a=i*TAU/count;
        point(hem,.68*flare*sin(a),-.348,.147*cos(a),shade);
        I.push(centre,centre+1+(i+1)%count,centre+1+i);
      }
      for(let row=-1;row<rows.length;row++){
        const [y,w,d,edge]=rows[max(0,row)];
        const start=K.length,fall=smooth((.033-y)/.438);
        for(let i=0;i<count;i++){
          const u=i%step,a=i*TAU/count;
          const fold=fall*cos(a*folds);
          const tone=edge||(u===step/2?shade:u===0?light:base);
          const anchored=near&&row>=rows.length-2;
          const scallop=near&&bridal?smooth((-.407-y)/.05)*.007*fold:0;
          point(anchored?trunk:hem,(w+.012*fold)*sin(a),y-scallop,(d+.013*fold)*cos(a),tone);
          if(near)finish[2*(start+i)+1]=Math.round(38*fall*(1-cos(a*folds))+42*smooth((y+.055)/.103));
          const j=start+i,k=start+(i+1)%count;
          if(row<0&&!near)I.push(centre,k,j);
          else if(row!==0)I.push(j-count,k-count,j,k-count,k,j);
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
    // Fit lettering, pocket edges and pins to the actual cloth triangles.
    // Bucket one panel by height just once when the garment is cut. The
    // query returns depth in sewing coordinates, before the final darts.
    function panelDepth(first,count,rows,side=1){
      const cuts=[];
      function triangle(p,q,r){
        const u=P[q]-P[p],v=P[q+1]-P[p+1],w=P[r]-P[p],h=P[r+1]-P[p+1];
        const det=u*h-v*w;
        if(det*side<1e-8)return;
        const a=min(P[p+1],P[q+1],P[r+1]),b=max(P[p+1],P[q+1],P[r+1]);
        const tri=[p,q,r,h/det,-w/det,-v/det,u/det];
        for(let i=Math.floor(40*a);i<=Math.floor(40*b);i++)(cuts[i]??=[]).push(tri);
      }
      for(let j=1;j<rows;j++)for(let i=-count/4;i<count/4;i++){
        const col=(count+i+(side<0?count/2:0))%count;
        const a=first+3*((j-1)*count+col),b=col===count-1?a+3-3*count:a+3;
        triangle(a,b,a+3*count);
        triangle(b,b+3*count,a+3*count);
      }
      return (x,y)=>{
        x*=side*shoulderWidth(x,y);
        const band=cuts[Math.floor(40*y)];
        if(band)for(const [p,q,r,u,v,w,h] of band){
          const dx=x-P[p],dy=y-P[p+1],a=dx*u+dy*v,b=dx*w+dy*h;
          if(a>=-1e-5&&b>=-1e-5&&a+b<=1.00001)
            return side*(P[p+2]+a*(P[q+2]-P[p+2])+b*(P[r+2]-P[p+2]))/.89;
        }
        return .137-2.04*x*x;
      };
    }
    let frontPanel,backPanel;
    function backPrint(){
      const start=P.length,ink=(x,y)=>backPanel(x,y)+.004;
      if(outfit===7){
        // Split the long strokes at the spine. The two halves turn on
        // different facets of the back as the shoulders twist.
        for(const path of digits){
          const print=[];
          for(const [u,v] of path){
            const x=u*2.13,y=(v-.17)*2.13+.267,last=print[print.length-1];
            if(last&&(abs(x-last[0])>.032||abs(y-last[1])>.066))
              print.push([(x+last[0])*.5,(y+last[1])*.5]);
            print.push([x,y]);
          }
          binding(letters,print,.0125,ink);
        }
      }else if(outfit===0){
        // A line drawing of the teaching building beneath the hood.
        const lintel=(height,width,r,tone)=>{
          const path=[];
          for(let i=-3;i<=3;i++)path.push([width*i/3,height-.00053*i*i]);
          binding(tone,path,r,ink);
        };
        lintel(.126,.102,.0032,highlight);
        lintel(.114,.072,.002,letters);
        lintel(.168,.089,.0028,highlight);
        lintel(.184,.037,.003,letters);
        for(const s of [-1,1]){
          for(let i=0;i<4;i++){
            const x=s*(.013+.022*i),dip=.57*x*x;
            binding(i===0?letters:highlight,[[x,.132-dip],[x,(i<2?.177:.162)-dip]],.0034,ink);
          }
          binding(letters,[[0,.205],[.018*s,.197],[.048*s,.184]],.0028,ink);
        }
        binding(bronze,[[-.005,.217],[0,.225],[.005,.217],[0,.209]],.0028,ink,true);
      }else if(outfit===1){
        // A small sail and a curved horizon echo the glider on the front.
        binding(letters,[[-.011,.35],[-.048,.35],[-.084,.346]],.0026,ink);
        binding(letters,[[.009,.35],[.048,.35],[.084,.346]],.0026,ink);
        binding(letters,[[-.022,.363],[-.003,.393],[-.003,.363]],.0026,ink,true);
        binding(bronze,[[.007,.363],[.007,.384],[.021,.363]],.0033,ink,true);
        binding(letters,[[-.026,.354],[-.014,.344],[.014,.344],[.026,.354]],.0027,ink);
      }else{
        const clothEdge=outfit===4?0x1a2136:0xd1c4c6;
        for(const s of [-1,1]){
          // Carry the shoulder seams all the way down to the hem.
          const edge=[[.135,.443],[.123,.424],[.109,.393],[.098,.366],[.081,.313],[.074,.264],[.069,.219],
            [.067,.174],[.069,.121],[.074,.064],[.079,.018],[.084,-.027]];
          if(outfit===6)edge.push([.091,-.081],[.093,-.102]);
          else edge.push([.085,-.042]);
          binding(clothEdge,edge.map(([x,y])=>[s*x,y]),.00135,ink);
        }
        if(outfit===6){
          // Short half belt buttoned over the back darts.
          const belt=[[-.08,.136],[-.042,.131],[0,.13],[.042,.131],[.08,.136]];
          binding(clothEdge,belt,.015,ink);
          binding(0xfffdf7,belt,.0125,(x,y)=>backPanel(x,y)+.0056);
          for(const s of [-1,1])orb(trunk,0xacb4c0,s*.065,.135,ink(s*.065,.135)+.0025,.007,.007,.004,0,0,0,8,3);
        }
      }
      for(let j=start;j<P.length;j+=3){P[j]*=-1;P[j+2]*=-1}
    }
    function varsity(y,scale=1,patch){
      const face=patch||(near?(x,h)=>frontPanel(x,h)+.0049:(x,h)=>.144+.044*(h-.225)-1.88*x*x);
      const stroke=(path,loop=false)=>{
        const edge=path.map(([x,h])=>[scale*x,y+scale*(h+.004-1.24*x*x)]);
        if(near&&!patch)binding(stole,edge.map(([x,h])=>[x,h-.0025]),.0085*scale,(x,h)=>face(x,h)-.0027,loop);
        binding(patch?navy:letters,edge,.006*scale,face,loop);
      };
      stroke([[-.082,0],[-.082,.028],[-.082,.054],[-.057,.054],[-.046,.047],[-.041,.039],
        [-.041,.015],[-.046,.007],[-.057,0]],true);
      stroke([[-.019,.059],[-.019,.033],[-.019,.011],[-.008,0],[.008,0],[.019,.011],[.019,.033],[.019,.059]]);
      stroke([[.036,.052],[.061,.052],[.086,.052]]);
      stroke([[.061,.052],[.061,.021],[.061,-.002]]);
    }
    // A two-tone paper glider over the bay. The creases and wake sit on
    // the same cotton as the print, including the gathered side panels.
    function coastPrint(){
      const face=(x,y)=>frontPanel(x,y)+.0038;
      // The mirrored wings meet at a folded keel.
      const folds=[
        [-.086,.313,.313,.313],[-.059,.319,.308,.302],[-.025,.326,.308,.289],
        [.004,.334,.316,.276],[.032,.341,.328,.302],[.057,.347,.339,.326],
        [.087,.354,.354,.354]
      ];
      for(let i=0;i<folds.length;i++){
        const [x,top,spine,base]=folds[i],a=K.length;
        for(const [y,tone] of [[base,letters],[spine,letters],[spine,stole],[top,highlight]])
          point(trunk,x,y,face(x,y),tone);
        if(i)for(const k of [a,a+2])I.push(k-4,k,k-3,k-3,k,k+1);
      }
      binding(letters,folds.map(([x,y])=>[x,y]),.0018,(x,h)=>face(x,h)+.001);
      const trail=[[-.001,.28],[-.027,.269],[-.055,.267],[-.078,.275],[-.089,.285],
        [-.088,.292],[-.079,.296],[-.067,.293],[-.058,.282]];
      binding(letters,trail,.00185,face);
      const disc=(x,y,r,c)=>{
        const n=14,p=K.length;
        point(trunk,x,y,face(x,y)+.001,c);
        for(let i=0;i<n;i++){
          const t=i*TAU/n,u=x+r*cos(t),v=y+r*sin(t);
          point(trunk,u,v,face(u,v),c);
          I.push(p,p+i+1,p+1+(i+1)%n);
        }
      };
      disc(-.039,.358,.022,bronze);
      disc(-.071,.348,.004,letters);
      disc(.066,.294,.005,letters);
      varsity(.211,.685);
      for(const s of [-1,1])binding(letters,[[s*.068,.228],[s*.096,.223]],.0024,face);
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
      const length=rear?.124:.077,height=rear?.047:.033,depth=rear?-.143:.141;
      const rows=[[.05,.37,.009],[.42,.77,.019],[.86,1,.014],[1,.91,.006],
        [.99,.82,-.005],[.68,.64,-.012],[.08,.31,.001]];
      for(let j=0;j<rows.length;j++){
        const [t,width,d]=rows[j];
        for(let i=0;i<5;i++){
          const v=i*.5-1,x=side*t*length*(1-.065*v*v*t);
          const rise=(rear?.074:.066)+t*height*.21;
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
      const side=(count+(k===trunk?2:Math.floor(count/4))*s)%count;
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
    function raceBib(){
      const y=varsityTop?.171:.164,dy=y-.17,w=varsityTop?.082:.093;
      // Sample the cloth across the width of the number and at its fold
      // lines so a turn of the waist can't bury the ink or the pins.
      const rows=[[-.058,.90,cuff],[-.055,.99,navy],[-.052,1,bronze],
        [-.05,1,cream],[-.034,1,cream],[-.006,1,cream],[.02,1,cream],
        [.04,1,cream],[.041,1,navy],[.054,1,navy],[.057,.94,navy]];
      const face=(x,h)=>frontPanel(x,h)+.0058;
      for(let j=0;j<rows.length;j++){
        const [h,k,ink]=rows[j];
        for(let i=-4;i<=4;i++){
          const x=w*k*i/4,p=P.length/3;
          point(trunk,x,y+h,face(x,y+h)-(abs(i)===4?.0017:0),ink);
          if(j&&i>-4)I.push(p-10,p-9,p-1,p-1,p-9,p);
        }
      }
      for(const path of digits)binding(navy,path.map(([x,h])=>[x,h+dy]),.0063,(x,h)=>face(x,h)+.0035);
      for(const s of [-1,1])for(const t of [-1,1]){
        const x=s*(w-.013),h=y+t*.043;
        stamp(trunk,bead,x,h,face(x,h)+.001,.004,.004,.003,bronze);
      }
      for(let i=-1;i<=1;i++)binding(i===0?bronze:cream,[[i*.015-.004,y+.047],[i*.015+.004,y+.047]],
        .0018,(x,h)=>face(x,h)+.002);
    }
    function singlet(knit){
      const rows=[
        [-.022,.052,.044,0,0,navy],[-.013,.124,.069,0,0,navy],
        [.001,.172,.113,0,0,navy],[.004,.178,.122,0,0,cuff],
        [.013,.18,.129,0,0,cuff],[.021,.182,.134],
        ...(near?[[.041,.182,.137,0,0,cloth,0,.001],
          [.062,.176,.136,0,0,cloth,0,-.002],[.074,.175,.137,0,0,cloth,0,.001]]:[]),
        [.101,near?.171:.167,.137],[.158,near?.16:.153,.136],[.225,.158,.138],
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
      if(!near){
        patchFront([[.121,.072,.129,cuff],[.126,.082,.14,cuff],[.13,.083,.141,cream],
          [.167,.083,.142,cream],[.213,.083,.141,cream],[.218,.082,.141,navy],
          [.224,.08,.14,navy],[.226,.077,.129,cuff]],2.29);
        for(const path of digits)binding(navy,path,.0058,x=>.146-2.29*x*x);
        return;
      }
      raceBib();
    }
    // The seven rings around the elbow blend towards the bisector,
    // maintaining one surface all the way from the wrist to the shoulder.
    function bareArm(a){
      const n=12,first=P.length/3;
      const lower=[
        [-.253,.016,.019],[-.245,.022,.026],[-.233,.024,.03],
        [-.221,.024,.031],[-.205,.026,.032,0,a.s*.001],
        [-.18,.029,.035,0,a.s*.001],[-.153,.034,.04,.001,a.s*.002],
        [-.121,.04,.046,.001,a.s*.003],[-.096,.044,.049,.001,a.s*.003]
      ];
      const centre=[
        [-.079,.045,.049,.0005,a.s*.003],[-.044,.044,.048,.0015,a.s*.003],
        [-.017,.041,.043,-.001,a.s*.002],[0,.04,.041,-.004],
        [.017,.039,.041,-.002,-a.s*.001],[.046,.041,.047,.001,-a.s*.002],
        [.077,.046,.051,.002,-a.s*.003]
      ];
      const upper=varsityTop?[
        [-.11,.05,.055,.001,-a.s*.003],[-.089,.052,.057,.001,-a.s*.0008]
      ]:[[-.108,.05,.054,.001,-a.s*.003],[-.075,.052,.059],[-.039,.053,.059],[.026,.04,.04]];
      for(const row of upper)row[0]+=.205;
      loft(a.elbow,skin,[...lower,...centre,...upper],n,.966,true,!varsityTop);
      (wrists??=[]).push([first,3*n,0,0,0,-.245]);
      // The forearm broadens over the radius and narrows at the wrist.
      // Preserve the soft inner crease and the point of the outer elbow.
      for(let i=first;i<P.length/3;i++){
        const j=i*3,y=P[j+1],x=a.s*P[j],z=P[j+2];
        const root=y>0?smooth((y-.117)/.079):0;
        // Keep the wrist broad enough to turn into the heel of the hand.
        // The upper arm fills out above the elbow, tapering into the cuff.
        const wristBand=smooth((-y-.17)/.062),upper=smooth((y-.006)/.072)*smooth((.173-y)/.063);
        const width=(masculine?1:.813+.092*root+.085*smooth((-y-.105)/.115))+.052*upper+.061*wristBand;
        const depth=(masculine?1:.86+.073*root+.038*smooth((-y-.105)/.115))+.039*upper+.024*wristBand;
        const tip=smooth(1-abs(y+.002)/.042)*smooth((-z-.006)/.029);
        const along=smooth(1-abs(y+.06)/.106)*smooth((x+.005)/.044);
        const crease=smooth(1-abs(y-.004+x*.21)/.038)*smooth((z-.007)/.024);
        const ridge=smooth(1-abs(y-.057)/.064)*smooth((z-.003)/.037);
        // The radius catches the light on a diagonal towards the thumb.
        // A narrower plane runs down the outside of the ulna. Blend
        // both into the shared wrist and the long head of the triceps.
        const run=smooth((y+.228)/.13)*smooth((.011-y)/.076);
        const radius=run*smooth((x+.007-.106*y)/.052)*smooth((z+.031)/.055);
        const ulna=run*smooth((x+.005)/.031)*smooth((.001-z)/.042);
        const triceps=smooth((y-.012)/.087)*smooth((.17-y)/.053)*smooth((-z+.016)/.066);
        const size=masculine?1:.57;
        P[j]=P[j]*width+a.s*(.0017*along-.001*ridge+size*(.0023*radius+.0016*triceps));
        P[j+2]=z*depth-.003*tip+.002*along-.002*crease+.0027*ridge+
          size*(.0018*radius-.0014*ulna-.0032*triceps+.0027*ridge);
        const shade=smooth((-x+.024)/.071)*smooth((y+.163)/.296);
        const cuff=varsityTop?0:smooth((y-.031)/.06);
        const bent=smooth(1-abs(y)/.069);
        const wrist=smooth(1-abs(y+.21)/.035);
        const warmth=.207*shade+.271*cuff+.094*bent+.262*crease+.26*tip+.103*wrist;
        const light=1+.039*radius+.024*ulna+.031*ridge-.064*triceps-.052*crease-.048*cuff;
        glaze(skin,skinShadow,warmth,light,j);
        finish[2*i+1]=Math.round(88*radius+53*ridge+36*tip);
      }
      const start=first+lower.length*n;
      const split=start+(centre.length>>1)*n;
      K.fill(a.fore,first,split);K.fill(a.arm,split);
      (flex??=[]).push({start,mid:a.elbow,n});
      if(!varsityTop)return;
      // A slanted section wraps over the acromion on the outside
      // and tucks into the axillary fold on the inside.
      const s=a.s,edge=deltoids.find(r=>r[2]===s);
      // Each ring defines (x,y) at the front, outside and inside,
      // followed by its depth and the three corresponding cap weights.
      const capRows=[
        [0,-.074,.048,-.073,-.043,-.077,.051,4,23,7],
        [.003,-.063,.055,-.054,-.04,-.073,.053,22,71,39],
        [.006,-.051,.057,-.029,-.037,-.069,.056,53,121,80],
        [.008,-.038,.054,-.005,-.033,-.066,.059,98,139,130],
        [.007,-.024,.046,.016,-.031,-.064,.063,151,161,174],
        [.002,-.01,.032,.032,-.027,-.062,.067,205,199,212],
        [-.006,.002,.015,.045,-.025,-.061,.071,255,255,255]
      ];
      // Increase the resolution only over the shoulder so its last
      // ring matches the sixteen stitches around the jersey opening.
      const firstCap=P.length/3,count=16,influence=new Uint8Array(count*capRows.length);
      // Interpolate the shape and the bend together through all three points.
      const through=(u,c,outside,inside)=>c+.5*u*((outside-inside)+u*(outside+inside-2*c));
      let prev=firstCap-n,size=n;
      for(const [x,y,xo,yo,xi,yi,d,w,wo,wi] of capRows){
        const ring=P.length/3;
        for(let i=0;i<count;i++){
          const angle=i*TAU/count,u=s*sin(angle),v=cos(angle);
          const px=through(u,x,xo,xi)*(masculine?1.095:1);
          const py=through(u,y,yo,yi),pz=v*d*(masculine?1.072:1);
          point(a.upper,s*px,.205+py,pz,skin);
          const under=smooth(.4-.79*u),rim=smooth((w-81)/149);
          const cap=smooth((.023-abs(py+.018))/.023)*smooth(.5+.41*u+.38*v);
          glaze(skin,skinShadow,.253*under+.155*rim,1+.054*cap-.064*rim-.093*under);
          finish[finish.length-1]=Math.round(116*cap);
          influence[ring+i-firstCap]=clamp(Math.round(through(u,w,wo,wi)),1,255);
        }
        for(let i=0,j=0;i<size||j<count;){
          const p=prev+i%size,q=ring+j%count;
          const r=(i+1)*count<=(j+1)*size?prev+(++i)%size:ring+(++j)%count;
          I.push(p,r,q);
        }
        prev=ring;size=count;
      }
      edge.push(prev,count,firstCap,influence);
      const rim=i=>edge[1]-count+(4+i*s+count)%count;
      for(let i=0;i<count;i++){
        const p=prev+i,q=prev+(i+1)%count;
        I.push(p,q,rim(i),q,rim(i+1),rim(i));
      }
    }
    // Author each close leg as a single ankle-to-hip mesh in knee space.
    // Carry the bend over seven sections on either side of the patella.
    function bindLeg(a,first,start,n){
      const split=first+(start+(kneeRamp.length>>1))*n;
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
      const s=a.s,high=!sundress&&!varsityTop,y=high?-.241:sundress?-.297:-.313;
      // The sock narrows above the two ankle bones, then folds over
      // itself. The rim lifts at the back instead of forming a flat band.
      const w=high?.038:.032,d=w+.004,white=0xf5faff;
      const tab=[
        [-.394,.034,.037,0,0,0xb9c4d5],[-.365,.035,.039,.001,0,0xd9e4f3],
        [-.35,.033,.038,0,0,white],
        [y-.026,w,d+.001,-.003,0,white],[y-.024,w+.002,d+.003,-.003,0,white],
        [y-.018,w+.002,d+.003,-.003,0,cuff],[y-.011,w+.002,d+.003,-.003,0,cloth],
        [y-.009,w+.002,d+.003,-.003,0,white],[y-.003,w+.002,d+.003,-.003,0,white],
        [y,w,d+.001,-.003,0,white],[y+.0006,w-.002,d-.001,-.003]
      ];
      const ankle=tab.length-1;
      if(!high)tab.push([-.272,.033,.037,-.004],[-.247,.036,.04,-.005,s*.0005]);
      tab.push([-.226,.039,.043,-.007,s*.001],[-.21,.041,.045,-.008,s*.0015]);
      const start=tab.length;
      const leg=tab.concat([
        [-.185,.045,.049,-.009,s*.001],[-.157,.049,.053,-.011,s*.001],
        [-.125,.0515,.056,-.011,s*.0023],[-.094,.0495,.0545,-.008,s*.003],
        [-.062,.0465,.051,-.004,s*.0018],[-.035,.0445,.048,.001,-s*.0002],
        [-.016,.0445,.049,.0032,-s*.001],[0,.046,.049,.006,-s*.002],
        [.016,.047,.05,.006,-s*.002],[.035,.048,.051,.004,-s*.002],
        [.062,.052,.055,.002,-s*.001],[.094,.057,.061,.002],
        [.125,.063,.067,0,s*.001],[.157,.068,.07,-.001,s*.002],
        [.185,.072,.074,-.002,s*.002],[.209,.074,.076,-.003,s*.002],
        [.224,.073,.074,-.003,s*.002],[.241,.066,.068,-.003],[.268,.058,.059,-.005]
      ]);
      const n=16,first=legSurface(a,skin,leg,start,n);
      const bulk=masculine?1.022:.952,broad=masculine?.127:.096;
      for(let j=1;j<leg.length;j++){
        const [h,,,cz,cx=0]=leg[j];
        const calf=smooth((h+.253)/.117)*smooth((-.027-h)/.076);
        const shin=smooth((h+.299)/.092)*smooth((-.014-h)/.068);
        const joint=smooth(1-abs(h-.004)/.055);
        const quad=smooth((h-.022)/.121)*smooth((.262-h)/.051);
        const inner=smooth(1-abs(h-.055)/.057);
        const outer=smooth(1-abs(h+.097)/.105);
        const hollow=smooth(1-abs(h+.011)/.027);
        for(let i=0;i<n;i++){
          const k=first+(j*n+i)*3,u=s*sin(TAU*i/n),v=cos(TAU*i/n);
          const inside=max(0,-u),outside=max(0,u),back=max(0,-v),front=max(0,v);
          if(j<=ankle)P[k+1]-=.003*v*(j<3?.32:1);
          if(j<ankle){
            if(j<3)P[k]+=s*.002*u*(j===1?outside:inside);
            else if(leg[j][5]===white)glaze(white,0xb4c6dd,.34*inside+.19*back,.982+.016*(i%2),k);
            continue;
          }
          // The inner head of the calf sits lower. Between the two heads
          // a shallow groove runs down into the Achilles tendon.
          const medial=inside*back*calf,lateral=outside*back*outer;
          const crest=shin*front**6,cap=joint*front**6;
          const x=P[k]-cx,z=P[k+2]-cz;
          const ridge=(masculine?.005:.004)*cap-.0032*joint*front*u*u;
          const notch=hollow*back**4;
          const achilles=shin*back**5*smooth((-.132-h)/.072);
          // Keep the inner teardrop of the thigh low and the outer
          // sweep high. Trace the shin just off the centre of the leg.
          const tear=inner*inside*front,outerSweep=quad*outside;
          const plane=shin*smooth((front-.69)/.31)*smooth((.46-abs(u-.11))/.42);
          const tendon=.002*shin*back**9;
          const hollowSide=hollow*(.34+.66*abs(u))*front;
          P[k]=cx+x*(bulk+.066*inner*inside+.037*quad*outside+.023*quad*inside+
            broad*medial+.086*lateral-.05*shin*front*inside+.029*outer*outside+
            .037*tear+(masculine?.019:.009)*outerSweep);
          P[k+2]=cz+z*bulk+ridge+.0029*notch-.0017*achilles+.0015*crest+.0016*plane+tendon-.007*medial-.006*lateral+
            .006*quad*front*outside+(masculine?.006:.0047)*tear-.0023*hollowSide;
          if(high){
            // Fade the hidden upper thigh inside the bound opening.
            // A bent knee has a longer outside arc than the shorts.
            const inset=.24*smooth((h-.119)/.087);
            P[k]+=inset*(cx-P[k]);P[k+2]+=inset*(cz-P[k+2]);
          }else if(sundress)P[k+2]-=.006*quad*front;
          // Localise the soft shadow below the kneecap and the long
          // highlight on the shin to the front of the leg.
          const hem=smooth((h-(high?.099:.148))/.074),sock=smooth(1-abs(h-y)/.032);
          const warmth=joint*(.085+.427*front+.214*back)+.141*inside+.043*quad+
            .105*calf*back+.255*hem+.161*sock;
          const light=1+.133*cap+.026*plane+.013*crest-.047*quad-.05*back-.039*joint+
            .039*tear+.025*outerSweep-.113*hollowSide-.102*notch-.093*inside*shin+
            .029*outer*outside-.095*hem-.085*sock;
          const shine=.76*cap*smooth(1-abs(h-.013)/.024)+.23*plane+.115*crest+.23*quad*front**4;
          finish[k/3*2+1]=Math.round(224*shine);
          glaze(skin,skinShadow,warmth,light,k);
        }
      }
    }
    function trouserLeg(a,twill,formal,puff,rolled){
      const s=a.s,n=12,short=outfit===1;
      const sock=formal||staff?0x1b2030:0xf0fcff;
      const fold=short?0x8298b4:rolled?0x516b88:puff?0x19273d:twill;
      const hemY=staff?-.317:short?-.283:rolled?-.313:puff?-.325:-.349;
      // Leave denim rolled above the shoe. Suit trousers fall almost to
      // the instep, with a shallower break than a gathered winter cuff.
      const w=puff?.046:formal?.053:rolled?.049:.051;
      const band=hemY+(rolled?.026:puff?.031:.019),slack=puff?.008:formal?.0025:.004;
      const tab=[
        [-.394,.035,.038,0,0,formal?sock:0xc1cddd],
        [-.371,.035,.04,.001,0,sock],[-.358,.034,.039,-.001,0,sock],
        ...(!formal&&hemY>-.34?[[-.339,.032,.037,-.002,0,sock]]:[]),
        [hemY,.034,.038,-.003,0,sock]
      ];
      const bottom=tab.length;
      tab.push(
        [hemY,w-.005,w,-.001,0,fold],
        [hemY+.003,w+.001,w+.005,-.001,0,fold],[band-.004,w+.002,w+.006,-.002,0,fold],
        [band-.001,w,w+.004,-.002,0,twill],[band,w-.002,w+.003,-.002],
        [band+.013,w+slack,w+.005+slack,-.004],
        [band+.026,w+slack*.51,w+.006+slack*.36,-.005],
        [lerp(band+.026,-.206,.47),.054,.059,-.006,s*.002],
        [-.206,.057,.062,-.007,s*.003]
      );
      const start=tab.length;
      const leg=tab.concat([
        [-.185,.058,.063,-.008,s*.003],[-.157,.059,.064,-.008,s*.003],
        [-.125,.06,.064,-.007,s*.003],[-.094,.06,.063,-.005,s*.002],
        [-.062,.058,.061,-.002,s*.001],[-.035,.057,.059,.001,-s*.001],
        [-.016,.057,.059,.003,-s*.002],[0,.057,.06,.004,-s*.003],
        [.016,.058,.061,.004,-s*.003],[.035,.059,.062,.003,-s*.002],
        [.062,.062,.064,.001],[.094,.065,.066,0],[.125,.069,.069,0,s*.001],
        [.157,.073,.073,-.001,s*.002],[.185,.076,.076,-.002,s*.003],
        [.221,.079,.08,-.003,s*.002],[.26,.081,.087,-.008,-s*.002],
        ...(!graduate&&!bridal?[[.282,.083,.096,-.011,-s*.003],[.298,.083,.09,-.009,-s*.004]]:[]),
        [.32,.083,.089,-.008,-s*.006],
        [.371,.081,.083,-.004,-s*.01],[.397,.067,.068,-.003,-s*.014]
      ]);
      const first=legSurface(a,twill,leg,start,n);
      const size=staff?(style&1?1.046:1.086):masculine?1:.95;
      for(let j=1;j<leg.length;j++){
        const row=j-bottom;
        const [y,,,cz,cx=0]=leg[j];
        const knee=smooth(1-abs(y)/.108),shin=smooth((-y-.015)/.137);
        const thigh=smooth((y-.03)/.212);
        for(let i=0;i<n;i++){
          const t=TAU*i/n,k=first+(j*n+i)*3,u=s*sin(t),v=cos(t);
          const inside=max(0,-u),back=max(0,-v),front=max(0,v);
          if(row<0){
            // Bring out the lateral ankle bone through the knit.
            P[k]+=(j===1?.0024:.0013)*s*max(0,u);
            P[k+1]+=.0024*u;
            // Occlusion from the turned cuff and the rim of the sneaker.
            const shade=.179*smooth((y-hemY+.035)/.035)+.113*smooth((-.342-y)/.036);
            glaze(sock,sock,0,.926+.049*v-.086*inside+.021*(i%2)-shade,k);
            continue;
          }
          // The broad bend at the front draws cloth out of the two
          // shallow diagonal folds at the sides and behind the knee.
          const dart=sin(79*y+1.48*u-1.06*v+.51*s);
          const ease=knee*(.25+.63*abs(u)+.38*back)*(1-.82*front);
          const wrinkle=(formal?.0012:.0023)*ease*dart;
          const ridge=formal?.005*front**9:.0024*knee*front**4;
          const roll=row===5?.0017*sin(4*t+.68):row===6?-.0013*sin(3*t+.71):0;
          // The outer head of the calf sits higher. Let the cloth taper
          // back towards the Achilles tendon before the rolled cuff.
          const calf=staff?0:smooth(1-abs(y+.142-.024*u)/.126);
          const taper=staff?0:smooth(1-abs(y+.238)/.075);
          const gain=size+.025*thigh+.022*shin*inside+(puff?.055:formal?-.024:0)*(1-thigh)
            +.047*calf-.041*taper;
          P[k]=cx+(P[k]-cx)*gain+s*u*(wrinkle+roll);
          P[k+2]=cz+(P[k+2]-cz)*gain+v*(wrinkle+roll+ridge)-.004*calf*back;
          if(!graduate&&!bridal&&!staff){
            const hip=smooth((y-.184)/.114);
            const quad=smooth(1-abs(y-.171)/.168);
            // The front crease rides over the patella. Let the inner cloth
            // tuck behind it and break above the calf on the other side.
            const hollow=smooth(1-abs(y+.023)/.065);
            P[k]-=s*.0027*knee*u;
            P[k+2]+=.0024*knee*front**5+.0046*hollow*back*back-.002*thigh*back;
            P[k+2]-=(masculine?.005:.011)*hip*back*back;
            P[k+2]+=.004*quad*front;
            P[k]+=s*((masculine?.003:.008)*hip+.004*quad)*max(0,u);
          }
          if(row<=6)P[k+1]+=(.003*u-.002*v)*(row===5?2.5:row===6?1.6:1);
          const edge=formal?abs(v)**16:max(0,u)**18;
          const fall=row===4?-.136:row===5?.077:row===6?-.05:0;
          const light=1+(formal?.137:.08)*edge-.091*inside-.098*thigh+.061*knee*v+
            wrinkle*54+roll*24+fall;
          const col=row<=2?fold:twill;
          glaze(col,col,0,light,k);
        }
      }
      if(!graduate&&!bridal)trouserRise(a,n);
      // The pressed front crease and the denim side seam follow the same
      // weights as the cloth on either side of the bend.
      if(formal||rolled){
        const shade=formal?0x3c4662:short?0x617896:0x3d5271;
        const seam=P.length/3,rows=[],edge=formal?0:s>0?3:9;
        for(let j=bottom+4;j<leg.length-(graduate||bridal?4:5);j++){
          const k=first+3*(j*n+edge);
          rows.push([P[k+1],0,0,P[k+2],P[k]]);
        }
        crease(a.knee,shade,rows,formal?0:s);
        bindLeg(a,seam,start-bottom-4,2);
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
      ]:[[-.071,r+.013,d+.016]];
      const first=P.length/3;
      loft(a.upper,skin,[[-.221,r*.762,d*.762],[-.203,r,d],
        [varsityTop?-.121:-.154,r+.01,d+.013],...shoulder],6,.97,false,varsityTop);
      midCap(a.upper,first,-.23,false);
      loft(a.lower,skin,[[-.25,.0205,.024],[-.221,.025,.031],[-.159,r-.006,d-.003],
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
      const s=a.s,count=near?14:6;
      if(near)bareLeg(a);
      else midThigh(a);
      // The outseam curves up over the stride. Carry its binding around
      // the whole opening, including the inside below the waistband.
      const start=P.length;
      const shorts=near?[
        [-.128,.064,.067,-.004],[-.131,.084,.087,-.004,0,letters],[-.125,.085,.088,-.004,0,letters],
        [-.124,.085,.088,-.004,0,cloth],[-.113,.086,.089,-.004,0,cloth],
        [-.111,.086,.09,-.004],[-.092,.089,.099,-.01,-s*.002],
        [-.077,.089,.105,-.019,-s*.005],[-.058,.088,.092,-.005,-s*.005],[-.024,.089,.092,-.004,-s*.009],
        [.027,.078,.081,-.003,-s*.012]
      ]:[[-.13,.081,.084,-.004,0,letters],[-.12,.084,.087,-.004,0,cloth],
        [-.11,.084,.088,-.004],[-.033,.089,.092,-.004,-s*.009],[.027,.078,.081,-.003,-s*.012]];
      loft(a.thigh,navy,shorts,count,.91,!near,!near,near?s:0);
      for(let i=0;i<count;i++){
        const rise=.029*max(0,s*sin(i*TAU/count))**4;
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
        // The thin return stripe follows both the front V and the fall
        // of the flap over the shoulder blades.
        const edge=K.length;
        for(let i=0;i<count;i++){
          const p=start+3*(13*count+i),q=p+3*count;
          for(const t of [.34,.53]){
            const k=P.length;
            point(trunk,0,0,0,letters);
            P[k]=lerp(P[p],P[q],t)*1.012;
            P[k+1]=lerp(P[p+1],P[q+1],t)+.001;
            P[k+2]=lerp(P[p+2],P[q+2],t)*1.017;
          }
          const a=edge+i*2,b=edge+((i+1)%count)*2;
          I.push(a,b,a+1,a+1,b,b+1);
        }
        // A small compass rose on the back of the collar.
        const pivot=K.length;
        point(trunk,0,.405,-.135,bronze);
        for(let i=0;i<16;i++){
          const a=i*PI/8,r=i%2?.006:i%4?.013:.021;
          const x=r*sin(a),y=r*cos(a);
          point(trunk,x,.405+y,-.129+.421*y+1.9*x*x,i%4?letters:bronze);
          I.push(pivot,pivot+i+1,pivot+(i+1)%16+1);
        }
        const ink=(x,y)=>frontPanel(x,y)+.0037;
        const stitch=line=>binding(stole,line,.0024,ink);
        stitch([[.062,.241],[.062,.261],[.07,.261],[.074,.257],[.074,.246],[.07,.241],[.062,.241]]);
        stitch([[.082,.261],[.082,.245],[.086,.241],[.092,.241],[.095,.245],[.095,.261]]);
        stitch([[.102,.261],[.118,.261]]);
        stitch([[.11,.261],[.11,.241]]);
        binding(cloth,[[.061,.235],[.07,.232],[.081,.232],[.097,.235],[.107,.235],[.115,.233]],.0018,ink);
        for(const s of [-1,1]){
          const dart=[[.071,.166],[.078,.184],[.088,.201],[.099,.213],[.111,.222],[.126,.228]];
          binding(0xe9e0db,dart.map(([x,y])=>[s*x,y]),.0013,(x,y)=>frontPanel(x,y)+.0018);
        }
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
          const tip=s>0?.278:.269;
          const tails=[[.01,.359,.149,.008],[.021,.338,.153,.013],
            [.028,.316,.149,.015],[.037,.297,.144,.016],[.043,tip+.013,.145,.016],
            [.044,tip+.012,.145,.016,bronze],[.046,tip+.008,.144,.016,bronze],
            [.047,tip+.007,.144,.016],[.05,tip,.142,.015]];
          for(let j=0;j<tails.length;j++){
            const [x,y,z,w]=tails[j];
            for(let k=0;k<5;k++){
              const u=k*.5-1,v=P.length/3;
              const notch=j>=4?.009*(1-abs(u))+.004*u:.003*u;
              point(trunk,s*(x+u*w),y+notch,z-.004*u+.004*(1-u*u),tails[j][4]||(k===1&&j===2?cuff:stole));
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
        [.167,.122,.1,0,cuff],[.164,.126,.103,0,stole],[.158,.127,.104,0,stole],
        [.132,.134,.11,0,stole],[.126,.134,.11,0,cuff],[.121,.135,.11,0,cloth],
        // Shape the cloth over the hips before the pleats follow the legs.
        [.118,.136,.112,.001],[.115,.137,.115,.002],[.112,.138,.118,.003],
        [.109,.139,.12,.004],[.106,.14,.12,.005],[-.14,.195,.136,.012],
        [-.166,.203,.139,.014],[-.19,.211,.14,.015],[-.192,.212,.14,.015,letters],
        [-.196,.213,.14,.015,letters],[-.198,.213,.14,.015],[-.213,.217,.142,.016],
        [-.215,.217,.142,.016,letters],[-.227,.22,.143,.016,letters],[-.229,.221,.143,.016],
        [-.241,.225,.144,.016,cuff],[-.246,.225,.144,.016,stole],
        [-.244,.218,.14,.014,stole],[-.142,.128,.033,.002,stole]
      ]:far?[
        [.154,.129,.103,0,cuff],[.104,.186,.127,0,cloth],[-.14,.199,.153,.003],[-.241,.229,.155,.002,cloth],[-.142,.128,.033,0,stole]
      ]:[
        [.163,.125,.102,0,stole],[.123,.136,.109,0,cuff],[.109,.184,.123,0,cloth],
        [-.135,.197,.146,.006],[-.18,.21,.147,.007],
        [-.213,.217,.147,.007],[-.222,.218,.148,.007,letters],[-.246,.224,.149,.007,cuff],
        [-.142,.128,.033,0,stole]
      ];
      // A box pleat has broad faces and a short return into the shaded
      // recess. Narrow the hidden face without pinching the waist itself.
      const count=near?84:far?12:20,step=near?10:far?1:2;
      const folds=near?[.61,.59,.46,-1,.42,.52]:[1,.55,-1,.25];
      const phase=[0,.25,.31,0,-.21,-.23];
      let first;
      for(let j=0;j<rings.length;j++){
        const [y,w,d,p,tone]=rings[j],row=P.length/3;
        if(j===step+1)first=row;
        for(let i=0;i<count;i++){
          const u=i%folds.length,fold=folds[u];
          const a=(i+(near?phase[u]:0))*TAU/count,x=sin(a),z=cos(a);
          let width=w,h=y,depth=d;
          if(near&&j>=6&&j<=step){
            const back=smooth((.494-z)/1.29),u=(j-5)/5;
            const seat=smooth((.12-z)/.962);
            const round=sin(PI*u);
            h-=.15*back*u;
            width+=.037*back*smooth(1.09*u);
            depth+=seat*(.006*round+.001*u*u);
          }else if(j===step){
            const back=smooth((.61-z)/1.2);
            width=.136+.05*smooth((.68-z)/1.32);
            h-=.168*back;
          }else if(near&&j===step+1){
            // Keep this panel continuous across the lap. A high ring
            // bound to the thighs would turn back through the waist.
            width-=.002*smooth(-z);
            h-=.004*smooth(-z);
          }
          if(y<0)h-=.007*x*x+.002*fold;
          if(near&&j>step)h+=.005*sin(3*a+.38)*smooth((.067-y)/.25);
          const shade=tone||(u===folds.length/2?cuff:cloth);
          point(trunk,(width+p*fold)*Math.sign(x)*abs(x)**.81/.931,h,
            (depth+p*fold)*Math.sign(z)*abs(z)**.74/.89,shade);
          if(near&&j>=6)finish[2*(row+i)+1]=Math.round(
            (u===3?145:u===2?35:0)*smooth((j-step+2)/5)+62*smooth(1-(j-6)/1.6));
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
        // Darts on both sides carry the two gold loops around the waist.
        for(const s of [-1,1]){
          const piping=(x,y)=>.13-.25*(y-.132)-2.26*x*x;
          const loops=[[.071,.132],[.071,.145],[.069,.163]];
          binding(cuff,loops.map(([x,y])=>[s*x,y]),.008,piping);
          binding(cloth,loops.map(([x,y])=>[s*x,y]),.005,(x,y)=>piping(x,y)+.0018);
          stamp(trunk,bead,s*.07,.146,.119,.0041,.0041,.003,bronze);
        }
        // Paired oval links on the ribbon waistband.
        for(const s of [-1,1]){
          const link=[];
          for(let i=0;i<10;i++){
            const a=i*TAU/10;
            link.push([s*(.014+.0165*cos(a)),.143+.0105*sin(a)+.001*cos(a)]);
          }
          const start=P.length;
          binding(0xf8c984,link,.00245,(x,y)=>.131-.23*(y-.13)-1.7*x*x+s*(y-.143)*.17,true);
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
      loft(k,lining,[[-.141,.073,.076,-.003],[-.139,.075,.078,-.003],
        [-.105,.078,.079,-.003],[-.065,.078,.08,-.003,-s*.002],
        [.012,near?.058:.064,.061,0,-s*.004]],near?16:n);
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
      const half=staff?.168:(outfit===7?.166:.16)*(masculine?1:1.034);
      const width=[1,.997,.948,.815],height=[-.073,-.044,-.011,.039],depth=[.106,.111,.108,.077];
      const link=(i,j)=>first+j*count+(count+s*(i-1))%count;
      for(let row=0;row<4;row++)for(let i=0;i<(row?end+1:count);i++){
        const v=link(i,row),j=3*v;
        const angle=PI*min(i/end,1),t=cos(angle);
        const centre=i===0||i>=end;
        // Carry the outside of the thigh into the iliac crest. The
        // fullest row sits just below the top of the outseam.
        const side=sin(angle),sweep=staff?0:masculine?.004:.011;
        const x=centre?0:s*half*width[row]*side**.86*(1+sweep*(row===1?1:row?0:.74));
        let y=height[row]+(row<2?.017-.008*row:0)*side;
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
        if(t<0&&i<=end&&!staff){
          // Round the back into the hamstring, leaving the shared
          // seam a little shallower than the two panels on either side.
          const arc=(-t)**1.36,turn=row===0?1:row===1?.711:row===2?.202:0;
          z-=arc*turn*(.004+sweep+.006*side-.003*t**16);
          if(!row)y+=.006*t;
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
      // Stitch the pocket directly onto the last two thigh rings and
      // the seat panels. Keep the corners attached when one hip turns.
      if(!staff&&(outfit===0||outfit===1)){
        const stitch=outfit===0?0x4b5a76:0x6a7e96;
        // Coordinates are fractional columns and signed ring offsets
        // from the start of the rise. Store the transverse direction
        // with each stitch to turn the two rails around the corners.
        const path=[
          [7.47,1,1,-1],[7.47,0,1,0],[7.56,-1,1,.5],[6.88,-2,0,1],[6.13,-1,-1,.5],
          [5.83,0,-1,0],[5.83,1,-1,-1],[6,1,0,-1],[7,1,0,-1],[7.47,1,1,-1]
        ];
        const start=K.length;
        for(const [column,row,dx,dy] of path){
          const i=Math.floor(column),u=column-i;
          const p=link(i,row)*3,q=link(i+1,row)*3,b=K.length;
          const x=lerp(P[p],P[q],u),y=lerp(P[p+1],P[q+1],u),z=lerp(P[p+2],P[q+2],u);
          for(const e of [-1,1]){
            const v=K.length;
            point(a.leg,0,0,0,stitch);
            P[v*3]=x+s*(.002+.0017*e*dx);
            P[v*3+1]=y+.0017*e*dy;P[v*3+2]=z-.0053;
            if(row>=0)onRise(v,.087*s+.919*P[v*3],P[v*3+1]-offset,.919*P[v*3+2]);
          }
          if(b>start){
            if(s>0)I.push(b-2,b-1,b,b-1,b+1,b);
            else I.push(b-2,b,b-1,b-1,b,b+1);
          }
        }
      }
    }
    function capSleeve(a){
      const s=a.s,n=20,start=P.length;
      const lace=0xfffdf7,silk=0xfff7e7,pale=0xecd2ae;
      const rows=[
        [-.065,.03,.035,0,0,pale],[-.099,.066,.066,0,0,pale],
        [-.101,.069,.069,0,0,lace],[-.096,.07,.07,0,0,lace],
        [-.093,.069,.07,0,0,0xd5a761],[-.09,.068,.069,0,0,pale],
        [-.085,.07,.07,0,0,lace],[-.078,.069,.071,0,0,pale],
        [-.071,.077,.077,0,0,silk],[-.057,.085,.085,0,-s*.002],
        [-.038,.089,.089,0,-s*.005],[-.015,.09,.091,0,-s*.006],
        [.008,.087,.089,0,-s*.011],[.026,.079,.082,0,-s*.014],
        [.04,.065,.07,0,-s*.023],[.047,.046,.052,0,-s*.036],
        [.05,.022,.028,0,-s*.052]
      ];
      loft(a.upper,lace,rows,n,.98,false,true);
      for(let j=1;j<rows.length;j++)for(let i=0;i<n;i++){
        const p=start+3*(j*n+i),angle=i*TAU/n,x=sin(angle),z=cos(angle);
        const puff=smooth((j-6)/2)*smooth((15-j)/5);
        const fold=cos(7*angle+.089*j),edge=1-smooth((j-2)/4);
        const d=.004*puff*fold+.0017*edge*fold;
        P[p]+=x*d;P[p+2]+=z*d;
        P[p+1]+=s*x*(.009-.016*smooth((j-9)/5))+.0032*edge*fold;
        finish[2*p/3+1]=Math.round(99*smooth((.05-s*x)/.98)+28*puff*(1-fold)+39*smooth(1-abs(j-7)/3));
      }
    }
    function pullover(){
      // Leave room for fingers beneath the slanted, double-turned welts.
      const rows=[
        [.029,.113,.001,cuff],[.034,.124,.009,cuff],[.041,.131,.013,cloth],[.056,.132,.016,cloth],
        [.071,.117,.017,cloth],[.092,.101,.017,cloth],[.117,.089,.014,cloth],
        [.134,.082,.011,cloth],[.14,.079,.007,cuff],[.144,.075,.001,cuff]
      ];
      const face=(x,y)=>.144-.054*(y-.035)-1.96*x*x;
      for(let j=0;j<rows.length;j++){
        const [y,w,d,tone]=rows[j];
        for(let i=-7;i<=7;i++){
          const u=i/7,k=K.length,h=y+.004*u*u+.0015*u;
          const x=u*w,rim=abs(i)===7;
          const z=face(x,h)+d*(rim?.33:1)-.003*u*u+.0015*sin(8*u+6*y);
          point(trunk,x,h,z,rim&&j>2&&j<8?stole:tone);
          if(j&&i>-7)I.push(k-16,k-15,k-1,k-1,k-15,k);
        }
      }
      for(const s of [-1,1]){
        const welt=[[.129,.056],[.115,.072],[.1,.094],[.087,.119],[.08,.136]];
        const seam=(x,y)=>face(x,y)+.017-.46*max(0,y-.117);
        binding(stole,welt.map(([x,y])=>[s*(x+.002),y]),.0054,(x,y)=>seam(x,y)-.0013);
        binding(cuff,welt.map(([x,y])=>[s*(x-.004),y]),.0058,seam);
        binding(highlight,welt.map(([x,y])=>[s*(x-.008),y]),.0016,(x,y)=>seam(x,y)+.002);
        // Recess the stitching at the raglan shoulder.
        const raglan=[[.155,.315],[.144,.344],[.126,.375],[.102,.407],[.077,.431]];
        binding(cuff,raglan.map(([x,y])=>[s*x,y]),.0038,(x,y)=>frontPanel(x,y)+.004);
      }
      binding(letters,[[.061,.049],[.078,.05],[.098,.051]],.0078,(x,y)=>face(x,y)+.019);
      binding(stole,[[.067,.049],[.083,.05]],.002,(x,y)=>face(x,y)+.022);
      binding(bronze,[[.089,.05],[.097,.051]],.0061,(x,y)=>face(x,y)+.022);
      varsity(.225,1.06);
      // A star and two embroidered boughs fill the curve of the type.
      const ink=(x,y)=>frontPanel(x,y)+.004;
      const centre=K.length;
      point(trunk,0,.188,ink(0,.188)+.001,bronze);
      for(let i=0;i<10;i++){
        const a=i*PI/5,r=i%2?.007:.015,x=r*sin(a),y=.188+r*cos(a);
        point(trunk,x,y,ink(x,y),bronze);
        I.push(centre,centre+(i+1)%10+1,centre+i+1);
      }
      for(const s of [-1,1]){
        const sprig=[[.023,.184],[.038,.184],[.055,.186],[.071,.19],[.086,.196]];
        binding(letters,sprig.map(([x,y])=>[s*x,y]),.00154,ink);
        for(let i=1;i<=3;i++)for(const d of [-1,1]){
          // Roll a small leaf along each side of the curved stem.
          const [x,y]=sprig[i],k=K.length;
          for(const [u,w] of [[0,0],[.36,-.0032],[.69,-.0033],[1,0],[.58,.0037],[.28,.0038]]){
            const a=s*(x+.013*u+w),b=y+d*((.013+.001*i)*u-.7*w)+.002*(i-1)*u;
            point(trunk,a,b,ink(a,b)+.0009,letters);
          }
          for(let i=1;i<5;i++){
            if(s*d>0)I.push(k,k+i+1,k+i);
            else I.push(k,k+i,k+i+1);
          }
        }
      }
    }
    function hoodLining(winter=false){
      // The folded hood hangs from its two shoulders. Turn the cloth
      // back inside the opening to reveal a dark, recessed lining.
      const rows=[
        [.265,.026,.013,-.137],[.277,.076,.026,-.137],[.305,.108,.038,-.139],
        [.342,.142,.055,-.129],[.378,.163,.066,-.119],[.404,.173,.074,-.108],
        [.424,.176,.081,-.098],[.45,.181,.088,-.085],[.471,.178,.087,-.079],
        [.487,.167,.081,-.076],[.494,.156,.077,-.074,0,cuff],
        [.497,.15,.073,-.072,0,highlight],[.499,.146,.071,-.071,0,cloth],
        [.496,.138,.069,-.071,0,cuff],[.484,.13,.066,-.074,0,stole],
        [.455,.12,.059,-.08,0,stole],[.433,.082,.044,-.087,0,stole]
      ];
      const count=32,start=P.length;
      if(winter)for(const row of rows){
        row[1]*=1.119;row[2]*=1.087;row[3]-=.019;
        row[0]+=.012;
      }
      loft(trunk,cloth,rows,count,.92);
      for(let j=0;j<rows.length;j++)for(let i=0;i<count;i++){
        const k=start+3*(count*j+i),a=i*TAU/count,u=sin(a),v=max(0,-cos(a));
        const lift=1-smooth(j/11),seam=smooth(1-abs(u)/.25);
        const turn=smooth((j-3)/6);
        const dip=(winter?.043:.068)*v*v*turn;
        const tension=sin(5*a-.035*j)*.0035+cos(9*a-.11*j)*.005;
        P[k+1]+=.019*u*u*lift-.0045*u-dip+.003*cos(4*a)*turn;
        P[k+2]+=v*(lift*tension+.006*seam-.008*smooth(1-abs(j-7)/2));
        finish[2*k/3+1]=Math.round(57*seam*v+78*smooth((j-12)/3)+62*smooth(1-abs(j-5)/1.9));
      }
      // A narrow felled seam follows the spine to the binding.
      for(let j=1;j<=10;j++){
        const p=start+3*(count*j+count/2),k=K.length;
        for(const x of [-.002,0,.002])point(trunk,x,P[p+1],P[p+2]/.89-(x?.0028:.0038),x?cuff:cloth);
        if(j>1)for(let i=k;i<k+2;i++)I.push(i-3,i,i-2,i-2,i,i+1);
      }
    }
    function* drawOutfit(){
      const robe=graduate||bridal,sport=outfit===7,coat=outfit===6,tux=outfit===4,puff=outfit===2;
      const base=graduate?0x202638:tux?0x29324a:bridal||coat?0xfffcf3:cloth;
      const trim=graduate?0x353d52:tux?0x141827:bridal?0xe9dbc9:coat?0xd4dfe6:cuff;
      const pants=tux||graduate?0x263048:bridal?0xf7ede1:sport?navy:denim;
      const jersey=(outfit===1&&!sundress)||sport,hoodie=outfit===0;
      const collarSides=near?(sundress||jersey&&!varsityTop||puff?32:hoodie?24:varsityTop?20:16):8;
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
            if(tuck!==undefined){
              const fold=tuck*side*(.17+3.2*z*z);
              P[k]+=fold*x*.62;
              P[k+2]+=fold*z;
              P[k+1]+=sport?.15*rise:rise;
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
            const sweep=4*side*v*v,bias=.024*side+.008*u+.011*v;
            for(let row=0;row<rows.length;row++){
              const y=rows[row][0],p=start+3*(row*count+i);
              if(y>=.315&&y<=.463){
                const width=abs(P[p]),channel=width+.54*(y-.315)-.145;
                const fold=.0045*smooth(1-abs(channel)/.04);
                P[p]-=u*fold;P[p+2]-=v*fold;
                const shoulder=side*smooth((.46-y)/.025)*smooth((y-.34)/.076);
                P[p]+=.004*u*shoulder;P[p+2]+=.005*v*shoulder;
                P[p+1]+=.009*shoulder;
                finish[2*p/3+1]=Math.round(59*smooth((abs(u)-.61)/.35)*smooth((.396-y)/.055)+43*fold/.0045);
              }else if(y>=.095&&y<=.225){
                const f=sweep*(y===.095?.004:y===.118?-.006:y===.157?.004:y===.192?-.002:.001);
                P[p]+=u*f;P[p+2]+=v*f;
                P[p+1]+=bias*smooth((y-.078)/.11)*smooth((.323-y)/.104);
              }
            }
          }
        }
        if(near&&!puff&&(rows[0][0]<0||sundress)){
          frontPanel=panelDepth(start,count,rows.length);
          if(!sundress&&(bag===1||bag===2))backPanel=panelDepth(start,count,rows.length,-1);
        }
        // Duplicate the exact boundary for a crisp fabric edge without
        // cutting into the throat. The two surfaces keep separate normals.
        if(join)P.copyWithin(P.length-3*count,neckline,neckline+3*count);
        if(near&&sport&&!varsityTop){
          // Lay the contrasting front piping across the raglan seams.
          // Interpolate between neighbouring vertices of the same ring.
          for(const s of [-1,1])for(let j=3;j<rows.length&&rows[j][0]<=.466;j++){
            const h=rows[j][0],tip=smooth((h-.339)/.135);
            const at=4.16-.25*smooth((h-.078)/.133)-1.43*tip;
            const k=K.length;
            for(const [d,c] of [[-.32,stole],[-.24,stole],[-.22,letters],[.29,letters],[.31,cuff],[.66,cuff]]){
              const t=at+d*(.81+.19*smooth(h/.255)),col=Math.floor(t);
              const p=start+3*(j*count+(count+s*col)%count),q=p+s*3;
              const a=P.length;
              point(trunk,0,0,0,c);
              P[a]=1.02*lerp(P[p],P[q],t-col);
              P[a+1]=lerp(P[p+1],P[q+1],t-col);
              P[a+2]=1.037*lerp(P[p+2],P[q+2],t-col);
            }
            if(j>3)for(let i=k;i<k+5;i++){
              if(s>0)I.push(i-6,i-5,i,i-5,i+1,i);
              else I.push(i-6,i,i-5,i-5,i,i+1);
            }
          }
        }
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
          ...lower,[.04,sport?.208:hoodie?.199:.19,.144],
          ...(near?[[.061,sport?.201:hoodie?.196:.185,.142,0,0,cloth,0,.003],
            [.074,sport?.195:hoodie?.191:.18,.14,0,0,cloth,0,sport?0:-.004],
            [.095,sport?.185:hoodie?.185:.173,.138,0,0,cloth,0,.003],
            [.118,sport?.174:hoodie?.18:.166,hoodie?.137:.134]]:[]),
          [.157,hoodie?.173:sport?.167:.16,hoodie?.136:.13],
          ...(near?[[.192,hoodie?.172:sport?.165:.159,hoodie?.138:.13]]:[]),
          [.225,hoodie?.175:.164,.135],
          ...(near?[[.263,hoodie?.182:.174,.14],[.293,hoodie?.187:.179,.142]]:[]),
          [.315,.184,.141],...(near?[[.34,.189,.138,0,0,cloth,.003]]:[]),
          [.368,.193,.134,0,0,cloth,.011],[.415,.197,.121,0,0,cloth,.028],
          [.442,.172,.114,0,0,cloth,.032],[.463,.129,.103,0,0,cloth,.036]
        ];
        if(hoodie){
          knit([...body,[.471,.099,.087,0,0,cloth,.043],[.474,.046,.044,0,0,cloth,.046]],near?32:12,base,false);
        }else{
          const rim=sport?stole:cuff;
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
          bridal?[[.036,.152,.123],[.096,.147,.121],[.142,.144,.123],[.176,.146,.128]]:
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
        }else{
          if(near){
            yoke.splice(1,0,[.209,.157,.134],[.252,.169,.138]);
            if(tux||coat)rows.push([.084,.172,.14],[.126,.157,.135]);
          }
          loft(trunk,base,[...rows,...yoke],near?28:mid?12:8);
        }
        if(near){
          frontPanel=panelDepth(start,28,rows.length+yoke.length);
          if((tux||coat)&&(bag===1||bag===2))backPanel=panelDepth(start,28,rows.length+yoke.length,-1);
        }
        // Subtle shading under the arm and where the fabric turns
        // towards the side seam. Only these fixed-colour panels use it.
        if(near)for(let j=start;j<P.length;j+=3){
          if(P[j+1]>.32)continue;
          const shade=1-4.6*P[j]*P[j];
          for(let k=0;k<3;k++)C[j+k]=Math.round(C[j+k]*shade);
        }
      }
      if(backPanel)backPrint();
      if(robe)skirt(base,trim);
      if(sundress){
        summerBlouse(knit,collarSides);
        summerSkirt();
      }else if(hoodie){
        // Let the folded hood drape down to the shoulder blades. A
        // rolled lining wraps under the drawcords and around the nape.
        if(near)hoodLining();
        else loft(trunk,cloth,[[.285,.043,.018,-.128],[.303,.102,.042,-.128],
          [.36,.16,.071,-.116],[.416,.187,.086,-.104],[.464,.18,.086,-.091],
          [.489,.155,.079,-.079],[.498,.119,.055,-.071]],near?16:8,.84);
        knit(near?[
          [.421,.128,.109,0,0,cuff,.044],[.44,.148,.131,0,0,cuff,.057],
          [.449,.153,.136,0,0,cloth,.061],[.455,.151,.132,0,0,cuff,.063],
          [.471,.156,.145,0,0,cloth,.068],[.483,.153,.147,0,0,cloth,.068],
          [.49,.151,.144,0,0,cloth,.067],[.492,.149,.141,0,0,cuff,.065],
          [.497,.146,.139,0,0,highlight,.064],[.501,.142,.135,0,0,cloth,.062],
          [.502,.136,.129,0,0,cloth,.059],[.5,.13,.121,0,0,stole,.055],
          [.491,.116,.109,0,0,stole,.05],[.483,.086,.083,0,0,stole,.046],
          [.479,.044,.044,0,0,cuff,.035]
        ]:[
          [.421,.128,.109,0,0,cuff,.047],[.442,.149,.129,0,0,cuff,.056],
          [.458,.155,.137,0,0,cloth,.06],[.478,.153,.142,0,0,cloth,.062],
          [.495,.146,.139,0,0,cloth,.06],[.5,.131,.124,0,0,cloth,.051],
          [.497,.12,.112,0,0,cuff,.049],[.487,.084,.085,0,0,cuff,.04],
          [.479,.044,.044,0,0,cuff,.035]
        ],near?collarSides:12);
        if(mid){
          if(near)for(const s of [-1,1]){
            const x=s*.057,h=.423+s*.002,z=.139;
            const tip=.337+s*.007,u=s*.068;
            orb(trunk,bronze,x,h,z,.012,.012,.005,0,s*.33,0,10,4);
            orb(trunk,stole,x,h,z+.003,.0085,.0085,.004,0,s*.33,0,8,4);
            arc(trunk,cream,[x,h,z+.005],[s*.041,.382,.17],[u,tip,.149],.0047,8,6);
            loft(trunk,bronze,[[tip-.016,.004,.004,.148,u+s*.003,stole],
              [tip-.014,.0065,.0065,.148,u+s*.003],[tip-.004,.0065,.0065,.149,u],
              [tip-.002,.006,.006,.15,u,cuff],[tip+.002,.0065,.0065,.15,u],
              [tip+.004,.006,.006,.15,u]],8);
          }
          // A soft kangaroo pocket with slant openings and a woven tab.
          if(near)pullover();
          else{
            loft(trunk,cloth,[[.034,.114,.012,.13],[.042,.129,.022,.13],
              [.068,.126,.025,.126],[.124,.085,.024,.124],[.137,.074,.018,.123]],8,.55);
            kitLetters(letters,.22,.147);
          }
        }
      }else if(jersey){
        if(mid&&!varsityTop){
          if(near){
            if(sport)varsity(.274);
            else coastPrint();
          }else kitLetters(letters,sport?.284:.257,.149);
          if(sport){
            if(near)raceBib();
            else{
              for(const s of [-1,1])loft(trunk,letters,[
                [.003,.009,.005,.101,s*.162],[.042,.01,.006,.107,s*.159],
                [.156,.01,.006,.103,s*.122],[.225,.011,.006,.103,s*.124],
                [.338,.01,.006,.101,s*.141]],4,.62);
              kitBib();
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
          rim.splice(0,2,[.468,.165,.158,0,0,cuff,.026],
            [.475,.163,.16,0,0,cream,.023],[.485,.16,.157,0,0,cream,.021],
            [.492,.153,.149,0,0,0xfff4e9,.018],[.497,.146,.144,0,0,0xe5d5cb,.018],
            [.498,.141,.137,0,0,cream,.018],[.5,.123,.119,0,0,cream,.02],
            [.501,.114,.112,0,0,stole,.02]);
          const quilt=[...lower,...stripe,...yoke,
            [.41,.206,.151,0,0,cloth,.012],[.431,.186,.144,0,0,cloth,.028]];
          knit([...quilt,[.445,.161,.145,0,0,trim,.037],
            [.459,.166,.16,0,0,trim,.031],...rim],collarSides);
          // Compress the filling under the zip and let each channel
          // turn upwards as it reaches the side seam.
          for(let j=baffles;j<baffles+stride*quilt.length;j+=3){
            const x=P[j],y=P[j+1],side=smooth((abs(x)-.045)/.155);
            const row=Math.floor((j-baffles)/stride),taper=smooth((.407-y)/.032);
            const fold=smooth(1-abs(y-.15)/.11);
            P[j]*=1-.046*fold;
            P[j+1]+=(side*(.014+.003*sin(27*y))+.012*sin(x*10)*smooth((.23-y)/.133))*taper;
            if(row===4||row===8||row===12||row===17)
              finish[2*j/3+1]=78;
            if(P[j+2]>0){
              const zip=.89*(.158+.005*smooth(y/.22));
              P[j+2]=lerp(P[j+2],zip,.94*smooth(1-abs(x)/.087));
            }
          }
          frontPanel=panelDepth(baffles,collarSides,quilt.length);
          hoodLining(true);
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
            for(const row of [1,4,8,12,15,17,20,21,22]){
              const p=baffles+row*stride,y=P[p+1],z=P[p+2]/.89,k=P.length/3;
              for(const x of [-.014,-.01,-.004,0,.004,.01,.014])
                point(trunk,x,y,z+.008-abs(x)*.31,x===0?silver:abs(x)<.006?stole:cuff);
              if(previous>=0)for(let i=0;i<6;i++){
                const a=previous+i,b=k+i;
                I.push(a,a+1,b,a+1,b+1,b);
              }
              previous=k;
            }
            // Anchor a metal slider to the final sample of the zip tape.
            const top=baffles+22*stride,h=P[top+1],z=P[top+2]/.89;
            cushion(trunk,bronze,0,h-.004,z+.008,.02,.026,.016);
            bar(trunk,bronze,[0,h,z+.014],[.009,h-.023,z+.021],.004);
            bar(trunk,bronze,[.009,h-.023,z+.021],[.016,h-.019,z+.021],.004);
            bar(trunk,bronze,[.016,h-.019,z+.021],[.005,h+.001,z+.014],.004);
            bar(trunk,stole,[.013,h-.02,z+.021],[.024,h-.041,z+.027],.006);
            // Stitch the trim to the two sloping rows of the yoke,
            // following the quilting around both sides and the back.
            for(const [row,t] of [[13,.25],[16,.67]]){
              const start=P.length/3;
              for(let i=0;i<collarSides;i++){
                const p=baffles+row*stride+3*i,q=p+stride;
                for(const u of [t-.16,t+.16]){
                  const k=P.length;
                  point(trunk,0,0,0,letters);
                  P[k]=1.012*lerp(P[p],P[q],u);
                  P[k+1]=lerp(P[p+1],P[q+1],u);
                  P[k+2]=1.014*lerp(P[p+2],P[q+2],u);
                }
                const a=start+2*i,b=start+2*((i+1)%collarSides);
                I.push(a,b,a+1,b,b+1,a+1);
              }
            }
          }else{
            cushion(trunk,cuff,0,.195,.17,.032,.445,.016);
            bar(trunk,silver,[0,-.02,.179],[0,.404,.179],.004);
            bar(trunk,bronze,[0,.41,.182],[.013,.365,.187],.008);
          }
          for(const s of [-1,1]){
            if(near){
              const slit=[[.15,.024],[.143,.041],[.132,.063],[.127,.077],[.118,.096],[.104,.125],[.095,.146]];
              const path=slit.map(([x,y])=>[s*x,y]);
              binding(cuff,path,.013,(x,y)=>frontPanel(x,y)+.008);
              binding(stole,path,.004,(x,y)=>frontPanel(x,y)+.013);
              binding(bronze,path.slice(-2),.0052,(x,y)=>frontPanel(x,y)+.019);
            }else bar(trunk,cuff,[s*.154,.034,.127],[s*.089,.141,.157],.014);
            if(near){
              // Continue the zipper tape up the folded collar.
              loft(trunk,highlight,[[.402,.004,.004,.162,s*.008],
                [.408,.004,.004,.154,s*.011],[.426,.004,.004,.161,s*.017],
                [.445,.005,.005,.162,s*.027],[.467,.005,.005,.153,s*.044],
                [.477,.006,.005,.127,s*.061],[.482,.004,.004,.107,s*.076]],6);
            }
          }
          if(near){
            // A flat embroidered snowflake follows the outward curve.
            const u=-.074,v=.295,n=20;
            function stitch(r,a,lift,tone){
              const x=u+r*sin(a),y=v+r*cos(a);
              point(trunk,x,y,frontPanel(x,y)+lift,tone);
            }
            const centre=P.length/3;
            stitch(0,0,.0048,stole);
            for(const [r,lift,tone] of [[.019,.0048,stole],[.026,.0048,stole],
              [.027,.0052,bronze],[.03,.0052,bronze],[.031,.004,cuff],[.032,.002,cuff]]){
              const start=P.length/3;
              for(let i=0;i<n;i++){
                stitch(r,i*TAU/n,lift,tone);
                const a=start+i,b=start+(i+1)%n;
                if(start===centre+1)I.push(centre,b,a);
                else I.push(a-n,b,a,b-n,b,a-n);
              }
            }
            for(let i=0;i<6;i++){
              const a=i*TAU/6;
              const pt=(u1,w=0)=>[u+u1*sin(a)+w*cos(a),v+u1*cos(a)-w*sin(a)];
              const ice=(x,y)=>frontPanel(x,y)+.0066;
              binding(letters,[pt(0),pt(.012),pt(.022)],.0018,ice);
              binding(letters,[pt(.017,-.006),pt(.011),pt(.017,.006)],.00136,ice);
            }
          }else emblem(trunk,letters,-.068,.289,.17,.028);
        }
      }else if(bridal){
        // The satin belt covers the top of the skirt including the first
        // row of pleats. Its bows use the same dye as the student's sash.
        loft(trunk,cloth,near?[
          [.036,.159,.129,0,0,cuff],[.039,.167,.137,0,0,cuff],[.043,.166,.136,0,0,0xffd79c],
          [.046,.165,.135],[.059,.162,.134],[.064,.16,.133,0,0,cuff],
          [.068,.161,.134],[.088,.156,.13],[.091,.156,.131,0,0,0xffd79c],
          [.094,.155,.131,0,0,cuff],[.097,.145,.121]
        ]:[[.008,.197,.16],[.023,.201,.162],[.089,.172,.148],[.109,.154,.134]],near?32:12);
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
            const ribbon=K.length;
            loft(hem,cloth,[
              [-.176,.022,.007,-.178,s*.122,near?cuff:cloth],
              [-.171,.032,.008,-.183,s*.116,near?highlight:cloth],
              [-.154,.037,.009,-.18,s*.107],[-.098,.035,.009,-.174,s*.091],
              [-.046,.036,.01,-.166,s*.076],[.019,.03,.011,-.15,s*.053],
              [.069,.021,.014,-.141,s*.024]
            ],near?10:6,.63);
            if(near)for(let i=ribbon;i<K.length;i++){
              if(P[i*3+1]>.015)K[i]=trunk;
              P[i*3+1]+=.015*(i<ribbon+20)*sin((i-ribbon)*TAU/10);
            }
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
            // A narrow scalloped border below the sweetheart neckline.
            for(const s of [-1,1]){
              const path=[[0,.333],[.026,.346],[.054,.356],[.083,.361],[.109,.359],[.136,.355],[.154,.35]];
              binding(0xf3d19f,path.map(([x,y])=>[s*x,y]),.0022,(x,y)=>frontPanel(x,y)+.0028);
            }
            bar(trunk,bronze,[0,.067,.143],[0,.067,.166],.021,12);
            orb(trunk,cream,0,.067,.168,.014,.014,.008,0,0,0,8,4);
            loft(trunk,cloth,[[.047,.015,.01,-.15,0,cuff],[.054,.022,.017,-.154],
              [.09,.022,.017,-.154],[.1,.015,.011,-.15]],10,.68);
          }else{
            orb(trunk,bronze,0,.406,.141,.017,.021,.009,0,0,0,8,5);
            orb(trunk,bronze,0,.06,.174,.022,.021,.01,0,0,0,8,5);
            orb(trunk,cream,0,.061,.185,.013,.013,.007,0,0,0,8,4);
            cushion(trunk,cloth,0,.062,-.197,.039,.045,.032);
          }
        }
      }else{
        if(graduate)academicHood();
        const shirt=coat?0x82b8d2:cream;
        const shirtFace=(x,y)=>frontPanel(x,y)+.006+.005*smooth((y-.359)/.064);
        if(near){
          // Follow the notched front with a shaped inset. A soft roll
          // eases into the collar rather than ending in a stiff ledge.
          const rows=[[tux?.166:.207,.005],[.245,tux?.048:.031],[.298,.069],
            [.329,.079],[.37,.096],[.403,.102],[.427,.087],[.447,.071],[.454,.052]];
          for(let j=0;j<rows.length;j++){
            const [h,w]=rows[j];
            for(let i=-5;i<=5;i++){
              const x=w*i/5,k=K.length;
              point(trunk,x,h,shirtFace(x,h),shirt);
              if(j&&i>-5)I.push(k-12,k-11,k-1,k-1,k-11,k);
            }
          }
          if(!graduate)binding(coat?0x709fb9:0xebe2dc,[[0,.238],[0,.298],[0,.369],[0,.403]],.006,
            (x,y)=>shirtFace(x,y)+.002);
        }else loft(trunk,shirt,[[tux?.181:.217,.004,.006,.139],[.36,.092,.042,.11],
          [.412,.093,.05,.1],[.431,.084,.044,.095],[.44,.058,.028,.079]]);
        const facing=near?[
          [.425,.092,.104,0,0,shirt,.016],[.463,.098,.109,0,0,shirt,.022],
          [.476,.089,.104,0,0,shirt,.022],[.484,.069,.081,0,0,shirt,.025],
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
                coat?offset<0?0x618da6:0xacd4e3:offset<0?0xe0d5d4:0xfffdf6);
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
        function lapel(s){
          const rows=[
            [tux?.166:.207,0,.009],[.238,tux?.035:.018,tux?.059:.045],
            [.285,tux?.059:.048,tux?.094:.083],[.33,.073,.126],
            [.362,.081,.151],[.375,.086,.135],[.382,.088,.121],
            [.398,.088,.146],[.421,.082,.131],[.442,.067,.109],[.455,.059,.091]
          ];
          const face=(x,y)=>frontPanel(x,y)+.015;
          const fold=coat?[0x839aaa,0xc0d0dc,0xfdfcf6,0xd7e6ed,0x8699b0]:
            [0x111324,0x1a1f31,0x2a2d46,0x151729,0x44475e];
          const span=[0,.09,.28,.968,1];
          for(let j=0;j<rows.length;j++){
            const [h,l,r]=rows[j];
            for(let k=0;k<5;k++){
              const x=s*lerp(l,r,span[k]);
              const y=h+.011*span[k]*smooth((h-.265)/.077)*smooth((.442-h)/.036);
              const z=face(x,y)+(k===2?.006:k===0?-.005:k>=3?-.008:0);
              point(trunk,x,y,z,fold[k]);
              if(j&&k)joinFold(s);
            }
          }
        }
        for(const s of [-1,1]){
          if(tux){
            // Notched satin lapels, pocket square and boutonnière.
            if(near)lapel(s);
            else loft(trunk,0x181e32,[[.171,.003,.005,.15,s*.004],[.26,.019,.012,.145,s*.055],
              [.361,.036,.02,.119,s*.117],[.383,.021,.019,.116,s*.104],
              [.395,.029,.021,.108,s*.114],[.452,.014,.01,.084,s*.079]],8);
          }else if(coat){
            if(near)lapel(s);
            else loft(trunk,trim,[
              [.206,.003,.006,.152,s*.004],[.269,.019,.01,.151,s*.041],
              [.368,.042,.019,.124,s*.112],[.387,.022,.017,.118,s*.092],
              [.398,.031,.02,.109,s*.115],[.457,.022,.015,.083,s*.087],
              [.475,.012,.01,.074,s*.067]
            ],near?10:7,.64);
            if(mid){
              if(!near)arc(trunk,0xb5c7d2,[s*.009,.216,.158],[s*.101,.304,.16],[s*.145,.366,.13],.004);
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
          if(near)collar(s);
          else if(mid&&!coat){
            loft(trunk,0xfffdf5,[[.374,.003,.004,.144,s*.077],[.415,.029,.009,.146,s*.058],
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
              for(const y of [.249,.296,.343])orb(trunk,trim,0,y,shirtFace(0,y)+.003,.005,.006,.005,0,0,0,7,4);
              binding(trim,[[-.027,-.037],[-.011,-.023],[-.005,.007],[-.005,.163]],.0028,
                (x,y)=>.147-.074*y-2.2*x*x);
              for(const s of [-1,1]){
                const welt=[[s*.063,.052],[s*.098,.06],[s*.139,.07]];
                binding(0x1a2239,welt,.009,(x,y)=>frontPanel(x,y)+.0035);
                binding(0x424c67,welt,.0022,(x,y)=>frontPanel(x,y)+.006);
                binding(0x4e5871,[[s*.047,.165],[s*.071,.234],[s*.096,.281]],.00125,
                  (x,y)=>frontPanel(x,y)+.0031);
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
              [.035,.174,.138,0,0,base],[.043,.179,.145,0,0,stole],
              [.046,.179,.145,0,0,bronze],[.05,.179,.145,0,0,stole],
              [.067,.176,.144,0,0,stole],[.071,.176,.144,0,0,bronze],
              [.074,.176,.144,0,0,stole],[.078,.16,.139,0,0,base]
            ]:[[.025,.193,.153],[.037,.194,.156],[.08,.174,.147],[.088,.165,.141]],near?32:10);
          }else{
            if(near){
              for(const y of [.264,.314,.364,.414])orb(trunk,cream,0,y,shirtFace(0,y)+.003,.005,.006,.004,0,0,0,7,4);
              // An ID card sits on the cloth, with a clip above the
              // laminated header. The two pens slip behind the pocket.
              const id=(x,y)=>frontPanel(x,y)+.008;
              const line=(tone,x,z,y,r)=>binding(tone,[[x,y],[(x+z)/2,y],[z,y]],r,id);
              const top=.233;
              line(navy,-.13,-.055,top,.026);
              const card=(x,y)=>id(x,y)+.006;
              binding(0xf5f8fa,[[-.127,top],[-.093,top],[-.058,top]],.022,card);
              const print=(x,y)=>card(x,y)+.005;
              binding(0x236f92,[[-.127,.247],[-.093,.247],[-.058,.247]],.005,print);
              binding(0x70a8c4,[[-.121,.227],[-.105,.227]],.009,print);
              for(const y of [.223,.233])binding(navy,[[-.098,y],[-.069,y]],.002,print);
              binding(silver,[[-.093,.249],[-.093,.277]],.0043,print);
              for(const [x,y,c] of [[.083,.266,navy],[.101,.253,red]]){
                binding(c,[[x+.003,.181],[x,.232],[x-.001,y]],.0054,(x,h)=>frontPanel(x,h)+.006);
                binding(silver,[[x-.005,y-.018],[x-.005,y-.003],[x-.001,y]],.0019,(x,h)=>frontPanel(x,h)+.009);
              }
              patchFront([[.15,.027,.134,trim],[.157,.038,.153,0xe3eaf0],
                [.192,.038,.153,0xe3eaf0],[.194,.038,.153,0xa7bac8],
                [.2,.038,.154,0xbacdd7],[.203,.034,.142,trim]],2.18,.095);
              binding(trim,[[0,-.101],[0,-.041],[0,.038],[0,.079],[0,.126],[0,.166],[0,.204]],.0044,
                (x,y)=>frontPanel(x,y)+.0028);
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
          for(let i=0;i<(tux||graduate?2:3);i++){
            const y=graduate?.14-i*.082:.147-i*.069,tone=coat?silver:bronze;
            if(near){
              const z=graduate?i?.147:.136:frontPanel(0,y)+.006;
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
        // Let the inner folds flatten beside a narrow torso. Preserve
        // the outer silhouette and the rim where both sleeves meet.
        const ease=!masculine&&bone===limbs[s>0?1:0].lower?
          (puff?.0078:hoodie?.0059:0):0;
        if(elbow){
          const ring=elbow>0?0:rows.length+elbow;
          radial.push([start/3+ring*sides,abs(elbow)*sides,0,s,elbow>0?1:-1]);
        }
        if(elbow>=0)(sleeveCaps??=[]).push([start/3,P.length/3,s]);
        for(let i=0;i<sides;i++){
          const x=s*sin(i*TAU/sides),z=cos(i*TAU/sides);
          for(let j=0;j<rows.length;j++){
            const p=start+3*(j*sides+i),row=rows[j];
            const under=smooth((-x+.16)/1.028);
            const elbowFold=bone===limbs[s>0?1:0].upper?smooth(1-abs(row[0]+.205)/.063):smooth(1-abs(row[0])/.07);
            if(finish)finish[2*p/3+1]=Math.round(136*under+66*elbowFold*max(0,z));
            if(ease)P[p]+=s*ease*under*smooth((.026-row[0])/.078);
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
          else if(near&&bridal)capSleeve(a);
          else{
            const w=bridal?.084:masculine?.074:.069,edge=bridal?cream:letters,rim=bridal?cream:cuff;
            const band=near?[
              [-.093,.035,.036,0,0,rim],[-.13,w-.006,w-.005,0,0,rim],[-.128,w,w,0,0,rim],
              [-.123,w+.001,w+.001,0,0,rim],[-.122,w+.001,w+.001,0,0,edge],
              [-.107,w+.002,w+.002,0,0,edge],[-.105,w,w]
            ]:[[-.129,w-.003,w-.002,0,0,rim],[-.124,w,w,0,0,edge],[-.104,w,w]];
            if(casual){
              for(const row of band){row[6]=-.006;row[7]=.003}
              band.push([-.1,w+.001,w+.001,0,0,cuff,-.006,.002],
                [-.098,w+.002,w+.002,0,0,edge,-.006,.002],
                [-.094,w+.002,w+.002,0,0,cloth,-.006,.002]);
              sleeve(a.upper,s,[...band,
                [-.086,.076,.077,0,-s*.001,cloth,-.008,-.001,.001],
                [-.061,.077,.079,0,-s*.002,cloth,-.006,-.002,-.002],
                [-.029,.08,.081,0,-s*.004,cloth,-.006,-.003],
                [.002,.078,.081,0,-s*.008,cloth,-.008],
                [.019,.074,.078,0,-s*.012,cloth,-.009],
                [.033,.066,.071,0,-s*.015,cloth,-.006],
                [.045,.05,.059,0,-s*.027,cloth,-.008],
                [.055,.031,.041,0,-s*.044,cloth,-.006],
                [.06,.015,.025,0,-s*.061,cloth,-.004]],16);
            }
            else loft(a.upper,base,[...band,[-.068,w+.002,w+.004],[-.024,w+.005,w+.008,0,-s*.003],
              [.003,.076,.082,0,-s*.008],[.021,.069,.073,0,-s*.015],
              [.035,.052,.058,0,-s*.029],[.043,.029,.036,0,-s*.042]],near?12:6);
          }
          if(sundress&&near&&s>0){
            loft(a.lower,bronze,[[-.193,.028,.035],[-.19,.034,.038],[-.181,.035,.039],
              [-.178,.029,.036]],10,1,false);
            stamp(a.lower,bead,.035,-.186,.002,.006,.009,.008,cream);
            orb(a.lower,[0x59a5ed,0x46decd,0xc786da,0xec9676][features],
              .037,-.186,.002,.005,.006,.006,0,0,0,7,4);
          }else if(near&&bridal&&s>0){
            for(let i=0;i<12;i++){
              const t=i*TAU/12;
              orb(a.lower,i===2?bronze:cream,.034*sin(t),-.183+.003*sin(t),.037*cos(t),.009,.009,.009,0,0,0,6,4);
            }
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
          sleeve(a.upper,s,[[-.23,.024,.026,-.003],[-.212,.056,.058,-.002],
            [-.194,.065,.066,-.002,0,cloth,.004,.008],[-.174,.069,.07,-.001,0,cloth,.002,.008,-.002],
            [-.16,.07,.071,0,0,cloth,-.006,.002,.003],[-.15,.066,.067,0,0,cuff,-.009,-.003,-.003],
            [-.141,.068,.069,0,0,cloth,-.01,-.004,-.002],[-.125,.073,.074,0,0,cloth,-.009,-.006,.003],
            [-.109,.072,.074,0,0,cloth,-.005,-.002],[-.102,.073,.075,0,0,cuff,-.004],
            [-.099,.073,.075,0,0,highlight,-.004],[-.095,.073,.075,0,0,highlight,-.004],
            [-.093,.073,.075,0,0,cloth,-.004],[-.073,.073,.076,0,-s*.001],
            [-.032,.079,.081,0,-s*.003,cloth,-.005],
            [-.005,.081,.083,0,-s*.006,cloth,-.009],[.013,.077,.082,0,-s*.01,cloth,-.009],
            [.03,.07,.075,0,-s*.016,cloth,-.008],[.044,.053,.063,0,-s*.026,cloth,-.008],
            [.054,.033,.042,0,-s*.043,cloth,-.006],[.059,.017,.025,0,-s*.058,cloth,-.004]],14,3);
          // Turn the ribbing back inside the cuff, then let the fleece
          // ease out over it without a separate cap across the wrist.
          sleeve(a.lower,s,[[-.191,.026,.026,0,0,cuff],[-.202,.047,.047,0,0,cuff],
            [-.198,.054,.054,0,0,cuff],[-.191,.056,.056,0,0,cuff],
            [-.19,.056,.056,0,0,highlight],[-.184,.058,.058,0,0,highlight],
            [-.183,.058,.058,0,0,cuff],[-.16,.061,.061,0,0,cuff,.002],
            [-.155,.066,.067,0,0,cloth,.004],[-.14,.069,.07,0,0,cloth,.006,.002],
            [-.128,.065,.066,0,0,cloth,.008,.004,-.004],[-.116,.069,.07,0,0,cloth,.007,.004,.002],
            [-.081,.068,.069],[-.05,.069,.071,-.001,0,cloth,.003,-.004,.003],
            [-.037,.067,.068,-.001,0,cloth,.003,-.004,-.004],
            [-.023,.067,.068,-.001,0,cloth,-.006,.007,.002],
            [.003,.064,.065,-.002],[.027,.051,.054,-.004],[.045,.024,.029,-.004]],14,-4);
        }else if(near&&puff){
          // Share a stitch ring between adjacent down panels, letting
          // the compressed parts run obliquely around the arm.
          sleeve(a.upper,s,[[-.233,.032,.035,-.004],[-.212,.067,.068,-.003],
            [-.191,.082,.083,-.002,0,cloth,.002,.008],[-.153,.092,.093,0,0,cloth,-.006,.009],
            [-.124,.09,.09,0,0,cloth,-.011,.008],[-.107,.082,.082,0,0,cuff,-.013,.007],
            [-.094,.089,.09,0,0,cloth,-.012,.006],[-.073,.097,.097,0,0,cloth,-.01,.006],
            [-.033,.098,.098,0,-s*.003],[.006,.093,.094,0,-s*.007,cloth,-.005],
            [.032,.082,.082,0,-s*.013,cloth,-.007],[.044,.059,.062,0,-s*.032,cloth,-.006],
            [.051,.027,.039,0,-s*.05]],16,3);
          sleeve(a.lower,s,[[-.195,.026,.026,0,0,cuff],[-.208,.054,.054,0,0,cuff],
            [-.193,.059,.059,0,0,cuff],[-.19,.06,.06,0,0,cream],
            [-.181,.063,.063,0,0,cream],[-.177,.067,.068,0,0,cuff],
            [-.172,.074,.075,0,0,cloth,.004],
            [-.153,.082,.083,0,0,cloth,.007,.003],[-.121,.081,.082,0,0,cloth,.01,.004],
            [-.102,.073,.074,0,0,cuff,.013,.005],[-.09,.08,.081,0,0,cloth,.012,.005],
            [-.067,.085,.085,0,0,cloth,.007,.003],[-.025,.083,.084,-.001],
            [.002,.079,.079,-.002],[.025,.066,.068,-.004],
            [.042,.044,.047,-.005],[.052,.019,.022,-.005]],16,-4);
        }else if(puff){
          // Gather the sleeve into a pressure seam on each segment.
          // The lining and both baffles meet at the same narrow ring.
          for(const limb of [a.upper,a.lower]){
            const upper=limb===a.upper,w=upper?.092:.079;
            const rows=upper?[[-.218,.071,.07]]:[
              [-.208,.046,.046,0,0,cuff],[-.195,.063,.064,0,0,cuff]
            ];
            rows.push([upper?-.205:-.184,w,w],[-.154,w+.005,w+.003],[-.112,w,w],
              [-.102,w*.847,w*.84],[-.09,w,w],[-.039,w+.005,w+.003],[.003,w,w]);
            if(upper)rows.push([.027,.082,.084,0,-s*.008],[.043,.064,.061,0,-s*.017],[.055,.034,.036,0,-s*.032]);
            else rows.push([.025,.059,.059]);
            limbShape(limb,cloth,rows);
          }
        }else{
          const wide=graduate?.006:0;
          const elbow=near?[[.016,.056,.057,-.003],[.035,.042,.043,-.003],[.047,.019,.022,-.004]]:[[.039,.046,.046]];
          const top=near?[[-.093,.066+wide,.067+wide],[-.062,.069+wide,.073+wide],
            [-.028,.076+wide,.08+wide,0,-s*.003],[-.008,.078+wide,.082+wide,0,-s*.005],
            [.013,.076,.081,0,-s*.008,base,-.004],[.031,.069,.074,0,-s*.015,base,-.004],
            [.044,.055,.063,0,-s*.023,base,-.007],[.052,.039,.047,0,-s*.037,base,-.008],
            [.055,.019,.029,0,-s*.049]]:[[-.067,.068+wide,.071+wide],[-.018,.076+wide,.08+wide,0,-s*.004],
            [.01,.074,.079,0,-s*.01],[.029,.061,.067,0,-s*.021],[.044,.036,.045,0,-s*.038]];
          if(near)sleeve(a.upper,s,[
            [-.227,.026,.03,-.003],[-.211,.054,.055,-.002],[-.193,.06,.061,-.001],
            [-.174,.063,.064,0,0,base,-.007,.006,-.002],
            [-.156,.061,.063,0,0,base,-.008,.008,-.003],
            [-.136,.064,.066,0,0,base,-.006,.001,.002],...top
          ],14,3,base);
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
              [-.004,.059,.06,-.002],...elbow],14,-4,base);
            else limbShape(a.lower,base,[[-.18,.045,.045],[-.166,.059,.059],
              [-.148,hoodie?.068:.06,hoodie?.067:.061],[-.113,.064,.065],
              [-.061,.067,.067],[-.008,.063,.064],...elbow]);
            if(near){
              // Turn the edge in towards the wrist and dye the stripe
              // directly on the cuff to keep it continuous at grazing angles.
              const band=tux?[[-.209,.04,.041,0,0,cream],[-.207,.045,.046,0,0,cream],
                [-.198,.047,.047,0,0,cream],[-.199,.053,.053],[-.195,.055,.055]]:
                [[-.202,.047,.047],[-.198,.054,.054]];
              if(coat)band.push([-.19,.055,.056,0,0,0xf8ffff],[-.186,.056,.057,0,0,trim]);
              loft(a.lower,trim,[[-.191,.026,.026],...band,[-.163,.058,.059],[-.156,.054,.056]],14,.938,false);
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
          if(near)(wrists??=[]).push([P.length/3,20,0,0,0,-.245]);
          limbShape(a.lower,skin,[[-.25,.018,.02],[-.24,.0245,.028],[-.222,.026,.032],[-.189,.031,.034]]);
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
          const edges=[.04,.0203,.0005,-.0182,-.035];
          const wrist=vertex(0,.025,.001,.04);
          wrists.push([wrist+1,39,s,0,0,0]);
          const pad=[[.015,.017,.021,0],[.006,.019,.024,0],
            [-.007,.0198,.026,.072],[-.029,.021,.036,.31],
            [-.046,.02,.04,.661],[-.06,.016,.04,1]];
          // Arch the knuckles across the palm, dropping the little finger
          // closer to the thumb. Fan the pad of the thumb from the wrist.
          const arch=u=>.0086-.0068*u*u-.0017*u;
          let palm,thumb;
          for(let row=0;row<pad.length;row++){
            const [y,w,d,t]=pad[row],ring=[];
            for(let i=0;i<26;i+=row<3?2:1){
              const q=i<13?i:25-i,u=q/6-1;
              const f=min(3,Math.floor(q/3)),v=q/3-f;
              const arc=(q+.5)*PI/13,notch=1-sin(PI*v);
              const thenar=row===3?smooth(1-q/4):0;
              const z=lerp(.001+d*cos(arc),lerp(edges[f],edges[f+1],v),t)-.002*thenar;
              const width=lerp(w*sin(arc),w*(1-.311*notch-.312*u**6),t*t);
              const cup=lerp(.0004,arch(u),t)-.0045*thenar;
              const x=(i<13?width:-width)+s*cup;
              const back=s*x>0,crest=t*(1-notch);
              const shade=t*(.228*notch+.091*u*u)+(back?.069*crest:.187*smooth(t*1.8));
              ring.push(vertex(x+s*(back?.0009*crest:0),y+t*(.005*u+.007*u*u+.0015*notch)-.006*thenar,z,shade));
              if(back)finish[finish.length-1]=Math.round(97*crest);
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
          // Relax the fingers in a cascade. Roll each section along the
          // tangent so the joints turn without flattening the fingertip.
          const fingers=[[-.059,-.111,.013,.0027],[-.06,-.119,.017,.001],
            [-.058,-.112,.02,-.0008],[-.051,-.097,.019,-.003]];
          // Distance, girth, curl and local slope at the knuckles and pads.
          const taper=[[.147,1.033,.025,.159],
            [.417,1.017,.093,.645],[.558,.986,.249,1.172],[.73,.967,.471,1.49],
            [.849,.931,.698,1.94],[.933,.768,.876,1.992],[.981,.438,.97,2]];
          for(let f=0;f<4;f++){
            const i=f*3,half=(edges[f]-edges[f+1])*.5,z0=edges[f]-half;
            let prev=palm.slice(i,i+4).concat(palm.slice(22-i,26-i));
            const [y0,y1,bend,fan]=fingers[f],x0=arch(f*.5-.75);
            for(const [t,r,curl,slope] of taper){
              const ring=[],w=half*r,tilt=atan2(bend*slope,y0-y1);
              const y=lerp(y0,y1,t),z=z0+fan*t,dx=cos(tilt),dy=sin(tilt);
              for(let j=0;j<8;j++){
                const angle=TAU*(j+.5)/8,side=cos(angle);
                const x=sin(angle)*w*(1.199-.166*t);
                const knuckle=t===.417||t===.73;
                const shade=(.362-.25*t)*abs(side)+.115*t+(x*s<0?.097:0)+(knuckle?.047:0);
                ring.push(vertex(x*dx+s*(x0-bend*curl),y-s*x*dy,z+side*w,shade));
                if(s*x>.8*w){
                  if(t>.8&&t<.97)glaze(skin,t>.91?cream:0xffbbad,t>.91?.31:.22,1.034);
                  finish[finish.length-1]=knuckle?57:t>.8?96:19;
                }
              }
              join(prev,ring);prev=ring;
            }
            cap(prev,vertex(s*(x0-bend),y1,z0+fan,.153));
          }
          const thumbStart=P.length/3;
          // Fan the thumb out from the heel and turn it in at the tip.
          for(const [y,z,x,w,d,tilt] of [[-.028,.036,.003,.013,.014,.976],
            [-.04,.044,.006,.012,.012,.559],[-.05,.048,.009,.0116,.0118,.277],
            [-.058,.049,.011,.0114,.0116,.034],[-.066,.047,.013,.0098,.0099,-.241],
            [-.071,.045,.014,.0065,.0065,-.3]]){
            const ring=[],dy=d*sin(tilt),dz=d*cos(tilt);
            for(let j=0;j<8;j++){
              const angle=TAU*j/8,side=cos(angle);
              ring.push(vertex(w*sin(angle)-s*x,y+dy*side,z+dz*side,.23-.2*side));
              if(y<-.054&&side>.69)glaze(skin,cream,y<-.07?.34:.217);
            }
            join(thumb,ring);thumb=ring;
          }
          cap(thumb,vertex(-s*.014,-.073,.044,.16));
          (fingerSpans??=[]).push([a,wrist,thumbStart,P.length/3]);
        }else{
          // At middle distance carry the same finger lengths and resting
          // curl on the existing palm bone. A raised hand keeps its thumb
          // even when the whole outfit is batched into one draw.
          loft(a.palm,skin,[[-.061,.014,.038,.003,s*.005],[-.033,.021,.041,.005],
            [.004,.021,.026],[.025,.016,.019]],5);
          const tips=[-.111,-.119,-.112,-.097];
          for(let f=0;f<4;f++){
            const z=.0305-f*.0187,w=.0102-f*.0005,y=tips[f];
            loft(a.palm,skin,[[y,.005,w*.52,z+.0025-.0017*f,-s*(.008+f*.003)],
              [y+.013,.009,w*.92,z+.0015-.001*f,-s*(.001+f*.002)],
              [-.046,.012,w*1.08,z,s*.004]],4,.8,true,false);
          }
          loft(a.palm,skin,[[-.073,.006,.006,.045,-s*.014],[-.054,.012,.012,.049,-s*.011],
            [-.029,.014,.015,.036,-s*.005],[-.011,.011,.012,.02,-s*.002]],4,.9,true,false);
        }
        if(varsityTop)sprintLeg(a);
        else if(sport){
          if(near)bareLeg(a);
          else midThigh(a);
          // Give the shorts a flared, bound edge. The calf sits behind
          // the shin and tapers into the rib of the striped crew sock.
          const count=near?14:6,start=P.length;
          const shorts=[...(near?[[-.153,.058,.061,-.001]]:[]),
            [-.156,.084,.09,-.001,0,cloth],[-.149,.086,.091,-.001,0,cloth],
            [-.147,.086,.091,-.001],...(near?[[-.109,.088,.095,-.006]]:[]),
            [-.083,.089,.103,-.016,-s*.004],
            ...(near?[[-.061,.086,.09,-.004],[-.051,.086,.09,-.004],[-.006,.084,.087,-.003]]:[]),[.031,.077,.077,-.003,-s*.004]];
          loft(a.thigh,pants,shorts,count,.89,!near,!near,near?s:0);
          if(near){
            trouserRise(a,count);
            raceTape(a.thigh,start,count,3,shorts.length-1,s);
          }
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
      if(!near)shapeShoe(a.s,first,leather);
    }
    // Fit the sole, vamp, laces and heel counter to one shoe last. Keep
    // both toe and heel contact heights and lengths used by soleHeight.
    function shapeShoe(side,first,leather){
      const width=(masculine?.829:.761)*(leather||bridal?.945:1);
      for(let k=first;k<P.length;k+=3){
        const y=P[k+1],z=P[k+2],inStep=smooth((y+.038)/.055);
        const heel=smooth((.035-z)/.088),toe=smooth((z-.089)/.062);
        const arch=smooth(1-abs(z-.008)/.074);
        const inside=smooth(-side*P[k]/.044);
        const shape=width*(1-.174*heel-.153*toe-.154*arch*inside);
        P[k]=P[k]*(shape+(1-shape)*.48*inStep)-side*.0053*toe*smooth((y+.09)/.035);
        const face=smooth((z-.004)/.048);
        if(near){
          const collar=smooth((y+.032)/.041);
          const bevel=smooth((y+.0859)/.015)*smooth((-.043-y)/.024);
          P[k+1]+=(leather?.005:.011)*inStep*face+.0031*bevel*(toe+heel)-
            collar*(1-face)*(.013-.004*heel)-.004*toe*smooth((y+.065)/.016);
        }else P[k+1]+=.009*inStep*face-.004*toe*smooth((y+.061)/.02);
      }
    }
    function shoePanels(a,leather){
      const k=a.shoe,sneaker=!leather&&!bridal;
      const rubber=leather?0x211f29:bridal?0xcbac85:outfit===7?0x66738c:0x85828a;
      const welt=leather?0x372a2b:outfit===7?0xeaf0fa:sole,upper=leather?0x483a40:bridal?0xfff5e2:0xfffcf5;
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
      if(!near){
        loft(k,rubber,[[-.0905,.0755*.79,.1175*.71,.034],[-.085985,.0755*.998,.1175*.996,.034],
          [-.082,.072,.114,.034,0,welt],[-.073,.064,.106,.034,0,welt]],8,.51);
        loft(k,upper,[[-.078,.069,.114,.034],[-.039,.066,.11,.03],[.024,.049,.065,-.006]],6,.76);
        if(mid&&sneaker)bar(k,cuff,[-.031,.003,-.073],[.031,.003,-.073],.011,4);
        return;
      }
      const first=P.length,runner=outfit===7,winter=outfit===2,lab=outfit===6;
      const leatherTone=graduate?0x573c40:0x333849;
      const body=leather?leatherTone:bridal?0xfff6ee:winter?0xc3d0e1:0xfafcff;
      const band=leather?0x24202d:bridal?0xebc699:lab?0x899fb4:winter?0x36435c:cuff;
      const lining=leather?0x14131c:bridal?0xd8b89c:0x354257;
      const shadow=leather?0x211e2b:bridal?0xecd5be:winter?0x657c96:0xd0d9e5;
      // The two contact heights and toe/heel lengths match soleHeight.
      // The panel coordinates begin after three rows of rubber.
      const m=shoeSides,start=first+3*m*3;
      loft(k,body,[
        [-.0905,.0755*.79,.1175*.71,.034,0,rubber],[-.085985,.0755*.998,.1175*.996,.034,0,rubber],
        [-.083,.0745,.1167,.034,0,rubber],[-.082,.074,.116,.034,0,welt],
        [-.0705,.073,.115,.034,0,welt],[-.068,.069,.113,.034,0,shadow],
        [-.057,.068,.108,.032],[-.047,.065,.097,.024],[-.03,.061,.084,.013],
        [-.012,.057,.073,.001],[.002,.053,.064,-.003,0,band],
        [.008,.049,.057,-.004,0,band],[.01,.044,.05,-.003,0,band],
        [.007,.036,.042,-.002,0,lining],[-.006,.026,.031,0,0,lining]
      ],m,shoePower,!sneaker,false);
      shapeShoe(a.s,first,leather);
      // Turn the contact rim into a continuous tread. The shallower
      // alternating grooves remain above the flat, planted perimeter.
      if(sneaker){
        const base=first/3;
        let prev;
        for(let j=1;j<m/2;j++){
          const left=base+j,right=base+m-j,y=j%2?-.0892:-.0905;
          const row=[left],tread=j%2?rubber:0x556176;
          for(const t of [.16,.5,.84]){
            row.push(P.length/3);
            point(k,lerp(P[3*left],P[3*right],t),y,P[3*left+2],tread);
          }
          row.push(right);
          for(let i=0;i<4;i++){
            if(!prev)I.push(base,row[i+1],row[i]);
            else I.push(prev[i],prev[i+1],row[i],prev[i+1],row[i+1],row[i]);
            if(j===m/2-1)I.push(row[i],row[i+1],base+m/2);
          }
          prev=row;
        }
      }
      // Sample the same diagonal as the instep. The panel coordinates
      // run in half-steps around the shoe and in rows up the tongue.
      function surface(u,h,lift){
        const column=u*m/12,i=Math.floor(column),t=column-i,j=Math.floor(h),r=h-j;
        const stride=m*3,b=start+j*stride;
        const p=b+3*((m+i)%m),q=b+3*((m+i+1)%m);
        function at(d){
          return t+r<=1?P[p+d]*(1-t-r)+P[q+d]*t+P[p+stride+d]*r:
            P[q+stride+d]*(t+r-1)+P[q+d]*(1-r)+P[p+stride+d]*(1-t);
        }
        const x=at(0),z=at(2);
        return [x*(1+lift*18),at(1)+lift*(.39+max(0,z)*5.5),z+(z-.016)*lift*11];
      }
      function panel(tone,columns,lift=.001,top=tone,layers=1){
        const first=P.length/3,width=layers+1;
        for(const [u,low,high,tip=u] of columns){
          const a=P.length/3;
          for(let j=0;j<=layers;j++){
            const t=j/layers;
            point(k,...surface(lerp(u,tip,t),lerp(low,high,t),lift),j===layers?top:tone);
          }
          if(a>first)for(let f=a;f<a+layers;f++){
            I.push(f-width,f,f-width+1,f,f+1,f-width+1);
          }
        }
      }
      if(bridal){
        // Fold the same satin as the sash towards a small gold clasp.
        panel(0xd9a464,[[-2,3.2,3.4],[-1.5,4.17,4.43],[-1,4.86,5.16],[-.5,4.93,5.25],[0,5.02,5.37],
          [.5,4.93,5.25],[1,4.86,5.16],[1.5,4.17,4.43],[2,3.2,3.4]],.0014,0xffdfaa);
        const bow=[[-1,4.86,5.2],[-.82,4.68,5.19],[-.5,4.83,5.2],[0,5.04,5.2],[.5,4.83,5.2],[.82,4.68,5.19],[1,4.86,5.2]];
        panel(cuff,bow,.0027,highlight);
        panel(highlight,bow.map(([u,low,fold])=>[u,fold,2*fold-low]),.0027,cloth);
        stamp(k,bead,...surface(0,5.2,.0046),.009,.008,.009,bronze,.315,.28,.32);
        return;
      }
      // Turn each strip up over the ridge at the centre of the tongue.
      function lace(width,y,h,slope=0){
        return [-1,-.5,0,.5,1].map(t=>{
          const v=y+.118*(1-t*t)+slope*t;
          return [width*t,v,v+h];
        });
      }
      if(leather){
        // Light rolls across a polished toe, ending at the cap seam.
        for(let i=-2;i<=2;i++)glaze(body,0xe0e4ff,i===-1?.053:i===0?.037:.008,1,start+3*(4*m+(m+2*i)%m));
        panel(shadow,[[-2,2.6,2.72],[-1.5,3.03,3.16],[-1,3.6,3.74],[-.5,3.71,3.85],[0,3.78,3.92],
          [.5,3.71,3.85],[1,3.6,3.74],[1.5,3.03,3.16],[2,2.6,2.72]],.0015);
        if(graduate){
          panel(0x32232a,[[-2,3,3.59],[-1.5,4,4.58],[-1,4.81,5.43],[-.5,4.96,5.55],[0,5.02,5.62],
            [.5,4.96,5.55],[1,4.81,5.43],[1.5,4,4.58],[2,3,3.59]],.0017,0x613d42);
          panel(0xbe8647,[[-.62,5.07,5.29],[0,5.18,5.4],[.62,5.07,5.29]],.0029,0xffdf95);
        }else{
          panel(0x222734,[[-.83,4.11,6.82],[-.5,4.14,6.91],[0,4.19,7],
            [.5,4.14,6.91],[.83,4.11,6.82]],.001,body,4);
          for(let i=0;i<4;i++)panel(0x121323,lace(.78,4.38+i*.51,.137),.0025);
        }
        return;
      }
      const casual=lab||outfit===1,stripe=lab?0x93adbf:cloth;
      const tongue=winter?0x587399:runner?0x55647e:lab?0xacc4d3:0xaeaec0;
      // Let the quarter sweep up into a coloured heel counter. The
      // reflective chevron stays visible from the walking camera.
      const edge=runner?2.77:winter?3.1:3.47;
      const curve=casual?[[3.3,4.6,4.91],[3.5,4.47,5.58],[4,4.04,6.16],
        [4.5,3.8,6.32],[5,3.69,6.4],[5.5,3.52,6.51],[6,3.41,6.54]]:
        [[1.63,2.27,2.38],[2,2.51,2.94],[2.5,2.81,3.72],[3,3.05,runner?4.61:4.15],
          [3.5,3.19,runner?5.06:5.18],[4,edge,5.94],[4.5,edge-.11,6.29],
          [5,edge-.14,6.49],[5.5,edge-.18,6.53],[6,edge-.2,6.56]];
      panel(lab?0x627f97:cuff,[...curve,...curve.slice(0,-1).reverse().map(([u,a,b])=>[12-u,a,b])],.0017,stripe,4);
      panel(sole,[[5.4,5.07,5.39],[5.5,5.02,5.35],[6,4.74,5.08],[6.5,5.02,5.35],[6.6,5.07,5.39]],.0036);
      panel(band,[[5.75,5.91,7.71],[6,5.87,7.85],[6.25,5.91,7.71]],.0033,stripe,3);
      const toeSeam=winter?0x94a5b9:runner?0xa0aec0:0xc9d1da;
      panel(toeSeam,[[-1.91,2.57,2.68],[-1.5,2.99,3.15],[-1,3.38,3.54],[-.5,3.62,3.76],
        [0,3.71,3.87],[.5,3.62,3.76],[1,3.38,3.54],[1.5,2.99,3.15],[1.91,2.57,2.68]],.0013);
      for(const side of [-1,1]){
        const trim=[[.84,3.88,6.89,.81],[1,3.76,6.79,1.04],[1.22,3.72,6.17,1.22]];
        panel(winter?0x8597ae:0xd5e2ee,side>0?trim:trim.reverse().map(([x,y,h,t])=>[-x,y,h,-t]),.001,body,4);
        if(runner){
          for(let j=0;j<3;j++){
            const x=.92*side,y=4.26+j*.98;
            panel(0x7788a2,[[x-.096,y-.06,y+.226],[x,y-.12,y+.304],[x+.096,y-.06,y+.226]],.0022);
          }
          const trail=[[2.65,3.42,3.56],[3,3.83,4.12],[3.5,4.36,4.65],[4,4.89,5.03]];
          panel(0xe1ecf6,side>0?trail:trail.reverse().map(([u,y,h])=>[-u,y,h]),.0029);
        }
      }
      // The five columns follow the crown of the instep at every lace.
      panel(tongue,[[-.86,3.99,6.91,-.83],[-.5,4.08,7],[0,4.14,7.07],[.5,4.08,7],[.86,3.99,6.91,.83]],.0012,band,4);
      if(casual){
        for(let i=0;i<4;i++)panel(0xc9d8eb,lace(.88,4.22+i*.64,.24),.0027,0xffffff);
      }else{
        panel(0xd2ddef,lace(.89,4.23,.214),.0026,0xffffff);
        for(let i=0;i<2;i++){
          const y=4.74+i*.99;
          panel(0xb7c5df,lace(.89,y,.213,-.48),.0028,0xffffff);
          panel(0xe1eaf7,lace(.89,y,.213,.48),.0037,0xffffff);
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
      if(hood||sport||outfit===1&&!sundress)kitLetters(letters,sport?.257:hood?.211:.23);
      if(puff)band(trim,[-.008,-.026,.008,-.026,-.008,.395,.008,.395],0,.151);
      if(sport)kitBib();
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
      if(bag===2){
        const x=puff?-.216:-.194;
        loft(trunk,0x955737,[[-.089,.048,.1,-.066,x],[-.068,.059,.117,-.066,x],
          [.048,.059,.119,-.066,x],[.058,.063,.123,-.066,x,0xe2ae71],
          [.12,.053,.115,-.066,x,0xe2ae71]],6,.48);
        sling(x,puff?.028:formal||coat?.023:.01,hood||puff?.053:.01,puff?.023:0);
      }else if(bag!==1){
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
    // forward over the bar. A continuous, mitten-shaped hand curls round it.
    // Both camera views use the same anatomy, with fewer rings on a rider.
    function wrapGrip(k,s,radius,first=false){
      const reverse=first?s>0:s<0;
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
        if(first){
          finish[finish.length-1]=Math.round(255*clamp(shade));
          if(tone===skin)finish[finish.length-2]=4;
        }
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
      function section(ring,socket=false){
        if(last)bridge(last,ring);
        else if(socket)(sockets??=[]).push({ring,s});
        else end(ring,false);
        last=ring;
      }
      if(first){
        // A tapered forearm and the turned edge of the sleeve follow the
        // same arc into the wrist.
        for(const [z,cx,y,w,d,c] of [
          [-.263,.078,-.115,.054,.048,cloth],[-.189,.046,.006,.05,.046,cloth],
          [-.127,.021,.024,.046,.041,cloth],[-.119,.02,.024,.045,.039,cloth],
          [-.111,.017,.026,.044,.04,cloth],[-.106,.016,.026,.045,.04,cloth],
          [-.1,.014,.027,.043,.038,cloth],[-.098,.013,.027,.037,.034,navy],
          [-.095,.012,.027,.035,.031,navy],[-.092,.011,.027,.034,.03,cloth],
          [-.09,.01,.027,.031,.028,cloth],[-.089,.01,.027,.025,.023,navy]
        ]){
          const ring=[],band=z>=-.098;
          for(let i=0;i<32;i++){
            const a=TAU*i/32,fold=sin(6*a+z*113);
            const scale=band?1+.012*(i%2):1+.044*fold;
            const shade=band?(c===navy?.43:.08+.174*(i%2)):.105*(1-fold)+.08*(z>-.116);
            ring.push(vertex(cx+w*sin(a)*scale,y+d*cos(a)*scale,z,shade,c));
          }
          section(ring);
        }
        // A soft band in the selected jacket colour. Its paw patch
        // belongs to the wrist, so it turns and leans with the bars.
        index=I;last=null;
        for(const [z,w,c] of [
          [-.096,.022,navy],[-.095,.03,navy],[-.093,.033,navy],
          [-.091,.0335,cloth],[-.088,.0335,cloth],[-.0876,.0336,cream],
          [-.086,.0336,cream],[-.0856,.0335,cloth],[-.077,.0333,cloth],
          [-.0766,.0334,cream],[-.075,.0334,cream],[-.0746,.0333,cloth],
          [-.072,.033,cloth],[-.07,.0325,navy],[-.068,.031,navy],[-.067,.022,navy]
        ]){
          const ring=[];
          const x=.0074-.29*(z+.081);
          for(let i=0;i<32;i++){
            const a=TAU*i/32;
            ring.push(vertex(x+w*sin(a),.027+.87*w*cos(a),z,0,c));
          }
          section(ring);
        }
        end(last,true);
        function button(x,z,w,h,y,d,tone,count=12){
          last=null;
          for(const [f,lift] of [[.7,-1],[1,-.2],[.94,.48],[.72,.86],[.34,1]]){
            const ring=[];
            for(let i=0;i<count;i++){
              const a=TAU*i/count,u=x+w*f*sin(a),v=z-h*f*cos(a),r=y+d*lift;
              ring.push(vertex(.006+.825*(u-.15*v),.056+.825*(r+.22*v),-.081+.825*(v-.22*r),0,tone));
            }
            section(ring);
          }
          end(last,true);
        }
        button(0,0,.016,.016,0,.004,0xad7655,28);
        button(0,0,.0147,.0147,.002,.0038,cream,28);
        const bean=0xed7678;
        button(0,-.004,.0066,.0047,.006,.0017,bean,20);
        for(const j of [-1,1]){
          button(j*.0082,.0017,.0024,.0031,.0055,.0015,bean);
          button(j*.0033,.0066,.0026,.0033,.0056,.0015,bean);
        }
      }
      // Sweep the wrist out into a soft dome.
      index=I;last=null;
      const n=first?32:16;
      // Round across the back, flatter against the rubber.
      const pad=v=>.5+.5*v-.135*(1-v*v)*smooth(-v*2);
      // z, lateral centre, half width, underside, crown
      const palm=[
        [-.087,.003,.019,.011,.045],[-.077,.003,.023,.008,.048],
        [-.064,.003,.024,.006,.048],[-.058,.002,.0245,.005,.048],
        [-.055,.001,.026,.003,.049],[-.052,.001,.028,-.001,.05],
        [-.048,0,.032,-.005,.052],[-.044,0,.036,-.009,.054],
        [-.039,0,.039,-.011,.057],[-.034,0,.0415,-.011,.0595],
        [-.029,0,.043,-.009,.061],[-.025,0,.0438,-.005,.062],
        [-.022,0,.044,0,.0628],[-.019,0,.044,.009,.0634],
        [-.016,.0002,.0437,.013,.0639],[-.012,.0005,.0432,.017,.064],
        [-.008,.001,.0423,.019,.0639],[-.004,.0018,.0411,.02,.0637],
        [0,.0028,.0396,radius-.0003,.0633]
      ];
      if(first)palm.splice(0,2,
        [-.255,.076,.036,-.135,-.074],[-.189,.046,.032,-.017,.035],
        [-.13,.024,.03,.001,.046],[-.098,.013,.027,.007,.047],
        [-.077,.006,.025,.008,.046]);
      for(let j=0;j<palm.length;j++){
        if(!first&&j>2&&j%2)continue;
        const [z,cx,w,lo,hi]=palm[j];
        const ring=[],t=smooth((z+.047)/.033);
        const bottom=max(lo,sqrt(max(0,radius*radius-z*z))-.0003);
        // Ease the outer contour past the bend in the contact surface.
        const side=lerp(-.004,radius-.0003,smooth((z+.043)/.043));
        for(let i=0;i<n;i++){
          const a=TAU*i/n,u=sin(a),v=cos(a);
          const base=smooth((-.83*u-.56*v-.68)/.32)*smooth(1-abs((z+.033)/.024));
          const x=cx+w*u-.003*base;
          const low=lerp(bottom,side,smooth((v+.71)/.7)*smooth((z+.058)/.021));
          const y=lerp(low,hi,lerp(.5+.5*v,pad(v),t))-.0015*base;
          const shade=.51*smooth((.84-v)/1.5)+.23*smooth((-z-.035)/.034)+.13*base;
          ring.push(vertex(x,y,z,shade));
        }
        section(ring,!first);
      }
      // Continue the same surface around the grip. Taper all the way to
      // one rounded tip on the underside, clear of the brake lever.
      const curl=[
        [.12,.037,.062],[.24,.0343,.0595],[.36,.0322,.0567],
        [.48,.031,.0535],[.60,.03,.05],[.72,.0295,.0468],
        [.85,.0293,.0436],[1,.0293,.0412],[1.2,.0293,.0388],
        [1.4,.0293,.0371],[1.6,.0292,.0359],[1.8,.0287,.035],
        [2,.0267,.034],[2.2,.025,.033,.0002],[2.4,.0225,.032,.0009],
        [2.55,.0185,.031,.0022],[2.67,.013,.03,.0037],
        [2.75,.007,.0288,.005],[2.78,.002,.027,.006]
      ];
      for(let j=0;j<curl.length;j+=first?1:2){
        const [turn,w,outer,lift=0]=curl[j];
        const bias=(.0028+.0023*sin(min(turn*3.9,PI/2)))*(1-smooth((turn-.82)/.76));
        const ring=[];
        for(let i=0;i<n;i++){
          const a=TAU*i/n,v=cos(a),r=lerp(radius-.0003+lift,outer,pad(v));
          const shade=.51*smooth((.84-v)/1.5)+.25*smooth(turn/1.85);
          ring.push(vertex(bias+w*sin(a),r*cos(turn),r*sin(turn),shade));
        }
        section(ring);
      }
      end(last,true);
      // Nest a round thumb inside the heel, tucked beneath the bar.
      last=null;
      const steps=first?18:10;
      for(let j=0;j<steps;j++){
        const t=PI*((j+.15)/(steps-.7)),size=sin(t),ring=[];
        for(let i=0;i<steps;i++){
          const a=i*TAU/steps;
          const x=-.035+.0185*size*sin(a),y=.015+.018*size*cos(a);
          const z=-.033-.0165*cos(t);
          ring.push(vertex(x,y,z,.39*smooth((.026-y)/.033)+.16*smooth((x+.051)/.016)));
        }
        section(ring);
      }
      end(last,true);
    }
    // Revolve an axial profile once for both bicycle wheels and earpieces.
    // Adjacent bands share the same rim, with no internal discs or seams.
    function wheelProfile(k,x,y,z,side,rows,count,openCenter=false){
      const start=P.length/3;
      for(let j=0;j<rows.length;j++){
        const [offset,r,tone]=rows[j],a=start+j*count,b=j===rows.length-1?start:a+count;
        for(let i=0;i<count;i++){
          const t=TAU*i/count,next=(i+1)%count;
          point(k,x+side*offset,y+r*sin(t),z-side*r*cos(t),tone);
          if(openCenter||b!==start)I.push(a+i,a+next,b+i,a+next,b+next,b+i);
        }
        if(!openCenter&&(j===0||b===start))for(let i=1;i<count-1;i++){
          if(!j)I.push(a,a+i+1,a+i);else I.push(a,a+i,a+i+1);
        }
      }
    }
    // The polished shaft slides inside the painted seat tube. Leave
    // enough overlap with the frame at the tallest saddle setting.
    function seatPost(z){
      bar(saddle,silver,[0,.56,z+.2*seatRake],[0,.76,z],.013);
    }
    function drawBike(){
      const spoke=0xb9c7d0,paint=0xebb434;
      for(const k of [front,rear]){
        if(near){
          const hoop=(r,w,c)=>stamp(k,new T.TorusGeometry(r,w,w<.01?4:7,32),0,0,0,1,1,1,c,0,PI/2);
          hoop(.294,.023,dark);hoop(.266,.009,spoke);
        }else wheelProfile(k,0,0,0,1,mid?[
          [-.009,.26,spoke],[-.022,.282,dark],[-.015,.315,dark],[.015,.315,dark],[.022,.282,dark],[.009,.26,spoke]
        ]:[[-.02,.2825,dark],[0,.317,dark],[.02,.2825,dark]],mid?20:14,true);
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
      seatPost(-.136);
      cushion(saddle,navy,0,.752,-.126,.171,.067,.22);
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
        orb(saddle,0xf3494d,0,.71,-.213,.033,.023,.027,0,0,0,near?8:n,near?5:v);
        pipe(.372,.001,.342,-.49,.008,dark,.062);
        pipe(.218,.001,.29,-.49,.008,dark,.062);
      }
      bar(crank,navy,[.047,0,0],[.085,0,0],.083,near?18:10);
      if(!far)bar(crank,silver,[.084,0,0],[.091,0,0],.047,near?13:8);
      for(const s of [-1,1])bar(crank,navy,[s*.097,0,0],[s*.097,s*crankLength,0],.016);
      for(const k of ped)cushion(k,dark,0,0,0,.141,.039,.092);
    }
    // A rental keeps its paint, spoke pattern, basket and seat. Rebind
    // complete indexed sections to the existing rider rig, with the moving
    // axles 0.496 m either side of the rider. Parked data stays immutable.
    function drawRental(bars=false){
      const model=bars?style-1:style;
      const shared=B.cycleModels[model],parts=shared.userData.parts;
      const {position:p,finish:t,axle}=shared.attributes;
      const electric=model>=3,ratio=electric?1:.317/.319,wheelbase=.496/(electric?.519:.517);
      const indices=shared.index.array;
      for(let j=0;j<parts.length;j++){
        const {name:part,base,first}=parts[j],next=parts[j+1];
        // Retract the stand and replace parked pedals with the two
        // animated foot supports. All other parts stay on this bike.
        if(bars?part!=='basket':part==='stand'||part==='drive'||part==='sprocket')continue;
        const spin=part==='front'||part==='rear';
        const k=bars?frame:spin?(part==='front'?front:rear):part==='seat'&&!electric?saddle:
          part==='fork'||part==='controls'||part==='basket'||part==='mudguard'||part==='lamp'?fork:frame;
        const offset=K.length-base;
        for(let i=base;i<(next?.base??p.count);i++){
          let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
          const n=i*4,tag=t.array[n+3];
          let tone=t.array[n]<<16|t.array[n+1]<<8|t.array[n+2];
          if(tag===14)tone=0xeceedb;
          if(tag===17){
            const slot=abs(abs(x)-.062+.147*(z-.528));
            if(y>.85&&slot<.011&&abs(z-.522)<.041)tone=0x243340;
          }
          const enamel=tag===1||tag===17&&abs(x)<.019+.4*(z-.528)**2;
          if(bars){
            // View-space bars face -Z. Turn the same basket through pi
            // and fit its rim below the brake cables.
            x=-x;y=(y-(electric?.641:.728))*(electric?.72:.87)-.203;
            z=(electric?.536:.515)-z-.18;
          }else if(spin){
            y=(y-axle.getY(i))*ratio;z=(z-axle.getZ(i))*ratio;
          }else if(part==='mudguard'||part==='backFender'){
            const sign=part==='mudguard'?1:-1;
            z=(z-sign*(electric?.519:.517))*ratio+sign*.496;
            if(!electric)y=.318+ratio*(y-.32);
          }else if(electric){
            z*=wheelbase;
            if(part==='deck')y+=.006;
            if(part==='seat')y-=.007;
          }else if(part==='controls'){
            // The city bars are straight at the hand grips. Apply the
            // same angle to the lever and its collar, taper to the stem.
            const u=abs(x),mix=smooth((y-.833)/.16);
            z+=mix*(.125+.276*(u-.239));y+=mix*.059*(u-.239)-.121;
            x*=.916;
          }else if(part==='basket'){
            z+=.023;y-=.057;
          }else if(part==='seat'){
            y-=.115;z+=.056;
          }else if(part==='lamp'){
            y-=.047;z+=.143;
          }else if(part==='carrier'){
            z*=wheelbase;
          }else{
            // Match the lower pedal spindle while keeping both dropouts
            // concentric with the wheel bones and the stem below the bar.
            const centre=1-smooth(abs(z)/.496);
            const post=smooth((y-.42)/.43);
            const reach=smooth((y-.819)/.18);
            y=.318+(y-.32)*.83-.023*centre*(1-post);
            z=z*wheelbase+.015*centre+(z<0?.039*post:.131*reach);
          }
          point(k,x,y,z,tone);
          if(enamel)D[D.length-1]=254;
        }
        for(let i=first;i<(next?.first??indices.length);i+=3)
          I.push(indices[i]+offset,indices[i+1]+offset,indices[i+2]+offset);
      }
      if(bars)return;
      if(!electric){
        seatPost(-.163);
        for(const s of [-1,1]){
          bar(frame,dark,[.062,.295+.078*s,0],[.062,.318+.024*s,-.496],.005);
          bar(crank,silver,[0,0,0],[.099*s,0,0],.018);
          bar(crank,navy,[s*.097,0,0],[s*.097,s*crankLength,0],.014);
        }
        bar(crank,navy,[.047,0,0],[.085,0,0],.083,18);
        bar(crank,silver,[.084,0,0],[.091,0,0],.047,12);
        for(const k of ped)cushion(k,dark,0,0,0,.141,.039,.092);
      }
      if(near)for(const a of limbs)wrapGrip(a.grasp,a.s,.021);
    }
    // First-person version of the shared bicycle. Coordinates are local to the
    // centre clamp, looking down -Z. Both brakes have a continuous cable.
    function drawHandlebar(){
      const rubber=0x222b32,grip=0x273845,paint=0xebb434,alloy=0x839099;
      const rod=(a,b,r,c=rubber,s=10)=>bar(frame,c,a,b,r,s);
      const bend=(a,b,d,r,c=rubber)=>arc(frame,c,a,b,d,r,10,9);
      rod([0,-.26,-.055],[0,-.059,.004],.033,paint,16);
      rod([0,-.109,-.012],[0,-.016,.003],.025,rubber,16);
      rod([0,-.067,0],[0,.005,0],.034,rubber,16);
      rod([0,-.055,0],[0,-.042,0],.035,paint,16);
      if(style>=4){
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
      if(style)drawRental(true);
      else{
        const basket=0x222c35;
        cushion(frame,basket,0,-.203,-.179,.301,.017,.205);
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
        }
      }
      for(const s of [-1,1]){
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
      if(near){
        const g=new T.ExtrudeGeometry(outline,{depth:.034,curveSegments:8,bevelThickness:.018,bevelSize:.01,bevelSegments:2});
        stamp(love,g,0,0,-.016,1,1,1,red);
      }else{
        const ring=outline.getPoints(mid?5:4);
        ring.pop();
        for(const p of ring)p.multiplyScalar(1.08);
        relief(love,red,0,0,.001,ring,.035);
      }
      orb(love,0xffb0ae,-.066,.054,near?.036:.029,.009,.022,.005,0,0,-.704,near?n:5,near?v:3);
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
      if(!near)return angularFrames(false,true);
      const key=lod;
      if(!rims.has(key))rims.set(key,new T.TorusGeometry(.063,.005,7,28));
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
        ],near?16:mid?7:5,.77);
        loft(head,0xff9f9e,[
          [.22+b,.05,.012,.146,s*.172],[.24+b,.056,.017,.146,s*.176],
          [.314+b,.016,.009,.14,s*.211],[.325+b,.004,.003,.139,s*.213]
        ],near?12:mid?5:4);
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
        if(!near){
          wheelProfile(head,r,.001,.004,s,mid?[
            [-.04,.066,leather],[-.009,.105,leather],[.024,.102,leather],[.04,.094,silver],
            [.05,.089,cloth],[.074,.085,cloth],[.08,.068,highlight],[.087,.052,navy]
          ]:[[-.035,.073,leather],[0,.104,leather],[.042,.094,silver],[.067,.088,cloth],[.082,.065,highlight]],mid?10:8);
          if(mid)for(let j=-2;j<=2;j++){
            const h=(2.8-abs(j))*.009,i=P.length/3;
            for(const a of [-1,1])for(const b of [-1,1])
              point(head,r+s*.088,.001+a*h,.004+j*.012+s*b*.0035,cream);
            I.push(i,i+2,i+1,i+1,i+2,i+3);
          }
          continue;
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
    function angularFrames(sun,round=false){
      const color=round?0x3e2833:sun?0x252639:0xb37a42;
      if(round)arc(head,color,[-.033,-.011,.245],[0,.004,.254],[.033,-.011,.245],.0052);
      // Wrap the rim, lens and highlights around the same curved surface.
      // The bevel is a closed strip so no eye shows around the lens corners.
      const steps=near?28:mid?12:8,power=round?1:sun?.58:.72;
      const inner=round?.814:sun?.83:.884;
      const profile=near?[[1,-.006,color],[1,.003,color],[.955,.008,sun?0x444054:0xf6c983],
        [inner,.006,color],[inner,-.004,color]]:[[1,-.004,color],[1,.006,color],[inner,.006,color]];
      const width=profile.length;
      for(const s of [-1,1]){
        const v=round?(u,y,d=0)=>[s*(.091+u),y,.229-u*.303+d]
          :(u,y,d=0)=>[s*(.094+u),y,.228-u*.329-u*u*.76+d];
        const start=P.length/3;
        for(let i=0;i<steps;i++){
          const a=TAU*i/steps,x=sin(a),y=cos(a);
          const u=.069*Math.sign(x)*abs(x)**power,h=.047*Math.sign(y)*abs(y)**power;
          for(const [radius,z,tone] of profile){
            if(round)point(head,...v(u*radius*.965,h*radius*1.19-.016,z),tone);
            else point(head,...v(u*radius*(1+h*1.06),h*radius-.016+.037*u,z),tone);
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
        if(round){
          if(mid){
            bar(head,bronze,[s*.15,-.011,.21],[s*.173,-.009,.196],.0063);
            arc(head,color,[s*.172,-.009,.196],[s*.238,.006,.133],[s*.252,-.009,.015],.0053);
          }
          continue;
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
        if(near)neck(20);
        // Cloth strips share grid vertices. Roll closed panels around
        // the body, or finish a circular crown at a single centre point.
        function panel(k,cols,rows,at,loop=false,tip=false){
          const n=cols+(loop?0:1);
          for(let y=0;y<=rows;y++){
            const start=P.length/3;
            if(tip&&y===rows){
              point(k,...at(0,y));
              for(let x=0;x<cols;x++)I.push(start-n+x,start-n+(x+1)%n,start);
              break;
            }
            for(let x=0;x<n;x++)point(k,...at(x/cols,y));
            if(y)for(let x=0;x<cols;x++){
              const a=start-n+x,b=start-n+(x+1)%n;
              I.push(a,b,a+n,b,b+n,a+n);
            }
          }
        }
        staff.uniform({trunk,head,limbs,near,mid,style,loft,bar,orb,cushion,arc,sleeve,trouserLeg,panel});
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
    else if(name==='rental')drawRental();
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
        const waistline=smooth((y+.043)/.194)*smooth((.305-y)/.154);
        const chest=smooth((y-.148)/.15)*smooth((.422-y)/.124);
        const lower=smooth((y+.09)/.081)*smooth((.128-y)/.114);
        const front=smooth((z+.032)/.106),back=smooth((.022-z)/.117);
        // Roll the cloth from the lower ribs to the high chest. Give the
        // front a continuous profile and carry the tuck into the small of
        // the back. All applied trim receives exactly the same grading.
        const rise=outfit===4||outfit===6?.009:masculine?.009:.026;
        const dart=rise*chest-.013*waistline-.004*lower;
        const tuck=masculine?.023:outfit===0?.074:.114;
        P[j]=x*(1+(masculine?.036:-.049)*shoulder+ease*((masculine?.057:-.037)*chest
          -tuck*waistline+(masculine?-.058:-.054)*lower));
        P[j+2]=z+ease*(waistline*(masculine?.019:.025)*back+dart*front-.009*lower*back);
        if(near&&i<garmentEnd&&K[i]===trunk&&!finish[2*i]){
          const side=smooth((abs(x)-.084)/.088)*smooth((.122-abs(z))/.093);
          const sleeve=side*smooth((y-.089)/.165)*smooth((.436-y)/.097);
          const sideFold=side*waistline*(.42+.58*smooth((.066-z)/.109));
          const gather=lower*smooth((.154-abs(x))/.103)*smooth((.085-y)/.107);
          const neck=smooth((y-.256)/.164)*smooth((.164-abs(x))/.108)*smooth((z+.026)/.082);
          finish[2*i+1]=min(255,finish[2*i+1]+Math.round(124*sleeve+85*sideFold+53*gather+96*neck));
        }
        if(hips&&i<garmentEnd&&K[i]===trunk&&y<.105){
          const tuck=!masculine&&outfit===1?.017:outfit===0?.005:0;
          const flare=smooth((.105-y)/.103);
          P[j+1]+=tuck*flare;
          P[j+2]+=flare*(.014*front-.006*back);
          // Lift the front of the jersey with the leading thigh. Fade
          // below the pockets and race number, keeping the trim pinned.
          const pull=.685*smooth((.102-y)/.129)*smooth((z+.038)/.122);
          if(pull>.003)(riseWeights??=[]).push([i,P[j],P[j+1],P[j+2],pull]);
        }
      }
    }
    // Sleeves occupy the tail of the index buffer. Showing the bare
    // forearms only changes the draw range, with no extra draw or rebind.
    yield;
    const g=new T.BufferGeometry(),bare=I.length;
    if(cuffs)I.push(...cuffs);
    g.setIndex(new T.BufferAttribute(I.slice(K.length),1));
    g.setAttribute('position',new T.Float32BufferAttribute(P,3));
    // Rigid weights are exactly one or zero. Normalised attributes keep
    // these values exact and avoid retaining 32-bit weights per vertex.
    const joints=new Uint8Array(K.length*4),weights=new Uint8Array(K.length*4);
    for(let i=0;i<K.length;i++){
      joints[4*i]=K[i];weights[4*i]=255;
      // The waist stays fitted while the lower pleats swing away from
      // the moving legs. Blend the fold tips back into the waistband.
      if(K[i]===hem){
        const y=P[3*i+1];
        const t=clamp((.027-y)/.493);
        const back=smooth((.046-P[3*i+2])/.185);
        const anchor=Math.round(255*(1-t)**(3-.83*back));
        const lower=Math.round((255-anchor)*t*(t+.39*back*(1-t)));
        joints[4*i+1]=waist;weights[4*i]=lower;weights[4*i+1]=255-anchor-lower;
        if(anchor){joints[4*i+2]=trunk;weights[4*i+2]=anchor}
        // Catch the trailing fabric on a seat. The front panels still
        // reach around the knees and the sides drop freely beside them.
        if(train>=0&&lower){
          const tuck=Math.round(lower*smooth((.135-P[3*i+2])/.35));
          joints[4*i+3]=train;weights[4*i+3]=tuck;weights[4*i]-=tuck;
        }
      }
      // Feather the free lengths into roots which follow the head.
      if(near&&long&&K[i]===hair&&P[3*i+1]>-.168){
        const w=Math.round(255*smooth((P[3*i+1]+.168)/.17));
        joints[4*i+1]=head;weights[4*i]=255-w;weights[4*i+1]=w;
      }
    }
    // Keep the webbing continuous as the fingers curl. Each strip
    // blends between two adjacent bones in the same palm coordinates.
    if(fingerSpans)for(const [a,start,thumb,end] of fingerSpans){
      for(let i=start;i<end;i++){
        const j=4*i,d=-P[3*i+1],tip=d>.074;
        if(i>=thumb){
          joints[j+1]=a.thumb;
          weights[j+1]=Math.round(255*smooth((d-.018)/.034));
        }else{
          if(tip)joints[j]=a.knuckles;
          joints[j+1]=tip?a.digits:a.knuckles;
          weights[j+1]=Math.round(255*smooth(tip?(d-.074)/.027:(d-.04)/.034));
        }
        if(weights[j+1]===255){joints[j]=joints[j+1];weights[j+1]=0}
        weights[j]=255-weights[j+1];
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
      const {start,end,offset,locks}=crownSpan,n=g.attributes.normal.array;
      trimCrown(g,collar.mesh,locks,offset);
      for(let i=start;i<end;i+=3){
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
    // At the wrist the palm and forearm turn independently. Aim both
    // sets of normals away from the same pivot near their overlapping ends.
    if(wrists)for(const [start,count,side,arm,sleeve,pivot] of wrists){
      const n=g.attributes.normal;
      for(let i=start;i<start+count;i++){
        const x=P[3*i]-side*.0005,z=P[3*i+2]-(side?.002:0);
        // Match the two pressed halves of the sleeve in the relaxed pose.
        const dy=pivot==null?0:P[3*i+1]-pivot;
        const slope=sleeve?sleeve*(z*.153-x*arm*.112):dy?.48*dy*smooth((.019-abs(dy))/.014):0;
        normal.set(x,slope,z).normalize();
        n.setXYZ(i,normal.x,normal.y,normal.z);
      }
    }
    // Ease the top seam into the shoulder. The last rings turn in
    // towards the collar, so their normals also have an upward component.
    if(sleeveCaps)for(const [start,end,s] of sleeveCaps){
      const n=g.attributes.normal;
      for(let i=start;i<end;i++){
        const j=3*i,y=P[j+1];
        if(y<-.026)continue;
        const w=.84*smooth((y+.026)/.067);
        normal.set(.81*(P[j]+s*.026),(y+.018)*1.12,P[j+2]).normalize();
        normal.set(lerp(n.getX(i),normal.x,w),lerp(n.getY(i),normal.y,w),
          lerp(n.getZ(i),normal.z,w)).normalize();
        n.setXYZ(i,normal.x,normal.y,normal.z);
      }
    }
    // The jersey edging and the shoulder turn in different spaces.
    // Aim the bridge normals along the deltoid instead of across the seam.
    if(deltoids)for(const [start,end,s,top,count,firstCap,influence] of deltoids){
      const n=g.attributes.normal;
      for(let i=start;i<end;i++){
        normal.set((P[i*3]-s*.139)*.61,(P[i*3+1]-.375)*.773,P[i*3+2]).normalize();
        n.setXYZ(i,normal.x,normal.y,normal.z);
      }
      if(!near)continue;
      const a=limbs[s>0?1:0],p=g.attributes.position;
      // Convert from elbow to shoulder space after computing the normals
      // at the biceps. Turn the upper normals towards the clavicle.
      for(let ring=firstCap;ring<=top;ring+=count)for(let j=0;j<count;j++){
        const i=ring+j,k=4*i,w=influence[i-firstCap];
        p.setY(i,p.getY(i)-.205);
        joints[k]=a.upper;joints[k+1]=a.shoulder;
        weights[k]=255-w;weights[k+1]=w;
        const angle=TAU*j/count,u=s*sin(angle),v=cos(angle);
        const t=smooth((ring-firstCap)/(top-firstCap));
        normal.set(s*lerp(u,.41+.13*u,t),u*t+.046,v).normalize();
        n.setXYZ(i,normal.x,normal.y,normal.z);
      }
    }
    if(flex){
      const elbowRamp=[29,103,188,255,188,103,29];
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
      // A soft fold spans the gap between the two thighs. Keep
      // the inside seam on the narrower blend of the trousers.
      const blend=hips&&i<garmentEnd?.112:.051;
      const left=Math.round(255*w*smooth(.5-.5*x/blend)),right=Math.round(255*w)-left;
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
        const pull=i>=end-count?1:.045+.633*smooth((t+.389)/1.159);
        const left=Math.round(255*pull*(1-mix)),right=Math.round(255*pull)-left;
        joints[4*i]=hem;joints[4*i+1]=limbs[0].thigh;joints[4*i+2]=limbs[1].thigh;
        // The return pass stays inside the shorts. Reserve the front
        // folds for the bend that carries the edge across a seated lap.
        const depth=smooth((-.077-p.getY(i))/.175);
        const lap=min(255-left-right,Math.round(82*smooth((t+.48)/1.21)*(.34+.66*depth)));
        joints[4*i+3]=waist;
        weights[4*i]=255-left-right-lap;weights[4*i+3]=lap;
        weights[4*i+1]=left;weights[4*i+2]=right;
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
        normal.set(p.getX(i),-.001,p.getZ(i)).normalize();
        n.setXYZ(i,normal.x,normal.y,normal.z);
      }
    }
    packLocal(g,'position');
    if(!reduced)packLocal(g,'normal');
    const anchor=zipPin===undefined?null:V().fromBufferAttribute(g.attributes.position,zipPin/3);
    return {g,tones:new Uint8Array(D),bare:crownSpan?g.index.count:bare,anchor};
  }
  // Only the local rider can borrow a parked bike. Share one colour
  // buffer per profile across loans, including changes of skin tone.
  function rentalGeometry(loan,lod,tone){
    const key='rental-'+loan.model+'-'+lod;
    if(!templates.has(key))templates.set(key,buildTemplate('rental',loan.model,lod));
    const fit=templates.get(key);
    if(fit.paint!==loan.tint||fit.skin!==tone){
      const attr=fit.g.attributes.color,paint=rgb(loan.tint);
      for(let i=0;i<fit.tones.length;i++){
        const tag=fit.tones[i];
        if(tag<8)continue;
        const c=tag===254?paint:gripInk(tone,tag);
        attr.setXYZ(i,c.r,c.g,c.b);
      }
      attr.needsUpdate=true;fit.paint=loan.tint;fit.skin=tone;
    }
    return fit.g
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
  const tuckedHair=1<<18,genCut=1<<19;
  const wardrobe=new Map(),spare=new Map(),pending=new Map();
  let retained=0,scheduled=false;
  function remember(look,style,lod,layers,sku,fit){
    const g=fit.g;
    fit.sku=sku;fit.look=look;fit.style=style;fit.lod=lod;fit.layers=layers;
    fit.refs=0;fit.dyes=[g];fit.bytes=g.index.array.byteLength+fit.tones.byteLength;
    for(const a of Object.values(g.attributes))fit.bytes+=a.array.byteLength;
    for(const a of g.morphAttributes.position||[])fit.bytes+=a.array.byteLength;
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
  // A new peer can wear the same outfit at a lower resolution while the
  // detailed mesh is sewn between frames. One pending job per unique cut.
  const idle=typeof requestIdleCallback==='function'?requestIdleCallback:null;
  const staged=!preview&&!staff&&(idle||typeof requestAnimationFrame==='function');
  let fittingFrame=-1;
  function schedule(){
    if(scheduled)return;
    scheduled=true;
    if(idle)idle(prepare,{timeout:48});
    else requestAnimationFrame(()=>prepare(null));
  }
  function prepare(deadline){
    scheduled=false;
    const start=performance.now(),budget=deadline&&!deadline.didTimeout?3.5:2;
    while(pending.size){
      // A classmate entering the foreground shouldn't have to wait for
      // a roomful of distant outfits. A head start keeps similar distances
      // from repeatedly interrupting each other when the camera moves.
      let job,best=Infinity;
      for(const candidate of pending.values()){
        if(candidate.frame!==serial&&(!candidate.steps||serial-candidate.frame>12)){
          pending.delete(candidate.sku);continue;
        }
        const rank=candidate.frame===serial?candidate.distance*(candidate.steps?.5:1):Infinity;
        if(!job||rank<best){job=candidate;best=rank}
      }
      if(!job)return;
      const sku=job.sku;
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
  function outfitKey(look,style,lod,layers){
    return look+0x1000000*(style+4*(lod+3*layers));
  }
  function selectBody(s,lod,pack,gradual,distance=Infinity,close=false){
    const style=s.style>>3;
    // Glasses are separate meshes. Reuse one of their masked-out bits
    // only in the local cut, so loose and tucked tails can coexist.
    const tuck=!lod&&s.extra===3&&style===1&&s.design.face===2;
    const look=(s.look&~((7<<10)|(3<<18)))|(s.gen?genCut:tuck?tuckedHair:0);
    const wornLayers=1+s.frames+4*s.extra,layers=pack?wornLayers:0;
    // The extra bit for summer clothing lives only in this local cache.
    const sku=outfitKey(look,style,lod,layers);
    let fit=s.own;
    if(fit?.sku!==sku){
      fit=wardrobe.get(sku);
      if(!fit){
        if(gradual&&lod<2){
          let job=pending.get(sku);
          if(!job){
            job={sku,look,style,lod,layers,worn:pack?{extra:s.extra,frames:s.frames}:null};
            pending.set(sku,job);schedule();
          }
          job.distance=job.frame===serial?min(job.distance,distance):distance;
          job.frame=serial;
          const same=s.own&&s.own.look===look&&s.own.style===style&&
            (!s.own.layers||s.own.layers===wornLayers);
          // Keep the fingers, footwear and garment silhouette readable at
          // conversation distance. Only one cold intermediate cut per frame,
          // never during a mass arrival. Cached cuts are shared as usual.
          if(!lod&&close&&(!same||s.own.lod===2)){
            const mid=outfitKey(look&~tuckedHair,style,1,wornLayers);
            if(wardrobe.has(mid))return selectBody(s,1,true,false);
            if(fittingFrame!==serial&&seen.size<=16&&!pending.get(mid)?.steps){
              fittingFrame=serial;
              return selectBody(s,1,true,false);
            }
          }
          // Keep the current silhouette on screen when just the distance
          // changes. A different outfit must show its own colours at once.
          if(same){
            fit=s.own;lod=fit.lod;pack=!!fit.layers;
          }else return selectBody(s,2,true,false);
        }else{
          pending.delete(sku);
          const worn=pack?{extra:s.extra,frames:s.frames,crowded:seen.size>16}:null;
          const local=preview||s.slot==='self'||s.slot==='me';
          fit=remember(look,style,lod,layers,sku,buildTemplate('body',style,lod,look,worn,local));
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
  // A shadow is attached to a contact point, not the breathing torso.
  // Retain the transform at each instance slot across poses. Changing the
  // order of students or lifting a foot simply rewrites the affected slots.
  const marks=new Float64Array(shadows.instanceMatrix.count*7);
  let firstMark=0,lastMark=0;
  function mark(x,y,z,yaw,w,d,pitch=0){
    const i=shadows.count++,j=7*i;
    if(marks[j]===x&&marks[j+1]===y&&marks[j+2]===z&&marks[j+3]===yaw&&
       marks[j+4]===w&&marks[j+5]===d&&marks[j+6]===pitch)return;
    marks[j]=x;marks[j+1]=y;marks[j+2]=z;marks[j+3]=yaw;
    marks[j+4]=w;marks[j+5]=d;marks[j+6]=pitch;
    firstMark=min(firstMark,i);lastMark=i+1;
    // YXZ with no roll. The homogeneous row stays at its identity values.
    const m=shadows.instanceMatrix.array,k=16*i,c=cos(yaw),s=sin(yaw),cp=cos(pitch),sp=sin(pitch);
    m[k]=c*w;m[k+1]=0;m[k+2]=-s*w;
    m[k+4]=s*sp;m[k+5]=cp;m[k+6]=c*sp;
    m[k+8]=s*cp*d;m[k+9]=-sp*d;m[k+10]=c*cp*d;
    m[k+12]=x;m[k+13]=y+.017;m[k+14]=z;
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
  if(!preview){
    const propagate=students.updateMatrixWorld;
    students.updateMatrixWorld=function(force){
      if(!force&&!this.matrixWorldNeedsUpdate&&propagated===serial)return;
      propagate.call(this,force);
      propagated=serial;revision++;
    };
  }
  function updateBones(){
    if(!preview&&this.poseRevision===revision)return;
    if(this.gen){
      campusJoints.update.call(this);
      this.poseRevision=revision;
      return;
    }
    // The other students are authored directly in bone space.
    const {bones,boneMatrices,boneTexture}=this;
    for(let i=0;i<bones.length;i++)bones[i].matrixWorld.toArray(boneMatrices,i*16);
    if(boneTexture){
      campusJoints.write(this);
      boneTexture.needsUpdate=true;
    }
    this.poseRevision=revision;
  }
  function makeSkeleton(rig){
    const skeleton=new T.Skeleton(rig,bindPose.slice(0,rig.length));
    skeleton.computeBoneTexture=campusJoints.texture;
    skeleton.update=updateBones;
    return skeleton;
  }
  // A rig contains no renderables. Keep its hierarchy for lookups,
  // IK and getWorldPosition, but let camera and shadow passes skip it.
  // The joint table is in parent-first order, so a single loop can
  // propagate all world matrices, including a newly attached limb.
  function poseBranch(){
    this.matrixWorld.copy(this.parent.matrixWorld);
    this.matrixWorldNeedsUpdate=false;
    const bones=this.bones;
    for(let i=0;i<bones.length;i++){
      const bone=bones[i];
      bone.matrix.compose(bone.position,bone.quaternion,bone.scale);
      bone.matrixWorld.multiplyMatrices(bone.parent.matrixWorld,bone.matrix);
      bone.matrixWorldNeedsUpdate=false;
    }
  }
  function newActor(){
    const obj=new T.Group(),rig=[],meshes=Object.create(null);
    const branch=new T.Group();
    branch.visible=false;branch.matrixAutoUpdate=false;
    branch.bones=rig;branch.updateMatrixWorld=poseBranch;
    obj.add(branch);
    return {obj,branch,rig,skeleton:null,meshes,slot:null,stamp:-1,style:0,lod:2,yTop:0,retire:0,
      raise:0,sitting:0,seat:0,pedal:0,shift:0,
      stride:{time:0,pace:0,coast:0,feet:[{},{}]}};
  }
  const extras=['','specs','catband','headset'],frames=['','specs','gold','sun'];
  const identity=new T.Matrix4();
  function show(s,name,active){
    let mesh=s.meshes[name];
    if(!active){if(mesh)mesh.visible=false;return}
    const loan=name==='bike'?s.loan:null;
    const asset=name==='extra'?extras[s.extra]:name==='frames'?frames[s.frames]:
      loan?'rental':
      name==='bike'&&s.pack&&s.lod===2?'streetBike':name;
    const skin=name==='bike'&&!s.lod?(s.gen?8:s.design.skin):0,key=s.style+32*s.lod+128*skin;
    let geometry;
    if(name==='body')geometry=s.gen?s.own.g:paintedBody(s.own,s.style&7);
    else{
      if(mesh&&mesh.userData.asset===asset&&mesh.userData.key===key&&mesh.userData.loan===loan){mesh.visible=true;return}
      geometry=loan?rentalGeometry(loan,s.lod,skin):getGeometry(asset,s.style,s.lod,skin);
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
    if(name!=='body'){mesh.userData.asset=asset;mesh.userData.key=key;mesh.userData.loan=loan}
    if(name==='body')mesh.material=s.gen?gentian.material:material;
    if(mesh.geometry!==geometry){
      mesh.geometry=geometry;
      if(geometry.morphAttributes.position)mesh.updateMorphTargets();
    }
    mesh.visible=true;
  }
  // Allocate the right size on the first pose. Keep the same skeleton
  // when the actor changes clothes or starts riding. Retire optional
  // joints after a delay, so a brief LOD reversal never churns textures.
  function fitRig(s,count,dt){
    const {rig,skeleton}=s;
    if(rig.length>count){
      s.retire+=dt;
      if(s.retire<3)return;
      while(rig.length>count)rig.pop().removeFromParent();
      skeleton.bones.length=skeleton.boneInverses.length=count;
    }else if(rig.length===count){
      s.retire=0;return;
    }
    s.retire=0;
    for(let k=rig.length;k<count;k++){
      const bone=new T.Bone();bone.name=joints[k];rig.push(bone);
      (parents[k]<0?s.branch:rig[parents[k]]).add(bone);
      if(skeleton){skeleton.bones.push(bone);skeleton.boneInverses.push(bindPose[k])}
    }
    if(!skeleton){
      s.skeleton=makeSkeleton(rig);
      if(!staff)for(const a of limbs){
        rig[a.upper].scale.set(.837,1,.837);
        rig[a.lower].scale.set(.827,1,.827);
      }
    }else{
      skeleton.dispose();skeleton.init();
      skeleton.poseRevision=-1;
    }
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
    const width=(leg?(u.scale.x+v.scale.x)*.5:staff?1:.832)*(1+.182*f);
    mid.scale.set(width,sqrt(1-.846*f)*(u.scale.y+v.scale.y)*.5,width);
    mid.quaternion.slerpQuaternions(u.quaternion,v.quaternion,.5);
  }
  function bendPose(s,a,legs){
    const rig=s.rig;
    const fore=rig[a.fore],upper=rig[a.upper],lower=rig[a.lower],elbow=rig[a.elbow];
    // Turning the palm can roll the watch nearly 180 degrees. The skin
    // around the elbow follows the bend without winding around the wrist.
    fore.position.copy(lower.position);fore.scale.copy(lower.scale);
    fore.quaternion.setFromUnitVectors(aim.copy(down).applyQuaternion(upper.quaternion),
      direction.copy(down).applyQuaternion(lower.quaternion)).multiply(upper.quaternion);
    roundBend(rig[a.arm],elbow,upper,fore,false);
    if(s.design.varsityTop){
      // Share the lift with the shoulder. A sideways reach compresses
      // the underside of the cap and pulls its outer edge over the joint.
      const cap=rig[a.shoulder];
      cap.position.copy(upper.position);cap.scale.copy(upper.scale);
      aim.copy(down).applyQuaternion(upper.quaternion);
      const lift=smooth((.929+aim.y)/1.421),spread=lift*smooth((abs(aim.x)-.115)/.46);
      cap.position.y+=.022*lift;
      cap.position.x+=a.s*(masculineFace(s.design.face)?.021:.01)*spread;
      cap.scale.x+=.82*spread;
      cap.scale.y=lerp(cap.scale.y,.735,spread);
      cap.quaternion.identity().slerp(upper.quaternion,.413);
    }
    if(legs)roundBend(rig[a.leg],rig[a.knee],rig[a.thigh],rig[a.shin],true);
  }
  function solveLeg(s,i,hipY,hipZ,fy,fz,turn,spread,bike,roll=0,foot=null){
    const a=limbs[i],k=s.rig,side=a.s;
    // Shift the pelvis onto the stance leg, counter-rotating relative
    // to the shoulders. The foot target remains fixed on the pavement.
    const size=staff?1:s.torsoHeight;
    const x=side*spread,hipX=side*(s.gen?.062:.087)*size+s.shift;
    if(foot){
      hipY+=side*s.shift*(.36-.17*s.rest);
      hipZ+=side*s.stride.drive*s.stride.power*.012;
    }
    const dy=fy-hipY,dz=fz-hipZ,dist2=max(.00001,dy*dy+dz*dz);
    // The bicycle and chair stay at their physical size. Retain the
    // student's leg length when the root switches to that fixed scale.
    const length=staff?.381:bike?.361+.295*s.heightDelta:.374;
    // Let the knee straighten progressively near maximum extension.
    const room=length*length-.25*(dist2+(x-hipX)**2);
    let bend=foot?sqrt(lerp(max(0,room),.5*(room+sqrt(room*room+.000103))+.000115,foot.weight)/dist2):
      sqrt(max(0,length*length/dist2-.25));
    if(s.planted){
      // Separate the tiny breathing offset from deliberate knee flexion.
      // Estimate the stance on the same ground with the pelvis raised,
      // then shorten the vertical reach by the actual squat or landing.
      const drop=s.drop,base=dist2+drop*(drop-2*dy);
      const level=1-smooth((abs(base-4*length*length)-.017)/.051);
      // As the hips come back to centre, share the bend between
      // both knees without shifting or rotating the soles.
      const flex=side===s.support?.014+.004*s.centre:.043-.004*s.centre;
      const depth=sqrt((flex*flex+max(0,base-dist2)*.25)/dist2);
      bend=lerp(bend,depth,s.planted*level);
    }
    const covered=s.design.outfit===3||s.design.outfit===5;
    // Leave room inside the bend on the raised pedal. Scaling the calf
    // as much as the seated leg makes it fold back into the thigh.
    const girth=1+(bike?.24:.74)*(size-1);
    k[a.thigh].scale.x=k[a.thigh].scale.z=covered?.76:.919*girth;
    k[a.shin].scale.x=k[a.shin].scale.z=covered?.78:.938*girth;
    let ky=hipY+dy*.5+dz*bend,kz=hipZ+dz*.5-dy*bend;
    // Between a planted stand and a fixed seat, blend the two lengths
    // and solve the knee against the moving ankle. Interpolating knee
    // positions directly used to stretch the calf as the foot stepped out.
    if(s.seat){
      const thighY=-.025+.203*s.heightDelta+side*.004,thighZ=.365+.292*s.heightDelta+side*.007;
      const calfY=-.4245-thighY,calfZ=(covered?.304-.008*side:.327-.032*side)+.215*s.heightDelta+.015-thighZ;
      const upper2=lerp(length*length,thighY*thighY+thighZ*thighZ,s.seat);
      const lower2=lerp(length*length,calfY*calfY+calfZ*calfZ,s.seat);
      const along=.5+.5*(upper2-lower2)/dist2;
      const lift=sqrt(max(0,upper2/dist2-along*along));
      ky=hipY+dy*along+dz*lift;kz=hipZ+dz*along-dy*lift;
    }
    // The femur slopes gently inwards. Fade the offset into the planted
    // stride, where the knee has to track the shoe through turns.
    const align=staff||bike||s.flying?0:1-(foot?foot.weight:0);
    const kneeX=.026*side*s.squat+lerp(foot||bike&&!s.electric?(x+hipX)*.5:x,
      (x+hipX)*.5-side*(masculineFace(s.design.face)?.007:.011),align);
    link(k[a.thigh],hipX,hipY,hipZ,kneeX,ky,kz,thighLength);
    link(k[a.shin],kneeX,ky,kz,x,fy,fz,shinLength);
    k[a.shoe].position.set(x,fy,fz);
    // Keep the footprint when moving to the fixed seat or bike frame.
    // Sole thickness stays fixed to the pedal and pavement contacts.
    k[a.shoe].scale.set(girth,1,size);
    k[a.shoe].rotation.set(turn,foot?foot.yawLocal:bike?0:standYaw(s,side),roll,'YXZ');
  }
  // A reach is defined at the shoulder and elbow, in chest space. Save
  // the pose on a change of gesture only. An interrupted lift can then
  // reverse from the actual hand position, including midway up a strap.
  function beginReach(s,key,t,dt,cut){
    const last=s.reachKey;
    const change=last!==key||s.wasAir&&!s.inAir;
    // Waving and sitting have their own arcs to and from a normal stand.
    const simple=s.reaching===1&&!s.wasAir&&(
      key==='free'&&(last==='wave'||last==='sit')||
      last==='free'&&(key==='wave'||key==='sit'&&(!s.stride.time||s.onBench)));
    if(cut||change&&(simple||t<=s.reachTime||last==='fixed'||key==='fixed'))s.reaching=1;
    else if(change){
      const r=s.rig;
      s.fromPose??=limbs.map(()=>({
        upper:V(),lower:V(),palm:new T.Quaternion(),scale:V(),shoe:V()
      }));
      for(let i=0;i<2;i++){
        const a=limbs[i],from=s.fromPose[i],palm=r[a.palm];
        from.upper.subVectors(r[a.lower].position,r[a.upper].position);
        from.lower.subVectors(palm.position,r[a.lower].position);
        from.palm.copy(palm.quaternion);from.scale.copy(palm.scale);
        from.shoe.copy(r[a.shoe].position);
        from.pitch=r[a.shoe].rotation.x;
        from.curl=-(r[a.knuckles]?.rotation.z||0)*a.s/1.13;
      }
      const chest=r[trunk];
      s.fromHeight=chest.position.y;s.fromDepth=chest.position.z;
      s.fromLean=chest.rotation.x;s.fromRoll=chest.rotation.z;
      s.fromTwist=chest.rotation.y;s.fromSway=chest.position.x;s.fromShift=s.shift;
      s.adjustFeet=s.wasAir||key==='sit'&&!s.onBench&&!!s.stride.time;
      s.bending=key==='free'&&last==='crouch'||last==='free'&&key==='crouch';
      s.fromPlanted=s.planted;s.fromDrop=s.drop;
      s.reachDuration=key==='jump'?.327:key==='cheer'?.392:key==='photo'?.44:key==='heart'?.384:
        key==='crouch'||last==='crouch'?.298:last==='photo'?.428:last==='jump'?.365:.351;
      s.reaching=0;
    }
    s.reachKey=key;s.reachTime=t;
    if(s.reaching<1)s.reaching=min(1,s.reaching+dt/s.reachDuration);
    return s.reaching;
  }
  const upperArc=V(),lowerArc=V(),endArm=V(),startArm=V(),midArm=V();
  const palmTurn=new T.Quaternion(),startPalm=new T.Quaternion();
  function swingBone(out,start,end,k,side,upper){
    // The unit directions may be almost opposite during a cheer. Guide
    // elbows out round the ribs and let the forearms travel forward.
    const before=start.length(),after=end.length();
    const dot=start.dot(end)/max(.00001,before*after);
    const arc=k*(1-k)*(.113+max(0,.37-dot));
    out.copy(start).multiplyScalar((1-k)/max(.001,before)).addScaledVector(end,k/max(.001,after));
    out.x+=side*arc*(upper?1.83:.44);
    out.z+=arc*(upper?1.13:2.22);
    out.setLength(lerp(before,after,k));
  }
  function blendReach(s,i,k){
    const a=limbs[i],r=s.rig,from=s.fromPose[i];
    const upper=r[a.upper],lower=r[a.lower],hand=r[a.palm];
    const root=upper.position;
    swingBone(upperArc,from.upper,endArm.subVectors(lower.position,root),k,a.s,true);
    endArm.subVectors(hand.position,lower.position);
    swingBone(lowerArc,from.lower,endArm,k,a.s,false);
    // Transport the two palm orientations to the same halfway point.
    // Across a near reversal (such as lowering a camera), a direct turn
    // from an endpoint can otherwise wind once around the forearm.
    swingBone(midArm,from.lower,endArm,.5,a.s,false);
    midArm.normalize();
    palmTurn.setFromUnitVectors(startArm.copy(from.lower).normalize(),midArm);
    startPalm.copy(from.palm).premultiply(palmTurn);
    palmTurn.setFromUnitVectors(endArm.normalize(),midArm);
    const palm=hand.quaternion.premultiply(palmTurn);
    palm.slerp(startPalm,1-k);
    palmTurn.setFromUnitVectors(midArm,direction.copy(lowerArc).normalize());
    palm.premultiply(palmTurn);
    hand.scale.lerp(from.scale,1-k);
    upperArc.add(root);lowerArc.add(upperArc);
    link(upper,root.x,root.y,root.z,upperArc.x,upperArc.y,upperArc.z,.205);
    link(lower,upperArc.x,upperArc.y,upperArc.z,lowerArc.x,lowerArc.y,lowerArc.z,.245);
    hand.position.copy(lowerArc);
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
      if(A==='cheer'&&!s.lod)b[a.palm].scale.setScalar(1);
      else if(A==='cheer')b[a.palm].scale.set(1.19,.59,1);
      else if(s.fresh)b[a.palm].scale.set(1.04,.59,1);
      else if(A==='photo')b[a.palm].scale.set(1.047,i?.611:.633,1);
      else b[a.palm].scale.set(grip?1.1:1,grip?.65:1,1);
    }
  }
  // The inverse bind is identity. Rotate around a point on the
  // relaxed palm by translating the pivot back after rotation.
  function fingerBend(b,x,y,z,rx,ry,rz){
    b.rotation.set(rx,ry,rz);
    b.position.set(x,y,z).sub(direction.set(x,y,z).applyQuaternion(b.quaternion));
  }
  function closeHand(s,i,A,g,progress){
    const r=s.rig,a=limbs[i],u=a.s;
    const run=g?g.jog*g.amount:0;
    const relaxed=.67*run+s.rest*(.12+.029*u*s.support-.022*s.centre);
    const target=A==='cheer'?1.162:A==='photo'?.41:s.fresh?.19:A==='heart'?.23:
      u<0?lerp(relaxed,.48,s.strap):lerp(relaxed,-.184,s.raise);
    const hold=progress<1?lerp(s.fromPose[i].curl,target,progress):target;
    const thumb=clamp(hold);
    fingerBend(r[a.knuckles],.001*u,-.055,0,0,0,-u*1.13*hold);
    fingerBend(r[a.digits],.002*u,-.083,0,0,0,-u*1.382*hold);
    fingerBend(r[a.thumb],-.004*u,-.026,.031,.66*thumb,-u*.26*thumb,-u*.847*thumb);
  }
  const gripTarget=V(),inverseChest=new T.Quaternion();
  // Work in the outward-facing half of the chest. The pole vector
  // chooses the direction of the fold, independently of wrist rotation.
  const elbowTarget=V();
  function reachElbow(dx,dy,dz,upper,lower,out,down,back,steering=false){
    const d2=max(.0001,dx*dx+dy*dy+dz*dz);
    const reach=clamp((d2+upper*upper-lower*lower)/(2*d2));
    const along=(out*dx-down*dy-back*dz)/d2;
    const ax=out-along*dx,ay=-down-along*dy,az=-back-along*dz;
    // Keep a soft bend on the far arm as the handlebars turn away.
    const room=upper*upper-reach*reach*d2;
    const slack=steering?.5*(room+sqrt(room*room+.000022))+.000068:max(0,room);
    const bend=sqrt(slack/max(.0001,ax*ax+ay*ay+az*az));
    return elbowTarget.set(reach*dx+bend*ax,reach*dy+bend*ay,reach*dz+bend*az);
  }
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
      const dx=.522+.049*v-shoulder,dy=-.19+.221*v+lift+.052*u,dz=-.077+.15*v+.134*u*v+tip;
      const male=masculineFace(s.design.face),upper=male?.257:.246,lower=male?.236:.223;
      const extend=min(1,.982*(upper+lower)/sqrt(dx*dx+dy*dy+dz*dz));
      const x=shoulder+dx*extend,y=.384+dy*extend,z=dz*extend;
      const fold=reachElbow(x-shoulder,y-.384,z,upper,lower,0,.74,.618);
      const ex=shoulder+fold.x,ey=.384+fold.y,ez=fold.z;
      const bank=1.482+atan2(y-ey,sqrt((x-ex)**2+(z-ez)**2));
      poseArms(s,i,A,x,y,z,ex,ey,ez,0,u*bank,-u*atan2(z-ez,x-ex),'YZX');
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
        if(sundress){
          gripTarget.set(.125*u,.164+.003*u,.264-.009*u);
          pitch=-1.107;roll=-.256*u;twist=-.54*u;
        }else{
          if(lap)gripTarget.set(.083*u,.314+.008*u,.328-.019*u);
          else{
            const swing=g?u*g.drive*g.power:0;
            gripTarget.set(.182*u,.152+.053*swing,.381+.138*swing);
          }
          pitch=lap?-1.912:-1.344;roll=lap?-.798*u:-.157*u;twist=lap?-1.319*u:-.44*u;
        }
      }else{
        // Wrap the fingers over the front, with the thumbs behind. The
        // shutter hand reaches higher than the hand steadying the body.
        prop=s.rig[s.fresh?letter:A==='photo'?photo:love];
        if(s.fresh){
          gripTarget.set(.202*u,-.047,.013);
          pitch=-2.287;roll=-.642*u;twist=.871*u;
        }else if(A==='photo'){
          gripTarget.set(.129*u,0,.002);
          pitch=i?-3.196:-3.169;roll=i?.042:.085;twist=-.312*u;
        }else{
          gripTarget.set(.116*u,-.025,-.005);
          pitch=-2.131;roll=-.274*u;twist=.914*u;
        }
        gripTarget.multiply(prop.scale).applyQuaternion(prop.quaternion).add(prop.position);
      }
      if(s.studying)gripTarget.sub(chest.position).applyQuaternion(inverseChest).divide(chest.scale);
      // Splay the elbows to clear a desk or lift the arms, otherwise tuck
      // them down alongside the body.
      const {x,y,z}=gripTarget;
      const out=A==='bike'?flare:s.studying||raised||lap?1:s.fresh?.851:.45;
      const down=s.studying?.17:raised?.25:lap?.595:1;
      const fold=reachElbow(x*u-shoulder,y-.384,z,.272,.244,out,down,.12,A==='bike');
      const ex=shoulder+fold.x,ey=.384+fold.y,ez=fold.z;
      if(raised){
        // Stack the fist above the elbow.
        pitch=-atan2(z-ez,ey-y);
        roll=atan2(x-u*ex,sqrt((y-ey)**2+(z-ez)**2));
        twist=-u*(A==='jump'?1.18:.42);
      }else if(s.liftProp){
        // Start with the wrists following the forearms. Turn the shutter
        // hand and the supporting palm into their grips on the way up.
        const reach=s.liftProp*.83;
        const tilt=-atan2(z-ez,ey-y)-pitch;
        pitch+=atan2(sin(tilt),cos(tilt))*reach;
        roll=lerp(roll,atan2(x-u*ex,sqrt((y-ey)**2+(z-ez)**2)),reach);
      }
      poseArms(s,i,A,x*u,y,z,ex,ey,ez,pitch,roll,twist);
      if(prop)s.rig[limbs[i].palm].quaternion.premultiply(prop.quaternion);
      return;
    }
    const satchel=s.design.bag===2&&u<0;
    const free=max(0,-u*settleSide),weight=max(0,u*settleSide);
    const male=masculineFace(s.design.face),forearm=staff?.268:male?.236:.223;
    // The elbow sits just behind the shoulder. Let the forearm fall back
    // towards the side seam, with a slight lag as the chest rises.
    const rest=.103+u*(.016*cos(time*1.37-.16)+.012*s.flair)+.009*sin(time*2.06)
      +.052*weight-.034*free-(satchel?.074:0)*s.rest;
    const flex=g?g.amount*(.122+.941*g.jog+.154*g.dash):0;
    const theta=g?lerp(rest,.128+.138*g.jog+.064*g.dash,g.amount)
      +u*g.drive*g.power*(.703+.19*g.jog+.053*s.flair):rest;
    // The forearm and wrist trail the shoulder at the two reversals.
    const tip=theta-.217-.152*free-.043*weight-(satchel?.13:0)*s.rest-flex+(g?u*g.power*(.445*(g.follow-g.drive)+(.161-.053*g.jog)*g.drive):0);
    // A satchel sits below one elbow. Swing around it with a slightly
    // raised arm, keeping the forearm and thumb outside the front flap.
    const outfit=s.design.outfit,padded=outfit===2;
    const room=satchel?(padded?.126:outfit===3?.103:.094):outfit===5?.082:sundress?
      .053+(i?0:.024*s.raise)+(g ? .058*abs(g.cross)*g.amount : 0):robe?.05:
      (padded?.04:outfit===0?.022:outfit===6?.012:0)+(s.design.bag===3?.027:0);
    // A relaxed upper arm hangs close to the ribs. Give the wrist more
    // room than the elbow over flared hems, and less under a heavy sleeve.
    const bib=outfit===7&&!s.design.varsityTop;
    const ease=staff||satchel||robe?0:(male?.004:.014)+(bib?.008:outfit===4?.017:outfit===1||outfit===7?-.003:padded?.018:.013);
    if(s.gen&&!s.seat&&(!i||!s.raise)){
      // The puff ends above the elbow. Use the measured, shorter upper
      // arm so the gloves clear both flounces throughout a walk.
      const drive=g?.amount||0,up=theta-.103,down=tip+.114;
      const elbow=.108+.035*drive,dy=.208+.176*(1-cos(up)),dz=-.176*sin(up);
      poseArms(s,i,A,.171+.054*drive,dy-.184*cos(down),dz+.004-.184*sin(down),
        elbow,dy,dz,down,u*.023*drive,-u*.14*drive);
      return;
    }
    const elbow=staff?.241:shoulder+.033+room*(satchel?.87:padded?.94:.52)+ease+.003*weight+.005*free;
    const upper=staff?.271:sqrt((male?.257:.246)**2-(elbow-shoulder)**2);
    const y=.384-upper*cos(theta),z=-upper*sin(theta);
    const tuck=g?g.power*(.029+.012*g.jog-(.025+.019*g.jog)*u*g.drive):0;
    const space=bib?.011:outfit===4?.014:outfit===6?.015:padded?.006:outfit===0?.002:0;
    const x=(staff?.24:male?.217:.21)+room+(satchel?0:outfit===3?(male?.011:.015):sundress?-.004:space)+
      (robe||padded||outfit===0?.003:-.001)*weight-.002*free-tuck*((satchel||robe)?.21:1);
    const curl=g?g.jog*g.amount:0;
    const twist=staff?0:-u*(.457-.066*s.rest+.103*free+.026*weight+.159*curl+(g ? .12*g.follow*g.power : 0));
    const bank=staff?0:u*clamp((x-elbow)/forearm,-.116,.083);
    const pitch=tip+(staff?-.093:.057-.069*curl+.047*free+.021*weight);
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
      const w=i?0:s.strap,puff=outfit===2,arm=male?.257:.246;
      let ex=elbow,ey=y,ez=z,dx=x-elbow,lift=-tip;
      if(w){
        // Curl the fingertips over the webbing. Keep the wrist ahead
        // of the buckle, allowing room behind a thick cuff or lapel.
        const wide=outfit===4||outfit===6;
        const gripX=.186,gripY=.304,gripZ=(male?.171:.175)+(puff?.045:wide?.031:0);
        const bend=reachElbow(gripX-shoulder,gripY-.384,gripZ,arm,forearm,.86,1,0);
        const sweep=sin(PI*w);
        ex=lerp(elbow,shoulder+bend.x,w)+.025*sweep;
        ey=lerp(y,.384+bend.y,w);ez=lerp(z,bend.z,w)+.043*sweep;
        dx=lerp(dx,gripX-shoulder-bend.x,w);
        lift=lerp(lift,atan2(gripZ-bend.z,.384+bend.y-gripY),w);
      }
      // As the hips settle, the arms clear the knees before coming to
      // rest. Leave extra space over the folds of a long gown.
      const seat=s.seat,arc=sin(PI*seat);
      const restX=.107+.006*u;
      const long=robe&&!sundress;
      const fabric=sundress?.111:long?.112-.003*u:outfit===7?.086:outfit<=1?.092:.095;
      const restZ=((sundress?.22:robe?.246:.261)+.244*s.heightDelta)/s.torsoHeight+.007*u;
      const rise=long?.142:.227;
      const restY=(fabric+(male&&!robe?.004:0)+rise*s.heightDelta)/s.torsoHeight+
        (s.rig[trunk].rotation.x-.055)*restZ;
      // Solve the resting elbow from the wrist and shoulder rather
      // than shortening the upper arm to bring a hand onto the knee.
      const outer=puff?.245:robe?.234:.223;
      const upper2=(male?.257:.246)**2-(outer-shoulder)**2,lower2=forearm**2-(outer-restX)**2;
      const dy=restY-.384,d2=dy*dy+restZ*restZ;
      const along=(d2+upper2-lower2)/(2*d2),bend=sqrt(max(0,upper2/d2-along*along));
      // Swing the forearm through an arc as the elbow clears the lap.
      // A straight line to the knees would fold the wrist into the elbow.
      const restElbowY=.384+along*dy-bend*restZ,restElbowZ=along*restZ+bend*dy;
      const aX=lerp(ex,outer,seat),aY=lerp(ey,restElbowY,seat)+.026*arc,aZ=lerp(ez,restElbowZ,seat)+.072*arc;
      const armScale=(seat>0&&seat<1||w>0&&w<1)?arm/sqrt((aX-shoulder)**2+(aY-.384)**2+aZ*aZ):1;
      let elbowX=shoulder+(aX-shoulder)*armScale,elbowY=.384+(aY-.384)*armScale,elbowZ=aZ*armScale;
      const wristX=lerp(dx,restX-outer,seat)+.038*arc;
      const handRadius=sqrt(max(.0001,forearm*forearm-wristX*wristX));
      const handAngle=lerp(lift,atan2(restZ-restElbowZ,restElbowY-restY),seat)+.21*arc;
      const wx=elbowX+wristX,wy=elbowY-handRadius*cos(handAngle),wz=elbowZ+handRadius*sin(handAngle);
      if(w){
        // The torso is slightly taller than it is wide. A horizontal
        // forearm would otherwise become shorter while lifting the hand.
        // Keep the fingertip path and solve in the scaled shoulder frame.
        const stretch=s.rig[trunk].scale.y/s.torsoHeight,extra=stretch*stretch-1;
        const upperLen=sqrt(arm*arm+(y-.384)**2*extra);
        const lowerLen=sqrt(forearm*forearm+(forearm**2-(x-elbow)**2)*cos(tip)**2*extra);
        const joint=reachElbow(wx-shoulder,(wy-.384)*stretch,wz,upperLen,lowerLen,
          elbowX-shoulder,(.384-elbowY)*stretch,-elbowZ);
        const hold=(1-seat)*smooth(w*6);
        elbowX=lerp(elbowX,shoulder+joint.x,hold);
        elbowY=lerp(elbowY,.384+joint.y/stretch,hold);
        elbowZ=lerp(elbowZ,joint.z,hold);
      }
      poseArms(s,i,A,wx,wy,wz,elbowX,elbowY,elbowZ,
        lerp(lerp(pitch,-2.976,w),sundress?-1.387:robe?-1.332:-1.419,seat),lerp(lerp(bank,.705,w),-.396*u,seat),
        lerp(lerp(twist,-1.09,w),-1.29*u,seat));
      const palm=s.rig[limbs[i].palm];
      if(w)palm.scale.set(1+.14*w,1-.2*w,1);
      return;
    }
    const radius=staff?forearm:sqrt(max(.001,forearm**2-(x-elbow)**2));
    poseArms(s,i,A,x,y-radius*cos(tip),z-radius*sin(tip),elbow,y,z,pitch,bank,twist);
    if(g&&!staff&&s.lod){
      const palm=s.rig[limbs[i].palm];
      palm.scale.set(1+.22*curl,1-.26*curl,1);
    }
  }

  const actions=new Set(['idle','walk','run','bike','crouch','jump','wave','heart','sit','cheer','photo']);
  const headHeight=[1.076,1.069,1.047,1.068],headWidth=[.432,.456,.445,.46],studyLift=[.011,.011,.006,.013];
  const eyeSpacing=[.0915,.094,.091,.092],eyeDepth=[.199,.198,.2,.199],hairTop=[.259,.261,.388,.298];
  const irisWidth=[1.013,1.026,1.049,1.],irisHeight=[1,.954,1.13,.984];
  const eyeWidth=[1.054,1.098,1.024,1.096],eyeHeight=[1.207,1.172,1.216,1.072];
  // Close quickly, linger for a fraction of a second and relax the lids
  // more slowly. Sample in seconds so a hitch never leaves a shut eyelid.
  const eyelid=d=>smooth(1-abs(d)/(d<0?.079:.134));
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
  for(let j=0;j<shoeSides;j++){
    const x=sin(TAU*j/shoeSides),z=cos(TAU*j/shoeSides);
    const w=.0755*Math.sign(x)*abs(x)**shoePower,d=.1175*Math.sign(z)*abs(z)**shoePower;
    soleRim.push([.79*w,-.0905,.034+.71*d],[.998*w,-.085985,.034+.996*d]);
  }
  // When the foot is pitched, a rounded toe or heel can cross the lip
  // before the tread does. Use the front seam and heel counter too.
  for(const [y,z,w] of [[-.068,.149,.007],[-.056,.14,.019],[-.068,-.081,.011],
    [-.045,-.078,.023],[-.013,-.076,.019]]){
    soleRim.push([w,y,z],[-w,y,z]);
  }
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
  // On static campus ground an idle walker need not sample the heel, toe
  // and two bevels again just because the upper body is breathing. Keep
  // one complete support solution per foot, including the deck selector.
  // A custom floor callback (e.g. a moving platform) still runs every time.
  function fitShoe(c,p,X,Z,yaw,size,u,lod,walking,fy,turn){
    const from=p.y,exact=p.id==='self';
    if(typeof floorAt==='function'&&c.x===X&&c.z===Z&&c.from===from&&c.yaw===yaw&&
      c.size===size&&c.lod===lod&&c.walking===walking&&c.exact===exact&&
      c.fy===fy&&c.turn===turn)return;
    c.x=X;c.z=Z;c.from=from;c.yaw=yaw;c.size=size;c.lod=lod;
    c.walking=walking;c.exact=exact;c.fy=fy;c.turn=turn;
    const sn=sin(yaw),cs=cos(yaw);
    const rear=groundAt(X-sn*.077*size,Z-cs*.077*size,from);
    const toe=groundAt(X+sn*.144*size,Z+cs*.144*size,from);
    let y=from,slope=0,lateral=0;
    if(abs(toe-from)<.47&&abs(rear-from)<.47){
      if(abs(toe-rear)<.079){
        slope=atan2(toe-rear,.221*size);
        y=rear+(toe-rear)*(.077/.221);
        if(!lod){
          const d=u*.072*size,edge=groundAt(X+cs*d,Z-sn*d,from);
          if(abs(edge-y)<.033)lateral=clamp((edge-y)/d,-.341,.341);
        }
      }else{
        // A stair nosing is a step, not an artificial steep ramp.
        // Include only a tread the turned shoe actually reaches.
        y=walking&&!lod&&exact?min(rear,toe):max(rear,toe);
      }
    }
    turn-=slope;
    const roll=atan2(lateral,cos(turn)-Math.tan(slope)*sin(turn));
    fy+=soleHeight(turn,slope,lateral)-.09+(y-from)/size;
    if(!lod){
      const lift=stepLift(X,Z,from+fy*size,yaw,turn,roll,size,from,exact);
      if(lift>.0005){fy+=(lift+.001)/size;y+=lift}
    }
    c.ground=y;c.slope=slope;c.roll=roll;c.height=fy;c.pitch=turn;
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
  // Steering and bank decay exponentially after stopping. Compare them
  // with the last solved pose so a slow turn still accumulates. One
  // microradian shifts the contact patch by less than a micrometre.
  function fitBicycle(s,p,theta,cs,sn,radius){
    const c=s.axles??={},dy=p.y,exact=p.id==='self';
    if(typeof floorAt==='function'&&c.x===p.x&&c.z===p.z&&c.y===dy&&c.theta===theta&&
       abs(c.steer-s.steer)<1e-6&&abs(c.tilt-s.tilt)<1e-6&&
       c.radius===radius&&c.lod===s.lod&&c.exact===exact)return c;
    let pitch=0,axleHeight=dy;
    const rearY=groundAt(p.x-.496*sn,p.z-.496*cs,dy),frontY=groundAt(p.x+.496*sn,p.z+.496*cs,dy);
    if(abs(rearY-dy)<.429&&abs(frontY-dy)<.429){
      pitch=clamp(atan2(rearY-frontY,.992),-.409,.409);
      axleHeight=.5*(rearY+frontY);
    }
    if(!s.lod&&abs(s.steer)>.001){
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
    if(!s.lod){
      const front=wheelLift(p,true,theta,pitch,s.tilt,s.steer,axleHeight,radius);
      const rear=wheelLift(p,false,theta,pitch,s.tilt,s.steer,axleHeight,radius);
      if(max(front,rear)>.001){
        pitch+=clamp((rear-front)*cos(pitch)/(.849+.143*cos(s.steer)),-.12,.12);
        axleHeight+=.5*(front+rear)+.001;
      }
    }
    c.x=p.x;c.z=p.z;c.y=dy;c.theta=theta;c.steer=s.steer;c.tilt=s.tilt;
    c.radius=radius;c.lod=s.lod;c.exact=exact;c.pitch=pitch;c.height=axleHeight;
    return c;
  }
  // Keep the relaxed foot targets through the first and final steps.
  function stanceWidth(s){return staff?.094:s.gen?.027:masculineFace(s.design.face)?.103:.083}
  function stanceSide(s){
    const face=s.design.face;
    return (face===1||face===3?-1:1)*(s.flair<-.54?-1:1);
  }
  function stanceDepth(s,u){
    return staff?.024:s.gen?0:.024-u*stanceSide(s)*(masculineFace(s.design.face)?.032:.047);
  }
  function standYaw(s,u,rest=s.groundedPose){
    if(s.gen)return u*.016;
    return u*(.061+rest*((masculineFace(s.design.face)?.066:.052)-u*stanceSide(s)*.017));
  }
  // Derive the walk, jog and sprint from the distance the controller or
  // interpolated peer actually covered. No step clock is sent over the wire.
  function stridePose(s,p,A,dt,reset,metres,size,cs,sn,rate){
    const g=s.stride;
    const low=A==='crouch',moving=A==='walk'||A==='run'||low;
    if(reset)g.time=0;
    if(A==='jump'||A==='sit'||A==='bike'||s.flying||s.fresh){g.time=0;return null}
    if(!moving&&!g.time)return null;
    const v=preview&&moving?(low?0:A==='run'?5.4:1.46):dt>.001?min(11,metres/(dt*size)):0;
    const go=moving&&(v>.065||dt===0&&(!low||g.time));
    const starting=!g.time;
    if(starting){
      if(!go)return null;
      s.phase=s.seed%1<.5?0:.5;
      g.length=g.coast=g.pivot=g.cross=g.corner=g.push=g.stop=0;g.pace=v;
      // Begin with the shoe already on the ground at the last idle pose.
      for(let i=0;i<2;i++){
        const f=g.feet[i],u=limbs[i].s,x=u*stanceWidth(s),z=stanceDepth(s,u);
        f.restX=x;f.restZ=z;f.restYaw=standYaw(s,u,staff?0:1);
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
    // A quick sprint toggle or two network snapshots in one frame can
    // cross the whole jogging range. Bound the change in posture, while
    // the stride itself still follows the distance covered this frame.
    const jogTarget=smooth((pace-1.5)/2.5),dashTarget=smooth((pace-4.12)/4.33);
    const change=dt*9.5;
    const jog=g.jog=starting?jogTarget:clamp(jogTarget,g.jog-change,g.jog+change);
    const dash=g.dash=starting?dashTarget:clamp(dashTarget,g.dash-change,g.dash+change);
    if(go&&v>0){
      const base=studentStride(v)*(1-.158*s.squat),stride=lerp(base,min(base,1.344),smooth((2.94-v*size)/.776));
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
    g.power=g.step*(.53+.29*jog+.18*dash)*(1-.39*s.squat);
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
      f.yawLocal=lerp(f.yaw0,f.restYaw,step);f.turn=f.pitch*(1-step);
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
    const yaw=f.yawLocal=lerp(f.restYaw,u*.061,amount)+k*f.da;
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
  function currentLoan(){
    return typeof activeCycle!=='undefined'&&B.cycleModels?.[activeCycle?.model]?activeCycle:null
  }
  // A short pendulum constrained by the canvas. Integrate the damped
  // response analytically so the leaf settles even after a dropped frame.
  function swingLeaf(s,dt,reset,force){
    const pin=s.own.anchor,joint=s.rig[leaf];
    if(reset||pin!==s.lastPin){
      joint.position.copy(pin);
      s.sway=force;s.swayRate=0;
    }else{
      const w=13,drag=4.6,fall=exp(-drag*dt);
      const a=cos(w*dt),b=sin(w*dt)/w,x=s.sway-force,v=s.swayRate;
      s.sway=force+fall*(a*x+b*(v+drag*x));
      s.swayRate=fall*(a*v-b*(drag*v+(w*w+drag*drag)*x));
    }
    const angle=clamp(s.sway,-.46,.46);
    joint.rotation.set(.196+.072*abs(angle),angle*.32,angle,'ZXY');
  }
  const inverseBody=new T.Quaternion();
  function animate(s,p,t,dt,fresh,immediate){
    const r=s.rig,A=actions.has(p.action)?p.action:'idle';
    const {face,features,mood,height,outfit}=s.design,masculine=!staff&&masculineFace(face);
    const stature=staff?1.026+.015*sin(s.seed):studentModelScale(height);
    s.heightDelta=staff?0:stature-studentModelScale(0);
    s.fresh=p.costume==='fresh'&&(A==='idle'||A==='crouch');
    s.studying=A==='sit'&&p.studying===true;
    const cycle=A==='bike',crouch=A==='crouch',sit=A==='sit',jump=A==='jump';
    s.loan=cycle&&!preview&&!staff&&(p.id==='self'||p.id==='me')?currentLoan():null;
    s.electric=!!s.loan?.electric;
    const radius=s.electric?.212:.317;
    const cheery=A==='cheer',wave=A==='wave',heart=A==='heart',shutter=A==='photo';
    // Choose the largest block needed before posing either side. A
    // switch from walking to riding in short sleeves grows the rig once.
    let count=cycle?baseBones:s.fresh||heart||shutter||cheery?propBones:walkingBones;
    if(!s.lod){
      if(staff||outfit===1||outfit===5||outfit===7)count=s.design.varsityTop?joints.length:armBones;
      else count=outfit===3?handBones:legBones;
    }
    // Keep the dress sleeve on the twist-free forearm joint. The
    // bike wrist sockets use the regular forearm in joint-local space.
    if(s.gen)count=armBones;
    fitRig(s,count,dt);
    if(!!s.skeleton.gen!==!!s.gen){
      // Only Gen has a non-identity bind. The player and bike still
      // share a single skeleton. Restore the campus bind on a change.
      const target=s.gen?genRig().inverses:bindPose;
      for(let i=0;i<s.rig.length;i++)s.skeleton.boneInverses[i]=target[i];
      s.skeleton.gen=s.gen;
    }
    const dy=p.y,theta=Number.isFinite(p.yaw)?p.yaw:0;
    const cs=cos(theta),sn=sin(theta);
    const outdoors=!preview&&!p.room&&p.x<4000&&typeof B.floor==='function';
    s.flying=!staff&&!preview&&(p.flying===true||p.activity==='飞行'||
      (p.room===''&&p.id!=='self'&&!p.costume&&A==='idle'&&outdoors&&dy-groundAt(p.x,p.z,dy)>.905));
    let pitch=0,axleHeight=dy;
    if(fresh){
      s.phase=s.seed%1;s.x=p.x;s.z=p.z;s.roll=0;s.steer=0;s.tilt=0;s.turn=0;s.heading=theta;
      s.raise=s.sitting=s.pedal=s.kneel=0;
      // Consecutive classroom ids differ by only .0271 in seed space.
      // Scatter their gestures around a cycle without a random frame clock.
      s.flair=staff?0:2*(s.seed*22.806%1)-1;
    }
    const moved=preview&&cycle&&s.gen?dt*3.8:Math.hypot(p.x-s.x,p.z-s.z);
    // The fastest downhill bicycle reaches 19.12 m/s and a boosted
    // flight can reach 126 m/s. Keep a hitch distinct from a teleport.
    const tracked=dt>.001&&moved<max(2,dt*(s.flying?130:cycle?21:17));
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
    const direct=immediate||reset||s.studying||s.fresh||s.flying||cycle||jump;
    if(direct)s.sitting=sit?1:0;
    else s.sitting=clamp(s.sitting+dt*(sit?1.96:A==='idle'?-2.55:-3.77));
    // Crouching changes the height of the hips, not the identity of the
    // planted shoe. Keep the same stride clock through entry and release.
    if(direct)s.kneel=+crouch;
    else s.kneel=clamp(s.kneel+dt*(crouch?3.32:-3.66));
    const squat=s.squat=smooth(min(s.kneel,1-s.sitting));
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
    if(cycle&&outdoors){
      const axles=fitBicycle(s,p,theta,cs,sn,radius);
      pitch=axles.pitch;axleHeight=axles.height;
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
    // A standing jump lasts about .79 s. Bring the arms down ahead of
    // landing. Posed photos and the wardrobe keep the peak silhouette.
    const posed=immediate||reset;
    const comingDown=jump&&!posed&&age>.42;
    const reachKey=cycle||s.studying||s.fresh?'fixed':s.flying?'fly':jump&&!comingDown?'jump':
      cheery||shutter||heart||crouch||sit||wave?A:'free';
    s.wasAir=!posed&&s.inAir;s.inAir=s.flying||jump;
    const progress=beginReach(s,reachKey,t,dt,posed);
    const carry=shutter||heart;
    const arms=smooth(carry?progress/.73:progress);
    const placeFeet=progress<1&&(s.inAir||s.adjustFeet);
    const follow=progress<1&&(placeFeet||!s.bending);
    const body=follow?smooth(progress/.77):1;
    // Absorb the impact before straightening. Do not displace the player,
    // change the camera height or alter the physics landing time.
    if(direct||sit)s.touchdown=1;
    else if(s.wasAir)s.touchdown=0;
    else if(s.touchdown<1)s.touchdown+=dt;
    const landing=s.touchdown<.262?smooth(s.touchdown/.087)*smooth((.262-s.touchdown)/.175):0;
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
    const breath=sin(time*1.665+.159*sin(time*.79)),breathing=.0033*breath;
    const bob=s.flying?.018*sin(time*3.46):cycle?.006*s.pedal*bounce:cheery?0:breathing*(1-seat);
    // Preserve the formal pair stance in front of the wedding backdrop.
    const suitShot=p.costume==='suit',gownShot=p.costume==='gown';
    // Settle over one hip, shoulders counterbalancing the weight transfer.
    // Fade back into the planted gait before the first foot takes off.
    const grounded=s.groundedPose=!staff&&!s.inAir&&!s.fresh&&!cycle?1-seat:0;
    s.planted=grounded*(1-squat)*(1-(g?.amount||0));
    const rest=(A==='idle'||crouch||wave||sit||g)?s.planted*(1-greeting):0;
    s.rest=rest;
    const poise=rest*((suitShot||gownShot)?.36:portrait?.74:1);
    // Let one leg take the weight. The free shoulder and wrist fall
    // forward a little. Keep the same stance while changing clothes.
    const side=s.support=stanceSide(s);
    // Occasionally ease back toward centre, with both shoes still
    // anchored. The strap, glance and breathing run on separate clocks.
    const ease=poise&&!portrait&&!still?smooth((sin(time*.463+.33*sin(time*.19))-.619)/.381):0;
    s.centre=poise*ease;
    const settleSide=side*poise*(portrait?1.24:1-.43*ease);
    const balance=poise*(.004*sin(time*.693)+.0017*s.flair)+settleSide*(masculine?.032:.036);
    // Start a strap adjustment only after a quiet pause. Do not jump
    // into the middle of a reach at a traffic stop. If the wearer starts
    // walking or removes the pack, lower the arm from its current angle.
    const canHold=poise&&!portrait&&!still&&A==='idle'&&!g&&!seat&&
      (s.design.bag===0||s.design.bag===3)&&outfit!==3&&outfit!==5;
    if(posed||time<s.restSince)s.restSince=-Infinity;
    if(!canHold)s.restSince=time;
    const adjust=(time+12)%12;
    const reach=canHold&&time-adjust+4>=s.restSince+1.12;
    const letGo=!posed&&!s.flying&&(reachKey==='free'||wave||sit);
    s.grip=reach?clamp(min((adjust-4)/.63,(7.4-adjust)/.68)):
      letGo?max(0,s.grip-dt*2.62):0;
    s.strap=smooth(s.grip);
    // Lengthen the standing stride without lifting seated riders off
    // their saddles or benches. The soles keep their old world anchors.
    // Match the change in leg reach while keeping a soft bend through
    // the downstroke. The saddle and hips slide together along the post.
    const post=cycle&&!s.electric?.094+.56*s.heightDelta:0;
    const rise=staff?.24:cycle?post:.235*(1-seat);
    const stride=g?g.step:0;
    const stepY=g?.586+(.018-.039*g.jog-.009*g.dash)*cos(2*phase)-.038*g.corner+.192*min(0,g.push):0;
    const pelvis=s.electric?.793:cycle?.824:lerp(suitShot?.618:.608,.516,seat);
    s.drop=squat*(.325-.092*stride)+(cheery?.017*(1-sin(9.4*time)):0);
    let hipY=rise-.006*abs(settleSide)-.0026*breath*rest+
      lerp(pelvis+bob,stepY,stride*(1-seat))-s.drop;
    let hipZ=s.electric?-.238:cycle?-.123-post*seatRake:
      (sit&&s.onBench?.276*(1-smooth((s.sitting-.21)/.79)):.072*settle)-.015*seat-squat*(.119-.041*stride);
    const forward=g?g.amount*(.046+.135*g.jog+.077*g.dash+.021*g.jog*sin(2*phase-.21)+g.push):0;
    let lean=s.flying?.355+.582*s.glide:s.electric?.2:
      cycle?.428+.36*s.heightDelta+s.pedal*(.067+.012*bounce):s.studying?.193:
      seat*(.055+.02*sin(time*1.51))+.246*settle+
      (1-seat)*lerp(shutter?.086:forward,.45-.036*stride,squat)+
      poise*((mood===3?.057:mood===5?-.018:.018)-.012*breath);
    const swing=g?.power||0,drive=cycle?s.pedal*sin(phase):0;
    const twist=g?g.drive*swing*(1+.21*g.jog):cycle?.34*drive+.66*s.steer:0;
    let sway=balance+(g?cos(phase-.118)*g.step*(.028-.012*g.jog):cycle?.013*drive:
      greeting?.018*greeting*sin(time*4.1):heart?.018*sin(time*2.95):0);
    s.shift=g?balance+(sway-balance)*.72:cycle?sway*.39:balance;
    let bodyRoll=cycle?-.21*s.tilt-.028*drive:
      -.927*balance-(g?(sway-balance)*.65+g.step*s.turn*(.012+.009*g.jog):0)-(s.flying?0:.017*s.turn)+.072*greeting+
      (heart?.066*sin(time*2.95):(.013-.008*rest)*sin(time*1.4));
    let chestYaw=twist*.139+balance*1.492+.046*settleSide-.042*s.strap+(g?.077*g.step*g.cross:0);
    if(body<1){
      hipY=lerp(s.fromHeight,hipY,body);hipZ=lerp(s.fromDepth,hipZ,body);
      lean=lerp(s.fromLean,lean,body);bodyRoll=lerp(s.fromRoll,bodyRoll,body);
      chestYaw=lerp(s.fromTwist,chestYaw,body);sway=lerp(s.fromSway,sway,body);
      s.shift=lerp(s.fromShift,s.shift,body);
      s.planted=lerp(s.fromPlanted,s.planted,body);s.drop=lerp(s.fromDrop,s.drop,body);
    }
    if(landing){
      const absorb=landing*(1-stride*.54)*(1-squat);
      hipY-=.052*absorb;hipZ-=.028*absorb;lean+=.087*absorb;
      s.drop+=.052*absorb;
    }
    // Lift the shoulders a little under the veil, leaving the skirt,
    // foot contacts and the distance between the pair untouched.
    const shoulderLift=gownShot?.039:0;
    r[trunk].position.set(sway,hipY+shoulderLift,hipZ);
    r[trunk].scale.y*=1+.0038*breath*rest;
    r[trunk].rotation.set(lean,chestYaw,bodyRoll,'YXZ');
    if(s.own.anchor){
      const step=g?.149*g.power*cos(phase-.53):.058*drive;
      swingLeaf(s,dt,reset||immediate,still?0:-bodyRoll+step+.083*s.turn);
    }
    s.lastPin=s.own.anchor;
    if(cycle||s.studying)inverseChest.copy(r[trunk].quaternion).invert();
    const sundress=s.design.sundress;
    if(sundress){
      // Ease the cloth after braking while the planted foot catches up.
      // Spread the folds across a sidestep and trail them in flight.
      const fold=r[hem],bend=cycle?1:seat+squat;
      const stride=g?(g.stop?sqrt(g.amount):g.amount)*(.41+.33*g.jog):jump?.67:0;
      const cross=g?abs(g.cross)*g.amount:0;
      // The back settles on the seat while each front panel follows its pedal.
      const lift=cycle?.052:.08*squat+.072*seat;
      const offset=cycle?-.039:-.033*squat-.018*seat+(g?-.064:.015)*stride*(1-squat);
      const pitch=s.flying?.17+.29*s.glide:cycle?-.25:lerp(-.034-.173*seat-.11*stride,.044,squat);
      const spread=s.flying?1.49:cycle?1.18:1+.1*seat+(g?1.255:1)*stride*(1-.78*squat);
      fold.position.set(sway*.7,hipY+lift,hipZ+offset);
      fold.rotation.set(pitch,.042*twist,bodyRoll*.44);
      fold.scale.set(1-.087*bend-.113*stride+.169*cross,cycle?.943:1-.053*squat-.219*seat,spread);
      // Keep the back falling vertically while the front turns over
      // the thighs. Convert the requested overhang to the hem's frame.
      const reach=cycle?.182:.266*squat+(.321+.658*s.heightDelta)*seat;
      const drop=cycle?-.141:-.022*squat+(s.lod?.058:.032-.148*s.heightDelta)*seat;
      r[waist].rotation.set(0,0,0);
      r[waist].scale.setScalar(1);
      r[waist].position.set(0,(reach*sin(pitch)-drop*cos(pitch))/fold.scale.y,
        (reach*cos(pitch)+drop*sin(pitch))/fold.scale.z);
    }
    if(outfit===3||outfit===5){
      // Gather the long robe over a lap, lift it off both pedals and
      // let it spread along the length of a stride. The waist stays fitted.
      const width=cycle?(outfit===5?.812:1.075):g?1.032+g.amount*(.103+.077*g.jog):
        s.flying?1.13:cheery||jump||moving?1.135:1.032+.103*squat-(outfit===5?.161:.045)*seat;
      // The leading knee lifts the front edge. Leave the trailing edge
      // long, widening the bell on each step instead of shortening it.
      const stride=g?abs(g.follow)*g.step:0;
      // Above the standard saddle setting let the front edge fall
      // farther, so a descending knee stays inside the pleats.
      const drape=s.flying?.913:cycle?.651+1.5*max(0,post-.094):lerp(g?1.444-g.amount*(.072+.148*g.jog)-.054*stride:
        jump?.818:lerp(1.444,.978,seat),.868,squat);
      const reach=s.flying?1.453:cycle?(s.lod?1.638:1.533):lerp(g?1.009+g.amount*(.492+.186*g.jog)+.316*stride:
        jump?1.455:lerp(1.009,1.318,seat),1.7+.14*stride,squat);
      const swingX=s.flying?.42:cycle?-.09:lerp(g?-.032+g.amount*(.018+.038*g.jog)+.035*stride:
        jump?-.395:cheery?-.175:lerp(-.032,-.116,seat)-.029*greeting,-.28,squat);
      // Lift the pleats over the knees, with the hem still falling toward
      // the ground. Undo that displacement on the blended waistband.
      const fold=r[hem],band=r[waist],bend=squat+seat;
      // Shift the front half with the knees while leaving the trailing
      // edge on the seat. Coarser meshes omit the protruding pleats.
      const overhang=cycle?.277*s.heightDelta:((s.lod?.052:.033)+.4*s.heightDelta)*seat;
      const lift=cycle?.018:.121*bend+((s.lod?.022:.005)+.2*s.heightDelta)*seat;
      const forward=(cycle?.087:.104*squat+.072*seat)+.4*overhang;
      fold.position.set(sway*.61,hipY+.023+.009*squat+lift,hipZ+forward);
      fold.rotation.set(swingX+(s.gen&&!cycle?.032:0)-.017*twist,twist*.061,bodyRoll*.44);
      fold.scale.set(width,drape,reach+2.57*overhang+.018*bounce);
      // The shin pulls back as the knee pushes forward. A separate
      // depth and centre for the upper folds keep the bell from bulging.
      const flex=g?g.amount*(.071+.034*g.jog):bend*.084;
      if(train>=0){
        const gather=cycle?.365:.067*squat+.538*seat;
        r[train].scale.set(1-.49*seat,1-gather,1);
        r[train].position.z=cycle?(s.lod?.051:.031):.054*seat;
      }
      if(cycle){
        // Gather the skirt above the pedals. Cover the rising knee
        // without fanning the open edge up towards the handlebars.
        const pedal=s.electric?0:cos(phase);
        band.position.set(0,(s.lod?.308:.25)-.03*(1-abs(pedal)),.001);
        band.rotation.set(-.336,0,.132*pedal);
        band.scale.set(1.154,.89,s.lod?1.448:1.42);
        if(s.gen){
          fold.scale.set(.97,.88,1.37);
          fold.position.z=hipZ+.117;
          band.position.y=.155-.026*(1-abs(pedal));
          band.scale.set(1.07,.86,1.24);
          r[train].scale.y=.78;
          r[train].position.z=-.05;
        }
      }else{
        band.position.set(0,.082*bend/fold.scale.y,(flex-.028*seat)/fold.scale.z);
        band.rotation.set(-.143*bend,0,0);
        band.scale.set(1,1,g?(1.016+g.amount*(.455+.297*g.jog)+.103*stride)/fold.scale.z:1+.327*seat);
      }
    }
    if(s.fresh){
      r[letter].position.set(0,.303,.279);
      r[letter].rotation.set(-.084,0,.017*sin(time*1.58));
    }
    const angle=heart?.113*sin(time*2.95):cheery?.058*sin(time*9.4):lerp(.018*nod,.132+.022*sin(time*4.1),greeting);
    // Keep the eye line and the collar stable when switching face shape.
    const officer=staff&&!s.lod,portraitFace=officer?patrolFace(s.style>>3):face;
    // Adult head dimensions vary less than stature. Carry the change
    // through the entire skull (including spectacles, lashes and hats),
    // keeping the lower neck fixed to its original collar seam.
    const headFit=staff?1:(s.gen?1:.956)-.31*s.heightDelta;
    const faceY=officer?patrol.y:staff?.566:headHeight[face]*.476*headFit;
    // The raised winter collar needs a little more clearance when
    // looking down. Keep the IK shoulder sockets fixed in every outfit.
    const headY=officer?patrol.height:staff?.656:outfit===2?.599:.59;
    r[head].scale.set(officer?patrol.x[(s.style>>3)&1]:staff?.393:headWidth[face]*headFit*.978,
      faceY,officer?patrol.z:staff?.47:.456*headFit);
    if(s.gen)r[head].scale.set(.465*headFit,.47*headFit,.456*headFit);
    // Reach a little forward over the book. The raised collar needs
    // different clearance under each jaw, especially at the back of the neck.
    const lift=s.studying?(outfit===2?studyLift[face]:.008):0;
    const depth=officer?patrol.depth:staff?.015:headDepth;
    r[head].position.set(0,headY+.0035*breath+lift,depth+(s.studying?.029:0));
    if(!s.lod){
      if(staff)r[neckRoot].scale.copy(r[head].scale);
      else r[neckRoot].scale.set(headWidth[face],headHeight[face]*.476,.456);
      r[neckRoot].position.set(0,headY,depth);
    }
    // Occasionally look up from the path. In a portrait keep the gaze
    // on the lens and preserve intentional expressions through exposure.
    const listening=staff&&p.listening;
    const attentive=!listening&&!portrait&&!still&&!shutter&&!s.fresh;
    // Follow the walkways to either side in turn, with a little variation
    // between passes. The eyes lead and the chin follows the same target.
    const looking=attentive&&poise?time*.407+.13*sin(time*.33)+s.flair:0;
    const glance=looking?poise*smooth((abs(sin(looking))-.797)/.203):0;
    const glanceSide=sin(looking)<0?-1:1;
    const duty=staff&&attentive?s.weight||0:0;
    const radio=s.duty==='radio'?duty:0,guide=s.duty==='guide'?duty:0;
    const hello=attentive?(staff&&s.duty==='wave'?duty:greeting):0;
    const helloAge=staff?t-s.dutySince:age;
    const nodHello=hello*smooth((helloAge-.08)/.22)*smooth((.78-helloAge)/.41);
    // Follow the hand tracing the right page. A taller reader looks
    // down more steeply because all seats use the same desk height.
    const bow=s.studying?.437+.886*(s.torsoHeight-1)-.019*sin(time*.73):-lean*.824;
    const look=s.studying?-.079-.071*sin(time*1.56):cycle||shutter||s.fresh?0:
      (portrait?.023:.056)*sin(time*1.13)*(g?1-g.amount:1)+.207*glance*glanceSide;
    const tiltFace=rest*(mood===2?.103:mood===3?-.082:mood===4?.067:mood===7?-.063:.036*s.flair)-.04*settleSide;
    // On a raised selfie tripod the face follows the real eye, after the
    // ceiling limit. Keep a comfortable neck angle even at full lift.
    const eye=(portrait&&p.faceLens||listening)&&camera?.position;
    const lensPitch=eye?clamp(atan2(eye.y-p.y-1.53*stature,Math.hypot(eye.x-p.x,eye.z-p.z))*.81,-.224,.381):0;
    r[head].rotation.set(bow-lensPitch+(shutter?.076:heart?.052:-.016)+.014*sin(time*2.1)
      +rest*(mood===3?.1:mood===6?-.058:0)-.052*glance+.074*nodHello+.121*radio,
      -chestYaw+(s.studying||s.fresh||portrait?0:s.turn*.078)+look+.149*radio-.142*guide,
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
      r[hair].scale.set(1,1/headFit,1/headFit);
    }else{
      const fall=s.studying?-.758*r[head].rotation.x:s.flying?.372:cycle?.119:.018;
      r[hair].rotation.set(fall+bounce*(.012+.067*swing),.029*nod-.23*look,-.042*twist-.33*tiltFace,'XYZ');
      r[hair].position.set(0,s.studying?.207*sin(r[hair].rotation.x):0,s.studying?-.017:0);
      r[hair].scale.set(1,s.studying?.904:1,1);
    }
    if(s.gen){
      // The tail roots follow the head. The tips hang under gravity and
      // stream back behind the shoulders when leaning into the handlebars.
      r[hair].quaternion.copy(r[head].quaternion).invert().multiply(inverseBody.copy(r[trunk].quaternion).invert());
      r[hair].rotateX((cycle?.29:seat?.22:.012)+.143*swing+.03*bounce*swing);
      r[hair].rotateZ(.018*sin(time*2.1)+.035*twist);
      r[hair].position.set(0,0,0);
      r[hair].scale.set(1,(cycle?.76:1-.36*seat-.16*squat)/headFit,1);
    }
    if(staff&&s.lod)r[mouth].position.set(0,-.105,.204);
    else if(officer&&portraitFace===3)r[mouth].position.set(0,lipLine-.007,.2044);
    else r[mouth].position.set(0,lipLine,s.lod?.219:.202);
    const response=cheery||heart?1:hello;
    if(officer){
      const voice=p.speech||0;
      r[mouth].scale.set(1+.081*voice+.062*response,.61+1.68*voice+.103*response+radio*(.163+.14*sin(16.1*time)),1);
      if(listening&&!still)r[head].rotation.x+=.021*voice;
    }else r[mouth].scale.set(1+.062*response,1+.103*response+radio*(.163+.14*sin(16.1*time)),1);
    const blinkT=(time+9.6)%9.6;
    const closed=mood===1||mood===3;
    const smile=cheery?smooth((sin(9.4*time-.53)-.28)/.607)*smooth(age/.142):
      heart?smooth((cos(age*3)-.65)/.259)*smooth(age/.124):
      wave?smooth((age-.221)/.119)*smooth((.743-age)/.163):0;
    const blink=closed?1:portrait||still?+cheery:
      max(smile,eyelid(blinkT-1.24),eyelid(blinkT-6.63-.42*s.flair));
    // Eyes lead a head turn, especially when steering or glancing up
    // from the path. Keep the iris within its lid and a pose on the lens.
    const focus=attentive&&!s.lod&&!staff&&!s.studying;
    const scan=focus&&looking?poise*smooth((abs(sin(looking+.074))-.788)/.139)*glanceSide:0;
    const gazeX=focus?clamp(scan*.0035+s.turn*.00115,-.0042,.0042):0;
    const gazeY=focus?.00162*abs(scan)+.00144*hello:0;
    const wheel=phase;
    if(cycle){
      r[saddle].position.set(0,post,-post*seatRake);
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
    // Receive a prop below the chest, then lift it into the final grip.
    const liftProp=s.liftProp=carry?1-smooth((progress-.59)/.41):0;
    if(heart){
      r[love].position.set(.011*sin(time*2.95),.302+.016*sin(time*4)-.15*liftProp,.328);
      r[love].rotation.z=.075*sin(time*2.95-.38);
      r[love].scale.setScalar(1+.057*sin(time*5.3));
    }
    if(shutter){
      // Align the top of the camera with the open eye, leaving clearance
      // for the rims of the glasses and the underside of a baseball cap.
      r[photo].position.set(-.034*headFit,r[head].position.y-.043-.29*liftProp,
        .19-.109*(1-headFit)+.126*liftProp);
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
      const coarse=staff&&s.lod,man=officer?portraitFace===3:masculine;
      const e=coarse?.091:eyeSpacing[features],t=coarse?.201:eyeDepth[features]-(s.lod?0:.006);
      r[a.eye].position.set(u*e,coarse?-.019:features===3?-.026:-.031,t);
      r[a.eye].rotation.set(0,(s.lod?.38:man?.505:.54)*u,(mood===5?-.111:mood===4?.102:features===1?.085:.015)*u);
      const open=closing>.78?.001:1;
      r[a.eye].scale.set(open*irisWidth[features]*(s.lod?1:eyeWidth[portraitFace]),
        max(.001,1-closing)*irisHeight[features]*(mood===5?.834:1)*(coarse?1:s.studying?.319:.341)*
        (s.lod?(masculine?.991:1.119):eyeHeight[portraitFace]),open);
      if(officer&&man){r[a.eye].scale.x*=.962;r[a.eye].scale.y*=.941}
      r[a.blink].position.copy(r[a.eye].position);
      r[a.blink].rotation.copy(r[a.eye].rotation);
      r[a.blink].scale.setScalar(closing>.78?1:.001);
      if(!coarse)r[a.blink].scale.y*=.508;
      if(!staff){
        // Lead the idle glance with the eyes. Each iris travels under
        // the lid so a blink, wink or change of outfit cannot detach it.
        if(s.studying)r[a.focus].position.set(-.0021*sin(time*1.56+.29)-.0008*u,-.0029,0);
        else r[a.focus].position.set(gazeX,gazeY,0);
      }
      hands(s,i,comingDown?'idle':A,time,g,sundress,settleSide);
      if(arms<1)blendReach(s,i,arms);
      if(!s.lod&&!staff){
        if(cycle)r[a.palm].scale.setScalar(.0001);
        else closeHand(s,i,A,g,arms);
      }
      const foot=g?g.feet[i]:null;
      let fy=.091,fz=stanceDepth(s,u),turn=0,spread=stanceWidth(s),heelRoll=0;
      if(cycle){
        const lengthScale=staff?1:s.torsoHeight;
        if(s.electric){
          // The ankle moves with shoe length. Keep the ball of each
          // foot on the same place on the fixed electric footboard.
          fy=.289+.0905;fz=.06+u*.018-.034*lengthScale;spread=.082;
        }else{
          const y=.295+crankLength*u*cos(wheel),z=crankLength*u*sin(wheel);
          // The pedal follows the shoe pitch while remaining centred under
          // the ball of the foot. Both hinge positions share a single phase.
          // Drop the toe on recovery to leave room above the heel.
          const recovery=u*(.489*cos(wheel)-.872*sin(wheel));
          turn=.046+.081*sin(wheel)*u+.49*smooth((recovery+.25)/1.25);
          r[ped[i]].position.set(u*pedalOffset,y,z);
          r[ped[i]].rotation.x=turn;
          const ball=.048*lengthScale;
          fy=y+.11*cos(turn)+ball*sin(turn);fz=z-ball*cos(turn)+.11*sin(turn);spread=pedalOffset;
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
        // Keep the shins together under the narrower front of a gown.
        const gown=outfit===3||outfit===5;
        fz=lerp(fz,(gown?.304-.008*u:.327-.032*u)+.215*s.heightDelta,step);
        spread=lerp(spread,gown?.096:.107,step);
        fy+=.032*sin(PI*step);
        if(foot){
          fy=lerp(.091+foot.lift,fy,step);fz=lerp(foot.zLocal,fz,step);
          turn=foot.turn*(1-step);spread=lerp(foot.xLocal*u,spread,step);
        }
      }else if(jump){
        // Draw the leading knee up first and extend both legs for contact.
        const tuck=posed?1:1-smooth((age-.382-.031*u)/.391);
        fz=lerp(fz,u>0?.199:-.188,tuck);fy+=(u>0?.1:.041)*tuck;
        turn=(u>0?-.179:.383)*tuck;spread=lerp(spread,.145,tuck);
      }else if(foot){
        fy+=foot.lift;fz=foot.zLocal;turn=foot.turn;spread=foot.xLocal*u;
      }
      if(s.inAir)fy=max(fy,.001+soleHeight(turn));
      if(placeFeet){
        const start=s.fromPose[i],takeoff=smooth(progress/.726);
        spread=lerp(u*start.shoe.x,spread,takeoff);
        fz=lerp(start.shoe.z,fz,takeoff);
        // The outgoing ankle already includes the toe or heel clearance.
        // Subtract it once before ground contact is solved again below.
        const clearance=s.inAir?0:soleHeight(start.pitch)-.09;
        fy=lerp(start.shoe.y-clearance,fy,takeoff);turn=lerp(start.pitch,turn,takeoff);
      }
      if(!cycle&&!jump&&!s.flying){
        const size=s.obj.scale.y;
        const X=p.x+size*(cs*u*spread+sn*fz),Z=p.z+size*(-sn*u*spread+cs*fz);
        const yaw=theta+(foot?foot.yawLocal:standYaw(s,u));
        let y=dy,slope=0;
        const planted=fy<.147;
        if(outdoors&&!sit){
          const contact=s.stride.feet[i].contact??={};
          fitShoe(contact,p,X,Z,yaw,size,u,s.lod,!!foot,fy,turn);
          y=contact.ground;slope=contact.slope;heelRoll=contact.roll;
          fy=contact.height;turn=contact.pitch;
        }else fy+=soleHeight(turn)-.09;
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
      solveLeg(s,i,foot?hipY:hipY+u*balance*(.36-.17*rest),hipZ,fy,fz,turn,spread,cycle,heelRoll,foot);
      if(!s.lod||s.gen){
        if(staff||outfit===1||outfit===5||outfit===7)bendPose(s,a,outfit!==5);
        else if(outfit!==3){
          roundBend(r[a.leg],r[a.knee],r[a.thigh],r[a.shin],true);
        }
      }
    }
    const style=s.style>>3;
    let top=officer?patrol.top:staff?.233:hairTop[style];
    if(s.extra===2)top=max(top,style===3?.402:.368);
    if(s.extra===3)top=max(top,style===3?.354:.316);
    const capped=outfit===3&&p.hatAway!==true;
    r[mortar].scale.setScalar(capped?1:.001);
    r[chignon].scale.setScalar(capped?.001:1);
    if(capped)top=.319;
    if(outfit===5)top=max(s.gen?.418:.296,top);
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
    if(progress<1){
      // The prop appears as the fingers close. Use the unscaled sockets
      // for the target so neither wrist crosses the centre line.
      if(heart)r[love].scale.multiplyScalar(max(.0001,smooth((progress-.52)/.21)));
      if(cheery)r[cheer].scale.multiplyScalar(max(.0001,smooth((progress-.55)/.31)));
    }
    show(s,'frames',!s.pack&&s.frames>0&&s.extra!==1);show(s,'letter',s.fresh);
    if(s.gen){
      if(preview&&A==='idle')gentian.rest(r);
      gentian.eyes(r,gazeX*38+(preview&&p.expression==='look'?-.174:0),gazeY*38);
    }
    show(s,'body',true);show(s,'extra',!s.pack&&!!s.extra);show(s,'bike',cycle);show(s,'heart',heart);
    show(s,'photo',shutter&&progress>=.662);show(s,'cheer',cheery);
    if(s.gen&&!s.lod){
      const lids=s.meshes.body.morphTargetInfluences;
      for(let i=0;i<2;i++){
        const b=preview&&p.expression==='closed'?1:preview&&p.expression==='wink'?i:
          preview&&p.expression?0:shutter&&i?1:blink;
        lids[2*i]=1-abs(2*b-1);lids[2*i+1]=max(0,2*b-1);
      }
    }
  }
  // A bounded pool keeps reconnects inexpensive. IDs remain opaque; no labels
  // or user-entered strings are ever rendered by these meshes.
  const active=new Map(),pool=[],seen=new Set(),closest=[];
  function update(players,t=0,dt=.016667){
    ++serial;seen.clear();shadows.count=0;
    firstMark=shadows.instanceMatrix.count;lastMark=0;
    // Use the same maximum interval as sceneStep. A shorter clock makes
    // real tyre travel look like a teleport and resets the rider's pose.
    dt=clamp(Number.isFinite(dt)?dt:.016667,0,.158);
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
      if(staff){
        if(fresh||p.duty!==s.duty||s.dutySince>t)s.dutySince=t;
        s.duty=p.duty;s.weight=p.weight;
        s.openPalm=p.openPalm;s.waveTime=p.waveTime;
      }
      else if(!preview&&B.traffic)B.traffic.players.push(p);
      s.stamp=serial;s.style=clamp(p.color|0,0,31);
      const raw=staff?0:clamp(p.look|0,0,0x7fffff),extra=staff?0:clamp(p.extra|0,0,3);
      const dress=p.costume==='graduate'?3:p.costume==='suit'?4:p.costume==='gown'?5:0;
      const gen=!dress&&isGentian(raw,extra,s.style);
      const key=raw+(extra<<23)+(dress<<25)+(gen?1<<27:0);
      if(s.appearance!==key){
        const outfit=unpackWardrobe(raw,extra);
        const look=dress?styleWith(styleWith(outfit.look,'outfit',dress),'bag',1):outfit.look;
        s.appearance=key;s.design=decodeStyle(look);
        s.look=look|(!dress&&outfit.summer?0x800000:0);
        s.design.sundress=!dress&&outfit.summer&&s.design.outfit===1;
        s.design.varsityTop=!dress&&outfit.summer&&s.design.outfit===7;
        s.gen=gen;s.frames=gen?0:s.design.frames;s.extra=outfit.extra;
        if((dress||s.design.outfit===3)&&s.extra>1)s.extra=0;
      }
      const d=camera?.position?camera.position.distanceToSquared(s.obj.position.set(p.x,p.y,p.z)):0;
      const busy=seen.size>16&&p.id!=='self';
      const near=busy?5.8*groupScale:11*zoom,mid=busy?17*groupScale:39*zoom;
      const lod=preview?previewLOD:d<=priority||d<(near+(s.level===0?2:0))**2?0:d<(mid+(s.level===1?4:0))**2?1:2;
      const peer=!special&&!p.costume&&p.id!=='self'&&p.id!=='me';
      s.level=lod;
      selectBody(s,lod,peer&&lod>0,staged&&peer,d,!saver&&d<(6.1*zoom)**2);
      s.obj.visible=true;animate(s,p,t,dt,fresh,immediate);
    }
    shadows.visible=shadows.count>0;students.visible=active.size>0;
    if(lastMark){
      const a=shadows.instanceMatrix;
      // Two simulation steps can occur before the next render. Keep
      // any dirty span the renderer has not consumed yet.
      if(a.clearUpdateRanges){
        let start=firstMark*a.itemSize,end=lastMark*a.itemSize;
        const pending=a.updateRanges[0];
        if(pending){start=min(start,pending.start);end=max(end,pending.start+pending.count)}
        a.clearUpdateRanges();a.addUpdateRange(start,end-start);
      }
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
  let worn=-1,lastPaint;
  function dressHands(person){
    const look=person?.look|0,gen=isGentian(look,person?.extra,person?.color);
    const tone=gen?8:look>>>7&7,dye=person?.color&7;
    const coat=person?.extra===1&&(look>>>18&3)?1:look>>>13&7;
    const loan=currentLoan();
    // Zero is the standard bicycle. Borrowed bars use the same five
    // styles as the parked and skinned frames, offset by one.
    const model=loan?loan.model+1:0,id=model*1024+coat*72+tone*8+dye;
    const paint=loan?.tint??0xebb434;
    if(id===worn&&paint===lastPaint)return;
    worn=id;lastPaint=paint;
    const gripFit=grips[model]??=buildTemplate('handlebar',model,0);
    grip.geometry=gripFit.g;
    const short=!gen&&(coat===1||coat===5||coat===7);
    grip.geometry.setDrawRange(0,short?gripFit.bare:Infinity);
    const sleeve=gen?rgb(0x181726):coat===3?rgb(0x202638):coat===4?rgb(0x29324a):
      coat===6?rgb(0xe9eced):swatches[dye][0];
    const edge=gen?rgb(0x35344a):coat===3?swatches[dye][-stole-1]:coat===4||coat===6?rgb(cream):swatches[dye][1];
    const attr=gripFit.g.attributes.color;
    for(let i=0;i<gripFit.tones.length;i++){
      const tag=gripFit.tones[i];
      if(!tag)continue;
      const c=tag===254?rgb(paint):tag>=8?gripInk(tone,tag):tag===7?edge:sleeve;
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
