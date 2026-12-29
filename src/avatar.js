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
      if(!spheres.has(id))spheres.set(id,new T.SphereGeometry(1,u,a));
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
    function loft(k,c,rows,count=n,power=.89){
      if(reduced)count=min(count,k===head?(far?9:14):(far?6:9));
      for(let j=0;j<rows.length;j++){
        const [y,w,d,z=0,x=0]=rows[j],a0=P.length/3;
        for(let i=0;i<count;i++){
          const a=i*TAU/count,sn=sin(a),cs=cos(a);
          point(k,x+w*Math.sign(sn)*abs(sn)**power,y,z+d*Math.sign(cs)*abs(cs)**power,c);
        }
        if(j)for(let i=0;i<count;i++){
          const a=a0-count+i,b=a0-count+(i+1)%count;
          I.push(a,b,a+count,b,b+count,a+count);
        }
        if(j===0||j===rows.length-1)for(let i=1;i<count-1;i++){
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
      // Shape only the lower loft. All hair, earpieces and eyewear follow
      // the head bone and continue to fit when the chin or cheek width changes.
      const cheeks=[
        [1,1,1,1,1],[.68,.72,.82,.926,.966],
        [1.31,1.197,1.125,1.065,1.016],[1.78,1.35,1.19,1.065,1.012]
      ][face];
      const cut=[[-.214,.042,.043,.018],[-.197,.108,.108,.016],[-.161,.16,.159,.014],
        [-.108,.205,.189,.013],[-.048,.231,.205,.011],[.015,.237,.209,.009],[.074,.221,.193,.008],
        [.136,.19,.159],[.186,.133,.107],[.212,.036,.038]];
      for(const [i,r] of cut.entries())if(i<5)r[1]*=cheeks[i];
      if(face===3){cut[1][0]=-.21;cut[2][0]=-.19}
      if(face===2){cut[0][0]=-.195;cut[1][0]=-.184}
      const profile=far?cut.filter((_,i)=>i!==1&&i!==6&&i!==8):cut;
      loft(head,skin,profile,near?26:mid?16:10,.986);
      const iris=[0x845135,0x426b73,0x85557b,0xb77336][features];
      const nose=[0,0,0,.003][features],rosy=mood===3||mood===2;
      const blush=[0xf18c80,0xf19c90,0xfda38a,0xe78264,0xd57758,0xbe6f52,0x995043,0x854343][skinI];
      if(!staff&&mid)loft(head,skin,[[-.084,.013,.009,.207],[-.072,.028,.017,.212],
        [-.059,.022,.027+nose,.215],[-.024,.013,.019,.214],[.006,.009,.009,.214]],near?9:6);
      for(const a of limbs){
        const s=a.s;
        if(mid)orb(head,skin,s*.231,-.04,.001,.034,.048,.035);
        if(near){
          orb(head,skinShadow,s*.243,-.043,.021,.014,.024,.014);
          if(brunette||bridal)orb(head,bronze,s*.243,-.073,.016,.012,.013,.012);
          const brow=mood===4?.019:mood===6?.012:mood===5?-.021:features===3?-.009:0;
          if(staff)arc(head,hairTone,[s*.054,.019,.215],[s*.089,.033,.206],[s*.132,.019,.182],.006);
          else arc(head,hairTone,[s*.052,.025+brow,.214],[s*.089,.042+brow*.4,.204],[s*.137,.029-brow*.46,.178],features===3?.008:.0056);
        }
        if(staff){
          orb(a.eye,ink,0,0,0,.032,.012,.012);
          if(near)orb(a.eye,0xefe5d5,-.006,.004,.012,.003,.003,.003);
          arc(a.blink,ink,[-.026,0,.004],[0,.006,.009],[.026,0,.004],.004);
          continue;
        }
        const shade=face===1?.152:face===3?.173:face===2?.17:.163;
        if(rosy)orb(head,blush,s*.144,-.075,shade,.049,.018,.008,.25,s*.675,.05*s,near?13:7,near?8:4);
        if(near)for(let i=0;i<3;i++){
          if(features===3){
            orb(head,0xa86249,s*(.12+i*.014),-.065-.015*(i%2),shade+.04-i*.01,.004,.004,.003);
          }else if(rosy)bar(head,skinI<4?0xe9796d:0xf9b17d,
            [s*(.126+i*.011),-.082,shade+.024-i*.009],[s*(.13+i*.011),-.069,shade+.022-i*.009],.0017,4);
        }
        orb(a.eye,ink,0,.001,0,.0285,.0377,.0144);
        if(mid)orb(a.eye,iris,0,-.014,.008,.017,.016,.0065);
        if(features===2&&near)emblem(a.eye,cream,-.007,.012,.016,.011);
        else orb(a.eye,0xfff9ee,-.007,.014,.0127,.0082,.0086,.0047,0,0,0,8,5);
        if(near){
          orb(a.eye,0xffe6cf,.008,-.012,.0139,.0045,.0045,.0033,0,0,0,7,4);
          if(brunette||features===1)arc(a.eye,ink,[0,.032,0],[s*.023,.029,-.002],[s*.034,.041,-.003],.0044,4,4);
          if(features===1)arc(a.eye,ink,[s*.01,.025,.006],[s*.031,.016,.003],[s*.042,.028,.001],.005);
        }
        arc(a.blink,ink,[-.025,-.006,.004],[.002,.021,.01],[.026,-.006,.004],.0053);
      }
      const lips=skinI>4?0x5c2434:0x9e4450;
      if(staff)arc(mouth,0x7e4037,[-.046,.006,.003],[0,-.008,.007],[.046,.006,.003],.004);
      else if(mood===1||mood===6){
        const o=mood===6;
        orb(mouth,0x85293d,0,-.007,.008,o?.023:.04,o?.028:.032,.009,.325);
        if(mid){
          if(!o)orb(mouth,cream,0,.009,.019,.032,.009,.007,.325);
          orb(mouth,0xf89090,0,-.022,.011,o?.013:.024,.01,.006,.325);
        }
      }else if(mood===7){
        for(const s of [-1,1])arc(mouth,lips,[s*.034,.004,.005],[s*.018,-.022,.004],[0,.004,.004],.0053);
      }else if(mood===4)arc(mouth,lips,[-.024,-.013,.005],[.002,.011,.006],[.022,-.009,.005],.0052);
      else if(mood===5)arc(mouth,lips,[-.02,-.006,.005],[0,-.009,.004],[.021,-.004,.005],.005);
      else arc(mouth,lips,[-.045,.006,.003],[0,-.012,.007],[.045,.006,.003],.0056);
      orb(head,hairTone,0,cap?.048:.083,-.047,cap?.238:.251,cap?.135:.177,cap?.185:.216,0,0,0,near?19:12,near?11:7);
      if(!far||!long)orb(head,hairTone,0,.013,-.119,.221,.199,.136);
      for(const side of [-1,1]){
        if(!far||!brunette)orb(head,hairTone,side*.217,.012,-.025,.04,.12,.087,.068*side);
        if(!cap)orb(head,hairTone,side*.164,.127,.077,.102,.091,.137,.147,side*.39,-side*.63);
        else orb(head,hairTone,side*.183,.075,.062,.065,.06,.117,.041,side*.37,-side*.35);
      }
      if(long||bun){
        for(const side of [-1,1]){
          orb(head,hairTone,side*.093,.165,.124,.146,.077,.078,.148,side*.41,-side*.477);
          orb(head,hairTone,side*.203,.04,.096,.043,.105,.051,.184,side*.42,.29*side);
          if(near)arc(head,hairLight,[side*.009,.191,.195],[side*.087,.156,.188],[side*.166,.101,.15],.0044);
          if(long){
            orb(hair,hairTone,side*.193,-.118,-.04,.077,.225,.101,-.13,.182*side,.09*side);
            if(!far)orb(hair,hairTone,side*.196,-.164,.017,.069,.187,.075,-.157,0,.142*side);
          }
        }
        if(long){
          orb(hair,hairTone,0,-.108,-.144,.243,.257,.117,-.178);
          orb(hair,hairTone,0,-.26,-.173,.218,.141,.096,.124);
          if(near)for(let i=-2;i<=2;i++)arc(hair,hairLight,[i*.068,.035,-.242+.012*i*i],[i*.082,-.129,-.283+.011*i*i],[i*.07,-.313,-.261+.011*i*i],.004);
        }else{
          orb(chignon,cloth,0,.229,-.072,.104,.049,.095);
          orb(chignon,hairTone,0,.284,-.09,.123,.104,.107,0,0,.16,near?16:10,near?10:6);
          if(near){
            arc(chignon,hairLight,[-.088,.307,-.004],[-.014,.335,.037],[.065,.352,-.022],.005);
            for(let i=0;i<5;i++)orb(chignon,cream,.145+.021*sin(i*TAU/5),.163+.02*cos(i*TAU/5),.154,.015,.015,.013);
            orb(chignon,bronze,.145,.163,.175,.011,.011,.011);
          }
        }
      }else{
        if(!cap){
        orb(head,hairTone,-.039,.172,.112,.178,.077,.108,.156,-.381,.359);
        orb(head,hairTone,.134,.132,.118,.11,.073,.084,0,.434,-.684);
        if(near){
          arc(head,hairLight,[-.149,.107,.161],[-.078,.181,.219],[.064,.211,.211],.0054);
          for(let i=0;i<3;i++)orb(head,hairTone,-.131+.051*i,.133+.019*i,.156+.014*i,.05,.078,.042,.348,-.203,-.67);
        }
        }
        if(cap&&!staff&&!graduate&&!bridal){
          orb(head,hairTone,-.048,.111,.151,.123,.032,.054,0,-.24,.086);
          loft(head,cloth,[[.113,.262,.257],[.158,.266,.254],[.198,.246,.229],[.254,.177,.183],[.283,.05,.05]],near?22:12);
          orb(head,cuff,0,.119,.231,.212,.019,.14,.078,0,0,near?17:10,6);
          orb(head,stitch,0,.284,0,.024,.013,.024);
          if(mid){
            emblem(head,letters,0,.181,.242,.043,.143);
            orb(head,highlight,0,.182,-.243,.043,.028,.009);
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
        orb(mortar,bronze,0,.299,0,.019,.011,.019);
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
          for(let k=-3;k<=3;k++)orb(hair,frost,k*.078,-.561+.016*k*k,-.299,.068,.086,.06);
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
        // A cotton messenger satchel, slim strap and inked pocket.
        cushion(trunk,0xab7344,-.167,.032,-.04,.126,.215,.23);
        cushion(trunk,0xd7a566,-.191,.096,-.04,.104,.111,.245);
        if(mid){
          arc(trunk,0x78503a,[.146,.411,-.06],[.133,.469,.159+more],[.097,.338,.124+more],.016);
          arc(trunk,0xa47244,[.146,.411,-.06],[.147,.456,-.218],[-.161,.067,-.171],.016);
          arc(trunk,0xd99a57,[.097,.338,.124+more],[-.008,.271,.194+more],[-.166,.057,.099],.016);
          orb(trunk,bronze,-.242,.077,-.04,.011,.024,.023);
          if(near){
            bar(trunk,0x87512f,[-.24,.129,-.04],[-.24,.054,-.04],.016,6);
            for(const s of [-1,1])bar(trunk,0x805034,[-.196,.139,.074*s-.04],[-.241,.121,.074*s-.04],.006,5);
            bar(trunk,bronze,[.017,.284,.151+more],[.049,.251,.151+more],.006,6);
          }
        }
        return;
      }
      const trail=bag===3;
      const fabric=trail?0x395d57:brunette?0x8e5f43:0x344762;
      const depth=trail?.039:0;
      if(near){
        // The canvas tapers towards the shoulder yoke. Leave the front
        // panel broad enough for the embroidered patch and zip pocket.
        const z=-.166-more-depth,w=.152+depth*.5,d=.0775+depth*.5;
        loft(trunk,fabric,[[-.001-depth*.5,w*.77,d*.79,z],[.019-depth*.5,w,d,z],
          [.16,w,d*1.05,z],[.295,w*.962,d,z],[.346+depth*.4,w*.85,d*.924,z],
          [.381+depth*.5,w*.61,d*.75,z],[.39+depth*.5,w*.38,d*.633,z]],16,.592);
        arc(trunk,navy,[-.053,.38,z],[0,.477+depth,z],[.053,.38,z],.01,6,5);
      }else cushion(trunk,fabric,0,.194,-.166-more-depth,.304+depth,.39+depth,.155+depth);
      if(!mid)return;
      const back=-.24-more-depth*1.5;
      cushion(trunk,trail?0x658777:0x5f7184,0,.129,back,.245,.153,.056);
      cushion(trunk,cream,0,.28,back-.006,.139,.061,.023);
      if(near){
        // Reverse the horizontal axis for the embroidery on the rear.
        stitched(.262,back-.02,navy,-.643);
        const seam=trail?0x293d37:brunette?0x70412d:navy;
        bar(trunk,seam,[-.1,.174,back-.029],[.1,.174,back-.029],.0046,5);
        for(const s of [-1,1]){
          arc(trunk,seam,[s*.143,.16,back+.046],[s*.134,.376,back-.012],
            [s*.039,.386+depth*.5,back+.026],.005,6,5);
        }
        bar(trunk,0xe8e1ca,[-.081,.093,back-.029],[.081,.093,back-.029],.005,5);
      }else cushion(trunk,cloth,0,.28,back-.019,.089,.019,.008);
      bar(trunk,bronze,[-.083,.174,back-.031],[-.08,.125,back-.037],.008);
      for(const s of [-1,1]){
        arc(trunk,fabric,[s*.108,.349,-.173-more],[s*.155,.566+more,.056+more],[s*.13,.344,.105+more],.024);
        arc(trunk,fabric,[s*.13,.355,.105+more],[s*.134,.201,.151+more],[s*.172,.111,.008],.019);
        bar(trunk,bronze,[s*.129,.249,.124+more],[s*.134,.285,.124+more],.019);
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
      loft(trunk,skin,[[.399,.084,.071],[.451,.065,.062],[.485,.054,.055],
        [.545,.054,.058],[.584,.044,.039]],near?13:8);
    }
    function drawOutfit(){
      const robe=graduate||bridal,sport=outfit===7,coat=outfit===6,tux=outfit===4,puff=outfit===2;
      const base=graduate?0x202638:tux?0x29324a:bridal||coat?0xfffcf3:cloth;
      const trim=graduate?0x353d52:tux?0x141827:bridal?0xe9dbc9:coat?0xd4dfe6:cuff;
      const pants=tux||graduate?0x263048:bridal?0xf7ede1:denim;
      neck();
      // The down jacket already covers the entire torso and waistband.
      if(!puff){
        const hemRows=tux?[[-.047,.178,.139],[-.035,.183,.144],[.073,.182,.148]]:
          [[-.021,.149,.109],[.009,.171,.13],[.081,.179,.143]];
        loft(trunk,base,[...hemRows,[.226,.164,.138],[.357,.186,.133],[.406,.173,.117],
          [.445,.107,.093],[.466,.071,.064]],near?18:mid?12:8);
      }
      if(robe){
        // The hem has its own bone so the cloth follows the lap while seated
        // and compresses when crouching for the first row of a group photo.
        const flare=bridal?.383:.263;
        loft(hem,base,[[-.467,flare,.226],[-.429,flare+.003,.227],[-.295,flare*.831,.199],
          [-.104,.217,.166],[.023,.176,.141],[.065,.164,.123]],near?24:mid?16:9,.93);
        if(mid){
          loft(hem,trim,[[-.475,flare+.003,.23],[-.457,flare+.004,.233]]);
          for(let i=-4;i<=4;i++){
            const a=i*.3;
            arc(hem,bridal?0xf3e3d1:0x32384b,
              [.191*sin(a),-.042,.149*cos(a)],[flare*.66*sin(a),-.2,.195*cos(a)],[flare*sin(a),-.453,.233*cos(a)],bridal?.014:.008);
          }
        }
      }else if(!tux&&!coat&&!puff){
        loft(trunk,trim,[[-.036,.166,.126],[-.025,.18,.137],[.017,.179,.14],[.022,.174,.134]]);
      }
      if(outfit===0){
        orb(trunk,cuff,0,.43,-.04,.189,.074,.153);
        orb(trunk,cloth,0,.438,-.066,.193,.079,.144);
        if(mid){
          if(near)for(const s of [-1,1]){
            arc(trunk,cream,[s*.041,.438,.106],[s*.037,.394,.142],[s*.051,.316,.139],.0052);
            orb(trunk,bronze,s*.051,.31,.14,.008,.013,.008);
          }
          cushion(trunk,cuff,0,.082,.13,.205,.093,.029);
          cushion(trunk,cloth,0,.091,.135,.193,.081,.027);
          stitched(.217,.141,letters);
        }
      }else if(outfit===1||sport){
        loft(trunk,sport?letters:cuff,[[.424,.125,.104],[.447,.112,.099],[.46,.085,.08]]);
        if(mid){
          stitched(sport?.284:.231,.141,letters);
          if(sport){
            for(const s of [-1,1]){
              bar(trunk,letters,[s*.147,.328,.086],[s*.149,.046,.09],.013);
              bar(trunk,letters,[s*.123,.392,.105],[s*.145,.324,.093],.012);
              bar(trunk,cloth,[s*.079,.16,.152],[s*.079,.085,.152],.007);
            }
            cushion(trunk,cream,0,.155,.139,.199,.116,.017);
            // Race bib 49, the university's founding year.
            for(const [x,y,X,Y] of [[-.026,.188,-.065,.145],[-.065,.145,-.014,.145],[-.026,.188,-.026,.119],
              [.019,.148,.019,.187],[.019,.187,.063,.187],[.063,.187,.063,.122],[.019,.148,.063,.148]]){
              bar(trunk,navy,[x,y,.152],[X,Y,.152],.007);
            }
          }else for(const s of [-1,1])arc(trunk,highlight,[s*.021,.461,.085],[s*.129,.463,.084],[s*.159,.409,.042],.009);
        }
      }else if(puff){
        // Taper the top panel into the shoulder. The three lower baffles
        // share their stitch rings, retaining the original contrast yoke.
        loft(trunk,cloth,[[-.04,.187,.151],[-.026,.211,.169],[.009,.218,.174],[.041,.213,.169],
          [.057,.196,.158],[.075,.207,.168],[.107,.214,.172],[.132,.211,.167],
          [.15,.192,.154],[.175,.203,.169],[.213,.207,.174],[.237,.201,.167],[.248,.189,.154]],near?16:10);
        loft(trunk,highlight,[[.247,.189,.154],[.266,.204,.167],[.299,.21,.173],
          [.327,.207,.164],[.339,.19,.154]],near?16:10);
        loft(trunk,cloth,[[.338,.19,.154],[.355,.209,.169],[.383,.21,.166],
          [.418,.182,.147],[.431,.153,.131]],near?16:10);
        orb(trunk,trim,0,.437,-.074,.22,.106,.169);
        loft(trunk,trim,[[.391,.172,.151],[.431,.193,.154],[.482,.17,.147],[.501,.139,.124]]);
        if(mid){
          cushion(trunk,cuff,0,.195,.17,.032,.445,.016);
          bar(trunk,silver,[0,-.02,.179],[0,.415,.179],.005);
          bar(trunk,bronze,[0,.411,.182],[.013,.365,.187],.008);
          for(const s of [-1,1]){
            bar(trunk,cuff,[s*.154,.034,.127],[s*.089,.141,.157],.014);
            if(near){
              bar(trunk,cloth,[s*.151,.028,.132],[s*.084,.135,.163],.009);
              bar(trunk,bronze,[s*.091,.138,.168],[s*.091,.116,.172],.005,5);
            }
          }
          emblem(trunk,letters,-.081,.289,.169,.031);
        }
      }else if(bridal){
        loft(trunk,skin,[[.361,.163,.125],[.406,.172,.12],[.444,.11,.099],[.468,.078,.081]]);
        loft(trunk,cloth,[[.022,.176,.142],[.046,.184,.147],[.104,.18,.146]]);
        loft(trunk,base,[[.154,.17,.144],[.307,.184,.151],[.358,.19,.144],[.382,.179,.13]],near?23:13);
        if(mid){
          arc(trunk,trim,[-.165,.385,.065],[0,.326,.235],[.165,.385,.065],.011);
          for(let k=-4;k<=4;k++){
            const x=k*.033;
            orb(trunk,0xfffbef,x,.347+x*x*1.14,.153-x*x*2.38,.024,.018,.011);
          }
          orb(trunk,bronze,0,.063,.153,.026,.024,.011);
          for(const s of [-1,1])orb(trunk,highlight,s*.036,.064,.154,.035,.028,.019,0,.083*s,s*.19);
          orb(trunk,cream,0,.064,.173,.015,.016,.012);
        }
        for(const s of [-1,1]){
          if(mid){
            orb(trunk,highlight,s*.068,.08,-.169,.083,.048,.031,0,0,s*.241);
            arc(trunk,cloth,[s*.042,.077,-.165],[s*.083,-.024,-.208],[s*.118,-.157,-.226],.019);
            for(let i=0;i<=5;i++)orb(trunk,cream,s*(i*.018),.389+.0019*i*i,.139-.0024*i*i,.011,.012,.011);
          }
        }
        orb(trunk,bronze,0,.389,.154,.018,.019,.011);
      }else{
        if(graduate)academicHood();
        if(coat)loft(trunk,base,[[-.109,.194,.161],[-.087,.199,.162],[.073,.181,.149]]);
        if(tux){
          // The hem just covers the trouser tops. The two notched lapels
          // wrap round the shirt instead of continuing up the neck.
          loft(trunk,cream,[[.185,.004,.01,.135],[.37,.096,.044,.11],[.422,.089,.046,.095],[.452,.073,.046,.069]]);
          loft(trunk,cream,[[.431,.093,.098],[.463,.086,.09],[.475,.08,.081]]);
        }else loft(trunk,cream,[[.241,.021,.024,.129],[.38,.105,.041,.115],[.437,.086,.041,.092],[.453,.067,.043,.084]]);
        if(!graduate)for(const s of [-1,1]){
          if(tux){
            loft(trunk,0x181e32,[[.171,.003,.005,.15,s*.004],[.26,.019,.012,.145,s*.055],
              [.361,.036,.02,.119,s*.117],[.383,.021,.019,.116,s*.104],
              [.395,.029,.021,.108,s*.114],[.447,.014,.01,.084,s*.079]],8);
            orb(trunk,0x872738,s*.041,.404,.157,.047,.029,.015,0,0,-.26*s);
            if(near)arc(trunk,0x52596d,[s*.013,.181,.149],[s*.109,.303,.152],[s*.15,.36,.119],.002);
          }else{
            arc(trunk,0x93aaba,[s*.136,.414,.079],[s*.108,.317,.142],[0,.222,.15],.023);
            if(mid)arc(trunk,trim,[s*.161,.408,.07],[s*.126,.306,.146],[s*.016,.211,.156],.007);
            cushion(trunk,0xe9eced,s*.098,.032,.126,.127,.106,.023);
          }
        }
        if(mid){
          if(tux){
            orb(trunk,0xa93645,0,.404,.17,.022,.023,.013);
            for(let k=0;k<5;k++)orb(trunk,0xc44855,.127+.016*sin(k*TAU/5),.333+.016*cos(k*TAU/5),.14,.014,.013,.012);
            orb(trunk,cream,.127,.333,.154,.009,.009,.008);
            orb(trunk,0x426858,.146,.313,.121,.01,.024,.007,0,0,-.67);
            cushion(trunk,cream,.118,.281,.119,.068,.018,.013);
            cushion(trunk,trim,.118,.27,.12,.079,.012,.018);
          }else if(graduate){
            for(const u of [-1,1]){
              arc(trunk,0xfffaf1,[u*.012,.426,.151],[u*.038,.403,.17],[u*.063,.381,.143],.017);
              orb(trunk,0xb82b41,u*.034,.376,.171,.039,.031,.014,0,.087*u,.215*u);
            }
            orb(trunk,0xd64245,0,.376,.185,.018,.022,.012);
            orb(trunk,bronze,0,.221,.185,.012,.013,.007);
          }else{
            cushion(trunk,cuff,-.089,.231,.146,.082,.049,.008);
            cushion(trunk,cream,-.089,.231,.152,.057,.023,.007);
            bar(trunk,navy,[.087,.176,.133],[.087,.263,.133],.006);
            bar(trunk,red,[.105,.176,.122],[.105,.248,.122],.006);
            cushion(trunk,0xf0f0ef,.098,.179,.135,.067,.044,.009);
          }
          for(let i=0;i<(tux?2:3);i++)orb(trunk,graduate||tux?bronze:silver,0,.147-i*.069,.153,.009,.011,.01);
        }
      }
      drawBag();
      for(const a of limbs){
        const s=a.s,tee=outfit===1||sport||bridal;
        if(tee){
          loft(a.upper,skin,[[-.232,.04,.04],[-.181,.044,.045],[.036,.058,.058]]);
          loft(a.lower,skin,[[-.223,.036,.038],[-.174,.041,.04],[-.062,.049,.049],[.017,.046,.044]]);
          loft(a.upper,base,[[-.138,.078,.078],[-.101,.086,.085],[-.041,.089,.088],[.026,.076,.074],[.059,.044,.043]]);
          loft(a.upper,bridal?cream:letters,[[-.136,.079,.08],[-.113,.086,.088]]);
          if(mid&&s>0){
            bar(a.lower,bronze,[0,-.191,0],[0,-.171,0],.047);
            if(!bridal)orb(a.lower,navy,s*.045,-.18,0,.012,.025,.025);
          }
        }else if(puff){
          for(const limb of [a.upper,a.lower])for(let j=0;j<2;j++){
            const y=-.045-j*.119,w=limb===a.upper?.096:.082;
            loft(limb,cloth,[[y-.063,w*.73,w*.71],[y-.05,w,w],[y+.01,w+.005,w+.003],[y+.054,w,w],[y+.073,w*.72,w*.72]]);
          }
          loft(a.lower,cuff,[[-.221,.057,.057],[-.179,.067,.067]]);
        }else{
          loft(a.upper,base,[[-.232,.055,.055],[-.199,.066,.067],[-.051,.074,.075],[.01,.072,.072],[.049,.05,.051],[.064,.029,.026]]);
          const w=graduate?.095:.054;
          loft(a.lower,base,[[-.205,w,w+.001],[-.16,w+.009,w+.008],[-.069,.069,.067],[.006,.068,.063],[.038,.054,.054]]);
          loft(a.lower,graduate?stole:trim,[[-.214,w,w],[-.178,w+.007,w+.004],[-.156,w+.007,w+.004]]);
          if(tux&&mid)loft(a.lower,cream,[[-.222,.049,.051],[-.208,.054,.054]]);
          if(graduate&&mid){
            bar(a.lower,bronze,[0,-.215,0],[0,-.211,0],w+.002);
            bar(a.lower,0x181e31,[0,-.217,0],[0,-.209,0],w-.006,12);
            if(near)cuffLetters(a.lower);
          }
        }
        // A short wrist bridges the cuff and the animated hand even when
        // the palm turns right around to wave or wrap a handlebar.
        loft(a.lower,skin,[[-.246,.028,.027],[-.205,.034,.036]],7);
        loft(a.palm,skin,[[-.087,.012,.016,.009],[-.075,.019,.032,.004],
          [-.034,.027,.043,.005],[.004,.029,.042],[.044,.026,.034],[.067,.031,.036]],near?9:7);
        orb(a.palm,skin,-s*.022,-.003,.033,.014,.039,.019,-.29);
        if(sport){
          loft(a.thigh,skin,[[-.291,.054,.056],[-.125,.074,.074],[.028,.071,.073]]);
          loft(a.thigh,navy,[[-.182,.087,.087],[-.098,.091,.097],[.049,.079,.084]]);
          loft(a.shin,skin,[[-.262,.042,.049],[-.116,.06,.061],[-.043,.054,.055],[.027,.052,.056]]);
          loft(a.shin,cream,[[-.258,.055,.059],[-.199,.058,.061],[-.18,.062,.062]]);
          if(mid)bar(a.shin,cloth,[0,-.203,0],[0,-.192,0],.061);
        }else{
          loft(a.thigh,pants,[[-.285,.051,.052],[-.258,.068,.069],[-.211,.071,.072],[-.04,.079,.083],[.035,.077,.08],[.054,.054,.056]]);
          loft(a.shin,pants,[[-.262,.054,.061],[-.235,.065,.069],[-.067,.065,.069],[.011,.068,.067],[.041,.05,.052]]);
          if(mid)loft(a.shin,tux?trim:bridal?cream:navy,[[-.263,.066,.067],[-.226,.069,.072]]);
          if(tux&&near){
            bar(a.thigh,0x3f495f,[0,-.053,.083],[0,-.239,.071],.0027,5);
            bar(a.shin,0x3d475c,[0,-.025,.069],[0,-.22,.069],.0027,5);
          }
        }
        const leather=tux||graduate;
        cushion(a.shoe,leather?0x211c25:sole,0,-.069,.034,.151,.043,.235);
        loft(a.shoe,leather?0x423b41:cream,[[-.058,.069,.111,.034],[-.033,.075,.118,.034],[.003,.069,.098,.019],[.044,.053,.061]],n,.75);
        if(mid){
          if(!leather){
            orb(a.shoe,bridal?bronze:cloth,s*.066,-.016,.027,.011,.021,.058,-.278);
            cushion(a.shoe,bridal?bronze:cuff,0,-.015,-.078,.086,.034,.014);
            if(near)bar(a.shoe,sole,[-.026,-.014,-.086],[.026,-.014,-.086],.0034,5);
          }
          if(near)for(let i=0;i<3;i++){
            const x=.027+i*.002,y=.033-i*.012,z=.078+i*.017;
            bar(a.shoe,leather?0x342937:0xb9a690,[-x,y,z],[x,y,z],.0047,5);
          }
        }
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
      if(!rims.has(key))rims.set(key,new T.TorusGeometry(.063,near?.0057:.007,near?7:far?3:4,near?28:mid?16:9));
      const rim=rims.get(key);
      const lacquer=0x3e2833;
      arc(head,lacquer,[-.033,-.011,.245],[0,.004,.254],[.033,-.011,.245],.0052);
      for(const s of [-1,1]){
        stamp(head,rim,s*.091,-.016,.229,1,1,1,lacquer,0,.294*s);
        if(!mid)continue;
        bar(head,bronze,[s*.15,-.011,.21],[s*.173,-.009,.196],.0063);
        arc(head,lacquer,[s*.172,-.009,.196],[s*.238,.006,.133],[s*.252,-.009,.015],.0053);
        if(near){
          arc(head,0xd5edf6,[s*.132,.012,.221],[s*.125,.026,.224],[s*.108,.032,.228],.0027,4);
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
        if(near)arc(head,0xffded2,[.145*s,.249+b,.163],[.17*s,.263+b,.163],[.186*s,.286+b,.156],.0038);
      }
    }
    function drawHeadset(){
      const leather=0x282534,b=cap?.038:0;
      for(const s of [-1,1]){
        const r=s*(long?.276:.26);
        arc(head,leather,[r,.028,.014],[r,.285+b,.047],[0,.282+b,.048],.028,near?11:6);
        if(mid)arc(head,cloth,[r+s*.022,.055,.015],[r+s*.019,.302+b,.047],[0,.304+b,.048],.012,near?11:6);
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
      const color=sun?0x262b40:0xad754b;
      for(const s of [-1,1]){
        const x=u=>s*(.094+u),z=u=>.234-u*.295;
        const v=(u,y)=>[x(u),y,z(u)];
        const shape=[[-.063,.016],[-.05,.032],[.045,.031],[.07,.021],[.066,-.041],[.049,-.064],[-.041,-.066],[-.059,-.054]];
        for(const [i,a] of shape.entries())bar(head,color,v(...a),v(...shape[(i+1)%shape.length]),sun?.009:.006);
        arc(head,color,[0,.006,.257],v(-.053,.008),v(-.061,.003),.0068);
        if(sun)orb(head,0x253346,s*.094,-.016,.235,.074,.055,.012,0,.285*s);
        if(mid){
          arc(head,color,v(.066,.019),[s*.231,.009,.163],[s*.256,-.003,.012],.0059);
          arc(head,sun?0x778ca8:0xffecd7,v(.004,.022),v(.027,.021),v(.04,.02),.0046);
          orb(head,bronze,...v(.061,.015),.009,.008,.007);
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
  function hands(s,i,A,time,lean,hipY,hipZ,g) {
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
    if(s.fresh){
      poseArms(s,i,A,.202,.256,.296,.267,.203,.144,-1.21);return;
    }
    if(s.studying){
      const dy=.906-hipY,dz=.372-hipZ,h=s.torsoHeight;
      const y=(dy*cos(lean)+dz*sin(lean))/s.rig[trunk].scale.y,z=(dz*cos(lean)-dy*sin(lean))/h;
      poseArms(s,i,A,.154/h,y+.005*sin(time*3+u),z+.017*sin(time*2.2+u),.244,.299,.142,-1.366);return;
    }
    if(A==='bike'){
      // Target the moving rubber grips in chest space. The steering
      // column turns independently of the frame, saddle and pedals.
      const chest=s.rig[trunk],steering=s.rig[fork];
      gripTarget.set(u*(s.electric?.239:.219),s.electric?1.039:.907,s.electric?.224:.386).applyQuaternion(steering.quaternion)
        .add(steering.position).sub(chest.position).applyQuaternion(inverseChest).divideScalar(s.torsoHeight);
      // Bend away from the jacket and slightly down. Project that hint
      // perpendicular to the shoulder-to-grip line even on a tight turn.
      const {x,y,z}=gripTarget,dx=x*u-shoulder,dy=y-.384,d2=max(.0001,dx*dx+dy*dy+z*z);
      const reach=clamp((d2+.272**2-forearm**2)/(2*d2));
      const along=(.45*dx-dy-.12*z)/d2;
      const ax=.45-along*dx,ay=-1-along*dy,az=-.12-along*z;
      const bend=sqrt(max(0,.272**2-reach*reach*d2)/max(.0001,ax*ax+ay*ay+az*az));
      poseArms(s,i,A,x*u,y,z,shoulder+reach*dx+bend*ax,.384+reach*dy+bend*ay,reach*z+bend*az,-1.03);
      s.rig[limbs[i].palm].rotation.y=s.steer;
      return;
    }
    if(A==='heart'){
      poseArms(s,i,A,.116,.277+.016*sin(time*4),.323,.251,.217,.145,-1.22);return;
    }
    if(A==='photo'){
      poseArms(s,i,A,.129,.619,.282,.242,.416,.229,-.31);return;
    }
    if(A==='cheer'||A==='jump'){
      const dy=A==='jump'?.028*sin(time*3.9):.03*sin(time*9.4+.14*u);
      poseArms(s,i,A,A==='jump'?.514:.369,.727+dy,.008,.331,.538,.023,-2.97);return;
    }
    if(A==='crouch'){poseArms(s,i,A,.182,.152,.381,.239,.208,.152,-1.08);return}
    const rest=.04+u*.069*cos(time*1.87-.09);
    const flex=g?g.amount*(.109+.894*g.jog+.245*g.dash):0;
    const theta=g?lerp(rest,.102+.161*g.jog+.067*g.dash,g.amount)
      +u*g.drive*g.power*(1.08-.173*g.jog):rest;
    // The forearm and wrist trail the shoulder at the two reversals.
    const tip=theta-.238-flex+(g?u*g.power*(.49*(g.follow-g.drive)+(.079+.094*g.jog)*g.drive):0);
    // A satchel sits below one elbow. Swing around it with a slightly
    // raised arm, keeping the forearm and thumb outside the front flap.
    const satchel=s.design.bag===2&&u<0;
    const room=satchel?(s.design.outfit===2?.098:.083):s.design.bag===3?.032:0;
    const elbow=(staff?.241:.218)+(satchel?room:room*.63);
    const upper=staff?.271:satchel?sqrt(.272**2-(elbow-shoulder)**2):.267;
    const y=.384-upper*cos(theta),z=-upper*sin(theta);
    const tuck=g?g.power*(.029+.012*g.jog-(.025+.019*g.jog)*u*g.drive):0;
    const x=(staff?.24:.212)+room-tuck*(satchel?.21:1);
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
    if(s.seat){
      // As the hips settle, the arms clear the knees before coming to
      // rest. Leave extra space over the folds of a long gown.
      const w=s.seat,arc=sin(PI*w),robe=s.design.outfit===3||s.design.outfit===5;
      const restY=(robe?.222:.11)/s.torsoHeight,restZ=(robe?.316:.225)/s.torsoHeight;
      poseArms(s,i,A,lerp(x,.113+.008*u,w)+.038*arc,
        lerp(y-forearm*cos(tip),restY+.004*u,w)+.109*arc,
        lerp(z-forearm*sin(tip),restZ+.014*u,w)+.068*arc,
        lerp(elbow,.237,w),lerp(y,.202,w)+.026*arc,lerp(z,robe?.081:.043,w)+.072*arc,
        lerp(tip-.093,-1.23,w));
      return;
    }
    poseArms(s,i,A,x,y-forearm*cos(tip),z-forearm*sin(tip),elbow,y,z,tip-.093);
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
    const age=max(0,t-s.start),time=t+s.seed;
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
    const breathing=.0046*sin(time*2.78);
    const bob=s.flying?.018*sin(time*3.46):cycle?.006*s.pedal*bounce:cheery?.033*sin(9.4*time):breathing*(1-seat);
    // Preserve the formal pair stance in front of the wedding backdrop.
    const suitShot=p.costume==='suit',gownShot=p.costume==='gown';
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
      g?g.amount*(.046+.135*g.jog+.083*g.dash+.023*g.jog*sin(2*phase-.21)):0;
    const swing=g?.power||0,drive=cycle?s.pedal*sin(phase):0;
    const twist=g?g.drive*swing*(1+.21*g.jog):cycle?.34*drive+.66*s.steer:0;
    const sway=g?cos(phase-.095)*g.step*(.026-.01*g.jog):cycle?.013*drive:
      greeting?.018*greeting*sin(time*4.1):heart?.018*sin(time*2.95):0;
    s.shift=sway*(g?.72:cycle?.39:0);
    const bodyRoll=cycle?-.21*s.tilt-.028*drive:
      -(g?sway*1.89:0)-(s.flying?0:.017*s.turn)+.072*greeting+(heart?.066*sin(time*2.95):.013*sin(time*1.4));
    // Lift the shoulders a little under the veil, leaving the skirt,
    // foot contacts and the distance between the pair untouched.
    const shoulderLift=gownShot?.039:0;
    r[trunk].position.set(sway,hipY+shoulderLift,hipZ);
    r[trunk].rotation.set(lean,twist*.139,bodyRoll,'YXZ');
    if(cycle)inverseChest.copy(r[trunk].quaternion).invert();
    if(outfit===3||outfit===5){
      // Gather the long robe over a lap, lift it off both pedals and
      // let it spread along the length of a stride. The waist stays fitted.
      const width=g?1.032+g.amount*(.103+.077*g.jog):s.flying?1.13:cheery||jump||moving||crouch?1.135:1.032;
      const drape=s.flying?.913:cycle?.421:g?1.444-g.amount*(.521+.252*g.jog):jump?.818:crouch?.634:lerp(1.444,.568,seat);
      const reach=s.flying?1.453:cycle?1.488:g?1.009+g.amount*(.518+.413*g.jog):jump?1.455:crouch?1.173:sit?1:1.009;
      const swingX=s.flying?.42:cycle?-.732:g?-.032-g.amount*(.006+.069*g.jog):jump?-.395:crouch?-.934:cheery?-.175:lerp(-.032,-1.31,seat)-.029*greeting;
      const fold=r[hem];
      fold.position.set(sway*.61,hipY+(crouch?.032:.023),hipZ);
      fold.rotation.set(swingX-.017*twist,twist*.061,bodyRoll*.44);
      fold.scale.set(width,drape,reach+.018*bounce);
      r[waist].scale.set(1/fold.scale.x,1,1/fold.scale.z);
    }
    if(s.fresh){
      r[letter].position.set(0,.303,.279);
      r[letter].rotation.set(-.084,0,.017*sin(time*1.58));
    }
    const angle=heart?.113*sin(time*2.95):cheery?.058*sin(time*9.4):lerp(.018*nod,.132+.022*sin(time*4.1),greeting);
    const faceY=staff?.566:[1,1.044,.93,.973][face]*.56;
    const headY=staff?.656:.515+faceY*(face===2?.195:.214);
    r[head].scale.set(staff?.393:.405*[1,.946,1.084,1.025][face],faceY,.47);
    r[head].position.set(0,headY+.005*cos(time*2.5),.015);
    r[head].rotation.set((s.studying?.791:-lean*.824)+(shutter?.076:heart?.052:-.016)+.014*sin(time*2.1),
      -twist*.135+(s.studying||s.fresh?0:s.turn*.078)+(s.studying?.091*sin(time*1.56):cycle||shutter?0:.077*sin(time*1.13)*(g?1-g.amount:1)),angle-bodyRoll*.66-(cycle||s.flying?s.tilt*.39:0),'YXZ');
    r[hair].rotation.set((s.flying?.372:cycle?.119:.018)+bounce*(.022+.055*swing),.029*nod,-.042*twist);
    if(staff)r[mouth].position.set(0,-.105,.201);
    else r[mouth].position.set(0,-.105,.202);
    r[mouth].scale.set(cheery||wave||heart?1.13:1,cheery||wave?1.28:1,1);
    const blinkT=time%4.32;
    const closed=mood===1||mood===3||cheery||heart&&cos(age*3)>.47||wave&&age>.31&&age<.69;
    const blink=closed?1:max(0,1-abs(blinkT-.115)/.106,1-abs(blinkT-3.17)/.099);
    const wheel=phase;
    if(cycle){
      r[fork].rotation.y=s.steer;
      r[fork].position.set(-.353*sin(s.steer),0,.353*(1-cos(s.steer)));
      r[front].position.set(0,radius+.001,.496);r[rear].position.set(0,radius+.001,-.496);
      r[front].rotation.x=r[rear].rotation.x=s.roll;
      r[crank].position.set(0,.295,0);r[crank].rotation.x=wheel;
    }
    if(heart){
      r[love].position.set(0,.302+.016*sin(time*4),.328);
      r[love].scale.setScalar(1+.057*sin(time*5.3));
    }
    if(shutter){
      r[photo].position.set(0,.619,.28);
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
      hands(s,i,A,time,lean,hipY,hipZ,g);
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
      solveLeg(s,i,hipY,hipZ,fy,fz,turn,spread,cycle,heelRoll,foot);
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
