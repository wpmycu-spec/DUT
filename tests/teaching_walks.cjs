// node tests/teaching_walks.cjs
// Exercise the two old halls with the academic street furniture and parked
// cars. Three supplies scene geometry here, with no GPU or moving traffic.
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const env={
  THREE:require(path.join(root,'assets/three.min.js')),
  WORLD:JSON.parse(read('assets/world.json')),
  atob:value=>Buffer.from(value,'base64').toString('latin1'),
  profile:{walked:0,cycled:0,pace:4.9},elapsed:0,indoor:'',guards:[],
  navigator:{maxTouchPoints:0},matchMedia:()=>({matches:false})
};
const src=['core','grading','maincourt','teaching','academic','content','mobility','cycling','player']
  .map(name=>read('src/'+name+'.js')).join('\n');
const game=vm.compileFunction(src+`
  const solidMat=new T.MeshBasicMaterial();
  fitStreetGrades();
  indexCampusRoads();
  buildTeaching(B);
  buildAcademic(B);
  return {B,walker,pressed,passable,floorAt,travelSteps,stop,doorByStop,trees:treeList,
          forcedLOD,terrain,groundPaint,inPoly,ticks,scene,signs,triBatches,batches,MM};
`,Object.keys(env))(...Object.values(env));
const {B,walker,pressed,passable,floorAt,travelSteps,stop,doorByStop,trees}=game;
assert.equal(game.forcedLOD,0,'二馆枝条影响了其他街区的绘制距离');
const blooms=game.scene.children.filter(o=>o.name==='二馆 · 白玉兰');
const close=trees.filter(t=>t.type==='magnolia'&&t.x>-184&&t.x<-74&&t.z>-157&&t.z<-151);
assert.equal(close.length,2);
assert.equal(blooms.length,close.length);
for(const {x,z} of close){
 assert(!passable(x,z),'行人穿入玉兰树干');
 const update=(season,indoor='',offset=0)=>{
  for(const tick of game.ticks)tick(0,0,{x,z:z+offset,season,indoor});
  return blooms.filter(mesh=>mesh.visible);
 };
 const [flower]=update(0);
 assert(flower,'春季玉兰缺花');
 const pos=flower.geometry.attributes.position;
 for(let i=0;i<pos.count;i++){
  assert(Math.hypot(pos.getX(i)-x,pos.getZ(i)-z)<4,'花枝远离树干');
  assert(pos.getY(i)>game.terrain(x,z)+2,'低枝侵入行人视野');
 }
 for(const season of [1,2,3])assert.equal(update(season).length,0,'花期错误');
 assert.equal(update(0,'class').length,0);
 assert.equal(update(0,'',90).length,0);
 assert.equal(update(0).length,1,'回到树下应重新绘制近处花朵');
}
// The first trees stand closer to the building than the regular planting
// rhythm suggests. Test actual trunks against the final ground paint.
const row=trees.filter(t=>t.z>-146&&t.z<-129&&t.x>-154&&t.x<-107&&
 game.groundPaint.some(o=>o.type==='pinkwalk'&&game.inPoly(t.x,t.z,o.p)));
assert.equal(row.length,9);
for(const {x,z} of row){
 const cover=game.groundPaint.filter(o=>!o.w&&game.inPoly(x,z,o.p));
 assert.equal(cover.at(-1)?.type,'treewell','铺地覆盖树根');
 assert(cover.some(o=>o.type==='lawn'),'树池错位');
}
const parking=B.courtCars.filter(({frame:p})=>p.x>-145&&p.x<-137&&p.z<-130&&p.z>-148);
assert(parking.length&&parking.every(({frame:p})=>!passable(p.x,p.z)),'二馆西侧停车带碰撞体缺失');
const routes=[];
for(const [id,x,z,bearing,dx,y] of [
 ['one',-47.6,-69.8,.0075,3.227,.68],
 ['two',-129,-157.4,.01,9.94/3,.74]
]){
 const f=B.frame(x,z,bearing,B.g(x,z));
 const school=stop(id),door=doorByStop(school);
 assert(door&&passable(door.x,door.z)&&door.id==='class');
 const local=p=>p.map(([u,v])=>f.pt(u,v));
 function route(name,points,arrive=true){
  routes.push({name:school.name+name,points:local(points),door:arrive?door:null})
 }
 for(const d of [-dx,0,dx]) {
  route('正门 '+d.toFixed(2),[[d,21],[d,2.71]]);
  // Confirm each of the three doorways has all five steps throughout
  // the usable width. A truncated step or a misplaced bollard must fail.
  for(const offset of [-.58,0,.58]){
   let steps=0,h=f.floor(d+offset,8);
   for(let v=8;v>2.62;v-=.053){
    const now=f.floor(d+offset,v),rise=now-h;
    assert(f.free(d+offset,v,.32),school.name+' 台阶受阻');
    assert(rise>=-.001&&rise<=.181,school.name+' 台阶高度异常');
    if(rise>.1)steps++;
    h=now;
   }
   assert.equal(steps,5);
   assert(Math.abs(h-y)<.001);
  }
 }
 routes.push({name:school.name+'地图起点',door,points:[[school.x,school.z],...local([[0,10],[0,2.74]])]});
 if(id==='one'){
  // The visible stones and the height sampler must agree. Catch missing
  // or overlapping treads even when the collision strips still work.
  const treadArea=new Map();
  for(const q of game.triBatches.values())for(let i=0;i<q.indexCount;i+=3){
   if(q.c[4*q.idx[i]+3]!==game.MM.walkStone)continue;
   const points=[0,1,2].map(j=>{
    const n=3*q.idx[i+j],u=q.p[n]-x,v=q.p[n+2]-z;
    return [u*f.c-v*f.s,q.p[n+1]-f.y,u*f.s+v*f.c];
   });
   if(!points.every(([u,,v])=>Math.abs(u)<7.3&&v>1.32&&v<5.96))continue;
   const [[a,h,b],[c,k,d],[e,m,g]]=points;
   const area=Math.abs((c-a)*(g-b)-(e-a)*(d-b))/2;
   assert(Math.abs(h-k)<.001&&Math.abs(h-m)<.001,'一馆石阶倾斜');
   assert(Math.abs(h-f.floor((a+c+e)/3,(b+d+g)/3))<.001,'一馆踏面与落脚高度不同');
   const level=Math.round(h*1000);
   treadArea.set(level,(treadArea.get(level)||0)+area);
  }
  assert.equal(treadArea.size,5,'一馆平台及四道窄踏面');
  for(const [level,area] of treadArea){
   const expected=(14.56-.72)*((level===680?2.62:.4)-.098);
   assert(Math.abs(area-expected)<.01,'一馆踏面缺口或重叠');
  }
  for(const [label,u] of [['第一教学馆',-4.8865],['A1区08',4.8865]]){
   const [sx,sz]=f.pt(u,2.281);
   assert(game.signs.some(p=>p.text===label&&Math.hypot(p.x-sx,p.z-sz)<.08),label+' 门牌错位');
  }
  const avenue=trees.filter(t=>t.z>z+11&&t.z<z+31&&Math.abs(t.x-x)<17&&
   game.groundPaint.some(o=>o.type==='pinkwalk'&&game.inPoly(t.x,t.z,o.p)));
  assert.equal(avenue.length,8,'一馆门前行道树');
  for(const t of avenue){
   const cover=game.groundPaint.filter(o=>!o.w&&game.inPoly(t.x,t.z,o.p));
   assert.equal(cover.at(-1)?.type,'treewell','一馆砖带压住树根');
  }
  // Turn in from Shangshu Road, passing the staggered pair of trees
  // and the ends of the parking row before crossing the forecourt.
  for(const side of [-1,1]){
   const lane=side<0?-18.8:16.38;
   for(const offset of [-.46,.46]){
    const u=lane+offset;
    route('树下转入 '+u,[[u,30.75],[u,8.36],[side*dx,8.36],[side*dx,2.71]]);
   }
   route('廊前横穿 '+side,[[side*34,8.19],[0,8.19],[0,2.71]]);
   route('平台横穿 '+side,[[side*dx,10],[side*dx,3.61],[-side*dx,3.61],[-side*dx,2.71]]);
  }
  route('东坡道',[[19.36,8.19],[19.36,2.76],[7.78,2.76],[6.96,3.48],[dx,3.48],[dx,2.71]]);
  continue;
 }
 // Inspect the actual transformed south elevation of the second hall.
 // Count front stones independently of their returns into the recesses.
 const inWing=(u,v)=>Math.abs(u)>10.77&&Math.abs(u)<50.24&&v>.08&&v<.59;
 const relative=(u,h,v)=>[(u-x)*f.c-(v-z)*f.s,h-f.y,(u-x)*f.s+(v-z)*f.c];
 let facing=0,area=0,slopes=0,open=0;
 const cols=new Set();
 for(const q of game.triBatches.values())for(let i=0;i<q.indexCount;i+=3){
  const material=q.c[q.idx[i]*4+3];
  if(![game.MM.ashlar,game.MM.granite,game.MM.glass].includes(material))continue;
  const indices=q.idx.subarray(i,i+3),p=Array.from(indices,n=>relative(...q.p.subarray(n*3,n*3+3)));
  if(!p.every(([u,,v])=>inWing(u,v)))continue;
  const [[u,h,a],[r,k,b],[t,m,c]]=p;
  const low=Math.min(a,b,c),high=Math.max(a,b,c);
  if(material===game.MM.ashlar&&Math.abs(low-.511)<.0001){
   const uv=Array.from(indices,n=>q.uv[n*2]);
   assert(Math.min(...uv)===0&&Math.max(...uv)===1,'二馆壁柱分缝穿过整块石面');
   cols.add(Math.round(Math.min(u,r,t)*1000));
   area+=Math.abs((r-u)*(m-h)-(t-u)*(k-h))/2;
   facing++;
  }
  if(material===game.MM.granite&&Math.abs(low-.089)<.0001&&Math.abs(high-.558)<.0001){
   const yAt=v=>p.find(pt=>pt[2]===v)[1];
   assert(Math.abs(yAt(low)-yAt(high)-.048)<.0001,'二馆窗台反坡');
   slopes++;
  }
  if(material===game.MM.glass&&high-low>.05){
   assert(low>.17&&high<.48,'二馆窗扇穿出壁柱');
   open++;
  }
 }
 const pitch=(109.8/2-10.78-4.67)/17;
 assert.equal(cols.size,36);
 assert.equal(facing,36*24*2);
 assert(Math.abs(area-34*(pitch*.465-.107)*(3.94*4+.34-.63-.189))<.01,'二馆石面重叠或缺缝');
 assert.equal(slopes,2*17*4*2,'二馆窗台数量');
 assert(open>0&&open%2===0,'二馆缺少半开的窗扇');
 // The lever bases on both moving and fixed leaves must touch a stile.
 // Use the local axes of the built instances, including the hinge angle.
 const plates=[],stiles=[];
 for(const batch of game.batches.values()){
  if(batch.kind!=='b')continue;
  const a=batch.m;
  for(let i=0;i<a.length;i+=16){
   const [u,,v]=relative(a[i+12],a[i+13],a[i+14]);
   if(!inWing(u,v))continue;
   const w=Math.hypot(a[i],a[i+2]),h=a[i+5],d=Math.hypot(a[i+8],a[i+10]);
   const part={x:a[i+12],y:a[i+13],z:a[i+14],c:a[i]/w,s:-a[i+2]/w,w,h,d};
   if(Math.abs(w-.035)<.0001&&Math.abs(h-.136)<.0001)plates.push(part);
   if(Math.abs(w-.05)<.0001&&Math.abs(h-.991)<.0001)stiles.push(part);
  }
 }
 assert.equal(plates.length,136);assert.equal(stiles.length,plates.length);
 for(const p of plates){
  assert(stiles.some(r=>{
   const dx=p.x-r.x,dz=p.z-r.z,depth=dx*r.s+dz*r.c;
   return Math.abs(dx*r.c-dz*r.s)<(r.w-p.w)/2&&Math.abs(p.y-r.y)<(r.h-p.h)/2&&
     depth>r.d/2&&depth<(r.d+p.d)/2&&p.c*r.c+p.s*r.s>.9999;
  }),'二馆窗把手悬空或脱离开启扇');
 }
 console.log('二馆壁柱',cols.size,'道，坡窗台',slopes/2,'组，微启窗扇',open/2,'扇，把手',plates.length,'个。');
 for(const dir of [-1,1]){
  assert(!f.free(dir*31,5.4),'路灯杆可穿过');
  assert(!f.free(dir*24.8,6.69),'座椅间的桌子可穿过');
  assert(!f.free(dir*35.1,.423),'行人进入了窗台下方');
  for(const v of [8.16,9.43]){
   route('玉兰树下 '+dir+' / '+v,[[dir*51.6,v],[dir*dx,v],[dir*dx,2.71]]);
  }
  route('展品 '+dir,[[dir*dx,13],[dir*dx,3.53],[dir*4.72,3.53]],false);
  route('沿窗下转入正门 '+dir,[[dir*49.13,1.63],[dir*19.82,1.63],[dir*19.82,8.93],
    [dir*dx,8.93],[dir*dx,2.71]]);
 }
 route('初阳路斑马线',[[-.53,41.2],[-.32,31],[0,13],[0,2.71]]);
 route('西侧车位边',[[-19.93,28.94],[-19.93,9.39],[-dx,9.39],[-dx,2.73]]);
 route('东侧树列',[[16.62,28.86],[16.62,8.83],[dx,8.83],[dx,2.73]]);
 route('东坡道',[[19.72,8.1],[19.72,2.73],[7.53,2.73],[7.35,3.52],[dx,3.52],[dx,2.7]]);
}
// 综一. Project the installed outer glazing onto the four original
// OSM cuts. Z increases from the guard towards the public lawn.
{
 const plan=B.data.buildings.find(o=>o.id===631277947).p;
 const base=B.g(-136,-349.2),wall=game.scene.children.find(o=>o.name==='综一 · 折角窗外玻璃');
 assert(wall?.material.transparent&&!wall.material.depthWrite,'综一外窗挡住窗内护栏');
 const glass=wall.geometry.attributes.position;
 let panes=0,ajar=0,bars=0;
 for(const i of [27,29,57,59]){
  const [x,z]=plan[i],[u,v]=plan[i+1],w=Math.hypot(u-x,v-z);
  const f=B.frame((x+u)/2,(z+v)/2,-Math.atan2(v-z,u-x),base);
  const toLocal=(a,h,b)=>[(a-f.x)*f.c-(b-f.z)*f.s,h-f.y,(a-f.x)*f.s+(b-f.z)*f.c];
  const count=[0,0,0,0],lines=new Set();
  let open=0;
  for(let n=0;n<glass.count;n+=4){
   const p=[n,n+1,n+2,n+3].map(j=>toLocal(glass.getX(j),glass.getY(j),glass.getZ(j)));
   if(!p.every(([a,,b])=>Math.abs(a)<w/2&&b>0&&b<.48))continue;
   const [[l,y,d],[r,,e],[,h,t],[,,s]]=p;
   const k=Math.floor((y-.84)/3.94);
   assert(k>=0&&k<4&&r>l&&h>y&&h<.84+3.94*k+3.16,'综一玻璃跨层或反面朝外');
   assert(Math.abs(t-.177)<.001&&Math.abs(s-t)<.001&&Math.abs(e-d)<.001,'综一窗顶脱离铰链');
   if(d-t>.01){
    assert(k===1&&Math.abs(Math.hypot(d-t,h-y)-.928)<.001,'开窗伸长或侵入首层步道');
    open++;
   }
   count[k]++;panes++;
  }
  assert(count.every(n=>n>=10)&&open===2,'综一角窗缺片 '+i);
  ajar+=open;
  for(const q of game.triBatches.values())for(let n=0;n<q.count;n++){
   const start=4*n;
   if(q.c[start+3]!==game.MM.metal||q.c[start]!==179||q.c[start+1]!==194||q.c[start+2]!==193)continue;
   const [a,h,b]=toLocal(...q.p.subarray(n*3,n*3+3));
   if(Math.abs(a)>w/2||Math.abs(b)>.4)continue;
   assert(b>.074&&b<.11,'综一护栏穿过外玻璃');
   if(Math.abs(b-.076)<.001)lines.add(Math.round(h*1000));
  }
  assert.equal(lines.size,16,'每层应有一条扶手和三根横杆');
  bars+=lines.size;
  for(const s of [-1,1])assert(!f.free(s*(w/2-.22),.449,.003),'角窗侧柱缺少碰撞');
  for(const d of [.434,1.23]){
   const points=[-.316,0,.316].map(t=>f.pt(w*t,d));
   routes.push({name:'综一斜窗 '+i+' / '+d,points});
  }
 }
 assert.equal(panes*4,glass.count,'综一玻璃偏离原有四段角窗');
 const f=B.frame(-136,-349.2,.015),door=doorByStop(stop('z1'));
 routes.push({name:'综一穿廊入门',door,points:[f.pt(.278,9),f.pt(.278,.12),[door.x,door.z]]});
 console.log('综一外玻璃',panes,'片，二层开启扇',ajar,'片，窗内横杆',bars,'道。');
}
let runs=0,total=0,maxDelta=0;
for(const {name,points,door} of routes)for(const hz of [30,60])for(const dir of [1,-1]){
 const route=dir===1?points:points.slice().reverse();
 const [x,z]=route[0],floor=floorAt(x,z);
 assert(passable(x,z),name+' 起点受阻');
 Object.assign(walker,{x,z,y:floor,floor,vx:0,vz:0,vy:0,jump:0,bike:false,fly:false,grounded:true});
 pressed.clear();pressed.add('KeyW');
 let frames=0;
 for(const [tx,tz] of route.slice(1)){
  while(Math.hypot(tx-walker.x,tz-walker.z)>.18){
   const {x:a,z:b,floor:h}=walker;
   walker.yaw=Math.atan2(tx-a,b-tz);travelSteps(1/hz);
   total+=Math.hypot(walker.x-a,walker.z-b);
   maxDelta=Math.max(maxDelta,Math.abs(walker.floor-h));
   assert(++frames<22*hz,name+' 受阻于 '+a.toFixed(2)+', '+b.toFixed(2));
   assert(Math.abs(walker.floor-h)<.181,name+' 台阶跨级');
  }
 }
 if(door&&dir>0)assert(Math.hypot(walker.x-door.x,walker.z-door.z)<door.r,name+' 未进入门口交互范围');
 runs++;
}
console.log(routes.length+' 条路线，往返 '+runs+' 次，累计 '+total.toFixed(1)+' 米，最大每帧高差 '+maxDelta.toFixed(3)+' 米。');
