
// Secondary buildings use their individual footprint edges, with varying heights,
// roofs, bays, plinths, entrance canopies and dormitory balcony rails.
function genericCampus(B,checkpoint){return assembleInStages(secondaryBlocks(B),checkpoint)}
// Assign a construction type only after the surveyed models have had first
// refusal. Unnamed footprints use their height and plan, never a made-up use.
function blockType({k,n,l,c}){
 if(k==='apartments'||k==='dormitory')return l<=3?'house':'flats';
 if(!c)return l>=7?'tower':'annex';
 if(/汽车实验室|机械工厂|铸造中心|起重实验室/.test(n))return 'workshop';
 if(/实验|研究所/.test(n))return 'lab';
 if(/食府|商店|咖啡厅/.test(n))return 'shop';
 if(/活动中心|训练中心|浴池/.test(n))return 'hall';
 return n?'college':'annex'
}
// A real return, sill and head give the grouped windows depth in an oblique
// view. Glazing reuses the existing night, reflection and room-light shaders.
function projectingWindows(f,x,y,w,height,depth,columns,rows,stone){
 // Keep the opening hollow. A solid backing directly behind the pane
 // would fight it in the depth buffer in a long street or aerial view.
 for(const s of [-1,1]){
  // Wrap daylight round the corners of deep bays. The panel ends inside
  // the jamb and passes just behind the wall, under the existing caps.
  const d=depth>.5?.152:depth;
  if(d<depth){
   const side=x+s*(w*.5-.037),a=[side,y,-.012],b=[side,y,depth-.108];
   f.facade(s>0?b:a,s>0?a:b,height,1,rows,'#788582',2)
  }
  f.box(x+s*w*.475,y+height*.5,depth-d*.5,w*.05,height,d,stone)
 }
 f.facade([x-w*.45,y,depth-.042],[x+w*.45,y,depth-.042],height,columns,rows,'#677478',2);
 for(const h of [y,y+height])f.box(x,h,depth*.56,w+.13,.135,depth*1.29,stone)
}
function residentialFront(f,len,bays,pitch,floors,type,terrace,red){
 if(bays<4||floors<2)return;
 const stride=len/bays,sunny=f.c>.24||abs(f.c)<=.24&&f.s>0;
 const stone=red?'#d8c9b1':'#d5d7cf',small=type==='house',tower=type==='tower';
 const count=small?2:clamp(round(len/(tower?21:16)),1,5);
 if(sunny&&terrace){
  // Open, sheltered loggias, separated at the party walls. The solid
  // balcony edge and parapet stay together as the detail level changes.
  const old=forcedLOD;forcedLOD=1;
  const span=small?len*.79:len-.82;
  for(let j=0;j<=count;j++)f.box((j/count-.5)*span,pitch*(floors+1)*.5,.421,
    .134,pitch*(floors-1),.883,stone);
  for(let j=1;j<floors;j++){
   const y=j*pitch;
   f.box(0,y,.43,span+.19,.18,.94,stone);
   f.box(0,y+.45,.839,span+.10,.68,.111,red?'#a26450':'#a6ada6');
   f.box(0,y+1.02,.839,span+.10,.072,.094,'#586161',0,'metal');
   for(let i=1;i<bays;i++)f.box((i/bays-.5)*span,y+.886,.839,.056,.266,.061,'#596166',0,'metal');
  }
  forcedLOD=old;
 }else{
  // Paired sunrooms face the light. The other elevation shows a narrow
  // vertical stair window with a separate light for each half landing.
  const groups=small&&!sunny?1:count;
  for(let i=0;i<groups;i++){
   const x=((i+.5)/groups-.5)*len;
   const w=min(len/groups*.62,stride*(sunny?(small?1.12:1.77):.89));
   const first=small||sunny?1:0;
   const sill=first?max(pitch,f.g(x,.4)+2.82):f.g(x,.2)+.45;
   const h=pitch*floors-sill-.18;
   if(h<1)continue;
   projectingWindows(f,x,sill,w,h,sunny?.66:.227,sunny?2:1,(floors-first)*(sunny?1:2),stone);
   if(!sunny||tower)continue;
   const old=forcedLOD;forcedLOD=1;
   f.box(x,sill+h*.5,.671,.082,h,.087,'#9ea5a2',0,'metal');
   for(let j=1;j<floors-first;j++)f.box(x,sill+j*h/(floors-first),.706,w+.057,.192,.148,stone);
   if(small)for(let j=0;j<floors-first;j++)f.box(x,sill+(j+.37)*h/(floors-first),.677,w*.9,.067,.098,'#a9aba4',0,'metal');
   forcedLOD=old
  }
 }
}
// Low planting on the lawn side of the two-metre perimeter walk. Keep the
// paved approach and road shoulder clear, using an independent local seed.
function facadeGarden({front:f,len},entrance,id){
 const r=randomSeed(id^round(f.x*137+f.z*263));
 const inner=entrance*.5+1.36,outer=len*.5-1.11;
 if(outer-inner<1.65)return;
 const palette=['#4f6847','#4a603e','#637344','#405e45'];
 for(const side of [-1,1]){
  const n=min(6,floor((outer-inner)/.731)),start=min(outer-n*.73,inner+1.74*r());
  const flowering=r()<.45;
  for(let i=0;i<n;i++){
   const x=side*(start+.735*(i+.5)),z=2.53+r()*.261;
   const [a,b]=f.pt(x,z);
   if(isRoad(a,b,2.22)||!passable(a,b,.6))continue;
   const h=.18+r()*.09,y=f.g(x,z)+h*.8,rx=.48+r()*.137,rz=.392+r()*.095;
   const color=pick(palette,r);
   if(typeof courtClump==='function')courtClump(f,x,y,z,rx,h,rz,color,'leaf','juniper');
   else f.oval(x,y,z,rx,h,rz,color,'leaf',8);
   if(flowering&&i%2)f.oval(x+.093,y+h*.84,z+.054,.145,.101,.132,
    side<0?'#bdc4d7':'#cbb4c7','hydrangea',7)
  }
 }
}
// A display window sits in a deep metal frame, with no exposed glass
// edges. The two bytes of every vertex hold one datum for the whole
// facade. Keep the room level even where the pavement changes height.
function shopWindow(f,x,low,high,w,dining,door=false,datum=f.y+f.g(0,0)){
 const z=door?.52:.1815,l=x-w/2,r=x+w/2;
 const pane=[[l,low,z],[r,low,z],[r,high,z],[l,high,z]];
 // The top bit marks doors. Wrap the floor every 8 m, including below
 // the plaza datum. displayRoom recovers it relative to the first-storey pane.
 const level=round(16*datum)&127;
 const origin=[round(6*(f.c*f.x-f.s*f.z))&255,level+(door?128:0)];
 polygonFace(pane.map(p=>f.wp(p)),dining?'#697776':'#64787d',dining?43:42,[origin,origin,origin,origin])
}
function blockFront(edge,type,pitch,floors,red,entrance){
 const {front:f,len,nBays:bays}=edge,stride=len/bays,h=pitch*floors;
 const stone=red?'#d6c5aa':'#d2d1c9',metal=red?'#624941':'#485c65';
 if(edge.ribbon){
  // A long corridor elevation has grouped lights and deeper spandrels.
  // Upper dining rooms are shaded by a projecting brow on each floor.
  const dining=type==='shop',spacing=dining?2:3;
  for(let i=0;i<=bays;i+=spacing){
   const x=(i-bays*.5)*stride;
   f.box(x,(h+pitch)*.5,.141,dining?.205:.398,h-pitch,.384,stone);
  }
  for(let j=1;j<floors;j++){
   const y=j*pitch;
   f.box(0,y+.023,.089,len+.021,.572,.256,dining?'#9a7b68':'#bdb8ac');
   f.box(0,y+.291,.148,len+.111,.098,.393,stone);
   f.box(0,y+pitch*.91,dining?.338:.156,len+.08,.105,dining?.776:.40,metal,0,'metal')
  }
 }
 if(type==='college'&&red){
  f.box(0,h-.562,.128,len+.28,.288,.439,stone);
  f.box(0,h-.374,.235,len+.38,.093,.526,'#a08b72');
 }
 if(type==='workshop'){
  // Tall paired levels in the workshop, with a clerestory over the
  // first transom and a separately glazed upper floor.
  for(let i=0;i<=bays;i++){
   const x=(i-bays*.5)*stride;
   if(abs(x)<entrance*.5)continue;
   const g=f.g(x,.2);
   f.box(x,(g+h)*.5,.096,.38,h-g,.303,stone);
  }
  f.box(0,pitch*2,.166,len,.407,.459,stone);
  f.box(0,pitch*1.39,.109,len,.169,.293,metal,0,'metal');
  for(let i=0;i<bays;i++){
   const x=(i+.5-bays*.5)*stride;
   if(abs(x)>entrance*.5)f.box(x,pitch,.146,stride-.24,.128,.247,metal,0,'metal')
  }
  return
 }
 if(type==='shop'){
  // Continuous glazed shopfronts meet the doorposts. Keep the head
  // level across the hill, but step the stone plinth with the sidewalk.
  const end=len*.5-.23,post=entrance*.5+.246,top=min(pitch-.25,f.g(0,0)+3.36);
  const dining=floors>2,trim=dining?'#785742':'#365f72';
  for(const [a,b] of entrance?[[-end,-post],[post,end]]:[[-end,end]]){
   const n=max(1,round((b-a)/3.72)),w=(b-a)/n;
   for(let j=0;j<n;j++){
    const x=a+w*(j+.5),bottom=f.g(x,.24)+.25;
    if(top-bottom<1.2)continue;
    shopWindow(f,x,bottom,top,w-.083,dining);
    f.box(x,bottom-.191,.112,w,.421,.254,'#8f897e');
    f.box(x,top-.587,.188,w,.072,.094,metal,0,'metal');
    for(const s of [-1,1])f.box(x+s*w/6,(top+bottom)*.5,.189,.059,top-bottom,.086,metal,0,'metal');
    for(const s of [-1,1])f.box(x+s*(w-.046)*.5,(top+bottom)*.5,.133,.054,top-bottom,.213,metal,0,'metal');
    if(!entrance)continue;
    const old=forcedLOD;forcedLOD=1;
    // Frosted safety film sits on the glass below the metal dividers.
    f.box(x,bottom+.855,.189,w-.09,.084,.009,dining?'#c9ae84':'#c1d1cf',0,'flat');
    f.box(x,bottom+.772,.189,w-.09,.018,.009,trim,0,'flat');
    f.box(x,top-.052,.747,min(1.43,w*.42),.056,.168,dining?'#ffdaa3':'#fff4dc',0,'lit');
    if(dining){
     // Slatted oak privacy screens at table height, set off the pavement.
     const slats=max(4,round(w/.171));
     for(let i=0;i<slats;i++)
      f.box(x+w*((i+.5)/slats-.5),bottom+.304,.291,.067,.774,.079,'#80583e',0,'wood');
     for(const y of [-.064,.69])f.box(x,bottom+y,.258,w,.058,.167,'#674635',0,'wood')
    }else{
     // Short cloth valances on the shop bays. Seams follow the mullions.
     const y=top-.29;
     f.face([[x-w/2,y,1.147],[x+w/2,y,1.147],
       [x+w/2,top-.058,.254],[x-w/2,top-.058,.254]],trim,'flat');
     f.box(x,y-.059,1.148,w-.018,.141,.032,trim,0,'flat');
     f.box(x,y-.099,1.17,w-.018,.021,.013,'#d0c5ab',0,'flat');
     for(const s of [-1,1])f.beam([x+s*w*.489,y,1.124],[x+s*w*.489,top-.063,.254],.035,.041,metal)
    }
    forcedLOD=old
   }
   f.box((a+b)*.5,top+.027,.586,b-a+.08,.142,1.22,stone);
   f.box((a+b)*.5,top+.116,1.143,b-a+.096,.264,.124,metal,0,'metal');
  }
  return
 }
 if(type==='lab'||type==='hall'){
  const old=forcedLOD;forcedLOD=1;
  if(type==='hall'){
   const bottom=max(pitch,h*.44),height=h-bottom-.32;
   for(let i=0;i<bays;i++){
    const x=(i+.5-bays*.5)*stride;
    f.box(x,bottom+height*.5,.077,stride-.31,height,.165,'#446371',0,'glass');
    f.box(x,bottom+height*.5,.289,.123,height,.51,stone);
   }
   for(let i=1;i<4;i++)f.box(0,bottom+i*height/4,.181,len,.144,.268,metal,0,'metal')
  }else{
   // Horizontal hoods and their end returns, with denser blades on
   // the sunlit side. Leave the transoms and the door lettering clear.
   for(let i=1;i<floors;i++){
    const y=pitch*(i+.852);
    f.box(0,y,.39,len+.125,.117,.866,stone);
    if(f.c>.2)f.box(0,y-.263,.647,len,.059,.304,metal,0,'metal')
   }
   for(let i=0;i<=bays;i+=2)f.box((i-bays*.5)*stride,h*.5+pitch*.5,.278,
    .133,h-pitch,.609,stone)
  }
  forcedLOD=old;
 }
 if((!entrance&&len<29)||floors<3)return;
 // Stair lights divide the teaching blocks into wings. Place a single
 // bright bay over a portal, paired bays on a long classroom frontage.
 const count=entrance?1:clamp(round(len/30),1,4);
 for(let i=0;i<count;i++){
  const x=((i+.5)/count-.5)*len;
  const bottom=entrance?f.g(0,0)+4.21:max(pitch,f.g(x,.46)+2.93);
  const top=h+(entrance?.874:-.26);
  if(top-bottom<2.5)continue;
  const w=entrance?min(entrance*.8,6.1):min(4.4,stride*1.16);
  projectingWindows(f,x,bottom,w,top-bottom,.584,entrance?3:2,red?2*floors-2:floors-1,stone);
  if(entrance)for(const side of [-1,1]){
   f.box(side*(w*.5+.07),(top+bottom)*.5,.376,.287,top-bottom+.26,.827,red?'#884b3c':stone,0,red?'brick':'stone')
  }
 }
}
// Continue the stone base round each corner, including the inside of a
// notch. The two neighbouring walls share their mitre, even on a slope.
function blockFooting(B,p,area,low,base,height,red){
 const n=p.length,offset=area>0?-.276:.276;
 const foot=p.map(([x,z],i)=>{
  const [a,b]=p[(i+n-1)%n],[c,d]=p[(i+1)%n];
  const u=max(.001,hypot(x-a,z-b)),v=max(.001,hypot(c-x,d-z));
  const dx=(b-z)/u+(z-d)/v,dz=(x-a)/u+(c-x)/v;
  const m=offset/max(.5,dx*dx+dz*dz);
  return [x+m*dx,z+m*dz]
 });
 const top=base+height,rows=clamp(round((top-low)/.338),1,255);
 for(let i=0;i<n;i++){
  const j=(i+1)%n,l=area>0?j:i,r=area>0?i:j;
  const [a,b]=foot[l],[c,d]=foot[r],w=hypot(a-c,b-d);
  if(w<.045)continue;
  const bays=clamp(round(w/.958),1,255);
  const q=[a,top,b],s=[c,top,d];
  polygonFace([[a,low,b],[c,low,d],s,q],red?'#99897b':'#928d82','ashlar',
    [[0,0],[bays,0],[bays,rows],[0,rows]]);
  B.face([q,s,[p[r][0],top+.037,p[r][1]],[p[l][0],top+.037,p[l][1]]],red?'#cbbca6':'#bcbcb3')
 }
}
// End walls facing the hillside often have no entrance or sunroom.
// Fold the actual grid through a small stair projection; retain the
// original bay numbers on the flanks for independent occupied rooms.
function stairFront(f,len,bays,h,floors,color,style,red){
 const half=len*.5,n=floor((bays-1)*.5),u=half-len*n/bays;
 f.facade([-half,0,0],[-u,0,0],h,n,floors,color,style);
 f.facade([-u,0,.093],[u,0,.093],h,bays-2*n,floors*2,red?'#806257':'#74827e',2);
 f.facade([u,0,0],[half,0,0],h,n,floors,color,style,bays-n);
 for(const x of [-u,u])f.box(x,h*.5,.091,.238,h,.244,red?'#cbb699':'#d5d3c8');
}
// A5 sits across the slope. Continue the edges of each glazed stair
// into the exposed retaining wall. High vents step out on the lower
// side only, with a folded metal blade and a projecting stone sill.
function libraryPlinth(f,len,bays,batch){
 if(!batch){
  const previous=forcedLOD;
  try{forcedLOD=2;batch=faceBatch(f.x,f.z)}finally{forcedLOD=previous}
 }
 const pitch=len/bays,n=floor((bays-1)*.5),u=len*.5-pitch*n;
 const stone='#b5b3a8',reveal='#787c78';
 function strip(l,r,a,b,y,z,c,m='stone'){
  f.face([[l,a,b],[r,a,b],[r,y,z],[l,y,z]],c,m,batch)
 }
 function vent(x,y,w,panels){
  const l=x-w*.5,r=x+w*.5,top=y+1.026;
  // Louvres share their folds. There is no coplanar dark backing.
  for(let k=0;k<3;k++){
   const h=y+k*.342;
   strip(l,r,h,.18,h+.221,.243,'#36454b','metal');
   strip(l,r,h+.221,.243,h+.342,.18,'#748383','metal')
  }
  strip(l-.12,r+.12,y-.165,.129,y-.05,.257,stone);
  strip(l-.12,r+.12,y-.05,.257,y,.18,'#c5c4b9');
  strip(l-.12,r+.12,top,.18,top+.144,.134,reveal);
  for(const s of [-1,1]){
   const a=x+s*w*.5,b=a+s*.12;
   f.face([[a,y,.244],[b,y,.133],[b,top,.133],[a,top,.244]],reveal,'stone',batch)
  }
  for(let i=1;i<panels;i++){
   const a=l+w*i/panels;
   strip(a-.067,a+.067,y,.258,top,.258,'#a4a89f','metal')
  }
 }
 for(const s of [-1,1]){
  const x=s*u,y=f.g(x,.216)-.14;
  strip(x-.137,x+.137,y,.242,.418,.242,stone);
  for(const t of [-1,1]){
   const a=x+t*.137,b=x+t*.209;
   f.face([[a,y,.242],[b,y,.13],[b,.418,.13],[a,.418,.242]],reveal,'stone',batch)
  }
  const mid=s*(u+n*pitch*.5),w=pitch*(n-.497);
  if(max(f.g(mid-w*.5,.24),f.g(mid+w*.5,.24))< -2.785)vent(mid,-2.141,w,n)
 }
 if(max(f.g(-u,.24),f.g(u,.24))< -5.823)vent(0,-4.897,2*u-.986,bays-2*n);
 return batch
}
function blockRoof(edge,p,type,level,color,red,bare){
 const {front:f,len}=edge;
 const depth=max(...p.map(([x,z])=>(f.x-x)*f.s+(f.z-z)*f.c));
 const fits=(x,z,w,d)=>{
  const corners=rectAt(x,z,w,d);
  if(p.length>4)corners.push([x,z],[x-w*.5,z],[x+w*.5,z],[x,z-d*.5],[x,z+d*.5]);
  return corners.every(q=>inPoly(...f.pt(...q),p))
 };
 if((type==='house'||type==='annex')&&p.length===4&&depth>6&&depth<21&&
   fits(0,-depth*.5,len-.91,depth-.91)){
  // A hipped tile roof, aligned to the long wall rather than world axes.
  const r=len*.5+.25,y=level+.215,top=y+min(2.54,depth*.182);
  const s=max(.55,r-depth*.39),tint=red?'#795447':'#646b6c';
  const a=[-r,y,.23],b=[r,y,.23],c=[r,y,-depth-.23],d=[-r,y,-depth-.23];
  const u=[-s,top,-depth*.5],v=[s,top,-depth*.5];
  for(const face of [[a,b,v,u],[b,c,v],[c,d,u,v],[d,a,u]])f.face(face,tint,'shingle');
  for(const [i,j] of [[a,u],[b,v],[c,v],[d,u],[u,v]])f.beam(i,j,.115,.127,'#64615c','shingle');
  for(const z of [.24,-depth-.24])f.box(0,y-.032,z,len+.64,.116,.143,'#686863',0,'metal');
  for(const x of [-r,r])f.box(x,y-.039,-depth*.5,.117,.096,depth+.56,'#686863',0,'metal');
  // Two small exhaust stacks, flashed into the rear slope near the ridge.
  for(const side of [-1,1]){
   const x=side*s*.66,z=-depth*.59;
   f.box(x,top-.178,z,.488,1.039,.586,red?'#8a503e':'#a5a6a1',0,red?'brick':'stone');
   f.box(x,top+.379,z,.496,.159,.59,'#454f50',0,'metal');
   f.box(x,top+.509,z,.648,.112,.714,'#c2c0b7')
  }
  return top-level+.57
 }
 if(type==='workshop'){
  // Narrow, steep light faces and broad metal slopes. The footprint test
  // keeps even the end returns inside the notch of an L-shaped hall.
  const half=min(9.5,len*.19),n=max(1,floor((len-1.2)/(2*half+.8)));
  let added=false;
  for(let i=0;i<n;i++)for(let z=-3.6;z>-depth+2.9;z-=6.1){
   const x=(i+.5-n*.5)*len/n;
   if(!fits(x,z,2*half+.48,5.56))continue;
   const v=f.frame(x,z,0,level);
   const a=[-half,-.018,2.56],b=[half,-.018,2.56],c=[half,-.018,-2.56],d=[-half,-.018,-2.56];
   const u=[-half,1.61,2.08],q=[half,1.61,2.08];
   v.face([a,b,q,u],'#577987','smokedGlass');v.face([c,d,u,q],'#8b9698','metal');
   for(const side of [[a,u,d],[b,c,q]])v.face(side,color,'metal');
   v.box(0,1.62,2.08,2*half+.2,.104,.267,'#c3c5bb',0,'metal');
   const old=forcedLOD;forcedLOD=1;
   const m=max(1,round(half*.72));
   for(let j=0;j<=m;j++){
    const t=half*(2*j/m-1);
    v.beam([t,.034,2.60],[t,1.618,2.12],.099,.104,'#d0d1cc','metal');
    v.beam([t,.012,-2.56],[t,1.633,2.08],.058,.061,'#b0b7b6','metal')
   }
   forcedLOD=old;added=true
  }
  if(added){
   if(n%2===0&&len/n-2*half>1.8)for(const z of [-depth*.25,-depth*.71]){
    if(!fits(0,z,1.7,3.4))continue;
    f.box(0,level+.411,z,1.53,.858,3.08,'#a7aaa5',0,'metal');
    f.extractor(0,level+.86,z,1.66,.127,3.21,'#cecec6','ventTandem');
   }
   return 1.69
  }
 }
 if((type==='tower'||type==='flats'||type==='college')&&len>15){
  // Stair enclosures sit back from the parapet, with a ventilated face
  // under a projecting coping. Use the same groups as the street elevation.
  const n=clamp(round(len/32),1,4);
  let added=false;
  for(let i=0;i<n;i++){
   const x=len*((i+.5)/n-.5),z=-min(4.2,depth*.5);
   if(!fits(x,z,5.32,3.86))continue;
   f.box(x,level+1.04,z,4.66,2.15,3.21,red?'#ab705e':'#c6c2b6',0,red?'brick':'stone');
   f.box(x,level+2.192,z,5.02,.20,3.56,'#d5d3c9',0,'roof');
   const side=i<n*.5?1:-1;
   // A clerestory tucked under its own drip cap, and the much lower
   // fan deck on the service side. Keep out of re-entrant corners.
   f.box(x,level+1.13,z+1.563,3.235,1.204,.157,'#556160',0,'metal');
   f.facade([x-1.51,level+.623,z+1.672],[x+1.51,level+.623,z+1.672],1.052,2,1,'#606f70',2);
   f.box(x,level+1.72,z+1.689,3.4,.132,.352,'#d5d3c8');
   const u=x+side*3.263;
   if(fits(u,z,2.1,2.72)){
    f.extractor(u,level+.431,z,1.963,.924,2.532,'#adb3ae','ventTandem');
    f.box(u,level+.061,z,2.074,.184,2.651,'#737e7e',0,'metal');
    // One service run per roof. Bend into the roof clear of the next
    // enclosure. Test each leg separately on L-shaped footprints.
    const a=u+.923,b=x+min(8.74,len/(2*n)-1.13),run=b-a;
    const reach=min(6.34,depth+z-1.34),end=z-reach;
    if(!i&&run>1.86&&reach>2.5&&fits((a+b)*.5,z-.283,run+.98,.982)&&
      fits(b,z-reach*.5,1.58,reach+1.62)){
     const steel='#abb3b1',strap='#727f82';
     f.box((a+b)*.5,level+.355,z-.283,run,.514,.742,steel,0,'metal');
     f.box(b,level+.387,z-reach*.5+.029,.78,.607,reach+.161,steel,0,'metal');
     f.box((a+b)*.5,level+.319,z-.283,.177,.717,.834,strap,0,'metal');
     for(const k of reach>5?[.29,.689]:[.5])
      f.box(b,level+.354,z-reach*k,.874,.774,.184,strap,0,'metal');
     // Open slot beneath a projecting rain cap on the exhaust riser.
     f.box(b,level+.403,end,1.095,.857,1.151,'#929d9c',0,'metal');
     f.box(b,level+.913,end,1.04,.202,1.072,'#445154',0,'metal');
     f.box(b,level+1.06,end,1.394,.164,1.467,'#d1d4cb',0,'metal')
    }
   }
   added=true
  }
  if(added)return 2.3
 }
 if(bare){
  // Small roofs remain below the parapet clearance. A single curb
  // carries either a low twin exhaust or a split glass roof light.
  const z=-min(depth*.5,3.9),d=1.79;
  const w=min(3.61,len*.59);
  for(const x of [0,-len*.25,len*.25]){
   if(w<1.7||!fits(x,z,w+.38,d+.38))continue;
   f.box(x,level+.014,z,w+.24,.162,d+.24,'#adb0a9');
   if(type==='tower'){
    f.extractor(x,level+.055,z,w,.193,d,'#a1aaa9','ventPair');
    // The central bolts stand proud of the mesh on the low service deck.
    return max(.19,.1515+.177*.157*w)
   }
   f.box(x,level+.055,z,w,.193,d,'#64808b',0,'smokedGlass');
   f.box(x,level+.098,z,.157,.16,d+.046,'#b1b9b3');
   break
  }
 }
 return 0
}

// Chuyang × Mingde. The clipped corner opens towards the crossing. North
// of it a single low eave runs behind the marked parking bays. The map
// extract predates the cafe name and contains no storey counts.
// BV1GkmTzyERG 06:55–07:45 and campus/明德路商铺.md.
function mingdeShopSite(B,info){
 if(info.id===300180523){
  info.n='1949咖啡厅';
  // Keep the south and rear returns. Set back the splayed face to fit
  // the podium without moving the old shuttle marker or zebra.
  info.p=[[119.2,-144.8],[138.10,-145.1],[146.85,-153.8],[146.01,-167.2],
   [136.7,-167.2],[136.9,-163.5],[118.4,-163.2]];
  info.l=3;
  const [a,b]=info.p.slice(1,3),angle=atan2(a[1]-b[1],b[0]-a[0]);
  return {f:B.frame((a[0]+b[0])*.5,(a[1]+b[1])*.5,angle,7.125),
   width:hypot(a[0]-b[0],a[1]-b[1]),dining:false}
 }
 if(info.id===300184006){
  const f=B.frame(143.52,-185.68,PI/2-atan2(1.9,74.1),7.483);
  const width=32.34,depth=14.84;
  info.p=f.coords(rectAt(0,-depth/2,width,depth));
  info.l=1;
  return {f,width,depth,dining:true}
 }
}
function mingdeFace(f,l,r,b,t,z,c,m='metal'){
 f.face([[l,b,z],[r,b,z],[r,t,z],[l,t,z]],c,m)
}
// All six entrance leaves, their transoms and the display bays use the
// finished-floor datum. The recessed room stays level across the slope.
function mingdeDoors(f,w,dining){
 const ink=dining?'#493529':'#3d3c38',brass='#cab692',pitch=w/6;
 f.box(0,1.518,.238,w+.103,3.105,.442,ink,0,'metal');
 for(let i=0;i<6;i++){
  const x=(i-2.5)*pitch;
  shopWindow(f,x,.084,2.291,pitch-.073,dining,true,f.y);
  shopWindow(f,x,2.396,3.051,pitch-.073,dining,true,f.y);
  if(i)f.box(x-pitch/2,1.54,.514,.078,3.041,.105,ink,0,'metal');
  f.box(x,.081,.552,pitch-.029,.161,.061,'#9a968c',0,'metal');
  mingdeFace(f,x-pitch*.466,x+pitch*.466,.884,.947,.534,'#c6b38c','flat');
 }
 f.box(0,2.342,.529,w,.119,.099,ink,0,'metal');
 for(const s of [-1,1]){
  f.box(s*(w/2+.08),1.572,.315,.218,3.21,.614,dining?'#70543c':'#aba18f');
  f.rod([s*.139,.757,.647],[s*.139,1.63,.647],.032,brass,7);
  for(const y of [.793,1.591])f.box(s*.139,y,.589,.043,.048,.136,brass,0,'metal');
 }
 f.block(0,.293,w+.381,.622);
}
function mingdeDisplay(f,l,r,count,dining){
 const pitch=(r-l)/count,high=dining?2.877:3.092,sill=dining?.327:.312;
 const frame=dining?'#593929':'#454747',trim=dining?'#885639':'#937c68';
 for(let i=0;i<count;i++){
  const x=l+(i+.5)*pitch,width=pitch-.161;
  shopWindow(f,x,sill,high,width,dining,false,f.y);
  f.box(x,sill-.307,.054,pitch-.005,.612,.315,'#796e5d');
  for(const side of [-1,1]){
   const u=x+side*(pitch-.083)/2;
   f.box(u,1.496,.094,.093,3.186,.291,frame,0,dining?'wood':'metal');
   if(!dining)mingdeFace(f,x+side*pitch*.161-.027,x+side*pitch*.161+.027,sill,high,.206,frame);
  }
  f.box(x,high-.522,.194,width+.047,.063,.079,frame,0,'metal');
  const old=forcedLOD;forcedLOD=1;
  try{
   mingdeFace(f,x-width/2,x+width/2,1.078,1.166,.193,trim,'flat');
   if(dining){
    const n=round(width/.223);
    for(let k=0;k<n;k++)f.box(x+width*((k+.5)/n-.5),.587,.268,.067,.631,.077,trim,0,'wood');
    for(const y of [.279,.92])f.box(x,y,.26,width+.081,.066,.134,frame,0,'wood')
   }else{
    const a=x-width*.5,b=x+width*.5;
    f.face([[a,2.813,.702],[b,2.813,.702],[b,3.107,.138],[a,3.107,.138]],'#69433e','flat');
    mingdeFace(f,a,b,2.695,2.814,.703,'#804943','flat');
    mingdeFace(f,a,b,2.706,2.724,.717,'#dbc39b','flat');
   }
  }finally{forcedLOD=old}
 }
}
// Each stone tread and its walkable top share the same plane, including
// the drainage fall towards the lower corner of the crossing.
function mingdeStairs(f){
 const count=7,start=2.419,run=.379,end=start+count*run,top=5.119,base=6.271;
 const left=f.g(-base,end+.023),right=f.g(base,end+.023);
 const y=(x,i)=>mix(left,right,(x/base+1)*.5)*i/(count+1);
 const half=i=>mix(top,base,i/count);
 for(let j=0;j<=count;j++){
  const a=j?start+(j-1)*run:-.039,b=j?start+j*run:start;
  const w=half(j),u=half(max(0,j-1));
  const deck=markPoly(walkable,f.coords([[-u,a],[u,a],[w,b],[-w,b]]),f.y+max(y(-w,j),y(w,j)));
  deck.surface=(x,z)=>f.y+y(f.c*(x-f.x)-f.s*(z-f.z),j);
  const cuts=j?10:8;
  for(let k=0;k<cuts;k++){
   const l=(2*k/cuts-1),r=2*(k+1)/cuts-1;
   const at=(x,z)=>[x,y(x,j),z];
   const p=at(l*u,a),q=at(r*u,a),s=at(l*w,b),t=at(r*w,b);
   f.face([p,s,t,q],['#b8a192','#c0a89a','#b7a296'][(j+k*5)%3],'granite');
   const below=x=>j<count?y(x,j+1)-.009:f.g(x,b)-.197;
   f.face([[s[0],below(s[0]),b],[t[0],below(t[0]),b],t,s],k%2?'#917b6b':'#9f8575','granite');
  }
  f.beam([-w,y(-w,j)-.009,b],[w,y(w,j)-.009,b],.039,.029,'#d2c1ab','granite');
  for(const sign of [-1,1]){
   const x=sign*u,X=sign*w;
   f.face([[x,-1.776,a],[X,-1.776,b],[X,y(X,j),b],[x,y(x,j),a]],'#8f7766','granite')
  }
 }
 f.clear(0,3.771,2*base+1.25,9.008);
 const rng=randomSeed(24037);
 for(const s of [-1,1]){
  const x=5.85*s;
  f.box(x,-.375,1.325,1.435,2.11,2.621,'#90745f');
  f.box(x,.673,1.325,1.515,.142,2.716,'#beb09a');
  f.block(x,1.33,1.496,2.744);
  for(let i=0;i<7;i++){
   const d=.344+i*.327;
   const u=x+(rng()-.5)*.61,y=.894+rng()*.184;
   f.hedgeCrown(u,y,d,.453,.372+.317*rng(),.401,i%2?'#47623d':'#5c7541',0);
   if(i%2===0){
    const reach=.562+rng()*.462;
    if(typeof courtClump==='function')courtClump(f,u,y+reach*.49,d,.297,reach,.332,
      i===4?'#436039':'#486443','evergreen','cypress',1);
    else f.oval(u,y+reach*.49,d,.297,reach,.332,'#486443','evergreen');
   }
  }
 }
}

// The upper corner is divided by deep red fins and a dark grey fascia.
// Keep each row independent so the broad band between them stays opaque.
function mingdeCorner(B,info,site){
 const {f,width}=site,p=info.p,w=width/2;
 const stone='#ac9e88',enamel='#8f3735',shadow='#514f4c',gold='#e6c485';
 const height=10.79;
 for(const tri of T.ShapeUtils.triangulateShape(p.map(q=>new T.Vector2(...q)),[])){
  const q=tri.map(k=>[p[k][0],height+f.y,p[k][1]]);
  if((q[1][0]-q[0][0])*(q[2][2]-q[0][2])>(q[1][2]-q[0][2])*(q[2][0]-q[0][0]))q.reverse();
  B.face(q,'#888682','roof');
 }
 for(let i=0;i<p.length;i++){
  const [x,z]=p[i],[u,v]=p[(i+1)%p.length];
  const a=B.frame((x+u)*.5,(z+v)*.5,-atan2(v-z,u-x),f.y),r=hypot(x-u,z-v)*.5;
  const bays=i===1?5:i===0?6:4;
  mingdeFace(a,-r,r,-1.851,0,0,'#837668','granite');
  if(i>2){
   a.facade([-r,0,0],[r,0,0],3.57,max(1,round(2*r/3.28)),1,'#9e7562',3);
   for(const y of [3.57,7.18])a.facade([-r,y,0],[r,y,0],3.61,max(1,round(2*r/3.28)),1,'#b49581',1);
   for(const y of [3.62,7.18])a.box(0,y,.045,2*r,.132,.182,'#c8b8a2');
  }else{
   mingdeFace(a,-r,r,0,3.59,0,shadow,'stone');
   if(i===1){
    mingdeDoors(a,5.412,false);
    mingdeDisplay(a,-r+.24,-3.006,1,false);
    mingdeDisplay(a,3.006,r-.24,1,false)
   }else mingdeDisplay(a,-r+.209,r-.209,bays,false);
   for(const [lower,upper] of [[3.59,6.908],[7.528,height]]){
    a.facade([-r,lower,0],[r,lower,0],upper-lower,bays,1,'#5a6162',2);
    a.box(0,upper-.102,.062,2*r+.041,.174,.145,'#85898b',0,'metal')
   }
   a.box(0,7.21,.014,r*2,.706,.164,'#686f73',0,'metal');
   a.box(0,3.55,.086,r*2,.52,.272,'#a79e8e');
   for(let j=0;j<=bays;j++){
    const k=(j*2/bays-1)*r;
    if(i!==1&&(j===0&&i===2||j===bays&&i===0))continue;
    a.box(k,7.072,.119,.398,7.164,.472,enamel,0,'tile');
    a.box(k,7.079,.364,.194,7.163,.039,'#ac5449',0,'metal');
    if(i!==1){
     const ground=a.g(k,.311)-.179;
     a.box(k,(ground+3.396)*.5,.102,.334,3.396-ground,.389,stone);
    }
   }
   if(i!==1){
    a.box(0,3.238,.517,2*r-.19,.114,1.061,shadow,0,'metal');
    a.box(0,3.356,1.012,2*r-.13,.208,.147,enamel,0,'metal')
   }
  }
  a.box(0,height+.103,0,2*r+.157,.347,.278,'#5c6262',0,'metal');
  a.box(0,height+.299,.028,2*r+.238,.094,.443,'#adb1ad',0,'metal');
 }
 f.box(0,7.138,.184,2.083,1.296,.186,'#2b3031',0,'metal');
 f.box(0,3.261,1.168,width+.199,.22,2.487,'#bcae96');
 f.box(0,3.729,2.307,width+.233,.763,.221,'#555450',0,'metal');
 f.box(0,3.379,2.446,width+.28,.118,.093,'#a59476',0,'metal');
 f.box(0,4.144,2.298,width+.344,.118,.314,'#c8b9a0');
 // Gold lettering and a round cup medallion on the dark fascia. All
 // strokes stand clear of the metal, including where the trim returns.
 f.sign(-2.036,3.772,2.492,3.236,.643,info.n,gold);
 f.sign(1.946,3.772,2.492,2.971,.6,'COFFEE',gold);
 const medallion=(i,r)=>[r*cos(TAU*i/24),3.768+r*sin(TAU*i/24),2.487];
 for(let j=0;j<24;j++)
  f.face([medallion(j,.311),medallion(j+1,.311),medallion(j+1,.263),medallion(j,.263)],gold,'metal');
 f.face([[-.092,3.674,2.488],[.062,3.674,2.488],[.119,3.803,2.488],[-.147,3.803,2.488]],gold,'metal');
 f.rod([-.14,3.64,2.488],[.123,3.64,2.488],.017,gold,6);
 for(const a of [-.06,.03])f.rod([a,3.843,2.488],[a+.035,3.929,2.488],.016,gold,6);
 f.rod([.11,3.788,2.488],[.17,3.757,2.488],.017,gold,6);
 f.rod([.17,3.757,2.488],[.086,3.702,2.488],.017,gold,6);
 for(const s of [-1,1]){
  for(const x of [s*1.482,s*4.531]){
   f.box(x,1.573,2.031,.343,3.154,.393,stone);
   f.box(x,.226,2.04,.433,.458,.464,'#857966');
   f.block(x,2.04,.433,.464);
   f.box(x,2.779,2.247,.161,.217,.085,'#f1d9ab',0,'lit');
  }
  f.box(s*4.842,3.757,2.463,1.709,.037,.047,gold,0,'metal');
  f.box(s*3.166,3.139,1.388,.964,.051,.267,'#ffedc2',0,'lit');
  f.light(s*2.312,2.927,1.087,1.064);
 }
 // Two familiar silhouettes from the entrance: an upright chilled case
 // and the folding board beside it. No third-party branding or price list.
 const shop=f.frame(-3.642,1.009);
 shop.box(0,1.067,0,1.354,2.134,.699,'#d9d2be',0,'metal');
 shop.box(0,1.013,.358,1.222,1.78,.085,'#454843',0,'metal');
 shop.box(0,1.978,.37,1.241,.166,.068,'#80aeaa',0,'lit');
 shop.block(0,0,1.398,.859);
 const old=forcedLOD;forcedLOD=2;
 try{
  const labels=['#e3b461','#abba82','#bd5a49','#769aa8','#f1deba'];
  for(let i=0;i<5;i++){
   const y=.202+i*.329;
   shop.box(0,y,.44,1.196,.031,.133,'#cccabe',0,'metal');
   for(let j=-4;j<=4;j++){
    const x=j*.121;
    shop.cyl(x,y+.141,.467,.042,.055,.221,labels[(i+floor((j+4)/3))%5],7,'flat');
    shop.cyl(x,y+.262,.467,.031,.031,.042,'#c6d6d9',6,'metal')
   }
  }
  const board=f.frame(3.338,1.525,.147);
  board.box(0,.755,0,.781,1.343,.126,'#284c65');
  board.box(0,.798,.071,.673,.969,.027,'#315253',0,'flat');
  board.box(0,.11,0,.94,.224,.445,'#565853',0,'metal');
  board.sign(0,1.103,.114,.491,.187,'1949',gold);
  board.sign(0,.931,.114,.573,.102,'COFFEE','#ffedcb');
  board.box(0,.823,.102,.472,.018,.014,gold,0,'metal');
  for(const [i,name] of ['美式','拿铁','手冲'].entries())
   board.sign(0,.704-i*.138,.114,.284,.101,name,'#f3ebd7');
  board.block(0,0,.963,.493);
 }finally{forcedLOD=old}
 // The apron runs to the kerb and continues south towards the old stop.
 B.ground([[144.51,-145.45],[146.06,-149.98],[151.10,-151.76],[150.86,-140.36]],'paving');
 B.ground([[129.7,-145.186],[144.0,-150.08],[151.1,-143.1],[150.46,-134.77],[130.58,-134.14]],'paving');
 B.ground([[143.12,-169.752],[151.15,-169.599],[151.13,-149.08],[144.28,-148.9]],'paving');
 mingdeStairs(f);
 // The corner is shaded on either side of the steps, with a small
 // cluster of cycles by the northern tree in the 07:05 turn.
 for(const [x,z,h] of [[134.2,-140.1,12.11],[149.4,-158.4,11.49]]){
  const a=B.frame(x,z,.018,B.g(x,z));
  a.tree(0,0,h,'decid');
  a.ground(rectAt(0,0,1.584,1.598),'treewell');
  for(const s of [-1,1]){
   const u=s*.788;
   a.beam([u,a.g(u,-.773),-.773],[u,a.g(u,.773),.773],.081,.089,'#aea898','stone');
   a.beam([-.833,a.g(-.833,u),u],[.833,a.g(.833,u),u],.078,.089,'#b8b3a4','stone');
  }
 }
 for(const [j,col] of ['#595858','#8a6851','#3d5769'].entries()){
  const z=-160.323-j*.902,x=149.099+.11*sin(j*7),a=B.frame(x,z,1.632+.073*j,B.g(x,z));
  a.block(0,0,.643,1.698);
  (B.gradCycles||=[]).push({frame:a,color:col});
 }
 return height+.373
}

// The shallow hipped roof ends in two small return faces. Glazing and
// screens occupy the street side beneath one continuous projecting eave.
function mingdeDining(B,info,{f,width,depth}){
 const w=width/2,wall=3.938,peak=6.895,clear=peak+.142;
 const ink='#49352b',copper='#bb8b53',rim='#67533a';
 const left=-w-.493,right=w+.493,back=-depth-.446;
 const l=[left,wall,1.018],r=[right,wall,1.018],u=[left,wall,back],v=[right,wall,back];
 const a=[left+4.332,peak,-depth*.5],b=[right-4.332,peak,-depth*.5];
 f.face([l,r,b,a],'#979b9e','shingle');
 f.face([u,a,b,v],'#868b8d','shingle');
 f.face([l,a,u],'#808a90','shingle');
 f.face([r,v,b],'#7b868b','shingle');
 f.box(0,wall-.063,(back+1.018)*.5,right-left,.128,1.018-back,'#65564b',0,'wood');
 for(const [p,q] of [[l,a],[u,a],[r,b],[v,b],[a,b]])f.beam(p,q,.184,.158,'#616765','metal');
 // Thin folded ribs break up the front roof plane. Stop at the hips.
 const old=forcedLOD;
 try{
  forcedLOD=1;
  for(let j=-18;j<=18;j++){
   const x=j*.861,t=min(1,(right-abs(x))/4.332);
   f.beam([x,wall+.009,1.018],[x,mix(wall,peak,t)+.009,mix(1.018,-depth/2,t)],
    .044,.046,'#8e9091','metal');
  }
 }finally{forcedLOD=old}
 const end=f.frame(0,-depth,PI);
 end.facade([-w,0,0],[w,0,0],wall,10,1,'#a88f73',1);
 for(const s of [-1,1]){
  const g=f.frame(s*w,-depth/2,s*PI/2);
  mingdeFace(g,-depth/2,depth/2,-1.62,wall,0,'#9e745b','brick');
  g.box(0,wall-.037,0,depth+1.459,.189,.531,rim,0,'metal');
  for(let k=-2;k<=2;k++){
   const x=2.563*k;
   mingdeFace(g,x-.791,x+.791,1.661,2.976,.022,'#505b5b','smokedGlass');
   g.box(x,1.649,.054,1.798,.103,.157,'#c6b594')
  }
 }
 mingdeFace(f,-w,w,-1.56,wall,0,'#85624c','brick');
 mingdeFace(end,-w,w,-1.747,0,0,'#857561','stone');
 f.box(0,1.492,-depth/2,width-.316,4.346,depth-.327,'#827869');
 f.box(0,3.869,.444,width+.811,.186,1.218,'#714938',0,'wood');
 f.box(0,3.944,1.016,width+1.033,.147,.216,'#7a8282',0,'metal');
 f.box(0,3.469,.778,width+.193,.798,.248,ink,0,'wood');
 f.box(0,3.046,.794,width+.208,.117,.46,rim,0,'metal');
 mingdeDoors(f,4.672,true);
 mingdeDisplay(f,-w+.197,-2.603,6,true);
 mingdeDisplay(f,2.603,w-.197,6,true);
 const divisions=[-w,-8.914,-2.56,2.56,10.169,w];
 const colours=['#8f2c29','#6f2927','#8b2928','#2a4752','#872c2b'];
 for(let i=0;i<divisions.length-1;i++){
  const l=divisions[i],r=divisions[i+1],x=(l+r)/2;
  f.box(x,3.463,.919,r-l-.07,.738,.144,colours[i],0,'wood');
  for(const y of [3.128,3.805])mingdeFace(f,l+.085,r-.085,y,y+.021,1.009,copper);
  if(i===2){
   f.sign(0,3.478,1.026,3.531,.555,info.n,'#fff0d4',null,0,'kai');
   f.light(0,2.816,.747,1.624);
  }else{
   // Carved bowl, rim and steam on each panel, with no invented names.
   const plate=f.frame(x,1.018);
   for(const side of [-1,1])mingdeFace(plate,min(side*.671,side*2.46),max(side*.671,side*2.46),
    3.434,3.468,0,'#cb995d');
   plate.face([[-.193,3.249,0],[.193,3.249,0],[.421,3.428,0],[-.421,3.428,0]],'#f6e2b8','flat');
   mingdeFace(plate,-.476,.476,3.451,3.48,0,'#eccf98');
   for(let t=-1;t<=1;t++){
    const y=t*.173;
    plate.beam([y,3.505,0],[y-.078,3.587,0],.033,.032,copper);
    plate.beam([y-.078,3.587,0],[y,3.696,0],.033,.032,copper);
   }
  }
 }
 // Warm pendants in the shaded porch; low bollards stay out of the aisle.
 for(const x of [-15.77,-11.63,-7.06,-2.64,2.64,7.06,11.63,15.77]){
  const foot=f.g(x,.54)-.189;
  f.box(x,1.52,.537,.23,3.154,.226,'#623c2b',0,'wood');
  f.box(x,(.382+foot)/2,.539,.314,.382-foot,.334,'#7e6e5b');
  f.block(x,.537,.309,.321);
  const u=x-.421*Math.sign(x);
  f.rod([u,2.63,.708],[u,3.083,.708],.035,'#3c342e');
  f.oval(u,2.555,.71,.159,.205,.151,'#ae3d28','flat');
  for(const y of [2.367,2.733])f.cyl(u,y,.71,.115,.116,.047,copper,8,'metal');
  f.cyl(u,2.335,.71,.063,.067,.026,'#edbd82',8,'lit');
 }
 // Two groups of five spaces. The 2.85 m central gap meets the doors.
 // Paint follows each terrain triangle. The mobility pass fits the two
 // existing car bodies to the individual tyre contact points.
 f.ground([[-1.427,.395],[1.427,.395],[1.427,8.21],[-1.427,8.21]],'paving');
 f.ground(rectAt(0,.995,width+.293,2.275),'paving');
 // Join the marked bays to the through pavement; no strip of lawn
 // across the tyres. The final metre of kerb belongs to the road pass.
 f.ground(rectAt(0,5.062,width+1.286,6.55),'paving');
 f.clear(0,4.427,width+.318,8.83);
 const begin=2.104,endBay=6.989,slot=2.784;
 const stripe=(l,r,b,t)=>{
  const pt=(x,z)=>[x,f.g(x,z)+.023,z];
  f.drape([pt(l,b),pt(l,t),pt(r,t),pt(r,b)],'#eae5dc','white');
 };
 for(const side of [-1,1]){
  const p=side*(1.427+slot*2.5);
  f.ground(rectAt(p,(begin+endBay)*.5,5*slot,endBay-begin),'asphalt');
  stripe(p-slot*2.5,p+slot*2.5,begin-.046,begin+.046);
  for(let j=0;j<=5;j++){
   const x=p+(j-2.5)*slot;
   stripe(x-.046,x+.046,begin+.046,endBay);
   if(j===5)break;
   const cx=x+slot/2;
   for(const s of [-1,1])stripe(cx+s*(slot*.5-.311)-.261,cx+s*(slot*.5-.311)+.261,endBay-.083,endBay);
   if(j!==(side<0?1:3))continue;
   const z=(begin+endBay)*.5;
   const car=f.frame(cx,z,side<0?PI+.012:-.022,f.g(cx,z));
   car.block(0,0,1.851,4.424);
   (B.courtCars||=[]).push({frame:car,color:side<0?'#5c6064':'#d9dcda',suv:side>0,stretch:.983});
  }
 }
 // The forecourt slopes across the threshold. Continue the lowest step
 // until it touches the bank rather than exposing the full wall under glass.
 for(let j=0;j<3;j++){
  const y=-.153*j,z=.852+j*.298;
  f.box(0,y-.405,z,4.873,.81,.3,'#b39b82');
  f.step(0,z,4.873,.304,y)
 }
 return clear
}
function buildMingdeShops(B,info,footprint,site){
 const {f,width,dining}=site;
 B.barrier(info.p);
 const height=dining?mingdeDining(B,info,site):mingdeCorner(B,info,site);
 footprint.roof=f.y+height;
 const roof=f.coords(rectAt(0,dining?.917:1.137,width+.276,dining?.363:2.437));
 footprint.canopy={...bounds(roof),p:roof,h:f.y+(dining?4.006:4.211)};
 info.roofSections=dining?
  [[info.p,f.y+3.938,footprint.roof],...[.35,.71].map(t=>[
    f.coords(rectAt(0,-site.depth/2,width-t*8.664,site.depth*(1-t))),
    f.y+mix(3.938,height-.142,t),footprint.roof])]:[[info.p,footprint.roof]];
 info.face=f.a;
 info.door=f.pt(0,dining?2.29:3.736);
}
function* secondaryBlocks(B){
 const r=randomSeed(1748),pick1=a=>pick(a,r);
 const limestone=['#d9c8ad','#dbc5a8','#d8cebb','#cbbca9','#e3daca','#ded4c5'];
 const brick=['#b8745b','#ad614f','#b5775d','#a56854','#985c4c'];
 const concrete=['#b5b3a7','#acb0ae','#bbbdb8','#c6c5be'];
 const ip=new Set([277568583,544330659,1381605755,1381605740,300180522,1381605738,1381605744,1381605761,1381605724]);
 // Same opening proportions as the four facade materials. Keep the first
 // physical sill just below the painted frame, even on a sloping street.
 const sillW=[.692,.744,.998,.626],sillY=[.215,.207,.148,.194];
 // Unlabelled residential and utility blocks have no playable entrance.
 // Give one street-facing bay a closed steel hatch with a louvred grille.
 // The fixed panels and drip cap stay within the wall's .26 m clearance.
 function serviceBay(edge,pitch,id,other){
  const {front:f,len,nBays:bays,stair,style}=edge;
  const stride=len/bays,w=stride*sillW[style];
  const end=stair?floor((bays-1)*.5):Math.ceil(bays*.5);
  if(bays<3)return false;
  const top=pitch*(1.032-sillY[style]);
  let x,a,b,low,j,ok=false;
  for(let i=other?1:0;i<(other?2*end:1);i++){
   const k=end-1-floor(i*.5);
   j=(id+i)%2?k:bays-1-k;
   x=stride*(j+.5-bays*.5);
   a=f.g(x-w*.5,.24);b=f.g(x+w*.5,.24);low=min(a,b)-.073;
   if(top-max(a,b)<2.42||top-low>3.8||abs(a-b)>.192||
     !f.free(x,.75,.34)||!f.free(x,1.5,.38))continue;
   ok=true;break
  }
  if(!ok)return false;
  const old=forcedLOD;forcedLOD=2;
  const steel=style===3?'#53615c':'#4c5e64',trim=style===3?'#cdbb9f':'#bdbfb6';
  f.box(x,(low+top)*.5,.091,w,top-low+.109,.21,steel,0,'metal');
  const sill=max(a,b),nickel='#b7bcb3';
  for(const s of [-1,1]){
   f.box(x+s*(w*.5+.043),(low+top)*.5,.111,.158,top-low+.124,.246,trim);
   for(const h of [sill+.381,top-.979])
    f.box(x+s*(w*.5-.056),h,.216,.066,.155,.062,'#87928c',0,'metal')
  }
  f.box(x,top+.115,.118,w+.453,.195,.259,trim);
  f.box(x,top-.384,.118,w-.205,.647,.19,'#303b3c',0,'metal');
  for(let i=-2;i<=2;i++)f.box(x,top-.377+.116*i,.153,w-.247,.054,.184,'#899592',0,'metal');
  f.box(x,top-.708,.121,w+.024,.064,.218,'#76817e',0,'metal');
  f.box(x,(top+low)*.5-.364,.221,.032,top-low-.709,.039,'#303b3c',0,'flat');
  f.box(x,sill+.108,.123,w,.189,.214,'#858c85',0,'metal');
  // The return of the lever meets a lock plate on the active leaf.
  f.box(x+.092,sill+1.013,.201,.094,.287,.032,nickel,0,'metal');
  f.box(x+.092,sill+1.069,.227,.047,.052,.042,'#818c89',0,'metal');
  f.box(x+.157,sill+1.069,.243,.173,.033,.029,'#d9d7c8',0,'metal');
  f.box(x+.092,sill+.951,.222,.036,.048,.019,'#303c3e',0,'metal');
  forcedLOD=old;
  edge.service=j;
  return true
 }
 function lowerStoreys(edge,pitch,floors,style,named,entrance,type){
  const {front:f,len,nBays:bays,stair,service}=edge;
  const stride=len/bays,old=forcedLOD,brown=style===3;
  const stone=brown?'#d3c4aa':'#c4c5bd',pipe=brown?'#7a6358':'#788381';
  forcedLOD=2;
  const sill=pitch*sillY[style]-.052;
  const flank=stair?floor((bays-1)*.5):bays;
  for(let j=0;j<bays;j++){
   const x=stride*(j+.5-bays/2),g=f.g(x,.3);
   const byDoor=entrance>0&&abs(x)<entrance+stride*sillW[style]*.5;
   if(j>=flank&&j<bays-flank){
    const landing=pitch*.574-.052;
    if(landing>g+.168)f.box(x,landing,.146,stride-.07,.115,.226,stone);
   }else if(!byDoor&&j!==service&&style!==2&&type!=='shop'&&sill>g+.168)
    f.box(x,sill,.102,stride*sillW[style],.115,.297,stone);
   if(named&&floors>2&&style!==2&&sill+pitch>g+.168&&(!byDoor||sill+pitch>f.g(0,0)+4.22))
    f.box(x,sill+pitch,.098,stride*sillW[style],.106,.281,stone);
   if(!byDoor&&g< -1.21&&j%2===0){
    // The vents and bed joints break up the tall exposed downhill plinth.
    const y=Math.max(g+.533,-1.226);
    f.box(x,y,.139,1.062,.44,.127,'#505a5a');
    for(const a of [-.127,0,.127])f.box(x,y+a,.218,1.035,.042,.053,'#9a9c93');
    f.box(x,y-.274,.121,1.22,.102,.276,stone);
   }
  }
  // Course over groups of ground floor windows. Keep a clear span for
  // the porch, the half-landings and the taller workshop lights.
  if(style!==2&&type!=='shop'&&type!=='workshop'){
   const group=type==='house'?1:type==='flats'?2:3;
   const y=pitch*(1.032-sillY[style])+.109;
   for(let j=0;j<bays;){
    if(j===flank)j=bays-flank;
    const n=min(group,(j<flank?flank:bays)-j),x=stride*(j+.5*n-bays*.5),w=stride*(n-1+sillW[style]);
    if((j!==service||n!==1)&&(!entrance||abs(x)>entrance+w*.5+.25))
     f.box(x,y,.088,w,.174,.229,brown?'#ac7258':'#cfcec3',0,brown?'soldier':'stone')
    j+=n;
   }
  }
  if(type==='workshop')f.box(0,2*sill+.052,.162,len,.123,.321,stone);
  else if(style===2)for(let i=type==='shop'?1:0;i<Math.min(floors,2);i++)f.box(0,sill+i*pitch,.162,len,.123,.321,stone);
  // Fall pipes are offset from the corner pilasters and run all the way
  // down to the local grade. Use one per short face and two on long walls.
  if(named&&len>13)for(const s of len>42||type==='house'?[-1,1]:[1]){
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
  const mingde=mingdeShopSite(B,info);
  let {id,n,k,l,c}=info,p=info.roofOutline||info.p;
  const bb=bounds(p);
  // Keep the skyline estimate for bespoke buildings. Standard blocks
  // replace it with the generated roof elevation below.
  const height=n==='主楼'?24.6:l*(k==='dormitory'?3.11:3.86)+1.2;
  const footprint={...bb,p,id,n,roof:terrain(bb.x,bb.z)+height};
  // Stepped bespoke roofs share outlines with the reflection atlas.
  // Index the higher portions separately to preserve low flight over
  // lecture halls without weakening clearance around a pitched ridge.
  if(info.roofSections){
   footprint.roof=min(...info.roofSections.map(([,top,clear=top])=>clear));
   for(const [part,top,clear=top] of info.roofSections)
    if(clear>footprint.roof)objects.add({...bounds(part),p:part,roof:clear},part);
  }
  objects.add(footprint,p,6);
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
  const type=blockType(info),workshop=type==='workshop',pitch=h/l;
  if(mingde){
   // The procedural blocks drew two samples per roof unit. Retain the
   // original sequence so the rest of the street keeps its roof equipment.
   for(let i=0;i<plantCount;i++){r();r()}
   buildMingdeShops(B,info,footprint,mingde);
   doors++;
   continue
  }
  const residential=dorm||type==='tower';
  const bayWidth=workshop?5.13:type==='lab'?4.46:type==='house'?3.07:residential?3.28:
   type==='shop'?3.13:type==='hall'?4.24:3.72;
  let roof=base+h+.18;
  footprint.roof=roof+.19;
  let shape=p.map(t=>new T.Vector2(...t));
  let tris=T.ShapeUtils.triangulateShape(shape,[]);
  for(let tri of tris){
   let a=tri.map(i=>[p[i][0],roof,p[i][1]]);
   if((a[1][0]-a[0][0])*(a[2][2]-a[0][2])-(a[2][0]-a[0][0])*(a[1][2]-a[0][2])>0)a.reverse();
   B.face(a,roofColor,'roof');
  }
  let area=0,longest=0;
  for(let i=0;i<p.length;i++){
   const a=p[i],b=p[(i+1)%p.length];
   area+=a[0]*b[1]-a[1]*b[0];longest=max(longest,hypot(b[0]-a[0],b[1]-a[1]))
  }
  if(type!=='shop')blockFooting(B,p,area,low,base,min(.562,pitch*.118),red);
  let longFace,retaining;
  const edges=[],details=[];
  for(let i=0;i<p.length;i++){
   let a=p[i],b=p[(i+1)%p.length];if(area>0)[a,b]=[b,a];
   let dx=b[0]-a[0],dz=b[1]-a[1],len=hypot(dx,dz);if(len<.045)continue;
   let yaw=-atan2(dz,dx),cx=(a[0]+b[0])*.5,cz=(a[1]+b[1])*.5;
   const front=B.frame(cx,cz,yaw,base);
   const broad=len>=longest*.68,shopfront=type==='shop'&&len>10;
   const ribbon=shopfront&&l>2||type==='college'&&!red&&l>=5&&len>20&&(min(bb.w,bb.d)<h||len>72);
   const style=ribbon?2:variant;
   const nBays=max(1,round(len/(ribbon?4.28:broad?bayWidth:bayWidth+.47)));
   const balcony=residential&&broad&&len>13&&nBays>=4&&l>=2;
   const stair=!balcony&&nBays>=3&&l>=2&&(!c||type==='annex'&&(len<29||l<3)||type==='flats');
   if(len===longest)longFace={len,front};
   // Put the projecting glass first in the shared facade batch so the
   // depth test can reject the covered portion of the wall behind it.
   if(balcony)residentialFront(front,len,nBays,pitch,l,type,terrace,red);
   if(shopfront){
    front.face([[-len*.5,0,0],[len*.5,0,0],[len*.5,pitch,0],[-len*.5,pitch,0]],color);
    if(l>1)front.facade([-len*.5,pitch,0],[len*.5,pitch,0],h-pitch,nBays,l-1,color,style)
   }else if(workshop&&len>10&&l>2){
    front.facade([-len*.5,0,0],[len*.5,0,0],pitch*2,nBays,1,color,2);
    front.facade([-len*.5,pitch*2,0],[len*.5,pitch*2,0],h-pitch*2,nBays,l-2,color,0);
   }else if(stair)stairFront(front,len,nBays,h,l,color,style,red);
   else if(len>2.85)B.facade([a[0],base,a[1]],[b[0],base,b[1]],h,nBays,l,color,style);
   else front.face([[-len*.5,0,0],[len*.5,0,0],[len*.5,h,0],[-len*.5,h,0]],color,red?'brick':'stone');
   if(type==='shop')front.face([[-len/2,low-base,0],[len/2,low-base,0],[len/2,0,0],[-len/2,0,0]],'#8d8579');
   front.box(0,h+.177,0,len+.22,.37,.36,red?'#ddd5c5':'#d3d2ca',0,'stone');
   if(len<3.6)continue;
   if((!c||len<=10)&&l>1){
    front.box(0,pitch-.048,.05,len+.19,.218,.21,red?'#dac9ac':'#c9c6ba');
    if(!stair&&!balcony&&nBays===2)
     front.box(0,h*.5,.078,.273,h,.234,red?'#965144':'#dfdbcd')
   }
   if(id===231922799&&stair&&front.g(0,.2)<-pitch)
    retaining=libraryPlinth(front,len,nBays,retaining);
   if(!c)continue;
   front.box(0,h-.15,.097,len+.23,.172,.395,red?'#673e36':'#b7a991');
   if(type==='shop'&&!shopfront)front.box(0,.3,.07,len+.04,.62,.16,'#867c71');
   if(len>10){
    const stride=len/nBays;
    let sx=sin(yaw),sz=cos(yaw),flag=0;
    for(let v=2;v<28;v+=2){
     if(isRoad(cx+sx*v,cz+sz*v,.3)){flag=30-v;break}
    }
    let valid=!inPoly(cx+sx*3,cz+sz*3,p)&&!overlaps(objects,cx+sx*4,cz+sz*4,1);
    const edge={front,cx,cz,yaw,len,nBays,style,ribbon,stair,balcony,sc:flag+min(24,len*.5)+sz*3};
    if(valid)edges.push(edge);
    details.push(edge);
    if(!workshop&&!ribbon&&type!=='lab'&&nBays>=3){
     const lower=shopfront?pitch:0;
     for(let j=0;j<=nBays;j+=dorm?2:3){
      if(stair&&min(j,nBays-j)===floor((nBays-1)*.5))continue;
      front.box((j-nBays/2)*stride,(h+lower)*.49,.062,.22,(h-lower)*.98,.178,red?'#944d40':'#e6ddcc',0,red?'brick':'stone')
     }
    }
    for(let j=workshop?3:1;!ribbon&&j<l;j++){
     let y=h*j/l;
     if(dorm||variant===2||j===1||j===l-1)front.box(0,y,.049,len+.075,variant===2?.3:.143,.243,dorm?'#e5dbc5':'#cdbead');
    }
   }
  }
  B.barrier(p);
  // North-facing glass admits diffuse daylight into the tall workshop.
  if(workshop)for(const edge of details){
   if(edge.front.c<-.7&&(longFace.front.c>=-.7||edge.len>longFace.len))longFace=edge
  }
  // A narrow or concave roof can reject all the sampled plant positions.
  // Keep the same random draws and give it the small low-profile alternative.
  const sites=[];
  for(let j=0;j<plantCount;j++){
   const x=bb.x+bb.w*(r()-.5)*.73,z=bb.z+bb.d*(r()-.5)*.73;
   if(rectAt(x,z,3.83,2.48).every(q=>inPoly(...q,p)))sites.push([x,z])
  }
  const crown=longFace&&blockRoof(longFace,p,type,roof-base,roofColor,red,!sites.length);
  if(crown)footprint.roof=roof+crown;
  if(!c)continue;
  const edge=edges.sort((a,b)=>b.sc-a.sc)[0];
  const entranceWidth=edge&&n?clamp(edge.len*.38,3.32,lab?9.4:dorm?5.2:7):0;
  if(!n&&(type==='flats'||type==='annex'))for(const other of [false,true]){
   // The shadow-side stair glazing already comes down to pavement level.
   if(edges.some(s=>(!s.balcony||s.front.c>.24||abs(s.front.c)<=.24&&s.front.s>0)&&
      serviceBay(s,pitch,id,other)))break
  }
  for(const s of details){
   const door=s===edge?entranceWidth:0;
   lowerStoreys(s,pitch,l,workshop?2:s.style,!!n,door*.5,type);
   if(type==='house'||door&&(workshop||type==='lab'))facadeGarden(s,door,id);
   if(!residential)blockFront(s,type,pitch,l,red,door)
  }
  if(entranceWidth&&!residential&&type!=='shop')footprint.roof=max(footprint.roof,base+h+1.01);
  if(entranceWidth){
   let {front:f,cx,cz,len,yaw}=edge;
   const width=entranceWidth,trim=type==='shop'?(l>2?'#744b36':'#31586b'):dorm?'#345061':red?'#734637':'#485d65';
   let g=terrain(cx,cz)-base;
   const count=width>7?8:width>5.3?6:4,pitch=(width-.42)/count;
   const low=Math.min(f.g(width*.5,.38),f.g(-width*.5,.38),g)-.28;
   f.box(0,(g+3.29+low)/2,.183,width,g+3.29-low,.52,'#4e5652',0,'metal');
   if(type==='house'||workshop||type==='lab'){
    const sill=min(g+.085,max(g,f.g(width*.46,.62),f.g(-width*.46,.62))+.036);
    f.box(0,(sill+low)*.5,.562,width+.064,sill-low,.296,'#958f85',0,'granite')
   }
   for(let j=0;j<count;j++){
    const x=(j+.5-count/2)*pitch;
    if(type==='shop'){
     shopWindow(f,x,g+.0935,g+2.4085,pitch-.073,l>2,true);
     shopWindow(f,x,g+2.5405,g+3.1935,pitch-.073,l>2,true);
     if(j)f.box(x-pitch*.5,g+1.648,.511,.074,3.112,.135,'#515952',0,'metal')
    }else{
     f.box(x,g+1.251,.486,pitch-.073,2.315,.068,'#3d6172',0,'glass');
     f.box(x,g+2.867,.486,pitch-.073,.653,.068,'#5a7580',0,'glass')
    }
    f.box(x,g+1.097,.553,pitch-.069,.08,.019,'#c0bdb4');
    f.box(x,g+.134,.545,pitch-.069,.152,.067,'#939d9c');
   }
   f.box(0,g+2.468,.54,width+.233,.116,.121,'#c9d0ca');
   f.box(0,g+3.393,1.073,width+.656,.273,2.437,'#c4c0b5');
   f.box(0,g+3.754,2.205,width+.8,.671,.21,trim);
   f.box(0,g+4.106,2.21,width+.918,.062,.303,'#d7d5c9');
   // The porch is clear at walking height. Its projecting roof needs a
   // separate clearance check when taking off just outside the doorway.
   const canopy=f.coords(rectAt(0,1.18,width+.92,2.38));
   footprint.canopy={...bounds(canopy),p:canopy,h:base+g+4.14};
   if(workshop||type==='lab'){
    for(const s of [-1,1]){
     const x=s*width*.419;
     f.rod([x,g+5.31,.19],[x,g+3.515,2.08],.049,'#5a696c',8,'metal');
     f.box(x,g+5.31,.197,.246,.29,.136,trim,0,'metal')
    }
   }
   for(const s of [-1,1]){
    const x=s*width*.493;
    f.box(x,(g+3.25+low)*.5,.394,.293,g+3.25-low,.384,'#d7d3c9');
    f.box(x,f.g(x,.415)+.236,.37,.393,.571,.484,'#928b80');
    f.box(s*width*.272,g+3.238,1.592,.876,.044,.174,'#ffe2b6',0,'lit');
    f.rod([s*.135,g+.771,.641],[s*.135,g+1.554,.641],.022,'#dddaca');
    for(const y of [.808,1.518])f.box(s*.135,g+y,.579,.055,.051,.129,'#c7c4b7',0,'metal');
   }
   f.block(0,.238,width+.18,.522);
   let label=type==='shop'?n:n.replace(/^大连理工大学/,'').replace(/^大工/,'');
   f.sign(0,g+3.754,2.333,min(width+.32,max(1.46,label.length*.48)),.495,label,'#fff6dc',null,0,'kai');
   let road;
   for(let i=3;i<22;i++){
    let [x,z]=f.pt(0,i);if(isRoad(x,z,.38)){road=i;break}
    if(overlaps(objects,x,z,.4))break;
   }
   // The diagonal path north of the east residences bends around No. 5/6.
   if(id===1384290170)B.path([f.pt(0,.3),[402.91,-369.05],[404.99,-373.5],[404.46,-388.52]],3.71,'paving');
   else if(type==='shop'&&road){
    // A round cap on these 7.21 m walks painted halfway across Mingde
    // and Chuyang roads. Meet the existing 1.575 m pavement at a square end.
    const edge=(width+.21)*.5,end=road-1.2;
    f.ground([[-edge,.3],[edge,.3],[edge,end],[-edge,end]])
   }
   else f.path([[0,.3],[0,road||4.2]],width+.21,'paving');
   // At a few service entrances the carriageway touches the facade.
   // Lay a flush stone sill beneath the doors, with a narrow covered
   // drain at its outer edge. Leave the actual driving surface level.
   if(road===3&&type!=='shop'){
    const span=width*.5+.308;
    f.ground([[-span,.067],[-span,.979],[.233-span,1.212],[span-.233,1.212],
     [span,.979],[span,.067]],'paving');
    const save=forcedLOD;forcedLOD=2;
    const piece=(l,r,b,t,c,y)=>{
     const v=(x,z)=>[x,f.g(x,z)+y,z];
     f.drape([v(l,b),v(l,t),v(r,t),v(r,b)],c,'metal')
    };
    piece(-1.248,1.248,.927,1.051,'#464c4b',.009);
    piece(-1.251,1.251,1.051,1.069,'#9e9c8e',.01);
    for(let j=-12;j<=12;j++){
     const x=j*.099;piece(x-.017,x+.017,.929,1.05,'#929183',.013)
    }
    forcedLOD=save
   }
   doors++;
   if(dorm&&label.length<=11&&len>13)f.doorPlate(width*.493-.1465,g+1.96,.586,1.1,.636,label.replace('西山','').replace('北山',''),'#ffffff','#215080');
   f.light(0,g+3,1.62,.87);
   info.door=f.pt(0,4);info.face=yaw;
  }
  if(!crown&&sites.length){
   forcedLOD=1;
   for(const [x,z] of sites){
    footprint.roof=max(footprint.roof,roof+1.19);
    B.box(x,roof+.463,z,3.58,.98,2.13,'#bdbbb3');
    B.box(x,roof+.061,z,3.806,.187,2.374,'#787d79',0,'metal');
    B.extractor(x,roof+1.005,z,3.76,.15,2.4,'#d9d7c9','ventPair');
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
   // The surveyed walk from the football ground to the campus shops
   // replaces the generic verge without moving trees on other roads.
   33126282:[23,91,-27,29,37,-55,-67,69,73,77,-87],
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
   !(B.cyclePads&&overlaps(B.cyclePads,x,z,1.24))&&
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
  if(road.id===-7113)westDriveApron(road);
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
  // Hang the banner on the other arm if a verge tree occupies this one.
  const clear=side=>{
   const u=x+side*.45*cos(yaw),v=z-side*.45*sin(yaw);
   return !planting.at(u,v).some(t=>hypot(t.x-u,t.z-v)<.72);
  };
  const a=B.frame(x,z,!clear(1)&&clear(-1)?yaw+PI:yaw,terrain(x,z));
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
 // Keep the individual pits and collision trunks. The dense row in
 // the walking footage reaches across the road, unlike young campus
 // trees. Set its mature height after random planting so the changed
 // crown radius cannot shift the next row, cars or signs elsewhere.
 const avenue=world.roads.find(rd=>rd.id===33126282);
 if(avenue&&typeof northLine==='function'){
  const path=northLine(B,avenue.p.slice(2));
  for(const tree of treeList){
   if(tree.type!=='decid'||tree.x<133||tree.x>172||tree.z< -625||tree.z>6)continue;
   const x=path.pt(path.tForZ(tree.z))[0],offset=tree.x-x;
   if(abs(offset)>9.19||abs(offset)<4.1)continue;
   tree.streetSide=Math.sign(offset);
   const mature=13.84+1.09*sin(tree.z*.256+tree.x)+.6*sin(tree.x+tree.z);
   tree.h=max(tree.h,mature);
  }
 }
 distantDistricts(r)
}
// Keep the old population and random samples beyond the surveyed blocks.
// A private footprint index includes roads and measured roofs, but never
// contributes obstacles, map pins or tree placements to the campus.
const districtLots=[];
// The western carriageway ends 65 m beyond the survey. Taper its
// shoulder into the through road. Keep this outside the navigation map.
const xueziMerge={p:[[-762.6,905],[-756.23,914.56],[-749.53,921.62],[-736.6,932.2]],w:14};
function distantDistricts(r){
 districtLots.length=0;
 const sites=new Spatial(64);
 for(const {p} of world.buildings){
  const b=bounds(p);
  if(b.l< -1320||b.r>830||b.t< -1160||b.b>701)sites.add({p},p,36,b)
 }
 for(const {rd,a,b} of roadHash.items){
  if(min(a[0],b[0])< -1320||max(a[0],b[0])>830||min(a[1],b[1])< -1160||max(a[1],b[1])>701)
   sites.add({a,b,r:rd.w*.5+2.36},[a,b],42)
 }
 function occupied(x,z,radius){
  for(const v of sites.at(x,z)){
   if(v.p?inPoly(x,z,v.p,radius+4):
      v.a?segD2(x,z,v.a,v.b)<(radius+v.r)**2:dist2(x,z,v.x,v.z)<(radius+v.r+6)**2)return true
  }
  return false
 }
 // Outside the fine DEM the hill strips interpolate progressively
 // wider triangles. Smooth a short footprint sample over those ridges
 // only for the chosen lot. Keep the inner four-metre grid untouched.
 const east=dem.x0+(dem.nx-1)*dem.step,south=dem.z0+(dem.nz-1)*dem.step;
 function contour(x,z){
  const off=max(dem.x0-x,x-east,dem.z0-z,z-south);
  if(off<=0)return terrain(x,z);
  const d=min(16,off*.093);
  return (outerHeight(x,z)*2+outerHeight(x-d,z-d)+outerHeight(x+d,z-d)+
   outerHeight(x-d,z+d)+outerHeight(x+d,z+d))/6
 }
 const prior=forcedLOD;
 try{
  forcedLOD=4;
  for(let i=0;i<360;i++){
   const side=floor(r()*4),cx=side===0?-1380-r()*800:side===1?890+r()*720:-1670+r()*3000;
   const cz=side===2?-1220-r()*650:side===3?761+r()*680:-1090+r()*1680;
   const h=12+r()**1.4*77,c=pick(['#bfbcb1','#a89c8e','#d1c5b8','#acaeae','#c5c5bf'],r);
   const sz=16+r()*21;
   if(cx>820&&cz>350&&r()<.6)continue;
   // Keep the wooded Beishan crest free of invented towers.
   if(side===2&&cx> -760&&cx<805)continue;
   const w=max(h*.325,sz*(h<32?1.29:1.055)),d=max(h*.224,sz*(h<32?.684:.781));
   const radius=.5*hypot(w,d),street=floor((side<2?cz:cx)/194);
   const grid=(side<2?.18:side===2?-.095:-.16)+.096*sin(street*2.61+side);
   let site=null,best=Infinity;
   // Leave a sound site in place. On steep or occupied lots walk out
   // along a spiral, orienting the longer walls along the contour.
   for(let j=0;j<36;j++){
    const az=2.4*j+i*2.131,dist=j?21+6.7*j:0;
    const x=cx+dist*cos(az),z=cz+dist*sin(az);
    if(side===0?x> -1380:side===1?x<890:side===3?z<761:
       z> -1220||x> -760-radius&&x<805+radius)continue;
    if(occupied(x,z,radius))continue;
    const dx=outerHeight(x+12,z)-outerHeight(x-12,z),dz=outerHeight(x,z+12)-outerHeight(x,z-12);
    const a=mix(grid,.5*nearAng(grid*2,2*atan2(dx,dz)),smooth((hypot(dx,dz)-1.16)/2.04));
    const grade=outerHeight(x,z);
    let lo=grade,hi=grade;
    for(const p of rectAt(x,z,w,d,a)){
     const y=outerHeight(...p);lo=min(lo,y);hi=max(hi,y)
    }
    const rise=hi-lo,score=rise+dist*.008;
    if(score<best){site={x,z,a,rise};best=score}
    if(rise<4.03)break
   }
   if(!site)continue;
   const {x,z,a,rise}=site;
   // A hillside block steps back on its narrow side. Keep the first
   // window course above the upper bank and embed the downhill side.
   const setback=smooth((rise-3.45)/3.09);
   const width=w*(1-.187*setback),depth=d*(1-.253*setback);
   const grade=contour(x,z);
   let lo=grade,hi=grade;
   const plan=rectAt(x,z,width,depth,a);
   for(let j=0;j<4;j++){
    const p=plan[j],q=plan[(j+1)%4],bank=contour(...p);
    lo=min(lo,bank);hi=max(hi,bank);
    if(x>dem.x0-75&&x<east+75&&z>dem.z0-75&&z<south+75)
     hi=max(hi,contour((p[0]+q[0])*.5,(p[1]+q[1])*.5))
   }
   const y=hi+.786,foot=lo-8,scale=1-.233*smooth((grade-39)/42)-.196*setback;
   const top=max(y+9.6,grade+h*scale);
   sites.add({x,z,r:radius},[[x,z]],radius+36);
   districtLots.push(plan);
   districtShell({x,z,a,w:width,d:depth,foot,y,top},i,c)
  }
 }finally{forcedLOD=prior}
}
// Complete each distant block in one indexed face stream. The four
// elevations, exposed plinth and roof travel together through culling.
// Stairs project into the reserved footprint, not across a street.
function districtShell({x,z,a,w,d,foot,y,top},i,c){
 const batch=faceBatch(192*floor(x/192)+96,192*floor(z/192)+96);
 const tall=top-y,n=max(3,round(tall/3.22)),base=foot-y;
 const step=n>=10&&i%4!==0,depth=step?min(2.37,d*.124):0;
 const front=d*.5-depth,back=-d*.5,half=w*.5;
 const width=step?min(3.78,w*.107):w*(i%2?.18:.249);
 const shift=(i%3-1)*w*(step?.158:.097),left=shift-width,right=shift+width;
 const f=B.frame(x,z,a+(cos(a)>0?PI:0),y);
 const stone=i%2?'#918a81':'#97958b',roof=i%3?'#9d9b95':'#858b8b';
 function plate(f,x0,x1,low,high,col){
  f.face([[x0,low,0],[x1,low,0],[x1,high,0],[x0,high,0]],col,'stone',batch)
 }
 function panes(f,x0,x1,col,style,pitch,rows=n,height=tall){
  const k=max(1,round((x1-x0)/pitch));
  polygonFace([[x0,0,0],[x1,0,0],[x1,height,0],[x0,height,0]].map(p=>f.wp(p)),col,
    20+style,[[0,0],[k,0],[k,rows],[0,rows]],null,batch);
  shapeStats.facades++
 }
 function cap(l,r,z0,z1,h){
  f.face([[l,h,z0],[l,h,z1],[r,h,z1],[r,h,z0]],roof,'roof',batch)
 }
 const wall=f.frame(0,front),rear=f.frame(0,back,PI);
 plate(wall,-half,half,base,0,stone);
 if(step){
  panes(wall,-half,left,c,i%2,3.46);
  panes(wall,right,half,c,i%2,3.46)
 }else panes(wall,-half,half,c,i%2,3.46);
 plate(rear,-half,half,base,0,stone);
 panes(rear,-half,half,c,i%3===1?1:0,3.68);
 for(const s of [-1,1]){
  const end=f.frame(s*half,(back+front)*.5,s*PI*.5),r=(front-back)*.5;
  plate(end,-r,r,base,0,stone);
  panes(end,-r,r,c,0,5.13)
 }
 // Low apartment rows use two shallow pitches in place of a lift
 // house. The end triangles share their ridge with both roof planes.
 if(n<=6&&i%3!==2){
  const rise=tall+min(2.58,d*.127),tiles=i%2?'#896860':'#747e84';
  f.face([[-half,tall,back],[-half,rise,0],[half,rise,0],[half,tall,back]],tiles,'roof',batch);
  f.face([[-half,rise,0],[-half,tall,front],[half,tall,front],[half,rise,0]],tiles,'roof',batch);
  for(const s of [-1,1])f.frame(s*half,0,s*PI*.5).face(
   [[back,tall,0],[front,tall,0],[0,rise,0]],c,'stone',batch);
  return
 }
 cap(-half,half,back,front,tall);
 const head=tall+(step?2.48:1.316+.33*(i%4)),rearZ=step?front:-d*.227;
 const faceZ=step?d*.5:d*.176,core=f.frame(0,faceZ);
 if(step){
  plate(core,left,right,base,0,stone);
  panes(core,left,right,i%2?'#92989a':'#a29f98',2,3.54,n+1,head)
 }else plate(core,left,right,tall,head,'#b1aca4');
 plate(f.frame(0,rearZ,PI),-right,-left,tall,head,'#a09d97');
 for(const s of [-1,1]){
  const r=(faceZ-rearZ)*.5;
  plate(f.frame(shift+s*width,faceZ-r,s*PI*.5),-r,r,step?base:tall,head,'#908e85')
 }
 cap(left,right,rearZ,faceZ,head)
}
// The walkable campus stops short of the surrounding residential streets.
// Keep these off-site groves out of the map, route grid and planting stream.
// Work on the same four-metre ground mesh, clear of the distant skyline.
function districtPlanting(){
 const plants=new Spatial(16),{west,east,north}=groundBounds;
 function add(x,z,h,type,row=false){
  const edge=max(west-x,x-east,north-z,z-southLimit(x));
  if(edge<max(2.9,h*.626)||x< -1345||x>853||z< -1190||z>731)return;
  const small=h<3.5,pine=type==='pine',space=h*(small?.344:pine?.236:.294);
  const margin=row?3.93:1.904+h*(small?.74:pine?.43:.581);
  if(isRoad(x,z,margin)||!isGrass(x,z)||overlaps(objects,x,z,small?3.1:5.6)||
     overlaps(waters,x,z,1.3)||overlaps(walkable,x,z,1.3)||overlaps(reserved,x,z,2.8)||
     overlaps(solids,x,z,1.31)||planting.at(x,z).some(t=>dist2(x,z,t.x,t.z)<(space+t.h*.27)**2))return;
  for(const t of plants.at(x,z))if(dist2(x,z,t.x,t.z)<(space+t.space)**2)return;
  const y=terrain(x,z),form=row?'verge':'copse';
  plants.add({x,y,z,h,type,form,space},[[x,z]],9);
  if(edge<44&&typeof groundShade==='function')groundShade(x,z,space,space,0,small?.64:.46)
 }
 // Follow the existing chainage, including the bend where the street
 // beyond Hanlinyuan turns behind the apartments. Skip crossings and
 // leave breaks between groups for a view of the distant hill.
 for(const [id,l,r,t,b,sign,type] of [
   [934162262,740,815,-491,-219,-1,'decid'],
   [34047367,-1305,-1238,-243,184,1,'decid'],
   [949569122,754,822,486,548,-1,'decid'],
   [33175260,-467,-265,619,681,1,'cherry'],
   [1138698262,-926,-862,607,717,-1,'poplar']
 ]){
  const road=world.roads.find(v=>v.id===id);
  if(!road)continue;
  const rng=randomSeed(id^56342),stride=type==='cherry'?10.94:13.81;
  for(let i=1;i<road.p.length;i++){
   const [x,z]=road.p[i-1],[u,v]=road.p[i],len=hypot(u-x,v-z);
   if(min(x,u)>r+14||max(x,u)<l-14||min(z,v)>b+14||max(z,v)<t-14||len<5)continue;
   const dx=(u-x)/len,dz=(v-z)/len,n=max(1,round(len/stride));
   for(let j=0;j<n;j++){
    const d=(j+.36+.28*rng())*len/n,o=sign*(road.w*.5+4.71+.97*rng());
    const a=x+dx*d+dz*o,c=z+dz*d-dx*o;
    if(a<l||a>r||c<t||c>b||rng()<.11)continue;
    add(a,c,(type==='cherry'?5.8:type==='poplar'?10.3:7.9)+rng()*2.5,type,true)
   }
  }
 }
 // Irregular, partially overlapping islands. Higher leaders in the
 // middle, light-seeking broadleaves along the margin and drifts of low
 // evergreen growth at the foot. No full-height screen along a boundary.
 for(const [x,z,rx,rz,angle,h,n] of [
   [755,-1136,17,31,.42,13.83,11],[754,-1109,13,16,-.48,12.98,7],[777,-1098,39,15,-.42,11.2,17],
   [803,-1058,19,33,.48,8.2,11],[768,-1031,12,29,-.29,8.9,9],
   [766,-279,22,11,-.38,7.1,8],[799,-304,42,20,.32,10.8,19],
   [783,-364,18,33,.21,11.9,14],[806,-422,33,28,-.18,10.5,15],
   [-1275,-328,34,22,.29,9.4,13],[-1269,-279,28,20,.32,10.8,15],
   [-1254,-238,14,24,-.52,8.6,9],[-1316,-223,28,36,.73,11.6,18],
   [-1292,-133,26,29,.71,10.5,12],[-1265,-43,23,16,-.54,8.4,9],
   [-1298,12,17,38,.35,12.6,14],[-1282,67,21,16,.41,9.3,10],
   [-1326,122,29,22,-.34,11.2,14],[-1287,148,18,26,.22,10.2,10],
   [761,505,11,17,-.3,7.4,7],[806,495,46,18,.28,9.8,17],[822,510,14,8,.33,10.1,6],
   [824,562,19,13,.41,8.9,8],[786,550,21,9,-.23,8.6,9],
   [-400,629,28,8,-.33,8.7,11],[-355,632,12,5,-.37,3.16,5],[-324,648,24,8,-.28,7.8,9],
   [-916,652,11,28,.19,7.8,9],[-961,678,26,16,.64,10.7,13],
   [-986,637,27,16,-.43,9.3,13],[-1034,678,32,24,-.29,11.3,16],
   [-1052,715,50,18,.1,12.7,18],[-967,710,36,20,-.21,13.4,19],
   [-917,713,19,13,.41,10.4,8],[-887,724,14,8,-.26,10.8,5],[-818,663,29,28,.35,11.5,17]
 ]){
  const rng=randomSeed((x*6271)^(z*3917)),c=cos(angle),s=sin(angle),needle=.21+.49*rng();
  for(let i=0;i<n;i++){
   const a=2.4*i+.88*rng(),d=sqrt((i+rng())/n),u=cos(a)*rx*d,v=sin(a)*rz*d;
   const X=x+c*u-s*v,Z=z+s*u+c*v,pine=rng()<needle;
   add(X,Z,h*(1.034+.225*rng()-.462*d*d),pine?'pine':'decid');
   if(d<.58||rng()<.46)continue;
   for(let j=0;j<3;j++){
    const w=(j-1)*2.08;
    add(X+u*.18+w*c,Z+v*.21+w*s,1.23+1.59*rng(),rng()<.67?'pine':'decid')
   }
  }
 }
 return plants.items
}
// The service drive above Ling'ao Road ends short of the transverse walk.
// Follow its painted round cap, with a flush centre for pedestrians. Taper
// the returns back into the existing paved shoulder, not across the walk.
function westDriveApron({p:[[x,z],[u,v]],w}){
 const f=B.frame(x,z,atan2(u-x,v-z)),r=w*.5,prior=forcedLOD;
 const stone=['#b1b1ab','#c5c3b8','#b9b8b1','#c2c0ba','#b9b9ae'];
 const at=(a,b,h)=>[a,f.g(a,b)+h,b];
 function section(i){
  const a=clamp(i,-11,11)*PI/22,s=abs(i);
  const h=.019+.082*smooth((s-3)/3)-.138*smooth((s-17)/4);
  const d=max(0,s-11)*.823;
  const point=(l,h)=>at((r+l)*sin(a),d-(r+l)*cos(a),h);
  return [point(.013,-.083),point(.013,h-.012),point(.034,h),
    point(.226,h),point(.226,-.083)]
 }
 try{
  forcedLOD=1;
  const batch=faceBatch(x,z);
  let end=section(-21);
  for(let i=-20;i<=21;i++){
   const start=end,c=stone[(i+21)%stone.length];
   end=section(i);
   for(let k=0;k<4;k++)
    f.face([start[k],end[k],end[k+1],start[k+1]],k===1?'#d1cfc5':c,'stone',batch)
  }
  // A single inset grate on the downhill side, on the same DEM facets.
  const a=f.g(-r,1.08)<f.g(r,1.08)?.23-r:r-.23;
  const strip=(z,w,d,h,c)=>f.drape([at(a-w,z-d,h),at(a-w,z+d,h),
   at(a+w,z+d,h),at(a+w,z-d,h)],c,'metal');
  strip(1.08,.19,.372,.018,'#636a6b');
  for(let i=-4;i<=4;i++)strip(1.08+i*.072,.147,.021,.024,'#242d2f')
 }finally{forcedLOD=prior}
}

// Small stands around the residential blocks beyond the walkable area.
// Keep them clear of actual roads and walls and out of the route grid.
function districtTrees(lots){
 const index=new Spatial(36),sites=new Spatial(14),rng=randomSeed(37581);
 for(const p of lots)index.add({p},p,12);
 for(const {p} of world.buildings){
  const b=bounds(p);
  if(b.l< -1320||b.r>830||b.t< -1160||b.b>701)index.add({p},p,12,b)
 }
 function plant(x,z,h,pine){
  const dep=max(-1500-x,x-1060,-1360-z,z-840);
  if(dep>342||x>=-1356&&x<=867&&z>=-1207&&z<=745)return;
  const r=h*(pine?.273:.374);
  if(isRoad(x,z,r+1.66)||index.at(x,z).some(k=>inPoly(x,z,k.p,r+.84)))return;
  if(z>885&&z<953&&xueziMerge.p.some((b,i,p)=>i&&segD2(x,z,p[i-1],b)<(r+1.66+xueziMerge.w*.5)**2))return;
  for(const p of sites.at(x,z))if(dist2(x,z,p.x,p.z)<(.68*(r+p.r))**2)return;
  const y=dep<=0?terrain(x,z):null;
  sites.add({x,y,z,h,r,pine},[[x,z]],9)
 }
 for(const p of lots){
  const {x,z}=bounds(p);
  if(max(-1500-x,x-1060,-1360-z,z-840)>390)continue;
  const step=floor(rng()*4);
  for(let i=step;i<step+3;i++){
   const [a,b]=p[i%4],[u,v]=p[(i+1)%4];
   const width=hypot(u-a,v-b),length=width*(.885+.512*rng()),h=5.9+rng()*5.71,off=5.1+rng()*6;
   const type=.12+.58*rng();
   for(let j=0,n=Math.ceil(length/5.5);j<n;j++){
    if(rng()<.183)continue;
    const t=(j+.148+.72*rng())/n-.5,w=off+3.68*rng();
    const px=(u+a)*.5+((u-a)*length*t+(v-b)*w)/width,pz=(v+b)*.5+((v-b)*length*t-(u-a)*w)/width;
    plant(px,pz,h*(.706+.461*rng()),rng()<type)
   }
  }
 }
 // Break the boundary of the survey with an uneven verge on the longer
 // streets. Both ends of a segment refer to the same plan as the paving.
 for(const {a:[x,z],b:[u,v],rd} of roadHash.items){
  if(rd.w<5||min(x,u)>-1350&&max(x,u)<864&&max(z,v)<742&&min(z,v)>-1200)continue;
  const len=hypot(u-x,v-z);
  for(const sign of [-1,1])for(let i=7+rng()*4;i<len;i+=10.5+rng()*3.4){
   if(rng()<.173)continue;
   const w=sign*(rd.w*.5+5.32+2.28*rng());
   plant(x+((u-x)*i+(v-z)*w)/len,z+((v-z)*i-(u-x)*w)/len,6.86+3.28*rng(),rng()<.246)
  }
 }
 // Small stands on the sloping banks between the streets.
 for(let i=0;i<253;i++){
  const side=i%4,t=rng(),v=rng()*364;
  const x=side<2?(side?-1636:1185)+v-184:-1430+t*2540;
  const z=side<2?-1340+2180*t:side===3?866+v*.768:-1210-v;
  const turn=rng()*PI,ca=cos(turn),sa=sin(turn);
  const h=5.6+rng()*8.17,pine=rng()*.886;
  const count=floor(rng()*13)+7;
  for(let k=0;k<count;k++){
   const a=k*2.4+.74*rng(),d=sqrt((k+rng())/count);
   const u=cos(a)*d*27,w=sin(a)*d*11;
   plant(x+u*ca+w*sa,z+w*ca-u*sa,h*(1+.276*rng()-.56*d*d),rng()<pine)
  }
 }
 return sites.items
}
