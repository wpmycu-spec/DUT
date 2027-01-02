// 汇英路 | 南门 → 水杉林 → 中心体育场 → 伯川图书馆
// Geometry follows road 33126627. Positive station heads south; +offset is the
// east side at the north end. The walking alignment is independent of draw order.
function buildSouthRoad(B,checkpoint){return assembleInStages(assembleSouthRoad(B),checkpoint)}
function* assembleSouthRoad(B){
  buildLingshui(B);
  yield 0.39;
  const road=B.data.roads.find(r=>r.id===33126627);
  if(!road)return;
  const {PI,hypot,sin,cos,abs,max,min,atan2,ceil,floor}=Math;
  const route=road.p,half=road.w*.5,ends=[0],head=[];
  for(let i=1;i<route.length;i++){
    const x=route[i][0]-route[i-1][0],z=route[i][1]-route[i-1][1],n=hypot(x,z);
    ends.push(ends[i-1]+n);head.push([x/n,z/n]);
  }
  const length=ends[ends.length-1],from=9.05,to=length-5.25;
  const clamp=(x,a,b)=>min(b,max(a,x));
  const smooth=t=>(t=clamp(t,0,1),t*t*(3-2*t));
  const cache=new Map();
  let seed=19830415;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const sides=[-1,1],ivory='#ece9d9',gold='#e6bb59';
  const grey='#b0b2ab',chrome='#899697',graphite='#354549';
  // Round isolated OSM corners with short quadratic transitions, preserving
  // the long sight lines in front of the library and under the redwood avenue.
  function center(t){
    for(let j=1;j<ends.length-1;j++){
      const u=t-ends[j],r=j===1?23.6:j===2||j===3?11.8:j===4?8.9:4.3;
      if(abs(u)<r){
        const p=route[j],t0=(u+r)/(2*r),f=-r*(1-t0)**2,k=r*t0*t0;
        return [p[0]+head[j-1][0]*f+head[j][0]*k,p[1]+head[j-1][1]*f+head[j][1]*k];
      }
    }
    let j=0;while(j+1<head.length&&t>ends[j+1])j++;
    // Small shoulder between the north wing and the carriageway.
    const slip=1.62*smooth((t-7)/11)*(1-smooth((t-34)/17));
    return [route[j][0]+head[j][0]*(t-ends[j])+slip,route[j][1]+head[j][1]*(t-ends[j])];
  }
  function station(t){
    let p=cache.get(t);
    if(p)return p;
    const c=center(t),a=center(t-.035),b=center(t+.035),ang=atan2(b[0]-a[0],b[1]-a[1]);
    p={x:c[0],z:c[1],s:sin(ang),c:cos(ang),a:ang};
    cache.set(t,p);return p;
  }
  function at(t,offset=0){
    const p=station(t);
    return [p.x+p.c*offset,p.z-p.s*offset];
  }
  function above(t,offset=0,h=0){
    const [x,z]=at(t,offset);return [x,B.g(x,z)+h,z];
  }
  function frame(t,x=0,turn=0){
    const p=at(t,x);
    return B.frame(...p,station(t).a+turn,B.g(...p));
  }
  function split(a,b,d,fn){
    if(b-a<.001)return;
    const n=ceil((b-a)/d),v=(b-a)/n;
    for(let j=0;j<n;j++)fn(a+j*v,a+(j+1)*v,j);
  }
  function band(a,b,l,r,type){
    const p=[at(a,l)],q=[at(a,r)];
    split(a,b,1.33,(_,s)=>{p.push(at(s,l));q.push(at(s,r));});
    B.ground(p.concat(q.reverse()),type);
  }
  // At a change of grade a long chord can cut through the road even
  // when both end points are clear. Subdivide just those few modules.
  function groundRun(a,b,offset,pitch,draw){
    split(a,b,pitch,(u,v,k)=>{
      const [x,z]=at(u,offset),[p,q]=at(v,offset);
      const error=.5*(B.g(x,z)+B.g(p,q))-B.g(.5*(x+p),.5*(z+q));
      if(abs(error)>.012&&v-u>.49)split(u,v,.355,(m,n)=>draw(m,n,k));
      else draw(u,v,k);
    });
  }
  function mark(a,b,l,r,c=ivory,h=.036){
    groundRun(a,b,(l+r)*.5,1.16,(u,v)=>B.drape([above(u,l,h),above(v,l,h),above(v,r,h),above(u,r,h)],c,'flat'));
  }
  function slab(t,o,w,d,c,h=.048){
    B.face([above(t-d/2,o-w/2,h),above(t+d/2,o-w/2,h),above(t+d/2,o+w/2,h),above(t-d/2,o+w/2,h)],c,'flat');
  }
  function open(t,side){
    if(t<12||t>529)return false;
    if(side<0)return !((t<37)||(t>66&&t<76)||(t>90&&t<105)||(t>151&&t<183)||(t>467));
    return !((t>29&&t<38)||(t>53&&t<64)||(t>87&&t<102)||(t>162&&t<182)||
      (t>325&&t<379)||(t>395&&t<411)||t>491);
  }
  function unoccupied(t,o,margin=1.15){
    const [x,z]=at(t,o);
    if(!open(t,Math.sign(o)))return false;
    if(B.free&&!B.free(x,z,margin))return false;
    if(typeof planting!=='undefined'&&planting.at(x,z).some(it=>hypot(x-it.x,z-it.z)<margin+1.42))return false;
    if(typeof roadHash!=='undefined')for(const {rd,a,b} of roadHash.at(x,z)){
      if(rd.id===road.id)continue;
      const dx=b[0]-a[0],dz=b[1]-a[1],k=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);
      if(hypot(x-a[0]-dx*k,z-a[1]-dz*k)<rd.w*.5+margin)return false;
    }
    return true;
  }
  const paths=[
    [[38,89.8],[105.8,157],[184.2,467.2],[467.2,510.55]],
    [[12.3,30],[37,54.8],[63.8,86.4],[102,162],[182,325.8],[379,395.1],[411.4,498.6],[504.7,510.55]]
  ];
  // A complete paint layer prevents the generic road style from bleeding into
  // the special avenue. Cross streets and thresholds remain at grade.
  split(from,to,6.92,(a,b)=>{
    const t=(a+b)*.5;
    B.clear(...at(t),t<120?17.2:26.2,b-a+1,station(t).a);
  });
  // The walk widens into the woods. A square edge on the path, then a
  // broken shade line where the dry needle bed gives way to long grass.
  const walkEdge=9.23;
  function inGrove(t,s){return t>=182&&t<(s<0?467.3:326)}
  function underTrees(a,b,s){
    const outer=[],edge=[];
    function pair(t){
      const fade=smooth((t-a)/7)*smooth((b-t)/8);
      const first=s<0?15.28:10.09;
      const reach=first+.46*sin(t*.687)+.14*sin(t*2.64)+.28*cos(t*.357);
      const drift=s<0?2.18*sin(t*.065)+.39*cos(t*.112):.28;
      outer.push(at(t,s*(walkEdge+.76+fade*(reach+drift-walkEdge-.76))));
      edge.push(at(t,s*(walkEdge-.18)));
    }
    pair(a);split(a,b,1.04,(_,v)=>pair(v));
    B.ground(outer.concat(edge.reverse()),'pinebed');
  }
  for(let i=0;i<2;i++){
    const side=sides[i];
    for(const [a,b] of paths[i]){
      const grove=inGrove(a,side);
      if(grove)underTrees(a,b,side);
      else if(a>=102&&a<467.2)band(a,b,8.63*side,10.41*side,'lawn');
      band(a,b,(half-.29)*side,(grove?walkEdge:8.63)*side,a>=102?'keyblock':'pinkwalk');
      if(grove)band(a,b,(walkEdge-.116)*side,walkEdge*side,'curb');
    }
  }
  // The weathered boards at the arch follow the same narrow aisle as the
  // footworn trail. Cut across the verge only in gaps between the trunks.
  const cuts=[[-1,188.23],[-1,215.23],[-1,274.72],[-1,301.5],[-1,323.1],
    [-1,420.07],[-1,447.18],[-1,479.8],[1,198.16],[1,230.2],[1,262.78],[1,289.47],[1,321.77]];
  for(const [a,b,s] of [[182,284,-1],[300,329,-1],[197,323,1],[417,484,-1]])
    band(a,b,10.802*s,12.567*s,'grovepath');
  for(const [s,t] of cuts)band(t-.845,t+.845,(t<467?walkEdge-.184:7.83)*s,12.567*s,'grovepath');
  for(const [a,b,s] of [[114,156,-1],[419,514,1]]){
    band(a,b,10.74*s,12.89*s,'pinkwalk');
    for(let t=a+2.6;t<b-1;t+=30.2)band(t-1,t+1,7.83*s,12.88*s,'paving');
  }
  // The outward radius leaves a short merge pocket for the branch descending
  // from Bochuan. Its hatching rolls through the bend with the white edge line.
  band(157,184.2,-4.31,-10.64,'paving');
  B.path([[42,309.1],[52.1,321.67],[56.7,326.8],[62,330.24],[65.2,330.86]],6.64,'asphalt');
  band(158.03,184.47,-3.98,-6.43,'asphalt');
  for(let j=0;j<9;j++){
    const t=172.712+j*1.253,w=.283+j*.197;
    const p=(x,y)=>above(t+x,-4.234-y,.046);
    B.face([p(0,0),p(.258,0),p(.258+.784*w,w),p(.784*w,w)],'#e8e6db','flat');
  }
  // Access lanes between the west and east entrances at the archive and flag court.
  for(const [t,side,len] of [[34,1,9],[58,1,10],[70.5,-1,10.2],[95.1,1,12],[95.1,-1,12],[331,1,9.4]]){
    band(t-2.09,t+2.09,(half-.07)*side,len*side,'squaretile');
  }
  B.path([at(95.1,-5.1),[43.6,247.9],[31.1,248.1]],3.46,'squaretile');
  B.path([at(95.1,5.1),[73.1,247.6],[91.7,244.64],[115.91,244.5],[132.8,244.48]],4.07,'squaretile');
  B.path([at(331,4.6),[190.1,394.3],[200.1,385.2],[202,378.4]],3.86,'pinkwalk');
  band(from,to,-half,half,'asphalt');
  mark(157,184.21,-4.204,-4.085,'#e0dfd6',.034);
  yield 0.51;
  // Keep the root flares and the curb in a shared mid-distance batch.
  function avenueDetail(build){
    const was=forcedLOD;
    forcedLOD=1;
    try{build()}finally{forcedLOD=was}
  }
  // Kerb stones in short modules follow the height field bent around the hillside.
  for(let i=0;i<2;i++){
    const side=sides[i],edge=(half+.113)*side;
    for(const [a,b] of paths[i]){
      avenueDetail(()=>groundRun(a,b,edge,1.416,(u,v,k)=>{
        const c=['#aaa79d','#bbb6ac','#bbb7ad','#b1afa5','#b6b1a7'][k%5];
        // Only exposed sides are modelled. Four longitudinal faces turn
        // the top course down along the rounded lip beside the asphalt.
        // A drop kerb at the western path and hotel drive. The last
        // block on either side lands at the two approach kerbs.
        const toe=t=>side<0?smooth((abs(t-479.8)-.88)/1.21):sat(abs(t-501.65)-3.05);
        const height=(t,y)=>t<467.2?y:y-.102*(1-toe(t));
        const strip=(l,h,r,y,col)=>B.face([above(u+.007,edge+l*side,height(u,h)),above(v-.007,edge+l*side,height(v,h)),
          above(v-.007,edge+r*side,height(v,y)),above(u+.007,edge+r*side,height(u,y))],col);
        strip(-.112,-.038,-.112,.086,c);
        strip(-.112,.086,-.086,.112,ivory);
        strip(-.086,.112,.112,.112,c);
        strip(.112,.112,.112,-.038,c);
      }));
      mark(a+.09,b-.09,side*(half-.715),side*(half-.596),'#e0dfd6',.034);
    }
  }
  for(const [a,b] of [[19,58.1],[62.5,91.4],[98.7,183.6],[187.84,327.7],[335.2,343.9],[357.9,396.4],[412.1,520.5]]){
    mark(a,b,-.084,.084,gold,.04);
  }
  function zebra(t,depth=3.08){
    for(let i=-5;i<=5;i++)mark(t-depth/2,t+depth/2,i*.799-.212,i*.799+.212,'#f3f0e4',.041);
  }
  for(const s of [14.22,95.1,185.9,331,416.12])zebra(s,s===95.1?3.76:3.24);
  for(const t of [17,98.14,188.76,333.74,418.92])mark(t,t+.227,.24,4.05);
  for(const t of [91.95,182.86,328.04,413.06])mark(t,t+.205,-4.01,-.25);
  // Forward and split arrows, painted in the lane rather than as a HUD.
  function arrow(t,d,turn=0){
    const p=(x,z)=>above(t+d*z,-d*(2.18+x),.048),shade='#e8e6dd';
    const poly=q=>B.face(q.map(a=>p(...a)),shade,'flat');
    if(turn===2){
      poly([[-.121,-1.71],[-.121,.33],[.121,.33],[.121,-1.71]]);
      for(const k of sides){
        poly([[-.056*k,.039],[.946*k,.565],[.946*k,.873],[-.056*k,.354]]);
        poly([[.762*k,.287],[1.574*k,.746],[.762*k,1.176]]);
      }
      return;
    }
    poly([[-.121,-1.71],[-.121,.84],[.121,.84],[.121,-1.71]]);
    poly([[-.527,.69],[0,1.99],[.527,.69]]);
    if(turn){
      poly([[-.016,-.72],[turn*.93,-.06],[turn*.93,.239],[-.016,-.391]]);
      poly([[turn*.69,-.34],[turn*1.51,.06],[turn*.69,.46]]);
    }
  }
  for(const [t,d,u] of [[31,-1,2],[81,1,0],[112,-1,0],[145,1,-1],[201,-1,-1],[243,1,0],[280,-1,0],[323,1,-1],[368,-1,1],[430,-1,1],[475,1,0]]){
    arrow(t,d,u);
  }


  // Porcelain-blue lamp bases, slim white standards and double-sided vermilion
  // pennants. The two calligraphy strips are drawn vertically by the shared atlas.
  const posts=[];
  function streetLamp(t,s,index){
    const offset=5.92*s, q=frame(t,offset);
    const red='#97372e',paper='#f0e5d1';
    q.block(0,0,.345,.347);
    q.streetLight('south',-s*PI/2);
    posts.push([t,offset]);
    if(t<125&&index%2===0)return;
    const mottos=[['团结进取','求实创新'],['海纳百川','自强不息'],['学在大工','青春凌水'],['连理同心','大工同行']];
    for(const j of sides){
      const x=j*.71, y=3.584;
      const words=mottos[(index+(j>0?1:0))%mottos.length];
      for(const h of [y-.682,y+.682])q.rod([0,h,0],[j*1.166,h,0],.027,'#38464a',6);
      q.box(x,y,0,.916,1.951,.047,red,0,'metal');
      q.box(x,y+.022,0,.793,1.747,.058,paper,0,'flat');
      q.box(x,y+.784,0,.821,.189,.071,red,0,'flat');
      q.box(x,y-.806,0,.823,.163,.072,red,0,'flat');
      q.box(x,y-.816,0,.624,.022,.075,'#d5b373',0,'flat');
      for(const f of sides){
        const angle=f>0?0:PI;
        q.sign(x,y+.787,.049*f,.364,.111,'DUT','#fce8c2',null,angle,'serif');
        for(const side of sides)q.sign(x+side*f*.175,y,.049*f,.204,1.118,words[side>0?0:1],'#9a433c',null,angle,'kai');
      }
    }
  }
  for(const s of sides){
    let idx=0;
    for(let t of [45.7,78.21,118.1,150.34,191.6,224.5,257.7,290.89,319.64,359.18,389.2,422.43,454.67,486.32,517]){
      let goal=t+(s>0?1.04:-.14);
      for(const u of [0,2.2,-2.2,4.02,-4.02]){
        if(!unoccupied(goal+u,5.92*s,.51))continue;
        streetLamp(goal+u,s,idx);break;
      }
      idx++;
    }
  }
  // The paired blue bases at the entrance are on the straight part
  // just beyond the western end of the continuous woodland walk.
  if(B.free(...at(486.18,-5.92),.61))streetLamp(486.18,-1,13);
  function routeSign(t,s,labels){
    const q=frame(t,6.595*s);
    q.cyl(0,1.51,0,.072,.087,3.02,'#465760',9,'metal');
    q.cyl(0,.157,0,.133,.186,.315,grey,9,'metal');
    q.block(0,0,.295,.295);
    const colors=['#255281','#285a60','#6b5343'];
    labels.forEach(([front,back],i)=>{
      const y=2.783-.455*i;
      q.box(0,y,0,2.151,.416,.083,'#e2e4d9',0,'metal');
      q.box(0,y,0,2.096,.367,.094,colors[i%3],0,'metal');
      for(const f of sides){
        q.sign(0,y,.074*f,1.795,.242,f>0?front:back,'#faf2e2',null,f>0?0:PI);
      }
    });
    posts.push([t,6.595*s]);
  }
  if(unoccupied(108.62,6.595,.45))routeSign(108.62,1,[
    ['← 伯川图书馆','伯川图书馆 →'],['音乐喷泉 →','← 音乐喷泉'],['中心体育场 →','← 中心体育场']
  ]);
  routeSign(213.56,-1,[['主楼广场 ↑','↑ 南门'],['伯川图书馆 ↑','↑ 水杉路']]);
  yield 0.73;
  routeSign(305.7,1,[['中心体育场 →','← 中心体育场'],['汇英路 ↑','↑ 汇英路']]);
  routeSign(461.32,-1,[['汇英路','汇英路'],['HUIYING  ROAD','HUIYING  ROAD']]);
  // A pair of slim cantilevers, as seen among the rows of trees in the south approach.
  function gantry(t,s){
    const q=frame(t,s*5.63);
    q.cyl(0,2.9,0,.078,.113,5.8,'#e4e5dd',10,'metal');
    q.cyl(0,.665,0,.116,.143,1.33,'#215384',10,'metal');
    q.block(0,0,.287,.287);
    q.rod([0,5.62,0],[-s*5.73,5.62,0],.086,ivory,9);
    q.rod([0,5.21,0],[-s*4.85,5.21,0],.061,ivory,8);
    for(let i=0;i<4;i++){
      const x=-s*(.34+i*1.38);
      q.rod([x,5.21,0],[x,5.62,0],.04,grey,6);
    }
    q.box(-3.39*s,5.411,0,2.2,.65,.19,'#324648',0,'metal');
    for(const f of sides){
      q.sign(-3.39*s,5.419,.118*f,1.754,.369,t>400?'限速 20':'礼让行人','#a6e5ae',null,f>0?0:PI);
      q.box(-3.39*s,5.181,.11*f,1.78,.021,.014,'#92cf97',0,'lit');
    }
    const u=-4.976*s;
    for(const [r,z,c] of [[.428,.074,'#ad3131'],[.36,.099,'#ecebdf']]){
      for(let j=0;j<20;j++){
        const edge=i=>[u+r*cos(i*PI/10),5.483+r*sin(i*PI/10),z];
        q.face([[u,5.483,z],edge(j),edge(j+1)],c,'flat');
      }
    }
    q.sign(u,5.483,.131,.516,.383,'20','#2a2d2e');
    // The northern crossarm carries two small silver hoods above its
    // outer lane, with a single cable loop tucked beneath the tube.
    if(s>0)avenueDetail(()=>{
      const a=q.frame(-4.035,0,0,5.62);
      for(const k of sides){
        const x=k*.133;
        a.cyl(x,.085,0,.018,.022,.171,chrome,6,'metal');
        a.box(x,.213,0,.195,.169,.292,'#bdc2bc',0,'metal');
        a.box(x,.292,.021,.219,.024,.367,ivory,0,'metal');
        a.box(x,.212,.148,.166,.114,.013,k<0?'#2c312f':'#e8ebe3',0,'metal');
      }
      const loop=[[.126,.11,-.092],[.144,-.152,-.093],[.062,-.219,-.078],[-.072,-.196,-.076],[-.134,.101,-.098]];
      for(let j=1;j<loop.length;j++)a.rod(loop[j-1],loop[j],.009,graphite,6,'metal');
    });
    posts.push([t,s*5.63]);
  }
  gantry(205.54,1);gantry(435.45,-1);

  // Drain grates, occasional trench covers, a traffic warning and refuse stations.
  function warning(t,s){
    const offset=5.71*s,q=frame(t,offset,s>0?0:PI);
    q.cyl(0,1.29,0,.041,.061,2.58,'#a5adaf',8,'metal');
    q.cyl(0,.121,0,.126,.152,.238,grey,8,'metal');
    q.block(0,0,.221,.22);
    for(const [r,z,c] of [[.59,.068,'#5e6365'],[.576,.079,'#e1b949'],[.528,.088,'#242622'],[.444,.093,'#f3c445']]){
      q.face([[-r,2.65-r*.58,z],[r,2.65-r*.58,z],[0,2.65+r*1.13,z]],c,'flat');
    }
    q.box(0,2.783,.11,.068,.284,.019,'#262e2b',0,'flat');
    q.oval(0,2.54,.111,.043,.043,.012,'#262e2b','flat',8);
    posts.push([t,offset]);
  }
  warning(157.13,1);warning(272.23,-1);warning(445.81,1);
  for(const s of sides)for(let t=26.7+(s+1)*4;t<522;t+=25.26){
    if(!open(t,s))continue;
    const x=s*(half-.226);
    slab(t,x,.388,.736,'#41484b',.044);
    for(let j=-4;j<=4;j++)slab(t+j*.074,x,.319,.033,'#8b9291',.050);
  }
  for(let t of [115.83,212.69,273.24,346.73,455.86]){
    const q=frame(t,-1.083);
    q.cyl(0,.014,0,.351,.355,.042,'#4a4f52',18,'metal');
    q.cyl(0,.037,0,.282,.287,.017,'#686e70',18,'metal');
    for(let i=-3;i<=3;i++)q.box(0,.051,.059*i,.52-.024*abs(i),.013,.015,'#555c5e',.011,'metal');
  }
  function bins(t,s){
    if(!unoccupied(t,s*8.33,.58))return;
    const q=frame(t,s*8.33,-s*PI/2);
    q.block(0,0,1.29,.59);
    campusBin(q);
    posts.push([t,s*8.33]);
  }
  for(const [t,s] of [[126,1],[207,-1],[314,-1],[423.48,1],[464.54,-1]])bins(t,s);

  // Cast-iron access frames inset in the paving. The middle retains the walk's
  // individual blocks. Keep a narrow hinge, not a solid dark rectangle.
  for(const [t,o] of [[201.62,-7.455],[251.39,7.82],[295.16,-7.97],[382.35,-7.38],[433.71,7.44]]){
    avenueDetail(()=>{
      for(const s of sides){
        slab(t+s*.362,o,.768,.029,'#97958b',.026);
        slab(t,o+s*.369,.028,.698,'#85867e',.026);
      }
      slab(t+.346,o,.092,.046,'#5b5f59',.029);
    });
  }

  // The hedges stop at the clearing. A few irregular clumps grow in the
  // light beyond the trunks, well back from the sheltered seats.
  const archAt=237.875,seatAt=1.012;
  function woodlandMargin(s,u,v,h){
    // Consume the same samples as the hedge sections on the shoulders.
    const tint=B.rand(),n=min(5,Math.round((v-u+.1)/.88));
    for(let i=0;i<n;i++){
      const r=B.rand(),t=u+(v-u)*(i+.5)/n;
      const o=s*(s<0?15.1+2.19*sin(t*.065)+r*2.41:13.22+r*.81);
      if(r<.29||s<0&&abs(t-257.9)<3.45||!unoccupied(t,o,.31))continue;
      const a=frame(t,o),rise=(.27+.39*r)*h;
      for(let j=0;j<6;j++){
        const turn=2.4*j+t,x=cos(turn),z=sin(turn);
        const d=.08+r*.156+.053*sin(turn*4),y=rise*(.73+.267*cos(turn*2.1));
        const shade=j%2?'#647b37':tint<.46?'#48613a':'#567239';
        const mid=k=>[x*d*.47-k*z,y*.87,z*d*.47+k*x];
        // Fold across the shoulder. Each half needs its own normal when
        // the leaf turns down over the shaded side of the bank.
        const l=mid(.043),u=mid(-.043);
        a.face([[0,-.043,0],l,u],shade,'leaf');
        a.face([l,[x*d,y*(.84+.221*sin(turn)),z*d],u],shade,'leaf');
      }
    }
  }
  const beds=[[-1,119,152],[-1,185,222],[-1,229,266],[-1,274,305],[-1,313,339],[-1,363,393],[-1,426,465],
    [1,105,157],[1,203,231],[1,238,277],[1,279,309],[1,419,446],[1,467,493]];
  for(const [s,a,b] of beds){
    split(a,b,4.16,(u,v,k)=>{
      const t=(u+v)*.5,sg=station(t),d=s*8.91;
      if((k%5===4)||!unoccupied(t,d,.41)||(s<0&&t>224&&t<269))return;
      const h=.419+rand()*.176;
      if(inGrove(t,s))avenueDetail(()=>woodlandMargin(s,u,v,h));
      else courtHedge(B,...at(t,d),.884,h,v-u+.1,sg.a);
    });
  }
  // Low granite stools beside the brick walk, open underneath. Derive each
  // end from the terrain so the downhill support still reaches the ground.
  function stoneSeat(q){
    q.box(0,.429,0,1.574,.096,.423,'#aba99f');
    for(const s of sides){
      const x=.72*s,ground=q.g(x,0)-.076;
      q.box(x,(ground+.395)*.5,0,.118,.395-ground,.418,'#93948d');
      q.box(s*.781,.201,0,.008,.223,.287,'#7d817b');
    }
    q.box(0,.38,0,1.339,.026,.372,'#78786e');
    q.block(0,0,1.56,.416);
    benchSpots.push({x:q.x,z:q.z,a:q.a,y:q.y});
  }
  for(const [t,s] of [[139.54,1],[205,-1],[252.5,-1],[282.7,1],[369,-1],[462.81,-1]]){
    const grove=inGrove(t,s),o=s*(grove?walkEdge+.253:10.254);
    if(!unoccupied(t,o,.9))continue;
    if(grove)stoneSeat(frame(t,o,-s*PI/2));
    else B.bench(...at(t,o),station(t).a-s*PI/2);
    posts.push([t,o]);
  }
  // On the parallel woodland walk, two banks of weathered timber twist
  // in opposite directions, interleaving at the crown above a narrow deck.
  function timberArch(t,o){
    const q=frame(t,o);
    q.clear(0,0,3.789,2.564);
    const wood=['#ab9279','#a8937f','#917962','#ac967f','#8d7968'];
    for(const s of sides){
      q.block(s*1.269,0,.914,1.113);
      const courses=32;
      const point=(j,k,v)=>{
        const u=j/courses,a=max(0,(u-.435)/.565);
        const inside=.834+.258*smooth(u/.333)-1.323*a**2.36;
        const outside=1.714-.116*sin(2.82*u)-.743*a**3.81;
        const x=s*(inside+(outside-inside)*k+.061*v*sin(3.27*u));
        const z=v*(.334+.069*u)+s*(k-.5)*(.173+.327*sin(4.19*u));
        const y=.057+.0884*j+.063*a*a+s*u*.111+(k-.5)*s*.0285
          +(q.g(x,z)+.024)*(1-u)**3;
        return [x,y,z];
      };
      for(let j=0;j<=courses;j++){
        for(const v of sides){
          q.beam(point(j,0,v),point(j,1,v),.127,.043,wood[(j+v+2)%5],'wood');
          if(j===courses)continue;
          for(const k of [.142,.881]){
            const p=point(j,k,v*.94);
            if(!j)q.box(p[0],p[1]-.071,p[2],.129,.132,.139,'#5e554c',0,'metal');
            q.beam(p,point(j+1,k,v*.94),.093,.084,'#645244','wood');
          }
        }
        if(!(j%3))for(const k of [.131,.889])
          q.beam(point(j,k,-1),point(j,k,1),.059,.042,wood[j%5],'wood');
      }
      // Leave room for a rucksack behind the sitter. The two rear boards
      // and long brackets reach back to the arch, clear of the footpath.
      const seat=q.frame(s*1.155,-s*seatAt,s<0?0:PI,q.g(s*1.155,-s*(seatAt+.35)));
      for(let i=-4;i<=2;i++)seat.box(0,.451,i*.099,.663,.046,.091,wood[(i+7)%5],0,'wood');
      seat.block(0,-.099,.662,.687);
      for(const k of sides){
        seat.box(k*.262,.191,.163,.045,.513,.054,'#8b7b66',0,'metal');
        seat.box(k*.262,.393,-.266,.056,.062,.968,'#786958',0,'metal');
      }
      benchSpots.push({x:seat.x,z:seat.z,a:seat.a,y:seat.y});
    }
    // The close terrain material carries the 191 flush deck boards
    // so tree shadows and leaf litter continue over the wood.
    band(t+3.48,t+5.21,-11.48,-walkEdge+.184,'grovepath');
  }
  timberArch(archAt,-11.683);
  // Stone study table tucked into a gap in the trees. The open
  // notebook holds a tiny free-body sketch for a simply supported beam.
  function studyNook(t,o){
    const q=frame(t,o);
    B.studyTable={x:q.x,z:q.z};
    q.clear(0,0,5.25,5.18);
    band(t-.956,t+.956,o+.444,-walkEdge+.184,'grovepath');
    q.ground([[-2.08,-2.174],[-2.08,2.174],[2.08,2.174],[2.08,-2.174]],'paving');
    q.cyl(0,.393,0,.192,.324,.922,'#aba394',12);
    q.cyl(0,.847,0,.827,.771,.092,'#c6bfb3',22);
    q.cyl(0,.909,0,.811,.819,.039,'#cdc8bf',22,'white');
    q.block(0,0,1.362,1.346);
    for(let j=0;j<4;j++){
      const x=1.242*sin(j*PI/2+.692),z=1.242*cos(j*PI/2+.692);
      // The pad slopes across the clearing. Use the grade at the seated
      // feet (35 cm toward the table), not the common table datum.
      const h=q.g(x*.718,z*.718);
      q.cyl(x,h+.114,z,.137,.226,.627,'#a5a197',12);
      q.cyl(x,h+.444,z,.235,.257,.084,'#bfb9ad',14,'white');
      q.barrier(Array.from({length:10},(_,i)=>[x+.25*sin(i*PI/5),z+.25*cos(i*PI/5)]));
      const [X,Z]=q.pt(x,z);
      benchSpots.push({x:X,z:Z,a:q.a+atan2(-x,-z),y:q.y+h});
    }
    // Face the open pages toward the gap between the stools on the path side.
    const note=q.frame(.224,.222,1.563);
    note.box(0,.937,0,.439,.017,.286,'#31556e',0,'flat');
    for(const v of sides)note.box(v*.108,.951,0,.202,.016,.261,'#f3e9ce',0,'flat');
    for(let j=0;j<9;j++)note.box(-.108,.961,(j-4)*.023,.153,.001,.003,'#9ca7a5',0,'flat');
    note.box(.106,.961,0,.146,.002,.006,'#2c3745',0,'flat');
    for(const v of sides){
      const x=.106+v*.063;
      note.face([[x,.962,.005],[x-.014,.962,.021],[x+.014,.962,.021]],'#374958','flat');
    }
    note.box(.106,.962,-.044,.004,.002,.058,'#ad4d49',0,'flat');
    note.face([[.096,.964,-.024],[.116,.964,-.024],[.106,.964,-.009]],'#ad4d49','flat');
    note.rod([.247,.936,.068],[.282,.936,-.114],.005,'#882f24',6,'wood');
    // The second letter asks for the force above the arrow. Ink stays on
    // the page and is culled with the small props. No screen-space label.
    function ink(points){
      for(let j=1;j<points.length;j++){
        const [a,b]=points[j-1],[c,d]=points[j];
        note.beam([a,.961,b],[c,.961,d],.0046,.0014,'#253e56','flat');
      }
    }
    ink([[.051,-.106],[.058,-.114],[.072,-.113],[.075,-.102],[.051,-.082],[.077,-.082]]);
    ink([[.098,-.116],[.096,-.081]]);
    ink([[.116,-.103],[.097,-.093],[.115,-.081]]);
    ink([[.127,-.081],[.129,-.115],[.15,-.082],[.152,-.115]]);
    // A glazed mug weighs down the other page, clear of the diagram.
    const cup=note.frame(-.134,-.058,-.217,.959);
    cup.cyl(0,.001,0,.047,.047,.002,'#ada794',8,'flat');
    cup.cyl(0,.012,0,.034,.041,.021,'#98492f',8,'flat');
    cup.cyl(0,.066,0,.041,.047,.089,'#c26843',8,'flat');
    cup.cyl(0,.111,0,.047,.047,.009,'#edddba',8,'flat');
    cup.cyl(0,.116,0,.041,.041,.002,'#4b6d71',8,'metal');
    const loop=[[-.04,.089],[-.069,.089],[-.076,.073],[-.071,.047],[-.041,.031]];
    for(let j=1;j<loop.length;j++)cup.rod([...loop[j-1],0],[...loop[j],0],.0054,'#b15d3a',6,'flat');
  }
  studyNook(257.9,-16.78);

  // Recessed soil wells at the curb. A second staggered row gives the distinctive
  // procession of straight whitewashed trunks without filling the camera corridor.
  const trees=[];
  function treeWell(t,o,height){
    band(t-.642,t+.642,o-.625,o+.625,t>=182?'pinebed':'treewell');
    const ring=(d,y)=>[[1,1],[1,-1],[-1,-1],[-1,1]].map(([x,z])=>above(t+z*(.642-d),o+x*(.625-d),y));
    const rim=t>=182?.037:.068;
    const up=ring(0,rim),inner=ring(.079,rim),outFoot=ring(0,-.047),inFoot=ring(.079,-.047);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      B.drape([up[i],up[j],inner[j],inner[i]],i%2?'#adaea4':'#bcb9b1');
      B.face([up[i],up[j],outFoot[j],outFoot[i]],'#999990');
      B.face([inner[i],inner[j],inFoot[j],inFoot[i]],'#72736d');
    }
    const f=frame(t,o);
    // A few of the old gaps have been replanted. Brace the younger stems
    // inside their wells, with just one tripod foot toward the road.
    if(height<14){
      for(let k=0;k<3;k++){
        const a=2*PI*k/3,x=-Math.sign(o)*cos(a),z=sin(a);
        f.rod([.526*x,.005,.526*z],[.201*x,1.776,.201*z],.026,'#315d50',6,'metal');
      }
      f.cyl(0,1.668,0,.212,.212,.087,'#49534c',9,'metal');
    }
    // Folded needles sit inside the well even where the avenue bends.
    for(let i=0;i<10;i++){
      const phase=t*3.11+i*2.37;
      const u=(i%2?1:-1)*(.378+.068*sin(phase)),v=(i%4<2?1:-1)*(.364+.103*cos(t-i));
      const a=sin(phase),b=cos(phase),l=.046+.016*sin(t+i*5);
      const tip=(x,y,h)=>{
        const [px,pz]=f.pt(v+x*b+y*a,u+x*a-y*b);
        return [px,B.g(px,pz)+h,pz];
      };
      const p=tip(-l,0,.015),q=tip(l,.006,.026);
      B.face([p,tip(.006,-.024,.013),q],i%3?'#8d764c':'#ae8c51','bark');
      B.face([p,tip(-.002,.018,.011),q],i%2?'#67553a':'#785f43','bark');
    }
  }
  function plant(t,s,o,h,kind='redwood',well=false){
    if(!unoccupied(t,o,kind==='redwood'?1.39:1.78))return;
    const [x,z]=at(t,o);
    if(trees.some(p=>hypot(p[0]-x,p[1]-z)<3.54))return;
    if(posts.some(([u,r])=>hypot(t-u,o-r)<1.99))return;
    if(t>489&&s<0)return;
    if(t<112&&o>8.25)return;
    if(t<92&&o< -7.27)return;
    if(well)avenueDetail(()=>treeWell(t,o,h));
    B.tree(x,z,h,kind);
    trees.push([x,z,h]);
  }
  for(let s of sides){
    for(let t=14.4+(s<0?1.3:0);t<522;t+=5.39){
      const u=t+(rand()-.5)*.29,side=s*((t<107?6.739:5.914)+(rand()-.5)*.186);
      const newTree=s<0?(abs(t-209.8)<1||abs(t-376.9)<1):(abs(t-278.4)<1||abs(t-451.1)<1);
      const age=rand(),h=t<107?16.66+2.59*age:newTree?11.197+1.897*age:19.54+4.98*age;
      plant(u,s,side,h,'redwood',true);
    }
    for(let t=14.4+(s<0?1.3:0)+5.39*18.5;t<516;t+=5.39){
      if(rand()<.055)continue;
      plant(t+rand()*.36,s,s*(9.574+rand()*.31),17.24+rand()*4.72);
    }
    if(s<0)for(let t=196.528;t<290.8;t+=5.39){
      plant(t,-1,-13.734+rand()*.161,17.456+rand()*3.75);
    }
    for(let t=125;t<482;t+=9.31+rand()*2.42){
      if(s>0&&t>271&&t<428)continue;
      const f=rand(),o=14.43+rand()*1.85,h=11.75+rand()*4.32;
      if(s<0&&t>182&&t<295){
        if(abs(t-257.9)>3.3)plant(t,s,-o-2.74,h+3.97);
      }else if(s<0&&t>=295&&t<467&&f>.22)plant(t,s,-o,h+3.53);
      else plant(t,s,s*o,h,f<.23?'pine':f<.55?'poplar':'decid');
    }
  }
  // Stagger the rear ranks to retain a view through to the stone table.
  for(let t=193.6;t<327;t+=5.17){
    if(abs(t-257.9)>3.68)plant(t,-1,-18.01+.336*cos(t),17.23+2.41*cos(5*t));
    if(t<290&&sin(t*2.13)>.04)plant(t+2.12,-1,-22.21+.752*sin(t),12.31+1.84*sin(t*3),'pine');
  }
  // Short groups on the outside of the southern bend, leaving the brighter
  // grass pockets between them. Steer clear of both the entrance and the
  // separate walk that curves toward it.
  for(let t=332.27;t<452;t+=5.254){
    if(cos(t*.171)<.21)continue;
    plant(t,-1,-15.13+.416*sin(t*.318),17.12+1.81*cos(.41*t));
    if(sin(t*.72)>-.36)plant(t+2.713,-1,-20.22+.929*cos(t*.29),10.953+sin(t*.87),'pine');
  }
  // School maintenance photos place the young junipers right inside the
  // iron fence. Locate them on the existing Lingshui fence line, beyond the
  // open understory. The clipped hedge already supplies the lower branches.
  avenueDetail(()=>{
    for(let u=278.82;u<549.57;u+=1.281){
      const {x,z,dx,dz}=lingshuiDrive(u,14.187+.068*sin(u*1.84));
      if(!B.free(x,z,.42)||isRoad(x,z,.42))continue;
      const q=B.frame(x,z,atan2(dx,dz),B.g(x,z));
      const h=2.208+.318*sin(u*1.91)+.153*cos(u*.233),r=.557+.055*sin(u*.535);
      const tip=[.075*sin(2*u),h,.094*cos(3*u)],base=[],middle=[];
      for(let j=0;j<8;j++){
        const a=u+PI*j*.25,swell=r*(1+.117*cos(4*a)),c=cos(a),s=sin(a);
        base.push([swell*c,.418+.143*sin(u+j),swell*s]);
        middle.push([.713*swell*c,h*(.588+.085*cos(u-j*2.31)),.713*swell*s]);
      }
      for(let j=0;j<8;j++){
        const k=(j+1)%8;
        q.face([base[j],middle[j],middle[k],base[k]],j%3?'#2e503b':'#3a573d','evergreen');
        q.face([middle[j],tip,middle[k]],(j+floor(u))%3?'#416647':'#365842','evergreen');
      }
    }
  });
  buildSouthThreshold(B);
}

// The limewashed street trees in front of the shop parade and along
// the campus fence share the same slotted iron cover and granite rim.
function lingshuiTreeWell(f){
  const point=(x,z,h)=>[x,f.g(x,z)+h,z];
  f.ground([[-.61,-.614],[.61,-.614],[.61,.614],[-.61,.614]],'gravel');
  // The four curb pieces are flush with the walk. Recess the inner
  // field instead of letting the pavers show through the iron on bends.
  for(const k of [-1,1]){
    f.beam(point(-.641,k*.594,.012),point(.641,k*.594,.012),.081,.078,'#bfbab0','granite');
    f.beam(point(k*.596,-.554,.012),point(k*.596,.554,.012),.081,.078,'#b5b2a7','granite');
  }
  const old=forcedLOD;
  try{
    forcedLOD=2;
    f.drape([point(-.56,-.56,.023),point(-.56,.56,.023),point(.56,.56,.023),point(.56,-.56,.023)],'#625242','bark');
    for(let i=0;i<4;i++){
      const q=f.frame(0,0,i*PI/2),v=(x,z,y)=>[x,q.g(x,z)+y,z];
      const strip=(a,b,y,col)=>{
        q.drape([v(.003-a,a,y),v(.003-b,b,y),v(b-.003,b,y),v(a-.003,a,y)],col,'metal');
      };
      strip(.262,.56,.031,'#3a3b38');
      // Each mitred casting has a broad outer shoulder, three narrow
      // slots and two short bridges through the ribs. Leave a bare root.
      for(let j=0;j<4;j++)strip(.262+.075*j,.316+.075*j,.039,j%2?'#81786d':'#92897c');
      for(const k of [-1,1])for(let j=0;j<3;j++){
        const x=k*.191,z=.316+j*.075,h=.039;
        q.drape([v(x-.019,z,h),v(x-.019,z+.021,h),v(x+.019,z+.021,h),v(x+.019,z,h)],'#776e63','metal');
      }
    }
  }finally{forcedLOD=old}
}

// 凌水路。Route geometry and stationing are shared with the passenger camera.
// Paint, granite edges and sidewalk cuts follow the existing terrain field.
function buildLingshui(B){
  const seed=randomSeed(4061022),white='#e5e4d7',amber='#e6b251';
  const side=[-1,1],end=689;
  // The two gate approaches share one carriageway. Its two traffic lanes
  // fit between the white margins. Everything beyond the granite is a walk.
  const asphalt=lingshuiWidth/2,curb=asphalt+.13,edge=lingshuiEdge,walk=6.86;
  const at=(s,r)=>{const {x,z}=lingshuiDrive(s,r);return [x,z]};
  function pt(s,r,h=0){const [x,z]=at(s,r);return [x,B.g(x,z)+h,z]}
  function frame(s,r=0,turn=0){
    const {x,z,dx,dz}=lingshuiDrive(s,r);
    return B.frame(x,z,atan2(dx,dz)+turn,B.g(x,z));
  }
  function split(a,b,pitch,fn){
    const n=Math.ceil((b-a)/pitch),d=(b-a)/n;
    for(let i=0;i<n;i++)fn(a+i*d,a+(i+1)*d,i);
  }
  function band(a,b,l,r,type){
    const p=[at(a,l)],q=[at(a,r)];
    split(a,b,1.81,(_,s)=>{p.push(at(s,l));q.push(at(s,r))});
    B.ground(p.concat(q.reverse()),type);
  }
  function paint(a,b,l,r,color=white,height=.003){
    if(l>r)[l,r]=[r,l];
    split(a,b,1.68,(s,t)=>B.drape([pt(s,l,height),pt(t,l,height),pt(t,r,height),pt(s,r,height)],color,'overprint'));
  }
  const curbCuts=[[4.98,10.18],[251.95,255.35],[559.23,562.46],[603.91,607.56]];
  const brickRuns=[[18.41,251.95],[255.35,584.5]];
  // Driveway gaps belong only to the built-up side. Keep the campus
  // pavement continuous and the tactile strip clear of parked cars.
  const drives=[[294,298.6],[341.4,346.7],[402.7,406.9],[431.8,436.1],[477.7,482.2],[519,524]];
  for(const k of side){
    const ranges=k===1?[[0,585.58],[601.48,end]]:[[5.17,end]];
    for(const [a,b] of ranges){
      band(a,b,(asphalt-.21)*k,12.686*k,'paving');
      // The warm long bricks follow the kerb. Preserve their colour in
      // the ground map beyond the last resolved row of joints.
      if(k===1&&a===0){
        for(const [u,v] of brickRuns)band(u,v,4.18,10.93,'sand');
      }else band(a,b,(curb+.1)*k,(curb+.51)*k,'path');
      split(a,b,1.465,(s,t,j)=>{
        const c=curbCuts.some(([u,v])=>s<v&&t>u)||k<0&&drives.some(([u,v])=>s<v&&t>u);
        const hue=['#aca999','#adaeaa','#b5b4ad','#bdbbae','#aeadab','#b4b1a7'][j%6];
        const h=c?-.062:.036;
        B.beam(pt(s+.007,curb*k,h),pt(t-.007,curb*k,h),.26,.148,hue,'granite');
      });
    }
  }
  // Overpaint the broad base tile, including its original tyre tracks.
  // Short traces keep detailPlan's 24 m tile repaints local on a long street.
  split(4.98,end,49,(a,b)=>{
    band(a,b,-asphalt,asphalt,'asphalt');
    const p=[at(a,0)];
    split(a,b,1.81,(_,s)=>p.push(at(s,0)));
    groundPaint.at(-1).lane={p:B.coords(p),w:2*asphalt};
  });
  // The gate drive joins at an acute angle. Leave its mouth open through
  // the curb and the tactile path, with the zebra on the uphill approach.
  // Both corners flare into the narrower road. The short lip at the
  // inside corner clears the turning car's right rear wheel.
  const shoulders=[
    [[585.58,curb],[587.12,4.27],[588.57,4.89],[589.93,5.98],[591.39,7.83],[594.48,13.58]],
    [[601.48,curb],[600.76,4.31],[600.28,5.04],[600.16,5.84],[600.42,6.74],[603.59,12.93]]
  ];
  B.ground([...shoulders[0],...shoulders[1].slice().reverse()].map(p=>at(...p)),'asphalt');
  for(const [i,rim] of shoulders.entries()){
    const path=rim.map(p=>at(...p)),back=rim.map(([s,r])=>at(s+(i?1:-1)*3.89,r+1.35));
    B.ground([...path,...back.reverse()],'paving');
    for(let j=1;j<rim.length;j++){
      const [s,r]=rim[j-1],[t,q]=rim[j];
      split(0,1,1.34/hypot(t-s,q-r),(a,b)=>{
        const lip=f=>pt(mix(s,t,f),mix(r,q,f),j>2?-.058:.036);
        B.beam(lip(a),lip(b),.24,.148,'#b6b4aa','stone');
      });
    }
  }
  split(257,end,7.61,(a,b)=>{
    const {x,z,dx,dz}=lingshuiDrive((a+b)*.5);
    B.clear(x,z,28.4,b-a+.91,atan2(dx,dz));
  });
  for(const [a,b] of [[11.14,250.95],[256.23,585.58],[609.33,end]])paint(a,b,-.075,.075,amber);
  for(const k of side){
    const stop=k>0?54.8:43.6;
    for(const [a,b] of [[13,stop-10],[stop+10,251.05],[256.18,585.58],[609.33,end]])
      paint(a,b,k*(edge-.055),k*(edge+.055));
    for(let i=0;i<6;i++)paint(stop-9.56+i*3.48,stop-7.78+i*3.48,k*(edge-.075),k*(edge+.075),amber);
    for(const s of k>0?[11.22,256.68,609.29]:[250.23,585.04])paint(s,s+.296,.103*k,k*(edge+.055));
  }
  for(const s of [253.65,605.76]){
    for(let i=-4;i<=4;i++)paint(s-1.607,s+1.607,.854*i-.212,.854*i+.212,'#efefdf',.004);
  }
  function arrow(s,k,turn=0){
    const a=(l,t)=>pt(s-k*t,k*(lingshuiLane+l),.004),poly=pts=>B.drape(pts.map(p=>a(...p)),white,'overprint');
    // At the pedestrian entrance the public road turns left. There is
    // no straight driving arrow pointing into the gate or the forecourt.
    if(s===19){
      poly([[-.126,-2.29],[-.126,.885],[.126,1.137],[.126,-2.29]]);
      poly([[-.126,.885],[-.921,.885],[-.921,1.137],[.126,1.137]]);
      poly([[-.681,.512],[-1.498,1.011],[-.681,1.51]]);
      return;
    }
    poly([[-.126,-2.29],[-.126,.806],[.126,.806],[.126,-2.29]]);
    poly([[-.514,.532],[0,2.2],[.514,.532]]);
    if(turn){
      poly([[0,-1.34],[turn*.914,-.683],[turn*.914,-.342],[0,-1.003]]);
      poly([[turn*.74,-1.03],[turn*1.415,-.425],[turn*.74,.016]]);
    }
  }
  for(const s of [19,82,187,281,433,617,681])arrow(s,1,s===617?1:0);
  for(const s of [111,243,350,513,578])arrow(s,-1,s===578?-1:0);
  function drain(s,k){
    const f=frame(s,(asphalt-.099)*k);
    // Let the slotted cover follow all four ground heights. The channel
    // extends below grade even where the two ends sit on different slopes.
    const cap=(z,w,d,h,col)=>{
      const p=(x,v)=>[x,f.g(x,v)+h,v];
      f.face([p(-w,z-d),p(-w,z+d),p(w,z+d),p(w,z-d)],col,'metal');
    };
    cap(0,.098,.377,.018,'#545855');
    cap(0,.078,.352,.021,'#343b3d');
    for(let i=-4;i<=4;i++)cap(.072*i,.081,.016,.024,i%2?'#767874':'#6a716e');
  }
  function nearby(draw){
    const old=forcedLOD;
    try{forcedLOD=2;draw()}finally{forcedLOD=old}
  }
  nearby(()=>{
    for(const k of side)for(let s=17.76+(k<0?6:0);s<end;s+=21.94){
      if(s>584&&s<610||curbCuts.some(([a,b])=>s>a-.6&&s<b+.6))continue;
      drain(s,k);
    }
  });
  // Signal, curb ramp and a small guide to the established inward turn.
  for(const k of side){
    const s=k>0?609.13:602.08,b=frame(s,4.96*k,k===1?0:PI);
    b.cyl(0,2.102,0,.058,.088,4.238,'#9ea5a7',8,'metal');
    b.block(0,0,.187,.186);
    b.box(0,3.57,.08,.463,1.249,.221,'#343b3f',0,'metal');
    for(let j=0;j<3;j++){
      const y=3.96-j*.384;
      b.oval(0,y,.197,.15,.15,.042,j===2?'#3d9e76':'#222d30','metal');
      b.box(0,y+.165,.242,.348,.038,.271,'#252b2f',0,'metal');
    }
  }
  const guide=frame(606.93,14.63,-.62);
  for(const x of [-.721,.721]){
    guide.cyl(x,1.904,0,.042,.056,3.818,'#a0a5a1',7,'metal');
    guide.block(x,0,.15,.15);
  }
  guide.box(0,3.184,.063,2.293,1.314,.124,'#e6ece6',0,'metal');
  guide.box(0,3.184,.132,2.222,1.243,.041,'#18517b',0,'metal');
  guide.sign(0,3.42,.187,2.011,.393,'大连理工大学',white);
  guide.sign(0,2.966,.189,1.461,.269,'南 门   ↑',white);
  // From the southern end of the shops to the stone-wall forecourt the
  // campus side is continuous. Small breaks without a connecting path in
  // the previous draft left floating pickets in the middle of the verge.
  const fence=[];
  for(let v=102.17;v<573.12;v+=3.646)fence.push(at(v,12.636));
  fence.push(at(573.12,12.636));
  westRail(B,[[-48.036,238.595],[-47.125,240.19],...fence],1.84,null,true);
  for(let j=0;j<fence.length-1;j++){
    const s=103.989+3.646*j;
    const [x,z]=at(s,13.861);
    if(B.free(x,z,.45)&&!isRoad(x,z,.32)){
      courtHedge(frame(s,13.86,PI/2),0,0,3.801,.782+.32*seed(),1.488);
    }
  }
  // Low roofs and paved aprons fill the gaps between the walk-ups on
  // the southwest side of the bend. Keep private units anonymous. These
  // short runs fit between the pre-existing service lanes and doorways.
  for(const [a,b,d] of [[249.6,274.6,29.5],[274.6,299.2,23.6],[299.2,347.5,23.2],[347.5,402.7,18.5],
    [402.7,463.3,23.7],[463.3,477.7,24.4],[477.7,527.3,27.7],[527.3,557.9,22.9]]){
    band(a,b,-12.65,-d,'path');
    band(a,b,-12.69,-min(d,18.37),'asphalt');
  }
  for(const [a,b] of drives){
    band(a,b,-4.18,-18.54,'path');
  }
  // Continuous walking line on the two sides. Take the station-side line
  // behind the shelter, clear of the benches, poles and bicycle parking.
  // Stop and crossing landings have a field of raised warning studs.
  // Walking southeast with the campus fence on the left, the grey
  // guide passes to the LEFT of the trees (01:40 through 06:12).
  // Change sides in the clear gaps, not through the tree castings.
  const tactile=(s,k)=>k<0?-(walk+1.73*smooth((s-34)/4)*(1-smooth((s-48.4)/4))):
    walk+2.05*smooth((s-98)/8)*(1-smooth((s-556)/18));
  function landing(s,k,length=3.04){
    const q=frame(s,4.564*k),top=(x,z,h)=>[x,q.g(x,z)+h,z];
    const h=length/2;
    q.ground([[-.296,-h],[.296,-h],[.296,h],[-.296,h]],'sand');
    const old=forcedLOD;
    try{
      forcedLOD=2;
      const n=Math.floor(length/.148);
      for(let j=0;j<n;j++)for(const x of [-.164,0,.164]){
        const z=(j-(n-1)*.5)*.148;
        q.face([top(x-.034,z-.029,.017),top(x-.034,z+.029,.017),
          top(x+.034,z+.029,.017),top(x+.034,z-.029,.017)],'#b4996f','flat');
      }
    }finally{forcedLOD=old}
  }
  for(const k of side){
    for(const [a,b] of k<0?[[7.484,end]]:[[7.484,587.36],[603.15,end]]){
      split(a,b,48,(s,t)=>{
        const pts=[at(s,tactile(s,k))];
        split(s,t,1.18,(_,u)=>pts.push(at(u,tactile(u,k))));
        B.path(pts,.354,k>0?'curb':'pinkwalk');
      });
    }
    for(const s of [7.484,253.65,605.76]){
      band(s-.175,s+.175,4.619*k,tactile(s,k),'pinkwalk');
      landing(s,k);
    }
    // Passenger doors are beside the signs, not directly in front of them.
    const stop=k>0?50.76:40.91;
    landing(stop,k,2.34);
    for(const s of [stop-1.41,stop+1.41]){
      paint(s-.048,s+.048,k*4.23,k*5.61,'#e2d7b1',.022);
    }
  }
  // At 01:30 and 03:49 on the walking route a run of long buff bricks
  // turns with the street. Keep the running bond continuous across a
  // change of grade. On the flat the whole width needs just two faces.
  function course(a,b,c,d,u,v,w,col,mat,k){
    // A change of crossfall can cancel out at the midpoint. Check
    // each quarter of both triangles, then clip the affected slabs
    // at the terrain seams so the brick stays below the tactile ribs.
    const breaks=(p,q,t)=>abs(mix(p[1],q[1],t)-.014-
      B.g(mix(p[0],q[0],t),mix(p[2],q[2],t)))>.0025;
    const points=k>0?[a,b,c,d]:[a,d,c,b];
    const uv=k>0?[[u,0],[v,0],[v,w],[u,w]]:[[u,0],[u,w],[v,w],[v,0]];
    for(const t of [.25,.5,.75]){
      if(breaks(a,b,t)||breaks(b,c,t)||breaks(c,d,t)||breaks(d,a,t)||breaks(a,c,t))
        return B.drape(points,col,mat,uv);
    }
    polygonFace(points,col,mat,uv);
  }
  function footway(a,b,k=1,pitch=2.42){
    const n=Math.ceil((b-a)/pitch),step=(b-a)/n;
    for(let i=0;i<n;i++){
      const s=a+i*step,t=s+step,u=2*(i%108),v=u+2;
      const m=tactile(s,k),p=tactile(t,k);
      const pair=(d,e=d)=>[pt(s,d,.014),pt(t,e,.014)];
      const tile=([a,b],[d,c],w,col,mat='walkBrick')=>course(a,b,c,d,u,v,w,col,mat,k);
      const outer=pair(m+.18*k,p+.18*k),inner=pair(m-.18*k,p-.18*k);
      if(k===1){
        // One uninterrupted buff running bond past the tree grates,
        // with a narrow band of pale concrete beside the curb.
        tile(pair(4.186),pair(4.552),1,'#bcb5a9','walkStone');
        tile(pair(4.552),inner,5,'#c6a577');
        tile(outer,pair(10.93),3,'#cfb38a');
      }else{
        // At the stop the tactile line sweeps behind the shelter.
        // Cut the pale upper course along that arc, leaving the original
        // steps, shop entrances and passenger door markings untouched.
        tile(pair(-4.186),pair(-5.841),2,'#c8ad85');
        tile(pair(-5.841),inner,3,'#baa995','walkStone');
        tile(outer,pair(-11.682),9,'#bdb1a3','walkStone');
        tile(pair(-11.682),pair(-12.109),1,'#a39786','walkStone');
      }
      tile(inner,outer,1,k>0?'#95958d':'#bda679','walkStone');
      for(const offset of [-.135,-.045,.045,.135]){
        // A beam between the two ends of a slope can float or sink
        // where the DEM changes diagonal. Use the same clipped surface
        // as the curb and keep narrow expansion joints at the slab ends.
        const rib=(f,w)=>pt(mix(s,t,f),mix(m,p,f)+offset+w,.027);
        const gap=.012/(t-s);
        B.drape([rib(gap,-.017),rib(1-gap,-.017),rib(1-gap,.017),rib(gap,.017)],
          k>0?'#b9b6aa':'#d1bd92','flat');
      }
    }
  }
  // Shallow paired service covers beside the smooth kerb ramps. Keep
  // every hatch outside the raised tactile line, with no new step.
  function hatch(s,x){
    const q=frame(s,x);
    function panel(x,z,w,d,h,c){
      const a=x-w*.5,b=x+w*.5,l=z-d*.5,r=z+d*.5;
      const v=(u,t)=>[u,q.g(u,t)+h,t];
      q.drape([v(a,l),v(a,r),v(b,r),v(b,l)],c,'metal');
    }
    panel(0,0,.784,1.513,.022,'#8b887e');
    panel(0,0,.721,1.451,.025,'#525651');
    for(const k of side){
      const z=k*.361;
      panel(0,z,.698,.699,.028,'#a19f95');
      panel(0,z,.619,.622,.031,'#787973');
      panel(0,z,.598,.598,.033,'#aba89c');
      for(const d of side){
        panel(d*.23,z,.041,.093,.036,'#51554f');
        for(let j=-2;j<=2;j++)panel(.073*j,z+d*.19,.011,.156,.036,'#7b7b73');
      }
    }
  }
  nearby(()=>{
    for(const [a,b] of brickRuns)footway(a,b);
    footway(11.21,34,-1);footway(34,38,-1,1);
    footway(38,48.4,-1);footway(48.4,52.4,-1,1);
    footway(52.4,89.38,-1);
    for(const s of [26.47,69.55,114.15,177.8,216.62,260.64,312.14,364.8,405.74,476.52,528.69])
      hatch(s,s<100?4.867:5.789);
    // The circular castings have pale square surrounds. Keep the
    // relief outside both the tactile strip and the neighboring tree pits.
    for(const s of [110.73,198.81,293.47,381.86,442.39,546.15]){
      const q=frame(s,6.177),p=(x,z,h)=>[x,q.g(x,z)+h,z];
      const ring=(r,h,c)=>q.drape(Array.from({length:24},(_,j)=>
        p(r*sin(j*PI/12),r*cos(j*PI/12),h)),c,'metal');
      q.drape([p(-.473,-.473,.022),p(-.473,.473,.022),p(.473,.473,.022),p(.473,-.473,.022)],'#aba69b','granite');
      ring(.373,.029,'#514d47');ring(.325,.036,'#756d60');
      for(let j=-3;j<=3;j++){
        const u=j*.067,w=sqrt(.283**2-u*u);
        q.drape([p(u-.012,-w,.043),p(u-.012,w,.043),p(u+.012,w,.043),p(u+.012,-w,.043)],'#4d4941','metal');
      }
    }
  });
  // A pale-blue cabinet set into the gap in the planting behind the
  // limewashed row. Its doors face the street (bus, 33:50).
  {
    const q=frame(170.92,11.619,-PI/2);
    q.block(0,0,1.148,.657);
    q.box(0,.077,0,1.182,.234,.707,'#989893',0,'granite');
    q.box(0,.947,0,1.128,1.541,.622,'#7697a3',0,'metal');
    q.box(0,1.739,0,1.196,.064,.679,'#a8c3c7',0,'metal');
    q.box(0,1.777,0,1.103,.019,.583,'#c0d2d1',0,'metal');
    for(const s of side){
      q.box(.279*s,.988,.318,.542,1.411,.026,s<0?'#95b7c5':'#9bbeca',0,'metal');
      nearby(()=>{
        for(const y of [.424,1.551])q.box(.542*s,y,.339,.019,.094,.023,'#708c93',0,'metal');
        for(let i=0;i<5;i++)q.box(.281*s,.376+.029*i,.337,.325,.012,.012,'#759499',0,'flat');
        q.box(.036*s,.969,.341,.031,.123,.025,'#445254',0,'metal');
      });
    }
    q.box(-.27,1.473,.336,.227,.102,.008,'#dfe4da',0,'white');
    q.box(-.27,1.506,.342,.224,.031,.006,'#54708a',0,'flat');
  }
  // The round-topped stone posts seen looking out of the southwest
  // entrance follow the bank-side radius. Keep the zebra landing clear.
  for(const s of [-1.41,.617,2.644,4.671,11.134,13.161]){
    const f=frame(s,4.63);
    f.block(0,0,.391,.391);
    f.cyl(0,.207,0,.191,.207,.474,'#bcbab0',10,'granite');
    f.oval(0,.431,0,.192,.137,.192,'#c7c5b8','granite',10);
    f.cyl(0,.054,0,.214,.218,.089,'#9f9f98',10,'granite');
  }
  // Worn cast-iron access covers, fitted to the grade at every point.
  // In particular, a horizontal cylinder would emerge on the downhill side.
  for(const [s,r] of [[28.8,2.96],[104.17,-.82],[176.54,2.91],[264.28,-2.98],
    [324.61,1.14],[412.89,-2.91],[486.86,.86],[563.89,-1.14]]){
    const q=frame(s,r),point=(x,z,h)=>[x,q.g(x,z)+h,z];
    for(const [radius,h,c] of [[.374,.014,'#4f5353'],[.319,.019,'#717577']]){
      q.face(Array.from({length:16},(_,i)=>point(radius*sin(i*PI/8),radius*cos(i*PI/8),h)),c,'metal');
    }
    for(let i=-3;i<=3;i++){
      const z=.069*i,w=Math.sqrt(.281**2-z*z);
      q.face([point(-w,z-.009,.024),point(-w,z+.009,.024),point(w,z+.009,.024),
        point(w,z-.009,.024)],'#454b4c','flat');
    }
  }
  // Blue crossing signs flank the bend. Set them on the approach side
  // of the kerb ramps and retain a clear walking path behind both posts.
  for(const k of side){
    const f=frame(253.65+4.74*k,k*5.025,k>0?0:PI);
    f.block(0,0,.22,.22);
    f.cyl(0,1.413,0,.049,.067,2.84,'#a9afaa',8,'metal');
    f.cyl(0,.126,0,.107,.143,.258,'#66747a',8,'metal');
    f.box(0,2.759,.068,.786,.786,.067,'#bec6c1',0,'metal');
    f.box(0,2.759,.108,.748,.748,.019,'#1c5986',0,'flat');
    f.face([[-.357,2.47,.12],[.357,2.47,.12],[0,3.078,.12]],'#f5f1df','flat');
    const ink='#253334';
    f.oval(.041,2.871,.137,.041,.041,.016,ink,'flat');
    for(const [x,y,u,v] of [[.027,2.824,-.031,2.693],[-.031,2.696,-.145,2.571],
      [-.031,2.696,.082,2.653],[.082,2.653,.117,2.565],[-.116,2.741,.018,2.808],[.018,2.808,.145,2.716]])
      f.beam([x,y,.137],[u,v,.137],.039,.026,ink,'flat');
    for(let j=-2;j<=2;j++)f.box(.098*j,2.529,.134,.062,.037,.015,ink,0,'flat');
    for(const y of [2.51,2.99])f.box(0,y,.002,.721,.052,.077,'#939c9b',0,'metal');
  }
  // The row of shops already has its own street furniture. Beyond the
  // bend, short beds break up the broad paving between tree wells and
  // roadside lamps. All access gaps are kept open towards the parked cars.
  const leaves=randomSeed(270811);
  for(const [k,a,b] of [[1,116,132],[1,149,168],[1,210,223],[1,269,282],[1,301,320],
    [1,331,349],[1,366,386],[1,396,414],[1,433,446],[1,458,478],[1,499,521],[1,530,544],
    [-1,271,289],[-1,304,317],[-1,356,367],[-1,388,399],[-1,415,426],[-1,451,470],
    [-1,490,503],[-1,529,546]]){
    // On the campus side the planting in the street footage hugs the
    // black rail. Leave the whole walk open between the roots and kerb.
    const inner=k>0?10.998:-4.69,outer=k>0?12.185:-5.877;
    band(a,b,inner,outer,'treewell');
    // The campus-side rock bed has a projecting dressed cap. Its
    // horizontal joints follow the slope and stop before each end return.
    const capped=k>0,top=capped?.144:.057;
    for(const r of [inner,outer]){
      const inset=capped?.086:.062;
      split(a+inset,b-inset,1.66,(u,v,i)=>{
        if(capped){
          B.beam(pt(u,r,.059),pt(v,r,.059),.164,.221,i%2?'#a9a599':'#afaca0','stone');
          B.beam(pt(u+.006,r,.213),pt(v-.006,r,.213),.191,.091,'#c8c4b8','granite');
        }else B.beam(pt(u+.008,r,.057),pt(v-.008,r,.057),.124,.188,'#b6b2a5','granite');
      });
    }
    for(const s of [a,b]){
      const endHeight=capped?.296:.188;
      B.beam(pt(s,inner,top),pt(s,outer,top),capped?.172:.124,endHeight,'#bcb8af','granite');
    }
    if(capped)split(a+.087,b-.087,2.41,(u,v)=>{
      B.drape([pt(u,inner+.079,.149),pt(v,inner+.079,.149),pt(v,outer-.079,.149),pt(u,outer-.079,.149)],
        '#795f41','bark');
    });
    split(a,b,1.18,(u,v,i)=>{
      const f=frame((u+v)/2,(inner+outer)*.5+k*(leaves()-.5)*.092);
      const top=.261+leaves()*.114,base=capped?.141:0;
      const color=i%4===1?'#57713f':i%4===3?'#5c753f':'#4a673b';
      // Bare soil and isolated low shoots near the shops, then a
      // more continuous yellow-green verge on the approach to South Gate.
      if(capped&&a<350){
        if((i+Math.floor(a))%3===0)return;
        courtClump(f,.06,base+top*.54,0,.364,top*.961,.487,color,'evergreen','twig');
        return;
      }
      courtClump(f,0,base+top*.73,0,.52,top,.691,color);
      if(i%4===1)courtClump(f,-k*.147,base+top*1.24,-.274,.301,.211,.387,'#557333');
    });
  }
  // The blue and pale roofs on the outside of the bend lie on two
  // levels. A short service drive goes behind the nearer row.
  band(248.7,271.3,-27.44,-46.1,'path');
  band(249.84,253.617,-12.688,-43.62,'asphalt');
  band(252.598,269.114,-39.41,-43.62,'asphalt');
  // A shallow change in grade is visible across the vehicle courts.
  // Register the parked bodies with the traffic modeller so the wheel
  // contacts, ambient shade and distance levels use the same fittings.
  const carPaint=['#dadcd7','#aeafb1','#505e6a','#ac4b3f','#e7e8de','#38404a','#c8c7bd','#e4e4dd'];
  const bays=[
    [298.94,8,[0,1,3,4,6]], [325.31,6,[0,2,3,4]],
    [378.16,4,[0,2]], [391.18,4,[1,3]], [406.95,9,[0,1,3,4,5,7,8]],
    [437.28,8,[0,1,2,3,6]], [482.61,7,[1,2,5]], [504.23,5,[0,1,3,4]]
  ],pitch=2.657;
  for(const [a,n,occupied] of bays){
    frame(a+n*pitch/2,-15.78).clear(0,0,5.96,n*pitch+.6);
    for(let i=0;i<=n;i++){
      const t=a+pitch*i;
      paint(t-.042,t+.042,-18.174,-13.17,'#dddacc');
    }
    paint(a,a+n*pitch,-13.164,-13.248,'#dddacc');
    for(let i=0;i<n;i++){
      const s=a+pitch*(i+.5);
      for(const k of side){
        const t=s+.61*k;
        B.beam(pt(t-.261,-13.574,.063),pt(t+.261,-13.574,.063),.144,.137,'#3f4444','metal');
        B.beam(pt(t-.107,-13.574,.128),pt(t+.107,-13.574,.128),.153,.027,'#e8b943','flat');
      }
      if(!occupied.includes(i))continue;
      const j=Math.floor(s*1.16),yaw=(j%4?PI*.5:-PI*.5)+sin(1.43*s)*.038;
      const car=frame(s+.09*cos(s),-15.795+.093*sin(s),yaw);
      if(!car.free(0,0,1.09)||!car.free(0,-1.57,1.08)||!car.free(0,1.57,1.08))continue;
      car.block(0,0,1.885,4.485);
      (B.courtCars||=[]).push({frame:car,color:carPaint[j%carPaint.length],suv:j%5===1});
    }
  }
  function lowFront(s,r,count,tone,roof,upper=null){
    const w=count*4.24,d=8.62,t=frame(s,-r,PI*.5);
    const h=3.63+count*.121,steel='#68747a',edge='#d3d0c3';
    const grade=min(...rectAt(0,-d/2,w,d).map(p=>t.g(...p)))-.18;
    t.clear(0,-d*.5,w+1.1,d+1.74);
    t.block(0,-d*.5,w,d);
    const u=w/2+.635;
    t.ground([[-u,-.49],[u,-.49],[u,2.58],[-u,2.58]],'path');
    t.box(0,(h+grade)/2,-d/2,w,h-grade,d,tone);
    t.box(0,(.39+grade)/2,-d/2,w+.056,.39-grade,d+.089,'#858582',0,'granite');
    t.box(0,h+.033,-d/2,w+.246,.195,d+.268,'#9c9f9d',0,'metal');
    t.box(0,h+.156,-d/2,w+.179,.105,d+.197,roof,0,'roof');
    // The street view at 03:49 shows two-storey frontages between the
    // lower shutters. The exact units are uncertain. Keep the mapped
    // footprint and the same parking bays, with no guessed trade names.
    if(upper){
      const room=t.frame(0,-.153,0,h+.175),back=d-.43;
      room.box(0,1.482,-back/2,w-.248,2.988,back,'#b6afa2');
      room.box(0,1.472,.042,w-.123,2.934,.158,upper,0,'metal');
      room.box(0,3.058,-back/2,w+.075,.178,back+.51,'#a9aba6',0,'roof');
      room.box(0,2.907,.123,w+.135,.131,.382,edge,0,'metal');
      for(const k of side){
        const end=room.frame(k*(w*.5-.098),-back/2,k*PI/2);
        end.facade([-back*.433,.177,0],[back*.433,.177,0],2.58,3,1,tone,0);
        end.box(-k*(back*.5-.491),1.467,.018,1.205,2.958,.111,upper,0,'metal');
      }
      for(let j=0;j<count;j++){
        const x=(j+.5)*4.24-w/2,q=room.frame(x,0);
        q.box(0,1.474,.161,2.988,1.738,.176,'#626e70',0,'metal');
        q.box(0,1.451,.244,2.852,1.606,.057,j%2?'#416175':'#526d76',0,'glass');
        q.box(0,.589,.233,3.168,.1,.466,'#cbc8ba',0,'granite');
        q.box(0,1.869,.291,2.891,.049,.073,edge,0,'metal');
        for(const k of side)q.box(k*.488,1.471,.281,.058,1.616,.091,edge,0,'metal');
        // A break in the coping separates the raised metal front from
        // the shallow awning, leaving the original door lamps visible.
        q.box(0,.164,.194,4.211,.313,.226,'#d4d0be',0,'metal');
        q.box(0,.071,.329,4.212,.041,.077,upper,0,'metal');
        for(const k of side)q.box(k*2.088,1.615,.121,.024,2.401,.043,'#766355',0,'metal');
      }
      const vent=room.frame(-w*.186,-1.621);
      vent.box(0,3.434,0,2.055,.617,1.212,'#9ba19c',0,'metal');
      vent.box(0,3.759,0,2.131,.042,1.306,'#d2d2c5',0,'metal');
      nearby(()=>{
        for(let i=0;i<6;i++)vent.box(0,3.28+i*.066,.611,1.891,.028,.055,'#555f60',0,'metal');
      });
    }
    for(const k of side){
      const end=t.frame(k*w/2,-d*.5,k*PI/2);
      end.box(0,h-.168,.02,d+.14,.232,.114,edge);
      end.box(0,h-.334,.023,d+.064,.06,.081,'#9b998e');
      for(let i=-1;i<=1;i++){
        end.box(i*2.396,2.371,.052,1.832,.951,.146,'#566265',0,'metal');
        end.box(i*2.396,2.371,.135,1.708,.825,.038,'#657e8a',0,'glass');
        end.box(i*2.396,1.866,.154,1.978,.091,.309,edge);
        for(let j=-1;j<=1;j++)end.box(i*2.396+j*.424,2.371,.168,.041,.838,.036,steel,0,'metal');
      }
    }
    for(let i=0;i<count;i++){
      const x=4.24*(i-(count-1)/2),q=t.frame(x,0,0,t.g(x,0));
      const shade=i%2?'#8c9393':'#858687',bar='#515e64';
      q.box(0,1.494,.076,3.893,3.13,.155,bar,0,'metal');
      if(i===0){
        // Two recessed panes, a side door and a shallow concrete sill.
        for(const [x,y,w,h] of [[-.628,1.796,2.322,1.683],[1.214,1.309,1.059,2.574]]){
          q.box(x,y,.165,w,h,.059,'#5c7880',0,'glass');
          q.box(x,2.211,.201,w,.045,.062,edge,0,'metal');
          q.box(x,1.375,.203,w,.072,.064,steel,0,'metal');
        }
        q.box(-.628,.91,.212,2.641,.096,.416,edge);
        q.box(-.628,.451,.146,2.446,.868,.10,tone);
        q.box(-.628,1.796,.213,.067,1.705,.062,edge,0,'metal');
        q.box(1.663,1.212,.263,.044,.446,.147,'#dedccf',0,'metal');
        q.box(-.601,2.869,.157,2.134,.043,.098,'#f8daab',0,'lit');
        q.light(-.534,2.791,.416,.624,'#f9d6a5');
        // A narrow transom, pull-out blind and latch hardware keep the
        // side entrance readable even when the adjacent shutters are down.
        q.box(-.643,2.667,.278,2.479,.126,.21,steel,0,'metal');
        const cloth=count===4?'#587e79':count===3?'#946353':'#536b80';
        q.face([[-1.842,2.682,.308],[-1.842,2.391,.888],[.556,2.391,.888],[.556,2.682,.308]],cloth,'flat');
        q.box(-.643,2.326,.878,2.398,.142,.049,cloth,0,'flat');
        q.box(-.643,2.309,.906,2.398,.028,.018,'#d5c9a7',0,'flat');
        for(const j of [-1,1]){
          const u=-.643+j*1.138;
          q.rod([u,2.177,.207],[u,2.385,.867],.023,edge,6);
          q.box(1.665,1.221+j*.187,.304,.061,.047,.12,steel,0,'metal');
        }
        q.box(1.187,1.801,.218,.38,.325,.017,'#d7d0b8',0,'flat');
        for(let j=0;j<4;j++)q.box(1.187,1.888-.058*j,.231,j===0?.191:.278,.021,.013,j===0?cloth:steel,0,'flat');
      }else{
        q.box(0,1.439,.144,3.655,2.932,.071,shade,0,'metal');
        for(let u=1;u<20;u++){
          const y=u*.145;
          q.face([[-1.819,y,.183],[1.819,y,.183],[1.819,y+.022,.183],[-1.819,y+.022,.183]],steel,'metal');
        }
        q.box(0,.053,.187,3.691,.126,.058,bar,0,'metal');
        for(const k of side){
          q.box(k*1.285,.876,.223,.289,.036,.091,edge,0,'metal');
          q.box(k*1.285,.813,.217,.373,.112,.049,bar,0,'metal');
        }
        q.box(0,.247,.226,.137,.194,.077,'#535d5b',0,'metal');
        q.box(0,.241,.268,.103,.088,.036,'#b59b60',0,'metal');
        for(const k of side)q.box(k*1.86,1.447,.168,.074,2.918,.147,'#a4aaa7',0,'metal');
      }
      q.box(0,3.077,.194,3.986,.311,.34,steel,0,'metal');
      const top=h+.123;
      t.box(x,top,-d*.5,.047,.19,d+.199,'#969b9b',0,'metal');
      t.box(x,h-.322,.117,4.22,.583,.238,roof,0,'metal');
      t.box(x,h-.037,.428,4.257,.098,1.121,roof,0,'metal');
      t.box(x,h-.111,.968,4.251,.089,.076,edge,0,'metal');
      const u=i===0?x-1.82:x+1.82;
      t.beam([u,h-.675,.147],[u,h-.077,.887],.047,.056,steel);
    }
    for(const k of side){
      const x=k*(w*.5-.119),q=t.frame(x,0,0,t.g(x,0));
      const top=h+t.y-q.y;
      q.cyl(0,top/2+.091,.145,.056,.056,top-.22,edge,6,'metal');
      q.rod([0,.214,.145],[0,.097,.331],.056,steel);
      for(const y of [.666,1.957,3.092])q.box(0,y,.097,.149,.051,.234,steel,0,'metal');
    }
  }
  lowFront(256.77,45.12,3,'#b3a48f','#5b7c92');
  lowFront(261.42,26.65,4,'#b7b8b3','#9b9d96');
  lowFront(286.21,21.31,3,'#b9b9ae','#a03e37','#aa4236');
  lowFront(471.44,21.62,3,'#c6bdab','#74828a','#8e745b');
  lowFront(537.42,23.44,4,'#c1b9ab','#465f78');
  lowFront(551.71,22.78,2,'#aca699','#7c817c');
  function treeAt(s,r,type,h){
    const [x,z]=at(s,r);
    if(r<0&&drives.some(([a,b])=>s>a-.9&&s<b+.9))return;
    if(r< -12&&r> -19.5&&bays.some(([a,n])=>s>a-.86&&s<a+n*pitch+.86))return;
    if(!B.free(x,z,.978)||planting.at(x,z).some(t=>hypot(x-t.x,z-t.z)<.192*(h+t.h)))return;
    // Way 641780209's 15 m map corridor includes paving. Test its
    // actual two lanes here, retaining the full clearance of side roads.
    if(roadHash.at(x,z).some(({rd,a,b})=>
        segD2(x,z,a,b)<((rd.id===641780209?asphalt:rd.w*.5)+.617)**2))return;
    // In the university flyover, both lanterns and the complete fan of
    // paving can be seen over the verge between the two parallel roads.
    if(r>0&&x>330&&x<375&&z<591){
      if(r>12)return;
      h=min(h,5.616+(z-579)*.166);
    }
    B.tree(x,z,h,type);
    if(abs(r)>10.5&&(r>0||s<250||s>558))return;
    lingshuiTreeWell(frame(s,r));
  }
  // The strip of tree crowns behind the roofs cuts diagonally across
  // the rise. Keep its gaps irregular and leave the side drives open.
  const bankSeed=randomSeed(20250606);
  for(let i=0;i<3;i++)for(let j=0;j<7;j++){
    const s=233.9+7.385*j+bankSeed()*3.64,r=-67.9-9.38*i-bankSeed()*5.24;
    const [x,z]=at(s,r);
    if(B.free(x,z,3.512)&&!isRoad(x,z,2.49))
      treeAt(s,r,bankSeed()<.24?'pine':'decid',8.25+bankSeed()*5.41);
  }
  function cityLamp(s,k){
    const b=frame(s,k*4.972);
    b.block(0,0,.208,.207);
    b.streetLight('city',-k*PI/2);
  }
  for(const k of side){
    for(let s=k>0?106.96:257.47;s<end;s+=31.448){
      if(!(s>554&&s<621))cityLamp(s,k);
    }
    for(let s=k>0?256.1:39.712;s<end;s+=7.139+seed()*1.138){
      if((s>556&&s<618)||(k<0&&s<54)||(k>0&&s>=619&&s<636))continue;
      const lateral=seed(),h=7.8+seed()*4.009;
      const r=k>0&&s<556?7.645+.13*lateral:k*(9.274+.288*lateral);
      // The hotel forecourt is an open row of parking bays, without
      // curbside trees. The opposite sidewalk remains shaded.
      if(k<0&&s>90.2&&s<144.66)continue;
      treeAt(s,r,s>262&&s<405?'poplar':'decid',h);
    }
    for(let s=257.1;s<end;s+=6.2+seed()*3.86){
      if(k>0&&s>548&&s<633)continue;
      treeAt(s,k*(16.6+3.339*seed()),seed()<.39?'poplar':'decid',9.417+seed()*5.318);
    }
  }
}

// The two drives flanking the school stone are visible together in the
// university's aerial sequence. They meet two different streets behind it.
function buildSouthThreshold(B){
  const f=B.frame(353.778,539.067,.0125,B.g(353.778,539.067));
  const rng=randomSeed(11021),pearl='#eeeade',dark='#38424a',gold='#e5b546',steel='#bcc5c2',blue='#175b90';
  const base=(x,z,a=0)=>f.frame(x,z,a,f.g(x,z));
  const pt=(x,z,h=.034)=>[x,f.g(x,z)+h,z];
  // Follow the actual mesh diagonals, including the crossfall in the
  // hotel car park. A level box there used to float at one end and
  // vanish into the opposite end of the bay. Keep paint off the curbs.
  function stripe(q,x0,z0,x1,z1,w,c,lift=.003){
    const u=x1-x0,v=z1-z0,t=w/(2*hypot(u,v));
    const edge=(x,z,k)=>{
      const a=x+k*t*v,b=z-k*t*u;
      return [a,q.g(a,b)+lift,b];
    };
    q.drape([edge(x0,z0,-1),edge(x1,z1,-1),edge(x1,z1,1),edge(x0,z0,1)],c,'overprint');
  }
  const west=B.frame(325.19,537.83,.5759,B.g(325.19,537.83));
  const east=B.frame(379.74,538.67,-.3346,B.g(379.74,538.67));
  west.clear(0,0,16.355,31.184);east.clear(0,-9.5,15.75,44.116);
  f.clear(0,9.311,46.154,26.6);
  f.clear(-.8,30.33,46.152,23.35);
  // Side wings of the fan wrap around the wooded slope. The main tile
  // design and curved outer kerb are in the wall's own coordinate frame.
  f.ground([[-23.7,-3.08],[-18.3,-4.92],[-14.17,-1.88],[-11.681,4.591],[-18.34,5.45]],'paving');
  f.ground([[21.89,-4.73],[17.88,-4.716],[14.071,-2.87],[11.723,4.616],[18.519,6.694]],'paving');
  west.path([[6.251,-26.14],[6.251,4.614],[7.285,9.265]],2.611,'paving');
  west.path([[-6.211,-29.476],[-6.211,8.364]],2.597,'paving');
  east.path([[-5.139,-30.067],[-5.139,5.678],[-6.181,8.924]],2.416,'paving');
  east.path([[5.112,-30.067],[5.112,10.448]],2.517,'paving');

  // The two vehicle aisles leave a narrow strip between their radius
  // masks. Complete the paved forecourt beneath the pedestrian openings
  // before placing the raised beds and the lines of the parking bays.
  B.ground([[325.81,468.84],[391.32,467.81],[391.62,474.41],[327.29,475.41]],'asphalt');
  B.path([[422.68,464.25],[414.29,467.1],[399.984,467.23],[384.635,466.978],[359.17,467.94],[325.78,468.24]],6.51,'asphalt');
  B.path([[372.677,467.618],[372.481,477.39]],5.973,'asphalt');
  // Follow the change in direction at the car park. The sidewalk on
  // the hotel side stops at each driveway, leaving a level crossing.
  const sideRoad=arrivalRoad([[379.74,538.67],[389.5,510.6],[423.3,461.6],[421,414.3]],[0,3.53,4.62,0]);
  const coord=(t,x=0)=>{const s=sideRoad(t,x);return [s.x,s.z]};
  const roadTop=(t,x,h)=>{const p=coord(t,x);return [p[0],B.g(...p)+h,p[1]]};
  for(const k of [-1,1]){
    for(const [a,b] of k>0?[[28.9,48.74],[57.921,79.968]]:[[28.9,54.047],[62.602,86.35]]){
      const line=[];
      for(let t=a;t<b;t+=1.685){
        const r=k*3.617,to=Math.min(b,t+1.679);
        B.beam(roadTop(t,r,.027),roadTop(to,r,.027),.216,.147,'#b6b2a4','stone');
        B.beam(roadTop(t,k*3.229,.026),roadTop(to,k*3.229,.026),.117,.013,pearl,'flat');
        line.push(coord(t,k*5.126));
      }
      line.push(coord(b,k*5.126));
      B.path(line,2.549,'paving');
    }
  }
  for(let t=23.99;t<83.5;t+=1.6){
    B.beam(roadTop(t,0,.035),roadTop(t+1.6,0,.035),.119,.014,gold,'flat');
  }
  // Use the street centreline as the datum for the passenger ride. The
  // wall has its own survey point, about eighteen metres north of it.
  const drive=[],outer=[],inner=[];
  // The passenger route stops before the turn. Continue along the
  // next vertices of way 33077852 to the southeast junction. Match
  // both the tangent and the normal of the original straight at 698.
  const join=entranceDrive(698);
  const onward=arrivalRoad([[join.x,join.z],[418,556.8],[436.9,568.7],[457.1,592.8]],[0,5.438,6.832,0]);
  const gateDrive=(s,r=0)=>s<698?entranceDrive(s,r):onward(s-698,r);
  function roadAt(s,d,h=0){
    const {x,z}=gateDrive(s,d);
    return [x,B.g(x,z)+h,z];
  }
  // The lane widens into a rounded forecourt, between two separate
  // driveways. Fit the outer granite to the curve used by fanPaving.
  const faceArc=x=>min(13.013,sqrt(max(0,25.63**2-x*x))-11.799);
  const wallFrame=B.frame(southStone.x,southStone.z,southStone.a);
  function northEdge(s){
    const p=entranceDrive(s),x=p.x-southStone.x;
    const dx=clamp(x,-17.667,17.667);
    const z=wallFrame.pt(dx,faceArc(dx))[1];
    return mix(max(3.74,p.z-z),3.787,smooth((abs(x)-17.43)/10.47));
  }
  const southEdge=s=>3.788+2.046*smooth((s-608.8)/13)*smooth((697.2-s)/19);
  for(let i=0;i<=146;i++){
    const s=583.4+i*.855;
    const {x,z}=gateDrive(s);drive.push([x,z]);
    const a=gateDrive(s,northEdge(s)),b=gateDrive(s,-southEdge(s));
    inner.push([a.x,a.z]);outer.push([b.x,b.z]);
  }
  B.path(drive,7.526,'asphalt');
  B.ground([...inner,...outer.reverse()],'asphalt');
  // The white bands cross the flared throat, on a diagonal to the
  // barrier. Follow the ground at all four corners, even in the turn.
  function stripes(q,x,z,n,dx,dz,u,v,c){
    const w=.226/hypot(u,v);
    for(let j=0;j<n;j++){
      const t=j-(n-1)/2;
      const corner=(a,b)=>{
        const X=x+t*dx+a*u+b*v*w,Z=z+t*dz+a*v-b*u*w;
        return [X,q.g(X,Z)+.004,Z];
      };
      q.drape([corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,1)],c,'overprint');
    }
  }
  // Join the side walks to the apron. The optional third coordinate
  // lowers the granite to 8 mm at each pedestrian landing.
  function edge(q,line,width){
    // Flush caps at the joins keep pavement out of the carriageway.
    const back=line.map(([x,z],j)=>{
      const [a,b]=line[max(0,j-1)],[u,v]=line[min(j+1,line.length-1)];
      const s=(line[j][3]??width)/hypot(u-a,v-b);
      return [x+s*(v-b),z-s*(u-a)];
    });
    q.ground([...line,...back.reverse()],'paving');
    for(let j=1;j<line.length;j++){
      const [x,z,h=0]=line[j-1],[u,v,k=0]=line[j],n=Math.ceil(hypot(u-x,v-z)/1.181);
      const lip=t=>{
        const X=mix(x,u,t),Z=mix(z,v,t);
        return [X,q.g(X,Z)+.038-.101*mix(h,k,t),Z];
      };
      for(let i=0;i<n;i++)q.beam(lip((i+.005)/n),lip((i+.995)/n),.216,.142,'#b3b2a7','stone');
    }
  }
  function mouth(q,l,r,join){
    edge(q,l,-2.123);edge(q,r,2.123);
    q.ground([...l,...join,...r.slice().reverse()],'asphalt');
  }
  // Wayback, local captures of 2025-06-06 and 2025-09-20. Keep the
  // island and humps in place. Only the two outside stone edges turn.
  mouth(west,
    [[-4.82,-16],[-4.82,-.455],[-5.012,.733],[-5.743,1.944],[-6.856,3.142,1],
     [-8.338,4.107,1],[-10.38,5.213,1],[-12.691,6.475,1],[-14.75,7.361],[-16.941,8.006],[-19.1,8.195]],
    [[4.82,-16],[4.82,.714],[4.933,2.163],[5.351,3.725],[6.083,5.153,1],
     [7.134,6.601,1],[8.786,8.714,1]],
    [[-11.104,9.506],[-5.193,10.219],[.627,10.041]]);
  mouth(east,
    [[-3.52,-16],[-3.52,-.21],[-3.821,.793],[-4.585,1.592,1],
     [-5.651,1.997,1],[-6.706,2.235,1],[-7.912,2.715,1]],
    [[3.52,-16],[3.52,.376],[3.69,1.818],[4.198,3.156,1],[4.969,4.422,1],
     [6.353,5.368,1],[7.561,5.682,1],[9.015,5.762,1],[11.286,5.427]],
    [[-4.153,5.226],[2.456,7.83],[6.175,7.38]]);
  for(let i=0;i<146;i++){
    const a=583.4+.855*i,b=a+.855,s=(a+b)*.5;
    for(const k of [-1,1]){
      if(k<0&&s<607.5||k>0&&(s<625.92||s>659.1&&s<676.595))continue;
      const edge=u=>k>0?northEdge(u):-southEdge(u);
      const lowered=k>0&&(s<631.775||s>652.01&&s<660)||s>650.46&&s<655.42||k<0&&s>630.67&&s<654.49;
      const rim=(u,h)=>roadAt(u,edge(u)+k*.08,h);
      B.beam(rim(a+.006,lowered?-.064:.028),rim(b-.006,lowered?-.064:.028),.224,.16,
        i%3?'#b7b3a8':'#aaa89e','stone');
      // Broken lane-edge strokes leave the photo area clear.
      if(s>623.2&&s<658.64&&i%7<4&&!(s>649.79&&s<655.75)){
        const p=entranceDrive(a,k*3.379),r=entranceDrive(b,k*3.379);
        stripe(B,p.x,p.z,r.x,r.z,.109,pearl);
      }
    }
  }
  for(let s=605.2;s<702.2;s+=6.374){
    if(s>615&&s<625||s>647&&s<666)continue;
    const p=gateDrive(s),r=gateDrive(s+3.234);
    stripe(B,p.x,p.z,r.x,r.z,.108,'#e5bc69');
  }
  // At the southeastern fork the northbound lane opens out on the
  // inside of the turn. Retain the tree line on the rounded corner.
  const forkRim=[[446.992,574.971],[450.073,578.645,1],[452.477,581.307,1],
    [454.333,583.267,1],[456.443,584.446],[458.596,584.098],[460.741,582.807],
    [462.878,581.059],[464.41,579.233],[465.422,576.829],[465.598,574.593],[464.238,559.47]];
  const forkNorth=[[479.32,559.47],[479.59,561.389],[480.02,562.331,1],
    [480.961,562.81,1],[482.06,562.771,1],[483.025,562.16],[487.29,558.534]];
  const forkEast=[[494.201,568.299],[486.399,575.029,1],[484.011,577.068,1],
    [482.513,578.541,1],[481.979,579.602],[482.323,581.27],[494.865,613.53]];
  const forkWest=[[474.249,620.623],[453.741,594.621],[449.972,590.12,1],
    [447.195,586.767,1,1.55],[441.222,579.801,0,1.55]];
  edge(B,forkRim,1.46);edge(B,forkNorth,1.46);
  edge(B,forkEast,1.395);edge(B,forkWest,2.648);
  B.ground([...forkRim,...forkNorth,...forkEast,...forkWest],'asphalt');
  stripes(B,450.242,584.603,7,.826,-.689,.961,1.108,'#d8d6ca');
  stripes(B,483.467,569.873,11,.319,1.049,1.337,-.856,'#d8d6ca');
  // Tapered painted refuge between the two branches of the fork.
  const tip=[459.719,592.389],a=[473.969,611.223],b=[477.006,607.983];
  const mark=(p,t)=>[mix(tip[0],p[0],t),mix(tip[1],p[1],t)];
  B.path([a,tip,b],.179,'white');
  for(let i=0;i<12;i++)B.path([mark(a,.16+i*.069),mark(b,.113+i*.069)],.334,'white');
  // The faded central crossing joins the fan to the eastern lantern.
  for(let i=0;i<15;i++){
    const z=5.869+i*.771;
    stripe(f,9.089,z,12.763,z,.373,'#dedbd0',.004);
  }
  for(const s of [632.58,648.67]){
    const r=entranceDrive(s,northEdge(s)-.267);
    const q=B.frame(r.x,r.z,-atan2(r.dz,r.dx),B.g(r.x,r.z));
    q.box(0,.017,0,.659,.026,.298,dark,0,'metal');
    for(let i=-4;i<5;i++)q.box(.068*i,.033,0,.024,.017,.265,steel,0,'metal');
  }

  // The two blue lanterns flank the empty, round-ended apron on the
  // south verge in both overhead surveys. Do not assume permanent buses.
  const pocket=[[-10.417,17.06],[-10.414,29.917],[-10.203,31.788],[-9.1,33.407],
    [-7.402,34.725],[-5.951,35.449],[-3.014,36.052],[2.808,36.089],[5.871,35.53],
    [8.342,34.51],[9.99,32.765],[10.676,30.715],[10.695,17.047]];
  f.ground(pocket,'paving');
  const innerPaving=pocket.map(([x,z])=>[x*.957,z<18?z:z-.382]);
  f.ground(innerPaving,'path');
  // A running bond over the existing level lay-by. The open end stays
  // flush for pedestrians. One narrow border follows the round end.
  const apronSurface=forcedLOD;
  try{
    forcedLOD=1;
    const paving=(points,colour,finish)=>polygonFace(points.map(([x,z])=>f.wp(pt(x,z,.018))),colour,finish,points);
    paving(innerPaving,'#bd957e','walkBrick');
    for(let j=1;j<pocket.length;j++)
      paving([pocket[j-1],pocket[j],innerPaving[j],innerPaving[j-1]],'#b6ac9b','walkStone');
  }finally{forcedLOD=apronSurface}
  for(let j=1;j<pocket.length;j++){
    const [x,z]=pocket[j-1],[a,b]=pocket[j];
    const n=Math.ceil(hypot(a-x,b-z)/1.172),v=t=>pt(mix(x,a,t/n),mix(z,b,t/n),.024);
    for(let i=0;i<n;i++)f.beam(v(i+.009),v(i+.991),.179,.142,'#beb9a8','stone');
  }
  // Footpaths in the triangle between the two roads. On the leaf-off
  // image a small second triangle closes under the eastern crowns.
  // The final few metres to the sidewalks are inferred under the canopy.
  const pathPts=[[364.351,563.388],[367.12,563.702],[370.744,564.187],[375.233,565.11],
    [379.204,566.289],[382.884,568.14],[386.385,570.596],[389.341,573.307],
    [392.013,576.471],[394.482,580.587],[396.7,585.766],[398.39,590.669],
    [399.32,594.08],[399.74,597.245],[400.02,600.2],[400.6,604.4],
    [400.95,608.04],[402.119,611.37]];
  const fork=[[392.013,576.471],[394.811,574.49],[399.096,571.431],[402.884,568.912],
    [408.254,565.975],[414.607,562.722],[415.405,561.87],[416.241,561.246]];
  const southeast=[[399.096,571.431],[406.941,584.282],[412.396,591.789],[419.819,601.991],
    [425.97,607.841],[429.46,609.34],[433.329,610.722],[437.786,612.984],
    [442.162,615.244],[443.586,618.62],[445.081,620.335],[448.782,623.01],
    [453.366,625.892],[456.021,628.195],[458.061,630.874],[460.344,634.759],
    [462.082,638.898],[463.507,643.26],[464.86,646.24],[467.665,648.24],
    [469.803,650.22],[471.594,652.587],[472.863,654.51]];
  const northLink=[[442.162,615.244],[442.021,611.232],[442.384,607.118],[443.154,603.88],
    [443.616,600.68],[443.863,597.676],[444.281,594.21],[445.163,591.22],
    [446.691,587.564]];
  const diagonal=[[425.97,607.841],[429.61,605.352],[432.507,603.639],[435.327,601.821],
    [438.013,598.971],[441.379,596.002],[444.281,594.21]];
  const walks=[pathPts,fork,southeast,northLink,diagonal];
  // Keep each junction fixed. Unit tangents avoid overshoot where the
  // distance between samples changes abruptly at a junction.
  const ribbons=walks.map(line=>{
    const tangents=line.map(([x,z],i)=>{
      const [x0,z0]=line[max(0,i-1)],[x1,z1]=line[min(line.length-1,i+1)];
      const a=atan2(z1-z0,x1-x0);
      return [cos(a),sin(a)];
    });
    const nodes=[line[0]];
    for(let i=1;i<line.length;i++){
      const [x,z]=line[i-1],[X,Z]=line[i],d=hypot(X-x,Z-z),n=Math.ceil(d/.781);
      const [a,b]=tangents[i-1],[u,v]=tangents[i];
      // Keep the existing roadside tree between the two approaches.
      const width=line===northLink&&i===line.length-1?1.812:2.416;
      B.clear((x+X)/2,(z+Z)/2,d+.648,width,-atan2(Z-z,X-x));
      for(let j=1;j<n;j++){
        const t=j/n,k=t*t*(3-2*t),m=t*(1-t)*d;
        nodes.push([mix(x,X,k)+m*mix(a,-u,t),mix(z,Z,k)+m*mix(b,-v,t)]);
      }
      nodes.push(line[i]);
    }
    // The permanent plan handles distant detail and keeps the meadow,
    // terrain and walking map in agreement. No added collision lips.
    B.path(nodes,1.619,'paving');
    return nodes;
  });
  // Chainage along the curved walk drives the surface. Use small
  // offsets where ribbons overlap. The path across the head of
  // each T passes through without a diagonal seam.
  const detailLevel=forcedLOD;
  try{
    forcedLOD=2;
    for(const [route,nodes] of ribbons.entries()){
      let station=0,edge;
      const h=[.034,.026,.018,.026,.010][route];
      for(let i=0;i<nodes.length;i++){
        const [x,z]=nodes[i],[u,v]=nodes[max(i-1,0)],[a,b]=nodes[min(nodes.length-1,i+1)];
        const phi=atan2(b-v,a-u),dx=-sin(phi),dz=cos(phi);
        const pair=[-.8095,.8095].map(w=>{
          const X=x+w*dx,Z=z+w*dz;
          return [X,B.g(X,Z)+h,Z];
        });
        if(edge){
          const s=station;station+=hypot(x-u,z-v);
          polygonFace([edge[0],edge[1],pair[1],pair[0]],'#b8b3a5','gardenWalk',
            [[-.8095,s],[.8095,s],[.8095,station],[-.8095,station]]);
        }
        edge=pair;
      }
    }
  }finally{forcedLOD=detailLevel}
  // In the overhead views a line of broad crowns follows each edge of
  // the triangular garden. The lighter centre stays open to the sky.
  for(const [x,z,h,k] of [
    [332.42,561.32,5.6],[335.14,563.43,6.4],[339.11,562.19,5.07],[337.268,566.153,5.87],
    [340.6,568.71,6.09,'pine'],[341.532,573.387,7.36],[345.2,576.301,6.71],
    [348.89,578.473,5.42],[353.579,576.919,4.734,'cherry'],[363.904,579.646,6.26],
    [369.089,579.163,5.41],[375.506,576.22,4.26],[378.866,585.28,7.49],
    [382.282,591.576,7.14],[385.216,560.64,6.77],[390.115,562.26,5.27],
    [395.065,560.631,6.21],[402.201,578.082,11.13],[405.89,569.73,9.23,'pine'],
    [414.86,572.52,14.59],[408.517,578.392,13.25],[415.839,578.46,13.36,'pine'],
    [417.449,584.653,12.36],[422.981,588.97,13.23],[421.472,594.753,10.421],
    [409.437,591.375,10.17],[406.083,595.594,9.29],[414.403,601.482,13.04],
    [419.285,607.639,13.57,'pine'],[426.638,615.496,11.746],[433.286,618.786,10.98],
    [436.922,580.871,11.18],[434.761,588.492,12.86],[441.379,599.983,10.24],
    [432.507,601.285,10.189],[439.901,609.293,6.46,'cherry'],[453.284,617.181,7.91],
    [462.622,622.454,6.478],[469.631,632.165,7.549],[460.488,629.622,6.65],
    [413.995,566.905,10.77],[422.48,568.571,14.145],[426.043,572.354,13.191],
    [431.26,577.91,13.61],[423.959,577.142,15.44],[421.346,580.42,14.95],
    [429.019,583.394,13.618],[430.821,588.161,12.086],[424.74,595.66,10.381],
    [426.86,600.69,11.842],[417.417,593.135,12.864],[421.359,599.218,11.186],
    [415.959,608.287,10.728],[411.693,604.713,11.578],[410.651,598.842,10.699],
    [405.647,601.466,11.182],[398.177,595.829,8.671],[393.649,596.4,6.499],
    [402.831,606.247,10.419],[397.418,604.041,8.888],[415.316,614.057,9.607],
    [421.39,615.403,12.758],[427.305,620.43,11.882],[431.396,625.984,9.748],
    [438.364,628.643,8.486],[442.821,632.952,8.975],[449.663,637.315,6.989],
    [456.712,641.321,8.677],[460.147,644.027,7.866],[466.994,644.661,6.513],
    [469.454,635.975,7.848],[473.013,640.072,7.416],[478.327,646.919,7.948],
    [476.361,651.731,7.514]
  ]){
    if(!B.free(x,z,.817)||isRoad(x,z,2.057))continue;
    if(walks.some(l=>l.some((p,j)=>j&&segD2(x,z,l[j-1],p)<1.799**2)))continue;
    if(planting.at(x,z).some(t=>hypot(x-t.x,z-t.z)<3.497))continue;
    B.tree(x,z,h,k||'decid');
  }
  // Low clumps at the denser tree groups. Leave the curved footpath
  // through the east side and both sight lines over the centre clear.
  for(const [x,z,n] of [[333.56,562.74,6],[338.56,564.41,8],[340.59,569.83,7],
    [361.8,577.96,5],[367.23,579.42,7],[378.9,585.71,6],[389.49,561.56,6]]){
    for(let i=0;i<n;i++){
      const a=i*2.418+x,l=.591+.242*i,u=x+cos(a)*l,v=z+sin(a)*l*.764;
      if(!B.free(u,v,.291)||isRoad(u,v,3.724)||
          walks.some(path=>path.some((p,j)=>j&&segD2(u,v,path[j-1],p)<1.77**2)))continue;
      const h=.344+.106*cos(v+i*1.371);
      courtClump(B,u,B.g(u,v)+h*.762,v,.916,h,.736,i%2?'#3f5f42':'#425e39','evergreen','boxwood');
    }
  }
  // Blue poles with diagonal white tape on the approach to the firs
  // (walk, 07:00). Both faces carry the same band over the same axle.
  // The hotel entrance beyond the wall retains its red and white boom.
  function barrier(branch,x,z,k,len,angle){
    const b=branch.frame(x,z,0,branch.g(x,z));
    const entry=branch===west;
    b.block(0,0,.371,.523);
    b.box(0,.112,0,.444,.25,.585,entry?'#403e39':'#858683',0,'stone');
    b.box(0,.718,0,.332,1.217,.485,entry?'#c1a580':'#b0b5ae',0,'metal');
    b.box(0,.703,.249,.295,1.097,.021,'#2c3234',0,'metal');
    b.box(0,1.365,0,.348,.108,.507,'#414847',0,'metal');
    // Match the visible status to the arm. Closed lanes have a stop bar,
    // only the raised western lane has a green chevron.
    b.box(0,.882,.263,.209,.142,.018,'#151e21',0,'metal');
    if(angle>.32){
      for(const s of [-1,1])b.beam([s*.068,.861,.278],[0,.923,.278],.025,.015,'#77efbd','lit');
    }else b.box(0,.887,.276,.141,.031,.009,'#ff6046',0,'lit');
    b.box(0,.984,.307,.255,.043,.148,dark,0,'metal');
    b.box(0,.433,.263,.259,.133,.017,'#276186',0,'metal');
    b.box(0,.507,.264,.262,.026,.019,'#e4b54f',0,'metal');
    for(const s of [-1,1]){
      const q=b.frame(0,0,s*PI/2);
      q.box(0,.763,.168,.379,.886,.017,entry?'#816748':'#939b97',0,'metal');
      q.box(0,.763,.181,.354,.849,.016,entry?'#bc9970':'#b4bbb6',0,'metal');
      for(let i=0;i<4;i++)q.box(0,.412+i*.048,.196,.256,.021,.027,'#5f6867',0,'metal');
      q.box(-.127,1.021,.202,.021,.103,.022,'#5b615e',0,'metal');
    }
    // Project the spindle beyond the cabinet. All lettering and tape
    // live on the visible side of the steel, clear of the contact face.
    b.rod([0,1.191,.239],[0,1.191,.318],.119,'#313d42',10);
    b.rod([0,1.191,.306],[0,1.191,.368],.099,'#8a938f',10);
    b.rod([0,1.191,.368],[0,1.191,.389],.062,'#455157',10);
    b.rod([0,1.191,.388],[0,1.191,.398],.029,'#c3c6bb',6);
    for(const i of [-1,1]){
      b.box(.149*i,.695,.256,.012,.829,.021,steel,0,'metal');
      for(const j of [-1,1])b.cyl(.191*i,.244,j*.219,.016,.022,.029,dark,6,'metal');
    }
    const end=(t,h=0)=>[k*(t*cos(angle)-h*sin(angle)),1.191+t*sin(angle)+h*cos(angle),.318];
    const span=len+.084;
    b.beam(end(.049),end(.263),.098,.148,'#75817f','metal');
    if(entry){
      b.continuous(()=>{
        b.beam(end(.246),end(span),.064,.106,'#235892','metal');
        for(const s of [-1,1]){
          const p=(x,y)=>[x,y,s*.294];
          for(const x of [-.21,.009])b.face([p(x,.016),p(x+.109,.016),p(x+.18,.233),p(x+.071,.233)],'#eab449','flat');
          const tape=(t,h)=>{
            const p=end(t+.81*h,h);
            p[2]+=s*.034;
            return p;
          };
          const pitch=(span-.385)/13;
          for(let i=0;i<13;i++){
            const l=.328+i*pitch,r=l+.39*pitch;
            b.face([tape(l,-.052),tape(r,-.052),tape(r,.052),tape(l,.052)],'#eeefe8','white');
          }
        }
      });
    }else{
      let last=.246;
      for(let i=1;i<=11;i+=2){
        const l=min(span,len*i/10+.084),r=min(span,l+len*.044);
        b.beam(end(last),end(l),.064,.106,'#e6e7df','metal');
        if(l<r)b.beam(end(l),end(r),.064,.106,'#b66956','metal');
        last=r;
      }
    }
    b.beam(end(.239,-.057),end(span,-.057),.058,.015,'#626460','flat');
    b.beam(end(span-.016),end(span+.011),.075,.128,dark,'metal');
    // Leave the unobstructed end of the raised arm walkable.
    const reach=angle<.32?span:.56/Math.tan(angle);
    b.block(k*reach*.5,.318,reach,.104);
  }
  barrier(west,-4.35,.191,1,4.11,0);
  barrier(west,4.35,.191,-1,4.08,.952);
  barrier(east,3.018,0,-1,6.142,.012);
  // Removable markers beside the cabinets, clear of the walking lines,
  // centre island and the two road lanes. Each rubber foot meets grade.
  for(const [branch,x,z] of [[west,-4.62,1.407],[west,4.669,1.774],[west,4.683,-1.411],[east,3.479,1.307]]){
    const q=branch.frame(x,z,.137*x,branch.g(x,z));
    if(!q.free(0,0,.243))continue;
    q.block(0,0,.324,.324);
    q.box(0,.029,0,.367,.067,.367,'#333638',0,'flat');
    q.cyl(0,.076,0,.171,.174,.046,'#4d4d45',8,'flat');
    const radius=h=>.147-h*.188;
    for(const [a,b,tape] of [[0,.152],[.152,.261,1],[.261,.386],[.386,.469,1],[.469,.591]]){
      q.cyl(0,.099+(a+b)/2,0,radius(b),radius(a),b-a,tape?'#edece0':'#d95735',9,tape?'white':'flat');
    }
    q.cyl(0,.691,0,.037,.038,.017,'#e8643e',8,'flat');
  }
  function speedBump(branch,z,width,x=0){
    const b=branch.frame(x,z,0,branch.g(x,z)),n=Math.ceil(width/.377);
    const section=[[-.154,.004],[-.111,.036],[-.042,.056],[.042,.056],[.111,.036],[.154,.004]];
    for(let j=0;j<n;j++){
      const u=(j+.5-n/2)*width/n,half=.5*width/n-.003,fill=j%2?'#303438':'#deb34d';
      const at=(s,[d,h])=>[u+s*half,h,d];
      for(let i=1;i<section.length;i++){
        const a=section[i-1],v=section[i];
        b.face([at(-1,a),at(-1,v),at(1,v),at(1,a)],fill,'flat');
      }
      for(const k of [-1,1]){
        b.face(section.map(p=>at(k,p)),fill,'flat');
        const x1=u+k*.088;
        b.face([[x1-.019,.058,-.015],[x1-.019,.058,.015],[x1+.019,.058,.015],[x1+.019,.058,-.015]],
          j%2?'#747876':'#675832','metal');
        b.face([[u-.041,.04,k*.107],[u+.041,.04,k*.107],[u+.041,.049,k*.078],[u-.041,.049,k*.078]],
          j%2?'#bbbbaf':'#f6d07a','flat');
      }
    }
    b.step(0,0,width,.294,.058);
  }
  speedBump(west,4.926,8.632);
  speedBump(east,3.989,3.098,1.617);
  speedBump(east,-2.194,3.078,-1.623);
  const cream='#e2dfd4';
  // Narrow tapered traffic island with a hinged centre divider.
  const spine=west.frame(0,-2.056,0,west.g(0,-2.056));
  spine.block(0,0,.318,5.69);
  spine.box(0,.042,0,.338,.181,5.687,'#98958c');
  for(let j=0;j<3;j++){
    const t=2.197-1.376*j;
    spine.box(0,.555,t,.074,.865,.083,'#91a7ac',0,'metal');
    spine.box(0,1.013,t,.096,.065,.103,cream,0,'metal');
    spine.box(0,.811,t,.086,.104,.096,'#416386',0,'metal');
  }
  // Two framed panels on the narrow refuge. The top rails and the
  // fan-shaped braces share the exact centres of the upright sockets.
  for(const h of [.264,.955])spine.box(0,h,.821,.056,.061,2.752,cream,0,'metal');
  for(let j=0;j<2;j++){
    const mid=1.509-1.376*j;
    for(const s of [-1,1]){
      spine.beam([0,.288,mid],[0,.943,mid+.658*s],.039,.039,cream);
      spine.beam([0,.288,mid],[0,.579,mid+.658*s],.036,.035,cream);
      for(let i=1;i<=3;i++){
        const rise=i*.071;
        spine.box(0,.287+rise*.5,mid+s*.16*i,.028,rise,.025,cream,0,'metal');
      }
    }
    spine.box(0,.61,mid,.046,.648,.052,cream,0,'metal');
  }
  // The low centre booth in the 07:00 walk has a projecting silver
  // fascia, a dark ribbon of glazing and a white rail up to the sill.
  // Fit its base between the two lanes, behind the raised boom.
  const booth=west.frame(0,-3.705,0,west.g(0,-3.705));
  booth.block(0,0,1.514,2.15);
  booth.box(0,.081,0,1.617,.235,2.256,'#99988f',0,'granite');
  booth.box(0,.634,0,1.494,.909,2.111,'#b9b5a7',0,'metal');
  booth.box(0,1.081,0,1.593,.076,2.209,'#8c8f87',0,'metal');
  booth.box(0,1.693,0,1.426,1.184,2.06,'#405464',0,'glass');
  booth.box(0,2.219,0,1.687,.114,2.288,'#777f81',0,'metal');
  booth.box(0,2.524,0,1.649,.517,2.222,'#c7c4b8',0,'metal');
  booth.box(0,2.794,0,1.797,.074,2.379,'#ebe9dd',0,'metal');
  booth.box(0,2.839,0,1.59,.028,2.16,'#969997',0,'roof');
  for(const side of [-1,1]){
    const face=booth.frame(0,0,side>0?0:PI);
    for(const x of [-.724,.724])face.box(x,1.641,1.03,.082,1.094,.083,cream,0,'metal');
    face.box(0,1.946,1.034,1.416,.036,.049,'#828f91',0,'metal');
    face.box(.208,1.522,1.034,.029,.858,.049,'#7d8a89',0,'metal');
    face.box(0,2.394,1.109,1.646,.019,.028,'#82857f',0,'metal');
    face.box(0,2.174,1.137,1.408,.037,.081,'#f9f1db',0,'lit');
    const end=booth.frame(0,0,side*PI/2);
    end.box(0,1.946,.717,2.064,.036,.054,'#858c86',0,'metal');
    end.box(.17,1.64,.727,.05,1.113,.076,cream,0,'metal');
    end.box(0,2.394,.822,2.206,.019,.029,'#82857f',0,'metal');
    end.box(0,.637,.749,1.992,.743,.01,'#a6a59f',0,'metal');
    end.box(0,.637,.758,1.934,.701,.015,'#c4c0b2',0,'metal');
    for(let j=0;j<3;j++)end.box(.687,.405+j*.04,.772,.381,.016,.018,'#767872',0,'metal');
  }
  // Return the cover over the pedestrian path on the wooded side. The
  // new pier stands outside the full width of the walk to the firs.
  const post=west.frame(-7.562,-3.015,0,west.g(-7.562,-3.015));
  post.block(0,0,.847,.954);
  post.box(0,.124,0,.899,.284,1.051,'#919087',0,'granite');
  post.box(0,1.525,0,.819,2.583,.931,'#8e8e86',0,'metal');
  for(let i=0;i<4;i++)post.box(0,.568+i*.619,0,.838,.606,.963,'#c5c3b7',0,'granite');
  post.box(0,2.863,0,.978,.181,1.181,cream,0,'granite');
  post.box(0,3.043,0,.847,.196,1.035,'#cccabf',0,'granite');
  post.box(0,3.178,0,1.058,.094,1.231,pearl,0,'metal');
  for(const k of [-1,1]){
    const roof=(x,z)=>[x,3.221+(.537-abs(x))*.228,z];
    post.face([roof(0,-.631),roof(0,.631),roof(k*.537,.631),roof(k*.537,-.631)],'#b1b5ac','metal');
    post.face([roof(-.537,k*.631),roof(.537,k*.631),roof(0,k*.631)],'#b9b9b0','metal');
  }
  for(const x of [-4.546,4.546]){
    const b=west.frame(x,-3.015,0,west.g(x,-3.015));
    b.block(0,0,.503,.687);
    b.box(0,.215,0,.561,.448,.727,'#a6a79f');
    b.box(0,1.068,0,.417,1.485,.465,'#585e5c',0,'metal');
    b.box(0,1.144,.243,.348,.974,.035,'#273036',0,'metal');
    b.box(0,.584,.252,.383,.227,.036,'#275988',0,'metal');
    b.box(0,.482,.272,.374,.032,.021,'#e2a346',0,'metal');
    b.box(0,1.399,.273,.299,.182,.036,'#152126',0,'metal');
    b.rod([-.074,1.399,.288],[-.074,1.399,.314],.064,steel,10);
    b.rod([-.074,1.399,.312],[-.074,1.399,.335],.051,'#102537',10,'glass');
    b.box(.079,1.401,.294,.104,.067,.012,'#f1e2c6',0,'lit');
    b.box(0,1.137,.27,.273,.219,.03,'#466879',0,'glass');
    for(let i=0;i<3;i++)b.box(0,.843+i*.042,.267,.224,.015,.01,'#718283',0,'metal');
    for(const k of [-1,1]){
      b.box(.206*k,1.111,0,.027,1.364,.432,'#3f6b81',0,'metal');
      b.box(.223*k,1.247,0,.022,1.097,.284,'#de9f35',0,'metal');
    }
    b.box(0,2.02,-.114,.082,1.416,.105,steel,0,'metal');
    const extension=x<0?2.783:0;
    b.box(-extension/2,2.802,-.029,1.211+extension,.129,1.741,'#aeb9b7',0,'metal');
    b.box(-extension/2,2.733,-.062,1.093+extension,.024,1.628,'#dee0d8',0,'metal');
    b.box(-extension/2,2.757,.835,1.229+extension,.153,.061,x<0?cream:'#335e80',0,'metal');
    b.box(-extension/2,2.771,.869,1.183+extension,.035,.023,x<0?'#f0f1e4':'#dfb156',0,'metal');
    b.box(0,2.702,.593,.964,.048,.108,'#ffefca',0,'lit');
    b.light(0,2.656,.607,.895,'#ffeac4');
    for(const k of [-1,1])b.beam([0,2.349,-.153],[k*.44,2.723,.137],.034,.045,steel);
  }
  for(const i of [-1,1]){
    // Stop the paint at the leading lip of the rubber strip.
    stripe(west,i*.203,-.408,i*.203,4.758,.088,cream);
    stripe(west,i*4.229,-3.708,i*4.229,4.758,.118,cream);
    stripe(west,i*.203,-.408,i*.936,-2.612,.088,cream);
    stripe(west,i*.936,-2.612,i*.963,-12.819,.088,cream);
  }
  for(let j=0;j<7;j++){
    const z=-5.011-1.106*j,w=.886;
    stripe(west,-w,z,w,z-.331,.121,cream);
  }
  stripe(east,0,-24.005,0,5.137,.124,'#e0b86f');
  for(const [q,x,z] of [[east,-1.607,2.498],[west,-2.265,2.573]]){
    // Flush, mitred paint follows the grade around both yield triangles.
    const point=(u,v)=>[x+u,q.g(x+u,z+v)+.003,z+v];
    const outer=[point(-.674,.704),point(.674,.704),point(0,-1.333)];
    const inner=[point(-.507,.581),point(.507,.581),point(0,-.941)];
    for(let i=0;i<3;i++){
      const k=(i+1)%3;
      q.drape([outer[i],outer[k],inner[k],inner[i]],cream,'overprint');
    }
    for(let j=-2;j<=2;j++){
      const u=j*.636;
      q.drape([point(u-.21,1.387),point(u-.21,1.553),point(u+.21,1.553),point(u+.21,1.387)],cream,'overprint');
    }
  }
  stripes(west,.252,9.281,19,1.021,.341,-.146,1.391,'#dbd8cc');
  stripes(east,-3.176,6.952,14,1.077,-.186,-.211,1.381,'#d1cfc3');
  // The booth-side blue board carries two circular traffic symbols.
  const panel=west.frame(4.97,-13.434,0,west.g(4.97,-13.434));
  panel.block(0,0,.141,.142);
  panel.cyl(0,1.496,0,.052,.072,3.1,steel,8,'metal');
  panel.box(0,2.713,0,1.661,.936,.062,'#205283',0,'metal');
  for(const k of [-1,1]){
    panel.oval(k*.384,2.831,.034,.316,.316,.02,pearl,'flat');
    panel.oval(k*.384,2.831,.058,.281,.281,.021,k<0?'#aa433d':'#205e9b','flat');
    panel.oval(k*.384,2.831,.069,.237,.237,.02,pearl,'flat');
    if(k>0)panel.beam([.192,3.014,.099],[.566,2.621,.099],.041,.039,blue);
    panel.box(k*.384,2.388,.041,.48,.061,.019,'#cad3d2',0,'flat');
  }
  function slimRail(b,x,a,c,h,col){
    const n=Math.ceil((c-a)/1.728),s=(c-a)/n;
    b.block(x,(a+c)*.5,.085,c-a);
    for(let j=0;j<=n;j++){
      const z=a+s*j;
      b.box(x,h*.496,z,.071,h+.109,.075,col,0,'metal');
      b.box(x,h+.067,z,.086,.05,.091,'#969d99',0,'metal');
      if(j<n)for(let k=1;k<=8;k++)b.box(x,h*.514,z+s*k/9,.023,h-.211,.021,col,0,'metal');
    }
    for(const y of [.192,h-.074])b.box(x,y,(a+c)*.5,.051,.055,c-a,col,0,'metal');
  }
  slimRail(east,-3.826,-12.49,-.517,1.041,'#939c9c');
  slimRail(east,6.667,-14.68,1.311,1.427,'#3a4548');
  slimRail(west,7.481,-15.36,-2.538,1.296,'#3c4848');
  for(const s of [-1,1]){
    const x=s*13.496,z=18.44,b=base(x,z);
    b.block(0,0,.438,.448);
    b.cyl(0,3.862,0,.091,.151,7.724,'#d7dcd9',10,'metal');
    b.cyl(0,.431,0,.154,.264,.891,'#3a6686',10,'metal');
    b.cyl(0,.029,0,.281,.288,.071,'#254860',10,'metal');
    b.cyl(0,.122,0,.253,.264,.033,'#2b5570',10,'metal');
    b.cyl(0,.855,0,.17,.176,.047,blue,10,'metal');
    b.cyl(0,.889,0,.153,.163,.021,steel,10,'metal');
    for(const k of [-1,1])for(const u of [-1,1]){
      b.box(.179*k,.073,.179*u,.038,.026,.038,'#748b93',0,'metal');
    }
    b.cyl(0,7.284,0,.416,.177,1.921,'#216b96',14,'metal');
    for(let i=0;i<8;i++){
      const q=b.frame(0,0,i*PI/4);
      q.rod([0,6.362,.182],[0,8.18,.443],.029,'#2b4f7b',7);
      q.rod([0,8.03,.437],[0,8.223,.839],.071,blue,7);
      q.rod([0,8.203,.827],[0,8.689+.057*(i%2),.998],.043,'#1c5378',7);
      q.oval(0,8.769+.098*(i%2),.998,.179,.261,.179,'#ffefcc','lit',10);
    }
    b.cyl(0,8.257,0,.619,.327,.26,'#4687b4',12,'metal');
    b.oval(0,8.69,0,.221,.355,.221,'#fff0c7','lit');
    b.light(0,8.668,0,2.867);
  }
  // Service walk below the five-storey wing. In the view facing the
  // entrance the hotel parking continues under the right-hand glass tower.
  B.ground([[301.41,460.016],[330.6,459.92],[329.4,465.473],[300.418,465.246]],'squaretile');
  B.path([[300.711,463.073],[302.556,466.934],[326.096,468.235]],4.021,'path');
  B.ground([[391.366,454.082],[414.281,453.616],[414.822,463.797],[392.165,464.417]],'asphalt');
  f.ground([[38.023,-83.469],[59.812,-83.504],[59.783,-79.129],[38.365,-78.824]],'asphalt');
  for(let j=0;j<7;j++){
    const x=41.342+2.689*j,z=-79.587;
    stripe(f,x-1.344,z-2.75,x-1.344,z+2.8,.072,pearl);
    stripe(f,x-1.344,z-2.786,x+1.344,z-2.786,.064,pearl);
    if(j===6)stripe(f,x+1.344,z-2.75,x+1.344,z+2.8,.072,pearl);
    if(j===2||j===4)continue;
    const q=base(x,z,j===0||j===5?0:PI);
    (B.carPorts??=[]).push({x:q.x,z:q.z,a:q.a,tag:'会议中心东侧'});
  }
  // The north side of the entrance is a loop. A cross-drive, not a
  // car park, separates the wooded stone backdrop from the flag island.
  const cross=[[316.36,507.334],[322.959,506.753],[330.224,506.131],[344.611,505.966],
    [360.148,505.651],[372.61,505.524],[382.673,505.381],[392.886,505.222]];
  const lip=[[328.75,484.563],[379.635,483.965],[371.714,501.301],
    [340.492,501.668],[337.64,500.982],[335.476,499.473]];
  const bay=[[318.887,474.762],[386.101,473.856],[385.43,483.92],[325.628,484.86]];
  // The parking row is behind the planted island as seen from the gate.
  B.ground(bay,'asphalt');
  B.ground([[325.66,484.539],[391.489,483.713],[387.729,502.014],[337.518,502.209]],'paving');
  B.ground(lip,'lawn');
  B.path([[325.81,484.997],[335.963,500.383],[342.292,505.091]],6.811,'asphalt');
  B.path([[327.11,476.108],[392.815,475.122]],6.283,'asphalt');
  B.path([[391.811,474.123],[381.143,492.604],[374.373,505.431]],6.835,'asphalt');
  B.path(cross,7.32,'asphalt');
  B.clear(356.827,505.927,78.342,8.532,.013);
  const kerb=(a,b,spacing=1.102)=>{
    const n=Math.ceil(hypot(b[0]-a[0],b[1]-a[1])/spacing);
    const v=t=>{
      const x=mix(a[0],b[0],t),z=mix(a[1],b[1],t);
      return [x,B.g(x,z)+.035,z];
    };
    for(let i=0;i<n;i++)B.beam(v((i+.005)/n),v((i+.995)/n),.174,.139,'#b5b0a1','stone');
  };
  for(let i=0;i<lip.length;i++)kerb(lip[i],lip[(i+1)%lip.length]);
  // The cross-drive carries west-pointing arrows, visible at each opening.
  for(const x of [344.112,361.162,378.838]){
    const a=B.frame(x,505.856-.017*(x-345),.015,B.g(x,506));
    stripe(a,-.574,0,1.63,0,.199,'#dedcd1');
    a.drape([[-1.652,0],[-.574,-.538],[-.574,.538]].map(([x,z])=>[x,a.g(x,z)+.003,z]),
      '#dedcd1','overprint');
  }
  // Pale walkway to the three flags; retaining the three levels lets a
  // visitor step onto the low plinth without being caught by the curb.
  B.ground([[350.642,483.804],[362.92,483.819],[362.992,496.883],[350.721,497.007]],'squaretile');
  for(const [x,z,h,k] of [
    [336.585,488.618,6.738,'pine'],[341.915,491.373,5.851,'decid'],
    [344.12,496.575,6.188,'cherry'],[349.008,497.224,5.764,'decid'],
    [365.791,495.156,5.912,'cherry'],[370.043,493.765,5.803,'decid'],
    [374.694,486.285,7.523,'pine']
  ])B.tree(x,z,h,k);
  for(const side of [-1,1]){
    const x=side<0?341.871:369.604;
    for(let j=0;j<13;j++){
      const u=x+(j-6)*.622,v=489.216+side*1.031*sin(j*.485)+.881*cos(j*.614);
      if(!B.free(u,v,.493))continue;
      courtClump(B,u,B.g(u,v)+.333,v,.513,.443,.657,j%3?'#486236':'#587139','evergreen','boxwood');
    }
  }
  for(let i=0;i<22;i++){
    const q=B.frame(324.61+i*2.671,481.915-i*.036,.013,B.g(325,482));
    stripe(q,-1.328,-2.514,-1.328,2.551,.076,cream);
    stripe(q,-1.329,-2.551,1.329,-2.551,.073,cream);
    if(i===21)stripe(q,1.33,-2.514,1.33,2.551,.076,cream);
    if(i===1||i===6||i===10||i===11||i===13||i===17)continue;
    (B.carPorts??=[]).push({x:q.x,z:q.z,a:q.a+(i%3?PI:0),tag:'国际会议中心停车场'});
  }
  // East overflow bays face the side drive instead of blocking the flags.
  B.ground([[383.33,478.926],[400.181,478.717],[393.239,493.62],[377.874,493.542]],'asphalt');
  for(const x of [382.975,385.691,388.407,391.123]){
    const p=B.frame(x,487.425,.012,B.g(x,487.425));
    for(const s of [-1,1])stripe(p,s*1.346,-2.48,s*1.346,2.51,.056,pearl);
    stripe(p,-1.345,-2.513,1.345,-2.513,.061,pearl);
    (B.carPorts??=[]).push({x:p.x,z:p.z,a:p.a+PI,tag:'会议中心东侧'});
  }
  // A low clipped border in the photographs keeps both entrance signs
  // readable across the car park. Leave gaps for the paths and driveway.
  for(let i=0;i<8;i++){
    const x=-13.993+i*6.931,h=6.39+rng()*1.932;
    if(i===0||i===7)f.tree(x,-65.355,h,'decid');
    if(i===4||i===5)continue;
    // The forecourt drops towards the parked cars. The clipped row
    // and the round shrubs grow from the same raised strip. Leave the
    // central break open between the drive, flag terrace and front steps.
    const bed=base(x,-63.921);
    const rim=[[-3.296,-1.292],[-3.118,-1.546],[3.118,-1.546],[3.296,-1.292],
      [3.296,1.381],[3.069,1.654],[-3.069,1.654],[-3.296,1.381]];
    const onBed=([u,v],lift)=>[u,bed.g(u,v)+lift,v];
    bed.ground(rim,'treewell');
    bed.drape(rim.map(p=>onBed(p,.041)),'#645849','bark');
    for(let i=0;i<rim.length;i++){
      const [u,v]=rim[i],[a,b]=rim[(i+1)%rim.length];
      const n=Math.ceil(hypot(a-u,b-v)/1.62);
      const edge=t=>onBed([mix(u,a,t/n),mix(v,b,t/n)],.034);
      for(let j=0;j<n;j++)bed.beam(edge(j+.006),edge(j+.994),.114,.166,'#b6b2a6','granite');
    }
    courtHedge(f,x,-63.076,6.378,.764,1.445);
    for(let j=-1;j<=1;j++){
      const q=base(x+1.948*j,-64.733+.146*sin(2*i+j));
      const height=.524+.063*cos(i+3*j);
      courtClump(q,0,height,0,.703,height+.089,.707,
        j===0?'#647c35':'#476827','evergreen','boxwood');
    }
  }
  for(const x of [-9.218,10.383,31.683]){
    const q=base(x,-65.457);
    q.block(0,0,.252,.248);
    q.cyl(0,1.964,0,.104,.118,3.928,'#927055',10,'metal');
    for(let i=0;i<8;i++)q.cyl(0,.319+i*.454,0,.129,.132,.069,'#73503e',10,'metal');
    // Split, curved shades in front of the hotel. The rim, translucent
    // lower panel and dark spine share the same profile on both halves.
    for(const k of [-1,1]){
      const point=(t,z,d=0)=>[k*(.008+.543*t),3.917+.412*t-.334*t*t+d,z];
      for(let i=0;i<5;i++){
        const a=i/5,b=(i+1)/5;
        for(const [z,tone] of [[.218,'#a79065'],[-.218,'#846c49']])
          q.face([point(a,z),point(b,z),point(b,z,.072),point(a,z,.072)],tone,'metal');
        for(const z of [-1,1]){
          const d=z>0?.072:0;
          q.face([point(a,-.218,d),point(a,.218,d),point(b,.218,d),point(b,-.218,d)],
            z>0?'#bdb096':'#fff4d4',z>0?'metal':'lit');
        }
      }
      q.face([point(1,-.218),point(1,.218),point(1,.218,.072),point(1,-.218,.072)],'#9f865b','metal');
      q.rod([k*.051,3.684,0],[k*.19,3.997,0],.024,'#896944');
    }
    q.light(0,3.792,0,1.338);
  }
  for(let j=0;j<5;j++){
    for(const k of [-1,1]){
      const x=k*8.714,z=6.772-5.136*j-(k>0&&j===4?2.497:0);
      if(k>0&&j<2||k<0&&j===0)continue;
      if(west.free(x,z,1.177))west.tree(x,z,18.256+3.03*rng(),'redwood');
    }
  }
  for(let j=0;j<6;j++){
    const z=2.648-5.382*j;
    const x=j===1?10.665:7.416;
    if(east.free(x,z,1.2))east.tree(x,z,8.629+2.842*rng(),'decid');
  }
  for(let j=-3;j<=3;j++){
    const x=j*5.473;
    if(Math.abs(j)>1)f.tree(x,-15.318,7.155+rng()*2.647,'pine','fir');
    if(Math.abs(j)>=2)f.tree(x+1.828,-26.164,8.712+rng()*2.793,'pine','fir');
  }

  // A low grey shelter appears between the trees on the left of the
  // entrance. Extend the block-paved approach to the pedestrian walk.
  const hut=B.frame(304.9,533.4,.563,B.g(304.9,533.4));
  hut.block(0,0,8.527,4.267);
  hut.clear(0,0,9.499,5.573);
  hut.ground([[-5,-2.7],[6.53,-2.7],[6.53,4.607],[-5,4.607]],'paving');
  hut.box(0,.611,0,8.519,1.527,4.244,'#b4b4a9');
  hut.box(0,2.155,0,8.271,1.953,4.074,'#445d6f',0,'glass');
  hut.box(0,3.259,0,8.871,.431,4.492,'#bbbdb4');
  hut.box(0,3.429,0,9.279,.183,4.955,'#e4e5d6');
  hut.box(0,3.556,0,9.127,.112,4.796,'#88918f',0,'roof');
  for(const s of [-1,1]){
    const q=hut.frame(0,0,s>0?0:PI);
    q.box(0,1.332,2.125,8.621,.139,.209,'#cbcabb');
    for(let i=-4;i<=4;i++){
      q.box(i*1.021,2.15,2.089,.105,1.911,.169,steel,0,'metal');
      if(abs(i)!==4)continue;
      q.box(i*1.012,2.166,2.121,.359,1.867,.255,'#b9b9ac');
    }
    q.box(0,2.684,2.128,8.379,.067,.111,steel,0,'metal');
    // q already turns through pi. A second sign flip used to put both
    // sets of end mullions on the same wall.
    q.box(4.165,2.655,0,.159,.058,4.121,steel,0,'metal');
    for(let j=-1;j<=1;j++)q.box(4.166,2.149,j*1.063,.121,1.953,.077,steel,0,'metal');
    for(const [wall,span] of [[q,8.504],[q.frame(0,0,PI/2),4.214]]){
      const a=span>5?2.124:4.262;
      wall.box(0,.119,a,span,.271,.11,'#827f78',0,'granite');
      wall.box(0,3.239,span>5?2.247:4.439,span+.279,.063,.087,'#737d82',0,'metal');
      wall.box(0,3.436,span>5?2.479:4.641,span+.747,.042,.036,'#929c9e',0,'metal');
      wall.box(0,1.324,a,span+.041,.069,.221,'#d2cfc4',0,'granite');
      const n=span>5?8:4;
      for(let j=0;j<n;j++){
        const x=span*((j+.5)/n-.5);
        for(let i=0;i<2;i++){
          wall.box(x,.508+i*.512,a,span/n-.014,.497,.026,(i+j)%3?'#b6b5af':'#bcbdb8',0,'granite');
        }
        if(j%3===0)continue;
        const offset=span>5?2.047:4.145;
        for(let i=0;i<3+j%3;i++){
          const y=2.979-i*.092;
          wall.face([[x-.459,y,offset],[x+.459,y,offset],[x+.459,y+.065,offset],[x-.459,y+.065,offset]],'#8e938f','metal');
        }
      }
    }
    q.cyl(-4.173,1.658,2.238,.052,.061,3.343,'#8f9796',7,'metal');
    q.rod([-4.173,.146,2.238],[-4.173,.063,2.411],.055,'#9da09d');
    for(const y of [.492,1.664,2.912])q.box(-4.173,y,2.199,.139,.051,.223,steel,0,'metal');
  }
  hut.box(2.898,1.369,2.243,1.428,2.773,.198,'#3c484d',0,'metal');
  hut.box(2.898,1.48,2.355,1.216,2.349,.074,'#486075',0,'glass');
  hut.box(2.898,.093,2.525,1.782,.174,1.327,'#c4c1b6');
  hut.step(2.898,2.525,1.782,1.327,.177);
  hut.rod([3.37,.787,2.441],[3.37,1.686,2.441],.027,pearl);
  for(const y of [.846,1.624])hut.rod([3.37,y,2.39],[3.37,y,2.441],.021,steel);
  hut.box(2.894,2.83,2.703,1.961,.103,1.258,'#adb1ad');
  hut.box(2.894,2.765,3.114,1.459,.044,.117,'#ffe7b4',0,'lit');
  hut.box(2.898,.289,2.417,1.217,.188,.054,'#9ea7a4',0,'metal');
  hut.box(2.898,2.441,2.417,1.208,.056,.041,'#9da09b',0,'metal');
  for(let i=0;i<4;i++)hut.box(2.897,.184,2.903+.071*i,1.651,.009,.022,'#878983',0,'metal');
  hut.light(2.935,2.719,2.611,1.278);
  courtHedge(hut,-2.075,2.775,4.502,.728,.84);
  // The camera from the south sees the high row of metasequoias to
  // the left, a lower orchard behind the lettering, and the flag above it.
  // Preserve the open sight line to the flag and the central pedestrian path.
  const garden=randomSeed(33174897);
  const canopy=(x,z,h,type='decid')=>{
    if(!B.free(x,z,1.129)||isRoad(x,z,1.11))return;
    if(x>316&&x<393&&z>501.1&&z<510.07)return;
    if(x>314&&x<398&&z>474.76&&z<485.1)return;
    if(x>335&&x<375&&z>530.79&&z<549.71)return;
    if(x>325&&x<338&&z>484&&z<503&&abs(x-325.8-(z-485)*.647)<3.89)return;
    if(planting.at(x,z).some(t=>hypot(x-t.x,z-t.z)<max(2.969,(t.h+h)*.115)))return;
    B.tree(x,z,h,type);
  };
  for(let j=0;j<12;j++){
    const d=-58.439+5.057*j;
    for(const side of [-1,1]){
      const x=side*(j%2?14.712:15.07),[a,b]=west.pt(x,d);
      if(b>535&&side===1)continue;
      // The two leaders rise clear of the western gate in the June
      // flyover. Preserve the neighbouring trees' spacing and heights.
      const h=20.718+garden()*5.514;
      canopy(a,b,side===1&&j===9?28.912:side===1&&j===7?27.928:h,'redwood');
    }
  }
  for(let j=0;j<11;j++){
    const x=306.633+2.594*j,z=472.044+garden()*6.227;
    canopy(x,z,13.42+garden()*8.679,j%2?'redwood':'poplar');
  }
  for(let j=0;j<5;j++){
    const x=318.634+3.917*j;
    canopy(x,486.457+garden()*5.662,13.714+garden()*6.719,'redwood');
    canopy(x,495.413+garden()*3.311,13.514+garden()*4.693,j%2?'pine':'decid');
  }
  for(const [x,z,h,type] of [[...west.pt(9.4,-34.577),19,'redwood'],[...west.pt(9.432,-28.683),20.394,'redwood'],
    [...west.pt(14.604,-32.397),17.706,'redwood'],[325.024,503.795,11.999,'pine'],[333.97,481.968,13.849,'decid'],
    [329.576,490.688,11.554,'pine'],[329.774,500.66,10.949,'decid'],[335.068,508.167,10.371,'pine'],
    [339.74,516.842,8.996,'cherry'],[335.482,519.685,9.248,'decid'],[340.224,531.601,7.877,'cherry'],
    [365.496,529.468,8.29,'cherry'],[368.04,515.148,9.996,'pine'],[374.422,523.061,11.178,'decid'],
    [374.694,507.114,8.932,'decid'],[379.059,513.825,7.784,'pine']])canopy(x,z,h,type);
  for(let j=-3;j<=3;j++){
    const x=j*3.411+garden()*.927;
    canopy(...f.pt(x,-14.583-.813*garden()),abs(j)<2?5.073+garden()*.515:5.674+garden()*.964,j%3?'cherry':'decid');
    if(abs(j)<2)continue;
    canopy(...f.pt(x,-19.336-garden()*2.619),7.326+garden()*2.093,'pine');
  }
  // Reinforce the low green backdrop of the wall. The right-hand verge
  // remains open around the turn for the hotel, while the tall firs are
  // confined to the west in the aerial and roadside views.
  for(const [x,z,h,k] of [[337.4,520.61,8.49,'pine'],[344.22,520.11,8.11,'pine'],
    [351.03,522.76,6.341,'decid'],[357.5,521.36,6.12,'decid'],[359.12,525.19,5.6,'cherry'],
    [367.11,521.32,7.15,'decid'],[373.09,516.17,8.71,'decid'],[378.26,516.96,8.27,'pine']]){
    canopy(x,z,h,k);
  }
  for(let j=0;j<9;j++){
    const [x,z]=west.pt(-15.431,-43.337+4.319*j);
    if(z<529&&x>291)canopy(x,z,19.581+garden()*4.9,'redwood');
  }
  // The shaded triangle west of the barrier. There are two close rows
  // between the pavement and the wood, then a nearly closed canopy up
  // to the Lingshui Road verge. Leave the booth and the lane clear.
  const copse=randomSeed(12718);
  for(let j=0;j<10;j++){
    const d=-19.494-5.149*j;
    canopy(...west.pt(-8.776-.54*j/10,d),18.74+copse()*4.542,'redwood');
  }
  // Two gaps in the east row correspond to the hotel cross-drive.
  for(const d of [-20.497,-25.608,-30.74,-36.765]){
    const [u,v]=west.pt(9.072,d);
    if(v>510.69||v<500.84)canopy(u,v,19.36+copse()*3.551,'redwood');
  }
  // Only fill the stand inside the road triangle. The individual stems
  // are estimates from the crown extent, not surveyed trunk locations.
  const westStand=[[264.5,472.5],[268.6,481.1],[272.1,487.8],[279.9,490.4],
    [282.1,496.1],[267.4,493.5],[259.2,492.3],[267.8,501.6],[278.5,499.7],
    [270.2,507.2],[279.4,508.6],[273.6,514.3],[282.8,516.6],[282.1,523.2],
    [289.1,521.6],[288.5,528.4],[292.6,536.1],[300.1,535.4],[295.8,529.4],
    [278.8,514.9],[284.7,507.7],[288.9,512.9],[295.3,517.1],[294.4,522.8],
    [287.9,501.1],[300.4,526.9],[298.2,519.2],[296.2,509.2],[279.3,483.2]];
  for(const [x,z] of westStand){
    if(x<284&&z>498+.626*(x-258)||z>522+(x-267)*.619)continue;
    const k=copse();
    canopy(x,z,k<.36?15.137+k*14.91:16.454+k*5.928,k<.17?'pine':k<.36?'decid':'redwood');
  }
  // The opposite side of the driveway is wooded. Leave the eastern
  // pavement and two access gaps entirely clear.
  for(let j=0;j<13;j++){
    const d=24.49+j*4.85;
    for(const k of [9.215,16.122,24.668]){
      const [x,z]=coord(d,-k+garden()*1.244);
      if(z<463.8||x>446.18||k<10&&d>52&&d<65)continue;
      canopy(x,z,10.729+garden()*6.361,k>22?'poplar':j%4?'decid':'pine');
    }
  }
  for(let j=0;j<9;j++)for(let i=0;i<5;i++){
    if(j<3&&i===2||j===0&&i>=3||j===3&&i===2||j<4&&i===4)continue;
    canopy(399.984+j*5.294+garden()*1.613,511.271+i*7.217+garden()*2.351,
      8.829+garden()*7.593,(i+j)%4?'decid':i%2?'poplar':'pine');
  }
  // Looking east past the stone (07:40–08:10), the clipped hedge
  // turns with the north sidewalk. Keep the soil behind the curb and
  // taper the pavers into the pre-existing southeast junction.
  const northWalk=(s,r)=>{const p=gateDrive(s,r);return [p.x,p.z]};
  // Join the last stone of the driveway to the first one of forkRim.
  // The former has an oblique end. Overlap only the painted underlay.
  const from=676.595,to=740.554,spans=56;
  const taper=s=>smooth((s-723)/17);
  const rim=s=>3.867-.161*taper(s);
  const innerEdge=s=>5.886+.388*smooth((s-from)/3)-1.108*taper(s);
  const boundary=[northWalk(from-.1,3.97)],shoulder=[northWalk(from-.1,5.87)],travel=[];
  for(let j=0;j<=spans;j++){
    const s=mix(from,to,j/spans);
    boundary.push(northWalk(s,rim(s)+.103));
    shoulder.push(northWalk(s,innerEdge(s)+.013));
    if(s>706)travel.push(northWalk(s,0));
  }
  B.path(travel,7.53,'asphalt');
  B.ground([...boundary,...shoulder.reverse()],'paving');
  const lod=forcedLOD;
  try{
    for(let j=0;j<spans;j++){
      const l=mix(from,to,j/spans),r=mix(from,to,(j+1)/spans);
      const at=(s,h)=>roadAt(s,innerEdge(s)+.055,h);
      B.beam(at(l+.007,.016),at(r-.007,.016),.114,.126,j%3?'#bdb8ae':'#aca99d','granite');
      const start=max(l,583.4+146*.855);
      if(r>start+.02)
        B.beam(roadAt(start+.006,rim(start),.028),roadAt(r-.006,rim(r),.028),.224,.16,'#b7b3a8','stone');
      // Use the same radial end points on adjoining strokes. Separate
      // perpendicular caps would overlap on the inside of each turn.
      B.drape([roadAt(l,3.15,.003),roadAt(r,3.15,.003),roadAt(r,3.258,.003),roadAt(l,3.258,.003)],
        '#dedcd1','overprint');
      forcedLOD=2;
      B.drape([roadAt(l,rim(l)+.139,.013),roadAt(r,rim(r)+.139,.013),roadAt(r,innerEdge(r),.013),roadAt(l,innerEdge(l),.013)],
        '#bfbab1','walkBrick',[[j,0],[j+1,0],[j+1,2],[j,2]]);
      forcedLOD=lod;
      if(j<15){
        const q=gateDrive((l+r)*.5,7.232),f=B.frame(q.x,q.z,-atan2(q.dz,q.dx),B.g(q.x,q.z));
        const h=.711+.037*cos(j*1.476);
        courtClump(f,0,h*.419,0,.921,h*.631,.717,j%3?'#536d30':'#667837','evergreen','boxwood');
        courtClump(f,.43,h*.648,.315,.491,h*.411,.337,j%4?'#647c35':'#566e3c','evergreen','boxwood');
      }
    }
  }finally{forcedLOD=lod}
  // Keep the original two planting rows and their random draws. Move
  // the backing hedge onto the grass behind the trimmed roadside edge.
  const backdrop=gateDrive(685.319,8.451);
  courtHedge(B,backdrop.x,backdrop.z,12.792,.581,1.479,-atan2(backdrop.dz,backdrop.dx));
  for(const s of [695.52,720.593]){
    const q=gateDrive(s,innerEdge(s)+.846);
    if(!B.free(q.x,q.z,.495)||planting.at(q.x,q.z).some(t=>hypot(q.x-t.x,q.z-t.z)<1.33))continue;
    const lamp=B.frame(q.x,q.z,-atan2(q.dz,q.dx),B.g(q.x,q.z));
    lamp.block(0,0,.269,.254);
    lamp.streetLight('west');
  }
  // The paired service lid and slotted drain lie flush at the turn.
  for(const [s,d] of [[680.39,5.571],[686.51,4.438]]){
    const p=entranceDrive(s,d),f=B.frame(p.x,p.z,-atan2(p.dz,p.dx),B.g(p.x,p.z));
    const plate=(x,z,w,l,y,c)=>{
      const a=x-w/2,b=x+w/2,u=z-l/2,v=z+l/2;
      const q=(x,z)=>[x,f.g(x,z)+y,z];
      f.drape([q(a,u),q(a,v),q(b,v),q(b,u)],c,'metal');
    };
    if(d>5){
      plate(0,0,.722,1.138,.019,'#504943');
      for(const k of [-1,1]){
        plate(0,k*.276,.666,.518,.025,k>0?'#745942':'#7f634c');
        for(const t of [-1,1])plate(t*.241,k*.276,.042,.098,.032,'#473e36');
      }
    }else{
      plate(0,0,.899,.403,.023,'#505251');
      for(let k=-5;k<=5;k++)plate(k*.074,0,.041,.357,.03,'#817b72');
    }
  }
  for(const [facing,x,z,k] of [[east,6.269,.866,-1],[east,6.384,-24.553,-1],[west,7.789,-7.448,-1]]){
    if(!facing.free(x,z,.407))continue;
    const p=facing.frame(x,z,0,facing.g(x,z));
    p.block(0,0,.228,.224);
    p.cyl(0,.339,0,.157,.189,.718,steel,9,'metal');
    p.cyl(0,2.999,0,.055,.116,6.036,pearl,8,'metal');
    p.rod([0,5.985,0],[k*.196,6.483,0],.051,pearl);
    p.rod([k*.196,6.483,0],[k*.529,6.79,0],.051,pearl);
    p.rod([k*.529,6.79,0],[k*1.712,7.152,0],.051,pearl);
    p.oval(k*1.894,7.224,0,.396,.102,.168,steel,'metal');
    p.oval(k*1.894,7.173,0,.341,.064,.126,'#fff4bc','lit');
    p.light(k*1.894,7.08,0,1.518);
    if(facing!==east||z<0)continue;
    p.oval(0,2.437,.126,.357,.357,.037,pearl,'metal',18);
    p.oval(0,2.437,.162,.328,.328,.033,'#b82e3b','metal',18);
    p.oval(0,2.437,.192,.262,.262,.024,'#1b4e91','metal',18);
    p.beam([-.212,2.656,.219],[.213,2.211,.219],.053,.031,'#ae2532');
  }

}

// Perimeter fencing is sampled at every bend of the road. Draw and collide
// with the very same segments, including the first and last stone caps.
function westRail(B,points,h=1.84,snow=null,gilt=false){
  const rail=gilt?'#303a3b':'#39474b',cap='#c7c0ac',base='#aca99a';
  const at=([x,z],v=0)=>[x,B.g(x,z)+v,z];
  const lerp=(a,b,k)=>[mix(a[0],b[0],k),mix(a[1],b[1],k)];
  let n=0;
  B.continuous(()=>{
    for(let k=1;k<points.length;k++){
      const a=points[k-1],b=points[k],length=hypot(b[0]-a[0],b[1]-a[1]),count=Math.ceil(length/4.08);
      if(length<.02)continue;
      const yaw=atan2(b[0]-a[0],b[1]-a[1]);
      const pier=(p,full)=>{
        const f=B.frame(...p,yaw,B.g(...p));
        if(full){
          f.box(0,h*.5,0,.423,h+.272,.463,'#d2cbb8');
          f.box(0,h+.162,0,.552,.122,.553,cap);
          f.box(0,h+.234,0,.474,.069,.483,'#e2decd');
          snow?.cap(f,0,h+.269,0,.515,.517,.092);
          f.box(0,.356,0,.486,.182,.518,cap);
          const low=Math.min(...rectAt(0,0,.504,.544).map(p=>f.g(...p)))-.04;
          f.box(0,(.2895+low)/2,0,.504,.2895-low,.544,base);
        }else f.box(0,(h+.367)/2,0,.071,h-.267,.067,rail,0,'metal');
      };
      for(let j=0;j<count;j++){
        const p=lerp(a,b,j/count),q=lerp(a,b,(j+1)/count),mid=lerp(p,q,.5);
        B.block(...mid,.397,length/count+.052,yaw);
        B.beam(at(p,.137),at(q,.137),.367,.416,base,'stone');
        B.beam(at(p,.362),at(q,.362),.444,.103,cap,'stone');
        if(snow){
          const l=length/count,lo=B.g(...p),hi=B.g(...q);
          const frame=B.frame(...mid,yaw-PI/2,(lo+hi)/2);
          const grade=u=>u*(hi-lo)/l;
          snow.cap(frame,0,u=>grade(u)+h-.049,0,l-.061,.067,.044);
          snow.cap(frame,0,u=>grade(u)+.414,0,l-.032,.452,.075);
          if(n%3!==2)snow.bank(frame,0,.222,l*.949,.614,.251);
        }
        for(const v of [.53,h-.245,h-.083])B.beam(at(p,v),at(q,v),.053,.069,rail);
        pier(p,n++%(gilt?12:3)===0);
        const bars=Math.ceil(length/count/.211);
        for(let r=1;r<bars;r++){
          const [x,z]=lerp(p,q,r/bars);
          // Each wrought panel is straight between supports. Sampling
          // the ground again would detach pickets at a grade break.
          const y=mix(B.g(...p),B.g(...q),r/bars);
          B.box(x,y+(h+.382)*.5,z,.033,h-.348,.031,rail,yaw,'metal');
          if(gilt){
            // The point has four sloped faces. Only the long dark rail
            // and uprights need to survive in the distant silhouette.
            const old=forcedLOD;
            try{
              forcedLOD=2;
              instance('c:4:0:20',x,y+h+.085,z,.042,.143,.042,'#ceb274',yaw,'metal');
            }finally{forcedLOD=old}
          }
        }
      }
      if(k===points.length-1)pier(b,true)
    }
  })
}
// At the service opening, the two banks of doors share a single internal
// compartment. Only the pair we use and its contents need moving matrices.
// Everything else lives in the usual batched streetscape.
const westMeals={
  left:[-141.22,147.15],right:[-131.292,144.014],number:74,doors:[],bag:null,frame:null
};
function westMealBank(B){
  const m=westMeals,[x,z]=m.left,[u,v]=m.right;
  const w=hypot(u-x,v-z),a=atan2(z-v,u-x);
  const f=m.frame=B.frame((x+u)/2,(z+v)/2,a,B.g((x+u)/2,(z+v)/2));
  const yellow='#f3b622',edge='#c28718',dark='#735022',lip='#efbd4a',ink='#372e21';
  const pitch=1.22,step=.257,first=.258,opening=-pitch/2,mid=first+3*step;
  const moving=(q,draw)=>{
    const old=cycleRecord,was=forcedLOD;
    const group={origin:q,ranges:new Map()};
    cycleRecord=group;forcedLOD=1;
    try{draw()}finally{cycleRecord=old;forcedLOD=was}
    return group
  };
  m.doors=[];
  // Both paved aprons have flush access. No invisible fence across the slot.
  f.block(0,0,w,.643);
  f.clear(0,0,w-.04,4.431);
  f.ground([[-5.21,-3.317],[5.34,-2.741],[5.34,3.93],[-5.23,4.11]],'paving');
  f.continuous(()=>{
    const q=f.frame(-w/2,0);
    q.box(0,.94,0,.436,2.16,.442,'#d2cbb8');
    q.box(0,2.059,0,.512,.124,.55,'#c7c0ac');
    q.box(0,2.137,0,.467,.071,.485,'#e2decd');
    q.box(0,.22,0,.496,.485,.521,'#aca99a');
    for(const sign of [-1,1]){
      f.box(sign*4.984,1.019,0,.243,1.927,.607,'#cf931c',0,'metal');
      f.box(sign*4.909,1.125,0,.053,2.126,.627,yellow,0,'metal');
    }
    f.box(0,.106,0,9.818,.081,.649,edge,0,'metal');
    f.box(0,2.047,0,9.824,.284,.629,yellow,0,'metal');
    for(let k=0;k<8;k++){
      const cx=(k-3.5)*pitch;
      const fill=(c,y,w,h)=>f.box(c,y,0,w,h,.554,'#ae7c26',0,'metal');
      if(k===3){
        for(const sign of [-1,1]){
          fill(cx+sign*.401,mid,.419,step*7);
          fill(cx,mid+sign*2*step,.383,step*3)
        }
      }else fill(cx,mid,pitch,step*7);
      for(const sign of [-1,1])f.box(cx+sign*.605,1.13,0,.018,2.038,.635,'#df9e16',0,'metal');
    }
    // Three folds at the eave and a slight crown make the lip visible
    // against the sky both from the street and from the campus.
    for(const sign of [-1,1]){
      f.beam([0,2.605,0],[0,2.542,sign*1.185],9.964,.045,lip);
      f.box(0,2.536,sign*1.171,9.999,.071,.044,yellow,0,'metal');
      f.box(0,2.503,sign*1.17,9.981,.012,.039,'#ac701b',0,'metal');
    }
    f.box(0,2.629,0,9.984,.039,.082,yellow,0,'metal');
    for(let k=0;k<=8;k++){
      const cx=(k-4)*pitch;
      f.box(cx,.046,0,.111,.099,.805,edge,0,'metal');
      f.box(cx,2.363,0,.047,.41,.057,edge,0,'metal');
      for(const sign of [-1,1]){
        f.beam([cx,2.564,0],[cx,2.514,sign*1.166],.05,.055,edge);
        f.beam([cx,2.146,sign*.175],[cx,2.54,sign*.683],.041,.044,edge);
        f.beam([cx,.046,sign*.382],[cx,.195,sign*.256],.067,.032,yellow);
      }
    }
  });
  // Paper bag, rolled lip, folded sides, handles and a small order slip.
  // Keeping all moving parts as rigid boxes allows them to use the same
  // buffer-range machinery as a parked bicycle, without extra scene nodes.
  m.bag=moving(f,()=>{
    f.box(opening,mid-.033,0,.222,.166,.152,'#ba8344',0,'flat');
    f.box(opening,mid+.043,0,.224,.047,.137,'#d59d5c',0,'flat');
    for(const side of [-1,1]){
      f.box(opening+side*.107,mid-.027,0,.011,.153,.151,'#ad6b37',0,'flat');
      f.box(opening,mid+.066,side*.062,.228,.015,.017,'#e0b47f',0,'flat');
      f.box(opening+.024,mid+.022,side*.079,.074,.115,.003,'#eae4d9',0,'flat');
      for(let i=0;i<4;i++)f.box(opening+.02,mid+.044-i*.013,side*.082,i===2?.031:.053,.004,.003,'#807462',0,'flat');
      for(const k of [-1,1])f.beam([opening+.043*k,mid+.067,.042*side],[opening+.033*k,mid+.101,.042*side],.004,.004,'#874e2f','flat');
      f.box(opening,mid+.101,.042*side,.067,.005,.005,'#9b633b',0,'flat');
    }
  });
  const was=forcedLOD;
  try{
    for(const sign of [-1,1]){
      const side=f.frame(0,0,sign===1?0:PI);
      const tile=(x,y,z,w,h,col,mat='flat')=>side.face([[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],
          [x+w/2,y+h/2,z],[x-w/2,y+h/2,z]],col,mat);
      for(let k=0;k<8;k++){
        const x=(k-3.5)*pitch*sign;
        side.sign(x-.154,2.066,.321,.681,.134,'校园外卖柜',ink);
        side.sign(x+.374,2.063,.322,.276,.094,sign<0?'取餐':'存餐',ink);
        side.box(x,2.201,sign>0?.193:.2,1.061,.022,.036,'#fff1c8',0,'lit');
        for(let r=0;r<7;r++)for(let col=-1;col<2;col++){
          const cx=x+col*.393*sign,y=first+(6-r)*step,n=k*21+r*3+col+2;
          const shade=['#eeeae1','#ebe8e1','#ebe8dc','#f0ede4','#e6e5dd'][(n*3+r+col+2)%5];
          const tone=['#b59263','#af926c','#c7ad81','#9f815f','#ba9e75','#b19870'][(k*17+r*5+col+1)%6];
          if(n===m.number){
            const q=side.frame(cx-.189,.318);
            m.doors.push(moving(q,()=>{
              side.box(cx,y,.297,.381,.244,.038,shade,0,'metal');
              side.box(cx,y,.319,.185,.137,.012,'#63523d',0,'flat');
              side.box(cx,y,.326,.166,.12,.005,tone,0,'flat');
              side.box(cx+.164,y,.317,.013,.031,.008,'#765636',0,'metal');
              // Seven and four on the moving number plate.
              const line=(u,v,w,h)=>side.box(cx+u,y+v,.331,w,h,.003,ink,0,'flat');
              line(-.025,.028,.035,.009);line(-.013,0,.009,.061);
              line(.012,.016,.009,.038);line(.026,.001,.035,.009);line(.038,0,.009,.062)
            }));
            continue
          }
          forcedLOD=1;
          side.box(cx,y,.295,.38,.244,.035,shade,0,'metal');
          tile(cx,y,.316,.185,.137,'#79634c');
          tile(cx,y,.32,.168,.119,tone);
          forcedLOD=2;
          tile(cx+.163,y,.319,.013,.033,'#6d5d45');
          tile(cx,y+.054,.323,.158,.007,'#dbc39a');
          const digits=String(n);
          for(let i=0;i<digits.length;i++)side.sign(cx+(i-(digits.length-1)/2)*.039,y,.326,.069,.084,digits[i],ink);
        }
        forcedLOD=was;
        for(const dy of [-.095,.095])for(const dir of [-1,1])
          side.box(x+dir*.527,2.045+dy,.32,.013,.014,.01,dark,0,'metal');
      }
      side.box(0,.153,.319,9.752,.032,.046,yellow,0,'metal');
      for(const cx of [-3.55,0,3.55])side.light(cx,2.287,.675,.38,'#fbe4b4');
    }
  }finally{forcedLOD=was}
}

function westApproach(B,snow=null) {
  westGarden(B);
  westStreetCorner(B,snow);
  westRail(B,[[-96.11,146.916],[-99.821,146.152],[-104.721,145.861],[-115.116,146.186],[-122.967,146.294],westMeals.right],1.879,snow);
  westMealBank(B);
  westRail(B,[[-88.315,172.302],[-86.716,175.73],[-82.914,181.976]],1.842,snow);
}

// North of the Southwest Gate, road 33126279 passes under a row of
// magnolias and splits at the library approach. The 2026 campus maintenance
// photographs show white edging, two-colour bedding, tree braces and a pergola.
function westGarden(B){
  const rng=randomSeed(110406),ivory='#e9e7dd',blue='#245688',iron='#53656a';
  const at=(x,z,a=0)=>B.frame(x,z,a,B.g(x,z));
  const pt=([x,z],h=0)=>[x,B.g(x,z)+h,z];
  function steps(points,width,fn){
    for(let j=1;j<points.length;j++){
      const a=points[j-1],b=points[j],d=hypot(b[0]-a[0],b[1]-a[1]),n=Math.ceil(d/width);
      for(let i=0;i<n;i++){
        const p=t=>[mix(a[0],b[0],t/n),mix(a[1],b[1],t/n)];
        fn(p(i),p(i+1),p(i+.5),i,j,d/n)
      }
    }
  }
  function edge(points,granite=true,pale=true,w=.175){
    steps(points,granite?1.63:5,(a,b,c,j)=>{
      if(granite){
        // The service road uses individual granite blocks with a narrow
        // chamfer. On the bends, the bevel follows the real grade.
        const len=hypot(b[0]-a[0],b[1]-a[1]);
        const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;
        const u=pt([a[0]+.004*dx,a[1]+.004*dz],.037);
        const v=pt([b[0]-.004*dx,b[1]-.004*dz],.037);
        const tone=['#cfcbbb','#c4c0b5','#d0cabe','#c6c4bc'][j%4];
        B.beam(u,v,w,.171,tone,'white');
        if(c[1]<112||c[0]<-181)return;
        const top=(p,s,d=0)=>[p[0]+s*(w*.5-d)*dz,p[1]+.085+d,p[2]-s*(w*.5-d)*dx];
        for(const sign of [-1,1]){
          B.face([top(u,sign),top(v,sign),top(v,sign,.019),top(u,sign,.019)],'#dedac9','white');
        }
        B.face([top(u,1,.019),top(v,1,.019),top(v,-1,.019),top(u,-1,.019)],tone,'white');
      }
      else{
        // The bars stop 2.566 m either side of each crossing. Clip in
        // the crossing frame so a bend can fall inside the paint gap.
        if(!pale)for(const [f] of crossings){
          if(abs(c[0]-f.x)>6||abs(c[1]-f.z)>6)continue;
          const u=(a[0]-f.x)*f.s+(a[1]-f.z)*f.c,v=(b[0]-f.x)*f.s+(b[1]-f.z)*f.c;
          const gap=2.73,inside=abs(u)<gap;
          if(inside&&abs(v)<gap)return;
          if(inside||abs(v)<gap){
            const t=(Math.sign(inside?v:u)*gap-u)/(v-u);
            const end=[mix(a[0],b[0],t),mix(a[1],b[1],t)];
            if(inside)a=end;else b=end;
          }
        }
        const dx=b[0]-a[0],dz=b[1]-a[1],length=hypot(dx,dz);
        if(length<.001)return;
        const k=w*.5/length,p=([x,z],s)=>pt([x-s*dz*k,z+s*dx*k],.019);
        const old=forcedLOD;
        try{
          forcedLOD=1;
          B.drape([p(a,-1),p(a,1),p(b,1),p(b,-1)],pale?'#eee9d8':'#dcb04b','flat');
        }finally{forcedLOD=old}
      }
    })
  }
  function tree(x,z,h,kind='decid',r=1.357){
    if(!B.free(x,z,.494)||isRoad(x,z,.564)||planting.at(x,z).some(t=>dist2(t.x,t.z,x,z)<r*r))return null;
    B.tree(x,z,h,kind);return at(x,z)
  }
  function magnolia(x,z){
    const height=6.64+2.418*rng(),f=tree(x,z,height,'magnolia',1.7);
    if(!f)return;
    // Flush soil basin and three sprayed-green braces with timber pegs.
    // The trench and the feet of the stakes follow the ground independently.
    const ring=Array.from({length:12},(_,i)=>{
      const a=TAU*i/12,r=.78+.068*cos(i*4.93+x),u=r*cos(a),v=r*sin(a);
      return [u,f.g(u,v)+.025,v];
    });
    f.face(ring,'#6a5845','bark');
    for(let i=0;i<ring.length;i+=2){
      const [u,,v]=ring[i],a=.75*u,b=.75*v,h=f.g(a,b)+.041;
      f.face([[a-.058,h,b],[a+.034,h+.016,b+.034],[a+.012,h,b-.029]],i%4?'#a59365':'#756248','bark');
    }
    const taper=height*.019+.025;
    f.cyl(0,1.413,0,taper,taper,.174,'#395641',10,'metal');
    for(const y of [1.36,1.468])f.cyl(0,y,0,taper+.01,taper+.01,.022,'#213830',10,'metal');
    for(let i=0;i<3;i++){
      const b=f.frame(0,0,TAU*i/3+.14),x0=1.101,x1=taper-.038,foot=b.g(x0,0);
      b.beam([x0,foot+.035,0],[x1,1.466,0],.069,.062,'#295343','wood');
      b.box(x0,foot+.135,0,.071,.341,.071,'#314a39',0,'wood');
      b.box(x1+.038,1.412,0,.167,.082,.109,'#567258',0,'wood');
      b.box(x0-.035,foot+.131,0,.151,.034,.093,'#30362a',0,'metal');
    }
  }
  function bedding(path,colors){
    steps(path,.437,(a,b,[x,z],i,j)=>{
      const r=.224+rng()*.043,h=.116+.03*rng();
      const f=at(x,z);
      courtClump(f,0,h*.722,0,r*1.218,h*1.201,r*1.229,i%3?'#435d38':'#59723e');
      for(let k=0;k<4;k++){
        const u=(k%2-.5)*.25+.033*cos(i*21.4+k*3.1),v=(floor(k/2)-.5)*.229+.038*sin(j*8.1+k*4.232);
        courtClump(f,u,.197+rng()*.063,v,.147,.083,.152,colors[floor(rng()*colors.length)],'petal','bloom');
      }
    })
  }
  // Original service routes. Restore their centres after the much wider
  // Shuyang Road and entrance forecourt are painted on the ground.
  const crossings=[[-104.866,122.626,.591,8.046],[-115.764,134.223,1.67567,7.125],
   [-82.113,147.327,-.106,7.265],[-129.288,34.612,.03142,8.096],[-127.44,76.886,.30,8.096]]
   .map(([x,z,a,w])=>[at(x,z,a),w]);
  const xi=[[-202.9,-28.7],[-143.4,131],[-139.8,134.7],[-133.6,136.1],[-93.7,131.9]];
  const hui=[[-131.3,-29.4],[-128,75.6],[-118.1,102.9],[-102.2,126.6],[-93.7,131.9],[-88.8,135],[-81.3,139.8]];
  const spur=[[-81.3,139.8],[-83.2,157.4]];
  for(const [line,w] of [[xi,7.125],[hui,8.096],[spur,7.245]]){
    B.path(line,w,'asphalt');
    if(line!==spur)edge(line,false,false,.097) // The short turn is painted with the Shuyang crossing.
  }
  B.ground([[-93.97,127.051],[-82.641,134.849],[-37.27,144.237],[-20.628,146.224],
    [-22.066,155.934],[-79.095,145.281],[-86.171,143.907],[-96.009,135.663]],'asphalt');
  B.path([[-81.3,139.8],[-24.9,152.3]],7.63,'asphalt');
  B.path([[-80.401,135.943],[-44.672,143.259],[-37.114,144.882]],3.574,'pinkwalk');
  // The outer path stays on the academic side of the line, where the covered
  // walk opens into the main building's west garden. Cross paths retain their width.
  const eastWalk=[[-125.99,-27.34],[-122.747,75.384],[-113.403,100.337],[-98.558,122.614],[-89.115,128.169],[-80.713,133.35],[-65.124,136.856]];
  const westWalk=[[-136.736,-22.914],[-133.342,76.412],[-122.786,105.361],[-109.153,125.416],[-108.122,126.573]];
  const hillWalk=[[-197.373,-28.299],[-144.626,113.294],[-138.919,128.415],[-134.076,130.988],[-108.854,128.207]];
  for(const path of [eastWalk,westWalk,hillWalk]){
    B.path(path,2.458,'paving');
    B.path(path,.376,'pinkwalk')
  }
  const gardenWalk=[[-135.158,141.192],[-109.395,138.796],[-94.728,137.525],[-87.987,141.472],[-88.512,147.745]];
  B.path(gardenWalk,2.651,'paving');
  // Stop before the gate crossing and the bench partway up the hill.
  // A row of blue lamp posts divides the uphill pavement lengthways.
  (B.studentWalks??=[]).push({path:[...gardenWalk.slice(0,-1),[-88.39,145.9]]},
    {path:[.362,.807].map(t=>hillWalk[0].map((v,i)=>mix(v,hillWalk[1][i],t))),divided:true});
  B.path([[-143.878,140.798],[-138.863,141.114],[-124.087,140.367]],2.917,'paving');
  // N159115 图 3. The two walking strips merge around the clipped
  // flower bed. Keep both ends of the granite return short of the
  // zebras on 1123482445 and 33126279.
  const turn=[[-113.632,130.313],[-109.738,129.893],[-108.846,129.712],[-108.155,129.417],
    [-107.645,129.033],[-107.323,128.57],[-107.226,128.015],[-107.311,127.437],[-107.533,126.859]];
  for(const path of [
    // Start all three granite returns on the south edge of 尚书路.
    // The surveyed approaches extend to its centreline, past the kerb.
    [[-127.089,-25.308],[-125.313,31.918]],
    [[-125.129,36.412],[-123.985,74.991]],
    [[-123.026,78.934],[-115.01,100.61]],
    [[-113.214,102.954],[-102.819,118.479]],
    [[-99.753,122.377],[-98.435,124.293],[-93.051,127.621],[-88.248,131.023],[-80.125,135.719],[-44.012,143.68]],
    [[-135.382,-25.173],[-133.622,31.734]],
    [[-133.402,36.355],[-132.159,76.465],[-121.695,104.931],[-110.386,121.835]],
    [[-197.726,-24.536],[-141.286,126.793],[-138.541,131.036],[-133.626,132.428],[-118.616,130.828]],
    turn,
    [[-136.783,139.511],[-118.136,138.156]],
    [[-112.995,137.666],[-94.376,135.802],[-90.897,138.137],[-85.393,141.663],[-85.564,145.529]]
  ])edge(path);
  // The nearer white edge follows the same tangents as the real curb.
  // Use adjacent cross sections to avoid seams on the nose of the fork.
  {
    const path=[[-118.616,130.828],...turn,[-110.386,121.835],[-114.713,115.367]];
    const paired=[[-118.619,127.544],[-113.632,127.076],[-111.95,126.897],
      [-111.381,126.642],[-111.038,126.46],[-110.69,126.288],[-110.693,125.927],
      [-110.703,125.343],[-111.07,124.687],[-111.46,123.998],[-113.618,120.921],[-117.802,114.977]];
    B.ground([...path,...paired.slice().reverse()],'paving');
    const stripe=(i,w)=>{
      const [u,v]=path[max(0,i-1)],[a,b]=path[min(path.length-1,i+1)],len=hypot(a-u,b-v);
      return pt([path[i][0]-(b-v)*w/len,path[i][1]+(a-u)*w/len],.016);
    };
    const old=forcedLOD;
    try{
      for(let i=1;i<path.length;i++){
        if(i>1&&i<10){
          forcedLOD=1;
          B.face([stripe(i-1,.218),stripe(i,.218),stripe(i,.338),stripe(i-1,.338)],ivory,'flat');
        }
        forcedLOD=2;
        const [a,b]=[paired[i-1],paired[i]],[c,d]=[path[i-1],path[i]];
        const n=Math.ceil(max(hypot(a[0]-b[0],a[1]-b[1]),hypot(c[0]-d[0],c[1]-d[1]))/1.218);
        const point=(k,j)=>pt([0,1].map(q=>mix(mix(a[q],b[q],k/n),mix(c[q],d[q],k/n),j/3)),.017);
        for(let k=0;k<n;k++)for(let j=0;j<3;j++){
          const p=[point(k,j),point(k,j+1),point(k+1,j+1),point(k+1,j)];
          polygonFace(p,'#c8ae93','walkStone',p.map(([x,,z])=>[x+115,z-124]));
        }
      }
    }finally{forcedLOD=old}
    // Weighted blue-and-white marker on the upper shoulder. The white
    // road line stops well before the pedestrian crossing.
    const cone=at(-110.691,121.308,.591);
    cone.block(0,0,.398,.398);
    cone.box(0,.033,0,.398,.085,.398,'#454541',0,'flat');
    cone.box(0,.092,0,.357,.036,.357,'#2c3032',0,'flat');
    const profile=[[.11,.143],[.213,.126],[.51,.069],[.614,.046],[.692,.038]];
    for(let k=0;k<4;k++){
      const face=cone.frame(0,0,k*PI/2);
      for(let i=1;i<profile.length;i++){
        const [y,a]=profile[i-1],[t,b]=profile[i];
        face.face([[-a,y,a],[a,y,a],[b,t,b],[-b,t,b]],i===2?'#246eae':i===3?ivory:'#32383a','flat');
      }
      for(const y of [.285,.419]){
        const pt=(s,h)=>{const r=.126-.057*(h-.213)/.297;return [s*r,h,r+.003]};
        face.face([pt(-1,y-.065),pt(1,y+.024),pt(1,y+.081),pt(-1,y-.008)],ivory,'flat');
      }
    }
    cone.box(0,.694,0,.076,.022,.076,'#2a3438',0,'flat');
  }
  // Both sides of this fork carry traffic. A raised edge here would leave
  // an isolated stone rib across the lanes in the first playable view.
  edge([[-78.181,145.612],[-77.713,145.166],[-76.431,145.246],[-69.533,146.737],[-60.797,148.641]],false,true,.132);
  for(const [f,w] of crossings){
    const paint=(l,r,a,b)=>f.drape([[l,a],[l,b],[r,b],[r,a]].map(([u,v])=>[u,f.g(u,v)+.019,v]),ivory,'flat');
    for(let k=-4;k<=4;k++){
      const p=k*w/9;
      paint(p-.216,p+.216,-1.641,1.64);
    }
    for(const sign of [-1,1]){
      const ln=sign*2.449;
      if(f.x===-82.113&&sign<0)continue; // Broken yield bars on the southbound approach in shuyang.js.
      paint(sign<0?.182-w/2:.071,sign<0?-.071:w/2-.182,ln-.117,ln+.117);
    }
  }
  const loop=[[-136.938,-15.771],[-157.53,-1.244],[-166.245,11.188],
   [-165.708,20.189],[-160.361,27.274],[-147.537,35.818],[-138.151,35.594]];
  B.path(loop,2.583,'path');
  B.path([[-159.144,27.432],[-150.036,46.512],[-145.667,66.91],[-135.076,75.861],[-129.413,77.141]],2.68,'paving');
  // Bury the round cap in the east footway, short of the Xiuqi edge line.
  B.path([[-150.036,46.512],[-165.337,55.348],[-166.226,55.528]],2.441,'pinkwalk');
  const cross=[[-149.39,108.041],[-136.612,93.137],[-122.977,76.321],[-116.5,76.431],[-108.45,67.533],
   [-108.895,44.318],[-115.316,35.28],[-125.676,34.389]];
  B.path([...cross.slice(0,2),[-136.2,86.5],[-136.9,82.9],[-136.3,80.09],[-133.825,77.109]],2.779,'path');
  B.path(cross.slice(2),2.779,'path');
  B.path([[-102.607,113.299],[-108.372,103.126],[-107.327,78.949]],2.511,'path');
  B.path([[-136.109,93.339],[-130.545,112.987],[-123.863,128.969]],2.583,'path');
  B.path([[-115.19,35.566],[-117.197,3.994],[-119.759,-11.364],[-126.139,-15.628]],2.335,'pinkwalk');
  // The covered walk in the west garden. The two-colour paving runs
  // between the seats and meets the existing open footpaths at each end.
  const pergola=at(-108.593,55.49,-.015);
  pergola.ground([[-2.038,-12.496],[2.063,-12.496],[2.063,12.511],[-2.038,12.511]],'squaretile');
  pergola.ground([[-1.286,-12.49],[1.286,-12.49],[1.286,12.51],[-1.286,12.51]],'pinkwalk');
  // The climbers are rooted on the lawn side of the piers. The woody
  // leaders continue over the bearers, visible under the winter canopy.
  function climber(x,z,sign,phase){
    const stem=t=>[x+sign*(.278+.037*cos(t*1.76+phase)),.133*t-.043,
      z+.124*sin(t*.493+phase)+.061*cos(t*.947+phase)];
    const leader=t=>[x+sign*(.321+.044*cos(t+phase)),3.211+.098*sin(t*1.91),z+t*.402];
    const old=forcedLOD;
    try{
      forcedLOD=1;
      for(let j=0;j<24;j++){
        const d=.029-j*.00063;
        pergola.rod(stem(j-.043),stem(j+1.043),d,j%3?'#574934':'#6b5137',6,'bark');
      }
      pergola.beam(stem(24),leader(0),.039,.037,'#674e38','bark');
      for(let j=-4;j<4;j++)pergola.beam(leader(j),leader(j+1),.035,.034,'#69523b','bark');
      forcedLOD=2;
      // Secondary shoots catch the post and then fork into the timber
      // braces. Keep the lower branches behind the backs of the seats.
      for(const j of [6,13,18]){
        const a=stem(j),b=stem(j+2),c=stem(j+4),d=sign*sin(phase+j);
        b[2]+=.203*d;
        c[2]+=.119*d;
        pergola.beam(a,b,.021,.022,'#6e4e31','bark');
        pergola.beam(b,c,.014,.014,'#58442f','bark');
        pergola.beam(b,[x+sign*.201,c[1]-.095,z+.172*d],.012,.013,'#66533f','bark');
      }
      for(let j=-3;j<=3;j++){
        const a=leader(j),dx=.328*cos(phase+j),b=[a[0]+dx,2.921+.112*sin(j*4.6),a[2]+.162];
        pergola.beam(a,b,.021,.019,'#634d36','bark');
        for(const d of [-1,1]){
          const tip=[b[0]+d*.143,b[1]-.194-.085*cos(j+d+phase),b[2]+d*.051];
          pergola.beam(b,tip,.012,.012,'#53482e','bark');
        }
      }
    }finally{forcedLOD=old}
  }
  for(const sign of [-1,1]){
    const x=1.826*sign;
    for(let j=-3;j<=3;j++){
      const z=3.721*j;
      pergola.block(x,z,.488,.523);
      // Keep the four arrises level with the old pier. A narrower core
      // makes a shaded recess between them, visible from the side path.
      pergola.box(x,1.444,z,.354,2.356,.393,'#a8957e');
      pergola.box(x,.18,z,.572,.328,.628,'#aa987f');
      pergola.box(x,2.703,z,.621,.294,.692,'#c8b496');
      pergola.box(x,.354,z,.598,.052,.642,'#e1cdaa',0,'granite');
      pergola.box(x,2.598,z,.639,.056,.711,'#ae906d',0,'granite');
      pergola.box(x,2.852,z,.666,.061,.754,'#ecdbb4',0,'granite');
      for(const u of [-1,1]){
        for(const v of [-1,1])
          pergola.box(x+u*.168,1.462,z+v*.183,.14,2.239,.15,'#d4c5ac');
        // Knees run along the bench lines, well above head height.
        pergola.beam([x,2.206,z+u*.139],[x,2.859,z+u*.791],.141,.116,'#65503c','wood');
        pergola.box(x,2.345,z+u*.261,.208,.164,.082,'#473e34',0,'metal');
      }
      if(j!==3&&(j+sign)%2===0)climber(x,z,sign,j*1.171);
    }
    for(const j of [-3,-1,1,2]){
      const z=3.721*(j+.5);
      pergola.box(x,.383,z,.503,.122,3.202,'#8a7057');
      for(let i=-2;i<=2;i++)
        pergola.box(x+i*.115,.477,z,.104,.066,3.204,i%2?'#664938':'#78513a',0,'wood');
      pergola.block(x,z,.561,3.253);
      for(const q of [-1,1]){
        const r=z+q*1.049;
        pergola.box(x,.203,r,.446,.399,.287,'#b9a389');
        pergola.box(x,.061,r,.476,.129,.361,'#a49683',0,'granite');
        pergola.box(x,.42,r,.559,.054,.102,'#574c40',0,'metal');
      }
      const [u,v]=pergola.pt(x,z);benchSpots.push({x:u,z:v,a:pergola.a-sign*PI/2,y:pergola.y});
    }
    pergola.box(x,2.913,0,.298,.306,24.369,'#5e4938',0,'wood');
  }
  for(let j=-25;j<=25;j++){
    const z=.477*j;
    pergola.box(0,3.132,z,4.655,.199,.128,'#594433',0,'wood');
    // Narrow scarf cuts along the tips cast a broken strip of shade.
    for(const k of [-1,1])
      pergola.beam([k*2.298,3.143,z],[k*2.454,3.191,z],.128,.093,'#72543e','wood');
    if(!(j%4))pergola.box(0,3.029,z,4.801,.232,.168,'#654936',0,'wood');
    // Tuck a warm recessed fitting under selected ties. The walking
    // aisle and the seats retain their original width and collision.
    if(abs(j%16)===8){
      pergola.box(0,2.909,z,.556,.053,.156,'#433d35',0,'metal');
      pergola.box(0,2.879,z,.481,.019,.113,'#ffe1ab',0,'lit');
      pergola.light(0,2.806,z,.947,'#ffdda8');
    }
  }
  for(let j=0;j<12;j++){
    const side=j%2?1:-1,x=side*1.71,z=-11.426+1.832*j;
    courtClump(pergola,x,3.229,z,.621,.212,1.146,'#596f32','summerBloom');
    // Start on a rafter and taper the hanging shoots towards their tips.
    // Preserve the planting seed used by the magnolias below.
    let previous=[x,3.19,.477*round(z/.477)];
    for(let k=0;k<3;k++){
      const p=[x+side*(.094*k+.084*rng()),3.106-k*.159,z+.096*rng()];
      pergola.beam(previous,p,.021,.022,'#6f5539','bark');
      courtClump(pergola,...p,.188-.045*k,.134-.017*k,.205-.041*k,'#527039','summerBloom');
      previous=p;
    }
  }
  const ball=at(-107.152,71.322);
  ball.block(0,0,1.596,1.617);
  ball.cyl(0,.104,0,1.32,1.48,.307,'#b5aba0',20);
  ball.cyl(0,.302,0,.918,.986,.203,'#7a7268',20);
  ball.oval(0,.972,0,.61,.61,.61,'#c3b3a5','stone',18);
  // Newly planted magnolias line the west side of the academic wing.
  for(let z=-23.421;z<73;z+=5.28+rng()*.732){
    if(z>30&&z<39)continue;
    const x=-122.27+(z+26)*.032;
    magnolia(x,z)
  }
  // Keep the tripods on the grass on both sides of the service drive.
  for(let j=0;j<4;j++)magnolia(-117.757+j*1.94,81.272+j*5.178);
  for(let j=0,x=-103.655+rng()*.067;j<3;j++)magnolia(x+2.066*j,106.386+j*3.254);
  for(const [x,z,h,kind] of [[-116.646,116.949,8.642,'pine'],[-115.95,123.08,6.655,'decid'],
    [-120.976,122.465,8.624,'ginkgo'],[-134.588,119.982,12.041,'pine'],[-139.954,121.291,6.826,'pine'],
    [-114.995,88.628,11.228,'pine'],[-111.72,87.038,10.912,'pine'],[-109.622,83.992,8.835,'pine'],
    [-114.971,65.555,11.335,'pine'],[-114.66,62,10.845,'pine'],[-114.712,59.21,12.285,'pine'],
    [-102.461,49.667,9.538,'pine'],[-102.527,46.26,11.096,'pine'],[-101.844,42.971,10.347,'pine'],
    [-106.849,134.968,8.374,'pine'],[-101.24,140.175,5.206,'pine'],[-97.379,143.191,8.397,'ginkgo'],
    [-81.093,171.753,11.629,'pine'],[-78.453,173.426,9.682,'pine'],[-81.023,176.069,9.619,'pine'],
    [-114.201,142.191,6.633,'decid'],[-122.349,143.189,5.797,'pine']])tree(x,z,h,kind);
  // Several uneven copses. Keep the crossings and all paths open between them.
  const clear=[loop,cross,[[-159,27],[-150,46],[-145.667,66.91],[-133.8,77]],
   [[-150,46],[-165,55],[-175,57]],[[-136.1,93.3],[-130.54,112.98],[-123.86,128.9]],
   [[-115.19,35.566],[-117.19,3.99],[-119.76,-11.36],[-126.14,-15.63]]];
  for(let i=0;i<230;i++){
    const x=-192.024+rng()*94.1,z=-20.532+rng()*145.22;
    if(x< -192.3+.374*(z+20)||x> -129&&z>78||x> -134&&z>104||x>-113&&z>40)continue;
    if(isRoad(x,z,4.95)||clear.some(p=>p.some((q,k)=>k&&segD2(x,z,p[k-1],q)<5.381)))continue;
    const kind=['decid','pine','ginkgo','decid','magnolia','pine','poplar'][i%7];
    const t=tree(x,z,6.9+4.396*rng(),kind,3.461);if(!t)continue;
    if(i%3===0)t.hedge(.724,.167,1.887,.452+1.341*rng(),1.631);
  }
  // Clipped lilac and cream ribbons follow the sandstone kerb.
  const rim=[[-134.761,129.095],[-127.73,128.419],[-120.853,127.726],[-116.44,127.375],
    [-111.95,126.897],[-110.69,126.288],[-110.703,125.343],[-111.46,123.998],[-116.677,116.573]];
  edge(rim,true,true,.099);
  bedding([[-130.523,128.273],[-116.47,126.91],[-112.083,126.439],[-111.347,125.963],[-111.396,125.506],[-115.816,118.708]],['#6f466e','#732755','#8a3f71','#794466']);
  bedding([[-129.6,127.699],[-115.57,126.186],[-112.839,125.871],[-112.299,125.176],[-115.726,120.14]],['#dfebe2','#ebe9dd','#c6d9b3']);
  // Workday plate and the lower "全路段" are legible in the 2026
  // photograph. This is a historical streetscape, not live guidance.
  const noStop=at(-116.645,126.794,1.898);
  noStop.cyl(0,1.677,0,.035,.041,3.39,'#b0b4ad',7,'metal');
  noStop.cyl(0,.037,0,.079,.133,.091,'#898b84',9,'metal');
  noStop.box(0,3.191,.057,.934,.661,.048,'#353d3d',0,'metal');
  noStop.box(0,3.191,.081,.907,.631,.014,ivory,0,'white');
  noStop.sign(0,3.407,.092,.836,.111,'机动车高峰期禁行','#2f3738');
  noStop.sign(0,3.263,.092,.424,.119,'工作日','#2f3738');
  noStop.sign(0,3.111,.092,.861,.092,'7:40-8:00、11:30-12:00','#2f3738');
  noStop.sign(0,2.971,.092,.873,.092,'13:00-13:30、17:00-18:00','#2f3738');
  noStop.oval(0,2.467,.092,.359,.359,.041,'#a82829','metal',18);
  noStop.oval(0,2.467,.121,.308,.308,.031,blue,'metal',18);
  for(const s of [-1,1])noStop.beam([-.224,2.467-.224*s,.164],[.224,2.467+.224*s,.164],.058,.039,'#b83638');
  noStop.box(0,1.945,.054,.738,.204,.031,ivory,0,'metal');
  noStop.sign(0,1.945,.081,.558,.151,'全路段','#283135');
  // From the flower border the unpainted back of the pressed disc and
  // the two rails clamping it to the post are at eye level.
  const disc=Array.from({length:24},(_,i)=>[.354*cos(TAU*i/24),2.467+.354*sin(TAU*i/24),.046]);
  noStop.face(disc,'#acb3b0','metal');
  for(const [y,w] of [[3.263,.543],[3.09,.543],[2.589,.594],[2.349,.594],[1.945,.594]]){
    noStop.box(0,y,.029,w,.041,.051,'#858e8b',0,'metal');
    noStop.cyl(0,y,0,.054,.054,.049,'#767e7d',7,'metal');
    for(const s of [-1,1])noStop.box(s*(w*.5-.032),y,.001,.021,.021,.014,'#636a69',0,'metal');
  }
  noStop.block(0,0,.14,.14);
  // The blades follow the tangents of the two named roads, pointing
  // into the actual branches. Their names come from the map. No small
  // compass text can be read on the photograph.
  const pole=at(-112.69,123.287);
  pole.block(0,0,.206,.206);
  pole.box(0,1.571,0,.143,3.208,.141,'#a7aba7',0,'metal');
  pole.box(0,.089,0,.208,.191,.241,iron,0,'metal');
  pole.box(0,3.201,0,.179,.139,.174,'#2472ac',0,'metal');
  for(const [name,p,q,h] of [['修齐路',xi[4],xi[3],2.967],['汇英路',hui[3],hui[2],2.674]]){
    const a=-atan2(q[1]-p[1],q[0]-p[0]);
    const blade=pole.frame(.857*cos(a),-.857*sin(a),a,h);
    blade.box(0,0,0,1.583,.279,.071,'#b8bfbe',0,'metal');
    for(const angle of [0,PI]){
      const g=blade.frame(0,0,angle);
      g.box(0,0,.037,1.543,.248,.012,blue,0,'metal');
      g.sign(0,0,.047,1.104,.183,name,'#f0f0e7');
    }
  }
  // Single flared lantern, young braced tree and clipped dark foliage
  // frame the opening between the two footways.
  const lantern=at(-114.741,120.37);
  lantern.block(0,0,.183,.183);
  lantern.cyl(0,1.273,0,.039,.067,2.588,'#334842',8,'metal');
  lantern.cyl(0,.152,0,.073,.108,.349,'#314640',8,'metal');
  lantern.cyl(0,2.553,0,.128,.061,.141,'#2b3c39',8,'metal');
  lantern.cyl(0,2.778,0,.222,.106,.314,'#efe2c1',8,'lit');
  lantern.cyl(0,2.953,0,.256,.253,.061,'#32413f',8,'metal');
  lantern.cyl(0,3.019,0,.065,.252,.084,'#374845',8,'metal');
  lantern.light(0,2.794,0,.82);
  const young=at(-115.95,123.08);
  for(let i=0;i<3;i++){
    const brace=young.frame(0,0,i*TAU/3+.126);
    brace.beam([0,brace.g(0,1.16)-.034,1.16],[0,1.934,.068],.072,.069,'#896e4f','wood');
    brace.beam([0,brace.g(0,1.16)-.034,1.16],[0,.793,.719],.084,.08,'#407c6e','metal');
    brace.box(0,brace.g(0,1.16)+.125,1.16,.085,.295,.093,'#746142',0,'wood');
  }
  young.cyl(0,1.884,0,.149,.155,.113,'#444942',8,'metal');
  for(const [x,z,h] of [[-120.128,124,4.466],[-121.943,124.31,5.846],[-123.81,123.971,5.118]]){
    const g=at(x,z);
    g.cyl(0,.521,0,.067,.102,1.197,'#5e5040',11,'bark');
    g.block(0,0,.166,.163);
    courtClump(g,0,h*.528,0,1.232,h*.47,1.146,'#436738','evergreen','cypress');
    courtClump(g,.482,h*.421,.411,.963,h*.321,.787,'#527037','evergreen','cypress');
  }
  for(const [x,z,a] of [[-121.94,99.182,-1.09],[-128.854,79.249,0],[-124.08,22.743,1.58],
    [-95.779,130.04,.73],[-109.503,143.53,-1.47]]){
    if(B.free(x,z,.29)&&!isRoad(x,z,.294))B.lamp(x,z,4.731)
  }
  for(const [x,z,a] of [[-133.665,97.323,.731],[-104.697,40.151,-1.176],[-104.341,66.046,-.828],
   [-141.883,73.514,-.91],[-145.432,40.281,1.415],[-151.72,89.39,.179],[-107.91,143.477,PI],[-104.688,143.358,PI]]){
    if(B.free(x,z,1.126)&&!isRoad(x,z,.986))B.bench(x,z,a)
  }
  for(const [x,z,a] of [[-121.541,60.387,-1.54],[-97.571,141.515,PI],[-80.812,168.406,-PI/2]]){
    const bin=at(x,z,a);bin.block(0,0,1.289,.598);campusBin(bin)
  }
}

// Corner of the 10/406 station. The two public roads are separate
// polylines in OSM. Join them with continuous kerbs, a paved waiting area
// and the short access across the pedestrian gate.
function westStreetCorner(B,snow=null){
  const road=arrivalRoad([[-116.6,165],[-128,169.6],[-163.9,195.5],[-206.8,238.7],[-225.6,257.6]],[0,4.887,8.766,4.299,0]);
  const stone='#b6b6a9',ivory='#e4e3d9',slate='#435561',rng=randomSeed(4060917);
  const at=(x,z,a=0)=>B.frame(x,z,a,B.g(x,z));
  const p=(s,r=0)=>{const {x,z}=road(s,r);return [x,z]};
  const h=(pt,y=.061)=>[pt[0],B.g(...pt)+y,pt[1]];
  function step(a,b,unit,draw){
    const n=Math.ceil((b-a)/unit);
    for(let i=0;i<n;i++)draw(mix(a,b,i/n),mix(a,b,(i+1)/n),i)
  }
  function line(a,b,r,width,color=ivory,lift=.034){
    step(a,b,1.419,(s,t)=>B.face([h(p(s,r-width/2),lift),h(p(t,r-width/2),lift),h(p(t,r+width/2),lift),h(p(s,r+width/2),lift)],color,'flat'))
  }
  function segment(a,b,raised=true){
    B.beam(h(a,raised?.039:-.041),h(b,raised?.039:-.041),.239,.167,stone,'stone')
  }
  function border(points){
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      step(0,1,1.48/hypot(a[0]-b[0],a[1]-b[1]),(s,t)=>{
        const pt=u=>[mix(a[0],b[0],u),mix(a[1],b[1],u)];
        segment(pt(s),pt(t))
      })
    }
  }
  function islands(path){
    for(let i=1;i<path.length;i++){
      const [a,b]=[path[i-1],path[i]],angle=atan2(b[0]-a[0],b[1]-a[1]);
      step(0,1,.588/hypot(b[0]-a[0],b[1]-a[1]),(s,t,j)=>{
        const f=at(mix(a[0],b[0],s),mix(a[1],b[1],s),angle);
        const h=.246+rng()*.117;
        courtClump(f,0,h,.29,.557,h,.574,j%3?'#497040':'#597734');
        if(j%3!==1){
          courtClump(f,-.129,h+.144,.417,.212,.171,.197,j%2?'#c64a57':'#e56159','petal','bloom');
          courtClump(f,.037,h+.224,.197,.159,.127,.167,j%2?'#ede4bb':'#fba59a','petal','bloom')
        }
      })
    }
  }
  const to=105.692;
  const path=[p(0)];
  step(0,to,1.735,(_,s)=>path.push(p(s)));
  B.path(path,12.072,'asphalt');
  // Follow the same bend as the paving by the 10 / 406 bus stop.
  (B.studentWalks??=[]).push({path:[28,44,48,50,52,54,57,59,74,93].map(s=>p(s,7.805))});
  for(const k of [-1,1]){
    const side=[p(k>0?12.67:16.8,7.805*k)];
    step(k>0?12.67:16.8,to,1.674,(_,s)=>side.push(p(s,7.805*k)));
    if(k>0){B.path(side,3.116,'paving');B.path(side,.402,'pinkwalk')}
    step(k>0?12.769:16.8,to,1.471,(s,t)=>{
      const raised=!(t>21.401&&s<25.708)&&!(t>49.84&&s<53.941)&&!(t>96.339&&s<100.544);
      segment(p(s+.006,k*6.128),p(t-.006,k*6.128),raised)
    });
    for(const [a,b] of [[15.09,20.6],[26.34,49.61],[54.966,95.617],[101.19,to]])line(a,b,k*.111,.111,'#e8b248');
    for(const [a,b] of [[27.41,49.76],[54.941,95.661]])line(a,b,k*5.674,.129);
    for(const a of [30.614,64.415,75.014,86.39])line(a,a+4.197,k*2.86,.104);
    for(const s of [27.72,55.611,102.012]){
      const u=s-5.867;
      line(k>0?s:u,k>0?s+.191:u+.191,k*2.941,5.549)
    }
    for(let j=0;j<3;j++){
      const s=36.83+j*25.06,q=road(s,5.869*k);
      const f=at(q.x,q.z,atan2(q.dx,q.dz));
      f.box(0,.017,0,.312,.026,.836,'#3e4045',0,'metal');
      for(let i=-4;i<=4;i++)f.box(0,.032,.077*i,.269,.008,.034,'#697272',0,'metal')
    }
  }
  for(const station of [23.497,52.062,98.475]){
    for(let j=-6;j<=6;j++)line(station-1.779,station+1.779,.873*j,.415,ivory,.048)
  }
  // Intersection flare and the rounded outer edge of the garden. The
  // passenger door and pedestrian turnstile share an uninterrupted walkway.
  const gate=(s,r)=>{const q=lingshuiDrive(s,r);return [q.x,q.z]};
  const rim=lingshuiWidth/2+.13;
  const bank=[p(16.8,-6.128),[-132.114,165.19],[-127.676,162.669],[-123.108,160.728],
    gate(-6.28,.48),gate(-5.43,2.16),gate(-4.44,3.2),gate(-3.25,3.81),gate(-1.84,rim),gate(0,rim)];
  const southApron=[p(12.769,6.128),gate(3.54,-10.83),gate(3.29,-8.16),gate(3.28,-6.62),
    gate(3.43,-5.52),gate(3.77,-4.73),gate(4.38,-4.22),gate(5.17,-rim)];
  // Fit the asphalt to the two turning arcs. A broad rectangular patch
  // would erase the new walk, leaving the pedestrian lights in traffic.
  B.ground([...bank,gate(5.17,rim-.13),...southApron.slice().reverse(),p(16.8,6.128)],'asphalt');
  // Cover the rounded end of the public road all the way to its kerb.
  B.ground([...bank,gate(5.17,rim),gate(5.17,12.686),[-99.135,151.467],[-96.12,149.218],[-96.88,146.646],
    [-122.967,146.294],[-131.292,144.014],[-141.22,147.15],[-144.528,156.337],[-139.336,164.741]],'paving');
  B.ground([[-141.22,147.15],[-139.834,139.753],[-128.517,138.43],[-128.616,145.619]],'paving');
  border(bank);
  // Two tangent turns between the north kiosk, the Lingshui footway
  // and the drop-off on the south side. Use the same line for the asphalt
  // and both sides of the dressed edge so the footway stays level.
  const lodge=B.frame(-91.21,159.24,-1.349);
  const q=(u,d)=>lodge.pt(u,d),edge=[q(-9.59,11.349)];
  function along(a,b,t){return [mix(a[0],b[0],t),mix(a[1],b[1],t)]}
  function turn(c,b,n){
    const a=edge.at(-1);
    for(let i=1;i<=n;i++){
      const t=i/n;
      edge.push(along(along(a,c,t),along(c,b,t),t));
    }
  }
  function run(b){
    const a=edge.at(-1);
    step(0,1,1.052/hypot(a[0]-b[0],a[1]-b[1]),(_,t)=>edge.push(along(a,b,t)));
  }
  const shoulder=q(-6.17,11.349),bend=gate(.232,12.686);
  turn(shoulder,along(shoulder,bend,.5),7);
  turn(bend,gate(2.955,12.686),9);
  run(gate(11.21,12.686));
  turn(gate(12.917,12.686),q(8.69,9.45),4);
  run(q(9.756,9.45));
  turn(q(11.339,9.45),q(11.339,7.867),8);
  run(q(11.339,4.954));
  turn(q(11.339,3.371),q(9.756,3.371),8);
  B.ground([...edge,q(-9.59,3.371)],'asphalt');
  const saved=forcedLOD;
  try{
    forcedLOD=1;
    const seam=edge.map((a,i)=>{
      const [x,z]=edge[max(0,i-1)],[u,v]=edge[min(edge.length-1,i+1)];
      const k=.113/hypot(u-x,v-z);
      return [[a[0]+k*(z-v),a[1]+k*(u-x)],[a[0]-k*(z-v),a[1]-k*(u-x)]];
    });
    for(let i=1;i<edge.length;i++){
      const [a,b]=seam[i-1],[c,d]=seam[i];
      const gap=.006/hypot(c[0]-a[0],c[1]-a[1]);
      const ends=(p,r)=>[h(along(p,r,gap),.017),h(along(r,p,gap),.017)];
      const tone=['#aaa598','#aaa79f','#9a988e','#aaa698','#b1ada0'][i%5];
      B.drape([...ends(a,c),...ends(d,b)],tone,'granite');
      B.drape([h(c,.013),h(d,.013),h(b,.013),h(a,.013)],'#5d5b55','granite');
    }
  }finally{forcedLOD=saved}
  const outer=[[-115.57,150.164],[-113.677,150.094],[-108.853,149.783],[-103.228,149.883],
    [-100.858,150.055],[-99.759,150.617],[-99.487,151.352],[-99.845,152.027],[-102.294,152.14],
    [-107.306,152.802],[-111.365,153.501],[-114.533,154.072],[-117.733,154.653],[-120.735,155.821],
    [-121.926,155.478],[-122.33,154.787],[-122.647,150.361],[-121.878,149.35],[-116.426,149.647]];
  B.ground(outer,'lawn');border([...outer,outer[0]]);
  B.path([[-120.957,147.205],[-108.367,146.722]],1.163,'lawn');
  // Mature shrubs on the public side of the fence and an opening at the
  // west crossing, where pedestrians come up from the opposite pavement.
  for(const [x,z,h,type] of [[-120.059,152.754,7.608,'pine'],[-115.57,150.899,8.84,'ginkgo'],
    [-111.836,151.113,8.348,'decid'],[-107.737,150.895,6.828,'pine'],[-102.911,151.114,6.374,'magnolia'],
    [-81.966,180.817,8.627,'pine'],[-87.504,179.859,7.523,'decid'],[-73.641,172.633,10.461,'pine']]){
    if(B.free(x,z,.773)&&!isRoad(x,z,.189))B.tree(x,z,h,type)
  }
  islands([[-120.912,155.005],[-118.506,154.04],[-116.639,153.726],[-111.43,152.849],[-106.44,152.1],[-101.346,151.026]]);
  courtHedge(B,-118.635,150.389,5.634,.974,1.285,-.047);
  courtHedge(B,-114.686,146.941,13.537,1.296,.847,.038);
  courtHedge(B,-86.025,176.503,7.234,.943,1.13,-1.101);
  const near=[[-92.682,174.557],[-88.949,181.533],[-87.14,183.872],[-82.888,181.883],[-86.128,176.321],[-88.43,172.166]];
  B.ground(near,'lawn');border(near.slice(0,3));
  islands([[-88.435,173.132],[-87.244,175.773],[-84.871,179.331],[-84.421,180.461]]);
  // Hydrangeas under the existing trees at the southwest gate. The
  // shared material changes the spent flower heads to brown in winter.
  for(const [x,z] of [[-119.1,152.32],[-116.81,152.06],[-114.42,151.49],[-109.73,151.07],
    [-105.04,150.6],[-89.745,176.332],[-88.22,178.18],[-86.26,180.62]]){
    const f=at(x,z);
    if(!f.free(0,0,.434))continue;
    for(let i=0;i<5;i++){
      const a=i*2.512+x,h=.492+.134*cos(i*2.17+z),u=.37*sin(a),v=.29*cos(a);
      f.beam([u*.239,0,v*.226],[u,h,v],.019,.023,'#624928','bark');
      courtClump(f,u,.607*h,v,.251,h*.516,.247,i%2?'#416236':'#537242');
      courtClump(f,u,h+.066,v,.151,.132,.154,i%3?'#9f90c3':'#dbb5c5','hydrangea','bloom');
    }
  }
  // Bicycle parking on the back side of the shops follows the covered walk.
  const diagonal=[[-80.789,170.382],[-77.159,175.602],[-72.969,181.55],[-64.362,194.7],[-58.1,203.886]];
  B.path(diagonal,3.264,'squaretile');
  for(const [x,z,l] of [[-79.686,166.744,5.113],[-62.956,171.957,7.865]]){
    if(!B.free(x,z,.574))continue;
    courtHedge(B,x,z,l,.703,.93,.136);
    // Plant in a cut-out in the paving. Keep the low granite edging
    // below the foliage and follow the slope along each individual run.
    const bed=at(x,z,.136),end=l*.5+.082;
    bed.ground(rectAt(0,0,2*end,1.078),'treewell');
    // Low folded leaves emerge from gaps in the front of the bed.
    // Keep the roots in the soil and out of the paving under the lip.
    const greens=randomSeed(round(327*x+7381*z));
    for(let u=-end+.17;u<end-.11;u+=.135+.323*greens()){
      const h=.074+.099*greens(),v=.451-.023*greens();
      courtClump(bed,u,bed.g(u,v)+h*.91,v,.117+h*.529,h,.108,
        pick(['#3c5c32','#5f7636','#516843','#547241'],greens),'leaf','rosette',2)
    }
    const lip=(u,v)=>[u,bed.g(u,v)+.012,v];
    for(const s of [-1,1]){
      step(-end,end,1.31,(a,b,j)=>{
        bed.beam(lip(a+.003,s*.535),lip(b-.003,s*.535),.087,.098,
          j%3===1?'#a7a394':'#b0ab9c','granite')
      });
      bed.beam(lip(s*(end+.0435),-.5785),lip(s*(end+.0435),.5785),.087,.098,'#aea899','granite')
    }
  }
  for(const [x,z] of [[-75.927,173.796],[-69.91,181.793],[-63.079,191.161],[-56.417,201.079]]){
    if(B.free(x,z,.71))B.lamp(x,z,4.394)
  }
  // Truncated end strips are resolved as curves at the branching corners.
  B.ground([[-78.926,144.268],[-74.908,143.891],[-67.712,145.142],[-62.366,146.813],[-74.553,151.044],[-79.566,149.644]],'asphalt');
  B.path([[-97.531,149.527],[-97.561,148.244],[-98.432,147.946],[-102.466,148.183],[-109.313,148.51],[-121.216,148.368],[-123.33,148.419],
    [-130.735,146.094],[-138.583,148.546]],1.83,'paving');
  B.path([[-122.381,158.211],gate(-8.14,3.37),gate(-6.51,5.32),gate(-4.85,6.32),
    gate(-3.18,6.86),gate(7.484,6.86)],.354,'pinkwalk');
  // City-side entry between the bank, shop passage and the bus stop.
  B.ground([...southApron,gate(5.17,-12.686),[-123.238,186.533],[-131.716,190.465],[-140.95,195.668]],'paving');
  border(southApron);
  B.path([p(12.769,7.805),gate(5.95,-10.33),gate(5.92,-8.52),gate(6.23,-7.49),
    gate(6.74,-7.03),gate(7.484,-6.86)],.354,'pinkwalk');
  // The break between the bank and the adjacent short block is a paved
  // alley. Carry the tile under both frontages so no triangle of turf shows
  // through where the local axes meet the diagonal public footway.
  B.ground([[-150.16,197.541],[-141.328,191.169],[-134.481,186.542],[-128.422,182.056],
    [-124.563,179.332],[-120.95,180.351],[-114.879,189.39],[-118.565,195.442],
    [-128.752,196.261],[-136.171,201.178],[-141.246,204.379],[-149.223,202.895]],'paving');
  B.path([[-136.715,191.988],[-133.364,196.66],[-129.34,202.402],[-125.505,208.399]],4.115,'path');
  B.path([[-139.239,189.119],[-137.856,190.603],[-136.03,189.216],[-128.93,183.907],
    [-125.47,182.565],[-123.756,181.368],[-121.144,181.678],[-115.603,190.123]],.389,'pinkwalk');
  const island=at(-125.472,178.451,.382);
  island.cyl(0,.068,0,1.031,1.171,.237,'#a99c84',18);
  island.cyl(0,.191,0,.964,.979,.082,'#60513f',18);
  island.block(0,0,1.675,1.48);
  island.tree(0,0,6.733,'ginkgo');
  for(let j=0;j<11;j++)island.oval(.713*cos(j*TAU/11),.302,.713*sin(j*TAU/11),.296,.228,.267,'#6f8034','leaf',7);
  // The BC02 view shows the double streetlight almost in line with
  // the near zebra crossing, on the rounded, planted corner of the verge.
  const lamp=at(-105.683,151.946,.623);
  B.continuous(()=>{
    lamp.block(0,0,.323,.312);
    lamp.cyl(0,.223,0,.212,.263,.453,'#aba285',12,'stone');
    lamp.cyl(0,4.885,0,.069,.159,9.384,'#e5dfd1',10,'metal');
    for(const s of [-1,1]){
      const a=[0,8.666,0],b=[s*.912,9.334,0],c=[s*1.514,9.57,0],d=[s*2.528,9.691,0];
      lamp.rod(a,b,.069,ivory,8);lamp.rod(b,c,.067,ivory,8);lamp.rod(c,d,.063,ivory,8);
      lamp.rod([0,9.253,0],c,.041,ivory,7);
      lamp.oval(2.622*s,9.717,0,.634,.101,.285,ivory,'metal',10);
      snow?.hood(lamp,2.622*s,9.717,0,.641,.101,.288,.076);
      lamp.oval(2.636*s,9.638,0,.541,.061,.219,'#fff5d6','lit',10);
      lamp.light(2.613*s,9.526,0,1.916);
    }
  });
  const warning=at(-129.72,179.594,-.76);
  warning.cyl(0,1.793,0,.058,.068,3.634,'#a3a99f',7,'metal');
  warning.block(0,0,.178,.178);
  for(const side of [0,PI]){
    const f=warning.frame(0,0,side);
    f.box(0,3.111,.063,.784,.779,.085,'#235b8a',0,'metal');
    f.face([[-.362,2.813,.116],[.361,2.813,.116],[0,3.431,.116]],ivory,'flat');
    f.oval(0,3.245,.127,.039,.041,.012,slate,'flat');
    for(const s of [-1,1]){
      f.beam([0,3.137,.128],[s*.086,2.918,.128],.032,.026,slate);
      f.beam([0,3.14,.128],[s*.117,3.083,.128],.041,.031,slate)
    }
    for(let j=-2;j<=2;j++)f.box(j*.102,2.887,.132,.059,.028,.018,slate,0,'flat');
    f.sign(0,2.497,.067,1.001,.269,'凌 水 路',ivory,'#265a82')
  }
}
