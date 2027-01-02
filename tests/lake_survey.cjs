// node tests/lake_survey.cjs
// Use the production shore, ground lattice, tread and route indices. Do not
// compare screenshots here: the same geometry supports all four seasons.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const {abs,hypot,max,min}=Math;
const env={THREE:require('../assets/three.min.js'),WORLD:JSON.parse(read('assets/world.json')),
  atob:s=>Buffer.from(s,'base64').toString('latin1')};
const src=['core','grading','terraces','xishan','west','lake','avenue','cycling']
  .map(name=>read('src/'+name+'.js')).join('\n');
const {B,Builder,buildLake,lakesideBuilding,terrain,triBatches,bounds,flightFloor,
  groundPaint,treeList,walkable,inPoly,MM,ponds}=Function(...Object.keys(env),src+`
  fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
  return {B,Builder,buildLake,lakesideBuilding,terrain,triBatches,bounds,flightFloor,
          groundPaint,treeList,walkable,inPoly,MM,ponds}
`)(...Object.values(env));
const base=terrain(-363,-324),west=B.frame(-406.7,-300.9,1.735,base);
const stair=B.frame(-420.83,-266.91,0,base);
const white=B.frame(-462,-374,.267,base),hedge=B.frame(-442.85,-326.8,1.9635,base);
const local=(f,x,z)=>[(x-f.x)*f.c-(z-f.z)*f.s,(x-f.x)*f.s+(z-f.z)*f.c];
// Record the actual dash polygons, including the extra triangles
// created where their corners straddle one of the four-metre seams.
const treads=[],step=Builder.prototype.step,paint=Builder.prototype.drape;
let dashes=0;
Builder.prototype.drape=function(p,c,m){
  if(c==='#f0e9d6'&&m==='flat'){
    for(const v of p){
      const [x,y,z]=this.wp(v);
      assert(abs(y-terrain(x,z)-.012)<.0001,'跑道线离地高度错误');
    }
    dashes++;
  }
  return paint.apply(this,arguments)
};
Builder.prototype.step=function(x,z,w,d,h){
  if(hypot(this.x-stair.x,this.z-stair.z)<.001&&d>2.38&&d<2.43)treads.push({x,z,w,d,h});
  return step.apply(this,arguments);
};
try{buildLake(B)}finally{Builder.prototype.step=step;Builder.prototype.drape=paint}
assert(dashes>100,'东岸虚线没有沿地形切分');
let bankN=0,crest=0,abrupt=0;
const circuit=B.lakeCircuit.p;
for(let i=1;i<circuit.length;i++){
  const [a,b]=circuit[i-1],[x,z]=circuit[i];
  if(x< -333||z< -385||z> -246)continue;
  for(const d of [-1,0,1]){
    let h=terrain(a+d,b);
    for(let k=1;k<=24;k++){
      const y=terrain(a+d+(x-a)*k/24,b+(z-b)*k/24);
      abrupt=max(abrupt,abs(y-h));crest=max(crest,y-base);h=y;bankN++
    }
  }
}
assert(bankN>3000&&crest>.25&&abrupt<.046,'东岸地形异常 '+[bankN,crest,abrupt]);
console.log('东岸',bankN,'个样本，最高处相对湖底',crest.toFixed(3),'米，跑道线分段',dashes);
assert.equal(treads.length,17,'两段石阶与中间平台');
let clearance=Infinity,peak=0,samples=0;
for(const {x,z,w,d,h} of treads){
  for(let i=-10;i<=10;i++)for(let j=-6;j<=6;j++){
    const u=x+i*(w-.057)/20,v=z+j*(d-.064)/12;
    clearance=min(clearance,h-stair.g(u,v));
    assert(abs(stair.floor(u,v)-h)<.001,'石阶通行面与板顶不符 '+[u,v]);
  }
}
assert(clearance>.01,'地形穿过石阶');
const paths=groundPaint.filter(p=>p.w===2.31&&p.p.some(([x,z])=>hypot(x+407.85,z+267.61)<.001));
assert.equal(paths.length,2,'三舍支路与水岸小路没有合流');
for(const {p} of paths)for(let i=1;i<p.length;i++){
  const [a,b]=p[i-1],[x,z]=p[i],l=hypot(x-a,z-b),n=Math.ceil(l/.043);
  for(const dir of [-1,1])for(const d of [-.73,0,.73]){
    let prev;
    for(let k=0;k<=n;k++){
      const t=dir>0?k/n:1-k/n;
      const u=a+(x-a)*t+(z-b)*d/l,v=b+(z-b)*t-(x-a)*d/l;
      assert(B.free(u,v,.333),'支路或湖岸步道受阻 '+[u,v]);
      const h=B.floor(u,v);
      peak=max(peak,abs(h-(prev??h)));prev=h;samples++;
    }
  }
}
assert(peak<.17,'临水步道突变 '+peak);
assert(west.g(-16,-18)-west.g(-16,-12)>1,'三舍林下坡地被整平');
for(const [x,z] of ponds[1].p.slice(7,15)){
  assert(terrain(x,z)<ponds[1].y,'岸坡盖住河面 '+[x,z]);
}
const skin=walkable.items.find(q=>q.surface&&inPoly(...hedge.pt(18,-5),q.p));
assert(skin,'DUT 字坡两端缺少接地表面');
let crowns=[],checked=0;
for(const g of triBatches.values()){
  for(let k=0;k<g.indexCount;k+=3){
    const a=g.idx[k],m=g.c[a*4+3];
    const vertex=i=>Array.from(g.p.subarray(i*3,i*3+3));
    if(m===MM.stone){
      const [x,y,z]=vertex(a),[u,v]=local(white,x,z);
      if(abs(y-base-1.439)<.001&&abs(abs(v)-2.367)<.002&&!crowns.some(t=>abs(t-u)<.002))
        crowns.push(u);
    }
    if(m!==MM.lawn||g.uv?.[a*2]!==235)continue;
    const p=vertex(a),q=vertex(g.idx[k+1]),r=vertex(g.idx[k+2]);
    const [x,y,z]=p.map((c,j)=>(c+q[j]+r[j])/3);
    if(!inPoly(x,z,skin.p))continue;
    assert(abs(y-skin.surface(x,z))<.001,'坡脚插值没有跟随绘制的三角形');
    checked++;
  }
}
assert(checked>350);
const xml=read('campus/campus.osm');
function abutment(id){
  const point=n=>{
    const [,lat,lon]=xml.match(new RegExp('<node id="'+n+'" lat="([^"]+)" lon="([^"]+)"'));
    return local(white,(lon-121.52302)*86776,(38.8789-lat)*111014);
  };
  const [a,b]=point(id),[u,v]=point(id+1);
  return a-(u-a)*b/(v-b);
}
const start=abutment(12791214073),end=abutment(12791214097);
assert.equal(crowns.length,3,'桥孔缺失或重复');
crowns.sort((a,b)=>a-b);
for(const [i,u] of crowns.entries()){
  assert(abs(u-start-(i+.5)*(end-start)/3)<.04,'桥孔未落在两岸之间');
  for(const side of [-1,1])assert(inPoly(...white.pt(u+2.13*side,0),ponds[1].p),'拱洞跨上草坪');
}
const planted=treeList.filter(t=>{
  const [x,z]=local(west,t.x,t.z);
  return abs(x)<10.3&&z< -4.19&&z> -23.9;
});
assert.equal(planted.length,2);
for(const t of planted){
  const [x,z]=local(west,t.x,t.z);
  assert(abs(x)>5&&abs(x)<8&&z< -10.2&&z> -11.6&&t.y>base+2.5,'树根须在花槽中');
}
const porch=B.frame(-348.65,-434.85,.08582,terrain(-349,-438));
for(const t of treeList){
  const [u,v]=local(porch,t.x,t.z);
  assert(!(v>11&&v<30&&u> -33&&u< -10),'校友交流中心西廊前场有树干 '+[u,v])
}
for(const u of [-42,-41,-40]){
  assert(porch.free(u,4.15,.36),'雨棚斜撑堵住西侧通道');
  assert(flightFloor(...porch.pt(u,4.15))>=porch.y+4.78,'飞行未避开廊顶');
}
for(const id of [1381605721,277568930,277569053,277569369,1381605727]){
  const info=env.WORLD.buildings.find(b=>b.id===id);
  assert(lakesideBuilding(B,info,bounds(info.p)));
  const parts=info.roofSections;
  assert(parts?.length&&parts.every(([p,h,r=h])=>p.length>=3&&r>=h&&h>base));
  if(id===1381605727)assert(parts[1][1]-parts[0][1]>8,'高低两翼不能共用屋顶标高');
  if(id<300000000)assert(parts[0][1]>base+45,'学员楼倒影仍是旧体量');
}
console.log('凌水湖西岸',samples,'个双向步测点，最大相邻高差',peak.toFixed(3),
  '米，石阶最小离地余量',clearance.toFixed(3),'米。');
console.log('字坡',checked,'个三角形，步桥河岸',[start,end].map(x=>x.toFixed(2)),
  '米，桥孔中心',crowns.map(x=>x.toFixed(2)),'米。');
