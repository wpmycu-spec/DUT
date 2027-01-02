// The old appearance bits remain readable in saves and peer packets.
// CampusCast maps them to a fitted student before the first pose.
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
// All student patterns share a 165 cm sole-to-crown drawing space.
// Accessories, horn tips and hair ornaments stand above that line.
function studentModelScale(height){
  return studentDyes.height[height]/165;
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

// Full stride (two steps) in metres for a 165 cm student. Divide
// speed by stature first, then scale distance back for the actual shoe.
// Keep fast runners from simply stepping faster on a short rig.
function studentStride(v){
  // At campus walking speed let the supporting leg travel from heel
  // to toe. Lengthen the step before adding the brisk-walk cadence.
  const walk=Math.min(1.55,.377+.536*v+.099*Math.max(0,v-1.45));
  const hz=v<=2.1?walk:walk+.72*(1-Math.exp((2.1-v)*.295));
  return Math.max(.51,v/hz);
}

// A joint matrix is affine, including after applying its inverse bind.
// Put translation in the spare channel of each basis vector. Keep Three's
// full CPU matrices for picking, pose queries and bind-pose inspection.
const campusJoints={
  // Three can retain disposal listeners for a previous GL context.
  // Release while that context is lost. The next view can upload the
  // existing CPU pose, even when the wearer hasn't moved in between.
  release(root){
    const palettes=new Set();
    root.traverse(o=>{
      if(o.isSkinnedMesh)o.skeleton?.dispose();
      if(o.castPalette){
        o.dispose();
        palettes.add(o.castPalette.value);
      }
    });
    for(const texture of palettes)texture?.dispose();
  },
  shader(shader){
    shader.vertexShader=shader.vertexShader.replace('#include <skinning_pars_vertex>',`
      #ifdef USE_SKINNING
        uniform mat4 bindMatrix,bindMatrixInverse;
        uniform highp sampler2D boneTexture;
        mat4 getBoneMatrix(const in float i){
          int j=int(i);
          #ifdef CAST_GROUP
            j+=int(instanceColor.x);
          #endif
          vec4 a=texelFetch(boneTexture,ivec2(0,j),0);
          vec4 b=texelFetch(boneTexture,ivec2(1,j),0);
          vec4 c=texelFetch(boneTexture,ivec2(2,j),0);
          return mat4(vec4(a.xyz,0.),vec4(b.xyz,0.),vec4(c.xyz,0.),vec4(a.w,b.w,c.w,1.));
        }
      #endif
    `);
  },
  skin(shader){
    campusJoints.shader(shader);
    // Most vertices follow just one joint. Blend only nonzero weights,
    // then reuse that transform for both the point and the normal.
    // The mesh bind matrix is identity. The inverse joint binds are already
    // included in the pose texture. No tangent maps are used.
    shader.vertexShader=shader.vertexShader.replace('#include <skinbase_vertex>',`
      #ifdef USE_SKINNING
        mat4 pose=getBoneMatrix(skinIndex.x);
        if(skinWeight.x<1.){
          pose*=skinWeight.x;
          if(skinWeight.y>0.)pose+=skinWeight.y*getBoneMatrix(skinIndex.y);
          if(skinWeight.z>0.)pose+=skinWeight.z*getBoneMatrix(skinIndex.z);
          // A short vertex attribute reads as (x,0,0,1), (x,y,0,1) or
          // (x,y,z,1). Real 16-bit influences can be as small as
          // 1/65535. Only the implicit w=1 needs a sum check.
          if(skinWeight.w>0.&&(skinWeight.w<1.||skinWeight.x+skinWeight.y+skinWeight.z<.999))
            pose+=skinWeight.w*getBoneMatrix(skinIndex.w);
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
  },
  write(rig,dst=rig.boneTexture.image.data,k=0){
    const src=rig.boneMatrices;
    for(let i=0;i<src.length;i+=16,k+=12){
      dst[k]=src[i];dst[k+1]=src[i+1];dst[k+2]=src[i+2];dst[k+3]=src[i+12];
      dst[k+4]=src[i+4];dst[k+5]=src[i+5];dst[k+6]=src[i+6];dst[k+7]=src[i+13];
      dst[k+8]=src[i+8];dst[k+9]=src[i+9];dst[k+10]=src[i+10];dst[k+11]=src[i+14];
    }
  },
  texture(){
    const n=this.boneInverses.length;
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
    campusJoints.skin(shader);
    const part='varying vec3 vPortraitPart;\n';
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
// Standing offsets are in metres. Arc is an amplitude ratio, phase and
// elbow bend are radians in chest space. The feet keep the same planted
// phase for local players and remote visitors, even during a sudden stop.
function carriage(width,depth,arc,phase,bend,roll,lean,tilt){
  return {width,depth,arc,cos:Math.cos(phase),sin:Math.sin(phase),bend,roll,lean,tilt};
}
const studentCarriage={
  // Tennis and badminton differ most on the backswing. The basketball
  // player keeps a wider base, the hiker stays low under the pack.
  qinghe:   carriage(.081, .051,1.04, .045, .035,1.00, .011,-.018),
  xiacheng: carriage(.079,-.054,1.09, .159, .164,1.13, .023, .061),
  linyue:   carriage(.122, .041,1.11,-.107,-.151, .88, .033,-.042),
  yuning:   carriage(.075, .033, .81,-.163,-.214, .91,-.014, .058),
  chenzhou: carriage(.096,-.038, .88,-.196,-.126, .81, .018,-.054),
  zhixia:   carriage(.072,-.029, .79,-.092,-.079, .84,-.006, .031),
  jiangxu:  carriage(.109, .056, .96,-.234,-.202,1.14,-.013, .052),
  taotao:   carriage(.093, .063,1.12, .213, .194,1.25, .026,-.016),
  wenyu:    carriage(.114,-.046, .91, .106, .101, .83, .054,-.021),
  gentian:  carriage(.067, .038, .83,-.123,-.112, .79,-.013, .021),
  reen:     carriage(.072,-.032, .76,-.214,-.211, .85, .008,-.046),
  glm:      carriage(.071, .035, .81,-.154,-.117, .84, .003, .026),
  guard:    carriage(.105, .02, .81,-.075,-.035, .74,-.006, .008),
  guardF:   carriage(.087,-.023, .89, .084, .017, .85, .002,-.019)
};

function buildAvatars(B,staff=null,preview=false,previewLOD=0){
  const T=THREE, PI=Math.PI, TAU=2*PI;
  const {sin,cos,sqrt,abs,min,max,atan2,exp}=Math;
  const clamp=(x,l=0,h=1)=>max(l,min(h,x));
  const smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
  const lerp=(a,b,k)=>a+(b-a)*k;
  const V=(...a)=>new T.Vector3(...a);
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
  const skin=0xffcc9f,skinShadow=0xe89675,cream=0xfff6e2,
    navy=0x20324d,red=0xe94267,dark=0x283044,silver=0xc8d2d9,bronze=0xf6bb56;
  const material=new T.MeshPhongMaterial({vertexColors:true,shininess:11,specular:0x12131a});
  if(!preview&&typeof campusClothingLight==='function')campusClothingLight(material);
  portraitFinish(material,preview);
  const students=new T.Group();students.name=staff?'大工保卫':'连理同行';if(!preview)B.add(students);
  let camera=null,groups=null,groupView=null;
  if(!preview&&typeof B.tick==='function')B.tick((_,__,ctx)=>{
    camera=ctx.camera;
    // Activity cameras may switch the time of day after the pose update.
    // Apply the fill to the frame being drawn, including the first photo.
    const n=ctx.night||0;
    material.emissive.setRGB(n*.013,n*.011,n*.013);
    CampusCast.night.value=n;
    // Only combine a live, single-view crowd. A portrait, mirror or
    // scripted shot needs its own culling and independent silhouettes.
    if(groupView===camera&&camera&&ctx.mirrorWater===null&&ctx.indoor!=='dorm'){
      groups??=CampusCast.groups(students);
      groups.draw(active,camera);
    }
    groupView=null;
  });

  // These guides transfer motion to the selected skinned model. Face,
  // fingers and garments belong to that model, not to the prop skeleton.
  const joints=[],parents=[];
  function slot(label,parent=-1){parents.push(parent);joints.push(label);return joints.length-1}
  const trunk=slot('衣身'),head=slot('脑袋',trunk),hair=slot('发梢',head);
  const limbs=[-1,1].map(s=>({
    s,
    upper:slot('衣袖'+s,trunk),lower:slot('小臂'+s,trunk),palm:slot('手'+s,trunk),
    thigh:slot('大腿'+s),shin:slot('小腿'+s),shoe:slot('鞋'+s)
  }));
  const headDepth=-.01;
  // Append the prop and cycle joints only while their meshes are in use.
  const walkingBones=joints.length;
  const love=slot('爱心',trunk),photo=slot('相机',trunk),flash=slot('闪光',photo);
  const cheer=slot('加油',head),letter=slot('录取通知书',trunk);
  const propBones=joints.length;
  const frame=slot('自行车架'),fork=slot('转向柱'),front=slot('前轮',fork),rear=slot('后轮'),crank=slot('曲柄');
  const saddle=slot('车座'),seatRake=.138/(.766-.295);
  // At full steering lock the rear of the front tyre sweeps past
  // the ball of the leading foot. Keep both pedals outside that arc.
  const crankLength=.16,pedalOffset=.148;
  const ped=[slot('左踏板'),slot('右踏板')];
  const baseBones=joints.length;
  // Fit the garment to the natural rest length before posing it. Bone
  // extension then measures only stride and riding, not tailoring.
  const thighLength=.374,shinLength=.374;
  const shoeSides=24,shoePower=.784;
  // Joint centres are inside the sleeve cap. Both the pose solver and
  // the skin must use the same socket, including while reaching for props.
  const shoulderSpan=[.172,.153,.156,.178];
  const shoulderOf=s=>staff?.18:shoulderSpan[s.design.face];
  const fit=new Float32Array(joints.length).fill(1);
  for(const a of limbs){
    fit[a.thigh]=thighLength/.26;fit[a.shin]=shinLength/.255;
  }
  // Primitives are copied into each skinned mesh. Retain the small set of
  // unit shells across LOD changes, so a crowded room needs only one of each.
  const spheres=new Map(),cylinders=new Map(),tubes=new Map();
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
  // Accessories and most street outfits follow just one bone per vertex.
  // Omit unused channels, retaining zeroes for Three's CPU-side Vector4
  // reads (ray casting, fitting and skinning). No weight is requantised.
  class JointAttribute extends T.BufferAttribute {
    getY(i){return this.itemSize>1?super.getY(i):0}
    getZ(i){return this.itemSize>2?super.getZ(i):0}
    getW(){return 0}
    getComponent(i,k){return k<this.itemSize?super.getComponent(i,k):0}
  }
  function packSkin(g){
    const {skinIndex,skinWeight}=g.attributes;
    const weights=skinWeight.array,indices=skinIndex.array;
    let width=1;
    for(let i=0;i<weights.length;i+=4){
      if(weights[i+3])return;
      if(weights[i+2])width=3;
      else if(width===1&&weights[i+1])width=2;
    }
    const bones=new Uint8Array(skinIndex.count*width),blend=new Uint8Array(bones.length);
    for(let i=0,j=0;i<weights.length;i+=4)for(let k=0;k<width;k++,j++){
      bones[j]=indices[i+k];blend[j]=weights[i+k];
    }
    g.setAttribute('skinIndex',new JointAttribute(bones,width));
    g.setAttribute('skinWeight',new JointAttribute(blend,width,true));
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

  // Shared index staging for handlebars, vehicles and handheld props.
  class Faces {
    constructor(capacity){
      this.indices=new Uint32Array(capacity);
      this.length=0;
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
  function buildTemplate(name,style,lod){
    const near=lod===0,mid=lod<=1,far=lod>=2,reduced=far&&name==='bike';
    const n=near?12:mid?8:6,v=near?8:mid?5:4;
    const P=[],C=[],K=[],I=new Faces(1536),D=[],matrix=new T.Matrix4(),scale=V();
    const quat=new T.Quaternion(),angles=new T.Euler(),axis=V(0,1,0),delta=V();
    const finish=near&&['bike','rental','handlebar'].includes(name)?[]:null;
    const cuffs=name==='handlebar'?{}:null;
    let lastTone,r16,g16,b16;
    function point(k,x,y,z,tone){
      if(finish)finish.push(tone===skin?1:0,0);
      // Neighbouring rows usually start with the same base colour.
      if(tone!==lastTone){
        const c=tone<0?swatches[0][-tone-1]:rgb(tone);
        r16=Math.round(c.r*65535);g16=Math.round(c.g*65535);b16=Math.round(c.b*65535);
        lastTone=tone;
      }
      P.push(x,y*fit[k],z);
      C.push(r16,g16,b16);
      const wrist=name==='handlebar'&&tone===0xebb434?254:0;
      D.push(tone<0?-tone:wrist);K.push(k);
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
        else sides=min(sides,k===photo?n:mid?5:4);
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
    function loft(k,c,rows,count=n,power=.89,bottom=true,top=bottom,rise=0,armholes=null){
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
          // Leave each armhole open for the edging or the sleeve.
          if(armholes&&j>armholes.row&&j<=armholes.row+armholes.width&&
             abs((i+.5)%(count/2)-count/4)<armholes.width/2)continue;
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
    // Local coordinates run out along the grip, up from the rubber and
    // forward over the bar. Both views share the same contact surface;
    // the close camera also resolves each knuckle and the turned cuffs.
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
      let index=I;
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
      function section(ring){
        if(last)bridge(last,ring);
        else end(ring,false);
        last=ring;
      }
      if(first){
        // Each pattern is cut once per bar, in millimetres along the forearm.
        // Its two wrists share one index list, even for a one-sided accessory.
        function piece(key){
          index=cuffs[key]??=[];last=null;
        }
        // Follow the same tapered forearm inside all sleeves. Turn the lining
        // inward at the open end so there is no disc across the wrist.
        function sleeve(key,rows,n=24){
          piece(key);
          for(const [z,w,c,fold=0,shade=0] of rows){
            const ring=[],x=6-.327*(z+77),y=27-.055*max(0,-z-106)-.00035*max(0,-z-106)**2
              -.0158*max(0,-z-174)**2;
            for(let i=0;i<n;i++){
              const a=TAU*i/n,u=sin(a),v=cos(a);
              const flute=key==='lace'&&z>=-114;
              const wave=flute?cos(6*a+.008*z):cos(5*a+.025*z)+.37*sin(7*a-.061*z);
              const rib=key==='knit'&&z>-108;
              const r=w+fold*wave+(rib?.22*(i%2):0);
              const roll=(flute?.61*fold*wave:0)+.075*w*u;
              const shadow=shade+.05*abs(fold)*(1-wave)+(rib?.083*(i%2):0);
              const tape=key==='knit'&&c===cloth&&i>=3&&i<=5;
              const tab=rib&&c===highlight&&(i<=6||i>=30);
              const tone=tape?letters:tab?stole:c;
              ring.push(vertex((x+r*u)*.001,(y+.87*r*v)*.001,(z+roll)*.001,shadow,tone));
            }
            section(ring);
          }
        }
        sleeve('knit',[
          [-263,52,cloth,1.2],[-189,49,cloth,1.6],[-147,46,cloth,1.5],
          [-132,47,cloth,2.6],[-123,46,cloth,2.4],[-115,43,cloth,1.6],
          [-111,40,cloth,.7],[-109,34,stitch,0,.34],[-107,33,cuff],
          [-100,32.5,cuff],[-99.6,32.5,highlight],[-87,31.9,highlight],
          [-86.6,31.9,cuff],[-79,31.1,cuff],[-77.5,30,stitch],
          [-77,28,stitch,0,.24],[-79,25,stitch,0,.5]
        ],32);
        sleeve('bell',[
          [-263,52,cloth],[-189,48,cloth,1.5],[-145,49,cloth,2],
          [-124,51,cloth,2],[-119,52,cuff,2],[-117.5,52,stitch,2],
          [-117,52.1,highlight,2],[-115,52.6,highlight,2],[-114.5,52.6,cuff,2],
          [-104,54,cuff,2],[-103.5,54,highlight,2],[-101.5,54.2,highlight,2],
          [-101,54.2,stitch,2],[-97,54.7,cuff,2],[-96,54.7,cuff,2],
          [-95,53,cloth,2,.24],[-98,51,cloth,2,.48],[-136,39,cloth,1,.52]
        ]);
        sleeve('lace',[
          [-263,51,cloth],[-189,49,cloth,1.4],[-152,47,cloth,1.7],
          [-138,46,cloth,2.3],[-124,42,cloth,1.3],[-119,35,cloth,1,.25],
          [-116,32,cloth,0,.45],[-114,32,cuff,.32],[-111,34,highlight,1],
          [-103,39,highlight,2.8],[-88,46,cuff,4.5],[-80,51,cuff,5.1],
          [-79.5,51,stitch,5.1],[-78,52,stitch,5.1],[-77,52,cuff,5.1],
          [-76,51,cuff,5.1],[-79,49,highlight,5,.24],[-111,30,highlight,.5,.5]
        ],48);
        sleeve('suit',[
          [-263,50,cloth],[-189,47,cloth,.65],[-142,44,cloth,.46],
          [-112,42,cloth,.25],[-108,42,cloth],[-107,41,stitch],
          [-107,37,stitch,0,.18],[-106,35,cuff,0,.23],[-102,35,cuff],
          [-93,34,cuff],[-92,33,cuff],[-93,29,cuff,0,.42],[-97,25,cuff,.2,.51]
        ]);
        // Small convex ornaments use the tangent plane of the back of the
        // wrist. A low rolled rim catches the light when steering.
        function stud(key,x,y,z,r,h,c,n=10){
          piece(key);
          const rounds=key==='beads'?[[.28,-.96],[.81,-.59],[1,0],[.81,.59],[.28,.96]]:
            [[.72,-1],[1,-.17],[.88,.57],[.48,.94]];
          for(const [f,lift] of rounds){
            const ring=[];
            for(let i=0;i<n;i++){
              const a=TAU*i/n;
              ring.push(vertex(.001*(x+r*f*sin(a)),.001*(y+h*lift),.001*(z-r*f*cos(a)),0,c));
            }
            section(ring);
          }
          end(last,true);
        }
        for(const z of [-117,-129,-141])stud('suit',8-.327*(z+77),64,z,4,2,highlight);
        if(s<0){
          // The GLBs wear the watch or bracelet on HandL only.
          sleeve('strap',[[-92,24,cloth],[-91,29,cloth],[-88,30,cloth],
            [-80,29,cloth],[-77,28,cloth],[-76,24,cloth]]);
          sleeve('beads',[[-91,26,cloth],[-89,28.5,cloth],[-85,28,cloth],[-83,26,cloth]]);
          for(let i=0;i<16;i++){
            const a=TAU*i/16;
            stud('beads',9+28.5*sin(a),27+23.6*cos(a),-87+1.4*sin(2*a),5.54,5.54,
              i===1||i===9?highlight:cloth,8);
          }
          sleeve('watch',[[-106,26,cloth],[-105,30,cloth],[-103,31,cloth],
            [-100,31,cloth],[-99,30.5,cloth],[-81,29.5,cloth],[-80,30,cloth],
            [-77,30,cloth],[-75,28,cloth],[-74,24,cloth]]);
          stud('watch',10,54,-90,20,4,cuff,28);
          stud('watch',10,57,-90,17.4,1.9,highlight,28);
          for(let j=0;j<12;j++){
            const a=TAU*j/12;
            stud('watch',10+13.7*sin(a),58.55,-90+13.7*cos(a),j%3?.75:1.16,.63,stitch,5);
          }
          for(const [a,r,c] of [[.74,11,stitch],[-1.47,8,stitch],[2.71,13,letters]]){
            piece('watch');
            for(const h of [-1,r]){
              const ring=[];
              for(let i=0;i<6;i++){
                const t=TAU*i/6,w=(c===letters?.41:.89)*sin(t);
                ring.push(vertex(.001*(10+h*sin(a)+w*cos(a)),.060+.00065*cos(t),
                  .001*(-90+h*cos(a)-w*sin(a)),0,c));
              }
              section(ring);
            }
            end(last,true);
          }
          stud('watch',10,61,-90,1.86,.75,cuff);
        }
      }
      // Sweep the wrist out into a soft dome.
      index=I;last=null;
      const n=first?40:16;
      // Allocate six samples across each knuckle, with a coarser return
      // under the bar. Keep the web continuous into the heel of the hand.
      const back=first?Array.from({length:n},(_,i)=>{
        const j=i>n/2?i-n:i;
        const a=abs(j)<=12?Math.asin(.08*j):Math.sign(j)*(1.287+.23182*(abs(j)-12));
        const u=sin(a),v=cos(a),line=abs(j)<=7?(.5+.5*cos(j*PI/3))**3:0;
        return {u,v:v+.36*max(0,v)*(1-v),line,roll:smooth((v-.05)/.48)};
      }):null;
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
        [-.13,.024,.029,.001,.046],[-.098,.013,.026,.007,.047],
        [-.077,.006,.024,.008,.046]);
      for(let j=0;j<palm.length;j++){
        if(!first&&j>2&&j%2)continue;
        const [z,cx,w,lo,hi]=palm[j];
        const ring=[],t=smooth((z+.047)/.033);
        const bottom=max(lo,sqrt(max(0,radius*radius-z*z))-.0003);
        // Ease the outer contour past the bend in the contact surface.
        const side=lerp(-.004,radius-.0003,smooth((z+.043)/.043));
        for(let i=0;i<n;i++){
          const a=TAU*i/n,u=first?back[i].u:sin(a),v=first?back[i].v:cos(a);
          const base=smooth((-.83*u-.56*v-.68)/.32)*smooth(1-abs((z+.033)/.024));
          const x=cx+w*u-.003*base;
          const low=lerp(bottom,side,smooth((v+.71)/.7)*smooth((z+.058)/.021));
          const y=lerp(low,hi,lerp(.5+.5*v,pad(v),t))-.0015*base;
          const shade=.51*smooth((.84-v)/1.5)+.23*smooth((-z-.035)/.034)+.13*base;
          if(first){
            const bend=smooth((z+.065)/.041),{line,roll}=back[i];
            const groove=line*smooth((z+.039)/.04)*roll;
            const dip=bend*roll*(.0083+.0017*u+.0018*u*u);
            const heel=.0023*u*smooth(1-abs((z+.052)/.016));
            const flush=.068*roll*smooth(1-abs((z+.009)/.023));
            ring.push(vertex(x*(1-.103*bend)+heel,y-dip-.0011*groove,z,shade+.14*groove+flush));
          }else ring.push(vertex(x,y,z,shade));
        }
        section(ring);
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
          const a=TAU*i/n,v=first?back[i].v:cos(a),r=lerp(radius-.0003+lift,outer,pad(v));
          const shade=.51*smooth((.84-v)/1.5)+.25*smooth(turn/1.85);
          if(first){
            const {u,line,roll}=back[i],tip=smooth((turn-1.94)/.81);
            const tuck=(1-smooth(turn/1.15))*roll*(.0083+.0017*u+.0018*u*u);
            const groove=line*roll*(1-tip);
            const d=r-tuck-groove*(.0011+.0025*smooth(turn/.55));
            const span=.897+.128*smooth(turn/.79);
            ring.push(vertex((bias+w*u)*span,d*cos(turn),d*sin(turn),shade+.33*groove+.04*roll*(1-smooth(turn/.68))));
          }else ring.push(vertex(bias+w*sin(a),r*cos(turn),r*sin(turn),shade));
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
          const f=.5-.5*cos(t),reach=first?smooth(f*1.29):0;
          const x=first?-.017-.019*reach+.015*size*sin(a):-.035+.0185*size*sin(a);
          const y=first?.024-.030*f+.016*size*cos(a):.015+.018*size*cos(a);
          const z=first?min(-.051+.039*f,-sqrt(max(0,radius*radius-y*y))):-.033-.0165*cos(t);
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
        bar(fork,dark,[s*.166,.901,.386],[s*.269,.901,.386],.0205,near?16:8);
      }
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
      // Keep a broad top plate for the shutter and supporting fingertips.
      // The lower shell and grip curve in to clear palms and turned cuffs.
      const top=near?.0738:mid?.068:.062;
      if(near){
        loft(photo,navy,[[-.068,.074,.032],[-.053,.091,.045],[.017,.091,.0455],
          [.047,.113,.0455],[.067,.091,.032]],n,.51);
        loft(photo,silver,[[.020,.086,.033,.004],[.030,.098,.046,.004],
          [.066,.125,.046,.004],[top,.096,.0327,.004]],n,.51);
        loft(photo,0x434448,[[-.061,.016,.022,.027,-.070],[-.048,.019,.029,.031,-.073],
          [.020,.019,.029,.031,-.071],[.044,.024,.029,.031,-.083],[.062,.018,.021,.027,-.082]],n,.51);
      }else{
        // The simpler hands place their finger pads lower. Keep the top
        // plate under the index finger without adding a per-frame offset.
        loft(photo,navy,[[-.068,.074,.032],[-.053,.091,.045],[.020,.091,.0455],[top-.008,.091,.038]],n,.51);
        loft(photo,silver,[[.021,.090,.036,.004],[top-.008,mid?.117:.092,.046,.004],[top,mid?.090:.086,.033,.004]],n,.51);
        loft(photo,0x434448,[[-.061,.016,.022,.027,-.070],[.020,.019,.029,.031,-.071],
          [.056,.020,.027,.031,-.081]],n,.51);
      }
      bar(photo,silver,[0,0,.04],[0,0,.084],.058,near?22:12);
      bar(photo,0x111824,[0,0,.081],[0,0,.091],.047,near?22:12);
      orb(photo,0x2e5e72,0,0,.092,.034,.034,.012);
      orb(photo,0xd1ebf6,-.012,.012,.104,.011,.011,.003);
      cushion(photo,0xfff8c7,far?.067:.081,.047,.049,far?.032:.048,.027,.022);
      cushion(photo,0xbf4646,far?-.079:-.088,top+.006,.006,near?.028:mid?.018:.016,.017,near?.021:mid?.014:.012);
      if(mid)arc(photo,dark,[-.070,-.052,.021],[0,-.261,.035],[.070,-.052,.018],.005);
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
    if(name==='letter')drawLetter();
    else if(name==='bike')drawBike();
    else if(name==='rental')drawRental();
    else if(name==='handlebar')drawHandlebar();
    else if(name==='heart')drawHeart();
    else if(name==='photo')drawCamera();
    else if(name==='cheer')drawCheer();
    // Smooth each cuff on its own surface, then keep only enough room
    // in the live index buffer for the largest cut. All styles share one draw.
    const g=new T.BufferGeometry(),bare=I.length;
    let trim=0;
    if(cuffs)for(const key in cuffs){
      const ids=cuffs[key];
      trim=max(trim,ids.length);
      I.push(...ids);
      cuffs[key]=K.length<65536?new Uint16Array(ids):new Uint32Array(ids);
    }
    g.setIndex(new T.BufferAttribute(I.slice(K.length),1));
    g.setAttribute('position',new T.Float32BufferAttribute(P,3));
    // Rigid weights are exactly one or zero. Normalised attributes keep
    // these values exact and avoid retaining 32-bit weights per vertex.
    // The detached handlebar is a single rigid Mesh, never a SkinnedMesh.
    const count=cuffs?0:K.length;
    const joints=new Uint8Array(count*4),weights=new Uint8Array(count*4);
    for(let i=0;i<count;i++){
      joints[4*i]=K[i]-walkingBones;weights[4*i]=255;
    }
    g.setAttribute('color',new T.Uint16BufferAttribute(C,3,true));
    if(finish)g.setAttribute('portraitPart',new T.Uint8BufferAttribute(finish,2));
    if(!cuffs){
      g.setAttribute('skinIndex',new T.BufferAttribute(joints,4));
      g.setAttribute('skinWeight',new T.BufferAttribute(weights,4,true));
    }
    surfaceNormals(g,reduced);
    if(cuffs)g.setIndex(new T.BufferAttribute(g.index.array.slice(0,bare+trim),1));
    packLocal(g,'position');
    if(!reduced)packLocal(g,'normal');
    return {g,tones:new Uint8Array(D),cuffs,bare};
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
    const key=name+'-'+lod,dye=model==='bike'?choice&7:0,uid=key+'-'+dye+'-'+tone;
    if(painted.has(uid))return painted.get(uid);
    if(!templates.has(key)){
      const cut=buildTemplate(model,0,lod);
      packSkin(cut.g);
      templates.set(key,cut);
    }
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
  // The first 15 joints guide the wearer on the CPU. Props only bind
  // to the remaining joints, so their skin indices and texture start here.
  const bindPose=joints.slice(walkingBones).map(()=>new T.Matrix4());
  const bound=new T.Matrix4();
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
    // Keep Three's full CPU matrices for ray casts and pose queries.
    const {bones,boneInverses,boneMatrices,boneTexture}=this;
    for(let i=0;i<bones.length;i++){
      const pose=bones[i].matrixWorld,bind=boneInverses[i];
      (bind===bindPose[i]?pose:bound.multiplyMatrices(pose,bind)).toArray(boneMatrices,i*16);
    }
    if(boneTexture){
      campusJoints.write(this);
      boneTexture.needsUpdate=true;
    }
    this.poseRevision=revision;
  }
  function makeSkeleton(rig){
    const skeleton=new T.Skeleton(rig.slice(walkingBones),bindPose.slice(0,rig.length-walkingBones));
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
      // The parent and the local transform are both affine. The
      // homogeneous row is fixed along the entire hierarchy.
      const a=bone.parent.matrixWorld.elements,b=bone.matrix.elements,c=bone.matrixWorld.elements;
      const ax=a[0],ay=a[1],az=a[2],bx=a[4],by=a[5],bz=a[6],cx=a[8],cy=a[9],cz=a[10];
      for(let j=0;j<12;j+=4){
        const x=b[j],y=b[j+1],z=b[j+2];
        c[j]=ax*x+bx*y+cx*z;
        c[j+1]=ay*x+by*y+cy*z;
        c[j+2]=az*x+bz*y+cz*z;
      }
      const {x,y,z}=bone.position;
      c[12]=ax*x+bx*y+cx*z+a[12];
      c[13]=ay*x+by*y+cy*z+a[13];
      c[14]=az*x+bz*y+cz*z+a[14];
      bone.matrixWorldNeedsUpdate=false;
    }
  }
  function newFoot(){
    return {restX:0,restZ:0,x:0,z:0,yaw:0,dx:0,dz:0,da:0,release:0,
      xLocal:0,zLocal:0,yawLocal:0,turn:0,weight:0,lift:0,
      sx:0,sy:0,sz:0,yaw0:0,pitch:0,targetYaw:0,locked:false,landing:false,contact:null};
  }
  function newActor(){
    const obj=new T.Group(),rig=[],meshes=Object.create(null);
    const branch=new T.Group();
    branch.visible=false;branch.matrixAutoUpdate=false;
    branch.bones=rig;branch.updateMatrixWorld=poseBranch;
    obj.add(branch);
    // Use one actor layout for every first action, even when a cyclist
    // reconnects as a student at a desk. The hot pose loop can then read
    // the same fields on a mixed crowd without adding keys mid-stride.
    return {obj,branch,rig,skeleton:null,meshes,slot:null,stamp:-1,style:0,yTop:0,retire:0,
      figure:null,design:null,level:2,lag:0,quiet:0,shadowStart:-1,shadowEnd:0,
      offscreen:false,turning:false,lead:0,transfer:0,stepAside:0,activity:null,room:null,costume:null,flightRequested:false,reduced:false,
      duty:undefined,weight:undefined,action:null,motion:null,motionTime:undefined,motionId:0,start:0,seed:0,flair:0,phase:0,
      x:0,z:0,heading:0,roll:0,steer:0,tilt:0,turn:0,lookAhead:0,ribs:0,bank:0,electric:false,loan:null,
      onBench:false,studying:false,fresh:false,flying:false,glide:0,torsoHeight:1,
      raise:0,sitting:0,seat:0,pedal:0,shift:0,lastBlink:-1,faceFront:false,speech:0,
      heightDelta:0,kneel:0,squat:0,groundedPose:0,planted:0,rest:0,support:0,centre:0,drop:0,
      inAir:false,wasAir:false,airSpread:0,touchdown:1,lowHands:0,hatAway:false,
      openPalm:0,waveTime:0,dutySince:0,axles:null,barDelta:null,propLevel:-1,
      cameraVisible:false,cameraGrip:0,heartGrip:0,fist:0,liftProp:0,
      reachKey:null,reachTime:0,reaching:1,reachDuration:0,adjustFeet:false,bending:false,
      fromPose:null,fromHeight:0,fromDepth:0,fromLean:0,fromRoll:0,fromTwist:0,fromSway:0,
      fromShift:0,fromPlanted:0,fromDrop:0,fromRest:0,fromCamera:0,fromHeart:0,
      fromFist:0,fromLow:0,fromAirSpread:0,
      stride:{time:0,pace:0,coast:0,feet:[newFoot(),newFoot()],
        length:0,pivot:0,cross:0,corner:0,push:0,stop:0,rejoin:0,support:0,amount:0,adjust:0,
        drift:0,brace:0,braking:0,fold:0,
        jog:0,dash:0,walk:0,duration:0,lengthScale:0,reach:0,drive:0,follow:0,step:0,power:0,
        sin:0,cos:0,sin2:0,cos2:0,rock:0}};
  }
  const identity=new T.Matrix4();
  function show(s,name,active){
    let mesh=s.meshes[name];
    if(!active){if(mesh)mesh.visible=false;return}
    const loan=name==='bike'?s.loan:null;
    // Fingers belong to the wearer's skin. A close bicycle has a
    // detailed fork, bell and pedals, never a second pair of hands.
    const detail=min(s.level,2),asset=loan?'rental':name==='bike'&&detail===2?'streetBike':name;
    const key=s.style+32*detail;
    if(mesh&&mesh.userData.asset===asset&&mesh.userData.key===key&&mesh.userData.loan===loan){mesh.visible=true;return}
    const geometry=loan?rentalGeometry(loan,detail,0):getGeometry(asset,s.style,detail);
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
    mesh.userData.asset=asset;mesh.userData.key=key;mesh.userData.loan=loan;
    if(mesh.geometry!==geometry)mesh.geometry=geometry;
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
      skeleton.bones.length=skeleton.boneInverses.length=count-walkingBones;
    }else if(rig.length===count){
      s.retire=0;return;
    }
    s.retire=0;
    const first=!rig.length;
    for(let k=rig.length;k<count;k++){
      const bone=new T.Bone();bone.name=joints[k];rig.push(bone);
      (parents[k]<0?s.branch:rig[parents[k]]).add(bone);
      if(skeleton){skeleton.bones.push(bone);skeleton.boneInverses.push(bindPose[k-walkingBones])}
    }
    if(!skeleton){
      if(count>walkingBones)s.skeleton=makeSkeleton(rig);
      if(first&&!staff)for(const a of limbs){
        rig[a.upper].scale.set(.837,1,.837);
        rig[a.lower].scale.set(.827,1,.827);
      }
    }else{
      skeleton.dispose();skeleton.init();
      skeleton.poseRevision=-1;
    }
  }
  function solveLeg(s,i,hipY,hipZ,fy,fz,turn,spread,bike,roll=0,foot=null){
    const a=limbs[i],k=s.rig,side=a.s;
    // Shift the pelvis onto the stance leg, counter-rotating relative
    // to the shoulders. The foot target remains fixed on the pavement.
    const size=staff?1:s.torsoHeight;
    const x=side*spread,hipX=side*.087*size+s.shift;
    if(foot){
      hipY+=side*s.stride.rock;
      hipZ+=side*s.stride.drive*s.stride.step*(.0058+.0012*s.stride.jog);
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
    const align=staff||bike?0:(1-s.airSpread)*(1-(foot?foot.weight:0));
    const kneeX=.026*side*s.squat+lerp(foot||bike&&!s.electric?(x+hipX)*.5:x,
      (x+hipX)*.5-side*(masculineFace(s.design.face)?.007:.011),align);
    link(k[a.thigh],hipX,hipY,hipZ,kneeX,ky,kz,thighLength);
    link(k[a.shin],kneeX,ky,kz,x,fy,fz,shinLength);
    k[a.shoe].position.set(x,fy,fz);
    // Keep the footprint when moving to the fixed seat or bike frame.
    // Sole thickness stays fixed to the pedal and pavement contacts.
    k[a.shoe].scale.set(girth,1,size);
    k[a.shoe].rotation.set(turn,foot?foot.yawLocal:bike?0:standYaw(s,side),roll,'YXZ');
    k[a.shoe].pivotYaw=s.turning&&foot?foot.yawLocal-standYaw(s,side):0;
  }
  // A reach is defined at the shoulder and elbow, in chest space. Save
  // the pose on a change of gesture only. An interrupted lift can then
  // reverse from the actual hand position, including midway through a camera lift.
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
      }
      const chest=r[trunk];
      s.fromHeight=chest.position.y;s.fromDepth=chest.position.z;
      s.fromLean=chest.rotation.x;s.fromRoll=chest.rotation.z;
      s.fromTwist=chest.rotation.y;s.fromSway=chest.position.x;s.fromShift=s.shift;
      s.adjustFeet=s.wasAir||key==='sit'&&!s.onBench&&!!s.stride.time;
      s.bending=key==='free'&&last==='crouch'||last==='free'&&key==='crouch';
      s.fromPlanted=s.planted;s.fromDrop=s.drop;s.fromRest=s.rest;
      s.fromCamera=s.cameraGrip;s.fromHeart=s.heartGrip;
      s.fromFist=s.fist;s.fromLow=s.lowHands;s.fromAirSpread=s.airSpread;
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
    }else if(!staff&&u>0&&(s.design.outfit===1||s.design.outfit===7)){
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
      else if(A==='photo')b[a.palm].scale.set(1.047,i?.611:.633,1);
      else b[a.palm].scale.set(grip?1.1:1,grip?.65:1,1);
    }
  }
  // Depth of the viewfinder grip in chest space. Allow for fringe,
  // glasses and the closest point of the head during the shutter lift.
  const cameraDepth={qinghe:.172,xiacheng:.168,linyue:.158,yuning:.168,chenzhou:.152,
    zhixia:.164,jiangxu:.151,taotao:.156,wenyu:.146,glm:.178};
  // Cadence, elbow height above the shoulder, sideways sweep, depth,
  // and return speed. A longer reach needs a slower descent.
  // Give a small wave at the cheek the same arm lengths as a broad hello.
  const waves={
    qinghe:[8.52,.108,.436,.061,2.36],yuning:[6.76,.042,.294,.113,2.38],
    xiacheng:[9.06,.089,.462,.092,2.42],zhixia:[7.32,.037,.259,.106,2.32],
    taotao:[9.47,.118,.493,.065,2.19],linyue:[7.96,.111,.422,.086,2.02],
    jiangxu:[6.31,.048,.268,.119,2.23],chenzhou:[7.28,.064,.312,.101,2.24],
    wenyu:[7.64,.098,.348,.083,2.12],gentian:[6.58,.055,.324,.12,2.21],
    reen:[6.05,.019,.283,.147,1.96],glm:[6.84,.064,.288,.114,2.16]
  };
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
        // The old controller tracks the heel of a mitten. The visible
        // fingers are fitted to the centreline of the actual rubber tube.
        if(!i)(s.barDelta??=V()).set(0,s.electric?-.005+.006*61/129:-.006,
          s.electric?.00723-.017*61/129:0).applyQuaternion(steering.quaternion);
        palm.position.set(u*(s.electric?.239:.219),s.electric?1.039:.907,s.electric?.224:.386)
          .applyQuaternion(steering.quaternion).add(steering.position)
          .sub(chest.position).applyQuaternion(inverseChest).divide(chest.scale);
        gripTarget.copy(palm.position);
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
          else gripTarget.set(.182*u,.152,.381);
          pitch=lap?-1.912:-1.344;roll=lap?-.798*u:-.157*u;twist=lap?-1.319*u:-.44*u;
        }
      }else{
        // Wrap the fingers over the front, with the thumbs behind. The
        // shutter hand reaches higher than the hand steadying the body.
        prop=s.rig[s.fresh?letter:A==='photo'?photo:love];
        if(s.fresh){
          // Keep the fingertips outside the first and last foil strokes.
          // Different knuckle lengths need a slightly different depth.
          const key=s.figure?.key;
          const depth=key==='taotao'||key==='xiacheng'?.008:key==='jiangxu'||key==='chenzhou'?.009:
            key==='linyue'||key==='wenyu'?.014:.016;
          // The two bell sleeves are cut asymmetrically. Seat the inside
          // of each cuff on the edge of the envelope, clear of its title.
          if(key==='reen'){
            const low=A==='crouch'&&u>0;
            gripTarget.set(u*(u<0?.334:low?.30:.324),-.066,low?.021:.015);
          }else if(key==='gentian')gripTarget.set(.233*u,-.066,.010);
          else gripTarget.set(.248*u,-.066,depth);
          pitch=-2.68;roll=-.692*u;twist=1.22*u;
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
      }else if(s.liftProp){
        // Start with the wrists following the forearms. Turn the shutter
        // hand and the supporting palm into their grips on the way up.
        // Keep an early cancelled reach supple. Stop turning the wrist
        // when the camera clears the chest and becomes visible.
        const reach=.83*(A==='photo'?smooth((.662-s.reaching)/.142):s.liftProp);
        const tilt=-atan2(z-ez,ey-y)-pitch;
        pitch+=atan2(sin(tilt),cos(tilt))*reach;
        roll=lerp(roll,atan2(x-u*ex,sqrt((y-ey)**2+(z-ez)**2)),reach);
      }
      poseArms(s,i,A,x*u,y,z,ex,ey,ez,pitch,roll,twist);
      if(prop)s.rig[limbs[i].palm].quaternion.premultiply(prop.quaternion);
      return;
    }
    const free=max(0,-u*settleSide),weight=max(0,u*settleSide);
    const male=masculineFace(s.design.face),forearm=staff?.268:male?.236:.223;
    const bearing=s.carriage;
    const hang=(bearing?.bend||0)*s.rest;
    const rest=.062+.32*hang+u*(.03*cos(time*1.47-.09)+.03*s.flair)+.013*sin(time*2.06)
      +.088*weight-.064*free;
    const curl=g?g.jog*g.amount:0;
    let theta=rest,tip=theta-.231-.178*free-.069*weight-.78*hang;
    let lag=0,arcOut=0,tuck=0,flare=0,drift=0;
    if(g&&!staff){
      // Fit the first two harmonics of Midolan v015's walk and run in
      // chest space, aligned at 30.7% and 14.5% of each loop. The right
      // side is half a cycle later, so only the first harmonic changes sign.
      // Offset the arm cycle without offsetting a single footfall.
      // Apply twice the offset to the second harmonic.
      const cp=bearing?.cos??1,sp=bearing?.sin??0,jog=g.jog;
      const b=u*(cp*g.sin+sp*g.cos),c=u*(cp*g.cos-sp*g.sin);
      const c2p=cp*cp-sp*sp,s2p=2*cp*sp;
      const b2=c2p*g.sin2+s2p*g.cos2,c2=c2p*g.cos2-s2p*g.sin2;
      const arm=lerp(-.145*b-.118*c-.013*b2+.003*c2,
                     -.313*b+.070*c+.005*b2+.010*c2,jog);
      const fore=lerp(-.271*b-.102*c-.010*b2+.003*c2,
                      -.463*b+.251*c+.036*b2+.043*c2,jog);
      // The sleeve has its own rest bend. Add only the remaining pitch.
      const sweep=g.step*(1+.13*g.dash+.058*s.flair)*lerp(bearing?.arc??1,1,.47*jog);
      theta=lerp(rest,-.017-.052*jog,g.amount)+sweep*(1.36-.18*jog)*arm;
      const flex=(bearing?.bend||0)*(.69+.31*jog);
      tip=lerp(tip,-.193-1.321*jog-flex,g.amount)+sweep*(1.29-.29*jog)*fore;
      // Counter the torso's pitch in shoulder space. Carry the elbow
      // behind the ribs on push-off, closing it as the hand comes up.
      theta+=curl*(.211+.047*g.dash);
      tip+=curl*(.069+.107*fore+.156*arm+.37*max(0,flex));
      lag=g.amount*(.127+.116*jog)+sweep*lerp(.018*b-.041*c-.29*fore,-.031*b-.015*c,jog);
      tuck=g.step*lerp(.009+.009*b,.014+.018*b-.011*c,jog);
      arcOut=g.step*lerp(.016-.012*b-.003*c-.004*b2,.008-.008*b+.007*c,jog);
      // The elbow makes a small oval as the wrist passes the hip.
      drift=g.step*(1-jog)*(-.07*b-.02*c);
      flare=g.step*lerp(.019*b+.008*c-.017*b2+.004*c2,.008*b-.007*c+.005*b2+.011*c2,jog);
    }else if(g){
      const flex=g.amount*(.122+.941*g.jog+.154*g.dash+(bearing?.bend||0))+curl*(.208-.132*u*g.drive);
      theta=lerp(rest,.128-.023*g.jog+.064*g.dash,g.amount)
        +u*g.drive*g.power*(.703+.19*g.jog+.053*s.flair)*(bearing?.arc??1);
      tip=theta-.231-.178*free-.069*weight-flex+u*g.power*(.445*(g.follow-g.drive)+(.161-.053*g.jog)*g.drive);
      tuck=g.power*(.029+.012*g.jog-(.025+.019*g.jog)*u*g.drive);
    }
    if(!staff){
      // The outer arm sweeps ahead on a corner. During deceleration the
      // forearm carries on a little farther than the upper arm.
      const turn=u*(.46*s.ribs+.21*s.bank);
      theta+=turn-(g?.063*g.braking:0);
      tip+=.63*turn-(g?.144*g.braking:0);
    }
    const outfit=s.design.outfit,padded=outfit===2;
    const room=outfit===5?.082:sundress?
      .053+(i?0:.024*s.raise)+(g ? .058*abs(g.cross)*g.amount : 0):robe?.05:
      padded?.04:outfit===0?.017:outfit===6?.012:0;
    // A relaxed upper arm hangs close to the ribs. Give the wrist more
    // room than the elbow over flared hems, and less under a heavy sleeve.
    const elbow=staff?.241:shoulder+.033+.017*curl+room*(padded?.94:.52)+.006*weight+.004*free+(male?.257:.246)*flare;
    const upper=staff?.271:sqrt((male?.257:.246)**2-(elbow-shoulder)**2);
    const y=.384-upper*cos(theta),z=-upper*sin(theta),swing=-sin(tip);
    let x=(staff?.24:male?.209:.197)+room+.009*weight-(room?.008:male?.012:.021)*free-tuck*(robe?.21:1);
    // Trace an arc around the hem. At chest height the hand can cross
    // in front of the body again, without changing the length of the arm.
    if(!staff&&g){
      const across=smooth((.356-abs(z+(forearm+.046)*swing))/.286);
      const clear=padded?.263:sundress?.25:outfit===5?.294:robe?.273:outfit===6?.258:.225+.013*curl;
      x+=max(0,clear-x)*across*g.amount+arcOut;
      // In a deep backswing the curled fingertips pass the two overshirts.
      // The basketball shorts and cargo pockets only need extra room
      // while the loose hand is closing on the first or last step.
      const key=s.figure?.key;
      if(key==='chenzhou'||key==='jiangxu')x+=.034*g.jog*g.step*across;
      if(key==='linyue'||key==='wenyu')x+=.044*g.jog*4*g.amount*(1-g.amount)*across;
    }
    const twist=staff?0:-u*(.537+.19*free+.044*weight-.252*curl+(g ? .095*g.follow*g.power : 0));
    const bank=staff?0:u*(clamp((x-elbow)/forearm,-.251,.13)+drift);
    const pitch=tip+(staff?-.093:.042+.012*curl+.134*free+.044*weight+lag);
    if(i&&s.raise){
      // The hand leads through chest height. Let the elbow follow, then
      // open the palm beside the face before the sideways sweep.
      const cut=waves[s.figure?.key]||waves.qinghe;
      const e=smooth((s.raise-.13)/.84),w=smooth(s.raise/.82),arc=sin(PI*e);
      const beat=cut[0]*time+.36*sin(time*2.19),sweep=sin(beat)*(.88+.12*cos(time*2.19));
      const ax=lerp(elbow-shoulder,.185+.012*sweep,e)+.027*arc;
      const ay=lerp(y-.384,cut[1]+.017*cos(beat*.5),e);
      const az=lerp(z,cut[3]+.009*cos(beat),e)+.047*arc;
      const reach=lerp(sqrt(upper*upper+(elbow-shoulder)**2),.259,e)/sqrt(ax*ax+ay*ay+az*az);
      const ex=shoulder+ax*reach,ey=.384+ay*reach,ez=az*reach;
      const tilt=e*(.261+cut[2]*sweep)-.11*arc,lift=lerp(-tip,2.97+.053*cos(beat),w);
      const radius=forearm*cos(tilt);
      poseArms(s,i,A,ex+(x-elbow)*(1-w)+forearm*sin(tilt),ey-radius*cos(lift),ez+radius*sin(lift),
        ex,ey,ez,-lift+lerp(pitch-tip,-.061,w),lerp(bank,-.145*cos(beat),w)+tilt,
        lerp(twist,-1.38+.072*sweep,w));
      return;
    }
    if(s.seat){
      const puff=s.design.outfit===2;
      const radius=sqrt(forearm**2-(x-elbow)**2);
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
      poseArms(s,i,A,lerp(x,restX,seat)+.038*arc,
        lerp(y-radius*cos(tip),restY,seat)+.109*arc,
        lerp(z-radius*sin(tip),restZ,seat)+.068*arc,
        lerp(elbow,outer,seat),lerp(y,.384+along*dy-bend*restZ,seat)+.026*arc,
        lerp(z,along*restZ+bend*dy,seat)+.072*arc,
        lerp(pitch,sundress?-1.387:robe?-1.332:-1.419,seat),lerp(bank,-.396*u,seat),
        lerp(twist,-1.29*u,seat));
      return;
    }
    const radius=staff?forearm:sqrt(forearm*forearm-(x-elbow)**2);
    poseArms(s,i,A,x,y-radius*cos(tip),z+radius*swing,elbow,y,z,pitch,bank,twist);
    if(g&&!staff){
      const palm=s.rig[limbs[i].palm];
      palm.scale.set(1+.22*curl,1-.26*curl,1);
    }
  }

  const actions=new Set(['idle','walk','run','bike','crouch','jump','wave','heart','sit','cheer','photo']);
  const headHeight=[1.076,1.069,1.047,1.068],headWidth=[.432,.456,.445,.46],studyLift=[.011,.011,.006,.013];
  const hairTop=[.259,.261,.388,.298];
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
    // Recheck the retargeted toe only on grades and at step edges.
    // Flat moving ground needs just two bounds, idle contacts reuse
    // the solution above. Other students keep their shared probes.
    c.tread=null;
    c.sample=exact&&(slope||roll||y!==from||walking&&(
      groundAt(X+sn*.218*size,Z+cs*.218*size,from)!==from||
      groundAt(X-sn*.153*size,Z-cs*.153*size,from)!==from))?groundAt:null;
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
    const c=s.axles??={},dy=p.y,exact=p.id==='self',detail=exact?0:s.level;
    if(typeof floorAt==='function'&&c.x===p.x&&c.z===p.z&&c.y===dy&&c.theta===theta&&
       abs(c.steer-s.steer)<1e-6&&abs(c.tilt-s.tilt)<1e-6&&
       c.radius===radius&&c.lod===detail&&c.exact===exact)return c;
    let pitch=0,axleHeight=dy;
    const rearY=groundAt(p.x-.496*sn,p.z-.496*cs,dy),frontY=groundAt(p.x+.496*sn,p.z+.496*cs,dy);
    if(abs(rearY-dy)<.429&&abs(frontY-dy)<.429){
      pitch=clamp(atan2(rearY-frontY,.992),-.409,.409);
      axleHeight=.5*(rearY+frontY);
    }
    if(!detail&&abs(s.steer)>.001){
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
    if(!detail){
      const front=wheelLift(p,true,theta,pitch,s.tilt,s.steer,axleHeight,radius);
      const rear=wheelLift(p,false,theta,pitch,s.tilt,s.steer,axleHeight,radius);
      if(max(front,rear)>.001){
        pitch+=clamp((rear-front)*cos(pitch)/(.849+.143*cos(s.steer)),-.12,.12);
        axleHeight+=.5*(front+rear)+.001;
      }
    }
    c.x=p.x;c.z=p.z;c.y=dy;c.theta=theta;c.steer=s.steer;c.tilt=s.tilt;
    c.radius=radius;c.lod=detail;c.exact=exact;c.pitch=pitch;c.height=axleHeight;
    return c;
  }
  // Keep the relaxed foot targets through the first and final steps.
  function stanceWidth(s){return s.carriage?.width??(staff?.094:masculineFace(s.design.face)?.103:.083)}
  function stanceSide(s){
    if(s.carriage)return s.carriage.depth<0?-1:1;
    const face=s.design.face;
    return (face===1||face===3?-1:1)*(s.flair<-.54?-1:1);
  }
  function stanceDepth(s,u){
    if(s.carriage)return .024-u*s.carriage.depth;
    return staff?.024:.024-u*stanceSide(s)*(masculineFace(s.design.face)?.032:.047);
  }
  function standYaw(s,u,rest=s.groundedPose){
    return u*(.061+rest*((masculineFace(s.design.face)?.066:.052)-u*stanceSide(s)*.017));
  }
  // Turning in place is a sequence of small steps. Keep the stance
  // shoe in the world frame and bring the other one around in an arc.
  // Limit the twist of a planted ankle on a fast reversal. Heading
  // belongs to the controller, so no second yaw is applied to the root.
  function pivotStep(s,theta,rate,dt){
    const feet=s.stride.feet;
    if(!dt)return s.stepAside;
    if(!s.turning){
      if(abs(rate)<.48||abs(rate*dt)>1.25)return 0;
      s.turning=true;s.lead=rate>0?1:0;s.transfer=0;
      feet[0].yaw=feet[1].yaw=theta-rate*dt;
      feet[0].landing=feet[1].landing=false;
      s.stride.power=s.stride.step=s.stride.rock=0;
    }
    const cadence=min(8.9,3.8+.64*abs(rate));
    // A frame can straddle a touchdown. Use the heading at that instant
    // and spend the remainder on the next step, even on a slow device.
    let p=s.transfer+dt*cadence;
    while(p>=1){
      p--;
      const foot=feet[s.lead];
      foot.yaw=foot.landing?foot.targetYaw:theta-rate*p/cadence;
      foot.landing=false;s.lead=1-s.lead;
      const a=feet[0].yaw-theta,b=feet[1].yaw-theta;
      if(abs(rate)<.48&&abs(atan2(sin(a),cos(a)))<.014&&abs(atan2(sin(b),cos(b)))<.014){
        s.turning=false;s.transfer=0;
        return 0;
      }
    }
    s.transfer=p;
    const gap=feet[s.lead].yaw-theta;
    const turn=atan2(sin(gap),cos(gap));
    const amount=smooth((abs(turn)+.08*abs(rate))/.35);
    const lift=sin(p*PI)**2*amount;
    const balance=s.lead?-lift:lift;
    for(let i=0;i<2;i++){
      const foot=feet[i],u=limbs[i].s,free=i===s.lead;
      const raw=foot.yaw-theta;
      const heading=free?turn:atan2(sin(raw),cos(raw));
      let a=clamp(heading,-.78,.78);
      if(free){
        // Take the shoe's weight off before rotating it. Pick the landing
        // direction in world space while airborne, then keep it through
        // heel strike. A flat shoe no longer swivels with the controller.
        if(!foot.landing){
          foot.targetYaw=theta+clamp(rate*(1-p)/cadence,-.47,.47);
          foot.landing=p>=.79;
        }
        const aim=foot.targetYaw-theta;
        a=clamp(lerp(heading,clamp(atan2(sin(aim),cos(aim)),-.38,.38),smooth((p-.11)/.74)),-.94,.94);
      }else foot.landing=false;
      const x=stanceWidth(s)*u,z=stanceDepth(s,u),c=cos(a),d=sin(a);
      foot.xLocal=c*x+d*z;foot.zLocal=c*z-d*x;
      foot.turn=free?.058*lift:0;foot.lift=free?.029*lift:0;
      foot.weight=0;foot.yawLocal=standYaw(s,u)+a;
      foot.locked=false;
      if(!free)foot.yaw=theta+a;
    }
    return balance;
  }
  // A heading arrives from either the controller or the peer interpolator.
  // The neck follows the upcoming path first, the shoulder line next and
  // the weight of the torso last. These are local offsets. Applying them
  // to the root would also drag the contacts and steer the camera.
  function facePath(s,g,rate,dt,cut){
    if(cut){s.lookAhead=s.ribs=s.bank=0;return}
    const moving=g?.step||0,run=g?g.jog*moving:0;
    const aim=clamp(.067*rate+(g?.122*g.cross*moving:0),-.315,.315);
    const bank=clamp(rate,-3.2,3.2)*(.012+.014*moving+.024*run);
    s.lookAhead=lerp(s.lookAhead,aim,1-exp(-dt*23));
    s.ribs=lerp(s.ribs,s.lookAhead*(.38-.16*moving),1-exp(-dt*12));
    s.bank=lerp(s.bank,bank,1-exp(-dt*9.5));
  }
  // Derive the walk, jog and sprint from the distance the controller or
  // interpolated peer actually covered. No step clock is sent over the wire.
  function stridePose(s,p,A,dt,reset,metres,size,cs,sn,rate){
    const g=s.stride;
    if(reset)g.time=0;
    // The last packet announces idle before its final few centimetres
    // have been interpolated. Let the legs finish that distance. A new
    // idle, a teleport and a stationary snapshot never start a stride.
    const braking=A==='idle'&&g.time&&metres>.001&&!preview&&!staff&&p.id!=='self'&&p.id!=='me';
    const low=A==='crouch',moving=A==='walk'||A==='run'||low||braking;
    if(A==='jump'||A==='sit'||A==='bike'||s.flying||s.fresh||s.reduced&&!moving){g.time=0;return null}
    if(!moving&&!g.time)return null;
    const v=preview&&moving?(low?0:A==='run'?5.4:1.46):dt>.001?min(11,metres/(dt*size)):0;
    const go=moving&&(v>.065||dt===0&&(!low||g.time));
    const starting=!g.time;
    if(starting){
      if(!go)return null;
      s.phase=s.seed%1<.5?0:.5;
      g.length=g.coast=g.pivot=g.cross=g.corner=g.push=g.stop=g.rejoin=0;g.pace=v;
      g.drift=g.brace=0;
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
    if(active){
      // A direction key can be released and pressed again while the
      // feet are still returning to rest. Keep the phase and blend from
      // the *actual* intervening pose, including toe pitch and heel lift.
      if(g.stop){
        g.rejoin=1;
        for(const f of g.feet){
          f.sx=f.xLocal;f.sz=f.zLocal;f.sy=f.lift;f.pitch=f.turn;f.yaw0=f.yawLocal;
        }
      }
      g.stop=0;
      g.rejoin=max(0,g.rejoin-dt*9.5);
    }else if(!g.stop){
      // Retain each actual ankle pose when braking, including a touchdown
      // mid-turn. The lower foot carries the weight until its partner lands.
      g.stop=g.time;g.rejoin=0;g.support=g.feet[0].lift<=g.feet[1].lift?0:1;
      for(const f of g.feet){
        f.sx=f.xLocal;f.sz=f.zLocal;f.sy=f.lift;f.pitch=f.turn;f.yaw0=f.yawLocal;
      }
    }
    // A very short tap still needs enough time to set the foot back.
    g.time=clamp(g.time+dt*(active?6.8:-g.stop/(.142+.166*g.stop)));
    if(g.time<=0)return null;
    g.amount=smooth(g.time);g.adjust=dt*(2.58+.307*min(14,abs(rate)));
    // Keep the style of the last stride while its amplitude fades. A
    // second decay of pace would straighten the elbows ahead of the feet.
    const pace=g.pace=go?lerp(g.pace,v,1-exp(-dt*(p.id==='self'?12:9))):g.pace;
    g.push=lerp(g.push,go?clamp((v-pace)*.027,-.054,.042):0,1-exp(-dt*17));
    g.corner=lerp(g.corner,clamp(abs(rate)/9),1-exp(-dt*18));
    // A quick sprint toggle or two network snapshots in one frame can
    // cross the whole jogging range. Bound the change in posture, while
    // the stride itself still follows the distance covered this frame.
    const jogTarget=smooth((pace-1.56)/1.66),dashTarget=smooth((pace-4.12)/4.33);
    const change=dt*9.5;
    const jog=g.jog=starting?jogTarget:clamp(jogTarget,g.jog-change,g.jog+change);
    const dash=g.dash=starting?dashTarget:clamp(dashTarget,g.dash-change,g.dash+change);
    // The legs settle into their own footprints. Arms follow through
    // from the measured cadence without advancing the gait clock.
    const follow=g.stop?min(.84,.402*pace/max(.51,g.length))*g.stop:0;
    g.drift=lerp(g.drift,follow,1-exp(-dt*15.6));
    const brake=go?clamp((pace-v-.19)*.47):g.stop?.36+.64*jog:0;
    g.brace=lerp(g.brace,brake,1-exp(-dt*16));
    g.braking=g.brace*g.amount*(1-s.squat);
    g.fold=.109+.077*smooth((pace-2.1)/3.5)+.044*dash;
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
    const support=.682-.094*smooth((pace-2.14)/1.17);
    // Keep a short double-support interval even on a tight walking turn.
    // Shorter steps let the free foot land sooner on the new heading.
    g.walk=smooth((2.855-pace*size)/.629);
    g.duration=max(.514*g.walk,min(.614,support/max(.51,g.length))*(1-.415*g.pivot));
    g.lengthScale=1-.175*g.pivot-.343*g.corner;
    g.reach=min(support,g.length*g.duration)*g.lengthScale;
    // Phase zero is the middle of left support. Project the walk and
    // run in heading space once, then share the phase across the rig.
    const a=s.phase*TAU+g.drift,b=g.sin=sin(a),c=g.cos=cos(a);
    g.sin2=2*b*c;g.cos2=c*c-b*b;
    g.drive=lerp(-.89*b-.455*c,-.968*b+.25*c,jog);
    g.follow=-.863*b+.505*c;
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
    // A rigid school shoe rolls over a longer sole than the bare foot
    // in the take. Keep heel strike brief and delay the trailing heel.
    const heel=-.202+.112*jog+.031*dash,toe=.432-.154*jog+.051*dash;
    const mid=(-.017-.019*jog-.006*dash)*g.lengthScale;
    const peak=.577+.252*jog+.133*dash,high=1.22*heel;
    const early=.164+.116*jog,late=.846-.064*jog,air=1-duration;
    // Match angular velocity across toe-off and heel strike.
    const toeRate=min(2.62+.36*jog,2*(peak-toe)/(air*early));
    const heelRate=min(.94,2*(heel-high)/(air*(1-late)));
    let z,angle,lift=0;
    if(stance){
      const landing=.211+.105*jog,release=.398+.075*jog;
      const heelDown=clamp(1-h/landing),push=clamp(1-(1-h)/release);
      angle=heel*smooth(heelDown)+toe*smooth(push)+duration*(
        heelRate*landing*heelDown*heelDown*(1-heelDown)-toeRate*release*push*push*(1-push));
      z=mid+g.reach*(.5-h);
    }else{
      // Match ground speed at both contacts. Let the heel fold up first
      // and keep the swinging shoe behind its knee through the passing pose.
      const end=mid-g.reach*.5,start=mid+g.reach*.5;
      const slope=max(.01,g.reach*(1-duration)/duration);
      const back=min((.059+.075*jog)*slope,(.029+.046*jog+.021*dash)*g.lengthScale);
      const front=min((.052+.044*jog)*slope,(.022+.012*jog+.007*dash)*g.lengthScale);
      const up=2*back/slope,down=2*front/slope;
      if(t<up)z=end-back*rollFoot(t/up);
      else if(t>1-down)z=start+front*rollFoot((1-t)/down);
      else{
        const w=(t-up)/(1-down-up),tuck=w*(1-w);
        const roll=smooth(w)-.72*tuck*tuck,carry=.48*smooth((w-.12)/.84)+.52*smooth((w-.255)/.405);
        z=lerp(end-back,start+front,lerp(roll,carry,jog));
      }
      z-=jog*.045*smooth(t/.28)*smooth((.59-t)/.32);

      if(t<early){
        const k=t/early;
        angle=lerp(toe,peak,smooth(k))+toeRate*air*early*k*(1-k)*(1-k);
      }else if(t>late){
        const k=(1-t)/(1-late);
        angle=lerp(heel,high,smooth(k))-heelRate*air*(1-late)*k*(1-k)*(1-k);
      }else angle=lerp(peak,high,smooth((t-early)/(late-early)));
      // An early recovery followed by a lower, longer reach. Both
      // lobes have zero slope where the shoe meets the ground.
      const a=t*t,b=(1-t)*(1-t),arch=45.5625*a*b;
      const walk=arch*(.035*b+.012*a);
      // Recover the heel behind the thigh, then drive the knee forward
      // before the shoe opens out. The polynomial peaks at t=.4 with
      // horizontal tangents at both contacts, independent of frame rate.
      const running=28.935185*a*b*(1-t)*g.fold+.032*16*a*b+
        .015*smooth(t/.045)*smooth((1-t)/.033);
      lift=lerp(walk,running,jog);
    }
    const pass=16*t*t*(1-t)*(1-t);
    const x=lerp(f.restX,u*(.073+.011*pass),amount);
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
    if(g.rejoin){
      const ease=smooth(g.rejoin);
      f.xLocal=lerp(f.xLocal,f.sx,ease);f.zLocal=lerp(f.zLocal,f.sz,ease);
      f.lift=lerp(f.lift,f.sy,ease);f.turn=lerp(f.turn,f.pitch,ease);
      f.yawLocal=lerp(f.yawLocal,f.yaw0,ease);
      if(f.lift>.004)f.locked=false;
    }
    return f;
  }
  // Lending is local. A remote student's ordinary bicycle must not change
  // colour or pose when someone on this device borrows an electric one.
  function currentLoan(){
    return typeof activeCycle!=='undefined'&&B.cycleModels?.[activeCycle?.model]?activeCycle:null
  }
  function animate(s,p,t,dt,fresh,immediate,changed,reduced){
    const r=s.rig,A=actions.has(p.action)?p.action:'idle';
    const letterShown=s.fresh,loan=s.loan;
    const switched=changed||s.action!==A;
    const {face,mood,height,outfit}=s.design,masculine=!staff&&masculineFace(face);
    const stature=staff?1.026+.015*sin(s.seed):studentModelScale(height);
    s.heightDelta=staff?0:stature-studentModelScale(0);
    s.fresh=p.costume==='fresh'&&(A==='idle'||A==='crouch');
    s.studying=A==='sit'&&p.studying===true;
    const cycle=A==='bike',crouch=A==='crouch',sit=A==='sit',jump=A==='jump';
    s.loan=cycle&&!preview&&!staff&&(p.id==='self'||p.id==='me')?currentLoan():null;
    s.electric=!!s.loan?.electric;
    const radius=s.electric?.212:.317;
    const cheery=A==='cheer',wave=A==='wave',heart=A==='heart',shutter=A==='photo';
    // The guide uses 15 joints when walking. Build the larger blocks
    // only for visible props and wheels.
    const count=cycle?baseBones:s.fresh||heart||shutter||cheery?propBones:walkingBones;
    fitRig(s,count,dt);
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
    const rolling=preview&&cycle&&p.motion==='bike';
    const moved=rolling?dt*4.6:Math.hypot(p.x-s.x,p.z-s.z);
    // The fastest downhill bicycle reaches 19.12 m/s and a boosted
    // flight can reach 126 m/s. Keep a hitch distinct from a teleport.
    const tracked=dt>.001&&moved<max(2,dt*(s.flying?130:cycle?21:17));
    const angular=theta-s.heading,rate=tracked&&!rolling?atan2(sin(angular),cos(angular))/dt:0;
    const speed=tracked?moved/dt:0;
    // Ease the gesture only on free limbs. New peers, teleports, studio
    // portraits and hands bound to a desk or a prop need a complete pose.
    const reset=fresh||!tracked&&dt>0;
    const liveWave=preview&&p.motion&&!reduced;
    if(immediate&&!liveWave||reset||s.flying||s.fresh||!wave&&A!=='idle'&&A!=='walk'&&A!=='run'){
      s.raise=wave&&(immediate||!fresh||p.id!=='self')?1:0;
    }else if(wave||s.raise){
      const cut=waves[s.figure?.key]||waves.qinghe;
      s.raise=clamp(s.raise+dt*(wave?2.29:-cut[4]));
    }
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
    const still=reduced&&!staff;
    const age=max(0,t-s.start),time=(still?0:t)*(1+.042*s.flair)+s.seed+5.3*s.flair;
    // A standing jump lasts about .79 s. Bring the arms down ahead of
    // landing. Posed photos and the wardrobe keep the peak silhouette.
    const posed=immediate||reset||changed;
    const comingDown=jump&&!posed&&age>.42;
    const reachKey=cycle||s.studying||s.fresh?'fixed':s.flying?'fly':jump&&!comingDown?'jump':
      cheery||shutter||heart||crouch||sit||wave?A:'free';
    s.wasAir=!posed&&s.inAir;s.inAir=s.flying||jump;
    const progress=beginReach(s,reachKey,t,dt,posed);
    const carry=shutter||heart;
    const arms=smooth(carry?progress/(shutter?.662:.73):progress);
    // The fitted sleeves have their own offsets over the elbows and
    // knees. Release those constraints along the same arc as the hand,
    // including when another action interrupts the first one.
    s.cameraGrip=arms<1?lerp(s.fromCamera,+shutter,arms):+shutter;
    s.heartGrip=arms<1?lerp(s.fromHeart,+heart,arms):+heart;
    s.fist=arms<1?lerp(s.fromFist,+cheery,arms):+cheery;
    s.lowHands=arms<1?lerp(s.fromLow,+crouch,arms):+crouch;
    // Return the knees from the wide flying stance with the shoes.
    s.airSpread=progress<1?lerp(s.fromAirSpread,+s.flying,smooth(progress/.726)):+s.flying;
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
    const directLook=portrait||still||staff||s.inAir||s.fresh||cycle||sit||s.studying||shutter;
    facePath(s,g,rate,dt,directLook||reset);
    const pivot=!g&&!immediate&&!reset&&A==='idle'&&!s.inAir&&!s.fresh&&!s.sitting&&!s.kneel&&
      moved<.003&&s.figure?.key!=='midolan';
    if(!pivot)s.turning=false;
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
    const nod=g?lerp(sin(idle),g.sin,g.amount):sin(phase);
    const bounce=g?lerp(cos(2*idle),g.cos2,g.amount):cos(2*phase);
    const breath=sin(time*1.665+.159*sin(time*.79)),breathing=.0033*breath;
    const bob=s.flying?.018*sin(time*3.46):cycle?.006*s.pedal*bounce:cheery?0:breathing*(1-seat);
    // Preserve the formal pair stance in front of the wedding backdrop.
    const suitShot=p.costume==='suit',gownShot=p.costume==='gown';
    // Settle over one hip, shoulders counterbalancing the weight transfer.
    // Fade back into the planted gait before the first foot takes off.
    const grounded=s.groundedPose=!staff&&!s.inAir&&!s.fresh&&!cycle?1-seat:0;
    const stepAside=s.stepAside=pivot?pivotStep(s,theta,rate,dt):0;
    s.planted=grounded*(1-squat)*(1-(g?.amount||0))*(1-.51*abs(stepAside));
    const relaxed=(A==='idle'||crouch||wave||sit||g)?s.planted*(1-greeting):0;
    const rest=s.rest=body<1?lerp(s.fromRest,relaxed,body):relaxed;
    const poise=rest*((suitShot||gownShot)?.36:portrait?.74:1);
    // Let one leg take the weight. The free shoulder and wrist fall
    // forward a little. Keep the same stance while changing clothes.
    const side=s.support=stanceSide(s);
    // Occasionally ease back toward centre, with both shoes still
    // anchored. Glances and breathing run on separate clocks.
    const ease=poise&&!portrait&&!still?smooth((sin(time*.463+.33*sin(time*.19))-.619)/.381):0;
    s.centre=poise*ease;
    const settleSide=side*poise*(portrait?1.24:1-.43*ease);
    const balance=.019*stepAside+poise*(.004*sin(time*.693)+.0017*s.flair)+settleSide*(masculine?.032:.036);
    // Lengthen the standing stride without lifting seated riders off
    // their saddles or benches. The soles keep their old world anchors.
    // Match the change in leg reach while keeping a soft bend through
    // the downstroke. The saddle and hips slide together along the post.
    const post=cycle&&!s.electric?.094+.56*s.heightDelta:0;
    const rise=staff?.24:cycle?post:.235*(1-seat);
    const stride=g?g.step:0;
    // The hips crest over a straight walking leg. At a run they compress
    // just after contact and rise into flight. Keep the two beats offset.
    const jog=g?g.jog:0;
    const stepY=g?.589-.017*jog+lerp(.0185*g.cos2-.0026*g.sin2,
      -(.023+.004*g.dash)*g.cos2-.0135*g.sin2,jog)-.024*g.corner+.192*min(0,g.push):0;
    const pelvis=s.electric?.793:cycle?.824:lerp(suitShot?.618:.608,.516,seat);
    s.drop=squat*(.325-.092*stride)+(cheery?.017*(1-sin(9.4*time)):0);
    let hipY=rise-.006*abs(settleSide)-.0026*breath*rest+
      lerp(pelvis+bob,stepY,stride*(1-seat))-s.drop-.006*abs(stepAside);
    let hipZ=s.electric?-.238:cycle?-.123-post*seatRake:
      (sit&&s.onBench?.276*(1-smooth((s.sitting-.21)/.79)):.072*settle)-.015*seat-squat*(.119-.041*stride);
    const bearing=s.carriage;
    const brake=g?.braking||0;
    const lunge=g&&!g.stop?.136*g.amount*(1-g.amount)*(.44+.56*jog):0;
    hipY-=.032*brake+.23*lunge;
    hipZ-=.027*brake;
    const forward=g?g.amount*(.045+.133*jog+.055*g.dash+g.push+(bearing?.lean||0)+
      lerp(.0064*g.sin2-.003*g.cos2,-.009*g.sin2-.011*g.cos2,jog))+lunge-.086*brake:0;
    let lean=s.flying?.355+.582*s.glide:s.electric?.2:
      cycle?.428+.36*s.heightDelta+s.pedal*(.067+.012*bounce):s.studying?.193:
      seat*(.055+.02*sin(time*1.51))+.246*settle+
      (1-seat)*lerp(shutter?.086:forward,.45-.036*stride,squat)+
      poise*((mood===3?.057:mood===5?-.018:.018)-.012*breath+.59*(bearing?.lean||0));
    const swing=g?.power||0,drive=cycle?s.pedal*sin(phase):0;
    const twist=g?g.drive*swing*(1+.21*g.jog):cycle?.34*drive+.66*s.steer:0;
    // Midolan v015, Walk 38–66 and Run 51–71. The shoulder line turns
    // before the wrist comes through. Tilt back across the supporting
    // hip so lateral weight transfer does not carry the face with it.
    const sideStep=g?stride*lerp(.0284*g.cos-.0017*g.sin,.0114*g.cos+.0094*g.sin,jog):0;
    let sway=balance+(g?sideStep:cycle?.013*drive:
      greeting?.018*greeting*sin(time*4.1):heart?.018*sin(time*2.95):0);
    s.shift=g?balance+.95*sideStep:cycle?sway*.39:balance;
    const counter=g?stride*(bearing?.roll??1)*lerp(.022*g.cos-.010*g.sin,
      .029*g.cos-(.012+.009*g.dash)*g.sin,jog):0;
    let bodyRoll=cycle?-.21*s.tilt-.028*drive:
      -.927*balance+counter-(directLook?(s.flying?0:s.turn*.017):s.bank)+.072*greeting+
      (heart?.066*sin(time*2.95):(.013-.008*rest)*sin(time*1.4)*(g?1-g.amount:1));
    let chestYaw=(g?stride*(bearing?.roll??1)*lerp(-.049*g.sin-.049*g.cos,-.128*g.sin+.03*g.cos,jog):twist*.139)
      +s.ribs+balance*1.492+.046*settleSide+(g?.077*stride*g.cross:0);
    if(body<1){
      hipY=lerp(s.fromHeight,hipY,body);hipZ=lerp(s.fromDepth,hipZ,body);
      lean=lerp(s.fromLean,lean,body);bodyRoll=lerp(s.fromRoll,bodyRoll,body);
      chestYaw=lerp(s.fromTwist,chestYaw,body);sway=lerp(s.fromSway,sway,body);
      s.shift=lerp(s.fromShift,s.shift,body);
      s.planted=lerp(s.fromPlanted,s.planted,body);s.drop=lerp(s.fromDrop,s.drop,body);
    }
    if(g)g.rock=(s.shift-.95*sideStep)*(.36-.17*rest)+sideStep*(.118+.052*jog);
    if(landing){
      const absorb=landing*(1-stride*.54)*(1-squat);
      hipY-=.052*absorb;hipZ-=.028*absorb;lean+=.087*absorb;
      s.drop+=.052*absorb;
    }
    // Lift the shoulders a little under the veil, leaving the skirt,
    // foot contacts and the distance between the pair untouched.
    const shoulderLift=gownShot?.039*(1-seat):0;
    r[trunk].position.set(sway,hipY+shoulderLift,hipZ);
    r[trunk].scale.y*=1+.0038*breath*rest;
    // Level the viewfinder as both hands close. Release the lean again
    // on the same curve if a turn interrupts the shot.
    bodyRoll*=1-s.cameraGrip;
    r[trunk].rotation.set(lean,chestYaw,bodyRoll,'YXZ');
    if(cycle||s.studying)inverseChest.copy(r[trunk].quaternion).invert();
    const sundress=s.design.sundress;
    if(s.fresh){
      // The two tiers of daisies rise well above the knees when crouching.
      // GLM's shorter forearms bring the letter closer to the collar.
      if(crouch&&s.figure?.key==='glm')r[letter].position.set(0,.394,.249);
      else r[letter].position.set(0,crouch&&s.figure?.key==='yuning'?.366:.303,.279);
      r[letter].rotation.set(-.084,0,.017*sin(time*1.58));
    }
    const angle=heart?.113*sin(time*2.95):cheery?.058*sin(time*9.4):lerp(.018*nod*(g?1-g.amount:1),.132+.022*sin(time*4.1),greeting);
    // Adult head dimensions vary less than stature. Carry the change
    // through the entire skull (including spectacles, lashes and hats),
    // keeping the lower neck fixed to its original collar seam.
    const headFit=staff?1:.956-.31*s.heightDelta;
    const faceY=staff?.566:headHeight[face]*.476*headFit;
    // The raised winter collar needs a little more clearance when
    // looking down. Keep the IK shoulder sockets fixed in every outfit.
    const headY=staff?.656:outfit===2?.599:.59;
    r[head].scale.set(staff?.393:headWidth[face]*headFit*.978,
      faceY,staff?.47:.456*headFit);
    // Reach a little forward over the book. The raised collar needs
    // different clearance under each jaw, especially at the back of the neck.
    const lift=s.studying?(outfit===2?studyLift[face]:.008):0;
    const depth=staff?.015:headDepth;
    r[head].position.set(0,headY+.0035*breath+lift,depth+(s.studying?.029:0));
    // Occasionally look up from the path. In a portrait keep the gaze
    // on the lens and preserve intentional expressions through exposure.
    const listening=staff&&p.listening;
    const attentive=!listening&&!portrait&&!still&&!shutter&&!s.fresh;
    const glance=attentive?poise*smooth((sin(time*.841)-.43)/.57)*(1-smooth(abs(s.lookAhead)*5)):0;
    const duty=staff&&attentive?s.weight||0:0;
    const radio=s.duty==='radio'?duty:0,guide=s.duty==='guide'?duty:0;
    const hello=attentive?(staff&&s.duty==='wave'?duty:greeting):0;
    const helloAge=staff?t-s.dutySince:age;
    const nodHello=hello*smooth((helloAge-.08)/.22)*smooth((.78-helloAge)/.41);
    // Follow the hand tracing the right page. A taller reader looks
    // down more steeply because all seats use the same desk height.
    const bow=s.studying?.437+.886*(s.torsoHeight-1)-.019*sin(time*.73):-lean*.824;
    const look=s.studying?-.079-.071*sin(time*1.56):cycle||shutter||s.fresh?0:
      (portrait?.023:.056)*sin(time*1.13)*(g?1-g.amount:1)+.238*glance*(s.flair<0?-1:1);
    const tiltFace=poise*(bearing?.tilt||0)+rest*(mood===2?.103:mood===3?-.082:mood===4?.067:mood===7?-.063:.036*s.flair)-.031*settleSide;
    // On a raised selfie tripod the face follows the real eye, after the
    // ceiling limit. Keep a comfortable neck angle even at full lift.
    const eye=(portrait&&p.faceLens||listening)&&camera?.position;
    const lensPitch=eye?clamp(atan2(eye.y-p.y-1.53*stature,Math.hypot(eye.x-p.x,eye.z-p.z))*.81,-.224,.381):0;
    // Stabilise the gaze in heading space. Leave a small delayed nod
    // and yaw, independent of the larger counter-rotation at the ribs.
    const nodStep=g?stride*(.022+.014*jog+
      lerp(.003*g.cos2-.005*g.sin2,.008*g.cos2+.006*g.sin2,jog)):0;
    const lookStep=g?stride*lerp(-.015*g.cos+.006*g.sin,.028*g.cos-.014*g.sin,jog):0;
    const tipStep=g?stride*(lean*chestYaw+
      lerp(.003*g.cos-.004*g.sin,-.005*g.cos+.01*g.sin,jog)):0;
    r[head].rotation.set(bow-lensPitch+(shutter?.076:heart?.052:-.016)+.014*sin(time*2.1)*(1-stride)+nodStep
      +rest*(mood===3?.1:mood===6?-.058:0)-.052*glance+.074*nodHello+.121*radio,
      -chestYaw+(s.studying||s.fresh||portrait?0:directLook?s.turn*.078*(1-s.cameraGrip):s.lookAhead)+look+lookStep+.149*radio-.142*guide,
      angle+tiltFace+tipStep-bodyRoll*.66-(cycle||s.flying?s.tilt*.39:0),'YXZ');
    if(preview&&p.inspectFace)r[head].quaternion.copy(r[trunk].quaternion).invert();
    const fall=s.studying?-.758*r[head].rotation.x:s.flying?.372:cycle?.119:.018;
    r[hair].rotation.set(fall+bounce*(.012+.067*swing),.029*nod-.23*look,-.042*twist-.33*tiltFace,'XYZ');
    const blinkT=(time+9.6)%9.6;
    const closed=mood===1||mood===3||cheery;
    const smile=heart&&cos(age*3)>.47||wave&&age>.31&&age<.69;
    const blink=closed?1:portrait||still?0:smile?1:
      max(eyelid(blinkT-1.24),eyelid(blinkT-6.63-.42*s.flair));
    const wheel=phase;
    if(cycle){
      r[saddle].position.set(0,post,-post*seatRake);
      r[fork].rotation.y=s.steer;
      r[fork].position.set(-.353*sin(s.steer),0,.353*(1-cos(s.steer)));
      r[front].position.set(0,radius+.001,.496);r[rear].position.set(0,radius+.001,-.496);
      r[front].rotation.x=r[rear].rotation.x=s.roll;
      r[crank].position.set(0,.295,0);r[crank].rotation.x=wheel;
    }
    // Receive a prop below the chest, then lift it into the final grip.
    const liftProp=s.liftProp=carry?1-smooth((progress-.59)/.41):0;
    if(heart){
      // Keep the striped cuffs clear of the wrists on the way up.
      const drop=s.figure?.key==='taotao'?.075:.15;
      r[love].position.set(.011*sin(time*2.95),.302+.016*sin(time*4)-drop*liftProp,.328);
      r[love].rotation.z=.075*sin(time*2.95-.38);
      r[love].scale.setScalar(1+.057*sin(time*5.3));
    }
    if(shutter){
      // Align the top of the camera with the open eye, leaving clearance
      // for the rims of the glasses and the underside of a baseball cap.
      // The camera follows the cornea height on this cut. Its viewfinder
      // is 34 mm above the lens. Undo the guide torso's vertical stretch.
      const eye=s.figure?.eye;
      if(s.figure?.key==='midolan'){
        // The guest's head scales with her body. Keep the camera close
        // to her collar as she lifts so the gloves clear the lace.
        r[photo].position.set(-.0325,r[head].position.y-.043-.106*liftProp,.185-.012*liftProp);
      }else if(eye){
        const y=(eye-.843-.033)/upright;
        const offset=cameraDepth[s.figure.key]??(masculine?.146:.156);
        // Bring the camera up clear of the basketball jersey's wide cuffs.
        const jersey=s.figure.key==='linyue';
        r[photo].position.set(masculine?-.026:-.034,y-(jersey?.085:.12)*liftProp,offset+(jersey?.048:.015)*liftProp);
      }else r[photo].position.set(-.034*headFit,r[head].position.y-.043-.29*liftProp,.19-.109*(1-headFit)+.126*liftProp);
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
      const overlap=.079+.073*smooth((.421-abs(a.zLocal-b.zLocal))/.226)+a.xLocal-b.xLocal;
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
    // A gesture switches an intention on one tick. Sweep the lids faster
    // going down than up. A fresh pose or a posed photograph is absolute.
    s.lastBlink=!portrait&&!still&&!fresh&&dt>0&&s.lastBlink>=0?
      clamp(blink,s.lastBlink-11*dt,s.lastBlink+18*dt):blink;
    s.faceFront=portrait||!!listening;
    s.speech=staff&&!reduced?clamp(p.speech||0):0;
    for(let i=0;i<2;i++){
      const a=limbs[i],u=a.s;
      hands(s,i,comingDown?'idle':A,time,g,sundress,settleSide);
      if(arms<1)blendReach(s,i,arms);
      const foot=g||s.turning?s.stride.feet[i]:null;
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
          // Let the heel rise with the returning pedal. Rotate the pedal
          // itself about the same axle to preserve the ball-of-foot contact.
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
      r[a.shoe].surface=null;
      if(!cycle&&!jump&&!s.flying){
        const size=s.obj.scale.y;
        const X=p.x+size*(cs*u*spread+sn*fz),Z=p.z+size*(-sn*u*spread+cs*fz);
        const yaw=theta+(foot?foot.yawLocal:standYaw(s,u));
        let y=dy,slope=0;
        const planted=fy<.147;
        if(outdoors&&!sit){
          const contact=s.stride.feet[i].contact??={};
          fitShoe(contact,p,X,Z,yaw,size,u,p.id==='self'?0:s.level,!!foot,fy,turn);
          if(contact.sample)r[a.shoe].surface=contact;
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
    }
    const style=s.style>>3;
    let top=staff?.233:hairTop[style];
    const capped=outfit===3&&p.hatAway!==true;
    s.hatAway=p.hatAway===true;
    if(capped)top=.319;
    if(outfit===5)top=max(.296,top);
    s.yTop=axleHeight+(hipY+shoulderLift)*s.obj.scale.y+((headY*cos(lean)+top*faceY)*upright-r[head].position.z*sin(lean))*stature+.007;
    if(cycle||s.flying||capped){
      r[head].updateWorldMatrix(true,false);
      const e=r[head].matrixWorld.elements;
      if(cycle||s.flying)s.yTop=e[13]+top*stature*faceY+.018;
      // A mortarboard corner can become the highest point of a bowed head.
      if(capped)s.yTop=max(s.yTop,e[13]+e[5]*.282+max(abs(e[1])*.382,abs(e[9])*.373)+.008);
    }
    if(progress<1){
      // The prop appears as the fingers close. Use the unscaled sockets
      // for the target so neither wrist crosses the centre line.
      if(heart)r[love].scale.multiplyScalar(max(.0001,smooth((progress-.52)/.21)));
      if(cheery)r[cheer].scale.multiplyScalar(max(.0001,smooth((progress-.55)/.31)));
    }
    // Revisit prop visibility at contact even when the action has
    // remained unchanged since the shutter hand began its approach.
    const cameraVisible=shutter&&progress>=.662;
    if(switched||loan!==s.loan||letterShown!==s.fresh||s.propLevel!==s.level||s.cameraVisible!==cameraVisible){
      s.propLevel=s.level;s.cameraVisible=cameraVisible;
      show(s,'letter',s.fresh);show(s,'bike',cycle);
      // GLM brings her fingertips together in the authored heart pose.
      show(s,'heart',heart&&s.figure?.key!=='glm');show(s,'photo',cameraVisible);show(s,'cheer',cheery);
    }
  }
  // A bounded pool keeps reconnects inexpensive. IDs remain opaque; no labels
  // or user-entered strings are ever rendered by these meshes.
  const active=new Map(),pool=[],seen=new Set(),closest=[];
  const arrivals=[],ordered=[];
  let poolAge=0;
  // The hidden rider and the visible handlebar resolve the same cast member.
  function castPerson(p){
    return p?.character?CampusCast.get(p.character):CampusCast.forLook(p?.look,p?.color,p?.extra);
  }
  function castDress(p){
    // A remote player sends the 23-bit look alone. Local photo costumes
    // and explicit characters still take precedence over that wire value.
    if(!p?.character&&!p?.costume&&CampusCast.graduateLook(p?.look))return 3;
    return p?.costume==='graduate'?3:p?.costume==='suit'?4:p?.costume==='gown'?5:0;
  }
  function castKey(person,dress){
    return dress===3?(person.male?'graduate':'alumna'):dress===4?'groom':dress===5?'bride':person.key;
  }
  // Only the walking client passes its current view. Studios, scripted
  // cameras and callers rendering several views keep full-rate poses.
  const frustum=new T.Frustum(),projection=new T.Matrix4(),bounds=new T.Sphere(V(),3.25);
  function update(players,t=0,dt=.016667,view=null){
    ++serial;seen.clear();shadows.count=0;
    groups?.reset();
    firstMark=shadows.instanceMatrix.count;lastMark=0;
    // Use the same maximum interval as sceneStep. A shorter clock makes
    // real tyre travel look like a teleport and resets the rider's pose.
    dt=clamp(Number.isFinite(dt)?dt:.016667,0,.158);
    t=Number.isFinite(t)?t:0;
    const list=Array.isArray(players)?players:[];
    const traffic=!preview&&!staff&&B.traffic?.players;
    let joining=0;
    if(traffic)traffic.length=0;
    for(const p of list){
      if(seen.size>=50)break;
      if(!p||p.id==null||!Number.isFinite(p.x+p.y+p.z)||seen.has(p.id))continue;
      seen.add(p.id);
      if(traffic)traffic.push(p);
      if(view&&p.id!=='self'&&p.id!=='me'&&!active.get(p.id)?.obj.visible)joining++;
    }
    // Large study rooms benefit from lighter meshes behind the first
    // few desks. A narrow photo lens still resolves distant accessories.
    const special=preview||staff||typeof activeScene!=='undefined'&&activeScene==='ride'||
      typeof mode!=='undefined'&&(mode?.kind==='camera'||mode?.kind==='wed'||mode?.kind==='dorm');
    const reduced=typeof reduceMotion==='function'&&reduceMotion();
    const immediate=special||reduced;
    const saver=!special&&typeof visualOptions!=='undefined'&&visualOptions?.conserve;
    const phone=!special&&typeof visualOptions!=='undefined'?visualOptions?.phoneBudget||0:0;
    const compact=seen.size>16&&typeof quality==='number'&&quality===0;
    // Use this frame's lens even on the first network snapshot, before
    // the world's first tick has supplied the fallback camera.
    const lens=view||camera;
    const zoom=lens?.fov?clamp(.567/Math.tan(lens.fov*PI/360),1,2.65):1;
    const groupScale=(saver?.57:compact?.66:phone===2?.69:phone?.8:1)*zoom;
    // Preserve the nearest four classmates within conversation range even
    // in a full classroom. Do not change the number of people in the world.
    const eye=lens?.position;
    const schedule=view?.isPerspectiveCamera&&!special&&dt>0&&
      !(typeof mode!=='undefined'&&mode?.kind==='bus');
    groupView=schedule&&seen.size>=8?view:null;
    if(groups&&seen.size<2){groups.dispose();groups=null}
    let water,projected=false;
    // Spread a burst of first poses over a few frames. The server,
    // interpolation and traffic already have the entire ordered roster.
    // Re-rank the latest snapshot on every cut: no stale join queue and
    // no delay for the local player or a classmate already on screen.
    const burst=schedule&&joining>1;
    let roster=list,ready=0,deadline=0;
    if(burst){
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse));
      projected=true;
      // Start each asynchronous guest decode once per roster. It can
      // overlap the first nearby poses in a crowded arrival.
      let guest=typeof Midolan!=='undefined'&&Midolan.available&&!Midolan.ready;
      let fox=typeof Glm!=='undefined'&&Glm.available&&!Glm.ready&&!Glm.failed;
      for(const p of list){
        if(!p||!seen.has(p.id)||!Number.isFinite(p.x+p.y+p.z))continue;
        if(p.id==='self'||p.id==='me'||active.get(p.id)?.obj.visible){ordered.push(p);continue}
        if(guest||fox){
          const pendingKey=castKey(castPerson(p),castDress(p));
          if(guest&&pendingKey==='midolan'){Midolan.load();guest=false}
          if(fox&&pendingKey==='glm'){Glm.load();fox=false}
        }
        bounds.center.set(p.x,p.y+.9,p.z);
        const d=bounds.center.distanceToSquared(eye);
        arrivals.push({p,rank:d+(d<36||frustum.intersectsSphere(bounds)?0:1e6)});
      }
      arrivals.sort((a,b)=>a.rank-b.rank);
      for(const item of arrivals)ordered.push(item.p);
      roster=ordered;
    }
    let priority=0;
    if((compact||saver||phone&&seen.size>4)&&eye){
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
      s.figure?.dispose();s.figure=null;
      s.skeleton?.dispose();s.slot=null;
      poolAge=0;
    }
    // Keep a short reconnect window, then release unused guides,
    // optional prop bones and per-foot probes after leaving a crowd.
    if(pool.length>4&&(poolAge+=dt)>3)pool.length=4;
    for(const p of roster){
      if(!p||!seen.has(p.id)||!Number.isFinite(p.x+p.y+p.z))continue;
      let s=active.get(p.id);
      const fresh=!s?.figure;
      const entrant=burst&&p.id!=='self'&&p.id!=='me'&&!s?.obj.visible;
      // Always admit one. Stop starting new decodes after 6 ms or
      // twelve arrivals. An individual mesh decode remains indivisible.
      if(entrant){
        if(ready>=12||ready&&performance.now()>=deadline)break;
        if(!ready)deadline=performance.now()+6;
      }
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
      const style=clamp(p.color|0,0,31);
      const person=castPerson(p);
      const raw=Number.isInteger(p.look)?p.look:person.look;
      const dress=castDress(p);
      let key=staff?((style>>3)&1?'guardF':'guard'):castKey(person,dress);
      // A missing or failed guest decode must still draw the player.
      // Preserve the wardrobe, wire ID and first-person sleeve palette.
      if(key==='glm'&&(typeof Glm==='undefined'||Glm.failed||!Glm.ready&&!Glm.available))key='qinghe';
      const height=staff?0:(raw>>>10)&7;
      const changed=fresh||s.figure?.key!==key||s.style!==style||s.design?.height!==height;
      s.stamp=serial;s.style=style;
      s.carriage=studentCarriage[key];
      if(changed){
        s.design=decodeStyle(0);
        const male=staff?key==='guard':dress===4||dress!==5&&person.male;
        Object.assign(s.design,{face:male?0:1,height,outfit:dress||1,bag:1,
          sundress:!dress&&!male&&key!=='xiacheng'&&key!=='zhixia'&&key!=='taotao'});
      }
      const d=eye?(eye.x-p.x)**2+(eye.y-p.y)**2+(eye.z-p.z)**2:0;
      // Preserve the player and conversation group. Smaller screens
      // resolve fewer distant accessories, even in a partly full room.
      const peerView=p.id!=='self'&&p.id!=='me';
      const busy=peerView&&(seen.size>16||phone&&seen.size>8);
      const reach=phone&&peerView?groupScale:zoom;
      const near=busy?4.5*groupScale:9*reach,mid=busy?15*groupScale:28*reach;
      let lod=preview?previewLOD:d<=priority||d<(near+(s.level===0?1:0))**2?0:
        d<(mid+(s.level===1?3:0))**2?1:d<65*65*reach*reach?2:3;
      if(key==='glm'&&peerView&&!preview&&eye){
        // This guest has a much denser outline than the campus cast.
        // Let a long portrait lens buy some detail, but keep the mobile
        // budget even for peers in the usual four-person priority group.
        const light=phone||saver||(!special&&typeof quality==='number'&&quality===0);
        const lensScale=light?1:zoom;
        const close=(light?2.64:busy?3.62:5.5)*lensScale+(s.level===0?.36:0);
        const medium=(light?9:busy?12:17)*lensScale+(s.level===1?1:0);
        const distant=(light?18:busy?27:38)*lensScale+(s.level===2?2:0);
        const tier=d<close**2?0:d<medium**2?1:d<distant**2?2:3;
        lod=max(lod,tier,busy&&priority&&d>priority?1:0);
      }
      const continuing=!changed&&p.action===s.action&&s.room===p.room&&
        s.activity===p.activity&&s.costume===p.costume&&s.hatAway===!!p.hatAway&&
        s.studying===(p.action==='sit'&&p.studying===true);
      const same=continuing&&s.level===lod&&s.flightRequested===!!p.flying&&s.reduced===reduced;
      s.flightRequested=!!p.flying;s.reduced=reduced;
      s.level=lod;s.room=p.room;s.activity=p.activity;s.costume=p.costume;
      // The small campus rig still drives hands on handlebars, the camera,
      // and other props. A single retargeted skin owns the entire wearer.
      s.obj.visible=CampusCast.ready;
      const authored=key==='midolan'?Midolan:key==='glm'?Glm:null;
      if(authored&&s.obj.visible&&!authored.ready){
        s.obj.visible=false;
        if(authored.available)authored.load();
      }
      if(!s.obj.visible)continue;
      if(entrant)ready++;
      s.motion=preview&&authored?p.motion:null;
      s.expression=preview?p.expression:null;
      s.motionId=preview?p.motionId||0:0;
      s.motionTime=preview&&key==='glm'?p.motionTime:undefined;
      if(s.figure?.key!==key){
        s.figure?.dispose();
        s.figure=CampusCast.actor(key,{lod,studio:preview,trunk,head,hair,limbs});
        s.obj.add(s.figure.mesh);
      }else s.figure.level(lod);
      // An idle remote avatar can breathe at a lower cadence once the
      // body and both foot contacts have settled. Keep sampling the net
      // and the collision roster every frame. A move, cut, new costume
      // or a nearby camera always wakes the actor in this very update.
      const peer=schedule&&peerView;
      const remote=peer&&lod>0&&d>81*zoom*zoom;
      const still=peer&&(remote||reduced)&&same&&(p.action==='idle'||p.action==='sit')&&
        !s.flying&&!p.flying&&!s.fresh&&s.x===p.x&&s.z===p.z&&s.obj.position.y===p.y&&s.heading===p.yaw;
      s.quiet=still?s.quiet+dt:0;
      let hidden=false;
      if(remote&&same&&p.room!=='dorm'){
        if(!projected){
          frustum.setFromProjectionMatrix(projection.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse));
          projected=true;
        }
        bounds.center.set(p.x,p.y+.9,p.z);
        if(!frustum.intersectsSphere(bounds)){
          // A lake view can still see a walker behind the main camera.
          // Query it once, and only if there is an offscreen candidate.
          if(water===undefined&&typeof mirrorTarget==='function')water=mirrorTarget(view);
          hidden=water===null;
        }
      }
      const step=continuing&&dt>0?min(.158,dt+s.lag):dt;
      const held=!s.offscreen&&s.quiet>.8&&s.shadowStart===shadows.count;
      // In reduced motion, idle breathing and blinking have no phase.
      // Let any hair follow-through and prop retirement finish first.
      if(!hidden&&held&&reduced&&s.quiet>2&&s.rig.length===walkingBones){
        shadows.count=s.shadowEnd;s.lag=0;
        continue;
      }
      if(hidden||held&&remote){
        // Stagger the work by stable identity, not by changing roster order.
        const hz=hidden?(phone?8:12):lod>=2?(phone?12:15):phone?24:30;
        if(step<1/hz&&Math.floor((t+s.seed)*hz)===Math.floor((t+s.seed-dt)*hz)){
          s.lag=step;
          if(hidden){
            s.yTop+=p.y-s.obj.position.y;
            s.obj.position.set(p.x,p.y,p.z);
            s.offscreen=true;
          }else shadows.count=s.shadowEnd;
          continue;
        }
      }
      s.offscreen=hidden;s.lag=0;s.shadowStart=shadows.count;
      animate(s,p,t,step,fresh,immediate,changed,reduced);
      s.shadowEnd=shadows.count;
      s.figure.player(trunk,head,hair,limbs,s,reduced?0:t,step,fresh||changed);
    }
    ordered.length=arrivals.length=0;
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
    return water;
  }
  if(staff)return {update};
  // A second, isolated figure for character creation. It owns its scene graph
  // and does not register a camera, traffic target, or terrain dependency.
  const api={root:students,update,top(id){
    const s=active.get(id);return s?.obj.visible?s.yTop:undefined;
  },actor:id=>active.get(id)?.obj,colors:colors.slice()};
  if(preview){
    api.dispose=()=>{
      for(const s of [...active.values(),...pool]){
        s.figure?.dispose();
        s.skeleton?.dispose();
      }
      active.clear();pool.length=0;students.clear();material.dispose();
    };
    return api;
  }
  // A detached handlebar stays visible in first-person mode even when the
  // player's full body is hidden. Parent code owns its camera transform.
  const handlebar=new T.Group();
  const grips=[buildTemplate('handlebar',0,0)];
  const grip=new T.Mesh(grips[0].g,material);
  // Each cut starts with its own skin and blush. The remaining colour
  // slots follow the stitched layers, from the sleeve ground to its trim.
  const wristFits={
    qinghe:   ['knit',  0xffe8dc,0xe5a4a6, 0xa6c9fa,0x88b1e8,0xd0e5ff,0xfefbfc,0x6784b3,0xd0e5ff],
    xiacheng: ['beads', 0xffe2cf,0xe2958e, 0xff9b46,0,0xffe5a6],
    linyue:   ['watch', 0xf7c49e,0xbd7456, 0x292932,0xb4aba7,0x243338,0xff8a38,0xf4e9d4],
    yuning:   ['beads', 0xffe9de,0xe6acad, 0xfff7e8,0,0xe3b668],
    chenzhou: ['watch', 0xffe3d0,0xe09a8e, 0x714632,0xe8b66a,0xfff6e2,0xb86b41,0x513639],
    zhixia:   [null,    0xffe7da,0xe69e9c],
    jiangxu:  ['strap', 0xffe4d5,0xe79f97, 0x222536],
    taotao:   ['knit',  0xffd8c4,0xdd8b81, 0xfff3ea,0x9e293e,0xffede0,0xfff3ea,0x6e1c2a,0xffede0],
    wenyu:    ['knit',  0xf3ba92,0xb7684b, 0xef8930,0xd65d2e,0xf69a42,0xef8930,0x9a432b,0x2c2b35],
    midolan:  ['lace',  0xf5efff,0xbda6cd, 0x27222d,0xfffafd,0xe1d4e5,0,0xbfacd2],
    gentian:  ['lace',  0x151420,0x292736, 0x191824,0x8acbfd,0xf8f8ff,0,0x3387db],
    reen:     ['bell',  0xffeadf,0xd9a49b, 0x393048,0x9373ae,0xfff6ee,0,0xf1c3d9],
    glm:      ['lace',  0xffe7e3,0xe6adb4, 0xf7f2ff,0x31263e,0xd4c4e9,0,0x4556a4],
    graduate: ['bell',  0xffe3d0,0xe09a8e, 0x222337,0x36538d,0xe8bf79,0,0x789adb],
    alumna:   ['bell',  0xffe8dc,0xe5a4a6, 0x23243e,0x4264a8,0xe9c77f,0,0x92b4ec],
    bride:    ['beads', 0xffe9de,0xe6acad, 0xfffff3,0,0xe9b774],
    groom:    ['suit',  0xffe3d0,0xe09a8e, 0x1e2a48,0xf6f5f5,0xf3c674,0,0x131a31]
  };
  let worn,lastModel,lastPaint;
  function dressHands(person){
    const profile=wristFits[castKey(castPerson(person),castDress(person))]||wristFits.qinghe;
    const loan=currentLoan();
    // Zero is the standard bicycle. The five loan models are offset by one.
    const model=loan?loan.model+1:0,paint=loan?.tint??0xebb434;
    if(profile===worn&&model===lastModel&&paint===lastPaint)return;
    const fit=grips[model]??=buildTemplate('handlebar',model,0);
    const g=grip.geometry=fit.g;
    if(fit.worn!==profile){
      const [cut,skin,shadow,...cloth]=profile;
      if(cut!==fit.worn?.[0]){
        const trim=fit.cuffs[cut];
        if(trim){
          g.index.array.set(trim,fit.bare);
          g.index.needsUpdate=true;
        }
        g.setDrawRange(0,fit.bare+(trim?.length||0));
      }
      const palette=[null,...cloth.map(rgb)];
      for(let i=0;i<32;i++)palette[8+i]=rgb(skin).clone().lerp(rgb(shadow),i/31);
      const attr=g.attributes.color;
      for(let i=0;i<fit.tones.length;i++){
        const c=palette[fit.tones[i]];
        if(c)attr.setXYZ(i,c.r,c.g,c.b);
      }
      attr.needsUpdate=true;
      fit.worn=profile;
    }
    if(fit.paint!==paint){
      const attr=g.attributes.color,c=rgb(paint);
      for(let i=0;i<fit.tones.length;i++)if(fit.tones[i]===254)attr.setXYZ(i,c.r,c.g,c.b);
      attr.needsUpdate=true;
      fit.paint=paint;
    }
    worn=profile;lastModel=model;lastPaint=paint;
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
