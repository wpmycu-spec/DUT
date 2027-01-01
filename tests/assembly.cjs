// Check startup shortcuts against the Three.js reference implementation.
// No GL context or timing-sensitive assertions are needed here.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const T=require('../assets/three.min.js');
function part(name,start,end){
 const src=fs.readFileSync(path.resolve(__dirname,'../src/',name+'.js'),'utf8');
 const a=src.indexOf(start),b=src.indexOf(end,a+1);
 assert(a>=0&&b>a,'Cannot find '+start+' in '+name);
 return src.slice(a,b)
}
const build=Function('T','webgl2',`
 const scene=new T.Scene(),batches=new Map(),triBatches=new Map(),savedMeshes=[];
 const renderer={capabilities:{isWebGL2:webgl2}};
 const surfaceVS='',solidMat=new T.MeshBasicMaterial(),makeShader=()=>solidMat;
 const {abs,round,min,max,sqrt}=Math;
 const shapeStats={faces:0},batchKey=()=>'',forcedLOD=0,cycleRecord=null,rgb=c=>c;
 ${part('core','const MM=','const palette=')}
 ${part('core','class CampusBatch','function instance(')}
 ${part('core','class CampusFaces','let treeList=')}
 ${part('shading','async function maskRows','function packedMask')}
 ${part('shading','const shapeBank=','function indexScenery(')}
 // The production check lives next to the depth shader, outside the slice above.
 ${part('shading','const pairedSun=','if(compactTransforms&&!pairedSun)')}
 ${part('groves','const groveUnits=','const treeVS=')}
 return {assemblyBoxes,maskRows,batches,triBatches,polygonFace,savedMeshes,pairedBoxes,commitGeometry,CampusBatch,CampusFaces,batchSpares,compactStaticFaces,facePalette,groveIndex,grovePoint,groveHeight,groveUnits,roundSolid,staticSphere}
`);
const game=build(T,true);
// Off-index summer tips must still bound an otherwise bare winter tree.
// Attribute decoders and morph targets remain Three's responsibility.
function staticBounds(){
 const xyz=[-3,-5.71,77,1,49,185,2.389,-73,-57,30901,33,-3034];
 const padded=new T.InterleavedBuffer(Float32Array.from(xyz),4);
 for(const p of [
  new T.Float32BufferAttribute(xyz,3),new T.Int16BufferAttribute(xyz,3),
  new T.Int16BufferAttribute(xyz,3,true),new T.Float32BufferAttribute([],3),
  new T.Float32BufferAttribute([-0,1,2,0,-2,2,-0,3,1],3),
  new T.InterleavedBufferAttribute(padded,3,1)
 ]){
  const g=new T.BufferGeometry();
  g.setAttribute('position',p);
  if(p.count>=3){g.setIndex([0,1,2]);g.setDrawRange(0,3)}
  for(let i=0;i<3;i++){
   if(i===1&&p.count)p.setX(0,.131);
   if(i===2&&p.count)g.morphAttributes.position=[new T.Float32BufferAttribute(xyz.map(x=>x*8),3)];
   const first=g.boundingSphere;
   game.staticSphere(g);
   if(first)assert.equal(first,g.boundingSphere);
   const got=g.boundingSphere.clone();
   if(!i&&p.count&&p.isBufferAttribute&&!p.normalized)
    assert.deepEqual(game.assemblyBoxes.get(p),new T.Box3().setFromBufferAttribute(p));
   g.computeBoundingSphere();
   assert.deepEqual(got,g.boundingSphere)
  }
 }
}
let seed=667;
function random(){
 seed=(Math.imul(1664525,seed)+1013904223)>>>0;
 return seed/4294967296
}
// A cap may lose its centre, but not any of its area or its outward winding.
function roundSolids(){
 const face=new T.Triangle(),normal=new T.Vector3(),towards=new T.Vector3();
 function area(g,group,validate){
  let sum=0;
  for(let k=group.start;k<group.start+group.count;k+=3){
   const a=g.index.getX(k),b=g.index.getX(k+1),c=g.index.getX(k+2);
   face.setFromAttributeAndIndices(g.attributes.position,a,b,c);
   if(validate){
    assert.ok(face.getArea()>0,'degenerate triangle');
    towards.fromBufferAttribute(g.attributes.normal,a);
    assert.ok(face.getNormal(normal).dot(towards)>0,'inverted triangle')
   }
   sum+=face.getArea()
  }
  return sum
 }
 for(const n of [3,4,5,6,7,8,9,11,16,24,48])for(const [top,bottom] of [[1,1],[1,.05],[0,1],[1,0],[.4,1]]){
  const g=game.roundSolid(top,bottom,n),ref=new T.CylinderGeometry(top,bottom,1,n);
  const cones=!top||!bottom;
  assert.equal(g.index.count,(cones?2*n-2:4*n-4)*3);
  assert.equal(g.groups.length,ref.groups.length);
  let first=0;
  for(const [i,group] of g.groups.entries()){
   const original=ref.groups[i];
   assert.equal(group.start,first);
   assert.equal(group.materialIndex,original.materialIndex);
   assert.ok(Math.abs(area(g,group,true)-area(ref,original,false))<1e-6);
   first+=group.count
  }
  assert.equal(first,g.index.count)
 }
 console.log('55 cylinder and cone templates preserve area, groups and winding.')
}
async function primitives(game,packed,shared=packed){
 const matrices=[],colours=[],base=new T.Matrix4(),reference=new T.Matrix4();
 const loan={};
 let count=0;
 // Short, exact-capacity and split batches, including negative scales,
 // distant indoor coordinates, rotated cylinders and a borrowable bicycle.
 for(const [kind,lod,size] of [['b',8,1],['o6',3,8],['b',0,19],['c:9:1:3',1,411],
     ['b',1,905],['c:11:0:20',2,2167],['o12',1,948],['b',8,600],['b',1,1998],['o9',1,502]]){
  const borrow=size===600,expected=packed&&!borrow?12:16;
  const item=new game.CampusBatch(kind,lod,borrow),batch=game.batches.size;
  if(borrow)item.cycleRef=loan;
  for(let k=0;k<size;k++){
   const id=count++,sx=(size===905&&k===3?-1:1)*(random()*10+.002),sy=random()*2+.001,sz=random()*4+.01;
   const x=(size===502?6300:-1067)+random()*96,y=random()*43,z=-900+random()*96;
   const rgb=[id&255,id>>8,73],finish=id%23;
   base.makeRotationFromEuler(new T.Euler(random()*3,random()*6,random()*2));
   reference.copy(base).scale(new T.Vector3(sx,sy,sz)).setPosition(x,y,z);
   // matrix.scale also multiplies the affine zero row, which can produce -0.
   matrices.push(Float32Array.from(reference.elements,v=>v===0?0:v));colours.push(new Uint8Array([...rgb,finish]));
   item.append(base.elements,sx,sy,sz,x,y,z,rgb,finish)
  }
  // Check the staging arrays too. Building in 16-float columns and
  // compressing just before upload would have identical final pixels.
  assert.equal(item.transforms.length,item.capacity*expected);
  assert.equal(item.m.length,size*expected);
  game.batches.set(batch,item)
 }
 await game.commitGeometry();
 assert.equal(game.batchSpares.size,0,'staging buffers held after upload');
 const seen=new Set(),boxes=new Set(game.pairedBoxes);
 assert(boxes.size>0,'Missing paired boxes');
 assert(game.savedMeshes.length>10,'Test skipped spatial partitioning');
 for(const entry of game.savedMeshes){
  const m=entry.obj,colors=m.geometry.attributes.finish;
  // Only paired boxes on the compact WebGL2 path may share normals.
  const attr=m.geometry.attributes;
  assert.equal(attr.sunFace,shared&&boxes.has(m)?attr.normal:undefined);
  assert.equal(m.count,m.instanceMatrix.count);
  assert.equal(m.instanceMatrix.itemSize,m.userData.borrowable||!packed?16:12);
  assert.equal(m.count,colors.count);
  assert.equal(colors.normalized,true);
  if(m.userData.borrowable){assert.equal(loan.attr,m.instanceMatrix);assert.equal(m.count,600)}
  for(let i=0;i<m.count;i++){
   const rgba=colors.array.subarray(i*4,i*4+4),index=rgba[0]+256*rgba[1];
   assert(!seen.has(index),'Duplicate object '+index);seen.add(index);
   assert.deepEqual(rgba,colours[index]);
   m.getMatrixAt(i,base);
   assert.deepEqual(Float32Array.from(base.elements),matrices[index]);
   m.setMatrixAt(i,reference.identity());
   m.getMatrixAt(i,reference);
   assert.deepEqual(reference.elements,new T.Matrix4().elements);
   m.setMatrixAt(i,base)
  }
  m.computeBoundingSphere();
  const ref=m.boundingSphere;
  for(const [actual,expected] of [[entry.x,ref.center.x],[entry.y,ref.center.y],[entry.z,ref.center.z],[entry.r,ref.radius]]){
   assert(Math.abs(actual-expected)<1e-9,'Mismatch in culling sphere')
  }
 }
 assert.equal(seen.size,count);assert.ok(loan.attr);
 console.log(count,packed?'affine':'fallback','objects in',game.savedMeshes.length,'batches match reference transforms, finishes and bounds.')
}
// The same builder may grow past the Uint16 index limit and shrink
// again on upload. Preserve the values, including already written UVs.
function growingFaces(){
 // Let two builders alternate. Every new eight-triangle fan fits in
 // the vertex buffer much longer than in a quad-sized index buffer.
 const scene=build(T,true),a=new scene.CampusFaces(0),b=new scene.CampusFaces(0);
 const fan=Array.from({length:10},(_,i)=>[1,Math.cos(i),Math.sin(i)]);
 const normal=new T.Vector3(1,0,0),uv=fan.map((_,i)=>[i+1,4]);
 const count=24;
 for(let i=0;i<count;i++){
  scene.polygonFace(fan,[7,11,13],1,uv,normal,a);
  if(i>=4)scene.polygonFace(fan,[19,21,23],2,i===4?uv:null,normal,b)
 }
 for(const q of [a,b]){
  const g=q.geometry(),attr=g.attributes,n=q===a?count:count-4;
  assert.equal(g.index.count,n*24);
  for(let f=0;f<n;f++){
   for(let i=0;i<8;i++)assert.deepEqual([...g.index.array.subarray(f*24+3*i,f*24+3*i+3)],
    [f*10,f*10+i+1,f*10+i+2]);
   for(let k=0;k<10;k++){
    assert.equal(attr.uv.getX(f*10+k),q===a||!f?k+1:0);
    assert.equal(attr.finish.array[(f*10+k)*4],q===a?7:19)
   }
  }
 }
}
function wideFaces(){
 const q=new game.CampusFaces(0);
 q.ensure(32000,true);
 q.count=32000;q.p[6]=1.25;q.n[7]=-7167;q.c[4]=136;q.uv[8]=196;
 q.idx[0]=31786;q.idx[1]=2;
 assert(q.idx instanceof Uint16Array);
 q.ensure(34000,true);
 q.count=66000;q.idx[2]=65999;q.indexCount=3;
 const g=q.geometry(),a=g.attributes;
 assert(g.index.array instanceof Uint32Array);
 assert.deepEqual([...g.index.array],[31786,2,65999]);
 assert.equal(a.position.getX(2),1.25);
 assert.equal(a.normal.array[7],-7167);
 assert.equal(a.finish.array[4],136);
 assert.equal(a.uv.array[8],196);
 assert.equal(a.uv.array.at(-1),0)
}
function facades(){
 const points=[[0,0,0],[1,0,0],[1,1,0],[0,1,0]];
 for(const extra of [null,255,256,-1,.38]){
  const expected=[];
  for(let i=0;i<80;i++){
   const uv=i===17&&extra!==null?[[0,0],[4,0],[4,extra],[0,extra]]:
      i===1||i===78?[[0,0],[255,0],[255,24],[0,24]]:null;
   game.polygonFace(points,[4,5,6],20,uv,{x:0,y:0,z:1});
   expected.push(...(uv?uv.flat():Array(8).fill(0)))
  }
  const attr=game.triBatches.values().next().value.geometry().attributes.uv;
  game.triBatches.clear();
  assert.equal(attr.normalized,false);
  assert.equal(attr.array.constructor,extra===null||extra===255?Uint8Array:Float32Array);
  assert.deepEqual(Float32Array.from(attr.array),Float32Array.from(expected))
 }
 console.log('Facade UVs preserve empty neighbours, growth, byte limits and float fallback.')
}
// Reuse identical corners without changing any indexed attribute or order.
function faceReuse(){
 const points=[[0,0,0],[1,0,0],[1,1,0],[0,1,0]];
 const stamp=(skip,borrow,level)=>{
  for(let i=0;i<80;i++){
   const uv=[[skip&&i%11===0?-0:0,0],[skip?2+i%3*.25:2,0],[2,skip ? .75+i%7 : i%7],[0,i%7]];
   game.polygonFace(points,[i%3,5,6],i%2,uv,{x:0,y:0,z:i%5?1:-1})
  }
  const q=game.triBatches.values().next().value;game.triBatches.clear();
  q.lod=level;if(borrow)q.cycleRef={};
  return q
 };
 for(const [fraction,borrow,level] of [[false,false,0],[false,false,8],[true,false,0],[false,true,0],
     [true,true,2],[false,false,2],[true,false,2],[true,false,1],[true,false,4]]){
  const a=stamp(fraction,borrow,level),b=stamp(fraction,borrow,level);
  game.compactStaticFaces(b);
  if(borrow)assert.equal(a.count,b.count);
  else assert.ok(b.count<a.count);
  const before=a.geometry(),after=b.geometry();
  assert.equal(before.index.count,after.index.count);
  for(const [name,attr] of Object.entries(before.attributes)){
   const output=after.attributes[name];
   for(let i=0;i<before.index.count;i++)for(let j=0;j<attr.itemSize;j++){
    assert.equal(attr.array[before.index.getX(i)*attr.itemSize+j],output.array[after.index.getX(i)*attr.itemSize+j])
   }
  }
 }
}
function faceColours(){
 const palette=game.facePalette();
 assert.equal(palette.texture(),null);
 const face=words=>new T.BufferGeometry().setAttribute('finish',
  new T.BufferAttribute(new Uint8Array(words.buffer),4,true));
 const words=Uint32Array.from({length:65534},(_,i)=>Math.imul(i,0x9e3779b1));
 const g=face(words);palette.encode(g);
 const ids=g.attributes.finish,t=palette.texture();
 assert.equal(ids.itemSize,1);assert.equal(ids.normalized,false);
 assert.equal(ids.getX(0),2);assert.equal(ids.getX(words.length-1),65535);
 assert.equal(t.generateMipmaps,false);assert.equal(t.flipY,false);
 assert.deepEqual(t.image.data.slice(0,words.byteLength),new Uint8Array(words.buffer));
 const overflow=face(Uint32Array.of(words[1],0x9e3779b1*65534));
 const original=overflow.attributes.finish;palette.encode(overflow);
 assert.equal(overflow.attributes.finish,original);
 const known=face(Uint32Array.of(words[253],words[254],words[0]));
 palette.encode(known);
 assert.deepEqual([...known.attributes.finish.array],[255,256,2]);
 console.log('Static RGBA table, row boundaries, full range and overflow fallback passed.')
}
async function masks(){
 // A strip can be shorter than the 64-line readback, a multiple of it,
 // or end partway through the last four-line padding block.
 const w=11,h=151;
 for(const channel of [0,3]){
  const data=new Uint8Array(w*h),source=new Uint8ClampedArray(w*h*4);
  for(let i=0;i<source.length;i++)source[i]=(i*11+Math.floor(i/109))%256;
  let reads=0;
  for(const [top,rows] of [[0,64],[64,5],[69,82]]){
   const ctx={getImageData(x,y,width,n){
    assert(x===0&&width===w&&y>=0&&n<=64&&y+n<=rows);reads++;
    return {data:source.subarray((top+y)*w*4,(top+y+n)*w*4)}
   }};
   await game.maskRows(ctx,data,channel,w,h,top,rows)
  }
  assert.equal(reads,4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   assert.equal(data[(h-1-y)*w+x],source[(y*w+x)*4+channel])
  }
 }
 console.log('AO and sign masks preserve the channel and row order across strip boundaries.')
}
function groves(){
 for(const n of [1,24,16383,16384,28113]){
  const {array:a,count}=game.groveIndex(n);
  assert.equal(count,6*n);assert.equal(a.BYTES_PER_ELEMENT,n>=16384?4:2);
  for(let i=0;i<n;i++)for(const [j,k] of [0,1,2,0,2,3].entries())assert.equal(a[i*6+j],i*4+k)
 }
 const {groveUnits:units,groveHeight:height}=game;
 let error=0;
 for(const axis of [0,1,2])for(const sign of [-1,1]){
  const cell={cx:-1128,cz:720,local:true,p:new Int16Array(240*3)};
  const origin=[cell.cx,height,cell.cz],expected=[];
  // Write the ends first. The fallback must preserve already-filled winter
  // cards even if a vertex near the beginning makes this cell overflow.
  for(let i=239;i>=0;i--){
   const p=expected[i]=origin.map(v=>v+126*random()-63);
   if(i===238)p[axis]=origin[axis]+(sign>0?32767:-32768)/units;
   if(i===3)p[axis]=origin[axis]+(sign>0?32768:-32769)/units;
   game.grovePoint(cell,i*3,...p);
   assert.equal(cell.local,i>3);
   if(i>3)for(let j=0;j<3;j++)assert(Math.abs(origin[j]+cell.p[i*3+j]/units-p[j])<=.5/units)
  }
  assert(cell.p instanceof Float32Array);
  for(let i=0;i<240;i++)for(let j=0;j<3;j++){
   error=Math.max(error,Math.abs(expected[i][j]-cell.p[3*i+j]))
  }
 }
 assert(error<=.001);
 console.log('Grove indices, six overflow boundaries and retained vertices verified. Max axis error',error*1000,'mm.')
}
// Distinct diameters, colours and orientations must travel together.
// Leave pointed ends, other cells and the WebGL1 depth path untouched.
async function profiles(active){
 const game=build(T,active),mat=new T.Matrix4(),expected=[];
 for(const [spec,lod,x] of [
   ['12:20',1,0],['20:20',1,0],['20:4',1,0],['0:20',1,0],['14:20',1,96],['9:20',8,0]
 ]){
  const b=new game.CampusBatch('c:7:'+spec,lod);
  const [top,bottom]=spec.split(':').map(Number);
  for(let i=0;i<5;i++){
   const id=expected.length;
   mat.makeRotationZ(id*.195);
   b.append(mat.elements,.11,i+.031,.11,x+i,2,-3,[id,30,60],3);
   expected.push({slope:bottom-top,packed:active&&top>0&&x===0&&lod===1,
      transform:b.m.slice(i*b.stride)})
  }
  game.batches.set(x+'x0/'+b.kind+'/'+lod,b)
 }
 await game.commitGeometry();
 assert.equal(game.savedMeshes.length,active?4:6);
 for(const {obj} of game.savedMeshes){
  const {finish,taper}=obj.geometry.attributes;
  for(let i=0;i<obj.count;i++){
   const id=finish.array[4*i],want=expected[id];
   assert(want);
   assert.equal(taper?.getX(i),want.packed?want.slope:undefined);
   const a=obj.instanceMatrix,d=a.itemSize;
   assert.deepEqual(a.array.subarray(i*d,(i+1)*d),want.transform);
   expected[id]=null
  }
 }
 assert.ok(expected.every(x=>!x))
}
staticBounds();
roundSolids();
growingFaces();
// Simulate a different Three.js release to exercise the full-matrix path.
const fallback=build(Object.create(T,{REVISION:{value:'next'}}),false);
primitives(game,true).then(()=>primitives(fallback,false))
 .then(()=>primitives(build(T,false),true,false)).then(()=>profiles(true)).then(()=>profiles(false)).then(faceColours)
 .then(facades).then(wideFaces).then(faceReuse).then(masks).then(groves).catch(e=>{console.error(e);process.exitCode=1});
