// Local player marks on the existing surfaces use a single, lazily allocated map.
// Keep the tests on actual game code and Three's sampler, without a renderer.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const code=['core','avatar','footprints'].map(n=>fs.readFileSync(path.join(root,'src',n+'.js'),'utf8')).join('\n');
const T=require('../assets/three.min.js');
const tracks=Function('WORLD','THREE',code+'\nreturn snowTracks')(require('../assets/world.json'),T);
const uniforms={};
tracks.bind((key,value)=>uniforms[key]={value});
const frame=uniforms.uTreadFrame.value;
const map=()=>uniforms.uTreads.value;
const p={x:-89,z:180,speed:2.1,y:0,phase:0,floor:17.25,facing:0,grounded:true,bike:false};
function step(time,x,enabled=true,visible=false,plant=null){
 p.x=x;
 tracks.begin(p,time,enabled,visible);
 if(plant)plant();
 tracks.finish(p);
}
function ink(x,z){
 const u=Math.floor((x-frame.x+8)*32),v=Math.floor((z-frame.y+8)*32);
 assert(u>=0&&v>=0&&u<512&&v<512);
 const i=2*(u+512*v);
 const data=map().image.data,w=data[i];
 return {w,y:w&&frame.z+(data[i+1]/w-.5)*8}
}
step(0,-89,false);
p.phase=4;step(.1,-88.79,false);
step(.2,-88.79);step(.3,-88.79);
assert.equal(frame.w,0);assert.equal(map(),null);
p.phase=6.35;step(.45,-88.05);
assert.equal(frame.w,1);
const texture=map(),version=texture.version;
assert.equal(texture.format,T.RGFormat);
assert.equal(texture.image.data.length,512*512*2);
assert.equal(texture.magFilter,T.LinearFilter);
assert.equal(texture.generateMipmaps,false);
let toe=ink(-88,180.10);
assert(toe.w>170&&Math.abs(toe.y-p.floor)<.032);
assert.equal(ink(-88,179.90).w,0,'print on alternate side');
p.phase+=Math.PI;step(.63,-88.05);
assert.equal(texture.version,version,'idle');
p.grounded=false;step(.78,-87.9);step(1,-87.7);
assert.equal(texture.version,version,'airborne');
p.grounded=true;step(1.2,-87.7);step(1.36,-87.3,true,true,()=>{
 tracks.shoe(1,-87.3,p.floor,179.98,0,1.1)
});
assert.equal(ink(-88,180.10).w,toe.w,'recentring must not drift');
const fresh=ink(-87.3,180.06).w;
assert(fresh>180);
let before=texture.version;
step(1.6,-87.25,true,true,()=>tracks.shoe(1,-87.25,p.floor,179.98,0,1.1));
assert.equal(texture.version,before,'avoid marking every frame of one contact');
step(1.36+14.5,-87.25);
const old=ink(-87.3,180.06);
assert(Math.abs(old.w-fresh*.5)<=1,'marks fade before expiring');
before=texture.version;
step(16,-79);
assert.equal(texture.version,before,'never draw a teleport');
step(21,-79);
assert.equal(frame.w,0);
tracks.reset();
p.bike=true;p.facing=Math.PI/2;
step(22,-12);step(22.2,-11.7);p.floor=17.5;step(22.4,-10.5);
let tread=ink(-11.59,180);
assert(tread.w>125&&Math.abs(tread.y-17.375)<.045);
assert.equal(ink(-11.59,180.09).w,0);
assert.equal(map(),texture);
step(22.5,-10.2,false);
assert.equal(frame.w,0);
step(22.8,-10);step(23,-9.8);
assert.equal(frame.w,0,'no old mark when the season changes');
console.log('PASS   snow tracks, planted shoes, tyre grade, movement, fading and reuse');

// Exercise the WebGL2 path with a CPU texture unit. Mirror the bundled
// renderer's full first bind, version checks and unpack stride on subimages.
{
 const u={},q={...p,bike:false},rowLength=3314;
 let stride=0,lost=false,interrupt=false,version=0,pixels,transfers=0,total=0,strip,offset;
 const gl={
  UNPACK_ROW_LENGTH:rowLength,isContextLost:()=>lost,
  pixelStorei(k,v){assert.equal(k,rowLength);stride=v}
 };
 function bind(tex){
  if(version===tex.version)return;
  assert(tex.version>0);
  version=tex.version;pixels=tex.image.data.slice()
 }
 const renderer={capabilities:{isWebGL2:true},getContext:()=>gl,
  copyTextureToTexture(pos,src,tex){
   bind(tex);
   strip??=src;offset??=pos;
   assert.equal(strip,src);assert.equal(offset,pos);
   if(interrupt)throw Error('interrupted upload');
   const {width:w,height:h,data}=src.image,{x,y}=pos;
   const pitch=stride||w;
   assert(w>0&&h>0&&x>=0&&y>=0&&x+w<=512&&y+h<=512);
   assert.equal(data.buffer,tex.image.data.buffer,'no staging copy');
   assert.equal(data.length,2*((h-1)*pitch+w));
   for(let j=0;j<h;j++)pixels.set(data.subarray(2*j*pitch,2*(j*pitch+w)),2*((y+j)*512+x));
   total+=2*h*w;transfers++
  }
 };
 const subject=Function('WORLD','THREE','renderer',code+'\nreturn snowTracks')(require('../assets/world.json'),T,renderer);
 subject.bind((key,value)=>u[key]={value});
 let time=0;
 function tick(dx,dz,enabled=true,dt=.2){
  q.x+=dx;q.z+=dz;time+=dt;
  subject.begin(q,time,enabled,false);subject.finish(q);
  const tex=u.uTreads.value;
  assert.equal(stride,0,'restore unpack state');
  if(strip)assert.equal(strip.image.data,null);
  if(!tex||lost)return;
  bind(tex);
  assert(Buffer.from(pixels.buffer).equals(Buffer.from(tex.image.data.buffer)),'every texel must match after each draw')
 }
 for(let i=0;i<24;i++)tick(.78,0);
 const moving=transfers;
 tick(0,0);tick(0,0);
 assert.equal(transfers,moving);
 tick(0,0,false);
 assert.equal(u.uTreadFrame.value.w,0);
 q.bike=true;q.facing=0;
 for(let i=0;i<18;i++)tick(0,.7);
 subject.reset();tick(.4,0);tick(.4,0);tick(.9,0);
 renderer.capabilities.isWebGL2=false;tick(.8,.3);
 renderer.capabilities.isWebGL2=true;tick(.7,.4);
 lost=true;tick(.7,.2);lost=false;version=0;tick(0,0);
 version=0;tick(.8,.4); // first bind after restoration is a partial update
 const beforeInterrupt=transfers;
 interrupt=true;tick(.6,.1);
 assert.equal(stride,0);assert.equal(strip.image.data,null);
 interrupt=false;tick(0,0);tick(0,0,true,19);
 assert.equal(u.uTreadFrame.value.w,0);
 tick(.5,.6);
 assert.equal(transfers,beforeInterrupt,'retain full upload fallback after a rejected subimage');
 assert(transfers>35&&total<transfers*512*512,'update small regions of RG8');
}
console.log('PASS   snow subimages, stale region removal, fallback and recovery');
