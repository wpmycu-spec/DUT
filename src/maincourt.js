/* 阳光下的主楼。足迹来自 OSM，开间和立面色调参考校园南向照片。
   建筑与广场的轴线并不平行，连廊后面还藏着一个扇形体块。 */

// A closed, fluted crown for the columnar evergreens. Even the low camera
// under a juniper sees a dark skirt over the spreading roots. Attached fans
// start inside that skirt and share the campus needle atlas and draw.
function cypressCrown(type,level){
  const small=type==='spire',twig=type==='fan';
  const n=(twig?[7,6,5,4]:small?[9,7,6,5]:[14,9,7,5])[level];
  const heights=twig?[[-.683,-.004,.56],[-.473,.401],[-.392,.405],[-.046]][level]:
   small?[[-.785,-.427,.129,.576,.843],[-.66,-.026,.602],[-.44,.417],[-.43,.416]][level]:[
    [-.844,-.714,-.473,-.196,.074,.34,.586,.786,.932],
    [-.785,-.427,.129,.576,.843],[-.68,-.011,.674],[-.437,.402]
  ][level];
  const p=[0,-.94,0],uv=[5.06,3],idx=[];
  function radius(y){
    return .9*pow(max(0,1-((y-.038)/.987)**2),.444)*(1-.207*y)
  }
  function flute(a,y){
    return .055*sin(6*a+.744*y)+.042*sin(3*a-3.04*y)+.024*sin(9*a+.897);
  }
  for(let j=0;j<heights.length;j++){
    const h=heights[j];
    for(let i=0;i<n;i++){
      const a=TAU*(i+.224*(j%2))/n;
      const y=h+.05*(1-h*h)*sin(5.27*i+j*1.718);
      const ridge=flute(a,y),r=radius(y)*(1+ridge);
      p.push(r*sin(a)+.051*y*y,y,r*cos(a)-.047*y);
      uv.push(6+y,3.6*ridge+3.41);
      const u=1+j*n+i,v=1+j*n+(i+1)%n;
      if(j)idx.push(u-n,v-n,u,v-n,v,u);
      else idx.push(0,v,u)
    }
  }
  const k=p.length/3;
  p.push(.051,1.027,-.047);uv.push(7.027,3.82);
  for(let i=0;i<n;i++)idx.push(k,k-n+i,k-n+(i+1)%n);
  const solid=idx.length,body=k+1;
  // Tilt each fan independently around its rising midrib. The tips widen
  // near the base and turn upwards as they approach the leading shoot.
  const r=randomSeed(841),count=(twig?[44,11,0,0]:small?[78,14,0,0]:[306,74,0,0])[level];
  const axes=[];
  const skirt=twig?0:(small?[12,4,0,0]:[39,12,0,0])[level];
  for(let j=0;j<count+skirt;j++){
    const a=j*2.399963+.937*(r()-.5),s=sin(a),c=cos(a);
    const lower=j>=count,t=lower?0:(j+r())/count;
    const h=lower?-.759+.174*r():-.768+1.604*t+.108*(r()-.5);
    const length=(.214+.232*r()-.079*t)*(twig?1.753:small?1.166:1);
    const reach=(.126+.144*r())*(twig?1.062:1),size=(.163+.15*r()-.067*t)*(twig?1.443:small?1.16:1);
    const twist=(r()-.5)*1.24,lean=(r()-.5)*.344;
    const heel=lower?h+.058:max(-.813,h-.369*length);
    // A low fan must meet the sloping underside even at the coarsest
    // ring spacing. Tuck the end of the stem inside that first ring.
    const w=radius(h+.166*length);
    const foot=(heel+.902)*radius(heights[0])/(heights[0]+.94);
    const base=min(foot*.793,radius(heel)*(lower?.756:twig?.731:.805));
    const rise=lower?-.221+.216*r():length;
    const tip=w+reach*(lower?.368:1-.212*t)+flute(a,h),offset=p.length/3;
    const split=!twig&&level===0&&(lower||j%2)?2:1;
    for(let i=0;i<=split;i++){
      const u=2*i/split-1;
      for(let b=0;b<2;b++){
        const x=u*size*(b?1:.843)+b*lean;
        const z=(b?tip:base)+twist*x-.051*u*u;
        const y=heel+b*rise-.022*u*u+.081*u*twist;
        p.push(z*s+x*c+.051*h*h,y,z*c-x*s-.047*h);
        uv.push(-1.5+.488*u,.011+b*.978);
        axes.push([s,c,u,b,h,twist]);
      }
      if(i){
        const q=offset+2*i;
        idx.push(q-2,q,q-1,q,q+1,q-1);
      }
    }
  }
  if(twig){
    for(let k=0;k<p.length;k+=3){
      p[k]+=.093*p[k+1];p[k+2]=p[k+2]*.849+.365*p[k+1];
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);geo.computeVertexNormals();
  const normals=geo.attributes.normal;
  for(let i=0;i<axes.length;i++){
    const [s,c,u,b,h,twist]=axes[i],dx=u*.417-twist*.474;
    const v=V3(s+c*dx,.025+.962*h+.321*b,c-s*dx).normalize();
    normals.setXYZ(body+i,v.x,v.y,v.z)
  }
  geo.userData.crown=solid;
  return geo
}

// The last cup is the shared, distant silhouette. Its axis, like each
// individual flower's, is rooted at the top of a stem, not at the clump.
function bloomAxes(){
  return [[-.485,.192,.149,.103],[.324,.033,.392,.741],[.172,.276,-.454,1.224],[0,.249,0,.13]]
}
function bloomAxisGL(){
  return bloomAxes().map(([x,,z],i)=>
    (i<3?'if(row<'+(i+4.5)+')':'')+'return vec2('+x.toFixed(3)+','+z.toFixed(3)+');').join('\n')
}

// Three cupped impatiens turn independently towards the light. Keep a
// continuous throat; the curled rim and the pollen share its local UVs.
function courtFlower(type,level){
  const p=[],uv=[],idx=[];
  function point(x,y,z,u,v){
    p.push(x,y,z);uv.push(u,v);return p.length/3-1;
  }
  if(type==='spike'){
    // A narrow raceme of violet florets winds up a green stem. The rim
    // turns upwards, exposing a pale lip above a darker, recessed throat.
    const rings=[9,6,5,3][level],lobes=[6,4,3,3][level];
    const base=point(0,-1.164,0,4.836,-4);
    let last=[];
    for(let i=0;i<rings;i++){
      const t=i/(rings-1),h=-.856+1.71*t,offset=(level<2?.233:.67)*i;
      const w=.84+.109*sin(4*t)-.46*t*t;
      const stem=[],n=level<2?2*lobes:lobes;
      for(let k=0;k<n;k++){
        const a=TAU*k/n+offset;
        const r=w*(level>1?.977:k%2?.338:.295);
        const y=h+.041*sin(5.317*k+i);
        stem.push(point(r*sin(a),y,r*cos(a),6+y,-2.42))
      }
      for(let k=0;k<n;k++){
        const m=(k+1)%n;
        if(!i)idx.push(base,stem[m],stem[k]);
        else idx.push(last[k],last[m],stem[k],last[m],stem[m],stem[k]);
      }
      last=stem;
      if(level>1)continue;
      for(let j=0;j<lobes;j++){
        const a=TAU*j/lobes+offset+.318,s=sin(a),c=cos(a);
        const l=w*(1.078+.183*sin(a*5.76+h*4)),y=h+.036*sin(4.783*j+i);
        const floret=(u,v,b,d)=>point(s*v+c*u,y+b,c*v-s*u,6+y+b,d);
        const center=floret(0,.648*l,.062,-1.21);
        const lip=floret(.044,l,.188,.887);
        const left=floret(-.396*w,.847*l,.096,.455),right=floret(.397*w,.822*l,.076,.447);
        const bud=floret(0,.206*w,.017,-1.78);
        idx.push(bud,left,center,center,left,lip,lip,right,center,center,right,bud);
      }
    }
    const tip=point(0,1.069,0,7.069,.78);
    for(let k=0;k<last.length;k++)idx.push(tip,last[k],last[(k+1)%last.length]);
  }else{
    const centers=bloomAxes();
    const count=[20,10,5,7][level];
    for(let i=level===3?3:0;i<(level===3?4:3);i++){
      // Leave two petal diameters per UV row. The vertex shader restores
      // the local coordinates before the throat and pollen are filtered.
      const [x,y,z,phase]=centers[i],row=4*(i+4);
      const h=y+.035,base=point(x,h,z,10,row);
      const mid=[],rim=[];
      function petal(t,r,y0){
        const a=t+phase,scale=level===3?1.031:.569;
        const height=y0+.082*sin(a+phase)+.047*cos(a*2-phase);
        return point(x+scale*r*sin(a),h+height,z+scale*r*cos(a),10+r*sin(t),row+r*cos(t))
      }
      for(let j=0;j<count;j++){
        const t=TAU*j/count,k=t+.064*sin(2*t+.57);
        const wave=.5+.5*cos(5*t),split=(level<=1?wave:.64);
        const r=level<2?1.137:.935+.045*cos(k*3+phase);
        rim.push(petal(k,r,.456-.193*split+.092*sin(3*k+phase)));
      }
      if(!level){
        for(let j=0;j<10;j++)mid.push(petal(TAU*j/10,.452+.044*(j%2),.152+(j%2?.016:-.061)));
        for(let j=0;j<mid.length;j++){
          const a=mid[j],b=mid[(j+1)%mid.length],t=2*j;
          const r=rim[t],s=rim[t+1],v=rim[(t+2)%count];
          idx.push(base,a,b,a,r,s,a,s,b,b,s,v);
        }
      }else{
        for(let j=0;j<count;j++)idx.push(base,rim[j],rim[(j+1)%count])
      }
      if(level<2){
        // Separate green sepals meet the flower just under the throat.
        const heel=point(x*.629,-1.272,z*.629,8.643,-1.913);
        const neck=point(x,h,z,8.643,-.478),sepal=[];
        for(let j=0;j<(level?3:5);j++){
          const a=phase+TAU*j/(level?3:5);
          const r=j%2?.058:.087;
          sepal.push(point(x+r*sin(a),h-.084,z+r*cos(a),8.643,-.45));
        }
        for(let j=0;j<sepal.length;j++){
          const a=sepal[j],b=sepal[(j+1)%sepal.length];
          idx.push(heel,b,a,neck,a,b);
        }
      }
    }
  }
  if(type==='spike')for(let i=1;i<uv.length;i+=2)uv[i]+=6;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();return g
}

// Reuse a small set of solid facets for the many shrubs, sprays and
// impatiens. The templates enter the same instancing, seasonal palette,
// reflection, lighting, shadow and distance pipeline as the architecture.
function courtPlantTemplate(type,level=0){
  if(type==='cypress'||type==='spire'||type==='fan')return cypressCrown(type,level);
  // The low salvia along the garden walk has a much smaller head
  // than the tall racemes. Reuse their next coarser silhouette.
  if(type==='salvia')return courtFlower('spike',min(level+1,3));
  if(type==='spike'||type==='bloom')return courtFlower(type,level);
  const positions=[],uv=[],normals=[],ids=new Map(),index=[];
  function tri(a,b,c,soft=0){
    const normal=V3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).cross(V3(c[0]-a[0],c[1]-a[1],c[2]-a[2])).normalize();
    for(const p of [a,b,c]){
      const n=normal.clone();
      if(soft)n.lerp(V3(p[0],p[1]*.85,p[2]).normalize(),soft).normalize();
      if(type==='fir')n.set(p[0]*1.48,1,p[2]*.54).normalize();
      const id=ids.get(p);
      if(id!==undefined){
        const k=id*3;
        normals[k]+=n.x;normals[k+1]+=n.y;normals[k+2]+=n.z;
        index.push(id);continue
      }
      ids.set(p,ids.size);index.push(positions.length/3);
      positions.push(p[0],p[1],p[2]);
      // The shared foliage shader needs the local shoulder height even
      // on a steeply scaled juniper. No additional vertex stream.
      if(type==='fir'){
        uv.push(3+p[0],p[2]);
      }else if(type==='mophead'){
        uv.push(6+p[0],p[2]);
      }else if(type==='rosette'){
        // Signed span and distance from the root. Bind the midrib,
        // margin and veins to each blade, including the shared base.
        uv.push(6+p[4],p[3]);
      }else if(type==='groundcover'){
        uv.push(9+p[1],p[0]);
      }else if(type==='twig'||type==='juniper'||type==='boxwood'||type==='shrub'){
        uv.push(6+p[1],p[3]??p[0]);
      }else uv.push(p[0]*.5+.5,p[2]*.5+.5);
      normals.push(n.x,n.y,n.z);
    }
  }
  const ring=(count,fn)=>Array.from({length:count},(_,i)=>fn(i,TAU*i/count));
  if(type==='fir'){
    // Consecutive laterals share a raised midrib. Long and short lobes
    // roll under the snow; vary the scallop depth on opposite sides.
    const rows=[5,4,3,2][level],sides=level>1?2:4;
    let prev;
    for(let i=0;i<=rows;i++){
      const t=i/rows,z0=-.92+t*1.973;
      const row=ring(sides+1,j=>{
        const a=2*j/sides-1,k=abs(a),phase=i*3.67+a*1.28;
        const shoulder=.557+.337*sin(t*PI)+.177*sin(phase);
        const x=a*shoulder+.061*sin(5.372*t);
        const y=.272-.197*z0*z0-k*k*(.745+.204*cos(phase))+.148*sin(phase+.4);
        return [x,y,z0+.218*k+.087*sin(phase)*k]
      });
      if(prev)for(let j=0;j<sides;j++){
        tri(prev[j],row[j],row[j+1]);tri(prev[j],row[j+1],prev[j+1])
      }
      prev=row;
    }
  }else if(type==='spray'){
    // A drooping central fan between the cedar's splayed needle tips.
    const tip=level>1?[[0,.08,1.081],[1.153,-.51,.19],[-.132,.136,-1.032],[-1.029,-.315,.16]]:
      level===1?[[-.117,.12,1.047],[1.078,-.439,.416],[.67,-.16,-.784],[-.139,.124,-.986],[-.851,-.339,-.709],[-.972,-.313,.44]]:
      [[-.117,.12,1.047],[.739,-.458,.756],[1.092,-.44,.152],
      [.594,-.15,-.833],[-.122,.12,-.977],[-.85,-.334,-.735],[-1,-.322,.162],[-.552,-.378,.836]];
    for(let i=0;i<tip.length;i++){
      const a=tip[i],b=tip[(i+1)%tip.length];
      tri([.036,.728,.064],a,b,.19);
      if(level!==3)tri([-.016,-.592,-.048],b,a,.17);
    }
  }else if(type==='twig'){
    // An ascending fan of scale-leaved sprays. At street level the open
    // forks break the outline against the wall. Distant branches keep just
    // the crooked centre blade and a pair of shoulders.
    const n=[8,6,5,4][level],base=[-.067,-1.021,-.396],top=[.118,1.019,.319];
    const belt=ring(n,(i,a)=>{
      const r=.758+.111*cos(i*4.197);
      return [r*sin(a),-.136+.148*sin(i*2.63),r*cos(a)-.079];
    });
    const forks=ring(n,(i,t)=>{
      const a=t+.269,r=.538+.149*sin(i*2.71);
      return [.043+r*sin(a),.631+.114*sin(i*4.97),.231+r*cos(a)];
    });
    for(let i=0;i<n;i++){
      const k=(i+1)%n;
      tri(base,belt[k],belt[i],.57);
      if(level===3){tri(top,belt[i],belt[k],.56);continue}
      tri(belt[i],belt[k],forks[i],.55);
      tri(forks[i],belt[k],forks[k],.49);
      tri(top,forks[i],forks[k],.57);
    }
    const sprays=[14,7,4,0][level];
    for(let i=0;i<sprays;i++){
      const a=2.4*i-.77, y=-.591+1.013*i/sprays;
      const breadth=.176+.113*sin(3.13*i+1.73),curl=.241+.116*sin(i*3.541);
      const tip=.68+.196*cos(i*3.67);
      const point=(u,d,r)=>[u*cos(a)+d*sin(a)+.13*y,y+r,.151+.456*y+d*cos(a)-u*sin(a)];
      const q=point(curl*.417,tip,.54+.171*sin(i*1.292));
      const lo=point(0,.215,-.292),p=point(curl*.342,tip+.21,.162);
      const l=point(-breadth,tip-.04,.096),r=point(breadth,tip-.083,.057);
      tri(lo,r,p,.46);tri(lo,p,l,.46);tri(l,p,q,.53);tri(p,r,q,.55);
      if(level||i%2===1)continue;
      tri(l,p,point(-.23,tip+.15,.392),.5);
      tri(p,r,point(.217,tip+.23,.318),.49);
    }
  }else if(type==='groundcover'){
    // Broad shoulders under the folded leaves. The nearer mound adds
    // four offset lower lobes, keeping its skirt down in the planter.
    const foot=[0,-1.222,0],tip=[.081,.966,-.052];
    const rim=ring(5,(i,a)=>{
      const r=(level?1.064:1.029)+.056*cos(3*a+.728);
      return [r*sin(a),(level?.197:.356)+.117*sin(2*a+1)+.061*cos(a),r*cos(a)];
    });
    for(let i=0;i<5;i++){
      const k=(i+1)%5;
      tri(tip,rim[i],rim[k],.91);
      if(level)tri(foot,rim[k],rim[i],.94);
    }
    if(!level){
      const skirt=ring(4,(i,t)=>{
        const a=t+.157,r=.938+.044*sin(3*a+.414);
        return [r*sin(a),-.649+.074*cos(a+.255)+.059*cos(2*a),r*cos(a)];
      });
      for(let i=0;i<4;i++){
        const k=(i+1)%4;
        tri(foot,skirt[k],skirt[i],.94);
        tri(skirt[i],skirt[k],rim[i+1],.92);
        tri(skirt[i],rim[i+1],rim[i],.92);
      }
      tri(skirt[0],rim[0],rim[4],.92);
    }
  }else if(type==='rosette'){
    // Broad leaves share a root. Separate shoulders curl back down
    // from the midrib, with a shorter, upright crop in the middle.
    const count=[8,6,5,4][level],root=[0,-.916,0,-4,0];
    for(let i=0;i<count;i++){
      const a=i*2.39996,u=i/count,c=cos(a),s=sin(a);
      const length=1.136-.507*u,top=.268+.589*u+.106*cos(i*2.219);
      const curl=.197*sin(1.513*i),width=(.207+.054*sin(i*3.71))*(1+.28*level);
      const point=(t,h,span=0)=>{
        const x=length*t,z=span*width+curl*t*t;
        return [c*x+s*z,h,s*x-c*z,-4+t,span];
      };
      const end=point(1,top-.481*(1-u)),l=point(.443,top-.24,-1);
      const r=point(.475,top-.271,1);
      if(!level){
        // Broad shoulders on all eight leaves, with an extra folded
        // section on the four outer blades. Keep the 56-face budget.
        const mid=point(.48,top-.108),twist=.041*sin(2.9*i);
        const left=point(.744,top-.196+twist,-.764),right=point(.77,top-.225-twist,.748);
        tri(root,mid,r,.28);tri(root,l,mid,.28);
        tri(l,left,mid,.32);tri(r,mid,right,.32);
        if(i<4){
          const rib=point(.749,top-.114);
          tri(mid,left,rib,.316);tri(mid,rib,right,.316);
          tri(left,end,rib,.263);tri(rib,end,right,.263)
        }else{
          tri(mid,left,end,.32);tri(mid,end,right,.32)
        }
      }else if(level===1&&i===2){
        const mid=point(.552,top-.074);
        tri(root,mid,r,.42);tri(root,l,mid,.42);tri(l,end,mid,.34);tri(mid,end,r,.34);
      }else{
        tri(root,l,r,.47);tri(l,end,r,.47);
      }
    }
  }else if(type==='mophead'&&level<2){
    // A few flowering laterals lean out over a dipped centre. Stagger
    // their high points between the skirt and the upper whorl. Both the
    // leaf mass and the ray-seated sepals need the same closed surface.
    const n=level?8:11;
    const rows=level?[[-.572,.762],[.076,1.056],[.691,.808]]:
      [[-.793,.519],[-.391,.883],[.071,1.003],[.483,.938],[.821,.572]];
    const lo=[-.054,-.961,.057],hi=[.084,.847,-.062];
    let last;
    for(const [j,[h,span]] of rows.entries()){
      const rim=ring(n,(i,t)=>{
        const a=t+j*PI/n,arm=sin(3*a+.771*h),flute=cos(5*a-1.267*h);
        const r=span*(1+.107*arm+.079*flute);
        const y=h+.061*sin(a)+.082*arm+(.091+.053*h)*flute;
        // Keep the shoot roots buried and the outer tips inside the
        // previous envelope, even where two adjacent lobes coincide.
        const x=r*sin(a)+.116*h,z=r*cos(a)-.078*h,d=hypot(x,y,z);
        const scale=clamp(d,.872,1.17)/d;
        return [x*scale,y*scale,z*scale];
      });
      for(let i=0;i<n;i++){
        const k=(i+1)%n;
        if(!last)tri(lo,rim[k],rim[i],.73);
        else{
          tri(last[i],last[k],rim[i],.54);tri(last[k],rim[k],rim[i],.54)
        }
        if(j===rows.length-1)tri(hi,rim[i],rim[k],.37)
      }
      last=rim;
    }
  }else if(type==='boxwood'||type==='juniper'){
    // Clipped boxwood. The rounded core remains at every quality level.
    // Short shoots leave small irregularities along the sunlit silhouette.
    const loose=type==='juniper';
    const sectors=(loose?[11,7,6,5]:[18,11,8,6])[level];
    const rows=(loose?[6,4,3,2]:[10,6,4,3])[level];
    let prev;
    for(let j=0;j<=rows;j++){
      const lat=PI*(j/rows-.5),row=ring(sectors,(i,a)=>{
        const t=a+(j%2)*.292,r=cos(lat)*(1+(loose?.084:.021)*sin(5*t+j));
        return [r*sin(t),sin(lat),r*cos(t)];
      });
      if(j)for(let i=0;i<sectors;i++){
        const k=(i+1)%sectors;
        if(j!==1)tri(prev[i],prev[k],row[i],.73);
        if(j!==rows)tri(prev[k],row[k],row[i],.74);
      }
      prev=row;
    }
    const tips=(loose?[19,6,0,0]:[92,19,0,0])[level];
    for(let i=0;i<tips;i++){
      const a=i*2.4,y=(i+.25)*1.84/tips-.885,d=Math.sqrt(1-y*y);
      const p=(scale,w,h)=>[scale*sin(a)*d+w*cos(a),y*scale+h,scale*cos(a)*d-w*sin(a)];
      if(!loose){
        // Opposite folded leaves. The tangent and its perpendicular
        // stay on the surface even close to the upper pole.
        function leaf(u,v,h,k){
          const r=d*h-y*v;
          return [sin(a)*r+cos(a)*u,y*h+v*d,cos(a)*r-sin(a)*u,k];
        }
        const variation=sin(i*13.55),base=leaf(0,0,.936,-4.72);
        for(const s of [-1,1]){
          const lean=.061*s+.024*variation,raise=.044+.024*cos(i*2.383+s);
          const tip=leaf(lean,raise,1.03+.021*sin(4.244*i+s),-3.097);
          const left=leaf(lean*.499+.029,raise*.515-.02*s,1.012,-3.9);
          const right=leaf(lean*.507-.029,raise*.461+.02*s,1.008,-3.723);
          tri(base,left,tip,.744);tri(base,tip,right,.744)
        }
        continue;
      }
      const left=p(.948,-.116,-.053),right=p(.953,.106,-.044);
      tri(left,right,p(1.174,.073,.204),.374);
      if(!level)tri(left,p(.97,.065,.085),p(1.206,-.083,.021),.479);
    }
  }else{
    // A tilted, uneven shoulder breaks up the trimmed edge. Keep a broad
    // waist to seat the near shoots and the same 44 / 30 / 18 / 10 faces.
    const bush=type==='shrub';
    const band=(n,h,r,phase)=>ring(n,(i,a)=>{
      const t=a+phase,q=r*(1+.018*sin(3*t+h)+.013*cos(5*t-2*h));
      if(bush){
        const drift=max(0,h),span=q*(1+.079*drift*cos(3*t+.281));
        return [span*sin(t)+.118*drift,h+.062*sin(3*t+h)+.057*cos(t),span*cos(t)-.086*drift]
      }
      return [q*sin(t),h+.032*sin(4*t+2*h)+.019*cos(t),q*cos(t)]
    });
    const waist=band([8,7,6,5][level],level===2?.285:.038,level<2?1.034:1.056,.269);
    const tip=bush?[.178,.954,-.132]:[.037,.99,-.024];
    // Join unequal rings by advancing the next angular interval. Blending
    // towards a radial normal keeps the winter snow line continuous.
    function join(a,b){
      const n=a.length,m=b.length;
      for(let i=0,j=0;i<n||j<m;){
        const p=a[i%n],q=b[j%m];
        if((i+.5)*m<(j+.5)*n)tri(p,a[++i%n],q,.922);
        else tri(p,b[++j%m],q,.922)
      }
    }
    const low=[.036,-.967,.061],base=level<3?band(level===2?3:!level&&bush?5:4,-.687,bush?.872:.798,.034):waist;
    for(let i=0;i<base.length;i++)tri(low,base[(i+1)%base.length],base[i],.88);
    if(level<3)join(base,waist);
    let top=level<2?band(level?4:6,level?.751:.637,level?.846:.918,.397):waist;
    if(level<2)join(waist,top);
    if(!level){
      const shoulder=band(bush?3:4,.934,.625,.549);
      join(top,shoulder);top=shoulder
    }
    for(let i=0;i<top.length;i++)tri(tip,top[i],top[(i+1)%top.length],.947)
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  geo.setIndex(index);geo.normalizeNormals();
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  return geo;
}
// One immutable position/normal/UV template per plant and distance.
// The per-instance finish, transform attribute and bounding sphere are
// retained when the main renderer switches quality or reflection passes.
function courtPlantDetail(kind,original){
  const type=kind.slice('dut-plant-'.length),result=[original];
  for(let i=1;i<=3;i++){
    const key=kind+'-'+i;
    if(!shapeBank.has(key))shapeBank.set(key,courtPlantTemplate(type,i));
    const source=shapeBank.get(key),g=new T.BufferGeometry();
    if(source.userData.envelope!==original.boundingSphere){
      // A coarse tip can extend outside the detailed crown. Expand the
      // shared sphere once, before building the very first batch bounds.
      source.userData.envelope=original.boundingSphere;
      const b=original.boundingSphere,v=V3(),p=source.attributes.position;
      for(let j=0;j<p.count;j++)b.radius=max(b.radius,v.fromBufferAttribute(p,j).distanceTo(b.center));
    }
    g.attributes={...source.attributes};g.index=source.index;
    if(source.userData.crown)g.userData.crown=source.userData.crown;
    g.setAttribute('finish',original.attributes.finish);
    result.push(g);
  }
  return result;
}
function courtClump(frame,x,y,z,rx,ry,rz,color,tint='leaf',type='shrub',lod){
  if(typeof shapeBank==='undefined'){frame.oval(x,y,z,rx,ry,rz,color,tint);return}
  if(type==='twig'&&tint==='evergreen')type='fan';
  if(type==='cypress'&&ry<=1.226)type='spire';
  const key='dut-plant-'+type;
  if(!shapeBank.has(key))shapeBank.set(key,courtPlantTemplate(type));
  const [u,v]=frame.pt(x,z),r=max(rx,ry,rz),phase=sin(17.476*u+v*23.117+y*11.38);
  const aspect=min(rx,rz)/max(rx,rz);
  // Alternate which way a lopsided crown leans without swinging a long
  // planter's foliage across the path.
  let turn=phase*(aspect>.83?3.117:.166);
  if(type==='shrub'&&aspect<=.91)turn=(phase<0?PI:0)+phase*min(.287,aspect*.478);
  instance(key,u,frame.y+y,v,rx,ry,rz,color,frame.a+turn,tint,lod??(r<.35?2:r>1?0:1));
}
function courtHedge(a,x,z,w,h,d,yaw=0){
  a.hedge(x,z,w,h,d,yaw)
}

// Low branches on the mature cedars framing the main steps and BC03.
// Use the shared tree system for the crown, then resolve individual
// drooping fans and upright cones within the player's reach.
function foregroundCedar(frame,x,z,h,spread,seed,clearFront=false,form){
  const root=frame.frame(x,z,0,frame.g(x,z)),r=randomSeed(seed), old=forcedLOD;
  const needles=['#325342','#315842','#39644a','#3b6645','#456d54','#315f48'],bark='#675849';
  root.tree(0,0,h,'pine',form);
  try{
    forcedLOD=1;
    const arms=h>10?32:16;
    for(let i=0;i<arms;i++){
      const u=(i+r()*.372)/arms, arm=root.frame(0,0,i*2.39996+seed*.011+r()*.34);
      // Keep low branches behind the dry viewing strip at the pond edge.
      const fan=clearFront?1-.418*max(0,cos(arm.a-root.a))**2:1;
      const reach=spread*fan*(.734+r()*.363)*(1.04-.322*u), lift=.14+r()*.067, curl=.28+r()*.159;
      const rise=(h>10?2.156:1.737)+(clearFront?.749:0)+u*h*(h>10?.589:.454);
      const point=t=>[.21*sin(3.1*t),rise+reach*(lift*t-curl*t*t*t),reach*t];
      arm.rod(point(0),point(.62),.058,bark,6,'cedar');
      arm.rod(point(.62),point(.99),.032,bark,6,'cedar');
      for(let j=0;j<4;j++){
        const t=.389+.177*j, [dx,y,dz]=point(t);
        const w=reach*(.358-.165*t)*(.837+.313*r()), depth=reach*.246;
        const branch=arm.frame(dx,dz,-.187+.376*r(),y);
        // Retain the four independent samples of the original paired
        // shoots. Their different spans and sag tilt the whole spray.
        const left=.855+r()*.331,fall=.26+.29*r()+t*.186;
        const right=.855+r()*.331,drop=.26+.29*r()+t*.186;
        const tone=needles[(i+3*j)%needles.length];
        courtClump(branch,w*(right-left)*.391,-.023,0,w*(left+right)*.497,
          depth*(fall+drop)*.501,depth*.787,tone,'evergreen','fir');
      }
      if(i%4===0){
        forcedLOD=2;
        const [px,y,pz]=point(.834),growth=.853+.352*r();
        const cone=arm.frame(px+.13,pz,0,y+reach*.056);
        cone.cyl(0,.072*growth,0,.048,.059,.143*growth,'#75472a',9,'wood');
        for(let k=0;k<5;k++){
          const a=(.041+.019*sin(.517+k*.661))*growth;
          cone.cyl(0,(.034+.025*k)*growth,0,a,a*.829,.033*growth,k%2?'#916340':'#825331',8,'wood');
        }
        forcedLOD=1;
      }
    }
    // Dark soil and a sparse mat of fallen needles between the roots.
    forcedLOD=2;
    const radius=h>10?1.187:.969;
    const rim=[];
    for(let i=0;i<19;i++){
      const t=i*TAU/19,d=radius*(.878+r()*.178),x=sin(t)*d,z=cos(t)*d;
      rim.push([x,root.g(x,z)+.019,z]);
    }
    for(let i=0;i<19;i++)root.face([[0,.023,0],rim[i],rim[(i+1)%19]],i%4?'#625040':'#6b553f','lawn');
    for(let i=0;i<35;i++){
      const t=6.283*r(),d=radius*(.179+r()*.801),x=d*sin(t),z=d*cos(t),y=root.g(x,z)+.028;
      root.box(x,y,z,.016+r()*.017,.011,.074+r()*.112,i%2?'#92714b':'#806444',r()*PI,'wood');
    }
  }finally{forcedLOD=old}
}

const hallPlan={width:6.23,rear:13.22,entry:1.82,door:.88,stair:9.48,rise:.144,tread:.316,count:8};
let mainHallCeiling=()=>Infinity;
function buildMainHall(a){
  const {width,rear,entry,stair,rise,tread,count}=hallPlan;
  a.step(0,-(rear+1.44)/2,width*2,rear-1.44,0);
  for(let j=0;j<count;j++)a.step(0,-stair-(j+.5)*tread,3.924,tread,(j+1)*rise);
  const landing=stair+count*tread;
  a.step(0,-(rear+landing)/2,3.924,rear-landing,count*rise);
  for(const s of [-1,1]){
    a.block(s*3.44,-6.24,.663,.786);
    a.block(s*5.501,-6.24,.708,.786);
    a.block(s*4.83,-10.75,2.812,5.06);
    a.block(s*2.184,-11.302,.446,3.824);
    a.block(s*2.913,-11.686,1.089,3.067);
    a.block(s*2.845,-9.79,.486,.512);
    a.block(s*5.41,-5.083,.642,.668);
  }
  a.block(-5.132,-4.128,.837,.391);
  a.block(-6.092,-7.25,.34,1.88);
  a.block(6.094,-7.667,.302,.724);
  mainHallCeiling=(x,z)=>{
    const dx=x-a.x,dz=z-a.z;
    if(abs(dx)>6.5||dz>1||dz< -13.45)return Infinity;
    const u=dx*a.c-dz*a.s,t=-dx*a.s-dz*a.c;
    if(t<-.66||t>rear||abs(u)>width)return Infinity;
    if(t<entry+.19)return abs(u)<1.06?a.y+2.58:Infinity;
    return a.y+(t<5.73?5.92:t<6.76?3.02:3.584);
  };
  // Inscriptions, left and right when looking north. The hall stays in
  // campus coordinates, so a visitor can see their friends on the steps.
  ['海纳百川','自强不息','厚德笃学','知行合一'].forEach((text,i)=>
    a.sign(-6.143,2.452,-4.37+i*.644,.52,2.26,text,'#47291d',null,PI/2,'kai'));
  a.sign(6.143,2.524,-3.69,2.849,.512,'大连理工大学','#41251b',null,-PI/2,'brush');
  a.sign(6.143,2.108,-3.69,2.788,.177,'DALIAN UNIVERSITY OF TECHNOLOGY','#47291d',null,-PI/2);
  // Make the enclosed detail a single local mesh. The camera can see it
  // through the doorway, but its neighbours do not pay for a second room
  // on the other side of the block. Build the small painting on first use.
  let lobby;
  a.tick((time,dt,ctx)=>{
    const dx=ctx.x-a.x,dz=ctx.z-a.z;
    const z=dx*a.s+dz*a.c;
    const visible=!ctx.indoor&&z> -rear-.36&&z<64&&abs(dx)<6.6+max(0,z)*.78&&ctx.h<a.y+7.1;
    if(visible&&!lobby){lobby=mainHallMesh();a.add(lobby)}
    if(lobby)lobby.visible=visible;
  });
}

// The original artwork in the rear frame is a view down a wooded path.
// Here the brushwork is generated locally from two rows of receding trunks.
function hallPainting(){
  const canvas=makeCanvas(384,240),g=canvas.getContext('2d'),r=randomSeed(547580516);
  const stroke=(a,b,x,y,w,c)=>{
    g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(a,b);g.lineTo(x,y);g.stroke();
  };
  const sky=g.createLinearGradient(0,0,0,240);
  sky.addColorStop(0,'#648da4');sky.addColorStop(.46,'#fce7aa');
  sky.addColorStop(.7,'#91a383');sky.addColorStop(1,'#393f51');
  g.fillStyle=sky;g.fillRect(0,0,384,240);
  // Broad cool shadows interrupted by warm brushstrokes. The long edges
  // of the path converge at the gap between the two rows of trees.
  g.lineCap='round';
  for(let i=0;i<244;i++){
    const d=i/243,y=165+76*d,x=192-131*d;
    stroke(x,y,193+121*d,y+2,3+r()*3,pick(['#98aac2','#aebcc4','#909aa9','#8799b3'],r));
    const light=.62+.24*sin(y*.34)+.16*cos(y*.84);
    stroke(x+3*d,y,193+d*(244*light-123),y-9*d,1+2*r(),
      pick(['#f2daab','#fae5be','#decda6','#ecd3a7'],r));
  }
  for(let i=0;i<18;i++){
    const d=r(),y=168+72*d,x=178-(132+13*r())*d;
    stroke(x,y,x+(52+152*r())*d,y-18*d,1+4*d,'#768aa6');
    stroke(x+42*d,y+2,x+76*d,y-1,2*d,'#fff3cf');
  }
  for(let i=0;i<14;i++)for(const s of [-1,1]){
    const d=(i+.54+r()*.88)/14,x=194+s*(21+158*d*d),y=169+66*d*d,w=2+32*d*d;
    const h=x+(r()-.5)*31*d-s*14*d;
    stroke(x,y,h,y-85-198*d,w,d>.52?'#21364a':'#526370');
    stroke(x-s*w*.4,y,h-s*w*.4,y-85-198*d,w*.16,d>.65?'#675a4a':'#a89269');
    for(let j=0;j<19;j++){
      const z=r()*.65,tx=mix(x,h,z)-s*w*.35,ty=y-(85+198*d)*z;
      stroke(tx,ty,tx+r()*d,ty-4-32*r()*d,d*(.7+3*r()),r()>.68?'#ca9867':'#415266');
      const a=x+(r()-.5)*62*d;
      stroke(a,y+3*r(),a+4+4*d,y-4*r(),1+d*3,pick(['#7d833a','#576343','#365047','#e7b64b'],r));
    }
    for(let j=0;j<5;j++){
      const sy=y-(42+106*r())*d-41,tx=x+(r()-.54)*128*d-s*39*d,ty=sy-r()*102*d;
      stroke(x,sy,tx,ty,w*.15,'#19304e');
      for(let k=0;k<27;k++){
        const u=tx+(r()-.5)*113*d,v=ty+(r()-.5)*78*d;
        const sun=abs(u-192)<126&&r()>.62;
        stroke(u,v,u+2+5*r(),v-4*r(),1+5*r(),sun?
          pick(['#a5b159','#95a16a','#f1cf71','#c18544','#ffe497'],r):
          pick(['#294143','#466450','#2a4750','#4f6345','#3a5063'],r));
      }
    }
  }
  const haze=g.createRadialGradient(186,133,4,186,133,127);
  haze.addColorStop(0,'#fff7cbca');haze.addColorStop(.38,'#fbd48845');haze.addColorStop(1,'#ffc56600');
  g.fillStyle=haze;g.fillRect(0,0,384,240);
  return canvasTex(canvas,false,2);
}

// Main hall in the December 2026 reference. Positions relative to the
// landing at the front door, +Z back towards the square. Only the observed
// first flight is open. Thicknesses and dimensions fit the 13.82 m block.
function mainHallMesh(){
  const {width,rear,entry,stair,tread,rise,count}=hallPlan;
  const vertices=[],finishes=[],indices=[],sides=[-1,1];
  const marble='#e6d8c1',cream='#ede4d4',edge='#cab79e',reveal='#a3917b';
  const navy='#1d2d41',brass='#917657',black='#2c2926',wood='#753924';
  const r=randomSeed(196002),plain=0,stone=1,tile=2,light=3,picture=4,glass=5,metal=6,timber=7;
  function point(x,y,z,c,k){
    vertices.push(x,y,z);finishes.push(...rgb(c),k);
  }
  // Gallery mouldings are mitred strips, not a second solid overlapping
  // the first. The same quad builder handles flush type and mail slots.
  function quad(a,b,c,d,color,k=plain){
    const start=vertices.length/3;
    for(const p of [a,b,c,d])point(...p,color,k);
    indices.push(start,start+1,start+2,start,start+2,start+3);
  }
  function plate(x,y,z,w,h,c,k=plain){
    const l=x-w*.5,b=y-h*.5;
    quad([l,b,z],[l+w,b,z],[l+w,b+h,z],[l,b+h,z],c,k);
  }
  function bevel(x,y,z,w,h,lip,depth,color,k=stone){
    const start=vertices.length/3;
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      point(x+u*w/2,y+v*h/2,z,color,k);
      point(x+u*(w/2-lip),y+v*(h/2-lip),z+depth,color,k);
    }
    for(let i=0;i<8;i+=2){
      const a=start+i,b=start+(i+2)%8;
      indices.push(a,b,b+1,a,b+1,a+1);
    }
  }
  function block(x,y,z,w,h,d,c,k=stone,roll=0,slope=0){
    const i=vertices.length/3,co=cos(roll),sn=sin(roll);
    for(const t of sides)for(const u of sides)for(const v of sides){
      const dx=v*w*.5,dz=t*d*.5,dy=u*h*.5-dz*slope;
      point(x+co*dx-sn*dy,y+sn*dx+co*dy,z+dz,c,k);
    }
    for(const j of [0,1,3,0,3,2,4,6,7,4,7,5,0,4,5,0,5,1,
      2,3,7,2,7,6,0,2,6,0,6,4,1,5,7,1,7,3])indices.push(i+j);
  }
  function lathe(x,z,profile,n,c,coat=plain){
    const start=vertices.length/3;
    for(let j=0;j<profile.length;j++){
      const [y,r]=profile[j];
      for(let i=0;i<n;i++){
        const a=TAU*i/n,u=start+n*j+i,v=start+n*j+(i+1)%n;
        point(x+r*sin(a),y,z+r*cos(a),c,coat);
        if(j)indices.push(u-n,u,v,v,v-n,u-n);
      }
    }
  }
  // One stone floor, the side panelling and the outside face of the
  // vestibule. Keep a clear view through both pairs of open leaves.
  block(0,-.033,-7.47,12.414,.082,11.486,cream,tile);
  block(0,3.23,-13.19,12.43,6.53,.104,marble);
  block(0,4.652,-1.885,12.46,3.729,.124,marble);
  for(const s of sides){
    block(s*6.192,3.291,-7.521,.087,6.614,11.381,marble);
    block(s*6.119,.094,-7.527,.098,.194,11.291,edge);
    block(s*3.544,1.397,-1.885,5.328,2.794,.123,marble);
    for(const [y,h,d,col] of [[3.78,.088,.044,edge],[3.87,.124,.087,cream],
                                [4.04,.2,.096,marble],[4.171,.065,.113,cream]]){
      block(s*(6.154-d/2),y,-3.996,d,h,4.098,col);
    }
    // Looking back towards the square: panelled doors and raised timber
    // glazing beads, with daylight falling between the porch columns.
    const bay=s*4.018;
    block(bay,1.413,-1.976,3.274,2.831,.088,wood,timber);
    for(let i=-1.5;i<2;i++){
      const x=bay+i*.784;
      for(let j=0;j<3;j++){
        const y=.99+j*.686;
        plate(x,y,-2.024,.636,.564,'#617b90',glass);
        bevel(x,y,-2.048,.679,.608,.024,.026,'#965331',timber);
      }
      plate(x,.357,-2.024,.623,.458,'#592d21',timber);
      bevel(x,.357,-2.025,.559,.381,.038,-.025,'#a45532',timber);
      plate(x,.357,-2.05,.483,.305,'#84422b',timber);
      plate(x,.047,-2.03,.754,.063,brass,metal);
      if(i<1.5)plate(x+.392,1.413,-2.027,.014,2.788,'#351c17');
    }
    for(const u of sides){
      const x=s*4.018+u*.106;
      block(x,1.249,-2.132,.041,.85,.054,brass,metal);
      for(const y of [.871,1.627])block(x,y,-2.069,.069,.066,.162,brass,metal);
    }
    for(const x of s<0?[bay]:[0,bay]){
      const opening=x===0?1.759:3.267;
      block(x,4.42,-1.984,3.352,2.84,.093,wood,timber);
      for(let i=-2;i<=2;i++)for(const y of [3.485,4.38,5.275]){
        plate(x+.642*i,y,-2.036,.557,.765,'#89a1b4',glass);
        bevel(x+.642*i,y,-2.062,.607,.816,.026,.023,'#9f5e3b',timber);
      }
      for(const t of sides){
        block(x+t*(opening/2+.062),1.416,-2.024,.125,2.822,.146,'#713621',timber);
        block(x+t*1.709,4.385,-1.995,.096,2.875,.149,'#6c3726',timber);
      }
      block(x,2.855,-2.012,opening+.319,.126,.2,wood,timber);
      block(x,2.967,-2.013,3.617,.117,.246,cream);
      block(x,3.028,-2.121,3.621,.033,.09,edge);
      block(x,5.871,-2.032,3.626,.096,.214,cream);
    }
  }
  // Three wide coffers across the entrance in team-main-2026-hall.
  // The last cross beam stops short of the rail, exposing the gallery
  // ceiling beyond it. Recess the luminous panels above the stone lips.
  function downlight(x,y,z){
    const start=vertices.length/3;
    for(let j=0;j<8;j++){
      const a=j*PI/4,u=cos(a),v=sin(a);
      point(x+.071*u,y,z+.071*v,'#a7a5a0',metal);
      point(x+.046*u,y-.009,z+.046*v,'#6c6963',metal);
      point(x+.046*u,y-.009,z+.046*v,'#f7fbff',light);
      const i=start+3*j,k=start+3*((j+1)%8);
      indices.push(i,k,k+1,i,k+1,i+1);
      if(j>1)indices.push(start+2,i-1,i+2);
    }
  }
  const coffer=3.752;
  block(0,6.532,-3.589,12.468,.21,3.405,'#eaf1f6',light);
  for(let j=-1.5;j<=1.5;j++){
    const x=j*coffer;
    block(x,6.284,-3.625,.297,.435,3.325,cream);
    block(x,6.115,-3.625,.393,.077,3.325,'#c8c6bd');
  }
  for(const z of [-2.062,-3.613,-5.164]){
    block(0,6.274,z,12.311,.421,.194,cream);
    block(0,6.092,z,12.316,.091,.273,'#c8c6bd');
    if(z>-5)for(let i=-1;i<=1;i++)for(const s of sides)downlight(i*coffer+s*.573,6.046,z);
  }
  // Lower gallery and recessed black lattice. The X bars are real beams
  // above the balustrade. They leave sightlines into the upper landing.
  block(0,6.457,-9.16,12.341,.251,7.868,cream);
  block(0,6.214,-5.257,12.316,.392,.222,'#d7d8d3');
  block(0,6.021,-5.257,12.316,.068,.328,cream);
  for(const x of [-3.24,0,3.24]){
    block(x,6.287,-6.894,3.12,.105,2.741,edge);
    block(x,6.231,-6.894,2.936,.043,2.563,cream);
    for(const s of sides)downlight(x+s*.548,6.208,-6.891);
  }
  block(0,3.92,-9.964,12.313,.31,6.421,marble);
  block(0,4.976,-11.186,12.391,2.562,.184,'#ad9c82');
  block(0,3.65,-6.472,12.386,.86,1.117,marble);
  for(const [y,h,w,d,c] of [[3.291,.119,11.293,1.163,cream],[3.394,.081,11.467,1.254,edge],
    [3.901,.058,11.816,1.269,edge],[3.989,.107,11.882,1.339,cream],
    [4.076,.067,11.938,1.412,marble]])block(0,y,-6.467,w,h,d,c);
  for(const s of sides){
    block(s*5.67,5.24,-6.267,1.113,2.254,.782,marble);
    for(const x of [3.44,5.501]){
      block(s*x,1.66,-6.24,.541,3.326,.592,marble);
      for(const [y,w,h,d,c] of [[.11,.59,.206,.682,edge],[.233,.642,.064,.7,cream],
        [3.032,.618,.193,.712,marble],[3.149,.65,.084,.782,edge],[3.217,.695,.08,.816,cream]]){
        block(s*x,y,-6.24,w,h,d,c);
      }
    }
  }
  // The mouldings return down the jambs of all three openings. Shared
  // mitres keep the inclined faces continuous over each upper corner.
  for(const [left,right] of [[-5.23,-3.711],[-3.169,3.169],[3.711,5.23]]){
    const rim=(u,z)=>[[left-u,.259,z],[left-u,3.219+u,z],[right+u,3.219+u,z],[right+u,.259,z]];
    let last=rim(0,-5.947);
    for(const [u,z,c] of [[.061,-5.824,cream],[.108,-5.793,edge],[.147,-5.783,cream],[.189,-5.944,marble]]){
      const next=rim(u,z);
      for(let i=0;i<3;i++)quad(last[i],last[i+1],next[i+1],next[i],c,stone);
      last=next;
    }
  }
  for(let j=-2;j<=2;j++){
    const x=j*2.554;
    block(x,4.592,-5.996,.33,1.032,.354,cream);
    block(x,5.086,-5.996,.464,.124,.455,edge);
    block(x,4.19,-5.996,.421,.146,.444,marble);
    bevel(x,4.622,-5.792,.226,.777,.042,-.025,'#c1ae92');
    plate(x,4.622,-5.817,.142,.693,marble,stone);
    if(j===2)break;
    const cx=x+1.277,blue='#364962';
    for(const [h,w,d] of [[4.221,.186,.184],[4.608,.044,.154],[4.944,.129,.183],[5.039,.071,.249]])
      block(cx,h,-5.995,2.225,w,d,navy,plain);
    for(const s of sides){
      block(cx+s*.991,4.596,-5.995,.242,.573,.183,navy,plain);
      block(cx+s*.279,4.596,-5.985,.049,.579,.137,blue,plain);
      plate(cx,4.6+s*.389,-5.901,2.207,.019,blue);
    }
    bevel(cx,4.596,-5.902,1.768,.611,.046,-.04,'#536582',plain);
    for(let i=-1;i<=1;i++){
      const u=cx+i*.558;
      for(const d of sides)for(const y of [4.46,4.736])
        block(u,y,-5.995+d*.009,.601,.041,.079,blue,plain,d*.456);
    }
  }
  // Two directory boards bracket the stair. The text in the photograph
  // is too small to read. Represent only the rhythm of headings and rows.
  for(const s of sides){
    block(s*4.828,1.909,-8.341,2.842,3.882,.291,'#d6c8b2');
    block(s*3.816,1.895,-8.182,.922,3.813,.389,marble);
    block(s*3.814,1.671,-7.953,.672,2.261,.087,black,plain);
    block(s*3.814,1.651,-7.901,.592,2.101,.033,'#e8ebf0',plain);
    bevel(s*3.814,1.651,-7.903,.631,2.153,.022,.024,brass,metal);
    plate(s*3.814,2.563,-7.878,.59,.19,navy);
    for(let j=0;j<18;j++){
      const w=.143+.19*r();
      const x=s*3.814,y=2.375-j*.073;
      plate(x-.206+w*.5,y,-7.877,w,.013,j%5===0?navy:reveal);
      plate(x+.197,y,-7.877,.067,.011,'#a19f9b');
      if(j%5===0)plate(x,y+.037,-7.878,.496,.008,'#acaab1');
    }
    block(s*3.388,1.894,-10.776,.14,3.861,4.869,marble);
    for(const z of [-7.41,-9.125,-10.961]){
      block(s*2.49,3.744,z,.24,.056,.24,edge);
      block(s*2.49,3.71,z,.165,.03,.165,'#ffefcf',light);
    }
  }
  // Bank of small mail compartments on the left and a red cabinet on
  // the right. Nothing behind these recesses is modelled as an office.
  block(-6.092,1.421,-7.25,.241,2.477,1.88,'#45434a',plain);
  const label=(bottom,right,h,w,c)=>quad([-5.923,bottom,right],[-5.923,bottom+h,right],
    [-5.923,bottom+h,right+w],[-5.923,bottom,right+w],c);
  for(let j=0;j<9;j++)for(let i=0;i<5;i++){
    const z=-6.492-i*.368,y=.341+j*.258;
    block(-5.955,y,z,.055,.247,.354,'#a5a3a1',metal);
    label(y+.012,z-.112,.043,.224,'#393736');
    label(y-.059,z+.056,.029,.053,cream);
    block(-5.921,y-.044,z-.092,.014,.026,.027,'#645e55',metal,PI/4);
  }
  block(6.094,.618,-7.667,.266,1.218,.724,'#8e2826',plain);
  block(5.957,.611,-7.663,.026,1.093,.604,'#b54434',metal);
  block(5.922,.664,-7.861,.054,.112,.036,'#a49c89',metal);
  // Eight low risers, the same run and rise as the physical steps.
  const end=stair+tread*count;
  for(let i=0;i<=count;i++){
    const d=i===count?rear-end:tread,h=rise*min(i+1,count),z=-stair-i*tread-d/2;
    block(0,h*.5,z,4.115,h,d,marble);
    if(i<count){
      block(0,h-.027,z+d*.5,4.124,.047,.053,cream);
      block(0,h+.002,z+d*.5-.058,4.091,.008,.019,reveal,plain);
    }
  }
  for(const s of sides){
    const x=s*2.184;
    block(x,1.024,-12.559,.395,2.046,1.181,marble);
    block(x,2.057,-12.559,.449,.108,1.219,cream);
    block(x,.491,-9.569,.429,.969,.444,marble);
    block(x,.991,-9.569,.488,.085,.487,cream);
    block(x,.142,-9.569,.502,.22,.5,edge);
    // Splayed faces on the newels and a narrow reveal under the cap.
    bevel(x,.581,-9.344,.344,.577,.035,.018,'#bfae98');
    plate(x,.581,-9.326,.274,.507,cream,stone);
    block(x,.912,-9.569,.448,.037,.461,'#b9a787');
    block(x,1.042,-9.569,.454,.028,.454,'#e8dec9');
    const run=end-9.579,pitch=rise/tread,mid=-(9.579+end)*.5;
    block(x,.84,mid,.386,1.26,run,marble,stone,0,pitch);
    block(x,.426,-11.183,.375,.884,1.852,marble);
    block(x,1.487,mid,.401,.072,run,edge,stone,0,pitch);
    block(x,1.555,mid,.444,.11,run,cream,stone,0,pitch);
    // Terminate the projecting beads at the back of the upright: the
    // strip would otherwise emerge below the post cap on the front face.
    const inset=.21;
    for(const v of sides){
      const rail=(u,h,w,t,color)=>block(x+v*u,h+inset*pitch*.5,mid-inset*.5,w,t,run-inset,color,stone,0,pitch);
      rail(.209,1.438,.043,.036,cream);
      rail(.218,1.507,.033,.032,'#bcab93');
    }
    block(s*2.907,.656,-11.759,1.067,1.337,3.076,edge);
    block(s*2.907,1.327,-11.759,1.061,.083,3.109,cream);
    block(s*3.316,3.535,-10.778,.127,.221,4.808,edge);
    block(s*3.265,3.654,-10.761,.144,.107,4.846,cream);
    block(s*3.31,3.387,-10.788,.094,.05,4.665,cream);
  }
  block(0,3.535,-13.099,6.55,.221,.172,edge);
  block(0,3.654,-13.017,6.41,.107,.141,cream);
  // Several stepped profiles, with genuine mitres. Leave the recessed
  // canvas and gilding at different depths when viewed from the stairs.
  const cent=2.371;
  block(0,cent,-13.081,3.154,2.083,.124,'#5e432d',timber);
  bevel(0,cent,-13.018,3.154,2.083,.027,.056,'#a07949',metal);
  bevel(0,cent,-12.962,3.100,2.029,.033,-.023,'#e3bf81',metal);
  bevel(0,cent,-12.985,3.034,1.963,.028,-.019,'#714e31',timber);
  bevel(0,cent,-13.004,2.978,1.907,.044,.03,'#d4ae68',metal);
  bevel(0,cent,-12.974,2.890,1.819,.017,-.019,'#745338',timber);
  plate(0,cent,-12.993,2.856,1.785,'#ffffff',picture);
  function plant(x,z,small){
    const k=small?.793:1;
    // A shallow saucer and a rolled, glazed lip above recessed soil.
    lathe(x,z,[[.006,.268*k],[.037,.296*k],[.062,.302*k],[.063,.239*k],[.103,.232*k],
      [.494,.282*k],[.531,.305*k],[.577,.305*k],[.598,.288*k],[.592,.253*k],[.527,.24*k]],
      18,'#764b34',13);
    lathe(x,z,[[.529,.242*k],[.538,.036*k]],14,'#493320',14);
    lathe(x,z,[[.545,.306*k],[.557,.306*k]],18,'#b4905a',metal);
    lathe(x,z,[[.11,.235*k],[.123,.237*k]],18,'#9f7648',metal);
    lathe(x,z,[[.528,.051*k],[1.179,.033*k],[small?1.97:2.241,.009]],7,'#65462f');
    // A shoot next to a wall bends into the light. Leave clearance
    // to the side of the newel and the return wall behind the stairs.
    const gap=small?.361:.553;
    const curl=t=>t<=gap?0:(t-gap)**2/(t-gap+(small?.037:.081));
    const stems=small?28:45;
    for(let i=0;i<stems;i++){
      const a=i*2.399,level=i/(stems-1),h=(small?.829:1.287)+level*(small?1.166:1.014);
      const reach=small?.354*(1-.836*level):.431*sqrt(1-(level-.5)**2*3.7);
      const cx=x+reach*cos(a),cz=z+reach*sin(a);
      // Keep the twig thick enough to meet the last leaf even side-on.
      // Both ends have a triangular section, with a narrow outer lip.
      const start=vertices.length/3;
      for(let j=0;j<3;j++){
        const t=j*TAU/3,dx=cos(t)*sin(a),dz=-cos(t)*cos(a);
        point(x+.018*dx,h-.17+.022*sin(t),z+.018*dz,'#674d35',plain);
        point(cx+.005*dx,h+.006*sin(t),cz+.005*dz,'#705231',plain);
        const v=start+j*2,w=start+(j+1)%3*2;
        indices.push(v,w,w+1,v,w+1,v+1);
      }
      // Three alternating pairs along the shoot and one terminal leaf.
      // The five palette codes double as the blade's local coordinates.
      for(let j=0;j<7;j++){
        const hand=j%2?1:-1,u=j===6?1:.357+.221*floor(j/2)+.066*(j%2);
        const t=a+(j===6?0:hand*(.847+.632*r()))+.594*(r()-.5);
        const len=(.143+.159*r())*k,w=len*(.284+.172*r());
        const lift=len*(.592*r()-.176),drop=len*(.121+.287*r()),roll=len*(r()-.5)*.398;
        const barkX=mix(x,cx,u),barkZ=mix(z,cz,u),barkY=h-.17*(1-u);
        const c=cos(t),s=sin(t),id=vertices.length/3;
        const tone=pick(['#285643','#456031','#55763c','#407047','#67864a'],r);
        function blade(t,q,y,mark){
          const px=barkX+c*len*t-s*w*q,pz=barkZ+s*len*t+c*w*q;
          const side=curl(abs(px-x)),back=curl(z-pz);
          point(px-Math.sign(px-x)*side,barkY+lift*t+y+q*roll+.773*(side+back),pz+back,tone,mark);
        }
        blade(0,0,0,8);blade(.422,-1,-.017,9);blade(.481,0,.023*k,10);
        blade(.539,1,-.013,11);blade(1,0,-drop,12);
        indices.push(id,id+1,id+2,id+1,id+4,id+2,id+2,id+4,id+3,id,id+2,id+3)
      }
    }
  }
  for(const s of sides){
    plant(s*5.41,-5.083,false);
    plant(s*2.845,-9.79,true);
  }
  for(const x of [-5.352,-4.912]){
    block(x,.034,-4.128,.268,.061,.277,brass,plain);
    block(x,.596,-4.128,.026,1.114,.032,brass,plain);
    block(x,1.29,-4.128,.43,.392,.034,edge,plain);
    block(x,1.29,-4.106,.392,.361,.024,'#f7f6ef',plain);
    for(let j=0;j<6;j++)plate(x,1.387-.036*j,-4.09,.275,.009,j?edge:brass);
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geom.setAttribute('finish',new T.Uint8BufferAttribute(finishes,4,true));
  geom.setIndex(indices);
  const mesh=new T.Mesh(geom,hallMaterial());
  mesh.name='主楼门厅 · 透过木门看中轴';
  return mesh;
}

// The atrium is sheltered even when exterior shadows are off. Analytic
// bounce from the coffers and a broad reflection of the gallery give the
// stone a polished finish without a second camera or a shadow render.
function hallMaterial(){
  return makeShader(`
    attribute vec4 finish;
    varying vec4 tint;
    varying vec3 p,ray;
    varying vec2 blade;
    void main(){
      p=position;tint=finish;
      float code=floor(255.*finish.a+.5);
      blade=vec2(.0);
      if(code>=8.&&code<=12.){
        blade=vec2(code==9.?-1.826:code==11.?1.826:0.,code==8.?0.:code==12.?1.:.5);
        tint.a=8./255.;
      }
      vec4 world=modelMatrix*vec4(position,1.);
      ray=(world.xyz-cameraPosition)*mat3(modelMatrix);
      gl_Position=projectionMatrix*viewMatrix*world;
    }`,`
    varying vec4 tint;
    varying vec3 p,ray;
    varying vec2 blade;
    uniform sampler2D uGrain,avenue;
    uniform float uNight,uEvening;
    uniform vec3 uHorizon,uZenith;
    float line(float x,float width,float aa){
      return (1.-smoothstep(width-aa,width+aa,abs(x)))*min(1.,width/aa);
    }
    void main(){
      vec3 n=normalize(cross(dFdx(p),dFdy(p))),rd=normalize(ray);
      float m=floor(tint.a*255.+.5);
      vec3 color=tint.rgb;
      vec2 uv=abs(n.y)>.6?p.xz:vec2(abs(n.z)>.6?p.x:p.z,p.y);
      vec3 grain=texture2D(uGrain,uv*.183).rgb-.5;
      float grit=texture2D(uGrain,uv*.732).r-.5;
      float west=abs(p.x);
      float depth=-p.z;
      float outer=min(6.15-west,min(depth-1.957,13.119-depth));
      float foyer=1.-smoothstep(5.66,6.96,depth);
      float ceiling=mix(3.772,6.418,foyer);
      float corner=1.-smoothstep(0.,.69,max(abs(n.y),min(p.y,ceiling-p.y)));
      float shade=1.-.241*corner-.137*(1.-smoothstep(.02,.59,outer));
      float pool=exp(-.84*pow(abs(depth-7.603),2.));
      float down=exp(-.804*pow(abs(west-2.49),2.))*(.51+.49*cos(3.496*(depth-7.41)));
      float lamps=.108*foyer+.089*down*(1.-foyer)+.077*pool;
      float gallery=smoothstep(5.68,6.27,depth)*(1.-smoothstep(6.48,7.34,depth));
      float wave=.022*cos(p.z*1.542)+.024*cos(p.x*2.46);
      float ambient=.706+.076*n.y+.106*n.z+lamps+wave-.144*gallery;
      ambient*=1.-.35*smoothstep(5.46,6.91,depth)*smoothstep(4.07,4.24,p.y);
      if(m==1.||m==2.){
        vec2 streak=uv*vec2(.015,.113)+grain.xy*.002;
        float flow=texture2D(uGrain,streak).r-.5;
        float cloud=texture2D(uGrain,uv*.022+grain.xy*.007).b-.5;
        color*=1.+.018*grit+.071*flow+.113*cloud+.033*grain.y;
        color+=.043*vec3(1.,.96,.87)*smoothstep(.19,.46,flow+.18*grain.z);
        if(m==1.){
          float band=abs(fract((uv.y+.1)/.76+.5)-.5);
          float join=line(band,.003,max(.001,fwidth(uv.y)/.76));
          float crossJoint=line(abs(fract((uv.x+floor((uv.y+.1)/.76)*.72)/1.44)-.5),.0026,
            max(.001,fwidth(uv.x)/1.44));
          color*=1.-.238*max(join,.79*crossJoint);
          // The cove above the painting and the lit side of each riser.
          if(depth>9.36){
            float back=abs(13.14-depth);
            float frame=max(west-1.558,abs(p.y-2.34)-1.044);
            float contact=(1.-smoothstep(.0,.138,frame))*(1.-smoothstep(.0,.041,back));
            color*=1.+.21*exp(-.27*west*west-1.27*back)-.39*contact;
            if(west<1.956&&p.y<1.164&&n.z>.8)
              color*=.62+.282*smoothstep(.012,.116,mod(p.y,.144));
            float rise=clamp((depth-9.48)*(.144/.316),0.,1.152);
            float contactBand=1.-smoothstep(.0,.501,p.y-rise);
            float margin=smoothstep(1.71,2.01,west)*(1.-smoothstep(2.02,2.31,west));
            shade*=1.-.216*margin*contactBand*smoothstep(9.36,9.51,depth);
          }
        }else{
          // Octagonal inlays, with a double brass and stone border just
          // in front of the piers. Fade the fine checks at grazing angles.
          vec2 q=uv/1.521+vec2(.5,.131);
          float aa=max(.001,.62*length(fwidth(q)));
          vec2 d=abs(fract(q)-.5);
          float oct=max(max(d.x,d.y),d.x+d.y-.212);
          float lead=line(oct-.481,.017,aa);
          float fillet=line(oct-.452,.004,aa);
          float diamond=smoothstep(.791-aa,.791+aa,d.x+d.y);
          float rim=1.-smoothstep(.408,.433,abs(depth-6.041));
          float edge=max(line(abs(depth-6.041)-.297,.034,aa),line(depth-6.041,.119,aa));
          float check=smoothstep(.223-aa,.277+aa,abs(fract(p.x*6.66)-.5))*line(depth-6.041,.081,aa);
          // Pale corner stones and a warm fillet inside the border.
          // Keep the grid anchored to the floor as the viewpoint changes.
          color*=mix(vec3(1.),vec3(.948,.932,.901),diamond*(1.-rim));
          color*=1.-mix(.421*lead+.244*fillet,.463*edge-.337*check,rim);
          color*=1.-.315*line(abs(depth-6.041)-.421,.012,aa);
          color+=vec3(.121,.059,.007)*fillet*(1.-rim);
          vec2 column=vec2(min(abs(west-3.44),abs(west-5.501)),depth-6.24);
          float base=max(0.,length(max(vec2(0.),abs(column)-vec2(.34,.41))));
          float pot=min(length(vec2(west-5.41,depth-5.083)),length(vec2(west-2.845,depth-9.79)));
          float reach=min(min(outer,base),max(0.,pot-.207));
          reach=min(reach,length(max(vec2(0.),vec2(3.39-west,7.982-depth))));
          shade*=1.-.43*exp(-max(.0,reach)*4.214);
          shade*=1.-.29*exp(-max(.0,9.49-depth)*4.6);
          vec3 ref=reflect(rd,n);
          if(rd.z<-.015&&depth<6.1){
            vec2 hit=p.xy+ref.xy*((6.12-depth)/-ref.z);
            float u=abs(hit.x);
            float pier=1.-smoothstep(.232,.41,min(abs(u-3.44),abs(u-5.5)));
            float rail=smoothstep(4.04,4.2,hit.y)*(1.-smoothstep(5.01,5.126,hit.y));
            color+=vec3(.139,.128,.12)*(pier-rail)*(1.-smoothstep(5.96,6.52,u));
          }
          if(rd.z<-.015&&depth<8.34){
            vec2 hit=p.xy+ref.xy*((8.-depth)/-ref.z);
            float board=(1.-smoothstep(.948,1.153,abs(hit.y-1.65)))*
              (1.-smoothstep(.231,.435,abs(abs(hit.x)-3.814)));
            color+=vec3(.105,.112,.137)*board;
          }
          if(rd.z>.015){
            vec2 hit=p.xy+ref.xy*((depth-2.)/ref.z);
            float x=abs(hit.x);
            float pane=min(abs(x-4.018),x);
            float wood=(1.-smoothstep(1.48,1.71,pane))*(1.-smoothstep(5.72,5.95,hit.y));
            float grid=1.-smoothstep(.065,.19,abs(fract(pane/.77)-.5));
            color+=wood*(vec3(-.043,-.016,.046)-.107*grid);
          }
          vec2 roof=uv+rd.xz*(6.16/max(.04,-rd.y));
          vec2 coffer=abs(fract((roof+vec2(1.876,2.062))/vec2(3.752,1.551))-.5);
          float mirror=smoothstep(-5.37,-4.99,roof.y)*(1.-smoothstep(-2.14,-1.68,roof.y))*
            (1.-smoothstep(5.77,6.14,abs(roof.x)))*(1.-smoothstep(.34,.489,max(coffer.x,coffer.y)));
          color+=vec3(.149,.166,.178)*mirror;
        }
      }else if(m==3.){
        gl_FragColor=vec4(color,1.);return;
      }else if(m==4.){
        color=texture2D(avenue,(p.xy-vec2(0.,2.371))/vec2(2.856,1.785)+.5).rgb;
        color*=1.157+.137*grain.g;
      }else if(m==5.){
        // A shallow, frosted view of the real six-column portico. The
        // daylight and column silhouettes track the eye, not the pane.
        vec2 outAt=p.xy+rd.xy*((4.11-p.z)/max(.16,rd.z));
        float col=abs(mod(outAt.x,4.018)-2.009);
        float columns=(1.-smoothstep(.31,.51,col))*(1.-smoothstep(10.36,10.68,abs(outAt.x)));
        float upper=smoothstep(.17,.52,rd.y);
        float canopy=smoothstep(5.34,5.95,outAt.y);
        float sky=smoothstep(.01,.229,rd.y);
        float day=1.-uNight;
        vec3 courtyard=mix(vec3(.245,.349,.311),vec3(.57,.567,.51),1.-smoothstep(-.23,-.028,rd.y));
        vec3 view=mix(courtyard*day,mix(uHorizon,uZenith,upper),sky);
        view=mix(view,vec3(.676,.622,.54)*(.438+.562*day),max(columns,canopy));
        color=color*(.614-.227*uNight)+view*vec3(.487,.586,.684);
        color+=vec3(.032,.048,.052)*cos(p.x*1.48-.024*grain.r+1.2*rd.x);
        color+=.038*grain.g;
      }else if(m==6.){
        vec3 ref=reflect(rd,n);
        float glint=exp(-13.*abs(ref.y-.205));
        color*=.94+.21*glint+.047*grit+.148*ref.y;
        color+=vec3(.105,.126,.139)*glint;
      }else if(m==7.){
        float grainY=mix(.37,.037,step(.614,p.y)*step(p.y,2.79));
        float streak=texture2D(uGrain,uv*vec2(.39,grainY)+.003*grain.rb).r-.5;
        color*=1.033+.167*streak+.103*grain.g+.058*grit;
      }
      if(m==8.){
        float span=abs(blade.x),along=blade.y;
        float margin=4.*along*(1.-along)-span*(1.+.152*(along-.5));
        float vein=(along-.204*span-.069*span*span)*6.;
        float aa=clamp(fwidth(vein),.02,1.);
        float rib=line(abs(fract(vein+.5)-.5),.052,aa*.6);
        float mid=line(span,.039,max(.014,fwidth(span)));
        if(margin+.021*rib<-.027)discard;
        float side=.763+.287*sqrt(max(0.,margin))+.138*blade.x+.237*mid+.063*rib;
        color*=side*(.712+.318*along+.165*grain.y);
        color+=vec3(.077,.086,.022)*smoothstep(.332,.992,along);
        ambient=.744+.177*abs(n.y)+.061*n.z+.069*lamps;
      }else if(m==13.||m==14.||(m==2.&&p.y<.036)){
        // Use the planter axis for the soft highlight and contact ring.
        vec2 offset=vec2(west,depth)-(depth>7.?vec2(2.845,9.79):vec2(5.41,5.083));
        float radius=length(offset)/(depth>7.?.793:1.);
        if(m==2.){
          color*=.544+.456*smoothstep(.211,.517,radius);
        }else if(m==14.){
          color*=1.+.68*grit+.317*grain.r-.4*smoothstep(.153,.249,radius);
        }else{
          vec3 tangent=normalize(vec3(sign(p.x)*offset.x,n.y*.147,-offset.y));
          float glow=max(0.,dot(reflect(rd,tangent),normalize(vec3(-.693,.156,.772))));
          glow*=glow;glow*=glow;
          color*=.837+.138*tangent.z+.248*glow+.149*grain.g+.071*grit;
          color+=vec3(.249,.226,.187)*glow*glow*glow;
          color*=.713+.287*smoothstep(.029,.134,p.y);
        }
      }
      float glassLight=.102*foyer*exp(-.088*west*west)*(1.-uNight);
      vec3 sky=mix(vec3(.84,.932,1.18),vec3(1.3,.854,.49),uEvening);
      vec3 lit=vec3(ambient)+sky*glassLight+.051*vec3(.784,.917,1.);
      lit*=mix(vec3(1.),vec3(.952,.874,.79),uNight);
      vec3 result=color*shade*lit;
      vec3 roll=max(vec3(.0),result-.81);
      gl_FragColor=vec4(result-roll+roll/(1.+5.26*roll),1.);
    }`,{uniforms:{...uniforms,avenue:{value:hallPainting()}}});
}

// The swept paths stay at their original grade. Each nearby court shares
// one winter-only mesh for the uneven banks left at its kerbs and steps.
// March along local +Z and sink the skirt into the actual supporting plane.
// The indexed cross-sections share normals so the snow has rounded edges.
function courtSnow(B,name,seed,layout){
  if(typeof solidMat==='undefined')return;
  const rand=randomSeed(seed),pos=[],tones=[],index=[];
  function bank(f,x,z,w,d,h,surface=null,cap=false){
    const n=max(4,Math.ceil(d/.31)),phase=rand()*TAU;
    for(let i=0;i<=n;i++){
      const u=i/n,q=u*d;
      const t=z-d*.5+q;
      const swell=.85+.162*sin(2.62*q+phase)+.124*rand();
      const drift=(.099*sin(3.37*q+phase)+.055*(rand()-.5))*(cap?.25:1);
      const taper=min(1,i*(cap?1:.64),(n-i)*(cap?1:.64));
      const width=w*(cap?.977+.04*rand():(.886+.18*rand())*(.44+.56*taper));
      for(let k=0;k<=4;k++){
        const v=k*.5-1,dx=x+w*drift+v*width*.5;
        const dz=t+(i&&i<n?(rand()-.5)*d/n*.59:0);
        const y=surface===null?f.g(dx,dz):typeof surface==='number'?surface:surface(dx,dz);
        const skirt=k===0||k===4||!taper;
        // Snow over dormant flowers has a broad crown. A few seed heads
        // peek out on either side of the trough, clear of the wooden rim.
        const k1=cap?.835+.162*swell:swell*taper;
        const height=skirt?-.021:h*k1*(1-v*v*(cap?.434:1))*(cap?.96+.075*rand():.831+.223*rand());
        const p=pos.length/3;
        pos.push(...f.wp([dx,y+height,dz]));
        const shade=round((skirt?168:202)+21*rand());
        tones.push(shade,shade+8,shade+14,MM.lawn);
        if(i&&k)index.push(p-6,p-1,p,p-6,p,p-5);
      }
    }
  }
  layout(bank,rand);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('finish',new T.Uint8BufferAttribute(tones,4,true));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const {center,radius}=geometry.boundingSphere;
  const mesh=new T.Mesh(geometry,solidMat);
  mesh.name=name+' · 清扫后的积雪';
  mesh.visible=false;
  mesh.layers.enable(2);
  B.add(mesh);
  B.tick((time,dt,c)=>{
    const radiusToEye=radius+(quality===0?35:85);
    mesh.visible=c.season===3&&!c.indoor&&dist2(c.x,c.z,center.x,center.z)<radiusToEye**2;
    // Lower the shovelled banks into the beds before the draw retires.
    // The highest windrow is 39 cm, plus its irregular crust.
    if(mesh.visible)mesh.position.y=-.562*(c.seasonTurn||0);
  });
}
// The very shallow deposits around the main court are only
// built when a winter walk comes close. Use the campus surface shader and
// one indexed mesh per approach, including the broken rims on the hedges.
function courtPowder(B,frame,name,seed,reach,layout){
  if(typeof solidMat==='undefined')return;
  let mesh;
  function make(){
    const r=randomSeed(seed),pos=[],tones=[],index=[];
    function strip(f,n,section,closed=false,apex=null){
      const start=pos.length/3;
      if(apex){
        pos.push(...f.wp(apex));
        tones.push(227,234,240,MM.lawn);
      }
      for(let i=0;i<(closed?n:n+1);i++){
        const row=section(i/n,i),m=row.length,base=pos.length/3;
        for(const [x,y,z,c] of row){
          pos.push(...f.wp([x,y,z]));
          if(typeof c==='number')tones.push(c,c+7,c+13,MM.lawn);
          else tones.push(...c);
        }
        if(i||closed){
          const prev=i?base-m:base+(n-1)*m;
          for(let k=1;k<m;k++)index.push(prev+k-1,base+k-1,base+k,prev+k-1,base+k,prev+k);
          if(apex)index.push(prev+m-1,base+m-1,start);
        }
      }
    }
    // Low windrows. The narrow lip on the shovel side breaks up first.
    // Sink the toe a few mm into the actual tread, never across a riser.
    function ridge(f,x,y,z,w,len,h,yaw=0){
      const a=f.frame(x,z,yaw,y),n=max(3,Math.ceil(len/.272)),phase=TAU*r();
      strip(a,n,(t,i)=>{
        const v=(t-.5)*len,end=min(1,i*.67,(n-i)*.66);
        const span=w*(.298+.114*r()+.088*sin(3.907*v+phase))*(.316+.684*end);
        const lift=h*end*(.64+.409*r()+.177*sin(4.389*v+phase));
        const slide=w*(.071*sin(2.824*v+phase)+.085*(r()-.5));
        const at=(u,q,k)=>[slide+span*u,lift*q-.007,v+end*(r()-.5)*len/n*.58,k+15*r()];
        return [at(-1,0,154),at(-.73,.63,201),at(-.159+r()*.358,1,223),
          at(.562,.53+r()*.19,204),at(1.013+r()*.271,0,173)];
      });
    }
    layout(strip,ridge,r);
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geometry.setAttribute('finish',new T.Uint8BufferAttribute(tones,4,true));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    const norms=geometry.attributes.normal.array;
    geometry.setAttribute('normal',new T.BufferAttribute(Int16Array.from(norms,x=>round(x*32767)),3,true));
    geometry.computeBoundingSphere();
    const m=new T.Mesh(geometry,solidMat);
    m.name=name+' · 雪沿';
    m.layers.enable(2);
    B.add(m);
    return m;
  }
  B.tick((time,dt,c)=>{
    const near=c.season===3&&!c.indoor&&dist2(c.x,c.z,frame.x,frame.z)<(quality===0?reach*.71:reach)**2;
    if(near&&!mesh)mesh=make();
    if(mesh)mesh.visible=near;
    if(near)mesh.position.y=-.211*(c.seasonTurn||0);
  });
}
// 主楼广场毛泽东石像。尺寸为广场局部坐标，+Z 朝伯川，鞋底落在 5.16 m 的顶石上。
// One indexed surface per distance band. Relief and recessed areas carry
// their own occlusion, leaving the direction of the light to the campus sun.
function courtFigure(p,near){
  const pos=[],finish=[],idx=[],sides=[-1,1];
  const bell=t=>exp(-t*t);
  function vertex([x,y,z,k=1]){
    const i=pos.length/3;
    pos.push(x,y,z);
    finish.push(round(218*k),round(217*k),round(211*k),MM.carvedStone);
    return i;
  }
  function join(a,b,loop,rising=false){
    for(let i=0;i<(loop?a.length:a.length-1);i++){
      const j=(i+1)%a.length;
      if(rising)idx.push(a[i],a[j],b[j],a[i],b[j],b[i]);
      else idx.push(a[i],a[j],b[i],a[j],b[j],b[i]);
    }
  }
  function row(n,fn,loop=true){
    return Array.from({length:loop?n:n+1},(_,i)=>vertex(fn(i/n,i)));
  }
  function cap(ring,flip){
    const v=flip?ring.slice().reverse():ring;
    for(let j=2;j<v.length;j++)idx.push(v[0],v[j-1],v[j]);
  }
  // Cross sections are ordered from the soles towards the crown.
  function loft(n,sections,point){
    let prev;
    for(const section of sections){
      const next=row(n,u=>point(TAU*u,...section));
      if(prev)join(prev,next,true);
      else cap(next,true);
      prev=next;
    }
    cap(prev,false);
  }
  function oval(x,y,z,w,h,d,k=1,n=near?12:8){
    const rings=near?8:5;
    loft(n,Array.from({length:rings+1},(_,i)=>[(i/rings-.5)*3.08]),
      (a,b)=>[x+w*sin(a)*cos(b),y+h*sin(b),z+d*cos(a)*cos(b),k]);
  }
  // Keep the section normal to the bent sleeve or the edge of a fold.
  // The guide is the direction of the second radius in the section.
  function sweep(path,n,k,guide=[0,0,1]){
    const axis=V3(...guide);
    let last;
    for(let i=0;i<path.length;i++){
      const [x,y,z,w,d=w,tone=k]=path[i],a=path[max(0,i-1)],b=path[min(path.length-1,i+1)];
      const tangent=V3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
      const u=V3().crossVectors(tangent,axis).normalize(),v=V3().crossVectors(u,tangent);
      const next=row(n,t=>{
        const r=w*sin(TAU*t),s=d*cos(TAU*t);
        return [x+r*u.x+s*v.x,y+r*u.y+s*v.y,z+r*u.z+s*v.z,tone];
      });
      if(last)join(last,next,true);
      else cap(next,true);
      last=next;
    }
    cap(last,false);
  }
  // From below the stone under the arch and the crease above each
  // toe are visible. The right toe turns out a little farther.
  for(const s of sides){
    const foot=s>0?.34:-.15,step=s>0?.078:-.057;
    loft(near?28:14,[
      [5.148,.242,.474,.158,.63],[5.173,.289,.563,.155,.82],
      [5.208,.295,.567,.155,.89],[5.224,.281,.554,.155,.72],
      [5.247,.283,.55,.151,.93],[5.316,.278,.493,.112,.985],
      [5.39,.257,.377,.013,.92],[5.52,.224,.277,-.047,.77]
    ],(a,y,w,d,c,k)=>{
      const x=w*sin(a)*(1+.09*cos(a)),z=c+d*cos(a);
      return [s*.386+x*cos(foot)+z*sin(foot),y,step+z*cos(foot)-x*sin(foot),k];
    });
    loft(near?30:14,[
      [5.276,.276,.322,-.034,.72],[5.296,.338,.368,-.024,.92],
      [5.348,.351,.38,-.023,1],[5.401,.342,.375,-.019,.92],
      [5.476,.35,.384,-.014,.985],[5.61,.357,.396,-.01,1],
      [6.04,.369,.411,.013,1],[6.36,.377,.423,.028,.98],
      [6.61,.38,.434,.057,.97],[7.12,.389,.461,.039,.97],
      [7.88,.406,.48,.006,.91],[8.32,.412,.48,-.012,.83],[8.71,.409,.451,0,.71]
    ],(a,y,w,d,z,k)=>{
      const x=sin(a),c=cos(a),low=bell((y-5.33)/.33),inner=s*x;
      const fold=1+.037*cos(5*a+1.2*y)+.032*cos(3*a-y)+.025*low*sin(5*a+y*9);
      const pleat=bell((x-.055*s)/.165)*max(0,c);
      return [s*(.369+.008*(7-y))+w*x*fold*1.046,y+low*(.067*c+.018*sin(2*a+y*6)+s*x*.032),
        step*(8.7-y)/3.5+z+d*c*fold+.052*pleat,k*(.98+.05*pleat-.13*bell((inner+1)/.22)-.08*max(0,y-6.12)*(s>0?1:.3))];
    });
  }
  oval(0,8.65,0,.841,.38,.582,.8,24);

  // A single cut from throat to hem. Below the waist the leading corner
  // curls back towards the west, uncovering the trouser crease. The inside
  // return is inset so that the hem has thickness from all viewing angles.
  const waist=8.58,N=near?88:44;
  const sections=[
    [6.435,.944,.804,-.059],[6.48,.944,.803,-.058],[6.625,.94,.799,-.052],
    [6.87,.941,.793,-.048],[7.19,.949,.793,-.046],[7.53,.968,.787,-.041],
    [7.85,.977,.781,-.038],[8.12,.979,.772,-.033],[8.32,.97,.754,-.027],
    [8.46,.955,.732,-.021],[waist,.942,.721,-.017],
    [8.74,.923,.71,-.012],[8.92,.905,.698,-.007],[9.12,.884,.69,0],
    [9.37,.867,.682,.007],[9.65,.858,.677,.012],[10.01,.854,.67,.019],
    [10.33,.867,.644,.021],[10.63,.899,.598,.012],[10.822,.938,.527,.004],
    [10.91,.947,.471,0],[11.016,.721,.412,-.008],[11.108,.514,.358,-.012],
    [11.166,.323,.258,-.01]
  ];
  const rows=[sections[0]];
  for(let i=1;i<sections.length;i++){
    const a=sections[i-1],b=sections[i],n=Math.ceil((b[0]-a[0])/(near?.078:.2));
    for(let j=1;j<=n;j++)rows.push(j===n?b:a.map((x,l)=>mix(x,b[l],j/n)));
  }
  let outer,inner;
  for(const [y,w,d,z0] of rows){
    // The opening starts nearly horizontal, but the side and the back
    // billow gradually from above the waist, without a horizontal crease.
    const v=sat((waist-y)/2.145),lift=sqrt(v),top=smooth((y-10.72)/.46);
    const drape=sat((9.17-y)/2.735)**1.65;
    const fabric=(u,inset)=>{
      const a=u*(TAU-.091-1.22*v)-(1.12*(lift-v)-.151*smooth((v-.66)/.34))*u**4+
        (-.093+.322*v)*(1-u)**6;
      const x=sin(a),c=cos(a),back=max(0,-c),front=max(0,c);
      const gust=drape*smooth(-1.56*x);
      // Three diagonal hollows converge on the turned-up flap. The roll
      // runs across these creases, then follows the leading edge down.
      const bias=y-1.26*x;
      const pull=bell((y-9.09)/.83)*smooth(-4.3*x)*smooth(front*1.8);
      const creases=pull*(bell((bias-10.08)/.154)+.85*bell((bias-9.56)/.138)
        +.7*bell((bias-9.12)/.131));
      const roll=y-waist-.17-.47*x;
      const curl=(bell(roll/.097)-.72*bell((roll+.161)/.089))*smooth(-4*x)*smooth(7*(u-.79))
        +.87*(bell((u-.956)/.026)-.51*bell((u-.986)/.019))*smooth(v*4);
      const fold=(near?1:.42)*(.058*curl-.055*creases)+
        (.014+.022*drape)*sin(a*8+1.55*y+back*(y-9)*1.86)
        +.097*back*bell((y-7.93)/1.17)*sin(8*x-5*y)+.013*sin(4*a-.73*y);
      const welt=.016*bell((u-.035)/.015)*front*(1-top);
      const depth=fold-inset;
      const lobe=.301*bell((u-.962)/.092)*smooth(1.42*v);
      return [x*(w+depth)-gust*(.822-.089*c)+.018*(1-top),
        y+gust*(.331+.256*c+.396*bell((u-.932)/.051))+.026*v*sin(a*5+.4)-.05*x*x*top,
        z0+c*(d+depth)+gust*(.183*c-.114)+lobe+welt+.038*(1-u)**14,
        inset?.724:.986+.46*fold-.073*creases+.033*curl-.092*bell((abs(x)-.942)/.08)*bell((y-9.98)/1.18)
          -.15*bell((y-8.88)/.4)*back-.103*top];
    };
    const next=row(N,u=>fabric(u,0),false);
    // Run the diagonals along the front folds, not across their ridges.
    if(outer)join(outer,next,false,true);
    if(y<=waist){
      const lining=row(N,u=>fabric(u,.118),false);
      if(inner){
        join(lining,inner,false);
        join([inner[0],outer[0]],[lining[0],next[0]],false);
        join([outer[N],inner[N]],[next[N],lining[N]],false);
      }else join(lining,next,false);
      inner=lining;
    }
    outer=next;
  }

  // Square shoulders, elbows drawn back and the two cuffs on either side
  // of the clasp. Fingers curl towards the opposite palm.
  for(const s of sides){
    const sleeve=[
      [.696,10.871,-.026,.087,.139],[.811,10.835,-.012,.149,.239],
      [.85,10.774,0,.211,.302],[.881,10.679,-.003,.243,.334],
      [.904,10.545,-.018,.235,.332],[.921,10.394,-.041,.221,.326],
      [.965,10.018,-.126,.229,.318],[1.011,9.733,-.212,.229,.306],
      [1.029,9.621,-.238,.234,.316],[1.036,9.512,-.284,.228,.289],
      [1.01,9.375,-.381,.226,.286],[.92,9.247,-.494,.217,.254],
      [.745,9.092,-.63,.203,.244],[.565,8.975,-.746,.19,.227],
      [.359,8.85,-.823,.191,.207],[.319,8.822,-.84,.193,.211],
      [.304,8.812,-.845,.174,.197,.76],[.294,8.806,-.851,.142,.156,.73]
    ];
    sweep(sleeve.map(([x,y,z,w,d,k])=>[s*x,y+s*.034,z,w,d,k]),near?24:12,.98);
    sweep([[s*.382,8.86+s*.042,-.818,.095,.094],
      [s*.223,8.777+s*.047,-.875,.141,.134],[s*.128,8.738+s*.064,-.906,.154,.138],
      [-s*.057,8.708+s*.059,-.92,.147,.153],[-s*.184,8.692+s*.06,-.907,.082,.067]],near?16:9,.925);
  }
  if(near){
    for(let i=0;i<4;i++){
      const x=.159-i*.083,y=8.763-.014*i,z=-1.012-.021*sin(i);
      sweep([[x+.034,y+.09,z+.11,.042],[x,y+.014,z,.05],[x-.019,y-.072,z-.018,.048],
        [x-.037,y-.142,z+.012,.045],[x-.046,y-.168,z+.077,.032],[x-.048,y-.162,z+.12,.019]],10,.98);
    }
    sweep([[.204,8.831,-.946,.061],[.14,8.851,-1.014,.068],
      [.048,8.844,-1.067,.058],[-.023,8.809,-1.091,.049],[-.049,8.786,-1.074,.024]],12,1);
  }

  // Bevel both the raised edge and the turned-under edge of each lapel.
  // Each line specifies the two ends of one horizontal cross-section.
  function lapel(lines,k){
    let prev;
    for(const [y,x,z,r,h] of lines){
      const rim=[[0,-.059,.75],[0,-.008,.91],[.045,.008,.99],[.45,.02,1],
        [.94,.008,.99],[1,-.008,.93],[1,-.063,.75],[.5,-.142,.72]];
      const line=rim.map(([u,d,t])=>vertex([mix(x,r,u),y,mix(z,h,u)+d,t*k]));
      if(prev)join(prev,line,true);
      else cap(line,true);
      prev=line;
    }
    cap(prev,false);
  }
  lapel([[8.415,-.044,.732,.111,.725],[8.54,-.069,.765,.126,.75],
    [8.91,-.076,.761,.123,.756],[9.428,-.079,.761,.126,.754],
    [10.01,-.072,.756,.125,.752],[10.31,-.058,.739,.137,.726],
    [10.55,-.023,.647,.119,.628]],.982);
  // Upright tunic collar inside the two notched overcoat revers.
  loft(near?36:18,[[10.45,.28,.335,.124,.77],[10.647,.377,.474,.178,.926],
    [10.904,.401,.432,.12,.949],[11.17,.392,.359,.057,.964],
    [11.25,.372,.33,.026,.872],[11.283,.271,.279,.013,.76]],
    (a,y,w,d,z,k)=>[w*sin(a),y-.035*cos(a),z+d*cos(a),k]);
  for(const s of sides){
    lapel([[10.874,s*.063,.609,s*.199,.572],[10.912,s*.019,.61,s*.27,.525],
      [11.12,s*.012,.491,s*.31,.338],[11.208,s*.009,.409,s*.333,.221],
      [11.234,s*.011,.36,s*.319,.171]],.962);
    lapel([[10.313+(s<0?.163:0),-.079,.735,-.035,.741],
      [10.554,s<0?.023:.011,s<0?.704:.769,s<0?-.205:.169,s<0?.672:.744],
      [10.768,s*.155,.684,s*.591,.514],[10.786,s*.169,.681,s*.587,.519],
      [10.828,s*.188,.65,s*(s<0?.452:.55),.556],[10.838,s*.199,.644,s*.679,.461],
      [10.869,s*.214,.625,s*.691,.45],[11.025,s*.308,.506,s*.649,.359],
      [11.091,s*.303,.402,s*.462,.301],[11.197,s*.285,.291,s*.396,.221],
      [11.237,s*.264,.205,s*.35,.141]],s<0?.965:1.017);
  }
  oval(0,10.887,.613,.049,.049,.026,.93);
  loft(near?32:14,[[11.062,.33,.342,.056,.826],[11.259,.298,.319,.032,.898],
    [11.353,.286,.321,.019,.904],[11.423,.251,.263,.042,.971]],
    (a,y,w,d,z,k)=>[w*sin(a),y,z+d*cos(a),k]);

  // Head in local coordinates, h=0 at the underside of the chin.
  // The side profile supplies the jaw, temple and back of the skull.
  // Cut the features into that continuous surface so that the nose,
  // cheek and lips have a silhouette even from underneath the brim.
  const start=pos.length,profile=[
    [-.049,.153,.205,-.184],[-.022,.212,.291,-.214],[.014,.243,.334,-.251],
    [.065,.279,.359,-.282],[.122,.312,.369,-.313],[.207,.339,.365,-.347],
    [.29,.348,.357,-.38],[.36,.35,.352,-.403],[.448,.346,.344,-.417],
    [.489,.343,.348,-.419],[.554,.343,.361,-.415],[.64,.342,.354,-.385],
    [.72,.317,.317,-.36],[.806,.25,.208,-.301],[.863,.116,.101,-.214]
  ];
  // Cubic profiles keep a continuous tangent around the cheeks and chin.
  function skull(h){
    let j=1;
    while(j<profile.length-1&&h>profile[j][0])j++;
    const a=profile[j-1],b=profile[j],l=profile[max(0,j-2)],r=profile[min(profile.length-1,j+1)];
    const span=b[0]-a[0],t=(h-a[0])/span;
    function curve(k){
      const left=(b[k]-l[k])/(b[0]-l[0]),right=(r[k]-a[k])/(r[0]-a[0]);
      return mix(a[k],b[k],smooth(t))+span*t*(1-t)*((1-t)*left-t*right);
    }
    return [curve(1),curve(2),curve(3)];
  }
  // Distances from the two lids are measured along their arches. The iris
  // is a shallow hollow in the stone, with a small raised catchlight.
  function eyes(x,h){
    const u=abs(x),t=(u-.127)/.075,arch=max(0,1-t*t);
    const y=h-.458+.009*t-.003*x;
    const upper=y-(.028-.006*t)*arch,lower=y+.007*arch;
    const almond=smooth((1.13-abs(t))/.35);
    const socket=bell(t/1.21)*bell((h-.475)/.057);
    const ridge=(u-.129)/.096,brow=h-.549+.023*ridge*ridge+.006*ridge
      -.011*bell((ridge+.87)/.21);
    const furrow=bell((u-.038-.19*(h-.54))/.009)*bell((h-.552)/.029);
    const hair=bell((ridge/1.01)**4)*bell(brow/(.014-.006*clamp(ridge,-1,1)));
    const eye=almond*smooth((.004-upper)/.008)*smooth((lower+.003)/.008);
    const iris=eye*bell(((x-Math.sign(x)*.125-.001)/.021)**2+((h-.47)/.021)**2);
    const gleam=iris*bell((x-Math.sign(x)*.125-.005)/.0058)*bell((h-.476)/.0056);
    const orbit=bell((u-.132)/.079),pouch=h-.413-.014*(t-.14)**2;
    const corner=bell((u-.217)/.035);
    const wrinkle=corner*(bell((h-.449+.21*(u-.214))/.006)+.64*bell((h-.446+.68*(u-.214))/.006));
    const z=.022*bell(brow/.041)*bell(ridge/.995)+.0034*hair-.019*socket-.003*furrow
      +.022*bell(t/1.03)*bell((y-.01)/.041)-.003*iris+.003*gleam
      +almond*(.008*bell((upper-.006)/.009)-.0035*bell((upper-.022)/.0065)
        +.0056*bell((lower+.005)/.009))
      +orbit*(.005*bell((pouch-.012)/.016)-.002*bell(pouch/.008))-.0026*wrinkle;
    const shade=-.035*socket-.21*hair+.066*eye-.487*iris+.65*gleam
      -almond*(.29*bell(upper/.005)+.064*bell((upper-.022)/.006)+.057*bell(lower/.004))
      -.045*wrinkle-.043*furrow;
    return [z,shade];
  }
  function lipArc(u){
    return .207+.0019*bell((u-.036)/.023)+.002*bell((u-.098)/.026)-.003*bell((u-.128)/.017);
  }
  function relief(x,h){
    const u=abs(x),[orbit,shadow]=h>.32&&u<.309?eyes(x,h):[0,0];
    const ala=bell((u-.063)/.029)*bell((h-.34)/.027);
    const alarFold=bell((u-.091+.56*abs(h-.34))/.009)*bell((h-.346)/.029);
    const nostril=bell((u-.049)/.017)*bell((h-.316-.17*(u-.049))/.0075);
    const nose=.051*bell(x/.066)*bell((h-.438)/.12)+.05*bell(x/.065)*bell((h-.364)/.054)
      +.034*ala-.006*nostril+.012*bell(x/.024)*bell((h-.316)/.023)-.003*alarFold;
    // The nasolabial fold curves around the mouth. A little fullness
    // beyond it and under the outer eyelid gives the face its expression.
    const cheek=bell((u-.192)/.124)*bell((h-.352)/.094);
    const fold=u-.09-.054*sin(1.66*sat((.337-h)/.175));
    const groove=bell(fold/.021)*bell((h-.251)/.093);
    const jowl=bell((u-.134+.022*sin(1.8*sat((.21-h)/.132)))/.019)*bell((h-.138)/.064);
    const dimple=bell((u-.12)/.013)*bell((h-.207)/.013);
    const lip=h-lipArc(u),line=bell(lip/(near?.0035:.009))*bell((u/.12)**4);
    const lips=.0095*bell((lip-.014)/.016)*bell((u/.108)**2)
      +.012*bell((lip+.019)/.021)*bell((u/.077)**2)
      -.003*bell((lip+.051)/.019)*bell(x/.084)-.0025*line-.004*dimple;
    const mole=bell((x-.039)/.0085)*bell((h-.113)/.0085);
    const z=orbit+nose+.051*cheek+.041*bell((u-.205)/.092)*bell((h-.197)/.115)
      -.006*groove-.005*jowl+.009*bell((fold-.039)/.048)*bell((h-.243)/.083)
      +.0028*bell((u-.019)/.015)*bell((h-.259)/.031)
      +.019*bell(x/.134)*bell((h-.236)/.077)+lips
      +.034*bell(x/.131)*bell((h-.074)/.054)+.005*mole;
    const tone=1+shadow-.53*nostril-.052*alarFold-.049*groove-.04*jowl-.143*line-.079*dimple-.28*mole
      -.05*bell((lip-.013)/.011)*bell((u/.098)**2)
      +.01*cheek-.046*bell((h-.311)/.012)*bell(x/.076)-.064*smooth((h-.53)/.114);
    return [z,tone];
  }
  // Sample the lips, nostrils and eyes at 3–5 mm spacing. Leave broad
  // intervals in the hidden crown and around the back of the head.
  const bands=[[-.049,0,0],[.072,9,3],[.154,12,3],[.207,13,4],[.251,9,3],
    [.29,5,2],[.342,12,4],[.396,7,2],[.458,13,4],[.51,13,4],[.582,10,3],
    [.663,6,2],[.863,5,3]];
  const rowsHead=[[bands[0][0]]];
  for(let i=1;i<bands.length;i++){
    const count=bands[i][near?1:2];
    for(let j=1;j<=count;j++)rowsHead.push([mix(bands[i-1][0],bands[i][0],j/count)]);
  }
  loft(near?168:56,rowsHead,(a,h)=>{
    const t=(a>PI?a-TAU:a)/PI;
    a=abs(t)<=.75?Math.asin(1.15470054*t):Math.sign(t)*PI*(1+8*(abs(t)-.75))/3;
    const [w,f,b]=skull(h),x=w*sin(a),c=cos(a);
    if(c>0)h+=(lipArc(abs(x))-.207)*bell((h-.207)/.047);
    const [depth,k]=c>0?relief(x,h):[0,.976];
    return [x,h,(b+f+(f-b)*c)*.5+depth*smooth(c*2),k];
  });
  // A rolled helix, a recessed bowl and a soft lobe share the same
  // surface, tilting out from the head towards the back of the ear.
  const rings=near?26:8;
  const earRows=Array.from({length:rings+1},(_,i)=>[(i/rings-.5)*3.08]);
  for(const s of sides){
    loft(near?32:10,earRows,(a,b)=>{
      const v=sin(b),u=cos(a)*cos(b),out=s*sin(a)*cos(b);
      const rim=bell((out-.526)/.166)*smooth((v+.84)*2.4);
      const bowl=bell((u-.133)/.43)*bell((v+.06)/.411);
      const curl=bell((u+.264-.51*v*v)/.173)*bell((v-.14)/.57);
      const tragus=bell((u-.586)/.22)*bell((v+.153)/.232);
      const relief=.011*rim-.024*bowl+.009*curl+.009*tragus;
      const width=.337+.051*out-.014*u+.007*v+relief*smooth(3*out);
      return [s*width,.309+.128*v,.001+.077*u*(1+.19*v)-.027*v,
        .946+(.036*rim-.173*bowl+.043*curl)*smooth(3*out)];
    });
    if(near){
      sweep([[s*.305,.329,.126,.019,.018],[s*.332,.429,.106,.051,.033],
        [s*.339,.53,.057,.073,.052],[s*.307,.61,.026,.074,.023]],12,.858,[s,0,0]);
    }
  }

  // Soft crown with eight raised panels, a fitted headband and a short
  // visor with a separate underside. The centre rises above the forehead.
  loft(near?56:24,[
    [.478,.331,.401,.103,.753],[.496,.365,.432,.106,.907],
    [.514,.373,.438,.107,.992],[.567,.374,.441,.109,.978],
    [.58,.37,.44,.108,.81],[.591,.393,.46,.105,.929],
    [.631,.404,.469,.104,.977],[.698,.414,.481,.095,1],
    [.781,.394,.463,.069,1],[.852,.349,.418,.048,1],
    [.901,.295,.36,.034,.996],[.941,.195,.241,.012,.991],
    [.95,.087,.141,0,.982],[.953,.016,.028,0,.97]
  ],(a,y,w,d,pitch,k)=>{
    const seam=bell(sin(a*4)/.31)*smooth((y-.567)/.124)*smooth((.957-y)/.105),c=cos(a);
    const r=1-.038*seam+.016*sin(3*a+.72);
    return [w*sin(a)*r,y+pitch*c-.016*seam-.013*sin(a)*sin(4*y)-.048*smooth((y-.709)/.244),
      -.058+d*c*r,k-.049*seam];
  });
  let prev;
  for(const [length,dy,k] of [[0,-.032,.76],[.84,-.041,.816],[.984,-.034,.933],
    [1,-.016,.993],[.959,-.004,1.032],[.723,.009,1],[0,.014,.96]]){
    const next=row(near?36:16,u=>{
      const a=(u-.5)*2.66,c=cos(a);
      return [(.355+.016*length)*sin(a),.531+.116*c-.048*length*(1-c)+dy,
        -.054+.428*c+length*(.019+.174*c*c),k];
    },false);
    if(prev)join(prev,next,false);
    prev=next;
  }
  for(let i=start;i<pos.length;i+=3){
    const x=pos[i],h=pos[i+1],z=pos[i+2];
    pos[i]=.011+x*cos(.055)+z*sin(.055);
    pos[i+1]=11.342+h-.018*z;
    pos[i+2]=.032+z*cos(.055)-x*sin(.055)+.018*h;
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('finish',new T.Uint8BufferAttribute(finish,4,true));
  geo.setIndex(idx);
  geo.rotateY(p.a).translate(p.x,p.y,p.z);
  geo.computeVertexNormals();
  const normal=Int16Array.from(geo.attributes.normal.array,v=>round(v*32767));
  geo.setAttribute('normal',new T.BufferAttribute(normal,3,true));
  geo.computeBoundingSphere();
  return geo;
}

function buildMainCourt(B,checkpoint){return assembleInStages(assembleMainCourt(B),checkpoint)}
function* assembleMainCourt(B){
  const Y = B.g(-2, 25), b = B.frame(0, 0, 0, Y);
  const PI = Math.PI, half = PI / 2, sides = [-1, 1];
  const cream = '#e4d8c1', body = '#d5c6ac', joint = '#ae9b81';
  const pale = '#f2e9d7', foot = '#907b6a', sill = '#ece2d0';
  const bronze = '#74593c', zinc = '#65716d', granite = '#b9a897';
  const glass = ['#334854', '#466272', '#415966', '#3e5363', '#607686'];
  const base = 1.19, pitch = 4.035;
  const top = n => base + n * pitch + .35;
  let seed = 105472;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const rect = (a, x, z, w, d, type) => {
    w *= .5; d *= .5;
    a.ground([[x-w,z-d],[x+w,z-d],[x+w,z+d],[x-w,z+d]], type);
  };
  const steel = (a, x, y, z, w, h, d, c = zinc) => a.box(x, y, z, w, h, d, c, 0, 'metal');
  // A covered walk must cut the foundation as well as the facade. Otherwise
  // the base courses cross the opening exactly at wheel and camera height.
  function mass(a, w, d, n, wall = body, capInset = 0, lobby = false, opening = null) {
    // Local origin is centred on the front face. Cornice casts three bands
    // of shadow, even from the high vantage point at the end of the garden.
    const h = top(n), z = -d / 2;
    const piers=opening?[[-w/2,opening.x-opening.half],[opening.x+opening.half,w/2]]:[[-w/2,w/2]];
    if(opening){
      for(const [l,r] of piers){
        a.block((l+r)/2,z,r-l,d);
        a.box((l+r)/2,(opening.head-.813)/2,z,r-l,opening.head+.813,d,wall);
      }
      a.box(0,(opening.head+h-.042)/2,z,w,h-.042-opening.head,d,wall);
    }else if(!lobby){
      a.block(0,z,w,d);
      // Continue the plinth below the falling ground at the two south ends.
      a.box(0,h/2-.701-capInset*.5,z,w,h+1.318-capInset,d,wall);
    }else{
      // Keep the actual shell around the hall. A hidden solid through
      // the atrium would occlude the steps even with a gap in collision.
      const {width:x,rear,entry,door}=hallPlan;
      a.barrier([[-w/2,-d],[w/2,-d],[w/2,0],[door,0],[door,-entry],[x,-entry],
        [x,-rear],[-x,-rear],[-x,-entry],[-door,-entry],[-door,0],[-w/2,0]]);
      const solid=(l,r,near,far,y=-.56)=>{
        const top=h-.042;
        a.box((l+r)/2,(top+y)/2,-(near+far)/2,r-l,top-y,far-near,wall);
      };
      solid(-w/2,w/2,rear,d);
      solid(-x,x,entry,rear,base+6.65);
      solid(-door,door,0,entry,4);
      for(const s of sides){
        solid(s<0?-w/2:x,s<0?-x:w/2,0,rear);
        solid(s<0?-x:door,s<0?-door:x,0,entry);
      }
    }
    for(const [l,r] of piers){
      const baseBand=(y,lip,height,color)=>{
        const u=l===-w/2?l-lip:l,v=r===w/2?r+lip:r;
        a.box((u+v)/2,y,z,v-u,height,d+2*lip,color);
      };
      baseBand(.38,.12,.93,foot);
      baseBand(.95,.16,.19,granite);
      baseBand(1.12,.12,.12,sill);
    }
    if(!lobby){
      a.box(0, h - .75, z, w + .33, .14, d + .33, joint);
      a.box(0, h - .52, z, w + .56, .21, d + .56, cream);
      a.box(0, h - .09, z, w + .62, .18, d + .62, pale);
    }
    a.box(0, h + .01, z, w - .62, .06, d - .62, '#84817a', 0, 'roof');
    for (const s of sides) {
      a.box(0, h + .2, z + (d - .26)*s/2, w, .4, .26, cream);
      a.box(s*(w - .26)/2, h + .2, z, .26, .4, d - .52, cream);
      steel(a, 0, h + .43, z + (d - .26)*s/2, w + .11, .055, .34);
      steel(a, s*(w - .26)/2, h + .43, z, .34, .055, d - .6);
    }
  }
  // Thin, flush details use the existing near mesh and disappear with
  // the rest of the close-up fittings. No new texture pages or materials.
  function panel(a,x,y,z,w,h,color,m='flat',level=2){
    const saved=forcedLOD;
    try{
      forcedLOD=level;
      a.face([[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]],color,m);
    }finally{forcedLOD=saved}
  }
  // Recesses on the south court, measured from the common plane of the
  // wall. Deep stone returns are visible from the lawn as well as below the
  // sill. The top storey has a continuous fanlight above two smaller sashes.
  function courtWindow(a,x,y,span,split,wing,south){
    const c=glass[Math.floor(rand()*glass.length)];
    const high=south?.upper,w=south?span:span*(wing?.96:.943);
    const h=south?.height??(wing?2.42:2.456),z=south?.depth??(wing?.257:.334);
    const trim=south?.color??cream,finish=south?'granite':'stone';
    const bottom=y-h/2,top=y+h/2,rail=y+h*(high?.196:.221);
    const inset=.076,half=w/2,jamb=wing?.134:.179,mullion=.443;
    const frame='#2c393d',cut='#a69884',bed='#c9baa2';
    // A single random draw per architectural bay keeps the rest of the
    // garden deterministic. Tints follow the sections of the facade.
    const lot=Math.floor(Math.abs(Math.sin(x*23.56+y*73.3))*5);
    const tint=['#44707f','#437282','#477887','#4b7e89','#456f7c'][lot];
    // Body and clerestory sit in the same rebate. A dark border and the
    // metal rails cover their ends, which removes any light leak at grazing
    // angles. The pale strip below the sill is its drip edge.
    // The back of the rebate is buried in the returns on all four
    // sides. Keep its face at the same depth and in its original tier.
    panel(a,x,y,.0635,w+.135,h+.142,'#403f3a','flat',max(w+.135,h+.142)<3.3?1:0);
    if(south){
      // The panes fill the deep rebate. Their backs never face a visitor.
      panel(a,x,(bottom+rail)/2,inset+.0095,w,rail-bottom-.016,c,'glass',0);
      panel(a,x,(top+rail)/2,inset+.0095,w,top-rail-.016,tint,'glass',0);
    }else{
      a.box(x,(bottom+rail)/2,inset,w,rail-bottom-.016,.019,c,0,'glass');
      a.box(x,(top+rail)/2,inset,w,top-rail-.016,.019,tint,0,'glass');
    }
    const lip=w+(south?.092:.327);
    a.box(x,bottom-.092,(z+.113)*.5,lip,.119,z+.128,south?'#d8c2a0':sill);
    panel(a,x,bottom-.172,z-.009,lip-.034,.041,'#9e8c78','stone',1);
    panel(a,x,bottom-.054,z+.125,lip-.011,.016,'#fff4e1','stone');
    // Sloping sill, shadowed soffit and splayed vertical jambs. Only the
    // front of each side rebate is sunlit. No duplicated coplanar faces.
    const l=x-half,r=x+half,edge=inset+.022;
    a.face([[l,bottom,edge],[l-.042,bottom-.033,z+.106],
            [r+.042,bottom-.033,z+.106],[r,bottom,edge]],'#e5d8bd');
    a.face([[l,top,edge],[r,top,edge],[r+.04,top+.039,z],[l-.04,top+.039,z]],cut);
    if(!south)a.box(x,top+.119,z*.495,w+.326,.156,z+.013,cream);
    else panel(a,x,top-.029,edge+.008,w,.065,frame,'metal',0);
    for(const s of sides){
      const x1=x+s*half,x2=x1+s*.04;
      const returns=[[x1,bottom,edge],[x1,top,edge],[x2,top+.039,z],[x2,bottom-.033,z]];
      a.face(s===1?returns.reverse():returns,bed);
      // Terminate the shallow bevel before it runs into the flanking pier.
      if(!south)a.box(x2+s*(jamb-.04)*.5,y,z*.5,jamb-.04,h+.077,z,'#ded2bd');
      panel(a,x1-s*.02,y,edge+.008,.076,h+.018,frame,'metal',1);
      panel(a,x2+s*.003,y,z+.003,.017,h+.047,'#efe5d0','stone');
    }
    if(high){
      a.box(x,rail,z*.5,w+.08,.223,z+.071,trim,0,finish);
      panel(a,x,rail-.118,z,w,.031,cut,'stone',1);
      if(split)steel(a,x,(top+rail)/2,.127,.062,top-rail,.064,frame);
    }else steel(a,x,rail,.117,w,.086,.059,frame);
    const head=high?rail-.109:top+.036;
    if(split){
      a.box(x,(bottom+head)/2,z*.5,mullion,head-bottom+.042,z,trim,0,finish);
      for(const s of sides)panel(a,x+s*(mullion+.046)*.5,(bottom+head)*.5,
        .102,.063,head-bottom,frame,'metal',1);
    }
    const width=split?(w-mullion)*.5:w, lower=high?rail-.129:rail-.048;
    for(const s of split?sides:[0]){
      const p=x+s*(w-width)*.5;
      // From the square most fanlights are screened. The shades terminate
      // above the dark lower sashes and sit behind the original steel bars.
      const draw=abs(sin(p*19.417+y*7.391+p*y*.123)),upper=high?rail+.112:rail+.043;
      if(high||draw>(south?.07:.164)){
        const ht=(top-upper)*(high?.861+.124*draw:.67+.311*draw),fan=high&&split?w*.5:width;
        const cx=x+s*(w-fan)*.5;
        panel(a,cx,top-.028-ht*.5,.095,fan-.073,ht,
          draw>.686?'#e2dbcc':'#cfcbbf','flat',1);
        panel(a,cx,top-.021-ht,.097,fan-.074,.033,'#807b6c','metal',2);
      }
      // On the upper row there is another narrow light above each pair
      // of movable leaves, below the plaster strip under the long transom.
      if(high){
        panel(a,p,lower-.256,.116,width-.046,.479,draw>.331?'#d8d5c9':'#c2bbaa','flat',1);
        panel(a,p,lower-.511,.129,width,.064,frame,'metal',1);
      }
      const sash=high?lower-.535:lower;
      if(!wing&&draw<(south?.764:.498)){
        const ht=(sash-bottom-.066)*(.591+(south?.518:.801)*draw),side=sin(p*7.19+y)>0?1:-1;
        panel(a,p+side*width*.25,sash-.019-ht*.5,.094,width*.5-.086,ht,
          draw>.21?'#b9b9ae':'#969d9b','flat',1);
        for(let j=-1;j<=1;j++)panel(a,p+side*width*.25+j*.137,sash-.023-ht*.5,.096,
          .039,ht-.031,'#a3a7a2','flat');
      }
      panel(a,p,(bottom+sash)*.5,.125,.061,sash-bottom,frame,'metal',1);
      panel(a,p+.023,(bottom+sash)*.5,.129,.013,sash-bottom,'#778082','metal');
      if(!high)panel(a,p,sash-.027,.137,width-.028,.049,frame,'metal');
      panel(a,p,bottom+.021,.131,width,.069,frame,'metal',1);
      panel(a,p,bottom+.057,.134,width-.038,.015,'#989e98','metal');
    }
  }
  // team-main-2026-facade: nine pairs between narrow end lights. The
  // horizontal stone courses stop at the band below the sixth floor.
  // Above it the single pale wall runs between all eleven transoms.
  function southElevation(a,w,d){
    const dx=(w-1.16)/11,band=20.31,attic=24.48;
    const lower={height:2.224,depth:.216,color:'#c9b195'};
    const upper={height:2.942,depth:.241,color:'#ceb699',upper:true};
    const wall=(l,r,y0,y1,plane)=>{
      panel(a,(l+r)/2,(y0+y1)/2,plane.depth,r-l,y1-y0,plane.color,'granite',0);
    };
    // Return each joint onto both sides of the projecting pier. The UVs
    // keep the narrow joints visible from a distance without extra ledges.
    const uv=[[0,0],[1,0],[1,1],[0,1]],stones=['#dfceb5','#e0cdb2','#e4d2ba','#e1ceb4'];
    function pier(l,r,k){
      const depth=.431,back=lower.depth,step=(band-1.17)/30;
      const outline=[[l,k===0?0:back],[l,depth],[r,depth],[r,k===11?0:back]];
      for(let i=0;i<30;i++){
        const y=1.17+i*step,color=stones[(k*7+i*3+floor(i/3))%4];
        for(let j=0;j<3;j++){
          const [x,z]=outline[j],[u,v]=outline[j+1];
          polygonFace([[x,y,z],[u,y,v],[u,y+step,v],[x,y+step,z]].map(p=>a.wp(p)),color,'ashlar',uv);
        }
      }
      wall(l,r,band,attic,upper);
    }
    let left=-w/2;
    for(let k=-5;k<=5;k++){
      const single=abs(k)===5,x=k*dx-(single?Math.sign(k)*.457:0);
      const span=single?1.257:2.79,l=x-span/2-.04,r=x+span/2+.04;
      pier(left,l,k+5);
      left=r;
      // Keep the porch openings and consume exactly one tint per window
      // in the original west-to-east, bottom-to-top order.
      const first=abs(k)<=2?2:0;
      let y0=first?8.04:1.17;
      for(let j=first;j<6;j++){
        const face=j===5?upper:lower,y=j===5?22.58:3.64+3.77*j;
        const bottom=y-face.height/2,top=y+face.height/2;
        wall(l,r,y0,bottom-.033,face);
        courtWindow(a,x,y,span,!single,false,face);
        y0=top+.039;
        if(j===4){
          wall(l,r,y0,band,face);
          y0=band;
        }
      }
      wall(l,r,y0,attic,upper);
    }
    pier(left,w/2,11);
    for(const s of sides){
      const x=s*w/2,z=upper.depth;
      const side=[[x,band,z],[x,band,0],[x,attic,0],[x,attic,z]];
      a.face(s<0?side.reverse():side,upper.color,'granite');
    }
    // Two restrained horizontal bands frame a deep plain frieze. The
    // existing roof and both rain collectors remain at their old levels.
    const roof=top(6)+.4;
    a.box(0,band+.055,.221,w+.046,.119,.487,'#9d856d',0,'granite');
    a.box(0,band+.181,.226,w+.133,.143,.529,'#e2cdb0',0,'granite');
    a.box(0,band+.485,.15,w+.059,.476,.342,'#d6bea1',0,'granite');
    a.box(0,band+.726,.182,w+.107,.072,.413,'#ead9bd',0,'granite');
    a.box(0,(roof+attic)/2,.161,w,roof-attic,.351,'#bca58a',0,'granite');
    const course=(y,h,lip,color)=>a.box(0,y,(.364-d)/2,w+2*lip,h,d+.364+2*lip,color,0,'granite');
    course(attic+.036,.113,.06,'#dfc8a8');
    course(roof-.391,.105,.063,'#8c775f');
    course(roof-.302,.099,.083,'#dfc6a6');
    course(roof-.119,.277,.117,'#c9b497');
  }
  // The less prominent rear and side windows retain a simpler surround.
  function windowBay(a,x,y,w,h,split,detail){
    const c=glass[Math.floor(rand()*glass.length)],yy=y+h*.226;
    a.box(x,y,.049,w+.153,h+.137,.111,'#534c44');
    a.box(x,y,.093,w,h,.049,c,0,'glass');
    if(split)a.box(x,y,.162,.408,h+.149,.287,cream);
    if(detail){
      steel(a,x,yy,.137,w,.081,.049,'#524e48');
      const hash=Math.abs(Math.sin(x*14.3+y*77.33));
      if(hash>.61){
        const ht=h*(.232+hash*.029);
        a.box(x,y+h*.5-ht*.5,.127,w-.074,ht,.006,hash>.825?'#849399':'#829194',0,'flat');
      }
      for(const s of sides){
        a.box(x+(w+.161)*.5*s,y,.139,.141,h+.154,.261,'#e7d9be');
        steel(a,x+s*(w/2-.028),y,.145,.058,h,.059,'#524e48');
      }
      a.box(x,y+h/2+.119,.152,w+.295,.172,.249,cream);
    }
    a.box(x,y-h/2-.095,.157,w+.324,.108,.347,sill);
  }
  // Secondary side walls only. The two decorated shoulders, links and
  // both public frontages have their own openings below.
  function facade(a,w,n,count,detail,opts={}){
    const dx=(w-2*(opts.margin??1.05))/count,split=dx>=3.77;
    const pane=min(split?3.66:2.1,dx*(split?.736:.59)),h=top(n);
    for(let k=0;k<count;k++){
      const x=(k-(count-1)/2)*dx;
      const first=abs(x-(opts.doorAt||0))<(opts.door||0)?1:0;
      for(let j=first;j<n;j++)windowBay(a,x,base+(j+.495)*pitch,pane,2.39,split,detail);
      if(detail&&k){
        const post=x-dx/2,high=h-.85;
        a.box(post,(high+1.17)*.5,.158,.43,high-1.17,.34,'#ddcfb7');
        a.box(post,high-.12,.246,.56,.22,.29,sill);
      }
    }
    if(detail)for(const s of sides)a.box(s*(w/2-.41),(h+.4)/2,.093,.74,h-1.92,.21,cream);
  }
  function vents(a, w, d, n, count) {
    const y = top(n);
    for (let j=0;j<count;j++) {
      const x = w * ((j+.5)/count-.5), z = -d*(.54+rand()*.15);
      const ht = .65+rand()*.38;
      a.box(x,y+.1,z,1.5,.18,1.25,'#afa58e');
      steel(a,x,y+ht/2+.16,z,1.1,ht,.85,'#8e9089');
      steel(a,x,y+ht+.16,z,1.25,.085,.96,'#d5d0c1');
      for(let k=0;k<3;k++) steel(a,x,y+ht+.024-k*.127,z+.435,.88,.055,.052,'#555d5e');
    }
  }
  // Wing entrances share the smaller bronze-and-glass door module.
  function door(a, x, w = 2.6, rise = base, h = 3.43) {
    const y = rise + h/2;
    a.block(x,.248,w+.24,.556);
    a.box(x,y,.164,w+.29,h+.13,.354,'#67543f');
    a.box(x,y,.351,w,h,.066,'#435961',0,'glass');
    for (const t of [-1,0,1]) steel(a,x+t*w*.49,y,.4,.1,h,.089,bronze);
    for (const topY of [.04,.18,h-.82,h-.075]) steel(a,x,rise+topY,.403,w,.113,.091,'#937447');
    for (const t of sides) {
      const xh=x+t*.2;
      a.rod([xh,rise+.72,.55],[xh,rise+1.74,.55],.035,'#d1ae6d',8);
      for (const dy of [.8,1.65]) a.rod([xh,rise+dy,.407],[xh,rise+dy,.56],.031,'#d1ae6d',8);
    }
  }
  function staircase(a, z, w, stairs, stepDepth, delta = .17, spread = .16, cutStone=false) {
    for (let i=0;i<stairs;i++) {
      const yy = delta*(stairs-i), zz = z+(i+.5)*stepDepth;
      const wi = w+i*spread;
      if(cutStone){
        // A whole slab runs from tread to riser. The bedding just below
        // it closes the joints and holds the silhouette beyond detail LOD.
        const count=i%2?20:19,pitch=wi/count;
        a.box(0,(yy-.152)/2,zz-.007,wi-.014,yy+.132,stepDepth+.002,'#918477',0,'granite');
        for(let j=0;j<count;j++){
          const c=['#c2b4a7','#baaea2','#bfb1a4','#c7b9ac'][(i*3+j)%4],x=(j+.5-count*.5)*pitch;
          a.box(x,yy-(delta-.011)/2,zz,pitch-.008,delta-.011,stepDepth,c,0,'granite');
        }
        // The bevel catches the sun, with a narrow shadow beneath it.
        // Follow the front edge exactly without adding a walkable lip.
        const x=wi/2-.005,front=zz+stepDepth*.5;
        const edge=(y,d)=>[x,yy-y,front+d],left=(y,d)=>[-x,yy-y,front+d];
        a.face([left(0,0),left(.019,.021),edge(.019,.021),edge(0,0)],'#d9cdbe','granite');
        a.face([left(.019,.021),left(.059,.021),edge(.059,.021),edge(.019,.021)],'#c9b9a7','granite');
        a.face([left(.059,.021),left(.064,0),edge(.064,0),edge(.059,.021)],'#847466','granite');
        for(const s of sides){
          const p=s<0?left:edge;
          a.face([p(0,0),p(.019,.021),p(.059,.021),p(.064,0)],granite,'granite')
        }
      }else{
        a.box(0, (yy-.14)/2, zz, wi, yy+.14, stepDepth, i%2 ? granite : '#c2b4a6');
        a.box(0, yy-.046, zz+stepDepth/2, wi+.02, .085, .055, '#dfd3c0');
      }
      a.step(0,zz,wi,stepDepth+.004,yy);
    }
  }
  function col(a,x,z,bot,t,h) {
    a.box(x,(bot+h)/2,z,t,h-bot-.037,t,'#e5dac5',0,'granite');
    for (const [y,w,ht,c] of [[bot+.15,t+.29,.3,foot],[bot+.41,t+.18,.23,granite],
       [bot+.61,t+.13,.15,sill],[h-.34,t+.11,.14,sill],[h-.15,t+.28,.29,cream]]) {
      a.box(x,y,z,w,ht,w,c);
    }
    a.block(x,z,t+.18,t+.18);
  }
  // The east wing retains the octagonal ceiling fitting. Use it on the
  // main porch as a period detail, under the original ceiling light points.
  function octagon(a,z,y,r){
    const point=(i,ratio,h)=>[sin(PI*(i+.5)/4)*r*ratio,y+h*r,z+cos(PI*(i+.5)/4)*r*ratio];
    const rim='#684739';
    for(let i=0;i<8;i++){
      const p=point(i,1,0),q=point(i+1,1,0),u=point(i,.386,-.528),v=point(i+1,.386,-.528);
      a.face([p,q,v,u],'#ffecc9','lit');
      a.beam(p,u,.032,.028,rim,'wood');
      a.beam(p,q,.039,.041,rim,'wood');
      a.beam(u,v,.031,.029,rim,'wood');
      // Small dark finials on the sloping glass, set just below each facet.
      const trim=(t,s)=>p.map((val,k)=>val*(1-t)*(.5-s)+q[k]*(1-t)*(.5+s)+
        u[k]*t*(.5-s)+t*v[k]*(.5+s)-(k===1?.004:0));
      a.face([trim(.944,0),trim(.768,-.064),trim(.632,0),trim(.768,.064)],rim,'metal');
      for(const s of sides)a.face([trim(.902,0),trim(.823,s*.183),trim(.724,s*.196)],rim,'metal');
    }
    a.face(Array.from({length:8},(_,i)=>point(i,.386,-.528)),'#fff6e5','lit');
  }
  // Adjacent fixed leaves share one aperture instead of an independently
  // lit room in every strip of glass. Keep the lobby UVs in whole bytes.
  function hallPane(a,w,low,high,z,origin,color){
    const pane=[[-w/2,low,z],[w/2,low,z],[w/2,high,z],[-w/2,high,z]];
    polygonFace(pane.map(p=>a.wp(p)),color,'glass',
      pane.map(([x,y])=>[round((x+origin+2)*64),round(y*64)]));
  }
  // A turned handle, dark collars and a polished grip like those in the
  // east wing's conservation photographs.
  function timberLeaf(a,w,h,handleSide,light=false,origin=null){
    const wood=light?'#a94c30':'#904329', glaze=light?'#455962':'#344a51';
    const x=handleSide*(w/2-.078);
    a.box(0,h/2,0,w-.016,h,.117,wood,0,'wood');
    const low=light?.127:.793, high=h-.132;
    if(origin==null)a.box(0,(low+high)/2,.064,w-.199,high-low,.023,glaze,0,'glass');
    else hallPane(a,w-.199,low,high,.076,origin,glaze);
    for(const s of sides){
      const edge=(w-.178)*s/2;
      a.box(edge,(low+high)/2,.079,.025,high-low,.039,'#5b291c',0,'wood');
    }
    const lights=light?4:3;
    for(let j=1;j<lights;j++){
      const y=low+j*(high-low)/lights;
      a.box(0,y,.077,w-.189,.095,.062,wood,0,'wood');
      panel(a,0,y+.036,.111,w-.198,.012,light?'#d07852':'#ac694c','wood');
    }
    if(!light){
      // Recessed lower panel, with the bevel cut in four mitred pieces.
      // No hidden solid behind it or coplanar overlays on the glazing.
      panel(a,0,.406,.064,w-.161,.534,'#57271a','wood');
      panel(a,0,.406,.103,w-.286,.398,'#9a5130','wood');
      const old=forcedLOD;
      try{
        forcedLOD=2;
        for(const s of sides){
          const x=s*(w/2-.097),inner=x-s*.046;
          a.face([[x,.157,.069],[x,.655,.069],[inner,.605,.103],[inner,.207,.103]],'#894327','wood');
          const y=.406+.249*s,t=y-.05*s;
          a.face([[-x,y,.069],[x,y,.069],[inner,t,.103],[-inner,t,.103]],s>0?'#c58154':'#753421','wood');
        }
      }finally{forcedLOD=old}
      panel(a,0,.109,.064,w-.063,.043,'#ad8351','metal');
      for(const y of [low,high])panel(a,0,y,.081,w-.195,.037,'#5f2717','wood');
    }
    const iron=light?'#645349':'#967346',mid=1.268,turned=!light&&origin==null;
    if(!light){
      panel(a,x,mid,.068,.077,1.081,'#60321e','wood');
      panel(a,x,mid,.074,.053,1.032,'#8a6538','metal');
      panel(a,x+.02,mid,.078,.009,.929,'#dfba77','metal');
    }
    a.rod([x,mid-.321,.194],[x,mid+.321,.194],.03,light?'#b94d2a':'#cfa56c',8,light?'wood':'bronze');
    for(const s of sides){
      const y=mid+s*.437;
      a.rod([x,y,.059],[x,y,.195],.026,iron);
      a.rod([x,mid+s*.293,.194],[x,mid+s*.538,.194],.036,turned?'#785330':iron);
      a.rod([x,y-s*.043,.194],[x,y+s*.035,.194],.046,light?'#938076':'#cfa977',8,'bronze');
      if(turned){
        // Short collars on the four leaves that turn into the passage.
        // Each still uses the shared rod template and the same radius.
        a.rod([x,mid+s*.294,.194],[x,mid+s*.324,.194],.043,'#d3b17e',8,'bronze');
        a.rod([x,mid+s*.507,.194],[x,mid+s*.544,.194],.041,'#b7935f',8,'bronze');
      }
      a.box(x,y,.079,.087,.129,.046,iron,0,'metal');
      panel(a,-handleSide*(w/2-.042),mid+s*.869,.061,.042,.156,iron,'metal');
    }
  }
  // Two different heights of fanlight, separated by a pale stone course.
  // All five openings share the datum, including the outer notice bays.
  function porchTransoms(a,bay){
    const red='#672f22',trim='#934c32';
    // Treat both rows above each door as one pane group. Behind the centre
    // entrance is the lit hall, behind the flanking notice cases dimmer rooms.
    const tint=['#334854','#466272','#547183'][Math.abs(bay)];
    a.box(0,5.37,.359,3.353,2.902,.347,'#cdb89c');
    for(const [base,head] of [[4.44,5.913],[6.19,6.778]]){
      const y=(base+head)/2,h=head-base;
      a.box(0,y,.559,3.269,h,.136,red,0,'wood');
      // These look into the high single-volume entrance. Repeating a
      // full lobby above each door would suggest a second floor.
      panel(a,0,y,.662,3.104,h-.096,tint,'glass',0);
      for(let i=-3;i<=3;i++)a.box(i*.39,y,.673,.054,h-.041,.079,red,0,'wood');
      if(h>1)a.box(0,y+.118,.691,3.18,.082,.089,red,0,'wood');
      for(const v of [base,head])a.box(0,v,.678,3.237,.077,.118,trim,0,'wood');
    }
    for(const [y,h] of [[4.206,.396],[6.055,.203]]){
      a.box(0,y,.575,3.349,h,.313,sill,0,'granite');
      a.box(0,y-h*.49,.698,3.362,.038,.127,'#a38e74',0,'granite');
    }
  }
  function mainDoor(a,center) {
    const dye='#723623',edge='#a15d39',w=.79;
    for(const s of sides) {
      a.box(s*1.588,4.004,.467,.212,5.641,.313,dye,0,'wood');
      a.box(s*1.575,3.026,.659,.112,3.654,.081,edge,0,'wood');
    }
    a.box(0,3.96,.648,3.209,.101,.162,dye,0,'wood');
    if(center){
      // The inner pair folds into the hall. Keep the floor flush
      // across the gap between the threshold and the inlaid tiles.
      a.box(0,3.877,-1.74,1.63,.095,.091,'#594232',0,'wood');
      a.box(0,1.142,-.913,1.734,.096,1.758,'#776554');
      a.step(0,-.838,1.739,1.688,base);
      a.box(0,base+.006,-.717,1.357,.012,1.417,'#584f47',0,'flat');
      for(let j=0;j<18;j++){
        const z=-.076-j*.073;
        a.face([[-.657,1.205,z],[.657,1.205,z],[.657,1.205,z+.01],[-.657,1.205,z+.01]],'#756858','flat');
      }
      a.box(0,3.963,-.716,1.733,.083,2.733,'#6a594b');
      a.box(0,3.912,-.766,.421,.026,.305,'#f6deb8',0,'lit');
      a.light(0,3.804,-.766,.561,'#ffdda8');
      for(const s of sides){
        timberLeaf(a.frame(.86*s,-1.86,-s*half,base+.022).frame(-s*w*.5,0),w,2.735,-s);
        a.block(.756*s,-2.146,.242,1.035);
        // The short vestibule is visible from both directions. Dress
        // the sides without narrowing the passage between the handles.
        a.box(s*.841,2.56,-.6055,.101,2.751,2.497,'#956145',0,'wood');
        const jamb=a.frame(s*.79,-.606,-s*half);
        for(const t of sides){
          panel(jamb,0,2.56+t*1.221,.006,2.477,.088,'#75442c','wood');
          panel(jamb,.73*t,2.56,.008,.079,2.36,'#75442c','wood');
          panel(jamb,.688*t,2.56,.012,.011,2.36,'#bf8458','wood');
        }
        panel(jamb,0,1.252,.007,2.451,.091,bronze,'metal');
        const angle=-s*1.515;
        const leaf=a.frame(s*w,.585,angle,base+.022).frame(-s*w*.5,0);
        timberLeaf(leaf,w,2.735,-s);
      }
    }
    for(const s of sides){
      for(const u of center?[1.5]:[.5,1.5]){
        const x=u*w*s;
        timberLeaf(a.frame(x,.589,0,base+.022),w,2.735,u<1?s:-s,false,x);
      }
    }
    a.box(0,base+.016,.717,3.188,.034,.261,'#a58157',0,'metal');
  }
  function noticeWindow(a,s){
    a.box(0,4.016,.175,3.894,5.697,.363,'#c9b89e');
    a.box(0,base+.341,.36,3.368,.668,.161,foot);
    a.box(0,base+.728,.37,3.322,.102,.26,granite);
    a.box(0,3.052,.397,2.879,2.08,.158,'#69503d',0,'wood');
    // Timber runners and a slim metal catch on the sliding notice cases.
    // The paper layouts are suggested; no invented announcements.
    for(const v of sides){
      a.box(0,3.043+v*.966,.514,2.882,.069,.136,'#7b4930',0,'wood');
      panel(a,0,3.044+v*.943,.585,2.841,.016,'#c3a575','metal');
      a.box(v*1.414,3.043,.517,.077,1.989,.117,'#774e34',0,'wood');
      a.box(v*.464,3.043,.523,.06,1.891,.112,'#65422b',0,'wood');
      panel(a,v*.453,3.043,.582,.011,1.876,'#b98b51','metal');
    }
    a.box(s*.464,2.845,.599,.082,.163,.042,bronze,0,'metal');
    panel(a,s*.464,2.85,.622,.022,.058,'#372c21','metal');
    for(const k of [-1,0,1]){
      const x=k*.928;
      a.box(x,3.043,.491,.863,1.866,.068,k*s===-1?'#364049':'#566468',0,'glass');
      if(k===s)continue;
      const count=k===0?2:1;
      for(let j=0;j<count;j++){
        const y=3.128+(.5*(count-1)-j)*.783,ink=k?'#9b412e':'#405566';
        const w=k?.589:.656,h=k?.846:.708;
        panel(a,x+.013,y-.018,.529,w+.016,h+.014,'#302c27');
        panel(a,x,y,.534,w,h,j?'#e2d8b3':'#f2ebd8');
        const head=y+h/2;
        panel(a,x,head-.098,.538,w*.69,.039,ink);
        panel(a,x,head-.145,.538,w-.093,.01,ink);
        for(let i=0;i<(k?8:6);i++){
          const width=w-(i%3===2?.283:.128+.015*(i+j));
          panel(a,x+(width-w)/2+.057,head-.205-.057*i,.538,width,.014,'#888178');
        }
        panel(a,x+w*.239,y-.367*h,.538,.174,.015,'#7e7668');
        for(const v of sides)panel(a,x+v*(w/2-.042),head-.034,.542,.041,.029,'#c3a16c','metal');
      }
    }
    a.box(0,2.02,.465,3.049,.117,.289,sill);
  }
  // The six south piers are clad in pale courses. The joints return
  // around the corners. Two crossed blocks leave the four arrises free
  // for a real diagonal face to catch the sun from the side.
  function porchPier(a,x,k){
    const z=4.11,low=base+.6,high=6.75,course=(high-low)/8;
    const stone=['#e0cfb5','#ddc9aa','#e4d2b4','#e1cdb0'];
    a.block(x,z,.96,.96);
    a.box(x,base+.212,z,.96,.424,.96,'#aa9481',0,'granite');
    a.box(x,base+.471,z,.915,.094,.915,'#c2af97',0,'granite');
    a.box(x,base+.559,z,.862,.082,.862,sill,0,'granite');
    a.box(x,(low+high)/2,z,.759,high-low,.759,'#a18c73',0,'granite');
    for(let j=0;j<8;j++){
      const y=low+(j+.5)*course,c=stone[(3*j+k)%4];
      a.box(x,y,z,.751,course-.012,.794,c,0,'granite');
      a.box(x,y,z,.794,course-.012,.751,c,0,'granite');
    }
    for(const s of sides)for(const t of sides){
      const l=x+s*.3755,r=x+s*.397,u=z+t*.397,v=z+t*.3755;
      a.face([[l,low,u],[r,low,v],[r,high,v],[l,high,u]],'#e8d9bf','granite');
    }
    a.box(x,6.806,z,.869,.112,.869,'#efdec3',0,'granite');
  }
  // Four milk-glass sconces with spun copper hoods. Leave the centre of
  // each diffuser uninterrupted. The light anchors also drive the existing
  // night spill in the local coordinates of the porch.
  function porchLamp(a,x){
    const y=4.298,z=4.672;
    a.box(x,y,4.565,.494,1.354,.135,'#59402f',0,'bronze');
    a.cyl(x,y,z,.227,.227,1.148,'#fff3df',10,'lit');
    a.oval(x,y+.594,z,.233,.171,.233,'#956042','bronze');
    for(const s of sides){
      a.box(x+s*.228,y,4.673,.022,1.146,.231,'#895936',0,'bronze');
      a.cyl(x,y+s*.593,z,.251,.251,.071,'#754734',10,'bronze');
      a.cyl(x,y+s*.553,z,.242,.242,.016,'#c39159',10,'bronze');
    }
    a.cyl(x,y-.675,z,.213,.213,.096,'#5f3e31',10,'bronze');
    a.cyl(x,y-.729,z,.167,.167,.022,'#a47648',10,'bronze');
    a.light(x,y,4.947,1.474,'#ffd699');
  }
  function portico(a) {
    const porch=4.92,ww=23.92,cover=21.82;
    if(typeof uniforms!=='undefined'&&uniforms.uHallRoof){
      uniforms.uHallRoof.value.set(a.x,a.y+7.019,a.z,hallPlan.rear);
      uniforms.uHallAxis.value.set(a.c,a.s,cover/2,porch+.8);
    }
    // Match the joints on the landing to the top flight without raising
    // the threshold. The substrate remains in place at long range.
    a.box(0,.524,porch/2-.017,ww-.033,1.308,porch+.034,'#938577',0,'granite');
    const slab=(ww-.033)/19,row=porch/5;
    for(let i=-9;i<=9;i++)for(let j=0;j<5;j++){
      const c=['#cbbdad','#c9baab','#cebfaf','#c5b8a9'][(i*3+j+27)%4];
      a.box(i*slab,base-.033,(j+.5)*row,slab-.009,.066,row-.009,c,0,'granite');
    }
    for(const z of [1.12,4.61])steel(a,0,base+.001,z,23.74,.009,.053,'#8e7a60');
    a.step(0,porch/2,ww,porch,base);
    staircase(a,porch,ww+.03,7,.419,.17,.16,true);
    for(let i=0;i<7;i++)steel(a,0,base-i*.17+.001,porch+.35+i*.419,ww-.1+i*.16,.009,.038,'#857568');
    for(const s of sides) {
      a.box(s*11.916,.7,2.51,.525,1.51,5.02,foot);
      a.box(s*11.916,1.458,2.51,.62,.115,5.07,sill);
      a.block(s*11.916,2.51,.49,5.02);
      const x = s*11.25;
      const postRise=z=>base+1-(z+.121)*(base/3.157);
      a.rod([x,postRise(-.121),porch-.121],[x,postRise(3.036),porch+3.036],.046,bronze);
      for(let m=0;m<=3;m++) {
        const run=-.077+.977*m,z=porch+run,y=base-max(0,floor(run/.419))*.17;
        a.rod([x,y,z],[x,postRise(run),z],.033,bronze);
        a.cyl(x,y+.031,z,.078,.095,.061,'#ab9569',8,'metal');
      }
      a.block(x,porch+1.478,.11,3.15);
    }
    // Cleared down the middle. The snow stops where the cornice cuts
    // off the sky and returns along both exposed cheeks of the stair.
    courtPowder(B,a,'主楼门廊',50198,57,(strip,ridge,r)=>{
      for(const s of sides){
        ridge(a,s*11.935,1.5155,2.591,.581,4.883,.101);
        for(let j=2;j<7;j++){
          const x=s*(10.724+.164*j-.574*r()),y=base-.17*j,z=porch+.419*j;
          ridge(a,x,y,z+.182,.304,.812+1.047*r(),.069+.061*r(),half);
          if(j>3)ridge(a,x-s*(.892+.392*r()),y,z+.108,.167,.42+.747*r(),.048+.037*r(),half);
        }
        ridge(a,s*11.671,0,8.067,.62,2.16,.143+.087*r(),half);
        ridge(a,s*10.826,0,8.235,.39,1.236,.122,half);
        // Slim standing ridge on the bright upper return and the
        // exposed side of the pierced parapet, clear of its openings.
        ridge(a,s*10.388,8.8765,2.657,.347,4.716,.081);
        for(let j=0;j<3;j++)
          ridge(a,s*(1.78+j*3.488),8.8765,5.283,.351,3.671,.062+.029*r(),half);
      }
    });
    // The two open leaves angle in. Follow their handles around the edges
    // of the passage so a visitor can cross the sill and walk back out.
    for(const s of sides)a.barrier([[s*.529,-.233],[s*10.55,-.233],[s*10.55,.81],
      [s*.713,.81],[s*.671,.183],[s*.529,.072]]);
    // Three four-leaf entrances, with two recessed notice windows.
    // Keep the full-width slab, step volumes and original column grid.
    for(let k=-2;k<=2;k++) {
      const q=a.frame(k*4.018,0);
      if(Math.abs(k)<2)mainDoor(q,k===0);
      else noticeWindow(q,k<0?-1:1);
      porchTransoms(q,k);
      // From the square, a narrow band of daylight separates the two
      // stone beams. It is open through to the recessed timber fanlights.
      q.box(0,5.706,4.101,3.249,.327,.631,'#dfc9a8',0,'granite');
      q.box(0,5.559,4.437,3.232,.034,.086,'#b19a7b',0,'granite');
      q.box(0,6.603,4.104,3.249,.505,.727,'#d5c09e',0,'granite');
      q.box(0,6.818,2.55,1.052,.125,1.045,'#b6a592');
      octagon(q,2.55,6.772,.457);
      q.light(0,6.489,2.55,1.306,'#ffd29a');
    }
    for(let k=0;k<=5;k++) {
      const x=(k-2.5)*4.018;
      porchPier(a,x,k);
      a.box(x,4.032,.525,.806,5.724,.531,cream);
      a.box(x,base+.236,.581,.926,.462,.587,granite);
      if(k>0&&k<5)porchLamp(a,x);
      if(k===0 || k===5) {
        a.box(x,base+1.6,4.544,.597,1.393,.091,'#674b31',0,'metal');
        a.box(x,base+1.6,4.607,.549,1.348,.048,'#c7a268',0,'metal');
        for(const end of sides){
          panel(a,x+.244*end,base+1.6,4.635,.009,1.282,bronze,'metal');
          panel(a,x,base+1.6+.641*end,4.635,.497,.009,bronze,'metal');
          for(const v of sides)panel(a,x+.211*v,base+1.6+.598*end,4.639,.028,.028,'#77562c','metal');
        }
        a.sign(x,base+1.903,4.662,.403,.435,'主','#462f1f',null,0,'kai');
        a.sign(x,base+1.329,4.662,.403,.435,'楼','#462f1f',null,0,'kai');
      }
    }
    // The ledge barely clears the outer column capitals in the frontal
    // photograph. The marble landing remains wider than the roof above.
    for(const [y,w,d,ht,c] of [[7.019,21.192,5.23,.334,cream],[7.253,21.364,5.478,.134,joint],
      [7.557,21.452,5.601,.479,'#d6c7af'],[7.857,21.679,5.741,.154,pale],[7.985,cover,5.898,.118,sill]]){
      a.box(0,y,d/2-.136,w,ht,d-.086*(y-7.019),c,0,'granite');
    }
    a.box(0,7.441,5.459,21.524,.059,.144,'#b8aa90',0,'granite');
    a.box(0,7.683,5.46,21.608,.069,.195,'#ecdfc6',0,'granite');
    // The projecting drip throws a narrow shadow. Five stone courses
    // on the underside follow the rhythm of the actual light fittings.
    a.box(0,7.162,5.163,21.36,.102,.362,'#947b64',0,'granite');
    a.box(0,7.284,5.28,21.594,.119,.388,'#efddbb',0,'granite');
    a.box(0,7.791,5.59,21.713,.099,.183,'#a18b70',0,'granite');
    a.box(0,7.947,5.73,21.874,.112,.206,'#f3e4c8',0,'granite');
    for(let j=-2;j<=2;j++){
      const x=4.018*j;
      for(const s of sides){
        a.box(x+s*1.642,6.792,2.647,.124,.136,3.88,'#d3bfa6',0,'granite');
        a.box(x,6.799,2.647+s*1.866,3.173,.121,.138,'#d3bfa6',0,'granite');
      }
    }
    // Slightly recessed joints break up the stone soffit at walking height.
    for(let i=-10;i<=10;i++)a.box(i*1.0045,6.85,2.781,.012,.009,4.603,'#a99c87',0,'granite');
    for(let z of [1.02,2.005,3.078,4.109])a.box(0,6.851,z,21.155,.008,.014,'#978b7c',0,'granite');
    a.box(0,8.065,2.718,21.27,.088,5.257,'#945841',0,'roof');
    // Paired skylights and the two covered vents are visible from the library.
    for(const s of sides) {
      const x=4.17*s;
      a.box(x,8.21,1.27,3.71,.27,1.71,'#d1c7b7');
      a.box(x,8.381,1.27,3.44,.088,1.46,'#839fa9',0,'glass');
      for(let k=-1;k<=1;k++)steel(a,x+k*.857,8.445,1.27,.045,.055,1.463,'#cfcbc3');
      const cap=s*8.403;
      a.box(cap,8.57,1.846,2.98,.94,1.95,'#7c4134',0,'roof');
      a.box(cap,9.066,1.846,3.127,.104,2.083,'#975747',0,'roof');
      for(let k=0;k<5;k++)steel(a,cap,8.319+k*.138,2.853,2.548,.068,.094,'#552f28');
    }
    // Low pierced stone parapet seen against the red covers in BC02.
    // Its gaps are real openings, including the side returns.
    const run=(f,span,count)=>{
      f.box(0,8.204,0,span,.212,.333,'#cfbfa6');
      f.box(0,8.719,0,span,.161,.331,cream);
      f.box(0,8.835,0,span+.114,.083,.382,pale);
      for(let j=0;j<=count;j++){
        const x=(j/count-.5)*(span-.285);
        f.box(x,8.429,0,.236,.273,.279,'#dfd2bb');
        f.box(x,8.599,0,.333,.108,.292,sill);
        if(count<10)continue;
        // In the survey close-up the short stone posts have paired
        // carved scrolls. Fold each strip into a dark and a pale side.
        const old=forcedLOD;
        try{
          forcedLOD=2;
          for(const s of sides){
            const line=[[.014,.102],[.102,.033],[.052,-.008],[.108,-.073],[.079,-.104],[.031,-.077]];
            for(let k=1;k<line.length;k++){
              const [u,v]=line[k-1],[w,h]=line[k],l=hypot(w-u,h-v);
              const at=(a,b,t)=>[x+s*(a+(h-v)*t/l),8.429+b-(w-u)*t/l,.145+(t===0?.019:0)];
              for(const d of [-.012,.012]){
                const relief=[at(u,v,d),at(w,h,d),at(w,h,0),at(u,v,0)];
                f.face(d*s>0?relief:relief.reverse(),d<0?'#b39a7a':'#f1e5ce','granite');
              }
            }
          }
        }finally{forcedLOD=old}
      }
    };
    run(a.frame(0,5.253),21.068,22);
    for(const s of sides)run(a.frame(s*10.39,2.638,-s*half),4.961,5);
  }
  function sideEntry(a, label) {
    a.box(0,.551,1.34,7.6,1.28,2.68,granite);
    a.step(0,1.34,7.6,2.68,base);
    staircase(a,2.68,7.6,7,.365,.17,.081);
    for(const s of sides) col(a,s*2.95,2.17,base,.49,5.06);
    a.box(0,5.05,1.36,8.04,.4,3.14,cream);
    a.box(0,5.3,1.37,8.22,.14,3.28,pale);
    a.sign(0,5.048,2.949,4.52,.439,label,'#754628',null,0,'kai');
    a.light(0,4.66,2.3,1.3);
    door(a,0,3.16);
  }
  function staffEntrance(a) {
    staircase(a,1.466,4.31,7,.353,.17,.087);
    a.box(0,.55,.733,4.299,1.28,1.466,granite);
    a.step(0,.733,4.3,1.466,base);
    a.box(0,4.973,1,4.678,.233,2.12,cream);
    a.box(0,5.109,1,4.79,.094,2.249,sill);
    for(const t of sides) col(a,1.77*t,1.062,base,.225,4.872);
    door(a,0,2.445);
    a.light(0,4.761,1.103,1.154);
  }
  const front=b.frame(-1.86,19.19,.0091);
  // Front widths follow the archived elevation and the 2025 aerial.
  // A 46 m central section rises above the two shoulders and two wings.
  mass(front,45.36,13.82,6,body,0,true);
  southElevation(front,45.36,13.82);
  facade(front.frame(0,-13.82,PI),45.36,6,11,0);
  for(const s of sides) {
    facade(front.frame(22.68*s,-9.75,s*half),7.68,6,2,0);
    // The narrow pale pair outside the five central bays are rain pipes.
    // The stone piers below the string course are in southElevation().
    const x=10.079*s;
    front.continuous(()=>front.cyl(x,16.516,.573,.096,.096,16.893,'#e9d4af',10,'metal'));
    for(const h of [8.694,11.426,14.153,16.865,19.61,22.337,24.746]){
      front.cyl(x,h,.573,.113,.113,.082,'#bfad8e',10,'metal');
      steel(front,x,h,.386,.295,.062,.245,'#a69473');
    }
    front.box(x,25.074,.475,.255,.411,.361,'#decbac',0,'metal');
    front.box(x,25.241,.465,.332,.126,.427,pale,0,'metal');
    front.box(x,24.877,.542,.231,.084,.239,'#a18c6f',0,'metal');
  }
  portico(front);
  buildMainHall(front.frame(0,0,0,base));
  // Reuse the established camera and flight ceiling query. Only these
  // three through routes are open below a wing, never its sealed offices.
  const lobbyRoof=mainHallCeiling,spans=[];
  mainHallCeiling=(x,z)=>{
    if(abs(x)<43||abs(x)>73||z<9||z>40)return lobbyRoof(x,z);
    for(const {a,half,near,far,cap} of spans){
      const dx=x-a.x,dz=z-a.z,u=dx*a.c-dz*a.s,v=dx*a.s+dz*a.c;
      if(abs(u)<half&&v>=near&&v<=far)return a.y+cap;
    }
    return Infinity;
  };
  yield 0.18;
  const roofY=top(6);
  B.mainHallTop=front.y+roofY+4.253;
  // BC02 downward view. Two stairheads break the long rear parapet.
  for(const s of sides) {
    const x=s*8.41;
    front.box(x,roofY+1.51,-11.34,4.91,3.03,5.01,'#d7cbb5');
    front.box(x,roofY+3.098,-11.34,5.07,.203,5.11,'#a89e91');
    front.box(x,roofY+3.258,-11.34,5.148,.135,5.27,'#a9aaa6',0,'roof');
    for(let i=-2;i<=2;i++)steel(front,x+i*.944,roofY+3.336,-11.34,.061,.045,5.19,'#858884');
    steel(front,x+s*1.12,roofY+1.16,-8.797,1.21,2.3,.153,'#9ea19b');
    for(let i=0;i<5;i++)steel(front,x-s*.782,roofY+1.019+i*.167,-8.784,1.36,.085,.124,'#666c65');
    for(let j=0;j<3;j++){
      const u=x-s*2.76,z=-9.288-j*.792;
      front.cyl(u,roofY+.442,z,.211,.248,.809,zinc,8,'metal');
      front.cyl(u,roofY+.872,z,.246,.278,.078,pale,8,'metal');
    }
  }
  for(let j=0;j<13;j++)steel(front,0,roofY+.061,-.92-j*1.019,44.81,.041,.047,'#918c81');
  steel(front,0,roofY+.277,-2.15,.722,.472,.621);
  front.rod([0,roofY+.27,-2.15],[0,roofY+4.18,-2.15],.043,'#afac9e');
  front.oval(0,roofY+4.18,-2.15,.071,.073,.071,'#b49362','metal');
  for(const s of sides) {
    const wing=front.frame(27.04*s,-.23);
    mass(wing,8.72,12.86,5,'#dccdb4');
    shoulder(wing,false);
    shoulder(wing.frame(0,-12.86,PI),true);
    const w=s===1?28.66:24.73;
    const end=front.frame((31.4+w*.5)*s,-.46);
    linkWalk(end,w,s);
    vents(end,w-1,8,4,7);
  }
  // DL-GX-121, sheets 12–13. The four-storey links on both sides have
  // square passages with clipped top corners. Their through axes are not
  // mirror images after registration against the in-game return wings.
  function linkWalk(link,w,s){
    const depth=8.01,halfWidth=2.34,head=4.74,offset=s*((s<0?50.9:54.36)-31.4-w/2);
    const axis=link.frame(offset,0),n=s<0?8:9;
    mass(link,w,depth,4,'#c7b69f',0,false,{x:offset,half:halfWidth,head});
    spans.push({a:axis,half:halfWidth+.27,near:-depth-.32,far:.32,cap:head-.21});
    rect(axis,0,-7.301,5.022,30.746,'paving');
    // Join the existing west branch on the bend. The east return has
    // a longer apron, ending on the south footway of Shangshu Road.
    if(s>0){
      axis.path([[0,-20.44],[0,-29.9],[-1.65,-41.826]],4.944,'paving');
      for(const t of sides)border(axis,[[t*2.51,-9.87],[t*2.51,-29.9],
        [t*2.51-1.65,-40.507]],.127,'#a7a396',.019,false);
    }
    const ash='#c7c0b2',light='#ded8c9',shade='#8f867a';
    for(const sign of [1,-1]){
      const f=sign>0?link:link.frame(0,-depth,PI),cut=sign*offset;
      const portal=f.frame(cut,0),pitch=(w-.51)/n;
      for(let i=0;i<n;i++){
        const x=pitch*(i+.5-n/2);
        // Consume one tint per original bay, including at the opening,
        // to avoid reshuffling the beds across the rest of the court.
        for(let j=0;j<4;j++){
          if(!j&&abs(x-cut)<halfWidth+1.19){rand();continue}
          const y=base+(j+.495)*4.035;
          if(sign>0) courtWindow(f,x,y,1.872,false,true);
          else windowBay(f,x,y,1.677,2.358,false,1);
        }
        if(i){
          const p=x-pitch/2;
          f.box(p,10.98,.186,.926,11.52,.402,'#d6c9b1',0,'granite');
          for(const t of sides)
            panel(f,p+t*.432,10.98,.391,.053,11.5,'#ebdfcd','granite',1);
        }
      }
      // The jointed lower course stops on both reveals, with the same
      // cap continuing overhead and a pale water pipe on the inner post.
      for(const [l,r] of [[-w/2,cut-halfWidth],[cut+halfWidth,w/2]]){
        const x=(l+r)/2;
        f.box(x,.505,.117,r-l,1.242,.132,'#a59b8a',0,'granite');
        f.box(x,1.272,.126,r-l,.141,.218,light,0,'granite');
        for(let j=0;j<7;j++)
          panel(f,x,1.352+(j+.5)*.48,.049,r-l,.472,j%3?ash:'#cac3b4','granite',0);
      }
      for(const [y,h,d,c] of [[4.81,.138,.292,'#a39782'],[4.938,.128,.413,light],
        [5.113,.249,.343,'#c7baab'],[5.296,.128,.457,'#dfd5c7']])
        f.box(0,y,d/2-.009,w,h,d,c,0,'granite');
      for(const t of sides){
        const a=portal.frame(t*(halfWidth+.127),0);
        a.box(0,head/2,.112,.264,head,.246,'#9a9285',0,'granite');
        for(let j=0;j<9;j++)
          panel(a,0,(j+.5)*head/9,.241,.246,head/9-.012,j%2?ash:light,'granite',1);
        a.box(-t*.142,2.134,.058,.044,4.268,.137,shade,0,'granite');
      }
      const down=portal.frame(-s*sign*(halfWidth+.494),0);
      down.rod([0,16.898,.551],[0,1.455,.551],.066,'#e4e4dc');
      down.rod([0,1.455,.551],[0,.802,1.012],.067,'#d7d5cf');
      down.rod([0,.802,1.012],[0,.423,1.012],.067,'#c4c6bf');
      down.box(0,.187,.917,.52,.374,.632,'#8e887c',0,'granite');
      for(let j=0;j<6;j++)steel(down,0,1.596+2.873*j,.351,.189,.061,.552,'#b3aca1');
      down.box(0,16.963,.397,.232,.462,.484,'#e8e4db',0,'metal');
    }
    // Bevel both cross beams. The underside of each diagonal is a true
    // sloping plane, so the silhouette stays open at low view angles.
    for(const t of sides){
      const wall=axis.frame(t*halfWidth,-depth/2,-t*half);
      wall.box(0,.519,.059,depth,1.064,.153,shade,0,'granite');
      wall.box(0,1.114,.074,depth,.126,.163,light,0,'granite');
      for(let j=0;j<7;j++)
        panel(wall,0,1.18+(j+.5)*.5,.016,depth,.492,j%3?ash:'#c3b7a4','granite',0);
    }
    for(const z of [-.074,-depth/2,-depth+.074]){
      axis.box(0,head-.067,z,2*halfWidth,.154,.316,'#c6bdad',0,'granite');
      for(const t of sides){
        const p=[t*halfWidth,head-.696],q=[t*(halfWidth-.704),head-.144];
        const pts=side=>[[...p,z+side*.158],[t*halfWidth,head-.144,z+side*.158],[...q,z+side*.158]];
        for(const side of sides)axis.face(t===side?pts(side):pts(side).reverse(),light,'granite');
        const cut=[[...q,z+.158],[...q,z-.158],[...p,z-.158],[...p,z+.158]];
        axis.face(t>0?cut:cut.reverse(),shade,'granite');
      }
    }
    for(const z of [-2.033,-5.977]){
      steel(axis,0,head-.064,z,.51,.109,.513,'#796f60');
      axis.box(0,head-.127,z,.43,.027,.427,'#f8e7c0',0,'lit');
      axis.light(0,head-.206,z,1.12,'#ffe8bf');
    }
    // Photo of the north face, sheet 13. A transverse drain lies on the
    // apron. Leave the slot between the two stone balls clear for cycling.
    const exit=axis.frame(0,-depth,PI);
    for(const t of sides){
      const q=exit.frame(t*.928,1.348);
      q.cyl(0,.047,0,.193,.223,.098,'#9e9385',12,'granite');
      q.oval(0,.297,0,.232,.232,.232,'#bfb4a6','granite',18);
      q.block(0,0,.397,.397,0,.529);
    }
    exit.box(0,.009,2.462,4.97,.025,.211,'#514f46',0,'flat');
    const old=forcedLOD;
    try{
      // At pavement height only the top of each bar is exposed. Keep
      // these 130 tiny strips out of the permanent railing batches.
      forcedLOD=2;
      for(let i=-32;i<=32;i++){
        const x=i*.076;
        exit.face([[x-.014,.029,2.555],[x+.014,.029,2.555],
          [x+.014,.029,2.369],[x-.014,.029,2.369]],'#a19c94','metal');
      }
    }finally{forcedLOD=old}
    for(const t of sides)steel(exit,0,.024,2.462+t*.099,4.99,.019,.028,'#817b72');
  }
  // The shoulders have just two lights per floor set together in a broad
  // plain wall. Only the back has raised geometrical spandrels (sheet 13).
  function shoulder(a,rear){
    const w=1.586,spacing=1.087,stone='#c5ac92';
    for(const s of sides){
      const x=s*spacing;
      for(let i=0;i<5;i++){
        const y=base+(i+.486)*pitch;
        windowBay(a,x,y,w,2.348,false,1);
        steel(a,x,y-.309,.178,.053,1.684,.043,'#463d38');
      }
      a.box(s*3.19,11.289,.115,2.312,20.306,.256,stone,0,'granite');
      a.box(s*1.993,11.288,.249,.138,20.321,.151,'#e4d5bd',0,'granite');
      if(rear){
        const x=s*3.921;
        a.rod([x,1.11,.446],[x,21.357,.446],.072,'#e7ded2');
        a.rod([x,1.12,.446],[x,.51,.821],.073,'#d0ccc6');
        for(let j=0;j<6;j++)steel(a,x,1.295+j*3.754,.324,.226,.063,.36);
      }
    }
    for(let i=0;i<4;i++){
      const y=base+(i+.988)*pitch;
      panel(a,0,y,.119,3.871,1.446,rear?'#9c8973':'#c3aa91','granite',0);
      if(!rear)continue;
      // Angular ornament in relief. Trace one quadrant; preserve the
      // through gaps at the folds when mirrored across both axes.
      for(const u of sides)for(const v of sides){
        const points=[[0,.467],[.129,.467],[.129,.583],[.384,.583],[.384,.418],
          [.267,.418],[.267,.326],[.527,.326],[.527,.563],[1.067,.563],
          [1.067,.441],[1.271,.441],[1.271,.579],[1.748,.579],[1.748,.368],
          [1.562,.368],[1.562,.239],[1.761,.239],[1.761,.067],[1.554,.067]];
        for(let k=1;k<points.length;k++){
          const [x0,y0]=points[k-1],[x1,y1]=points[k],x=u*(x0+x1)/2,h=y+v*(y0+y1)/2;
          const w=abs(x0-x1)+.046,d=abs(y0-y1)+.046;
          panel(a,x+.017,h-.031,.133,w,d,'#6f6051','granite',2);
          panel(a,x,h,.168,w,d,'#e0d2b9','granite',1);
        }
      }
    }
  }
  // The north end is a three-faceted auditorium, not a continuous arc.
  // Its splayed sides still meet the old tie-in points of way 547580516.
  const north=b.frame(-2.319,-18.716,PI+.0091);
  const fan=[[2.24,5.58],north.pt(-13.62,-2.21),north.pt(-5.072,0),
    north.pt(5.072,0),north.pt(13.62,-2.21),[-6.93,5.71]];
  // Match glass reflections and the flight-clearance index to the real
  // stepped massing, without replacing the cartographic outline or IDs.
  const mainBuilding=world.buildings.find(o=>o.id===547580516);
  if(mainBuilding){
    const section=(a,x,z,w,d,roof,clear=roof)=>[a.coords(rectAt(x,z,w,d)),a.y+roof,a.y+clear];
    mainBuilding.roofSections=[
      section(north,0,1.147,11.429,2.515,5.971),
      section(front,0,2.819,21.867,5.919,8.876,9.153),
      [fan,Y+17.342,Y+18.486],
      section(front,-43.765,-4.465,24.73,8.01,top(4)+.467,top(4)+1.477),
      section(front,45.73,-4.465,28.66,8.01,top(4)+.467,top(4)+1.477),
      ...sides.map(s=>section(front,s*27.04,-6.66,8.72,12.86,top(5)+.467)),
      section(front,0,-6.91,45.36,13.82,top(6)+.468,top(6)+.727),
      ...sides.map(s=>section(front,s*8.41,-11.34,5.15,5.26,roofY+3.287,roofY+3.441)),
      section(front,0,-2.15,.78,.78,roofY+4.253)
    ];
    // The north terrace has a low projecting roof. Leave the existing
    // third-person launch and camera envelope on the south porch intact.
    const [p,h]=mainBuilding.roofSections[0],canopy={...bounds(p),p,h};
    objects.add({...canopy,canopy},p);
  }
  b.barrier(fan);
  for (let i=0;i<fan.length-1;i++) {
    const u=fan[i],v=fan[i+1];
    const yaw=Math.atan2(u[1]-v[1],v[0]-u[0]);
    const a=b.frame((u[0]+v[0])/2,(u[1]+v[1])/2,yaw);
    const width=Math.hypot(v[0]-u[0],v[1]-u[1]);
    a.box(0,8.548,-.238,width+.192,17.476,.496,'#c4b298',0,'granite');
    a.box(0,.842,-.106,width+.187,2.073,.42,foot,0,'granite');
    for(const [y,h,z,c] of [[1.786,.237,.41,cream],[16.834,.162,.481,'#a49379'],
      [17.032,.242,.548,cream],[17.274,.132,.686,'#efe4d0']])
      a.box(0,y,-.051,width+.257,h,z,c,0,'granite');
    if(i===0||i===4){
      for(let j=0;j<5;j++)for(const y of [4.416,9.156,14.319])
        windowBay(a,(j-2)*width/5,y,1.872,y===9.156?2.404:3.151,false,0);
    }else northBays(a,width,i===2);
    b.face([[u[0],17.326,u[1]],[v[0],17.326,v[1]],[-2,18.34,5.68]],'#99968a','roof');
    b.rod([u[0],17.358,u[1]],[-2,18.395,5.68],.073,'#736c5d');
  }
  // Seven three-window bays replace eight on the old circular face.
  // Preserve the local palette sequence for the planting downstream.
  rand();rand();rand();
  northEntry(north);
  function northBays(a,width,central){
    const interval=central?2.608:2.766,jamb=central?1.549:.514,frame='#493d33';
    for(const s of sides){
      const x=s*(width-jamb)/2;
      a.box(x,9.29,.128,jamb,14.899,.268,'#d9c9b2',0,'granite');
      if(!central)continue;
      const line=s*(width*.5-.19);
      a.rod([line,1.76,.398],[line,17.089,.398],.07,'#e4e1d8');
      for(let k=0;k<5;k++)steel(a,line,2.43+k*3.356,.273,.211,.061,.356);
      a.box(s*interval/2,11.289,.152,.638,10.891,.337,cream,0,'granite');
    }
    for(const k of central?[-1,0,1]:[-.5,.5]){
      const x=k*interval;
      for(const [y,h] of [[4.127,4.219],[8.862,2.42],[13.97,4.206]]){
        const tint=glass[floor(rand()*glass.length)];
        const w=central?1.876:2.053;
        panel(a,x,y,.046,w+.151,h+.159,'#796956','flat',0);
        panel(a,x,y,.082,w,h,tint,'glass',0);
        for(const u of [-.473,-.164,.164,.473])
          panel(a,x+w*u,y,.128,.051,h,frame,'metal',1);
        for(const t of h>3?[-.243,.158,.417]:[.189])
          panel(a,x,y+t*h,.14,w,.066,frame,'metal',1);
        a.box(x,y-h/2-.074,.126,w+.192,.118,.351,'#dcceb7',0,'granite');
        for(const s of sides)panel(a,x+s*(w+.116)/2,y,.141,.071,h+.066,'#d7c9b4','granite',1);
      }
    }
  }
  // Three doors at the top of the stepped north terrace. These doors
  // stay closed; the public through walks are in the flanking links.
  function northEntry(q){
    const stone='#d7c3a9',granite='#c4b29d',oak='#643925';
    const count=12,rise=.162,step=.313,level=rise*count;
    const apron=2.263,firstWidth=8.738,radius=1.161;
    q.block(0,.748,10.16,1.909);
    q.box(0,3.216,.692,10.166,6.052,1.428,stone,0,'granite');
    for(const k of [-1,0,1]){
      const post=q.frame(k*2.631,1.389);
      post.box(0,level+1.376,.074,2.041,2.8,.221,'#483429',0,'wood');
      for(const s of sides){
        timberLeaf(post.frame(s*.465,.229,0,level+.028),.932,2.472,-s,false);
        post.box(s*1.058,level+1.501,.164,.169,3.054,.226,granite,0,'granite');
      }
      post.box(0,level+2.739,.211,1.916,.401,.105,'#344b57',0,'glass');
      for(const j of [-2,-1,0,1,2])panel(post,j*.455,level+2.739,.271,.063,.403,oak,'wood',1);
      post.box(0,level+2.519,.21,1.959,.092,.146,oak,0,'wood');
      post.box(0,level+2.969,.21,1.989,.087,.146,oak,0,'wood');
    }
    for(const s of sides)for(const x of [1.315,4.474]){
      const w=x>2?1.29:.641;
      q.box(s*x,level+1.577,1.441,w,3.173,.676,stone,0,'granite');
      for(let j=1;j<=5;j++)panel(q,s*x,level+.529*j,1.783,w,.018,'#988975','granite',2);
    }
    for(const [y,w,h,d,c] of [[5.071,10.831,.261,2.103,granite],[5.216,11.092,.144,2.325,'#918270'],
      [5.565,11.244,.618,2.396,'#b9a98f'],[5.918,11.429,.106,2.491,stone]])
      q.box(0,y,d*.5-.064,w,h,d,c,0,'granite');
    for(const x of [-2.631,0,2.631]){
      q.box(x,4.937,1.848,.492,.042,.363,'#ffeac4',0,'lit');
      q.light(x,4.678,2.043,.879,'#ffdeb3');
    }
    // Three-sided treads turn round the corners and return into the
    // splayed walls. Use exactly the same contour for the walkable deck.
    const shape=(w,z,r)=>[[-w,-3.028],[-w,z-r],[-w+.293*r,z-.293*r],[-w+r,z],
      [w-r,z],[w-.293*r,z-.293*r],[w,z-r],[w,-3.028]];
    const first=shape(firstWidth,apron,radius);
    q.face(first.map(([x,z])=>[x,level,z]),'#cbbbaf','granite');
    for(let j=0;j<count;j++){
      const w=firstWidth+j*step,z=apron+j*step,y=level-j*rise;
      const upper=shape(w,z,radius),lower=shape(w+step,z+step,radius);
      markPoly(walkable,q.coords(upper),q.y+y);
      for(let k=0;k<7;k++){
        const point=(row,t,h)=>[mix(row[k][0],row[k+1][0],t),h,mix(row[k][1],row[k+1][1],t)];
        const edge=k===3?(w-radius-4.249)/(2*(w-radius)):0;
        const pieces=edge?[0,edge,1-edge,1]:[0,1];
        const segment=(points,n,c)=>{
          polygonFace(points.map(p=>q.wp(p)),c,'ashlar',[[0,0],[0,1],[n,1],[n,0]]);
        };
        for(let i=1;i<pieces.length;i++){
          const u=pieces[i-1],v=pieces[i],a=point(upper,u,y),d=point(upper,v,y);
          const n=max(1,round(hypot(d[0]-a[0],d[2]-a[2])/.938));
          const red=edge&&i===2;
          const b=point(upper,u,y-rise),c=point(upper,v,y-rise);
          segment([a,b,c,d],n,red?'#a17b68':'#aba49a');
          if(j<count-1)segment([b,point(lower,u,y-rise),point(lower,v,y-rise),c],n,
            red?'#c5947f':j%2?'#d3c8bf':'#d7cabc');
        }
      }
    }
    rect(q,0,3.158,26.117,7.828,'paving');
    for(const s of sides){
      const x=14.285*s,z=2.017+1.057*s;
      q.tree(x,z,s<0?13.943:12.854,s<0?'pine':'decid',s<0?'fir':undefined);
      rootPocket(q,x,z,.998,randomSeed(7321+s));
    }
  }
  // Each flank has a different length, number of floors and end pavilion.
  // Keep the interior court faces aligned with the original return wings.
  // East wing, as seen in the 2026 renovation photographs. Align the
  // new entrance with the same survey point and the existing approach.
  // The upper three fanlights face outward, the stair glazing faces west.
  function eastFront(a,wingWindow){
    const stone='#c3b39c',trim='#e4d9c7',reveal='#aaa093',dark='#393737';
    const shafts=[-2.985,0,2.985];
    // Ground storey in pale ashlar, weathered attic and upper central cap.
    for(const s of sides){
      a.box(s*4.181,3.143,.139,6.398,4.093,.293,'#cac6ba');
      a.box(s*4.175,2.719,.309,6.386,3.063,.17,'#c4c0b7');
    }
    a.box(0,4.409,.139,1.97,1.562,.293,'#cac6ba');
    a.box(0,10.931,.164,14.591,11.601,.351,stone);
    a.box(0,17.49,.266,14.72,2.019,.43,'#d6c8ae');
    a.box(0,18.493,.228,14.923,.277,.682,cream);
    a.box(0,18.683,.225,15.104,.124,.819,pale);
    // Return the lower bands to each door jamb, with three clear openings.
    for(const [y,c,h,d] of [[1.723,reveal,.137,.837],[1.858,trim,.061,.925]]){
      for(const s of sides)for(const [l,r] of [[.987,1.998],[3.972,7.473]]){
        a.box(s*(l+r)*.5,y,.188,r-l,h,d,c);
      }
    }
    for(const [y,c,h,d] of [[5.095,'#b0a898',.32,.984],[5.329,trim,.148,1.095],[5.467,reveal,.128,.871],
          [16.896,trim,.164,.714],[17.032,reveal,.113,.876]])a.box(0,y,.188,14.946,h,d,c);
    // Cornice of the entrance passes in front of the rusticated basement.
    a.box(0,4.943,1.472,9.641,.159,2.343,'#b2a38f');
    a.box(0,5.038,1.459,9.728,.089,2.554,trim);
    a.box(0,5.152,1.487,9.864,.159,2.613,granite);
    a.box(0,5.245,1.483,9.926,.062,2.708,pale);
    // The restored soffit has a stepped plaster reveal around the lamp
    // and four recessed spots (A148335-003). Work from the street face,
    // so the central diffuser stays above the full-height door heads.
    a.box(0,4.859,1.49,9.246,.011,2.139,'#e2dcd1',0,'granite');
    for(const x of shafts){
      const q=a.frame(x,0);
      const coffer=(i,t,h)=>[(i===0||i===3?-1:1)*(1.268+t),h,
        1.51+(i<2?-1:1)*(.814+t)];
      for(let j=0;j<4;j++){
        const bevel=(r,h,R,H,c)=>q.face([coffer(j,r,h),coffer((j+1)%4,r,h),
          coffer((j+1)%4,R,H),coffer(j,R,H)],c,'granite');
        bevel(0,4.854,.037,4.814,'#bcb3a3');
        bevel(.037,4.814,.098,4.814,'#f7f0de');
        bevel(.098,4.814,.126,4.781,'#bfb6a6');
        bevel(.126,4.781,.186,4.781,'#e7dfcd');
        bevel(.186,4.781,.193,4.854,'#aaa18e');
      }
      if(x){
        q.box(0,3.012,.412,1.975,3.744,.186,'#584739',0,'wood');
        for(const s of sides)timberLeaf(q.frame(s*.447,.535,0,base+.029),.891,2.378,-s,true);
      }else{
        // Look through the middle set of doors from the sunlit east
        // forecourt. The two closed leaves either side have interior
        // faces as well, so no daylight leaks in around the vestibule.
        openPair(q,base,.535,.903,2.394);
        q.box(0,4.196,.416,1.974,1.181,.173,'#584739',0,'wood');
      }
      q.box(0,4.183,.531,1.793,1.123,.081,'#414d54',0,'glass');
      for(let j=-1;j<=1;j++)q.box(j*.442,4.157,.607,.056,1.083,.099,'#603b2d',0,'wood');
      for(let j=0;j<4;j++)q.box(0,3.637+j*.361,.633,1.856,.061,.078,'#744531',0,'wood');
      // The raised outer rectangle overlaps the inner grid only at its
      // mortises. Keep glass and timber distinctly separated on approach.
      for(const s of sides){
        q.box(s*.626,4.106,.677,.041,.679,.049,'#8c4d32',0,'wood');
        q.box(0,4.106+s*.327,.677,1.268,.041,.049,'#8c4d32',0,'wood');
      }
      q.box(0,base+.013,.652,1.861,.044,.329,bronze,0,'metal');
      octagon(q,1.51,4.85,.517);
      for(const u of sides)for(const v of sides){
        const spot=(r,y)=>Array.from({length:12},(_,j)=>[u*.998+r*sin(j*PI/6),y,
          1.51+v*.622+r*cos(j*PI/6)]);
        q.face(spot(.096,4.849),'#88837b','metal');
        q.face(spot(.083,4.839),'#302c28','metal');
        q.face(spot(.039,4.835),'#ffe7bb','lit');
      }
      q.light(0,4.536,1.49,1.105,'#ffdb94');
      // Narrow piers run up to the semicircular head. An inset, stepped
      // escutcheon spans the spandrel between pairs of full-height lights.
      for(const s of sides){
        q.box(s*1.097,11.117,.447,.217,11.348,.276,trim);
        q.box(s*.986,10.284,.491,.068,9.507,.228,reveal);
      }
      for(let j=0;j<2;j++){
        const y=7.259+j*pitch;
        q.box(0,y,.366,2.036,2.859,.143,dark,0,'metal');
        // The glazing is set into a deep, dark return. A single plane
        // per opening leaves the bronze muntins proud of the glass.
        panel(q,0,y,.447,1.909,2.732,'#53636c','glass',0);
        for(const s of sides){
          const l=s*.954,r=s*1.016;
          const top=y+1.366,low=y-1.366;
          const side=[[l,low,.448],[l,top,.448],[r,top,.554],[r,low,.554]];
          q.face(s<0?side:side.reverse(),'#726658','granite');
          q.box(r,y,.524,.038,2.782,.094,'#c8b9a3',0,'granite');
        }
        for(const s of sides)steel(q,s*.366,y,.487,.061,2.739,.063,dark);
        for(const v of [-.597,.609])steel(q,0,y+v,.492,1.932,.066,.074,dark);
        q.box(0,y-1.421,.413,2.102,.109,.372,trim,0,'granite');
        q.face([[-1.051,y-1.365,.445],[-1.051,y-1.387,.648],
          [1.051,y-1.387,.648],[1.051,y-1.365,.445]],trim,'granite');
        q.box(0,y-1.412,.634,2.101,.051,.043,'#b3a590',0,'granite');
        const h=y+2.016;
        q.box(0,h,.405,2.051,1.189,.281,'#d9ccb7');
        const w=.886,t=.476;
        q.face([[-w+.097,h-t,.561],[w-.097,h-t,.561],[w,h-t+.099,.561],
          [w,h+t-.099,.561],[w-.097,h+t,.561],[-w+.097,h+t,.561],
          [-w,h+t-.099,.561],[-w,h-t+.099,.561]],'#b7a58d');
        // Mirrored rectangular scrolls in the six panels (A148335-001).
        // Give the narrow stem a bevel visible in the raking light.
        const saved=forcedLOD;
        try{
          forcedLOD=2;
          for(const s of sides){
            const scroll=[[0,.129],[.118,.129],[.118,.224],[.322,.224],[.322,.152],
              [.39,.152],[.39,-.127],[.222,-.127],[.222,.043],[.084,.043],
              [.084,-.229],[.318,-.229]];
            for(let k=1;k<scroll.length;k++){
              const [u,v]=scroll[k-1],[x,y]=scroll[k],horizontal=v===y;
              const point=(a,b,t,d)=>[(a+(horizontal?0:t))*s,h+b+(horizontal?t:0),d];
              const strip=(t,d,T,D,col)=>q.face([point(u,v,t,d),point(x,y,t,d),
                point(x,y,T,D),point(u,v,T,D)],col,'granite');
              strip(-.025,.567,-.012,.592,'#b9a489');
              strip(-.012,.592,.012,.592,'#e7dcc6');
              strip(.012,.592,.025,.567,'#c5b398');
            }
          }
        }finally{forcedLOD=saved}
      }
      // Four radial panes above a small fan. Use solid returns along
      // the arc so the depth remains visible on oblique approaches.
      const spring=15.736,low=13.894;
      const arc=(j,r,z=.445)=>[r*cos(j*PI/16),spring+r*sin(j*PI/16),z];
      q.box(0,(low+spring)/2,.413,2.012,spring-low,.066,'#435560',0,'glass');
      q.box(0,low,.491,2.074,.132,.33,trim);
      for(let j=0;j<16;j++){
        q.face([[0,spring,.446],arc(j,.988,.446),arc(j+1,.988,.446)],'#435560','glass');
        const curved=(r0,z0,r1,z1,c,m)=>q.face([arc(j,r0,z0),arc(j+1,r0,z0),
          arc(j+1,r1,z1),arc(j,r1,z1)],c,m);
        curved(1.15,.594,1.006,.594,trim);
        curved(1.006,.594,1.006,.461,reveal);
        curved(1.012,.463,.924,.463,dark,'metal');
        curved(.443,.47,.376,.47,dark,'metal');
      }
      for(const j of [4,8,12])q.beam(arc(j,.418,.48),arc(j,.979,.48),.054,.063,dark);
      steel(q,0,spring,.482,2.042,.079,.076,dark);
      for(const s of sides)for(const r of [.407,.943])steel(q,s*r,(low+spring)/2,.482,.07,spring-low,.069,dark);
    }
    for(const s of sides){
      const x=s*1.49;
      a.box(x,3.574,.466,.327,1.044,.219,'#66533c',0,'metal');
      a.box(x,3.574,.564,.25,.864,.165,'#ffe791',0,'lit');
      a.box(x,3.574,.641,.318,.089,.071,'#79623b',0,'metal');
      a.box(x,3.574,.651,.023,.996,.032,bronze,0,'metal');
      a.light(x,3.574,.742,.591,'#ffd883');
      a.box(s*3.758,4.821,2.345,.242,.069,.247,'#fff7dc',0,'lit');
      for(let row=0;row<4;row++)wingWindow(a.frame(s*5.385,.369),row,.932,s);
    }
    for(const s of sides)a.block(s*4.121,.276,6.475,.603);
    a.box(0,.515,1.419,9.241,1.35,2.838,'#b3aaa0');
    a.step(0,1.419,9.241,2.838,base);
    staircase(a,2.838,9.21,7,.361,.17,.047);
    for(const s of sides){
      const p=a.frame(5.631*s,3.144);
      p.box(0,.59,0,1.843,1.299,2.411,'#b8afa4');
      p.box(0,1.201,0,1.956,.217,2.517,trim);
      p.box(0,1.323,0,1.639,.031,2.196,'#65513d');
      p.block(0,0,1.884,2.443);
      p.cyl(0,1.715,0,.086,.126,.83,'#644f3c',7,'bark');
      for(let j=0;j<5;j++){
        const v=j*2.399+s;
        p.rod([0,1.458,0],[sin(v)*.441,2.128,cos(v)*.441],.028,'#755543',6,'bark');
      }
      courtClump(p,0,2.442,0,1.074,.961,1.113,'#395936','leaf','boxwood');
    }
    const stand=a.frame(9.087,2.834);
    for(let k=0;k<4;k++)steel(stand,(k-1.5)*1.625,1.089,0,.083,2.27,.139,'#575955');
    steel(stand,0,2.23,0,5.132,.144,.639,'#4b514b');
    stand.block(0,0,4.911,.172);
    for(let k=-1;k<=1;k++){
      const x=k*1.625;
      stand.box(x,1.411,0,1.549,1.235,.089,'#903327');
      for(let j=-1;j<=1;j++){
        const u=x+j*.478;
        panel(stand,u,1.338,.063,.421,.734,j===k?'#e6d5a6':'#eee2ca');
        for(let i=0;i<6;i++)panel(stand,u,1.612-.087*i,.069,.304-i%3*.051,.022,i===0?'#99473b':'#8a8077');
      }
      steel(stand,x,.777,0,1.646,.074,.143);
    }
    // The service unit on the foundation and the rain pipes stand clear
    // of the timber doors and the public notice board.
    const unit=a.frame(-8.266,0);
    unit.airUnit(0,1.388,.213,1.032,.682,.242,'#d7d3cb');
    unit.wallShoes(0,1.047,1.032,-.015,.319);
    unit.rod([.501,1.205,.172],[.576,1.204,.168],.023,'#909492');
    unit.rod([.571,1.205,.168],[.612,1.158,.008],.028,'#dedbd0');
    rect(a,0,4.582,22.876,8.914,'paving');
    // The video emerges between paired tree wells and two small granite
    // balls. Carry the paving across the old grass gap to the lane south
    // of the network centre, with a return to its west-side parking.
    rect(a,0,12.068,7.85,12.156,'squaretile');
    a.clear(0,17.311,7.91,18.563);
    // Keep a square joint at the tree-well apron. A stroked path would
    // paint a semicircle into the tiles behind the stone bollards.
    b.ground([[86.195,30.989],[90.724,30.576],[92.389,29.22],[92.413,23.913],
      [100.734,23.913],[100.85,28.051],[102.491,29.761],[105.984,29.487],
      [110.284,29.462],[110.284,36.506],[104.912,36.861],[95.253,37.726],
      [86.195,38.494]],'asphalt');
    b.clear(96.46,32.716,20.721,8.978);
    const pavingEdge=[[86.311,38.494],[95.253,37.726],[104.912,36.861],[109.959,36.506]];
    border(b,pavingEdge,.203,'#989890',.043,false);
    border(b,[[86.311,30.98],[90.724,30.576],[92.389,29.22],[92.413,25.417]],.203,'#9c9b95',.043,false);
    border(b,[[100.854,24.71],[100.85,28.051],[102.491,29.761],[105.984,29.487]],.203,'#9c9b95',.043,false);
    for(const s of sides){
      const ball=a.frame(s*1.394,16.741,0,a.g(s*1.394,16.741));
      ball.cyl(0,.041,0,.203,.229,.102,'#9f9282',12,'granite');
      ball.oval(0,.274,0,.213,.213,.213,'#beb8a8','granite',18);
      ball.block(0,0,.368,.368,0,.487);
      border(a,[[s*3.981,13.952],[s*3.981,16.91]],.187,'#a49f97',.037,false);
    }
    for(const s of sides){
      for(let k=0;k<7;k++)a.box(s*3.981,.006,6.597+k*1.133,.196,.073,1.118,'#aea697');
      a.box(s*22.592,8.839,.315,.13,17.319,.137,'#dfded4',0,'metal');
      for(let i=1;i<=5;i++)steel(a,s*22.592,i*3.239,.276,.18,.059,.32);
      courtHedge(a,s*15.529,1.474,6.53,.613,1.094);
      a.bench(s*11.943,5.194);
      const tree=a.frame(s*5.861,7.884);
      tree.tree(0,0,12.805,'redwood');
      tree.cyl(0,.013,0,.962,.962,.024,'#604e3b',16);
      for(let k=0;k<18;k++){
        const point=i=>[.995*cos(i*PI/9),.071,.995*sin(i*PI/9)];
        tree.beam(point(k),point(k+1),.122,.157,k%3?stone:granite,'stone');
        const bed=i=>[.916*cos(i*PI/9),.037,.916*sin(i*PI/9)];
        tree.face([bed(k),bed(k+1),[0,.094,0]],k%2?'#62503e':'#5e513c');
        const d=.594+.184*sin(21.26*k),angle=k*PI/9;
        for(let j=0;j<6;j++){
          const x=d*cos(angle)+.111*sin(j*4.185),z=d*sin(angle)+.122*cos(j*1.428);
          tree.face([[x-.021,.041,z],[x+.017,.041,z-.023],
            [x+.085*sin(j*2.121),.138+.044*sin(k+j),z+.106*cos(4.94*j)]],j%2?'#62763d':'#70834c','leaf');
        }
      }
    }
  }
  // The leaves stand open against their stops. Only the stiles and
  // handles project into the walk; a glass plane never spans the route.
  function openPair(a,level,z,u,h){
    const oak='#663b30';
    a.box(0,level+h+.065,z,2*u+.21,.132,.157,oak,0,'wood');
    for(const s of sides){
      a.box(s*(u+.052),level+h/2,z,.106,h,.174,oak,0,'wood');
      timberLeaf(a.frame(s*u,z+u*.5,-s*half,level+.015),u-.014,h-.034,s,true);
      a.block(s*(u-.037),z+u*.5,.218,u);
    }
  }
  // From the square only the two outside risers are visible. The
  // remaining rise is inside the building (BV1GkmTzyERG, 02:55–03:15).
  function eastStairwell(a){
    const rim='#d5c9b4',frame='#564c43',oak='#64382c';
    a.box(0,.103,1.197,7.6,.474,2.394,'#cac3bd',0,'granite');
    a.step(0,1.197,7.6,2.394,.34);
    staircase(a,2.394,6.824,2,.413,.17,.083);
    for(const s of sides){
      const curb=a.frame(s*3.663,2.107);
      curb.box(0,.366,0,.317,.854,2.649,'#9a8a7c',0,'granite');
      curb.box(0,.821,0,.388,.115,2.691,'#c5b6a1',0,'granite');
      curb.box(0,.894,0,.406,.045,2.717,'#dcd3c9',0,'granite');
      curb.block(0,0,.377,2.692);
      a.block(s*2.781,.138,3.659,.656);
      a.box(s*3.051,2.483,.097,3.035,4.642,.422,'#c8b89f',0,'granite');
      a.box(s*1.263,1.782,.183,.534,2.936,.313,oak,0,'wood');
      for(const v of [1.823,3.964]){
        a.box(s*v,2.571,.247,.332,5.139,.473,rim,0,'granite');
        a.box(s*v,2.571,.471,.202,5.139,.074,cream,0,'granite');
        a.box(s*v,1.459,.451,.382,.138,.173,'#b6a792',0,'granite');
      }
      const w=a.frame(s*2.901,0);
      w.box(0,2.317,.334,1.732,1.926,.086,'#41474b',0,'glass');
      steel(w,0,2.317,.417,.073,1.948,.081,frame);
      steel(w,0,2.647,.417,1.768,.091,.082,frame);
      w.box(0,1.308,.349,1.912,.124,.349,'#d4c8b5',0,'granite');
      for(let j=0;j<4;j++)panel(a,s*1.25,.729+.616*j,.345,.398,.497,'#43555c','glass',1);
      const light=a.frame(s*1.823,.563);
      steel(light,0,2.914,0,.254,.907,.188,bronze);
      light.box(0,2.914,.097,.187,.77,.112,'#ffe3ab',0,'lit');
      for(let j=-1;j<=1;j++)steel(light,0,2.914+j*.335,.161,.224,.035,.035,bronze);
      light.light(0,2.914,.217,.847,'#ffe8ba');
    }
    a.box(0,4.154,.167,3.318,1.424,.401,'#b8ad99',0,'granite');
    a.box(0,3.189,.187,3.127,.658,.271,'#383e3e',0,'glass');
    for(const x of [-.926,0,.926])steel(a,x,3.176,.344,.059,.594,.08,frame);
    openPair(a,.34,.314,1.008,2.502);
    for(let j=1;j<4;j++){
      const y=base+(j+.487)*pitch;
      a.box(0,y,.055,7.944,3.18,.132,'#445259',0,'glass');
      for(const s of sides)for(const v of [1.823,3.964]){
        a.box(s*v,y,.247,.332,4.041,.473,rim);
        a.box(s*v,y,.471,.202,4.023,.074,cream);
      }
      a.box(0,y-2.015,.174,7.861,.987,.241,'#bcb2a1',0,'granite');
      for(const s of sides)steel(a,s*2.901,y,.167,.061,3.125,.078,frame);
      if(j===3){
        for(const s of sides)steel(a,s*.604,y,.166,.067,3.118,.067,frame);
        for(let k=-2;k<=2;k++)steel(a,0,y+.492*k,.145,3.314,.051,.069,frame);
      }else if(j)steel(a,0,y+.881,.155,7.843,.074,.077,frame);
    }
    for(const s of sides){
      a.box(s*4.411,8.866,.387,.146,17.514,.138,'#e0ded3',0,'metal');
      for(let i=1;i<=5;i++)steel(a,s*4.411,i*3.239,.353,.194,.063,.261);
    }
  }
  function eastVestibule(a,depth){
    // d increases towards the sunlit outer porch. Assemble this hall in
    // the same coordinates as the square so bikes, footsteps and cameras
    // all see the same five risers and the two open sets of timber doors.
    const oak='#694233',stone='#c7b7a2',plaster='#dfd9cd',trim='#938270';
    const landing=4.712,start=2.912,halfWidth=1.729,rise=.17;
    const roof=(near,far,half,cap)=>spans.push({a,near:-far,far:-near,half,cap});
    roof(-.978,.39,1.573,2.768);
    roof(1.564,2.614,1.54,2.827);
    roof(depth-.161,depth+1.566,1.438,3.509);
    roof(-.663,depth+2.859,4.818,4.529);
    const entryDepth=start+.01,step=(landing-start)/5;
    a.box(0,.126,-entryDepth*.5,2*halfWidth+.018,.428,entryDepth,'#c3b6a7',0,'granite');
    a.step(0,-entryDepth*.5,2*halfWidth,entryDepth+.008,.34);
    // The landing joints meet each tread. Each riser spans the clear
    // stair width, so a diagonal approach cannot drop into a hairline gap.
    for(let j=0;j<5;j++){
      const y=.34+rise*(j+1),d=start+step*(j+.5);
      a.box(0,(y-.102)/2,-d,2*halfWidth,y+.102,step,j%2?'#b7aea5':'#c9bda9',0,'granite');
      a.box(0,y-.031,-d+.174,2*halfWidth,.061,.045,'#ddd0bd',0,'granite');
      for(const k of [0,1])steel(a,0,y+.004,-d+.126-k*.043,2*halfWidth-.084,.008,.013,trim);
      a.step(0,-d,2*halfWidth,step+.006,y);
    }
    const center=(landing+depth)/2,len=depth-landing;
    a.box(0,(base-.129)/2,-center,9.133,base+.129,len,'#9e9387',0,'granite');
    a.step(0,-center,9.129,len+.006,base);
    a.box(0,4.766,-depth/2,9.131,.092,depth,plaster,0,'flat');
    const tones=['#c1b19e','#cabead','#c5b7a4','#cabbac','#cbbdaa'];
    // The mirrored strips of warmer stone are the borders, not raised
    // ledges. The shared terrain and footstep solver uses the level deck.
    const old=forcedLOD;
    try{
      forcedLOD=2;
      for(let j=0;j<8;j++)for(let i=-5;i<=5;i++){
        const x=.824*i,d=landing+(j+.5)*len/8,w=.408,l=len/16-.004;
        const c=abs(i)===4||j===0||j===7?'#a79280':tones[(i+3*j+13)%5];
        a.face([[x-w,base+.006,-d+l],[x+w,base+.006,-d+l],
          [x+w,base+.006,-d-l],[x-w,base+.006,-d-l]],c,'granite');
      }
    }finally{forcedLOD=old}
    for(const s of sides){
      // Solid side pockets stop at the landing. A continuous wall return
      // replaces the anonymous lower floor behind the previous glazing.
      const w=4.57-halfWidth,x=s*(halfWidth+w/2);
      a.box(x,2.338,-landing/2,w,4.951,landing,'#c4b5a1',0,'granite');
      a.block(x,-landing/2,w,landing);
      const stair=a.frame(s*halfWidth,-landing/2,-s*half);
      stair.box(0,2.75,.035,landing,3.922,.078,plaster,0,'flat');
      stair.box(0,.963,.069,landing,1.243,.093,stone,0,'granite');
      stair.box(0,1.593,.077,landing,.076,.128,trim,0,'granite');
      a.block(s*1.335,-2.104,.727,.189);
      a.box(s*1.335,1.683,-2.104,.727,2.692,.189,oak,0,'wood');
      for(const dz of [-2.204,-2.004])a.box(s*1.335,1.683,dz,.611,2.462,.022,'#545554',0,'glass');
      a.rod([s*1.537,1.234,-2.91],[s*1.537,2.086,-4.716],.038,'#94764c',10,'bronze');
      for(const j of [0,2,4])a.rod([s*1.537,.62+j*rise,-3.04-j*step],
        [s*1.537,1.293+j*rise,-3.04-j*step],.026,trim);
      const wall=a.frame(s*4.549,-center,-s*half);
      wall.box(0,base+1.797,.031,len,3.599,.095,plaster,0,'flat');
      wall.box(0,base+.519,.081,len,1.048,.083,stone,0,'granite');
      for(const h of [.073,1.069,3.39])
        wall.box(0,base+h,.112,len,.081,.089,trim,0,'granite');
      for(let j=0;j<5;j++)panel(wall,-2.159+j*1.08,base+.519,.128,.013,.974,trim,'granite');
      const pot=a.frame(s*3.719,-5.628,0,base);
      pot.block(0,0,.632,.632);
      pot.cyl(0,.276,0,.297,.21,.547,'#d4c5b5',16,'granite');
      pot.cyl(0,.554,0,.313,.303,.079,'#ede4d7',16,'granite');
      pot.cyl(0,.589,0,.279,.283,.031,'#614d3c',12,'flat');
      const r=randomSeed(9931+s);
      for(let k=0;k<19;k++){
        const leaf=pot.frame(0,0,k*2.399),l=.32+.437*r(),h=.85+.61*r(),size=.063+.073*r();
        const p=[0,.587,.069],q=[0,h,.627*l],tip=[0,h-.197,l];
        const t=[size,h-.128,.489*l],u=[-size,h-.128,.489*l];
        leaf.facets([p,t,tip,q],k%3?'#456444':'#384d36','flat');
        leaf.facets([p,q,tip,u],k%2?'#42623d':'#5f7b49','flat');
      }
      const door=a.frame(s*2.985,-depth);
      door.box(0,base+1.746,.068,2.976,3.537,.185,plaster,0,'flat');
      door.box(0,base+.514,.159,2.964,1.031,.091,stone,0,'granite');
      door.box(0,base+1.774,.185,1.936,3.528,.123,oak,0,'wood');
      door.box(0,base+1.729,.265,1.773,3.336,.054,'#4d5a57',0,'glass');
      for(const k of [-1,0,1])steel(door,k*.599,base+1.733,.315,.049,3.373,.052,oak);
      for(const h of [.1,2.286,2.802,3.391])steel(door,0,base+h,.317,1.819,.045,.061,oak);
      const pilaster=a.frame(s*1.477,-depth);
      pilaster.box(0,2.933,.174,.995,3.543,.377,plaster,0,'flat');
      pilaster.box(0,base+.512,.329,.983,1.045,.146,stone,0,'granite');
      steel(pilaster,0,3.51,.378,.251,.822,.176,bronze);
      pilaster.box(0,3.51,.453,.179,.638,.126,'#fbe4a9',0,'lit');
      for(const h of [3.253,3.745])steel(pilaster,0,h,.512,.191,.03,.031,bronze);
      pilaster.light(0,3.503,.593,.838,'#ffdfb3');
      a.block(s*2.736,-depth+.166,3.583,.434);
      const jamb=a.frame(s*1.523,-landing+.097);
      jamb.box(0,2.498,0,.352,4.56,.213,'#dacdb8',0,'granite');
    }
    openPair(a,.34,-2.103,.969,2.524);
    a.box(0,3.871,-2.106,3.417,1.802,.202,plaster,0,'flat');
    a.box(0,3.633,.038,3.349,1.699,.109,oak,0,'wood');
    a.box(0,3.633,-.028,3.132,1.563,.043,'#3e484e',0,'glass');
    a.box(0,4.164,-depth+.141,2.017,1.172,.301,oak,0,'wood');
    a.box(0,4.134,-depth+.313,1.852,1.008,.061,'#435452',0,'glass');
    for(const k of [-1,0,1])steel(a,k*.447,4.118,-depth+.37,.063,1.145,.058,oak);
    steel(a,0,4.201,-depth+.37,1.821,.061,.062,oak);
    for(const z of [-1.243,-3.534,-6.19,-9.204]){
      steel(a,0,4.691,z,.512,.058,.533,trim);
      a.box(0,4.643,z,.432,.041,.447,'#ffeacc',0,'lit');
      a.light(0,4.517,z,1.346,'#ffe7bf');
    }
  }
  function eastElevations(front,back,n,pairs,returns){
    // Use the original number of palette samples so that the flowerbeds
    // and distant tree positions are independent of this wing's bay count.
    const shades=Array.from({length:n*(2*pairs+3)-2},()=>glass[Math.floor(rand()*glass.length)]);
    function wingWindow(q,row,scale,side){
      const y=base+(row+.502)*pitch, w=1.678*scale,h=2.44;
      const dark='#4b4843',c=shades[Math.abs(Math.round(q.x*2.317+q.z*1.513+row*7))%shades.length];
      q.box(0,y,.025,w+.149,h+.128,.092,'#4b4138');
      q.box(0,y,.092,w,h,.054,c,0,'glass');
      steel(q,side*w*.148,y,.154,.058,h,.059,dark);
      steel(q,0,y+.636,.154,w,.063,.061,dark);
      q.box(0,y-1.259,.154,w+.226,.099,.334,sill);
      q.box(0,y+1.278,.115,w+.213,.122,.265,'#c8bba6');
      if(row>0&&Math.abs(Math.sin(q.x*.317+q.z*.843+row))>.913)
        panel(q,0,y+.961,.132,w-.074,.496,'#7a8583');
    }
    eastFront(front,wingWindow);
    eastStairwell(back);
    for(const s of sides){
      for(const outer of [true,false]){
        const f=outer?front:back;
        // The link to the main building hides several northern bays.
        // Keep the old number of windows across the two unequal returns.
        const edge=returns[s<0?0:1],count=outer?7:s<0?4:10;
        const spacing=outer?2.612:(edge-4.63)/count;
        const start=outer?8.266:4.34+spacing*.5;
        for(let k=0;k<count;k++){
          const x=start+spacing*k;
          const q=f.frame(s*x,0);
          for(let row=0;row<4;row++)wingWindow(q,row,1,s);
          q.box(s*spacing*.5,10.721,.113,.331,11.67,.345,cream);
        }
        f.box(s*(outer?16.75:(edge+4.21)*.5),5.056,.142,
          outer?18.886:edge-3.71,.221,.474,cream);
      }
    }
  }
  function eastRoof(a,n){
    const y=top(n);
    // Two rows of rooftop condensers above the west stair glazing.
    for(const z of [-1.287,-3.634]){
      for(const s of sides)steel(a,0,y+.137,z+s*.392,8.604,.183,.135,'#596168');
      for(let k=-2;k<=2;k++){
        const x=k*1.731,w=1.006+rand()*.322,h=1.326;
        steel(a,x,y+.229+h*.5,z,w,h,.861,'#d7dadd');
        a.extractor(x,y+h+.216,z,w+.041,.041,.905,'#dee1de');
        for(let j=0;j<6;j++)panel(a,x-w*.311,y+.459+j*.161,z+.435,w*.239,.097,'#60696f','metal');
      }
    }
  }
  function returnWing(s, x, z, width, depth, n, pairs, label) {
    const a = b.frame(x,z,-s*half);
    const vis = width*.5+(z-19.91);
    const mid = (19.91+z+width*.5)*.5;
    const out=a.frame(0,-depth,PI),doorAt=-(width-2.1)/(pairs+3)*.5;
    // The restored west stair glazing and rooftop units stand opposite
    // the three arched windows. They share an axis across the east wing.
    const center=s>0?z-doorAt:mid;
    const fa=b.frame(x,center,-s*half),entry=out.frame(doorAt,0);
    mass(a,width,depth,n,'#d2c3ab',0,false,s>0?{x:center-z,half:4.56,head:4.8}:null);
    if(s>0){
      eastElevations(entry,fa,n,pairs,[center-19.91,z+width*.5-center]);
      eastVestibule(fa,depth);
    }
    else{
      facade(fa,vis,n,pairs,1,{door:3.2,margin:.81});
      sideEntry(fa,label);
      facade(out,width,n,pairs+3,0,{door:1.862,doorAt});
      staffEntrance(entry);
      rect(entry,0,11.33,3.56,17.85,'paving');
      for(const t of sides) {
        courtHedge(entry,t*7.31,2.32,6.53,1.051,1.094);
        entry.tree(t*9.87,5.61,7.7,'decid');
        entry.bench(t*5.77,3.6);
        entry.lamp(t*3.36,4.23,3.72);
      }
    }
    facade(b.frame(x+s*depth/2,z+width/2),depth,n,Math.max(2,Math.round(depth/4)),1);
    facade(b.frame(x+s*depth/2,z-width/2,PI),depth,n,Math.max(2,Math.round(depth/4)),0);
    if(s>0)eastRoof(fa,n);
    else vents(a,width*.85,depth,n,5);
    rect(fa,0,8.45,9.6,8.2,'paving');
    for (const t of sides) {
      courtHedge(fa,t*6.9,1.67,4.26,.93,1.15);
      fa.lamp(t*4.85,5.6,3.74);
    }
  }
  returnWing(-1,-57.89,37,80.18,15.57,4,11,'主楼西侧楼');
  yield 0.33;
  returnWing(1,58.18,31.95,73.12,10.89,4,9,'主楼东侧楼');
  function endPavilion(x,z,w,d,n,s,extra) {
    const a=b.frame(x,z);
    mass(a,w,d,n,'#d8cbb7',.037);
    facade(a,w,n,Math.max(3,Math.round(w/4.6)),1);
    facade(a.frame(0,-d,PI),w,n,Math.max(3,Math.round(w/4.6)),0);
    facade(a.frame(s*w*.5,-d/2,s*half),d,n,Math.round(d/4.5),1);
    if(extra) vents(a,w*.9,d,n,2);
  }
  endPavilion(-82.77,13.46,18.63,20.29,4,-1,true);
  endPavilion(-81.04,79.26,15.93,19.65,4,-1,false);
  endPavilion(76.22,8.18,14.64,16.11,4,1,true);
  endPavilion(76,71.46,13.9,11.55,4,1,false);

  for (const s of sides) {
    const x=-1.86+s*27.04, secondary=front.frame(27.04*s,-13.09,PI);
    rect(b,x,-4.99,29.2,22.32,'path');
    rect(b,x,-4.937,8.432,22.16,'paving');
    staffEntrance(secondary);
    for(const t of sides) {
      const stem=x+t*11.583,z=-7.421;
      b.tree(stem,z,t===s?8.527:7.336,'decid');
      courtWell(b.frame(stem,z));
      courtHedge(b,x+t*9.95,-3.23,9.155,.95,1.268);
    }
    b.lamp(x-s*3.12,-7,3.873);
  }

  // Stone collars sit flush with the paving on both sides of the hall.
  // Two removable halves of a grate leave the trunk and root flare clear.
  function courtWell(a){
    const saved=forcedLOD;
    try{
      a.ground(rectAt(0,0,1.35,1.35),'treewell');
      const seat=(x,z,h)=>[x,a.g(x,z)+h,z];
      forcedLOD=1;
      for(const side of sides){
        const z=side*.695;
        a.beam(seat(-.747,z,.004),seat(.747,z,.004),.106,.079,'#a79f92','stone');
        a.beam(seat(z,-.641,.004),seat(z,.641,.004),.106,.079,'#b9b0a2','stone');
      }
      forcedLOD=2;
      for(const side of sides){
        for(let j=0;j<10;j++){
          const v=(j+.5)*.064;
          if(j>=5)a.beam(seat(-.64,side*v,.012),seat(.64,side*v,.012),.041,.037,'#474d4c','metal');
          else for(const d of sides)
            a.beam(seat(d*.327,side*v,.012),seat(d*.64,side*v,.012),.041,.037,'#474d4c','metal');
        }
        for(const [v,w] of [[.315,.326],[.61,.641]]){
          a.beam(seat(v*side,-w,.014),seat(v*side,w,.014),.031,.039,'#3c4040','metal');
        }
      }
    }finally{forcedLOD=saved}
  }

  // Court and gardens are keyed to the historic survey point. The road
  // passes just south of these beds and remains fully open to bicycles.
  // The monument sits below the stair apron. The wooden troughs stay
  // level on fitted feet. The long stone borders follow the grade at both ends.
  const garden=b.frame(-5.38,100.75,-.0431,b.g(-5.38,100.75));
  const onPaving=(x,z,yaw=0)=>garden.frame(x,z,yaw,garden.g(x,z));
  b.clear(-4,60.45,185.9,161.1);
  rect(b,-2,54.2,119,70.4,'paving');
  b.ground([[-94,89.1],[-48,86.2],[43.7,78.5],[82.65,81.72],[86.06,136.13],
      [-37.4,139.5],[-93.5,116.5]],'paving');
  // The southern pavement meets the kerb of Shuyang Road.
  b.ground([[-67,130.5],[54,131.5],[51,145.82],[-27,145.42],[-51,146.31]],'paving');
  // The library's BC02 cube, downward face. The square is a ten-by-four
  // rose granite grid. The two broader bands have tiles turned through 45°.
  const cell=6.39, mid=-45.817, end=cell*2, halfWidth=cell*5;
  const tubX=2*cell+.294,tubZ=i=>mid+(i-3.5)*3.963;
  rect(garden,0,mid,2*halfWidth,2*end+6.31,'paving');
  yield 0.51;
  // Continue up to the first tread. All the mortar, diamonds and centre
  // stones share this plane in land.js, even at a low viewing angle.
  for(let i=-5;i<=5;i++)rect(garden,i*cell,mid-cell*.5,.861,7*cell+.758,'rose');
  for(let j=-4;j<=3;j++)rect(garden,0,mid+j*cell,j===-4?105.37:2*halfWidth+.98,.738,'rose');
  for(const s of sides)rect(garden,0,mid+s*(end+1.5205),2*halfWidth+.79,3.041,'rose');
  // Four mitred rails, with a worn outer bevel and an inward cut above
  // the soil. Share the corners at every fold so no daylight leaks through
  // at grazing angles. Keep the old outer dimensions for the snow caps.
  function troughRim(tub,x,z){
    function ring(d,h){
      const u=.5605-d,v=1.7165-d;
      return [[x-u,h,z-v],[x-u,h,z+v],[x+u,h,z+v],[x+u,h,z-v]];
    }
    let rim=ring(.047,.6665);
    function fold(next,along,end=along){
      for(let i=0;i<4;i++){
        const k=(i+1)%4;
        tub.face([rim[i],rim[k],next[k],next[i]],i%2?end:along,'wood');
      }
      rim=next;
    }
    fold(ring(0,.6665),'#51392c');
    fold(ring(0,.7365),'#916348','#86583f');
    fold(ring(.013,.7495),'#be946e','#b68962');
    fold(ring(.058,.7495),'#a87855','#986b4a');
    fold(ring(.072,.7365),'#785339');
    fold(ring(.072,.717),'#523d2c');
    tub.face(rim,'#483a34','stone');
  }
  // At 01:15–01:45 of the walk the dark troughs have white pointed
  // slats with real gaps and two low rails. Their timber liners and
  // bearing feet remain independent of this removable surround.
  function whitePickets(tub,x,z){
    const old=forcedLOD;
    try{
      for(const s of sides)for(const end of [true,false]){
        const q=end?tub.frame(x,z+s*1.756,s<0?PI:0):tub.frame(x+s*.588,z,s*half);
        const n=end?6:18,l=end?1.164:3.447;
        for(const y of [.192,.636])
          q.box(0,y,.008,l,.065,.053,'#dbdfd7',0,'flat');
        for(let j=0;j<n;j++){
          const cx=l*((j+.5)/n-.5),w=.054;
          const plank=(d,h)=>[cx+d*w,h,.058];
          const tip=plank(0,.838),l0=plank(-1,.038),l1=plank(-1,.768);
          const r0=plank(1,.038),r1=plank(1,.768);
          forcedLOD=1;
          q.face([l0,r0,r1,tip,l1],j%4?'#e6e8e1':'#eef0ea','flat');
          forcedLOD=2;
          const back=([x,y])=>[x,y,.023];
          for(const [u,v] of [[l0,l1],[l1,tip],[tip,r1],[r1,r0]])
            q.face([u,v,back(v),back(u)],v===tip||u===tip?'#f5f4ec':'#bfc5bc','flat');
          // The liner covers the back as far as the upper rail.
          q.face([l1,tip,r1,plank(1,.657),plank(-1,.657)].map(back),'#cdd1c7','flat');
        }
        forcedLOD=old;
      }
    }finally{forcedLOD=old}
  }
  // Eight separate troughs to either side, in alternating red and violet.
  for (const t of sides) {
    const x=t*tubX;
    for(let j=0;j<8;j++) {
      const z=tubZ(j),tub=garden.frame(0,0,0,garden.g(x,z));
      const cl=j%2?['#a32a39','#8e2732','#c33c48']:['#8e2a44','#a83651','#93324c'];
      tub.box(x,.363,z,1.045,.673,3.374,'#493b30',0,'wood');
      for(const side of sides){
        const plank=tub.frame(x+side*.523,z,side*half);
        for(let k=0;k<4;k++){
          panel(plank,0,.119+.151*k,.004,3.361,.145,
            ['#815343','#775142','#89583e','#795040'][(j+k)%4],'wood',1);
        }
        // Keep the colours on the end grain when approaching the row.
        const cap=tub.frame(x,z+side*1.687,side<0?PI:0);
        for(let k=0;k<4;k++)panel(cap,0,.119+.151*k,.005,1.034,.145,
          k%2?'#754933':'#80573b','wood',1);
      }
      for(const shift of [-1.44,0,1.44]){
        steel(tub,x,.355,z+shift,1.106,.66,.084,'#505a59');
        // The paving falls several centimetres along one trough. Seat
        // the entire foot while keeping its bearing under the box level.
        let low=Infinity;
        for(const u of sides)for(const v of sides)
          low=min(low,tub.g(x+u*.4635,z+shift+v*.097));
        const sole=low-.003;
        tub.box(x,(sole+.065)/2,z+shift,.927,.065-sole,.194,'#3c4143',0,'flat');
        for(const side of sides){
          const strip=tub.frame(x+side*.554,z+shift,side*half);
          for(const y of [.114,.574])panel(strip,0,y,.003,.024,.024,'#c1b5a0','metal');
        }
      }
      troughRim(tub,x,z);
      whitePickets(tub,x,z);
      tub.block(x,z,1.25,3.624);
      for(let i=0;i<11;i++) {
        const p=z+(i-5)*.295;
        courtClump(tub,x,.82,p,.526,.19,.338,'#4f6236');
        for(const sign of sides){
          const xx=x+sign*(.119+rand()*.205),y=.986+rand()*.058;
          courtClump(tub,xx,y,p+rand()*.13,.215,.094+rand()*.058,.194,cl[Math.floor(rand()*3)],'summerBloom','bloom');
          if(i%2===0)courtClump(tub,xx-sign*.114,y+.041,p-.067,.114,.088,.108,cl[2],'summerBloom','bloom');
        }
      }
    }
    // The two paths meet the south edge of the grid. Extending them
    // under the parked cars cuts through the last two rows of rose stone.
    const lo=mid+cell*3+.369,hi=31.787;
    for(const x0 of [22.866,29.022])rect(garden,t*x0,(lo+hi)/2,.472,hi-lo,'rose');
    for(let j=0;j<=8;j++)rect(garden,t*25.944,lo+6.39*j,6.812,.488,'rose');
  }
  courtSnow(B,'主楼广场',196312,(bank,r)=>{
    for(const s of sides){
      // Snow over dormant stems. A second, wider wedge is pushed up
      // against the wood on the square side, away from the parked cars.
      for(let i=0;i<8;i++){
        const x=s*tubX,z=tubZ(i);
        bank(garden,x,z,1.038,3.314,.356,.775+garden.g(x,z),true);
        bank(garden,x-s*.587,z,.622+.451*r(),3.63,.108+.179*r());
        for(let m=0;m<3;m++){
          bank(garden,x-s*(.862+.216*r()),z+(r()-.5)*3.46,.116+.237*r(),.304+.376*r(),.051+.073*r());
        }
      }
      // Do not bridge the change in level between consecutive treads.
      // The last 30–70 cm at each end of the stone catches deeper snow.
      for(let i=0;i<7;i++){
        bank(front,s*(11.442+i*.084),4.92+.419*(i+.5),.699+.275*r(),.403,
          .086+.064*r(),base-i*.17);
      }
      const along=front.frame(s*23.94,9.051,half);
      for(let i=0;i<6;i++){
        bank(along,.033,(i-2.5)*3.088,.569+.609*r(),3.7,.142+.244*r());
      }
      // Along the inside of the two islands. Stop before the rounded
      // corners so the walking track is always visible from an angle.
      for(let i=0;i<9;i++){
        bank(garden,s*(32.188+.172*r()),mid+(i-4)*3.36+.618*(r()-.5),.767+.662*r(),2.351+2.272*r(),.122+.172*r());
      }
    }
  });
  rect(garden,0,15.589,57.851,.586,'rose');
  // Inlaid double borders and radial joints, small enough to step across.
  function border(a, p, d, col, y=.035,closed=true) {
    for(let j=0;j<p.length-(closed?0:1);j++) {
      const [x1,z1]=p[j], [x2,z2]=p[(j+1)%p.length];
      const n=Math.ceil(hypot(x2-x1,z2-z1)/2.4);
      const at=t=>{
        const x=mix(x1,x2,t),z=mix(z1,z2,t);
        return [x,y+a.g(x,z),z];
      };
      for(let k=0;k<n;k++)a.beam(at(k/n),at((k+1)/n),d,.135,col,'stone');
    }
  }
  // Use one height sample per original nursery plant. Map those samples
  // onto the new perimeter without moving trees elsewhere on campus.
  function hedgeSeeds(a,w,d,seeds) {
    const nx=min(24,max(1,round(w/.86))),nz=min(5,max(1,round(d/.88)));
    for(let i=0;i<=nx*nz;i++)seeds.push(a.rand());
  }
  function lawnSeeds(a,w,d,r) {
    const seeds=[];
    for(const s of sides) {
      hedgeSeeds(a,w-2*r+.12,.86,seeds);
      hedgeSeeds(a,.86,d-2*r+.12,seeds);
      for(const t of sides)hedgeSeeds(a,r*1.414-.25,.878,seeds);
    }
    return seeds;
  }
  // One split face, a pitched lip and an uneven lower ridge. A shared
  // stone keeps the many short kerb sections out of the polygon buffers.
  const graniteFace='court-split-granite';
  if(typeof shapeBank!=='undefined'&&!shapeBank.has(graniteFace)){
    const a=[-.5,0,.226],b=[.5,0,.229],c=[.5,.914,.223],d=[-.5,.899,.212];
    const p=[-.337,.432,.824],q=[.045,.239,1],r=[.288,.526,.823];
    const u=[-.5,1,-.398],v=[.5,1,-.398],stone=new T.BufferGeometry();
    const vertices=[a,b,q,a,q,p,a,p,d,q,b,r,b,c,r,c,d,r,d,p,r,p,q,r,d,c,v,d,v,u];
    stone.setAttribute('position',new T.Float32BufferAttribute(vertices.flat(),3));
    stone.computeVertexNormals();
    shapeBank.set(graniteFace,stone);
  }
  const winterRims=[[],[]],winterBalls=[[],[]];
  // BC04, looking out from the library. Below the sheared upper edge is
  // a row of split grey granite, with a narrow dark joint between blocks.
  // Offset the shared corners, so adjacent runs meet even on the return.
  function clippedBed(p,h,seeds,roses){
    const count=p.length,edges=[],shade=roses?'#345528':'#305429';
    const face=(p,c,m)=>garden.face(p,c,m);
    let area=0;
    for(let j=0;j<count;j++){
      const [x,z]=p[j],[u,v]=p[(j+1)%count],l=hypot(u-x,v-z);
      area+=x*v-z*u;
      edges.push([(v-z)/l,(x-u)/l,l]);
    }
    const side=area>0?1:-1;
    const corner=p.map((pt,j)=>{
      const [x,z]=edges[(j+count-1)%count],[u,v]=edges[j],m=side/(1+x*u+z*v);
      return [(x+u)*m,(z+v)*m];
    });
    const old=forcedLOD,foot=roses?.218:.168,rim=roses?.437:.096,inside=roses?-.416:-.991;
    const pickStone=['#b5b3ad','#b7b6b4','#acabaa','#bebbb4','#b2b3b2'];
    let slot=0;
    const sample=()=>seeds[slot++%seeds.length];
    try{
      for(let j=0;j<count;j++){
        const k=(j+1)%count,[x,z]=p[j],[u,v]=p[k],l=edges[j][2];
        const cut=(t,d,y)=>{
          const a=x+(u-x)*t+d*mix(corner[j][0],corner[k][0],t);
          const b=z+(v-z)*t+d*mix(corner[j][1],corner[k][1],t);
          return [a,y+garden.g(a,b),b];
        };
        // Follow the fall of the forecourt between the two mitred ends.
        const parts=Math.ceil(l/2.4);
        function strip(d,y,e,q,c,m){
          for(let i=0;i<parts;i++){
            const a=i/parts,b=(i+1)/parts;
            face([cut(a,d,y),cut(a,e,q),cut(b,e,q),cut(b,d,y)],c,m);
          }
        }
        // The two sides facing the sculpture have individual round shrubs.
        // The low stone sill alone continues past their bases.
        const open=!roses&&(j===count-3||j===count-2);
        const inner=open?-.147:inside;
        // Reuse the mitred corners at the two entrances, including the
        // curved flower bed. Do not approximate the return with a circle.
        const centre=roses&&p===sector;
        if((centre&&j<count-1)||(roses&&!centre&&min(abs(x),abs(u))<4.9&&min(z,v)>29)||
           (!roses&&j===count-1))
          winterRims[roses?0:1].push({cut,l,h,foot,rim,inside,side,centre});
        strip(rim-.041,-.028,rim-.041,foot,'#726f69');
        strip(rim-.041,foot,inner,foot,open?'#b3afa6':'#928f85');
        strip(inner,foot,inner,-.024,'#8f8e84');
        if(!open){
          strip(rim-.093,foot-.024,rim-.046,h-.059,shade,'evergreen');
          strip(rim-.046,h-.059,rim-.119,h,'#496f29','evergreen');
          strip(rim-.119,h,inside+.073,h,'#54772b','evergreen');
          strip(inside+.073,h,inside,h-.066,'#476728','evergreen');
          strip(inside,h-.066,inside+.029,foot-.019,'#345329','evergreen');
          if(!roses&&(k===count-3||j===count-1)){
            const t=j===count-1?0:1;
            face([cut(t,rim-.093,foot),cut(t,rim-.046,h-.059),cut(t,rim-.119,h),
              cut(t,inside+.073,h),cut(t,inside,h-.066),cut(t,inside+.029,foot)],shade,'evergreen');
          }
        }
        forcedLOD=2;
        const n=max(1,round(l/(roses?.618:1.086))),yaw=atan2(edges[j][0]*side,edges[j][1]*side);
        const joint=i=>i===0||i===n?i/n:(i+.074*sin(5.17*x+7.89*z+i*2.03))/n;
        for(let i=0;i<n;i++){
          const a=cut(joint(i)+.007/l,rim-.042,0),b=cut(joint(i+1)-.007/l,rim-.042,0);
          const mx=(a[0]+b[0])*.5,mz=(a[2]+b[2])*.5,w=hypot(b[0]-a[0],b[2]-a[2]);
          const c=pickStone[floor(sample()*5)],top=foot+.009-.011*sample(),depth=.017+.038*sample();
          const base=garden.g(mx,mz);
          if(typeof shapeBank==='undefined')garden.box(mx,base+top*.5,mz,w,top,depth,c,yaw);
          else{
            const [u,v]=garden.pt(mx,mz);
            instance(graniteFace,u,garden.y+base+.011,v,w,top-.011,depth,c,garden.a+yaw,'stone',2);
          }
        }
        if(!open){
          // A thin fringe catches light above the clipped line. It is only
          // visible within walking distance and never hides the flower beds.
          const tips=round(l*(roses?5.7:5.3));
          for(let i=0;i<tips;i++){
            const t=(i+.1+sample()*.8)/tips,d=rim-.113-.164*sample();
            const y=h+.006+.031*sample(),w=(.013+.018*sample())/l;
            face([cut(t-w,d,h-.013),cut(t+w,d-.032,h-.007),cut(t+w*.824,d+.048,y)],
              i%3?'#6c8b41':'#7b9649','evergreen');
            if(i%3===0)face([cut(t-w,rim-.049,h-.097),cut(t+w,rim-.042,h-.049),
              cut(t-w*.601,rim+.011,y-.023)],i%2?'#526e34':'#4c632d','evergreen');
          }
        }
        forcedLOD=old;
      }
    }finally{forcedLOD=old}
  }
  function ringBed(a,p,h){
    a.ground(p,'lawn');
    const seeds=[];
    for(let j=0;j<p.length;j++){
      const [x,z]=p[j],[u,v]=p[(j+1)%p.length];
      hedgeSeeds(a,hypot(u-x,v-z)+.321,.816,seeds);
    }
    clippedBed(p,h,seeds,true);
  }
  // The aerial view of the pole bases shows two L-shaped lawns. The large
  // outside corner rounds off in front of each line of flower troughs.
  function flagLawn(s){
    const seeds=lawnSeeds(garden,17.79,16.59,.72).concat(lawnSeeds(garden,5.131,20.317,.717));
    const p=[[s*2.176,-26.549],[s*13.32,-26.549]];
    for(let j=1;j<=10;j++){
      const t=j*half/10;
      p.push([s*(13.32+6.646*sin(t)),-19.903-6.646*cos(t)]);
    }
    p.push([s*19.966,10.674],[s*14.906,10.674],[s*14.906,-9.96],[s*2.176,-9.96]);
    garden.ground(p,'lawn');
    clippedBed(p,1.128,seeds,false);
    for(const [i,[u,v]] of [[4.02,-22.78],[3.87,-24.23],[5.31,-24.759],[11.52,-24.165],
       [12.86,-23.786],[12.23,-22.382],[15.07,-23.305],[16.985,-21.377]].entries()){
      const y=seeds[4*i]*.287+.652,r=.589+seeds[4*i+1]*.37;
      const x=s*(u+.166*seeds[4*i+2]);
      courtClump(garden,x,y*.726+garden.g(x,v),v,r,y*.867,r*.956,
        i===6?'#62703c':i%3?'#426a35':'#527035','evergreen',i%3?'boxwood':'juniper');
    }
  }
  // The canopies over the side paths let light through to open patches
  // of grass. Near the stems the leaf litter grades into bare earth.
  function rootPocket(a,x,z,size,r){
    const old=forcedLOD;
    try{
      forcedLOD=2;
      const f=a.frame(x,z,0,a.g(x,z));
      const ring=[];
      for(let i=0;i<8;i++){
        const t=i*TAU/8,d=size*(.668+.437*r());
        ring.push([sin(t)*d,.009,cos(t)*d]);
      }
      for(let i=0;i<8;i++)f.face([[0,.031,0],ring[i],ring[(i+1)%8]],i%3?'#6c573f':'#665640','lawn');
      for(let i=0;i<8;i++){
        const t=i*2.4,d=size*(.432+r()*1.29),u=d*sin(t),v=d*cos(t);
        const w=.022+.029*r(),q=.036+.053*r();
        const y=d>size?.012:.034;
        f.face([[u-w,y,v-q],[u+w,y+.012,v-w],[u+w*.76,y,v+q],[u-w,y+.007,v+w]],
          i%3?'#8b7645':'#a98c50','lawn');
      }
    }finally{forcedLOD=old}
  }
  // Wayback's leaf-off image shows the shortcuts through the lawns and a
  // widened, clipped-corner crossing among the trees on the east. Their
  // edges bend around the existing trunks instead of crossing their roots.
  function grove(s,i,z){
    const seeds=lawnSeeds(garden,35.66,i?18.15:15.49,2.22),east=s>0;
    const outer=i?30.595:-13.365,near=east?(i?9.841:3.749):(i?10.901:2.206);
    const turn=east?(i?13.86:1.612):near;
    const u=east?59.218:i?59.245:52.338,h=i?1:-1;
    const bed=(pts,closed=true)=>{
      const p=pts.map(([x,z])=>[s*x,z]);
      garden.ground(p,'lawn');
      border(garden,p,.169,'#b4aea1',.058,closed);
    };
    bed([[33.22,outer-2.22*h],[35.44,outer],[u-1.146,outer],[u-1.146,turn],
      [u-4.55,turn],[u-8.29,near],[34.977,near],[33.22,near+1.81*h]]);
    if(east){
      // Turn northeast into the gap between the two lawns in courtFringes.
      // The kerb stops where their grass joins ours.
      const lip=i?[[68.527,2.872],[67.161,4.722],[66.619,10.256],[65.541,turn]]:
        [[67.795,-2.273],[64.174,turn]];
      bed([...lip,[u+1.146,turn],[u+1.146,outer],[i?69.755:67.348,outer]],false);
      // Match the adjoining lawn widths. The last stone slopes to grade.
      const [x,z]=garden.pt(...lip[0]),n=i?18:16,step=(i?18.719:17.1)/n;
      const at=(t,y=.058)=>[x+t*step,y+b.g(x+t*step,z),z];
      for(let j=0;j<n;j++)b.beam(at(j+.007),at(j+.993,j===n-1?-.079:.058),.169,.135,
        j%3?'#b4aea1':'#afaba4','stone');
    }else bed([[u+1.146,outer],[66.66,outer],[68.88,outer-2.22*h],
      [68.88,near+1.315*h],[67.44,near],[u+5.426,turn],[u+1.146,turn]]);
    for(let j=0;j<5;j++){
      const x=s*(36.37+7.03*j),v=z+(rand()-.5)*5;
      garden.tree(x,v,11.46+rand()*4.55,j%3===0?'willow':j%3===1?'decid':'ginkgo');
      rootPocket(garden,x,v,j===3?.486:.614+.214*seeds[j],randomSeed(470+j+21*i+106*s));
      if(j===2||j===3)continue;
      for(let a=0;a<3;a++){
        const dx=1.173*(a-1),w=.621+.645*seeds[13+j*3+a],y=.556+.417*seeds[44+j*3+a];
        const pz=v+h*(1.136+.885*seeds[j*3+a]);
        courtClump(garden,x+dx,garden.g(x+dx,pz)+y*.659,pz,w,y*.79,w*.916,
          a===2?'#446233':'#405c35','leaf','juniper');
      }
    }
    const old=forcedLOD;
    try{
      forcedLOD=2;
      for(let j=0;j<16;j++){
        const x=s*(35.4+seeds[j]*(u-44.16)),z=near+h*(.141+.669*seeds[j+16]);
        const ground=garden.g(x,z);
        for(let t=0;t<6;t++){
          const dx=.134*sin(t+j),dz=.131*cos(t+j),y=.061+.068*seeds[2*j+t];
          garden.face([[x+dz*.083,ground-.007,z-dx*.083],[x-dz*.083,ground-.007,z+dx*.083],[x+dx,ground+y,z+dz]],
            t%2?'#788743':'#8e9844','leaf');
        }
      }
    }finally{forcedLOD=old}
    garden.bench(s*38,near-h*.811,i?PI:0);
    const benchX=east?(i?63.627:55.81):(i?54.755:56.644);
    garden.bench(s*benchX,turn-h*.836,i?PI:0);
  }
  function eastClearing(){
    const f=onPaving(59.218,8.901),p=[];
    // Leave a direct way across to the monument, and a bypass on either
    // side of the small planted centre for the two north-south paths.
    for(let i=0;i<12;i++){
      const t=i*TAU/12;
      p.push([1.863*sin(t),1.693*cos(t)]);
    }
    f.ground(p,'lawn');
    border(f,p,.219,'#b4aca0',.093);
    f.block(0,0,1.857,1.587);
    for(let i=0;i<9;i++){
      const t=i*TAU/9+.346,h=.387+.135*sin(4.79*i);
      courtClump(f,1.167*sin(t),h*.705,1.021*cos(t),.478,h*.851,.504,i%3?'#536832':'#687a38');
    }
    f.cyl(0,.531,0,.063,.113,1.118,'#705637',8,'bark');
    for(let i=0;i<4;i++){
      const t=i*2.4,y=1.25+.214*i;
      courtClump(f,.371*sin(t),y,.423*cos(t),.796,.731,.818,i%2?'#4e6538':'#4d713b');
    }
    courtClump(f,0,1.998,0,.818,.64,.813,'#567a42');
    rootPocket(f,0,0,1.021,randomSeed(5013));
  }
  // Blend the two corners into the existing 4 m branch of Huiying Road.
  // The exposed joints taper into the paving on either side of the walk.
  function westBend(){
    for(const s of sides){
      const p=[[-101.8,102.38+s*2.01],[-96.237,102.82+s*2.01],
        [-95.132,102.91+s*2.19],[-94.351,102.969+s*2.764],[-93.884,103+s*3.872]];
      b.ground([...p,[-93.701,103],[-101.8,102.38]],'path');
      for(let j=1;j<p.length;j++){
        const [x,z]=p[j-1],[u,v]=p[j],l=hypot(u-x,v-z),n=Math.ceil(l/.928);
        const at=t=>[mix(x,u,t),.049+b.g(mix(x,u,t),mix(z,v,t)),mix(z,v,t)];
        for(let i=0;i<n;i++)b.beam(at(i/n+.006/l),at((i+1)/n-.006/l),.153,.147,
          (i+j)%3?'#b3aea5':'#ada9a4','stone');
      }
      const end=(x,y,z)=>[x,y+b.g(x,z),z];
      b.beam(end(-93.884,.049,103+s*3.882),end(-93.86,-.085,103+s*5.06),.153,.147,'#ada9a4','stone');
    }
  }
  function flowerRows(test,x0,x1,z0,z1) {
    for(let x=x0;x<x1;x+=.771)for(let z=z0;z<z1;z+=.786) {
      const px=x+rand()*.49-.245,pz=z+rand()*.49-.245;
      if(!test(px,pz))continue;
      const h=.439+rand()*.313,base=garden.g(px,pz);
      courtClump(garden,px,base+h*.391,pz,.529,h*.546,.564,rand()>.521?'#476438':'#586e2e');
      if(rand()>.32) {
        const co=rand()>.66?'#d83139':rand()>.31?'#bf162f':'#ed4852';
        courtClump(garden,px,base+h,pz,.113,.097,.116,co,'summerBloom','bloom');
        if(rand()>.521)courtClump(garden,px+.157,base+h-.028,pz+.088,.096,.071,.103,co,'summerBloom','bloom');
      }
    }
  }
  const sector=[];
  for(let j=0;j<=27;j++){
    const t=j/27*PI;
    sector.push([10.349*Math.cos(t),19.432+10.148*Math.sin(t)]);
  }
  ringBed(garden,sector,.798);
  yield 0.64;
  flowerRows((x,z)=>x*x+(z-19.432)**2<9.46**2,-9.14,9.35,20.392,29.066);
  for(const side of sides) {
    const contour=[[side*13.32,19.361],[side*20.11,19.361],[side*20.11,31.832]];
    for(let j=1;j<=10;j++) {
      const t=j*half/10;
      contour.push([side*(14.04+6.07*Math.cos(t)),31.832+6.09*Math.sin(t)]);
    }
    contour.push([side*2.248,37.922],[side*2.248,32.774]);
    for(let j=1;j<=15;j++) {
      const u=j/15;
      contour.push([side*13.32*Math.sin(.1696+(half-.1696)*u),19.361+13.612*Math.cos(.1696+(half-.1696)*u)]);
    }
    contour.pop();
    ringBed(garden,contour,.868);
    flowerRows((x,z)=>{
      const t=x*side;
      return t>3.04&&t<19.16&&x*x+(z-19.361)**2>14.32**2&&
          (t<=14.04||z<31.832||(t-14.04)**2+(z-31.832)**2<5.26**2);
    },side===1?3.16:-19.06,side===1?19.16:-3.04,20.433,37.158);
  }
  // At 00:37 of 你好，新同学, individual red blooms and buds rise from
  // the bed behind the clipped hedge. Interleave taller, slightly bent
  // stems with the lower ground cover, keeping the stone paths clear.
  function frontRoses(){
    const r=randomSeed(51837),old=forcedLOD;
    try{
      forcedLOD=2;
      const leaf=['#618038','#4c692e','#6d873c','#507137'];
      const flower=['#a82a37','#c13448','#d82c38','#db4741'];
      function sprig(x,z){
        const height=.799+.301*r(),yaw=r()*TAU;
        const bush=onPaving(x,z,yaw),dx=(r()-.41)*.164,dz=r()*.171;
        const pt=(t,u=0,v=0)=>[t*dx+u,.169+t*(height-.169),t*dz+v];
        for(const d of [.007,-.006]){
          const v=d>0?.005:.007;
          bush.face([pt(0,d,v),pt(0,-d,-v),pt(1)],'#636834','lawn');
        }
        for(let i=0;i<5;i++){
          const t=.415+i*.116,a=i*2.3999,s=.092+r()*.091;
          const base=pt(t),d=sin(a)*s,w=cos(a)*s,tip=pt(t+.109,d,w);
          const mid=pt(t+.164,d*.513,w*.513);
          const rim=pt(t+.075,d*.486+w*.249,w*.486-d*.249);
          bush.face([base,mid,rim],leaf[i%4],'leaf');
          bush.face([rim,mid,tip],leaf[(i+1)%4],'leaf');
        }
        const size=.072+r()*.046;
        courtClump(bush,dx,height,dz,size,size*.912,size,flower[floor(4*r())],'summerBloom','bloom');
      }
      for(let j=0;j<24;j++){
        const x=(j-11.5)*.626+.271*r(),z=19.432+Math.sqrt(8.34*8.34-x*x)-.325*r();
        sprig(x,z);if(j%3!==1)sprig(x+.294,z+.218);
      }
      for(const side of sides)for(let j=0;j<19;j++){
        const x=side*(3.716+j*.751+r()*.349),z=36.238-r()*1.632;
        sprig(x,z);if(j%3===2)sprig(x+.24,z-.213);
      }
    }finally{forcedLOD=old}
  }
  frontRoses();
  yield 0.72;
  // BC02/04 show small granite balls at the narrow openings and the
  // corners of the crosswalk, and a striped cone by each folded gate.
  function stoneBall(x,z,r){
    // Double stepped granite plinth with a recessed neck, also visible
    // on the west edge of the square in the December 2026 ground view.
    const ball=garden.frame(x,z,0,garden.g(x,z)-(z>34?.041:0));
    ball.cyl(0,r*.109,0,r*.94,r,.276*r,'#afa09a',14,'granite');
    ball.cyl(0,r*.327,0,r*.764,r*.83,r*.184,'#c2b6b0',14,'granite');
    ball.cyl(0,r*.451,0,r*.61,r*.689,r*.127,'#978a82',14,'granite');
    ball.oval(0,r*1.316,0,r,r,r,'#c8beb8','granite',18);
    winterBalls[z>0?0:1].push({ball,r});
    garden.block(x,z,1.57*r,1.57*r,0,2.316*r-ball.g(0,0));
  }
  // Black and white no-parking cones along the west walk. Leave the
  // opening to the side path free. These movable objects are laid out
  // by eye, not tied to the survey of the permanent street furniture.
  const lane=[-4.66,-2.318,.106,2.431,10.421,12.819,15.229,17.738];
  lane.forEach((z,i)=>{
    const x=-27.617+.126*sin(i*4.62),q=onPaving(x,z,.113*sin(i*1.107));
    const rubber='#242b33';
    q.block(0,0,.307,.307,0,.711);
    q.box(0,.031,0,.389,.069,.379,rubber,0,'flat');
    q.cyl(0,.088,0,.137,.16,.072,rubber,10,'flat');
    q.cyl(0,.337,0,.066,.139,.437,'#edf3ef',10,'flat');
    q.cyl(0,.609,0,.047,.068,.118,rubber,10,'flat');
    for(const s of sides)q.rod([s*.036,.645,0],[s*.023,.697,0],.015,rubber,6,'flat');
    q.rod([-.028,.697,0],[.028,.697,0],.014,rubber,6,'flat');
    for(const s of sides){
      const before=signs.length;
      q.sign(0,.332,s*.107,.082,.34,'禁止停车','#244578',null,s===1?0:PI);
      if(signs.length>before)signs[before].slope=-.167;
    }
  });
  function stripeCone(cone){
    cone.box(0,.044,0,.398,.085,.403,'#333739',0,'flat');
    cone.cyl(0,.106,0,.157,.179,.059,'#353c41',10,'flat');
    cone.cyl(0,.646,0,.047,.049,.04,'#38404b',9,'flat');
    const edge=(j,i)=>{
      const t=j*TAU/10,y=i===0?.129:i===6?.641:.138+.082*i+.067*sin(t),r=.181-.207*y;
      return [r*sin(t),y,r*cos(t)];
    };
    for(let i=0;i<6;i++)for(let j=0;j<10;j++)cone.face([edge(j,i),edge(j+1,i),
      edge(j+1,i+1),edge(j,i+1)],i%2?'#e9ece9':'#245498','flat');
    cone.block(0,0,.335,.335,0,.666-cone.g(0,0));
  }
  stoneBall(0,34.826,.219);
  stoneBall(0,-25.762,.224);
  for(const s of sides){
    for(const z of [12.57,17.421])stoneBall(s*19.78,z,.196);
    stripeCone(onPaving(s*(s<0?26.81:32.143),s<0?34.723:35.376,s*.16));
  }
  // The walk follows the outer side of the east troughs. Keep the two
  // breaks across the west cone row, and the full main stair axis open.
  for(let i=0;i<11;i++){
    if(i===4||i===8)continue;
    stripeCone(onPaving(-10.767+.118*sin(i),-33.028-i*2.571,.169*sin(i*4.91)));
  }
  for(const s of sides)stripeCone(onPaving(s*10.316,-60.993,s*.359));
  for(let j=0;j<5;j++){
    const x=43.391+j*1.762,z=30.433+.072*cos(j);
    stripeCone(b.frame(x,z,j*.778,b.g(x,z)));
  }
  // The two square litter bins stand at the corner of the lawn, on
  // the approach from the central door to the east wing (02:15–02:25).
  const binStand=b.frame(36.743,39.721,.021,b.g(36.743,39.721));
  for(const s of sides){
    const f=binStand.frame(s*.333,0);
    steel(f,0,.492,0,.619,.967,.587,'#92928b');
    steel(f,0,.069,0,.68,.129,.617,'#454842');
    steel(f,0,1.121,0,.676,.097,.639,'#b3b7ab');
    steel(f,0,.976,0,.641,.068,.592,'#57594c');
    for(const t of sides){
      steel(f,t*.299,1.026,0,.035,.151,.57,'#acada0');
      const q=f.frame(0,t*.298,t>0?0:PI);
      panel(q,0,.718,.002,.308,.171,s>0?'#3b5867':'#576044','flat',1);
      for(let j=-2;j<=2;j++)panel(q,j*.087,.342,.003,.017,.207,'#5a5a51','flat');
    }
  }
  binStand.block(0,0,1.309,.611);
  // The university planting report shows a pale, scalloped bowl with
  // pink and red flowers and a taller group of violet spikes in the middle.
  function planter(a,x,z,r){
    const q=a.frame(x,z,0,a.g(x,z)),pale='#d8cfb9';
    q.cyl(0,.083,0,.642*r,.735*r,.181,'#b3a893',12);
    q.cyl(0,.351,0,.527*r,.464*r,.429,'#bfb39d',12);
    q.cyl(0,.651,0,.982*r,.487*r,.376,pale,16);
    q.cyl(0,.826,0,1.054*r,1.007*r,.109,'#e8ddc4',16);
    q.cyl(0,.891,0,.926*r,.926*r,.041,'#5e4e42',12);
    courtClump(q,0,.948,0,.841*r,.24,.841*r,'#516d34','leaf','boxwood');
    for(let i=0;i<24;i++){
      const t=TAU*i/24,d=.996*r;
      const tooth=q.frame(d*sin(t),d*cos(t),t);
      tooth.box(0,.789,0,.097,.108,.102,pale);
      if(i%2===1)continue;
      courtClump(q,.672*r*sin(t),1.083+.048*sin(i*3.21),.672*r*cos(t),
        .194,.136,.184,i%6?'#c83044':'#ea81a4','summerBloom','bloom');
    }
    for(let i=0;i<9;i++){
      const t=i*2.4,u=sin(t)*r*.334,v=cos(t)*r*.334,h=1.341+.108*sin(i*1.17);
      q.rod([u*.69,.989,v*.69],[u,h,v],.008,'#55743e',6,'lawn');
      courtClump(q,u,h,v,.049,.143,.051,'#714d96','summerBloom','spike');
    }
    q.block(0,0,1.59*r,1.59*r);
  }
  // Looking north from the podium, two low pink granite rims return
  // around the inner shrubs. Keep the gap behind the stairs walkable.
  function flagBed(s){
    const w=7.882,d=1.047,q=onPaving(s*(2.173+w/2),-9.358);
    const r=randomSeed(16482+s),old=forcedLOD;
    q.block(0,0,w,d);
    q.box(0,.17,0,w-.042,.388,d-.042,'#ac8e7e',0,'granite');
    q.box(0,.362,0,w-.257,.064,d-.257,'#665046',0,'lawn');
    try{
      forcedLOD=2;
      for(const edge of sides){
        for(const short of [false,true]){
          const a=short?q.frame(edge*(w/2-.081),0,edge*half):q.frame(0,edge*(d/2-.081),edge<0?PI:0);
          const n=short?1:7,l=(short?d-.324:w)/n;
          for(let j=0;j<n;j++){
            const x=(j+.5-n/2)*l,hue=j%3?'#c4a593':'#c8ac98';
            a.box(x,.182,0,l-.008,.388,.142,hue,0,'granite');
            a.box(x,.389,0,l-.006,.045,.162,'#d1b5a4',0,'granite');
            const rim=(t,y,z)=>[x+t*(l*.5-.003),y,z];
            a.face([rim(-1,.412,.081),rim(1,.412,.081),rim(1,.439,.054),rim(-1,.439,.054)],
              '#dbbcab','granite');
            a.face([rim(-1,.439,.054),rim(1,.439,.054),rim(1,.439,-.081),rim(-1,.439,-.081)],
              hue,'granite');
          }
        }
      }
      // The evergreen tips curl up and back toward the podium. Keep
      // low gaps and bare grey forks amongst the heavier outer sprays.
      for(let j=0;j<7;j++){
        const x=(j-3)*1.094+.141*(r()-.5),z=(r()-.5)*.252,h=.722+.403*r();
        const plant=q.frame(x,z,0,.387);
        forcedLOD=1;
        courtClump(plant,0,h*.48,0,.739,h*.594,.534,'#3a5835','evergreen','juniper');
        for(let k=0;k<4;k++){
          const a=k*2.4+.912*r(),span=.537+.227*r(),y=h*(.486+.531*r());
          const tip=[span*sin(a),y,span*cos(a)*.706],elbow=[tip[0]*.647,.249,tip[2]*.761];
          const sprig=plant.frame(tip[0]*.835,tip[2]*.84,a,y*.737);
          forcedLOD=2;
          plant.beam([0,0,0],elbow,.042,.04,'#6a584a','bark');
          plant.beam(elbow,tip,.024,.023,'#745e4e','bark');
          courtClump(sprig,0,0,0,.353+.104*r(),.391+.176*r(),.406,
            k===1?'#436035':'#4c683d','evergreen','twig');
          courtClump(sprig,(r()-.5)*.394,.205,.08,.234,.297+.144*r(),.228,
            j===1&&k===2?'#73502e':k===3?'#586a32':'#4c6036','evergreen','twig');
        }
      }
    }finally{forcedLOD=old}
  }
  const poleZ=-12.364;
  function flagPole(x){
    const a=onPaving(x,poleZ),white='#d8dedc',steel='#687477',rope='#dddac8';
    a.cyl(0,.156,0,.19,.23,.307,'#a6a392',10);
    a.continuous(()=>a.cyl(0,3.751,0,.035,.07,7.32,white,10,'metal'));
    a.block(0,0,.286,.288);
    // Forked metal finial, with the sky visible through the centre.
    a.cyl(0,7.39,0,.062,.057,.076,steel,9,'metal');
    for(const side of sides){
      a.beam([side*.058,7.438,0],[0,7.701,0],.024,.058,steel);
      a.beam([0,7.438,side*.058],[0,7.701,0],.058,.024,'#818b89');
    }
    a.cyl(0,7.442,0,.073,.062,.043,'#9a9c93',9,'metal');
    // Two halyard runs meet the cleat. The figure-eight turns sit proud
    // of the pole so they remain legible from the side of the walkway.
    a.box(0,1.411,.072,.041,.145,.048,steel,0,'metal');
    a.beam([0,1.273,.114],[0,1.556,.114],.025,.022,steel);
    for(const side of sides){
      a.beam([0,1.411+side*.141,.114],[0,1.411+side*.172,.13],.023,.022,steel);
      a.beam([side*.034,1.475,.104],[side*.034,7.417,.046],.011,.011,rope,'flat');
    }
    for(let j=0;j<5;j++){
      const sign=j%2?-1:1,z=.13+.004*j,y=1.422+.013*(j-2);
      a.beam([-sign*.029,y-.069,z],[sign*.029,y+.069,z],.011,.012,rope,'flat');
    }
  }
  for(const s of sides) {
    // BC02: round tubs terminate the two lines of long planters. A
    // separate rounded crown fills the gap before the first tall cedar.
    planter(garden,s*13.11,-28.46,.718);
    const tree=front.frame(s*13.834,5.286);
    tree.cyl(0,.812,0,.125,.217,1.787,'#605445',8,'bark');
    tree.block(0,0,.432,.432);
    // Two flaring evergreens at the foot of the steps. Their branches
    // spring from low forks and turn upright, at different heights. A local
    // stream keeps the more open western specimen distinct from the east.
    const r=randomSeed(84+s),colors=['#475f34','#415a3a','#4f663a','#59743b','#41643c'];
    const old=forcedLOD,scale=s<0?1.092:1.116;
    courtClump(tree,0,2.423,0,1.382,2.039,1.317,'#315334','evergreen','cypress');
    try{
      forcedLOD=1;
      for(let k=0;k<14;k++){
        const high=k%3===0,inside=k>=10,t=k*2.39996+.341*s+.301*r();
        const arm=tree.frame(0,0,t),span=(inside?1.373:2.296)+r()*.692;
        const height=(inside?4.258:high?4.172:3.841)+.962*r();
        const sway=.977*(r()-.5),tone=colors[(k+2)%5];
        const point=u=>[sway*u+.153*sin(5.38*u),.523+height*scale*(.369*u+.631*u*u),
          span*(1.862*u-.862*u*u)+.081*sin(4.56*u)];
        const p=point(0),elbow=point(.49),stem=point(.889);
        arm.rod(p,elbow,.072,'#524331',6,'bark');
        arm.rod(elbow,stem,.037,'#65523b',6,'bark');
        const [x,y,z]=point(.613);
        courtClump(arm,x,y,z-.204,.814,1.679,.639,k%2?'#395532':'#476032','evergreen','twig');
        const steps=inside?3:5;
        for(let j=0;j<steps;j++){
          const u=.292+.702*(j+.376*r())/steps,[dx,dy,dz]=point(u);
          const w=(.644+.281*r())*(1.136-.295*u),side=(j%2?1:-1);
          const branch=arm.frame(dx+side*w*.473,dz+.094,side*(.456+.67*r()),dy);
          const depth=.926+.422*r();
          courtClump(branch,0,.067,.037,w,depth,w*.692,j?colors[(k+j)%5]:'#476336','evergreen','twig');
          if(!inside&&j>1){
            forcedLOD=2;
            courtClump(branch,-side*w*.291,depth*.402,.248,w*.447,.568+.31*r(),
              w*.312,high?'#759148':tone,'evergreen','twig');
            forcedLOD=1;
          }
        }
      }
    }finally{forcedLOD=old}
    rect(front,s*25.16,4.54,18.31,8.55,'lawn');
    for(let j=0;j<4;j++){
      const x=s*(16.06+j*5.48);
      const t=j*4.318+s*1.746;
      foregroundCedar(front,x+.254*Math.sin(t),4.437+.317*Math.cos(t),7.123+rand()*1.81,3.816,
        991+j*21+s,false,j%2?'spreading':'fir');
      for(let m=-1;m<=1;m++) {
        const sway=Math.sin(t+m*2.14), bend=Math.cos(2.78*t+m);
        const xx=x+1.513*m+sway*.358,z=6.142+.476*bend;
        const ht=1.275+.37*sway+.168*bend;
        courtClump(front,xx,ht*.51,z,1.33+.137*bend,ht*.641,.883+.129*sway,m<0?'#476b37':'#568043','evergreen','juniper');
        courtClump(front,xx+.742,ht*.396,z+.329,.824,ht*.581,.795,m===1?'#638746':'#547833');
        const h=1.934+.601*bend;
        courtClump(front,xx,h*.441,4.439+.373*sway,1.194,h*.641,.964,m===0?'#365a3b':'#346044');
      }
    }
    courtHedge(front,s*24.36,8.481,18.44,1.023,1.185);
    // Two open lawns, narrow avenue in the middle, ten spear finial poles.
    flagLawn(s);
    flagBed(s);
    for(let j=0;j<5;j++)flagPole(s*(3.351+j*3.908));
    // Each narrow side lawn has one line of clipped yellow-green shrubs.
    // Broken clusters behind the poles leave the lawn visible from the north.
    for(let j=0;j<9;j++){
      const crease=sin(j*4.793+s),z=-8.518+j*2.051+.106*crease,h=.664+.093*sin(j*3.357+1.134*s);
      const sx=s*(15.859+crease*.114);
      courtClump(garden,sx,garden.g(sx,z)+h+.046,z,.953+.088*crease,h,1.03-.123*crease,
        j%3?'#455e30':'#526932','evergreen','boxwood');
      const u=rand(),x=s*(3.785+j*1.59+.072*crease),d=-11.131-.224*crease;
      const base=garden.g(x,d);
      garden.box(x,base+.171,d,.104,.36,.103,'#64523c',u,'bark');
      courtClump(garden,x,base+.619+.131*u,d,.847+.089*u,.713+.141*u,.891+.087*crease,
        j%4?'#4b6336':'#596f36','evergreen','juniper');
    }
    for(let j=0;j<5;j++){
      const x=s*(4.36+j*3.039),z=-15.776+rand(),h=2.631+rand()*.921+.218*sin(j+s);
      const root=onPaving(x,z,j*2.436);
      root.cyl(0,.581,0,.046,.087,1.161,'#5d4b37',7,'bark');
      for(let k=0;k<4;k++){
        const t=2.4*k+j,u=sin(t),v=cos(t),spread=.838+.233*v;
        const tint=(j===2&&s>0)?'#4c532e':k%2?'#3f5c38':'#354e32';
        root.rod([0,.427,0],[1.114*u,h*.63,1.058*v],.041,'#65513c',6,'bark');
        courtClump(root,1.019*u,h*(.576+.159*u),.962*v,spread,h*.398,.993,tint,'evergreen','juniper');
        const sprig=root.frame(1.209*u,1.183*v,t);
        courtClump(sprig,.134*v,h*(.817+.187*u),.107,.506,h*.291,.489,
          k%2?'#466037':'#3d5c36','evergreen','twig',1);
      }
      // Use the lighter core inside the four outer forks. A full crown
      // would hide most of its needle fans inside the surrounding shoots.
      courtClump(root,0,.51*h,0,1.214,.554*h,1.327,'#324f36','evergreen','spire');
    }
  }
  // The dated entrance view shows plain red fabric on these ten poles.
  // One dynamic mesh covers the whole row; the woven edges stay attached
  // to each spear. The length of each horizontal edge is held constant
  // as the travelling wave and the weight of the unsupported end vary.
  function receptionPennants(){
    const n=11,m=4,step=1.897/n,xs=sides.flatMap(s=>Array.from({length:5},(_,i)=>s*(3.351+i*3.908)));
    const bases=xs.map(x=>garden.g(x,poleZ));
    const count=(n+1)*(m+1)*xs.length,positions=new T.BufferAttribute(new Float32Array(count*3),3);
    const fabric=new T.BufferGeometry(),index=[],colors=[];
    const shade=new T.Color();
    for(let k=0;k<xs.length;k++)for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const a=(k*(m+1)+j)*(n+1)+i;
      if(i<n&&j<m)index.push(a,a+n+1,a+1,a+1,a+n+1,a+n+2);
      shade.set(i===0?'#cb3137':j===m||i===n?'#bd1e32':'#e12b3b');
      colors.push(shade.r,shade.g,shade.b);
    }
    positions.setUsage(T.DynamicDrawUsage);
    fabric.setAttribute('position',positions);
    fabric.setAttribute('normal',new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage));
    fabric.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    fabric.setIndex(index);
    fabric.boundingSphere=new T.Sphere(V3(1,6.271,poleZ),21.446);
    const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,transparent:true});
    material.forceSinglePass=true;
    const mesh=new T.Mesh(fabric,material),[cx,cz]=garden.pt(0,poleZ);
    mesh.name='主楼广场节庆红旗';mesh.visible=false;garden.add(mesh);
    let last=-100;
    function shape(t){
      let cursor=0;
      for(let k=0;k<xs.length;k++){
        const phase=xs[k]*.371+sin(xs[k]*1.39)*.548,wind=sin(t*1.53+phase*.274);
        for(let j=0;j<=m;j++){
          const v=j/m;
          let x=xs[k]+.049,y=bases[k]+7.104-v*1.271,z=poleZ;
          positions.setXYZ(cursor++,x,y,z);
          for(let i=1;i<=n;i++){
            const u=i/n,angle=5.657*u-4.817*t+phase-v*.363;
            // Integrate the cloth's tangent for the downward drape and
            // out-of-plane folds without stretching it away from its pole.
            const drop=.538-.198*wind-.114*u+.16*cos(angle+.24)+.046*v;
            const twist=.358*wind+.592*sin(angle)+.17*sin(phase+2.41*u);
            const dxz=step*cos(drop);
            x+=dxz*cos(twist);z+=dxz*sin(twist);y-=step*sin(drop);
            positions.setXYZ(cursor++,x,y,z);
          }
        }
      }
      updateCloth(fabric);
    }
    shape(0);
    B.tick((t,dt,ctx)=>{
      const d=(ctx.x-cx)**2+(ctx.z-cz)**2;
      // The everyday walk has bare finials even in leaf-on conditions.
      // Raise the fabric only for the two plaza events, including rehearsals.
      mesh.visible=!ctx.indoor&&d<165**2&&typeof eventsUI!=='undefined'&&!!eventsUI.plazaFlags?.();
      if(!mesh.visible)return;
      material.opacity=smooth((165**2-d)/(165**2-137**2));
      if(material.opacity<.001){mesh.visible=false;return}
      if(typeof profile==='object'&&profile?.still)return;
      if(t>=last&&t-last<(d<66**2?.041:.123))return;
      shape(t);last=t;
    });
  }
  receptionPennants();
  yield 0.86;
  // 主楼广场石像、花岗岩基座和献花。
  function memorial() {
    const p=garden;
    p.block(0,0,3.844,3.503);
    for(let j=0;j<4;j++) {
      const w=23.104-.674*j,d=18.186-.672*j,h=.139*(j+1);
      p.box(0,h-.111,1.534,w,.154,d,j%2?'#c2a495':'#bf9e8a');
      p.box(0,h-.033,1.534,w+.033,.066,d+.037,'#ddc1af');
      p.step(0,1.534,w,d,h);
    }
    for(let j=0;j<2;j++){
      const size=8.364-j*1.174,h=.744+.189*j;
      p.box(0,h-.109,0,size,.169,size,'#bc8d79');
      p.box(0,h-.021,0,size+.018,.042,size+.026,'#d9aa93');
      p.step(0,0,size,size,h);
    }
    // Stagger the polished rose granite courses. The darker core remains
    // visible through the joints and along the bevels of the two caps.
    p.box(0,1.121,0,3.854,.379,3.689,'#b6938c',0,'granite');
    p.box(0,2.959,0,3.595,3.32,3.455,'#906e68',0,'granite');
    for(let i=0;i<4;i++) {
      const f=p.frame(0,0,i*half),w=i%2===0?3.6:3.46;
      const dz=i%2===0?1.732:1.803;
      for(let j=0;j<5;j++){
        const yy=1.312+j*.72,h=j===4?.427:.709;
        for(let t=0;t<(j%2?5:4);t++){
          const left=Math.max(0,t-(j%2?.5:0)),right=Math.min(4,t+1-(j%2?.5:0));
          f.box(((left+right)/2-2)*w/4,yy+h/2,dz,w/4*(right-left)-.011,h,.02,
            (j+i+t)%2===0?'#c2a29b':'#be9e97',0,'granite');
        }
      }
    }
    function capStone(y,top,w,d,cut,col){
      p.box(0,(y+top-cut)/2,0,w,top-y-cut,d,col,0,'granite');
      const rim=(x,z,h)=>[[-x,h,z],[x,h,z],[x,h,-z],[-x,h,-z]];
      const lo=rim(w/2,d/2,top-cut),hi=rim(w/2-cut,d/2-cut,top);
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        p.face([lo[i],lo[j],hi[j],hi[i]],col,'granite');
      }
      p.face(hi,col,'granite');
    }
    capStone(4.619,4.923,3.19,3.04,.024,'#bf9f98');
    capStone(4.923,5.16,2.31,2.23,.039,'#cec6ba');

    // 毛泽东. Model the narrow copper strokes in relief, with dark returns
    // down to the stone. Coordinates run across and down each letter.
    function lettering(cx,strokes){
      for(const [width,...path] of strokes){
        const pts=path.map(([u,v])=>[cx+(u-50)*.0041,4.087-v*.00542]);
        const normals=pts.slice(1).map(([x,y],i)=>{
          const dx=x-pts[i][0],dy=y-pts[i][1],l=Math.hypot(dx,dy);
          return [-dy/l,dx/l];
        });
        const edges=pts.map(([x,y],i)=>{
          const [a,b]=normals[i-1]||normals[0],[u,v]=normals[i]||normals[i-1];
          const r=width*.0005/(1+a*u+b*v);
          return sides.map(s=>[x+s*(a+u)*r,y+s*(b+v)*r,1.782]);
        });
        function edge(a,b){
          p.face([[a[0],a[1],1.733],[b[0],b[1],1.733],b,a],'#512c23','bronze');
        }
        for(let i=1;i<edges.length;i++){
          const [a,b]=edges[i-1],[c,d]=edges[i];
          p.face([a,c,d,b],'#873c30','bronze');
          edge(a,c);edge(d,b);
        }
        edge(edges[0][1],edges[0][0]);
        edge(...edges[edges.length-1]);
      }
    }
    lettering(-.73,[
      [29,[9,16],[45,12],[85,4]],[27,[8,39],[90,35]],[29,[1,65],[98,57]],
      [38,[42,12],[42,87],[44,94],[51,96],[83,96],[91,93],[94,78]]
    ]);
    lettering(0,[
      [34,[6,7],[22,18]],[34,[1,33],[17,43]],[38,[7,91],[22,55]],
      [28,[29,8],[87,8],[76,22],[55,34],[27,44]],[30,[38,10],[52,25],[72,37],[98,44]],
      [27,[33,56],[91,56]],[29,[25,74],[99,74]],[37,[61,41],[61,99]]
    ]);
    lettering(.73,[
      [29,[3,21],[99,21]],[33,[46,2],[29,30],[10,51],[90,51]],
      [38,[53,32],[53,90],[50,96],[32,95]],[34,[32,63],[19,78],[3,89]],
      [34,[70,64],[85,76],[96,88]]
    ]);
    for(const [text,y,w,h] of [['MAO  ZE  DONG',3.218,2.86,.245],['1893–1976',2.936,2.1,.225]]){
      p.sign(-.009,y-.013,1.751,w,h,text,'#69463c',null,0,'serif');
      p.sign(0,y,1.77,w,h,text,'#893f32',null,0,'serif');
    }
    if(typeof staticItem==='function'){
      const sculpture=courtFigure(p,true),distant=courtFigure(p,false);
      const mesh=new T.Mesh(sculpture,solidMat);
      mesh.name='主楼广场 · 毛泽东石像';
      staticItem(mesh);
      savedMeshes.at(-1).rounded=[sculpture,distant,distant,distant];
    }
    for(const s of sides)for(const t of sides) {
      p.box(s*4.702,.71,t*3.348,.53,.247,.501,'#675f55',0,'metal');
      p.box(s*4.702,.848,t*3.348,.458,.047,.397,'#ffe6bc',0,'lit');
      p.light(s*4.702,.904,t*3.348,1.56,'#ffe1b3');
    }
    courtPowder(B,p,'主楼基座',51216,65,(strip,ridge,r)=>{
      for(const s of sides){
        // A lee pocket beside the floodlight, a shallow rim at the
        // floral tributes and an exposed strip under the capstone.
        ridge(p,s*1.97,.933,.178,.382,3.85,.138+.058*r());
        ridge(p,s*1.589,.933,1.988,.327,1.023,.121,half);
        ridge(p,s*4.341,.556,3.555,.408,1.024,.132);
        ridge(p,s*3.694,.744,-.18,.231,3.224,.062);
        ridge(p,s*1.689,4.619,0,.197,3.227,.082);
        ridge(p,0,4.619,s*1.633,.19,3.51,.073,half);
        ridge(p,s*1.806,.556,4.361,.452,2.58+.643*r(),.117,half);
        for(let j=0;j<4;j++){
          const x=s*(10.537-.337*j-.81*r()),z=10.446-.336*j;
          ridge(p,x,(j+1)*.139,z,.255,.983+1.411*r(),.067+.051*r(),half);
        }
      }
    });
    // Four commemorative bouquets and floral baskets resting on the front
    // podium ledge right against the plinth. No extra collision volumes.
    const saved=forcedLOD;
    try{
      forcedLOD=2;
      const r=randomSeed(18931976);
      const leafTones=['#2d5830','#3b6c39','#4d7e43','#366335'];
      function leafBlade(f,x,y,z,ang,len,w,leanZ,col){
        const tipX=x+sin(ang)*len,tipY=y+cos(ang)*len,tipZ=z+leanZ;
        const midX=(x+tipX)*.5,midY=(y+tipY)*.5,midZ=(z+tipZ)*.5+.018;
        const px=cos(ang)*w,py=-sin(ang)*w;
        f.face([[x,y,z],[midX+px,midY+py,midZ],[tipX,tipY,tipZ],[midX-px,midY-py,midZ]],col,'evergreen');
      }
      function wrappedBouquet(x,z,yaw,h,paper,paperHi,ribbon,palette){
        const f=p.frame(x,z,yaw,.933);
        const coneH=h*.64,topR=h*.26,botR=.042,midR=botR+(topR-botR)*.4+0.012;
        // Tapered wrapping paper cone, satin ribbon tie and flared backing collar.
        f.cyl(0,coneH*.5,0,topR,botR,coneH,paper,10,'flat');
        f.cyl(0,coneH*.38,0,midR,midR-.006,.036,ribbon,10,'flat');
        for(const s of sides){
          f.face([[s*.015,coneH*.36,midR+.002],[s*.048,coneH*.36,midR+.002],
            [s*.078,coneH*.14,midR+.016],[s*.042,coneH*.12,midR+.012]],ribbon,'flat');
        }
        for(let i=-2;i<=2;i++){
          const a=i*.46,r0=topR*.92,r1=topR*1.28,h1=coneH+h*(.31-.04*abs(i));
          f.face([
            [sin(a-.24)*r0,coneH*.84,-cos(a-.24)*r0],
            [sin(a+.24)*r0,coneH*.84,-cos(a+.24)*r0],
            [sin(a+.14)*r1,h1,-cos(a+.14)*r1-.02],
            [sin(a-.14)*r1,h1,-cos(a-.14)*r1-.02]
          ],i%2?paperHi:paper,'flat');
        }
        // Layered green leaves peeking around the paper cuff.
        for(let i=0;i<8;i++){
          const t=(i/7-.5)*2.1,ang=t*.68+(r()-.5)*.14;
          leafBlade(f,sin(ang)*.05,coneH*.92,-cos(ang)*.03,ang,.16+r()*.08,.038+r()*.012,-.03+.06*(i%2),leafTones[i%4]);
        }
        for(let i=0;i<4;i++){
          const t=i*PI*.5+.4;
          f.oval(sin(t)*topR*.56,coneH+.025,cos(t)*topR*.48,.075,.055,.065,leafTones[i%4],'evergreen',7);
        }
        // Rounded colorful flower cluster domes.
        for(let i=0;i<13;i++){
          const ring=i<5?1:i<11?.55:0,t=i*2.39996+r()*.25;
          const rad=topR*.82*ring;
          const fx=sin(t)*rad,fz=cos(t)*rad*.82+.02;
          const fy=coneH+.045+(1-ring)*.10+r()*.035;
          const sz=.041+r()*.019;
          f.oval(fx,fy,fz,sz,sz*.82,sz,palette[i%palette.length],'flat',7);
        }
      }
      function flowerBasket(x,z,yaw,h,cuffColor,palette,tall){
        const f=p.frame(x,z,yaw,.933);
        const potH=tall?.31:.27,rTop=tall?.152:.138,rBot=tall?.114:.102;
        // Woven basket pot, rim, festive wrapping paper collar & front ribbon.
        f.cyl(0,potH*.5,0,rTop,rBot,potH,'#5a4333',10,'wood');
        f.cyl(0,potH,0,rTop+.015,rTop+.012,.034,'#785a43',10,'wood');
        f.cyl(0,potH+.048,0,rTop*1.26,rTop*.96,.105,cuffColor,10,'flat');
        f.face([[-.036,potH+.03,rTop+.008],[.036,potH+.03,rTop+.008],
          [.028,.045,rBot+.014],[-.028,.045,rBot+.014]],'#be2b31','flat');
        f.face([[-.012,potH+.02,rTop+.012],[.012,potH+.02,rTop+.012],
          [.01,.055,rBot+.017],[-.01,.055,rBot+.017]],'#e7c365','flat');
        // Fanning green palm/fern fronds behind the blooms.
        const fronds=tall?13:10;
        for(let i=0;i<fronds;i++){
          const u=(i/(fronds-1)-.5)*2,ang=u*.92+(r()-.5)*.08;
          const len=(h-potH)*(.74+.26*(1-abs(u)*.55)+r()*.08);
          leafBlade(f,u*.09,potH+.06,-.04,ang,len,.046+r()*.014,-.06-.05*(1-abs(u)),leafTones[i%4]);
        }
        for(let i=0;i<6;i++){
          const t=i*TAU/6+.2;
          f.oval(sin(t)*rTop*.72,potH+.095,cos(t)*rTop*.58,.085,.068,.075,leafTones[i%4],'evergreen',8);
        }
        // Multi-tiered commemorative flower dome rising in front of the fronds.
        const count=tall?22:17,span=h-potH-.14;
        for(let i=0;i<count;i++){
          const tier=i/count,t=i*2.39996+r()*.22;
          const spread=(tall?.24:.20)*(1-tier*.62)+.03;
          const fx=sin(t)*spread,fz=cos(t)*spread*.68+.045;
          const fy=potH+.10+tier*span*.88+(r()-.5)*.035;
          const sz=(tall?.052:.046)+r()*.022*(1-tier*.35);
          f.oval(fx,fy,fz,sz,sz*.84,sz,palette[i%palette.length],'flat',7);
        }
      }
      wrappedBouquet(-1.16,2.00,.14,.56,'#eed682','#f6e6a8','#b92e34',
        ['#f5c93d','#faf4e2','#f0a46e','#f2d864','#e96d6b']);
      wrappedBouquet(-.58,2.04,-.08,.62,'#9ec4d6','#bdd9e7','#47749c',
        ['#f8f4ea','#eb92a4','#f3d778','#d082ae','#f5efe2']);
      flowerBasket(.16,2.05,.04,1.06,'#ba3236',
        ['#c92834','#ec7d2a','#f4cb38','#df5a7c','#f7f3e8','#d83d3b'],true);
      flowerBasket(.96,2.05,-.12,.84,'#e7c496',
        ['#ee7a28','#d64d7e','#f3c93b','#cc313d','#f7f2e6'],false);
    }finally{forcedLOD=saved}
  }
  memorial();
  function approachSnow(k,strip,ridge,r){
    const tips=randomSeed(20493+k);
    for(const {ball,r:radius} of winterBalls[k]){
      // Snow adheres to the spherical top, leaving a scalloped wet line
      // on the granite. The outer skirt terminates inside the stone.
      const ground=ball.g(0,0),phase=r()*TAU;
      strip(ball,radius<.2?16:28,t=>{
        const a=t*TAU,dx=sin(a),dz=cos(a);
        const end=.967+.067*sin(3*a+phase)+.039*sin(7*a)+.118*(r()-.5);
        const cap=(u,depth,tint)=>{
          const v=end*u,d=radius+depth;
          return [dx*d*sin(v),radius*1.316+d*cos(v),dz*d*sin(v),tint+9*r()];
        };
        return [cap(1,-.014,155),cap(.94,.005+.006*r(),196),cap(.81,.009+.006*r(),215),
          cap(.54,.013+.008*r(),221),cap(.244,.017+.005*r(),225)];
      },true,[0,radius*2.316+.021,0]);
      if(radius<.2)continue;
      // An interrupted collar on the downwind half, followed by the
      // crumbs left by the shovel. Keep the exposed band at the base.
      strip(ball,28,t=>{
        const a=t*TAU,dx=sin(a),dz=cos(a);
        const raised=max(0,.376+.474*sin(a+phase)+.17*sin(4*a)+.328*(r()-.5));
        const at=(d,h,c)=>[dx*d,ground+h*raised-.005,dz*d,c];
        return [at(radius+.047+.077*raised+.032*r(),0,163),at(radius+.035+.035*raised,.029,212),
          at(radius+.006,.063,196),at(radius*.78,.044,161),at(radius*.70,0,145)];
      },true);
      for(let j=0;j<3;j++){
        const t=TAU*r(),d=radius+.112+.152*r();
        ridge(ball,d*sin(t),ground,d*cos(t),.096+.122*r(),.129+.127*r(),.039+.038*r(),t+half);
      }
    }
    for(const {cut,l,h,foot,rim,inside,side,centre} of winterRims[k]){
      const n=Math.ceil(l/(centre?.131:l>8?.268:.129));
      // A bronze dormant perimeter between the two green returns, as
      // seen through the south gap. Keep the chipped granite toe visible.
      strip(garden,n,(t,i)=>{
        const noise=i&&i<n?r:()=>.5;
        const tip=h+.012+.048*noise(),q=noise()-.5;
        const at=(d,y,c)=>[...cut(t,d,y),[...c,MM.evergreen]];
        const leaf=(v)=>centre?[83*v,52*v,34*v]:[57*v,94*v,36*v];
        const row=[
          at(inside+.061,h-.027,leaf(.868)),at(inside+.149,h+.009+.039*noise(),[168,179,176]),
          at(rim-.329,tip+.012*noise(),[197,208,214]),at(rim-.089+.056*q,tip,[176,184,181]),
          at(rim+.003+.027*q,h-.039-.061*noise(),leaf(1.16+.541*q)),
          at(rim-.041+.041*noise(),h*.54+.158*q,leaf(.973+.47*(noise()-.5))),
          at(rim-.061+.037*noise(),foot-.014+.051*noise(),leaf(.66+.38*noise()))
        ];
        return side>0?row:row.reverse();
      });
      // Clipped boxwood still has fine shoots projecting through the
      // snow. Set each base inside the live hedge and curl the end out
      // over the lip. This also breaks the silhouette from a low eye.
      const count=round(l*(centre?4.3:l>8?2.74:11.16));
      for(let i=0;i<count;i++){
        const t=(i+.21+.58*tips())/count;
        const exposed=tips()<.624,w=(.017+.028*tips())/l;
        const tint=centre?[107,63,37,MM.evergreen]:[68,98,39,MM.evergreen];
        const y=h-(exposed?.069:.136+.318*tips());
        const lift=.034+.058*tips(),reach=rim+.018+.032*tips();
        strip(garden,1,u=>{
          const m=(2*u-1)*side;
          return [[...cut(t+m*w,rim-.081,y-.044),tint],
            [...cut(t+m*w*.54,reach,y+lift+.023*m),tint]];
        });
      }
      // Deepest beside a joint, petering out before the next run.
      const length=centre?1.12:2.071,parts=max(1,round(l/length));
      for(let j=0;j<parts;j++){
        if(r()<.29)continue;
        const t=(j+.261+.478*r())/parts;
        const [x,y,z]=cut(t,rim+.016+.036*r(),0),[u,,v]=cut(t+.01,rim+.02,0);
        const angle=atan2(u-x,v-z);
        ridge(garden,x,y,z,.176+.236*r(),l/parts*(.511+.819*r()),.047+.084*r(),angle);
        if(r()>.68)ridge(garden,x+side*.109*cos(angle),y,z-side*.109*sin(angle),
          .143+.169*r(),.349+.487*r(),.027+.052*r(),angle+.189);
        if(tips()<.44){
          const d=side*(.168+.121*tips());
          ridge(garden,x+d*cos(angle),y,z-d*sin(angle),.094+.098*tips(),
            .112+.164*tips(),.032+.031*tips(),angle-.566+1.135*tips());
        }
      }
    }
  }
  courtPowder(B,garden.frame(0,29.9),'主楼南花坛',51213,58,(...args)=>approachSnow(0,...args));
  courtPowder(B,garden.frame(0,-20),'主楼北花坛',51214,56,(...args)=>approachSnow(1,...args));
  yield 0.94;

  // Blue enamel crowns with white glass globes, visible on the approach
  // to the main hall. These four standards are much taller than path lights.
  function crownLamp(a,x,z,h) {
    const q=a.frame(x,z,0,a.g(x,z));
    const navy='#17406d',blue='#2b6897',ivory='#e1e4da';
    // Keep the mast, arms, cups and globes together. Only the small
    // collars and base screws may disappear on the walk across the square.
    q.continuous(()=>{
      q.cyl(0,.145,0,.392,.474,.318,'#aaa39a',12,'granite');
      q.cyl(0,.315,0,.403,.403,.071,'#c6c3b9',12,'granite');
      q.cyl(0,.823,0,.207,.31,.943,navy,12,'metal');
      q.cyl(0,h*.44,0,.117,.192,h*.817,ivory,12,'metal');
    });
    for(const [height,radius,width] of [[.408,.343,.101],[1.204,.241,.073],[1.286,.222,.086],
        [h-1.827,.184,.174],[h-1.703,.198,.069],[h-.489,.353,.111]]){
      q.cyl(0,height,0,radius,radius,width,blue,12,'metal');
    }
    for(let i=0;i<8;i++){
      const p=q.frame(0,0,i*PI/4);
      p.beam([0,.458,.296],[0,1.177,.212],.039,.025,blue);
      p.box(0,.383,.36,.042,.058,.041,'#787d7b',0,'metal');
    }
    q.continuous(()=>{
      q.cyl(0,h-.936,0,.366,.194,1.624,blue,12,'metal');
      q.cyl(0,h-.163,0,.611,.364,.378,navy,16,'metal');
      for(let j=0;j<11;j++){
        // Three staggered tiers of milk-glass globes on curved blue arms.
        const arm=q.frame(0,0,j*TAU/10),r=!j?0:j%2?.792:1.108;
        const ht=h+(!j?1.146:j%2?.791:.418),radius=j?.238:.273;
        const elbow=[0,h-.118,r*.901];
        arm.rod([0,h-.306,0],elbow,.069,navy);
        arm.rod(elbow,[0,ht-.206,r],.058,blue);
        arm.cyl(0,ht-.221,r,.151,.113,.168,blue,10,'metal');
        arm.oval(0,ht,r,radius,radius*1.06,radius,'#ffedc9','lit',10);
      }
    });
    q.light(0,h+.588,0,3.19,'#ffdc9b');
    q.block(0,0,.672,.672);
  }
  // BC02 south, short white rail sections run along the tree screen.
  // Black feet stand clear of the side lanes, benches and branch paths.
  function lowRail(s,z0,z1){
    const q=onPaving(s*31.15,(z0+z1)*.5,half),l=z1-z0,cream='#d5dddb';
    const posts=[-l*.5,0,l*.5];
    q.continuous(()=>{
      for(const x of posts){
        const y=q.g(x,0);
        steel(q,x,y+.052,0,.339,.109,.372,'#394043');
        q.box(x,y+.325,0,.082,.536,.082,cream);
      }
      for(const y of [.159,.561])for(const x of [posts[0],posts[2]])
        q.beam([0,y,0],[x,y+q.g(x,0),0],.058,.043,cream,'stone');
    });
    for(const x of posts){
      const y=q.g(x,0);
      steel(q,x,y+.548,0,.094,.063,.094,'#41769b');
      q.box(x,y+.613,0,.123,.081,.121,cream);
    }
    const halfCount=round(l/.591);
    for(let i=1-halfCount;i<halfCount;i++)if(i){
      const x=i*.5*l/halfCount;
      q.box(x,q.g(x,0)+.367,0,.031,.389,.032,cream);
    }
    q.block(0,0,l+.146,.172,0,.654-q.g(0,0));
  }
  // Low sprays at the foot of the existing conifers along the two side
  // paths. Use the same openings as the screen in courtFringes.
  function lowerBoughs(s){
    const old=forcedLOD,r=randomSeed(7291+s);
    try{
      forcedLOD=2;
      for(const [a,b] of [[-15.82,1.59],[13.348,32.607]])for(let j=0;j<8;j++){
        const z=a+(b-a)*j/7;
        if(min(abs(z+5.62),abs(z-21.52))<1.72)continue;
        const f=onPaving(s*(32.737+.199*sin(j)),z);
        for(let k=0;k<6;k++){
          const t=k*2.4+j,h=.752+r()*.877;
          const q=f.frame(.433*sin(t),.433*cos(t),t);
          courtClump(q,0,h,0,.274+r()*.168,.413+r()*.297,.679+r()*.209,
            k%3?'#345c37':'#446b42','evergreen','fan');
        }
      }
    }finally{forcedLOD=old}
  }
  for(const s of sides) {
    // The outer islands are long lawns with rounded granite edges. The
    // photographed trees are mostly mature cedars, with the lamps on grass.
    const gl=garden.frame(s*41.976,-45.46), bed=[];
    // The west stair projects into the outer walk. Keep the inner edge
    // and all tree positions, pulling just the west kerb clear of its toe.
    const inset=s<0?2.064:0,w=9.664-inset,d=19.385,r=4.042;
    for(let i=0;i<4;i++)for(let k=0;k<=6;k++) {
      const a=PI*.5*(i+k/6);
      const x=inset+(i===0||i===3?1:-1)*(w-r),z=(i<2?1:-1)*(d-r);
      bed.push([x+r*Math.cos(a),z+r*Math.sin(a)]);
    }
    gl.ground(bed,'lawn');
    // A recessed joint separates neighbouring capstones. Reuse the lower
    // dark run, but replace the second overlaid run with bevelled tops.
    border(gl,bed,.201,'#777b7b',.064);
    const saved=forcedLOD;
    try{
      forcedLOD=2;
      for(let j=0;j<bed.length;j++) {
        const [x,z]=bed[j],[u,v]=bed[(j+1)%bed.length];
        const length=Math.hypot(u-x,v-z),count=Math.ceil(length/1.198);
        const at=(t,d,y)=>{
          const a=x+(u-x)*t+(v-z)*d/length,b=z+(v-z)*t-(u-x)*d/length;
          return [a,y+gl.g(a,b),b];
        };
        for(let k=0;k<count;k++){
          const t=k/count+.008/length,q=(k+1)/count-.008/length;
          const col=['#c2bcb5','#bbb8af','#cac5bc'][(j+k)%3];
          gl.face([at(t,-.074,.159),at(q,-.074,.159),at(q,.074,.159),at(t,.074,.159)],col);
          for(const d of sides)gl.face([at(t,d*.074,.159),at(q,d*.074,.159),
            at(q,d*.099,.129),at(t,d*.099,.129)],col);
        }
      }
    }finally{forcedLOD=saved}
    for(let k=0;k<5;k++) {
      const z=-15.061+k*7.503;
      const x=s*(1.882+rand()*2.28),r=randomSeed(6463+s*17+k);
      gl.tree(x,z,k===0?11.93:15.43+rand()*2.64,k===0?'decid':'pine',k===2||k===4?'spreading':undefined);
      rootPocket(gl,x,z,.866,r);
      if(k>0&&k<4){
        const u=-s*(.85+rand()*1.42);
        // The mature leaders on either side rise above the lamp globes
        // and the central cornice in the south approach, as in the footage.
        const emphasis=s<0?k===2:k===3;
        const dz=z-2.869+(emphasis&&s<0?2.246:0);
        const height=(emphasis?(s<0?22.146:22.504):14.638)+rand()*(emphasis?1.041:2.846);
        gl.tree(u,dz,height,'pine','fir');
        rootPocket(gl,u,dz,emphasis?1.087:.735,r);
      }
      if(k===1||k===4)for(let j=0;j<3;j++){
        const u=-s*(4.856+r()*1.323),d=.701+r()*.451;
        courtClump(gl,u,.587+gl.g(u,z),z-.91+1.23*j,d,d*.763,d*.903,j%2?'#476933':'#375737','evergreen','boxwood');
      }
      // Keep the openings between the two rows of trunks and the empty
      // middle of the lawn. Short woody sprays taper toward the lamps.
      if(k===0||k===2||k===4){
        const u=x-.687*s,v=z+(k===4?-1:1)*1.853;
        const f=gl.frame(u,v,0,gl.g(u,v));
        for(let j=0;j<6;j++){
          const b=f.frame(0,0,j*2.4+r()*.6),h=.487+r()*.617;
          const run=.496+r()*.583;
          b.beam([0,.017,0],[.118,h*.76,run],.038,.039,'#645340','bark');
          courtClump(b,.087,h*.603,run,.511,h*.461,.581,
            j%2?'#34533b':'#476644','evergreen','juniper');
        }
      }
    }
    if(s<0){
      for(const z of [-14.23,5.69,13.02])gl.bench(-6.712,z,-half);
      gl.bench(1.189,20.655,0);
    }else for(let k=0;k<4;k++)gl.bench(10.936,-14.27+9.327*k,half);
    for(const z of [-11.341,11.135]) crownLamp(gl,-s*8.451,z,10.217);
    garden.tree(s*34.64,-22.249,12.84,'willow');
    // The east pair frames the opening without intruding on the seven
    // treads. Both lamps stand on the inward edge of a planting bed.
    for(const [x,z] of [[s*38.32,23.436],[s*42.46,68.72]]){
      // The little islands formerly across the axis of the covered links
      // now finish the existing rows; the corner can be crossed on foot.
      if(z<30){
        rect(b,x,z,6.919,6.24,'lawn');
        border(b,[[x-3.44,z-3.1],[x-3.44,z+3.1],[x+3.44,z+3.1],[x+3.44,z-3.1]],.122,'#aba498');
      }
      b.tree(x,z,6.6+rand()*1.59,'pine','screen');
      courtHedge(b,x,z+1.57,4.714,.756,.97);
    }
    for(const z of [-7.3,20.11])garden.lamp(s*28.685,z,5.38);
    for(const z of [-17.35,4.53,24.131]) garden.bench(s*29.072,z,-s*half);
    // Large trees frame the court, leaving the central 44 metres open.
    for(let i=0;i<2;i++){
      const z=i===0?-5.62:21.52;
      grove(s,i,z);
    }
    lowerBoughs(s);
    for(const [a,b] of [[-14.68,-9.34],[-6.756,-1.147],[13.31,18.806],[20.577,25.893],[27.169,32.72]])lowRail(s,a,b);
    for(const z of [86.215,112.58]) b.lamp(s*72.612-2,z,5.46);
    const xx = s===1?86.416:-92.975;
    for(const z of [18.13,29.88,44.81,56.11]) b.tree(xx,z,10+rand()*3,'ginkgo');
  }
  eastClearing();westBend();
  // Edge of the two little groves where Huiying Road turns into the west walk.
  const leafSeed=randomSeed(92077);
  for(const [x,z] of [[-86.341,91.697],[-79.844,95.911],[-90.459,110.933],
    [-84.846,111.746],[-80.61,113.96],[-89.42,118.77]])rootPocket(b,x,z,.798,leafSeed);
}
