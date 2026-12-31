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
// The first three profiles use a pedal frame, the last two a motor.
const cycleStyles=['city','step','rack','electric','helmet'];
function queueCycle(B,frame,style,color,blue=false,dock=''){
  // Sample the actual tyre contacts, not the ground below a raised stand.
  const kind=cycleStyles.indexOf(style),electric=kind>=3,half=electric?.519:.517;
  const back=frame.floor(0,-half),front=frame.floor(0,half);
  const base=(back+front)*.5;
  const loan=parkCycle(electric?frame.frame(0,0,0,base):frame,electric,blue,dock);
  loan.model=kind;loan.tint=color;
  const rows=B.cycleRows||(B.cycleRows=new Map());
  const key=kind+':'+Math.floor(frame.x/4)+':'+Math.floor(frame.z/4);
  if(!rows.has(key))rows.set(key,{kind,bays:[]});
  rows.get(key).bays.push({x:frame.x,y:frame.y+base,z:frame.z,yaw:frame.a,
    pitch:-Math.atan2(front-back,2*half),roll:0,stretch:1,color,loan});
}

// Protect level parking bays during the earlier residence and street
// planting passes. A change in a slope can relocate a tree or a bench
// into a bay and otherwise prevent every cycle in the row from appearing.
const blueBays=[
  ['西南门内侧',-118.27,143.446,-3.0367,6],['西南门北侧',-120,126,.105,5],['南门东侧',375.74,520.15,1.2362,3],
  ['北门内侧',272.74,-834.14,-2.9759,6],['新北门',-348.88,-725,3.1039,4],
  ['东门内侧',419.43,165.99,-1.5786,5],
  ['西山一舍与四舍',-530.53,-135.49,1.6775,5],['西山七舍西侧',-404,-102.27,-1.3438,5],
  ['西山生活区',-230.07,-36.26,0,4],['西山三十舍',-573.83,213.40,3.0079,5],
  ['北山宿舍区',55.67,-944.29,2.8527,5],['博留公寓',709.63,-277.68,1.4352,3],
  ['五史堂南侧',-480.31,-272.85,-1.4476,6],['中心食堂东侧',-446.02,16.38,-1.5296,6],
  ['在水一方',455.30,-697.94,2.0487,4],['第七食堂',336.78,-978.57,-.2349,5],
  ['第九食堂',-896.19,-1062.87,-1.7965,4],['第十食堂',-767.85,-952.69,2.9272,5],
  ['伯川南侧',32.67,283.25,-.976,3],['伯川东侧',64.57,254.04,-1.55,5],
  ['令希北侧',-875.98,-530.14,-1.6859,5],['悦读时光',-643.47,-217.11,-1.2332,4],
  ['第一教学馆',-75.04,-56.31,-3.1335,5],['第二教学馆',-126.34,-109.97,-1.5503,5],
  ['工程力学楼',-91.05,-203.84,-3.1169,5],['综合教学一号楼',-167.42,-311.75,-2.8594,5],
  ['综合教学二号楼',-772.66,-379.75,1.6489,5],['研教楼西侧',252.32,-727.17,-1.5844,5],
  ['未来学习中心',-179.41,8.82,-1.2142,4],['海宇楼',5.13,-136.1,.0227,4],
  ['刘长春体育馆北侧',314.02,135.33,.0065,5],['工程训练中心',439.32,58.95,-1.9274,4]
];
function reserveCyclePads(B){
  if(B.cyclePads)return;
  B.cyclePads=new Spatial(16);
  for(const [,x,z,yaw,count] of blueBays)
    markPoly(B.cyclePads,rectAt(x,z,count*.92+1.6,3.5,yaw));
}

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
  function bicycle(frame,color,variant,dock=''){
    // Keep the two wheel phases and the crank draw in the original local
    // random sequence, so the changed geometry cannot move other stations.
    rand();rand();rand();
    queueCycle(B,frame,cycleStyles[variant],color,!!dock,dock);
  }
  function ebike(frame,helmet=false,dock=''){
    queueCycle(B,frame,helmet?'helmet':'electric','#119be3',true,dock);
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
        bay.drape([p,q,r,s],j%2?'#a4aba7':'#a9afab','stone');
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
      [.965,.911,.874],[1.519,.896,.823],[2.052,.826,.733],[2.204,.695,.675]];
    const rings=profiles.map(([z,w,top])=>{
      top+=hood;
      return [[-w*.89,.21,z],[-w*.976,.306,z],[-w,.628+hood,z],[-w*.959,top-.043,z],
        [-w*.805,top,z],[w*.805,top,z],[w*.959,top-.043,z],[w,.628+hood,z],[w*.976,.306,z],[w*.89,.21,z]];
    });
    for(let i=1;i<rings.length;i++)for(let j=0;j<10;j++){
      const q=(j+1)%10;
      const a=rings[i-1],c=rings[i];
      if(j===4&&i>=5){
        // Crest the hood along two ridges that converge towards the emblem.
        const ridge=(r,t)=>[r[5][0]*t,r[5][1]+.014,r[5][2]];
        const l=i===5?a[4]:ridge(a,-.85),r=i===5?a[5]:ridge(a,.85);
        const u=ridge(c,-.85),v=ridge(c,.85);
        b.face(i===5?[l,c[4],u]:[a[4],c[4],u,l],color,'metal',2);
        b.face([l,u,v,r],color,'metal',2);
        b.face(i===5?[r,v,c[5]]:[r,v,c[5],a[5]],color,'metal',2);
        if(i===rings.length-1)b.face([c[4],c[5],v,u],color,'metal',2);
      }else b.face([a[j],c[j],c[q],a[q]],j===9?ink:color,'metal',2);
    }
    for(const idx of [0,rings.length-1]){
      const ring=rings[idx];for(let k=0;k<4;k++){
        const face=[ring[k],ring[k+1],ring[8-k],ring[9-k]];
        b.face(idx?face.reverse():face,color,'metal',2);
      }
    }
    // At long range retain the tyre silhouettes and shoulder line,
    // omitting the bonnet flutes and collapsing the lower sill fold.
    let previous;
    for(const k of [0,1,3,4,6,7]){
      const ring=[0,2,4,5,7,9].map(i=>rings[k][i].slice());
      for(const i of [2,3])ring[i][0]*=1.111;
      if(previous)for(let j=0;j<ring.length;j++){
        const q=(j+1)%ring.length;
        b.face([previous[j],ring[j],ring[q],previous[q]],j===5?ink:color,'metal',3,3);
      }
      if(k===0||k===7)b.face(k?ring.slice().reverse():ring,color,'metal',3,3);
      previous=ring;
    }
    // Each station is the meeting of the sill, side light, pillar and
    // double-curved roof. The two windscreens continue below the bonnet
    // and tailgate. No cylinders projected through the glass corners.
    // [longitudinal, eave, upper & lower edges of side glass]
    const sections=suv?[
      [-2.056,.788],[-1.863,1.217],[-1.716,1.503,1.091,1.091],
      [-1.542,1.567,1.439,1.029],[-1.224,1.594,1.497,1.005],
      [-.675,1.609,1.526,.974],[-.274,1.607,1.534,.955],
      [.113,1.596,1.518,.941],[.37,1.543,1.454,.936],
      [.737,1.289,1.186,.934],[.965,1.076,.94,.94],[1.214,.822]
    ]:[
      [-1.912,.748],[-1.637,.986],[-1.371,1.191,.992,.992],
      [-1.055,1.339,1.202,.934],[-.791,1.407,1.306,.91],
      [-.595,1.43,1.35,.9],[-.274,1.437,1.363,.89],
      [.113,1.427,1.351,.883],[.37,1.369,1.286,.877],
      [.737,1.151,1.062,.875],[.965,.978,.883,.883],[1.214,.763]
    ];
    // The four index lists use the same eaves. Distant silhouettes skip
    // alternate facets and collapse the panoramic panel into the roof.
    const lastRear=suv?3:4,front=8;
    for(const s of [-1,1]){
      const side=(points,col,lod=2)=>b.face(s>0?points:[points[0],...points.slice(1).reverse()],col,col===glass?'glass':'metal',lod);
      const profile=sections.map(([z,h,hi,lo],i)=>{
        const panel=y=>{
          const t=(y-.84-hood)/(.62+high-hood);
          return [s*(.8-.162*t+.031*t*(1-t)),y,z];
        };
        const end=i===0||i===sections.length-1;
        const eave=end?[s*.804,h,z]:panel(h);
        const foot=[s*(end?.748:.81),.64+hood,z];
        const bottom=hi?panel(lo):foot,top=hi===lo?bottom:panel(hi);
        const crown=(t,r)=>[eave[0]*t,h+r,z];
        const bow=crown(.943,.031),rail=crown(.69,.049),apex=crown(0,.055);
        if(hi){
          bottom.pane=[0,hi-lo,1];top.pane=[hi-lo,0,1];
        }
        if(i<=lastRear||i>=front){
          const axial=i>=front?z-sections[front][0]:sections[lastRear][0]-z;
          for(const q of [bow,rail,apex])q.pane=[abs(bow[0]-q[0]),axial,i>=front?2:3];
        }
        return {foot,bottom,top,eave,bow,rail,apex}
      });
      for(let i=1;i<profile.length;i++){
        const a=profile[i-1],d=profile[i];
        if(i===2)side([a.foot,a.eave,d.eave,d.bottom,d.foot],color);
        else if(i===11)side([d.eave,d.foot,a.foot,a.bottom,a.eave],color);
        else if(i===1)side([a.foot,a.eave,d.eave,d.foot],color);
        else{
          side([a.foot,a.bottom,d.bottom,d.foot],color);
          side(i===3?[a.bottom,d.top,d.bottom]:i===10?[a.bottom,a.top,d.bottom]:
            [a.bottom,a.top,d.top,d.bottom],glass);
          side([a.top,a.eave,d.eave,d.top],color);
        }
        const roof=(A,B,col,level,first=0)=>{
          const sheet=[a[A],a[B],d[B],d[A]];
          b.face(s>0?sheet:sheet.reverse(),col,col===glass?'glass':'metal',level,first)
        };
        const screen=i<=lastRear||i>front;
        roof('eave','bow',color,1);
        roof('bow','rail',screen?glass:color,1);
        roof('rail','apex',screen||i>lastRear+1&&i<front?glass:color,1);
        roof('eave','apex',screen?glass:color,2,2);
      }
      const contour=[0,2,lastRear,6,front,10,11];
      for(let j=1;j<contour.length;j++){
        const i=contour[j],a=profile[contour[j-1]],d=profile[i];
        const sheet=(points,mat,top=false)=>{
          b.face((s>0)!==top?points:points.reverse(),mat,mat===glass?'glass':'metal',3,3)
        };
        sheet([a.foot,a.eave,d.eave,d.foot],i<=2||i>10?color:glass);
        sheet([a.apex,a.eave,d.eave,d.apex],i<=lastRear||i>front?glass:color,true);
      }
      // A dark B-pillar beneath the bright belt trim. On wagons the
      // quarter window ends ahead of the slim luggage rail.
      const stile=(k,w)=>{
        const {bottom:a,top:d}=profile[k];
        const p=(q,x,t)=>[q[0]+s*x,q[1],q[2]+t*w];
        side([p(a,.003,-1),p(d,.003,-1),p(d,.003,1),p(a,.003,1)],dark);
        side([p(a,.005,-.16),p(d,.005,-.16),p(d,.005,-.07),p(a,.005,-.07)],steel,1);
      };
      stile(6,.048);
      if(suv){
        stile(4,.032);
        for(let k=4;k<=8;k++){
          const lift=(i,x,y)=>[s*x,sections[i][1]+y,sections[i][0]];
          const y=i=>i===3||i===8?.034:.087;
          side([lift(k-1,.537,.031),lift(k-1,.537,y(k-1)),lift(k,.537,y(k)),lift(k,.537,.031)],dark,1);
          side([lift(k-1,.541,y(k-1)),lift(k-1,.501,y(k-1)+.004),lift(k,.501,y(k)+.004),lift(k,.541,y(k))],chrome,1);
        }
      }
      const panel=(a,col,lod=2)=>b.face(a.map(([x,y,z])=>[s*x,y,z]),col,'metal',lod);
      for(const z of [-1.385,1.368]){
        b.wheel(s*.847,z,.326+high*.14);
        wheelArch(b,s,.922,z,.376+high*.14,suv?tyre:color);
      }
      for(const z of [-1.048,-.131]){
        // A dark handle cup and a pull that turns back into the door skin.
        const h=.748+hood;
        panel([[.895,h-.024,z-.08],[.896,h+.022,z-.061],[.896,h+.022,z+.079],[.895,h-.024,z+.064]],steel,0);
        const pull=[[.887,z-.083],[.921,z-.066],[.921,z+.06],[.887,z+.082]];
        for(let i=1;i<pull.length;i++){
          const [x,u]=pull[i-1],[X,v]=pull[i];
          panel([[x,h-.009,u],[x,h+.012,u],[X,h+.012,v],[X,h-.009,v]],chrome,1);
          panel([[x,h+.012,u],[x-.011,h+.016,u],[X-.011,h+.016,v],[X,h+.012,v]],chrome,0);
        }
      }
      panel([[.903,.245,-1.01],[.911,.327,-.967],[.911,.327,.96],[.903,.245,1.008]],dark,3);
      panel([[.883,.34,-.989],[.911,.327,-.967],[.911,.327,.96],[.883,.34,.98]],steel,2);
      panel([[.88,.216,-1.01],[.903,.245,-1.01],[.903,.245,1.008],[.88,.216,1.008]],ink,2);
      line(b,[s*.758,.872+hood,.794],[s*.934,.954+hood,.787],.031,ink);
      // Rounded mirror shell, lower gasket and inset return glass.
      const shell=[[.868,.933],[.903,.916],[1.019,.922],[1.055,.943],[1.062,.993],
        [1.04,1.023],[.937,1.034],[.882,1.012],[.861,.976]];
      const rim=(k,z)=>shell.map(([x,y])=>[s*(.959+k*(x-.959)),.97+hood+k*(y-.97),z]);
      const backRim=rim(1,.714),lip=rim(.816,.71),nose=rim(.91,.812),cap=rim(.58,.857);
      for(let i=0;i<shell.length;i++){
        const j=(i+1)%shell.length;
        const bridge=(a,c,col,level)=>b.face([a[i],a[j],c[j],c[i]],col,'metal',level);
        bridge(backRim,nose,i<3?dark:color,2);
        bridge(nose,cap,i<3?ink:color,2);
        bridge(backRim,lip,dark,1);
      }
      b.face(cap,color,'metal',2);
      b.face(lip,'#617985','glass',1);
      panel([[.92,.954+hood,.859],[1,.954+hood,.859],[1,.962+hood,.859],[.92,.962+hood,.859]],chrome,0);
      // Twin blades lie against the bowed lower windscreen.
      const wiper=(x,t)=>{
        const z=.965+.249*t;
        const low=sections[10][1],high=sections[11][1];
        return [s*x,low*(1-t)+high*t+.067-.023*(x/.66)**2,z]
      };
      for(const [x,t,u,v,w] of [[.066,.46,.61,.552,.012],[.47,.694,.338,.48,.009]]){
        b.face([wiper(x,t-3*w),wiper(x,t+3*w),wiper(u,v+3*w),wiper(u,v-3*w)],ink,'metal',0);
      }
      // Fold the lenses round the wing. Both projectors share one cover
      // instead of intersecting the fascia with eight small ellipsoids.
      const lamp=(a,col,level=3,finish='metal')=>b.face(a.map(([x,y,z])=>[s*x,y+hood,z]),col,finish,level);
      lamp([[.298,.653,2.21],[.592,.673,2.213],[.697,.647,2.208],[.674,.523,2.208],[.362,.515,2.21]],dark);
      lamp([[.307,.647,2.219],[.59,.667,2.221],[.682,.641,2.216],[.667,.535,2.217],[.369,.526,2.218]],'#2f424d',3,'projector');
      lamp([[.692,.647,2.212],[.824,.651,2.07],[.824,.572,2.07],[.693,.523,2.212]],ink);
      lamp([[.692,.647,2.212],[.693,.523,2.212],[.668,.525,2.213],[.683,.64,2.216]],dark,2);
      lamp([[.334,.638,2.224],[.595,.66,2.223],[.596,.671,2.223],[.318,.649,2.224]],'#fcf6d9',2);
      lamp([[.595,.66,2.223],[.694,.636,2.216],[.698,.647,2.216],[.596,.671,2.223]],'#fcf6d9',2);
      lamp([[.694,.636,2.216],[.821,.64,2.08],[.821,.652,2.08],[.698,.647,2.216]],'#fcf6d9',2);
      lamp([[.707,.625,2.208],[.798,.625,2.11],[.79,.615,2.12],[.706,.611,2.208]],orange,1);
      lamp([[.704,.546,2.207],[.821,.587,2.08],[.821,.578,2.08],[.704,.536,2.207]],steel,1);
      lamp([[.37,.522,2.222],[.667,.532,2.219],[.667,.54,2.219],[.37,.531,2.222]],'#a7afb4',1);
      // Lipped corner intakes and a folded return below the fog lights.
      panel([[.448,.302,2.211],[.488,.416,2.213],[.679,.428,2.212],[.628,.302,2.211]],ink);
      panel([[.475,.314,2.218],[.496,.401,2.22],[.653,.409,2.219],[.624,.314,2.218]],dark,1);
      panel([[.48,.322,2.225],[.486,.337,2.225],[.625,.34,2.224],[.639,.32,2.224]],chrome,1);
      panel([[.64,.312,2.224],[.673,.416,2.217],[.678,.431,2.217],[.649,.318,2.224]],steel,0);
      // A thin rolled edge around the two-chamber tail light. Wrap
      // the outer lens round the flank before the wheel opening.
      const tail=(qs,col,level=2)=>panel(qs.map(([x,y,z])=>[x,y+.67*hood,-z]),col,level);
      const red='#b4363e',bordo='#671c29';
      tail([[.261,.642,2.227],[.616,.679,2.227],[.713,.663,2.227],[.712,.548,2.227],[.365,.539,2.227]],bordo);
      tail([[.28,.637,2.232],[.616,.67,2.232],[.712,.656,2.232],[.713,.555,2.232],[.369,.548,2.232]],red,3);
      tail([[.707,.663,2.231],[.836,.683,2.102],[.838,.6,2.102],[.707,.544,2.231]],bordo);
      tail([[.711,.656,2.232],[.841,.673,2.11],[.843,.608,2.11],[.712,.555,2.232]],red);
      tail([[.841,.673,2.11],[.86,.69,1.97],[.862,.627,1.968],[.843,.608,2.11]],red);
      tail([[.732,.599,2.218],[.796,.608,2.159],[.796,.595,2.159],[.732,.587,2.218]],orange,1);
      tail([[.379,.566,2.237],[.516,.569,2.237],[.516,.581,2.237],[.366,.579,2.237]],chrome,1);
      tail([[.048,.615,2.243],[.288,.626,2.234],[.324,.604,2.232],[.048,.596,2.243]],steel,1);
      tail([[.01,.625,2.244],[.27,.642,2.235],[.303,.63,2.235],[.01,.608,2.244]],chrome,2);
      // Diffuser and brightwork sit on the curved bumper, rather than
      // cutting a rectangular hole through the rear panel.
      panel([[.365,.245,-2.233],[.452,.322,-2.24],[.694,.348,-2.228],[.699,.306,-2.228],[.655,.238,-2.228]],ink,2);
      panel([[.406,.256,-2.241],[.473,.313,-2.245],[.66,.331,-2.234],[.623,.261,-2.234]],steel,1);
      panel([[.439,.265,-2.247],[.485,.302,-2.248],[.644,.316,-2.238],[.615,.269,-2.24]],dark,1);
      panel([[.476,.35,-2.231],[.68,.376,-2.231],[.672,.359,-2.231],[.476,.338,-2.231]],'#9e343d',1);
      panel([[.694,.348,-2.228],[.832,.393,-2.111],[.82,.306,-2.111],[.699,.306,-2.228]],ink,2);
      panel([[.699,.306,-2.228],[.82,.306,-2.111],[.77,.235,-2.111],[.655,.238,-2.228]],ink,2);
    }
    const grille=(w,y,z,W,Y,Z,col,lod=3)=>b.face([[-w,y,z],[w,y,z],[W,Y,Z],[-W,Y,Z]],col,'metal',lod);
    grille(.372,.286,2.211,.435,.337,2.212,ink);
    grille(.435,.337,2.212,.33,.533+hood,2.213,ink);
    grille(.375,.3,2.215,.419,.345,2.221,dark,2);
    grille(.419,.345,2.221,.317,.523+hood,2.218,dark,2);
    grille(.632,.243,2.217,.661,.29,2.214,dark);
    grille(.613,.272,2.221,.623,.282,2.218,steel,1);
    for(let i=0;i<5;i++){
      const u=i/4,w=.395-.079*u,y=.335+u*(.166+hood);
      grille(w,y,2.227,w-.002,y+.007,2.221,steel,1);
      grille(w,y,2.227,w-.002,y-.009,2.223,ink,0);
    }
    for(const dir of [-1,1]){
      const plate=(x,y,d)=>[x,y,dir>0?2.234+d:-2.232-d];
      const strip=(w,y,h,z,col,level,finish='metal')=>
        b.face([plate(-w,y,z),plate(w,y,z),plate(w,y+h,z),plate(-w,y+h,z)],col,finish,level);
      strip(.212,.355,.149,0,ink,2);
      strip(.202,.369,.12,.004,'#c2cccc',2);
      strip(.199,.372,.114,.007,suv?'#67a686':'#347697',3,'plate');
      for(const dx of [-.168,.168]){
        b.face([plate(dx-.006,.477,.01),plate(dx+.006,.477,.01),
          plate(dx+.006,.467,.01),plate(dx-.006,.467,.01)],steel,'metal',0);
      }
    }
    for(const s of [-1,1]){
      const inset=(x,y,z)=>[s*x,y+hood,z];
      b.face([inset(.307,.651,2.212),inset(.051,.629,2.212),inset(.054,.573,2.212),inset(.341,.573,2.212)],ink,'metal',2);
      b.face([inset(.323,.647,2.216),inset(.046,.629,2.216),inset(.046,.617,2.216),inset(.33,.635,2.216)],chrome,'metal',2);
      b.face([inset(.325,.524,2.218),[s*.424,.342,2.218],[s*.44,.336,2.216],inset(.333,.523,2.216)],steel,'metal',1);
    }
    grille(.623,.236,-2.228,.411,.321,-2.234,ink);
    grille(.478,.319,-2.251,.512,.334,-2.247,steel,1);
    grille(.367,.247,-2.239,.417,.309,-2.241,dark,1);
    for(let i=-2;i<=2;i++)b.face([[i*.121-.004,.238,-2.249],[i*.121+.004,.238,-2.249],
      [i*.115+.004,.301,-2.244],[i*.115-.004,.301,-2.244]],steel,'metal',0);
    const emblem=(r,z)=>Array.from({length:10},(_,i)=>{
      const a=i*PI/5;return [.061*r*cos(a),.616+hood*.67+.046*r*sin(a),z]
    });
    b.face(emblem(1,-2.247),steel,'metal',1);
    b.face(emblem(.818,-2.249),dark,'metal',1);
    const badge=(r,z)=>Array.from({length:12},(_,i)=>{
      const a=i*PI/6;return [r*.063*cos(a),.607+hood+r*.052*sin(a),z]
    });
    const edge=badge(1,2.215),lip=badge(.817,2.229);
    for(let i=0;i<edge.length;i++){
      const j=(i+1)%edge.length;
      b.face([edge[i],edge[j],lip[j],lip[i]],'#a7afb4','metal',0);
    }
    b.face(lip,dark,'metal',0);
    b.face(edge,steel,'metal',1,1);
    // Twin silver crests over a wave in a recessed enamel badge.
    for(const z of [-2.252,2.233]){
      const y=z<0?.616+hood*.67:.607+hood;
      const emblem=(x,h)=>[x,y+h,z];
      const mark=[[-.034,-.007],[-.012,.016],[.002,.002],[.013,.011],[.033,-.008]];
      for(let i=1;i<mark.length;i++){
        const [x,h]=mark[i-1],[u,t]=mark[i];
        b.face([emblem(x,h),emblem(u,t),emblem(u,t+.009),emblem(x,h+.009)],chrome,'metal',0);
      }
      b.face([emblem(-.032,-.01),emblem(.033,-.01),emblem(.007,-.023),emblem(-.018,-.018)],chrome,'metal',0);
    }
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
    const plate=(y,z,w,h,col)=>b.face([[-w,y-h,z],[w,y-h,z],[w,y+h,z],[-w,y+h,z]],col,'plate',2);
    plate(.592,-2.801,.173,.0615,'#79b477');
    b.box(0,.61,2.766,.987,.214,.032,ink,0,'metal');
    for(let j=0;j<4;j++)b.box(0,.528+.056*j,2.789,.943,.014,.012,chrome,0,'metal');
    b.oval(0,.609,2.811,.079,.056,.015,chrome);
    b.box(0,.363,2.747,.433,.158,.05,ink,0,'metal');
    plate(.361,2.792,.176,.0645,'#68b672');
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
      // The grade is independent of the parking angle. Summing components
      // made the cars north of the graduate building snap flat on a diagonal.
      if(hypot(sx,sz)>.19||abs(base)>.151)base=sx=sz=0;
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
  reserveCyclePads(B);
  B.placeBlueBikes=()=>{
    delete B.placeBlueBikes;
    delete B.cyclePads;
    const before=forcedLOD;
    try{
      forcedLOD=2;
      for(const item of blueBays)blueRow(...item);
      // Add these last so the new pedal cycles never reshuffle the
      // existing campus parking, colours or numbered shared-bike pool.
      for(const [i,{frame,color}] of (B.gradCycles||[]).entries()){
        // The same four-metre bins used across campus also isolate the
        // small entrance stand from the west row behind the doors.
        bicycle(frame,color,i%3);
        stats.bicycles++;
      }
      delete B.gradCycles;
    }finally{forcedLOD=before}
    if(B.cycleRows?.size){
      const pool=cycleStyles.map((style,i)=>({
        name:i<3?'自行车':'共享电动车',geometry:twoWheeler(style)
      }));
      B.studentCycles=pool.map(({geometry},i)=>i===0||i===2||i===3?studentCycle(geometry,i===3):null);
      placeParkedRows(B.cycleRows,pool,vehicleMat,true);
      // The avatar fitter reads these same immutable components once,
      // when a profile is first borrowed. No second model is tessellated.
      B.cycleModels=pool.map(b=>b.geometry);
      delete B.cycleRows;
    }
    if(typeof parkedCycles!=='undefined'){
      const pool=stats.pool={bluePedal:0,blueElectric:0,pedal:0};
      for(const c of parkedCycles)pool[c.electric?'blueElectric':c.blue?'bluePedal':'pedal']++;
    }
  };
  yield .97;
  B.mobility=stats;
  const vehicleMat=buildTraffic(B,familyCar,shuttle,palette,parkedRows);
  B.cycleMaterial=vehicleMat;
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
  function vertex(a,b,color,finish,pane){
    const tag=finish==='plate'?18:finish==='glass'?glassTag:finish==='projector'?(glassTag===6?13:12):color===bodyColor?1:(tags.get(color)||0);
    p.push(a.x,a.y,a.z);n.push(b.x,b.y,b.z);c.push(...rgb(color),tag);
    if(pane)axle.push(...pane,0);
    else if(tag===4&&glassTag===6)axle.push(0,.065*.67,0,0);
    else axle.push(...wheel);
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
      if(list===trim||list===mid&&glassTag!==7)band(list,tread,bead,step);
      else{band(list,tread,shoulder,step);band(list,shoulder,bead,step)}
      if(list===idx||list===trim&&glassTag===7){band(list,lip,edge);band(list,edge,inner)}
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
    face(points,color,finish,lastLevel=this.arch?2:3,firstLevel=0){
      const ids=[];
      const [a,b,d]=points.map(q=>new T.Vector3(...q));
      vec.crossVectors(b.sub(a),d.sub(a)).normalize();
      // Weld adjacent facets of a rolled panel. Keep the hard edges at
      // sills and bumpers, the glass seals and each alternate skin apart.
      const smooth=!this.arch&&(color===bodyColor||finish==='glass'||color==='#e4dfc7');
      for(const q of points){
        const id=p.length/3;
        if(smooth){
          let list=panels.get(q);
          if(!list)panels.set(q,list=[]);
          const joint=list.find(f=>f.color===color&&f.firstLevel===firstLevel&&f.axis.dot(vec)>.61);
          if(joint){
            joint.sum.add(vec);
            ids.push(joint.id);
            continue
          }
          list.push({id,color,firstLevel,axis:vec.clone(),sum:vec.clone()});
        }
        ids.push(id);
        // Collapsed windscreens no longer have separate corner rails.
        // Interpolating their distances across the whole glass would
        // draw a triangular patch of rubber on the pane.
        vertex(point.set(...q),vec,color,finish,finish==='glass'&&!firstLevel?q.pane:null);
      }
      for(let i=2;i<ids.length;i++){
        if(firstLevel===0)idx.push(ids[0],ids[i-1],ids[i]);
        if(firstLevel<=1&&lastLevel>=1)trim.push(ids[0],ids[i-1],ids[i]);
        if(firstLevel<=2&&lastLevel>=2)mid.push(ids[0],ids[i-1],ids[i]);
        if(lastLevel>=3)far.push(ids[0],ids[i-1],ids[i]);
      }
    },
    sign(x,y,z,w,h,text,color){
      this.face([[-w/2,y-h/2,z],[w/2,y-h/2,z],[w/2,y+h/2,z],[-w/2,y+h/2,z]],color);
    }
  };
  draw(builder);
  for(const list of panels.values())for(const f of list)f.sum.normalize().toArray(n,f.id*3);
  const result=flatGeom(p,n,c,null,idx);
  result.setAttribute('axle',new T.Float32BufferAttribute(axle,4));
  result.userData.detail=[trim,mid,far];
  return result;
}

// Sweep the tyre bead, folded apron, enamel pressings and stays in
// millimetres. Each ring specifies the last distance band
// which needs it. All four bands reuse the same positions and normals.
function twoWheeler(style){
  const p=[],c=[],axle=[],index=[[],[],[],[]];
  const paint=1,chrome=10,rubber=9;
  const trim='#b3b6b1',rim='#cacabd',iron='#384148',tread='#303136',seat='#29262b';
  const glaze='#e3ded3',shade='#151e24';
  const coarse=[1,2,2,4],body=[1,2,2,3];
  let hub=null;
  function vertex([x,y,z],color,tag){
    const id=p.length/3;
    p.push(x*.001,y*.001,z*.001);
    c.push(...rgb(color),tag);
    if(hub)axle.push(...hub);else axle.push(0,0,0,0);
    return id;
  }
  function sweep(n,steps,tag,rows,sample,arc=TAU){
    const closed=arc===TAU;
    const frames=rows.map(([end,color,...args])=>{
      const ring=[];
      // The entire first or last section can contract to a single pole.
      for(let i=0;i<(closed?n:n+1);i++){
        const a=i*arc/n,q=sample(sin(a),cos(a),...args);
        const k=vertex(q,color,tag);
        ring.push(k);
        if(q[3])break;
      }
      return {ring,end};
    });
    for(let l=0;l<steps.length;l++){
      const out=index[l],stride=steps[l];
      let before,previous;
      for(let k=0;k<frames.length;k++){
        const {ring,end}=frames[k],step=Array.isArray(stride)?stride[k]:stride;
        if(l>end||!step)continue;
        // Adjacent rings can meet at unequal angular intervals. Join
        // whichever edge comes next, or both on a shared meridian.
        if(before)for(let i=0,j=0;i<n||j<n;){
          const a=before[closed?i%n:i]??before[0],u=ring[closed?j%n:j]??ring[0];
          const nextI=i+previous,nextJ=j+step;
          let b=a;
          if(nextI<=nextJ){
            b=before[closed?nextI%n:nextI]??before[0];i=nextI;
            if(a!==b)out.push(a,b,u)
          }
          if(nextJ<=nextI){
            const v=ring[closed?nextJ%n:nextJ]??ring[0];j=nextJ;
            if(u!==v)out.push(u,b,v)
          }
        }
        before=ring;previous=step;
      }
    }
  }
  // Turned parts. Keep the collars, bevels and grips on one axis,
  // including when the handlebar is swept back on the opposite side.
  function turn(a,b,n,steps,tag,rows){
    const axis=V3(...b).sub(V3(...a));
    const side=axis.clone().cross(abs(axis.y/axis.length())>.9?V3(1,0,0):V3(0,1,0)).normalize();
    const up=side.clone().cross(axis).normalize();
    sweep(n,steps,tag,rows,(s,t,u,r)=>[
      a[0]+axis.x*u+r*(side.x*s+up.x*t),
      a[1]+axis.y*u+r*(side.y*s+up.y*t),
      a[2]+axis.z*u+r*(side.z*s+up.z*t),!r]);
  }
  function bar(a,b,r,color,level=1,tag=0,n=6,capped=false){
    const rows=[[level,color,0,r],[level,color,1,r]];
    if(capped){rows.unshift([0,color,0,0]);rows.push([0,color,1,0]);}
    turn(a,b,n,[1,2,2,2].slice(0,level+1),tag,rows);
  }
  // Superellipses preserve the shoulders of a pressed shell, even when
  // represented by only a few vertices on the opposite side of the road.
  const round=(v,e)=>Math.sign(v)*pow(abs(v),e);
  function shell(n,steps,tag,rows,e=.7){
    sweep(n,steps,tag,rows,(s,t,y,z,w,d)=>[w*round(s,e),y,z+d*round(t,e),!w]);
  }
  function lens(n,steps,tag,rows,x,y,e=1){
    sweep(n,steps,tag,rows,(s,t,z,w,h)=>[x-w*round(s,e),y+h*round(t,e),z,!w]);
  }
  function scooter(){
    for(const z of [-579,579]){
      // Both sidewalls roll into the tread. Keep the tangent contact at
      // the foot of the tyre in every band, including the cheapest one.
      hub=[.001,.261,z*.001,1/.26];
      function wheel(s,t,x,r){return [x,261+r*t,z+r*s,!r]}
      sweep(24,[1,2,3,4],rubber,[
        [3,tread,-45,171],[0,tread,-57,208],[1,tread,-49,245],[3,tread,-28,260],
        [3,tread,28,260],[1,tread,49,245],[0,tread,57,208],[3,tread,45,171]
      ],wheel);
      for(const side of [-1,1]){
        const rows=[[3,iron,68,0],[0,trim,69,41],[1,iron,59,64],[1,shade,45,68],
          [1,iron,41,144],[0,rim,54,153],[3,trim,52,174]];
        if(side===1)rows.reverse();
        sweep(24,[1,2,3,4],chrome,rows,(s,t,x,r)=>wheel(s,t,x*side,r));
        // Five tapered spokes, slightly swept back towards the hub.
        for(let i=0;i<5;i++){
          const pt=(r,d,x)=>[side*x,261+r*cos(i*TAU/5+d),z+r*sin(i*TAU/5+d)];
          const q=[pt(60,0,56),pt(147,.22,51),pt(147,.38,51),pt(59,.42,56)];
          if(side<0)q.reverse();
          const [a,b,u,v]=q.map(p=>vertex(p,trim,chrome));
          index[0].push(a,b,u,u,v,a);
        }
      }
      hub=null;
    }
    // Rubber floor runner, folded lower sill, curved battery compartment.
    shell(12,body,paint,[[3,glaze,214,24,0,0],[3,glaze,228,24,147,348],
      [1,glaze,247,24,183,352],[3,glaze,306,24,195,355]],.45);
    shell(12,body,0,[[3,iron,302,26,194,354],[0,shade,321,26,193,353],
      [3,iron,329,26,169,326],[3,iron,330,26,0,0]],.45);
    shell(16,coarse,paint,[[3,glaze,259,-223,0,0],[3,glaze,297,-228,168,149],
      [1,glaze,437,-241,201,168],[3,glaze,527,-347,221,356],
      [0,glaze,565,-348,222,386],[1,glaze,612,-345,219,378],[3,glaze,664,-306,195,356],[3,glaze,675,-306,0,0]]);
    // Piping and a rounded, slightly dished vinyl saddle.
    sweep(20,[1,2,4,5],0,[[3,shade,653,0],[3,iron,662,.953],
      [0,trim,672,.974],[1,seat,679,1],[3,seat,718,1],
      [1,'#453b36',753,.921],[3,'#423935',771,.731],[3,'#453b36',768,0]],
      (s,t,y,r)=>[r*212*round(s,.87)*(1-.227*t),y-r*t*17,-287+342*r*t,!r]);
    shell(12,body,paint,[[3,glaze,231,299,0,0],[3,glaze,263,280,165,112],
      [1,glaze,371,301,194,96],[1,glaze,542,333,223,91],[3,glaze,797,391,214,92],
      [0,glaze,847,398,185,91],[3,glaze,958,414,94,74],[3,glaze,992,414,0,0]],.49);
    // Front mudguard, turned edge and twin telescoping fork legs.
    sweep(12,[1,2,3],paint,[[2,glaze,-91,285],[0,glaze,-88,302],[2,glaze,-54,311],
      [1,glaze,54,311],[0,glaze,88,302],[2,glaze,91,285]],
      (s,t,x,r)=>[x,261+r*(t*cos(.95)+s*sin(.95)),579+r*(s*cos(.95)-t*sin(.95))],1.92);
    bar([-112,542,471],[112,542,471],19,iron,1);
    for(const s of [-1,1]){
      bar([79*s,261,579],[123*s,613,381],23,trim,2,chrome);
      bar([79*s,261,-579],[123*s,526,-396],24,trim,2,chrome);
      bar([78*s,251,579],[104*s,441,478],31,iron,2,0,8,true);
      bar([64*s,261,579],[105*s,261,579],18,trim,0,chrome,8,true);
      bar([77*s,261,-579],[94*s,278,-264],32,iron,1);
      bar([156*s,327,-3],[161*s,327,257],5,shade,0);
      // Hinged centre stand, sloped steel uprights and foot pads.
      bar([103*s,263,-178],[142*s,14,-229],14,iron);
      bar([143*s,14,-259],[143*s,14,-187],14,shade,1,0,6,true);
      bar([214*s,574,-491],[227*s,578,-353],6,trim,0,chrome,6,true);
      bar([227*s,578,-357],[201*s,583,-165],6,trim,0,chrome,6,true);
    }
    // Handlebar nacelle, inset main lamp, raised glass and rear reflector.
    shell(16,coarse,paint,[[3,glaze,926,406,0,0],[3,glaze,959,404,114,93],
      [1,glaze,1026,406,188,103],[3,glaze,1092,401,175,94],
      [1,glaze,1111,401,143,83],[3,glaze,1125,414,0,0]]);
    lens(16,[1,2,2],chrome,[[2,iron,438,126,82],[0,trim,506,123,81],[2,rim,522,116,77]],0,1044,.77);
    lens(16,[1,2,2],14,[[2,shade,522,116,77],[1,'#8b9499',526,106,66],
      [2,'#fff6db',531,98,60],[0,'#cad8da',544,73,44],[2,'#fcf8ee',551,0,0]],0,1044,.77);
    lens(12,[1,2,3],8,[[2,'#ef5a32',-771,0,0],[2,'#cb3830',-763,86,32],
      [1,'#942f2a',-751,111,49],[2,shade,-680,119,63]],0,587,.7);
    // A recessed gauge under the small rain hood, angled to the rider.
    const gauge=(s,t,z,w,h)=>[s*w,1079+h*t,z+h*t*.641,!w];
    sweep(16,[1,2],0,[[1,trim,285,110,48],[1,iron,314,117,56],[1,shade,366,109,51]],gauge);
    sweep(16,[1,2],16,[[1,'#353c42',277,0,0],[1,iron,285,104,44],[1,shade,285,110,48]],gauge);
    for(const s of [-1,1]){
      lens(8,[1,2],8,[[1,iron,433,27,18],[1,'#ffac49',472,24,16],[1,'#ffdea3',486,0,0]],s*157,787);
      // The grips sweep back towards the seat. Each lever starts on its
      // own collar. The thin double bend of the stalk supports the mirror.
      const at=(x,y,z)=>[x*s,y,z];
      bar(at(103,1044,398),at(299,1037,319),21,iron,2,chrome);
      bar(at(216,1039,351),at(245,1038,339),34,shade,1);
      bar(at(242,1038,340),at(344,1034,299),26,'#2d2827',2,0,8);
      bar(at(341,1034,300),at(351,1033,296),23,trim,1,chrome,8,true);
      bar(at(219,1044,367),at(244,1036,401),8,trim,0,chrome);
      bar(at(242,1036,401),at(344,1022,371),7,trim,0,chrome,6,true);
      bar(at(214,1047,365),at(221,1146,418),9,shade);
      bar(at(220,1139,415),at(292,1237,424),8,iron);
      lens(12,[1,2],0,[[1,shade,406,65,44],[0,iron,422,70,48],
        [1,iron,438,60,43],[1,iron,456,0,0]],s*289,1239,.76);
      lens(12,[1,2],15,[[1,'#8098a6',402,0,0],[1,'#d9e3dc',406,58,38]],s*289,1239,.76);
    }
    // A shallow wire basket with a rolled lip and pierced sides. Its
    // outer frame holds the silhouette at medium detail.
    shell(12,[1,2,2],0,[[2,shade,729,602,0,0],[2,iron,738,602,141,103],
      [2,iron,777,602,149,108],[1,shade,782,602,137,96],[2,shade,759,602,0,0]],.42);
    shell(12,[1,2,2],0,[[2,iron,899,611,171,128],[2,iron,917,611,171,128],
      [2,'#667173',919,611,160,117],[2,iron,899,611,160,117],[2,iron,899,611,171,128]],.42);
    shell(16,[1,2],0,[[1,iron,828,607,158,116],[1,iron,835,607,158,116]],.42);
    for(const s of [-1,1])bar([69*s,754,385],[69*s,764,563],12,iron,1);
    for(let k=0;k<16;k++){
      const a=k*TAU/16,u=round(sin(a),.42),v=round(cos(a),.42);
      bar([144*u,764,602+104*v],[166*u,907,611+123*v],4.5,iron,k%2?0:2,0,k%2?4:6);
    }
  }
  // Record component boundaries while the wheel, fork and deck are
  // still separate. They can later be attached to the rider's bones.
  const parts=[];
  const part=name=>parts.push({name,base:p.length/3,first:index[0].length});
  const electric=style==='electric'||style==='helmet';
  const lamp='#ffedb7',white='#fcf8ed',gold='#f6a02a',ink='#19232a',vinyl='#39363a';
  const low=[1,2,3,3],fine=[1,2,4,4];
  function panel(q,color,tag=0,level=0,side=0){
    // Roadside paint is two-sided. The skinned rider uses back-face
    // culling, so side flashes must actually face the outside.
    if(side){
      const [a,b,d]=q;
      if(side*((b[1]-a[1])*(d[2]-a[2])-(b[2]-a[2])*(d[1]-a[1]))<0)q.reverse();
    }
    const ids=q.map(v=>vertex(v,color,tag));
    for(let j=0;j<=level;j++){
      for(let k=2;k<ids.length;k++)index[j].push(ids[0],ids[k-1],ids[k]);
    }
  }
  // A continuous tyre shoulder, followed by a turned steel bead. Keep
  // an angular sample at the ground in every resolution. Coordinates
  // relative to the axle also drive the rubber channels in the shader.
  function wheels(side){
    part(side<0?'rear':'front');
    const y=electric?213:320,z=(electric?519:517)*side;
    const R=y-1,W=electric?43:23,r=electric?159:280;
    const wheel=(s,t,x,d)=>[x,y+d*t,z+d*s,!d];
    const pt=(x,d,a)=>wheel(sin(a),cos(a),x,d);
    hub=[.001,y*.001,z*.001,1000/R];
    // At medium distance keep all 32 tangent samples. Stitch them
    // directly to the 16-sided bead. This removes a visible rolling
    // wobble without spending any more triangles on a parked row.
    sweep(32,[1,[2,0,0,1,1,0,0,2],2,2],rubber,[
      [3,tread,-W*.72,r],[0,tread,-W,(r+R)*.5],[1,tread,-W*.88,R-9],
      [3,tread,-W*.47,R],[3,tread,W*.47,R],[1,tread,W*.88,R-9],
      [0,tread,W,(r+R)*.5],[3,tread,W*.72,r]
    ],wheel);
    const w=W*.79,h=electric?21:12;
    sweep(32,[1,2,2],chrome,[
      [2,rim,w,r+3],[2,iron,w*.75,r-h],[2,iron,-w*.75,r-h],[2,rim,-w,r+3]
    ],wheel);
    if(electric){
      // Five satin-edged cast spokes emerge from the sealed motor.
      sweep(16,fine,paint,[[3,white,-58,0],[1,white,-58,44],[3,white,-44,72],
        [3,white,44,72],[1,white,58,44],[3,white,58,0]],wheel);
      for(let i=0;i<5;i++){
        const a=i*TAU/5+.19;
        for(const s of [-1,1]){
          const q=[pt(37*s,68,a),pt(23*s,146,a+.24),pt(23*s,146,a+.49),pt(37*s,68,a+.49)];
          panel(q,glaze,paint,2,s);
          panel([pt(38*s,73,a+.083),pt(26*s,143,a+.27),
            pt(26*s,143,a+.322),pt(38*s,73,a+.18)],rim,chrome,0,s);
        }
        panel([pt(-37,68,a),pt(-23,146,a+.24),pt(23,146,a+.24),pt(37,68,a)],ink,0,1);
        panel([pt(-23,146,a+.49),pt(-37,68,a+.49),pt(37,68,a+.49),pt(23,146,a+.49)],trim,chrome,1);
      }
      bar([-72,y,z],[72,y,z],41,iron,0,chrome,10,true);
    }else{
      // Tangentially laced spokes alternate hub flanges. Each is a
      // narrow ribbon, with real openings rather than an opaque disc.
      const phase=style==='city'?.28:style==='step'?1.52:2.04;
      for(let j=0;j<24;j++){
        const s=j%2?1:-1,a=j*TAU/24+side*phase,b=a+(j%4<2?.96:-.96);
        panel([pt(s*36,21,b-.065),pt(0,271,a-.005),pt(0,271,a+.005),
          pt(s*36,21,b+.065)],trim,chrome,j%2?0:1,s);
      }
      bar([-58,y,z],[58,y,z],17,trim,2,chrome,8);
      const a=side*phase+.33;
      for(const s of [-1,1]){
        bar([s*32,y,z],[s*38,y,z],27,iron,0,chrome,8,true);
        panel([pt(s*8,215,a-.153),pt(s*8,240,a-.14),
          pt(s*8,240,a+.14),pt(s*8,215,a+.153)],gold,8,1,s);
      }
    }
    hub=null;
    part(side<0?'backFender':'mudguard');
    // The fender rolls round the arc of the tyre, with the longer tail
    // facing the road spray. A lip turns down over each sidewall.
    const start=side<0?-1.35:-1.13,guard=(s,t,x,d)=>[x,y+d*(t*cos(start)-s*sin(start)),z+d*(s*cos(start)+t*sin(start))];
    const wing=electric?61:34;
    sweep(16,[1,2,4],paint,[[2,glaze,-wing,R+13],[0,glaze,-wing*.88,R+22],
      [1,glaze,-wing*.52,R+27],[1,glaze,wing*.52,R+27],[0,glaze,wing*.88,R+22],[2,glaze,wing,R+13]],
      guard,side<0?2.42:2.02);
  }
  // The lever pivots just inboard of the grip. Ferrules, cable ends
  // and the bell disappear with the finest handlebar trim.
  function controls(){
    part('controls');
    const y=electric?1042:1028,z=electric?279:313;
    for(const s of [-1,1]){
      const pt=(x,h,v)=>[s*x,y+h,z+v];
      bar(pt(0,-17,0),pt(142,2,-17),15,trim,3,chrome,8);
      const a=pt(134,1,-16),b=pt(319,-10,-67);
      bar(a,pt(188,-2,-31),15,trim,2,chrome,8);
      turn(a,b,12,[1,3,4,4],0,[[2,ink,.179,15],[0,iron,.188,26],[2,ink,.21,28],
        [0,ink,.31,28],[0,trim,.323,23],[3,vinyl,.349,22],[0,seat,.887,22],[0,trim,.893,23],[1,seat,.918,23],
        [3,ink,.97,22],[0,iron,.994,18],[2,ink,1,0]]);
      bar(pt(181,0,-26),pt(191,-8,17),10,iron);
      bar(pt(191,-8,17),pt(248,-17,6),6,rim,1,chrome);
      bar(pt(246,-17,6),pt(299,-22,-13),6,rim,0,chrome,6,true);
      bar(pt(295,-22,-12),pt(308,-22,-12),8,trim,0,chrome,6,true);
      // A brake hose bows down to the steering head.
      let end=pt(189,-6,10);
      for(let j=1;j<=5;j++){
        const u=j/5,t=1-u;
        const next=pt(189*t*t+167*t*u,-6*t*t-386*t*u-197*u*u,10*t*t+231*t*u+36*u*u);
        bar(end,next,3,ink,0,0,4);
        end=next;
      }
    }
    bar([-117,y, z-11],[-117,y+28,z-11],12,ink,0);
    sweep(12,[1,2],chrome,[[1,iron,20,26],[0,rim,28,26],[1,trim,43,19],[1,trim,48,0]],
      (s,t,h,r)=>[-117+s*r,y+h,z-11+t*r,!r]);
  }
  function basket(){
    part('basket');
    const y=electric?641:728,z=electric?536:515;
    const tag=style==='step'?paint:0;
    // A hollow tub on e-bikes, an open wire basket on pedals. The top
    // lip and the base have separate inner returns visible from above.
    const high=electric?206:169,H=electric?111:34;
    shell(12,low,tag,[[3,ink,y-7,z,0,0],[3,iron,y,z,128,104],
      [0,iron,y+14,z,145,116],[3,ink,y+H,z,155,126],
      [2,'#5e6b6e',y+H+3,z,145,116],[2,ink,y+13,z,135,106],[2,shade,y+13,z,0,0]],.45);
    const top=y+high;
    shell(12,low,0,[[2,ink,top-14,z,164,138],[0,iron,top-5,z,171,144],
      [2,iron,top+4,z,168,142],[0,'#586466',top+7,z,155,128],
      [2,ink,top-14,z,155,128],[0,ink,top-14,z,164,138]],.44);
    if(!electric)shell(16,[1,2],tag,[[1,iron,y+91,z,155,126],[1,iron,y+98,z,155,126]],.45);
    for(let k=0;k<24;k++){
      const a=k*TAU/24,u=round(sin(a),.45),v=round(cos(a),.45);
      bar([u*151,y+H-7,z+v*121],[u*161,top,z+v*134],electric?6:4,iron,
        k%3?0:2,tag,k%3?4:6);
    }
    for(const s of [-1,1]){
      bar([0,y-5,359],[s*84,y-4,z+38],10,ink,2);
      bar([s*49,y-4,z+81],[s*(electric?31:16),electric?564:639,electric?386:356],9,trim,0,chrome);
    }
    const center=y+(electric?62:69);
    lens(12,[1,2,3],paint,[[2,glaze,z+106,86,32],[2,glaze,z+131,91,33],
      [1,glaze,z+135,83,28],[2,glaze,z+136,0,0]],0,center,.41);
    lens(8,[1,2],8,[[1,trim,z+136,57,13],[1,white,z+139,50,11],
      [1,white,z+139,0,0]],0,center,.49);
    if(style==='helmet'){
      shell(20,[1,2,4,5],17,[[3,white,759,525,112,106],[0,white,798,526,127,118],
        [3,white,855,528,133,119],[1,white,887,528,127,114],[3,white,927,528,99,87],
        [0,white,944,528,65,59],[3,white,952,528,0,0]],.951);
      shell(16,[1],0,[[1,ink,764,524,114,109],[0,ink,772,519,125,123],
        [1,ink,782,525,123,114]],.86);
    }
  }
  // The saddle is pinched at the nose and gently hollowed at the crown.
  function cushion(){
    part('seat');
    const y=electric?695:872,z=electric?-323:-187;
    const w=electric?151:92,d=electric?228:148,h=electric?62:36;
    sweep(16,[1,2,4,4],0,[[3,ink,-.91,0],[3,shade,-.78,.89],[1,vinyl,-.61,.964],
      [0,'#968676',-.54,.982],[0,seat,-.48,.987],[2,seat,.31,1],
      [3,vinyl,.88,.876],[1,'#494448',1,.52],[3,vinyl,.88,0]],
      (s,t,k,r)=>[s*w*r*(1-(electric?.2:.483)*t),y+k*h-12*r*t,z+d*r*t,!r]);
    lens(12,[1,3,3],8,[[2,'#f4975b',z-d-12,0,0],[2,'#ea3833',z-d-8,64,21],
      [1,'#a01c1f',z-d+5,76,27],[2,ink,z-d+45,82,29]],0,y-h-.5,.63);
    lens(12,[1,3],0,[[2,ink,z-d+1,79,28],[2,iron,z-d+36,86,39],
      [1,ink,z-d+84,68,31],[2,ink,z-d+87,0,0]],0,y-h-.5,.66);
  }
  function motor(){
    part('deck');
    // The floor runner and hollow step leading up to the battery.
    shell(12,low,0,[[3,ink,129,10,0,0],[3,shade,145,9,106,258],
      [1,iron,214,14,124,287],[3,ink,266,15,129,294],
      [1,'#445255',276,14,120,286],[3,iron,277,12,0,0]],.4);
    for(let j=0;j<6;j++)bar([-101,278,-91+48*j],[101,278,-91+48*j],5,'#525a5e',0);
    part('frame');
    // The matte apron and the painted battery share a shoulder. Matching
    // this seam in all four bands prevents a dark notch in the side panel.
    shell(16,fine,0,[[3,ink,159,-204,0,0],[3,ink,182,-207,103,82],
      [1,iron,253,-217,112,116],[2,ink,365,-227,109,121],
      [0,iron,394,-242,112,116],[3,shade,404,-243,110,112]],.49);
    shell(16,fine,paint,[[3,glaze,404,-243,110,112],[0,glaze,417,-246,115,119],
      [1,glaze,477,-297,127,179],[2,glaze,542,-317,131,205],
      [1,glaze,611,-317,131,209],[3,glaze,654,-316,123,198],[3,glaze,662,-316,0,0]],.49);
    // Tapered stems, fork brace, twin sleeves and swingarms.
    bar([0,218,222],[0,461,407],63,ink,3,0,8);
    part('fork');
    turn([0,423,419],[0,927,307],12,low,paint,[[3,glaze,0,43],[1,glaze,.12,55],
      [2,glaze,.37,47],[3,glaze,.959,47],[0,glaze,.993,44],[1,glaze,1,32]]);
    turn([0,918,309],[0,1026,279],12,[1,3,4,4],chrome,[[3,ink,0,35],[0,iron,.09,40],
      [1,iron,.21,41],[0,trim,.25,39],[3,iron,.31,35],[3,iron,1,35]]);
    bar([-72,483,405],[72,483,405],27,iron,2,0,8);
    part('frame');
    bar([-91,605,-549],[91,605,-549],14,iron,1,0,6,true);
    for(const s of [-1,1]){
      const at=(x,y,z)=>[s*x,y,z];
      part('fork');
      turn(at(73,193,527),at(72,487,403),12,[1,3,4,4],chrome,[
        [0,iron,0,0],[3,ink,.02,28],[1,ink,.485,28],[0,rim,.505,29],
        [1,trim,.549,28],[2,iron,.557,17],[3,rim,1,17]]);
      part('frame');
      bar(at(71,213,-519),at(78,223,-162),28,iron,2,0,8);
      bar(at(72,213,-518),at(113,480,-404),16,trim,2,chrome);
      bar(at(85,287,-486),at(109,458,-413),25,ink,1,0,8);
      for(const e of [-1,1]){
        part(e<0?'frame':'fork');
        bar(at(68,213,519*e),at(108,213,519*e),16,rim,0,chrome,6,true);
      }
      part('frame');
      bar(at(89,550,-481),at(89,605,-549),13,iron,1);
      bar(at(53,434,-536),at(56,479,-423),13,ink,1);
      bar(at(55,213,-519),at(55,350,-707),6,trim,0,chrome);
      panel([at(132,582,-382),at(132,589,-302),at(130,610,-186),
        at(132,602,-316)],white,8,1,s);
      // Two white facets form the maker's lightning bolt.
      panel([at(132,576,-290),at(132,520,-351),at(132,520,-309)],white,8,1,s);
      panel([at(132,533,-324),at(132,533,-278),at(130,478,-338)],white,8,1,s);
      part('fork');
      lens(8,[1],8,[[1,iron,443,15,21],[1,gold,460,15,21],[1,lamp,468,0,0]],s*74,397);
    }
    part('stand');
    bar([86,241,-212],[184,12,-294],11,iron,1);
    bar([185,12,-324],[184,12,-267],12,seat,0,0,6,true);
    part('frame');
    lens(8,[1,2],0,[[1,'#309385',-574,0,0],[1,'#279189',-574,62,29],
      [1,ink,-565,66,33],[1,ink,-481,60,31]],0,512,.48);
    panel([[-48,505,-575],[48,505,-575],[48,516,-575],[-48,516,-575]].reverse(),white);
    part('fork');
    // Shaped lamp pod tucked under the basket and a rubber seal.
    lens(12,low,0,[[2,ink,489,0,0],[1,iron,543,56,36],
      [2,iron,616,84,45],[1,ink,643,78,41]],0,603,.74);
    lens(12,[1,3],chrome,[[2,iron,638,79,42],[1,rim,652,78,42],
      [2,trim,657,69,36]],0,603,.74);
    lens(12,low,14,[[2,trim,657,69,36],[1,white,665,62,31],[2,lamp,674,0,0]],0,603,.74);
    // Clip-on console tilted towards the rider.
    shell(12,[1,2,3],0,[[2,shade,991,286,0,0],[2,ink,1006,285,69,51],
      [1,iron,1042,274,81,68],[2,ink,1069,274,73,58],[2,ink,1070,274,0,0]],.57);
    const dash=(s,t,y,w,d)=>[w*round(s,.53),y+.215*d*round(t,.53),274+d*round(t,.53),!w];
    sweep(12,[1],chrome,[[1,ink,1053,65,54],[1,trim,1082,61,49]],dash);
    sweep(12,[1],8,[[1,ink,1082,61,49],[0,'#26404c',1084,52,40],[1,shade,1084,0,0]],dash);
    for(let i=-2;i<=2;i++){
      const x=13*i;
      panel([[x-4,1082,257],[x+4,1082,257],[x+4,1088,284],[x-4,1088,284]].reverse(),i===2?iron:'#8bdab3');
    }
    panel([[-27,1090,294],[28,1090,294],[28,1091,298],[-27,1091,298]].reverse(),trim,8);
  }
  function pedal(){
    part('frame');
    const crank=[0,318,-16],crown=[0,664,348],seatPost=[0,712,-158];
    bar(crank,seatPost,21,glaze,3,paint,10);
    bar(crank,crown,25,glaze,3,paint,10);
    if(style==='rack')bar(seatPost,[0,723,333],18,glaze,2,paint);
    else bar([0,444,-62],[0,709,336],15,glaze,2,paint);
    bar([0,652,-136],[0,877,-218],15,rim,2,chrome,8);
    bar([0,696,-155],[0,732,-166],24,ink,1,0,10,true);
    part('fork');
    turn([0,621,366],[0,847,291],12,low,paint,[[3,glaze,0,25],[0,glaze,.1,31],
      [2,glaze,.16,27],[3,glaze,.95,26],[0,glaze,.98,25],[1,glaze,1,15]]);
    bar([0,822,299],[0,1016,269],17,trim,3,chrome,8);
    turn([0,1009,250],[0,1012,339],12,[1,2,3],chrome,[[2,iron,0,0],[1,iron,.03,17],
      [2,trim,.18,23],[2,iron,.69,27],[1,iron,.91,23],[2,iron,1,0]]);
    bar([-44,645,357],[44,645,357],18,iron,2);
    part('drive');
    bar([-77,318,-16],[77,318,-16],21,iron,2,chrome,10,true);
    bar([-41,308,-131],[-161,13,-223],10,iron,1);
    bar([-161,13,-237],[-161,13,-197],12,ink,0,0,6,true);
    const phase=style==='city'?.82:style==='rack'?3.37:1.98;
    // Steel chain ring, chainguard, crank arms and reflectors.
    part('sprocket');
    sweep(16,[1,2,4],chrome,[[2,iron,39,0],[1,shade,40,51],[2,trim,40,78],[0,ink,52,78],
      [2,iron,59,77],[0,rim,60,61],[1,iron,60,54],[2,shade,61,0]],
      (s,t,x,r)=>[x,318+r*t,-16+r*s,!r]);
    for(const s of [-1,1]){
      const at=(x,y,z)=>[x*s,y,z];
      part('fork');
      bar(at(54,320,517),at(42,648,355),12,glaze,3,paint,8);
      part('frame');
      bar(at(54,320,-517),at(29,703,-157),10,glaze,3,paint);
      bar(at(54,320,-517),at(34,318,-16),11,glaze,2,paint);
      part('fork');
      bar(at(51,320,517),at(73,320,517),14,trim,1,chrome,6,true);
      part('frame');
      bar(at(51,320,-517),at(73,320,-517),14,trim,1,chrome,6,true);
      part('drive');
      bar([51,318+s*78,-16],[51,320+s*23,-517],5,iron,1);
      const y=318+s*147*cos(phase),z=-16+s*147*sin(phase);
      bar(at(68,318,-16),at(68,y,z),12,trim,2,chrome,8);
      bar(at(71,318,-16),at(84,318,-16),11,trim,0,chrome,6,true);
      bar(at(60,y,z),at(133,y,z),7,iron,1,chrome);
      sweep(8,[1,2],0,[[1,ink,-12,0],[1,iron,-10,1],[1,ink,12,1],[1,ink,12,0]],
        (u,v,h,r)=>[s*115+42*r*round(u,.34),y+h,z+35*r*round(v,.34),!r]);
      panel([at(89,y-5,z+36),at(143,y-5,z+36),at(143,y+6,z+36),at(89,y+6,z+36)],gold,8);
      part('carrier');
      bar(at(54,324,-517),at(41,702,-554),6,trim,1,chrome);
    }
    if(style==='rack'){
      // A folded carrier with two cross bars and a return at the seat.
      for(const s of [-1,1]){
        bar([68*s,321,-517],[76*s,718,-669],8,trim,2,chrome);
        bar([74*s,718,-701],[74*s,718,-285],10,trim,2,chrome);
        bar([74*s,718,-285],[0,727,-164],8,trim,1,chrome);
        bar([-74,718,-494+s*204],[74,718,-494+s*204],9,trim,1,chrome);
        bar([-74,718,-494+s*71],[74,718,-494+s*71],7,trim,1,chrome);
      }
    }
    // Rear wheel lock, white release tab and the seat clamp.
    shell(12,[1,2,3],0,[[2,ink,668,-538,0,0],[2,iron,675,-533,46,71],
      [0,iron,726,-526,50,65],[2,ink,748,-511,46,58],[2,ink,751,-513,0,0]],.49);
    shell(8,[1,2],0,[[1,rim,746,-506,38,34],[1,white,755,-506,36,33],[1,white,755,-506,0,0]],.57);
    part('lamp');
    lens(12,[1,2],chrome,[[1,ink,325,0,0],[1,iron,367,42,32],[1,rim,389,40,29]],0,942,.86);
    lens(12,[1,2],8,[[1,iron,389,40,29],[0,trim,394,34,25],[1,lamp,400,0,0]],0,942,.86);
    bar([0,939,270],[0,938,346],12,ink,1);
  }
  if(style==='scooter')scooter();
  else{
    wheels(-1);wheels(1);
    controls();cushion();
    if(style!=='rack')basket();
    if(electric)motor();else pedal();
  }
  const result=flatGeom(p,null,c,null,index[0]);
  result.userData.parts=parts;
  result.computeVertexNormals();
  result.setAttribute('axle',new T.Float32BufferAttribute(axle,4));
  result.userData.detail=index.slice(1);
  return result;
}

// Bind the parked sections to the student rig. One immutable vertex
// buffer per profile serves all views, including reflections. A moving
// front assembly turns as a unit about the steering head, not the hub.
function studentCycle(shared,electric){
  const {position:p,finish}=shared.attributes,parts=shared.userData.parts;
  const points=p.clone(),axle=shared.attributes.axle.clone(),skip=new Uint8Array(p.count);
  const radius=electric?.219:.336,half=electric?.514:.555,pivot=electric?.424:.386;
  const ratio=radius/(electric?.212:.319),base=electric?.519:.517;
  const ramp=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
  for(let j=0;j<parts.length;j++){
    const {name,base:first}=parts[j],end=parts[j+1]?.base??p.count;
    if(name==='stand'||name==='drive'){skip.fill(1,first,end);continue}
    const steers=['fork','controls','basket','mudguard','lamp'].includes(name);
    for(let i=first;i<end;i++){
      let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      if(name==='front'||name==='rear'){
        const side=name==='front'?1:-1;
        y=radius+(y-axle.getY(i))*ratio;
        z=side*half+(z-axle.getZ(i))*ratio;
        axle.setXYZW(i,.001,radius,side*half,1/radius);
      }else if(name==='mudguard'||name==='backFender'){
        const side=name==='mudguard'?1:-1;
        z=(z-side*base)*ratio+side*half;
        y=radius+(y-(electric?.213:.32))*ratio;
      }else if(name==='controls'){
        // Map the centres of the rubber grips to the existing hand IK.
        // Keep the brake levers and cable ends in this same frame.
        const u=Math.abs(x)-.25;
        x*=electric?.864:.828;
        const cable=Math.max(0,Math.min(1,(y-(electric?.845:.831))/.163));
        y+=cable*((electric?-.043:.018)+.059*u)-(1-cable)*.012;
        z+=cable*((electric?.033:.189)+.096*u)-(1-cable)*(electric?.014:.026);
      }else if(name==='sprocket'){
        x+=.02;y=.312+(y-.318)*1.083;z=-.03+(z+.016)*1.083;
      }else if(name==='seat'){
        y-=electric?.016:.022;
        z+=electric?.028:-.025;
      }else if(name==='basket'){
        if(!electric){z+=.108;y+=.007}
      }else if(name==='lamp'){
        z+=.118;y+=.019;
      }else if(electric){
        const post=ramp((y-.789)/.221);
        y+=name==='deck'?.0205:.006*(1-post)-.043*post;
        z=z*half/base+.023*post;
      }else{
        const middle=1-ramp(Math.abs(z)/base),post=ramp((y-.38)/.46),stem=ramp((y-.779)/.226);
        z=z*half/base-.013*middle+(z>0?.12*stem:0);
        y+=.016-.022*middle-.032*post+(z>0?.046*stem:0);
      }
      points.setXYZ(i,x,y,z);
      if(steers)axle.setW(i,-pivot);
    }
  }
  // Every part owns complete triangles, including the coarser indices.
  const levels=[shared.index.array,...shared.userData.detail].map(index=>{
    const g=new T.BufferGeometry();
    g.setAttribute('position',points);g.setAttribute('finish',finish);g.setAttribute('axle',axle);
    const triangles=new Uint16Array(index.length);
    let n=0;
    for(const id of index)if(!skip[id])triangles[n++]=id;
    g.setIndex(new T.BufferAttribute(triangles.subarray(0,n),1));
    return g
  });
  levels[0].computeVertexNormals();
  for(let i=1;i<levels.length;i++)levels[i].setAttribute('normal',levels[0].attributes.normal);
  return levels;
}


// Stationary bays reuse the same GPU vertex buffers as the road fleet.
// Each small cluster can be culled independently in the street and mirror
// passes. Negative brake selects the unoccupied, unlit cabin in the shader.
function placeParkedRows(rows,bodies,material,loans=false){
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
    mesh.name='停放的'+bodies[kind].name;
    const batch=loans?{cycleRef:{attr:mesh.instanceMatrix}}:null;
    if(loans){mesh.userData.poolKind=kind;mesh.userData.borrowable=true}
    else mesh.userData.parked=kind;
    for(let i=0;i<bays.length;i++){
      const b=bays[i];
      rotation.set(b.pitch,b.yaw,b.roll,'YXZ');
      transform.makeRotationFromEuler(rotation).scale(scale.set(1,1,b.stretch)).setPosition(b.x,b.y,b.z);
      mesh.setMatrixAt(i,transform);
      if(loans)cycleRange(batch,i*16,16,true,b.loan);
      mesh.setColorAt(i,new T.Color(b.color||'#eeeeea').convertLinearToSRGB());
    }
    staticItem(mesh,loans||kind===3?2:1);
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
  // The LED board and anonymous campus passes share one small atlas.
  const board=document.createElement('canvas');board.width=256;board.height=80;
  const pen=board.getContext('2d');
  pen.textAlign='center';pen.textBaseline='middle';
  pen.fillStyle='#fff';pen.font='bold 26px sans-serif';
  for(const [i,ch] of [...'DUT·0123456789'].entries())pen.fillText(ch,i*18+11,65,16);
  pen.fillStyle='#ff4b29';pen.font='bold 44px sans-serif';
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
      tyre=axle.xyz;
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
          if(axle.z>0.){
            // Bikes steer about the stem. Negative motion.w is the
            // fork offset. Cars still turn around the axle itself.
            float lead=min(0.,motion.w);
            p.z-=lead;p.xz=spin(p.xz,-motion.y);p.z+=lead;
            n.xz=spin(n.xz,-motion.y);
          }
        }
        p+=axle.xyz;
      }else if(axle.w<0.){
        // The rigid fork, levers, basket and headlight share this pivot.
        p.z+=axle.w;p.xz=spin(p.xz,-motion.y);p.z-=axle.w;
        n.xz=spin(n.xz,-motion.y);
      }else n.z*=inverseLength*inverseLength;
      pt=p;vP=(instanceMatrix*vec4(p,1.)).xyz;vN=mat3(instanceMatrix)*n;
      tint=finish;brake=motion.z;cover=max(0.,motion.w);sight=(vP-cameraPosition)*mat3(instanceMatrix);
      sight.z*=inverseLength*inverseLength;
      float coat=floor(finish.a*255.+.5);
      if(coat==1.||coat==17.)tint.rgb=instanceColor;
      else if(coat==18.){
        // Never key a moving vehicle by its changing position or draw slot.
        float seed=motion.z<0.?dot(instanceMatrix[3].xz,vec2(.2137,.1371)):
          dot(instanceColor,vec3(5.714,7.397,11.573));
        tyre.x=floor(fract(seed)*1000.)+.5;
      }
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
          float h=p.y-gradeOf(field);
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
      vec3 base=tint.rgb;
      if(tag==17.){
        // Reflective stripe and recessed cooling slots following the
        // helmet shell. Fade the inlay before it can alias in a long shot.
        vec2 uv=vec2(abs(pt.x),pt.z-.528);
        float aa=clamp(fwidth(uv.x)+fwidth(uv.y),.0006,.012);
        float contour=uv.x-.4*uv.y*uv.y;
        float stripe=1.-smoothstep(.019-aa,.019+aa,contour);
        float edge=1.-smoothstep(.001,.002+aa,abs(contour-.025));
        base=mix(vec3(.976,.959,.909),base,stripe+.6*edge);
        if(pt.y>.85){
          vec2 slot=vec2(uv.x-.062+.147*uv.y,uv.y+.006);
          slot.y=max(0.,abs(slot.y)-.035);
          float r=length(slot);
          float cut=1.-smoothstep(.009-aa,.009+aa,r);
          float lip=1.-smoothstep(0.,.003+aa,abs(r-.0115));
          base=mix(base,vec3(.094,.126,.159),.91*cut+.23*lip);
        }
      }
      vec3 c=illuminate(base,n,vP,sh,.74+.23*smoothstep(0.,.63,pt.y));
      float roof=smoothstep(0.,.82,cover);
      if(cover>0.){
        float fill=(.409+.234*max(0.,n.y)+.36*(cover-.90))*(.754+.246*smoothstep(.04,.66,pt.y));
        c=mix(c,tint.rgb*vec3(.91,.955,.972)*fill,roof);
      }
      float dist=length(vP-cameraPosition);
      if(tag==1.||tag==2.||tag==6.||tag==7.||tag==8.||tag==15.||tag==16.||tag==17.){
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
        if(tag==15.){
          // Convex handlebar mirrors share the roadside reflection field.
          c=mix(c,env*vec3(.82,.931,.986),.84);
        }else if(tag==16.){
          vec2 q=vec2(pt.x/.103,(pt.y-1.079)/.044);
          float r=length(q),aa=clamp(fwidth(r),.016,.56);
          float d=1.-smoothstep(.914-aa,.984+aa,r);
          float sector=abs(fract(atan(q.x,q.y+.002)*3.81972)-.5);
          float tick=(1.-smoothstep(.059,.104+aa,sector))*smoothstep(.626,.717,r)*step(-.347,q.y);
          float needle=(1.-smoothstep(.008,.035+aa,abs(q.y+q.x*.27)))*step(0.,q.x)*(1.-smoothstep(.58,.68,r));
          vec3 dial=mix(vec3(.066,.109,.12),vec3(.856,.87,.756),tick);
          dial=mix(dial,vec3(.982,.451,.162),needle);
          dial=mix(dial,vec3(.556,.597,.542),1.-smoothstep(.052,.106+aa,r));
          vec2 cell=abs(vec2(fract(q.x*9.)-.5,q.y+.512));
          float mark=max(max(abs(q.x)-.305,cell.x*.22-.069),cell.y-.073);
          dial=mix(dial,vec3(.406,.632,.586),1.-smoothstep(-aa,aa,mark));
          c=mix(c,dial*(1.-.72*uNight)+env*.18,d*(1.-smoothstep(.21,.45,aa)));
        }else if(tag==1.||tag==8.||tag==17.){
          // Clear coat over pigmented paint, slightly wetter at the belt.
          float coat=.058+.408*f+.045*uWeather.x*(1.-roof);
          c=mix(c,env,coat*(.72+.28*smoothstep(.216,.735,pt.y)));
          if(tag==1.&&dist<15.&&uLow<.5&&uReflection<.5&&pt.z< -2.219){
            // Rolled lip of the recessed luggage lid.
            vec2 q=vec2(abs(pt.x)-.29-.074*smoothstep(.419,.56,pt.y),.35-pt.y);
            float seam=length(max(vec2(0.),q+.027))+min(max(q.x,q.y)+.027,0.)-.027;
            float aa=clamp(fwidth(seam),.001,.027);
            float line=1.-smoothstep(.001,.002+aa,abs(seam));
            float roll=1.-smoothstep(.004,.017+aa,abs(seam-.009));
            float close=(1.-smoothstep(8.,15.,dist))*(1.-smoothstep(.53,.561,pt.y));
            c*=1.+close*(.132*roll-.65*line*.005/(.005+aa));
          }else if(tag==1.&&dist<15.&&uLow<.5&&uReflection<.5&&abs(pt.x)>.799){
            // Millimetre-wide shut lines follow the rocker and rear wheel
            // arch. Their coverage fades evenly across sub-pixel widths.
            float near=1.-smoothstep(8.,15.,dist);
            float y=pt.y,z=pt.z;
            float lower=.359+.032*pow(min(1.,abs(z)*1.03),4.);
            float rear=-.984-.223*smoothstep(.54,.837,y);
            float front=1.002-.048*smoothstep(.373,.731,y);
            float side=max(rear-z,z-front);
            float door=max(side,lower-y);
            float join=max(abs(z+.264-.028*(y-.44)),lower-y);
            float seam=min(abs(door),join);
            float pixel=clamp(fwidth(seam),.001,.032);
            float line=(1.-smoothstep(.002,.0035+pixel,seam))*.005/(.005+pixel);
            float ridge=smoothstep(.523,.633,y)*(1.-smoothstep(.634,.667,y));
            c*=1.+near*(.076*ridge-.78*line);
          }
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
          // Axle coordinates are free on body panels. Here the first two
          // components measure the distance to the window gaskets.
          if(tyre.z>0.&&dist<21.&&uReflection<.5){
            float near=1.-smoothstep(12.,21.,dist);
            float edge=min(tyre.x,tyre.y),pixel=clamp(fwidth(edge)*.5,.0006,.024);
            float seal=1.-smoothstep(.024-pixel,.024+pixel,edge);
            c=mix(c,vec3(.026,.031,.041)+.072*env,seal*near);
            if(tyre.z<1.5){
              float width=tyre.x<tyre.y?.008:.004;
              float trim=1.-smoothstep(width-pixel,width+pixel,abs(edge-.009));
              c=mix(c,vec3(.452,.494,.516)*(.91-.71*uNight)+env*.404,trim*near);
            }else if(tyre.z<2.5){
              // Rain sensor and rear-view mirror under the tinted strip.
              vec2 frame=vec2(abs(pt.x),tyre.y);
              float stem=max(frame.x-.029,frame.y-.135);
              float d=length(max(vec2(0.),abs(vec2(pt.x,frame.y-.137))-vec2(.093,.023)))-.019;
              float mirror=1.-smoothstep(-pixel,pixel,min(d,stem));
              c=mix(c,vec3(.039,.048,.055)+env*.149,near*mirror*.768);
            }else if(uLow<.5){
              float line=(pt.y-top)*24.;
              float dx=clamp(fwidth(line),.008,1.);
              float wire=(1.-smoothstep(0.,.009+dx,abs(fract(line)-.5)))*.042/(.035+dx);
              c=mix(c,vec3(.538,.321,.18)*(1.-.83*uNight),.61*wire*(1.-smoothstep(.17,.51,dx))*(1.-seal));
            }
          }
        }
        c+=uDirect*sh*pow(max(0.,dot(uSun,ref)),97.)*.37*(1.-uNight)*(1.-roof);
      }else if(tag==12.||tag==13.||tag==14.){
        // A projector and a ribbed reflector under one glass cover.
        vec2 q=vec2(abs(pt.x)-.584,pt.y-(tag==13.?.657:.592))/vec2(.056,.049);
        if(tag==14.)q=pt.y>.8?vec2(pt.x,pt.y-1.044)/vec2(.051,.05):
          vec2(pt.x,pt.y-.603)/vec2(.031,.025);
        float r=length(q);
        float aa=clamp(fwidth(r),.026,.68);
        float iris=1.-smoothstep(.739-aa,.761+aa,r);
        float ring=1.-smoothstep(.94-aa,.993+aa,r);
        float light=brake<0.?0.:.13+.87*max(uNight,smoothstep(0.,.61,cover));
        vec3 chrome=mix(vec3(.156,.19,.208),vec3(.685,.74,.763),smoothstep(-.65,.72,-q.y));
        vec3 optic=mix(vec3(.077,.128,.165),vec3(.321,.44,.514),smoothstep(-.256,.713,q.y));
        float spot=1.-smoothstep(.068,.201+aa,length((q-vec2(.061,.337))*vec2(.387,1.)));
        float reflector=max(abs(q.y)-.734,abs(q.x+2.56-q.y*.211)-1.096);
        if(tag==14.){
          vec2 d=abs(q)/vec2(2.15,1.388);
          reflector=length(d*d)-1.;
          optic=mix(optic,vec3(.286,.396,.47),.19);
        }
        float rib=abs(fract((q.x-q.y*.24)*1.64)-.5);
        float blade=.38+.397*smoothstep(.023,.47,rib)*(1.-smoothstep(.15,.43,aa));
        vec3 lit=vec3(1.,.984,.849);
        if(tag==14.){
          // The lens sits inside a continuous cream bezel.
          float edge=1.-smoothstep(.026,.066+aa,abs(reflector+.141));
          blade=mix(blade,1.32,edge);
        }
        c=mix(c,mix(chrome*blade*(1.-.68*uNight),lit,.89*light),1.-smoothstep(-aa,aa,reflector));
        c=mix(c,chrome*(1.-.68*uNight),ring);
        c=mix(c,mix(optic*(1.-.63*uNight)+.46*spot,lit,light),iris);
        c+=vec3(.084,.116,.132)*max(0.,q.y)*(1.-.75*uNight);
      }else if(tag==18.&&dist<19.&&uReflection<.5){
        // Campus passes use an invented DUT prefix and three digits.
        // A single atlas lookup per pixel also serves the route display.
        bool bus=abs(pt.z)>2.5;
        vec2 size=bus?(pt.z>0.?vec2(.352,.129):vec2(.346,.123)):vec2(.398,.114);
        float h=bus?(pt.z>0.?.361:.592):.429;
        vec2 uv=vec2(pt.x*sign(pt.z),pt.y-h)/size;
        float u=uv.x*7.8+3.5,slot=floor(u);
        float code=slot;
        if(slot>=4.){
          float place=slot<5.?100.:slot<6.?10.:1.;
          code=4.+mod(floor(tyre.x/place),10.);
        }
        vec2 samplePos=vec2(11.+18.*code+(fract(u)-.5)*18.,16.+uv.y*33.);
        // Gradients must follow the continuous plate, not the
        // discontinuity between glyphs on the atlas.
        #if __VERSION__ >= 300
        vec2 paper=uv*vec2(140.4/256.,33./80.);
        float ink=textureGrad(board,samplePos/vec2(256.,80.),dFdx(paper),dFdy(paper)).a;
        #else
        float ink=texture2D(board,samplePos/vec2(256.,80.)).a;
        #endif
        ink*=(1.-smoothstep(.432,.496,abs(fract(u)-.5)))*step(0.,u)*(1.-step(7.,u))*(1.-smoothstep(.398,.472,abs(uv.y)));
        float px=clamp(fwidth(uv.y),.001,.25);
        float legible=(1.-smoothstep(.104,.233,px))*(1.-smoothstep(12.,19.,dist));
        bool green=tint.r>.32;
        float sky=.54+.32*sh+.09*n.y;
        if(bus&&pt.z>0.&&uv.x<-.24)c=vec3(.893,.726,.278)*sky*(1.-.74*uNight);
        vec3 text=green?vec3(.027,.069,.081):vec3(.972,.987,.953);
        c=mix(c,text*sky*(1.-.71*uNight),ink*legible);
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
        vec2 uv=vec2(abs(pt.x),pt.y-tyre.y);
        vec2 lens=coach?(uv-vec2(.782,.742))/vec2(.0685,.1815):
          vec2((uv.x-.492)/.193,(uv.y-.602-.071*(uv.x-.492))/.055);
        float edge=max(abs(lens.x),abs(lens.y));
        float band=smoothstep(.23,.55,edge)*(1.-smoothstep(.74,1.,edge));
        if(!coach&&dist<18.&&uLow<.5&&uReflection<.5){
          // Two folded light guides under the fluted polycarbonate.
          float localY=lens.y;
          float arc=localY-.415+.295*smoothstep(.472,.706,uv.x);
          float d=min(abs(arc),abs(arc+.407)+.52*smoothstep(.21,.88,-lens.x));
          float aa=clamp(fwidth(arc)*.5,.01,.48),near=1.-smoothstep(10.,18.,dist);
          float strip=1.-smoothstep(.078-aa,.118+aa,d);
          float rib=uv.x*86.-localY*.37;
          float facet=smoothstep(.079,.441,abs(fract(rib)-.5));
          c*=1.+near*(.139*(facet-.55)*(1.-smoothstep(.14,.57,fwidth(rib)))-.21);
          float gleam=smoothstep(.389,.925,localY)*(.69+.31*n.y);
          c+=(vec3(.239,.042,.013)*strip+vec3(.117,.049,.044)*gleam)*near*(1.-.86*uNight);
          band=mix(band,strip,near);
        }
        c*=.8+.27*band;
        if(brake>=0.)c=mix(c,vec3(1.,.148,.069),min(1.,(.31+.39*band)*beam+.09*roof+(.42+.32*band)*brake));
      }
      else if(tag==5.){
        vec4 displayTex=texture2D(board,vec2(pt.x/.728+.5,(pt.y-2.211)*(.6/.119)+.7));
        c=mix(vec3(.032,.053,.064),displayTex.rgb,displayTex.a);
      }
      gl_FragColor=vec4(air(c,vP),1.);
    }`,{uniforms:{...uniforms,board:{value:canvasTex(board)}}},'traffic');
  // One draw call for the road contact and low beams. Motion.yz sample
  // the grade ahead, so the illuminated patch follows crests and dips.
  const shadowMat=makeShader(`
    attribute vec4 motion;
    uniform float uFogDensity;
    varying float visibility;
    varying vec2 p;varying vec4 dims;
    void main(){
      p=position.xz;dims=motion;
      vec4 world=instanceMatrix*vec4(position,1.);
      world.y+=motion.y*smoothstep(1.51,4.5,p.y)+(motion.z-motion.y)*smoothstep(4.5,8.5,p.y);
      vec4 eye=viewMatrix*world;
      gl_Position=projectionMatrix*eye;
      visibility=uFogDensity>0.?exp(-uFogDensity*uFogDensity*dot(eye.xyz,eye.xyz)):1.;
    }`,`
    uniform float uNight;
    varying float visibility;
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
      gl_FragColor=vec4(mix(vec3(.048,.047,.065),vec3(1.,.92,.72),ratio),max(ao,beam)*visibility);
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
  const tube=typeof boyuanTube!=='undefined'&&boyuanTube&&boyuanCarLanes(boyuanTube);
  // Only the nearest visible vehicle of each type determines how fine
  // the batch needs to be. Keep both light sources in the road variants.
  // Simply appending all lamp triangles double-draws the retained lenses.
  const detail=bodies.map(({geometry:g})=>{
    const tags=g.attributes.finish.array,levels=[g.index];
    for(let k=0;k<g.userData.detail.length;k++){
      const base=g.userData.detail[k],included=new Set(base);
      const common=g.userData.detail[k]=new T.Uint16BufferAttribute(base,1);
      let lit;
      for(let j=0;j<g.index.count;j+=3){
        const id=g.index.array[j],tag=tags[id*4+3];
        if((tag!==3&&tag!==4)||included.has(id))continue;
        if(!lit)lit=base.slice();
        lit.push(id,g.index.array[j+1],g.index.array[j+2]);
      }
      levels.push(lit?new T.Uint16BufferAttribute(lit,1):common);
    }
    return {levels,band:0};
  });
  const carBands=[7,18,43];
  function fleetDetail(ctx){
    const scale=typeof visualOptions!=='undefined'&&visualOptions.conserve?.74:
      typeof quality!=='number'?1:quality===0?.96:quality===1?1.49:2.32;
    const lens=max(1,ctx.camera.projectionMatrix.elements[5]*.53);
    for(let k=0;k<bodies.length;k++){
      const mesh=bodies[k];
      if(!mesh.count)continue;
      const m=mesh.instanceMatrix.array;
      let closest=Infinity;
      for(let i=12;i<mesh.count*16;i+=16){
        closest=min(closest,(m[i]-ctx.x)**2+(m[i+1]+1-ctx.h)**2+(m[i+2]-ctx.z)**2);
      }
      const d=(sqrt(closest)-2.3)/(scale*lens*(k===2?1.33:1));
      const row=detail[k];
      let next=d>carBands[2]?3:d>carBands[1]?2:d>carBands[0]?1:0;
      // Restore a sharper body immediately after zooming or a camera cut.
      if(next===row.band+1&&d<carBands[row.band]*1.055)next--;
      if(next!==row.band)mesh.geometry.setIndex(row.levels[row.band=next]);
    }
  }
  if(parkedRows){
    if(B.scooters?.length){
      for(const b of B.scooters){
        const key='s/'+Math.floor(b.x/10)+'/'+Math.floor(b.z/10);
        if(!parkedRows.has(key))parkedRows.set(key,{kind:3,bays:[]});
        parkedRows.get(key).bays.push(b);
      }
      placeParkedRows(parkedRows,[...bodies,{name:'电动车',geometry:twoWheeler('scooter')}],vehicleMat);
    }else if(parkedRows.size)placeParkedRows(parkedRows,bodies,vehicleMat);
  }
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
        pose:{s:-1,x:0,z:0,heading:0,back:{x:0,z:0},front:{x:0,z:0},u:0,v:0,free:0,floorY:undefined},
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
  const lookAhead={x:0,z:0};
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
  // Reuse a car's current pose for all obstacle probes on that step.
  // Store the floor height only once a person is in the braking lane.
  function giveWay(c,x,z,r,h,limit){
    const p=c.pose,dx=x-p.x,dz=z-p.z,d=dx*p.u+dz*p.v;
    if(d<0||d>28||abs(dx*p.v-dz*p.u)>c.width+r)return;
    const gap=d-c.half-r-.85;
    if(gap>=p.free)return;
    if(h!==undefined||limit!==undefined){
      // Walkers include the height boundary and may lack an elevation.
      const dy=abs(h-(p.floorY??=B.floor(p.x,p.z)));
      if(limit===undefined?dy>2.65:!(dy<limit))return;
    }
    p.free=min(p.free,gap);
  }
  const busOffsets=[-2.11,0,2.11];
  function beamHeight(c,slope,d){
    return min(.48,max(-.48,B.floor(c.x+c.u*d,c.z+c.v*d)-c.y+slope*d+.011));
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
      here.u=u;here.v=v;here.floorY=undefined;here.free=free;
      giveWay(c,ctx.x,ctx.z,carScene?1.31:.55,ctx.h,3.14);
      if(following){
        // The view is at the right-hand seat. Brake for the rear bumper,
        // including the last half metre as the car pulls into the kerb.
        const {position:p,rotation:r}=ride.root;
        const u=-sin(r.y),v=-cos(r.y);
        giveWay(c,p.x+.403*v-1.31*u,p.z-.403*u-1.31*v,1.06,ctx.h,3.14);
      }
      if(service){
        for(const d of busOffsets)giveWay(c,service.x+d*service.u,service.z+d*service.v,1.12,service.y,2.65);
      }
      if(ctx.person){
        giveWay(c,ctx.person.x,ctx.person.z,ctx.person.action==='bike'?.96:.52,ctx.person.y,2.5);
      }
      for(const p of traffic.players)giveWay(c,p.x,p.z,p.action==='bike'?.96:.52,p.y,2.5);
      for(const p of walkers)giveWay(c,p.x,p.z,p.r,p.y);
      // Reserve the inside of the turn until the family car is clear.
      if(following&&ctx.x>293)giveWay(c,307.7,563.5,9.4);
      free=here.free;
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
    if(ctx.night>.01){
      const slope=sin(pitch);
      submit(shadow,c.half,beamHeight(c,slope,4.5),beamHeight(c,slope,8.5),0);
    }else submit(shadow,c.half,0,0,0);
  }
  // Match actors to a lane using their own deck height, including at the
  // mouths where the covered road and a plaza share the same xz footprint.
  function flowUnderpass(ctx,dt){
    const {pt,station,across,floor,north,south,first,last}=tube,L=last-first;
    const range=typeof visualOptions!=='undefined'&&visualOptions.conserve?76:
      typeof quality==='number'&&quality===0?108:172;
    const eye=station(ctx.x,ctx.z);
    if(eye<first-range||eye>last+range||ctx.h>range+14)return;
    const over=across(ctx.x,ctx.z,eye);
    if(abs(over)>range+31)return;
    const inside=tube.inside(ctx.x,ctx.z,ctx.h);
    const above=!inside&&eye>=north&&eye<=south;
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
  }
  B.tick((t,dt,ctx)=>{
    root.visible=!ctx.indoor;nearby.length=0;
    if(!root.visible)return;
    for(const m of groups)m.count=0;
    // The game has already prepared its view when selecting mirrorWater.
    if(ctx.mirrorWater===undefined)ctx.camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(ctx.camera.projectionMatrix,ctx.camera.matrixWorldInverse));
    const carScene=typeof ride!=='undefined'&&ride?.root.visible;
    arrivalSlot(carScene,ctx.x,ctx.z);
    serviceAtStop(ctx);
    const step=min(.15,dt);
    for(const c of all)advance(c,step,ctx,carScene);
    if(tube)flowUnderpass(ctx,step);
    fleetDetail(ctx);
    for(const mesh of groups)mesh.visible=mesh.count>0;
  });
  return vehicleMat;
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
