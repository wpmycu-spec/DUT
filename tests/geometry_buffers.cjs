// Keep the physical matrix and colour streams, keys and mutable ranges
// stable across repeated districts, special fixture anchors and uploads.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
const T=require('../assets/three.min.js'),world=JSON.parse(read('assets/world.json'));
const source=['core','cycling'].map(p=>read('src/'+p+'.js')).join('\n');
const build=Function('THREE','WORLD','assert','compactTransforms',source+`
 const order=new Map(),faces=new Map(),r=randomSeed(75323);
 const bike={batch:'parked',ranges:new Map()},fixture={key:'0x0',x:17,y:2,z:4};
 const origin=[-144.01,-144,-48.01,-48,-47.99,47.999,48,144,4000,4000.01,4120];
 const kinds=['b','b','c:11:20:19','c:11:20:20','o6','o9','lamp-road-base','bench-iron'];
 const frame=mat4(),zrot=new T.Quaternion();
 let calls=0;
 for(let i=0;i<8400;i++){
  const x=origin[floor(i/64)%origin.length],z=origin[floor(i/128)%8];
  const y=terrain(x,z)+(i%11===4?1:5),k=kinds[i%kinds.length],f=i%17===2?fixture:null;
  const lod=[0,1,2,8][i%4],angle=i%7?i%5*.25:-0;
  const rotation=i%3?null:zrot.setFromEuler(new T.Euler(r(),r(),r()));
  const w=i%4===0?-.14:.315,h=1.88,d=.11,color=i%2?'#71a1dc':'#b0eb98';
  const material=i%4?'stone':'metal';
  forcedLOD=[0,1,2,3,4,8][floor(i/97)%6];
  cycleRecord=i%79===0?bike:null;
  let level=forcedLOD||lod;
  if(!cycleRecord&&x<3800&&material==='metal'&&k==='b'&&!f&&y-terrain(x,z)<4.65)level=8;
  const district=x>4000?'r'+round(x/100):floor((x+48)/96)+'x'+floor((z+48)/96);
  const id=(cycleRecord?.batch||f?.key||district)+'/'+k+'/'+level+(cycleRecord?'/park':'');
  instance(k,x,y,z,w,h,d,color,angle,material,lod,rotation,f);
  const b=batches.get(id),at=order.get(id)||0;
  assert(b&&b.kind===k&&b.lod===level&&b.count===at+1,'wrong batch '+id);
  assert.equal(b.stride,cycleRecord||!compactTransforms?16:12);
  if(f)assert.equal(b.fixtureCentres.get(at),f);
  if(cycleRecord)assert.equal(bike.ranges.get(b.cycleRef).end,(at+1)*16);
  order.set(id,at+1);
  if(rotation)frame.makeRotationFromQuaternion(rotation);else frame.makeRotationY(angle);
  frame.scale(V3(w,h,d)).setPosition(x,y,z);
  let j=b.stride*at;
  for(let n=0;n<16;n++){
   if(n%4===3&&b.stride===12)continue;
   const expected=n%4===3&&n<15?0:Math.fround(frame.elements[n]);
   assert.equal(b.transforms[j++],expected,'transform '+id+' at '+n)
  }
  assert.deepEqual([...b.finishes.subarray(4*at,4*at+4)],[...rgb(color),MM[material]]);
  const key=(cycleRecord?.batch||district)+'/'+forcedLOD;
  const o=faceBatch(x,z);
  assert.equal(triBatches.get(key),o);
  if(!faces.has(key))faces.set(key,o);
  assert.equal(faces.get(key),o);
  const p=V3(x,y,z),q=V3(x+r(),y+.03,z-.7),u=V3(x+.2,y+r(),z+.3);
  const normal=q.clone().sub(p).cross(u.clone().sub(p)).normalize();
  const start=o.count;
  polygonFace([p.toArray(),q.toArray(),u.toArray()],color,material);
  assert.equal(o.count,start+3);
  assert.deepEqual([...o.n.subarray(start*3,start*3+3)],normal.toArray().map(v=>round(v*32767)||0));
  calls++
 }
 assert.deepEqual([...batches.keys()],[...order.keys()]);
 assert.deepEqual([...triBatches.keys()],[...faces.keys()]);
 cycleRecord=null;forcedLOD=0;
 const oldFaces=faceBatch(0,0);
 instance('b',0,0,0,1,2,3,123,0,'stone');
 const oldBatch=batches.get('0x0/b/0');
 batches.clear();triBatches.clear();
 assert(!batches.recent?.length&&!triBatches.recent?.length,'staging references retained');
 assert.notEqual(oldFaces,faceBatch(0,0));
 instance('b',0,0,0,1,2,3,123,0,'stone');
 assert.notEqual(oldBatch,batches.get('0x0/b/0'));
 const replacement=new CampusBatch('b',0),panel=new CampusFaces(0);
 batches.set('0x0/b/0',replacement);triBatches.set('0x0/0',panel);
 instance('b',0,0,0,1,2,3,123,0,'stone');
 assert.equal(replacement.count,1);assert.equal(faceBatch(0,0),panel);
 batches.delete('0x0/b/0');triBatches.delete('0x0/0');
 instance('b',0,0,0,1,2,3,123,0,'stone');
 assert.notEqual(replacement,batches.get('0x0/b/0'));assert.notEqual(panel,faceBatch(0,0));
 return {calls,batches:order.size,faces:faces.size};
`);
for(const packed of [false,true])console.log(packed?'Affine':'Full',build(T,world,assert,packed));
// Reuse the same temporary table across a word boundary, both UV layouts,
// the byte-empty path and a movable group, without changing any source ID.
const shading=read('src/shading.js');
const compact=Function(shading.slice(shading.indexOf('function compactStaticFaces('),shading.indexOf('function facePalette('))+'return compactStaticFaces;')();
const scratch={map:new Uint16Array(65536).fill(0xfefe),slots:new Uint32Array(1024).fill(7)};
for(const [count,uvType,mutable] of [[257,null,0],[65536,Uint8Array,0],[65538,Float32Array,0],[128,Float32Array,0],[991,null,1]]){
 const idx=count<65535?Uint16Array:Uint32Array;
 function sample(){
  const b={count,indexCount:count,cycleRef:!!mutable,p:new Float32Array(3*count),c:new Uint8Array(4*count),
   n:new Int16Array(3*count),uv:uvType?new uvType(count*2):null,idx:new idx(count)};
  for(let i=0;i<count;i++){
   const k=i===count-1&&count<1000?i-1:i;
   b.p[i*3]=k;b.n[i*3+1]=32767;b.c[i*4+1]=19;
   if(b.uv)b.uv[i*2]=k%2?-0:1;
   b.idx[i]=count-1-i
  }
  return b
 }
 const direct=sample(),cached=sample();compact(direct);compact(cached,scratch);
 assert.equal(cached.count,direct.count);
 for(const a of ['p','c','n','idx','uv'])assert.deepEqual(cached[a],direct[a],a+' changed in '+count+'-vertex reuse');
 if(count>65535)assert.equal(cached.idx[0],count-1,'remap wrapped at a word boundary')
}
console.log('Batch replacement and 16/32-bit remap boundaries preserved.');
