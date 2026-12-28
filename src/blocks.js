
// Secondary buildings use their individual footprint edges, with varying heights,
// roofs, bays, plinths, entrance canopies and dormitory balcony rails.
function genericCampus(B,checkpoint){return assembleInStages(secondaryBlocks(B),checkpoint)}
function* secondaryBlocks(B){
 const r=randomSeed(1748),pick1=a=>pick(a,r);
 const limestone=['#d9c8ad','#dbc5a8','#d8cebb','#cbbca9','#e3daca','#ded4c5'];
 const brick=['#b8745b','#ad614f','#b5775d','#a56854','#985c4c'];
 const concrete=['#b5b3a7','#acb0ae','#bbbdb8','#c6c5be'];
 const ip=new Set([277568583,544330659,1381605755,1381605740,300180522,1381605738,1381605744,1381605761,1381605724]);
 // Same opening proportions as the four facade materials. Keep the first
 // physical sill just below the painted frame, even on a sloping street.
 const sillW=[.692,.744,.998,.626],sillY=[.215,.207,.148,.194];
 function lowerStoreys(f,len,bays,pitch,floors,style,named,entrance){
  const stride=len/bays,old=forcedLOD,brown=style===3;
  const stone=brown?'#d3c4aa':'#c4c5bd',pipe=brown?'#7a6358':'#788381';
  forcedLOD=2;
  const sill=pitch*sillY[style]-.052;
  for(let j=0;j<bays;j++){
   const x=stride*(j+.5-bays/2),g=f.g(x,.3);
   const byDoor=entrance>0&&Math.abs(x)<entrance+stride*sillW[style]*.5;
   if(!byDoor&&style!==2&&sill>g+.168)f.box(x,sill,.102,stride*sillW[style],.115,.297,stone);
   if(named&&floors>2&&style!==2&&sill+pitch>g+.168&&(!byDoor||sill+pitch>f.g(0,0)+4.22))
    f.box(x,sill+pitch,.098,stride*sillW[style],.106,.281,stone);
   if(!byDoor&&g< -1.21&&j%2===0){
    // The vents and bed joints break up the tall exposed downhill plinth.
    const y=Math.max(g+.533,-1.226);
    f.box(x,y,.052,1.062,.44,.127,'#505a5a');
    for(const a of [-.127,0,.127])f.box(x,y+a,.127,1.035,.042,.053,'#9a9c93');
    f.box(x,y-.274,.082,1.22,.102,.276,stone);
   }
  }
  if(style===2)for(let i=0;i<Math.min(floors,2);i++)f.box(0,sill+i*pitch,.162,len,.123,.321,stone);
  // Fall pipes are offset from the corner pilasters and run all the way
  // down to the local grade. Use one per short face and two on long walls.
  if(named&&len>13)for(const s of len>42?[-1,1]:[1]){
   const x=s*(len*.5-.316),g=f.g(x,.421),top=pitch*floors-.194;
   f.box(x,(top+g)*.5,.218,.116,top-g,.126,pipe);
   f.box(x,g+.277,.237,.168,.618,.186,'#5b6360');
   f.box(x,g+.11,.377,.165,.159,.291,pipe);
   for(let j=0;j<3;j++)f.box(x,g+.764+(top-g-1.584)*j*.5,.183,.163,.062,.264,'#969890');
  }
  forcedLOD=old;
 }
 let doors=0,done=0;
 for(let info of world.buildings){
  if(!(++done%32))yield done/world.buildings.length;
  if(typeof alignNorthFootprint==='function')alignNorthFootprint(info);
  let {p,id,n,k,l,c}=info;
  let bb=bounds(p);objects.add({...bb,p,id,n},p,6);
  if(info.custom||ip.has(id))continue;
  let dorm=k==='dormitory'||k==='apartments',west=bb.x< -716&&c,lab=/研究|实验室|厂|船池|汽/.test(n);
  let red=west||/知.|博留|大工西山[12][0-9]舍/.test(n)||(c&&r()<.12&&!lab);
  let concreteStyle=!c||lab||/灰楼|图书馆|活动中心|海映/.test(n);
  let color=pick1(red?brick:concreteStyle?concrete:limestone);
  let roofColor=pick1(['#757b78','#87847e','#7c8180','#777673','#777f83']);
  const terrace=dorm&&r()<.26;
  const h=(dorm?3.14:lab?4.45:3.86)*l,hs=p.map(pt=>terrain(...pt));
  let base=terrain(bb.x,bb.z)+.12;let low=min(...hs)-.4;
  let variant=red?3:dorm?1:lab&&r()<.63?2:0;
  // Consume the same per-roof samples even when the surveyed building
  // below provides its own roof. This keeps the rest of campus deterministic.
  const plantCount=min(bb.w,bb.d)>9&&c?clamp(floor((bb.w*bb.d)/482),1,6):0;
  if(info.quad||info.research||(typeof eastBuilding==='function'&&eastBuilding(B,info,bb))||
     (typeof northBuilding==='function'&&northBuilding(B,info,bb))||
     (typeof lakesideBuilding==='function'&&lakesideBuilding(B,info,bb))||
     (typeof academicBuilding==='function'&&academicBuilding(B,info,bb))){
   for(let i=0;i<plantCount;i++){r();r()}
   if(info.door)doors++;
   continue;
  }
  let roof=base+h+.18;
  let shape=p.map(t=>new T.Vector2(...t));
  let tris=T.ShapeUtils.triangulateShape(shape,[]);
  for(let tri of tris){
   let a=tri.map(i=>[p[i][0],roof,p[i][1]]);
   if((a[1][0]-a[0][0])*(a[2][2]-a[0][2])-(a[2][0]-a[0][0])*(a[1][2]-a[0][2])>0)a.reverse();
   B.face(a,roofColor,'roof');
  }
  let area=0;for(let i=0;i<p.length;i++){let a=p[i],b=p[(i+1)%p.length];area+=a[0]*b[1]-a[1]*b[0]}
  const edges=[],details=[];
  for(let i=0;i<p.length;i++){
   let a=p[i],b=p[(i+1)%p.length];if(area>0)[a,b]=[b,a];
   let dx=b[0]-a[0],dz=b[1]-a[1],len=hypot(dx,dz);if(len<.045)continue;
   let yaw=-atan2(dz,dx),cx=(a[0]+b[0])*.5,cz=(a[1]+b[1])*.5;
   let front=B.frame(cx,cz,yaw,base);
   if(len>2.85)B.facade([a[0],base,a[1]],[b[0],base,b[1]],h,max(1,round(len/(lab?4.7:dorm?3.28:3.72))),l,color,variant);
   else front.face([[-len*.5,0,0],[len*.5,0,0],[len*.5,h,0],[-len*.5,h,0]],color,red?'brick':'stone');
   front.face([[-len/2,low-base,0],[len/2,low-base,0],[len/2,.02,0],[-len/2,.02,0]],'#8d8579');
   front.box(0,h+.177,0,len+.22,.37,.36,red?'#ddd5c5':'#d3d2ca',0,'stone');
   if(!c||len<3.6)continue;
   front.box(0,h-.15,.097,len+.23,.172,.395,red?'#673e36':'#b7a991');
   front.box(0,.3,.07,len+.04,.62,.16,'#867c71');
   if(len>10){
    let nBays=max(2,round(len/(dorm?3.28:lab?4.7:3.72))),stride=len/nBays;
    let sx=sin(yaw),sz=cos(yaw),flag=0;
    for(let v=2;v<28;v+=2){
     if(isRoad(cx+sx*v,cz+sz*v,.3)){flag=30-v;break}
    }
    let valid=!inPoly(cx+sx*3,cz+sz*3,p)&&!overlaps(objects,cx+sx*4,cz+sz*4,1);
    const edge={front,cx,cz,yaw,len,nBays,sc:flag+min(24,len*.5)+sz*3};
    if(valid)edges.push(edge);
    details.push(edge);
    if(!lab&&nBays>=3){
     for(let j=0;j<=nBays;j+=dorm?2:3){
      front.box((j-nBays/2)*stride,h*.49,.062,.22,h*.98,.178,red?'#944d40':'#e6ddcc',0,red?'brick':'stone')
     }
    }
    for(let j=1;j<l;j++){
     let y=h*j/l;
     if(dorm||variant===2||j===1||j===l-1)front.box(0,y,.049,len+.075,variant===2?.3:.143,.243,dorm?'#e5dbc5':'#cdbead');
    }
    if(dorm&&terrace&&len>22&&abs(cos(yaw))>.25||c&&lab&&len>21){
     forcedLOD=1;
     for(let j=1;j<l;j++){
      let y=h*j/l+.09;
      front.box(0,y,.364,len-.65,.16,.8,'#d1cbbf');
      front.box(0,y+.561,.724,len-.7,.52,.065,'#8b958f',0,'metal');
      front.box(0,y+.917,.722,len-.72,.058,.058,'#ede6dd',0,'metal');
     }
     forcedLOD=0;
    }
   }
  }
  B.barrier(p);
  if(!c)continue;
  const edge=edges.sort((a,b)=>b.sc-a.sc)[0];
  const entranceWidth=edge&&n?clamp(edge.len*.38,3.32,lab?9.4:dorm?5.2:7):0;
  for(const s of details)lowerStoreys(s.front,s.len,s.nBays,h/l,l,variant,!!n,s===edge?entranceWidth*.5:0);
  if(entranceWidth){
   let {front:f,cx,cz,len,yaw}=edge;
   const width=entranceWidth,trim=dorm?'#345061':red?'#734637':'#485d65';
   let g=terrain(cx,cz)-base;
   const count=width>7?8:width>5.3?6:4,pitch=(width-.42)/count;
   const low=Math.min(f.g(width*.5,.38),f.g(-width*.5,.38),g)-.28;
   f.box(0,(g+3.29+low)/2,.183,width,g+3.29-low,.52,'#4e5652',0,'metal');
   for(let j=0;j<count;j++){
    const x=(j+.5-count/2)*pitch;
    f.box(x,g+1.251,.486,pitch-.073,2.315,.068,'#3d6172',0,'glass');
    f.box(x,g+2.867,.486,pitch-.073,.653,.068,'#5a7580',0,'glass');
    f.box(x,g+1.097,.553,pitch-.069,.08,.019,'#c0bdb4');
    f.box(x,g+.134,.545,pitch-.069,.152,.067,'#939d9c');
   }
   f.box(0,g+2.468,.54,width+.233,.116,.121,'#c9d0ca');
   f.box(0,g+3.393,1.073,width+.656,.273,2.437,'#c4c0b5');
   f.box(0,g+3.754,2.205,width+.8,.671,.21,trim);
   f.box(0,g+4.106,2.21,width+.918,.062,.303,'#d7d5c9');
   for(const s of [-1,1]){
    const x=s*width*.493;
    f.box(x,(g+3.25+low)*.5,.394,.293,g+3.25-low,.384,'#d7d3c9');
    f.box(x,f.g(x,.415)+.236,.37,.393,.571,.484,'#928b80');
    f.box(s*width*.272,g+3.238,1.592,.876,.044,.174,'#ffe2b6',0,'lit');
    f.rod([s*.135,g+.771,.641],[s*.135,g+1.554,.641],.022,'#dddaca');
    for(const y of [.808,1.518])f.box(s*.135,g+y,.579,.055,.051,.129,'#c7c4b7',0,'metal');
   }
   f.block(0,.238,width+.18,.522);
   let label=n.replace(/^大连理工大学/,'').replace(/^大工/,'');
   f.sign(0,g+3.754,2.333,min(width+.32,max(1.46,label.length*.48)),.495,label,'#fff6dc',null,0,'kai');
   let road;
   for(let i=3;i<22;i++){
    let [x,z]=f.pt(0,i);if(isRoad(x,z,.38)){road=i;break}
    if(overlaps(objects,x,z,.4))break;
   }
   // The diagonal path north of the east residences bends around No. 5/6.
   if(id===1384290170)B.path([f.pt(0,.3),[402.91,-369.05],[404.99,-373.5],[404.46,-388.52]],3.71,'paving');
   else f.path([[0,.3],[0,road||4.2]],width+.21,'paving');
   doors++;
   if(dorm&&label.length<=11&&len>13)f.sign(width*.5+.92,g+1.96,.218,1.1,.636,label.replace('西山','').replace('北山',''),'#ffffff','#215080');
   f.light(0,g+3,1.62,.87);
   info.door=f.pt(0,4);info.face=yaw;
  }
  if(plantCount){
   forcedLOD=1;
   for(let j=0;j<plantCount;j++){
    let x=bb.x+bb.w*(r()-.5)*.73,z=bb.z+bb.d*(r()-.5)*.73;
    if(!rectAt(x,z,3.83,2.48).every(q=>inPoly(...q,p)))continue;
    B.box(x,roof+.463,z,3.58,.98,2.13,'#bdbbb3');B.box(x,roof+1.005,z,3.76,.15,2.4,'#d9d7c9');
    for(let s of [-.85,.85])B.cyl(x+s,roof+1.13,z,.59,.59,.083,'#424c4a',10,'metal');
   }forcedLOD=0
  }
 }
 return doors
}
function roadProps(checkpoint){return assembleInStages(plantCampus(),checkpoint)}
function* plantCampus(){
 const r=randomSeed(839201);
 const slots=[];
 // The two portals and the planted deck replace a stretch of the previous
 // verge generator. On these stretches only, keep the old lamp stations
 // (negative denotes side -1). A retired lamp or sign keeps its samples,
 // so the trees and wayfinding flags in other districts stay at their sites.
 const oldLamps=typeof boyuanTube==='undefined'?{}:{
   // [first station, last station, ...signed lamp stations]
   176050673:[31,35,-31],176050674:[1,25,-11],
   176050677:[1,13,-11],176050678:[1,4],176050679:[1,27,-3,-7,-15,17,-19,21,-23,-27],
   176050681:[1,13,-3,-7,-11],176050684:[1,19],176050689:[1,4],176050690:[1,6],
   655244421:[11,32,-11,-15,-19,-23,-27],
   1138698257:[95,118,-95,-99,-103,-107,-115],1138698259:[1,19,-3,-7,-11,-15,-19],
   1138698263:[1,10,9],
   // Service drive alongside the southern approach parking bays.
   '-7112':[17,29,17,-19,21,-23,25,-27,29]
 };
 function spareLamp(){
  r();
  if(r()>.64)slots.push(null);
 }
 function good(x,z,h){
  return x>=-1225&&x<716&&z>-1117&&z<590&&
   !(x>-124&&x<130&&z>-27&&z<285)&&!(x>260&&x<404&&z>455)&&
   !overlaps(reserved,x,z,1.24)&&!overlaps(waters,x,z,2.9)&&!overlaps(walkable,x,z,1.5)&&
   !planting.at(x,z).some(t=>dist2(x,z,t.x,t.z)<(h*.22+t.h*.23)**2)&&isGrass(x,z);
 }
 let count=0;
 for(let road of world.roads){
  if((++count&15)===0)yield .52*count/world.roads.length;
  if(road.below&&(road.id===176050688||road.id===1138698258)){
   // The old surface arcs contained 38 and 37 planting pairs respectively.
   // Three lamps fell on the first side, before the other tree of the pair.
   const east=road.id===176050688;
   r(); // species
   for(let n=1;n<=(east?38:37);n++){
    r();
    if(east?(n===3||n===35):n===27)spareLamp();
    r();
   }
   continue;
  }
  if(road.planted||road.k==='steps'||road.w<3||road.id<0&&r()<.55)continue;
  let spacing=road.w>=10?8.8:road.w>=6?9.6:12.8;
  let kind=pick(['poplar','decid','ginkgo','decid','decid','decid','decid','cherry','magnolia'],r);
  if([33126627,31159412,33126280,1108279697,1108279698,33126279,1123482445,176050692,544369550,33126275,5443695551,331262781,544369554].includes(road.id)||road.id===33126278)continue;
  if(typeof northRoadDecorated==='function'&&northRoadDecorated(road.id))continue;
  if(road.id===33126278||road.id===33126275)kind='ginkgo';
  if(road.id===33126282)kind='decid';
  const former=oldLamps[road.id];
  let n=0,next=2.2;
  for(let j=1;j<road.p.length;j++){
   let [x0,z0]=road.p[j-1],[x1,z1]=road.p[j],len=hypot(x1-x0,z1-z0);if(len<1e-4)continue;
   let dx=(x1-x0)/len,dz=(z1-z0)/len;
   // Keep the existing road station numbers (sign = side). The custom
   // walk relocates the four verge trees and five lamp posts into its gaps.
   const verge=road.id===544369559&&j===1?B.seventhVerge:null;
   while(next<len){
    let cx=x0+next*dx,cz=z0+next*dz;n++;
    for(let s of [-1,1]){
     let offset=s*(road.w*.5+(road.w>4?2.85:1.46));
     let x=cx+offset*dz,z=cz-offset*dx;
     if(x< -1400||x>875||z>700||z< -1300)continue;
     let h=(kind==='poplar'?12.8:kind==='cherry'?6.7:8.4)+r()*3.4;
     const tree=verge?.trees.get(s*n);
     if(tree)B.tree(...tree,h,kind);
     else if(good(x,z,h)&&!isRoad(x,z,.75))B.tree(x,z,h,kind);
     if(road.w<5.2||n%4!==(s===1?1:3))continue;
     const fixed=former&&n>=former[0]&&n<=former[1];
     if(fixed&&!former.includes(s*n,2))continue;
     let lx=x+4*dx-s*.89*dz,lz=z+4*dz+s*.89*dx;
     const lamp=verge?.lamps.get(s*n);
     if(lamp)[lx,lz]=lamp;
     if(lamp?B.free(lx,lz,.38):good(lx,lz,1.2)&&!isRoad(lx,lz,.17)){
      B.lamp(lx,lz,4.14+r()*.73);
      if(n%11===1&&good(lx+dx*1.86,lz+dz*1.86,1.1))B.bench(lx+dx*1.86,lz+dz*1.86,atan2(-s*dz,s*dx));
      if(r()>.64)slots.push([lx,lz,atan2(-s*dz,s*dx)]);
     }else if(fixed)spareLamp();
    }
    next+=spacing
   }next-=len
  }
 }
 // Navigation plates, campus colour bands, drain covers, kerbs and safety bollards.
 yield .52;
 for(const site of slots){
  if(!site){r();r();continue}
  const [x,z,yaw]=site;
  const a=B.frame(x,z,yaw,terrain(x,z));
  const v=pick(['大工','DUT','春日','凌水','连理','知行'],r);
  a.box(.382,2.686,0,.643,1.4,.038,pick(['#a2382c','#126a80','#1c4b82'],r),0,'flat');
  a.sign(.38,2.76,.046,.47,1.03,v,'#fff0d3',null,0,'serif');
  a.sign(.38,2.76,-.046,.47,1.03,v,'#fff0d3',null,PI,'serif');
  for(let y of [1.939,3.431])a.rod([0,y,0],[.755,y,0],.026,'#3b4942');
 }
 // Groves, small courtyards and the belt of trees that frame the surrounding hills.
 for(let j=0;j<30500&&treeList.length<13750;j++){
  if(j%1500===0)yield .59+.39*j/30500;
  let x=-1260+r()*1995,z=-1161+r()*1760;
  const center=inPoly(x,z,world.bound);
  if(!center&&r()<.62)continue;
  if(x>260&&x<451&&z>161&&z<393||x>130&&x<264&&z>160&&z<392)continue;
  if(x>120&&x<423&&z>466||x< -850&&x> -1093&&z< -386&&z> -590||x> -108&&x<123&&z>-55&&z<284)continue;
  let hillside=x<-650&&z<-820||z>360||z<-1080||x>528||x>55&&x<151&&z< -168;
  if(!hillside&&r()>.39)continue;
  let kind=pick(hillside?['pine','decid','pine','poplar','decid']:['decid','ginkgo','pine','cherry','decid','decid'],r),h=kind==='cherry'?5+r()*3.4:5+r()*9;
  if(!good(x,z,h)||isRoad(x,z,3.6)||overlaps(objects,x,z,4.4)||overlaps(reserved,x,z,2.9))continue;
  B.tree(x,z,h,kind);
 }
 // A readable silhouette beyond the modelled campus. No invented building names.
 for(let i=0;i<360;i++){
  let side=floor(r()*4),x=side===0?-1380-r()*800:side===1?890+r()*720:-1670+r()*3000;
  let z=side===2?-1220-r()*650:side===3?761+r()*680:-1090+r()*1680;
  let h=12+r()**1.4*77,c=pick(['#bfbcb1','#a89c8e','#d1c5b8','#acaeae','#c5c5bf'],r);
  let sz=16+r()*21;{if(x>820&&z>350&&r()<.6)continue;
   // The Beishan ridge has its own skyline. Keep the central crest clear
   // to avoid false towers sprouting above the wooded hill.
   if(side===2&&x> -760&&x<805)continue;
   const s=sz*.74,d=sz*.59,a=side===2?-.095:side===3?-.16:.18;
   const heights=rectAt(x,z,sz,sz*.83,a).map(([u,v])=>outerHeight(u,v));
   const y=outerHeight(x,z),top=max(y+h,max(...heights)+6),foot=min(y,...heights)-7;
   const origin=B.frame(x,z,a,y),tall=top-y,n=max(3,round(tall/3.22));
   const previous=forcedLOD;forcedLOD=4;
   origin.box(0,(foot-y)*.5,0,sz,y-foot+.03,sz*.83,'#958c82',0,'flat');
   for(let sign of [-1,1]){
    const f=origin.frame(0,sign*sz*.415,sign<0?PI:0);
    f.facade([-sz*.5,0,0],[sz*.5,0,0],tall,round(sz/3.41),n,c,i%3);
    const e=origin.frame(sign*sz*.5,0,sign*PI*.5);
    e.facade([-sz*.415,0,0],[sz*.415,0,0],tall,round(sz/4.28),n,c,i%2)
   }
   origin.box(0,tall,0,sz+.24,.35,sz*.83+.24,'#dbd8ce',0,'roof');
   origin.box(0,tall+.85,0,s,1.7,d,'#949d9e',0,'metal');
   forcedLOD=previous;
  }
 }
}



