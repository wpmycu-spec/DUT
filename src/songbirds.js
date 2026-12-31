// Eurasian tree sparrows and magpies on the quiet edges of campus paths.
// Each species shares one indexed mesh. Pivots and profiles are in mm,
// measured from the feet. Local +Z runs towards the bill, +Y is up.
function songbirdShape(magpie){
 const scale=magpie?.001:.00054;
 const positions=[],colors=[],indices=[],parts=[],weights=[];
 const dye=new T.Color();
 const dark=magpie?'#1c2531':'#463332',white=magpie?'#f0ede1':'#f4dfbc';
 const back=magpie?'#223948':'#815133',crown=magpie?'#1b222c':'#9a5a31';
 const pin=magpie?'#254b5d':'#65432f',belly=magpie?'#f1eee1':'#d8b991';
 // Consecutive rings are perpendicular to the shaft. Single vertices
 // close the poles without collapsed triangles or seams on the cheeks.
 function sweep(joint,a,b,w,h,rows,n){
  const axis=V3(...b).sub(V3(...a)).normalize();
  const u=abs(axis.x)<.93?V3(1,0,0):V3(0,1,0);
  u.addScaledVector(axis,-u.dot(axis)).normalize();
  const v=V3().crossVectors(axis,u);
  let last=-1,prev=0;
  for(const [t,r,c,dz=0] of rows){
   const x=mix(a[0],b[0],t),y=mix(a[1],b[1],t),z=mix(a[2],b[2],t)+dz;
   const count=r?n:1,base=positions.length/3;
   dye.set(c);
   for(let i=0;i<count;i++){
    const s=r*w*cos(TAU*i/n),d=r*h*sin(TAU*i/n);
    positions.push((x+s*u.x+d*v.x)*scale,(y+s*u.y+d*v.y)*scale,(z+s*u.z+d*v.z)*scale);
    colors.push(dye.r,dye.g,dye.b);parts.push(joint,0,0,0);weights.push(255,0,0,0)
   }
   if(prev)for(let i=0;i<n;i++){
    const l=last+i%prev,k=last+(i+1)%prev,p=base+i%count,q=base+(i+1)%count;
    if(prev>1)indices.push(l,k,p);
    if(count>1)indices.push(k,q,p)
   }
   prev=count;last=base
  }
 }
 function oval(j,a,b,w,h,c,n=8){
  sweep(j,a,b,w,h,[[0,0,c],[.12,.65,c],[.4,1,c],[.68,.94,c],[.91,.55,c],[1,0,c]],n)
 }
 function feather(j,a,b,w,h,c,tip=c,n=7){
  sweep(j,a,b,w,h,[[0,0,c],[.21,.91,c],[.58,1,c],[.94,.58,tip],[1,0,tip]],n)
 }
 function claw(j,a,b,r,c){
  sweep(j,a,b,r,r,[[0,0,c],[.09,1,c],[.89,.71,c],[1,0,c]],5)
 }
 // The breast is full at the front. The rump tapers down into the
 // central rectrices. Keep a pale belly below the dark magpie bib.
 sweep(0,[0,51,0],[0,165,0],52,88,[
  [0,0,magpie?'#bfbdaf':'#bca27d',5],[.07,.55,belly,8],[.21,.8,belly,7],[.37,.96,belly,2],
  [.48,1,magpie?white:'#c9a57d',-3],[.59,.98,back,-5],[.74,.91,back,-4],
  [.91,.62,back,5],[1,0,back,12]],16);
 oval(0,[0,magpie?81:97,60],[0,158,44],36,32,dark,12);
 sweep(1,[0,122,59],[0,202,59],43,46,[
  [0,0,dark,7],[.11,.6,dark,8],[.28,.9,dark,4],[.51,1,dark],
  [.62,.977,crown],[.73,.91,crown],[.89,.65,crown],[.97,.36,crown],[1,0,crown]],16);
 // Two mandibles meet along a fine warm gape. The sparrow's bill is
 // short and conical, the magpie's upper mandible extends over the tip.
 const tip=magpie?158:133;
 feather(1,[0,161,92],[0,153,tip],11,6.5,'#29272a','#131825',9);
 feather(1,[0,150,92],[0,153,tip-3],9,5,magpie?'#353239':'#916646','#292628');
 for(let i=-2;i<=2;i++){
  const end=(magpie?314:177)-(magpie?19:3)*abs(i);
  feather(2,[i*6,104,-48],[i*14,123-abs(i)*2,-end],11,3.2,
   magpie?i%2?'#25434c':'#265866':i%2?back:pin,magpie?'#283653':pin)
 }
 for(const side of [-1,1]){
  const wing=side<0?3:5,foot=side<0?7:8;
  if(!magpie){
   oval(1,[31*side,135,62],[35*side,166,55],11,24,white,10);
   oval(1,[41*side,143,52],[42*side,157,49],3.5,8,'#332827');
   feather(0,[30*side,130,34],[37*side,151,-2],8,8,white)
  }
  oval(1,[34*side,159,77],[36*side,177,76],7.9,9,magpie?'#465360':'#342927');
  oval(1,[38*side,161,78],[39*side,175,78],5.6,6,'#0d1015');
  oval(1,[44*side,168,80],[44*side,172,80],1.1,1.7,'#ffffff',5);
  // Each overlapping flight feather keeps a distinct tip in silhouette.
  // The wrist unfolds separately, slightly behind the upper arm.
  oval(wing,[35*side,129,45],[43*side,107,-83],18,39,back,12);
  // The secondaries overlap the inner trailing edge, hiding the gap
  // between the wrist and the body as the flight feathers fan out.
  for(let i=0;i<4;i++){
   const c=magpie?i%2?'#2f5569':'#223b4d':i%2?'#8f613b':'#69402a';
   feather(wing,[(47-i)*side,121,18-i*16],[(52-i*2)*side,79-i*2,-23-i*21],6.5,12,c,magpie?'#1a3145':'#b9906a',6)
  }
  for(let i=0;i<7;i++){
   const color=magpie?i<3?'#254158':'#205467':i%2?'#583629':'#875c3d';
   feather(wing+1,[(47+i)*side,128-i*4,-21],[(38+i*1.2)*side,130-i*9,(magpie?-162:-134)+i*7],
    5.1,8.2,color,magpie?'#1c2d42':'#644536')
  }
  feather(wing,[40*side,143,43],[54*side,120,-68],13,25,magpie?white:'#ad7241',magpie?'#cedce4':'#724528',10);
  for(let i=0;i<3;i++){
   const c=magpie?i===0?white:pin:i===1?'#76442e':'#b68454';
   feather(wing,[55*side,128-i*8,18],[54*side,128-i*11,-64+i*6],5.8,7.8,c,magpie?c:white)
  }
  const x=19*side,skin=magpie?'#3a3840':'#9c6550';
  claw(foot,[x,76,6],[x,38,-12],5,skin);
  claw(foot,[x,42,-12],[x,3,4],3.4,skin);
  for(const toe of [-1,0,1,2])
   claw(foot,[x,4,3],[x+(toe===2?1:toe*10),1.8,toe===2?-12:toe?20:27],1.9,skin)
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.setAttribute('skinIndex',new T.Uint16BufferAttribute(parts,4));
 g.setAttribute('skinWeight',new T.Uint8BufferAttribute(weights,4,true));
 g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
 return {g,scale,magpie}
}

function songbirdRig(shape,material){
 const mesh=new T.SkinnedMesh(shape.g,material);
 const bones=[];
 function joint(parent,x,y,z){
  const node=new T.Bone();
  node.position.set(x,y,z).multiplyScalar(shape.scale);
  parent.add(node);bones.push(node);return node
 }
 const chest=joint(mesh,0,113,0),head=joint(chest,0,22,42),tail=joint(chest,0,-6,-61);
 for(const s of [-1,1])joint(joint(chest,s*36,23,31),s*11,-17,-63);
 for(const s of [-1,1])joint(mesh,s*19,74,6);
 mesh.bind(new T.Skeleton(bones));
 mesh.frustumCulled=false;mesh.visible=false;
 const roll=new T.Quaternion(),axis=V3(0,0,1);
 function pose(t,look,peck,lift,flap,bank){
  const breath=sin(t*3.7)*.013;
  chest.rotation.x=(shape.magpie?.626:.75)*peck+breath*(1-peck)-.12*lift;
  chest.position.y=(113-(shape.magpie?0:14)*peck)*shape.scale;
  head.rotation.set(.61*peck-.042*lift,look*(1-peck)*(1-lift),-.073*look);
  tail.rotation.x=.085+.074*sin(4.36*t)-.14*peck-.13*lift;
  for(let i=0;i<2;i++){
   const s=i*2-1,arm=bones[3+i*2],wrist=bones[4+i*2];
   const flex=sin(flap-.79);
   arm.rotation.set(.05*lift,-s*1.34*lift,(s*(.16+sin(flap)*1.04)+bank)*lift,'ZYX');
   arm.scale.z=1+.24*lift;
   arm.quaternion.multiply(roll.setFromAxisAngle(axis,-s*1.39*lift));
   wrist.rotation.set(lift*.39*flex,-s*.22*lift,0);
   bones[7+i].rotation.x=1.49*lift
  }
 }
 return {mesh,pose}
}

// On either side of a short patch of clear paving, choose two safe
// feeding spots. Do not step on water, fly through a fence or reserve
// collision space. This uses a separate seed from the campus builders.
function songbirdSites(B){
 const sites=[],random=randomSeed(32049);
 const paths=[
  // name, first landing, preferred flight vector, number, magpies
  ['湖东',-328.6,-317,.5,-5.6,3],['湖阶',-396,-324,4.9,4.1,1,true],
  ['湖北',-359,-414,6,-.8,2,true],['湖畔',-335,-232,-4.5,-4,3],
  ['彩虹桥',-400.5,-446.6,-5,2.8,2,true],['七舍',-357.8,-80,-.65,-5.6,3],
  ['青云路',-289,-89,-.1,5.6,2],['主楼',-7.1,61,5.9,.4,2,true],
  ['主楼东',27.4,29.6,2,5.7,3],['伯川',10.8,263.4,5.9,-.5,3],
  ['喷泉',90.4,232.8,5.5,1.8,2,true],['校门',-100,162.3,5,-2.6,2],
  ['南门',346.4,539.5,-5.5,1,2,true],['体育馆',304,166,-5.6,-1.5,2],
  ['田径场',162,311,-5.6,.8,2,true],['五食堂',-488.2,-307.2,.07,-5.4,3],
  ['书阳路',-52.5,-166,.12,-6,2,true],['令希',-851,-462,-6,-2,3]
 ];
 for(const [name,x,z,dx,dz,count,big=false] of paths){
  const birds=[],length=hypot(dx,dz),fx=dx/length,fz=dz/length;
  const site={name,x,z,big,birds};
  for(let i=0;i<count;i++){
   const offset=(i-(count-1)*.5)*(big?1.38:.73),forward=(random()-.5)*1.34;
   const a=x+fz*offset+fx*forward,b=z-fx*offset+fz*forward;
   // A player can walk right up to a bird. Require room for the wings,
   // and keep the contact shadow off the edge of a riser.
   const radius=big?.32:.21;
   const safe=(u,v,y)=>B.free(u,v,radius)&&abs(B.floor(u,v)-y)<.038;
   const flat=(u,v,y)=>safe(u,v,y)&&safe(u+radius,v,y)&&safe(u-radius,v,y)&&
    safe(u,v+radius,y)&&safe(u,v-radius,y);
   const y=B.floor(a,b);
   if(!flat(a,b,y))continue;
   for(const angle of [0,.49,-.49,1.08,-1.08,PI]){
    const vx=dx*cos(angle)+dz*sin(angle),vz=dz*cos(angle)-dx*sin(angle);
    const u=a+vx,v=b+vz,h=B.floor(u,v);
    if(!flat(u,v,h)||abs(h-y)>.54)continue;
    let valid=true;
    // Takeoffs are independent. Both ends must be on the same side
    // of an earlier flight line, with enough room for two open wings.
    for(const p of birds){
     const d0=(a-p.x)*p.vz-(b-p.z)*p.vx,d1=(u-p.x)*p.vz-(v-p.z)*p.vx;
     if(d0*d1<=0||min(abs(d0),abs(d1))<(big?.77:.37)*length){valid=false;break}
    }
    if(!valid)continue;
    for(let k=1;k<16;k++){
     const t=k/16,px=a+t*vx,pz=b+t*vz;
     if(!B.free(px,pz,radius)||B.floor(px,pz)>mix(y,h,t)+.28){valid=false;break}
    }
    if(!valid)continue;
    const phase=6*random();
    birds.push({x:a,z:b,y,vx,vz,vy:h-y,phase,away:false,start:null,
     size:.94+random()*.106,yaw:atan2(vx,vz),rest:TAU*random()});
    break
   }
  }
  if(birds.length)sites.push(site)
 }
 return sites
}

function buildSongbirds(B){
 const sites=songbirdSites(B);
 if(!sites.length)return;
 const root=new T.Group();root.name='林间小鸟';B.add(root);
 const cloth=new T.MeshLambertMaterial({vertexColors:true});
 campusClothingLight(cloth);
 const types=[false,true].map(big=>{
  const shape=songbirdShape(big);
  const actors=Array.from({length:big?2:3},()=>{
   const rig=songbirdRig(shape,cloth);
   rig.mesh.name=big?'喜鹊':'树麻雀';root.add(rig.mesh);
   return rig
  });
  return {actors,big,chosen:[]}
 });
 // One instanced contact pass across both species. It disappears
 // continuously as the toes leave the path.
 const alpha=new Uint8Array(24*24*4);
 for(let i=0;i<576;i++){
  const x=(i%24-11.5)/12,z=(floor(i/24)-11.5)/12;
  alpha.set([255,255,255,round(255*sat(1-x*x-z*z)**2)],i*4)
 }
 const soft=new T.DataTexture(alpha,24,24);
 soft.magFilter=soft.minFilter=T.LinearFilter;soft.needsUpdate=true;
 const shadows=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-PI/2),
  new T.MeshBasicMaterial({map:soft,color:0x342c28,opacity:.41,transparent:true,depthWrite:false,
   polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),5);
 shadows.name='爪下软影';shadows.frustumCulled=false;
 shadows.instanceMatrix.setUsage(T.DynamicDrawUsage);
 root.add(shadows);
 const frustum=new T.Frustum(),vp=mat4(),area=new T.Sphere(V3(),.58),shadow=new T.Object3D();
 const nearer=(a,b)=>a.priority-b.priority;
 let frame=0;
 root.visible=false;
 B.tick((t,dt,ctx)=>{
  frame++;
  // Do not make a flock disappear in front of the player at dusk.
  const shelter=ctx.night>.81||ctx.rain>.87;
  if(ctx.indoor||ctx.ride||!root.visible&&shelter){
   root.visible=false;return
  }
  const viewer=ctx.person,cam=ctx.camera;
  const reach=cam?clamp(.606/Math.tan(cam.fov*PI/360),1,2.1):1;
  let ready=false;
  shadows.count=0;
  for(const pool of types)pool.chosen.length=0;
  for(const {big,birds,x,z} of sites){
   const range=(big?37:21)*reach;
   if((x-ctx.x)**2+(z-ctx.z)**2>(range+9)**2)continue;
   const pool=types[+big];
   for(const a of birds){
    if(shelter&&a.seen!==frame-1)continue;
    const dir=a.away?-1:1,goal=+a.away;
    const px=a.x+goal*a.vx,pz=a.z+goal*a.vz;
    if(a.start===null&&viewer&&!viewer.flying&&abs(viewer.y-a.y-goal*a.vy)<1.2&&
       (viewer.x-px)**2+(viewer.z-pz)**2<(big?2.56:1.85)**2)
     a.start=t;
    const flight=big?1.41:1.17;
    const u=a.start===null?0:sat((t-a.start)/flight);
    const motion=4*u*(1-u),spread=smooth(motion*2.7),fraction=goal+dir*smooth(u);
    const beat=t+a.phase,period=big?3.91:3.37,cycle=beat%period;
    const hop=sat(cycle/.31),skip=4*hop*(1-hop)*(1-spread);
    const high=motion*(big?2.04:1.86)+skip*(big?.081:.055);
    const h=(floor(beat/period)%2?1:-1)*(smooth(hop)-.5)*(big?.27:.14)*(1-spread);
    const posX=a.x+fraction*a.vx+h*sin(a.rest),posZ=a.z+fraction*a.vz+h*cos(a.rest);
    if(u===1){a.away=!a.away;a.start=null}
    const y=a.y+a.vy*fraction;
    const d2=(posX-ctx.x)**2+(posZ-ctx.z)**2+(y+high-ctx.h)**2;
    if(d2>range*range)continue;
    let reflected=false;
    if(cam){
     if(!ready){frustum.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));ready=true}
     area.center.set(posX,y+high+.1,posZ);
     reflected=!frustum.intersectsSphere(area);
     if(reflected&&!ctx.mirrorWater)continue
    }
    // Zooming in at the bridge can also reach the far shore. Finish
    // motion for every candidate before assigning the five rigs. Prefer
    // the main view, with a small margin against swaps between peers.
    a.priority=(reflected?range*range+1:0)+d2*(a.seen===frame-1?.9:1);
    a.posX=posX;a.posZ=posZ;a.level=y;a.high=high;a.u=u;
    a.cycle=cycle;a.spread=spread;
    pool.chosen.push(a)
   }
  }
  for(const {actors,big,chosen} of types){
   if(chosen.length>actors.length){
    chosen.sort(nearer);chosen.length=actors.length
   }
   for(let i=chosen.length;i<actors.length;i++)actors[i].mesh.visible=false;
   for(let i=0;i<chosen.length;i++){
    const a=chosen[i],{posX,posZ,high,u,cycle,spread}=a;
    a.seen=frame;
    const rig=actors[i],mesh=rig.mesh,beat=t+a.phase,flight=big?1.41:1.17;
    const peck=(1-spread)*smooth(1-abs(cycle-1.43)/.29);
    const yaw=a.rest+.33*sin(beat*.83)+.09*sin(beat*2.84);
    // Pick the side of the turn once. Re-selecting the shortest arc
    // from a bobbing head can reverse the body midway through takeoff.
    const heading=mix(yaw,nearAng(a.rest,a.yaw+(a.away?PI:0)),spread);
    const y=spread?a.level:B.floor(posX,posZ);
    mesh.visible=true;mesh.position.set(posX,y+high+.002,posZ);
    mesh.scale.setScalar(a.size);
    mesh.rotation.set((u-.5)*.82*spread,heading,.07*spread*sin(u*TAU),'YXZ');
    const look=.54*Math.tanh(2.73*sin(beat*1.86))+.29*sin(beat*2.57);
    rig.pose(beat,look,peck,spread,TAU*(big?4.51:7.88)*flight*u,.16*sin(u*TAU));
    if(high<.35){
     const r=(big?.36:.21)*a.size*(1-high/.35);
     shadow.position.set(posX,y+.004,posZ);shadow.rotation.y=heading;
     shadow.scale.set(r*.72,1,r);shadow.updateMatrix();
     shadows.setMatrixAt(shadows.count++,shadow.matrix)
    }
   }
  }
  root.visible=types[0].chosen.length+types[1].chosen.length>0;
  if(!root.visible)return;
  shadows.visible=shadows.count>0;
  if(shadows.visible)shadows.instanceMatrix.needsUpdate=true
 });
 return sites
}
