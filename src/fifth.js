// The building has a lower street side and three dining levels. The first
// dining room meets the hillside directly. Stair positions and the low
// vestibule are game connections, not a surveyed egress plan.
function fifthLanding(R,entries){
 const {id,X,b,l,h}=R,stairs=entries[id].stairs=[];
 const levels=['fivebase','five','five2','five3'],n=levels.indexOf(id);
 const names=['坡下门厅','餐厅一楼','餐厅二楼','餐厅三楼'];
 for(const side of [-1,1]){
  const target=n-side;if(!levels[target])continue;
  const x=side*4.077,z=l-.137,p=b.frame(x,z,Math.PI),up=side<0;
  const title=(up?'上楼 · ':'下楼 · ')+names[target];
  const edge='#494e4d',glaze='#81918f',white='#edece4';
  p.box(0,1.493,0,1.978,2.986,.216,edge,0,'metal');
  for(const s of [-1,1]){
   p.box(.451*s,1.369,.121,.866,2.7,.089,'#696c67',0,'metal');
   p.box(.451*s,1.643,.171,.664,1.635,.061,glaze,0,'glass');
   p.box(.451*s,.131,.188,.846,.229,.031,'#a5a7a1',0,'metal');
   for(const y of [.84,2.441])p.box(.451*s,y,.195,.663,.046,.022,edge,0,'metal');
   p.rod([s*.13,.981,.259],[s*.13,1.69,.259],.017,'#e5d5ac');
   for(const y of [1.02,1.65])p.rod([s*.13,y,.18],[s*.13,y,.261],.015,'#d3cec1');
  }
  p.box(0,2.837,.168,1.919,.436,.107,'#1a4745',0,'metal');
  p.sign(0,2.842,.234,1.666,.209,title,white);
  p.box(0,3.084,.178,2.032,.076,.18,white,0,'lit');
  // An edge strip, rather than a second stair mesh occupying the lobby.
  p.box(0,.01,.465,1.887,.017,.462,'#c5bfaa');
  for(let j=0;j<3;j++)p.box(0,.021,.506+j*.066,1.847,.006,.02,'#565d5e',0,'metal');
  R.block(x,z-.132,1.972,.35);
  stairs.push({x:X+x,z:l-1.174,up,label:title,to:levels[target],range:5.22});
 }
 // The plaque faces people entering, as well as those looking back.
 const z=l-6.28;
 b.box(0,3.239,z,2.318,.405,.075,'#1d4843',0,'metal');
 b.sign(0,3.245,z+.043,1.77,.224,names[n]+(n===1?'　·　正门':''),'#f6f0dc');
 b.sign(0,3.245,z-.043,1.818,.207,'楼 梯 间　·　出 口','#f6f0dc',null,Math.PI);
 for(const s of [-1,1])b.rod([s*.885,3.428,z],[s*.885,h,z],.014,'#363a3a');
}

function buildFifthLevels({entries,shell,fern,reader,meal,steam,rect,foodSurface,counterShield,tileMat,workMat,labelMat}){
 const side=[-1,1],pi=Math.PI,white='#f1eee4',metal='#9ba6a7',dark='#292d30',slate='#464744',
  oak='#bc8955',oak2='#825634',teal='#27544e',warm='#fff9e3';
 function exitSign(b,x,y,z,ceilY){
  const saved=forcedLOD;
  try{
   forcedLOD=2;
   const p=b.frame(x,z);
   p.box(0,y,0,.64,.21,.054,'#17b35e',0,'lit');
   p.box(0,y+.123,0,.72,.036,.062,'#cfd5d2',0,'metal');
   p.box(0,y-.123,0,.72,.036,.062,'#cfd5d2',0,'metal');
   for(const s of side)p.box(s*.34,y,0,.04,.21,.062,'#cfd5d2',0,'metal');
   p.box(0,y+.153,0,.74,.024,.066,'#3c4345',0,'metal');
   p.sign(0,y,.042,.58,.15,'安全出口','#f8fff9',null,0);
   p.sign(0,y,-.042,.58,.15,'安全出口','#f8fff9',null,pi);
   for(const s of side){
    p.rod([s*.24,y+.155,0],[s*.24,ceilY,0],.01,'#43494a');
    p.box(s*.24,ceilY-.012,0,.055,.024,.055,'#43494a',0,'metal');
   }
  }finally{forcedLOD=saved}
 }
 function acCassette(b,x,y,z){
  const saved=forcedLOD;
  try{
   forcedLOD=2;
   const p=b.frame(x,z),y0=y-.03;
   p.box(0,y+.22,0,.74,.39,.74,'#242729',0,'metal');
   p.box(0,y+.018,0,.94,.036,.94,'#dcdbd4');
   p.box(0,y-.014,0,.9,.032,.9,'#f2f1ea');
   for(const d of side){
    p.box(0,y0-.004,d*.355,.58,.012,.068,'#282c2f',0,'metal');
    p.box(0,y0-.009,d*.355,.54,.006,.016,'#c8c7bf');
    p.box(d*.355,y0-.004,0,.068,.012,.58,'#282c2f',0,'metal');
    p.box(d*.355,y0-.009,0,.016,.006,.54,'#c8c7bf');
   }
   p.box(0,y0-.003,0,.5,.01,.5,'#5a5c59',0,'metal');
   for(let g=-4;g<=4;g++)p.box(0,y0-.008,g*.05,.46,.008,.022,'#e8e7df');
   p.box(.355,y0-.004,.355,.06,.01,.06,'#393d40',0,'metal');
   p.box(.355,y0-.008,.355,.018,.006,.018,'#36d67a',0,'lit');
  }finally{forcedLOD=saved}
 }
 // Low entrance. A full-width floor lies above the small outside windows.
 // Only the first flight is playable. The landing links to the upper room.
 function vestibule(){
  const R=shell('fivebase',6400,15.9,13.4,4.28,'quartz','#e3e2da','#484e4f',4.04);
  const {b,a,l,h,panel}=R,n=10,tread=.312,rise=.164,base=.084,run=n*tread;
  for(const s of side){
   R.windows(s,8,10.778,2.195,3.538);
   b.box(s*(a-.069),.633,0,.135,1.265,2*l,'#7b7264');
   b.box(s*(a-.081),1.279,0,.164,.071,2*l,'#403d39',0,'metal');
   for(let i=0;i<7;i++)b.box(s*(a-.139),.657,(i-3)*1.86,.009,1.196,.026,'#5c564c');
   for(let j=-1;j<=1;j++){
    panel(s*3.672,j*4.086,3.385,.313,h-.452,'#fffded');
    const z=j*4.086;
    b.box(s*4.62,h-.158,z+1.674,6.6,.316,.379,'#d7d7cf');
   }
   const x=s*3.797;
   b.box(x,h*.5,-2.41,.471,h,.491,white);
   b.box(x,.569,-2.41,.519,1.138,.545,'#827869');
   b.box(x,.082,-2.41,.536,.165,.57,slate);
   R.block(x,-2.41,.526,.557);
   // Timber bench and a kick plate along the inside return, out of the
   // stairs' swept path. Side doors stand for the shop thresholds.
   const p=b.frame(s*5.092,l-.177,pi);
   p.box(0,1.724,0,4.947,3.448,.217,'#dfded6');
   p.box(0,1.55,.135,4.712,3.066,.148,'#343c3f',0,'metal');
   for(let k=-1;k<=1;k++){
    p.box(k*1.539,1.679,.231,1.446,2.212,.074,'#74888b',0,'glass');
    p.box(k*1.539,1.269,.288,1.453,.077,.024,'#d4d6cf');
    p.box(k*1.539,2.841,.269,1.532,.054,.043,metal,0,'metal');
   }
   for(let j=-2;j<=2;j++)p.box(0,.408,.895+j*.09,3.538,.063,.081,
     j%2?oak:'#b47c4d',0,'wood');
   for(const k of [-1,0,1]){
    const x=k*1.484;
    p.box(x,.345,.895,.069,.064,.448,dark,0,'metal');
    for(const z of [.724,1.066])p.box(x,.171,z,.064,.342,.054,dark,0,'metal');
   }
   R.block(s*5.092,l-.812,4.801,1.219);
   fern(R,s*6.695,-4.924,1.718);
   // White cheek walls and continuous pipe rails follow the nosings.
   b.box(1.637*s,h*.5,-3.268,.197,h,6.699,'#e7e6df');
   R.block(1.637*s,-3.268,.197,6.699);
   const xrail=1.366*s;
   b.rod([xrail,1.014,base+.218],[xrail,1.014,base],.031,metal);
   b.rod([xrail,1.014,base],[xrail,1.014+n*rise,base-run],.031,metal);
   b.rod([xrail,1.014+n*rise,base-run],[xrail,1.014+n*rise,base-run-1.439],.031,metal);
   for(const i of [0,3,6,9]){
    const y=.986+rise*i,z=base-tread*i;
    b.rod([xrail,y,z],[xrail,y-.149,z],.016,slate);
    b.rod([xrail,y-.149,z],[s*1.591,y-.149,z],.016,slate);
   }
  }
  for(let i=0;i<n;i++){
   const z=base-(i+.5)*tread,y=(i+1)*rise;
   b.box(0,y*.5,z,3.123,y,tread+.001,'#b2ada4');
   b.box(0,y-.019,z,3.127,.038,tread+.012,'#d5d1c7');
   b.box(0,y+.002,z+tread*.32,3.129,.006,.027,'#766954',0,'metal');
   b.step(0,z,3.12,tread,y);
  }
  b.box(0,n*rise*.5,base-run-.797,3.118,n*rise,1.594,'#c7c3ba');
  b.step(0,base-run-.797,3.116,1.599,n*rise);
  const z=base-run-1.591,t=1.78;
  b.box(0,h/2,z-.062,3.119,h,.126,'#ccc9bd');
  R.block(0,z-1,3.1,2.003);
  b.box(0,2.723,z+.018,t,2.158,.102,'#444c4d',0,'metal');
  for(const s of side){
   b.box(s*.426,2.733,z+.094,.763,2.041,.083,'#838e8d',0,'glass');
   b.box(s*.426,2.61,z+.147,.764,.07,.032,white);
   b.rod([s*.112,2.546,z+.193],[s*.112,3.103,z+.193],.018,'#f0d69b');
  }
  b.box(0,3.588,-.071,3.32,.521,.263,teal,0,'metal');
  b.sign(0,3.598,.067,2.865,.281,'上楼去餐厅一楼　↑',white);
  for(const x of [-1,1])b.rod([x,3.814,0],[x,h,0],.025,dark);
  panel(0,-2.061,1.61,.27,h-.171,'#fffcf0');
  for(let i=0;i<4;i++)b.box(0,h-.148,1.187+i*1.471,15.848,.139,.105,'#747774',0,'metal');
  panel(0,3.516,.31,4.037,h-.292);
  exitSign(b,-2.18,3.36,3.38,h);
  entries.fivebase.stairs=[{x:R.X,z:base-run-.367,to:'five',label:'上楼 · 餐厅一楼',up:true,range:6.5}];
  R.close();
 }
 // Put the dishes on the existing counter. All fine parts stay inside the
 // counter footprint, away from the aisle between the stairs and the seats.
 function dishReturn(p,top){
  const saved=forcedLOD;
  try{
   forcedLOD=2;
   for(let i=-1;i<=1;i++){
    const x=i*1.427;
    for(const s of side){
     p.box(x,1.041,.64+s*.374,1.036,.039,.029,metal,0,'metal');
     p.box(x+s*.517,1.041,.64,.03,.039,.765,metal,0,'metal');
    }
    p.box(x,.782,1.099,.598,.211,.029,teal,0,'metal');
    p.sign(x,.783,1.119,.426,.147,['餐盘','碗碟','筷勺'][i+1],white);
   }
   for(let j=0;j<(top?3:5);j++){
    const q=p.frame(-1.43,.634,.034*Math.sin(j*2.4),1.042+.027*j);
    q.box(0,.009,0,.552,.018,.386,'#517773',0,'metal');
    q.box(0,.018,0,.521,.006,.354,'#6e9990',0,'flat');
   }
   for(const s of side){
    const x=s*.176,z=.614+s*.094,count=top?3+s:4-s;
    for(let j=0;j<count;j++)
     p.cyl(x,1.098+j*.037,z,.128,.081,.111,'#dddccf',12);
    const y=1.153+(count-1)*.037;
    p.cyl(x,y,z,.115,.116,.007,'#9d9c90',12);
    p.cyl(x,y+.004,z,.087,.09,.005,'#c3c2b7',10);
   }
   const rack=p.frame(1.404,.603,.057,1.042);
   rack.box(0,.076,0,.439,.151,.283,'#7a898a',0,'metal');
   rack.box(0,.152,0,.415,.016,.264,dark,0,'flat');
   for(let j=0;j<12;j++){
    const x=(j%6-2.5)*.053,z=(j<6?-.05:.05);
    rack.rod([x,.146,z],[x+.037*Math.sin(j*1.439),.272+.053*Math.cos(j),z*1.36],
     .009,j%3===0?metal:'#4e403a',6);
   }
  }finally{forcedLOD=saved}
 }
 function dining(top){
  const R=shell(top?'five3':'five2',top?6600:6500,24.8,22.32,4.626,'quartz','#efece3',top?'#372d29':'#57544b',4.18);
  const {b,a,l,h,panel,planes,floor}=R,smoke=[],zServe=-8.182;
  const tint=top?'#544032':'#c98d49';
  for(const s of side){
   R.windows(s,12,17.732,.818,3.782);
   b.box(s*(a-.135),.386,0,.258,.556,17.773,'#dfdfd9');
   for(let i=0;i<54;i++)b.box(s*(a-.284),.391,-8.585+i*.324,.053,.423,.113,'#ebe9e0');
   // Vertical oak grain downstairs, white plaster over brown panelling above.
   for(const z of [-5.782,.291,6.361]){
    const x=s*6.229,p=b.frame(x,z);
    p.box(0,h*.5,0,.776,h,.774,top?'#eeede6':oak,0,top?'stone':'wood');
    p.box(0,.638,0,.803,1.275,.802,tint,0,'wood');
    p.box(0,.066,0,.821,.132,.832,dark,0,'metal');
    p.box(0,1.291,0,.825,.046,.821,top?dark:oak2,0,'metal');
    if(!top)for(let j=-2;j<=2;j++){
     p.box(j*.146,2.773,.395,.009,2.904,.009,'#9d774c',0,'wood');
     p.box(-s*.395,2.773,j*.146,.009,2.904,.009,'#98754d',0,'wood');
    }
    if(z>0&&z<4){
     p.box(0,2.027,.41,.443,.612,.043,'#166343');
     p.sign(0,2.051,.439,.356,.169,'出 口','#f8f7ed');
    }
    R.block(x,z,.823,.827);
   }
   const back=b.frame(s*8.434,l-.217,pi);
   back.box(0,1.71,0,5.44,3.418,.327,top?'#943028':'#ab7a47');
   back.box(0,.606,.124,5.43,1.21,.18,tint,0,'wood');
   back.sign(0,2.357,.177,3.812,.437,s===1?'餐　具　回　收':'珍 惜 粮 食',white);
   back.box(0,.473,.645,4.508,.946,.897,'#717a79',0,'metal');
   back.box(0,.969,.644,4.631,.079,1.051,white);
   for(let i=-1;i<=1;i++)back.box(i*1.427,1.023,.64,1.014,.035,.735,dark);
   if(s>0)dishReturn(back,top);
   R.block(s*8.434,l-.727,5.451,1.378);
   fern(R,s*11.339,l-1.746,1.528);
  }
  // The second room has continuous honey-coloured wood strips. On the
  // third they form separate islands between black cassette coves.
  if(!top){
   for(let i=-6;i<=6;i++)b.box(i*1.959,h-.154,0,.138,.284,2*l,'#252525',0,'metal');
   for(let i=-41;i<=41;i++){
    const x=i*.294;
    if(Math.abs(x)<.14||Math.abs(x)>12.02)continue;
    b.box(x,h-.302,0,.109,.256,22.267,i%3?'#b7864f':'#a6763f',0,'wood');
   }
   for(let k=-2;k<=2;k++){
    const z=k*4.36;
    for(let i=-3;i<=2;i++)panel((i+.5)*3.92,z,.278,3.527,h-.411,'#fffbef');
   }
   for(const x of [-6.229,6.229])b.box(x,h-.421,0,.909,.379,l*2,'#eeeee8');
   for(const z of [-5.782,.291,6.361])b.box(0,h-.413,z,2*a,.391,.913,'#efeee7');
   exitSign(b,-1.85,3.48,-2.18,h-.3);
   exitSign(b,1.85,3.48,2.18,h-.3);
  }else{
   for(const s of side){
    for(const x of [3.58,10.491]){
     b.box(s*x,h-.325,0,.756,.447,2*l,'#f0efe8');
     panel(s*x,0,.427,19.988,h-.548,'#fffdf4');
     for(let i=0;i<10;i++)b.cyl(s*(x-.691),h-.54,-9.243+i*2.054,.077,.077,.052,'#fffdea',8,'lit');
    }
    for(const z of [-8.83,-3.854,1.146,6.146]){
     for(let i=-7;i<=7;i++)b.box(s*(6.979+i*.32),h-.332,z,.145,.163,3.314,oak,0,'wood');
     b.box(s*6.979,h-.343,z+2.093,5.224,.229,.127,'#3e4242',0,'metal');
    }
    // Iconic square 4-way cassette ceiling AC units between wood-slat islands and light troughs.
    for(const z of [-6.09,-1.105,3.895])acCassette(b,s*7.45,h-.42,z);
    for(const z of [-2.36,2.36])acCassette(b,s*1.98,h-.42,z);
   }
   for(let k=-2;k<=2;k++){
    const z=k*4.72;
    b.box(0,h-.399,z,1.735,.24,1.731,'#efeee8');
    b.box(0,h-.533,z,1.323,.056,1.322,'#51514d',0,'metal');
    for(let i=-5;i<=5;i++)b.box(0,h-.564,z+i*.114,1.221,.042,.047,'#b5b3a6');
    for(const s of side)b.box(s*1.103,h-.484,z,.111,.197,4.396,oak,0,'wood');
   }
   exitSign(b,-1.98,3.48,0,h);
   exitSign(b,1.98,3.48,-4.72,h);
   // Red-backdrop campus dining cultural wall on the unobstructed left-center back wall bay.
   const savedWall=forcedLOD;
   try{
    forcedLOD=2;
    const cw=b.frame(-3.695,l-.11,pi);
    cw.box(0,1.84,0,3.64,3.12,.12,'#a82224');
    cw.box(0,.14,.01,3.66,.28,.14,tint,0,'wood');
    for(const s of side)cw.box(s*1.835,1.84,.015,.04,3.16,.14,'#372d29',0,'metal');
    cw.box(0,3.44,.06,3.71,.08,.2,'#372d29',0,'metal');
    cw.box(0,3.39,.09,3.56,.028,.08,'#ffefc4',0,'lit');
    cw.box(0,.295,.072,3.56,.022,.036,'#ffe8b0',0,'lit');
    cw.box(0,2.06,.068,2.6,.02,.014,'#f3d489',0,'lit');
    cw.sign(0,2.38,.072,3.16,.34,'校园火锅 · 凌水风味','#fffdf6');
    cw.sign(0,1.76,.072,2.48,.17,'五 史 堂 三 层  ·  欢 迎 品 尝','#fcecd2');
   }finally{forcedLOD=savedWall}
  }
  // Retain the recognisable pale granite aisle. Tables are placed along
  // its edges. The small counter repeats the original hand-drawn menu atlas.
  const c=floor.c;
  for(const s of side){
   rect(c,s*2.04-.05,-7.321,.1,18.167,top?'#857767':'#baa688');
   rect(c,s*2.13-.012,-7.321,.024,18.167,'#a89986');
   for(const x0 of [4.153,9.136]){
    for(let i=0;i<4;i++){
     if(top&&x0===4.153&&(i===0||i===3))continue;
     const x=s*x0,z=-4.319+i*3.458,p=b.frame(x,z);
     const w=top?2.163:2.597,d=.846;
     p.box(0,.746,0,w,.063,d,top?'#ae7b4b':'#e2aa5d',0,'wood');
     foodSurface(R,x,.779,z,w-.02,d-.02);
     p.box(0,.694,0,w-.06,.058,d-.061,dark,0,'metal');
     for(const k of side)for(const j of side){
      const xx=k*(w*.5-.132);
      p.beam([xx,.021,j*.366],[xx*.894,.688,j*.304],.047,.046,dark);
      floor.contact(x+xx,z+j*.366,.142);
      const u=k*w*.243,v=j*.735,q=p.frame(u,v,j>0?0:pi);
      q.box(0,.444,0,.418,.052,.413,top?'#86664f':'#cca976',0,'wood');
      for(const m of side){
       q.rod([m*.19,0,.184],[m*.166,.777,.176],.015,dark,6);
       q.rod([m*.19,0,-.177],[m*.173,.436,-.151],.016,dark,6);
       floor.contact(x+u+m*.19,z+v,.146);
      }
      q.box(0,.747,.169,.411,.154,.047,top?'#613a32':'#bf8c50',0,'wood');
     }
     R.block(x,z,w,1.904);
     if((s===1?1:0)+i+(x0>8?1:0)===(top?3:2)){
      reader(R,x-w*.243,z+.735,pi,(i+3+(top?2:0))%6,'eat');
      meal(p,-w*.243,.163,.793);smoke.push([x-w*.243-.087,.905,z+.163]);
     }else if(i===1||i===3){
      p.box(0,.862,0,.212,.165,.126,'#efefe7');
      p.box(0,.966,0,.153,.06,.037,white);
     }
    }
   }
  }
  b.box(0,3.634,zServe-.31,24.68,1.159,1.372,top?'#eeeae1':'#d8c19d');
  for(let i=0;i<4;i++){
   const x=(i-1.5)*5.996,p=b.frame(x,zServe),idx=(i+(top?2:1))%5;
   p.box(0,.446,0,5.983,.892,1.053,tint,0,'wood');
   if(!top)planes.wall(tileMat,x,.48,zServe+.537,5.938,.821);
   else for(let k=-10;k<=10;k++)p.box(k*.274,.487,.531,.019,.797,.019,'#694431',0,'wood');
   p.box(0,.927,0,6.003,.118,1.173,white);
   planes.wall(workMat,x,1.711,zServe-2.516,5.974,2.676);
   p.box(0,2.851,-.135,5.912,.734,.25,dark,0,'metal');
   planes.wall(labelMat,x,2.847,zServe+.004,5.6,.68,0,.001,1-(idx+1)/5+.002,.999,1-idx/5-.002);
   p.box(0,2.467,.036,5.741,.063,.257,'#fff6cf',0,'lit');
   for(let k=0;k<7;k++){
    const q=(k-3)*.627;
    p.box(q,1.014,0,.607,.082,.682,metal,0,'metal');
    foodSurface(R,x+q,1.057,zServe,.574,.639,(i+k)%6);
   }
   for(const m of side){
    p.box(m*2.53,1.284,0,.049,.616,.052,metal,0,'metal');
    p.box(m*2.894,1.583,-.388,.173,3.166,1.388,white);
   }
   p.box(0,1.56,.145,5.067,.053,.291,metal,0,'metal');
   counterShield(R,p,x,zServe,2.53,1.544,.228);
   if((i%2===0)===top)reader(R,x-.339,zServe-1.02,.105,i,'serve');
   smoke.push([x+.632,1.103,zServe]);
  }
  R.block(0,-9.392,24.775,3.828);
  fifthLanding(R,entries);
  steam(R,smoke);
  R.close();
 }
 vestibule();dining(false);dining(true);
}
