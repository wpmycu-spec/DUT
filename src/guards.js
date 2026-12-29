// Gate attendants. Uniform details follow the university's 2025 welcome photos.
// Individual characters, gestures and patrols are fictional.
function buildGuards(B){
  const {sin,cos,abs,max,min,hypot,atan2,exp}=Math;
  // The attendants share the player's gait and footing. Only the local
  // duty cast uses these proportions, uniforms and hand signals.
  const tones=[0xc89170,0xdba888];
  function uniform({trunk,head,limbs,near,mid,style,loft,bar,orb,cushion,arc,sleeve,trouserLeg}){
    const winter=style>1,second=style%2===1;
    const navy=winter?0x202e40:0x263950,cloth=winter?0x2b3b50:0x384c66;
    const black=0x1b2637,vest=winter?0x243447:0x1f293d,shine=0xb8d2de;
    const luminous=winter?0xc8d1d4:0xb1d162,skin=tones[style&1],red=0xb93b32,gold=0xcbab68;
    const hands=winter?0x1b2431:skin,label=winter?0xe4ebe9:0xc2dc83;
    // Soft peaked patrol cap, bound seam, eyelets, small gold shield.
    loft(head,navy,[[.102,.246,.241],[.126,.264,.251],[.201,.257,.241],[.221,.238,.222],
      [.227,.207,.194],[.233,.019,.018]],near?24:14);
    loft(head,black,[[.099,.247,.244],[.119,.262,.251],[.134,.264,.252]],near?24:14);
    orb(head,navy,0,.103,.231,.223,.017,.138,.114,0,0,near?20:11,6);
    if(mid){
      arc(head,cloth,[-.207,.096,.269],[0,.068,.439],[.207,.096,.269],.003,12);
      if(near){
        // Bound peak, brass side pins and a fine woven cap cord.
        for(const s of [-1,1]){
          arc(head,0x44566b,[0,.093,.363],[s*.164,.094,.362],[s*.216,.103,.254],.0042,9);
          arc(head,0xa99268,[s*.034,.121,.254],[s*.176,.106,.245],[s*.232,.132,.126],.0035,9);
          orb(head,gold,s*.23,.131,.128,.01,.01,.01,0,0,0,8,5);
          arc(head,cloth,[s*.146,.137,.215],[s*.137,.205,.212],[s*.091,.224,.174],.0036);
        }
      }
      loft(head,gold,[[.118,.004,.003,.251],[.143,.031,.006,.252],[.168,.034,.006,.25],[.178,.013,.006,.248]]);
      orb(head,navy,0,.152,.258,.018,.019,.004);
      orb(head,gold,0,.154,.263,.008,.009,.003);
      for(const s of [-1,1]){
        orb(head,shine,.26*s,.157,.026,.004,.009,.009);
        orb(head,navy,.264*s,.157,.026,.004,.005,.005);
        orb(head,0x372d2b,s*.19,.069,.122,.043,.066,.051,0,0,.31*s);
      }
      if(second){
        orb(head,0x30212a,0,.01,-.21,.112,.106,.093);
        if(near){
          orb(head,black,0,-.026,-.252,.098,.066,.059);
          for(let j=-1;j<=1;j++)
            arc(head,0x594044,[.041*j,.056,-.285],[.064*j,.011,-.319],[.041*j,-.05,-.302],.0035);
        }
      }else if(near){
        // Follow the curved upper lip, including the turned three-quarter view.
        for(const s of [-1,1]){
          orb(head,0x503431,s*.037,-.08,.207,.041,.009,.006,.22,.19*s,-.16*s,12,6);
          arc(head,0x654037,[s*.009,-.077,.216],[s*.046,-.076,.21],[s*.079,-.091,.194],.0044);
        }
      }
    }
    // Extend into the skull so the raised jaw never exposes the neck cap.
    loft(trunk,skin,[[.44,.074,.068],[.489,.055,.053],[.54,.05,.049],[.581,.05,.049],
      [.615,.045,.044,.007]]);
    loft(trunk,navy,[[-.033,.159,.108],[.034,.186,.136],[.219,.192,.148],[.36,.201,.141],
      [.414,.178,.12],[.462,.112,.11],[.482,.076,.074]],near?20:12);
    loft(trunk,vest,[[.052,.177,.135],[.071,.194,.149],[.12,.201,.154],[.233,.202,.157],[.322,.201,.157],[.374,.19,.142],
      [.423,.124,.109]],near?20:12);
    // The January gate photograph has a dark padded jacket, a raised
    // collar and narrow silver tape. Leave the hips free for a full stride.
    if(winter){
      loft(trunk,cloth,[[-.107,.203,.143],[-.095,.209,.148],[.043,.193,.144],[.084,.187,.137]],near?20:12);
      loft(trunk,black,[[.382,.155,.12],[.43,.151,.126],[.48,.13,.111],[.515,.091,.086]],near?18:10);
      if(mid)for(const s of [-1,1]){
        bar(trunk,black,[s*.062,.008,.145],[s*.151,.044,.105],.012);
        bar(trunk,cloth,[s*.062,.012,.153],[s*.151,.048,.113],.006);
        bar(trunk,cloth,[s*.008,.392,.135],[s*.067,.461,.112],.017);
      }
    }else{
      loft(trunk,cloth,[[.428,.148,.114],[.458,.13,.11],[.505,.08,.074]],near?18:10);
      if(mid){
        loft(trunk,0xc3d7e2,[[.412,.007,.01,.126],[.477,.036,.012,.104],[.493,.033,.009,.09]],8);
        if(near)orb(trunk,shine,0,.447,.132,.005,.005,.004,0,0,0,7,4);
        for(const s of [-1,1]){
          loft(trunk,0x526883,[[.406,.004,.005,.127,s*.068],[.449,.04,.013,.11,s*.074],
            [.485,.027,.01,.087,s*.058],[.505,.009,.005,.068,s*.052]],8,.66);
          if(near)bar(trunk,0x8495a5,[s*.066,.413,.132],[s*.038,.477,.105],.0027);
        }
      }
    }
    for(const y of winter?[.12,.195]:[.106,.204]){
      const d=winter?.012:.018;
      loft(trunk,luminous,[[y-d,.204,.157],[y,.206,.16],[y+d,.204,.158]],near?20:12);
    }
    loft(trunk,black,[[.004,.178,.137],[.016,.19,.14],[.055,.19,.143],[.062,.176,.13]]);
    if(mid){
      // Belt, radio and coiled cord, chest clips and shoulder tabs.
      cushion(trunk,shine,0,.033,.143,.071,.041,.017);
      cushion(trunk,vest,0,.033,.152,.056,.028,.006);
      cushion(trunk,black,.175,.033,-.084,.087,.112,.065);
      cushion(trunk,black,-.167,.038,.076,.094,.103,.069);
      cushion(trunk,navy,0,.222,.163,.016,.308,.012);
      cushion(trunk,shine,0,.35,.174,.014,.024,.007);
      for(const s of [-1,1]){
        // Fold reflective tape over the shoulder, from vest to back.
        arc(trunk,luminous,[s*.121,.349,.139],[s*.14,.458,.142],[s*.134,.439,-.042],.016,8);
        bar(trunk,black,[s*.087,.416,-.077],[s*.161,.413,-.038],.018);
        cushion(trunk,navy,s*.133,.444,.012,.106,.019,.078);
        orb(trunk,gold,s*.103,.454,.027,.009,.006,.009);
        if(near)for(let i=0;i<2;i++)cushion(trunk,shine,s*(.139+.019*i),.453,.011,.007,.005,.061);
      }
      cushion(trunk,black,.092,.334,.151,.077,.125,.059);
      bar(trunk,black,[.112,.373,.165],[.128,.466,.178],.008);
      arc(trunk,black,[.07,.305,.171],[.039,.158,.204],[.169,.173,.067],.006);
      for(let i=0;i<4;i++)cushion(trunk,cloth,.093,.339-.012*i,.184,.051,.006,.006);
      orb(trunk,red,.07,.37,.184,.007,.006,.005);
      orb(trunk,luminous,.092,.37,.184,.007,.006,.005);
      cushion(trunk,black,-.095,.317,.145,.109,.061,.028);
      for(let i=0;i<3;i++)cushion(trunk,i===1?shine:luminous,-.095,.333-i*.016,.161,.077,.006,.004);
      cushion(trunk,vest,0,.305,-.156,.309,.116,.027);
      if(near){
        // "大工保卫" is stitched from strokes in back view, not an image.
        const glyphs=[
          [[0,3,6,3],[3,0,3,2,2,5,0,7],[3,3,4,5,6,7]],
          [[0,1,6,1],[3,1,3,7],[0,7,6,7]],
          [[1,0,0,3],[1,2,1,7],[2,0,6,0,6,3,2,3,2,0],[4,3,4,7],[2,4,6,4],[4,4,2,7],[4,4,6,7]],
          [[0,1,6,1,6,5,5,5],[2,1,2,7],[0,7,6,7]]
        ];
        for(let i=0;i<glyphs.length;i++)for(const path of glyphs[i]){
          const p=j=>[.138-i*.074-path[j]*.009,.334-path[j+1]*.009,-.172];
          for(let j=2;j<path.length;j+=2)bar(trunk,label,p(j-2),p(j),.0034,5);
        }
      }else cushion(trunk,luminous,0,.303,-.174,.246,.022,.004);
    }
    for(const a of limbs){
      const s=a.s;
      const band=s===1?red:navy;
      if(near){
        // From cuff to shoulder in elbow space. Keep the reflective
        // tape and the rolled summer hem flush with the outer sleeve.
        const cuff=winter?[
          [-.218,.041,.041,0,0,black],[-.213,.047,.047,0,0,black],
          [-.184,.049,.05,0,0,black],[-.179,.054,.055],[-.166,.056,.058],
          [-.148,.055,.058],[-.144,.056,.059,0,0,luminous],[-.128,.058,.06,0,0,luminous],
          [-.124,.058,.06],[-.109,.058,.061,.002]
        ]:[
          [-.222,.019,.023,0,0,skin],[-.207,.028,.032,0,0,skin],[-.198,.029,.032,0,0,skin],
          [-.148,.032,.036,.001,0,skin],[-.104,.04,.043,.002,0,skin]
        ];
        const bend=winter?[
          [-.073,.062,.064,.002],[-.046,.059,.063,.002],[-.018,.06,.062],
          [0,.06,.062,-.002],[.018,.059,.061,-.001],[.044,.061,.064],[.067,.065,.066]
        ]:[
          [-.073,.043,.046,.002,0,skin],[-.046,.043,.045,.002,0,skin],
          [-.018,.039,.042,.001,0,skin],[0,.038,.04,-.002,0,skin],
          [.018,.04,.042,0,0,skin],[.036,.043,.046,0,0,skin],[.049,.047,.048,0,0,skin],
          [.052,.053,.055,0,0,black],[.053,.062,.063,0,0,black],[.061,.063,.064]
        ];
        const upper=[
          [.073,.066,.068],[.076,.068,.069,0,0,band],[.115,.071,.072,0,0,band],
          [.118,.071,.072,0,0,band],[.121,.069,.071],[.157,.07,.073],
          [.201,.067,.068,.001,-.004*s],[.226,.058,.059,0,-.009*s],
          [.244,.042,.043,0,-.014*s],[.252,.022,.024,0,-.019*s]
        ];
        sleeve(a,cloth,[...cuff,...bend,...upper],cuff.length);
        if(winter){
          cushion(a.upper,navy,s*.069,-.107,.006,.018,.068,.064);
          cushion(a.upper,shine,s*.079,-.103,.005,.006,.036,.039);
          cushion(a.upper,navy,s*.083,-.103,.005,.005,.025,.031);
        }
      }else{
        loft(a.upper,cloth,[[winter?-.214:-.152,.061,.065],[-.133,.069,.071,0,0,band],
          [-.087,.071,.073,0,0,band],[-.082,.071,.073],[.007,.067,.07],[.047,.031,.035,0,-s*.013]],8);
        if(!winter)loft(a.upper,skin,[[-.218,.039,.04],[-.124,.052,.054]],7);
        const w=winter?.058:.04;
        loft(a.lower,winter?cloth:skin,[[-.217,w*.74,w*.79],[-.072,w*1.11,w*1.16],[.015,w,w]],8);
        if(winter&&mid)loft(a.lower,luminous,[[-.146,.059,.061],[-.124,.061,.063]],8);
      }
      // The origin is at the palm centre. A single curved finger block
      // is enough for distant guards, with separate tips at close range.
      loft(a.palm,hands,[[-.062,.022,.027],[-.043,.026,.033],
        [-.009,.024,.039],[.018,.021,.038],[near?.028:.07,near?.017:.012,near?.035:.022]],near?10:6);
      if(mid)loft(a.palm,hands,[[-.042,.012,.016,.015,-s*.011],
        [-.013,.014,.019,.028,-s*.017],[.014,.011,.014,.038,-s*.019],[.025,.007,.009,.038,-s*.02]],7);
      if(near)for(let j=0;j<4;j++){
        const z=(j-1.5)*.018,reach=[.057,.071,.078,.072][j],curl=-s*(.019-.003*j);
        loft(a.palm,hands,[[.013,.012,.01,z],[.038,.01,.009,z,curl*.34],
          [reach-.006,.009,.008,z*1.023,curl],[reach,.005,.005,z*1.02,curl*1.14]],6);
      }
      if(near)trouserLeg(a,navy,false,false,false);
      else{
        loft(a.thigh,navy,[[-.278,.054,.057],[-.208,.067,.071],[-.068,.084,.093,-.006],[.026,.077,.078,-.006,-s*.01]],8);
        loft(a.shin,navy,[[-.26,.052,.058],[-.218,.059,.061],[-.118,.065,.073,-.006],[-.019,.058,.063],[.021,.052,.058]],8);
      }
      const heel=0x101925;
      loft(a.shoe,heel,[[-.0905,.056,.113,.03],[-.086,.065,.124,.03],[-.068,.065,.124,.03],
        [-.064,.063,.121,.03,0,cloth]],near?14:8,.62);
      loft(a.shoe,black,[[-.065,.064,.12,.03],[-.043,.063,.119,.031],[-.025,.061,.106,.022],
        [.012,.055,.078,.004],[.048,.051,.056,-.005],[.076,.053,.055,-.006,0,black]],near?14:8,.75);
      if(mid){
        cushion(a.thigh,cloth,.077*s,-.11,-.009,.03,.097,.094);
        cushion(a.thigh,navy,.09*s,-.085,-.009,.018,.033,.101);
        if(near){
          orb(a.thigh,0x66788e,s*.1,-.088,-.009,.003,.005,.006,0,0,0,6,4);
          for(let j=0;j<4;j++){
            const y=.035-j*.018,z=.054+j*.016;
            arc(a.shoe,0x47556b,[-.031,y,z-.005],[0,y+.013,z+.019],[.031,y,z-.005],.0034,4,4);
          }
        }
      }
    }
  }
  function gesture(person,side,time){
    const {duty,weight}=person;
    if(!duty||weight<.003)return null;
    const neutral=[.243,-.145,.04,.237,.118,0];
    let target=neutral;
    if(side<0&&duty==='salute')target=[.145,.693,.123,.35,.502,.163];
    if(side<0&&duty==='guide')target=[.681,.388+.025*sin(time*2.19),.178,.414,.365,.148];
    if(side<0&&duty==='wave')target=[.411+.062*sin(time*8),.743,.135,.369,.493,.126];
    if(side>0&&duty==='radio')target=[.099,.347,.213,.29,.181,.134];
    if(side>0&&duty==='guide')target=[.106,.089,.198,.277,.164,.046];
    if(target===neutral)return neutral;
    // Interpolate directions, then restore each segment's length. Pass
    // the wrist in front of the elbow as the palm turns up to the cap.
    const [x,y,z,ex,ey,ez]=neutral.map((v,i)=>v+(target[i]-v)*weight);
    const arc=sin(Math.PI*weight),ax=ex-.18+.09*arc,ay=ey-.384,az=ez+.049*arc;
    const bx=x-ex,by=y-ey,bz=z-ez+(duty==='guide'?.096:.24)*arc;
    const upper=.272/hypot(ax,ay,az),fore=.271/hypot(bx,by,bz);
    const u=.18+upper*ax,v=.384+upper*ay,w=upper*az;
    return [u+fore*bx,v+fore*by,w+fore*bz,u,v,w];
  }
  const actors=buildAvatars(B,{uniform,gesture,tones}),guards=[],posts=[];
  function post(gate,name,x,z,tx,tz,duty,patrol=null){
    const id=gate+'-'+(guards.filter(p=>p.gate===gate).length+1);
    const guard={id,name,gate,x,y:B.floor(x,z),z,yaw:atan2(tx-x,tz-z)};
    const s={guard,x,z,base:guard.yaw,task:duty,patrol,phase:guards.length*3.2,
      gait:0,dir:1,rest:0,greet:0,weight:0,duty:'',waiting:0};
    if(patrol){
      s.length=hypot(patrol[0]-x,patrol[1]-z);
      s.ux=(patrol[0]-x)/s.length;s.uz=(patrol[1]-z)/s.length;
      s.gait=s.length*.38;
      guard.x=x+s.gait*s.ux;guard.z=z+s.gait*s.uz;
      guard.y=B.floor(guard.x,guard.z);
      guard.yaw=atan2(s.ux,s.uz);
    }
    guard.hello=()=>{s.greet=3.25};
    guards.push(guard);posts.push(s);
  }
  post('west','迎新引导员',-93.54,156.24,-107,165,'guide');
  post('west','西南门保安',-91.51,164.05,-103,163,'salute');
  // Stay inside the pedestrian strips, leaving the centreline clear
  // for a wheelbase as well as a walker. The patroller walks beside
  // the east rail of the west gate, on the other side from the sign.
  post('south','南门保安',331.3342,537.3804,333.4,550.4,'wave');
  post('south','南门巡逻员',329.5810,531.7607,333.4,550.4,'radio',[321.1518,518.7793]);
  post('south','会议中心保安',374.3931,541.4514,374.3,552,'guide');
  post('north','北门保安',250.2,-836,244,-840,'salute');
  post('north','北门巡逻员',236.9,-829.8,242,-831.8,'radio',[236,-821]);
  post('east','东门保安',440.87,154.8,444,149,'guide');
  post('east','东门巡逻员',430.02,142.3,437.5,148.5,'radio',[430.02,137]);
  B.dutyPosts=guards;
  const visible=[];
  B.tick((time,delta,ctx)=>{
    const dt=min(.124,max(0,delta));
    visible.length=0;
    for(const [i,s] of posts.entries()){
      const g=s.guard,dx=ctx.x-g.x,dz=ctx.z-g.z,d2=dx*dx+dz*dz;
      if(ctx.indoor||d2>127**2)continue;
      s.greet=max(0,s.greet-dt);
      const greet=s.greet>0,near=d2<5.8**2&&abs(ctx.h-g.y)<2.7;
      const car=typeof ride!=='undefined'&&ride?.root.visible;
      let yaw=s.base,moving=false,duty='';
      if(s.patrol){
        s.rest=max(0,s.rest-dt);
        if(!greet&&s.rest===0){
          const k=max(0,min(s.length,s.gait+dt*s.dir*1.05));
          const x=s.x+k*s.ux,z=s.z+k*s.uz;
          if((ctx.x-x)**2+(ctx.z-z)**2>.91**2&&B.free(x,z,.31)){
            s.gait=k;g.x=x;g.z=z;moving=true;
          }else s.rest=1.9;
          if(k===0||k===s.length){s.dir*=-1;s.rest=2.86}
        }
        yaw=s.rest>1.09?s.base:atan2(s.ux*s.dir,s.uz*s.dir);
        if(s.rest>0)duty='radio';
      }else{
        const phase=(time+s.phase)%9.7;
        if(s.task==='guide'&&(phase<6.4||near||car))duty='guide';
        if(s.task==='salute'&&(phase<3.1||near||car))duty='salute';
        if(s.task==='wave'&&(phase<4.25||near||car))duty='wave';
        if(!duty&&phase>7.1&&phase<9.02)duty='radio';
      }
      if(greet||near&&!moving)yaw=atan2(dx,dz);
      if(greet)duty=s.greet>1.72?'salute':'wave';
      g.yaw+=atan2(sin(yaw-g.yaw),cos(yaw-g.yaw))*(1-exp(-dt*7.5));
      g.y=B.floor(g.x,g.z);
      if(s.duty!==duty&&s.weight>.1)s.weight=max(0,s.weight-dt*4.3);
      else{s.duty=duty;s.weight=duty?min(1,s.weight+dt*3.7):0}
      if(!s.started){s.weight=duty?1:0;s.started=true}
      g.color=((ctx.season===3?2:0)+(i%2))*8;
      g.duty=s.duty;g.weight=s.weight;g.action=moving?'walk':'idle';
      if(d2>.32**2)visible.push(g);
    }
    actors.update(visible,time,dt);
  });
  return guards;
}
