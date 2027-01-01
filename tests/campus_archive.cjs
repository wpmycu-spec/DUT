// node tests/campus_archive.cjs [path/to/campus.cast]
// Only HTMLImageElement is simulated. Decode the actual gzip and meshopt data.
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {gzipSync,gunzipSync}=require('node:zlib');
const {resolveObjectURL}=require('node:buffer');
const T=require('../assets/three.min.js');
const file=name=>readFileSync(join(__dirname,'..',name),'utf8');
const decoder=Function(file('assets/meshopt_decoder.js')+'\nreturn MeshoptDecoder')();
let decodes=0,atlases=0;
const instrumented={...decoder,decodeVertexBuffer(...args){
 decodes++;
 decoder.decodeVertexBuffer(...args);
}};
class Atlas{
 async decode(){
  const blob=resolveObjectURL(this.src);
  assert.equal(blob.type,'image/webp');
  this.bytes=Buffer.from(await blob.arrayBuffer());
  assert.equal(this.bytes.toString('ascii',8,12),'WEBP');
  atlases++;
 }
}
const read=Function('MeshoptDecoder','Image',file('src/campus_archive.js')+
 '\nreturn readCampusArchive')(instrumented,Atlas);
const packed=readFileSync(process.argv[2]||join(__dirname,'../assets/campus.cast'));
const raw=gunzipSync(packed),start=8+raw.readUInt32LE(4);
const meta=JSON.parse(raw.subarray(8,start));
const bytes=([offset,size])=>raw.subarray(start+offset,start+offset+size);

const fields={
 position:[Float32Array,3,false],normal:[Int8Array,3,true],color:[Uint8Array,3,true],
 paint:[Uint8Array,1,false],uv:[Uint16Array,2,true],
 skinIndex:[Uint8Array,4,false],skinWeight:[Uint8Array,4,true]
};
function checkMesh(g,rows){
 assert(g.isBufferGeometry);
 assert.equal(g.groups.length,0);
 const count=rows.reduce((n,row)=>n+row[0],0);
 for(const [key,[Type,width,normalized]] of Object.entries(fields)){
  const a=g.getAttribute(key);
  assert(a.array instanceof Type,key);
  assert.equal(a.count,count,key);
  assert.equal(a.itemSize,width,key);
  assert.equal(a.normalized,normalized,key);
 }
 assert(g.index.array instanceof (count>65535?Uint32Array:Uint16Array));
 const {position,normal,color,paint,uv,skinIndex,skinWeight}=g.attributes;
 let first=0,cursor=0;
 for(const [n,m,v,vs,i,is] of rows){
  // Compare local 32-bit triangle streams against the merged, rebased index.
  const idx=new Uint32Array(m),vertices=Buffer.alloc(n*24);
  decoder.decodeIndexBuffer(new Uint8Array(idx.buffer),m,4,bytes([i,is]));
  decoder.decodeVertexBuffer(vertices,n,24,bytes([v,vs]));
  for(let j=0;j<m;j++)assert.equal(g.index.array[cursor+j],idx[j]+first);
  for(let j=0;j<n;j++){
   const a=j*24,k=first+j,s=4*k;
   const w=skinWeight.array;
   assert.equal(w[s]+w[s+1]+w[s+2]+w[s+3],255);
   assert(paint.array[k]<=7);
   if(j!==0&&j!==n-1&&j%503!==0)continue;
   for(let t=0;t<3;t++){
    assert.equal(position.array[3*k+t],vertices.readInt16LE(a+2*t)/meta.step);
    assert.equal(normal.array[3*k+t],vertices.readInt8(a+6+t));
    assert.equal(color.array[3*k+t],vertices[a+10+t]);
    assert.equal(w[s+t],vertices[a+21+t]);
   }
   assert.equal(paint.array[k],vertices[a+9]);
   for(let t=0;t<2;t++)assert.equal(uv.array[2*k+t],vertices.readUInt16LE(a+13+2*t));
   for(let t=0;t<4;t++)assert.equal(skinIndex.array[s+t],vertices[a+17+t]);
  }
  first+=n;cursor+=m;
 }
 assert.equal(g.index.count,cursor);
}

// Reuse one real encoded section to force a merged mesh over the 16-bit limit.
function wideFixture(){
 const [n,m,v,vs,i,is]=meta.sections[0][1];
 const pieces=Array(Math.ceil(65536/n)).fill(0);
 const doc={version:1,names:meta.names,step:meta.step,textures:{},cards:{},
  models:{wide:{pieces}},sections:[[[n,m,0,vs,vs,is]]]};
 const json=Buffer.from(JSON.stringify(doc)),header=Buffer.alloc(8);
 header.write('DUTC');header.writeUInt32LE(json.length,4);
 const source=gzipSync(Buffer.concat([header,json,bytes([v,vs]),bytes([i,is])]));
 return {url:'data:application/gzip;base64,'+source.toString('base64'),
  rows:pieces.map(()=>meta.sections[0][1])};
}

async function verify(){
 const archive=await read(T,packed);
 assert.equal(decodes,0,'visible LOD should trigger the first mesh decode');
 assert.deepEqual(archive.names,meta.names);
 assert.deepEqual(archive.models,meta.models);
 assert.equal(atlases,Object.keys(meta.textures).length);
 let disposed=0;
 const watch=obj=>obj.addEventListener('dispose',()=>disposed++);
 for(const [key,ref] of Object.entries(meta.textures)){
  const map=archive.maps[key];
  assert(map.isTexture&&map.version>0);
  assert.equal(map.colorSpace,T.SRGBColorSpace);
  assert.equal(map.flipY,false);
  assert.deepEqual(map.image.bytes,bytes(ref));
  assert.equal(resolveObjectURL(map.image.src),undefined);
  watch(map);
 }
 for(const [key,ref] of Object.entries(meta.cards)){
  assert.equal(archive.portraits[key],'data:image/webp;base64,'+bytes(ref).toString('base64'));
 }
 const all=new Set();
 for(const [key,model] of Object.entries(meta.models)){
  assert(archive.maps[model.texture||model.source]);
  if(model.eye!=null)assert(model.eye>1.2&&model.eye<model.top,key+' eye plane');
  assert.equal(model.anchors.length,meta.names.length*3);
  const palette=archive.joints[key];
  assert.equal(palette.length,model.jointCount||meta.names.length);
  assert.equal(palette.includes('Waist'),key==='qinghe',key+' independent waist');
  assert.equal(palette.includes('CapTop'),key==='graduate'||key==='alumna',key+' tossable cap');
  for(const [child,parent] of [['Waist','Torso'],['CapTop','Skull']]){
   const point=name=>model.anchors.slice(3*palette.indexOf(name),3*palette.indexOf(name)+3);
   if(palette.includes(child))assert.deepEqual(point(child),point(parent));
  }
  let previous=Infinity;
  for(let level=0;level<4;level++){
   const g=archive.geometry(key,level),before=decodes;
   assert.equal(archive.geometry(key,level),g);
   assert.equal(decodes,before);
   checkMesh(g,model.pieces.map(p=>meta.sections[p][level]));
   assert(g.index.count<previous,key+' LOD '+level);
   previous=g.index.count;
   all.add(g);watch(g);
  }
 }
 assert.equal(all.size,4*Object.keys(meta.models).length);
 assert.throws(()=>archive.geometry('missing',0),/campus.cast/);
 assert.throws(()=>archive.geometry(Object.keys(meta.models)[0],4),/campus.cast/);
 archive.dispose();archive.dispose();
 assert.equal(disposed,all.size+atlases);
 assert.throws(()=>archive.geometry(Object.keys(meta.models)[0]),/disposed/);
 const wide=wideFixture(),extra=await read(T,wide.url);
 checkMesh(extra.geometry('wide'),wide.rows);
 extra.dispose();
 await assert.rejects(read(T,gzipSync(Buffer.from('bad!data'))),/signature/);
 console.log('PASS campus.cast:',all.size,'meshes,',atlases,'atlases, lazy decode, both index widths and disposal');
}
verify().catch(error=>{console.error(error);process.exitCode=1});
