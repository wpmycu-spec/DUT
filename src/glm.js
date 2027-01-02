// GLM v003 · Midolan Atelier · Copyright (c) 2026 Asakitan
// SPDX-License-Identifier: LicenseRef-MITNC-1.1
// One decode, one set of meshes and maps, a separate skeleton per wearer.
const Glm=(()=>{
 const T=THREE,scale=1.65/1.6167,top=1.649*scale,eye=1.431677*scale;
 const supported=typeof DecompressionStream==='function'&&typeof document!=='undefined';
 const yieldFrame=()=>globalThis.scheduler?.postTask?.(()=>{})??new Promise(done=>setTimeout(done,0));
 let source,pending,asset,decoding=false,failed=false,wearers=0,idle;

 function unpack(data){
  if(typeof data!=='string'){
   const bytes=new Uint8Array(data.buffer??data,data.byteOffset||0,data.byteLength);
   if(bytes[0]!==31||bytes[1]!==139)return Promise.resolve(bytes.slice().buffer);
   return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  // Decode complete quartets into the gzip stream. No intermediate
  // binary string the size of the entire character.
  let offset=data.indexOf(',')+1,tick=performance.now();
  const stream=new ReadableStream({
   async pull(sink){
    if(performance.now()-tick>5){
     await yieldFrame();
     tick=performance.now();
    }
    const end=offset+192*1024,block=data.slice(offset,end);
    let bytes;
    if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(block);
    else{
     const raw=atob(block);
     bytes=new Uint8Array(raw.length);
     for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
    }
    sink.enqueue(bytes);
    offset=end;
    if(end>=data.length)sink.close();
   }
  });
  return new Response(stream.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 }

 async function decode(){
  if(!source&&document.readyState==='loading')
   await new Promise(done=>document.addEventListener('DOMContentLoaded',done,{once:true}));
  if(!source)throw Error('Missing GLM v003 model');
  decoding=true;
  await yieldFrame();
  const buffer=unpack(source);
  source=null;
  const loader=new MidolanThree.GLTFLoader();
  // The sampler arrays can be bound one take per task while PNG decoding runs.
  let queue=Promise.resolve();
  loader.register(parser=>({
   name:'CampusGlmTakes',
   beforeRoot(){
    // Use the campus texture preference, including rescue boot. Request
    // the smaller bitmap during decode so no 2K GPU upload is needed.
    const images=parser.textureLoader;
    if(typeof textureTier!=='undefined'&&textureTier===0&&images?.isImageBitmapLoader){
     images.setOptions({...images.options,resizeWidth:1024,resizeHeight:1024,resizeQuality:'high'});
    }
   },
   loadAnimation(i){
    return queue=queue.then(yieldFrame).then(()=>parser.loadAnimation(i));
   }
  }));
  const {scene,animations,parser}=await loader.parseAsync(await buffer,'');
  const skin=scene.getObjectByName('GlmSurface')?.skeleton;
  if(skin?.bones.length!==292||animations.length!==8||
     !['Idle','Walk','Run','Heart','Eyes','Tails','Turn','Arrival'].every(k=>animations.some(a=>a.name===k)))
   throw Error('Invalid GLM v003 skeleton or takes');
  const parts=[],levels=new Map(),maps=new Set();
  scene.traverse(o=>{
   if(!o.isSkinnedMesh)return;
   if(o.skeleton!==skin||!o.bindMatrix.equals(identity))throw Error('Incompatible GLM bind '+o.name);
   if(o.material.map){
    maps.add(o.material.map);
    o.material.map.anisotropy=4;
   }
   parts.push(o);
  });
  if(parts.length!==12||maps.size!==3||parts.reduce((n,o)=>n+o.geometry.index.count,0)!==317944*3)
   throw Error('Invalid GLM v003 material batches');
  // Each lower tier owns just an index buffer. UVs, positions, skinning
  // and all five expression / sleeve targets use the same vertex indices.
  for(const o of parts){
   const g=o.geometry,tiers=[g];
   if(g.userData.lod?.length!==3)throw Error('Missing GLM distance indices');
   for(const idx of g.userData.lod){
    if(idx==null){tiers.push(null);continue}
    const lower=new T.BufferGeometry();
    for(const [name,a] of Object.entries(g.attributes))lower.setAttribute(name,a);
    lower.morphAttributes=g.morphAttributes;
    lower.morphTargetsRelative=g.morphTargetsRelative;
    lower.setIndex(await parser.getDependency('accessor',idx));
    tiers.push(lower);
   }
   levels.set(g,tiers);
  }
  await yieldFrame();
  const takes=glmTakes(scene,animations);
  return {scene,skin,takes,levels,maps};
 }
 const identity=new T.Matrix4();
 function receive(data){
  // A peer may request GLM while the single-file HTML is still parsing.
  // Let the deferred tag supply bytes to that pending DOMContentLoaded load.
  if(!asset&&(!decoding||failed)){
   source=data;
   if(failed){failed=false;decoding=false;pending=null}
  }
 }
 function load(){
  if(!supported)return Promise.resolve(false);
  return pending??=decode().then(data=>{asset=data;return true}).catch(error=>{
   failed=true;console.error('GLM v003 模型载入失败',error);return false;
  });
 }
 // Do not discard the skeleton of another peer on a costume change.
 // Shared GPU buffers can be released after leaving the studio. Retain
 // decoded CPU data for a later re-entry without fetching a new file.
 function release(){
  if(wearers||!asset)return false;
  for(const tiers of asset.levels.values())for(const g of tiers)g?.dispose();
  for(const map of asset.maps)map.dispose();
  return true;
 }
 function create(trunk,head,hair,limbs,lighting={value:0},lod=0){
  if(!asset)throw Error('GLM v003 is not ready');
  const {scene,skin,takes,levels}=asset;
  const mesh=new T.Group(),root=scene.clone(true);
  mesh.name='GLM';
  mesh.userData.campusCast='glm';
  mesh.scale.setScalar(scale);
  mesh.add(root);
  // SkeletonUtils.clone would allocate a palette per material. Rebind
  // all twelve surfaces to the same 292 cloned bones and texture.
  const bones=new Map(),surfaces=[],paints=new Map();
  root.traverse(o=>{
   if(o.isBone)bones.set(o.name,o);
   if(!o.isSkinnedMesh)return;
   const base=o.material;
   if(!paints.has(base)){
    const paint=base.clone();
    paint.onBeforeCompile=campusJoints.skin;
    paint.customProgramCacheKey=()=> 'dut-glm-v003';
    paints.set(base,paint);
   }
   o.material=paints.get(base);
   o.boundingSphere=new T.Sphere(new T.Vector3(0,.84,0),1.53);
   surfaces.push({o,tiers:levels.get(o.geometry)});
  });
  const skeleton=new T.Skeleton(skin.bones.map(b=>bones.get(b.name)),skin.boneInverses);
  skeleton.computeBoneTexture=campusJoints.texture;
  for(const {o} of surfaces)o.skeleton=skeleton;
  const joint=skeleton.bones[0],world=new T.Matrix4(),updateWorld=joint.updateMatrixWorld;
  let dirty=true,upload=true,disposed=false;
  joint.updateMatrixWorld=function(force){
   if(!dirty&&world.equals(root.matrixWorld))return;
   updateWorld.call(this,force);
   world.copy(root.matrixWorld);
   dirty=false;upload=true;
  };
  skeleton.update=function(){
   if(!upload&&!dirty&&world.equals(root.matrixWorld))return;
   campusJoints.update.call(this);
   upload=false;
  };
  const animate=glmMotion(root,takes,trunk,limbs,scale);
  let lastNight=-1,current=-1;
  function tint(){
   if(lastNight===lighting.value)return;
   const n=lastNight=lighting.value;
   for(const [base,paint] of paints){
    const c=base.color;
    paint.color.setRGB(c.r*(1-.57*n),c.g*(1-.51*n),c.b*(1-.32*n));
   }
  }
  function level(value){
   tint();
   const id=Math.max(0,Math.min(3,value|0));
   if(current===id)return;
   current=id;
   for(const {o,tiers} of surfaces){
    const next=tiers[current];
    o.visible=!!next;
    if(next)o.geometry=next;
   }
  }
  level(lod);
  function pose(s,t,dt,fresh){
   if(animate(s,t,dt,fresh,current)!==false)dirty=true;
   if(!s.seat&&s.action!=='bike'&&s.action!=='crouch')
    s.yTop=s.obj.position.y+top*s.obj.scale.y;
  }
  function player(_trunk,_head,_hair,_limbs,state,t,dt,fresh){
   tint();
   pose(state,t,dt,fresh);
  }
  function dispose(){
   if(disposed)return;
   disposed=true;
   mesh.removeFromParent();
   skeleton.dispose();
   for(const paint of paints.values())paint.dispose();
   mesh.clear();
   if(--wearers===0&&typeof window!=='undefined'){
    clearTimeout(idle);
    idle=setTimeout(release,30000);
    idle?.unref?.();
   }
  }
  clearTimeout(idle);
  wearers++;
  return {key:'glm',mesh,eye,top,pose,player,level,dispose};
 }
 return {get available(){return supported&&!failed},get ready(){return !!asset},
  get failed(){return failed},receive,load,create,release};
})();
