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
  const white=rgb(0xfff8eb),ink=rgb(0x262029),black=rgb(0x121323),
        pink=rgb(0xeb867f),shyPink=rgb(0xc5796e),whisker=rgb(0xffedce),glint=rgb(0xffffff);
  const coats=[
    [0xed9b48,0xb65c21,0xffefcc,0x83af60,0xc66e34],
    [0xfff5e7,0x302e35,0xfff5e7,0xd8a149,0xe68f34],
    [0x383744,0x282935,0xfff4e6,0xb7bd59,0xfff4e6],
    [0x9b8060,0x49392f,0xf8dfb8,0x87af65,0xb99667],
    [0x383442,0x24222d,0x59525b,0xf6b544,0x47434e],
    [0xfffbf2,0xe9e1d8,0xfffcf7,0x5db4d9,0xf7efde],
    [0x443337,0x291f24,0xe6a85f,0xd9ac55,0xd48638],
    [0xeedcc4,0x685253,0xffefdb,0x579ecc,0x937871]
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
    furMaterial.customProgramCacheKey=()=>'dut-cats-2';
    furMaterial.onBeforeCompile=(shader,renderer)=>{
      light(shader,renderer);
      campusJoints.shader(shader);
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
        }else if(bone==${lids[0]}.||bone==${lids[1]}.||bone==${tongue}.||bone==${jaw}.){
          coatMix.y=0.;
        }else if(bone==${hip}.||bone>=${tail[0]}.){
          coatUV=vec4(p.x*(.79+1.01*p.y),p.z-.71*p.y,p.y-.36*p.z,p.z-.3*p.x);
          coatMix.x=smoothstep(.3,.92,abs(normal.x));
        }
        coatUV*=vec4(1.46,.413,1.46,.413);
      `);
      shader.fragmentShader=vary+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float portrait=1.-smoothstep(1.4,13.,dot(vViewPosition,vViewPosition));
        if(portrait>0.&&uReflection<.5){
          vec3 viewRay=normalize(vViewPosition);
          float rim=1.-clamp(dot(normal,viewRay),0.,1.);
          if(coatMix.y<-.5){
            // A moving soft reflection on the cornea. The small fixed
            // highlights and the dark ring still read at viewing distance.
            vec3 r=reflect(-viewRay,normal);
            float window=smoothstep(.03,.61,r.y+.19*r.x*r.x)*(1.-smoothstep(.52,1.,r.y));
            outgoingLight+=vec3(.038,.052,.073)*portrait*(.64*window+.24*rim*rim)*(1.-.72*uNight);
          }else if(coatMix.y>0.){
            vec2 a=texture2D(uGrain,coatUV.xy).rg;
            vec2 b=texture2D(uGrain,coatUV.zw).rg;
            vec2 tips=mix(a,b,coatMix.x)-.5;
            float down=portrait*coatMix.y;
            float glancing=rim*rim*(1.-.69*uNight);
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
  const templates=new Map();

  function template(kind,close){
    const key=kind*2+Number(close);
    if(templates.has(key))return templates.get(key);
    const pos=[],norm=[],idx=[],cols=[],skin=[],weights=[];
    const [base,shade,bib,iris,red]=coats[kind],long=kind===7;
    // Only 34 joints and two influences per point. Pair the quantized
    // weights so they still sum to exactly one after normalization.
    function vertex(k,x,y,z,nx,ny,nz,col,f=0,k2=0){
      const p=bind[k],j=pos.length/3,d=1/(sqrt(nx*nx+ny*ny+nz*nz)||1);
      pos.push(x+p[0],y+p[1],z+p[2]);norm.push(nx*d,ny*d,nz*d);
      cols.push(col[0],col[1],col[2]);skin.push(k,k2,0,0);
      const w=Math.round(f*65535);weights.push(65535-w,w,0,0);return j;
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
        const pole=(!j&&bottom)||(j===m&&top),first=pos.length/3;
        for(let i=0;i<(pole?1:n);i++)emit(j/m,TAU*i/n,j);
        if(!j)continue;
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
        const first=pos.length/3,t=j/segments,inv=1-t;
        const x=p[0]*inv*inv+2*q[0]*inv*t+r[0]*t*t,y=p[1]*inv*inv+2*q[1]*inv*t+r[1]*t*t,z=p[2]*inv*inv+2*q[2]*inv*t+r[2]*t*t;
        const vx=(q[0]-p[0])*inv+(r[0]-q[0])*t,vy=(q[1]-p[1])*inv+(r[1]-q[1])*t;
        const w=radius*(1+(tip-1)*t),a=atan2(vy,vx);
        for(let i=0;i<sides;i++){
          const b=i*TAU/sides,nx=-sin(a)*cos(b),ny=cos(a)*cos(b),nz=sin(b);
          vertex(k,x+nx*w,y+ny*w,z+nz*w,nx,ny,nz,c);
        }
        if(j)row(first-sides,sides);
      }
    }
    function spot(x,y,z){
      return sin(5.36*x+1.8*y-1.2*z)+.8*cos(5.4*z+3.1*x-2.4*y)+.2*sin(10*x+9*y+2*z);
    }
    // Pigment fades continuously across each boundary. The same coat-space
    // field is sampled on both levels of detail, independent of pose.
    const fade=(d,w)=>ease(.5+d/w);
    const bibCol=kind===6?base:bib;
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
      else if(long)c=blend(base,red,clamp(.18*(island+.3)+y*.24));
      else{
        // Curved mackerel stripes taper towards the belly and join a
        // darker dorsal stripe. Follow the skin as the cat turns.
        const stripe=cos(z*18.4+x*1.04+2.81*y*y+island*.64+.54*sin(5*y+3*z));
        const ridge=fade(y-.54,.21)*fade(.137-abs(x),.16);
        const tabby=fade(stripe-.39+.21*y,1.16)*fade(y+.27+.145*island,.53);
        c=blend(base,shade,max(.89*tabby,.65*ridge));
      }
      const chin=z-.56-.23*y-.85*x*x;
      const bibMask=max(fade(-.493+.092*cos(z*3)-y,.255),fade(chin+.037*sin(24*x+z),.25));
      return blend(c,bib,bibMask);
    }
    function faceColor(x,y,z) {
      const island=spot(x,y,z),u=abs(x),front=fade(z-.21,.42);
      const chin=fade(-.50+.25*z-y+.046*island,.18);
      let c;
      if(kind===4)c=blend(base,shade,clamp((.3-y)*.57));
      else if(kind===5)c=blend(base,shade,clamp(-y*.74));
      else if(kind===6)c=blend(blend(base,bib,fade(-.73-y,.17)),red,
        fade(spot(1.49*x,1.46*y,1.3*z)+x*.5-.24,.74));
      else if(long){
        const d=1.07*x*x+.86*(y+.23)**2;
        c=blend(shade,base,ease((d-.135)*1.88+.064*island));
      }else{
        if(kind===1)c=blend(red,shade,fade(x-.074-.066*island,.16));
        else if(kind===2)c=blend(base,bib,fade(-.26+.12*island-y,.17));
        else{
          // Paired tabby strokes fork around the brow, then curve down
          // along the cheek. Leave the bridge and eye sockets clear.
          const brow=fade(y-.273-.151*ease((u-.18)*4.5),.25);
          const stripe=cos(21*u+1.32*y+1.08*sin(4.4*y)+.22*island);
          const cheek=cos(y*25+3.8*u+1.83*z+.43*island);
          const bands=fade(cheek-.21,1.24)*fade(u-.639,.24)*fade(.172-y,.14)*fade(z-.07,.31);
          c=blend(base,shade,.78*max(bands,brow*fade(stripe-.24,1.13)));
        }
        const blaze=fade(.101-.24*y+.021*island-u,.15)*fade(z-.53,.16);
        c=blend(c,bib,max(chin,blaze));
      }
      // Soft folds at the inner ear and a lighter lower lid. Keep the
      // painted highlights on the cheek as the actual eye blinks.
      const socket=((u-.389)/.253)**2+((y-.044)/.274)**2;
      const rim=front*fade(1.57-socket,1.12)*fade(socket-.91,.48);
      const fold=fade(y-.60,.29)*fade(u-.41,.3)*fade(.52-z,.4);
      const warm=kind===4||kind===6?.056:.128;
      c=blend(c,bib,warm*rim*fade(.096-y,.21));
      return mul(c,.95+.069*y+.021*island-.17*fold-.106*rim*fade(y-.022,.21));
    }

    // One uninterrupted surface from rump to bib, skinned to both spine
    // joints. Place rings more densely on the flanks than at the poles.
    loft(close?48:18,close?40:16,(t,a)=>{
      const lat=(t-.5)*PI-.224*sin(TAU*(t-.5)),v=sin(lat),r=cos(lat),x=-sin(a)*r,y=cos(a)*r;
      const neck=max(v,0),ruff=long?.049:.013,bibDepth=long?.03:.013;
      const haunch=exp(-14*(v+.61)**2),shoulder=exp(-14*(v-.54)**2);
      const waist=exp(-24*(v+.147)**2);
      const w=.109+.022*v*v+.019*haunch+.009*shoulder+ruff*neck;
      const h=.106+.022*v*v+.009*haunch+.007*shoulder+bibDepth*neck-.007*waist;
      const dw=.044*v-.532*(v+.61)*haunch-.252*(v-.54)*shoulder+(v>0?ruff:0);
      const dh=.044*v-.252*(v+.61)*haunch-.196*(v-.54)*shoulder+(v>0?bibDepth:0)+.336*(v+.147)*waist;
      const nx=x/w,ny=y/h,nz=(v-nx*x*dw-ny*(.037+y*dh))/.219;
      const c=mul(bodyColor(x,y,v),.928+.16*y-.185*neck);
      vertex(hip,x*w,.022+.037*v+y*h,.096+.219*v,nx,ny,nz,c,ease((v+.76)/1.46),chest);
    });
    // Put more meridians through the face than the back of the skull.
    // The jaw tapers below the cheeks while the forehead stays broad.
    const snout=kind===6?red:long?rgb(0xd7bda9):bib;
    const pads=[[0,-.051,.101,.031,.017,bibCol],
      [-.018,-.036,.109,.031,.021,snout],[.018,-.036,.109,.031,.021,snout]];
    loft(close?80:36,close?38:20,(t,a)=>{
      a-=.49*sin(a);
      const lat=PI*(t-.5)+.08*sin(TAU*t),y=sin(lat),r=cos(lat),x=sin(a)*r,z=cos(a)*r;
      const taper=clamp((-.16-y)/.69),cheek=.084*exp(-7*(y+.28)**2);
      // The longer guard hairs fan out low on the cheek. Shape the
      // silhouette and its normal together, leaving the eye sockets clear.
      const plume=long?.107*exp(-8*(y+.367)**2):0;
      const lock=long?.894+.106*cos(22*y+3.1):0;
      const w=1+cheek-.092*ease(taper)+.011*y+plume*lock,d=1-.038*y;
      const dw=-14*(y+.28)*cheek+.8*taper*(1-taper)+.011
        -plume*(16*(y+.367)*lock+2.332*sin(22*y+3.1));
      const width=(long?.126:.121)*w,X=width*x,Y=.104*y;
      let Z=.101*z*d,nx=x/width,ny=(y-x*x*dw/w+.038*z*z/d)/.104,nz=z/(.101*d);
      let coat=faceColor(x,y,z);
      // Blend the chin and whisker pads into the skull as rounded
      // relief. Their normals follow the same blend as their heights.
      if(z>.41&&y<.05&&abs(x)<.59)for(const [cx,cy,h,rx,ry,col] of pads){
        const u=(X-cx)/rx,v=(Y-cy)/ry,top=h-.015*(u*u+v*v);
        const mix=clamp(.5+(top-Z)/.012);
        if(mix){
          Z+=(top-Z)*mix+.006*mix*(1-mix);
          nx=nx*(1-mix)/nz+mix*.03*u/rx;ny=ny*(1-mix)/nz+mix*.03*v/ry;nz=1;
          coat=blend(coat,mul(col,.95+.084*v),mix);
        }
      }
      vertex(head,X,Y,Z,nx,ny,nz,coat);
    });

    const earPink=rgb(0xffc4aa),reflection=rgb(0x3d4659);
    const widths=[0,.010,.0135,.014,.0158,.0213,.024,.0251,.027,.0285,.0284];
    const heights=[0,.013,.018,.0185,.0194,.022,.0234,.0241,.0252,.0263,.0263];
    for(let j=0;j<2;j++){
      const s=j?1:-1,ear=ears[j],eye=eyes[j],lid=lids[j];
      const earBase=kind===1?(j?shade:red):kind===5?white:long?shade:base;
      // The raised rim returns to fur at the tip. The inner concha is
      // shaded toward its base, with two pale tufts along the lower fold.
      loft(close?28:12,close?16:8,(v,a)=>{
        const t=1-(1-v)**1.27,x=sin(a),z=cos(a),cx=s*(.03*t-.009),cz=-.014*t;
        if(!v||v===1){
          vertex(ear,cx,.127*t-.033,cz,0,v?1:-1,0,earBase);
          return;
        }
        const ring=sqrt(1-t*t),w=ring*(1-.455*t),dw=-.455*ring-t*(1-.455*t)/ring;
        const lower=clamp((t-.33)*4),upper=clamp((.965-t)*4.5);
        const hollow=ease(lower)*ease(upper),inset=max(0,(z-.445)/.555);
        const dh=24*lower*(1-lower)*ease(upper)-27*upper*(1-upper)*ease(lower);
        const depth=z-.51*hollow*inset*inset;
        const nx=x*(1-1.02/.555*hollow*inset)*.035/.049,nz=z;
        const ny=-(nx*(s*.03+x*.049*dw)+nz*(-.014+.035*(depth*dw-.51*w*dh*inset*inset)))/.127;
        const lip=fade(z-.39,.37)*fade(.746-z,.24)*hollow;
        const inside=blend(shyPink,earPink,ease((t-.493)*2.92));
        const c=blend(blend(earBase,bib,.24*lip),inside,hollow*fade(z-.712,.198));
        vertex(ear,cx+x*.049*w,.127*t-.033,cz+depth*.035*w,nx,ny,nz,c);
      });
      if(close){
        const tuft=blend(earBase,white,.49);
        stroke(ear,[s*.025,.027,.001],[s*.021,.041,.013],[s*.003,.049,.008],.0023,tuft,.12,5);
        stroke(ear,[s*.027,.032,.001],[s*.029,.046,.011],[s*.011,.059,.008],.00154,tuft,.12,5);
      }
      // Concentric rings model one convex cornea. The iris is shaded
      // under the upper lid, with a darker pupil edge and radial fibres.
      const eyeColor=kind===5&&j?rgb(0xd7a344):iris;
      const lens=(x,y)=>.01074-.0103*(x/.028)**2-.0115*(y/.026)**2+
        .08*s*x-.073*y-1.14*s*x*y+(long?.00081+.021*s*x:0);
      loft(close?40:14,10,(_,a,h)=>{
        const d=1-ease((h-2)/5),v=cos(a),u=sin(a);
        const x=widths[h]*u*(1-(.049+.056*d)*v*v)-.0013*s*d,y=heights[h]*v+.0012*d;
        const fibres=close?.125*sin(13*a+j)+.082*cos(17*a-.33*h):0;
        let c;
        if(h<3)c=blend(black,reflection,ease((y-.002)*84)*.73);
        else if(h>7)c=ink;
        else{
          const intensity=(1.06-.74*v+fibres)*(h===3?.46:h===7?.58:1);
          c=mul(eyeColor,intensity);
        }
        vertex(eye,x,y,h===10?-.007:lens(x,y),26.28*x-.08*s+1.14*s*y-(long?.021*s:0),34*y+.073+1.14*s*x,h===10?0:h===9?.31:1,c);
      },true,false);
      const shine=(x,y,r,power)=>ell(eye,x,y,lens(x,y)+r*.16,r,r*1.073,r*.406,mul(glint,power),9,6);
      shine(-.0069,.0106,.0054,1.9);
      if(close){
        shine(.0087,-.0071,.00226,1.59);
        shine(.0011,.0141,.00119,1.65);
      }
      // Slope the blink arc back into the cheek at both ends. The long
      // coat is wider at the outside corner of the eye.
      const eyelid=kind===4||kind===2||kind===1&&j?rgb(0x987973):ink;
      stroke(lid,[-s*.023,-.002,-.0021],[0,.018,long?.0048:.0041],
        [s*.023,-.002,long?.0031:.0018],.00288,eyelid,.57,9);
      if(close){
        const thread=kind===5?rgb(0xe6d6c9):whisker;
        for(let k=0;k<3;k++){
          const p=.029+.004*k,h=-.03-.005*k,w=.109-.015*(((p-.018)/.031)**2+((h+.036)/.021)**2);
          ell(head,s*p,h,w,.00137,.00123,.00136,blend(snout,ink,.60),6,4);
          stroke(head,[s*p,h,w-.0007],[s*.09,-.009-.015*k,.122],
            [s*(.153-.006*k),-.021-.027*k,.101-.003*k],.00096,thread,.15,9);
        }
      }
      stroke(head,[0,-.041,.105],[s*.012,-.054,.1033],[s*.028,-.042,.10616],.00164,kind===4?shyPink:ink,.36);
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
      ell(jaw,side*.0112,-.0045,.0055,.0029,.006,.0023,white,8,6,'nose',-side*.127);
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
      const fore=f>0,w=fore?.035:.033;
      loft(close?12:8,close?24:8,(t,a)=>{
        const u=close?sin(PI*(t-.5)):2*t-1,r=sqrt(1-u*u),y=-sin(a),z=cos(a);
        const front=max(0,z),broad=r*(1+.543*u*u),groove=abs(u)<.75?max(0,cos(2*TAU*u)):0;
        const cut=front*front*groove*groove;
        const heel=.0267*y*(1-.195*cut)-.0041*front;
        const sole=-.02234-.0036*front**4-.0011*u*u+.00134*abs(z);
        const h=max(sole,broad*heel-.0194*front*max(-y,0)*min(1,broad*1.6));
        const d=.037*z*(1+.15*front-.136*cut);
        const c=mul(sock,(.91+.115*y)*(1-.43*cut-.09*abs(u)**4));
        vertex(paw,w*u,h,.002+broad*d,
          u*.85-.61*front*front*groove*sin(2*TAU*u),y*r,z*.62*r,c);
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
          const u=clamp((y+.16)/.124),w=.0274+.0176*ease(u);
          const ny=w*(top/.031-wrist/.026)-.852*u*(1-u)*cap*cap;
          // Let the coat flow from the bib onto each shoulder. Match
          // its fur normals at the crease, fading back to the forearm
          // profile as the paw reaches out or turns away from the light.
          const side=s*x,join=fade(y+.089-.028*side,.062)*fade(z-.18,.67)*ease((-y+.013)/.034);
          const shoulder=bodyColor(.425*s+.314*x,-.397+.31*side,.762+.062*z-.12*side);
          const stripe=kind===0||kind===3?blend(stock,shade,.66*fade(cos(124*y+.56*x-.64*z)-.27,1.17)):stock;
          const c=blend(sock,blend(stripe,shoulder,fade(y+.091-.016*side,.051)),fade(y+.139+.006*side,.035));
          const underChest=.704+.26*ease((-.063-y+.02*side)/.085);
          vertex(upper,x*w*cap,y,z*w*cap,
            damp(x*cap,s*(.48+.38*side),.9*join),damp(ny,-.743+.21*side,.95*join),damp(z*cap,.502,.94*join),
            mul(c,underChest),ease((-.027-y)/.142),lower);
        });
      }else{
        // Roll the thigh into the haunch and shade the inside of the knee.
        loft(close?18:9,close?12:6,(t,a)=>{
          const lat=(t-.5)*PI,y=sin(lat),x=cos(lat)*sin(a),z=cos(lat)*cos(a);
          const top=fade(y-.34,.86)*fade(s*x+.13,.76);
          const c=bodyColor(.571*s+.433*x,.55*y+.236*z-.247,.347*z-.456);
          const occlusion=.808+.13*s*x-.11*z-.076*top;
          vertex(upper,x*.057,-.039+y*.094,z*.072,
            x+.84*s*top,.606*y-.52*top,.792*z-.27*top,mul(c,occlusion));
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
        kind===6?blend(base,red,fade(cos(band*17.21)-.35,.73)):long?blend(red,shade,ease(t*2.3)):base;
      vertex(tail[k],nx*r,ny*r,-.035*u,nx*radial,ny*radial,-tip,
        mul(c,.944+.111*ny*radial-.18*ease(1-t*7)),u,tail[k+1]);
    },false);
    const mesh=new T.BufferGeometry();
    mesh.setIndex(idx);
    mesh.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    mesh.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
    mesh.setAttribute('color',new T.Float32BufferAttribute(cols,3));
    mesh.setAttribute('skinIndex',new T.Uint8BufferAttribute(skin,4));
    mesh.setAttribute('skinWeight',new T.Uint16BufferAttribute(weights,4,true));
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
  const shadows=new T.InstancedMesh(shadowPlane,shadeMat,max(1,(spots.length+1)*5));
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
  const localCats=[];
  if(B.traffic)B.traffic.cats=localCats;
  let portrait=-1,loved=-1;
  function focus(i){
    if(!states[i]){portrait=-1;return}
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
      // Face each other along the bank to keep the eastern footpath clear.
      const riverside=ax< -320&&ax> -333&&az> -381&&az< -333;
      const start=riverside?PI*.538:0;
      for(const turn of [0,.38,-.38,.817,-.817,PI,PI-.43,PI+.43,1.357,-1.357,2,-2]){
        const diff=start+turn;
        const u=cos(diff),v=sin(diff),bx=ax+u*1.059,bz=az+v*1.059;
        if(!B.free(bx,bz,.353)||!free(bx,bz,h)||!B.free(ax+.53*u,az+.53*v,.196))continue;
        if(overlaps(waters,bx,bz,.295))continue;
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
    const approach=ctx.crouch?.71:friendly?.765:.94;
    const beat=(t+s.phase)%17.5;
    if(focusOn){s.focusTime+=dt;yaw=0}
    else if(scared){
      yaw=toward+PI;
      if(drift<1.68)speed=.98;
    }else if(near){
      yaw=toward;
      if(!cautious&&d>approach+.17&&drift<1.74&&!petting)speed=clamp((d-approach)*.81,0,.77);
      if(!cautious&&d<.43){yaw=toward+PI;speed=.47}
      if(!cautious&&petting&&d>.56&&d<1.79){
        yaw=toward+s.side*(.78+.41*sin(s.petLeft*2.65));
        speed=.254;
      }
    }else if(activePatrol&&beat<10.9){
      const a=s.phase+t*.57;
      const u=s.homeX+.93*sin(a)-s.x,v=s.homeZ+.719*cos(a)-s.z;
      yaw=atan2(u,v);
      speed=clamp(Math.hypot(u,v)*1.24,.05,.525);
    }else if(drift>.16){yaw=home;speed=clamp(drift*1.4,.18,.61)}
    else yaw=sin(s.phase*1.87)*2.54+.35*sin(t*.16+s.phase);
    if(near&&!focusOn&&!scared&&!petting&&d>1.15&&abs(wrap(yaw-s.yaw))<.56)yaw=s.yaw;
    s.yaw=wrap(s.yaw+wrap(yaw-s.yaw)*(1-exp(-dt*(scared?10:4.7))));
    s.speed=damp(s.speed,speed,rate);
    const active=s.speed>.068&&!focusOn;
    if(active&&s.sit<.69){
      const increment=dt*s.speed;
      let crossed=false;
      for(const a of [0,.67*s.side,-.67*s.side,1.28*s.side,-1.28*s.side]){
        const X=s.x+increment*sin(s.yaw+a),Z=s.z+increment*cos(s.yaw+a);
        if(Math.hypot(X-s.homeX,Z-s.homeZ)>1.98||!free(X,Z,s.footY))continue;
        s.x=X;s.z=Z;s.gait+=increment/.397;s.yaw=wrap(s.yaw+a*rate*.45);crossed=true;break;
      }
      if(!crossed)s.speed=0;
    }
    const nap=!near&&!focusOn&&!petting&&drowsy&&drift<.18;
    const stand=active||(!focusOn&&petting)||(!focusOn&&activePatrol&&beat<12.1);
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
    const smile=petEase>.29||nap>.62;
    const wave=portraitMode?max(0,1-abs((s.focusTime%7.55)-1.4)/.92):0;
    const curious=s.inspect*ease(1-abs((t+phase)%8.6-2.9)/1.21);
    const pawWave=max(ease(wave),.64*curious,.295*reply)*(1-.63*petEase);
    const cuddle=s.temper==='爱撒娇'&&!portraitMode?petEase*(1-step):0;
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
    const slow=s.close&&!q&&walk<.15&&(s.trust||s.temper==='爱撒娇'||s.temper==='贪睡');
    const closure=smile?1:portraitMode?0:max(.284*call,
      ease(1-abs(blinkTime-.13)/.108),ease(1-abs(blinkTime-3.134)/(slow?.414:.096)));
    for(let i=0;i<2;i++){
      const sign=i?1:-1;
      const flick=(t+phase+.67*i)%4.308,jerk=ease(1-abs(flick-.192)/.149);
      const listen=(1-nap)*(1-petEase)*clamp(sign*s.look,0,.66);
      r[ears[i]].rotation.set(-.086-.37*petEase+.18*jerk-.22*arch,(.123+.4*arch+.32*listen)*sign,
        -sign*(.039+.07*sin(1.725*t+phase+i)+.398*jerk+.21*nap+.183*petEase+.576*arch+.31*reply));
      r[eyes[i]].rotation.set(0,.421*sign,.072*sign);
      r[eyes[i]].scale.set(closure>.82?.001:1,max(.001,1-closure),closure>.82?.001:1);
      r[lids[i]].rotation.set(0,.421*sign,.086*sign);
      r[lids[i]].scale.setScalar(closure>.8?1:.001);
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
      const knead=front?cuddle*max(0,sin(t*9.13+side*PI*.5)):0;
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
    const fill=(ctx.night||0)*(portrait>=0?.019:.006);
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
      const dx=ctx.x-s.x,dz=ctx.z-s.z,d2=dx*dx+dz*dz,photo=!s.debate&&portrait===s.i;
      s.petLeft=max(0,s.petLeft-delta);
      if(!photo&&d2>51*51){
        if(s.model)s.model.obj.visible=false;
        if(s.wasNear){s.x=s.homeX;s.z=s.homeZ;s.speed=0;s.wasNear=false}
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

// Soft beds use the same static batches as the wooden shelters. Snow settles
// on the fabric shell, while the shaded liner and cushion stay dry inside.
function softCatBed(b,pumpkin){
  // Smooth the joins between padded panels. Keep shared positions across
  // colour changes so the piping and zipper follow the curve of the fabric.
  function sew(rows,colors,material='white'){
    const points=rows.map(row=>row.map(v=>b.wp(v)));
    const normals=points.map((row,j)=>row.map((p,i)=>{
      const u=row[i+1]||p,v=row[i-1]||p;
      const a=points[j+1]?.[i]||p,d=points[j-1]?.[i]||p;
      return V3(u[0]-v[0],u[1]-v[1],u[2]-v[2]).cross(V3(a[0]-d[0],a[1]-d[1],a[2]-d[2])).normalize();
    }));
    for(let j=1;j<rows.length;j++)for(let i=1;i<rows[j].length;i++){
      const quad=grid=>[grid[j-1][i-1],grid[j-1][i],grid[j][i],grid[j][i-1]];
      polygonFace(quad(points),Array.isArray(colors)?colors[j-1]:colors,material,null,quad(normals));
    }
  }
  const liner='#554044',plush='#f9eada',zip='#533b37';
  if(pumpkin){
    // Horizontal sections stop at the arch, leaving a real opening. Eight
    // quilted gores narrow as they gather beneath the folded green leaf.
    const profile=[[.024,.313,0],[.078,.345,0],[.095,.352,.38],[.131,.36,.53],
      [.23,.379,.56],[.326,.376,.55],[.402,.355,.523],[.46,.329,.47],
      [.501,.305,.367],[.526,.285,.231],[.537,.274,0],[.594,.202,0],
      [.629,.126,0],[.639,.052,0]];
    function dome(thickness){
      return profile.map(([y,r,gap])=>Array.from({length:49},(_,i)=>{
        // Only the two panels bordering the doorway wrap around its edge.
        const a=i<6?mix(gap,PI/4,i/6):i>42?mix(TAU-PI/4,TAU-gap,(i-42)/6):TAU*i/48;
        const radius=r*(1-.073*(.5+.5*cos(TAU*i/6))**2)-thickness;
        return [radius*sin(a),y-thickness*y,radius*cos(a)];
      }));
    }
    const outer=dome(0),inner=dome(.045);
    sew(outer,'#ffb331');
    sew(inner,'#423841','flat');
    for(const edge of [0,48]){
      const roll=[0,.26,.68,1].map(t=>outer.slice(1,11).map((row,j)=>{
        const a=row[edge],d=inner[j+1][edge],lip=sin(PI*t);
        return [mix(a[0],d[0],t)*(1-.048*lip),mix(a[1],d[1],t),mix(a[2],d[2],t)+.008*lip];
      }));
      sew(roll,['#ffcc58','#ffdc7b','#c27929'],'flat');
    }
    b.cyl(0,-.012,0,.305,.326,.098,zip,24,'flat');
    b.oval(0,.068,.01,.31,.048,.298,'#c18552','flat',18);
    b.oval(0,.635,0,.076,.022,.077,'#dc8623','white');
    b.rod([0,.635,0],[-.021,.709,0],.038,'#528248',8,'flat');
    const leaf=[-.95,0,1].map(s=>Array.from({length:8},(_,i)=>{
      const t=i/7,w=(.004+.046*sin(PI*t))*s;
      return [-.012-.143*t+.48*w,.675+.13*t+.67*w+.016*sin(PI*t),.013+.029*t-.51*abs(w)];
    }));
    sew(leaf,['#257456','#4c9c58'],'flat');
    for(let i=1;i<8;i++)b.rod(leaf[1][i-1],leaf[1][i],.005,'#a2c663',6,'flat');
  }else{
    // A low tunnel with a separate zippered end panel and fleece trim.
    const arch=(z,r,h)=>Array.from({length:19},(_,i)=>{
      const a=PI*(i-9)/16;
      return [r*sin(a),i===0||i===18?.038:.185+h*cos(a),z];
    });
    const end=arch(-.325,.309,.319);
    sew([end,arch(-.305,.331,.344),arch(-.243,.346,.366),arch(.219,.348,.367),
      arch(.258,.342,.361),arch(.266,.337,.354),arch(.28,.337,.354),
      arch(.304,.327,.345),arch(.327,.308,.321),arch(.341,.265,.285)],
      ['#ce877c','#e7a297','#eba89a','#efa893','#ba7668',zip,'#d58980','#e89e92','#ffbcab']);
    b.face(end,'#dd9285','white');
    const back=arch(-.3,.289,.307),mouth=arch(.303,.212,.222);
    sew([back,arch(.232,.292,.309),mouth],liner,'flat');
    b.face(back,liner,'flat');
    sew([arch(.341,.265,.285),arch(.36,.246,.268),arch(.356,.219,.24),mouth],
      [plush,'#fff8ed','#e2c4ba']);
    b.box(0,-.012,0,.627,.105,.636,zip,0,'flat');
    b.box(0,.047,.008,.615,.042,.661,'#c07870',0,'flat');
    b.oval(0,.08,.018,.277,.055,.304,'#b47f6d','flat',18);
    b.oval(0,.081,.329,.224,.041,.035,plush,'white',18);
    // Two weighted flaps, folded back rather than covering the doorway.
    for(const s of [-1,1]){
      const folds=Array.from({length:7},(_,i)=>Array.from({length:13},(_,j)=>{
        const t=i/6,u=j/12,wave=cos(TAU*3*u+.34*t);
        const gap=.007+.118*sin(t*1.93);
        return [s*mix(gap,.246,u),.428-.241*t+.012*t*wave+.016*t*u,
          .273+.019*wave+.043*sin(PI*t)-.016*u];
      }));
      sew(folds,['#cb8076','#da9384','#e7a28a','#e7a28a','#eaad95','#f5c3a8']);
    }
  }
  b.oval(0,.104,.016,.25,.04,.245,'#e5c8a3','flat',18);
}

// Small volunteer shelters. Position them before scenery is committed so that
// the sloped paving, planting mask, shoe contact and actor exclusion agree.
function campusCatShelters(B){
  if(typeof makeCats!=='function')return [];
  const houses=[],spots=makeCats();
  function shelter(b,roof,style){
    if(style){
      const pumpkin=style==='pumpkin';
      b.block(0,0,pumpkin?.704:.688,.698);
      b.clear(0,.12,1.06,1.28);
      softCatBed(b,pumpkin);
      return;
    }
    const cream='#f4efdd',wall='#d8dbc7',trim='#38545c',wood='#976b52';
    b.block(0,0,.709,.611);b.clear(0,0,.98,.95);
    b.box(0,-.052,0,.681,.121,.592,'#644938',0,'wood');
    b.box(0,.038,0,.712,.072,.619,wood,0,'wood');
    b.box(0,.281,-.291,.693,.451,.031,wall,0,'wood');
    b.box(0,.105,.022,.58,.054,.471,'#a46379');
    b.oval(0,.131,.06,.278,.052,.208,'#db9ba4','flat',12);
    b.box(0,.506,0,.708,.017,.612,cream,0,'wood');
    for(const s of [-1,1]){
      b.box(s*.335,.279,0,.034,.457,.602,cream,0,'wood');
      b.face([[0,.739,.304],[s*.355,.508,.304],[0,.508,.304]],cream,'wood');
      b.face([[0,.739,-.304],[s*.355,.508,-.304],[0,.508,-.304]],wall,'wood');
      for(const side of [-1,1]){
        b.beam([0,.748,side*.346],[s*.416,.475,side*.346],.044,.032,roof,'wood');
        b.rod([s*.341,.072,side*.285],[s*.341,.521,side*.285],.013,wall);
      }
      b.beam([0,.75,0],[s*.419,.473,0],.682,.037,roof,'roof');
      // A continuous arch with a raised cat ear on each side of the opening.
      const arc=[[0,.124],[.072,.134],[.148,.172],[.18,.21],[.187,.268],
        [.188,.335],[.204,.398],[.197,.417],[.169,.412],[.115,.372],[.065,.353],[0,.348]];
      for(let j=1;j<arc.length;j++){
        const [x0,y0]=arc[j-1],[x1,y1]=arc[j],a=[s*x0,y0,.304],d=[s*x1,y1,.304];
        if(j<=7){
          b.face([a,d,[s*.353,y1,.304],[s*.353,y0,.304]],cream,'wood');
        }else{
          b.face([a,d,[s*x1,.513,.304],[s*x0,.513,.304]],cream,'wood');
        }
        b.face([a,d,[s*x1,y1,.282],[s*x0,y0,.282]],wood,'wood');
      }
      b.box(s*.275,.462,.297,.157,.093,.014,cream,0,'wood');
      b.box(s*.177,.101,.298,.354,.048,.019,cream,0,'wood');
      b.box(s*.273,.264,.314,.057,.286,.008,'#fffefa');
      b.sign(s*.273,.264,.326,.029,.251,s<0?'招财进宝':'好事成双',trim,null,0,'kai');
    }
    b.rod([0,.755,-.354],[0,.755,.354],.025,roof);
    b.box(0,.449,.309,.211,.06,.022,'#fdfaf0');
    b.sign(0,.449,.323,.163,.047,'请勿惊扰','#44585c',null,0,'kai');
    b.face([[0,.694,.311],[.093,.607,.311],[0,.516,.311],[-.093,.607,.311]],'#fdfaf0','flat');
    for(const s of [-1,1]){
      b.face([[s*.089,.607,.313],[s*.067,.625,.313],[s*.067,.586,.313]],'#80bcc2','flat');
      b.box(s*.273,.127,.321,.058,.009,.005,'#80bcc2');
      b.box(s*.273,.401,.321,.058,.009,.005,'#80bcc2');
    }
    b.sign(0,.608,.319,.078,.082,'喵','#3c5867',null,0,'kai');
    b.cyl(.337,-.041,.409,.086,.091,.096,'#3f7376',15,'metal');
    b.cyl(.337,.034,.409,.086,.099,.066,'#56989a',15,'metal');
    b.cyl(.337,.068,.409,.073,.074,.005,'#a8d9dd',14,'glass');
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
