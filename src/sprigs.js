// Solid tips on the low, player-facing forks of the existing trees. The
// canopy still supplies the silhouette and its shadow at every distance.
// The +Z axis follows the last limb. Dimensions are in metres.
function sprigGeometry(type){
 const pos=[],index=[],rgb=[],paint=new T.Color(),random=randomSeed(929);
 const winter=type.startsWith('snow'),willow=type.endsWith('Willow'),pine=type.endsWith('Pine');
 const fruit=type==='fruit';
 const wood=winter?0x60493b:0x75614a;
 function point(p,c,light=1){
  pos.push(p.x,p.y,p.z);
  paint.set(c).multiplyScalar(light);
  rgb.push(round(255*sat(paint.r)),round(255*sat(paint.g)),round(255*sat(paint.b)));
  return pos.length/3-1
 }
 function quad(a,b,c,d){index.push(a,b,c,b,d,c)}
 function pole(a,b,r,s,c,n=5){
  const d=b.clone().sub(a).normalize();
  const u=V3(abs(d.x)<.9?1:0,abs(d.x)<.9?0:1,0);
  u.addScaledVector(d,-u.dot(d)).normalize();
  const v=V3().crossVectors(d,u),base=pos.length/3;
  for(let i=0;i<n;i++){
   const normal=u.clone().multiplyScalar(cos(i*TAU/n)).addScaledVector(v,sin(i*TAU/n));
   const k=.8+.18*normal.y;
   point(a.clone().addScaledVector(normal,r),c,k);
   point(b.clone().addScaledVector(normal,s),c,k);
   const l=base+2*i,m=base+2*((i+1)%n);
   quad(l,m,l+1,m+1)
  }
 }
 function bead(p,size,h,c,rounder=false,snowAngle){
  // Ovoid buds have two shoulders. A third ring rounds the cherries
  // and the little pockets of snow caught between the needles.
  const n=rounder?7:5,rows=rounder?3:2;
  // Spread each cap along its shoot. Stagger the three rings so the
  // powder curves over the needles at the same triangle count.
  const snow=snowAngle!==undefined,ux=snow?cos(snowAngle):0,uz=snow?sin(snowAngle):0;
  if(snow)p=p.clone().add(V3(.046*ux,0,.046*uz));
  // Give each fruit a shallow crown and a narrower base. Offset the
  // rings by half a facet so no two side edges stack in silhouette.
  const twist=fruit?71*p.z:0;
  const base=point(p.clone().setY(p.y-h*.5),c,.5);
  const top=point(p.clone().setY(p.y+h*(fruit?.391:.5)),c,fruit?.803:1.13);
  for(let row=0;row<rows;row++){
   const v=(row+1)/(rows+1),r=size*(fruit?[.689,1.026,.767][row]:sin(PI*v)),y=p.y-h*.5*cos(PI*v);
   for(let j=0;j<n;j++){
    const a=TAU*(j+(rounder ? .46*row : 0))/n+twist;
    let q;
    if(snow){
     const edge=sin(3*a+snowAngle),f=r*(1+.065*edge);
     const side=f*cos(a)*(.82+.24*v),run=f*sin(a)*(1.43-.27*v);
     q=V3(p.x+side*uz+run*ux,y+.003*edge-.05*run,p.z-side*ux+run*uz)
    }else q=V3(p.x+r*cos(a),y,p.z+r*sin(a));
    const blush=fruit&&row===2&&j<2;
    const i=point(q,blush?0xf17b52:c,.56+.62*v);
    const k=j===n-1?i+1-n:i+1;
    if(!row)index.push(base,i,k);
    else quad(i-n,i,k-n,k);
    if(row===rows-1)index.push(top,k,i)
   }
  }
 }
 // Three strips across a twig make a rounded snow lip. Keep it above
 // the wood and taper each end so wind-scoured junctions remain visible.
 function limb(a,b,r,s){
  pole(a,b,r,s,wood);
  if(!winter||abs(b.y-a.y)>1.4*hypot(b.x-a.x,b.z-a.z))return;
  const d=V3(b.z-a.z,0,a.x-b.x).normalize();
  const tone=0xd6e2e9;
  for(let i=0;i<5;i++){
   const f=i*.25,t=.063+.879*f,axis=a.clone().lerp(b,t);
   const width=mix(r,s,t)*(1.5+random()*.73)*(i===0||i===4?.37:1);
   axis.y+=mix(r,s,t)*.77;
   point(axis.clone().addScaledVector(d,-width),tone,.75);
   const k=point(axis.clone().setY(axis.y+width*.89),0xf3f5f4);
   point(axis.clone().addScaledVector(d,width),tone,.93);
   if(i){quad(k-4,k-3,k-1,k);quad(k-3,k-2,k,k+1)}
  }
 }
 function flower(p,a,cup){
  const count=cup?8:5,shade=cup?0xc06878:0xd67c91;
  const scale=.81+.33*random();
  const tilt=.12+.43*random();
  for(let j=0;j<count;j++){
   const bearing=a+j*(cup?2.39996:TAU/5),outer=cup&&j<5;
   const h=(cup?outer?.085:.117:.019)*scale*(.9+random()*.26);
   const w=(cup?outer?.083:.049:.039)*scale;
   const along=V3(cos(bearing),0,sin(bearing)),side=V3(-along.z,0,along.x);
   const tip=cup?0xfff9e4:0xffced6;
   const base=point(p,shade,.85);
   // The outer magnolia tepals flare. Cherry petals finish with a notch.
   for(let k=1;k<=3;k++){
    const t=k/3,width=w*(cup?[0,.256,.329,.097]:[0,.183,.443,.39])[k];
    const mid=p.clone().addScaledVector(along,w*(cup?.76*t+.24*t*t:t));
    mid.y+=h*(cup?sin(1.37*t):t*t)+w*t*tilt*cos(bearing-a);
    mid.x+=h*t*tilt*cos(a);mid.z+=h*t*tilt*sin(a);
    const lip=k===3&&!cup?.005:.002;
    const c=k===1?cup?0xf0b6b1:0xf2a5b3:tip;
    const left=mid.clone().addScaledVector(side,-width);
    const right=mid.clone().addScaledVector(side,width);
    left.y+=lip;right.y+=lip;
    const f=point(left,c,.88);
    if(k===3)mid.addScaledVector(along,cup?.006:-lip);
    point(mid,k===3?0xfff4ed:c,1.08);point(right,c,.92);
    if(k>1){quad(f-3,f-2,f,f+1);quad(f-2,f-1,f+1,f+2)}
    else index.push(base,f,f+1,base,f+1,f+2)
   }
  }
  bead(p.clone().setY(p.y+.017*scale),cup?.013:.007,cup?.056:.024,0xeabc62)
 }
 // A fan is folded on radial ribs, never painted onto a rectangle.
 function fan(p,a,scale,yellow){
  const direction=V3(cos(a),.35*random()-.2,sin(a)).normalize();
  const base=p.clone().addScaledVector(direction,.046*scale);
  const c=yellow?0xeecc46:0x84ad43;
  pole(p,base,.0018,.0011,c,3);
  const centre=point(base,yellow?0xb88a26:0x4c742e);
  const roll=.264*sin(4.6*a);
  for(let j=0;j<=10;j++){
   const t=(j-5)/5,angle=a+t*1.03,length=(j===5?.061:.083-.009*t*t)*scale;
   const edge=base.clone().add(V3(cos(angle),direction.y-.31+.42*t*t+roll*t,sin(angle)).multiplyScalar(length));
   const k=point(base.clone().lerp(edge,.54).setY(base.y+.54*(edge.y-base.y)+(j%2?.003:-.001)),c,j%2?1.08:.91);
   point(edge,yellow?0xffdf6a:0xa4c552,j%2?1:.88);
   if(j){index.push(centre,k-2,k);quad(k-2,k-1,k,k+1)}
  }
 }
 function blade(p,a,len,width,lift,c,plane){
  const d=V3(cos(a),lift,sin(a)).normalize(),w=V3(-d.z,.31*sin(6*a),d.x).normalize();
  const base=point(p,c,.65);
  const outline=plane?[.32,.89,.48,.99,.43,.51,.21]:[.41,.86,1,.7];
  const arch=fruit?.092+.061*cos(2*a):.151;
  for(let i=0;i<outline.length;i++){
   const t=(i+1)/(outline.length+1),u=width*outline[i];
   const mid=p.clone().addScaledVector(d,t*len);
   mid.y+=len*sin(PI*t)*arch;
   const v=mid.clone().setY(mid.y+(fruit?.17:.27)*u);
   const k=point(v.clone().addScaledVector(w,-u),c,.89);
   point(mid,fruit?0x81a049:c,fruit?.93:1.27);point(v.clone().addScaledVector(w,u),c,.72);
   if(!i)index.push(base,k,k+1,base,k+1,k+2);
   else{quad(k-3,k-2,k,k+1);quad(k-2,k-1,k+1,k+2)}
  }
  const end=point(p.clone().addScaledVector(d,len),c,1.14);
  index.push(end-3,end-2,end,end-2,end-1,end)
 }
 function cluster(p,a,i){
  if(type==='magnolia'||type==='cherry'){
   flower(p,a,type==='magnolia');
   if(type==='cherry'){
    const q=p.clone().add(V3(.049*cos(a),.032,.049*sin(a)));
    pole(p,q,.002,.0016,wood,3);flower(q,a+1.5,false)
   }
  }else if(pine){
   // The needles grow around the axis of the shoot. Successive fans
   // twist towards the tip and bend down under the snow.
   const dir=V3(.085*cos(a),winter?-.004:.023,.085*sin(a));
   const tip=p.clone().add(dir);
   pole(p,tip,.0042,.0028,wood,4);
   for(let j=0;j<28;j++){
    const angle=j*2.41+a,l=.086+.078*random(),t=.13+.87*random();
    const spread=.61+random()*.48,twist=a+.52*t-.25,ca=cos(twist),sa=sin(twist);
    const c=cos(angle),s=sin(angle),side=spread*c;
    const r=V3(-sa*side,spread*s*(winter?.52:.66)-.04,ca*side);
    const base=p.clone().addScaledVector(dir,t);
    const q=base.clone().addScaledVector(r,l).addScaledVector(dir,.54+.41*t);
    const mid=base.clone().lerp(q,.42);mid.y+=.009;
    const w=V3(.0046*sa*s,.0046*c,-.0046*ca*s);
    const k=point(base.clone().sub(w),0x1d4536);
    point(base.clone().add(w),0x254b37);
    point(mid.clone().addScaledVector(w,-.71),0x356145);
    point(mid.clone().addScaledVector(w,.71),0x2c503a);
    point(q,j%3?0x4e7453:0x678151);
    quad(k,k+1,k+2,k+3);index.push(k+2,k+3,k+4)
   }
   if(winter)bead(p.clone().setY(p.y+.021),.057+.013*sin(4.71*i),.05+.008*cos(1.7*i),0xe5ebef,true,a);
   if(!i){
    // A hanging cone closes towards the tip. Its bracts spiral around
    // a woody core instead of forming a stack of identical rings.
    bead(p.clone().setY(p.y-.045),.021,.101,0x593925);
    for(let j=0;j<24;j++){
     const t=j/24,angle=j*2.4+a;
     const u=V3(cos(angle),0,sin(angle)),v=V3(-u.z,0,u.x);
     const centre=p.clone().addScaledVector(u,.011).setY(p.y-.008-.076*t);
     const tip=centre.clone().addScaledVector(u,.01+.01*sin(t*PI)).setY(centre.y-.018);
     const k=point(centre,0x624430);
     point(tip.clone().addScaledVector(v,.012),0xc49c71);
     point(tip.clone().addScaledVector(u,.004).setY(tip.y-.004),0x93663f);
     point(tip.clone().addScaledVector(v,-.012),0xb5885c);
     index.push(k,k+1,k+2,k,k+2,k+3)
    }
   }
  }else if(winter){
   const q=p.clone().setY(p.y+.019);
   bead(q,.009,.05,0x955e3d);
   if(!willow&&i%2===0){
    const end=p.clone().add(V3(.018,-.144,.022));
    pole(p,end,.0019,.0011,wood,3);bead(end,.021,.043,0x754d32)
   }
  }else if(willow){
   const young=type==='springWillow',late=type==='goldWillow';
   const colors=late?[0xb3a52e,0xd29632,0xdfba42]:young?[0x8ea340,0x95ab47,0x849737]:[0x3d6f37,0x699341,0x568136];
   // Alternate blades along the stem. Catkins emerge before the full
   // length of the spring leaves, and late autumn sheds some blades.
   const end=p.clone().add(V3(.052*cos(a),-.221-.142*random(),.052*sin(a)));
   pole(p,end,.0038,.0016,wood,4);
   for(let j=0;j<6;j++){
    if(late&&(i+j)%3===0)continue;
    const q=p.clone().lerp(end,(j+.74)/6);
    blade(q,a+j*2.91,young?.092:.153,.01,young?-.72:-1.67,colors[(i+j)%3],false);
    if(young&&j===2)bead(q.clone().setY(q.y-.022),.012,.057,0xe8d991)
   }
  }else if(type==='fan'||type==='gold'){
   for(let j=0;j<4;j++)fan(p,a+j*1.64,.78+random()*.38,type==='gold')
  }else{
   const autumn=type==='amber',plane=type==='plane'||autumn;
   const color=autumn?[0xe48e28,0xb14529,0xcd6b23]:type==='spring'?[0xa8bb47,0x92b647,0xb2c665]:
    [0x3e753d,0x679440,0x78a84a];
   for(let j=0;j<4;j++){
    blade(p,a+j*2.39,.103+random()*.08,plane?.066:.041,.47-random()*.98,color[(j+i)%3],plane)
   }
   if(fruit){
    for(let j=0;j<2;j++){
     const q=p.clone().add(V3(.025*(2*j-1),-.059-random()*.037,.022));
     const scale=1+.143*sin(1.87*i+3.4*j);
     pole(p,q,.0018,.0012,0x57642b,3);
     bead(q,.012*scale,.024*scale,j?0xab3829:0xd45331,true)
    }
   }
  }
 }
 const elbow=V3(.055,.063,.29),end=V3(-.012,willow?-.535:.132,.66);
 limb(V3(0,0,0),elbow,pine?.009:.015,pine?.007:.01);
 limb(elbow,end,pine?.007:.01,.005);
 for(let i=0;i<5;i++){
  const t=(i+.21)/5,side=i%2?-1:1,p=elbow.clone().lerp(end,t);
  const dir=i*2.38+.81;
  const q=p.clone().add(V3(side*(.114+.113*random()),(willow?-.12:.027)+.125*random(),.089+.109*random()));
  limb(p,q,.006,.0027);cluster(q,dir,i);
  if(i%2===0){
   const base=p.clone().lerp(q,.4),tip=base.clone().add(V3(side*.042,.073,-.097));
   limb(base,tip,.004,.0018);
   if(type==='magnolia'||type==='cherry')bead(tip,.016,.061,type==='magnolia'?0xc07178:0xe398ae);
   else cluster(tip,dir+1.26,i+5)
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('color',new T.Uint8BufferAttribute(rgb,3,true));
 g.setIndex(index);g.computeVertexNormals();g.computeBoundingSphere();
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
 mat.customProgramCacheKey=()=>'dut-twig-1';
 mat.onBeforeCompile=shader=>{
  light(shader);
  shader.uniforms.twigTime=uniforms.uTime;
  shader.vertexShader='uniform float twigTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   float breeze=sin(twigTime*1.56+instanceMatrix[3].x*.37+instanceMatrix[3].z*.52);
   transformed.x+=breeze*.021*position.z*position.z;
  `)
 };
 function plant(x,y,z,a,kind){
  // The old, flat sprays sometimes end right against a wall. Leave the
  // solid extension off there, including its full length and wind swing.
  if(overlaps(solids,x+.48*sin(a),z+.48*cos(a),.92))return;
  const key=floor(x/size)*256+floor(z/size);
  let cell=cells.get(key);
  if(!cell){cell=[];cells.set(key,cell)}
  cell.push(x,y,z,a,kind)
 }
 const paint=new T.Color();
 function pool(type){
  let mesh=groups.get(type);
  if(!mesh){
   mesh=new T.InstancedMesh(sprigGeometry(type),mat,20);
   mesh.name=type;mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;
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
 let lastX,lastY,lastZ,lastReach,lastSeason;
 function update(t,dt,ctx){
  const cam=ctx.camera;
  if(!cam||ctx.indoor||ctx.ride||visualOptions.conserve||tinyDevice){
   root.visible=false;lastReach=0;return
  }
  // Preserve detail with a telephoto lens. A full 3-D distance check
  // prevents an overhead flight from submitting every twig below it.
  const s=ctx.season,reach=(quality===2?13.8:quality===1?10:6)*clamp(57/cam.fov,1,1.74);
  const {x,y,z}=cam.position,dot=rotation.dot(cam.quaternion);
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
    for(let k=0;k<cell.length;k+=5){
     const a=cell[k],b=cell[k+1],c=cell[k+2];
     const d=(x-a)**2+(y-b)**2+(z-c)**2;
     if(d>=reach*reach)continue;
     bound.center.set(a,b,c);
     if(!frustum.intersectsSphere(bound))continue;
     const row=stock[visible.length]??={};
     row.x=a;row.y=b;row.z=c;row.d=d;row.yaw=cell[k+3];row.kind=cell[k+4];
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
   const seed=sin(row.x*38.1+row.z*17.5),hue=cos(row.z*9.24+row.y);
   const mesh=pool(type),n=mesh.count++;
   transform.position.set(row.x,row.y,row.z);
   transform.rotation.set(.123*seed,row.yaw+.31*seed,.28*hue,'YXZ');
   transform.scale.setScalar((1.03+.21*seed)*fade);
   transform.updateMatrix();mesh.setMatrixAt(n,transform.matrix);
   paint.setRGB(1+.11*hue,1+(s===2?.16:.094)*hue,1+.133*seed);
   mesh.setColorAt(n,paint);
   mesh.visible=root.visible=true
  }
  for(const mesh of groups.values())if(mesh.visible){
   mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true
  }
 }
 function finish(){
  if(!cells.size)return;
  for(const [key,values] of cells)cells.set(key,new Float32Array(values));
  if(typeof firstFrame!=='undefined')firstFrame.anticipate(pool('spring'));
  B.add(root);B.tick(update)
 }
 return {plant,finish}
}
