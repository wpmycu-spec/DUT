// Pedestrians, riders, athletics and coastal gulls. All dimensions in metres.
// Shared campus actors carry the pose. Props, bicycles, shade and birds
// stay instanced and follow the same route clock as their owners.

// Both instanced passers-by and the local skinned figure walk through
// the same tree shadows and lamp pools. Only the standalone studio uses
// its own portrait lighting. No new dynamic shadow maps are needed.
function campusClothingLight(material,crowd=false){
  if(crowd)material.defaultAttributeValues={campusPart:[0]};
  material.customProgramCacheKey=()=>crowd?'dut-crowd-4':'dut-students-3';
  material.onBeforeCompile=shader=>{
    for(const key of ['uSunMap','uSunMatrix','uPriorSunMap','uPriorSunMatrix','uShadowHistory','uShadowOn','uShadowPitch','uTap','uLow',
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
            float value=characterShade(p,.018);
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

  // Shared profiles for small props and vehicle parts.
  function loft(rings,n=8,power=1) {
    const pos=[],idx=[];
    for(let j=0;j<rings.length;j++){
      const [y,w,d,z=0]=rings[j];
      for(let i=0;i<n;i++){
        const a=(i+.5)*TAU/n, dx=sin(a),dz=cos(a);
        pos.push(w*Math.sign(dx)*Math.pow(abs(dx),power),y,z+d*Math.sign(dz)*Math.pow(abs(dz),power));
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
  const cloth=new T.MeshLambertMaterial({color:0xffffff,vertexColors:true});
  campusClothingLight(cloth,true);
  const kit=[];
  function batch(name,g,cap,material=cloth,tinted=true,packed=false){
    if(material===cloth&&!g.attributes.color){
      const white=new Uint8Array(g.attributes.position.count*3).fill(255);
      g.setAttribute('color',new T.Uint8BufferAttribute(white,3,true));
    }
    // Packed pools receive every active transform before drawing. Avoid
    // allocating and filling a throwaway float matrix for all idle slots.
    const m=new T.InstancedMesh(g,material,packed?0:cap);
    m.name=name;m.count=0;m.frustumCulled=false;m.packed=packed;
    if(packed){
      // Normalized fetch works on ANGLE/D3D11. Keep signed words on the CPU.
      m.instanceMatrix=new T.InstancedBufferAttribute(new Int16Array(cap*16),16,true);
      m.getMatrixAt=unpackPose;
    }
    // Motion is entirely in the instance attributes.
    m.matrixAutoUpdate=false;
    m.receiveShadow=(material===cloth);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    if(tinted){
      m.dyes=new Uint32Array(cap).fill(0xffffffff);
      m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(3*cap),3).setUsage(T.DynamicDrawUsage);
    }
    root.add(m);kit.push(m);
    return m;
  }
  // The detailed cycles have their own geometry. With those enabled we
  // need at most 37/9/2 rods per near/mid/far owner (umbrella and flask,
  // pedals and straps, or luggage), 4/14/4 rounded parts and 8/0/0 umbrella tips.
  // At most 16 near, 28 mid, 99 total including a final companion. Either
  // prop band must fit that entire budget. Keep the fallback bikes intact.
  function packedBatch(name,g,cap,fallback=cap){
    return batch(name,g,B.cycleMaterial?cap:fallback,cloth,true,true);
  }
  let rounded=packedBatch('随身物件',loft([[-.50,.385,.4],[-.388,.5,.50],[.34,.50,.50],[.50,.39,.39]],8,.40),704,896);
  let egg=packedBatch('随身小件',loft([[-.5,.124,.169,.027],[-.332,.368,.394,.026],[-.042,.499,.499],[.199,.457,.455,-.019],[.408,.298,.321,-.009],[.5,.08,.081]],8),128,384);
  // Smooth sides and flat ends without duplicated UV seams or cap centres.
  function tube(count=6){
    const g=new T.BufferGeometry(),p=[],n=[],idx=[];
    for(let row=0;row<4;row++)for(let i=0;i<count;i++){
      const a=i*TAU/count,x=sin(a),z=cos(a),y=row%2?-.5:.5;
      const radius=.5;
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
  let spar=packedBatch('车架与远景',tube(),1024,2800);
  // The busiest pools are compact parts. Their X/Z basis vectors fit
  // in a metre and the long Y axis in two. Split world translations at
  // integer metres to preserve sub-millimetre alignment all over campus.
  // The spare bottom row holds signed metres and a negative scale.
  // Small details such as grips and straps get two extra bits of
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
  const ring=!B.cycleMaterial&&packedBatch('车轮',new T.TorusGeometry(.477,.023,5,26).rotateY(PI/2),164);
  // One resolution per prop batch, chosen from its closest owner.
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
  const ellipse=(r,d,u,v)=>new T.TorusGeometry(r,d,u,v);
  const nearby={spar,rounded,egg};
  const longRods=packedBatch('远景车架',tube(4),1024,1550);
  const smallCase=packedBatch('远景随身物',loft([farBox[0],farBox[2]],4,.145),704,910);
  const longSoft=packedBatch('远景轮廓',loft(finalEgg,5),128,250);
  function smallParts(far){
    if((spar===longRods)===far)return;
    spar=far?longRods:nearby.spar;
    egg=far?longSoft:nearby.egg;
    rounded=far?smallCase:nearby.rounded;
  }
  tailor(egg,[egg.geometry,loft(midEgg,7),loft(midEgg,6),loft(finalEgg,5)]);
  tailor(spar,[spar.geometry,spar.geometry,tube(5),longRods.geometry]);
  tailor(rounded,[rounded.geometry,rounded.geometry,loft(farBox,6,.276),smallCase.geometry]);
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
      if(!pool.count)continue;
      pool.band=pool.apparel&&view?detailBand(sqrt(pool.depth),pool.band):trim;
      pool.geometry=levels[pool.band];
    }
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
  const hand=new T.Matrix4(), child=new T.Matrix4(), scale=new T.Vector3(), euler=new T.Euler(0,0,0,'YXZ');
  const bones=Array.from({length:12},()=>new T.Matrix4());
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
  // until a change of props or draw order alters that slot.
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
  // floating point arguments out of the hot call from each rod and prop.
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
      const x=.013*sin(i*2.9+age+a.phase)*age,y=-.008,z=.132+.107*smooth(age);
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
    for(const key of ['uSunMap','uSunMatrix','uPriorSunMap','uPriorSunMatrix','uShadowHistory','uShadowPitch','uTap','uShadowOn','uReflection'])shader.uniforms[key]=uniforms[key];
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
        float clear=characterShade(shadePoint.xyz+vec3(0.,.095,0.),.049);
        diffuseColor.a=opacity*shadePoint.w*clear*cover;
      }else{
        #include <map_fragment>
      }
    `);
  };
  if(typeof firstFrame!=='undefined')firstFrame.anticipate(shade);
  const projectionPlane=new T.Matrix4(),casterA=new T.Vector3(),casterB=new T.Vector3();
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

  const bags=[0x1e2730,0x444953,0xa78c70,0x314958,0xcba666,0x365456,0x965d63,0x46679c];
  const straps=[0xf9f4e6,0xffce70,0x7faacb,0xe4d7b2];
  const saddles=[0x328698,0xc55041,0x4d80ac,0xeba93b,0x40566c,0x2b9679,0xd9e3dd];
  const ink=0x20252c,lace=0xf2ede3,light=0xc4cbd0,metal=0x8397a4;
  const WALK=0, RIDE=1, RUN=2;
  // A circuit has a fixed cruising pace, even through a stop. For a run,
  // choose a cadence in steps/minute before deriving a full, two-step
  // stride. Otherwise a shorter runner on the fast lane takes tiny steps.
  function strideScale(a,pace){
    const speed=pace/(a.size*(1.67/1.6));
    if(a.role===RUN){
      const cadence=174+16*(speed-2.7)+4*(a.identity-.5);
      return clamp(120*speed/(1.89*cadence),.96,1.238);
    }
    return clamp(1.057+.28*(speed-1.19)+.045*(a.identity-.5),.978,1.136);
  }
  function person(role,pair=0){
    const female=rnd()<.46,electric=role===RIDE&&rnd()<.53;
    const gear=role===RUN?0:role===RIDE?(rnd()<.63?1:0):pick([1,1,1,1,2,3,0,0]);
    // Preserve the route RNG sequence. Reserve the former wardrobe draws
    // so classmates, speeds, bicycle styles and flock paths stay identical.
    const size=(female?.922:.967)+rnd()*.107,identity=rnd();
    rnd();rnd();
    const bag=pick(bags);
    rnd();rnd();
    const accent=pick(straps),bike=electric?(rnd()<.66?0x119be3:0x20a5db):pick(saddles);
    if(role!==RIDE)rnd();
    rnd();
    return {role,female,pair,gear,electric,look:0,wave:0,size,identity,bag,accent,bike,
      stride:1,notice:undefined,nod:0,
      style:(rnd()*6)|0,phase:rnd()*TAU,cycle:rnd(),slot:null};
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
      if(role!==RIDE)agent.stride=strideScale(agent,pace);
      if(friend){
        friend.partner=agent;
        friend.stride=strideScale(friend,pace);
        // Both students use the same sentence clock, not the same
        // walking phase. The listener turns after the speaker.
        agent.talk=friend.talk=agent.phase+.72*friend.phase;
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
  // One staff member on each of three local foot routes. Borrow a single
  // existing solo slot, never a pair, runner, cyclist or student wardrobe.
  const errands=new Map([
    [-15,       {key:'chef',male:true,height:177}],      // 第五食堂
    [544369581, {key:'barista',male:false,height:168}],  // 在水一方
    [925497408, {key:'baker',male:false,height:165}]     // 第七食堂北侧
  ]);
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
      const loop=road(path,max(.36,w*.5-.87),busy?34:w<4?91:67,WALK,w>=5.2);
      const staff=errands.get(r.id);
      if(staff&&loop){
        // The fitted terrain and the bare map can seed different pairs.
        // Some short paths have a solo walker only at a denser setting.
        const solo=loop.group.find(g=>!g.friend&&g.cohort===0)||loop.group.find(g=>!g.friend);
        if(solo){
          const a=solo.agent;
          a.model=staff;a.female=!staff.male;a.gear=0;
          a.size=staff.height/165*(1.6/1.67);
          a.stride=strideScale(a,loop.pace);
          errands.delete(r.id);
        }
      }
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
    const track=circuit(loop,RUN,0,0,false,[6,4,3,2,2][i]);
    // Give the trainer one of the existing slots on the inside lane.
    // Leave the stagger, density buckets and route generator untouched.
    if(i===0&&track){
      const lead=track.group.find(g=>g.cohort===0)||track.group[0];
      lead.agent.female=false;
      lead.agent.size=1.82/1.65*(1.6/1.67);
      lead.agent.stride=strideScale(lead.agent,track.pace);
      lead.agent.model={key:'coach',male:true};
    }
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

  // Keep the quietest cohort and the complete arrival film. Space out
  // ordinary walkers once, after all seeded routes have been built. A
  // companion shares the same group and a density change cannot reshuffle
  // anyone who remains. No random draws or list building during a frame.
  const spacing=[0,0,1,2],phoneSpacing=[0,1,2,3];
  for(const c of circuits){
    c.ambient=c.mobile=c.group;
    if(c.role!==WALK||c.pavement||c.group.length<3)continue;
    // Thin solo walkers on busy roads first. On a phone skip one in
    // four of the remaining extra groups, always as a complete group.
    c.ambient=c.group.filter(g=>!g.cohort||g.agent.freshman||g.friend||++spacing[g.cohort]%4!==0);
    c.mobile=c.ambient.filter(g=>!g.cohort||g.agent.freshman||++phoneSpacing[g.cohort]%4!==0);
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
        const ay=(floor-y)/a.size+.093,az=v/a.size;
        const span=sqrt((ay-hip)**2+az*az);
        const slope=atan2(ay-hip,az)+Math.acos(clamp((span*span+.374**2-.378**2)/(2*.374*span),-1,1));
        return {ay,az,wristY:hip+.269*sin(slope)+.114*cos(slope),wristZ:.269*cos(slope)-.114*sin(slope)};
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

  // The RUN loops follow the raised lane panels in sports.js. Support the
  // soles on the 23 mm rubber surface, ignoring the thin painted markers.
  const laneTop=.023;
  // The lower two rings of the bevelled outsole. A single grade at the
  // hips misses the convex joints of Rainbow Bridge and sloping kerbs.
  const outline=rounded.geometry.attributes.position;
  const soleWidth=.113;
  const sole=Array.from({length:16},(_,i)=>[outline.getX(i)*soleWidth,outline.getY(i)*.035-.0735,outline.getZ(i)*.243+.055]);
  function plantShoe(frame,x,ay,z,angle,lift,fan,grade,cs,clearance){
    const m=frame.elements,size=m[5],c=cos(angle),s=sin(angle);
    const X=m[12]+x*m[0]+z*m[8],Z=m[14]+x*m[2]+z*m[10];
    const u=cos(fan),w=sin(fan);
    let rise=-.065;
    for(let i=0;i<sole.length;i++){
      // Roll onto the toe, fan the shoe, then tip the whole footprint
      // onto the street. Only the residual height over that plane is needed.
      const v=sole[i],d=v[1]*s+v[2]*c,y=v[1]*c-v[2]*s;
      const dx=v[0]*u+d*w,f=d*u-v[0]*w,dz=cs*(f-grade*y);
      const h=floorAt(X+m[0]*dx+m[8]*dz,Z+m[2]*dx+m[10]*dz,m[13]);
      rise=max(rise,h+clearance-m[13]-size*(ay-lift+cs*(y+grade*f)));
    }
    return min(rise,.073)/size;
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
          const [x,y,z,paint,gain=1]=point(row,sin(angle),cos(angle),i,n);
          p.push(x*.001,y*.001,z*.001);
          const fixed=typeof paint==='number',c=fixed?tint(paint):null;
          tag.push(satin?(fixed?153:149):fixed?151:paint===true?152:0);
          dye.push(gain*(c?.r??1),gain*(c?.g??1),gain*(c?.b??1));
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
      // Let the strap lie flat against the ribs, then turn its wide
      // face outward as it crosses the chest.
      const roll=waist?0:smooth((i-3)/3);
      const u=new T.Vector3(roll,1-roll,0);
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
    belt(skin,[[177,145,-41],[170,165,-21],[158,183,8],[152,196,37],
      [145,209,63],[132,217,87],[112,226,103],[81,252,115],[39,295,120],
      [-17,351,119],[-74,414,106],[-113,463,78],[-119,503,56],
      [-120,525,17],[-119,523,-29],[-113,496,-73],[-94,454,-99],
      [-64,408,-114],[3,317,-127],[46,244,-125],[64,216,-136],
      [71,192,-149],[76,176,-171],[80,149,-196]],18,6);
    for(const [w,d,t] of [[24,8,metal],[17,9,ink]])skin(8,[[1],[-1]],([k],s,c)=>{
      const a=w*curve(s,.541),b=k*(w-9);
      return [64+.692*a+b*.722,271+.722*a-b*.692,118+d*c+.043*(a-b),t]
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
      belt(skin,[[121*side,228,84],[126*side,221,76],[135*side,211,57],
        [141*side,199,30],[143*side,184,-9],[139*side,165,-53],
        [133*side,146,-98],[119*side,124,-161]],12,5,true);
    }
  });

  // Extend the two telescoping tubes to the new actor's relaxed reach.
  const handleHeight=.931;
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
        [596,11,grade],[605,11,grade],[608,8,chrome],[handleHeight*1000-24,8,chrome],
        [handleHeight*1000-22,11,ink],[handleHeight*1000-5,13,ink]],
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

  const suitcaseGrip=new T.Vector3();
  function suitcase(ground,a,level,slope){
    const color=[0x613e37,0x6196af,0xb99a89,0x305477,0x66947d,0xc4cad1][a.style];
    const bag=tow(ground,slope);
    if(level===0)emit(hardCase,bag,color);
    else{
      part(rounded,bag,0,.221,0,.325,.428,.218,color);
      part(rounded,bag,0,.221,.011,.329,.411,.025,a.bag);
      for(const side of [-1,1]){
        part(spar,bag,side*.066,(.42+handleHeight)*.5,.008,.015,handleHeight-.42,.015,metal);
        if(level!==2)part(spar,bag,side*.109,-.006,.075,.052,.046,.052,ink,0,0,PI/2);
      }
    }
    part(rounded,bag,0,handleHeight,.008,.172,.027,.042,ink);
    suitcaseGrip.set(0,handleHeight,.008).applyMatrix4(bag);
  }

  // The cast is populated by the shared loader. Never create temporary
  // people or floating props during startup. Traffic keeps its own clock.
  let rosters;
  const outfitOf=model=>model.outfit||model.key;
  const distinctPair=(model,mate)=>!mate||outfitOf(model)!==outfitOf(mate)&&
    (model.face||model.key)!==(mate.face||mate.key);
  function modelFor(a){
    // The route seed owns the outfit. A player's choice, local or remote,
    // must never change the cast. Only the two NPCs in a pair coordinate.
    if(a.model)return a.model;
    const mate=a.partner&&modelFor(a.partner);
    if(!rosters){
      const list=CampusCast.pedestrians||CampusCast.residents;
      const sport=list.filter(person=>person.face!=='coach'&&/球社|街舞|登山/.test(person.by));
      rosters=[list,sport.length?sport:list].map(choices=>[false,true].map(female=>{
        const matches=choices.filter(c=>!!c.male!==female);
        return matches.length?matches:choices;
      }));
    }
    // Reuse the identity draw, including its fractional part. Picking
    // the next entry every time would double that student's frequency.
    for(let group=+(a.role===RUN);group>=0;group--){
      const choices=rosters[group][+a.female],id=a.identity*choices.length;
      const i=Math.floor(id),first=choices[i];
      if(distinctPair(first,mate))return a.model=first;
      let count=0;
      for(const c of choices)if(distinctPair(c,mate))count++;
      let k=Math.floor((id-i)*count);
      for(const c of choices)if(distinctPair(c,mate)&&k--===0)return a.model=c;
    }
    return a.model=rosters[0][+a.female][0];
  }
  function sidePose(heel){
    return {elbow:[],wrist:[],palm:[],grip:0,loose:0,knee:[],ankle:[],foot:[],shoulder:[],
      print:{heel,x:0,z:0,yaw:0,dx:0,dz:0,twist:0,loaded:false,at:0}};
  }
  // The nine originals keep the movement of the corresponding player.
  // A borrowed garment never determines the motion of the person wearing
  // it. These are the upper-body channels of avatar.js's carriage. Leave
  // step length, contact timing and root motion with the route solver.
  function bearing(arc,phase,bend,roll,lean,tilt){
    return {arc,sin:sin(phase),bend,roll,lean,tilt};
  }
  const streetMotion={
    'street-guard':    bearing(.89,-.062,-.014,.82,-.003, .008),
    'street-graduate': bearing(1.03,.112, .068,1.06,.017,-.033),
    'street-coach':    bearing(1.09,.185, .143,1.08,.043, .016),
    'street-chef':     bearing(.86,-.147,-.043,.92, .021,-.029),
    'street-shirt':    bearing(.93,-.091,-.102,.87, .016,-.038),
    'street-groom':    bearing(.99, .078, .107,1.03,.004, .025),
    'street-barista':  bearing(.99, .100, .126,1.11,.018, .036),
    'street-baker':    bearing(1.05,-.05, .082,1.07,.014,-.028),
    'street-guardF':   bearing(.91,-.024, .015,.97, .003,-.019),
    'street-bride':    bearing(.83, .085,-.141,.88,-.002, .046),
    'street-alumna':   bearing(.86,-.126,-.107,.95,-.009, .039),
    'street-coast':    bearing(1.06,-.17,-.134,.93, .022,-.051),
    'street-oat':      bearing(.84,-.202,-.069,.85, .023,-.042),
    'street-mint':     bearing(1.07,.126, .158,1.17,.027, .041),
    'street-sun':      bearing(1.01,.023, .048,1.04,.007,-.024),
    'street-daisy':    bearing(.87,-.131,-.168,.89,-.011, .052),
    chef:              bearing(.78,-.144,-.018,.81, .024,-.021),
    barista:           bearing(.94, .094, .102,1.05,.014, .031),
    baker:             bearing(.97,-.045, .075,.98, .016,-.022)
  };
  // Width, height and depth scales, then the fore/aft offset in metres.
  // Fit the shared bags to the dressed torsos once per actor.
  const bagFit={
    qinghe:[.88,.909,.79,.017],
    xiacheng:[.91,.881,.905,.018],
    linyue:[1,.988,.95,.008],
    yuning:[.88,.906,.82,.016],
    chenzhou:[1,1.009,1,-.008],
    zhixia:[.9,.905,.85,.019],
    jiangxu:[1,1.013,1.015,-.004],
    taotao:[.935,.929,.889,.017],
    wenyu:[1,1.03,1,.001]
  };
  // Separate fits for a rucksack, a cross-body strap and a riding pack.
  // A pooled actor can change gear without changing its mesh. The last
  // two dimensions move the straps in depth and (for high waists) height.
  const streetBags={
    linyue:   [[.980,.986,.913,-.006],[.948,.989,.891,.007],[1.046,.931,.927,.002]],
    wenyu:    [[.954,1.037,1.004,-.017],[.958,1.043,.947,.005],[.981,.976,1.023,-.002]],
    chenzhou: [[1.008,1.008,.969,-.008],[.984,1.015,.982,-.005],[1.077,1.043,1.066,.004]],
    taotao:   [[.961,.714,.837,.001,.110],[.963,.938,.893,.014],[.934,.728,.853,.008,.052]],
    zhixia:   [[.864,.825,.745,.006,.042],[.82,.922,.858,.021],[.797,.72,.785,.024,.061]],
    yuning:   [[.791,.912,.740,0],[.776,.922,.8,.017],[.746,.84,.777,.01]],
    'street-coast': [[.997,.930,.957,-.006,.046],[.938,1.002,.991,-.002,.018],[1.061,.900,1.050,.007,.072]],
    'street-oat':   [[.953,1.058,.995,-.011,-.009],[.880,1.070,.950,.008,-.003],[.985,.856,1.021,-.002,.059]],
    'street-mint':  [[.853,.942,.738,.001,-.018],[.833,.984,.855,.012,-.036],[.853,.882,.739,.007,-.034]],
    'street-sun':   [[.881,.905,.819,.003,-.014],[.94,.947,.924,.017,-.032],[.877,.812,.814,.007,-.009]],
    'street-daisy': [[.827,.802,.714,.006,.052],[.759,.924,.87,.02,-.007],[.764,.721,.824,.028,.059]]
  };
  function newActor(model,lod){
    const actor=CampusCast.actor(model.key,{lod});
    actor.mesh.matrixAutoUpdate=false;
    // The pose fitter adds the rest heel offset after receiving our
    // targets. Include it in the footprint when changing local frames.
    const rig=actor.mesh.children[0]?.skeleton;
    const restZ=k=>-(rig?.boneInverses[rig.bones.findIndex(b=>b.name===k)]?.elements[14]||0);
    const hip=restZ('Torso');
    const data={hip:[],body:[],head:[],left:sidePose(restZ('ShoeL')-hip),right:sidePose(restZ('ShoeR')-hip),time:0,dt:0,
      gaze:0,blinkPhase:undefined,motionPhase:0,turn:0,speech:0,smile:0};
    const fit=bagFit[outfitOf(model)]||(model.male?bagFit.chenzhou:bagFit.qinghe);
    const motion=streetMotion[model.key]||model.carriage;
    const bags=model.outfit&&(streetBags[model.key]||streetBags[model.outfit]);
    return {actor,model,lod,data,fitLod:lod,motion,bags,bagFit:fit,turn:0,aim:0,heading:0,
      lastStep:0,rootX:0,rootZ:0,contact:false,pivot:0,cruise:1};
  }
  const visibleActors=new Set(),spares=[];
  let serial=0,portraits=0,nearbyActors=0,midActors=0,lowDetail=false,saving=false,phone=0;
  function prepareActor(a,ctx,x,y,z,clock,zoom){
    if(typeof CampusCast==='undefined'||!CampusCast.ready||!CampusCast.residents.length)return false;
    const eye=ctx.camera?.position;
    const d2=(x-(eye?.x??ctx.x))**2+(y-(eye?.y??ctx.h))**2+(z-(eye?.z??ctx.z))**2;
    const depth=d2/(zoom*zoom),last=a.slot?.lod;
    // A zoom lens can bring the intermediate meshes closer but cannot
    // spend a portrait slot outside the 3 m range. Keep small guard bands
    // on the other two cuts when the camera rocks back and forth.
    let lod=3;
    if(d2<9&&portraits<3){lod=0;portraits++}
    else if(nearbyActors<(saving?2:lowDetail?4:phone?5:8)&&depth<((lowDetail?8:phone?9.5:12)+(last===1?1:0))**2){
      lod=1;nearbyActors++;
    }else if(midActors<(saving?12:lowDetail?20:phone?24:32)&&depth<((lowDetail?25:phone?30:38)+(last===2?3:0))**2){
      lod=2;midActors++;
    }
    let reused=false;
    if(!a.slot){
      const model=modelFor(a);
      const i=spares.findIndex(slot=>slot.model===model);
      reused=i>=0;
      a.slot=reused?spares.splice(i,1)[0]:newActor(model,lod);
      root.add(a.slot.actor.mesh);
      visibleActors.add(a);
    }
    const slot=a.slot;
    slot.serial=serial;
    if(reused||slot.lod!==lod){
      // A student entering from the far end of the street may start
      // with a decimated heel. Promote the contact profile once per
      // finer mesh already in view; never request geometry for a fit.
      const fit=reused||a.role!==RIDE&&lod<slot.fitLod;
      slot.actor.level(lod,fit);slot.lod=lod;
      if(fit)slot.fitLod=lod;
    }
    // Update world transforms each frame, but stagger solving and uploading
    // the distant rigs. Always pose immediately on a cut or a change of LOD.
    const hz=lod===3?(lowDetail?8:phone?10:12):lowDetail?18:phone?22:26,prev=slot.data.time;
    slot.due=last!==lod||lod<2||d2<16**2||clock<prev||
      Math.floor(clock*hz+a.cycle)!==Math.floor(prev*hz+a.cycle);
    if(slot.due){
      slot.data.dt=last===undefined?0:clamp(clock-prev,0,.1);
      slot.data.time=clock;
    }
    return true;
  }
  function releaseActors(all){
    // Retain a short run of detached actors through a glance at the sky
    // or a camera turn. Keep portraits out of the idle pool, and drain it
    // immediately on entering a building or removing the outdoor scene.
    for(const a of visibleActors){
      const slot=a.slot;
      if(!all&&slot.serial===serial)continue;
      slot.actor.mesh.removeFromParent();
      if(!all&&slot.lod!==0)spares.push(slot);
      else slot.actor.dispose();
      visibleActors.delete(a);
      a.slot=null;
    }
    const keep=all?0:max(0,min(saving?12:lowDetail?18:30,98-visibleActors.size));
    while(spares.length>keep)spares.shift().actor.dispose();
    // Retire idle materials and bone textures gradually, oldest first.
    if(spares.length&&serial-spares[0].serial>120)spares.shift().actor.dispose();
  }
  root.addEventListener('removed',()=>releaseActors(true));
  function submit(a,frame){
    const {actor,data,due}=a.slot;
    actor.mesh.matrix.copy(frame);
    actor.mesh.matrixWorldNeedsUpdate=true;
    if(due)actor.pose(data);
  }

  // Keep IK targets in unscaled actor metres. The same local torso frame
  // drives both shoulder sockets and accessories, including on banked turns.
  function set3(out,x,y,z){out[0]=x;out[1]=y;out[2]=z;return out}
  function point(out,local,x,y,z){
    const m=local.elements;
    return set3(out,m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]);
  }
  const pole=[],thigh=[];
  function solveLeg(side,s,hip,pelvis){
    set3(thigh,hip[0]+s*.087,hip[1],hip[2]);
    // Perpendicular to the hip-ankle vector in the sagittal plane.
    // A fixed forward pole can point below the thigh on a low seat.
    if(pelvis!==undefined)thigh[2]+=s*pelvis;
    set3(pole,thigh[0]+.025*s,hip[1]+side.ankle[2]-thigh[2],thigh[2]+hip[1]-side.ankle[1]);
    // A guide leg may be shorter than the actual one. Send the walking
    // pole straight to the fitted solver so it cannot pull a shoe off its mark.
    if(pelvis!==undefined)set3(side.knee,pole[0],pole[1],pole[2]);
    else campusJoint(thigh,side.ankle,pole,.374,.378,side.knee);
  }
  function upperFrame(data,x,y,z,lean,twist,roll){
    set3(data.hip,x,y,z);
    set3(data.body,lean,twist,roll);
    return bones[at++].makeRotationFromEuler(euler.set(lean,twist,roll,'XYZ')).setPosition(x,y,z);
  }
  // Direct attention towards an event, hold it, then return to the path.
  // A phase-only loop is stable across camera cuts and missed updates.
  function ease(t){
    t=clamp(t);
    return t*t*t*(10+t*(-15+6*t));
  }
  function glanceAt(t,duration){
    return ease(t/.38)*ease((duration-t)/.59);
  }
  function torso(a,frame,local,level,phase,clock){
    const {data,due,bags,bagFit,motion}=a.slot;
    const body=bones[at++].multiplyMatrices(frame,local);
    if(a.gear===1||a.gear===3){
      const fit=bags?bags[a.gear===3?1:a.role===RIDE?2:0]:bagFit;
      const bag=bone(body,0,fit[4]||0,fit[3]);
      bag.scale(scale.set(fit[0],fit[1],fit[2]));
      carry(bag,a,level,phase);
    }
    if(a.umbrella)sunshade(body,a,level);
    if(!due)return body;
    const ride=a.role===RIDE,run=a.role===RUN,seat=a.seat;
    const near=level!==2&&!calm,{turn,aim}=a.slot;
    let up,yaw,tilt,nod=0,gaze=0,voice=0;
    if(seat){
      up=seat.pitch;yaw=seat.turn;tilt=.021*sin(phase);nod=seat.nod;
      gaze=seat.turn*.55;
      voice=seat.voice;
    }else{
      // Stabilise the view against the shoulder swing. The eyes start
      // a glance before the neck and settle while the head catches up.
      const route=ride?.41*a.steer:.28*aim+.09*turn;
      const focus=1-min(1,abs(a.look)*1.73+abs(aim)*.84);
      up=ride?-.85*data.body[0]:run?-.74*data.body[0]+.009*sin(phase):
        (a.gear===2?.079:-.014)+.011*sin(phase-.32);
      yaw=route+a.look-(ride?0:.58*data.body[1]);
      tilt=-(ride?.33:.68)*data.body[2]+.009*sin(phase-.4);
      gaze=.74*aim+.16*turn+.75*a.look;
      if(near){
        if(a.pair){
          const beat=(clock+(a.talk??a.phase))%10.93;
          const other=a.pair>0;
          const speech=beat-(other?1.27:.58),answer=beat-(other?6.16:6.78);
          const chat=glanceAt(speech,2.98)+glanceAt(answer,2.51);
          voice=focus*(other?glanceAt(beat-2.63,1.31)+glanceAt(beat-6.16,1.45):
            glanceAt(beat-.85,1.69)+glanceAt(beat-7.63,1.38));
          yaw-=a.pair*(.12+1.06*chat)*focus;
          tilt-=a.pair*chat*.091*focus;
          nod=.064*focus*smooth(1-abs(beat-(other?2.61:7.91))/.29);
          gaze-=a.pair*1.44*focus*(glanceAt(speech+.18,2.53)+glanceAt(answer+.18,2.1));
        }else{
          const beat=(clock+1.81*a.phase)%(11.73+a.identity*2.41);
          const scan=glanceAt(beat-.7,1.86)-.75*glanceAt(beat-6.45,1.51);
          const side=(a.style%2?1:-1)*(ride||run?.068:a.gear===2?.11:.205+.14*(motion?.bend||0));
          yaw+=scan*side*focus;
          tilt+=(motion?.tilt||0)*scan*focus;
          gaze+=3.1*side*focus*(glanceAt(beat-.55,1.41)-.78*glanceAt(beat-6.3,1.24));
          up+=(.018+.029*(a.gear===2))*abs(scan)*focus;
        }
        nod+=.009*sin(1.37*clock+a.phase)+a.nod+a.wave*.036*sin(3.807*clock+a.phase);
        tilt+=a.wave*(.068+.48*(motion?.tilt||0)+.015*sin(clock*3.3));
      }
    }
    data.gaze=near?clamp(gaze,-1,1):0;
    data.blinkPhase=near&&!posing?a.phase:undefined;
    data.motionPhase=a.phase;
    data.smile=near&&!posing?.63*a.wave+.24*voice:0;
    data.speech=near&&!posing&&voice?voice*(.45+.28*sin(clock*13+a.phase)+.14*sin(clock*22.7)):0;
    data.turn=seat||!near?0:-.28*turn;
    yaw=clamp(yaw,-1.031,1.031);
    set3(data.head,up+nod,yaw,tilt);
    if(winterEye&&!ride){
      const head=bones[at++].makeRotationFromEuler(euler.set(up+nod,yaw,tilt,'XYZ'));
      head.setPosition(0,.56,0).premultiply(body);
      exhale(head,a,clock,run);
    }
    return body;
  }
  function carry(body,a,level,phase){
    const {bag,accent}=a;
    if(level===2){
      if(a.gear===1)part(rounded,body,0,.217,-.172,.281,.396,.158,bag,-.058);
      else part(rounded,body,.142,.051,-.143,.132,.253,.245,bag,0,.479);
      return;
    }
    if(a.gear===1){
      if(level===0)part(rucksack,body,0,0,0,1,1,1,bag);
      else{
        part(rounded,body,0,.208,-.176,.291,.397,.168,bag,-.056);
        part(rounded,body,0,.144,-.264,.24,.158,.061,bag,-.061);
        part(rounded,body,0,.247,-.262,.237,.015,.028,accent,-.067);
        for(let s=-1;s<=1;s+=2){
          const x=.116*s;
          link(rounded,body,x,.403,-.148,x,.526,-.067,.044,.033,bag,.024);
          link(rounded,body,x,.526,-.067,x,.526,.051,.044,.034,bag,.027);
          link(rounded,body,x,.526,.051,x,.445,.095,.044,.031,bag,.021);
          link(rounded,body,x,.445,.095,.121*s,.219,.083,.044,.022,bag,.018);
          link(spar,body,.121*s,.219,.083,.17*s,.18,0,.024,.026,bag,.007);
          link(spar,body,.17*s,.18,0,.138*s,.131,-.156,.024,.026,bag,.007);
        }
      }
      if(level===0&&a.style>3){
        if(detailDepth<4.3**2)part(flask,body,.151,0,-.161,1,1,1,accent);
        else{
          part(spar,body,.151,.175,-.158,.067,.22,.063,accent);
          part(spar,body,.151,.299,-.158,.041,.036,.041,bag);
        }
      }
    }else{
      const swing=(.095*sin(phase-.47)+.024*sin(2*phase+.14))*(1-(a.slot.data.plant||0))
        -.045*a.slot.turn;
      if(level===0){
        part(webbing,body,0,0,0,1,1,1,bag);
        part(messenger,body,.137,.182,-.139,1,1,1,bag,swing,.479);
      }else{
        link(rounded,body,-.127,.462,-.088,.079,.157,-.227,.037,.02,bag,.025);
        link(rounded,body,-.127,.463,.104,0,.324,.117,.037,.02,bag,.014);
        link(rounded,body,0,.324,.117,.184,.208,.038,.037,.02,bag,.017);
        link(rounded,body,.184,.208,.038,.197,.151,-.034,.037,.02,bag,.021);
        part(rounded,body,.137,.054,-.139,.118,.256,.253,bag,swing,.479);
        part(rounded,body,.187,.105,-.166,.024,.107,.259,accent,swing,.479);
      }
    }
  }
  function handProps(body,a,level,drink,phase){
    if(drink){
      const x=.142,y=.33+.011*cos(phase),z=.288;
      part(spar,body,x,y,z,.085,.14,.085,lace);
      part(spar,body,x,y+.077,z,.097,.018,.097,ink);
      if(level===0){
        part(spar,body,x,y-.008,z,.089,.06,.089,0xb1784e);
        part(spar,body,x,y+.091,z,.082,.012,.082,a.bag);
        part(egg,body,x+.033,y+.005,z+.028,.045,.042,.036,a.bag);
      }
    }else{
      part(rounded,body,.147,.215,.128,.01,.205,.263,a.bag,-.092,0,.124);
      part(rounded,body,.171,.218,.129,.042,.197,.254,lace,-.092,0,.124);
      part(rounded,body,.194,.221,.129,.01,.205,.263,a.accent,-.092,0,.124);
      if(level===0)part(rounded,body,.17,.211,.006,.058,.204,.014,a.bag,-.092,0,.124);
    }
  }
  const waveTarget=[];
  // Fitted against the actual 31 mm parasol handle. Each hand mesh has
  // a different palm width and thumb pivot. The handle stays in its socket
  // while the wrist (XYZ), palm rotation and finger curl change together.
  const parasolGrip={
    qinghe:   [.269,.322,.112,-1.966,-.105,.215,.781],
    xiacheng: [.276,.308,.094,-1.714, .559,.161,.632],
    linyue:   [.279,.313,.097,-1.664, .493,.181,.773],
    yuning:   [.279,.329,.112,-2.060,-.319,.021,.784],
    chenzhou: [.275,.311,.111,-2.070, .199,.111,1],
    zhixia:   [.274,.323,.110,-1.940, .072,.064,.834],
    jiangxu:  [.279,.335,.102,-1.857,-.293,.006,.923],
    taotao:   [.271,.321,.091,-1.788, .542,.264,.677],
    wenyu:    [.276,.312,.094,-1.747, .496,.242,.720]
  };
  function arms(a,frame,local,body,level,season,phase,s,side,rest=0,drive=0,lag=0){
    const ride=a.role===RIDE,run=a.role===RUN;
    const books=a.gear===2&&s===1,free=season===3&&!ride&&!run&&!a.seat&&
      !a.freshman&&!a.luggage&&!a.umbrella&&!books;
    const drink=free&&s===1&&a.style===1;
    if(drink||books)handProps(body,a,level,drink,phase);
    if(!a.slot.due)return;
    const {shoulder,wrist,palm}=side;
    const {model,motion:bearing}=a.slot,male=model.male,cut=outfitOf(model);
    const dx=s*(male?.16324:.154);
    point(shoulder,local,dx,.405,0);
    point(pole,local,s*.258,.194,-.034);
    side.grip=.16;side.loose=0;
    if(a.seat){
      const brace=a.style%2===0&&s*a.pair<0;
      const lift=s*a.pair>0?a.seat.lift:0;
      const leg=a.feet[s>0?1:0];
      if(brace)set3(wrist,s*.249,.036,-.056);
      else set3(wrist,s*(.113-.012*lift),leg.wristY+.122*lift,leg.wristZ+.078*lift);
      set3(palm,brace?1.413:-1.316,s*(brace?1.34:-1.34),0);
      side.grip=.04;
    }else if(ride){
      // Solve to the two moving grips in the fork frame. The wrists
      // are just above and behind the bar, while the fingers curl over.
      const pivot=a.electric?.424:.386,x=s*(a.electric?.216:.207);
      const z=(a.electric?.264:.454)-pivot-.0375,cs=cos(a.steer),sn=sin(a.steer);
      set3(wrist,x*cs+z*sn,(a.electric?.993:1.04)+.014,pivot+z*cs-x*sn);
      child.makeRotationY(a.steer).multiply(hand.makeRotationX(-1.214)).multiply(hand.makeRotationY(-s*1.36));
      euler.setFromRotationMatrix(child,'XYZ');
      set3(palm,euler.x,euler.y,euler.z);
      side.grip=.91;
    }else if(books){
      // Support the book at its lower outside edge with a neutral wrist.
      point(wrist,local,male?.239:.236,male?.135:.133,male?.157:.158);
      set3(palm,-1.025,.025,-.078);
      side.grip=.48;
    }else if(s===1&&a.umbrella){
      const fit=parasolGrip[cut]||(male?parasolGrip.chenzhou:parasolGrip.zhixia);
      point(wrist,local,fit[0],fit[1],fit[2]);
      set3(palm,fit[3],fit[4],fit[5]);
      side.grip=fit[6];
    }else if(s===1&&a.luggage){
      suitcaseGrip.applyMatrix4(child.copy(frame).invert());
      set3(wrist,suitcaseGrip.x-.016,suitcaseGrip.y+.033,suitcaseGrip.z+.016);
      set3(pole,.279,1.029,-.223);
      set3(palm,.451,0,.41);
      side.grip=.91;
    }else if(drink){
      const reach=male?.221:cut==='xiacheng'||cut==='taotao'?.219:.224;
      point(wrist,local,reach,.298+.011*cos(phase),male?.233:.231);
      point(pole,local,.244,.189,.035);
      set3(palm,-1.97,-.59,.104);
      side.grip=.51;
    }else if(free&&(a.style===4||s===-1&&(a.style===1||a.style===2))){
      const width=male?.188:cut==='yuning'?.198:.178;
      point(wrist,local,width*s,male?.111:.122,male?.123:.116);
      set3(palm,-.436,-s*.085,-s*.112);
      side.grip=.32;
    }else{
      // Opposite arm and foot lead. Shorten the backswing on the
      // satchel side and keep the runner's forearm bent, close to the ribs.
      const sling=s===1&&a.gear===3;
      let swing,flex,elbow,palmX;
      if(run){
        // The elbow leads the return. Bring the hand across the ribs
        // only on the forward stroke and keep it outside the jacket
        // on the backswing. The arc belongs to the upper arm, not the fist.
        const arc=.61*(1+.48*((bearing?.arc??1)-1));
        const reach=phase+.39+.23*(bearing?.sin||0);
        const beat=s*cos(reach),back=s*sin(reach);
        swing=.351+arc*beat+.034*beat*back;
        flex=1.725+.28*(bearing?.bend||0)-.153*back-.029*beat;
        elbow=s*(.21+.012*beat);
        const width=!male?.056:cut==='jiangxu'||cut==='chenzhou'?.068:0;
        palmX=s*(.178-.057*smooth((.475-swing)/.869)+width*smooth((swing-.16)/.73));
      }else if(sling){
        swing=-.042+.174*drive+.089*rest;flex=.455-.043*lag-.067*rest;
        elbow=.224;palmX=.243;
      }else{
        // The shoulder turns first, then the elbow leads the wrist. Keep
        // some flex as the hand passes the hip rather than locking it.
        // Use the same shoulder lead as the playable student, preserving
        // the distance-based heel cycle and the prop-side constraints.
        const reach=bearing?.arc??1;
        const load=a.umbrella||a.luggage||a.gear===2?.93:1;
        const bias=s*(bearing?.tilt||0);
        swing=.038+(.341+.011*(a.style%3))*load*reach*(1+.62*bias)*drive+rest*(.081-.014*s);
        flex=.277+.44*(bearing?.bend||0)-.032*drive-.117*lag-rest*(.086+.013*s)+.18*bias;
        if(model.key==='street-oat'){
          // The sweatshirt shares a rig with the hiking jacket. Its pocket
          // is in front, so let the upper arm fall alongside the ribs.
          elbow=s*(.205-.004*rest);
          palmX=s*(.214-.007*drive*drive+.002*lag-.021*rest);
        }else{
          // Clear the overshirt at the elbow and turn the fingertips
          // away from the forward fold of the flowered skirt.
          const skirt=cut==='yuning'||cut==='qinghe'||cut==='barista';
          elbow=s*(cut==='wenyu'?.228:male?.212:skirt?.215:.194);
          palmX=s*((male?.236:skirt?.237:.209)-.017*drive*drive+.005*lag-.008*rest);
          if(rest){
            // At rest the stride no longer pushes fabric outwards. Bring
            // the elbow back under the shoulder as the palm drops.
            elbow+=(s*(cut==='chenzhou'?.212:.19)-elbow)*rest;
            palmX+=(s*(cut==='chenzhou'?.228:.197)-palmX)*rest;
          }
        }
      }
      const fore=swing-flex;
      const upper=sqrt(.216**2-(elbow-dx)**2),lower=sqrt(.258**2-(palmX-elbow)**2);
      const y=.405-upper*cos(swing),z=-upper*sin(swing);
      point(pole,local,elbow,y,z);
      point(wrist,local,palmX,y-lower*cos(fore),z-lower*sin(fore));
      const roll=!run&&cut==='yuning'?.018:-.034;
      set3(palm,fore+a.slot.data.body[0],(-.096+.031*drive)*s,(roll+.018*lag)*s);
      side.grip=run?.62:.14-.031*lag;
      side.loose=run?.35:sling?.74:1;
    }
    if(a.wave&&s<0){
      // Travel out around the elbow, then open the palm. Sweep about
      // the forward axis, so a sideways hello doesn't twist the hand
      // through the cuff. The wrist changes direction after the arm.
      const w=a.wave,lift=sin(PI*w),beat=a.gesture,arc=bearing?.arc??1;
      const angle=.044-.327*arc*sin(beat),rise=.437+.015*cos(beat*.5);
      point(waveTarget,local,-.323-.209*sin(angle),rise+.224*cos(angle),.157+.019*cos(beat));
      wrist[0]+=(waveTarget[0]-wrist[0])*w-.062*lift;
      wrist[1]+=(waveTarget[1]-wrist[1])*w;
      wrist[2]+=(waveTarget[2]-wrist[2])*w+.194*lift;
      point(waveTarget,local,-.371,rise-.047,.092);
      pole[0]+=(waveTarget[0]-pole[0])*w-.083*lift;
      pole[1]+=(waveTarget[1]-pole[1])*w;
      pole[2]+=(waveTarget[2]-pole[2])*w;
      child.makeRotationFromEuler(euler.set(palm[0],palm[1],palm[2],'XYZ'));
      euler.setFromRotationMatrix(child,'ZXY');
      euler.x+=(-2.97+.045*cos(beat)-euler.x)*w;
      euler.y+=(1.452+.076*sin(beat)-euler.y)*w;
      euler.z+=(.061-.432*arc*sin(beat-.29)-euler.z)*w;
      euler.setFromRotationMatrix(child.makeRotationFromEuler(euler),'XYZ');
      set3(palm,euler.x,euler.y,euler.z);
      side.grip*=1-w;side.loose*=1-w;
    }
    campusJoint(shoulder,wrist,pole,.216,.258,side.elbow);
  }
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
    const {data,due}=a.slot,roll=.017*cos(phase*.63);
    data.pelvis=undefined;data.jog=data.plant=0;
    a.slot.aim=a.slot.turn=0;
    a.slot.contact=false;
    const local=upperFrame(data,0,hip,0,lean,twist,roll);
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
    const body=torso(a,frame,local,level,phase,clock);
    for(let s=-1;s<=1;s+=2){
      const side=s>0?data.left:data.right;
      const {ay,az}=a.feet[s>0?1:0];
      if(level===0)part(shade,frame,.093*s,ay-.089,az+.052,.19,1,.288,null);
      if(!due)continue;
      arms(a,frame,local,body,level,season,phase,s,side);
      set3(side.ankle,.093*s,ay,az);
      set3(side.foot,0,0,0);
      solveLeg(side,s,data.hip);
    }
    submit(a,frame);
  }

  // Plant the neutral sole in world space. The fitted rig rolls around
  // its actual heel and ball vertices; pinning the ankle instead would
  // make the sole slide as it pitches. Fade the correction on lift-off.
  function footprint(mark,slot,s,x,z,si,co,sz,yaw,delta,fx,fz,fan,t,advance,stride,loaded,braking,lead){
    const {time,dt}=slot.data;
    const fresh=!slot.contact||!dt||advance<0||advance>.28||abs(delta)>.82;
    if(fresh){
      mark.loaded=false;mark.dx=mark.dz=mark.twist=0;
    }
    const carry=fresh?0:smooth(1-(time-mark.at)/(braking?.112:.187));
    if(!loaded){mark.loaded=false;return carry}
    const heel=fz+mark.heel;
    if(!mark.loaded){
      // The contact can begin between two frames. Reconstruct the heel
      // strike rather than pinning a different patch at 24 and at 60 Hz.
      const back=!fresh&&!braking&&t<advance?t/advance:0;
      const u=back?sin(yaw-delta*back):si,v=back?cos(yaw-delta*back):co;
      // A pivot can touch down before the previous offset has decayed.
      // Start that footprint where the foot is, without a one-frame snap.
      const start=heel+(back?t*stride:0)+carry*mark.dz-s*lead*.108,across=fx+carry*mark.dx;
      mark.x=x+back*(slot.rootX-x)+sz*(v*across+u*start);
      mark.z=z+back*(slot.rootZ-z)+sz*(v*start-u*across);
      mark.yaw=yaw+fan-back*delta+carry*mark.twist+lead;
      mark.loaded=true;
    }
    const dx=(mark.x-x)/sz,dz=(mark.z-z)/sz;
    // A tight U-turn or an avoidance sidestep can travel farther than
    // one leg can safely follow. Keep a corridor between the ankles.
    const bend=mark.yaw-yaw-fan;
    let shift=co*dx-si*dz-fx,reach=si*dx+co*dz-heel;
    mark.twist=clamp(abs(bend)>PI?atan2(sin(bend),cos(bend)):bend,-.535,.535);
    if(abs(bend)>.535&&!braking){
      // At the inside of a very tight bend turn around the forefoot,
      // once there is no more ankle rotation to give.
      const pivot=.148*smooth((t-.21)/.181);
      shift+=pivot*(sin(fan+bend)-sin(fan+mark.twist));
      reach+=pivot*(cos(fan+bend)-cos(fan+mark.twist));
    }
    mark.dx=s*clamp(s*shift,-.039,.087);
    mark.dz=clamp(reach,-.046,.056);
    mark.at=time;
    return 1;
  }
  function avatar(a,x,y,z,yaw,slope,level,clock,speed,season,cast=0,si=sin(yaw),co=cos(yaw),travel=speed*clock,brake,lookAhead=0) {
    at=0;
    const ride=a.role===RIDE,run=a.role===RUN;
    const sz=ride?a.size:a.size*(1.67/1.6);
    const dist=travel/sz,length=ride?5.13:(run?1.89:1.116)*a.stride,step=dist/length+a.cycle;
    // A larger stride spends more of its cycle in swing, leaving the
    // loaded leg within reach. Keep the weight shift centred on stance.
    const base=ride?0:run?.336:.595,stance=base/a.stride;
    const phase=TAU*(step%1)+PI*(base-stance),bounce=cos(2*phase-(run?1.68:ride?.87:.928));
    // The route clock is shared through a turn, a replay and a view cut.
    // Keep the weight over the planted foot when the route clock stops.
    // Settle the arms and the free foot without moving the root again.
    const walk=a.role===WALK,stop=walk&&brake!==undefined?clock-brake:0;
    const release=stop>.36?smooth((stop-.36)/.4):0;
    const rest=stop>0?smooth(stop/.285)*(1-release):0;
    const bearing=a.slot.motion;
    const sway=ride?(a.electric?.003*sin(clock*1.4):.012*sin(phase)):run?.018*sin(phase+.47):
      (.0275+.011*(bearing?.bend||0))*sin(phase-.302)+.0011*sin(3*phase-.89);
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
    if(a.luggage)suitcase(ground,a,level,slope);
    if(level!==2)part(shade,ground,0,.024,0,ride?.73:.825,1,ride?2.27:.981,null,-slope);
    if(ride){
      if(riders.length)rideCycle(frame,a,phase,level,dist);
      else if(a.electric)scooter(frame,a,level,dist);
      else bicycle(frame,a,phase,level,dist);
    }
    const slot=a.slot,{data,due}=slot;
    // A distant rig between scheduled poses still travels with the road.
    // Only a carried prop or a contact shadow needs fresh local targets.
    if(!due&&level!==0&&!a.gear&&!a.umbrella&&(season!==3||run||ride||a.style!==1)){
      submit(a,frame);
      return;
    }
    const change=yaw-slot.heading,delta=abs(change)>PI?atan2(sin(change),cos(change)):change;
    if(due){
      const dt=data.dt;
      // Do not aim a turning step at the new lane until the pivot has
      // handed off to the walking cycle. A cut has no prior footstep.
      slot.cruise=brake!==undefined?0:dt?min(1,slot.cruise+dt/.24):1;
      slot.heading=yaw;
      if(dt&&level!==2&&!calm){
        const rate=delta/dt;
        slot.turn+=(clamp(rate*(ride?.46:run?.56:.297),-1,1)-slot.turn)*(1-Math.exp(-dt*10));
        slot.aim+=(lookAhead-slot.aim)*(1-Math.exp(-dt*15));
      }else{
        slot.aim=calm?0:lookAhead;slot.turn=0;
      }
    }
    const {turn,aim}=slot;
    // The left heel strikes at phase zero. Shift weight onto that leg
    // and let the trunk rise over the middle of stance, at .298 cycles.
    const stride=ride?0:cos(phase+(run?.48:.416));
    data.pelvis=ride?undefined:(run?.0094:.0067-.0027*rest)*stride;
    data.jog=run?1:0;
    data.slope=slope;data.grade=grade;data.cs=cs;
    const hipZ=ride?(a.electric?-.28:-.182):walk?.008:0;
    const hipY=ride?(a.electric?.81:.927+.006*bounce):run?.794+laneTop/sz-.027*bounce:.813-.016*bounce;
    data.plant=stop>0?1-release:0;
    const close=!ride&&due&&level===0;
    // Point the arriving sole through the bend, with a longer outside
    // step. This leaves room for the shin to pass over the fixed foot.
    const landing=close&&walk?clamp(.48*aim+.43*turn,-.359,.359)*smooth(slot.cruise):0;
    if(!stop||!slot.contact)slot.pivot=step%1>(stance-.5)*.5&&step%1<(stance+.5)*.5?-1:1;
    // Both gaits transfer a knee pole and a footprint. A second hard
    // reach limit on the generic legs would drop the runner's chest
    // at toe-off, then jerk it back up during the flight phase.
    if(due||level===0)for(let s=-1;s<=1;s+=2){
      let ay,az,toe;
      const t=(step+(s<0?.5:0))%1;
      const side=s>0?data.left:data.right;
      let footX=s*(a.electric?.106:ride?.126:run?.073:.082+.012*rest);
      let fan=ride?0:run?s*.028:s*(.041+.006*(a.style%3)+.068*rest);
      if(ride){
        toe=a.electric?0:.065+.117*s*sin(phase);
        az=a.electric?.07:-.03+.16*s*sin(phase)-.055*cos(toe)+.105*sin(toe);
        ay=a.electric?.398:.312+.16*s*cos(phase)+.105*cos(toe)+.055*sin(toe);
      }else{
        const f=t/stance,u=clamp((t-stance)/(1-stance));
        // The Hermite swing matches road speed at both ends. The loaded
        // segment remains exactly linear in travelled metres.
        az=(run?.223:.292)+length*(t<stance?-t:stance*(smooth(u)-1)-(1-stance)*u*(1-u)*(1-2*u));
        let lift;
        if(run){
          const arc=4*u*(1-u);
          // Delay the leading ankle until the knee has begun to open.
          // The short initial pulse clears the rear leg during flight.
          az-=.246*arc*arc*u**4;
          lift=arc*arc*(.241-.048*u+.4*(1-u)**8);
          toe=t<stance?-.094*(1-smooth(f/.283))+.782*smooth((f-.46)/.54):
            .782+.468*smooth(u/.227)-1.344*smooth((u-.227)/.685);
        }else{
          const swing=sin(PI*u);
          // Squaring the lift gives zero vertical speed at toe-off and landing.
          lift=.057*swing*swing*(1.34-.68*u)/(.25+.75*swing);
          toe=t<stance?-.156*(1-smooth(f*5))+.432*smooth((f-.744)/.256):.432-.588*smooth(u)+.095*sin(TAU*u)*swing;
          if(rest){
            // Bring the free shoe in first. Leave the weight-bearing
            // leg close to its contact point, including double support.
            const settle=.21,delay=.128;
            const support=smooth(t/(stance-.5))*smooth((stance-t)/(stance-.5));
            const down=smooth((stop-delay*support)/settle)*(1-release);
            const stoppedZ=.68*support*az+(1-support)*(.064*s*stride+.029);
            az+=(stoppedZ-az)*down;
            toe*=1-down;
            lift=lift*(1-down)+.076*down*(1-down)*max(0,1-2*support);
            // Once the other foot has landed the old support can take
            // a short pivot step. Never lift both feet on the same frame.
            const transfer=2*support-1,start=settle+delay*(1-support);
            if(transfer>0&&stop>start&&stop<start+delay*transfer){
              const u=(stop-start)/(delay*transfer);
              lift+=.019*transfer*sin(PI*u)**2;
            }
            // On a tight return, pick the free foot up a second time.
            // The opposite leg is still supporting the paused stride.
            if(s===slot.pivot&&stop>.36&&stop<.524&&abs(turn)>.14){
              const u=(stop-.36)/.164;
              lift+=.031*sin(PI*u)**2*smooth((abs(turn)-.14)/.53)*smooth((t-stance+.02)/.056);
            }
          }
        }
        if(close){
          const mark=side.print;
          if(landing&&t>stance){
            const lead=landing*smooth((t-stance-.029)/(.942-stance));
            az-=s*lead*.108;
            fan+=lead;
          }
          const loaded=lift<.0001&&(!!stop||t<stance);
          let weight=footprint(mark,slot,s,x,z,si,co,sz,yaw,delta,footX,az,fan,t,
            step-slot.lastStep,length,loaded,!!stop,landing);
          if(stop)weight*=smooth(abs(turn)*2.2)*smooth((.71-stop)/.297);
          if(brake!==undefined){
            // When friends pivot about their common path the outside
            // shoulder can travel almost a metre per second even at a
            // complete stop. Swivel about a bent knee, never stretch
            // that leg to chase the old print and pull both hips down.
            const px=sway+s*.087,pz=hipZ+s*data.pelvis;
            const u=footX-px,v=az-pz,r=(u*u+v*v)*(1-.27*rest);
            const du=weight*mark.dx,dv=weight*mark.dz;
            const d=(u+du)**2+(v+dv)**2;
            const k=d>r?sqrt(r/d):1;
            footX=px+(u+du)*k;az=pz+(v+dv)*k;
          }else{
            footX+=weight*mark.dx;
            az+=weight*mark.dz;
          }
          fan+=weight*mark.twist;
        }
        // Support the two bevel rings of the rounded shoe on the slope.
        // The first edge touches when flat, the outer edge at toe-off.
        const ct=cos(toe),st=sin(toe),reach=max(.091*ct+.055*st+.0942*abs(st),.08708*ct+.055*st+.11772*abs(st));
        // Keep the tread close to the street even when the far mesh
        // removes a few millimetres from the contact edge.
        const clearance=walk?.0015:.003;
        ay=reach/cs+lift+az*grade+(clearance-.012)/sz;
        let rise=0;
        if(level===0&&lift<.16&&typeof floorAt==='function'){
          rise=plantShoe(ground,footX,ay,az,toe,lift,fan,grade,cs,clearance)*smooth((.16-lift)/.071);
          ay+=rise;
        }
        if(run){rise+=laneTop/sz;ay+=laneTop/sz}
        if(level===0&&lift<.068)part(shade,ground,footX,(az+.056)*grade+rise,az+.056,.286,1,.406,null,-slope,fan);
      }
      set3(side.ankle,footX,ay,az);
      set3(side.foot,toe,fan,0);
    }
    slot.contact=close&&stop<.642;
    if(close){
      slot.rootX=x;slot.rootZ=z;slot.lastStep=step;
    }
    const lead=(bearing?.lean||0)*(1-.73*rest);
    const breathIn=calm?0:.007*sin(clock*(1.37+.43*a.identity)+a.phase);
    const angle=ride?(a.electric?.295:.57+.012*bounce)+.306*abs(a.steer):
      lead+breathIn+(run?.156+.018*bounce:.036+.007*cos(2*phase+.48)-rest*.009);
    const twist=ride?.34*a.steer:(bearing?.roll??1)*(run?.143*cos(phase+.66):(.069-.043*rest)*cos(phase+.565))
      +.093*aim+.072*turn+.136*a.look;
    // A small counter-lean keeps the skull inside the pelvis' lateral
    // arc. The shoulders crest first, as the other foot leaves the road.
    const roll=walk?.025*sin(phase+.023)*(1-.68*rest)-.045*turn*(1-.64*rest):
      .925*sway-(run?.106*turn:0);
    const local=upperFrame(data,sway,hipY,hipZ,angle,twist,roll);
    const body=torso(a,frame,local,level,phase,clock);
    if(shadow){
      castSun(shadow,run);
      penumbra(shadow,body,0,.024,0,0,.424,0,.493,.89*cast);
      penumbra(shadow,body,0,.577,.016,0,.747,.022,.28,.878*cast);
      if(a.umbrella)penumbra(shadow,body,.25,1.213,.158,.25,1.213,.158,1.321*(.18+.82*a.spread),.831*cast);
    }
    // Sample the walking arm cycle once. Both sides use it, a half
    // stride apart. A fixed hand can still take its own prop target.
    // As the weight settles over the support shoe the arms finish their
    // swing. On departure the shoulders start to turn before the wrist.
    // Time is absolute so a change of LOD does not replay the transition.
    const delay=.052+.086*(bearing?.sin||0);
    const armRest=stop>0?ease((stop-delay)/.285)*(1-ease((stop-.36-delay)/(.4-delay))):0;
    const armCos=walk&&due?cos(phase+.22)*(1-armRest):0,armSin=walk&&due?sin(phase+.22)*(1-armRest):0;
    // Keep the shoulder ahead of the elbow even on the shortest stride.
    const offset=.26*(bearing?.sin||0);
    const drive=armCos*(1+.131*armSin*armSin)-armSin*offset,lag=armSin+armCos*offset;
    for(let s=-1;s<=1;s+=2){
      const side=s>0?data.left:data.right;
      arms(a,frame,local,body,level,season,phase,s,side,armRest,s*drive,s*lag);
      if(due)solveLeg(side,s,data.hip,data.pelvis);
      if(shadow){
        const {shoulder,wrist,ankle}=side;
        penumbra(shadow,frame,shoulder[0],shoulder[1],shoulder[2],wrist[0],wrist[1],wrist[2],.192,.68*cast);
        penumbra(shadow,frame,ankle[0],hipY,hipZ,ankle[0],ankle[1]-.055,ankle[2]+.052,.238,.803*cast);
        if(ride){
          const axle=s*(a.electric?.514:.555);
          penumbra(shadow,frame,0,.018,axle,0,.636,axle,.311,.669*cast);
        }
      }
    }
    submit(a,frame);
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
    f.x=x;f.y=y;f.z=z;f.d2=d2;f.along=d;
    f.yaw=path[k+4];
    return f;
  }
  // Follow a short chord of the actual lane before the root reaches the
  // corner. Include steering away from a blocked path, but never feed
  // the look direction back into traffic, collisions or path progress.
  function bendAhead(f){
    if(calm||f.d2>23**2)return 0;
    const {c,g}=f,span=c.d.length-1,sign=g.reverse?-1:1;
    let i=g.segment,at=f.along,x=0,z=0,remaining=c.pace*(c.role===RUN?.48:.71);
    for(let n=0;n<7&&remaining>0;n++){
      const edge=g.reverse?c.d[i]:c.d[i+1];
      const step=min(remaining,abs(edge-at));
      x+=step*c.segments[5*i+2];z+=step*c.segments[5*i+3];
      remaining-=step;
      if(!remaining)break;
      i=(i+sign+span)%span;at=c.d[i+(g.reverse?1:0)];
    }
    if(x*x+z*z<.0001)return 0;
    return clamp(atan2(sign*(f.cs*x-f.sn*z),sign*(f.sn*x+f.cs*z)),-1,1);
  }
  // A steering probe can ask about the same 49 players several times.
  // Register each footprint in the cells it can reach. Each side spans
  // at most two cells. Distant hash collisions only add exact checks.
  function neighbours(width,radius){
    const head=new Uint32Array(256),next=[0],items=[null],scale=1/width;
    let count=0;
    function clear(){
      if(!count)return;
      head.fill(0);items.fill(null,1,count+1);count=0;
    }
    function append(x,z,p){
      const i=(x&15)+((z&15)<<4),k=++count;
      next[k]=head[i];head[i]=k;items[k]=p;
    }
    function add(p){
      const l=Math.floor((p.x-radius)*scale),r=Math.floor((p.x+radius)*scale);
      const t=Math.floor((p.z-radius)*scale),b=Math.floor((p.z+radius)*scale);
      append(l,t,p);
      if(l!==r)append(r,t,p);
      if(t!==b){
        append(l,b,p);
        if(l!==r)append(r,b,p);
      }
    }
    function at(x,z){
      if(!count)return 0;
      return head[(Math.floor(x*scale)&15)+((Math.floor(z*scale)&15)<<4)];
    }
    return {clear,add,at,next,items};
  }
  // Include the 4.4 m shoulder check and the 11 m vehicle broad phase.
  const company=neighbours(12,4.5),traffic=neighbours(25,11.1);
  let remote=false;
  function trafficBounds(){
    company.clear();traffic.clear();remote=false;
    // Head insertion in reverse preserves the roster order on equal distances.
    const peers=B.traffic?.players,cars=B.traffic?.nearby;
    if(peers)for(let i=peers.length-1;i>=0;i--)if(peers[i]!==foot.person){
      company.add(peers[i]);remote=true;
    }
    if(foot.person)company.add(foot.person);
    if(cars)for(let i=cars.length-1;i>=0;i--)traffic.add(cars[i]);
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
    if(!remote)return false;
    for(let i=company.at(x,z);i;i=company.next[i]){
      const p=company.items[i];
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
    let i=traffic.at(x,z);
    if(!i)return false;
    const rider=a.role===RIDE;
    const half=rider?1.014:pair?.573:a.umbrella?.639:a.luggage?.61:.366;
    const width=rider?.36:pair?.729:a.umbrella?.64:a.luggage?.55:.342;
    for(;i;i=traffic.next[i]){
      const c=traffic.items[i];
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
    // Use each companion's step height and avatar()'s scale. The 1.74 m
    // bound leaves 3 cm above the tallest unscaled pose, including hair
    // and raised hands. The pose origin sits 12 mm above the surface.
    const feet=a.pair?streetHeight(c,x,z):y;
    return low>feet+.012+1.74*a.size*(1.67/1.6);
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
    if(c.role===WALK)for(let i=company.at(f.x,f.z);i;i=company.next[i]){
      const p=company.items[i];
      if(p!==foot.person&&(p.action==='bike'||p.action==='sit'||p.flying))continue;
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
  let calm=false;
  let posing=false;
  B.tick((elapsed,dt,ctx)=>{
    streetFrame++;
    outfitClock=ctx.climate?.autoSeason&&ctx.climate.clock==='auto'?ctx.climate.clockRevision:-1;
    root.visible=!ctx.indoor;
    if(B.traffic)B.traffic.walkers.length=0;
    if(!root.visible){
      releaseActors(true);
      company.clear();traffic.clear();
      foot.person=null;
      return;
    }
    const hadSun=!!sun;
    if(hadSun)sunlight.array.fill(0);
    sun=(typeof uniforms!=='undefined'&&uniforms.uSun&&ctx.night<.15&&
         (typeof quality==='undefined'||quality!==0)&&visualOptions.shadows)?uniforms.uSun.value:null;
    for(const pool of kit)pool.count=0;
    candidates.length=0;
    const carScene=typeof ride!=='undefined'&&ride?.root.visible;
    arriving=carScene||typeof activeScene!=='undefined'&&activeScene==='ride';
    const mobile=typeof visualOptions!=='undefined'&&visualOptions?.handheld;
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
      const groupsOnPath=arriving?c.group:mobile?c.mobile:c.ambient;
      for(const g of groupsOnPath){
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
    calm=typeof reduceMotion==='function'&&reduceMotion();
    const photo=arriving||posing;
    phone=!photo&&typeof visualOptions!=='undefined'?visualOptions?.phoneBudget||0:0;
    const low=!photo&&(phone===2||typeof quality==='number'&&quality===0);
    const save=low&&typeof visualOptions!=='undefined'&&visualOptions?.conserve;
    const close=min(23,(save?11.8:low?15.5:phone?19:23)*zoom);
    const middle=min(56,(save?29:low?39:phone?47:56)*zoom);
    const regularView=inView&&!photo;
    serial++;portraits=nearbyActors=midActors=0;
    lowDetail=low;saving=save;
    let total=0,high=0,medium=0,nearest=Infinity;
    for(const f of candidates){
      if(total>=98)break;
      const co=f.cs,si=f.sn,aim=bendAhead(f);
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
        const y=a.pair?streetHeight(f.c,x,z):f.y;
        const fitAxles=a.role===RIDE&&typeof floorAt==='function';
        // Blend the ramp out beyond the last street detail boundary,
        // rather than flattening a planted foot at the cut.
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
        a.look=a.wave=a.nod=0;
        if(level===0&&a.role===WALK&&f.d2<11**2){
          const turn=atan2(ctx.x-x,ctx.z-z)-f.yaw;
          const range=sqrt(f.d2),sight=smooth((cos(turn)+.12)/.58);
          const glance=smooth((9.15-range)/1.96)*sight;
          // One brief greeting per encounter, not a salute held for
          // the whole time a player walks alongside a friend.
          if(glance>0&&!calm){
            if(a.notice===undefined||elapsed<a.lastGesture||elapsed-a.lastGesture>.45)
              a.notice=elapsed-max(0,(9.15-range)/f.c.pace);
            const age=elapsed-a.notice-(a.cycle*.32+.13)-(j&&f.g.agent.style%3===0?.78:0);
            const interest=glance*glanceAt(age,3.32);
            a.look=interest*clamp(atan2(sin(turn),cos(turn)),-.528,.528);
            a.nod=.065*interest*smooth(1-abs(age-.82)/.31);
            if(a.style%3===0){
              a.wave=glance*ease((age-.39)/.59)*ease((2.96-age)/.7);
              a.gesture=(age-.96)*(7.6+.84*a.cycle)+a.phase;
            }
          }
        }else a.notice=undefined;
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
        if(prepareActor(a,ctx,x,y+.87,z,elapsed,zoom))
          avatar(a,x,y,z,f.yaw,slope,level,elapsed,f.speed,streetSeason(a,ctx.season),cast,si,co,f.travel,f.g.brake,aim);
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
      nearest=min(nearest,d2);
      smallParts(regularView&&d2>20**2*zoom*zoom);
      detailDepth=d2/(zoom*zoom);
      if(prepareActor(a,ctx,x,y+.43,z,elapsed,zoom))watchLake(a,near?0:1,elapsed,streetSeason(a,ctx.season));
      total++;if(near)high++;else medium++;
    }
    releaseActors(false);
    smallParts(false);
    trimCrowd(nearest,zoom,inView);
    shadeMaterial.opacity=.38-.078*ctx.night;
    if(sun)upload(sunlight,shade.count);
    else if(hadSun)upload(sunlight,sunlight.count);
    for(const m of kit){
      m.visible=!!m.count;
      upload(m.instanceMatrix,m.count);
      if(m.motion)upload(m.motion,m.count);
      flush(m.instanceColor);
    }
  }
}
