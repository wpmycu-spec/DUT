// Pedestrians, riders, athletics and coastal gulls. All dimensions in metres.
// No individual Object3D hierarchies: bone transforms are recycled into a few instanced batches.

// Both instanced passers-by and the local skinned figure walk through
// the same tree shadows and lamp pools. Only the standalone studio uses
// its own portrait lighting. No new dynamic shadow maps are needed.
function campusClothingLight(material,crowd=false,origins=null){
  if(crowd)material.defaultAttributeValues={campusPart:[0]};
  material.customProgramCacheKey=()=>crowd?'dut-crowd-2':'dut-students-3';
  material.onBeforeCompile=shader=>{
    for(const key of ['uSunMap','uSunMatrix','uShadowOn','uShadowPitch','uTap','uLow',
      'uReflection','uStreet','uMapSize','uNight','uIndoor','uSeason','uEvening',
      'uLampSite','uLampTone','uGrain'])shader.uniforms[key]=uniforms[key];
    // portraitFinish attaches the portrait mask before compilation. The crowd,
    // cats and uniforms share this hook but have no such vertex channel.
    const portrait=!!material.defaultAttributeValues?.portraitPart;
    if(portrait)for(const key of ['uSun','uWeather','uFineLight'])shader.uniforms[key]=uniforms[key];
    // Faces and eyes have positive part IDs. Negative IDs address
    // the 16 local origins of the near students' clothing.
    const part=crowd?'varying float vCampusPart;\n':'';
    if(crowd){
      shader.uniforms.uStudentOrigin={value:origins};
      shader.vertexShader='attribute float campusPart; uniform vec3 uStudentOrigin[16];\n'+shader.vertexShader
        .replace('#include <color_vertex>',`#include <color_vertex>
          vCampusPart=min(campusPart,2.);
          #ifdef USE_INSTANCING_COLOR
            if(campusPart>1.5)vColor.rgb=color.rgb+instanceColor.rgb*((campusPart-2.)*.01);
          #endif`)
        .replace('#include <beginnormal_vertex>',`
          #ifdef USE_INSTANCING
            mat4 studentPose=instanceMatrix;
            if(studentPose[3].w<0.){
              vec3 cell=vec3(studentPose[0].w,studentPose[1].w,studentPose[2].w);
              studentPose[0]=vec4(studentPose[0].xyz*(1./32768.),0.);
              studentPose[1]=vec4(studentPose[1].xyz*(1./16384.),0.);
              studentPose[2]=vec4(studentPose[2].xyz*(1./32768.),0.);
              studentPose[3]=vec4(cell+studentPose[3].xyz*(1./32768.),1.);
            }
            #define instanceMatrix studentPose
          #endif
          #include <beginnormal_vertex>`)
        .replace('#include <begin_vertex>',`#include <begin_vertex>
          if(campusPart<0.)transformed=position*(1./16384.)+uStudentOrigin[int(-1.-campusPart)];`);
    }
    const point=part+'varying vec4 studentPoint; varying vec2 threadUv; varying vec3 coatLight;\n';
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
      vec3 weavePoint=${crowd?'transformed':'position'};
      threadUv=weavePoint.xy+vec2(.76,.33)*weavePoint.z;
      #ifdef USE_INSTANCING
        threadUv*=.143;
        studentPoint.xyz=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
        studentPoint.w=.73+.27*smoothstep(-.5,-.18,weavePoint.y);
      #else
        threadUv*=.347;
        studentPoint=vec4((modelMatrix*vec4(transformed,1.)).xyz,1.);
      #endif
      coatLight=coatIrradiance(studentPoint.xyz,inverseTransformDirection(transformedNormal,viewMatrix));
      #include <project_vertex>
    `);
    shader.fragmentShader=(crowd?'#define CAMPUS_CROWD\n':'')+(portrait?'#define CAMPUS_PORTRAIT\n':'')+point+sharedGL+shader.fragmentShader.replace('#include <opaque_fragment>',`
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
          #ifdef CAMPUS_CROWD
            if(vCampusPart>.5){
              weave=0.;
              float eye=step(1.5,vCampusPart);
              float shade=1.-smoothstep(.12,.67,dot(outgoingLight,vec3(.30,.57,.13)));
              vec3 fill=mix(vec3(.19,.152,.135),vec3(.305),eye);
              outgoingLight+=nearView*shade*diffuseColor.rgb*fill*(1.-.53*uNight);
            }
          #endif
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
// A light version of the CC0 VRoid studentHead(1). Sections sampled
// in thousandths of a head unit, rounded at the jaw. One set of points
// for the instanced walkers and the seated readers, in metres. Each
// section starts on the face centreline and circles towards positive X.
function campusFaceRings(){
  const columns=[0,.08,.19,.34,.51,.69,.84,.955,1];
  const rows=[
    [-186,9,170,195,195,195,195,194,194,192,189,187],
    [-179,35,129,207,207,206,205,202,198,193,187,180],
    [-163,75,65,226,226,225,222,216,209,201,189,162],
    [-144,106,5,229,229,228,224,218,210,199,178,136],
    [-131,124,-24,239,238,233,226,221,213,200,172,113],
    [-119,139,-56,241,240,236,231,225,215,199,163,93],
    [-105,154,-74,256,252,243,235,227,215,195,151,79],
    [-96,163,-83,260,253,244,234,226,211,188,144,73],
    [-87,169,-92,256,251,242,233,224,208,186,138,69],
    [-69,176,-108,244,241,234,223,209,192,174,135,65],
    [-52,182,-121,237,235,224,209,194,172,155,126,62],
    [-30,190,-133,234,232,220,206,189,165,149,119,59],
    [-6,194,-144,235,234,226,208,190,166,153,124,58],
    [16,197,-150,239,238,233,222,208,189,173,133,57],
    [39,201,-155,245,243,239,231,220,205,183,137,55],
    [65,203,-156,243,242,239,230,218,200,178,136,54],
    [97,197,-149,223,222,219,209,197,180,156,117,48],
    [147,175,-111,169,169,167,156,141,128,105,86,37],
    [203,112,-55,118,118,116,107,98,86,72,55,27]
  ];
  return rows.map(row=>Array.from({length:24},(_,i)=>{
    const [y,w,rear]=row,k=Math.min(i,24-i),a=(k-8)*Math.PI/8;
    const x=w*(k<=8?columns[k]:Math.cos(a));
    const z=k<=8?row[k+3]:row[11]+(rear-row[11])*Math.sin(a);
    return [(i>12?-x:x)*.00046,y*.000535+.0027,z*.00047-.012];
  }));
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

  // A swept profile with shaped shoulders, waist or seams.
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
  // Reuse each template across the crowd. One shared lighting material,
  // no per-person draw calls and no additional moving sun shadow passes.
  const cloth=new T.MeshLambertMaterial({color:0xffffff,vertexColors:true});
  const origins=new Float32Array(16*3);
  campusClothingLight(cloth,true,origins);
  const kit=[];
  function batch(name,g,cap,material=cloth,tinted=true){
    // Static local shading multiplies the per-person dye. Share the same
    // material and shader across the full crowd, including the face.
    if(material===cloth&&!g.attributes.color){
      const shirt=name==='外套'||name==='远景外套';
      const pos=g.attributes.position,colors=new Uint8Array(pos.count*3);
      for(let i=0;i<pos.count;i++){
        const y=pos.getY(i),x=abs(pos.getX(i)),z=pos.getZ(i);
        let light=1,warm=0;
        if(name==='陶土面颊'){
          // Feather the cheek colour across the curved surface. Only the
          // forward cheekbones catch it, never the back of the skull.
          warm=.733*smooth((z-.18)/.18)*smooth(1-abs(x-.25)/.199)*smooth(1-abs(y+.136)/.123);
          warm+=.284*smooth((z-.462)/.053)*smooth(1-abs(y+.187)/.073);
          const nose=smooth(1-x/.092)*smooth((z-.412)/.068);
          light=.927+.073*smooth((y+.5)/.273)-.176*smooth((y-.014)/.246);
          light-=.265*nose*smooth(1-abs(y+.23)/.038);
          light-=.046*smooth(1-abs(y+.092)/.078)*smooth(1-abs(x-.192)/.101);
        }else if(name==='发顶'){
          const wave=sin(7*atan2(pos.getX(i),z)+y*2);
          light=.524+.248*smooth((y+.5)/.49)+.069*wave;
          light=min(.999,light+.249*smooth(1-abs(y-.211-.038*wave)/.164));
        }else if(shirt||name==='羽绒服'){
          light=.88+.12*smooth((y+.48)/.22)-.14*smooth((y-.27)/.23);
          if(name==='羽绒服'&&abs(x)+abs(z)<.631)light*=.922;
          if(shirt&&y<-.315)light*=y<-.392?.67:y<-.354?.946:.752;
          if(shirt){
            const waist=smooth(1-abs(y+.156)/.222);
            light-=.14*waist*smooth((x-.22)/.22);
            light-=.106*smooth((y-.109)/.208)*smooth((x-.311)/.115);
            light-=.105*smooth((y-.311)/.127)*(1-smooth(x/.304));
          }
        }
        colors.set([255*light,255*light*(1-.37*warm),255*light*(1-.23*warm)],3*i);
      }
      g.setAttribute('color',new T.Uint8BufferAttribute(colors,3,true));
    }
    const m=new T.InstancedMesh(g,material,cap);
    m.name=name;m.count=0;m.frustumCulled=false;m.packed=false;
    m.receiveShadow=(material===cloth);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    if(tinted){
      m.dyes=new Uint32Array(cap).fill(0xffffffff);
      m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(3*cap),3).setUsage(T.DynamicDrawUsage);
    }
    root.add(m);kit.push(m);
    return m;
  }
  // The rib cage widens into the shoulder and the jersey falls over the
  // waistband. Keep the lower seam above the point where the legs part.
  const bodice=[
    [.034,.458,.445,-.006],[.054,.49,.473,-.004],[.068,.486,.465,-.006],
    [.087,.458,.45,-.005],[.131,.435,.426,-.009],[.203,.388,.402,-.003],
    [.256,.403,.426,.004],[.326,.437,.476,.022],[.374,.46,.495,.023],
    [.429,.472,.471,.012],[.47,.492,.432,.001],[.503,.432,.37,-.003],
    [.523,.326,.257,.008],[.535,.182,.166,.026]
  ],columns=10;
  // At most 98 students plus the last walking companion. Allow space for
  // 16 near, 28 medium, 55 distant figures and the 46 birds sharing these
  // templates. Maximum joint counts per student are 19 / 17 / 2, and
  // hair / facial features use at most 29 / 12 / 0 instances respectively.
  function jerseyTemplate(){
    const g=loft(bodice.map(([h,w,d,z])=>[(h-.257)/.556,w,d,z]),columns,.87);
    const {position,normal}=g.attributes,axis=new T.Vector3(),curve=new T.Vector3();
    // Stagger the two folds over the hip, keeping the chest panels flush.
    for(let i=columns;i<columns*5;i++){
      const x=position.getX(i),z=position.getZ(i),row=Math.floor(i/columns);
      const fold=sin(x*7.5+z*2.48+row*.59);
      position.setY(i,position.getY(i)+fold*(row<3?.008:.021));
      position.setZ(i,z*(1+.031*fold));
    }
    g.computeVertexNormals();
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
      axis.fromBufferAttribute(normal,i);
      curve.set(.862*x,axis.y*.383,z).normalize();
      axis.lerp(curve,.52*smooth((y+.405)/.23)*smooth((.52-y)/.14)).normalize();
      normal.setXYZ(i,axis.x,axis.y,axis.z);
    }
    return g;
  }
  const shell=batch('外套',jerseyTemplate(),100);
  // Distant coats can skip the shorter folds between the hem, waist
  // and shoulder. Reuse the original vertices, colours and normals.
  const completeCoat=shell.geometry.index.count,coatRows=[0,1,5,8,10,12];
  function coatIndices(){
    const rows=coatRows,idx=[];
    for(let r=1;r<rows.length;r++)for(let i=0;i<columns;i++){
      const next=(i+1)%columns,a=rows[r-1]*columns,b=rows[r]*columns;
      idx.push(a+i,a+next,b+i,a+next,b+next,b+i);
    }
    const k=rows[rows.length-1]*columns;
    for(let i=1;i<columns-1;i++)idx.push(0,i+1,i,k,k+i,k+i+1);
    shell.geometry.setIndex([...shell.geometry.index.array,...idx]);
    shell.geometry.setDrawRange(0,completeCoat);
    return idx.length;
  }
  const distantCoat=coatIndices();
  // In mixed crowds the nearest coat must keep all of its folds. Use
  // the same landmarks on the existing distant LOD, preserving depth
  // after sampling the profile at six rather than ten longitudes.
  function farCoatTemplate(){
    const n=6,g=loft(coatRows.map(i=>{
      const [h,w,d,z]=bodice[i];
      return [(h-.257)/.556,w,1.084*d,z];
    }),n,.87);
    // Match the broad lighting on the shoulders, even at the LOD seam.
    const src=shell.geometry.attributes.normal,axis=new T.Vector3(),next=new T.Vector3();
    for(let k=0;k<coatRows.length;k++)for(let j=0;j<n;j++){
      const x=(j+.5)*columns/n-.5,lo=Math.floor(x),base=coatRows[k]*columns;
      axis.fromBufferAttribute(src,base+lo);
      next.fromBufferAttribute(src,base+(lo+1)%columns);
      axis.lerp(next,x-lo).normalize();
      g.attributes.normal.setXYZ(k*n+j,axis.x,axis.y,axis.z);
    }
    return g;
  }
  const farCoat=batch('远景外套',farCoatTemplate(),100);
  // Only thin distant templates in the main view. A student close to
  // the camera keeps the full profile even when the near budget is full.
  let distant=false;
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
  const joint=batch('袖口与裤腿',loft([[-.5,.286,.285],[-.367,.393,.392],[.047,.482,.474],[.317,.49,.489],[.50,.345,.342]],7),960);
  const rounded=batch('鞋履与随身物',loft([[-.50,.385,.4],[-.388,.5,.50],[.34,.50,.50],[.50,.39,.39]],8,.40),1796);
  const egg=batch('发型与五官',loft([[-.5,.124,.169,.027],[-.332,.368,.394,.026],[-.042,.499,.499],[.199,.457,.455,-.019],[.408,.298,.321,-.009],[.5,.08,.081]],8),1024);
  // The hexagonal tube needs no UV seam or cap centres. Keep the side
  // normals smooth and the ends flat, with four triangles per cap.
  function tube(){
    const g=new T.BufferGeometry(),p=[],n=[],idx=[];
    for(let row=0;row<4;row++)for(let i=0;i<6;i++){
      const a=i*TAU/6,x=sin(a),z=cos(a),y=row%2?-.5:.5;
      p.push(x*.5,y,z*.5);
      if(row<2)n.push(x,0,z);else n.push(0,y*2,0);
    }
    for(let i=0;i<6;i++){
      const next=(i+1)%6;
      idx.push(i,i+6,next,i+6,next+6,next);
    }
    for(let i=1;i<5;i++)idx.push(12,12+i,13+i,18,19+i,18+i);
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
    g.setIndex(idx);
    return g;
  }
  const spar=batch('车架与远景',tube(),2800);
  // The busiest pools are compact parts. Their X/Z basis vectors fit
  // in a metre and the long Y axis in two. Split world translations at
  // integer metres to preserve sub-millimetre alignment all over campus.
  // The spare bottom row holds signed metres and a -1 format tag.
  // The last column stores the low 15 bits of each fixed-point position.
  function unpackPose(index,target){
    target.fromArray(this.instanceMatrix.array,index*16);
    const p=target.elements;
    for(let k=0;k<3;k++){
      p[k]/=32768;p[k+4]/=16384;p[k+8]/=32768;
      p[k+12]=p[4*k+3]+p[k+12]/32768;
    }
    p[3]=p[7]=p[11]=0;p[15]=1;
  }
  const ring=batch('车轮',new T.TorusGeometry(.477,.023,5,26).rotateY(PI/2),164);
  const crown=batch('发顶',loft([[-.5,.096,.136,.047],[-.453,.236,.282,.043],[-.342,.377,.401,.035],[-.213,.461,.476,.022],[-.119,.493,.499,.012],[-.042,.5,.505,.003],[.018,.5,.5],[.237,.46,.446,-.013],[.375,.357,.347,-.013],[.465,.225,.216,-.009],[.5,.077,.078]],20),48);
  // One head profile for up to 16 near and 28 middle-distance students.
  const faceRings=campusFaceRings();
  // Feather the bridge into the existing profile. Keep both the eyes
  // and the mid-distance face sampled from the same curved surface.
  for(const row of faceRings)for(const p of row){
    p[0]*=1+.025*smooth(1-abs(p[1]+.071)/.039);
    if(p[2]>.09)p[2]+=.00176*smooth(1-abs(p[0])/.012)*smooth(1-abs(p[1]+.043)/.042);
  }
  function faceTemplate(){
    const g=loft(faceRings,24,1,(row,i)=>{
      const [x,y,z]=row[i];
      return [x/.187,y/.238,z/.205];
    });
    // The contour samples are dense at the eyelids and lower lip.
    // Blend the broad cheek planes into an oval, leaving the silhouette,
    // bridge of the nose and underside of the jaw in the original light.
    const {position,normal}=g.attributes,curve=new T.Vector3(),surface=new T.Vector3();
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
      if(z<.066||y<-.395)continue;
      const fade=smooth((z-.066)/.166)*smooth((y+.395)/.104);
      const blend=fade*(.29+.526*smooth((abs(x)-.041)/.138));
      curve.set(x,.831*(y+.016),z-.022).normalize();
      surface.fromBufferAttribute(normal,i).lerp(curve,blend).normalize();
      normal.setXYZ(i,surface.x,surface.y,surface.z);
    }
    // Keep the normals of the closed surface. Only omit patches inside
    // every hairstyle, helmet and cap at both detail levels: the last
    // strip, its lid and a narrow wedge around the rear centreline.
    const src=g.index.array,visible=[];
    for(let row=0;row<faceRings.length-2;row++){
      const half=row<5?0:row<9?1:2;
      for(let j=0;j<24;j++){
        if(j>=12-half&&j<12+half)continue;
        const k=6*(row*24+j);
        for(let i=0;i<6;i++)visible.push(src[k+i]);
      }
    }
    for(let i=1;i<23;i++)visible.push(0,i+1,i);
    g.setIndex(visible);
    return g;
  }
  const cheeks=batch('陶土面颊',faceTemplate(),44);
  cheeks.geometry.setAttribute('campusPart',new T.Uint8BufferAttribute(
    new Uint8Array(cheeks.geometry.attributes.position.count).fill(1),1));
  // Retain the same normals and colour transitions at middle distance.
  // The simpler index buffer keeps the chin, nose and brow landmarks.
  function midFaceTemplate(){
    const g=new T.BufferGeometry(),idx=[];
    const rows=[0,2,3,5,7,9,11,13,15,17];
    for(let i=1;i<rows.length;i++)for(let j=0;j<24;j+=2){
      const k=(j+2)%24,a=24*rows[i-1],b=24*rows[i];
      idx.push(a+j,a+k,b+j,a+k,b+k,b+j);
    }
    for(let i=2;i<22;i+=2)idx.push(0,i+2,i);
    for(const [name,attr] of Object.entries(cheeks.geometry.attributes))g.setAttribute(name,attr);
    g.setIndex(idx);
    return g;
  }
  const midFace=batch('中景面颊',midFaceTemplate(),28);
  const glasses=batch('眼镜',new T.TorusGeometry(.464,.036,5,15),32);
  for(const m of [spar,joint,farCoat,quilt,ring,egg,crown,midFace,glasses]){
    const data=new Int16Array(m.instanceMatrix.count*16);
    m.instanceMatrix=new T.InstancedBufferAttribute(data,16).setUsage(T.DynamicDrawUsage);
    m.getMatrixAt=unpackPose;
    m.packed=true;
  }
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
  // Both eyes are one instance, with a fixed lash line and a dye channel
  // for the iris. Trace the actual cheek section under each vertex. The
  // outgoing and return arcs meet at the corners even during a blink.
  function studentEyes(){
    const p=[],colors=[],types=[],idx=[];
    function depth(x,y){
      let j=0;
      while(faceRings[j+1][0][1]<y)j++;
      const section=row=>{
        let i=0;
        while(row[i+1][0]<x)i++;
        const [a,,u]=row[i],[b,,v]=row[i+1];
        return u+(v-u)*(x-a)/(b-a);
      };
      const a=faceRings[j],b=faceRings[j+1],t=(y-a[0][1])/(b[0][1]-a[0][1]);
      return (1-t)*section(a)+t*section(b);
    }
    for(const s of [-1,1]){
      function vertex(x,y,z,dye,pigment=0){
        const u=.037+x*.0187;
        p.push(s*u,y,depth(u,y-.012)+z);
        const c=tint(dye);
        colors.push(c.r,c.g,c.b);types.push(2+pigment);
      }
      function face(a,b,c){idx.push(a,s>0?b:c,s>0?c:b)}
      const upper=x=>.0113*(1-x*x)*(1+.149*x)+.00156*x;
      const lower=x=>-.0108*(1-x*x)*(1-.084*x)+.00156*x;
      for(let i=0;i<=12;i++){
        const x=i/6-1,h=upper(x),l=lower(x),glaze=1-x*x,k=p.length/3;
        vertex(x,l,.0019,0xb67970);
        vertex(x,l+.00103*glaze,.0019,0xfff8ef);
        vertex(x,h,.0023,0xe5d9d5);
        vertex(x,h-.00055*glaze,.003,0x362228);
        vertex(x+.149*x*x*(x+1),h+.00411*(1-.624*x*x)+.00151*x+.00124*max(0,x)**4,.003,0x271922);
        if(i)for(const n of [k,k+1,k+3]){
          face(n-5,n,n+1);face(n-5,n+1,n-4);
        }
      }
      function disk(u,v,w,h,z,dye,iris=false,n=14){
        const k=p.length/3;
        vertex(u,v,z,dye,iris?43:0);
        for(let i=0;i<n;i++){
          const a=i*TAU/n,x=u+w*cos(a),y=clamp(v+h*sin(a),lower(x)+.00029,upper(x)-.00038);
          const pigment=iris?Math.round(17+132*smooth(.53-48*y)):0;
          vertex(x,y,z,iris&&y<-.005?0x352534:dye,pigment);
          face(k,k+1+i,k+1+(i+1)%n);
        }
      }
      disk(-.055,.0003,.613,.0126,.0032,0x32222d);
      disk(-.055,.0001,.532,.0114,.0038,0x211a29,true);
      disk(-.055,.001,.296,.0071,.0044,0x211925);
      disk(-.077-.221*s,.0044,.185,.00337,.0049,0xfffdf5,false,8);
      disk(.124*s,-.0059,.088,.00148,.0049,0xffecc5,false,6);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();
    const eyes=batch('近景双眼',g,16);
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setAttribute('campusPart',new T.Uint8BufferAttribute(types,1));
    return eyes;
  }
  const eyes=studentEyes();
  // Near walkers share one strip buffer. A ring at each elbow and knee
  // belongs to both segments, so a bend can't pull two capped pieces apart.
  // Per side, allow up to 21 arm rings, 20 leg rings and 8 for the shoe.
  // Use twice as many sides for the ten neckline rings. Each of the
  // 40 bands (20 fringe, four facial, 14 clothing/props, two shoes) uses six triangles.
  const sides=8,rings=2*(21+20+8)+2*10,patterns=40,limit=16*(rings+patterns)*sides;
  const limbGeo=new T.BufferGeometry();
  // Fixed-point coordinates relative to each student's centre. At 1/16384 m
  // the full four-metre box covers even a leaning rider or a raised hand.
  const units=16384,owner=new T.BufferAttribute(new Int8Array(limit),1);
  limbGeo.setAttribute('campusPart',owner);
  limbGeo.setAttribute('position',new T.BufferAttribute(new Int16Array(limit*3),3));
  limbGeo.setAttribute('normal',new T.BufferAttribute(new Int8Array(limit*3),3,true));
  // The first rings of the two arms, legs, shoes and double-width
  // neckline start new strips rather than generating triangles.
  limbGeo.setIndex(new T.BufferAttribute(new Uint16Array(16*((rings-8)*sides*6+patterns*18)),1));
  const limbs=batch('近景衣袖与双腿',limbGeo,1);
  // The campus dips to -6.65 m. Keep every ring above the shared
  // shader's local hem falloff, even down on the lakeside paths.
  const limbBase=-8;
  limbs.setMatrixAt(0,new T.Matrix4().makeTranslation(0,limbBase,0));
  limbs.setColorAt(0,tint(0xffffff));
  const limbPos=limbGeo.attributes.position,limbNormal=limbGeo.attributes.normal;
  const limbColor=limbGeo.attributes.color,limbIndex=limbGeo.index;
  for(const attr of [limbPos,limbNormal,limbColor,limbIndex,owner])attr.setUsage(T.DynamicDrawUsage);
  function profile(n,power=1){
    const x=[],z=[];
    for(let j=0;j<n;j++){
      const a=(j+(power===1?0:.5))*TAU/n;
      x.push(Math.sign(sin(a))*abs(sin(a))**power);
      z.push(Math.sign(cos(a))*abs(cos(a))**power);
    }
    return {x,z,n,r2:x[0]**2+z[0]**2};
  }
  const roundRing=profile(sides),soleRing=profile(sides,.45),collarRing=profile(sides*2);
  let nLimb=0,nIndex=0,beginStrip=0,bodyScale=1;
  // The buffers are filled in draw order. Span the first through last
  // changed record so each attribute still needs just one GPU transfer.
  function changed(a,start,end){
    if(!a.pendingEnd)a.pendingStart=start;
    a.pendingEnd=end;
  }
  function flush(a){
    if(!a||!a.pendingEnd)return;
    upload(a,a.pendingEnd-a.pendingStart,a.pendingStart);
    a.pendingEnd=0;
  }
  // A negative part id selects a local origin. The map's elevation and
  // coordinates never enter the short integers, including at the coast.
  let slot=0,firstVertex=0,previousVertices=0,ox=0,oy=0,oz=0;
  function endStudent(){
    const id=-1-slot;
    // Ids are monotonic within the previous active prefix.
    if(nLimb>previousVertices||owner.array[firstVertex]!==id||owner.array[nLimb-1]!==id){
      owner.array.fill(id,firstVertex,nLimb);
      changed(owner,firstVertex,nLimb);
    }
  }
  function studentOrigin(x,y,z){
    if(nLimb)endStudent();
    slot=nLimb?slot+1:0;
    firstVertex=nLimb;
    const i=3*slot;
    origins[i]=x;origins[i+1]=y-limbBase;origins[i+2]=z;
    ox=origins[i];oy=origins[i+1]+limbBase;oz=origins[i+2];
  }
  function finishLimbs(){
    if(!nLimb)return;
    endStudent();
    previousVertices=nLimb;
    flush(owner);
    limbs.count=1;
    limbGeo.setDrawRange(0,nIndex);
    upload(limbPos,nLimb);upload(limbNormal,nLimb);
    flush(limbColor);flush(limbIndex);
  }
  // Eight vertices make a curved band. Fit the patterns just once, then
  // transform them into the same indexed buffer as sleeves and shoes.
  function band(points){
    const t=new Float32Array(8*6),p=points.map(v=>new T.Vector3(...v));
    const u=new T.Vector3(),v=new T.Vector3();
    for(let i=0;i<8;i++){
      const row=i&~1;
      u.subVectors(p[row+1],p[row]);
      v.subVectors(p[i<6?i+2:i],p[i>=2?i-2:i]).cross(u).normalize();
      p[i].toArray(t,6*i);
      v.toArray(t,6*i+3);
    }
    return t;
  }
  function sew(frame,t,c,side=1,w=1,h=1,d=1,dy=0){
    const m=frame.elements,p=limbPos.array,n=limbNormal.array,colors=limbColor.array,idx=limbIndex.array;
    const tone=tint(c),r=(255*tone.r+.5)|0,g=(255*tone.g+.5)|0,b=(255*tone.b+.5)|0;
    const first=3*nLimb;
    if(colors[first]!==r||colors[first+1]!==g||colors[first+2]!==b){
      changed(limbColor,nLimb,nLimb+8);
      for(let i=first;i<first+24;i+=3){
        colors[i]=r;colors[i+1]=g;colors[i+2]=b;
      }
    }
    const reverse=side<0?1:0,tx=m[12]-ox,ty=m[13]-oy,tz=m[14]-oz;
    for(let k=0;k<8;k++){
      const i=(k^reverse)*6,j=first+3*k;
      const x=t[i]*w*side,y=t[i+1]*h+dy,z=t[i+2]*d;
      const a=t[i+3]*side,l=t[i+4],f=t[i+5];
      p[j]=(m[0]*x+m[4]*y+m[8]*z+tx)*units;
      p[j+1]=(m[1]*x+m[5]*y+m[9]*z+ty)*units;
      p[j+2]=(m[2]*x+m[6]*y+m[10]*z+tz)*units;
      n[j]=110*(m[0]*a+m[4]*l+m[8]*f);
      n[j+1]=110*(m[1]*a+m[5]*l+m[9]*f);
      n[j+2]=110*(m[2]*a+m[6]*l+m[10]*f);
    }
    if(idx[nIndex]===nLimb&&idx[nIndex+1]===nLimb+2)nIndex+=18;
    else{
      changed(limbIndex,nIndex,nIndex+18);
      for(let i=nLimb;i<nLimb+6;i+=2){
        idx[nIndex++]=i;idx[nIndex++]=i+2;idx[nIndex++]=i+1;
        idx[nIndex++]=i+2;idx[nIndex++]=i+3;idx[nIndex++]=i+1;
      }
    }
    nLimb+=8;
  }
  const line=[new T.Vector3(),new T.Vector3(),new T.Vector3()];
  const axes=Array.from({length:6},()=>({x:new T.Vector3(),y:new T.Vector3(),z:new T.Vector3()}));
  const turn=new T.Quaternion(),centre=new T.Vector3();
  let quarter=0;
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
    // Divide the change of direction into four equal angles. This is
    // the parameter where the quadratic tangent bisects a.y and b.y.
    quarter=.5/(1+a.y.dot(b.y));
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
  // A pointed ring has separate normals around one position. Keep those
  // normals but index only the non-degenerate half of each quad.
  let pointed=false;
  function fan(fromPoint){
    const idx=limbIndex.array,prev=nLimb-sides;
    if(idx[nIndex]===nLimb&&idx[nIndex+1]===prev+(fromPoint?1:0)){
      nIndex+=3*sides;
      return;
    }
    changed(limbIndex,nIndex,nIndex+3*sides);
    for(let k=0;k<sides;k++){
      const next=(k+1)%sides;
      idx[nIndex++]=nLimb+k;
      idx[nIndex++]=prev+(fromPoint?next:k);
      idx[nIndex++]=(fromPoint?nLimb:prev)+next;
    }
  }
  // A station of 0 marks the wrist/ankle, 1 the hinge and 2 the root.
  // The slope gives an artist-set normal across the bevel of a cuff or shoe.
  function section(t,w,d,offset,c,gain=1,slope=0,axis=0,shape=roundRing,lateral=0,bend=0){
    const low=t<1,j=low?0:1;
    const {x,y,z}=axes[axis||(t===1?1:low?0:2)];
    if(bend){
      // A tangent curve rounds the joint without moving either target.
      const u=t-.5,v=1-u,r=bend*bodyScale;
      centre.copy(line[1]).addScaledVector(axes[0].y,-v*v*r).addScaledVector(axes[2].y,u*u*r);
    }else{
      centre.lerpVectors(line[j],line[j+1],t-j);
    }
    centre.addScaledVector(z,offset*bodyScale);
    if(lateral)centre.addScaledVector(x,lateral*bodyScale);
    centre.x=(centre.x-ox)*units;
    centre.y=(centre.y-oy)*units;
    centre.z=(centre.z-oz)*units;
    w*=bodyScale*units;d*=bodyScale*units;
    const p=limbPos.array,n=limbNormal.array,colors=limbColor.array,idx=limbIndex.array;
    const count=shape.n;
    const tone=tint(c),light=255*gain,norm=127/sqrt(shape.r2+slope*slope);
    const r=min(255,light*tone.r+.5)|0,g=min(255,light*tone.g+.5)|0,b=min(255,light*tone.b+.5)|0;
    const start=3*nLimb;
    const tail=start+3*(count-sides);
    if(colors[start]!==r||colors[start+1]!==g||colors[start+2]!==b||
       (tail!==start&&(colors[tail]!==r||colors[tail+1]!==g||colors[tail+2]!==b))){
      changed(limbColor,nLimb,nLimb+count);
      for(let i=start;i<start+3*count;i+=3){
        colors[i]=r;colors[i+1]=g;colors[i+2]=b;
      }
    }
    // The opposite half of every section shares its axial slope.
    const xs=shape.x,zs=shape.z,half=count>>1;
    const nx=slope*y.x,ny=slope*y.y,nz=slope*y.z;
    for(let k=0;k<half;k++){
      const u=xs[k],v=zs[k],a=w*u,h=d*v,i=start+k*3,j=i+half*3;
      const dx=a*x.x+h*z.x,dy=a*x.y+h*z.y,dz=a*x.z+h*z.z;
      p[i]=centre.x+dx;p[i+1]=centre.y+dy;p[i+2]=centre.z+dz;
      p[j]=centre.x-dx;p[j+1]=centre.y-dy;p[j+2]=centre.z-dz;
      const ax=u*x.x+v*z.x,ay=u*x.y+v*z.y,az=u*x.z+v*z.z;
      n[i]=(nx+ax)*norm;n[i+1]=(ny+ay)*norm;n[i+2]=(nz+az)*norm;
      n[j]=(nx-ax)*norm;n[j+1]=(ny-ay)*norm;n[j+2]=(nz-az)*norm;
    }
    // Adjacent frames typically have the same sleeves and trousers.
    // Only rebuild indices when a strip changes its number of stations.
    if(nLimb!==beginStrip){
      if(!w||pointed)fan(pointed);
      else if(idx[nIndex]===nLimb-count&&idx[nIndex+2]===nLimb)nIndex+=count*6;
      else{
        changed(limbIndex,nIndex,nIndex+count*6);
        for(let k=0;k<count;k++){
          const pt=nLimb+k,next=k===count-1?nLimb:pt+1;
          idx[nIndex++]=pt-count;idx[nIndex++]=next-count;idx[nIndex++]=pt;
          idx[nIndex++]=next-count;idx[nIndex++]=next;idx[nIndex++]=pt;
        }
      }
    }
    pointed=!w;
    nLimb+=count;
  }
  // A standing trouser starts as two moving tubes. Their inner columns
  // meet on a single front and back seam, while the outer columns ease
  // into the turned pelvis. Each row is one half of the waistband.
  const rise=[
    [[.074,.099],[.132,.068],[.161,.002],[.136,-.072],[.073,-.101],[.016,-.058],[0,0],[.016,.056]],
    [[.074,.104],[.135,.066],[.164,.001],[.137,-.082],[.073,-.112],[0,-.093],[0,0],[0,.081]],
    [[.074,.098],[.131,.062],[.159,.002],[.131,-.066],[.071,-.103],[0,-.105],[0,0],[0,.1]],
    [[.057,.068],[.101,.042],[.122,0],[.1,-.045],[.058,-.071],[0,-.079],[0,0],[0,.072]]
  ];
  const seamNormals=[[.367,.93],[.799,.601],[1,0],[.803,-.596],[.353,-.936],[0,-1],[-1,0],[0,1]];
  function inseam(body,s,row,y,mix){
    const m=body.elements,p=limbPos.array,n=limbNormal.array;
    for(let j=0;j<sides;j++){
      const k=(sides+j*s)%sides,i=(nLimb-sides+k)*3;
      const x=rise[row][j][0]*s,z=rise[row][j][1],b=j===6||j>4&&row>0?1:mix;
      const u=seamNormals[j][0]*s,v=seamNormals[j][1];
      for(let q=0;q<3;q++){
        const target=(m[q]*x+m[4+q]*y+m[8+q]*z+m[12+q]-(q===0?ox:q===1?oy:oz))*units;
        p[i+q]+=(target-p[i+q])*b;
        const normal=112*(m[q]*u+m[8+q]*v);
        n[i+q]+=(normal-n[i+q])*b;
      }
    }
  }
  function trouser(body,s,a,short,run,ride,covered){
    const c=a.leg,k=a.skin,cut=run?.364:.245;
    const width=a.pony?.951:1;
    // Ease from shin to thigh along a quadratic tangent at both ends.
    // The front edge follows the patella, the back tucks into the bend.
    const span=short&&!run?.065:.077+.016*(1-axes[0].y.dot(axes[2].y));
    if(short){
      section(-.018,.032,.035,0,lace,.8);
      section(.204,.039,.043,-.005,lace);
      section(.233,.041,.044,-.005,c,.91);
      section(.247,.038,.041,-.005,k,.87);
      section(.459,.047*width,.051,-.009,k);
      section(.635,.052*width,.056,-.01,k);
    }else{
      section(-.019,.033,.038,-.002,lace,.92);
      section(.094,.034,.039,-.004,lace,.93);
      section(.113,.044,.047,-.003,c,.69,-1.5);
      section(.13,.051,.051,-.003,c,.84,-.39);
      section(.181,.052,.053,-.004,c,1.04);
      section(.211,.048,.051,-.005,c,.847,.14);
      section(.363,.054*width,.059,-.009,c);
      section(.584,.06*width,.066,-.01,c);
    }
    const surface=short?k:c,r=(short?.045:.051)*width;
    section(.5,r+.003,r+.006,-.004,surface,.98,.042,0,roundRing,0,span);
    section(.5+quarter,r,r+.004,0,surface,short?1:.912,.066,3,roundRing,0,span);
    section(1,r+.001,r+.006,.004,surface,1.014,0,1,roundRing,0,span);
    section(1.5-quarter,r+.004,r+.009,.003,surface,1,-.065,4,roundRing,0,span);
    section(1.5,r+.011,r+.016,.002,surface,short?.92:.986,-.117,2,roundRing,0,span);
    if(short){
      section(1+cut-.014,.061,.068,0,k,.879,-.087);
      section(1+cut,.071,.073,0,a.accent,.74,-.8);
      section(1+cut+.022,.078,.081,0,a.accent);
      section(1+cut+.066,.077,.081,.002,c,.9);
    }else{
      section(1.36,.064,.074,.004,c);
      section(1.511,.071,.081,.005,c);
    }
    if(ride||a.seat){
      section(1.635,.079,.089,.006,c);
      section(1.84,.082,.095,0,c);
      section(1.99,.077,.084,-.003,c,.84,.25);
      section(2.088,.052,.058,-.003,c,.78,.74);
      section(2.13,0,0,0,c,.74,5);
    }else{
      const tuck=covered*1.63;
      section(1.644-.33*tuck,.079,.088,.004,c);
      section(1.77-.61*tuck,.081,.094,0,c);
      inseam(body,s,0,-.071-covered*.53,.237);
      section(1.871-tuck,.081,.097,0,c);
      inseam(body,s,1,-.035-covered*.54,.531);
      section(1.995-tuck,.08,.099,0,c,.974);
      inseam(body,s,2,.011-covered*.49,.877);
      section(2.158-tuck,.068,.089,0,c,.76);
      inseam(body,s,3,.083-covered*.45,1);
    }
  }
  function sneaker(foot,a){
    beginStrip=nLimb;
    upright(foot);
    line[0].setFromMatrixPosition(foot);
    line[1].copy(line[0]).addScaledVector(axes[5].y,bodyScale);
    const c=a.shoe;
    section(-.064,.046,.104,.055,c,.77,-.27,5,soleRing);
    section(-.058,.053,.117,.055,c,.93,.11,5,soleRing);
    section(-.039,.053,.116,.055,c,1,.22,5,soleRing);
    section(-.025,.052,.106,.045,c,1,.91,5,soleRing);
    section(-.02,.051,.08,.024,c,1,.86,5,soleRing);
    section(.013,.05,.064,.007,c,.97,.39,5,soleRing);
    section(.018,.047,.055,.002,c,.86,1.4,5,soleRing);
    section(.017,.029,.032,0,c,.74,4,5,soleRing);
  }
  function elbowRings(c,summer,scale){
    // Keep the curve clear of the sleeve edge, even on a raised arm.
    const length=line[1].distanceTo(line[2])/bodyScale;
    const span=summer?min(.077,.302*length):.087;
    for(let j=0;j<=4;j++){
      const f=j*.5-1,t=j===1?.5+quarter:j===3?1.5-quarter:.5+.25*j;
      const r=(summer?.034+.007*f*f+.002*f:.053+.006*f*f+.001*f)*scale;
      section(t,r,r+.003,f*.002,c,.97+.03*f*f,0,j===1?3:j===3?4:0,roundRing,0,span);
    }
  }
  function sleeve(a,coat,summer,winter,run,hand,wave,reveal,books,s,flex){
    const cloth=summer?a.skin:coat;
    if(books){
      // Fan the palm sideways into the underside of the book. The
      // knuckles stay flat as the wrist turns out over the cuff.
      section(-.216,0,0,.017,hand,.84,-3,0,roundRing,-.027);
      section(-.19,.028,.013,.014,hand,.93,-.64,0,roundRing,-.026);
      section(-.134,.032,.017,.009,hand,1,0,0,roundRing,-.019);
      section(-.076,.029,.022,.002,hand,1,0,0,roundRing,-.008);
    }else if(run){
      // The palm ends at the metacarpals. Relaxed fingers wrap around
      // its front instead of disappearing into the heel of the hand.
      section(-.249,0,0,.001,hand,.86,-3,0,roundRing,.004*s);
      section(-.214,.019,.028,.002,hand,.98,-.39,0,roundRing,.004*s);
      section(-.153,.023,.034,.002,hand,1,0,0,roundRing,.003*s);
      section(-.072,.022,.031,0,hand);
    }else if(reveal>.01){
      const palm=.018+.016*wave,side=.034-.016*wave;
      const m=.684*reveal;
      const arc=flex*m;
      section(-.479*m,0,0,.001,hand,.86,-7,0,roundRing,.119*arc);
      section(-.407*m,palm*.856,side*.832,.001,hand,.97,-.53,0,roundRing,.102*arc);
      section(-.289*m,palm,side,0,hand,1,0,0,roundRing,.07*arc);
      section(-.151*m,palm*.895,side*.87,0,hand,1,0,0,roundRing,.033*arc);
    }
    if(summer){
      const cut=run?.507:.355;
      section(-.01,.0215,.026,0,hand,.992);
      section(.313,.029,.032,-.003,cloth,1,-.083);
      elbowRings(cloth,true,1);
      section(1+cut-.02,.045,.049,.002,cloth,.707);
      const edge=run||a.style===4?a.accent:a.style===5?0x33495f:lace;
      section(1+cut,.052,.055,0,edge,.725,-1.22);
      section(1+cut+.038,.058,.061,0,edge,1.061,-.183);
      section(1+cut+.067,.057,.061,0,coat,.794,.17);
    }else{
      const cuff=winter?a.bag:a.style%3?coat:a.accent,scale=winter?1.194:1;
      section(-.014,.023,.03,0,hand,.82);
      section(.006,.034*scale,.036*scale,0,cuff,.77,-1.09);
      section(.147,.039*scale,.043*scale,0,cuff,.94);
      section(.162,.044*scale,.047*scale,0,coat,.85,-.64);
      section(.25,.053*scale,.055*scale,-.001,coat);
      elbowRings(coat,false,scale);
      section(1.618,.063*scale,.067*scale,0,coat);
    }
    const r=winter?.08:summer?.061:.065;
    // One soft roll from the sleeve into the shoulder. The cap draws
    // inwards as it climbs so the shoulder seam follows the collarbone.
    section(1.763,r*.981,r*1.04,-.003,coat,.963,-.091);
    section(1.921,r,r*1.092,-.005,coat,.941,.087);
    section(2.036,r*.919,r*1.071,-.005,coat,.939,.558,0,roundRing,-s*.006);
    section(2.106,r*.704,r*.847,-.004,coat,.978,1.274,0,roundRing,-s*.019);
    section(2.147,0,0,-.003,coat,.96,5,0,roundRing,-s*.042);
  }
  const hand=new T.Matrix4(), child=new T.Matrix4(), scale=new T.Vector3(), euler=new T.Euler(0,0,0,'YXZ');
  const bones=Array.from({length:32},()=>new T.Matrix4());
  let at=0;
  function bone(parent,x,y,z,rx=0,ry=0,rz=0,size=1) {
    const out=bones[at++];
    if(!rx&&!rz){
      if(ry)out.makeRotationY(ry);else out.identity();
    }else if(!ry&&!rz)out.makeRotationX(rx);
    else if(!rx&&!ry)out.makeRotationZ(rz);
    else out.makeRotationFromEuler(euler.set(rx,ry,rz,'YXZ'));
    if(size!==1)out.scale(scale.set(size,size,size));
    out.setPosition(x,y,z);
    return parent?out.premultiply(parent):out;
  }
  // Cache the sRGB code per instance. Skip palette lookup and upload
  // until a change of wardrobe or draw order alters that slot.
  function dye(pool,j,c){
    if(pool.dyes[j]===c)return;
    pool.dyes[j]=c;
    pool.setColorAt(j,tint(c));
    changed(pool.instanceColor,j,j+1);
  }
  function emit(pool,matrix,c) {
    const i=pool.count;
    if(i>=pool.instanceMatrix.count)return;
    pool.setMatrixAt(i,matrix);
    if(pool.instanceColor)dye(pool,i,c);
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
    // The last row stays (0, 0, 0, 1) from the InstancedMesh constructor.
    if(pool.instanceColor)dye(pool,j,c);
    pool.count++;
  }
  // Compose the local YXZ basis directly into the fixed-point rows.
  // Pitch is shared by the two arm axes, and only a few handlebars yaw.
  function rod(pool,parent,x,y,z,w,h,d,c,cx,sx,cz,sz,cy,sy){
    const j=pool.count;
    if(j>=pool.instanceMatrix.count)return;
    const p=parent.elements,m=pool.instanceMatrix.array,i=16*j;
    const xx=cz*w*32768,xy=sz*w*32768,yx=-sz*h*16384,yy=cz*h*16384,zy=-sx*d*32768,zz=cx*d*32768;
    for(let q=0;q<3;q++){
      const a=p[q],b=p[4+q],e=p[8+q];
      const r=a*cy-e*sy,v=e*cy+a*sy,yz=cx*b+sx*v;
      m[i+q]=r*xx+yz*xy;
      m[i+4+q]=r*yx+yz*yy;
      m[i+8+q]=b*zy+v*zz;
      const t=((a*x+b*y+e*z+p[12+q])*32768)|0;
      m[i+4*q+3]=t>>15;m[i+12+q]=t&32767;
    }
    m[i+15]=-1;
    dye(pool,j,c);pool.count++;
  }
  function part(pool,parent,x,y,z,w,h,d,c,rx=0,ry=0,rz=0) {
    if(pool.packed){
      if(!rx&&!ry&&!rz){
        const j=pool.count;
        if(j>=pool.instanceMatrix.count)return;
        const p=parent.elements,m=pool.instanceMatrix.array,i=16*j;
        w*=32768;h*=16384;d*=32768;
        for(let q=0;q<3;q++){
          const r=p[q],u=p[q+4],v=p[q+8];
          m[i+q]=r*w;m[i+4+q]=u*h;m[i+8+q]=v*d;
          const t=((r*x+u*y+v*z+p[12+q])*32768)|0;
          m[i+4*q+3]=t>>15;m[i+12+q]=t&32767;
        }
        m[i+15]=-1;dye(pool,j,c);pool.count++;
        return;
      }
      return rod(pool,parent,x,y,z,w,h,d,c,rx?cos(rx):1,rx?sin(rx):0,
        rz?cos(rz):1,rz?sin(rz):0,ry?cos(ry):1,ry?sin(ry):0);
    }
    if(!rx&&!ry&&!rz)return place(pool,parent,x,y,z,w,h,d,c,null);
    if(!ry&&!rz)child.makeRotationX(rx);
    else if(!rx&&!rz)child.makeRotationY(ry);
    else if(!rx&&!ry)child.makeRotationZ(rz);
    else child.makeRotationFromEuler(euler.set(rx,ry,rz,'YXZ'));
    place(pool,parent,x,y,z,w,h,d,c,child.scale(scale.set(w,h,d)).elements);
  }
  function link(pool,parent,x1,y1,z1,x2,y2,z2,w,d,c,gap=0) {
    const x=x2-x1,y=y2-y1,z=z2-z1,k=sqrt(y*y+z*z),l=sqrt(k*k+x*x);
    // For YXZ with no yaw, the two normalized projections give the
    // pitch and roll basis directly. Retain the original pole convention.
    if(!k)return part(pool,parent,x1+x*.5,y1+y*.5,z1+z*.5,w,l+gap,d,c,atan2(z,y),0,-atan2(x,k));
    const a=child.elements,cx=y/k,sx=z/k,cz=k/l,sz=-x/l,h=l+gap;
    if(pool.packed)return rod(pool,parent,x1+x*.5,y1+y*.5,z1+z*.5,w,h,d,c,cx,sx,cz,sz,1,0);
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
  const irises=[0xa4663d,0x4c7d85,0x9e5a4b,0xb7813e,0x705875,0x875944];
  const hairShine=[0x513c4b,0x503e39,0x6b473e,0x47415c,0x7d5548,0x855a47];
  const ridges=[0x372e38,0x362b2a,0x4a302c,0x302a40,0x593930,0x634133];
  const hairTones=[0x2b2229,0x2a2322,0x3d2724,0x231f2e,0x4a3028,0x55352a];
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
    const tone=hairTones.indexOf(a.hair);
    a.sheen=hairShine[tone];a.ridge=ridges[tone];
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
    const d=[0],headings=[];let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
    for(let i=0;i<p.length;i++){
      const [x,z]=p[i],b=p[(i+1)%p.length];
      d.push(d[i]+Math.hypot(x-b[0],z-b[1]));
      headings.push(atan2(b[0]-x,b[1]-z));
      x0=min(x0,x);x1=max(x1,x);z0=min(z0,z);z1=max(z1,z);
    }
    const length=d[p.length];
    if(length<18)return;
    return {d,p,length,x0,x1,z0,z1,headings};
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
    part(spar,front,0,1.04,.464,.025,.306,.025,metal,0,0,PI/2);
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
  const bendPoint=[0,0];
  function hinge(y,z,p,q,first,second,bend,walking=false) {
    const v=p-y,w=q-z,d2=max(.0001,v*v+w*w);
    const u=(d2+first*first-second*second)/(2*d2);
    let h=first*first/d2-u*u;
    // Ease into heel strike with a little flexion. Join the ordinary
    // two-link result tangentially so the knee never snaps through.
    if(walking&&h<.015)h=.0036+max(0,h+.0078)**2/.0456;
    const b=bend*sqrt(max(0,h));
    bendPoint[0]=y+v*u+w*b;bendPoint[1]=z+w*u-v*b;
    return bendPoint;
  }
  // The central ridge and two tapered facets follow the parting. The
  // highlight is narrower than a lock and stops above the eyebrows.
  function lock(rows){
    const left=[],right=[],glint=[];
    for(const [x,y,z,w,h=0] of rows){
      const drop=min(.008,.45*w);
      left.push([x-w,y,z-drop+h],[x,y,z]);
      right.push([x,y,z],[x+w,y,z-drop-h]);
    }
    // A tapered filament follows the ridge, turning towards the temple.
    for(const t of [.061,.379,.527,.923]){
      const [x,y,z,w,h=0]=rows[1].map((v,i)=>v+(rows[2][i]-v)*t);
      const g=.081*sin(PI*(t-.061)/.862),shift=.096-.21*t+.037*sin(PI*t);
      glint.push([x+(shift-g)*w,y,z+.0019-g*(.008-h)],[x+(shift+.007)*w,y,z+.0019]);
    }
    // Match the crown normals at each root and let the two facets
    // part towards the tips, so the highlight runs down a curved lock.
    function section(points){
      const t=band(points),n=new T.Vector3(),plane=new T.Vector3();
      for(let i=0;i<t.length;i+=6){
        n.set(t[i],.87*(t[i+1]-.052),t[i+2]+.008).normalize();
        n.lerp(plane.fromArray(t,i+3),.28+.46*smooth((.123-t[i+1])/.121));
        n.normalize().toArray(t,i+3);
      }
      return t;
    }
    return [section(left),section(right),section(glint)];
  }
  // Leave a high part over the brows on short cuts. The long fringe
  // breaks in two over the bridge and continues into curled sidelocks.
  const parting=lock([[-.044,.137,.058,.026,-.009],[-.015,.095,.114,.044,-.004],
    [.004,.057,.12,.039,.004],[.046,.024,.101,.0003]]);
  const sweep=lock([[.021,.14,.062,.018,.004],[.042,.094,.109,.029,.009],
    [.055,.044,.104,.022,.013],[.075,.013,.077,.0003]]);
  const centreLock=lock([[-.034,.145,.061,.018,-.009],[-.018,.094,.118,.033,-.006],
    [-.005,.045,.119,.025,-.001],[.016,.022,.107,.0003]]);
  const temple=lock([[.058,.129,.052,.016,.014],[.081,.074,.083,.023,.023],
    [.089,.011,.069,.014,.022],[.083,-.044,.048,.0003]]);
  const tendril=lock([[.071,.09,.067,.011,.008],[.079,.033,.084,.012,.011],
    [.081,-.029,.071,.009,.012],[.069,-.071,.051,.0003]]);
  const sideSweep=lock([[-.051,.132,.043,.012,-.006],[-.014,.104,.103,.037,-.004],
    [.037,.072,.107,.029,.014],[.081,.026,.066,.0003]]);
  const quiff=lock([[-.027,.135,.05,.018,-.009],[.002,.098,.113,.032,.003],
    [.016,.065,.122,.024,.01],[.045,.024,.097,.0002]]);
  const flick=lock([[.009,.136,.071,.012,.001],[.021,.092,.119,.017,.003],
    [.034,.051,.116,.016,.004],[.027,.023,.103,.0002]]);
  function fringe(head,a,side,phase){
    const scallop=a.style===2||a.style===5,part=a.style%3===1;
    const lift=.037*sin(phase-.43);
    function strand(t,s,shine=false){
      // Loose ends swing just past the temple. Hold the parting still.
      const w=t===tendril?1+s*lift:1;
      sew(head,t[0],a.hair,s,w);
      sew(head,t[1],shine||t===tendril?a.ridge:a.hair,s,w);
      if(shine)sew(head,t[2],a.sheen,s);
    }
    strand(scallop?(a.pony?centreLock:quiff):part?sideSweep:parting,side,true);
    strand(sweep,-side,true);
    strand(part?quiff:scallop?sweep:sideSweep,side,!scallop);
    if(a.style===2||a.style===3)strand(flick,side,true);
    for(const s of [-1,1]){
      strand(temple,s);
      if(a.pony&&a.style!==4)strand(tendril,s);
    }
  }
  // The arc, width of the iris opening and smile share a hairstyle
  // variant. These small differences need no new instances per face.
  const angledBrow=band([
    [.015,.012,.101],[.015,.014,.101],[.032,.015,.098],[.032,.0188,.098],
    [.044,.016,.093],[.044,.019,.093],[.058,.013,.084],[.058,.0135,.084]
  ]);
  const browLine=band([
    [.017,.014,.101],[.017,.0155,.101],[.031,.0165,.098],[.031,.0198,.098],
    [.044,.016,.093],[.044,.0188,.093],[.057,.0127,.085],[.057,.0131,.085]
  ]);
  const lipLine=band([
    [0,-.0688,.102],[0,-.0657,.102],[.007,-.0685,.1016],[.007,-.0661,.1016],
    [.014,-.0671,.1007],[.014,-.0653,.1007],[.019,-.0634,.099],[.019,-.063,.099]
  ]);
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
    part(level===1&&distant?midFace:cheeks,head,0,0,0,.187,.238,.205,skin);
    const lid=season===3&&!ride?(a.style===0?a.bag:a.parka):ride?a.bike:(a.style&1?a.coat:a.bag);
    // Keep short hair inside every cap, including the shallow summer
    // crown. The separate ponytail or side locks start below the rim.
    if(cap){
      part(egg,head,0,.037,-.018,.198,.163,.191,hair,-.087);
      part(egg,head,0,-.021,-.064,.179,a.pony?.193:.155,.095,hair);
    }else{
      const highPart=a.style%3===1;
      part(shape,head,0,highPart?.079:.076,-.013,.225,highPart?.164:.171,.243,hair,-.018);
      part(shape,head,0,.015,-.06,.196,a.pony?(a.style===4?.211:.251):.188,.145,hair,-.061);
    }
    if(cap){
      if(level===0&&!ride){
        const sign=a.style&1?1:-1;
        for(const t of [sweep,parting])for(let i=0;i<2;i++){
          sew(head,t[i],hair,t===sweep?-sign:sign,1,.412,.993,.003);
        }
      }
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
          link(spar,head,0,.05,.126,.063*s,.05,.101,.012,.013,ink,.003);
          link(spar,head,.063*s,.05,.101,.101*s,.05,.034,.012,.013,ink,.004);
          link(spar,head,.01*s,.099,.119,.053*s,.113,.098,.01,.008,lace,.002);
          link(spar,head,.098*s,.046,.031,.086*s,-.049,.036,.007,.01,ink);
          link(spar,head,.086*s,-.049,.036,.049*s,-.089,.047,.007,.01,ink,.002);
          link(spar,head,.049*s,-.089,.047,.023*s,-.096,.057,.008,.01,ink,.002);
          link(spar,head,.023*s,-.096,.057,0,-.099,.062,.008,.01,ink,.001);
        }
      }else if(season===3){
        part(shape,head,0,.055,-.006,.24,.068,.274,lid);
        if(level===0){
          part(crown,head,0,.044,-.006,.243,.026,.277,a.accent);
          part(rounded,head,.049,.055,.121,.029,.023,.008,0xcfa776,-.04,.428);
          part(rounded,head,.052,.055,.125,.015,.006,.004,0x725340,-.04,.428);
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
      if(level!==0){
        part(egg,head,-.037*sign,.081+lift,.058,.138,.079,.085,hair,-.17,-.29*sign,.449*sign);
        part(egg,head,.057*sign,.077,.051,.086,.078,.088,hair,.038,.389*sign,-.56*sign);
      }else{
        fringe(head,a,sign,phase);
        for(const s of [-1,1])part(egg,head,.081*s,.044,.022,.056,.114,.097,hair,.034,.29*s,.056*s);
        if(a.pony&&a.style===4){
          for(let j=0;j<2;j++)part(rounded,head,.077,.054+j*.011,.086,.033,.006,.008,j?lace:a.accent,0,.78,-.32);
        }
      }
    }
    if(a.pony){
      if(a.style===0||a.style===2){
        const bob=a.style===2;
        for(const s of [-1,1])part(egg,head,.071*s,cap?-.051:bob?-.021:-.061,-.048,
          .076,cap?.192:bob?.203:.258,.16,hair,(bob?.115:-.09)+.064*sin(phase-.6),0,s*(bob?-.072:.116));
      }else if(a.style===4&&!cap)part(egg,head,0,.136,-.081,.104,.094,.105,hair);
      else {
        part(egg,head,0,.024,-.132,.075,.087,.092,a.accent);
        part(egg,head,.023*sin(phase),-.076,-.159,.087,.217,.082,hair,.289+.148*cos(phase*2),0,.182*sin(phase));
      }
    }
    if(level!==0){
      for(const s of [-1,1])part(egg,head,s*.035,-.011,.085,.023,.014,.008,hair,0,.52*s);
      return;
    }
    // Brows, lids and the smile follow the same greeting. Vary the
    // blink period without consuming the seeded route generator.
    const beat=(clock+a.phase)%(3.32+.19*a.style);
    const blink=smooth(1-abs(beat-.095)/.095);
    const smile=max(a.wave||0,chat*.78),lift=smile*.0018;
    const eyeH=(a.style===1?.931:a.style===3?.854:a.style===5?.902:round?1.06:1)*(1-.88*blink);
    part(eyes,head,0,-.012+lift,0,1,eyeH,1,irises[a.style]);
    const frame=a.style%2?ink:0x724832;
    if(winterEye&&!ride)exhale(head,a,clock,run);
    for(const s of [-1,1]){
      part(egg,head,s*.091,-.015,.004,.03,.049,.032,skin,.043,.162*s);
      part(joint,head,s*.099,-.015,.016,.011,.024,.012,a.skin===skins[4]?0x955d51:0xe29a80);
      sew(head,a.style%2?angledBrow:browLine,hair,s,1,1,1,lift);
      if(a.eyeglass){
        part(glasses,head,s*.038,-.009,.1,.068,.049,.06,frame,0,.27*s);
        link(spar,head,s*.07,-.003,.093,s*.094,.003,.049,.005,.005,frame,.002);
        link(spar,head,s*.094,.003,.049,s*.099,.006,.001,.005,.005,frame,.002);
        part(spar,head,s*.07,-.003,.093,.008,.007,.007,0xe1bc7a);
      }
      sew(head,lipLine,0x8a4245,s,(round?.815:.904)+.13*smile,1,1,lift*.22);
    }
    if(chat>.03)part(egg,head,0,-.068,.1015,.021,.002+chat*.005*(1+sin(clock*11+a.phase)),.004,0x7f3f3a);
    if(a.eyeglass)part(rounded,head,0,-.004,.108,.021,.004,.008,frame);
  }
  function parkaHem(a){
    return a.role===WALK&&!a.seat?(a.style%2?.026:a.style===4?.067:.094):0;
  }
  // Project each pattern onto the actual shirt, including the curves at the
  // chest and waist. Widths are fractions of the local girth.
  function front(rows,lift=.003,back=false){
    const p=shell.geometry.attributes.position;
    function project(u,y,fold){
      const unit=(y-.257)/.556;
      let lo=0;
      while(lo+2*columns<p.count&&unit>p.getY(lo+columns))lo+=columns;
      const f=clamp((unit-p.getY(lo))/(p.getY(lo+columns)-p.getY(lo)));
      const x=i=>p.getX(lo+i)*(1-f)+p.getX(lo+columns+i)*f;
      const z=i=>{
        const j=lo+(back?columns/2-i-1:i);
        return p.getZ(j)*(1-f)+p.getZ(j+columns)*f;
      };
      const r=abs(u)*x(2),j=r<x(1)?0:1;
      const depth=z(j)+(z(j+1)-z(j))*clamp((r-x(j))/(x(j+1)-x(j)));
      return [.36*x(2)*(back?-u:u),y,.235*depth+(back?-lift:lift)+fold];
    }
    const points=[];
    for(const [a,y,b,h=y,fold=0] of rows)points.push(project(a,y,fold),project(b,h,fold));
    return band(points);
  }
  const crest=front([[.286,.397,.62],[.29,.368,.617],[.312,.343,.593],[.44,.328,.465]],.005);
  const enamel=front([[.325,.391,.574],[.328,.368,.57],[.353,.348,.549],[.44,.337,.464]],.006);
  const initial=front([[.425,.385,.451],[.385,.37,.502],[.412,.368,.466],[.425,.348,.431]],.008);
  const drawstring=front([[.218,.501,.261],[.194,.449,.235],[.201,.407,.241],[.218,.366,.255]],.005);
  const blouseFold=front([[.212,.519,.564,.52,.003],[.168,.497,.57,.493,.004],[.108,.472,.427,.455,.006],[.029,.449,.219,.443]],.009);
  const placket=front([[-.109,.513,.109],[-.058,.489,.058],[-.049,.444,.049],[-.045,.408,.045]],.005);
  const lapel=front([[.102,.518,.36,.514,.004],[.038,.496,.348,.493,.007],[.161,.474,.332,.465,.004],[.326,.44,.335,.44]],.011);
  const collar=front([[.36,.514,.64,.509,.004],[.348,.493,.59,.491,.007],[.332,.465,.464,.462,.004],[.335,.44,.34,.441]],.011);
  const slash=front([[.439,.177,.496],[.542,.144,.6],[.652,.106,.71],[.75,.09,.804]],.009);
  const zipper=front([[-.027,.515,.027,.515,.01],[-.024,.487,.024,.487,.004],[-.025,.427,.025],[-.026,.374,.026]],.007);
  const midZip=front([[-.026,.374,.026],[-.026,.326,.026],[-.03,.249,.03],[-.03,.185,.03]],.004);
  const lowerZip=front([[-.03,.185,.03,.185,-.005],[-.03,.12,.03],[-.03,.079,.03],[-.03,.036,.03]],.009);
  const undershirt=front([[-.346,.517,.346],[-.268,.474,.268],[-.157,.428,.157],[-.032,.385,.032]],.008);
  const necktie=front([[-.082,.505,.082],[-.051,.477,.051,.477,.004],[-.091,.344,.091,.344,.001],[-.004,.322,.004]],.012);
  const tieKnot=front([[-.117,.518,.117],[-.108,.507,.108,.507,.004],[-.074,.483,.074,.483,.003],[-.06,.481,.06]],.017);
  const tiePin=front([[-.071,.412,-.07,.418],[-.038,.415,-.038,.421],[.038,.423,.038,.429],[.07,.426,.07,.432]],.017);
  const knot=front([[-.031,.503,.031],[-.077,.495,.077,.495,.011],[-.065,.481,.065,.481,.009],[-.025,.475,.025]],.022);
  const ribbon=front([[.015,.5,.312,.508],[.019,.492,.39,.494,.011],[.022,.483,.38,.47,.002],[.036,.477,.321,.458,.008]],.014);
  const stream=front([[-.019,.486,.114],[.008,.449,.157,.454,.003],[.071,.42,.246,.431,.008],[.133,.393,.278,.412]],.01);
  const stripe=front([[0,.305,0,.33],[.36,.334,.36,.36],[.831,.379,.831,.401],[.984,.393,.984,.415]],.008);
  const stripeEdge=front([[0,.29,0,.299],[.36,.319,.36,.327],[.831,.363,.831,.372],[.984,.376,.984,.385]],.008);
  const sidePanel=front([[.939,.338,.989],[.842,.206,.982],[.849,.143,.976],[.878,.092,.968]],.013);
  // Drape both numbers along the shirt so the rear patch stays close
  // even when the runner leans forward and the waist curves inward.
  function raceNumber(back){
    const patch=(rows,lift)=>front(rows,lift,back);
    const bib=patch([[-.328,.271,.328],[-.342,.249,.342],[-.352,.205,.352],[-.315,.168,.315]],.004);
    const band=patch([[-.326,.273,.326],[-.328,.267,.328],[-.33,.261,.33],[-.332,.255,.332]],.006);
    const digits=[-.134,.134].map(x=>[
      patch([[x-.032,.241,x+.032],[x-.054,.231,x+.032],[x-.032,.227,x+.032],[x-.032,.181,x+.032]],.006),
      patch([[x-.08,.241,x+.08],[x-.08,.229,x+.076],[x+.011,.228,x+.073],[x-.076,.181,x-.004]],.006)
    ]);
    return {bib,band,digits};
  }
  const racePanels=[raceNumber(false),raceNumber(true)];
  function embroidery(body,a,coat,wide,depth,summer,run,ride){
    const jersey=run||a.style===4,zip=a.style===1||ride;
    const trim=a.accent,thread=coat===0xede9e1||coat===0xf1f0e6?ink:lace;
    const w=wide/.36,d=depth/.235;
    if(jersey){
      for(const s of [-1,1]){
        sew(body,stripe,thread,s,w,1,d);
        sew(body,stripeEdge,trim,s,w,1,d);
        sew(body,sidePanel,a.leg,s,w,1,d);
      }
      if(run)for(const {bib,band,digits} of racePanels){
        sew(body,bib,lace,1,w,1,d);sew(body,band,ink,1,w,1,d);
        sew(body,digits[0][a.style&1],ink,1,w,1,d);
        sew(body,digits[1][(a.style>>1)&1],ink,1,w,1,d);
      }
    }else{
      if(zip){
        for(const s of [-1,1])sew(body,slash,a.bag,s,w,1,d);
        sew(body,zipper,a.bag,1,w,1,d);sew(body,midZip,a.bag,1,w,1,d);sew(body,lowerZip,a.bag,1,w,1,d);
        if(!summer&&!ride)sew(body,undershirt,lace,1,w,1,d);
      }else if(summer&&a.style!==3){
        // A rolled bow or a folded tie sits between the two lapels.
        const scarf=a.pony&&a.style===2,tie=!a.pony&&a.style===5;
        const plum=a.bag===0xbe9e65||a.bag===0x978067;
        const bow=plum?0x763856:0xa43958;
        sew(body,scarf?knot:tie?necktie:placket,scarf?0xdda650:tie?0x385878:thread,1,w,1,d);
        if(tie){
          sew(body,tieKnot,0x29445d,1,w,1,d);
          sew(body,tiePin,0xe5be85,1,w,1,d);
        }
        for(const s of [-1,1]){
          if(scarf)sew(body,blouseFold,0xdce1db,s,w,1,d);
          sew(body,scarf?stream:lapel,scarf?(plum?0x562946:0x802943):tie?0x49647d:thread,s,w,1,d);
          sew(body,scarf?ribbon:collar,scarf?bow:tie?0x3b546b:thread,s,w,1,d);
        }
      }else{
        for(const s of [-1,1])sew(body,slash,a.bag,s,w,1,d);
      }
      sew(body,crest,thread,1,w,1,d);
      sew(body,enamel,a.bag,1,w,1,d);
      sew(body,initial,trim,1,w,1,d);
    }
  }
  // The sternocleidomastoid flares into the shoulder below the collar.
  // Keep a little occlusion at the seam and under the jaw as it turns.
  function neckline(body,a,collar,crew){
    const m=body.elements,slim=a.pony?.927:1;
    bodyScale=sqrt(m[0]**2+m[1]**2+m[2]**2);
    upright(body);
    line[0].set(0,.5,.017).applyMatrix4(body);
    line[1].set(0,.65,.02).applyMatrix4(body);
    beginStrip=nLimb;
    if(collar){
      // A crew neck sits lower than an anorak. The ribbing turns into
      // the neckline on a shared edge, with no skin poking through it.
      section(.085,.091,.072,-.012,collar,.71,-.84,5,collarRing);
      const {x,y,z}=axes[5];
      z.addScaledVector(y,crew?-.342:-.269).normalize();
      y.crossVectors(z,x);
      const fold=crew?0:.07;
      section(.244+fold,.102,.092,-.005,collar,.643,-.99,5,collarRing);
      section(.264+fold,.102,.091,-.005,collar,.995,.176,5,collarRing);
      section(.301+fold,.087,.08,-.005,collar,1,1.49,5,collarRing);
      section(.315+fold,.083,.075,-.006,collar,.825,1.96,5,collarRing);
      section(.325+fold,.078,.068,-.006,a.skin,.737,1.21,5,collarRing);
      section(.407+fold*.6,.054*slim,.053,-.003,a.skin,.952,.625,5,collarRing);
      upright(body);
    }else section(.21,.072,.064,.002,a.skin,.74,-.4,5,collarRing);
    section(.514,.044*slim,.044,-.003,a.skin,.918,.31,5,collarRing);
    section(.657,.04*slim,.043,-.004,a.skin,.644,-.03,5,collarRing);
    section(.965,.056*slim,.055,-.004,a.skin,.533,-.32,5,collarRing);
  }
  function outfit(body,a,level,season,phase,ride,run){
    const winter=season===3,lightWear=run||season===1;
    const coat=winter?a.parka:lightWear&&!run&&a.style===5?0xede9e1:a.coat,bag=a.bag,trim=a.accent;
    const wide=(a.pony?.344:.373)+(winter&&!run?.053:lightWear?0:.009);
    const hem=winter?parkaHem(a):0;
    const insulated=winter&&!run&&a.style!==1&&a.style!==4&&level===0;
    const tall=winter&&!run&&!insulated?.067:0;
    part(insulated?quilt:level===2&&distant?farCoat:shell,body,0,.257-(hem+tall)*.5,0,wide,.556+hem+tall,lightWear?.22:winter?.289:.249,coat);
    if(level===2){
      // Spend the single tapered piece on the jawline at a distance.
      // The neck and crown can share the template used by the limbs.
      part(spar,body,0,.546,.012,.09,.165,.094,a.skin);
      part(joint,body,0,.7,.027,.18,.218,.199,a.skin);
      part(spar,body,0,.794,.007,.185,ride?.157:.122,.206,ride?a.bike:winter&&a.style===0?bag:a.hair);
      if(a.gear===1)part(rounded,body,0,.22,-.168,.268,.393,.139,bag);
      return;
    }
    const polo=season===1&&!run&&!ride&&a.style%3!==1&&a.style!==3;
    const collar=run?trim:polo?a.style===5?0x33495f:lace:season===1&&!ride&&a.style===3?lace:coat;
    if(level===0)neckline(body,a,winter&&!run?0:collar,lightWear);
    else part(joint,body,0,.573,.021,.104,.162,.107,a.skin);
    if(winter&&!run){
      const scarf=a.style===0||a.style===5;
      // A folded anorak hood or a loose woollen scarf. The longer end
      // sways slightly as the shoulders twist, staying clear of the face.
      if(!scarf)part(egg,body,0,.458,-.112,.363,.194,.219,coat,.257);
      part(level===0?egg:joint,body,0,.495,.011,.313,.138,.301,scarf?trim:coat,.052);
      if(scarf){
        const swing=.124+.047*sin(phase-.6);
        part(rounded,body,.045,.367,.153,.097,.271,.024,trim,-.078,0,swing);
        part(rounded,body,-.038,.418,.154,.092,.175,.031,trim,-.044,0,-.155);
        if(level===0){
          for(const y of [.255,.277])part(rounded,body,.045+(.367-y)*swing,y,.174,.097,.011,.009,bag,0,0,swing);
          for(let j=-2;j<=2;j++)part(spar,body,.045+.14*swing+j*.017,.22+j*.017*swing,.168,.009,.035,.01,trim,-.14,0,swing);
        }
      }else if(level===0){
        for(const s of [-1,1]){
          link(spar,body,.057*s,.488,.13,.071*s,.35,.147,.007,.007,trim);
          part(spar,body,.071*s,.352,.148,.014,.029,.014,metal);
        }
      }
    }else{
      if(level!==0)part(joint,body,0,.542,.008,.194,.045,.166,collar,.202);
      if(!run&&season!==1&&a.style!==4){
        part(egg,body,0,.456,-.107,.281,.182,.188,coat,.181);
        if(level===0)for(const s of [-1,1]){
          sew(body,drawstring,lace,s,wide/.36,1,.249/.235);
          part(spar,body,.114*s*wide,.362,.126,.008,.015,.008,metal,-.151);
        }
      }
    }
    if(level===0&&(!winter||run))embroidery(body,a,coat,wide,lightWear?.22:.249,lightWear,run,ride);
    if(run){
      if(level!==0){
        part(rounded,body,0,.34,.094,wide*.688,.035,.037,trim);
        part(rounded,body,0,.254,-.088,.146,.115,.026,lace);
      }
    }else if((a.style===1||winter)&&(level!==0||winter)){
      part(rounded,body,0,.211-hem*.5,winter?.14:.115,.014,.451+hem,.035,bag);
      if(level===0&&winter){
        part(rounded,body,.006,.435,.155,.017,.045,.011,metal,0,0,.261);
        for(const s of [-1,1]){
          link(spar,body,.158*s,.041-hem*.47,.094,.096*s,.161-hem*.47,.135,.022,.018,bag);
          link(spar,body,.152*s,.036-hem*.47,.099,.091*s,.156-hem*.47,.141,.015,.013,coat);
        }
      }else if(level===0)for(const s of [-1,1])part(rounded,body,.107*s,.117,.091,.019,.129,.015,bag,.01,.59*s,-.456*s);
    }else if(level!==0){
      if(a.style===4){
        for(let i=0;i<3;i++)part(rounded,body,0,.311-i*.037,.094-i*.005,wide*(.68-i*.04),.019,.032,i===1?bag:trim);
      }else part(rounded,body,.074,.359,lightWear?.101:.114,.053,.045,.013,trim,.05,.305);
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
        const front=winter?.135:lightWear?.095:.103,x=.116*s;
        const end=(winter?.157:.121)*s,side=wide*(winter?.515:.412)*s;
        link(rounded,body,x,.403,-.148,x,.526,-front*.705,.044,.033,bag,.024);
        link(rounded,body,x,.526,-front*.705,x,.526,front*.542,.044,.034,bag,.027);
        link(rounded,body,x,.526,front*.542,x,.445,front,.044,.031,bag,.021);
        link(rounded,body,x,.445,front,end,.219,front*.873,.044,.022,bag,.018);
        // Wrap the waist without cutting through the jacket in a side view.
        link(spar,body,end,.219,front*.873,side,.194,.034,.024,.026,bag,.007);
        link(spar,body,side,.194,.034,side*1.03,.165,-.072,.024,.026,bag,.007);
        link(spar,body,side*1.03,.165,-.072,.138*s,.131,-.156,.024,.026,bag,.007);
        if(level===0)part(rounded,body,end*.72+x*.28,.282,front*.98,.047,.047,.019,metal);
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

  const shoePanel=band([
    [.05,-.004,-.029],[.051,-.018,-.029],[.052,-.019,.014],[.053,-.04,.014],
    [.052,-.024,.05],[.053,-.039,.05],[.052,-.028,.101],[.053,-.035,.101]
  ]);
  function legs(frame,body,a,level,season,s,hipY,hipZ,ankleY,ankleZ,toe,run,ride,sway=0){
    const short=(run&&season!==3)||(season===1&&a.style===4),x=s*(a.electric?.106:ride?.126:.093);
    const shift=sway*(ride?.36:.68);
    if(!ride)hipY+=s*shift*.32;
    // Pedal and bench targets are fixed in the world. Lengthen the
    // standing stride above the planted shoe without moving either foot.
    const knee=hinge(hipY,hipZ,ankleY,ankleZ,ride?.364:.39,ride?.361:.383,1,!ride&&!run);
    const ky=knee[0],kz=knee[1];
    const shape=level===2?spar:joint,shirt=short?a.skin:a.leg;
    if(level===0){
      limb(frame,x,ankleY,ankleZ,x*(ride?.909:.838)+shift*.32,ky,kz,x*.837+shift,hipY,hipZ);
      trouser(body,s,a,short,run,ride,season===3?parkaHem(a):0);
    }else link(shape,frame,x,ankleY,ankleZ,x,ky,kz,short?.096:.123,short?.103:.132,shirt,.074);
    if(level!==0&&(!short||level===2)){
      // The trouser leg emerges at the coat hem. Keeping its upper end
      // tucked behind the flap avoids a triangular break at toe-off.
      const covered=season===3?parkaHem(a):0;
      const end=covered?.043+covered:.012;
      link(shape,frame,x,ky,kz,x*.807+shift,hipY-end,hipZ,covered?.139:.154,covered?.146:.169,a.leg,.061);
    }
    if(level===2){
      part(spar,frame,x,ankleY-.045,ankleZ+.055,.106,.231,.098,a.shoe,PI/2+toe);
      return;
    }
    if(level===1&&short){
      const u=run?.364:.245,y=ky+(hipY-ky)*u,z=kz+(hipZ-kz)*u;
      link(joint,frame,x,ky,kz,x,y,z,.105,.114,a.skin,.055);
      link(joint,frame,x,y,z,x*.807+shift,hipY-.013,hipZ,.159,.166,a.leg,.057);
      link(joint,frame,x,ankleY,ankleZ,x,ankleY*.752+ky*.248,ankleZ*.752+kz*.248,.09,.097,lace,.025);
    }
    const foot=bone(frame,x,ankleY,ankleZ,toe);
    // A low toe box merges into a raised instep. The outsole and pedal
    // reference point remain the same on bicycles and electric scooters.
    if(level===1)part(rounded,foot,0,-.042,.055,.108,.06,.24,a.shoe,.075);
    part(rounded,foot,0,-.077,.055,soleWidth,.035,.243,run?a.accent:lace);
    if(level===0){
      sneaker(foot,a);
      const thread=a.shoe===lace||a.shoe===0xfbf8ef?a.bag:lace;
      sew(foot,shoePanel,thread,s);
      for(let i=0;i<3;i++){
        const y=.012-.0117*i,z=.063+.014*i;
        link(spar,foot,-.021,y+.001,z,.021,y-.001,z+.002,.005,.006,thread);
      }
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
  const palmFrame=new T.Matrix4();
  function fingers(s,reveal,wave,c,run,flex){
    const basis=axes[0],m=bodyScale*reveal;
    palmFrame.makeBasis(basis.x,basis.y,basis.z).scale(scale.set(m,m,m)).setPosition(line[0]);
    if(flex)palmFrame.multiply(child.makeRotationZ(flex));
    if(run){
      // Four curled phalanges and an opposing thumb follow the same
      // frame as the wrist throughout the forward and backward swing.
      for(let j=0;j<4;j++){
        const z=.014*(j-1.5),y=-.077+.0026*(j-2)**2,r=j===0?.018:.02;
        link(joint,palmFrame,s*.013,-.055,z,-s*.017,y,z,r,r,c,.015);
        link(spar,palmFrame,-s*.014,y+.005,z,-s*.012,-.044,z,.015,.015,c);
      }
      link(joint,palmFrame,-s*.011,-.023,.017,-s*.023,-.052,.025,.026,.025,c,.016);
      link(joint,palmFrame,-s*.022,-.046,.024,-s*.027,-.065,.004,.021,.02,c,.015);
      return;
    }
    const spread=.014+wave*.007,turn=.501+.499*wave;
    for(let j=0;j<4;j++){
      const f=j-1.5,u=f*spread,shorten=j===0?.018:j===1?.005:j===2?0:.008;
      const tip=-.114-.014*wave+shorten,width=j===0?.013:.0145;
      const curl=(.0095-.0019*f)*(1-wave);
      const x=-s*(curl+.863*u*turn),z=u*(1-wave)-.002*wave;
      const hinge=-.088-.005*wave+.53*shorten;
      link(spar,palmFrame,-s*(.002+.625*u*turn),-.051,z*.85,x,hinge+.003,z,width*.956,width*.956,c,.001);
      link(joint,palmFrame,x-s*(1.73*curl+.132*u*turn),tip,z-.009*wave,x,hinge+.009,z,
        width*1.042,width*1.042,c,.004);
    }
    const x=-s*(.024+.018*wave),z=.027-.036*wave;
    link(egg,palmFrame,-s*.011,-.026,.014-.017*wave,x,-.054,z,.026,.024,c,.015);
    link(joint,palmFrame,-s*(.032+.024*wave),-.078,z-.003-.006*wave,x,-.046,z,.019,.019,c,.005);
  }
  // A small foil label follows the angle of the hardback cover.
  const bookplate=band([
    [.192,.289,.206],[.192,.291,.103],[.193,.28,.208],[.193,.281,.103],
    [.194,.272,.208],[.194,.272,.103],[.195,.264,.205],[.195,.264,.105]
  ]);
  function arms(body,a,level,season,s,phase,angle,hipY,hipZ,run,ride,sway){
    const summer=season===1||(run&&season!==3),books=a.gear===2&&s===1;
    const winter=season===3&&!run,coat=winter?a.parka:summer&&!run&&a.style===5?0xede9e1:a.coat;
    const shape=level===2?spar:joint;
    const side=s*((a.pony?.152:.164)+(winter?.021:0));
    let elbow=s*((a.pony?.19:.203)+(winter?.024:0)),palm=s*(books?.197:ride?.216:run?.179:a.pony?.209:.226);
    const shoulderY=.467,shoulderZ=ride?.022:.004;
    let ey,ez,hy,hz;
    if(ride){
      // Solve the elbows after the fork turns and the torso sways.
      const pivot=a.electric?.424:.386,x=s*(a.electric?.216:.207);
      const z=(a.electric?.264:.454)-pivot,cs=cos(a.steer),sn=sin(a.steer);
      const dx=x*cs+z*sn-sway,dy=(a.electric?.993:1.04)-hipY,dz=pivot+z*cs-x*sn-hipZ;
      const y=dy*cos(angle)+dz*sin(angle),roll=.925*sway;
      palm=dx*cos(roll)+y*sin(roll);
      hy=y*cos(roll)-dx*sin(roll);hz=dz*cos(angle)-dy*sin(angle);
      [ey,ez]=hinge(shoulderY,shoulderZ,hy,hz,.298,.283,-1);
      // Leave the elbows slightly bent when the far grip turns away.
      ey=min(ey,.5*(shoulderY+hy)-.045);
      elbow+=s*.016;
    }else{
      const swing=books?.106+.034*cos(phase):run?.212+s*.749*cos(phase-.374):.143+s*(a.pony?.313:.368)*cos(phase-.266);
      // Let the elbow and wrist clear the side of the backpack on the
      // back swing. A little forearm lag keeps the return stroke loose.
      let bend=run?1.42:.364;
      if(run)palm+=s*(.022*max(0,sin(swing))-.063*max(0,-sin(swing)));
      else if(!books){
        const trail=smooth((swing-.06)/.386);
        elbow+=s*((a.pony?.019:.024)+.029*trail);
        palm+=s*.061*trail;
        bend+=.103*trail;
      }
      const fore=books?-1.291:swing-bend+s*(run?.127:.062)*sin(phase-.32);
      ey=shoulderY-.28*cos(swing);ez=shoulderZ-.28*sin(swing);
      hy=ey-.262*cos(fore);hz=ez-.262*sin(fore);
    }
    if(books&&level===0){palm=.218;hy=.114;hz=.208;}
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
      const length=sqrt((palm-elbow)**2+(hy-ey)**2+(hz-ez)**2);
      const y=.476+.012*cos(a.gesture*.5);
      hy+=(y+.237*cos(angle)-hy)*w;hz+=(.182-hz)*w+.143*lift;
      ey+=(y-ey)*w;ez+=(.123-ez)*w;
      elbow+=(-.37-elbow)*w-.079*lift;palm+=(-.37-.237*sin(angle)-palm)*w-.06*lift;
      // Preserve forearm length through the middle of the greeting.
      const dx=palm-elbow,dy=hy-ey,dz=hz-ez;
      const scale=(length*(1-w)+.244*w)/sqrt(max(.0001,dx*dx+dy*dy+dz*dz));
      palm=elbow+dx*scale;hy=ey+dy*scale;hz=ez+dz*scale;
    }
    const grasp=ride||books||drink||s===1&&(a.luggage||a.umbrella),handColor=season===3?a.bag:a.skin;
    // As the hand comes out to wave, reveal the glove past the pocket.
    const wave=s<0?a.wave:0,reveal=pocket?smooth(wave*6):1;
    // A delayed wrist follows the wave through both palm and fingers.
    const flex=wave?.256*wave*sin(a.gesture-.764):0;
    if(level===0){
      limb(body,palm,hy,hz,elbow,ey,ez,side,shoulderY,shoulderZ);
      sleeve(a,coat,summer,winter,run,handColor,wave,grasp?0:reveal,books,s,flex);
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
    if(level===0&&ride){
      // Wrap the fingers around the turning bar, with the thumb behind it.
      const tilt=a.steer+(a.electric?0:.18*s);
      part(joint,body,palm,hy+.012,hz-.008,.067,.046,.063,handColor,-.327);
      for(let i=0;i<4;i++){
        const dx=s*(i-1.5)*.014,x=palm+dx,z=hz-dx*tilt;
        const y=hy-.31*dx*tilt-.001*(i-1)*(i-1);
        link(joint,body,x,y-.008,z+.024,x,y+.028,z+.015,.016,.018,handColor,.005);
      }
      link(joint,body,palm-s*.037,hy-.017,hz,palm-s*.024,hy+.012,hz-.02,.02,.023,handColor,.015);
      return;
    }
    if(level!==0||grasp&&!books)part(egg,body,palm,grasp?hy:hy+(hy-ey)*.138,grasp?hz:hz+(hz-ez)*.138,
      (grasp?.068:.059)*reveal,(grasp?.089:.152)*reveal,.072*reveal,handColor,atan2(hz-ez,hy-ey));
    if(level===0&&!grasp)fingers(s,reveal,wave,handColor,run,flex);
    if(level===0&&grasp&&!books)part(egg,body,palm-.027*s,hy+.013,hz+.022,.027,.043,.029,handColor,-.616);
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
      // Bind the pages between two covers and let the lower corners
      // rest on the hand, with the thumb opposing the curled fingers.
      part(rounded,body,.148,.215,.128,.01,.205,.263,a.accent,-.092,0,.124);
      part(rounded,body,.171,.218,.129,.04,.196,.252,lace,-.092,0,.124);
      part(rounded,body,.193,.221,.129,.01,.205,.263,a.bag,-.092,0,.124);
      if(level===0){
        part(rounded,body,.17,.21,.006,.055,.204,.014,a.accent,-.092,0,.124);
        sew(body,bookplate,a.accent);
        part(egg,body,.196,.116,.246,.068,.034,.038,handColor,.29);
        link(egg,body,.219,.113,.209,.218,.14,.231,.03,.034,handColor,.034);
        link(joint,body,.217,.128,.224,.211,.166,.249,.02,.021,handColor,.007);
        for(let j=0;j<4;j++){
          const x=.165+.014*j,h=.151+.009*j-.004*j*j;
          link(joint,body,x+.011,.107,.24,x,.127,.264,.016,.018,handColor,.011);
          link(joint,body,x,.122,.264,x-.005,h,.258,.015,.017,handColor,.011);
        }
      }
    }
  }

  // Friends watching the lake sit *on* the board, with knees flexed
  // to reach the next tier. Reuse the same clothes, hair and pose batches
  // as the pedestrians; there is no separate material or traffic agent.
  function watchLake(a,level,clock,season){
    at=0;
    const {x,y,z,yaw}=a.seat,phase=clock*1.71+a.phase;
    if(level===0)studentOrigin(x,y+.19,z);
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
      legs(frame,body,a,level,season,s,hip,0,ay,az,0,false,false);
    }
  }

  function avatar(a,x,y,z,yaw,slope,level,clock,speed,season,cast=0,si=sin(yaw),co=cos(yaw)) {
    at=0;
    const ride=a.role===RIDE,run=a.role===RUN;
    if(level===0)studentOrigin(x,y+.84,z);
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
    const sn=si*sz,csz=co*sz;
    const ground=bones[at++].set(csz,0,sn,x, 0,sz,0,y+.012, -sn,0,csz,z, 0,0,0,1);
    const cs=slope?cos(slope):1,grade=slope?sin(slope)/cs:0;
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
    const body=bone(frame,sway,hipY,hipZ,angle,ride?0:(run?.159:.083)*cos(phase-.3),sway*.925);
    if(ride)part(joint,body,0,.022,0,.307,.146,.188,a.leg);
    else if(level!==0)part(level===2?spar:joint,body,0,.019,0,.143,.277,.166,a.leg,0,0,PI/2);
    outfit(body,a,level,season,phase,ride,run);
    if(level!==2)face(body,a,level,clock,season,ride,run,phase);
    if(shadow){
      castSun(shadow,run);
      penumbra(shadow,body,0,.024,0,0,.467,0,.533,.89*cast);
      penumbra(shadow,body,0,.616,.016,0,.779,.022,.27,.878*cast);
      if(a.umbrella)penumbra(shadow,body,.25,1.213,.158,.25,1.213,.158,1.321*(.18+.82*a.spread),.831*cast);
    }
    for(let s=-1;s<=1;s+=2){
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
      legs(frame,body,a,level,season,s,hipY,hipZ,ay,az,toe,run,ride,sway);
    }
  }

  // The wing tip follows the inner wing with a delayed, shallower stroke.
  const feathers=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
  function wing(name,segments){
    const p=[],c=[],geom=new T.BufferGeometry();
    for(const [points,color] of segments){
      p.push(...points);
      const {r,g,b}=tint(color);
      for(let i=0;i<points.length;i+=3)c.push(r,g,b);
    }
    geom.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geom.setAttribute('color',new T.Float32BufferAttribute(c,3));
    geom.computeVertexNormals();
    return batch(name,geom,104,feathers,false);
  }
  // Outer feathers share the wing-tip frame throughout the stroke.
  const wingA=wing('海鸥翼根',[
    [[0,0,-.1,.32,0,-.054,.302,0,.113,0,0,-.1,.302,0,.113,0,.01,.106],0xd8e0e6]
  ]);
  const wingB=wing('海鸥翼尖',[
    [[0,0,-.054,.236,-.013,-.113,.319,0,-.124,0,0,-.054,.319,0,-.124,.21,0,.044,0,0,-.054,.21,0,.044,-.018,0,.113],0xc3d1da],
    [[.21,0,.044,.319,0,-.124,.398,-.006,-.159,.21,0,.044,.398,-.006,-.159,.367,0,-.051],0x394c5b]
  ]);
  const wingFlip=new T.Matrix4().makeRotationZ(PI);
  const flocks=[
    [-9,21,94,64,44,7],[-370,-325,89,74,34,7],[-930,-410,123,82,42,5],
    [238,272,147,93,47,6],[91,-488,174,103,57,5],[-520,-135,133,99,61,5],
    [-3,83,33,35,13,3],[-359,-345,20,32,9,4],[203,276,30,61,12,4]
  ].map(([x,z,w,d,h,count])=>({x,z,w,d,y:B.g(x,z)+h,count,phase:rnd()*TAU}));
  function birds(ctx,clock,cull) {
    if(ctx.night>.72)return;
    for(const a of flocks){
      if((a.x-ctx.x)**2+(a.z-ctx.z)**2>(a.w+253)**2)continue;
      for(let i=0;i<a.count;i++){
        at=0;
        const theta=a.phase+(clock*8.6-i*2.26)/a.w;
        const X=a.w+sin(3.68*i)*i,Z=a.d+cos(3.68*i)*i;
        const x=a.x+X*cos(theta),z=a.z+Z*sin(theta),y=a.y+sin(clock*.497+i)+i*.77+(a.w<40?1.74:5)*cos(theta*2+i*.42);
        if((x-ctx.x)**2+(z-ctx.z)**2>255**2)continue;
        if(cull){
          bubble.center.set(x,y,z);
          if(!frustum.intersectsSphere(bubble))continue;
        }
        const heading=atan2(-X*sin(theta),Z*cos(theta));
        const frame=bone(null,x,y,z,.04,heading,-.132+.135*sin(theta*3+i*.23));
        const stroke=clock*16.72+i*2.731,effort=smooth(.442+sin(clock*.932+i*.64+a.phase));
        const white=0xecefeb;
        part(egg,frame,0,0,0,.119,.13,.379,white);
        part(egg,frame,0,.034,.144,.104,.102,.11,white);
        part(rounded,frame,0,-.009,-.187,.165,.028,.124,0xdcdedb,.047);
        part(joint,frame,0,.026,.212,.031,.093,.03,0xebae47,PI/2);
        const alpha=.16+effort*.44*sin(stroke),beta=-.337+.51*effort*sin(stroke-.738);
        for(let s=-1;s<=1;s+=2){
          const inner=bone(frame,0,0,0,0,0,alpha*s);
          const outer=bone(inner,.32*s,0,0,0,0,beta*s);
          // Mirror the wing via a half-turn about local Z (no negative instance scales).
          if(s<0){inner.multiply(wingFlip);outer.multiply(wingFlip)}
          emit(wingA,inner);emit(wingB,outer);
        }
      }
    }
  }

  // Collect local passers-by, cull before solving any poses, then draw nearest first.
  const candidates=[],projection=new T.Matrix4(),frustum=new T.Frustum(),bubble=new T.Sphere(new T.Vector3(),1.52);
  // Project the frustum side planes onto XZ before sampling terrain.
  // A nonnegative sum of two planes with opposite Y terms excludes
  // only points the sphere test already rejects, at *any* elevation.
  const leftClip=new T.Vector3(),rightClip=new T.Vector3();
  function groundClip(side,result){
    const n=side.normal;
    let other=side;
    for(const plane of frustum.planes)if(plane.normal.y*n.y<other.normal.y*n.y)other=plane;
    const m=other.normal;
    if(n.y!==0&&m.y*n.y>=0)return result.set(0,0,1);
    const b=n.y===0?0:-n.y/m.y;
    result.set(n.x+b*m.x,n.z+b*m.z,side.constant+b*other.constant+(1+b)*(bubble.radius+.001));
  }
  function outside(clip,c){
    return clip.x*(clip.x>0?c.x1:c.x0)+clip.y*(clip.y>0?c.z1:c.z0)+clip.z<0;
  }
  function locate(c,g,d,ctx,inView) {
    let l=g.segment||0;
    if(d<c.d[l]||d>=c.d[l+1]){
      let r=c.p.length;l=0;
      while(r>l+1){const m=(r+l)>>1;if(c.d[m]<=d)l=m;else r=m}
    }
    g.segment=l;
    const a=c.p[l],b=c.p[(l+1)%c.p.length];
    const t=(d-c.d[l])/max(.0001,c.d[l+1]-c.d[l]);
    const x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;
    const range=(x-ctx.x)**2+(z-ctx.z)**2;
    if(range>145**2)return;
    if(inView&&(leftClip.x*x+leftClip.y*z+leftClip.z<0||rightClip.x*x+rightClip.y*z+rightClip.z<0))return;
    const y=streetHeight(c,x,z),d2=range+(ctx.h-y-.85)**2;
    if(d2>145**2)return;
    bubble.center.set(x,y+.83,z);
    if(inView&&!frustum.intersectsSphere(bubble))return;
    const f=g.sample||(g.sample={});
    f.x=x;f.y=y;f.z=z;f.d2=d2;
    f.yaw=c.headings[l];
    return f;
  }
  // Steering queries each candidate several times. Outside the nearby
  // players' rectangle none of those queries can hit a student. Cats still
  // keep their own clearance, including when a student has left the room.
  let xMin,xMax,zMin,zMax;
  let carMinX,carMinZ,carMaxX,carMaxZ;
  function trafficBounds(){
    xMin=zMin=Infinity;xMax=zMax=-Infinity;
    carMinX=carMinZ=Infinity;carMaxX=carMaxZ=-Infinity;
    for(const c of B.traffic?.nearby||[]){
      carMinX=min(carMinX,c.x-11);carMaxX=max(carMaxX,c.x+11);
      carMinZ=min(carMinZ,c.z-11);carMaxZ=max(carMaxZ,c.z+11);
    }
    for(const p of B.traffic?.players||[]){
      xMin=min(xMin,p.x-3);xMax=max(xMax,p.x+3);
      zMin=min(zMin,p.z-3);zMax=max(zMax,p.z+3);
    }
  }
  function classmates(x,y,z,r){
    const cats=B.traffic?.cats;
    if(cats)for(const p of cats)if((x-p.x)**2+(z-p.z)**2<(r+.34)**2)return true;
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
    if(!cars||x<carMinX||x>carMaxX||z<carMinZ||z>carMaxZ)return false;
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
  function upload(a,n,first=0){
    if(!a||n===0)return;
    if(a.clearUpdateRanges){
      // A skipped render may still have a pending partial update.
      const pending=a.updateRanges?.[0];
      if(pending&&a.pendingEnd){
        const end=max(pending.start+pending.count,(first+n)*a.itemSize);
        pending.start=min(pending.start,first*a.itemSize);
        pending.count=end-pending.start;
      }else{
        a.clearUpdateRanges();
        a.addUpdateRange(first*a.itemSize,n*a.itemSize);
      }
    }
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
      groundClip(frustum.planes[0],leftClip);
      groundClip(frustum.planes[1],rightClip);
    }
    trafficBounds();
    watchPath(ctx,elapsed,carScene);
    // The water camera can see gulls above the main view. Keep every
    // flock for reflected frames and for callers without a camera.
    const mirrorPossible=typeof visualOptions==='undefined'||visualOptions?.reflections!==false;
    birds(ctx,elapsed,inView&&!mirrorPossible);
    for(const c of circuits){
      if(c.pavement&&arriving)continue;
      if(c.classes&&ctx.night>.55)continue;
      if(c.x0>ctx.x+146||c.x1<ctx.x-146||c.z0>ctx.z+146||c.z1<ctx.z-146)continue;
      const offscreen=inView&&(outside(leftClip,c)||outside(rightClip,c));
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
        if(offscreen)continue;
        const along=g.reverse?(g.shift+c.length-s%c.length)%c.length:(s+g.shift)%c.length;
        const f=locate(c,g,along,ctx,inView);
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
        f.sn=sin(f.yaw);f.cs=cos(f.yaw);
        f.vx=speed*f.sn;f.vz=speed*f.cs;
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
    const regularView=inView&&!photo;
    let total=0,high=0,medium=0;
    for(const f of candidates){
      if(total>=98)break;
      const co=f.cs,si=f.sn;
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
        distant=regularView&&f.d2>=close*close;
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
        avatar(a,x,y,z,f.yaw,slope,level,elapsed,f.speed,ctx.season,cast,si,co);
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
      distant=regularView&&d2>=close*close;
      watchLake(a,near?0:1,elapsed,ctx.season);
      total++;if(near)high++;else medium++;
    }
    // The main coat batch keeps every fold in the viewfinder
    // or whenever even one student is within the close-detail budget.
    const detailed=photo||high>0;
    shell.geometry.setDrawRange(detailed?0:completeCoat,detailed?completeCoat:distantCoat);
    finishLimbs();
    shadeMaterial.opacity=.36-.18*ctx.night;
    if(sun)upload(sunlight,shade.count);
    else if(hadSun)upload(sunlight,sunlight.count);
    for(const m of kit){
      m.visible=!!m.count;
      if(m===limbs)continue; // fixed translation; finishLimbs uploads the moving vertices
      upload(m.instanceMatrix,m.count);
      flush(m.instanceColor);
    }
  });
}
