// Gate attendants. Uniform details follow the university's 2025 welcome photos.
// Individual characters, gestures and patrols are fictional.
function buildGuards(B){
  const {sin,cos,abs,max,min,hypot,atan2,exp}=Math;
  // Same clay faces, interchangeable skeleton and foot placement as players.
  // Only this local cast can use the uniform and duty poses.
  function uniform({trunk,head,limbs,near,mid,style,loft,bar,orb,cushion,arc}){
    const winter=style>1,second=style%2===1;
    const navy=winter?0x202f45:0x253b60,cloth=winter?0x2b3e58:0x344f7a;
    const black=0x1b2637,vest=winter?0x243447:0x1f293d,shine=0xb8d2de;
    const luminous=winter?0xd0d9dc:0xbde765,skin=0xffca9c,red=0xd53d36,gold=0xe1b66f;
    const hands=winter?0x1b2431:skin,label=winter?0xe4ebe9:0xcff978;
    // Soft peaked patrol cap, bound seam, eyelets, small gold shield.
    loft(head,navy,[[.102,.246,.241],[.126,.264,.251],[.201,.257,.241],[.221,.238,.222],
      [.227,.207,.194],[.233,.019,.018]],near?24:14);
    loft(head,black,[[.099,.247,.244],[.119,.262,.251],[.134,.264,.252]],near?24:14);
    orb(head,navy,0,.103,.231,.223,.017,.138,.114,0,0,near?20:11,6);
    if(mid){
      arc(head,cloth,[-.207,.096,.269],[0,.068,.439],[.207,.096,.269],.003,12);
      loft(head,gold,[[.118,.004,.003,.251],[.143,.031,.006,.252],[.168,.034,.006,.25],[.178,.013,.006,.248]]);
      orb(head,navy,0,.152,.258,.018,.019,.004);
      orb(head,gold,0,.154,.263,.008,.009,.003);
      for(const s of [-1,1]){
        orb(head,shine,.26*s,.157,.026,.004,.009,.009);
        orb(head,navy,.264*s,.157,.026,.004,.005,.005);
        orb(head,0x372d2b,s*.19,.069,.122,.043,.066,.051,0,0,.31*s);
      }
      if(second)orb(head,0x30212a,0,.01,-.21,.112,.106,.093);
      else if(near){
        for(let s of [-1,1])arc(head,0x754d41,[s*.012,-.081,.207],[s*.052,-.069,.202],[s*.078,-.093,.187],.006);
      }
    }
    orb(trunk,skin,0,.472,0,.082,.074,.077);
    loft(trunk,navy,[[-.033,.159,.108],[.034,.186,.136],[.219,.192,.148],[.36,.201,.141],
      [.414,.178,.12],[.462,.112,.11],[.482,.076,.074]],near?20:12);
    loft(trunk,vest,[[.058,.183,.139],[.12,.201,.154],[.322,.201,.157],[.374,.19,.142],
      [.423,.124,.109]],near?20:12);
    // The January gate photograph has a dark padded jacket, a raised
    // collar and narrow silver tape. Leave the hips free for a full stride.
    if(winter){
      loft(trunk,cloth,[[-.107,.203,.143],[-.095,.209,.148],[.043,.193,.144],[.084,.187,.137]],near?20:12);
      loft(trunk,black,[[.382,.155,.12],[.43,.151,.126],[.466,.128,.111],[.475,.092,.087]],near?18:10);
      if(mid)for(const s of [-1,1]){
        bar(trunk,black,[s*.062,.008,.145],[s*.151,.044,.105],.012);
        bar(trunk,cloth,[s*.062,.012,.153],[s*.151,.048,.113],.006);
        bar(trunk,cloth,[s*.008,.392,.135],[s*.067,.461,.112],.017);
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
        bar(trunk,luminous,[s*.123,.391,.109],[s*.133,.447,-.046],.022);
        bar(trunk,cloth,[s*.043,.415,.108],[s*.117,.441,.068],.026);
        bar(trunk,black,[s*.087,.416,-.077],[s*.161,.413,-.038],.018);
        orb(trunk,gold,s*.105,.43,.016,.009,.009,.009);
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
      // End the short sleeve above the elbow so the cuff does not cross
      // the raised forearm when the attendant salutes.
      loft(a.upper,cloth,[[winter?-.211:-.151,.073,.072],[-.145,.081,.083],[-.042,.086,.083],[.029,.069,.073],[.059,.038,.039]]);
      const arm=winter?navy:skin;
      if(!winter)loft(a.upper,arm,[[-.21,.059,.058],[-.13,.067,.066]]);
      if(winter)loft(a.lower,cloth,[[-.199,.058,.061],[-.182,.069,.074],[-.089,.076,.078],[.004,.074,.074]]);
      else loft(a.lower,arm,[[-.221,.047,.051],[-.112,.059,.062],[-.021,.064,.064],[0,.063,.062]]);
      orb(a.lower,arm,0,0,0,.064,.058,.063);
      loft(a.upper,s===1?red:navy,[[-.139,.083,.084],[-.117,.084,.085],[-.083,.086,.086]]);
      if(winter){
        loft(a.lower,black,[[-.224,.054,.055],[-.186,.067,.069]]);
        if(mid)loft(a.lower,luminous,[[-.146,.073,.077],[-.124,.075,.079]]);
        if(near){
          cushion(a.upper,navy,s*.084,-.107,.006,.021,.073,.074);
          cushion(a.upper,shine,s*.096,-.103,.005,.007,.038,.044);
          cushion(a.upper,navy,s*.101,-.103,.005,.006,.027,.035);
        }
      }
      orb(a.palm,hands,0,0,0,.054,.066,.052);
      if(mid)orb(a.palm,hands,-s*.038,-.006,.022,.026,.034,.027);
      loft(a.thigh,navy,[[-.28,.062,.064],[-.222,.078,.079],[-.042,.09,.091],[.057,.06,.07]]);
      loft(a.shin,navy,[[-.263,.069,.076],[-.22,.074,.076],[-.045,.075,.081],[.036,.06,.069]]);
      cushion(a.shoe,0x141c28,0,-.068,.03,.157,.045,.241);
      loft(a.shoe,black,[[-.056,.075,.118,.033],[-.023,.076,.119,.034],[.014,.073,.104,.022],[.05,.061,.069]]);
      if(mid){
        cushion(a.thigh,cloth,.082*s,-.112,-.008,.034,.115,.103);
        cushion(a.thigh,navy,.098*s,-.082,-.011,.019,.042,.111);
        if(near)for(let i=0;i<2;i++)bar(a.shoe,0x516277,[-.037,.026-i*.009,.047+i*.022],[.037,.026-i*.009,.047+i*.022],.005);
      }
    }
  }
  function gesture(person,side,time){
    const {duty,weight}=person;
    if(!duty||weight<.003)return null;
    const neutral=[.243,-.045,.04,.237,.178,0,-.12];
    let target=neutral;
    if(side<0&&duty==='salute')target=[.232,.789,.186,.429,.519,.127,-.61];
    if(side<0&&duty==='guide')target=[.623,.409+.035*sin(time*2.19),.145,.388,.347,.114,-1.48];
    if(side<0&&duty==='wave')target=[.401+.084*sin(time*8),.721,.128,.354,.492,.103,-.417];
    if(side>0&&duty==='radio')target=[.099,.347,.213,.277,.201,.122,-1.31];
    if(side>0&&duty==='guide')target=[.106,.089,.198,.258,.173,.053,-.94];
    return neutral.map((v,i)=>v+(target[i]-v)*weight);
  }
  const actors=buildAvatars(B,{uniform,gesture}),guards=[],posts=[];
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
