// Pedestrians, riders, athletics and coastal gulls. All dimensions in metres.
// No individual Object3D hierarchies: bone transforms are recycled into a few instanced batches.

// Both instanced passers-by and the local skinned figure walk through
// the same tree shadows and lamp pools. Only the standalone studio uses
// its own portrait lighting. No new dynamic shadow maps are needed.
function campusClothingLight(material,crowd=false){
  if(crowd)material.defaultAttributeValues={campusPart:[0]};
  material.customProgramCacheKey=()=>crowd?'dut-crowd-4':'dut-students-3';
  material.onBeforeCompile=shader=>{
    for(const key of ['uSunMap','uSunMatrix','uShadowOn','uShadowPitch','uTap','uLow',
      'uReflection','uStreet','uMapSize','uNight','uIndoor','uSeason','uEvening','uSeasonTurn',
      'uLampSite','uLampTone','uGrain'])shader.uniforms[key]=uniforms[key];
    // portraitFinish attaches the portrait mask before compilation. The crowd,
    // cats and uniforms share this hook but have no such vertex channel.
    const portrait=!!material.defaultAttributeValues?.portraitPart;
    if(portrait||crowd)for(const key of ['uSun','uWeather','uFineLight'])shader.uniforms[key]=uniforms[key];
    const part=crowd?'varying float vCampusPart;\n':'';
    if(crowd){
      shader.vertexShader='attribute float campusPart;\n'+shader.vertexShader
        .replace('#include <color_vertex>',`#include <color_vertex>
          vCampusPart=campusPart==153.?3.:campusPart>150.?0.:campusPart>=149.?campusPart-146.:min(campusPart,2.);
          #ifdef USE_INSTANCING_COLOR
            // Locks carry fibre coordinates in the two unused tint channels.
            if(campusPart==151.||campusPart==153.)vColor.rgb=color.rgb;
            else if(campusPart==152.)vColor.rgb=color.rgb*(instanceColor.g>.43?.094:.887);
            else if(campusPart==150.)vColor.rgb=instanceColor.rgb*color.r;
            else if(campusPart>1.5&&campusPart<149.)vColor.rgb=color.rgb+instanceColor.rgb*((campusPart-2.)*.01);
          #endif`)
        .replace('#include <beginnormal_vertex>',`
          #ifdef USE_INSTANCING
            mat4 studentPose=instanceMatrix;
            if(studentPose[3].w<0.){
              // SNORM divides every component by 32767. That factor cancels
              // between the basis and its scale tag, but not for position.
              vec3 cell=round(vec3(studentPose[0].w,studentPose[1].w,studentPose[2].w)*32767.);
              float unit=(-1./32768.)/studentPose[3].w;
              studentPose[0]=vec4(studentPose[0].xyz*unit,0.);
              studentPose[1]=vec4(studentPose[1].xyz*(2.*unit),0.);
              studentPose[2]=vec4(studentPose[2].xyz*unit,0.);
              studentPose[3]=vec4(cell+studentPose[3].xyz*(32767./32768.),1.);
            }
            #define instanceMatrix studentPose
          #endif
          #include <beginnormal_vertex>`);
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
        ${crowd?'if(campusPart==150.)threadUv=color.gb;':''}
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
          outgoingLight+=diffuseColor.rgb*vec3(.097,.105,.137)*uNight*(1.05-.43*facing)*(1.-uSeasonTurn);
          outgoingLight+=vec3(.047,.025,.011)*rim*rim*facing*uEvening*(1.-uSeasonTurn);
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
              float shade=1.-smoothstep(.12,.67,dot(outgoingLight,vec3(.30,.57,.13)));
              float sky=clamp(.5+.5*dot(normal,viewMatrix[1].xyz),.0,1.);
              float day=(1.-uNight)*(1.-uWeather.y);
              vec3 sun=mat3(viewMatrix)*uSun;
              float edge=smoothstep(-.29,.52,dot(normal,sun))*light*day;
              if(vCampusPart>2.5){
                // Brush a cool glint across the crown and the curved
                // front locks. Use the same daylight as the cheeks.
                vec3 h=normalize(normalize(vViewPosition)+sun);
                float glint=pow(max(0.,dot(normal,h)),34.)*light*day;
                vec3 sheen=vec3(.017,.019,.028)*sky*(.34+.66*day)
                  +vec3(.124,.079,.043)*edge+.213*coatLight*uNight;
                outgoingLight+=nearView*(sheen*(.04+rim*rim)+vec3(.031,.024,.019)*glint);
                if(vCampusPart>3.5){
                  // Follow the curved locks. Fade the high frequencies
                  // before strands become subpixel at the edge of a curl.
                  float t=threadUv.y, u=threadUv.x+.043*sin(t*3.7);
                  float lace=1.-smoothstep(.016,.067,fwidth(u));
                  float strand=sin(49.*u+t*.35)*.53+sin(88.*u)*.28+sin(24.*u)*.49;
                  float ribbon=1.-smoothstep(.012,.172,abs(t-1.55+.22*u-.19*h.y+.04*strand));
                  outgoingLight*=1.+nearView*(.083*strand*lace-.12*u*u);
                  outgoingLight+=vec3(.026,.019,.014)*nearView*ribbon*sky*(.46+.54*day)*(.83+.15*strand*lace);
                }else outgoingLight*=1.+nearView*.074*grain.r;
              }else{
                float eye=step(1.5,vCampusPart);
                vec3 fill=mix(vec3(.21,.16,.144),vec3(.306),eye);
                vec3 skyFill=vec3(.017,.023,.037)*sky*(1.-uNight*.7);
                vec3 grazing=(skyFill+edge*vec3(.133,.083,.046)+.186*coatLight*uNight)*rim*rim;
                outgoingLight+=nearView*(shade*diffuseColor.rgb*fill*(1.-.53*uNight)+grazing*(1.-.71*eye));
              }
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
    // Round the lower cheek into a short chin. All surface attachments
    // sample this profile, including the simpler street-distance face.
    const jaw=Math.max(0,Math.min(1,(-y-69)/109));
    const cheek=Math.exp(-(((y+70)/62)**2));
    return [(i>12?-x:x)*.00046*(1+.047*cheek+.151*jaw*jaw),
      y*.000535+.0027+.003*jaw*jaw,z*.00047-.012-.0105*jaw];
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
  campusClothingLight(cloth,true);
  const kit=[];
  function batch(name,g,cap,material=cloth,tinted=true){
    // Static local shading multiplies the per-person dye. Share the same
    // material and shader across the full crowd, including the face.
    if(material===cloth&&!g.attributes.color){
      const shirt=name==='外套'||name==='远景外套';
      const pos=g.attributes.position,colors=new Uint8Array(pos.count*3);
      for(let i=0;i<pos.count;i++){
        const y=pos.getY(i),x=abs(pos.getX(i)),z=pos.getZ(i);
        let light=1;
        if(shirt||name==='羽绒服'){
          light=.86+.14*smooth((y+.48)/.22)-.14*smooth((y-.27)/.23);
          light-=.14*smooth((x-.305)/.16)*smooth((.389-abs(z))/.27);
          if(name==='羽绒服'&&abs(x)+abs(z)<.631)light*=.922;
          if(shirt&&y<-.34)light*=y<-.397?.839:.964;
        }
        colors.fill(255*light,3*i,3*i+3);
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
    [.034,.48,.467,-.006],[.058,.497,.486,-.004],
    [.143,.421,.412,-.009],[.203,.369,.382,-.003],[.249,.383,.406,.004],
    [.326,.45,.486,.025],[.374,.468,.504,.024],[.428,.466,.459,.012],
    [.472,.493,.408,.001],[.506,.437,.35,-.003],[.538,.293,.289,.008],
    [.548,.217,.217,.033]
  ],columns=10;
  // At most 98 students plus the last walking companion. Allow space for
  // 16 near, 28 medium and 55 distant figures sharing these templates.
  // Maximum joint counts per student are 12 / 17 / 2, and
  // hair / facial features use at most 29 / 12 / 0 instances respectively.
  const shell=batch('外套',loft(bodice.map(([h,w,d,z])=>[(h-.257)/.556,w,d,z]),columns,.87),100);
  // Distant coats can skip the shorter folds between the hem, waist
  // and shoulder. Reuse the original vertices, colours and normals.
  const completeCoat=shell.geometry.index.count,coatRows=[0,1,3,6,8,10];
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
  let joint=batch('袖口与裤腿',loft([[-.5,.286,.285],[-.367,.393,.392],[.047,.482,.474],[.317,.49,.489],[.50,.345,.342]],7),960);
  let rounded=batch('鞋履与随身物',loft([[-.50,.385,.4],[-.388,.5,.50],[.34,.50,.50],[.50,.39,.39]],8,.40),1796);
  let egg=batch('发型与五官',loft([[-.5,.124,.169,.027],[-.332,.368,.394,.026],[-.042,.499,.499],[.199,.457,.455,-.019],[.408,.298,.321,-.009],[.5,.08,.081]],8),1024);
  // Smooth sides and flat ends without duplicated UV seams or cap centres.
  function tube(count=6,taper=false){
    const g=new T.BufferGeometry(),p=[],n=[],idx=[];
    for(let row=0;row<4;row++)for(let i=0;i<count;i++){
      const a=(i+(taper?.5:0))*TAU/count,x=sin(a),z=cos(a),y=row%2?-.5:.5;
      // Fit a four-sided distant sleeve to the shoulder at one end,
      // and to the hand (or ankle inside the shoe) at the other.
      const radius=taper?(y>0?.644:.47):.5;
      p.push(x*radius,y,z*radius);
      if(row<2)n.push(x,0,z);else n.push(0,y*2,0);
    }
    for(let i=0;i<count;i++){
      const next=(i+1)%count;
      idx.push(i,i+count,next,i+count,next+count,next);
    }
    const top=2*count,bottom=3*count;
    for(let i=1;i<count-1;i++)idx.push(top,top+i,top+i+1,bottom,bottom+i+1,bottom+i);
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
    g.setIndex(idx);
    return g;
  }
  let spar=batch('车架与远景',tube(),2800);
  // The busiest pools are compact parts. Their X/Z basis vectors fit
  // in a metre and the long Y axis in two. Split world translations at
  // integer metres to preserve sub-millimetre alignment all over campus.
  // The spare bottom row holds signed metres and a negative scale.
  // Small details (glasses, fingers, handles) get two extra bits of
  // precision. Leave room for a tall rider and a sloping local frame.
  // The last column stores the low 15 bits of each fixed-point position.
  function unpackPose(index,target){
    target.fromArray(this.instanceMatrix.array,index*16);
    const p=target.elements,unit=-1/(p[15]*32768);
    for(let k=0;k<3;k++){
      p[k]*=unit;p[k+4]*=2*unit;p[k+8]*=unit;
      p[k+12]=p[4*k+3]+p[k+12]/32768;
    }
    p[3]=p[7]=p[11]=0;p[15]=1;
  }
  function pack(m){
    const data=new Int16Array(m.instanceMatrix.count*16);
    // ANGLE/D3D11 can misread unnormalized SHORT columns of a mat4.
    // Use signed normalized vertex fetch and keep the CPU words intact.
    m.instanceMatrix=new T.InstancedBufferAttribute(data,16,true).setUsage(T.DynamicDrawUsage);
    m.getMatrixAt=unpackPose;
    m.packed=true;
  }
  for(const m of [spar,joint,farCoat,rounded,egg])pack(m);
  const ring=!B.cycleMaterial&&batch('车轮',new T.TorusGeometry(.477,.023,5,26).rotateY(PI/2),164);
  // A single continuous hairline from brow to nape. Each row gives the
  // height at the fringe, temple and back, then the width and two depths
  // in millimetres. The lowest row turns in under the rim at the ears.
  const hairRows=[
    [48,28,-54,60,73,40,.48], [39,9,-78,88,105,61,.61],
    [50,17,-73,101,113,91,.78], [65,41,-49,109,118,115,.87],
    [81,63,-13,112,117,126,.98], [104,91,35,110,106,128,1],
    [128,117,82,102,93,118,1.03], [147,140,122,85,77,99,1.08],
    [161,157,151,55,49,67,1.02], [167,166,164,23,21,30,.93]
  ];
  function hairShell(count,steps){
    const dye=[];
    const g=loft(steps.map(i=>hairRows[i]),count,1,([brow,temple,nape,w,front,back,light],i)=>{
      const a=TAU*(i+.5)/count,x=sin(a),z=cos(a);
      const v=smooth((temple-8)/158);
      const line=a+.44*v+.09*sin(2*a+v);
      const lock=sin(7*line+.5*sin(3*line))+.42*sin(13*line-.7);
      const side=smooth((z+.09)/.98),rear=smooth((.06-z)/.98);
      // Let the locks taper into the neck. Keep the lower tips out of
      // the eyes and let the upper rings converge at the part.
      const fall=temple===9?(3+6*rear)*lock:1.35*lock;
      const y=temple+(brow-temple)*side+(nape-temple)*rear+fall*(1-v);
      const ridge=count>16?1+.016*lock:1;
      const u=sin(line+.17*x),t=(y+41+.13*w*x)*.012;
      dye.push(light*(1+.095*lock),u,t);
      return [.004*(w*x*ridge+4*v),.004*y,.004*((z<0?back:front)*z*ridge-10)];
    });
    // The shader compares exact material IDs. Use native floats for
    // these static tags, including the moving highlight of the fringe.
    g.setAttribute('campusPart',new T.BufferAttribute(new Float32Array(dye.length/3).fill(150),1));
    g.setAttribute('color',new T.Float32BufferAttribute(dye,3));
    return g;
  }
  const crown=batch('发顶',hairShell(40,[0,1,2,3,4,5,6,7,8,9]),44);
  // Preserve the CC0 contour landmarks. Insert a tangent-matched sample
  // between consecutive vertices on the cheek in portrait views only.
  const faceRings=campusFaceRings();
  function cubic(a,b,c,d,t){
    return b+.5*t*((c-a)+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
  }
  function faceDepth(x,y){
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
  function faceTemplate(fine){
    const count=fine?48:24,p=[],idx=[],colors=[],parts=[];
    const vertex=(x,y,z,r,g,b)=>{
      p.push(x/.187,y/.238,z/.205);
      colors.push(roundByte(r),roundByte(g),roundByte(b));parts.push(1);
    };
    const roundByte=q=>Math.round(255*clamp(q));
    for(let j=0;j<faceRings.length;j++){
      const row=faceRings[j];
      for(let k=0;k<count;k++){
        const i=fine?k>>1:k;
        const [x,y,z]=fine&&k%2?row[i].map((b,q)=>
          cubic(row[(i+23)%24][q],b,row[(i+1)%24][q],row[(i+2)%24][q],.5)):row[i];
        const u=abs(x),front=smooth((z-.025)/.05);
        const blush=.72*front*smooth(1-abs(u-.05)/.042)*smooth(1-abs(y+.036)/.027);
        const mouth=front*smooth(1-u/.034)*smooth(1-abs(y+.066)/.014);
        const pocket=front*smooth(1-abs(u-.037)/.032)*smooth(1-abs(y+.003)/.023);
        const nose=smooth((z-.096)/.014)*smooth(1-abs(y+.049)/.012);
        const light=.968+.032*smooth((y+.102)/.04)-.179*smooth((y-.009)/.052)
                    -.086*pocket-.098*smooth(1-abs(y+.057)/.009)*smooth(1-u/.013)*front;
        vertex(x,y,z,light+.09*blush+.05*nose,light*(1-.48*blush-.184*mouth-.073*nose),
          light*(1-.214*blush-.092*mouth-.045*nose));
        if(j){
          const a=(j-1)*count+k,b=(j-1)*count+(k+1)%count;
          idx.push(a,b,a+count,b,b+count,a+count)
        }
      }
    }
    const last=(faceRings.length-1)*count;
    for(let i=1;i<count-1;i++)idx.push(0,i+1,i,last,last+i,last+i+1);
    const vertices=p.length/3;
    // The lobe, helix and concha share the skin surface and its draw.
    // Place a warm recess under an annular fold on the outward plane.
    const ears=fine?[
      [.055,.0016,.56],[.294,.0017,.51],[.516,.0043,.753],[.63,.0036,.625],
      [.817,.0071,.972],[.968,.0043,.895],[1,-.001,.761],[.791,-.012,.758]
    ]:[[.14,.0016,.566],[.46,.003,.61],[.81,.0067,.933],[1,-.002,.815],[.76,-.012,.741]];
    const n=fine?16:9;
    for(const s of [-1,1]){
      const base=p.length/3;
      for(const [r,d,lum] of ears){
        const start=p.length/3;
        for(let k=0;k<n;k++){
          const a=k*TAU/n,u=cos(a)*r,v=sin(a)*r;
          const along=.0147*u*(1+.243*v)+.0038*v;
          const deep=d+.0023*u-.0012*v;
          vertex(s*(.089+.536*along+.844*deep),-.016+.0262*v,.005-.844*along+.536*deep,
            .795+.205*lum,lum*.942,.92*lum);
          if(start!==base){
            const a=start+k,b=start+(k+1)%n;
            if(s>0)idx.push(a-n,a,b,b,b-n,a-n);
            else idx.push(a-n,b,a,b,a-n,b-n)
          }
        }
      }
      const back=p.length/3-n;
      for(let i=1;i<n-1;i++){
        if(s>0)idx.push(base,base+i,base+i+1,back,back+i+1,back+i);
        else idx.push(base,base+i+1,base+i,back,back+i,back+i+1);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('color',new T.Uint8BufferAttribute(colors,3,true));
    g.setAttribute('campusPart',new T.Float32BufferAttribute(parts,1));
    g.setIndex(idx);g.computeVertexNormals();
    const {position,normal}=g.attributes,curve=new T.Vector3(),surface=new T.Vector3();
    for(let i=0;i<vertices;i++){
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
      if(z<.066||y<-.395)continue;
      const fade=smooth((z-.066)/.166)*smooth((y+.395)/.104);
      const blend=fade*(.26+.469*smooth((abs(x)-.041)/.138));
      curve.set(x,.831*(y+.016),z-.022).normalize();
      surface.fromBufferAttribute(normal,i).lerp(curve,blend).normalize();
      normal.setXYZ(i,surface.x,surface.y,surface.z);
    }
    // Keep the scalp closed. Hair, caps and helmets have different
    // hairlines, especially when a rider turns or leans forward.
    return g;
  }
  const cheeks=batch('陶土面颊',faceTemplate(false),44);
  // Retain the same normals and colour transitions at middle distance.
  // The simpler index buffer keeps the chin, nose and brow landmarks.
  function midFaceTemplate(){
    const g=new T.BufferGeometry(),idx=[];
    const rows=[0,2,3,5,7,9,11,13,15,17,18];
    for(let i=1;i<rows.length;i++)for(let j=0;j<24;j+=2){
      const k=(j+2)%24,a=24*rows[i-1],b=24*rows[i];
      idx.push(a+j,a+k,b+j,a+k,b+k,b+j);
    }
    const top=24*rows[rows.length-1];
    for(let i=2;i<22;i+=2)idx.push(0,i+2,i,top,top+i,top+i+2);
    for(const [name,attr] of Object.entries(cheeks.geometry.attributes))g.setAttribute(name,attr);
    g.setIndex(idx);
    return g;
  }
  const midFace=batch('中景面颊',midFaceTemplate(),28);
  const glasses=batch('眼镜',new T.TorusGeometry(.464,.036,5,15),32);
  // One resolution per batch, chosen from its closest possible student.
  // A small camera move may keep a finer mesh but never hide a close face.
  const cuts=[];
  function tailor(pool,levels){
    for(const g of levels){
      if(!g.attributes.color){
        const c=new Uint8Array(g.attributes.position.count*3).fill(255);
        g.setAttribute('color',new T.BufferAttribute(c,3,true))
      }
    }
    pool.geometry=levels[0];
    cuts.push({pool,levels})
  }
  const farBox=[[-.49,.45,.449],[-.34,.49,.51],[.47,.458,.469]];
  const midEgg=[[-.5,.18,.192,.029],[-.281,.411,.43,.016],[.038,.515,.52],[.362,.36,.366,-.018],[.5,.13,.13]];
  const finalEgg=[[-.49,.251,.269],[-.149,.494,.495,.014],[.268,.458,.466],[.498,.18,.18]];
  const midLeg=[[-.5,.295,.301],[-.215,.457,.456],[.251,.499,.50],[.5,.39,.378]];
  const finalLeg=[[-.5,.346,.344],[.099,.535,.532],[.5,.409,.406]];
  const ellipse=(r,d,u,v)=>new T.TorusGeometry(r,d,u,v);
  // A close passer-by should not force high-resolution shoelaces
  // and sleeves on a street of distant figures. Reuse the regular
  // coarse templates, keeping all subjects in the viewfinder intact.
  const nearby={spar,joint,rounded,egg};
  const longRods=batch('远景衣袖',tube(4,true),1550);
  const smallCase=batch('远景随身物',loft([farBox[0],farBox[2]],4,.145),910);
  const longSoft=batch('远景轮廓',loft(finalLeg,5),1170);
  for(const m of [longRods,smallCase,longSoft])pack(m);
  function smallParts(far){
    if((spar===longRods)===far)return;
    spar=far?longRods:nearby.spar;
    joint=far?longSoft:nearby.joint;
    egg=far?longSoft:nearby.egg;
    rounded=far?smallCase:nearby.rounded;
  }
  tailor(crown,[crown.geometry,hairShell(28,[0,1,2,3,4,5,6,7,8,9]),
    hairShell(16,[0,1,2,4,5,6,8,9]),hairShell(10,[0,2,4,5,7,9])]);
  tailor(cheeks,[faceTemplate(true),cheeks.geometry,cheeks.geometry,cheeks.geometry]);
  tailor(egg,[egg.geometry,loft(midEgg,7),loft(midEgg,6),loft(finalEgg,5)]);
  tailor(spar,[spar.geometry,spar.geometry,tube(5),longRods.geometry]);
  tailor(rounded,[rounded.geometry,rounded.geometry,loft(farBox,6,.276),smallCase.geometry]);
  const middleJoint=loft(midLeg,6);
  tailor(joint,[joint.geometry,middleJoint,middleJoint,longSoft.geometry]);
  tailor(glasses,[ellipse(.464,.036,7,36),ellipse(.464,.036,5,22),glasses.geometry,ellipse(.464,.036,4,12)]);
  const tyre=(u,v)=>ellipse(.477,.023,u,v).rotateY(PI/2);
  if(ring)tailor(ring,[ring.geometry,ring.geometry,tyre(4,22),tyre(3,16)]);
  let trim=0;
  function detailBand(depth,previous){
    let band=depth<1.76?0:depth<5.6?1:depth<17?2:3;
    if(band>previous&&depth<(band===1?2:band===2?6.3:19))band--;
    return band;
  }
  function trimCrowd(nearest,zoom,view){
    trim=detailBand(view?sqrt(nearest)/zoom:0,trim);
    for(const {pool,levels} of cuts){
      // A nearby pedestrian shouldn't force every passing rider's
      // helmet to use its portrait geometry (and vice versa).
      if(!pool.count)continue;
      pool.band=pool.apparel&&view?detailBand(sqrt(pool.depth),pool.band):trim;
      pool.geometry=levels[pool.band];
    }
  }
  for(const m of [ring,crown,midFace,glasses,quilt])if(m)pack(m);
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
  // Both eyes share one draw. The circular limbus and pupil are clipped
  // against the actual lid curves. Independent pigment weights let the light
  // pool under the pupil without tinting the white reflections.
  const eyeLine=-.013;
  function studentEyes(){
    const p=[],colors=[],types=[],idx=[];
    for(const s of [-1,1]){
      function vertex(x,y,z,dye,pigment=0){
        const u=.0365+x*.0194;
        p.push(s*u,y,faceDepth(u,y+eyeLine)+z);
        const c=tint(dye);
        colors.push(c.r,c.g,c.b);types.push(2+pigment);
      }
      function face(a,b,c){idx.push(a,s>0?b:c,s>0?c:b)}
      const upper=x=>(.01335-.001*x)*(1-x*x)+.00084*x;
      const lower=x=>-(.01285+.001*x)*(1-x*x)+.00084*x;
      for(let i=0;i<=14;i++){
        const x=i/7-1,h=upper(x),l=lower(x),arc=1-x*x,k=p.length/3;
        vertex(x,l-.00058*arc,.00175,0xb87a70);
        vertex(x,l+.00067*arc,.00185,0xfff2e5);
        vertex(x,h,.0023,0xdbc9cd);
        vertex(x,h-.00076*arc,.0033,0x442331);
        vertex(x+.12*x*x*(x+1),h+.0039*arc+.0023*(x+1)*.5,.0038,0x321d2c);
        if(i)for(const n of [k,k+1,k+3]){
          face(n-5,n,n+1);face(n-5,n+1,n-4);
        }
      }
      // Concentric curved bands give the iris a deep upper shadow, a
      // warm lower crescent and a continuous dark rim under the eyelid.
      const n=16,root=p.length/3;
      vertex(-.067,.0009,.0051,0x211729);
      for(const [radius,depth,color,strength] of [
        [.563,.005,0x221829,0],[.61,.0048,0x352035,109],
        [.863,.004,0x312037,137],[1,.0031,0x362035,9]]){
        const k=p.length/3;
        for(let i=0;i<n;i++){
          const a=i*TAU/n,x=-.067+.684*radius*cos(a);
          const y=clamp(.0008+.0143*radius*sin(a),lower(x)+.00055,upper(x)-.00067);
          const tint=smooth((.006-y)/.014);
          vertex(x,y,depth,color,Math.round(strength*(.094+.906*tint)));
          const u=k+i,v=k+(i+1)%n;
          if(k===root+1)face(root,u,v);
          else{face(u-n,u,v);face(u-n,v,v-n)}
        }
      }
      function glint(u,v,w,h,dye,N){
        const k=p.length/3;
        vertex(u,v,.00588,dye);
        for(let i=0;i<N;i++){
          const a=i*TAU/N;
          vertex(u+w*cos(a),v+h*sin(a),.00573,dye);
          face(k,k+1+i,k+1+(i+1)%N);
        }
      }
      glint(-.08-.218*s,.005,.184,.00348,0xfffdf6,9);
      glint(-.07+.285*s,-.0043,.084,.00155,0xffedd6,6);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();
    const eyes=batch('近景双眼',g,16);
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setAttribute('campusPart',new T.Float32BufferAttribute(types,1));
    return eyes;
  }
  const eyes=studentEyes();
  // Near walkers share one strip buffer. A ring at each elbow and knee
  // belongs to both segments, so a bend can't pull two capped pieces apart.
  // Per side, allow 21 arm rings, 21 leg rings and 5 for the shoe.
  // Use twice as many sides for the eleven neckline rings. Each of the
  // 30 bands (four under caps, six facial, 18 uniform, two shoes) uses six triangles.
  const sides=8,rings=2*(21+21+5)+2*11,patterns=30,limit=16*(rings+patterns)*sides;
  const limbGeo=new T.BufferGeometry();
  // D3D11 needs a conversion for raw SHORT triples and BYTE selectors.
  // Submit the moving surface in metres. This keeps both legs, sleeves
  // and embroidery in one draw without a per-vertex origin lookup.
  limbGeo.setAttribute('position',new T.BufferAttribute(new Float32Array(limit*3),3));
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
  for(const attr of [limbPos,limbNormal,limbColor,limbIndex])attr.setUsage(T.DynamicDrawUsage);
  function profile(n,power=1){
    const x=[],z=[];
    for(let j=0;j<n;j++){
      const a=(j+(power===1?0:.5))*TAU/n;
      x.push(Math.sign(sin(a))*abs(sin(a))**power);
      z.push(Math.sign(cos(a))*abs(cos(a))**power);
    }
    return {x,z,n,r2:x[0]**2+z[0]**2};
  }
  const roundRing=profile(sides),soleRing=profile(sides,.45),fineCollar=profile(sides*2);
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
  function finishLimbs(){
    if(!nLimb)return;
    limbs.count=1;
    limbGeo.setDrawRange(0,nIndex);
    upload(limbPos,nLimb);upload(limbNormal,nLimb);
    flush(limbColor);flush(limbIndex);
  }
  // An eight-sided strip can start like the second half of a wider
  // collar. Only reuse a matching prefix of the previous draw. Once
  // a band, fan or ring changes, all subsequent boundaries can shift.
  function sameStrip(){
    return !limbIndex.pendingEnd&&nIndex<limbGeo.drawRange.count;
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
    const reverse=side<0?1:0,tx=m[12],ty=m[13]-limbBase,tz=m[14];
    for(let k=0;k<8;k++){
      const i=(k^reverse)*6,j=first+3*k;
      const x=t[i]*w*side,y=t[i+1]*h+dy,z=t[i+2]*d;
      const a=t[i+3]*side,l=t[i+4],f=t[i+5];
      p[j]=m[0]*x+m[4]*y+m[8]*z+tx;
      p[j+1]=m[1]*x+m[5]*y+m[9]*z+ty;
      p[j+2]=m[2]*x+m[6]*y+m[10]*z+tz;
      n[j]=110*(m[0]*a+m[4]*l+m[8]*f);
      n[j+1]=110*(m[1]*a+m[5]*l+m[9]*f);
      n[j+2]=110*(m[2]*a+m[6]*l+m[10]*f);
    }
    if(sameStrip()&&idx[nIndex]===nLimb&&idx[nIndex+1]===nLimb+2)nIndex+=18;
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
  // The end frames are parallel-transported from the bend bisector. This
  // keeps the inside of a knee from turning into the outside during a stride.
  function limb(parent,x0,y0,z0,x1,y1,z1,x2,y2,z2,knee=false){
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
    if(knee){
      axes[3].y.addVectors(a.y,b.y).normalize();
      axes[4].y.addVectors(b.y,c.y).normalize();
    }
    for(let k=0;k<(knee?5:3);k++){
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
    if(sameStrip()&&idx[nIndex]===nLimb&&idx[nIndex+1]===prev+(fromPoint?1:0)){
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
      // A quadratic tangent to both segments rounds the joint without
      // changing either of the end targets.
      const u=t-.5,v=1-u,r=bend*bodyScale;
      centre.copy(line[1]).addScaledVector(axes[0].y,-v*v*r).addScaledVector(axes[2].y,u*u*r);
    }else{
      centre.lerpVectors(line[j],line[j+1],t-j);
      if(t===1)centre.addScaledVector(axes[2].y,.013*bodyScale).addScaledVector(axes[0].y,-.013*bodyScale);
    }
    centre.addScaledVector(z,offset*bodyScale);
    if(lateral)centre.addScaledVector(x,lateral*bodyScale);
    centre.y-=limbBase;
    w*=bodyScale;d*=bodyScale;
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
      else if(sameStrip()&&idx[nIndex]===nLimb-count&&idx[nIndex+2]===nLimb)nIndex+=count*6;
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
        const target=m[q]*x+m[4+q]*y+m[8+q]*z+m[12+q]-(q===1?limbBase:0);
        p[i+q]+=(target-p[i+q])*b;
        const normal=112*(m[q]*u+m[8+q]*v);
        n[i+q]+=(normal-n[i+q])*b;
      }
    }
  }
  // Parallel transport keeps each section perpendicular to the bend,
  // even with a steered handlebar or a knee high above the pedal.
  function bendAxis(u){
    if(u===0)return 0;
    if(u===1)return 2;
    const centre=axes[1],axis=axes[5];
    axis.y.lerpVectors(axes[0].y,axes[2].y,u).normalize();
    turn.setFromUnitVectors(centre.y,axis.y);
    axis.x.copy(centre.x).applyQuaternion(turn);
    axis.z.copy(centre.z).applyQuaternion(turn);
    return 5;
  }
  function kneecap(c,short,width){
    const span=min(.089,.243*line[0].distanceTo(line[1])/bodyScale,
      (short?.198:.284)*line[1].distanceTo(line[2])/bodyScale);
    for(let j=0;j<=4;j++){
      const u=j*.25,k=4*u*(1-u),r=(short?.043:.05)+u*.008-.004*k;
      // The patella projects in front. Take in the cloth behind it
      // to avoid a sharp fold on the inside of a flexed knee.
      section(.5+u,r*width,r+.005+.002*k,.01*k-.004,c,.958+.073*k,0,bendAxis(u),roundRing,0,span);
    }
  }
  function trouser(body,s,a,short,run,ride,covered){
    const c=a.leg,k=a.skin,cut=run?.364:.245;
    const width=a.pony?.951:1;
    if(short){
      section(-.018,.032,.035,0,lace,.8);
      if(closePortrait)section(.173,.037,.04,-.004,lace);
      section(.215,.041,.044,-.005,lace);
      if(closePortrait)section(.238,.041,.044,-.005,c,.91);
      section(.246,.038,.041,-.005,k,.87);
      if(closePortrait)section(.441,.047*width,.051,-.009,k);
      section(.638,.052*width,.056,-.01,k);
      if(closePortrait)kneecap(k,true,width);
      else{
        section(.917,.044*width,.045,-.002,k,1,0,3);
        section(1,.045,.048,.001,k);
        section(1.085,.051,.055,.002,k,1,0,4);
      }
      section(1+cut-.02,.061,.067,0,k,.87);
      section(1+cut,.071,.073,0,a.accent,.74,-.8);
      section(1+cut+.022,.078,.081,0,a.accent);
      section(1+cut+.066,.077,.081,.002,c,.9);
    }else{
      section(-.019,.033,.038,-.002,lace,.92);
      section(.094,.034,.039,-.004,lace,.93);
      section(.113,.044,.047,-.003,c,.69,-1.5);
      section(.13,.051,.051,-.003,c,.84,-.39);
      if(closePortrait)section(.181,.052,.053,-.004,c,1.04);
      section(.211,.048,.051,-.005,c,.847,.14);
      if(closePortrait)section(.363,.054*width,.059,-.009,c);
      section(.584,.06*width,.066,-.01,c);
      section(.736,.057*width,.061,-.007,c);
      if(closePortrait)kneecap(c,false,width);
      else{
        section(.907,.048*width,.052,.001,c,.939,0,3);
        section(1,.049*width,.054,.003,c,1.061);
        section(1.138,.054*width,.06,.002,c,1,0,4);
      }
      section(1.36,.064,.074,.004,c);
      if(closePortrait)section(1.511,.071,.081,.005,c);
    }
    if(ride||a.seat){
      if(closePortrait)section(1.635,.079,.089,.006,c);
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
    section(-.025,.052,.106,.045,c,1,.91,5,soleRing);
    section(.013,.05,.064,.007,c,.97,.39,5,soleRing);
    section(.017,.032,.038,0,c,.76,4,5,soleRing);
  }
  function elbowRings(c,summer,scale){
    // Carry one cross section around the bend at six equally spaced
    // stations. Keep the tangent inside the cut of a short sleeve.
    const length=line[1].distanceTo(line[2])/bodyScale;
    const span=summer?min(.073,.283*length):.087;
    for(let j=0;j<6;j++){
      if(!closePortrait&&(j===1||j===4))continue;
      const u=j*.2,f=u*2-1;
      const r=(summer?.034+.007*f*f+.002*f:.053+.006*f*f+.001*f)*scale;
      section(.5+u,r,r+.003,f*.002,c,.97+.03*f*f,0,bendAxis(u),roundRing,0,span);
    }
  }
  function sleeve(a,coat,summer,winter,run,hand,wave,reveal,books,s){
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
      section(-.479*m,0,0,.001,hand,.86,-7);
      if(closePortrait)section(-.407*m,palm*.856,side*.832,.001,hand,.97,-.53);
      section(-.289*m,palm,side,0,hand);
      section(-.151*m,palm*.895,side*.87,0,hand);
    }
    const held=!books&&!run&&reveal===0;
    if(held){
      section(-.073,.01,.009,0,hand,.88,-.68);
      section(-.046,.018,.017,0,hand,.95,-.33);
    }
    if(summer){
      const cut=run?.52:.323;
      section(-.013,.023,held?.021:.03,0,hand);
      section(.331,.031,.034,-.003,cloth);
      elbowRings(cloth,true,1);
      section(1+cut-.018,.044,.048,.003,cloth,.8);
      const edge=run||a.style===4?a.accent:a.style===3?coat:a.style===5?ink:lace;
      section(1+cut,.056,.057,0,edge,.74,-1.4);
      if(closePortrait)section(1+cut+.021,.06,.061,0,edge,1.04);
      section(1+cut+.062,.059,.06,0,coat,.97);
    }else{
      const cuff=winter?a.bag:a.style%3?coat:a.accent,scale=winter?1.194:1;
      section(-.014,.023,held?.021:.03,0,hand,.82);
      section(.006,.034*scale,.036*scale,0,cuff,.77,-1.09);
      if(closePortrait)section(.147,.039*scale,.043*scale,0,cuff,.94);
      section(.162,.044*scale,.047*scale,0,coat,.85,-.64);
      section(.25,.053*scale,.055*scale,-.001,coat);
      elbowRings(coat,false,scale);
      section(1.618,.063*scale,.067*scale,0,coat);
    }
    const r=winter?.079:summer?.057:.064;
    section(1.843,r,r*1.084,-.004,coat);
    if(closePortrait)section(1.95,r*.977,r*1.025,-.006,coat,1,.194);
    section(2.052,r*.813,r*.857,-.005,coat,.995,.73);
    section(2.124,r*.47,r*.512,-.004,coat,.987,1.52);
    section(2.153,0,0,-.003,coat,.984,7);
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
    if(pool.apparel)pool.depth=i?min(pool.depth,detailDepth):detailDepth;
    pool.setMatrixAt(i,matrix);
    if(pool.instanceColor)dye(pool,i,c);
    pool.count++;
  }
  // The instance transform is affine. Write the three spatial rows
  // directly, skipping the general 4x4 product and a second matrix copy.
  function place(pool,parent,x,y,z,w,h,d,c,a) {
    const j=pool.count;
    if(j>=pool.instanceMatrix.count)return;
    if(pool.apparel)pool.depth=j?min(pool.depth,detailDepth):detailDepth;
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
  // A signed short has no negative zero. Handle the interval around zero
  // explicitly: adding .5 to the last double below .5 can round up to 1.
  function roundBasis(v){return abs(v)<.5?0:Math.floor(v+.5)}
  // Reuse one local YXZ transform for all packed rods. This keeps a dozen
  // floating point arguments out of the hot call from each limb and prop.
  // Both callers set all fields before writing the instance synchronously.
  const basis={x:0,y:0,z:0,w:0,h:0,d:0,cx:1,sx:0,cz:1,sz:0,cy:1,sy:0};
  function rod(pool,parent,c){
    const {x,y,z,w,h,d,cx,sx,cz,sz,cy,sy}=basis;
    const j=pool.count;
    if(j>=pool.instanceMatrix.count)return;
    const p=parent.elements,m=pool.instanceMatrix.array,i=16*j;
    const fine=max(w,h*.5,d)<.2?4:1;
    const xx=cz*w*32768*fine,xy=sz*w*32768*fine,yx=-sz*h*16384*fine,yy=cz*h*16384*fine,zy=-sx*d*32768*fine,zz=cx*d*32768*fine;
    for(let q=0;q<3;q++){
      const a=p[q],b=p[4+q],e=p[8+q];
      const r=a*cy-e*sy,v=e*cy+a*sy,yz=cx*b+sx*v;
      m[i+q]=roundBasis(r*xx+yz*xy);
      m[i+4+q]=roundBasis(r*yx+yz*yy);
      m[i+8+q]=roundBasis(b*zy+v*zz);
      const t=((a*x+b*y+e*z+p[12+q])*32768)|0;
      m[i+4*q+3]=t>>15;m[i+12+q]=t&32767;
    }
    m[i+15]=-fine;
    dye(pool,j,c);pool.count++;
  }
  function part(pool,parent,x,y,z,w,h,d,c,rx=0,ry=0,rz=0) {
    if(pool.packed){
      if(!rx&&!ry&&!rz){
        const j=pool.count;
        if(j>=pool.instanceMatrix.count)return;
        const p=parent.elements,m=pool.instanceMatrix.array,i=16*j;
        const fine=max(w,h*.5,d)<.2?4:1;
        w*=32768*fine;h*=16384*fine;d*=32768*fine;
        for(let q=0;q<3;q++){
          const r=p[q],u=p[q+4],v=p[q+8];
          m[i+q]=roundBasis(r*w);m[i+4+q]=roundBasis(u*h);m[i+8+q]=roundBasis(v*d);
          const t=((r*x+u*y+v*z+p[12+q])*32768)|0;
          m[i+4*q+3]=t>>15;m[i+12+q]=t&32767;
        }
        m[i+15]=-fine;dye(pool,j,c);pool.count++;
        return;
      }
      basis.x=x;basis.y=y;basis.z=z;
      basis.w=w;basis.h=h;basis.d=d;
      basis.cx=rx?cos(rx):1;basis.sx=rx?sin(rx):0;
      basis.cz=rz?cos(rz):1;basis.sz=rz?sin(rz):0;
      basis.cy=ry?cos(ry):1;basis.sy=ry?sin(ry):0;
      return rod(pool,parent,c);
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
    const cx=y/k,sx=z/k,cz=k/l,sz=-x/l,h=l+gap;
    if(pool.packed){
      basis.x=x1+x*.5;basis.y=y1+y*.5;basis.z=z1+z*.5;
      basis.w=w;basis.h=h;basis.d=d;
      basis.cx=cx;basis.sx=sx;basis.cz=cz;basis.sz=sz;
      basis.cy=1;basis.sy=0;
      return rod(pool,parent,c);
    }
    const a=child.elements;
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
  let winterEye=null,breath=1;
  function exhale(head,a,clock,run){
    const m=head.elements,d2=(m[12]-winterEye.x)**2+(m[13]-winterEye.y)**2+(m[14]-winterEye.z)**2;
    if(d2>=121)return;
    const t=(clock+a.phase)%(run?1.78:3.31);
    if(t>1.06)return;
    const gain=.101*breath*smooth((121-d2)/72);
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
  const shadeMaterial=new T.MeshBasicMaterial({color:0x151522,map:soft,transparent:true,opacity:.38,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  // One patch for each near/middle student. Each near rider can also
  // need two wheel contacts and eight projected body/vehicle segments.
  const shade=batch('接触阴影',new T.PlaneGeometry(1,1).rotateX(-PI/2),44+16*10,shadeMaterial,false);
  // Soft, projected silhouettes share the existing contact pass. Only
  // the projected layer vanishes when a student steps into tree shade.
  const sunlight=new T.InstancedBufferAttribute(new Uint8Array(shade.instanceMatrix.count),1,true).setUsage(T.DynamicDrawUsage);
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

  const jackets=[0xebe0cc,0x436789,0xb85657,0x93bcaf,0x3c4c61,0xb88964,0x263e50,0xd8a8b8,0x556f63,
    0x6385a4,0x454550,0x397880,0xd4a14f,0xeeeae1,0x9286a8,0x6b978b,0xadc8df,0xc77a69];
  // DLUT's February 2024 first-day gallery: charcoal and navy parkas,
  // warmer oat and blush down jackets, canvas bags, books and drinks.
  // Derive the winter wardrobe from each student's existing jacket so
  // changing season never reshuffles a cohort or its walking route.
  const parkas=[0xe3dacc,0x374c60,0x984d49,0x8da69f,0x292f3e,0xb09371,0x263743,0xc18a8d,0x495953,
    0x58758e,0x333540,0x334c55,0xbc8e56,0xe8e5dd,0x736e86,0x556966,0xa1b5c8,0x944e4e];
  const teams=[0x286495,0xb03d3b,0x234f71,0xf1f0e6,0xcd863b,0x337b69,0x526f96];
  const trousers=[0x30323a,0x484755,0x31445c,0x4f6d8b,0x5f7488,0x262e38,0x242329,0x9f9485];
  const bags=[0x1e2730,0x444953,0xa78c70,0x314958,0xcba666,0x365456,0x965d63,0x46679c];
  const straps=[0xf9f4e6,0xffce70,0x7faacb,0xe4d7b2];
  const skins=[0xe5b28f,0xd8a287,0xf5cfae,0xc58c6d,0xa86b50,0xf0bc9d];
  const irises=[0xae6a3f,0x488d93,0xa65c60,0xbc8040,0x896594,0x926043];
  const hairTones=[0x35262e,0x342931,0x4a302a,0x262433,0x57342f,0x654135];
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
       accent:pick(straps),bike:electric?(rnd()<.66?0x119be3:0x20a5db):pick(saddles),cap:role===RIDE||rnd()<(role===RUN?.26:.1),
       eyeglass:rnd()<.27,style:(rnd()*6)|0,phase:rnd()*TAU,cycle:rnd()};
    // The same polo or sports kit can have different faces and hair.
    // Reuse two independent seeds so routes, sizes and crowds stay fixed.
    a.features=Math.floor(a.phase*6/TAU);
    a.haircut=Math.floor(a.cycle*6);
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
    // The same route is sampled by many walkers. Flatten the segments
    // once. Keep the distance breakpoints separate for seeks and wraps.
    const d=new Float64Array(p.length+1),segments=new Float64Array(p.length*5);
    let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
    for(let i=0;i<p.length;i++){
      const [x,z]=p[i],b=p[(i+1)%p.length];
      const dx=b[0]-x,dz=b[1]-z,k=i*5;
      d[i+1]=d[i]+Math.hypot(dx,dz);
      const span=max(.0001,d[i+1]-d[i]);
      segments[k]=x;segments[k+1]=z;
      segments[k+2]=dx/span;segments[k+3]=dz/span;segments[k+4]=atan2(dx,dz);
      x0=min(x0,x);x1=max(x1,x);z0=min(z0,z);z1=max(z1,z);
    }
    const length=d[p.length];
    if(length<18)return;
    return {d,segments,length,x0,x1,z0,z1};
  }
  function circuit(p,role,gap,offset=0,pairs=false,fixed=0) {
    const arc=arcTable(p);
    if(!arc)return;
    const {d,segments,length,x0,x1,z0,z1}=arc;
    const count=fixed||max(1,Math.round(length/gap)),group=[],initial=rnd();
    const pace=role===RIDE?3.4+rnd()*1.91:role===RUN?2.6+rnd()*1.16:1.06+rnd()*.39;
    for(let i=0;i<count;i++){
      const pair=pairs&&rnd()<.24;
      const shift=length*((initial+(i+.32*rnd())/count)%1);
      const cohort=densityOrder[(i+Math.floor(4*initial))%4];
      const agent=person(role,pair?-.405:0),friend=pair?person(role,.405):null;
      if(friend){
        if(friend.features===agent.features)friend.features=(friend.features+3)%6;
        if(friend.haircut===agent.haircut)friend.haircut=(friend.haircut+1)%6;
      }
      // Turns and braking can happen in any order. Keep the same fields
      // on every group and allocate its pose sample only when first seen.
      group.push({shift,cohort,agent,friend,segment:0,sample:null,reverse:false,prev:undefined,
        turnUntil:0,wait:undefined,brake:undefined,paused:undefined,slide:0,facing:0,
        lateralX:0,lateralZ:0,centreX:0,centreZ:0});
    }
    const route={d,segments,length,x0,x1,z0,z1,role,group,pace,offset,
      pavement:null,underpass:false,bridge:false,classes:false,hasStops:false};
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
  // The route planner already marks every deck and padded obstacle.
  // Empty cells can rule out those queries independently. The tunnel,
  // map edge and occupied cells still take the exact height/clearance path.
  const lanes=typeof routeCells==='undefined'?null:routeCells;
  function streetHeight(c,x,z){
    if(lanes&&!(lanes.at(x,z)&routeDeck))return terrain(x,z);
    return c.underpass&&typeof floorAt==='function'?floorAt(x,z,B.g(x,z)):B.floor(x,z);
  }
  let arriving=false;
  function roomAt(c,x,z,r){
    // Street furniture has its own index. Wide probes also need the
    // full query because they can reach beyond the route cell padding.
    if(!arriving&&nearPost(x,z,r))return false;
    if(lanes&&r<=routeRadius&&!(lanes.at(x,z)&routeBarrier))return true;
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

  // A two-link planar solver. Positive bend moves the knee forward;
  // negative bend folds an elbow behind the hand. Avoids floating feet.
  const bendPoint=[0,0];
  function hinge(y,z,p,q,first,second,bend,soft=false) {
    const v=p-y,w=q-z,d2=max(.0001,v*v+w*w);
    const u=(d2+first*first-second*second)/(2*d2),height=first*first/d2-u*u;
    // At full extension the square root has an infinite slope. Keep a
    // little bend in a walking knee, matching both the height and its
    // derivative at the join so the kneecap never snaps on heel strike.
    const b=bend*(soft&&height<.0064?.08/(1.5-height/.0128):sqrt(max(0,height)));
    bendPoint[0]=y+v*u+w*b;bendPoint[1]=z+w*u-v*b;
    return bendPoint;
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
      const x=seat.x+.052*sn,z=seat.z+.052*cs,hip=.073;
      a.seat={x,y,z,yaw,hip};a.gear=i%3===1?1:0;a.cohort=i>>1;
      a.feet=[-1,1].map(s=>{
        const u=.093*s*a.size,v=(.482+.016*sin(s+a.phase))*a.size;
        const floor=B.floor(x+u*cs+v*sn,z-u*sn+v*cs);
        // Share each planted leg's exact knee between both levels and
        // the hand resting on it. The lower tread can be a different
        // height under each shoe and students are different sizes.
        const ay=(floor-y)/a.size+.095,az=v/a.size;
        const knee=hinge(hip,0,ay,az,.39,.383,1).slice();
        const slope=atan2(knee[0]-hip,knee[1]),rise=sin(slope),reach=cos(slope);
        return {ay,az,knee,slope,wristY:hip+.269*rise+.114*reach,wristZ:.269*reach-.114*rise};
      });
      seated.push(a);
    }
    seed=prev;
  }

  // Seat, battery and both wheels occupy one instanced draw per style.
  // Split close and distant bikes so a passing rider never increases
  // the spoke count of an entire avenue.
  const riders=[];
  if(B.cycleMaterial){
    for(const kind of [0,2,3]){
      const geometry=B.studentCycles?.[kind]??studentCycle(twoWheeler(cycleStyles[kind]),kind===3);
      riders[kind]=[0,2].map(band=>{
        const cap=band?100:16;
        const motion=new T.InstancedBufferAttribute(new Float32Array(4*cap),4).setUsage(T.DynamicDrawUsage);
        for(let i=band;i<band+2;i++)geometry[i].setAttribute('motion',motion);
        const mesh=batch(kind===3?'骑行电动车':'骑行单车',geometry[band],cap,B.cycleMaterial);
        mesh.motion=motion;
        return {geometry,mesh};
      });
    }
  }
  let detailDepth=0;
  function rideCycle(frame,a,theta,level,dist){
    const electric=a.electric,basket=a.style===1||a.style===4;
    let band=detailDepth<3.18**2?0:detailDepth<9.53**2?1:detailDepth<22**2?2:3;
    if(band>a.cycleBand&&detailDepth<(band===1?3.57**2:band===2?10.42**2:24**2))band--;
    if(level!==0)band=max(2,band);
    a.cycleBand=band;
    const {mesh,geometry}=riders[electric?3:basket?0:2][band>>1];
    const i=mesh.count,c=a.bike;
    if(i>=mesh.instanceMatrix.count)return;
    mesh.count++;
    if(!i||band%2===0)mesh.geometry=geometry[band];
    mesh.setMatrixAt(i,frame);
    if(mesh.dyes[i]!==c){
      mesh.dyes[i]=c;
      mesh.instanceColor.setXYZ(i,(c>>16)/255,(c>>8&255)/255,(c&255)/255);
      changed(mesh.instanceColor,i,i+1);
    }
    mesh.motion.setXYZW(i,dist,a.steer,0,electric?-.09:-.169);
    if(electric||level===2)return;
    // The pedals, crank and chain stay aligned with the moving ankles.
    // The chainring is on the frame. Only the spindle and arms move.
    part(spar,frame,0,.312,-.03,.043,.191,.043,metal,0,0,PI/2);
    for(const s of [-1,1]){
      const y=.312+.160*s*cos(theta),z=-.03+.160*s*sin(theta);
      link(spar,frame,.09*s,.312,-.03,.09*s,y,z,.023,.023,metal);
      part(rounded,frame,.126*s,y,z,.117,.028,.084,ink,.065+.117*s*sin(theta));
      link(spar,frame,.062,.312+.084*s,-.03,.062,.336+.04*s,-.555,.012,.012,ink);
    }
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

  // The tiny portion of fringe below a hat brim fits on two bands.
  function underBrim(rows){
    const left=[],right=[];
    for(const [x,y,z,w,h] of rows){
      const drop=min(8,.45*w);
      left.push([x-w,y,z-drop+h],[x,y,z]);
      right.push([x,y,z],[x+w,y,z-drop-h]);
    }
    return [left,right].map(points=>band(points.map(p=>p.map(v=>v*.001))));
  }
  // Each strand starts under the crown, sweeps across the brow and
  // narrows at the temples. Both levels use the same four landmarks
  // (centre, half width and fall across the lock, in millimetres).
  const parting=[[-38,147,40,14,-8],[-28,117,95,31,-9],
    [-7,67,123,33,-2],[41,23,98,1,1]];
  const sweep=[[24,145,51,11,7],[52,109,91,29,13],
    [67,59,95,24,17],[87,5,53,1,1]];
  const centreLock=[[-13,148,53,13,-2],[-14,111,104,27,-4],
    [-8,56,121,23,-1],[15,14,105,1,1]];
  const temple=[[69,116,43,9,14],[89,70,69,17,22],
    [94,18,51,13,17],[85,-46,36,1,1]];
  const tendril=[[74,89,65,7,7],[87,40,75,12,12],
    [83,-22,59,10,11],[70,-71,52,1,1]];
  const sideSweep=[[-48,142,39,11,-6],[-12,108,101,35,-4],
    [38,73,115,32,13],[83,12,61,1,1]];
  const quiff=[[-25,144,53,9,-6],[3,101,112,23,3],
    [18,65,127,20,7],[56,29,87,1,1]];
  const flick=[[4,144,55,9,1],[28,98,112,21,6],
    [36,53,119,16,8],[22,22,108,1,1]];
  const curtain=[[1,147,52,9,0],[25,111,103,23,5],
    [46,66,111,23,12],[77,18,77,1,1]];
  const wisp=[[22,148,54,7,3],[9,103,115,13,2],
    [3,67,128,9,2],[18,25,111,1,1]];
  const hatFringe=[underBrim(sweep),underBrim(parting)];
  // Each style shares one indexed template across the crowd. Only
  // the index density changes as the closest wearer moves away.
  const haircuts=new Map();
  let closePortrait=false;
  function portraitRange(a,level,depth2){
    // A narrow guard band avoids toggling strands, shoes or the soft
    // goods when the photographer rocks back and forth at the boundary.
    closePortrait=a.portrait=level===0&&depth2<(a.portrait?4.83**2:4.3**2);
  }
  const lockSteps=Array.from({length:13},(_,i)=>i/4);
  const hairEnds=[0,4,8,12];
  function hairStyle(a){
    const style=a.haircut,side=style%2?1:-1,key=style+(a.pony?6:0);
    if(haircuts.has(key))return haircuts.get(key);
    let bangs=0;
    const mesh=accessory('弧形发束',16,skin=>{
      function strand(control,sign,shine=false){
        const rows=lockSteps.map(t=>{
          const k=min(2,Math.floor(t));
          const sample=q=>cubic(control[max(0,k-1)][q],control[k][q],
            control[k+1][q],control[min(k+2,3)][q],t-k);
          const w=max(.36,sample(3)),depth=min(17,w*.47+2)*(.27+.73*smooth((3-t)/.53));
          return [sample(0),sample(1),sample(2),w,depth,sample(4),t];
        });
        skin(10,rows,([x,y,z,w,d,slope,t],v,u)=>{
          // Reverse the ring as well as its position on the other temple.
          const r=u*sign,fall=w*.13*r*r;
          const gloss=smooth(1-abs(y-74+slope*.37+6*r)/19);
          const light=.763+.193*v+.145*smooth(t/1.34)+(.171+Number(shine)*.228)*gloss*max(v,0);
          return [sign*x+w*u,y+fall,z-slope*r-d*(1-v)-.004*w*w*r*r,'hair',light,r,t];
        },null,hairEnds);
        bangs+=10*rows.length;
      }
      visitLocks(a,side,strand);
      if(style===2||!a.pony&&style===0){
        // A tapered curl following the tangent of a small quadratic arc.
        skin(8,lockSteps,(f,v,u)=>{
          const t=f/3,dx=13+73*t,dy=103-163*t,r=(.4+7.6*(1-t))/sqrt(dx*dx+dy*dy);
          return [side*(-8+13*t+36.5*t*t)-r*u*dy,155+103*t-81.5*t*t+side*r*u*dx,
            17+25*t+8*v*(1.06-t),'hair',.885+.192*v+.081*t,u,f];
        },[0,2,4,6,8,10,12],hairEnds);
      }
      if(a.pony&&style===4){
        skin(24,lockSteps,(t,u,v,i,n)=>{
          const h=t-1.5,ridge=cos(8*i*TAU/n+2.9*h),radius=(58+2.6*ridge)*cos(h);
          return [radius*u,144+63*sin(h),-78+radius*v,'hair',.99+.093*ridge,u,t];
        },[0,2,4,6,8,10,12],hairEnds);
      }
      if(a.pony&&style===0){
        // A small enamel daisy on the temple, sharing the hair draw.
        for(let k=0;k<=5;k++){
          const centre=k===5,h=k*TAU/5,r=centre?0:9;
          skin(8,[-1.5,-.9,-.3,.3,.9,1.5],(t,x,y)=>{
            const scale=(centre?5.5:6.7)*cos(t);
            const u=r*sin(h)+scale*x,v=(centre?3.5:0)+.62*scale*y;
            return [76+.764*u+.645*v,50+r*cos(h)+6.4*sin(t),88-.645*u+.764*v,centre?0xffb64f:0xfff5dd];
          },[0,2,3,5],false);
        }
      }
    });
    // Match the crown at the roots and keep more of the sculpted
    // strand normal along the tips, where the locks part in silhouette.
    const {position,normal,color}=mesh.geometry.attributes;
    const surface=new T.Vector3(),radial=new T.Vector3();
    for(let i=0;i<bangs;i++){
      radial.set(position.getX(i),position.getY(i)-.058,position.getZ(i)+.009).normalize();
      surface.fromBufferAttribute(normal,i).lerp(radial,.22+.51*smooth((2.1-color.getZ(i))/1.56)).normalize();
      normal.setXYZ(i,surface.x,surface.y,surface.z);
    }
    mesh.visible=false;haircuts.set(key,mesh);
    return mesh;
  }
  // A continuous sweep around the nape keeps a bob connected even when
  // a helmet or a change of distance hides the front locks.
  function bob(short){
    const arcs=Array.from({length:41},(_,i)=>(i/40-.5)*4.02);
    return accessory(short?'齐耳短发':'齐肩长发',44,skin=>{
      skin(24,arcs,(arc,y,x)=>{
        const r=sin(arc),v=cos(arc),tuft=sin(12*arc+.61*sin(5*arc));
        const tip=sqrt(.008+smooth((2.01-abs(arc))/.47)),heel=smooth((-y-.22)/.77);
        const pad=tip*x*(32+3*tuft)+(short?-8:9)*heel;
        const drop=short?104:132,lift=short?12:22;
        return [(83+pad)*r,(short?-16:-40)+y*drop*tip+heel*(5*tuft+lift*r*r),
          -9-(102+pad)*v+15*heel,'hair',.86+.173*x+.072*tuft+.12*y,arc/2,1.7-1.3*y];
      },Array.from({length:21},(_,i)=>2*i),Array.from({length:11},(_,i)=>4*i));
    });
  }
  const shortBob=bob(true),longBob=bob(false);
  function visitLocks(a,side,strand){
    const style=a.haircut;
    strand(sweep,-side,true);
    strand(style===1||style===4?sideSweep:sweep,side,true);
    if(style===0||style===3)strand(parting,side,true);
    if(style===1||style===3)strand(quiff,side);
    if(style===2||style===5){
      strand(centreLock,side,true);
      strand(flick,side);
    }
    if(style===4||style===5)strand(curtain,-side,true);
    if(style===0||style===4)strand(wisp,side);
    for(const s of [-1,1]){
      strand(temple,s);
      if(a.pony&&a.haircut!==4)strand(tendril,s);
    }
  }
  // Fit the brow and the smile to the skin. Keeping the outline on
  // the face prevents the far corner from hovering in a profile view.
  function expression(points,offset=.00175){
    return band(points.map(([x,y])=>[x,y,faceDepth(x,y)+offset]));
  }
  const angledBrow=expression([
    [.016,.014],[.016,.016],[.029,.017],[.029,.0213],
    [.043,.0186],[.043,.0215],[.057,.014],[.057,.0146]
  ]);
  const browLine=expression([
    [.018,.016],[.018,.0174],[.029,.018],[.029,.0213],
    [.045,.017],[.045,.0204],[.056,.013],[.056,.0138]
  ]);
  const closedEye=expression([
    [.019,-.014],[.019,-.013],[.029,-.009],[.029,-.005],
    [.043,-.009],[.043,-.0045],[.056,-.013],[.056,-.011]
  ],.0023);
  const lipLine=expression([
    [0,-.0677],[0,-.0652],[.008,-.0678],[.008,-.0653],
    [.016,-.065],[.016,-.063],[.021,-.0603],[.021,-.0597]
  ]);
  function face(parent,a,level,clock,season,ride,run,phase) {
    // A positive offset is the companion standing on the right. Look
    // back across the pair, taking turns instead of staring at the player.
    const seat=a.seat,chat=seat?seat.chat:a.pair?smooth(.4+.65*sin(clock*.93+a.phase)):0;
    const up=seat?seat.pitch:ride?(a.electric?-.18:-.25):run?-.113:(a.gear===2?.116:-.009)+.023*sin(phase);
    const nod=seat?seat.nod:chat*.048*sin(4.53*clock+a.phase)+a.wave*.036*sin(3.807*clock+a.phase);
    const yaw=seat?seat.turn:sin(clock*.71+a.phase)*(ride||run?.054:a.pair?.083:.16)
      -a.pair*(.25+chat*1.18)*(1-min(1,abs(a.look)))+a.look+(ride?.59*a.steer:0);
    // A 24 cm face and a narrower jaw. Hair, helmets, glasses and the
    // origin of a winter breath must turn and scale with the same skull.
    const {features,haircut}=a,round=features===0||features===4;
    const tilt=ride||run?0:(a.wave||0)*(.068+.015*sin(clock*3.3));
    const head=bone(parent,0,.698,.023,up+nod,yaw,.021*sin(phase)+tilt);
    head.scale(scale.set(round?1.094:1.022+.024*(features%3),round?.998:1.031,1.037));
    const skin=a.skin,hair=a.hair,cap=a.cap||season===3&&(a.style===0||a.style===3);
    part(level===1&&distant?midFace:cheeks,head,0,0,0,.187,.238,.205,skin);
    const lid=season===3&&!ride?(a.style===0?a.bag:a.parka):ride?a.bike:(a.style&1?a.coat:a.bag);
    // Fit the same shell inside a cap without cutting the nape short.
    const highPart=haircut%3===1;
    part(crown,head,0,cap?-.006:0,cap?-.008:0,cap?.228:.25,
      cap?.204:highPart?.255:.25,cap?.222:.25,hair);
    if(cap){
      if(level===0&&!ride){
        const sign=haircut&1?1:-1;
        for(let j=0;j<2;j++)for(const strip of hatFringe[j]){
          sew(head,strip,hair,j?sign:-sign,1,.412,.993,.003);
        }
      }
      if(level===0)emit(ride?roadHelmet:season===3?woolCap:ballCap,head,lid);
      else{
        part(egg,head,0,.088,-.009,ride?.227:.215,ride?.186:season===3?.177:.14,ride?.259:.236,lid);
        if(ride)part(rounded,head,0,.169,.002,.027,.021,.13,lace,-.14);
        else if(season===3)part(egg,head,0,.055,-.006,.24,.068,.274,lid);
        else part(rounded,head,.001,.048,.115,.171,.014,.127,lid,.149);
      }
      if(ride&&level===0){
        part(rounded,head,0,.066,-.132,.074,.017,.012,lace,-.16);
        part(rounded,head,0,.065,-.139,.038,.011,.008,0xfd6641,-.16);
        for(const s of [-1,1]){
          link(spar,head,.098*s,.046,.031,.086*s,-.049,.036,.007,.01,ink);
          link(spar,head,.086*s,-.049,.036,.049*s,-.094,.048,.007,.01,ink,.002);
          link(spar,head,.049*s,-.094,.048,.023*s,-.1,.057,.008,.01,ink,.002);
          link(spar,head,.023*s,-.1,.057,0,-.102,.06,.008,.01,ink,.001);
        }
      }else if(!ride&&season===3&&a.pony&&a.style===0)part(egg,head,0,.186,-.025,.045,.045,.046,a.accent);
    }else{
      // Sweep the fringe towards the temples rather than across the eyes.
      // The part, height and overhang vary without consuming scene randomness.
      const sign=haircut%2?1:-1,lift=(haircut%3)*.005;
      if(level!==0){
        part(egg,head,-.037*sign,.081+lift,.058,.138,.079,.085,hair,-.17,-.29*sign,.449*sign);
        part(egg,head,.057*sign,.077,.051,.086,.078,.088,hair,.038,.389*sign,-.56*sign);
      }else{
        part(egg,head,0,.091-.004*(haircut%3),.055,.168,.071,.091,hair,.071);
        emit(hairStyle(a),head,a.hair);
        for(const s of [-1,1])part(egg,head,.081*s,.044,.022,.056,.114,.097,hair,.034,.29*s,.056*s);
        if(a.pony&&haircut===4){
          for(let j=0;j<2;j++)part(rounded,head,.077,.054+j*.011,.086,.033,.006,.008,j?lace:a.accent,0,.78,-.32);
        }
      }
    }
    if(a.pony){
      if(haircut===0||haircut===2){
        part(haircut===2?shortBob:longBob,head,0,cap?-.008:0,0,cap?.924:1,cap?.837:1,cap?.936:1,hair);
      }else if(haircut===4&&!cap){
        if(level!==0)part(egg,head,0,.144,-.078,.116,.126,.116,hair);
      }else{
        if(level===0){
          const band=bone(head,0,.021,-.128,.252+.123*cos(phase*2),0,.182*sin(phase));
          if(closePortrait)emit(ribbon,band,a.accent);
          else part(egg,band,0,0,-.008,.088,.039,.089,a.accent);
          emit(tail,band,hair);
        }else{
          part(egg,head,0,.024,-.132,.075,.087,.092,a.accent);
          part(egg,head,.023*sin(phase),-.076,-.159,.087,.217,.082,hair,.289+.148*cos(phase*2),0,.182*sin(phase));
        }
      }
    }
    if(level!==0){
      for(const s of [-1,1])part(egg,head,s*.036,eyeLine,.089,.023,.017,.008,0x352231,0,.52*s);
      part(egg,head,0,-.066,.095,.029,.004,.007,0x843f46);
      return;
    }
    // Brows, lids and the smile follow the same greeting. Vary the
    // blink period without consuming the seeded route generator.
    const beat=(clock+a.phase)%(3.32+.19*features)-.095;
    const blink=posing?0:smooth(1-abs(beat)/(beat<0?.074:.128));
    const smile=max(a.wave||0,chat*.78),lift=smile*.0024;
    const happy=!posing&&a.wave>.85&&(features===1||features===4);
    const closed=blink>.78||happy;
    const eyeH=(features===1?.943:features===3?.871:features===5?.91:round?1.08:1)*(1-.91*blink)*(1-.124*smile);
    if(!closed)part(eyes,head,0,eyeLine+lift,0,1,eyeH,1,irises[features]);
    const frame=features%2?ink:0x724832;
    if(winterEye&&!ride)exhale(head,a,clock,run);
    for(const s of [-1,1]){
      sew(head,features%2?angledBrow:browLine,hair,s,1,1,1,lift);
      if(closed)sew(head,closedEye,hair,s,1,1,1,lift);
      if(a.eyeglass){
        part(glasses,head,s*.038,-.009,.102,.068,.052,.06,frame,0,.27*s);
        link(rounded,head,s*.07,-.003,.093,s*.094,.003,.049,.005,.005,frame,.002);
        link(rounded,head,s*.094,.003,.049,s*.099,.006,.001,.005,.005,frame,.002);
        part(egg,head,s*.07,-.003,.093,.008,.007,.007,0xe1bc7a);
      }
      const curl=smile*.384;
      sew(head,lipLine,0x78363d,s,(round?.944:.921)+.119*smile,1+curl,1,.066*curl);
    }
    part(egg,head,0,-.0682,faceDepth(0,-.0682)+.0014,.018,.0037,.0026,0xdf8279);
    const voice=seat?seat.voice:chat;
    if(voice>.03)part(egg,head,0,-.0668,faceDepth(0,-.0668)+.0021,.021,.003+voice*.007*(1+sin(clock*11+a.phase)),.004,0x803b42);
    if(a.eyeglass)part(rounded,head,0,-.004,.108,.021,.004,.008,frame);
  }
  function parkaHem(a){
    return a.role===WALK&&!a.seat?(a.style%2?.026:a.style===4?.067:.094):0;
  }
  // Project each pattern onto the actual shirt, including the curves at the
  // chest and waist. Widths are fractions of the local girth.
  function front(rows,lift=.003,back=false,p=shell.geometry.attributes.position,n=columns){
    function project(u,y){
      const unit=(y-.257)/.556;
      let lo=0;
      while(lo+2*n<p.count&&unit>p.getY(lo+n))lo+=n;
      const f=clamp((unit-p.getY(lo))/(p.getY(lo+n)-p.getY(lo)));
      const x=i=>p.getX(lo+i)*(1-f)+p.getX(lo+n+i)*f;
      const z=i=>{
        const j=lo+(back?n/2-i-1:i);
        return p.getZ(j)*(1-f)+p.getZ(j+n)*f;
      };
      const r=abs(u)*x(2),j=r<x(1)?0:1;
      const depth=z(j)+(z(j+1)-z(j))*clamp((r-x(j))/(x(j+1)-x(j)));
      return [.36*x(2)*(back?-u:u),y,.235*depth+(back?-lift:lift)];
    }
    const points=[];
    for(const [a,y,b,h=y] of rows)points.push(project(a,y),project(b,h));
    return band(points);
  }
  const crest=front([[.286,.397,.62],[.29,.368,.617],[.312,.343,.593],[.44,.328,.465]],.005);
  const enamel=front([[.325,.391,.574],[.328,.368,.57],[.353,.348,.549],[.44,.337,.464]],.006);
  const initial=front([[.39,.384,.497],[.39,.379,.503],[.385,.355,.469],[.385,.352,.441]],.007);
  const drawstring=front([[.218,.501,.261],[.194,.449,.235],[.201,.407,.241],[.218,.366,.255]],.005);
  const placket=front([[-.064,.513,.064],[-.06,.494,.06],[-.058,.444,.058],[-.057,.409,.057]],.004);
  const lapel=front([[.238,.526,.343,.516],[.085,.504,.343,.494],[.147,.479,.343,.47],[.337,.443,.343,.442]],.007);
  const collar=front([[.343,.516,.638,.51],[.343,.494,.565,.489],[.343,.47,.481,.468],[.343,.442,.349,.443]],.007);
  const slash=front([[.439,.173,.491],[.556,.139,.608],[.658,.1,.71],[.75,.089,.81]],.005);
  const zipper=front([[-.027,.519,.027],[-.024,.472,.024],[-.025,.427,.025],[-.026,.374,.026]],.004);
  const midZip=front([[-.026,.374,.026],[-.026,.326,.026],[-.03,.249,.03],[-.03,.185,.03]],.004);
  const lowerZip=front([[-.03,.185,.03],[-.03,.143,.03],[-.03,.064,.03],[-.03,.036,.03]],.004);
  const undershirt=front([[-.346,.517,.346],[-.268,.474,.268],[-.157,.428,.157],[-.032,.385,.032]],.008);
  const stripe=front([[0,.305,0,.33],[.36,.334,.36,.36],[.831,.379,.831,.401],[.984,.393,.984,.415]],.008);
  const stripeEdge=front([[0,.29,0,.299],[.36,.319,.36,.327],[.831,.363,.831,.372],[.984,.376,.984,.385]],.008);
  const sidePanel=front([[.942,.338,.995],[.826,.206,.997],[.826,.143,.997],[.826,.064,.997]],.006);
  // Sew the rear yoke and a loop below the collar to the actual back.
  // The two halves share their centre edge as the shoulders rotate.
  const yoke=front([[0,.379,0,.396],[.321,.391,.321,.407],
    [.556,.415,.556,.432],[.72,.433,.72,.447]],.004,true);
  const piping=front([[0,.364,0,.37],[.321,.376,.321,.382],
    [.556,.4,.556,.406],[.72,.418,.72,.424]],.004,true);
  const neckTab=front([[-.149,.517,.149],[-.128,.513,.128],
    [-.095,.506,.095],[-.036,.502,.036]],.004,true);
  // Sample the exact front edge at every stitched row. The parka is
  // stretched downwards at the waist while the neck stays at the same height.
  function fastener(pool,n,last){
    const p=pool.geometry.attributes.position,zip=[];
    const y=i=>.257+.556*p.getY(n*i),z=i=>.289*p.getZ(n*i);
    for(let k=last;k>=3;k-=3){
      const points=[];
      for(let j=k;j>=k-3;j--)points.push([-.007,y(j),z(j)+.003],[.007,y(j),z(j)+.003]);
      zip.push(band(points));
    }
    const pocket=front([[.451,.174,.53],[.551,.142,.633],[.657,.105,.738],[.722,.079,.806]],.006,false,p,n);
    const pull=front([[-.045,.421,.052],[-.042,.406,.056],[-.01,.389,.072],[.011,.375,.085]],.01,false,p,n);
    return {zip,pocket,pull};
  }
  const downZip=fastener(quilt,12,15),jacketZip=fastener(shell,columns,9);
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
    if(jersey||summer&&ride){
      for(const s of [-1,1]){
        sew(body,yoke,thread,s,w,1,d);
        sew(body,piping,trim,s,w,1,d);
      }
    }else if(summer)sew(body,neckTab,trim,1,w,1,d);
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
        sew(body,placket,thread,1,w,1,d);
        for(const s of [-1,1]){
          sew(body,lapel,thread,s,w,1,d);
          sew(body,collar,thread,s,w,1,d);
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
    const m=body.elements,slim=a.pony?.927:1,collarRing=closePortrait?fineCollar:roundRing;
    bodyScale=sqrt(m[0]**2+m[1]**2+m[2]**2);
    upright(body);
    line[0].set(0,.5,.017).applyMatrix4(body);
    line[1].set(0,.65,.02).applyMatrix4(body);
    beginStrip=nLimb;
    if(collar){
      // A crew neck sits lower than an anorak. The ribbing turns into
      // the neckline on a shared edge, with no skin poking through it.
      section(.085,.083,.06,-.012,collar,.78,-.84,5,collarRing);
      const {x,y,z}=axes[5];
      z.addScaledVector(y,-.246).normalize();
      y.crossVectors(z,x);
      const fold=crew?0:.07;
      section(.213+fold,.111,.092,-.005,collar,.87,-.29,5,collarRing);
      if(closePortrait)section(.296+fold,.107,.089,-.005,collar,1.01,.86,5,collarRing);
      section(.372+fold,.084,.074,-.005,collar,.995,1.9,5,collarRing);
      if(closePortrait)section(.375+fold,.078,.07,-.006,collar,.81,1.2,5,collarRing);
      section(.382+fold,.074,.067,-.006,a.skin,.89,1.14,5,collarRing);
      section(.434+fold*.6,.059*slim,.056,-.003,a.skin,1,.71,5,collarRing);
      upright(body);
    }else section(.21,.072,.064,.002,a.skin,.74,-.4,5,collarRing);
    section(.505,.046*slim,.045,-.003,a.skin,.954,.31,5,collarRing);
    if(closePortrait)section(.578,.04*slim,.043,-.003,a.skin,.79,.11,5,collarRing);
    section(.69,.042*slim,.044,-.004,a.skin,.64,-.12,5,collarRing);
    section(.965,.056*slim,.055,-.004,a.skin,.533,-.32,5,collarRing);
  }
  function hood(body,a,wide,winter,level,coat){
    // Let the folds rest on the top of a pack, or drop between the
    // shoulder blades if it isn't there.
    const raised=a.gear===1;
    if(level===0)part(foldedHood,body,0,raised?.157:0,raised?-.028:0,
      wide/.36,raised?.71:1,winter?1.16:1,coat);
    else part(egg,body,0,raised?.48:.451,winter?-.128:-.114,wide*.81,
      raised?.132:.18,winter?.197:.169,coat,.205);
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
      // Tilt a tapered crown down over the nape. Keep the rider's
      // helmet, ponytail and bag in silhouette after the face LOD ends.
      part(spar,body,0,.553,.012,.093,.168,.094,a.skin);
      part(joint,body,0,.694,.03,.194,.231,.202,a.skin);
      const cap=a.cap||winter&&(a.style===0||a.style===3);
      const lid=ride?a.bike:winter?(a.style===0?bag:a.parka):a.style&1?a.coat:bag;
      part(joint,body,0,cap?.716:.735,-.016,cap?.191:.229,cap?.159:.196,cap?.196:.247,a.hair,-.924);
      if(cap)part(egg,body,0,.785,.003,.256,.189,.284,lid,ride?-.24:-.105);
      if(a.pony)part(egg,body,0,.68,-.109,.098,.182,.102,a.hair,.287);
      if(a.gear===1)part(rounded,body,0,.217,winter?-.201:-.172,.281,.396,.158,bag,-.058);
      if(a.gear===3)part(rounded,body,.142,.051,-.143,.132,.253,.245,bag,0,.479);
      return;
    }
    const polo=season===1&&!run&&!ride&&a.style%3!==1&&a.style!==3;
    const collar=run?trim:polo?a.style===5?ink:lace:coat;
    if(level===0)neckline(body,a,winter&&!run?0:collar,lightWear);
    else part(joint,body,0,.573,.021,.104,.162,.107,a.skin);
    if(winter&&!run){
      const scarf=a.style===0||a.style===5;
      // A folded anorak hood or a loose woollen scarf. The longer end
      // sways slightly as the shoulders twist, staying clear of the face.
      if(!scarf)hood(body,a,wide,true,level,coat);
      if(closePortrait)emit(scarf?scarfRing:paddedNeck,body,scarf?trim:coat);
      else part(joint,body,0,.5,.008,.317,.135,.3,scarf?trim:coat);
      if(scarf){
        const swing=.124+.047*sin(phase-.6);
        part(rounded,body,.045,.367,.153,.097,.271,.024,trim,-.078,0,swing);
        part(rounded,body,-.038,.418,.154,.092,.175,.031,trim,-.044,0,-.155);
        if(level===0){
          for(const y of [.255,.277])part(rounded,body,.045+(.367-y)*swing,y,.174,.097,.011,.009,bag,0,0,swing);
          for(let j=-2;j<=2;j++)part(spar,body,.045+.14*swing+j*.017,.22+j*.017*swing,.168,.009,.035,.01,trim,-.14,0,swing);
        }
      }else if(level===0){
        if(!closePortrait)part(joint,body,0,.536,.007,.309,.038,.293,bag);
        for(const s of [-1,1]){
          link(spar,body,.057*s,.488,.13,.071*s,.35,.147,.007,.007,trim);
          part(spar,body,.071*s,.352,.148,.014,.029,.014,metal);
        }
      }
    }else{
      if(level!==0)part(joint,body,0,.542,.008,.194,.045,.166,collar,.202);
      if(!run&&season!==1&&a.style!==4){
        hood(body,a,wide,false,level,coat);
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
    }else if(level===0&&winter){
      const {zip,pocket,pull}=insulated?downZip:jacketZip;
      const h=1+(hem+tall)/.556,dy=.535*(1-h);
      for(const panel of zip)sew(body,panel,bag,1,1,h,1,dy);
      sew(body,pull,metal,1,wide/.36,h,1,dy);
      for(const s of [-1,1])sew(body,pocket,bag,s,wide/.36,h,1,dy);
    }else if(level!==0&&(a.style===1||winter)){
      part(rounded,body,0,.211-hem*.5,winter?.133:.112,.014,.451+hem,.041,bag);
    }else if(level!==0){
      if(a.style===4){
        for(let i=0;i<3;i++)part(rounded,body,0,.311-i*.037,.094-i*.005,wide*(.68-i*.04),.019,.032,i===1?bag:trim);
      }else part(rounded,body,.074,.359,lightWear?.101:.114,.053,.045,.013,trim,.05,.305);
    }
    if(a.gear===1){
      const width=wide/(winter?.349:.37),depth=winter?1.245:lightWear?1:1.098;
      if(level===0)part(rucksack,body,0,0,winter?.009:0,width,1,depth,bag);
      else{
        part(rounded,body,0,.208,-.176,.291,.397,.168,bag,-.056);
        part(rounded,body,0,.144,-.264,.24,.158,.061,bag,-.061);
        part(rounded,body,0,.247,-.262,.237,.015,.028,trim,-.067);
        part(rounded,body,0,.315,-.257,.077,.052,.028,trim,-.067);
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
        }
      }
      if(level===0&&a.style>3){
        if(closePortrait)part(flask,body,.151*width,0,-.161*depth,1,1,1,trim);
        else{
          part(spar,body,.151*width,.175,-.158*depth,.067,.22,.063,trim);
          part(spar,body,.151*width,.299,-.158*depth,.041,.036,.041,bag);
        }
      }
    }else if(a.gear===3){
      const x=winter?.157:.137,z=winter?-.171:lightWear?-.139:-.15;
      const swing=.078*sin(phase);
      if(level===0){
        part(webbing,body,0,0,0,winter?1.128:1,1,winter?1.36:lightWear?1:1.118,bag);
        part(messenger,body,x,.182,z,1,1,1,bag,swing,.479);
      }else{
        link(rounded,body,-.127,.462,-.088,x-.058,.157,z-.088,.037,.02,bag,.025);
        link(rounded,body,-.127,.463,.104,0,.324,winter?.161:.117,.037,.02,bag,.014);
        link(rounded,body,0,.324,winter?.161:.117,.184,.208,.038,.037,.02,bag,.017);
        link(rounded,body,.184,.208,.038,x+.06,.151,z+.105,.037,.02,bag,.021);
        part(rounded,body,x,.054,z,.118,.256,.253,bag,swing,.479);
        part(rounded,body,x+.05,.105,z-.027,.024,.107,.259,trim,swing,.479);
      }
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
  function plantShoe(frame,x,ay,z,angle,lift,fan=0){
    const m=frame.elements,size=m[5],c=cos(angle),s=sin(angle);
    const X=m[12]+x*m[0]+z*m[8],Z=m[14]+x*m[2]+z*m[10];
    const u=cos(fan),w=sin(fan),xx=m[0]*u-m[8]*w,xz=m[2]*u-m[10]*w;
    const zx=m[8]*u+m[0]*w,zz=m[10]*u+m[2]*w;
    let rise=-.065;
    for(let i=0;i<sole.length;i++){
      const v=sole[i],d=v[1]*s+v[2]*c;
      const h=floorAt(X+xx*v[0]+zx*d,Z+xz*v[0]+zz*d,m[13]);
      rise=max(rise,h+.003-m[13]-size*(ay-lift+v[1]*c-v[2]*s));
    }
    return min(rise,.073)/size;
  }

  const shoePanel=band([
    [.05,-.004,-.029],[.051,-.018,-.029],[.052,-.019,.014],[.053,-.04,.014],
    [.052,-.024,.05],[.053,-.039,.05],[.052,-.028,.101],[.053,-.035,.101]
  ]);
  function legs(frame,body,a,level,season,s,hipY,hipZ,ankleY,ankleZ,toe,run,ride,sway=0,x=s*.093,fan=0){
    const short=(run&&season!==3)||(season===1&&a.style===4),walk=!ride&&!run&&!a.seat;
    const shift=sway*(ride?.36:.68);
    if(!ride)hipY+=s*shift*.32;
    // The hips carry most of the lateral shift. Keep the knees between
    // the hips and the planted shoes even when switching to simpler limbs.
    const hx=(walk?s*.078:x*.837)+shift,kx=walk?s*.08+shift*.38:x*(ride?.909:.838)+shift*.32;
    const knee=a.seat?a.feet[s>0?1:0].knee:hinge(hipY,hipZ,ankleY,ankleZ,ride?.364:.39,ride?.361:.383,1,walk);
    const ky=knee[0],kz=knee[1];
    const shape=level===2?spar:joint,shirt=short?a.skin:a.leg;
    if(level===0){
      limb(frame,x,ankleY,ankleZ,kx,ky,kz,hx,hipY,hipZ,true);
      trouser(body,s,a,short,run,ride,season===3?parkaHem(a):0);
    }else link(shape,frame,x,ankleY,ankleZ,kx,ky,kz,short?.096:.123,short?.103:.132,shirt,.074);
    if(level!==0&&(!short||level===2)){
      // The trouser leg emerges at the coat hem. Keeping its upper end
      // tucked behind the flap avoids a triangular break at toe-off.
      const covered=season===3?parkaHem(a):0;
      const end=covered?.043+covered:.012;
      link(shape,frame,kx,ky,kz,hx,hipY-end,hipZ,covered?.139:.154,covered?.146:.169,a.leg,.061);
    }
    if(level===2){
      const c=cos(toe),t=sin(toe),d=.055*c-.044*t;
      part(rounded,frame,x+sin(fan)*d,ankleY-.044*c-.055*t,ankleZ+cos(fan)*d,soleWidth,.102,.243,a.shoe,toe,fan);
      return;
    }
    if(level===1&&short){
      const u=run?.364:.245,mid=kx+(hx-kx)*u,y=ky+(hipY-ky)*u,z=kz+(hipZ-kz)*u;
      link(joint,frame,kx,ky,kz,mid,y,z,.105,.114,a.skin,.055);
      link(joint,frame,mid,y,z,hx,hipY-.013,hipZ,.159,.166,a.leg,.057);
      link(joint,frame,x,ankleY,ankleZ,x*.752+kx*.248,ankleY*.752+ky*.248,ankleZ*.752+kz*.248,.09,.097,lace,.025);
    }
    const foot=bone(frame,x,ankleY,ankleZ,toe,fan);
    // A low toe box merges into a raised instep. The outsole and pedal
    // reference point remain the same on bicycles and electric scooters.
    if(closePortrait){
      emit(trainer,foot,a.shoe);
      return;
    }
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
  // Trim and the main dye share one surface. Colours tagged 151 stay
  // fixed (metal, rubber and paper), 152 picks a contrasting thread.
  function accessory(name,cap,make,satin=false){
    const p=[],dye=[],tag=[],idx=[],mid=[],street=[];
    // Reuse the same vertex buffers for all three ranges. Thin the
    // shortest arcs first, then skip intermediate rings and small trim.
    function skin(n,rows,point,keep,broad=keep){
      const base=p.length/3;
      for(const row of rows){
        const start=p.length/3;
        for(let i=0;i<n;i++){
          const angle=i*TAU/n;
          const [x,y,z,paint,gain=1,u,t]=point(row,sin(angle),cos(angle),i,n);
          p.push(x*.001,y*.001,z*.001);
          if(paint==='hair'){
            // A strand takes its dye from the student and keeps its
            // own longitudinal coordinates for the moving highlight.
            tag.push(150);dye.push(gain,u,t);
          }else{
            const fixed=typeof paint==='number',c=fixed?tint(paint):null;
            tag.push(satin?(fixed?153:149):fixed?151:paint===true?152:0);
            dye.push(gain*(c?.r??1),gain*(c?.g??1),gain*(c?.b??1));
          }
          if(start>base){
            const a=start+i,b=start+(i+1)%n;
            idx.push(a-n,b-n,a,b-n,b,a)
          }
        }
      }
      const top=p.length/3-n;
      for(let i=1;i<n-1;i++)idx.push(base,base+i+1,base+i,top,top+i,top+i+1);
      function simplify(indices,stride,select){
        let last;
        for(let j=0;j<rows.length;j++){
          if(select?!select.includes(j):indices===street&&j%2&&j!==rows.length-1)continue;
          const start=base+j*n;
          if(last!==undefined)for(let i=0;i<n;i+=stride){
            const k=(i+stride)%n;
            indices.push(last+i,last+k,start+i,last+k,start+k,start+i);
          }
          last=start;
        }
        for(let i=stride;i<n-stride;i+=stride)
          indices.push(base,base+i+stride,base+i,top,top+i,top+i+stride);
      }
      if(keep!==false)simplify(mid,n%2===0?2:1,keep);
      if(broad!==false){
        const stride=n>=80?8:n>=16&&n%4===0?4:n>=12&&n%3===0?3:n%2===0?2:1;
        simplify(street,stride,broad);
      }
    }
    function curve(u,k){return Math.sign(u)*abs(u)**k}
    make(skin,curve);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(dye,3));
    g.setAttribute('campusPart',new T.Float32BufferAttribute(tag,1));
    g.setIndex(idx);g.computeVertexNormals();
    function reduced(indices){
      const cut=new T.BufferGeometry();
      cut.attributes={...g.attributes};
      cut.setIndex(indices);
      return cut;
    }
    const item=batch(name,g,cap),coarse=reduced(street);
    item.apparel=true;item.band=0;
    tailor(item,[g,reduced(mid),coarse,coarse]);
    return item
  }
  // Cut a strip perpendicular to the centreline. Across a shoulder
  // the width follows X. Around the waist the wide face stays upright.
  function belt(skin,path,width,depth,waist=false){
    const rows=path.map(([x,y,z],i)=>{
      const a=path[max(0,i-1)],b=path[min(i+1,path.length-1)];
      const along=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
      const u=waist?new T.Vector3(0,1,0):new T.Vector3(1,0,0);
      u.projectOnPlane(along).normalize();
      const v=new T.Vector3().crossVectors(u,along);
      return [x,y,z,u.multiplyScalar(width),v.multiplyScalar(depth)]
    });
    skin(8,rows,([x,y,z,u,v],s,c)=>{
      const k=Math.sign(s)*sqrt(abs(s)),d=Math.sign(c)*sqrt(abs(c));
      return [x+u.x*k+v.x*d,y+u.y*k+v.y*d,z+u.z*k+v.z*d,null,.79+.18*abs(c)]
    });
  }
  const webbing=accessory('斜挎肩带',16,(skin,curve)=>{
    belt(skin,[[177,145,-41],[195,159,-19],[196,173,12],[188,183,39],
      [165,196,67],[137,211,86],[112,226,98],[81,252,108],[39,295,116],
      [-17,351,120],[-74,414,108],[-113,463,82],[-119,503,49],
      [-120,523,13],[-119,520,-26],[-113,496,-62],[-94,454,-89],
      [-64,408,-107],[3,317,-114],[46,244,-116],[64,216,-132],
      [71,192,-149],[76,176,-171],[80,149,-196]],18,6);
    for(const [w,d,t] of [[24,8,metal],[17,9,ink]])skin(8,[[1],[-1]],([k],s,c)=>{
      const a=w*curve(s,.541),b=k*(w-9);
      return [64+.692*a+b*.722,271+.722*a-b*.692,113+d*c+.102*(a-b),t]
    });
  });
  const messenger=accessory('帆布挎包',16,(skin,curve)=>{
    const saddle=0xac7b4a,latch=0xc5a473;
    // Body and folded gusset. The flap turns over the mouth of the
    // bag. A double row of topstitching runs above the rounded edge.
    skin(20,[[-249,35,91,.72],[-243,48,113,.84],[-233,56,122,.94],
      [-221,58,128],[-201,59,129],[-131,58,129],[-54,51,126],
      [-21,49,121],[-14,47,119,.71],[-8,41,107,.71]],
      ([y,w,d,l],s,c)=>[w*curve(s,.521),y,d*curve(c,.407),null,l]);
    skin(16,[[-131,63,5,98,.64],[-127,64,8,114,.88],[-114,65,8,123],
      [-96,65,8,127],[-42,60,9,128],[-19,55,12,128],[-8,45,18,125],
      [-3,24,36,121],[1,4,41,116],[2,-5,29,99]],
      ([y,x,w,d,l],s,c)=>[x+w*curve(s,.627),y,d*curve(c,.26),null,l??1.25]);
    for(const y of [-118,-113])skin(8,[[y],[y+1.8]],
      ([h],s,c)=>[72+s*2,h,c*106,true,.717],false);
    for(const side of [-1,1]){
      const z=side*73;
      skin(8,[[-168,9,58],[-161,13,61],[-114,13,74],[-76,13,72],[-72,10,71]],
        ([y,d,x],s,c)=>[x+s*4,y,z+d*curve(c,.573),saddle]);
      skin(8,[[-151,14],[-147,17],[-129,17],[-126,14]],
        ([y,d],s,c)=>[69+5*curve(s,.4),y,z+d*curve(c,.43),latch]);
      skin(8,[[-146,11],[-131,11]],([y,d],s,c)=>[73+s*2,y,z+d*curve(c,.54),0x6a5037]);
      skin(6,[[-97,3],[-91,3]],([y,d],s,c)=>[76+s*1.7,y,z+d*c,latch],false);
    }
    skin(10,[[-51,22],[-47,25],[-28,23],[-26,20]],
      ([y,d],s,c)=>[69+s*3-.14*(y+49),y,d*curve(c,.4),saddle]);
    skin(6,[[-41,16],[-38,16]],([y,d],s,c)=>[71+s*1.4,y,c*d,0x533823]);
  });
  const flask=accessory('随行保温杯',16,skin=>{
    skin(20,[[62,23,ink],[66,32,ink],[74,34],[228,34],[248,33],[254,31],
      [262,23],[265,22,metal],[269,22,metal],[271,22,ink],[272,27,ink],
      [276,28,ink],[300,28,ink],[304,25,ink],[306,16,ink],[308,15,metal]],
      ([y,r,t],s,c)=>[s*r,y,c*r,t]);
    // The elastic pocket grips the bottle below its steel shoulder.
    skin(18,[[50,23,.72],[58,35,.89],[82,38,.97],[154,38,.86],
      [158,39,.99],[165,39,.96],[169,36,.69],[168,33,.61]],
      ([y,r,l],s,c)=>[r*s,y,c*r,0x384151,l]);
    skin(8,[[280,8],[284,10],[293,10],[296,8]],
      ([y,w],s,c)=>[27+c*3.4,y,-w*s,true],false);
  },true);
  // A fixed knot sits at the nape. Swing the strands around that pivot
  // so a ponytail can never pull away from the head during a stride.
  const ribbon=accessory('绒面发圈',16,skin=>{
    skin(36,[[-17,28],[-13,37],[-6,41],[11,40],[16,32],[17,27]],
      ([y,w],s,c,i)=>{
        const k=i%3?1:.921;
        return [s*w*k,y,-8+c*w*k,null,i%3?.984:.719]
      });
  });
  const tail=accessory('马尾发束',16,skin=>{
    skin(18,[[-205,4,5,-4,-16],[-196,9,8,-2,-12],[-177,19,15,-3,-6],
      [-148,29,28,0,-6],[-98,39,41,2,-14],[-54,42,38,1,-19],
      [-21,35,32,0,-16],[-9,26,27,0,-7],[14,26,21,1,9],[23,27,18,0,24]],
      ([y,w,d,x,z],s,c,i)=>[x+w*s,y,z+d*c,null,.84+.06*(i%3)+.25*smooth(1-abs(y+95+12*s)/34)]);
    for(const side of [-1,1])skin(8,[[-182,1,13,2],[-159,8,19,-9],[-117,11,27,-33],
      [-80,13,25,-44],[-41,11,16,-42],[-13,8,7,-28],[-3,5,2,-14]],
      ([y,r,x,z],s,c)=>[side*x+r*s,y,z+r*c,null,.95+.19*c]);
  },true);

  const ballCap=accessory('六片遮阳帽',16,(skin,curve)=>{
    // Six sewn panels. Concentrate the angular samples on each seam.
    skin(48,[[40,99,112,.7],[43,105,117,.81],[56,107,119,.97],[81,108,119,1],
      [101,105,116,1],[122,95,105,1],[142,74,83,1],[155,43,49,.96],[160,12,13,.83]],
      ([y,w,d,l],s,c,i,n)=>{
        const j=i%8,offset=j===1?-.676:j===7?.676:0;
        const a=(i+offset)*TAU/n;
        const k=j?1:.989;
        return [w*k*sin(a),y,-9+d*k*cos(a),null,l*(j?1:.64)]
      });
    skin(12,[[158,8],[161,9],[164,7],[165,3]],([y,r],s,c)=>[r*s,y,-9+r*c,null,.91]);
    // Bound peak: roll the leading edge towards both temples.
    skin(32,[[-4,81,59,.55],[-3,88,66,.71],[-1,89,67,.97],[2,89,67,1],
      [4,87,65,.79],[5,83,60,1]],([y,w,d,l],s,c)=>{
        const x=w*curve(s,.823);
        return [x,49+y-16*(x/89)**2-7*c,115+d*curve(c,.6)-7*s*s,null,l]
      });
    // Raised gold and ivory roundel stitched to the front pair of panels.
    skin(24,[[107,17,ink],[110,17,lace],[112,16,lace],[112.5,13,0x264661],[113,12,0x264661]],
      ([z,r,t],s,c)=>[-s*r,88+c*r,z-.09*r*c,t]);
    skin(12,[[80,1],[86,3],[91,10],[95,9]],
      ([y,w],s,c)=>[s*w,y,113.4-.09*(y-88)+1.6*c,0xf6d684]);
  });
  const woolCap=accessory('翻边针织帽',16,(skin,curve)=>{
    skin(32,[[38,92,102],[52,104,113],[78,109,119],[97,109,117],[122,103,108],
      [148,82,91],[165,51,59],[173,17,22]],([y,w,d],s,c,i)=>[
      s*w,y,-12-(y-98)*.075+c*d,null,i%4?.991:.835]);
    skin(96,[[22,109,125,.64],[26,115,132,.82],[33,118,134,.97],
      [65,118,134,1],[72,117,132,.96],[77,111,125,.815]],
      ([y,w,d,l],s,c,i)=>{
        const k=i%3?1:.987;
        return [s*w*k,y,-6+c*d*k,null,l*(i%3?1:.712)]
      });
    // The cuff hugs the same ellipse as the wool ribs.
    skin(56,[[34,118,135,.65],[35,119,135,1],[39,119,135,1],[40,118,135,.65]],
      ([y,w,d,l],s,c)=>[w*s,y,-6+d*c,lace,l]);
    skin(12,[[42,13],[44,16],[61,16],[64,13]],([y,w],s,c)=>{
      const x=w*curve(s,.297),z=3*curve(c,.43);
      return [49+.928*x+.371*z,y,117-.371*x+.928*z,0xbe9061]
    });
    for(let i=0;i<2;i++)skin(8,[[48+5*i,8],[50+5*i,8]],
      ([y,w],s,c)=>[51+s*w*.928,y,120.4-.371*s*w+1.2*c,0x76442d]);
  });
  const roadHelmet=accessory('通风骑行头盔',16,skin=>{
    // Channel the shell itself instead of resting dark ellipsoids on
    // top of it. Each recessed intake has a painted edge and a dark bed.
    skin(64,[[34,91,104,0,ink],[39,108,121,0,ink],[47,110,122,0,ink],
      [49,113,127,0],[57,114,129,0],[86,112,128,0],[113,108,124,0],
      [118,106,122,.56],[135,98,110,1],[149,87,96,1],[161,72,81,1],
      [167,61,68,.54],[172,49,55,0],[178,25,29,0],[180,10,11,0]],
      ([y,w,d,v,t],s,c,i,n)=>{
        const k=min(i,n-i),side=min(k,n/2-k);
        const vent=(side===4||side===5||side===10||side===11)&&v>0;
        const lip=side===3||side===6||side===9||side===12;
        const r=vent?1-.064*v:lip?1+.018*v:1;
        const color=t??(vent?ink:side<=1&&y>102?lace:null);
        return [s*w*r,y-(y<86?8*(1-c):0)-(vent?v*5:0),-8+c*d*r,color,lip?1.07:1];
      });
    skin(32,[[-3,91,55,.69],[0,95,59,.86],[4,94,57,1],[6,90,49,.82]],
      ([y,w,d,l],s,c)=>[w*s,45+y-9*s*s,82+d*c,ink,l]);
    for(const side of [-1,1]){
      skin(8,[[0,4],[.36,3.7],[.86,3],[1,1.4]],([t,r],s,c)=>{
        const u=.122+.499*t;
        return [side*111*sin(u)-side*2.5*s,87+17*t+r*c,129*cos(u)-8+2.2*s*side,lace]
      });
    }
  },true);

  // A rounded pack, outer pocket and two continuous shoulder straps.
  // Carry the front stays over the turn of the shoulder, never straight
  // across it. The two lower ends tuck in underneath the waist webbing.
  const rucksack=accessory('双肩包',16,(skin,curve)=>{
    function pocket(n,rows,k){
      skin(n,rows,([y,w,d,z,l=1,t],s,c)=>[curve(s,k)*w,y,curve(c,k)*d+z,t,l]);
    }
    pocket(24,[[12,89,65,-169,.71],[16,114,72,-169,.82],[30,135,79,-168,.86],
      [46,144,83,-168,.91],[52,145,83,-168,.95],[56,142,81,-167,.78],
      [63,144,82,-167,.97],[168,144,86,-170],[284,139,86,-173],[344,134,81,-171],
      [382,117,73,-171],[405,77,57,-164],[411,42,44,-161,.86]],.592);
    pocket(16,[[64,78,22,-248,.62],[78,112,37,-248,.92],[95,119,42,-249],
      [184,119,44,-249],[209,115,41,-248],[225,94,37,-247,.96],[229,78,29,-247,.82]],.49);
    pocket(16,[[234,99,10,-258,.69],[239,115,12,-257,.97,ink],[246,115,12,-257,1,metal],
      [248,114,12,-257,.94,ink],[253,99,10,-257,.9]],.536);
    pocket(12,[[292,32,6,-258,1,0x806044],[296,37,6,-258,1,0xb5875d],
      [334,37,6,-258,1,0xb5875d],[339,31,6,-258,1,0x806044]],.39);
    // Top handle over the zip, the pull-tab, and a woven patch.
    skin(8,[-1,-.9,-.66,-.35,0,.35,.66,.9,1],
      (k,s,c)=>[51*k,401+31*(1-k*k)-7*s,-167+9*c,null,.81]);
    skin(8,[[202,6],[206,8],[231,6],[245,6]],
      ([y,w],s,c)=>[-76+.189*(y-245)+s*w,y,-273+.125*(y-245)+4*c,metal]);
    for(const y of [308,317])skin(6,[[y,21],[y+3,20]],([h,w],s,c)=>[w*curve(s,.32),h,-264+c*1.7,0x51392e]);
    // Bind the outer pocket in reflective twill, with a stitched roundel
    // of two peaks and the sun. Follow the pocket's curve at the corners.
    skin(8,[-1,-.89,-.67,-.32,0,.32,.67,.89,1],
      (k,s,c)=>[108*k,182+9*k*k-3*s,-294+10*k**4+3*c,0xb6c7c6]);
    skin(20,[[-290,25,ink],[-295,27,0xdec392],[-297,26,lace],[-298,23,0x25455b],[-299,22,0x25455b]],
      ([z,r,t],s,c)=>[42+s*r,137+c*r,z,t],undefined,false);
    for(const [x,y,r] of [[36,128,11],[48,128,12]])skin(8,[[0,r],[5,r*.674],[r*1.49,1]],
      ([h,w],s,c)=>[x+w*curve(s,.47),y+h,-299+1.6*c,lace],undefined,false);
    skin(12,[[-298,4],[-301,5]],([z,r],s,c)=>[34+s*r,148+c*r,z,0xf1b551],undefined,false);
    for(const side of [-1,1]){
      // Each ring has its own pitch around the shoulder. The thickness
      // follows the tangent down the back and up the load-bearing pad.
      const rows=[[140,-124,13,5,.33],[308,-138,21,8,0],[398,-138,24,13,0],
        [461,-115,24,12,.537],[503,-77,25,13,.968],[522,-36,26,13,1.376],
        [529,4,26,12,1.57],[521,48,25,12,1.95],[498,78,25,13,2.397],
        [466,93,25,13,2.93],[408,99,24,13,3.14],[333,94,24,12,3.15],
        [285,91,23,10,3.18],[271,90,21,9,3.16],[254,89,12,7,3.16],[220,83,12,6,3.3]];
      skin(10,rows,([y,z,w,d,t],s,c)=>{
        const q=d*curve(c,.61);
        return [side*(116+5*smooth((365-y)/86))-w*curve(s,.62),y+q*sin(t),z-q*cos(t),null,.88+.09*c]
      });
      // Dull alloy sliders, a folded end, and two little bar tacks.
      skin(8,[[268,26,10],[271,27,11],[291,27,11],[294,26,10]],
        ([y,w,d],s,c)=>[121*side+w*curve(s,.472),y,92+d*curve(c,.5),metal]);
      skin(8,[[274,21],[288,21]],([y,w],s,c)=>[121*side+w*curve(s,.4),y,103+2*c,ink]);
      for(const y of [316,321])skin(6,[[y,19],[y+1.8,19]],([h,w],s,c)=>[121*side+w*curve(s,.4),h,106+c*1.3,null,1.42]);
      belt(skin,[[121*side,228,84],[133*side,219,81],[154*side,206,68],
        [173*side,196,44],[182*side,179,0],[177*side,157,-46],
        [152*side,142,-93],[119*side,124,-161]],12,5,true);
    }
  });
  // A folded hood has a rounded bottom, a narrow raised seam up the
  // back, a rolled lip and a shadowed interior tucked into the collar.
  const foldedHood=accessory('折叠兜帽',16,skin=>{
    skin(24,[[331,19,13,-124,.65],[337,53,28,-129,.72],[351,88,36,-135,.85],
      [389,119,46,-134,.99],[434,139,54,-129,.95],[452,142,52,-126,.79],
      [464,148,58,-121,.91],[496,145,65,-110,1],[522,134,62,-101,1.03],
      [531,119,51,-102,.98],[525,108,43,-104,.78],[505,98,39,-106,.54],
      [477,78,32,-111,.46],[451,23,14,-117,.38]],
      ([y,w,d,z,gain],s,c,i)=>{
        const upper=smooth((y-361)/151),back=max(0,-c);
        const tuck=sin(11*s+.013*y)*back*upper,spine=i===12;
        return [w*s,y+(12+12*upper)*s*s-19*upper*back+2*tuck,
          z+d*c+4*tuck-(spine?4:0),null,gain*(spine?.79:1+.058*tuck)]
      },[0,2,3,4,5,7,9,11,13]);
  });
  // Roll the padded collar into the neck opening. The rear edge is
  // higher than the front and the drawcords emerge beneath the lip.
  const paddedNeck=accessory('棉衣翻领',16,(skin,curve)=>{
    skin(32,[[449,138,131,.631],[462,151,142,.786],[486,158,147,.966],
      [503,154,144,.881],[508,151,142,.77],[516,154,147,.967],
      [542,149,142,1],[558,139,131,1],[566,116,111,.836],
      [563,82,84,.738],[548,68,69,.52],[526,61,62,.426]],
      ([y,w,d,l],s,c)=>[w*s,y+(15*s-22*c)*smooth((y-445)/97),9+d*c,null,l]);
  });
  const scarfRing=accessory('羊毛围脖',16,(skin,curve)=>{
    skin(32,[[438,115,119,.72],[454,139,141,.894],[477,149,151,.957],
      [496,147,148,.88],[505,141,141,.73],[510,149,147,.928],[527,152,151,1],
      [543,151,149,.931],[550,146,144,.765],[558,149,144,.976],[568,140,137,.99],
      [573,121,114,.897],[562,87,84,.702],[550,64,63,.61],[531,60,59,.48]],
      ([y,w,d,l],s,c)=>[w*s,y+(15-.23*(y-445))*s-c*14,10+c*d,null,l])
  });


  const trainer=accessory('系带运动鞋',32,(skin,curve)=>{
    // The lower two radii match the contact tests at heel strike and
    // at toe-off. Roll the rubber back in before reaching the upper.
    const rubber=0x8c8174,sole=0xf2ebda,welt=0xd9cbb8;
    skin(24,[[-94.5,45,94,55,rubber],[-93.5,50,106,55,rubber],
      [-90.58,54,117.6,55,welt],[-87,55,118,55,sole],[-81,56,119,55,sole],
      [-78,55,118,55,welt],[-77,55,118,55,sole],[-66,56,118,55,sole],
      [-61,55,117,55,sole],[-58,53,115,55,welt],[-57,50,111,55,welt]],
      ([y,w,d,z,t],s,c)=>[w*curve(s,.745)*(1+.046*c),y,z+d*curve(c,.705),t],[0,2,3,6,8,9,10]);
    // Broad toe, narrow instep, soft roll over the heel and sock opening.
    skin(24,[[-63,51,112,55,.764],[-56,54,115,55,.923],[-48,54,114,55,1],
      [-38,54,111,53,1],[-31,53,104,48,1],[-26,52,95,39,.98],
      [-18,52,82,26,1],[-8,52,77,15,1],[4,51,69,9,1],[14,49,63,4,.961],
      [18,47,57,1,.896],[19,40,49,0,.72],[16,36,42,0,.56],[9,33,38,0,.42]],
      ([y,w,d,z,l],s,c)=>[w*curve(s,.658),y,z+d*curve(c,.705),null,l],[0,2,4,6,8,9,11,13]);
    for(const side of [-1,1]){
      // Curved quarter panels on both sides continue into the eyestay.
      skin(6,[[114,-31,47,2],[98,-29,51,4],[64,-31,54,6],[23,-35,54,7],
        [-2,-23,51,6],[-29,-9,46,2]],
        ([z,y,x,h],s,c)=>[x*side+3.3*s,y+c*h,z,true]);
      skin(8,[[-27,111,5],[-24,109,6],[-15,97,7],[5,71,7],[13,61,5]],
        ([y,z,w],s,c)=>[24*side+s*w,y,z+c*6.5,null,.728]);
    }
    // Cross the laces at two depths. Each end disappears into a
    // metal eyelet angled with the tongue, including the top return.
    for(let j=0;j<4;j++){
      const y=10-j*10,z=71+j*13.2;
      for(const side of [-1,1]){
        skin(8,[[-1.5,4.2],[1.1,4.1],[1.4,3],[.3,2.6]],
          ([h,r],s,c)=>[24*side-s*r,y+.605*c*r+.797*h,z-.797*c*r+.605*h,metal],false);
        if(j===3&&side===1)continue;
        skin(6,[-24,-18,-9,0,9,18,24],(x,s,c)=>{
          const u=j===3?0:(24+x*side)/48;
          const arch=(1-(x/24)**2)*(side<0?7:10);
          return [x,y-10*u+arch*.522-1.9*s,z+13.2*u+.834*arch+c*1.95,true];
        },[0,3,6])
      }
    }
    skin(10,[[2,24],[5,25],[14,23],[17,20]],([y,w],s,c)=>[w*curve(s,.427),y,-54+c*7,welt]);
  });

  const hardCase=accessory('新生行李箱',4,(skin,curve)=>{
    // Two rolled edges approach the zip from either side. Follow a
    // circular corner at each turn, leaving the four straight runs flat.
    skin(24,[
      [109,115,162,24],[109,129,180,28],[107,144,192,33],[99,156,206,36],
      [85,162,213,37],[24,163,214,38],[19,164,215,38],[17,164,215,38,ink],
      [14,162,213,37,ink],[12,163,214,38,0xc5b399],[10,163,214,38,0xc5b399],
      [8,162,213,37,ink],[5,164,215,38,ink],[3,164,215,38],[0,163,214,38],
      [-84,162,213,37],[-98,156,206,36],[-107,144,192,33],
      [-109,129,180,28],[-109,115,162,24]
    ],([z,w,h,r,color],s,c,i)=>{
      const quarter=Math.floor(i/6),t=PI*.5*(quarter+i%6/5);
      return [r*sin(t)+(quarter<=1?w-r:r-w),221+r*cos(t)+(quarter===1||quarter===2?r-h:h-r),z,color]
    });
    const chrome=0xb0bfc2,grade=0x46515b;
    for(const side of [-1,1]){
      for(const dir of [-1,1])for(const x of [36,94]){
        skin(8,[[58,3,2,.83],[70,8,7,.93],[84,10,9,1],[351,10,9,1],[370,8,7,.96],[382,3,2,.87]],
          ([y,w,d,l],s,c)=>[side*x+s*w,y,dir*108+c*d,null,l+.064*s])
      }
      // Rubber wheels with inset hubs and a polished retaining ring.
      for(const z of [-75,75]){
        skin(14,[[-21,7,metal],[-20,12,ink],[-18,17,grade],[-16,17,ink],
          [-16,23,ink],[-12,26,ink],[12,26,ink],[16,23,ink],[16,17,ink],
          [18,17,grade],[20,12,ink],[21,7,metal]],
          ([x,r,t],s,c)=>[side*109+x,-6-s*r,z+c*r,t]);
        skin(8,[[-10,9],[5,11],[14,24],[23,24]],
          ([y,r],s,c)=>[109*side+s*r,y,z+c*r,grade])
      }
      // Nested tubes, ferrules and black plastic sockets.
      skin(10,[[426,14,ink],[435,14,ink],[439,13,grade],[440,10,metal],[593,10,metal],
        [596,11,grade],[605,11,grade],[608,8,chrome],[764,8,chrome],[766,11,ink],[783,13,ink]],
        ([y,r,t],s,c)=>[side*66+s*r,y,8+c*r,t,.82+.18*s]);
    }
    // Pressed latch, small leather strap and a paper baggage label.
    skin(12,[[348,8,7,ink],[354,10,10,ink],[374,10,10,grade],[382,8,7,chrome]],
      ([y,w,d,t],s,c)=>[164+w*curve(s,.44),y,11+d*curve(c,.45),t]);
    skin(10,[[281,25,5,lace],[285,31,6,lace],[336,31,6,lace],[338,31,7,0xc08239],
      [353,31,7,0xf6b34d],[355,31,6,lace],[371,31,6,lace],[375,24,5,lace]],
      ([y,w,d,t],s,c)=>[81+.127*(328-y)+w*curve(s,.29),y,-122+d*curve(c,.48),t]);
    for(const y of [306,311,322])skin(8,[[y,0],[y+2,0]],
      ([h],s,c)=>[79+.127*(328-h)+19*curve(s,.26),h,-128+c*1.3,metal]);
    skin(8,[[427,49],[435,49],[446,39],[453,30],[454,29]],
      ([y,w],s,c)=>[w*curve(s,.4),y,-40+c*12,ink]);
  });
  // Solve the side tilt as well as the towing height. The two leading
  // wheel treads follow the actual paving even on a banked entrance.
  function tow(ground,slope){
    const m=ground.elements,size=m[5],angle=.377,cs=cos(angle),sn=sin(angle);
    const d=-.521-.006*sn+.075*cs;
    function sample(x){
      const X=m[12]+m[0]*x+m[8]*d,Z=m[14]+m[2]*x+m[10]*d;
      const y=typeof floorAt==='function'?floorAt(X,Z,m[13]):B.floor(X,Z);
      return clamp((y+.001-m[13])/size,d*slope-.094,d*slope+.074);
    }
    const left=sample(.248),right=sample(.466);
    const roll=Math.asin(clamp((right-left)/(.218*cs),-.12,.12));
    const lift=(left+right)*.5+.006*cs*cos(roll)+.075*sn+.026;
    return bone(ground,.357,lift,-.521,angle,0,roll);
  }


  // A single domed mitten wraps round the grip. A small, rounded
  // thumb on the inside keeps the silhouette clear on both hands.
  // Dimensions in millimetres, shared by bikes and suitcase handles.
  function holding(cycling){
    const p=[],c=[],idx=[];
    const along=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3();
    for(const side of cycling?[-1,1]:[1]){
      const tube=(rows,n)=>{
        const start=p.length/3;
        const path=rows.map(([x,y,z])=>new T.Vector3(
          (cycling?207+x:x)*side,y,cycling?z-.18*x:-z));
        for(let j=0;j<rows.length;j++){
          const id=p.length/3,[,,,w,h,gain=1]=rows[j];
          along.subVectors(path[min(j+1,path.length-1)],path[max(j-1,0)]).normalize();
          u.set(1,0,0).addScaledVector(along,-along.x).normalize();
          v.crossVectors(along,u);
          for(let i=0;i<n;i++){
            const t=i*TAU/n,a=w*cos(t),b=h*sin(t);
            const q=path[j];
            p.push((q.x+a*u.x+b*v.x)*.001,(q.y+a*u.y+b*v.y)*.001,(q.z+a*u.z+b*v.z)*.001);
            const shade=gain*(.929+.071*v.y*sin(t));
            c.push(shade,shade*.974,shade*.963);
            if(j){
              const l=id+i,r=id+(i+1)%n;
              idx.push(l-n,r-n,l,r-n,r,l)
            }
          }
        }
        const cap=p.length/3-n;
        for(let j=1;j<n-1;j++)idx.push(start,start+j+1,start+j,cap,cap+j,cap+j+1);
      };
      tube([[2,18,-55,17,15,.82],[1,18,-48,24,20,.9],[0,19,-39,34,26],
        [0,24,-28,40,29],[0,31,-16,43,25],[0,36,-4,43,20],
        [0,36,7,41,18],[0,32,17,38,16],[0,25,25,35,14],
        [0,15,31,33,13],[0,4,33,32,12],[0,-7,32,30,12,.94],
        [0,-16,27,28,11,.91],[0,-23,20,23,9,.88],
        [0,-26,14,16,7,.84],[0,-27,11,6,3,.83]],16);
      tube([[-37,12,-45,5,5,.92],[-38,12,-41,12,12],
        [-39,12,-34,16,16],[-39,12,-27,16,16],
        [-39,12,-21,12,12,.95],[-39,12,-17,5,5,.91]],10);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(c,3));
    g.setIndex(idx);g.computeVertexNormals();
    return batch(cycling?'握车把':'握拉杆',g,16);
  }
  const handlebars=holding(true),pullingHand=holding(false);


  const suitcaseGrip=new T.Vector3();
  function suitcase(ground,a,level,slope,season){
    const color=[0x613e37,0x6196af,0xb99a89,0x305477,0x66947d,0xc4cad1][a.style];
    const bag=tow(ground,slope);
    if(level===0)emit(hardCase,bag,color);
    else{
      part(rounded,bag,0,.221,0,.325,.428,.218,color);
      part(rounded,bag,0,.221,.011,.329,.411,.025,a.bag);
      for(const side of [-1,1]){
        part(spar,bag,side*.066,.605,.008,.015,.369,.015,metal);
        if(level!==2)part(spar,bag,side*.109,-.006,.075,.052,.046,.052,ink,0,0,PI/2);
      }
    }
    part(rounded,bag,0,.788,.008,.172,.027,.042,ink);
    if(closePortrait){
      part(pullingHand,bag,0,.788,.008,1,.826,.849,season===3?a.bag:a.skin,-1.03);
      suitcaseGrip.set(0,.829,.015).applyMatrix4(bag);
    }else suitcaseGrip.set(0,.788,.008).applyMatrix4(bag);
  }
  const palmFrame=new T.Matrix4();
  function fingers(s,reveal,wave,c,run){
    const basis=axes[0],m=bodyScale*reveal;
    palmFrame.makeBasis(basis.x,basis.y,basis.z).scale(scale.set(m,m,m)).setPosition(line[0]);
    if(run){
      // Four curled phalanges and an opposing thumb follow the same
      // frame as the wrist throughout the forward and backward swing.
      for(let j=0;j<4;j++){
        const z=.014*(j-1.5),y=-.077+.0026*(j-2)**2,r=j===0?.018:.02;
        link(egg,palmFrame,s*.014,-.055,z,-s*.018,y,z,r,r,c,.015);
        link(spar,palmFrame,-s*.014,y+.005,z,-s*.012,-.044,z,.015,.015,c);
      }
      link(egg,palmFrame,-s*.011,-.023,.017,-s*.023,-.052,.025,.026,.025,c,.016);
      link(egg,palmFrame,-s*.022,-.046,.024,-s*.027,-.065,.004,.021,.02,c,.015);
      return;
    }
    const spread=.0141+wave*.0062,turn=.264+.736*wave;
    for(let j=0;j<4;j++){
      const f=j-1.5,u=f*spread,shorten=j===0?.018:j===1?.005:j===2?0:.008;
      const tip=-.111-.005*wave+shorten,width=j===0?.015:.016;
      const x=-s*(.008*(1-wave)+.863*u*turn),z=u*(1-wave)-.002*wave;
      const hinge=-.084+.53*shorten;
      link(spar,palmFrame,-s*(.002+.625*u*turn),-.051,z*.85,x,hinge+.003,z,width*.956,width*.956,c,.001);
      link(joint,palmFrame,x-s*(.016*(1-wave)+.132*u*turn),tip,z-.009*wave,x,hinge+.009,z,
        width*1.042,width*1.042,c,.004);
    }
    const x=-s*(.024+.018*wave),z=.027-.036*wave;
    link(egg,palmFrame,-s*.011,-.026,.014-.017*wave,x,-.054,z,.026,.024,c,.015);
    link(joint,palmFrame,-s*(.032+.024*wave),-.072,z-.003-.006*wave,x,-.046,z,.021,.021,c,.005);
  }
  const seatedTorso=new T.Matrix4();
  // A relaxed hand lies across the thigh, with the fingers curving
  // down over the knee. On a gesture the thumb turns up and inwards.
  function lapHand(frame,s,x,y,z,slope,lift,c,level){
    // The two simplified kneecaps are fuller than the fitted trousers.
    const drape=level?.438:closePortrait?.51:.454;
    const palm=bone(frame,x,y,z,drape*(1-lift)-slope-.068*lift,-s*(.175+.51*lift),-s*(.123+1.15*lift));
    part(egg,palm,0,0,level?.049:.028,.076,.046,level?.132:.083,c);
    if(level)return;
    for(let j=0;j<4;j++){
      const u=s*(j-1.5)*.0156,v=u*(1.07+.19*lift),tip=.111-.004*(j-1)**2;
      link(spar,palm,.94*u,0,.04,u,0,.078,.016,.016,c,.002);
      link(egg,palm,u,0,.074,v,-.006,tip,.016,.016,c,.009);
    }
    link(egg,palm,-s*.017,.001,.016,-s*.038,.004,.046,.025,.023,c,.013);
    link(egg,palm,-s*.036,.004,.044,-s*.043,.001,.069,.021,.021,c,.013);
  }
  function arms(body,a,level,season,s,phase,angle,hipY,hipZ,run,ride,sway,seatFrame,rest=0){
    const summer=season===1||(run&&season!==3),books=a.gear===2&&s===1;
    const winter=season===3&&!run,coat=winter?a.parka:summer&&!run&&a.style===5?0xede9e1:a.coat;
    const sling=s===1&&a.gear===3;
    const shape=level===2?spar:joint;
    let side=s*((a.pony?.148:.164)+(winter?.021:0));
    let elbow=s*((a.pony?.19:.203)+(winter?.024:0)),palm=s*(books?.197:ride?.216:run?.179:a.pony?.209:.226);
    let shoulderY=.467,shoulderZ=ride?.022:.004;
    let ey,ez,hy,hz;
    const brace=seatFrame&&a.style%2===0&&s*a.pair<0;
    const lift=seatFrame&&s*a.pair>0?a.seat.lift:0;
    if(seatFrame){
      // Solve the arm in the seat's frame. Only the shoulder follows
      // the turning torso; the lap and the supporting board stay put.
      grip.set(side,shoulderY,shoulderZ).applyMatrix4(seatedTorso);
      side=grip.x;shoulderY=grip.y;shoulderZ=grip.z;
      body=seatFrame;
      elbow=s*(.232+(winter?.019:0)-.029*lift);
      if(brace){
        palm=s*.249;hy=.033;hz=-.073;
      }else{
        const leg=a.feet[s>0?1:0];
        palm=s*(.113-.012*lift);hy=leg.wristY+.122*lift;hz=leg.wristZ+.078*lift;
      }
      const arm=sqrt(.286**2-(side-elbow)**2),fore=sqrt(.258**2-(palm-elbow)**2);
      [ey,ez]=hinge(shoulderY,shoulderZ,hy,hz,arm,fore,-1);
    }else if(ride){
      // Solve the elbows after the fork turns and the torso sways.
      const pivot=a.electric?.424:.386,x=s*(a.electric?.216:.207);
      const z=(a.electric?.264:.454)-pivot-(closePortrait?.044:0),cs=cos(a.steer),sn=sin(a.steer);
      const dx=x*cs+z*sn-sway,dy=(a.electric?.993:1.04)+(closePortrait?.017:0)-hipY,dz=pivot+z*cs-x*sn-hipZ;
      const y=dy*cos(angle)+dz*sin(angle),roll=.925*sway;
      palm=dx*cos(roll)+y*sin(roll);
      hy=y*cos(roll)-dx*sin(roll);hz=dz*cos(angle)-dy*sin(angle);
      [ey,ez]=hinge(shoulderY,shoulderZ,hy,hz,.298,.283,-1);
      // Leave the elbows slightly bent when the far grip turns away.
      ey=min(ey,.5*(shoulderY+hy)-.045);
      elbow+=s*.016;
    }else if(books){
      // The book stays tucked against the ribs at every distance.
      palm=.218;hy=.114;hz=.208;
      const upper=sqrt(.28**2-(elbow-side)**2),fore=sqrt(.25**2-(palm-elbow)**2);
      [ey,ez]=hinge(shoulderY,shoulderZ,hy,hz,upper,fore,-1);
    }else if(!run){
      // On the forward swing the elbow folds and the hand comes in
      // towards the thigh. Let the wrist trail the shoulder on the way
      // back. The satchel still needs extra space behind the right hip.
      const drive=s*cos(phase-.266)*(1-rest),lag=s*sin(phase-.32)*(1-rest);
      let swing=.126+(.29+.012*(a.style%3))*drive,flex=.293-.061*drive-.063*lag;
      if(sling){
        elbow=winter?.264:.237;palm=elbow+.008;
        swing=-.229+.254*drive+.106*rest;flex=.336-.06*lag-.073*rest;
      }else{
        // Thick sleeves have to clear the quilted side of the parka.
        elbow+=s*(winter?.033:summer?.006:.013);
        palm+=s*((winter?.044:summer?0:.008)-.017*drive*drive-.007*rest);
        swing-=rest*(.033+.018*s);flex-=rest*(.074+.019*s);
      }
      const fore=swing-flex;
      const arm=sqrt(.28**2-(elbow-side)**2),wrist=sqrt(.262**2-(palm-elbow)**2);
      ey=shoulderY-arm*cos(swing);ez=shoulderZ-arm*sin(swing);
      hy=ey-wrist*cos(fore);hz=ez-wrist*sin(fore);
    }else{
      const swing=.196+s*.738*cos(phase-.374);
      palm+=s*(.022*max(0,sin(swing))-.063*max(0,-sin(swing)));
      const fore=swing-1.42+s*.127*sin(phase-.32);
      ey=shoulderY-.28*cos(swing);ez=shoulderZ-.28*sin(swing);
      hy=ey-.262*cos(fore);hz=ez-.262*sin(fore);
    }
    // Keep the working hand free for the bell response, a suitcase or
    // a book. Only the relaxed walking poses use the parka pockets.
    const free=winter&&!ride&&!a.freshman&&!a.luggage&&!a.umbrella&&!books;
    const drink=free&&s===1&&a.style===1&&!a.seat;
    const pocket=free&&!a.seat&&(a.style===4||s===-1&&(a.style===1||a.style===2));
    if(s===1&&a.umbrella){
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
      elbow=.261*s;palm=.135*s;ey=.2;ez=sling?.021:-.032;hy=.107-.47*parkaHem(a);hz=.111;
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
    const grasp=!!seatFrame||ride||books||drink||s===1&&(a.luggage||a.umbrella),handColor=season===3?a.bag:a.skin;
    // As the hand comes out to wave, reveal the glove past the pocket.
    const wave=s<0?a.wave:0,reveal=pocket?smooth(wave*6):1;
    if(level===0){
      limb(body,palm,hy,hz,elbow,ey,ez,side,shoulderY,shoulderZ);
      sleeve(a,coat,summer,winter,run,handColor,wave,grasp?0:reveal,books,s);
    }else{
      link(shape,body,palm,hy,hz,elbow,ey,ez,summer?.084:winter?.131:.109,summer?.089:winter?.138:.116,summer?a.skin:coat,.044);
      if(!summer||level===2)link(shape,body,elbow,ey,ez,side,shoulderY,shoulderZ,winter?.165:.138,winter?.171:.143,coat,.083);
      else{
        const u=run?.52:.323,x=elbow+(side-elbow)*u,y=ey+(shoulderY-ey)*u,z=ez+(shoulderZ-ez)*u;
        link(joint,body,elbow,ey,ez,x,y,z,.088,.094,a.skin,.046);
        link(joint,body,x,y,z,side,shoulderY,shoulderZ,.131,.137,coat,.079);
      }
    }
    if(level===0)grip.set(palm,hy,hz);
    if(seatFrame&&!brace){
      lapHand(seatFrame,s,palm,hy,hz,a.feet[s>0?1:0].slope,lift,handColor,level);
      return;
    }
    if(brace){
      part(egg,seatFrame,s*.251,.023,-.104,.074,.045,level===0?.092:.139,handColor,.21);
      if(level===0){
        for(let i=0;i<4;i++){
          const x=.228+.015*i;
          link(egg,seatFrame,s*x,.017,-.127,s*(x+.003*i),.011,-.181+.006*(i-1)**2,.016,.017,handColor,.007);
        }
        link(egg,seatFrame,s*.234,.024,-.092,s*.203,.013,-.126,.022,.022,handColor,.009);
      }
      return;
    }
    if(pocket&&reveal<.94&&level===0){
      const k=1-reveal;
      part(egg,body,.119*s,hy+.014,.129,.034*k,.047*k,.029*k,a.bag,-.21,0,.49*s);
    }
    if(reveal<.01||closePortrait&&(ride||a.luggage&&s===1))return;
    if(level!==0||grasp&&!books)part(egg,body,palm,grasp?hy:hy+(hy-ey)*.138,grasp?hz:hz+(hz-ez)*.138,
      (grasp?.068:.059)*reveal,(grasp?.089:.152)*reveal,.072*reveal,handColor,atan2(hz-ez,hy-ey));
    if(level===2)return;
    if(level===0&&!grasp)fingers(s,reveal,wave,handColor,run);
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
      // A separate fore edge and cover leave a visible paper block.
      part(rounded,body,.147,.215,.128,.01,.205,.263,a.bag,-.092,0,.124);
      part(rounded,body,.171,.218,.129,.042,.197,.254,lace,-.092,0,.124);
      part(rounded,body,.194,.221,.129,.01,.205,.263,a.accent,-.092,0,.124);
      if(level===0){
        // Cup the lower corner from below, curl the fingers over the
        // fore edge and press the outer cover with the opposing thumb.
        part(rounded,body,.17,.211,.006,.058,.204,.014,a.bag,-.092,0,.124);
        part(egg,body,.194,.114,.249,.065,.035,.032,handColor,.29);
        part(egg,body,.22,.128,.221,.03,.048,.031,handColor,.389,.109,.16);
        link(egg,body,.217,.138,.227,.209,.172,.25,.021,.024,handColor,.011);
        for(let j=0;j<4;j++){
          const x=.166+.0145*j,h=.151+.009*j-.004*j*j;
          link(joint,body,x+.011,.106,.241,x,.125,.264,.016,.017,handColor,.006);
          link(egg,body,x,.124,.265,x-.004,h,.26,.016,.017,handColor,.009);
        }
      }
    }
  }

  // Friends watching the lake sit *on* the board, with knees flexed
  // to reach the next tier. Reuse the same clothes, hair and pose batches
  // as the pedestrians; there is no separate material or traffic agent.
  const lakeGull=new T.Vector3();
  let daylight=0;
  function watchLake(a,level,clock,season){
    at=0;
    const seat=a.seat,{x,y,z,yaw,hip}=seat,phase=clock*1.71+a.phase;
    const frame=bone(null,x,y,z,0,yaw,0,a.size);
    // One friend looks over first, the other nods and answers. Their
    // shared clock survives leaving the frustum and changing detail.
    const first=a.cohort%2?a.pair>0:a.pair<0;
    const beat=(clock+6.73*a.cohort)%(18.8+a.cohort*1.54);
    const turn=beat-(first?.3:.86),say=beat-(first?1.19:3.4);
    const chat=seat.chat=smooth(turn/.92)*smooth((5.97-turn)/1.18);
    const voice=seat.voice=posing?0:smooth(say/.34)*smooth((1.68-say)/.36);
    seat.nod=.083*smooth(1-abs(beat-(first?4.89:2.67))/.42);
    seat.lift=voice*(.78+.22*sin(5.31*say));
    const lean=.079+.042*sin(phase*.31)+.037*chat;
    const twist=-a.pair*(.118+.28*chat);
    const body=bone(frame,0,hip,0,lean,twist,.017*cos(phase*.63));
    seatedTorso.copy(frame).invert().multiply(body);
    // Follow the low flock's leader over the water during a pause.
    // Capture the bird before view culling so turning the player camera
    // cannot make a seated observer abruptly drop their gaze.
    const gaze=daylight*smooth((beat-7.2-a.cycle)/1.5)*smooth((14.6+a.cycle-beat)/1.77);
    seat.turn=.079*sin(phase*.42)-a.pair*1.68*chat;
    seat.pitch=-lean+.026+.028*sin(phase*.55);
    if(gaze){
      const dx=lakeGull.x-x,dz=lakeGull.z-z;
      const follow=clamp(atan2(dx,dz)-yaw-twist,-.666,.666);
      const elevation=clamp(atan2(lakeGull.y-y-.77*a.size,sqrt(dx*dx+dz*dz)),0,.314);
      seat.turn+=gaze*(follow-seat.turn);
      seat.pitch+=gaze*(-elevation-lean-seat.pitch);
    }
    part(shade,frame,0,.006,-.037,.545,1,.338,null);
    part(egg,body,0,.005,-.001,.309,.155,.19,a.leg);
    outfit(body,a,level,season,phase,false,false);
    face(body,a,level,clock,season,false,false,phase);
    for(const s of [-1,1]){
      arms(body,a,level,season,s,phase,lean,hip,0,false,false,0,frame);
      const {ay,az}=a.feet[s>0?1:0];
      if(level===0)part(shade,frame,.093*s,ay-.089,az+.052,.19,1,.288,null);
      legs(frame,body,a,level,season,s,hip,0,ay,az,0,false,false);
    }
  }

  function avatar(a,x,y,z,yaw,slope,level,clock,speed,season,cast=0,si=sin(yaw),co=cos(yaw),travel=speed*clock,brake) {
    at=0;
    const ride=a.role===RIDE,run=a.role===RUN;
    // Keep the standing average at 1.67 m. Riders retain their original
    // scale so the hands and feet still match the bicycle.
    const sz=ride?a.size:a.size*1.67/(run?1.712:1.707);
    const dist=travel/sz,step=dist/(ride?5.13:run?1.89:1.116)+a.cycle;
    const phase=TAU*(step%1),bounce=cos(2*phase-(run?1.981:.87));
    // Keep the distance phase through a turn. While the route is
    // stationary settle onto both soles, then release over its speed ramp.
    // Deriving this from the same clock also covers view cuts and replays.
    const walk=!ride&&!run,stop=walk&&brake!==undefined?clock-brake:0;
    const release=stop>.36?smooth((stop-.36)/.4):0;
    const rest=stop>0?smooth(stop/.285)*(1-release):0;
    const hipY=ride?(a.electric?.798:.902+.008*bounce):run?.857-.043*bounce:.835-.019*bounce;
    const hipZ=ride?(a.electric?-.28:-.215):0;
    const angle=ride?(a.electric?.213:.344+.014*bounce):run?.176+.03*bounce:.043+.012*bounce-rest*(.011+.008*bounce);
    // A runner transfers weight earlier in the shorter support phase.
    const sway=ride?(a.electric?.003*sin(clock*1.4):.012*sin(phase)):run?.018*sin(phase+.47):.024*sin(phase-.36);
    // Unwind the hip and shoulder in opposite directions. Let the legs
    // straighten inside the coat as weight settles over both feet.
    const stride=ride?0:cos(phase-.3),pelvis=walk?(.011-.007*rest)*stride:0;
    const waist=hipY+(.847-hipY)*rest;
    const sn=si*sz,csz=co*sz;
    const ground=bones[at++].set(csz,0,sn,x, 0,sz,0,y+.012, -sn,0,csz,z, 0,0,0,1);
    const cs=!ride&&slope?cos(slope):1,grade=!ride&&slope?sin(slope)/cs:0;
    if(ride){
      const dt=clock-a.lastSeen,follow=dt>0&&dt<.233;
      const delta=yaw-a.heading,rate=follow?atan2(sin(delta),cos(delta))/dt:0;
      const desired=clamp(atan2(rate*(a.electric?1.028:1.11),speed),-.373,.373);
      const lean=clamp(-rate*speed*.032,-.135,.135);
      a.steer=follow?a.steer+(desired-a.steer)*(1-Math.exp(-dt*12)):0;
      a.bank=follow?a.bank+(lean-a.bank)*(1-Math.exp(-dt*8)):0;
      a.lastSeen=clock;a.heading=yaw;
    }
    // Use the actual axle spacing. On a banked turn the front tyre
    // also travels sideways around the stem. The two contact probes
    // replace the usual walking-grade sample, including under bridges.
    let axleY=y+.001;
    if(ride&&level!==2&&typeof floorAt==='function'){
      const half=a.electric?.514:.555,lead=a.electric?.09:.169;
      const u=lead*sin(a.steer),v=half-lead*(1-cos(a.steer)),lateral=u*cos(a.bank);
      const back=floorAt(x-sn*half,z-csz*half,y);
      const front=floorAt(x+sn*v+csz*lateral,z+csz*v-sn*lateral,y);
      if(abs(back-front)<.31&&abs(back+front-2*y)<.232){
        slope=Math.atan(((front-back)/sz-u*sin(a.bank))/(half+v));
        axleY=back+sz*(half*sin(slope)+.0008+abs(a.bank)*(a.electric?.0202:.0108));
        if(level===0){
          // Reuse the contact probes. A turned fork and a banked
          // frame move the front patch away from the rear wheel track.
          const w=a.electric?.245:.19;
          part(shade,ground,0,(back-y)/sz,-half,w,1,.36,null,-slope);
          part(shade,ground,lateral,(front-y)/sz,v,w,1,.36,null,-slope,a.steer);
        }
      }
    }
    const frame=ride?bone(ground,0,0,0,-slope,0,a.bank):ground;
    if(ride)frame.elements[13]=axleY;
    const shadow=cast>0?bone(ground,0,.007,0,-slope):null;
    if(a.luggage)suitcase(ground,a,level,slope,season);
    if(level!==2)part(shade,ground,0,.024,0,ride?.73:.825,1,ride?2.27:.981,null,-slope);
    if(ride){
      if(closePortrait)part(handlebars,frontAssembly(frame,a),0,a.electric?.993:1.04,a.electric?.264:.454,
        a.electric?.216/.207:1,1,1,season===3?a.bag:a.skin);
      if(riders.length)rideCycle(frame,a,phase,level,dist);
      else if(a.electric)scooter(frame,a,level,dist);
      else bicycle(frame,a,phase,level,dist);
    }
    const body=bone(frame,sway,hipY,hipZ,angle,(run?.159:.093-.067*rest)*stride,sway*(walk?-.34:.925));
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
      arms(body,a,level,season,s,phase,angle,hipY,hipZ,run,ride,sway,null,rest);
      let ay,az,toe;
      const t=(step+(s<0?.5:0))%1;
      const footX=s*(a.electric?.106:ride?.126:run?.093:.082+.012*rest);
      const fan=walk?s*(.041+.006*(a.style%3)+.068*rest):0;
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
          const swing=sin(PI*u);
          az=t<.595?.322-1.116*t:-.34202+.66402*smooth(u)-1.116*.405*u*(1-u)*(1-2*u);
          lift=.078*swing*(1.47-1.07*u)*smooth(u/.17)*smooth((1-u)/.19);
          toe=t<.595?-.124*(1-smooth(f*5))+.4*smooth((f-.76)/.24):.4-.524*smooth(u)+.19*sin(TAU*u)*swing;
          if(rest){
            // Bring the free shoe in first. Leave the weight-bearing
            // leg close to its contact point, including double support.
            const settle=.21,delay=.128;
            const support=smooth(t/.095)*smooth((.595-t)/.095);
            const down=smooth((stop-delay*support)/settle)*(1-release);
            const stance=.68*support*az+(1-support)*(.064*s*stride+.029);
            az+=(stance-az)*down;
            toe*=1-down;
            lift=lift*(1-down)+.076*down*(1-down)*max(0,1-2*support);
            // Once the other foot has landed the old support can take
            // a short pivot step. Never lift both feet on the same frame.
            const transfer=2*support-1,start=settle+delay*(1-support);
            if(transfer>0&&stop>start&&stop<start+delay*transfer){
              const u=(stop-start)/(delay*transfer);
              lift+=.019*transfer*sin(PI*u)**2;
            }
          }
        }
        // Support the two bevel rings of the rounded shoe on the slope.
        // The first edge touches when flat, the outer edge at toe-off.
        const ct=cos(toe),st=sin(toe),reach=max(.0945*ct+.055*st+.0942*abs(st),.09058*ct+.055*st+.11772*abs(st));
        // Roll about the heel, then the toe, so the edge in contact
        // with the pavement does not slide as the ankle rises.
        if(walk)az+=.09058*st+(.055+(st<0?-.11772:.11772))*(1-ct);
        ay=reach/cs+lift+az*grade-.009/sz;
        toe-=slope;
        let rise=0;
        if(level===0&&lift<.16&&typeof floorAt==='function'){
          rise=plantShoe(ground,footX,ay,az,toe,lift,fan)*smooth((.16-lift)/.071);
          ay+=rise;
        }
        if(run){rise+=laneTop/sz;ay+=laneTop/sz}
        if(level===0&&lift<.068)part(shade,ground,footX,(az+.056)*grade+rise,az+.056,.286,1,.406,null,-slope,fan);
      }
      if(shadow){
        penumbra(shadow,body,s*.18,.454,.012,grip.x,grip.y,grip.z,.192,.68*cast);
        penumbra(shadow,frame,footX,hipY,hipZ,footX,ay-.055,az+.052,.238,.803*cast);
        if(ride){
          const axle=s*(a.electric?.514:.555);
          penumbra(shadow,frame,0,.018,axle,0,.636,axle,.311,.669*cast);
        }
      }
      legs(frame,body,a,level,season,s,waist,hipZ+s*pelvis,ay,az,toe,run,ride,sway,footX,fan);
    }
  }

  // The carpal joint trails the shoulder. Rotate positions and normals
  // together, with a feathered transition through the central flight
  // feathers. The body, both wings and tail need one matrix per gull.
  const feathers=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  feathers.customProgramCacheKey=()=>'dut-gulls-1';
  feathers.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float span; attribute vec4 motion;\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
        vec3 gull=position;
        if(span!=0.){
          float side=sign(span);
          float shoulder=smoothstep(.02,.129,abs(span));
          float wrist=smoothstep(.24,.387,abs(span));
          mat2 a=mat2(motion.x,side*motion.y,-side*motion.y,motion.x);
          mat2 b=mat2(motion.z,side*motion.w,-side*motion.w,motion.z);
          vec2 hinge=vec2(.32*side,0.);
          gull.xy=mix(gull.xy,hinge+b*(gull.xy-hinge),wrist);
          gull.xy=mix(gull.xy,a*gull.xy,shoulder);
          objectNormal.xy=mix(objectNormal.xy,b*objectNormal.xy,wrist);
          objectNormal.xy=mix(objectNormal.xy,a*objectNormal.xy,shoulder);
        }`)
      .replace('#include <begin_vertex>','vec3 transformed=gull;');
  };
  function gullShape(level){
    const p=[],idx=[],colors=[],span=[];
    const fine=level===0,near=level<=1,far=level===3;
    const white=0xf5f4ec,pearl=0xdbdfe1,mantle=0xacbac6,slate=0x445061,tip=0x253143;
    function vertex(x,y,z,t,wing=false){
      const i=span.length,c=tint(t);
      p.push(x*.001,y*.001,z*.001);
      colors.push(c.r,c.g,c.b);span.push(wing?x*.001:0);
      return i
    }
    function sweep(n,rows,sample,reverse=false){
      const start=span.length;
      function tri(a,b,c){if(reverse)idx.push(b,a,c);else idx.push(a,b,c)}
      for(const row of rows){
        const k=span.length;
        for(let i=0;i<n;i++){
          const t=TAU*i/n;
          sample(row,cos(t),sin(t));
          if(k>start){
            const a=k+i,b=k+(i+1)%n;
            tri(a-n,b-n,a);tri(b-n,b,a)
          }
        }
      }
      const end=span.length-n;
      for(let i=1;i<n-1;i++){
        tri(start,start+i+1,start+i);tri(end,end+i,end+i+1)
      }
    }
    // Section planes follow the breast into the raised head and brow.
    function body(n,rows,x=0){
      sweep(n,rows,([z,y,w,h,t,top],c,s)=>vertex(x+w*c,y+h*s,z,top&&s>.52?top:t));
    }
    const contour=[[0,1,2,3,4,5,6,7,8,9,10,11],[0,2,4,6,8,9,11],[0,4,6,9,11],[0,4,9,11]][level];
    body([16,8,6,4][level],[
      [-178,3,13,9,pearl,mantle],[-124,2,32,28,pearl,mantle],
      [-65,0,55,51,white,mantle],[-26,0,62,59,white,mantle],
      [12,-5,63,65,white,mantle],[53,-6,58,57,white,pearl],
      [87,3,42,47,white],[102,16,40,44,white],
      [119,28,46,47,white],[142,33,45,46,white],
      [164,34,34,36,white],[182,31,18,22,pearl]
    ].filter((row,i)=>contour.includes(i)));
    body(near?10:4,fine?[
      [164,31,15,15,0xbb7128],[180,31,16,16,0xf2b648],[206,31,12,12,0xf2ba44],
      [216,30,11,13,0xe99a27],[222,29,9,12,0xebaa31],[232,27,6,8,0xefb244],
      [238,21,2,3,0xbb7128]
    ]:[[164,30,14,13,0xeeac34],[236,21,2,3,0xd58032]]);
    if(fine){
      body(8,[[167,29,18,.25,0x85471f],[186,29,16,.57,0x98521c],[213,30,11.5,.66,0xaf5919],
        [228,28,7.2,.52,0x995121],[236,25,4,.16,0xa35a16]]);
      body(8,[[207,22,6,2,0xf2751d],[214,21,7,4,0xbf3816],[221,21,6,3,0xbf3816],[227,22,4,1,0xd04816]]);
    }
    body(near?8:4,near?[[-231,-10,62,4,white],[-225,-10,74,6,pearl],
      [-198,-8,67,8,pearl],[-124,0,22,10,pearl]]:[[-246,-12,72,8,pearl],[-118,0,16,9,pearl]]);
    for(const s of [-1,1]){
      if(fine){
        // Buff orbital rim, dark pupil and a tiny reflected sky light.
        for(const [x,y,z,r,t] of [[43,42,141,7,0xb79045],[46,42,142,5,0x201e1a],[48,44,144,1.5,white]]){
          body(8,[-.86,-.43,.29,.83].map(f=>[z+f*r,y,.68*r*sqrt(1-f*f),r*sqrt(1-f*f),t]),x*s);
        }
        body(6,[[-166,-26,6,2,0xb36336],[-146,-25,12,5,0xe89952],
          [-124,-26,6,5,0xe3a369],[-74,-26,5,7,0xa6633c]],24*s);
        for(let i=1;i<=3;i++)body(4,[[-257,-15,1,1,pearl],[-245,-13,11,3,white],
          [-191,-5,9,3,white],[-144,1,4,2,pearl]],s*(i*22-8));
      }
      const rows=[
        [21,13,4,95,20,pearl],[86,17,-9,112,21,mantle],
        [158,19,-14,111,18,mantle],[214,18,-12,104,15,mantle],
        [282,14,-3,99,12,mantle],[336,12,1,91,10,mantle],
        [409,9,-7,79,8,mantle],[465,7,-23,72,7,mantle],
        [512,6,-39,61,5,slate],[567,4,-56,46,4,slate],
        [632,2,-84,29,3,tip],[696,1,-121,4,1,white]
      ];
      if(near){
        sweep(fine?12:6,rows.filter((r,i)=>fine||![2,4,7,9].includes(i)),
          ([x,y,z,d,h,t],c,u)=>vertex(s*x,y+c*h+.051*d*(1-u*u),z+u*d,c>-.55||x>=509?t:pearl,true),s<0);
        // The start of every feather is buried in its own section.
        // Follow the dihedral right through the vane to its rounded tip.
        function vane(x,X,Z,r,primary){
          function fit(q){
            let i=1;
            while(rows[i][0]<q&&i+1<rows.length)i++;
            const a=rows[i-1],b=rows[i],t=clamp((q-a[0])/(b[0]-a[0]));
            return [1,2,3].map(j=>a[j]+(b[j]-a[j])*t);
          }
          const [,z,d]=fit(x),root=z-.36*d;
          const cuts=fine?[0,.494,.733,.827,.936,1]:[0,.69,1];
          const stems=cuts.map(k=>[k,fit(x+(X-x)*k)[0]-.5*k-2.41*k*k]);
          sweep(fine?6:4,stems,([k,y],c,u)=>{
            const width=r*(.765+.235*smooth(k*2)-.589*smooth((k-.765)/.253));
            const px=x+(X-x)*k+width*u,edge=primary?.46:.14;
            const paint=k>.91&&X>599?white:px>=545&&k>.68?tip:px>505?slate:
              c<0?pearl:primary?mantle:0xc4ced5;
            vertex(s*px,y+c*(3.1-1.71*k),root+(Z-root)*k+edge*width*u,paint,true)
          },s<0)
        }
        const fingers=[[617,693,-132],[589,664,-146],[560,632,-150],[530,596,-146],
          [500,555,-143],[465,515,-139],[429,470,-135],[393,426,-133]];
        for(const [x,X,Z] of fingers)vane(x,X,Z,x>580?18:23,true);
        if(fine)for(let i=0;i<12;i++){
          const x=57+28*i;
          vane(x,x+12+i*1.83,-134-6*sin(i*.487),17,false);
        }
      }else{
        // At a distance the white trailing edge and dark hand are
        // resolved from the same leading and trailing edge stations.
        let prev;
        for(const i of (far?[0,5,9,11]:[0,2,5,7,9,11])){
          const [x,y,z,d,,t]=rows[i],v=vertex(s*x,y,z+d,t,true);
          vertex(s*x,y-3,z-d-(i===9?47:0),i>=8?tip:pearl,true);
          if(prev!==undefined){
            if(s>0)idx.push(prev,v,prev+1,v,v+1,prev+1);
            else idx.push(prev,prev+1,v,v,prev+1,v+1)
          }
          prev=v;
        }
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setAttribute('span',new T.Float32BufferAttribute(span,1));
    g.setIndex(idx);g.computeVertexNormals();
    return g
  }
  const gulls=[0,2].map(level=>{
    const motion=new T.InstancedBufferAttribute(new Float32Array(48*4),4).setUsage(T.DynamicDrawUsage);
    const shapes=[gullShape(level),gullShape(level+1)];
    for(const g of shapes)g.setAttribute('motion',motion);
    const mesh=batch(level?'海鸥远翼':'海鸥飞羽',shapes[0],48,feathers,false);
    mesh.motion=motion;
    return {mesh,shapes}
  });
  if(typeof firstFrame!=='undefined')firstFrame.anticipate(gulls[0].mesh);
  const flocks=[
    [-9,21,94,64,44,7],[-370,-325,89,74,34,7],[-930,-410,123,82,42,5],
    [238,272,147,93,47,6],[91,-488,174,103,57,5],[-520,-135,133,99,61,5],
    [-3,83,33,35,13,3],[-359,-345,20,32,9,4,lakeGull],[203,276,30,61,12,4]
  ].map(([x,z,w,d,h,count,leader])=>({x,z,w,d,y:B.g(x,z)+h,count,leader,phase:rnd()*TAU}));
  function birds(ctx,clock,cull,zoom) {
    daylight=0;
    if(ctx.night>.72)return;
    for(const a of flocks){
      if((a.x-ctx.x)**2+(a.z-ctx.z)**2>(a.w+253)**2)continue;
      for(let i=0;i<a.count;i++){
        at=0;
        const theta=a.phase+(clock*8.6-i*2.26)/a.w;
        const X=a.w+sin(3.68*i)*i,Z=a.d+cos(3.68*i)*i;
        const x=a.x+X*cos(theta),z=a.z+Z*sin(theta),y=a.y+sin(clock*.497+i)+i*.77+(a.w<40?1.74:5)*cos(theta*2+i*.42);
        if(a.leader&&!i){
          a.leader.set(x,y,z);
          daylight=smooth((.72-(ctx.night||0))/.24);
        }
        if((x-ctx.x)**2+(z-ctx.z)**2>255**2)continue;
        if(cull){
          bubble.center.set(x,y,z);
          if(!frustum.intersectsSphere(bubble))continue;
        }
        const heading=atan2(-X*sin(theta),Z*cos(theta));
        const frame=bone(null,x,y,z,.04,heading,-.132+.135*sin(theta*3+i*.23));
        const stroke=clock*16.72+i*2.731,effort=smooth(.442+sin(clock*.932+i*.64+a.phase));
        const alpha=.16+effort*.44*sin(stroke),beta=-.337+.51*effort*sin(stroke-.738);
        const d2=((x-ctx.x)**2+(z-ctx.z)**2+(y-ctx.h)**2)/(zoom*zoom);
        const lod=d2<9**2?0:d2<31**2?1:d2<86**2?2:3;
        const {mesh,shapes}=gulls[lod>>1],j=mesh.count;
        if(!j||!(lod&1))mesh.geometry=shapes[lod&1];
        mesh.motion.setXYZW(j,cos(alpha),sin(alpha),cos(beta),sin(beta));
        emit(mesh,frame,null);
      }
    }
  }

  // Collect local passers-by, cull before solving any poses, then draw nearest first.
  const candidates=[],projection=new T.Matrix4(),frustum=new T.Frustum(),bubble=new T.Sphere(new T.Vector3(),1.52);
  // A pair can be a full lane away from its route while passing a
  // vehicle. Only admit the extra strip for groups that can steer.
  const maxSidestep=2.44,swept=new T.Sphere(bubble.center,bubble.radius+maxSidestep);
  function canSteer(c,d2){return d2<=(c.role===RUN?8.5**2:94**2)}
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
    result.z+=maxSidestep*Math.hypot(result.x,result.y);
  }
  function outside(clip,c){
    return clip.x*(clip.x>0?c.x1:c.x0)+clip.y*(clip.y>0?c.z1:c.z0)+clip.z<0;
  }
  function locate(c,g,d,ctx,inView) {
    let l=g.segment||0;
    const cuts=c.d,path=c.segments;
    if(d<cuts[l]||d>=cuts[l+1]){
      if(d<cuts[l]&&d>=cuts[l-1])l--;
      else if(d>=cuts[l+1]&&d<cuts[l+2])l++;
      else{
        let r=cuts.length-1;l=0;
        while(r>l+1){const m=(r+l)>>1;if(cuts[m]<=d)l=m;else r=m}
      }
    }
    g.segment=l;
    const k=l*5,t=d-cuts[l];
    const x=path[k]+path[k+2]*t,z=path[k+1]+path[k+3]*t;
    const range=(x-ctx.x)**2+(z-ctx.z)**2;
    if(range>145**2)return;
    // Keep the nearest footsteps continuous through a head turn. Cull
    // their clothing after steering, once we know the actual position.
    const close=foot.person&&c.role===WALK&&(x-foot.x)**2+(z-foot.z)**2<3.2**2;
    if(inView&&!close&&(leftClip.x*x+leftClip.y*z+leftClip.z<0||rightClip.x*x+rightClip.y*z+rightClip.z<0))return;
    const y=streetHeight(c,x,z),d2=range+(ctx.h-y-.85)**2;
    if(d2>145**2)return;
    bubble.center.set(x,y+.83,z);
    const edge=inView&&!close&&!frustum.intersectsSphere(bubble);
    if(edge&&(!canSteer(c,d2)||!frustum.intersectsSphere(swept)))return;
    const f=g.sample||(g.sample={});
    f.edge=edge;
    f.checkView=close&&inView;
    f.x=x;f.y=y;f.z=z;f.d2=d2;
    f.yaw=path[k+4];
    return f;
  }
  // Steering queries each candidate several times. Outside the nearby
  // players' rectangle none of those queries can hit a student. Cats still
  // keep their own clearance, including when a student has left the room.
  let xMin,xMax,zMin,zMax;
  let carMinX,carMinZ,carMaxX,carMaxZ;
  const company=[];
  function trafficBounds(){
    company.length=0;
    if(foot.person)company.push(foot.person);
    xMin=zMin=Infinity;xMax=zMax=-Infinity;
    carMinX=carMinZ=Infinity;carMaxX=carMaxZ=-Infinity;
    for(const c of B.traffic?.nearby||[]){
      carMinX=min(carMinX,c.x-11);carMaxX=max(carMaxX,c.x+11);
      carMinZ=min(carMinZ,c.z-11);carMaxZ=max(carMaxZ,c.z+11);
    }
    for(const p of B.traffic?.players||[]){
      if(p===foot.person)continue;
      if(p.action!=='bike'&&p.action!=='sit'&&!p.flying)company.push(p);
      xMin=min(xMin,p.x-3);xMax=max(xMax,p.x+3);
      zMin=min(zMin,p.z-3);zMax=max(zMax,p.z+3);
    }
  }
  // Keep the moving guards in both clearance tests without creating
  // a callback that captures each individual pair of probe coordinates.
  function guardAt(x,z,r){
    const posts=B.dutyPosts;
    if(posts)for(const p of posts)if((x-p.x)**2+(z-p.z)**2<r*r)return true;
    return false;
  }
  function classmates(x,y,z,r){
    const cats=B.traffic?.cats;
    if(cats)for(const p of cats)if((x-p.x)**2+(z-p.z)**2<(r+.34)**2)return true;
    if(x<xMin||x>xMax||z<zMin||z>zMax)return false;
    for(const p of B.traffic?.players||[]){
      // In third person the local avatar is also in the render roster.
      // Its walking clearance is already checked against the swept path.
      if(p===foot.person)continue;
      if(abs(y-p.y)>2.12||abs(x-p.x)>3||abs(z-p.z)>3)continue;
      const dx=x-p.x,dz=z-p.z;
      if(p.action==='bike'&&Number.isFinite(p.yaw)){
        if(byWheels(dx,dz,r,sin(p.yaw),cos(p.yaw),.55,.34))return true;
      }else if(dx*dx+dz*dz<(r+.397)**2)return true;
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
  const sight={x:0,z:0,t:-1,ux:0,uz:0,depth:0,margin:0,landing:null,camera:null};
  const foot={person:null,x:0,z:0,ux:0,uz:0,reach:0,riding:false};
  // Use the same wheel centres as cycleContact. Allow extra stopping
  // distance along the bicycle, without widening it across a parallel lane.
  function byWheels(x,z,r,u,v,front,width){
    const d=clamp(x*u+z*v,-.55,front);
    return (x-d*u)**2+(z-d*v)**2<(r+width)**2;
  }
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
    // The walking direction and the view direction are independent.
    // Turning to look at a companion must not sweep them out of the shot.
    const onStreet=person&&!arriving&&!sight.landing&&!person.flying&&person.action!=='sit'&&
      (typeof mode==='undefined'||!mode||mode.kind==='run');
    if(onStreet){
      const x=person.x-foot.x,z=person.z-foot.z,step=Math.hypot(x,z);
      // Boosted bikes reach 15.8 m/s on a flat road and 19.12 downhill.
      // Keep predicting those approaches, but ignore a mount or teleport.
      const riding=person.action==='bike'&&Number.isFinite(person.yaw);
      const moving=foot.person&&riding===foot.riding&&dt>.001&&dt<.4&&
        step>.002&&step<dt*(riding?21:14);
      foot.ux=moving?x/step:0;foot.uz=moving?z/step:0;
      const speed=moving?step/dt:0;
      // At full speed a bicycle crosses more than six metres during
      // the sidestep. Give the pedestrian the same reaction time.
      foot.reach=min(riding?6.65:3.35,speed*min(.39,.073*speed));
      foot.riding=riding;
      if(foot.riding){
        // The avatar's yaw is its facing, including a stopped bicycle.
        // The camera and bell use the walker's opposite Z convention.
        foot.ux=sin(person.yaw);foot.uz=cos(person.yaw);
      }
      foot.x=person.x;foot.z=person.z;
    }
    foot.person=onStreet?person:null;
    sight.camera=onStreet&&!first&&!foot.riding&&ctx.camera?.isPerspectiveCamera?ctx.camera:null;
  }
  // A chase camera can pass over a head without cutting through it.
  // Check the eye and the lowest of the four near-plane corners. For a
  // centred lens the diagonal projection entries give the half extents
  // at unit depth. The world matrix projects both half extents onto Y.
  function aboveWalker(c,a,x,y,z){
    const camera=sight.camera;
    if(!camera||!a||a.role!==WALK||a.umbrella||a.luggage)return false;
    const p=camera.projectionMatrix.elements,m=camera.matrixWorld.elements;
    if(p[8]||p[9])return false;
    const low=sight.h-camera.near*max(0,m[9]+abs(m[1]/p[0])+abs(m[5]/p[5]));
    // Use each companion's step height and avatar()'s scale. The 1.8 m
    // bound leaves 3 cm above the tallest unscaled pose, including hats
    // and raised hands. The pose origin sits 12 mm above the surface.
    const feet=a.pair?streetHeight(c,x,z):y;
    return low>feet+.012+1.8*(a.size*1.67/1.707);
  }
  function inPath(x,y,z,r,steering=false,c,actor){
    if(steering&&hears(x,y,z,r))return true;
    if(foot.person){
      if(!steering&&(x-sight.x)**2+(z-sight.z)**2<(r+.09)**2&&abs(sight.h-y)<2.33&&
         !aboveWalker(c,actor,x,y,z))return true;
      const a=x-foot.x,b=z-foot.z;
      // Include the extended front wheel sweep in the broad phase.
      const extent=steering&&foot.riding?3+foot.reach:5;
      if(abs(a)>extent||abs(b)>extent||abs(y-foot.person.y)>2.12)return false;
      if(foot.riding)return byWheels(a,b,r,foot.ux,foot.uz,steering?1.64+foot.reach:1.61,steering?.394:.28);
      const d=steering?clamp(a*foot.ux+b*foot.uz,0,foot.reach):0;
      return (a-d*foot.ux)**2+(b-d*foot.uz)**2<(r+(steering?.352:.18))**2;
    }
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
    if(!canSteer(c,f.d2))return;
    const ride=c.role===RIDE,direction=g.reverse?-1:1;
    const sn=sin(f.yaw),cs=cos(f.yaw),room=g.friend?.69:g.agent.luggage?.57:.332;
    const look=(ride?2.54:c.role===RUN?1.96:1.14)*direction;
    // A sidestep may end in empty space but cross a student en route.
    // Limit the interval on both sides, including remote classmates.
    // Use the nearest shoulder to steer and to ease a turning pair.
    const radius=g.agent.umbrella?.688:ride?.797:room;
    let beside=null,nearest=4.4**2,left=-Infinity,right=Infinity;
    if(c.role===WALK)for(const p of company){
      const x=f.x-p.x,z=f.z-p.z,d=x*x+z*z;
      if(d>=4.4**2||abs(f.y-p.y)>2.12)continue;
      if(d<nearest){nearest=d;beside=p}
      if(abs(x*sn+z*cs)>=radius+.76)continue;
      const across=x*cs-z*sn;
      if(across>.04)left=max(left,-across);
      if(across<-.04)right=min(right,-across);
    }
    const interval=t-g.prev;
    const continuous=interval>=0&&interval<(beside?.65:.3);
    const dt=continuous?(beside?min(.12,interval):interval):.16;
    g.prev=t;
    // Earlier groups keep their line. Predict where both paths will be
    // when this walker reaches each look-ahead point. Stable order avoids
    // two approaching pairs repeatedly stepping into the same gap.
    const clear=(offset,lead)=>{
      const x=f.x+cs*offset+sn*lead,z=f.z-sn*offset+cs*lead;
      if(c.bridge&&abs(offset)>.72)return false;
      if(weddingZone(x,z,room)||!roomAt(c,x,z,room)||trafficInWay(x,f.y,z,g.agent,sn,cs,.47,!!g.friend)||classmates(x,f.y,z,radius))return false;
      if(guardAt(x,z,room+.46))return false;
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
    const open=offset=>{
      if(offset<left||offset>right||!clear(offset,look)||!clear(offset,look*.46)||!clear(offset,0))return false;
      if(!continuous||!beside)return true;
      // An empty parallel lane may be separated by a narrow lamp post.
      // Sample the diagonal at walking speed, including when returning
      // to the middle of the pavement. No cost on an open straight path.
      const from=g.lateralX*cs-g.lateralZ*sn;
      const shift=offset-from,width=abs(shift);
      if(width<.34)return true;
      const steps=max(3,Math.ceil(width/.415));
      for(let j=1;j<steps;j++){
        const fraction=j/steps,lane=from+shift*fraction;
        const lead=direction*min(abs(look),width*fraction*c.pace/1.44);
        if(!roomAt(c,f.x+cs*lane+sn*lead,f.z-sn*lane+cs*lead,room))return false;
      }
      return true;
    };
    if(!open(0)){
      let prefer=g.slide>0?1:-1;
      if(hears(f.x,f.y,f.z,radius+.43)&&abs(g.slide||0)<.42){
        // Step onto the nearer shoulder instead of crossing the cyclist.
        const side=(f.x-bell.x)*bell.v-(f.z-bell.z)*bell.u;
        prefer=side*(cs*bell.v+sn*bell.u)>0?1:-1;
      }
      let blocked=true;
      // A fast rider is still outside the shoulder check when the
      // sidestep starts. Choose the passing side before closing that gap.
      const shoulder=beside||(c.role===WALK&&foot.riding?foot.person:null);
      const local=shoulder&&shoulder===foot.person;
      const side=shoulder?(f.x-shoulder.x)*cs-(f.z-shoulder.z)*sn:0;
      const sharing=local?(inPath(f.x,f.y,f.z,radius,true)||
        inPath(f.x+sn*look,f.y,f.z+cs*look,radius,true)||
        inPath(f.x+sn*look*.46,f.y,f.z+cs*look*.46,radius,true)):
        beside&&abs(side)<radius+.397&&nearest<(abs(look)+radius+.397)**2;
      if(sharing){
        // Give up just enough room for two shoulders. Never cross the
        // player's line to reach the opposite side of a narrow path.
        if(abs(side)>.04)prefer=Math.sign(side);
        const cross=local?(foot.ux*cs-foot.uz*sn)*prefer*foot.reach:0;
        const shift=radius+(local&&!foot.riding?.38:.429)-abs(side)+max(0,cross);
        const inward=prefer>0&&c.pavement?.pass;
        const roomToPass=c.pavement?(inward ? .32 : .13):radius+.4;
        if(shift>0&&shift<=roomToPass&&open(shift*prefer)){
          target=shift*prefer;blocked=false;
        }
      }
      // laneLoop winds inward on the positive side. On a narrow walk only
      // step across to its return track, never over the kerb or a guardrail.
      if(c.pavement&&blocked){
        const {pass}=c.pavement;
        if(pass&&open(pass)){target=pass;blocked=false}
      }else for(let distance=.68;distance<2.6&&blocked;distance+=.55){
        for(let sign=1;sign>=-1;sign-=2){
          const lateral=distance*sign*prefer;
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
        if((ride||c.pavement||beside)&&!arriving&&continuous){
          g.brake=t;c.hasStops=true;
        }
      }
      // The centreline is still blocked during the turn cooldown.
      // Keep the occupied shoulder until the way back is clear.
      if(blocked&&c.role!==RUN)target=g.slide||0;
    }
    const prev=continuous?g.slide:target;
    // Keep the speed of a sidestep independent of the width of the gap.
    // Otherwise a change of preferred side can move a person a metre in
    // one frame. Cap the turn of a pair as well as the common displacement.
    const freeRoam=!arriving&&(!g.agent.freshman||beside);
    const step=(target-prev)*(1-Math.exp(-dt*(target?7.6:4.2)));
    const stride=dt*(ride?min(2.52,f.speed*.68):c.role===RUN?2.08:1.44);
    g.slide=prev+(freeRoam?clamp(step,-stride,stride):step);
    // An open gap on the opposite side can still be separated by a
    // tree trunk. Keep walking on the current side if the next sidestep
    // would be inside the obstacle, then reassess one stride later.
    if(freeRoam&&continuous&&target*prev<0&&
      !roomAt(c,f.x+cs*g.slide,f.z-sn*g.slide,room)){
      const side=Math.sign(prev)*min(c.bridge?.72:maxSidestep,abs(prev)+min(.11,stride*.6));
      if(roomAt(c,f.x+cs*side,f.z-sn*side,room))target=g.slide=side;
      else if(!g.friend&&roomAt(c,f.x+cs*prev,f.z-sn*prev,.282))target=g.slide=prev;
    }
    const turn=f.yaw+(g.reverse?PI:0)+clamp((target-g.slide)*.34,-.41,.41)*direction;
    const delta=continuous?turn-g.facing:0;
    const angle=atan2(sin(delta),cos(delta))*(1-Math.exp(-dt*10.5));
    const slew=dt*(ride?4.35:beside&&g.friend?2.36:5.3);
    g.facing=continuous?g.facing+(freeRoam?clamp(angle,-slew,slew):angle):turn;
    f.yaw=g.facing;
    let lateralX=cs*g.slide,lateralZ=-sn*g.slide;
    if(freeRoam&&continuous&&c.role===WALK){
      // Even a constant sidestep changes direction at a bend. Keep its
      // world-space motion within the same stride as on a straight path.
      const dx=lateralX-g.lateralX,dz=lateralZ-g.lateralZ,d2=dx*dx+dz*dz;
      if(d2>stride*stride){
        const amount=stride/sqrt(d2);
        lateralX=g.lateralX+dx*amount;lateralZ=g.lateralZ+dz*amount;
      }
      if(beside){
        // A gap may be open at the end of the manoeuvre but require
        // walking through the player. Clip just the inward component
        // against the nearer shoulder, including a turning companion.
        const px=f.x-beside.x+lateralX,pz=f.z-beside.z+lateralZ;
        const facingX=sin(f.yaw),facingZ=cos(f.yaw);
        const seat=g.friend?clamp(pz*facingX-px*facingZ,g.agent.pair,g.friend.pair):0;
        const u=px+facingZ*seat,v=pz-facingX*seat,d=sqrt(u*u+v*v);
        if(d>.001&&d<.678){
          const push=(.678-d)/d;
          const ax=lateralX+u*push,az=lateralZ+v*push;
          if(roomAt(c,f.x+ax,f.z+az,room)){lateralX=ax;lateralZ=az}
        }
        // Bound actual travel even when the path turns back on itself.
        // The outside shoulder of a pair moves a little farther in a turn.
        const u0=f.x+lateralX-g.centreX,v0=f.z+lateralZ-g.centreZ;
        // The lane clock advances through a dropped frame, even though
        // the steering interpolation above is deliberately time-capped.
        const distance=u0*u0+v0*v0,limit=interval*2.1;
        if(distance>limit*limit){
          const k=limit/sqrt(distance);
          lateralX=g.centreX-f.x+u0*k;lateralZ=g.centreZ-f.z+v0*k;
        }
      }
    }
    g.lateralX=lateralX;g.lateralZ=lateralZ;
    f.x+=lateralX;f.z+=lateralZ;
    if(c.role===WALK){g.centreX=f.x;g.centreZ=f.z}
    if(lateralX*lateralX+lateralZ*lateralZ>.006**2)f.y=streetHeight(c,f.x,f.z);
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
  // The routes themselves never move. Rebuild a slightly wider list
  // only after leaving the last 24 m square. Still test the exact 146 m
  // band below, in the original order, before advancing any group.
  const nearbyPaths=[];
  let anchorX=Infinity,anchorZ=Infinity;
  function pathsAt(x,z){
    if(abs(x-anchorX)>12||abs(z-anchorZ)>12){
      nearbyPaths.length=0;anchorX=x;anchorZ=z;
      for(const c of circuits)if(c.x0<=x+159&&c.x1>=x-159&&c.z0<=z+159&&c.z1>=z-159)
        nearbyPaths.push(c);
    }
    return nearbyPaths;
  }
  // Keep a coat on the student already in the shot. New arrivals wear
  // the new season. A cut, a manual time change or a room clock reset
  // must immediately honour the selected view, even at exactly 04:00.
  let streetFrame=0,outfitClock=-1;
  function streetSeason(a,current){
    if(outfitClock<0)return current;
    if(a.streetFrame!==streetFrame-1||a.outfitClock!==outfitClock){
      a.dressedFor=current;
      a.outfitClock=outfitClock
    }
    a.streetFrame=streetFrame;
    return a.dressedFor
  }
  let posing=false;
  B.tick((elapsed,dt,ctx)=>{
    streetFrame++;
    outfitClock=ctx.climate?.autoSeason&&ctx.climate.clock==='auto'?ctx.climate.clockRevision:-1;
    root.visible=!ctx.indoor;
    if(B.traffic)B.traffic.walkers.length=0;
    if(!root.visible){
      foot.person=null;
      return;
    }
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
    const inView=!!(ctx.camera&&ctx.camera.isCamera);
    breath=1-(ctx.seasonTurn||0);
    winterEye=inView&&ctx.season===3&&(typeof quality==='undefined'||quality!==0)?ctx.camera.position:null;
    if(inView){
      // Standalone animation callers may not have prepared a view.
      if(ctx.mirrorWater===undefined)ctx.camera.updateMatrixWorld();
      projection.multiplyMatrices(ctx.camera.projectionMatrix,ctx.camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(projection);
      groundClip(frustum.planes[0],leftClip);
      groundClip(frustum.planes[1],rightClip);
    }
    watchPath(ctx,elapsed,carScene);
    trafficBounds();
    // The water camera can see gulls above the main view. A null target
    // means no mirror can draw them, even if reflections are turned on.
    const mirrorPossible=ctx.mirrorWater===undefined?
      typeof visualOptions==='undefined'||visualOptions?.reflections!==false:!!ctx.mirrorWater;
    const zoom=ctx.camera?.fov?clamp(.567/Math.tan(ctx.camera.fov*PI/360),1,3):1;
    birds(ctx,elapsed,inView&&!mirrorPossible,zoom);
    for(const c of pathsAt(ctx.x,ctx.z)){
      if(c.pavement&&arriving)continue;
      if(c.classes&&ctx.night>.55)continue;
      if(c.x0>ctx.x+146||c.x1<ctx.x-146||c.z0>ctx.z+146||c.z1<ctx.z-146)continue;
      const offscreen=inView&&(outside(leftClip,c)||outside(rightClip,c))&&
        !(foot.person&&c.role===WALK&&c.x0<foot.x+3.2&&c.x1>foot.x-3.2&&
          c.z0<foot.z+3.2&&c.z1>foot.z-3.2);
      // Ordinary out-of-view groups follow the absolute scene clock.
      // Only a turn cooldown or a braking history needs offscreen work.
      if(offscreen&&!c.pavement&&!c.hasStops)continue;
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
          g.brake=g.wait=g.paused=undefined;
        }
        if(g.brake!==undefined){
          const t=clamp(elapsed-g.brake,0,.76),ramp=clamp((t-.36)/.4,0,1);
          g.wait=(g.paused||0)+t-.2*ramp*ramp;
          speed*=ramp;
          if(t>=.76){g.paused=g.wait;g.brake=undefined}
        }
        if(offscreen)continue;
        const s=g.wait?metres-c.pace*g.wait:metres;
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
        a.spread=sunny?1:snowfall?max(shower,breath):shower;
        a.umbrella=umbrellaHand&&a.spread>.006;
        // Companions travel the same distance through a stop and restart.
        // Each still has their own stride length and starting phase.
        f.speed=speed;f.travel=s;
        steer(c,g,f,elapsed,ctx,s);
        // Reject the unoccupied part of the strip before sorting,
        // collision checks against other groups or posing any limbs.
        if(f.edge){
          bubble.center.set(f.x,f.y+.83,f.z);
          if(!frustum.intersectsSphere(bubble))continue;
        }
        f.g=g;f.c=c;
        f.sn=sin(f.yaw);f.cs=cos(f.yaw);
        f.vx=speed*f.sn;f.vz=speed*f.cs;
        f.radius=c.role===RIDE||a.umbrella?.68:g.friend?.69:a.luggage?.57:.332;
        candidates.push(f);
      }
    }
    candidates.sort((a,b)=>a.d2-b.d2);
    drawPeople(ctx,elapsed,groups,inView,carScene,mirrorPossible,zoom,hadSun);
  });
  // Keep pose and upload work separate from the route and steering loop.
  function drawPeople(ctx,elapsed,groups,inView,carScene,mirrorPossible,zoom,hadSun){
    // Shift only the clothing/face bands. Keep the actual path, all
    // collision queries and the number of students unchanged. Preserve
    // full detail in the car sequence and in the album viewfinder.
    posing=typeof mode!=='undefined'&&(mode?.kind==='camera'||mode?.kind==='wed');
    const photo=arriving||posing;
    const low=!photo&&typeof quality==='number'&&quality===0;
    const save=low&&typeof visualOptions!=='undefined'&&visualOptions?.conserve;
    const close=low?min(23,(save?11.8:15.5)*zoom):23;
    const middle=low?min(56,(save?29:39)*zoom):56;
    const regularView=inView&&!photo;
    let total=0,high=0,medium=0,nearest=Infinity;
    for(const f of candidates){
      if(total>=98)break;
      const co=f.cs,si=f.sn;
      for(let j=0;j<(f.g.friend?2:1);j++){
        const a=j?f.g.friend:f.g.agent;
        const x=f.x+co*a.pair,z=f.z-si*a.pair;
        if(a.umbrella&&parasol.count===parasol.instanceMatrix.count)a.umbrella=false;
        const radius=a.role===RIDE?.726:a.umbrella?.598:a.luggage?.511:.333;
        if(inPath(x,f.y,z,radius,false,f.c,a)||!roomAt(f.c,x,z,.282))continue;
        if(weddingZone(x,z,a.role===RIDE?.94:.34)||trafficInWay(x,f.y,z,a,si,co))continue;
        if(a.role===RIDE&&(!roomAt(f.c,x+si*.726,z+co*.726,.139)||!roomAt(f.c,x-si*.726,z-co*.726,.139)))continue;
        if(guardAt(x,z,a.role===RIDE?1.12:.64))continue;
        if(classmates(x,f.y,z,a.role===RIDE?.59:.248))continue;
        if(carScene&&z>144&&(drivingLane(x,z)||(!a.freshman&&x< -41&&x> -107&&z<166)))continue;
        const near=f.d2<close*close||(bell&&f.d2<23**2&&hears(x,f.y,z,1.42));
        const level=near&&high<16?0:f.d2<middle*middle&&medium<28?1:2;
        distant=regularView&&f.d2>=close*close;
        const y=a.pair?streetHeight(f.c,x,z):f.y;
        const fitAxles=a.role===RIDE&&typeof floorAt==='function';
        // On a ramp the two shoes can be several centimetres apart in
        // height. Keep that grade across the last switch to simple legs.
        const followGrade=level!==2?1:a.role===WALK?smooth((middle+6-sqrt(f.d2))/6):0;
        const slope=!followGrade||fitAxles?0:followGrade*Math.atan(clamp(
          (streetHeight(f.c,x+.46*si,z+.46*co)-streetHeight(f.c,x-.46*si,z-.46*co))/.92,-.28,.28));
        if(B.traffic&&a.role!==RUN&&f.d2<89**2)B.traffic.walkers.push({x,y,z,r:a.role===RIDE?.432:a.luggage||a.umbrella?.549:.308,
          role:a.role,yaw:f.yaw,speed:f.speed,umbrella:a.umbrella,luggage:a.luggage,style:a.style,gear:a.gear,phase:a.phase});
        if(f.checkView&&!mirrorPossible){
          bubble.center.set(x,y+.83,z);
          if(!frustum.intersectsSphere(bubble))continue;
        }
        const oldLook=a.look,oldWave=a.wave;
        a.look=a.wave=0;
        if(level===0&&a.role===WALK&&f.d2<11**2){
          const turn=atan2(ctx.x-x,ctx.z-z)-f.yaw;
          const glance=smooth((11-sqrt(f.d2))/5)*smooth((cos(turn)+.21)/.55);
          a.look=glance*clamp(atan2(sin(turn),cos(turn)),-.528,.528);
          if(a.style%3===0){
            // Friends greet in turn as they approach the camera.
            const follow=j&&f.g.agent.style%3===0;
            a.wave=glance*smooth((sqrt(f.d2)-(follow?2.89:1.6))/1.7);
            a.gesture=elapsed*(7.6+.84*a.cycle)+a.phase;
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
        // A turn of the eyes and head precedes raising the arm. Only
        // blend consecutive poses. Replays and cuts begin at their target.
        if(level===0&&a.role===WALK){
          const delta=elapsed-a.lastGesture;
          if(delta>0&&delta<.24&&!posing){
            const follow=Math.exp(-delta*13);
            a.look+=(oldLook-a.look)*follow;
            a.wave+=(oldWave-a.wave)*Math.exp(-delta*8.5);
            if(a.wave<.002)a.wave=0;
          }
          a.lastGesture=elapsed;
        }
        const cast=level===0&&sun?smooth((361-f.d2)/192)*smooth((sun.y-.231)/.284):0;
        nearest=min(nearest,f.d2);
        detailDepth=f.d2/(zoom*zoom);
        smallParts(regularView&&detailDepth>20**2);
        portraitRange(a,level,detailDepth);
        avatar(a,x,y,z,f.yaw,slope,level,elapsed,f.speed,streetSeason(a,ctx.season),cast,si,co,f.travel,f.g.brake);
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
      nearest=min(nearest,d2);
      smallParts(regularView&&d2>20**2*zoom*zoom);
      detailDepth=d2/(zoom*zoom);
      portraitRange(a,near?0:1,detailDepth);
      watchLake(a,near?0:1,elapsed,streetSeason(a,ctx.season));
      total++;if(near)high++;else medium++;
    }
    // The main coat batch keeps every fold in the viewfinder
    // or whenever even one student is within the close-detail budget.
    smallParts(false);
    trimCrowd(nearest,zoom,inView);
    const detailed=photo||high>0;
    shell.geometry.setDrawRange(detailed?0:completeCoat,detailed?completeCoat:distantCoat);
    finishLimbs();
    shadeMaterial.opacity=.38-.078*ctx.night;
    if(sun)upload(sunlight,shade.count);
    else if(hadSun)upload(sunlight,sunlight.count);
    for(const m of kit){
      m.visible=!!m.count;
      if(m===limbs)continue; // fixed translation; finishLimbs uploads the moving vertices
      upload(m.instanceMatrix,m.count);
      if(m.motion)upload(m.motion,m.count);
      flush(m.instanceColor);
    }
  }
}
