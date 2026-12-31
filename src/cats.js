// Campus cats. Offline, soft sculpted coats, skinned eyes / paws / tails.
// Coordinates returned by loc() are on the ground, with the portrait axis along +Z.
function buildCats(B,spots){
  const T=THREE,PI=Math.PI,TAU=2*PI,{sin,cos,sqrt,abs,min,max,exp,atan2}=Math;
  const clamp=(x,a=0,b=1)=>max(a,min(b,x));
  const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
  const wrap=t=>atan2(sin(t),cos(t));
  const damp=(x,y,r)=>x+(y-x)*r;
  const offset=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const blend=(a,b,u)=>[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u];
  const mul=(c,s)=>[c[0]*s,c[1]*s,c[2]*s];
  const rgb=x=>new T.Color(x).toArray();
  const furMaterial=new T.MeshLambertMaterial({vertexColors:true});
  const white=rgb(0xfff8eb),ink=rgb(0x2a2029),black=rgb(0x161526),
        pink=rgb(0xed8883),shyPink=rgb(0xbd6563),whisker=rgb(0xfff0da),glint=rgb(0xffffff);
  const coats=[
    [0xf2a35b,0xb95926,0xffefd4,0x80a858,0xc66e34],
    [0xfff5e7,0x302e35,0xfff5e7,0xd8a149,0xe68f34],
    [0x3d3b49,0x292936,0xfff4e6,0xb5b85a,0xfff4e6],
    [0xa58a6e,0x503c33,0xf8dfbf,0x7daa62,0xb99667],
    [0x403b49,0x272633,0x5e555d,0xeaaa42,0x47434e],
    [0xf9f4ea,0xddd3d0,0xfffcf6,0x5aabd7,0xf7efde],
    [0x443337,0x291f24,0xe6a85f,0xd9ac55,0xd48638],
    [0xecdac7,0x654f51,0xffefdf,0x579ec8,0x937871]
  ].map(row=>row.map(rgb));
  const catGroup=new T.Group();catGroup.name='凌水小猫';B.add(catGroup);
  // Residents keep their models after the player walks away. Only the
  // current frame's visible cats need a traversal of the joint hierarchy.
  catGroup.matrixAutoUpdate=false;
  const propagate=catGroup.updateMatrixWorld;
  let poseFrame=0;
  function updateResident(force){
    if(!force&&(!this.visible||this.lastPose===poseFrame&&!this.matrixWorldNeedsUpdate))return;
    propagate.call(this,force);
    this.lastPose=poseFrame;
    this.skin.dirty=true;
  }

  // Bone origins in a neutral standing pose. The spine and tail are blended,
  // the paws are placed independently so the folded and walking poses share one mesh.
  const bones=[],parents=[],bind=[];
  function joint(name,origin,parent=-1){
    const id=bones.length;bones.push(name);bind.push(origin);parents.push(parent);return id;
  }
  const hip=joint('rump',[0,.184,-.111]),chest=joint('shoulders',[0,.222,.102]);
  const head=joint('face',[0,.33,.172]);
  const ears=[],eyes=[],lids=[],legs=[],tail=[];
  for(const s of [-1,1]){
    ears.push(joint('ear'+s,[s*.072,.377,.177],head));
    eyes.push(joint('eye'+s,[s*.049,.333,.263],head));
    lids.push(joint('blink'+s,[s*.049,.333,.263],head));
    for(const f of [1,-1]){
      const x=s*(f===1?.057:.071),z=f>0?.105:-.131;
      legs.push([joint('upper'+s+f,[x,f===1?.206:.173,z]),joint('calf'+s+f,[x,.108,z]),
        joint('paw'+s+f,[x,.026,z+.043]),s,f]);
    }
  }
  const tongue=joint('tongue',[0,.281,.272],head);
  const jaw=joint('call',[0,.286,.279],head);
  const N=10;
  for(let i=0;i<=N;i++)tail.push(joint('tail'+i,[0,.198,-.197-.035*i]));
  // Carry the local sun, lamp pools and shade through to the coat. Reuse
  // the campus grain map, sampling in the unposed mesh so that markings
  // stay put on a waving paw or a turning head.
  if(typeof campusClothingLight==='function'){
    campusClothingLight(furMaterial);
    const light=furMaterial.onBeforeCompile;
    furMaterial.customProgramCacheKey=()=>'dut-cats-4';
    furMaterial.onBeforeCompile=(shader,renderer)=>{
      light(shader,renderer);
      campusJoints.shader(shader);
      // Each vertex has at most two influences. Use the same transform
      // for the normal and position, skipping unused bone texture reads.
      shader.vertexShader=shader.vertexShader.replace('#include <skinbase_vertex>',`
        mat4 pose=getBoneMatrix(skinIndex.x);
        if(skinWeight.y>0.)pose=pose*skinWeight.x+getBoneMatrix(skinIndex.y)*skinWeight.y;
        mat4 skinMatrix=bindMatrixInverse*pose*bindMatrix;
      `).replace('#include <skinnormal_vertex>',`
        objectNormal=mat3(skinMatrix)*objectNormal;
      `).replace('#include <skinning_vertex>',`
        transformed=(skinMatrix*vec4(transformed,1.)).xyz;
      `);
      const vary='varying vec4 coatUV; varying vec2 coatMix;\n';
      shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec3 p=position;
        float bone=skinIndex.x;
        // Blend two projections at the change of hair direction. Comb
        // the crown upwards, the cheeks out and the flanks tailwards.
        coatMix=vec2(smoothstep(.24,.86,abs(normal.x)),1.);
        coatUV=vec4(p.xy,p.zy);
        if(bone==${head}.){
          p-=vec3(0.,.33,.172);
          coatUV=vec4(p.x*(1.-2.81*p.y),p.y*(1.-2.7*p.z),
                      p.y+1.91*p.x*p.x+.32*p.z,abs(p.x)-.88*p.z);
          coatMix.x=smoothstep(.017,.072,abs(p.x)-.28*p.y);
          coatMix.y=1.-smoothstep(.099,.106,p.z);
        }else if(bone==${eyes[0]}.||bone==${eyes[1]}.){
          coatMix.y=-1.;
          // The vertical scale of the eye joint carries the open fraction.
          // Divide out the resident's size. Stop the iris at two curved
          // lids instead of squashing the pupil and its reflections.
          float aperture=sqrt(dot(pose[1].xyz,pose[1].xyz)/dot(pose[0].xyz,pose[0].xyz));
          if(aperture<.999){
            float x=(abs(p.x)-.049)/.0235;
            float y=p.y-.333;
            float arch=.00875+x*(.0012-.00964*x);
            float hinge=smoothstep(.147,.331,aperture);
            float center=arch*(1.-aperture)*(1.-.37*aperture)+.00072*x*aperture;
            center=mix(arch,center,hinge);
            float span=hinge*aperture*.027*sqrt(max(0.,1.-(.737-.134*aperture)*x*x));
            float v=center+clamp(y-center,-span,span);
            // Follow the same paraboloid as lens() below. Tuck points
            // beyond the rim into the cheek as the closed lid takes over.
            float d=abs(y-v);
            transformed.y=.333+v/aperture;
            transformed.z-=(v-y)*(.063+.02538*x+15.237*(v+y));
            transformed.z-=.47*d+.00168*(1.-aperture)+.003*(1.-smoothstep(.19,.265,aperture));
            vColor.rgb=mix(vec3(.021,.014,.022),vColor.rgb,
              smoothstep(.187,.42,aperture)*smoothstep(-.0011,.0034,span-abs(y-center)));
          }
        }else if(bone==${lids[0]}.||bone==${lids[1]}.||bone==${tongue}.||bone==${jaw}.){
          coatMix.y=0.;
        }else if(bone==${hip}.||bone>=${tail[0]}.){
          coatUV=vec4(p.x*(.79+1.01*p.y),p.z-.71*p.y,p.y-.36*p.z,p.z-.3*p.x);
          coatMix.x=smoothstep(.3,.92,abs(normal.x));
        }
        coatUV*=vec4(1.46,.413,1.46,.413);
      `);
      shader.fragmentShader=vary+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float ds2=dot(vViewPosition,vViewPosition);
        float portrait=1.-smoothstep(1.4,13.,ds2);
        // Soft reflected light under the chin after dusk.
        if(uNight>.01&&ds2<36.&&uReflection<.5){
          float pool=(1.-smoothstep(5.,36.,ds2))*uNight*(uSeason>2.5?.42+.58*uSeasonTurn:1.);
          float up=clamp(dot(normal,viewMatrix[1].xyz),-1.,1.);
          // The warm bounce follows the coat colour, preserving dark
          // markings. On snow the existing blue fill does most of the work.
          outgoingLight+=diffuseColor.rgb*vec3(.146,.107,.071)*pool*(.91-.09*up);
        }
        if(portrait>0.&&uReflection<.5){
          vec3 viewRay=normalize(vViewPosition);
          float rim=1.-clamp(dot(normal,viewRay),0.,1.);
          if(coatMix.y<-.5){
            // A moving soft reflection on the cornea. The small fixed
            // highlights and the dark ring still read at viewing distance.
            vec3 r=reflect(-viewRay,normal);
            float window=smoothstep(.03,.61,r.y+.19*r.x*r.x)*(1.-smoothstep(.52,1.,r.y));
            outgoingLight+=vec3(.038,.052,.073)*portrait*(.64*window+.24*rim*rim)*(1.-.19*uNight);
            // Only the colourless highlights catch the windows at night.
            float catchlight=smoothstep(.91,1.49,min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)));
            outgoingLight+=vec3(.38,.336,.29)*catchlight*portrait*uNight;
          }else if(coatMix.y>0.){
            vec2 a=texture2D(uGrain,coatUV.xy).rg;
            vec2 b=texture2D(uGrain,coatUV.zw).rg;
            vec2 tips=mix(a,b,coatMix.x)-.5;
            float down=portrait*coatMix.y;
            float glancing=rim*rim*(1.-.35*uNight);
            outgoingLight*=1.+down*(.318*tips.x+.086*tips.y);
            outgoingLight+=down*glancing*(.015+.022*tips.y)*vec3(1.,.92,.86);
          }
        }
        #include <opaque_fragment>
      `);
    };
  }
  // All coats share one skinned program. Keep the actual cat geometry lazy.
  if(spots.length&&typeof firstFrame!=='undefined')
    firstFrame.anticipate?.(new T.SkinnedMesh(new T.BufferGeometry(),furMaterial));
  // All coats use the same joints and vertex ordering per distance.
  // Only the long-haired coat needs its own position and normal buffers.
  const templates=new Map(),topology=[],outlines=[];

  function template(kind,close){
    const level=Number(close),key=kind*2+level;
    if(templates.has(key))return templates.get(key);
    const [base,shade,bib,iris,red]=coats[kind],long=kind===7;
    const shape=level+(long?2:0),body=outlines[shape],shared=topology[level];
    const pos=[],norm=[],idx=[],cols=[],skin=[],weights=[];
    // Only 34 joints and two influences per point. Pair the quantized
    // weights so they still sum to exactly one after normalization.
    function vertex(k,x,y,z,nx,ny,nz,col,f=0,k2=0){
      if(!body){
        const p=bind[k],d=1/(sqrt(nx*nx+ny*ny+nz*nz)||1);
        pos.push(x+p[0],y+p[1],z+p[2]);norm.push(nx*d,ny*d,nz*d);
      }
      cols.push(col[0],col[1],col[2]);
      if(shared)return;
      skin.push(k,k2,0,0);
      const w=Math.round(f*65535);weights.push(65535-w,w,0,0);
    }
    function row(first,n){
      for(let i=0;i<n;i++){
        const a=first+i,b=first+(i+1)%n;
        idx.push(a,b,a+n,b,b+n,a+n);
      }
    }
    // A single vertex at each pole keeps soft surfaces closed without a
    // star of degenerate triangles. Angle increases from +Z towards +X.
    function loft(n,m,emit,bottom=true,top=true){
      for(let j=0;j<=m;j++){
        const pole=(!j&&bottom)||(j===m&&top),first=cols.length/3;
        for(let i=0;i<(pole?1:n);i++)emit(j/m,TAU*i/n,j);
        if(shared||!j)continue;
        if(j===1&&bottom){
          for(let i=0;i<n;i++)idx.push(first-1,first+(i+1)%n,first+i);
        }else if(pole){
          for(let i=0;i<n;i++)idx.push(first-n+i,first-n+(i+1)%n,first);
        }else row(first-n,n);
      }
    }
    function ell(k,x,y,z,rx,ry,rz,col,n=12,m=8,shape='',tilt=0){
      if(!close){n=max(5,Math.round(n*.49));m=max(4,Math.round(m*.52))}
      const turn=sin(tilt),upright=cos(tilt),isFn=typeof col==='function';
      loft(n,m,(t,a)=>{
        const lat=(t-.5)*PI,cy=sin(lat),ring=cos(lat),xx=sin(a)*ring,zz=cos(a)*ring;
        const dw=shape==='nose'?.423:0,w=1+dw*cy;
        const dx=rx*xx*w,dy=ry*cy,ax=xx/(rx*w),ay=(cy-xx*xx*dw/w)/ry;
        vertex(k,x+dx*upright-dy*turn,y+dy*upright+dx*turn,z+rz*zz,
          ax*upright-ay*turn,ay*upright+ax*turn,zz/rz,isFn?col(xx,cy,zz):col);
      });
    }
    // Tapered, curved lines for eyelids, mouth and whiskers.
    function stroke(k,p,q,r,radius,c,tip=.54,segments=7) {
      const sides=4;
      for(let j=0;j<=segments;j++){
        const first=cols.length/3,t=j/segments,inv=1-t;
        const x=p[0]*inv*inv+2*q[0]*inv*t+r[0]*t*t,y=p[1]*inv*inv+2*q[1]*inv*t+r[1]*t*t,z=p[2]*inv*inv+2*q[2]*inv*t+r[2]*t*t;
        const vx=(q[0]-p[0])*inv+(r[0]-q[0])*t,vy=(q[1]-p[1])*inv+(r[1]-q[1])*t;
        const w=radius*(1+(tip-1)*t),a=atan2(vy,vx);
        for(let i=0;i<sides;i++){
          const b=i*TAU/sides,nx=-sin(a)*cos(b),ny=cos(a)*cos(b),nz=sin(b);
          vertex(k,x+nx*w,y+ny*w,z+nz*w,nx,ny,nz,c);
        }
        if(!shared&&j)row(first-sides,sides);
      }
    }
    function spot(x,y,z){
      return sin(5.36*x+1.8*y-1.2*z)+.8*cos(5.4*z+3.1*x-2.4*y)+.2*sin(10*x+9*y+2*z);
    }
    // Pigment fades continuously across each boundary. The same coat-space
    // field is sampled on both levels of detail, independent of pose.
    const fade=(d,w)=>ease(.5+d/w);
    const bibCol=kind===6?blend(base,red,.54):bib;
    const peach=rgb(0xf8a17f);
    function bodyColor(x,y,z) {
      const island=spot(x,y,z);
      if(kind===4||kind===5)return blend(base,bib,.72*fade(-.26-y+.11*island,.73));
      if(kind===6){
        const speck=spot(x*1.38,y*1.15,z*1.61);
        return blend(blend(shade,base,fade(island,.92)),blend(red,bib,fade(speck-1.04,1.07)),
          fade(speck+island*.39-.57,1.08));
      }
      let c;
      if(kind===1)c=blend(blend(base,red,fade(-island-.42,.72)),shade,fade(island-.58,.88));
      else if(kind===2)c=blend(bib,base,fade(island+.59,.91));
      else if(long)c=blend(base,red,clamp(.113*(island+.29)+y*.19));
      else{
        // Curved mackerel stripes taper towards the belly and join a
        // darker dorsal stripe. Follow the skin as the cat turns.
        const stripe=cos(z*18.4+x*1.04+2.81*y*y+island*.64+.54*sin(5*y+3*z));
        const ridge=fade(y-.54,.21)*fade(.137-abs(x),.16);
        const tabby=fade(stripe-.39+.21*y,1.16)*fade(y+.27+.145*island,.53);
        c=blend(base,shade,max(.89*tabby,.65*ridge));
      }
      const chin=z-.55-.23*y-.82*x*x;
      const bibMask=max(fade(-.493+.092*cos(z*3)-y,.255),fade(chin+.037*sin(24*x+z),.25));
      return blend(c,bib,bibMask);
    }
    function faceColor(x,y,z) {
      const island=spot(x,y,z),u=abs(x),front=fade(z-.21,.42);
      const chin=fade(-.502+.25*z-y+.038*island+.054*fade(.6-u,.44),.217);
      let c;
      if(kind===4)c=blend(base,shade,clamp((.3-y)*.57));
      else if(kind===5)c=blend(base,shade,clamp(-y*.74));
      else if(kind===6)c=blend(blend(base,bib,fade(-.69-y,.19)),red,
        fade(spot(1.44*x,1.33*y,1.29*z)+x*.55-.209,.82));
      else if(long){
        // The points meet across the nose and trail up to both ears.
        // Restrict them to the front of the head, leaving a creamy nape.
        const d=.98*x*x+1.14*(y+.185-.26*u)**2;
        c=blend(base,shade,front*(1-ease((d-.097)*1.69+.043*island)));
      }else{
        if(kind===1)c=blend(red,shade,fade(x-.074-.066*island,.16));
        else if(kind===2)c=blend(base,bib,fade(-.26+.12*island-y,.17));
        else{
          // Paired tabby strokes fork around the brow, then curve down
          // along the cheek. Leave the bridge and eye sockets clear.
          const brow=fade(y-.257-.211*ease((u-.147)*4.7),.196);
          const stripe=cos(21.42*u+1.67*y+1.26*sin(4.7*y)+.192*island);
          const cheek=cos(y*25+3.66*u+4.38*z+.45*island);
          const bands=fade(cheek-.26,1.22)*fade(u-.665,.229)*fade(.172-y,.14)*fade(z-.07,.31);
          const fork=fade(.049-abs(u-.143-.29*(.54-y)),.126)*fade(.54-y,.22)*fade(y-.21,.19);
          c=blend(base,shade,max(.63*bands,.799*brow*fade(stripe-.19,1.14),.472*fork*front));
        }
        const blaze=fade(.101-.24*y+.021*island-u,.15)*fade(z-.53,.16);
        c=blend(c,bib,max(chin,blaze));
      }
      // Soft folds at the inner ear and a lighter lower lid. Keep the
      // painted highlights on the cheek as the actual eye blinks.
      const socket=((u-.389)/.247)**2+((y-.041)/.265)**2;
      const rim=front*fade(1.64-socket,1.15)*fade(socket-.89,.414);
      const fold=fade(y-.58,.23)*fade(u-.376,.32)*fade(.53-z,.4);
      const warm=kind===4||kind===6?.038:.224;
      c=blend(c,bib,warm*rim*fade(.096-y,.21));
      // A soft wash of warm undercoat above the whisker roots.
      const cheek=front*fade(.198-abs(y+.298),.29)*fade(.179-abs(u-.566),.218);
      c=blend(c,peach,cheek*(kind===4||kind===6?.017:kind===2?.052:.084));
      return mul(c,.969+.069*y+.021*island-.199*fold-.191*rim*fade(y-.016,.215));
    }

    // One uninterrupted surface from rump to bib, skinned to both spine
    // joints. Place rings more densely on the flanks than at the poles.
    loft(close?48:18,close?40:16,(t,a)=>{
      const lat=(t-.5)*PI-.224*sin(TAU*(t-.5)),v=sin(lat),r=cos(lat),x=-sin(a)*r,y=cos(a)*r;
      const neck=max(v,0),ruff=long?.049:.013,bibDepth=long?.03:.013;
      const haunch=exp(-14*(v+.61)**2),shoulder=exp(-14*(v-.54)**2);
      const waist=exp(-24*(v+.147)**2);
      const w=.109+.022*v*v+.019*haunch+.009*shoulder+ruff*neck;
      const h=.106+.022*v*v+.013*haunch+.007*shoulder+bibDepth*neck-.004*waist;
      const dw=.044*v-.532*(v+.61)*haunch-.252*(v-.54)*shoulder+(v>0?ruff:0);
      const dh=.044*v-.364*(v+.61)*haunch-.196*(v-.54)*shoulder+(v>0?bibDepth:0)+.192*(v+.147)*waist;
      const nx=x/w,ny=y/h,nz=(v-nx*x*dw-ny*(.037+y*dh))/.219;
      const c=mul(bodyColor(x,y,v),.928+.16*y-.185*neck);
      // Round over the natural fold where the bib meets each upper leg.
      const X=abs(x*w),Y=.022+.037*v+y*h;
      const chestFur=body||v<.28?0:.011*fade(v-.456,.346)*fade(X-.013,.03)*fade(.091-X,.045)
        *fade((long?.567*X-.049:.721*X-.047)-Y,.036);
      vertex(hip,x*w,Y,.096+.219*v+chestFur,nx,ny,nz,c,ease((v+.76)/1.46),chest);
    });
    // Put more meridians through the face than the back of the skull.
    // The jaw tapers below the cheeks while the forehead stays broad.
    const snout=kind===6?red:long?rgb(0xd7bda9):bib;
    const pads=[[0,-.052,.101,.034,.019,bibCol],
      [-.019,-.035,.1094,.034,.022,snout],[.019,-.035,.1094,.034,.022,snout]];
    loft(close?80:36,close?38:20,(t,a)=>{
      a-=.49*sin(a);
      const lat=PI*(t-.5)+.08*sin(TAU*t),y=sin(lat),r=cos(lat),x=sin(a)*r,z=cos(a)*r;
      const taper=clamp((-.245-y)/.637),cheek=.063*exp(-5.4*(y+.252)**2);
      // The longer guard hairs fan out low on the cheek. Shape the
      // silhouette and its normal together, leaving the eye sockets clear.
      const plume=long?.071*exp(-5.8*(y+.322)**2):0;
      const lock=long?.932+.068*cos(23*y+3.1):0;
      const w=1+cheek-.117*ease(taper)+.03*y+plume*lock,d=1-.025*y;
      const dw=-10.8*(y+.252)*cheek+1.102*taper*(1-taper)+.03
        -plume*(11.6*(y+.322)*lock+1.564*sin(23*y+3.1));
      const width=(long?.125:.122)*w,X=width*x,Y=(.105+.003*y)*y;
      let Z=.102*z*d,nx=x/width,ny=(y-x*x*dw/w+.025*z*z/d)/(.105+.006*y),nz=z/(.102*d);
      let coat=faceColor(x,y,z);
      if(z>.38&&abs(x)<.8){
        // Seat the lower lid in the cheek and let the brow catch light.
        // Derivatives keep the fur continuous when the eye closes.
        const u=(abs(X)-.049)/.031,v=(Y-.004)/.028;
        const relief=.00167*exp(-.88*(u*u+v*v));
        Z-=relief;
        nx-=nz*1.76*u*relief*(X<0?-1:1)/.031;
        ny-=nz*1.76*v*relief/.028;
      }
      // Blend the chin and whisker pads into the skull as rounded
      // relief. Their normals follow the same blend as their heights.
      if(z>.41&&y<.05&&abs(x)<.59)for(const [cx,cy,h,rx,ry,col] of pads){
        const u=(X-cx)/rx,v=(Y-cy)/ry,top=h-.015*(u*u+v*v);
        const mix=clamp(.5+(top-Z)/.012);
        if(mix){
          Z+=(top-Z)*mix+.006*mix*(1-mix);
          nx=nx*(1-mix)/nz+mix*.03*u/rx;ny=ny*(1-mix)/nz+mix*.03*v/ry;nz=1;
          coat=blend(coat,mul(col,.985+.124*v),mix);
        }
      }
      vertex(head,X,Y,Z,nx,ny,nz,coat);
    });

    const earPink=rgb(0xffc1aa),reflection=rgb(0x46526c);
    const widths=[0,.011,.0159,.0164,.0177,.0219,.0243,.0258,.0273,.0294,.0294];
    const heights=[0,.014,.0192,.01965,.0205,.0224,.0235,.0243,.0252,.02625,.02625];
    for(let j=0;j<2;j++){
      const s=j?1:-1,ear=ears[j],eye=eyes[j],lid=lids[j];
      const earBase=kind===1?(j?shade:red):kind===5?white:long?shade:base;
      // The raised rim returns to fur at the tip. The inner concha is
      // shaded toward its base, with two pale tufts along the lower fold.
      loft(close?28:12,close?16:8,(v,a)=>{
        const t=1-(1-v)**1.27,x=sin(a),z=cos(a),cx=s*(.035*t-.009),cz=-.014*t;
        if(!v||v===1){
          vertex(ear,cx,.131*t-.033,cz,0,v?1:-1,0,earBase);
          return;
        }
        const ring=sqrt(1-t*t),w=ring*(1-.455*t),dw=-.455*ring-t*(1-.455*t)/ring;
        const lower=clamp((t-.33)*4),upper=clamp((.965-t)*4.5);
        const hollow=ease(lower)*ease(upper),inset=max(0,(z-.445)/.555);
        const dh=24*lower*(1-lower)*ease(upper)-27*upper*(1-upper)*ease(lower);
        const depth=z-.51*hollow*inset*inset;
        const nx=x*(1-1.02/.555*hollow*inset)*.035/.051,nz=z;
        const ny=-(nx*(s*.035+x*.051*dw)+nz*(-.014+.035*(depth*dw-.51*w*dh*inset*inset)))/.131;
        const lip=fade(z-.395,.343)*fade(.77-z,.22)*hollow;
        const inside=blend(shyPink,earPink,ease((t-.516)*2.76+.12*s*x));
        const c=blend(blend(earBase,bib,(kind===2?.089:.293)*lip),inside,hollow*fade(z-.726,.197));
        vertex(ear,cx+x*.051*w,.131*t-.033,cz+depth*.035*w,nx,ny,nz,mul(c,.939+.103*t));
      });
      if(close){
        const tuft=blend(earBase,white,.418);
        stroke(ear,[s*.026,.023,.001],[s*.023,.038,.014],[s*.004,.048,.008],.00283,tuft,.043,5);
        stroke(ear,[s*.028,.028,.001],[s*.027,.041,.013],[s*.013,.058,.007],.00187,tuft,.047,5);
      }
      // Concentric rings model one convex cornea. The iris is shaded
      // under the upper lid, with a darker pupil edge and radial fibres.
      const eyeColor=kind===5&&j?rgb(0xd7a344):iris;
      const lightIris=blend(eyeColor,kind===7||kind===5&&!j?rgb(0x96e7ed):rgb(0xffdc78),.282);
      const lens=(x,y)=>.01023-.0092*(x/.028)**2-.0103*(y/.026)**2+
        .08*s*x-.063*y-1.08*s*x*y+(long?.00081+.021*s*x:0);
      loft(close?40:14,10,(_,a,h)=>{
        const d=1-ease((h-2)/5),v=cos(a),u=sin(a);
        // Keep a round pupil, easing the outer rings into the rising
        // temporal corner. Shade under the upper lid, even in full sun.
        const x=widths[h]*u*(1-(.028+.049*d)*v*v)-.00117*s*d;
        const y=heights[h]*v*(1-(1-d)*(.104*u*u+.023*v))+.00108*d+.00087*s*u*(1-d);
        const fibres=close?.121*sin(13*a+j)+.093*cos(17*a-.22*h):0;
        let c;
        if(h<3)c=blend(black,reflection,ease((y+.001)*57)*.64);
        else if(h>7)c=mul(ink,.84-.27*v);
        else{
          const underLid=ease(.21+v*.91),rim=h===3?.389:h===7?.49-.14*v:1;
          const intensity=(1.077-.497*v-.331*underLid)*(1+.69*fibres)*rim;
          c=mul(h===4||h===5?lightIris:eyeColor,intensity);
        }
        vertex(eye,x,y,h===10?-.007:lens(x,y),23.47*x-.08*s+1.08*s*y-(long?.021*s:0),30.47*y+.063+1.08*s*x,h===10?0:h===9?.31:1,c);
      },true,false);
      const shine=(x,y,r,power)=>ell(eye,x,y,lens(x,y)+r*.139,r,r*1.043,r*.42,mul(glint,power),9,6);
      shine(-.0074,.0104,.00507,1.89);
      if(close){
        shine(.0098,-.0098,.00214,1.54);
        shine(.00086,.0149,.00134,1.72);
      }
      // Slope the blink arc back into the cheek at both ends. The long
      // coat is wider at the outside corner of the eye.
      const eyelid=kind===4||kind===2||kind===1&&j?rgb(0xa78982):ink;
      stroke(lid,[-s*.023,-.0018,-.0021],[0,.0184,long?.0048:.0041],
        [s*.024,.0001,long?.0031:.0018],.00294,eyelid,.497,9);
      if(close){
        const thread=kind===5?rgb(0xe6d6c9):whisker;
        for(let k=0;k<3;k++){
          const p=.031+.005*(k===1)+.002*k,h=-.0275-.0056*k;
          const w=.1094-.015*(((p-.019)/.034)**2+((h+.035)/.022)**2);
          ell(head,s*p,h,w+.00035,.00155,.00144,.00148,blend(snout,ink,.685),6,4);
          stroke(head,[s*p,h,w-.00023],[s*(.094-.003*k),-.006-.0135*k,.123],
            [s*(.158-.011*k),-.024-.024*k,.096-.009*k],.00088,thread,.093,9);
        }
      }
      stroke(head,[0,-.0408,.1056],[s*.013,-.055,.1033],[s*.0274,-.0402,.1088],.00183,kind===4?shyPink:ink,.26);
    }
    const nose=kind===4||long?rgb(0x573739):rgb(0xe47877);
    ell(head,0,-.027,.107,.011,.0077,.0069,(x,y,z)=>mul(nose,.87+.37*y+.07*z),18,11,'nose');
    if(close)for(const s of [-1,1]){
      stroke(head,[s*.0087,-.026,.1113],[s*.0067,-.024,.1141],[s*.005,-.029,.1131],
        .00086,blend(nose,ink,.72),.53,4);
    }
    ell(head,-.0033,-.0238,.1128,.0026,.0013,.001,rgb(0xffc2b9),8,5);
    stroke(head,[0,-.031,.109],[0,-.037,.1054],[0,-.042,.1052],.00164,ink,.73,3);
    // The open mouth uses a wider top behind the smile, with a darker
    // palate and a pair of little canines attached to the upper lip.
    const palate=rgb(0x371a29),gum=rgb(0x813348);
    const tongueTint=(x,y,z)=>mul(pink,.83+.15*z+.12*y-.14*exp(-34*x*x));
    ell(jaw,0,-.022,-.024,.028,.03,.024,(x,y,z)=>mul(blend(bibCol,snout,.27),.88+.13*y-.12*z),14,10);
    ell(jaw,0,-.019,-.001,.0185,.022,.009,(x,y,z)=>blend(palate,gum,ease(.47-.53*y)),16,11,'nose');
    ell(jaw,0,-.029,.005,.0125,.0071,.0038,tongueTint,12,8);
    if(close)for(const side of [-1,1])
      ell(jaw,side*.0112,-.00415,.0054,.00266,.00493,.00209,white,8,6,'nose',-side*.127);
    ell(tongue,0,-.004,.006,.011,.011,.004,tongueTint,12,8);
    if(close)stroke(tongue,[0,.001,.01],[0,-.003,.01],[0,-.007,.01],.0006,shyPink,.24,3);

    // A single soft paw from heel to all four toes. The grooves taper out
    // towards the wrist. Keep their positions fixed in both detail levels.
    // Pad profile from underside to root. Each row gives radius, normal Y,
    // palm height, toe height and brightness.
    const cushion=[
      [0,-1,-.025,-.02363,1.24],[.686,-.79,-.02374,-.02355,1.07],
      [1,-.43,-.02216,-.02275,.77],[.81,.68,-.016,-.016,.58],[0,1,-.01,-.01,.44]
    ];
    function foot(paw,sock,s,f){
      const fore=f>0,w=fore?.0372:.034;
      loft(close?12:8,close?24:8,(t,a)=>{
        const u=close?sin(PI*(t-.5)):2*t-1,r=sqrt(1-u*u),y=-sin(a),z=cos(a);
        const front=max(0,z),broad=r*(1+.374*u*u),groove=abs(u)<.75?max(0,cos(2*TAU*u)):0;
        const cut=front*front*groove*groove;
        // Bring the furry crown up around the wrist while keeping the
        // toe pads and flat sole exactly on the original ground plane.
        const cuff=fore?max(0,y)*(1-front):0;
        const heel=(.0267+.0051*cuff)*y*(1-.195*cut)-.0041*front;
        const sole=-.02234-.0036*front**4-.0011*u*u+.00134*abs(z);
        const h=max(sole,broad*heel-.0194*front*max(-y,0)*min(1,broad*1.6));
        const d=.037*z*(1+.15*front-.123*cut);
        // Comb the coat over the crown of the paw. At the ankle its
        // normals follow the wrist, fading to the grooves above each toe.
        const ankle=fore?ease((h-.003)/.018):0;
        const c=mul(sock,damp((.91+.115*y)*(1-.43*cut-.09*abs(u)**4),.973,ankle));
        vertex(paw,w*u,h,.002+broad*d,
          damp(u*.85-.61*front*front*groove*sin(2*TAU*u),1.24*u,ankle),
          damp(y*r*(1-.46*cuff),.403*r,ankle),damp(z*.62*r,.186+1.21*broad*z,ankle),c);
      });
      if(!close)return;
      // Soft pads with a shaded edge sunk into the sole. Two lobes face
      // the toes, three face the heel, and the outer toes sit farther back.
      function pad(x,z,w,d,color,heel=false){
        loft(heel?24:10,4,(_,a,i)=>{
          const u=sin(a),v=cos(a),rim=heel?1-.173*max(0,cos(5*a)):1;
          const [radius,ny,palm,toe,light]=cushion[i];
          const r=radius*rim,y=heel?palm:toe,c=mul(color,light+.069*v*r);
          vertex(paw,x+w*r*u*(heel?1-.18*v:1),y,z+d*r*v,u*r,ny,v*r,c);
        });
      }
      const tone=kind===4?rgb(0xb17475):kind===6&&sock===base?rgb(0x975e58):pink;
      for(const i of [-3,-1,1,3]){
        const outer=abs(i)===3;
        pad(.217*w*i,outer?.0167:.023,w*.202,.0079,
          kind===1&&s*i>1||kind===2&&!fore&&i===1?shyPink:tone);
      }
      pad(0,-.002,w*.564,.0149,tone,true);
    }
    for(const [upper,lower,paw,s,f] of legs){
      const front=f===1,stock=long||kind===1&&s<0?red:base;
      const sock=kind===4?base:kind===6?(s===f?red:base):bib;
      if(front){
        // Skin a single tapered leg through the elbow. The end cap tucks
        // inside the independently rotated paw even when it is raised.
        loft(close?16:8,close?22:11,(t,a)=>{
          const y=-.088+.117*sin((t-.5)*PI),x=sin(a),z=cos(a);
          const top=clamp((y+.002)/.031),wrist=clamp((-.179-y)/.026);
          const cap=sqrt(max(0,1-top*top-wrist*wrist));
          const u=clamp((y+.16)/.124),w=.0275+.0175*ease(u)+.0022*ease((-.135-y)/.04);
          const ny=w*(top/.031-wrist/.026)-.789*u*(1-u)*cap*cap
            +(.261+.051*z)*ease((-.141-y)/.038);
          // Let the coat flow from the bib onto each shoulder. Match
          // its fur normals at the crease, fading back to the forearm
          // profile as the paw reaches out or turns away from the light.
          const side=s*x,ruff=long?.014+.006*side:0;
          const join=fade(y+ruff+.088-.027*side,.061)*fade(z-.113,.54)*ease((-y+.013)/.034);
          const shoulder=long?bodyColor(.33*s+.24*x,-.518+.17*side,.61+.174*z):
            bodyColor(.394*s+.297*x,-.43+.263*side,.592+.198*z-.024*side);
          const stripe=kind===0||kind===3?blend(stock,shade,.66*fade(cos(124*y+.56*x-.64*z)-.27,1.17)):stock;
          const c=blend(sock,blend(stripe,shoulder,fade(y+ruff+.091-.016*side,.051)),fade(y+.139+.006*side,.035));
          const underChest=damp(.713+.027*side,.973,ease((-.062-y+.02*side)/.085));
          const flare=body?0:.012*fade(y+ruff+.052-.03*side,.043)*fade(z-.476,.752);
          vertex(upper,x*w*cap,y,(z*w+flare)*cap,
            damp(x*cap,s*(long?.414+.255*side:.531+.333*side),.94*join),
            damp(ny,long?-.763+.247*side:-.741+.301*side,.97*join),
            damp(z*cap,long?.468-.076*side:.434-.069*side,.97*join),
            mul(c,underChest),ease((-.027-y)/.142),lower);
        });
      }else{
        // Roll the thigh into the haunch and shade the inside of the knee.
        loft(close?18:9,close?12:6,(t,a)=>{
          const lat=(t-.5)*PI,y=sin(lat),x=cos(lat)*sin(a),z=cos(lat)*cos(a);
          const top=fade(y-.26,.82)*fade(s*x+.17,.77);
          const c=bodyColor(.571*s+.433*x,.55*y+.236*z-.247,.347*z-.456);
          const occlusion=.83+.113*s*x-.087*z-.038*top;
          vertex(upper,x*.059,-.038+y*.096,z*.075,
            x+.98*s*top,.614*y-.425*top,.787*z-.333*top,mul(c,occlusion));
        });
        // Let the hock follow the thigh above the heel, including the long
        // forward stride where two rigid capsules used to part at the knee.
        loft(close?14:8,close?12:6,(t,a)=>{
          const lat=(t-.5)*PI,h=sin(lat),r=cos(lat);
          const x=sin(a)*r,z=cos(a)*r,w=.031+.011*h+.008*h*h;
          const knee=bodyColor(.62*s+.26*x,-.36+.11*h,-.33+.088*z);
          const c=blend(knee,sock,fade(.27-h+.1*z,.57));
          vertex(lower,x*w,-.041+.076*h,z*w,x,h*w/.076,z,
            mul(c,.87-.13*h),.284*ease((h+.65)/1.62),upper);
        });
      }
      foot(paw,sock,s,f);
    }
    loft(close?14:8,close?40:20,(t,a)=>{
      const h=t*N,k=min(N-1,Math.floor(h)),u=h-k,tip=clamp((t-.91)/.09);
      const nx=sin(a),ny=cos(a),radial=sqrt(1-tip*tip);
      const plume=long?.036*(1+.038*cos(4*a+4.8*t)+.032*cos(39*t+1.14*nx)):.026;
      const r=plume*(1.083+(long?.253:.079)*sin(PI*t)-t*.298)*radial;
      const band=t+.016*nx+.012*ny*sin(15*t),stripe=fade(cos(band*39.4)-.065,.99);
      const c=kind===0||kind===3?blend(blend(base,shade,stripe),bib,fade(band-.94,.033)):
        kind===1?blend(shade,red,fade(band-.74,.038)):kind===2?blend(base,bib,fade(band-.84,.044)):
        kind===6?blend(base,red,fade(cos(band*17.21)-.35,.73)):long?blend(blend(base,red,ease(t*5.7)),shade,ease(t*2.3)):base;
      vertex(tail[k],nx*r,ny*r,-.035*u,nx*radial,ny*radial,-tip,
        mul(c,.944+.111*ny*radial-.127*ease(1-t*7)),u,tail[k+1]);
    },false);
    const mesh=new T.BufferGeometry();
    mesh.setAttribute('position',body?.position||new T.Float32BufferAttribute(pos,3));
    mesh.setAttribute('normal',body?.normal||new T.Float32BufferAttribute(norm,3));
    if(!body)outlines[shape]=mesh.attributes;
    mesh.setAttribute('color',new T.Float32BufferAttribute(cols,3));
    mesh.setIndex(shared?.index||idx);
    mesh.setAttribute('skinIndex',shared?.attributes.skinIndex||new T.Uint8BufferAttribute(skin,4));
    mesh.setAttribute('skinWeight',shared?.attributes.skinWeight||new T.Uint16BufferAttribute(weights,4,true));
    if(!shared)topology[level]=mesh;
    templates.set(key,mesh);
    return mesh;
  }

  const halo=new Uint8Array(40*40*4);
  for(let y=0;y<40;y++)for(let x=0;x<40;x++){
    const r=((x-19.5)**2+(y-19.5)**2)/400;
    halo.set([255,255,255,255*max(0,1-r)**1.7],4*(y*40+x));
  }
  const shadeTex=new T.DataTexture(halo,40,40,T.RGBAFormat);
  shadeTex.minFilter=shadeTex.magFilter=T.LinearFilter;shadeTex.needsUpdate=true;
  const shadeMat=new T.MeshBasicMaterial({color:0x2c1924,map:shadeTex,opacity:.49,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const shadowPlane=new T.PlaneGeometry(1,1).rotateX(-PI/2);
  // Fit the ground at the four corners once. The shadow and the path
  // in front of the door share a frame, with extra room for a water bowl.
  const doorsteps=(B.catShelters||[]).map(({id,x,z,yaw,style})=>{
    const sn=sin(yaw),cs=cos(yaw);
    const h=(u,v)=>B.floor(x+cs*u+sn*v,z-sn*u+cs*v);
    // Sample the wider footprint of the wooden plinth and bowl so the
    // contact patch follows the sloping lawn at the north end of campus.
    const r=style?.371:.48,a=h(-r,-r),b=h(r,-r),c=h(r,r),d=h(-r,r);
    return {id,x,z,y:(a+b+c+d)/4,yaw,style,sn,cs,limit:style?.768:.856,
      w:style?1.19:1.29,d:style?1.164:1.121,rx:(a+b-c-d)/(4*r),rz:(b+c-a-d)/(4*r)};
  });
  const shadows=new T.InstancedMesh(shadowPlane,shadeMat,(spots.length+1)*5+doorsteps.length);
  const shadowM=new T.Matrix4(),eul=new T.Euler(),scl=new T.Vector3();
  shadows.frustumCulled=false;shadows.count=0;shadows.name='爪印与接触阴影';
  shadows.instanceMatrix.setUsage(T.DynamicDrawUsage);catGroup.add(shadows);
  function contact(x,y,z,yaw,w,d,rx=0,rz=0) {
    shadowM.makeRotationFromEuler(eul.set(rx,yaw,rz,'YXZ')).scale(scl.set(w,1,d)).setPosition(x,y+.0016,z);
    shadows.setMatrixAt(shadows.count++,shadowM);
  }
  function make(s,close) {
    const obj=new T.Group(),rig=bones.map(name=>{const b=new T.Bone();b.name=name;return b});
    obj.name='校园猫 · '+s.name;
    const mesh=new T.SkinnedMesh(template(s.kind,close),furMaterial);
    mesh.frustumCulled=false;mesh.receiveShadow=true;
    for(let k=0;k<rig.length;k++){
      const p=parents[k];
      (p<0?mesh:rig[p]).add(rig[k]);
      rig[k].position.fromArray(bind[k]);
      if(p>=0)rig[k].position.sub(rig[p].position);
    }
    mesh.updateMatrixWorld(true);
    mesh.bind(new T.Skeleton(rig));
    if(typeof campusClothingLight==='function'){
      mesh.skeleton.computeBoneTexture=campusJoints.texture;
      mesh.skeleton.update=function(){
        if(!this.dirty)return;
        campusJoints.update.call(this);
        this.dirty=false;
      };
    }
    obj.skin=mesh.skeleton;
    obj.updateMatrixWorld=updateResident;
    obj.add(mesh);
    catGroup.add(obj);
    s.model={obj,rig,mesh,close};
  }

  // Raised hearts are geometry rather than icons, so they work offline and at
  // every resolution, and don't block the cat's eyes in portrait view.
  const heartPath=new T.Shape();
  heartPath.moveTo(0,-.52);
  heartPath.bezierCurveTo(-.18,-.31,-.53,-.099,-.52,.158);
  heartPath.bezierCurveTo(-.50,.47,-.154,.57,0,.278);
  heartPath.bezierCurveTo(.157,.569,.5,.47,.52,.158);
  heartPath.bezierCurveTo(.53,-.099,.18,-.31,0,-.52);
  const heartGeometry=new T.ShapeGeometry(heartPath,9);
  const hearts=Array.from({length:4},(_,i)=>{
    const h=new T.Mesh(heartGeometry,new T.MeshBasicMaterial({color:[0xff6287,0xff93a7,0xffb99a,0xf96275][i],
      transparent:true,depthWrite:false,side:T.DoubleSide}));
    h.visible=false;h.renderOrder=3;catGroup.add(h);return h;
  });
  // Individual routines are tied to the campus residents, never to a
  // player's nickname for them. A shy cat still remembers being petted.
  const patrol=new Set([7,12,16,22,38]),sleepy=new Set([6,10,18,19,36]),social=new Set([0,4,11,20]);
  const temper=i=>!spots[i]?'':spots[i].shy?'慢热':patrol.has(i)?'巡逻':sleepy.has(i)?'贪睡':social.has(i)?'爱撒娇':'好奇';
  const states=spots.map(({x,z,kind,name,shy},i)=>({
    x,z,homeX:x,homeZ:z,temper:temper(i),kind:(kind|0)&7,name,shy:!!shy,i,model:null,
    yaw:((i+.1)*2.4)%TAU,target:0,speed:0,distance:0,gait:0,phase:i*1.631,
    close:false,wasNear:false,trust:false,petLeft:0,focusTime:0,visible:false,
    sit:1,loaf:0,stand:0,look:0,pitch:0,stretch:0,inspect:0,side:i%2?1:-1,
    size:.917+((i*17+3)%10)*.012,footY:0
  }));
  // Keep one real resident per site. Landmarks, stories and the map stay
  // at the original spots, even when the cat is sitting by its doorstep.
  for(const s of states){
    const homes=doorsteps.filter(h=>h.id===s.i);
    if(!homes.length)continue;
    const a=homes[0],b=homes[1]||a,paired=a!==b;
    const x=(a.x+b.x)/2,z=(a.z+b.z)/2,yaw=(a.yaw+b.yaw)/2;
    const sn=sin(yaw),cs=cos(yaw),side=s.x<x?-1:1;
    const front=paired ? .765 : a.style ? .789 : .923,offset=paired?0:side*.504;
    const X=x+front*sn+offset*cs,Z=z+front*cs-offset*sn;
    if(!B.free(X,Z,.36)||abs(B.floor(X,Z)-B.floor(s.x,s.z))>.125||
       homes.some(p=>clearance(p,X,Z)<0))continue;
    s.porch=homes;s.homeX=s.x=X;s.homeZ=s.z=Z;
    s.bedYaw=s.yaw=atan2(spots[s.i].x-X,spots[s.i].z+2.34-Z);
  }
  // Trim only the tall meadow tufts at the fixed seats. The clearing
  // stays put when a cat gets up to follow a visitor.
  B.catSeats=states.filter(s=>s.porch).map(s=>({x:s.x,z:s.z}));
  const localCats=[];
  if(B.traffic)B.traffic.cats=localCats;
  let portrait=-1,loved=-1;
  function focus(i,arrival=false){
    if(!states[i]||(arrival&&states[i].porch)){portrait=-1;return}
    if(portrait===i)return;
    portrait=i;
    const s=states[i];s.focusTime=0;s.yaw=0;s.look=0;s.pitch=0;s.speed=0;s.sit=1;s.loaf=0;s.stand=0;
  }
  function pet(i){
    if(!states[i])return;
    const s=states[i];s.trust=true;s.petLeft=3.4;loved=i;
  }
  function loc(i){const s=states[i];return s?[s.x,s.z]:null}
  function free(x,z,y) {
    // Footpaths and the curbside strip used to select each home are walkable.
    // Keep the same shoulder margin here, or a cat born at the verge can
    // become unable to take even one step towards the player.
    for(const {rd,a,b} of roadHash.at(x,z)){
      if(/footway|pedestrian|path|steps/.test(rd.k))continue;
      if(segD2(x,z,a,b)<max(0,rd.w*.5-1.124)**2)return false;
    }
    return B.free(x,z,.159)&&abs(B.floor(x,z)-y)<.126&&
      !B.traffic?.blocked(x,z,.36,.72)&&
      !B.traffic?.walkers?.some(p=>(p.x-x)**2+(p.z-z)**2<(p.r+.228)**2)&&
      !B.dutyPosts?.some(p=>(p.x-x)**2+(p.z-z)**2<.58**2);
  }
  // A visitor borrows the other resident's coat and has an independent
  // skeleton. Their real position, trust and movement history are preserved.
  let dispute=null,visitor=null;
  function finishDuet(){
    if(!dispute)return;
    const {lead,prior}=dispute;
    Object.assign(lead,prior,{model:lead.model,debate:null});
    if(visitor?.model)visitor.model.obj.visible=false;
    dispute=null;
  }
  function duet(i,j,elapsedSec=0,levelA=0,levelB=0,duration=12){
    if(!states[i]||!states[j]||i===j){finishDuet();return null}
    if(!dispute||dispute.lead.i!==i||dispute.other!==j){
      finishDuet();
      const lead=states[i],ax=lead.x,az=lead.z,h=B.floor(ax,az);
      let site=null;
      // Keep the visitor on the lawn. From the lake marker the pair
      // should read side by side instead of one hiding the other.
      const riverside=ax< -320&&ax> -333&&az> -381&&az< -333;
      const start=riverside ? (lead.porch ? .76 : PI*.538) : 0;
      for(const turn of [0,.38,-.38,.817,-.817,PI,PI-.43,PI+.43,1.357,-1.357,2,-2]){
        const diff=start+turn;
        const u=cos(diff),v=sin(diff),bx=ax+u*1.059,bz=az+v*1.059;
        if(!B.free(bx,bz,.353)||!free(bx,bz,h)||!B.free(ax+.53*u,az+.53*v,.196))continue;
        if(overlaps(waters,bx,bz,.295)||lead.porch?.some(p=>clearance(p,bx,bz)<.08))continue;
        if(riverside&&lead.porch&&typeof isGrass==='function'&&!isGrass(bx,bz))continue;
        if(states.some(s=>s.i!==i&&s.i!==j&&(s.x-bx)**2+(s.z-bz)**2<.798**2))continue;
        site={ax,az,bx,bz,u,v};break;
      }
      if(!site)return null;
      const prior={...lead};
      visitor={...states[j],i:-2,model:visitor?.model||null,speed:0,petLeft:0};
      if(visitor.model){
        visitor.model.obj.name='来串门的猫 · '+states[j].name;
        visitor.model.mesh.geometry=template(visitor.kind,visitor.model.close);
      }
      dispute={lead,prior,other:j,site};
      lead.petLeft=0;
    }
    const {lead,site}=dispute,{ax,az,bx,bz,u,v}=site;
    const t=max(0,elapsedSec),a=clamp(levelA)**.692,b=clamp(levelB)**.692;
    const arch=ease(t/.55)*max(a,b,ease((duration-t)/.76));
    const heading=atan2(u,v);
    for(let k=0;k<2;k++){
      const s=k?visitor:lead,voice=k?b:a,answer=k?a:b,side=k?-1:1;
      const back=.078*answer-.032*voice;
      s.x=(k?bx:ax)-side*u*back;s.z=(k?bz:az)-side*v*back;
      s.yaw=heading+k*PI;
      s.debate={voice,answer,arch,t};
      s.look=0;s.pitch=-.019-.239*voice;s.sit=1-arch;s.loaf=0;s.stand=arch;
      s.speed=.051*answer;s.stretch=.164*answer;s.inspect=0;s.gait=t*2.88;
    }
    return {ax,az,bx,bz};
  }
  // Keep a clear route back from the lawn. A walker's radius does not
  // account for a cat's muzzle or the sweep of its tail during a turn.
  function clearance(p,x,z){return (x-p.x)*p.sn+(z-p.z)*p.cs-p.limit}
  function move(s,t,dt,ctx,dx,dz,d,focusOn){
    const friendly=s.temper==='爱撒娇',drowsy=s.temper==='贪睡',activePatrol=s.temper==='巡逻';
    const rate=1-exp(-dt*(drowsy?4.7:6.8));
    const near=d<(friendly?4.12:drowsy?2.46:3.8)&&ctx.h-s.footY<3.4;
    s.close=near;
    const petting=s.petLeft>0,cautious=s.shy&&!s.trust&&!ctx.crouch;
    const scared=near&&cautious&&d<1.85&&!focusOn;
    const toward=atan2(dx,dz),home=atan2(s.homeX-s.x,s.homeZ-s.z);
    const drift=Math.hypot(s.homeX-s.x,s.homeZ-s.z);
    let yaw=s.yaw,speed=0;
    // Let people watch a resting cat from a few steps away. Crouching
    // still calls it over and shy residents keep their usual distance.
    const resting=s.bedYaw!=null&&!petting&&!ctx.crouch&&d>2.14;
    const approach=ctx.crouch?.71:friendly?.765:.94;
    const beat=(t+s.phase)%17.5;
    const patrolLap=activePatrol&&(!resting||!near&&beat<6.4);
    const returning=resting&&!patrolLap&&drift>.115;
    if(focusOn){s.focusTime+=dt;yaw=0}
    else if(scared){
      yaw=toward+PI;
      if(drift<1.68)speed=.98;
    }else if(resting&&!patrolLap){
      if(returning){yaw=home;speed=clamp(drift*1.45,.153,.58)}
      else yaw=near?toward:s.bedYaw+.124*sin(t*.25+s.phase);
    }else if(near){
      yaw=toward;
      if(!cautious&&d>approach+.17&&drift<1.74&&!petting)speed=clamp((d-approach)*.81,0,.77);
      if(!cautious&&d<.43){yaw=toward+PI;speed=.47}
      if(!cautious&&petting&&d>.56&&d<1.79){
        yaw=toward+s.side*(.78+.41*sin(s.petLeft*2.65));
        speed=.254;
      }
    }else if(patrolLap&&beat<10.9){
      const a=s.phase+t*.57;
      const u=s.homeX+.93*sin(a)-s.x,v=s.homeZ+.719*cos(a)-s.z;
      yaw=atan2(u,v);
      speed=clamp(Math.hypot(u,v)*1.24,.05,.525);
    }else if(drift>.16){yaw=home;speed=clamp(drift*1.4,.18,.61)}
    else yaw=sin(s.phase*1.87)*2.54+.35*sin(t*.16+s.phase);
    if(speed&&s.porch)for(const p of s.porch){
      const space=clearance(p,s.x,s.z);
      if(space>=.22||cos(yaw-p.yaw)>=0)continue;
      // Shy residents dart sideways along the front rather than through
      // the wall. Others wait if the visitor is on the far side.
      if(scared)yaw+=wrap(p.yaw+s.side*1.24-yaw)*ease(1-space/.22);
      else if(!returning)speed*=ease(space/.144);
    }
    if(near&&!focusOn&&!scared&&!petting&&!returning&&d>1.15&&abs(wrap(yaw-s.yaw))<.56)yaw=s.yaw;
    s.yaw=wrap(s.yaw+wrap(yaw-s.yaw)*(1-exp(-dt*(scared?10:4.7))));
    s.speed=damp(s.speed,speed,rate);
    const active=s.speed>.068&&!focusOn;
    if(active&&s.sit<.69){
      const increment=dt*s.speed;
      let crossed=false;
      for(const a of [0,.67*s.side,-.67*s.side,1.28*s.side,-1.28*s.side]){
        const X=s.x+increment*sin(s.yaw+a),Z=s.z+increment*cos(s.yaw+a);
        if(s.porch?.some(p=>clearance(p,X,Z)<0))continue;
        if(Math.hypot(X-s.homeX,Z-s.homeZ)>1.98||!free(X,Z,s.footY))continue;
        s.x=X;s.z=Z;s.gait+=increment/.397;s.yaw=wrap(s.yaw+a*rate*.45);crossed=true;break;
      }
      if(!crossed)s.speed=0;
    }
    const dozing=resting&&!activePatrol&&beat>6.5&&beat<11.4;
    const nap=!near&&!focusOn&&!petting&&(drowsy||dozing)&&drift<.18;
    const stand=active||(!focusOn&&petting)||(!focusOn&&patrolLap&&beat<12.1);
    const stretching=nap?ease(1-abs(beat-8.5)/3.8):0;
    s.stretch=damp(s.stretch,stretching,rate);
    s.inspect=damp(s.inspect,!focusOn&&near&&!petting&&!active&&s.temper==='好奇'?1:0,rate);
    s.sit=damp(s.sit,nap||stand?0:1,rate);
    s.loaf=damp(s.loaf,nap?1:0,rate);
    s.stand=clamp(1-s.sit-s.loaf);
    const glance=focusOn?.035*sin(t*1.9):near?clamp(wrap(toward-s.yaw),-.73,.73):.37*sin(t*.63+s.phase);
    const pitch=focusOn?-.024:near?-clamp(atan2(ctx.h-s.footY-.28,max(.22,d)),0,.67):.049*sin(t*.89+s.phase);
    s.look=damp(s.look,glance,rate);s.pitch=damp(s.pitch,pitch,rate);
  }
  function arm(b,y,z,Y,Z,x,width,calf=false){
    const dy=y-Y,dz=Z-z;
    b.position.set(x,y,z);
    b.rotation.set(atan2(-dz,dy),0,0);
    b.scale.set(width,max(.51,Math.hypot(dy,dz)/.099),width);
  }
  function pose(s,t,ctx,portraitMode) {
    const {obj,rig:r}=s.model,foot=B.floor(s.x,s.z),phase=s.phase;
    const sit=s.sit,nap=s.loaf,walk=s.stand,pet=s.petLeft>0;
    const q=s.debate,call=q?.voice||0,arch=q?.arch||0,reply=q?.answer||0;
    if(q)t=q.t;
    r[jaw].rotation.x=.133*call;
    r[jaw].scale.set(call?.69+.49*call:.001,.001+call,.001+call);
    const petEase=pet?min(1,s.petLeft*2.9,(3.4-s.petLeft)*5.4):0;
    const step=clamp(s.speed/.41)*walk,trot=TAU*(s.gait%1),breath=.0042*sin(t*2.97+phase);
    const smile=max(ease(petEase*1.36),ease((nap-.185)*1.514));
    const wave=portraitMode?max(0,1-abs((s.focusTime%7.55)-1.4)/.92):0;
    const curious=s.inspect*ease(1-abs((t+phase)%8.6-2.9)/1.21);
    const pawWave=max(ease(wave),.64*curious,.295*reply)*(1-.63*petEase);
    const snuggle=s.temper==='爱撒娇'&&!portraitMode?petEase*(1-step):0;
    const kneading=s.bedYaw!=null?nap*.32*ease(1-abs((t+phase)%17.5-10.16)/1.13):0;
    const lean=s.side*.033*petEase*sin(t*4.42);
    obj.position.set(s.x,foot+.006,s.z);obj.rotation.y=s.yaw;obj.scale.setScalar(s.size);
    const sn=sin(s.yaw),cs=cos(s.yaw),center=-.015-.023*sit;
    const right=B.floor(s.x+.125*cs,s.z-.125*sn),left=B.floor(s.x-.125*cs,s.z+.125*sn);
    const ahead=B.floor(s.x+.125*sn,s.z+.125*cs),behind=B.floor(s.x-.125*sn,s.z-.125*cs);
    const slopeX=clamp((right-left)*4,-.22,.22),slopeZ=clamp((ahead-behind)*4,-.22,.22);
    // On continuous ground the middle sample lies on the same plane.
    // Across a step keep the pads level on their individual treads.
    const pawSlopeX=slopeX*(1-ease(abs(right+left-2*foot)*40));
    const pawSlopeZ=slopeZ*(1-ease(abs(ahead+behind-2*foot)*40));
    contact(s.x+center*sn,foot+center*slopeZ+.0025,s.z+center*cs,s.yaw,(.52+.064*nap)*s.size,(.784-.122*sit)*s.size,-slopeZ,slopeX);
    const rumpY=.176-.08*sit-.069*nap-.122*pawSlopeZ+.009*step*sin(2*trot)+.039*arch;
    const shoulderY=.199+.034*sit-.085*nap+.076*pawSlopeZ+breath+.008*step*cos(2*trot)-.007*s.stretch*(1-nap)+.029*arch+.013*call;
    const shoulderZ=.101-.024*sit;
    const headY=.312+.049*sit-.108*nap+breath+.004*cos(t*1.99+phase)+.009*step*sin(2*trot)-.012*petEase-.032*s.stretch+.032*arch+.016*call;
    const headZ=.169-.03*sit+.012*nap+.024*petEase+.028*s.stretch+.019*call;
    r[hip].position.set(-.013*step*sin(trot),rumpY,-.109+.018*sit);
    r[chest].position.set(.009*step*sin(trot),shoulderY,shoulderZ);
    r[head].position.set(lean+.006*step*sin(trot),headY,headZ);
    r[head].rotation.set(s.pitch+.062*step*cos(2*trot)+.104*nap+.128*petEase*cos(4.42*t),
       s.look+.105*petEase*sin(4.42*t),
       .048*sin(1.09*t+phase)+.17*s.side*nap+.151*s.side*petEase+.173*pawWave+.14*curious*s.side,'YXZ');
    if(q){
      // Let a side-on viewer see both muzzles while keeping the cats engaged
      // with each other. This remains correct when orbiting to the other side.
      const audience=(ctx.x-s.x)*cs-(ctx.z-s.z)*sn;
      r[head].rotation.y+=.381*clamp(audience/.794,-1,1);
      r[head].rotation.z+=.074*sin(9*t+phase)*call;
    }
    // Relaxed cats return a longer, slower blink when a visitor stays.
    // Keep the eyes open in the portrait camera unless smiling or asleep.
    const blinkTime=(t+phase)%(4.68+.17*s.kind);
    const slow=s.close&&!q&&walk<.15&&(s.trust||s.bedYaw!=null||s.temper==='爱撒娇'||s.temper==='贪睡');
    const closure=portraitMode?smile:max(smile,.284*call,
      ease(1-abs(blinkTime-.13)/.108),ease(1-abs(blinkTime-3.134)/(slow?.414:.096)));
    // Bring in the curved eyelid before the last sliver of iris disappears.
    const lidScale=max(.001,ease((closure-.618)/.18));
    for(let i=0;i<2;i++){
      const sign=i?1:-1;
      const flick=(t+phase+.67*i)%4.308,jerk=ease(1-abs(flick-.192)/.149);
      const listen=(1-nap)*(1-petEase)*clamp(sign*s.look,0,.66);
      r[ears[i]].rotation.set(-.086-.37*petEase+.18*jerk-.22*arch,(.123+.4*arch+.32*listen)*sign,
        -sign*(.039+.07*sin(1.725*t+phase+i)+.398*jerk+.21*nap+.183*petEase+.576*arch+.31*reply));
      r[eyes[i]].rotation.set(0,.421*sign,.072*sign);
      if(closure>=.798)r[eyes[i]].scale.setScalar(.001);
      else r[eyes[i]].scale.set(1,1-closure,1);
      r[lids[i]].rotation.set(0,.421*sign,.086*sign);
      r[lids[i]].scale.setScalar(lidScale);
    }
    r[tongue].scale.setScalar(.001+clamp(petEase*1.59-.76)*(.88+.12*sin(7.48*t)));
    for(const [upper,lower,paw,side,f] of legs){
      const front=f===1;
      const cycle=trot+(side>0?PI:0)+(front?0:PI*.78);
      const stride=.091*step*cos(cycle),lift=.049*step*max(0,sin(cycle));
      const raised=front&&side===s.side?pawWave:0;
      const x=side*(front?.055:.073);
      const X=x+side*raised*(.036+.016*sin(12*t));
      const y=(front?shoulderY-.006:rumpY)+x*pawSlopeX;
      const z=front?shoulderZ:-.112;
      const knead=front?snuggle*max(0,sin(t*9.13+side*PI*.5))+
        kneading*max(0,sin(t*5.17+side*PI*.5)):0;
      const pawZ=(front?.131:-.088)+stride+.045*nap+(front?.013:.048)*sit+.045*raised+
        (front?.108:-.034)*s.stretch+.019*knead;
      const px=s.x+(X*cs+pawZ*sn)*s.size,pz=s.z+(pawZ*cs-X*sn)*s.size;
      const py=B.floor(px,pz),pawY=.0188+lift+.173*raised+.031*knead+clamp((py-foot)/s.size,-.05,.05);
      if(s.model.close&&raised<.18&&lift<.026)contact(px+.003*sn,py,pz+.003*cs,s.yaw,.132*s.size,.187*s.size,-pawSlopeZ,pawSlopeX);
      const ky=front?.52*(pawY+y):.081+.47*lift-.06*pawSlopeZ+x*pawSlopeX;
      const kz=(front?.088:-.061)+(front?.088:0)*s.stretch+.47*stride+(front?.02:.047)*sit+.051*nap+(front?-.024:.027)*lift*12+.033*raised;
      if(front){
        // A paw lifted onto rising ground shortens the reach. Keep the
        // inside of the elbow from folding back through itself.
        const elbow=max(kz,(z+pawZ)*.5-.18*Math.hypot(y-pawY,z-pawZ));
        arm(r[upper],y,z,ky,elbow,x,1+.05*nap);
        arm(r[lower],ky,elbow,pawY,pawZ,x,1);
        if(raised>.01){
          r[upper].rotation.z=side*.32*raised;
          r[lower].position.x=X-.003*side;
          r[lower].rotation.z=side*.21*raised;
        }
      }else{
        r[upper].position.set(x,y,z+.019*sit);
        r[upper].rotation.set(-.25-.22*step*cos(cycle)-.38*sit,0,0);
        r[upper].scale.set(1+.058*sit,1-.32*sit-.32*nap,1+.09*sit);
        arm(r[lower],ky,kz,pawY,pawZ,x,1);
      }
      r[paw].position.set(X,pawY,pawZ);
      // Follow the local tangent while weight is on the paw. Blend
      // out as it leaves the ground, especially during the portrait wave.
      const planted=1-ease(raised*3+lift*20);
      r[paw].rotation.set(-raised*1.25-planted*pawSlopeZ,side*.11,raised*.274*sin(t*11.73)+planted*pawSlopeX);
    }
    let x=0,y=rumpY+.018,z=-.192+.019*sit;
    const uplift=walk*(.78+petEase*.25);
    const tailSlope=sit*(max(0,-slopeZ)+.5*max(0,s.side*pawSlopeX));
    for(let j=0;j<=N;j++){
      const u=j/N;
      const yaw=s.side*(.335+2.63*ease(u*1.22))*(1-uplift)+.28*sin(t*1.54+phase-u*3.15)+.93*walk*sin(u*1.23)+arch*(.763+.225*call)*sin(t*7.389+phase-u*3.24)*u;
      const angle=clamp(-.599+tailSlope*(1-u)+.683*ease(u*1.82)+uplift*(1.376+.41*sin(u*4))+.19*u*sin(t*3.27+phase-u*3),-1.1,1.33);
      const dir=y<.044?max(.066,angle):angle;
      const tailPart=r[tail[j]];
      tailPart.position.set(x,y,z);tailPart.rotation.set(dir,-yaw,0,'YXZ');
      x+=.035*cos(dir)*sin(yaw);y+=.035*sin(dir);z-=.035*cos(dir)*cos(yaw);
    }
    if(loved===s.i&&pet){
      for(let i=0;i<hearts.length;i++){
        const h=hearts[i],age=3.4-s.petLeft-.5*i;
        if(age<0||age>1.14)continue;
        const f=age/1.14,sw=(i%2?1:-1)*(.143+.085*f)+.018*sin(f*5+phase);
        const size=.049*ease(f*5)*ease((1-f)*5);
        h.visible=true;
        h.position.set(s.x+sw*cos(s.yaw)+headZ*sin(s.yaw),foot+(headY+.049)*s.size+f*.215,s.z-sw*sin(s.yaw)+headZ*cos(s.yaw));
        if(ctx.camera)h.quaternion.copy(ctx.camera.quaternion);else h.rotation.set(0,s.yaw,0);
        h.rotateZ(sw*1.76);h.scale.setScalar(size);
        h.material.opacity=.99*ease((1-f)*3);
      }
    }
  }

  const frustum=new T.Frustum(),vp=new T.Matrix4(),test=new T.Sphere(new T.Vector3(),.82);
  B.tick((elapsed,dt,ctx)=>{
    poseFrame++;
    localCats.length=0;
    catGroup.visible=!ctx.indoor;
    if(!catGroup.visible)return;
    shadows.count=0;
    const fill=(ctx.night||0)*.006;
    furMaterial.emissive.setRGB(fill,fill*.78,fill*.72);
    for(const h of hearts)h.visible=false;
    const cam=ctx.camera,checkCamera=cam&&cam.isCamera;
    if(checkCamera){
      cam.updateMatrixWorld();
      frustum.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    }
    const delta=clamp(dt,0,.105);
    // In third person the camera can be several metres behind the hand.
    // React to the actual person while retaining camera-based LOD and culling.
    const actor=ctx.person;
    const crouch=!!ctx.crouch||actor?.action==='crouch';
    const person=actor&&Number.isFinite(actor.x+actor.y+actor.z)?
      {x:actor.x,z:actor.z,h:actor.y+(crouch?1.16:1.63),crouch}:ctx;
    // Other residents continue to be present in free roam. During a close
    // two-cat portrait, keep a curious third resident out of the lens.
    const focused=dispute&&abs(ctx.h-B.floor(dispute.site.ax,dispute.site.az))<.98&&
      (dispute.site.ax-ctx.x)**2+(dispute.site.az-ctx.z)**2<4.92**2;
    for(const s of states){
      if(dispute&&(s.i===dispute.other||focused&&s!==dispute.lead&&
           (s.x-dispute.site.ax)**2+(s.z-dispute.site.az)**2<5.5**2)){
        if(s.model)s.model.obj.visible=false;continue;
      }
      const dx=ctx.x-s.x,dz=ctx.z-s.z,d2=dx*dx+dz*dz;
      // Walking away from a map greeting must release the close mesh.
      if(portrait===s.i&&d2>12*12)portrait=-1;
      const photo=!s.debate&&portrait===s.i;
      s.petLeft=max(0,s.petLeft-delta);
      if(!photo&&d2>51*51){
        if(s.model)s.model.obj.visible=false;
        if(s.wasNear){
          s.x=s.homeX;s.z=s.homeZ;s.speed=0;s.wasNear=false;
          if(s.bedYaw!=null){
            s.yaw=s.bedYaw;s.sit=1;s.loaf=s.stand=s.look=s.pitch=s.stretch=s.inspect=0;
          }
        }
        continue;
      }
      const y=B.floor(s.x,s.z);s.footY=y;
      const distance2=d2+(ctx.h-y-.26)**2;
      const px=person.x-s.x,pz=person.z-s.z,range=px*px+pz*pz;
      if(!s.debate&&(photo||range+(person.h-y-.26)**2<14**2)){
        s.wasNear=true;
        move(s,elapsed,delta,person,px,pz,sqrt(range),photo);
      }
      localCats.push({x:s.x,z:s.z});
      test.center.set(s.x,y+.31,s.z);
      const visible=photo||distance2<48**2&&(!checkCamera||frustum.intersectsSphere(test));
      if(!visible){if(s.model)s.model.obj.visible=false;continue}
      const close=photo||distance2<(s.model&&s.model.close?7.6:6.8)**2;
      if(!s.model)make(s,close);
      if(s.model.close!==close){
        s.model.mesh.geometry=template(s.kind,close);
        s.model.close=close;
      }
      s.model.obj.visible=true;
      pose(s,elapsed,ctx,photo);
    }
    if(dispute){
      const s=visitor;
      if(!s.model)make(s,true);
      s.model.obj.visible=true;
      localCats.push({x:s.x,z:s.z});
      pose(s,elapsed,ctx,false);
    }
    for(const p of doorsteps){
      if((p.x-ctx.x)**2+(p.z-ctx.z)**2>19**2)continue;
      test.center.set(p.x,p.y,p.z);
      if(!checkCamera||frustum.intersectsSphere(test))contact(p.x,p.y+.002,p.z,p.yaw,p.w,p.d,p.rx,p.rz);
    }
    shadows.visible=shadows.count>0;
    if(shadows.visible){
      const attr=shadows.instanceMatrix;
      attr.clearUpdateRanges();attr.addUpdateRange(0,16*shadows.count);
      attr.needsUpdate=true;
    }
  });
  return {pet,loc,focus,temper,duet};
}

// Keep the portrait orbit clear of nearby hedges, rails and small shelters.
// Walkability is a poor proxy here: clipped shrubs can be decorative, and a
// walk-blocking rail need not cover the cat's face. Cache only local surfaces
// while the player is visiting this stationary resident.
function kittyBackdrop(x,y,z){
  const triangles=[],center=V3(x,y,z),a=V3(),b=V3(),c=V3(),instance=mat4();
  function collect(g,m,taper=0){
    const p=g.attributes.position,index=g.index?.array;
    function corner(out,j){
      out.fromBufferAttribute(p,index?index[j]:j);
      // Use the same rim as the surface and depth shaders. A merged
      // post's conservative cylinder could otherwise reject a clear ray.
      if(taper){
        const radius=1-max(0,out.y*.1*taper);
        out.x*=radius;out.z*=radius
      }
      out.applyMatrix4(m).sub(center)
    }
    for(let j=0;j<(index?index.length:p.count);j+=3){
      corner(a,j);corner(b,j+1);corner(c,j+2);
      if(max(a.y,b.y,c.y)<.18||min(a.y,b.y,c.y)>1.03||
         max(a.x,b.x,c.x)<-2.12||min(a.x,b.x,c.x)>2.12||
         max(a.z,b.z,c.z)<-2.12||min(a.z,b.z,c.z)>2.12)continue;
      triangles.push(a.clone(),b.clone(),c.clone());
    }
  }
  const ball=new T.Sphere(),scope=new T.Sphere(V3(x,y+.5,z),2.18);
  for(const {obj:o,lod,x:u,y:h,z:v,r} of savedMeshes){
    if(lod===5||lod===7||(u-x)**2+(h-y-.5)**2+(v-z)**2>(r+2.18)**2)continue;
    const g=o.geometry;
    if(o.material.transparent||o.userData.borrowable||g.isInstancedBufferGeometry)continue;
    if(!o.isInstancedMesh){collect(g,o.matrixWorld);continue}
    if(!g.boundingSphere)g.computeBoundingSphere();
    for(let j=0;j<o.count;j++){
      o.getMatrixAt(j,instance);
      if(ball.copy(g.boundingSphere).applyMatrix4(instance).intersectsSphere(scope))
        collect(g,instance,g.attributes.taper?.getX(j));
    }
  }
  return {x,y,z,triangles};
}
function frameKitty(m,x,y,z,d){
  let q=m.backdrop;
  if(!q||q.x!==x||q.y!==y||q.z!==z)q=m.backdrop=kittyBackdrop(x,y,z);
  if(q.turn!==m.turn||q.tilt!==m.tilt||q.d!==d){
    const point=V3(),eye=V3(),ray=new T.Ray(),tris=q.triangles;
    const targets=[V3(-.062,.357,.226),V3(.062,.357,.226),V3(0,.285,.126),V3(0,.238,.126)];
    function clear(turn){
      // A shorter arm changes the line from the face to the eye. Check the
      // result again, especially on narrow screens looking past two hedges.
      let ratio=1;
      for(let pass=0;pass<3;pass++){
        eye.set(ratio*(.045+d*sin(turn)),.27+ratio*(.123+m.tilt*.66),ratio*d*cos(turn));
        let nearest=1;
        for(const from of targets){
          ray.origin.copy(from);ray.direction.subVectors(eye,from);
          const length=ray.direction.length();ray.direction.normalize();
          for(let j=0;j<tris.length;j+=3){
            if(!ray.intersectTriangle(tris[j],tris[j+1],tris[j+2],false,point))continue;
            const t=from.distanceTo(point);
            if(t>.04&&t<length)nearest=min(nearest,(t-.061)/length);
          }
        }
        if(nearest===1)break;
        ratio*=nearest;
        if(ratio*d<.46)break;
      }
      return ratio;
    }
    let turn=m.turn,ratio=tris.length?clear(turn):1;
    // A wandering cat can stop against a wall. Only seek another angle
    // when even a close-up cannot fit, without changing the player's input.
    for(let j=1;j<=20&&d*ratio<.46;j++){
      for(const s of [-1,1]){
        const a=m.turn+s*j*.21;
        if(abs(a)>2.01)continue;
        const r=clear(a);
        if(r>ratio){ratio=r;turn=a}
        if(d*ratio>=.46)break;
      }
    }
    q.turn=m.turn;q.tilt=m.tilt;q.d=d;q.angle=turn;q.ratio=max(.22,ratio);
  }
  const t=q.ratio,a=q.angle;
  if(t===1)gaze(x+.045+d*sin(a),y+.393+m.tilt*.66,z+d*cos(a),x,y+.27,z,36);
  // Preserve the framing as the eye moves in. Nudge the target toward the
  // muzzle so its whiskers still fit on portrait phone screens.
  else gaze(x+t*(.045+d*sin(a)),y+.27+t*(.123+m.tilt*.66),z+t*d*cos(a),x,y+.27,z+.061*(1-t),
    360/PI*atan2(Math.tan(PI/10),t));
}

// A pattern is sewn once, then stamped into the existing campus tiles.
// Shared rings keep the doorway round even at the two ends of the cut.
function shelterPanels(){
  const layers=[];
  function sew(rows,material=MM.fleece,closed=true,layer=0){
    const {position,finish,index}=layers[layer]??={position:[],finish:[],index:[]};
    function vertex([x,y,z,c,gain=1]){
      position.push(x,y,z);
      const [r,g,b]=rgb(c);
      finish.push(min(255,round(r*gain)),min(255,round(g*gain)),min(255,round(b*gain)),material);
      return position.length/3-1;
    }
    let last;
    for(const row of rows){
      const ring=[];
      for(const p of row)ring.push(ring.length&&p===row[0]?ring[0]:vertex(p));
      if(last){
        const n=max(last.length,ring.length);
        for(let i=0;i<n-(closed?0:1);i++){
          const a=last[i%last.length],b=last[(i+1)%last.length];
          const d=ring[i%ring.length],e=ring[(i+1)%ring.length];
          if(a!==b)index.push(a,b,e);
          if(d!==e)index.push(a,e,d);
        }
      }
      last=ring;
    }
  }
  const loop=(n,f)=>Array.from({length:n},(_,i)=>f(TAU*i/n,i));
  const geometry=()=>layers.map(({position,finish,index})=>{
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(position,3));
    g.setAttribute('finish',new T.Uint8BufferAttribute(finish,4,true));
    g.setIndex(index);g.computeVertexNormals();
    return g;
  });
  return {sew,loop,geometry};
}

function catBedPattern(pumpkin){
  const {sew,loop,geometry}=shelterPanels();
  const count=28,mouth=[],detail=1;
  if(pumpkin){
    // Eight stuffed segments taper into a recessed crown. The front two
    // stop at a continuous oval instead of meeting at a triangular notch.
    const shell=[];
    function section(y,r,gap,c){
      const edge=.92*r/Math.SQRT2,depth=.992*sqrt(r*r-gap*gap);
      const row=[];
      for(let i=0;i<=32;i++){
        const j=min(i,32-i),side=i<=16?1:-1,a=TAU*i/32;
        const seam=(.5+.5*cos(8*a))**2;
        if(j<4){
          const t=j/4,fold=sin(PI*t);
          row.push([side*mix(gap,edge,t),y,mix(depth,edge,t)+.076*r*fold,c,.93+.083*fold]);
        }else{
          const rad=r*(1-.08*seam);
          row.push([rad*sin(a),y-.022*seam*smooth((y-.39)/.21),rad*cos(a),c,1-.157*seam]);
        }
      }
      if(!gap)row[32]=row[0];
      shell.push(row);
      return row;
    }
    shell.push([[0,-.034,0,'#763c27']]);
    section(-.032,.27,0,'#79391f');section(.004,.289,0,'#a44824');
    for(let i=0;i<=count/2;i++){
      const a=TAU*i/count,y=.294-.232*cos(a);
      const r=.402*sqrt(1-((y-.277)/.354)**2);
      const gap=i&&i<count/2?.235*sin(a):0;
      const row=section(y,r,gap,y<.084?'#da6d29':y<.15?'#f58930':y<.32?'#ffa234':y<.46?'#ffb03e':'#ffc054');
      mouth[i]=row[0];
      if(gap)mouth[count-i]=row[32];
    }
    section(.574,.23,0,'#ffb441');section(.604,.158,0,'#ffa43c');
    section(.612,.091,0,'#f28b29');section(.597,.058,0,'#bd6927');
    shell.push([[0,.588,0,'#884322']]);
    sew(shell,MM.plush,false);
    // A curved stalk, two soft folded leaves and a lighter midrib.
    sew([[.073,.587,0,'#697134'],[.047,.615,0,'#90a049'],[.034,.653,.003,'#85a151'],
      [.031,.691,.017,'#648544'],[.028,.708,.031,'#41643f'],[.019,.712,.032,'#a0b452']]
      .map(([r,y,x,c])=>loop(10,a=>[x+r*sin(a),y-.012*sin(a),r*cos(a),c]))
      .concat([[[.031,.712,0,'#bfcc75']]]));
    for(const s of [-1,1]){
      const leaf=Array.from({length:10},(_,i)=>{
        const t=i/9,f=sin(PI*t),x=.011+s*(s<0?.224:.157)*t;
        const z=.02+(s<0?.102:.061)*t,y=.656+(s<0?.045:-.058)*t+.069*f;
        return [-1,-.49,-.066,0,.066,.49,1].map(u=>{
          const w=u*(.002+.074*f);
          return [x-s*w*.45,y-.76*w-.41*abs(w)-.008*f*u*u,z+.84*w,
            !u?'#ebcd6e':abs(u)<.12?'#789c45':u<0?'#739f52':'#4f8a4f',.86+.16*f];
        });
      });
      sew(leaf,MM.fleece,false,detail);
    }
    // Curl a short green tendril around the stem, above the snow line.
    const vine=Array.from({length:15},(_,i)=>{
      const t=i/14,a=t*TAU*1.12,r=.046-.034*t;
      const x=.031+r*sin(a),y=.731-r*cos(a),z=.011+.034*t;
      return loop(6,b=>{
        const w=.008-.004*t;
        return [x+w*sin(b)*sin(a),y-w*sin(b)*cos(a),z+w*cos(b),'#8fab4d',.9+.1*cos(b)];
      });
    });
    sew(vine,MM.fleece,true,detail);
  }else{
    // A gently flattened cross section lets the tunnel settle on the
    // grass. Compress the pile at the seam behind the two ears.
    const arch=(r,lo,hi,z,c)=>loop(count,a=>{
      const sn=sin(a),cs=cos(a),base=cs>0;
      const x=r*(base?Math.sign(sn)*pow(abs(sn),.62):sn);
      const y=.266+(base?(lo-.266)*pow(cs,lo<.03?.405:.62):(.266-hi)*cs);
      return [x,y,z,c,.69+.31*smooth(y/.19)];
    });
    mouth.push(...arch(.267,.049,.516,.323,'#f0a096'));
    sew([mouth,arch(.31,-.008,.554,.309,'#ffbcac'),arch(.337,-.035,.567,.27,'#f59485'),
      arch(.343,-.039,.574,.219,'#e88074'),arch(.341,-.043,.57,.202,'#c3635e'),
      arch(.352,-.043,.581,.179,'#f69885'),arch(.354,-.043,.584,-.222,'#ffafa0'),
      arch(.339,-.039,.574,-.292,'#e58b80'),arch(.305,-.019,.549,-.327,'#d87d70'),
      arch(.272,.03,.519,-.335,'#ffac93'),[[0,.275,-.339,'#e27c74']]],MM.plush);
  }
  // An unbroken fleece welt rolls into the opening. Warm, occluded
  // colours recede into the lining, with no snow reaching the pillow.
  const center=pumpkin?.294:.266;
  const surround=(scale,depth,c)=>mouth.map(([x,y,z])=>[x*scale,center+(y-center)*scale,z+depth,c]);
  const inner=surround(.776,-.036,'#b6654e');
  const chamber=(rx,ry,z,c)=>loop(count,a=>{
    const y=cos(a);
    return [rx*sin(a),.285-ry*(y>0?pow(y,.63):y),z,c];
  });
  sew([surround(1,0,pumpkin?'#ef8534':'#b85850'),surround(.971,.017,pumpkin?'#ffc464':'#fcada1'),
    surround(.941,.032,'#ffdea0'),surround(.875,.041,'#fff5d7'),
    surround(.81,.031,'#fff1d9'),surround(.772,.009,'#f7c19a'),inner,
    chamber(.249,.222,.187,'#b9745b'),chamber(.267,.231,-.087,'#925447'),
    chamber(.181,.162,-.217,'#814241'),[[0,.283,-.282,'#673941']]]);
  // Recessed centre, raised edge and contrasting piping, all in one mesh.
  sew([[.255,.048,'#90513d'],[.268,.075,'#cf7f66'],[.27,.096,'#ffce9f'],
    [.267,.104,'#ed9c77'],[.238,.126,'#fff0cb'],[.178,.13,'#ffdbaf'],
    [.106,.114,'#e8ad8c']].map(([r,y,c])=>loop(20,a=>{
      const k=1+.085*sin(2*a)**2;
      return [k*r*sin(a),y+.003*cos(6*a),.015+k*r*cos(a),c];
    }))
    .concat([[[0,.105,.018,'#cd8e75']]]),MM.fleece,true,detail);
  if(!pumpkin){
    for(const s of [-1,1]){
      // Sew the pink inset into the same rounded ear as the back.
      const ear=(r,z,c)=>loop(16,a=>{
        const u=-cos(a),w=sin(a)*(1-.52*u);
        return [s*(.195+r*(.024*u+.084*w)),.546+r*.13*u,z-.029*r*u,c];
      });
      sew([[[s*.195,.546,.103,'#b45758']],ear(.8,.118,'#e87f74'),ear(1,.169,'#ffb3a2'),
        ear(.96,.216,'#ffc4b0'),ear(.78,.247,'#ffe5c2'),ear(.65,.248,'#fff5d7'),
        ear(.56,.247,'#df766b'),[[s*.195,.546,.255,'#f7a694']]],MM.plush);
      // Gather the folds into a gold tie and let them flare below it.
      const folds=[[.498,.001,.251,'#ae534e'],[.447,.011,.24,'#dc746f'],[.388,.061,.24,'#ff9b88'],
        [.324,.117,.229,'#f99b8a'],[.272,.154,.222,'#dc736c'],[.261,.159,.22,'#ffd087'],
        [.246,.159,.22,'#fff0b6'],[.239,.155,.224,'#cf635e'],[.209,.133,.244,'#f59289'],
        [.185,.117,.247,'#ffd7b9']];
      sew(folds.map(([y,lo,hi,c],j)=>Array.from({length:13},(_,k)=>{
        const u=k/12,ripple=cos(4*PI*u),gather=smooth(abs(y-.254)/.084);
        return [s*mix(lo,hi,u),y+(j>7?.012*u+.004*ripple:0),
          .254+.052*sin(j*PI/10)+(.005+.011*gather)*ripple-.026*u,c,.922+.078*ripple];
      })),MM.fleece,false,detail);
    }
    // A little fabric bow pinned by one ear, with its folds tucked into
    // a soft, gold centre. Its back sits inside the front seam.
    const pin=(x,y,z,c)=>[-.198+x+.33*y,.522+y-.33*x,.284+z+.22*x,c];
    for(const s of [-1,1]){
      sew([[.005,.019,.006,'#ac4747'],[.027,.032,.025,'#ea6061'],
        [.062,.047,.03,'#fb776b'],[.073,.032,.02,'#d64f59']]
        .map(([x,r,d,c])=>loop(10,a=>pin(s*x,r*sin(a),d*cos(a)+.27*sin(a)**2*x,c)))
        .concat([[pin(.076*s,0,0,'#b44552')]]),MM.fleece,true,detail);
    }
    sew([[-.024,.012,'#bc5a43'],[-.009,.026,'#ed974c'],[.014,.027,'#ffcc66'],
      [.029,.019,'#ffe394']].map(([z,r,c])=>loop(10,a=>pin(r*sin(a),1.07*r*cos(a),z,c)))
      .concat([[pin(0,0,.035,'#fff4aa')]]),MM.fleece,true,detail);
  }
  return geometry();
}

// Cut both sides of the front board and its bevel from the same curve.
// Keep the rose quilt and water bowl on the closer detail band.
function catHousePattern(wall){
  const {sew,loop,geometry}=shelterPanels();
  const quilt=1,bowl=2;
  // Each station describes the inner edge and its matching cut in the wall.
  const profile=[[0,.125,0,.099],[.068,.134,.074,.108],[.131,.157,.147,.134],
    [.17,.192,.193,.173],[.186,.236,.214,.229],[.188,.288,.216,.294],
    [.181,.33,.208,.337],[.195,.382,.223,.385],[.195,.399,.221,.414],
    [.184,.407,.199,.432],[.166,.404,.158,.428],[.113,.369,.106,.397],
    [.062,.354,.058,.383],[0,.349,0,.378]];
  // One subdivision of the cheek and ear. Pin the centre of the sill
  // and the forehead so the mirrored halves meet without a gap.
  const arch=[profile[0]];
  for(let i=1;i<profile.length;i++){
    const a=profile[i-1],b=profile[i],c=profile[i+1];
    arch.push(a.map((v,k)=>(v+b[k])*.5),c?b.map((v,k)=>v*.75+(a[k]+c[k])*.125):b);
  }
  const tip=arch.reduce((i,p,j)=>p[3]>arch[i][3]?j:i,0);
  for(const s of [-1,1]){
    const side=p=>[s*.35,p[1],.304,wall],top=p=>[p[0],.508,.304,wall];
    const face=(a,b)=>s>0?[a,b]:[b,a];
    const edge=arch.map(([,,u,v])=>[u*s,v,.304,wall]);
    sew(edge.slice(0,tip+1).map(p=>face(p,side(p))),MM.wood,false);
    sew(edge.slice(tip).map(p=>face(p,top(p))),MM.wood,false);
    const p=edge[tip];
    sew([face(p,side(p)),face(top(p),top(side(p)))],MM.wood,false);
  }
  const rim=arch.concat(arch.slice(1,-1).reverse().map(([x,y,u,v])=>[-x,y,-u,v]));
  const cut=(t,z,c)=>rim.map(([x,y,u,v])=>[mix(u,x,t),mix(v,y,t),z,c]);
  sew([cut(0,.304,'#b67347'),cut(1,.318,'#fbbc78'),cut(1,.279,'#78412c')],MM.wood);
  // Tuck the quilt behind the sill, lifting the two outer edges.
  const binding=[[.265,.07,'#954249'],[.28,.134,'#ce726d'],[.282,.143,'#ffe6c0'],
    [.279,.151,'#f39882'],[.25,.168,'#f8ad98'],[.21,.174,'#ffa996'],[.164,.159,'#dc867a'],
    [.013,.146,'#c66562'],[-.208,.17,'#dc8478'],[-.279,.156,'#aa5753']];
  sew(binding.map(([z,y,c],j)=>Array.from({length:7},(_,i)=>{
    const u=(i-3)/3,fold=.005*cos(PI*u*2+.34*j);
    return [.318*u,y+(j ? .027*u*u+fold : 0),z-(z>0?.048*u**4:0)+fold,c,.99-.19*u*u];
  })),MM.fleece,false,quilt);
  const section=[[.049,-.024,'#294e56'],[.051,.004,'#427578'],[.064,.049,'#7cc1ba'],
    [.06,.059,'#fff7cf'],[.052,.058,'#fff1c1'],[.048,.043,'#377479']];
  const ring=([r,y,c])=>loop(16,a=>[r*sin(a),y,r*cos(a),c]);
  sew(section.map(ring),MM.metal,true,bowl);
  sew([ring([.048,.043,'#8dd2db']),[[0,.043,0,'#cff1f0']]],MM.glass,true,bowl);
  return geometry();
}

function appendCatPanel(b,g,lod){
  const key=batchKey(b.x,b.z)+'/'+lod;
  if(!triBatches.has(key))triBatches.set(key,new CampusFaces(lod));
  triBatches.get(key).appendSurface(b,g);
}

function softCatBed(b,pumpkin,patterns=new Map()){
  if(!patterns.has(pumpkin))patterns.set(pumpkin,catBedPattern(pumpkin));
  // Keep the silhouette and the opening at a distance. Pillows, folds
  // and stitching share the shorter range used for the wooden trim.
  patterns.get(pumpkin).forEach((g,i)=>appendCatPanel(b,g,i?2:forcedLOD));
}
// Small volunteer shelters. Position them before scenery is committed so that
// the sloped paving, planting mask, shoe contact and actor exclusion agree.
function campusCatShelters(B){
  if(typeof makeCats!=='function')return [];
  const houses=[],spots=makeCats(),patterns=new Map();
  function shelter(b,roof,style){
    if(style){
      const pumpkin=style==='pumpkin';
      b.block(0,0,pumpkin?.704:.688,.698);
      b.clear(0,.12,1.06,1.28);
      softCatBed(b,pumpkin,patterns);
      return;
    }
    const cream='#f4efdd',wall='#f3d5aa',trim='#38545c',wood='#a56842';
    const jade=roof==='#586765'?'#83958a':'#62a39d',saved=forcedLOD;
    b.block(0,0,.709,.611);b.clear(0,0,.98,.95);
    try{
      // The siding, roof and doorway share one distance band. The arch is
      // cut from the front panel, with a bevel and a darker sawn return.
      forcedLOD=1;
      b.box(0,-.052,0,.681,.121,.592,'#644938',0,'wood');
      b.box(0,.038,0,.712,.072,.619,wood,0,'wood');
      b.box(0,.282,-.291,.695,.453,.031,'#ae754d',0,'wood');
      b.box(0,.506,0,.708,.017,.612,'#865940',0,'wood');
      b.box(0,.7505,0,.052,.055,.735,roof,0,'wood');
      b.face([[-.35,.508,.304],[.35,.508,.304],[0,.739,.304]],wall,'wood');
      b.face([[.35,.508,-.304],[-.35,.508,-.304],[0,.739,-.304]],'#dfa872','wood');
      b.face([[-.35,.067,.304],[.35,.067,.304],[.35,.099,.304],[-.35,.099,.304]],wall,'wood');
      if(!patterns.has('wood'))patterns.set('wood',catHousePattern(wall));
      const [door,quilt,bowl]=patterns.get('wood');
      appendCatPanel(b,door,forcedLOD);
      for(const s of [-1,1]){
        b.box(s*.333,.282,.004,.036,.454,.607,'#e4b681',0,'wood');
        b.beam([s*.012,.742,0],[s*.419,.473,0],.682,.037,roof,'roof');
      }
      forcedLOD=2;
      b.face([[-.318,.07,-.271],[.318,.07,-.271],[.318,.503,-.271],[-.318,.503,-.271]],'#744939','wood');
      appendCatPanel(b,quilt,forcedLOD);
      // Recessed joints in the siding, capped end grain and raised seams
      // on the painted roof. End posts hide all four board terminations.
      const tack=(x,y,z)=>b.face(Array.from({length:6},(_,i)=>
        [x+.0045*cos(PI*i/3),y+.0045*sin(PI*i/3),z]),'#eab562','metal');
      for(const s of [-1,1]){
        b.face([[s*.312,.071,-.274],[s*.312,.071,.293],[s*.312,.502,.293],[s*.312,.502,-.274]],'#a66d48','wood');
        for(const y of [.17,.28,.39]){
          b.face([[s*.354,y,-.285],[s*.354,y,.285],[s*.354,y+.005,.285],[s*.354,y+.005,-.285]],'#a86d43','wood');
        }
        // A single paw branded into the third plank.
        for(const [y,z,h,w] of [[.319,0,.018,.027],[.343,-.033,.012,.009],[.343,.033,.012,.009],
          [.36,-.012,.014,.01],[.36,.012,.014,.01]]){
          b.face(Array.from({length:8},(_,i)=>[s*.355,y+h*cos(PI*i/4),.116+z+w*sin(PI*i/4)]),'#a46741','wood');
        }
        for(const e of [-1,1]){
          b.box(s*.333,.283,e*.293,.044,.447,.046,'#c98b54',0,'wood');
          b.beam([s*.012,.74,e*.344],[s*.416,.475,e*.344],.041,.039,roof,'wood');
          b.beam([s*.008,.765,e*.151],[s*.413,.497,e*.151],.015,.014,jade,'wood');
          const z=e*.367;
          b.face([[s*.026,.727,z],[s*.408,.476,z],[s*.408,.468,z],[s*.026,.719,z]],jade,'wood');
        }
        b.box(s*.273,.264,.31,.069,.305,.015,wood,0,'wood');
        b.face([[s*.244,.121,.32],[s*.302,.121,.32],[s*.302,.407,.32],[s*.244,.407,.32]],cream,'flat');
        for(const y of [.127,.401]){
          b.face([[s*.244,y-.004,.323],[s*.302,y-.004,.323],[s*.302,y+.004,.323],[s*.244,y+.004,.323]],jade,'flat');
          tack(s*.273,y,.325);
        }
        b.sign(s*.273,.264,.326,.029,.251,s<0?'招财进宝':'好事成双',trim,null,0,'kai');
      }
      b.box(0,.506,.305,.706,.02,.027,'#c58e5b',0,'wood');
      b.box(0,.449,.31,.221,.071,.016,wood,0,'wood');
      b.face([[-.104,.419,.32],[.104,.419,.32],[.104,.479,.32],[-.104,.479,.32]],cream,'flat');
      b.sign(0,.449,.323,.163,.047,'请勿惊扰','#44585c',null,0,'kai');
      const diamond=(r,z)=>[[0,.607+r,z],[-r,.607,z],[0,.607-r,z],[r,.607,z]];
      const rim=diamond(.097,.304),tile=diamond(.089,.313);
      for(let i=0;i<4;i++)b.face([rim[i],rim[(i+1)%4],tile[(i+1)%4],tile[i]],wood,'wood');
      b.face(tile,cream,'flat');
      for(const s of [-1,1]){
        tack(s*.094,.449,.322);
        b.face([[s*.084,.607,.316],[s*.064,.624,.316],[s*.064,.59,.316]],jade,'flat');
      }
      b.sign(0,.608,.319,.078,.082,'喵','#3c5867',null,0,'kai');
      // Glazed bowl with a rolled cream rim, a recessed waterline and
      // a foot sunk below the slope. Use the same batch as the woodwork.
      const x=.389,z=.374,base=clamp(b.floor(x,z),-.054,.018);
      appendCatPanel(b.frame(x,z,0,base),bowl,forcedLOD);
    }finally{forcedLOD=saved}

  }
  for(const i of [2,5,7,10,14,17,22]){
    const p=spots[i];if(!p)continue;
    for(const [dx,dz] of [[-.87,-.925],[.89,-1.034],[-1.46,-.52],[1.49,-.64],[.28,-1.495]]){
      const x=p.x+dx,z=p.z+dz;
      if(!B.free(x,z,.673)||isRoad(x,z,.94)||overlaps(waters,x,z,.95))continue;
      if(interacts.some(q=>(q.x-x)**2+(q.z-z)**2<12))continue;
      if(planting.at(x,z).some(q=>(q.x-x)**2+(q.z-z)**2<1.74**2))continue;
      const h=[B.floor(x,z),B.floor(x+.369,z),B.floor(x-.369,z),B.floor(x,z+.364),B.floor(x,z-.367)];
      if(Math.max(...h)-Math.min(...h)>.067||Math.abs(h[0]-B.floor(p.x,p.z))>.12)continue;
      const a=dx<0?.311:-.394;
      const f=B.frame(x,z,a,Math.max(...h)-.013);
      shelter(f,i%3===2?'#586765':'#367579');
      houses.push({id:i,x,z,y:f.y,yaw:a});
      break;
    }
  }
  // Keep the residents' home and portrait axis clear. The two pairs are
  // staggered on the lawns by the music fountain and Lingxi Library.
  const beds=[
    [9,1.04,-1.4,.19,'arch'],[9,2.19,-1.06,-.38,'pumpkin'],
    [26,-2.054,-1.116,.42,'arch'],[26,-.907,-1.423,.19,'pumpkin'],
    [15,-.555,-1.79,.57,'arch'],[23,.82,-1.39,-.31,'pumpkin'],
    [36,-2.17,-.84,.73,'pumpkin']
  ];
  for(const [id,dx,dz,yaw,style] of beds){
    const cat=spots[id];if(!cat)continue;
    const x=cat.x+dx,z=cat.z+dz;
    if(!isGrass(x,z)||isRoad(x,z,1.75)||!B.free(x,z,.63)||overlaps(waters,x,z,.74))continue;
    if(interacts.some(q=>dist2(q.x,q.z,x,z)<12)||planting.at(x,z).some(q=>dist2(q.x,q.z,x,z)<1.24**2))continue;
    const y=B.floor(x,z);
    if(abs(y-B.g(x,z))>.015||rectAt(x,z,.69,.69,yaw).some(([u,v])=>abs(B.floor(u,v)-y)>.054))continue;
    shelter(B.frame(x,z,yaw,y),null,style);
    houses.push({id,x,z,y,yaw,style});
  }
  return houses;
}
