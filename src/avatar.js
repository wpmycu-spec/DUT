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
function decodeStyle(value){
  const fields={};
  for(const [key,[shift,bits]] of Object.entries(studentStyle))fields[key]=(value>>>shift)&((1<<bits)-1);
  return fields;
}
function styleWith(value,field,n){
  const [shift,bits]=studentStyle[field],mask=(1<<bits)-1;
  return ((value&~(mask<<shift))|((n&mask)<<shift))&0x7fffff;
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
  material.customProgramCacheKey=()=>studio?'dut-portrait':'dut-student-phong';
  material.onBeforeCompile=(shader,renderer)=>{
    light.call(material,shader,renderer);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float closeUp=1.-smoothstep(9.,81.,dot(vViewPosition,vViewPosition));
      if(closeUp>0.){
        float viewDot=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        float shade=dot(outgoingLight,vec3(.3,.55,.15))/(.024+dot(diffuseColor.rgb,vec3(.3,.55,.15)));
        float lightBand=smoothstep(.763,.842,shade);
        vec3 ramp=mix(vec3(.937,.838,.919),vec3(1.047,1.027,1.012),lightBand);
        float outline=1.-smoothstep(.075,.282,viewDot);
        vec3 finish=outgoingLight*ramp*(1.-.61*outline);
        outgoingLight=mix(outgoingLight,finish,closeUp);
      }
      #include <opaque_fragment>
    `);
  };
}

// Lingshui classmates. One skinned clay figure per participant; immutable mesh
// attributes are shared between classmates. No network, textures or UI required.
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
  // Fit the garment to the natural rest length before posing it. Bone
  // extension then measures only stride and riding, not tailoring.
  const thighLength=staff?.26:.374,shinLength=staff?.255:.374;
  const shoulder=staff?.18:.166,forearm=staff?.268:.244;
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
  const empty=new T.BufferGeometry();
  let starShape;
  const templates=new Map(),painted=new Map(),cacheColors=new Map();
  function rgb(hex){
    if(!cacheColors.has(hex))cacheColors.set(hex,new T.Color(hex));
    return cacheColors.get(hex);
  }
  function buildTemplate(name,style,lod,look=0,worn=null){
    // At medium and long distances eyewear and headgear are rigid to the
    // head. Build them into the very same indexed body, so an individual
    // keeps one skeleton and one body draw in both the main and mirror views.
    const reduced=!!worn,far=reduced&&lod===2;
    const {face,features,mood,skin:skinI,tint,outfit,bag}=decodeStyle(look);
    const graduate=outfit===3,bridal=outfit===5;
    const near=lod===0,mid=lod<=1,long=!staff&&style===1,bun=!staff&&style===2,cap=!!staff||style===3&&!graduate&&!bridal;
    const brunette=long||bun;
    const skin=staff?staff.tones[style&1]:studentDyes.skin[skinI];
    const skinShadow=[0xe89675,0xeab6a0,0xe4936e,0xda9169,0xbb7350,0x94543b,0x723b2c,0x4a251f][skinI];
    const hairTone=tint?studentDyes.tint[tint]:[0x39272a,0x64392b,0x472d31,0x282330][style];
    const hairLight=tint?[0,0x4c4553,0xa36041,0xe99560,0xf2ce98,0xc87698,0x707eb9,0xfcf1ee][tint]:[0x664137,0x914f35,0x7c4b3f,0x49333c][style];
    const n=near?12:mid?8:6,v=near?8:mid?5:4;
    const P=[],C=[],D=[],K=[],I=[],matrix=new T.Matrix4(),scale=V(),normal=V();
    const quat=new T.Quaternion(),angles=new T.Euler(),axis=V(0,1,0);
    function point(k,x,y,z,tone){
      // Let the cloth of a mortarboard press the crown of the hair down.
      // The fringe and ears below the band keep their original silhouette.
      if(!staff&&(k===trunk||k===hem||k===waist)){x*=.931;z*=.89}
      if(graduate&&k===head&&y>.049&&(tone===hairTone||tone===hairLight)){
        const taper=1-.119*smooth((y-.049)/.076)-.048*smooth((y-.101)/.093);
        x*=taper;z*=taper;if(y>.088)y=.088+(y-.088)*.809;
      }
      const c=tone<0?swatches[0][-tone-1]:rgb(tone);
      P.push(x,y*fit[k],z);
      C.push(Math.round(c.r*65535),Math.round(c.g*65535),Math.round(c.b*65535));
      const wrist=name==='handlebar'?(tone===skin?6:tone===navy?7:0):0;
      D.push(tone<0?-tone:wrist);K.push(k);
    }
    function stamp(k,g,x,y,z,w,h,d,tone,rx=0,ry=0,rz=0,q=null){
      const start=P.length/3,p=g.attributes.position;
      if(q)matrix.makeRotationFromQuaternion(q);else matrix.makeRotationFromEuler(angles.set(rx,ry,rz,'YXZ'));
      matrix.scale(scale.set(w,h,d));matrix.setPosition(x,y,z);
      for(let i=0;i<p.count;i++){
        normal.fromBufferAttribute(p,i).applyMatrix4(matrix);
        point(k,normal.x,normal.y,normal.z,tone);
      }
      if(g.index){for(let i=0;i<g.index.count;i++)I.push(start+g.index.getX(i))}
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
    function loft(k,c,rows,count=n,power=.89,closed=true){
      if(reduced)count=min(count,k===head?(far?9:14):(far?6:9));
      for(let j=0;j<rows.length;j++){
        const [y,w,d,z=0,x=0,tone=c]=rows[j],a0=P.length/3;
        for(let i=0;i<count;i++){
          const a=i*TAU/count,sn=sin(a),cs=cos(a);
          point(k,x+w*Math.sign(sn)*abs(sn)**power,y,z+d*Math.sign(cs)*abs(cs)**power,tone);
        }
        if(j)for(let i=0;i<count;i++){
          const a=a0-count+i,b=a0-count+(i+1)%count;
          I.push(a,b,a+count,b,b+count,a+count);
        }
        if(closed&&(j===0||j===rows.length-1))for(let i=1;i<count-1;i++){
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
    function drawHead(){
      // Paint in linear colour on the existing skinned surface. Soft cheeks,
      // highlights and the darker roots need neither maps nor another draw.
      function glaze(a,b,t,light=1,j=C.length-3){
        const c=rgb(a),d=rgb(b);
        C[j]=Math.round(clamp(lerp(c.r,d.r,t)*light)*65535);
        C[j+1]=Math.round(clamp(lerp(c.g,d.g,t)*light)*65535);
        C[j+2]=Math.round(clamp(lerp(c.b,d.b,t)*light)*65535);
      }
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
            if(lock){
              const shine=max(y,0)**3*(.025+.17*sin(PI*t)**20);
              glaze(tone,lustre,shine,.68+.33*y);
            }
          }
          joinRing(first,sides,j===1);
        }
      }
      const cheeks=[
        [1,1,1,1,1],[.73,.79,.865,.93,.967],
        [1.23,1.17,1.11,1.062,1.016],[1.72,1.36,1.175,1.057,1.01]
      ][face];
      const cut=[[-.214,.042,.043,.018],[-.197,.108,.108,.016],[-.161,.165,.159,.014],
        [-.108,.209,.189,.013],[-.048,.231,.205,.011],[.015,.237,.209,.009],[.074,.221,.193,.008],
        [.136,.19,.159],[.186,.133,.107],[.212,.036,.038]];
      for(let i=0;i<5;i++)cut[i][1]*=cheeks[i];
      if(face===3){cut[1][0]=-.207;cut[2][0]=-.181}
      if(face===2){cut[0][0]=-.195;cut[1][0]=-.183}
      const rosy=mood===3||mood===2;
      const blush=[0xf18c80,0xf19c90,0xfda38a,0xe78264,0xd57758,0xbe6f52,0x995043,0x854343][skinI];
      // Densify only the front of the portrait. Sculpt the bridge and tip
      // into the cheek loft so the nose has no seam, even in profile.
      if(near){
        const rows=cut.slice();
        rows.splice(4,0,[-.085,lerp(cut[3][1],cut[4][1],.45),.197,.012],
          [-.069,lerp(cut[3][1],cut[4][1],.73),.202,.011],
          [-.059,lerp(cut[3][1],cut[4][1],.87),.204,.011]);
        rows.splice(8,0,[-.021,.235,.208,.01]);
        // Round the transition into the cheekbone without changing
        // jaw width or the tip of the chin.
        rows.splice(3,0,[-.137,(cut[2][1]+cut[3][1])*.5+.003,.176,.013]);
        const count=36;
        for(let j=0;j<rows.length;j++){
          const [y,w,d,offset=0]=rows[j],first=P.length/3;
          for(let i=0;i<count;i++){
            const v=i*TAU/count,a=v-.68*sin(v),x=w*sin(a);
            let z=offset+d*cos(a);
            const u=abs(x),front=cos(a)>0;
            if(front&&!staff){
              const bridge=exp(-((x/.018)**2+((y+.035)/.041)**2));
              const tip=exp(-((x/.025)**2+((y+.061)/.015)**2));
              z+=.008*bridge+(features===3?.019:.016)*tip;
            }
            point(head,x,y,z,skin);
            if(front){
              const warmth=exp(-(((u-.139)/.063)**2+((y+.069)/.033)**2));
              const nose=exp(-((x/.033)**2+((y+.064)/.019)**2));
              const shade=.14*smooth((y-.019)/.094);
              glaze(skin,blush,(staff?.17:rosy?.84:.38)*warmth+.23*nose,1-shade);
            }
          }
          if(j)joinRing(first,count);
          if(!j||j===rows.length-1)for(let i=1;i<count-1;i++){
            if(!j)I.push(first,first+i+1,first+i);else I.push(first,first+i,first+i+1);
          }
        }
      }else{
        loft(head,skin,far?cut.filter((_,i)=>i!==1&&i!==6&&i!==8):cut,mid?16:10,.986);
        if(!staff&&mid)orb(head,skin,0,-.059,.215,.021,.017,.018,0,0,0,7,5);
      }
      const iris=[0xbd763c,0x49a5a4,0xb263a1,0xdb9044][features];
      const pupil=0x281a27;
      for(const {s,eye,blink} of limbs){
        if(mid)orb(head,skin,s*.232,-.043,.006,.037,.047,.035,.19,.23*s,-.23*s,near?10:7,near?7:4);
        if(near){
          const inner=staff?0xb16855:skinShadow;
          orb(head,inner,s*.246,-.041,.029,.016,.026,.011,.19,.37*s,-.23*s,8,5);
          sweep(head,skin,[s*.249,-.058,.038],[s*.229,-.029,.042],[s*.255,-.027,.039],.005,.005);
          if(brunette||bridal){
            orb(head,bronze,s*.243,-.079,.024,.012,.012,.011,0,0,0,8,5);
            orb(head,cream,s*.244,-.079,.031,.008,.009,.007,0,0,0,8,5);
          }
          const brow=mood===4?.021:mood===6?.014:mood===5?-.02:features===3?-.006:0;
          const dye=tint===4?0x9e714e:tint===7?0x776071:hairTone;
          sweep(head,dye,[s*.046,.023+brow,.213],[s*.089,.041+brow*.39,.206],
            [s*.144,.02-brow*.5,.172],staff||features===3?.008:.006,.005,[0,0,1],9);
        }
        if(staff){
          orb(eye,ink,0,0,0,.03,.015,.012,0,0,0,9,6);
          if(near)orb(eye,0xefe5d5,-.006,.004,.012,.004,.004,.003,0,0,0,6,4);
          arc(blink,ink,[-.026,0,.004],[0,.006,.009],[.026,0,.004],.004);
          continue;
        }
        if(near){
          if(features===3||rosy)for(let i=0;i<3;i++){
            const x=.116+i*.014,y=-.07-.01*(i%2);
            const z=.011+.201*sqrt(1-(x/lerp(cut[3][1],cut[4][1],.67))**2);
            if(features===3)orb(head,skinI>4?0x6f362f:0xb15e44,s*x,y,z,.004,.0035,.003,0,.62*s,0,6,4);
            else bar(head,skinI<4?0xe9796d:0xffbd92,[s*x,y-.004,z],[s*(x+.005),y+.006,z],.0016,4);
          }
          // The eye bone squeezes during a blink. Keep the iris, lower
          // reflection, glints and tapered upper lash on that same bone.
          const height=mood===5?.108:mood===6?.089:features===1?.074:.081;
          orb(eye,0xfff1de,0,-.004,-.002,.046,height*.95,.012,0,0,0,12,6);
          const eyeStart=P.length/3;
          orb(eye,pupil,0,.001,.003,.034,height,.012,0,0,0,14,8);
          for(let i=eyeStart;i<P.length/3;i++){
            const x=P[3*i]/.034,y=P[3*i+1]/height;
            const ring=smooth((x*x+y*y-.13)*4)*(1-smooth((x*x+y*y-.68)*4));
            const t=ring*smooth(.6-.95*y);
            glaze(pupil,iris,t,1,3*i);
          }
          if(features===2){
            const start=P.length/3;
            point(eye,-.008,.023,.018,cream);
            for(let i=0;i<8;i++){
              const a=i*PI/4,r=i%2?.005:.015;
              point(eye,-.008+cos(a)*r,.023+sin(a)*r*2.5,.016,cream);
              I.push(start,start+1+i,start+1+(i+1)%8);
            }
          }else orb(eye,0xfffbf1,-.009,.024,.0146,.0075,.016,.003,0,0,0,8,5);
          orb(eye,0xffdcb0,.011,-.031,.014,.004,.008,.002,0,0,0,6,4);
          const lash=features===1||brunette;
          sweep(eye,pupil,[-s*.044,.006,.002],[s*.004,height*1.57,.011],
            [s*(lash?.056:.047),lash?.044:.018,.002],.013,.005);
          if(lash){
            sweep(eye,pupil,[s*.019,.051,.009],[s*.034,.043,.006],[s*.046,.081,.004],.007,.003);
            sweep(eye,pupil,[s*.02,-.056,.009],[s*.037,-.047,.006],[s*.045,-.023,.004],.003,.002);
          }
          sweep(blink,ink,[-.036,-.009,.003],[0,.04,.011],[.036,-.009,.003],.009,.005);
        }else{
          orb(eye,pupil,0,.001,0,.033,.074,.014);
          if(mid)orb(eye,iris,0,-.031,.008,.02,.035,.0065);
          orb(eye,cream,-.007,.022,.013,.008,.016,.0047,0,0,0,8,5);
          arc(blink,ink,[-.032,-.008,.004],[.002,.031,.01],[.032,-.008,.004],.007);
        }
      }
      const lips=skinI===7?0xc97471:skinI>4?0x591b2b:0x953c43;
      if(staff)arc(mouth,0x7e4037,[-.046,.006,.003],[0,-.008,.007],[.046,.006,.003],.004);
      else if(mood===1){
        // Bow the top and lower lip independently, curving the teeth and
        // tongue back at the corners of a laughing mouth.
        for(const [tone,y0,y1] of [[cream,.003,-.007],[0x802135,-.007,-.023],[0xfd8893,-.023,-.033]]){
          const steps=near?12:6;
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
      else if(near)sweep(mouth,lips,[-.05,.01,-.0005],[0,-.025,.0009],[.05,.01,-.0005],.0056,.004);
      else arc(mouth,lips,[-.045,.006,.003],[0,-.012,.007],[.045,.006,.003],.0056);
      // A single hairline runs past the temples and ears to the nape.
      // The coloured ridges converge on the crown, or the bun when tied up.
      const count=near?48:mid?16:10,rows=near?10:mid?7:5;
      const hairline=P.length/3+count;
      for(let j=0;j<rows;j++){
        const t=max(0,(j-1)/(rows-1)),first=P.length/3;
        for(let i=0;i<count;i++){
          const a=TAU*i/count,u=sin(a),v=cos(a);
          const part=brunette?(bun?.1:-.05):.34;
          const fringe=(cap?.028:.056)*smooth((v-.65)/.35)*max(0,1-abs(u-part));
          const rear=smooth((.88-v)/1.25);
          const rim=(cap?.072:.061)+fringe-(long?.061:.221)*smooth((.88-v)/1.87);
          const angle=lerp(Math.asin((rim-.027)/.233),PI/2,t);
          const flow=cos(12*a+(bun?-2.8:2.3)*t+.68*sin(4*a));
          const streak=smooth((flow+.28)/1.28);
          const r=(j===0?.875:1)*cos(angle)*(1+(.017+.023*rear)*flow);
          const x=.256*u*r,y=.027+(cap?.201:.232)*sin(angle),z=-.017+.247*v*r-(bun?.046:0)*t*t;
          point(head,x,y,z,hairTone);
          if(near)glaze(hairTone,lustre,(.011+.14*streak)*sin(PI*t)**6,.67+.25*smooth(t*2.2)+.17*flow);
        }
        if(j)joinRing(first,count);
      }
      point(head,0,cap?.228:.259,bun?-.063:-.017,hairTone);
      joinRing(P.length/3-1,count,false,true);
      for(const s of [-1,1]){
        if(!far){
          // A small lock tapers in front of the ear, under the earpiece.
          sweep(head,hairTone,[s*.192,.126,.095],[s*.248,.034,.082],
            [s*.219,-.047,.069],.047,.022,[s,0,.34],near?8:5,near?7:5);
        }
        if(bun){
          const side=[s*.58,.16,1],part=.026;
          sweep(head,hairTone,[part,.194,.099],[s*.078,.139,.299],
            [s*.233,.02,.096],.064,.044,side,near?12:6,near?9:5);
          if(near){
            sweep(head,hairTone,[part,.209,.08],[s*.146,.224,.226],
              [s*.222,.044,.064],.065,.042,[s*.64,.7,.8],11,8);
            sweep(head,hairTone,[part,.186,.139],[s*.035,.12,.278],
              [s*.179,.044,.169],.021,.014,[s*.29,.2,1],9,6);
            sweep(head,hairTone,[s*.161,.136,.151],[s*.223,.027,.109],
              [s*.19,-.107,.12],.024,.021,side,10,7);
          }
        }
      }
      if(long){
        // The fringe fans out from the part. Each section has a short
        // bevel on its cut end, a dark edge and a narrow band of light.
        const locks=near?7:3,sides=near?6:4;
        const bands=near?[0,.21,.39,.49,.525,.58,.612,.77,.92,1]:[0,.33,.66,.9,1];
        for(let i=0;i<locks;i++){
          const centre=2*(i+.5)/locks-1;
          const tip=near?[-.025,.031,.045,.014,.047,.027,-.032][i]:.023;
          const axis=centre*1.13,radius=1.37/locks;
          for(let j=0;j<bands.length;j++){
            const t=bands[j],first=P.length/3;
            const angle=t*Math.acos((tip-.027)/.245);
            const breadth=sin(angle),sweep=axis+.14*sin(PI*t)-.075*t;
            for(let k=0;k<(j?sides:1);k++){
              const angle0=k*TAU/sides,x=cos(angle0),v=sin(angle0);
              const cut=smooth((t-.795)/.205);
              const a=sweep+x*radius*(1-cut*.33)+.069*cut*sin(2.75*i+.08);
              const depth=.254+.018*v+.004*sin(3*i);
              const y=.027+(.232+.006*v)*cos(angle)+.021*cut*(x*x-.46*x)+.006*sin(2*i+x)*sin(PI*t);
              point(head,.258*breadth*sin(a),y,-.012+depth*breadth*cos(a),hairTone);
              if(near){
                const shine=(j===4||j===5)&&v>0?.19+.09*sin(3*i+4*x):0;
                glaze(hairTone,lustre,max(0,v)*(.052+.021*x)+shine,.65+.37*v);
              }
            }
            if(j)joinRing(first,sides,j===1);
            if(j===bands.length-1)for(let k=1;k<sides-1;k++)I.push(first,first+k,first+k+1);
          }
        }
        if(near){
          // Fine points across the brow interrupt the heavier fringe.
          sweep(head,hairTone,[-.061,.176,.155],[-.072,.071,.287],
            [-.109,.028,.21],.014,.011,[-.34,0,1],9,5);
          sweep(head,hairTone,[.071,.159,.166],[.092,.061,.268],
            [.034,.031,.236],.013,.011,[.29,0,1],9,5);
          if(!graduate&&!bridal){
            // Pin the enamel blossom to the temple, above the free ends.
            arc(head,bronze,[-.208,.045,.157],[-.178,.074,.198],
              [-.138,.089,.205],.0045,6,5);
            arc(head,cream,[-.199,.067,.162],[-.18,.088,.18],
              [-.151,.095,.193],.0032,5,4);
            for(let i=0;i<4;i++){
              const a=i*PI/2+.39;
              orb(head,cream,-.176+.013*sin(a),.074+.017*cos(a),.194+.012*sin(a),
                .008,.015,.006,.045,-.76,-a,6,4);
            }
            orb(head,bronze,-.183,.075,.202,.009,.009,.007,0,0,0,7,4);
          }
        }
        // Extend the back half of the hairline, sharing vertices at the
        // nape. Only the free lengths move when the student turns or rides.
        const trim=Math.floor(count*.225),width=count-2*trim+1;
        const rows=near?8:mid?5:4;
        let outer=hairline+trim,inner=outer-count;
        for(let j=1;j<=rows;j++){
          const t=j/rows,first=P.length/3;
          for(let layer=0;layer<(j===rows?1:2);layer++)for(let i=0;i<width;i++){
            const a=(i+trim)*TAU/count,u=sin(a),v=cos(a);
            const wave=cos(12*a+.72*sin(5*t)+.68*sin(4*a));
            const flow=.013*wave+.008*cos(7*a-2*t);
            const curl=.011*sin(1.6*PI*t)+.006*cos(3*a)*t;
            const r=.251+curl+flow-.057*layer-.022*(j===rows);
            const x=r*u,y=-.513*t+(.036*abs(u)+.037*wave)*t**4;
            const z=-.019+(r-.048*layer)*v-.082*t*t;
            point(j===1?head:hair,x,y,z,hairTone);
            if(near)glaze(hairTone,lustre,(.034+.032*wave)*sin(PI*t)**2,.81+.22*wave-.22*layer);
          }
          const inside=j===rows?first:first+width;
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
          const normal=[s*.57,.04,1];
          sweep(hair,hairTone,[s*.172,.171,.11],[s*.276,-.097,.121],
            [s*.162,-.47,.282],.053,.033,normal,near?14:far?4:6,near?8:far?4:5);
          if(near){
            sweep(hair,hairTone,[s*.211,.118,.055],[s*.302,-.137,.066],
              [s*.232,-.442,.214],.044,.038,normal,10,7);
            sweep(hair,hairTone,[s*.144,.129,.108],[s*.203,.022,.194],
              [s*.181,-.19,.144],.03,.016,normal,10,7);
            sweep(hair,hairTone,[s*.188,.091,.114],[s*.263,-.173,.187],
              [s*.199,-.437,.296],.019,.014,normal,10,6);
            sweep(hair,hairTone,[s*.212,.089,.075],[s*.305,-.173,.052],
              [s*.285,-.361,-.052],.026,.028,[s,0,.2],9,6);
          }
        }
      }else if(bun){
        orb(chignon,cloth,0,.227,-.072,.103,.044,.094,0,0,0,near?16:9,near?7:5);
        orb(chignon,hairTone,0,.289,-.092,.12,.097,.104,0,0,.16,near?15:10,near?9:6);
        if(near){
          sweep(head,hairTone,[.024,.182,.13],[.024,.086,.265],[-.069,.036,.202],
            .014,.011,[0,.3,1],9,6);
          sweep(chignon,hairTone,[-.094,.243,-.092],[-.104,.349,.099],[.109,.338,-.082],
            .054,.033,[0,.35,1],12,8);
          sweep(chignon,hairTone,[.082,.233,-.073],[.108,.322,.051],[-.082,.347,-.113],
            .044,.031,[.15,.44,1],12,8);
          sweep(chignon,hairTone,[-.096,.31,-.108],[0,.385,-.233],[.097,.259,-.113],
            .047,.032,[0,.26,-1],10,8);
          // Pin the blossom to the sweep above the right temple.
          for(let i=0;i<5;i++){
            const a=i*TAU/5;
            orb(chignon,cream,.179+.021*sin(a),.128+.022*cos(a),.186-.012*sin(a),
              .014,.02,.01,.12,.52,-a,8,5);
          }
          orb(chignon,bronze,.184,.129,.194,.012,.012,.01,0,0,0,8,5);
        }
      }else if(!cap){
        // Asymmetric side part. The front two locks curl over the brow
        // while the shorter one folds back into the opposite temple.
        sweep(head,hairTone,[.083,.184,.125],[-.036,.126,.291],
          [-.213,.041,.107],.066,.052,[-.2,.28,1],near?13:6,near?10:5);
        sweep(head,hairTone,[.052,.19,.127],[.168,.157,.227],
          [.222,.014,.094],.062,.049,[.5,.34,1],near?11:5,near?9:5);
        if(near){
          sweep(head,hairTone,[.097,.143,.141],[.006,.249,.208],
            [-.218,.089,.064],.071,.043,[-.162,.81,.67],13,9);
          sweep(head,hairTone,[.093,.098,.186],[.079,.242,.135],
            [-.17,.135,-.039],.069,.034,[.18,.93,.4],10,8);
          sweep(head,hairTone,[.076,.167,.153],[-.021,.097,.302],
            [-.157,.013,.164],.036,.02,[0,.2,1],10,7);
          sweep(head,hairTone,[.059,.146,.167],[.031,.103,.272],
            [-.043,.022,.216],.022,.013,[0,.2,1],9,6);
          sweep(head,hairTone,[.078,.146,.137],[.084,.098,.247],
            [.147,.026,.168],.021,.013,[.33,.2,1],8,6);
          sweep(head,hairTone,[.093,.164,.141],[.197,.123,.178],
            [.21,-.016,.091],.032,.022,[.67,.22,1],10,7);
        }
      }else if(!staff){
        sweep(head,hairTone,[.094,.126,.13],[-.046,.091,.284],
          [-.214,.032,.093],.049,.031,[-.4,.15,1],near?10:5);
        if(near)sweep(head,hairTone,[.113,.127,.16],[.05,.092,.256],
          [-.061,.03,.207],.025,.015,[0,.12,1],9,6);
        loft(head,cloth,[[.103,.259,.25],[.126,.266,.256],[.161,.263,.251],[.211,.24,.22],
          [.253,.18,.17],[.28,.089,.083],[.284,.031,.029]],near?24:12);
        orb(head,cuff,0,.113,.234,.206,.017,.137,.095,0,0,near?20:10,6);
        orb(head,stitch,0,.284,0,.023,.012,.023,0,0,0,9,5);
        if(mid){
          emblem(head,letters,0,.169,.254,.042,.13);
          orb(head,hairTone,0,.131,-.249,.067,.038,.012,0,0,0,12,7);
          bar(head,cuff,[-.072,.119,-.251],[.072,.119,-.251],.013,6);
          if(near){
            for(let i=-1;i<=1;i++)orb(head,stitch,i*.031,.12,-.264,.005,.005,.004,0,0,0,6,4);
            for(const s of [-1,1]){
              arc(head,cuff,[s*.157,.108,.203],[s*.151,.267,.19],[0,.285,.009],.0032,10,4);
              for(let i=0;i<7;i++){
                const hem=t=>[s*.186*sin(t),.122-.012*cos(t),.234+.124*cos(t)];
                bar(head,highlight,hem(i*PI/14),hem((i+.74)*PI/14),.0021,4);
              }
              orb(head,cuff,s*.245,.192,.02,.011,.01,.01,0,0,0,8,5);
            }
          }
        }
      }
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
        // The back of the veil sits behind long hair. Two side folds frame
        // the face, while a coronet rises above the bangs.
        orb(head,0xeaded7,0,-.058,-.242,.276,.285,.092,.141);
        orb(hair,0xe8d9d3,0,-.325,-.258,.281,.324,.108,.092);
        if(mid){
          // Pleats radiate from the comb and finish at a scalloped edge.
          // Both sides of the seam move with the same hair joint.
          for(let k=-3;k<=3;k++){
            const x=k*.078,y=-.561+.016*k*k,z=-.299+.004*k*k;
            orb(hair,frost,x,y,z,.061,.078,.056,0,0,.09*k,9,6);
            if(!near)continue;
            const tip=[x,y-.049,z-.041];
            arc(hair,pearl,[x*.35,.064,-.317],[x*1.13,-.219,-.43+.009*k*k],tip,.014,10,6);
            orb(hair,0xffecc8,...tip,.012,.013,.012,0,0,0,7,5);
          }
          if(near){
            for(const s of [-1,1])
              orb(head,frost,.067*s,.093,-.317,.083,.038,.028,.065,0,.28*s,10,6);
            orb(head,0xe6bd76,0,.088,-.343,.023,.023,.014,0,0,0,9,6);
          }
          for(const side of [-1,1]){
            orb(head,frost,.237*side,.025,-.111,.043,.201,.115,.292,0,side*.047);
            orb(hair,pearl,.25*side,-.285,-.169,.049,.248,.086,.187);
            arc(head,bronze,[.219*side,.113,.095],[.153*side,.19,.238],[0,.192,.222],.008);
            if(near){
              for(const j of [0,1,2,3,4]){
                const a=j*TAU/5;
                orb(head,0xffedd9,.198*side+.034*cos(a),.147+.034*sin(a),.141,.024,.022,.019);
              }
              orb(head,0xd7a472,.198*side,.147,.162,.015,.015,.012);
            }
          }
          for(let k=-3;k<=3;k++){
            const x=k*.044,y=.269-.025*abs(k),z=.223-.006*k*k;
            bar(head,bronze,[x,.184-.004*k*k,z],[x,y,z],.005);
            orb(head,k?frost:0xc4edfa,x,y,z,.016,.019,.015);
            if(k<3)bar(head,bronze,[x,y-.011,z],[x+.044,.184-.004*(k+1)**2,.223-.006*(k+1)**2],.0045);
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
            [.166,.026,.012,.124+front*.77,-.108],[.208,.027,.011,.141+front*.82,-.069],[.265,.029,.012,.153+front,-.01],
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
          loft(trunk,fabric,[
            [.105,.013,.023,.008,s*.175],[.161,.017,.019,.08+more,s*.159],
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
      const size=abs(scale),r=.006*size,point=(x,a)=>[x*scale,y+a*size,z-.92*x*x*scale];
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
          [.182,.008,.01,.155,u*.006],[.236,.037,.012,.157,u*.045],
          [.316,.05,.015,.132,u*.099],[.387,.051,.019,.092,u*.137],
          [.429,.041,.023,.044,u*.136],[.443,.039,.023,-.009,u*.13],
          [.447,.037,.016,-.056,u*.124]
        ],near?14:9,.54);
        loft(trunk,gold,[
          [.223,.011,.008,.179,u*.009],[.252,.025,.009,.169,u*.028],
          [.328,.024,.009,.151,u*.073],[.393,.025,.011,.117,u*.109],
          [.435,.025,.013,.061,u*.115],[.453,.024,.013,-.005,u*.105],
          [.451,.023,.013,-.074,u*.102]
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
        orb(trunk,bronze,.107,.178,.115,.031,.032,.012,0,.49);
        orb(trunk,navy,.112,.178,.126,.022,.023,.006,0,.49);
        emblem(trunk,bronze,.115,.178,.132,.018);
      }
    }
    function neck(){
      if(reduced){
        loft(trunk,skin,[[.407,.067,.067],[.558,.049,.052]],6);
        return;
      }
      loft(trunk,skin,[[.395,.084,.072],[.444,.076,.069],[.478,.058,.058],
        [.515,.052,.055],[.558,.049,.052],[.584,.04,.04]],near?14:8);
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
    function drawOutfit(){
      const robe=graduate||bridal,sport=outfit===7,coat=outfit===6,tux=outfit===4,puff=outfit===2;
      const base=graduate?0x202638:tux?0x29324a:bridal||coat?0xfffcf3:cloth;
      const trim=graduate?0x353d52:tux?0x141827:bridal?0xe9dbc9:coat?0xd4dfe6:cuff;
      const pants=tux||graduate?0x263048:bridal?0xf7ede1:sport?navy:denim;
      neck();
      // Keep the yoke higher than the ball of the arm. The cloth
      // widens into the shoulder instead of forming two hard steps.
      if(!puff){
        const rows=tux?[[-.047,.178,.139],[-.035,.183,.144],[.073,.178,.144]]:
          coat?[[-.113,.189,.152],[-.102,.199,.162],[.073,.185,.15]]:
          bridal?[[.036,.155,.124],[.112,.163,.135],[.176,.167,.14]]:
          [[-.015,.149,.109],[.021,.176,.138],[.081,.182,.144]];
        const yoke=bridal?[[.228,.169,.143],[.308,.184,.152],[.356,.187,.141],[.379,.168,.119]]:
          [[.226,.168,.138],[.353,.186,.135],
          [.397,.195,.122],[.425,.18,.115],[.446,.143,.104],[.466,.092,.081],
          [.469,.061,.059]];
        loft(trunk,base,[...rows,...yoke],near?20:mid?12:8);
      }
      if(robe)skirt(base,trim);
      else if(!tux&&!coat&&!puff){
        loft(trunk,trim,[[-.039,.184,.137],[-.032,.196,.143],[.019,.194,.147],[.033,.186,.142]]);
        if(near&&outfit===0)loft(trunk,highlight,[[-.022,.198,.145],[-.016,.198,.146]],12);
      }
      if(outfit===0){
        orb(trunk,cuff,0,.43,-.061,.183,.078,.139);
        orb(trunk,cloth,0,.442,-.074,.189,.078,.143);
        loft(trunk,cuff,[[.417,.155,.11],[.452,.142,.12],[.482,.104,.097],[.494,.07,.076]]);
        if(mid){
          for(const s of [-1,1]){
            arc(trunk,cloth,[-s*.006,.407,.118],[s*.081,.488,.135],[s*.144,.476,-.01],.023,7,6);
            if(near){
              orb(trunk,bronze,s*.055,.441,.134,.01,.01,.006,0,0,0,7,4);
              const tip=.31+s*.013;
              arc(trunk,cream,[s*.055,.441,.139],[s*.047,.386,.154],[s*.064,tip,.139],.0052);
              bar(trunk,bronze,[s*.064,tip+.006,.139],[s*.065,tip-.012,.139],.0065,6);
            }
          }
          // A soft kangaroo pocket with slant openings and a woven tab.
          loft(trunk,cloth,[[.039,.109,.013,.13],[.053,.128,.021,.13],
            [.08,.122,.024,.13],[.122,.089,.022,.13],[.146,.076,.014,.13]],near?12:8,.49);
          if(near){
            for(const s of [-1,1])arc(trunk,cuff,[s*.124,.063,.137],[s*.112,.114,.147],[s*.074,.139,.143],.005,5,4);
            cushion(trunk,bronze,.078,.061,.151,.039,.014,.005);
          }
          stitched(.212,.144,letters);
        }
      }else if(outfit===1||sport){
        // A ribbed crew neck folds back into the neckline. A solid cap
        // would pull the front normals downward across the pale inset.
        loft(trunk,sport?letters:cuff,near?[
          [.444,.14,.104],[.449,.139,.106],[.457,.126,.105],
          [.459,.122,.104,0,0,letters],[.465,.109,.099,0,0,letters],
          [.467,.105,.097],[.477,.082,.079],[.48,.066,.066],[.477,.055,.054]
        ]:[[.445,.14,.106],[.454,.128,.106],[.47,.098,.092],[.481,.055,.054]],near?20:12,.89,false);
        if(mid){
          stitched(sport?.284:.231,.144,letters);
          if(sport){
            for(const s of [-1,1]){
              arc(trunk,letters,[s*.148,.352,.092],[s*.125,.205,.103],[s*.149,.046,.091],.012);
              if(bag===1||bag===2)bar(trunk,letters,[s*.114,.412,.104],[s*.148,.35,.092],.012);
            }
            cushion(trunk,cream,0,.155,.141,.206,.127,.017);
            // Race bib 49, the university's founding year.
            for(const [x,y,X,Y] of [[-.026,.188,-.065,.145],[-.065,.145,-.014,.145],[-.026,.188,-.026,.119],
              [.019,.148,.019,.187],[.019,.187,.063,.187],[.063,.187,.063,.122],[.019,.148,.063,.148]]){
              bar(trunk,navy,[x,y,.154],[X,Y,.154],.007);
            }
            if(near)for(const s of [-1,1])for(const t of [-1,1])
              stamp(trunk,bead,s*.079,.155+t*.043,.151,.006,.006,.004,bronze);
          }else{
            if(near){
              cushion(trunk,letters,.084,.034,.129,.056,.031,.009);
              bar(trunk,cuff,[.069,.036,.135],[.099,.036,.135],.003,5);
            }
          }
        }
      }else if(puff){
        // The face of each baffle bulges around its stitch ring. Pull
        // the top of the yoke up to a folded stand collar.
        loft(trunk,cloth,[[-.04,.187,.151],[-.026,.211,.169],[.009,.218,.174],[.041,.213,.169],
          [.057,.196,.158],[.075,.207,.168],[.107,.214,.172],[.132,.211,.167],
          [.15,.192,.154],[.175,.203,.169],[.213,.207,.174],[.237,.201,.167],[.248,.189,.154]],near?16:10);
        loft(trunk,highlight,[[.247,.189,.154],[.266,.204,.167],[.299,.21,.173],
          [.327,.207,.164],[.339,.19,.154]],near?16:10);
        loft(trunk,cloth,[[.338,.19,.154],[.355,.209,.169],[.383,.21,.166],
          [.421,.203,.148],[.449,.165,.132],[.455,.135,.106]],near?16:10);
        orb(trunk,trim,0,.433,-.089,.215,.097,.153);
        loft(trunk,trim,[[.397,.164,.146],[.427,.171,.157],[.479,.146,.149],
          [.497,.125,.129],[.501,.09,.094]],near?16:10);
        if(mid){
          cushion(trunk,cuff,0,.195,.17,.032,.445,.016);
          bar(trunk,silver,[0,-.02,.179],[0,.404,.179],.004);
          bar(trunk,bronze,[0,.41,.182],[.013,.365,.187],.008);
          for(const s of [-1,1]){
            bar(trunk,cuff,[s*.154,.034,.127],[s*.089,.141,.157],.014);
            if(near){
              arc(trunk,highlight,[s*.007,.406,.163],[s*.037,.49,.166],[s*.096,.49,.11],.005,5,4);
              bar(trunk,cloth,[s*.151,.028,.132],[s*.084,.135,.163],.009);
              bar(trunk,bronze,[s*.091,.138,.168],[s*.091,.116,.172],.005,5);
            }
          }
          emblem(trunk,letters,-.068,.289,.17,.028);
        }
      }else if(bridal){
        loft(trunk,skin,[[.355,.154,.112],[.397,.178,.122],[.425,.154,.113],[.456,.101,.087],[.471,.073,.074]]);
        // The satin belt covers the top of the skirt including the first
        // row of pleats. Its bows use the same dye as the student's sash.
        loft(trunk,cloth,[[.008,.194,.158],[.023,.197,.161],[.089,.179,.15],[.109,.172,.141]],near?20:12);
        if(mid){
          for(const s of [-1,1]){
            arc(trunk,trim,[0,.348,.154],[s*.096,.413,.149],[s*.181,.391,.046],.01);
            orb(trunk,highlight,s*.039,.062,.168,.039,.026,.017,0,.09*s,s*.25,8,5);
            orb(trunk,highlight,s*.066,.076,-.162,.073,.043,.033,0,0,s*.225,9,5);
            loft(hem,cloth,[
              [-.147,.018,.008,-.177,s*.114],[-.137,.032,.009,-.183,s*.099],
              [-.036,.037,.009,-.172,s*.076],[.043,.023,.013,-.163,s*.031]
            ],near?8:6,.55);
            // A single strand crossing the neckline, set with a pendant.
            for(let i=1;i<=5;i++)
              orb(trunk,cream,s*i*.018,.407+.0019*i*i,.137-.0024*i*i,.01,.011,.01,0,0,0,7,4);
            if(near)for(let i=0;i<5;i++){
              const x=.019+.032*i;
              orb(trunk,0xfff8ed,s*x,.357+.036*sin(x*17),.148-1.99*x*x,.021,.019,.012,0,0,0,7,4);
            }
          }
          orb(trunk,bronze,0,.406,.141,.017,.021,.009,0,0,0,8,5);
          orb(trunk,bronze,0,.06,.177,.022,.021,.01,0,0,0,8,5);
          orb(trunk,cream,0,.061,.187,.013,.013,.007,0,0,0,8,4);
          cushion(trunk,cloth,0,.062,-.197,.039,.045,.032);
        }
      }else{
        if(graduate)academicHood();
        const shirt=coat?0x80abc4:cream;
        loft(trunk,shirt,[[tux?.185:.22,.003,.005,.14],[.363,.092,.047,.111],
          [.422,.09,.054,.098],[.451,.087,.053,.075],[.472,.069,.034,.07]]);
        loft(trunk,shirt,[[.438,.112,.108],[.465,.105,.102],[.487,.071,.076]]);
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
              cushion(trunk,0xecf1f4,s*.094,.012,.131,.123,.119,.031);
              bar(trunk,0xb5c7d2,[s*.039,.056,.154],[s*.15,.056,.146],.0042,5);
            }
          }
          if(mid&&!coat){
            loft(trunk,0xfffdf5,[[.376,.005,.005,.158,s*.073],[.43,.037,.012,.138,s*.053],
              [.465,.024,.011,.094,s*.062],[.477,.012,.012,.076,s*.052]],7);
          }
        }
        if(mid){
          if(tux){
            bowTie(.417,.159);
            for(let k=0;k<5;k++)orb(trunk,0xc44855,.103+.016*sin(k*TAU/5),.333+.016*cos(k*TAU/5),.155,.014,.013,.012,0,0,0,7,4);
            orb(trunk,cream,.103,.333,.169,.009,.009,.008,0,0,0,6,4);
            orb(trunk,0x426858,.122,.313,.141,.01,.024,.007,0,0,-.67,7,4);
            cushion(trunk,cream,.118,.281,.119,.068,.018,.013);
            cushion(trunk,trim,.118,.27,.12,.079,.012,.018);
            if(near)for(let i=0;i<3;i++)orb(trunk,trim,0,.343-.047*i,.157-.004*i,.005,.006,.005,0,0,0,6,4);
          }else if(graduate){
            bowTie(.402,.165);
            orb(trunk,bronze,0,.221,.185,.012,.013,.007,0,0,0,8,5);
            loft(trunk,trim,[[.029,.184,.148],[.037,.19,.155],[.08,.188,.154],[.088,.179,.141]],near?16:10);
          }else{
            cushion(trunk,cuff,-.089,.231,.146,.08,.052,.008);
            cushion(trunk,cream,-.089,.226,.152,.057,.024,.007);
            if(near){
              bar(trunk,silver,[-.089,.25,.154],[-.089,.269,.144],.006);
              bar(trunk,navy,[-.107,.226,.157],[-.071,.226,.157],.0028,5);
            }
            bar(trunk,navy,[.087,.176,.133],[.087,.263,.133],.006);
            bar(trunk,red,[.105,.176,.122],[.105,.248,.122],.006);
            cushion(trunk,0xe3eaf0,.098,.179,.135,.067,.044,.009);
            bar(trunk,trim,[0,.191,.143],[0,-.1,.165],.004,5);
          }
          for(let i=0;i<(tux?2:3);i++)orb(trunk,graduate||tux?bronze:silver,0,.147-i*.069,.153,.009,.011,.01,0,0,0,8,5);
        }
      }
      drawBag();
      // Six sides cover the width of a classmate's sleeve at street
      // distance. Keep the authored cross-sections through each bend.
      const limbShape=(bone,tone,rows)=>loft(bone,tone,rows,near?10:6);
      for(const a of limbs){
        const s=a.s,tee=outfit===1||sport||bridal;
        if(tee){
          // The elbow lies 20.5 cm down the upper arm. Taper both sides
          // towards that bend, then swell the forearm just below it.
          limbShape(a.upper,skin,[[-.231,.018,.018],[-.21,.035,.035],[-.181,.044,.044],[-.159,.048,.048],[.026,.058,.058]]);
          limbShape(a.lower,skin,[[-.225,.034,.035],[-.17,.038,.039],[-.08,.048,.048],
            [-.043,.049,.05],[.004,.045,.045],[.025,.034,.034],[.04,.014,.014]]);
          const w=bridal?.091:.08;
          limbShape(a.upper,base,[[-.122,.069,.07],[-.107,w,w],[-.051,w+.005,w+.004],
            [.003,w-.004,w-.003],[.03,.065,.066],[.049,.042,.044,0,-s*.012],[.053,.023,.024,0,-s*.017]]);
          limbShape(a.upper,bridal?cream:letters,[[-.14,.073,.074],[-.133,.079,.08],[-.11,w+.002,w+.002]]);
          if(near&&!bridal)limbShape(a.upper,cuff,[[-.137,.078,.08],[-.13,.081,.082]]);
          if(mid&&s>0&&!reduced){
            bar(a.lower,bronze,[0,-.194,0],[0,-.172,0],.045,9);
            if(!bridal){
              orb(a.lower,navy,s*.044,-.183,0,.011,.025,.025,0,0,0,8,4);
              if(near)bar(a.lower,cream,[s*.055,-.19,.007],[s*.055,-.176,-.007],.002,4);
            }
          }
        }else if(puff){
          // Three pressure seams interrupt the down filling. Leave one
          // soft round cap over the shoulder rather than a flat cut.
          for(const limb of [a.upper,a.lower])for(let j=0;j<2;j++){
            const y=-.045-j*.115,w=limb===a.upper?.092:.079;
            const rows=[[y-.058,w*.77,w*.76],[y-.045,w,w],[y+.006,w+.005,w+.003],[y+.048,w,w]];
            if(!j&&limb===a.upper)rows.push([.03,.084,.084],[.051,.065,.061,0,-s*.008],[.062,.035,.036,0,-s*.019]);
            else rows.push([y+.07,w*.74,w*.74]);
            limbShape(limb,cloth,rows);
          }
          limbShape(a.lower,cuff,[[-.224,.049,.049],[-.215,.059,.059],[-.2,.067,.067]]);
        }else{
          const wide=graduate?.006:0;
          limbShape(a.upper,base,[[-.235,.041,.041],[-.206,.063,.064],[-.169,.066,.067],
            [-.068,.069+wide,.071+wide],[-.012,.075+wide,.076+wide],[.016,.071,.072],
            [.04,.057,.059,0,-s*.008],[.052,.032,.031,0,-s*.018]]);
          if(graduate){
            limbShape(a.lower,base,[[-.185,.095,.096],[-.155,.1,.1],[-.069,.073,.074],[.004,.066,.065],[.038,.048,.048]]);
            limbShape(a.lower,stole,[[-.214,.095,.095],[-.178,.102,.102],[-.156,.102,.102]]);
            if(mid){
              bar(a.lower,bronze,[0,-.215,0],[0,-.211,0],.097);
              bar(a.lower,0x181e31,[0,-.217,0],[0,-.209,0],.089,12);
              if(near)cuffLetters(a.lower);
            }
          }else{
            const hoodie=outfit===0;
            limbShape(a.lower,base,[[-.191,.048,.047],[-.166,.059,.059],
              [-.148,hoodie?.068:.06,hoodie?.067:.061],[-.113,.064,.065],
              [-.061,.069,.069],[-.015,.064,.065],[.036,.052,.051]]);
            limbShape(a.lower,trim,[[-.212,.049,.048],[-.205,.055,.055],[-.164,.063,.063],[-.156,.06,.06]]);
            if(tux&&mid){
              limbShape(a.lower,cream,[[-.222,.044,.045],[-.206,.053,.054]]);
              if(near)for(let j=0;j<2;j++)stamp(a.lower,bead,s*(.056+j*.004),-.196+j*.019,0,.005,.007,.007,bronze);
            }
            if(hoodie&&near)limbShape(a.lower,highlight,[[-.196,.058,.058],[-.189,.06,.06]]);
          }
        }
        // A short wrist bridges the cuff and the animated hand even when
        // the palm turns right around to wave or wrap a handlebar.
        limbShape(a.lower,skin,[[-.246,.023,.024],[-.213,.032,.032],[-.184,.032,.034]]);
        loft(a.palm,skin,[[-.075,.014,.026,.006,-s*.004],[-.057,.021,.036,.004,-s*.002],[-.038,.025,.041,.004],
          [-.012,.027,.043,.005],[.017,.029,.039],[.057,.025,.033]],near?9:5);
        if(!reduced)orb(a.palm,skin,-s*.023,-.006,.034,.014,.036,.019,-.34,0,0,8,5);
        if(near){
          // Share the palm pad, then stagger the rounded fingertips so
          // they read as one relaxed hand when turned or gripping a prop.
          for(let j=0;j<4;j++){
            const reach=[.017,.022,.025,.023][j];
            orb(a.palm,skin,-s*.004,-.049-reach*.5,-.023+.018*j,.016,reach,.011,0,0,-s*.13,6,4);
          }
        }
        if(sport){
          limbShape(a.thigh,skin,[[-.294,.011,.011],[-.284,.037,.038],[-.257,.053,.056],[-.125,.074,.074],[.028,.071,.073]]);
          limbShape(a.thigh,pants,[[-.182,.089,.088],[-.13,.088,.096],[-.063,.093,.097],[.049,.08,.086]]);
          limbShape(a.shin,skin,[[-.262,.042,.049],[-.164,.048,.052],[-.091,.059,.062,-.004],[-.023,.051,.054],[.006,.052,.055],[.026,.035,.035],[.032,.013,.013]]);
          limbShape(a.shin,cream,[[-.248,.05,.053],[-.199,.056,.058],[-.18,.06,.06]]);
          if(mid){
            limbShape(a.thigh,cloth,[[-.181,.09,.09],[-.165,.09,.093]]);
            limbShape(a.shin,cloth,[[-.203,.059,.061],[-.191,.061,.063]]);
            if(near)bar(a.thigh,letters,[s*.09,-.171,.017],[s*.084,-.023,.026],.007,5);
          }
        }else{
          const casual=!tux&&!robe&&!coat;
          limbShape(a.thigh,pants,[[-.285,.046,.047],[-.26,.065,.068],[-.213,.07,.071],
            [-.112,.078,.082],[-.04,.083,.088],[.035,.077,.08],[.054,.054,.056]]);
          limbShape(a.shin,pants,[[-.263,.042,.046],[-.221,.053,.055],[-.204,.061,.063],[-.19,.064,.067],
            [-.146,.063,.066],[-.092,.069,.072,-.004],[-.029,.063,.066],[.014,.065,.064],[.038,.047,.046]]);
          // Turned-up denim or a straight trouser break over the shoe.
          if(mid&&!reduced){
            limbShape(a.shin,casual?0x425977:pants,[[-.23,.06,.066],[-.227,.067,.071],[-.203,.068,.071],[-.199,.064,.067]]);
            if(casual&&near)limbShape(a.shin,navy,[[-.21,.07,.073],[-.203,.07,.073]]);
          }
          if(tux&&near){
            bar(a.thigh,0x3f495f,[0,-.053,.087],[0,-.239,.07],.0027,5);
            bar(a.shin,0x3d475c,[0,-.025,.067],[0,-.22,.067],.0027,5);
          }
        }
        shoes(a,tux||graduate);
      }
    }
    function shoes(a,leather){
      const k=a.shoe,s=a.s;
      // Retain both support rims used by soleHeight and stepLift. All
      // stitching and laces sit above the same contact patch.
      cushion(k,leather?0x211c25:sole,0,-.069,.034,.151,.043,.235);
      if(reduced){
        loft(k,leather?0x423b41:cream,[[-.056,.07,.111,.034],[-.033,.075,.118,.034],[.043,.054,.061]],6,.75);
        if(!leather&&!bridal)bar(k,cuff,[-.035,-.016,-.077],[.035,-.016,-.077],.014,4);
        return;
      }
      loft(k,leather?0x423b41:cream,[[-.058,.069,.111,.034],[-.033,.075,.118,.034],
        [-.019,.074,.111,.03],[-.003,.069,.094,.016],[.026,.059,.072,.003],[.043,.054,.061]],n,.75);
      if(!mid)return;
      if(bridal){
        arc(k,bronze,[-.056,.018,.038],[0,.037,.133],[.056,.018,.038],.006,8);
        orb(k,cream,0,.032,.086,.017,.014,.015,0,0,0,8,4);
      }else if(!leather){
        cushion(k,cuff,0,-.015,-.078,.086,.034,.014);
        arc(k,cloth,[s*.046,.009,-.035],[s*.086,-.021,.004],[s*.058,-.029,.085],.009,6,5);
        if(near){
          bar(k,sole,[-.026,-.014,-.086],[.026,-.014,-.086],.0034,5);
          arc(k,cuff,[s*.041,-.01,.106],[s*.047,.011,.073],[s*.03,.029,.049],.006,5,4);
        }
      }
      if(!near)return;
      // Stitch across the toe, then cross the laces up the instep.
      arc(k,leather?0x302937:0xe3d4bc,[-.061,-.023,.1],[0,.002,.164],[.061,-.023,.1],.0025,8,4);
      if(!bridal)for(let i=0;i<2;i++)for(const sign of [-1,1]){
        const y=.026-i*.013,z=.065+i*.016;
        arc(k,leather?0x261e2b:0xddc7ac,[-.031*sign,y,z],[0,y-.006,z+.033],[.032*sign,y-.013,z+.016],.0036,4,4);
      }
    }

    // A complete, articulated silhouette for people occupying a few dozen
    // pixels. Colours, cuffs, hat, satchel and both feet still travel with
    // their own joints. Keep the same moving hem on gowns and robes.
    function streetOutfit(){
      const sport=outfit===7,coat=outfit===6,tux=outfit===4,short=sport||outfit===1||bridal;
      const robe=graduate||bridal;
      const base=graduate?0x202638:tux?0x29324a:coat||bridal?cream:cloth;
      const pants=graduate||tux?0x263048:bridal?cream:denim;
      const r=outfit===2?.218:.182;
      loft(trunk,base,[[-.03,r,.142],[.263,r,.152],[.388,r,.133],[.463,.08,.074]]);
      neck();
      if(robe){
        const radius=bridal?.383:.263;
        loft(hem,base,[[-.47,radius,.23],[-.156,.22,.173],[.057,.166,.124]],9);
      }
      if(graduate||tux){
        for(const u of [-1,1])bar(trunk,graduate?0xffda4d:cream,[u*.116,.405,.089],[0,.227,.152],.018);
      }else if(outfit===0||outfit===2)orb(trunk,cuff,0,.431,-.081,.187,.087,.14);
      if(bridal)cushion(trunk,cloth,0,.057,.135,.29,.058,.027);
      if(bag===2)cushion(trunk,0xab7344,-.167,.032,-.04,.126,.215,.23);
      else if(bag!==1){
        const trail=bag===3;
        cushion(trunk,trail?0x395d57:brunette?0x8e5f43:0x344762,0,.194,trail?-.205:-.166,
          trail?.343:.304,trail?.429:.39,trail?.194:.155);
      }
      for(const a of limbs){
        loft(a.upper,base,[[-.218,.062,.064],[-.026,.081,.079],[.057,.054,.05]]);
        loft(a.lower,short?skin:base,[[-.212,graduate?.098:.052,.054],[.028,.065,.064]]);
        orb(a.palm,skin,0,-.01,0,.036,.079,.043);
        loft(a.thigh,sport?navy:pants,[[-.278,.058,.06],[.048,.081,.082]]);
        loft(a.shin,sport?skin:pants,[[-.255,.064,.058],[.036,.066,.068]]);
        cushion(a.shoe,graduate||tux?0x211c25:sole,0,-.032,.033,.149,.116,.23);
      }
    }
    function drawBike(){
      const spoke=0xb9c7d0,paint=0xebb434;
      for(const k of [front,rear]){
        const hoop=(r,w,c)=>stamp(k,new T.TorusGeometry(r,w,near?7:far?3:5,near?32:far?14:18),0,0,0,1,1,1,c,0,PI/2);
        hoop(.294,.023,dark);
        if(mid)hoop(.266,.009,spoke);
        bar(k,navy,[-.054,0,0],[.054,0,0],.038);
        const count=near?9:far?2:4;
        for(let i=0;i<count;i++){
          const y=.272*cos(i*PI/count),z=.272*sin(i*PI/count);
          bar(k,spoke,[0,y,z],[0,-y,-z],.004,4);
        }
        if(near)orb(k,bronze,0,.226,0,.014,.029,.013);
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
        bar(fork,dark,[s*.166,.901,.386],[s*.269,.901,.386],.026);
      }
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
            pipe(.888,.396,.876,.438,.008,navy,u*.158,u*.225);
            arc(fork,dark,[u*.155,.89,.397],[u*.13,.903,.573],[u*.04,.636,.388],.0038);
          }
          orb(fork,bronze,.139,.928,.386,.03,.024,.027);
        }
        joint=frame;
        orb(frame,0xf3494d,0,.71,-.213,.033,.023,.027);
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
        const disc=(r,w,tone)=>bar(k,tone,[-w,0,0],[w,0,0],r,near?24:12);
        disc(.196,.042,rubber);disc(.164,.044,trim);disc(.153,.046,paint);
        disc(.065,.063,dark);
        stamp(k,new T.TorusGeometry(.186,.026,near?8:5,near?32:16),0,0,0,1,1,1,rubber,0,PI/2);
        for(const s of [-1,1]){
          bar(parent,rubber,[s*.064,.213,z],[s*.064,.406,z-.11*sign],.022);
          if(near)orb(k,bronze,.048*s,.103,.048,.006,.018,.031);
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
      cushion(fork,rubber,0,1.043,.271,.136,.061,.105);
      for(const s of [-1,1]){
        bar(frame,trim,[s*.125,.264,-.219],[s*.125,.52,-.517],.016);
        bar(fork,rubber,[0,1.023,.272],[s*.225,1.034,.238],.016);
        bar(fork,rubber,[s*.178,1.034,.244],[s*.307,1.04,.2],.024);
        if(mid){
          bar(fork,steel,[s*.204,1.033,.235],[s*.289,1.021,.278],.01);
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
        rod([.185*s,.016,.001],[.205*s,.016,.005],.022,paint);
        rod([.168*s,.014,-.009],[.183*s,.017,0],.021,alloy);
        for(let j=0;j<6;j++)rod([s*(.288+.006*j),.021,.028+.0017*j],
          [s*(.291+.006*j),.021,.029+.0017*j],.0204,grip,11);
        orb(frame,rubber,...tip,.021,.021,.022);
        bend([.176*s,.014,-.016],[.193*s,.015,-.073],[.289*s,.008,-.032],.0063,alloy);
        bend([.193*s,.013,-.031],[.094*s,.075,-.074],[.032*s,-.126,-.056],.003,0x31393f);
        // Cuffs and rounded clay fingers close around the rubber grips.
        const a=.244*s;
        // The first-person hand occupies hundreds of pixels on a desktop.
        // Align each cuff layer along the wrist and round its visible rim.
        rod([.285*s,-.043,.107],[.346*s,-.131,.176],.057,cloth,22);
        rod([.267*s,-.023,.08],[.29*s,-.051,.115],.051,navy,22);
        rod([.259*s,-.013,.068],[.268*s,-.024,.082],.049,cloth,22);
        rod([.257*s,-.011,.065],[.261*s,-.015,.071],.0465,cloth,22);
        orb(frame,skin,a,.011,.043,.049,.039,.059,-.48,.21*s,0,24,16);
        for(let i=0;i<4;i++){
          const x=(.216+i*.019)*s;
          orb(frame,skin,x,.025,.008+i*.004,.014,.022,.044,-.21,.18*s,0,15,10);
        }
        orb(frame,skin,.206*s,.004,.028,.021,.023,.042,-.47,-.23*s,0,20,14);
      }
      // Thumb-operated brass bell with a steel striker.
      rod([.124,.006,-.006],[.124,.032,-.015],.016,alloy);
      orb(frame,0x334354,.124,.034,-.015,.031,.023,.031);
      orb(frame,0xc7d3da,.124,.056,-.015,.007,.003,.007);
      rod([.139,.035,.003],[.151,.028,.026],.006,alloy);
      cushion(frame,rubber,.152,.026,.027,.023,.011,.016);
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
        const v=(u,y,d=0)=>[s*(.094+u),y,.237-u*.296-u*u*.76+d];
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
        arc(head,color,[0,.005,.26],v(-.053,.009),v(-.065,-.002),.0056);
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
      drawHead();
      if(staff)staff.uniform({trunk,head,limbs,near,mid,style,loft,bar,orb,cushion,arc});
      else {
        regalia();if(far)streetOutfit();else drawOutfit();
        if(worn){
          if(worn.extra===1||worn.frames===1)drawSpecs();
          if(worn.extra===2)drawCatBand();
          if(worn.extra===3)drawHeadset();
          if(worn.frames>1)angularFrames(worn.frames===3);
        }
      }
    }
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
    const g=new T.BufferGeometry();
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
    }
    g.setAttribute('color',new T.Uint16BufferAttribute(C,3,true));
    g.setAttribute('skinIndex',new T.BufferAttribute(joints,4));
    g.setAttribute('skinWeight',new T.BufferAttribute(weights,4,true));
    g.computeVertexNormals();
    if(reduced){
      // Keep near-field normals at full precision. Normalized signed bytes
      // give the distant Phong shader the same [-1,1] range in a quarter
      // of the space and leave all skin weights and colours unchanged.
      const a=g.attributes.normal.array,normal=new Int8Array(a.length);
      for(let i=0;i<a.length;i++)normal[i]=Math.round(a[i]*127);
      g.setAttribute('normal',new T.BufferAttribute(normal,3,true));
    }
    return {g,tones:new Uint8Array(D)};
  }
  function getGeometry(name,choice,lod){
    const model=name==='streetBody'?'body':name==='streetBike'?'bike':name;
    const fitted=model==='body'||model==='catband'||model==='headset';
    const style=fitted?choice>>3:0;
    if(model!=='body'&&model!=='bike'&&model!=='headset')choice=0;
    const key=name+'-'+style+'-'+lod,dye=choice&7,uid=key+'-'+dye;
    if(painted.has(uid))return painted.get(uid);
    if(!templates.has(key))templates.set(key,buildTemplate(model,style,lod,0,model===name?null:{extra:0,frames:0}));
    const {g,tones}=templates.get(key);
    if(dye===0){painted.set(uid,g);return g}
    const out=new T.BufferGeometry();
    out.setIndex(g.index);
    for(const [k,v] of Object.entries(g.attributes))out.setAttribute(k,v);
    const tint=g.attributes.color.clone();
    for(let i=0;i<tones.length;i++){
      if(!tones[i])continue;
      const c=swatches[dye][tones[i]-1];
      tint.setXYZ(i,c.r,c.g,c.b);
    }
    out.setAttribute('color',tint);
    painted.set(uid,out);return out;
  }

  // Millions of looks cannot sensibly live in a global template cache.
  // Each customised player owns one current outfit and reuses its attributes
  // for dye changes. Discard that outfit when the cut or LOD changes.
  function tailored(s){
    const look=s.look&~((7<<10)|(3<<18));
    if(!look&&(!s.pack||(!s.extra&&!s.frames))){
      if(s.own){s.own.g.dispose();s.own=null}
      return getGeometry(s.pack?'streetBody':'body',s.style,s.lod);
    }
    const layers=s.pack?1+s.frames+4*s.extra:0;
    const sku=look+(s.style>>3)*8388608+s.lod*33554432+layers*134217728;
    if(s.own?.sku!==sku){
      if(s.own)s.own.g.dispose();
      s.own=buildTemplate('body',s.style>>3,s.lod,look,s.pack?s:null);
      s.own.sku=sku;s.own.dye=0;
    }
    const {g,tones}=s.own,dye=s.style&7;
    if(s.own.dye!==dye){
      const tint=g.attributes.color;
      for(let i=0;i<tones.length;i++)if(tones[i]){
        const c=swatches[dye][tones[i]-1];tint.setXYZ(i,c.r,c.g,c.b);
      }
      tint.needsUpdate=true;s.own.dye=dye;
    }
    return g;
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
  function newActor(){
    const obj=new T.Group(),rig=joints.map(label=>{const b=new T.Bone();b.name=label;return b});
    for(let i=0;i<joints.length;i++)(parents[i]<0?obj:rig[parents[i]]).add(rig[i]);
    obj.updateMatrixWorld(true);
    const skeleton=new T.Skeleton(rig),meshes=Object.create(null);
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
    const geometry=name==='body'?tailored(s):getGeometry(asset,s.style,s.lod);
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
    if(mesh.geometry!==geometry)mesh.geometry=geometry;
    mesh.visible=true;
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
    k[a.thigh].scale.x=k[a.thigh].scale.z=covered?.76:staff?1:.919;
    k[a.shin].scale.x=k[a.shin].scale.z=covered?.78:staff?1:.938;
    const ky=hipY+lerp(dy*.5+dz*bend,-.025+side*.004,s.seat);
    const kz=hipZ+lerp(dz*.5-dy*bend,.265+side*.007,s.seat);
    const kneeX=foot?(x+hipX)*.5:x;
    link(k[a.thigh],hipX,hipY,hipZ,kneeX,ky,kz,thighLength);
    link(k[a.shin],kneeX,ky,kz,x,fy,fz,shinLength);
    k[a.shoe].position.set(x,fy,fz);
    k[a.shoe].rotation.set(turn,foot?foot.yawLocal:bike?0:side*.061,roll,'YXZ');
  }
  function poseArms(s,i,A,X,Y,Z,elbowX,elbowY,elbowZ,fx,roll=0){
    const a=limbs[i],b=s.rig,u=a.s;
    link(b[a.upper],u*shoulder,.384,0,u*elbowX,elbowY,elbowZ,.205);
    link(b[a.lower],u*elbowX,elbowY,elbowZ,u*X,Y,Z,.245);
    b[a.palm].position.set(u*X,Y,Z);
    b[a.palm].rotation.set(fx,A==='photo'?.54*u:0,roll,'XYZ');
    if(!staff){
      const curled=A==='bike'||A==='cheer'||A==='photo'||A==='heart'||s.fresh;
      b[a.palm].scale.set(curled?1.31:1,curled?.75:1,1);
    }
  }
  const gripTarget=V(),inverseChest=new T.Quaternion();
  function hands(s,i,A,time,g) {
    const u=limbs[i].s;
    if(staff){
      const pose=staff.gesture(s,u,time);
      if(pose){poseArms(s,i,A,...pose);return}
    }
    if(s.flying){
      const v=s.glide,lift=.056*sin(2.38*time+.92*u),tip=.054*sin(1.89*time-.37*u);
      // Hover with relaxed elbows. Reach the leading arm further forward
      // as the other trails in the turn, keeping the palms towards the ground.
      const reach=.134*u*v;
      poseArms(s,i,A,.522+.049*v,.194+.221*v+lift+.052*u,
        -.077+.15*v+reach+tip,.357,.241+.104*v+.37*lift,.016+.34*reach,-.351-.486*v);
      s.rig[limbs[i].palm].rotation.z=u*(1.031+.281*v);return;
    }
    const raised=A==='cheer'||A==='jump';
    const robe=s.design.outfit===3||s.design.outfit===5,lap=A==='crouch'&&robe;
    if(A==='bike'||s.studying||s.fresh||A==='photo'||A==='heart'||raised||A==='crouch'){
      // Place the wrists on the prop, including its rotation and pulse.
      // Desk and bicycle targets start outside the student's chest space.
      const chest=s.rig[trunk];
      let pitch=-1.03,roll=0;
      if(A==='bike'){
        const steering=s.rig[fork];
        gripTarget.set(u*(s.electric?.239:.219),s.electric?1.039:.907,s.electric?.224:.386)
          .applyQuaternion(steering.quaternion).add(steering.position);
      }else if(s.studying){
        // Trace a line on the right page while the other hand holds the
        // opposite corner. Rise slightly towards the spine of the book.
        const x=i?.158:.133+.024*sin(time*1.56),z=i?.372:.403+.031*sin(time*.73);
        gripTarget.set(u*x,.916+(.158-x)*.194,z);
        pitch=-1.489;
      }else if(raised){
        const jump=A==='jump',beat=jump?time*3.9:time*9.4;
        const x=jump?.472+.038*u:.33+.036*sin(beat-.8+u*.38),z=.034+.052*u;
        // Reach almost to full extension in mid-air. For a cheer, pump
        // the fists just out of phase with the upward push of the legs.
        const y=jump?.384+sqrt(.497**2-(x-shoulder)**2-z*z)+.009*sin(beat+u):
          .768+.044*sin(beat-.46+.28*u)+.022*u*s.flair;
        gripTarget.set(x*u,y,z);
        pitch=-2.97;roll=u*(jump?.61:.19);
      }else if(A==='crouch'&&!s.fresh){
        if(lap)gripTarget.set(.083*u,.314+.008*u,.328-.019*u);
        else gripTarget.set(.182*u,.152,.381);
        pitch=lap?-1.876:-1.08;
      }else{
        const prop=s.rig[s.fresh?letter:A==='photo'?photo:love];
        if(s.fresh)gripTarget.set(.202*u,-.047,.013);
        else if(A==='photo')gripTarget.set(.129*u,0,.002);
        else gripTarget.set(.116*u,-.025,-.005);
        gripTarget.multiply(prop.scale).applyQuaternion(prop.quaternion).add(prop.position);
        pitch=A==='photo'?-.31:-1.22;
      }
      if(A==='bike'||s.studying)gripTarget.sub(chest.position).applyQuaternion(inverseChest).divide(chest.scale);
      // Splay the elbows to clear a desk or lift the arms, otherwise tuck
      // them down. Project the hint perpendicular to the shoulder-wrist line.
      const {x,y,z}=gripTarget,dx=x*u-shoulder,dy=y-.384,d2=max(.0001,dx*dx+dy*dy+z*z);
      const reach=clamp((d2+.272**2-forearm**2)/(2*d2));
      const out=s.studying||raised||lap?1:.45,down=s.studying?.17:raised?.25:lap?.595:1;
      const along=(out*dx-down*dy-.12*z)/d2;
      const ax=out-along*dx,ay=-down-along*dy,az=-.12-along*z;
      const bend=sqrt(max(0,.272**2-reach*reach*d2)/max(.0001,ax*ax+ay*ay+az*az));
      poseArms(s,i,A,x*u,y,z,shoulder+reach*dx+bend*ax,.384+reach*dy+bend*ay,reach*z+bend*az,pitch,roll);
      if(A==='bike')s.rig[limbs[i].palm].rotation.y=s.steer;
      if(s.studying||lap)s.rig[limbs[i].palm].rotation.y=-1.21*u;
      return;
    }
    const rest=.043+u*(.041*cos(time*1.47-.09)+.045*s.flair)+.018*sin(time*2.06);
    const flex=g?g.amount*(.109+.894*g.jog+.245*g.dash):0;
    const theta=g?lerp(rest,.102+.161*g.jog+.067*g.dash,g.amount)
      +u*g.drive*g.power*(1.08-.173*g.jog+.067*s.flair):rest;
    // The forearm and wrist trail the shoulder at the two reversals.
    const tip=theta-.238-flex+(g?u*g.power*(.49*(g.follow-g.drive)+(.079+.094*g.jog)*g.drive):0);
    // A satchel sits below one elbow. Swing around it with a slightly
    // raised arm, keeping the forearm and thumb outside the front flap.
    const satchel=s.design.bag===2&&u<0;
    const room=satchel?(s.design.outfit===2?.098:.083):s.design.outfit===5?.073:robe?.038:s.design.bag===3?.032:0;
    const elbow=(staff?.241:s.design.outfit===2?.239:.218)+(satchel?room:room*.63);
    const upper=staff?.271:sqrt(.272**2-(elbow-shoulder)**2);
    const y=.384-upper*cos(theta),z=-upper*sin(theta);
    const tuck=g?g.power*(.029+.012*g.jog-(.025+.019*g.jog)*u*g.drive):0;
    const x=(staff?.24:s.design.outfit===2?.237:.212)+room-tuck*((satchel||robe)?.21:1);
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
        ex,ey,ez,-lift-.093);
      s.rig[limbs[i].palm].rotation.set(-lift-.093,1.28*w,-tilt+.194*w*cos(beat),'ZXY');
      return;
    }
    if(s.seat||!i&&s.strap){
      // Swing the free hand forward around the elbow to catch a shoulder
      // strap. Carry that pose into the seat transition if we sit down.
      const w=i?0:s.strap,sweep=sin(PI*w),puff=s.design.outfit===2;
      const ex=lerp(elbow,.287,w)+.024*sweep,ez=lerp(z,puff?.06:.026,w)+.026*sweep;
      const ey=lerp(y,puff?.148:.142,w),dx=lerp(x-elbow,-.156,w);
      const radius=sqrt(forearm**2-dx**2),lift=lerp(-tip,puff?2.41:2.495,w);
      // As the hips settle, the arms clear the knees before coming to
      // rest. Leave extra space over the folds of a long gown.
      const seat=s.seat,arc=sin(PI*seat);
      const restY=(robe?.095:.085)/s.torsoHeight,restZ=(robe?.245:.225)/s.torsoHeight;
      poseArms(s,i,A,lerp(ex+dx,.107+.008*u,seat)+.038*arc,
        lerp(ey-radius*cos(lift),restY+.004*u,seat)+.109*arc,
        lerp(ez+radius*sin(lift),restZ+.014*u,seat)+.068*arc,
        lerp(ex,.237,seat),lerp(ey,.202,seat)+.026*arc,lerp(ez,robe?.081:.043,seat)+.072*arc,
        lerp(-lift-.093,-1.41,seat),.43*w);
      const palm=s.rig[limbs[i].palm];
      palm.rotation.y=lerp(-.79*w,-1.24*u,seat);
      if(w)palm.scale.set(1+.22*w,1-.24*w,1);
      return;
    }
    poseArms(s,i,A,x,y-forearm*cos(tip),z-forearm*sin(tip),elbow,y,z,tip-.093);
    if(g&&!staff){
      const palm=s.rig[limbs[i].palm],curl=g.jog*g.amount;
      palm.rotation.y=-u*(.23*curl+.12*g.follow*g.power);
      palm.scale.set(1+.22*curl,1-.26*curl,1);
    }
  }

  const actions=new Set(['idle','walk','run','bike','crouch','jump','wave','heart','sit','cheer','photo']);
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
  // Derive the walk, jog and sprint from the distance the controller or
  // interpolated peer actually covered. No step clock is sent over the wire.
  function stridePose(s,p,A,dt,reset,metres,size,cs,sn){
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
      g.length=g.coast=g.pivot=g.cross=0;g.pace=v;
      // Begin with the shoe already on the ground at the last idle pose.
      for(let i=0;i<2;i++){
        const f=g.feet[i],x=limbs[i].s*.094;
        f.locked=!preview;f.dx=f.dz=f.da=f.release=0;f.yaw=s.heading;
        f.x=s.x+size*(cs*x+sn*.024);f.z=s.z+size*(cs*.024-sn*x);
      }
    }
    // Ignore the short gaps between network snapshots, without continuing
    // to march through a wall or animating a paused photograph.
    g.coast=go?.078:moving?max(0,g.coast-dt):0;
    const active=g.coast>0;
    g.time=clamp(g.time+dt*(active?6.8:-4.65));
    if(g.time<=0)return null;
    g.amount=smooth(g.time);g.adjust=dt*2.24;
    const pace=g.pace=lerp(g.pace,go?v:0,1-exp(-dt*(p.id==='self'?12:9)));
    const jog=g.jog=smooth((pace-1.5)/2.5),dash=g.dash=smooth((pace-4.12)/4.33);
    if(go&&v>0){
      const stride=studentStride(v);
      g.length=g.length?lerp(g.length,stride,1-exp(-dt*13)):stride;
      s.phase=(s.phase+dt*min(2.61,v/g.length))%1;
    }
    const heading=metres>.001?((p.x-s.x)*sn+(p.z-s.z)*cs)/metres:1;
    const cross=metres>.001?((p.x-s.x)*cs-(p.z-s.z)*sn)/metres:0;
    g.pivot=lerp(g.pivot,1-clamp(heading),1-exp(-dt*21));
    g.cross=lerp(g.cross,cross,1-exp(-dt*22));
    // Phase zero is mid-stance. The support part shortens at running
    // speeds while the swing remains long enough for a full knee recovery.
    const support=.697-.052*smooth((pace-2.14)/1.17);
    g.duration=min(.61,support/max(.51,g.length))*(1-.415*g.pivot);
    g.lengthScale=1-.248*g.pivot;
    g.reach=g.length*g.duration*g.lengthScale;
    const a=s.phase*TAU;
    g.drive=-sin(a-.078);
    g.follow=-sin(a-.41);
    g.step=g.amount*(.48+.52*smooth(pace/1.36))*(1-.47*g.pivot);
    g.power=g.step*(.53+.29*jog+.18*dash);
    return g;
  }
  // Integral of a smoothstep speed ramp, with zero acceleration at both ends.
  function rollFoot(t){return t*(2-t*t*(2-t))}
  function strideFoot(g,i,p,phase,size,cs,sn,theta,hipY){
    const f=g.feet[i],u=limbs[i].s;
    const {jog,dash,duration,amount}=g;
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
      const slope=max(.01,g.length*(1-duration)*g.lengthScale);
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
    const x=u*.094;
    // Lead into the new heading, keeping both knees on their own side.
    const lead=u*clamp(.105*u*g.cross,-.019,.077);
    // On stopping let the free foot come home first, then release the
    // supporting foot. Keep the interval short for repeated direction taps.
    const rest=g.coast>0?amount:smooth((g.time-(abs(q-.5)<.25?.32:0))/.68);
    z=lerp(.024,z,rest);
    // Lock the contact point in world space. Catch the descending heel
    // a little earlier in sharp turns. Limit the correction on reversals.
    const plant=stance||(g.pivot>.064&&t>.84&&lift*g.step<.0065);
    if(plant&&g.coast>0&&!preview){
      if(!f.locked){
        f.x=p.x+size*(cs*(x+lead)+sn*z);f.z=p.z+size*(cs*z-sn*(x+lead));
        f.yaw=theta;f.locked=true;
      }
      const a=(f.x-p.x)/size,b=(f.z-p.z)/size;
      const dx=cs*a-sn*b-x,dz=cs*b+sn*a-z;
      f.dx=clamp(dx*u,-.021,.092)*u;
      f.dz=clamp(dz,max(-.121,f.dz-g.adjust),min(.121,f.dz+g.adjust));
      f.da=clamp(atan2(sin(f.yaw-theta),cos(f.yaw-theta)),-.423,.423);
      // Release an unreachable anchor instead of dragging the sole.
      f.release=min(.022,.177*(abs(dx-f.dx)+abs(dz-f.dz)));
    }else{
      f.locked=false;
      if(g.coast>0&&t>.43)f.dx=f.dz=f.da=f.release=0;
    }
    const recover=plant?1:1-smooth(t/.43);
    const k=recover*(g.coast>0?1:rest);
    const yaw=f.yawLocal=u*.061+k*f.da;
    angle*=g.step;
    // Rotate about the heel or the toe of the actual bevelled sole.
    const offset=(1-cos(angle))*(angle>0?.15104:-.08304)+.085985*sin(angle);
    f.xLocal=x+k*f.dx+(plant?0:rest*lead*smooth((t-.45)/.45))+sin(yaw)*offset;
    f.turn=angle;
    // Roll off a planted foot as the hips pivot beyond it.
    const pivot=max(0,abs(yaw-u*.061)-.116)*g.step;
    f.weight=amount;
    const settle=g.coast>0?(!stance&&g.time<1?.022*sin(PI*g.time)*sin(PI*t):0):.032*sin(PI*rest);
    f.lift=g.step*lift+.031*pivot+k*f.release+settle;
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
    const {face,features,mood,height,outfit}=s.design;
    const stature=staff?1.026+.015*sin(s.seed):studentDyes.height[height]/165;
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
    const upright=1+.104*seat;
    s.obj.scale.setScalar(scale);
    r[trunk].scale.set(s.torsoHeight,s.torsoHeight*upright,s.torsoHeight);
    s.obj.position.set(p.x,axleHeight,p.z);s.obj.rotation.set(pitch,theta,cycle||s.flying?s.tilt:0,'YXZ');
    if(fresh||s.action!==A){
      s.start=t;s.action=A;
    }
    const portrait=preview||typeof mode!=='undefined'&&(mode?.kind==='camera'||mode?.kind==='wed');
    const still=immediate&&!staff&&typeof reduceMotion==='function'&&reduceMotion();
    const age=max(0,t-s.start),time=(still?0:t)*(1+.042*s.flair)+s.seed+5.3*s.flair;
    const g=stridePose(s,p,A,dt,reset,tracked?moved:0,stature,cs,sn);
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
    const poise=rest*((suitShot||gownShot)?.36:portrait?.58:1);
    const balance=poise*(.019*sin(time*.763)+.013*s.flair);
    const adjust=(time+12)%12;
    s.strap=poise&&!portrait&&!still&&(s.design.bag===0||s.design.bag===3)&&outfit!==3&&outfit!==5?
      poise*smooth((adjust-4)/.63)*smooth((7.4-adjust)/.68):0;
    // Lengthen the standing stride without lifting seated riders off
    // their saddles or benches. The soles keep their old world anchors.
    const rise=staff?.24:cycle?0:crouch?.181:.235*(1-seat);
    const hipY=rise+(g?lerp(.608+breathing,.586+(.018-.039*g.jog-.009*g.dash)*cos(2*phase),g.step):
      (s.electric?.793:cycle?.824:crouch?.337:suitShot?.618:lerp(.608,.516,seat))+bob);
    const hipZ=s.electric?-.238:cycle?-.123:crouch?-.119:
      (sit&&s.onBench?.276*(1-smooth((s.sitting-.21)/.79)):.072*settle)-.015*seat;
    const lean=s.flying?.355+.582*s.glide:s.electric?.2:
      cycle?.302+s.pedal*(.078+.016*bounce):crouch?.45:s.studying?.193:
      seat?seat*(.055+.02*sin(time*1.51))+.246*settle:shutter?.086:
      (g?g.amount*(.046+.135*g.jog+.083*g.dash+.023*g.jog*sin(2*phase-.21)):0)+
      poise*((mood===3?.054:mood===5?-.018:.009)-.012*breath);
    const swing=g?.power||0,drive=cycle?s.pedal*sin(phase):0;
    const twist=g?g.drive*swing*(1+.21*g.jog):cycle?.34*drive+.66*s.steer:0;
    const sway=balance+(g?cos(phase-.095)*g.step*(.026-.01*g.jog):cycle?.013*drive:
      greeting?.018*greeting*sin(time*4.1):heart?.018*sin(time*2.95):0);
    s.shift=g?balance+(sway-balance)*.72:cycle?sway*.39:balance;
    const bodyRoll=cycle?-.21*s.tilt-.028*drive:
      balance*1.22-(g?(sway-balance)*1.89:0)-(s.flying?0:.017*s.turn)+.072*greeting+
      (heart?.066*sin(time*2.95):.013*sin(time*1.4));
    // Lift the shoulders a little under the veil, leaving the skirt,
    // foot contacts and the distance between the pair untouched.
    const shoulderLift=gownShot?.039:0;
    r[trunk].position.set(sway,hipY+shoulderLift,hipZ);
    const chestYaw=twist*.139+balance*2.3-.042*s.strap;
    r[trunk].rotation.set(lean,chestYaw,bodyRoll,'YXZ');
    if(cycle||s.studying)inverseChest.copy(r[trunk].quaternion).invert();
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
    const faceY=staff?.566:[1,1.017,.93,.973][face]*.56;
    const headY=staff?.656:.515+faceY*(face===2?.195:.214);
    r[head].scale.set(staff?.393:[.434,.421,.46,.443][face],faceY,staff?.47:.476);
    r[head].position.set(0,headY+.0035*breath,.015);
    // Occasionally look up from the path. In a portrait keep the gaze
    // on the lens and preserve intentional expressions through exposure.
    const glance=portrait?0:poise*smooth((sin(time*.841)-.43)/.57);
    const look=s.studying?.091*sin(time*1.56):cycle||shutter||s.fresh?0:
      (portrait?.023:.056)*sin(time*1.13)*(g?1-g.amount:1)+.238*glance*(s.flair<0?-1:1);
    const tiltFace=rest*(mood===2?.103:mood===3?-.082:mood===4?.067:mood===7?-.063:.036*s.flair);
    r[head].rotation.set((s.studying?.791:-lean*.824)+(shutter?.076:heart?.052:-.016)+.014*sin(time*2.1)
      +rest*(mood===3?.1:mood===6?-.058:0)-.052*glance,
      -chestYaw+(s.studying||s.fresh||portrait?0:s.turn*.078)+look,
      angle+tiltFace-bodyRoll*.66-(cycle||s.flying?s.tilt*.39:0),'YXZ');
    r[hair].rotation.set((s.flying?.372:cycle?.119:.018)+bounce*(.012+.067*swing),.029*nod-.23*look,-.042*twist-.33*tiltFace);
    if(staff)r[mouth].position.set(0,-.105,.201);
    else r[mouth].position.set(0,-.105,.202);
    r[mouth].scale.set(cheery||wave||heart?1.13:1,cheery||wave?1.28:1,1);
    const blinkT=(time+9.6)%9.6;
    const closed=mood===1||mood===3||cheery;
    const smile=heart&&cos(age*3)>.47||wave&&age>.31&&age<.69;
    const blink=closed?1:portrait||still?0:smile?1:
      smooth(1-min(abs(blinkT-1.24),abs(blinkT-6.63))/.116);
    const wheel=phase;
    if(cycle){
      r[fork].rotation.y=s.steer;
      r[fork].position.set(-.353*sin(s.steer),0,.353*(1-cos(s.steer)));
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
      r[photo].position.set(-.034,r[head].position.y-.043,.215);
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
    let ground=axleHeight;
    if(jump&&outdoors){
      const h=groundAt(p.x,p.z,dy);if(isFinite(h)&&dy-h<4&&dy>h)ground=h;
    }
    if(!s.flying)mark(p.x,ground,p.z,theta,cycle?.77:.87,cycle?1.93:.82,pitch);
    for(let i=0;i<2;i++){
      const a=limbs[i],u=a.s,closing=(shutter||mood===2)&&i?1:blink;
      const e=[.091,.097,.084,.095][features],t=[.201,.198,.205,.198][features];
      r[a.eye].position.set(u*e,features===3?-.012:-.019,t);
      r[a.eye].rotation.set(0,.38*u,(mood===5?-.219:mood===4?.171:features===1?.196:.031)*u);
      const open=closing>.78?.001:1;
      r[a.eye].scale.set(open*[1,1.182,1.067,.88][features],
        max(.001,1-closing)*[1,.742,1.14,.915][features]*(mood===5?.541:1)*(staff?1:.376),open);
      r[a.blink].position.copy(r[a.eye].position);
      r[a.blink].rotation.copy(r[a.eye].rotation);
      r[a.blink].scale.setScalar(closing>.78?1:.001);
      if(!staff)r[a.blink].scale.y*=.54;
      hands(s,i,A,time,g);
      const foot=g?strideFoot(g,i,p,s.phase,stature,cs,sn,theta,hipY):null;
      let fy=.091,fz=.024,turn=0,spread=.094,heelRoll=0;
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
        fz=lerp(.024,.288-.032*u,step);spread=.094+.013*step;
        fy+=.032*sin(PI*step);
      }else if(crouch){
        fz=.034*u;spread=.15;
      }else if(jump){
        fz=u>0?.199:-.188;fy=u>0?.191:.132;turn=u>0?-.179:.383;spread=.145;
      }else if(foot){
        fy+=foot.lift;fz=foot.zLocal;turn=foot.turn;spread=foot.xLocal*u;
      }else if(greeting||cheery){
        const w=cheery?1:greeting;
        spread=cheery?.151:.094+.021*w;fz=lerp(.024,.018*u,w);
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
    }
    const style=s.style>>3;
    let top=staff?.233:[.259,.261,.388,.298][style];
    if(s.extra===2)top=max(top,style===3?.402:.368);
    if(s.extra===3)top=max(top,style===3?.354:.316);
    const capped=outfit===3&&p.hatAway!==true;
    r[mortar].scale.setScalar(capped?1:.001);
    r[chignon].scale.setScalar(capped?.001:1);
    if(capped)top=.319;
    if(outfit===5)top=max(.296,top);
    s.yTop=axleHeight+(hipY+shoulderLift)*s.obj.scale.y+((headY*cos(lean)+top*faceY)*upright-.015*sin(lean))*stature+.007;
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
  let serial=0;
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
      // Keep a small warm set for nearby room changes. When a whole class
      // leaves, free individual outfits while retaining the light skeletons.
      if(pool.length>6&&s.own){
        s.own.g.dispose();s.own=null;s.meshes.body.geometry=empty;
      }
    }
    for(const p of list){
      if(!p||!seen.has(p.id)||!Number.isFinite(p.x+p.y+p.z))continue;
      let s=active.get(p.id),fresh=!s;
      if(!s){
        s=pool.pop()||newActor();
        students.add(s.obj);active.set(p.id,s);s.slot=p.id;
        let h=0;for(const c of String(p.id))h=(h*31+c.charCodeAt(0))>>>0;
        s.seed=(h%967)*.0271;
      }
      if(s.stamp===serial)continue;
      if(staff){s.duty=p.duty;s.weight=p.weight}
      else if(!preview&&B.traffic)B.traffic.players.push(p);
      s.stamp=serial;s.style=clamp(p.color|0,0,31);s.extra=staff?0:clamp(p.extra|0,0,3);
      let look=staff?0:clamp(p.look|0,0,0x7fffff);
      const dress=p.costume==='graduate'?3:p.costume==='suit'?4:p.costume==='gown'?5:0;
      if(dress)look=styleWith(styleWith(look,'outfit',dress),'bag',1);
      if(look!==s.look){s.look=look;s.design=decodeStyle(look)}
      s.frames=s.design.frames;
      if((dress||s.design.outfit===3)&&s.extra>1)s.extra=0;
      if(s.extra===1&&s.frames)s.extra=0;
      const d=camera?.position?camera.position.distanceToSquared(s.obj.position.set(p.x,p.y,p.z)):0;
      const busy=seen.size>16&&p.id!=='self';
      const near=busy?5.8*groupScale:11*zoom,mid=busy?17*groupScale:39*zoom;
      s.lod=preview?previewLOD:d<=priority||d<(near+(s.lod===0?2:0))**2?0:d<(mid+(s.lod===1?4:0))**2?1:2;
      s.pack=!special&&!p.costume&&p.id!=='self'&&s.lod>0;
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
    const coat=(person?.look>>>13)&7,tone=(person?.look>>>7)&7,dye=person?.color&7;
    const model=electricLoan(),id=model*512+coat*64+tone*8+dye;
    if(id===worn)return;
    worn=id;
    const gripFit=grips[model]??=buildTemplate('handlebar',model,0);
    grip.geometry=gripFit.g;
    const skin=rgb(studentDyes.skin[tone]),short=coat===1||coat===5||coat===7;
    const sleeve=short?skin:coat===3?rgb(0x202638):coat===4?rgb(0x29324a):
      coat===6?rgb(0xe9eced):swatches[dye][0];
    const edge=short?skin:coat===3?swatches[dye][-stole-1]:coat===4||coat===6?rgb(cream):swatches[dye][1];
    const attr=gripFit.g.attributes.color;
    for(let i=0;i<gripFit.tones.length;i++){
      const tag=gripFit.tones[i];
      if(!tag)continue;
      const c=tag===6?skin:tag===7?edge:sleeve;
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
    // wide FOV. A portrait frame already has enough clearance.
    const scale=max(min(.39,.18*fov/coverage),1.5*(ctx.camera.near||.045)*fov/coverage);
    grip.scale.setScalar(scale);
    grip.position.set(0,-coverage*.789*scale,-coverage*scale/fov);
  });
  return {handlebar,...api};
}
