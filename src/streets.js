// 北门两侧的生活区。主朝向、转角、层台和路面都在原始楼廓与道路上生成。
// The edge frame has its positive local z facing the street. Keep a separate
// vocabulary for the post-war brick blocks, the three Beishan groups and Boliu.
// DL-GX-122-01…05 (2026 protection plan, sheets 14–23). The five former
// staff houses were recorded as generic six-storey dormitories. Project
// wall corners, then register them to the Beichen/Xiuyuan crossing.
// The map road bends farther east south of it. Retreat No. 10 and No. 9
// by .91 and 1.85 m respectively to keep the same walking shoulder.
// x,z are centreline points between the gables. Width/depth exclude small
// balconies and stairs. For No. 11 the longer south face steps out by .68 m.
const dongshanHomes=new Map([
 [1384290196,{num:5, x:217.53,z:-505.72,a:.01378,w:29.04,d:8.94,grade:16.29,eave:10.12,ridge:12.34,brick:'#ad6751'}],
 [1384290197,{num:15,x:281.46,z:-507.20,a:.01934,w:59.82,d:9.52,grade:18.94,eave:9.61, ridge:12.54,brick:'#a96147'}],
 [1384290188,{num:11,x:282.71,z:-468.71,a:.01860,w:61.16,d:7.78,grade:18.94,eave:9.29, ridge:12.31,brick:'#ae7058'}],
 [1384290191,{num:10,x:275.80,z:-429.57,a:.01656,w:44.03,d:8.96,grade:18.51,eave:10.05,ridge:12.25,brick:'#a45f49'}],
 [1384290190,{num:9, x:277.41,z:-390.99,a:.01576,w:44.03,d:8.96,grade:18.48,eave:10.05,ridge:12.25,brick:'#a85f4e'}]
]);
// Apply corrections to geometry, occupancy and paving before any of them
// consume the old outlines. Retain NW, SW, SE, NE order on the short houses.
function alignNorthFootprint(info){
 const {id}=info;
 const home=dongshanHomes.get(id);
 if(home){
  if(info.northAligned)return;
  const {num,x,z,w,d,a}=home,l=w/2,r=d/2;
  const outline=[[-l,-r],[-l,r],[l,r],[l,-r]];
  if(num===11)outline.splice(2,0,[3-l,r],[3-l,r+.68],[l-3,r+.68],[l-3,r]);
  info.p=B.frame(x,z,a).coords(outline);
  info.l=3;
  info.northAligned=true;
  return
 }
 // The May 2025 property declarations supersede the map estimates.
 // The basement at the canteen and science park is below street level.
 if(/^大工北山1[0-3]舍$/.test(info.n))info.l=6;
 if(id===1384296480)info.l=2;
 if(id===277569362)info.l=15;
 if(id!==1384290164&&(id<1384290202||id>1384290210)||info.northAligned)return;
 info.northAligned=true;
 info.p=info.p.map(([x,z])=>{
  if(id===1384290164)return [x-5.36,z+(z< -197?2.54:.42)];
  if(z< -650)z+=id===1384290202?1.76:2.17;
  if(x>378)x-=2.31;
  return [x,z];
 });
}
function northStyle({id,n,l}){
 const dorm=/^大工北山(\d+)舍$/.exec(n),east=/^大工东山(\d+)栋$/.exec(n);
 if(id===1384296480)return {type:'dining',floors:2,pitch:4.88,width:3.18,paint:'#ddd6bf'};
 // Preserve the three-storey footprint of the small club house between
 // the C courts. The entrance is chosen from the existing street grades.
 if(id===1384296478)return {type:'club',floors:l,pitch:4.12,width:3.48,paint:'#d4c5ab',variant:2};
 if(dorm){
  const num=+dorm[1],zone=num<6?'A':num<10?'B':'C',c=zone==='C';
  return {type:c?'court':'hill',zone,num,floors:l,pitch:3.09,width:c?3.57:3.27,variant:c?0:4,
   paint:c?'#d3b792':(zone==='A'?['#d88764','#d7916b','#dd9270']:['#c97652','#cb7a59','#c57a58'])[num%3]};
 }
 if(east){
  const num=+east[1];
  return {type:'garden',num,floors:l,pitch:3.05,width:3.1,
   paint:['#aa6851','#b9785e','#b77e62','#c4a081','#ae6a54'][num%5],variant:3};
 }
 if(id===233806513)return {type:'annex',floors:8,pitch:3.28,width:3.52,paint:'#d4d2c5'};
 if(id===277569302)return {type:'waterside',floors:3,pitch:3.81,width:3.09,paint:'#aa755f',variant:3};
 if(n==='东灰楼'||n==='西灰楼')return {type:'grey',floors:3,pitch:3.28,width:3.02,paint:'#d6d1c6'};
 if(/^博留[1-9]舍$/.test(n))return {type:'boliu',floors:id===277569208?16:id===1381605752?8:l,pitch:3.24,width:3.15,paint:'#e2dfd4'};
 if(id===277569452)return {type:'crest',floors:l,pitch:3.45,width:3.24,paint:'#ae8270'};
 if(id===277569362)return {type:'tower',floors:3,pitch:4.07,width:3.85,paint:'#dbd8cc',variant:2};
 return null;
}
function northBuilding(B,info,bb){
 const home=dongshanHomes.get(info.id);
 if(home)return buildDongshanHouse(B,info,home);
 if(info.id===277568993)return boyuanDiningHall(B,info,bb);
 const style=northStyle(info);if(!style)return false;
 const p=info.p,{type,floors,pitch,width,paint,variant=0}=style,h=floors*pitch;
 const heights=p.map(pt=>terrain(...pt)),low=min(...heights)-.35;
 const grade=type==='dining'?terrain(...p[8])+.65:mix(low+.35,max(...heights),.54)+.22;
 const roof=grade+h,tri=T.ShapeUtils.triangulateShape(p.map(t=>new T.Vector2(...t)),[]);
 for(const idx of tri){
  const t=idx.map(i=>[p[i][0],roof,p[i][1]]);
  if((t[1][0]-t[0][0])*(t[2][2]-t[0][2])>(t[2][0]-t[0][0])*(t[1][2]-t[0][2]))t.reverse();
  B.face(t,'#797b77','roof');
 }
 if(info.n==='西灰楼'){
  // Only the north wing shows a low tiled roof above the pitch in the
  // university's 七七场 photos. Keep the Mingde Road cornice and flat roof.
  const [[x,z],[u,v]]=p,w=hypot(u-x,v-z)*.5+.36;
  const f=B.frame((x+u)*.5,(z+v)*.5,-atan2(v-z,u-x),roof);
  const l=[-w,.385,-.39],r=[w,.385,-.39],a=[-w,.385,11.93],b=[w,.385,11.93];
  const left=[5.31-w,2.44,5.77],right=[w-5.31,2.44,5.77];
  f.face([l,left,right,r],'#bcbcb5','shingle');
  f.face([b,right,left,a],'#adada8','shingle');
  f.face([a,left,l],'#b6b6ae','shingle');
  f.face([r,right,b],'#b6b6ae','shingle');
  for(const [from,to] of [[l,left],[a,left],[left,right],[r,right],[b,right]]){
   f.beam(from,to,.137,.172,'#898e8c','shingle');
  }
  f.box(0,.26,-.201,2*w,.223,.46,'#e3e1d7');
  f.box(0,.13,-.319,2*w,.059,.19,'#97978e',0,'metal');
  for(const side of [-1,1])f.box(side*(w-.205),.255,5.84,.408,.227,12.22,'#e3e1d7');
 }
 B.barrier(p);
 let area=0,best=-1e4,entry=null;
 for(let i=0;i<p.length;i++)area+=p[i][0]*p[(i+1)%p.length][1]-p[i][1]*p[(i+1)%p.length][0];
 for(let i=0;i<p.length;i++){
  let a=p[i],b=p[(i+1)%p.length];if(area>0)[a,b]=[b,a];
  const dx=b[0]-a[0],dz=b[1]-a[1],w=hypot(dx,dz),yaw=-atan2(dz,dx);
  const f=B.frame((a[0]+b[0])*.5,(a[1]+b[1])*.5,yaw,grade);
  const bays=max(1,round(w/width)),stride=w/bays;
  let recesses;
  const px=w/2,cap=type==='garden'?'#dbc3a4':'#ded9c8';
  f.face([[-px,low-grade,0],[px,low-grade,0],[px,.04,0],[-px,.04,0]],'#9f9383');
  // Basement windows are revealed where the flank crosses the hillside.
  if(min(f.g(-px,0),f.g(px,0))< -2.25)
   f.facade([-px,-3.05,.011],[px,-3.05,.011],3.04,bays,1,'#a3917e',3);
  const courtEnd=type==='court'&&w>15&&w<21&&abs(f.s)>.86;
  if(courtEnd){
   beishanEndWall(f,w,h,style);
  }else if(type==='court'&&w>18){
   // Leave the two balcony openings clear, including at the lowest
   // detail level. The returns and rear glazing are built below.
   for(const [l,r] of [[0,1],[2,bays-2],[bays-1,bays]])
    f.facade([l*stride-px,0,0],[r*stride-px,0,0],h,r-l,floors,paint);
  }else if(type==='dining'&&i===8){
   f.box(0,h*.5,-.2,w,h,.4,paint);
   northDiningHall(f,w,info);
  }else if(type==='annex'&&w<20){
   f.box(0,h*.5,-.121,w,h,.244,'#c7c4b7');
   f.box(w*.254,h*.5,.12,4.96,h+.63,.74,'#b2afa7');
   f.facade([-w*.46,.16,.028],[-w*.327,.16,.028],h-.39,1,floors,'#cac7bc');
   for(let j=1;j<floors;j++)f.box(0,pitch*j,.079,w,.084,.114,'#b4b2aa');
  }else if(type==='garden'&&floors===6&&bays>=7&&abs(f.c)>.8){
   recesses=dongshanBays(f,bays,stride,style)
  }else if(w>5.2)f.facade([-px,0,0],[px,0,0],h,bays,floors,paint,variant);
  else f.box(0,h*.5,-.09,w,h,.18,paint);
  f.box(0,h+.15,0,w+.19,.33,.32,cap);
  if(type==='grey'){
   f.box(0,.075,.057,w+.033,1.22,.159,'#777a73');
   f.box(0,.692,.118,w+.061,.069,.164,'#c4c0b0');
  }else f.box(0,.248,.046,w+.02,.54,.1,type==='hill'?'#aa6046':'#928679');
  if(w<5.2||type==='dining')continue;
  if(!courtEnd)northFacade(f,w,h,bays,stride,style,i,recesses);
  if(type==='tower'||type==='annex')continue;
  if(type==='crest'&&cos(yaw)>.8&&w>110)northRoofSign(f,h,w);
  if(w<11)continue;
  const foot=f.pt(0,3.6);
  if(inPoly(...foot,p)||overlaps(objects,...foot,1.1))continue;
  let road=25;
  for(let z=1;z<24;z++){
   if(isRoad(...f.pt(0,z))){road=z;break}
  }
  // Prefer an approachable forecourt over doors flush with the traffic lane.
  if(road<=2)continue;
  const score=cos(yaw)*11+min(w,32)-abs(f.g(0,0))*3-.6*road;
  if(score>best){best=score;entry={f,road,w}}
 }
 if(type==='waterside')watersideTerrace(B,p,grade,info);
 else if(entry)northEntry(entry,info,style);
 if(type==='tower')northScienceTower(B,p,roof,info);
 if(style.zone||type==='tower'||type==='club'||type==='dining'){
  const shell=objects.at(bb.x,bb.z).find(b=>b.p===p);
  if(shell)shell.roof=roof+(type==='tower'?.34:1.74);
  if(type!=='tower')info.roofSections=[[p,roof+.34]];
 }
 if(type!=='tower'&&type!=='crest'&&type!=='grey'){
  const x=bb.x,z=bb.z;
  if(inPoly(x,z,p)){
   const a=B.frame(x,z,entry?entry.f.a:0,roof);
   a.box(0,.77,0,5.18,1.63,4.15,'#c2b6a2');
   a.box(0,1.65,0,5.55,.18,4.5,'#a6a49b');
   a.box(0,.75,2.13,2.94,.92,.07,'#50565b',0,'metal');
   for(let k=0;k<4;k++)a.box(0,.47+k*.19,2.19,2.94,.08,.09,'#8a8981',0,'metal');
   if(type==='garden'&&floors===6){
    // The surveyed grade can differ from the centre height used in the
    // general estimate. Clear the actual mechanical penthouse when flying.
    const shell=objects.at(x,z).find(b=>b.p===p);
    if(shell)shell.roof=roof+1.74
   }
  }
 }
 return true;
}

// Keep the brickwork continuous between openings, including above and
// below the recessed lights. Each opening replaces its wall surface. No
// transparent panes, decals over the old window grid, or duplicate walls.
function dongshanPanel(f,left,right,low,high,z,colour,material='stone'){
 if(right-left<.001||high-low<.001)return;
 f.face([[left,low,z],[right,low,z],[right,high,z],[left,high,z]],colour,material)
}
function dongshanWall(f,width,home,bays,finish='brick'){
 const {eave,brick,num}=home,colour=finish==='brick'?brick:'#ae7e66';
 const north=f.c<-.99,classic=num===5||num===9||num===10;
 const gallery=north&&num===11;
 const plinth=num===11?.4:num===15?.55:.79;
 const stone=num===5?'#c4b49a':'#a89985',trim='#dbcfb7';
 const shades=['#4a5f68','#4e636a','#486170','#58686c','#3e535c','#55646a'];
 const previous=forcedLOD,draw=randomSeed(round(521*f.x)+round(991*f.z));
 function pier(l,r,b,t,underWindow=false){
  if(r-l<.001)return;
  // Sheets 15/21/23: a lighter rendered foot below the brown belt,
  // not large square stone tiles. No. 11 has plaster spandrels between
  // the continuous corridor lights; the brick piers stay exposed.
  if(b<plinth){
   const course=plinth-.422;
   dongshanPanel(f,l,r,b,min(t,course),0,'#b8ad97','granite');
   dongshanPanel(f,l,r,max(b,course),min(t,plinth),0,stone,'granite');
  }
  // Stop the projecting course at the masonry face. A back lip would
  // intersect the return on the gable and put both caps on one plane.
  if(b<plinth&&t>=plinth){
   const start=home.innerEnd===-1?max(l,-width/2+.101):l;
   const end=home.innerEnd===1?min(r,width/2-.101):r;
   f.box((start+end)/2,plinth-.06,.0505,end-start-.002,.12,.101,trim);
  }
  const band=gallery&&underWindow&&b>2.1;
  dongshanPanel(f,l,r,max(b,plinth),t,0,band?'#b6b0a0':colour,band?'granite':finish);
  if(band)f.box((l+r)*.5,b+.208,.031,r-l-.004,.104,.094,'#9f9b90',0,'granite')
 }
 let edge=-width*.5;
 try{
  for(const {x,w,openings} of bays.sort((a,b)=>a.x-b.x)){
   const l=x-w*.5,r=x+w*.5;
   pier(edge,l,-2.46,eave);
   let y=-2.46;
   for(const [s,t,kind,columns] of openings){
    pier(l,r,y,s,kind==='corridor');
    const door=kind==='door',grille=kind==='grille',depth=door?.221:grille?.129:.149;
    const dark=door?'#675245':'#756459';
    f.face([[l,s,0],[l,s,-depth],[l,t,-depth],[l,t,0]],dark);
    f.face([[r,s,-depth],[r,s,0],[r,t,0],[r,t,-depth]],'#917460');
    f.face([[l,s,-depth],[l,s,0],[r,s,0],[r,s,-depth]],'#b3ab98');
    f.face([[l,t,0],[l,t,-depth],[r,t,-depth],[r,t,0]],'#624d45');
    if(door){
     dongshanDoor(f,x,w,s,t,depth,num);
    }else if(grille){
     dongshanLattice(f,x,w,s,t,depth);
    }else if(kind==='infill'){
     // The pale blocked ground-floor openings in the survey remain
     // inside their reveals. No reflective or lit pane underneath.
     const tone=['#aca99f','#9f9e99','#b2afa4'][floor(3*draw())];
     dongshanPanel(f,l,r,s,t,-depth,tone,'granite');
     f.box(x,s-.046,.004,w+.102,.113,.166,'#9d9280');
    }else{
     // A single sheet keeps the courtyard reflection continuous across
     // muntins. Physical sills, header bricks and grilles are near detail.
     const rail=kind==='corridor',ajar=kind==='ajar',paired=kind==='paired'||ajar;
     const bar=mix(s,t,rail?.76:paired?.744:.684);
     const glass=shades[floor(shades.length*draw())],finish=draw()<.37?'smokedGlass':'glass';
     if(ajar){
      // The transom stays put. Cut the opening out of the backing pane
      // so the open casement never coincides with a second sheet of glass.
      const sash=f.frame(r-.035,.026-depth,.417);
      dongshanPanel(f,l,r,bar,t,-depth,glass,'curtainedGlass');
      dongshanPanel(f,l,x,s,bar,-depth,glass,finish);
      dongshanPanel(f,x,r,s,bar,-depth,'#292c2c','flat');
      dongshanPanel(sash,.052-w/2,-.009,s+.029,bar-.029,0,glass,'glass');
      for(const u of [.05-w/2,-.012])sash.box(u,(s+bar)/2,.011,.049,bar-s,.062,'#c6c2b5',0,'wood');
      for(const y of [s+.036,bar-.038])sash.box(.02-w/4,y,.011,w/2-.075,.067,.066,'#dbd3c6',0,'wood')
     }else dongshanPanel(f,l,r,s,t,-depth,glass,finish);
     const paint=rail?'#b9b7a8':paired?'#e2e1d9':draw()>.59?'#c4c4b7':'#d6cdb8';
     forcedLOD=1;
     f.box(x,s-.037,.028,w+.146,.09,.206,'#c5b9a3');
     const z=.024-depth;
     for(const u of [l+.031,r-.031])dongshanPanel(f,u-.032,u+.032,s,t,z,paint,'wood');
     for(let i=1;i<columns;i++){
      const u=l+i*w/columns,radius=i*2===columns?.031:.021;
      dongshanPanel(f,u-radius,u+radius,s,paired?bar:t,z,paint,'wood')
     }
     for(const u of [s+.029,bar,t-.035])
      dongshanPanel(f,l,r,u-.032,u+.032,z+.012,paint,'wood');
     forcedLOD=2;
     if(!rail&&w>=1.24&&classic&&s<6.5){
      const h=min(.177,eave-t);
      f.box(x,t+h/2,.018,w,h,.036,colour,0,'soldier');
     }
     for(const v of paired?[]:rail?[.26,.51]:[.193,.411]){
      const u=mix(s,t,v);
      dongshanPanel(f,l,r,u-.012,u+.012,z+.009,'#a9a999','wood')
     }
     if(num===5&&s<1.24&&w>1.2&&!paired){
      for(let k=1;k<9;k++){
       const u=l+w*k/9;
       dongshanPanel(f,u-.013,u+.013,s,s+1.31,-.048,'#625c51','metal')
      }
      for(let v of [.37,1.19])dongshanPanel(f,l,r,s+v,s+v+.027,-.043,'#6d6558','metal');
     }
    }
    forcedLOD=previous;
    y=t;
   }
   pier(l,r,y,eave);
   edge=r;
  }
  pier(edge,width*.5,-2.46,eave);
 }finally{forcedLOD=previous}
}
// The landing panels use two 套方锦纹 grilles, each composed of a central
// square with four offset corner keys. They are not extra full storeys.
function dongshanLattice(f,x,w,s,t,d){
 const h=t-s,y=(s+t)/2,shade='#b2ab97',half=w/2;
 dongshanPanel(f,x-half,x+half,s,t,-d,'#403c37','smokedGlass');
 for(const a of [-1,1]){
  f.box(x+a*(half+.061),y,.012,.127,h+.244,.194,shade,0,'granite');
  f.box(x,y+a*(h/2+.061),.012,w-.005,.123,.194,shade,0,'granite');
 }
 f.box(x,y,-.015,.057,h,.084,shade);
 const old=forcedLOD;forcedLOD=2;
 for(const side of [-1,1]){
  const c=x+side*w*.25;
  // Model the two orthogonal sets of rods on different planes. The
  // stepped ends interlock instead of stacking coplanar corner decals.
  const brass='#d6c8a9';
  for(const i of [-1,1]){
   const u=c+i*.119,v=y+i*.119;
   dongshanPanel(f,c-.348,c+.348,v-.016,v+.016,-.027,brass,'metal');
   dongshanPanel(f,u-.016,u+.016,s,t,-.055,brass,'metal');
   for(const j of [-1,1]){
    const l=c+i*.242,b=y+j*.242;
    dongshanPanel(f,min(l,u)-.017,max(l,u)+.017,b-.016,b+.016,-.027,brass,'metal');
    dongshanPanel(f,l-.016,l+.016,min(b,y+j*.119),max(b,y+j*.119),-.055,brass,'metal');
   }
  }
 }
 forcedLOD=old;
}
function dongshanDoor(f,x,w,s,t,d,num){
 const a=f.frame(x,0,0,s),h=t-s,trim='#d0c5ac';
 const enamel=num===5?'#bba573':num===10?'#486f75':num===9?'#41575c':'#825f48';
 dongshanPanel(a,-w/2,w/2,0,h,-d,'#624439','wood');
 for(const side of [-1,1]){
  const u=side*w/4;
  for(let k=0;k<3;k++)a.box(u,(k+.5)*h/3,.027-d,w*.457,h*.287,.044,enamel,0,'wood');
  a.box(side*(w/2+.091),h/2,.025,.196,h+.082,.153,trim);
  a.box(side*.089,1.046,.118-d,.029,.248,.063,'#afa17b',0,'metal');
  for(const y of [.944,1.148])a.box(side*.089,y,.078-d,.041,.04,.104,'#b2a280',0,'metal');
 }
 if(num===11||num===15){
  a.box(0,h+.12,.05,w+.49,.245,.317,trim);
  return
 }
 a.box(0,.091,.001,w+.102,.181,.317,'#81766a',0,'granite');
 const wall='#938470',y=h+.586;
 a.box(0,y,.055,w+.223,.919,.172,wall,0,'granite');
 a.box(0,h+.086,.104,w+.514,.184,.419,'#d4ccb9');
 a.box(0,h+.979,.096,w+.411,.139,.349,trim);
 a.box(0,h+1.087,.118,w+.524,.091,.457,'#c6b89e');
 // Mirrored raised fret over the recessed timber doors, as in sheet 21.
 const shape=[[0,.316],[.756,.316],[.756,-.246],[.64,-.246],[.64,-.187],
  [.701,-.187],[.701,.23],[.461,.23],[.461,.028],[.596,.028],[.596,.145],
  [.548,.145],[.548,.092],[.514,.092],[.514,.184],[.416,.184],[.416,.005],
  [.261,.005],[.261,.19],[.358,.19],[.358,.108],[.311,.108],[.311,.047],
  [.222,.047],[.222,.23],[.076,.23],[.076,-.063],[0,-.063]];
 const old=forcedLOD;forcedLOD=2;
 for(const dir of [-1,1]){
  for(let i=1;i<shape.length;i++){
   const [u,v]=shape[i-1],[p,q]=shape[i],l=u*dir,r=p*dir;
   dongshanPanel(a,min(l,r)-(min(l,r)===0?0:.016),max(l,r)+(max(l,r)===0?0:.016),
    y+min(v,q)-.015,y+max(v,q)+.015,.155+i%2*.002,'#e1d7c3');
  }
 }
 forcedLOD=old;
}

// Three approaches to the same 1950s/60s fabric. The short rows have
// key-patterned north entrances. No. 15 has narrow/wide southern windows
// and two stairwells. No. 11 has six broad balconies and exterior stairs.
function dongshanBay(x,w,n,kind='room',height=1.89,sill=.887,pitch=3.16){
 const openings=[];
 for(let i=0;i<3;i++){
  const y=sill+pitch*i;
  openings.push([y,y+height,kind,n]);
 }
 return {x,w,openings}
}
function dongshanBalcony(f,x,y,width,kind,glazed=false){
 const a=f.frame(x,0,0,y),w=width*.5,d=kind===11?.87:1.14;
 const cap=kind===11?'#cfc7b4':'#d3c5a8',chalk='#ded6c2',base='#a3957e';
 a.box(0,-.081,d/2,width+.098,.193,d+.096,'#b2a791');
 a.box(0,.456,d-.046,width,.896,.122,cap);
 const old=forcedLOD;
 for(const side of [-1,1]){
  const end=kind===11?d-.107:d*.887;
  a.box(side*(w-.066),.456,(end+d*.007)*.5,.132,.895,end-d*.007,cap);
  if(kind!==11)a.box(side*(w-.093),.54,d-.06,.18,1.094,.174,chalk);
  if(glazed){
   a.box(side*(w-.032),1.886,d*.49,.065,1.982,d*.98,'#596667',0,'glass');
   a.box(side*(w-.028),1.91,d-.038,.094,1.98,.093,cap);
  }
 }
 a.box(0,.906,d-.045,width+.03,.091,.179,chalk);
 if(glazed){
  a.box(0,1.889,d-.04,width-.119,1.89,.063,'#69757b',0,'glass');
  a.box(0,2.89,d*.5,width+.089,.114,d+.124,cap);
 }
 forcedLOD=1;
 if(kind===11){
  for(let i=1;i<15;i++){
   const u=width*(i/15-.5);
   dongshanPanel(a,u-.016,u+.016,.073,.824,d+.026,'#958d7f','metal');
  }
  a.box(0,.498,d+.026,width-.024,.046,.037,base);
 }else{
  for(const side of [-1,1]){
   const u=w*.433*side;
   a.box(u,.29,d+.022,w*.793,.315,.037,base);
   if(glazed)a.box(u,1.86,d+.004,.052,1.84,.061,chalk);
   a.box(side*(w+.006),.266,.456,.027,.317,.672,base);
   a.box(side*(w+.006),.678,.456,.028,.277,.672,base);
  }
  a.box(0,.672,d+.031,width-.257,.331,.057,base);
  if(glazed)a.box(0,2.352,d+.034,width-.058,.045,.052,cap);
  if(kind===5||kind===9||kind===10){
   // Small plaster reliefs on the face and return, not printed textures.
   for(const p of [a.frame(0,d+.069,0,.67),a.frame(w+.023,.457,PI/2,.676),a.frame(-w-.023,.457,-PI/2,.676)]){
    const edge=j=>{
     const r=j%2?.058:.147;
     return [r*sin(j*PI/5),r*cos(j*PI/5),0];
    };
    for(let i=0;i<10;i++)p.face([[0,0,.029],edge(i+1),edge(i)],i%2?chalk:'#c6bba2')
   }
  }
 }
 forcedLOD=old;
}
function dongshanGable(f,home,side){
 const {num,w,d,eave,ridge,brick}=home;
 const g=f.frame(side*w*.5,0,side*PI/2),r=d/2,classic=num!==15&&num!==11;
 const room=-side*(num===11?1.81:2.26),bays=[];
 const pitch=classic?3.16:num===11?2.994:3.062;
 bays.push(dongshanBay(room,classic?1.46:1.641,3,'room',classic?1.916:1.541,.908,pitch));
 if(classic)bays.push(dongshanBay(side*.81,.805,2,'room',.804,1.337));
 dongshanWall(g,d,home,bays,num===9&&side===1?'stone':'brick');
 if(num===5&&side===1)g.sign(3.613,4.271,.053,.417,.503,'5','#ebdfbc');
 if(num===11&&side===-1)g.sign(-1.974,3.32,.046,.733,.451,'11','#ede3ce');
 const trim=classic?'#d8ccb7':'#bca988';
 g.face([[-r,eave,0],[r,eave,0],[0,ridge,0]],brick,'brick');
 g.box(0,eave-.167,0,d+.206,.17,.235,trim);
 for(const dir of [-1,1]){
  const dy=(ridge-eave)*.36/r;
  g.beam([0,ridge-.119,.084],[dir*(r+.356),eave-dy-.119,.084],.276,.209,trim,'stone');
  g.beam([0,ridge-.02,.076],[dir*(r+.386),eave-dy-.02,.076],.326,.077,'#d7cbb1','stone');
 }
 if(classic){
  // The small square bathroom lights have a pronounced stone casing
  // independent of the balcony beside them (DL-GX-122-01, east face).
  for(let j=0;j<3;j++){
   const x=side*.81,y=1.739+j*3.16;
   for(const s of [-1,1]){
    g.box(x+s*.463,y,.031,.116,1.052,.229,'#cabb9f',0,'granite');
    g.box(x,y+s*.462,.031,.806,.119,.229,'#cabb9f',0,'granite');
   }
  }
  for(const j of [1,2])dongshanBalcony(g,room,j*pitch+.24,2.19,num,num===9||num===10&&side===1&&j===2);
  const y=ridge-.961;
  const diamond=[[0,y-.429,.02],[.92,y,.02],[0,y+.429,.02],[-.92,y,.02]];
  g.face(diamond,'#413e36','flat');
  for(let i=0;i<4;i++)g.beam(diamond[i],diamond[(i+1)%4],.122,.159,trim,'stone');
  for(const dir of [-1,1])for(let k=-1;k<=1;k++){
   const start=.412-.114*abs(k),x=k*.252;
   g.beam([x-dir*start,y-start*.444,.056],[x+dir*start,y+start*.444,.056],.034,.036,'#8e9289','metal')
  }
 }else if(num===11){
  dongshanPanel(g,-.391,.391,eave+.46,eave+1.69,.012,'#585145','flat');
  for(let i=0;i<9;i++)g.box(0,eave+.53+i*.13,.061,.769,.046,.094,'#ba9959',0,'wood');
  // Yellow fascia boards, projecting gable soffit and rafters in the
  // detail plate. Follow the actual slope to the longer south eave.
  for(const j of [-1,1]){
   const run=r+.369+(j===-side?.68:0),drop=run*(ridge-eave)/r;
   g.beam([0,ridge-.121,.548],[j*run,ridge-drop-.121,.548],.127,.267,'#c69c48','wood');
   const old=forcedLOD;forcedLOD=2;
   for(let k=0;k<14;k++){
    const u=(k+.5)/14;
    g.box(j*u*run,ridge-u*drop-.081,.277,.091,.169,.532,'#6a5037',0,'wood')
   }
   forcedLOD=old;
  }
 }else{
  g.box(0,6.402,.026,d+.026,.179,.148,trim);
  g.sign(side*1.83,5.498,.028,.812,.712,'15','#eee4c8')
 }
}
// Cross-gable profiles meet at one continuous ridge. Short chimneys are
// seated on the north slope, including the smaller end stack on No. 5.
function dongshanRoof(f,home){
 const {num,eave,ridge,w,d}=home;
 const length=w*.5+(num===11?.593:num===15?.583:.266),span=d*.5;
 const raised=num===11?.68:0;
 const shade=num===15?'#64574c':num===11?'#706358':'#675a51';
 const trim=num===11?'#c4994b':'#d8cbb3';
 for(const side of [-1,1]){
  const z=side*(span+.369)+(side===1?raised:0),end=ridge-(ridge-eave)*abs(z)/span;
  const edge=[[-length,end,z],[length,end,z],[length,ridge,0],[-length,ridge,0]];
  f.face(side===1?edge:edge.reverse(),shade,'shingle');
  f.box(0,end-.081,z-side*.052,2*length,.168,.138,trim);
  f.box(0,end-.141,z-side*(.221+raised/2),2*length-.068,.056,.436+raised,'#947b61',0,'wood');
  if(num!==11){
   f.box(0,end-.226,side*(span+.07),w+.222,.149,.342,'#c4b394');
   f.box(0,end-.297,side*(span+.055),w+.26,.064,.297,'#dfd3bc');
  }
 }
 f.box(0,ridge-.003,0,2*length+.063,.136,.211,'#635a50',0,'shingle');
 if(num===15){
  // Two triangular vents on the south roof (sheet 17). The rear ridge
  // stops exactly at the roof plane, not inside a second fictitious attic.
  const slope=(ridge-eave)/span,z=2.931,h=.697;
  for(const dir of [-1,1]){
   const a=f.frame(dir*18.391,z,0,ridge-slope*z);
   const l=[-.691,0,0],r=[.691,0,0],peak=[0,h,0],rear=[0,h,-h/slope];
   a.face([l,r,peak],'#51483e','wood');
   a.face([l,peak,rear],shade,'shingle');
   a.face([r,rear,peak],shade,'shingle');
   for(const edge of [l,r])a.beam(edge,peak,.146,.088,'#c9bb9f','stone');
   a.beam(peak,rear,.101,.08,'#867662','shingle');
   for(let k=0;k<5;k++)a.box(0,.074+.096*k,.019,.933-.183*k,.046,.06,'#ad9873',0,'wood');
  }
 }
 const stacks=num===5?[-.484,0,.484]:num===15?[-.415,-.189,0,.189,.415]:
  num===11?[-.489,-.339,-.239,-.138,.023,.125,.222,.483]:[-.491,-.162,.162,.491];
 for(const u of stacks){
  const x=w*u,cap=abs(u)>.47?.46:.747,z=num===11?-.246:-1.97;
  const top=ridge+(num===11?.239:.473),base=ridge-(ridge-eave)*(abs(z)+.62)/span-.013;
  f.box(x,(base+top)*.5,z,cap,top-base,.963,'#925a44',0,'brick');
  f.box(x,top,z,cap+.099,.098,1.051,'#866c57');
  const previous=forcedLOD;forcedLOD=1;
  for(const j of [-1,1]){
   if(num===5||num===15){
    f.cyl(x,top+.168,z+j*.223,.098,.106,.327,'#706457',8,'metal');
    f.cyl(x,top+.329,z+j*.223,.076,.076,.02,'#423832',8,'flat');
   }else f.box(x,top+.053,z+j*.223,cap*.594,.023,.303,'#483c35',0,'flat');
  }
  forcedLOD=previous;
 }
 return ridge+(num===5||num===15?.875:.54)
}

// The stoop ends on the local grade, not the mean elevation of a long
// foundation. Sample across its width so the downhill side also lands.
function dongshanStoop(f,x,num){
 const a=f.frame(x,0),w=num===15?2.603:1.926,half=w/2;
 const toe=min(...[-half,0,half].map(u=>a.g(u,1.462)));
 const n=clamp(Math.ceil(-toe/.156),1,8),run=.317*n;
 for(let i=0;i<n;i++){
  const z=.466+i*.317,y=min(0,toe)*i/n;
  a.box(0,y-.391,z,w,.782,.317,'#b6aa96');
  a.step(0,z,w,.32,y);
 }
 a.box(0,-.358,.15375,w,.716,.3075,'#afa38f');
 a.step(0,.116,w,.381,0);
 a.clear(0,1.81,w+.83,4.45);
 a.path([[0,run+.18],[0,num===5?7.1:num===15?10.69:4.87]],w+.34,'paving')
}
function dongshanClassic(f,home){
 const {num,w,d}=home,short=num===5;
 const north=f.frame(0,-d/2,PI),south=f.frame(0,d/2);
 const n=short?10:15,step=w/(n+.274),bays=[],doors=[];
 for(let i=0;i<n;i++){
  const x=(i+.5-n/2)*step;
  if(i%5===2){
   const openings=[[0,2.147,'door']];
   for(let j=0;j<4;j++)openings.push([4.207+j*1.541,4.932+j*1.541,'grille']);
   bays.push({x,w:1.493,openings});
   doors.push(x);
   dongshanStoop(north,x,num);
  }else{
   const bay=dongshanBay(x,1.386,3,'room',1.918,.991);
   // The orthographic elevations show the original grid. Field photos
   // on plates 15, 21 and 23 also show replacement two-leaf sashes and
   // several infilled openings, specifically on the north ground floor.
   for(let j=0;j<3;j++){
    if((short&&[3,4,9].includes(i)||num===9&&i<=9||num===10&&i%3===1)&&!j)
     bay.openings[j][2]='infill';
    else if(!short||(i+2*j)%4===0){
     const ajar=num===9&&(i===5&&j===1||i===13&&j===2)||num===10&&i===9&&j===2;
     bay.openings[j][2]=ajar?'ajar':'paired';
     bay.openings[j][3]=2;
    }
   }
   bays.push(bay);
  }
 }
 dongshanWall(north,w,home,bays);
 const centres=short?[.032,.096,.198,.290,.394,.468]:
  [.032,.098,.139,.184,.229,.295,.360,.428,.469];
 const xs=centres.flatMap(v=>[-v*w,v*w]);
 dongshanWall(south,w,home,xs.map(x=>dongshanBay(x,1.406,3,'room',1.919,.992)));
 for(let j=1;j<=2;j++){
  const y=.92+j*3.16;
  south.box(0,y,.079,w-.376,.116,.217,'#d9c7aa');
  let edge=-w/2+.35;
  for(const u of [...doors,w/2+1.054]){
   const end=u-1.404;
   north.box((edge+end)*.5,y,.079,end-edge,.116,.217,'#c4b69e');
   edge=u+1.404;
  }
 }
 return north.frame(doors[1],0)
}
// No. 11. Each exterior stair stack lands in front of the corresponding
// gallery door. The street rises to the east; only the lower flight and
// threshold change elevation. The gallery slabs stay level along the block.
function dongshanStair(north,side){
 const pitch=2.994,start=side*21.13,dx=-side;
 const d=1.413,hop=1.241,apron=1.535,doorX=12.824;
 const span=abs(start)-doorX-apron/2,flight=(span-hop)/2;
 const stone='#b8afa0',cap='#cfc4ac',a=north.frame(start,0);
 const landing=a.frame(-dx*apron,d/2,side*PI/2);
 const base=max(0,...[-.68,0,.68].map(u=>landing.g(u,0)+.072));
 const levels=[base,(pitch+base)/2,pitch,1.5*pitch,2*pitch];
 const pad=(x,y,w)=>a.box(x*dx,y-.104,d/2,w,.208,d,stone,0,'granite');
 // Keep the ground floor accessible below the upper landing. The flight
 // itself is scenery and the adjacent masonry pier remains solid.
 a.block(dx*(span-apron+.186)*.5,d/2,span+apron+.186,d+.076);
 for(const x of [0,flight+hop*.5,span]){
  const top=(x===0?pitch:x===span?2*pitch:1.5*pitch)-.104;
  for(const z of [.182,d-.204]){
   const g=a.g(x*dx,z),low=g-.287;
   a.box(x*dx,(low+top)*.5,z,.36,top-low,.324,'#985d46',0,'brick');
   a.box(x*dx,g+.021,z,.392,.468,.353,'#8b8275',0,'granite');
  }
 }
 for(const [index,[u,v]] of [[-apron,0],[flight,flight+hop],[span,span+apron]].entries()){
  const x=(u+v)/2;
  for(const j of [0,1]){
   const y=levels[index+2*j];
   pad(x,y,v-u);
   a.box(dx*x,y+.4655,d-.024,v-u-.006,.931,.126,stone,0,'granite');
   a.box(dx*x,y+.962,d-.026,v-u,.062,.168,cap,0,'granite');
   if(index===2){
    a.box(dx*(v-.067),y+.466,d*.5,.128,.947,d-.174,stone,0,'granite');
    a.box(dx*(v-.067),y+.961,d*.5,.157,.068,d-.111,cap,0,'granite')
   }
  }
 }
 const gate=north.frame(side*doorX,0);
 const sill=max(0,gate.g(0,.551)+.061),toe=min(...[-.632,0,.632].map(u=>gate.g(u,2.19)));
 const steps=max(1,Math.ceil((sill-toe)/.143));
 gate.box(0,sill-.537,.2725,1.457,1.074,.545,'#948879',0,'granite');
 gate.step(0,.257,1.457,.576,sill);
 if(toe<sill)for(let k=0;k<steps;k++){
  const top=mix(sill,toe,(k+1)/(steps+1)),z=.547+.279*(k+.5);
  gate.box(0,top-.47,z,1.45,.94,.279,'#a79c8b',0,'granite');
  gate.step(0,z,1.45,.281,top)
 }
 gate.path([[0,.531],[0,2.99]],1.58,'paving');
 a.ground(rectAt(dx*span/2,.941,span+apron*2.67,1.91),'gravel');
 // Start the lower landing on a stone plinth and carry a return flight
 // down to the street-side footpath. The two sides land at different grades.
 const ground=min(...[-.69,.69].map(u=>landing.g(u,1.253)));
 const n=clamp(Math.ceil((base-ground)/.159),1,7),run=.298;
 landing.box(0,base-.829,-apron/2,d-.028,1.318,apron-.047,'#978e7f',0,'granite');
 for(let i=0;i<n;i++){
  const t=run*(i+.5),y=mix(base,min(base,ground),(i+1)/(n+1));
  landing.box(0,y-.514,t,d-.046,1.028,run,'#aa9d89',0,'granite');
  landing.step(0,t,d-.046,run+.006,y)
 }
 landing.box(0,pitch+.459,-.063,d-.171,.911,.126,stone,0,'granite');
 landing.box(0,pitch+.953,-.063,d-.138,.081,.173,cap,0,'granite');
 for(const j of [0,1,2,3]){
  const x=j%2?flight+hop:0,y=levels[j],h=levels[j+1],b=dx*x,e=dx*(x+flight);
  a.beam([b,y-.119,d*.5],[e,h-.119,d*.5],d,.196,'#908577','granite');
  for(const z of [d+.039,d-.087]){
   const p=[[b,y-.073,z],[e,h-.073,z],[e,h+.944,z],[b,y+.944,z]];
   if((z<d)!==(dx<0))p.reverse();
   a.face(p,stone,'granite')
  }
  a.beam([b,y+.978,d-.024],[e,h+.978,d-.024],.162,.07,cap,'granite');
  // A second, low cheek against the wall and the inner steel handrail.
  a.beam([b,y+.28,.08],[e,h+.28,.08],.141,.794,'#989083','granite');
  a.rod([b,y+.921,.139],[e,h+.921,.139],.041,'#6d6b64');
  for(const t of [.14,.83]){
   const u=mix(b,e,t),v=mix(y,h,t);
   a.rod([u,v+.551,.14],[u,v+.917,.14],.028,'#665f55')
  }
  for(let k=0;k<9;k++)a.box(mix(b,e,(k+.5)/9),mix(y,h,(k+1)/9)-.094,.66,
   flight/9,.189,d-.164,'#8d877c',0,'granite');
 }
}
function dongshanLong(f,home){
 const {num,w,d}=home,stairs=num===11;
 const north=f.frame(0,-d/2,PI),south=f.frame(0,d/2);
 const front=[],back=[],pitch=stairs?2.994:3.062;
 if(stairs){
  // The two end recesses return to the gable. Break the south face there
  // instead of projecting terraces through a continuous vertical wall.
  for(const s of [-1,1]){
   dongshanWall(south.frame(s*(w/2-1.5),0),3,{...home,innerEnd:-s},
    [dongshanBay(s*.245,1.47,3,'room',1.524,.964,pitch)]);
   const returnWall=south.frame(s*(w/2-3),.34,s*PI/2);
   const ledge=home.eave-(home.ridge-home.eave)*1.36/d;
   dongshanWall(returnWall,.68,{...home,eave:ledge},[]);
   returnWall.face([[-s*.34,ledge,0],[s*.34,ledge,0],[s*.34,home.eave,0]],home.brick,'brick');
   dongshanStair(north,s);
   back.push(dongshanBay(s*28.72,1.177,2,'room',1.55,.949,pitch));
  }
  for(let i=-8;i<=8;i++){
   const x=i*3.206;
   if(abs(i)===4)back.push({x,w:1.632,openings:[0,1,2].map(k=>[k*pitch,k*pitch+2.184,'door'])});
   else back.push(dongshanBay(x,2.817,5,'corridor',1.723,.902,pitch));
   front.push(dongshanBay(i*3.162,1.498,3,'room',1.511,.956,pitch));
  }
  const extended=south.frame(0,.68);
  dongshanWall(extended,w-6,{...home,eave:home.eave-(home.ridge-home.eave)*1.36/d},front);
  for(const x of [-28.86,-16.05,-6.34,6.34,16.05,28.86]){
   const exposed=abs(x)>27;
   for(let j=1;j<=2;j++)dongshanBalcony(exposed?south:extended,x,j*pitch+.16,exposed?3.99:3.697,11);
  }
 }else{
  // Sheet 17, measured relative to the 59.82 m facade. Six projecting
  // balconies alternate with broad paired and narrow individual windows.
  for(const s of [-1,1]){
   for(const offset of [1.19,9.46,11.84,17.56,23.02,25.42,27.66]){
    front.push(dongshanBay(s*offset,.978,2,'room',1.654,.912,pitch));
   }
   for(const offset of [3.86,6.81,14.46,20.39]){
    front.push(dongshanBay(s*offset,1.922,4,'room',1.654,.912,pitch));
    if(offset!==6.81)for(let j=1;j<=2;j++)dongshanBalcony(south,s*offset,j*pitch+.203,2.326,15);
   }
   const x=s*17.49;
   back.push({x,w:2.15,openings:[[0,2.237,'door'],[3.991,5.62,'corridor',5],[7.054,8.676,'corridor',5]]});
   dongshanStoop(north,x,num);
   for(const offset of [2.658,8.014,13.41,21.39,26.43]){
    back.push(dongshanBay(s*offset,4.529,8,'corridor',1.64,.93,pitch));
   }
   for(const offset of [16.123,18.851,5.351]){
    north.box(s*offset,4.7,.093,.428,9.4,.267,'#cebda4');
   }
  }
  dongshanWall(south,w,home,front);
  south.box(0,6.815,.074,w-.018,.166,.218,'#cec1a9');
  north.box(0,6.815,.074,w-.018,.166,.218,'#c3b399');
 }
 dongshanWall(north,w,home,back);
 return north.frame(stairs?12.824:17.49,0)
}

// The north photos on sheets 15, 21 and 23 show old service runs
// following the lower lintels. Sockets and short loops stay near the
// entry bays, and every downpipe ends at its actual sloping plinth.
function dongshanFittings(f,home){
 const {w,d,num,eave}=home,iron='#695d51',trim='#827467';
 const old=forcedLOD;
 try{
  forcedLOD=1;
  for(const side of [-1,1]){
   const g=f.frame(0,side*d*.5,side===1?0:PI);
   for(const end of [-1,1]){
    const x=end*(w*.5-.293),z=.164,bottom=g.g(x,.27)+.196;
    g.rod([x,bottom,z],[x,eave-.346,z],.061,trim,8);
    g.rod([x,eave-.346,z],[x,eave-.216,.331],.063,iron);
    g.rod([x,bottom,z],[x,bottom-.115,.384],.069,trim);
    for(const y of [1.33,4.52,7.73])if(y>bottom)g.box(x,y,.109,.161,.067,.274,'#645951',0,'metal');
   }
   if(side===1||num===11||num===15)continue;
   const n=num===5?6:9,h=3.584;
   for(let j=0;j<n;j++){
    const l=w*(j/n-.5)+.11,r=w*((j+1)/n-.5)-.11;
    g.box(l,h-.041,.063,.075,.158,.132,iron);
    for(const dy of [0,.061]){
     const p=t=>[mix(l-.112,r+.112,t),h+dy-.169*t*(1-t),.152];
     g.beam(p(0),p(.5),.027,.026,'#473e33','flat');
     g.beam(p(.5),p(1),.027,.026,'#473e33','flat');
    }
   }
   forcedLOD=2;
   for(let k=0;k<n;k+=3){
    const x=w*((k+1.5)/n-.5)+1.427;
    g.box(x,3.261,.159,.26,.354,.172,'#7e7565',0,'metal');
    g.box(x,3.234,.25,.193,.178,.041,'#b4ab97');
    const point=i=>[x+.152+.146*cos(TAU*i/12),h-.138+.146*sin(TAU*i/12),.207];
    for(let i=0;i<12;i++)g.beam(point(i),point(i+1),.023,.023,'#494139','flat');
   }
   forcedLOD=1;
  }
 }finally{forcedLOD=old}
}

// Survey plates 15, 21 and 23 show small vents in the rendered plinth
// with a few woody climbers rooted immediately below the window piers.
// The probes stay out of the entry aprons. No global planting samples.
function dongshanVerge(f,home){
 const {w,d,num}=home,north=f.frame(0,-d*.5,PI),rng=randomSeed(17507+num);
 const old=forcedLOD;
 function climber(x,h){
  const g=north.g(x,.276),top=max(g+.45,h),n=11;
  // Tapering stems and young side shoots lie at different depths. They
  // reach around the stone belt instead of being drawn onto the brick.
  let prev=[x,g-.067,.278];
  for(let k=1;k<=n;k++){
   const v=k/n,angle=x+v*6.88;
   const u=x+.179*sin(angle)+.138*sin(angle*2.49),y=mix(g,top,v),z=.215+.04*cos(angle);
   const r=.034-.021*v;
   north.face([[prev[0]-r,prev[1],prev[2]],[prev[0]+r,prev[1],prev[2]],[u+r,y,z],[u-r,y,z]],'#655039','wood');
   const reach=(k%2?1:-1)*(.282+.309*rng()),tip=y+.479*rng();
   north.face([[u-.009,y,z],[u+.009,y+.024,z],[u+reach,tip,z+.049]],'#69503b','wood');
   for(let i=0;i<3;i++){
    const t=.38+i*.309,l=mix(u,u+reach,t),b=mix(y,tip,t),s=.057+rng()*.053;
    const a=(i%2?.94:-.88)+.53*(rng()-.5);
    const p=(w,d)=>[l+s*(w*cos(a)+d*sin(a)),b+s*(d*cos(a)-w*sin(a)),z+.049*t+.03*d];
    north.face([p(0,0),p(-.61,.42),p(.016,1.23),p(.59,.63)],i===2?'#677444':'#54623c','leaf');
   }
   prev=[u,y,z]
  }
 }
 try{
  if(num===11){
   // The service run follows the face of the projecting landings. A
   // short return at each end actually connects it to the gallery piers.
   forcedLOD=1;
   for(const side of [-1,1]){
    const a=north.frame(0,0),y=3.674,post=side*12.331;
    const cable=[[side*10.88,y+.067,.044],[post,y,1.548],[side*15.27,y-.064,1.538],
     [side*18.09,y+.022,1.542],[side*20.79,y-.027,1.532],[side*22.52,y+.015,1.515],
     [side*23.87,y+.143,.063]];
    for(let i=1;i<cable.length;i++)a.beam(cable[i-1],cable[i],.029,.034,'#53483c','flat');
    for(const [x,h,z] of [cable[1],cable[5]]){
     a.box(x,h,.779,.102,.186,1.574,'#958a74',0,'metal');
     a.box(x,h,z+.015,.087,.103,.109,'#635442',0,'metal')
    }
    const loop=i=>[post+.176*cos(TAU*i/12),y-.153+.164*sin(TAU*i/12),1.619];
    for(let k=0;k<12;k++)a.beam(loop(k),loop(k+1),.027,.027,'#4c4135','flat');
   }
  }
  if(num===15||num===11)return;
  forcedLOD=1;
  for(const side of [-1,1]){
   const a=side===-1?north:f.frame(0,d/2);
   const locations=num===5?[-12.1,-3.042,2.112,11.247]:[-19.8,-9.418,-3.867,6.162,12.147,18.737];
   for(const x of locations){
    const y=max(.128,a.g(x,.137)+.161);
    if(y>.513)continue;
    a.box(x,y,.026,.352,.247,.104,'#776b59',0,'granite');
    dongshanPanel(a,x-.128,x+.128,y-.087,y+.087,.094,'#37392e','flat');
    for(let k=-1;k<=1;k++)dongshanPanel(a,x-.131,x+.131,y+k*.048-.009,y+k*.048+.009,.123,'#8f836d','metal')
   }
  }
  forcedLOD=2;
  const stems=num===5?[[-5.54,4.5],[-2.76,8.72],[2.92,6.83],[11.38,4.82]]:
   num===9?[[-11.54,3.12],[5.69,6.4],[17.32,4.86]]:[[-17.21,5.41],[2.73,3.58],[11.42,5.25]];
  for(const [x,h] of stems){
   climber(x,h);
   // A pocket of soil follows the existing grade. Narrow blades along
   // the wall have no trunk collision and never intrude into a doorway.
   north.ground([[x-1.079,.038],[x+1.259,.041],[x+.85,.417],[x+.108,.659],[x-.87,.472]],'pinebed');
   for(let i=0;i<15;i++){
    const u=x-.819+i*.122,v=.233+.31*rng(),y=north.g(u,v)-.017;
    const high=.154+rng()*.32;
    for(const side of [-1,1]){
     north.face([[u-.035,y,v],[u+.035,y,v],[u+side*high*.371,y+high,v+.116]],
      i%2?'#73793e':'#4c673a','leaf');
    }
   }
  }
 }finally{forcedLOD=old}
}
function buildDongshanHouse(B,info,home){
 const {num,x,z,a,grade,w,d}=home,f=B.frame(x,z,a,grade);
 B.barrier(info.p);
 // The narrow piers are too short for occlusion tests. A single closed
 // interior behind the recessed windows can hide the rows farther uphill.
 f.box(0,(home.eave-1.39)/2,0,w-.58,home.eave+.86,d-.58,'#735a4c',0,'brick');
 const entry=num===15||num===11?dongshanLong(f,home):dongshanClassic(f,home);
 for(const side of [-1,1])dongshanGable(f,home,side);
 dongshanFittings(f,home);
 dongshanVerge(f,home);
 const clear=grade+dongshanRoof(f,home);
 const shell=objects.at(x,z).find(b=>b.p===info.p);
 if(shell){
  shell.roof=clear;
  // A walker may pass under the eaves and balconies. A flyer cannot
  // silently enter one of them when descending over the pavement.
  const projection=f.coords(rectAt(0,0,w+2.49,d+(num===11?3.211:2.495)));
  shell.canopy={...bounds(projection),p:projection,h:clear};
 }
 // The skyline texture bins the pitched roof into three broad bands.
 // Preserve the gable ridge in reflections without changing flight margin.
 info.roofSections=[[info.p,grade+home.eave,clear]];
 for(const inset of [.37,.77]){
  const p=f.coords(rectAt(0,0,w,d*(1-inset)));
  info.roofSections.push([p,grade+mix(home.eave,home.ridge,inset),clear]);
 }
 info.face=entry.a;
 info.door=entry.pt(0,2.83);
 return true
}
// Six-storey Dongshan rows. Infer the enclosed sunrooms and half-landing
// windows from the existing brick bays, leaving the entrance level intact.
// Cut out each opening rather than laying glass over the old window plane.
function dongshanBays(f,bays,s,{num,paint,pitch,floors,variant}){
 const south=f.c>0,profile=num%4,half=floor(bays/2);
 const span=south&&bays>=8&&!(profile%2)?2:1;
 const first=min(south?[1,1,3,2][profile]:floor(bays/5),half-span-1);
 const starts=[first,bays-first-span];
 if(bays>=19||south&&bays>=15&&profile===1){
  const inner=half-span-1;
  starts.splice(1,0,inner,bays-inner-span)
 }
 const h=pitch*floors,depth=south?.46+.09*profile:.236;
 const trim=['#dfd1bb','#cbb897','#d0c9b9','#dfceb3'][profile];
 const panels=['#cdbb9d','#b7775b','#cdcac0','#af785f'][profile];
 const edge=i=>(i-bays*.5)*s,occupied=new Set();
 // Keep UVs in the original wall grid so lights and curtains don't start
 // repeating from window zero every time a run of brickwork is split.
 function strip(i,j,y,top,z,colour,style,columns=j-i,rows=floors-1){
  const l=edge(i),r=edge(j);
  const p=[[l,y,z],[r,y,z],[r,top,z],[l,top,z]];
  polygonFace(p.map(q=>f.wp(q)),colour,20+style,
   [[i,1],[i+columns,1],[i+columns,1+rows],[i,1+rows]]);
  shapeStats.facades++
 }
 f.facade([edge(0),0,0],[edge(bays),0,0],pitch,bays,1,paint,variant);
 let start=0;
 for(const i of starts){
  const end=i+span,l=edge(i),r=edge(end),x=(l+r)*.5;
  for(let k=i;k<end;k++)occupied.add(k);
  strip(start,i,pitch,h,0,paint,variant);
  strip(i,end,pitch,h,-depth,south?'#9ba5a7':trim,south?2:0,
   south?span*2:1,(floors-1)*(south?1:2));
  start=end;
  f.face([[l,pitch,0],[l,pitch,-depth],[l,h,-depth],[l,h,0]],trim);
  f.face([[r,pitch,-depth],[r,pitch,0],[r,h,0],[r,h,-depth]],trim);
  // The double-sided roof already closes the head. A second horizontal
  // face up there would flicker in aerial views. Only stair bays need a
  // separate sill, as the sunrooms have an opaque knee wall below.
  for(const a of [l,r])f.box(a,(h+pitch)*.5,.037,.172,h-pitch,.149,trim);
  if(!south){
   f.face([[l,pitch,-depth],[l,pitch,0],[r,pitch,0],[r,pitch,-depth]],trim);
   continue
  }
  for(let j=1;j<floors;j++){
   const y=j*pitch;
   f.box(x,y+.422,.006-depth*.5,r-l+.04,.846,depth+.092,panels);
   const old=forcedLOD;forcedLOD=1;
   f.box(x,y+.863,.103,r-l-.15,.077,.158,trim);
   forcedLOD=old
  }
  // Two low, capped exhaust stacks on the outer service lines. Keep
  // both below the central roof enclosure and back from the parapet.
  if(i===first||end===bays-first){
   const t=.71+.187*((num+i)%4),z=-1.85-.23*profile;
   f.box(x,h+t*.5,z,1.17,t,.918,paint,0,'brick');
   f.box(x,h+t+.084,z,1.02,.172,.831,'#474b48',0,'metal');
   f.box(x,h+t+.24,z,1.38,.158,1.1,trim)
  }
 }
 strip(start,bays,pitch,h,0,paint,variant);
 return occupied
}
// The C-zone photograph shows a much quieter gable than the long side.
// Three stacks of lights span the end wall. A narrow strip of masonry
// separates the stair slit from the projecting frame at the sunny corner.
function beishanEndWall(f,w,h,{paint,floors,pitch}){
 const flip=f.s<0?1:-1;
 const joints=[-.5,-.419,-.289,-.118,-.037,.163,.348,.5];
 for(let i=0;i<joints.length-1;i++){
  const l=flip*joints[i]*w,r=flip*joints[i+1]*w,lo=min(l,r),hi=max(l,r);
  if(i%2===1)f.facade([lo,0,0],[hi,0,0],h,1,floors,paint);
  else f.face([[lo,0,0],[hi,0,0],[hi,h,0],[lo,h,0]],paint);
 }
 const x=flip*.106*w;
 for(const u of [-.132,.366])f.box(u*flip*w,h*.5,.137,.26,h,.34,'#d9c2a0');
 for(let j=1;j<=floors;j++)f.box(x,j*pitch-.087,.18,w*.498,.182,.44,'#c2a27f');
 f.box(x,pitch-.17,.327,w*.51,.164,.751,'#c7b395');
}
// Local depth in the lintels, balcony rails and air conditioners only costs
// geometry in nearby blocks. The original shader still draws distant windows.
function northFacade(f,w,h,bays,s,style,index,recesses){
 const {type,floors,pitch,paint,num}=style,W=w*.5,cream='#ede7d8',metal='#606368';
 const hill=type==='hill',court=type==='court',gdn=type==='garden';
 const brick=gdn,grey=type==='grey',boliu=type==='boliu';
 const gardenRow=gdn&&floors===6;
 const R=randomSeed(6379+index*977+(num||0)*117);
 if(grey||brick||court||boliu||type==='crest'||type==='tower')
  f.box(0,h-.15,.12,w+.22,.24,.4,brick?'#896752':cream);
 if(court||grey||boliu||type==='crest'||type==='tower'){
  for(let j=1;j<floors;j++)f.box(0,pitch*j+.025,.14,w+.12,grey?.32:boliu?.42:.24,.4,court?'#bfa17f':cream);
  for(let i=0;i<=bays;i+=court?1:grey?3:boliu?3:4){
   f.box((i-bays/2)*s,h*.5,.1,grey?.46:.23,h,.34,grey?cream:court?'#ceb598':'#d9d0bf');
   if(grey&&(!i||i===bays))f.block((i-bays/2)*s,.1,.46,.34);
  }
 }
 if(type==='club'){
  // Dark ribbon windows bracketed by warm masonry end walls.
  for(const side of [-1,1])f.box(side*(W-.49),h*.5,.114,.98,h,.32,'#924b3c',0,'brick');
  for(let j=1;j<=floors;j++)f.box(0,j*pitch-.17,.184,w+.18,.243,.58,cream);
  return;
 }
 if(type==='tower'||type==='waterside')return;
 if(type==='annex'){
  if(w>20){
   for(let i=0;i<=bays;i+=3)f.box((i-bays/2)*s,h*.499,.184,.335,h+.358,.384,'#e2ded2');
   for(let j=1;j<floors;j++)f.box(0,j*pitch+.052,.17,w,.29,.373,'#e2ddd2');
  }
  return;
 }
 if(type==='crest')f.box(0,h-3.39,.23,w+.2,.33,.51,'#e0d8c8');
 if(boliu&&w>14){
  const x=s*(1-bays*.5);
  f.box(x,h*.5,.225,1.96*s,h+.55,.51,'#a35242',0,'brick');
  f.block(x,.225,1.96*s,.51);
  f.facade([x-.62*s,0,.49],[x+.62*s,0,.49],h,2,floors,'#9b594b',3);
 }
 if(court&&cos(f.a)>.7&&w>25){
  // C-zone photo: shaded top run, light coping and a vertical name
  // fixed to the pier between the first window and the open balcony.
  f.box(0,h+.127,.233,w+.27,.197,.879,'#e5d4b9');
  f.box(0,h-.47,.122,w,.266,.323,'#9b8066');
  if(num===10){
   const pier=-W+s-.164;
   f.box(pier,h*.61,.32,.932,h*.642,.391,'#cfb899');
   f.sign(pier,h*.61,.542,.847,h*.609,'北山学生公寓C区','#90332a',null,0,'kai');
  }
 }
 if(court&&w>18){
  // Continuous reveals avoid a stack of protruding glass boxes. The
  // facade shader keeps separate lights on each floor behind the rails.
  for(const side of [-1,1]){
   const x=side*(W-1.5*s),r=s*.5;
   f.facade([x-r,0,-.734],[x+r,0,-.734],h,1,floors,'#695444',2);
   for(const edge of [-1,1])
    f.box(x+edge*(r-.096),h*.5,-.191,.198,h,1.142,'#c5a786');
   for(let j=0;j<=floors;j++)
    f.box(x,pitch*j+.015,-.191,s-.293,.206,1.148,'#d7bc96');
  }
 }
 if(hill&&w>12){
  // A narrow coping and recessed joint run above the cream window
  // surrounds. Terminate the drain at the actual slope on each end.
  f.box(0,h+.251,.066,w+.144,.086,.345,'#b5b1a6',0,'metal');
  f.face([[-W,h-.137,.012],[W,h-.137,.012],[W,h-.036,.012],[-W,h-.036,.012]],'#9e6250');
  for(const x of [-W+.153,W-.153]){
   const foot=f.g(x,.17)+.158;
   f.rod([x,foot,.17],[x,h+.18,.17],.061,'#d5cabd');
   for(let j=0;j<floors;j+=2){
    const y=pitch*(j+.63);
    if(y>foot)f.box(x,y,.129,.16,.069,.24,'#968677',0,'metal');
   }
  }
 }
 if(gdn){
  f.box(0,h-.48,.08,w+.1,.1,.27,'#e0cfae');
  f.box(0,.05,.087,w+.12,1.12,.175,'#93836d');
  if(w>15)for(let k=0;k<2;k++){
   const x=(k?1:-1)*(W-.69);
   f.rod([x,.17,.17],[x,h+.02,.17],.077,'#806754');
   for(let j=0;j<floors;j++)f.box(x,.33+j*pitch,.196,.21,.067,.14,'#564133',0,'metal');
  }
 }
 forcedLOD=1;
 for(let k=0;k<bays;k++){
  let x=s*(k+.5-bays*.5),bw=s*(brick?.542:.619),bh=pitch*(brick?.642:.606);
  const inset=court&&(k===1||k===bays-2)&&w>18;
  const recessed=recesses?.has(k);
  const last=hill||grey||inset?floors:min(floors,3);
  for(let j=0;j<last;j++){
   const y=pitch*(j+.516),sill=y-bh*.5;
   if(inset){
    // Four light rails with a slightly heavier handrail. The supports
    // descend to the edge of the same slab on every storey.
    const deck=j*pitch+.108,r=s*.5-.181;
    for(let a=0;a<4;a++){
     const v=deck+.22+a*.243,t=a===3?.056:.036;
     f.face([[x-r,v,.293],[x+r,v,.293],[x+r,v+t,.293],[x-r,v+t,.293]],'#dfd7c2','metal');
    }
    f.box(x,deck+.502,.268,.047,1.005,.051,'#ded6c7',0,'metal');
   }else if(hill||grey){
    f.box(x,sill-.04,.087,bw+.19,.129,.217,cream);
    // Raised sills cast the long shadows. Above the first floor, draw
    // flush surrounds in the existing wall pass instead of three boxes.
    if(hill&&j>0){
     if(j===2&&style.zone==='B')f.box(x,y+bh*.5+.053,.113,bw+.22,.137,.27,cream);
    }else{
     f.box(x,y+bh*.5+.018,.058,bw+.16,.108,.144,cream);
     for(const side of [-1,1])f.box(x+side*(bw+.066)*.5,y,.049,.103,bh+.065,.121,cream);
    }
    if(grey&&cos(f.a)<-.8){
     f.box(x,y,.055,.049,bh,.082,'#e9e7d9',0,'flat');
     f.box(x,sill-.138,.043,bw-.052,.061,.099,'#95988f');
    }else if(hill&&(k===1||k===bays-2)){
     // Paired narrow casements. Keep the upper transom continuous.
     for(const side of [-1,1]){
      const u=x+side*bw*.232,b=y+pitch*.132;
      f.face([[u-.026,sill,.058],[u+.026,sill,.058],[u+.026,b,.058],[u-.026,b,.058]],cream,'metal');
     }
    }
   }else if(gdn&&(!j||!recessed))f.box(x,sill-.025,.088,bw+.17,.11,.219,'#d7c2a2');
   if(j<1||j>3||inset||grey||R()>(gdn?.16:.076)||recessed)continue;
   // Small residential condensers sit on a solid brick pier, clear of
   // both glazing and the entrance sign. Keep the original random draws.
   const ax=gardenRow||hill||court?x+s*.5:x+bw*.55+.084;
   if((hill||court)&&(k===bays-1||f.c>.7&&j===1&&abs(ax)<2.98||
      court&&(k===0||k===bays-3||k===bays-2)))continue;
   if(gardenRow&&(k===bays-1||recesses?.has(k+1)||f.c>.8&&j===1&&abs(ax)<3))continue;
   const reach=gardenRow?.45:1;
   // The uphill side of a hillside block can meet a second-storey sill.
   if(sill-.164<f.g(ax,.539*reach)+1.92)continue;
   f.airUnit(ax,sill+.172,.285*reach,.82,.55,.48*reach,'#dedaca');
   f.box(ax,sill-.13,.19*reach,.85,.067,.68*reach,metal,0,'metal');
  }
 }
 forcedLOD=0;
}
function northRoofSign(f,h,w){
 const a=f.frame(-w*.18,-.28,0,h);
 for(let i=0;i<15;i++){
  const x=(i-7)*3.08;
  a.box(x,1.45,0,.091,2.91,.09,'#858287',0,'metal');
  a.beam([x,2.82,0],[x,.11,-1.5],.061,.062,'#666566');
  a.beam([x,.21,-2.56],[x,1.89,-5.05],2.965,.181,'#405d78','glass');
 }
 for(let j of [.44,2.65])a.box(0,j,0,43.11,.081,.082,'#7a7b7b',0,'metal');
 a.sign(0,1.64,.12,38.72,2.11,'大连理工大学北山生活区','#a22f26',null,0,'kai');
}
function northScienceTower(B,p,roof,info){
 const a=p[0],b=p[3],cx=(a[0]+b[0])*.5,cz=(a[1]+b[1])*.5;
 const f=B.frame(cx,cz,-atan2(b[1]-a[1],b[0]-a[0]),roof);
 // The November 2025 aerial shows twelve window bands above the
 // existing podium. Count the name screen separately from the windows.
 const t=f.frame(10.21,-12.95),W=25.08,D=11.31,pitch=3.55,floors=12;
 const h=floors*pitch,top=h+5.58,steel='#3e6077',rail='#89a4ae',white='#dedfd7';
 t.box(0,h*.5,0,2*W,h,2*D,'#85959a');
 for(const s of [-1,1]){
  const front=t.frame(0,s*D,s<0?PI:0);
  front.facade([-W,0,.026],[W,0,.026],h,12,floors,'#526f81',2);
  const side=t.frame(s*W,0,s*PI/2);
  if(s>0)side.facade([-D,0,.03],[D,0,.03],h,7,floors,'#a0b1b7',2);
  else{
   // The white stair core is on the northern half of the west return.
   // Leave the corner clear for the blue windows and the exposed rails.
   const split=1.37;
   side.box((split-D)/2,(h+3.59)*.5,.072,split+D,h+3.59,.244,white);
   side.facade([split,0,.033],[D,0,.033],h,3,floors,'#72929e',2);
   for(let j=0;j<floors;j++)for(const x of [-5.19,-4.04]){
    const y=j*pitch+1.76;
    side.face([[x-.169,y-.956,.204],[x+.169,y-.956,.204],
     [x+.169,y+.956,.204],[x-.169,y+.956,.204]],'#405463','glass');
   }
   for(const x of [1.47,4.71,7.96,11.21])
    side.box(x,top*.5,.271,.163,top,.427,steel,0,'metal');
   // Continue the name screen across the recessed service floor.
   side.box(-.22,h+2.14,.289,21.122,2.89,.458,'#486980',0,'metal');
   side.sign(-.22,h+2.14,.548,20.71,2.32,'大连理工大学科技园','#f8f4e6');
  }
  for(let j=0;j<=floors;j++){
   const y=j*pitch+.017;
   front.box(0,y,.121,2*W+.26,.261,.318,'#d7dcd7');
   if(s<0)side.box(6.34,y,.138,9.88,.211,.288,white);
  }
  for(let j=0;j<=12;j++){
   const x=W*(j/6-1);
   front.box(x,top*.5,.352,.173,top,.396,steel,0,'metal');
   if(s>0)front.box(x-.052,top*.5,.559,.044,top,.043,rail,0,'metal');
  }
 }
 // A recessed service level sits behind the screen. An open steel
 // perimeter, pale louvres and two thin aerials silhouette against sky.
 t.box(0,h+2.11,-.44,2*W-1.14,4.22,2*D-1.41,'#526572',0,'metal');
 const name=t.frame(0,D+.191);
 const towerName='大连理工大学国家大学科技园';
 name.box(0,h+2.754,0,2*W-.27,5.341,.154,'#486980',0,'metal');
 for(let j=0;j<8;j++)name.box(0,h+.367+j*.679,.129,2*W-.237,.084,.093,'#293f54',0,'metal');
  name.box(0,h+2.678,.235,37.44,3.139,.354,'#486980',0,'metal');
  name.sign(0,h+2.678,.444,36.93,2.704,towerName,'#f5f7fa');
 for(const s of [-1,1]){
  t.box(0,top,s*(D+.33),2*W+.45,.181,.374,steel,0,'metal');
  t.box(s*W,top,0,.234,.181,2*D+.72,steel,0,'metal');
 }
 const crown=t.frame(-W+3.13,D-2.52),cap=top+5.34;
 crown.box(0,top+.54,0,5.47,9.61,5.41,'#344e65',0,'metal');
 for(let j=0;j<6;j++)crown.box(0,top+.401+j*.859,0,5.61,.654,5.58,'#a4b7be',0,'metal');
 crown.box(0,cap,0,5.729,.184,5.614,steel,0,'metal');
 crown.continuous(()=>{
  for(const x of [-.58,.58])crown.rod([x,cap,0],[x,cap+6.77,0],.133,'#c7d3df',6);
 });
 const tower=t.coords(rectAt(0,0,2*W+.77,2*D+1.18));
 const aerial=crown.coords(rectAt(0,0,5.74,5.63));
 objects.add({...bounds(tower),p:tower,roof:roof+top+.12,
  canopy:{...bounds(aerial),p:aerial,h:roof+cap+6.86}},tower);
 info.roofSections=[[p,roof],[tower,roof+top],[aerial,roof+cap]];
 const front=f.frame(-9,0,0,-12.21);northEntry({f:front,road:13,w:31},info,{type:'tower'});
}
function northEntry({f,road,w},info,{type,zone,num}){
 const wide=type==='tower'||type==='crest',gw=wide?6.45:3.73,stone='#d6c9af',iron='#4d5a60';
 const g=f.g(0,.62),y=max(g+.17,min(.08,g+.79)),a=f.frame(0,0,0,y);
 // The jambs project beyond the closed glass. A single recessed
 // footprint still lets the walker reach the centre of the landing.
 const outer=zone?2.369:gw*.504+.145,inner=zone?1.493:gw*.504-.145;
 a.barrier([[-outer,-.085],[outer,-.085],[outer,.665],[inner,.665],
  [inner,.363],[-inner,.363],[-inner,.665],[-outer,.665]]);
 a.box(0,1.36,.144,gw,2.79,.33,iron,0,'metal');
 const span=zone?2.99:gw*.888;
 for(let j=0;j<4;j++)a.box(span*(j-1.5)/4,1.12,.33,span*.238,2.16,.065,'#47606c',0,'glass');
 for(let s of [-1,1]){
  a.box(s*(outer+inner)/2,1.4,.29,outer-inner,2.95,.75,stone);
  a.box(s*.096,1.18,.45,.036,.67,.064,'#dedcd0',0,'metal');
 }
 a.box(0,2.54,.35,zone?span:gw-.32,.376,.06,'#64848f',0,'glass');
 a.box(0,2.92,.91,gw+1.06,.226,2.16,stone);
 const title=info.n.replace(/^大工/,'');
 if(zone||type==='club'){
  // Keep the projecting canopy above the actual grade on each hillside.
  const trim=zone==='A'?'#b45139':zone==='B'?'#814333':zone==='C'?'#735a46':'#344b55';
  const face=zone==='C'?'#dec8a3':'#efe3cb';
  for(const s of [-1,1]){
   a.box(s*(outer+inner)/2,1.397,.686,outer-inner-.04,2.774,.063,trim,0,'tile');
   a.box(s*(outer+inner)/2,.142,.692,outer-inner,.287,.078,'#746859');
   a.box(s*.976,2.786,1.396,1.185,.055,.148,'#ffdfa6',0,'lit');
   a.box(s*span*.25,1.068,.389,span*.5-.04,.091,.032,face,0,'metal');
  }
  a.box(0,3.668,1.856,gw+1.208,.105,.447,face);
  if(zone){
   // One number per entrance, readable across the court above heads.
   const x=-(outer+inner)/2;
   a.sign(x,2.033,.735,.741,.654,String(num),'#fff4df');
   a.sign(x,1.513,.735,.742,.163,'北山 '+zone+' 区','#ffedd2');
   a.box(x,1.709,.728,.652,.022,.018,'#c9aa79',0,'metal');
   // Slatted transom to the right of the glass, under the canopy.
   for(let j=0;j<4;j++)a.box(-x,2.092+j*.103,.739,.681,.05,.061,'#beab8c',0,'metal');
   // Keep the door details at the depth of the closed leaves and bridge
   // the small gap between each metal pull and the glass.
   for(const s of [-1,1]){
    for(const y of [.89,1.47])a.box(s*.096,y,.403,.038,.042,.095,'#aab1ad',0,'metal');
    a.box(s*span*.25,.119,.381,span*.5-.04,.169,.042,'#919b98',0,'metal');
   }
   a.box(0,2.809,1.876,gw+.972,.084,.114,'#928675',0,'metal');
   a.box(0,.024,.521,span,.048,.308,'#888b87',0,'metal');
  }
 }
 if(type!=='grey'){
  a.box(0,3.32,1.861,gw+1.04,.621,.27,'#36516a',0,'metal');
  a.sign(0,3.32,2.013,gw+.27,.483,title,'#fff4d8',null,0,'kai');
 }
 if(!zone&&type!=='club')a.doorPlate(inner,1.993,.665,1.12,.52,title.replace('北山','').replace('东山',''),'#faf8ed','#245486');
 a.light(0,2.7,1.56,1.35);
 // On the downhill face of 北山二舍 the last tread is substantially
 // lower than the sample at 2.6 m. Keep the same landing and street
 // clearance, dividing the available run by the actual drop.
 const initial=clamp(Math.ceil(-a.g(0,2.6)/.155),1,8),run=initial*.34;
 // The paths also fall sideways. Sink the last tread to the lowest
 // approach within a walking step of the nosing, across the whole width.
 const hillside=zone||type==='club',half=(gw+.83)/2;
 const toe=hillside?min(...[-half,0,half].map(x=>a.g(x,1.29+run+.17))):a.g(0,1.29+run);
 const n=hillside?max(initial,Math.ceil(-toe/.148)-1):initial,d=run/n;
 a.box(0,-.586,.604,gw+1.011,1.17,1.4,'#b6afa1');
 a.step(0,.607,gw+1.011,1.4,0);
 for(let i=0;i<n;i++){
  const z=1.29+(i+.5)*d,y=toe*(i+1)/(n+1);
  a.box(0,y-.28,z,gw+.83,.56,d+.005,'#bab4a8');a.step(0,z,gw+.85,d+.01,y);
  if(zone){
   const lip=z+d*.5+.008;
   a.face([[-half,y-.047,lip],[half,y-.047,lip],[half,y,lip],[-half,y,lip]],'#d6cebc');
  }
 }
 a.path([[0,.31],[0,min(road,12)]],gw+.98,'paving');
 if(zone&&zone!=='C'&&road>6){
  // Leave pale granite around the red brick field at the foot of the
  // entrance steps. Both courses follow the existing hillside path.
  const begin=1.29+run+.28,end=min(road,12)-.26;
  a.ground(rectAt(0,(begin+end)*.5,gw+.414,end-begin),'brick');
 }
 a.clear(0,2.41,gw+1.8,5);
 info.door=a.pt(0,3.53);info.face=a.a;
}
// Round clipped shrubs, red hardstanding and wheeled bins in the
// January 2025 maintenance photographs. Site them after the approach
// paths so the entries, pedestrian spine and cycle bays remain open.
function beishanForecourts(B){
 const before=forcedLOD;
 try{
  forcedLOD=2;
  for(const info of B.data.buildings){
   if(!info.door||!/^大工北山/.test(info.n))continue;
   const style=northStyle(info);
   if(!style?.zone)continue;
   const {num,zone}=style;
   const f=B.frame(...info.door,info.face).frame(0,-3.53);
   const free=(x,z,r)=>{
    const [u,v]=f.pt(x,z);
    return !isRoad(u,v,r)&&northClear(u,v,r)&&!overlaps(reserved,u,v,r);
   };
   for(const side of [-1,1])for(let k=0;k<(zone==='C'?2:3);k++){
    const x=side*(4.048+k*2.741+.281*sin(num+k));
    const z=1.97+.249*cos(num+1.82*k),r=.574+.093*sin(x*2.16);
    if(!free(x,z,r)||abs(f.g(x-r,z)-f.g(x+r,z))>.31)continue;
    const bush=f.frame(x,z,0,f.g(x,z)),h=r*(.98+.12*sin(num+x));
    const tone=zone==='C'?'#415b39':k%2?'#5c732d':'#566834';
    bush.ground(Array.from({length:9},(_,j)=>[r*.717*sin(j*TAU/9),r*.684*cos(j*TAU/9)]),'treewell');
    bush.box(0,.117,0,.102,.395,.111,'#655141',0,'bark');
    courtClump(bush,0,h*.917,0,r,h*.919,r*.973,tone,'evergreen','shrub');
    if(typeof groundShade==='function')groundShade(bush.x,bush.z,r*1.74,r*1.64,f.a,.91);
    bush.block(0,0,r*1.09,r*1.09);
   }
   // Keep a full pedestrian width between each bin pad and the stairs.
   if(num!==2&&num!==7&&num!==10)continue;
   const x=num===7?-4.67:4.67,z=5.16;
   if(!free(x,z,1.39)||abs(f.g(x-1,z)-f.g(x+1,z))>.34)continue;
   const inner=zone==='C'?2.349:2.061,edge=abs(x)+1.503;
   f.ground(rectAt(Math.sign(x)*(inner+edge)*.5,z,edge-inner,1.782),'brick');
   for(let i=-1;i<=1;i++){
    const u=x+i*.711,v=z+.078*sin(i+num),y=f.g(u,v);
    const bin=f.frame(u,v,i*.041,y);
    const body=['#d6a83d','#356e92','#2d6594'][i+1];
    bin.box(0,.503,0,.548,.844,.576,body,0,'metal');
    bin.box(0,.915,0,.609,.069,.647,body,0,'metal');
    bin.box(0,.957,.012,.623,.048,.674,'#414849',0,'metal');
    bin.box(0,.942,.354,.224,.065,.064,'#242a2d',0,'metal');
    bin.box(0,.66,.293,.179,.093,.009,'#e0e3d8',0,'flat');
    for(const s of [-1,1]){
     bin.box(s*.226,.518,.291,.028,.773,.024,body,0,'metal');
     bin.box(s*.236,.066,-.211,.091,.168,.179,'#292c30',0,'flat');
    }
    if(typeof groundShade==='function')groundShade(bin.x,bin.z,.562,.638,bin.a,.86);
   }
   f.block(x,z,2.041,.749);
  }
 }finally{forcedLOD=before}
}
// Seventh student dining hall. Two floors, a taller entrance bay and an
// offset sign tower. The crest is read from the narrow service street outside.
function northDiningHall(f,w,info){
 const cream='#ded8c4',band='#a09f94',dark='#555c5e',metal='#c2bda9',bronze='#9b825a';
 const a=f.frame(-5.3,0);
 for(const j of [4.35,8.89])f.box(0,j,.1,w+.04,.62,.24,band);
 f.box(0,9.68,.08,w+.22,.34,.42,'#dad6cb');
 const tower=f.frame(w*.5-4.37,.05);
 tower.box(0,5.18,.32,8.77,11.63,.94,cream);
 tower.box(0,8.921,.81,8.73,.64,.071,band);
 tower.box(0,11.07,.32,8.87,.16,1.02,'#c7c2b7');
 tower.block(0,.373,8.763,.85);
 tower.box(0,10.929,.814,8.79,.078,.126,'#a49e8c');
 tower.sign(2.894,6.807,.861,1.024,7.8,'第七学生食堂','#936050',null,0,'kai');
 tower.sign(2.87,6.84,.886,1.024,7.8,'第七学生食堂','#ab3f38',null,0,'kai');
 // Rain leaders behind the evergreens, with a return at the plinth.
 for(const x of [-17.495,8.843]){
  f.cyl(x,4.88,.245,.066,.066,9.54,'#948f81',10,'metal');
  for(const y of [.295,3.918,7.59,9.49])f.cyl(x,y,.245,.081,.081,.067,'#787872',10,'metal');
  f.box(x,9.49,.177,.204,.313,.288,band,0,'metal');
  f.rod([x,.115,.245],[x,-.161,.436],.064,dark)
 }
 for(let x of [-16.12,-13.03,-10.03,.47,3.76,7.04]){
  for(const y of [2.19,6.72]){
   f.box(x,y,.107,1.54,2.96,.24,'#8a8679');
   f.box(x,y,.235,1.30,2.74,.066,'#74838b',0,'glass');
   for(let d of [-.34,.64])f.box(x,y+d,.285,1.38,.058,.066,dark,0,'metal');
   f.box(x,y-1.473,.225,1.692,.099,.423,'#b5b1a8',0,'granite');
   f.box(x,y+.165,.283,.043,2.329,.061,'#8e9089',0,'metal');
   if(y>4)continue;
   for(let i=-4;i<=4;i++)f.box(x+i*.158,y,.374,.028,2.88,.032,metal,0,'metal');
   for(let d of [-1.36,-.47,.47,1.36])f.box(x,y+d,.367,1.37,.033,.034,metal,0,'metal');
  }
 }
 for(let s of [-1,1])a.box(s*2.74,6.51,.73,.89,13.54,1.62,'#cac0a7');
 a.box(0,11,.61,6.24,4.54,1.46,'#cac0a7');
 a.box(0,6.67,.674,5.12,4.01,1.4,'#ada28c');
 a.box(0,11.49,1.401,4.32,3.31,.16,'#5f7076',0,'metal');
 for(let j=0;j<8;j++)a.box(0,10.111+j*.404,1.54,4.22,.131,.144,'#899496',0,'metal');
 a.box(0,11.2,1.672,.39,4.276,.42,'#dfd2bb');
 a.box(0,6.8,1.425,4.265,2.923,.14,'#69889a',0,'glass');
 for(let j=-2;j<=2;j++)a.box(j*1.066,6.8,1.52,.043,2.92,.071,dark,0,'metal');
 a.box(0,6.53,1.52,4.34,.051,.062,dark,0,'metal');
 a.box(0,4.486,1.442,6.49,.369,1.54,'#b9ad92');
 a.box(0,4.205,1.436,5.39,.163,1.16,bronze,0,'metal');
 a.box(0,2.111,.73,4.91,4.22,1.51,'#423f39',0,'metal');
 for(let j=0;j<6;j++)a.box((j-2.5)*.757,2.09,1.514,.731,4.058,.054,'#3e525c',0,'glass');
 for(let j=-3;j<=3;j++)a.box(j*.757,2.09,1.56,.053,4.199,.082,bronze,0,'metal');
 for(let y of [2.41,3.27,4.078])a.box(0,y,1.574,4.63,.068,.107,bronze,0,'metal');
 a.block(0,.737,6.37,1.589);
 for(let s of [-1,1]){
  // Door closers, hand pulls and the narrow protective band below them.
  for(const d of [.105,1.408]){
   const x=s*d;
   a.rod([x,.744,1.699],[x,1.537,1.699],.021,'#dccaac');
   for(const y of [.781,1.499])a.rod([x,y,1.555],[x,y,1.699],.019,bronze);
  }
  a.box(s*.73,1.163,1.619,1.425,.083,.015,'#a56d48',0,'metal');
  a.box(s*.73,.162,1.607,1.448,.26,.033,'#94734c',0,'metal');
  a.box(s*.599,2.292,1.625,.261,.086,.116,dark,0,'metal');
  a.rod([s*.505,2.315,1.69],[s*.87,2.376,1.69],.012,dark);
  a.sign(s*.275,1.414,1.619,.106,.14,'拉','#fff4d9','#8c382d');
  a.box(s*1.532,4.107,1.811,.902,.046,.19,dark,0,'metal');
  a.box(s*1.532,4.076,1.817,.803,.022,.148,'#ffebc2',0,'lit');
  a.light(s*1.532,4.035,1.922,.72,'#ffdcab');
  for(let j=1;j<11;j++)a.box(s*2.74,j*1.196,1.541,.881,.018,.013,'#867a66');
  a.box(s*2.785,.115,1.559,.806,.243,.089,'#8e8271',0,'granite')
 }
 a.box(0,.014,1.871,4.614,.024,.601,'#624f4a',0,'flat');
 for(let i=-2;i<=2;i++)a.box(0,.029,1.882+i*.094,4.588,.004,.02,'#80675a',0,'flat');
 a.box(0,2.934,1.649,3.049,.609,.053,bronze,0,'metal');
 a.box(0,2.924,1.63,2.994,.57,.111,'#8e2424',0,'metal');
 a.sign(0,2.93,1.699,2.82,.402,'第七学生食堂','#ffe3a5',null,0,'kai');
 a.light(0,4.17,1.94,2.1);
 const run=2.75,n=7,start=2.63,end=start+run,toe=a.g(0,end);
 a.box(0,-.71,1.27,5.38,1.42,2.79,'#b9b2a4');a.step(0,1.285,5.38,2.76,0);
 for(let j=0;j<n;j++){
  const z=start+run*(j+.5)/n,y=toe*(j+1)/(n+1),d=run/n;
  a.box(0,y-.311,z,5.22,.621,d+.004,'#b9b3a9',0,'granite');a.step(0,z,5.22,d+.009,y);
  for(let k=-2;k<=2;k++)a.box(k*.952+(j%2?.204:-.204),y-.066,z+.003,.009,.136,d+.009,'#8d847b');
  a.box(0,y+.002,z+.066,5.214,.005,.031,'#928d87',0,'granite');
  a.box(0,y-.013,z+d*.5,5.23,.039,.056,'#d9d3c6');
 }
 for(let s of [-1,1]){
  const x=s*2.64;
  a.beam([x,-.19,start-.16],[x,toe-.19,end+.18],.52,1.163,'#bcad92','stone');
  a.beam([x,.453,start-.185],[x,toe+.452,end+.36],.625,.161,'#e1d8c4','stone');
  a.block(x,(start+end)/2,.563,run+.71);
 }
 a.portal(0,2.17,'进入第七食堂','seven');info.door=a.pt(0,3.38);info.face=a.a;
 // The service lane is oblique to the steps. Stop paving before its
 // northern curb, including the round end cap of any wide painted path.
 a.ground([[-12.87,0],[23.447,0],[23.447,5.03],[-12.87,9.743]],'squaretile');
 a.ground([[-2.902,5.39],[2.902,5.39],[2.902,7.715],[-2.902,8.471]],'paving');
 for(const side of [-1,1]){
  a.ground(rectAt(2.989*side,6.547,.113,2.102),'rose');
  const x=side*3.198,z=6.474,y=a.g(x,z);
  const grate=a.frame(x,z,0,y);
  for(let k=-3;k<=3;k++){
   const u=k*.066,c=grate.g(u,-.132),d=grate.g(u,.132);
   grate.beam([u,c+.009,-.132],[u,d+.009,.132],.043,.013,'#5c6160')
  }
 }
 f.clear(0,3.67,39,9.08);
 for(let [x,z,s] of [[-14.1,2.94,9.1],[-9.63,2.45,8.64],[-.72,2.58,9.61],[6.11,2.45,8.35],[16.58,2.4,7.32]]){
  f.tree(x,z,s,x<1?'pine':'decid');
  f.hedge(x,z+.38,2.845,.83,1.91);
 }
 for(let d of [-1,1]){
  const flower=a.frame(d*4.32,5.597,0,a.g(d*4.32,5.597));
  flower.box(0,.119,0,2.19,.402,.66,'#62513e',0,'wood');
  flower.block(0,0,2.198,.703);
  for(let i=0;i<14;i++){
   const x=(i-6.5)*.161;
   flower.box(x,.219,.344,.068,.49,.05,'#dfded2',0,'wood');
   const zz=.097*cos(i*3.4),yy=.437+.073*sin(i*3.5);
   flower.rod([x,.305,0],[x-.034,yy,zz],.008,'#6f623c',6,'bark');
   flower.oval(x+.019,.319,zz-.066,.169,.097,.187,'#596d43','evergreen',7);
   flower.oval(x-.034,yy,zz,.119,.082,.114,i%4?'#ba4239':'#f77c68','summerBloom',7);
  }
  for(let y of [.12,.31])flower.box(0,y,.372,2.23,.052,.036,'#e0ddd2',0,'wood');
 }
 // Ochre notice to the right of the steps. Its small print is unreadable
 // in the reference, so list the counters the player will see inside.
 const board=a.frame(3.597,4.98,-.101,a.g(3.597,4.98));
 for(const x of [-.34,.34]){
  board.box(x,.824,0,.046,1.709,.05,dark,0,'metal');
  board.box(x,.027,0,.094,.076,.382,dark,0,'metal')
 }
 board.block(0,0,.831,.309);
 board.box(0,1.183,0,.835,1.036,.066,'#d4bc91',0,'metal');
 board.box(0,1.185,.042,.779,.974,.037,'#e7b846',0,'flat');
 board.box(0,1.537,.065,.709,.162,.012,'#aa4433',0,'flat');
 board.sign(0,1.541,.076,.626,.104,'北山 · 七食堂','#fff5cf');
 for(const [i,line] of ['家常热菜','北方面食','称重自助'].entries()){
  const y=1.342-i*.174;
  board.sign(0,y,.071,.501,.096,line,'#613c2b');
  board.box(0,y-.082,.066,.635,.009,.008,'#ae713c')
 }
 board.sign(0,.825,.071,.624,.079,'光盘行动　从我做起','#903f29')
}
function watersideTerrace(B,p,grade,info){
 const a=p[1],b=p[0],angle=-atan2(b[1]-a[1],b[0]-a[0]);
 const f=B.frame((a[0]+b[0])*.5,(a[1]+b[1])*.5,angle,grade+.06);
 const rust='#946450',wood='#6d4835',pale='#d8d2b9',charcoal='#444443';
 f.clear(0,5.1,22.5,12.3);
 f.box(0,.014,3.59,19.46,.17,7.44,wood,0,'wood');
 f.box(0,-.754,3.58,19.32,1.45,7.27,'#897764');
 f.step(0,3.59,19.46,7.44,.1);
 for(let j=0;j<32;j++)f.box(0,.098,.13+j*.227,19.39,.044,.213,j%4===0?'#8a614a':'#805941',0,'wood');
 const g=f.g(0,9.26),n=max(3,Math.ceil(-g/.16));
 for(let j=0;j<n;j++){
  const z=7.33+(j+.5)*.34,y=mix(.09,g,(j+1)/(n+1));
  f.box(0,y-.264,z,3.64,.53,.341,'#aa9f8c');
  f.step(0,z,3.64,.35,y);
 }
 f.path([[0,7],[0,11.47]],3.7,'paving');
 f.path([[0,11.4],[-12.19,11.4],[-15.4,4.96]],2.67,'brick');
 f.box(0,5.62,.19,19.38,11.74,.41,rust,0,'brick');
 f.block(0,.19,19.38,.41);
 for(let i=0;i<8;i++){
  const x=(i-3.5)*2.23;
  for(let j=1;j<=2;j++){
   const y=j*3.77+1.85;
   f.box(x,y,.413,1.15,2.59,.05,'#4e686d',0,'glass');
   f.box(x,y-1.14,.438,1.15,.4,.052,pale);
   f.box(x,y+.49,.488,1.18,.079,.062,'#4b5050',0,'metal');
  }
 }
 for(const s of [-1,1]){
  f.box(s*5.38,1.79,.427,6.45,2.92,.089,'#52616a',0,'glass');
  f.block(s*5.38,.472,6.45,.194);
  for(let j=0;j<6;j++)f.box(s*5.38+(j-2.5)*1.265,1.77,.523,.065,2.89,.092,'#696663',0,'metal');
  f.box(s*5.38,2.57,.504,6.51,.068,.098,'#777168',0,'metal');
  f.box(s*.846,1.63,.538,1.61,2.9,.112,'#314d5b',0,'glass');
  f.block(s*.846,.483,1.694,.222);
  f.box(s*.123,1.38,.637,.052,.83,.062,pale,0,'metal');
  const rail=(a,len)=>{
   const count=round(len/1.55);
   for(let i=0;i<=count;i++){
    const x=len*(i/count-.5);
    a.box(x,.678,0,.142,1.185,.14,wood,0,'wood');
    a.box(x,1.25,0,.21,.088,.211,'#57412e',0,'wood');
    if(i===0)continue;
    for(let d of [-1,1])a.beam([x-len/count,.691+d*.327,0],[x,.691-d*.327,0],.069,.06,wood,'wood');
   }
   for(let y of [.31,1.08])a.box(0,y,0,len,.129,.108,wood,0,'wood');
   a.block(0,0,len+.07,.14);
  };
  rail(f.frame(5.8*s,7.21),7.56);
  rail(f.frame(9.52*s,3.65,s*PI*.5),7.16);
  for(let i of [2.7,6.38]){
   const a=f.frame(i*s,6.7);
   a.box(0,.39,0,1.43,.61,.79,'#825440',0,'wood');
   for(let j=0;j<5;j++)a.box(0,.205+j*.109,0,1.475,.074,.817,'#925e44',0,'wood');
   for(let j=0;j<4;j++)a.oval((j-1.5)*.359,.78+.07*sin(j),0,.333,.342,.364,'#52723c','leaf');
  }
  for(let j=0;j<2;j++){
   const t=f.frame((3.67+3.44*j)*s,3.96);
   t.box(0,.865,0,1.46,.106,.82,charcoal,0,'wood');
   t.box(0,.923,0,1.31,.031,.688,'#718580',0,'glass');
   for(let k of [-1,1]){
    for(let v of [-1,1])t.box(k*.609,.493,v*.301,.075,.764,.075,charcoal,0,'metal');
    const seat=t.frame(.214*k,.996*k,k<0?0:PI);
    seat.box(0,.435,0,.733,.64,.658,'#3d403b',0,'wood');
    seat.box(0,.823,-.28,.74,.655,.114,'#555551',0,'wood');
    seat.box(0,.69,.044,.577,.115,.524,'#9c9b89');
    for(let u of [-1,1])seat.box(.331*u,.685,0,.089,.39,.619,charcoal,0,'wood');
   }
   t.block(0,0,1.46,2.45);
  }
 }
 f.box(0,3.42,.96,4.15,.19,1.49,'#59443a',0,'metal');
 f.box(-6.68,7.32,.423,1.422,6.04,.233,rust,0,'brick');
 f.sign(-6.68,7.14,.556,1.13,5.22,'在水一方','#ebe4d8',null,0,'kai');
 f.light(0,3.23,1.49,1.76);
 f.portal(0,2.48,'进入在水一方','shuiyi');info.door=f.pt(0,2.48);info.face=f.a;
}


// 大工桥·旧时光. A commemorative traversal of the former crossing. Its two
// approaches follow ways 31305886 and 759760164. The deck is independent of
// 软件园路: each tread and parapet carries its own clearance height.
function dagongBridge(B){
 const g0=B.g(49.1,-757),g1=B.g(66.4,-840.3);
 // The two flights start at different levels. Keep the deck above the
 // carriageway and the north landing within thirty walkable risers.
 const top=max(g0+10.87,g1+5.27);
 const dark='#364c5f',railing='#627587',cap='#dda656';
 const route=[[49.1,-757],[54,-779.3],[70.6,-813],[69.7,-830.7],[66.4,-840.3]];
 const lengths=[0];
 for(let i=1;i<route.length;i++)lengths.push(lengths[i-1]+hypot(route[i][0]-route[i-1][0],route[i][1]-route[i-1][1]));
 const A=lengths[1],C=lengths[2],D=lengths[3],end=lengths[4];
 // Ease the two bends to make the stay cables and bridge walk read as a curve.
 function raw(t){
  const j=t<A?0:t<C?1:t<D?2:3;
  const k=(t-lengths[j])/(lengths[j+1]-lengths[j]);
  return route[j].map((v,n)=>mix(v,route[j+1][n],k));
 }
 function xy(t){
  for(const [s,r] of [[A,4.6],[C,7.7],[D,1.8]]){
   if(abs(t-s)>r)continue;
   const a=raw(s-r),b=raw(s),c=raw(s+r),u=sat(.5+.5*(t-s)/r);
   return a.map((v,j)=>v*(1-u)**2+2*b[j]*u*(1-u)+c[j]*u*u);
  }
  return raw(t);
 }
 const along=(t,x=0)=>{
  const a=xy(t-.02),b=xy(t+.02),p=xy(t),yaw=atan2(b[0]-a[0],b[1]-a[1]);
  return [p[0]+x*cos(yaw),p[1]-x*sin(yaw),yaw];
 };
 function vec(t,x,y){
  const [u,v]=along(t,x);return [u,y,v];
 }
 // Give every landing its own pair of posts, so the handrail follows the
 // treads up to the landing instead of cutting across the change of slope.
 const steps=[],posts=[0];
 function flight(s,e,a,b,n,stairs=true){
  const count=max(1,round((e-s)/1.73));
  for(let i=1;i<=count;i++)posts.push(mix(s,e,i/count));
  for(let i=0;i<n;i++){
   const t=mix(s,e,i/n),u=mix(s,e,(i+1)/n);
   steps.push({t,u,y0:mix(a,b,i/n),y1:mix(a,b,(i+1)/n),stairs});
  }
 }
 flight(0,5.11,g0,g0+2.38,14);
 flight(5.11,6.9,g0+2.38,g0+2.38,1,false);
 flight(6.9,11.99,g0+2.38,g0+4.76,14);
 flight(11.99,13.81,g0+4.76,g0+4.76,1,false);
 flight(13.81,18.56,g0+4.76,g0+6.97,13);
 flight(18.56,20.33,g0+6.97,g0+6.97,1,false);
 flight(20.33,24.71,g0+6.97,g0+9.01,12);
 flight(24.71,46,g0+9.01,top,31,false);
 flight(46,61,top,top+.46,18,false);
 flight(61,D,top+.46,top,18,false);
 flight(D,D+4.72,top,mix(top,g1,.5),15);
 flight(D+4.72,D+5.44,mix(top,g1,.5),mix(top,g1,.5),1,false);
 flight(D+5.44,end,mix(top,g1,.5),g1,15);
 const height=t=>{
  const q=steps.find(v=>v.u>=t)||steps[steps.length-1];
  return mix(q.y0,q.y1,sat((t-q.t)/(q.u-q.t)));
 };
 // Sweep the actual cross-section; half-height collision slices keep the
 // walking surface in sync with both landings and the shallow main span.
 for(const {t,u,y0,y1,stairs} of steps){
  const mid=(t+u)/2,[x,z,yaw]=along(mid),f=B.frame(x,z,yaw),y=stairs?max(y0,y1):(y0+y1)*.5;
  const p0=xy(t),p1=xy(u),d=hypot(p1[0]-p0[0],p1[1]-p0[1]);
  const width=2.48,depth=.83;
  const row=(v,Y,p=width)=>[vec(v,-p,Y),vec(v,p,Y)];
  const [a,b]=row(t,stairs?y:y0),[c,e]=row(u,stairs?y:y1);
  const [l,r]=row(t,y0-depth,2.12),[n,m]=row(u,y1-depth,2.12);
  B.face([a,c,e,b],stairs?'#b6aea1':'#b4afa8');
  B.face([l,r,m,n],'#989186','flat');
  if(stairs){
   const s=y0<y1?t:u,[v,k]=row(s,y),[j,o]=row(s,min(y0,y1)-.023);
   B.face(y0<y1?[v,k,o,j]:[v,j,o,k],'#858073');
   const lip=s+(y0<y1?.024:-.024);
   B.beam(vec(lip,-2.19,y-.014),vec(lip,2.19,y-.014),.071,.04,'#e0cca1');
   const strip=s+(y0<y1?.094:-.094);
   B.beam(vec(strip,-1.841,y-.006),vec(strip,1.841,y-.006),.041,.023,'#675f50','stone');
  }
  // Adjacent oriented rectangles leave wedge-shaped holes on the outside
  // of a bend. Sweep the same four corners used by the visible bridge.
  const deck=[...row(t,0),...row(u,0).reverse()].map(([x,,z])=>[x,z]);
  markPoly(walkable,deck,y).clearance=true;
  f.clear(0,0,13.44,d+1.52);
  for(const sign of [-1,1]){
   const v=vec(t,sign*width,stairs?y:y0),k=vec(u,sign*width,stairs?y:y1);
   B.face(sign>0?[v,k,m,r]:[v,l,n,k],'#aca99e');
   B.beam(vec(t,sign*2.473,y0-.113),vec(u,sign*2.473,y1-.113),.128,.221,cap);
   B.beam(vec(t,sign*2.32,y0+.054),vec(u,sign*2.32,y1+.054),.22,.118,dark);
   if(stairs)B.beam(vec(t,sign*1.974,y0+.085),vec(u,sign*1.974,y1+.085),.237,.116,'#96968e','stone');
   f.railing(sign*2.337,0,.153,d+.223,y);
  }
 }
 for(const s of [-1,1]){
  for(let k=0;k<posts.length;k++){
   const t=posts[k],u=posts[k+1],y=height(t);
   B.beam(vec(t,s*2.315,y+.06),vec(t,s*2.315,y+1.282),.085,.094,dark);
   B.beam(vec(t,s*2.315,y+.02),vec(t,s*2.315,y+.187),.176,.164,'#687989');
   if(u===undefined)break;
   const z=height(u);
   B.rod(vec(t,s*2.315,y+1.245),vec(u,s*2.315,z+1.245),.053,'#85929a');
   B.beam(vec(t,s*2.315,y+1.078),vec(u,s*2.315,z+1.078),.063,.073,railing);
   B.beam(vec(t,s*2.315,y+.221),vec(u,s*2.315,z+.221),.059,.054,railing);
   if(t>=24.71&&u<=D){
    B.beam(vec(t,s*2.426,y-.257),vec(u,s*2.426,z-.257),.07,.071,'#5b5d60');
    if(k%3===0){
     B.beam(vec(t,s*2.488,y-.19),vec(t,s*2.131,y-.829),.053,.061,'#777774','stone');
     if(s===1){
      B.beam(vec(t,-2.224,y-.01),vec(t,2.224,y-.01),.04,.032,'#75736c','stone');
      B.beam(vec(t,-2.116,y-.834),vec(t,2.116,y-.834),.038,.021,'#64605b','flat');
     }
    }
   }
   forcedLOD=1;
   const bars=round((u-t)/.18);
   for(let j=1;j<bars;j++){
    const m=mix(t,u,j/bars),v=mix(y,z,j/bars);
    B.beam(vec(m,s*2.315,v+.208),vec(m,s*2.315,v+1.081),.028,.035,'#8796a1');
   }
   forcedLOD=0;
   if(k%5===1){
    const pos=vec(t,s*2.28,y+.165);
    B.oval(...pos,.055,.06,.053,'#ffe9bc','lit');
    B.light(...pos,.7);
   }
  }
  const [x,z,angle]=along(61,s*2.605);
  const a=B.frame(x,z,angle+s*PI/2,height(61)-.22);
  a.oval(0,0,0,.48,.48,.048,'#af392d','flat',18);
  a.oval(0,0,.041,.386,.386,.041,'#ece6d6','flat',18);
  a.sign(0,.001,.091,.529,.327,'5m','#312e2c');
 }
 for(const station of [29.6,39.2,52.4,66.8,73.1]){
  const [x,z,yaw]=along(station),f=B.frame(x,z,yaw,height(station)-.83);
  f.box(0,-.014,0,.94,.061,.73,'#666966',0,'metal');
  f.box(0,-.046,0,.83,.022,.622,'#82837c',0,'metal');
 }
 for(const station of [8.2,21.65,34.72,44.51,78.77]){
  const [x,z,yaw]=along(station),g=terrain(x,z)-.21,y=height(station)-g-.8;
  const f=B.frame(x,z,yaw,g),endPost=station>43;
  f.box(0,y*.5,0,endPost?3.06:2.4,y,1.09,'#a8a392');
  f.box(0,y-.2,0,4.41,.48,1.38,'#a19a8a');
  f.box(0,y-.449,0,4.16,.066,1.31,'#807a70');
  for(const s of [-1,1])f.box(1.42*s,y-.073,0,.528,.219,1.534,'#5f6666',0,'metal');
  f.box(0,.72,0,endPost?3.14:2.48,1.53,1.17,'#88867a');
  // Tower bearings are collision-tested only at grade, never as a wall
  // across the deck. The deck rails and pavement below are independent.
  const p=rectAt(x,z,endPost?3.14:2.48,1.17,yaw);
  const support=markPoly(solids,p,height(station)-1.5);
  support.underpass=true;
 }
 const [px,pz,pyaw]=along(44.51,3.17),g=terrain(px,pz),y=height(44.51);
 const pylon=B.frame(px,pz,pyaw,g),h=y-g+14.75;
 pylon.box(0,h*.5,0,1.29,h,1.97,'#687280',0,'metal');
 pylon.block(0,0,1.29,1.97);
 pylon.box(0,.61,0,1.46,1.24,2.23,'#8e8c85');
 // The original tower had a ribbed steel jacket and sloping crown.
 const crown=(x,z)=>[x,h+.474+z*.368,z];
 pylon.face([crown(-.756,-1.077),crown(-.756,1.077),crown(.756,1.077),crown(.756,-1.077)],'#707d87','metal');
 pylon.rod([0,h+.68,.79],[0,h+1.741,.79],.021,'#454e51');
 for(const s of [-1,1]){
  const a=.756*s,b=1.077*s;
  pylon.face([[a,h-.123,-1.077],[a,h-.123,1.077],crown(a,1.077),crown(a,-1.077)],'#455463','metal');
  pylon.face([[-.756,h-.123,b],[.756,h-.123,b],crown(.756,b),crown(-.756,b)],'#53606c','metal');
  for(let j=-2;j<=2;j++){
   const high=h+.34+j*.171;
   pylon.box(.693*s,(high+1.23)/2,j*.452,.151,high-1.23,.179,j%2?'#485967':'#3b4e5d',0,'metal');
  }
  for(const side of [-1,1])pylon.box(.486*side,(h+1.17)/2,s*1.006,.187,h-1.17,.178,dark,0,'metal');
  for(let j=0;j<3;j++){
   const origin=pylon.wp([.12,h-2.11-j*2.32,1.06*s]);
   const st=44.51+(s<0?-(22.42-5.11*j):28.92-6.18*j);
   const end=vec(st,2.523,height(st)-.041);
   pylon.box(.12,h-2.11-j*2.32,1.024*s,.451,.593,.216,'#36424a',0,'metal');
   B.rod(origin,end,.057,'#50575b',8);
   B.rod(origin,origin.map((v,i)=>mix(v,end[i],.049)),.111,'#798189',8);
   B.rod(end,end.map((v,i)=>mix(v,origin[i],.057)),.124,'#505b62',8);
   B.rod(end.map((v,i)=>mix(v,origin[i],.052)),end.map((v,i)=>mix(v,origin[i],.061)),.157,'#93958f',8);
  }
 }
 for(let i of [0,1]){
  const [x,z,a]=along(i?end-1.71:2.72);
  const f=B.frame(x,z,a+(i?0:PI),height(i?end-1.71:2.72));
  const color='#1a526e';
  f.box(-1.76,1.86,0,.083,3.73,.081,'#616e70',0,'metal');
  f.box(-1.76,3.09,0,1.818,.75,.106,color,0,'metal');
  f.sign(-1.76,3.19,.065,1.583,.274,'大工桥','#fff7dd',null,0,'kai');
  f.sign(-1.76,2.903,.065,1.607,.175,i?'↑  凌水主校区':'↑  北山生活区','#fffce2');
 }
}

function streetScene(B,checkpoint){
 return buildSections(B,[
  dagongBridge,bridgeStreet,haishanPlaza,postgraduateCourt,graduateSlope,boliuBend,boliuEight,
  cultureCourt,beichenRoad,eastNeighborhood,beishanSlope,
  artsWalk,mingdeArcadeWalk,yannanStreet,beishanHorizon,northCourtyards
 ],checkpoint)
}

// Auxiliary footpaths in the old data ran through Beishan dormitories and
// the Beishan research complex. Set their endpoints before indexing roads or drawing terrain.
// Retain the grade and the surveyed building footprints around the Boliu bend.
function alignNorthRoads(){
 boliuIndex();
 // Set the house pads before the tree, route, reflection and ground passes.
 for(const b of world.buildings)if(dongshanHomes.has(b.id))alignNorthFootprint(b);
 gradeDongshanCourt();
 // Index the existing graduate plaza walk from Beichen Road. The parallel
 // street to the east is separated from the lecture entrance by the building.
 if(!world.roads.some(r=>r.id===-5801)){
  world.roads.push({id:-5801,k:'footway',w:2.72,n:'',
   p:[[246,-740],[286,-739],[328,-742],[324,-773]]});
 }
 const changes=new Map([
  [-38,{w:2.24,p:[[271.9,-12.5],[267.2,-41.9],[266.1,-64],[264.64,-92.8],[263.11,-101.7],[262.91,-125.85],[264.12,-131.2]]}],
  [-42,{w:4,p:[[264.66,184],[264.32,221],[264.31,310],[265.01,337.9]]}],
  [-43,{w:3.55,p:[[66.4,-840.3],[65.48,-843.67],[61.93,-857],[58.57,-873],[53.54,-887.56],[50.12,-901.67],[41.69,-928.9],[34.01,-958.36],[35.35,-970.47],[13.86,-972.17],[13.67,-978.45]]}],
  [-44,{w:3.71,p:[[69,-847],[82.24,-840.57],[87.57,-839.4],[140.41,-847.85],[211.63,-859.83],[237.78,-864.88],[245.58,-874.59],[244.72,-926.14],[242.12,-969.84],[241.52,-1025.75],[244.48,-1038.53],[261.52,-1035.92]]}],
  [-45,{w:2.27,p:[[235.1,-971.55],[225.3,-973.34],[217.7,-971.74],[180.15,-951.45],[147.77,-939.8],[105.38,-936.98],[37.13,-956.72],[-6.11,-957.01],[-37.52,-954.86],[-64.96,-948.25],[-91.68,-936.91]]}],
  [-46,{w:3.11,p:[[246.66,-863.87],[246.21,-882.91],[246.37,-905.02],[249.1,-917.68],[321.1,-931.76],[325.13,-945.5],[327.57,-964.44],[335.13,-973.7],[355.7,-974.01]]}],
  [759760165,{w:2.49,p:[[66.4,-840.3],[65.76,-842.25],[66.8,-843.92],[71.7,-841.8]]}],
 ]);
 for(const r of world.roads){
  if(changes.has(r.id))Object.assign(r,changes.get(r.id));
  if(r.id===544369577&&!r.refitted){
   r.p[3]=[366.65,-746.3];r.p[4]=[374.77,-781.96];
   r.p.splice(9,7,[491.7,-653.5],[549,-584.4],[576.9,-555.6],[592.38,-545.9],
    [624.2,-507],[642.2,-497.5],[676.1,-468.3],[701.94,-422.36],[716.24,-402.33],[718.96,-392.41],[720.37,-375.72]);
   r.refitted=true;
  }
 }
}

// DL-GX-122-03. The east end of the north gallery follows a shelf below
// the uphill carriageway. The existing 4 m road shoulder put it >1 m too
// high. Use two rows for the north walk and the foot of the south loggias.
// Stop at x=312, z=-472, clear of both streets and of the light-coloured
// apron on the far side of Beichen. Elevations use the same 12.8 m datum
// as tools/terrain.py. The samples between the walls are interpolated.
function gradeDongshanCourt(){
 const {x0,z0,step,nx}=dem;
 function profile(points,x){
  let j=1;
  while(j<points.length-1&&x>points[j][0])j++;
  const [u,h]=points[j-1],[v,k]=points[j];
  return mix(h,k,sat((x-u)/(v-u)))
 }
 const north=[[252,30.88],[265,31.24],[277,31.36],[288,31.44],[296,31.54],[312,31.75]];
 const south=[[252,31.11],[265,31.49],[286,31.89],[302,31.75],[312,32.27]];
 for(let z=-472;z<=-464;z+=step){
  const j=round((z-z0)/step);
  for(let x=252;x<=312;x+=step){
   const h=mix(profile(north,x),profile(south,x),(z+472)/8);
   heights[j*nx+round((x-x0)/step)]=round((h-12.8)*100);
  }
 }
}

// A wrought-iron boundary in short terrain-following panels, with occasional
// stone piers. Keep the central opening in front of each pedestrian path.
function northFence(B,points,bars=6,h=.95,style='iron'){
 const line=northLine(B,points),n=max(1,round(line.length/2.05)),c=style==='blue'?'#365360':style==='silver'?'#aab8b9':'#454747';
 for(let i=0;i<=n;i++){
  const t=line.length*i/n,a=line.at(t);
  a.box(0,h*.51,0,.079,h+.132,.081,c,0,'metal');
  if(!i)continue;
  const s=line.length*(i-1)/n;
  line.bar(s,t,0,.227,.261,.058,'#aba395');
  for(const y of [.279,h-.097])line.bar(s,t,0,.044,.05,y,c,'metal');
  if(style==='rail'||style==='silver'){line.bar(s,t,0,.053,.055,h*.62,c,'metal')}
  for(let k=1;k<bars;k++){
   const f=line.at(mix(s,t,k/bars));
   f.box(0,h*.54+.013,0,.033,h-.118,.033,c,0,'metal');
   if(style==='iron'&&k%2===0)f.cyl(0,h+.022,0,.001,.054,.127,c,5,'metal');
  }
  const p=line.pt(s),q=line.pt(t);
  B.block((p[0]+q[0])*.5,(p[1]+q[1])*.5,.109,hypot(q[0]-p[0],q[1]-p[1])+.023,atan2(q[0]-p[0],q[1]-p[1]));
 }
}
// 校方 1026/128464 图 2、3. Fit the running bond to the surveyed
// grade, sharing cross sections even where the brick path widens.
// World-space UVs keep the courses aligned through the curve.
function beichenPavers(B,rows,shade,lift=()=>.016,stone=false,spacing=1){
 const was=forcedLOD;
 try{
  forcedLOD=2;
  const distance=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]);
  const lerp=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)];
  const cells=Math.ceil(max(...rows.map(([a,b])=>distance(a,b)))/(1.06*spacing));
  const slice=(a,b)=>Array.from({length:cells+1},(_,k)=>{
   const [x,z]=lerp(a,b,k/cells);
   return [x,B.g(x,z)+lift(x,z),z];
  });
  let prev=slice(...rows[0]);
  for(let i=1;i<rows.length;i++){
   const [a,b]=rows[i-1],[c,d]=rows[i],steps=Math.ceil(max(distance(a,c),distance(b,d))/(.96*spacing));
   for(let j=1;j<=steps;j++){
    const next=slice(lerp(a,c,j/steps),lerp(b,d,j/steps));
    for(let k=0;k<cells;k++){
     const p=[prev[k],next[k],next[k+1],prev[k+1]];
     const [a,b,c]=p;
     if((b[2]-a[2])*(c[0]-a[0])<(b[0]-a[0])*(c[2]-a[2]))p.reverse();
     polygonFace(p,shade,stone?'walkStone':'walkBrick',p.map(([x,,z])=>[z+500,x-230]));
    }
    prev=next;
   }
  }
 }finally{forcedLOD=was}
}

// Three rails cut at the actual bend stations. The cast feet and the
// collision outline follow the same axis as the raised stone stringer.
function beichenSafetyRail(B,points,rise=()=>0,dark=false){
 const steel=dark?'#525958':'#a5adb1',edge=dark?'#8e9694':'#ccd1cc',was=forcedLOD;
 try{
  forcedLOD=1;
  let prev;
  for(let i=1;i<points.length;i++){
   const [a,b]=points[i-1],[c,d]=points[i],n=max(1,round(hypot(c-a,d-b)/1.898));
   for(let j=i>1?1:0;j<=n;j++){
    const x=mix(a,c,j/n),z=mix(b,d,j/n),y=B.g(x,z)+rise(x,z);
    const f=B.frame(x,z,atan2(c-a,d-b),y);
    f.box(0,.522,0,.061,1.043,.061,steel,0,'metal');
    f.box(0,.054,0,.135,.088,.144,edge,0,'metal');
    f.box(0,1.044,0,.076,.022,.076,edge,0,'metal');
    if(prev){
     const [u,h,v]=prev,len=hypot(x-u,z-v),yaw=atan2(x-u,z-v);
     B.block((x+u)/2,(z+v)/2,.206,len+.021,yaw);
     B.beam([u,h-.068,v],[x,y-.068,z],.206,.177,'#aba79e','granite');
     for(const height of [.31,.676,1.016])
      B.beam([u,h+height,v],[x,y+height,z],height>1?.056:.039,.043,steel,'metal');
     B.beam([u,h+1.039,v],[x,y+1.039,z],.048,.009,edge,'metal');
    }
    prev=[x,y,z];
   }
  }
 }finally{forcedLOD=was}
}

// Upper lane and lower line of the two north doors on sheet 14. The
// measured drop is 1.5–1.7 m. Set every tread on the same DEM triangles
// used by the walking and cycling solvers. The flank walls end clear of
// the Beichen guardrail so the lower path can turn behind No. 5.
function dongshanTerraces(B){
 const stone='#9a9283',cap='#b4aa97',face='#84796c';
 const rng=randomSeed(195310);
 B.path([[201.46,-525.75],[222.33,-525.45],[235.51,-525.44]],2.46,'paving');
 B.path([[201.43,-515.96],[224.59,-516.22],[233.59,-516.32],[233.99,-504.73],[234.05,-498.55],[231.25,-492.8]],1.908,'paving');
 B.path([[201.47,-525.6],[201.52,-501.5],[203.99,-497.94]],1.544,'gravel');
 const xs=[210.33,224.53],r=1.293,z=-524.1,run=4.61;
 for(const x of xs){
  const f=B.frame(x,z),n=12,d=run/n;
  const start=max(f.g(-r,0),f.g(r,0)),end=min(f.g(-r,run),f.g(r,run));
  f.path([[0,-1.83],[0,8.1]],2*r,'paving');
  f.clear(0,run/2,3.57,run+4);
  for(let i=0;i<n;i++){
   const v=(i+.5)*d,y=max(mix(start,end,i/n),f.g(-r,i*d),f.g(r,i*d))+.019;
   f.box(0,y-.319,v,r*2,.638,d,i%2?'#b3ab9c':'#aba18f');
   f.step(0,v,r*2,d+.006,y);
   f.box(0,y-.015,v+d/2-.005,2*r+.029,.036,.075,'#d0c7b5');
  }
  for(const s of [-1,1]){
   const u=s*(r+.124),a=[u,start+.235,0],b=[u,end+.24,run];
   f.beam(a,b,.257,.214,cap,'stone');
   f.beam([u,start-.102,0],[u,end-.095,run],.196,.616,stone,'stone');
   f.block(u,run/2,.243,run);
  }
 }
 const back=-524.19,front=-521.023;
 const colours=['#afa48f','#978672','#928777','#a39381','#8e826f','#ad9d84'];
 for(const [l,rgt] of [[202.72,xs[0]-r-.241],[xs[0]+r+.241,xs[1]-r-.241],[xs[1]+r+.241,232.58]]){
  const count=Math.ceil((rgt-l)/1.084),w=(rgt-l)/count;
  for(let i=0;i<count;i++){
   const x=l+(i+.5)*w,h=B.g(x,back)+.032;
   B.box(x,h-.69,(back+front)/2,w,1.38,front-back,face);
   B.step(x,(back+front)/2,w+.003,front-back,h);
   B.box(x,h+.057,front,w-.011,.134,.312,cap);
   B.block(x,front,w,.345);
   for(let k=0;k<3;k++){
    const a=front+.035+.024*rng();
    const px=x+(k%2?.078:0);
    B.box(px,h-.197-k*.254,a,w-.016,.236,.177,colours[floor(rng()*colours.length)]);
   }
  }
 }
 // At the gallery, the outer stairs face the lane, not the lawn. The
 // three southern houses share an east return and have their own north
 // walks at the level of the entrance thresholds below the green banks.
 B.path([[252,-474.94],[269,-475.38],[298,-475.83],[315.2,-476.04]],2.29,'paving');
 B.path([[252.7,-514.52],[291,-515.24],[314.55,-515.72]],1.787,'gravel');
 B.path([[251.97,-523.24],[252.7,-514.52]],1.95,'gravel');
 B.path([[252.18,-437.43],[280.4,-437.92],[311.87,-438.46]],2.374,'paving');
 B.path([[253.57,-398.84],[281.65,-399.31],[306.72,-399.73]],2.329,'paving');
 B.path([[301.92,-452.8],[301.85,-437.1],[302.89,-410.74],[303.57,-399.37],[303.96,-382.91]],1.823,'gravel');
 for(const [x,z] of [[268.9,-437.73],[279.16,-399.3]]){
  B.path([[x,z],[x+1.5,z-6.79],[x+1.9,z-14.04]],1.617,'gravel')
 }
}

// One span across the street and the older poles behind the screen are
// visible in the campus maintenance photograph. The sag and fittings are
// visual estimates. Keep every pole out of the public walks and gates.
function dongshanLines(B){
 const posts=[[250.95,-493.05],[250.665,-519.626],[250.18,-544.172],[228.42,-519.46]];
 const old=forcedLOD;
 try{
  const standing=posts.map(([x,z],i)=>{
   if(!northClear(x,z,.319))return null;
   const y=B.g(x,z),pole=B.frame(x,z,i===3?PI/2:0,y);
   pole.block(0,0,.302,.302);
   pole.cyl(0,4.16,0,.098,.164,8.71,'#ad9e85',9);
   pole.box(0,7.971,0,1.768,.138,.139,'#756655',0,'wood');
   for(const dir of [-1,1])pole.beam([0,7.17,0],[dir*.647,7.961,0],.067,.071,'#716453');
   forcedLOD=1;
   for(let j=-1;j<=1;j++){
    const u=j*.71;
    pole.cyl(u,8.104,0,.058,.064,.212,'#5f635d',7,'metal');
    pole.cyl(u,8.186,0,.099,.091,.095,'#d7c9a8',8);
   }
   forcedLOD=old;
   return pole
  });
  forcedLOD=1;
  for(const [i,j] of [[0,1],[1,2],[3,1]]){
   const a=standing[i],b=standing[j];
   if(!a||!b)continue;
   for(const s of i===3?[0]:[-1,0,1]){
    const p=a.wp([s*.71,8.198,0]),q=b.wp([s*.71,8.198,0]);
    const at=t=>[mix(p[0],q[0],t),mix(p[1],q[1],t)-1.736*t*(1-t),mix(p[2],q[2],t)];
    for(let k=0;k<8;k++)B.beam(at(k/8),at((k+1)/8),.026,.026,'#4d4c47','flat')
   }
  }
 }finally{forcedLOD=old}
}
function eastNeighborhood(B){
 const east=B.data.buildings.find(b=>b.id===1384290196),q=east.p;
 const wall=B.frame((q[1][0]+q[2][0])*.5,(q[1][1]+q[2][1])*.5,dongshanHomes.get(east.id).a);
 // 东山五栋. Divide the red return pavement from the older low courtyard.
 B.ground([[203.34,-500.45],[235.3,-500.45],[235.31,-511.84],[238.12,-516.64],
  [238.2,-485.3],[231.17,-485.39],[227.25,-492.1],[202.84,-491.3]],'paving');
 // The red footway turns into the side lane in a single radius. Keep the
 // outside edge clear of the white stripe and drop the curb at the crossing.
 const curb=[];
 for(let i=0;i<=12;i++)curb.push([233.32+4.76*cos(i*PI/24),-489.68+4.76*sin(i*PI/24)]);
 B.ground([[236.09,-516.8],[237.81,-516.8],[238.005,-497.81],...curb,[203.93,-484.91],
  [203.93,-488.85],[229.74,-489.31],[233.77,-491.91],[236.09,-496.57]],'brick');
 B.ground([...curb,[238.11,-484.91]],'asphalt');
 for(let i=1;i<curb.length;i++){
  const [x,z]=curb[i-1],[u,v]=curb[i];
  const top=j=>.022+.043*smooth((j-1)/3)*smooth((13-j)/3);
  B.beam([x,B.g(x,z)+top(i-1),z],[u,B.g(u,v)+top(i),v],.156,.09,'#c3c1b6','stone');
 }
 // The earlier rail cut across both bends, with the bottom course
 // floating above a much lower path. Seat it on the same stone strip.
 const rail=[[236.17,-519.8],[236.12,-502.1],[236.13,-496.19],[235.65,-494.32],[234.85,-493.11]];
 const lift=(x,z)=>.014+.078*smooth((z+516.61)/2.27)*smooth((-497-z)/2.27);
 beichenSafetyRail(B,rail,lift);
 const border=rail.map(([x,z])=>[[x+.096,z],[x+.326,z]]);
 beichenPavers(B,border,'#c4c4b9',(x,z)=>lift(x,z)+.006,true);
 // Grade the approach in small steps, flush at the zebra. The actual
 // light red brick texture continues around the granite radius.
 const surface=t=>B.g(237.091,t)+lift(237.091,t);
 const run=(516.61-497)/26;
 for(let j=0;j<26;j++){
  const a=-516.61+j*run,b=a+run;
  B.beam([237.091,surface(a)-.098,a],[237.091,surface(b)-.098,b],1.87,.174,'#bd785e','flat');
  // Sample both halves of the sloping slab so feet follow its rounded ends.
  for(const t of [.25,.75]){
   const z=a+t*run;
   B.step(237.091,z,1.86,run*.5+.001,surface(z));
  }
 }
 const path=border.map(([,p])=>[p,[238.026,p[1]]]);
 path.push([[233.77,-491.91],[238.05,-491.91]],[[231.64,-490.56],[238.065,-490.56]]);
 for(const [x,z] of curb){
  const inset=max(0,1-(z+489.68)/.37);
  path.push([[229.74+.67*inset,z],[x-.082,z]]);
 }
 beichenPavers(B,path,'#c3795d',lift);
 for(let x of [206.16,210.44,214.13,225.08,230.85]){
  if(northClear(x,-493.45,.8))B.tree(x,-493.45,7.52+sin(x),'decid');
  B.hedge(x,-493.45,2.57,.36,2.16);
 }
 wall.ground(rectAt(-5.93,7.379,15.17,2.52),'lawn');
 wall.ground(rectAt(8.39,7.379,10.997,2.52),'lawn');
 // The nearest tree and an open patch of soil between the school
 // photograph's red footway and the southeast end of No. 5.
 wall.ground([[6.13,1.02],[13.95,.376],[15.22,2.79],[13.54,5.48],[9.117,4.63],[7.16,3.7]],'dirt');
 if(northClear(230.24,-498.36,.969))B.tree(230.24,-498.36,8.97,'decid');
 const R=randomSeed(502201);
 function ivy(u,y,z,r,a,hue){
  const p=(x,h)=>[u+r*(x*cos(a)+h*sin(a)),y+r*(h*cos(a)-x*sin(a)),z+.29*r*h];
  wall.face([p(0,0),p(-.617,.277),p(-.493,.818),p(0,1.24),p(.638,.539)],hue,'leaf');
 }
 for(let x of [-11.47,-7.07,-4.551,6.79,9.57,11.49]){
  const top=1.9+R()*3.63,base=wall.g(x,0);
  forcedLOD=1;
  let previous=[x,base,.18];
  // Keep the same random sequence for the courtyard trees below.
  for(let j=1;j<=14;j++){
   const v=(j-.37*R())/14,u=x+.214*sin(x+7*v)+.181*(R()-.5)+.37*v*sin(1.43*x),y=base+top*v;
   const next=[u,y,.175],side=j%2?-1:1,dx=(.148+.394*R())*side,dy=.275*R();
   const r=.081+.076*R(),a=side*(.917+R()*.823);
   wall.beam(previous,next,.031,.023,'#5f5133','wood');previous=next;
   wall.beam(next,[u+dx,y+dy,.269],.017,.015,'#646239','wood');
   const hue=['#586930','#70803f','#485e35','#778546'][j%4];
   if(j%2)ivy(u-.033,y-.024,.191,r*.87,a+.78,'#59613c');
   ivy(u,y,.193,r*.926,-a,hue);
   ivy(u+dx*.493,y+dy*.493,.228,r,a-.73,'#516633');
   ivy(u+dx,y+dy,.268,r*.798,a-.422,hue);
   ivy(u+dx,y+dy,.271,r*.707,a+.618,'#748346');
  }
  forcedLOD=0;
 }
 dongshanScreen(B);
 dongshanTerraces(B);
 dongshanLines(B);
 for(const [x,z,h] of [[204.14,-518.21,10.64],[215.18,-518.4,9.513],[220.45,-518.16,8.7],[230.45,-518.13,10.22]]){
  if(northClear(x,z,1.097))B.tree(x,z,h,'decid')
 }
 // Grey student residences across Mingde Road. The iron boundary is kept
 // separate from both entrances and from the crossing to the courts.
 const rd=B.data.roads.find(r=>r.id===33126282),line=northLine(B,rd.p.slice(2,5));
 const u=line.tForZ(-558.41),v=line.tForZ(-484.61);
 line.ribbon(u,v,0,8,'asphalt',true);
 line.ribbon(u,v,0,.153,'yellow');
 for(let s of [-1,1]){
  line.ribbon(u,v,s*3.79,.125,'white');
  line.ribbon(u,v,s*5.266,2.31,'brick');
  northKerb(B,line,u,v,s*4.065,.168,true,true);
  for(const z of [-544.73,-513.61])northGrate(line.at(line.tForZ(z+1.71*s),s*3.735));
  for(let t=u+2.97;t<=v-1.82;t+=8.883){
   let [x,z]=line.pt(t,s*4.83);
   if(northClear(x,z,1.13)&&abs(z+525)>3.25)northTreeWell(line.at(t,s*4.83),8.49+sin(t*.72)*1.26,'decid');
  }
  for(let [a,b] of [[-548,-529],[-520,-502]])
   northFence(B,line.trace(line.tForZ(a),line.tForZ(b),s*6.73),9,.97);
  const gate=line.at(line.tForZ(-524.4),s*6.6);
  gate.ground(rectAt(s*3.79,0,8.74,6.49),'paving');
  gate.path([[s*1.64,-21],[s*1.64,21]],1.93,'path');
 }
 northCrosswalk(line,line.tForZ(-491.16),3.94);
 // Short lanes into the older residences. Staggered flowering trees,
 // understated brick door paths and irregular garden walls distinguish them.
 for(const [j,z] of [-647.67,-617.36,-586.39,-554.67,-523.24,-451.48,-411.8,-381.96].entries()){
  const x0=z< -500?249.22:255.8,x1=z< -500?319.8:306.6;
  const p=[[x0,z],[x1,z-1.38]];
  B.path(p,3.69,j%3===0?'brick':'path');
  const f=northLine(B,p);
  for(let t=7.57;t<f.length-3;t+=10.81){
   const [x,v]=f.pt(t,j%2?3.46:-3.46);
   if(!northClear(x,v,1.227)||abs(x-285.2)<2.4&&abs(v+455.7)<3)continue;
   B.tree(x,v,5.9+1.33*R(),j%3===1?'pine':'cherry');
   if(R()>.4)B.hedge(x,v,3.67,.617,1.44);
  }
  if(j%2===1)for(let t of [17.5,42.9]){
   const [x,v]=f.pt(t,-2.77);
   if(northClear(x,v,.991))B.bench(x,v,.041);
  }
 }
}
function beishanSlope(B){
 // A walking connection between the ascending road and the higher A courts.
 const x=60.11,z=-912.22,goal=B.g(59.89,-930.04)+.08,f=B.frame(x,z,.018,goal);
 const width=4.53,run=4.98,n=10,toe=f.g(0,run),soil='#8f8065';
 f.clear(0,-6.37,22.4,25.52);
 f.path([[0,-21.814],[0,6.1],[-6.85,8.72]],4.5,'paving');
 f.box(0,-1.02,-8.87,width,2.04,17.771,'#aea697');
 f.step(0,-8.87,width,17.769,0);
 for(let j=0;j<n;j++){
  const d=run/n,u=(j+.5)*d,y=toe*(j+1)/(n+1);
  f.box(0,y-.347,u,width,.69,d+.011,j%2?'#bcad96':'#b9ae97');
  f.box(0,y-.021,u+.211,width+.05,.062,.082,'#dfd2b6');
  f.step(0,u,width,d+.013,y);
 }
 const colors=['#ab8d74','#94846f','#ab9274','#93806e','#ba9d81'],rng=randomSeed(71449);
 // Fractured stone cheeks, with bevels and gaps along independent faces.
 function bank(a,d){
  let p=-d/2;
  while(p<d/2-.01){
   const w=min(d/2-p,.97+rng()*1.24),x=p+w*.5;
   const y=.27+rng()*.44,g=a.g(x,.32)-.18;
   if(g>=y){p+=w;continue}
   const inset=.12+.14*rng();
   const L=p+.017,R=p+w-.017,c=pick(colors,rng);
   const q=[[L,g,.318],[R,g,.318],[R-.05,y-.312,.351],[R-inset,y-.061,.272],[L+inset,y-.029,.28],[L+.03,y-.261,.368]];
   if(a.x>f.x){
    const facet=[L+w*(.48+.18*sin(x*4)),mix(g,y,.38+.12*cos(x*5)),.496];
    a.face([q[0],q[1],facet],c);
    a.face([q[1],q[2],facet],'#94785f');
    a.face([q[2],q[5],facet],'#b59a7f');
    a.face([q[5],q[0],facet],c);
    a.face([[L,g,.343],[L+.074,y-.286,.379],[L+.024,y-.168,.362]],'#615344');
   }else a.face([q[0],q[1],q[2],q[5]],c);
   a.face([q[5],q[2],q[3],q[4]],pick(colors,rng));
   a.face([q[4],q[3],[R-.08,y,-.63],[L+.07,y,-.61]],'#c9ad8b');
   a.box(x,(g+y)*.5-.09,-.282,w+.013,y-g,.94,soil);
   if(w>1.079)a.face([[R-.008,g,.337],[R+.007,g,.276],[R-.06,y-.313,.395]],'#665c4f');
   p+=w;
  }
  a.block(0,-.114,d,.697);
 }
 bank(f.frame(3.03,-6.93,-PI/2),14.29);
 bank(f.frame(-3.03,-5.61,PI/2),11.71);
 bank(f.frame(6.633,.13,0),7.55);
 bank(f.frame(-4.56,.22,0),3.67);
 for(let j=0;j<3;j++){
  const x=5.42+j*1.81,z=-2.39-j*1.76;
  if(northClear(...f.pt(x,z),.641))f.tree(x,z,7.53+j*.77,j?'pine':'ginkgo');
  f.hedge(x,z,1.37,.689,1.62);
 }
 const post=f.frame(-2.37,0);
 for(let t of [0,2.46,4.96]){
  const y=toe*t/run;
  post.box(0,y+.464,t,.162,1.07,.162,'#875941',0,'wood');
  post.box(0,y+.998,t,.21,.113,.21,'#aa7851',0,'wood');
 }
 for(let dh of [.288,.92])post.beam([0,dh,0],[0,toe+dh,run],.082,.093,'#946344','wood');
 for(let j=1;j<20;j++){
  const v=j/20;
  post.box(0,toe*v+.612,run*v,.041,.632,.041,'#865d42',0,'wood');
 }
 // Housing gallery, Beishan: from the foot of the flight the bowl
 // lamp, red foliage and pointed evergreen are on the rock bank, right.
 northGardenLight(f.frame(3.632,-.686),2.526);
 const shoots=[],evergreen=MM.evergreen?'evergreen':'leaf';
 for(let i=0;i<5;i++){
  const p=[4.813+.55*sin(i*2.4),1.673+.199*i,-1.086+.46*cos(i*2.4)];
  f.rod([4.819,.157,-1.1],p,.024,'#684d41',6,'bark');
  shoots.push([...f.wp(p),.716,.592,.681,['#77353e','#8b3e49','#6a3040'][i%3]]);
 }
 northSeasonal(B,shoots,'北山石阶 · 岩边红叶',...f.pt(4.81,-1.1),2,2);
 for(let j=0;j<4;j++){
  const radius=.74-.127*j;
  courtClump(f,6.733,1.081+j*.714,-1.12,radius,.997,radius*.96,
   j<2?'#304833':'#3c593b',evergreen,'cypress');
 }
 courtClump(f,7.973,.812,-.39,.631,1.054,.724,'#3e5840',evergreen,'juniper');
 northGuide(B.frame(54.54,-920.23,-1.483,B.g(54.54,-920.23)),'北山生活区','北山四舍  ↑','大工桥  →');
 const r=northLine(B,B.data.roads.find(r=>r.id===33126274).p);
 const roadEnd=r.tForZ(-835.6);
 r.ribbon(2.4,roadEnd,0,7.51,'road');
 for(let s of [-1,1]){
  r.ribbon(2.4,roadEnd,4.767*s,1.93,'pinkwalk');
  for(let t=3.58;t<roadEnd;t+=3.08){
   if(northJunction(r.pt(t,4.12*s),[33126274,-43],1.93,true))continue;
   r.bar(t,min(t+3.08,roadEnd),s*3.81,.179,.156,.042,'#b3b1a4');
  }
  for(let t=7.27;t<roadEnd;t+=11.83){
   const [x,z]=r.pt(t,5.98*s);
   if(z> -938&&z< -900&&s===1)continue;
   if(northClear(x,z,1.42)&&!overlaps(reserved,x,z,1.17)&&!isRoad(x,z,1.432)){
    B.tree(x,z,7.53+1.79*rng(),rng()<.51?'pine':'decid');
    B.hedge(x,z,1.57,.469,3.24,.21);
   }
  }
 }
 const west=northLine(B,B.data.roads.find(r=>r.id===33126632).p);
 for(let s of [-1,1]){
  for(let t=4,k=0;t<west.length-4;t+=10.61,k++){
   const [x,z]=west.pt(t,s*6.104);
   if(!northClear(x,z,1.7)||isRoad(x,z,.923))continue;
   B.tree(x,z,7.5+3.31*rng(),k%4===0?'pine':'decid');
   if(k%3===0){
    const [u,v]=west.pt(t+2.943,s*5.01);
    if(northClear(u,v,.52)&&!isRoad(u,v,.24))B.lamp(u,v,4.52);
   }
  }
 }
}


// A bicycle interchange on 行远西路. Parking lines and the actual bicycles
// share a single anchor so the centre aisle stays open on both sides.
function haishanPlaza(B){
 const apron=B.frame(142,-674.2,-.012),blue='#31699c';
 apron.ground(rectAt(0,0,74,42),'paving');apron.clear(0,0,74,42);
 for(let i=-7;i<=7;i++)apron.ground(rectAt(i*5,0,.192,42),'rose');
 for(let i=-4;i<=4;i++)apron.ground(rectAt(0,i*5,74,.192),'rose');
 for(const [x,z] of [[137.5,-667],[152,-667],[167,-667]]){
  const a=B.frame(x,z,PI),n=13,W=n*.866;
  (B.bikePorts||=[]).push({x,z,a:PI,w:11.7,d:2.5,tag:'行远西路'});
  for(let i=0;i<=n;i++)a.ground(rectAt((i-n*.5)*.866,0,.09,2.32),'white');
  for(const s of [-1,1])a.ground(rectAt(0,s*1.16,W,.087),'white');
  const h=a.g(0,3.93);
  a.box(0,h+.022,3.66,.35,.025,1.27,blue,0,'flat');
  a.face([[-.664,a.g(-.664,4.116)+.037,4.116],[0,a.g(0,5.03)+.037,5.03],[.664,a.g(.664,4.116)+.037,4.116]],blue,'flat');
  const post=a.frame(4.76,-1.35,0,a.g(4.76,-1.35));
  post.box(0,1.14,0,.084,2.34,.084,'#859393',0,'metal');
  for(const side of [-1,1]){
   const f=post.frame(0,0,side>0?0:PI);
   f.sign(0,2.09,.06,.582,.604,'P','#ffffff',blue);
   f.sign(0,1.617,.06,1.575,.318,'共享电动自行车','#ffffff',blue);
  }
 }
 for(let [x,letter] of [[136,'D'],[146.18,'U'],[156.36,'T'],[166.54,'']]){
  const f=B.frame(x,-677.1,0,B.g(x,-677.1));
  f.ground(rectAt(0,0,7.8,6.17),'lawn');
  for(let s of [-1,1]){
   f.beam([s*3.871,f.g(s*3.871,-3.12)+.12,-3.12],[s*3.871,f.g(s*3.871,3.12)+.12,3.12],.185,.233,'#d2caba','stone');
   f.beam([-3.88,f.g(-3.88,s*3.04)+.12,3.04*s],[3.88,f.g(3.88,s*3.04)+.12,3.04*s],.185,.233,'#d2caba','stone');
  }
  const segments=letter==='D'?[[-1.8,0,1.25,4.6],[0,-1.69,3.11,1.16],[0,1.69,3.11,1.16],[1.79,0,1.26,3.38]]:
   letter==='U'?[[-1.77,-.27,1.21,3.99],[1.77,-.27,1.21,3.99],[0,1.69,3.73,1.14]]:
   letter==='T'?[[0,-1.69,5.18,1.21],[0,.43,1.23,3.69]]:[];
  for(let [px,pz,w,d] of segments){f.hedge(px,pz,w,1.085,d);f.block(px,pz,w*.854,d*.854)}
  if(!letter){f.tree(0,0,7.35,'decid');f.hedge(0,0,6.87,.46,5.56)}
 }
 const ring=B.frame(112.86,-679.1,0,B.g(112.86,-679.1));
 ring.cyl(0,.14,0,2.48,2.48,.433,'#d5cec0',24);
 ring.cyl(0,.364,0,2.19,2.19,.048,'#648442',24,'lawn');ring.tree(0,0,7.98,'ginkgo');
 ring.step(0,0,4.32,4.22,.381);
 for(let x of [115.81,118.32,129.1,131.61,134.12,158.72]){
  const f=B.frame(x,-685,0,B.g(x,-685));
  for(let s of [-1,1]){
   f.box(s*1.12,.086,0,.121,.174,.679,'#728795',0,'metal');
   f.box(s*1.12,.593,0,.068,.943,.07,'#b4c0c1',0,'metal');
  }
  for(let y of [.335,.773,1.029])f.box(0,y,0,2.3,.051,.052,'#c2cccb',0,'metal');
  for(let j=-5;j<=5;j++)f.box(j*.182,.672,0,.033,.646,.035,blue,0,'metal');
  f.sign(0,.881,.048,1.959,.221,'规范停放  文明骑行','#edf3f0',blue);
  f.block(0,0,2.33,.227);
 }
 B.path([[177,-659.4],[217.2,-659.6],[236.1,-658]],5.2,'brick');
 B.path([[122,-652],[120,-631.4],[148.8,-628.6]],4.16,'paving');
 const west=B.frame(183.3,-658.9,PI/2,B.g(183.3,-658.9));
 west.box(2.7,1.65,0,.113,3.32,.102,'#9c9d98',0,'metal');
 west.oval(2.7,3.02,.057,.414,.414,.054,'#bc3b30','flat',18);
 west.oval(2.7,3.02,.087,.331,.331,.05,'#efece0','flat',18);
 west.box(2.7,3.037,.149,.412,.146,.042,'#383b40',0,'metal');
 west.box(2.7,3.147,.149,.317,.11,.031,'#383b40',0,'metal');
 west.sign(2.7,2.341,.072,1.963,.32,'行远西路','#fff8dc','#225576');
 for(let j=-2;j<=2;j++){
  const x=.966*j,y=west.g(x,0);
  west.cyl(x,y+.337,0,.066,.08,.71,'#71838a',9,'metal');
  west.cyl(x,y+.591,0,.077,.077,.12,'#efdb9d',9,'metal');
 }
}
// A pedestrian expanse with a smaller lawn strip on the south-west edge,
// as photographed from the Beichen approach to the postgraduate entrance.
function postgraduateCourt(B){
 const panel=[[258.87,-773],[317,-772],[334.8,-780.83],[334,-717],[316,-717],[289,-708.4],[255,-715],[254.3,-748]];
 // A single stone field, including the narrow return towards the gate.
 // The joints follow the podium and are filtered with the terrain.
 B.ground(panel,'gradStone');
 B.ground([[249,-765.58],[260,-765.58],[260,-754],[248.98,-753.97]],'gradStone');
 // Keep the red columns visible along the approach in the orientation
 // photograph. The low stone kerb follows the ground across the slope.
 function edgedLawn(grass){
  B.ground(grass,'lawn');
  for(let i=0;i<grass.length;i++){
   const line=northLine(B,[grass[i],grass[(i+1)%grass.length]]);
   const n=Math.ceil(line.length/1.47),step=line.length/n;
   for(let j=0;j<n;j++){
    const l=step*j,r=l+step-.013;
    line.bar(l,r,0,.226,.204,.026,j%3?'#c6bfae':'#bcb4a5','granite');
    const mid=line.at((l+r)/2);
    mid.step(0,0,.226,step,.128);
   }
  }
 }
 edgedLawn([[249,-750],[269,-753],[276,-750],[276,-741],[268,-741],[249,-743]]);
 for(const [x,z] of [[255,-749],[258,-747],[254,-745]])
  if(northClear(x,z,1.31))B.tree(x,z,7.92,'ginkgo');
 // The November 2025 aerial shows uninterrupted paving across the
 // plaza. Narrow upright evergreens fill the elbow beside the podium.
 // The tree strip by the low lecture hall has wider, tiered branches.
 for(let j=0;j<4;j++){
  const x=315.94+j*4.126,z=-765.75+.14*j;
  if(northClear(x,z,.93))B.tree(x,z,5.873+.64*cos(x*.813),'pine','screen');
 }
 edgedLawn([[314.6,-771.12],[331.66,-770.82],[331.57,-763.29],[324.76,-763.67],[314.6,-764.11]]);
 edgedLawn([[293,-724],[314,-729],[315,-723],[293,-718]]);
 const was=forcedLOD;
 try{
  forcedLOD=2;
  for(let j=0;j<10;j++){
   const x=315.61+1.626*j,z=-764.87+.071*j,h=.436+.119*cos(x*1.37);
   courtClump(B,x,B.g(x,z)+h*.84,z,.96,h,.604,j%3?'#748333':'#5a7134','evergreen','juniper');
  }
 }finally{forcedLOD=was}
 for(let x=274;x<347;x+=2.66){
  // Keep the full upper landing and its approach clear of parked cars.
  if(x>310&&x<322)continue;
  B.ground(rectAt(x,-806.91,.107,5.4),'white');
  if(sin(x*.57)>.24)(B.carPorts||=[]).push({x:x+1.33,z:-806.91,a:PI+.013,tag:'研教楼北侧'});
 }
 for(const [l,r] of [[274,308.58],[324.54,346.57]])
  B.ground(rectAt((l+r)/2,-804.23,r-l,.118),'white');
 B.clear(310.4,-806.83,74,6.79);
 // Turn the two eastern runs along the solid wall. The former third
 // bed crossed the lecture hall. Keep the corner glazing unobstructed.
 B.ground([[288.34,-716.92],[290.54,-716.92],[290.18,-704.13],[288.01,-704.13]],'lawn');
 courtHedge(B,279.71,-709,5.91,.691,1.62);
 for(let i=0;i<2;i++)
  courtHedge(B,289.24+i*.128,-707.48-i*6.28,5.91,.691,1.534,PI/2+.02);
}
// 北门 / 研教楼北坡。校方公开的是补植总量和绿带远景。紫叶李在两侧，
// 中部留给小灌木。丛距、逐株位置按游戏现有坡脚、行道树和车行道拟合。
// Keep this understorey independent of the random stream for mature trees.
function graduateSlope(B){
 const plum=[[264.8,-827.8],[265.6,-833.3],[269.8,-831.6],[269.5,-826.6],
  [272.4,-835.45],[274.13,-826.9],[278.05,-829.5],[278.7,-834.62],
  [281.9,-826.1],[282.7,-831.7],[284.1,-836.12],[286.4,-827.4],
  [322,-834.4],[323,-840.6],[325.6,-830.5],[327.5,-843.2],
  [330.1,-836.6],[330.1,-831.8],[332.6,-841.3],[334.5,-835.3],
  [335.9,-830.1],[336.6,-844.8],[338.6,-837.3],[341.5,-832.4]];
 const crowns=[],buds=[],r=randomSeed(143385);
 // The open tapered twig already used by groves needs only ten triangles.
 const axis=V3();
 function branch(a,b,radius,wood){
  axis.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
  const length=axis.length();
  tmpQ.setFromUnitVectors(Yaxis,axis.multiplyScalar(1/length));
  instance('c:4:8:20:limb',(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,
   radius,length,radius,wood,0,'bark',radius<.018?2:1,tmpQ);
 }
 function plant(x,z,species){
  const tree=species==='plum',lilac=species==='lilac',y=B.g(x,z);
  const h=(tree?3.91:lilac?1.94:1.42)*(.796+.356*r());
  const wood=tree?'#675046':'#776447',arms=tree?4:3,phase=r()*TAU;
  const tint=tree?['#4f293a','#5d3043','#70364b']:lilac?
   ['#355638','#497044','#53733b']:['#586b30','#637f42','#739244'];
  const root=[x,y-.075,z],fork=tree?[x+.119*sin(phase),y+h*.371,z+.173*cos(phase)]:root;
  if(tree){
   branch(root,fork,.081,wood);
   crowns.push([fork[0],y+h*.734,fork[2],.32*h,.281*h,.29*h,tint[0]]);
  }else{
   // Keep patches of exposed soil under the young canes.
   B.ground(Array.from({length:7},(_,i)=>{
    const a=phase+TAU*i/7,w=h*(.246+.108*sin(2.41*a));
    return [x+w*sin(a),z+w*cos(a)];
   }),'dirt');
  }
  for(let i=0;i<arms;i++){
   const a=phase+TAU*i/arms+.531*r(),u=sin(a),v=cos(a);
   const radius=(tree?.231:lilac?.241:.295)*h*(.55+.688*r());
   const rise=(tree?.602:lilac?.557:.477)*h*(.767+.413*r());
   const cx=x+u*radius,cz=z+v*radius,w=h*(tree?.25:lilac?.269:.293);
   const tip=[cx,y+rise,cz];
   branch(fork,tip,tree?.042:.019,wood);
   crowns.push([cx,y+rise,cz,w,h*(tree?.227:.383),w*.89,tint[i%3]]);
   for(const side of [-1,1]){
    const span=.23+r()*.51,dx=.37*u+span*v*side,dz=.37*v-span*u*side;
    const end=[cx+w*dx,y+rise+h*(.193+.235*r()),cz+w*dz];
    const start=tip.map((p,j)=>mix(fork[j],p,side<0?.741:1));
    branch(start,end,tree?.018:.011,wood);
    if(!tree)buds.push([...end,lilac?.115:.159,lilac?.153:.081,lilac?.119:.143,
     lilac?(i%2?'#bb96c5':'#c5afd7'):(side<0?'#edb019':'#f7cd41')]);
   }
  }
 }
 for(const [x,z] of plum)plant(x,z,'plum');
 // Two staggered ranks of 15 forsythias, with 15 lilacs beyond.
 for(let i=0;i<15;i++){
  const x=289.6+2.086*i,z=-827.8-.29*i;
  plant(x+.39*sin(4.05*i),z+.77*sin(1.77*i),'forsythia');
  plant(x-1.32+.36*cos(2.2*i),z-4.42+.91*sin(2.17*i),'forsythia');
  plant(x+.47+.48*sin(3.7*i),z-8.57+.84*sin(2.69*i),'lilac');
 }
 // Match the surrounding clipped shrubs, with one crown draw and an
 // extra spring-only flower draw. Leave bare, forked stems in winter.
 northSeasonal(B,crowns,'研教北坡 · 紫叶李与花灌木',303,-835,39,11);
 northSeasonal(B,buds,'研教北坡 · 连翘与丁香',304,-834,17,8,true);
}
// Reuse the broadleaf atlas on small groups. A pair of crossed sprays
// meets the upright stem, then a few shorter sprays turn out at the tips.
// Card order lets the far pass drop those without allocating another mesh.
function northYoungLeaves(points,x,z){
 const n=points.length,patch={local:true,cx:x,cz:z,p:new Int16Array(n*60)};
 const uv=new Uint8Array(n*40),tone=new Uint8Array(n*80);
 for(let j=0;j<5;j++)for(let i=0;i<n;i++){
  const [cx,cy,cz,w,h,d,c]=points[i],tint=rgb(c),phase=2.399963*i;
  const a=phase+[0,1.54,.46,2.55,4.65][j]+.23*sin(i*1.73+j);
  const tilt=j<2?.319*sin(i+a):1.024+.15*cos(1.39*i+j);
  const r=sin(tilt),up=cos(tilt),u=sin(a),v=cos(a);
  const span=j<2?1.234:1.048,length=j<2?1.093:.843;
  const azimuth=8*((round(24*a/TAU)%24+24)%24);
  for(let m=0;m<4;m++){
   const k=(j*n+i)*4+m,side=m===1||m===2?1:-1,top=m>1?1:-1;
   const q=side*span,l=(top===1?1:j<2?-1:-.411)*length;
   const curl=.121*side*top*sin(a*1.4+cy),drift=r*l+up*curl;
   grovePoint(patch,k*3,cx+w*(v*q+u*drift),cy+h*(up*l-r*curl),cz+d*(v*drift-u*q));
   uv[k*2]=+(side*(i%2?1:-1)>0);uv[k*2+1]=64+2+(top>0);
   const gain=1.061+.135*top+.105*sin(i+j*1.45);
   for(let b=0;b<3;b++)tone[k*4+b]=min(255,round(tint[b]*gain));
   // Share one bud phase across all four vertices. All five sprays
   // disappear in winter, so each carries the dormant flag in UV.y.
   tone[k*4+2]=(tone[k*4+2]&248)|(i&7);
   tone[k*4+3]=azimuth;
  }
 }
 const g=new T.BufferGeometry();
 g.setIndex(groveIndex(n*5));
 g.setAttribute('position',new T.BufferAttribute(patch.p,3));
 g.setAttribute('uv',new T.BufferAttribute(uv,2));
 g.setAttribute('shade',new T.BufferAttribute(tone,4,true));
 // The full grove material is built after the street scene.
 const group=new T.Mesh(g,solidMat);
 if(patch.local){
  group.position.set(x,groveHeight,z);group.scale.setScalar(1/groveUnits);
  group.userData.localPatch=true;
 }
 group.layers.enable(3);
 return group;
}
function northSeasonal(B,points,name,x,z,rx,rz,bloom=false){
 let group,levels;
 if(!bloom)group=northYoungLeaves(points,x,z);
 else{
  const colors=new T.InstancedBufferAttribute(new Uint8Array(points.length*4),4,true);
  levels=[2,3].map(lod=>{
   const g=courtPlantTemplate('bloom',lod);
   g.setAttribute('finish',colors);
   return g;
  });
  group=new T.InstancedMesh(levels[0],typeof plantMaterial==='undefined'?solidMat:plantMaterial,points.length);
  const m=mat4(),angle=new T.Euler();
  points.forEach(([x,y,z,w,h,d,c],i)=>{
   angle.set(1.116*sin(1.45*i),i*2.39996,1.116*cos(3.02*i),'YXZ');
   m.makeRotationFromEuler(angle).scale(V3(w,h,d)).setPosition(x,y,z);
   group.setMatrixAt(i,m);
   colors.array.set([...rgb(c),MM.petal],i*4);
  });
  group.layers.enable(2);
 }
 group.name=name;
 group.visible=false;
 B.add(group);
 const y=B.g(x,z)+1.45,n=points.length;
 B.tick((_,dt,c)=>{
  const d=hypot(max(0,abs(c.x-x)-rx),max(0,abs(c.z-z)-rz),(c.h??y)-y);
  const near=visualOptions.conserve?70:quality===0?104:187;
  group.visible=!c.indoor&&c.season<(bloom?1:3)&&d<(bloom?33:near)*(visualOptions.distance||1);
  if(!group.visible)return;
  if(bloom)group.geometry=levels[+(d>14||quality===0)];
  else{
   group.material=canopyMaterial;
   group.geometry.setDrawRange(0,n*6*(d>54?2:d>24||quality===0?3:5));
  }
 });
}
// Two rows of sixteen spaces and a wider pedestrian path by the side lobby.
function cultureCourt(B){
 const f=B.frame(223.04,-398.4,PI/2+.01625);
 // DL-GX-122-01. The stone walk climbs along the south side of Xiuyuan,
 // joining the west path and the lower court. Paint the graded surface
 // directly, leaving planting beds at the existing 9.6 m tree stations.
 B.ground([[154.1,-471.1],[158.13,-474.59],[236.1,-476.25],
  [236.1,-465.22],[221.9,-465.22],[221.9,-469.94],[178.1,-469.94],
  [178.1,-465.9],[174,-465.9],[174,-469.54],[159.4,-469.54],[154.1,-466.2]],'paving');
 const row=B.frame(166.18,-473.11,.02125);
 for(let i=0;i<8;i++){
  // Two of the beds extend to the neighbouring lamp post.
  const left=i===0?-6.39:-.87,right=i===3?4.82:.87;
  row.ground(rectAt(9.6*i+(left+right)/2,-.18,right-left,2.1),'lawn');
 }
 B.ground([[221.95,-465.4],[236.1,-465.4],[236.1,-331.4],[224.08,-331.4]],'paving');
 B.clear(229,-398.4,14.4,134);
 for(let s of [-1,1]){
  // Keep a continuous access lane along the foot of the bank at x=236.
  const lot=f.frame(s*42.48,5.16);
  const step=2.58,W=16*step;
  lot.ground(rectAt(0,0,W,5.277),'squaretile');
  for(let j=0;j<=16;j++){
   const x=(j-8)*step;
   lot.ground(rectAt(x,0,.116,5.27),'white');
   if(j===16)break;
   lot.box(x+step/2,lot.g(x+step/2,-1.912)+.082,-1.912,1.63,.143,.153,'#86877e');
   if((j*7+(s<0?4:1))%13>5||j===1)continue;
   const [u,v]=lot.pt(x+step/2,0);
   (B.carPorts||=[]).push({x:u,z:v,a:lot.a+(j%3===0?PI:0),tag:'学生文化中心东侧'});
  }
  lot.ground(rectAt(0,-2.619,W,.139),'white');
  const sign=lot.frame(-s*20.39,2.95,0,lot.g(-s*20.39,2.95));
  sign.box(0,1.13,0,.076,2.22,.074,'#929991',0,'metal');
  sign.sign(0,2.137,.04,.69,.72,'P','#faf1df','#1e5585');
  sign.sign(0,1.593,.04,1.786,.32,'规范停车','#faf1df','#1e5585');
  for(let j=0;j<5;j++){
   const x=s*(5.42+3.53*j);
   f.oval(x,f.g(x,5.73)+.336,5.73,.357,.377,.351,'#a7a69b','stone',12);
  }
  f.hedge(s*15.56,1.83,7.59,.862,2.193);
 }
 // The plaza is below the kerb. Fit the short pedestrian flight to the
 // ground at both ends. Keep the two vehicle accesses clear of the bank.
 const z=-398.4,low=B.g(236,z),high=B.g(240,z);
 const count=Math.ceil((high-low)/.155);
 for(let i=0;i<count;i++){
  const x=236+4*(i+.5)/count,y=mix(low,high,(i+1)/count)+.016;
  B.box(x,y-.15,z,4/count+.003,.30,7.18,'#b8b3a9',0,'granite');
  B.step(x,z,4/count+.003,7.18,y);
 }
 // Wayfinding cubes by the road. The name wall is on the Mingde side.
 for(let [x,z,angle] of [[240.84,-403.61,.016],[240.75,-436.08,.13],[243.4,-349.14,-.074]]){
  if(!northClear(x,z,.84))continue;
  const a=B.frame(x,z,angle,B.g(x,z));
  a.box(0,.584,0,1.124,1.165,1.121,'#479d7b',0,'flat');
  for(let i=0;i<4;i++){
   const b=a.frame(0,0,PI*i/2);
   b.box(0,.58,.562,1.117,1.157,.021,['#499b7b','#535889','#9e4442','#327fbe'][i],0,'flat');
   b.sign(0,.725,.582,1.013,.432,['大工','连理','青春','求实'][i],'#f9f5e7',null,0,'brush');
   b.sign(0,.274,.581,.976,.182,'大连理工大学','#f1e8d4');
  }
 }
}

// Offsets are positive on the local +X side, tangents point down +Z.
// Distances are measured on the source polyline, not on a grid of XZ guesses.
function northLine(B,points){
 const spans=[];let length=0;
 for(let i=1;i<points.length;i++){
  const [x,z]=points[i-1],dx=points[i][0]-x,dz=points[i][1]-z,d=hypot(dx,dz);
  if(d<.01)continue;
  spans.push({n:length,e:length+d,x,z,dx:dx/d,dz:dz/d,a:atan2(dx,dz)});
  length+=d;
 }
 const span=t=>spans.find(u=>u.e>=t)||spans[spans.length-1];
 function pt(t,v=0){
  const {x,z,dx,dz,n}=span(t);
  return [x+(t-n)*dx+v*dz,z+(t-n)*dz-v*dx];
 }
 const at=(t,v=0,yaw=0)=>{
  const [x,z]=pt(t,v);
  return B.frame(x,z,span(t).a+yaw,B.g(x,z));
 };
 const trace=(t,u,x)=>{
  const path=[pt(t,x)];
  for(const a of spans)if(a.e>t&&a.e<u)path.push(pt(a.e,x));
  path.push(pt(u,x));return path;
 };
 function ribbon(t,u,x,w,type,tyres=false){
  B.ground([...trace(t,u,x-w/2),...trace(t,u,x+w/2).reverse()],type);
  // An asphalt ribbon can cover the old road completely. Repaint wear
  // along its own centreline before stamping the lane markings.
  if(tyres)groundPaint[groundPaint.length-1].lane={p:B.coords(trace(t,u,x)),w}
 }
 function bar(t,u,x,w,h,y,color,material='stone'){
  const p=pt(t,x),q=pt(u,x);
  B.beam([p[0],terrain(...p)+y,p[1]],[q[0],terrain(...q)+y,q[1]],w,h,color,material);
 }
 const tForZ=z=>{
  const a=spans.find(v=>(v.z-z)*(v.z+v.dz*(v.e-v.n)-z)<=0);
  return a?a.n+(z-a.z)/a.dz:0;
 };
 return {pt,at,ribbon,bar,trace,length,tForZ};
}
function northRoadDecorated(id){
 return [33126631,33126274,33126632,31305886,759760164,759760165,-43,-44,-45].includes(id);
}
function northJunction(p,skip,r=1,includeWalk=false){
 return roadHash.at(...p).some(({rd,a,b})=>!skip.includes(rd.id)&&(includeWalk||rd.w>=4.5)&&segD2(...p,a,b)<(rd.w*.5+r)**2);
}
function northClear(x,z,r=.43){
 return passable(x,z,r)&&!overlaps(objects,x,z,r+.33)&&!overlaps(walkable,x,z,r+.12)&&
  !planting.at(x,z).some(tree=>dist2(x,z,tree.x,tree.z)<(r+tree.h*.215)**2);
}
function northCrosswalk(road,t,half=4.6,width=3.45,stopSide=-1){
 const f=road.at(t),n=max(3,round(half*2/.976));
 for(let i=0;i<n;i++){
  const x=2*half*((i+.5)/n-.5);
  f.ground(rectAt(x,0,.469,width),'white');
 }
 const reach=stopSide===1?.5:.52,length=stopSide===1?1:.91;
 for(let s of [-1,1])f.ground(rectAt(stopSide*s*half*reach,s*(width/2+1.68),half*length,.19),'white');
}
function northGardenLight(f,h){
 (B.streetPosts||=[]).push([f.x,f.z,.15]);
 f.cyl(0,h*.5-.07,0,.054,.069,h+.14,'#939b97',8,'metal');
 f.cyl(0,.13,0,.106,.15,.327,'#424e50',8,'metal');
 f.cyl(0,h-.154,0,.089,.084,.159,'#475055',8,'metal');
 f.cyl(0,h,0,.332,.083,.228,'#bec2bd',10,'metal');
 f.cyl(0,h+.124,0,.352,.352,.052,'#faf1d3',10,'lit');
 f.cyl(0,h+.18,0,.259,.381,.062,'#566265',10,'metal');
 f.light(0,h,0,1.27);
}
function northNoStop(a){
 a.oval(0,0,0,.347,.347,.047,'#be4433','flat',18);
 a.oval(0,0,.03,.29,.29,.034,'#285180','flat',18);
 for(const d of [-1,1])a.beam([-.21,d*.21,.067],[.21,-d*.21,.067],.054,.042,'#bd3d32');
}
function northTallLamp(a,blue=false,single=false){
 // One base, including on twin lamps. Each glow follows its own head.
 (B.streetPosts||=[]).push([a.x,a.z,.242]);
 if(single){
  a.streetLight('arch',PI/2);
  return
 }
 a.streetLight(blue?'northBlue':'north');
 if(blue){
  a.box(.413,3.46,0,.705,1.42,.046,'#983534',0,'flat');
  a.sign(.413,3.51,.032,.509,1.191,'大工','#f7e7c5',null,0,'kai');
  a.sign(.413,3.51,-.032,.509,1.191,'连理','#f7e7c5',null,PI,'kai');
 }
}
function northGuide(f,name,dir,alt,back=null){
 // The campus bus and Dongshan boards also face walkers arriving from
 // the gate. Raise both sets of panels to clear the heads of cyclists.
 const rise=back?.586:0;
 f.box(0,1.423+rise/2,-.145,.107,2.882+rise,.107,'#708186',0,'metal');
 f.box(0,.024,-.145,.24,.078,.238,'#78878c',0,'metal');
 function panel(g,y,label,color,size){
  const w=2.62,h=size+.146;
  g.box(0,y,0,w,h,.114,'#849396',0,'metal');
  g.box(0,y,.057,w-.041,h-.035,.016,color,0,'metal');
  g.box(0,y,-.081,w-.183,.072,.057,'#b2bdbf',0,'metal');
  if(!back||label===name){
   g.sign(0,y,.072,2.38,size,label,'#faf7e6');
   return;
  }
  if(!label.endsWith('↓')){
   campusGuideLabel(g,y,.073,2.48,label.slice(0,-1).trim(),label.at(-1),false,'#faf7e6','#f6f1d8');
   return;
  }
  // A student facing south has already passed the North Gate. Draw the
  // return arrow explicitly so it cannot be read as stairs going down.
  g.sign(-.47,y,.072,1.237,size,label.slice(0,-1).trim(),'#faf7e6');
  const arc=(i,r)=>[.765+r*cos(PI*i/10),y+.038+r*sin(PI*i/10),.073];
  for(let i=0;i<10;i++)
   g.face([arc(i,.128),arc(i+1,.128),arc(i+1,.085),arc(i,.085)],'#faf7e6','white');
  g.face([arc(0,.128),arc(0,.085),[.85,y-.139,.073],[.893,y-.139,.073]],'#faf7e6','white');
  g.face([arc(10,.085),arc(10,.128),[.637,y-.058,.073],[.68,y-.058,.073]],'#faf7e6','white');
  g.face([[.577,y-.05,.073],[.658,y-.154,.073],[.739,y-.05,.073]],'#faf7e6','white');
 }
 for(const [level,label,other,color,size] of [[2.67,name,name,'#205475',.384],
  [2.18,dir,back?.[0],'#526959',.27],[1.744,alt,back?.[1],'#526959',.269]]){
  const y=level+rise;
  panel(f,y,label,color,size);
  f.box(0,y,-.156,.207,.119,.112,'#a2b0b2',0,'metal');
  if(back)panel(f.frame(0,-.29,PI),y,other,color,size);
  else for(const s of [-1,1])f.box(s*.076,y,-.218,.026,.026,.022,'#53626a',0,'metal');
 }
 f.block(0,-.145,.147,.148);
}
// The edges of the Beichen and Mingde asphalt are built of individual
// granite blocks. The terminal stones fall to grade at the crossing.
function northKerb(B,r,t,u,x,w,dropA=false,dropB=false){
 const stone=['#bdbab0','#c4c0b4','#bbb9b1','#c1bfb5','#c6c2b9','#bfbdb5'];
 const n=max(1,round(u-t)),rise=.124;
 for(let i=0;i<n;i++){
  const l=mix(t,u,i/n)+.006,h=mix(t,u,(i+1)/n)-.006;
  if(h-l<.03)continue;
  const foot=(v,low)=>{
   const p=r.pt(v,x);
   return [p[0],B.g(...p)+(low?.026:rise)-.086,p[1]]
  };
  const c=stone[floor((.5+.49*sin(89.423*l+x*8.15))*stone.length)];
  B.beam(foot(l,dropA&&!i),foot(h,dropB&&i===n-1),w,.172,c,'stone')
 }
}
// Road ironwork is flush, follows the grade and is never a collision
// surface. The dark apertures and inset treads disappear as a group.
function northGrate(a){
 const was=forcedLOD;
 try{
  forcedLOD=2;
  function plate(x,z,w,d,y,c){
   const point=(i,j)=>[i,a.g(i,j)+y,j];
   a.drape([point(x-w,z-d),point(x-w,z+d),point(x+w,z+d),point(x+w,z-d)],c,'flat')
  }
  plate(0,0,.239,.405,.009,'#444449');
  plate(0,0,.218,.387,.013,'#777774');
  plate(0,0,.203,.37,.017,'#32373b');
  plate(0,0,.189,.347,.021,'#6e6d68');
  // Double comb, unbroken central rib and a pair of locking pins.
  for(let s of [-1,1]){
   for(let j=-5;j<=5;j++){
    const z=j*.061;
    plate(s*.094,z,.073,.021,.025,'#21252a');
    plate(s*.094,z-.022,.074,.004,.029,'#94928b')
   }
   plate(0,s*.321,.011,.01,.026,'#343333')
  }
 }finally{forcedLOD=was}
}
function northCover(a){
 const was=forcedLOD;
 try{
  forcedLOD=2;
  function disc(radius,h,color){
   const p=[];
   for(let j=0;j<28;j++){
    const x=sin(j*TAU/28)*radius,z=cos(j*TAU/28)*radius;
    p.push([x,a.g(x,z)+h,z])
   }
   a.face(p,color,'flat')
  }
  disc(.441,.009,'#565656');
  disc(.403,.012,'#8b8981');
  disc(.386,.015,'#323439');
  disc(.359,.018,'#787673');
  disc(.344,.021,'#303336');
  disc(.324,.024,'#5c5f5e');
  for(const [r,n] of [[.11,10],[.19,17],[.269,22]]){
   for(let j=0;j<n;j++){
    const angle=(j+.5)*TAU/n,x=r*sin(angle),z=r*cos(angle);
    const p=(u,v)=>{
     const X=x+u*cos(angle)+v*sin(angle),Z=z-u*sin(angle)+v*cos(angle);
     return [X,a.g(X,Z)+.03,Z]
    };
    a.face([p(0,.032),p(.021,0),p(0,-.032),p(-.021,0)],'#868681','flat')
   }
  }
  for(const s of [-1,1]){
   const z=s*.146,y=a.g(0,z)+.035;
   a.face([[-.025,y,z-.013],[-.025,y,z+.013],[.025,y,z+.013],[.025,y,z-.013]],'#1b2021','flat')
  }
 }finally{forcedLOD=was}
}
function northTreeWell(a,h,kind,hedge=false){
 a.tree(0,0,h,kind);
 northWellRim(a,hedge);
 if(hedge)a.hedge(0,0,1.07,.373,1.177);
}
function northWellRim(a,hedge=false){
 a.ground(rectAt(0,0,1.19,1.27),hedge?'lawn':'gravel');
 const saved=forcedLOD;
 forcedLOD=1;
 for(let s of [-1,1]){
  a.beam([s*.595,a.g(s*.595,-.655)+.018,-.655],[s*.595,a.g(s*.595,.655)+.018,.655],.113,.076,'#a9a79d','stone');
  const z=s*.617,l=a.g(-.64,z),r=a.g(.64,z);
  if(abs(r-l)>.04)a.beam([-.64,l+.019,z],[.64,r+.019,z],.09,.074,'#a9a79d','stone');
  else a.box(0,a.g(0,z)+.019,z,1.28,.074,.09,'#a9a79d');
 }
 forcedLOD=saved;
}
// 校基建处 1018/2647 总图、1018/3095 竣工北立面和校新闻网
// 1022/143385 博留北侧。以八舍斜向北墙中点为原点，沿街向东。
// The narrow brick walk follows the outer curb around the north-east bend.
function boliuBend(B){
 const f=B.frame(374.184,-829.358,.192077);
 const stone='#d1b48a',cap='#9d9687',curb='#c6c2b9';
 const path=(p,w,c)=>f.path(p,w,c);
 const road=[[-25.13,-4.14],[20.32,-4.14]],outer=[],kerb=[],paint=[];
 const turn=(a,r)=>[20.32+r*sin(a),4.24-r*cos(a)];
 for(let i=0;i<=12;i++){
  const a=1.39*i/12;
  if(i)road.push(turn(a,8.38));
  kerb.push(turn(a,11.236));outer.push(turn(a,13.264));
  paint.push(turn(a,10.864));
 }
 for(const side of [kerb,outer,paint]){
  const [x,z]=side[side.length-1];
  side.push([x+.804,z+4.391],[x+1.62,z+8.86]);
 }
 road.push([34.51,35.75],[34.84,39.38],[34.47,44.02],[31.95,50.59]);
 // The ring rejoins the original 544369577, clear of its tree row.
 path([[-29.58,10.24],[-29.13,3.38],[-28.55,.12],[-27.16,-2.45],road[0]],5.62,'asphalt');
 path(road,5.62,'asphalt');
 path(paint,.136,'yellow');
 path([[18.27,-6.624],paint[0]],.136,'yellow');
 // Keep the lane against the wall and a tiled strip at the door.
 f.ground([[-23.87,.07],[23.75,.07],[24.12,-1.72],[-23.76,-1.72]],'squaretile');
 B.ground([[397.19,-834.36],[398.55,-835.42],[411.93,-800.38],[410.04,-797.83]],'paving');
 f.ground([[-22.15,-6.98],[17.31,-6.98],[18.45,-8.44],[17.94,-11.46],[-22.18,-11.46]],'track');
 for(const v of [7.47,10.45])path([[-18.37,-v],[14.82,-v]],.091,'white');
 for(const x of [-18.37,14.82])path([[x,-7.47],[x,-10.45]],.089,'white');
 const flare=[[17.31,-6.98],...kerb,...outer.slice().reverse(),[17.94,-11.46],[18.45,-8.44]];
 f.ground(flare,'brick');
 const at=(p,h=0)=>[p[0],f.g(...p)+h,p[1]];
 const line=(p,q,w,h,y,c)=>f.beam(at(p,y),at(q,y),w,h,c,'stone');
 const edge=[[-22.22,-6.98],...kerb];
 for(let i=1;i<edge.length;i++)line(edge[i-1],edge[i],.174,.236,.019,curb);
 // The image shows a low bed before the wall, one slatted seat and
 // four groups of raised, light-coloured characters above the coping.
 const wall=(p,q,h)=>{
  const x=(p[0]+q[0])*.5,z=(p[1]+q[1])*.5,dx=q[0]-p[0],dz=q[1]-p[1];
  const d=hypot(dx,dz),a=f.frame(x,z,-atan2(dz,dx),f.g(x,z));
  a.box(0,h*.5-.097,0,d+.052,h+.194,.44,stone,0,'brick');
  a.box(0,h+.049,0,d+.089,.099,.556,cap);
  a.block(0,0,d+.018,.44);
  return a;
 };
 const m=-2.02,shoots=[];
 for(let i=0;i<9;i++){
  const x=m+(i-4)*3.96,a=wall([x-1.98,-12.36],[x+1.98,-12.36],1.467);
  a.box(0,.137,.798,3.973,.562,1.173,curb);
  a.block(0,.799,3.97,1.168);
  if(i===4){
   for(let j=0;j<12;j++)a.box(0,.456,.24+j*.095,3.86,.088,.078,j%3?'#9d663d':'#b17b50',0,'wood');
   for(let j=0;j<38;j++)a.box((j-18.5)*.102,.272,1.398,.089,.434,.08,'#9b5c36',0,'wood');
  }else{
   a.box(0,.48,.776,3.97,.277,1.083,'#748136',0,'evergreen');
   for(let j=0;j<5;j++){
    const x=(j-2)*.783;
    courtClump(a,x,.566,.776,.518,.157,.574,j%2?'#879537':'#899d48','evergreen','juniper');
    shoots.push([...a.wp([x,.595,1.064]),.578,.154,.262,j%2?'#9aa936':'#95ae40']);
   }
  }
 }
 const mottos=['海纳百川','自强不息','厚德笃学','知行合一'];
 for(let i=0;i<mottos.length;i++){
  const x=m+(i-1.5)*5.78,y=f.g(x,-12.36);
  for(const j of [-1.5,-.5,.5,1.5])f.box(x+j*1.35,y+1.668,-12.254,.062,.532,.098,'#6b645a',0,'metal');
  f.sign(x,y+2.177,-12.184,5.282,1.483,mottos[i],'#efe8d6',null,0,'sans');
 }
 // The three short dark lights are set inside the bed behind the seat.
 for(let j=-1;j<=1;j++){
  const x=m+5.78*j,z=-11.979,y=f.g(x,z),h=2.961;
  const a=f.frame(x,z,0,y);
  a.cyl(0,h*.5,0,.043,.062,h,'#383a36',7,'metal');
  a.cyl(0,h+.119,0,.153,.074,.243,'#e6d9b6',8,'lit');
  a.cyl(0,h+.265,0,.109,.234,.05,'#43433f',8,'metal');
  a.light(0,h+.154,.155,1.08);
 }
 // A planted screen runs behind the lettering. Keep the same canopy
 // and seasonal colour elsewhere by using the existing clipped shapes.
 f.clear(m,-13.28,36.38,5.57);
 for(let i=0;i<29;i++){
  const x=m+(i-14)*1.192,z=-13.54+.272*sin(i*3.59),y=f.g(x,z),h=1.87+.42*sin(i*2.417);
  f.box(x,y+.593,z,1.205,1.413,1.143,'#364f2b',0,'evergreen');
  courtClump(f,x,y+.652*h,z,.854,.718*h,.675,i%3?'#354b2b':'#425931','evergreen','cypress');
 }
 for(const [x,z,h] of [[-17.91,-15.24,7.16],[-12.97,-16.8,6.73],[-9.81,-15.96,5.87],
    [-5.06,-15.56,4.87],[-.03,-15.32,6.65],[6.583,-15.85,6.47],[12.54,-15.15,6.14],[16.28,-15.68,5.76]]){
  f.tree(x,z,h,'pine');
  const y=f.g(x,z);
  for(const s of [-1,1])f.rod([x,y+h*.448,z],[x+s*1.68,y+.02,z+1.38],.046,'#806c4b',6,'wood');
 }
 for(const [x,z,h] of [[23.6,-11.4,5.39],[29.78,-8.96,8.94],[34.898,-3.83,10.36]]){
  f.tree(x,z,h,'decid');
 }
 // Stepped warm stone wall above the turning walk.
 const ledge=[[15.8,-12.36],[17.79,-11.61],...outer];
 for(let i=1;i<ledge.length;i++){
  const h=i<6?1.305:i<10?.927:.578,a=wall(ledge[i-1],ledge[i],h);
  const d=hypot(ledge[i][0]-ledge[i-1][0],ledge[i][1]-ledge[i-1][1]);
  a.box(0,h*.484-.137,-.91,d+.36,h+.274,1.571,'#63553d');
  courtClump(a,.05,h+.366,-.91,min(1.483,d*.682),.532,.714,i%2?'#435b35':'#53723e','evergreen','juniper');
  const n=max(2,round(d/.618));
  for(let j=0;j<n;j++){
   const x=((j+.5)/n-.5)*d,z=-.617+.091*sin(i+j*2.4),r=i*2.74+j*3.97;
   const tip=[x,h+.668+.224*sin(r),z];
   a.beam([x+.158*cos(r),h-.18,-.972],tip,.026,.026,'#7b6a4b','bark');
   shoots.push([...a.wp(tip),.654,.542+.168*cos(r),.562,j%2?'#5c7838':'#526b35']);
  }
 }
 northSeasonal(B,shoots,'博留北侧 · 墙边新梢',382,-838,34,14);
 // Retain the access lane to the south of the block. The 2024 drill
 // photo shows a square tile court marked with an amber hatch.
 const plaza=[[349,-820.18],[386.36,-817.82],[393.79,-799.37],[400.16,-798.52],[402.03,-793.35],
  [398.54,-789.93],[370.86,-790.64],[368.25,-800.22],[349,-799.96]];
 B.ground(plaza,'squaretile');
 B.path([[374.77,-781.96],[375.02,-796.07],[375.02,-809.24]],4.92,'squaretile');
 const X=369.76,Z=-802.36,W=14.56,H=9.18;
 for(const dir of [1,-1])for(let j=1;j<=8;j++){
  const k=(W+H)*j/9,a=max(0,k-H),b=min(W,k);
  const end=u=>[X+(dir>0?u:W-u),Z+k-u];
  B.path([end(a),end(b)],.104,'yellow');
 }
 B.path([[X,Z],[X+W,Z],[X+W,Z+H],[X,Z+H],[X,Z]],.124,'yellow');
}

// The 2023 dormitory is absent from the original street map. Eight
// matched corners on the general plan place it north of No. 1, between
// the lecture block and the bend. Keep the completed 23-storey, 80 m
// silhouette in the university's acceptance report, not the tender label.
// jjc.dlut.edu.cn/info/1018/{2647,3095}.htm, news.dlut.edu.cn/info/1022/91954.htm
function boliuIndex(){
 if(world.buildings.some(b=>b.id===-2647008))return;
 world.buildings.push({id:-2647008,k:'dormitory',n:'博留8舍',l:23,c:1,custom:1,
  p:[[350.875,-824.825],[397.493,-833.891],[411.003,-799.359],[400.286,-795.191],
     [399.018,-798.646],[390.921,-795.488],[383.986,-812.751],[351.122,-812.112]]});
}
function boliuEight(B){
 const info=world.buildings.find(b=>b.id===-2647008),p=info.p;
 const grade=B.g(373.94,-811.06),low=min(...p.map(v=>B.g(...v)))-grade-.41;
 const plinth=14.48,belt=plinth+16*3.25,parapet=belt+3*3.45;
 const salmon='#a86358',rust='#bf7569',cream='#e0d9cc',top='#ddd7ca',slate='#74767b';
 B.barrier(p);
 for(const idx of T.ShapeUtils.triangulateShape(p.map(t=>new T.Vector2(...t)),[])){
  const tri=idx.map(i=>[p[i][0],grade+80,p[i][1]]);
  if((tri[1][0]-tri[0][0])*(tri[2][2]-tri[0][2])>(tri[2][0]-tri[0][0])*(tri[1][2]-tri[0][2]))tri.reverse();
  B.face(tri,'#888986','roof');
 }
 // In plan order from the north-west corner, with +z always outward.
 for(let i=0;i<p.length;i++){
  const [x,z]=p[i],[u,v]=p[(i+1)%p.length],w=hypot(x-u,z-v),W=w*.5;
  const f=B.frame((x+u)*.5,(z+v)*.5,-atan2(z-v,x-u),grade);
  const panel=(l,r,b,t,c,d=0,m='stone')=>f.face([[l,b,d],[r,b,d],[r,t,d],[l,t,d]],c,m);
  const windows=(l,r,b,t,n,h,c,d=0)=>f.facade([l,b,d],[r,b,d],t-b,n,h,c);
  const door=(sx,span,main=false)=>{
   const y=f.g(sx,.27),a=f.frame(sx,0,0,y);
   a.box(0,1.414,.118,span+.34,2.875,.29,'#75493e');
   for(let j=0;j<4;j++)a.box((j-1.5)*span*.25,1.253,.283,span*.25-.072,2.431,.06,'#405663',0,'glass');
   a.box(0,2.663,.284,span,.296,.061,'#607881',0,'glass');
   for(const s of [-1,1])a.box(s*.102,1.134,.363,.044,.755,.053,'#d5cebc',0,'metal');
   a.box(0,2.986,.911,span+1.234,.249,2.067,'#b2816d');
   a.box(0,3.114,.98,span+1.311,.055,2.105,'#d7bfaa');
   if(main){info.door=a.pt(0,2.36);info.face=a.a}
  };
  panel(-W,W,low,.062,'#866d61');
  panel(-W,W,parapet,80,top);
  f.box(0,79.919,0,w+.132,.162,.237,'#ddd8ce');
  // Pale end walls have a solid coral field between full-height piers.
  if(i===7||i===2){
   panel(-W,W,0,plinth,salmon);
   panel(-W,W,plinth,parapet,cream);
   const r=W*.685;
   for(let j=0;j<16;j++){
    const y=plinth+j*3.25;
    panel(-r,r,y+.57,y+2.47,'#bb796c',.057);
   }
   panel(-r,r,belt+.391,parapet-.122,'#bd7a6e',.057);
   continue;
  }
  if(i===3){panel(-W,W,0,plinth,salmon);panel(-W,W,plinth,parapet,cream);continue}
  // The north stair band and five repeated, recessed groups are visible
  // from Software Park Road. The top three levels share taller grey reveals.
  const left=i===0?-W+8.17:-W;
  const bays=i===0?5:max(2,round(w/3.78)),stride=(W-left)/bays;
  if(i===0){
   panel(-W,left,plinth,parapet,'#cec6ba');
   for(let j=0;j<18;j++){
    const y=plinth+j*3.25;
    panel(-W+1.7,left-.639,y+.55,y+2.851,salmon,.054);
   }
   f.box(left+.345,(80+plinth)*.5,.136,.693,80-plinth,.36,cream);
  }
  windows(left,W,plinth,belt,bays,16,cream);
  panel(left,W,belt,parapet,cream);
  for(let j=0;j<bays;j++){
   const mid=left+stride*(j+.5),r=stride*.327;
   windows(mid-r,mid+r,belt,parapet,1,3,slate,.058);
   if(i===0)f.box(mid,(plinth+belt)*.5,.077,.486,belt-plinth,.25,'#d4cec0');
  }
  // The fire drill in the south court shows square, dark-framed podium
  // windows and horizontal grilles between each pair of storeys.
  const slots=max(2,round((W-left)/4.13)),step=(W-left)/slots;
  if(i!==0)windows(left,W,.02,plinth,slots,4,rust);
  else{
   // The north elevation is asymmetric. Two close-set windows follow
   // the stair tower. The last two towards the west end are wider.
   panel(-W,left,.02,plinth,salmon);
   const openings=[[-14.13,2.76],[-9.14,2.39],[-6.69,2.39],[1.11,3.17],
    [6.67,3.47],[12.68,4.78],[19.18,4.97]];
   let prev=left;
   for(const [x,w] of openings){
    const a=x-w/2,b=x+w/2;
    panel(prev,a,.02,plinth,rust);
    windows(a,b,.02,plinth,1,4,rust);
    prev=b;
   }
   panel(prev,W,.02,plinth,rust);
   const gap=(W-left)/5;
   for(let j=0;j<5;j++)panel(left+gap*j+.782,left+gap*(j+1)-.784,plinth+.114,plinth+.693,'#535d60',.081,'glass');
   f.box(left+gap*2.41,parapet+.886,.044,1.27,1.21,.117,'#445a64',0,'glass');
   // The western half of the service lane has a low wall and railing
   // in the night photo in the same completion report.
   const z=1.018,u=8.493,v=W-.421,step=(v-u)/10;
   const at=(x,h)=>[x,f.g(x,z)+h,z];
   f.beam(at(u,.089),at(v,.089),.187,.334,'#bba595','stone');
   f.block((u+v)/2,z,v-u,.187);
   for(const y of [.394,1.043,1.235])f.beam(at(u,y),at(v,y),.043,.052,'#aaafab','metal');
   for(let j=0;j<=10;j++){
    const x=u+step*j;
    f.box(x,f.g(x,z)+.729,z,.066,1.024,.066,'#9ca39e',0,'metal');
    if(j<10)for(let k=1;k<8;k++){
     const mid=x+k*step/8;
     f.beam(at(mid,.384),at(mid,1.053),.025,.025,'#c2bfba','metal');
    }
   }
  }
  for(let j=1;j<=4;j++){
   const y=plinth*j/4;
   f.box(0,y-.04,.098,w+.073,.215,.296,j===4?'#c8b3a1':'#ca8375');
  }
  if(i===5||i===6)for(let j=0;j<slots;j++)for(let k=1;k<4;k++){
   const mid=left+step*(j+.5),r=step*.304,y=plinth*k/4+.535;
   panel(mid-r,mid+r,y-.387,y+.394,'#544841',.067,'metal');
   const old=forcedLOD;
   try{
    forcedLOD=2;
    for(let t=0;t<6;t++)panel(mid-r,mid+r,y-.341+t*.124,y-.277+t*.124,'#ab9f97',.09,'metal');
   }finally{forcedLOD=old}
  }
  if(i===6)door(6.53,4.928,true);
  if(i===0)door(5.61,2.847);
  if(i===4)door(0,2.943);
 }
}

// 北辰路北段 • student murals, reported on the university's feed on
// 5 December 2026. Seven original designs for the visible stretch, painted
// across the vertical folds in the metal.
function beichenArt(){
 const h=[40,72,128][textureTier],w=4*h;
 const canvas=makeCanvas(w,h*7),ctx=canvas.getContext('2d');
 const foam='#fcf0cc',gold='#fac258',navy='#143d65',coral='#ed6844';
 function path(color,d,pen=0){
  const p=new Path2D(d);
  if(pen){ctx.strokeStyle=color;ctx.lineWidth=pen;ctx.stroke(p)}
  else{ctx.fillStyle=color;ctx.fill(p)}
 }
 function rect(color,x,y,w,d){ctx.fillStyle=color;ctx.fillRect(x,y,w,d)}
 function sun(x,y,r,color=gold){
  ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fillStyle=color;ctx.fill()
 }
 function gull(x,y,size){
  ctx.save();ctx.translate(x,y);ctx.scale(size,size);
  path(foam,'M-47 -15Q-18 -21 -3 -5Q13 -28 47 -24Q21 -19 1 4Q-25 -14 -47 -15');
  ctx.restore()
 }
 function pines(x,y,size,n){
  for(let k=0;k<n;k++){
   const a=x+size*k*25,b=sin(k*3.64+x),t=size*(.79+b*.27);
   ctx.save();ctx.translate(a,y);ctx.scale(t,t);
   path(k%2?'#18586a':navy,'M0 -96L-13 -58L-7 -59L-22 -29L-12 -35L-29 0H29L13 -34L21 -29L7 -60L12 -55Z');
   ctx.restore()
  }
 }
 function waves(layer,x){
  ctx.save();ctx.translate(x,layer);
  path('#206ba4','M-40 2 Q82 -23 177 1 T363 0 T593 -10 T817 4 V160 H-40Z');
  path('#144a82','M-40 38 Q70 -3 179 26 T394 38 T540 9 T817 31 V160 H-40Z');
  for(let k=0;k<11;k++)rect(k%3?'#9cddd7':foam,43+64*k,14+sin(k*4.2)*8,k%3?34:15,2.5);
  ctx.restore()
 }
 function bike(x,y){
  ctx.save();ctx.translate(x,y);
  for(const cx of [-51,51]){sun(cx,0,34,navy);sun(cx,0,28,foam)}
  path(coral,'M-51 0L-17 -40L1 0H-51M1 0L36 -45L-17 -40M51 0L31 -62H50L57 -68M-17 -40L-22 -53',6);
  path(navy,'M-35 -54H-12M43 -63L53 -64L58 -71M-5 7L7 -7',6);
  sun(0,0,7,navy);ctx.restore()
 }
 const colours=['#2279ad','#f19258','#1e5f93','#3ba6ac','#213b70','#d76649','#22629d'];
 for(const [k,bg] of colours.entries()){
  ctx.save();ctx.translate(0,k*h);ctx.scale(h/180,h/180);
  ctx.beginPath();ctx.rect(0,0,720,180);ctx.clip();
  ctx.lineJoin='round';ctx.lineCap='round';
  rect(bg,0,0,720,180);
  if(k===0||k===6){
   sun(k?140:546,67,49,k?foam:gold);
   for(let j=0;j<5;j++)gull(26+((j*139+72)%640),48+sin(j*3.66)*18,.46+.62*(j%2));
   path('#4bb5ba','M0 92Q83 135 127 88C163 51 205 48 213 81Q178 61 167 97C143 165 411 59 515 86T720 73V180H0Z');
   path(foam,'M0 90Q80 129 122 87C151 57 213 32 220 90Q184 64 175 95Q181 57 206 72Q195 47 153 74Q83 137 0 96Z');
   waves(115,0);
   if(!k){
    ctx.fillStyle=foam;ctx.textAlign='center';ctx.font='italic 900 81px sans-serif';
    ctx.fillText('DUT',350,92);
   }else{
    path(foam,'M449 93H395L449 12ZM456 29L484 94H456Z');
    path(coral,'M384 97H498L480 111H403Z')
   }
  }else if(k===1||k===3){
   sun(k===1?477:240,70,53,foam);
   path(k===1?'#bf6548':'#318989','M0 67Q95 53 219 101T446 97T741 82V185H0Z');
   pines(4,131,1.14,7);pines(544,131,.98,10);
   waves(127,-19);
   if(k===1){
    path(navy,'M63 121H647',9);
    for(let j=1;j<20;j++){
     const t=j*.05,x=146+425*t;
     rect(foam,x,113-69*sin(PI*t),2,72*sin(PI*t))
    }
    path(coral,'M140 116Q346 -28 576 116M63 115H647',8)
   }else{
    rect('#56a790',0,116,720,64);rect(gold,0,140,720,12);bike(391,104);
    for(let j=0;j<5;j++)rect(foam,66+134*j,162,72,4)
   }
  }else if(k===2){
   sun(356,101,82,coral);gull(126,39,.83);gull(494,41,.52);gull(568,31,.74);
   for(const [x,y,s,bays] of [[149,95,422,21],[240,74,240,12],[294,53,132,7]]){
    rect('#db9766',x,y,s,84);rect(foam,x-6,y-5,s+12,8);
    for(let j=0;j<bays;j++)for(let l=0;l<3;l++)rect(navy,x+(j+.22)*s/bays,y+10+l*18,s/bays*.53,12)
   }
   rect(navy,294,100,132,55);
   for(let i=0;i<8;i++)rect(foam,294+18*i,98,6,57);
   rect(foam,280,96,159,6);rect(foam,133,152,454,7);
   pines(-8,172,.98,9);pines(530,172,1.09,8);
   rect(navy,0,162,720,18)
  }else if(k===4){
   for(let i=0;i<94;i++)sun((i*153.83)%720,12+153*(.5+.5*cos(i*13.82)),i%9?1.4:2.9,foam);
   sun(328,93,61,'#339aaf');sun(358,86,48,'#65c6bd');
   path(gold,'M278 56C86 52 67 131 308 114S627 14 365 41',5);
   path('#b6e5e6','M80 54L103 89L159 60L173 28L197 56M516 114L561 138L586 91L640 127L677 54',2);
   for(const [x,y] of [[80,54],[103,89],[159,60],[173,28],[197,56],[516,114],[561,138],[586,91],[640,127],[677,54]])sun(x,y,5,foam)
  }else{
   sun(332,55,75,gold);
   pines(0,138,1.22,8);pines(532,143,1.12,8);
   for(let i=0;i<12;i++){
    const x=164+35*i;
    rect(navy,x,43,4,102);
    sun(x+4,51+cos(i*2)*12,28,i%3?'#eb8d39':gold)
   }
   path(foam,'M0 126H720V180H0Z');
   path('#b86250','M306 126H385L512 180H183Z');
   path(gold,'M344 126H354L367 180H331Z')
  }
  // A rolled rim masks the neighbouring strip in the lower mip levels.
  rect('#245b88',0,0,720,5);rect('#244d6b',0,174,720,6);
  ctx.restore()
 }
 return canvasTex(canvas,false,4)
}
function beichenPaintedFence(p,uv,idx){
 reg('uBeichenPaint',beichenArt());
 // One opaque draw for the three runs. Vertical folds lose contrast once
 // they are narrower than a pixel. Keep the service side plain blue.
 const mat=makeShader(`varying vec3 vP;varying vec2 st;
 void main(){st=uv;vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,sharedGL+`
 varying vec3 vP;varying vec2 st;
 uniform sampler2D uBeichenPaint;
 void main(){
  vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));
  float phase=vP.z*4.85,s=1.-smoothstep(.13,.7,fwidth(phase));
  vec3 paint=texture2D(uBeichenPaint,st).rgb;
  if(uReflection>.5&&vP.y<uClip)discard;
  if(n.x>0.)paint=vec3(.18,.39,.68);
  float rib=smoothstep(.025,.085,fract(phase))*(1.-smoothstep(.116,.183,fract(phase)));
  float bevel=smoothstep(.168,.205,fract(phase))*(1.-smoothstep(.205,.26,fract(phase)));
  float lift=1.-fract((1.-st.y)*7.);
  paint*=.955+.083*no(vP.zy*67.)+s*(.112*bevel-.244*rib);
  paint*=.73+.27*smoothstep(.03,.25,lift+.06*no(vP.zy*5.));
  vec3 d=vP-cameraPosition;
  vec3 col=illuminate(paint,n,vP,directShadow(vP,n),1.);
  col+=pavementLight(vP,1.)*(paint*.65+.14);
  col+=localLight(vP,n,normalize(d),paint,length(d),.067);
  gl_FragColor=vec4(air(col,vP),1.);
 }`);
 const mesh=new T.Mesh(flatGeom(p,null,null,uv,idx),mat);
 staticItem(mesh);
 if(typeof firstFrame!=='undefined')firstFrame.anticipate(mesh)
}

// East of Dongshan 5, the later photo shows a clear sky above the red
// footway. The blue sheet fence is across Beichen, on the east side.
// Stop at the openings into the old residences. Only the part identifiable
// from the crossing is modelled (DLUT News 128464 and 143385).
function dongshanScreen(B){
 const r=northLine(B,B.data.roads.find(v=>v.id===33126631).p),old=forcedLOD;
 try{
  // A short setback on a low stone plinth is visible just past the stripes.
  const recess=r.at(r.tForZ(-499.6),-7.675);
  recess.box(0,.134,0,1.12,.417,3.022,'#938878');
  recess.box(0,.353,0,1.138,.067,3.062,'#b8af9b');
  recess.block(0,0,1.11,2.971);
  for(const [z,inner] of [[-498.1,7.16],[-501.1,7.24]]){
   const t=r.tForZ(z),[x,v]=r.pt(t,-inner),[u,w]=r.pt(t,-8.08),y=B.g(x,v),h=B.g(u,w);
   B.face([[x,y+.225,v],[u,h+.225,w],[u,h+2.03,w],[x,y+2.016,v]],'#275c8a','flat');
  }
  const p=[],uv=[],idx=[];
  for(const [south,north,side,first,parts] of [[-487.14,-498.1,7.16,0,1],[-498.1,-501.1,8.08,-1,1],
    [-501.1,-520.6,7.24,1,3],[-526.6,-551.8,7.3,4,3]]){
   const a=r.tForZ(south),b=r.tForZ(north),span=Math.ceil((b-a)/(parts*2.32)),count=span*parts;
   const mid=r.at((a+b)*.5,-side);
   mid.block(0,0,.074,b-a+.012);
   const sheet=(t,u,v,c,low,high)=>{
    const [x,z]=r.pt(t,-v),[xx,zz]=r.pt(u,-v),h=B.g(x,z),hh=B.g(xx,zz);
    B.face([[x,h+low,z],[xx,hh+low,zz],[xx,hh+high,zz],[x,h+high,z]],c,'flat');
   };
   for(let i=0;i<count;i++){
    const t=mix(a,b,i/count),u=mix(a,b,(i+1)/count);
    const h=2.012+.043*sin(3*i+south);
    forcedLOD=0;
    if(first<0){
     // The short return behind the stone base is unpainted.
     sheet(t,u,side,'#3374bc',-.083,h);
     forcedLOD=2;
     for(let j=1;j<8;j++){
      const k=mix(t,u,j/8);
      sheet(k-.016,k+.013,side-.009,'#205387',.004,h)
     }
    }else{
     const [x,z]=r.pt(t,-side),[X,Z]=r.pt(u,-side),y=B.g(x,z),Y=B.g(X,Z);
     const panel=first+floor(i/span),bot=1-(panel+.99)/7,top=1-(panel+.01)/7;
     const sx=1-(i%span)/span,ex=sx-1/span,n=p.length/3;
     p.push(X,Y-.083,Z,x,y-.083,z,x,y+h,z,X,Y+h,Z);
     uv.push(ex,bot,sx,bot,sx,top,ex,top);idx.push(n,n+1,n+2,n,n+2,n+3)
    }
    if(first>=0){
     forcedLOD=1;
     r.bar(t,u,-side,.112,.112,.017,'#8e8c86');
     r.bar(t,u,-side,.075,.032,h,'#78909d','metal')
    }
    forcedLOD=2;
    sheet(t,t+.027,side-.013,'#234c65',-.04,h+.014);
    sheet(t+.027,t+.038,side-.014,'#7b8e97',.014,h+.014)
   }
  }
  beichenPaintedFence(p,uv,idx)
 }finally{forcedLOD=old}
}

// The May 2023 campus orthophoto locates the playing surface just
// south of Dongshan 8. DLUT News 143385 identifies it as tennis. Fit
// one doubles court between the trees, leaving the dorm approach clear.
// The perimeter uses the same rail builder as the other courts.
const beichenTennisSite={x:271.02,z:-329.59,W:9.02,L:17.704,gateOffset:2.917};
function beichenTennis(B,rail,finishFence){
 const {x:cx,z:cz,W,L,gateOffset}=beichenTennisSite;
 const f=B.frame(cx,cz,0,B.g(cx,cz));
 f.clear(0,0,2*W+.615,2*L+.615);
 f.ground(rectAt(0,0,2*W+.34,2*L+.34),'court');
 // Short panels hug both slopes, including where the 4 m DEM cells turn.
 function surface(x,z,w,d,c,material,h){
  const nx=Math.ceil(w/2.43),nz=Math.ceil(d/2.43);
  const point=(i,j)=>{
   const u=x+(i/nx-.5)*w,v=z+(j/nz-.5)*d;
   return [u,f.g(u,v)+h,v]
  };
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)
   f.drape([point(i,j),point(i,j+1),point(i+1,j+1),point(i+1,j)],c,material)
 }
 surface(0,0,W*2,L*2,'#4c9792','track',.013);
 surface(0,0,10.97,23.77,'#366f9f','track',.028);
 const white='#f2efe2',green='#24534b';
 const line=(x,z,w,d)=>surface(x,z,w,d,white,'flat',.045);
 for(const s of [-1,1]){
  line(s*5.485,0,.066,23.703);
  line(s*4.115,0,.055,23.703);
  line(0,s*11.885,11.04,.078);
  line(0,s*6.41,8.173,.056);
  line(0,s*11.795,.064,.102);
  rail(f,0,s*L,W*2,0,3.456,green,3.211);
  // Offset the openings so a player can round the net from either end.
  for(const k of [-1,1]){
   const gate=s*gateOffset,a=k<0?-L:gate+1.216,b=k<0?gate-1.216:L;
   rail(f,s*W,(a+b)/2,b-a,PI/2,3.456,green,3.226)
  }
  const x=s*6.38,y=f.g(x,0);
  f.cyl(x,y+.557,0,.046,.053,1.146,green,8,'metal');
  f.cyl(x,y+1.137,0,.051,.054,.053,'#afb2aa',8,'metal');
  f.cyl(x,y+.081,0,.083,.112,.091,'#909796',8,'metal');
  f.cyl(x,y+1.065,0,.057,.057,.031,'#24362f',8,'metal');
  if(s<0){
   f.box(x-.065,y+.81,0,.07,.092,.083,'#a3ada8',0,'metal');
   f.beam([x-.09,y+.802,.046],[x-.174,y+.697,.046],.022,.024,'#6b776e','metal');
   f.beam([x-.072,y+.838,0],[x-.047,y+1.095,0],.013,.014,'#4b5650','metal')
  }
 }
 line(0,0,.056,12.76);
 // Rotate the enclosure texture into square 42 mm twine cells. The
 // centre strap, top tape and lower binding follow the sag of the net.
 const p=[],uv=[],idx=[];
 let last,foot;
 for(let i=0;i<=16;i++){
  const a=(i-8)/8,x=6.38*a,y=f.g(x,0),top=.947+.155*a*a,n=p.length/3;
  const cap=[x,y+top,0],base=[x,y+.06,0],v=top-.06;
  p.push(...f.wp(base),...f.wp(cap));
  uv.push(x/.084,x/.084,(x+v)/.084,(x-v)/.084);
  if(i){
   idx.push(n-2,n,n+1,n-2,n+1,n-1);
   f.beam(last,cap,.042,.061,white,'flat');
   f.beam(foot,base,.021,.025,green,'flat')
  }
  last=cap;foot=base
 }
 f.box(0,.5,0,.048,.905,.04,white,0,'flat');
 f.block(0,0,12.87,.108);
 // The east gate leads to Dongshan 8. Finish the west gate when
 // laying the sidewalk in beichenWalks, after painting the verge.
 f.path([[W,gateOffset],[W+1.88,gateOffset],[W+3.183,1.54],[W+3.183,-19.784],
  [W+2.766,-21.573],[W+.804,-23.282]],1.797,'path');
 const material=finishFence();
 if(material){
  const net=new T.Mesh(flatGeom(p,null,null,uv,idx),material);
  net.name='北辰路网球网';net.renderOrder=3;
  staticItem(net,8,false)
 }
}

// The Beichen centreline runs north. Negative offsets are east of the
// carriageway. The two verges in the paired photograph are different
// sites, not two sides of a single path (DLUT News 143385, June 2026).
function beichenWalks(B,r){
 const stop=r.tForZ,evergreen=MM.evergreen?'evergreen':'leaf';
 function edging(t,u,off,h,w=.138){
  for(let k=t;k<u;k+=2.45)r.bar(k,min(k+2.456,u),off,w,h+.066,h*.5-.033,'#c4c0b0');
 }
 function border(t,u,off,width,h,raised,shade){
  r.ribbon(t,u,off,width,'treewell');
  for(const side of [-1,1])edging(t,u,off+side*width*.5,raised);
  for(const k of [t,u])r.at(k,off).box(0,raised*.5-.033,0,width+.137,raised+.066,.138,'#c4c0b0');
  const count=Math.ceil((u-t)/.9),length=(u-t)/count;
  for(let i=0;i<count;i++){
   const f=r.at(t+(i+.5)*length,off);
   const y=h+.019*sin(i*5.456);
   f.box(0,raised+y*.429,0,width*.86,y*.87,length+.017,shade[0],0,evergreen);
   for(let s of [-1,1])
    courtClump(f,s*width*.214,raised+y*.841,0,width*.298,y*.192,length*.764,shade[1+(i+(s>0?1:0))%3],evergreen,'juniper');
  }
 }
 // West of the lecture block. Keep the red through path outside the
 // continuous boxwood tree bed and the tan apron on the building side.
 const a=stop(-751.21),b=stop(-773.41);
 r.ribbon(a,b,-6.428,2.87,'brick');
 r.ribbon(a,stop(-769.06),-12.212,5.443,'pinkwalk');
 // Taper into the west landing beside the existing ginkgo.
 r.ribbon(stop(-769.06),stop(-777.52),-11.348,3.716,'pinkwalk');
 // The older terrain palette can draw the apron alone. At close range
 // the running-bond material follows the actual direction of the path.
 if(MM.walkBrick!==undefined){
  const was=forcedLOD;
  try{
   forcedLOD=2;
   const corner=(t,v)=>{
    const [x,z]=r.pt(t,-v);
    return [x,B.g(x,z)+.026,z];
   };
   const split=stop(-769.06),finish=stop(-777.52);
   for(const [lo,hi,end] of [[9.54,11.37,finish],[11.37,13.205,finish],[13.205,14.93,split]]){
    for(let t=a;t<end;t+=1.47){
     const u=min(t+1.47,end);
     polygonFace([corner(t,lo),corner(t,hi),corner(u,hi),corner(u,lo)],'#c6aa84','walkBrick',
      [[t-a,lo],[t-a,hi],[u-a,hi],[u-a,lo]]);
    }
   }
  }finally{forcedLOD=was}
 }
 border(a,b,-8.676,1.641,.42,.153,['#687930','#809932','#9aa949','#74892c']);
 // Granite copings following the incline and an ashlar return at the
 // approach. Reuse the existing bed footprint and keep the path level.
 for(const side of [-1,1]){
  const edge=-8.676+side*.82,runs=Math.ceil((b-a)/1.21);
  for(let j=0;j<runs;j++){
   const start=mix(a,b,j/runs),end=mix(a,b,(j+1)/runs);
   r.bar(start,end-.012,edge,.184,.046,.165,j%3?'#c4bfb3':'#b4b3ab','granite');
  }
 }
 r.at(a,-8.676).box(0,.166,0,1.83,.046,.184,'#c4bfb3',0,'granite');
 // The silver rail stops short of the stair landing and classroom door.
 const apron=r.trace(a,stop(-768.77),-15.056);
 apron.push(r.pt(stop(-769.12),-13.321),r.pt(stop(-777.52),-13.321));
 northFence(B,apron,1,.994,'silver');
 // The walk next to the tennis grounds has a slim pale border and no
 // tree pits in the red strip. Shrubs are on the culture centre side.
 const c=stop(-255.1),d=stop(-351.03);
 r.ribbon(c,d,-6.077,2.118,'brick');
 r.ribbon(c,d,-7.883,1.494,'lawn');
 // Continue the brick paving between the two street trees to the gate.
 // Account for the slight slope in plan when breaking the edging.
 const {x:cx,z:cz,W,gateOffset}=beichenTennisSite,gateZ=cz-gateOffset;
 const shift=r.pt(stop(gateZ),-7.16)[1]-gateZ,opening=stop(gateZ-shift);
 B.path([[cx-W,gateZ],[cx-14.43,gateZ]],1.977,'brick');
 edging(c,opening-1.091,-7.16,.064,.127);
 edging(opening+1.091,d,-7.16,.064,.127);
 const hedge=['#455d33','#547237','#536a34','#456430'];
 // Keep the walking pair and its umbrellas on the paved side.
 border(stop(-258.5),stop(-310.14),7.995,.975,.598,.123,hedge);
 // Behind the walkway a short hedge separates the nearest parking
 // spaces from the ashlar path. Leave the entrance by the cube open.
 border(stop(-332.74),stop(-346.82),8.694,1.041,.689,.099,hedge);
}

// 校方 1026/128464 图 1、3. The level red paving turns west north
// of Haishan. Keep the two original street trees, with clipped square
// beds. The return, length of rail and six bays fit the in-game space
// between the existing trees, campus minibus and the through road.
function haishanNorthWalk(B){
 const apron=[[[216.91,-796.36],[216.91,-791.98]],
  [[229.76,-796.36],[229.76,-791.98]],[[231.41,-796.71],[231.41,-791.58]],
  [[233.15,-797.73],[233.15,-790.4]],[[234.24,-799.641],[234.24,-788.573]]];
 // Carry the same brick courses around the east end of the tower to
 // the existing east court. Fit the last bend outside its stone plinth.
 const bend=[[[177.119,-767.01],[177.119,-762.63]],[[185.52,-767.01],[187.1,-762.63]],
  [[188.32,-769.07],[192.39,-766.89]],[[188.74,-791.46],[192.678,-789.64]],
  [[193.05,-796.36],[194.88,-791.98]],apron[0]];
 for(const rows of [bend,apron]){
  B.ground([...rows.map(p=>p[0]),...rows.map(p=>p[1]).reverse()],'brick');
  beichenPavers(B,rows,'#b8654f');
 }
 // End a course at the terrain seam above the shuttle bay and fit the
 // final short return more finely across the diagonal grade change.
 const side=[-803,-799.641,-788.573,-784].map(z=>[[234.24,z],[235.981,z]]);
 beichenPavers(B,side,'#b8654f');
 beichenPavers(B,[side.at(-1),[[234.24,-783.446],[235.981,-783.446]]],'#b8654f',undefined,false,.25);
 // The low parking rail stops before the minibus. No barriers cross
 // the resurfaced walk. Retain the existing fleet and random car order.
 const bay=2.658,z0=-791.086;
 B.ground([[218.259,z0-.284],[229.093,z0-.284],[229.093,z0+6*bay+.292],
  [218.973,z0+6*bay+.292],[220.931,-779.46],[220.961,-785.12],[218.259,-786.23]],'asphalt');
 B.path([[222.56,-743.53],[222.56,-772.35],[221.821,-776.98]],5.186,'asphalt');
 for(let i=0;i<=6;i++){
  const z=z0+i*bay;
  B.path([[223.594,z],[228.765,z]],.089,'white');
  if(i<6)for(const s of [-1,1]){
   const v=z+bay*.5+s*.698,f=B.frame(228.14,v,0,B.g(228.14,v));
   f.box(0,.039,0,.16,.118,.523,'#4a4c4a',0,'flat');
   f.box(0,.104,0,.145,.018,.214,'#d7ae4a',0,'flat');
  }
 }
 B.path([[228.749,z0],[228.749,z0+6*bay]],.094,'white');
 beichenSafetyRail(B,[[217.09,-791.83],[228.892,-791.83],[229.568,-791.155],[229.568,-781.145]],()=>0,true);
 const post=B.frame(229.853,-791.767,0,B.g(229.853,-791.767));
 northTallLamp(post,true,true);post.block(0,0,.465,.465);
 const was=forcedLOD;
 try{
  forcedLOD=1;
  for(let i=0;i<10;i++){
   const z=-790.57+i*.927,f=B.frame(230.153,z,0,B.g(230.153,z));
   f.box(0,.165,0,.769,.346,.94,'#435632',0,'evergreen');
   courtClump(f,0,.34,0,.48,.19,.662,i%2?'#637932':'#526829','evergreen','juniper');
  }
 }finally{forcedLOD=was}
}
function haishanSquareBed(f){
 const was=forcedLOD;
 try{
  forcedLOD=1;
  f.box(0,.197,0,1.124,.39,1.161,'#47602d',0,'evergreen');
  for(const u of [-.278,.278])for(const v of [-.281,.281])
   courtClump(f,u,.372,v,.36,.157,.375,u*v>0?'#68812e':'#587438','evergreen','juniper');
 }finally{forcedLOD=was}
}
function haishanLimit(a){
 // The two symbols in photo 3 are legible. Omit the small captions.
 a.box(0,2.909,0,1.498,1.012,.139,'#235391',0,'metal');
 a.block(0,0,.136,.136);
 for(const s of [-1,1]){
  const x=s*.367;
  a.oval(x,3.004,.085,.316,.316,.049,'#b83935','flat',18);
  a.oval(x,3.004,.127,.252,.252,.028,'#edece5','flat',18);
 }
 a.sign(-.367,3.001,.162,.362,.295,'30','#24272b');
 a.face([[.214,2.948,.16],[.307,2.948,.16],[.517,2.861,.16],
  [.517,3.147,.16],[.307,3.06,.16],[.214,3.06,.16]],'#333435','flat');
 a.beam([.16,3.198,.171],[.574,2.809,.171],.046,.045,'#ad3935','flat');
}
function beichenRoad(B){
 const id=33126631,src=B.data.roads.find(r=>r.id===id),r=northLine(B,src.p),station=r.tForZ;
 const start=station(-25),end=station(-821.6),skip=[id];
 const gaps=[[-812,-805],[-793,-781],[-753,-739],[-692,-683],[-676,-665],[-493.83,-474],[-324,-311],[-222,-214],[-209,-198]];
 const cross=[-810,-693.6,-659.1,-490.42,-471.9,-327.94,-225.46,-141.55];
 const driveways=[-467,-330];
 const inGap=z=>gaps.some(([a,b])=>z>=a&&z<=b);
 const branch=(t,s,d=1.11)=>northJunction(r.pt(t,s*6.24),skip,d)||
  s>0&&driveways.some(z=>abs(z-r.pt(t)[1])<2.8)||
  cross.some(z=>abs(z-r.pt(t)[1])<3.33)||s<0&&r.pt(t)[1]<-778&&r.pt(t)[1]>-798;
 const passage=(t,s)=>s<0&&abs(r.pt(t)[1]+523.24)<2.028;
 // Red rectangular pavers at 东山五栋 and 海山楼, ashlar by the arts centre.
 for(const s of [-1,1]){
  const bands=[[-24,-221,2.44,'paving'],[-221,-472,3.1,'pinkwalk'],[-472,-654,3.03,'brick'],[-654,-821,3.65,'brick']];
  for(const [a,b,w,c] of bands)r.ribbon(station(a),station(b),s*(5+w/2),w,c);
 }
 // The grass verge on the west side separates the two levels. The
 // sidewalk follows its upper edge and widens south of the side lobby.
 for(const [a,b] of [[-462,-402],[-394.8,-344]])
  B.ground(rectAt(238,(a+b)/2,3.94,b-a),'lawn');
 for(const z of driveways){
  const edge=r.pt(station(z))[0]-4.9;
  B.ground(rectAt((edge+231)/2,z,edge-231,5.6),'asphalt');
 }
 r.ribbon(start,end,0,10,'asphalt',true);
 for(const rd of B.data.roads){
  if(rd.id===id||rd.w<4.5||rd.k==='footway')continue;
  for(const i of [0,rd.p.length-1]){
   const p=rd.p[i],q=rd.p[i===0?1:i-1],x=p[0],z=p[1];
   if(z> -31||z< -816||abs(r.pt(station(z))[0]-x)>6.2)continue;
   const d=hypot(q[0]-x,q[1]-z),l=min(1,14/d);
   const j=[mix(x,q[0],l),mix(z,q[1],l)];
   B.path([p,j],rd.w,'asphalt');
  }
 }
 // The long east-west lane at Dongshan crosses the centre of the polyline.
 B.path([[230,-480.83],[243.2,-481.1],[256.2,-481.2]],7,'asphalt');
 B.path([[251.25,-318.3],[235,-317.91]],7,'asphalt');
 // A continuous yellow line is interrupted at junction mouths. Leave generous
 // gaps on both sidewalks at all crossings, including the research plaza.
 for(let t=start;t<end;t+=2.00){
  const u=min(t+2.013,end),mid=(t+u)*.5,z=r.pt(mid)[1];
  if(!inGap(z))r.ribbon(t,u,0,.151,'yellow');
  for(const s of [-1,1]){
   if(branch(mid,s,.93))continue;
   r.ribbon(t,u,s*4.74,.127,'white');
   // The footway through the painted fence enters between the screen
   // runs. Lower the kerb too, even though this is a footpath only.
   if(!passage(mid,s))northKerb(B,r,t,u-.013,s*5.057,.211,
    branch(mid-2,s,.93)||passage(mid-2,s),branch(mid+2,s,.93)||passage(mid+2,s));
  }
 }
 // In both views of Dongshan 5, the north stop bar is on the west
 // (southbound) half, in agreement with the lane offsets in mobility.
 r.ribbon(station(-493.825),station(-496),0,.151,'yellow');
 for(const z of cross)northCrosswalk(r,station(z),4.6,3.45,1);
 for(const s of [-1,1]){
  const side=s===1?0:3.17;
  for(let t=start+side+4.67,k=0;t<end;t+=9.86,k++){
   const v=s*5.971,[x,z]=r.pt(t,v);
   if(branch(t,s,1.76)||!northClear(x,z,1.83))continue;
   if(s>0&&(z< -496&&z> -514||z< -361&&z> -418))continue;
   // Keep trunks behind the public walkway or in the boxwood bed.
   const tennis=z< -255&&z> -351,screen=s<0&&z< -487&&z> -552;
   let pit=v;
   if(s<0){
    if(tennis)pit=-8.53;
    else if(screen)pit=-8.291;
    else if(z< -696&&z> -751)pit=-7.51;
    else if(z< -751&&z> -777)pit=-8.676;
   }
   if(pit!==v&&!northClear(...r.pt(t,pit),.656))pit=v;
   const well=r.at(t,pit);
   // June 2026 west-side photograph. Three mature, banded plane
   // trees share the long clipped hedge rather than square gravel pits.
   if(s<0&&pit===-8.676)well.tree(0,0,12.41+1.17*sin(.7*k),'decid','yellowBand');
   else northTreeWell(well,9.9+1.75*sin(.7*k+side),k%11===3?'ginkgo':'decid',k%3===1&&z< -606);
   if(s>0&&z< -786&&z> -801)haishanSquareBed(well);
   if(k%4===1&&s>0&&northClear(...r.pt(t+3.37,5.77),.8)&&!branch(t+3.37,s,.4)){
    const post=r.at(t+3.37,5.77);
    if(z< -255&&z> -354)northGardenLight(post,3.34);
    else northTallLamp(post,z> -473&&z< -225)
   }
   if(k%4&&northClear(...r.pt(t,s*8.934),1.281)&&!isRoad(...r.pt(t,s*8.934),1.82)&&
      (z> -294||z< -525)&&!(z< -649&&z> -771&&s<0)){
    r.at(t,s*8.934).hedge(0,0,1.28,.566,5.72);
   }
  }
 }
 // Sumps follow the kerb, including at the arts centre where there is
 // no tree bay. Leave each crossing and driveway clear.
 for(const s of [-1,1]){
  for(let k=0;k<26;k++){
   const z=-37.51-30.449*k-3.75*s+1.731*sin(3.471*k+s),t=station(z);
   if(!branch(t,s,1.514)&&!inGap(z)&&!(s<0&&abs(z+523.24)<4))northGrate(r.at(t,s*4.71))
  }
 }
 northGrate(r.at(station(-496.03),-4.71));
 for(const [z,v] of [[-113.4,-3.683],[-175.85,1.624],[-261.58,-3.63],[-336.79,2.531],[-457.3,-3.58],
   [-510.2,-3.52],[-583.5,2.49],[-648.9,1.239],[-734.6,-3.66],[-768.1,2.37]]){
  const t=station(z);
  if(!branch(t,Math.sign(v),1.43))northCover(r.at(t,v,.03*z))
 }
 // Space the eastern lights separately from the trees. Follow the back
 // of the tennis walk and leave the public gate through the screen clear.
 for(const z of [-47,-86,-122,-162,-196,-232,-269,-304,-341,-381,-419,-459,
   -501,-540,-577,-613,-649,-684,-718,-755,-801]){
  const screen=z< -487&&z> -552,tennis=z< -255&&z> -351;
  const v=screen?-6.86:tennis?-7.72:z===-755?-8.676:-5.77;
  for(const shift of [0,1.88,-1.88,3.86,-3.86,5.67,-5.67]){
   const t=station(z+shift);
   if(branch(t,-1,.94)||!northClear(...r.pt(t,v),.525))continue;
   const f=r.at(t,v);
   northTallLamp(f,true,true);
   if(z===-501)northNoStop(f.frame(0,-.148,PI,2.636));
   break
  }
 }
 // Boarding curve and widening lane in front of the postgraduate building.
 B.ground([[247.5,-791],[250.2,-797],[257.8,-802],[262.2,-805.87],[263,-811.17],[263,-820.2],
  [349,-820.23],[349,-803.24],[266.72,-803.38],[260.16,-798.17],[248,-780.77]],'asphalt');
 // Carry the grey landing around the foot of the west stairs. Keep the
 // turning lane beyond the north stringer and the brick walk alongside.
 B.ground([[247.8,-774.5],[253.18,-776.98],[264,-778.3],[264.3,-793.42],
  [254.52,-793.26],[251.35,-788.16],[248,-784.19]],'gradStone');
 beichenWalks(B,r);
 haishanNorthWalk(B);
 // Directional road signs sit outside the vehicle and pedestrian clearance.
 northGuide(B.frame(233.72,-766.42,-.036,B.g(233.72,-766.42)),
  '北辰路','海山楼  ←','研教楼  →',['海山楼  →','研教楼  ←']);
 northGuide(B.frame(232.87,-492.51,.022,B.g(232.87,-492.51)),
  '北辰路','北门  ↑','东灰楼  ←',['北门  ↓','东灰楼  →']);
 northGuide(B.frame(258.48,-327.64,PI,B.g(258.48,-327.64)),'北辰路','学生文化中心  →','体育馆  ↑');
 // Speed and no-stopping signs with a blue/white twin-arm lamp nearby.
 for(const t of [station(-803.2),station(-363)]){
  const a=r.at(t,5.78);
  a.cyl(0,1.71,0,.047,.061,3.42,'#aaaeaa',8,'metal');
  if(a.z< -800){haishanLimit(a);continue}
  a.oval(0,3.09,0,.39,.39,.043,'#bd3e2e','flat',18);
  a.oval(0,3.09,.038,.308,.308,.032,'#ece5d4','flat',18);
  a.sign(0,3.08,.079,.46,.322,'20','#282f34');
  northNoStop(a.frame(0,0,0,2.252));
 }
}

// 校方 1022/143385 图 4 postdates the removal of the old bridge.
// Keep the game's viaduct and both landings. Fit the new brick walk
// and a few braced ginkgo saplings in the strip beside the west wall.
// Alignment and planting intervals are adapted to that smaller strip.
function haishanWestWalk(B){
 const stations=[[74.1,-801.1,1.56],[72.35,-796.31,1.57],[68.54,-791.52,1.69],
  [64.54,-785.77,1.548],[60.122,-778.77,1.437],[57.36,-771.51,1.36],
  [55.15,-764.46,1.27],[54.18,-755.65,1.294]];
 const rows=stations.map(([x,z,w])=>[[x-w,z],[x+w,z]]);
 const was=forcedLOD;
 try{
  B.ground([...rows.map(p=>p[0]),...rows.map(p=>p[1]).reverse()],'brick');
  beichenPavers(B,rows,'#ac6048');
  // A short return connects the historic bridge apron to the through walk.
  const junction=z=>[mix(rows[5][0][0],rows[6][0][0],(z+771.51)/7.05),z];
  const join=[[[52.12,-769.8],[52.712,-772.257]],[junction(-768.032),junction(-770.51)]];
  B.ground([...join.map(p=>p[0]),...join.map(p=>p[1]).reverse()],'brick');
  beichenPavers(B,join,'#ac6048');
  forcedLOD=1;
  const edge=points=>{
   const line=northLine(B,points);
   for(let t=0;t<line.length;t+=1.06)
    line.bar(t,min(line.length,t+1.047),0,.133,.102,-.003,'#c4c3b6','granite');
  };
  for(let k=1;k<rows.length;k++){
   const [a,b]=rows[k-1],[c,d]=rows[k];
   if(k===6){
    edge([a,join[1][1]]);edge([join[1][0],c]);
   }else edge([a,c]);
   edge([b,d]);
  }
  for(const side of [0,1])edge(join.map(p=>p[side]));
  // Keep the stakes off the brick path and seat all three feet at grade.
  for(const [x,z] of [[58.09,-758.34],[58.219,-763.18],[59.71,-769.64],[61.79,-774.413],
   [64.21,-778.318],[66.817,-781.776],[71.552,-786.21],[74.264,-790.892],[78.278,-795.024],
   [56.757,-776.48],[60.71,-784.27],[63.302,-788.89],[67.53,-795.48]]){
   if(!B.free(x,z,.657)||isRoad(x,z,.819))continue;
   const f=B.frame(x,z,z*1.523,B.g(x,z));
   f.tree(0,0,5.112+.298*sin(x*2.532),'ginkgo');
   f.ground(rectAt(0,0,1.428,1.391),'treewell');
   f.box(0,1.326,0,.212,.178,.212,'#74644b',0,'bark');
   for(let k=0;k<3;k++){
    const foot=f.frame(0,0,k*TAU/3),v=.764;
    foot.beam([0,foot.g(0,v)-.022,v],[0,1.494,.059],.071,.068,'#806345','bark');
    foot.box(0,foot.g(0,v)+.061,v,.07,.206,.083,'#6c5139',0,'wood');
   }
   f.box(0,1.347,0,.268,.055,.268,'#474837',0,'metal');
  }
 }finally{forcedLOD=was}
}
function haishanJunipers(B,points){
 const line=northLine(B,points),n=round(line.length/1.052),was=forcedLOD;
 try{
  forcedLOD=1;
  for(let k=0;k<n;k++){
   const f=line.at((k+.5)*line.length/n,-.574),h=2.027+.363*sin(k*3.762)+.35*sin(k*.413);
   if(!f.free(0,0,.167))continue;
   f.box(0,.297,0,.094,.639,.094,'#554c39',0,'bark');
   courtClump(f,0,.526*h,0,.403,h*.476,.459,
    ['#406642','#507644','#3d6345','#497348','#466c47'][k%5],'evergreen','cypress');
   if(k%3!==1)courtClump(f,-.152,.385*h,.285,.232,h*.305,.237,
    k%2?'#48683b':'#52764b','evergreen','cypress');
  }
 }finally{forcedLOD=was}
}
// Former bridge frontage as seen from Software Park Road. Use the actual
// frontage angles, and keep the walkway, crossing and bus lane independent.
function bridgeStreet(B){
 const centre=[[-124,-781.09],[79.16,-817.24],[228.67,-846.64]];
 const line=northLine(B,centre),left=-124;
 const xToT=x=>(x-left)*1.01665;
 const W=11.78;
 line.ribbon(0,line.length,0,2*W,'asphalt');
 for(let s of [-1,1]){
  line.ribbon(0,line.length,s*14.05,4.48,'paving');
  line.ribbon(0,line.length,s*11.48,.145,'white');
  for(let t=1;t<line.length-2;t+=3.63){
   const [x,z]=line.pt(t,s*W);
   if(x>74&&x<87||northJunction([x,z],[277568490,1102377752,31305886,-44],1.49))continue;
   line.bar(t,min(t+3.64,line.length),s*W,.237,.173,.047,'#c5c0ae');
  }
  for(let t=1.2;t<line.length-3;t+=9.81){
   const x=line.pt(t)[0];
   if(x>75&&x<86)continue;
   for(let off of [3.84,7.728])line.ribbon(t,t+3.79,s*off,.161,'white');
  }
  for(let t=5+(s>0?4.56:0),k=0;t<line.length;t+=9.34,k++){
   const [x,z]=line.pt(t,s*12.89);
   if((x>50&&x<87)||!northClear(x,z,1.24)||overlaps(reserved,x,z,.74))continue;
   if(s>0&&x>90&&x<187&&k%2===1)continue;
   northTreeWell(line.at(t,s*12.89),8.31+sin(k)*1.21,'decid');
   if(k%4===1){
    const a=line.at(t+3.554,s*12.426,PI/2*(s<0?1:-1));
    a.cyl(0,4.08,0,.072,.127,8.26,'#abadac',9,'metal');
    for(let j=0;j<6;j++){
     const arc=k=>[0,8.17+1.35*sin(PI*k/12),1.39*(1-cos(PI*k/12))];
     a.rod(arc(j),arc(j+1),.061,'#a3acac',7);
    }
    a.rod([0,9.52,1.39],[0,9.52,2.5],.061,'#acb8b7');
    a.oval(0,9.54,2.69,.215,.13,.656,'#899390','metal');
    a.oval(0,9.43,2.74,.157,.081,.529,'#fff3dd','lit');
    a.light(0,9.37,2.73,2.66);
   }
  }
 }
 for(const [x0,x1] of [[-122,71.2],[88.5,223.9]]){
  const start=xToT(x0),end=min(line.length,xToT(x1)),n=round((end-start)/3.14);
  line.ribbon(start,end,0,.192,'yellow');
  for(let j=0;j<n;j++){
   const t=mix(start,end,j/n),u=mix(start,end,(j+1)/n),s=(t+u)*.5;
   line.bar(t,u,0,.044,.047,.274,'#909795','metal');
   line.bar(t,u,0,.045,.044,.745,'#cccac3','metal');
   const a=line.at(t);
   a.box(0,.423,0,.064,.841,.064,'#a7adab',0,'metal');
   a.box(0,.073,0,.425,.125,.566,'#8e918d',0,'metal');
   a.box(0,.691,0,.081,.097,.081,'#dfb452',0,'metal');
   if(abs(line.pt(s)[0]-69)>92)continue;
   forcedLOD=2;
   for(let i=0;i<6;i++){
    const p=line.at(mix(t,u,(i+.5)/6));
    p.beam([0,.168,-.211],[0,.76,-.185],.034,.029,'#bcc3bf');
    p.beam([0,.168,.211],[0,.76,.185],.034,.029,'#bcc3bf');
    p.beam([0,.764,-.188],[0,.764,.188],.034,.032,'#c8cbc1');
   }
   forcedLOD=0;
  }
 }
 northCrosswalk(line,xToT(79.9),11.31,5.3);
 // Keep shade off the bridge. The southern rail belongs to the campus boundary.
 const boundary=[[78.13,-799.76],[93.93,-802.6],[108.82,-805.63]];
 northFence(B,boundary,8,1.17);
 northFence(B,[[-10.12,-784.84],[12.11,-788.8],[41.4,-794],[50,-795.58]],7,1.14);
 haishanWestWalk(B);
 haishanJunipers(B,boundary);
 haishanJunipers(B,[[28.1,-791.638],[41.4,-794],[50,-795.58]]);
 for(const anchor of [[75.06,-829.44,-.21],[85.76,-803.83,PI-.21]]){
  const [x,z,a]=anchor,post=B.frame(x,z,a,B.g(x,z));
  post.cyl(0,1.651,0,.054,.071,3.362,'#828481',8);
  post.box(0,3.311,0,.79,.868,.066,'#1c6595',0,'metal');
  post.face([[-.317,3.057,.043],[.307,3.057,.043],[0,3.653,.043]],'#f6edcc','flat');
  post.oval(0,3.431,.069,.044,.044,.027,'#2d3639');
  post.beam([.011,3.404,.068],[-.016,3.219,.069],.039,.021,'#343b3b');
  for(let s of [-1,1])post.beam([-.019,3.232,.068],[.101*s,3.083,.068],.034,.027,'#353d40');
 }
 function shop(f,w,name,color,letters,awning,lamp){
  const a=f.frame(0,0,0,f.g(0,0)+.113);
  a.box(0,1.82,.267,w-.061,3.843,.724,'#534d42');
  a.box(0,1.251,.731,w-.377,2.559,.139,'#455c66',0,'glass');
  for(let j=-2;j<=2;j++)a.box(j*(w-.33)*.25,1.37,.831,.081,2.655,.088,'#343635',0,'metal');
  a.box(0,2.288,.835,w,.077,.087,'#474b48',0,'metal');
  a.box(0,3.138,.832,w-.155,.942,.252,color,0,'metal');
  a.sign(0,3.124,.988,min(w-.47,name.length*.853),.642,name,letters,null,0,'kai');
  a.box(0,3.691,.875,w,.127,1.023,'#485059',0,'metal');
  a.box(0,.033,1.03,w,.21,1.967,'#afa498');
  a.step(0,1.03,w,1.976,.135);
  a.block(0,.339,w-.061,.722);
  if(awning){
   const c=lamp?'#ae4637':'#426e69';
   for(let j=0;j<10;j++){
    const x=w*((j+.5)/10-.5);
    a.beam([x,2.75,.814],[x,2.348,2.429],w/10,.062,j%2?c:'#d9d4bf','flat');
    a.box(x,2.29,2.44,w/10,.198,.081,j%2?c:'#e0d7bb',0,'flat');
   }
   for(let s of [-1,1])a.rod([s*(w*.5-.079),.093,2.382],[s*(w*.5-.079),2.391,2.382],.039,'#7b7c77');
  }
  if(lamp){
   for(let j=0;j<11;j++)for(let y of [2.728,3.533])
    a.box((j-5)*(w-.429)/10,y,.971,.086,.041,.038,'#ffe6a5',0,'lit');
  }
  a.light(0,2.456,1.704,1.038,lamp?'#ffce92':'#f6e8d3');
 }
 const row=B.frame(60.61,-833,atan2(8.3,49.9));
 for(let [j,[title,c,text]] of [
  ['超市','#312e2d','#ff663a'],['手作糖水','#e2e2d9','#473e36'],['烘焙','#885142','#f8ddaf'],
  ['打印复印','#244b78','#e4eef4'],['早餐','#964436','#ffdc8d'],['快递','#215b72','#fff4dd']].entries()){
  shop(row.frame(-3.17-j*5.97,0),5.946,title,c,text,j%3===0,j===0);
 }
 const east=B.frame(90.12,-846.1,atan2(21.7,138));
 const entries=[['现磨咖啡','#304e66','#f8f3eb'],['美食城','#a33e30','#f6d9a5'],['饭团','#e6decb','#373c40'],
  ['茶饮','#373d36','#f8f1e1'],['面馆','#ad4337','#f7d49b'],['水果','#487047','#eee5cf'],['小吃','#733328','#f5dec4']];
 for(let [j,[title,c,text]] of entries.entries()){
  shop(east.frame(3.159+j*6.119,0),6.112,title,c,text,j>0,j%3===1);
 }
 for(let j=0;j<6;j++){
  const t=east.frame(2.13+6.406*j,4.05,0,east.g(2.13+6.406*j,4.05));
  foodCart(t,j);
  t.block(0,0,3.023,1.074);
 }
}

// Keep the little carts at the old footbridge's north exit within the
// existing footprint. Their awnings, steel counters and wheels share batches.
function foodCart(t,j){
 const steel='#a4aaa5',dark='#4b5151',cloth='#e8e3d1';
 const h=2.21+.063*(j%3),w=j%2?1.79:1.63,d=j%2?.906:1.038;
 const tint=['#316652','#617458','#90453a','#42795b','#366d59','#57695c'][j];
 t.box(0,.523,0,2.679,.681,.836,steel,0,'metal');
 t.box(0,.886,0,2.953,.096,.981,'#c1c4bd',0,'metal');
 t.box(0,.208,0,2.743,.092,.884,dark,0,'metal');
 for(const s of [-1,1]){
  t.box(.653*s,.545,.433,1.252,.526,.035,j%2?'#869897':'#839190',0,'metal');
  t.box(.18*s,.682,.468,.211,.035,.038,dark,0,'metal');
  for(const side of [-1,1]){
   t.box(1.24*side,h*.509,.473*s,.042,h*.99,.042,'#6c797a',0,'metal');
   t.oval(1.123*side,.113,.344*s,.116,.116,.059,'#363735','flat');
  }
  const crest=[0,h+(j%2?.767:.568),0];
  t.face([[w*s,h,-d],[w*s,h,d],crest],tint,'flat');
  const bands=j%2?8:6;
  for(let k=0;k<bands;k++){
   const a=(2*k/bands-1)*w,b=(2*(k+1)/bands-1)*w,c=k%2?tint:cloth;
   t.face([[a,h,d*s],[b,h,d*s],crest],c,'flat');
   t.face([[a,h,d*s],[a,h-.154,d*s],[b,h-.154,d*s],[b,h,d*s]],c,'flat');
  }
 }
 t.box(0,h-.032,.226,1.326,.055,.094,'#fff2cc',0,'lit');
 t.light(0,h-.099,.228,.571,'#ffe3b7');
 // Small distinct silhouettes, without making up stall names.
 if(j%3===0){
  t.box(-.564,1.009,-.03,1.348,.186,.763,'#6d7775',0,'metal');
  t.box(-.564,1.105,-.027,1.233,.027,.668,'#3f3932',0,'metal');
  for(let i=0;i<6;i++)t.box(-1+i*.173,1.141,.033,.082,.066,.473,i%2?'#bb6e42':'#da9554',-.075,'wood');
 }else if(j%3===1){
  for(const x of [-.861,-.244]){
   t.cyl(x,1.111,0,.26,.242,.346,steel,10,'metal');
   t.cyl(x,1.313,0,.145,.271,.067,'#c9c9bc',10,'metal');
   t.box(x,1.379,0,.131,.062,.042,dark,0,'metal');
  }
 }else{
  t.box(-.51,1.201,-.079,1.411,.552,.692,'#8b9a9f',0,'glass');
  t.box(-.51,1.493,-.079,1.462,.069,.747,tint,0,'metal');
  t.box(-.51,1.195,.281,1.406,.027,.046,steel,0,'metal');
  for(const s of [-1,1])t.box(-.51+s*.67,1.221,.284,.048,.522,.046,steel,0,'metal');
 }
 t.box(.822,1.037,-.203,.811,.231,.436,j%2?'#d1bc97':'#d6d3bc',0,'wood');
 for(let i=0;i<3;i++){
  const x=.638+i*.166,h=.193+.041*i;
  t.box(x,.933+h*.5,.242,.126,h,.111,['#9d4631','#ebdbb3','#745647'][i]);
  t.box(x,.967+h,.242,.056,.073,.059,cloth);
 }
}

// The northern ridge stays green. These far apartment clusters are outside
// the walking boundary. They describe the skyline visible from the dorms
// and use a small set of low-poly masses instead of street-level details.
function beishanHorizon(B){
 const rng=randomSeed(305389),buildings=[
  [-693,-1212,25,-.212],[-625,-1228,25,-.222],[-562,-1203,21,-.174],
  [-677,-1319,17,-.158],[-596,-1304,19,-.182],[-518,-1297,19,-.16],
  [-394,-1195,14,.282],[-177,-1217,18,.174],[-137,-1297,18,.12],
  [-66,-1296,17,.108],[-78,-1204,11,.181],[-12,-1237,11,.148],
  [61,-1223,9,.135],[76,-1305,16,.126],[2,-1301,16,.123],
  [620,-1313,11,.187],[696,-1332,11,.236],[747,-1269,10,.294]
 ];
 const lod=forcedLOD;
 forcedLOD=4;
 for(let [x,z,n,a] of buildings){
  const b=B.frame(x,z,a,B.g(x,z)),w=34+rng()*3,d=16.67,h=n*3.08;
  const corners=rectAt(x,z,w,d,a);
  if(corners.some(t=>isRoad(...t,3.75)||overlaps(objects,...t,4.77)))continue;
  const drop=b.y-min(...corners.map(t=>B.g(...t)))+2;
  const cream=pick(['#cdc6b7','#d7cdc2','#cfcbc4','#c3bba9'],rng);
  const trim=pick(['#966956','#a38470','#8c837e','#c1b9b1'],rng);
  b.box(0,-drop/2,0,w,drop+.1,d,'#93877c');
  for(let s of [-1,1]){
   const f=b.frame(0,s*d/2,s===1?0:PI);
   f.facade([-w/2,0,0],[w/2,0,0],h,10,n,cream,1);
   const side=b.frame(s*w/2,0,s*PI/2);
   side.facade([-d/2,0,0],[d/2,0,0],h,4,n,cream);
   side.box(0,h*.5,.08,4.72,h+1.5,.45,trim);
   for(let k of [-1,1])f.box(k*(w/2-.933),h*.5,.163,1.94,h+.98,.591,trim);
   for(let k of [-1,1]){
    f.box(k*w*.195,h*.5,.51,5.67,h,1.65,trim);
    f.facade([k*w*.195-2.37,0,1.405],[k*w*.195+2.37,0,1.405],h,2,n,cream,2);
   }
  }
  b.box(0,h+.39,0,w+.48,.836,d+.59,cream);
  b.box(0,h+1.888,-.69,w*.584,2.28,d*.747,trim);
  b.box(-w*.097,h+3.786,-.17,w*.324,1.6,d*.626,cream);
 }
 forcedLOD=lod;
 // Leave the mapped hill trails clear. Mixed copses break up the silhouette
 // and screen the lower floors in the gaps between student apartments.
 for(let i=0;i<275;i++){
  const x=151+rng()*384,z=-1119-rng()*217;
  if(isRoad(x,z,4.55)||overlaps(objects,x,z,5.51)||overlaps(reserved,x,z,2.886))continue;
  B.tree(x,z,7.72+rng()*4.81,rng()<.42?'pine':'decid');
 }
}

// The athletics and residential buildings flank two different groves
// in the campus orthophoto. Preserve the open apron in front of the
// crescent, the walk to 山上礼堂 and both gate clearances on Beichen.
function artsGroves(B){
 const fork=[111.74,-343.68];
 const paths=[
  [[119.48,-463.9],[117.75,-453.67],[116.71,-439.29],[116.55,-395.11],
   [116.12,-379.01],[114.76,-364.84],[112.56,-352.36],fork,[110.712,-335.638],
   [110.51,-327.48],[111.49,-316.28],[113.58,-304.68],[116.67,-294.62],
   [121.067,-284.72],[126.651,-274.61],[130.56,-265.52],[131.7,-259.42],[131.61,-251.11]],
  [[90.01,-333.77],[98.023,-337.74],[105.661,-341.32],fork,
   [117.38,-345.782],[122.038,-346.73],[126.823,-347.196],[131.89,-347.36]]
 ];
 for(const path of paths)B.path(path,2.38,'grovepath');
 for(const path of paths)B.path(path,2.041,'path');
 const rand=randomSeed(61623),evergreen=MM.evergreen?'evergreen':'leaf';
 function stand(x,z,h,pine,shrub){
  if(!northClear(x,z,2.058)||isRoad(x,z,3.21)||overlaps(reserved,x,z,1.281))return;
  for(const p of paths)for(let k=1;k<p.length;k++){
   if(segD2(x,z,p[k-1],p[k])<9.84)return
  }
  B.tree(x,z,h,pine?'pine':'decid');
  if(!shrub)return;
  const f=B.frame(x,z,x*.71+z*.314,B.g(x,z));
  for(let k=0;k<3;k++){
   const a=1.86*k,u=1.043*sin(a),v=.834*cos(a);
   courtClump(f,u,f.g(u,v)+.226,v,.654,.321+.193*rand(),.831,
    ['#416040','#526949','#424f38'][k],evergreen,'juniper')
  }
 }
 // Rows break around the fork and the planting deepens in the bends.
 const line=northLine(B,paths[0]);
 for(let s of [-1,1])for(let t=5.21+s*2.72;t<line.length-4.5;t+=7.11+rand()*3.48){
  const [x,z]=line.pt(t,s*(3.89+rand()*4.1));
  stand(x,z,7.87+3.91*rand(),rand()>.74,rand()>.583)
 }
 for(const [x,z] of [[96.5,-376],[101.11,-356.44],[127,-373.61],[127.33,-329.67],
   [103.72,-318.1],[123.49,-315.65],[130.89,-302.43],[135.38,-290.58],
   [266.61,-304.81],[272.11,-305.32],[265.76,-297.51],[267.32,-286.21],
   [288.62,-333.67],[288.01,-326.83],[286.98,-344.19],[294.28,-345.65]]){
  stand(x,z,7.92+4.32*rand(),rand()>.78,rand()>.52)
 }
 for(const [x,z] of [[114.46,-342.15],[119.051,-394.46],[114.67,-310.87]]){
  if(northClear(x,z,.72))northGardenLight(B.frame(x,z,0,B.g(x,z)),3.17)
 }
}

// The architect's aerial photo shows shallow stone terraces opposite
// the student foyer. Split each course on the slope and ease its two
// ends down to the paving. The centre of the crescent stays level.
function artsCrescent(f){
 const pieces=64,steps=[.102,.211,.327,.213,.102];
 const stone=['#bab7ae','#c5c0b4','#c9c7bd','#bab8b3','#c4c1b9'];
 function plan(i,j){
  const a=PI*j/pieces;
  return [-.51-(12.57-i*.807)*sin(a),-(35.35-i*.701)*cos(a)]
 }
 function point(i,j,k){
  const [x,z]=plan(i,j),lift=steps[k]||0;
  return [x,f.g(x,z)+.009+lift*smooth(min(j,pieces-j)/6),z]
 }
 for(let j=0;j<pieces;j++){
  for(let i=0;i<=steps.length;i++){
   const a=point(i,j,i),b=point(i,j+1,i);
   if(i<steps.length){
    const slab=[a,b,point(i+1,j+1,i),point(i+1,j,i)];
    f.face(slab,stone[(j*7+3*i+floor(j/3))%5],'granite');
    const h=slab.reduce((s,v)=>s+v[1],0)*.25;
    markPoly(walkable,slab.map(([x,,z])=>f.pt(x,z)),f.y+h)
   }
   const c=point(i,j,i-1),d=point(i,j+1,i-1);
   if(j===0)f.face([a,b,d],'#88847d');
   else if(j===pieces-1)f.face([a,b,c],'#88847d');
   else f.face([a,b,d,c],'#88847d')
  }
 }
 for(const s of [-1,1]){
  // The lamps sit off the forecourt axis so the crossing and the view
  // of the title wall remain open on the walk from the west.
  const x=-2.95,z=s*25.127;
  if(northClear(...f.pt(x,z),.571))northGardenLight(f.frame(x,z,0,f.g(x,z)),3.235)
 }
}

// Lit steps on Mingde Road, the arc opposite the foyer and the twin rows
// of planes. Leave both undercrofts and their cycle approaches unobstructed.
function artsWalk(B){
 const road=northLine(B,B.data.roads.find(r=>r.id===33126282).p.slice(2,6));
 const begin=road.tForZ(-470),end=road.tForZ(-210);
 for(let [z0,z1] of [[-470,-323.7],[-308.3,-247.5],[-237,-211.73]]){
  const t=road.tForZ(z0),u=road.tForZ(z1);
  road.ribbon(t,u,0,7.89,'asphalt',true);
  road.ribbon(t,u,0,.154,'yellow');
  for(let s of [-1,1]){
   road.ribbon(t,u,s*6.54,4.83,'brick');
   road.ribbon(t,u,s*3.72,.118,'white');
   northKerb(B,road,t,u,s*4.105,.184,true,true);
   for(let v=t+11.617+s*3.87;v<u-1.47;v+=27.613){
    const [x,z]=road.pt(v,s*3.756);
    if(!northJunction([x,z],[33126282],1.533)&&abs(z+225.23)>4.1)northGrate(road.at(v,s*3.756))
   }
  }
 }
 for(const [z,v] of [[-438.8,-2.83],[-364.1,2.17],[-339.71,-2.11],[-278.62,2.79],[-219.4,-2.56]]){
  const t=road.tForZ(z);
  if(!northJunction(road.pt(t,v),[33126282],1.421))northCover(road.at(t,v,.09*z))
 }
 for(let s of [-1,1])for(let v=begin+4.82;v<end;v+=9.052){
  const [x,z]=road.pt(v,5.437*s);
  if((s>0&&z> -361.6&&z< -324.9)||abs(z+344)<10.4||abs(z+315.9)<7.92||abs(z+243)<6.3||abs(z+392.7)<4.12)continue;
  if(northClear(x,z,1.297))northTreeWell(road.at(v,5.437*s),10.93+1.22*sin(z*.741),'decid');
 }
 for(let z of [-466.2,-321.76,-225.23])northCrosswalk(road,road.tForZ(z),3.97,3.55);
 const c=road.at(road.tForZ(-350.19),-8.22);
 for(let i=0;i<=5;i++){
  const p=[[-.51,-35.35+i*.77]];
  for(let j=1;j<28;j++){
   const a=j*PI/28;
   p.push([-.51-(12.57-i*.88)*sin(a),-(35.35-i*.77)*cos(a)]);
  }
  p.push([-.51,35.35-i*.77]);
  c.ground(p,i%2?'paving':'squaretile');
 }
 artsCrescent(c);
 artsGroves(B);
 for(let [z,s] of [[-424,1],[-391,-1],[-359.8,1],[-341.56,1],[-337.13,-1],[-298,1],[-260,-1]]){
  const v=road.tForZ(z),[x,u]=road.pt(v,s*5.57);
  if(!northClear(x,u,.661))continue;
  const t=road.at(v,s*5.57),metal='#424e50';
  (B.streetPosts||=[]).push([t.x,t.z,.092]);
  t.cyl(0,1.726,0,.067,.092,3.51,metal,10,'metal');
  t.cyl(0,3.587,0,.376,.111,.329,'#b9b9a6',10,'metal');
  t.cyl(0,3.732,0,.356,.357,.067,'#f0eee3',10,'lit');
  t.light(0,3.816,0,1.768,'#ffe5c7');
 }
}

// From the museum crossing to the shops (04:20–08:05). Keep the white
// bars, trolley stops and shop aprons that already meet this street.
function mingdeArcadeWalk(B){
 const rd=B.data.roads.find(r=>r.id===33126282);
 if(!rd)return;
 const line=northLine(B,rd.p.slice(4)),at=z=>line.tForZ(z);
 // The same vehicular line drives the bus, the worn edge and the kerbs.
 // Stop the centre line before the crosswalks. Do not close the lateral
 // entrances with a curb or paint the shop parking spaces orange.
 const path=(z0,z1,west=true)=>{
  const t=at(z0),u=at(z1);
  line.ribbon(t,u,0,7.963,'asphalt',true);
  line.ribbon(t+.46,u-.46,0,.126,'yellow');
  for(const side of [-1,1]){
   line.ribbon(t,u,side*3.756,.113,'white');
   if(!west&&side<0)continue;
   const d=side===1?4.345:3.531;
   line.ribbon(t,u,side*(4.05+d/2),d,'clayset');
   northKerb(B,line,t,u,side*4.069,.174,true,true);
   if(u-t>18)for(let i=t+7.79+1.53*side;i<u-1.2;i+=24.32)
    northGrate(line.at(i,side*3.69));
  }
 };
 path(-211.7,-208.77,false);
 path(-198.73,-139.161,false);
 path(-121.893,-44.25);
 path(-26.73,2.03);
 for(const z of [-138.284,-121.988,-200.721])northCrosswalk(line,at(z),3.931,3.73);
 for(const z of [-14.43,-72.7,-151.3])northCover(line.at(at(z),z< -120?-1.753:2.41));
 // The continuous fence along the west footway is interrupted by the
 // south museum forecourt. Stone coping follows its own cross slope.
 function verge(z0,z1,v,w){
  const t=at(z0),u=at(z1);
  line.ribbon(t,u,v,w,'lawn');
  const n=Math.ceil((u-t)/2.08);
  const color=['#4c653e','#4a6b42','#465e3b','#3e5838'];
  const offset=v-Math.sign(v)*(w*.5-.104);
  for(let k=0;k<n;k++){
   const lo=mix(t,u,k/n),hi=mix(t,u,(k+1)/n),mid=(lo+hi)/2;
   const f=line.at(mid,v);
   const height=.56+.087*sin(mid*.358);
   if(!f.free(0,0,.64)||northJunction([f.x,f.z],[rd.id],.972,true))continue;
   line.bar(lo+.004,hi-.004,offset,.222,.255,.052,'#a5a394','granite');
   line.bar(lo+.008,hi-.008,offset,.247,.064,.197,'#cac6b8','granite');
   f.hedgeCrown(0,height*.503,0,w*.478,height*.633,1.292,color[k%4]);
   if(k%2===0)f.hedgeCrown(-Math.sign(v)*.389,height*.43,.615,
     w*.323,height*.518,.812,color[(k+1)%4],1);
  }
 }
 verge(-116.2,-95.4,9.53,2.314);
 verge(-84.2,-58.34,9.63,2.576);
 verge(-188.6,-144.235,9.357,1.752);
 verge(-25.26,-3.349,-8.612,1.931);
 // Existing trees belong to the academy and the museum. Put the stone
 // ring around their own roots. Plant the missing row beside the shops.
 for(const tree of treeList){
  if(tree.z< -121||tree.z> -44||tree.x<145||tree.x>166)continue;
  const dist=tree.x-line.pt(at(tree.z))[0];
  if(abs(dist)<4.43||abs(dist)>8.66)continue;
  const a=B.frame(tree.x,tree.z,line.at(at(tree.z)).a,tree.y);
  northWellRim(a);
 }
 for(const [z,v] of [[-194.7,5.471],[-185.934,5.423],[-176.522,5.46],[-166.51,5.549],
  [-157.42,5.376],[-147.96,5.517],[-141.04,5.49],[-117.07,5.61],[-54.31,-5.761],
  [-21.543,-5.487],[-20.61,5.493],[-11.64,-5.444],[-11.51,5.488],[-2.684,-5.416]]){
  const a=line.at(at(z),v);
  if(northClear(a.x,a.z,1.025))northTreeWell(a,10.82+1.21*sin(z*.322),'decid');
 }
 // Narrow poles with a blue base and a long straight outreach. Keep the
 // base out of the southbound lane, near-side cycles and sight triangles.
 for(const [z,dir] of [[-182.1,1],[-144.05,1],[-91.76,-1],[-59.384,1],[-16.57,1]]){
  const a=line.at(at(z),dir*4.601,dir*PI*.5);
  if(!northClear(a.x,a.z,.223))continue;
  (B.streetPosts||=[]).push([a.x,a.z,.114]);
  const blue='#225981',nickel='#b6bcb8';
  a.cyl(0,.982,0,.079,.106,2.012,blue,10,'metal');
  a.cyl(0,3.95,0,.056,.082,4.309,nickel,10,'metal');
  a.cyl(0,.152,0,.133,.152,.344,'#5e6769',9,'metal');
  a.cyl(0,1.93,0,.099,.099,.083,'#e3e6df',9,'metal');
  a.rod([0,5.896,0],[0,6.32,-1.73],.055,nickel);
  a.rod([0,6.32,-1.73],[0,6.34,-2.37],.051,nickel);
  a.box(0,6.321,-2.489,.278,.165,.871,blue,0,'metal');
  a.box(0,6.24,-2.481,.255,.061,.78,'#fff8d5',0,'lit');
  a.light(0,6.139,-2.49,2.077,'#ffe7bd');
 }
}

// A low retaining wall, black iron fence, shared parking edge and timber
// terrace. The photograph establishes their relative elevations. Exact
// stall spacing and the pergola's position along Yannan St are estimates.
function yannanStreet(B){
 const rd=B.data.roads.find(r=>r.id===1530494293);
 if(!rd)return;
 const road=northLine(B,rd.p.slice().reverse()),st=road.tForZ;
 const begin=st(-971.21),end=st(-923.1);
 road.ribbon(begin,end,0,11.89,'asphalt');
 // Clear the eastern footpath and northern intersection. The shoulder
 // closes up beside the dormitory at the lower end of the lane.
 for(let i=0;i<7;i++){
  const t=begin+3.28+i*6.32;
  const d=i<3?-4.111:-4.36;
  for(let s of [-1,1]){
   road.ribbon(t+s*2.963-.068,t+s*2.963+.068,d,2.109,'white');
   road.ribbon(t+s*2.684-.312,t+s*2.684+.312,d+1.027,.107,'white');
  }
  if(i===2||i===5)continue;
  const [x,z]=road.pt(t,d);
  const f=road.at(t,d);
  if(!f.free(0,0,.96)||!f.free(0,2,.86)||!f.free(0,-2,.86))continue;
  const top=max(f.g(-1.044,-2.379),f.g(1.044,-2.379))+.017;
  f.box(0,top-.161,0,2.156,.313,4.81,'#6c6b69',0,'flat');
  f.step(0,0,2.16,4.81,top);
  (B.carPorts||=[]).push({x,z,y:top+f.y,a:f.a+(i%2?PI:0),tag:'北山公寓东侧'});
 }
 for(let [lo,hi] of [[-971.8,-951.8],[-943.59,-927.36]]){
  const a=st(lo),b=st(hi);
  road.ribbon(a,b,5.01,1.71,'squaretile');
  for(let t=a;t<b;t+=2.056)road.bar(t,min(t+2.056,b),4.075,.189,.162,.056,'#cdc7b9');
 }
 const wall=road.trace(st(-949.5),st(-928.2),-6.747);
 northFence(B,wall,8,1.12);
 for(let s of [-945.05,-938.21,-931.68]){
  const t=st(s),[x,z]=road.pt(t,-7.89);
  if(northClear(x,z,.93))northTreeWell(road.at(t,-7.89),7.48+.75*sin(s),'decid');
 }
 const x=249.77,z=-962.75;
 const f=B.frame(x,z,-PI/2,B.g(x,z)+1.263);
 const W=12.41,D=4.87,wood='#956543',dark='#61462f',iron='#5c6b6f';
 f.clear(0,0,W+.611,D+.74);
 f.box(0,-.944,0,W,1.779,D,'#a0907e');
 f.step(0,0,W,D,0);
 for(let j=0;j<28;j++)f.box(0,-.036,(j-13.5)*D/28,W,.067,D/28-.005,wood,0,'wood');
 for(let s of [-1,1]){
  f.block(0,s*D*.491,W,.107);
  for(let i=0;i<=9;i++)f.box(W*(i/9-.5),.562,s*D*.491,.082,1.147,.081,iron,0,'metal');
  for(let y of [.187,.578,1.09])f.rod([-W/2,y,s*D*.491],[W/2,y,s*D*.491],.045,iron);
 }
 f.block(-W/2,0,.121,D);
 for(let y of [.224,.637,1.08])f.rod([-W/2,y,-D/2],[-W/2,y,D/2],.046,iron);
 for(let t of [-5.34,-2.88,.14,3.34])for(let d of [-2.03,1.13]){
  f.box(t,1.453,d,.138,2.964,.141,dark,0,'wood');f.block(t,d,.134,.145);
 }
 for(let k=0;k<23;k++)f.box(-5.498+k*.411,2.993,-.407,.135,.133,3.741,wood,0,'wood');
 for(let d of [-2.03,1.13])f.box(-.991,2.846,d,9.342,.211,.196,dark,0,'wood');
 f.box(-.956,2.846,-.458,9.311,.107,3.448,'#bf9c75',0,'wood');
 f.box(-5.373,1.495,-.782,.103,2.843,2.61,'#dddbc9');
 f.frame(-5.315,-.726,PI/2).sign(0,1.761,.018,.648,1.621,'咖啡','#6a4435',null,0,'kai');
 for(let k=0;k<3;k++){
  const t=-4.126+2.913*k;
  f.box(t,.742,-1.047,1.232,.101,1.346,'#574738',0,'wood');
  f.cyl(t,.344,-1.047,.061,.094,.725,dark,8,'metal');
  f.block(t,-1.047,1.174,1.346);
  for(let sign of [-1,1]){
   f.box(t+sign*.937,.411,-1.047,.507,.801,.594,dark,0,'wood');
   f.block(t+sign*.937,-1.047,.533,.571);
  }
  f.oval(t,.856,-1.133,.151,.216,.145,'#526539','leaf');
 }
 // A short rail and a shaded resting place facing the orange dorms.
 const stop=f.frame(4.724,-1.244);
 buildBench(stop);
 for(let k=0;k<8;k++){
  const u=-5.062+k*1.097;
  f.rod([u,2.832,1.142],[u,2.524,1.142],.018,iron);
  f.oval(u,2.423,1.142,.086,.117,.086,'#ffe2a5','lit');
  if(k%3===0)f.light(u,2.363,1.142,.826,'#ffe7ac');
  if(k%2===0)continue;
  f.cyl(u,.147,1.986,.201,.144,.329,'#a5654e',9);
  f.oval(u,.454,1.986,.247,.389,.207,'#5c7142','leaf');
 }
 const exit=f.frame(W/2,.076,PI/2);
 const run=3.251,drop=exit.g(0,run);
 for(let j=0;j<9;j++){
  const p=(j+.5)*run/9,y=drop*(j+1)/10;
  exit.box(0,y-.337,p,2.63,.667,run/9+.002,'#ad9c8d');
  exit.step(0,p,2.633,run/9+.024,y);
 }
 for(let s of [-1,1]){
  const k=s*1.312;
  exit.rod([k,.939,0],[k,drop+.974,run],.046,wood);
  for(let i=0;i<4;i++)exit.box(k,.457+drop*i/3,run*i/3,.073,1.061,.069,dark,0,'wood');
  exit.block(k,run*.5,.072,run);
  exit.block(s*1.88,0,1.094,.111);
 }
}

// Three floors at the 博留 campus stop. Retain the OSM footprint and put
// the main public entrance on the edge with space for the paved forecourt.
function boyuanDiningHall(B,info,bb){
 const base=B.g(bb.l,bb.z+12.61)+.57;
 const f=B.frame(bb.l,bb.z,-PI/2,base),W=bb.d,D=bb.w,L=W/2,h=15.42;
 const stone='#deddd6',frame='#514e4d',glass='#697e86',cream='#d7d3ca',joint='#adaaa1';
 B.barrier(info.p);
 f.box(0,h*.5-.54,-D*.5,W,h+1.08,D,'#b7735f',0,'brick');
 f.box(0,h-.04,-D*.5,W+.21,.188,D+.14,'#838583',0,'roof');
 for(let s of [-1,1]){
  const a=f.frame(s*L,-D*.5,s*PI/2);
  a.facade([-D*.5,0,.013],[D*.5,0,.013],h-.18,16,3,stone);
  for(let j=0;j<4;j++)a.box(0,j*h/3-.12,.047,D+.11,.362,.187,cream);
  for(let k=-2;k<=2;k++)a.box(k*D/5,h*.5,.136,.21,h,.254,stone);
  a.box(s*(-D*.5+3.61),h*.5,.149,7.22,h,.296,stone);
  if(s<0){
   const sign=a.frame(D*.5-3.58,.32);
   sign.box(0,3.2,0,4.64,.991,.121,'#983543');
   sign.sign(0,3.24,.083,4.19,.63,'博园餐厅','#fff0dd',null,0,'kai');
   sign.sign(0,2.36,.071,4.58,.46,'西侧入口  →','#47525b');
  }
 }
 const back=f.frame(0,-D,PI);
 back.facade([-L,0,.014],[L,0,.014],h,12,3,'#bb816b',3);
 for(let j=0;j<3;j++)back.box(0,(j+1)*h/3-.08,.071,W+.12,.27,.23,cream);
 for(let j=0;j<3;j++){
  const x=(j-1)*8.62;
  f.box(x,h+.74,-D*.67,5.65,1.42,3.64,'#b3b3aa');
  f.box(x,h+1.49,-D*.67,5.89,.129,3.88,stone);
  for(let s of [-1,1])f.cyl(x+s*1.47,h+1.588,-D*.67,.973,.973,.086,'#555955',12,'metal');
 }
 // Cream panels and deep vertical fins on the left. A red seal stands
 // above the plum trees. An open grille spans the recessed doors on the right.
 const end=-.98,u=(end-L)/2;
 f.box(u,h*.5-.452,1.88,end+L,h+.904,3.76,stone);
 f.block(u,1.88,end+L,3.76);
 for(let j=0;j<=9;j++){
  const x=mix(-L+.051,end-.071,j/9);
  f.box(x,h*.49,3.758,.026,h,.049,joint);
 }
 for(let j=1;j<8;j++)f.box(u,j*h/8,3.758,end+L,.026,.047,joint);
 f.box(-10.9,4.628,3.811,10.96,9.674,.094,'#806c64');
 for(let k=0;k<6;k++){
  const x=-15.54+1.872*k;
  f.box(x,11.691,3.812,1.028,2.34,.106,frame);
  f.box(x,11.641,3.872,.904,2.129,.061,glass,0,'glass');
  f.box(x,11.702,3.913,.99,.078,.115,frame,0,'metal');
  f.box(x,5.724,3.901,.997,7.411,.166,frame);
  for(let j=0;j<3;j++)f.box(x,3.292+j*2.46,4.026,.872,2.326,.081,glass,0,'glass');
  for(let j=0;j<2;j++)f.box(x,4.12+j*2.46,4.036,1.05,.756,.139,cream);
 }
 f.block(-10.84,3.898,11.24,.36);
 for(let j=0;j<7;j++){
  const x=-16.46+j*1.872;
  f.box(x,4.601,4.047,.839,9.62,.719,stone);
  f.block(x,4.047,.839,.719)
 }
 f.box(-10.84,9.618,4.039,12.26,.481,.711,cream);
 f.oval(-18.54,12.31,3.892,1.234,1.869,.14,'#8e2937','flat',14);
 f.sign(-18.539,12.31,4.056,1.2,2.626,'博园','#f9e1bf',null,0,'kai');
 // The glazed stairwell has a second set of mullions around the corner.
 const stairs=f.frame(1.37,3.143);
 stairs.box(0,h*.494,-1.538,4.722,h,3.12,glass,0,'glass');
 stairs.block(0,-1.53,4.677,3.057);
 for(let [x,z,yaw,w] of [[0,.061,0,4.71],[2.399,-1.52,PI/2,3.16]]){
  const a=stairs.frame(x,z,yaw);
  for(let j=0;j<=3;j++)a.box(w*(j/3-.5),7.659,.018,.089,h,.117,frame,0,'metal');
  for(let j=0;j<9;j++)a.box(0,.292+j*1.853,.038,w,.095,.117,frame,0,'metal');
 }
 f.box(6.722,7.522,.081,5.88,15.08,.178,'#b37a68',0,'brick');
 for(let x of [4.742,7.296]){
  f.box(x,5.871,.189,1.084,11.877,.152,frame);
  f.block(x,.174,1.084,.4);
  for(let j=0;j<5;j++)f.box(x,1.141+j*2.336,.308,.937,2.199,.132,glass,0,'glass');
 }
 for(let k=0;k<13;k++)f.box(3.844+k*1.327,h-.66,1.813,.693,.76,3.797,cream);
 f.box((3.65+L)/2,h-.671,3.527,L-3.61,1.43,.597,stone);
 f.box(u+(end+L)*.5+2.38,h-.671,3.527,4.78,1.43,.597,stone);
 f.cyl(L-.549,7.065,3.376,.463,.471,14.824,cream,16,'metal');
 f.block(L-.549,3.376,.85,.85);
 const door=f.frame(13.016,.214);
 door.box(0,5.841,.041,9.883,11.642,.256,frame,0,'metal');
 door.block(0,.061,9.883,.593);
 for(let k=0;k<6;k++)for(let j=0;j<4;j++){
  const x=(k-2.5)*1.595;
  door.box(x,1.364+2.691*j,.216,1.508,2.562,.113,j?'#6e888e':'#405c63',0,'glass');
  if(!j){
   door.box(x,1.548,.308,1.496,.071,.087,'#bca871',0,'metal');
   door.rod([x+.596,.861,.394],[x+.596,1.652,.394],.036,'#cbc8b5',8);
  }
 }
 for(let x of [-4.886,-1.613,1.613,4.886]){
  door.box(x,5.768,.459,.352,11.591,.677,'#a86f5d',0,'brick');
  door.block(x,.459,.352,.677)
 }
 for(let j=0;j<3;j++)door.box(0,2.734+2.702*j,.322,9.55,.196,.141,'#cab998',0,'metal');
 door.box(0,11.638,1.116,10.197,2.875,2.429,cream);
 for(let j=1;j<7;j++)door.box((j-3.5)*1.689,11.648,2.329,.024,2.849,.029,joint);
 door.sign(.029,11.556,2.351,8.906,1.669,'博园餐厅','#71645b',null,0,'kai');
 door.sign(0,11.616,2.397,8.906,1.674,'博园餐厅','#fffbef',null,0,'kai');
 for(let j=-2;j<=2;j++)door.cyl(j*1.843,10.181,1.619,.146,.146,.061,'#ffe9b9',9,'lit');
 for(let x of [-2.866,2.866])door.light(x,10.11,1.61,2.09);
 door.box(0,-.592,1.98,11.642,1.18,3.968,'#b4ab96');
 door.step(0,1.98,11.641,3.969,0);
 for(let j=0;j<3;j++){
  const z=4.168+.437*j,y=door.g(0,5.29)*(j+1)/4;
  door.box(0,y-.32,z,11.629,.635,.453,j%2?'#b5ad9e':'#c4bcaa');
  door.step(0,z,11.629,.452,y);
 }
 for(let s of [-1,1]){
  const x=s*5.07;
  door.cyl(x,.372,2.26,.59,.38,.811,'#635043',9);
  door.block(x,2.26,.877,.85);
  for(let j=0;j<9;j++)door.beam([x,.73,2.26],[x+.814*sin(j*2.399),1.291+.17*sin(j),2.26+.814*cos(j*2.399)],.192,.12,'#476340','leaf');
 }
 info.door=door.pt(0,1.676);info.face=f.a;
 // Forecourt access stays on the east side of the bus stop. Stagger
 // parking with tree islands and leave a lane opposite the main door.
 f.clear(0,14.2,43.273,28.62);
 f.ground([[-21.42,.1],[21.95,.1],[22.769,26.333],[13.16,31.167],[-7.51,35.914],[-21.55,39.3]],'squaretile');
 f.ground(rectAt(-10.74,11.21,21.328,5.5),'paving');
 for(let x of [-17.32,-12.84,-8.68,-4.31,-1.674]){
  f.hedge(x,5.634,2.776,.623,1.766);
  f.tree(x,5.594,4.04+.92*sin(x),'cherry');
 }
 for(let k=0;k<6;k++){
  const x=-18.155+2.824*k+(k>=3?2.98:0),z=11.163;
  const y=max(f.g(x-.943,z+2.181),f.g(x+.943,z+2.181))+.019;
  f.box(x,y-.155,z,2.689,.301,5.326,'#bbb8b0');
  f.step(x,z,2.692,5.323,y);
  for(let s of [-1,1])f.box(x+s*1.264,y-.003,z,.094,.023,5.269,'#eee9de');
  f.box(x,y+.074,z-2.218,1.81,.155,.181,'#7e8182');
  if(k===2||k===4)continue;
  const [u,v]=f.pt(x,z);
  (B.carPorts||=[]).push({x:u,z:v,y:y+base,a:f.a,tag:'博园餐厅西侧'});
 }
 for(let x of [-20.593,-9.629,1.459]){
  f.hedge(x,11.273,1.842,.47,4.636);
  f.tree(x,11.077,7.628+sin(x),'ginkgo');
 }
 for(let x of [-15.04,8.6,18.09]){
  f.hedge(x,24.899,4.457,.64,1.734);
  f.tree(x,24.952,8.423+.41*sin(x),'decid');
 }
 f.lamp(-9.664,14.166,4.458);
 f.lamp(4.089,8.298,4.458);
 return true;
}

// 空地复核。东区看台与体育馆之间是场外步道和窄柏树岛，北山与东山各栋
// 从巷道连到真实楼廓上的入口。照片只能确定绿地、围栏和铺装类型，
// 未拍到的细部按各院净宽布置，不能用这些小路推断校内实际通行权限。
function northCourtyards(B){
 const R=randomSeed(20270415);
 const silver='#a2adab',ink='#4e5756',stone='#c8bdaa';
 function free(x,z,r=.5){
  return !isRoad(x,z,r)&&northClear(x,z,r);
 }
 function tree(x,z,h=6,k='decid'){
  if(free(x,z,.97))B.tree(x,z,h,k);
 }
 function cypress(x,z,h){
  if(!free(x,z,.58))return;
  const f=B.frame(x,z,R()*PI,B.g(x,z)),r=h*.117;
  const color=['#334f39','#2d4932','#3a5739','#466746','#4c6d42'];
  f.cyl(0,1.84,0,r*.11,r*.21,3.72,'#70503a',6,'bark');
  for(let i=0;i<6;i++){
   const y=h*(.21+i*.127),w=r*(1.05-i*.112);
   f.oval(0,y,0,w*.904,h*.193,w,color[max(0,i-1)],'evergreen');
   if(i<5){
    const a=i*2.395;
    f.oval(w*sin(a)*.61,y+h*.029,w*cos(a)*.61,w*.58,h*.132,w*.63,color[i],'evergreen');
   }
  }
  f.oval(.016,h*.924,0,r*.237,h*.12,r*.25,'#4b6745','evergreen');
  f.block(0,0,.69,.68);f.clear(0,0,1.6,1.6);
 }
 function kerb(path){
  const f=northLine(B,path),n=Math.ceil(f.length/2.6);
  for(let i=0;i<n;i++)f.bar(f.length*i/n,f.length*(i+1)/n,0,.161,.178,.037,stone);
 }
 function bin(x,z,angle){
  if(!free(x,z,.706))return;
  const f=B.frame(x,z,angle,B.g(x,z)),part=furnitureParts(f);
  // The path at the sports hall falls across the two doors. Sink the
  // shared plinth past its low corner while keeping the rim horizontal.
  let low=-.018;
  for(const u of [-.49,.49])for(const v of [-.177,.177])low=min(low,f.g(u,v)-.012);
  part(0,(.094+low)*.5,0,.98,.094-low,.354,ink);
  if(typeof groundShade==='function')groundShade(x,z,1.06,.514,angle,.81);
  for(const i of [-1,1]){
   const u=i*.268;
   part(u,.398,0,.507,.618,.414,i<0?'#244a69':'#39464b');
   part(u,.404,.204,.461,.566,.027,i<0?'#386992':'#607074',0,'metal',2);
   part(u,.559,.219,.214,.073,.01,i<0?'#dbe7f0':'#e4e8ea',0,'metal',2);
   f.sign(u,.559,.226,.139,.036,i<0?'可回收物':'其他垃圾','#203a43');
   // Recess each opening below the folded lip. The front and rear
   // returns meet the side pieces without overlapping their top faces.
   part(u,.708,0,.479,.009,.38,'#162022');
   for(const side of [-1,1]){
    part(u,.734,.185*side,.515,.061,.054,'#8e9d9f');
    part(u+side*.236,.734,0,.043,.061,.316,'#8e9d9f')
   }
   part(u+i*.172,.418,.222,.021,.118,.017,'#1f3038',0,'metal',2);
   part(u+i*.169,.428,.235,.024,.094,.016,'#a8b4b4',0,'metal',2);
   part(i*.486,.852,-.169,.047,.217,.066,silver);
  }
  part(0,.944,0,1.1,.049,.483,silver,.07);
  f.block(0,0,1.074,.439);
 }
 function cycleBay(x,z,a,n,tag,cover,reach=3.81){
  const width=n*.866,d=2.72,f=B.frame(x,z,a,B.g(x,z));
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   if(!free(...f.pt(width*.5*i,d*.5*j),.32))return;
  }
  f.clear(0,0,width+1,d+.33);
  f.ground(rectAt(0,0,width+.8,d+.33),'paving');
  // Bring the stand up to the path. Keep a paved exit facing the lane.
  f.ground(rectAt(0,(1.42+reach)*.5,width+.27,reach-1.42),'paving');
  for(let i=0;i<=n;i++)f.ground(rectAt((i-n*.5)*.866,0,.096,d-.15),'white');
  for(let j of [-1,1])f.ground(rectAt(0,j*(d-.15)*.5,width,.091),'white');
  (B.bikePorts||=[]).push({x,z,a,w:width+.02,d,tag});
  if(!cover)return;
  // A shallow, arched canopy with independent end frames and a rain gutter.
  const w=width*.5+.33,roof=t=>[2.421+.331*sin(t*PI),2.99*t-1.487];
  for(const side of [-1,1]){
   for(const t of [0,.95]){
    const [h,v]=roof(t),g=f.g(side*w,v);
    f.box(side*w,(h+g)*.5,v,.088,h-g,.086,'#507673',0,'metal');
    f.block(side*w,v,.113,.132);
   }
   for(let i=0;i<6;i++){
    const p=roof(i/6),q=roof((i+1)/6);
    f.rod([w*side,...p],[w*side,...q],.055,'#46736d',6);
    if(side<0)continue;
    f.face([[-w,...p],[-w,...q],[w,...q],[w,...p]],i%2?'#789a9c':'#749696','metal');
   }
  }
  for(let j=0;j<=4;j++){
   const [h,v]=roof(j/4);
   f.box(0,h,v,width+.852,.073,.082,'#bed0cc',0,'metal');
  }
 }
 function sportsApproach(){
  const slab=[[202,174.8],[212,172.5],[222,174.31],[232.22,179.49],[244.2,189.61],[256,204.54]];
  B.path(slab,4.23,'pinkwalk');
  B.path([[201.76,159.27],[201.94,172.76]],4.24,'paving');
  B.path([[203.88,163.2],[244.4,163.2],[261.41,165.29],[283.96,165.23]],2.64,'path');
  B.path([[224.33,175.54],[243.27,179.84],[257.35,174.86],[271.65,174.83]],3.27,'paving');
  B.path([[247.49,164.19],[248.51,176.81],[257.62,187.89],[260.26,206.7],[264.41,210.62]],4.07,'paving');
  const island=[[209.31,165.32],[229.07,165.33],[242.42,169.42],[243.84,177.42],[233.62,175.4],[213.63,169.08]];
  B.ground(island,'lawn');
  for(let i=0;i<island.length;i++)kerb([island[i],island[(i+1)%island.length]]);
  for(let i=0;i<3;i++){
   B.hedge(216.51+i*5.14,167.024,4.94,.474,2.1);
   cypress(215.48+i*3.25,167.22,6.93+i*.95);
   cypress(235.78+i*2.55,171.21+i*.502,7.65+R()*1.87);
   cypress(246.86+i*2.57,185.14+i*2,5.91+R()*1.27);
  }
  B.hedge(238.81,172.65,7.57,.411,2.84,-.193);
  northFence(B,[[210,165.33],[229.07,165.33]],3,.81,'silver');
  northFence(B,[[232.2,174.93],[242.6,177.22]],3,.81,'silver');
  for(let [x,z,a] of [[216.26,170.08,0],[239.14,175.48,PI-.17],[253.27,186.73,PI/2]]){
   if(free(x,z,1.05))B.bench(x,z,a);
  }
  bin(212.92,169.89,-.27);
  B.lamp(225.74,170.72,4.13);B.lamp(244.15,175.48,4.13);
  for(let j=0;j<4;j++)tree(253.79+2.44*j,166.79,6.51+1.24*R(),j%2?'cherry':'pine');
  // Service walk and flowering trees in the gap south of the training hall.
  B.path([[261,345],[277,345],[299.56,345],[302.41,348.73],[302.46,356.12]],2.71,'pinkwalk');
  B.path([[266.02,352.92],[275.16,353.15],[276.39,337.88]],2.68,'paving');
  B.path([[295.3,337],[295.3,355.49]],2.47,'paving');
  for(let [x,z] of [[268,341.29],[272.2,341.61],[280.1,341.66],[285.13,341.58],[290.46,341.62],
                    [271.02,349.25],[281.65,349.53],[287.01,349.84],[292.02,349.07],[299.05,351.4]]){
   tree(x,z,4.465+R()*1.02,'cherry');
  }
  B.hedge(285,347.681,11.83,.432,1.16);
  northFence(B,[[278.56,346.877],[292.45,346.877]],3,.82,'silver');
  if(free(301.54,342.12,1))B.bench(301.54,342.12,.25);
  bin(299.1,341.99,0);
  // East parking court, with a through aisle and pavement along the wall.
  B.path([[349.64,335.23],[349.64,383.21],[354.91,391.57],[368.32,394.75]],6.346,'asphalt');
  B.path([[338.94,341],[338.94,390.39],[336.37,392.14],[312,392.42]],2.954,'paving');
  B.path([[331.6,336.66],[331.6,341],[350.29,341]],2.97,'pinkwalk');
  const x=343.94,t=349.38,n=12,spacing=2.614;
  B.ground(rectAt(x,t+n*spacing*.5,5.711,n*spacing+.59),'asphalt');
  for(let i=0;i<=n;i++){
   const z=t+i*spacing;
   B.ground(rectAt(x,z,5.216,.114),'white');
   if(i===n)break;
   B.ground(rectAt(x+2.61,z+.243,.115,.562),'white');
   if([0,2,3,5,7,8,10].includes(i))(B.carPorts||=[]).push({x,z:z+spacing*.5,a:i===5?-PI/2:PI/2,tag:'训练馆南侧'});
  }
  B.ground(rectAt(x-2.61,t+n*spacing*.5,.108,n*spacing),'white');
  northFence(B,[[340.917,t-.76],[340.917,t+n*spacing+.76]],3,.86,'silver');
  for(let j=0;j<7;j++){
   const x=354.31+.41*sin(j),z=t-3.96+j*5.912;
   B.hedge(x,z,1.48,.491,4.651);
   tree(x,z,6.97+R()*1.69,j%3?'ginkgo':'decid');
  }
  for(let z of [346.9,364.23,381.48])B.lamp(353.49,z,4.31);
  for(let j=0;j<6;j++)B.ground(rectAt(347.63+j*.813,340.86,.48,2.33),'white');
  const f=B.frame(353.86,342.39,PI,B.g(353.86,342.39));
  f.box(0,1.102,0,.098,2.21,.098,silver,0,'metal');
  f.sign(0,2.179,.064,.772,.78,'P','#ffffff','#255990');
 }
 function eastCourts(){
  // Doorways are sometimes offset from the centre of each block. Fan the
  // service path out at the entrance, and leave breaks in the garden rails.
  const lanes=[
   [-647.82,320.1,386.23,[344.6,371.59]],[-619.16,320.43,388.36,[345.91,373.91]],
   [-587.59,321.11,391.16,[357.31]],[-557.83,321.82,394.22,[359.78]],
   [-526.93,322.66,397.76,[361.02]],[-494.84,323.36,400.71,[363.44]]
  ];
  for(const [i,[z,left,right,doors]] of lanes.entries()){
   const V=x=>z-(x-left)*.0188;
   B.path([[left,z],[right,V(right)]],3.62,i%3===2?'brick':'path');
   const back=z+3.64;
   if(i===2)cycleBay(338.54,back,PI,10,'东山二十五栋',true);
   if(i===4)cycleBay(379.7,back-.41,PI,8,'东山二十七栋',false);
   for(const x of doors){
    const y=B.data.buildings.find(a=>a.door&&abs(a.door[0]-x)<.21&&a.door[1]<z&&a.door[1]>z-13);
    if(y)B.path([y.door,[x,V(x)]],3.473,'paving');
   }
   const from=left+7.41,to=right-8.81;
   let start=from;
   for(let door of [...doors,to+4.25]){
    const end=door-4.25;
    if(end-start>5.23){
     if(i%2===0||start===from)northFence(B,[[start,V(start)-2.57],[end,V(end)-2.57]],3,.789,i%2?'iron':'silver');
     for(let t=start+2.35;t<end-1.2;t+=7.683){
      const v=V(t)-4.527;
      tree(t,v,5.93+R()*2.46,(i+round(t))%3?'decid':'cherry');
      if(free(t+1.53,v,.62))B.hedge(t+1.53,v,2.66,.51,1.28,.019);
     }
    }
    start=door+4.25;
   }
   for(let x=left+11.1;x<right-8;x+=10.37){
    const v=V(x)+4.081;
    if(!overlaps(reserved,x,v,1.49))tree(x,v,5.66+R()*1.81,i%2?'pine':'cherry');
   }
   for(let x of [left+7.18,right-7.75]){
    const v=V(x)+2.42;
    if(free(x,v,.464))B.lamp(x,v,3.86);
   }
   if(i%2===0){
    const x=doors[0]+5.83,v=V(x)+2.557;
    if(free(x,v,1.08)&&!overlaps(reserved,x,v,1.13))B.bench(x,v,PI+.02);
   }else bin(left+11.1,V(left+11.1)+2.533,PI+.02);
  }
  // 博留三舍 and 四舍. Red paving, tall white façades and open grass.
  B.path([[443.45,-613.61],[443.8,-609.51],[460.16,-610.12],[468.88,-615.51],[471.83,-639.36],
          [468.32,-664.32],[463.48,-674.61]],3.1,'brick');
  B.path([[470.33,-629],[456.58,-631.4],[442.57,-631.16],[439.77,-635.73],[438.06,-655.36],
          [441.93,-659.31],[469.02,-659.83]],2.528,'paving');
  B.path([[471.81,-644.7],[492.76,-646.57]],3.53,'path');
  cycleBay(465.22,-642.34,PI/2,12,'博留三舍',true,5.51);
  for(const [x,z] of [[441.58,-651.81],[453.26,-656.47],[447.68,-636.93],[457.07,-634.95],[466.26,-624.83],
                      [478.64,-636.27],[478.22,-652.45],[466.57,-611.03],[453.02,-612.17]]){
   tree(x,z,5.99+R()*2.31,x<460?'decid':'pine');
  }
  cypress(442.25,-645.95,4.88);cypress(445.37,-647.29,5.69);
  northFence(B,[[441.97,-635.26],[451.71,-635.64]],3,.828,'silver');
  for(let x of [445.81,450.53])B.bench(x,-633.78,.035);
  B.hedge(449.71,-656.31,7.16,.514,1.58);
  bin(470.28,-627.36,-PI/2);
  B.lamp(466.46,-631.73,4.17);B.lamp(463.62,-657.13,4.17);
  B.path([[487.05,-552.6],[504.18,-553.62],[533.06,-555.12],[546.1,-556.33]],2.575,'brick');
  B.path([[524.91,-561.8],[525.07,-551.2]],4.424,'paving');
  for(let x of [498.11,502.16,506.59,511.41,517.52,531.52,536.42,540.86]){
   tree(x,-558.86-(x-515)*.021,5.27+R()*1.61,x<512?'pine':'decid');
  }
  northFence(B,[[505.88,-555.98],[519.86,-556.82]],3,.862,'silver');
  B.bench(511.31,-557.46,.112);B.lamp(520.31,-557.3,4.12);
 }
 function northHalls(){
  // The western branch starts at the foot of the existing stone steps.
  const spine=[[60.19,-906.87],[69.82,-908.63],[93.29,-911.37],[112.43,-912.04],
               [123.66,-915.2],[136.81,-915.2],[155.86,-914.32]];
  B.path(spine,3.22,'pinkwalk');
  B.path([[79.91,-916.87],[80.69,-909.95]],3.68,'paving');
  B.path([[155.91,-919.91],[156.11,-914.28]],3.588,'paving');
  B.path([[137.89,-915.22],[139.48,-899.72],[139.68,-886.06],[132.62,-880.31],[91.68,-881.09],[61.14,-882.35]],3.71,'path');
  B.path([[90.32,-885.76],[91.4,-880.69]],3.59,'paving');
  B.path([[70.47,-908.72],[70.11,-893.28],[71.56,-881.82]],2.54,'path');
  for(const [x,z,h] of [[72.9,-915.87,5.8],[76.11,-913.02,5.53],[86.62,-914.86,5.22],[109.37,-915.58,6.13],
   [141.88,-918.95,5.47],[144.84,-917.82,4.89],[96.87,-877.54,5.74],[99.81,-877.63,5.61]])cypress(x,z,h);
  northFence(B,[[84.42,-913.77],[101.01,-914.22],[110.27,-914.54]],3,.83,'rail');
  northFence(B,[[136.61,-910.73],[137.03,-899.34],[137.28,-891.81]],3,.93,'rail');
  for(const [x,z] of [[75.19,-905.31],[82.72,-906.14],[97.63,-915.85],[115.95,-904.39],[149.87,-909.29],
                      [144.44,-900.58],[145.35,-889.63],[119.78,-885.06],[104.3,-884.95],[79.73,-878.95]]){
   tree(x,z,5.98+R()*2.982,x>130?'decid':'ginkgo');
  }
  B.bench(87.56,-913.01,.021);B.bench(99.42,-913.15,.021);
  B.lamp(83.83,-913.48,3.81);B.lamp(144.91,-911.92,3.88);B.lamp(94.63,-883.79,4.21);
  bin(106.21,-913.69,.032);
 }
 sportsApproach();eastCourts();northHalls();beishanForecourts(B);
}
