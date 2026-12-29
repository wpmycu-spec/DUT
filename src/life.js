// Pedestrians, riders, athletics and coastal gulls. All dimensions in metres.
// No individual Object3D hierarchies: bone transforms are recycled into a few instanced batches.

// Both instanced passers-by and the local skinned figure walk through
// the same tree shadows and lamp pools. Only the standalone studio uses
// its own portrait lighting. No new dynamic shadow maps are needed.
function campusClothingLight(material){
  material.customProgramCacheKey=()=> 'dut-students-3';
  material.onBeforeCompile=shader=>{
    for(const key of ['uSunMap','uSunMatrix','uShadowOn','uShadowPitch','uTap','uLow',
      'uReflection','uStreet','uMapSize','uNight','uIndoor','uSeason','uEvening',
      'uLampSite','uLampTone','uGrain'])shader.uniforms[key]=uniforms[key];
    // portraitFinish attaches the part mask before compilation. The crowd,
    // cats and uniforms share this hook but have no such vertex channel.
    const portrait=!!material.defaultAttributeValues?.portraitPart;
    if(portrait)for(const key of ['uSun','uWeather','uFineLight'])shader.uniforms[key]=uniforms[key];
    const point='varying vec4 studentPoint; varying vec2 threadUv; varying vec3 coatLight;\n';
    // The four-light fragment path combined with Three's Lambert / Phong
    // shaders can lose the D3D11 context even in an empty scene. Interpolate
    // irradiance from the deformed vertices, retaining the actual lamps.
    const coatVertex=`uniform vec4 uLampSite[4],uLampTone[4];
      uniform float uNight,uLow,uReflection,uIndoor;
      vec3 coatIrradiance(vec3 p,vec3 n){
        vec3 q=cameraPosition-p;
        float d2=dot(q,q);
        if(uNight<.01||uIndoor>.5||uReflection>.5||uLow>.5||d2>=1024.||uLampTone[0].x<=.0)
          return vec3(.0);
        vec3 rgb=vec3(.0);
        for(int i=0;i<4;i++){
          vec3 ray=uLampSite[i].xyz-p;
          float rr=max(dot(ray,ray),.001);
          float t=min(1.,rr*uLampSite[i].w);
          vec3 l=ray*inversesqrt(rr);
          float cone=mix(1.,smoothstep(-.14,.49,l.y),uLampTone[i].a);
          float energy=cone*(1.-t)*(1.-t)/(1.+5.23*t);
          rgb+=uLampTone[i].rgb*energy*(.09+.91*max(0.,dot(n,l)));
        }
        return rgb*(1.-smoothstep(16.,32.,sqrt(d2)));
      }
    `;
    shader.vertexShader=point+coatVertex+shader.vertexShader.replace('#include <project_vertex>',`
      // Keep the grain attached to the part, including on the skinned
      // figure where position is still the undeformed local coordinate.
      threadUv=position.xy+vec2(.76,.33)*position.z;
      #ifdef USE_INSTANCING
        threadUv*=.143;
        studentPoint.xyz=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
        studentPoint.w=.73+.27*smoothstep(-.5,-.18,position.y);
      #else
        threadUv*=.347;
        studentPoint=vec4((modelMatrix*vec4(transformed,1.)).xyz,1.);
      #endif
      coatLight=coatIrradiance(studentPoint.xyz,inverseTransformDirection(transformedNormal,viewMatrix));
      #include <project_vertex>
    `);
    shader.fragmentShader=(portrait?'#define CAMPUS_PORTRAIT\n':'')+point+sharedGL+shader.fragmentShader.replace('#include <opaque_fragment>',`
      if(uIndoor<.5){
        vec3 p=studentPoint.xyz;
        float d2=dot(vViewPosition,vViewPosition),reach=uLow>.5?576.:3136.;
        float light=1.;
        if(uShadowOn>.5&&uReflection<.5&&uNight<.98&&d2<reach){
          vec3 v=(uSunMatrix*vec4(p,1.)).xyz*.5+.5;
          float edge=2.*max(abs(v.x-.5),abs(v.y-.5));
          if(edge<1.&&v.z>0.&&v.z<1.){
            float value=shTap(v.xy,v.z-.018*uShadowPitch.y,vec2(0.));
            light=mix(value,1.,max(smoothstep(.84,1.,edge),smoothstep(.59*reach,reach,d2)));
          }
        }
        vec3 bounce=mix(vec3(.68,.756,.921),vec3(1.),light);
        outgoingLight=reflectedLight.indirectDiffuse*bounce*(.974-.31*uNight)
          +(reflectedLight.directDiffuse+reflectedLight.directSpecular)*(.066+.934*light)*(1.-.88*uNight)
          +totalEmissiveRadiance;
        float rim=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        outgoingLight+=(diffuseColor.rgb*.134+.014)*rim*rim*(1.-.63*uNight);
        if(uSeason>2.5){
          // Soft snow bounce and the warm edge on hats and woollen sleeves.
          float facing=clamp(dot(normal,viewMatrix[1].xyz)*.5+.5,.0,1.);
          outgoingLight+=diffuseColor.rgb*vec3(.097,.105,.137)*uNight*(1.05-.43*facing);
          outgoingLight+=vec3(.047,.025,.011)*rim*rim*facing*uEvening;
        }
        if(uNight>.01&&d2<9216.){
          outgoingLight+=pavementLight(p,1.)*(diffuseColor.rgb*.654+.026);
          outgoingLight+=lampSpill(coatLight)*(.77*diffuseColor.rgb+.009);
        }
        if(d2<64.&&uLow<.5&&uReflection<.5){
          vec2 grain=texture2D(uGrain,threadUv).rg-.5;
          float nearView=1.-smoothstep(16.,64.,d2);
          float weave=.148*grain.x+.062*grain.y;
          #ifdef CAMPUS_PORTRAIT
            // The rest-pose cloth coordinates also span the head. Keep the
            // weave off skin, eyes and hair, which have their own finish.
            float part=vPortraitPart.x;
            weave*=1.-smoothstep(.05,.85,part);
            if(uFineLight>.5){
              float top=clamp(.5+.5*dot(normal,viewMatrix[1].xyz),.0,1.);
              float sun=dot(normal,mat3(viewMatrix)*uSun);
              float clear=light*(1.-uNight)*(1.-uWeather.y);
              float shade=1.-smoothstep(.09,.61,dot(outgoingLight,vec3(.3,.57,.13)));
              // Sky on the crown, warm grazing light towards the low sun.
              // Use the current shadow map and the existing lamp irradiance.
              vec3 sky=vec3(.016,.024,.046)*top*(1.-.58*uNight);
              vec3 edge=sky+clear*vec3(.094,.067,.041)*smoothstep(-.28,.67,sun);
              edge+=coatLight*uNight*.22;
              vec3 fill=edge*rim*rim*(part>2.5?1.46:.77);
              if(part>.5&&part<1.5){
                // Low-frequency return around the cheek and neck. Preserve
                // the albedo of each skin tone and the contrast in the eyes.
                float wrap=clear*max(.0,1.-abs(sun+.08));
                float ambient=(.058+.116*uNight+.057*uEvening)*(.53+.47*top);
                vec3 bounce=vec3(1.04,1.,.97)*ambient+vec3(.123,.068,.047)*wrap;
                fill+=shade*(diffuseColor.rgb*bounce+sky*.19);
              }
              outgoingLight+=fill*nearView;
            }
          #endif
          outgoingLight*=1.+weave*nearView;
        }
        outgoingLight*=studentPoint.w;
      }
      #include <opaque_fragment>
    `);
  };
}
function buildLife(B) {
  const T=THREE, PI=Math.PI, TAU=PI*2, {sin,cos,min,max,sqrt,abs,atan2}=Math;
  const clamp=(x,a=0,b=1)=>max(a,min(b,x));
  const smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
  let seed=198649;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pick=a=>a[(rnd()*a.length)|0];
  const root=new T.Group();
  root.name='校园日常';
  B.add(root);

  // A swept octagonal profile with shaped shoulders, waist or seams.
  function loft(rings,n=8,power=1,point=null) {
    const pos=[],idx=[];
    for(let j=0;j<rings.length;j++){
      const [y,w,d,z=0]=rings[j];
      for(let i=0;i<n;i++){
        if(point)pos.push(...point(rings[j],i));
        else{
          const a=(i+.5)*TAU/n, dx=sin(a),dz=cos(a);
          pos.push(w*Math.sign(dx)*Math.pow(abs(dx),power),y,z+d*Math.sign(dz)*Math.pow(abs(dz),power));
        }
        if(j){
          const u=(j-1)*n+i,v=(j-1)*n+(i+1)%n;
          idx.push(u,v,u+n,v,v+n,u+n);
        }
      }
    }
    const k=(rings.length-1)*n;
    for(let i=1;i<n-1;i++)idx.push(0,i+1,i,k,k+i,k+i+1);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
    return g;
  }
  // All templates occupy a unit bounding box. One shared lighting material,
  // no per-person draw calls and no additional moving sun shadow passes.
  const cloth=new T.MeshLambertMaterial({color:0xffffff,vertexColors:true});
  campusClothingLight(cloth);
  const kit=[];
  function batch(name,g,cap,material=cloth,tinted=true){
    // Static local shading multiplies the per-person dye. Share the same
    // material and shader across the full crowd, including the face.
    if(material===cloth){
      const pos=g.attributes.position,colors=new Uint8Array(pos.count*3);
      for(let i=0;i<pos.count;i++){
        const y=pos.getY(i),x=abs(pos.getX(i)),z=pos.getZ(i);
        let light=1,warm=0;
        if(name==='陶土面颊'){
          // Feather the cheek colour across the curved surface. Only the
          // forward cheekbones catch it, never the back of the skull.
          warm=smooth((z-.18)/.18)*smooth(1-abs(x-.29)/.205)*smooth(1-abs(y+.119)/.145);
          warm+=.35*smooth((z-.496)/.045)*smooth(1-abs(y+.116)/.074);
          light=.94+.06*smooth((y+.5)/.32)-.097*smooth((y-.08)/.212);
        }else if(name==='外套'||name==='羽绒服'){
          light=.88+.12*smooth((y+.48)/.22)-.14*smooth((y-.27)/.23);
          if(name==='羽绒服'&&abs(x)+abs(z)<.631)light*=.922;
        }
        colors.set([255*light,255*light*(1-.37*warm),255*light*(1-.23*warm)],3*i);
      }
      g.setAttribute('color',new T.Uint8BufferAttribute(colors,3,true));
    }
    const m=new T.InstancedMesh(g,material,cap);
    m.name=name;m.count=0;m.frustumCulled=false;
    m.receiveShadow=(material===cloth);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    if(tinted){
      m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(3*cap),3).setUsage(T.DynamicDrawUsage);
      m.userData.dye={slots:[],first:cap,end:0};
    }
    root.add(m);kit.push(m);
    return m;
  }
  const shell=batch('外套',loft([
    [-.5,.494,.495,-.01],[-.446,.5,.498,-.012],
    [-.129,.417,.415,-.005],[.146,.479,.5,.016],
    [.337,.49,.456,-.002],[.426,.419,.383,-.008],[.499,.222,.264]
  ],10,.908),124);
  // The winter parkas use a single continuous shell. Recessed rings at
  // the stitch lines let the curved quilting catch glancing light without
  // stacking separate jackets. Only a close winter view submits this batch.
  const quilt=batch('羽绒服',loft([
    [-.5,.448,.441],[-.473,.503,.497],[-.355,.506,.507],[-.318,.468,.453],
    [-.293,.487,.487],[-.167,.496,.501],[-.131,.459,.441],[-.102,.484,.489],
    [.023,.492,.495],[.056,.462,.457],[.087,.487,.497],[.214,.497,.502],
    [.247,.464,.457],[.283,.504,.505],[.36,.502,.462],[.428,.443,.391],[.50,.243,.291]
  ],12,.822),16);
  // Mid-distance limbs, collars and distant heads share the same
  // tapered profile. The near limbs below use a continuous surface.
  const joint=batch('袖口与裤腿',loft([[-.5,.286,.285],[-.367,.393,.392],[.047,.482,.474],[.317,.49,.489],[.50,.345,.342]],7),1024);
  const rounded=batch('鞋履与随身物',loft([[-.50,.385,.4],[-.388,.5,.50],[.34,.50,.50],[.50,.39,.39]],8,.40),1796);
  const egg=batch('发型与五官',loft([[-.5,.124,.169,.027],[-.332,.368,.394,.026],[-.042,.499,.499],[.199,.457,.455,-.019],[.408,.298,.321,-.009],[.5,.08,.081]],8),1536);
  const spar=batch('车架与远景',new T.CylinderGeometry(.50,.50,1,6,1),2800);
  const ring=batch('车轮',new T.TorusGeometry(.477,.023,5,26).rotateY(PI/2),164);
  const crown=batch('发顶',loft([[-.5,.096,.136,.047],[-.453,.236,.282,.043],[-.342,.377,.401,.035],[-.213,.461,.476,.022],[-.119,.493,.499,.012],[-.042,.5,.505,.003],[.018,.5,.5],[.237,.46,.446,-.013],[.412,.323,.312,-.013],[.499,.104,.089]],20),48);
  // One shared face for all 16 close and 28 middle-distance students.
  // Concentrate columns around the bridge and carry the jaw up under the
  // ears. The cap, fringe and helmet still use the original rounded crown.
  const meridians=[0,.102,.238,.427,.69,1.02,1.41,1.84,2.28,2.71,PI];
  const cheeks=batch('陶土面颊',loft([
    [-.458,.093,.075,.276],[-.438,.173,.162,.24],[-.398,.264,.274,.164],
    [-.352,.338,.352,.102],[-.293,.403,.397,.064],[-.248,.439,.433,.043],
    [-.181,.478,.47,.015],[-.139,.493,.484,.009,.032],
    [-.116,.498,.489,.006,.046],[-.079,.5,.491,.004,.025],
    [-.026,.5,.488,.004,.008],[.092,.494,.498,.008],
    [.237,.46,.446,-.013],[.412,.323,.312,-.013],[.499,.104,.089]
  ],20,1,([y,w,d,z=0,ridge=0],i)=>{
    const k=min(i,20-i),a=meridians[k],depth=z+d*cos(a);
    const lift=.084*smooth((-y-.1)/.3)*smooth((.34-depth)/.43);
    const nape=.125*smooth(-depth/.31)*smooth((-y-.043)/.157);
    return [(i>10?-w:w)*sin(a),y+lift,depth+nape+ridge*(k===0?1:k===1?.34:0)];
  }),44);
  const glasses=batch('眼镜',new T.TorusGeometry(.464,.036,5,15),36);
  // Sunshades in late-summer class-change photographs. Each rib supports
  // three shallow facets and the outer edge hangs lower between ribs.
  function canopy(){
    const p=[],faces=[],colors=[];
    for(let panel=0;panel<8;panel++){
      const first=p.length/3;
      for(const f of [.01,.48,.827,1])for(let j=0;j<=3;j++){
        const a=TAU*(panel+j/3)/8,k=sin(j*PI/3),r=f*.5*(1-.038*k);
        const lum=(panel%2?.973:.91)+.063*k;
        p.push(sin(a)*r,-f*f*(.218+.019*k),cos(a)*r);
        colors.push(lum,lum,lum);
      }
      for(let i=0;i<3;i++)for(let j=0;j<3;j++){
        const a=first+i*4+j;
        faces.push(a,a+4,a+1,a+4,a+5,a+1);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(faces);
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
    return batch('遮阳伞',g,36,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}));
  }
  const parasol=canopy(),umbrellas=[0xd6e1e7,0x7ea4a8,0xdcb1a8,0x48556a,0xf3ecde,0xe0ab49];
  if(typeof firstFrame!=='undefined')firstFrame.anticipate(parasol);
  const colorMap=new Map();
  function tint(hex){
    let c=colorMap.get(hex);
    if(!c){c=new T.Color(hex);colorMap.set(hex,c)}
    return c;
  }
  // A change in pose moves every part, but most slots keep the same
  // colour. Compare by slot, not by student: distance sorting, umbrellas
  // and changes of clothing can all shift the rest of a batch.
  function dye(pool,i,hex){
    const d=pool.userData.dye;
    if(!d||i<d.slots.length&&d.slots[i]===hex)return;
    pool.setColorAt(i,tint(hex));
    d.slots[i]=hex;d.first=min(d.first,i);d.end=i+1;
  }
  function uploadDye(pool){
    const d=pool.userData.dye;
    if(!d?.end)return;
    const a=pool.instanceColor;
    // Three clears these ranges after upload. If a view was skipped,
    // preserve the older dirty slots even when the group has shrunk.
    const pending=a.updateRanges?.[0];
    if(pending){
      const end=max(pending.start+pending.count,d.end*3);
      pending.start=min(pending.start,d.first*3);pending.count=end-pending.start;
    }else a.addUpdateRange?.(d.first*3,(d.end-d.first)*3);
    a.needsUpdate=true;d.first=a.count;d.end=0;
  }
  // Near walkers share one strip buffer. A ring at each elbow and knee
  // belongs to both segments, so a bend can't pull two capped pieces apart.
  // Per side, allow 21 arm rings, 19 leg rings and 8 for the shoe.
  const sides=8,limit=16*2*(21+19+8)*sides;
  const limbGeo=new T.BufferGeometry();
  limbGeo.setAttribute('position',new T.BufferAttribute(new Float32Array(limit*3),3));
  limbGeo.setAttribute('normal',new T.BufferAttribute(new Int8Array(limit*3),3,true));
  limbGeo.setIndex(new T.BufferAttribute(new Uint16Array(limit*6),1));
  const limbs=batch('近景衣袖与双腿',limbGeo,1);
  // The campus dips to -6.65 m. Keep every ring above the shared
  // shader's local hem falloff, even down on the lakeside paths.
  const limbBase=-8;
  limbs.setMatrixAt(0,new T.Matrix4().makeTranslation(0,limbBase,0));
  limbs.setColorAt(0,tint(0xffffff));
  const limbPos=limbGeo.attributes.position,limbNormal=limbGeo.attributes.normal;
  const limbColor=limbGeo.attributes.color,limbIndex=limbGeo.index;
  for(const attr of [limbPos,limbNormal,limbColor,limbIndex])attr.setUsage(T.DynamicDrawUsage);
  const crossX=[],crossZ=[],soleX=[],soleZ=[];
  for(let j=0;j<sides;j++){
    crossX.push(sin(TAU*j/sides));crossZ.push(cos(TAU*j/sides));
    const a=(j+.5)*TAU/sides;
    soleX.push(Math.sign(sin(a))*abs(sin(a))**.45);
    soleZ.push(Math.sign(cos(a))*abs(cos(a))**.45);
  }
  // All eight corners of the footwear profile have equal radius.
  const soleRadius2=soleX[0]**2+soleZ[0]**2;
  let nLimb=0,nIndex=0,beginStrip=0,bodyScale=1,topologyChanged=false,dyeChanged=false;
  function finishLimbs(){
    if(!nLimb)return;
    limbs.count=1;
    limbGeo.setDrawRange(0,nIndex);
    upload(limbPos,nLimb);upload(limbNormal,nLimb);
    if(dyeChanged)upload(limbColor,nLimb);
    if(topologyChanged)upload(limbIndex,nIndex);
    topologyChanged=dyeChanged=false;
  }
  const line=[new T.Vector3(),new T.Vector3(),new T.Vector3()];
  const axes=Array.from({length:6},()=>({x:new T.Vector3(),y:new T.Vector3(),z:new T.Vector3()}));
  const turn=new T.Quaternion(),centre=new T.Vector3();
  // The end frames are parallel-transported from the bend bisector. This
  // keeps the inside of a knee from turning into the outside during a stride.
  function limb(parent,x0,y0,z0,x1,y1,z1,x2,y2,z2){
    beginStrip=nLimb;
    line[0].set(x0,y0,z0).applyMatrix4(parent);
    line[1].set(x1,y1,z1).applyMatrix4(parent);
    line[2].set(x2,y2,z2).applyMatrix4(parent);
    const a=axes[0],b=axes[1],c=axes[2];
    a.y.subVectors(line[1],line[0]).normalize();
    c.y.subVectors(line[2],line[1]).normalize();
    b.y.addVectors(a.y,c.y).normalize();
    b.x.setFromMatrixColumn(parent,0);
    bodyScale=b.x.length();
    if(abs(b.y.dot(b.x))>.965*bodyScale)b.x.setFromMatrixColumn(parent,2);
    b.z.crossVectors(b.x,b.y).normalize();
    b.x.crossVectors(b.y,b.z).normalize();
    axes[3].y.addVectors(a.y,b.y).normalize();
    axes[4].y.addVectors(b.y,c.y).normalize();
    for(let k=0;k<5;k++){
      if(k===1)continue;
      const axis=axes[k];
      turn.setFromUnitVectors(b.y,axis.y);
      axis.x.copy(b.x).applyQuaternion(turn);axis.z.copy(b.z).applyQuaternion(turn);
    }
  }
  // Rotate a ring back to local up for the waistband and shoe soles.
  function upright(frame){
    const {x,y,z}=axes[5];
    x.setFromMatrixColumn(frame,0).normalize();
    y.setFromMatrixColumn(frame,1).normalize();
    z.setFromMatrixColumn(frame,2).normalize();
  }
  // A station of 0 marks the wrist/ankle, 1 the hinge and 2 the root.
  // The slope gives an artist-set normal across the bevel of a cuff or shoe.
  function section(t,w,d,offset,c,gain=1,slope=0,axis=0,shoe=false){
    const low=t<1,j=low?0:1;
    const {x,y,z}=axes[axis||(t===1?1:low?0:2)];
    centre.lerpVectors(line[j],line[j+1],t-j).addScaledVector(z,offset*bodyScale);
    centre.y-=limbBase;
    w*=bodyScale;d*=bodyScale;
    const p=limbPos.array,n=limbNormal.array,colors=limbColor.array,idx=limbIndex.array;
    const tone=tint(c),light=255*gain,norm=127/sqrt((shoe?soleRadius2:1)+slope*slope);
    const r=min(255,light*tone.r+.5)|0,g=min(255,light*tone.g+.5)|0,b=min(255,light*tone.b+.5)|0;
    const start=3*nLimb;
    if(colors[start]!==r||colors[start+1]!==g||colors[start+2]!==b){
      dyeChanged=true;
      for(let i=start;i<start+3*sides;i+=3){
        colors[i]=r;colors[i+1]=g;colors[i+2]=b;
      }
    }
    const xs=shoe?soleX:crossX,zs=shoe?soleZ:crossZ;
    for(let k=0;k<sides;k++){
      const u=xs[k],v=zs[k];
      const a=w*u,h=d*v,pt=nLimb+k,i=pt*3;
      p[i]=centre.x+a*x.x+h*z.x;
      p[i+1]=centre.y+a*x.y+h*z.y;
      p[i+2]=centre.z+a*x.z+h*z.z;
      n[i]=(u*x.x+v*z.x+slope*y.x)*norm;
      n[i+1]=(u*x.y+v*z.y+slope*y.y)*norm;
      n[i+2]=(u*x.z+v*z.z+slope*y.z)*norm;
    }
    // Adjacent frames typically have the same sleeves and trousers.
    // Only rebuild indices when a strip changes its number of stations.
    if(nLimb!==beginStrip){
      if(idx[nIndex+2]===nLimb)nIndex+=sides*6;
      else{
        topologyChanged=true;
        for(let k=0;k<sides;k++){
          const pt=nLimb+k,next=k===sides-1?nLimb:pt+1;
          idx[nIndex++]=pt-sides;idx[nIndex++]=next-sides;idx[nIndex++]=pt;
          idx[nIndex++]=next-sides;idx[nIndex++]=next;idx[nIndex++]=pt;
        }
      }
    }
    nLimb+=sides;
  }
  function trouser(frame,a,short,run,ride,covered){
    const c=a.leg,k=a.skin,cut=run?.364:.245;
    const width=a.pony?.969:1;
    if(short){
      section(-.018,.032,.035,0,lace,.8);
      section(.173,.037,.04,-.004,lace);
      section(.215,.041,.044,-.005,lace);
      section(.238,.041,.044,-.005,lace,.9);
      section(.246,.038,.041,-.005,k,.87);
      section(.441,.047*width,.051,-.009,k);
      section(.638,.052*width,.056,-.01,k);
      section(.917,.044*width,.045,-.002,k,1,0,3);
      section(1,.045,.048,.001,k);
      section(1.085,.051,.055,.002,k,1,0,4);
      section(1+cut-.02,.061,.067,0,k,.87);
      section(1+cut,.071,.073,0,c,.74,-.8);
      section(1+cut+.022,.078,.081,0,c,1.05);
      section(1+cut+.066,.077,.081,.002,c,.9);
    }else{
      section(-.028,.048,.051,-.001,c,.72,-.5);
      section(.021,.055,.058,0,c);
      section(.078,.056,.057,.001,c,1.06);
      section(.114,.052,.056,-.002,c,.88);
      section(.35,.057,.062,-.005,c);
      section(.609,.061,.067,-.009,c);
      section(.91,.056,.06,-.002,c,1,0,3);
      section(1,.058,.064,.003,c,.95);
      section(1.09,.062,.065,0,c,1,0,4);
      section(1.415,.073,.079,.004,c);
    }
    if(ride||a.seat){
      section(1.635,.079,.089,.006,c);
      section(1.84,.082,.095,0,c);
      section(1.99,.077,.084,-.003,c,.84,.25);
      section(2.088,.052,.058,-.003,c,.78,.74);
      section(2.13,0,0,0,c,.74,5);
    }else{
      // Ease the upper thigh upright under the moving hem. At toe-off
      // a ring still perpendicular to the femur would breach the jacket.
      upright(frame);
      const tuck=covered*1.75,upper=axes[2],vertical=axes[5];
      upper.z.lerp(vertical.z,.248).normalize();
      upper.y.lerp(vertical.y,.248).normalize();
      section(1.635-.37*tuck,short?.084:.079,.089,.005,c);
      upper.z.lerp(vertical.z,.412).normalize();
      upper.y.lerp(vertical.y,.412).normalize();
      section(1.806-.69*tuck,.08,.086,0,c);
      section(1.923-tuck,.071,.073,0,c,.89,.22,5);
      section(2.016-tuck,.044,.045,0,c,.75,.81,5);
      section(2.062-tuck,0,0,0,c,.74,5,5);
    }
  }
  function sneaker(foot,a){
    beginStrip=nLimb;
    upright(foot);
    line[0].setFromMatrixPosition(foot);
    line[1].copy(line[0]).addScaledVector(axes[5].y,bodyScale);
    const c=a.shoe;
    section(-.064,.046,.104,.055,c,.77,-.27,5,true);
    section(-.058,.053,.117,.055,c,.93,.11,5,true);
    section(-.039,.053,.116,.055,c,1,.22,5,true);
    section(-.025,.052,.106,.045,c,1,.91,5,true);
    section(-.02,.051,.08,.024,c,1,.86,5,true);
    section(.013,.05,.064,.007,c,.97,.39,5,true);
    section(.018,.047,.055,.002,c,.86,1.4,5,true);
    section(.017,.029,.032,0,c,.74,4,5,true);
  }
  function sleeve(a,coat,summer,winter,run,hand,wave,reveal){
    const cloth=summer?a.skin:coat;
    if(reveal>.01){
      const palm=.026+.013*wave,side=.038-.018*wave;
      const m=(run?.737:1)*reveal;
      section(-.505*m,0,0,.002,hand,.86,-7);
      section(-.452*m,palm*.75,side*.766,.002,hand,.95,-.53);
      section(-.27*m,palm,side,.001,hand);
      section(-.133*m,palm*.964,side*.93,0,hand);
    }
    if(summer){
      const cut=run?.52:.323;
      section(-.013,.023,.03,0,hand);
      section(.047,.024,.03,-.001,cloth);
      section(.33,.031,.034,-.003,cloth);
      section(.681,.039,.042,-.004,cloth);
      section(.917,.036,.038,-.003,cloth,1,0,3);
      section(1,.034,.037,-.002,cloth,.95);
      section(1.088,.038,.041,.001,cloth,1,0,4);
      section(1+cut-.018,.044,.048,.003,cloth,.8);
      section(1+cut,.06,.061,0,coat,.74,-1.4);
      section(1+cut+.018,.064,.065,0,coat,1.07);
      section(1+cut+.061,.063,.064,0,coat,.97);
      section(1.728,.061,.063,0,coat);
    }else{
      const cuff=winter?a.bag:a.style%3?coat:a.accent,scale=winter?1.194:1;
      section(-.014,.023,.03,0,hand,.82);
      section(.006,.034*scale,.036*scale,0,cuff,.77,-1.09);
      section(.033,.038*scale,.041*scale,0,cuff);
      section(.147,.039*scale,.043*scale,0,cuff,.94);
      section(.162,.044*scale,.047*scale,0,coat,.85,-.64);
      section(.25,.053*scale,.055*scale,-.001,coat);
      section(.62,.057*scale,.058*scale,-.004,coat);
      section(.885,.055*scale,.057*scale,-.003,coat,.96,0,3);
      section(1,.053*scale,.056*scale,0,coat,.94);
      section(1.123,.06*scale,.062*scale,0,coat,1,0,4);
      section(1.618,.063*scale,.067*scale,0,coat);
    }
    const r=winter?.082:summer?.064:.068;
    section(1.854,r,r*1.07,-.004,coat);
    section(1.977,r*.943,r*1.018,-.006,coat,1,.247);
    section(2.108,r*.756,r*.791,-.005,coat,.98,.841);
    section(2.172,r*.387,r*.424,-.004,coat,.97,1.595);
    section(2.197,0,0,-.003,coat,.96,7);
  }
  const hand=new T.Matrix4(), child=new T.Matrix4(), scale=new T.Vector3(), euler=new T.Euler(0,0,0,'YXZ');
  const bones=Array.from({length:32},()=>new T.Matrix4());
  let at=0;
  function bone(parent,x,y,z,rx=0,ry=0,rz=0,size=1) {
    const out=bones[at++];
    if(rx||ry||rz)out.makeRotationFromEuler(euler.set(rx,ry,rz,'YXZ'));
    else out.identity();
    if(size!==1)out.scale(scale.set(size,size,size));
    out.setPosition(x,y,z);
    return parent?out.premultiply(parent):out;
  }
  function emit(pool,matrix,c) {
    const i=pool.count;
    if(i>=pool.instanceMatrix.count)return;
    pool.setMatrixAt(i,matrix);
    dye(pool,i,c);
    pool.count++;
  }
  // The instance transform is affine. Write the three spatial rows
  // directly, skipping the general 4x4 product and a second matrix copy.
  function place(pool,parent,x,y,z,w,h,d,c,a) {
    const j=pool.count;
    if(j>=pool.instanceMatrix.count)return;
    const p=parent.elements,m=pool.instanceMatrix.array,i=j*16;
    if(a){
      for(let k=0;k<3;k++){
        m[i+k]=p[k]*a[0]+p[4+k]*a[1]+p[8+k]*a[2];
        m[i+4+k]=p[k]*a[4]+p[4+k]*a[5]+p[8+k]*a[6];
        m[i+8+k]=p[k]*a[8]+p[4+k]*a[9]+p[8+k]*a[10];
      }
    }else{
      for(let k=0;k<3;k++){
        m[i+k]=p[k]*w;m[i+4+k]=p[4+k]*h;m[i+8+k]=p[8+k]*d;
      }
    }
    for(let k=0;k<3;k++)m[i+12+k]=p[k]*x+p[4+k]*y+p[8+k]*z+p[12+k];
    // InstancedMesh initializes the fourth row to (0,0,0,1). All writes
    // to this pool are affine, so that row stays valid across poses.
    dye(pool,j,c);
    pool.count++;
  }
  function part(pool,parent,x,y,z,w,h,d,c,rx=0,ry=0,rz=0) {
    const a=rx||ry||rz?child.makeRotationFromEuler(euler.set(rx,ry,rz,'YXZ')).scale(scale.set(w,h,d)).elements:null;
    place(pool,parent,x,y,z,w,h,d,c,a);
  }
  function link(pool,parent,x1,y1,z1,x2,y2,z2,w,d,c,gap=0) {
    const x=x2-x1,y=y2-y1,z=z2-z1,k=sqrt(y*y+z*z),l=sqrt(k*k+x*x);
    // For YXZ with no yaw, the two normalized projections give the
    // pitch and roll basis directly. Retain the original pole convention.
    if(!k)return part(pool,parent,x1+x*.5,y1+y*.5,z1+z*.5,w,l+gap,d,c,atan2(z,y),0,-atan2(x,k));
    const a=child.elements,cx=y/k,sx=z/k,cz=k/l,sz=-x/l,h=l+gap;
    a[0]=cz*w;a[1]=cx*sz*w;a[2]=sx*sz*w;
    a[4]=-sz*h;a[5]=cx*cz*h;a[6]=sx*cz*h;
    a[8]=0;a[9]=-sx*d;a[10]=cx*d;
    place(pool,parent,x1+x*.5,y1+y*.5,z1+z*.5,w,h,d,c,a);
  }
  // Soft contact shadows under the soles and tyres; no external textures.
  const n=48,mask=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=2*(x+.5)/n-1,v=2*(y+.5)/n-1;
    mask.set([255,255,255,255*Math.pow(max(0,1-u*u-v*v),2)],4*(y*n+x));
  }
  const soft=new T.DataTexture(mask,n,n,T.RGBAFormat);
  soft.minFilter=soft.magFilter=T.LinearFilter;soft.needsUpdate=true;
  // Three small, fading wisps per exhalation. The unused depth scale
  // holds opacity, so the whole group shares one instance buffer and the
  // contact-shadow mask. Omit the effect on the low graphics setting.
  const mist=batch('呼气',new T.PlaneGeometry(1,1),48,new T.ShaderMaterial({
    uniforms:{falloff:{value:soft}},transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 maskUv;
      varying float weight;
      void main(){
        maskUv=uv;
        weight=instanceMatrix[2].z;
        vec4 p=modelViewMatrix*instanceMatrix[3];
        p.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform sampler2D falloff;
      varying vec2 maskUv;
      varying float weight;
      void main(){
        gl_FragColor=vec4(.81,.89,1.,weight*texture2D(falloff,maskUv).a);
        #include <colorspace_fragment>
      }`
  }),false);
  let winterEye=null;
  function exhale(head,a,clock,run){
    const m=head.elements,d2=(m[12]-winterEye.x)**2+(m[13]-winterEye.y)**2+(m[14]-winterEye.z)**2;
    if(d2>=121)return;
    const t=(clock+a.phase)%(run?1.78:3.31);
    if(t>1.06)return;
    const gain=.101*smooth((121-d2)/72);
    for(let i=0;i<3;i++){
      const age=(t-i*.116)/.82;
      if(age<=0||age>=1)continue;
      const alpha=gain*smooth(age*6)*smooth((1-age)*1.56);
      const x=.013*sin(i*2.9+age+a.phase)*age,y=-.054,z=.113+.107*smooth(age);
      hand.makeScale(.073+.273*age,.058+.216*age,alpha);
      hand.setPosition(m[12]+m[0]*x+m[4]*y+m[8]*z,
        m[13]+m[1]*x+m[5]*y+m[9]*z+.152*age*age,
        m[14]+m[2]*x+m[6]*y+m[10]*z);
      emit(mist,hand,null);
    }
  }
  const shadeMaterial=new T.MeshBasicMaterial({color:0x231f24,map:soft,transparent:true,opacity:.38,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const shade=batch('接触阴影',new T.PlaneGeometry(1,1).rotateX(-PI/2),190,shadeMaterial,false);
  // Soft, projected silhouettes share the existing contact pass. Only
  // the projected layer vanishes when a student steps into tree shade.
  const sunlight=new T.InstancedBufferAttribute(new Uint8Array(190),1,true).setUsage(T.DynamicDrawUsage);
  shade.geometry.setAttribute('directSun',sunlight);
  let sun=null,receiverY=0;
  shadeMaterial.customProgramCacheKey=()=> 'dut-moving-shade-1';
  shadeMaterial.onBeforeCompile=shader=>{
    for(const key of ['uSunMap','uSunMatrix','uShadowPitch','uTap','uShadowOn','uReflection'])shader.uniforms[key]=uniforms[key];
    shader.vertexShader='attribute float directSun; varying vec4 shadePoint; varying float strokeRatio;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      strokeRatio=length(instanceMatrix[2].xyz)/max(.001,length(instanceMatrix[0].xyz));
      shadePoint=vec4((modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz,directSun);
      #include <project_vertex>
    `);
    shader.fragmentShader='varying vec4 shadePoint; varying float strokeRatio;\n'+sharedGL+shader.fragmentShader.replace('#include <map_fragment>',`
      if(shadePoint.w>0.){
        if(uShadowOn<.5||uReflection>.5)discard;
        vec2 uv=abs(2.*vMapUv-1.);
        uv.y=max(0.,(uv.y-1.)*strokeRatio+1.);
        float cover=1.-smoothstep(.192,.985,dot(uv,uv));
        if(cover<.001)discard;
        vec3 q=(uSunMatrix*vec4(shadePoint.xyz+vec3(0.,.095,0.),1.)).xyz*.5+.5;
        float clear=shTap(q.xy,q.z-.049*uShadowPitch.y,vec2(0.));
        diffuseColor.a=opacity*shadePoint.w*clear*cover;
      }else{
        #include <map_fragment>
      }
    `);
  };
  if(typeof firstFrame!=='undefined')firstFrame.anticipate(shade);
  const projectionPlane=new T.Matrix4(),casterA=new T.Vector3(),casterB=new T.Vector3(),grip=new T.Vector3();
  function castSun(plane,run){
    // Painted crosswalks and lane separators sit 32 and 64 mm above ground.
    receiverY=run?.066:.034;
    const m=projectionPlane.copy(plane).invert().elements;
    casterA.copy(sun).transformDirection(projectionPlane);
    const f=1/max(.391,casterA.y);
    for(let k=0;k<16;k+=4){
      m[k]-=casterA.x*f*m[k+1];
      m[k+2]-=casterA.z*f*m[k+1];
    }
  }
  function penumbra(frame,pose,ax,ay,az,bx,by,bz,width,alpha){
    const first=casterA.set(ax,ay,az).applyMatrix4(pose).applyMatrix4(projectionPlane);
    const last=casterB.set(bx,by,bz).applyMatrix4(pose).applyMatrix4(projectionPlane);
    const x=first.x,z=first.z,u=last.x,v=last.z,a=u-x,b=v-z;
    child.makeRotationY(atan2(a,b)).scale(scale.set(width,1,width+sqrt(a*a+b*b)));
    child.setPosition(.5*(x+u),0,.5*(z+v));
    const m=hand.multiplyMatrices(frame,child).elements;
    // Fit each small patch to both road gradients. Skip an abrupt curb or
    // a missing tread instead of spanning the gap with a floating shadow.
    const X=m[12],Z=m[14],height=m[13],Y=floorAt(X,Z,height);
    if(abs(Y-height)>.111)return;
    let top=Y;
    for(let k=0;k<=8;k+=8){
      const dx=m[k]*.25,dz=m[k+2]*.25;
      const h=floorAt(X+dx,Z+dz,Y),l=floorAt(X-dx,Z-dz,Y);
      if(abs(h+l-2*Y)>.04||abs((h-l)*2-m[k+1])>.177)return;
      top=max(top,(h+l)*.5);
      m[k+1]=2*(h-l);
    }
    m[13]=top+receiverY;
    sunlight.array[shade.count]=max(1,Math.round(255*alpha));
    emit(shade,hand,null);
  }

  const jackets=[0xe0d9cb,0x425e71,0x9b4b48,0x93a69f,0x3c4c61,0xaa805c,0x263e50,0xc6aeb8,0x536359,0x5d758c,0x454550,0x3a686e,0xbe9553,0xe6e4de,0x808092,0x627e76,0xb1bfd1,0xa97063];
  // DLUT's February 2024 first-day gallery: charcoal and navy parkas,
  // warmer oat and blush down jackets, canvas bags, books and drinks.
  // Derive the winter wardrobe from each student's existing jacket so
  // changing season never reshuffles a cohort or its walking route.
  const parkas=[0xddd9cf,0x374c60,0x894944,0x889691,0x292f3e,0xa68a6b,0x263743,0xb27e79,0x495953,0x536e83,0x333540,0x33444d,0xb08450,0xe0dfda,0x666878,0x575e65,0x9fabb8,0x804746];
  const teams=[0x286495,0xb03d3b,0x234f71,0xf1f0e6,0xcd863b,0x337b69,0x526f96];
  const trousers=[0x30323a,0x484755,0x31445c,0x4f6d8b,0x5f7488,0x262e38,0x242329,0x9f9485];
  const bags=[0x1e2730,0x444953,0x978067,0x314958,0xbe9e65,0x34484e,0x865558,0x415d90];
  const straps=[0xf9f4e6,0xffce70,0x7faacb,0xe4d7b2];
  const skins=[0xe5b28f,0xd8a287,0xf5cfae,0xc58c6d,0xa86b50,0xf0bc9d];
  const irises=[0x875534,0x416168,0x7e4d43,0x996037,0x584051,0x654435];
  const hairShine=[0x473137,0x49342f,0x583d33,0x453744,0x684639,0x76503b];
  const hairTones=[0x272123,0x292221,0x382321,0x201d29,0x483029,0x55352a];
  const saddles=[0x328698,0xc55041,0x4d80ac,0xeba93b,0x40566c,0x2b9679,0xd9e3dd];
  const ink=0x20252c,lace=0xf2ede3,light=0xc4cbd0,metal=0x8397a4;
  const WALK=0, RIDE=1, RUN=2;
  function person(role,pair=0){
    const pony=rnd()<.46,electric=role===RIDE&&rnd()<.53;
    const gear=role===RUN?0:role===RIDE?(rnd()<.63?1:0):pick([1,1,1,1,2,3,0,0]);
    // Share the same height spread across all builds and travel modes.
    // Use one seeded draw per person so the cohorts stay together.
    const a={role,pony,pair,gear,electric,look:0,wave:0,size:(pony?.922:.967)+rnd()*.107,
       coat:pick(role===RUN?teams:jackets),leg:pick(trousers),skin:pick(skins),bag:pick(bags),
       hair:pick(hairTones),shoe:pick([ink,lace,0xfbf8ef,0x3c485b,0x9a6b58]),
       accent:pick(straps),bike:electric?(rnd()<.66?0xe9ad2a:0x20a5db):pick(saddles),cap:role===RIDE||rnd()<(role===RUN?.26:.1),
       eyeglass:rnd()<.27,style:(rnd()*6)|0,phase:rnd()*TAU,cycle:rnd()};
    a.sheen=hairShine[hairTones.indexOf(a.hair)];
    a.parka=role===RUN?a.coat:parkas[jackets.indexOf(a.coat)];
    return a;
  }

  // Build persistent circular walks. The two sides of each street are joined by
  // round turns, so nobody teleports or walks backwards at an OSM endpoint.
  const circuits=[];
  // Fold each run of four groups into nested quarters. The seeded start of
  // each route rotates the sequence. Half density thus retains alternating
  // groups without drawing more random numbers or splitting up friends.
  const densityOrder=[0,2,1,3];
  function fillet(src,radius) {
    const p=src.filter((a,i)=>!i||Math.hypot(a[0]-src[i-1][0],a[1]-src[i-1][1])>.1);
    if(p.length<2)return [];
    const out=[p[0]];
    for(let j=1;j<p.length-1;j++){
      const [ax,az]=p[j-1],[x,z]=p[j],[bx,bz]=p[j+1];
      const a=Math.hypot(x-ax,z-az),b=Math.hypot(x-bx,z-bz);
      if(min(a,b)<.1)continue;
      const l=min(a*.4,b*.4,radius);
      for(let k=0;k<=4;k++){
        const t=k/4,u=(1-t)*(1-t)*l/a,v=t*t*l/b;
        out.push([x+(ax-x)*u+(bx-x)*v,z+(az-z)*u+(bz-z)*v]);
      }
    }
    out.push(p[p.length-1]);
    return out;
  }
  function arcTable(p){
    if(p.length<2)return;
    const d=[0];let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
    for(let i=0;i<p.length;i++){
      const [x,z]=p[i],b=p[(i+1)%p.length];
      d.push(d[i]+Math.hypot(x-b[0],z-b[1]));
      x0=min(x0,x);x1=max(x1,x);z0=min(z0,z);z1=max(z1,z);
    }
    const length=d[p.length];
    if(length<18)return;
    return {d,p,length,x0,x1,z0,z1};
  }
  function circuit(p,role,gap,offset=0,pairs=false,fixed=0) {
    const arc=arcTable(p);
    if(!arc)return;
    const {length}=arc;
    const count=fixed||max(1,Math.round(length/gap)),group=[],initial=rnd();
    const pace=role===RIDE?3.4+rnd()*1.91:role===RUN?2.6+rnd()*1.16:1.06+rnd()*.39;
    for(let i=0;i<count;i++){
      const pair=pairs&&rnd()<.24;
      const shift=length*((initial+(i+.32*rnd())/count)%1);
      const cohort=densityOrder[(i+Math.floor(4*initial))%4];
      group.push({shift,cohort,agent:person(role,pair?-.405:0),friend:pair?person(role,.405):null});
    }
    const route={...arc,role,group,pace,offset};
    circuits.push(route);
    return route;
  }
  function laneLoop(src,lane){
    const p=fillet(src,lane*2.4+1.44);
    if(p.length<2)return p;
    const last=p.length-1;
    if(Math.hypot(p[0][0]-p[last][0],p[0][1]-p[last][1])<1.5)return p;
    const out=[];
    for(const direction of [1,-1]){
      for(let i=0;i<=last;i++){
        const j=direction>0?i:last-i,[x,z]=p[j];
        const a=p[clamp(j-direction,0,last)],b=p[clamp(j+direction,0,last)];
        const theta=atan2(b[0]-a[0],b[1]-a[1]);
        for(let k=0;k<(i===last?9:1);k++){
          const t=theta-PI*k/9;
          out.push([x+lane*cos(t),z-lane*sin(t)]);
        }
      }
    }
    return out.reverse();
  }
  function road(src,lane,gap,role=WALK,pairs=false){
    return circuit(laneLoop(src,lane),role,gap,0,pairs);
  }
  // On broad streets keep the two sidewalks independent. Walking up to a
  // junction and turning on that same pavement avoids unmarked road crossings.
  function sidewalk(src,off,gap,shoulder=.48,pairs=false,id){
    if(src.length<2)return;
    const p=fillet(src,off+4);
    for(const s of [-1,1]){
      const side=p.map(([x,z],i)=>{
        const a=p[max(0,i-1)],b=p[min(i+1,p.length-1)],th=atan2(b[0]-a[0],b[1]-a[1]);
        return [x+s*off*cos(th),z-s*off*sin(th)];
      });
      if(id===33126627&&s<0&&side[0][1]<160&&side.at(-1)[1]>204){
        // The west edge of Huiying Road passes the east colonnade of
        // Bochuan Library. Stay outside its columns on the open shoulder.
        side.splice(0,side.findIndex(([,z])=>z>204),[49.04,157.54],[49.08,189.72],[47.57,200.29]);
      }
      const route=road(side,shoulder,gap,WALK,pairs);
      if(route&&id===31159412&&s<0){
        // The bike racks and parking bays at Bochuan interrupt this
        // pavement. Keep both approaches, turn at their plaza openings.
        // Reuse the cohort phases to preserve friends and density levels.
        const west=[...side.filter(([x])=>x< -35),[-31.5,164.46]];
        const east=[[43.65,164.14],...side.filter(([x])=>x>47)];
        const left=arcTable(laneLoop(west,shoulder)),right=arcTable(laneLoop(east,shoulder));
        if(!left||!right)continue;
        const {group,length}=route;
        const a=Object.assign(route,left,{group:[]}),b={...route,...right,group:[]};
        for(const g of group){
          g.shift*=(a.length+b.length)/length;
          if(g.shift<a.length)a.group.push(g);
          else{g.shift-=a.length;b.group.push(g)}
        }
        circuits.push(b);
      }
    }
  }
  const roads=B.data.roads||[];
  const lingshui=roads.find(r=>r.id===641780209)?.p||[];
  const entrance=roads.find(r=>r.id===33077852)?.p||[];
  // Keep a local index of slender street furniture that has no solid
  // polygon. Use the same transforms as the emitted lamps and road signs.
  const posts=typeof Spatial==='function'?new Spatial(8):null;
  if(posts){
    const post=(x,z,r)=>posts.add({x,z,r},[[x,z]],1.35+r);
    // Beichen's curved arms reach into traffic. Index their actual bases
    // once. Builder.lamp keeps a single glow directly above its post.
    for(const [x,z,r] of B.streetPosts||[])post(x,z,r);
    if(typeof glows!=='undefined')for(const [x,,z,,color] of glows){
      if(color==='#ffe2aa')post(x,z,.191);
    }
    if(typeof signs!=='undefined')for(const s of signs){
      const deck=s.text==='大工桥'&&s.w<1.7;
      if(deck||s.text==='20'&&s.w===.46){
        const d=deck?.065:.079;
        post(s.x-d*sin(s.a),s.z-d*cos(s.a),.092);
      }
    }
  }
  function nearPost(x,z,r){
    if(posts)for(const p of posts.at(x,z))if((x-p.x)**2+(z-p.z)**2<(r+p.r)**2)return true;
    return false;
  }
  // The north access road runs underneath the deck. Query its ground
  // elevation for both tyres, shoe contacts and obstacle probes.
  function streetHeight(c,x,z){
    return c.underpass&&typeof floorAt==='function'?floorAt(x,z,B.g(x,z)):B.floor(x,z);
  }
  let arriving=false;
  function roomAt(c,x,z,r){
    if(!arriving&&nearPost(x,z,r))return false;
    return c.underpass&&typeof passable==='function'?passable(x,z,r,B.g(x,z)):B.free(x,z,r);
  }
  const weddingZone=(x,z,r=0)=>typeof southStone!=='undefined'&&(x-(southStone.x-3.014))**2+(z-(southStone.z+.739))**2<(11.05+r)**2;
  function drivingLane(x,z){
    if(x>295&&z>530)for(let i=1;i<entrance.length;i++)if(segD2(x,z,entrance[i-1],entrance[i])<4.12**2)return true;
    for(let i=1;i<lingshui.length;i++)if(segD2(x,z,lingshui[i-1],lingshui[i])<7.7**2)return true;
    return false;
  }
  // Continue alongside the car window on the broad paving of Lingshui Road.
  if(typeof lingshuiDrive==='function'){
    for(const s of [-1,1]){
      const line=[];
      for(let k=25;k<=684;k+=6){
        const p=lingshuiDrive(k,s*9.77);line.push([p.x,p.z]);
      }
      road(line,.629,103,WALK,true);
    }
  }
  const withCars=new Set([31159412,33126630,33126282,33126278,33126279,1108279698,894092909,
    33126631,33174908,33174909,33174905,33174902,33174897,33174900,33174901,33126627]);
  for(const r of roads){
    if(!r.p||!r.p.length||/secondary|primary|trunk|motorway|steps|track|construction|tertiary|rail/i.test(r.k||''))continue;
    let src=r.p;
    // Follow the outer verge of the south service road. Keep the space
    // between the wedding photographer and the engraving clear of traffic.
    if(r.id===33077852){
      const verge=src.slice(2).map(([x,z],i)=>{
        const a=src[i+1],b=src[min(i+3,src.length-1)];
        const t=atan2(b[1]-a[1],b[0]-a[0]);
        return [x-6.23*sin(t),z+6.23*cos(t)];
      });
      road(verge,.71,66,WALK,true);
      road(verge,.98,176,RIDE);
      continue;
    }
    if(r.id===31159412)src=src.slice(2,-1);
    if(r.id===31305886){
      // The bridge centreline stops at the head of the north stairs. Walk
      // those stairs and turn on the landing instead of over the parapet.
      const stairs=roads.find(v=>v.id===759760164)?.p;
      if(stairs?.length){
        const path=[[65.8,-842.04],...[...stairs].reverse(),...src.slice(1),[48.63,-754.85]];
        road(path,.69,96);
        circuits.at(-1).bridge=true;
        continue;
      }
    }
    let len=0;
    for(let i=1;i<src.length;i++)len+=Math.hypot(src[i][0]-src[i-1][0],src[i][1]-src[i-1][1]);
    if(len<29)continue;
    const w=clamp(Number(r.w)||5,1.4,18);
    const shared=withCars.has(r.id),busy=r.id===31159412||r.id===33126280||r.id===33126627;
    if(shared){
      const offset=w*.5+(r.id===31159412?2.21:r.id===33126627?1.72:1.09);
      sidewalk(src,offset,busy?69:116,r.id===31159412?.66:.493,w>7.4,r.id);
    }else{
      // A return semicircle needs room behind the last road point. Turn
      // before the bridge steps and the retaining walls at the two steep
      // Xishan cul-de-sacs. Leave the mapped road and cycle lane untouched.
      let path=src;
      if(r.id===33126275||r.id===33126280||r.id===544369559){
        const j=r.id===544369559?0:src.length-1;
        const [x,z]=src[j],[u,v]=src[j?j-1:1];
        const along=min(.69,4.27/Math.hypot(u-x,v-z));
        path=src.slice();path[j]=[x+along*(u-x),z+along*(v-z)];
      }
      road(path,max(.36,w*.5-.87),busy?34:w<4?91:67,WALK,w>=5.2);
      if(r.id===33126274)circuits.at(-1).underpass=true;
    }
    if(len>94&&w>4.4&&!/footway|path|pedestrian/.test(r.k||'')){
      // Trim the ends before the semicircular turn to stay within the junction.
      const route=src.slice();
      for(const j of [0,route.length-1]){
        const a=route[j],b=route[j?j-1:1];
        const t=min(.71,w*.62/Math.hypot(b[0]-a[0],b[1]-a[1]));
        route[j]=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
      }
      const offset=shared?w*.5-(w>8?.84:.351):max(.94,w*.244);
      road(route,offset,busy?119:181,RIDE);
      if(r.id===33126274)circuits.at(-1).underpass=true;
    }
  }
  // Plazas and lakeside trails are not road centrelines; use the artists' paths.
  for(const p of [
    [[-50,38.4],[-34,38.4],[-14,37],[12,37],[30,38.4],[48,38.4]],
    [[24,41],[23,63],[22,83],[21,102],[20,127]],
    [[-30,42],[-30.6,62],[-31.4,82],[-32.3,103],[-33,129]],
    [[50,108.8],[34,108.1],[20,107.6]],[[-72,105.2],[-44,106.1],[-31,106.7]],
    [[-49.6,47],[-49.6,77]],[[46.8,47],[46.8,75]],
    [[48.2,190],[48.2,234]],[[60,171],[60,238]],
    ...[25.5,30.5].map(z=>[-52,52].map(x=>[-925+.2239*x+.9746*z,-470-.9746*x+.2239*z])),
    [[-320.8,-395.4],[-322.4,-377.6],[-324.3,-358.5],[-325.6,-348.3],[-328.5,-315.5],[-329.4,-286.7],[-326.2,-265.5],[-320.8,-241.4],[-323,-234.7],[-330,-228.7]],
    [[-420,-355],[-422.6,-363.8],[-419.2,-377.4],[-412.8,-390.5],[-402.4,-396],[-389.4,-400.4],[-380,-399],[-366,-400.8],[-359,-405.3],[-344.5,-410],[-330,-407.8],[-320.8,-395.4]]
  ])road(p,.57,49,WALK,true);
  for(let i=0;i<5;i++){
    const r=38.41+i*1.26,loop=[];
    for(const side of [1,-1])for(let k=0;k<=42;k++){
      const a=k*PI/42;
      loop.push([202-side*r*cos(a),276+side*(42.195+r*sin(a))]);
    }
    circuit(loop,RUN,0,0,false,[6,4,3,2,2][i]);
  }

  // Two extra streams carry classmates from the dorm slope towards the
  // lecture halls. Their spacing follows the morning photographs, reduced
  // to preserve a clear path for the player. Luggage fits the SW gate lanes.
  {
    const prev=seed;seed=4919;
    for(const [id,start,end,gap] of [[33126280,0,8,14.7],[1123482445,3,9,18.1]]){
      const source=roads.find(r=>r.id===id)?.p.slice(start,end);
      if(!source?.length)continue;
      road(source,.81,gap,WALK,true);
      circuits.at(-1).classes=true;
    }
    const through=(d,u)=>[-91.21+d*sin(1.349)+u*cos(1.349),159.24-d*cos(1.349)+u*sin(1.349)];
    const path=[through(-6,1.9),through(16,1.9),through(16.8,1.52),through(17,.94),through(16.8,.36),through(16,0),
      through(-6,0),through(-6.71,.38),through(-6.87,.93),through(-6.72,1.52)];
    circuit(path,WALK,14,0,false,3);
    const arrivals=circuits.at(-1);
    for(const [i,g] of arrivals.group.entries()){
      g.agent.luggage=i!==1;g.agent.gear=1;g.agent.freshman=true;
    }
    seed=prev;
  }

  // Add one local walker alongside the long routes, two on otherwise
  // empty paths. Do not reshuffle the original cast or their timing.
  if(B.studentWalks){
    const prev=seed;seed=406071;
    for(const [i,{path,shared,divided}] of B.studentWalks.entries()){
      const span=shared?.76:divided?1.42:1.12;
      const c=circuit(laneLoop(path,span*.5),WALK,0,0,false,shared?1:2);
      if(!c)continue;
      c.pavement={pass:divided?0:span};
      c.group[0].cohort=0;
      if(!shared)c.group[1].cohort=1+i%3;
    }
    seed=prev;
  }

  // The north bank's timber seats are registered by the lake builder.
  // Sample both feet only once, after stair and board heights are final.
  // Keep these choices independent of the seeded routes and gulls.
  const seated=[];
  if(B.lakeSeats){
    const prev=seed;seed=12049;
    for(const [i,seat] of B.lakeSeats.entries()){
      const a=person(WALK,i%2?.374:-.374);
      const {y,yaw}=seat,sn=sin(yaw),cs=cos(yaw);
      // Sit near the front edge so even the shortest shins clear the riser.
      const x=seat.x+.052*sn,z=seat.z+.052*cs;
      a.seat={x,y,z,yaw};a.gear=i%3===1?1:0;a.cohort=i>>1;
      a.feet=[-1,1].map(s=>{
        const u=.093*s*a.size,v=(.482+.016*sin(s+a.phase))*a.size;
        const floor=B.floor(x+u*cs+v*sn,z-u*sn+v*cs);
        return [(floor-y)/a.size+.095,v/a.size];
      });
      seated.push(a);
    }
    seed=prev;
  }

  // Keep front wheel, basket and grips attached to a common turning
  // column. Steering follows the actual curved lane or avoidance path.
  function frontAssembly(frame,a){
    const pivot=a.electric?.424:.386,angle=a.steer;
    return bone(frame,-pivot*sin(angle),0,pivot*(1-cos(angle)),0,angle);
  }
  function scooter(frame,a,level,dist){
    const front=frontAssembly(frame,a);
    const paint=a.bike;
    const tube=(y,z,Y,Z,d,c=paint,x=0,X=x)=>link(spar,frame,x,y,z,X,Y,Z,d,d,c);
    for(const s of [-1,1]){
      const z=.514*s,assembly=s>0?front:frame;
      part(spar,assembly,0,.219,z,level===2?.438:.391,.082,level===2?.438:.391,ink,0,0,PI/2);
      part(spar,assembly,0,.219,z,.339,.085,.339,paint,0,0,PI/2);
      if(level===2)continue;
      part(ring,assembly,0,.219,z,.438,.438,.438,ink);
      part(ring,assembly,0,.219,z,.402,.402,.402,ink);
      part(spar,assembly,0,.219,z,.111,.126,.111,metal,0,0,PI/2);
      part(rounded,assembly,0,.431,z,.123,.086,.342,paint,s*.07);
      for(let j of [-1,1]){
        link(spar,assembly,.062*j,.217,z,.062*j,.41,z-.092*s,.039,.039,ink);
        if(level===0)part(egg,assembly,.044*j,.22+.113*cos(dist/.219),z+.113*sin(dist/.219),.016,.039,.039,light);
      }
    }
    part(rounded,frame,0,.205,0,.281,.161,.604,ink);
    part(rounded,frame,0,.287,.02,.331,.033,.594,metal);
    part(rounded,frame,0,.489,-.315,.229,.415,.31,paint);
    part(rounded,frame,0,.698,-.295,.268,.097,.397,ink);
    tube(.288,.214,.473,.424,.125,ink);
    link(spar,front,0,.464,.41,0,.958,.272,.083,.083,paint);
    part(spar,front,0,.993,.264,.041,.568,.041,ink,0,0,PI/2);
    part(rounded,front,0,.94,.277,.097,.114,.114,ink);
    part(rounded,front,0,.76,.512,.319,.216,.256,paint);
    if(level===2)return;
    part(rounded,front,0,.866,.511,.303,.024,.23,ink);
    part(egg,front,0,.887,.53,.286,.211,.216,lace);
    part(rounded,front,0,.635,.618,.139,.055,.023,lace);
    part(rounded,frame,0,.536,-.51,.13,.053,.055,0xd95343);
    part(rounded,frame,0,.446,-.58,.136,.077,.012,0x5a9b8d);
    for(let s of [-1,1]){
      tube(.208,-.254,.277,-.54,.046,ink,.091*s);
      tube(.31,-.222,.511,-.505,.032,lace,.126*s);
      if(level===0)part(spar,frame,.117*s,.501,-.303,.085,.011,.085,lace,0,0,PI/2);
    }
  }

  // A crank-driven diamond frame. The pedal positions below are also the ankle IK targets.
  function bicycle(frame,a,theta,level,dist) {
    const paint=a.bike,near=level===0,front=frontAssembly(frame,a);
    for(const j of [-1,1]){
      const center=.555*j,assembly=j>0?front:frame;
      part(ring,assembly,0,.336,center,.68,.68,.68,ink);
      if(level===2)continue;
      part(ring,assembly,0,.336,center,.621,.621,.621,light);
      part(spar,assembly,0,.336,center,.073,.119,.073,metal,0,0,PI/2);
      if(near){
        for(let k=0;k<6;k++)part(spar,assembly,0,.336,center,.007,.61,.007,light,PI*k/6+dist/.336);
        part(spar,assembly,0,.336+.25*cos(dist/.336),center+.25*sin(dist/.336),.021,.055,.021,0xfdb947,dist/.336);
      }
    }
    const tube=(y,z,Y,Z,d,c=paint,x=0,X=x)=>link(spar,frame,x,y,z,X,Y,Z,d,d,c);
    tube(.34,-.555,.31,-.03,.034);
    tube(.34,-.555,.772,-.188,.029);
    tube(.31,-.03,.859,-.238,.036);
    tube(.31,-.03,.64,.391,.056);
    tube(.75,-.186,.739,.35,.041);
    link(spar,front,0,.60,.406,0,.984,.311,.034,.034,ink);
    link(spar,front,0,.98,.311,0,1.04,.463,.036,.036,ink);
    part(rounded,frame,0,.848,-.212,.176,.079,.255,ink,.046);
    part(spar,front,0,1.04,.464,.025,.526,.025,metal,0,0,PI/2);
    for(const s of [-1,1]){
      link(spar,front,0,.683,.386,.046*s,.336,.555,.029,.029,paint);
      part(spar,front,.207*s,1.04,.454,.038,.136,.038,ink,0,.18*s,PI/2);
      if(level===2)continue;
      const y=.312+.160*s*cos(theta),z=-.03+.160*s*sin(theta);
      tube(.312,-.03,y,z,.023,metal,.09*s,.09*s);
      part(rounded,frame,.126*s,y,z,.117,.028,.084,ink,.065+.117*s*sin(theta));
    }
    if(level!==2){
      part(spar,frame,.069,.312,-.03,.191,.026,.191,ink,0,0,PI/2);
      part(spar,frame,.084,.312,-.03,.112,.026,.112,metal,0,0,PI/2);
      tube(.397,-.03,.379,-.555,.012,ink,.062);
      tube(.228,-.03,.299,-.555,.012,ink,.062);
      part(rounded,front,0,.81,.393,.081,.053,.082,0xffe8a7,.21);
      part(rounded,frame,0,.847,-.25,.066,.043,.055,0xe34738);
      if(a.style===1||a.style===4){
        part(rounded,front,0,.788,.564,.32,.16,.238,0x405767,-.05);
        part(rounded,front,0,.868,.571,.338,.02,.245,0x1e3237);
        for(let j=-1;j<=1;j++)part(rounded,front,j*.074,.88,.566,.061,.055,.173,j===0?a.accent:a.bag);
      }
    }
  }

  // A two-link planar solver. Positive bend moves the knee forward;
  // negative bend folds an elbow behind the hand. Avoids floating feet.
  function hinge(y,z,p,q,first,second,bend) {
    const v=p-y,w=q-z,d2=max(.0001,v*v+w*w);
    const u=(d2+first*first-second*second)/(2*d2),b=bend*sqrt(max(0,first*first/d2-u*u));
    return [y+v*u+w*b,z+w*u-v*b];
  }
  function face(parent,a,level,clock,season,ride,run,phase) {
    // A positive offset is the companion standing on the right. Look
    // back across the pair, taking turns instead of staring at the player.
    const chat=a.pair?smooth(.4+.65*sin(clock*.93+a.phase)):0;
    const up=ride?(a.electric?-.18:-.25):run?-.113:(a.gear===2?.116:-.009)+.023*sin(phase);
    const nod=chat*.048*sin(4.53*clock+a.phase);
    const yaw=sin(clock*.71+a.phase)*(ride||run?.054:a.pair?.083:.16)
      -a.pair*(.25+chat*1.18)*(1-min(1,abs(a.look)))+a.look+(ride?.59*a.steer:0);
    // A 24 cm face and a narrower jaw. Hair, helmets, glasses and the
    // origin of a winter breath must turn and scale with the same skull.
    const head=bone(parent,0,.705,.023,up+nod,yaw,.021*sin(phase));
    const round=a.style===0||a.style===4;
    head.scale(scale.set(round?1.026:.948+.023*(a.style%3),round?.958:.985,1));
    const skin=a.skin,hair=a.hair,cap=a.cap||season===3&&(a.style===0||a.style===3);
    const shape=level===0?crown:egg;
    part(cheeks,head,0,0,0,.187,.238,.205,skin);
    const lid=season===3&&!ride?(a.style===0?a.bag:a.parka):ride?a.bike:(a.style&1?a.coat:a.bag);
    // Keep short hair inside every cap, including the shallow summer
    // crown. The separate ponytail or side locks start below the rim.
    if(cap){
      part(shape,head,0,.037,-.018,.198,.163,.191,hair,-.087);
      part(egg,head,0,-.021,-.064,.179,a.pony?.193:.155,.095,hair);
    }else{
      part(shape,head,0,.071,-.024,.213,.178,.222,hair,-.195);
      part(egg,head,0,.009,-.073,.189,a.pony?.241:.171,.108,hair,-.084);
    }
    if(cap){
      part(shape,head,0,.088,-.009,ride?.224:.215,ride?.186:season===3?.177:.14,ride?.256:.236,lid);
      if(ride){
        if(level===0){
          part(rounded,head,0,.066,-.132,.074,.017,.012,lace,-.16);
          part(rounded,head,0,.065,-.139,.038,.011,.008,0xfd6641,-.16);
        }
        part(rounded,head,0,.169,.002,.027,.021,.13,lace,-.14);
        if(level===0)for(const s of [-1,1]){
          // Recessed vents flank the reflective strip. The lip follows
          // the shell around the temple and leaves the brow visible.
          part(egg,head,.041*s,.145,.064,.022,.024,.112,ink,.54,.18*s);
          link(rounded,head,0,.051,.118,.068*s,.052,.092,.009,.013,ink,.004);
          link(rounded,head,.068*s,.052,.092,.096*s,.052,.036,.009,.013,ink,.005);
          link(rounded,head,.01*s,.099,.119,.053*s,.113,.098,.01,.008,lace,.002);
          link(spar,head,.098*s,.046,.031,.086*s,-.049,.036,.007,.01,ink);
          link(spar,head,.086*s,-.049,.036,.049*s,-.094,.048,.007,.01,ink,.002);
          link(spar,head,.049*s,-.094,.048,.023*s,-.108,.055,.008,.01,ink,.002);
          link(spar,head,.023*s,-.108,.055,0,-.11,.057,.008,.01,ink,.001);
        }
      }else if(season===3){
        part(egg,head,0,.061,-.006,.238,.087,.273,lid);
        part(egg,head,0,.046,-.006,.235,.043,.269,lid);
        if(level===0){
          part(egg,head,0,.044,-.006,.237,.014,.271,a.accent);
          part(rounded,head,.049,.057,.107,.028,.021,.007,0xcfa776,-.04,.42);
          part(rounded,head,.05,.057,.111,.014,.006,.004,0x725340,-.04,.42);
        }
        if(a.pony&&a.style===0)part(egg,head,0,.186,-.025,.045,.045,.046,a.accent);
      }else{
        part(rounded,head,.001,.048,.115,.171,.014,.127,lid,.149);
        if(level===0)part(egg,head,0,.087,.104,.026,.032,.009,lace,.14);
      }
    }else{
      // Sweep the fringe towards the temples rather than across the eyes.
      // The part, height and overhang vary without consuming scene randomness.
      const sign=a.style%2?1:-1,lift=(a.style%3)*.005;
      part(shape,head,-.037*sign,.081+lift,.058,.138,.079,.085,hair,-.17,-.29*sign,.449*sign);
      part(shape,head,.057*sign,.077,.051,.086,.078,.088,hair,.038,.389*sign,-.56*sign);
      if(level===0){
        for(const s of [-1,1]){
          part(egg,head,.084*s,.046,.019,.04,.094,.095,hair,.034,.184*s,.056*s);
        }
        if(a.style===2||a.style===5){
          // A low scalloped fringe with a tapered opening at the temple.
          for(let j=-2;j<=2;j++)
            part(egg,head,sign*j*.029,.067+lift*.36-.004*abs(j),.085-.005*j*j,
              .053,.072-.007*abs(j),.047,hair,-.14,.16*j*sign,.31*sign);
        }else{
          part(egg,head,-.026*sign,.068+lift,.083,.094,.035,.037,hair,-.214,-.315*sign,.381*sign);
          part(egg,head,.063*sign,.062,.062,.052,.081,.06,hair,.116,.32*sign,-.43*sign);
        }
        part(egg,head,-.049*sign,.091+lift,.095,.047,.006,.005,a.sheen,-.28,-.21*sign,.391*sign);
        if(a.pony&&a.style===4){
          for(let j=0;j<2;j++)part(rounded,head,.078,.062+j*.012,.064,.041,.006,.009,j?lace:a.accent,0,.83,-.32);
        }
      }
    }
    if(a.pony){
      if(a.style===0||a.style===2){
        for(const s of [-1,1])part(egg,head,.078*s,cap?-.055:-.041,-.045,.067,cap?.196:.231,.162,hair,.083);
      }else if(a.style===4&&!cap)part(egg,head,0,.136,-.081,.104,.094,.105,hair);
      else {
        part(egg,head,0,.024,-.132,.075,.087,.092,a.accent);
        part(egg,head,.023*sin(phase),-.076,-.159,.087,.217,.082,hair,.289+.148*cos(phase*2),0,.182*sin(phase));
      }
    }
    if(level!==0){
      for(const s of [-1,1])part(egg,head,s*.035,-.004,.093,.023,.014,.008,hair,0,.42*s);
      return;
    }
    // Brows, lids and the smile follow the same greeting. Vary the
    // blink period without consuming the seeded route generator.
    const beat=(clock+a.phase)%(3.32+.19*a.style);
    const blink=smooth(1-abs(beat-.095)/.095);
    const smile=max(a.wave||0,chat*.78),wide=round?.038:.036;
    const gaze=.004*clamp(yaw,-.6,.6),lift=smile*.004;
    const eyeH=(a.style===1?.017:a.style===3?.015:.021)*(1-.82*blink);
    const frame=a.style%2?ink:0x724832;
    if(winterEye&&!ride)exhale(head,a,clock,run);
    for(const s of [-1,1]){
      part(egg,head,s*.089,-.009,-.001,.032,.052,.034,skin);
      part(egg,head,s*.096,-.008,.011,.012,.029,.012,a.skin===skins[4]?0x8f5346:0xd88e72);
      const x=s*wide+gaze,y=-.006+lift,tilt=.46*s,z=.092+.46*(.037-abs(x));
      part(egg,head,s*.038,.023+lift,.092,.036,.0058,.007,hair,0,tilt,-.094*s);
      part(egg,head,x,y,z,.03,eyeH,.01,0x281e27,0,tilt,.108*s);
      if(blink<.64){
        part(egg,head,x,y-.18*eyeH,z+.0039,.018,eyeH*.56,.004,irises[a.style],0,tilt);
        part(egg,head,x-.0035,y+.19*eyeH,z+.005+.0017*s,.005,.005,.0026,0xfff9e8,0,tilt);
        if(a.pony)part(egg,head,x+s*.012,y+.32*eyeH,z-.004,.015,.004,.005,hair,0,tilt,.49*s);
      }
      if(a.eyeglass){
        part(glasses,head,s*.038,-.005,.103,.064,.048,.06,frame,0,.19*s);
        link(rounded,head,s*.068,.001,.098,s*.094,.012,.004,.005,.005,frame,.001);
        part(egg,head,s*.068,.001,.098,.008,.007,.007,0xe1bc7a);
      }
      link(spar,head,0,-.058,.0989,.012*s,-.057,.0973,.004,.004,0x903d42,.001);
      link(spar,head,.012*s,-.057,.0973,.022*s,-.053+lift,.095+.15*lift,.0035,.003,0x903d42,.002);
    }
    if(chat>.03)part(egg,head,0,-.059,.0965,.022,.003+chat*.008*(1+sin(clock*11+a.phase)),.005,0x7f3f3a);
    if(a.eyeglass)part(rounded,head,0,.002,.108,.022,.004,.008,frame);
  }
  function parkaHem(a){
    return a.role===WALK&&!a.seat?(a.style%2?.026:a.style===4?.067:.094):0;
  }
  function outfit(body,a,level,season,phase,ride,run){
    const winter=season===3,lightWear=run||season===1;
    const coat=winter?a.parka:lightWear&&!run&&a.style===5?0xede9e1:a.coat,bag=a.bag,trim=a.accent;
    const wide=(a.pony?.338:.378)+(winter&&!run?.053:0);
    const hem=winter?parkaHem(a):0;
    const insulated=winter&&!run&&a.style!==1&&a.style!==4&&level===0;
    part(insulated?quilt:shell,body,0,.257-hem/2,0,wide,.556+hem,lightWear?.22:winter?.289:.249,coat);
    if(level===2){
      // Spend the single tapered piece on the jawline at a distance.
      // The neck and crown can share the template used by the limbs.
      part(spar,body,0,.549,.012,.102,.183,.102,a.skin);
      part(joint,body,0,.7,.027,.18,.218,.199,a.skin);
      part(spar,body,0,.794,.007,.185,ride?.157:.122,.206,ride?a.bike:winter&&a.style===0?bag:a.hair);
      if(a.gear===1)part(rounded,body,0,.22,-.168,.268,.393,.139,bag);
      return;
    }
    part(joint,body,0,.565,.021,.099,.215,.104,a.skin);
    if(winter&&!run){
      const scarf=a.style===0||a.style===5;
      // A folded anorak hood or a loose woollen scarf. The longer end
      // sways slightly as the shoulders twist, staying clear of the face.
      if(!scarf)part(egg,body,0,.458,-.112,.363,.194,.219,coat,.257);
      part(joint,body,0,.5,.008,.317,.135,.3,scarf?trim:coat);
      if(scarf){
        const swing=.124+.047*sin(phase-.6);
        part(rounded,body,.045,.367,.153,.097,.271,.024,trim,-.078,0,swing);
        part(rounded,body,-.038,.418,.154,.092,.175,.031,trim,-.044,0,-.155);
        if(level===0){
          for(const y of [.255,.277])part(rounded,body,.045+(.367-y)*swing,y,.174,.097,.011,.009,bag,0,0,swing);
          for(let j=-2;j<=2;j++)part(spar,body,.045+.14*swing+j*.017,.22+j*.017*swing,.168,.009,.035,.01,trim,-.14,0,swing);
        }
      }else if(level===0){
        part(joint,body,0,.536,.007,.309,.038,.293,bag);
        for(const s of [-1,1]){
          link(spar,body,.057*s,.488,.13,.071*s,.35,.147,.007,.007,trim);
          part(spar,body,.071*s,.352,.148,.014,.029,.014,metal);
        }
      }
    }else{
      part(joint,body,0,.529,.008,.171,.043,.16,run?trim:coat);
      if(!run&&season!==1&&a.style!==4){
        part(egg,body,0,.456,-.107,.281,.182,.188,coat,.181);
        if(level===0)for(let s of [-1,1])part(spar,body,.035*s,.439,.118,.009,.111,.009,lace,.066,0,.042*s);
      }
    }
    if(run){
      part(rounded,body,0,.34,.094,wide*.688,.035,.037,trim);
      part(rounded,body,0,.273,-.106,.171,.13,.03,lace);
      for(let i=-1;i<=1;i++)part(rounded,body,i*.04,.272,-.125,.018,.071,.008,0x2365a8);
    }else if(a.style===1||winter){
      part(rounded,body,0,.211-hem*.5,winter?.14:.115,.014,.451+hem,.035,bag);
      if(level===0&&winter){
        part(rounded,body,.006,.435,.155,.017,.045,.011,metal,0,0,.261);
        for(const s of [-1,1]){
          link(rounded,body,.158*s,.041-hem*.47,.094,.096*s,.161-hem*.47,.135,.024,.021,bag);
          link(rounded,body,.152*s,.036-hem*.47,.099,.091*s,.156-hem*.47,.141,.016,.014,coat);
        }
      }else if(level===0)for(const s of [-1,1])part(rounded,body,.107*s,.117,.091,.019,.129,.015,bag,.01,.59*s,-.456*s);
    }else if(a.style===4){
      for(let i=0;i<3;i++)part(rounded,body,0,.311-i*.037,.094-i*.005,wide*(.68-i*.04),.019,.032,i===1?bag:trim);
    }else{
      part(rounded,body,.074,.359,lightWear?.101:.114,.053,.045,.013,trim,.05,.305);
    }
    if(a.gear===1){
      part(rounded,body,0,.208,-.176,.291,.397,.168,bag,-.056);
      part(rounded,body,0,.144,-.264,.24,.158,.061,bag,-.061);
      part(rounded,body,0,.247,-.262,.237,.015,.028,trim,-.067);
      part(rounded,body,0,.315,-.257,.077,.052,.028,trim,-.067);
      if(level===0&&winter){
        part(rounded,body,0,.242,-.27,.211,.009,.016,ink);
        part(rounded,body,-.078,.227,-.28,.014,.042,.011,metal,0,0,.201);
        part(rounded,body,0,.314,-.273,.049,.016,.009,bag);
        part(spar,body,0,.137,-.302,.015,.157,.015,trim,0,0,PI/2);
      }
      for(const s of [-1,1]){
        const front=winter?.123:lightWear?.099:.106,x=.123*s;
        link(rounded,body,x,.403,-.148,x,.512,-front*.705,.044,.033,bag,.024);
        link(rounded,body,x,.512,-front*.705,x,.517,front*.542,.044,.034,bag,.027);
        link(rounded,body,x,.517,front*.542,x,.445,front,.044,.031,bag,.021);
        link(rounded,body,x,.445,front,s*.135,.22,front*.946,.044,.022,bag,.018);
        link(rounded,body,s*.135,.22,front*.946,s*.155,.143,-.134,.024,.026,bag);
        if(level===0)part(rounded,body,s*.13,.282,front+.006,.047,.047,.019,metal);
      }
      if(level===0&&a.style>3){
        part(spar,body,.151,.175,-.158,.067,.22,.063,trim);
        part(spar,body,.151,.299,-.158,.041,.036,.041,bag);
      }
    }else if(a.gear===3){
      if(winter){
        link(rounded,body,-.131,.465,.111,0,.301,.161,.038,.022,bag,.014);
        link(rounded,body,0,.301,.161,.17,.081,.117,.038,.022,bag,.014);
      }else link(rounded,body,-.131,.465,.109,.17,.081,.122,.038,.022,bag);
      link(rounded,body,-.131,.462,-.11,.17,.086,-.117,.038,.022,bag);
      part(rounded,body,.175,.06,-.029,.118,.27,.273,bag,.094*sin(phase));
      part(rounded,body,.236,.106,-.029,.019,.107,.28,trim,.094*sin(phase));
    }
  }

  // The RUN loops follow the raised lane panels in sports.js. Support the
  // soles on the 23 mm rubber surface, ignoring the thin painted markers.
  const laneTop=.023;
  // The lower two rings of the bevelled outsole. A single grade at the
  // hips misses the convex joints of Rainbow Bridge and sloping kerbs.
  const outline=rounded.geometry.attributes.position;
  const soleWidth=.113;
  const sole=Array.from({length:16},(_,i)=>[outline.getX(i)*soleWidth,outline.getY(i)*.035-.077,outline.getZ(i)*.243+.055]);
  function plantShoe(frame,x,ay,z,angle,lift){
    const m=frame.elements,size=m[5],c=cos(angle),s=sin(angle);
    const X=m[12]+x*m[0]+z*m[8],Z=m[14]+x*m[2]+z*m[10];
    let rise=-.065;
    for(let i=0;i<sole.length;i++){
      const v=sole[i],d=v[1]*s+v[2]*c;
      const h=floorAt(X+m[0]*v[0]+m[8]*d,Z+m[2]*v[0]+m[10]*d,m[13]);
      rise=max(rise,h+.003-m[13]-size*(ay-lift+v[1]*c-v[2]*s));
    }
    return min(rise,.073)/size;
  }

  function legs(frame,a,level,season,s,hipY,hipZ,ankleY,ankleZ,toe,run,ride,sway=0){
    const short=(run&&season!==3)||(season===1&&a.style===4),x=s*(a.electric?.106:ride?.126:.093);
    const shift=sway*(ride?.36:.68);
    if(!ride)hipY+=s*shift*.32;
    // Pedal and bench targets are fixed in the world. Lengthen the
    // standing stride above the planted shoe without moving either foot.
    const [ky,kz]=hinge(hipY,hipZ,ankleY,ankleZ,ride?.364:.39,ride?.361:.383,1);
    const shape=level===2?spar:joint,shirt=short?a.skin:a.leg;
    if(level===0){
      limb(frame,x,ankleY,ankleZ,x*.909+shift*.32,ky,kz,x*.837+shift,hipY,hipZ);
      trouser(frame,a,short,run,ride,season===3?parkaHem(a):0);
    }else link(shape,frame,x,ankleY,ankleZ,x,ky,kz,short?.096:.123,short?.103:.132,shirt,.074);
    if(level!==0&&(!short||level===2)){
      // The trouser leg emerges at the coat hem. Keeping its upper end
      // tucked behind the flap avoids a triangular break at toe-off.
      const covered=season===3?parkaHem(a):0;
      const end=covered?.043+covered:.029;
      link(shape,frame,x,ky,kz,x*.837+shift,hipY-end,hipZ,covered?.139:.152,covered?.146:.163,a.leg,.061);
    }
    if(level===2){
      part(spar,frame,x,ankleY-.045,ankleZ+.055,.106,.231,.098,a.shoe,PI/2+toe);
      return;
    }
    if(level===1&&short){
      const u=run?.364:.245,y=ky+(hipY-ky)*u,z=kz+(hipZ-kz)*u;
      link(joint,frame,x,ky,kz,x,y,z,.105,.114,a.skin,.055);
      link(joint,frame,x,y,z,x*.837+shift,hipY-.031,hipZ,.159,.166,a.leg,.057);
      link(joint,frame,x,ankleY,ankleZ,x,ankleY*.752+ky*.248,ankleZ*.752+kz*.248,.09,.097,lace,.025);
    }
    const foot=bone(frame,x,ankleY,ankleZ,toe);
    // A low toe box merges into a raised instep. The outsole and pedal
    // reference point remain the same on bicycles and electric scooters.
    if(level===1)part(rounded,foot,0,-.042,.055,.108,.06,.24,a.shoe,.075);
    part(rounded,foot,0,-.077,.055,soleWidth,.035,.243,run?a.accent:lace);
    if(level===0){
      sneaker(foot,a);
      for(const u of [-1,1])link(spar,foot,.023*u,.011,.069,-.023*u,-.014,.098,.008,.008,lace);
      part(rounded,foot,0,-.02,-.058,.061,.036,.013,a.accent);
    }
  }

  function sunshade(body,a,level){
    const folded=1-a.spread,h=1.336+.114*folded;
    const frame=bone(body,.248,h,.157,-.06,.125,-.014);
    // The canopy and its ribs share a pivot. Keep the shaft attached to
    // the hand and lift the tip slightly as the fabric draws inward.
    if(folded>0)frame.scale(scale.set(1-.82*folded,1+1.32*folded,1-.82*folded));
    part(parasol,frame,0,0,0,1.108,1.108,1.108,umbrellas[a.style]);
    link(spar,body,.252,.285,.155,.248,h,.157,.014,.014,metal);
    if(level===2)return;
    part(spar,frame,0,.018,0,.031,.055,.031,ink);
    part(spar,body,.252,.298,.155,.031,.137,.031,a.bag);
    if(level!==0)return;
    for(let i=0;i<8;i++){
      const x=.554*sin(TAU*i/8),z=.554*cos(TAU*i/8);
      link(spar,frame,0,-.019,0,x*.48,-.062,z*.48,.006,.006,metal);
      link(spar,frame,x*.48,-.062,z*.48,x*.827,-.169,z*.827,.006,.006,metal);
      link(spar,frame,x*.827,-.169,z*.827,x,-.248,z,.006,.006,metal);
      link(spar,frame,0,-.229,0,x*.53,-.079,z*.53,.006,.006,metal);
      part(egg,frame,x,-.25,z,.014,.024,.014,ink);
    }
  }
  const suitcaseGrip=new T.Vector3();
  function suitcase(ground,a,level,slope){
    const color=[0x613e37,0x6196af,0xb99a89,0x305477,0x66947d,0xc4cad1][a.style];
    const bag=bone(ground,.357,.072-.526*slope,-.521,.377,0,0);
    part(rounded,bag,0,.221,0,.325,.428,.218,color);
    part(rounded,bag,0,.221,.011,.329,.411,.025,a.bag);
    for(const side of [-1,1]){
      part(spar,bag,side*.066,.605,.008,.015,.369,.015,metal);
      if(level===2)continue;
      part(spar,bag,side*.109,-.006,.075,.052,.046,.052,ink,0,0,PI/2);
      if(level===0){
        for(const j of [.037,.094])part(rounded,bag,j*side,.214,-.109,.019,.317,.021,color);
        part(rounded,bag,side*.153,.219,-.048,.025,.325,.014,color);
      }
    }
    part(rounded,bag,0,.788,.008,.172,.027,.042,ink);
    suitcaseGrip.set(0,.788,.008).applyMatrix4(bag);
    if(level===0){
      part(rounded,bag,.081,.329,-.128,.064,.097,.008,lace,0,0,.127);
      part(rounded,bag,.081,.352,-.134,.063,.022,.005,0xf4b83f,0,0,.127);
    }
  }
  function arms(body,a,level,season,s,phase,angle,hipY,hipZ,run,ride,sway){
    const summer=season===1||(run&&season!==3),books=a.gear===2&&s===1;
    const winter=season===3&&!run,coat=winter?a.parka:summer&&!run&&a.style===5?0xede9e1:a.coat;
    const shape=level===2?spar:joint;
    const side=s*((a.pony?.149:.168)+(winter?.021:0));
    let elbow=s*((a.pony?.19:.203)+(winter?.024:0)),palm=s*(books?.197:ride?.216:run?.179:a.pony?.209:.226);
    const shoulderY=.447,shoulderZ=.004;
    let ey,ez,hy,hz;
    if(ride){
      // Solve the elbows after the fork turns and the torso sways.
      const pivot=a.electric?.424:.386,x=s*(a.electric?.216:.207);
      const z=(a.electric?.264:.454)-pivot,cs=cos(a.steer),sn=sin(a.steer);
      const dx=x*cs+z*sn-sway,dy=(a.electric?.993:1.04)-hipY,dz=pivot+z*cs-x*sn-hipZ;
      const y=dy*cos(angle)+dz*sin(angle),roll=.925*sway;
      palm=dx*cos(roll)+y*sin(roll);
      hy=y*cos(roll)-dx*sin(roll);hz=dz*cos(angle)-dy*sin(angle);
      [ey,ez]=hinge(shoulderY,shoulderZ,hy,hz,.292,.274,-1);
    }else{
      const swing=books?.106+.034*cos(phase):run?.219+s*.756*cos(phase-.374):.133+s*.363*cos(phase-.266);
      const fore=books?-1.291:swing-(run?1.42:.307)+s*(run?.127:.059)*sin(phase-.32);
      ey=shoulderY-.28*cos(swing);ez=shoulderZ-.28*sin(swing);
      hy=ey-.262*cos(fore);hz=ez-.262*sin(fore);
    }
    // Keep the working hand free for the bell response, a suitcase or
    // a book. Only the relaxed walking poses use the parka pockets.
    const free=winter&&!ride&&!a.freshman&&!a.luggage&&!a.umbrella&&!books;
    const drink=free&&s===1&&a.style===1&&!a.seat;
    const pocket=free&&!a.seat&&(a.style===4||s===-1&&(a.style===1||a.style===2));
    if(a.seat){
      elbow=s*.213;palm=s*.103;ey=.173;ez=.106;hy=.121;hz=.294+.013*s;
      if(a.style%2===0&&s*a.pair<0){
        palm=s*.258;hy=-.014;hz=-.094;ez=-.074;
      }
    }else if(s===1&&a.umbrella){
      elbow=.267;palm=.25;ey=.181;ez=.018;hy=.347;hz=.153;
      sunshade(body,a,level);
    }else if(s===1&&a.luggage){
      // Keep the hand on the telescopic handle through the full sway
      // of a stride and over sloping pavement at the entrance.
      suitcaseGrip.applyMatrix4(child.copy(body).invert());
      elbow=.287;palm=suitcaseGrip.x;hy=suitcaseGrip.y;hz=suitcaseGrip.z;
      [ey,ez]=hinge(shoulderY,shoulderZ,hy,hz,.265,.257,-1);
    }else if(drink){
      elbow=.231;palm=.197;ey=.195;ez=.037;hy=.298+.011*cos(phase);hz=.266;
    }else if(pocket){
      elbow=.261*s;palm=.135*s;ey=.2;ez=-.032;hy=.107-.47*parkaHem(a);hz=.111;
    }
    if(a.wave&&s===-1){
      // Fold the elbow forward on the way out of a pocket. The wave
      // then describes an arc, keeping the forearm at a steady length.
      const w=a.wave,lift=sin(PI*w),angle=.22-.446*sin(a.gesture);
      const y=.458+.012*cos(a.gesture*.5);
      hy+=(y+.237*cos(angle)-hy)*w;hz+=(.182-hz)*w+.143*lift;
      ey+=(y-ey)*w;ez+=(.123-ez)*w;
      elbow+=(-.37-elbow)*w-.079*lift;palm+=(-.37-.237*sin(angle)-palm)*w-.06*lift;
    }
    const grasp=ride||books||drink||s===1&&(a.luggage||a.umbrella),handColor=season===3?a.bag:a.skin;
    // As the hand comes out to wave, reveal the glove past the pocket.
    const wave=s<0?a.wave:0,reveal=pocket?smooth(wave*6):1;
    if(level===0){
      limb(body,palm,hy,hz,elbow,ey,ez,side,shoulderY,shoulderZ);
      sleeve(a,coat,summer,winter,run,handColor,wave,grasp?0:reveal);
    }else{
      link(shape,body,palm,hy,hz,elbow,ey,ez,summer?.084:winter?.131:.109,summer?.089:winter?.138:.116,summer?a.skin:coat,.044);
      if(!summer||level===2)link(shape,body,elbow,ey,ez,side,shoulderY,shoulderZ,winter?.165:.138,winter?.171:.143,coat,.069);
      if(level===2)return;
      if(summer){
        const u=run?.52:.323,x=elbow+(side-elbow)*u,y=ey+(shoulderY-ey)*u,z=ez+(shoulderZ-ez)*u;
        link(joint,body,elbow,ey,ez,x,y,z,.088,.094,a.skin,.046);
        link(joint,body,x,y,z,side,shoulderY,shoulderZ,.131,.137,coat,.079);
      }
    }
    if(level===0)grip.set(palm,hy,hz);
    if(pocket&&reveal<.94&&level===0){
      const k=1-reveal;
      part(egg,body,.119*s,hy+.014,.129,.034*k,.047*k,.029*k,a.bag,-.21,0,.49*s);
    }
    if(reveal<.01)return;
    if(level!==0||grasp)part(egg,body,palm,grasp?hy:hy+(hy-ey)*.138,grasp?hz:hz+(hz-ez)*.138,
      (grasp?.077:.059)*reveal,(grasp?.105:.152)*reveal,.076*reveal,handColor,atan2(hz-ez,hy-ey));
    if(level===0&&!grasp){
      part(egg,body,palm-.023*s,hy+(hy-ey)*.187,hz+(hz-ez)*.187+.018,.024*reveal,.057*reveal,.027*reveal,handColor,atan2(hz-ez,hy-ey));
    }
    if(drink){
      const x=palm-.055,y=hy+.032,z=hz+.022;
      part(spar,body,x,y,z,.085,.14,.085,lace);
      part(spar,body,x,y+.077,z,.097,.018,.097,ink);
      if(level===0){
        part(spar,body,x,y-.008,z,.089,.06,.089,0xb1784e);
        part(spar,body,x,y+.091,z,.082,.012,.082,a.bag);
        part(egg,body,x+.033,y+.005,z+.028,.045,.042,.036,a.bag);
      }
    }else if(books){
      part(rounded,body,.157,.217,.127,.056,.207,.26,a.bag,-.092,0,.124);
      part(rounded,body,.169,.222,.133,.023,.205,.255,lace,-.092,0,.124);
      part(rounded,body,.19,.219,.134,.019,.21,.264,a.accent,-.092,0,.124);
    }
  }

  // Friends watching the lake sit *on* the board, with knees flexed
  // to reach the next tier. Reuse the same clothes, hair and pose batches
  // as the pedestrians; there is no separate material or traffic agent.
  function watchLake(a,level,clock,season){
    at=0;
    const {x,y,z,yaw}=a.seat,phase=clock*1.71+a.phase;
    const frame=bone(null,x,y,z,0,yaw,0,a.size);
    const lean=.095+.059*sin(phase*.31),hip=.073;
    const body=bone(frame,0,hip,0,lean,-a.pair*.17,.017*cos(phase*.63));
    part(shade,frame,0,.006,-.037,.545,1,.338,null);
    part(egg,body,0,.005,-.001,.309,.155,.19,a.leg);
    outfit(body,a,level,season,phase,false,false);
    face(body,a,level,clock,season,false,false,phase);
    for(const s of [-1,1]){
      arms(body,a,level,season,s,phase,lean,hip,0,false,false,0);
      const [ay,az]=a.feet[s>0?1:0];
      if(level===0)part(shade,frame,.093*s,ay-.089,az+.052,.19,1,.288,null);
      legs(frame,a,level,season,s,hip,0,ay,az,0,false,false);
    }
  }

  function avatar(a,x,y,z,yaw,slope,level,clock,speed,season,cast=0) {
    at=0;
    const ride=a.role===RIDE,run=a.role===RUN;
    // Keep the standing average at 1.67 m after raising the hips by
    // 37 mm for walkers and 42 mm for runners. Riders retain their
    // original scale so the hands and feet still match the bicycle.
    const sz=ride?a.size:a.size*1.67/(run?1.712:1.707);
    const dist=(a.travel??speed*clock)/sz,step=dist/(ride?5.13:run?1.89:1.116)+a.cycle;
    const phase=TAU*(step%1),bounce=cos(2*phase-(run?1.981:.87));
    const hipY=ride?(a.electric?.798:.902+.008*bounce):run?.857-.043*bounce:.832-.024*bounce;
    const hipZ=ride?(a.electric?-.28:-.215):0,angle=ride?(a.electric?.213:.344+.014*bounce):run?.176+.03*bounce:.05+.023*bounce;
    // A runner transfers weight earlier in the shorter support phase.
    const sway=ride?(a.electric?.003*sin(clock*1.4):.012*sin(phase)):run?.018*sin(phase+.47):.028*sin(phase-.36);
    const ground=bone(null,x,y+.012,z,0,yaw,0,sz);
    if(ride){
      const dt=clock-a.lastSeen,follow=dt>0&&dt<.233;
      const delta=yaw-a.heading,rate=follow?atan2(sin(delta),cos(delta))/dt:0;
      const desired=clamp(atan2(rate*(a.electric?1.028:1.11),speed),-.373,.373);
      const lean=clamp(-rate*speed*.032,-.135,.135);
      a.steer=follow?a.steer+(desired-a.steer)*(1-Math.exp(-dt*12)):0;
      a.bank=follow?a.bank+(lean-a.bank)*(1-Math.exp(-dt*8)):0;
      a.lastSeen=clock;a.heading=yaw;
    }
    const frame=ride?bone(ground,0,0,0,-slope,0,a.bank):ground;
    const shadow=cast>0?bone(ground,0,.007,0,-slope):null;
    if(a.luggage)suitcase(ground,a,level,slope);
    if(level!==2)part(shade,ground,0,.024,0,ride?.73:.825,1,ride?2.27:.981,null,-slope);
    if(ride){
      if(a.electric)scooter(frame,a,level,dist);
      else bicycle(frame,a,phase,level,dist);
    }
    const body=bone(frame,sway,hipY,hipZ,angle,ride?0:(run?.159:.102)*cos(phase-.3),sway*.925);
    part(level===2?spar:joint,body,0,-.017,0,.306,.139,.18,a.leg);
    outfit(body,a,level,season,phase,ride,run);
    if(level!==2)face(body,a,level,clock,season,ride,run,phase);
    if(shadow){
      castSun(shadow,run);
      penumbra(shadow,body,0,.024,0,0,.467,0,.533,.89*cast);
      penumbra(shadow,body,0,.616,.016,0,.779,.022,.27,.878*cast);
      if(a.umbrella)penumbra(shadow,body,.25,1.213,.158,.25,1.213,.158,1.321*(.18+.82*a.spread),.831*cast);
    }
    for(const s of [-1,1]){
      arms(body,a,level,season,s,phase,angle,hipY,hipZ,run,ride,sway);
      let ay,az,toe;
      const t=(step+(s<0?.5:0))%1;
      if(ride){
        toe=a.electric?0:.065+.117*s*sin(phase);
        az=a.electric?.07:-.03+.16*s*sin(phase)-.055*cos(toe)+.1085*sin(toe);
        ay=a.electric?.398:.312+.16*s*cos(phase)+.1085*cos(toe)+.055*sin(toe);
      }else{
        let lift;
        if(run){
          const f=t/.336,u=clamp((t-.336)/.664);
          // Match pavement speed at both ends of the swing. The cubic
          // term has unit slope on takeoff and again on heel strike.
          az=t<.336?.217-.635*f:-.418+.635*smooth(u)-1.89*.664*u*(1-u)*(1-2*u);
          lift=.252*sin(PI*u)*(1.5-.975*u);
          toe=t<.336?-.061+.55*smooth((f-.56)/.44):.489-.55*smooth(u)+.59*sin(TAU*u);
        }else{
          const f=t/.595,u=clamp((t-.595)/.405);
          az=t<.595?.322-.664*f:-.342+.664*smooth(u)-1.116*.405*u*(1-u)*(1-2*u);
          lift=.101*sin(PI*u)*(1.24-.58*u);
          toe=t<.595?-.124*(1-smooth(f*5))+.4*smooth((f-.76)/.24):.4-.524*smooth(u)+.15*sin(TAU*u);
        }
        const cs=cos(slope),grade=sin(slope)/cs;
        // Support the two bevel rings of the rounded shoe on the slope.
        // The first edge touches when flat, the outer edge at toe-off.
        const ct=cos(toe),st=sin(toe),reach=max(.0945*ct+.055*st+.0942*abs(st),.09058*ct+.055*st+.11772*abs(st));
        ay=reach/cs+lift+az*grade-.009/sz;
        toe-=slope;
        let rise=0;
        if(level===0&&lift<.16&&typeof floorAt==='function'){
          rise=plantShoe(ground,s*.093,ay,az,toe,lift)*smooth((.16-lift)/.071);
          ay+=rise;
        }
        if(run){rise+=laneTop/sz;ay+=laneTop/sz}
        if(level===0&&lift<.068)part(shade,ground,s*.093,(az+.056)*grade+rise-.005/sz,az+.056,.251,1,.367,null,-slope);
      }
      if(shadow){
        penumbra(shadow,body,s*.18,.454,.012,grip.x,grip.y,grip.z,.192,.68*cast);
        const x=s*(a.electric?.106:ride?.126:.093);
        penumbra(shadow,frame,x,hipY,hipZ,x,ay-.055,az+.052,.238,.803*cast);
        if(ride){
          const axle=s*(a.electric?.471:.555);
          penumbra(shadow,frame,0,.018,axle,0,.636,axle,.311,.669*cast);
        }
      }
      legs(frame,a,level,season,s,hipY,hipZ,ay,az,toe,run,ride,sway);
    }
  }

  // The wing tip follows the inner wing with a delayed, shallower stroke.
  const feathers=new T.MeshLambertMaterial({side:T.DoubleSide});
  function wing(segments) {
    const geom=new T.BufferGeometry();
    geom.setAttribute('position',new T.Float32BufferAttribute(segments,3));
    geom.computeVertexNormals();
    return geom;
  }
  const wingA=batch('海鸥翼根',wing([0,0,-.1,.32,0,-.054,.302,0,.113,0,0,-.1,.302,0,.113,0,.01,.106]),104,feathers);
  const wingB=batch('海鸥翼尖',wing([0,0,-.054,.236,-.013,-.113,.319,0,-.124,0,0,-.054,.319,0,-.124,.21,0,.044,0,0,-.054,.21,0,.044,-.018,0,.113]),104,feathers);
  const wingC=batch('海鸥初级飞羽',wing([.21,0,.044,.319,0,-.124,.398,-.006,-.159,.21,0,.044,.398,-.006,-.159,.367,0,-.051]),104,feathers);
  const flocks=[
    [-9,21,94,64,44,7],[-370,-325,89,74,34,7],[-930,-410,123,82,42,5],
    [238,272,147,93,47,6],[91,-488,174,103,57,5],[-520,-135,133,99,61,5],
    [-3,83,33,35,13,3],[-359,-345,20,32,9,4],[203,276,30,61,12,4]
  ].map(([x,z,w,d,h,count])=>({x,z,w,d,y:B.g(x,z)+h,count,phase:rnd()*TAU}));
  function birds(ctx,clock) {
    if(ctx.night>.72)return;
    for(const a of flocks){
      if((a.x-ctx.x)**2+(a.z-ctx.z)**2>(a.w+253)**2)continue;
      for(let i=0;i<a.count;i++){
        at=0;
        const theta=a.phase+(clock*8.6-i*2.26)/a.w;
        const X=a.w+sin(3.68*i)*i,Z=a.d+cos(3.68*i)*i;
        const x=a.x+X*cos(theta),z=a.z+Z*sin(theta),y=a.y+sin(clock*.497+i)+i*.77+(a.w<40?1.74:5)*cos(theta*2+i*.42);
        if((x-ctx.x)**2+(z-ctx.z)**2>255**2)continue;
        const heading=atan2(-X*sin(theta),Z*cos(theta));
        const frame=bone(null,x,y,z,.04,heading,-.132+.135*sin(theta*3+i*.23));
        const stroke=clock*16.72+i*2.731,effort=smooth(.442+sin(clock*.932+i*.64+a.phase));
        const white=0xecefeb;
        part(egg,frame,0,0,0,.119,.13,.379,white);
        part(egg,frame,0,.034,.144,.104,.102,.11,white);
        part(rounded,frame,0,-.009,-.187,.165,.028,.124,0xdcdedb,.047);
        part(joint,frame,0,.026,.212,.031,.093,.03,0xebae47,PI/2);
        for(const s of [-1,1]){
          const alpha=.16+effort*.44*sin(stroke),beta=-.337+.51*effort*sin(stroke-.738);
          const inner=bone(frame,0,0,0,0,0,alpha*s);
          const outer=bone(inner,.32*s,0,0,0,0,beta*s);
          // Mirror the wing via a half-turn about local Z (no negative instance scales).
          part(wingA,inner,0,0,0,1,1,1,0xd8e0e6,0,0,s<0?PI:0);
          part(wingB,outer,0,0,0,1,1,1,0xc3d1da,0,0,s<0?PI:0);
          part(wingC,outer,0,0,0,1,1,1,0x394c5b,0,0,s<0?PI:0);
        }
      }
    }
  }

  // Collect local passers-by, cull before solving any poses, then draw nearest first.
  const candidates=[],projection=new T.Matrix4(),frustum=new T.Frustum(),bubble=new T.Sphere(new T.Vector3(),1.52);
  function locate(c,d,ctx,inView) {
    let l=0,r=c.p.length;
    while(r>l+1){const m=(r+l)>>1;if(c.d[m]<=d)l=m;else r=m}
    const a=c.p[l],b=c.p[(l+1)%c.p.length];
    const t=(d-c.d[l])/max(.0001,c.d[l+1]-c.d[l]);
    const x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;
    const range=(x-ctx.x)**2+(z-ctx.z)**2;
    if(range>145**2)return;
    const y=streetHeight(c,x,z),d2=range+(ctx.h-y-.85)**2;
    if(d2>145**2)return;
    bubble.center.set(x,y+.83,z);
    if(inView&&!frustum.intersectsSphere(bubble))return;
    const yaw=atan2(b[0]-a[0],b[1]-a[1]);
    return {x,y,z,yaw,d2};
  }
  // Steering queries each candidate several times. Outside the nearby
  // players' rectangle none of those queries can hit a student. Cats still
  // keep their own clearance, including when a student has left the room.
  let xMin,xMax,zMin,zMax;
  function playerExtent(){
    xMin=zMin=Infinity;xMax=zMax=-Infinity;
    for(const p of B.traffic?.players||[]){
      xMin=min(xMin,p.x-3);xMax=max(xMax,p.x+3);
      zMin=min(zMin,p.z-3);zMax=max(zMax,p.z+3);
    }
  }
  function classmates(x,y,z,r){
    if(B.traffic?.cats?.some(p=>(x-p.x)**2+(z-p.z)**2<(r+.34)**2))return true;
    if(x<xMin||x>xMax||z<zMin||z>zMax)return false;
    for(const p of B.traffic?.players||[]){
      if(abs(y-p.y)>2.12||abs(x-p.x)>3||abs(z-p.z)>3)continue;
      if((x-p.x)**2+(z-p.z)**2<(r+(p.action==='bike'?.94:.397))**2)return true;
    }
    return false;
  }
  // A cyclist occupies almost two metres along the direction of travel.
  // Project that footprint onto both axes of the oncoming car. A radius
  // large enough to protect both wheels also closes a parallel bike lane.
  function trafficInWay(x,y,z,a,u,v,lead=0,pair=false){
    const cars=B.traffic?.nearby;
    if(!cars)return false;
    const rider=a.role===RIDE;
    const half=rider?1.014:pair?.573:a.umbrella?.639:a.luggage?.61:.366;
    const width=rider?.36:pair?.729:a.umbrella?.64:a.luggage?.55:.342;
    for(const c of cars){
      const dx=x-c.x,dz=z-c.z;
      if(abs(dx)>11||abs(dz)>11||abs(y-c.y)>2.65)continue;
      const sn=abs(u*c.v-v*c.u),cs=abs(u*c.u+v*c.v);
      if(abs(dx*c.v-dz*c.u)>c.width+half*sn+width*cs)continue;
      const extent=c.half+half*cs+width*sn,d=dx*c.u+dz*c.v;
      if(d>=-extent&&d<=extent+lead*c.speed)return true;
    }
    return false;
  }
  // A short swept capsule in front of the viewer keeps pedestrians from
  // filling the first-person frame. Give runners and bikes time to cross
  // the path before they reach the camera, even on a low frame rate.
  const sight={x:0,z:0,t:-1,ux:0,uz:0,depth:0,margin:0,landing:null};
  // Ringing the player's bell gives the next few people time to make
  // room. Keep the warning local to the street where the bell was rung.
  let bell=null;
  if(B.traffic)B.traffic.ringBell=p=>{
    if(!p||!Number.isFinite(p.x+p.y+p.z+p.yaw))return;
    const u=sin(p.yaw),v=-cos(p.yaw);
    bell={x:p.x,y:p.y,z:p.z,u,v,reach:clamp(7+(p.speed||0)*.68,7,15),at:sight.t};
  };
  function hears(x,y,z,r=0){
    if(!bell||abs(y-bell.y)>2.25)return false;
    const a=x-bell.x,b=z-bell.z,f=a*bell.u+b*bell.v;
    return f>-.1&&f<bell.reach&&abs(a*bell.v-b*bell.u)<.729+r;
  }
  function watchPath(ctx,t,carScene){
    if(bell&&(t-bell.at>1.83||t<bell.at||!ctx.person||ctx.person.action!=='bike'))bell=null;
    const mat=ctx.camera?.matrixWorld?.elements;
    const ux=mat?-mat[8]:0,uz=mat?-mat[10]:0,len=Math.hypot(ux,uz);
    const person=ctx.person,dt=t-sight.t;
    const first=len>.11&&!carScene&&!B.traffic?.service?.active&&
      (!person||(ctx.x-person.x)**2+(ctx.z-person.z)**2<.09);
    sight.ux=ux/max(.001,len);sight.uz=uz/max(.001,len);
    const ahead=(ctx.x-sight.x)*sight.ux+(ctx.z-sight.z)*sight.uz;
    sight.margin=first&&dt>.001&&dt<.29&&ahead>0&&ahead<3?min(1.36,ahead*.205/dt):0;
    sight.depth=first?(person?.action==='bike'?1.61:.986):0;
    sight.x=ctx.x;sight.z=ctx.z;sight.h=ctx.h;sight.t=t;
    const q=typeof arrivalFilm!=='undefined'?arrivalFilm.landing:null;
    // Protect the last walking strides across the dissolve into free play.
    // The landing belongs to the arrival script and can move with the gate.
    sight.landing=first&&q&&(ctx.x-q.x)**2+(ctx.z-q.z)**2<23**2&&
      (!person||(ctx.x-q.x)**2+(ctx.z-q.z)**2<4.8**2)?q:null;
  }
  function inPath(x,y,z,r,steering=false){
    if(steering&&hears(x,y,z,r))return true;
    if(abs(sight.h-y)>3.02)return false;
    const dx=x-sight.x,dz=z-sight.z;
    if(sight.landing){
      const q=sight.landing,u=sin(q.yaw),v=-cos(q.yaw);
      const a=x-q.x,b=z-q.z,d=clamp(a*u+b*v,-2.38,2.23);
      if((a-d*u)**2+(b-d*v)**2<(r+(steering?.829:.565))**2)return true;
    }
    if(abs(dx)>6||abs(dz)>6)return false;
    const depth=sight.depth+(steering?sight.margin:0);
    const d=clamp(dx*sight.ux+dz*sight.uz,0,depth);
    return (dx-d*sight.ux)**2+(dz-d*sight.uz)**2<(r+(steering?.67:.485))**2;
  }
  // A local steering pass follows the mapped lanes but keeps pedestrians from
  // walking straight through a tree, an outdoor exhibit or the photographer.
  function steer(c,g,f,t,ctx,progress) {
    if(f.d2>94*94||c.role===RUN&&f.d2>8.5**2)return;
    const ride=c.role===RIDE,direction=g.reverse?-1:1;
    const sn=sin(f.yaw),cs=cos(f.yaw),room=g.friend?.69:g.agent.luggage?.57:.332;
    const look=(ride?2.54:c.role===RUN?1.96:1.14)*direction;
    const continuous=g.prev!==undefined&&t-g.prev>=0&&t-g.prev<.3;
    const dt=continuous?t-g.prev:.16;
    g.prev=t;
    // Earlier groups keep their line. Predict where both paths will be
    // when this walker reaches each look-ahead point. Stable order avoids
    // two approaching pairs repeatedly stepping into the same gap.
    const radius=g.agent.umbrella?.688:ride?.797:room;
    const clear=(offset,lead)=>{
      const x=f.x+cs*offset+sn*lead,z=f.z-sn*offset+cs*lead;
      if(c.bridge&&abs(offset)>.72)return false;
      if(weddingZone(x,z,room)||!roomAt(c,x,z,room)||trafficInWay(x,f.y,z,g.agent,sn,cs,.47,!!g.friend)||classmates(x,f.y,z,radius))return false;
      if(B.dutyPosts?.some(p=>(x-p.x)**2+(z-p.z)**2<(room+.46)**2))return false;
      if(lead===look)for(const p of candidates){
        const dx=x-p.x-sn*lead,dz=z-p.z-cs*lead;
        if(abs(dx)>8||abs(dz)>8)continue;
        const vx=sn*f.speed*direction-p.vx,vz=cs*f.speed*direction-p.vz;
        const ahead=clamp(-(dx*vx+dz*vz)/max(.001,vx*vx+vz*vz),0,.846);
        if((dx+vx*ahead)**2+(dz+vz*ahead)**2<(radius+p.radius+.048)**2)return false;
      }
      return !inPath(x,f.y,z,radius,true);
    };
    let target=0;
    const open=side=>clear(side,look)&&clear(side,look*.46)&&clear(side,0);
    if(!open(0)){
      let prefer=g.slide>0?1:-1;
      if(hears(f.x,f.y,f.z,radius+.43)&&abs(g.slide||0)<.42){
        // Step onto the nearer shoulder instead of crossing the cyclist.
        const side=(f.x-bell.x)*bell.v-(f.z-bell.z)*bell.u;
        prefer=side*(cs*bell.v+sn*bell.u)>0?1:-1;
      }
      let blocked=true;
      // laneLoop winds inward on the positive side. On a narrow walk only
      // step across to its return track, never over the kerb or a guardrail.
      if(c.pavement){
        const {pass}=c.pavement;
        if(pass&&open(pass)){target=pass;blocked=false}
      }else for(let distance=.68;distance<2.6&&blocked;distance+=.55){
        for(let side=1;side>=-1;side-=2){
          const lateral=distance*side*prefer;
          if(open(lateral)){
            target=lateral;blocked=false;break;
          }
        }
      }
      if(blocked&&c.role!==RUN&&(!g.turnUntil||t>g.turnUntil)){
        // Reflect the arc coordinate, without changing position at a blind end.
        g.reverse=!g.reverse;
        g.shift=(g.shift+2*direction*progress)%c.length;
        g.shift=(g.shift+c.length)%c.length;
        g.turnUntil=t+.85;
        if((ride||c.pavement)&&!arriving&&continuous)g.brake=t;
        target=g.slide||0;
      }
    }
    const prev=continuous?g.slide:target;
    // Keep the speed of a sidestep independent of the width of the gap.
    // Otherwise a change of preferred side can move a person a metre in
    // one frame. Cap the turn of a pair as well as the common displacement.
    const freeRoam=!arriving&&!g.agent.freshman;
    const step=(target-prev)*(1-Math.exp(-dt*(target?7.6:4.2)));
    const stride=dt*(ride?min(2.52,f.speed*.68):c.role===RUN?2.08:1.44);
    g.slide=prev+(freeRoam?clamp(step,-stride,stride):step);
    // An open gap on the opposite side can still be separated by a
    // tree trunk. Keep walking on the current side if the next sidestep
    // would be inside the obstacle, then reassess one stride later.
    if(freeRoam&&continuous&&target*prev<0&&
      !roomAt(c,f.x+cs*g.slide,f.z-sn*g.slide,room)){
      const side=Math.sign(prev)*min(c.bridge?.72:2.44,abs(prev)+min(.11,stride*.6));
      if(roomAt(c,f.x+cs*side,f.z-sn*side,room))target=g.slide=side;
      else if(!g.friend&&roomAt(c,f.x+cs*prev,f.z-sn*prev,.282))target=g.slide=prev;
    }
    f.x+=cs*g.slide;f.z-=sn*g.slide;
    if(abs(g.slide)>.006)f.y=streetHeight(c,f.x,f.z);
    const turn=f.yaw+(g.reverse?PI:0)+clamp((target-g.slide)*.34,-.41,.41)*direction;
    const delta=continuous?turn-g.facing:0;
    const angle=atan2(sin(delta),cos(delta))*(1-Math.exp(-dt*10.5));
    const slew=dt*(ride?4.35:5.3);
    g.facing=continuous?g.facing+(freeRoam?clamp(angle,-slew,slew):angle):turn;
    f.yaw=g.facing;
  }
  function upload(a,n){
    if(!a||n===0)return;
    if(a.clearUpdateRanges){a.clearUpdateRanges();a.addUpdateRange(0,a.itemSize*n)}
    a.needsUpdate=true;
  }
  B.tick((elapsed,dt,ctx)=>{
    root.visible=!ctx.indoor;
    if(!root.visible)return;
    const hadSun=!!sun;
    if(hadSun)sunlight.array.fill(0);
    sun=(typeof uniforms!=='undefined'&&uniforms.uSun&&ctx.night<.15&&
         (typeof quality==='undefined'||quality!==0)&&visualOptions.shadows)?uniforms.uSun.value:null;
    for(const pool of kit)pool.count=0;
    nLimb=nIndex=0;
    candidates.length=0;
    const carScene=typeof ride!=='undefined'&&ride?.root.visible;
    arriving=carScene||typeof activeScene!=='undefined'&&activeScene==='ride';
    const crowd=typeof visualOptions!=='undefined'?visualOptions?.crowd:undefined;
    const groups=arriving||!Number.isFinite(crowd)?4:clamp(Math.round(4*crowd),1,4);
    if(B.traffic)B.traffic.walkers.length=0;
    const inView=!!(ctx.camera&&ctx.camera.isCamera);
    winterEye=inView&&ctx.season===3&&(typeof quality==='undefined'||quality!==0)?ctx.camera.position:null;
    if(inView){
      ctx.camera.updateMatrixWorld();
      projection.multiplyMatrices(ctx.camera.projectionMatrix,ctx.camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(projection);
    }
    playerExtent();
    watchPath(ctx,elapsed,carScene);
    birds(ctx,elapsed);
    for(const c of circuits){
      if(c.pavement&&arriving)continue;
      if(c.classes&&ctx.night>.55)continue;
      if(c.x0>ctx.x+146||c.x1<ctx.x-146||c.z0>ctx.z+146||c.z1<ctx.z-146)continue;
      const metres=c.pace*elapsed;
      for(const g of c.group){
        if(g.cohort>=groups&&!g.agent.freshman)continue;
        if(c.pavement&&g.cohort&&ctx.night>.55)continue;
        if(ctx.night>.84&&g.agent.style===0)continue;
        // After a replay a turn cooldown from a later time must not
        // prevent a pedestrian from giving way on a narrow strip.
        if(c.pavement&&elapsed<g.prev)g.turnUntil=0;
        // Stop through the first quarter-turn at a blocked junction,
        // keeping footsteps and pedals in sync with the restart ramp.
        let speed=c.pace;
        if((g.wait||g.brake!==undefined)&&(arriving||elapsed<g.prev)){
          g.brake=g.wait=g.paused=g.agent.travel=undefined;
        }
        if(g.brake!==undefined){
          const t=clamp(elapsed-g.brake,0,.76),ramp=clamp((t-.36)/.4,0,1);
          g.wait=(g.paused||0)+t-.2*ramp*ramp;
          speed*=ramp;
          if(t>=.76){g.paused=g.wait;g.brake=undefined}
        }
        const s=g.wait?metres-c.pace*g.wait:metres;
        if(g.wait)g.agent.travel=s;
        const along=g.reverse?(g.shift+c.length-s%c.length)%c.length:(s+g.shift)%c.length;
        const f=locate(c,along,ctx,inView);
        if(!f)continue;
        if(g.reverse&&(c.role===RUN||f.d2>94*94))f.yaw+=PI;
        const a=g.agent;
        const sunny=ctx.season===1&&ctx.night<.28&&a.cycle<.217;
        const snowfall=ctx.season===3&&a.cycle<.081;
        // A stable per-person threshold staggers umbrellas as a shower
        // moves in. No extra draw calls per walker or per-frame randomness.
        const umbrellaHand=c.role===WALK&&!a.freshman&&!g.friend&&a.gear!==2;
        const shower=ctx.rain>0&&a.cycle<.68?smooth((ctx.rain-.06-a.cycle*.86)*3.25):0;
        a.spread=sunny||snowfall?1:shower;
        a.umbrella=umbrellaHand&&a.spread>.006;
        f.speed=speed;
        steer(c,g,f,elapsed,ctx,s);
        f.g=g;f.c=c;
        f.vx=speed*sin(f.yaw);f.vz=speed*cos(f.yaw);
        f.radius=c.role===RIDE||a.umbrella?.68:g.friend?.69:a.luggage?.57:.332;
        candidates.push(f);
      }
    }
    candidates.sort((a,b)=>a.d2-b.d2);
    // Shift only the clothing/face bands. Keep the actual path, all
    // collision queries and the number of students unchanged. Preserve
    // full detail in the car sequence and in the album viewfinder.
    const photo=arriving||
      typeof mode!=='undefined'&&(mode?.kind==='camera'||mode?.kind==='wed');
    const low=!photo&&typeof quality==='number'&&quality===0;
    const save=low&&typeof visualOptions!=='undefined'&&visualOptions?.conserve;
    const zoom=ctx.camera?.fov?clamp(.567/Math.tan(ctx.camera.fov*PI/360),1,3):1;
    const close=low?min(23,(save?11.8:15.5)*zoom):23;
    const middle=low?min(56,(save?29:39)*zoom):56;
    let total=0,high=0,medium=0;
    for(const f of candidates){
      if(total>=98)break;
      const co=cos(f.yaw),si=sin(f.yaw);
      for(let j=0;j<(f.g.friend?2:1);j++){
        const a=j?f.g.friend:f.g.agent;
        const x=f.x+co*a.pair,z=f.z-si*a.pair;
        if(a.umbrella&&parasol.count===parasol.instanceMatrix.count)a.umbrella=false;
        if(inPath(x,f.y,z,a.role===RIDE?.726:a.umbrella?.598:a.luggage?.511:.333)||!roomAt(f.c,x,z,.282))continue;
        if(weddingZone(x,z,a.role===RIDE?.94:.34)||trafficInWay(x,f.y,z,a,si,co))continue;
        if(a.role===RIDE&&(!roomAt(f.c,x+si*.726,z+co*.726,.139)||!roomAt(f.c,x-si*.726,z-co*.726,.139)))continue;
        if(B.dutyPosts?.some(p=>(x-p.x)**2+(z-p.z)**2<(a.role===RIDE?1.12:.64)**2))continue;
        if(classmates(x,f.y,z,a.role===RIDE?.59:.248))continue;
        if(carScene&&z>144&&(drivingLane(x,z)||(!a.freshman&&x< -41&&x> -107&&z<166)))continue;
        const near=f.d2<close*close||(bell&&f.d2<23**2&&hears(x,f.y,z,1.42));
        const level=near&&high<16?0:f.d2<middle*middle&&medium<28?1:2;
        const y=a.pair?streetHeight(f.c,x,z):f.y;
        const slope=level===2?0:Math.atan(clamp((streetHeight(f.c,x+.46*si,z+.46*co)-streetHeight(f.c,x-.46*si,z-.46*co))/.92,-.28,.28));
        if(B.traffic&&a.role!==RUN&&f.d2<89**2)B.traffic.walkers.push({x,y,z,r:a.role===RIDE?.432:a.luggage||a.umbrella?.549:.308,
          role:a.role,yaw:f.yaw,speed:f.speed,umbrella:a.umbrella,luggage:a.luggage,style:a.style,gear:a.gear,phase:a.phase});
        a.look=a.wave=0;
        if(level===0&&a.role===WALK&&f.d2<11**2){
          const turn=atan2(ctx.x-x,ctx.z-z)-f.yaw;
          const glance=smooth((11-sqrt(f.d2))/5)*smooth((cos(turn)+.21)/.55);
          a.look=glance*clamp(atan2(sin(turn),cos(turn)),-.528,.528);
          if(a.style%3===0){
            a.wave=glance*smooth((sqrt(f.d2)-1.6)/1.7);
            a.gesture=elapsed*8.11+a.phase;
          }
        }
        if(level===0&&a.role===WALK&&hears(x,y,z,1.42)){
          const t=elapsed-bell.at;
          const heard=smooth((t-.061)/.239)*smooth((1.83-t)/.513);
          const turn=atan2(bell.x-x,bell.z-z)-f.yaw;
          a.look+=heard*(clamp(atan2(sin(turn),cos(turn)),-1.012,1.012)-a.look);
          if(!a.umbrella&&!a.luggage&&a.gear!==2&&a.style%2===0){
            a.wave=max(a.wave,heard*.986);a.gesture=t*9.2+a.phase;
          }
        }
        const cast=level===0&&sun?smooth((361-f.d2)/192)*smooth((sun.y-.231)/.284):0;
        avatar(a,x,y,z,f.yaw,slope,level,elapsed,f.speed,ctx.season,cast);
        total++;if(level===0)high++;if(level===1)medium++;
      }
    }
    for(const a of seated){
      if(total>=98||a.cohort>=groups||ctx.night>.84&&a.cohort>0)break;
      const {x,y,z}=a.seat,d2=(x-ctx.x)**2+(y+.48-ctx.h)**2+(z-ctx.z)**2;
      if(d2>middle*middle)continue;
      bubble.center.set(x,y+.48,z);
      if(inView&&!frustum.intersectsSphere(bubble))continue;
      if(classmates(x,y,z,.24)||(x-ctx.x)**2+(z-ctx.z)**2<.36)continue;
      const near=d2<close*close&&high<16;
      if(!near&&medium>=28)continue;
      watchLake(a,near?0:1,elapsed,ctx.season);
      total++;if(near)high++;else medium++;
    }
    finishLimbs();
    shadeMaterial.opacity=.36-.18*ctx.night;
    if(sun)upload(sunlight,shade.count);
    else if(hadSun)upload(sunlight,sunlight.count);
    for(const m of kit){
      m.visible=!!m.count;
      // Limb positions change in the vertex stream. The one shared
      // placement and white tint are constant for the whole walk.
      if(m!==limbs)upload(m.instanceMatrix,m.count);
      uploadDye(m);
    }
  });
}
