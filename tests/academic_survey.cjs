'use strict';
// node tests/academic_survey.cjs
// Check the photographic changes against assembled positions. No renderer,
// test-only navigation, external imagery or moving traffic is needed.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const env={
  THREE:require('../assets/three.min.js'),WORLD:JSON.parse(read('assets/world.json')),
  atob:v=>Buffer.from(v,'base64').toString('latin1'),
  profile:{walked:0,cycled:0,pace:4.9},elapsed:0,indoor:'',guards:[],
  navigator:{maxTouchPoints:0},matchMedia:()=>({matches:false})
};
const source=['core','grading','maincourt','teaching','academic','content','mobility','cycling','player']
  .map(file=>read('src/'+file+'.js')).join('\n');
const game=vm.compileFunction(source+`
  const solidMat=new T.MeshBasicMaterial();
  fitStreetGrades();
  indexCampusRoads();
  buildTeaching(B);
  const info=world.buildings.find(b=>b.id===1381605733),ungraded=heights.slice();
  academicBuilding(B,info,bounds(info.p));
  const gallery=world.buildings.find(b=>b.id===1381605725);
  academicBuilding(B,gallery,bounds(gallery.p));
  buildAcademic(B);
  return {B,info,gallery,treeList,inPoly,passable,terrain,flightFloor,floorAt,walker,travelSteps,pressed,ticks,scene,
    benchSpots,groundPaint,heights,ungraded,dem,forcedLOD,stop,doorByStop};
`,Object.keys(env))(...Object.values(env));

const {B,terrain,flightFloor,passable,floorAt,scene,ticks,walker,travelSteps,pressed}=game;
assert.equal(game.forcedLOD,0);
const site=(x,z,a=0)=>B.frame(x,z,a,terrain(x,z));
const two=site(-129,-157.4,.01),lab=site(-103,-236,.034);
const pump=site(-32.32,-102.45),terrace=site(-37.269,-107.81);
const haiyu=site(.25,-157.35,.02206);
const routes=[];
const pathAt=(name,f,points)=>routes.push({name,points:points.map(p=>f.pt(...p))});

// Only the middle pair of red doors opens. The second line of glazing
// closes the shallow vestibule without taking away its level floor.
const one=site(-47.6,-69.8,.0075),entry=one.frame(0,1.33);
assert(entry.free(0,-.546,.32)&&Math.abs(entry.floor(0,-.546)-.68)<1e-5);
assert(!entry.free(0,-1.068,.1),'一馆内门无碰撞');
for(const side of [-1,1]){
  assert(!entry.free(side*3.227,.159,.1),'一馆边门未关');
  assert(!one.free(side*8.24,1.971,.1),'一馆窄窗墙未凸出');
  assert(!one.free(side*9.85,5,.1),'一馆台阶旁花槽无碰撞');
  const cars=B.courtCars.filter(({frame:f})=>side*(f.x-one.x)>6&&side*(f.x-one.x)<12&&
    f.z-one.z>10&&f.z-one.z<28);
  assert(cars.length&&cars.every(({frame:f})=>!f.free(0,0,.1)),'一馆两侧停车带 '+side);
}
pathAt('一馆中间门',entry,[[0,25],[0,-.546]]);

// Measure the actual floor between the two ends, including the rotated
// approaches. A staircase made of narrow strips would fail this test.
const {info,gallery}=game;
const south=B.frame(...info.door,info.face).frame(-1.948,-4.856);
const art=B.frame(...gallery.door,gallery.face).frame(0,-5.074);
for(const [name,f,x,start,end] of [
  ['一馆',entry.frame(7.28,1.642,Math.PI/2),0,2.041,2.041+.68*12.33],
  ['二馆',two.frame(6.625,2.925,Math.PI/2),0,2.041,2.041+.74*12.33],
  ['海宇楼',south,7.208,3.014,10.534],
  ['建筑艺术馆',art,3.147,2.339,10.721]
]){
  const high=f.floor(x,start-.1),low=f.g(x,end)+((f===art||f===south) ? .023 : 0);
  assert(high>low+.3,name+' 坡道落差');
  for(let i=1;i<100;i++){
    const z=start+(end-start)*i/100;
    assert(Math.abs(f.floor(x,z)-(high+(low-high)*i/100))<.0001,name+' 坡道不连续 '+z);
  }
  pathAt(name+' 坡道',f,[[x,end+.72],[x,start-.7]]);
}
pathAt('建筑艺术馆正阶',art,[[0,18.4],[0,1.154]]);
pathAt('建筑艺术馆石球内侧',art,[[-12.8,13.4],[12.8,13.4]]);
for(const x of [-12.927,-10.654,-8.381,-6.108,6.056,8.329,10.602,12.875])
  assert(!art.free(x,5.074+11.082-.032*x,.1),'建筑艺术馆石球无碰撞 '+x);
const trees=game.treeList.filter(t=>t.x>-201&&t.x< -169&&t.z>-216&&t.z< -212);
assert.equal(trees.length,4);
for(const {x,z} of trees)
  assert.equal(game.groundPaint.filter(o=>!o.w&&game.inPoly(x,z,o.p)).at(-1)?.type,'treewell');
const pane=scene.children.find(o=>o.name==='海宇楼 · 两处钢架玻璃雨棚');
assert(pane&&pane.material.transparent&&!pane.material.depthWrite&&pane.material.forceSinglePass);
assert.equal(pane.geometry.index.count,2*8*6,'两处雨棚各八块单层玻璃');

// The centre recess must be deep enough to stand inside it on the
// landing. The two projecting cheeks and northern returns are solid.
for(const s of [-1,1]){
  assert(!two.free(8*s,1.4,.1),'二馆侧墙未凸出');
  assert(!two.free(9*s,-19.6,.12),'二馆北翼转角漏碰撞');
  assert(!two.free(9*s,5.091,.12),'二馆石槽漏碰撞');
  assert(two.free(3.313*s,.934,.32),'二馆门面未退后');
  pathAt('二馆门内侧平台 '+s,two,[[3.313*s,4.3],[3.313*s,.934]]);
}
assert(two.free(0,.934,.32)&&Math.abs(two.floor(0,.934)-.74)<1e-4);
assert(!pump.free(0,0)&&!pump.free(-2.398,1.043,.05),'泵房或弯管漏碰撞');
assert(flightFloor(pump.x,pump.z)>=pump.y+4.55,'飞行穿过泵房');
assert(!B.free(-19.176,-96.476,.1),'快递柜漏碰撞');
for(const off of [-.43,0,.43]){
  pathAt('一馆北台阶 '+off,terrace,[[off,7.52],[off,-7.024]]);
  const y=Array.from({length:5},(_,j)=>terrace.floor(off,.1745-j*.349));
  assert(y.every((v,i)=>Math.abs(v-[.016,.137,.274,.411,.548][i])<.001),'泵房四级踏步');
}
pathAt('泵房东侧',pump,[[2.631,7.14],[2.631,-3.458],[-4.949,-3.458],[-4.949,-11.231]]);
pathAt('一馆北侧快递柜前',pump,[[-5.461,3.663],[18.69,3.663]]);
// Whole sprays change from green to red. The fixed runners and building
// remain in the static batches and the leaf draw disappears in winter.
const ivy=scene.children.find(m=>m.name==='一馆北 · 五叶地锦');
assert(ivy,'泵房爬藤未生成');
function ivyAt(season,x=pump.x,indoor=''){
  const ctx={x,z:pump.z+4,season,indoor};
  for(const tick of ticks)tick(0,0,ctx);
  const a=ivy.geometry.attributes.finish.array;
  let red=0,green=0;
  for(let i=0;i<a.length;i+=4){red+=a[i];green+=a[i+1]}
  return {visible:ivy.visible,red,green,n:ivy.geometry.drawRange.count};
}
const summer=ivyAt(1),autumn=ivyAt(2);
assert(summer.visible&&summer.green>summer.red&&summer.n>0&&summer.n%30===0);
assert(autumn.visible&&autumn.red>autumn.green&&autumn.n===summer.n);
assert(!ivyAt(3).visible&&!ivyAt(0,pump.x+104).visible&&!ivyAt(2,pump.x,'class').visible);
assert.deepEqual(ivyAt(1),summer,'季节切换后藤叶未复原');

// Preserve the lab portal coordinate used by the map and the existing
// mechanics activities. Exercise both the main stair and east return.
const door=game.doorByStop(game.stop('lab'));
assert.equal(door.id,'lab');
assert(Math.hypot(door.x+90.82,door.z+234.46)<.03,'力学系楼实验室入口偏移');
for(const u of [11.532,12.12,12.707])pathAt('力学系楼正门 '+u,lab,[[u,16.401],[u,1.56]]);
pathAt('力学系楼东侧通廊',lab,[[25.16,-6.063],[25.16,1.937],[12.12,1.937]]);
pathAt('力学系楼树池间',lab,[[-23.42,7.591],[-1.728,7.591]]);
for(const x of [-19.73,-6.713])assert(!lab.free(x,11.98),'松树木座凳漏碰撞');
const seats=game.benchSpots.filter(p=>Math.hypot(p.x+116,p.z+224)<4);
assert.equal(seats.length,2,'力学系楼休息区长椅');
for(const seat of seats){
  const x=seat.x+.831*Math.sin(seat.a),z=seat.z+.831*Math.cos(seat.a);
  assert(passable(x,z,.32),'长椅前方受阻');
}

// No survey correction may touch Chuyang Road, the entrances, or any
// other district. All parking pads must agree with the terrain.
let nodes=0;
const {heights,ungraded,dem}=game;
for(let i=0;i<heights.length;i++){
  if(heights[i]===ungraded[i])continue;
  const x=dem.x0+(i%dem.nx)*dem.step,z=dem.z0+Math.floor(i/dem.nx)*dem.step;
  assert(x>=-32&&x<=0&&(z===-132||z===-140),'地形调整越出停车区');
  assert(Math.abs(heights[i]-ungraded[i])<=25,'停车坪调整幅度异常');
  nodes++;
}
assert(nodes>0,'海宇楼停车区未整坡');
const walks=game.groundPaint.filter(g=>g.type==='pinkwalk'&&g.w>4.4&&g.p.length===2&&
  g.p.every(([x,z])=>x>=-134&&x<17&&z<-126&&z>-134));
assert.equal(walks.length,2,'初阳路北侧两段步道未接通');
const cars=B.courtCars.map(c=>c.frame).filter(f=>f.x>-35&&f.x<0&&f.z>-139&&f.z<-131);
assert(cars.length>=4,'海宇南步道旁停车列缺失');
for(const car of cars){
  assert(!car.free(0,0,.1));
  for(const s of [-1,1])for(const t of [-1,1])
    assert(Math.abs(car.g(s*.905,t*2.21))<.105,'停车横坡导致车轮离地');
}
pathAt('海宇步道旁',haiyu,[[-36.034,26.871],[.316,26.871]]);
pathAt('海宇楼南门',haiyu,[[17.69,26.12],[17.69,1.989]]);
pathAt('二馆林下',B,[[-69.6,-128.89],[-111.44,-128.504]]);
const grass=site(-114.523,-130.211,1.582);
for(const v of [8.91,21.867])for(const d of [-.391,.391])
  pathAt('二馆草地横穿 '+v,grass,[[-.83,v+d],[18.34,v+d]]);

let checks=0,runs=0,distance=0,delta=0;
for(const {name,points} of routes){
  for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[u,v]=points[i],n=Math.ceil(Math.hypot(u-x,v-z)/.045);
    let prev=floorAt(x,z);
    for(let k=0;k<=n;k++){
      const a=x+(u-x)*k/n,b=z+(v-z)*k/n,h=floorAt(a,b);
      assert(passable(a,b,.32),name+' 遇阻 '+[a,b]);
      assert(Math.abs(h-prev)<.181,name+' 单步高差 '+[a,b,h-prev]);
      prev=h;checks++;
    }
  }
  for(const hz of [30,60])for(const dir of [-1,1]){
    const route=dir>0?points:points.slice().reverse();
    const [x,z]=route[0],floor=floorAt(x,z);
    Object.assign(walker,{x,z,y:floor,floor,vx:0,vz:0,vy:0,jump:0,bike:false,fly:false,grounded:true});
    pressed.clear();pressed.add('KeyW');
    for(const [tx,tz] of route.slice(1)){
      let frames=0;
      while(Math.hypot(tx-walker.x,tz-walker.z)>.18){
        const {x:a,z:b,floor:h}=walker;
        walker.yaw=Math.atan2(tx-a,b-tz);
        travelSteps(1/hz);
        assert(++frames<20*hz,name+' 实走遇阻 '+[a,b]);
        assert(Math.abs(walker.floor-h)<.181,name+' 实走跨级 '+[a,b,walker.floor-h]);
        delta=Math.max(delta,Math.abs(walker.floor-h));
        distance+=Math.hypot(walker.x-a,walker.z-b);
      }
    }
    runs++;
  }
}
console.log({routes:routes.length,checks,runs,distance,delta,terrainNodes:nodes,parked:cars.length});
