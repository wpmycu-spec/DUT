/* Procedural eye materials for the campus mesh. Off-line only.
   Each iris lives on the original corneal UV sphere, including when the
   shader moves the gaze. Frontal catchlights are registered in chart space.
   Requires @napi-rs/canvas. Original wardrobe, eyelashes, skin UVs stay put. */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const dir=process.argv[2];
// Individual colour design: rim, middle, transmission, lens reflection.
// The last column controls the shape of the window reflected in the eye.
const designs={
  qinghe: ['341e30','914f38','ffbe6a','a99dd4',1],
  xiacheng:['381d30','ab512f','ffbb41','e7a5a0',2],
  taotao: ['371a30','a73855','ff976a','e1a7db',3],
  yuning: ['19273b','27685f','95dd9d','90bacf',0],
  zhixia: ['3a1e32','964f3e','f9ad69','e1aac1',1],
  jiangxu: ['1d1d3a','364379','82bdec','9691ed',3],
  linyue: ['382025','905333','eeb069','c68b87',2],
  chenzhou:['1b2331','364e60','84b7cd','789fca',0],
  wenyu: ['341d28','905033','dda15c','a88579',1],
  alumna: ['231a37','684787','deb0ee','978ed6',3],
  baker: ['332031','894129','ffc269','dba67e',0],
  barista:['1f2834','3f6456','baca75','b098a3',2],
  bride: ['301832','713753','f49099','d999d4',1],
  guard: ['291b26','59372c','af805d','8a7780',1],
  guardF: ['251932','82344c','dc8a73','c68fbd',2],
  shirt: ['2c2024','59352d','c88b56','9e938e',0],
  chef: ['311e24','6e3d28','d08354','cc9482',1],
  coach: ['271a21','5b3724','b27b43','92797b',2]
};
const rgb=hex=>[0,2,4].map(i=>parseInt(hex.substring(i,i+2),16));
const mix=(a,b,t)=>a+(b-a)*t;
const clamp=t=>Math.min(1,Math.max(0,t));
function smooth(x,a,b){const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
function ellipse(x,y,rx,ry,blur=.08){return smooth((x/rx)**2+(y/ry)**2,1+blur,1-blur)}
function circle(x,y,r){return ellipse(x,y,r,r,.14)}
const gleam=[255,254,249],night=[31,20,43];
function lightPoint(x,y,r,stretch){
  const h=Math.abs(x/r),v=Math.abs(y/(r*stretch));
  return smooth(Math.sqrt(h)+Math.sqrt(v),1.12,.88);
}
function tint(canvas,key){
 const ctx=canvas.getContext('2d'),img=ctx.getImageData(0,0,1024,1024),data=img.data;
 const [dark,middle,gold,topLight]=designs[key].slice(0,4).map(rgb);
 const pattern=designs[key][4],male=['linyue','chenzhou','wenyu','jiangxu','coach','guard','shirt','chef'].includes(key);
 for(let side=0;side<2;side++){
  // Locate the original limbus separately in the two asymmetric chart windows.
  let left=512,right=0,lid=512,lower=0;
  const idx=(u,v)=>((v+512*side)*1024+512+u)*4;
  for(let v=0;v<512;v++)for(let u=0;u<512;u++){
    const t=idx(u,v);
    if(data[t]<125&&data[t+1]<100&&data[t+2]<145){
     left=Math.min(left,u);right=Math.max(right,u);lid=Math.min(lid,v);lower=Math.max(lower,v);
    }
  }
  if(left<90||right>420||lower<360||lid>158)throw Error('Unregistered chart '+key);
  const w=(right-left+1)*.5,h=(lower-lid+1)*.5,cy=(lid+lower)*.5-1,cx=(left+right)*.5;
  const irisScaleX=male?1.015:key==='xiacheng'?1.011:key==='taotao'?.994:1.017;
  const irisScaleY=male?1.028:1.038;
  for(let v=lid-24;v<lower+24;v++)for(let u=left-27;u<right+27;u++){
   const t=idx(u,v),y=(v-cy)/(h*irisScaleY),x=(u-cx)/(w*irisScaleX)+(side?1:-1)*.037*y;
   const r=Math.sqrt(x*x+y*y);
   if(r>1.14)continue;
   const angle=Math.atan2(x,y);
   const rim=smooth(r,.866,.951),shade=smooth(y,-.43,.58);
   const lowerLight=(.87+.13*Math.cos(angle*4))*smooth(y,.05,.865)*smooth(r,.91,.76);
   const rays=(.5+.5*Math.cos(angle*29+pattern*.37+Math.sin(angle*7)*.86))**5;
   const flare=ellipse(x-.03,y-.624,.50,.184,.52)*.34+lowerLight*.14;
   const pupil=ellipse(x*.98,y+.055,male?.383:.37,.482,.095);
   const pupilsheen=ellipse(x-.003,y-.288,.214,.117,.82)*.5;
   const toneLine=smooth(y-.18*x*x,-.23,-.198)*.065;
   const deep=ellipse(x-.055,y+.575,.945,.505,.085);
   const skylight=ellipse(x-.146,y+.533,.742,.305,.14)*.22+.115*deep;
   const stroke=ellipse(x+.05,y+.371,.84,.253,.22)*smooth(y,-.187,-.105)*.085;
   const edge=smooth(r,1.017,.989),sclera=248-17*smooth(-y,-.24,.71);
   const hx=x+.287+(side?.12:-.057),hy=y+.31-.028*pattern;
   let glint;
   if(pattern===2)glint=Math.max(lightPoint(hx,hy,.292,1.05),circle(hx,hy,.111));
   else if(pattern===3)glint=ellipse(hx+.2*hy,hy,.128,.156);
   else glint=ellipse(hx+.18*hy,hy,pattern?.129:.167,.14);
   glint=Math.max(glint,circle(hx-.195,hy+.054,.048),circle(x-.54,y-.285,.072),circle(x-.64,y-.153,.035));
   const sheen=Math.exp(-18*(hx*hx+hy*hy))*.20;
   const facet=ellipse(x+.35,y-.51,.18,.047,.21)*.24+ellipse(x-.25,y-.69,.15,.041,.26)*.3;
   for(let i=0;i<3;i++){
    let a=mix(dark[i],middle[i],.32+.65*shade);
    a=mix(a,gold[i],lowerLight*.96);
    a=mix(a,gleam[i],rays*.13*smooth(r,.37,.68)*smooth(y,.09,.47)+facet);
    a=mix(a,night[i]*.6+.4*dark[i],pupil*.96);
    a=mix(a,middle[i],pupilsheen);
    a=mix(a,topLight[i],skylight+stroke+toneLine);
    a=mix(a,gleam[i],flare);
    a=mix(a,dark[i],rim);
    a=mix(a,gleam[i],sheen);
    a=mix(a,gleam[i],glint);
    // Only fill small uncovered corners of the previous limbus.
    const old=mix(sclera,data[t+i],smooth(r,1.024,1.115));
    data[t+i]=Math.round(mix(old,a,edge));
   }
  }
 }
 ctx.putImageData(img,0,0);
}
async function main(){
 const keys=process.argv.slice(3);
 for(const key of keys.length?keys:Object.keys(designs)){
  const source=await loadImage(path.join(dir,'atlas-'+key+'.webp'));
  if(source.width!==1024||source.height!==1024)throw Error('Incorrect resolution '+key);
  const atlas=createCanvas(1024,1024);atlas.getContext('2d').drawImage(source,0,0);
  tint(atlas,key);
  const container=atlas.toBuffer('image/webp',100);
  // Canvas can emit VP8X + ICCP + VP8L. This atlas is already sRGB. Use
  // a simple lossless stream, matching all of the other offline materials.
  let off=12;
  while(off+8<=container.length&&container.toString('ascii',off,off+4)!=='VP8L'){
   const length=container.readUInt32LE(off+4);
   off+=8+length+(length&1);
  }
  if(off+8>container.length)throw Error('Use lossless atlas encoding');
  const length=container.readUInt32LE(off+4);
  const out=Buffer.concat([container.subarray(0,12),container.subarray(off,off+8+length+(length&1))]);
  out.writeUInt32LE(out.length-8,4);
  fs.writeFileSync(path.join(dir,'paint-'+key+'.webp'),out);
 }
}
main().catch(e=>{console.error(e);process.exitCode=1});
