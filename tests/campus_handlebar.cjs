// node tests/campus_handlebar.cjs — exercise the actual cast, bicycle and loan buffers.
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path');
const T=require('../assets/three.min.js');
const read=name=>readFileSync(join(__dirname,'../src',name+'.js'),'utf8');
const shaders=read('shading');
const shapes=shaders.slice(shaders.indexOf('const shapeBank='),shaders.indexOf('function roundedDetail('));
const cycleModels=Function('THREE','WORLD',[read('core'),shapes,read('mobility'),
 'return cycleStyles.map(twoWheeler);'].join('\n'))(T,require('../assets/world.json'));
const loan={model:null};
const source=['avatar','campus_cast'].map(read).join('\n');
const {buildAvatars,CampusCast}=Function('THREE','activeCycle',
 source+'\nreturn {buildAvatars,CampusCast}')(T,loan);
const ticks=[],camera=new T.PerspectiveCamera(64,16/9,.18,200);
const {handlebar}=buildAvatars({cycleModels,add(){},tick:fn=>ticks.push(fn)});
const [mesh]=handlebar.children;
assert.equal(handlebar.children.length,1);
handlebar.visible=true;
const casts=[
 ['qinghe','',0xffe8dc,0xa6c9fa],['xiacheng','',0xffe2cf,0xff9b46],
 ['linyue','',0xf7c49e,0x243338],['yuning','',0xffe9de,0xfff7e8],
 ['chenzhou','',0xffe3d0,0x714632],['zhixia','',0xffe7da],
 ['jiangxu','',0xffe4d5,0x222536],['taotao','',0xffd8c4,0x9e293e],
 ['wenyu','',0xf3ba92,0x2c2b35],['midolan','',0xf5efff,0x27222d],
 ['gentian','',0x151420,0x191824],['reen','',0xffeadf,0x393048],
 ['glm','',0xffe7e3,0xf7f2ff],['glm','graduate',0xffe8dc,0x4264a8],
 ['midolan','graduate',0xffe8dc,0x4264a8],['linyue','graduate',0xffe3d0,0x36538d],
 ['zhixia','gown',0xffe9de,0xfffff3],['jiangxu','suit',0xffe3d0,0x1e2a48]
];
function tick(person){
 for(const fn of ticks)fn(0,1/30,{camera,person,night:0});
 return mesh.geometry;
}
const geometries=new Set(),point=new T.Vector3(),paint=new T.Color();
let views=0,combinations=0;
for(let i=-1;i<cycleModels.length;i++){
 loan.model=i<0?null:i;
 loan.tint=i<0?null:i>=3?'#119be3':'#1684c5';
 const g=tick({character:'qinghe'});
 geometries.add(g);
 const {position,color,portraitPart}=g.attributes;
 const same=(id,c)=>Math.abs(color.getX(id)-c.r)+Math.abs(color.getY(id)-c.g)+Math.abs(color.getZ(id)-c.b)<.00004;
 function matches(hex,skin){
  paint.set(hex);
  let side=0;
  for(let n=0;n<g.drawRange.count;n++){
   const id=g.index.array[n];
   if((portraitPart.getX(id)===4)===skin&&same(id,paint))side|=position.getX(id)<0?1:2;
  }
  return side;
 }
 for(const [character,costume,skin,trim] of casts){
  const look=CampusCast.get(character).look;
  assert.equal(tick({character,costume,look}),g,'rebuilt grip for '+character);
  assert(g.drawRange.count<=g.index.count&&g.drawRange.count%3===0);
  assert.equal(matches(skin,true),3,character+' complexion');
  if(trim)assert(matches(trim,false),character+' cuff or accessory');
  if(character==='glm'&&!costume)assert.equal(matches(0x31263e,false),3,'GLM lace bands');
  assert(matches(loan.tint??0xebb434,false),'borrowed paint');
  const iv=g.index.version,cv=color.version;
  tick({costume,look});
  assert.equal(g.index.version,iv,'rewrote the same cut');
  assert.equal(color.version,cv,'repainted the same character');
  combinations++;
 }
 if(i>=0){
  loan.tint='#3a4286';
  tick({character:'jiangxu',costume:'suit'});
  assert(matches(loan.tint,false),'stale paint');
 }
 // Both steering locks and maximum lean must clear the outdoor near plane.
 tick({character:'midolan'});
 for(const fov of [46,64,92])for(const roll of [-.16,0,.16])for(const turn of [-.141,.141]){
  camera.fov=fov;camera.updateProjectionMatrix();
  tick({character:'midolan'});
  handlebar.rotation.set(.199,0,roll,'ZXY');mesh.rotation.y=turn;
  handlebar.updateMatrixWorld(true);
  let visible=0,total=0;
  for(let n=0;n<position.count;n++){
   const skin=portraitPart.getX(n)===4;
   if(skin)total++;
   point.fromBufferAttribute(position,n).applyMatrix4(mesh.matrixWorld);
   const depth=-point.z;
   point.applyMatrix4(camera.projectionMatrix);
   if(Math.abs(point.y)>1||Math.abs(point.x)>1)continue;
   assert(depth>camera.near,'near clipping');
   if(skin)visible++;
  }
  assert(visible>total*.55,'hands left the view');
  views++;
 }
}
assert.equal(geometries.size,1+cycleModels.length);
console.log(combinations,'grip / outfit combinations,',views,'steering views,',geometries.size,'cached geometries');
