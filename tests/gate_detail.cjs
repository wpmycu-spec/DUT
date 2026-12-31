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
  'southroad','mobility','cycling','shuyang','shops'].map(n=>read('src/'+n+'.js')).join('\n');
const api=vm.compileFunction(source+`
  fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
  return {B,Builder,scene,ticks,buildXishan,buildShuyang,buildShops,buildLingshui,
    buildSouthThreshold,lingshuiDrive,westGateSnow,triBatches,MM,signs,groundPaint,inPoly,segD2,
    getLOD:()=>forcedLOD,setQuality:q=>{quality=q}};`,Object.keys(ctx))(...Object.values(ctx));
const {B,Builder}=api;
const gate=B.frame(-91.21,159.24,-1.349,B.g(-91.21,159.24));
const boxes=Builder.prototype.box,faces=Builder.prototype.face,beams=Builder.prototype.beam;
const cylinders=Builder.prototype.cyl,streetLight=Builder.prototype.streetLight;
const street={lamp:0,rail:0,post:0,sign:0};
const isWestLamp=f=>Math.hypot(f.x+70.81,f.z-164.882)<.03;
const isCrossing=f=>Math.hypot(f.x+59.834,f.z-164.008)<.03;
function oneSpan(key){
  assert.equal(api.getLOD(),8,'西南门路口支承与主体不能分档裁剪 '+key);
  street[key]++;
}
const shelves=[],issues=[],labels=[],papers=[];
let counter,apron;
const arms=new Map();
const gullies=new Map(),covers=new Map(),screens=new Map(),feet=[],readers=[],pads=[];
const ribs=new Map(),ledges=new Map(),lamps=new Map();
const threshold=[],kerbs=[],roadFrames=new Map(),signBody=[];
const tablets=[];
const acrossGate=(x,z)=>(x-gate.x)*gate.c-(z-gate.z)*gate.s;
let wells=0;
const append=(map,key,value)=>{
  if(!map.has(key))map.set(key,[]);
  map.get(key).push(value);
};
Builder.prototype.beam=function(a,b,w,d){
  if(isWestLamp(this)){
    if(w===.024&&(a[1]===3.22||a[1]===4.941))oneSpan('rail');
  }
  if(w===.169&&d===.106&&a[2]===-5.754)kerbs.push([a,b]);
  if(w===.088&&d===.116&&a[2]===.302&&b[2]===.302){
    assert.equal(api.getLOD(),8,'抬杆的蓝白段必须同时可见');
    append(arms,this,[this.wp(a),this.wp(b)]);
  }
  return beams.apply(this,arguments);
};
Builder.prototype.cyl=function(x,y,z,r0,r1,h){
  if(isCrossing(this)&&h===2.853)oneSpan('post');
  return cylinders.apply(this,arguments);
};
Builder.prototype.streetLight=function(style,yaw=0,scale=1){
  if(isWestLamp(this)){
    oneSpan('lamp');
    assert.deepEqual([style,yaw,scale],['west',0,1]);
  }
  return streetLight.apply(this,arguments);
};
Builder.prototype.box=function(x,y,z,w,h,d,c,a,m){
  if(isCrossing(this)&&y===2.682)oneSpan('sign');
  if(c==='#fffef5'&&m==='white'&&Math.cos(this.a-gate.a)>.999&&Math.hypot(this.x-gate.x,this.z-gate.z)<8){
    const [u,v]=this.pt(x,z+d/2);
    tablets.push({x:u,y:this.y+y,z:v,w,h});
  }
  if(Math.hypot(this.x+65.2,this.z-169.1)<.2){
    if(w===5.231&&d===3.812){
      apron=y+h/2;
      for(const u of [-w/2,0,w/2])for(const v of [-d/2,0,d/2]){
        const ground=this.g(x+u,z+v);
        assert(ground>y-h/2&&ground<apron,'书报亭台基悬空或台面陷入坡地');
      }
    }
    if(w===4.124&&h===.069)shelves.push(y+h/2);
    if(w===.205&&h===.282)issues.push({x,y,bottom:y-h/2,front:z+d/2});
    if(w===.158&&h===.049||w===.117&&h===.071)labels.push({x,y,back:z-d/2});
    if(w===4.916)counter=y+h/2;
    if(w===.472&&d===.351)papers.push({bottom:y-h/2,top:y+h/2});
  }
  // Use the pole's ground anchor. The blade extends east in this frame.
  if(z===0&&Math.hypot(this.x+68.3765,this.z-164.9677)<.01){
    assert.equal(api.getLOD(),8,'书阳路西端牌身和支柱必须同时可见');
    signBody.push({x,w,h});
  }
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
  if(m==='granite'&&points.length===4&&points.every(([x,y,z])=>
    Math.abs(x)<8.42&&z> -5.67&&z< -5.207&&Math.abs(y-.013)<.0001))
    threshold.push(points);
  if(m==='metal'&&c==='#e0e0d5'){
    assert.equal(api.getLOD(),8,'书阳路牌压边和牌身必须同时可见');
    append(roadFrames,this,points);
  }
  if(m==='metal'&&c==='#e3e6e1'){
    assert.equal(api.getLOD(),8,'拱形铝肋应整条显隐');
    const [a,b]=points;
    append(ribs,Math.round((a[0]+b[0])*500),points);
  }
  if(m==='white'&&c==='#b68c5b')ledges.set(this,points);
  if(m==='lit'&&c==='#ffdea1')lamps.set(this,points);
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
  Builder.prototype.box=boxes;Builder.prototype.face=faces;Builder.prototype.beam=beams;
  Builder.prototype.cyl=cylinders;Builder.prototype.streetLight=streetLight;
}
assert.equal(api.getLOD(),0);
assert.deepEqual(street,{lamp:1,rail:2,post:1,sign:2});
// Follow the granite return all the way from the north garden to the
// drop-off. The straight closing chord runs along the gate, not the road.
const apronPaint=api.groundPaint.find(a=>a.type==='asphalt'&&!a.w&&
  a.p.every(([x,z])=>x> -109&&x< -91&&z>149&&z<174)&&a.p.length>20);
assert(apronPaint,'沥青未衔接凌水路步道');
const rim=apronPaint.p.slice(0,-1);
let prior=null;
for(let i=1;i<rim.length;i++){
  const x=rim[i][0]-rim[i-1][0],z=rim[i][1]-rim[i-1][1],len=Math.hypot(x,z);
  assert(len>.21&&len<1.12,'路缘石节距 '+len);
  if(prior)assert((prior[0]*x+prior[1]*z)/len>Math.cos(Math.PI/11),'步道急转');
  prior=[x/len,z/len];
}
// Include both sides of all seven stripes and the continuous strip
// behind the round cap of the public street at the stone bollards.
function surface(x,z){
  return api.groundPaint.findLast(({p,w})=>w?
    p.slice(1).some((b,i)=>api.segD2(x,z,p[i],b)<(w/2)**2):api.inPoly(x,z,p))?.type;
}
for(let i=0;i<7;i++)for(const u of [-8.788,-5.347])for(const d of [3.703,4.115]){
  const pt=gate.pt(u,d+i*.816);
  assert.equal(surface(...pt),'asphalt','过街白线未落在沥青上 '+pt);
}
for(let i=0;i<=40;i++){
  const {x,z}=api.lingshuiDrive(.08+i*.104,4.38);
  assert.equal(surface(x,z),'paving','石墩下的沥青越过人行道 '+[x,z]);
}
// Inspect the resulting faces after the DEM cuts. The stripes have
// a small depth bias at distance, not a tall shadow-casting lip.
let crossingArea=0;
for(const b of api.triBatches.values())for(let i=0;i<b.indexCount;i+=3){
  if(b.c[4*b.idx[i]+3]!==api.MM.overprint)continue;
  const [a,c,d]=Array.from(b.idx.subarray(i,i+3),j=>b.p.subarray(j*3,j*3+3));
  const x=(a[0]+c[0]+d[0])/3,z=(a[2]+c[2]+d[2])/3;
  if(Math.hypot(x-gate.x,z-gate.z)>15)continue;
  const height=(a[1]+c[1]+d[1])/3-B.g(x,z);
  assert(Math.abs(height-.003)<.0001,'岗亭过街标线贴地误差 '+height);
  crossingArea+=((c[2]-a[2])*(d[0]-a[0])-(c[0]-a[0])*(d[2]-a[2]))*.5;
}
assert(Math.abs(crossingArea-7*.412*3.441)<.001,'岗亭七排过街白线未铺满');
// Match each inscription to the outward porcelain face, including the slope between piers.
const names=api.signs.filter(s=>s.style==='westName');
assert.equal(names.length,2,'西南门应有两处校名题字');
assert.equal(tablets.length,2);
for(const side of [-1,1]){
  const onSide=p=>side*acrossGate(p.x,p.z)>0;
  const p=tablets.find(onSide),s=names.find(onSide);
  assert(p&&s&&s.text==='大连理工大学','两侧门柱应各有一处完整校名');
  assert(Math.cos(s.a-gate.a)>.999,'西南门校名应面向校外');
  const gap=(s.x-p.x)*gate.s+(s.z-p.z)*gate.c;
  assert(gap>0&&gap<.02,'题字应贴近瓷牌正面');
  assert(s.w>0&&s.h>s.w&&Math.abs(acrossGate(s.x,s.z)-acrossGate(p.x,p.z))+s.w/2<p.w/2
    &&Math.abs(s.y-p.y)+s.h/2<p.h/2,'竖排校名越出牌面');
  if(side<0)assert(s.y>p.y&&names.some(n=>n.h>s.h),'左牌校名应上移缩短，留出研究生院四字');
}
assert(Math.abs(apron-.172)<1e-6,'书报亭门槛标高改变');
assert.equal(shelves.length,3);assert.equal(issues.length,51);assert.equal(labels.length,102);
for(const book of issues){
  assert(shelves.some(top=>Math.abs(top-book.bottom)<.001),'刊物悬空或陷入搁板');
  const ink=labels.filter(label=>label.x===book.x&&Math.abs(label.y-book.y)<.141);
  assert.equal(ink.length,2);
  for(const label of ink)assert(Math.abs(label.back-book.front)<.001,'封面和书体分离');
}
assert.equal(papers.length,5);
for(const [i,p] of papers.entries())
  assert(Math.abs(p.bottom-(i?papers[i-1].top:counter))<.001,'报纸与柜台或前一叠断开');
// The central nine joints align with the flush stones in Shuyang,
// leaving three equally spaced courses at each side of the gate.
assert.equal(kerbs.length,9);assert.equal(threshold.length,15);
for(const [i,top] of threshold.entries()){
  const [l,r]=[top[0][0],top[2][0]];
  if(i>0)assert(Math.abs(l-threshold[i-1][2][0]-.028)<1e-5,'入口石缝宽度不一致');
  if(i>=3&&i<12){
    const [a,b]=kerbs[i-3];
    assert(Math.abs(l+r-a[0]-b[0])<1e-5,'书阳路路缘与门槛石错缝');
    assert(Math.abs(top[0][1]-(a[1]+.106/2))<.004,'门槛石与路缘高差过大');
  }
}
// The rolled returns on both faces of the west sign must clear the
// text and direction arrows. The other intersections retain their signs.
assert.equal(signBody.filter(p=>p.x===0).length,6,'路牌立柱、底座或顶冠不完整');
const blade=signBody.find(p=>p.w>2);
assert(blade&&Math.abs(blade.w/blade.h-522/145)<.01,'路牌比例偏离近照');
assert(signBody.some(p=>p.x>0&&p.x<.25&&p.x+p.w/2>=blade.x-blade.w/2),'路牌支架与牌体断开');
assert.equal(roadFrames.size,2);
for(const [frame,parts] of roadFrames){
  assert(frame.x< -65&&frame.x> -70&&frame.z>164&&frame.z<166);
  assert.equal(parts.length,4);
  for(const p of parts)for(const [x,y,z] of p){
    assert(z>.0365&&z<.047,'路牌压边埋入底板或越过面字');
    assert(Math.abs(x)>1.01||Math.abs(y-3.089)>.24,'路牌压边遮住文字或箭头');
  }
}
// Each exposed longitudinal flange must be continuous across all ten
// changes of pitch. The fascia closes both ends of the section.
assert.equal(ribs.size,9);
for(const run of ribs.values()){
  assert.equal(run.length,10);
  for(let i=1;i<run.length;i++){
    assert.deepEqual(run[i-1][3],run[i][0],'雨棚铝肋断缝');
    assert.deepEqual(run[i-1][2],run[i][1],'雨棚铝肋断缝');
  }
  for(const [p,z] of [[run[0][0],-4.057],[run.at(-1)[3],.52]])
    assert(Math.abs(p[2]-z)<.04&&Math.abs(p[1]-2.683)<.088,'雨棚肋条穿出封板');
}
assert.equal(ledges.size,4);assert.equal(lamps.size,2);
for(const [frame,lens] of lamps){
  const [left,right,back]=ledges.get(frame);
  assert(left[2]-back[2]>.17,'岗亭窗台深度不足');
  for(const [x,y,z] of lens){
    assert(x>left[0]&&x<right[0]&&y>left[1]&&y<2.04,'台灯穿过窗框');
    assert(z<left[2]&&z>back[2],'台灯穿出窗外或藏入背景');
  }
}
// Isolate the angled duty window. Check both sets of UVs against the
// desk so the projected vertical light stays outside the lamp shade.
const [desk,lens]=[...lamps].find(([,p])=>p[0][0]>0);
const aperture=[];
function inDesk([x,y,z]){
  return [(x-desk.x)*desk.c-(z-desk.z)*desk.s,y-desk.y,
          (x-desk.x)*desk.s+(z-desk.z)*desk.c];
}
// The kiosk joints are filtered in the shader. Each panel must span an
// entire U interval. Window sills can truncate the V interval of a course.
let panels=0,partial=0;
for(const batch of api.triBatches.values()){
  for(let i=0;i<batch.count;i++){
    if(batch.c[i*4+3]===api.MM.glass&&batch.uv){
      const [x,y,z]=inDesk(batch.p.subarray(i*3,i*3+3));
      if(Math.abs(x)<.57&&y>1.29&&y<2.74&&z<0&&z>-.24)
        aperture.push([x,batch.uv[i*2]]);
    }
    if(batch.c[i*4+3]!==api.MM.ashlar)continue;
    const [a,b,c,d,e,f,g,h]=batch.uv.subarray(2*i,2*i+8);
    assert(a===0&&c===1&&e===1&&g===0&&b===d&&f===h&&b>=0&&f<=1&&f>b);
    if(b>0||f<1)partial++;
    panels++;i+=3;
  }
}
assert.equal(aperture.length,8);
const uu=aperture.map(([x,u])=>u-64*x);
assert(Math.max(...uu)-Math.min(...uu)<1,'上悬窗与下窗投影断开');
const [eyeX,,eyeZ]=inDesk(gate.wp([8.25,1.65,4.3]));
for(const [x,,z] of lens){
  const ray=(x-eyeX)/(eyeZ-z),paneX=x+ray*(z+.236);
  // windowInterior() uses 64 UV units per metre and a 5.086 m deep lobby.
  const hit=Math.max(...uu)/64-2+paneX+5.086*ray;
  assert(Math.abs(hit)<1.139-.05,'窗景灯带穿过台灯');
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
// Inspect the live seasonal mesh in gate coordinates. All three passages
// must remain free of low snow, including the width of a rolling case.
const deposited={crown:0,arch:0,apron:0};
for(const obj of api.scene.children){
  if(!obj.name?.includes('檐雪'))continue;
  const p=obj.geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const dx=p.getX(i)-gate.x,dz=p.getZ(i)-gate.z;
    const x=Math.abs(dx*gate.c-dz*gate.s),z=dx*gate.s+dz*gate.c;
    if(x>7.6||z< -5.4||z>3.2)continue;
    const y=p.getY(i)-gate.y;
    if(y>6.68&&Math.abs(z)<1.6)deposited.crown++;
    if(y>2.8&&y<3.3&&z< -1.5&&z> -3.9&&x<5)deposited.arch++;
    if(y<.45){
      assert(x>.57&&Math.abs(x-2.025)>.57,'铲雪堆侵入闸机通道');
      if(y>.052&&x<5&&z>.74)deposited.apron++;
    }
  }
}
for(const [zone,n] of Object.entries(deposited))assert(n>0,'未发现门区积雪 '+zone);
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
// The six raised poles pivot inwards, including the three mirrored ones.
// Compare the actual world-space beam endpoints with each gate's axis.
assert.equal(arms.size,6);
for(const [x,z,yaw,width,off] of [[435.5,148.47,1.595,5.538,-.113],
  [243.365,-831.855,Math.PI+.0137,5.28,-.385],[-323.4,-688.7,Math.PI+.181,8.119,-2.32]]){
  const q=B.frame(x,z,yaw);
  for(const side of [-1,1]){
    const [u,v]=q.pt(side*width,off);
    const arm=[...arms.keys()].find(f=>Math.hypot(f.x-u,f.z-v)<.01);
    assert(arm,'缺少道闸杆 '+[u,v]);
    let last=arm.wp([0,1.043,.302]);
    for(const [a,b] of arms.get(arm)){
      assert(Math.hypot(...last.map((t,i)=>t-a[i]))<1e-5,'道闸杆脱离转轴或出现断缝');
      assert(b[1]>a[1]&&side*((b[0]-a[0])*q.c-(b[2]-a[2])*q.s)<0,'抬杆方向错误');
      last=b;
    }
    assert(last[1]-arm.y>4.56);
    for(let z=-8;z<=7;z+=.1)assert(q.free(side*2.65,z,.36),'校门内车道阻塞');
  }
}
// The curved entrance canopy consists of cut sheet metal. All adjacent
// panels of an entrance must share a pitch, even at its short outer ends.
const slopes=new Map();
Builder.prototype.face=function(p,c,m){
  if(c==='#9a8d79'&&m==='metal'){
    const [a,b,d,e]=p;
    for(const [base,lip] of [[a,b],[e,d]]){
      const slope=(base[1]-lip[1])/(lip[2]-base[2]);
      assert(slope>0&&slope<.2,'金属雨棚的坡向或坡度错误');
      append(slopes,this,slope);
    }
  }
  if(c==='#e4d0ba'){
    const [a,b,d]=p;
    assert(Math.abs((b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0]))>1e-7,
      '月门尖端退化为线段');
  }
  return faces.apply(this,arguments);
};
try{api.buildShops(B)}finally{Builder.prototype.face=faces}
assert.equal(slopes.size,2);
for(const slope of slopes.values()){
  assert.equal(slope.length,12);
  assert(Math.max(...slope)-Math.min(...slope)<1e-6,'弧形金属雨棚面片扭曲');
}
const starts=new Map(Array.from(api.triBatches.values(),b=>[b,b.indexCount]));
api.buildLingshui(B);
assert.equal(api.getLOD(),0);
// Test the interior of every generated street paving triangle against
// the actual terrain, including the two sharp changes of crossfall.
let pavers=0,samples=0;
for(const b of api.triBatches.values()){
  for(let i=starts.get(b)||0;i<b.indexCount;i+=3){
    const indices=b.idx.subarray(i,i+3);
    if(![api.MM.walkBrick,api.MM.walkStone].includes(b.c[indices[0]*4+3]))continue;
    assert.equal(b.lod,2,'地砖只应在近处绘制');
    const [a,c,d]=Array.from(indices,j=>b.p.subarray(3*j,3*j+3));
    for(let u=0;u<=5;u++)for(let v=0;v<=5-u;v++){
      const at=k=>(a[k]*u+c[k]*v+d[k]*(5-u-v))/5;
      const x=at(0),z=at(2),gap=at(1)-B.g(x,z);
      assert(gap>.001&&gap<.039,'人行道穿地或悬空 '+[x,z,gap]);
      samples++;
    }
    pavers++;
  }
}
assert(pavers>1000&&pavers<5000,'检查凌水路的铺砖覆盖和细分量');
for(let s=19;s<553;s+=.16){
  const {x,z}=api.lingshuiDrive(s,6.86);
  assert(B.free(x,z,.36),'凌水路盲道被遮挡 '+[s,x,z]);
}
api.buildSouthThreshold(B);
const south=B.frame(325.19,537.83,.5759);
assert(!south.free(0,-3.7,.01)&&!south.free(-7.56,-3.015,.01),'南门岗亭或柱体可以穿过');
assert(!south.free(-2.21,.509,.01),'不能穿过落下的道闸');
for(const x of [-6.211,2.24,6.251]){
  for(let i=0;i<=260;i++){
    assert(south.free(x,8.9-.1*i,.36),'南门开闸一侧或步道被挡住 '+[x,i]);
    traversed++;
  }
}
assert(!B.free(-100.945,145.4,.08),'不能穿过警务岗亭');
for(let x=-103.6;x<=-98.35;x+=.1)assert(B.free(x,148.13,.66),'警务岗亭前取餐通道不足');
assert.equal(api.getLOD(),0);
console.log({passable:traversed,readerPads:pads.length,gullyJoints:joints,covers:covers.size,
  snowBands:3,arms:arms.size,canopies:slopes.size,pavers,samples});
