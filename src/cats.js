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
  const templates=new Map();

  function template(kind,close){
    const key=kind*2+Number(close);
    if(templates.has(key))return templates.get(key);
    const pos=[],norm=[],idx=[],cols=[],skin=[],weights=[];
    const [base,shade,bib,iris,red]=coats[kind],long=kind===7;
    function vertex(k,x,y,z,nx,ny,nz,col,f=0,k2=0){
      const p=bind[k],j=pos.length/3,d=1/(sqrt(nx*nx+ny*ny+nz*nz)||1);
      pos.push(x+p[0],y+p[1],z+p[2]);norm.push(nx*d,ny*d,nz*d);
      cols.push(col[0],col[1],col[2]);skin.push(k,k2,0,0);weights.push(1-f,f,0,0);return j;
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
        // Give the cheeks a little more volume below the eyes. Account for
        // the profile derivative in the normals so light rolls across them.
        const cheek=shape==='face'?.072*exp(-6*(cy+.29)**2):0;
        const w=shape==='nose'?1+.423*cy:1+cheek,dw=shape==='nose'?.423:-12*(cy+.29)*cheek;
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
      if(kind===4||kind===5)return blend(base,bib,.58*fade(-.36-y,.54));
      if(kind===6){
        const speck=spot(x*1.58,y*1.31,z*1.83);
        return blend(blend(shade,base,fade(island,.87)),blend(red,bib,fade(speck-1.24,.9)),
          fade(speck+island*.39-.57,.81));
      }
      let c;
      if(kind===1)c=blend(blend(base,red,fade(-island-.42,.54)),shade,fade(island-.58,.64));
      else if(kind===2)c=blend(bib,base,fade(island+.51,.66));
      else if(long)c=blend(base,red,clamp(.18*(island+.3)+y*.24));
      else{
        const stripe=cos(z*17+x*1.24+1.8*y*y+island*.31);
        c=blend(base,shade,.72*ease((stripe-.12)*1.22)*ease((y+.43)*2.4));
      }
      const bibMask=max(fade(-.49+.09*cos(z*3)-y,.24),fade(z-.56-.26*y-1.04*x*x,.27));
      return blend(c,bib,bibMask);
    }
    function faceColor(x,y,z) {
      const island=spot(x,y,z),xAbs=abs(x);
      if(kind===4)return blend(base,shade,clamp((.3-y)*.57));
      if(kind===5)return blend(base,shade,clamp(-y*.74));
      if(kind===6)return blend(blend(base,bib,fade(-.73-y,.17)),red,
        fade(spot(1.49*x,1.46*y,1.3*z)+x*.5-.24,.91));
      if(long){
        const d=1.07*x*x+.86*(y+.23)**2;
        return blend(shade,base,ease((d-.135)*1.88+.064*island));
      }
      const chin=fade(-.47+.27*z-y,.19);
      let c;
      if(kind===1)c=blend(red,shade,fade(x-.074-.066*island,.16));
      else if(kind===2)c=blend(base,bib,fade(-.26+.12*island-y,.17));
      else{
        const forehead=cos(22*xAbs+1.15*sin(4*y)+island*.24);
        const cheek=cos(y*24+2.5*xAbs+z*3.8);
        const bands=fade(cheek-.17,1.26)*fade(xAbs-.66,.18)*fade(.19-y,.16)*fade(z-.07,.21);
        c=blend(base,shade,.73*max(bands,fade(y-.31,.29)*fade(forehead-.27,1.24)));
      }
      const blaze=fade(.113-.25*y+.021*island-xAbs,.14)*fade(z-.53,.16);
      return blend(c,bib,max(chin,blaze));
    }

    // One uninterrupted surface from rump to bib, skinned to both spine
    // joints. Longer coats have a wider neck and a deeper chest.
    loft(close?52:18,close?45:16,(t,a)=>{
      const lat=(t-.5)*PI,v=sin(lat),r=cos(lat),x=-sin(a)*r,y=cos(a)*r;
      const neck=max(v,0),ruff=long?.025:.012;
      const w=.113+.026*v*v+.008*max(-v,0)+ruff*neck;
      const h=.109+.029*v*v+ruff*neck;
      const dw=.052*v+(v<0?-.008:ruff),dh=.058*v+(v<0?0:ruff);
      const nx=x/w,ny=y/h,nz=(v-nx*x*dw-ny*(.037+y*dh))/.219;
      const c=mul(bodyColor(x,y,v),.947+.096*y-.064*neck);
      vertex(hip,x*w,.018+.037*v+y*h,.096+.219*v,nx,ny,nz,c,ease((v+.76)/1.46),chest);
    });
    ell(head,0,0,0,long?.126:.121,.103,.101,faceColor,68,43,'face');

    const earPink=rgb(0xfebca6);
    for(let j=0;j<2;j++){
      const s=j?1:-1,ear=ears[j],eye=eyes[j],lid=lids[j];
      const earBase=kind===1?(j?shade:red):kind===5?white:long?shade:base;
      // The rolled lip, inset pink shell and rounded tip are one closed ear.
      loft(close?28:12,close?16:8,(v,a)=>{
        const t=1-(1-v)**1.43,x=sin(a),z=cos(a),cx=s*(.031*t-.008),cz=-.011*t;
        if(!v||v===1){
          vertex(ear,cx,.121*t-.033,cz,0,v?1:-1,0,earBase);
          return;
        }
        const ring=sqrt(1-t*t),w=ring*(1-.47*t),dw=-.47*ring-t*(1-.47*t)/ring;
        const lower=clamp((t-.24)*4.3),upper=clamp((.966-t)*6);
        const hollow=ease(lower)*ease(upper),inset=max(0,(z-.52)/.48);
        const dh=25.8*lower*(1-lower)*ease(upper)-36*upper*(1-upper)*ease(lower);
        const depth=z-.39*hollow*inset*inset;
        const nx=x*(1-1.625*hollow*inset)*.034/.047,nz=z;
        const ny=-(nx*(s*.031+x*.047*dw)+nz*(-.011+.034*(depth*dw-.39*w*dh*inset*inset)))/.121;
        const c=blend(earBase,blend(shyPink,earPink,t),hollow*fade(z-.615,.22));
        vertex(ear,cx+x*.047*w,.121*t-.033,cz+depth*.034*w,nx,ny,nz,c);
      });
      // A single gently domed lens carries the pupil, iris and limbal ring.
      // Catchlights sit on the same curvature, including in profile.
      const eyeColor=kind===5&&j?rgb(0xd7a344):iris;
      const lens=(x,y)=>.0106-.0092*((x/.027)**2+(y/.028)**2);
      const widths=[0,.0158,.0165,.018,.022,.024,.0247,.027,.027];
      const heights=[0,.0197,.0204,.0218,.023,.025,.0257,.028,.028];
      loft(close?32:14,8,(_,a,h)=>{
        const d=1-ease((h-2)/4),x=widths[h]*sin(a)-.0011*s*d,y=heights[h]*cos(a)+.0014*d;
        const c=h<2?black:h>5?ink:mul(eyeColor,(.94-.73*cos(a))*(h===2?.53:h===5?.71:1));
        vertex(eye,x,y,h===8?-.005:lens(x,y),x/.04,y/.04,h===8?0:h===7?.41:1,c);
      },true,false);
      const shine=(x,y,r,power)=>ell(eye,x,y,lens(x,y),r,r*1.05,r*.43,mul(glint,power),11,7);
      shine(-.0069,.0106,.0059,1.83);
      if(close)shine(.0084,-.0081,.00265,1.46);
      stroke(lid,[-.023,-.002,.0054],[0,.018,.011],[.023,-.002,.0054],.00275,ink,.67);
      const snout=kind===6?red:long?rgb(0xd7bda9):bib;
      ell(head,s*.018,-.036,.084,.033,.024,.023,snout,20,12,'',s*.089);
      if(close){
        const thread=kind===5?rgb(0xe6d6c9):whisker;
        for(let k=0;k<3;k++){
          const p=.029+.004*k;
          ell(head,s*p,-.03-.006*k,.1056-.0017*k,.0013,.00128,.0014,shyPink,6,4);
          stroke(head,[s*p,-.03-.006*k,.104-.0013*k],[s*.09,-.009-.017*k,.117],
            [s*(.151-.006*k),-.021-.028*k,.1-.003*k],.00094,thread,.15,9);
        }
      }
      stroke(head,[0,-.041,.1065],[s*.012,-.054,.109],[s*.028,-.042,.105],.00173,kind===4?shyPink:ink,.36);
    }
    ell(head,0,-.051,.079,.036,.018,.022,bibCol,15,10);
    const nose=kind===4||long?rgb(0x573739):rgb(0xe47877);
    ell(head,0,-.027,.105,.0106,.008,.0067,nose,18,11,'nose');
    ell(head,-.0033,-.024,.1108,.003,.00155,.00142,rgb(0xffc2b9),8,5);
    stroke(head,[0,-.031,.107],[0,-.037,.107],[0,-.042,.107],.00164,ink,.73,3);
    // A furry jaw and chin sit behind the dark oral cavity. In a side view
    // the mouth remains joined to the muzzle as it opens for a loud reply.
    ell(jaw,0,-.02,-.022,.033,.033,.023,bibCol,14,10);
    ell(jaw,0,-.018,-.002,.022,.026,.008,rgb(0x552232),14,10);
    ell(jaw,0,-.03,.003,.015,.01,.004,pink,12,8);
    if(close)for(const side of [-1,1])ell(jaw,side*.012,-.006,.005,.0034,.007,.0029,white,8,6);
    ell(tongue,0,-.004,.006,.011,.011,.004,pink,12,8);
    if(close)stroke(tongue,[0,.001,.01],[0,-.003,.01],[0,-.007,.01],.0006,shyPink,.24,3);

    for(const [upper,lower,paw,s,f] of legs){
      const front=f===1,stock=long||kind===1&&s<0?red:base;
      const sock=kind===4?base:kind===6?(s===f?red:base):bib;
      if(front){
        // Skin a single tapered leg through the elbow. The end cap tucks
        // inside the independently rotated paw even when it is raised.
        loft(close?16:8,close?22:11,(t,a)=>{
          const y=-.082+.111*sin((t-.5)*PI),x=sin(a),z=cos(a);
          const top=clamp((y+.002)/.031),wrist=clamp((-.169-y)/.024);
          const cap=sqrt(max(0,1-top*top-wrist*wrist));
          const u=clamp((y+.156)/.103),w=.0265+.01*ease(u);
          const ny=w*(top/.031-wrist/.024)-.5825*u*(1-u)*cap*cap;
          const shoulder=blend(bibCol,stock,fade(s*x+.08,1.12));
          const stripe=kind===0||kind===3?blend(stock,shade,.44*fade(cos(119*y+.51*x)-.42,.94)):stock;
          const c=blend(sock,blend(stripe,shoulder,fade(y+.103,.092)),fade(y+.148,.061));
          const underChest=.68+.32*ease((-.032-y)/.106);
          vertex(upper,x*w*cap,y,z*w*cap,x*cap,ny,z*cap,mul(c,underChest),ease((-.027-y)/.142),lower);
        });
      }else{
        ell(upper,0,-.045,0,.056,.092,.069,
          (x,y,z)=>bodyColor(.56*s+.43*x,.69*y-.16,z*.33-.52),16,12);
        ell(lower,0,-.049,0,.026,.067,.03,(x,y)=>blend(stock,sock,fade(-y+.08,.54)),14,10);
      }
      ell(paw,0,0,.004,.033,.023,.041,sock,14,10);
      for(let k=-1;k<=1;k++){
        const x=.016*k;
        ell(paw,x,-.005,.029-abs(k)*.003,.0145,.017,.018,sock,9,6);
        if(close)ell(paw,x,-.0205,.026-abs(k)*.003,.0075,.0022,.0082,pink,7,5);
      }
      if(close)ell(paw,0,-.022,-.002,.016,.003,.013,kind===4?shyPink:pink,9,6);
    }
    loft(close?14:8,close?40:20,(t,a)=>{
      const h=t*N,k=min(N-1,Math.floor(h)),u=h-k,tip=clamp((t-.91)/.09);
      const radial=sqrt(1-tip*tip),r=(long?.039:.025)*(1.03+.15*sin(PI*t)-t*.22)*radial;
      const c=kind===0||kind===3?(t>.947?bib:blend(base,shade,fade(cos(t*39.4)-.055,.82))):
        kind===1?(t>.74?red:shade):kind===2?(t>.84?bib:base):
        kind===6?(cos(t*17.21)>.35?red:base):long?shade:base;
      const nx=sin(a),ny=cos(a);
      vertex(tail[k],nx*r,ny*r,-.035*u,nx*radial,ny*radial,-tip,c,u,tail[k+1]);
    },false);
    const mesh=new T.BufferGeometry();
    mesh.setIndex(idx);
    mesh.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    mesh.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
    mesh.setAttribute('color',new T.Float32BufferAttribute(cols,3));
    mesh.setAttribute('skinIndex',new T.Uint16BufferAttribute(skin,4));
    mesh.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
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
    shadowM.makeRotationFromEuler(eul.set(rx,yaw,rz,'YXZ')).scale(scl.set(w,1,d)).setPosition(x,y+.009,z);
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
  const patrol=new Set([7,12,16,22]),sleepy=new Set([6,10,18,19]),social=new Set([0,4,11,20]);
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
    const slopeX=clamp((B.floor(s.x+.125*cs,s.z-.125*sn)-B.floor(s.x-.125*cs,s.z+.125*sn))*4,-.16,.16);
    const slopeZ=clamp((B.floor(s.x+.125*sn,s.z+.125*cs)-B.floor(s.x-.125*sn,s.z-.125*cs))*4,-.16,.16);
    contact(s.x+center*sn,foot+center*slopeZ,s.z+center*cs,s.yaw,(.52+.064*nap)*s.size,(.784-.122*sit)*s.size,-slopeZ,slopeX);
    const rumpY=.176-.08*sit-.069*nap+.009*step*sin(2*trot)+.039*arch;
    const shoulderY=.199+.034*sit-.085*nap+breath+.008*step*cos(2*trot)-.007*s.stretch*(1-nap)+.029*arch+.013*call;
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
    const blinkTime=(t+phase)%4.68;
    const closure=smile?1:max(.284*call,1-abs(blinkTime-.13)/.098,1-abs(blinkTime-3.134)/.084);
    for(let i=0;i<2;i++){
      const sign=i?1:-1;
      const flick=(t+phase+.67*i)%4.308,jerk=max(0,1-abs(flick-.192)/.149);
      r[ears[i]].rotation.set(-.086-.37*petEase+.18*jerk-.22*arch,(.123+.4*arch)*sign,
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
      const y=front?shoulderY-.006:rumpY;
      const z=front?shoulderZ:-.112;
      const knead=front?cuddle*max(0,sin(t*9.13+side*PI*.5)):0;
      const pawZ=(front?.131:-.088)+stride+.045*nap+(front?.013:.048)*sit+.045*raised+
        (front?.108:-.034)*s.stretch+.019*knead;
      const px=s.x+(X*cs+pawZ*sn)*s.size,pz=s.z+(pawZ*cs-X*sn)*s.size;
      const py=B.floor(px,pz),pawY=.0188+lift+.173*raised+.031*knead+clamp((py-foot)/s.size,-.05,.05);
      if(s.model.close&&raised<.18&&lift<.026)contact(px+.003*sn,py+.001,pz+.003*cs,s.yaw,.132*s.size,.187*s.size,-slopeZ,slopeX);
      const ky=front?.52*(pawY+y):.081+.47*lift;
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
      r[paw].rotation.set(-raised*1.25,side*.11,raised*.274*sin(t*11.73));
    }
    let x=0,y=rumpY+.018,z=-.192+.019*sit;
    const uplift=walk*(.78+petEase*.25);
    for(let j=0;j<=N;j++){
      const u=j/N;
      const yaw=s.side*(.335+2.63*ease(u*1.22))*(1-uplift)+.28*sin(t*1.54+phase-u*3.15)+.93*walk*sin(u*1.23)+arch*(.763+.225*call)*sin(t*7.389+phase-u*3.24)*u;
      const angle=clamp(-.599+.683*ease(u*1.82)+uplift*(1.376+.41*sin(u*4))+.19*u*sin(t*3.27+phase-u*3),-1.1,1.33);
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
    if(shadows.visible)shadows.instanceMatrix.needsUpdate=true;
  });
  return {pet,loc,focus,temper,duet};
}

// Keep the portrait orbit clear of nearby hedges, rails and small shelters.
// Walkability is a poor proxy here: clipped shrubs can be decorative, and a
// walk-blocking rail need not cover the cat's face. Cache only local surfaces
// while the player is visiting this stationary resident.
function kittyBackdrop(x,y,z){
  const triangles=[],center=V3(x,y,z),a=V3(),b=V3(),c=V3(),instance=mat4();
  function collect(g,m){
    const p=g.attributes.position,index=g.index?.array;
    for(let j=0;j<(index?index.length:p.count);j+=3){
      a.fromBufferAttribute(p,index?index[j]:j).applyMatrix4(m).sub(center);
      b.fromBufferAttribute(p,index?index[j+1]:j+1).applyMatrix4(m).sub(center);
      c.fromBufferAttribute(p,index?index[j+2]:j+2).applyMatrix4(m).sub(center);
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
      if(ball.copy(g.boundingSphere).applyMatrix4(instance).intersectsSphere(scope))collect(g,instance);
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

// Small volunteer shelters. Position them before scenery is committed so that
// the sloped paving, planting mask, shoe contact and actor exclusion agree.
function campusCatShelters(B){
  if(typeof makeCats!=='function')return [];
  const houses=[],spots=makeCats();
  function shelter(b,roof){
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
  return houses;
}
