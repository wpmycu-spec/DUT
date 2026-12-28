/* Run from a source checkout with node tests/gate_detail.cjs. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const ctx={
  THREE:require(path.join(root,'assets/three.min.js')),
  WORLD:JSON.parse(read('assets/world.json')),
  atob:s=>Buffer.from(s,'base64').toString('latin1'),
  matchMedia:()=>({matches:false}),navigator:{maxTouchPoints:0},
  solidMat:{},quality:0,visualOptions:{conserve:false}
};
const source=['core','content','arrival','grading','terraces','xishan','west','maincourt',
  'southroad','mobility','cycling','shuyang'].map(n=>read('src/'+n+'.js')).join('\n');
const api=vm.compileFunction(source+`
  fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
  return {B,Builder,scene,ticks,buildXishan,buildShuyang,westGateSnow,triBatches,MM,
    getLOD:()=>forcedLOD,setQuality:q=>{quality=q}};`,Object.keys(ctx))(...Object.values(ctx));
const {B,Builder}=api;
const gate=B.frame(-91.21,159.24,-1.349,B.g(-91.21,159.24));
const boxes=Builder.prototype.box,faces=Builder.prototype.face;
const gullies=new Map(),covers=new Map(),screens=new Map(),feet=[],readers=[],pads=[];
let wells=0;
const append=(map,key,value)=>{
  if(!map.has(key))map.set(key,[]);
  map.get(key).push(value);
};
Builder.prototype.box=function(x,y,z,w,h,d,c,a,m){
  if(w===.837&&d===.489){
    for(const u of [-w/2,w/2])for(const v of [-d/2,d/2]){
      const ground=this.g(x+u,z+v);
      assert(ground>y-h/2&&ground<y+h/2,'坡上雨篦底部浮空或完全埋入路面');
    }
    wells++;
  }
  if(c==='#656a67'||c==='#828a8b')append(gullies,this,{z,d,top:y+h/2});
  if(c==='#4f5657')append(covers,this,{a,top:y+h/2});
  if(w===.159&&d===.246)feet.push({p:this.wp([x,y,z]),w,d});
  if(w===.262&&d===1.685)readers.push({p:this.wp([x,y,z]),w,d});
  return boxes.apply(this,arguments);
};
Builder.prototype.face=function(points,c,m){
  if(c==='#2d4853'||c==='#284753'){
    const xs=points.map(p=>p[0]);
    append(screens,this,[Math.min(...xs),Math.max(...xs)]);
  }
  if(c==='#45d6ba'&&points[0][1]>1&&points[0][1]<1.1){
    pads.push(this.wp(points[0]));
    assert.equal(m,'lit','冬天读卡灯须保持可见');
    assert.equal(api.getLOD(),2,'仅近处显示读卡细节');
  }
  return faces.apply(this,arguments);
};
try{
  api.buildXishan(B);api.buildShuyang(B);
}finally{
  Builder.prototype.box=boxes;Builder.prototype.face=faces;
}
assert.equal(api.getLOD(),0);
// The kiosk joints are filtered in the shader. Each panel must span an
// entire U interval. Window sills can truncate the V interval of a course.
let panels=0,partial=0;
for(const batch of api.triBatches.values()){
  for(let i=0;i<batch.count;i++){
    if(batch.c[i*4+3]!==api.MM.ashlar)continue;
    const [a,b,c,d,e,f,g,h]=batch.uv.subarray(2*i,2*i+8);
    assert(a===0&&c===1&&e===1&&g===0&&b===d&&f===h&&b>=0&&f<=1&&f>b);
    if(b>0||f<1)partial++;
    panels++;i+=3;
  }
}
assert(panels>partial&&partial>0,'门房石材缺少整块或窗台截面');
assert.equal(feet.length,4);assert.equal(readers.length,6);
assert.equal(pads.length,2*readers.length);
assert.equal(screens.size,pads.length);
for(const edges of screens.values()){
  assert.equal(edges.length,3);
  edges.sort((a,b)=>a[0]-b[0]);
  for(let i=1;i<3;i++)assert(Math.abs(edges[i-1][1]-edges[i][0])<1e-6,'闸机面板接缝重叠或悬空');
}
for(const f of feet)for(const r of readers){
  const dx=f.p[0]-r.p[0],dz=f.p[2]-r.p[2];
  const across=Math.abs(dx*gate.c-dz*gate.s)-(f.w+r.w)/2;
  const along=Math.abs(dx*gate.s+dz*gate.c)-(f.d+r.d)/2;
  assert(Math.max(across,along)>.02,'雨棚柱脚碰到闸机基座');
}
let traversed=0;
for(const x of [-2.025,0,2.025])for(let j=0;j<=100;j++){
  const z=3.4-.095*j;
  assert(gate.free(x,z,.36),'闸道阻塞 '+[x,z]);
  assert(Math.abs(gate.floor(x,z)-gate.g(x,z))<.015,'闸道增加了台阶');
  traversed++;
}
assert.equal(gullies.size,33);assert.equal(wells,gullies.size);
let joints=0;
for(const parts of gullies.values()){
  const rails=parts.filter(p=>p.z!==0),bars=parts.filter(p=>p.z===0);
  assert.equal(rails.length,2);assert.equal(bars.length,9);
  for(const edge of rails)for(const bar of bars){
    const gap=Math.abs(edge.z)-(bar.d+edge.d)/2;
    assert(Math.abs(gap)<1e-6,'雨篦格栅与包边须齐接');
    assert(edge.top-bar.top>.001,'包边须高于横条');
    joints++;
  }
}
assert.equal(covers.size,12);
for(const ribs of covers.values()){
  assert.equal(ribs.length,10);
  for(const a of ribs)for(const b of ribs)if(a.a!==b.a)
    assert(Math.abs(a.top-b.top)>.002,'井盖交叉筋共面');
}
// Use a real cap and the actual camera controller. Approach the edge,
// oscillate across it, then back off. No retained snow indoors or in spring.
const snow=api.westGateSnow(B);
snow.cap(gate,0,4,0,1,.4);snow.finish();
const tile=api.scene.children.at(-1),tick=api.ticks.at(-1);
const {center,radius}=tile.geometry.boundingSphere;
for(const [q,save,range] of [[0,true,19],[0,false,27],[2,false,49]]){
  api.setQuality(q);ctx.visualOptions.conserve=save;
  const visible=(dx,season=3,indoor=false)=>{
    tick(0,1/60,{x:center.x+radius+range+dx,z:center.z,season,indoor});
    return tile.visible;
  };
  assert(!visible(.1));assert(visible(-.1));
  for(let i=0;i<24;i++)assert(visible(i%2?.1:-.1),'积雪在视距边界闪烁');
  assert(!visible(3.1));assert(!visible(.2));assert(visible(-.1));
  assert(!visible(-1,3,true));assert(visible(-.1));assert(!visible(-1,0));
}
console.log({passable:traversed,readerPads:pads.length,gullyJoints:joints,covers:covers.size,snowBands:3});
