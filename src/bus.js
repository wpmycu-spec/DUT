// A ride on the historical east–west minibus. The station sequence follows
// the board in the 2019 travelogue; the physical alignment uses today's game map.
function campusBusRoutes(B){
  const lane=campusLaneBuilder(B);
  const east=[
    [544369581,1,0,1.42],[544369579,1,11,.714],[33174911,6,15,1.42],
    [31159412,8,6,2.31],[33126630,0,2,1.59],[33126282,8,6,1.68],
    [33126278,8,0,1.7],[331262781,6,0,1.004],[544369550,2,0,1.59],[176050692,10,0,1.77]
  ];
  const west=[[176050693,0,17,1.45]];
  const outward=[...east,[176050684,1,10,0],...west];
  const inward=[...east,[176050684,1,0,0],[176050684,22,10,0],...west];
  return [lane(outward,false,true,true),lane(inward,true,true,true)];
}

function buildCampusBus(B){
  const T=THREE,{min,max,abs,cos,sin,sqrt,hypot,atan2,PI}=Math;
  const clamp=(v,a=0,b=1)=>min(b,max(a,v));
  const lerp=(a,b,t)=>a+(b-a)*t;
  const routes=campusBusRoutes(B);
  // The old chart gives a stop sequence, not survey coordinates. These are
  // safe boarding points on the current road mesh, on the side of a landmark.
  const targets=[
    ['在水一方',449.903,-677.789],['博留食堂',502.632,-508.642],['理工驾校',527.07,-191.016],
    ['理工东门',420.56,119],['体育场',211,140.35],['大工商店',143.4,-135.61],
    ['二馆',-151,-127.83],['综合楼',-212.67,-375.89],['五史堂',-505.05,-402.8,-.15],
    ['西校区广场',-751.29,-451.94],['化工实验楼',-758,-535.6],['能动学院',-930,-600.18]
  ];
  const nearest=(line,x,z)=>{
    let best=Infinity,s=0;
    const test=d=>{
      const p=line.at(d),r=(p.x-x)**2+(p.z-z)**2;
      if(r<best){best=r;s=d}
    };
    for(let d=4;d<line.length-4;d+=3.24)test(d);
    for(let d=s-3.3,end=s+3.3;d<end;d+=.094)test(d);
    return clamp(s,3.41,line.length-3.41);
  };
  function point(line,s){
    const p=line.at(s),a=line.at(s-1.72),b=line.at(s+1.72);
    const l=max(.001,hypot(b.x-a.x,b.z-a.z));
    const u=(b.x-a.x)/l,v=(b.z-a.z)/l;
    return {x:p.x,z:p.z,u,v,yaw:atan2(u,-v)};
  }
  // Bound lateral acceleration before the bus reaches a turn, including
  // the short reverse curves near the lake. Decelerate over the approach.
  const stride=.625;
  for(const line of routes){
    const n=Math.ceil(line.length/stride),limit=line.limit=new Float32Array(n+1);
    for(let i=n;i>=0;i--){
      const a=point(line,i*stride-1.1),b=point(line,i*stride+1.1);
      const curve=abs(atan2(a.u*b.v-a.v*b.u,a.u*b.u+a.v*b.v))/2.2+.00001;
      limit[i]=min(7.39,sqrt(1.72/curve),.673/curve,i===n?7.39:sqrt(limit[i+1]**2+3.45*stride));
    }
  }
  const roadside=(x,z,buffer=.04)=>{
    for(const {rd,a,b} of roadHash.at(x,z)){
      if(/footway|path|pedestrian/.test(rd.k))continue;
      if(segD2(x,z,a,b)<(rd.w*.5+buffer)**2)return false;
    }
    return true;
  };
  function safe(x,z,r){
    return B.free(x,z,r)&&!overlaps(waters,x,z,r)&&
      !planting.at(x,z).some(t=>(t.x-x)**2+(t.z-z)**2<(r+.23)**2);
  }
  function stopSite([name,x,z,waitZ=0],idx){
    const line=routes[0],at=nearest(line,x,z),p=point(line,at);
    const sign=(-p.v*(x-p.x)+p.u*(z-p.z))<0?-1:1;
    let best=Infinity,site=null;
    const test=(X,Z,direction,q)=>{
      const score=(x-X)**2+(z-Z)**2;
      if(score>=best||!safe(X,Z,.731)||!roadside(X,Z,.21))return;
      if(interacts.some(t=>(X-t.x)**2+(Z-t.z)**2<17))return;
      if(typeof STOPS!=='undefined'&&STOPS.some(t=>(X-t.x)**2+(Z-t.z)**2<9.01))return;
      const y=B.floor(X,Z);
      if(abs(y-B.floor(q.x,q.z))>.79)return;
      for(const j of [-1.53,1.53]){
        const U=X+j*q.u,V=Z+j*q.v+waitZ;
        if(!safe(U,V,.626)||abs(B.floor(U,V)-y)>.248||!roadside(U,V))continue;
        if(!safe((U+X)*.5,(V+Z)*.5,.363))continue;
        const stations=routes.map(r=>nearest(r,X,Z));
        site={id:'bus'+(idx+1),name,x:U,z:V,y:B.floor(U,V),yaw:atan2(X-U,V-Z),
          poleX:X,poleZ:Z,poleY:y,angle:atan2(direction*q.v,-direction*q.u),stations};
        best=score;break;
      }
    };
    test(x,z,sign,p);
    for(let k=0;k<=40&&best>1e-5;k++){
      const a=point(line,at+((k+1)>>1)*(k%2?1:-1)*1.321);
      for(const side of [sign,-sign])for(let w=2.637;w<15;w+=.591){
        test(a.x-w*side*a.v,a.z+w*side*a.u,side,a);
      }
    }
    return site;
  }
  const stops=[];
  for(const [i,def] of targets.entries()){
    const station=stopSite(def,i);
    if(!station)continue;
    stops.push(station);
    busMarker(B.frame(station.poleX,station.poleZ,station.angle,station.poleY),i,targets);
  }
  const cabin=busInterior(B);
  let active=false,last=0,start=0,dir=1,route=routes[0],speed=0,s=0,hold=0,age=0,finished=false;
  let body=null;
  const key=()=>dir<0?1:0;
  const station=i=>stops[i].stations[key()];
  function begin(i){
    s=station(i);last=i;speed=0;hold=1.32;
    finished=last+dir<0||last+dir>=stops.length;
    updatePose();
  }
  function board(id,direction=1){
    const i=stops.findIndex(p=>p.id===id);
    if(i<0||stops.length<2||active)return false;
    dir=(i===stops.length-1||i!==0&&direction<0)?-1:1;
    start=i;route=routes[key()];active=true;age=0;
    cabin.reset();cabin.root.visible=true;begin(i);
    return true;
  }
  function skip(){
    if(!active||finished)return false;
    cabin.reset();begin(last+dir);
    return true;
  }
  function pose(line,at){
    const p=point(line,at);
    const h=d=>B.floor(p.x+p.u*d,p.z+p.v*d);
    const a=h(-1.65),b=h(1.65);
    p.y=(a+b+h(0)*2)*.25+.008;
    p.pitch=clamp(atan2(b-a,3.3),-.151,.151);
    p.roll=clamp(atan2(B.floor(p.x-p.v*.83,p.z+p.u*.83)-B.floor(p.x+p.v*.83,p.z-p.u*.83),1.66),-.082,.082);
    p.half=2.81;p.width=1.118;p.speed=0;
    return p;
  }
  // Critically damped cabin suspension keeps bridge thresholds and changes
  // of camber from snapping the passenger's camera between two frames.
  function updatePose(dt=0){
    const prev=body;
    body=pose(route,s);body.speed=speed;
    if(prev&&dt){
      const damp=(k,frequency)=>{
        const v=prev[k+'Rate']||0;
        let delta=prev[k]-body[k];
        if(k==='yaw')delta=atan2(sin(delta),cos(delta));
        const step=(v+frequency*delta)*dt,scale=Math.exp(-frequency*dt);
        body[k]+=(delta+step)*scale;
        body[k+'Rate']=(v-frequency*step)*scale;
      };
      damp('y',20);damp('pitch',8.4);damp('roll',7.3);damp('yaw',21);
    }
    cabin.root.position.set(body.x,body.y,body.z);
    cabin.root.rotation.set(body.pitch,-body.yaw,body.roll,'YXZ');
  }
  function travel(dt){
    if(finished)return;
    age+=dt;
    if(hold>0){hold=max(0,hold-dt);return}
    const goal=station(last+dir),distance=goal-s;
    if(distance<.0014){begin(last+dir);hold=2.42;return}
    const u=s/stride,k=Math.floor(u);
    const limit=lerp(route.limit[k],route.limit[k+1],u-k);
    const target=min(sqrt(distance*3.49+1.745**2*dt*dt)-1.745*dt,limit);
    speed+=clamp(target-speed,-2.24*dt,1.74*dt);
    s+=min(distance,speed*dt);
    updatePose(dt);
  }
  const eye=new T.Vector3(),ray=new T.Vector3();
  function sample(dt=0,lookX=0,lookY=0){
    if(!active)return null;
    let left=clamp(dt,0,.5);
    while(left>.00001){
      const step=min(.05,left);left-=step;
      const before=speed;travel(step);
      cabin.motion(step,(speed-before)/step,speed*(body.yawRate||0));
    }
    const next=finished?last:last+dir,to=dir>0?stops.length-1:0;
    const remaining=max(0,station(next)-s);
    const progress=clamp((s-station(start))/max(.01,station(to)-station(start)));
    const sway=speed/7.39;
    const yaw=.934+clamp(lookX,-2.79,2.467);
    const pitch=clamp(lookY-.032,-.63,.443);
    eye.set(.446+.011*sin(age*1.76)*sway,1.681+sway*(.005*sin(3.49*s)+.003*sin(.72*s)),.121);
    eye.applyQuaternion(cabin.root.quaternion).add(cabin.root.position);
    ray.set(sin(yaw),Math.tan(pitch),-cos(yaw)).applyQuaternion(cabin.root.quaternion).add(eye);
    gaze(eye.x,eye.y,eye.z,ray.x,ray.y,ray.z,67+12*clamp((1.29-camera.aspect)*1.86));
    cabin.display(stops[next].name,hold>0||finished,stops[last].name);
    return {x:body.x,y:body.y,z:body.z,yaw:body.yaw,speed,station:stops[last].name,next:stops[next].name,
      progress,remaining,holding:hold>0||finished,to:stops[to].name,arrived:finished};
  }
  function leave(){
    if(!active)return null;
    active=false;cabin.root.visible=false;
    const nearStation=hold>0||finished||s-station(last)<4.64;
    const next=finished?last:last+dir;
    let exit=null;
    if(!nearStation&&station(next)-s>4.64){
      for(let k=0;k<29&&!exit;k++){
        const a=point(route,s+((k+1)>>1)*(k%2?1:-1)*1.06);
        for(const side of [1,-1]){
          for(let d=2.26;d<15;d+=.491){
            const x=a.x-side*a.v*d,z=a.z+side*a.u*d;
            if(!safe(x,z,.628)||!roadside(x,z,.24)||B.traffic?.blocked(x,z,.54))continue;
            const y=B.floor(x,z);
            if(abs(y-body.y)>.79||abs(y-B.floor(x+.3,z+.3))>.22)continue;
            exit={x,y,z,yaw:body.yaw};break;
          }
          if(exit)break;
        }
      }
    }
    if(!exit){
      const dest=stops[s-station(last)<station(next)-s?last:next];
      exit={x:dest.x,y:dest.y,z:dest.z,yaw:dest.yaw};
    }
    return exit;
  }
  // A single on-call bus uses exactly the same body as ambient minibuses.
  // In passenger mode the visible shell changes to the detailed interior.
  const parked=stops.map((p,i)=>{
    const k=i===stops.length-1?1:0;
    return pose(routes[k],p.stations[k]);
  });
  function vehicle(ctx){
    if(active)return body;
    if(ctx.indoor||typeof ride!=='undefined'&&ride?.root.visible)return null;
    let i=-1,best=81*81;
    for(const [k,p] of stops.entries()){
      const d=(p.x-ctx.x)**2+(p.z-ctx.z)**2;
      if(d<best){best=d;i=k}
    }
    return parked[i]||null;
  }
  const api={stops,board,sample,leave,skip,vehicle,get active(){return active},get direction(){return dir}};
  if(typeof renderer!=='undefined'&&renderer?.software)api.cabin=cabin.root;
  if(B.traffic)B.traffic.service=api;
  return api;
}

// The curved blue hood follows the welcome film. A cream and green timetable
// quotes the order of the old route; this is an in-game commemorative service.
function busMarker(f,index,targets){
  const dark='#184550',blue='#348ba6',green='#14674f',pale='#fff9df',red='#bb3329';
  const label=(x,y,w,h,text,col=dark)=>f.sign(x,y,.135,w,h,text,col);
  const old=forcedLOD;
  try{
    forcedLOD=1;
    f.block(0,0,.954,.434);f.clear(0,0,1.28,1.17);
    const {panel,disc}=busStopCase(f,.963,2.328,.411,.451,dark,blue);
    f.sign(0,1.864,-.12,.714,.173,'校园公交',pale,null,Math.PI);
    f.sign(0,1.603,-.12,.724,.106,targets[index][0],pale,null,Math.PI);
    label(0,2.132,.752,.087,'大连理工大学校园公交',green);
    label(0,1.968,Math.min(.74,.163*targets[index][0].length),.149,targets[index][0],red);
    label(0,1.831,.568,.052,'凌水校区  ·  旧线纪念');
    // The yellow column, red station name and map ring refer to the
    // same stop. Leave room for the vertical five-character names.
    panel(0,1.526,.12,.824,.47,green);
    for(const [i,[name]] of targets.entries()){
      const x=(i-5.5)*.068,here=i===index;
      if(here)panel(x,1.526,.126,.066,.47,'#ffca55');
      label(x,1.707,.053,.045,String(i+1),here?dark:pale);
      label(x,1.475,.052,.0624*name.length,name,here?dark:pale);
    }
    label(0,1.219,.694,.064,'东山 － 教学区 － 西部校区');
    label(.21,1.064,.169,.039,'在水一方');
    label(-.249,.773,.188,.038,'能动学院');
    label(.049,.722,.187,.042,'教学区');
    label(0,.462,.628,.07,'文明乘车   共创和谐','#985225');
    label(0,.356,.675,.036,'LINGSHUI    /    CAMPUS BUS');
    forcedLOD=2;
    for(const y of [2.064,1.15,.548])panel(0,y,.121,.795,.007,green);
    for(let j=1;j<12;j++)panel((j-6)*.068,1.526,.123,.003,.454,'#488c73');
    panel(0,1.655,.124,.808,.005,'#74a987');
    // Printed linework. Each stop covers the joins at acute bends.
    const pts=[[.337,1.063],[.343,.966],[.35,.817],[.312,.647],[.196,.615],[.171,.842],
      [.026,.807],[-.009,.958],[-.104,.944],[-.196,.956],[-.239,1.062],[-.339,.851]];
    for(const [i,[x,y]] of pts.entries()){
      if(i){
        const [a,b]=pts[i-1],k=.006/Math.hypot(x-a,y-b),u=(y-b)*k,v=(a-x)*k;
        f.face([[a-u,b-v,.12],[a+u,b+v,.12],[x+u,y+v,.12],[x-u,y-v,.12]],blue,'flat');
      }
      const here=i===index;
      disc(x,y,.123,here?.034:.018,here?red:dark);
      disc(x,y,.126,here?.023:.008,pale);
      if(here)disc(x,y,.129,.015,red);
    }
  }finally{forcedLOD=old}
}

// Geometry in the seated passenger's coordinate system. Forward is -Z. All
// fittings share four instanced meshes, glazing and two linked LED panels.
function busInterior(B){
  const T=THREE,{PI,sin,cos}=Math;
  const root=new T.Group();root.name='凌水旧线 · 校车内舱';root.visible=false;B.add(root);
  const colors={trim:0x313941,door:0x53606b,ivory:0xddd6c6,rope:0xe4b22f,seat:0x336e89,metal:0x9da9a9};
  const {trim,door,ivory,rope,seat,metal}=colors;
  const straps=[],batches=[[],[],[],[]],rot=new T.Quaternion(),angles=new T.Euler(),up=new T.Vector3(0,1,0);
  const mat=new T.MeshLambertMaterial({emissive:0x12110f});
  function put(id,pos,s,c,q){
    const m=new T.Matrix4().compose(pos,q,new T.Vector3(...s));batches[id].push([m,c]);
  }
  const box=(x,y,z,w,h,d,c,rx=0,ry=0,rz=0,round=false)=>{
    put(round?3:0,new T.Vector3(x,y,z),[w,h,d],c,rot.setFromEuler(angles.set(rx,ry,rz,'YXZ')));
  };
  const rod=(a,b,r,c)=>{
    const p=new T.Vector3(...a),v=new T.Vector3(...b).sub(p);
    put(1,p.addScaledVector(v,.5),[r,v.length(),r],c,rot.setFromUnitVectors(up,v.normalize()));
  };
  const bulb=(x,y,z,w,h,d,c)=>put(2,new T.Vector3(x,y,z),[w,h,d],c,rot.identity());
  const ring=(x,y,z,r,w,c,tilt=0)=>{
    const at=i=>[x+r*cos(i*PI/13),y+r*sin(i*PI/13)*cos(tilt),z+r*sin(i*PI/13)*sin(tilt)];
    for(let i=0;i<26;i++)rod(at(i),at(i+1),w,c);
  };
  box(0,.364,0,1.87,.181,5.18,door);
  for(let i=-6;i<=6;i++)box(.124*i,.458,0,.116,.019,5.1,0x67747b);
  box(0,2.38,0,1.91,.174,5.24,ivory);
  for(const s of [-1,1]){
    const x=.927*s;
    box(x,.754,0,.089,.746,5.196,0xccc6b7);
    box(x,1.108,0,.152,.067,5.209,trim,.0,.0,.0,true);
    box(x,1.144,0,.067,.014,5.176,metal);
    box(x,2.226,0,.144,.175,5.187,ivory);
    box(x,2.135,0,.089,.055,5.243,trim);
    box(x,1.995,0,.042,.037,5.166,trim);
    box(x,2.017,0,.029,.006,5.166,metal);
    for(const z of [-2.529,-1.317,-.824,.771,1.636,2.502]){
      box(x,1.654,z,.069,1.087,.067,trim);
      box(.899*s,1.643,z,.034,1.039,.027,door);
      box(.884*s,1.835,z,.022,.127,.071,0x1c2229);
    }
    for(const z of [-1.052,-.037,1.251,2.075]){
      box(x,2.062,z,.041,.144,.026,trim);
    }
    for(const z of [-2.543,2.517]){
      box(s*.876,1.672,z,.128,1.436,.147,ivory);
      box(s*.796,1.668,z,.039,1.284,.112,trim);
    }
    box(0,1.04,-s*2.582,1.861,.105,.1,trim);
    box(0,2.233,-s*2.565,1.846,.176,.126,ivory);
    box(.731*s,2.288,0,.391,.117,5.144,0xb5b1a8,0,0,s*.143,true);
    for(let i=0;i<9;i++)box(.579*s,2.209,-2.175+.52*i,.12,.026,.147,door,0,0,0,true);
    rod([s*.314,2.125,-2.398],[s*.314,2.125,2.417],.024,rope);
    for(const z of [-2.253,-.68,1.123,2.22]){
      rod([s*.314,2.291,z],[s*.314,2.116,z],.023,trim);
      bulb(s*.314,2.125,z,.038,.036,.036,metal);
    }
    for(const z of [-.631,-.135,1.087,1.61]){
      const start=batches[1].length;
      rod([s*.314,2.1,z],[s*.314,1.987,z],.014,door);
      const a=[s*.314,1.989,z],b=[s*.314-.073,1.875,z],d=[s*.314+.073,1.875,z];
      rod(a,b,.013,rope);rod(b,d,.017,rope);rod(d,a,.013,rope);
      straps.push({start,end:batches[1].length,x:s*.314,y:2.1,z});
    }
    for(const z of [-1.382,0,1.366]){
      box(s*.127,2.273,z,.101,.045,.924,0xffefd0,0,0,0,true);
      box(s*.194,2.274,z,.025,.035,.967,metal);
    }
  }
  // The sliding glass window, black rubber channels, silver latch and
  // enamel safety hammer sit close enough to touch from the right seat.
  box(.917,1.625,.478,.039,1.009,.025,trim);
  box(.901,1.625,.502,.028,1.006,.014,metal);
  box(.874,1.492,.471,.052,.139,.037,door,0,0,0,true);
  box(.84,1.49,.449,.021,.082,.059,metal,0,0,0,true);
  box(.849,1.566,-.823,.079,.25,.096,0x5d3835,0,0,0,true);
  rod([.8,1.462,-.823],[.8,1.635,-.823],.019,0xe85739);
  rod([.8,1.636,-.887],[.8,1.636,-.754],.031,0xe85739);
  // Driver area, steering column, radio and mirrors.
  box(0,.734,2.588,1.81,.67,.086,door);
  box(0,.695,-2.519,1.81,.77,.21,door);
  box(0,1.026,-2.314,1.81,.236,.447,trim,-.11,0,0,true);
  box(.441,1.107,-2.298,.683,.061,.313,door,-.12,0,0,true);
  box(-.431,1.146,-2.274,.616,.159,.302,trim,0,0,0,true);
  box(-.441,1.153,-2.11,.381,.123,.04,0x172530);
  for(let k=0;k<7;k++)box(-.592+k*.042,1.155,-2.082,.022,.058,.012,k<4?0x598c89:0xaf996d);
  rod([-.453,1.099,-2.221],[-.451,1.257,-1.945],.048,trim);
  ring(-.45,1.271,-1.952,.194,.018,trim,-.68);
  for(const a of [.105,PI-.105,-PI/2]){
    const at=r=>[-.45+r*cos(a),1.271+r*sin(a)*cos(.68),-1.952-r*sin(a)*sin(.68)];
    rod(at(.041),at(.191),.019,door);
  }
  bulb(-.45,1.271,-1.952,.094,.078,.043,door);
  for(const s of [-1,1]){
    rod([s*.773,1.132,-2.588],[s*1.062,1.368,-2.643],.018,trim);
    box(s*1.079,1.535,-2.664,.143,.307,.055,trim,.03,-s*.314,0,true);
    box(s*1.074,1.542,-2.638,.124,.26,.034,0x84999b,.03,-s*.314,0,true);
    rod([s*.274,1.136,-2.546],[s*.626,1.193,-2.547],.009,trim);
    rod([s*.158,1.132,-2.54],[s*.769,1.229,-2.55],.011,trim);
  }
  function chair(x,z,driver=false){
    const cloth=driver?door:seat;
    box(x,.651,z-.137,.228,.39,.234,trim);
    box(x,.878,z-.217,.505,.144,.478,cloth,0,0,0,true);
    box(x,1.126,z,.504,.688,.167,cloth,.11,0,0,true);
    box(x,1.245,z+.087,.45,.426,.051,0x344d59,.106,0,0,true);
    box(x,1.471,z+.034,.462,.156,.184,ivory,.113,0,0,true);
    // A recessed grab rail for the next passenger, under the headrest.
    box(x,1.408,z+.112,.324,.096,.022,trim,.106,0,0,true);
    rod([x-.149,1.418,z+.161],[x+.149,1.418,z+.161],.016,driver?metal:rope);
    for(const s of [-1,1]){
      rod([x+s*.145,1.418,z+.161],[x+s*.145,1.418,z+.094],.014,trim);
      rod([x+s*.243,.871,z+.029],[x+s*.243,1.046,z-.025],.029,trim);
      box(x+s*.244,1.061,z-.152,.052,.041,.292,door,0,0,0,true);
    }
  }
  for(const x of [-.552,.552])for(const z of [-.621,.531,1.386,2.272])chair(x,z);
  chair(-.469,-1.326,true);
  // Keep the door upright outside the LED's sightline from the first row.
  rod([.608,.433,-1.412],[.608,2.234,-1.412],.023,rope);
  rod([.592,1.071,-1.412],[.849,1.071,-1.412],.022,rope);
  box(.577,1.235,-1.436,.228,.271,.143,0x315865,-.087,0,0,true);
  box(.581,1.262,-1.357,.188,.157,.016,0x819898,-.087);
  box(.581,1.153,-1.363,.131,.025,.018,0x97be71,-.08);
  box(.043,2.104,-2.483,1.176,.218,.076,trim,0,0,0,true);
  box(.871,2.067,-.431,.066,.139,.689,trim,0,0,0,true);
  // Only the outside band curves. Omit the redundant central grid and
  // use the same radial normal on both sides of each bevel seam.
  const rounded=new T.BoxGeometry(1,1,1,3,3,3);
  const {position:pos,normal}=rounded.attributes;
  const extent=t=>Math.abs(t)<.49?Math.sign(t)*.3:t;
  for(let i=0;i<pos.count;i++){
    const p=new T.Vector3(extent(pos.getX(i)),extent(pos.getY(i)),extent(pos.getZ(i)));
    const mid=p.clone().clampScalar(-.354,.354);
    p.sub(mid).normalize();
    normal.setXYZ(i,p.x,p.y,p.z);
    p.multiplyScalar(.146).add(mid);
    pos.setXYZ(i,p.x,p.y,p.z);
  }
  const geometries=[new T.BoxGeometry(),new T.CylinderGeometry(1,1,1,10),new T.SphereGeometry(1,14,10),rounded];
  let rails;
  for(let i=0;i<4;i++){
    const mesh=new T.InstancedMesh(geometries[i],mat,batches[i].length);
    if(i===1){rails=mesh;rails.instanceMatrix.setUsage(T.DynamicDrawUsage)}
    batches[i].forEach(([m,c],j)=>{mesh.setMatrixAt(j,m);mesh.setColorAt(j,new T.Color(c))});
    mesh.frustumCulled=false;root.add(mesh);
  }
  // Sun band and a faint tint at the lower rubber seals. The centre of
  // each pane stays clear for looking out at the street and taking photos.
  const pane=new T.BufferGeometry(),P=[],C=[],I=[];
  for(const [x,z,X,Z] of [[-.918,-2.516,-.918,2.516],[.918,-2.516,.918,2.516],[-.89,-2.535,.89,-2.535],[-.89,2.535,.89,2.535]]){
    let first=true;
    for(const [y,alpha] of [[1.115,.12],[1.189,.025],[1.96,.026],[1.966,.151],[2.177,.25]]){
      const k=P.length/3;
      P.push(x,y,z,X,y,Z);C.push(.053,.196,.211,alpha,.053,.196,.211,alpha);
      if(!first)I.push(k-2,k-1,k,k,k-1,k+1);
      first=false;
    }
  }
  pane.setAttribute('position',new T.Float32BufferAttribute(P,3));
  pane.setAttribute('color',new T.Float32BufferAttribute(C,4));pane.setIndex(I);
  root.add(new T.Mesh(pane,new T.MeshBasicMaterial({vertexColors:true,transparent:true,
    side:T.DoubleSide,depthWrite:false})));
  // All eight handles are instanced rods. Rotate them around their actual
  // hinges under braking and turns, letting the straps settle at a stop.
  let lean=0,swing=0,pitchRate=0,rollRate=0,oldLean=0,oldSwing=0;
  const hinge=new T.Matrix4(),offset=new T.Matrix4(),matrix=new T.Matrix4();
  function rotateStraps(){
    if(lean===oldLean&&swing===oldSwing)return;
    if((lean||swing)&&Math.abs(lean-oldLean)<.0002&&Math.abs(swing-oldSwing)<.0002)return;
    oldLean=lean;oldSwing=swing;
    for(const {x,y,z,start,end} of straps){
      hinge.makeRotationFromEuler(angles.set(lean,0,swing,'ZXY')).setPosition(x,y,z);
      hinge.multiply(offset.makeTranslation(-x,-y,-z));
      for(let i=start;i<end;i++)rails.setMatrixAt(i,matrix.multiplyMatrices(hinge,batches[1][i][0]));
    }
    const attr=rails.instanceMatrix;
    if(attr.clearUpdateRanges){
      attr.clearUpdateRanges();
      const first=straps[0].start;
      attr.addUpdateRange(16*first,16*(straps.at(-1).end-first));
    }
    attr.needsUpdate=true;
  }
  function reset(){
    lean=0;swing=0;pitchRate=0;rollRate=0;rotateStraps();
  }
  function motion(dt,longitudinal,lateral){
    const bounded=a=>Math.max(-.245,Math.min(.245,-a/9.81));
    pitchRate+=(47*(bounded(longitudinal)-lean)-4.31*pitchRate)*dt;
    rollRate+=(43*(bounded(lateral)-swing)-4.08*rollRate)*dt;
    lean+=dt*pitchRate;swing+=dt*rollRate;
  }
  const led=document.createElement('canvas');led.width=768;led.height=124;
  const text=led.getContext('2d'),texture=new T.CanvasTexture(led);
  texture.colorSpace=T.SRGBColorSpace;
  const ledMaterial=new T.MeshBasicMaterial({map:texture});
  for(const [x,y,z,width,yaw] of [[.043,2.104,-2.439,1.109,0],[.831,2.067,-.431,.63,-PI/2]]){
    const light=new T.Mesh(new T.PlaneGeometry(width,width*.162),ledMaterial);
    light.position.set(x,y,z);light.rotation.y=yaw;root.add(light);
  }
  let before='';
  function display(next,here,last){
    rotateStraps();
    const label=(here?'到站  ':'下一站  ')+(here?last:next);
    if(label===before)return;
    before=label;
    text.fillStyle='#10191d';text.fillRect(0,0,768,124);
    text.fillStyle='#ffb74e';text.textAlign='center';text.textBaseline='middle';
    text.font='bold 73px sans-serif';text.fillText(label,384,62,721);
    text.fillStyle='#15161743';
    for(let x=0;x<768;x+=5)text.fillRect(x,0,1.3,124);
    for(let y=0;y<124;y+=5)text.fillRect(0,y,768,1.3);
    texture.needsUpdate=true;
  }
  return {root,display,motion,reset};
}
