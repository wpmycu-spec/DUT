// 书阳路、弘远路的教学科研楼，西部医工中心和两处封顶的工地。
// See campus/training.md for attribution, photo angles and inferred openings.
function buildTraining(B,checkpoint){return assembleInStages(assembleTraining(B),checkpoint)}
function* assembleTraining(B){
 const both=[-1,1],half=PI/2;
 const ochre='#e5ce9c',cream='#ece3ce',silk='#dfd6c1',tile='#726358';
 const steel='#969c9b',silver='#d6d4ca',blue='#23538e';
 const earth='#83806e',granite='#aba394',base='#958e84';
 const relation=id=>B.data.relations?.find(t=>t.id===id);
 function mapPiece(id,n,p,l,c=1){
  const info={id,n,k:c?'university':'yes',p,l,c,custom:true};
  B.data.buildings.push(info);
  return info;
 }
 function plate(f,x,y,z,area,no){
  f.box(x,y,z,.751,.772,.074,blue,0,'metal');
  f.sign(x,y+.175,z+.046,.674,.296,area+'区','#fffcec');
  f.sign(x,y-.165,z+.046,.673,.333,no,blue,'#f6f3e8');
 }
 function cooler(f,x,y,z=0){
  f.airUnit(x,y,z+.26,.822,.564,.52,'#dedcd3',1);
  f.wallShoes(x,y-.282,.822,-.013,z+.472);
  f.rod([x-.351,y-.239,z+.183],[x-.47,y-.608,.048],.037,'#b2a58f',6);
 }
 function shrubs(f,x,z,w,d,h=.71,color='#6c822f'){
  const n=Math.ceil(w/1.76);
  for(let i=0;i<n;i++){
   const u=x+((i+.5)/n-.5)*w,y=f.g(u,z);
   f.leafBed(u,y+.35*h,z,w/n,h*.86,d*.912,color);
   f.hedgeCrown(u,y+.766*h,z,.53*w/n,.337*h,.58*d,color);
  }
 }
 // Front of a windowed wall is +z in its local frame.
 function windowBay(f,x,y,w=1.9,h=2.33,grille=false){
  const c='#d3d2c7';
  f.box(x,y,.032,w,h,.118,'#425361',0,'glass');
  f.box(x,y-h*.5,.121,w+.218,.107,.349,granite);
  for(let s of both)f.box(x+s*w*.5,y,.117,.074,h,.08,c,0,'metal');
  f.box(x,y+h*.21,.126,w,.079,.086,c,0,'metal');
  f.box(x,y-h*.145,.123,.072,h*.708,.08,c,0,'metal');
  if(grille){
   for(let k=-4;k<=4;k++)f.box(x+k*w*.105,y-.183,.174,.031,h-.4,.042,'#475258',0,'metal');
   f.box(x,y+.354,.18,w,.041,.035,'#455054',0,'metal');
  }
 }
 function entrance(f,w=4.34,old=false){
  const g=f.g(0,.5),landing=g+(old?.105:clamp(.116-g,.126,.452)),a=f.frame(0,0,0,landing);
  a.box(0,1.41,.18,w,2.96,.4,'#556576',0,'glass');
  // End the walkable landing at the plane of the glass, in front of the
  // surveyed shell. A player cannot disappear behind a projecting lintel.
  a.block(0,.206,w+.04,.425);
  for(let k=-2;k<=2;k++)a.box(k*w/4,1.475,.402,.068,2.925,.084,steel,0,'metal');
  for(let k of [-1,1]){
   a.box(k*(w/2+.19),1.478,.286,.497,3.045,.724,'#b2a693');
   a.block(k*(w/2+.19),.286,.497,.724);
   a.box(k*.148,1.138,.525,.055,.916,.099,'#dedace',0,'metal');
  }
  a.box(0,2.36,.423,w,.084,.13,'#b7b5aa',0,'metal');
  a.box(0,1.31,.428,w,.087,.035,blue,0,'metal');
  a.box(0,3.135,.343,w+1.16,.441,.703,'#6e5b4d',0,'wood');
  a.box(0,3.449,.786,w+1.524,.172,1.865,'#c1b8aa');
  a.box(0,3.497,1.713,w+1.568,.165,.128,'#837f73');
  a.light(0,3.14,1.25,1.358);
  if(old){
   a.sign(-w/2-.203,1.732,.66,.327,1.961,'大连理工大学工程训练中心','#272523','#f2ede0',0,'kai');
   a.sign(w/2+.203,2.19,.664,.488,.373,'工程训练中心','#242b30','#c1bdb3');
   a.sign(w/2+.203,1.727,.664,.488,.369,'钳工实训部','#242b30','#c1bdb3');
  }
  a.box(0,-.512,.902,w+1.37,1.023,1.864,granite);a.step(0,.902,w+1.38,1.88,0);
  const n=old?1:clamp(Math.ceil(-a.g(0,2.75)/.151),1,6);
  for(let k=0;k<n;k++){
   const z=2.013+k*.374,y=a.g(0,z)*(k+1)/(n+1);
   a.box(0,y-.248,z,w+1.34,.493,.381,'#bdb4a4');a.step(0,z,w+1.353,.382,y);
  }
  a.clear(0,2.56,w+1.523,5.83);
 }
 // A low tiled ridge with white eaves and returns at both gable ends.
 function tiledRoof(f,w,d,h,rise){
  for(let s of both){
   const e=f.frame(0,0,s>0?0:PI);
   const u=w/2+.29,v=d/2+.51;
   e.face([[-u,h-.058,v],[u,h-.058,v],[u,h+rise,0],[-u,h+rise,0]],tile,'shingle');
   e.box(0,h-.123,v-.127,w+.66,.191,.309,'#c2b79f');
   const g=f.frame(s*w/2,0,s*half);
   g.face([[-d/2,h,0],[d/2,h,0],[0,h+rise,0]],ochre);
   for(let i of both)g.beam([0,h+rise+.021,.244],[v*i,h-.042,.244],.12,.18,'#918374');
  }
  f.box(0,h+rise,.006,w+.716,.151,.202,'#6e6057',0,'shingle');
 }
 // A3-05 and A3-06 share an OSM relation. Its south edge fixes the axes.
 // Partitioning the contours keeps the courtyard open in both the map and AO.
 function workshops(r){
  const outer=r.rings.find(k=>k.role==='outer').p,inner=r.rings.find(k=>k.role==='inner').p;
  const [x,z]=outer[6],[ex,ez]=outer[5],a=-atan2(ez-z,ex-x),W=hypot(ex-x,ez-z);
  const f=B.frame(x,z,a,B.g(x,z)+.07);
  const local=([u,v])=>[(u-x)*cos(a)-(v-z)*sin(a),(u-x)*sin(a)+(v-z)*cos(a)];
  const [sw,nw,ne,se]=inner.slice(0,4).map(local);
  const p=outer.slice(0,8).map(local),split=[0,nw[1]],end=[W,ne[1]];
  const front=[p[6],p[5],[W,se[1]],se,sw,[0,sw[1]]];
  const west=[[0,sw[1]],sw,nw,split],east=[se,[W,se[1]],end,ne];
  const rear=[split,nw,ne,end,p[4],p[3],p[2],p[1],p[0],p[7]];
  const main=mapPiece(-28982961,'现代实验楼',f.coords(front),2);
  const shop=mapPiece(-28982962,r.n,f.coords(rear),2);
  mapPiece(-28982963,'',f.coords(west),2);
  mapPiece(-28982964,'',f.coords(east),2);
  for(const shape of [front,rear,west])f.barrier(shape);
  const cut=([u,v],[s,t],h)=>[u+(s-u)*(h-v)/(t-v),h];
  const h1=-22.24,h2=-27.16;
  // Walk under the second floor from Hongyuan Road.
  for(const [A,D,h] of [[se,[W,se[1]],h1],[ne,end,h2]])
   f.barrier([A,D,[W,h],cut(se,ne,h)]);
  f.clear(W/2,-39.64,W+6.4,105.56);
  f.ground([[-1.8,2.3],[W+3.3,2.3],[W+3.3,-93.73],[19.43,-93.73],[19.43,-73.86],
    [9.7,-73.86],[9.7,-50.6],[-1.8,-50.6]],'paving');
  f.ground(rectAt(36.65,-24.65,52.88,16.295),'squaretile');
  f.ground(rectAt(54.05,-24.7,52,4.61),'paving');
  f.path([[35.41,-24.61],[77.26,-24.61]],2.84,'pinkwalk');
  const H=8.36;
  function block(u,v,w,d,h,n,color=ochre){
   const b=f.frame(u,v);
   b.box(0,(h-1.38)*.5,0,w,h+1.38,d,color);
   b.box(0,-.058,0,w+.113,1.424,d+.128,base);
   for(let s of both){
    const wall=b.frame(0,s*d/2,s>0?0:PI);
    if(n&&w>9)wall.facade([-w/2,0,.021],[w/2,0,.021],h,n,2,color);
    wall.box(0,h-.249,.05,w+.17,.234,.263,cream);
   }
   return b;
  }
  // The south-facing front is the low rectangular 1959 laboratory.
  const hall=block(W/2,-8.276,W,16.55,H,0);
  tiledRoof(hall,W,16.55,H,2.35);
  const south=hall.frame(0,8.284);
  const north=hall.frame(0,-8.28,PI);
  north.facade([-W/2,0,.027],[W/2,0,.027],H,20,2,'#e1cb9d');
  for(const s of both){
   const side=hall.frame(s*W/2,0,s*half);
   side.facade([-8.071,0,.025],[8.071,0,.025],H,4,2,ochre);
   south.box(s*(W/2-.29),H/2,.061,.55,H,.266,'#d2b379');
   for(let k=1;k<=9;k++){
    const x=s*(2.13+k*3.462);
    for(let j=0;j<2;j++)windowBay(south,x,j*4.11+2.11,2.02,2.47,j===0&&k<=3);
    if(k%4===1)cooler(south,x+s*1.359,4.74);
    if(k===3||k===8)south.cyl(x-s*1.746,3.86,.217,.062,.062,8.79,'#9f9986',6,'metal');
   }
  }
  south.box(0,4.31,.272,7.411,8.76,.594,'#d9bb81');
  south.block(0,.272,7.411,.594);
  south.box(0,8.72,.333,7.82,.232,.92,'#a29a88');
  for(let x of [-2.13,0,2.13])windowBay(south.frame(x,.565),0,6.44,1.511,2.4);
  const mainDoor=south.frame(0,.581);
  entrance(mainDoor);
  mainDoor.sign(0,3.146,.712,2.82,.38,'现代实验楼','#f5ebce',null,0,'kai');
  plate(south,-3.07,3.867,.66,'A3','5');
  main.door=mainDoor.pt(0,3.72);main.face=mainDoor.a;
  const link=block(5.15,-24.49,10.3,16.73,H,0);
  for(let s of both){
   const side=link.frame(s*5.15,0,s*half);
   side.facade([-8.18,0,.015],[8.18,0,.015],H,4,2,ochre);
  }
  link.box(0,H+.063,0,10.73,.245,16.681,earth,0,'roof');
  // The short east wing spans the service passage. Both piers follow the
  // surveyed inner edge, with a small grille and lit ceiling on the return.
  const span=W-63.17,center=W-span/2;
  for(const [lo,hi] of [[16.521,-h1],[-h2,32.99]]){
   const pier=block(center,-(lo+hi)*.5,span,hi-lo,H,0);
   for(let s of both){
    const v=pier.frame(s*span/2,0,s*half);
    windowBay(v,0,2.09,2.16,2.25,true);windowBay(v,0,6.18,2.16,2.25);
   }
  }
  const pass=f.frame(center,(h1+h2)*.5);
  pass.box(0,6.132,0,span,4.455,h1-h2,ochre);
  pass.box(0,3.935,0,span+.092,.169,h1-h2+.03,silk);
  pass.box(0,H+.042,0,span+.48,.216,17.12,earth,0,'roof');
  for(let s of both){
   const v=pass.frame(s*span/2,0,s*half);
   v.box(0,4.14,.199,5.39,.346,.53,'#c9b28c');
   windowBay(v,0,6.18,2.18,2.24);
   pass.box(s*2.649,3.813,0,.364,.088,.894,'#efeac6',0,'lit');
   pass.light(s*2.65,3.67,0,.91);
  }

  // The broad workshop has three staggered roof ridges. The original
  // door on its east face carries the A3-06 plaque and tall vertical board.
  for(const [left,near,far,h,rise] of [
    [0,32.815,-p[0][1],8.21,2.12],
    [p[0][0],-p[0][1],-p[1][1],8.72,2.72],
    [p[3][0],-p[1][1],-p[3][1],8.03,2.57]
  ]){
   const w=W-left,d=far-near,c=block(W-w/2,-near-d/2,w,d,h,round(w/3.83));
   tiledRoof(c,w,d,h,rise);
   const g=c.frame(-w/2,0,-half);
   g.facade([-d/2,0,.019],[d/2,0,.019],h,round(d/3.92),2,'#d1b17e');
   const front=c.frame(w/2,0,half);
   if(left<1){
    front.facade([-d/2,0,.021],[d/2,0,.021],h,4,2,ochre);
    front.box(0,2.18,.162,4.518,4.473,.36,'#5b696d',0,'metal');
    for(let k=-6;k<=6;k++)front.box(k*.325,2.18,.362,.028,4.248,.028,'#94a2a3',0,'metal');
    front.box(0,4.5,.438,4.974,.204,1.152,granite);
   }else if(left>20){
    front.box(0,4.26,.022,d-.626,6.732,.193,'#4b5b5e',0,'glass');
    for(let j=-4;j<=4;j++)front.box(j*2.181,4.26,.146,.165,6.93,.278,'#c6b790');
    for(let j=0;j<4;j++)front.box(0,2.285+1.454*j,.161,d-.462,.14,.23,'#d8c9a8');
    for(let j of [-1,0,1])front.box(0,8.886+j*.383,.133,3.5,.222,.236,'#857563',0,'metal');
   }else{
    const v=front.frame(-1.021,.025);
    v.box(.124,3.679,.35,6.53,8.318,.722,ochre);
    v.block(.124,.35,6.53,.722);
    v.box(.124,7.924,.414,6.87,.208,.95,'#938c7e');
    v.box(-6.328,2.153,.296,6.51,4.91,.697,'#e2c792');
    v.block(-6.328,.296,6.51,.697);
    v.box(-6.353,4.656,.361,6.733,.133,.84,base);
    for(const x of [-8.44,-5.41,-2.09,.64,4.36,7.61,10.69])
     windowBay(v.frame(x,abs(x)<3?.693:0),0,6.18,1.511,1.926);
    for(const x of [-7.3,-4.77,4.8,7.71,10.74])
     windowBay(v.frame(x,x<0?.682:.012),0,1.966,1.903,1.842,true);
    const e=v.frame(-.347,.717);
    entrance(e,3.93,true);
    plate(v,-4.278,3.411,.717,'A3','6');
    shop.door=e.pt(0,3.81);shop.face=e.a;
    // Rounded cap finishes on the sidewalk, shy of the asphalt.
    v.path([[0,1.8],[0,9.12]],5.133,'paving');
   }
  }

  // Keep the walk from the bus stop clear to both doors. Do not repeat the
  // bicycle racks, handrails or lights already laid out on Shuyang Road.
  f.path([[W/2,2.8],[W/2,16.94]],5.91,'paving');
  f.path([[-4.63,4.85],[W+2.51,4.85],[W+2.51,-3.71],[W+4.51,-9.41],
    [W+4.51,-70.88],[W+8.42,-81.23]],3.1,'paving');
  f.path([[-3.59,16.93],[-3.59,-56.7],[5.51,-82.69],[8.37,-95.81],[W+6.81,-95.49]],3.93,'path');
  for(let s of both){
   const u=W/2+s*19.59;
   shrubs(f,u,1.56,26.11,1.07,.793,'#516734');
   shrubs(f,u,8.31,24.92,1.58,.642,'#687835');
   for(let j=0;j<4;j++){
    const x=u+(j-1.5)*7.384;
    f.tree(x,10.46,9.66+sin(x)*1.564,j%3?'decid':'ginkgo');
    if(j===1)f.bench(x,7.021,PI);
   }
   const t=f.frame(W/2+s*14.96,-24.79);
   t.ground(rectAt(0,0,15.863,13.482),'lawn');
   t.path([[-8.11,0],[8.11,0]],3.21,'pinkwalk');
   for(let v of [-4.48,4.47]){
    t.tree(s*3.81,v,6.38+s*.771,s>0?'ginkgo':'cherry');
    shrubs(t,-s*2.233,v,7.44,1.163,.667,'#586d32');
    t.bench(-s*1.321,v*.606,v>0?PI:0);
   }
  }
  for(let d of [32.94,48.84,65.87,73.51]){
   const u=W+2.016;
   f.ground(rectAt(u,-d,1.614,1.63),'lawn');
   f.tree(u,-d,10.362+sin(d)*1.1,d>60?'ginkgo':'decid');
   for(let s of both){
    const y=f.g(u,-d);
    f.box(u+s*.819,y+.068,-d,.122,.193,1.719,granite);
    f.box(u,y+.068,-d+s*.819,1.722,.19,.122,granite);
   }
  }
 }

 // A4-05, opposite the low laboratory. Preserve its footprint and the
 // through parking aisle beside the gym. Six floors, not eight identical bands.
 function houde(b){
  const p=b.p,w=hypot(p[1][0]-p[0][0],p[1][1]-p[0][1]),D=hypot(p[3][0]-p[0][0],p[3][1]-p[0][1]);
  const bb=bounds(p),f=B.frame(bb.x,bb.z,-atan2(p[1][1]-p[0][1],p[1][0]-p[0][0]),B.g(bb.x,bb.z)+.19);
  const h=21.64,wall='#e4e3d9',accent='#b0ada1';
  // As in quad.js, consume the original genericCampus roof samples.
  b.quad=1;b.n='厚德楼';b.l=6;B.barrier(p);
  f.box(0,h/2-.61,0,w,h+1.22,D,wall);
  f.box(0,.072,0,w+.192,1.412,D+.157,'#8c8278');
  f.box(0,h+.12,0,w+.407,.344,D+.43,'#7b807d',0,'roof');
  const R=randomSeed(233806513);
  for(const s of both){
   const v=f.frame(0,s*D/2,s>0?0:PI);
   // Narrow windows, vertical ribs and warm inset panels visible across the arcade.
   const pitch=h/6,n=16,stride=(w-1.81)/n;
   v.box(0,h-.079,.112,w+.48,.84,.397,'#f1efe6');
   v.box(0,h*.667,.078,w+.11,.639,.267,'#e4e3db');
   for(let i=0;i<n;i++){
    const x=(i-(n-1)/2)*stride;
    v.box(x,h*.48,.046,2.263,h-.836,.1,accent);
    for(let j=0;j<6;j++){
     const u=pitch*(j+.481);
     v.box(x,u,.118,2.126,2.136,.111,j===0?'#495557':'#50636d',0,'glass');
     v.box(x,u+.443,.184,2.13,.055,.073,steel,0,'metal');
     v.box(x,u,.185,.061,2.149,.073,steel,0,'metal');
     v.box(x,u-1.071,.198,2.299,.069,.126,silver);
     if(j>0&&R()<.28)cooler(v,x+1.704,u-.725,.243);
    }
    v.box(x+stride*.5,h*.5,.104,.241,h,.251,'#e6e5df');
   }
   const end=f.frame(s*w/2,0,s*half);
   end.box(0,h-.08,.058,D+.482,.747,.33,wall);
   end.box(-2.2,h*.5,.163,4.128,h+.794,.453,'#dedbd1');
   for(let j=0;j<6;j++)end.box(-2.1,pitch*(j+.55),.406,.8,1.583,.094,'#45535b',0,'glass');
  }
  // Existing trees, parked cars and the gym's north parapet share this strip.
  // Pass behind the stalls, joining the upper and lower walks at each end.
  B.path([[334.18,162.51],[334.18,194.92],[360.22,194.92],[365.68,197.047],
    [397.668,197.047],[397.038,161.879]],1.607,'paving');
  // Leave the raised entrance landing to the south of this through-walk.
  B.path([[334.2,167.634],[397.15,166.751]],2.65,'paving');
  // The side facing Shuyang Road has room for the stoop outside the cycle shelter.
  const door=f.frame(-1.381,-D/2,PI);
  door.box(0,1.598,.235,6.482,3.67,.482,wall);
  door.block(0,.235,6.482,.482);
  const g=door.frame(0,.478);
  entrance(g);
  g.sign(0,3.141,.718,2.27,.393,'厚德楼','#fff3d5',null,0,'kai');
  plate(door,3.083,2.327,.518,'A4','05');
  b.door=g.pt(0,3.96);b.face=g.a;
  g.path([[0,.91],[0,7.73]],4.865,'paving');
  f.ground(rectAt(13.44,13.594,32.007,7.52),'asphalt');
  for(let i=0;i<=10;i++){
   const x=-.315+i*2.681;
   f.ground(rectAt(x,13.58,.115,5.393),'white');
   if([0,1,4,6,8,9].includes(i)){
    const [u,v]=f.pt(x+1.34,13.58);
    (B.carPorts||=[]).push({x:u,z:v,a:f.a+(i%3?0:PI),tag:'厚德楼'});
   }
  }
  shrubs(f,6.763,D/2+.83,16.613,.916,.858,'#416033');
  for(const x of [18.873,22.084,25.56])f.tree(x,D/2+.952,4.84+R()*1.13,'pine');
  for(let x of [-19.4,-17.125,19.9]){
   f.box(x,h+.513,2.46,1.577,.811,1.32,'#d9dedc',0,'metal');
   f.cyl(x,h+.98,2.46,.542,.512,.115,'#939ea1',9,'metal');
  }
 }

 // A1 lies across Software Park Road, outside DUT. A deliberately light
 // profile follows the two adjoining outer rings including the rounded portico.
 function skyline(r){
  const rings=r.rings.map(r=>r.p.slice(0,-1)),[long,arc]=rings;
  const y=B.g(...long[8])+.04,stone='#a09783',buff='#bab2a0',dark='#555f63';
  function roof(p,h,color){
   const tri=T.ShapeUtils.triangulateShape(p.map(([x,z])=>new T.Vector2(x,z)),[]);
   for(const ids of tri){
    const verts=ids.map(i=>[p[i][0],y+h,p[i][1]]);
    const [a,b,c]=verts;
    if((b[0]-a[0])*(c[2]-a[2])>(c[0]-a[0])*(b[2]-a[2]))verts.reverse();
    B.face(verts,color,'roof');
   }
  }
  for(let index=0;index<2;index++){
   const p=rings[index],h=index?14.16:18.04;
   B.barrier(p);mapPiece(-194284401-index,index?'':'A1',p,index?3:4,0);
   B.ground(p,'paving');roof(p,h,'#706f69');
   for(let i=0;i<p.length;i++){
    if(index&&i===p.length-1)continue;
    const A=p[i],D=p[(i+1)%p.length],w=hypot(D[0]-A[0],D[1]-A[1]);
    const b=B.frame((A[0]+D[0])/2,(A[1]+D[1])/2,-atan2(D[1]-A[1],D[0]-A[0])+(index?0:PI),y);
    b.box(0,-.23,0,w+.168,3.68,.547,'#7f7971');
    b.box(0,h-.138,.288,w+.88,.531,1.246,buff);
    if(index){
     b.box(0,5.18,-.087,w,10.38,.186,'#46525b',0,'glass');
     b.box(-w*.5,5.44,.088,.871,10.878,1.126,stone);
     b.box(0,11.87,.109,w+.054,3.995,.801,stone);
     for(let k of [-1,0,1])b.box(w*.131*k,11.861,.555,.556,1.519,.093,dark,0,'glass');
    }else{
     b.facade([-w/2,.086,0],[w/2,.086,0],h-.092,max(1,round(w/3.522)),4,stone,3);
     b.box(0,h-4.123,.144,w+.148,.306,.561,buff);
     b.box(w*.5,h*.476,0,.618,h*.987,.781,buff);
    }
   }
  }
  const g=B.frame(...long[4],.04,y);
  g.box(-2.346,11.337,3.595,4.7,23.518,7.428,stone);
  g.box(-2.346,23.187,3.595,5.046,.464,7.872,buff);
  for(let k=0;k<4;k++)g.box(-2.11,4.11+k*3.82,7.339,.988,2.32,.202,dark,0,'glass');
 }

 // The West campus has a tilted north/east street grid. Keep its long
 // northbound road open under the glazed bridge between the two wings.
 function medicine(){
  const q=B.frame(-925,-470,1.345),f=q.frame(266,-173,-half,q.g(266,-173)+.73);
  const brick='#ad5039',clay='#963f2d',warm='#cfb799',buff='#e2cbae',tread='#b2a99f';
  const ash='#797978',metal='#565f63',dark='#393d40',glass='#244655';
  const bar=(g,x,y,z,w,h,d,c=metal)=>g.box(x,y,z,w,h,d,c,0,'metal');
  const plot=(g,x,z,w,d,c='paving')=>g.ground(rectAt(x,z,w,d),c);
  // Brick piers and deep vertical reveals, with a few windows tilted open.
  // Rear elevations use the common brick facade and share its distance LOD.
  function windows(g,w,n,m,y,h,detail=false,col=brick){
   const stride=w/n;
   if(!detail)g.facade([-w/2,y,.045],[w/2,y,.045],h*m,n,m,col,3);
   else{
    const width=stride*.611;
    for(let i=0;i<n;i++){
     const x=(i+.5)*stride-w/2;
     g.box(x,y+m*h*.5,.025,width+.315,m*h,.088,clay,0,'brick');
     g.box(x+width*.5+.18,y+m*h*.5,.092,.147,m*h,.213,col,0,'brick');
     for(let j=0;j<m;j++){
      const v=y+h*(j+.493);
      g.box(x,v,.086,width,h*.644,.09,(i+j)%5?'#234053':'#335367',0,'glass');
      g.box(x,v-h*.339,.135,width+.104,.084,.244,clay,0,'brick');
      bar(g,x,v+h*.125,.151,width,.056,.064,dark);
      if((i*7+j*3)%13===1){
       const a=width*.498,b=v-h*.32,c=b+.881;
       g.face([[x-a,b,.408],[x+a,b,.408],[x+a,c,.166],[x-a,c,.166]],'#507385','glass');
       bar(g,x,b,.409,width,.055,.041);
      }
     }
    }
    for(let j=0;j<m;j++)g.box(0,y+h*(j+.881),.126,w,.137,.229,col,0,'brick');
   }
  }
  function curtain(g,w,y,h,n,m){
   g.box(0,y+h*.5,.035,w,h,.127,glass,0,'glass');
   for(let i=0;i<=n;i++)bar(g,w*(i/n-.5),y+h*.5,.146,.087,h,.151,dark);
   for(let j=0;j<=m;j++)bar(g,0,y+j*h/m,.137,w,.089,.139);
  }
  function roof(g,x,z,w,d,h){
   g.box(x,h,z,w+.13,.28,d+.13,'#9b978e',0,'roof');
   for(let s of both){
    g.box(x,h+.315,z+s*(d/2-.072),w+.106,.556,.213,clay,0,'brick');
    g.box(x+s*(w/2-.072),h+.316,z,.212,.556,d+.133,clay,0,'brick');
   }
   g.box(x,h+.84,z,w*.33,1.467,d*.24,'#b9b4a8');
   g.box(x,h+1.593,z,w*.33+.253,.116,d*.24+.22,ash,0,'roof');
   for(let i=-1;i<2;i++){
    g.box(x+i*1.99,h+.59,z+d*.284,1.694,.918,1.578,silver,0,'metal');
    g.cyl(x+i*1.99,h+1.098,z+d*.284,.623,.623,.102,ash,10,'metal');
   }
  }
  function mass(g,x,z,w,d,H,baseY=0){
   g.block(x,z,w,d);
   g.box(x,(baseY-6)/2,z,w,baseY+6,d,warm);
   g.box(x,(H+baseY)/2,z,w,H-baseY,d,brick,0,'brick');
   roof(g,x,z,w,d,H);
  }
  const top=33.36;
  const main=[[-37.8,18],[-37.8,-31],[28,-31],[28,12],[10,12],[10,-13],[-18,-13],[-18,18]];
  const info=mapPiece(-14684501,'医工结合创新中心',f.coords(main),8);
  f.clear(-4,-5,80,70);
  // Preserve a gap in the street trees opposite the broad front steps.
  f.clear(-1.71,48.88,26.774,25.537);
  plot(f,-3.37,52.466,4.861,14.943);
  plot(f,-3,-2,81.93,72.48);
  mass(f,-27.9,-6.5,19.8,49,top,4.03);
  mass(f,-4,-22,28,18,top);
  mass(f,19,-9.5,18,43,top);
  const face=f.frame(-27.9,18);
  windows(face,19.317,9,6,8.04,4.207,true);
  windows(f.frame(-37.8,-6.5,-half),48.832,19,7,4.03,4.17);
  windows(f.frame(28,-9.5,half),42.84,17,7,4.03,4.17);
  for(let [x,z,a,w,k] of [[-18,2.5,half,31,12],[10,-.5,-half,25,10],[-4,-13,0,28,11],[-4.9,-31,PI,65.8,26]]){
   const g=f.frame(x,z,a);
   windows(g,w-.126,k,7,4.03,4.17);
   if(a!==PI)curtain(g,w-.34,.08,3.871,k+3,2);
  }
  // The white signs on the two faces of the southwest corner are legible
  // from the main pedestrian crossing, before reaching the colonnade.
  for(const b of [face,f.frame(-37.8,9.046,-half)]){
   // Span whole bays on both faces. The south casements project 43 cm.
   const depth=b===face?.473:.104;
   b.box(b===face?-1.073:-1.414,31.297,(depth-.02)/2,b===face?12.88:15.42,3.84,depth+.02,brick,0,'brick');
   const panel=b.frame(0,depth,0,-.4);
   panel.sign(0,31.754,.032,10.417,2.433,'医 学 部','#eeeae1');
   panel.rod([-6.31,31.723,-.02],[-6.31,31.723,.064],1.163,'#f1ebe4',18);
   panel.rod([-6.31,31.723,.047],[-6.31,31.723,.081],1.036,'#958d80',18);
   panel.sign(-6.31,31.7,.098,1.594,.679,'DUT','#fff9ef');
  }
  const entry=f.frame(-4,-12.826);
  entry.box(0,3.925,.669,11.29,.344,1.79,buff);
  entry.box(0,4.239,.649,11.294,.56,1.817,clay,0,'brick');
  entry.sign(0,4.259,1.59,5.667,.452,'医工结合创新中心','#f7ecdc');
  for(let i=-1;i<=1;i++){
   entry.box(i*2.37,1.49,.101,2.289,2.994,.101,'#334f57',0,'glass');
   for(let d of both)bar(entry,i*2.37+d*.153,1.401,.261,.037,1.116,.066,silver);
  }
  entry.light(0,3.144,.889,1.67);
  info.door=entry.pt(0,4.8);info.face=entry.a;
  f.landmark(-5,33,'医工结合创新中心');
  // Two returns frame the recessed glass above the front walkway.
  const bay=f.frame(19,12);
  curtain(bay.frame(-1.325,8.226),11.4,13.754,17.721,6,4);
  bay.box(0,32.189,4.317,18.55,2.114,9.042,brick,0,'brick');
  bay.box(0,13.702,4.317,18.55,1.127,9.042,clay,0,'brick');
  for(let d of both){
   const w=d<0?2.25:4.9;
   bay.box(d*(9.274-w/2),22.41,4.317,w,18.186,9.042,brick,0,'brick');
   windows(bay.frame(d*9.276,4.677,d*half),7.868,3,4,14.2,4.169);
  }
  bay.box(0,22.516,4.024,16.8,18.454,8.242,clay,0,'brick');
  curtain(bay.frame(-1.327,6.534),15.953,3.699,5.37,9,2);
  bay.box(-1.327,6.326,3.231,15.931,5.4,6.555,'#29495c',0,'glass');
  // Long brick link. There is no column, foundation or fake walking plane
  // over the live road. The eastern structure is carried by the lab plinth.
  const bridge=f.frame(26.1,17.48);
  bridge.clear(0,0,129.56,13.4);
  bridge.box(0,9.288,0,127.32,4.242,7.96,brick,0,'brick');
  bridge.box(0,7.165,0,127.49,.308,8.147,'#b8b3a8');
  for(let s of both){
   const g=bridge.frame(0,s*3.986,s<0?PI:0);
   windows(g,126.918,55,1,7.24,4.068,s>0);
   bar(g,0,12.194,0,127.44,1.784,.161,'#b8c2c4');
   bar(g,0,13.075,.014,127.43,.099,.186);
   for(let k=-28;k<=28;k++)bar(g,k*2.195,12.206,.105,.043,1.818,.086);
  }
  for(let x of [-15.21,-7.98,-.75,6.48,13.71,20.94,28.17,35.4,42.63,70.14]){
   const y=x<34?0:f.g(x,20.486);
   f.box(x,(y+7.168)/2,20.486,.963,7.168-y,1.645,buff);
   f.block(x,20.486,.963,1.645);
   bar(f,x,7.2,17.14,.941,.403,8.26,dark);
   f.light(x+.85,6.86,17.526,1.401);
  }
  f.box(-29.28,1.117,17.39,22.56,12.1,10.391,buff);
  f.block(-29.28,17.39,22.56,10.391);
  f.box(-30.12,.347,-4.45,19.62,8.991,36.91,buff);
  f.block(-39.14,-4.45,1.61,36.91);
  windows(f.frame(-39.93,-2.82,-half),23.63,9,1,-.184,3.98,false,'#d8c2a7');
  // North end of each step is also the first point of the next tread.
  // The DEM rises to the east so the lower treads progressively disappear
  // into the granite apron, keeping both approaches flush with the pavement.
  const landing=(x,z,w,d)=>{
   f.box(x,-2.311,z,w,4.62,d,'#b8b3a9');
   f.step(x,z,w+.014,d+.014,0);
  };
  landing(-4,4.916,28.03,35.842);
  landing(22.91,17.413,25.823,10.849);
  landing(31.91,3.32,7.804,17.39);
  // Turn the treads round the projecting southeast corner. The front
  // and side runs share one rise and meet at a mitre, with no exposed lip.
  function treadStrip(x,z,y,w,d,i){
   f.box(x,y-1.855,z,w+.002,3.699,d+.002,i%3?tread:'#aea79d');
   f.step(x,z,w+.012,d+.012,y);
  }
  for(let i=0;i<28;i++){
   const a=(i+.5)*.421,y=-(i+1)*.173,extension=min(i+1,13)*.421;
   treadStrip(8.91+extension/2,22.836+a,y,53.82+extension,.421,i);
   if(i<13)treadStrip(35.819+a,9.735+i*.2105,y,.421,26.212+i*.421,i);
  }
  // The lower two planters sit on the graded apron. Keep their stone
  // edges above the uphill corners and trim the foliage down in steps.
  for(let i=0;i<4;i++){
   const z=24.17+2.372*i,w=12.1+1.771*i,h=1-.14*i;
   const y=max(-.888*i-.056,f.g(7.95-w/2,z-1.205),f.g(7.95+w/2,z-1.205));
   f.box(7.95,y-.565,z,w,1.397,2.392,'#9c9586');
   f.block(7.95,z,w,2.41);
   f.leafBed(7.95,y+.1335+.376*h,z,w,.742*h,2.101,i===1?'#718635':'#4e7133');
   for(let k=-6;k<=6;k++)f.hedgeCrown(7.95+k*(w-1.54)/12,y+.1335+.676*h,z,.864,.336*h,1.122,i?'#668039':'#567538');
  }
  // Each flight disappears into the slope at a different tread. Plant
  // the last support on the apron, then stop the collision at the cap.
  for(const x of [-17.71,-7.188,24.19,35.412]){
   const tread=i=>22.836+(i+.5)*.421,a=tread(0);
   let n=1;
   while(n<28&&f.floor(x,tread(n))>f.g(x,tread(n))+.005)n++;
   const b=tread(n),top=f.floor(x,a)+1,slope=(f.floor(x,b)+.955-top)/(b-a);
   const point=z=>[x,top+(z-a)*slope,z],over=.11,width=.069,depth=.085;
   f.continuous(()=>{
    const count=Math.ceil(n/3);
    for(let k=0;k<=count;k++){
     const z=tread(round(k*n/count)),base=f.floor(x,z)-.025,y=point(z)[1];
     bar(f,x,(base+y)/2,z,.06,y-base,.066);
    }
    f.beam(point(a-over),point(b+over),width,depth,metal);
   });
   const pad=over+depth*.5*abs(slope)/hypot(1,slope);
   f.block(x,(a+b)/2,width,b-a+2*pad);
  }
  plot(f,-2.85,31.087,82.22,14.778);
  plot(f,37.12,1.2,14.77,46.2);
  plot(f,-44.46,-9.416,4.37,93.59);
  for(let x of [-47.832,44.326]){
   for(let i=0;i<6;i++){
    const z=-39.55+i*13.411;
    f.tree(x,z,5.69+cos(z)*1.124,i%2?'ginkgo':'decid');
   }
  }
  for(let i=0;i<4;i++){
   const x=-33.19,z=25.118+i*2.164;
   shrubs(f,x,z,17.03-i*1.903,1.94,.952-i*.11,i%2?'#7e913b':'#486833');
  }
  for(let x of [-17.16,-7.28,2.6,12.48,22.36,32.24]){
   const g=f.frame(x,36.102);
   for(let j=0;j<2;j++)plot(g,0,j*1.931,3.119,.737,'curb');
  }
  // Approach paths tie the forecourt to the two north/south sidewalks.
  plot(f,-4.116,38.491,8.583,5.808);
  plot(f,20.581,38.491,7.167,5.808);
  plot(f,-32.336,27.605,19.087,10.598,'lawn');
  plot(f,-40.593,3.74,3.09,33.016,'lawn');
  for(let i=0;i<3;i++)f.tree(-41.317,18.18-i*8.74,5.226+i*.26,'decid');
  // Larger openings either side of the entrance are set back behind the
  // handrails. Keep the entire centre of the light court open to walkers.
  for(const x of [-14.29,6.328]){
   const g=f.frame(x,-3.043);
   g.box(0,.174,0,2.057,.452,6.166,'#aca18d');
   g.block(0,0,2.061,6.176);
   g.leafBed(0,.479,0,1.916,.265,6.003,'#556d36');
   for(let i=-2;i<=2;i++)g.hedgeCrown(0,.807,i*1.103,.86,.433,.747,i%2?'#6e863d':'#536c38');
   for(let k=0;k<3;k++)g.box((x<0?1:-1)*(.69+k*.113),.437,0,.098,.082,5.831,'#a26443',0,'wood');
  }
  // Smaller independent volumes to the rear and east, connected above
  // circulation. Long low walls carry through the grade change.
  function lab(id,x,z,w,d,n){
   const g=f.frame(x,z),H=n*4.593;
   mapPiece(id,'',g.coords(rectAt(0,0,w,d)),n);
   mass(g,0,0,w,d,H);
   g.clear(0,0,w+5.8,d+5.68);
   for(let s of both){
    const front=g.frame(0,d*.5*s,s>0?0:PI);
    windows(front,w-2.513,round(w/3.94),n,0,4.547);
    const t=g.frame(s*w/2,0,s*half);
    if(s>0){
     t.box(0,H*.5,.074,7.47,H-.217,.213,'#777e80',0,'metal');
     for(let j=-13;j<=13;j++)bar(t,j*.269,H*.5,.204,.073,H-.297,.146,silver);
     const y=t.g(0,2.42)+.068;
     t.box(0,y+4.671,.978,11.623,1.209,2.143,buff);
     for(let d of both){
      t.box(d*5.141,y+1.218,.978,1.232,5.89,2.143,buff);
      t.block(d*5.141,.978,1.232,2.143);
     }
     curtain(t.frame(0,.337),8.965,y,4.098,5,2);
     t.block(0,.279,8.965,.558);
     t.light(0,y+3.7,1.328,1.314);
     plot(t,0,3.63,13.53,7.81);
    }else windows(t,d-1.34,round(d/3.4),n,0,4.55);
   }
  }
  lab(-14684502,-20,-50.12,45.4,24.09,3);
  lab(-14684503,102,-1.22,50.32,38.27,4);
  const support=f.frame(-26.09,-34.52);
  support.box(0,7.827,0,4.532,3.57,7.045,glass,0,'glass');
  for(let y of [6.04,9.589])bar(support,0,y,0,4.977,.376,7.128,silver);
  for(let s of both){
   for(let x of both)support.beam([s*2.418,6.11,0],[s*2.418,9.514,3.497*x],.219,.277,silver);
  }
  support.clear(0,0,7.16,7.86);
  f.box(102,.672,21.86,51.14,12.512,8.711,buff);
  f.block(102,21.86,51.14,8.711);
  curtain(f.frame(103.88,26.253),44.74,-.899,6.431,22,2);
  plot(f,102,30.38,57.7,8.99,'squaretile');
  shrubs(f,88.416,34.226,17.216,1.438,.958);
  for(let x of [84.163,93.763,118.64,126.663])f.tree(x,36.49,5.62,'ginkgo');
  plot(f,138.202,-2.12,7.919,74.21);
  plot(f,104.58,-26.263,67.516,5.047);
  plot(f,72.695,-2.39,3.154,73.42);
  plot(f,-2.157,-33.714,91.591,4.98);
  plot(f,133.843,-1.22,7.388,9.72);
  for(const z of [-20.521,-12.721,9.163,17.42]){
   const g=f.frame(133.268,z,0,f.g(133.268,z));
   g.tree(0,0,5.373+.524*sin(z),'decid');
   for(const t of both)g.beam([t*.583,0,.04],[0,2.096,.045],.062,.061,'#725437','wood');
  }
  for(let x of [121,92])plot(f,x,36.67,6.28,7.26);
  for(let x of [-41.287,22.94]){
   const d=f.frame(x,37.43,0,f.g(x,37.43));
   d.cyl(0,2.889,0,.069,.111,5.766,'#424b4d',7,'metal');
   bar(d,0,5.773,.364,.346,.123,1.167,dark);
   d.box(0,5.701,.563,.244,.033,.712,'#ffefbf',0,'lit');
   d.light(0,5.314,.545,1.45);
  }
 }
 // Two topped-out projects from the November 2026 campus works bulletin.
 // Slabs, scaffold bays and the road-side hoardings follow each site, with
 // a single crane on the east plot. No machinery projects into the road.
 function works(){
  const orange='#d79036',iron='#54585a',grey='#9a9991',warn='#ae3328';
  const metal=(b,x,y,z,w,h,d,c)=>b.box(x,y,z,w,h,d,c,0,'metal');
  function crane(g,h){
   const col='#d49a38',paint='#b07220',brake='#4f5453';
   const t=g.frame(0,0,0,h),a=1.13;
   for(let s of both){
    for(let v of both)metal(g,s*a,h*.5,v*a,.216,h+2,.211,col);
    const wall=g.frame(0,s*a,s<0?PI:0);
    for(let i=0;i<9;i++){
     const y=i*h/9,y1=(i+1)*h/9;
     metal(wall,0,y,0,2.148,.137,.169,paint);
     wall.beam([-a,y,0],[a,y1,0],.122,.144,col);
     wall.beam([a,y,0],[-a,y1,0],.097,.121,col);
    }
   }
   metal(t,0,.119,0,4.312,.472,4.164,paint);
   t.cyl(0,.744,0,1.574,1.645,.782,iron,10,'metal');
   metal(t,0,1.572,0,3.148,.827,3.174,col);
   for(let s of both){
    t.beam([s*1.48,2,0],[0,9.34,0],.259,.316,col);
    t.beam([0,9.28,0],[s>0?19.541:-10.142,3.613,0],.083,.086,brake);
   }
   metal(t,8.166,3.74,0,40.81,.207,.192,col);
   for(let s of both){
    metal(t,8.166,2.184,s*.941,40.81,.162,.198,col);
    for(let i=0;i<14;i++){
     const x=i*2.91-12.21;
     t.beam([x,2.184,s*.941],[x+1.455,3.74,0],.132,.135,col);
     t.beam([x+1.455,3.74,0],[x+2.91,2.184,s*.941],.132,.135,col);
     if(s>0)metal(t,x,2.186,0,.112,.14,1.88,paint);
    }
   }
   for(let i=0;i<3;i++)t.box(-11.78+i*.917,1.984,0,.842,1.796,2.32,'#82847e');
   t.box(2.034,1.491,-1.367,2.395,2.022,1.934,'#c6c9c0');
   t.box(2.141,1.818,-1.467,2.389,1.178,1.854,'#485e60',0,'glass');
   metal(t,2.086,2.544,-1.514,2.573,.172,2.183,col);
   for(let s of both)t.beam([21.093+s*.238,2.18,0],[21.093+s*.096,-5.514,0],.044,.045,iron);
   metal(t,21.093,-5.751,0,.776,.768,.478,col);
   t.box(0,9.487,0,.216,.215,.213,'#ff7b66',0,'lit');
  }
  function edge(f,p,i){
   const [x,z]=p[i],[u,v]=p[(i+1)%p.length];
   return [f.frame((x+u)*.5,(z+v)*.5,-atan2(v-z,u-x)),hypot(u-x,v-z)];
  }
  // Most of the scaffold net reads as one distant plane. Narrow strips,
  // diagonals and open floor edges distinguish it from a finished facade.
  function frameWork(g,w,d,n,H,seed,front){
   const rise=H/n,bays=Math.ceil(w/6.1),step=w/bays;
   for(let j=0;j<=n;j++)g.box(0,rise*j,-d/2,w,.372,d,j===n?'#aaa89d':grey);
   for(let sign of both){
    const q=g.frame(0,sign>0?0:-d,sign>0?0:PI);
    const count=round(w/2.985),pitch=w/count;
    q.box(0,H*.47,-3.119,w-.236,H*.994,5.312,'#505552');
    for(let i=0;i<=bays;i++){
     const x=i*step-w/2;
     q.box(x,H*.49,-.319,.518,H,.657,grey);
     if(sign<0&&i%2===0)continue;
     for(let j=0;j<n;j++){
      if(j<2&&i<bays&&((j+i+seed)%5===2))
       q.box(x+step*.5,j*rise+1.314,-.199,step-.321,2.611,.338,'#9a8d7b');
     }
    }
    for(let i=0;i<count;i++){
     const x=(i+.5)*pitch-w/2,a=(i*13+seed+(sign<0?5:0))%17;
     const hi=H+.816+(i%3===1?.193:0);
     const low=a===0?rise*.971:a===4?rise*1.975:a===8?.615:-.018;
     q.box(x,(hi+low)/2,.344,pitch+.016,hi-low,.076,
       a===1||a===5?'#416785':a===2||a===12?'#5586a1':'#4d7692',0,'metal');
     metal(q,x-pitch/2,H*.5,.472,.088,H+2,.094,'#bcaa7e');
     if(i%3===0)for(let j=0;j<4;j++){
      const a=j%2?1:-1;
      q.beam([x+a*pitch*.483,H*j/4,.469],[x-a*pitch*.483,H*(j+1)/4,.469],.074,.069,'#b2aa8d');
     }
     if(front&&sign>0&&i%(n===8?2:4)===1&&w>29){
      const height=n===8?H*.523:H*.838, y=n===8?H*.351:H*.516;
      metal(q,x,y,.524,.939,height,.075,warn);
      q.sign(x,y+.067,.573,.661,5.897,i%8===1?'质量为本':'安全第一','#ffd15d');
     }
    }
    for(let i=0;i<=Math.ceil(H/1.73);i++){
     const y=i*H/Math.ceil(H/1.73);
     metal(q,0,y,.455,w+.193,.093,.081,i%3?'#a29678':'#928f80');
    }
    for(let i=0;i<=bays;i++){
     const x=i*step-w/2;
     metal(q,x,H+1.319,-.252,.081,2.526,.081,iron);
     metal(q,x+.303,H+1.101,-.459,.059,2.117,.073,iron);
    }
   }
   for(let s of both){
    const side=g.frame(s*w/2,-d/2,s*half);
    side.box(0,H*.505,.026,d+.512,H+.76,.327,'#446d86',0,'metal');
    for(let i=0;i<=n*2;i++)metal(side,0,i*rise*.5,.266,d+.722,.116,.115,'#ab9c7a');
    const m=round(d/2.52);
    for(let i=0;i<=m;i++){
     const x=d*(i/m-.5);
     metal(side,x,H*.501,.292,.106,H+1.77,.113,'#b2a17a');
     if(i%(n===3?2:3)===0&&i<m-1&&d>13){
      const y=H*.508,w=1.054;
      metal(side,x+d/m*.5,y,.344,w,H*.831,.045,warn);
      side.sign(x+d/m*.5,y,.391,w*.666,5.782,i%4?'质量为本':'安全第一','#ffd15d');
     }
    }
   }
  }
  function fence(f,p,gate,title){
   f.barrier(p);
   f.ground(p,'gravel');
   for(let j=0;j<p.length;j++){
    const [g,w]=edge(f,p,j),n=Math.ceil(w/3.633),step=w/n;
    for(let i=0;i<n;i++){
     const x=(i+.5)*step-w/2,y=g.g(x,0),v=g.g(x-step/2,0);
     const wide=j===gate&&abs(x)<5.04;
     const shade=wide?'#466b80':i%2?'#527d69':'#4b755f';
     metal(g,x,y+.887,0,step+.027,2.651,.173,shade);
     metal(g,x-step/2,v+.926,.035,.152,2.792,.239,silver);
     metal(g,x,y+2.222,.061,step+.046,.137,.23,wide?'#135888':silver);
     metal(g,x,y+.153,.108,step+.021,.248,.127,iron);
    }
    if(j===gate){
     const y=g.g(0,.16);
     metal(g,0,y+2.837,.102,10.373,1.141,.14,'#245a8c');
     for(let a of both)metal(g,a*4.873,y+1.239,.022,.65,4.553,.371,'#286798');
     g.sign(0,y+2.823,.198,9.276,.691,title,'#f8f3df');
     g.sign(0,y+1.344,.202,2.484,.411,'施工中　请勿入内','#f9edda',warn);
     for(let a of both){
      g.box(a*4.932,y+3.609,.134,.462,.169,.371,iron);
      g.light(a*4.932,y+3.317,.574,.986);
     }
    }
   }
  }
  // Between the foundry (south) and lifting laboratory (north). The two
  // stair landings step in at the corners facing Wuyi Road.
  const east=B.frame(507.16,-17.69,.012,B.g(507.16,-17.69)+.19);
  const mfg=[[-34.37,13.989],[26.22,13.989],[26.22,9.51],[34.117,9.51],
    [34.117,-14.276],[-23.52,-14.276],[-23.52,-6.313],[-34.37,-6.313]];
  mapPiece(-771360,'先进成型多学科交叉中心（在建）',east.coords(mfg),3);
  const ep=[[-38.07,19.124],[29.401,19.124],[40.015,8.461],[40.015,-20.282],
    [-26.36,-20.282],[-37.589,-8.27]];
  fence(east,ep,5,'先进成型多学科交叉中心');
  east.clear(0,0,79.451,41);
  east.box(0,-.887,0,65,2.356,22.2,'#8f8d83');
  frameWork(east.frame(-4.075,13.989),60.59,20.302,3,17.514,41,true);
  frameWork(east.frame(1.35,-6.33),49.739,7.946,3,17.521,21,false);
  frameWork(east.frame(30.176,9.51),7.897,23.786,3,17.487,30,false);
  crane(east.frame(-2,16.54,0,-.544),29.9);
  east.ground(rectAt(-39.406,5.26,2.781,24.825),'paving');
  // North and south wings enclosing a lower two-storey experimental hall.
  // Keep both the existing diagonal walkway and the outdoor courts playable.
  const grid=B.frame(-925,-470,1.345);
  const west=grid.frame(-174.322,132.106,-half,grid.g(-174.322,132.106)+.09);
  const width=79.956,depth=48.362;
  const ati=rectAt(0,0,width,depth);
  mapPiece(-771380,'先进技术创新平台（在建）',west.coords(ati),8);
  west.clear(0,0,86.5,56.541);
  fence(west,rectAt(0,0,85.44,54.23).reverse(),1,'先进技术创新平台');
  west.box(0,-.95,0,width+.728,2.31,depth+.625,'#898781');
  for(let s of both){
   const wing=west.frame(0,s*depth*.5,s<0?PI:0);
   frameWork(wing,width,16.741,8,36.43,s*4+14,true);
   // Eight red boards in the November topping-out photograph. The long
   // scaffold lift rail and its braces stand proud of the safety mesh.
   if(s<0){
    const chars='封顶告成匠心续筑';
    for(let i=0;i<8;i++){
     const x=(i-3.5)*8.573;
     metal(wing,x,30.242,.539,4.857,4.85,.086,warn);
     wing.sign(x,30.219,.613,3.982,3.992,chars[i],'#ffd56a');
    }
    metal(wing,0,23.672,.671,width+.228,.477,.402,iron);
    const lift=wing.frame(10.012,1.071);
    for(let k=0;k<12;k++){
     const y=k*1.93+.081;
     metal(lift,0,y,0,1.906,.122,.874,orange);
     for(let e of both)lift.beam([e*.856,y,.404],[-e*.856,y+1.931,.404],.118,.109,orange);
    }
    for(let d of both)metal(lift,d*.871,11.756,0,.171,23.514,.866,iron);
   }
  }
  west.box(0,5.262,0,width,12.003,14.91,'#45677a');
  west.box(0,11.346,0,width+.104,.364,14.9,grey);
  for(let d of both){
   const mid=west.frame(d*width/2,0,d*half);
   mid.box(0,3.426,.129,9.793,6.246,.283,'#404955');
   for(let i=-3;i<=3;i++)metal(mid,i*2.311,6.124,.303,.134,12.153,.134,orange);
   for(let i=0;i<=6;i++)metal(mid,0,i*1.926,.274,14.886,.097,.127,'#b2a17a');
  }
  for(let i=-5;i<=5;i++)metal(west,i*6.16,11.735,0,.351,.561,14.894,grey);
  west.ground(rectAt(45.47,1.044,4.981,55.9),'paving');
  west.ground(rectAt(1.219,-29.514,84.27,3.496),'paving');
 }

 const campus=relation(2898296);
 if(campus)workshops(campus);
 yield 0.24;
 const hd=B.data.buildings.find(b=>b.id===233806513);
 if(hd)houde(hd);
 yield 0.43;
 const outside=relation(19428440);
 if(outside)skyline(outside);
 yield 0.54;
 medicine();
 yield 0.79;
 works();
}
