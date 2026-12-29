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
          forcedLOD,terrain,groundPaint,inPoly,ticks,scene,signs,triBatches,MM};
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
 for(const dir of [-1,1]){
  assert(!f.free(dir*31,5.4),'路灯杆可穿过');
  assert(!f.free(dir*24.8,6.69),'座椅间的桌子可穿过');
  assert(!f.free(dir*35.1,.423),'行人进入了窗台下方');
  for(const v of [8.16,9.43]){
   route('玉兰树下 '+dir+' / '+v,[[dir*51.6,v],[dir*dx,v],[dir*dx,2.71]]);
  }
  route('展品 '+dir,[[dir*dx,13],[dir*dx,3.53],[dir*4.72,3.53]],false);
 }
 route('初阳路斑马线',[[-.53,41.2],[-.32,31],[0,13],[0,2.71]]);
 route('西侧车位边',[[-19.93,28.94],[-19.93,9.39],[-dx,9.39],[-dx,2.73]]);
 route('东侧树列',[[16.62,28.86],[16.62,8.83],[dx,8.83],[dx,2.73]]);
 route('东坡道',[[19.72,8.1],[19.72,2.73],[7.53,2.73],[7.35,3.52],[dx,3.52],[dx,2.7]]);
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
