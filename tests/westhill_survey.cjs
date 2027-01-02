// Run with node tests/westhill_survey.cjs. Check the rebuilt surfaces and
// move the real controller over them without WebGL, UI or a network session.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const ctx={
  THREE:require('../assets/three.min.js'),WORLD:JSON.parse(read('assets/world.json')),
  profile:{pace:4.9,still:true,walked:0,cycled:0},guards:[],indoor:'',elapsed:0,
  matchMedia:()=>({matches:false}),navigator:{maxTouchPoints:0},
  panelKey:'',soundCue(){},studentDyes:{height:[165]},fovBase:62
};
const modules=['core','content','arrival','grading','fountains','terraces','xishan','dorms','shops',
  'blocks','avenue','extra','sports','lake','west','cycling','player','southroad','westwing','maincourt','mobility'];
const program=modules.map(n=>read('src/'+n+'.js')).join('\n');
const {B,log,six,east,stair,ginkgo,world,passable,floorAt,walker,pressed,travelSteps,lod,signs,triBatches,MM}=Function(
  ...Object.keys(ctx),program+`
  fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
  buildExtra(B);buildSports(B);buildXishan(B);buildLake(B);
  const log=buildDorms(B);
  buildShops(B);genericCampus(B);westApproach(B);buildTerraces(B);buildAvenue(B);
  return {B,log,six:sixthEntry(B),triBatches,MM,east:eighthEntry(B),stair:eighthCrossing(B),ginkgo:seventhLane(B),
    world,passable,floorAt,walker,pressed,travelSteps,lod:forcedLOD,signs};
`)(...Object.values(ctx));
assert.equal(lod,0);
const hall=i=>log.halls.find(h=>h.i===i);
for(const [i,n] of [[1,7],[3,6],[4,7],[6,6],[7,6],[8,6],[20,6]])
  assert.equal(hall(i).levels,n,i+' 舍层数不符');
const north=world.buildings.find(b=>b.id===543818289).p[2];
const numbers=signs.filter(s=>s.text==='3'&&s.fg==='#bf2330'&&s.x< -400&&s.x> -500);
assert(numbers.length>=2,'三舍北侧与山坡侧都要保留楼号');
for(const plaque of numbers)for(const u of [-.5,0,.5]){
  const y=B.g(plaque.x+u*plaque.w*Math.cos(plaque.a),plaque.z-u*plaque.w*Math.sin(plaque.a));
  assert(plaque.y-plaque.h*.5>y,'三舍楼号被坡面掩埋');
}
assert(Math.abs(hall(3).base-B.g(...north))<.42,'三舍北侧不能有高出地面数米的假地下室');
const west=log.gates.find(g=>g.i===3).wall;
assert(Math.abs(hall(3).base+3.12-B.g(...west)-.382)<.01,'三舍西入口没有接到上一层');
const face=world.buildings.find(b=>b.id===543818286),door=log.gates.find(g=>g.i===8);
assert.equal(log.gates.filter(g=>g.i===8).length,1,'八舍只应有一个地图主入口');
assert(Math.sin(face.face)>.96&&Math.hypot(face.door[0]-door.x,face.door[1]-door.z)<.01);
const [a,b]=face.p.slice(6,8);
assert(Math.hypot(east.x-(a[0]+b[0])/2,east.z-(a[1]+b[1])/2)<.01,'门厅必须对齐八舍东侧凸出部分');
assert(Math.abs(east.floor(0,.85)-hall(8).base)<.004);
assert(passable(...face.door,.53));
const yard=log.outdoor.find(t=>t.name==='8舍 · dry').p;
assert(yard[0]<face.door[0]-10&&yard[0]>ginkgo.x+8,'共用晾晒区应在八舍西侧');
let profiles=0,journeys=0,peak=0;
function check(f,x,start,end,expected){
  let y=f.floor(x,start),count=0;
  for(let z=start+.025;z<=end;z+=.025){
    assert(f.free(x,z,.276),'步道被挡住 '+f.pt(x,z));
    const h=f.floor(x,z),change=y-h;
    assert(change<.172&&change>-.106,'高差异常 '+f.pt(x,z)+' '+change);
    peak=Math.max(peak,Math.abs(change));
    if(change>.067)count++;
    y=h;
  }
  if(expected!==undefined)assert.equal(count,expected,'台阶被横坡遮蔽 '+f.pt(x,start));
  profiles++;
}
function follow(a,b,bike=false){
  for(const [start,end] of [[a,b],[b,a]])for(const hz of [30,60]){
    const [x,z]=start,[u,v]=end,y=floorAt(x,z);
    Object.assign(walker,{x,y,z,floor:y,bike,vy:0,vx:0,vz:0,speed:0,jump:0,grounded:true});
    pressed.clear();pressed.add('KeyW');
    for(let frame=0;Math.hypot(walker.x-u,walker.z-v)>(bike?.64:.24);frame++){
      assert(frame<30*hz,'实走中断 '+[walker.x,walker.z]);
      walker.yaw=Math.atan2(u-walker.x,walker.z-v);
      travelSteps(1/hz);
    }
    journeys++;
  }
}
const sixth=world.buildings.find(b=>b.id===543818284);
const gates=log.gates.filter(g=>g.i===6);
assert.equal(gates.length,1,'六舍地图地址重复');
assert(Math.hypot(...gates[0].wall.map((v,i)=>v-(sixth.p[2][i]+sixth.p[3][i])/2))<.01);
assert(Math.cos(sixth.face)>.98&&Math.hypot(sixth.door[0]-gates[0].x,sixth.door[1]-gates[0].z)<.01);
assert(passable(...sixth.door,.53)&&!six.free(0,.171,.075));
for(const side of [-1,1])assert(!six.free(side*2.674,2.1,.04),'六舍门框漏碰撞');
for(const x of [-1.97,-.92,0,.92,1.97]){
  check(six,x,.842,11.38,3);
  follow(six.pt(x,.842),six.pt(x,11.38));
}
const old=B.frame(-416.6181,-99.0382,1.670561);
assert(old.floor(0,.832)-old.g(0,.832)>.25,'六舍原长边入口的平台丢失');
check(old,0,.832,5.12);
follow(old.pt(0,.832),old.pt(0,5.12));
// Count projected area on the front of all five guards. A separate
// disk over an uncut backing would paint the same area twice.
let coverage=0;
for(const batch of triBatches.values()){
  const {c,p,idx,indexCount}=batch;
  const point=k=>{
    const i=idx[k]*3,x=p[i]-six.x,z=p[i+2]-six.z;
    return [x*six.c-z*six.s,p[i+1],x*six.s+z*six.c];
  };
  for(let k=0;k<indexCount;k+=3){
    if(c[idx[k]*4+3]!==MM.flat)continue;
    const pts=[point(k),point(k+1),point(k+2)];
    if(!pts.every(([x,y,z])=>Math.abs(x)<1.4&&y>17.4&&Math.abs(z-1.534)<.001))continue;
    const [[x,y],[u,v],[s,t]]=pts;
    coverage+=Math.abs((u-x)*(t-y)-(s-x)*(v-y))/2;
  }
}
assert(Math.abs(coverage-5*2.762*.888)<.001,'六舍栏板圆饰有重复面或缺面 '+coverage);
for(const x of [-3.44,-1.83,0,1.83,3.44]){
  check(east,x,.79,5.81,5);
  follow(east.pt(x,.79),east.pt(x,5.81));
}
for(const x of [-1.536,-.81,0,.81,1.536]){
  check(stair,x,-1.05,13.63,28);
  follow(stair.pt(x,-1.05),stair.pt(x,13.63));
}
assert(Math.abs(stair.floor(0,-.81)-stair.floor(0,13.51)-4.604)<.012);
for(const x of [-2.119,2.119])for(const z of [.45,5.89,11.84])
  assert(!stair.free(x,z,.021),'八舍后侧栏杆缺少碰撞');
for(const x of [18.605,20.566,22.5]){
  check(ginkgo,x,3.26,35.61);
  follow(ginkgo.pt(x,3.26),ginkgo.pt(x,35.61));
}
// The entry lane now curves out from the stairwell. Check the whole
// width, including the two joins with the road past the fountain.
const road=world.roads.find(r=>r.id===544369556).p;
for(let i=2;i<=5;i++){
  const [x,z]=road[i-1],[u,v]=road[i];
  const f=B.frame(x,z,Math.atan2(u-x,v-z)),end=Math.hypot(u-x,v-z);
  for(const d of [-1.9,0,1.9]){
    check(f,d,0,end,0);
    follow(f.pt(d,0),f.pt(d,end),true);
  }
}
const clinic=B.frame(-254.45,-35.7,Math.atan2(1.6,28.5));
for(const [x,count] of [[-3.4,1],[-.2,2],[1.83,3],[3.53,4]]){
  check(clinic,x,.775,3.47,count);
  follow(clinic.pt(x,.775),clinic.pt(x,3.47));
}
assert(Math.abs(clinic.floor(-3.88,1.076)-clinic.floor(3.88,1.076))<.003);
const hospital=world.buildings.find(b=>b.id===543818280);
assert(passable(...hospital.door,.351));
assert(Math.abs(floorAt(...hospital.door)-clinic.floor(0,1.076))<.003,'校医院落点应在平台上');
console.log('西山七栋楼层与门址、'+profiles+' 条剖面、'+journeys+
  ' 次双向步行或骑行通过，剖面相邻高差最大 '+(peak*1000).toFixed(1)+' 毫米');
