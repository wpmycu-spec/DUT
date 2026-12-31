// node tests/dorm_facades.cjs
// Inspect the same packed housing, tray and facade data used for rendering.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const T=require('../assets/three.min.js'),world=JSON.parse(read('assets/world.json'));
const files=['core','grading','terraces','dorms','maincourt','west','xishan','cycling','player'];
const ctx={THREE:T,WORLD:world,shapeBank:new Map(),profile:{pace:4.9,still:true},
  guards:[],indoor:'',elapsed:0,matchMedia:()=>({matches:false}),navigator:{maxTouchPoints:0}};
const {log,MM,batches,triBatches,signs}=Function(...Object.keys(ctx),files.map(k=>read('src/'+k+'.js')).join('\n')+
  '\nfitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();'+
  '\nconst log=buildDorms(B);return {log,MM,batches,triBatches,signs}')(...Object.values(ctx));
const {abs,hypot,min,max,round}=Math;
const units=[],trays=[],boards=[],pipes=[],glass=[],solid=[],eaves=[],windows=[],walls=[],plates=[],piers=[],bars=[];
for(const b of batches.values()){
  if(b.kind!=='b')continue;
  const m=b.m,a=b.a,k=b.stride/4;
  for(let i=0;i<b.count;i++){
    const j=i*b.stride,p=i*4;
    if(abs(m[j+1])+abs(m[j+2*k+1])>.0001)continue;
    const w=hypot(m[j],m[j+2]),h=m[j+k+1],d=hypot(m[j+2*k],m[j+2*k+2]);
    const rgb=(a[p]<<16)+(a[p+1]<<8)+a[p+2],mat=a[p+3];
    const item={w,h,d,x:m[j+3*k],y:m[j+3*k+1],z:m[j+3*k+2],c:m[j]/w,s:-m[j+2]/w};
    if(mat===MM.airLeft||mat===MM.airRight)units.push(item);
    if(rgb===0x868e90||rgb===0x848d8a)trays.push(item);
    if(rgb===0x47616b)boards.push(item);
    if(rgb===0x174b83&&abs(w-.273)<.001&&abs(h-.24)<.001)plates.push(item);
    if(w>.236&&h>2.5&&d>.05)piers.push(item);
    if(w<.094&&h>.69&&d>.02)bars.push(item);
    if(mat===MM.glass&&w>.49&&h>.69)glass.push(item);
    if((w>2&&d>.2&&h>2.7)||(w>4.4&&d>1.6&&h>.15))solid.push(item);
    if(w<.14&&h>10&&d<.2)pipes.push(item);
    if(rgb===0xe6e5da&&w>50&&abs(h-.298)<.001)eaves.push(item);
  }
}
for(const {p,n,c,uv,idx,indexCount} of triBatches.values())for(let k=0;k<indexCount;k+=3){
  const i=idx[k],j=idx[k+1],l=idx[k+2],material=c[4*i+3];
  if(abs(n[3*i+1])>2)continue;
  const length=hypot(n[3*i],n[3*i+2]);
  const x=p[3*i],y=p[3*i+1],z=p[3*i+2],a=n[3*i]/length,b=n[3*i+2]/length;
  if(material>=20&&material<=23&&abs(p[3*j+1]-y)<.001){
    // Both triangles of a grid share their bottom-left corner. The one
    // with a horizontal base has the physical bay width and storey pitch.
    const count=uv[2*j]-uv[2*i],floors=uv[2*l+1]-uv[2*i+1];
    const pitch=hypot(p[3*j]-x,p[3*j+2]-z)/count,stride=(p[3*l+1]-y)/floors;
    const half=([.306,.334,.479,.265][material-20]+.016)*pitch;
    const height=([.301,.309,.368,.322][material-20]+.016)*stride;
    windows.push({x,y,z,s:a,c:b,count,floors,pitch,stride,half,height});
  }
  if(material===MM.stone||material===MM.brick||material===MM.shingle||material===MM.tile||material>=20&&material<=23){
    const points=[i,j,l].map(v=>new T.Vector3().fromArray(p,3*v));
    walls.push({x,y,z,s:a,c:b,points,material});
  }
}
const along=(a,b)=>(b.x-a.x)*a.c-(b.z-a.z)*a.s;
const depth=(a,b)=>(b.x-a.x)*a.s+(b.z-a.z)*a.c;
const parallel=(a,b)=>a.c*b.c+a.s*b.s>.99999;
function overlap(a,b,projection=false){
  return abs(a.y-b.y)<(a.h+b.h)*.5-.001&&parallel(a,b)&&
    abs(along(a,b))<(a.w+b.w)*.5-.001&&
    abs(depth(a,b))<(projection?.61:(a.d+b.d)*.5-.001);
}
function coversWindow(obj){
  return windows.some(g=>{
    if(!parallel(g,obj)||abs(depth(g,obj))>.6)return false;
    const u=along(g,obj)/g.pitch,v=(obj.y-g.y)/g.stride;
    const x=min(g.count-1,max(0,round(u-.5)))+.5;
    const y=min(g.floors-1,max(0,round(v-.516)))+.516;
    return abs(u-x)*g.pitch<g.half+obj.w*.5&&abs(v-y)*g.stride<g.height+obj.h*.5;
  });
}
const numbers=signs.filter(s=>s.fg==='#bf2330'||s.fg==='#572631')
  .map(s=>({...s,c:Math.cos(s.a),s:Math.sin(s.a)}));
const at=b=>' @ '+[b.x,b.y,b.z].map(x=>x.toFixed(3)).join(',');
assert.equal(log.ac,4440);
assert.equal(units.length,log.ac);
assert.equal(trays.length,units.length);
assert.equal(boards.length,23);
assert.equal(plates.length,26);
const labels=signs.filter(s=>s.text==='通知栏');
assert.equal(labels.length,boards.length);
for(const s of labels){
  const title={...s,c:Math.cos(s.a),s:Math.sin(s.a)};
  assert(!bars.some(p=>overlap(p,title,true)&&depth(title,p)+p.d*.5>0),'竖框遮住通知栏标题'+at(s));
}
for(const plate of plates)assert(piers.some(p=>parallel(p,plate)&&abs(along(p,plate))<p.w*.5-.08&&
  abs(plate.y-p.y)<(p.h-plate.h)*.5&&abs(depth(p,plate)-(p.d+plate.d)*.5)<.012),'门牌未贴合门柱'+at(plate));
assert(windows.length>140&&pipes.length>320&&numbers.length===130);
const ray=new T.Ray(),hit=new T.Vector3();
function touches(face,item){
  return parallel(face,item)&&abs(depth(face,item)-.5*item.d)<.016&&
    ray.intersectTriangle(...face.points,false,hit)&&abs(ray.origin.distanceTo(hit)-.5*item.d)<.008;
}
let roof=0;
for(const u of units){
  const plate=trays.find(p=>abs(p.y+p.h*.5-(u.y-u.h*.5))<.003&&parallel(p,u)&&
    abs(along(p,u))<.001&&abs(depth(p,u))<.18&&p.w>u.w);
  assert(plate,'托板与外机底缘不贴合'+at(u));
  const ledge=eaves.find(e=>abs(e.y+e.h*.5-(plate.y-plate.h*.5))<.004&&parallel(e,plate)&&
    abs(along(e,plate))<(e.w-plate.w)*.5&&abs(depth(e,plate))<.02);
  if(ledge)roof++;
  else{
    ray.direction.set(-plate.s,0,-plate.c);
    ray.origin.set(plate.x,plate.y,plate.z);
    assert(walls.some(w=>touches(w,plate)),'托板背面未贴墙'+at(plate));
  }
  assert(!units.some(v=>v!==u&&overlap(u,v)),'外机相交'+at(u));
  for(const obj of [u,plate]){
    assert(!coversWindow(obj)&&!glass.some(b=>overlap(obj,b,true)),'外机或托板遮窗'+at(obj));
    assert(!pipes.some(b=>overlap(obj,b)),'外机或托板穿管'+at(obj));
    assert(!numbers.some(b=>overlap(obj,b,true)),'外机或托板压楼号'+at(obj));
    assert(!solid.some(b=>overlap(obj,b)),'外机或托板穿门罩或凸窗'+at(obj));
  }
}
assert.equal(roof,15);
for(const b of boards){
  assert(![...pipes,...solid,...units].some(p=>overlap(b,p)),'公告栏与管道、门罩或外机相交'+at(b));
  assert(![...glass,...numbers].some(p=>overlap(b,p,true)),'公告栏遮住下层窗口或楼号'+at(b));
  ray.direction.set(-b.s,0,-b.c);
  // Hall 7 has a continuous, solid stone return in front of its grid.
  // Other cases must sit directly between two exposed window reveals.
  const support=coversWindow(b)?walls.filter(w=>w.material<20):walls;
  for(const u of [-.46,0,.46])for(const v of [-.41,0,.41]){
    ray.origin.set(b.x+u*b.w*b.c,b.y+v*b.h,b.z-u*b.w*b.s);
    assert(support.some(w=>touches(w,b)),'公告栏背面悬空或遮窗'+at(b));
  }
}
console.log('宿舍外机',log.ac,'台，含檐台机',roof,'台。',plates.length,'块门牌和',boards.length,'块公告栏的背面支撑及净空通过。');

