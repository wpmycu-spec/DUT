// 东山体育区、两座田径场和分散球场。所有尺寸为米，局部坐标 z 正向为建筑正面。
function buildSports(B,checkpoint){return assembleInStages(assembleSports(B),checkpoint)}
const sportsSites={
  seven:[108.86,-589.14,.007],
  mingde:[170.77,-598.68,Math.PI/2+.019],
  fujia:[-396.18,23.54,.04],
  main:[202,276,0],
  west:[-1088,-496,-.226]
};
// The 2024 handover counts individual courts. A later closure notice
// names three tennis areas. Model one pair under the first gate.
// Stay inside both kerbs where the southern road turns towards the hotel.
// [sport, number, west, east, north, south, gate Z, lamps per mast]
const hongyuanCourts=[
  ['basket',1,417.9,443.72,198,251,215.67,4],
  ['basket',2,417.9,443.72,251,304,268.67,5],
  ['volley',0,425.75,444.6,304,331.9,311.2,4],
  ['tennis',1,416.9,444.84,331.9,368.6,343.46,5],
  ['tennis',2,418.1,446.14,368.6,400.8,379.1,4],
  ['tennis',3,428.8,449.39,407,455.04,418.9,4]
];
// 13:00–14:20, BV1GkmTzyERG. The coarse survey put Mingde Road
// on the football turf. The road passes *below* the two fences. Recut
// only the three 4 m grid columns between them. Neither touchline moves.
// Taper the kerbs into the bend and the existing grey dormitory section.
function gradeMingdeCourts(){
  const {step,x0,z0,nx}=dem;
  const level=round(terrain(...sportsSites.seven)*100);
  for(let j=Math.ceil((-624-z0)/step);z0+j*step<=-552;j++){
    const z=z0+j*step;
    const depth=(40-17*smooth((z+601)/45))*smooth((z+625)/20)*smooth((-z-548)/17);
    for(let i=Math.ceil((144-x0)/step);x0+i*step<=152;i++){
      heights[j*nx+i]=level-round((x0+i*step===152?.74:1)*depth);
    }
  }
}
// Each width has its own template. Preserve the circular sections and
// meet at a shared 45-degree cut, even when viewed from inside the goal.
function goalFrame(width,h,d,level){
  const g=new FittingMesh(),near=level===0,mid=level<2;
  const w=width/2,high=h>2.1,top=d*(high?.57:.287);
  const n=[16,10,6,4][level],thin=[10,6,4,4][level];
  const white='#f8f5e8',metal='#e4e2d7',edge='#bdc2bd',ink='#596268';
  g.tube([-w,h,0],[w,h,0],.062,n,white,0,-1,1);
  g.tube([-w,.067,d],[w,.067,d],.044,thin,edge);
  g.tube([-w,h,top],[w,h,top],.032,thin,metal);
  for(const s of [-1,1]){
    const x=s*w;
    g.tube([x,.03,0],[x,h,0],.062,n,white,0,0,-s);
    g.tube([x,h,0],[x,h,top+.024],.042,thin,white,2);
    g.tube([x,h,top],[x,.067,d],.04,thin,metal);
    g.tube([x,.067,0],[x,.067,d+.026],.041,thin,metal,2);
    if(!high)g.tube([x,.31,0],[x,.067,d*.37],.022,thin,metal);
    if(!mid)continue;
    // Socket, coupling rings and the two bolts facing away from play.
    g.tube([x,.028,0],[x,.131,0],.078,n,edge,2);
    g.tube([x,h-.171,0],[x,h-.105,0],.066,n,metal,3);
    g.tube([x-s*.182,h,0],[x-s*.096,h,0],.066,n,metal,3);
    g.tube([x,.067,d-.178],[x,.067,d-.083],.048,thin,edge,3);
    if(!near)continue;
    g.tube([x,.131,0],[x,.145,0],.072,n,ink,2);
    for(const y of [.091,h-.14])
      g.tube([x+s*.053,y,0],[x+s*(y<.15?.086:.075),y,0],.015,6,ink,2);
    g.tube([x-s*.135,h,.061],[x-s*.135,h,.077],.014,6,ink,2);
    // Cord clips on the back of the uprights. The inner edge of each
    // sleeve reaches the outside edge of the net.
    const count=round(h/.305);
    for(let j=1;j<count;j++){
      const y=j*h/count;
      g.tube([x,y,.048],[x,y,.084],.013,6,edge,2);
    }
  }
  if(near){
    const count=round(width/.39);
    for(let i=1;i<count;i++){
      const x=width*(i/count-.5);
      g.tube([x,h,.05],[x,h,.087],.013,6,edge,2);
    }
  }
  return g.geometry();
}


function tintFieldVertex(faces,i,brightness){
  for(let k=4*i;k<4*i+3;k++)faces.c[k]=round(faces.c[k]*brightness);
}
// Truncate an icosahedron a third of the way along each edge. The five
// neighbours of each vertex bound a dark panel; each face gives a hexagon.
function matchBall(b,faces,x,z,tilt,ink,level,turf){
  const [cx,y,cz]=b.wp([x,b.g(x,z)+level,z]),phi=(1+sqrt(5))/2;
  const poles=[],rotation=new T.Euler(tilt,b.a+tilt*2,.37);
  for(const s of [-1,1])for(const t of [-phi,phi])
    poles.push(V3(0,s,t),V3(t,0,s),V3(s,t,0));
  for(const p of poles)p.normalize().applyEuler(rotation);
  const cut=(i,j)=>poles[i].clone().lerp(poles[j],1/3).normalize();
  const point=(p,r)=>[cx+p.x*r,y+.108+p.y*r,cz+p.z*r];
  function panel(corners,color){
    const mid=V3(),light=corners.length===6;
    for(const p of corners)mid.add(p);
    mid.normalize();
    // A projected midpoint rounds each edge. Recess the seam only on
    // the ivory side of a dark panel so the joints stay fine at scale.
    const ring=corners.flatMap((p,i)=>[p,p.clone().add(corners[(i+1)%corners.length]).normalize()]);
    const rim=ring.map(p=>point(p,.109)),top=point(mid,.11);
    const inner=light?ring.map(p=>p.clone().lerp(mid,.024).normalize()):ring;
    const skin=light?inner.map(p=>point(p,.11)):rim;
    // Close the fan with a repeated rim vertex so neighbouring
    // triangles share the centre and their radial normals.
    polygonFace([top,...skin,skin[0]],color,'flat',null,[mid,...inner,inner[0]],faces);
    if(light)for(let i=0;i<ring.length;i++){
      const j=(i+1)%ring.length;
      polygonFace([rim[i],rim[j],skin[j],skin[i]],'#737a79','flat',null,
        [ring[i],ring[j],inner[j],inner[i]],faces);
    }
  }
  const start=faces.count;
  poles.forEach((p,i)=>{
    const u=V3(0,1,0).cross(p).normalize(),v=p.clone().cross(u);
    const bearing=q=>atan2(q.dot(v),q.dot(u));
    const near=poles.filter(q=>q!==p&&p.dot(q)>0).sort((a,b)=>bearing(a)-bearing(b)).map(q=>poles.indexOf(q));
    panel(near.map(j=>cut(i,j)),ink);
    near.forEach((j,h)=>{
      const k=near[(h+1)%5];
      if(i<j&&i<k)panel([cut(i,j),cut(j,i),cut(j,k),cut(k,j),cut(k,i),cut(i,k)],'#f7f5ea');
    });
  });
  for(let i=start;i<faces.count;i++)tintFieldVertex(faces,i,.69+.31*smooth((faces.p[i*3+1]-y)*9));
  // Fade the contact into the raised strips of artificial turf.
  const edge=a=>[cx+sin(a)*.154,y+.002,cz+cos(a)*.154];
  for(let i=0;i<16;i++){
    polygonFace([[cx,y+.002,cz],edge(i*TAU/16),edge((i+1)*TAU/16)],turf,'lawn',null,null,faces);
    tintFieldVertex(faces,faces.count-3,.21);
  }
}

// Loose equipment and verge planting at the 77 pitches. Use just the
// nearby surface batch, without changing the turf, gates or walk grid.
function sevenFieldDetails(b){
  const faces=new CampusFaces(2);
  // A small kit bag and flask share the north end of the east bench.
  // The middle slats stay clear of the seated player and their hands.
  function kit(q){
    // Keep the small fittings on the same visibility range as their
    // parent surfaces, even across a boundary between scenery tiles.
    function trim(part,x,y,z,w,h,d,c,a=0,m='flat'){
      const t=part.frame(x,z,a,y);
      const ring=k=>[[-w,-d],[w,-d],[w,d],[-w,d]].map(([u,v])=>[u/2,k*h/2,v/2]);
      const lo=ring(-1),hi=ring(1);
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        t.face([lo[i],hi[i],hi[j],lo[j]],c,m,faces);
      }
      t.face(lo,c,m,faces);
      t.face(hi.reverse(),c,m,faces);
    }
    const start=faces.count,bag=q.frame(-.547,-.079,-.065,.4815);
    const navy='#223448',blue='#365767',web='#bd8950';
    const profile=[[-.087,0],[.087,0],[.099,.026],[.093,.111],[.069,.151],[.03,.167],
      [-.037,.167],[-.074,.147],[-.096,.099],[-.098,.026]];
    function hoop(x,s=1){
      return profile.map(([z,y])=>[x,.074+(y-.074)*s,z*s]);
    }
    const rings=[hoop(-.163,.85),hoop(-.144),hoop(.144),hoop(.163,.85)];
    for(let i=0;i<3;i++)for(let j=0;j<profile.length;j++){
      const a=rings[i],b=rings[i+1],k=(j+1)%profile.length;
      bag.face([a[j],b[j],b[k],a[k]],i===1&&j>1?blue:navy,'flat',faces);
    }
    for(const s of [-1,1]){
      bag.face(s<0?rings[0]:rings[3].slice().reverse(),navy,'flat',faces);
      const a=hoop(.092*s-.012,1.021),b=hoop(.092*s+.012,1.021);
      for(let j=1;j<9;j++)bag.face([a[j],b[j],b[j+1],a[j+1]],web,'flat',faces);
      // Fold the two webbing handles above the zipper.
      const loop=[[-.092,.153],[-.083,.194],[-.047,.224],[.049,.221],[.086,.193],[.092,.153]];
      const edge=(j,t)=>[loop[j][0]+t*loop[j][0],loop[j][1]+t*(loop[j][1]-.16),s*(.054-(loop[j][1]-.153)*.39)];
      for(let j=1;j<loop.length;j++)bag.face([edge(j-1,-.112),edge(j,-.112),edge(j,.112),edge(j-1,.112)],web,'flat',faces);
    }
    trim(bag,0,.169,0,.306,.006,.014,navy);
    trim(bag,.068,.173,.01,.026,.005,.009,'#d5c9ae',.45,'metal');
    trim(bag,0,.067,.099,.141,.073,.018,navy);
    trim(bag,-.028,.076,.109,.051,.014,.003,'#e4d8bb');

    const flask=q.frame(-.393,.114,.21,.4815);
    const enamel='#b3553d',lid='#233239',steel='#ccc9bd';
    const bands=[[0,.033],[.008,.038],[.031,.038],[.166,.038],[.187,.034],[.198,.025],
      [.208,.025],[.21,.029],[.23,.029],[.238,.022]];
    const colors=[lid,lid,enamel,enamel,enamel,steel,lid,lid,lid];
    let last;
    for(const [i,[h,r]] of bands.entries()){
      const ring=Array.from({length:12},(_,k)=>flask.wp([r*sin(k*TAU/12),h,r*cos(k*TAU/12)]));
      if(last){
        const [y,w]=bands[i-1],ny=(w-r)/(h-y);
        const normals=ring.map((_,k)=>V3(sin(flask.a+k*TAU/12),ny,cos(flask.a+k*TAU/12)).normalize());
        for(let k=0;k<12;k++){
          const j=(k+1)%12;
          polygonFace([last[k],last[j],ring[j],ring[k]],colors[i-1],i===6?'metal':'flat',
            null,[normals[k],normals[j],normals[j],normals[k]],faces);
        }
      }
      last=ring;
    }
    polygonFace(last,lid,'flat',null,null,faces);
    for(let i=start;i<faces.count;i++)tintFieldVertex(faces,i,.64+.36*smooth((faces.p[3*i+1]-bag.y)*9));
    trim(flask,0,.241,0,.037,.008,.014,steel,0,'metal');
    // Wrap the scale around the two front facets of the bottle.
    for(let i=0;i<3;i++)for(const s of [-1,1]){
      const w=(.008+i*.003)*s,y=.096+i*.015,z=.039-abs(w)*.268;
      flask.face([[0,y,.039],[w,y,z],[w,y+.004,z],[0,y+.004,.039]],'#f8e5ba','flat',faces);
    }
  }

  // Alternate arching grasses with shorter, broad leaves around the
  // trunks. A local seed keeps other landscaping and tree choices intact.
  const rand=randomSeed(77082);
  // Give each bend its own surface normal so the back of a seed
  // head catches the same light as the stem below it.
  function blade(t,root,low,high,tip,c,m){
    t.face([root,low(-1),low(1)],c,m,faces);
    t.face([low(-1),high(-1),high(1),low(1)],c,m,faces);
    t.face([high(-1),tip,high(1)],c,m,faces);
  }
  function clump(x,z,h,broad){
    const q=b.frame(x,z,0,b.g(x,z));
    if(typeof groundShade==='function')groundShade(q.x,q.z,h*.91,h*.8,q.a,.68);
    const green=broad?['#577c41','#6f984b','#81a353']:['#96aa4f','#99a84c','#779643','#b3bb5f'];
    const phase=rand()*TAU,first=faces.count;
    for(let i=0;i<(broad?9:13);i++){
      const a=phase+i*2.4,u=sin(a),v=cos(a),height=h*(.57+rand()*.56);
      const reach=h*(.32+rand()*.86),w=h*(broad?.175:.039)*(.76+.51*rand());
      const p=(d,y,t=0)=>[u*d*reach+v*t*w,y*height,v*d*reach-u*t*w];
      const end=1.108-.754*reach/h,tip=p(1,end),c=green[i%green.length];
      if(broad){
        const root=p(.082,-.043),fold=p(.526,.732);
        for(const s of [-1,1]){
          const lo=p(.343,.50,s*.82),hi=p(.759,.37+end*.49,s*.77);
          q.facets([fold,root,lo,hi,tip],s<0?c:green[(i+1)%3],'leaf',faces);
        }
      }else{
        // The longest blades bow down at the tips, keeping a full base.
        const low=s=>p(.283,.50+end*.24,s),high=s=>p(.627,.426+end*.62,s*.69);
        blade(q,p(.067,-.056),low,high,tip,c,'leaf');
      }
    }
    for(let j=first;j<faces.count;j++)tintFieldVertex(faces,j,.58+.42*smooth((faces.p[3*j+1]-q.y)*2/h));
    if(broad)return;
    for(let j=0;j<3;j++){
      const t=q.frame(0,0,phase+j*2.1),r=h*(.22+rand()*.5),y=h*(.95+rand()*.44);
      t.face([[-.004,-.01,0],[.004,-.01,0],[.0026,y,r],[-.0026,y,r]],'#96a158','leaf',faces);
      t.face([[0,-.01,-.004],[0,-.01,.004],[0,y,r+.0026],[0,y,r-.0026]],'#879748','leaf',faces);
      // Two crossed, tapering ribbons keep the seed heads visible end on.
      const head=t.frame(0,r,.37,y),rise=.069+.047*rand();
      const base=[0,0,0],tip=[0,rise,.092];
      const low=s=>[s*.008,rise*.33,.02],high=s=>[s*.0065,rise*.78,.063];
      blade(head,base,low,high,tip,'#e7d599','summerBloom');
      head.face([base,[0,.51*rise,.027],tip,[0,.44*rise,.047]],'#dec78f','summerBloom',faces);
    }
  }
  matchBall(b,faces,25.18,-9.52,.26,'#172938',.027,'#497e3b');
  matchBall(b,faces,-18.32,7.98,-.64,'#164543',.027,'#497e3b');
  kit(b.frame(30.38,-10.277,-PI/2,b.g(30.38,-10.277)));
  for(const [x,z,n] of [[32.47,-14.38,4],[32.71,-8.12,6],[32.45,-5.34,5],
      [32.58,9.33,4],[-33.18,9.49,5],[-32.55,12.28,3],[-32.89,-8.22,4]]){
    for(let j=0;j<n;j++){
      const u=x+.235*sin(j*2.41+z),v=z+(j-(n-1)*.5)*.297;
      clump(u,v,.275+rand()*.194,j%3===1);
    }
  }
  triBatches.set('七七足球场 · 训练间隙',faces);
}
// The bulbs light their own posts. Aim the overlapping beams infield as
// well, once when baking the street-light map. Fade out at the touchlines.
function sportsFloodlights(g){
  function field(x,z,yaw,w,d,rows){
    g.save();g.translate(x,z);g.rotate(-yaw);g.scale(w,d);
    for(const side of [-1,1])for(const [dx,dz,rx,rz,power] of rows){
      g.save();g.translate(side*dx,dz);g.scale(rx,rz);
      const beam=g.createRadialGradient(0,0,0,0,0,1);
      for(const [s,k] of [[0,1],[.31,.95],[.55,.67],[.75,.36],[.906,.026],[1,0]]){
        beam.addColorStop(s,'rgba(221,238,255,'+power*k+')');
      }
      g.fillStyle=beam;g.fillRect(-1,-1,2,2);g.restore();
    }
    g.restore();
  }
  // Half widths and lengths are local to the rotated playing surfaces.
  field(...sportsSites.seven,31.52,34.8,[
    [.424,-.56,.704,.45,.633],[.422,-.011,.707,.542,.62],[.424,.59,.704,.49,.633]
  ]);
  field(...sportsSites.fujia,37.65,39.85,[
    [.375,-.36,.697,.729,.34],[.375,.36,.697,.729,.34]
  ]);
  field(...sportsSites.main,52,88,[
    [.38,-.366,.713,.689,.449],[.38,.366,.713,.689,.449]
  ]);
  field(...sportsSites.west,45.6,85.4,[
    [.343,-.498,.71,.56,.48],[.403,.018,.693,.58,.433],[.343,.515,.71,.54,.48]
  ]);
  // Bake the overlapping pools on the actual playing surfaces. The
  // masts alone would illuminate the two rows of fences and little else.
  for(const [kind,,l,r,n,s] of hongyuanCourts){
    const power=kind==='basket'?.40:.35;
    field((l+r)/2,(n+s)/2,0,(r-l)/2,(s-n)/2,[
      [.39,-.425,.738,.674,power],[.39,.425,.738,.674,power]
    ]);
  }
}
function* assembleSports(B){
  const pi=Math.PI, tau=2*pi, half=pi/2;
  const {cos,sin,hypot,sqrt,ceil,round,abs,min,max}=Math;
  const white='#f8f5e8', steel='#afbfbc', shadow='#4c6066', snow='#dfdfd9', stone='#c8c4b9';
  const teal='#246f70', line='#fefbf0';
  const local=(x,z,a=0)=>B.frame(x,z,a,B.g(x,z));
  const sub=(b,x,z,a=0)=>b.frame(x,z,a,b.g(x,z));
  const rect=(x,z,w,d)=>[[x-w/2,z-d/2],[x-w/2,z+d/2],[x+w/2,z+d/2],[x+w/2,z-d/2]];
  const ground=(b,x,z,w,d,type='paving')=>b.ground(rect(x,z,w,d),type);
  const metal=(b,x,y,z,w,h,d,c=steel)=>b.box(x,y,z,w,h,d,c,0,'metal');
  const glass=(b,x,y,z,w,h,d,c='#507880')=>b.box(x,y,z,w,h,d,c,0,'glass');
  // A roof may project beyond the building footprint or cover an open
  // walkway. Only the flight index sees these strips. The walking grid,
  // floor heights and seating actions remain independent of the canopy.
  function cover(b,x,z,w,d,h){
    const p=b.coords(rect(x,z,w,d)),outline={...bounds(p),p};
    objects.add({...outline,canopy:{...outline,h:b.y+h}},p);
  }

  // The four western courts straddle the edge of the level sports ground.
  // Cut each colour and stripe at the same three sets of survey grid lines
  // as terrain(). Straight quads otherwise disappear into the crossfall.
  const gradedCourts=new WeakSet();
  function gradedPaint(b,pts,color,mat,rise){
    const {step,x0,z0,nx}=dem,outline=b.coords(pts);
    // Most of the interior was levelled. A single quad is exact if all
    // survey samples bracketing its footprint agree, including the interior.
    const xs=outline.map(([x])=>(x-x0)/step),zs=outline.map(([,z])=>(z-z0)/step);
    const left=Math.floor(min(...xs)),right=ceil(max(...xs));
    const back=Math.floor(min(...zs)),front=ceil(max(...zs));
    const ref=heights[left+back*nx];
    let flat=true;
    for(let v=back;flat&&v<=front;v++)for(let u=left;u<=right;u++){
      if(heights[u+v*nx]!==ref){flat=false;break}
    }
    if(flat)return B.face(outline.map(([x,z])=>[x,ref*.01+rise,z]),color,mat);
    let polygons=[outline];
    for(const [dx,dz] of [[1,0],[0,1],[1,1]]){
      const axis=([x,z])=>((x-x0)*dx+(z-z0)*dz)/step;
      const pieces=[];
      for(let p of polygons){
        const bounds=p.map(axis),end=max(...bounds)-1e-7;
        for(let k=Math.floor(min(...bounds)+1e-7)+1;k<end;k++){
          const left=[],right=[];
          let a=p[p.length-1],u=axis(a)-k;
          for(const v of p){
            const d=axis(v)-k;
            if(u*d<0&&abs(u)>1e-7&&abs(d)>1e-7){
              const cut=[mix(a[0],v[0],u/(u-d)),mix(a[1],v[1],u/(u-d))];
              left.push(cut);right.push(cut);
            }
            if(d<=1e-7)left.push(v);
            if(d>=-1e-7)right.push(v);
            a=v;u=d;
          }
          if(left.length>=3)pieces.push(left);
          p=right;
        }
        if(p.length>=3)pieces.push(p);
      }
      polygons=pieces;
    }
    for(const p of polygons)B.face(p.map(([x,z])=>[x,B.g(x,z)+rise,z]),color,mat);
  }
  // Paint is geometry so that white lines survive a low-resolution map and follow terrain.
  // Printed over a finished court. Inlaid lines along the oval share
  // the rubber's exact edges and explicitly specify their own level.
  const surfaces=new WeakMap();
  function markSurface(b,level){
    surfaces.set(b,level);
    return b;
  }
  function patch(b,pts,color,mat='flat',rise=.045) {
    if(mat==='overprint')rise=surfaces.get(b)+.0015;
    if(gradedCourts.has(b))return gradedPaint(b,pts,color,mat,rise);
    b.face(pts.map(([x,z])=>[x,b.g(x,z)+rise,z]),color,mat);
  }
  function panel(b,x,z,w,d,c,mat='flat',rise=.045) {
    patch(b,rect(x,z,w,d),c,mat,rise);
  }
  function stripe(b,x1,z1,x2,z2,w=.11,c=line,rise=null) {
    const d=hypot(x2-x1,z2-z1);
    if (d<.001) return;
    const u=(z2-z1)*w/(2*d),v=(x1-x2)*w/(2*d);
    patch(b,[[x1+u,z1+v],[x2+u,z2+v],[x2-u,z2-v],[x1-u,z1-v]],c,
      rise===null&&surfaces.has(b)?'overprint':'flat',rise??.064);
  }
  function circle(b,x,z,r,w=.11,c=line,a=0,e=tau,N=32,rise=null) {
    const p=(i,rad)=>[x+cos(a+(e-a)*i/N)*rad,z+sin(a+(e-a)*i/N)*rad];
    for(let i=0;i<N;i++) patch(b,[p(i,r+w/2),p(i,r-w/2),p(i+1,r-w/2),p(i+1,r+w/2)],c,
      rise===null&&surfaces.has(b)?'overprint':'flat',rise??.064);
  }
  function outline(b,x,z,w,d,lw=.11,c=line) {
    const l=x-w/2,r=x+w/2,t=z-d/2,k=z+d/2;
    stripe(b,l,t,r,t,lw,c); stripe(b,r,t,r,k,lw,c);
    stripe(b,r,k,l,k,lw,c); stripe(b,l,k,l,t,lw,c);
  }
  // A single ground-following mesh per enclosure. Mipmapped diamond wire
  // stays visible between the posts on approach without long-range moiré.
  const laces={p:[],uv:[],idx:[]};
  let wireMaterial=null,netMaterial=null,meshRuns=[];
  function secureNets(){
    if(!(meshRuns.length||laces.p.length)||typeof staticItem!=='function')return;
    if(!wireMaterial){
      const size=64,raster=new Uint8Array(4*size*size);
      for(let i=0;i<size;i++)for(let j=0;j<size;j++){
        const n=(i*size+j)*4,d=min(abs(i-j),size-abs(i-j),abs(i+j-size));
        raster[n]=raster[n+1]=raster[n+2]=255;
        raster[n+3]=d<=1?252:d===2?102:0;
      }
      const grid=new T.DataTexture(raster,size,size,T.RGBAFormat);
      grid.wrapS=grid.wrapT=T.RepeatWrapping;
      grid.generateMipmaps=true;grid.anisotropy=2;
      grid.magFilter=T.LinearFilter;grid.minFilter=T.LinearMipmapLinearFilter;grid.needsUpdate=true;
      wireMaterial=new T.MeshBasicMaterial({map:grid,color:0x184a3f,side:T.DoubleSide,
        transparent:true,depthWrite:false,alphaTest:.018,forceSinglePass:true});
      netMaterial=wireMaterial.clone();
      // A fine cord with a knot at both crossings. The regular fence
      // texture remains unchanged. Let mip levels blend the weave away.
      const weave=new Uint8Array(raster.length);
      for(let i=0;i<size;i++)for(let j=0;j<size;j++){
        const x=min(i,size-i),y=min(j,size-j),a=abs(x-y);
        const knot=min(hypot(x,y),hypot(32-x,32-y));
        const n=(i*size+j)*4;
        const tone=knot<2?191:a===0?255:224+19*cos(2.87*(i+j));
        weave[n]=weave[n+1]=weave[n+2]=tone;
        weave[n+3]=knot<2.28?255:a===0?255:a===1?206:a===2?44:0;
      }
      const rope=new T.DataTexture(weave,size,size,T.RGBAFormat);
      rope.wrapS=rope.wrapT=T.RepeatWrapping;
      rope.generateMipmaps=true;rope.anisotropy=4;
      rope.magFilter=T.LinearFilter;rope.minFilter=T.LinearMipmapLinearFilter;rope.needsUpdate=true;
      netMaterial.map=rope;
      netMaterial.opacity=.937;
      netMaterial.color.setHex(0xe7e4cd);
      let light=-1;
      B.tick((time,dt,{night})=>{
        if(light===night)return;
        netMaterial.color.setHex(0xe7e4cd).multiplyScalar(1-.844*night);
        light=night;
      });
    }
    if(laces.p.length){
      const net=new T.Mesh(flatGeom(laces.p,null,null,laces.uv,laces.idx),netMaterial);
      net.name='球门网';net.renderOrder=3;
      staticItem(net,8,false);
      laces.p.length=laces.uv.length=laces.idx.length=0;
    }
    if(!meshRuns.length)return;
    const p=[],uv=[],idx=[];
    for(const {q,t,end,h,base=0,startHeight=h,sill=.18,endSill=sill} of meshRuns){
      const i=p.length/3;
      for(const v of [t,end])for(const y of [v===t?sill:endSill,(v===t?startHeight:h)-.026]){
        p.push(...q.wp([v,q.g(v,0)+base+y,0]));
        uv.push(v/.119,y/.139);
      }
      idx.push(i,i+2,i+1,i+1,i+2,i+3);
    }
    const mesh=new T.Mesh(flatGeom(p,null,null,uv,idx),wireMaterial);
    mesh.name='球场围网';mesh.renderOrder=2;
    if(typeof firstFrame!=='undefined')firstFrame.anticipate(mesh);
    staticItem(mesh,8,false);meshRuns=[];
  }
  // Group collisions by the entire rail. Leave each gate opening clear.
  function rail(b,x,z,len,a,h=1.26,c='#4b7774',space=3,wire=false,base=0) {
    const r=sub(b,x,z,a),n=ceil(len/space);
    const pt=(t,offset)=>[t,r.g(t,0)+base+offset,0];
    const step=len/n;
    r.continuous(()=>{for(let i=0;i<=n;i++){
      const t=i*step-len/2;
      r.rod(pt(t,0),pt(t,h+.045),.055,c,6);
      if(i===n)continue;
      const end=t+step;
      r.beam(pt(t,h),pt(end,h),.075,.075,c);
      r.beam(pt(t,.16),pt(end,.16),.068,.066,c);
      if(h>2){
        meshRuns.push({q:r,t,end,h,base});
        r.beam(pt(t,h*.52),pt(end,h*.52),.043,.042,c);
      }
      if(wire){
        r.beam(pt(t,.20),pt(end,h-.045),.019,.019,c);
        r.beam(pt(t,h-.045),pt(end,.20),.019,.019,c);
      }
    }});
    r.block(0,0,len,.115);
  }
  // Floodlights have a slim taper, servicing platform, inclined reflectors, cabling and an access ladder.
  function flood(b,x,z,a=0,h=20,big=true,fixture=10) {
    const t=sub(b,x,z,a),s=big?1:.61;
    t.cyl(0,h/2,0,s*.16,s*.32,h,big?'#c7cec9':'#8d9b9d',10,'metal');
    t.cyl(0,.37,0,s*.51,s*.6,.74,stone,8);
    t.block(0,0,s*1.12,s*1.12);
    if(fixture!==10){
      const n=fixture>5?fixture/2:fixture;
      for(let j=0;j<fixture;j++){
        const tx=(j%n-(n-1)*.5)*.51,y=h-.33+Math.floor(j/n)*.51;
        if(!(j%n))metal(t,0,y,-.067,.53*n,.08,.13,steel);
        // The upper edge projects forward, aiming the reflector at the pitch.
        t.beam([tx,y-.158,.068],[tx,y+.158,.238],.465,.242,'#495d66');
        t.beam([tx,y-.181,.212],[tx,y+.071,.353],.390,.046,'#f0f6ed','lit');
      }
      t.light(0,h-.18,.32,1.86,'#deeff8');
      return;
    }
    // The western masts have two ranks of four down-tilted projectors;
    // the lower bank covers the near apron and the outside heads fan out.
    metal(t,0,h-.28,0,s*(big?3.86:4.9),.12,s*(big?.296:1.54),shadow);
    for(const k of [-1,1]){
      t.rod([0,h-2.6,0],[k*1.8*s,h-.25,0],.075,shadow,6);
      metal(t,k*1.35*s,h+.66*s,-.14,s*.12,s*2.05,.12,shadow);
      if(big) t.rod([k*.19,1.3,-.31],[k*.19,h-.29,-.31],.025,steel,5);
    }
    if(big){
      for(let y=1.6;y<h-.25;y+=.55)metal(t,0,y,-.31,.4,.027,.036);
      metal(t,0,3.1,.36,.556,.779,.242,'#bcbfb9');
      metal(t,0,3.46,.364,.601,.068,.317,steel);
      metal(t,0,h-5.127,.391,.213,.092,.438,steel);
      t.cyl(0,h-5.21,.527,.143,.166,.159,snow,9,'metal');
      t.oval(0,h-5.322,.527,.147,.109,.147,'#394754','metal');
    }
    for (let j=0;j<2;j++){
      const y=h+.14+j*s*.86,count=big?4:5;
      metal(t,0,y,-.19,(big?3.84:4.6)*s,.12,.12,big?steel:shadow);
      for(let i=0;i<count;i++){
        const u=i-(count-1)/2,tx=u*(big?1.04:.91)*s;
        if(big){
          const f=t.frame(tx,.037,u*.206,y),angle=j?.658:1.039;
          const edge=(u,d)=>[0,u*cos(angle)-d*sin(angle),u*sin(angle)+d*cos(angle)];
          f.beam(edge(-.349,0),edge(.349,0),.846,.197,'#52616a');
          f.beam(edge(-.299,.105),edge(.299,.105),.765,.033,'#edf3ee','lit');
        }else{
          metal(t,tx,y,0,.84*s,.74*s,.36*s,'#57656a');
          t.box(tx,y,.19*s,.71*s,.57*s,.04,'#e6ecdf',0,'lit');
        }
      }
    }
    t.light(0,h+s*.53,.31,3.2*s,'#daeaff');
  }

  // The four swept lobes and diagonal clerestories follow the east-facing aerial photo
  // in the 2026 sports meet gallery, news.dlut.edu.cn/info/1011/141555.htm.
  function hall() {
    const b=local(317.7,242.05,pi-.009);
    const H=6.18, W=42.3, rise=24.15, length=38.25, bays=38, corner=21.8;
    const arch=(i,z,r=0)=>[cos(i*pi/bays)*(W-r),H+sin(i*pi/bays)*(rise-r),
      z-Math.sign(z)*(length-corner)*(1-sin(i*pi/bays))];
    const pane=(i,t,front)=>{
      const [x,y]=arch(i,0,2.15);
      return [x,H+t*(y-H),front*(20.95+14.06*sin(i*pi/bays))];
    };
    // The front photograph (en.dlut.edu.cn/info/1097/1153.htm) shows
    // a level gallery, its inner guardrail and a second pale ring behind
    // the glass. Clip each horizontal course against the arch. The colour
    // of the backing and the columns live on the same opaque, reflective
    // surface, so reflections and night lighting need no alpha-sorted pass.
    function galleryBay(i,side){
      const A=pane(i,1,side),C=pane(i+1,1,side);
      const limit=t=>mix(A[1],C[1],t)-H;
      const at=(t,h,offset=0)=>[mix(A[0],C[0],t),H+h,mix(A[2],C[2],t)+side*offset];
      const clip=(from,to,y)=>{
        const a=limit(from),c=limit(to);
        if(max(a,c)<=y+1e-6)return null;
        if(min(a,c)>=y)return [from,to];
        const t=mix(from,to,(y-a)/(c-a));
        return a<c?[t,to]:[from,t];
      };
      const column=[8,13,17,21,25,30];
      const a=column.includes(i),c=column.includes(i+1);
      const edge=(a||c)?.426/hypot(C[0]-A[0],C[2]-A[2]):0;
      const cuts=a?[0,edge,1]:c?[0,1-edge,1]:[0,1];
      for(let j=1;j<cuts.length;j++){
        const left=cuts[j-1],right=cuts[j],pier=a&&j===1||c&&j===2;
        const bands=pier?[[3.1,'#6e8982'],[6.38,'#688583'],[15.95,a?'#a9c6ba':'#829e96'],
          [22.1,'#71918c']]:[
          [2.45,'#36564f'],[3.08,'#668a7e'],[5.56,'#44756c'],[6.17,'#26413d'],
          [7.61,'#92ada2'],[7.76,'#3a514e'],[8.82,'#223935'],[8.92,'#91a28d'],
          [14.26,'#183834'],[15.34,'#324e47'],[16.64,'#aec7bd'],[17.01,'#647f7b'],
          [19.22,'#37585b'],[20.09,'#71928a'],[22.1,'#456a71']
        ];
        let low=0;
        for(const [high,tint] of bands){
          const ends=clip(left,right,low);
          if(!ends)break;
          const [l,r]=ends,pts=[at(l,low),at(r,low)];
          if(limit(r)>low+1e-6)pts.push(at(r,min(high,limit(r))));
          // A trapezoid cut by the leaf may also need the upper corner
          // of the clipped pane. Share that point with the band above.
          if((limit(l)-high)*(limit(r)-high)<-1e-7)
            pts.push(at(mix(l,r,(high-limit(l))/(limit(r)-limit(l))),high));
          if(limit(l)>low+1e-6)pts.push(at(l,min(high,limit(l))));
          const clear=!pier&&(high===14.26||high===19.22||high===5.56||high===2.45);
          b.face(pts,tint,clear?'atrium':'smokedGlass');
          low=high;
        }
      }
      // Keep the aluminium caps level all the way across the doors.
      for(let j=1;j<=8;j++){
        const y=j*2.44,span=clip(0,1,y);
        if(!span)break;
        b.beam(at(span[0],y,.035),at(span[1],y,.035),.077,.063,'#2a4140');
      }
      if(i)b.beam(at(0,0,.027),at(0,limit(0),.027),.064,.085,'#283d3d');
      if(min(limit(0),limit(1))>9.14){
        for(const t of [.2,.4,.6,.8])b.beam(at(t,7.69,.018),at(t,8.84,.018),.029,.033,'#647872');
      }
    }
    b.clear(0,6,91,93);
    b.block(0,-1.68,84.18,74.14);
    // Service wall, pilasters, windows and mechanical vents at both flanks.
    b.box(0,2.92,0,82.95,5.86,76.2,'#bdbcb3');
    b.box(0,H-.51,0,84.3,.96,77.3,'#cecabe');
    for (const s of [-1,1]) {
      b.box(s*41.62,3.18,0,.4,3.47,74.3,'#45616b',0,'glass');
      for(let j=0;j<16;j++){
        const z=-37.2+j*4.96;
        metal(b,s*41.97,3.28,z,.45,5.93,.25,snow);
        if(j%3===0){
          b.box(s*42.06,4.76,z,.19,.33,.46,'#f3e8d6',0,'lit');
          b.light(42.22*s,4.78,z,1.25);
        }
      }
      for(const y of [1.53,3.96,5.32])metal(b,s*41.96,y,0,.14,.12,75.7);
      for(const z of [-29,0,29]){
        b.box(41.91*s,1.48,z,.16,2.96,4.46,'#3d555d',0,'metal');
        metal(b,42.08*s,3.19,z,1.35,.26,5.23,snow);
        for (const k of [-1,0,1])metal(b,42.02*s,1.48,z+k*2.1,.11,2.96,.10,snow);
      }
    }
    // Radial loft. The north/south leaves sit slightly above the lateral vaults,
    // leaving four curved strips of skylight rather than a flat painted cross.
    const leaf=(side,main,i,f)=>{
      const span=main?bays:22,t=i*pi/span,sn=sin(t),u=cos(t);
      const crown=rise+1.9, edge=(main?rise:8.54)*sn;
      const lift=sin(pi*f)*(main?2.96:-1.08)*(1-.72*sn);
      const y=H+crown+(edge-crown)*f*f+lift;
      return main?[W*u*f,y,side*f*(corner+(length-corner)*sn)]:
        [side*W*f,y,corner*u*f];
    };
    const hem=(a,b,t,h)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)+h,mix(a[2],b[2],t)];
    const rings=22;
    // Roof clearance varies from the rolled edge to the central crown.
    // Accumulate conservative bounds from the corners of the same faces
    // used for the metal skin, including the narrow diagonal skylights.
    const strips=Array.from({length:16},()=>({height:0,depth:0})),pitch=W*2/strips.length;
    const station=x=>clamp(floor((x+W)/pitch),0,strips.length-1);
    for(const side of [-1,1]){
      for(const main of [true,false]){
        const spans=main?bays:22, divisions=rings;
        const p=(i,j)=>leaf(side,main,i,j/divisions);
        const tint=main?['#b5a594','#b8a897','#b3a595']:['#8c8378','#90877d','#8b8176'];
        // From the lanes the lower, graphite-coloured sheet has fine
        // folds running down to the arch. Share the joint with the next
        // panel at each ring instead of laying transverse rods over it.
        for(let i=0;i<spans;i++)for(let j=0;j<divisions;j++){
          const P=p(i,j),Q=p(i+1,j),R=p(i+1,j+1),S=p(i,j+1);
          if(side>0||!main){
            const lo=station(min(P[0],Q[0],R[0],S[0])),hi=station(max(P[0],Q[0],R[0],S[0]));
            for(let k=lo;k<=hi;k++){
              const s=strips[k];
              s.height=max(s.height,P[1],Q[1],R[1],S[1]);
              s.depth=max(s.depth,abs(P[2]),abs(Q[2]),abs(R[2]),abs(S[2]));
            }
          }
          if(main&&j){
            // Concentric folded seams, not intersecting rods laid over
            // a tiled surface. End every fold flush at the clerestory.
            const fold=k=>.058*min(1,k,spans-k);
            const a=hem(P,S,.039,fold(i)),c=hem(Q,R,.039,fold(i+1));
            const d=hem(P,S,.087,0),e=hem(Q,R,.087,0);
            b.face([P,Q,c,a],'#746558','metal');
            b.face([a,c,e,d],'#ddcdb9','metal');
            b.face([d,e,R,S],tint[j%3],'metal');
          }else if(j&&i>0&&i<spans-1){
            const a=hem(P,Q,.052,.058*(j-1)/divisions),b0=hem(S,R,.052,.058*j/divisions);
            const c=hem(P,Q,.094,0),d=hem(S,R,.094,0);
            b.face([P,a,b0,S],'#958f87','metal');
            b.face([a,c,d,b0],'#43484b','metal');
            b.face([c,Q,R,d],tint[i%3],'metal');
          }else b.face(j?[P,Q,R,S]:[P,R,S],tint[i%3],'metal');
        }
      }
      for(const k of [-1,1]) {
        const up=j=>leaf(side,true,k<0?bays:0,j/rings);
        const down=j=>leaf(k,false,side<0?22:0,j/rings);
        for(let j=0;j<rings;j++){
          const p=up(j),q=up(j+1),r=down(j+1),s=down(j);
          b.face(j===0?[p,q,r]:j===rings-1?[p,q,s]:[p,q,r,s],j%4===0?'#85aca6':'#699490','smokedGlass');
          // White ribs show through the gap between the four roof shells.
          // Keep the whole curve in the same draw-distance band as the rim.
          b.continuous(()=>{
            b.beam(p,q,.414,.32,'#faf8f0');
            b.beam(s,r,.42,.344,'#faf9f4');
            if(j)b.beam(p,s,.328,.291,'#f6f6ef');
            if(j>2&&j<rings-2&&j%4===2)
              b.beam(hem(p,s,.611,0),hem(q,r,.611,0),.181,.129,'#e9eee9');
          });
        }
      }
      // Lower lateral bow windows and lattice over the side entrances.
      const sideGlass=(i,f)=>[side*(39.7+.41*sin(i*pi/22)),H+6.55*f*sin(i*pi/22),20.96*cos(i*pi/22)];
      const e=(i,dy=0)=>[W*side,H+(8.54-dy)*sin(i*pi/22),corner*cos(i*pi/22)];
      const lip=p=>[p[0]+side*.119,p[1],p[2]];
      for(let i=0;i<22;i++){
        const A=e(i),C=e(i+1),D=e(i,1.37),E=e(i+1,1.37);
        // From the north bend this exposed zigzag sits in front of the
        // dark soffit. Offset the chords outboard so they never fight it.
        b.continuous(()=>{
          b.beam(A,C,.392,.326,'#e9e5dc');
          b.beam(lip(D),lip(E),.204,.198,'#eeeae2');
          b.beam(lip(i%2===0?A:D),lip(i%2===0?E:C),.162,.141,'#faf7ee');
        });
        b.face([D,E,sideGlass(i+1,1),sideGlass(i,1)],'#667274','metal');
        for(let j=0;j<3;j++){
          const p=sideGlass(i,j/3),q=sideGlass(i+1,j/3),r=sideGlass(i+1,(j+1)/3),s=sideGlass(i,(j+1)/3);
          b.face(i===0?[p,q,r]:i===21?[p,q,s]:[p,q,r,s],['#3d585d','#334c51','#426570'][j],'glass');
          if(j)b.beam(p,q,.096,.08,'#273f46');
        }
        if(i)b.beam(sideGlass(i,0),sideGlass(i,1),.102,.105,'#44555a');
      }
      for(const k of [-1,1]) {
        const entry=b.frame(39.36*side,11.7*k,side*half);
        glass(entry,0,H+1.59,1.54,6.26,3.18,.21,'#354e54');
        entry.continuous(()=>{
          for(let i=-2;i<=2;i++)metal(entry,i*1.55,H+1.58,1.69,.1,3.16,.08,steel);
          metal(entry,0,H+2.39,1.698,6.26,.106,.09,snow);
        });
        metal(entry,0,H+3.22,.64,6.46,.158,2.28,snow);
      }
      metal(b,41.86*side,H+1.03,0,.088,.092,42.39,steel);
      for(let i=-8;i<=8;i++)metal(b,41.86*side,H+.5,i*2.58,.065,1.05,.07,steel);
    }
    for(const [k,s] of strips.entries()){
      cover(b,-W+(k+.5)*pitch,0,pitch+.38,2*s.depth+.48,s.height+.916);
    }
    for(const side of [1,-1]){
      const front=side===1, edge=side*length;
      for(let i=0;i<bays;i++){
        const a=arch(i,edge),c=arch(i+1,edge),d=arch(i,edge,1.94),e=arch(i+1,edge,1.94);
        const v=arch(i,edge,.63),u=arch(i+1,edge,.63);
        b.face([a,c,u,v],'#cfd5d2','metal');
        b.continuous(()=>{
          b.beam(a,c,.21,.18,'#91a5a5');
          b.beam(arch(i,edge,2.04),arch(i+1,edge,2.04),.23,.18,'#d6d9d0');
          b.beam(v,u,.156,.153,'#bdc9c6');
          b.rod(i%2?v:d,i%2?e:u,.094,'#fffdf6',6);
        });
        b.face([arch(i,edge,2.04),arch(i+1,edge,2.04),pane(i+1,1,side),pane(i,1,side)],'#5c6a69','metal');
        const backA=arch(i,edge-side*1.13,1.42),backC=arch(i+1,edge-side*1.13,1.42);
        b.beam(backA,backC,.127,.118,'#81908e');
        b.beam(v,backA,.094,.096,steel);
        b.beam(e,backA,.102,.097,'#a0aeab');
        if(i%2===0)b.beam(v,d,.114,.112,steel);
        // The lower chord and diagonals remain visible from eye height beneath the eaves.
        if(front) {
          const f=arch(i,edge-.56,2.39),g=arch(i+1,edge-.56,2.39);
          b.continuous(()=>{
            b.beam(f,g,.166,.155,'#a7b6b5');
            b.beam(v,f,.109,.112,snow);
            b.beam(i%2===0?u:v,i%2===0?f:g,.123,.116,'#d8e0db');
            b.beam(f,pane(i+1,1,side),.102,.108,'#96a9a8');
          });
        }
        if(front && i%2===0 && i>3 && i<35) {
          const [x,y,z]=arch(i,edge-.15);
          b.continuous(()=>{
            b.rod([x,y-.14,z],[x,y+.554,z],.052,shadow,6);
            metal(b,x,y+.611,z,.438,.393,.254,shadow);
            b.box(x,y+.611,z+.136,.353,.284,.03,'#ebead8',0,'lit');
          });
        }
        galleryBay(i,side);
      }
      // Pale tiled apron runs all around the sculpted roof.
      for(const s of [-1,1])metal(b,s*41.48,H-.03,side*30.1,.75,.24,16.68,'#bdc6bf');
      b.box(0,3.43,38.24*side,73.85,3.81,.21,'#394e55',0,'glass');
      for(let i=-16;i<=16;i++) {
        const k=i*2.31;
        if(i%5===0) b.box(k,3.09,38.64*side,.92,6.08,.95,'#c4c0b4');
        else metal(b,k,3.38,38.46*side,.11,3.95,.1,snow);
      }
      for(const y of [1.49,3.94,5.24]) metal(b,0,y,38.49*side,74.2,.11,.11);
      b.box(0,H-.43,38.85*side,83.55,.82,.55,'#dad4c6');
      for(let i=-7;i<=7;i+=2) {
        const fascia=front&&abs(i)<7,z=fascia?39.959:39.163*side,y=fascia?6.598:5.42;
        metal(b,i*5.03,y,z,.537,.604,.209,'#925839');
        metal(b,i*5.03,y,z+.119*side,.454,.492,.045,'#b27b58');
        b.box(i*5.03,y-.204,z+.151*side,.385,.069,.025,'#ffe9c4',0,'lit');
      }
    }
    // Shuyang Road is not quite parallel to the hall. End the stone apron
    // at the inner course of the footway, keeping its tree wells and crossings.
    b.ground([[-43.5,38.5],[43.5,38.5],[43.5,49.3],[50.8,49.3],[51.4,57.9],
      [55.65,57.9],[54.61,77.17],[-19.5,78.32],[-19.5,53.36],[-43.5,53.36]],'paving');
    // Continue the short service lane from the west of the stadium up to
    // the pedestrian crossing. The path in front of Houde remains open.
    B.ground([[262.66,184.08],[263.54,164.5],[267.58,164.48],[266.66,184.08]],'road');
    b.clear(16.52,71.26,68.64,11.14);
    for(let j=0;j<9;j++){
      const x=-43.18+j*2.62;
      ground(b,x,50.36,.109,4.96,'white');
      if(j===8||j===3||j===5)continue;
      const [u,v]=b.pt(x+1.31,50.36);
      (B.carPorts||=[]).push({x:u,z:v,a:b.a+(j%3===1?0:pi),tag:'刘长春体育馆东廊'});
    }
    b.path([[43,40],[45,40],[45,-41]],3.4,'paving');
    b.path([[-43,40],[-45,40],[-45,-41]],3.3,'paving');
    b.clear(0,55,88,29);
    b.box(0,H-.105,36.96,83.1,.19,5.77,'#c6c1b5');
    b.step(0,37.56,81,4.59,H);
    for(const s of [-1,1]) {
      b.box(s*17.58,H+1.60,34.19,4.5,3.18,1.89,'#354e54',0,'glass');
      for (const t of [-2.22,-.78,.78,2.22])metal(b,17.58*s+t,H+1.58,35.16,.116,3.14,.11,steel);
      metal(b,s*17.58,H+3.22,35.37,5.28,.20,2.72,snow);
      b.box(s*17.58,H+3.33,35.39,5.17,.06,2.47,'#799497',0,'glass');
    }
    // A tiled parapet under the thin stainless rail runs across the upper walk.
    // The collision line also separates the ground-floor doors from the deck.
    const tile='#d2cdc0',chrome='#d8dad7',foot='#aaa99e';
    b.block(0,39.71,60.6,.16);
    b.box(0,H+.02,39.699,60.85,1.92,.33,tile,0,'tile');
    b.box(0,H+.996,39.68,60.93,.082,.39,'#e3e0d7');
    metal(b,0,H+1.63,39.69,60.8,.083,.078,chrome);
    for(let i=-16;i<=16;i++)metal(b,1.893*i,H+1.32,39.69,.059,.622,.061,chrome);
    // Five lower steps, then two opposed flights with intermediate landings.
    const low=.90,start=40.12,stairD=6.15,zc=start+stairD/2;
    b.box(0,low/2,42.62,25.6,low,7.03,'#c9c3b7');
    b.step(0,42.62,25.6,7.03,low);
    for(let j=0;j<5;j++){
      const z=46.135+(4.5-j)*.46,y=(j+1)*low/5;
      b.box(0,y/2,z,25.6,y,.459,'#d2cec4');
      b.step(0,z,25.6,.466,y);
      b.box(0,y-.031,z+.227,25.6,.045,.03,'#a4a195');
    }
    for(const s of [-1,1]){
      const run=17.55,rest=2.55,w=(run-rest)/30,mid=(low+H)/2;
      for(let j=0;j<30;j++){
        const x=(12.8+w*(j+.5)+(j<15?0:rest))*s,y=low+(j+1)*(H-low)/30;
        b.box(x,y/2,zc,w-.003,y,stairD,'#d1cec3');
        b.step(x,zc,w+.007,stairD,y);
        b.box(x-.23*s,y-.035,zc,.048,.031,stairD,foot);
      }
      b.box(21.575*s,mid/2,zc,rest,mid,stairD,'#d1cec3');
      b.step(21.575*s,zc,rest+.007,stairD,mid);
      const landing=[[12.8,low],[20.3,mid],[22.85,mid],[30.35,H],[41.1,H]];
      for(const z of [start+.13,start+stairD-.13]){
        const outside=z>zc;
        for(let i=0;i<(outside?4:3);i++){
          const [a,u]=landing[i],[c,v]=landing[i+1],point=(x,y)=>[s*x,y,z];
          if(outside){
            // The tiled stringer leaves shaded glazing under its upper half.
            const left=i===0?.12:u-2.855,right=i===0?.12:v-2.855,front=z+.181;
            if(i===1||i===2){
              const q=z+.174;
              b.face([[a*s,.184,q],[c*s,.184,q],[c*s,right,q],[a*s,left,q]],'#324448','glass');
              const bays=i===1?2:5;
              for(let k=0;k<=bays;k++){
                const height=left+(right-left)*k/bays;
                metal(b,(a+(c-a)*k/bays)*s,height/2,q+.026,.076,height,.047,'#858e87');
              }
            }
            const cheek=[[a*s,left,front],[c*s,right,front],[c*s,v+.34,front],[a*s,u+.34,front]];
            b.face(s>0?cheek:cheek.reverse(),tile,'tile');
          }
          b.beam(point(a,u+.239),point(c,v+.239),.36,.61,tile,'tile');
          b.beam(point(a,u+.566),point(c,v+.566),.392,.066,'#e3e0d7','stone');
          b.rod(point(a,u+1.185),point(c,v+1.185),.045,chrome);
          const count=Math.ceil((c-a)/1.97);
          for(let k=0;k<=count;k++){
            if(i&&k===0)continue;
            metal(b,s*(a+(c-a)*k/count),u+(v-u)*k/count+.877,z,.062,.63,.061,chrome);
          }
        }
      }
      // The short turn of the handrail descends with the five broad steps.
      const end=12.75*s;
      b.block(end,47.36,.24,2.46);
      for(const side of [-1,1]){
        const x=end+.154*side;
        b.face([[x,0,46.14],[x,1.195,46.14],[x,.297,48.58],[x,0,48.58]],tile,'tile');
      }
      b.box(end,.276,48.562,.319,.559,.05,tile,0,'tile');
      b.beam([end,1.2,46.14],[end,.3,48.58],.326,.61,tile,'tile');
      b.rod([end,2.085,46.14],[end,1.185,48.58],.046,chrome);
      for(const k of [0,.48,1])metal(b,end,1.75-.9*k,46.14+2.44*k,.06,.69,.061,chrome);
      // Close the exposed edge of the upper landing with the same rail.
      b.box(41.034*s,H+.224,42.48,.29,.596,7.304,tile,0,'tile');
      b.box(41.034*s,H+.554,42.48,.346,.066,7.37,'#e3e0d7');
      metal(b,41.034*s,H+1.185,42.48,.079,.072,7.37,chrome);
      for(let k=0;k<4;k++)metal(b,41.034*s,H+.863,38.87+1.813*k,.064,.638,.063,chrome);
      const x=35.73*s;
      b.box(x,H/2,42.41,10.76,H,7.72,'#d3ccbd');
      b.step(x,42.41,10.76,7.72,H);
      b.block(27.11*s,46.21,27.9,.14);
      b.block(41.07*s,42.52,.19,7.44);
      b.box(x,1.77,46.36,10.29,3.01,.1,'#405157',0,'glass');
      for(let j=-3;j<=3;j++)metal(b,x+j*1.68,1.79,46.439,.112,3.09,.09,snow);
      metal(b,x,2.51,46.435,10.21,.095,.08,chrome);
      b.box(26.87*s,.12,46.34,28.41,.208,.28,foot);
      if(s<0){
        ground(b,-18.24,59.78,2.31,10.13,'lawn');
        b.hedge(-18.21,59.74,2.02,.554,9.836);
        for(const [z,h] of [[56.21,1.02],[57.4,.823],[62.04,.86],[63.38,1.12]])
          b.oval(-18.17,h*.562,z,.797,h*.569,.715,'#466835','evergreen');
      }
      b.lamp(23.92*s,49.3,4.99);
      b.lamp(s>0?20.23:-19.52,s>0?59.91:72.3,4.73);
      b.light(s*17.6,H+2.95,36.8,1.68);
      b.light(s*6.8,4.67,39.59,1.4);
    }
    northGarden(b);
    // Warm stone inlays meet the inner footway and turn into the arc.
    stripe(b,11.18,63.121,11.18,77.77,.204,'#b29d89',.019);
    stripe(b,11.164,63.174,15.674,56.189,.204,'#b29d89',.02);
    stripe(b,-15.22,46.41,-15.22,78.17,.184,'#b49e90',.019);
    // Lobby mullions and stainless return rails, leaving the central doors clear.
    for(let i=-3;i<=3;i++){
      const x=i*2.55;
      b.box(x,2.82,39.12,2.52,3.79,.135,'#475555',0,'glass');
      for(const t of [-1.25,0,1.25])metal(b,x+t,2.82,39.22,.073,3.79,.075,chrome);
      for(const m of [-1,1]){
        const u=x+.146*m;
        metal(b,u,2.13,39.331,.043,.762,.054,chrome);
        for(const y of [1.819,2.446])metal(b,u,y,39.27,.055,.065,.137,'#77857f');
        metal(b,x+.637*m,1.053,39.205,1.21,.189,.041,'#7e8989');
        metal(b,x+1.189*m,3.291,39.247,.067,.171,.043,'#485552');
      }
      b.box(x,4.792,39.728,.918,.062,.186,'#fff0cf',0,'lit');
      if(i!==0)metal(b,x,2.413,39.201,2.446,.051,.019,'#a7b7b6');
    }
    for(const h of [2.13,3.42,4.63])metal(b,0,h,39.235,17.91,.101,.081,chrome);
    for(const s of [-1,1]){
      b.box(5.11*s,2.829,39.279,.77,3.86,.53,tile,0,'tile');
      b.box(7.34*s,1.06,40.15,10.67,.311,.282,'#c1bcb1');
      b.block(7.34*s,40.15,10.67,.282);
      metal(b,7.34*s,1.974,40.15,10.72,.081,.081,chrome);
      for(let i=0;i<8;i++)metal(b,(2.04+i*1.51)*s,1.585,40.15,.057,.79,.057,chrome);
    }
    // Recessed sill and entrance mat between the two return rails.
    b.box(0,.911,39.899,3.762,.02,1.047,'#424d50',0,'flat');
    for(let i=-8;i<=8;i++)b.box(0,.924,39.901+i*.057,3.681,.005,.012,'#697071',0,'flat');
    metal(b,0,.925,39.333,17.721,.041,.104,'#96a4a6');
    // The low LED strip is visible through the plane trees along the north
    // approach. The wording is in-game information, not a fixed building label.
    metal(b,0,5.453,39.972,17.46,1.149,.327,'#343439');
    for(let j=-2;j<=2;j++)b.box(j*3.547,4.801,39.59,.264,.174,.912,'#d4d0c6');
    b.sign(0,5.457,40.174,16.82,.788,'刘长春体育馆   欢迎同学们参加体育锻炼','#ffb76d','#462524');
    for(let x of [-6.5,0,6.5])b.light(x,5.44,40.232,.82,'#ff9064');
    championMonument(sub(b,17.68,56.92,-.34));
  }

  // Angled granite name slab at the rounded north-east end of the lawn.
  // The low curb is walkable up to the two lamps and the stone itself.
  function hallMarker(n,lip){
    n.clear(0,0,6.42,4.18);
    n.block(0,0,4.05,1.47);
    n.face(lip.map(([x,z])=>[x,.17,z]),'#b29e90');
    markPoly(walkable,n.coords(lip),n.y+.17);
    for(let i=0;i<lip.length;i++){
      const [u,v]=lip[i],[x,z]=lip[(i+1)%lip.length];
      const count=ceil(hypot(u-x,v-z)/.76);
      for(let k=0;k<count;k++){
        const point=(t,y)=>[u+(x-u)*t/count,y,v+(z-v)*t/count];
        n.face([point(k,-.01),point(k,.17),point(k+1,.17),point(k+1,-.01)],k%2?'#b2aba3':'#bdb6ad');
      }
    }
    n.box(0,.283,0,4.05,.226,1.47,'#958374',0,'granite');
    n.box(0,.398,0,4.081,.046,1.49,'#b29988',0,'granite');
    const base=.421,top=1.498,w=1.876,F=y=>.654-(y-base)*.638;
    n.face([[-w,base,F(base)],[w,base,F(base)],[w,top,F(top)],[-w,top,F(top)]],'#ce867e','granite');
    n.face([[-w,top,F(top)],[w,top,F(top)],[w,top,-.143],[-w,top,-.143]],'#da9186','granite');
    for(const s of [-1,1]){
      const x=w*s;
      n.face([[x,base,F(base)],[x,base,-.619],[x,top,-.143],[x,top,F(top)]],'#945448','granite');
    }
    n.face([[-w,base,-.619],[w,base,-.619],[w,top,-.143],[-w,top,-.143]],'#945448','granite');
    const inscribe=(x,y,width,h,label,color,font)=>{
      const seen=signs.length;
      n.sign(x,y,F(y)+.019,width,h,label,color,null,0,font);
      if(signs.length>seen)signs[seen].slope=-.638;
    };
    inscribe(-.232,1.038,2.947,.429,'刘长春体育馆','#272b2c','brush');
    inscribe(.952,.612,.811,.093,'闻世震 题','#6a4640','kai');
    for(const s of [-1,1]){
      const x=1.463*s,z=1.52;
      n.block(x,z,.362,.251);
      metal(n,x,.214,z,.359,.078,.194,'#605c54');
      metal(n,x,.312,z,.322,.167,.133,'#847f75');
      n.beam([x,.251,z-.079],[x,.448,z+.065],.351,.119,'#cfcbc0');
      n.face([[x-.145,.302,z-.132],[x+.145,.302,z-.132],[x+.145,.455,z-.014],[x-.145,.455,z-.014]],'#fff2d7','lit');
      n.light(x,.434,z-.11,.53);
    }
  }

  // North garden. The narrow evergreen beds turn back into the lawn,
  // leaving the middle of the island open. A continuous clipped profile
  // avoids a necklace of separate round bushes at pedestrian height.
  function clippedBed(b,path,n,h,r,rand){
    // Soft but clipped shoulders. The old hexagonal tube broke up into
    // hard planes at eye height, most visibly on the inside of the turn.
    const profile=[[-.78,.041,-.98,.018],[-.961,.384,-1,.027],[-1,.694,-.97,.225],
      [-.927,.861,-.852,.625],[-.712,.968,-.344,.936],[-.219,1.007,-.014,1],
      [.419,.995,.096,.991],[.778,.954,.454,.899],[.958,.831,.894,.447],
      [1,.535,.995,-.037],[.816,.052,.959,-.136]];
    const ring=(p,q,x,z,h,w)=>{
      const dx=q[0]-p[0],dz=q[1]-p[1],d=hypot(dx,dz),a=-dz/d,e=dx/d;
      const nx=b.c*a+b.s*e,nz=b.c*e-b.s*a;
      const points=[],normals=[];
      for(const [u,v,r,s] of profile){
        const j=.018*cos(x*8.31+z*.827+v*8.4+u);
        points.push([x+(w+j)*u*a,h*v+.012*sin(23.7*u+z*5.57+x*3.47),z+(w+j)*u*e]);
        normals.push(V3(nx*r,s,nz*r).normalize());
      }
      return {points,normals};
    };
    // Corner cutting keeps the turns smooth, then sample at equal distances.
    for(let k=0;k<2;k++){
      const next=[path[0]];
      for(let i=1;i<path.length;i++){
        const [a,u]=path[i-1],[c,v]=path[i];
        for(const t of [.25,.75])next.push([a+(c-a)*t,u+(v-u)*t]);
      }
      next.push(path[path.length-1]);
      path=next;
    }
    b.path(path,2.28*r,'pinebed');
    const length=[0];
    for(let i=1;i<path.length;i++)
      length.push(length[i-1]+hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]));
    const line=[];
    for(let i=0,j=1;i<n;i++){
      const d=length[length.length-1]*i/(n-1);
      while(j<path.length-1&&length[j]<d)j++;
      const [a,u]=path[j-1],[c,v]=path[j],t=(d-length[j-1])/(length[j]-length[j-1]);
      line.push([a+(c-a)*t,u+(v-u)*t]);
    }
    const shades=['#364a2c','#3c572c','#435d2a','#475f2e','#4e682e',
      '#526c32','#506b2f','#4c662c','#435d2d','#39552a'];
    // A few pairs of young leaves rise at different angles along each
    // clipped edge. Root them in the same two rings as the underlying
    // surface. Local randomness never affects the next planted island.
    const shoot=randomSeed(n*47241),tips=['#698039','#5f8039','#557539','#749343','#587335'];
    const along=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
    function edgeLeaves(first,last){
      const previous=forcedLOD;
      try{
        forcedLOD=2;
        const length=hypot(last[5][0]-first[5][0],last[5][2]-first[5][2]);
        const count=max(4,round(length*8.31));
        for(let i=0;i<count;i++){
          const k=[3,7,4,6,2,8,5][i%7],t=(i+.86*shoot())/count;
          const a=along(first[k],last[k],t),v=along(first[k+1],last[k+1],t);
          const [x,y,z]=along(a,v,.123+.732*shoot());
          const angle=shoot()*tau,span=.053+.047*shoot();
          const foot=[x,y-.018,z];
          for(let j=0;j<3;j++){
            const yaw=angle+j*2.051+.354*shoot(),dx=cos(yaw),dz=sin(yaw);
            const len=span*(.43+.47*shoot()),w=span*(.154+.09*shoot());
            const dy=span*(.47+.52*shoot()),tilt=w*(shoot()-.5);
            const u=x+dx*len*.543,p=z+dz*len*.543,q=y+.62*dy;
            b.face([foot,[u-dz*w,q+tilt,p+dx*w],[x+dx*len,y+dy,z+dz*len],
              [u+dz*w,q-tilt,p-dx*w]],tips[Math.floor(shoot()*tips.length)],'evergreen');
          }
        }
      }finally{forcedLOD=previous}
    }
    let prev;
    for(let i=0;i<n;i++){
      const [x,z]=line[i],j=rand(i),y=h*(.961+.074*j+.039*sin(x+z)),w=r*(.957+.102*j);
      const row=ring(line[max(0,i-1)],line[min(i+1,n-1)],x,z,y,w);
      if(prev){
        for(let k=0;k<profile.length-1;k++){
          const pts=[prev.points[k],prev.points[k+1],row.points[k+1],row.points[k]];
          const normals=[prev.normals[k],prev.normals[k+1],row.normals[k+1],row.normals[k]];
          polygonFace(pts.map(point=>b.wp(point)),shades[k],'evergreen',null,normals);
        }
        edgeLeaves(prev.points,row.points);
      }
      if(i===0||i===n-1)b.face(i?row.points:[...row.points].reverse(),shades[1],'evergreen');
      prev=row;
    }
  }

  function northGarden(b){
    const marker=B.frame(14.91,69.42,-.24);
    const lip=[[4.49,2.038],[3.21,2.224],[1.79,2.307],[.12,2.201],[-1.07,2.022],
      [-1.96,1.762],[-2.61,1.274],[-2.974,.682],[-3.121,.009],[-3.107,-.981]];
    const bed=[[20,53.15],[42.51,53.15],[43.67,53.36],[44.55,53.91],[45.29,54.93],
      [45.57,56.11],[45.57,69.41],[45.37,70.82],[44.66,71.78],[43.46,72.37],
      [42.16,72.56],[19.37,72.56],...marker.coords(lip),
      [12.47,66.33],[13.1,65.37],[14.06,64.82],[17.42,63.98],[18.84,63.02],
      [19.43,61.58],[19.59,58.89],[19.81,57.67]];
    const curved=bed.length;
    // The forecourt curves into the lawn behind the bronze. The wall and
    // notch share their centre with the memorial, rather than clipping its tile.
    for(let j=0;j<=16;j++){
      const a=pi*j/16,x=2.149*cos(a),z=-1.774*sin(a);
      bed.push([17.68+cos(.34)*x-sin(.34)*z,56.92+sin(.34)*x+cos(.34)*z]);
    }
    bed.push([15.13,55.93],[14.95,55.4],[15.17,54.59],[15.78,53.84],[16.96,53.32],[18.28,53.15]);
    b.ground(bed,'lawn');
    hallMarker(sub(b,marker.x,marker.z,marker.a),lip);
    for(let i=0;i<bed.length;i++){
      if((i>=12&&i<11+lip.length)||(i>=curved&&i<curved+16))continue;
      const [x,z]=bed[i],[u,v]=bed[(i+1)%bed.length];
      b.beam([x,.052,z],[u,.052,v],.154,.124,'#aaa89b','stone');
    }
    // Keep the previous hedge's 121 random samples, so the rest of the
    // campus receives the same sequence of plant colours and sizes.
    clippedBed(b,[[20.47,54.72],[25.66,54.4],[31.54,54.73],[32.39,57.54],[30.28,59.88],
      [26.37,60.19],[25.7,62.99],[27.95,65.21],[32.78,65.39],[33.24,68.91],
      [29.85,71.02],[21.14,71.03],[19.37,69.44],[17.57,68.53],[13.29,67.43]],61,.617,.459,()=>b.rand());
    clippedBed(b,[[35.64,54.64],[41.46,54.49],[44.19,55.6],[44.16,68.16],[43.03,71.01],
      [36.11,71.24],[34.38,69.55],[35.61,67.38],[39.12,67.02],[40.19,64.48],
      [39.57,62.04],[35.33,61.54],[34.23,59.52],[35.47,57.38],[38.31,57.65]],
      60,.529,.409,()=>b.rand());
    // Six tall, narrow conifers stand together at the west end of the
    // island. The eastern canopy is broader and shades the memorial.
    for(const [x,z,h] of [[42.27,68.04,10.41],[39.49,68.81,11.92],[36.62,69.08,10.74],
      [41.07,65.13,12.11],[37.62,64.24,11.54],[39.08,61.76,9.91]])
      b.tree(x,z,h,'pine','columnar');
    b.tree(22.52,60.06,7.37,'pine');
    b.tree(21.33,66.32,8.54,'pine');
    for(const [x,z,h] of [[16.32,66.37,5.88],[18.98,65.93,7.16]]){
      b.tree(x,z,h,'decid');
      for(const u of [-.382,.382]){
        b.rod([x+u,.01,z],[x+u,1.284,z],.034,'#99774e',6,'wood');
        b.rod([x+u,1.183,z],[x,1.183,z],.034,'#946e46',6,'wood');
      }
    }
    // Turn with the rounded kerbs so the seated view clears the stair wall.
    b.bench(15.31,53.386,pi+.83);
    b.bench(45.01,53.48,pi-.73);
    b.lamp(46.36,63.27,4.46);
  }

  // A small static bronze memorial beside the forecourt, set in the arc
  // of the planter, as seen from both sides of the approach.
  function championMonument(p){
    const granite='#d4cec7',gilt='#d29e49';
    p.clear(0,0,5.33,5.05);p.block(0,0,1.14,1.22);
    p.box(0,.069,0,1.21,.151,1.16,'#9e938f',0,'granite');
    p.box(0,.153,0,1.128,.057,1.058,'#ada3a0',0,'granite');
    p.box(0,1.029,0,1.067,1.756,1.004,granite,0,'granite');
    p.box(0,1.923,0,.824,.102,.756,'#937d6d',0,'granite');
    p.sign(0,1.559,.511,.671,.136,'体育先驱',gilt,null,0,'kai');
    p.sign(0,1.282,.511,.879,.153,'刘长春教授',gilt,null,0,'kai');
    // Set the attribution in type. The source photograph is not a texture.
    p.sign(.238,.979,.511,.353,.107,'荣高棠',gilt,null,0,'kai');
    // Cast silhouette of the memorial in the November 2025 north entrance
    // photograph. Heights and widths in mm from the top of the plinth.
    // Longitudinal sections keep the sloping shoulders and the undercut
    // below the chin intact when seen from the sides of the square.
    const lift=1.974,patina='#393939',edge='#4d4a45',shade='#282828';
    const v=(x,y,z)=>[x*.001,lift+y*.001,z*.001];
    const part=(pts,c=patina)=>{
      // These patches are cut from a frontal outline. Ear clipping
      // keeps the concave corners of the lapels inside the cast.
      const contour=pts.map(([x,y])=>new T.Vector2(x,y));
      for(const tri of T.ShapeUtils.triangulateShape(contour,[]))
        p.face(tri.map(i=>v(...pts[i])),c,'bronze');
    };
    const seam=(pts,r,c)=>{for(let i=1;i<pts.length;i++)p.rod(v(...pts[i-1]),v(...pts[i]),r*.001,c,6,'bronze')};
    // Reuse the local terrain batch. Smooth the cast sections, keeping
    // the broad planes of the lapels and the ridges around the eyes sharp.
    function cast(rows,n,c,shape){
      const signed=(t,r)=>Math.sign(t)*Math.pow(abs(t),r);
      const mesh=rows.map(([y,w,back,front,k=1],j)=>Array.from({length:n},(_,i)=>{
        const a=2*pi*i/n,s=sin(a),t=cos(a);
        const x=w*signed(s,k),z=(back+front+(front-back)*signed(t,k))*.5;
        return p.wp(v(...(shape?shape(x,y,z,t,j,a):[x,y,z])));
      }));
      const dir=(a,b)=>V3(a[0]-b[0],a[1]-b[1],a[2]-b[2]).normalize();
      const normals=mesh.map((row,j)=>row.map((o,i)=>{
        const next=row[(i+1)%n],prev=row[(i+n-1)%n],up=mesh[j+1]?.[i],dn=mesh[j-1]?.[i];
        return dir(next,o).add(dir(o,prev)).cross(dir(up||o,o).add(dir(o,dn||o))).normalize();
      }));
      for(let j=0;j<mesh.length-1;j++)for(let i=0;i<n;i++){
        const k=(i+1)%n,corners=g=>[g[j][i],g[j][k],g[j+1][k],g[j+1][i]];
        polygonFace(corners(mesh),c,'bronze',null,corners(normals));
      }
      const top=mesh[mesh.length-1];
      const centre=[0,1,2].map(k=>top.reduce((sum,v)=>sum+v[k],0)/n);
      for(let i=0;i<n;i++)polygonFace([centre,top[i],top[(i+1)%n]],c,'bronze');
    }
    const previous=forcedLOD;
    try{
      forcedLOD=1;
      cast([[0,222,-131,187,.82],[28,236,-141,192,.8],[117,327,-167,194,.8],
        [219,430,-179,177,.8],[281,464,-160,158,.77],[319,464,-141,142,.8],
        [345,437,-137,129,.83],[356,360,-132,125,.85],[366,251,-132,124,.83],
        [392,166,-130,115,.78],[411,133,-124,103]],26,patina,
        (x,y,z,t)=>[x,y+(y>120?1:0)*22*Math.pow(x/464,2),z-abs(x)*.051]);
      cast([[346,148,-118,122],[429,127,-114,112],[503,123,-112,116],[563,115,-97,126]],16,'#353332');
      // The front rim of the jaw projects beyond the neck. A full head
      // rather than a mask is visible from the western return walk.
      cast([[435,36,95,152],[445,78,32,171,.91],[472,107,-29,185,.78],
        [498,132,-78,188,.845],[520,144,-104,183,.846],[538,150,-135,190,.793],
        [554,155,-153,187,.854],[573,158,-163,181,.834],[590,161,-170,178,.809],
        [620,166,-179,181,.837],[641,165,-183,179,.833],[654,163,-186,173,.821],
        [665,161,-189,174,.81],[683,162,-190,186,.787],[702,163,-190,184,.8],
        [739,164,-185,175,.83],[779,158,-176,162,.89],[817,138,-153,138],
        [849,99,-112,99],[863,38,-62,37],[866,8,-27,-3]],32,edge,
        (x,y,z,t)=>{
          if(t<=0)return [x,y,z];
          const r=abs(x),d=(cx,cy,w,h)=>Math.exp(-(((r-cx)/w)**2+((y-cy)/h)**2));
          const relief=11*d(91,614,53,36)-14*d(66,654,35,19)+9*d(47,686,37,23)
            +7*d(0,552,56,25)-8*d(59,551,18,22)-6*d(103,554,40,39);
          return [x,y,z+t*relief];
        });
      // Hairline high at the temples and swept back over the crown.
      cast([[675,165,-180,188,.93],[729,170,-193,191,.952],[782,170,-188,181],
        [830,149,-161,164],[857,106,-118,124],[875,58,-74,73],[878,11,-23,10]],26,shade,
        (x,y,z,t,j,a)=>{
          const u=abs(x)/174,crest=Math.pow(max(0,t),.53);
          const w=max(0,1-j/4);
          const height=(-113*max(0,-t)+crest*(119-16*u)-53*Math.exp(-((t-.05)**2)/.035))*w;
          const front=Math.max(0.0,t);
          return [x-4*w,y+height+4*sin(3*a),z-max(0,height)*.273+front*3+max(0,-t)*max(0,-height)*.099];
        });
      forcedLOD=2;
      // Connecting curved sections continue into the brow, bridge and
      // alae. The subtle overhang is most apparent from level eye height.
      cast([[567,12,176,198],[572,22,174,206],[579,33,170,218],[586,36,169,226],
        [595,31,171,233],[602,26,171,232],[614,22,169,223],[637,18,162,207],
        [659,17,168,194],[680,21,168,188]],12,'#4d4a44');
      for(const side of [-1,1]){
        const mirror=A=>A.map(([x,y,z])=>[x*side,y,z]);
        const patch=(a,c)=>part(side>0?mirror(a):mirror(a).reverse(),c);
        const line=(a,r,c)=>seam(mirror(a),r,c);
        // Cutaway of the jacket, outer lapel, collar and tie.
        patch([[0,6,202],[43,336,168],[104,411,117],[185,392,101],
               [311,331,82],[224,306,127],[255,294,126]],'#464440');
        patch([[24,64,204],[228,293,143],[256,298,137],[202,263,149]],'#4d4944');
        patch([[13,33,205],[75,301,190],[102,400,135],[146,405,125]],'#393939');
        patch([[42,337,186],[9,379,157],[77,440,114],[104,416,121]],'#55514b');
        line([[13,20,206],[121,314,166],[146,405,125]],4,shade);
        line([[19,54,205],[104,162,188],[256,298,137],[224,306,127]],4,shade);
        patch([[0,27,205],[0,350,174],[21,339,178],[42,134,203]],'#343130');
        patch([[0,341,175],[23,338,183],[30,377,159],[0,387,159]],'#494541');
        // Recessed ears with a raised outer helix.
        p.oval(...v(164*side,617,2),.027,.062,.042,patina,'bronze',10);
        p.oval(...v(187*side,621,7),.006,.037,.021,shade,'bronze',8);
        line([[176,571,19],[190,593,-15],[194,649,-17],[182,671,10],[167,649,37]],6,edge);
        // Brow plane, curved eyelid and fine recessed line below it.
        patch([[23,673,184],[56,682,189],[88,687,170],[122,677,138],[100,690,167],[58,697,187],[34,690,195]],patina);
        line([[24,647,175],[46,657,174],[68,660,167],[91,660,155],[102,657,149]],2.83,shade);
        patch([[24,649,174],[50,656,172],[74,657,165],[100,656,150],[79,643,161],[50,641,170]],'#514e48');
        line([[34,646,176],[55,641,172],[86,648,159]],2.38,'#353332');
        p.oval(...v(63*side,651,163),.011,.008,.006,'#302f2d','bronze',7);
        // Planes of the nose, philtrum and lips.
        p.oval(...v(26*side,586,190),.019,.013,.019,'#46433f','bronze',8);
        line([[14,576,206],[25,578,208],[36,578,197]],2.68,shade);
        patch([[0,536,203],[0,548,197],[15,551,197],[50,534,182]],'#4a433e');
        patch([[0,519,185],[0,534,204],[50,534,182],[21,523,189]],'#59534b');
        line([[0,535,205],[21,537,198],[48,534,185],[52,531,176]],1.99,shade);
      }
      for(let j=-5;j<=5;j++){
        const x=j*17,t=abs(j)*.2;
        seam([[x,805-t*18,153-32*t*t],[x+21,844-18*t,135-26*t*t],
          [x+8,877-21*t*t,56-9*t],[x-24,869-26*t,-42]],4.4,'#393736');
      }
    }finally{forcedLOD=previous}
    // Individual granite blocks follow the ellipse, with a narrow joint
    // between polished tops. The front stays clear from either side.
    const back=[];
    for(let j=0;j<=16;j++){
      const a=pi*j/16;
      back.push([2.462*cos(a),-.517-1.703*sin(a)]);
      if(j===16)break;
      const stone=(t,r,y)=>[(2.027+r)*cos(t),y,-(1.653+r)*sin(t)];
      const u=a+.0017,v=a+pi/16-.0017;
      const face=(h,d,r,s,c)=>p.face([stone(u,r,h),stone(v,r,h),stone(v,s,d),stone(u,s,d)],c,'granite');
      const rock=j%3===0?'#908482':'#978b89';
      face(-.01,.489,-.117,-.117,rock);
      face(.489,-.01,.117,.117,'#877b76');
      face(.489,.524,-.117,-.098,'#bcaeaa');
      face(.524,.524,-.098,.098,'#ad9893');
      face(.524,.489,.098,.117,'#bcaeaa');
      if(!j||j===15){
        const t=j?v:u,end=[stone(t,-.117,0),stone(t,.117,0),stone(t,.098,.524),stone(t,-.098,.524)];
        p.face(j?end.reverse():end,rock,'granite');
      }
      p.barrier([stone(u,-.12,0),stone(v,-.12,0),stone(v,.12,0),stone(u,.12,0)].map(([x,y,z])=>[x,z]));
    }
    clippedBed(p,back,22,.875,.373,i=>.5+.48*cos(i*7.39));
    p.tree(2.43,-1.097,8.187,'pine','spreading');
  }

  // The pool has a gently rising lean-to vault and a sparsely glazed west flank.
  // The interior and east entry dimensions are not available in the field photos.
  function pool() {
    const b=local(325.3,310.75,half);
    b.clear(0,0,45.6,109.3);
    b.block(0,-.06,42.72,106.48);
    b.box(0,5.23,0,42.72,10.46,106.46,'#d7d2c7');
    b.box(0,.48,0,43,.96,106.88,'#948f82');
    const N=18;
    const p=(i,z,lower=0)=>[-21.69+43.38*i/N,13.94+2.26*cos(pi*i/N)+1.39*sin(pi*i/N)-lower,z];
    // The west elevation, seen across the running gallery, has two
    // continuous rows of blue-green clerestory glazing below a deep
    // projecting truss. Follow the rake of the roof on *both* edges.
    const seams=[-54.96,-32,-11.22,-9.51,-2.91,-1.2,5.4,7.11,13.71,15.42,
      22.02,23.73,30.33,32.04,38.64,40.35,54.96];
    for(let i=0;i<N;i++){
      cover(b,(p(i,0)[0]+p(i+1,0)[0])*.5,0,43.38/N+.025,110.15,
        max(p(i,0)[1],p(i+1,0)[1])+.215);
      for(let j=1;j<seams.length;j++){
        const a=seams[j-1],v=seams[j],sky=v-a<2;
        b.face([p(i,a),p(i+1,a),p(i+1,v),p(i,v)],
          sky?'#6b8187':j<3?'#87837e':'#b4a699',sky?'smokedGlass':'metal');
      }
      b.beam(p(i,-55),p(i,55),.096,.103,'#888781');
      for(const z of [-32,-10.4,6.25,22.87,39.44])b.beam(p(i,z),p(i+1,z),.122,.126,'#e0dcd4');
      for(const s of [-1,1]){
        if(s<0){
          const z=-53.376,edge=-54.88;
          const A=p(i,z),C=p(i+1,z),U=p(i,z,1.57),V=p(i+1,z,1.57);
          b.face([A,C,V,U],'#56605f','metal');
          for(let j=0;j<2;j++){
            const a=1.57+j*1.453,c=a+1.453;
            b.face([p(i,z,a),p(i+1,z,a),p(i+1,z,c),p(i,z,c)],j?'#548b8d':'#41757a','smokedGlass');
          }
          b.face([p(i,z,4.476),p(i+1,z,4.476),[C[0],.55,z],[A[0],.55,z]],'#ccc7ba','tile');
          for(const h of [1.56,3.02,4.474])
            b.beam(p(i,z-.04,h),p(i+1,z-.04,h),.087,.075,'#415a5f');
          for(const k of [i,i+.5])
            b.beam(p(k,z-.05,1.57),p(k,z-.05,4.49),.066,.082,'#415456');
          b.continuous(()=>{
            b.beam(p(i,edge),p(i+1,edge),.224,.196,'#eae7d9');
            b.beam(p(i,edge,1.43),p(i+1,edge,1.43),.109,.103,'#d4d4c9');
            b.beam(p(i,edge,i%2?1.43:0),p(i+1,edge,i%2?0:1.43),.087,.085,'#efede2');
            b.beam(U,p(i,edge,1.43),.086,.081,'#a1afa8');
          });
          continue;
        }
        const z=53.25*s,pa=p(i,z),pc=p(i+1,z);
        const u=[pa[0],pa[1]-1.21,z],v=[pc[0],pc[1]-1.21,z];
        b.face([pa,pc,v,u],'#748d9a','glass');
        b.face([u,v,[pc[0],10.45,z],[pa[0],10.45,z]],'#c3c4be','stone');
        b.beam(u,v,.12,.12,steel);
        metal(b,pa[0],pa[1]-.62,z+.08*s,.09,1.23,.096,snow);
        b.beam(p(i,55*s),p(i+1,55*s),.24,.26,snow);
        b.rod([u[0],u[1]-.25,z],p(i+1,54.95*s),.063,snow,6);
        b.rod([v[0],v[1]-.21,z],p(i+1,54.95*s),.063,steel,6);
      }
    }
    for(const s of [-1,1]){
      const crown=p(s>0?N:0,0)[1];
      glass(b,s*21.44,(crown+10.43)/2,0,.42,crown-10.43,106.41,'#608292');
      for(let i=0;i<17;i++){
        const z=(i-8)*6.21;
        glass(b,s*21.52,6.72,z,.32,5.42,5.68,'#5a7f88');
        metal(b,s*21.71,(crown+10.43)/2,z,.18,crown-10.43,.13,snow);
        metal(b,s*21.79,6.74,z,.11,.11,5.87,snow);
        metal(b,s*21.79,6.75,z,.11,5.54,.09,snow);
        b.box(s*21.61,5.15,z-3.13,.64,10.3,.52,'#b4b8b5');
        if((i%4)===0){
          glass(b,s*21.57,1.91,z,.21,3.54,3.6);
          metal(b,s*21.76,1.96,z,.15,3.75,.10,snow);
          metal(b,s*22.08,3.86,z,1.57,.18,4.5,snow);
        }
      }
      for(const h of [3.86,9.6,10.31])metal(b,s*21.75,h,0,.46,.26,107.1,snow);
      if(s<0){
        for(let i=0;i<=4;i++){
          const x=-20+i*10,index=(x+21.69)*N/43.38,roof=p(index,0)[1]-4.26;
          for(const k of [-1,1]){
            glass(b,x+k*.49,roof/2,-53.434,.57,roof,.183,'#354952');
            for(const y of [3.2,6.4,9.6])if(y<roof)metal(b,x+k*.49,y,-53.561,.62,.072,.1);
            b.beam([x,roof-.12,-53.731],p(index+k*.81,-54.88,1.43),.149,.153,'#e9e6d9');
          }
          b.box(x,roof/2,-53.57,.48,roof,.67,'#cfd0ca');
          b.box(x,roof-.208,-53.573,.552,.737,.743,'#9ca7a4',0,'metal');
        }
        for(let i=0;i<4;i++)b.hedge(-15+i*10,-54.65,8.73,.72,1.12);
        continue;
      }
      for(let i=-6;i<=6;i++) {
        const x=i*3.13;
        glass(b,x,5.42,53.42*s,3.02,9.55,.25,'#517683');
        for(const h of [3.65,7.62,9.51]) metal(b,x,h,53.63*s,3.12,.13,.18,snow);
        if(i%2===0)b.box(x+1.56,5.42,53.81*s,.32,10.62,.77,'#c5c4ba');
      }
      b.box(0,8.92,53.94*s,19.42,2.76,.69,'#e4dfd4');
      b.sign(0,8.91,54.32*s,6.84,1.53,'游泳馆','#304b59',null,s===1?0:pi,'kai');
    }
    ground(b,0,65.2,43,25.4,'paving');
    ground(b,24,0,5.6,104.8,'paving');
    // Low connection between the pool and the arena, as seen behind the stands.
    b.box(26.7,5.94,-44.7,10.8,.82,15.13,'#d1cfc6');
    for(const z of [-51,-43])for(const x of [23.4,29.3]){
      b.box(x,2.87,z,.58,5.74,.55,'#c4c3be');
      b.block(x,z,.58,.55);
    }
    b.path([[-22.6,-52],[-22.6,67],[21.8,67],[23.1,50]],3.4,'path');
    b.box(0,4.03,56.22,21.24,.37,5.84,'#a2b6b6',0,'metal');
    b.box(0,4.21,56.22,20.94,.073,5.76,'#789699',0,'glass');
    for(const s of [-1,1]){
      b.cyl(9.15*s,2.04,58.26,.24,.27,4.08,snow,10);
      b.block(9.15*s,58.26,.49,.49);
      b.lamp(17.7*s,63.56,4.95);
      b.bench(14.44*s,59.72,0);
      b.light(6.5*s,3.62,56.85,1.51);
      b.tree(17.45*s,57.96,5.3,'decid');
    }
    for(let i=-3;i<=3;i++){
      metal(b,i*2.24,2.01,53.78,.11,3.83,.18,snow);
      if(i<3) b.box(1.12+i*2.24,2.13,53.59,2.1,.077,.11,'#8ec6c8',0,'lit');
    }
  }

  // Each pitch shares one mesh for its goals, including the seams where
  // the roof meets the sides. The centre sags behind the slanting stays.
  function lace(g,w,h,back,top){
    if(typeof staticItem!=='function')return;
    const {p,uv,idx}=laces;
    // Whole repeats meet under the pipes. The back bows in the middle
    // and the roof dips between its four fixed edges, never at the seam.
    function web(n,m,width,height,at){
      const cols=round(width/.215),rows=round(height/.226);
      for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
        const u=i/n,v=j/m,a=p.length/3;
        p.push(...g.wp(at(u,v)));
        uv.push(u*cols,v*rows);
        if(i*j)idx.push(a-n-2,a-1,a,a-n-2,a,a-n-1);
      }
    }
    const span=u=>w*(u*2-1),sag=u=>4*u*(1-u);
    const reach=v=>back+(top-back)*v;
    const length=hypot(h-.067,back-top);
    web(6,4,w*2,length,(u,v)=>[
      span(u),.067+v*(h-.067),reach(v)+.176*sag(u)*sag(v)
    ]);
    web(6,3,w*2,top,(u,v)=>[span(u),h-.101*sag(u)*sag(v),top*v]);
    for(const s of [-1,1])web(3,4,(back+top)*.5,h,(u,v)=>[
      s*(w+.069*sag(u)*sag(v)),.067+v*(h-.067),u*reach(v)
    ]);
  }
  function goal(b,x,z,a,width,high=true,depth=0) {
    const g=sub(b,x,z,a),w=width/2,h=high?2.44:2.01;
    const d=depth||(high?2.16:1.485),top=d*(high?.57:.287);
    instance('goal-'+[width,h,d].join(','),g.x,g.y,g.z,1,1,1,white,g.a,'metal',8);
    for(const side of [-w,w])g.block(side,.03,.16,.18);
    lace(g,w,h,d,top);
  }
  function football(b,w,d,full=true,kind='natural') {
    const r=w/2,l=d/2;
    const boxD=full?16.5:10.4,boxW=full?40.32:28.3;
    const center=full?9.15:6.03,goalW=full?7.32:5.66, spot=full?11:7.65;
    // 2025 overhead view (修缮中心 6971, photos 5 and 8). The halfway
    // line bisects the thirteenth pale strip. Only the dark margins
    // extend past the end lines and taper towards the curved drains.
    if(kind==='western'){
      const span=z=>min(r+1.91,sqrt(36.04**2-max(0,abs(z)-42.195)**2));
      const edge=[-l-d/50,...Array.from({length:26},(_,i)=>-l+i*d/25),l+d/50];
      for(let i=1;i<edge.length;i++){
        const a=edge[i-1],v=edge[i];
        patch(b,[[-span(a),a],[-span(v),v],[span(v),v],[span(a),a]],
          i%2?'#236037':'#52a33d','lawn',.032);
      }
    }else{
      const strips=full?16:12,n=full?4:3;
      const turf=kind==='fu'?['#869d57','#829952']:['#708b46','#788f4a'];
      // Continue the turf under both goal posts and beyond the outer
      // half of the touchline. The centre line keeps its surveyed span.
      const span=w+1.264;
      for(let i=0;i<strips;i++){
        const z=-l+d*(i+.5)/strips,extra=i===0?-.728:i===strips-1?.728:0;
        for(let u=0;u<n;u++)panel(b,span*((u+.5)/n-.5),z+extra/2,span/n,d/strips+abs(extra),turf[i%2],'lawn',.032);
      }
    }
    b=markSurface(b.frame(0,0),.032);
    outline(b,0,0,w,d,.14);
    stripe(b,-r,0,r,0,.12);
    circle(b,0,0,center,.13,line,0,tau,full?84:48);
    panel(b,0,0,.35,.35,line,'overprint');
    for(const s of [-1,1]){
      const t=markSurface(b.frame(0,0,s===1?0:pi),.032);
      goal(t,0,l,0,goalW,full);
      for(const k of [-1,1]) {
        if(full) {
          const y=t.g(r*k,l);
          t.cyl(r*k,y+.82,l,.024,.025,1.64,white,6);
          const cloth=[[0,.0,.0],[.185,.023,.056],[.342,.019,-.017],[.591,-.047,.069]];
          for(let j=1;j<cloth.length;j++){
            const p=(i,h)=>[r*k+cloth[i][0],y+cloth[i][1]+h,l+cloth[i][2]];
            t.face([p(j-1,1.18),p(j-1,1.61),p(j,1.61),p(j,1.18)],j===2?'#eca930':'#f3b747','flat');
          }
        }
        circle(t,k*r,l,full?1:.71,.098,line,k===1?pi:1.5*pi,k===1?1.5*pi:tau,7);
      }
      for(const [m,n] of [[boxD,boxW],[full?5.5:3.9,full?18.32:13.6]]){
        stripe(t,-n/2,l-m,n/2,l-m,.12);
        for(const sx of [-1,1])stripe(t,sx*n/2,l,sx*n/2,l-m,.12);
      }
      const arc=Math.acos((boxD-spot)/center);
      circle(t,0,l-spot,center,.119,line,1.5*pi-arc,1.5*pi+arc,22);
      panel(t,0,l-spot,.34,.34,line,'overprint');
    }
    const ball=new CampusFaces(2);
    const inkColor=kind==='western'?'#152f39':'#213747';
    const turf=kind==='western'?'#236037':kind==='fu'?'#829952':'#708b46';
    matchBall(b,ball,full?9.18:8.54,full?3.43:5.63,.311,inkColor,.032,turf);
    triBatches.set('比赛用球 · '+kind,ball);
  }
  function bars(b,x,z,a,type=0,green=false){
    const t=sub(b,x,z,a),c=green?'#19705f':'#46378d',h=type===0?2.37:type===1?1.34:2.23;
    const rail=green?'#d0dad6':'#dab168';
    const p=(x,z)=>{
      t.cyl(x,h/2,z,.063,.069,h,c,7,'metal');
      t.cyl(x,h+.014,z,.061,.067,.043,green?c:'#bb4044',7,'metal');
      t.cyl(x,.08,z,.102,.124,.105,'#635c5e',7,'metal');
    };
    if(type!==1){
      for(const k of [-1,1])p(k*.78,0);
      for(let j=0;j<(type===0?8:1);j++){
        const y=h-.06-j*.28;
        t.rod([-.78,y,0],[.78,y,0],.03,j&&!green?'#554a92':rail,6);
      }
      t.block(0,0,1.61,.11);
    } else {
      for(const k of [-1,1]){
        for(const j of [-1,1])p(j*.86,k*.33);
        t.rod([-.98,h,k*.33],[.98,h,k*.33],.034,green?rail:'#e2ad5a');
      }
      t.block(0,0,1.93,.75);
    }
  }

  function sideGate(b,x,z,yaw,label,w=3.65){
    const g=sub(b,x,z,yaw);
    for(const k of [-1,1]){
      metal(g,k*w/2,1.94,0,.104,3.88,.111,'#214e46');
      g.block(k*w/2,0,.14,.14);
    }
    for(const y of [2.69,3.83])metal(g,0,y,0,w,.085,.09,'#214e46');
    g.box(0,3.24,0,w-.4,.85,.068,'#245382',0,'metal');
    for(const k of [-1,1])g.sign(0,3.24,k*.084,w-.74,.56,label,white,null,k<0?pi:0);
  }

  // 77 场北沿和西沿的毛石、浅色压顶与包塑隔网。西侧下场口保留宽度，
  // 士林路一侧另有 shilin.js 的路边矮墙，两者之间是旧球场的树池。
  function rubble(g,len,h,rows){
    g.box(0,h/2-.044,0,len,h+.052,.224,'#b7b2a2');
    g.box(0,h-.052,0,len+.012,.113,.31,'#dbd6ca');
    const R=randomSeed(8761+round(len*83));
    const stone=['#968d7d','#807c72','#a3a195','#9b9a8c','#877f72','#797b72'];
    const top=h-.119;
    for(let j=0;j<rows;j++){
      let x=-len/2;
      const meeting=k=>k*top/rows;
      while(x<len/2-.008){
        let dx=min(len/2-x,.286+R()*.532);
        if(len/2-x-dx<.264)dx=len/2-x;
        const y=meeting(j),Y=meeting(j+1);
        const a=x+.014,b=x+dx-.014,d=.118+R()*.008;
        g.face([[a,y+.012+R()*.039,d],[b-.032,y+.014,d],
          [b,Y-.052-R()*.065,d],[b-.106,Y-.015,d],
          [a+.024+R()*.086,Y-.015-R()*.03,d]],stone[Math.floor(R()*6)],'stone');
        x+=dx;
      }
    }
  }

  // The retaining wall is tall by the grey residence and falls away
  // towards the T junction. Each end of a wire panel lands on its own
  // cap, even where the mesh crosses a seam in the 4 m terrain grid.
  // The individual stones only draw at walking and middle distance.
  function mingdeFence(g,run,pitch){
    const paint='#174f42',sides=Math.ceil(run/2.89);
    const tint=['#80776a','#766c60','#918372','#66625b','#938b80','#7e7b74','#78776c'];
    const random=randomSeed(5883+round(g.z*47)),stones=new CampusFaces(1);
    const rim=x=>{
      const [,z]=g.pt(x,0);
      return pitch?.226+1.075*smooth((z+618)/54):.93+.168*sin((z+612)*.071);
    };
    const edge=i=>run*(i/sides-.5);
    const foot=x=>g.g(x,0)-.035;
    const top=x=>rim(x)+(pitch?2.69:2.86);
    for(let i=0;i<=sides;i++){
      const t=edge(i),end=edge(i+1),lo=rim(t),hi=rim(end);
      const pt=(x,h,z=0)=>[x,h,z];
      g.continuous(()=>{
        metal(g,t,(lo+top(t))*.5,0,.083,top(t)-lo+.128,.094,paint);
        metal(g,t,lo+.069,0,.142,.091,.157,'#465b50');
        if(i===sides)return;
        for(const [dy,d] of [[.107,.061],[1.128,.041],[top(t)-lo,.07]])
          g.beam(pt(t,lo+dy),pt(end,hi+dy),.064,d,paint);
      });
      if(i===sides)break;
      meshRuns.push({q:g,t,end,h:top(end)-g.g(end,0),startHeight:top(t)-g.g(t,0),
        sill:lo+.129-g.g(t,0),endSill:hi+.129-g.g(end,0)});
      const back=-.129,front=.129;
      for(const s of [back,front]){
        const p=[pt(t,foot(t),s),pt(end,foot(end),s),pt(end,hi-.082,s),pt(t,lo-.082,s)];
        g.face(s>0?p:p.reverse(),s>0?'#b3ab9c':'#a49b89','stone');
      }
      if(i===0||i===sides-1){
        const x=i===0?t:end;
        g.face([pt(x,foot(x),back),pt(x,foot(x),front),pt(x,rim(x)-.064,front),pt(x,rim(x)-.064,back)],stone);
      }
      g.beam(pt(t+.005,lo-.058),pt(end-.005,hi-.058),.341,.116,'#d5cdb8','stone');
      const layers=max(1,round((lo+hi-.176)*1.97));
      const at=(x,k,d)=>pt(x,mix(foot(x),rim(x)-.108,k/layers),d);
      for(let k=0;k<layers;k++){
        let x=t;
        while(x<end-.01){
          const right=min(end,x+.281+.355*random()),v=right>end-.21?end:right;
          const d=.134+.009*random(),j=.021+.071*random();
          const p=[at(x+.009,k+.112+.245*random(),d),at(x+j,k+.02+.091*random(),d),
            at(v-.022-.091*random(),k+.016+.105*random(),d),at(v-.012,k+.143+.213*random(),d),
            at(v-.014,k+.652+.235*random(),d),at(v-.053-.078*random(),k+.898+.08*random(),d),
            at(x+.041+.051*random(),k+.893+.084*random(),d),at(x+.015,k+.633+.204*random(),d)];
          g.face(p,tint[Math.floor(random()*tint.length)],'stone',stones);
          x=v;
        }
      }
    }
    triBatches.set('明德路墙面 '+round(g.z*100),stones);
    g.block(0,0,run,.273);
  }

  // The two gate leaves are parked along the fence. Retain the full
  // through route for the player, cyclists and the four small pitches.
  function mingdeGate(g){
    const paint='#194e42',step=.434,lip=.024,front=3.298;
    const low=g.g(0,front),rise=(lip-low)/3;
    for(let i=0;i<3;i++){
      const a=front-i*step,b=i===2?-.252:a-step,y=low+rise*(i+1);
      g.box(0,(y+low-.1)/2,(a+b)/2,3.63,y-low+.1,a-b-.001,'#b8b3a7');
      g.step(0,(a+b)/2,3.63,a-b+.003,y);
      g.box(0,y-.018,a-.006,3.63,.032,.039,'#dedbce');
      metal(g,0,y+.003,a-.057,3.582,.006,.035,'#756f65');
    }
    for(const s of [-1,1]){
      const x=s*1.843;
      g.block(x,0,.118,.167);
      metal(g,x,1.837,0,.124,3.724,.142,paint);
      metal(g,x,3.723,0,.161,.044,.177,'#567169');
      for(const y of [.572,2.36])metal(g,x,y,.079,.164,.176,.087,'#394841');
      // Folded frame, rollers and small red clasp.
      const u=x+s*1.312;
      for(const z of [x,u])metal(g,z,1.791,.148,.067,1.67,.056,paint);
      for(const y of [.984,1.816,2.601])metal(g,(x+u)/2,y,.148,1.341,.064,.054,paint);
      metal(g,x+s*.143,1.458,.206,.071,.245,.052,'#a33a35');
      const sill=g.frame(0,.147);
      meshRuns.push({q:sill,t:x,end:u,sill:1.013-sill.g(x,0),endSill:1.013-sill.g(u,0),
        h:2.6-sill.g(u,0),startHeight:2.6-sill.g(x,0)});
    }
    for(const y of [2.688,3.622])metal(g,0,y,0,3.678,.096,.103,paint);
    meshRuns.push({q:g,t:-1.839,end:1.839,h:3.62,sill:2.722});
    metal(g,0,3.274,.092,1.867,.426,.066,'#1a4460');
    g.sign(0,3.282,.143,1.535,.291,'七七足球场','#f0efe1');
    // 13:35–13:40. Brass characters on the low dark red panel,
    // left of the gate when seen from the road. No guessed fine print.
    const plaque=g.frame(-3.322,.207);
    plaque.box(0,.401,0,2.409,.697,.126,'#82483e',0,'granite');
    plaque.sign(0,.44,.082,2.024,.317,'77足球场','#e3bc77',null,0,'kai');
    for(const x of [-1.117,1.117])for(const y of [.14,.663])
      plaque.oval(x,y,.078,.027,.027,.01,'#b99c68','metal');
    const whitebox=g.frame(-2.535,.29,-.081);
    metal(whitebox,0,1.734,0,.809,1.03,.043,'#d8d6c4');
    whitebox.sign(0,2.121,.032,.656,.098,'场地须知','#375856');
    for(const [i,s] of ['请爱护草坪','随手带走垃圾','请勿攀爬围网'].entries())
      whitebox.sign(0,1.892-.179*i,.032,.598,.081,s,'#455957');
    metal(whitebox,0,2.006,.031,.696,.017,.009,'#486563');
    // 14:00. Two covered wheeled cases, a small pail, and a long
    // handled broom tucked behind the near corner of the blue-roof hut.
    const kit=g.frame(-2.018,-1.112,-half);
    for(const s of [-1,1]){
      const t=kit.frame(.306*s,0);
      t.box(0,.493,0,.57,.781,.477,'#384b56',0,'metal');
      t.box(0,.896,0,.617,.064,.511,'#c4c8c8',0,'metal');
      t.block(0,0,.576,.482);
      for(const y of [.224,.697,.837])metal(t,0,y,0,.602,.034,.492,'#a9bbc1');
      for(const x of [-.239,.239]){
        metal(t,x,.489,.246,.027,.726,.028,'#b6c5c6');
        t.oval(x,.086,.14,.036,.082,.078,'#242c2d','flat');
      }
      metal(t,0,.708,.258,.096,.116,.031,'#758d95');
    }
    kit.cyl(.861,.242,0,.175,.139,.459,'#b6bab6',8,'metal');
    kit.cyl(.861,.476,0,.178,.179,.022,'#344342',8,'metal');
    kit.rod([.87,.487,0],[1.06,1.712,.116],.022,'#967646',6);
  }

  // Complete the gap in the custom Mingde Road treatment, matching
  // eastNeighborhood() where the two rows pass the grey residences.
  function mingdeWalk(){
    const road=B.data.roads.find(r=>r.id===33126282);
    if(!road||typeof northLine!=='function')return;
    const line=northLine(B,road.p.slice(2,4));
    const a=line.tForZ(-623.04),b=line.tForZ(-558.41);
    line.ribbon(a,b,0,8,'asphalt',true);
    line.ribbon(a+.56,b,0,.142,'yellow');
    const fence=B.frame(155.651,-566.035,pi*.5,terrain(155.651,-566.035));
    rubble(fence.frame(0,0,pi),16.67,.767,3);
    fence.block(0,0,16.67,.238);
    for(const y of [.855,1.773])metal(fence,0,y,0,16.72,.072,.078,'#273938');
    for(let i=-48;i<=48;i++){
      const post=!(i%12);
      metal(fence,i*.173,1.277,0,post?.083:.031,post?1.133:1.026,post?.081:.038,'#293b3a');
    }
    for(const s of [-1,1]){
      line.ribbon(a,b,s*3.79,.125,'white');
      line.ribbon(a,b,s*5.286,2.343,'brick');
      northKerb(B,line,a,b,s*4.065,.168,true,true);
      for(const z of [-571,-606])northGrate(line.at(line.tForZ(z+s*1.054),s*3.734));
      const stations=s<0?[-619,-612.8,-606,-599.01,-592.5,-585.96,-579,-572.4,-566,-560.36]:
        [-618.17,-611.74,-603.26,-595.83,-589.12,-582.51,-576.61,-570.35,-563.32];
      for(const z of stations){
        const f=line.at(line.tForZ(z),s<0?-4.48:4.953);
        northTreeWell(f,13.63+1.32*sin(.741*z+s),'decid');
      }
      for(const z of s<0?[-604.28,-576.08]:[-615.07,-591.38,-566.73]){
        const f=line.at(line.tForZ(z),s<0?-4.57:4.852,-s*half);
        f.streetLight('northBlue');
        (B.streetPosts||=[]).push([f.x,f.z,.188]);
        f.block(0,0,.235,.235);
      }
    }
    // Keep both barrier runs north of the approach to the basketball gate.
    for(const z of [-618.586,-611.201]){
      const f=line.at(line.tForZ(z),4.249,half);
      metal(f,0,.789,0,4.52,.074,.07,'#507e97');
      metal(f,0,.181,0,4.52,.072,.068,'#7697a3');
      for(let i=0;i<=20;i++){
        const x=(i-10)*.224;
        if(i%10===0){
          metal(f,x,.445,0,.106,.896,.103,'#547c96');
          metal(f,x,.09,0,.219,.114,.327,stone);
        }else metal(f,x,.481,0,.036,.603,.042,snow);
      }
      f.block(0,0,4.54,.124);
    }
    const caution=line.at(line.tForZ(-591.38),4.852,0);
    for(const [r,d,c] of [[.503,.121,'#242a27'],[.402,.126,'#e4aa28']]){
      caution.face([[0,2.399+r,d],[-.893*r,2.399-.594*r,d],[.893*r,2.399-.594*r,d]],c,'flat');
    }
    caution.sign(0,2.389,.14,.151,.322,'!','#242a27');
  }

  // The white cabin beside the exercise bars has a different plan from
  // the double-door one facing the artificial turf at the 77 pitches.
  function kitCabin(g,twin){
    const w=twin?6.12:4.156,h=2.66,d=twin?1.528:3.365;
    const blue=twin?'#135a7a':'#4e839b';
    g.box(0,1.231,0,w,h+.17,d,'#dcded5',0,'metal');
    g.block(0,0,w,d);
    g.box(0,h-.015,0,w+.251,.131,d+.257,'#295779',0,'roof');
    const f=g.frame(0,d/2);
    for(const s of [-1,1]){
      metal(f,s*(w/2-.048),h/2,.017,.11,h,.082,blue);
      if(twin){
        const door=f.frame(s*2.129,0);
        metal(door,0,1.036,.041,.984,2.144,.084,'#1d4361');
        metal(door,0,.992,.093,.83,1.983,.05,'#32656e');
        metal(door,-s*.301,1.107,.145,.042,.224,.072,steel);
        metal(door,.379,.981,.169,.18,.302,.139,steel);
      }
    }
    for(const x of twin?[-.786,.786]:[0]){
      const a=twin?1.016:2.239;
      metal(f,x,1.519,.053,a+.146,1.292,.065,shadow);
      glass(f,x,1.519,.085,a,1.189,.059,'#455c56');
      for(let i=-3;i<=3;i++)metal(f,x+i*a/7.46,1.522,.134,.028,1.191,.027,snow);
      metal(f,x,1.716,.148,a+.072,.057,.034,snow);
      metal(f,x,.933,.169,a+.146,.087,.204,steel);
    }
    if(twin){
      metal(f,.319,2.007,.158,.321,.4,.044,'#a7342e');
      f.sign(.319,2.012,.189,.273,.15,'禁烟',white);
    }else{
      const q=g.frame(-w/2,0,-half);
      metal(q,0,1.04,.043,.997,2.132,.079,'#336982');
      glass(q,0,1.694,.127,.754,.562,.05);
    }
  }
  // Low kerbs support the mesh even where the ground falls away.
  function curbRail(b,x,z,l,a,rise=.188){
    const q=sub(b,x,z,a),n=ceil(l/6.31);
    for(let i=0;i<n;i++){
      const u=(i/n-.5)*l,v=u+l/n;
      q.beam([u,q.g(u,0)+rise-.119,0],[v,q.g(v,0)+rise-.119,0],.235,.25,'#c2bfb3','stone');
    }
  }
  // Four small goals are parked along each western stadium touchline.
  // At Fujia the pairs flank the midfield gates.
  function trainingGoals(b,west) {
    for(const s of [-1,1]){
      for(const [z,w] of west?[[-36.4,3.145],[-19.72,5.57],[15.58,5.57],[42.92,3.12]]:
        [[-10.44,3.42],[10.44,3.42]]){
        goal(b,s*(west?34.12:30.91),z,s*half,w,false,west?1.297:1.422);
      }
    }
  }
  function smallField(x,z,a,w,d,label,seven=false) {
    const b=local(x,z,a);
    b.clear(0,0,w+1,d+1);
    ground(b,0,0,w,d,'court');
    ground(b,0,0,w-1.45,d-1.45,'lawn');
    if(seven) {
      // The high west bank looks across two pairs of *lengthwise* pitches.
      // At night the cabin is just past the middle floodlight on the east.
      // xszx.dlut.edu.cn/info/1007/4171.htm and tycgzx.dlut.edu.cn/info/1020/4164.htm
      const fillW=w-1.38,fillD=d-1.38;
      for(let i=-8;i<8;i++)for(let j=-2;j<2;j++){
        panel(b,(i+.5)*fillW/16,(j+.5)*fillD/4,fillW/16,fillD/4,
          ['#49813c','#42783b','#497e3b','#43793a'][(i+8)%4],'lawn',.027);
      }
      for(const k of [-1,1])for(const v of [-1,1]){
        const t=markSurface(sub(b,k*15.27,v*16.58),.027);
        const l=14.002,ww=26.94;
        outline(t,0,0,ww,l*2,.124);
        stripe(t,-ww/2,0,ww/2,0,.11);
        circle(t,0,0,3.1,.097,line,0,tau,40);
        panel(t,0,0,.223,.223,line,'overprint');
        for(const q of [-1,1]){
          const u=markSurface(t.frame(0,0,q===1?0:pi),.027);
          goal(u,0,l,0,3.2,false);
          // White quarter sectors at all four corners, cast into the turf.
          for(const s of [-1,1]){
            const arc=[[s*ww/2,l]];
            for(let i=0;i<=7;i++)arc.push([s*(ww/2-.457*cos(i*half/7)),l-.457*sin(i*half/7)]);
            patch(u,arc,line,'overprint');
          }
          stripe(u,-5.42,l-4.88,5.42,l-4.88,.107);
          for(const s of [-1,1])stripe(u,s*5.42,l,s*5.42,l-4.88,.109);
          circle(u,0,l-3.67,2.18,.096,line,pi*1.19,pi*1.81,12);
          panel(u,0,l-3.67,.22,.22,line,'overprint');
        }
      }
      // Each touchline has three light masts, as in the 2024 refurbishment.
      for(const k of [-1,1]){
        // Shift the centre bases just clear of the gate and its 3.65 m aisle.
        flood(b,k*(w*.5-1.024),-2.647,-k*half,13.47,false,8);
        if(k>0)continue; // Mingde Road has its own row of mature planes.
        for(let j=-3;j<=3;j++){
          // Retain the original clearance beside the Mingde Road lamp.
          const h=11.81+((j+5)%3)*1.43;
          b.tree(k*(w/2+1.15),j*8.96+2.1,h,'decid');
        }
      }
    } else {
      football(b,w-14,d-13,false,'fu');
      for(const s of [-1,1]){
        for(let i=-4;i<=4;i++){
          b.tree(s*(w/2-1.46),i*8.33+1.39,9.21+(i%3)*.88,'decid');
          if(i!==0)b.tree(i*7.22,s*(d/2-.97),8.73+((i+6)%4)*.83,'decid');
        }
        // Portable small goals are kept behind either end of the principal pitch.
        for(const j of [-1,1])goal(b,j*13.4,s*(d/2-5.22),s<0?pi:0,3.45,false);
        const g=sub(b,s*(w/2-2.82),-19.42,half);
        for(let j=-2;j<=2;j++)bars(g,j*2.28,0,0,(j+3)%3);
      }
    }
    if(seven){
      // Leave the centre route clear in both directions. The cabin has a
      // blue eave, two windows and two doors facing back across the pitches.
      kitCabin(sub(b,30.246,5.415,-half),true);
      ground(b,30.246,5.414,1.719,6.67);
    }else{
      trainingGoals(b,false);
      kitCabin(sub(b,-34.04,-35.13),false);
      ground(b,-34.04,-35.17,4.627,4.192);
    }
    const meshGreen='#205b4e';
    for(const s of [-1,1]) {
      const dz=s*(d*.5-.38),dx=s*(w*.5-.38),length=w-.73;
      const highWall=seven&&s<0;
      if(highWall)rubble(sub(b,0,dz),length,1.835,6);
      else curbRail(b,0,dz,length,0);
      rail(b,0,dz,length,0,highWall?2.282:3.76,meshGreen,highWall?2.939:3.453,false,highWall?1.806:.024);
      if(seven&&s>0)mingdeGate(b.frame(dx,0,half));
      else sideGate(b,dx,0,s*half,label);
      if(!seven){
        ground(b,s*(w*.5-3.69),0,5.66,d-1.93,'brick');
        ground(b,s*(w*.5-1.769),0,4.03,3.65);
        // The white training lights are visible above the line of small
        // side goals. Leave the gate itself and the centre circle open.
        for(let z of [-30.79,4.978,29.615]){
          const t=sub(b,s*35.64,z,-s*half);
          t.cyl(0,3.331,0,.057,.092,6.62,steel,7,'metal');
          t.cyl(0,.234,0,.169,.208,.446,stone,8);
          metal(t,0,6.641,.139,.485,.264,.383,'#687179');
          t.box(0,6.572,.343,.417,.184,.038,'#fff4d6',0,'lit');
          t.light(0,6.458,.45,1.04);
          t.block(0,0,.343,.343);
        }
      }
      for(const u of [-1,1]){
        const cz=u*(d*.25+1.16),run=d*.5-3.13;
        if(seven&&s>0)mingdeFence(b.frame(dx,u*(d*.5-.38+1.84)*.5,half),d*.5-.38-1.84,true);
        else{
          if(highWall)rubble(sub(b,dx,cz,half),run,1.569,5);
          else curbRail(b,dx,cz,run,half);
          rail(b,dx,cz,run,half,highWall?2.356:3.76,meshGreen,3.284,false,highWall?1.539:.024);
        }
        flood(b,s*(w*.5-1.04),u*(d*.5-1.67),Math.atan2(-s,-u),12.61,false,6);
        b.bench(s*(seven?30.38:w*.5-3.82),u*(seven?10.277:8.43),-s*half);
      }
    }
    secureNets();
  }


  // Pale blue and mint stepped stands face the covered west rostrum. The seats are
  // coloured treads rather than an array of individual temporary chairs.
  // Reference: tycgzx.dlut.edu.cn/info/1020/4114.htm
  // Paint across the risers and treads so the figures read from the
  // opposite stands, without blocking a player climbing the coloured steps.
  const relay=[
    '          ##   ','          ##   ','       ###     ','      # ####  #',
    '     # ###  ## ','       ##      ','      ####     ','      #  ##    ',
    '     ##   #    ',' ####     #    ',' #        ###  '
  ];
  // 14 mm chamfer on each step. Use the same indexed surface for the
  // aisle and the enamel, so the front lip never floats over a riser.
  // U counts expansion joints in sixteenths. V follows the folded face.
  function coatedStep(b,p,c,u0,u1){
    const heights=[0,62,66,230];
    let a=b.wp(p(0,0)),d=b.wp(p(1,0));
    for(let j=1;j<=3;j++){
      const e=b.wp(p(0,j)),f=b.wp(p(1,j)),v=heights[j-1],w=heights[j];
      polygonFace([a,d,f,e],c,'terrace',[[u0,v],[u1,v],[u1,w],[u0,w]]);
      a=e;d=f;
    }
  }
  function straightTread(t,l,r,y,k,rise,depth,c,paint){
    const stepY=[y-rise,y-.014,y,y],stepZ=[k,k,k-.014,k-depth];
    const point=(x,i)=>[x,stepY[i],stepZ[i]];
    const n=max(1,round((r-l)/1.62))*16;
    const u=x=>x===l?0:x===r?n:(x-l)*n/(r-l);
    let start=l;
    function band(end,tint){
      if(end>start)coatedStep(t,(s,i)=>point(s?end:start,i),tint,u(start),u(end));
      start=end;
    }
    // Split the actual surface under the strokes instead of projecting a
    // second layer that casts its own shadow or flickers across the fold.
    if(paint)for(const [x,width] of paint){
      band(x-width/2,c);
      band(x+width/2,'#fff9ec');
    }
    band(r,c);
    return point;
  }
  function relayPattern(cx,w,row,flip){
    const line=relay[row],dx=min(.29,w*.492/18),pieces=[];
    if(line)for(const s of [-1,1])for(const run of line.matchAll(/#+/g)){
      const k=run.index+(run[0].length-line.length)/2;
      pieces.push([cx+s*w*.237+flip*dx*k,run[0].length*dx]);
    }
    return pieces.sort((a,b)=>a[0]-b[0]);
  }
  // The sports centre's east-facing shot of the main rostrum shows
  // silver railings across the front, with gaps facing the aisles.
  function frontRail(g,x,z,w){
    const posts=ceil(w/1.89);
    g.box(x,.08,z,w,.148,.211,'#d1cdbd');
    for(let j=0;j<=posts;j++){
      const u=x+(j/posts-.5)*w;
      metal(g,u,.554,z,.058,.858,.061,steel);
      metal(g,u,.181,z,.115,.056,.12,'#828e8f');
    }
    for(const h of [.37,.677])metal(g,x,h,z,w,.042,.047,snow);
    g.rod([x-w/2-.031,.992,z],[x+w/2+.031,.992,z],.039,snow,9);
    g.block(x,z,w,.159);
  }

  // The blue landing bed in the north semicircle is visible past the
  // goal when taking graduation photos from the red outer apron. The
  // sloping vinyl cover has a separate sill, with wheels underneath.
  function jumpBed(b){
    const bed=sub(b,10.8,-57.3);
    const w=2.87,d=1.765;
    metal(bed,0,.141,0,2*w-.13,.073,2*d-.123,'#454d55');
    bed.box(0,.478,0,2*w,.633,2*d,'#176bb6',0,'flat');
    bed.block(0,0,2*w,2*d);
    for(const s of [-1,1]){
      for(const t of [-1,1]){
        for(const [x,z] of [[s*(w-.14),t*(d-.157)],[s*.918,t*(d-.16)]]){
          metal(bed,x,.114,z,.072,.097,.068,steel);
          bed.rod([x,.066,z-.043],[x,.066,z+.043],.061,'#292f35',7);
        }
      }
      // A shallow centre ridge sheds water. Keep the two long flaps
      // flush to the closed end panels, including at the folded corners.
      const skin=s>0?'#267ec3':'#3289c9',z=s*(d+.013);
      bed.face([[-w-.013,.808,z],[w+.013,.808,z],[w+.013,.884,0],[-w-.013,.884,0]],skin,'flat');
      metal(bed,0,.793,z,2*w+.027,.046,.021,'#1b5d9f');
      bed.face([[s*(w+.013),.783,-d],[s*(w+.013),.807,-d-.014],[s*(w+.013),.885,0],
        [s*(w+.013),.807,d+.014],[s*(w+.013),.783,d]],'#2169b3','flat');
      for(const j of [-1,1]){
        const x=j*(w-.057);
        metal(bed,x,.487,z,.071,.603,.021,'#256daf');
        metal(bed,x,.679,z+s*.021,.036,.052,.013,'#ced6d9');
        bed.beam([j*.955,.818,z],[j*.955,.892,0],.024,.017,'#4994c7');
      }
      // The small lettering is indistinct in the photo. Use the school name.
      bed.sign(s*(w+.015),.479,0,2.748,.308,'大连理工大学',white,null,s*half,'kai');
      // Give both telescoping uprights solid footplates.
      const upright=bed.frame(s*2.16,1.907);
      metal(upright,0,.077,-.025,.225,.084,.25,shadow);
      metal(upright,0,.42,0,.09,.757,.084,steel);
      metal(upright,0,1.464,0,.062,1.55,.059,snow);
      metal(upright,0,1.324,.034,.088,.047,.125,'#af6742');
      upright.block(0,-.036,.213,.278);
    }
    bed.continuous(()=>bed.rod([-2.26,1.36,1.963],[2.26,1.36,1.963],.021,white,6));
    // Under the bar the player can approach either side, but not walk
    // through at head height. The grass and all eight lanes remain clear.
    bed.block(0,1.963,4.52,.058);
  }

  // 《大工拾光》, December 2026. From the north D the two blue groups
  // share one dark plinth. Each larger 爱 reaches down past the English
  // strip. Draw the strokes in relief so the far side has a real outline.
  function sportsSign(g){
    const ink='#173580',rim='#f7f8ef',side='#b6c1ca';
    const letters={
      爱:[[[14,14],[49,11],[84,5]],[[22,22],[28,30]],[[46,20],[51,30]],[[79,17],[69,32]],
        [[9,48],[9,35],[91,35],[91,48]],[[18,51],[83,51]],[[43,43],[36,61],[24,78],[7,90]],
        [[35,64],[77,64],[63,77],[46,86],[27,93]],[[43,69],[60,82],[91,93]]],
      运:[[[39,13],[89,13]],[[33,36],[95,36]],[[58,37],[38,73],[86,68]],[[74,52],[91,76]],
        [[11,10],[25,24]],[[6,43],[22,43],[22,77],[8,92]],[[22,77],[42,89],[93,89]]],
      动:[[[10,13],[44,13]],[[5,36],[48,36]],[[27,36],[10,77],[43,70]],[[36,53],[47,76]],
        [[50,27],[91,27],[87,83],[81,91],[68,90]],[[69,6],[66,43],[60,68],[45,93]]],
      大:[[[9,35],[92,35]],[[51,6],[49,38],[42,58],[28,75],[8,91]],[[53,36],[64,60],[75,77],[93,90]]],
      工:[[[12,15],[88,15]],[[50,15],[50,88]],[[7,88],[93,88]]]
    };
    function stroke(path,x,y,size,width){
      const p=path.map(([u,v])=>[x+(u-50+.08*(50-v))*size,y+(100-v)*size]);
      const axes=p.slice(1).map(([u,v],i)=>{
        const dx=u-p[i][0],dy=v-p[i][1],l=hypot(dx,dy);
        return [dx/l,dy/l];
      });
      // Shared mitres at each change in direction. Extend the white
      // ends by the same amount as the exposed border along the sides.
      function edge(i,sign,depth,trim=0){
        const [a,b]=axes[max(i-1,0)],[c,d]=axes[min(i,axes.length-1)];
        const r=sign*(width+trim)/max(.36,1+a*c+b*d);
        const tip=i===0?-trim:i===axes.length?trim:0;
        return [p[i][0]+tip*a-r*(b+d),p[i][1]+tip*b+r*(a+c),depth];
      }
      const profile=p.map((_,i)=>[edge(i,1,-.084,.017),edge(i,1,.084,.017),
        edge(i,1,.092),edge(i,-1,.092),edge(i,-1,.084,.017),edge(i,-1,-.084,.017)]);
      // The bevel closes on the blue face without a second coplanar mask.
      const finish=[rim,rim,ink,rim,side,side];
      for(let i=1;i<profile.length;i++){
        const a=profile[i-1],b=profile[i];
        for(let j=0;j<6;j++){
          const k=(j+1)%6;
          g.face([a[j],a[k],b[k],b[j]],finish[j],j>=1&&j<=3?'flat':'metal');
        }
      }
      for(const [i,a] of [[0,profile[0]],[1,profile.at(-1)]]){
        const end=(q,c)=>g.face(i?q:q.reverse(),c,'metal');
        end([a[0],a[1],a[4],a[5]],side);
        end([a[1],a[2],a[3],a[4]],rim);
      }
    }
    // The low relief at the foot reads as a pale building silhouette.
    // A shallow, projecting shoe keeps a runner's swinging hands away
    // from the lettering. Its north edge stays behind the runway line.
    metal(g,0,.016,0,5.98,.058,.884,'#313a43');
    metal(g,0,.131,0,5.96,.31,.496,'#262d39');
    metal(g,0,.284,0,5.98,.027,.507,'#424954');
    const relief=(x,w,y,h,z,c)=>g.face([[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z]],c,'flat');
    relief(-2.81,5.62,.031,.218,.25,'#506181');
    for(let i=0;i<26;i++){
      const x=-2.81+i*.216,h=[.134,.084,.159,.137,.172,.114,.101][i%7];
      relief(x,.216,.034,h,.255,'#bec9d2');
      for(const s of [0,1])relief(x+.024+.09*s,.063,.045,.54*h,.258,'#7e8da4');
    }
    for(const [cx,label,caption] of [[-1.225,'爱运动','I ♥ SPORTS'],[1.225,'爱大工','I ♥ DUT']]){
      const foot=cx+.432;
      metal(g,foot,.378,0,1.552,.181,.196,rim);
      g.box(foot,.378,.099,1.523,.15,.012,ink,0,'flat');
      g.sign(foot,.378,.112,caption.length*.115,.165,caption,rim,null,0,'serif');
      // Narrow rear straps pick up the detached dot and top bars.
      if(label==='爱运动')for(const [x,y] of [[-.15,.915],[.166,.979],[.664,.979]])
        metal(g,cx+x,y,-.074,.032,.175,.037,side);
      for(let i=0;i<3;i++){
        const x=cx+[-.764,.048,.818][i];
        const char=label[i],width=char==='爱'?.041:char==='大'||char==='工'?.054:.043;
        for(const path of letters[char])stroke(path,x,i?.411:.246,i?.00754:.00917,width);
      }
    }
    g.block(0,0,5.98,.884);
  }

  function fieldEquipment(b) {
    sportsSign(sub(b,-11.05,-54.5,pi));

    // The gaps in the throwing cage are intentional. Each screen goes
    // through the existing wire batch and the opening faces the infield.
    const pole=i=>[21.1+3.01*cos(i*.79-.95),6.25,58.9+3.01*sin(i*.79-.95)];
    circle(markSurface(b.frame(0,0),.002),21.1,58.9,1.22,.11);
    for(let j=0;j<6;j++){
      const [x,h,z]=pole(j);
      b.rod([x,0,z],pole(j),.059,'#344a4d',6);
      b.cyl(x,.114,z,.179,.253,.207,shadow,7,'metal');
      if(j===0)continue;
      const [u,,v]=pole(j-1),a=-Math.atan2(v-z,u-x),d=hypot(v-z,u-x);
      const q=sub(b,(x+u)*.5,(z+v)*.5,a);
      b.rod(pole(j),pole(j-1),.026,'#344a4d',5);
      metal(q,0,.179,0,d,.043,.055,shadow);
      meshRuns.push({q,t:-d/2,end:d/2,h});
      q.block(0,0,d+.13,.193);
    }
    // Blue covers at the track side of the throwing area.
    for(let i=0;i<3;i++)b.box(26.24,.425,55.58+i*2.04,1.377,.832,2.01,'#8dbfca',0,'flat');
    b.block(26.24,57.62,1.377,6.06);
  }

  // A continuous retaining wall meets the floor all the way along an
  // exit. The coping rests on its sloping top. Each handrail ends over
  // the wall, clear of the crossing at the bottom.
  function parapet(t,x,z,run,H,w,c,cap,rail){
    const l=x-w/2,r=x+w/2,b=z-run;
    const p=(u,v)=>[u,cap+H*(z-v)/run,v];
    const bottom=(u,v)=>[u,-.024,v];
    for(const u of [l,r])t.face([p(u,z),p(u,b),bottom(u,b),bottom(u,z)],c);
    for(const v of [z,b])t.face([p(l,v),p(r,v),bottom(r,v),bottom(l,v)],c);
    t.face([p(l,b),p(r,b),p(r,z),p(l,z)],c);
    t.beam(p(x,z),p(x,b),w+.049,.083,'#e9e7db','stone');
    const n=ceil(run/1.92);
    t.continuous(()=>{
      for(let i=0;i<=n;i++){
        const k=.16+(run-.32)*i/n;
        metal(t,x,H*k/run+(cap+rail)/2,z-k,.057,rail-cap,.062,steel);
      }
      t.rod([x,rail,z-.027],[x,H+rail,b+.027],.047,steel);
    });
    t.block(x,z-run/2,w,run);
  }

  function stand(b,x,z,len,n,style,a=half) {
    const t=sub(b,x,z,a),judge=style==='judge';
    const dy=.221,dz=judge?11.25/n:.625,H=n*dy,D=n*dz,L=len*.5;
    const gallery=style==='teal',sections=judge?1:gallery?8:Math.max(2,round(len/11)),section=len/sections;
    const palette=judge?['#f09d9e']:style==='gold'?['#e6b974','#ecc788','#e9be81']:
      ['#b1dfc4','#b3e0cc','#9acce8','#95c9e7','#9bceeb','#94cde9','#b1dfc4','#b3e0cc'];
    t.clear(0,0,len+1,D+.73);
    const entrance=s=>style==='gold'&&z<0&&s===(z< -30?-1:1);
    // Opaque spines support the high rows and still occlude distant
    // scenery through the grandstand, even from the infield.
    for(let j=12;j<n;j++){
      const h=(j+1)*dy;
      t.box(0,h/2,D*.5-(j+.5)*dz,len-.006,h,dz-.032,'#d6d1c4');
    }
    for(let j=0;j<n;j++){
      const y=(j+1)*dy,k=D*.5-(.5+j)*dz;
      const concrete=j%2?'#e0dccd':'#edebdf',front=k+dz/2,top=y+.022;
      t.step(0,k,len,dz+.006,y);
      let end=-L;
      // The sloping walls close the sides except at the two entrance
      // booths. Only the exposed end there needs a return on each step.
      for(const sign of [-1,1])if(entrance(sign)){
        const side=sign*L;
        t.face([[side,0,front],[side,top-.014,front],[side,top,front-.014],
          [side,top,front-dz],[side,0,front-dz]],concrete);
      }
      for(let q=0;q<sections;q++){
        const cx=-L+(.5+q)*section;
        const relayBay=style==='gold'&&abs(z)<40&&(z<0||q===sections-1);
        const tint=relayBay?'#db392e':palette[q%palette.length];
        const w=section-(judge?5.3:1.72);
        const l=cx-w/2,r=cx+w/2,rise=j?dy:top;
        straightTread(t,end,l,top,front,rise,dz,concrete);
        end=r;
        if(q===sections-1)straightTread(t,r,L,top,front,rise,dz,concrete);
        if(!gallery||j>=5){
          const paint=relayBay?relayPattern(cx,w,13-j,z>0?1:-1):null;
          const h=gallery&&j===5?top-5*dy-.061:rise;
          straightTread(t,l,r,top,front,h,dz,tint,paint);
        }
        // A double-height top riser gives the spectator a seat and the
        // next lower row a footrest. Leave both adjoining aisles open.
        if(gallery&&j===n-1){
          const lip=k+.025,top=y+.241;
          const edge=lip+.258;
          const point=straightTread(t,l,r,top,edge,.219,.516,tint);
          for(const x of [l,r])t.face([point(x,0),point(x,1),point(x,2),point(x,3),[x,top-.219,edge-.516]],tint,'flat');
          t.step(cx,lip,w,.516,top);
          for(const s of [-1,1]){
            const [x,z]=t.pt(cx+s*w*.318,lip);
            benchSpots.push({x,z,y:t.y+y-dy+.022,a:t.a});
          }
        }
        if(judge&&j%2===1)t.box(cx,y-.035,k+dz/2+.012,w,.065,.027,'#cf777e',0,'flat');
        if(!gallery&&j===0)frontRail(t,cx,D*.5+.298,w-.08);
        if(gallery&&j===0){
          // Recessed openings on the front side of the running gallery.
          // The white aisles at the ends of each bay remain climbable.
          const h=5*dy,front=D*.5+.12;
          t.box(cx,h*.5,front-1.78,w,h,2.923,'#d9d8ce');
          t.block(cx,front-.02,w,.18);
          for(let side of [-1,1]){
            const origin=cx+side*w*.25,span=w*.5-.37;
            glass(t,origin,.506,front-.258,span,.573,.053,'#2b4042');
            for(let u=-6;u<=6;u++)metal(t,origin+u*span/14,.506,front-.207,.033,.581,.039,'#a5aea3');
            t.box(origin,.145,front-.125,span,.252,.395,'#ebe3d8');
            t.box(origin,.909,front-.102,span,.236,.435,'#cbc5bb');
          }
          for(const u of [-1,0,1]){
            const x=cx+u*(w*.5-.096);
            t.box(x,.546,front-.098,u?.194:.372,1.093,.49,'#e8e4db');
            t.box(x,.991,front+.089,u?.235:.421,.153,.235,'#eeece2');
          }
          t.box(cx,h+.02,front-1.51,w+.11,.082,3.47,snow);
          // Cover the lower five treads. Walking from the side aisle
          // onto this terrace should put both feet on the concrete cap.
          t.step(cx,front-1.51,w+.11,3.47,h+.061);
          for(let u=0;u<=5;u++)metal(t,cx+w*(u/5-.5),h+.506,front,.059,.979,.059,steel);
          for(const height of [.393,.698,.969])metal(t,cx,h+height,front,w,height>.9?.065:.035,.052,snow);
        }
      }
    }
    t.box(0,H*.5+.53,-D*.5-.043,len,H+1.06,.26,'#d8d8cd');
    t.block(0,-D*.5-.043,len,.26);
    metal(t,0,H+1.09,-D*.5-.043,len,.089,.32,'#eeeee6');
    // The eight stair bays share three zones on the back wall. C2
    // sits at midfield and C3 on the southern mint section.
    if(gallery)for(const [i,x] of [-section*3,0,section*3].entries()){
      t.sign(x,H+.537,-D*.5+.108,1.546,.795,'C'+(i+1),'#477590');
      for(let s of [-1,1]){
        const q=t.frame(x+s*section*.5,-D*.5+.159);
        q.beam([0,H+.23,0],[0,H+.98,0],.089,.147,'#cdcec4','stone');
      }
    }
    if(style==='gold'&&z>0)t.sign(L-section-.57,H+.561,-D*.5+.117,1.37,.798,'A2','#bd8339');
    // The outside of the long stand doubles as the sports gallery. Glazing,
    // return piers and recessed bays also give the west approach a human scale.
    if(!judge){
      const count=round(len/5.8),w=len/count;
      const wall=t.frame(0,-D*.5-.21,pi);
      for(let i=0;i<count;i++){
        const u=(i+.5)*w-L;
        wall.box(u-w*.5,H*.5+.37,.063,.28,H+.83,.29,'#b7b5ab');
        if(i%5===1&&!(style==='gold'&&z< -40&&i===count-1)){
          glass(wall,u,1.33,.062,2.44,2.66,.18,'#455e69');
          for(const k of [-1,0,1])metal(wall,u+k*1.18,1.35,.17,.089,2.7,.082,steel);
          metal(wall,u,2.78,.39,3.46,.15,.95,'#c9cfcd');
        } else {
          glass(wall,u,1.98,.072,w-.84,1.21,.126,'#546f79');
          for(let j=-1;j<=1;j++)metal(wall,u+j*(w-.84)/4,1.98,.17,.081,1.22,.068,snow);
          wall.box(u,1.34,.12,w-.66,.119,.31,'#dedaca');
        }
        wall.box(u,H+.27,.077,1.17,.11,.13,'#f3e5cc',0,'lit');
      }
      metal(wall,0,H+.02,.14,len,.15,.56,snow);
      if(style==='teal'){
        metal(wall,0,H+.53,.098,8.48,.812,.286,steel);
        wall.sign(0,H+.53,.25,8.4,.74,'中心体育场跑廊',white,'#2c526b');
      }
    }
    for(const s of [-1,1]){
      // The sloping wall of the actual west entrance replaces these two
      // end rails. A second set used to project through the yellow booths.
      if(!entrance(s))parapet(t,s*L,D/2,D,H,.31,stone,1.146,1.48);
    }
    if(!judge)return;
    // Press box behind the central pink steps. Inverted lattice and sky-blue fascia.
    t.box(0,(H+5.56)*.5,-D/2-1.52,len,H+5.56,2.78,'#e1dcd2',0,'flat');
    t.block(0,-D*.5-1.52,len,2.78);
    const facade=t.frame(0,-D/2-2.95,pi);
    for(let i=-2;i<=2;i++){
      const tx=i*4.6;
      glass(facade,tx,H+3.663,.047,3.63,1.58,.17,'#415e69');
      glass(facade,tx,i?1.92:1.51,.051,3.61,i?1.89:3.03,.18,'#48616a');
      for(const k of [-1,0,1]){
        metal(facade,tx+k*.97,H+3.643,.168,.074,1.61,.066,steel);
        metal(facade,tx+k*.97,i?1.92:1.51,.174,.077,i?1.92:3.05,.06,steel);
      }
    }
    metal(facade,0,3.19,.49,len,.24,1.21,snow);
    facade.sign(0,4.87,-.015,13.62,1.21,'大连理工大学中心体育场','#344f66',null,0,'kai');
    const press=t.frame(0,-D*.5,0,H);
    for(const c of [0,1]){
      const z=.256+.096*c,h=3.402-.173*c;
      metal(press,0,h,z,len*.741,.046,.067,'#a2937f');
      for(const s of [-1,1])metal(press,s*len*.371,h-1.13,z,.047,2.26,.072,'#aa9f8d');
    }
    for(let j=-2;j<=2;j++)metal(press,j*4.027,3.289,.33,.051,.419,.28,'#aaa18f');
    for(const s of [-1,1]){
      const x=s*(L-2.605);
      press.beam([x,.964,dz/2],[x,.964-(n-1)*dy,D-dz/2],.054,.056,'#e2e1d9');
      press.block(x,D*.5,.082,D-dz);
      for(let j=0;j<n;j+=3){
        const depth=dz*(j+.5);
        metal(press,x,.49-j*dy,depth,.054,.979,.054,steel);
      }
    }
    for(let j=0;j<2;j++)for(let q=0;q<6;q++){
      const tx=(q-2.5)*len/6,h=H+1.73+j*2.8;
      if(!j&&(q===0||q===5)) {
        metal(press,tx,1.18,.208,1.278,2.351,.176,q?'#7d9293':'#acaea8');
        metal(press,tx,2.185,.321,.963,.227,.054,'#2a506c');
        metal(press,tx+(q?-.472:.472),1.018,.339,.038,.197,.086,steel);
        press.sign(tx,2.179,.361,.832,.165,q?'计时室':'裁判室','#ededdf');
        continue;
      }
      glass(t,tx,h,-D*.5+.183,len/6-(j?.216:.59),1.35,.15,'#48616d');
      for(let i=-1;i<=1;i++)metal(t,tx+i*.87,h,-D*.5+.29,.073,1.41,.078,snow);
      for(let i=-7;i<=7;i++)if(i%4)metal(t,tx+i*.211,h-.174,-D*.5+.294,.024,.939,.048,steel);
      t.box(tx,h-.739,-D*.5+.228,len/6-.481,.09,.312,'#d9d5ce');
      metal(t,tx,h+.37,-D*.5+.28,len/6-.56,.072,.076,snow);
    }
    // Five courses of inverted pyramids share their nodes below the
    // projecting roof (venue centre, 4114, third field photograph).
    const front=D/2+1.56,back=-D/2-3.33,span=len+2.22,bays=11,rows=5;
    cover(t,0,(front+back)/2,span+.29,front-back+.29,H+7.84);
    const roof=(i,k,h=0)=>[span*(i/bays-.5),H+6.568+1.001*k/rows-h,mix(back,front,k/rows)];
    const upper=(i,k)=>roof(i,k,.219),lower=(i,k)=>roof(i+.5,k+.5,1.327);
    t.face([roof(0,0),roof(0,rows),roof(bays,rows),roof(bays,0)],'#8fc2de','metal');
    t.face([upper(0,0),upper(bays,0),upper(bays,rows),upper(0,rows)],'#a06f58','wood');
    for(const i of [0,bays])t.beam(roof(i,0),roof(i,rows),.23,.434,'#77acd4');
    for(const j of [0,rows])t.beam(roof(0,j),roof(bays,j),.234,.45,'#92c9e6');
    for(let j=0;j<=rows;j++)t.beam(upper(0,j),upper(bays,j),.102,.104,'#705f54');
    for(let i=0;i<=bays;i++){
      t.beam(upper(i,0),upper(i,rows),.102,.104,'#6d564f');
      if(i===bays)break;
      for(let j=0;j<rows;j++){
        const p=lower(i,j);
        for(let a=0;a<2;a++)for(let c=0;c<2;c++)
          t.beam(p,upper(i+a,j+c),.059,.063,'#bba799');
        if(i)t.beam(lower(i-1,j),p,.083,.078,'#87746b');
        if(j)t.beam(lower(i,j-1),p,.082,.082,'#8f776b');
        if(j!==rows-1)continue;
        const f=t.frame(p[0],p[2]+.211,0,p[1]);
        metal(f,0,.479,0,.084,1.026,.095,'#605c54');
        metal(f,0,.375,.051,i%3?.59:.757,.439,.338,'#35414a');
        f.box(0,.364,.237,i%3?.487:.672,.318,.051,i%3?'#bcbeb1':'#d2d3bd',0,'lit');
        for(const y of [.305,.419])metal(f,0,y,.277,i%3?.486:.672,.017,.023,'#727976');
        if(i%3===0)f.light(0,.324,.357,1.69,'#f5eacc');
      }
    }
    // The flag cluster stands in front of the red seats on the south side.
    for(const [i,h] of [[0,12.1],[1,13.6],[2,12.1]]){
      const u=-19.62+(i-1)*2.07;
      t.cyl(u,h/2,D/2+1.94,.045,.094,h,'#bbc6c8',9,'metal');
      t.oval(u,h+.052,D/2+1.94,.093,.085,.093,'#c5b393','metal');
      t.cyl(u,.137,D/2+1.94,.158,.217,.274,stone,8);
      t.block(u,D/2+1.94,.2,.2);
    }
  }

  // Models the curved end terraces with a clear centre gate on each bend. Every
  // sector has collision steps. No part of the inner running loop is obstructed.
  function bendStands(b,L,side) {
    const r0=50.3,dr=.647,n=12,dy=.222;
    const colors=['#91bee0','#95c7e3','#a5d4bc','#9ac7e3'];
    const start=i=>.235+i*.147+(i>=3?.061:0);
    for(const flank of [-1,1]){
      for(let section=0;section<8;section++){
        // Adjacent bays share their full radial edge. Preserve the
        // actual breaks at the two side exits and the centre gate.
        const lo=start(section),hi=section===2||section===7?lo+.145:start(section+1);
        const a=(lo+hi)/2;
        const p=(r,y,ang)=>[flank*r*cos(ang),y,side*(L+r*sin(ang))];
        const yaw=Math.atan2(-flank*cos(a),-side*sin(a));
        const point=p(r0,0,a),t=sub(b,point[0],point[2],yaw);
        // The December view from the sprint lanes shows mint B2 to
        // the left of pale-blue B3 and a clear exit towards the gym.
        const c=side<0&&flank>0?(section>=3&&section<6?'#aed2e7':'#badabf'):colors[Math.floor(section/2)];
        const split=section%2?hi-.013:lo+.013;
        const panels=section%2?[[lo,split,c],[split,hi,white]]:[[lo,split,white],[split,hi,c]];
        for(let j=0;j<n;j++){
          const y=dy*(j+1),r=r0+j*dr,R=r+dr;
          // The pale aisle continues down the riser. Its top and the
          // neighbouring seat are cut from the very same tread.
          const top=(rad,u)=>p(rad,y,u);
          const stepR=[r,r,r+.014,R],stepY=[y-dy,y-.014,y,y];
          for(const [u,v,tint] of panels){
            const profile=(s,i)=>p(stepR[i],stepY[i],s?v:u);
            coatedStep(b,profile,tint,0,tint===white?16:64);
          }
          const tread=[top(r,lo),top(r,split),top(r,hi),top(R,hi),top(R,split),top(R,lo)];
          markPoly(walkable,b.coords(tread.map(([x,,z])=>[x,z])),b.y+y);
        }
        const r=r0+dr*n,h=n*dy;
        b.face([p(r,0,lo),p(r,0,hi),p(r,h+1.11,hi),p(r,h+1.11,lo)],'#d8d8d0','stone');
        b.face([p(r-.12,h,lo),p(r-.12,h,hi),p(r-.12,h+1.1,hi),p(r-.12,h+1.1,lo)],snow,'stone');
        t.block(0,-dr*n+.03,r*.154,.21);
        b.beam(p(r,h+1.15,lo),p(r,h+1.15,hi),.19,.13,'#dedccd');
        // Read from the north-west straight, the south bend carries
        // D1–D3 in blue on the white rear wall.
        // Keep the north-west bay open for the ninth sprint lane.
        if(side>0||flank>0||section!==0)frontRail(t,0,.263,5.587);
        if(side<0&&flank>0&&(section===4||section===7)){
          t.sign(0,h+.557,.303-n*dr,1.645,.944,section===4?'B3':'B2','#28668f');
        }
        if(side>0){
          const id=flank>0?(section===3?1:0):section===7?2:section===2?3:0;
          if(id)t.sign(0,h+.58,.371-n*dr,1.83,.955,'D '+id,'#447392');
          if(id===3){
            const board=t.frame(0,.55);
            for(let s of [-1,1])metal(board,s*.64,.84,0,.085,1.64,.103,shadow);
            metal(board,0,1.902,0,2.117,1.501,.174,'#2e3a53');
            metal(board,0,1.902,.106,1.921,1.311,.061,'#202d45');
            board.sign(0,1.91,.175,1.705,.699,'--:--','#96666d');
          }
        }
        const edge=section===0||section===3?lo:section===2||section===7?hi:0;
        if(edge){
          const [x,,z]=p(r0,0,edge);
          const rail=b.frame(x,z,Math.atan2(-flank*cos(edge),-side*sin(edge)));
          parapet(rail,0,0,r-r0,h,.27,snow,1.037,1.236);
        }
      }
    }
    // The main opening remains passable between retracted parts of the rolling gate.
    const gate=sub(b,0,side*(L+55.2),side>0?0:pi);
    for(const k of [-1,1]){
      gate.box(k*4.22,1.72,0,1.38,3.45,2.32,'#dfdacc');
      gate.block(k*4.22,0,1.38,2.32);
      gate.box(k*4.22,3.47,0,1.58,.17,2.52,snow);
      gate.sign(k*4.22,2.86,1.21,1.19,.38,'中心体育场',white,'#325881');
      gate.block(k*2.96,0,1.15,.24);
      for(let j=0;j<5;j++){
        gate.beam([k*(3.54-j*.22),.06,.14],[k*(3.34-j*.22),1.11,.14],.042,.04,shadow);
        gate.beam([k*(3.54-j*.22),1.11,.14],[k*(3.34-j*.22),.06,.14],.042,.04,shadow);
      }
    }
  }

  // Rounded strokes follow the concrete and face the runner on each straight.
  const numerals=[[],
    [[-3,-5],[.5,-8],[.5,8]],
    [[-4,-5],[-3,-7],[-1,-8],[2,-8],[4,-6],[4,-4],[3,-2],[-4,8],[4,8]],
    [[-4,-6],[-2,-8],[2,-8],[4,-6],[4,-3],[2,-1],[-1,0],[2,0],[4,2],[4,6],[2,8],[-2,8],[-4,6]],
    [[2,8],[2,-8],[-4,3],[4,3]],
    [[4,-8],[-3,-8],[-4,0],[-2,-2],[1,-2],[4,0],[4,6],[2,8],[-2,8],[-4,6]],
    [[3,-7],[1,-8],[-2,-8],[-4,-5],[-4,5],[-2,8],[2,8],[4,6],[4,1],[2,-1],[-2,-1],[-4,1]],
    [[-4,-8],[4,-8],[-2,8]],
    [[-2,-.5],[-4,-3],[-4,-6],[-2,-8],[2,-8],[4,-6],[4,-3],[2,-.5],[-2,-.5],[-4,2],[-4,6],[-2,8],[2,8],[4,6],[4,2],[2,-.5]]
  ];
  function digits(b,x,z,num,scale=.10){
    const path=numerals[num===9?6:num],s=num===9?-.5*scale:.5*scale;
    for(let i=1;i<path.length;i++){
      const [a,d]=path[i-1],[u,v]=path[i],m=.434/hypot(u-a,v-d);
      stripe(b,x-s*(a-m*(u-a)),z-s*(d-m*(v-d)),x-s*(u+m*(u-a)),z-s*(v+m*(v-d)),scale*.861,white);
    }
    if(num===1)stripe(b,x-4*s,z-8*s,x+3*s,z-8*s,.855*scale,white);
  }

  // World Athletics TR22.1 and the 400 m standard track marking plan.
  // Both sprint approaches are in the same runner-local coordinate system.
  function hurdleMarks(b,R,L,lane,east){
    const t=markSurface(b.frame(0,0,east?0:pi),.023);
    for(const [length,first,gap,tint] of [[100,13,8.5,'#f4cc58'],[110,13.72,9.14,'#3e95c4']]){
      if(east&&length===110)continue;
      for(let j=0;j<10;j++){
        const z=L-length+first+j*gap;
        for(let i=0;i<(east?9:8);i++)for(const s of [-1,1]){
          panel(t,-R-(i+.5)*lane+s*(lane/2-.094),z,.11,.058,tint,'overprint');
        }
      }
    }
  }

  // Low spreading junipers behind the east stand and at the north-west gate.
  // A continuous folded ribbon is cheaper here than dozens of individual crowns.
  function juniper(b,x,z,u,v,h){
    const len=hypot(u-x,v-z),n=ceil(len/1.25);
    const g=sub(b,(x+u)/2,(z+v)/2,-Math.atan2(v-z,u-x));
    const colors=['#2d5438','#406a46','#517644','#41683f','#304c36'];
    let prev;
    for(let i=0;i<=n;i++){
      const a=(i/n-.5)*len,r=i===0||i===n?.73:1;
      const y=g.g(a,0),top=h*(.93+.063*sin(i*5.1))*r;
      const row=[[a,y-.03,-.53*r],[a,y+.69*top,-.73*r],[a,y+top,-.31*r],
        [a,y+.944*top,.392*r],[a,y+.592*top,.751*r],[a,y-.03,.59*r]];
      if(prev)for(let j=0;j<5;j++)g.face([prev[j],prev[j+1],row[j+1],row[j]],colors[j],'leaf');
      if(!i||i===n)g.face(i?row:[...row].reverse(),colors[1],'leaf');
      prev=row;
    }
  }

  // The 2025 completion photographs show a short arc of cyan steps
  // immediately inside the triangular planting bed at the north-west gate.
  // Follow the rise to the roadside and keep the existing service gap.
  function westCorner(b,L,perimeter){
    const lo=.487,hi=.955,r=50.33,dr=.637,n=14;
    const p=(radius,a)=>[-radius*cos(a),-L-radius*sin(a)];
    const at=(radius,a,y)=>{
      const [x,z]=p(radius,a);
      return [x,b.g(x,z)+y,z];
    };
    const R=r+dr*3,[x,z]=p(R,lo),[u,v]=p(R,hi);
    const bed=[[-50.78,-89.73],[-50.78,z]];
    for(let i=0;i<n;i++){
      const a=lo+(hi-lo)*i/n,e=lo+(hi-lo)*(i+1)/n,m=(a+e)/2;
      const axis=half-m;
      bed.push(p(R,a));
      for(let j=0;j<3;j++){
        const inside=r+j*dr,outside=inside+dr,y=(j+1)*.178;
        const c=j===1?'#36adbd':'#2eb5ce';
        b.face([at(inside,a,y),at(outside,a,y),at(outside,e,y),at(inside,e,y)],c,'flat');
        b.face([at(inside,a,y-.182),at(inside,a,y),at(inside,e,y),at(inside,e,y-.182)],c,'flat');
        const [cx,cz]=p((inside+outside)/2,m);
        b.step(cx,cz,outside*(e-a)+.027,dr+.047,b.g(cx,cz)+y,axis);
      }
      b.face([at(R,a,-.071),at(R,e,-.071),at(R,e,.537),at(R,a,.537)],stone);
      const [cx,cz]=p(R,m);
      b.block(cx,cz,R*(e-a)+.027,.134,axis);
    }
    bed.push([u,v],[u,-89.73]);
    b.ground(bed,'lawn');
    juniper(b,-49.21,z-.58,-48.56,-76.28,.617);
    juniper(b,-48.56,-76.28,-42.97,-83.34,.757);
    juniper(b,-42.97,-83.34,u-.695,-87.38,.619);
    for(const a of [lo,hi]){
      b.beam(at(r-.11,a,.328),at(R,a,.737),.232,.478,snow,'stone');
      const [cx,cz]=p((R+r)/2,a);
      b.block(cx,cz,.235,R-r+.18,half-a);
    }
    for(const [[ax,az],[bx,bz]] of [[[-50.42,z],[x,z]],[[u,v],[u,-88.81]]]){
      b.beam([ax,b.g(ax,az)+.306,az],[bx,b.g(bx,bz)+.306,bz],.214,.653,snow,'stone');
      b.block((ax+bx)/2,(az+bz)/2,hypot(bx-ax,bz-az),.224,-Math.atan2(bz-az,bx-ax));
    }
    // End the apron on the pavement before the carriageway on 博文路.
    ground(b,-26.91,-87.23,6.174,6.08);
    perimeter(-50.42,z,-50.42,-6);
    perimeter(-22.65,-88.81,-11,-88.81);
    for(let t of [u,-22.65])perimeter(t,-88.81,t,-86.85);
  }

  // The 2025 overhead view shows nine white edges on each bend. The
  // sprint run-up continues under the south arc. The seats change
  // from turquoise (north) to orange after the second white aisle.
  function westStraight(b,R,L,lane,outer) {
    const finish=-L,start=100-L,hurdles=110-L,xmax=outer;
    const lo=finish-17.15,hi=hurdles+3.07,t=markSurface(b.frame(0,0,pi),.023);
    b=markSurface(b.frame(0,0),.023);
    ground(b,(R+outer)/2,(L+hi)/2,outer-R,hi-L,'track');
    for(let i=0;i<8;i++){
      const x=R+i*lane;
      panel(b,x+lane*.5,(L+hi)/2,lane,hi-L,'#d35b43','track',.014);
      digits(t,-x-lane*.5,-finish-.7,i+1,.104);
      digits(t,-x-lane*.5,-hurdles-.76,i+1,.111);
    }
    for(let i=0;i<=8;i++){
      const x=R+i*lane;
      if(i===8){
        stripe(b,x,lo,x,-L,.108);
        stripe(b,x,L,x,hi,.108);
      }
      else{
        for(let z=L;z<start;z+=1.59)stripe(b,x,z,x,z+.912,.073);
        stripe(b,x,start,x,hi,.078);
      }
    }
    for(const z of [finish,start,hurdles,hi])stripe(b,R,z,xmax,z,.123);
    // Clip the northern triangular runoff panel to the outside of
    // the curve, so the blue apron is visible up to the white border.
    const x0=sqrt(outer*outer-(lo+L)**2);
    const quarter=[[outer,lo],[x0,lo]];
    for(let j=1;j<=8;j++){
      const z=(lo+L)*(1-j/8),x=sqrt(outer*outer-z*z);
      const p=[x,-L+z],q=quarter[quarter.length-1];
      patch(b,[q,p,[outer,q[1]]],'#d35b43','track',.014);
      if(j<8)patch(b,[p,[outer,p[1]],[outer,q[1]]],'#d35b43','track',.014);
      quarter.push(p);
    }
    b.ground(quarter,'track');
    stripe(b,x0,lo,xmax,lo,.107);

    const a=47.96,step=.596,back=a+4*step;
    // Keep open routes through the seating to the running surface. The
    // existing passages align with breaks in the fence and trees behind.
    for(const [u,v] of westBays){
      const g=sub(b,back,(u+v)/2,-half);
      const span=v-u;
      const cuts=[u,...[-44.32,-14.52,15.35,45.19].filter(z=>z>u&&z<v),v];
      for(let i=0;i<4;i++){
        const y=.217*(i+1),z=(3.5-i)*step;
        g.box(0,(y-.086)/2,z,span,y+.086,step-.001,'#e3e1d2');
        g.step(0,z,span,step+.009,y);
        for(let j=1;j<cuts.length;j++){
          const left=cuts[j-1]+(j>1?.53:.09),right=cuts[j]-(j<cuts.length-1?.53:.09);
          const aqua=right<-14,c=aqua?['#37b7c9','#35b2c7']:['#e27139','#df6631'];
          const mid=(left+right-u-v)/2;
          g.box(mid,y-.087,z+.013,right-left,.208,step+.01,c[i%2],0,'flat');
          g.box(mid,y-.036,z+.324,right-left,.112,.024,aqua?'#2e9eae':'#c4572b',0,'flat');
        }
      }
      // End caps guide walkers towards the lowest step rather than
      // letting them mount the top tread from a side passage.
      for(const s of [-1,1]){
        const x=s*span/2;
        g.beam([x,.986,0],[x,.148,2.394],.114,.143,snow,'stone');
        g.block(x,.883,.117,1.86);
      }
      if(u<0&&v>0){
        g.box(0,.543,-.068,span,1.12,.173,stone);
        g.block(0,-.068,span,.173);
      }
      // A clipped hedge between the white fence posts and the sidewalk.
      let start=u+.053;
      for(const lamp of [-69.88,1.73,69]){
        if(lamp<u||lamp>v)continue;
        if(lamp-start>1.37)juniper(b,51.63,start,51.63,lamp-.89,1.34);
        start=lamp+.89;
      }
      if(v-start>.61)juniper(b,51.63,start,51.63,v-.053,1.34);
    }
    for(const z of [-65.5,-39.5,39.5,73.5])ground(b,49.42,z,4.68,3.21);
  }

  function westEntrance(b){
    const westGate=sub(b,-59.49,-31.53,-half);
    ground(westGate,0,-1.56,10.2,22.42,'paving');
    ground(westGate,0,9.73,18.24,7.47,'pinkwalk');
    // At the west portal the side walls slope towards the running track.
    // Keep the sliding gate's clear opening across the original aisle.
    for(const v of [3.71,3.92])stripe(westGate,-3.92,v,3.92,v,.053,'#858783',.023);
    for(const k of [-1,1]){
      const wall='#ede7dc',u=k*3.935,v=k*5.045;
      // The lower run follows the stairs. Its solid shoulder carries
      // the shallower upper run and blocks views behind the gallery.
      const z=-1.35,h=2.92;
      const point=(x,i,lift=0)=>i<3
        ? [x,1.03+(h-1.03)*i/3+lift,-4.63+(z+4.63)*i/3]
        : [x,h+(3.783-h)*(i-3)/4+lift,z+(4.67-z)*(i-3)/4];
      westGate.box(k*4.49,(h-.062)/2,(6+z)/2,1.11,h+.062,6-z,wall,0,'flat');
      for(const x of [u,v]){
        westGate.face([[x,-.062,-4.63],[x,-.062,z],point(x,3),point(x,0)],wall,'flat');
        westGate.face([point(x,3),[x,h,4.67],point(x,7)],wall,'flat');
      }
      for(const [i,j] of [[0,3],[3,7]]){
        for(const x of [u,v])westGate.beam(point(x,i),point(x,j),.149,.157,snow,'stone');
        westGate.face([point(u,i),point(u,j),point(v,j),point(v,i)],wall);
        for(const d of [.385,.891])westGate.beam(point(u,i,d),point(u,j,d),.058,.064,'#929d9e');
      }
      westGate.face([[u,-.062,-4.63],[v,-.062,-4.63],point(v,0),point(u,0)],wall);
      westGate.box(k*4.49,(h+3.783)/2,5.335,1.11,3.783-h,1.33,wall,0,'flat');
      westGate.block(k*4.49,.685,1.11,10.63);
      westGate.box(k*4.49,3.812,5.343,1.21,.158,1.452,'#ebe9dc');
      westGate.box(u,.145,.682,.061,.345,10.633,'#bab5a7');
      westGate.box(k*4.49,.148,6.013,1.121,.351,.047,'#bcb7a9');
      for(let j=0;j<=7;j++)westGate.beam(point(u,j),point(u,j,.893),.054,.056,steel);
      westGate.sign(k*4.49,3.232,6.018,.868,.364,'西北门',white,'#215586');
      // The yellow booths sit proud of the gallery's return wall.
      westGate.box(k*6.47,1.788,5.792,4.914,3.592,.275,'#e4b44d',0,'flat');
      westGate.block(k*6.992,5.792,3.87,.275);
      westGate.box(k*6.992,3.635,6.148,4.12,.403,.926,snow);
      westGate.box(k*6.992,3.429,6.539,4.12,.123,.159,steel,0,'metal');
      westGate.box(k*6.992,.176,5.977,3.87,.411,.109,'#918c7f');
      const cabinet=westGate.frame(k*2.23,3.846);
      cabinet.box(0,.673,0,.338,1.173,.31,'#364046',0,'metal');
      cabinet.box(0,.54,.159,.264,.754,.026,'#c6cfcc',0,'metal');
      cabinet.box(0,1.068,.043,.273,.146,.283,'#d0b243',0,'lit');
      for(let i=0;i<4;i++)metal(cabinet,0,.47+.099*i,.179,.194,.027,.026,'#465c6b');
      for(let d of [-1,1])cabinet.cyl(d*.092,.084,.009,.062,.07,.142,shadow,8,'metal');
      if(k>0){
        for(const i of [0,1]){
          const panel=westGate.frame(3.911,.65+i*1.21,-half,1.622);
          panel.box(0,0,0,.842,.823,.042,i?'#247885':'#296790',0,'metal');
          for(let a=0;a<4;a++)panel.box(0,.259-a*.117,.026,.599-.087*(a%3),.051,.018,'#dee6d7',0,'flat');
        }
        const board=westGate.frame(k*5.987,6.078);
        board.box(0,1.436,0,1.267,1.681,.137,'#4a716c',0,'metal');
        board.box(0,1.423,.079,1.083,1.39,.037,'#f4f1e4');
        board.sign(0,1.95,.132,1.093,.176,'场地开放须知',white,'#235590');
        for(let i=0;i<8;i++)board.box(0,1.716-.097*i,.11,.94-i%3*.065,.034,.016,'#767b76');
        for(let s of [-1,1])metal(board,s*.567,.661,0,.08,1.48,.091,shadow);
        const pole=westGate.frame(k*5.46,6.231,0,3.818);
        metal(pole,0,.751,0,.086,1.59,.083,'#70766f');
        metal(pole,0,1.604,.083,.62,.27,.262,'#394344');
        pole.box(0,1.59,.233,.551,.218,.058,'#e8e9d0',0,'lit');
        for(const s of [-1,1])pole.rod([0,1.502,.082],[s*.434,1.772,.153],.038,'#737877');
      }else{
        const portal=westGate.frame(k*6.04,6.063);
        metal(portal,0,1.16,0,1.322,2.336,.091,'#6d8189');
        glass(portal,0,1.99,.059,1.132,.541,.052,'#44606f');
        metal(portal,.463,.94,.107,.054,.23,.048,steel);
        portal.box(0,.077,.224,1.577,.164,.698,'#88847e');
        portal.step(0,.224,1.577,.698,.159);
      }
      westGate.block(k*3.06,3.79,1.73,.23);
      for(let j=0;j<7;j++){
        const u=(3.89-j*.23)*k;
        const frame='#313a3e';
        metal(westGate,u,.65,3.884,.043,1.147,.061,frame);
        for(const y of [.116,.62]){
          westGate.beam([u,y,3.934],[u-.23*k,y+.503,3.934],.035,.046,frame);
          westGate.beam([u,y+.503,3.921],[u-.23*k,y,3.921],.035,.046,frame);
        }
        if(j%2===0)westGate.oval(u,.093,3.902,.081,.088,.054,frame,'flat');
      }
    }
  }

  // The small access routes also cut through the fence behind the seats.
  const westBays=[[-76.6,-67.1],[-63.9,-41.1],[-37.9,37.9],[41.1,71.9]];
  // Keep the green landing area and the two white take-off boards
  // at their original positions on the north apron of the western stadium.
  function westRunway(b){
    const t=b.frame(0,-62.4),h=.014,left=-24.65,join=-15.91,end=23.17;
    // Inlay the paint, including the four T joints at the boards.
    // The edges are shared so the white strips never fight the rubber.
    const cuts=[join,-14.785,-14.575,-2.825,-2.615,end];
    for(let i=1;i<cuts.length;i++){
      const l=cuts[i-1],r=cuts[i],board=i%2===0;
      function fill(a,z,c,m){
        t.face([[l,h,a],[l,h,z],[r,h,z],[r,h,a]],c,m);
      }
      fill(-.97,-.751,'#d65c42','track');
      fill(-.751,-.667,line,'flat');
      fill(-.667,.667,board?line:'#d65c42',board?'flat':'track');
      fill(.667,.751,line,'flat');
      fill(.751,.97,'#d65c42','track');
    }
    // A continuous lip returns to the apron. Omit the shared edge
    // between the approach and the wider cover.
    function edge(x,z,u,v,c){
      t.face([[x,h,z],[u,h,v],[u,-.004,v],[x,-.004,z]],c,'flat');
    }
    for(const s of [-1,1]){
      edge(join,.97*s,end,.97*s,'#984535');
      edge(join,.97*s,join,1.52*s,'#334b40');
      edge(left,1.52*s,join,1.52*s,'#334b40');
    }
    edge(end,-.97,end,.97,'#984535');
    edge(left,-1.52,left,1.52,'#334b40');
    t.step(3.63,0,39.08,1.94,h+.001);
    t.step(-20.28,0,8.74,3.04,h+.001);

    // Recessed binding around the green sheet, with narrow folded
    // seams and a few millimetres of relief between the tensioned edges.
    const q=t.frame(-20.28,0),w=4.25,d=1.4;
    const corners=(x,z,y)=>rect(0,0,2*x,2*z).map(([u,v])=>[u,y,v]);
    let border=corners(4.37,1.52,h);
    function binding(x,z,y,color){
      const inner=corners(x,z,y);
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        q.face([border[i],border[j],inner[j],inner[i]],color,'track');
      }
      border=inner;
    }
    binding(4.318,1.468,.017,'#718078');
    binding(4.291,1.441,.011,'#2b4938');
    binding(w,d,h,'#54794b');
    for(let k=0;k<3;k++){
      const l=w*(2*k/3-1),r=w*(2*(k+1)/3-1);
      const xs=[l,l+.029,l+.212,(l+r)/2,r-.353,r-.055,r];
      const zs=[-d,-d+.123,-.672,.421,d-.143,d];
      const at=(i,j)=>{
        const x=xs[i],z=zs[j],edge=!i||!j||i===xs.length-1||j===zs.length-1;
        const fold=i===1?.0026:.0016*sin(x*7.4+z*3.18)+.001*cos(z*5.36-x);
        return [x,h+(edge?0:fold),z];
      };
      for(let i=1;i<xs.length;i++)for(let j=1;j<zs.length;j++)
        q.facets([at(i-1,j-1),at(i-1,j),at(i,j),at(i,j-1)],
          i===1?'#315936':i===6?'#426e3d':'#396638','track');
    }
  }
  function stadium(b,east) {
    // Lane 1 measured on a radius of 36.80 m. Other lanes use 20 cm from the inner marking.
    const R=36.5,L=42.195,lane=1.22,N=8,outer=R+lane*N;
    const arcs=east?88:72;
    const oval=(r)=>{
      const pts=[];
      for (const s of [1,-1]) for(let i=0;i<=arcs;i++){
        const a=pi*i/arcs;
        pts.push([r*cos(a)*s,s*(L+r*sin(a))]);
      }
      return pts;
    };
    b.clear(0,0,east?129:102,east?201:182.5);
    b.ground(oval(outer+(east?6.1:2.28)),'paving');
    if(east)b.ground(oval(outer+3.26),'track');
    else{
      // The 2025 resurfacing combined a cerulean safety apron with a red oval.
      // xszx.dlut.edu.cn/info/1007/6971.htm
      // Paint the apron on the terrain only. A blue mesh across the entire
      // field used to obscure the red lanes when the camera rose above campus.
      ground(b,0,0,101.65,179.4,'blueApron');
    }
    // Underpaint the track in its own colour. At flight altitude the depth
    // buffer cannot always distinguish a lane from its 2 cm substrate.
    b.ground(oval(outer),east?'blueTrack':'track');
    b.ground(oval(R),east?'track':'blueApron');
    // The grass corners stop short of the white inner lane.
    const end=east?54.74:52,corner=east?33.86:34.68;
    b.ground([[-35.76,-48.06],[-corner,-end],[corner,-end],[35.76,-48.06],
      [35.76,48.06],[corner,end],[-corner,end],[-35.76,48.06]],'lawn');
    // On the flat centre pitch in this model, share the exact same edges
    // between rubber and line paint. The old elevated strips threw thin
    // shadows and shimmered along the inside of the bend at eye height.
    const width=k=>k===0||k===N?(east?.083:.108):(east?.061:.069);
    const printing=markSurface(b.frame(0,0),.023);
    for(let k=0;k<=N;k++){
      const r=R+lane*k;
      if(k<N) {
        const c=east?(k%2?'#6699aa':'#6da1b0'):(k%2?'#ce5440':'#d65741');
        const inner=r+width(k)*.5,edge=r+lane-width(k+1)*.5;
        for(const s of [-1,1]) {
          for(let j=-3;j<3;j++)panel(b,s*(inner+edge)*.5,(j+.5)*L/3,edge-inner,L/3,c,'track',.023);
          const a=s>0?0:pi;
          for(let i=0;i<arcs;i++){
            const p=(r,j)=>[r*cos(a+pi*j/arcs),s*L+r*sin(a+pi*j/arcs)];
            patch(b,[p(inner,i),p(edge,i),p(edge,i+1),p(inner,i+1)],c,'track',.023);
          }
        }
        digits(printing,-r-lane/2,L-1.19,k+1,.12);
        // Stagger for one lap, accounting for nominal measurement offsets.
        const rm=r+(k?.2:.3), offset=tau*(rm-36.8);
        const angle=pi-offset/rm;
        if(k)stripe(printing,r*cos(angle),L+r*sin(angle),(r+lane)*cos(angle),L+(r+lane)*sin(angle),.084,white);
      }
      const w=width(k),rise=.023;
      for(const s of [-1,1]){
        const a=s===1?0:pi;
        for(let j=-3;j<3;j++)stripe(b,r*s,j*L/3,r*s,(j+1)*L/3,w,line,rise);
        circle(b,0,L*s,r,w,line,a,a+pi,arcs,rise);
      }
    }
    stripe(printing,-outer-1,L,-R+.69,L,.148,white);
    if(!east)westStraight(b,R,L,lane,outer);
    hurdleMarks(b,R,L,lane,east);
    // In C6971-005 six penalty-area depths span the western pitch.
    // The main stadium has a different end line and natural turf.
    football(b,68,east?104:100,true,east?'natural':'western');
    const apron=markSurface(b.frame(0,0),.002);
    if(east) {
      // The extra sprint lane is outside the 8-lane oval, the 400 m route is unchanged.
      const start=L-100,runup=start-2.92,extra=-outer-lane;
      ground(b,extra+lane*.5,(runup+49.9)*.5,lane,49.9-runup,'blueTrack');
      ground(b,-(R+outer)*.5,(runup-L)*.5,outer-R,-L-runup,'blueTrack');
      panel(b,extra+lane*.5,(runup+49.9)*.5,lane,49.9-runup,'#6b9dac','track',.014);
      stripe(printing,extra,runup,extra,49.9,.104,line);
      digits(printing,-outer-lane/2,L-1.19,9,.12);
      stripe(printing,extra,L,-outer,L,.148,white);
      stripe(printing,extra,start,-R,start,.125,white);
      for(let k=0;k<=N;k++){
        const x=-R-k*lane;
        // Keep the rectangular run-up below the bend, with only the
        // longitudinal white extension crossing the curved separators.
        if(k<N)panel(b,x-lane/2,(runup-L)/2,lane,-L-runup,k%2?'#6699aa':'#6da1b0','track',.014);
        stripe(printing,x,runup,x,-L,.084,line);
        digits(printing,x-lane/2,start-.992,k+1,.111);
      }
      // High-jump mat and runway in the north D, throwing screen in the south D.
      // Short dark slots in the red apron follow the white inside edge.
      // Locate each one along a chord of the existing blue lane.
      for(const s of [-1,1])for(let j=0;j<arcs;j++){
        const a=(s<0?pi:0)+(j+.5)*pi/arcs,r=R*cos(pi/(2*arcs))-.185;
        const x=r*cos(a),z=r*sin(a)+s*L,u=.162*sin(a),v=.162*cos(a);
        stripe(b,x-u,z+v,x+u,z-v,.051,'#654238',.018);
      }
      for(const z of [-55.4,-56.65,-61,-71.45])stripe(apron,-19.32,z,z<-60?12.34:21.45,z,.115,'#eee4d6');
      for(const x of [-19.32,12.34])stripe(apron,x,-71.45,x,-55.4,.115,'#eee4d6');
      jumpBed(b);
      // C141555-001. The four south lines run towards the curve,
      // terminating before the drain. The throwing cage is to their east.
      for(const x of [-1.27,3.13,7.53,11.93]){
        const end=L+sqrt((R-.48)**2-x*x);
        stripe(apron,x,54.88,x,end,.132,'#eee4d6');
      }
      fieldEquipment(b);
      secureNets();
      stand(b,-59.9,0,25.3,10,'judge',half);
      stand(b,-59.49,31.53,36.36,17,'gold',half);
      for(const s of [-1,1])stand(b,-59.49,-31.53+11.63*s,13.1,17,'gold',half);
      // Continuous promenades behind the stands. The east passage also serves the gym.
      ground(b,-67.52,0,12.82,102.8,'paving');
      ground(b,65.91,-18.2,14.28,141.4,'paving');
      for(let j=0;j<6;j++){
        const z=-57.64+j*18.57;
        b.hedge(66.49,z,1.46,.51,7.23);
        if(j!==1)b.tree(66.5,z+.31,5.96+.53*(j%3),j%2?'ginkgo':'decid');
        b.bench(65.11,z+1.5,-half);
        b.lamp(66.42,z+5.53,3.87);
      }
      for(const j of [-1,1]) {
        b.bench(-71.97,18.73*j,half);
        b.lamp(-72.39,21.42*j,4.52);
      }
      westEntrance(b);
      stand(b,54.8,0,99.2,14,'teal',-half);
      for(const s of [-1,1]){
        bendStands(b,L,s);
        b.path([[0,s*90],[0,s*104]],6.2,'paving');
        for(const k of [-1,1]){
          b.lamp(k*7.2,s*101.46,4.68);
          flood(b,s*56.5,k*65,Math.atan2(-s,-k),16.2,false);
        }
        // Outside the concrete ring, a row of shade trees follows the stadium edge.
        for(let i=0;i<6;i++){
          const a=.58+.145*i;
          const x=-cos(a)*62.1,z=s*(L+sin(a)*62.1);
          b.tree(x,z,9.7+(i*7%4)*1.1,'decid');
        }
      }
    } else {
      // Western infield. A runway and two shot-put sectors are distinct from the main track.
      westRunway(b);
      const sector=markSurface(b.frame(0,0),.043);
      for(const d of [-1,1])stripe(apron,-23.85,-68.59+d*.605,15.33,-68.59+d*.605,.092);
      stripe(apron,15.33,-71.69,15.33,-65.49,.105);
      for(let j=0;j<20;j++)stripe(apron,14.3-j,-69.46,14.3-j,-69.19,.084);
      for(const k of [-1,1]){
        const cx=3.84*k,z=59.43,r=18.64,spread=.277;
        circle(sector,cx,z,1.16,.19,'#eeefe1',0,tau,26);
        circle(sector,cx,z,r,.115,'#e5eee0',k<0?pi-spread:-spread,k<0?pi+spread:spread,18);
        for(const edge of [-1,1])stripe(sector,cx,z,cx+k*r*cos(spread),z+edge*r*sin(spread),.119);
        const fan=[[cx,z]],spot=[];
        for(let i=0;i<=18;i++){
          const a=spread*(i/9-1),t=i*tau/19;
          fan.push([cx+k*r*cos(a),z+r*sin(a)]);
          spot.push([cx+1.16*cos(t),z+1.16*sin(t)]);
        }
        patch(b,fan,'#367aab','track',.035);
        patch(b,spot,'#d85a4c','track',.043);
      }
      const jump=[];
      for(let j=0;j<=26;j++)jump.push([14.87*cos(pi*j/26),65.71+12.41*sin(pi*j/26)]);
      patch(b,jump,'#3377a6','track',.038);
      panel(b,0,63.69,5.63,4.07,'#3377a6','track',.039);
      trainingGoals(b,true);
      for(const s of [-1,1]){
        for(const k of [-1,1]){
          const x=s>0?(k<0?43.18:51.76):k<0?-47.64:-47.19;
          const z=s>0?(k<0?-83.19:69):(k<0?-79.46:76.38);
          flood(b,x,z,Math.atan2(-s,-k),17.9);
        }
        flood(b,s<0?-49.45:51.76,1.73,-s*half,17.8);
      }
      // 博文路 is seven metres wide. Plant between its south edge and
      // the high fence, leaving both north entrances free of trunks.
      const pines=[-46.31,-41.13,-35.76,-31.1,-21.18,-16.17,-11.96,-4.61,.89,6.28,11.65,17.02,22.39,27.76,33.13,38.5];
      for(const [a,c] of [[-49.34,-30.29],[-22.43,-11.22],[-5.91,40.37]])ground(b,(a+c)/2,-89.89,c-a,1.183,'lawn');
      pines.forEach((x,i)=>b.tree(x,-89.89,4.16+(i%4)*.55,'pine'));
      // A blue sign at the gate; equipment stays outside the running lanes.
      // The blue apron at the west field has a high green mesh. Break the
      // runs at the gate piers, steps, service path and warm-up entrances.
      const forest='#184f44';
      function perimeter(x0,z0,x1,z1){
        const len=hypot(x1-x0,z1-z0);
        rail(b,(x0+x1)/2,(z0+z1)/2,len,-Math.atan2(z1-z0,x1-x0),4.08,forest,3.23);
      }
      westCorner(b,L,perimeter);
      perimeter(-50.42,7,-50.42,88.72);
      for(const [lo,hi] of [...westBays,[77,88.72]])if(lo*hi>=0)perimeter(50.45,lo,50.45,hi);
      perimeter(-6,-88.81,41,-88.81);
      // The north gate of the adjoining tennis courts projects to x=2.42
      // here. Keep that opening aligned across the narrow path between them.
      for(const [lo,hi] of [[-50.42,-.07],[4.91,50.45]])perimeter(lo,88.72,hi,88.72);
      // Mount on the track side of the nearer fence. The tennis enclosure
      // across the footpath must not screen the runner or the lettering.
      paceBoard(sub(b,-1.99,88.719,pi));
      secureNets();
      // The blue apron continues under both gates, up to the slightly
      // oblique north edge of the adjoining tennis courts (C6971-007).
      b.ground([[-46.51,88.68],[-46.51,92.04],[42.36,90.45],[42.36,88.68]],'blueApron');
      const t=sub(b,2.42,88.63);
      // The two entrances face each other. Hang the track name on the
      // first fence panel so the tennis sign is visible through the gate.
      metal(t,0,4.035,0,4.96,.087,.095,shadow);
      for(const y of [2.547,3.075])metal(t,4.01,y,.09,3.042,.064,.07,forest);
      metal(t,4.01,2.811,.09,2.79,.712,.17,'#204470');
      for(const s of [-1,1]){
        t.sign(4.01,2.811,.09+s*.109,2.554,.467,'西部田径场',white,null,s<0?pi:0);
        metal(t,s*2.43,2.035,0,.098,4.07,.12,shadow);
        t.block(s*2.43,0,.15,.15);
      }
      for(let j=0;j<6;j++)bars(b,-48.07,34.1+j*3.36,half,j%3);
    }
  }


  function hoop(b,x,z,a,w) {
    const h=sub(b,x,z,a);
    const blue='#32987e';
    h.block(0,.11,.98,.83);
    metal(h,0,.21,.1,1.14,.41,.9,blue);
    h.beam([0,.41,.18],[0,3.43,-.09],.16,.19,blue);
    h.beam([0,3.37,-.075],[0,3.43,-1.21],.10,.17,blue);
    h.beam([0,2.49,0],[0,3.38,-1.06],.074,.082,blue);
    glass(h,0,3.452,-1.225,w,1.03,.083,'#9bbabd');
    for(const s of [-1,1]){
      metal(h,.29*s,3.32,-1.279,.048,.45,.016,white);
      metal(h,0,3.32+.202*s,-1.279,.61,.049,.016,white);
      metal(h,0,3.452+.501*s,-1.281,w,.043,.08,white);
      metal(h,w*.489*s,3.452,-1.281,.043,1.0,.08,white);
    }
    metal(h,0,3.052,-1.385,.16,.047,.234,'#b75b3f');
    const p=i=>[.227*cos(i*tau/9),3.05,-1.64+.227*sin(i*tau/9)];
    for(let i=0;i<9;i++) {
      h.rod(p(i),p(i+1),.023,'#d14d2c',5);
      if(i%2===0)h.rod(p(i),[.135*cos((i+1)*tau/9),2.72,-1.64+.135*sin((i+1)*tau/9)],.011,white,4);
    }
  }
  function basketball(b,w,d,index,apron=0) {
    markSurface(b,.035);
    const l=d/2,r=w/2;
    const blue=index%2?'#3d72b9':'#4176bb';
    if(!apron)for(const k of [-1,1])panel(b,0,k*d/4,w,d/2,blue,'track',.035);
    outline(b,0,0,w,d,.089,white);
    stripe(b,-r,0,r,0,.089,white);
    circle(b,0,0,1.8,.084,line,0,tau,18);
    for (const s of [-1,1]){
      const t=markSurface(b.frame(0,0,s===1?0:pi),apron?.035:.038);
      const arcR=min(6.73,r-.31),arcT=1.58,xt=min(r-.69,arcR-.13);
      const a=Math.acos(xt/arcR), free=l-5.61;
      if(apron){
        // Cut the key out of the rubber, so the colour boundary never
        // depends on a second orange sheet a few millimetres above it.
        panel(t,0,free/2,apron,free,blue,'track',.035);
        for(const k of [-1,1])panel(t,k*(apron+4.62)/4,(free+l)/2,(apron-4.62)/2,l-free,blue,'track',.035);
        panel(t,0,(free+l)/2,4.62,l-free,'#ee925d','track',.035);
        panel(t,0,l+.58,apron,1.16,blue,'track',.035);
      }else panel(t,0,l-2.8,4.57,5.50,'#e78757','track',.038);
      circle(t,0,free,1.8,.086,line,pi,tau,13);
      for(const k of [-1,1]) {
        stripe(t,k*2.31,l,k*2.31,free,.091);
        stripe(t,k*xt,l,k*xt,l-arcT-Math.sin(a)*arcR,.088);
      }
      stripe(t,-2.31,free,2.31,free,.09);
      circle(t,0,l-arcT,arcR,.087,line,pi+a,tau-a,18);
      hoop(t,0,l+.28,0,1.73);
    }
  }
  function tennis(b,portable=false) {
    markSurface(b,.032);
    const w=10.97,d=23.77;
    for(const s of [-1,1])panel(b,0,s*d/4,w,d/2,portable?'#526da0':'#365888','track',.032);
    outline(b,0,0,w,d,.084);
    outline(b,0,0,8.23,12.82,.075);
    stripe(b,0,-6.41,0,6.41,.075);
    for(const s of [-1,1]) {
      for (const t of [-1,1])stripe(b,s*4.115,t*6.41,s*4.115,t*d/2,.084);
      if(gradedCourts.has(b)||portable){
        // Dip the white tape at centre court. The mesh panels below it
        // use the same posts and material as the surrounding enclosure.
        const x=6.36*s,h=b.g(x,0);
        b.continuous(()=>{
          b.cyl(x,h+.548,0,.055,.063,1.096,portable?'#196153':shadow,7,'metal');
          b.beam([0,.943,0],[x,h+1.091,0],.049,.061,white);
          b.beam([0,.075,0],[x,h+.075,0],.021,.021,shadow);
        });
        meshRuns.push({q:b,t:0,end:x,h:1.091,startHeight:.943,sill:.075});
        if(portable){
          metal(b,x,.122,0,.083,.073,1.025,'#196153');
          for(const k of [-1,1]){
            b.beam([x,.559,0],[x,.141,k*.39],.039,.056,'#236359');
            b.rod([x-.043,.081,k*.43],[x+.043,.081,k*.43],.053,'#354046',7);
          }
        }
        continue;
      }
      b.cyl(6.36*s,b.g(6.36*s,0)+.55,0,.051,.059,1.1,shadow,6,'metal');
      b.beam([0,.926,0],[6.36*s,1.07,0],.055,.054,white);
      for(let i=0;i<5;i++)b.beam([0,.127+i*.154,0],[s*6.36,.14+i*.172,0],.021,.021,shadow);
    }
    if(gradedCourts.has(b)||portable)metal(b,0,.497,0,.042,.862,.037,white);
    else for(let i=-10;i<=10;i++)metal(b,i*.595,.5,0,.019,.83,.019,shadow);
    b.block(0,0,12.78,.1);
  }
  // C6971-007, looking south from the track. Lateral passages between
  // pairs of courts and a longer divider along the centre line.
  function westCourtHardware(b,w,d){
    const halfRun=d/2-.14,bay=w/4,paint='#1e4847';
    for(const s of [-1,1]){
      const l=halfRun-2.32;
      for(const k of [-1,1])rail(b,s*bay,k*(2.32+l/2),l,half,3.9,paint,3.21);
    }
    // Leave the two opposing gates and the entire forecourt open.
    rail(b,0,0,24.8,half,3.9,paint,3.12);
    // Level heads on each side of the interior fences. The outer rows
    // have only one head on each pole, facing the court.
    for(let j=-2;j<=2;j++)for(const z of [-11.82,-3.94,3.94,11.82]){
      const outer=abs(j)===2,x=outer?Math.sign(j)*(w/2-.14):j*bay;
      const t=sub(b,x,z),h=7.44;
      t.continuous(()=>{
        metal(t,0,h/2,0,.122,h,.122,paint);
        metal(t,0,.19,0,.188,.373,.193,'#385657');
        for(const s of outer?[-Math.sign(j)]:[-1,1]){
          metal(t,.57*s,h-.086,0,1.14,.081,.079,paint);
          metal(t,1.146*s,h-.096,0,.654,.159,.48,'#203638');
          t.box(1.158*s,h-.184,0,.575,.034,.402,'#ebf7ff',0,'lit');
        }
      });
      t.block(0,0,.194,.194);
      t.light(0,h-.2,0,1.32,'#e6f6ff');
    }
    // Dark exercise strip beside the westernmost court.
    gradedPaint(b,rect(-44.3,0,8.99,d),'#354950','track',.022);
    rail(b,-48.76,0,2*halfRun,half,4.08,paint,3.3);
    rail(b,-44.24,halfRun,9.04,0,4.08,paint,3.3);
    curbRail(b,-48.76,0,2*halfRun,half,.143);
  }
  function volleyball(b){
    markSurface(b,.044);
    panel(b,0,0,9,18,'#375da2','track',.044);
    outline(b,0,0,9,18,.096);
    for(const d of [-3,0,3])stripe(b,-4.5,d,4.5,d,.084);
    for(const s of [-1,1]){
      for(const k of [-1,1])for(let i=0;i<5;i++)
        panel(b,s*(4.81+i*.34),k*3,.153,.063,line,'overprint');
      b.cyl(s*5.51,b.g(5.51*s,0)+1.32,0,.068,.079,2.64,'#dd9d43',8,'metal');
      for(const y of [1.47,2.43]){
        b.rod([4.8*s,y,0],[5.51*s,y+.037,0],.011,shadow,5);
        metal(b,5.51*s,y+.037,0,.162,.053,.152,'#bb822c');
      }
      b.beam([s*4.8,1.47,0],[s*4.8,2.43,0],.046,.04,white);
    }
    // Both tapes and the fine mipmapped net meet the same end straps.
    // No freestanding grid of subpixel bars above the court.
    meshRuns.push({q:b,t:-4.8,end:4.8,h:2.43,sill:1.47});
    for(const y of [1.47,2.43])metal(b,0,y,0,9.64,y>2?.068:.044,.033,white);
    b.block(0,0,11.16,.107);
  }
  // Fence-mounted running display opposite the south bend. The chart is
  // illustrative, with no invented student records or live tracking.
  function paceBoard(f){
    f.block(0,.105,2.211,.155);
    const frame='#273238',blue='#192d67',mint='#65c9b4';
    for(const v of [-1,1])metal(f,v*.744,.872,.018,.068,1.74,.082,frame);
    metal(f,0,1.674,.059,2.211,1.302,.134,frame);
    f.box(0,1.674,.131,2.095,1.196,.025,blue,0,'lit');
    f.sign(0,2.144,.179,1.822,.131,'运动步道    里程与配速','#edefef');
    const bar=(x,y,u,v,w,col)=>{
      const d=w*.5/hypot(u-x,v-y),a=(y-v)*d,b=(u-x)*d;
      f.face([[x+a,y+b,.154],[x-a,y-b,.154],[u-a,v-b,.154],[u+a,v+b,.154]],col,'lit');
    };
    bar(-.971,2.017,.966,2.017,.024,'#829fc6');
    const white='#b8dcf5';
    f.oval(-.481,1.865,.169,.071,.073,.016,white,'lit');
    for(const [x,y,u,v] of [[-.528,1.775,-.647,1.524],[-.538,1.75,-.386,1.671],[-.389,1.671,-.303,1.799],
      [-.55,1.749,-.746,1.763],[-.744,1.762,-.832,1.654],[-.643,1.54,-.428,1.476],[-.429,1.479,-.373,1.27],
      [-.643,1.54,-.735,1.359],[-.73,1.359,-.922,1.374]])bar(x,y,u,v,.05,white);
    for(let j=0;j<5;j++)bar(-.126,1.267+j*.147,.932,1.267+j*.147,.013,'#3b639d');
    for(let j=0;j<9;j++){
      const x=-.064+j*.117;
      bar(x,1.289,x,1.48+.035*j+.083*sin(j*1.16),.071,mint);
    }
  }
  function courtBorder(t,w,d,iw,id,color,rise){
    for(const s of [-1,1]){
      panel(t,s*(w+iw)/4,0,(w-iw)/2,d,color,'track',rise);
      panel(t,0,s*(d+id)/4,iw,(d-id)/2,color,'track',rise);
    }
  }
  // 弘远 • 从体育馆向南依次是篮球、排球和网球。西侧沿路进入，
  // 东侧白墙连续。共边只建一排围网，避免两层菱形网相互干涉。
  function hongyuan(){
    const paint='#235d4e',height=3.83;
    for(const [i,site] of hongyuanCourts.entries()){
      const [kind,no,left,right,north,south,gate,lamps]=site;
      const basket=kind==='basket',volley=kind==='volley';
      const w=right-left,d=south-north,x=(left+right)/2,z=(north+south)/2;
      const b=local(x,z),entry=gate-z;
      b.clear(0,0,w+.7,d+.7);
      ground(b,0,0,w,d,'court');
      if(basket){
        for(let j=-1;j<=1;j++){
          const t=sub(b,0,j*d/3,half);
          gradedCourts.add(t);
          basketball(t,15,w-2.32,j+no,d/3);
        }
      }else if(volley){
        gradedCourts.add(b);
        courtBorder(b,w,d,9,18,'#d9774b',.044);
        volleyball(b);
      }else{
        const count=no===1?2:1;
        for(let j=0;j<count;j++){
          const t=sub(b,w*((j+.5)/count-.5),0);
          gradedCourts.add(t);
          courtBorder(t,w/count,d,10.97,23.77,'#398cb6',.032);
          tennis(t,true);
        }
      }
      // Adjacent courts use a common transverse fence, long enough to
      // close both footprints where the kerb changes direction.
      function endFence(v,other){
        const l=other?min(left,other[2]):left,r=other?max(right,other[3]):right;
        rail(b,(l+r)/2-x,v,r-l-.28,0,height,paint,3.52);
      }
      const previous=hongyuanCourts[i-1],next=hongyuanCourts[i+1];
      const lo=-d/2+(previous&&previous[5]===north?0:.14),hi=d/2-(next&&next[4]===south?0:.14);
      if(lo>-d/2)endFence(lo);
      endFence(hi,hi===d/2?next:null);
      const opening=3.65;
      rail(b,w/2-.14,(lo+hi)/2,hi-lo-.23,half,height,paint,3.52);
      for(const [a,c] of [[lo+.115,entry-opening/2-.11],[entry+opening/2+.11,hi-.115]])
        rail(b,-w/2+.14,(a+c)/2,c-a,half,height,paint,3.52);
      const label=volley?'弘远排球场':'弘远'+no+'号'+(basket?'篮球场':'网球场');
      sideGate(b,-w/2+.14,entry,-half,label,opening);
      const positions=no===3?[-d*.16,d*.29]:[basket?d/6:d*.19];
      for(const s of [-1,1])for(const v of positions)
        flood(b,s*(w/2-.66),v,-s*half,10.43,false,lamps);
      secureNets();
    }
    // Stay west of the 15 m carriageway on both legs of 五一路. The
    // original wall and trunks were standing in its outer traffic lane.
    const wall=[[444.24,194.94],[445.6,356.1],[454.2,455.04]];
    B.ground([...wall.map(([x,z])=>[x-.32,z]),...wall.map(([x,z])=>[x+.81,z]).reverse()],'curb');
    B.ground([...wall.map(([x,z])=>[x+.29,z]),...wall.map(([x,z])=>[x+.78,z]).reverse()],'lawn');
    // Share the same section at the bend. In particular the two stone
    // caps cannot overlap at the inside corner when seen from above.
    const section=([x,z],dx,h)=>[x+dx,B.g(x,z)+h,z];
    const profile=[[-.22,-.1],[-.22,1.51],[-.265,1.51],[-.265,1.598],
      [.265,1.598],[.265,1.51],[.22,1.51],[.22,-.1]];
    const edge=p=>profile.map(([dx,h])=>section(p,dx,h));
    for(let j=1;j<wall.length;j++){
      const [x,z]=wall[j-1],[u,v]=wall[j],len=hypot(u-x,v-z);
      const n=j===1?17:11,a=Math.atan2(u-x,v-z);
      const t=local((x+u)/2,(z+v)/2,a);
      t.block(0,0,.44,len);
      let left=edge(wall[j-1]);
      for(let k=0;k<n;k++){
        const q=(k+1)/n,right=edge([mix(x,u,q),mix(z,v,q)]);
        for(let m=0;m<profile.length-1;m++)
          B.face([left[m],right[m],right[m+1],left[m+1]],m===0||m===6?'#dbdbd3':stone,'stone');
        left=right;
        const id=j===1?k:17+k;
        t.tree(.546,len*((k+.5)/n-.5),9.17+(id*7%5)*1.23,id%3===1?'decid':'pine');
      }
    }
    for(const p of [edge(wall[0]),edge(wall[2]).reverse()]){
      B.face([p[0],p[1],p[6],p[7]],'#dbdbd3','stone');
      B.face(p.slice(2,6),stone,'stone');
    }
  }
  function courts(x,z,a,w,d,n,m,kind='basket',label='') {
    const b=local(x,z,a),west=kind==='tennis';
    const mingde=x===sportsSites.mingde[0]&&z===sportsSites.mingde[1];
    const dx=w/n,dz=d/m;
    b.clear(0,0,w+.7,d+.7);
    ground(b,0,0,w,d,west?'blueApron':'court');
    for(let j=0;j<m;j++)for(let i=0;i<n;i++){
      const t=sub(b,dx*(i+.5)-w/2,dz*(j+.5)-d/2);
      if(west){
        gradedCourts.add(t);
        // End the blue apron at the doubles lines, clear of the paint.
        courtBorder(t,dx,dz,10.97,23.77,'#348dbd',.032);
      }else{
        // Only the outer strip of the basketball apron reaches the bank.
        if(mingde)gradedCourts.add(t);
        for(let k=0;k<4;k++)panel(t,0,dz*(k-1.5)/4,dx,dz/4,'#437baf','track',.016);
      }
      if(kind==='tennis')tennis(t);
      else basketball(t,min(15,dx-1.96),min(28,dz-3.45),i+j);
    }
    for(const s of [-1,1]){
      for(const k of [-1,1]){
        if(mingde&&s<0){
          // Put the opening between two baskets, clear of the padded
          // bases. The old opening led straight into the central hoop.
          const gate=dx*.5,outer=k*(w/2-.13),inside=gate+1.747*k;
          mingdeFence(b.frame((outer+inside)/2,s*(d/2-.14),pi),abs(outer-inside),false);
        }
        else rail(b,k*(w/4+.96),s*(d/2-.14),w/2-2.16,0,3.57,'#25544d',4.4);
        rail(b,s*(w/2-.14),k*(d/4+.96),d/2-2.16,half,3.57,'#25544d',4.4);
      }
      const count=west?0:max(1,round(w/44));
      for(let k=0;k<count;k++){
        const tx=(k+.5)*w/count-w/2+min(4.19,w/6);
        flood(b,tx,s*(d/2-.66),s>0?pi:0,10.43,false,4);
      }
      if(kind==='basket'&&m>1)b.bench(s*(w/2-1.44),3.76,-s*half);
    }
    if(west)westCourtHardware(b,w,d);
    if(label)sideGate(b,0,-d/2+.14,pi,label);
    secureNets();
  }
  function edges(){
    const a=-.208,base=local(-1109.8,-388.93,a);
    // C6971-003/007. Two heights on the east edge of the four courts.
    // Pull the wall back from the mesh to recover the low wooden seats
    // and the pedestrian strip between the two long elevations.
    const storage=sub(base,42.553,0,-half);
    ground(storage,0,1.46,35.22,2.94,'paving');
    for(const [x,w,h,count] of [[-6.68,18.96,5.421,5],[9.492,13.38,3.17,4]]){
      const f=storage.frame(x,0),bay=w/count;
      f.box(0,h/2-.042,-3.414,w,h+.084,6.827,'#934e40',0,'brick');
      f.block(0,-3.41,w,6.846);
      cover(f,0,-3.338,w+.54,7.33,h+.367);
      f.box(0,h+.116,-3.338,w+.527,.254,7.331,'#d3d2c9',0,'roof');
      f.box(0,h+.032,.332,w+.575,.228,.133,'#eee9dd',0,'metal');
      f.box(0,1.316,.057,w,2.663,.152,'#d7d4c7',0,'tile');
      for(let j=0;j<count;j++){
        const bayFrame=f.frame((j+.5-count/2)*bay,.148);
        if(j===count-1){
          metal(bayFrame,0,1.148,0,1.35,2.302,.107,'#324248');
          metal(bayFrame,0,1.126,.073,1.169,2.193,.066,'#476670');
          metal(bayFrame,.444,1.081,.152,.054,.219,.086,white);
          glass(bayFrame,0,1.796,.13,.867,.506,.043,'#4d7782');
        }
        const high=h>4?3.695:1.617;
        if(h>4||j!==count-1){
          glass(bayFrame,0,high,.046,1.357,1.269,.124,'#516772');
          for(const t of [-.663,0,.663])metal(bayFrame,t,high,.149,.065,1.32,.054,steel);
          metal(bayFrame,0,high+.223,.154,1.402,.058,.061,snow);
          bayFrame.box(0,high-.694,.136,1.493,.121,.421,'#e1dfd5');
        }
        if(j===count-1||h<4)continue;
        const bench=bayFrame.frame(0,.438);
        bench.block(0,0,2.802,.547);
        for(const x of [-1.11,0,1.11]){
          metal(bench,x,.218,0,.095,.389,.395,'#334243');
          metal(bench,x,.474,-.218,.082,.756,.075,'#39484a');
        }
        for(let k=0;k<4;k++)
          bench.box(0,.443,-.18+.123*k,2.804,.086,.113,k%2?'#a27952':'#b88a56',0,'wood');
        for(let k=0;k<2;k++)bench.box(0,.647+.149*k,-.187,2.804,.136,.075,'#a47a55',0,'wood');
      }
    }
    const end=storage.frame(-16.193,-3.29,-half);
    for(const s of [-1,1]){
      end.airUnit(s*1.625,2.777,.338,1.397,.794,.736,'#d4d3c9');
      end.wallShoes(s*1.625,2.362,1.391,0,.714);
    }
    for(let k=-3;k<=3;k++)bars(base,-45.1,k*3.82,half,(k+3)%3,true);
    for(let k=-6;k<=6;k++)if(k)base.tree(k*6.5,19.21,5.84+(k%3)*.51,'pine');
  }
  // 两座田径场的校外借景。只画步行范围外、空地与原有远景楼之间的几排住宅。
  // 西场背后的白色三塔、红灰住宅和两排错层关系取自凌水全景的令希图书馆视角。
  // https://imgs.toowtech.com/dalian/DUT/panos/DUT_LX00.tiles/vr/pano_f.jpg
  // 三塔方位另参考 DUT-Modeling contributors (CC BY 4.0)，署名链接见 campus/north.md。
  // 东场双楼取自 https://tycgzx.dlut.edu.cn/info/1020/4114.htm 。位置与层数为视线估计。
  function beyondTracks(){
    const saved=forcedLOD;
    forcedLOD=4;
    try{
      function apartments(x,z,w,floors,type,a=1.284) {
        const grid=type==='white',warm=type==='sand',b=local(x,z,a);
        const h=floors*(grid?3.09:3.02),d=grid?18.8:16.8,bays=round(w/3.6);
        const wall=grid?'#dedfe1':warm?'#d9c8b6':'#d4d4cd';
        const trim=grid?'#f2f0e8':warm?'#af8f74':type==='red'?'#ac634f':'#798899';
        const foot=1.3-min(0,...rect(0,0,w,d).map(([u,v])=>b.g(u,v)));
        b.box(0,-foot/2,0,w,foot+.1,d,'#968b7f');
        for(const s of [-1,1]){
          const front=b.frame(0,s*d/2,s===1?0:pi);
          const side=b.frame(s*w/2,0,s*half);
          front.facade([-w/2,0,0],[w/2,0,0],h,bays,floors,wall,1);
          side.facade([-d/2,0,0],[d/2,0,0],h,5,floors,wall,grid?1:0);
          if(grid){
            for(const k of [-1,1])front.box(k*(w/2-.33),h/2,.03,.74,h+.86,.46,trim);
            for(let k=2;k<bays;k+=2)front.box(w*(k/bays-.5),h/2,.11,.48,h+.42,.23,trim);
          }else{
            side.box(0,h/2,.06,warm?5.7:8.52,h+.6,.32,trim);
            for(const k of [-1,1]){
              const u=k*w*.277;
              front.box(u,h/2,.41,6.82,h+.74,1.34,trim);
              front.facade([u-2.36,0,1.13],[u+2.36,0,1.13],h,2,floors,wall,1);
            }
          }
        }
        b.box(0,h+.34,0,w+.59,.79,d+.77,wall);
        if(grid)b.box(0,h+1.35,0,w*.42,1.92,d*.58,'#97a1a4');
        else for(const k of [-1,1]){
          b.box(w*k*.268,h+1.02,0,7.6,2.46,d*.68,trim);
          b.box(w*k*.268,h+2.31,0,8.14,.29,d*.71,wall);
        }
      }
      apartments(-1279,-824,30,33,'white');
      apartments(-1269,-877,30,33,'white');
      apartments(-1261,-930,42,33,'white');
      apartments(-1268,-715,28,18,'red');
      apartments(-1265,-658,28,17,'red');
      apartments(-1271,-601,38,12,'grey');
      apartments(-1274,-543,37,10,'grey');
      apartments(-1278,-474,37,10,'grey');
      apartments(-1286,-409,34,9,'grey');
      for(let j=0;j<4;j++)apartments(-1330-j*2,-692+j*66,30,14,'sand',1.49);
      // 西北门视线穿过体育馆弧顶与游泳馆斜屋面之间，双楼从中间露出。
      apartments(824,356,57,27,'sand',1.29);
      apartments(807,425,57,27,'sand',1.29);
    }finally{forcedLOD=saved}
  }
  gradeMingdeCourts();
  hall();
  yield 0.245;
  pool();
  yield 0.39;
  stadium(local(...sportsSites.main),true);
  yield 0.58;
  stadium(local(...sportsSites.west),false);
  yield 0.71;
  smallField(...sportsSites.fujia,75.3,79.7,'福佳足球场');
  smallField(...sportsSites.seven,63.05,69.6,'七七足球场',true);
  sevenFieldDetails(local(...sportsSites.seven));
  yield 0.82;
  if(typeof beichenTennis==='function')beichenTennis(B,rail,()=>{secureNets();return wireMaterial});
  courts(-1109.8,-388.93,-.208,79.6,36.65,4,1,'tennis','西部网球场');
  courts(...sportsSites.mingde,46.14,30.16,3,1);
  mingdeWalk();
  courts(209.07,-716.44,.018,38.98,43.24,2,1);
  courts(-45.31,-554.17,half-.018,92.91,26.27,5,1);
  courts(-539.35,-589.74,.004,35.9,71.51,2,2);
  hongyuan();
  edges();
  yield 0.933;
  beyondTracks();
}

