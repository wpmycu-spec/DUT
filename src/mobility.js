// Both campus stop signs use the swept blue sheet from the welcome film.
// Keep the folded hood, case and face together in one distance band.
// Beyond the curb only the printing and small fittings drop out.
function busStopCase(f,w,cap,rise,reach,body,blue){
  const half=w*.5,r=reach+.087,skin=.049,silver='#b2c7c8',rubber='#1a434e';
  const panel=(x,y,z,width,height,color,material='flat')=>{
    const a=x-width*.5,b=x+width*.5,l=y-height*.5,h=y+height*.5;
    f.face([[a,l,z],[b,l,z],[b,h,z],[a,h,z]],color,material);
  };
  const disc=(x,y,z,r,c,material='flat')=>{
    f.face(Array.from({length:8},(_,j)=>[x+r*Math.cos(j*Math.PI/4),y+r*Math.sin(j*Math.PI/4),z]),c,material);
  };
  f.box(0,(cap+.177)*.5,0,w,cap-.143,.212,body,0,'metal');
  // A joined quarter ellipse with a darker return and a rolled front.
  // Vertex normals follow the sheet, including at the tangent to the lip.
  function section(a,t){
    const s=Math.sin(a),c=Math.cos(a);
    const p=x=>[x,cap+(rise-t)*s,reach-(r-t)*c];
    const n=V3(-f.s*(rise-t)*c,(r-t)*s,-f.c*(rise-t)*c).normalize();
    return {edge:[p(-half),p(half)],normal:t?n.negate():n};
  }
  let outer=section(0,0),inner=section(0,skin);
  function sheet(a,b,col){
    const p=[a.edge[0],b.edge[0],b.edge[1],a.edge[1]];
    polygonFace(p.map(v=>f.wp(v)),col,'metal',null,[a.normal,b.normal,b.normal,a.normal]);
  }
  for(let j=1;j<=10;j++){
    const a=j*Math.PI/20,u=section(a,0),v=section(a,skin);
    sheet(outer,u,blue);sheet(v,inner,'#29657b');
    for(const k of [0,1])f.face([outer.edge[k],u.edge[k],v.edge[k],inner.edge[k]],'#68b1c0','metal');
    outer=u;inner=v;
  }
  const tip=cap+rise;
  for(const [a,b,c] of [[0,.012,blue],[.012,.04,'#519db1'],[.04,skin,silver]])
    panel(0,tip-(a+b)*.5,reach,w,b-a,c,'metal');
  const lamp=half-.083;
  const lens=[[-lamp,tip-.064,reach-.08],[lamp,tip-.064,reach-.08],
    [lamp,tip-.064,reach-.014],[-lamp,tip-.064,reach-.014]];
  f.face(lens,'#fff0c9','lit');
  for(let j=0;j<4;j++){
    const a=lens[j],b=lens[(j+1)%4];
    f.face([a,b,[b[0],tip-.044,b[2]],[a[0],tip-.044,a[2]]],silver,'metal');
  }
  // Mitred metal frame. A narrow seal sits behind the raised inner edge.
  const rim=(dx,dy,z)=>[[-half+dx,.241+dy,z],[half-dx,.241+dy,z],
    [half-dx,cap-.052-dy,z],[-half+dx,cap-.052-dy,z]];
  let prev=rim(.012,0,.107);
  for(const [d,z,c] of [[.024,.132,blue],[.031,.132,silver],[.04,.115,rubber]]){
    const next=rim(d,d-.012,z);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      f.face([prev[i],prev[j],next[j],next[i]],c,'metal');
    }
    prev=next;
  }
  panel(0,(cap+.189)*.5,.116,w-.079,cap-.348,'#fcf4da');
  panel(0,(cap+.189)*.5,-.11,w-.072,cap-.35,blue,'metal');
  // Lapped mounting collar, plinth and recessed maintenance door.
  f.box(0,.084,0,w+.074,.206,w*.49,'#697981',0,'metal');
  f.box(0,.192,0,w+.04,.043,w*.4,silver,0,'metal');
  const saved=forcedLOD;
  try{
    forcedLOD=2;
    for(const s of [-1,1]){
      for(const h of [.369,cap-.182]){
        disc(s*(half-.056),h,.122,.009,silver,'metal');
        disc(s*(half-.056),h,-.116,.009,silver,'metal');
      }
      panel(s*(half-.041),.624,-.114,.012,.463,rubber);
    }
    for(const h of [.39,.856])panel(0,h,-.114,w-.075,.009,rubber);
    for(let j=0;j<4;j++)panel(0,.51+.039*j,-.116,w*.39,.017,body);
    disc(half-.105,.763,-.117,.019,silver,'metal');
    panel(half-.105,.763,-.12,.006,.018,body);
  }finally{forcedLOD=saved}
  return {panel,disc};
}

// Small streetside details. These are illustrative parking pockets, not a
// claim about exact rack positions or a real campus transport timetable.
function buildMobility(B,checkpoint){
  return assembleInStages(assembleMobility(B),checkpoint)
}
function* assembleMobility(B) {
  const {sin,cos,PI,max,min,abs,round,ceil,hypot,atan2}=Math,TAU=PI*2;
  let seed=194981;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const select=a=>a[Math.floor(rand()*a.length)];
  const pale='#f9f7e9',chrome='#cbd4d1',steel='#88989d',ink='#273339',tyre='#262a2f',
        dark='#19232d',blue='#1672a4',lime='#32a887',orange='#eeb13b',glass='#395d70';
  const surface='#929997',stripe='#efe7cd';
  const stats={racks:0,bicycles:0,cars:0,shuttles:0,sites:[]};
  const sq=(x,z,a,b)=>(x-a)**2+(z-b)**2;
  const roads=world.roads.filter(r=>r.w>=4.3&&/^(living_street|residential|service|unclassified)$/.test(r.k));
  const portals=[...(typeof STOPS!=='undefined'?STOPS.map(p=>[p.x,p.z]):[]),
    ...interacts.filter(p=>p.x<2000).map(p=>[p.x,p.z]),
    ...world.buildings.filter(b=>b.door).map(b=>b.door)];
  // Reserve central sightlines as well as physical obstacles. Arrange bays
  // behind the sidewalk, never directly on top of OSM or hand-drawn paths.
  function acceptable(x,z,margin) {
    if(x>-122&&x<138&&z>-27&&z<151||x>238&&x<466&&z>428||
       x>115&&x<466&&z>174&&z<411||x<-1000&&z>-592&&z<-364||
       x>-411&&x<-294&&z>-409&&z<-215)return false;
    if(!isGrass(x,z)||isRoad(x,z,1.49)||!passable(x,z,margin)||overlaps(reserved,x,z,margin))return false;
    if(overlaps(walkable,x,z,.37)||overlaps(waters,x,z,1.3))return false;
    if(planting.at(x,z).some(p=>sq(x,z,p.x,p.z)<(p.h*.176+.67)**2))return false;
    return true;
  }
  function locate(tag,targetX,targetZ,what,w,d,radius) {
    const options=[];
    for(const road of roads){
      const line=road.p;
      for(let i=1;i<line.length;i++){
        const [a,b]=line[i-1],[c,e]=line[i],length=hypot(c-a,e-b);
        if(length<w+1.02||targetX<min(a,c)-radius-12||targetX>max(a,c)+radius+12||
           targetZ<min(b,e)-radius-12||targetZ>max(b,e)+radius+12)continue;
        const dx=(c-a)/length,dz=(e-b)/length;
        const along=min(length-w*.5-1,max(w*.5+1,(targetX-a)*dx+(targetZ-b)*dz));
        for(let k=0;k<=ceil(radius*.68);k++){
          const t=along+3.08*ceil(k*.5)*(k%2?1:-1);
          if(t<w*.5+.44||t>length-w*.5-.44)continue;
          for(const side of [-1,1])for(const extra of [0,1.86]){
            const off=side*(road.w*.5+2.02+d*.5+extra);
            const x=a+dx*t-off*dz,z=b+dz*t+off*dx;
            const dist=hypot(x-targetX,z-targetZ);
            if(dist>radius)continue;
            if(what==='car'&&x< -230&&x> -637&&z> -51&&z<4)continue;
            const yaw=atan2(side*dz,-side*dx);
            options.push({x,z,yaw,score:dist+extra*4+abs(road.w-(what==='bike'?7:9)),dist});
          }
        }
      }
    }
    options.sort((a,b)=>a.score-b.score);
    for(const {x,z,yaw,dist} of options){
      if(!acceptable(x,z,.67)||stats.sites.some(p=>sq(x,z,p.x,p.z)<21**2))continue;
      if(portals.some(p=>sq(x,z,p[0],p[1])<(6+w*.52)**2))continue;
      const sn=sin(yaw),cs=cos(yaw);
      let good=true,low=1e6,high=-1e6;
      const nx=ceil(w/.83),nz=ceil(d/.79);
      for(let i=0;good&&i<=nx;i++)for(let j=0;j<=nz;j++){
        const u=(i/nx-.5)*w,v=(j/nz-.5)*d;
        const X=x+cs*u+sn*v,Z=z-sn*u+cs*v;
        if(!acceptable(X,Z,.55)){good=false;break}
        const h=floorAt(X,Z);
        low=min(low,h);high=max(high,h);
        if(high-low>(what==='bike'?.135:.157)){good=false;break}
      }
      if(!good)continue;
      const y=high+.033;
      const bay=B.frame(x,z,yaw,y);
      bay.clear(0,0,w+.88,d+.68);
      const h=y-low+.073;
      bay.box(0,-h/2,0,w,h,d,surface,0,'stone');
      bay.step(0,0,w,d,0);
      bay.box(0,.028,-d*.5+.053,w,.116,.106,'#c2c1b6');
      for(const s of [-1,1])bay.box(s*(w*.5-.047),.016,-.055,.099,.089,d-.128,'#c3c1b8');
      stats.sites.push({tag,kind:what,x:round(x*10)/10,z:round(z*10)/10,yaw:round(yaw*1000)/1000,
        w,d,offset:round(dist),rise:round((high-low)*1000)/1000});
      return bay;
    }
    return null;
  }
  function line(b,a,c,r,col=steel,sides=6){b.rod(a,c,r,col,sides,'metal')}
  // Blue, swept-cap pick-up marker seen in the university welcome film.
  function busStop(b,x,z){
    const f=b.frame(x,z),base='#167d9b',edge='#55aaca';
    const {panel,disc}=busStopCase(f,.779,2.39,.392,.443,base,edge);
    panel(0,1.93,.124,.681,.718,base,'metal');
    f.sign(0,2.16,.151,.57,.105,'校园公交',pale,null,0,'sans');
    f.sign(0,2.009,.151,.53,.065,'CAMPUS BUS',pale,null,0,'sans');
    f.sign(0,1.743,.15,.572,.113,'招手即停',pale,null,0,'sans');
    f.sign(0,1.405,.15,.585,.094,'大连理工大学',blue,null,0,'kai');
    panel(-.207,.951,.121,.013,.67,edge);
    for(let i=0;i<5;i++){
      const y=1.281-.164*i;
      disc(-.207,y,.125,.031,base);
      disc(-.207,y,.13,.017,i===2?orange:pale);
      panel(.043,y,.121,.326,.031,i===2?orange:steel);
    }
    f.block(0,0,.82,.338);
  }
  function post(b,x,z,cycle=true,boarding=false){
    if(boarding){busStop(b,x,z);return}
    const bg=cycle?'#1b7892':'#216b9c',y=1.684;
    b.cyl(x,y*.51,z,.033,.044,y+.038,steel,7,'metal');
    b.cyl(x,.111,z,.078,.104,.222,'#626f6d',8,'metal');
    b.box(x,y,z,.53,.612,.052,pale,0,'metal');
    b.box(x,y,z+.029,.506,.571,.019,bg,0,'flat');
    b.sign(x,y+.074,z+.052,.228,.289,'P',pale,null,0,'sans');
    b.sign(x,y-.154,z+.052,.433,.095,cycle?'非机动车':'停车位',pale,null,0,'sans');
    b.block(x,z,.181,.181);
  }
  function cycleWheel(b,z,col){
    const center=.32,R=.319,r=.28,w=.024;
    const pt=(x,rad,a)=>[x,center+rad*cos(a),z+rad*sin(a)];
    for(let i=0;i<19;i++){
      const a=i*TAU/19,c=(i+1)*TAU/19;
      b.face([pt(w,R,a),pt(-w,R,a),pt(-w,R,c),pt(w,R,c)],tyre,'flat');
      for(const s of [-1,1]){
        b.face([pt(s*w,r,a),pt(s*w,R,a),pt(s*w,R,c),pt(s*w,r,c)],tyre,'flat');
      }
      if(i<4||i>15){
        line(b,pt(0,R+.024,a),pt(0,R+.024,c),.017,col);
      }
    }
    line(b,[-.056,center,z],[.056,center,z],.041,steel);
    const spin=rand()*.56;
    for(let i=0;i<6;i++){
      const a=i*PI/6+spin;
      line(b,pt(.004,r+.011,a),pt(-.004,r+.011,a+PI),.0048,chrome,4);
    }
    const reflector=pt(0,.238,spin+.77);
    b.oval(...reflector,.019,.038,.021,orange,'metal');
  }
  function bicycle(b,color,variant,dock=''){
    parkCycle(b,false,!!dock,dock);
    const bikeTube=(y,z,Y,Z,r=.021,col=color,x=0,X=x)=>line(b,[x,y,z],[X,Y,Z],r,col);
    cycleWheel(b,-.517,color);cycleWheel(b,.517,color);
    bikeTube(.32,-.517,.318,-.016,.023);
    bikeTube(.32,-.517,.642,-.142,.016);
    bikeTube(.318,-.016,.731,-.185,.032);
    bikeTube(.683,-.165,.874,-.225,.024,steel);
    bikeTube(.318,-.016,.619,.342,.035);
    bikeTube(.444,-.071,.636,.342,.023);
    bikeTube(.561,.384,.873,.294,.027);
    bikeTube(.821,.317,1.012,.281,.021,steel);
    bikeTube(1.014,.281,1.021,.334,.023);
    line(b,[-.285,1.023,.332],[.285,1.023,.332],.016,dark);
    for(const s of [-1,1]){
      bikeTube(.619,.348,.32,.517,.018,color,0,s*.054);
      line(b,[s*.177,1.023,.332],[s*.309,1.025,.31],.025,ink);
      line(b,[s*.17,1.026,.313],[s*.207,.965,.278],.008,chrome);
    }
    b.oval(0,.873,-.219,.086,.034,.113,ink);
    b.oval(0,.864,-.139,.055,.024,.098,ink);
    b.box(0,.777,-.217,.049,.032,.053,'#ed6250',0,'metal');
    b.box(0,.682,-.541,.098,.097,.19,dark,0,'metal');
    b.box(0,.737,-.531,.07,.013,.08,pale);
    b.box(0,.744,-.535,.049,.004,.048,'#425050');
    bikeTube(.32,-.015,.32,-.015,.096,dark,.044,.063);
    bikeTube(.391,-.016,.366,-.517,.011,steel,.061);
    bikeTube(.243,-.016,.288,-.517,.011,steel,.061);
    const phase=rand()*TAU;
    for(const s of [-1,1]){
      const y=.32+s*.132*cos(phase),z=-.016+s*.132*sin(phase);
      bikeTube(.32,-.016,y,z,.013,steel,s*.066);
      b.box(.107*s,y,z,.086,.022,.079,ink,0,'metal');
    }
    line(b,[-.035,.286,-.238],[-.159,.014,-.277],.011,ink);
    if(variant!==2){
      const cant=variant===0?ink:color;
      b.box(0,.731,.504,.272,.022,.214,cant,0,'metal');
      for(const s of [-1,1]){
        b.box(s*.151,.89,.497,.017,.02,.24,cant,0,'metal');
        b.box(0,.891,.497+s*.123,.316,.02,.017,cant,0,'metal');
        line(b,[s*.136,.73,.403],[s*.154,.889,.378],.011,cant);
        line(b,[s*.136,.73,.606],[s*.154,.889,.618],.011,cant);
        line(b,[s*.13,.75,.501],[s*.151,.88,.501],.009,cant);
        line(b,[s*.09,.75,.603],[s*.104,.88,.618],.008,cant);
      }
      b.box(0,.8,.611,.157,.072,.018,color,0,'metal');
      b.box(0,.803,.624,.098,.027,.009,pale);
    }else{
      b.box(0,.719,-.567,.189,.027,.292,chrome,0,'metal');
      for(const s of [-1,1])bikeTube(.32,-.517,.708,-.666,.012,steel,.065*s,.078*s);
    }
    cycleRecord=null;
  }
  // Low step-through "小蓝" shared e-bikes. The footboard, solid
  // battery case and little helmet tub differ from the pedal cycle above.
  function ebike(frame,helmet=false,dock=''){
    // A shared row can cross a grade. The two tyres support the frame at
    // their own contact heights, including the sloping north campus aprons.
    const back=frame.floor(0,-.519),front=frame.floor(0,.519);
    const b=frame.frame(0,0,0,(back+front)*.5);
    parkCycle(b,true,true,dock);
    const color='#119be3',trim='#e8f6fb';
    const tube=(y,z,Y,Z,r,col,x=0,X=x)=>line(b,[x,y,z],[X,Y,Z],r,col);
    for(let side of [-1,1]){
      const z=.519*side,y=.213+(front-back)*.5*side;
      const hub=(r,w,c)=>line(b,[-w,y,z],[w,y,z],r,c,12);
      hub(.212,.046,tyre);
      hub(.165,.048,trim);hub(.153,.05,color);hub(.072,.06,dark);
      const p=(x,a)=>[x,y+.234*cos(a),z+.234*sin(a)];
      for(let j=-3;j<=4;j++){
        const u=(j-side*.69)*.288;
        b.face([p(-.071,u),p(.071,u),p(.071,u+.29),p(-.071,u+.29)],color,'metal');
      }
      for(const s of [-1,1]){
        tube(y,z,.406,z-.111*side,.021,ink,s*.065);
        b.box(.062*s,y,z,.017,.087,.025,steel,0,'metal');
        b.box(.052*s,y+.103,z+.048,.009,.017,.054,orange,0,'metal');
      }
    }
    b.box(0,.192,.018,.221,.128,.546,ink,0,'metal');
    b.box(0,.269,.018,.244,.034,.594,dark,0,'metal');
    for(let i=0;i<6;i++)b.box(0,.29,-.104+i*.055,.203,.009,.011,'#435055');
    tube(.19,-.209,.213+(back-front)*.5,-.519,.026,ink,.082);
    tube(.204,-.198,.42,-.352,.142,ink);
    b.box(0,.538,-.332,.245,.294,.308,color,0,'metal');
    b.oval(0,.7,-.326,.151,.072,.223,tyre,'flat',9);
    b.box(0,.702,-.321,.244,.071,.314,tyre);
    for(const s of [-1,1]){
      tube(.256,-.231,.51,-.524,.018,trim,s*.129);
      tube(.59,-.48,.622,-.588,.015,dark,s*.095);
      // The bolt and side flash belong to the loan's own vertex ranges.
      // A permanent billboard would stay behind when the bike leaves.
      b.box(.124*s,.613,-.329,.007,.029,.227,trim,0,'metal');
      const flash=pts=>b.face(pts.map(([y,z])=>[s*.127,y,z]),trim,'flat');
      flash([[.576,-.319],[.497,-.39],[.497,-.326]]);
      flash([[.513,-.345],[.513,-.28],[.431,-.354]]);
    }
    tube(.62,-.588,.62,-.588,.016,ink,-.1,.1);
    b.box(0,.508,-.527,.155,.048,.056,'#c73c31',0,'metal');
    b.box(0,.449,-.564,.132,.07,.011,'#2a968e');
    b.box(0,.451,-.572,.102,.012,.008,pale);
    tube(.218,.221,.492,.413,.061,ink);
    tube(.431,.428,.947,.303,.051,color);
    tube(.915,.313,1.032,.273,.034,dark);
    b.box(0,1.041,.274,.127,.062,.107,ink);
    b.box(0,1.076,.262,.069,.013,.055,trim);
    b.box(0,1.083,.26,.042,.007,.036,dark);
    for(let j=-1;j<=1;j++)b.box(.012*j,1.087,.26,.007,.003,.019,'#75e1be');
    for(const s of [-1,1]){
      line(b,[0,1.018,.28],[s*.232,1.035,.23],.017,ink);
      line(b,[s*.187,1.037,.238],[s*.316,1.043,.199],.025,dark);
      line(b,[s*.217,1.035,.236],[s*.307,1.013,.273],.011,steel);
    }
    b.box(0,.655,.537,.314,.063,.225,ink,0,'metal');
    const tub=ink;
    for(const j of [-1,1]){
      b.box(j*.158,.723,.534,.016,.115,.261,tub,0,'metal');
      b.box(0,.723,.534+j*.131,.321,.115,.015,tub,0,'metal');
      b.box(j*.158,.845,.534,.022,.023,.262,ink,0,'metal');
      b.box(0,.845,.534+j*.131,.338,.023,.022,ink,0,'metal');
      for(const k of [-1,0,1]){
        b.box(j*.158,.807,.534+k*.124,.014,.072,.016,tub,0,'metal');
        b.box(.081*k,.807,.534+j*.131,.014,.072,.016,tub,0,'metal');
      }
    }
    b.box(0,.731,.676,.224,.068,.011,color,0,'metal');
    b.box(0,.731,.683,.098,.016,.005,trim);
    if(helmet){
      b.oval(0,.807,.536,.149,.128,.126,pale);
      b.box(-.06,.923,.542,.023,.015,.088,ink);
      b.box(.06,.923,.542,.023,.015,.088,ink);
      b.box(0,.928,.542,.046,.015,.094,color);
    }
    b.oval(0,.605,.643,.093,.052,.039,dark);
    b.oval(0,.605,.666,.073,.035,.03,pale);
    tube(.227,-.205,b.floor(.193,-.317)+.009,-.317,.012,ink,.094,.193);
    cycleRecord=null;
  }
  function sharedPort({x,z,a=0,w,d,tag,y}){
    const f=B.frame(x,z,a),n=Math.floor(w/.866);
    let count=0;
    for(let i=0;i<n;i++){
      if(n>=6&&(i===n-2||i%9===7))continue;
      const u=(i-(n-1)*.5)*.866,v=.07*sin(i*7);
      if(!f.free(u,v,.31))continue;
      const h=y??max(f.floor(u,v-.52),f.floor(u,v+.52));
      const bay=f.frame(u,v,.041*sin(i*31),h+.005);
      ebike(bay,i%3!==1);bay.block(0,0,.63,1.48);count++;
    }
    if(count){
      stats.sites.push({x,z,yaw:a,w,d,tag,kind:'electric',count});
      stats.bicycles+=count;stats.racks++;
    }
  }
  function station(label,x,z,n,limit=65){
    let bay,w;
    for(;n>=3;n--){
      w=n*.806+1.08;bay=locate(label,x,z,'bike',w,2.54,limit);
      if(bay)break;
    }
    if(!bay)return;
    stats.racks++;
    const start=-w*.5+.472;
    bay.box(-.299,.014,.931,w-.9,.018,.051,'#f2e5a8');
    bay.box(-.317,.049,-.697,w-.94,.083,.099,steel,0,'metal');
    for(let i=0;i<n;i++){
      const u=start+.804*i;
      for(let a of [-.17,.17]){
        line(bay,[u+a,.074,-.72],[u+a,.589,-.676],.022,chrome);
        line(bay,[u+a,.582,-.676],[u+a*.73,.659,-.664],.021,chrome);
      }
      line(bay,[u-.125,.659,-.663],[u+.125,.659,-.663],.021,chrome);
      if(n>=5&&i===n-2)continue;
      const color=select(['#27a6c6','#2b8cd2','#26b6d0','#22b894','#38ba9f','#2a97cc','#28a689']);
      const local=bay.frame(u+(rand()-.5)*.056,.132+rand()*.063,PI+(rand()-.5)*.129,.002);
      if(i%5<2&&n>=4)ebike(local,i%2===0);
      else bicycle(local,i%3===2?'#2a80d3':color,(stats.bicycles+i)%3);
      stats.bicycles++;
    }
    post(bay,w*.5-.36,-.423);
    bay.block(-.31,.099,w-.99,1.951);
  }

  // HD10. Small return areas on inspected verges. +Z faces the way out.
  // Keep the positions deterministic across terrain texture resolutions.
  // If a future building or footpath occupies the verge, omit the row.
  function bikeApron(bay,w,count,reach){
    const start=1.06,length=reach-start,n=ceil(length/.38),step=length/n;
    const point=(u,v)=>{
      const ground=bay.g(u,v)+.014;
      return [u,ground*min(1,(v-start)/.91),v];
    };
    // Follow the cross slope in narrow strips. Only the short rise up to
    // the pad needs extra walkable surfaces. The rest follows the terrain.
    for(let j=0;j<n;j++){
      const v=start+step*j;
      for(let i=0;i<count;i++){
        const u=(i-count*.5)*.92;
        const p=point(u,v),q=point(u,v+step),r=point(u+.92,v+step),s=point(u+.92,v);
        bay.face([p,q,r,s],j%2?'#a4aba7':'#a9afab','stone');
        if(v<start+.91)bay.step(u+.46,v+step*.5,.92,step,(p[1]+q[1]+r[1]+s[1])*.25);
        if(!i||i===count-1){
          const [a,b]=i?[s,r]:[q,p];
          bay.face([a,b,[b[0],bay.g(b[0],b[2])-.032,b[2]],[a[0],bay.g(a[0],a[2])-.032,a[2]]],'#8c9691');
        }
      }
    }
    bay.clear(0,start+length*.5,w,length);
  }
  function blueRow(tag,x,z,yaw,count){
    const pitch=.92,w=count*pitch+.22,d=2.12,f=B.frame(x,z,yaw);
    if(portals.some(([a,b])=>sq(x,z,a,b)<(5+w*.5)**2))return;
    let reach=2;
    for(;reach<6.7;reach+=.1){
      const [a,b]=f.pt(0,reach);
      if(roadHash.at(a,b).some(({rd,a:p,b:q})=>segD2(a,b,p,q)<(rd.w*.5+
        (/^(footway|pedestrian|path)$/.test(rd.k)?0:1.43))**2))break;
    }
    if(reach>=6.7)return;
    let low=Infinity,high=-Infinity;
    for(let i=-count;i<=count;i++){
      const u=i*pitch*.5+Math.sign(i)*.11;
      for(const v of [-1.06,-.53,0,.53,1.06]){
        const [a,b]=f.pt(u,v);
        if(!isGrass(a,b)||isRoad(a,b,1.4)||!passable(a,b,.55)||
          overlaps(reserved,a,b,.46)||overlaps(walkable,a,b,.28)||overlaps(waters,a,b,1.22)||
          planting.at(a,b).some(p=>sq(a,b,p.x,p.z)<(p.h*.116+.394)**2))return;
        const h=terrain(a,b);
        low=min(low,h);high=max(high,h);
        if(high-low>.166)return;
      }
      let h=f.floor(u,1.06);
      for(let v=1.25;v<max(3,reach);v+=.33){
        const next=f.floor(u,v);
        if(!f.free(u,v,.38)||abs(h-next)>.13)return;
        h=next;
      }
    }
    const bay=f.frame(0,0,0,high+.021),thickness=high-low+.099;
    bay.clear(0,.33,w+.49,d+1.12);
    bay.step(0,0,w,d,0);
    bay.box(0,-thickness*.5,0,w,thickness,d,'#899594',0,'stone');
    bikeApron(bay,w,count,reach);
    bay.box(0,.004,-.927,w-.17,.007,.107,'#357d99',0,'flat');
    bay.box(0,.004,.923,w-.17,.007,.049,pale,0,'flat');
    for(let i=0;i<=count;i++){
      const u=(i-count*.5)*pitch;
      bay.box(u,.004,0,.035,.006,1.805,pale,0,'flat');
      if(i===count)break;
      const angle=.021*sin(i*17+x);
      const bike=bay.frame(u+pitch*.5,.033+.042*sin(i*13+z),angle);
      // Black baskets and large spoked wheels distinguish the pedal fleet.
      const electric=i%2===1;
      if(electric)ebike(bike,i%3!==1,tag);
      else bicycle(bike,'#1684c5',0,tag);
      bike.block(0,0,.642,electric?1.487:1.68);
    }
    // A single fixed placard on the back edge, outside the riding aisle.
    const p=bay.frame(-w*.5+.47,-.94);
    p.box(0,.747,0,.054,1.494,.054,steel,0,'metal');
    p.block(0,0,.096,.096);
    p.box(0,1.569,0,.563,.327,.051,pale,0,'metal');
    p.box(0,1.569,.028,.534,.298,.012,'#136f9d',0,'flat');
    p.sign(-.152,1.568,.037,.128,.194,'P',pale);
    p.sign(.081,1.568,.037,.262,.136,'小蓝',pale);
    stats.sites.push({tag,kind:'blue',x,z,yaw,w,d,count});
    stats.racks++;stats.bicycles+=count;
  }

  function wheelArch(b,s,x,z,r,trim){
    // A slim painted return and a dark wheel well around the spinning rim.
    const point=(i,radius,offset)=>{
      const a=-.083+3.308*i/12;
      return [s*(x+offset),radius*sin(a)+r-.049,z+radius*cos(a)];
    };
    b.arch=true;
    for(let i=0;i<12;i++){
      // Return behind the tyre shoulder so the paint cannot show
      // through the opening when the wheel is seen obliquely.
      b.face([point(i,r,0),point(i+1,r,0),point(i+1,r-.113,-.021),point(i,r-.113,-.021)],tyre,'metal');
      b.face([point(i,r+.013,-.014),point(i+1,r+.013,-.014),point(i+1,r,0),point(i,r,0)],trim,'metal');
    }
    b.arch=false;
  }
  // Transverse sections preserve the taper of the bonnets and the sloped
  // windscreens. The glass uses the same moving sky reflection as the campus.
  function familyCar(b,color,suv=false){
    const high=suv?.177:0,hood=suv?.065:0;
    const profiles=[[-2.222,.705,.724],[-2.108,.829,.801],[-1.647,.896,.858],[-1.172,.91,.877],
      [.965,.911,.854],[1.519,.896,.832],[2.052,.826,.747],[2.204,.695,.675]];
    const rings=profiles.map(([z,w,top])=>{
      top+=hood;
      return [[-w*.89,.21,z],[-w,.306,z],[-w,.6,z],[-w*.953,top-.039,z],
        [-w*.816,top,z],[w*.816,top,z],[w*.953,top-.039,z],[w,.6,z],[w,.306,z],[w*.89,.21,z]];
    });
    for(let i=1;i<rings.length;i++)for(let j=0;j<10;j++){
      const q=(j+1)%10;
      b.face([rings[i-1][j],rings[i][j],rings[i][q],rings[i-1][q]],j===9?ink:color,'metal');
    }
    for(const idx of [0,rings.length-1]){
      const ring=rings[idx];for(let k=0;k<4;k++)b.face([ring[k],ring[k+1],ring[8-k],ring[9-k]],color,'metal');
    }
    const roofY=1.451+high,back=suv?-1.531:-.973,front=.459;
    const rearFoot=suv?-1.908:-1.743;
    const left=[[-.78,.801+hood,rearFoot],[-.655,roofY,back],[-.64,roofY,front],[-.773,.804+hood,1.147]];
    const right=left.map(([x,y,z])=>[-x,y,z]);
    // A shallow bow carries the sky reflection round each windscreen.
    // Leave the two pillars and the edge of the roof in place.
    const bow=(x,w)=>1-(x/w)**2;
    function windscreen(foot,top,depth){
      const [x,y,z]=left[foot],[u,v,w]=left[top];
      const strip=t=>[[x*t,y,z+depth*(1-t*t)],[u*t,v,w+.008*Math.sign(depth)*(1-t*t)]];
      let last=strip(1);
      for(const t of [.5,0,-.5,-1]){
        const next=strip(t);
        b.face(depth>0?[last[0],last[1],next[1],next[0]]:[last[0],next[0],next[1],last[1]],glass,'glass');
        last=next;
      }
    }
    windscreen(0,1,-.038);
    windscreen(3,2,.052);
    b.face([left[1],right[1],right[2],left[2]],color,'metal');
    b.box(0,roofY-.008,(front+back)*.5,1.307,.064,front-back+.022,color,0,'metal');
    b.box(0,roofY+.029,(front+back)*.5,.902,.016,(front-back)*.593,'#495f6b',0,'glass');
    for(const s of [-1,1]){
      const edge=s>0?right:left;
      b.face([edge[0],edge[1],edge[2],edge[3]],glass,'glass');
      for(let i=0;i<3;i++)line(b,edge[i],edge[i+1],i===1?.027:.038,color,6);
      line(b,edge[0],edge[3],.022,chrome);
      line(b,[s*.788,.822+hood,-.257],[s*.647,roofY,-.286],.04,ink);
      if(suv){
        line(b,[s*.785,.827+hood,-1.22],[s*.664,roofY,-1.201],.033,color);
        line(b,[s*.533,roofY+.062,back+.141],[s*.533,roofY+.062,front-.169],.021,chrome);
      }
      for(const z of [-1.385,1.368]){
        b.wheel(s*.847,z,.326+high*.14);
        wheelArch(b,s,.922,z,.376+high*.14,suv?tyre:color);
      }
      for(const z of [-.962,-.161]){
        b.box(.895*s,.72+hood,z,.052,.037,.152,chrome,0,'metal');
      }
      b.box(s*.913,.497,-.265,.017,.389,.01,'#3b464a',0,'metal');
      b.box(s*.919,.299,0,.037,.073,1.968,dark,0,'metal');
      line(b,[s*.758,.872+hood,.794],[s*.934,.954+hood,.787],.031,ink);
      b.oval(s*.954,.963+hood,.775,.11,.075,.112,color,'metal');
      line(b,[s*.921,.955+hood,.861],[s*1.01,.957+hood,.853],.008,chrome);
      const wiper=(x,t)=>[s*x,.804+hood+t*(roofY-.804-hood),
        1.155+t*(front-1.147)+(.052-.044*t)*bow(x,.773-.133*t)];
      line(b,wiper(.109,.089),wiper(.541,.054),.009,dark);
      line(b,wiper(.223,.029),wiper(.354,.066),.009,ink);
      b.box(s*.959,.961+hood,.674,.137,.077,.016,ink,0,'glass');
      // Swept lamp housings, projecting lenses and wrap-around daylight strips.
      const lamp=(x,y,z)=>[s*x,y+hood,z];
      b.face([lamp(.329,.661,2.218),lamp(.695,.682,2.219),lamp(.68,.531,2.218),lamp(.404,.54,2.218)],dark,'metal');
      b.face([lamp(.695,.682,2.219),lamp(.791,.679,2.111),lamp(.766,.546,2.127),lamp(.68,.531,2.218)],ink,'metal');
      for(const x of [.465,.593]){
        b.oval(s*x,.601+hood,2.224,.055,.049,.016,chrome,'metal');
        b.oval(s*x,.6+hood,2.236,.038,.033,.011,'#fcf6d9');
      }
      line(b,lamp(.359,.653,2.229),lamp(.692,.669,2.229),.011,'#fcf6d9');
      line(b,lamp(.692,.669,2.229),lamp(.785,.671,2.127),.011,'#fcf6d9');
      line(b,lamp(.712,.628,2.211),lamp(.756,.633,2.156),.013,orange);
      b.box(s*.541,.336,2.205,.247,.092,.029,ink,0,'metal');
      b.box(s*.564,.338,2.223,.146,.024,.013,chrome,0,'metal');
      line(b,[s*.389,.72+hood,2.105],[s*.607,.838+hood,1.394],.007,color);
      b.box(s*.533,.61,-2.218,.337,.103,.048,'#b4363e',0,'metal');
      b.box(s*.466,.603,-2.243,.146,.026,.011,'#fcb874',0,'metal');
    }
    b.box(0,.425,2.207,.793,.227,.038,ink,0,'metal');
    b.box(0,.27,2.201,1.304,.061,.047,dark,0,'metal');
    b.box(0,.291,2.228,.958,.014,.016,steel,0,'metal');
    for(let i=0;i<3;i++)b.box(0,.384+i*.064,2.231,.733,.014,.016,steel,0,'metal');
    b.box(0,.439,2.24,.385,.117,.014,suv?'#67a686':'#347697',0,'metal');
    b.box(0,.444,-2.226,.385,.117,.019,suv?'#67a686':'#347697',0,'metal');
    for(const s of [-1,1]){
      line(b,[.33*s,.648+hood,2.218],[.094*s,.633+hood,2.218],.012,chrome);
      line(b,[.091*s,.623,-2.23],[.373*s,.63,-2.23],.013,chrome);
    }
    b.box(0,.286,-2.209,1.29,.082,.05,ink,0,'metal');
    b.oval(0,.619+hood,2.214,.073,.051,.014,chrome,'metal');
  }
  function shuttle(b){
    const ivory='#e4dfc7',trim='#c4c4b6',tint='#233646',seal='#17252c';
    // Rounded transverse sections of the roof, side glass and lower panels.
    const hull=(profiles,color,material)=>{
      const ring=([h,w,d,r])=>[[-w,h,-d+r],[-w+r,h,-d],[w-r,h,-d],[w,h,-d+r],
        [w,h,d-r],[w-r,h,d],[-w+r,h,d],[-w,h,d-r]];
      let last=ring(profiles[0]);
      for(const p of profiles.slice(1)){
        const a=ring(p);
        for(let j=0;j<8;j++)b.face([last[j],a[j],a[(j+1)%8],last[(j+1)%8]],color,material);
        last=a;
      }
    };
    hull([[.198,.852,2.645,.101],[.297,.939,2.724,.091],[.604,.96,2.763,.108],
      [1.117,.96,2.763,.108],[1.164,.951,2.751,.105]],ivory,'metal');
    b.box(0,.205,0,1.688,.029,5.273,ink,0,'metal');
    hull([[1.154,.952,2.755,.098],[1.355,.943,2.742,.092],
      [2.234,.932,2.594,.109],[2.35,.92,2.564,.115]],tint,'glass');
    hull([[2.343,.926,2.568,.117],[2.452,.908,2.527,.148],[2.509,.782,2.41,.178]],ivory,'metal');
    b.box(0,2.501,0,1.54,.023,4.728,ivory,0,'metal');
    b.box(0,2.535,-.345,1.318,.092,2.853,trim,0,'metal');
    b.box(0,2.613,-.653,1.104,.123,1.416,ivory,0,'metal');
    for(let j=0;j<6;j++)b.box(0,2.673,-.305-.137*j,.733,.013,.042,steel);
    for(const s of [-1,1]){
      for(const z of [-1.723,1.667]){
        b.wheel(s*.883,z,.353);
        wheelArch(b,s,.986,z,.405,trim);
      }
      for(const [start,end] of [[-2.625,-2.14],[-1.306,1.25],[2.084,2.428]])
        b.box(.959*s,.395,(start+end)/2,.024,.048,end-start,trim,0,'metal');
      b.box(.961*s,.782,-.074,.019,.029,5.112,trim,0,'metal');
      b.box(.957*s,1.149,-.03,.021,.054,5.198,seal,0,'metal');
      b.box(.936*s,2.328,-.009,.027,.044,4.969,seal,0,'metal');
      for(const z of [-2.47,-1.53,-.52,.515,1.479,2.425]){
        line(b,[s*.945,1.158,z],[s*.927,2.348,z],.024,seal);
        if(z<.55){
          b.box(s*.944,1.978,z+.479,.011,.022,.944,seal,0,'metal');
          b.box(s*.947,2.148,z+.479,.011,.342,.022,seal,0,'metal');
          b.box(s*.958,2.134,z+.51,.023,.064,.028,ink,0,'metal');
          b.box(s*.963,.626,z+.478,.017,.283,.016,steel,0,'metal');
        }
      }
      line(b,[s*.93,1.152,2.657],[s*.91,2.367,2.462],.043,ivory);
      line(b,[s*.929,1.427,2.571],[s*1.135,1.531,2.763],.018,ink);
      line(b,[s*1.135,1.531,2.763],[s*1.138,1.692,2.746],.023,ink);
      b.oval(1.135*s,1.638,2.746,.071,.146,.047,ink);
      b.box(s*.679,.65,2.747,.379,.239,.053,steel,0,'metal');
      for(let j of [-1,1]){
        b.oval(s*(.668+j*.09),.657,2.779,.085,.095,.019,chrome);
        b.oval(s*(.668+j*.09),.657,2.791,.063,.073,.017,'#fcf6d9');
      }
      b.box(s*.644,.364,2.736,.282,.075,.054,ink,0,'metal');
      b.oval(s*.703,.366,2.765,.044,.033,.009,'#fcf6d9');
      b.box(s*.782,.742,-2.753,.137,.363,.043,'#b4363e',0,'metal');
      b.box(s*.782,.734,-2.779,.136,.056,.012,pale,0,'metal');
      b.box(s*.963,.701,-2.326,.017,.042,.074,orange);
      line(b,[s*.206,1.232,2.771],[s*.572,1.302,2.772],.014,seal);
      line(b,[s*.32,1.353,2.757],[s*.761,1.258,2.768],.012,seal);
    }
    b.box(-.958,1.303,.999,.037,1.95,.835,seal,0,'metal');
    for(let j=0;j<2;j++)b.box(-.983,1.481,.8+j*.391,.026,1.411,.344,tint,0,'glass');
    b.box(0,1.115,-2.77,1.757,.037,.042,steel,0,'metal');
    b.box(0,.592,-2.786,.346,.123,.029,'#79b477',0,'metal');
    b.box(0,.61,2.766,.987,.214,.032,ink,0,'metal');
    for(let j=0;j<4;j++)b.box(0,.528+.056*j,2.789,.943,.014,.012,chrome,0,'metal');
    b.oval(0,.609,2.811,.079,.056,.015,chrome);
    b.box(0,.363,2.747,.433,.158,.05,ink,0,'metal');
    b.box(0,.361,2.779,.352,.129,.021,'#68b672');
    b.box(-.132,.361,2.792,.092,.133,.019,'#e1b140');
    b.box(0,2.206,2.636,1.076,.177,.074,seal,0,'metal');
    b.sign(0,2.211,2.677,.728,.119,'校园公交','#ff4936',null,0,'sans');
  }
  const palette=['#b8c5cc','#e1e4e3','#466a85','#e8e5d9','#455865','#e1e6e4','#557c79','#a7534a','#546778'];
  // Keep the same wheel contact points in every detail level. Flat built
  // parking platforms already supply their surface height. Elsewhere a
  // least-squares plane through the four tyres matches the longitudinal and
  // cross-slope without twisting a rigid car or tilting the lamp posts.
  const parkedRows=new Map();
  function parkBody(f,color,kind,level=false,stretch=1){
    const bus=kind===2;
    if(typeof markAmbient==='function'&&typeof aoG!=='undefined'&&aoG){
      for(const z of bus?[-1.62,0,1.62]:[-1.28,0,1.28])markAmbient(...f.pt(0,z*stretch),bus?1.89:1.667,.61);
    }
    let sx=0,sz=0,base=0;
    if(!level){
      const axle=bus?.883:.847,span=(bus?1.695:1.3765)*stretch,center=bus?-.028:-.0085*stretch;
      for(const i of [-1,1])for(const j of [-1,1]){
        const h=f.floor(i*axle,center+j*span)*.25;
        sx+=i*h/axle;sz+=j*h/span;base+=h;
      }
      base-=sz*center;
      if(abs(sx)+abs(sz)>.19||abs(base)>.151)base=sx=sz=0;
    }
    const key=kind+':'+Math.floor(f.x/34)+':'+Math.floor(f.z/34);
    let row=parkedRows.get(key);
    if(!row)parkedRows.set(key,row={kind,bays:[]});
    row.bays.push({x:f.x,y:f.y+base,z:f.z,yaw:f.a,pitch:-Math.atan(sz),roll:Math.atan(sx),stretch,color});
  }
  function parking(label,x,z,desired=2,limit=76,bus=false){
    let bay,w,d;
    for(;desired>=1;desired--){
      w=bus?7.02:desired>1?desired*2.637+.97:5.875;
      d=bus?3.334:desired>1?5.322:2.872;
      bay=locate(label,x,z,bus?'shuttle':'car',w,d,limit);if(bay)break;
    }
    if(!bay)return;
    const parallel=bus||desired===1;
    post(bay,w*.5-.304,-d*.5+.37,false,bus);
    for(let k=0;k<=desired;k++){
      const xx=parallel?(k?1:-1)*(w*.5-.583)-.172:-w*.5+.287+k*2.637;
      bay.box(xx,.012,0,.076,.011,d-.462,stripe,0,'flat');
    }
    for(let j=0;j<desired;j++){
      const x=parallel?-.206:-w*.5+.287+(j+.5)*2.637;
      const yaw=parallel?-PI/2:rand()<.69?0:PI;
      const b=bay.frame(x,.05,yaw);
      if(bus){parkBody(b,null,2,true);b.block(0,0,1.984,5.546);stats.shuttles++}
      else{
        parkBody(b,select(palette),rand()>.62?1:0,true);
        b.block(0,0,1.902,4.491);
        stats.cars++;
        if(!parallel)for(let q of [-.731,.731]){
          bay.box(x+q,.06,-1.707,.52,.121,.141,ink,0,'metal');
          bay.box(x+q,.124,-1.707,.213,.008,.141,orange,0,'flat');
        }
      }
    }
  }
  // Main classroom, library, dormitory and dining clusters. Fail closed when
  // another artist has occupied a location instead of hiding their sculpture.
  const old=forcedLOD;
  try{
    forcedLOD=1;
    parking('一舍东侧',-524.1,-224.3,3,15);
    parking('六舍北侧',-420.2,-135.1,2,23);
    parking('三舍院旁',-461.5,-193.4,2,32);
    for(const {frame,color,suv,stretch} of B.courtCars||[]){
      parkBody(frame,color,suv?1:0,false,stretch);stats.cars++
    }
    forcedLOD=2;
    let step=0;
    yield .05;
    for(const port of B.bikePorts||[]){
      sharedPort(port);
      yield .05+.21*(++step)/B.bikePorts.length
    }
    step=0;
    for(const {frame,color,electric} of B.libraryBikes||[]){
      yield .26+.07*(++step)/B.libraryBikes.length;
      if(electric)ebike(frame,stats.bicycles%3!==0);
      else bicycle(frame,color||blue,stats.bicycles%3);
      stats.bicycles++;
    }
    step=0;
    for(const item of [
      ['一馆',-67,-62,7,54],['二馆',-151,-145,5,55],['工程力学楼',-83,-217,6,46],
      ['综合一',-116,-326,7,57],['伯川',42,249,6,70],['令希',-918,-399,6,82],
      ['综合二',-828,-306,6,56],['五史堂',-481,-295,7,76],['中心食堂',-461,12,7,55],
      ['西山七舍',-411,-51,5,28],['西山一舍',-525,-200,6,50],['西山八舍',-347,-55,5,46],['西山九舍',-330,56,6,47],
      ['研教楼',278,-685,6,63],['北山一舍',210,-915,5,74],['北山步道',73,-923,5,48],['海山楼',182,-675,5,65]
    ]){station(...item);yield min(.54,.33+.012*(++step))}
    // Dock real cycles underneath the dormitory artists' open-sided shelters.
    step=0;
    for(const {number,frame:f} of B.residenceBikePorts||[]){
      yield .54+.1*(++step)/B.residenceBikePorts.length;
      let occupied=0;
      for(const k of [-3,-1,1,3]){
        if(k===1&&number%2)continue;
        const u=k*.644,v=.078;
        const heights=[f.g(u,v-.528),f.g(u,v+.528),f.g(u,v)];
        const low=min(...heights),high=max(...heights);
        if(high-low>.195)continue;
        const y=high+.024,thick=y-low+.106;
        f.box(u,y-thick*.5,v,.677,thick,1.86,'#9a9f9b');
        f.step(u,v,.681,1.863,y);
        bicycle(f.frame(u,v,PI+.036*k,y),select(['#217eaf','#279f8e','#338b97','#a75b46','#4e5d64']),Math.abs(k+number)%3);
        f.block(u,v,.656,1.79);
        occupied++;stats.bicycles++;
      }
      if(occupied){
        stats.racks++;
        stats.sites.push({tag:'西山'+number+'舍车棚',kind:'shelter',x:f.x,z:f.z,yaw:f.a,w:6.354,d:2.572,count:occupied});
      }
    }
    forcedLOD=1;
    if(typeof campusCatShelters==='function')B.catShelters=campusCatShelters(B);
    step=0;
    for(const {x,z,a=0,tag,y,shuttle:bus} of B.carPorts||[]){
      yield .64+.16*(++step)/B.carPorts.length;
      const f=B.frame(x,z,a,y??B.floor(x,z));
      if(bus){
        if(![-1.815,-.91,0,.91,1.815].every(v=>f.free(0,v,.992)))continue;
        parkBody(f,null,2,y!==undefined);
        f.block(0,0,1.984,5.595);stats.shuttles++;
        stats.sites.push({tag,kind:'shuttle',x,z,yaw:a,w:1.984,d:5.595});
        continue;
      }
      if(!f.free(0,0,.94)||!f.free(0,1.5,.79)||!f.free(0,-1.5,.79))continue;
      parkBody(f,select(palette),rand()>.58?1:0,y!==undefined);
      f.block(0,0,1.902,4.491);stats.cars++;
      stats.sites.push({tag,kind:'marked',x,z,yaw:a,w:1.9,d:4.491});
    }
    step=0;yield .8;
    parking('北门附近',244,-775,1,79,true);
    parking('西山北侧',-547,-411,1,82,true);
    for(const item of [
      ['图书馆西侧',-38,252,2,52],['研究生教育大楼',359,-699,2,74],['学生文化中心',261,-317,2,69],
      ['校史馆',240,-53,2,54],['第二教学馆西',-209,-181,2,53],['综合楼北',-104,-465,3,63],
      ['西区教学楼',-1061,-244,2,72],['食堂南侧',-427,97,2,58],['西区北侧',-842,-574,2,78],
      ['东山路旁',410,-434,2,79]
    ]){parking(...item);yield min(.96,.8+.016*(++step))}
    // The tree-lined return east of the 33126279 / 894092909 fork
    // has parallel parking. Keep clear of the moving turn and crossings.
    // Fixed colours preserve the existing random streams for the bike bays.
    const returnSlope=12.5/56.4;
    const snow=typeof westGateSnow==='function'?westGateSnow(B):null;
    for(const [x,offset,kind,paint] of [
      [-73.52,2.837,0,'#e5e8e7'],[-67.672,2.914,1,'#445261'],
      [-61.723,2.789,0,'#424752'],[-52.014,2.847,0,'#abc0c8'],[-46.311,2.923,1,'#344052']
    ]){
      const z=139.8+(x+81.3)*returnSlope-offset,yaw=-PI/2-Math.atan(returnSlope);
      const f=B.frame(x,z,yaw,B.floor(x,z));
      if(![-1.53,0,1.53].every(v=>f.free(0,v,1.118)))continue;
      parkBody(f,paint,kind);
      // The same roof and bonnet heights as familyCar above, only on
      // the parked bodies. Keep the windows and the moving fleet clear.
      const back=kind?-1.531:-.973,layer=.051+.024*Math.cos(1.256*x);
      snow?.cap(f,0,kind?1.652:1.475,(.459+back)*.5,1.304,.474-back,layer);
      snow?.cap(f,0,(u,v)=>(kind?.882:.817)-.127*v,1.543,1.387,.821,.803*layer);
      snow?.bank(f,-1.232,.492,2.79,.467,.159,PI/2);
      f.block(0,0,1.902,4.491);stats.cars++;
      stats.sites.push({tag:'书阳路西端北侧支路',kind:'marked',x,z,yaw,w:1.902,d:4.491});
    }
    snow?.finish();
  }finally{forcedLOD=old}
  // Roadside lamps use the same random stream as other street furniture.
  // Fit these bays afterwards so one occupied verge cannot shift distant
  // trees, lamps and benches. Release the builder as soon as it has run.
  B.placeBlueBikes=()=>{
    delete B.placeBlueBikes;
    const blueBays=[
      ['西南门内侧',-118.27,143.446,-3.0367,6],['西南门北侧',-120,126,.105,5],['南门东侧',375.74,520.15,1.2362,3],
      ['北门内侧',253.52,-815.72,-1.5844,6],['新北门',-339.26,-712.24,1.7518,4],
      ['东门内侧',419.43,165.99,-1.5786,5],
      ['西山一舍与四舍',-529.82,-140.59,1.6775,5],['西山七舍西侧',-403.92,-98.26,-1.4688,5],
      ['西山生活区',-230.07,-36.26,0,4],['西山三十舍',-573.83,213.40,3.1329,5],
      ['北山宿舍区',50.67,-948.54,2.86,5],['博留公寓',709.63,-277.68,1.3102,3],
      ['五史堂南侧',-479.35,-270.45,-1.4476,6],['中心食堂东侧',-448.67,17.49,-1.5296,6],
      ['在水一方',455.30,-697.94,2.0487,4],['第七食堂',336.78,-978.24,.0151,5],
      ['第九食堂',-911.06,-1064.23,1.345,4],['第十食堂',-767.85,-952.69,2.9272,5],
      ['伯川南侧',32.67,283.25,-.976,3],['伯川东侧',64.57,254.04,-1.55,5],
      ['令希北侧',-875.98,-530.14,-1.6859,5],['悦读时光',-646.46,-216.85,-1.4832,4],
      ['第一教学馆',-75.04,-56.31,-3.1335,5],['第二教学馆',-126.34,-109.97,-1.5503,5],
      ['工程力学楼',-91.05,-203.84,-3.1169,5],['综合教学一号楼',-165.43,-313.30,-2.6094,5],
      ['综合教学二号楼',-772.66,-379.75,1.5239,5],['研教楼西侧',252.32,-727.17,-1.5844,5],
      ['未来学习中心',-179.41,8.82,-1.2142,4],['海宇楼',33.75,-135.53,.0438,4],
      ['刘长春体育馆北侧',314.02,135.33,.0065,5],['工程训练中心',439.32,58.95,-1.9274,4]
    ];
    const before=forcedLOD;
    try{
      forcedLOD=2;
      for(const item of blueBays)blueRow(...item);
    }finally{forcedLOD=before}
    if(typeof parkedCycles!=='undefined'){
      const pool=stats.pool={bluePedal:0,blueElectric:0,pedal:0};
      for(const c of parkedCycles)pool[c.electric?'blueElectric':c.blue?'bluePedal':'pedal']++;
    }
  };
  yield .97;
  B.mobility=stats;
  buildTraffic(B,familyCar,shuttle,palette,parkedRows);
  return stats;
}

// Lane geometry follows the surveyed OSM centreline. Each straight inherits
// its own width. Offset the tangents first, then round their intersections.
function campusLaneBuilder(B){
  const {abs,min,max,hypot,atan2,PI,ceil}=Math;
  const roads=new Map(B.data.roads.map(r=>[r.id,r.p]));
  // Reuse the start vertex of each mapped segment as its key. Most roads
  // only carry moving traffic (including the old shuttle) on part of a line.
  const motorEdges=B.motorEdges??=new WeakSet();
  function lane(parts,reverse=false,open=false,coach=false){
    const edges=[];
    for(const [id,start,end,width] of parts){
      const p=roads.get(id),a=start<0?p.length+start:start,b=end<0?p.length+end:end;
      for(let i=a;i!==b;i+=Math.sign(b-a)){
        motorEdges.add(p[b>a?i:i-1]);
        let [x,z]=p[i],[u,v]=p[i+Math.sign(b-a)];
        edges.push({x,z,u,v,width});
      }
    }
    if(reverse){
      edges.reverse();
      for(const e of edges){[e.x,e.u]=[e.u,e.x];[e.z,e.v]=[e.v,e.z]}
    }
    for(const e of edges){
      const l=hypot(e.u-e.x,e.v-e.z);
      e.dx=(e.u-e.x)/l;e.dz=(e.v-e.z)/l;
      const x=-e.width*e.dz,z=e.width*e.dx;
      e.x+=x;e.u+=x;e.z+=z;e.v+=z;
    }
    const path=[];
    for(let i=0;i<edges.length;i++){
      const e=edges[i],prev=edges[(i+edges.length-1)%edges.length];
      const cross=e.dx*prev.dz-e.dz*prev.dx;
      if(i===0&&open)path.push([e.x,e.z]);
      else if(abs(cross)>.016){
        const d=((prev.u-e.x)*prev.dz-(prev.v-e.z)*prev.dx)/cross;
        path.push([e.x+e.dx*d,e.z+e.dz*d]);
      }else path.push([.5*(e.x+prev.u),.5*(e.z+prev.v)]);
    }
    if(open)path.push([edges.at(-1).u,edges.at(-1).v]);
    const pts=[];
    let length=0;
    function point(x,z){
      if(pts.length){
        const p=pts.at(-1),d=hypot(x-p.x,z-p.z);
        if(d<.001)return;
        length+=d;
      }
      pts.push({x,z,s:length});
    }
    for(let i=0;i<path.length;i++){
      const [x,z]=path[i],[u,v]=path[(i+path.length-1)%path.length],[a,b]=path[(i+1)%path.length];
      const l=hypot(x-u,z-v),r=hypot(x-a,z-b);
      const turn=abs(atan2((u-x)*(b-z)-(v-z)*(a-x),(x-u)*(a-x)+(z-v)*(b-z)));
      if((open&&(i===0||i===path.length-1))||turn<.016){point(x,z);continue}
      const inner=(u-x)*(b-z)<(v-z)*(a-x);
      const h=min(coach?(inner?4.7:6.7):open?13:inner?3.2:8,.46*l,.46*r),n=max(4,ceil(h*turn));
      for(let k=0;k<=n;k++){
        const t=k/n,p=h*(1-t)**2/l,q=h*t*t/r;
        point(x+p*(u-x)+q*(a-x),z+p*(v-z)+q*(b-z));
      }
    }
    if(!open)point(pts[0].x,pts[0].z);
    // Bracket the exact piecewise-linear segment every two metres.
    // A curved section can contain several edges in a bin. At a vertex,
    // use the incoming edge, as in the original lower-bound search.
    const edge=new Uint16Array(1+Math.floor(length/2));
    for(let k=0,j=1;k<edge.length;k++){
      while(pts[j].s<k*2)j++;
      edge[k]=j;
    }
    function at(s,out={}){
      if(open)s=min(length,max(0,s));
      else if(s>=0&&s<length){
        // Keep the same rounding as wrapping via (s + length) % length.
        // The sum is in [length, 2*length] even at the seam.
        s=s+length-length;
        if(s>=length)s=0
      }else s=((s%length)+length)%length;
      let j=edge[(s*.5)|0];
      while(pts[j].s<s)j++;
      const a=pts[j-1],b=pts[j],t=(s-a.s)/(b.s-a.s);
      out.x=a.x+(b.x-a.x)*t;out.z=a.z+(b.z-a.z)*t;
      return out;
    }
    // Used only at the start of a ride and on camera cuts. Project onto
    // the rounded lane, including the turning arc at the bus stop.
    function station(x,z){
      let best=Infinity,result=0;
      for(let i=1;i<pts.length;i++){
        const a=pts[i-1],b=pts[i],u=b.x-a.x,v=b.z-a.z;
        const f=min(1,max(0,((x-a.x)*u+(z-a.z)*v)/(u*u+v*v)));
        const d=(x-a.x-f*u)**2+(z-a.z-f*v)**2;
        if(d<best){best=d;result=a.s+f*(b.s-a.s)}
      }
      return result;
    }
    return {length,at,open,station};
  }
  return lane;
}

function campusLanes(B){
  const lane=campusLaneBuilder(B);
  // Turn east along Shangshu Road. Both directions avoid the southwest
  // gate crossing and the parallel parking on the west end of Shuyang Road.
  const core=[[33126282,7,6,1.68],[33126278,8,3,1.7],
    [33126279,1,2,1.6],[1108279698,2,0,1.84]];
  const north=[[33126631,2,8,1.87],[33174908,0,1,1.62],[33174909,0,1,1.62],
    [33174905,4,2,1.62],[33126282,3,5,1.66],[33174902,3,0,1.62]];
  const city=[[217123267,-1,0,1.79],[1123476792,-1,0,1.79],
    [641780209,0,-1,typeof lingshuiLane==='number'?lingshuiLane:1.92]];
  const track=[[31159412,5,7,5.92],[33174897,5,4,1.58],[33174900,0,1,1.54],[33174901,0,1,1.58],[33126627,3,0,2.12]];
  return [lane(core),lane(core,true),lane(north),lane(north,true),lane(city,false,true),lane(city,true,true),lane(track),lane(track,true)];
}

// Reuse the same measured car bodies in parking bays and on the road. Bake a
// single indexed mesh per body type and keep moving wheels on a shader axle.
function trafficGeometry(draw,bodyColor,glassTag=2){
  const T=THREE,p=[],n=[],c=[],idx=[],axle=[];
  // Index-only versions of the same body. Drop the smallest trim first.
  // Geometry, seat/glass tags and the outer contact ring never move when
  // an instance crosses a detail boundary.
  const trim=[],mid=[],far=[],panels=new Map();
  function reduced(first,includeMid,includeFar,includeTrim=true){
    for(let j=first;j<idx.length;j++){
      if(includeTrim)trim.push(idx[j]);
      if(includeMid)mid.push(idx[j]);
      if(includeFar)far.push(idx[j]);
    }
  }
  const mat=new T.Matrix4(),normal=new T.Matrix3(),point=new T.Vector3(),vec=new T.Vector3();
  const quat=new T.Quaternion(),axis=new T.Vector3(0,1,0),delta=new T.Vector3();
  let wheel=[0,0,0,0];
  const tags=new Map([['#fcf6d9',3],['#b4363e',4],['#ff4936',5],['#e4dfc7',8],
    ['#292c2f',9],['#a7afb4',10],['#43484a',11]]);
  function vertex(a,b,color,finish){
    const tag=finish==='glass'?glassTag:color===bodyColor?1:(tags.get(color)||0);
    p.push(a.x,a.y,a.z);n.push(b.x,b.y,b.z);c.push(...rgb(color),tag);axle.push(...wheel);
  }
  function shape(id,color,finish,includeMid,includeFar,includeTrim){
    const first=idx.length;
    const g=geomOf(id),start=p.length/3;
    normal.getNormalMatrix(mat);
    for(let j=0;j<g.attributes.position.count;j++){
      point.fromBufferAttribute(g.attributes.position,j).applyMatrix4(mat);
      vec.fromBufferAttribute(g.attributes.normal,j).applyMatrix3(normal).normalize();
      vertex(point,vec,color,finish);
    }
    for(const j of g.index.array)idx.push(start+j);
    reduced(first,includeMid,includeFar,includeTrim);
  }
  // Build the tyre, rolled alloy rim and dished hub on a single axle.
  // All four index sets use the same two tread rings, including the
  // bottom contact at y = 2 mm. No stacks of hidden cylinder end caps.
  function roadWheel(x,z,R){
    const side=Math.sign(x),y=R+.002,N=20,tau=2*Math.PI;
    wheel=[x,y,z,1/R];
    const rubber='#292c2f',alloy='#a7afb4',brake='#43484a';
    function ring(d,r,angle,color,count=N){
      const start=p.length/3;
      for(let i=0;i<count;i++){
        const a=tau*i/count,cy=Math.cos(a),sz=side*Math.sin(a);
        point.set(x+side*d,y+R*r*cy,z+R*r*sz);
        vec.set(side*Math.sin(angle),cy*Math.cos(angle),sz*Math.cos(angle));
        vertex(point,vec,color);
      }
      return start;
    }
    function band(list,a,b,step=1,count=N){
      for(let i=0;i<count;i+=step){
        const j=(i+step)%count;
        list.push(a+i,a+j,b+i,b+i,a+j,b+j);
      }
    }
    function disc(list,a,reverse,step=1,count=N){
      for(let i=step;i<count-step;i+=step)
        list.push(a,a+i+(reverse?step:0),a+i+(reverse?0:step));
    }
    const back=ring(-.109,.925,-1.11,rubber),inboard=ring(-.084,1,-.121,rubber),
      tread=ring(.065,1,.129,rubber),shoulder=ring(.092,.938,.978,rubber),
      bead=ring(.098,.731,1.68,rubber),lip=ring(.098,.731,.923,alloy),
      edge=ring(.113,.657,1.424,alloy),inner=ring(.101,.592,2.43,alloy),
      rotor=ring(.101,.592,1.571,brake),backCap=ring(-.109,.925,-1.571,rubber),
      simpleBack=ring(-.084,1,-1.571,rubber),simpleFace=ring(.098,.731,1.571,alloy);
    band(idx,back,inboard);disc(idx,backCap,true);
    for(const list of [idx,trim,mid,far]){
      const step=list===far||list===mid?2:1;
      if(list!==idx)disc(list,simpleBack,true,step);
      band(list,inboard,tread,step);
      if(list===far){
        band(list,tread,bead,step);disc(list,simpleFace,false,step);
        continue;
      }
      if(list===trim)band(list,tread,bead);
      else{band(list,tread,shoulder,step);band(list,shoulder,bead,step)}
      if(list!==mid){band(list,lip,edge);band(list,edge,inner)}
      else band(list,lip,inner,step);
      disc(list,rotor,false,step);
    }
    const coach=glassTag===7;
    const hub=ring(.109,coach?.324:.222,.529,alloy,10),cap=ring(.129,coach?.269:.179,1.39,alloy,10);
    for(const list of [idx,trim]){
      band(list,hub,cap,1,10);disc(list,cap,false,1,10);
    }
    // Five split spokes on the cars, a pressed rim with eight wider
    // webs on the coach. Both tuck into the hub and outer lip.
    const spokes=coach?[[.244,.116,0,.361],[.672,.107,0,.205]]:
      [[.172,.116,.151,.145],[.672,.107,.183,.068]];
    for(let i=0;i<(coach?8:10);i++){
      const start=p.length/3,a=coach?i*tau/8:Math.floor(i*.5)*tau/5+.083,fork=i%2?1:-1;
      for(const [r,d,centre,spread] of spokes){
        for(const k of [-1,1]){
          const t=a+centre*fork+k*spread,cy=Math.cos(t),sz=side*Math.sin(t);
          point.set(x+side*d,y+R*r*cy,z+R*r*sz);
          const slope=side*k*.41;
          vec.set(side,-sz*slope,cy*slope).normalize();
          vertex(point,vec,alloy);
        }
      }
      for(const list of [idx,trim])list.push(start,start+2,start+1,start+1,start+2,start+3);
    }
    wheel=[0,0,0,0];
  }
  const builder={
    wheel:roadWheel,
    box(x,y,z,w,h,d,color,angle,finish){
      const area=w*h+d*(w+h);
      mat.makeRotationY(angle||0).scale(vec.set(w,h,d)).setPosition(x,y,z);
      shape('b',color,finish,area>.019,area>.132,area>.01);
    },
    oval(x,y,z,w,h,d,color,finish){
      mat.makeScale(w,h,d).setPosition(x,y,z);shape('o7',color,finish,w>.09,false,w>.09);
    },
    rod(a,b,r,color,sides,finish){
      delta.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
      const length=delta.length();
      quat.setFromUnitVectors(axis,delta.normalize());
      mat.makeRotationFromQuaternion(quat).scale(vec.set(r,length,r));
      mat.setPosition((a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5);
      shape('c:'+sides+':20:20',color,finish,r>=.029,false,r>=.019);
    },
    face(points,color,finish){
      const start=p.length/3;
      const [a,b,d]=points.map(q=>new T.Vector3(...q));
      vec.crossVectors(b.sub(a),d.sub(a)).normalize();
      // Cross section points are shared only within each continuous panel.
      const smooth=!this.arch&&(color===bodyColor||finish==='glass'||color==='#e4dfc7');
      for(const q of points){
        if(smooth){
          if(!panels.has(q))panels.set(q,[]);
          panels.get(q).push(n.length);
        }
        vertex(point.set(...q),vec,color,finish);
      }
      const first=idx.length;
      for(let i=2;i<points.length;i++)idx.push(start,start+i-1,start+i);
      reduced(first,true,!this.arch);
    },
    sign(x,y,z,w,h,text,color){
      this.face([[-w/2,y-h/2,z],[w/2,y-h/2,z],[w/2,y+h/2,z],[-w/2,y+h/2,z]],color);
    }
  };
  draw(builder);
  // A highlight can follow the bonnet or a rounded bus corner without
  // washing over the crisp edge of a sill, door or bumper.
  for(const ids of panels.values()){
    const normals=ids.map(i=>new T.Vector3().fromArray(n,i));
    normals.forEach((face,j)=>{
      vec.copy(face);
      for(const other of normals){
        const weight=face.dot(other);
        if(other!==face&&weight>.33)vec.addScaledVector(other,weight*weight);
      }
      vec.normalize().toArray(n,ids[j]);
    });
  }
  const result=flatGeom(p,n,c,null,idx);
  result.setAttribute('axle',new T.Float32BufferAttribute(axle,4));
  result.userData.detail=[trim,mid,far];
  return result;
}

// Stationary bays reuse the same GPU vertex buffers as the road fleet.
// Each small cluster can be culled independently in the street and mirror
// passes. Negative brake selects the unoccupied, unlit cabin in the shader.
function placeParkedRows(rows,bodies,material){
  const T=THREE,transform=new T.Matrix4(),rotation=new T.Euler(0,0,0,'YXZ'),scale=new T.Vector3();
  let capacity=1;
  for(const row of rows.values())capacity=Math.max(capacity,row.bays.length);
  const still=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4);
  for(let j=0;j<capacity;j++)still.setXYZ(j,0,0,-1);
  const levels=bodies.map(({geometry:shared})=>{
    shared.computeBoundingSphere();
    const draw=index=>{
      const g=new T.BufferGeometry();
      g.setIndex(index);g.attributes={...shared.attributes,motion:still};
      g.boundingSphere=shared.boundingSphere;
      return g
    };
    const near=draw(shared.index),[trim,mid,far]=shared.userData.detail.map(draw);
    delete shared.userData.detail;
    return [near,trim,mid,far]
  });
  for(const {kind,bays} of rows.values()){
    const mesh=new T.InstancedMesh(levels[kind][0],material,bays.length);
    mesh.name='停放的'+bodies[kind].name;mesh.userData.parked=kind;
    for(let i=0;i<bays.length;i++){
      const b=bays[i];
      rotation.set(b.pitch,b.yaw,b.roll,'YXZ');
      transform.makeRotationFromEuler(rotation).scale(scale.set(1,1,b.stretch)).setPosition(b.x,b.y,b.z);
      mesh.setMatrixAt(i,transform);
      mesh.setColorAt(i,new T.Color(b.color||'#eeeeea').convertLinearToSRGB());
    }
    staticItem(mesh,1);
    savedMeshes.at(-1).rounded=levels[kind];
  }
}
// Continue past both ramp joints so no car is born or retired there.
// These smoothed offsets follow the midpoints of the two mapped carriageways
// north towards Software Park Road and south towards Lingshui Road.
function boyuanCarLanes(tube){
  const bend=u=>u< -9?0:u>9?u:(u+9)**2/36;
  const offset=s=>s< -234?-.0184*bend(-243-s):s<467?0:
    .045*bend(s-476)+.060*bend(s-519)-.037*bend(s-584);
  return {...tube,first:tube.start-124,last:tube.end+170,
    pt:(s,d=0)=>tube.pt(s,d+offset(s)),
    floor:(s,d=0)=>tube.floor(s,d+offset(s)),
    across:(x,z,s=tube.station(x,z))=>tube.across(x,z,s)-offset(s)};
}

function buildTraffic(B,familyCar,shuttle,palette,parkedRows){
  const T=THREE,{sin,cos,abs,atan2,hypot,min,max,sqrt}=Math;
  const lanes=campusLanes(B),all=[],nearby=[],walkers=[];
  const random=randomSeed(11191953);
  const muted='#a0b0c0';
  const root=new T.Group();root.name='通勤车流';B.add(root);
  // The board is hand typeset, the plates are anonymous.
  const board=document.createElement('canvas');board.width=256;board.height=48;
  const pen=board.getContext('2d');
  pen.fillStyle='#ff4b29';pen.font='bold 44px sans-serif';
  pen.textAlign='center';pen.textBaseline='middle';
  for(const [i,ch] of [...'校园公交'].entries())pen.fillText(ch,i*64+32,25);
  const vehicleMat=makeShader(`
    attribute vec4 finish,axle;attribute vec4 motion;
    varying vec4 tint;varying vec3 vP,vN,pt,sight,tyre;varying float brake,cover;
    vec2 spin(vec2 v,float a){
      float c=cos(a),s=sin(a);return vec2(c*v.x-s*v.y,s*v.x+c*v.y);
    }
    void main(){
      vec3 p=position,n=normal;
      float inverseLength=motion.z<0.?inversesqrt(dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz)):1.;
      tyre=vec3(0.);
      if(axle.w>0.){
        p-=axle.xyz;
        tyre=vec3(p.x*sign(axle.x)*10.,p.yz*axle.w);
        if(motion.z<0.){
          // Short hatches and long estates: move the axle with the body,
          // keeping the tyre circular and its contact patch on the ground.
          p.z*=inverseLength;n.z*=inverseLength;
        }else{
          float roll=motion.x*axle.w;
          p.yz=spin(p.yz,roll);n.yz=spin(n.yz,roll);
          if(axle.z>0.){p.xz=spin(p.xz,-motion.y);n.xz=spin(n.xz,-motion.y);}
        }
        p+=axle.xyz;
      }else n.z*=inverseLength*inverseLength;
      pt=p;vP=(instanceMatrix*vec4(p,1.)).xyz;vN=mat3(instanceMatrix)*n;
      tint=finish;brake=motion.z;cover=motion.w;sight=(vP-cameraPosition)*mat3(instanceMatrix);
      sight.z*=inverseLength*inverseLength;
      if(floor(finish.a*255.+.5)==1.)tint.rgb=instanceColor;
      gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
    }`,sharedGL+`
    uniform sampler2D board,uOcc;
    varying vec4 tint;varying vec3 vP,vN,pt,sight,tyre;varying float brake,cover;
    // Two filtered skyline samples pick up a row of trees or a nearby
    // facade. Use the same roof, crown and grade encoding as campus glass.
    vec3 roadside(vec3 sky,vec3 ref){
      vec3 ground=mix(vec3(.232,.247,.255),vec3(.44,.483,.528),.6*uWeather.x);
      vec3 env=mix(ground*(1.-.78*uNight),sky,smoothstep(-.14,.065,ref.y));
      if(ref.y<.76&&ref.y>-.29){
        for(int i=0;i<2;i++){
          vec3 p=vP+ref*(i==0?23.:8.6);
          vec4 field=texture2D(uOcc,mapUV(p.xz));
          float h=p.y-(field.a*255.-64.)/3.;
          float roof=smoothstep(1.92,4.22,field.r*94.44-h);
          float crown=smoothstep(.38,3.6,field.g*36.43-h)*smoothstep(1.24,3.57,h);
          float mask=max(roof,crown*(uSeason>2.5?.43:1.))*smoothstep(-.7,.46,h);
          vec3 wall=mix(vec3(.384,.41,.421),vec3(.442,.307,.242),smoothstep(.4,.65,field.b));
          vec3 leaf=leafPalette(vec3(.134,.242,.132),.51);
          vec3 tint=mix(leaf,wall,roof)*(.72+.19*ref.y)*(1.-.72*uNight);
          env=mix(env,tint,mask*(1.-smoothstep(.53,.76,ref.y)));
        }
      }
      return env;
    }
    // Tint and seat backs stay in vehicle space as the viewer moves.
    // The opaque glazing avoids sorting separate transparent panes.
    float seatBack(vec3 center,vec3 radius,vec3 dir){
      // Closest approach in seat coordinates, with softly rounded corners.
      vec3 delta=(center-pt)/radius,axis=dir/radius;
      vec3 gap=delta-axis*max(0.,dot(delta,axis)/dot(axis,axis));
      gap*=gap;
      return 1.-smoothstep(.38,1.16,dot(gap,gap));
    }
    vec3 cabin(vec3 col,bool bus,bool wagon){
      vec3 dir=normalize(sight);
      float seat=0.;
      if(bus){
        // Same four bench positions as the ride interior (forward is
        // +Z here, -Z in the cabin). Only the seat backs show through.
        for(int row=0;row<4;row++){
          float z=row==0?.621:row==1?-.531:row==2?-1.386:-2.272;
          for(int side=0;side<2;side++){
            vec3 c=vec3((float(side)*2.-1.)*.552,1.167,z);
            seat=max(seat,seatBack(c,vec3(.25,.408,.095),dir));
          }
        }
      }else{
        vec3 front=vec3(.365,wagon?.937:.797,-.084);
        vec3 back=front-vec3(.0,.092,.905);
        for(int side=0;side<2;side++){
          seat=max(seat,seatBack(front,vec3(.212,.367,.089),dir));
          seat=max(seat,seatBack(back,vec3(.218,.346,.103),dir));
          front.x=-front.x;back.x=-back.x;
        }
      }
      vec3 dark=vec3(.073,.116,.152)*(.92-.6*uNight);
      float base=bus?1.19:wagon?.975:.844;
      float dash=1.-smoothstep(base,base+.24,pt.y);
      return mix(col,dark,max(.48*seat,.49*dash));
    }
    void main(){
      if(uReflection>.5&&vP.y<uClip)discard;
      vec3 ray=normalize(vP-cameraPosition),n=normalize(vN);
      if(dot(ray,n)>0.)n=-n;
      float tag=floor(tint.a*255.+.5);
      float sh=directShadow(vP,n);
      vec3 c=illuminate(tint.rgb,n,vP,sh,.74+.23*smoothstep(0.,.63,pt.y));
      float roof=smoothstep(0.,.82,cover);
      if(cover>0.){
        float fill=(.409+.234*max(0.,n.y)+.36*(cover-.90))*(.754+.246*smoothstep(.04,.66,pt.y));
        c=mix(c,tint.rgb*vec3(.91,.955,.972)*fill,roof);
      }
      float dist=length(vP-cameraPosition);
      if(tag==1.||tag==2.||tag==6.||tag==7.||tag==8.){
        vec3 ref=reflect(ray,n);
        float f=pow(max(0.,1.+dot(ray,n)),3.);
        float shade=smoothstep(-.1,.3+.28*no(ref.xz*9.+vP.xz*.24),ref.y);
        vec3 env=mix(vec3(.14,.22,.18)*(1.-.64*uNight),skyLight(ref),shade);
        if(uFineLight>.5&&uLow<.5&&uReflection<.5&&dist<30.&&roof<.99){
          float near=1.-smoothstep(15.,30.,dist);
          env=mix(env,roadside(skyReturn(ref),ref),near);
        }
        if(cover>0.){
          // Mirror the two rows of strip lights on paint and windscreens.
          // Project into the same longitudinal frame as the carriageway.
          vec2 p=vP.xz+vec2(647.35,478.55)+ref.xz*(5.044-pt.y)/max(.13,ref.y);
          vec2 axis=vec2(-.26504535,.96423595);
          float s=dot(p,axis);
          float d=dot(p,vec2(axis.y,-axis.x))-min(.024825*s,.04593*(313.72-s));
          float strip=abs(abs(abs(d)-6.74)-4.53);
          float panel=abs(fract((s-1.86)*.135484)-.5);
          float glint=(1.-smoothstep(.10,.51,strip))*(1.-smoothstep(.093,.206,panel));
          vec3 wall=vec3(.21,.225,.237)+vec3(.093,.09,.067)*smoothstep(-.26,.32,ref.y);
          env=mix(env,wall+glint*smoothstep(.13,.41,ref.y)*vec3(.88,.919,.915),roof);
        }
        if(tag==1.||tag==8.){
          // Clear coat over pigmented paint, slightly wetter at the belt.
          float coat=.058+.408*f+.045*uWeather.x*(1.-roof);
          c=mix(c,env,coat*(.72+.28*smoothstep(.216,.735,pt.y)));
        }
        else{
          if(dist<46.&&pt.y>.79&&pt.y<2.3&&uReflection<.5){
            float fade=1.-smoothstep(26.,46.,dist);
            vec3 fill=mix(vec3(.172,.231,.252),vec3(.063,.088,.12),uNight);
            vec3 inner=mix(c,fill,.62-.19*roof);
            if(uLow<.5)inner=cabin(inner,tag==7.,tag==6.);
            c=mix(c,inner,fade);
          }
          c=mix(c,env*vec3(.697,.795,.842),.323+.578*f);
          // Blue-green shade band beneath the roof, fading into the glass.
          float top=tag==7.?2.35:tag==6.?1.628:1.451;
          float band=smoothstep(top-.196,top-.061,pt.y)*(1.-smoothstep(top-.037,top,pt.y));
          c*=1.-vec3(.263,.166,.142)*band*(1.-f);
        }
        c+=uDirect*sh*pow(max(0.,dot(uSun,ref)),97.)*.37*(1.-uNight)*(1.-roof);
      }else if(tag>=9.&&uLow<.5&&uReflection<.5&&dist<16.){
        float radial=length(tyre.yz),pixel=fwidth(radial),near=1.-smoothstep(6.,16.,dist);
        if(tag==9.){
          // The longitudinal channels move with the steering axle. Fade
          // their contrast before the projected spacing falls below a pixel.
          float x=(tyre.x+.083)*2.61,aa=max(.002,fwidth(x));
          float groove=1.-smoothstep(.048,.097+aa*.48,abs(fract(x)-.5));
          float tread=1.-smoothstep(.669,.862,abs(tyre.x+.085));
          float ridge=(1.-smoothstep(.006,.024,abs(radial-.839)))*(1.-smoothstep(.031,.096,pixel));
          c*=1.+near*(.147*ridge-.39*groove*tread*(1.-smoothstep(.08,.47,aa)));
        }else if(tag==10.){
          float sky=smoothstep(-.24,.57,reflect(ray,n).y);
          vec3 metal=mix(vec3(.113,.135,.157),uHorizon*.891,sky);
          c=mix(c,metal,.37*near*(1.-roof));
          c+=uDirect*sh*pow(max(0.,dot(uSun,reflect(ray,n))),42.)*.49*near*(1.-uNight)*(1.-roof);
          if(tyre.x>1.216){
            // Five recessed wheel nuts. Project onto the closest of the
            // five directions instead of evaluating an angle per fragment.
            vec2 p=vec2(tyre.y,abs(tyre.z));
            float along=max(p.x,max(dot(p,vec2(.309,.951)),dot(p,vec2(-.809,.588))));
            float d2=dot(p,p)+.134*.134-.268*along;
            float nut=1.-smoothstep(.00012,.00032,d2);
            float socket=1.-smoothstep(.00052,.00106,d2);
            float cap=1.-smoothstep(.004,.016,abs(radial-.076));
            c*=1.+near*(.54*nut-.65*socket-.37*cap)*(1.-smoothstep(.012,.038,pixel));
          }
        }else c*=1.-.46*near*smoothstep(.39,.574,radial);
      }
      float beam=max(uNight,smoothstep(0.,.61,cover));
      if(tag==3.&&brake>=0.)c=mix(c,vec3(1.,.995,.875),.21+.79*beam);
      else if(tag==4.){
        // A parked lamp is a reflector; moving buses and cars have
        // separate running and brake levels, including in the underpass.
        bool coach=abs(pt.z)>2.5;
        vec2 lens=abs(vec2(abs(pt.x),pt.y)-(coach?vec2(.782,.742):vec2(.533,.61)));
        lens/=coach?vec2(.0685,.1815):vec2(.1685,.0515);
        float edge=max(lens.x,lens.y);
        float band=smoothstep(.23,.55,edge)*(1.-smoothstep(.74,1.,edge));
        c*=.8+.27*band;
        if(brake>=0.)c=mix(c,vec3(1.,.148,.069),min(1.,(.31+.39*band)*beam+.09*roof+(.42+.32*band)*brake));
      }
      else if(tag==5.){
        vec4 displayTex=texture2D(board,vec2(pt.x/.728+.5,(pt.y-2.211)/.119+.5));
        c=mix(vec3(.032,.053,.064),displayTex.rgb,displayTex.a);
      }
      gl_FragColor=vec4(air(c,vP),1.);
    }`,{uniforms:{...uniforms,board:{value:canvasTex(board)}}},'traffic');
  // One draw call for the road contact and low beams. Motion.yz sample
  // the grade ahead, so the illuminated patch follows crests and dips.
  const shadowMat=makeShader(`
    attribute vec4 motion;
    varying vec2 p;varying vec4 dims;
    void main(){
      p=position.xz;dims=motion;
      vec4 world=instanceMatrix*vec4(position,1.);
      world.y+=motion.y*smoothstep(1.51,4.5,p.y)+(motion.z-motion.y)*smoothstep(4.5,8.5,p.y);
      gl_Position=projectionMatrix*viewMatrix*world;
    }`,`
    uniform float uNight;
    varying vec2 p;varying vec4 dims;
    void main(){
      vec2 q=abs(p)/vec2(1.17,dims.x);
      float ao=(1.-smoothstep(.55,1.22,max(q.x,q.y)))*.59;
      float z=p.y-dims.x+.2;
      float side=abs(abs(p.x)-.62);
      float lights=max(uNight,smoothstep(0.,.61,dims.w));
      float beam=(1.-smoothstep(.03,.5+max(z,0.)*.249,side))*
        smoothstep(-.28,.7,z)*(1.-smoothstep(.65,5.83,z))*.31*lights;
      beam+=(1.-smoothstep(.0,1.91+max(z,0.)*.138,abs(p.x)))*
        smoothstep(-.61,1.48,z)*(1.-smoothstep(.52,5.18,z))*.127*lights;
      float ratio=mix(step(ao,beam),beam/max(.001,ao+beam),dims.w);
      gl_FragColor=vec4(mix(vec3(.048,.047,.065),vec3(1.,.92,.72),ratio),max(ao,beam));
    }`,{transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
  const groups=[];
  function group(name,geom,mat){
    const mesh=new T.InstancedMesh(geom,mat,48);
    const motion=new T.InstancedBufferAttribute(new Float32Array(4*48),4);
    geom.setAttribute('motion',motion);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);motion.setUsage(T.DynamicDrawUsage);
    mesh.name=name;mesh.frustumCulled=false;mesh.count=0;
    root.add(mesh);groups.push(mesh);return mesh;
  }
  const bodies=[
    group('轿车',trafficGeometry(b=>familyCar(b,muted),muted),vehicleMat),
    group('旅行车',trafficGeometry(b=>familyCar(b,muted,true),muted,6),vehicleMat),
    group('校园公交',trafficGeometry(shuttle,muted,7),vehicleMat)
  ];
  const shadow=group('车底与近光',new T.PlaneGeometry(5.4,12,1,12).rotateX(-Math.PI/2).translate(0,.019,2.5),shadowMat);
  for(const mesh of bodies){
    mesh.setColorAt(0,new T.Color());
    mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  }
  // Parked and moving vehicles share a program with instance colours.
  if(typeof firstFrame!=='undefined'){
    firstFrame.anticipate(bodies[0]);
    firstFrame.anticipate(shadow);
  }
  // The camera packs visible cars into a short prefix. Compare what
  // actually reaches the GPU, even if a cut swapped the car in a slot.
  function writeSlot(attr,i,values){
    const dst=attr.array,n=attr.itemSize,k=i*n;
    for(let j=0;j<n;j++){
      if(Object.is(dst[k+j],values[j]))continue;
      dst.set(values,k);
      // Keep a single pending range until the renderer consumes it.
      // A hidden batch can shrink or grow before its next draw.
      const pending=attr.updateRanges?.[0];
      if(pending){
        const start=min(pending.start,k);
        pending.count=max(pending.start+pending.count,k+n)-start;
        pending.start=start;
      }else attr.addUpdateRange?.(k,n);
      attr.needsUpdate=true;
      return;
    }
  }
  const transform=new Float32Array(16),motion=new Float32Array(4),color=new Float32Array(3);
  function submit(mesh,x,y,z,w,paint){
    const i=mesh.count++;
    motion[0]=x;motion[1]=y;motion[2]=z;motion[3]=w;
    writeSlot(mesh.instanceMatrix,i,transform);
    writeSlot(mesh.geometry.attributes.motion,i,motion);
    if(paint)writeSlot(mesh.instanceColor,i,paint.toArray(color));
  }
  // For groups containing only distant underpass cars, reuse the parking
  // silhouettes but retain the headlamps (tag 3) and tail lights (tag 4).
  // Just swap element indices. Vertices, wheel axles and materials stay shared.
  const tube=typeof boyuanTube!=='undefined'&&boyuanTube&&boyuanCarLanes(boyuanTube);
  const detail=tube&&bodies.slice(0,2).map(({geometry:g})=>{
    const tags=g.attributes.finish.array;
    const lit=(base,far)=>{
      const idx=base.slice();
      for(const i of g.index.array){
        const t=tags[i*4+3];
        if(t===3||far&&t===4)idx.push(i);
      }
      return new T.Uint16BufferAttribute(idx,1);
    };
    const [,mid,far]=g.userData.detail;
    return [g.index,lit(mid,false),lit(far,true)];
  });
  if(parkedRows?.size)placeParkedRows(parkedRows,bodies,vehicleMat);
  const rotation=new T.Euler(0,0,0,'YXZ'),matrix=new T.Matrix4();
  const frustum=new T.Frustum(),bound=new T.Sphere(new T.Vector3(),3.54);
  const count=[7,6,6,6,25,26,6,6];
  for(const [id,lane] of lanes.entries()){
    const group=[],speed=lane.open?8.05:4.57;
    for(let j=0;j<count[id];j++){
      const kind=id===0&&j===0?2:random()<.31?1:0;
      const s=(j+(id===0&&j===0?.48:.21+.51*random()))*lane.length/count[id];
      const paint=new T.Color(palette[(random()*palette.length)|0]).convertLinearToSRGB();
      const car={id,lane,s,kind,paint,speed,cruise:speed*(.94+.072*random()),roll:0,
        pose:{s:-1,x:0,z:0,heading:0,back:{},front:{}},
        half:kind===2?2.76:2.23,width:kind===2?1.14:1.05};
      group.push(car);all.push(car);
    }
    group.forEach((c,i)=>c.leader=group[(i+1)%group.length]);
  }
  function blocked(x,z,r=.4,lead=0,floorY){
    for(const c of nearby){
      if(abs(c.y-floorY)>2.65)continue;
      const a=x-c.x,b=z-c.z;
      if(abs(a)>13+r||abs(b)>13+r)continue;
      if(abs(a*c.v-b*c.u)>c.width+r)continue;
      const k=a*c.u+b*c.v;
      if(k>=-c.half-r&&k<c.half+r+lead*c.speed)return true;
    }
    return false;
  }
  const traffic=B.traffic={lanes,all,nearby,walkers,players:[],blocked};
  // In the film the faster family car joins a single westbound lane.
  // Give it a slot when the scene starts or is cut to another chapter.
  // Keep the same vehicle order, traffic in the opposing lane and all
  // normal following / pedestrian rules while the camera is rolling.
  const westbound=all.filter(c=>c.id===5),city=lanes[5];
  let inRide=false,lastX=0,lastZ=0;
  function arrivalSlot(active,x,z){
    if(active&&(!inRide||(x-lastX)**2+(z-lastZ)**2>6**2)){
      const start=city.station(x,z),ahead=92,behind=36;
      const pitch=(city.length-ahead-behind)/(westbound.length-1);
      for(let i=0;i<westbound.length;i++){
        const c=westbound[i];
        c.s=(start+ahead+i*pitch)%city.length;
        c.speed=c.cruise;
      }
    }
    lastX=x;lastZ=z;inRide=active;
  }
  if(typeof renderer!=='undefined'&&renderer?.software&&typeof canvasFleet==='function')traffic.canvas=canvasFleet(bodies);
  // Independent circulation under Boyuan Road. Chainage increases south,
  // with right-hand traffic in the western bore (negative lateral offset).
  // Keep the eight campus routes, their random stream and the bus separate.
  const through=[];
  if(tube){
    traffic.tube=through;
    const rand=randomSeed(176055876),{first,last}=tube;
    for(const dir of [-1,1])for(const [offset,n,speed] of [[3.05,7,13.07],[6.53,8,11.94],[10.01,6,10.83]]){
      const row=[],spacing=(last-first)/n,phase=rand();
      for(let i=0;i<n;i++){
        const s=first+((i+phase+.48*rand())%n)*spacing;
        const cruise=speed*(.962+.076*rand()),kind=+(rand()<.32);
        const paint=new T.Color(palette[(rand()*palette.length)|0]).convertLinearToSRGB();
        const c={lane:tube,s,d:-dir*offset,dir,spacing,speed:cruise,cruise,kind,paint,
          half:2.23,width:1.05,roll:0};
        through.push(c);row.push(c);
      }
      row.forEach((c,i)=>c.leader=row[(i+dir+n)%n]);
    }
  }
  let service=null;
  function obstructsService(c){
    const dx=c.x-service.x,dz=c.z-service.z;
    if(abs(dx)>7||abs(dz)>7)return false;
    const cs=abs(c.u*service.u+c.v*service.v),sn=abs(c.u*service.v-c.v*service.u);
    return abs(dx*service.u+dz*service.v)<service.half+c.half*cs+c.width*sn+.12&&
      abs(dx*service.v-dz*service.u)<service.width+c.half*sn+c.width*cs+.12&&
      abs(dx*c.u+dz*c.v)<c.half+service.half*cs+service.width*sn+.12&&
      abs(dx*c.v-dz*c.u)<c.width+service.half*sn+service.width*cs+.12;
  }
  function serviceAtStop(ctx){
    service=traffic.service?.vehicle(ctx);
    if(!service)return;
    const p=service,dx=ctx.x-p.x,dz=ctx.z-p.z;
    nearby.push(p);
    if(traffic.service.active)return;
    if(abs(ctx.h-p.y)<2.73&&abs(dx*p.u+dz*p.v)<p.half+.113&&abs(dx*p.v-dz*p.u)<p.width+.12)return;
    bound.center.set(p.x,p.y+1.1,p.z);
    if(!frustum.intersectsSphere(bound))return;
    matrix.makeRotationFromEuler(rotation.set(-p.pitch,atan2(p.u,p.v),-p.roll,'YXZ')).setPosition(p.x,p.y,p.z);
    matrix.toArray(transform);
    submit(bodies[2],0,0,1,0);
    submit(shadow,p.half,0,0,0);
  }
  // Front-to-back distance to the next car, crossing pedestrians and players.
  // Braking distance is continuous even when the viewer stops on a zebra.
  const crossings=[{x:52.3,z:152.5},{x:135.3,z:151.7}];
  const northJunction=[{x:243.2,z:-481.1}];
  // The end of this step is the start of the next one. Keep the exact
  // wheelbase samples, invalidating on any movement or film camera cut.
  const lookAhead={};
  function sampleAxles(c){
    const {pose,lane,s}=c;
    if(pose.s!==s){
      lane.at(s,pose);
      const a=lane.at(s-1.52,pose.back),b=lane.at(s+1.52,pose.front);
      pose.heading=atan2(b.x-a.x,b.z-a.z);
      pose.s=s
    }
    return pose
  }
  function advance(c,dt,ctx,carScene){
    const {lane,s,leader}=c,L=lane.length;
    const here=sampleAxles(c),after=here.front,a=here.heading;
    const close=(here.x-ctx.x)**2+(here.z-ctx.z)**2<245**2;
    const junction=c.id<4||c.id===7;
    const u=close||junction?sin(a):0,v=close||junction?cos(a):0;
    const preview=lane.at(s+7.5,lookAhead),b=atan2(preview.x-after.x,preview.z-after.z)-a;
    // Each heading is in [-pi, pi]. Take the short turn across north
    // directly, without another sine, cosine and inverse tangent per car.
    const bend=min(abs(b),TAU-abs(b));
    const gap=(leader.s-s+L)%L;
    // Gently restore spacing after a delay at an entrance rather than
    // allowing each successive lap to collect a longer and longer convoy.
    const pace=min(1.09,.62+.38*gap*count[c.id]/L);
    const following=carScene&&c.id===5;
    const cruise=following?12.65:c.cruise;
    let desired=cruise*pace/(1+bend*.89);
    let free=gap-c.half-leader.half-2.76;
    // The outer lane around the stadium crosses the main loop at two
    // junctions. Reserve each crossing until the previous car has cleared it.
    // The two halves of the north loop meet on Beichen Road as a figure 8.
    if(junction)for(const cross of c.id===2||c.id===3?northJunction:crossings){
      const dx=cross.x-here.x,dz=cross.z-here.z,d2=dx*dx+dz*dz;
      const heading=dx*u+dz*v;
      if(cross.owner===c){
        if(d2>13**2&&heading<0)cross.owner=null;
      }else if(d2<23**2&&heading>0){
        // Never grant the junction to the back of a queue.
        if((!cross.owner&&gap>heading)||cross.owner?.leader===c)cross.owner=c;
        else free=min(free,sqrt(d2)-13.2);
      }
    }
    if(close){
      // A height probe is only necessary for an obstacle actually on the
      // projected lane. All such probes share the vehicle's ground height.
      let floorY;
      function giveWay(x,z,r,h,limit){
        const dx=x-here.x,dz=z-here.z,d=dx*u+dz*v;
        if(d<0||d>28||abs(dx*v-dz*u)>c.width+r)return;
        const gap=d-c.half-r-.85;
        if(gap>=free)return;
        if(h!==undefined||limit!==undefined){
          // Walkers include the height boundary and may lack an elevation.
          const dy=abs(h-(floorY??=B.floor(here.x,here.z)));
          if(limit===undefined?dy>2.65:!(dy<limit))return;
        }
        free=min(free,gap);
      }
      giveWay(ctx.x,ctx.z,carScene?1.31:.55,ctx.h,3.14);
      if(following){
        // The view is at the right-hand seat. Brake for the rear bumper,
        // including the last half metre as the car pulls into the kerb.
        const {position:p,rotation:r}=ride.root;
        const u=-sin(r.y),v=-cos(r.y);
        giveWay(p.x+.403*v-1.31*u,p.z-.403*u-1.31*v,1.06,ctx.h,3.14);
      }
      if(service){
        for(const d of [-2.11,0,2.11])giveWay(service.x+d*service.u,service.z+d*service.v,1.12,service.y,2.65);
      }
      if(ctx.person){
        giveWay(ctx.person.x,ctx.person.z,ctx.person.action==='bike'?.96:.52,ctx.person.y,2.5);
      }
      for(const p of traffic.players)giveWay(p.x,p.z,p.action==='bike'?.96:.52,p.y,2.5);
      for(const p of walkers)giveWay(p.x,p.z,p.r,p.y);
      // Reserve the inside of the turn until the family car is clear.
      if(following&&ctx.x>293)giveWay(307.7,563.5,9.4);
    }
    desired=min(desired,sqrt(max(0,free)*4.1));
    c.brake=desired<c.speed-.165||c.speed<.36;
    c.speed+=max(-3.72*dt,min(1.48*dt,desired-c.speed));
    const delta=min(max(0,free),c.speed*dt);
    c.s=(s+delta)%L;c.roll+=delta;
    if(!close)return;
    const p=sampleAxles(c),start=p.back,end=p.front,heading=p.heading;
    c.x=p.x;c.z=p.z;c.u=sin(heading);c.v=cos(heading);
    if(service){
      // The historic service takes the place of the corresponding inner
      // route while aboard. Keep opposing and crossing traffic moving.
      if(traffic.service.active&&c.id===(traffic.service.direction>0?0:1))return;
      if(obstructsService(c))return;
    }
    const back=B.floor(start.x,start.z),front=B.floor(end.x,end.z);
    const y=(front+back)*.5+.01;
    c.y=y;
    if(abs(ctx.h-y)<5)nearby.push(c);
    bound.center.set(p.x,y+1,p.z);
    if(!frustum.intersectsSphere(bound))return;
    // A teleport or a cut can place the virtual camera inside a vehicle.
    if(abs(ctx.h-y)<2.72&&abs((ctx.x-p.x)*c.v-(ctx.z-p.z)*c.u)<c.width+.1&&
      abs((ctx.x-p.x)*c.u+(ctx.z-p.z)*c.v)<c.half+.16)return;
    if(shadow.count>=shadow.instanceMatrix.count)return;
    const pitch=-atan2(front-back,3.04);
    const roll=atan2(B.floor(p.x+c.v,p.z-c.u)-B.floor(p.x-c.v,p.z+c.u),2);
    matrix.makeRotationFromEuler(rotation.set(pitch,heading,roll,'YXZ')).setPosition(p.x,y,p.z);
    const turn=atan2(end.x-p.x,end.z-p.z)-atan2(p.x-start.x,p.z-start.z);
    matrix.toArray(transform);
    submit(bodies[c.kind],c.roll,sin(turn)*1.32,c.brake?1:0,0,c.paint);
    const correction=d=>ctx.night>.01?min(.48,max(-.48,
      B.floor(p.x+c.u*d,p.z+c.v*d)-y+sin(pitch)*d+.011)):0;
    submit(shadow,c.half,correction(4.5),correction(8.5),0);
  }
  // Match actors to a lane using their own deck height, including at the
  // mouths where the covered road and a plaza share the same xz footprint.
  function flowUnderpass(ctx,dt){
    const {pt,station,across,floor,north,south,first,last}=tube,L=last-first;
    // Campus routes have already claimed their slots. Never lower their
    // detail when the player moves between the campus and the approaches.
    for(let i=0;i<2;i++)if(bodies[i].count)bodies[i].geometry.setIndex(detail[i][0]);
    const range=typeof visualOptions!=='undefined'&&visualOptions.conserve?76:
      typeof quality==='number'&&quality===0?108:172;
    const eye=station(ctx.x,ctx.z);
    if(eye<first-range||eye>last+range||ctx.h>range+14)return;
    const over=across(ctx.x,ctx.z,eye);
    if(abs(over)>range+31)return;
    const inside=tube.inside(ctx.x,ctx.z,ctx.h);
    const above=!inside&&eye>=north&&eye<=south;
    const nearest=[bodies[0].count?0:Infinity,bodies[1].count?0:Infinity];
    for(const c of through){
      const {dir,leader,d}=c;
      const gap=(dir*(leader.s-c.s)+L)%L;
      let free=gap-c.half-leader.half-2.5;
      function yieldTo(x,y,z,r){
        const s=station(x,z);
        let along=(s-c.s)*dir;
        if(along<42-L&&s>=first&&s<=last)along+=L;
        if(along<0||along>42||abs(across(x,z,s)-d)>c.width+r||abs(y-floor(s,d))>2.63)return;
        free=min(free,along-c.half-r-.86);
      }
      if(abs(c.s-eye)<93||abs(c.s-eye)>L-46){
        yieldTo(ctx.x,ctx.h,ctx.z,.52);
        if(ctx.person)yieldTo(ctx.person.x,ctx.person.y,ctx.person.z,ctx.person.action==='bike'?.98:.52);
        for(const p of traffic.players)yieldTo(p.x,p.y,p.z,p.action==='bike'?.98:.52);
        for(const p of walkers)yieldTo(p.x,p.y,p.z,p.r);
      }
      const target=min(13.56,c.cruise*min(1.06,.83+.17*gap/c.spacing),sqrt(6.5*max(free,0)));
      c.brake=target<c.speed-.14||c.speed<.3;
      c.speed+=min(1.62*dt,max(-4.31*dt,target-c.speed));
      const travel=min(c.speed*dt,max(0,free));
      c.s+=dir*travel;c.roll+=travel;
      if(c.s<first)c.s+=L;
      if(c.s>=last)c.s-=L;
      const s=c.s;
      if(abs(s-eye)>range)continue;
      // Occlude the entire buried stretch from the upper plaza, and avoid
      // submitting the far bore through a continuous concrete partition.
      const depth=min(s-north,south-s);
      if(above&&depth>=0||inside&&depth>3&&over*d<0)continue;
      const [x,z]=pt(s,d),dx=ctx.x-x,dz=ctx.z-z;
      const distance=dx*dx+dz*dz;
      if(distance>range*range)continue;
      const [ax,az]=pt(s-dir*1.385,d),[bx,bz]=pt(s+dir*1.368,d);
      const yaw=atan2(bx-ax,bz-az),span=hypot(bx-ax,bz-az);
      const back=floor(s-dir*1.385,d),front=floor(s+dir*1.368,d);
      const y=(back+front)*.5+.017;
      c.x=x;c.z=z;c.y=y;c.u=sin(yaw);c.v=cos(yaw);
      if(abs(ctx.h-y)<5&&abs(s-eye)<64)nearby.push(c);
      bound.center.set(x,y+1,z);
      const mesh=bodies[c.kind];
      if(!frustum.intersectsSphere(bound)||shadow.count>=shadow.instanceMatrix.count||mesh.count>=mesh.instanceMatrix.count)continue;
      if(abs(ctx.h-y)<2.72&&abs(dx*c.v-dz*c.u)<c.width+.1&&abs(dx*c.u+dz*c.v)<c.half+.16)continue;
      // On a distant teleport, placeWalker may run before the nearby
      // list is rebuilt. An orbit camera can be clear of an overlap
      // while its rider is still inside the body. Keep collision active.
      if(ctx.person&&abs(ctx.person.y-y)<2.65){
        const a=ctx.person.x-x,b=ctx.person.z-z;
        if(abs(a*c.v-b*c.u)<c.width+.253&&abs(a*c.u+b*c.v)<c.half+(ctx.person.action==='bike'?.817:.249))continue;
      }
      // Intersect the sight line with the portal. Leave a margin for
      // bonnets projecting out of the opening and for the raised kerb.
      if(!inside&&(above?depth< -4:depth>4)){
        const mouth=(above?s:eye)<north?north:south,t=(mouth-s)/(eye-s);
        const u=x+t*dx,v=z+t*dz,lateral=across(u,v,mouth);
        if(above){
          if(abs(lateral)<10.8&&y+2+t*(ctx.h-y-2)<terrain(u,v))continue;
        }else if(abs(lateral)>14.8||y+t*(ctx.h-y)>floor(mouth)+6.16)continue;
      }
      nearest[c.kind]=min(nearest[c.kind],distance);
      const pitch=-atan2(front-back,span);
      const roll=s<north||s>south?
        atan2(dir*(floor(s,d+.847)-floor(s,d-.847)),1.694):0;
      // The fourth instance component fades sunlight and switches on
      // dipped beams. The slight modulation follows the 7.38 m luminaires.
      const cover=smooth((depth+7)/13)*(.91-.09*cos((s-north)*.85127));
      matrix.makeRotationFromEuler(rotation.set(pitch,yaw,roll,'YXZ')).setPosition(x,y,z);
      const turn=atan2(bx-x,bz-z)-atan2(x-ax,z-az);
      matrix.toArray(transform);
      submit(mesh,c.roll,sin(turn)*1.32,c.brake?1:0,cover,c.paint);
      const correction=t=>ctx.night>.01||cover>0?
        floor(s+dir*t*2.753/span,d)-y+sin(pitch)*t+.017:0;
      submit(shadow,c.half,correction(4.5),correction(8.5),cover);
    }
    const low=range<120;
    for(let i=0;i<2;i++)if(nearest[i]>0&&nearest[i]<Infinity){
      const lod=nearest[i]>(low?45:79)**2?2:nearest[i]>(low?10:18)**2?1:0;
      bodies[i].geometry.setIndex(detail[i][lod]);
    }
  }
  B.tick((t,dt,ctx)=>{
    root.visible=!ctx.indoor;nearby.length=0;
    if(!root.visible)return;
    for(const m of groups)m.count=0;
    ctx.camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(ctx.camera.projectionMatrix,ctx.camera.matrixWorldInverse));
    const carScene=typeof ride!=='undefined'&&ride?.root.visible;
    arrivalSlot(carScene,ctx.x,ctx.z);
    serviceAtStop(ctx);
    const step=min(.15,dt);
    for(const c of all)advance(c,step,ctx,carScene);
    if(tube)flowUnderpass(ctx,step);
    for(const mesh of groups)mesh.visible=mesh.count>0;
  });
}

// Paired wood-front litter bins in the university cat gallery (October 2021).
// Local +Z is the collection side. Caller owns placement and the collision box.
function campusBin(b){
  const steel='#375256',rim='#547375',steelLight='#859592',shadow='#27393b';
  const wood=['#b47f59','#b48a68','#a87656','#c39971'];
  const metal=(x,y,z,w,h,d,c=steel)=>b.box(x,y,z,w,h,d,c,0,'metal');
  b.box(0,.026,0,1.117,.104,.514,'#918d80');
  metal(0,.137,0,.99,.127,.433);
  metal(0,.19,0,1.204,.066,.52,shadow);
  metal(0,.686,0,.151,1.017,.529);
  metal(0,.435,.214,.182,.074,.05);
  metal(0,.99,.265,.092,.136,.013,steelLight);
  b.oval(0,.99,.279,.043,.062,.007,'#b5ae96');
  b.oval(0,.99,.288,.031,.048,.009,'#17262a');
  metal(0,1.1,.269,.081,.028,.017,shadow);
  b.sign(0,.539,.272,.064,.603,'大连理工大学爱卫会','#f4ecce',null,0,'kai');
  for(const s of [-1,1]){
    const x=.337*s;
    metal(s*.578,.676,-.194,.043,1.002,.061);
    metal(x,.536,-.006,.503,.636,.49,shadow);
    metal(x,.545,.214,.49,.625,.071);
    metal(x,.551,.251,.438,.58,.013,shadow);
    for(let i=0;i<4;i++){
      const u=x+(i-1.5)*.103;
      b.box(u,.55,.258,.095,.568,.023,wood[i],0,'wood');
      b.box(u,.552,.268,.086,.562,.013,wood[i],0,'wood');
    }
    metal(x,.848,-.007,.522,.039,.511,rim);
    metal(x,.872,.003,.451,.014,.416,shadow);
    const lock=x-s*.184;
    b.oval(lock,.54,.277,.022,.022,.017,'#c1c4b0','metal');
    b.oval(lock,.54,.292,.009,.009,.004,shadow);
    const sign=s<0?'#67bec7':'#dfc260';
    metal(x,.675,.278,.158,.159,.01,steel);
    // Small contrasting separation symbols and lettering on the left/right
    // doors, with sufficient area to remain legible at pedestrian distances.
    if(s<0){
      const tri=[[-.046,.668],[0,.748],[.046,.668]];
      for(let i=0;i<3;i++){
        const [u,y]=tri[i],[v,h]=tri[(i+1)%3],p=[x+u,y,.286],q=[x+v,h,.286];
        b.beam(p,q,.016,.018,sign);
        b.face([[q[0],q[1],.299],[.68*q[0]+.32*p[0]-.16*(h-y),.68*h+.32*y+.16*(v-u),.299],
          [.68*q[0]+.32*p[0]+.16*(h-y),.68*h+.32*y-.16*(v-u),.299]],sign,'metal');
      }
    }else{
      b.face([[x-.049,.687,.286],[x,.746,.286],[x+.049,.687,.286],[x+.028,.671,.286],[x-.03,.671,.286]],sign,'metal');
      metal(x,.693,.288,.009,.049,.005,steel);
    }
    b.sign(x,.634,.287,.139,.036,s<0?'可回收物':'其他垃圾','#efe7c9');
  }
  b.beam([0,1.206,-.293],[0,1.156,.293],1.283,.046,steel);
  metal(0,1.163,.283,1.288,.009,.008,steelLight);
  metal(0,1.19,-.286,1.288,.013,.009,rim);
}
