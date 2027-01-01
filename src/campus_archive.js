// A standalone build supplies a data URL. Tests and offline tools pass bytes.
function campusStream(input){
 if(typeof input==='string'){
  const comma=input.indexOf(',');
  if(comma<0||!input.startsWith('data:'))throw Error('Invalid cast data URL');
  const text=input.slice(comma+1);
  if(Uint8Array.fromBase64)input=Uint8Array.fromBase64(text);
  else{
   const raw=atob(text);
   input=new Uint8Array(raw.length);
   for(let i=0;i<raw.length;i++)input[i]=raw.charCodeAt(i);
  }
 }
 return new Response(new Blob([input]).stream().pipeThrough(new DecompressionStream('gzip')));
}

// Offline DUTC v1, written by tools/qinghe/pack.py. Keep the meshopt streams
// compressed until a particular character and distance are actually visible.
async function readCampusArchive(T,source){
 function check(ok,what){
  if(!ok)throw Error('Invalid campus.cast '+what);
 }
 async function unpack(input){
  const buffer=await campusStream(input).arrayBuffer(),header=new DataView(buffer);
  check(buffer.byteLength>=8&&header.getUint32(0,true)===0x43545544,'signature');
  const length=header.getUint32(4,true);
  check(length<=buffer.byteLength-8,'header size');
  const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,8,length)));
  check(meta.version===1&&meta.step>0&&Array.isArray(meta.names)&&Array.isArray(meta.sections),'header');
  return {meta,data:new Uint8Array(buffer,8+length)};
 }
 let [{meta,data}]=await Promise.all([unpack(source),MeshoptDecoder.ready]);
 source=null;
 const {names,models,sections,step}=meta;
 // Resolve the skin once. Optional garment joints can reuse the same
 // palette slot as a mortarboard without allocating either on other NPCs.
 const joints=Object.create(null);
 for(const [key,model] of Object.entries(models)){
  const list=model.joints||(model.jointCount?names.slice(0,model.jointCount):names);
  check(Array.isArray(list)&&list.length>0&&list.length<=names.length,'joint palette');
  joints[key]=list;
 }
 const maps=Object.create(null),portraits=Object.create(null),cache=new Map();
 function bytes(start,size){
  check(Number.isInteger(start)&&Number.isInteger(size)&&start>=0&&size>0&&start+size<=data.length,'offset');
  return data.subarray(start,start+size);
 }
 function card(blob){
  if(blob.toBase64)return blob.toBase64();
  let text='';
  for(let i=0;i<blob.length;i+=16384)text+=String.fromCharCode(...blob.subarray(i,i+16384));
  return btoa(text);
 }
 for(const [key,ref] of Object.entries(meta.cards||{})){
  portraits[key]='data:image/webp;base64,'+card(bytes(...ref));
 }
 // Outfits sharing a face share one decoded WebP and one GPU texture.
 const images=await Promise.all(Object.entries(meta.textures).map(async ([key,ref])=>{
  const image=new Image(),url=URL.createObjectURL(new Blob([bytes(...ref)],{type:'image/webp'}));
  try{
   image.src=url;
   await image.decode();
   return [key,image];
  }finally{URL.revokeObjectURL(url)}
 }));
 for(const [key,image] of images){
  const map=maps[key]=new T.Texture(image);
  map.flipY=false;
  map.colorSpace=T.SRGBColorSpace;
  map.needsUpdate=true;
 }

 function geometry(key,lod=0){
  if(!data)throw Error('Campus archive disposed');
  const id=key+':'+lod;
  const cached=cache.get(id);
  if(cached)return cached;
  check(Number.isInteger(lod)&&lod>=0&&models[key]?.pieces?.length,'model or level');
  let vertices=0,indices=0,largest=0;
  const pieces=models[key].pieces.map(index=>{
   const row=sections[index]?.[lod];
   check(row&&row.length===6,'section level');
   const [n,m]=row;
   check(Number.isInteger(n)&&n>0&&Number.isInteger(m)&&m>0&&m%3===0,'mesh size');
   vertices+=n;
   indices+=m;
   largest=Math.max(largest,n);
   return row;
  });
  const g=new T.BufferGeometry();
  function field(name,Type,width,normalized=false){
   const a=new Type(vertices*width);
   g.setAttribute(name,new T.BufferAttribute(a,width,normalized));
   return a;
  }
  const pos=field('position',Float32Array,3),normal=field('normal',Int8Array,3,true);
  const color=field('color',Uint8Array,3,true),paint=field('paint',Uint8Array,1);
  const uv=field('uv',Uint16Array,2,true),joint=field('skinIndex',Uint8Array,4);
  const weight=field('skinWeight',Uint8Array,4,true);
  const index=vertices>65535?new Uint32Array(indices):new Uint16Array(indices);
  const width=index.BYTES_PER_ELEMENT,palette=joints[key].length;
  const raw=new Uint8Array(largest*24),view=new DataView(raw.buffer);
  const bind=new DataView(joint.buffer),blend=new DataView(weight.buffer);
  let first=0,cursor=0;
  for(const [n,m,v,vs,i,is] of pieces){
   MeshoptDecoder.decodeVertexBuffer(raw,n,24,bytes(v,vs));
   // Meshopt writes local indices straight into their final GPU buffer.
   MeshoptDecoder.decodeIndexBuffer(new Uint8Array(index.buffer,cursor*width,m*width),m,width,bytes(i,is));
   for(let j=cursor;j<cursor+m;j++){
    const local=index[j];
    check(local<n,'triangle index');
    index[j]=local+first;
   }
   // UV16 starts at the unaligned byte 13. Normals have signed bytes,
   // RGB stays square-root encoded, and the fourth weight is implicit.
   for(let a=0,k=first;k<first+n;k++,a+=24){
    const t=3*k,s=4*k;
    pos[t]=view.getInt16(a,true)/step;
    pos[t+1]=view.getInt16(a+2,true)/step;
    pos[t+2]=view.getInt16(a+4,true)/step;
    normal[t]=raw[a+6];normal[t+1]=raw[a+7];normal[t+2]=raw[a+8];
    paint[k]=raw[a+9];
    color[t]=raw[a+10];color[t+1]=raw[a+11];color[t+2]=raw[a+12];
    uv[2*k]=view.getUint16(a+13,true);
    uv[2*k+1]=view.getUint16(a+15,true);
    // Copy all four influences as one word. The weight load overlaps
    // the last joint by one byte so it never reads beyond the record.
    const ids=view.getUint32(a+17,true),weights=view.getUint32(a+20,true)>>>8;
    const last=255-(weights&255)-(weights>>>8&255)-(weights>>>16);
    check(last>=0&&raw[a+9]<=7&&(ids&255)<palette&&(ids>>>8&255)<palette&&
          (ids>>>16&255)<palette&&(ids>>>24)<palette,'skin');
    bind.setUint32(s,ids,true);
    blend.setUint32(s,weights|last<<24,true);
   }
   first+=n;cursor+=m;
  }
  g.setIndex(new T.BufferAttribute(index,1));
  cache.set(id,g);
  return g;
 }
 // Keep the three small crowd tiers hot. A complete turn through the nine
 // regular students must also fit without decoding another close-up. Only
 // unreferenced close-ups compete for these slots, in last-used order.
 const active=new Map(),idle=new Set();
 function acquire(key,lod=0){
  const g=geometry(key,lod);
  if(lod===0){
   idle.delete(key);
   active.set(key,(active.get(key)||0)+1);
  }
  return g;
 }
 function release(key,lod=0){
  if(lod!==0||!data)return;
  const n=active.get(key);
  check(n>0,'unpaired release');
  if(n>1){active.set(key,n-1);return}
  active.delete(key);idle.add(key);
  if(idle.size>9){
   const oldest=idle.values().next().value,id=oldest+':0';
   idle.delete(oldest);
   cache.get(id).dispose();
   cache.delete(id);
  }
 }
 function dispose(){
  if(!data)return;
  data=null;
  for(const g of cache.values())g.dispose();
  cache.clear();active.clear();idle.clear();
  for(const key of Object.keys(maps)){
   maps[key].dispose();
   delete maps[key];
  }
 }
 return {names,models,joints,maps,portraits,geometry,acquire,release,dispose};
}
