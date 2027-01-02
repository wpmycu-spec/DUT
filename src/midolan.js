// Midolan v015 · © 2026 Asakitan · SPDX-License-Identifier: LicenseRef-MITNC-1.1
// The game uses the author's colour pass, joint animation and four inks.
// All media is embedded. A single lazy decode supplies the campus and studio.
const Midolan=(()=>{
 const T=THREE;
 let source,resource,pending,failed=false;
 const available=typeof DecompressionStream==='function'&&typeof document!=='undefined';
 const pause=()=>globalThis.scheduler?.postTask?.(()=>{})??new Promise(done=>setTimeout(done,0));
 function unpack(data){
  // Each base64 block ends on a complete quartet. Feed the inflater
  // directly, without an extra 6 MB binary string or compressed Blob.
  let offset=data.indexOf(',')+1,tick=performance.now();
  const stream=new ReadableStream({
   async pull(sink){
    if(performance.now()-tick>6){
     await pause();
     tick=performance.now();
    }
    const end=offset+256*1024,text=data.slice(offset,end);
    let bytes;
    if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(text);
    else{
     const raw=atob(text);
     bytes=new Uint8Array(raw.length);
     for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
    }
    sink.enqueue(bytes);
    offset=end;
    if(offset>=data.length)sink.close();
   }
  });
  return new Response(stream.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 }
 // The 4096² WebP can finish with a large pixel copy on the UI thread.
 // Match Three's ImageBitmapLoader options and transfer the bitmap once.
 async function decodeAtlas({data}){
  try{
   const image=await createImageBitmap(data,{premultiplyAlpha:'none',colorSpaceConversion:'none'});
   postMessage(image,[image]);
  }catch{postMessage(null)}
 }
 function prepareAtlas(parser){
  const original=parser.textureLoader;
  if(!original?.isImageBitmapLoader||typeof Worker==='undefined')return;
  parser.textureLoader={
   isImageBitmapLoader:true,
   async load(url,ready,...rest){
    if(!url.startsWith('blob:'))return original.load(url,ready,...rest);
    let script,worker,timer,image;
    try{
     // The loader supplies a local Blob URL for v015's embedded image.
     const blob=await (await fetch(url)).blob();
     script=URL.createObjectURL(new Blob(['onmessage=',decodeAtlas],{type:'text/javascript'}));
     worker=new Worker(script);
     image=await new Promise(resolve=>{
      worker.onmessage=({data})=>resolve(data);
      worker.onerror=e=>{e.preventDefault();resolve(null)};
      worker.onmessageerror=()=>resolve(null);
      timer=setTimeout(resolve,16000);
      worker.postMessage(blob);
     });
    }catch{
     // A restrictive host can block local workers.
    }finally{
     clearTimeout(timer);worker?.terminate();
     if(script)URL.revokeObjectURL(script);
    }
    if(image){await pause();ready(image)}
    else original.load(url,ready,...rest);
   }
  };
 }
 // One deformation in the decoded rest mesh, shared by all four LODs.
 // Match the hollow below the cheek to the side locks without moving the
 // eye rig, nose, mouth centre or chin tip. Transport the ink directions
 // with the inverse transpose of that same field.
 function cheek({position:p,_ink:ink}){
  const ramp=u=>u<=0?0:u>=1?1:u*u*(3-2*u);
  const slope=u=>u<=0||u>=1?0:6*u*(1-u);
  for(let i=0;i<p.count;i++){
   const d=1.4554-p.getY(i),x=p.getX(i),a=Math.abs(x),z=p.getZ(i);
   if(d<=.031||d>=.074||a<=.012||a>=.093||z<=.012)continue;
   const s=Math.sign(x),l=(a-.012)/.03,r=(.093-a)/.026;
   const top=(d-.031)/.018,bottom=(.074-d)/.024,front=(z-.012)/.022;
   const side=ramp(l)*ramp(r),arc=ramp(top)*ramp(bottom),f=ramp(front);
   const amount=.0035;
   p.setX(i,x-s*amount*side*arc*f);
   if(!ink.getW(i))continue;
   const dx=amount*arc*f*(slope(l)*ramp(r)/.03-ramp(l)*slope(r)/.026);
   const dy=s*amount*side*f*(slope(top)*ramp(bottom)/.018-ramp(top)*slope(bottom)/.024);
   const dz=s*amount*side*arc*slope(front)/.022;
   const nx=(ink.getX(i)-128)/(1-dx),ny=ink.getY(i)-128-dy*nx,nz=ink.getZ(i)-128+dz*nx;
   const norm=127/Math.max(.0001,Math.hypot(nx,ny,nz));
   ink.setXYZ(i,128+Math.round(norm*nx),128+Math.round(norm*ny),128+Math.round(norm*nz));
  }
 }
 async function decode(){
  if(!source&&document.readyState==='loading')
   await new Promise(done=>document.addEventListener('DOMContentLoaded',done,{once:true}));
  if(!source)throw Error('Missing Midolan model');
  // A newly visible peer can request this in the middle of a frame.
  await pause();
  const packed=unpack(source);
  source=null;
  const buffer=await packed;
  await pause();
  const loader=new MidolanThree.GLTFLoader();
  // Give the browser a rendering opportunity between the seven takes.
  // Three still parses all channels and starts the image in parallel.
  let queue=Promise.resolve();
  loader.register(parser=>({
   name:'MidolanTakes',
   beforeRoot(){prepareAtlas(parser);return pause()},
   loadAnimation(i){
    return queue=queue.then(pause).then(()=>parser.loadAnimation(i));
   }
  }));
  const {scene,animations,parser}=await loader.parseAsync(buffer,'');
  await pause();
  const surface=scene.getObjectByName('MidolanSurface');
  if(surface?.skeleton?.bones.length!==175||animations.length!==7||
     surface.geometry.index.count!==76842*3||!surface.material.map)throw Error('Invalid Midolan bundle');
  const geo=surface.geometry,attrs=geo.attributes;
  cheek(attrs);
  // Lower tiers are just alternate triangle lists into the same skin.
  // Do not mutate a shared index when two peers are at different distances.
  const levels=[geo],lod=parser.json.meshes[0].extras.lod;
  if(lod?.length!==3)throw Error('Missing distance tiers');
  for(const accessor of lod){
   const index=await parser.getDependency('accessor',accessor);
   const tier=new T.BufferGeometry();
   for(const key of ['position','skinIndex','skinWeight','uv'])tier.setAttribute(key,attrs[key]);
   tier.setIndex(index);levels.push(tier);
  }
  const map=surface.material.map;
  map.anisotropy=4;
  // Stroke positions and weights stay on the same GPU buffers as the body.
  const hull=new T.BufferGeometry();
  for(const name of ['position','skinIndex','skinWeight','_ink'])hull.setAttribute(name,attrs[name]);
  const src=geo.index.array,swatch=attrs._ink.array;
  let n=0;
  for(let i=0;i<src.length;i+=3)if(swatch[4*src[i]+3])n+=3;
  const visible=new src.constructor(n);
  for(let i=0,j=0;i<src.length;i+=3){
   if(!swatch[4*src[i]+3])continue;
   visible[j++]=src[i];visible[j++]=src[i+1];visible[j++]=src[i+2];
  }
  hull.setIndex(new T.BufferAttribute(visible,1));
  // Crown of the v015 hair, excluding horns. Match the campus reference
  // height so that all entries share the same 5 cm height increments.
  const scale=1.65/1.6376;
  const takes=midolanTakes(scene,animations);
  await pause();
  return {scene,takes,hull,map,scale,levels};
 }
 function load(){
  if(!available)return Promise.resolve(false);
  return pending??=decode().then(data=>{resource=data;return true}).catch(err=>{
   failed=true;console.error('米多岚模型载入失败',err);return false;
  });
 }
 function contour(){
  // W stores palette * 64 + hundredths of a pattern unit. Project in view
  // space so a profile retains an even stroke as the camera zooms out.
  const pixel={value:1};
  const ink=new T.ShaderMaterial({
   uniforms:{pixel},side:T.BackSide,
   vertexShader:`
    #include <skinning_pars_vertex>
    attribute vec4 _ink;
    uniform float pixel;
    varying vec3 tint;
    void main(){
     vec3 objectNormal=(_ink.xyz-128.)/127.;
     #include <skinbase_vertex>
     #include <skinnormal_vertex>
     #include <begin_vertex>
     #include <skinning_vertex>
     float group=floor(_ink.w/64.);
     tint=group<.5?vec3(.016,.012,.021):group<1.5?vec3(.094,.036,.054):
          group<2.5?vec3(.036,.025,.048):vec3(.089,.052,.083);
     vec4 p=modelViewMatrix*vec4(transformed,1.);
     vec3 n=normalMatrix*objectNormal;
     float unit=pixel*max(.001,-p.z)/projectionMatrix[1][1];
     float width=clamp(.00002*mod(_ink.w,64.),.4*unit,1.28*unit);
     width*=.94+.09*n.x-.16*n.y;
     p.xy+=width*n.xy;
     p.z+=width*min(n.z,0.)-.000045;
     gl_Position=projectionMatrix*p;
    }`,
   fragmentShader:`
    varying vec3 tint;
    void main(){
     gl_FragColor=vec4(tint,1.);
     #include <colorspace_fragment>
    }`
  });
  ink.onBeforeCompile=campusJoints.skin;
  return ink;
 }
 function create(trunk,head,hair,limbs,lighting={value:0},lod=0){
  const {scene,takes,hull,map,scale,levels}=resource;
  const root=MidolanThree.clone(scene),mesh=new T.Group();
  mesh.name='Midolan';mesh.userData.campusCast='midolan';
  mesh.add(root);
  mesh.scale.setScalar(scale);
  const body=root.getObjectByName('MidolanSurface');
  const surface=new T.MeshBasicMaterial({map,side:T.DoubleSide});
  body.material=surface;
  const smile={value:0};
  surface.onBeforeCompile=shader=>{
   campusJoints.skin(shader);
   // The lip is a pressure stroke on v015's face chart. A small local
   // change of coordinates carries that stroke with the cheek, remaining
   // correct in profile and sharing the original material and draw.
   shader.uniforms.midolanSmile=smile;
   shader.fragmentShader='uniform float midolanSmile;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    #ifdef USE_MAP
     vec2 st=vMapUv,m=st-vec2(.4379,.4602);
     if(abs(m.x)<.008&&abs(m.y)<.005){
      float w=1.-smoothstep(.68,1.,max(abs(m.x)/.008,abs(m.y)/.005));
      float x=m.x*(.951-.175*midolanSmile);
      st.x+=w*(x-m.x);
      st.y-=w*min(1.,x*x/.000011)*(.00032+.00177*midolanSmile);
     }
     diffuseColor*=texture2D(map,st,-.45);
    #endif
   `);
  };
  surface.customProgramCacheKey=()=> 'midolan-color-v2';
  const skeleton=body.skeleton;
  skeleton.computeBoneTexture=campusJoints.texture;
  // The attached rig includes the actor's world transform. Repeated
  // camera passes can reuse a pose only while that transform also agrees.
  const joint=skeleton.bones[0],world=new T.Matrix4();
  const updateWorld=joint.updateMatrixWorld;
  let dirty=true,upload=true;
  joint.updateMatrixWorld=function(force){
   if(!dirty&&world.equals(root.matrixWorld))return;
   updateWorld.call(this,force);
   world.copy(root.matrixWorld);
   dirty=false;upload=true;
  };
  skeleton.update=function(){
   // A caller may also have used updateWorldMatrix(true,true) directly.
   if(!upload&&!dirty&&world.equals(root.matrixWorld))return;
   campusJoints.update.call(this);
   upload=false;
  };
  const pen=new T.SkinnedMesh(hull,contour());
  pen.name='MidolanInk';
  pen.bind(body.skeleton,body.bindMatrix);
  const size=new T.Vector2();
  pen.onBeforeRender=r=>{
   pen.material.uniforms.pixel.value=2/r.getDrawingBufferSize(size).y;
  };
  root.add(pen);
  for(const part of [body,pen]){
   part.boundingSphere=new T.Sphere(new T.Vector3(0,.86,0),1.46);
  }
  const animate=midolanMotion(root,takes,trunk,limbs,scale);
  let lastNight=-1;
  function tint(){
   if(lastNight===lighting.value)return;
   const n=lastNight=lighting.value;
   surface.color.setRGB(1-.57*n,1-.51*n,1-.32*n);
  }
  function level(value){
   // A stationary remote wearer can hold a pose while the sun moves.
   tint();
   body.geometry=levels[value]||levels[0];
   pen.visible=value===0;
  }
  level(lod);
  function pose(s,t,dt,fresh){
   if(animate(s,t,dt,fresh))dirty=true;
   const e=s.expression;
   const target=e==='wink'||e==='wink-l'||e==='wink-r'||e==='smile'||e==='happy'?1:
    e&&e!=='auto'?0:s.action==='wave'||s.action==='heart'||s.action==='cheer'?.86:0;
   smile.value+=(target-smile.value)*(e||fresh||!dt||s.reduced?1:1-Math.exp(-dt*13));
   if(!s.seat&&s.action!=='bike'&&s.action!=='crouch')
    s.yTop=s.obj.position.y+1.691*s.obj.scale.y;
  }
  function player(_trunk,_head,_hair,_limbs,state,t,dt,fresh){
   tint();
   pose(state,t,dt,fresh);
  }
  function dispose(){
   mesh.removeFromParent();
   body.skeleton.dispose();
   surface.dispose();pen.material.dispose();mesh.clear();
  }
  return {key:'midolan',mesh,pose,player,level,dispose};
 }
 return {get available(){return available&&!failed},get ready(){return !!resource},receive(url){source=url},load,create};
})();
