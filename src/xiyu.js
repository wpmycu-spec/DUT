// Local optional character. The model is packed after the campus engine and
// decoded only on selection. This reader is deliberately scoped to the GLB
// layout emitted by tools/xiyu/exporter.py. It never opens URLs or user files.
const Xiyu=(()=>{
 const T=THREE;
 let resource,pending,source,failed=false;
 const available=typeof DecompressionStream==='function'&&typeof document!=='undefined';

 async function decode(){
  if(!source&&document.readyState==='loading')
   await new Promise(done=>document.addEventListener('DOMContentLoaded',done,{once:true}));
  if(!source)throw Error('Missing Xiyu model');
  const packed=source.slice(source.indexOf(',')+1);
  const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(packed):Uint8Array.from(atob(packed),c=>c.charCodeAt(0));
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const buffer=await new Response(stream).arrayBuffer(),header=new DataView(buffer);
  const n=header.getUint32(12,true),start=28+n;
  if(header.getUint32(0,true)!==0x46546c67||header.getUint32(4,true)!==2||
     header.getUint32(8,true)!==buffer.byteLength)throw Error('Invalid Xiyu model');
  const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,n)));
  const types={5121:Uint8Array,5123:Uint16Array,5126:Float32Array};
  function array(index){
   const a=doc.accessors[index],view=doc.bufferViews[a.bufferView];
   const Scalar=types[a.componentType];
   return new Scalar(buffer,start+view.byteOffset,view.byteLength/Scalar.BYTES_PER_ELEMENT);
  }
  const image=doc.bufferViews[doc.images[0].bufferView],img=new Image();
  const url=URL.createObjectURL(new Blob([new Uint8Array(buffer,start+image.byteOffset,image.byteLength)],{type:'image/png'}));
  try{img.src=url;await img.decode()}finally{URL.revokeObjectURL(url)}
  const map=new T.Texture(img);
  map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true;
  const nodes=doc.nodes,skin=doc.skins[0],names=skin.joints.map(j=>nodes[j].name);
  const matrices=array(skin.inverseBindMatrices),origins=Object.create(null);
  names.forEach((name,i)=>{
   origins[name]=new T.Vector3().fromArray(matrices,16*i+12).negate();
  });
  const parts=nodes.filter(node=>node.mesh!=null).map(node=>{
   const prim=doc.meshes[node.mesh].primitives[0],a=prim.attributes;
   return {node,a,size:doc.accessors[a.POSITION].count,idx:array(prim.indices)};
  });
  const count=parts.reduce((n,p)=>n+p.size,0);
  if(count>65535)throw Error('Xiyu index width');
  const geo=new T.BufferGeometry(),indices=new Uint16Array(parts.reduce((n,p)=>n+p.idx.length,0));
  function field(name,Type,size,normalized=false){
   const data=new Type(count*size);
   geo.setAttribute(name,new T.BufferAttribute(data,size,normalized));
   return data;
  }
  const pos=field('position',Float32Array,3),normal=field('normal',Float32Array,3);
  const color=field('color',Uint16Array,4,true),uv=field('uv',Uint16Array,2,true);
  const joint=field('skinIndex',Uint8Array,4),weight=field('skinWeight',Uint8Array,4,true);
  const paint=field('paint',Uint8Array,1);
  let nv=0,ni=0;
  for(const {node,a,size,idx} of parts){
   pos.set(array(a.POSITION),nv*3);
   normal.set(array(a.NORMAL),nv*3);
   color.set(array(a.COLOR_0),nv*4);
   uv.set(array(a.TEXCOORD_0),nv*2);
   if(node.skin!=null){
    joint.set(array(a.JOINTS_0),nv*4);
    weight.set(array(a.WEIGHTS_0),nv*4);
    if(node.name==='Head')paint.fill(1,nv,nv+size);
   }else{
    // Bake only the neutral eye transforms into the batch, so the authored
    // iris UVs and the socket lip move together with the head.
    const q=new T.Quaternion().fromArray(node.rotation);
    const c=new T.Vector3().fromArray(node.translation).add(origins.Skull);
    const eye=names.indexOf('Skull'),v=new T.Vector3();
    for(let j=nv;j<nv+size;j++){
     v.fromArray(pos,j*3).applyQuaternion(q).add(c).toArray(pos,j*3);
     v.fromArray(normal,j*3).applyQuaternion(q).toArray(normal,j*3);
     joint[j*4]=eye;weight[j*4]=255;paint[j]=2;
    }
   }
   for(const i of idx)indices[ni++]=nv+i;
   nv+=size;
  }
  geo.setIndex(new T.BufferAttribute(indices,1));
  geo.name='Xiyu';
  source=null;
  return {geo,map,names,origins,angle:nodes[skin.skeleton].extras.armOpen*Math.PI/180};
 }

 function load(){
  if(!available)return Promise.resolve(false);
  return pending??=decode().then(data=>{resource=data;return true}).catch(err=>{
   failed=true;console.error('汐羽模型载入失败',err);return false;
  });
 }

 function porcelain(map,night){
  const material=new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide});
  material.name='Xiyu · Lagoon';
  material.onBeforeCompile=shader=>{
   campusJoints.skin(shader);
   shader.uniforms.lagoonNight=night;
   const varyings='varying float vPaint; varying vec3 vLagoonNormal,vLagoonView;\n';
   shader.vertexShader='attribute float paint; '+varyings+shader.vertexShader
    .replace('#include <project_vertex>','#include <project_vertex>\n vPaint=paint;vLagoonNormal=transformedNormal;vLagoonView=-mvPosition.xyz;');
   shader.fragmentShader=varyings+'uniform float lagoonNight;\n'+shader.fragmentShader
    .replace('#include <opaque_fragment>',`
     // Match the two studio ramps in view space. The softer skin ramp
     // preserves the bridge and cheeks as the player orbits the camera.
     vec3 normal=normalize(vLagoonNormal)*(gl_FrontFacing?1.:-1.);
     vec3 key=normalize(vec3(-.34,.68,.65));
     float light=dot(normal,key);
     vec3 shade=mix(vec3(.656,.643,.802),vec3(.687,.666,.815),smoothstep(0.,.099,light));
     shade=mix(shade,vec3(.905,.907,.962),smoothstep(.099,.16,light));
     shade=mix(shade,vec3(1.),smoothstep(.16,.63,light));
     if(vPaint>.5){
      shade=mix(vec3(.815,.732,.786),vec3(.933,.882,.954),smoothstep(0.,.095,light));
      shade=mix(shade,vec3(1.),smoothstep(.095,.42,light));
     }
     float contour=1.-smoothstep(.055,.29,abs(dot(normal,normalize(vLagoonView))));
     shade*=1.-contour*(vPaint>.5?.05:.17);
     if(vPaint>1.5)shade=vec3(1.);
     vec3 tone=diffuseColor.rgb*shade;
     vec3 nightTint=mix(vec3(1.),vec3(.43,.49,.68),lagoonNight);
     outgoingLight=tone*nightTint;
     #include <opaque_fragment>
    `);
  };
  return material;
 }

 // Each viewport has one local figure. Its pose is expressed in actor space.
 // Using a detached skeleton keeps map coordinates out of the skin and avoids
 // rebuilding a second actor hierarchy for reflections and the rear camera.
 function create(trunk,head,hair,limbs){
  const {geo,map,names,origins,angle}=resource;
  const bones=names.map(()=>new T.Bone()),matrix={},night={value:0};
  const inverses=names.map((name,i)=>{
   const p=origins[name];
   bones[i].name=name;matrix[name]=bones[i].matrixWorld;
   return new T.Matrix4().makeTranslation(-p.x,-p.y,-p.z);
  });
  const mesh=new T.SkinnedMesh(geo,porcelain(map,night));
  mesh.name='Xiyu';mesh.bindMode='detached';
  const skeleton=new T.Skeleton(bones,inverses);
  skeleton.computeBoneTexture=campusJoints.texture;
  skeleton.update=campusJoints.update;
  mesh.bind(skeleton,new T.Matrix4());
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.94,0),1.48);
  const v=()=>new T.Vector3(),scale=v(),delta=v();
  const down=v().set(0,-1,0),dir=v(),q=new T.Quaternion(),swing=new T.Euler();
  const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
  const neck=origins.Skull.clone().sub(origins.Torso);
  const pin=origins.Tail.clone().sub(origins.Skull);
  const lengths=origins.Lengths.clone().sub(origins.Tail),tips=origins.Tips.clone().sub(origins.Lengths);
  function hinge(out,parent,origin,rotation){
   out.makeRotationFromQuaternion(rotation).setPosition(origin).premultiply(parent);
  }
  const sides=limbs.map(a=>{
   const k=a.s>0?'L':'R',m=label=>matrix[label+k];
   const local=(n,parent)=>origins[n+k].clone().sub(origins[parent+k]);
   return {a,knuckles:m('Knuckles'),digits:m('Digits'),thumb:m('Thumb'),
    knuckle:local('Knuckles','Hand'),digit:local('Digits','Knuckles'),root:local('Thumb','Hand'),
    upper:m('Upper'),lower:m('Lower'),hand:m('Hand'),thigh:m('Thigh'),calf:m('Calf'),
    shoe:m('Shoe'),front:m('Front'),back:m('Back'),undo:new T.Matrix4().makeRotationZ(-angle*a.s),
    shoulder:origins['Upper'+k].clone().sub(origins.Torso),elbow:v(),wrist:v(),
    pivot:origins['Thigh'+k].clone().sub(origins.Torso)};
  });
  function limb(out,p0,p1,len,undo){
   dir.subVectors(p1,p0);
   scale.set(1,dir.length()/len,1);
   q.setFromUnitVectors(down,dir.normalize());
   out.compose(p0,q,scale).multiply(undo).premultiply(matrix.Torso);
  }
  const flow=[0,0,0];
  function pose(s,t,dt,fresh){
   const r=s.rig,torso=r[trunk],face=r[head],tail=r[hair],height=s.torsoHeight;
   matrix.Torso.compose(torso.position,torso.quaternion,scale.setScalar(height));
   hinge(matrix.Skull,matrix.Torso,neck,face.quaternion);
   const breeze=tail.rotation,run=s.action==='run'?s.stride.jog*s.stride.amount:0;
   // Small time-based lags keep the ends swinging through a change of gait.
   let following=run*.421+(s.action==='walk'?.107*s.stride.amount:0)+clamp(breeze.x,-.03,.18);
   for(let i=0;i<flow.length;i++){
    flow[i]+=(following-flow[i])*(fresh?1:1-Math.exp(-dt*(22-5*i)));
    following=flow[i];
   }
   swing.set(.75*flow[0],clamp(breeze.y,-.05,.05),
    clamp(breeze.z+.014*Math.sin(t*2.45),-.1,.1));
   hinge(matrix.Tail,matrix.Skull,pin,q.setFromEuler(swing));
   swing.set(.218*flow[1]+.022*Math.sin(t*3.4),0,.029*Math.sin(t*2.45-.43));
   hinge(matrix.Lengths,matrix.Tail,lengths,q.setFromEuler(swing));
   swing.set(.107*flow[2]+.038*Math.sin(t*3.4-.89),0,.046*Math.sin(t*2.45-.87));
   hinge(matrix.Tips,matrix.Lengths,tips,q.setFromEuler(swing));
   let lead=0,trail=0;
   for(const side of sides){
    const shin=r[side.a.shin].position,hip=r[side.a.thigh].position;
    side.knee=Math.atan2(shin.z-hip.z,hip.y-shin.y)+torso.rotation.x;
    lead=Math.max(lead,side.knee);
    trail=Math.max(trail,-side.knee);
   }
   for(const side of sides){
    const {a,shoulder,elbow,wrist,undo}=side;
    const u=a.s,palm=r[a.palm],b=r[a.thigh],c=r[a.shin],shoe=r[a.shoe];
    const ratio=torso.scale.y/height;
    const hold=s.action==='bike'?1:s.action==='cheer'?1.09:s.action==='photo'?.43:
     s.action==='heart'?.22:s.fresh?.19:u>0&&s.raise?0:.08+run*.68;
    elbow.copy(r[a.lower].position);elbow.y*=ratio;
    wrist.copy(palm.position);wrist.y*=ratio;
    // The bicycle rig gives us the centre of the handle, not the wrist.
    if(s.action==='bike')wrist.add(delta.set(.027*u,.064,0).applyQuaternion(palm.quaternion));
    if(s.seat&&!s.studying){wrist.y+=.054*s.seat;elbow.y+=.026*s.seat}
    // The flared hem is wider than the default dress. Move only a hand
    // passing the hip, leaving the camera, bicycle and raised hand targets.
    const pass=clamp((.14-wrist.y)*6,0,1)*clamp((.246-Math.abs(wrist.z))*9,0,1);
    const push=pass*Math.max(0,.298-u*wrist.x);
    wrist.x+=u*push;elbow.x+=u*push*.32;
    limb(side.upper,shoulder,elbow,.216,undo);
    limb(side.lower,elbow,wrist,.258,undo);
    side.hand.compose(wrist,palm.quaternion,scale.set(1,1,1)).multiply(undo).premultiply(matrix.Torso);
    side.knuckles.makeRotationZ(-u*1.11*hold).setPosition(side.knuckle).premultiply(side.hand);
    side.digits.makeRotationZ(-u*1.33*hold).setPosition(side.digit).premultiply(side.knuckles);
    swing.set(.58*hold,-u*.14*hold,-u*.72*hold);
    hinge(side.thumb,side.hand,side.root,q.setFromEuler(swing));
    side.thigh.compose(b.position,b.quaternion,scale.set(height,b.scale.y,height));
    side.calf.compose(c.position,c.quaternion,scale.set(height,c.scale.y*.374/.378,height));
    side.shoe.compose(shoe.position,shoe.quaternion,shoe.scale);

    // Front and back panels can yield independently to opposing strides.
    const high=clamp((lead-1.54)*2.7,0,1);
    const forward=clamp(Math.max((.72+.19*high)*lead,side.knee)*.97-.194+.16*high,0,1.94);
    const rear=clamp(Math.max(.54*trail,-side.knee)-.186,0,1.016);
    const fold=clamp((forward-.36)*.945,0,1);
    delta.copy(side.pivot);
    delta.y+=.015*fold+.023*high;delta.z+=.034*fold+.03*forward-.033*high;
    side.front.makeRotationX(-forward).scale(scale.set(1,1-.22*fold,1-.16*fold))
     .setPosition(delta).premultiply(matrix.Torso);
    delta.copy(side.pivot);delta.z-=.035*rear;
    side.back.makeRotationX(rear).setPosition(delta).premultiply(matrix.Torso);
   }
   const crown=delta.set(0,.278,0).applyMatrix4(matrix.Skull);
   s.yTop=s.obj.position.y+crown.y*s.obj.scale.y+.017;
  }
  return {mesh,night,pose};
 }
 return {get available(){return available&&!failed},get ready(){return !!resource},receive(url){source=url},load,create};
})();
