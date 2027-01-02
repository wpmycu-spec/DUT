// The lower hull of the shoe in its ankle frame. Keep one profile per
// loaded geometry. A change of LOD must not switch pivots mid-stride.
const campusSoles=new WeakMap();
function campusTreads(geometry,names,rest){
 if(!geometry)return {};
 const cached=campusSoles.get(geometry);
 if(cached)return cached;
 const {position,skinIndex,skinWeight}=geometry.attributes;
 const result={};
 const left=names.indexOf('ShoeL'),right=names.indexOf('ShoeR');
 const shoes={L:{rim:[],points:new Map()},R:{rim:[],points:new Map()}};
 for(let j=0;j<position.count;j++){
  const id=skinIndex.getX(j);
  if(id!==left&&id!==right)continue;
  const ankle=id===left?rest.ShoeL:rest.ShoeR;
  const {rim,points}=id===left?shoes.L:shoes.R;
  const h=position.getY(j),y=h-ankle.y,x=position.getX(j)-ankle.x,z=position.getZ(j)-ankle.z;
  const w=skinWeight.getX(j);
  // A pitched toe or heel counter can touch the riser before the
  // sole. Keep both sides at the tread, bevel, vamp and heel.
  if(h<.15&&w>.72){
   const band=h<.002?0:h<.022?4:h<.048?8:h<.073?12:h<.094?16:20;
   for(let i=0;i<4;i++){
    const value=(i&1?z:-z)+(i&2?x:-x)*.065;
    const r=rim[band+i];
    if(!r)rim[band+i]={x,y,z:z+(i&1?.002:-.002),value};
    else if(r.value<value){r.x=x;r.y=y;r.z=z+(i&1?.002:-.002);r.value=value}
   }
  }
  if(y>0||w<.999)continue;
  const prev=points.get(z);
  if(!prev)points.set(z,{x,z,y,bias:0});
  else if(y<prev.y){prev.x=x;prev.y=y}
 }
 for(const side of ['L','R']){
  const {rim,points}=shoes[side];
  const hull=[];
  for(const point of Array.from(points.values()).sort((a,b)=>a.z-b.z)){
   const {y,z}=point;
   while(hull.length>1){
    const a=hull[hull.length-2],b=hull[hull.length-1];
    if((b.z-a.z)*(y-a.y)>(b.y-a.y)*(z-a.z))break;
    hull.pop();
   }
   hull.push(point);
  }
  if(hull.length<2)continue;
  // At a change of support preserve the world position of the new pivot.
  // Integrate the rolling radius outwards from the flat portion of the sole.
  const bottom=hull.reduce((best,p,i)=>p.y<hull[best].y?i:best,0);
  for(const step of [-1,1])for(let i=bottom+step;hull[i];i+=step){
   const a=hull[i-step],b=hull[i],dy=b.y-a.y,dz=b.z-a.z;
   b.bias=a.bias+step*Math.hypot(dy,dz)-dz;
  }
  const probes=hull.concat(rim.filter(Boolean));
  result[side]={hull,probes,height:-hull[bottom].y,ball:.44*hull[0].z+.56*hull[hull.length-1].z};
 }
 campusSoles.set(geometry,result);
 return result;
}

// Cylinder fits at 150, 165 and 185 cm. Each row records the knuckle's Y/Z
// in the bar frame (mm), two finger bends and three opposing thumb angles
// (radians). The bar never
// scales with the rider. Identical hand cuts share a chart.
const campusBarFits={
 qinghe:[
  [30.701,6.127,0.1,1.255,-0.253,-0.253,-1.852],
  [31.513,6.029,0.1,1.317,-0.057,-0.368,-1.795],
  [32.672,5.8,0.1,1.387,0.056,-0.468,-1.672]],
 xiacheng:[
  [29.715,3.653,0.251,1.306,0.236,-0.263,-1.741],
  [31.247,4.612,0.322,1.33,0.25,-0.295,-1.672],
  [33.272,4.736,0.36,1.378,0.276,-0.348,-1.531]],
 linyue:[
  [32.835,3.854,0.256,1.388,-0.113,-0.343,-1.688],
  [34.174,4.216,0.288,1.439,-0.095,-0.446,-1.618],
  [36.568,5.065,0.35,1.478,-0.166,-0.584,-1.551]],
 yuning:[
  [30.836,6.051,0.1,1.251,-0.4,-0.128,-1.779],
  [31.779,5.872,0.1,1.309,-0.316,-0.222,-1.734],
  [32.99,5.595,0.1,1.378,-0.216,-0.352,-1.656]],
 chenzhou:[
  [29.655,-3.437,0.197,1.41,-0.263,-0.245,-1.715],
  [31.484,-3.361,0.26,1.444,-0.252,-0.357,-1.653],
  [32.065,-5.314,0.239,1.545,-0.217,-0.608,-1.512]],
 zhixia:[
  [30.469,4.8,0.1,1.31,-0.194,-0.174,-1.721],
  [31.34,4.532,0.1,1.372,-0.094,-0.257,-1.65],
  [32.463,4.128,0.1,1.444,0.002,-0.377,-1.53]],
 jiangxu:[
  [29.395,0.22,0.229,1.326,0.023,-0.401,-1.78],
  [30.395,-0.092,0.248,1.395,0.102,-0.493,-1.658],
  [31.354,-0.838,0.268,1.474,0.195,-0.645,-1.455]],
 taotao:[
  [30.599,5.759,0.358,1.167,0.437,-0.461,-1.816],
  [31.978,6.381,0.403,1.206,0.5,-0.465,-1.727],
  [34.061,7.012,0.455,1.241,0.596,-0.481,-1.583]],
 alumna:[
  [31.63,4.985,0.1,1.222,0.01,-0.255,-1.848],
  [32.71,4.726,0.1,1.279,0.084,-0.32,-1.761],
  [34.175,4.306,0.1,1.344,0.164,-0.405,-1.626]],
 graduate:[
  [29.327,0.308,0.331,1.456,-0.208,-0.259,-1.742],
  [30.649,0.082,0.359,1.521,-0.167,-0.384,-1.661],
  [31.899,-0.67,0.375,1.612,-0.104,-0.581,-1.528]]
};

// Lift from the guide hip to the underside of each fitted trouser or
// underskirt. A seated player's soles still have their own floor targets.
const campusSeatPads={qinghe:42,xiacheng:46,taotao:46,yuning:29,zhixia:61,
 linyue:72,jiangxu:70,chenzhou:71,wenyu:62,alumna:32,graduate:55,bride:41,groom:71};

// Right/left wrist offsets in millimetres. Each pair corresponds to one
// studentDyes.height slot. Refit after a change to a knee or to a hem.
const campusLapFits={
 gentian:[7.1,11.1,-2.6,-1.6,-0.4,2.9,3.1,7.1,10.8,14.8,14.3,18.3,17.6,21.8,20.8,25.1],
 reen:[63.1,51.9,67.1,55.2,65.7,53.8,64.3,52.8,62.8,51.2,63.3,50.6,63.6,50.1,64,49.8],
 qinghe:[-8.6,-24.5,2.8,-11.9,-1.1,-16.4,-5.1,-20.7,-12,-28.3,-15.5,-32.1,-18,-34.5,-16.2,-31.8],
 xiacheng:[-4.4,-16.6,7.7,-2.3,3.4,-7.3,-0.6,-12.1,-8.2,-20.8,-11.7,-24.9,-15.1,-28.8,-11.5,-25.4],
 linyue:[15.3,-1.1,25.6,11.7,21.6,6.7,17.8,1.9,12,-5.1,8.1,-9.6,3.8,-14,0.6,-17],
 yuning:[35.1,15.6,46.7,28.1,42.6,23.6,38.7,19.5,31.4,11.9,28.1,8.3,30.4,10.7,33.1,13.5],
 chenzhou:[31.8,30.3,43.3,42.5,38.9,38.2,34.7,34.2,29,26.7,26.4,23.2,23.7,19.9,20.8,17],
 zhixia:[21.9,10.4,34.2,24.4,29.9,19.7,25.8,14.9,18,6,14.2,2.3,10.6,-1.3,7.1,-4.8],
 jiangxu:[47.4,40.3,58.1,53.4,54.2,48.8,50.7,44.4,44.2,36.4,41.1,32.6,38.1,29.1,35,25.7],
 taotao:[4.5,-10.6,18.5,4.4,13.6,-0.9,9,-5.9,0.2,-15.1,-3.8,-19.4,-7.7,-23.6,-7.9,-23.8],
 wenyu:[30.7,22,40.3,33.3,36.3,28.6,33.4,25.1,27.1,18,22.8,13.4,18,8.8,14.6,5.4],
 alumna:[28.9,29,31.3,32.5,30.4,31.3,29.6,30.1,28.1,28,27.4,26.9,30.7,30.1,36.3,35.5],
 graduate:[100.4,103,102.5,105.7,101.7,104.8,101,103.9,99.7,102.1,99,101.3,98.4,100.5,97.8,99.8],
 bride:[-26,-21.2,-24.5,-19,-25.3,-19.7,-25.7,-20.5,-26.4,-21.9,-26.9,-22.8,-27.4,-23.6,-27.8,-24.5],
 groom:[29.2,26.3,41.6,37.3,37.2,33.5,33.3,29.8,25.4,23,21.6,19.8,18.1,16.8,14.7,14]
};

// XYZ rotations (rad) for the base knuckles, curled fingertips and
// opposing thumb. Last three values fold the finger pads in length
// and width, then foreshorten the thumb. No knuckle pivot translates.
const campusFists={
 qinghe:[-.0098,.1951,.3781, -.0104,.0481,-.0516, -.0419,.5385,.8872, .2531,.1848,.216],
 xiacheng:[.0124,.2102,.5671, -.0438,-.0596,.0815, .0268,.3414,.7664, .2125,.1662,.216],
 linyue:[.1037,.1422,.4523, -.0805,-.0324,.1498, -.1212,.3881,.7917, .2648,.1475,.216],
 yuning:[.0097,.179,.3628, -.0183,.0468,-.0333, -.0058,.5075,.8895, .2399,.1836,.216],
 chenzhou:[.0228,.2582,.5715, -.0808,-.0931,.2287, .0284,.5057,.7344, .31,.185,.1947],
 zhixia:[-.0175,.204,.4306, -.0217,.0335,-.0098, -.0392,.511,.8929, .2348,.1793,.2159],
 jiangxu:[.0047,.2415,.5649, -.067,-.074,.0544, .1218,.4217,.8414, .31,.185,.1955],
 taotao:[-.005,.273,.5698, -.0369,-.0229,-.0073, .0345,.3677,.7349, .1324,.1588,.216],
 wenyu:[.0693,.1888,.4677, -.0558,-.0518,.1426, .0141,.3501,.8233, .2642,.1511,.2155]
};

// Split the overhead turn between forearm and fist to keep the
// blended wrist cross-section full. Radians for the right forearm,
// left forearm and both palms, respectively.
const campusCheer={
 qinghe:[.27,.12,1.01],
 xiacheng:[.35,.23,1.08],
 linyue:[.33,.15,1.04],
 yuning:[.38,.26,1.12],
 chenzhou:[.32,.08,1.02],
 zhixia:[.37,.23,1.06],
 jiangxu:[.31,.12,1.02],
 taotao:[.28,.12,1.03],
 wenyu:[.22,.12,1.05]
};

// Photo fit in metres: elbow guide inwards, then the outer end of the
// clavicle outwards, down and back. Fold each sleeve around a fixed grip.
const campusPhotoArms={
 qinghe:  [.037,.013,.026,.027],
 yuning:  [.046,.011,.025,.003],
 linyue:  [.084,.039,.024,.008],
 jiangxu: [.070,   0,.012,.039],
 xiacheng:[.084,.017,   0,.049],
 zhixia:  [.048,.019,.027,   0],
 taotao:  [.055,   0,   0,   0],
 chenzhou:[.076,   0,.012,.039],
 wenyu:   [.107,.031,.041,.035]
};

// Camera grip in wrist space. Each student has a right (shutter)
// and a left (support) hand. Per row: palm XYZ, knuckle XYZ, extra
// fingertip flexion and thumb XYZ, all in radians.
const campusPhotoFits={
 qinghe:[
  [-.07527,-.10501,-.30044,.55239,.3363,.58998,.10759,-.23016,-.19611,1.29917],
  [.01996,.14863,.2094,-.04756,-.21394,-.80274,.03737,-.17261,.2485,-1.39457],
 ],
 yuning:[
  [-.02193,-.2195,-.20944,.4273,.33309,.3468,.42103,-.00352,-.1385,1.1592],
  [.05085,.22556,.16772,-.0592,-.25582,-.70842,.15275,-.15227,.21017,-1.29832],
 ],
 linyue:[
  [.13265,-.15891,-.33889,.19822,.24927,.67991,.63555,.28937,-.16589,1.73609],
  [.07305,.17905,.27557,-.15559,-.26641,-.9728,.18986,-.06335,.06435,-1.31772],
 ],
 jiangxu:[
  [-.00283,-.04782,-.30303,.37288,.18007,.55682,.7124,-.33162,-.24398,1.46949],
  [-.01888,.05378,.23003,-.1104,-.18878,-1.14932,-.18377,-.43294,.14996,-1.36124],
 ],
 xiacheng:[
  [.06887,-.19819,-.2847,.33126,.30144,.72024,.36977,.20679,-.27717,1.59861],
  [.06818,.13087,.19921,-.0816,-.30496,-.94757,.06562,.43809,.32568,-1.5063],
 ],
 zhixia:[
  [-.01228,-.1724,-.25104,.41923,.29668,.46487,.41719,.05113,-.22008,1.27146],
  [.04706,.20004,.17878,-.06903,-.23759,-.7652,.15882,-.06954,.21642,-1.25533],
 ],
 taotao:[
  [.11149,-.23361,-.22867,.26413,.34331,.66499,.3604,.55121,-.26848,1.82295],
  [.14451,.16232,.14663,-.18373,-.3321,-.79436,.24456,.40803,.41182,-1.58433],
 ],
 chenzhou:[
  [-.042,-.0166,-.3104,.4113,.1696,.5923,.7715,-.469,-.2097,1.3655],
  [-.0524,.063,.2389,-.0719,-.2202,-1.2466,-.2414,-.5905,.0864,-1.3281],
 ],
 wenyu:[
  [-.13801,-.61884,-.54367,.28052,.72541,.91864,.05199,-.2869,.30287,1.74291],
  [-.12294,.58406,.41886,-.21322,-.60848,-1.20462,-.04111,-.3183,-.34789,-1.63757],
 ],
};

// The detached campus rigs have translation-only inverse binds. Keep the
// CPU matrices in Three's layout for picking and bake the bind translation
// directly into the last column. Other skeletons keep the general product.
function writeCampusPose(matrices,inverses,out){
 for(let i=0,k=0;i<matrices.length;i++,k+=16){
  const a=matrices[i].elements,b=inverses[i].elements;
  const x=b[12],y=b[13],z=b[14];
  // Match the signed zero produced by the full matrix product for
  // axis-aligned joints. Reuse the zero terms across each row.
  const zx=a[0]*0+a[4]*0+a[8]*0+a[12]*0;
  const zy=a[1]*0+a[5]*0+a[9]*0+a[13]*0;
  const zz=a[2]*0+a[6]*0+a[10]*0+a[14]*0;
  out[k]=a[0]+zx;out[k+1]=a[1]+zy;out[k+2]=a[2]+zz;out[k+3]=0;
  out[k+4]=a[4]+zx;out[k+5]=a[5]+zy;out[k+6]=a[6]+zz;out[k+7]=0;
  out[k+8]=a[8]+zx;out[k+9]=a[9]+zy;out[k+10]=a[10]+zz;out[k+11]=0;
  out[k+12]=a[0]*x+a[4]*y+a[8]*z+a[12];
  out[k+13]=a[1]*x+a[5]*y+a[9]*z+a[13];
  out[k+14]=a[2]*x+a[6]*y+a[10]*z+a[14];
  out[k+15]=1;
 }
}

// Source actions are measured in the older campus rig. Only contact points
// are absolute. Segment lengths, joint axes and rest angles come from the fit.
function createCampusPose(T,names,anchors,source,top,geometry,hairSource=source,key=source){
 const vector=()=>new T.Vector3(),quat=()=>new T.Quaternion();
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function smooth(x){x=clamp(x,0,1);return x*x*(3-2*x)}
 const rest={},m={},inverses=[];
 const matrices=names.map((name,i)=>{
  const p=rest[name]=vector().fromArray(anchors,3*i);
  inverses.push(new T.Matrix4().makeTranslation(-p.x,-p.y,-p.z));
  return m[name]=new T.Matrix4().makeTranslation(p.x,p.y,p.z);
 });
 // These joints are solved directly in mesh space. Drawing even a large
 // room only needs matrices. Create detached Object3Ds on the first CPU
 // bone query (picking, measurements), sharing the live solved matrices.
 const skeleton=new T.Skeleton(new Array(names.length),inverses);
 Object.defineProperty(skeleton,'bones',{configurable:true,enumerable:true,get(){
  const bones=names.map((name,i)=>{
   const b=new T.Bone();
   b.name=name;b.matrixAutoUpdate=false;
   b.matrixWorld=b.matrix=matrices[i];
   return b;
  });
  Object.defineProperty(this,'bones',{configurable:true,enumerable:true,writable:true,value:bones});
  return bones;
 }});
 let dirty=true;
 skeleton.computeBoneTexture=campusJoints.texture;
 skeleton.update=function(){
  if(!dirty)return;
  writeCampusPose(matrices,inverses,this.boneMatrices);
  if(this.boneTexture){
   campusJoints.write(this);
   this.boneTexture.needsUpdate=true;
  }
  dirty=false;
 };
 const offset=(from,to)=>vector().subVectors(rest[to],rest[from]);
 const down=vector().set(0,-1,0),identity=quat();
 const neck=offset('Torso','Skull'),neckPivot=vector(),pin=offset('Skull','Tail');
 const lengths=offset('Tail','Lengths'),tips=offset('Lengths','Tips');
 const crown=top?top-rest.Skull.y:source==='taotao'?.31:source==='qinghe'?.286:.245;
 const pony=hairSource==='qinghe'||hairSource==='alumna';
 const long=pony||hairSource==='gentian'||hairSource==='zhixia'||hairSource==='yuning'||hairSource==='bride';
 const hiker=source==='wenyu'&&!!m.YokeL;
 const hoodie=key==='street-oat';
 const court=hiker||source==='linyue'&&!!m.YokeL;
 const tailored=source==='jiangxu'||source==='chenzhou'||source==='groom';
 const warmUp=source==='taotao',shorts=source==='xiacheng'||warmUp;
 const scholar=source==='graduate',formal=source==='groom'||scholar;
 const pleats=source==='qinghe',gown=source==='yuning'||source==='bride'||source==='alumna'||source==='graduate';
 // These are input coordinates of avatar.js and the NPC protocol, never
 // used as lengths of the fitted skeleton.
 const cutYoke=pleats||shorts||source==='jiangxu'||source==='chenzhou'||formal;
 const baseHip=.843,baseHalf=.087,rise=rest.Torso.y-baseHip;
 const treads=campusTreads(geometry,names,rest);
 const hip=vector(),body=quat(),inverse=quat(),headQ=quat(),angles=new T.Euler();
 const scale=vector(),delta=vector(),axis=vector(),normal=vector(),q=quat(),rot=quat();
 const shoulder=vector(),elbow=vector(),wrist=vector(),palm=quat(),socket=vector();
 const oldAxis=vector(),newAxis=vector(),unit=vector().setScalar(1);
 const start=vector(),end=vector(),swing=quat(),twist=quat(),upper=quat(),lower=quat();
 function chain(from,via,to){
  const u=offset(from,via),v=offset(via,to);
  return {a:u.length(),b:v.length(),u:u.normalize(),v:v.normalize()};
 }
 // Precompute the grip rotations once per skeleton. No allocation on a reach.
 function cameraHand(row){
  if(!row)return null;
  return {tilt:read(quat(),row),knuckles:read(quat(),row.slice(3,6)),curl:row[6],thumb:read(quat(),row.slice(7))};
 }
 function closedHand(row,s){
  if(!row)return null;
  const turn=i=>quat().setFromEuler(angles.set(row[i],-s*row[i+1],-s*row[i+2],'XYZ'));
  return {knuckles:turn(0),digits:turn(3),thumb:turn(6)};
 }
 function limb(s){
  const k=s>0?'L':'R';
  const knuckle=offset('Hand'+k,'Knuckles'+k);
  const align=quat().setFromUnitVectors(knuckle.clone().normalize(),down);
  const arm=chain('Upper'+k,'Lower'+k,'Hand'+k);
  arm.bend=arm.v.clone().projectOnPlane(arm.u).normalize();
  if(arm.bend.lengthSq()<.5)arm.bend.set(0,0,1);
  const leg=chain('Thigh'+k,'Calf'+k,'Shoe'+k);
  const root=offset('Hand'+k,'Thumb'+k);
  const grip=vector();
  const camera=cameraHand(campusPhotoFits[source]?.[s<0?0:1]);
  const closed=closedHand(campusFists[source],s);
  return {s,arm,leg,align,knuckle,camera,closed,flex:vector().set(0,0,1).applyQuaternion(align.clone().invert()),
   digit:offset('Knuckles'+k,'Digits'+k),root,grip,
   pitch:NaN,handLag:0,padLag:0,
   origin:offset('Torso','Upper'+k),pivot:offset('Torso','Thigh'+k),
   tread:treads[k],previous:null,blend:0,sole:rest['Shoe'+k].y,heel:rest['Shoe'+k].z-rest.Torso.z,
   socket:vector(),knee:vector(),ankle:vector(),oldHip:vector(),oldAnkle:vector(),foot:quat(),
   cap:m['Cap'+k],yoke:m['Yoke'+k],upper:m['Upper'+k],lower:m['Lower'+k],
   hand:m['Hand'+k],knuckles:m['Knuckles'+k],digits:m['Digits'+k],thumb:m['Thumb'+k],
   thigh:m['Thigh'+k],calf:m['Calf'+k],shoe:m['Shoe'+k],front:m['Front'+k],back:m['Back'+k],angle:0,flare:0,clearance:0};
 }
 const left=limb(1),right=limb(-1);
 const halfHip=.5*(left.pivot.x-right.pivot.x);
 // The old pleated pattern used equal upper/lower legs and an unbroken
 // waist. It has no high lap fold to animate.
 const belt=m.Waist||m.Torso;
 const hipInverse=m.Waist?quat():inverse;
 let skirtTurn=0;
 const highWaist=pleats&&!!m.Waist;
 function hinge(out,parent,point,rotation){
  out.makeRotationFromQuaternion(rotation).setPosition(point).premultiply(parent);
 }
 function read(out,xyz){
  return xyz?out.setFromEuler(angles.set(xyz[0],xyz[1],xyz[2],'XYZ')):out.identity();
 }

 function transport(guide,a,b,from,to){
  oldAxis.subVectors(b,a).normalize();
  newAxis.subVectors(to,from).normalize();
  guide.sub(a).applyQuaternion(q.setFromUnitVectors(oldAxis,newAxis)).add(from);
 }

 // Reproject the supplied elbow/knee onto the circle of possible bends.
 // The guide and destination are scratch vectors, never the caller's arrays.
 function solve(from,guide,to,a,b,isLeg,s){
  axis.subVectors(to,from);
  const len=axis.length(),d=clamp(len,Math.abs(a-b)+1e-6,a+b);
  if(len>1e-7)axis.multiplyScalar(1/len);else axis.copy(down);
  if(d!==len)to.copy(from).addScaledVector(axis,d);
  const along=(d*d+a*a-b*b)/(2*d),bend=Math.sqrt(Math.max(0,a*a-along*along));
  normal.subVectors(guide,from);
  normal.addScaledVector(axis,-normal.dot(axis));
  // Near extension the projected guide crosses the axis even on a steady
  // contact. Fade confidence in its *direction*, never the bone lengths
  // or the target. A hard 20/50 mm threshold used to flip a bent elbow
  // or snap the knee sideways as the guide passed through that circle.
  if(isLeg){
   delta.set(.018*s,axis.z,-axis.y);
   const pole=normal.dot(delta);
   if(pole<=0)normal.copy(delta);
   else if(pole<.064){
    const w=smooth(pole/.064);
    normal.multiplyScalar(w).addScaledVector(delta,.027*(1-w));
   }
  }else if(normal.lengthSq()<.0016){
   // A linear blend can pass through zero on a returning forearm. Blend
   // around the reach axis instead, on the actual circle of possible bends.
   delta.set(.48*s,-axis.z,axis.y);
   delta.addScaledVector(axis,-delta.dot(axis));
   const sweep=Math.atan2(axis.dot(start.crossVectors(delta,normal)),delta.dot(normal));
   const confidence=smooth(normal.length()/.04);
   normal.copy(delta).applyQuaternion(q.setFromAxisAngle(axis,sweep*confidence));
  }
  normal.addScaledVector(axis,-normal.dot(axis));
  if(normal.lengthSq()<1e-12){
   normal.set(s,0,0).addScaledVector(axis,-axis.x*s);
   if(normal.lengthSq()<1e-12)normal.set(0,0,-1);
  }
  guide.copy(from).addScaledVector(axis,along).addScaledVector(normal.normalize(),bend);
 }

 // Apply the swing about a hanging arm to the actual curved sleeve.
 // Preserve the natural opening instead of adding two idle splays together.
 function transfer(out,restAxis,s,gait){
  if(out.lengthSq()<1e-12){out.copy(restAxis);return}
  out.normalize();
  const weight=smooth((-out.y-.11)/.78);
  if(!weight)return;
  delta.copy(out);
  out.x-=s*clamp(s*out.x,0,.18);
  const z=out.z,limit=z<0?.08:.17;
  let rest=clamp(z,-.08,.17);
  // A hard cutoff at the rest bend arrests the swinging arm twice per
  // step. Ease into the same limits while the arm passes the ribs.
  if(gait)rest+=gait*(z*limit/Math.sqrt(z*z+4*limit*limit)-rest);
  out.z-=rest*.58;
  q.setFromUnitVectors(down,out.normalize());
  out.copy(restAxis).applyQuaternion(q).lerp(delta,1-weight).normalize();
 }
 // The fingers have three independent chains in this cut: proximal row,
 // distal row and thumb. Integrate the lag relative to the *moving* forearm,
 // rather than replaying a decorative wave at a fixed frequency. For a
 // linear ramp of angle across dt, the exact first-order lag is
 // lag1 = lag0 exp(-dt/tau) + change * tau/dt * (1-exp(-dt/tau)).
 const campusHands=source!=='gentian'&&source!=='reen';
 let interval=-1,handDecay=0,padDecay=0,handGain=0,padGain=0;
 function handStep(dt){
  if(!campusHands||dt===interval)return;
  interval=dt;
  if(!(dt>0&&dt<=.18)){left.pitch=right.pitch=NaN;return}
  handDecay=Math.exp(-17*dt);padDecay=Math.exp(-9.5*dt);
  handGain=(1-handDecay)/(17*dt);padGain=(1-padDecay)/(9.5*dt);
 }
 function followHand(side,loose){
  const pitch=Math.atan2(end.z,-end.y);
  const change=pitch-side.pitch;
  if(interval>0&&interval<=.18&&Math.abs(change)<1.2){
   side.handLag=side.handLag*handDecay+change*handGain;
   side.padLag=side.padLag*padDecay+change*padGain;
  }else side.handLag=side.padLag=0;
  side.pitch=pitch;
  // The wrist can trail only a few degrees. Blend out near a raised hand.
  const lag=loose*clamp(.43*side.handLag,-.102,.102);
  if(lag)palm.premultiply(q.setFromAxisAngle(rideAxis,lag));
 }
 function arm(side,hold,free,loose=0,sitting=0,photo=0,riding=false,fist=0,cheer=0,gait=0,holding=false){
  const {s,origin,arm}=side;
  const guided=free!==undefined;
  free??=0;
  if(!campusHands)loose=0;
  const lift=smooth((wrist.y-origin.y+.29)/.52);
  const reach=smooth((wrist.y-origin.y-.14)/.22)*free;
  const forward=smooth((wrist.z-.045)/.33),spread=smooth((s*wrist.x-.26)/.28);
  // Lead a reach with the clavicle. A hanging arm never hikes the shoulder.
  shoulder.copy(origin);
  shoulder.x+=s*(.008*spread-.005*lift-.005*reach);
  shoulder.y+=.013*lift+.003*forward+.012*reach;
  shoulder.z+=.018*forward+.006*reach;
  // Carry the outside of the clavicle a few millimetres aft as
  // the elbow goes back, before the trailing wrist has passed the hip.
  if(gait)shoulder.z+=.027*gait*(elbow.z-socket.z);
  if(loose){
   // Carry a small part of the elbow arc in the shoulder girdle. The
   // tangential lift vanishes at the bottom of the swing. Prop sockets
   // and the arm that is carrying a book or umbrella stay on their guides.
   const swing=clamp((elbow.z-socket.z)/arm.a,-1,1);
   shoulder.y+=.005*loose*swing*swing;
   shoulder.z+=.0055*loose*swing;
  }
  // Unfold the turned cuff and the short sleeve from the inside of
  // the elbow. Keep both wrists fixed on the camera as the arm opens.
  const cameraShirt=photo&&(source==='chenzhou'||source==='jiangxu');
  if(photo&&photoArm){
   shoulder.x+=s*photoArm[1]*photo;
   shoulder.y-=photoArm[2]*photo;
   shoulder.z-=photoArm[3]*photo;
  }
  if(side.yoke){
   // Rotate the outer end of the clavicle up with the reach. The optional
   // elbow guide always precedes IK, including a fixed wrist on a prop.
   axis.subVectors(elbow,socket).normalize();
   shoulder.y+=.0072*arm.u.distanceToSquared(axis);
  }
  if(free>0){
   start.subVectors(elbow,socket);end.subVectors(wrist,elbow);
   transfer(start,arm.u,s,gait);transfer(end,arm.v,s,gait);
   // Above 112 degrees let the shoulder girdle and bent elbow finish
   // the gesture. Ease the humerus towards 119 degrees without a stop.
   const dot=arm.u.dot(start);
   if(dot<-.3746066){
    const angle=Math.acos(Math.max(-1,dot)),extra=angle-1.954769;
    const reduced=1.954769+.122173*(1-Math.exp(-extra/.122173));
    q.copy(identity).slerp(rot.setFromUnitVectors(arm.u,start),reduced/angle);
    start.copy(arm.u).applyQuaternion(q);
    end.x-=s*.57*(angle-reduced);
    end.normalize();
   }
   if(court){
    // On a one-handed wave the opposite arm hangs just outside the
    // waistband even when the spine inclines towards that hip.
    const low=smooth((.114-wrist.y)/.127)*smooth((.14-Math.abs(wrist.z))/.074);
    let shift=s*delta.copy(side.socket).sub(hip).applyQuaternion(inverse).x-halfHip;
    if(side.contact)shift=Math.max(shift,s*delta.copy(side.socket).lerp(side.knee,.445).sub(hip).applyQuaternion(inverse).x-halfHip);
    // The sweatpants only need clearance for the thigh itself. Leave
    // space for the projecting cargo pockets on the original outfits.
    const room=hoodie?clamp(shift*.44,0,.015):clamp(shift*1.7,0,.039);
    end.x+=s*low*(room+(hiker?.008:0))/arm.b;
    end.normalize();
   }
   if(warmUp){
    const ease=smooth((-end.y-.35)/.54);
    // Let the full sleeve swing past the jacket hem, even when the
    // forearm turns forward into a run. Fade out as the elbow rises.
    start.x+=s*(.025*ease+.048*smooth((-start.y-.61)/.32));start.normalize();
    end.x+=s*.048*ease;end.normalize();
   }
   if(source==='alumna'&&reach>0){
    // An overhead cheer follows the outside of the square board.
    end.x+=s*.351*reach;
    end.normalize();
   }
   if(formal){
    const low=smooth((.156-wrist.y)/.104)*smooth((.203-Math.abs(wrist.z))/.109);
    end.x+=s*low*(scholar?.048:.025)/arm.b;
    end.normalize();
   }
   if(gait){
    if(source==='xiacheng'&&fist){
     // The half-curled fingertips pass the flared shorts on the first
     // and last steps. Open the forearm until the hand closes.
     const curl=Math.min(1,1.5*fist);
     const clear=.014*4*curl*(1-curl)*smooth((.195-wrist.y)/.14);
     end.x+=s*clear/arm.b;
     end.normalize();
    }
    // Ease the last few degrees of the sprint fold. Above 110 degrees
    // the inner forearm starts to press against a turned sleeve. Carry
    // the hand with the forearm so the wrist keeps its relaxed angle.
    const fold=smooth((-.342-start.dot(end))/.272);
    if(fold){
     q.setFromAxisAngle(axis.crossVectors(end,start).normalize(),.087*fold*gait*free);
     end.applyQuaternion(q);palm.premultiply(q);
    }
   }
   start.multiplyScalar(arm.a).add(shoulder);
   end.multiplyScalar(arm.b).add(start);
   elbow.lerp(start,free);wrist.lerp(end,free);
  }
  if(guided&&free<1){
   if(!free)transport(elbow,socket,wrist,shoulder,wrist);
   solve(shoulder,elbow,wrist,arm.a,arm.b,false,s);
  }
  start.subVectors(elbow,shoulder).normalize();
  end.subVectors(wrist,elbow).normalize();
  swing.setFromUnitVectors(arm.u,start);
  // Upper-arm roll follows the plane of elbow flexion. A straight elbow
  // carries no useful roll information. Keep wrist pronation independent.
  axis.copy(end).applyQuaternion(q.copy(swing).invert());
  normal.crossVectors(arm.u,axis);
  let roll=Math.atan2(-normal.dot(arm.bend),Math.max(.16,axis.dot(arm.bend)))*
   smooth(normal.lengthSq()*4)*.54;
  // Turn the short sleeve out. On the rolled shirt, let the forearm
  // unwind independently below the cuff, leaving the palm on the camera.
  if(cameraShirt)roll+=s*(source==='chenzhou'?-.43:.35)*photo;
  twist.setFromAxisAngle(arm.u,roll);
  upper.multiplyQuaternions(swing,twist);
  // Rotate the padded sleeve about the humerus independently of the
  // lower arm so the accordion folds stay outside the elbow.
  if(hiker&&photo)q.setFromAxisAngle(arm.u,s*.07067*photo).premultiply(upper);
  hinge(side.upper,m.Torso,shoulder,hiker&&photo?q:upper);

  // Atelier sleeve crown, in metres and with +Y up, +Z forward. Ease
  // grows with squared chord length and has zero slope at the seam.
  const ease=arm.u.distanceToSquared(start);
  delta.copy(origin).lerp(shoulder,.624);
  // The exposed raglan rolls to the outside of the shoulder. On covered
  // shirts the carrier still slides in underneath the shoulder seam.
  delta.x+=s*(side.yoke?.00694:-.00532)*ease;
  delta.y-=(court?.00517:side.yoke?.00866:.00736)*ease;
  delta.z+=(side.yoke?.0072:-.00408)*ease;
  if(court){
   // The short set-in sleeve rolls back over its front seam as the
   // player takes the handlebar. The elbow and wrist remain on the IK.
   const fold=smooth((start.z-.42)/.34)*smooth((.43-s*start.x)/.23);
   if(photo)delta.y-=.008*fold*photo;
   const high=smooth((start.y-.25)/.19)*smooth((start.z-.18)/.096);
   delta.z-=.0015*high;delta.y-=.0012*high;
   // The right underarm has the opposite diagonal to the left after
   // triangulation. Ease it as that elbow tucks against the ribs.
   const tucked=s<0?smooth((.075+start.x)/.05)*smooth((start.z-.78)/.05):0;
   delta.x+=s*.008*tucked;delta.y+=.0138*tucked;
   delta.x-=s*.00475*fold;delta.y-=.01377*fold;delta.z-=.04205*fold;
  }
  // The wide white basketball sleeve rolls around its opening, in
  // tandem with the facing sewn to the green jersey (linyue.jersey_fit).
  const jerseyLift=source==='linyue'&&court?smooth((start.y+.41)/.8):0;
  q.copy(identity).slerp(swing,.624).multiply(rot.copy(identity).slerp(twist,.663));
  if(jerseyLift){
   delta.x-=s*.037206*jerseyLift;delta.y+=.064973*jerseyLift;delta.z-=.014549*jerseyLift;
   axis.set(0.819875,s*0.377562,-s*0.430410);
   q.premultiply(rot.setFromAxisAngle(axis,0.189440*jerseyLift));
  }
  if(hiker&&photo){
   delta.x+=s*.002558*photo;delta.y-=.005255*photo;delta.z+=.000415*photo;
   axis.set(-.492429,s*.133455,s*.860060);
   q.premultiply(rot.setFromAxisAngle(axis,.237983*photo));
  }
  // Unfold the two jersey gussets between the camera and a high
  // gesture. The seams have opposite diagonals in the pattern.
  const turning=photo&&photo<1&&court&&!hiker;
  const highArm=turning?smooth((start.y+.55)/.25):0;
  const seam=4*photo*(1-photo)*highArm;
  if(seam){
   if(s>0)delta.y-=.018*seam;
   delta.z-=(s>0?.032:.004)*seam;
  }
  hinge(side.cap,m.Torso,delta,q);
  if(side.yoke){
   // Support the white shoulder panel as the hand passes shoulder level.
   // Collar tips and the lower gusset stay in the torso frame.
   const shrug=cutYoke?Math.pow(smooth(ease/3.4),.93):smooth((ease-.23)/2.55);
   delta.copy(origin);
   if(cutYoke){
    delta.x-=s*.0368*shrug;delta.y+=.184*shrug;delta.z+=.00184*shrug;
   }else{
    delta.x-=s*.002*shrug;delta.y+=.039*shrug;delta.z-=.001*shrug;
    if(jerseyLift){
     delta.x-=s*.006643*jerseyLift;delta.y+=.022134*jerseyLift;delta.z-=.002720*jerseyLift;
    }
   }
   if(turning){
    // Fold the underarm back in as the hand drops below chest level.
    if(s>0)delta.x+=.0032*seam-.006*(1-highArm)*(1-photo)*smooth(photo/.009);
    delta.z+=(s>0?.0155:.0023)*seam;
   }
   hinge(side.yoke,m.Torso,delta,identity);
  }

  // Transport the lower axis through the upper rotation before bending it.
  // This avoids a half turn as a waving forearm passes through vertical.
  axis.copy(arm.v).applyQuaternion(upper);
  lower.setFromUnitVectors(axis,end).multiply(upper);
  if(cameraShirt&&source==='chenzhou')lower.multiply(q.setFromAxisAngle(arm.v,s*.36*photo));
  if(cheer){
   // Roll around the solved forearm axis without moving either joint.
   // The running grip curls the fingers but does not raise a fist.
   lower.multiply(q.setFromAxisAngle(arm.v,-s*cheer*cheerFit[s<0?0:1]));
   palm.premultiply(q.setFromAxisAngle(end,s*cheer*cheerFit[2]));
  }
  palm.multiply(q.copy(side.align).slerp(identity,free));
  // Rotate around the fixed grip after the shoulder and cuff are solved.
  const camera=photo&&!riding&&side.camera;
  if(camera)palm.multiply(q.copy(identity).slerp(camera.tilt,photo));
  // Reen holds the grip inside an open bell sleeve. Carry most of its
  // rotation with the forearm so a flick of the wrist won't fold the
  // opening back over the embroidered bows.
  if(source==='reen'&&!holding)palm.slerp(lower,riding?.68:.82);
  const relax=loose*(1-smooth((end.y-.35)/.42));
  if(relax)followHand(side,relax);
  else side.pitch=NaN;
  // Take part of pronation at the radius/ulna. Swing-twist projection
  // about the solved lower-arm axis leaves both ends and the grip fixed.
  const share=campusHands?(riding?.235:.31*relax+.21*sitting):0;
  if(share){
   q.copy(lower).invert().multiply(palm);
   const along=q.x*arm.v.x+q.y*arm.v.y+q.z*arm.v.z;
   const twist=2*Math.atan2(q.w<0?-along:along,Math.abs(q.w));
   lower.multiply(q.setFromAxisAngle(arm.v,share*clamp(twist,-1.15,1.15)));
  }
  hinge(side.lower,m.Torso,elbow,lower);
  hinge(side.hand,m.Torso,wrist,palm);
  if(riding){
   const f=barFit;
   hinge(side.knuckles,side.hand,side.knuckle,q.setFromAxisAngle(side.flex,-s*f[2]));
   hinge(side.digits,side.knuckles,side.digit,q.setFromAxisAngle(side.flex,-s*f[3]));
   // Oppose the fingers below the bar. Foreshorten the thumb's single
   // joint to account for the bend of the distal pad.
   hinge(side.thumb,side.hand,side.root,q.setFromEuler(angles.set(f[4],s*f[5],s*f[6],'XYZ')));
   side.thumb.scale(scale.setScalar(.79));
   return;
  }
  // Let the pads close a little later than the knuckles. Use the actual
  // bend to set the resting curl so a stationary hand never oscillates.
  const bend=relax*clamp(.5*(1-start.dot(end)),0,1);
  const flex=relax?relax*clamp(side.handLag,-.3,.3):0;
  const trail=relax?relax*clamp(side.padLag,-.42,.42):0;
  const close=hold+.022*relax+.038*bend-.106*flex;
  q.setFromAxisAngle(side.flex,-s*1.11*close);
  if(fist)q.premultiply(rot.copy(identity).slerp(side.closed.knuckles,fist));
  if(camera)q.slerp(camera.knuckles,photo);
  hinge(side.knuckles,side.hand,side.knuckle,q);
  const curl=1.33*hold+(camera?camera.curl*photo:0)+.061*relax+.038*bend-.16*trail;
  q.setFromAxisAngle(side.flex,-s*curl);
  if(fist)q.multiply(rot.copy(identity).slerp(side.closed.digits,fist));
  hinge(side.digits,side.knuckles,side.digit,q);
  if(fist)side.digits.scale(scale.set(1,1-fistFit[9]*fist,1-fistFit[10]*fist));
  q.setFromEuler(angles.set(.58*hold-.092*trail,-s*(.14*hold+.034*relax),-s*(.72*hold+.043*relax-.106*trail),'XYZ'));
  if(fist){
   // Sweep outside the curling fingers before laying the pad over
   // the index finger. Keep the root seated in the palm throughout.
   q.slerp(side.closed.thumb,fist);
   q.premultiply(rot.setFromAxisAngle(down,-s*1.8*fist*(1-fist)));
  }
  if(camera)q.slerp(camera.thumb,photo);
  hinge(side.thumb,side.hand,side.root,q);
  if(fist)side.thumb.scale(scale.setScalar(1-fistFit[11]*fist));
 }

 // Rebase the legacy shoe envelope onto the measured sole. The gait
 // controller already rolled the source shoe, so replace only that offset.
 function placeFoot(side,pitch,player,rolling,bike,electric,jumping=false){
  if(bike){
   const {tread,ankle,foot,footScale}=side;
   const h=tread?tread.height:side.sole;
   const reference=player?.0905:.091;
   const z=tread?(electric?.034:player?.048:.055)-tread.ball:0;
   ankle.add(delta.set(0,h-reference,z*footScale.z).applyQuaternion(foot));
   return;
  }
  contactFoot(side,pitch,side.tread,1,rolling,player,jumping);
 }
 function contactFoot(side,pitch,tread,cs,rolling=true,player=false,jumping=false){
  const {ankle,foot,footScale}=side;
  if(!tread||!pitch){
   const h=tread?tread.height:side.sole;
   ankle.y+=(h-(player?.0915:.091))/cs;
   return;
  }
  const c=Math.cos(pitch),sn=Math.sin(pitch),a=Math.abs(sn);
  const old=player?.001+.034*sn+Math.max(.0905*c+.08342*a,.08599*c+.11704*a):
   .055*sn+Math.max(.091*c+.0942*a,.08708*c+.11772*a);
  let ground=-Infinity,edge;
  for(let i=0;i<tread.hull.length;i++){
   const p=tread.hull[i],y=-p.y*c+p.z*sn*footScale.z;
   if(y>ground){ground=y;edge=p}
  }
  ankle.y+=(ground-old)/cs;
  if(jumping&&ankle.y<ground)ankle.y=ground;
  if(rolling){
   const offset=-edge.y*sn+edge.z*(1-c)+edge.bias;
   const shift=offset-(player?(1-c)*(sn>0?.15104:-.08304)+.085985*sn:0);
   ankle.add(delta.set(0,sn*shift,c*shift).applyQuaternion(foot));
  }
 }
 function limit(side,height,walk,jog){
  if(!side.contact)return 0;
  const {socket,ankle,leg}=side;
  const reach=(leg.a+leg.b)*height;
  const x=socket.x-ankle.x,z=socket.z-ankle.z;
  const d=socket.y-ankle.y-Math.sqrt(Math.max(0,reach*reach-x*x-z*z));
  // Leave a soft knee at full extension. A smooth hinge also avoids a
  // snap when weight moves to the other leg.
  const fixed=d<-.003?0:d>.003?d:(d+.003)*(d+.003)/.012;
  if(!walk)return fixed;
  // Ease into the reach limit *before* the knee snaps straight. Blend
  // back to the planted pose as the last step loses its amplitude.
  const gap=d+.004+.0025*jog;
  const band=.028+.019*jog;
  const soft=gap<-band?0:gap>band?gap:(gap+band)*(gap+band)/(4*band);
  return fixed+(soft-fixed)*walk;
 }
 // The pelvis rocks under the leaning chest as each knee comes around
 // the top of the crank. Keep the hip axis rigid and the pedals fixed.
 function pedal(height){
  if(!highWaist||!left.contact||!right.contact)return;
  const a=left.socket,b=right.socket,w=halfHip*height;
  const span=left.leg.a*height*.683;
  // Start the weight transfer slightly earlier on the longest legs.
  const start=.75+.082*smooth((height-1.082)/.041);
  const l=smooth(start+(left.knee.y-a.y)/span);
  const r=smooth(start+(right.knee.y-b.y)/span);
  const x=.5*(a.x+b.x)+.194*w*(l-r);
  // The rising heel folds a long shin further on the return stroke.
  // Carry that hip forward on the saddle, keeping the waist level.
  const reach=(.666+2.1*Math.max(0,height-1))*w;
  a.y-=.668*w*l;a.z+=reach*l;
  b.y-=.668*w*r;b.z+=reach*r;
  const spread=Math.sqrt(Math.max(0,w*w-.25*((a.y-b.y)**2+(a.z-b.z)**2)));
  a.x=x+spread;b.x=x-spread;
 }
 let pivotHeight;
 function settle(height,walk=false,plant=0,jog=0){
  const a=limit(left,height,walk,jog),b=limit(right,height,walk,jog);
  let drop=Math.max(a,b);
  // Blend between two knees near extension during double support.
  // Equal slopes at the crossover avoid a hitch as the leading leg
  // takes over. A single loaded leg still uses its exact reach.
  if(walk&&a>0&&b>0){
   const low=Math.min(a,b);
   drop+=walk*low*low*low/(5*drop*drop);
  }
  // Keep the trunk at its approach height as the free heel lands.
  // Lower it only if required for reach, then release with the route.
  if(pivotHeight!==undefined&&plant)drop+=Math.max(0,hip.y-drop-pivotHeight)*plant;
  hip.y-=drop;left.socket.y-=drop;right.socket.y-=drop;
  torso(height);
 }
 // Settle onto one leg. Use each student's own two lengths to obtain
 // the socket height for a small, stable bend. Otherwise a millimetre
 // of breathing near full extension can amplify into a knee twitch.
 function restSocket(side,s,h){
  const {ankle,socket,leg}=side;
  const support=side.s===s.support;
  const bend=support?.126+.012*s.centre:.274-.012*s.centre;
  const d2=(leg.a*leg.a+leg.b*leg.b+2*leg.a*leg.b*Math.cos(bend))*h*h;
  const x=ankle.x-socket.x,z=ankle.z-socket.z;
  const target=ankle.y+Math.sqrt(Math.max(0,d2-x*x-z*z));
  // Keep uneven ground and the landing compression authoritative.
  const lift=clamp(target-socket.y,-.012,.012)*s.rest;
  socket.y+=lift;
  return lift;
 }
 function leg(side,height){
  const {s,leg,socket:thigh,knee,ankle}=side;
  if(side.contact){
   transport(knee,side.oldHip,side.oldAnkle,thigh,ankle);
   solve(thigh,knee,ankle,leg.a*height,leg.b*height,true,s);
  }else{
   knee.copy(thigh).addScaledVector(leg.u,leg.a*height);
   ankle.copy(knee).addScaledVector(leg.v,leg.b*height);
  }
  start.subVectors(knee,thigh).normalize();
  end.subVectors(ankle,knee).normalize();
  scale.setScalar(height);
  side.thigh.compose(thigh,q.setFromUnitVectors(leg.u,start),scale);
  side.calf.compose(knee,q.setFromUnitVectors(leg.v,end),scale);
  side.shoe.compose(ankle,side.foot,side.footScale);
  start.applyQuaternion(hipInverse);
  side.angle=Math.atan2(start.z,-start.y);
  if(highWaist){
   // While shifting weight, the planted foot holds the thigh out from
   // under the tilted waist. Follow its outside edge at hem height.
   const dx=delta.subVectors(thigh,hip).applyQuaternion(hipInverse).x/height-side.pivot.x;
   const shift=s*(dx+.135*(start.x-leg.u.x));
   side.flare=clamp(shift-.005,0,.041)*smooth((shift-.005)/.012);
  }
 }
 function kneePanel(side){
  // Carry the front of the trousers halfway between the thigh and
  // shin. The ankle and pedal remain on their original IK chain.
  start.subVectors(side.knee,side.socket).normalize();
  end.subVectors(side.ankle,side.knee).normalize();
  q.setFromUnitVectors(side.leg.u,start).slerp(rot.setFromUnitVectors(side.leg.v,end),.5);
  side.back.compose(side.knee,q,scale);
 }
 // A pleat takes up slack gradually as the knee passes underneath.
 // Join the stationary hem to the thigh angle with matching velocities.
 function pleatAngle(a,cap){
  const r=.065;
  return a>=r?Math.min(a,cap):a<=-r?0:(a+r)*(a+r)/(4*r);
 }
 function panels(side,lead,trail,seat,bikeHeight,pressure){
  if(!side.front)return;
  if(shorts){
   // Turn a rolled hem about the outside of the thigh. At the top of
   // a pedal stroke the inside of the leg compresses against the lap.
   // Stop this ring short of the femur angle, leaving knee and shoe on IK.
   const turn=side.angle,fold=smooth((turn-1.02)/1.11);
   start.subVectors(side.knee,side.socket).normalize().applyQuaternion(inverse);
   const angle=turn-(turn-1.676)*fold;
   const sweep=Math.sqrt(Math.max(0.,1.-start.x*start.x));
   start.y=-Math.cos(angle)*sweep;start.z=Math.sin(angle)*sweep;
   const size=delta.setFromMatrixColumn(m.Torso,0).length();
   delta.subVectors(side.socket,hip).applyQuaternion(inverse).multiplyScalar(1/size);
   delta.x+=side.s*.005*fold;delta.y+=.001*fold;delta.z+=.033*fold;
   hinge(side.front,m.Torso,delta,q.setFromUnitVectors(side.leg.u,start));
   const lift=smooth((lead-.35)/1.39);
   delta.copy(side.pivot);
   if(warmUp&&side.s<0){
    delta.y+=.092*lift;delta.z+=.013*lift;
   }else{
    delta.y+=.168*lift;delta.z-=.013*lift;
   }
   hinge(side.back,m.Torso,delta,identity);
   return;
  }
  const patrol=(source==='guard'||source==='guardF')&&!!m.YokeL;
  if(court||patrol){
   // The sewn hip seam rises over a bent thigh. Independently turn
   // each rear opening of the basketball shorts clear of the calf.
   const turn=clamp(lead,0,hiker?2.09:court?2.004:2.225);
   const up=.11*Math.tan(turn*.5)+.026*smooth(turn/.83)+.025*smooth((turn-1.14)/.66);
   delta.copy(side.pivot);delta.y+=up;delta.z+=.004*smooth(turn/1.1);
   // The inner fold retreats into the jersey on the highest pedal.
   if(court&&!hiker)delta.z-=.021*smooth((lead-2.14)/.145);
   hinge(side.front,m.Torso,delta,identity);
   if(hiker||patrol)return kneePanel(side);
   start.subVectors(side.knee,side.socket).normalize();
   end.subVectors(side.ankle,side.knee).normalize();
   const bend=clamp(.035-start.dot(end),0,.54);
   delta.set(side.s*.015*bend,.146*bend,.072*bend).applyMatrix4(side.thigh);
   side.back.copy(side.thigh).setPosition(delta);
   return;
  }
  if(!pleats&&!gown){
   if(tailored){
    // The two unbuttoned fronts can slide independently above a bent thigh.
    const a=Math.max(side.angle,lead-.79);
    const lift=.036*smooth((a-.46)/.66)+.068*smooth((a-.95)/.63)+.13*smooth((a-1.43)/.53);
    delta.copy(side.pivot);
    delta.y+=lift;delta.x+=side.s*.051*lift;
    if(seat&&source!=='groom'){
     // Let each placket rest over its own thigh. Lower the longer
     // Oxford further and tuck the short overshirt closer to the hip.
     const oxford=source==='chenzhou';
     delta.y-=(oxford?.072:.017)*seat;
     delta.z-=(oxford?.008:.024)*seat;
     q.setFromAxisAngle(rideAxis,(oxford?.085:.245)*seat);
     hinge(side.front,m.Torso,delta,q);
    }else hinge(side.front,m.Torso,delta,identity);
    return kneePanel(side);
   }
   hinge(side.front,m.Torso,side.pivot,identity);
   hinge(side.back,m.Torso,side.pivot,identity);
   return;
  }
  // Follow each knee independently, sharing part of the rise across
  // the centre fold. Roll the front around the surface of the lap, not
  // the hip socket, to keep the waistband from collapsing into the body.
  const fold=pleats?smooth((lead-.62)/1.08):smooth((lead-.421)/1.168);
  // Extra clearance belongs only to the high pedal, otherwise the low
  // side of the skirt lifts away from the trailing thigh.
  const high=smooth((side.angle-1.66)/.29);
  let front=pleats?pleatAngle(Math.max(lead-.72,side.angle)-.17,2.33):
   clamp(Math.max(lead-.71,side.angle)-.33-.19*fold+.096*high,0,1.84);
  if(scholar)front=clamp(Math.max(lead-.38,side.angle)-.093-.216*fold-.147*high,0,1.76);
  const rear=pleats?pleatAngle(Math.max(trail-.7,-side.angle)-.216,1.04):
   clamp(Math.max(.54*trail,-side.angle)-(scholar?.086:.186),0,1.016);
  // A seated pleat folds at the high waist, above the thigh socket.
  // Share the pull at the centre seam, keeping the outer hem on the lap.
  const lap=highWaist?smooth((lead-1.08)/.51):0;
  const spread=pleats?(.009*fold+.002*lap+side.flare*(1-fold))*side.s:0;
  if(lap){
   const knee=Math.max(lead-.305-.21*smooth((lead-1.78)/.44),side.angle);
   front+=lap*(knee-.455+.056*smooth((knee-1.4)/.87)-front);
  }
  // The moving thigh can lift the centre fold ahead of the side
  // panel, especially while one leg is braking and the other lands.
  front+=pressure*.057;
  side.front.makeRotationX(-front);
  const f=side.front.elements;
  delta.copy(side.pivot);delta.x+=spread;
  delta.y+=pleats?.009*fold+.011*high:.044*fold+.036*high;
  delta.z+=pleats?.036*(1-f[5])+.026*f[9]:.067*(1-f[5])+.061*f[9]-.036*high;
  if(lap){
   const waist=.2263*neck.y,depth=.543*halfHip;
   delta.y+=lap*(side.pivot.y+waist*(1-f[5])-depth*f[9]-delta.y);
   delta.z+=lap*(side.pivot.z+depth*(1-f[5])+waist*f[9]-.443*halfHip-delta.z);
  }
  if(highWaist&&lead>1.94){
   const lift=smooth((lead-1.94)/.36);
   delta.y+=lift*.008;
   // A shorter rider leans further over the bars. Let the pleated
   // panel slide ahead of the jacket hem at the top of the stroke.
   delta.z+=lift*(.003+.088*Math.max(0,1-bikeHeight));delta.x-=side.s*lift*.003;
  }
  delta.z+=pressure*.008;
  if(pleats)scale.set(1+.12*fold-.04*lap,1+.12*fold*(1-lap),1-.048*fold*(1-lap));
  else scale.set(1,1-.13*fold,1-.113*fold);
  side.front.scale(scale).setPosition(delta);
  if(skirtTurn*side.s>0){
   // Fold the inside edge under a turning forearm only when the
   // longer leg is at the top of its stroke. Leave the seam in place.
   const take=smooth((side.angle-1.99)/.225)*smooth((bikeHeight-1.029)/.09)*smooth(Math.abs(skirtTurn)/.37);
   f[4]+=side.s*.17*take;f[0]-=.048*take;
  }
  side.front.premultiply(belt);
  delta.copy(side.pivot);delta.x+=spread;
  delta.y+=pleats?.015*fold-.6*halfHip*lap:0;
  delta.z+=pleats?.044*fold-.014*rear-.9*halfHip*lap-.006*pressure:-.035*rear;
  side.back.makeRotationX(rear);
  if(pleats)side.back.scale(scale.set(1+.12*fold,1-.18*fold+.12*lap,1));
  side.back.setPosition(delta).premultiply(belt);
 }
 // The turned double hem has to clear both wrists as the pedals rise.
 // Fit in the bike frame, after solving the knee and the handlebar grips.
 // Only bias the four existing cloth matrices. The leg IK stays intact.
 function pedalVoile(h,steer){
  const turn=smooth(Math.abs(steer)/.46);
  const tall=smooth((h-.965)/.155),short=smooth((1-h)/.084);
  const reach=smooth((h-1.02)/.046);
  for(let i=0;i<2;i++){
   const side=i?right:left,x=side.s*h;
   const fold=smooth((side.angle-1.62)/.39);
   const inside=smooth(steer*side.s/.42),high=fold*tall,take=fold*inside;
   // The returning heel lifts the knee into the lap. Roll the cloth up
   // at the waist and keep the turned hem below the inside wrist.
   const crest=smooth((side.angle-2.1)/.15),rise=crest*short;
   const late=crest*inside,wrap=late*reach;
   const room=smooth((side.angle-1.4)/.22)*(1-tall)*(1-late*(1-short));
   const f=side.front.elements,b=side.back.elements;
   // Gather the inside pleat under the turning hand. The outer edge
   // still has to cover the knee, especially on a shorter frame.
   f[0]-=h*(.33*high+(.344-.094*tall-.03*short)*take);
   f[1]-=x*(.43*high+(.13+.18*tall)*take+.26*wrap);
   f[2]-=x*(.11*high+.104*take);
   f[4]+=x*((.11+.04*late)*high+(.065-.084*tall)*take-.022*wrap);
   f[5]+=h*(.02*high+(.194+.027*tall+.05*short)*take+.16*rise);
   f[8]-=x*(.43-.16*tall)*take;
   f[9]+=h*(.041+.151*short)*fold*turn;
   f[10]-=.05*h*take;
   f[12]+=x*(.025*high+(.041-.017*tall)*take+.014*room);
   f[13]+=h*(.022*high+(.109-.054*tall+.026*short)*fold*turn
             +(.005+.01*tall*(1-late))*take+.05*rise+.02*wrap);
   f[14]+=h*((.012-.006*tall)*take-.024*rise);
   // Drop the sides over the calves and gather the back above the tyre.
   b[0]+=.042*h;b[1]-=.16*x;b[6]-=.085*h;b[9]-=.19*h;
  }
 }
 const flow=[0,0,0];
 let sweep=0,tipSweep=0,basePitch=0,baseTurn=0,tipSpeed=0,swingSpeed=0;
 // The fixed part of the ponytail travels with the skull. The middle
 // responds to the change in heading; the flexible tip can pass its
 // target and settle. Integrate a linear input ramp, also at crowd LODs.
 // A cut, a paused frame or a recycled walker starts with no momentum.
 function hairResponse(pitch,turn,dt,reset){
  if(reset||!(dt>0&&dt<=.3)){
   flow[0]=flow[1]=flow[2]=basePitch=pitch;
   sweep=tipSweep=baseTurn=turn;
   tipSpeed=swingSpeed=0;
   return;
  }
  const root=flow[0],middle=flow[1],side=sweep;
  const k1=Math.exp(-22*dt),k2=Math.exp(-17*dt);
  flow[0]=pitch+(root-basePitch)*k1-(pitch-basePitch)*(1-k1)/(22*dt);
  flow[1]=flow[0]+(middle-root)*k2-(flow[0]-root)*(1-k2)/(17*dt);
  sweep=turn+(side-baseTurn)*k2-(turn-baseTurn)*(1-k2)/(17*dt);
  basePitch=pitch;baseTurn=turn;
  // x'' + 2 b x' + (b²+w²)(x-target) = 0, with bounded drive angles.
  // A shorter section settles faster. Both axes share the same solution.
  const b=pony?8.7:11,w=pony?12.6:14.5,k=b*b+w*w;
  const decay=Math.exp(-b*dt),sn=decay*Math.sin(w*dt)/w,c=decay*Math.cos(w*dt);
  const v=(flow[1]-middle)/dt,u=(sweep-side)/dt;
  const pitchOffset=2*b*v/k,sideOffset=2*b*u/k;
  const z=flow[2]-middle+pitchOffset,x=tipSweep-side+sideOffset;
  const dz=tipSpeed-v,dx=swingSpeed-u;
  flow[2]=flow[1]-pitchOffset+(c+b*sn)*z+sn*dz;
  tipSweep=sweep-sideOffset+(c+b*sn)*x+sn*dx;
  tipSpeed=v+(c-b*sn)*dz-k*sn*z;
  swingSpeed=u+(c-b*sn)*dx-k*sn*x;
 }
 function torso(height){
  dirty=true;
  inverse.copy(body).invert();
  m.Torso.compose(hip,body,scale.setScalar(height));
  if(m.Waist){
   skirtTurn=0;
   m.Waist.copy(m.Torso);
   hipInverse.copy(inverse);
  }
  // A forward nod also rolls the top of the neck over the shoulders.
  // A fixed pivot at ear level would drive the jaw through the throat
  // when reading. Only the downward component contributes to this slide.
  const downPitch=2*(headQ.w*headQ.x-headQ.y*headQ.z);
  const flex=downPitch*smooth(downPitch*10);
  neckPivot.set(neck.x,neck.y+.023*flex,neck.z+.041*flex);
  hinge(m.Skull,m.Torso,neckPivot,headQ);
  if(m.CapTop)m.CapTop.copy(m.Skull);
 }
 function finish(t,dt,reset,wind,breeze,seat=0,bikeHeight=1,pressure=0,turn=0,cycling=false,phase=0){
  const lead=Math.max(0,left.angle,right.angle),trail=Math.max(0,-left.angle,-right.angle);
  panels(left,lead,trail,seat,bikeHeight,pressure);panels(right,lead,trail,seat,bikeHeight,pressure);
  if(!long){
   hinge(m.Tail,m.Skull,pin,identity);
   hinge(m.Lengths,m.Tail,lengths,identity);
   hinge(m.Tips,m.Lengths,tips,identity);
   return;
  }
  // Carry motion down the lengths. A recycled actor starts at the current
  // gait, without inheriting the previous wearer's momentum on a cut.
  angles.setFromQuaternion(headQ,'YXZ');
  let target=wind+clamp((breeze?.x||0)-angles.x*.42,-.14,.22);
  if(!pony)target*=.68;
  // The flower pin and long hair above the denim bib follow the skull.
  // Let the lengths fall back from the jacket as a rider looks up and
  // through a bend. Feed the spring instead of snapping the tips outward.
  if(source==='zhixia'&&hairSource==='yuning')
   target+=.72*clamp(-angles.x,0,.62)+.23*Math.abs(angles.y);
  hairResponse(target,turn,dt,reset);
  const yaw=clamp((breeze?.y||0)-angles.y*.52,-.54,.54);
  const sway=clamp((breeze?.z||0)-angles.z*.59,-.25,.25);
  const ripple=t?Math.sin(t*2.45+phase):0,bob=t?Math.sin(t*3.4+.83*phase):0;
  hinge(m.Tail,m.Skull,pin,q.setFromEuler(angles.set(.74*flow[0],yaw+.34*turn,sway+.012*ripple,'YXZ')));
  const clear=pony?smooth((lead-.93)/.65):0;
  // Clear the outside edge of the jacket as the rider looks through
  // a turn. Shorter riders reach further forward across the same frame.
  const swingOut=skirtTurn?(.12+.073*smooth((1-bikeHeight)/.09))*smooth(Math.abs(skirtTurn)/.28):0;
  // Keep the ponytail clear of the rear pleat through the crank cycle.
  // On a bench only the transition needs lift, at most .02 radians.
  const clearance=highWaist?(cycling?.107:.08*seat*(1-seat)):0;
  const tailLift=pleats?.184*smooth((lead-1.51)/.61)+swingOut+clearance:0;
  hinge(m.Lengths,m.Tail,lengths,q.setFromEuler(angles.set(tailLift+.11*clear+.22*flow[1]+.016*bob,.42*sweep,.025*ripple-.35*sweep,'XYZ')));
  hinge(m.Tips,m.Lengths,tips,q.setFromEuler(angles.set(.049*clear+.11*flow[2]+.024*bob,.55*tipSweep,.036*ripple-.66*tipSweep,'XYZ')));
 }

 // NPC hand and foot targets are absolute actor coordinates. The elbow
 // and knee supplied by the old solver are guides, not new bone origins.
 function npcSide(side,data){
  const {s,origin}=side;
  if(data?.wrist){
   wrist.fromArray(data.wrist).sub(hip).applyQuaternion(inverse);
   if(data.elbow)elbow.fromArray(data.elbow).sub(hip).applyQuaternion(inverse);
   else elbow.copy(origin).addScaledVector(side.arm.u,side.arm.a);
   if(data.shoulder)socket.fromArray(data.shoulder).sub(hip).applyQuaternion(inverse);
   else socket.copy(origin);
   if(data.palm)read(palm,data.palm).premultiply(inverse);else palm.identity();
   const hold=data.grip||0;
   // life.js supplies a closed free hand to runners, distinct from
   // both the relaxed walk and hands holding a book, bag or bike.
   if(source==='coach'&&data.shoulder){
    // The trainer runs in a padded tracksuit. Keep the returning hand
    // alongside its pocket, then let it cross on the forward swing.
    const open=smooth((.272-wrist.z)/.132)*smooth((.235-wrist.y)/.127);
    wrist.x+=s*.081*open;elbow.x+=s*.033*open;
   }
   if(court&&data.shoulder&&hold===.62){
    const open=smooth((.255-wrist.z)/.14);
    wrist.x+=s*.079*open;
    elbow.x+=s*.028*open;
   }
   // Let a free walking hand follow the natural curve. Preserve explicit
   // book, wheel, instrument and other prop targets in their original frame.
   const free=data.shoulder&&hold<.3?smooth((socket.y-wrist.y-.29)/.15)*smooth((s*wrist.x-.13)/.06):0;
   const loose=data.loose||0;
   arm(side,hold,free,loose,0,0,false,0,0,free*loose);
  }else{
   socket.copy(origin);
   elbow.copy(origin).addScaledVector(side.arm.u,side.arm.a);
   wrist.copy(elbow).addScaledVector(side.arm.v,side.arm.b);
   palm.copy(side.align).invert();
   // No guide was supplied: the bind bend is already exact.
   arm(side,0);
  }
  leg(side,1);
 }
 function npcLeg(side,data,bodyData,bike,electric){
  const {s,ankle,knee,oldHip}=side;
  side.socket.copy(hip).add(side.pivot);
  side.contact=!!data?.ankle;
  side.footScale=unit;
  const walk=bodyData.pelvis!==undefined;
  if(walk){
   // Walking feet roll around the measured heel and toe before the
   // outward angle and the street grade are applied to the entire shoe.
   side.foot.setFromEuler(angles.set(-bodyData.slope,data.foot[1],0,'XYZ'))
    .multiply(q.setFromAxisAngle(rideAxis,data.foot[0]));
   side.socket.z+=s*bodyData.pelvis;
  }else read(side.foot,data?.foot);
  if(!side.contact)return;
  ankle.fromArray(data.ankle);side.oldAnkle.copy(ankle);
  if(bodyData.hip)oldHip.fromArray(bodyData.hip);else oldHip.set(0,baseHip,0);
  oldHip.x+=baseHalf*s;
  if(walk)oldHip.z+=s*bodyData.pelvis;
  if(data.knee)knee.fromArray(data.knee);
  else knee.copy(oldHip).add(delta.set(.023*s,ankle.z-oldHip.z,oldHip.y-ankle.y));
  const rolling=!!data.shoulder&&!bike&&oldHip.y>.61;
  if(rolling)ankle.z+=side.heel;
  const pitch=data.foot?.[0]||0;
  if(!walk){
   side.previous=null;
   placeFoot(side,pitch,false,rolling,bike,electric);
   return;
  }
  ankle.y+=side.heel*bodyData.grade;
  if(side.previous&&bodyData.dt){
   // Keep the current contact point on the cut. Ease the measured
   // correction into the next step, without blending the ankle angle.
   start.copy(ankle);
   contactFoot(side,pitch,side.previous,bodyData.cs);
   end.copy(ankle);ankle.copy(start);
   contactFoot(side,pitch,side.tread,bodyData.cs);
   ankle.lerp(end,1-smooth(side.blend));
   side.blend+=bodyData.dt*5;
   if(side.blend>=1)side.previous=null;
  }else{
   side.previous=null;
   contactFoot(side,pitch,side.tread,bodyData.cs);
  }
 }
 function pose(data){
  handStep(data.dt||0);
  if(!data.plant||!data.dt||data.pelvis===undefined)pivotHeight=undefined;
  else if(pivotHeight===undefined)pivotHeight=hip.y;
  const bike=data.hip?.[2]<-.1&&data.left?.grip>.8&&data.right?.grip>.8;
  const electric=bike&&data.hip[2]<-.23;
  if(data.hip){
   hip.fromArray(data.hip);
   const stand=bike?0:smooth((hip.y-.55)/.21);
   hip.y+=rise*stand;hip.z+=rest.Torso.z*stand;
  }else hip.copy(rest.Torso);
  read(body,data.body);read(headQ,data.head);
  npcLeg(left,data.left,data,bike,electric);npcLeg(right,data.right,data,bike,electric);
  if(bike&&!electric)pedal(1);
  settle(1,data.pelvis!==undefined,data.plant,data.jog||0);
  npcSide(left,data.left);npcSide(right,data.right);
  const wind=clamp(Math.abs(left.angle-right.angle)*.15,0,.29);
  finish(data.time||0,data.dt||0,!data.dt,wind,undefined,0,1,0,clamp(data.turn||0,-.32,.32),false,data.motionPhase||0);
 }

 // On the fixed-height oak seat a short shin may not reach the ground
 // without pulling the thigh through the leading slat. Roll onto the
 // actual toe profile, then let a still shorter foot hang freely.
 function seatedFoot(side,h,weight){
  const {tread,footScale,leg,pivot,ankle}=side;
  if(!tread)return;
  const reach=.516+(pad+pivot.y-leg.b)*h-tread.height-.032;
  if(reach<=0)return;
  const pitch=weight*Math.min(.57,reach*6.8/footScale.z);
  const sn=Math.sin(pitch),c=Math.cos(pitch);
  let top=0;
  for(const p of tread.hull)top=Math.max(top,-p.y*c+p.z*sn*footScale.z);
  ankle.y+=Math.max(reach*weight,top-tread.height);
  side.foot.multiply(q.setFromAxisAngle(rideAxis,pitch));
 }
 function playerLeg(a,s,stand){
  const {rig:r,torsoHeight:h}=s,side=a.s>0?left:right;
  const f=r[a.shoe],bike=s.action==='bike';
  side.oldHip.copy(r[a.thigh].position);
  side.oldAnkle.copy(f.position);
  side.knee.copy(r[a.shin].position);
  // On tall riders a tight turn puts the inside wrist over the high
  // knee. Guide the two bends apart while keeping pedal and grip fixed.
  side.clearance=bike&&!s.electric&&(court||tailored)?
   smooth(((s.steer||0)*a.s-.08)/.22)*smooth((h-.975)/.087):0;
  // Keep the knee over the crank as the longer thigh passes the front
  // pleat. Smaller riders reach farther out to the same pedal spacing.
  if(highWaist&&bike&&!s.electric)side.knee.x-=a.s*(.013+.084*Math.max(0,1-h));
  if(source==='yuning'&&bike&&!s.electric){
   const turn=smooth((s.steer||0)*a.s/.42);
   side.knee.x-=a.s*(.02*smooth((h-.97)/.156)+.005*turn*smooth((h-.93)/.116));
  }
  side.knee.x-=a.s*(hiker||source==='jiangxu'?.033:.022)*side.clearance;
  side.socket.copy(side.oldHip);
  side.socket.x+=(side.pivot.x-a.s*baseHalf)*h;
  side.socket.y+=rise*stand+side.pivot.y*h;
  side.socket.z+=rest.Torso.z*stand+side.pivot.z*h;
  // During an in-place pivot the guide shoe stays in the street frame.
  // Rotate the fitted heel offset with that shoe, not with the pelvis.
  side.ankle.copy(f.position);
  const pivot=f.pivotYaw||0,heel=side.heel*stand;
  if(pivot){
   side.ankle.x+=Math.sin(pivot)*heel;
   side.ankle.z+=Math.cos(pivot)*heel;
  }else side.ankle.z+=heel;
  side.foot.copy(f.quaternion);side.footScale=f.scale;side.contact=true;
  const rolling=s.stride?.time>0;
  placeFoot(side,f.rotation.x,true,rolling,bike,s.electric,s.action==='jump');
  if(s.seat&&!s.studying&&pad)seatedFoot(side,h,s.seat);
  // The guide shoe and the fitted toe roll over different points. Check
  // the final outline against stair edges before solving the planted leg.
  const surface=f.surface;
  if(surface&&side.tread&&(rolling||s.action==='idle')){
   if(surface.tread===side.tread){side.ankle.y+=surface.clearance;return}
   const root=s.obj,from=root.position.y;
   let lift=-Infinity,prev=NaN;
   for(const p of side.tread.probes){
    delta.set(p.x,p.y,p.z).multiply(side.footScale).applyQuaternion(side.foot)
     .add(side.ankle).multiply(root.scale).applyQuaternion(root.quaternion).add(root.position);
    const ground=surface.sample(delta.x,delta.z,from),rise=ground-delta.y;
    if(rise>lift&&rise<.345&&Math.abs(ground-from)<.47)lift=rise;
    if(p.bias!==undefined){
     if(Math.abs(prev-ground)>.079&&Math.abs(axis.y-delta.y)>.004){
      // A long flat section of sole can meet a stair halfway along
      // its length. Locate that edge without sampling level ground.
      let lo=0,hi=1;
      for(let i=0;i<5;i++){
       const t=(lo+hi)*.5;
       normal.lerpVectors(axis,delta,t);
       const h=surface.sample(normal.x,normal.z,from),r=h-normal.y;
       if(r>lift&&r<.345&&Math.abs(h-from)<.47)lift=r;
       if(Math.abs(h-prev)<.04)lo=t;else hi=t;
      }
     }
     prev=ground;axis.copy(delta);
    }
   }
   surface.tread=side.tread;
   // On a grade the support shoe can sit just above the guide's
   // footprint as the other foot pivots. Settle its measured tread
   // against the slope without pulling a lifted toe down a stair.
   const planted=surface.fy<=.0911&&lift>-.008;
   surface.clearance=planted?(lift+.0015)/root.scale.y:lift>.0005?(lift+.0026)/root.scale.y:0;
   side.ankle.y+=surface.clearance;
  }
 }
 // A short upper arm cannot meet the bars by straightening the elbow
 // indefinitely. Pitch the rider about the saddle, leaving the pelvis and
 // pedals in place. Work in the guide torso so steering and banking cancel.
 const rideRotation=quat(),rideAxis=vector().set(1,0,0);
 const photoArm=campusPhotoArms[source];
 const fistFit=campusFists[source],cheerFit=campusCheer[source];
 const lapFit=campusLapFits[source],pad=(campusSeatPads[source]||0)*.001;
 const barRows=campusBarFits[source==='wenyu'?'linyue':source==='bride'?'zhixia':source==='groom'?'graduate':source]||campusBarFits.qinghe;
 const barFit=new Float32Array(7);
 let lastHeight=0;
 function reachBar(a,s,chest,ratio){
  const side=a.s>0?left:right;
  const {arm,origin,grip,knuckle}=side,h=s.torsoHeight;
  const hand=s.rig[a.palm];
  grip.copy(hand.position);grip.y*=ratio;
  grip.sub(delta.subVectors(hip,chest.position).applyQuaternion(inverse).divideScalar(h));
  // The handle is fixed in metres. Only the palm padding grows with the hand.
  if(s.barDelta)grip.add(axis.copy(s.barDelta).applyQuaternion(inverse).divideScalar(h));
  axis.set(side.s*barFit[0]*.001/h,knuckle.length()-barFit[1]*.001/h,0);
  grip.add(axis.applyQuaternion(hand.quaternion));
  const x=origin.x-side.s*.002,y=origin.y+.008,z=origin.z+.016;
  const distance=arm.a+arm.b-.010;
  const dot=y*grip.y+z*grip.z,cross=y*grip.z-z*grip.y;
  const target=((grip.x-x)**2+grip.y**2+grip.z**2+y*y+z*z-distance*distance)*.5;
  return Math.atan2(cross,dot)-Math.acos(clamp(target/Math.max(.0001,Math.hypot(dot,cross)),-1,1));
 }
 function seatRider(s,limbs,chest,ratio){
  const height=s.torsoHeight;
  if(height!==lastHeight){
   lastHeight=height;
   const low=height<1?0:1;
   const f=clamp((height*165-(low?165:150))/(low?20:15),0,1);
   for(let i=0;i<7;i++)barFit[i]=barRows[low][i]*(1-f)+barRows[low+1][i]*f;
  }
  const pitch=Math.max(0,reachBar(limbs[0],s,chest,ratio),reachBar(limbs[1],s,chest,ratio));
  rideRotation.setFromAxisAngle(rideAxis,Math.min(.49,pitch));
  body.multiply(rideRotation);
  rideRotation.invert();
  headQ.premultiply(rideRotation);
  torso(height);
  if(m.Waist&&!s.electric&&s.steer){
   // Shoulders go with the handlebars. Keep the pelvis on the saddle,
   // retaining the alternating pressure from the crank in avatar.js.
   skirtTurn=s.steer;
   const share=smooth(Math.abs(skirtTurn)/.075);
   angles.copy(chest.rotation);
   angles.x+=Math.min(.49,pitch);
   angles.x-=share*Math.max(0,angles.x-(.548+.30*(height-1)));
   angles.y-=.66*.139*skirtTurn;
   angles.z+=.21*s.tilt;
   hipInverse.setFromEuler(angles);
   m.Waist.compose(hip,hipInverse,scale.setScalar(height));
   hipInverse.invert();
  }
 }
 function playerSide(a,s,ratio,chest,run,gait){
  const {rig:r,action,torsoHeight:h}=s;
  const u=a.s,side=u>0?left:right;
  const hand=r[a.palm];
  socket.copy(r[a.upper].position);socket.y*=ratio;
  elbow.copy(r[a.lower].position);elbow.y*=ratio;
  wrist.copy(hand.position);wrist.y*=ratio;
  palm.copy(hand.quaternion);
  const photo=s.cameraGrip??+(action==='photo'),heart=s.heartGrip??+(action==='heart');
  const low=s.lowHands??+(action==='crouch');
  if(photo){
   // The camera is rigid. Keep the index finger over the shutter and
   // settle the opposite hand on the rounded top edge.
   wrist.y-=(Math.max(0,side.knuckle.length()-.059)+(u>0?.006:0))*photo;
  }
  if(heart){
   wrist.x+=u*.021*heart;
   wrist.z+=.007*heart;
  }
  if(photo&&photoArm)elbow.x-=u*photoArm[0]*photo;
  if(s.seat&&!s.studying&&lapFit){
   // A bench is a fixed height regardless of the player's stature. Both
   // hands rest on the actual raised lap, with a separate finger curl.
   const lift=lapFit[2*(s.design?.height||0)+(u>0?1:0)]*.001*s.seat;
   wrist.y+=lift;elbow.y+=lift*(scholar?.64:.53);
   if(pleats)wrist.z+=.014*s.seat;
   // Rest the taller jersey player's wrist behind the rolled edge.
   if(source==='linyue')wrist.z-=.009*s.seat;
   // A shorter forearm reaches the thigh closer to the hip.
   if(source==='chenzhou'||source==='groom')wrist.z-=.050*s.seat;
   if(source==='jiangxu')wrist.z-=.022*s.seat;
  }
  if((source==='reen'||source==='gentian')&&!s.fresh&&!s.studying){
   // Both cuffs share the crouch height. The belled sleeve also needs
   // lateral room on a bench to avoid crossing the other wrist.
   wrist.y+=.092*low;elbow.y+=.057*low;
   if(source==='reen')wrist.x+=u*(.055*s.seat+.047*low);
  }
  if(warmUp&&low&&!s.fresh){
   // Keep the turned cuff outside the moving knee. Draw the wrist up as
   // it opens so the elbow stays soft during a sideways crouched step.
   const knee=u*delta.copy(side.knee).sub(hip).applyQuaternion(inverse).x/h;
   const spread=clamp(knee-.09,.009,.09);
   wrist.x+=u*spread*low;
   wrist.y+=(.014+.48*spread)*low;
  }
  if(scholar&&low){wrist.y+=.134*low;wrist.x+=u*.022*low;elbow.y+=.071*low}
  if((court||formal)&&run>0){
   const pump=run*smooth((.185-wrist.z)/.19);
   elbow.x+=u*.019*pump;wrist.x+=u*.043*pump;
  }
  if(pleats&&low&&!s.fresh){
   wrist.y+=.075*low;wrist.x+=u*.014*low;elbow.y+=.03975*low;
  }
  if(source==='alumna'&&low){
   // Keep the fingers just above the forward pleat as it folds over the knee.
   wrist.y+=.154*low;wrist.x+=u*.016*low;elbow.y+=.078*low;
  }
  if(source==='yuning'&&low&&!s.fresh){
   // Hands rest on top of two tiers of daisies, clear of the rising knee.
   wrist.y+=.132*low;wrist.x+=u*.012*low;elbow.y+=.0686*low;
  }
  if(action==='bike'){
   socket.applyQuaternion(rideRotation);elbow.applyQuaternion(rideRotation);
   wrist.copy(side.grip).applyQuaternion(rideRotation);
   if(pleats){
    const bend=smooth(Math.abs(skirtTurn)/.408);
    const open=.035*smooth((h-1)/.09)+(u*skirtTurn>0?.065:.07)*bend;
    elbow.x+=u*(.018+(s.electric?0:open));
   }
   if(source==='yuning'&&!s.electric)elbow.x+=u*.043;
   elbow.x+=u*.068*side.clearance;
   palm.premultiply(rideRotation);
  }else if(s.fresh||s.studying||heart||photo){
   const contact=s.fresh||s.studying?1:photo+heart;
   delta.subVectors(hip,chest.position).applyQuaternion(inverse).multiplyScalar(contact/h);
   wrist.sub(delta);elbow.sub(delta);
  }
  const greeting=(source==='guard'||source==='guardF')&&u<0&&
   (s.duty==='salute'||s.duty==='welcome'||s.duty==='wave')?s.weight:0;
  if(greeting){
   // The uniform's fingertips meet the visor. Keep this contact in the
   // head frame as the officer turns to the visitor, then open the palm.
   const open=s.duty==='welcome'?s.openPalm:s.duty==='wave'?1:0;
   const salute=greeting*(1-open),female=source==='guardF';
   q.setFromEuler(angles.set(.12,.22,2.02,'YXZ')).premultiply(headQ);
   delta.set(female?-.067:-.059,female?.086:.082,female?.118:.104)
    .applyQuaternion(headQ).add(neckPivot);
   delta.addScaledVector(axis.copy(down).applyQuaternion(q),-.142);
   wrist.lerp(delta,salute);
   q.slerp(rot.setFromEuler(angles.set(0,1.4,3.08,'YXZ')),open);
   palm.slerp(q,greeting);
  }
  const fist=s.fist??+(action==='cheer');
  if(source==='gentian'&&fist&&action!=='bike'){
   // The feather extends past the right temple. Open the upper and
   // lower guides together, carrying the wrist around the outside of
   // the hair on the way up and on release. Retain the grip on props.
   const open=fist*Math.max(0,1-photo-heart)*smooth((wrist.y-.322)/.214);
   const outer=u<0?.061:.049;
   oldAxis.subVectors(wrist,elbow).normalize();
   elbow.x+=u*outer*.46*open;
   wrist.x+=u*outer*open;
   wrist.z+=(u<0?.03:.011)*open;
   newAxis.subVectors(wrist,elbow).normalize();
   palm.premultiply(q.setFromUnitVectors(oldAxis,newAxis));
  }
  const rest=u>0&&s.raise?0:.07+run*.68;
  const hold=action==='bike'?1:s.fresh?.19:
   rest+(1.09-rest)*fist+(.43-rest)*photo+(.22-rest)*heart;
  const free=s.fresh||s.studying||action==='bike'?0:
   (1-greeting)*(1-(s.seat||0))*Math.max(0,1-photo-heart-low);
  // A running hand closes two thirds as far as a raised fist. Only
  // the free portion of a gesture picks up the running grip.
  const grip=fistFit?fist+(run&&rest>.07?run*(2/3)*Math.max(0,1-fist-photo-heart):0):0;
  const loose=free*Math.max(0,1-fist-(u>0?s.raise||0:0))*(1-.48*run);
  arm(side,hold,free,loose,s.studying?0:s.seat||0,photo,action==='bike',grip,cheerFit?fist:0,gait,s.fresh);
  leg(side,h);
 }
 function player(trunk,head,hair,limbs,s,t,dt,fresh){
  handStep(fresh||s.reduced?0:dt);
  const r=s.rig,chest=r[trunk],h=s.torsoHeight;
  const stand=s.action==='bike'?0:Math.max(0,1-(s.seat||0)-(s.squat??+(s.action==='crouch')));
  hip.copy(chest.position);hip.y+=rise*stand;hip.z+=rest.Torso.z*stand;
  body.copy(chest.quaternion);headQ.copy(r[head].quaternion);
  playerLeg(limbs[0],s,stand);playerLeg(limbs[1],s,stand);
  if(s.seat&&!s.studying&&pad){
   // Keep the hip and its two sockets rigid. Keep the ankle constraint
   // in world space. A short shin hangs slightly in front of the seat.
   const lift=pad*h*s.seat;
   hip.y+=lift;left.socket.y+=lift;right.socket.y+=lift;
  }
  const cycling=s.action==='bike'&&!s.electric;
  if(cycling)pedal(h);
  if(s.rest>0){
   const l=restSocket(left,s,h),r=restSocket(right,s,h);
   hip.y+=(l+r)*.5;
  }
  const moving=s.stride?.time>0?s.stride.amount:0;
  settle(h,moving||Math.abs(s.stepAside||0),0,moving?s.stride.jog:0);
  // A fast walk and a run can cover the same distance. Release the
  // elbows and fingers with the braking stride, not at the action change.
  const stride=s.stride,gait=s.action==='walk'||s.action==='run'||s.action==='idle'?moving:0;
  const run=gait?stride.jog*gait:0;
  const ratio=chest.scale.y/h;
  if(s.action==='bike')seatRider(s,limbs,chest,ratio);
  playerSide(limbs[0],s,ratio,chest,run,gait);playerSide(limbs[1],s,ratio,chest,run,gait);
  // A brisk walk and a sprint can have the same measured speed. Let
  // the hair follow the stride, including a gradual return after braking.
  const wind=moving?moving*(.107+.314*stride.jog):0;
  const turn=t&&(pony||source==='gentian')&&(moving||s.turning)?
   -.049*(s.turn||0)+(moving?.058*stride.follow*stride.power:0):0;
  // In reduced motion, settle the lengths with the final footstep.
  // Keep the physical step and the phase of the walk unchanged.
  finish(t,s.reduced?dt*1.6:dt,fresh||!dt,wind,r[hair].rotation,s.studying?0:s.seat,
    cycling?h:1,pleats?smooth(moving*2):0,turn,cycling,s.seed||0);
  if(source==='yuning'&&cycling)pedalVoile(h,s.steer||0);
  // Fold the worn cap inside the head while events.js animates the tossed one.
  if(m.CapTop&&s.hatAway)m.CapTop.scale(scale.setScalar(.001));
  delta.set(0,crown,0).applyMatrix4(m.Skull);
  s.yTop=s.obj.position.y+delta.y*s.obj.scale.y+.017;
 }
 // Recycled actors adopt the new profile immediately (dt=0). A live
 // walk can promote a distant pair of shoes as finer geometry appears.
 function refit(geometry){
  const fit=campusTreads(geometry,names,rest);
  left.previous=left.tread;right.previous=right.tread;
  left.blend=right.blend=0;
  left.tread=fit.L;right.tread=fit.R;
 }
 function bindPose(){
  for(let i=0;i<matrices.length;i++)matrices[i].makeTranslation(anchors[3*i],anchors[3*i+1],anchors[3*i+2]);
  dirty=true;
 }
 return {skeleton,pose,player,refit,frames:m,bindPose,dispose(){skeleton.dispose()}};
}
