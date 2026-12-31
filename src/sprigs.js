// Solid tips on the low, player-facing forks of the existing trees. The
// canopy still supplies the silhouette and its shadow at every distance.
// The +Z axis follows the last limb. Dimensions are in metres.
function sprigGeometry(type){
 const pos=[],index=[],rgb=[],paint=new T.Color(),random=randomSeed(929);
 const winter=type.startsWith('snow'),willow=type.endsWith('Willow'),pine=type.endsWith('Pine');
 const fruit=type==='fruit',early=type==='spring',late=type==='amber';
 // Separate the wood from the seasonal detail. The same elbow and
 // side forks remain under a blossom, its fruit and the winter bud.
 const timber=randomSeed(willow?1237:pine?4387:929),powder=randomSeed(4217);
 const wood=0x705a45;
 // Retain one attachment per moving cluster. Only the short interval
 // around a season change needs those points expanded into vertex data.
 const seats=[];
 function seat(p,start){seats.push(start,pos.length/3,p.x,p.y,p.z)}
 function point(p,c,light=1){
  pos.push(p.x,p.y,p.z);
  paint.set(c).multiplyScalar(light);
  rgb.push(round(255*sat(paint.r)),round(255*sat(paint.g)),round(255*sat(paint.b)));
  return pos.length/3-1
 }
 function quad(a,b,c,d){index.push(a,b,c,b,d,c)}
 function pole(a,b,r,s,c,n=5,bow){
  const d=b.clone().sub(a).normalize();
  const u=V3(abs(d.x)<.9?1:0,abs(d.x)<.9?0:1,0);
  u.addScaledVector(d,-u.dot(d)).normalize();
  const v=V3().crossVectors(d,u),base=pos.length/3,rows=bow?3:2;
  const joint=bow&&a.clone().lerp(b,.5).add(bow);
  for(let i=0;i<n;i++){
   const normal=u.clone().multiplyScalar(cos(i*TAU/n)).addScaledVector(v,sin(i*TAU/n));
   const k=.806+.174*normal.y;
   point(a.clone().addScaledVector(normal,r),c,k*.9);
   if(bow)point(joint.clone().addScaledVector(normal,(r+s)*.52),c,k);
   point(b.clone().addScaledVector(normal,s),c,k*1.067);
   const l=base+rows*i,m=base+rows*((i+1)%n);
   quad(l,m,l+1,m+1);
   if(bow)quad(l+1,m+1,l+2,m+2)
  }
 }
 function bead(p,size,h,c,rounder=false,axis){
  // Ovoid buds have two shoulders. A third ring rounds the cherries.
  const n=rounder?7:5,rows=rounder?3:2;
  // Give each fruit a shallow crown and a narrower base. Offset the
  // rings by half a facet so no two side edges stack in silhouette.
  const husk=winter&&!pine&&rounder;
  const twist=fruit||husk?71*p.z:0;
  const rotation=axis&&new T.Quaternion().setFromUnitVectors(V3(0,1,0),axis);
  function beadPoint(x,y,z){
   const q=V3(x,y,z);
   if(rotation)q.applyQuaternion(rotation);
   return q.add(p)
  }
  const base=point(beadPoint(0,-h*.5,0),c,.5);
  const top=point(beadPoint(0,h*(fruit?.391:.5),0),c,fruit?.803:1.13);
  for(let row=0;row<rows;row++){
   const v=(row+1)/(rows+1),r=size*(fruit?[.689,1.026,.767][row]:sin(PI*v)),y=-h*.5*cos(PI*v);
   for(let j=0;j<n;j++){
    const a=TAU*(j+(rounder ? .46*row : 0))/n+twist;
    const f=husk?r*(1+.174*sin(a*3.13+1.64*row)):r;
    const q=beadPoint(f*cos(a),y,f*sin(a));
    const blush=fruit&&row===2&&j<2;
    const tint=husk&&(j+row)%3===0?0x9e7347:blush?0xf58856:c;
    const i=point(q,tint,.54+.64*v);
    const k=j===n-1?i+1-n:i+1;
    if(!row)index.push(base,i,k);
    else quad(i-n,i,k-n,k);
    if(row===rows-1)index.push(top,k,i)
   }
  }
 }
 // Three strips across a twig make a rounded snow lip. Keep it above
 // the wood and taper each end so wind-scoured junctions remain visible.
 function limb(a,b,r,s,bow){
  pole(a,b,r,s,wood,5,bow);
  if(!winter||abs(b.y-a.y)>1.4*hypot(b.x-a.x,b.z-a.z))return;
  const d=V3(b.z-a.z,0,a.x-b.x).normalize();
  const lean=sin(a.z*47+b.x*39)*.23;
  for(let i=0;i<5;i++){
   const f=i*.25,t=.063+.879*f,axis=a.clone().lerp(b,t);
   if(bow)axis.addScaledVector(bow,1-abs(2*t-1));
   const width=mix(r,s,t)*(1.38+powder()*.89)*(i===0||i===4?.31:1);
   const seatY=axis.y;
   axis.y+=mix(r,s,t)*.77;
   point(axis.clone().addScaledVector(d,-width*(1-lean)),0xc4d4df,.86);
   const crown=axis.clone().addScaledVector(d,lean*width);
   const k=point(crown.setY(axis.y+width*(.83+.16*cos(i*4.84))),0xf5f7f8);
   point(axis.clone().addScaledVector(d,width*(1+lean)),0xe2e9ee,.93);
   seat(axis.setY(seatY),k-1);
   if(i){quad(k-4,k-3,k-1,k);quad(k-3,k-2,k,k+1)}
  }
 }
 function flower(p,a,cup,stalk=false){
  // Magnolia tepals stand upright. Cherry rosettes turn out towards
  // the light on the ends of their pedicels, including below eye level.
  const count=cup?8:5,shade=cup?0xb96272:0xbf586b;
  const scale=.836+.341*random();
  const tilt=cup?.144+.427*random():1.128+1.093*random()+.22*sin(3.419*a);
  const axis=V3(cos(a)*sin(tilt),cos(tilt),sin(a)*sin(tilt));
  const side=V3(-sin(a),0,cos(a)),front=side.clone().cross(axis);
  if(stalk){
   const centre=p.clone().addScaledVector(axis,.028).addScaledVector(side,-.013);
   pole(p,centre,.0019,.0014,0x985b48,3);
   p=centre
  }
  const flush=random(),tip=cup?0xfff7e7:flush>.55?0xffc9d6:0xffdde1;
  for(let j=0;j<count;j++){
   const angle=j*(cup?2.39996:TAU/5)+.16*random(),outer=cup&&j<5;
   const h=(cup?outer?.072:.105:.0093)*scale*(.842+random()*.29);
   const w=(cup?outer?.078:.044:.04)*scale*(.907+.185*random());
   const along=front.clone().multiplyScalar(cos(angle)).addScaledVector(side,sin(angle));
   const across=axis.clone().cross(along);
   const roll=sin(j*2.38+a)*.245;
   const base=point(p,shade,.804);
   // A shallow crease runs out into a notched cherry petal. The inner
   // tepals cup the centre and the outer whorl turns back at the lip.
   for(let k=1;k<=3;k++){
    const t=cup?k/3:k===1?.405:k===2?.767:1;
    const width=w*(cup?[0,.241,.369,.174]:[0,.332,.499,.237])[k];
    const rise=cup?sin(1.69*t)-(outer?.108*t*t*t:0):t*t;
    const mid=p.clone().addScaledVector(along,w*(cup?.583*t+.417*t*t:t))
     .addScaledVector(axis,h*rise).addScaledVector(across,w*roll*t*t*.46);
    const lip=cup?.0024:k===3?.0013:.0018;
    const c=k===1?cup?0xe7a5ad:0xf598aa:tip;
    const left=mid.clone().addScaledVector(across,-width).addScaledVector(axis,lip-roll*width);
    const right=mid.clone().addScaledVector(across,width).addScaledVector(axis,lip+roll*width);
    const f=point(left,c,.891);
    if(k===3)mid.addScaledVector(along,cup?.0051:-.0032);
    point(mid,k===3?0xfff6ee:c,1.073);point(right,c,.927);
    if(k>1){quad(f-3,f-2,f,f+1);quad(f-2,f-1,f+1,f+2)}
    else index.push(base,f,f+1,base,f+1,f+2)
   }
  }
  // Fine paired anthers radiate around the warm heart. The centre is
  // attached at the base instead of sticking through the lower petals.
  const hub=p.clone().addScaledVector(axis,(cup?.023:.006)*scale);
  bead(hub,cup?.013:.007,cup?.05:.016,cup?0xc88f42:0xffc44d,false,axis);
  const filament=point(hub,0xef9f44,.837);
  for(let j=0;j<5;j++){
   const angle=j*2.39996+a;
   const anther=hub.clone().addScaledVector(axis,(cup?.026:.007)*scale)
    .addScaledVector(side,cos(angle)*(cup?.017:.012)*scale)
    .addScaledVector(front,sin(angle)*(cup?.017:.012)*scale);
   const tangent=side.clone().multiplyScalar(-sin(angle)).addScaledVector(front,cos(angle));
   const k=point(anther.clone().addScaledVector(tangent,-.0023),0xbb6f29);
   point(anther.clone().addScaledVector(axis,.0031),0xffda68);
   point(anther.clone().addScaledVector(tangent,.0023),0xffc354);
   index.push(filament,k,k+1,filament,k+1,k+2)
  }
 }
 // Mature ginkgo leaves have a cleft between two uneven, fluted lobes.
 // As the fan dries it curls up at the rim and the petiole droops.
 function fan(p,a,scale,yellow){
  const lift=.513*random()-(yellow?.434:.209),roll=.261*sin(4.6*a);
  const direction=V3(cos(a),lift,sin(a)).normalize();
  const base=p.clone().addScaledVector(direction,.046*scale);
  const c=yellow?roll>.11?0xf2b13f:roll<-.13?0xf1d45e:0xeac44c:0x739c43;
  pole(p,base,.0018,.0011,c,3);
  const centre=point(base,yellow?0xac7627:0x4b762f);
  for(let j=0;j<=10;j++){
   const t=(j-5)/5,angle=a+t*(1.043+.181*roll);
   const cleft=j===5?.013+.016*abs(roll):0;
   const length=(.085-.008*t*t-cleft+.0014*sin(1.246*j+a)+.016*t*roll)*scale;
   const arc=direction.y-.172+.249*t*t+roll*t+(yellow?.031*sin(2.963*j+a):0);
   const edge=base.clone().add(V3(cos(angle),arc,sin(angle)).multiplyScalar(length));
   const k=point(base.clone().lerp(edge,.536).setY(base.y+.536*(edge.y-base.y)+(j%2?.0019:-.0008)),c,j%2?1.077:.904);
   point(edge,yellow?abs(t)>.7?0xe7ad3c:0xffe679:0x9fc452,j%2?1:.887);
   if(j){index.push(centre,k-2,k);quad(k-2,k-1,k,k+1)}
  }
 }
 // Trace the five lobes in polar order. The recesses lie between veins
 // rather than opposite one another on a stack of transverse strips.
 const lobes=[[.131,.591],[.255,1.012],[.416,.604],[.806,.903],[.599,.293],[1,0]];
 function blade(p,a,len,width,lift,c,plane){
  const d=V3(cos(a),lift,sin(a)).normalize();
  const w=V3(-d.z,.244*sin(6*a),d.x).normalize(),curl=sin(a*3.141+.73);
  const base=point(p,c,.626);
  if(plane){
   for(let j=0;j<=10;j++){
    const [t,u]=lobes[min(j,10-j)],side=j<5?-1:1;
    const along=t*(1+.069*side*curl),across=width*u*side*(1+.073*cos(j*2.91+a));
    const edge=p.clone().addScaledVector(d,len*along).addScaledVector(w,across);
    edge.y+=len*(.071*sin(PI*along)-.033*along)+.192*abs(across);
    if(late)edge.y+=len*(.101*curl*along-.113*along*along)+.28*abs(across)*curl;
    const mid=p.clone().lerp(edge,.523);
    mid.y+=len*(j%2?.036:.065);
    const k=point(mid,j===5?late?0xde9e44:0x94ad51:c,j%2?1.043:.838);
    point(edge,late&&j%3===0?0xc0602c:c,j%2?1.144:.976);
    if(j){index.push(base,k-2,k);quad(k-2,k-1,k,k+1)}
   }
   return
  }
  const outline=willow?[.65,1,.769,.352]:early?[.423,.849,.79,.44]:[.539,.991,.921,.517];
  const arch=willow?.069+.021*curl:fruit?.095+.049*curl:early?.14:.124;
  for(let i=0;i<4;i++){
   const t=(i+1)*.2,u=width*outline[i];
   const mid=p.clone().addScaledVector(d,t*len).addScaledVector(w,width*curl*.283*t*t);
   mid.y+=len*sin(PI*t)*arch;
   const v=mid.clone().setY(mid.y+(early?.514:fruit?.198:.238)*u);
   const k=point(v.clone().addScaledVector(w,-u),c,.765+.173*t);
   point(mid,fruit?0x82a455:c,fruit?.926:1.256);
   point(v.clone().addScaledVector(w,u),c,.683+.168*t);
   if(!i)index.push(base,k,k+1,base,k+1,k+2);
   else{quad(k-3,k-2,k,k+1);quad(k-2,k-1,k+1,k+2)}
  }
  const tip=p.clone().addScaledVector(d,len).addScaledVector(w,width*curl*.283);
  const end=point(tip,c,1.144);
  index.push(end-3,end-2,end,end-2,end-1,end)
 }
 // Hang overlapping whorls of scales around a dark seed core. The
 // shared edges stay tucked under the next whorl at every viewing angle.
 function cone(p,a){
  const axis=V3(.194*cos(a),-1,.194*sin(a)).normalize();
  const side=V3(-sin(a),0,cos(a)),front=axis.clone().cross(side);
  bead(p.clone().addScaledVector(axis,.049),.0187,.104,0x583520,false,axis);
  function rim(t,angle,r){
   return p.clone().addScaledVector(axis,.101*t)
    .addScaledVector(front,r*cos(angle)).addScaledVector(side,r*sin(angle))
  }
  for(let j=0;j<6;j++){
   const t=j*.159,base=pos.length/3;
   const radius=(.007+.0206*sin(.538+3.11*t))*(1+.041*sin(11*j));
   for(let k=0;k<5;k++){
    const ang=TAU*k/5+j*.547;
    const i=point(rim(t,ang-.628,radius*.495),0x4f301e);
    point(rim(t+.175,ang-.628,radius*.831),0x845637,.841);
    point(rim(t+.213+.023*sin(ang*7),ang,radius),j%2?0xa47147:0xb07e58,k%2?1.038:.911);
    const h=base+3*((k+1)%5);
    index.push(i,i+1,i+2,i,i+2,h,h,i+2,h+1);
    if(j===5)index.push(i+1,base+15,i+2,i+2,base+15,h+1)
   }
   if(j===5)point(rim(1.055,0,0),0x744224,.894)
  }
 }
 // The powder follows three upward-facing bundles. Each strip has a
 // narrow buried base, two rounded shoulders and a scoured end.
 function rime(base,mid,tip,side,width,a){
  const k=point(base,0xb3cbd9,.73),forward=tip.clone().sub(base);
  for(let i=0;i<2;i++){
   const f=i?.319+.139*cos(a):.408+.134*sin(a);
   const p=i?mid.clone().lerp(tip,f):base.clone().lerp(mid,1-f);
   const w=(i?.979+.18*cos(1.6*a):.935)*width;
   const lip=p.clone().addScaledVector(forward,.104*sin(a+3*i));
   point(lip.addScaledVector(side,-w*(1+.213*sin(a+4*i))).setY(p.y-w*.16),0x99b7c7,.817);
   point(p.clone().setY(p.y+w*(i?.512:.725)),0xf7fafb,1.17);
   point(p.addScaledVector(forward,.102*cos(a+4*i)).addScaledVector(side,w*(1-.27*cos(a+2*i))).setY(p.y-.25*w),0xd2e3ee,.938)
  }
  point(mid.clone().lerp(tip,.636+.21*sin(1.361*a)),0xe9f2f6);
  index.push(k,k+1,k+2,k,k+2,k+3);
  quad(k+1,k+4,k+2,k+5);quad(k+2,k+5,k+3,k+6);
  index.push(k+4,k+7,k+5,k+5,k+7,k+6);
  // The darker underside sits against the supporting needles.
  index.push(k,k+3,k+1,k+1,k+3,k+6,k+1,k+6,k+4,k+4,k+6,k+7);
  seat(base,k)
 }
 function needles(p,a,i){
  const dir=V3(.085*cos(a),.017,.085*sin(a));
  pole(p,p.clone().add(dir),.0042,.0028,wood,4);
  for(let j=0;j<4;j++){
   const r=random(),t=.14+.216*j+.118*r;
   const root=p.clone().addScaledVector(dir,t);
   const bearing=a+(j===0?1.274:j===1?-1.283:j===2?.618:-.284)+.594*(random()-.5);
   const long=.093+.052*random(),width=.034+.024*random();
   const radial=V3(cos(bearing),0,sin(bearing)),side=V3(-radial.z,0,radial.x);
   const tip=root.clone().addScaledVector(radial,long);
   tip.y+=(j?.024:-.019)+.064*(r-.5);
   const arch=.006+.008*r,mid=root.clone().lerp(tip,.48);mid.y+=arch;
   for(let k=0;k<7;k++){
    const f=(k-3)/3,reach=k===3?1:.788+.461*random();
    const start=root.clone().addScaledVector(dir,.179*sin(3.746*k+a));
    const end=root.clone().lerp(tip,reach).addScaledVector(side,f*width*(.96+.367*sin(5.31*k+.746*a)));
    end.y-=abs(f)*(-.012+.084*random());
    const bend=start.clone().lerp(end,.48).addScaledVector(side,.109*f*width);
    bend.y+=arch*(.71+.468*random());
    const tilt=.68*sin(2.42*k+1.09*a);
    const w=side.clone().multiplyScalar(.00347).setY(.00324*tilt);
    const m=point(start.clone().addScaledVector(w,-.688),0x163b30);
    point(start.clone().addScaledVector(w,.688),0x254b37);
    point(bend.clone().sub(w),0x356145);
    point(bend.clone().add(w),0x2c503a);
    point(end,t>.82?0x84964e:k%3?0x567b51:0x688355);
    quad(m,m+1,m+2,m+3);index.push(m+2,m+3,m+4)
   }
   if(winter&&j)rime(root,mid,tip,side,width*(.329+.202*r),a+4.174*j)
  }
  if(!i)cone(p,a)
 }
 function cluster(p,a,i){
  if(type==='magnolia'||type==='cherry'){
   flower(p,a,type==='magnolia',type==='cherry');
   if(type==='cherry'){
    const q=p.clone().add(V3(.067*cos(a+1.53),-.013+.031*sin(4.33*a),.067*sin(a+1.53)));
    pole(p,q,.002,.0016,wood,3);flower(q,a+1.5,false)
   }
  }else if(pine){
   needles(p,a,i)
  }else if(winter&&!willow){
   const axis=V3(.61*cos(a),1,.61*sin(a)).normalize();
   const q=p.clone().addScaledVector(axis,.016);
   bead(q,.008,.037,0x895538,false,axis);
   if(i%2===0){
    const end=p.clone().add(V3(.036*cos(a),-.092-.043*abs(sin(a)),.032*sin(a)));
    pole(p,end,.0019,.0011,wood,3);bead(end,.019,.038,0x745034,true)
   }
  }else if(willow){
   const young=type==='springWillow',gold=type==='goldWillow';
   const colors=gold?[0xb3a52e,0xd29632,0xdfba42]:young?[0x8ea340,0x95ab47,0x849737]:[0x3d6f37,0x699341,0x568136];
   // The hanging shoot persists after leaf fall. Leaves and winter
   // buds must start on the actual two segments of that pliant stem.
   const reach=.292+.062*sin(8.73*a),end=p.clone().add(V3(.041*cos(a),-reach,.051*sin(a)));
   const bow=V3(.028*cos(a+.811),-.012,.029*sin(a+.811));
   pole(p,end,.0038,.0016,wood,4,bow);
   for(let j=0;j<6;j++){
    if(gold&&(i+j)%3===0||winter&&j!==2&&j!==5)continue;
    const t=(j+.74)/6,q=p.clone().lerp(end,t).addScaledVector(bow,1-abs(2*t-1));
    const bearing=a+j*2.911+.16*sin(5.09*a+j),reach=1+.135*sin(1.771*i+4.62*j);
    const start=pos.length/3;
    if(winter){
     const axis=V3(.682*cos(bearing),.977,.682*sin(bearing)).normalize();
     bead(q.clone().addScaledVector(axis,.009),.0053,.022,0x9f603d,false,axis);
     seat(q,start);
     continue
    }
    blade(q,bearing,(young?.091:.151)*reach,.0109*reach,young?-.74:gold?-2.076:-1.672,
     colors[(i+j)%3],false);
    if(young&&j===2)bead(q.clone().setY(q.y-.022),.011,.055,0xe8d991);
    seat(q,start)
   }
  }else if(type==='fan'||type==='gold'){
   for(let j=0;j<4;j++)fan(p,a+j*1.64,.78+random()*.38,type==='gold')
  }else{
   const autumn=late,plane=type==='plane'||autumn;
   const color=autumn?[0xe48e28,0xb14529,0xcd6b23]:early?[0xa2bd52,0x8bae40,0xb1c462]:
    [0x3e753d,0x679440,0x78a84a];
   for(let j=0;j<4;j++){
    const bearing=a+j*2.397,reach=.103+random()*.08;
    blade(p,bearing,reach*(early?.733:1),plane?.067:early?.032:.041,
     (early?.621:autumn?.348:.493)-random()*.984,color[(j+i)%3],plane)
   }
   if(fruit){
    for(let j=0;j<2;j++){
     const bearing=a+j*1.772+.81;
     const q=p.clone().add(V3(.032*cos(bearing),-.052-random()*.044,.032*sin(bearing)));
     const scale=1+.146*sin(1.87*i+3.4*j);
     pole(p,q,.0018,.0012,0x57642b,3);
     bead(q,.0122*scale,.023*scale,scale<.894?0xe37b37:j?0x963030:0xce4831,true)
    }
   }
  }
 }
 const elbow=V3(.055,.063,.29),end=V3(-.012,willow?-.535:.132,.66);
 limb(V3(0,0,0),elbow,pine?.009:.015,pine?.007:.01);
 limb(elbow,end,pine?.007:.01,.005);
 for(let i=0;i<5;i++){
  const t=(i+.24+.29*timber())/5,side=i%2?-1:1,p=elbow.clone().lerp(end,t);
  const dir=i*2.39996+.81;
  const q=p.clone().add(V3(side*(.114+.113*timber()),(willow?-.12:.022)+.135*timber(),.063+.133*timber()));
  const bow=V3(-side*.012,(willow?.009:-.019)*(.65+.62*timber()),.022*sin(dir));
  limb(p,q,.006,.0027,bow);
  const start=pos.length/3;
  cluster(q,dir,i);
  if(!pine&&!willow)seat(q,start);
  if(i%2===0){
   const base=p.clone().lerp(q,.4).addScaledVector(bow,.8);
   const tip=base.clone().add(V3(side*(.027+.044*timber()),.036+.066*timber(),-.058-.059*timber()));
   limb(base,tip,.004,.0018);
   const fork=pos.length/3;
   if(type==='magnolia'||type==='cherry'){
    const axis=V3(.613*cos(dir),.677,.613*sin(dir)).normalize();
    bead(tip.clone().addScaledVector(axis,.017),.013,.048,type==='magnolia'?0xc07178:0xe398ae,false,axis)
   }
   else cluster(tip,dir+1.26,i+5);
   if(!pine&&!willow)seat(tip,fork)
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('color',new T.Uint8BufferAttribute(rgb,3,true));
 g.setIndex(index);g.computeVertexNormals();
 // Unit normals need less precision than metre coordinates. Normalized
 // signed shorts preserve the curved creases without new shader inputs.
 const normals=g.attributes.normal.array,packed=new Int16Array(normals.length);
 for(let i=0;i<normals.length;i++)packed[i]=round(normals[i]*32767);
 g.setAttribute('normal',new T.BufferAttribute(packed,3,true));
 if(seats.length)g.userData.seats=new Float32Array(seats);
 g.computeBoundingSphere();
 return g
}

// Nearby tips share geometry by season and species. Store only the fork
// positions, not a scene node per twig. Never alter the grove random stream.
function seasonalSprigs(B){
 const cells=new Map(),groups=new Map(),root=new T.Group(),size=16;
 root.name='四季枝梢';root.visible=false;
 const mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
 campusClothingLight(mat);
 const light=mat.onBeforeCompile;
 mat.customProgramCacheKey=()=>'dut-twig-2';
 mat.defaultAttributeValues={twigSeat:[0,0,0]};
 mat.onBeforeCompile=shader=>{
  light(shader);
  shader.uniforms.twigTime=uniforms.uTime;
  shader.uniforms.uSeasonTurn=uniforms.uSeasonTurn;
  shader.vertexShader='uniform float twigTime,uSeasonTurn; attribute vec3 twigSeat;\n'+
   shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    if(uSeasonTurn>0.&&twigSeat.z>0.)
     transformed=mix(transformed,twigSeat*vec3(.3125,.875,.8125),uSeasonTurn);
    float breeze=sin(twigTime*1.56+instanceMatrix[3].x*.37+instanceMatrix[3].z*.52);
    transformed.x+=breeze*.021*transformed.z*transformed.z;
   `)
 };
 // Pack the destination rather than a rounded displacement. Every point
 // in a flower then reaches the exact same place at the season boundary.
 // No extra attribute is bound outside the transition; bare wood, willow
 // stems and evergreen needles use the zero default throughout.
 function growth(g,turning){
  if(!turning){
   if(g.attributes.twigSeat)g.deleteAttribute('twigSeat');
   return
  }
  const data=g.userData;
  if(g.attributes.twigSeat||!data.seats&&!data.growth)return;
  if(!data.growth){
   const a=new Int8Array(g.attributes.position.count*3),s=data.seats;
   for(let i=0;i<s.length;i+=5){
    const x=round(s[i+2]*127/.3125),y=round(s[i+3]*127/.875),z=round(s[i+4]*127/.8125);
    for(let j=s[i]*3;j<s[i+1]*3;j+=3){a[j]=x;a[j+1]=y;a[j+2]=z}
   }
   data.growth=new T.BufferAttribute(a,3,true);
   delete data.seats
  }
  g.setAttribute('twigSeat',data.growth)
 }
 let serial=0;
 function plant(x,y,z,a,kind){
  // The old, flat sprays sometimes end right against a wall. Leave the
  // solid extension off there, including its full length and wind swing.
  if(overlaps(solids,x+.48*sin(a),z+.48*cos(a),.92))return;
  const key=floor(x/size)*256+floor(z/size);
  let cell=cells.get(key);
  if(!cell){cell=[];cells.set(key,cell)}
  cell.push(x,y,z,a,kind,++serial)
 }
 const paint=new T.Color();
 function pool(type){
  let mesh=groups.get(type);
  if(!mesh){
   mesh=new T.InstancedMesh(sprigGeometry(type),mat,20);
   mesh.name=type;mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;
   mesh.userData.placements=new Float64Array(20);
   mesh.userData.prefix=0;
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
   mesh.setColorAt(0,paint);mesh.instanceColor.setUsage(T.DynamicDrawUsage);
   root.add(mesh);groups.set(type,mesh)
  }
  return mesh
 }
 const willows=['springWillow','greenWillow','goldWillow','snowWillow'];
 function style(s,k){
  if(k===1)return s===3?'snowPine':'Pine';
  if(k===2)return willows[s];
  if(s===3)return 'snow';
  if(k===4)return s===2?'gold':'fan';
  if(!s)return k===6?'magnolia':k===3?'cherry':'spring';
  if(s===2)return 'amber';
  return k===3?'fruit':k===6?'leaf':'plane'
 }
 // 1.86 m covers the largest model, its scale and the sway in the
 // vertex shader. Reserve 6 cm for head motion and 18 cm for a turn.
 const transform=new T.Object3D(),view=mat4(),frustum=new T.Frustum(),bound=new T.Sphere(V3(),2.10);
 const lens=mat4(),rotation=new T.Quaternion();
 const stock=[],visible=[];
 let lastX,lastY,lastZ,lastReach,lastSeason,wasTurning=false;
 const turn=typeof uniforms==='undefined'?null:uniforms.uSeasonTurn;
 function update(t,dt,ctx){
  const cam=ctx.camera;
  if(!cam||ctx.indoor||ctx.ride||visualOptions.conserve||tinyDevice){
   root.visible=false;lastReach=0;return
  }
  // Preserve detail with a telephoto lens. A full 3-D distance check
  // prevents an overhead flight from submitting every twig below it.
  const s=ctx.season,reach=(quality===2?13.8:quality===1?10:6)*clamp(57/cam.fov,1,1.74);
  const {x,y,z}=cam.position,dot=rotation.dot(cam.quaternion);
  const turning=turn?.value>0;
  if(turning!==wasTurning){
   for(const mesh of groups.values())if(mesh.visible||!turning)growth(mesh.geometry,turning);
   wasTurning=turning
  }
  // The chord of a rotation is 2 sin(angle/2). Bound its length at
  // the farthest tip anchor, including roll and narrow telephoto views.
  if(lastReach===reach&&lastSeason===s&&lens.equals(cam.projectionMatrix)&&
     (lastX-x)**2+(lastY-y)**2+(lastZ-z)**2<.0036&&
     4*(1-dot*dot)*reach*reach<.18*.18)return;
  lens.copy(cam.projectionMatrix);rotation.copy(cam.quaternion);
  lastReach=reach;lastSeason=s;lastX=x;lastY=y;lastZ=z;
  frustum.setFromProjectionMatrix(view.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  visible.length=0;
  for(let i=floor((x-reach)/size);i<=floor((x+reach)/size);i++)
   for(let j=floor((z-reach)/size);j<=floor((z+reach)/size);j++){
    const cell=cells.get(i*256+j);
    if(!cell)continue;
    for(let k=0;k<cell.length;k+=6){
     const a=cell[k],b=cell[k+1],c=cell[k+2];
     const d=(x-a)**2+(y-b)**2+(z-c)**2;
     if(d>=reach*reach)continue;
     bound.center.set(a,b,c);
     if(!frustum.intersectsSphere(bound))continue;
     const row=stock[visible.length]??={};
     row.x=a;row.y=b;row.z=c;row.d=d;row.yaw=cell[k+3];row.kind=cell[k+4];row.id=cell[k+5];
     visible.push(row)
    }
   }
  for(const mesh of groups.values()){mesh.count=0;mesh.visible=false}
  // When a dense stand reaches the budget, taper at the next closest
  // branch rather than dropping the nearest flowers on a cell crossing.
  const cap=quality===2?20:quality===1?12:5;
  if(visible.length>cap)visible.sort((a,b)=>a.d-b.d);
  const edge=visible.length>cap?sqrt(visible[cap].d):reach;
  root.visible=false;
  for(let i=0;i<min(cap,visible.length);i++){
   const row=visible[i],type=style(s,row.kind);
   const fade=smooth((edge-sqrt(row.d))/min(edge*.32,3.4));
   if(fade<.06)continue;
   const mesh=pool(type),n=mesh.count++,data=mesh.userData;
   mesh.visible=root.visible=true;
   // A retained fork in the same slot has the same rotation and tint.
   // Its only varying component is the scale near the visibility edge.
   const key=2*row.id+fade;
   if(data.placements[n]===key&&n<data.prefix)continue;
   data.placements[n]=key;data.changed=true;
   const seed=sin(row.x*38.1+row.z*17.5),hue=cos(row.z*9.24+row.y);
   transform.position.set(row.x,row.y,row.z);
   transform.rotation.set(.123*seed,row.yaw+.31*seed,.28*hue,'YXZ');
   const scale=(1.03+.21*seed)*fade;
   transform.scale.set(scale*(1+.108*hue),scale*(1-.079*hue),scale);
   transform.updateMatrix();mesh.setMatrixAt(n,transform.matrix);
   paint.setRGB(1+.11*hue,1+.094*hue,1+.133*seed);
   mesh.setColorAt(n,paint)
  }
  for(const mesh of groups.values())if(mesh.visible){
   if(turning)growth(mesh.geometry,true);
   const data=mesh.userData;
   data.prefix=mesh.count;
   if(!data.changed)continue;
   data.changed=false;
   upload(mesh.instanceMatrix,mesh.count);
   upload(mesh.instanceColor,mesh.count)
  }
 }
 function upload(attr,n){
  attr.clearUpdateRanges?.();
  attr.addUpdateRange?.(0,n*attr.itemSize);
  attr.needsUpdate=true
 }
 function finish(){
  if(!cells.size)return;
  for(const [key,values] of cells)cells.set(key,new Float32Array(values));
  if(typeof firstFrame!=='undefined')firstFrame.anticipate(pool('spring'));
  B.add(root);B.tick(update)
 }
 return {plant,finish}
}
