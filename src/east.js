// 东山 · 博留公寓至东南实验区，实景及推断范围见 campus/east.md。
// Reuse the existing footprint and collision polygon, including the L-shaped
// recess at the north-west corner of No. 7. No second building underneath.
function eastBuilding(B,info,bb){
 switch(info.id){
  case 233806536:eastLowCarbon(B,info,bb);return true;
  case 1381605752:eastBoliuSeven(B,info);return true;
  case 1381605750:
  case 232259689:
  case 233806472:eastLab(B,info,bb);return true;
 }
 return false;
}
function eastBoliuSeven(B,info){
 B.barrier(info.p);
 const red='#80453e',paint='#e1dac8',pitch=3.24;
 // High stairwell above the east wing. The short wing stops at floor five.
 const a=B.frame(703.96,-374.83,.0055,B.g(703.96,-374.83)-.77);
 function wing(f,w,d,n,tall){
  const h=pitch*n;
  f.box(0,-1.32,0,w,2.68,d,'#938779');
  // Recess the slab 3 cm behind the pale fascia on both wings.
  f.box(0,h+.08,0,w+.16,.28,d+.16,'#827c74',0,'roof');
  for(let side=0;side<4;side++){
   const angle=side*PI/2,L=side%2?d:w,R=(side%2?w:d)*.5;
   const v=f.frame(sin(angle)*R,cos(angle)*R,angle);
   const p=L/2,bays=round(L/3.18),step=L/bays;
   if(tall&&side%2===0){
    // Small slit windows above the low wing and a recessed stair on the north.
    const north=side===2;
    v.box(0,h*.5,-.12,L,h,.25,paint);
    if(north){
     v.box(p-3.59,h*.5,.146,7.17,h+1.28,.372,red,0,'brick');
     v.block(p-3.59,.169,7.17,.408);
     for(let k=0;k<n;k++){
      for(let x of [p-6.12,p-4.36]){
       v.box(x,(k+.52)*pitch,.344,1.21,1.87,.049,'#425664',0,'glass');
       v.box(x,(k+.52)*pitch,.374,.075,1.87,.047,'#524748',0,'metal');
       v.box(x,(k+.41)*pitch,.374,1.24,.055,.036,'#51464b',0,'metal');
       if(k%2===0&&k>0)v.box(x,k*pitch,.344,1.21,.65,.092,'#c2b496');
      }
     }
     v.sign(p-1.59,9.32,.354,1.3,.547,'博留7舍','#fffbee','#22538d');
    }
    const start=north?0:5;
    for(let k=start;k<n;k++){
     const y=(k+.535)*pitch;
     for(let [x,width] of [[-4.22,.43],[-1.87,1.62],[.32,.46]]){
      v.box(x,y,.029,width,1.96,.062,'#445767',0,'glass');
      v.box(x,y-.31,.076,width,.084,.059,'#d2cbbb');
     }
    }
   }else{
    v.facade([-p,0,0],[p,0,0],h,bays,n,paint);
    for(let k=1;k<n;k++)v.box(0,pitch*k+.015,.095,L,.44,.23,'#e3ddcd');
    for(let k=2;k<bays;k+=2)v.box(k*step-p,h*.5,.085,.26,h,.31,'#ece5d5');
    if(tall||side===3){
     const x=side===1?-p+3.53:p-3.53;
     v.box(x,h*.5,.177,7.08,h+(tall?1.28:.29),.395,red,0,'brick');
     v.block(x,.184,7.08,.412);
     v.facade([x-2.27,0,.39],[x+2.27,0,.39],h,2,n,red,3);
    }
   }
   v.box(0,h+.13,0,L+.14,.38,.22,'#ddd7c9');
   v.box(0,.231,.097,L+.02,.48,.215,'#968777');
  }
 }
 // Ten pairs of stair windows are visible in both north-facing views.
 const tower=a.frame(0,0,0,.86);
 wing(tower,19.33,39.04,10,true);
 wing(a.frame(-8.405,27.41),36.22,15.79,5,false);
 for(const z of [-16.21,12.28])tower.box(-5.86,33.25,z,6.98,2.18,5.83,red,0,'brick');
 const f=a.frame(-18.19,19.516,PI);
 for(let k=1;k<5;k++)f.box(0,pitch*k+.027,.19,10.7,.94,.19,'#6e493e',0,'brick');
 const west=tower.frame(-9.665,10.75,-PI/2);
 northEntry({f:west,road:8.11,w:12},info,{type:'boliu'});
 const north=tower.frame(-2.53,-19.52,PI);
 const door=north.frame(0,.22,0,north.g(0,.25)+.56);
 door.box(0,1.29,.136,2.18,2.65,.31,'#455764',0,'glass');
 door.block(0,.136,2.18,.31);
 door.box(0,1.23,.304,.075,2.46,.09,'#4a4641',0,'metal');
 door.box(0,2.72,.72,3.93,.263,1.79,paint);
 for(let i=0;i<=3;i++){
  const z=i*.39+.69,y=-.142*i;
  door.box(0,y-.396,z,3.511,.792,.41,'#b6b1a7');
  door.step(0,z,3.51,.41,y);
 }
 door.path([[0,2.18],[0,5.63]],3.38,'paving');
 door.light(0,2.53,.7,1.18);
}
// 东山锅炉房与低碳园。高新区规划公示 77136、77137 的主厂房与两侧翼，
// 校基建处 4427、4477、4657 的屋顶、双筒和步道，校新闻网 99034 的改造后入口，
// 修缮中心 1064、6051 的东山墙与展牌。烟筒高度、铺地曲线和树距按照片比例估计。
function eastLowCarbon(B,info,bb){
 const half=PI/2,both=[-1,1],seed=randomSeed(233806536);
 const [[x,z],[e,n]]=info.p,w=hypot(e-x,n-z);
 const f=B.frame(x,z,-atan2(n-z,e-x),terrain(bb.x,bb.z)+.36);
 info.l=2;info.n='东山锅炉房';
 // The two returns step in at the east end. Leave the corner by the
 // bollards clear, even where the old four-sided map outline covers it.
 f.barrier([[0,0],[41.03,0],[41.03,2.93],[w,2.93],[w,20.91],[43.71,20.91],[43.71,27],[0,27]]);
 const paint='#d98d75',plinth='#ad8373',trim='#eee2ca',cap='#83939a',iron='#475158';
 function windowAt(a,u,y,width=2.69,h=1.51,panes=4){
  a.box(u,y,.04,width+.197,h+.183,.146,trim);
  a.box(u,y,.126,width,h,.044,iron,0,'metal');
  a.box(u,y,.151,width-.121,h-.111,.029,'#36434d',0,'glass');
  for(let j=1;j<panes;j++)a.box(u+width*(j/panes-.5),y,.172,.049,h,.055,iron,0,'metal');
  a.box(u,y-h/2-.072,.114,width+.24,.071,.282,'#c8c1ac');
 }
 // The high strip windows light the hall above the lower perimeter wings.
 // Use the plain, tinted finish on render and concrete. Their only
 // horizontal seams are the ones in the photos, not a masonry grid.
 function shell(x1,z1,x2,z2,h){
  const a=f.frame((x1+x2)/2,(z1+z2)/2),W=x2-x1,D=z2-z1;
  a.box(0,h/2-.68,0,W,h+1.36,D,paint,0,'white');
  a.box(0,-.366,0,W+.071,1.978,D+.07,plinth,0,'white');
  if(h<9){
   a.box(0,h+.034,0,W+.42,.179,D+.424,'#968979',0,'roof');
   a.box(0,h-.091,0,W+.355,.107,D+.369,'#e4cbae');
  }
  return a;
 }
 const hall=shell(6.24,6.22,43.71,27,9.64);
 shell(0,0,6.24,27,7.159);
 shell(6.24,0,41.03,6.22,5.81);
 shell(41.03,2.93,w,6.22,5.79);
 shell(43.71,6.22,w,20.91,9.27);
 for(const s of both){
  const v=hall.frame(0,s*10.39,s===1?0:PI);
  if(s<0)for(let i=0;i<6;i++)windowAt(v,(i-2.5)*6.11,8.33);
  v.box(0,7.449,.015,37.42,.038,.022,'#a26657');
  v.box(0,9.482,.161,37.95,.173,.461,trim);
  v.box(0,9.634,.318,38.35,.162,.237,cap,0,'metal');
  v.face([[-19.13,9.686,.448],[19.13,9.686,.448],[19.13,10.856,-10.39],[-19.13,10.856,-10.39]],'#819dac','roof');
  const wall=hall.frame(s*18.735,0,s*half);
  wall.face([[-10.39,9.633,.004],[10.39,9.633,.004],[0,10.851,.004]],paint,'white');
  for(const k of both)wall.beam([0,10.865,.348],[k*10.865,9.679,.348],.168,.163,cap,'metal');
  const roof=hall.frame(0,s*2.639,s===1?0:PI);
  roof.box(0,11.19,0,25.14,1.382,.15,'#50616b',0,'glass');
  roof.box(0,11.83,.12,25.363,.179,.33,cap);
  for(let i=-7;i<=7;i++)roof.box(i*1.783,11.148,.141,.082,1.39,.102,iron,0,'metal');
  roof.face([[-12.74,11.95,.328],[12.74,11.95,.328],[12.74,12.46,-2.639],[-12.74,12.46,-2.639]],'#8ba3ad','roof');
  const end=hall.frame(s*12.56,0,s*half);
  end.face([[-2.639,10.502,0],[2.639,10.502,0],[2.639,11.957,0],[0,12.459,0],[-2.639,11.957,0]],cap,'metal');
 }
 const front=f.frame(0,0,PI),back=f.frame(0,27),east=f.frame(w,0,half);
 for(const y of [2.016,4.571]){
  front.box(-20.52,y,.008,41.014,.037,.023,'#a96857');
  back.box(21.874,y,.007,43.71,.041,.024,'#a96857');
 }
 for(const x of [1.44,5.69,14.42,29.7,40.16]){
  const a=front.frame(-x,0),g=a.g(0,.2);
  a.cyl(0,(5.665+g)/2,.11,.069,.069,5.86-g,'#8a7d71',8,'metal');
  for(const y of [1.47,3.66,5.39])a.box(0,y,.095,.199,.068,.204,iron,0,'metal');
 }
 // Five bays on the three-storey east gable. The two-storey return
 // at its north end and the service ladder predate the pocket park.
 const west=f.frame(0,0,-half);
 for(const y of [2.675,5.441]){
  west.box(13.5,y,.01,27,.031,.022,'#a96857');
  east.box(-11.92,y,.01,17.98,.031,.022,'#a96857');
 }
 for(const y of [1.444,4.163]){
  for(let j=0;j<6;j++)windowAt(west,(j+.5)*4.5,y*1.114+.308,1.862,1.549,2);
  windowAt(east,-4.591,y,1.873,1.83,2);
  const elbow=f.frame(44.766,2.93,PI);
  for(const s of both)windowAt(elbow,s*1.671,y,1.838,1.735,2);
 }
 for(let j=0;j<5;j++){
  const u=-13.565+(j-2)*2.747;
  windowAt(east,u,1.347,1.638,1.943,2);
  windowAt(east,u,4.613,1.638,1.916,2);
  windowAt(east,u,7.761,1.638,1.487,2);
 }
 east.box(-13.565,9.163,.156,15.092,.164,.63,'#776b5d',0,'metal');
 east.face([[-20.91,9.24,.026],[-6.22,9.24,.026],[-6.22,10.858,.026],
  [-13.763,10.858,.026]],paint,'white');
 east.beam([-20.991,9.284,0],[-13.763,10.889,0],.127,.211,trim,'stone');
 east.box(-9.943,10.873,0,7.662,.137,.202,trim);
 const left=f.frame(43.71,0,half);
 left.face([[-20.91,9.238,0],[-6.22,9.238,0],[-6.22,10.857,0],[-13.763,10.857,0]],paint,'white');
 f.box(46.105,10.018,6.271,4.78,1.479,.124,paint,0,'white');
 f.box(46.105,10.789,9.956,4.794,.137,7.652,cap,0,'roof');
 f.face([[43.71,9.28,20.91],[w,9.28,20.91],[w,10.856,13.763],[43.71,10.856,13.763]],cap,'roof');
 // The south face is visible across the mathematics centre site.
 // Two staggered window rows flank a long, cantilevered service canopy.
 windowAt(back,3.397,5.134,1.868,1.494,2);
 windowAt(back,3.397,2.107,1.868,1.667,2);
 for(const [u,width] of [[9.761,2.94],[14.632,2.398],[22.531,2.304],[27.163,2.61],[33.043,2.851],[39.33,2.897]]){
  windowAt(back,u,6.547,width,1.122,width>2.68?4:3);
  windowAt(back,u,2.721,width,2.154,width>2.68?4:3);
 }
 for(const u of [11.929,20.738,30.381,41.523]){
  const g=back.g(u,.122);
  back.cyl(u,(9.552+g)/2,.106,.086,.086,9.413-g,'#c7b8a4',8,'metal');
  for(const y of [.717,4.134,7.415])back.box(u,y,.087,.215,.097,.211,'#786558',0,'metal');
 }
 const canopy=back.frame(21.83,0);
 canopy.box(0,3.589,1.783,18.966,.166,3.633,'#706964',0,'roof');
 canopy.box(0,3.564,3.582,19.009,.196,.121,'#949791',0,'metal');
 for(let i=-2;i<=2;i++){
  const v=canopy.frame(i*4.522,0);
  v.box(0,3.441,1.775,.124,.134,3.53,iron,0,'metal');
  v.beam([0,2.496,.103],[0,3.425,2.432],.098,.089,iron);
 }
 back.ground(rectAt(21.83,1.948,20.631,3.91),'paving');
 // The wider flue is the western one. Keep the bore, the darker lower
 // lifts, rain streaks and a separate crown on a single indexed surface.
 const towers=[[425.41,-46.21,2.842,45.61,48],[436.81,-45.52,1.421,30.14,36]];
 const radial=(a,r)=>[r*sin(a),r*cos(a)];
 const taper=r=>r>2?1.225:.483;
 const radius=(r,h,y)=>r-taper(r)*max(0,y)/h;
 for(const [cx,cz,r] of towers)
  B.barrier(Array.from({length:24},(_,j)=>{const [u,v]=radial(TAU*j/24,r+.018);return [cx+u,cz+v]}));
 function concrete(){
  const p=[],normal=[],color=[],levels=[[],[],[],[]],rnd=randomSeed(3497);
  for(const [cx,cz,r,H,N] of towers){
   const origin=p.length/3,base=terrain(cx,cz),small=r<2,rows=[];
   const ring=(y,radius,tone,cap=0,band=false)=>rows.push({y,radius,tone,cap,band});
   ring(-.24,r*1.006,.668);ring(.46,radius(r,H,.46),.845);
   for(let j=1;j*1.54<H-(small ? .71 : 10.52);j++){
    const y=j*1.54,k=.978+(rnd()-.5)*.043;
    const rad=radius(r,H,y);
    if(j<6){
     ring(y-.035,rad+.006,k);
     ring(y,rad-.011,.834);
    }
    ring(y+.035,rad+.004,k);
   }
   if(!small){
    // Two white paint bands on the large chimney, the upper one behind
    // the maintenance platform. Retain their edges even on the horizon.
    for(const [d,t] of [[10.421,.922],[10.373,1.22],[7.952,1.22],[7.909,.985],
     [5.233,.887],[5.184,1.215],[3.167,1.215],[3.119,.742],[2.076,.711],[.969,.806]])
     ring(H-d,radius(r,H,H-d),t,0,true);
   }
   const top=radius(r,H,H);
   ring(H-.38,top+.018,.794);ring(H-.369,top+.086,.71);
   ring(H,top+.086,.919);ring(H,top-.145,.64,1);
   ring(H-.096,top-.155,.36,-1);ring(H-2.73,top-.134,.147,-1);
   const streak=Array.from({length:N},()=>rnd()-.5);
   for(const {y,radius:t,tone,cap,band} of rows)for(let i=0;i<N;i++){
    const a=i*TAU/N,dir=cap===-1?-1:1;
    const l=tone*(1+(band&&tone<.82 ? .252 : .092)*streak[i]+.025*sin(a*7+.93*y)+.045*(rnd()-.5));
    p.push(cx+t*sin(a),base+y,cz+t*cos(a));
    normal.push(dir*sin(a),cap===1?1:taper(r)/H,dir*cos(a));
    const white=band&&tone>1;
    color.push(min(255,round((small?165:192)*l)),min(255,round((white?194:small?160:182)*l)),
     min(255,round((white?187:small?151:161)*l)),MM.white);
   }
   for(const [lod,idx] of levels.entries()){
    const step=1+lod;
    let row=0;
    for(let j=1;j<rows.length;j++){
     const last=rows.length-1-j;
     if(lod&&last>5&&!rows[j].band&&j>1&&j%(step*2))continue;
     if(lod>1&&(last===5||last===3||last===1))continue;
     for(let i=0;i<N;i+=step){
      const k=(i+step)%N,a=origin+N*row,b=origin+N*j;
      idx.push(a+i,a+k,b+i,b+i,a+k,b+k);
     }
     row=j;
    }
    const a=origin+N*row;
    for(let i=step;i+step<N;i+=step)idx.push(a,a+i,a+i+step);
   }
  }
  const g=flatGeom(p,normal,color,null,levels[0]),mesh=new T.Mesh(g,solidMat);
  mesh.name='低碳园 · 东山锅炉房双筒';
  staticItem(mesh);
  savedMeshes.at(-1).rounded=[g,...levels.slice(1).map(idx=>{
   const q=new T.BufferGeometry();q.attributes={...g.attributes};q.setIndex(idx);
   return q;
  })];
 }
 if(typeof staticItem==='function')concrete();
 const [big]=towers;
 // The larger stack has a caged ladder and a gallery at the upper
 // white band. Crossed strips keep the rungs visible from directly
 // below without drawing a separate solid cylinder for each one.
 const saved=forcedLOD;
 try{
  forcedLOD=1;
  for(const [cx,cz,r,H] of towers){
   const wide=r>2,a=B.frame(cx,cz,wide?1.108:1.762,terrain(cx,cz));
   const wall=y=>radius(r,H,y),at=(x,y,d=.207)=>[x,y,wall(y)+d];
   for(const s of both){
    a.beam(at(s*.234,2.278),at(s*.234,H+.358),.041,.052,iron);
    for(let y=2.6;y<H;y+=2.11)a.beam(at(s*.234,y,-.093),at(s*.234,y),.043,.044,iron);
   }
   for(let y=2.44;y<H-.18;y+=.327){
    for(const [h,d] of [[.018,0],[0,.018]]){
     a.face([at(-.234,y-h,.207-d),at(.234,y-h,.207-d),at(.234,y+h,.207+d),at(-.234,y+h,.207+d)],iron,'metal');
    }
   }
   if(!wide)continue;
   const deck=H-5.143,R=wall(deck)+.824;
   const cage=(t,y)=>at(.389*sin(t),y,.539+.415*cos(t));
   for(let y=4.001;y<deck;y+=1.917){
    for(let i=-4;i<4;i++){
     const t=i*.6245,k=t+.6245;
     a.face([cage(t,y),cage(k,y),cage(k,y+.041),cage(t,y+.041)],iron,'metal');
    }
   }
   for(const t of [-2.498,-1.249,0,1.249,2.498])a.beam(cage(t,4),cage(t,deck),.031,.026,iron);
   for(let i=0;i<20;i++){
    const t=i*TAU/20,k=t+TAU/20;
    const pos=(u,y,d=R)=>[sin(u)*d,deck+y,cos(u)*d];
    if(i>0&&i<19){
     a.face([pos(t,0),pos(k,0),pos(k,0,R-.914),pos(t,0,R-.914)],'#566261','metal');
     a.beam(pos(t,-.041),pos(k,-.041),.077,.086,iron);
     for(const y of [.51,1.045])a.beam(pos(t,y),pos(k,y),.032,.031,iron);
    }
    if(i%2){
     a.beam(pos(t,-.07),pos(t,1.082),.036,.045,iron);
     a.beam(pos(t,-.917,R-.894),pos(t,-.083),.062,.069,iron);
    }
   }
   for(const k of both)a.rod([k*1.526,H-.513,0],[k*1.526,H+1.473,0],.033,iron);
  }
  const site=yaw=>{
   const [x,z]=radial(yaw,radius(big[2],big[3],1.59)+.058);
   return B.frame(big[0]+x,big[1]+z,yaw,terrain(big[0],big[1]));
  };
  const plaque=site(PI-.771);
  plaque.box(0,2.018,-.054,.773,.594,.127,'#81908f',0,'metal');
  plaque.box(0,2.018,.013,.747,.575,.021,'#d1d3c8',0,'metal');
  plaque.sign(0,2.196,.03,.686,.064,'大连理工大学党员干部教育培训','#182224');
  plaque.sign(0,2.105,.03,.443,.092,'现场教学点','#803025');
  plaque.sign(0,1.978,.03,.168,.182,'☭','#9c2020');
  for(const s of both)for(const v of both)
   plaque.rod([s*.338,2.018+v*.249,.02],[s*.338,2.018+v*.249,.034],.011,iron);
  for(const [j,caption] of ['东山锅炉房','低碳园'].entries()){
   const h=site(PI-.325+j*.652);
   h.box(0,1.453,-.11,1.692,1.263,.041,'#78857c',0,'metal');
   h.box(0,1.45,.035,1.713,1.24,.074,'#c1d2c3',0,'metal');
   h.box(0,1.914,.08,1.697,.278,.017,'#8caba3',0,'metal');
   h.sign(-.179,1.916,.098,.172*caption.length,.169,caption,'#203e3e',null,0,'serif');
   for(const s of both){
    h.box(.781*s,1.46,-.042,.033,1.15,.284,iron,0,'metal');
    for(const y of [.907,2.01])h.rod([s*.79,y,.087],[s*.79,y,.099],.014,iron);
   }
   // Small relief diagrams in place of unverified fine print.
   for(let k=0;k<3;k++)h.box(0,1.039+k*.065,.083,1.49,.009,.019,'#719186');
   if(!j){
    for(let i=0;i<2;i++)h.box(.251-i*.278,1.422-.055*i,.088,.111-.046*i,.611-.11*i,.023,'#708883');
    h.box(0,1.196,.104,1.27,.265,.031,'#8ba49a');
    for(let i=-3;i<=3;i++)h.box(i*.159,1.227,.124,.093,.063,.019,'#516964');
   }else{
    for(let k=0;k<4;k++){
     const d=(k-1.5)*.33;
     h.box(d,1.25,.09,.023,.299,.019,'#546e61');
     h.oval(d,1.443+sin(k)*.092,.084,.126,.176,.029,k%2?'#6e9777':'#799d8e','metal');
    }
   }
  }
 }finally{forcedLOD=saved}

 // Curved running bond over the same terrain triangles the walker uses.
 // The 12 cm courses keep their own phase through the bends. A ground
 // footprint handles grass exclusion and takes over in distant views.
 const paved=typeof CampusFaces==='function'?new CampusFaces(1):null;
 const red='#ac7163',grey='#898f92',tan='#bdae98';
 function ribbon(control,widths,colors,type='brick',finish='walkBrick',lift=.014){
  const offsets=[0],samples=[];
  for(const d of widths)offsets.push(offsets.at(-1)+d);
  const W=offsets.at(-1),point=(x,z,u,v)=>{
   const last=samples.at(-1),len=hypot(u,v);
   const arc=last?last.arc+hypot(x-last.x,z-last.z):0;
   const cross=offsets.map(t=>[x-(t-W/2)*v/len,z+(t-W/2)*u/len]);
   samples.push({x,z,arc,cross});
  };
  for(let j=3;j<control.length;j+=3){
   const [a,b,c,d]=control.slice(j-3,j+1);
   const count=Math.ceil((hypot(d[0]-a[0],d[1]-a[1])+.22)/1.065);
   for(let k=j===3?0:1;k<=count;k++){
    const t=k/count,q=1-t;
    const value=i=>q*q*q*a[i]+3*q*t*(q*b[i]+t*c[i])+t*t*t*d[i];
    const tangent=i=>q*q*(b[i]-a[i])+2*q*t*(c[i]-b[i])+t*t*(d[i]-c[i]);
    point(value(0),value(1),tangent(0),tangent(1));
   }
  }
  const edge=i=>samples.map(row=>row.cross.at(i));
  B.ground([...edge(0),...edge(-1).reverse()],type);
  if(paved)for(let j=1;j<samples.length;j++){
   const a=samples[j-1],b=samples[j];
   for(let i=0;i<widths.length;i++){
    const quad=[a.cross[i],a.cross[i+1],b.cross[i+1],b.cross[i]];
    const uv=[[a.arc,offsets[i]],[a.arc,offsets[i+1]],[b.arc,offsets[i+1]],[b.arc,offsets[i]]];
    polygonFace(quad.map(([x,z])=>[x,terrain(x,z)+lift,z]),colors[i%colors.length],finish,uv,null,paved);
   }
  }
  return edge(0);
 }
 const curb=(t,s)=>[485.5-.42854*t-.90352*s,-74+.90352*t-.42854*s];
 const gate=curb(21.24,6.072);
 const edge=ribbon([[406.7,-57.053],[408.11,-52.299],[411.93,-48.552],[416.33,-48.611],
  [419.8,-48.658],[420.81,-52.319],[425.23,-52.319],
  [430.4,-52.319],[432.106,-49.454],[437.192,-49.321],
  [446.72,-49.072],[453.61,-58.184],[462.44,-59.041],
  [467.05,-59.49],curb(21.24,9.61),gate],
  [1,2,3,2,1,2,4,2,1,2,3,2,1,1].map(n=>n*.12),[red,grey]);
 // Meet both surfaces exactly. A shared edge prevents a stripe of
 // underlying grass and avoids overlapping coplanar pavers at the fork.
 const fork=edge.findIndex(([x])=>x>463),u=edge[fork-1],v=edge[fork];
 const start=[(u[0]+v[0])/2,(u[1]+v[1])/2];
 const tangent=[start[0]+2*(v[1]-u[1]),start[1]-2*(v[0]-u[0])];
 ribbon([start,tangent,[462.6,-65.63],[465.18,-66.311]],
  [.12,1.2,.12],[red,tan,red],'path');
 const plan=[[465.18,-66.311],[466.04,-66.538],[467.09,-66.817],[468.707,-67.253]];
 ribbon(plan,[.12,2.4,.12],[red,tan,red],'path','walkStone');
 // Porous sidewalk panels and the pale cross-bands at the park entrance
 // terminate at the outside of the existing kerb, clear of the traffic.
 const walkway=(t,u,joint)=>{
  const p=[curb(t,3.808),curb(u,3.808),curb(u,6.072),curb(t,6.072)];
  B.ground(p,joint?'white':'gravel');
  if(paved)polygonFace(p.slice().reverse().map(([x,z])=>[x,terrain(x,z)+.014,z]),joint?'#ddd8c7':'#b8ab98',
   'track',null,null,paved);
 };
 for(let i=-3;i<5;i++){
  const t=21.24+(i-.5)*3.47;
  walkway(t,t+.276,true);
  for(let j=0;j<3;j++)walkway(t+.276+j*3.194/3,t+.276+(j+1)*3.194/3,false);
 }
 if(paved)triBatches.set('低碳园 · 透水砖',paved);
 for(const s of both){
  const [x,z]=curb(21.24+s*1.314,6.287),a=B.frame(x,z,0,terrain(x,z));
  a.cyl(0,.067,0,.151,.208,.177,'#a69981',10);
  a.oval(0,.322,0,.213,.213,.213,'#c5bfa8','stone');
  a.cyl(0,.32,0,.216,.216,.082,'#ddca54',12,'metal');
  a.block(0,0,.383,.383);
 }
 B.landmark(433.45,-50.06,'低碳园');
 // A low stone retaining wall and a line of grey palings can be seen
 // beyond the larger chimney. Lay broken courses against the rising bank.
 const bank=B.frame(406.09,-45.531,half,terrain(406.09,-45.531));
 bank.block(0,0,7.064,.391);
 bank.box(0,.353,0,7.051,1.181,.291,'#706c61');
 const rocks=['#b6ac96','#988d7a','#a6a698','#99978e','#a09985'];
 for(let j=0;j<4;j++){
  let start=-3.516;
  while(start<3.5){
   const stop=min(3.516,start+.332+.457*seed()),m=.103+j*.26;
   const a=start+.009,b=stop-.006,c=rocks[floor(seed()*rocks.length)];
   if(b-a>.099){
    const lip=.156+.038*seed();
    bank.face([[a,m-.119,.153],[b-.051,m-.126,.151],[b,m-.057,lip],[b-.023,m+.119,lip],
      [a+.072,m+.116,lip],[a,m+.072,.158]],c);
   }
   start=stop;
  }
 }
 bank.box(0,1.054,0,7.146,.102,.405,'#bcb5a5');
 for(const y of [1.231,2.118])bank.box(0,y,0,7.111,.064,.084,iron,0,'metal');
 for(let i=0;i<=40;i++)bank.box((i-20)*.176,1.603,0,.038,1.049,.039,'#697673',0,'metal');

 // Slim photovoltaic panels on the seat and two garden lights. Keep
 // their glow local to the fixtures and avoid additional dynamic lights.
 function cells(a,x,y,z,w,d){
  a.box(x,y,z,w,.048,d,'#b9c3c1',0,'metal');
  a.box(x,y+.028,z,w-.047,.022,d-.045,'#263e55',0,'metal');
  for(let i=-2;i<=2;i++)a.box(x+i*w/6,y+.042,z,.009,.006,d-.05,'#889495',0,'metal');
  a.box(x,y+.043,z,w-.03,.005,.009,'#718b9b',0,'metal');
 }
 const seat=B.frame(466.758,-67.538,.264,terrain(466.758,-67.538));
 seat.block(0,0,2.134,.619);
 seat.box(0,.36,0,2.142,.139,.638,iron,0,'metal');
 for(const s of both){
  const [x,z]=seat.pt(s*.709,0);
  benchSpots.push({x,z,a:seat.a,y:seat.y});
  seat.box(s*.818,.172,0,.198,.4,.592,'#626d74',0,'metal');
  for(let j=0;j<5;j++)seat.box(s*.709,.447,(j-2)*.124,.705,.058,.112,'#ab764f',0,'wood');
 }
 cells(seat,0,.433,0,.669,.603);
 for(const [x,z] of [[440.82,-52.741],[464.071,-68.134]]){
  const a=B.frame(x,z,.43,terrain(x,z));
  a.cyl(0,.134,0,.117,.172,.316,iron,9,'metal');
  a.cyl(0,1.68,0,.051,.078,3.168,iron,8,'metal');
  a.box(0,3.223,.186,.203,.115,.73,iron,0,'metal');
  a.box(0,3.159,.373,.172,.037,.336,'#f4dbab',0,'lit');
  cells(a,0,3.309,.055,.62,.457);
  a.block(0,0,.238,.238);a.light(0,3.097,.374,1.22,'#f7da9d');
 }

 // The original broad crowns remain behind the new ginkgos. Keep the
 // lamp slots of both existing road runs clear of the planting pockets.
 for(const [x,z,h,kind] of [[413.34,-53.362,11.96,'decid'],[445.47,-45.34,12.21,'decid'],
   [452.096,-58.795,11.23,'decid'],[466.117,-49.41,5.817,'ginkgo'],
   [472.783,-63.933,5.597,'ginkgo'],[457.32,-48.568,7.45,'decid']]){
  if(!B.free(x,z,.93)||isRoad(x,z,1.38)||overlaps(reserved,x,z,.95))continue;
  B.tree(x,z,h,kind);
  if(kind!=='ginkgo')continue;
  const a=B.frame(x,z,.482,terrain(x,z)),green='#365c50';
  for(let j=0;j<3;j++){
   const [u,v]=radial(TAU*j/3,.794);
   a.rod([u,a.g(u,v)-.031,v],[u*.11,1.683,v*.11],.047,green,6);
  }
  a.cyl(0,1.586,0,.144,.144,.147,'#3a433d',9,'metal');
 }
 // The old random grove placed a pine hard against the flue.
 B.clear(421.59,-46.64,3.297,2.72);
 const previous=forcedLOD;
 try{
  forcedLOD=1;
  for(const [x,z,s] of [[411.88,-52.1,1.15],[415.37,-54.14,.82],[421.27,-44.281,1.06],
   [430.037,-45.609,.78],[431.71,-46.171,.95],[441.11,-45.372,.936],[445.16,-43.737,.916],
   [448.527,-43.306,1.256],[449.47,-44.07,1.156],[451.374,-45.148,.893],
   [453.126,-46.016,1.142],[456.451,-60.742,.912],
   [459.37,-53.413,1.104],[461.112,-54.821,1.338],[463.495,-54.644,.981],[467.18,-62.09,.756],[470.18,-65.184,.943]]){
   const a=B.frame(x,z,0,terrain(x,z));
   const branches=x>448?5:3,phase=seed()*TAU;
   for(let j=0;j<branches;j++){
    const [u,v]=radial(phase+TAU*j/branches,(.263+.281*seed())*s);
    const h=(.524+seed()*.552)*s,d=(.282+.123*seed())*s;
    a.rod([u*.36,-.117,v*.36],[u,h,v],.027,'#6e5342',6,'bark');
    courtClump(a,u,h,v,d,d*(.85+seed()*.624),d*.873,['#576c37','#6b8242','#4f692e'][j%3]);
    if(j%2){
     a.beam([u*.75,h*.605,v*.75],[u*.336,h*1.153,v*1.564],.018,.015,'#6e5342','bark');
     courtClump(a,u*.336,h*1.17,v*1.564,d*.624,d*.875,d*.647,'#779049');
    }
   }
  }
  // Overlapping curved blades of iris and fine silver grass beside
  // the permeable pavement. Avoid a permanent carpet of summer flowers.
  forcedLOD=2;
  for(const [x,z,w,d] of [[412,-51.725,4,.86],[419.9,-44.83,2.41,.861],[431.2,-46.41,3.7,1.33],
   [442.21,-46.481,3.91,1.24],[449.603,-44.191,4.03,1.744],[455.47,-60.541,3.259,1.13],
   [461.48,-54.331,4.96,1.245],[461.18,-63.65,1.27,1.79],[468.758,-62.75,2.48,1.27]]){
   for(let j=0;j<w*2.73;j++){
    const a=B.frame(x+(seed()-.5)*w,z+(seed()-.5)*d,seed()*TAU),y=a.g(0,0);
    const H=.286+.374*seed();
    for(let k=0;k<7;k++){
     const g=a.frame(0,0,k*2.399,y);
     const t=(seed()*.271+.317)*H,l=H*(.572+seed()*.581),r=.016+seed()*.014;
     const mid=[[-r,.593*l,.34*t],[r,.593*l,.34*t]];
     g.face([[-r,-.057,0],[r,-.057,0],mid[1],mid[0]],'#54743b','leaf');
     g.face([mid[0],mid[1],[0,l,t]],k%2?'#89a14b':'#7c9346','leaf');
    }
   }
  }
 }finally{forcedLOD=previous}
}
// The three workshops are one, two and three storeys. Their steel and tile
// pitches, separate freight entrance and high ducts are visible above the walk.
function eastLab(B,info,bb){
 const wind=info.id===233806472,bridge=info.id===1381605750;
 const w=wind?80.5:bridge?85:57.96,d=wind?14.9:bridge?34.41:41.86;
 const level=wind?1:bridge?3:2,h=wind?5.03:bridge?11.56:10.16,rise=wind?2.18:1.92;
 const f=B.frame(bb.x,bb.z,wind?PI/2:bridge?.02588:.01816,B.g(bb.x,bb.z)+.19);
 const wall=wind?'#cd8f7b':'#d4d9d8',cap=wind?'#733f36':'#748899';
 B.barrier(info.p);
 f.box(0,-1.16,0,w,2.39,d,'#968e86');
 for(const s of [-1,1]){
  const v=f.frame(0,s*d/2,s>0?0:PI),g=f.frame(s*w/2,0,s*PI/2);
  // Long pitched planes and exposed gables, with shallow folded eaves.
  v.face([[-w/2-.38,h-.034,.49],[w/2+.38,h-.034,.49],[w/2+.38,h+rise,-d/2],[-w/2-.38,h+rise,-d/2]],cap,wind?'shingle':'roof');
  g.face([[-d/2,h,0],[d/2,h,0],[0,h+rise,0]],wall);
  for(const t of [-1,1])g.beam([0,h+rise,.33],[t*(d/2+.49),h-.034,.33],.13,.2,cap);
  for(const [a,L] of [[v,w],[g,d]]){
   const bays=round(L/(wind?6:4.25));
   a.facade([-L/2,0,0],[L/2,0,0],h,bays,level,wall);
   a.box(0,h-.08,.15,L+.57,.21,.39,cap,0,'metal');
   a.box(0,.28,.045,L,.58,.12,'#908c87');
   if(!wind){
    for(let k=0;k<=bays;k++){
     const x=(k/bays-.5)*L;
     a.box(x,h*.5,.018,.105,h,.16,'#c2c8c7',0,'metal');
     if(k===bays||a!==v||s<0)continue;
     const pitch=L/bays;
     for(let side of [-1,1])
      a.box(x+pitch*(.5+side*.298),h*.5,.047,.079,h,.124,'#f2eee3',0,'metal');
     for(let j=0;j<level;j++)
      a.box(x+pitch*.5,(j+.21)*h/level,.088,pitch*.64,.083,.22,'#e9ebe5',0,'metal');
    }
   }
  }
 }
 const front=wind?f.frame(-w/2,0,-PI/2):f.frame(bridge?-21.6:0,d/2);
 if(wind){
  front.box(0,1.97,.586,5.85,3.97,1.23,wall);
  front.block(0,.586,5.85,1.23);
  front.box(0,4.01,.618,6.13,.25,1.68,cap);
 }else if(bridge){
  for(const x of [-12.66,-8.44,8.44,12.66])for(const y of [3.91,7.73]){
   front.box(x,y,.29,.94,.64,.5,'#c4c0b5',0,'metal');
   front.rod([x,y,.53],[x,y,.571],.253,'#676d6a',10);
   front.box(x,y,.58,.56,.43,.05,'#71797b',0,'metal');
   for(let k=0;k<3;k++)front.box(x,y+(k-1)*.113,.625,.51,.038,.051,'#babcb7',0,'metal');
  }
 }else{
  const end=f.frame(w/2,0,PI/2);
  for(const x of [-12,-9.82,-7.64,-5.46]){
   end.cyl(x,6.11,1.12,.684,.684,12.87,'#a2acaf',12,'metal');
   for(const y of [1.23,5.28,9.41,12.42])end.cyl(x,y,1.12,.723,.723,.14,'#767d80',12,'metal');
   end.rod([x,2.29,.96],[x,2.29,0],.592,'#a8adae');
  }
  end.block(-8.71,.92,8.03,1.88);
  end.box(8.47,3.59,.2,6.55,7.25,.38,'#6b7882',0,'metal');
  end.block(8.47,.23,6.55,.456);
  for(let k=0;k<22;k++)end.box(8.47,.21+.31*k,.42,6.22,.27,.074,'#a9b0ac',0,'metal');
  end.box(8.47,7.27,.87,7.21,.195,2.05,'#577e98',0,'metal');
  end.ground(rectAt(8.47,4.52,9.5,9.04),'asphalt');
 }
 northEntry({f:front.frame(0,wind?1.19:.05),w:7,road:wind?4:bridge?10:6},info,{type:'lab'});
}

// Swan-neck pedestrian lanterns, hung over the red walk rather than the road.
function eastLamp(f,h=4.55){
 const c='#263337';
 f.clear(0,0,.62,.62);
 f.continuous(()=>{
  f.cyl(0,.372,0,.081,.134,.82,c,8,'metal');
  f.cyl(0,h*.5,0,.041,.064,h,c,7,'metal');
  let start=[0,h,0];
  for(let i=1;i<=6;i++){
   const p=[.43*(1-cos(i*PI/6)),h+.45*sin(i*PI/6),0];
   f.rod(start,p,.037,c);start=p;
  }
  f.cyl(.86,h-.12,0,.099,.145,.255,c,8,'metal');
  f.cyl(.86,h-.292,0,.136,.391,.14,c,10,'metal');
  f.oval(.86,h-.371,0,.294,.072,.294,'#fff4d5','lit');
 });
 f.light(.86,h-.47,0,1.47);
}
// Retain the broken alignment of the eastern boundary. Face individual
// fieldstones only at pedestrian LOD, with a continuous backing at distance.
function eastBoundary(B,points){
 const R=randomSeed(244458),tones=['#9a978b','#9d9385','#8b8a82','#807d76','#706e66','#8b8777','#948679'];
 for(let i=1;i<points.length;i++){
  const [x,z]=points[i-1],dx=points[i][0]-x,dz=points[i][1]-z;
  const a=B.frame(x,z,-atan2(dz,dx)),length=hypot(dx,dz),n=Math.ceil(length/5.45);
  const H=u=>a.g(u,0)+2.14+.63*smooth((-a.pt(u,0)[1]-357)/56);
  a.block(length/2,0,length,.43);
  for(let k=0;k<n;k++){
   const u=k*length/n,v=(k+1)*length/n,h=H(u),j=H(v);
   a.beam([u-.049,h-1.77,0],[v+.049,j-1.77,0],.416,3.51,'#aaa89a','white');
   a.beam([u-.046,h,0],[v+.046,j,0],.507,.128,'#b9b3a6','stone');
   const was=forcedLOD;forcedLOD=2;
   try{
    // The retaining wall rises towards the north bend. Bed each course on
    // the same uneven joint as the course below, including across panels.
    // Ungridded aggregate avoids cutting a second ashlar grid across it.
    const height=mix(h,j,.5)-a.g((u+v)/2,0),rows=height>2.47?5:4;
    function bed(x,row){
     const offset=row>0&&row<rows ? .064*sin(x*1.89+row*1.32)+.012*sin(x*3.7-row):0;
     return mix(h,j,(x-u)/(v-u))-.072-(height+.051)*row/rows+offset;
    }
    for(let row=0;row<rows;row++){
     const count=6+floor(R()*4);
     let left=u;
     for(let l=0;l<count;l++){
      const right=l===count-1?v:u+(l+.664+.672*R())*(v-u)/count;
      const depth=.219+R()*.018,skew=(R()-.5)*.021;
      const p=(t,s)=>{
       const x=mix(left,right,t);
       return [x,mix(bed(x,row+1),bed(x,row),s),depth+skew*(s-.5)]
      };
      a.face([p(.058+.25*R(),.036),p(.734+.223*R(),.034),p(.984,.286+.462*R()),
       p(.725+.225*R(),.956),p(.04+.213*R(),.965),p(.016,.264+.445*R())],pick(tones,R),'white');
      left=right;
     }
    }
   }finally{forcedLOD=was}
  }
 }
}
// The east-wall cherry walk and the grass strip at the bend are visible
// in lgddb04 and lgddb11 (see campus/east.md). Bind only the younger
// trees. Keep the four feet on the verge, clear of the red pavers.
function eastTreeFrame(B,x,z,h){
 const heading=sin(x*56.19+z*7.37)*PI;
 const f=B.frame(x,z,-heading,B.g(x,z)),tie=1.024+.045*sin(z);
 // The stem inclines by .019 of its height over the first .676.
 const u=tie*.019/.676,r=h*.019+.014,arm=r+.024;
 f.ground(Array.from({length:12},(_,i)=>{
  const a=i*TAU/12,d=.399+.037*cos(3*a+x)+.039*sin(5*a+z);
  return [d*cos(a),d*sin(a)]
 }),'treewell');
 const was=forcedLOD;forcedLOD=2;
 try{
  f.cyl(u,tie,0,r,r,.149,'#3b3b31',8,'metal');
  for(const s of [-1,1]){
   f.box(u,tie-.022,s*arm,.608,.055,.054,'#715840',0,'wood');
   f.box(u+s*arm,tie+.031,0,.051,.052,.548,'#84684c',0,'wood');
   for(const m of [-1,1]){
    const a=s*(.445+.036*cos(z+m)),b=m*(.447+.024*sin(x+s));
    const end=u+s*(arm+.034),v=m*(arm+.024);
    f.beam([a,f.g(a,b)-.036,b],[end,tie+.112,v],.056,.053,
     s===m?'#7b6047':'#664f38','wood');
    f.box(end+s*.016,tie+.014,v+m*.015,.075,.035,.074,'#413d34',0,'metal');
   }
  }
 }finally{forcedLOD=was}
}
// Set each low granite kerb on the same polygonal alignment as the paint,
// including the mitres, with the joints falling across the slope.
function eastKerb(B,arc,side,from,to){
 const was=forcedLOD;forcedLOD=2;
 try{
  for(const offset of [3.735,5.733]){
   const path=arc.trace(arc.tForZ(from),arc.tForZ(to),side*offset);
   for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],dx=path[i][0]-x,dz=path[i][1]-z;
    const n=max(1,round(hypot(dx,dz)/1.184));
    const edge=t=>{
     const u=x+dx*t/n,v=z+dz*t/n;
     return [u,B.g(u,v)+.007,v]
    };
    for(let k=0;k<n;k++){
     const tone=k%7===0?'#aaa99f':k%3?'#c2c0b4':'#b6b5a9';
     B.beam(edge(k+.005),edge(k+.995),.143,.107,tone,'white')
    }
   }
  }
 }finally{forcedLOD=was}
}
function buildEast(B){
 const road=B.data.roads.find(r=>r.id===544369577);
 const arc=northLine(B,road.p.filter(([x,z])=>x>656&&z>=-469&&z< -148));
 const edge=[[734.4,-482.4],[732.6,-297.1],[707,-215.5],[675.2,-152.5]];
 const wall=northLine(B,edge),corner=[664.1,-485.9];
 eastBoundary(B,[corner,...edge]);
 const R=randomSeed(544369577);
 // Machine-laid spaces use the mobility module's shared car meshes and slope.
 function park(f,count,occupied,tag,color){
  const w=count*2.61;
  f.ground(rectAt(0,0,w,5.16),color);
  f.clear(0,0,w+.6,5.86);
  for(let k=0;k<=count;k++){
   const u=(k-count/2)*2.61;
   f.ground(rectAt(u,.012,.103,5.09),'white');
   if(occupied.includes(k)){
    const [x,z]=f.pt(u+1.305,0);
    (B.carPorts||=[]).push({x,z,a:f.a+(k%4?0:PI),tag});
   }
  }
  f.ground(rectAt(0,-2.54,w,.109),'white');
 }
 const parking=arc.tForZ(-433.3);
 park(arc.at(parking,8.34,-PI/2),9,[0,2,3,5,6,7],'博留公寓','path');
 // The courtyard walk leads to the long dormitory opposite the cherry lane,
 // turns behind No. 6 and leaves the principal carriageway completely clear.
 const inner=[[585.53,-453.7],[585.69,-428.9],[636.2,-429.1],[636.7,-394.85],[680.3,-395.5],[686,-390]];
 const link=[[636.48,-428.98],[636.1,-460.5],[643.3,-468.34],[671.67,-468.8]];
 const six=[[676.3,-430.79],[687.4,-430.8],[690.41,-428.33],[690.24,-404],
  [687.71,-397.73],[685,-393.4]];
 const gate=[[686,-356.32],[686,-390],[693.9,-399.64],[706,-400.09],[714.12,-400.49]];
 const west=[[585.67,-428.97],[567.47,-428.46],[567.4,-410.25],[549.9,-405.9]];
 for(const p of [inner,link,six,gate,west]){
  B.path(p,p===gate?4.82:3.32,p===gate?'asphalt':'paving');
  for(let k=1;k<p.length;k++){
   const [x,z]=p[k-1],dx=p[k][0]-x,dz=p[k][1]-z;
   B.clear(x+dx/2,z+dz/2,hypot(dx,dz)+2.12,4.45,-atan2(dz,dx));
  }
 }
 for(const [x,z] of [[699.16,-396.84],[689.31,-390.21],[689.31,-379.4],[689.31,-360.75]]){
  const lamp=B.frame(x,z,0,B.g(x,z));
  lamp.continuous(()=>{
   lamp.cyl(0,1.79,0,.052,.095,3.62,'#293436',7,'metal');
   lamp.cyl(0,3.91,0,.369,.069,.62,'#e8e7dc',8,'lit');
   lamp.cyl(0,4.21,0,.392,.432,.098,'#303534',8,'metal');
  });
  lamp.light(0,3.96,0,1.11);
 }
 // A red court, pale cross and stone approach. The door is the original
 // opening on the inner side of the U-shaped footprint.
 B.clear(585.5,-442,43.86,36.82);
 B.ground(rectAt(585.55,-451.62,38.97,13.44),'brick');
 B.path([[566.3,-451.2],[605.06,-451.2]],1.06,'paving');
 B.path([[585.53,-460.81],[585.64,-444.84]],1.24,'paving');
 for(const x of [572.07,598.92]){
  B.path([[x,-460.81],[x,-429.09]],1.62,'path');
  for(const z of [-458,-454.3,-450.6,-446.9]){
   const t=B.frame(x-2.69,z,0,B.g(x-2.69,z));
   t.box(0,1.28,0,.158,2.65,.158,'#514e45',0,'wood');
   t.box(0,2.59,0,3.15,.15,.16,'#766752',0,'wood');
   t.box(0,2.66,0,.171,.19,3.72,'#584f42',0,'wood');
   t.oval(.04,2.69,0,1.17,.29,2.09,'#456137','leaf');
   t.box(1.23,2.65,0,.106,.15,3.73,'#736656',0,'wood');
  }
 }
 function border(x,z,w,d,h,color){
  const n=Math.ceil(max(w,d)/1.83);
  for(let i=0;i<n;i++){
   const t=(i+.5)/n-.5,u=x+(w>d?t*w:0),v=z+(w>d?0:t*d);
   const y=B.g(u,v),a=w>d?w/n:w,b=w>d?d:d/n;
   B.box(u,y+h*.35,v,a,h*.93,b,color,0,'leaf');
   B.oval(u,y+h*.783,v,a*.56,h*.29,b*.555,color,'leaf');
  }
 }
 for(let s of [-1,1]){
  const x=585.62+s*2.54;
  for(let k=0;k<4;k++){
   const z=-442.97+k*4.11,t=B.frame(x,z,0,B.g(x,z));
   t.cyl(0,.25,0,.077,.099,.5,'#3d4543',8,'metal');
   t.cyl(0,.536,0,.069,.069,.116,'#f6efdd',8,'lit');
   t.cyl(0,.628,0,.087,.082,.078,'#52554c',8,'metal');
  }
  const c=585.64+s*7.39;
  border(c,-440.71,8.11,1.29,.54,'#a0a844');
  border(c+s*2.11,-433.51,4.54,1.12,.49,'#b4b451');
  border(c-s*3.45,-438.08,1.03,4.23,.57,'#92983c');
  for(let [x,z] of [[c,-436.9],[c+9.14*s,-432.74],[c+8.63*s,-442.75]]){
   const h=B.g(x,z);
   B.cyl(x,h+.33,z,.052,.107,.72,'#574638',8,'bark');
   B.oval(x,h+.97,z,.841,.807,.842,'#406133','leaf');
  }
  eastLamp(B.frame(585.6+s*5.43,-444.1,s>0?PI:0,B.g(585.6+s*5.43,-444.1)),3.72);
  for(let x of [585.72+s*10.31,585.66+s*18.54]){
   B.tree(x,-443.23,5.63+R()*.96,'decid');
   B.tree(x,-435.57,4.73+R()*.83,'cherry');
  }
 }
 // The bridge and tunnel laboratory's granite marker and white-lined apron.
 B.ground([[569.5,-286.71],[597.67,-287.38],[597.43,-260.87],[569.5,-260.88]],'asphalt');
 B.path([[569.72,-271.8],[561.31,-273.24],[550.42,-279.28],[541.72,-281.12]],5.6,'asphalt');
 park(B.frame(586.88,-267.14,PI),6,[0,1,4],'桥隧研发基地','asphalt');
 const stone=B.frame(576.77,-280.74,.024,B.g(576.77,-280.74));
 stone.box(0,.087,0,8.85,.33,1.06,'#867967');stone.block(0,0,8.79,1.09);
 const bevel=[[-3.69,.241],[4.17,.241],[3.34,1.91],[-4.15,1.91],[-4.29,1.65]];
 for(const [i,p] of bevel.entries()){
  const [x,y]=p,[u,v]=bevel[(i+1)%bevel.length];
  stone.face([[x,y,.39],[x,y,-.39],[u,v,-.39],[u,v,.39]],'#978e80');
 }
 for(const s of [-1,1]){
  const poly=bevel.map(([x,y])=>[x,y,s*.39]);stone.face(s>0?poly:poly.reverse(),'#b8ad9b');
 }
 stone.sign(-.17,1.05,.41,6.61,.86,'桥隧研发基地','#946c19',null,0,'kai');
 border(576.8,-279.64,9.96,1.08,.35,'#969430');
 for(const [x,z] of [[596.3,-275.06],[594.77,-277.41]])B.tree(x,z,8.83,'pine');
 B.path([[596.4,-280.57],[659.89,-281.33],[665.46,-268.45],[665.5,-230.8],[661.23,-225.71],[626.6,-225.24]],4.61,'asphalt');
 B.path([[665.45,-259.66],[667.01,-324.07],[676.99,-330.24],[710.69,-330.08],[717,-327.1]],3.32,'paving');
 B.path([[631.2,-135.48],[639.6,-132.46],[643.19,-132.31]],2.96,'paving');
 // Keep the north stair and the freight entrance visible across their paved aprons.
 B.clear(695.8,-406.9,22.24,26.7);
 B.clear(661.22,-259.13,9.84,13.41);
 B.clear(690.59,-420.73,9.69,14.39);
 // Red walks on either side of the realigned drive. Leave the western
 // shoulder clear where the carriageway squeezes past No. 7.
 for(const s of [-1,1]){
  const left=s<0;
  for(const [start,end] of left?[[0,arc.tForZ(-400.8)],[arc.tForZ(-380.5),arc.length]]:[[0,arc.length]]){
   arc.ribbon(start,end,4.735*s,2.16,'curb');
   arc.ribbon(start,end,4.735*s,1.83,'brick');
  }
  for(let t=11+(left?11.2:0);t<arc.length;t+=22.41){
   const f=arc.at(t,s*5.343,left?0:PI);
   if(northClear(f.x,f.z,.47)&&!isRoad(f.x,f.z,.272)&&
     hypot(f.x-723.85,f.z+285)>6.7&&!overlaps(reserved,f.x,f.z,.22))eastLamp(f);
  }
  for(let t=2.87+(left?2.3:0);t<arc.length-1.37;t+=5.32){
   const [x,z]=arc.pt(t,6.78*s);
   if(left&&(z> -430&&z< -333||z> -331.87&&z< -324.14))continue;
   if(!left&&abs(t-parking)<15)continue;
   if(!left&&x>wall.pt(wall.tForZ(z))[0]-1.11)continue;
   if(!northClear(x,z,1.16)||isRoad(x,z,1.21)||overlaps(reserved,x,z,.95))continue;
   const height=5.34+1.27*R();
   B.tree(x,z,height,'cherry');
   if(height<5.94&&x>706&&z< -254)eastTreeFrame(B,x,z,height);
  }
 }
 for(let z=-470;z<=-406;z+=6.38){
  for(let x of [726.24,731.54])if(northClear(x,z,1.88)&&!isRoad(x,z,1.7))
   B.tree(x,z,6.23+R()*3.1,x>730?'decid':'pine');
 }
 // The 2026 repair report names the east health walk among several
 // roads with replacement metasequoias. Infer a staggered second rank
 // between the cherries and wall. The published 31 is campus-wide.
 for(let i=0;i<10;i++){
  const z=arc.pt(2.87+(15.5+2*i)*5.32,6.78)[1];
  const x=wall.pt(wall.tForZ(z))[0]-1.814-.093*sin(i);
  if(!northClear(x,z,1.29)||isRoad(x,z,1.2)||overlaps(reserved,x,z,.91))continue;
  B.tree(x,z,i===2||i===7?8.79+.129*i:12.87+2.36*sin(i*1.81),'redwood');
 }
 eastKerb(B,arc,1,-398.6,-259.1);
 eastKerb(B,arc,-1,-322.6,-259.1);
 border(695.37,-335.38,31.08,1.27,.443,'#979a3f');
 border(700.16,-320.21,1.24,15.79,.516,'#758438');
}
