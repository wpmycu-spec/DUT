/*
 * 只装入西山及路口相关的原项目模型，验证步行、骑行、门口和铁栏接缝。
 * 运行 node tests/xishan.cjs 即可。整校几何和实景渲染另行复查。
 */
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
let eyeY,aimY;
const ctx={
  THREE:require(path.join(root,'assets/three.min.js')),
  WORLD:JSON.parse(read('assets/world.json')),
  atob:s=>Buffer.from(s,'base64').toString('latin1'),
  profile:{cycled:0,walked:0,pace:4.9,still:true},guards:[],indoor:'',elapsed:0,
  matchMedia:()=>({matches:false}),navigator:{maxTouchPoints:0},
  panelKey:'',soundCue(){},studentDyes:{height:[165]},fovBase:62,gaze(x,y,z,tx,ty){eyeY=y;aimY=ty}
};
const source=['core','content','arrival','grading','fountains','terraces','xishan','dorms','shops','blocks','avenue','extra',
  'sports','lake','west','cycling','player','southroad','westwing','maincourt','mobility'].map(k=>read('src/'+k+'.js')).join('\n');
const api=vm.compileFunction(source+`\nreturn ({B,Builder,stop,seventhLane,treeList,terrain,floorAt,passable,interacts,benchSpots,groundPaint,
  batches,inPoly,segD2,getLOD:()=>forcedLOD,fitStreetGrades,adjustXishanTerrain,adjustWestTerrain,indexCampusRoads,
  buildSports,buildExtra,buildXishan,buildLake,buildDorms,buildShops,genericCampus,
  buildTerraces,buildAvenue,westApproach,walker,pressed,travelSteps,hopUp,walkingView,
  sprint:v=>sprintLock=v})`,Object.keys(ctx))(...Object.values(ctx));
const {B,Builder,floorAt,passable,walker,pressed,travelSteps}=api;
api.fitStreetGrades();api.adjustXishanTerrain();api.adjustWestTerrain();api.indexCampusRoads();
// Capture the two rail assemblies before the broader street tests.
const terraceBeam=Builder.prototype.beam,foodBars=[],stoneCaps=[];
Builder.prototype.beam=function(a,b,w,d,c){
  if(c==='#667782'&&Math.abs(this.x+488.947)<.01){
    assert.equal(api.getLOD(),8,'五史堂坡道扶手须在轻量画质保留');
    foodBars.push([this.wp(a),this.wp(b)]);
  }
  if(c==='#b4b09e'&&w===.559&&d===.204){
    assert.equal(api.getLOD(),8,'挡墙压顶须和栏杆一起保留');
    stoneCaps.push([this.wp(a),this.wp(b)]);
  }
  return terraceBeam.apply(this,arguments);
};
for(const build of [api.buildExtra,api.buildSports,api.buildXishan,api.buildLake,api.buildDorms,
  api.buildShops,api.genericCampus])build(B);
Builder.prototype.beam=terraceBeam;

// Endpoints of the actual emitted bars, after every local rotation and slope.
const rail=[],approach=[],original=Builder.prototype.beam;
Builder.prototype.beam=function(a,b,w,d,color,mat){
  if(w===.079&&d===.073&&color==='#34434a'){
    assert.equal(api.getLOD(),8,'围墙横杆不能在轻量画质单独消失');
    rail.push([this.wp(a),this.wp(b)]);
  }
  if(w===.053&&d===.069&&color==='#39474b'){
    assert.equal(api.getLOD(),8,'岗亭旁的横梁需在轻量画质保留');
    approach.push([this.wp(a),this.wp(b)]);
  }
  return original.apply(this,arguments)
};
api.westApproach(B);api.buildTerraces(B);
Builder.prototype.beam=original;api.buildAvenue(B);

// Follow the actual treads north of Hall 8. Subtract only the jump arc so
// the same bound applies while walking, at takeoff and across touchdown.
{
  const start={...walker},bottom=[-351.25,-173.61],top=[-364.06,-174.83];
  for(const hz of [30,60,120])for(const run of [false,true])for(const up of [true,false]){
    const [[x,z],[u,v]]=up?[bottom,top]:[top,bottom],floor=floorAt(x,z);
    Object.assign(walker,start,{x,z,floor,y:floor,yaw:Math.atan2(u-x,z-v),pitch:.096,third:true});
    api.sprint(run);pressed.add('KeyW');
    api.walkingView();
    const eye=eyeY-floor,aim=aimY-floor;
    let last=floor,delta=0,peak=0,landings=0,treads=0;
    for(let i=0;i<2*hz;i++){
      if(i===Math.round(.25*hz)||i===Math.round(1.1*hz))api.hopUp();
      const previous=walker.floor,air=!walker.grounded;
      travelSteps(1/hz);
      if(air&&walker.grounded){landings++;assert.equal(walker.y,walker.floor)}
      if(air&&Math.abs(previous-walker.floor)>.09)treads++;
      assert(api.walkingView(),'楼梯上第三人称镜头意外收回');
      const feet=eyeY-eye,base=feet-walker.jump;
      assert(Math.abs(base-walker.floor)<.3,'镜头未跟上楼梯坡度');
      assert(Math.abs(aimY-aim-feet)<1e-6,'镜头俯仰随台阶变化');
      if(walker.jump>.5)assert(Math.abs(walker.y-feet)<.03,'空中角色与镜头错位');
      walker.third=false;api.walkingView();walker.third=true;
      assert(Math.abs(eyeY-1.663-feet)<1e-6,'第一人称与第三人称高度不同步');
      peak=Math.max(peak,Math.abs(base-last-delta));
      delta=base-last;
      last=base;
    }
    assert(landings===2&&treads>=10,'未连续跳过足够多的台阶');
    assert(peak<1.5/hz,'八舍楼梯镜头突跳 '+JSON.stringify({hz,run,up,peak}));
  }
  pressed.clear();api.sprint(false);Object.assign(walker,start);
}

let last=[-164.06,139.38],length=0;
for(const [[x,y,z],[u,h,v]] of rail){
  assert(Math.hypot(last[0]-x,last[1]-z)<1e-4,'校界护栏转角断开');
  if(last.length===3)assert(Math.abs(last[2]-y)<1e-4,'护栏端头有高差');
  assert(Math.abs(api.terrain(u,v)+1.886-h)<.001,'栏杆未接上地面');
  assert(!passable((u+x)/2,(v+z)/2,.18),'实墙可穿过');
  last=[u,v,h];length+=Math.hypot(u-x,v-z);
}
assert(length>180&&Math.hypot(last[0]+341.7,last[1]-162.391)<.001,'护栏未延伸至西端');
console.log('西南门西侧围栏',rail.length,'跨，连续',length.toFixed(2),'米');
// The gate has a central opening, with three parallel rails on each side.
const posts=[[-96.11,146.916,-131.292,144.014],[-88.315,172.302,-82.914,181.976]];
let i=0,gateLength=0;
for(const [x,z,u,v] of posts){
  let a=x,b=z,levels=[];
  while(Math.hypot(a-u,b-v)>.001){
    assert(i+3<=approach.length,'岗亭栏杆不够长');
    const [,[ex,,ez]]=approach[i];
    for(let j=0;j<3;j++){
      const [[px,y,pz],[qx,h,qz]]=approach[i++];
      assert(Math.hypot(px-a,pz-b)+Math.hypot(qx-ex,qz-ez)<1e-4,'岗亭横杆接缝未对齐');
      if(levels[j]!==undefined)assert(Math.abs(y-levels[j])<1e-4,'岗亭横梁出现高度落差');
      levels[j]=h;
    }
    assert(!passable((a+ex)/2,(b+ez)/2,.141));
    gateLength+=Math.hypot(a-ex,b-ez);
    a=ex;b=ez;
  }
}
assert.equal(i,approach.length);
console.log('岗亭两侧',i/3,'跨，三道横梁首尾相接，总长度',gateLength.toFixed(2),'米');

// A run of rails can be internally continuous yet end short of the kiosk.
// Sample real rendered upright boxes, independently of the collision hull.
function checkJoint(x,z){
  const boxes=[],base=api.terrain(x,z);
  for(const [key,batch] of api.batches){
    if(!key.includes('/b/'))continue;
    const m=batch.m;
    for(let i=0;i<m.length;i+=16){
      const u=m[i+12],v=m[i+14];
      if(Math.hypot(u-x,v-z)>28||Math.abs(m[i+5])<.1||
         Math.abs(m[i+1])+Math.abs(m[i+9])>.0001)continue;
      const w=Math.hypot(m[i],m[i+2]),d=Math.hypot(m[i+8],m[i+10]);
      const pier=Math.hypot(u-x,v-z)<.002&&batch.lod===8&&Math.min(w,d)>.4&&m[i+5]>1.8;
      if(!pier&&(Math.max(w,d)<.59||Math.min(w,d)<.04))continue;
      const outline=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>
        [u+(a*m[i]+b*m[i+8])/2,v+(a*m[i+2]+b*m[i+10])/2]);
      boxes.push({pier,outline,y:m[i+13]-base,h:m[i+5]});
    }
  }
  for(const y of [.76,1.66]){
    const layer=boxes.filter(b=>Math.abs(y-b.y)<b.h/2);
    const post=layer.find(b=>b.pier);
    assert(post,'缺少端柱');
    let area=0;
    for(let i=-30;i<=30;i++)for(let j=-30;j<=30;j++){
      const u=x+i*.01,v=z+j*.01;
      if(api.inPoly(u,v,post.outline)&&layer.some(b=>!b.pier&&api.inPoly(u,v,b.outline)))area++;
    }
    assert(area>50,'端柱到墙面有缺口 '+[x,z,y]);
  }
}
for(const [x,z,u,v] of posts){checkJoint(x,z);checkJoint(u,v)}
checkJoint(-141.22,147.15);
console.log('岗亭、围栏两端和外卖柜末端的五个端柱，在膝上和视线高度均接入实体。');

const road=id=>ctx.WORLD.roads.find(r=>r.id===id).p;
const all=api.interacts.filter(s=>['canteen','five','future','dorm'].includes(s.id));
for(const d of all)assert(passable(d.x,d.z,.31),d.label+' 门口被挡住');
for(const id of ['canteen','five','future','dorm'])assert(all.some(d=>d.id===id));
const mushrooms=api.benchSpots.filter(b=>Math.hypot(b.x+403.37,b.z+201.669)<5);
assert.equal(mushrooms.length,8,'双亭共有八个环凳位');
console.log('西山',all.length,'处可进入的门，蘑菇亭',mushrooms.length,'个座位');

// Actual input integration. Adjust steering only at test waypoints. Never
// correct the current position, teleport over an obstacle or enable flight.
function follow(points,bike,hz,offset=0){
  const path=points.map(([x,z],j)=>{
    const [x0,z0]=points[Math.max(0,j-1)],[x1,z1]=points[Math.min(points.length-1,j+1)];
    const d=Math.hypot(x1-x0,z1-z0);
    return [x+offset*(z1-z0)/d,z-offset*(x1-x0)/d];
  });
  const [x,z]=path[0],floor=floorAt(x,z);
  Object.assign(walker,{x,z,y:floor,floor,bike,vy:0,vx:0,vz:0,speed:0,grounded:true,jump:0});
  pressed.clear();pressed.add('KeyW');
  let frames=0;
  for(let j=1;j<path.length;j++){
    const [u,v]=path[j];
    let stalled=0;
    while(Math.hypot(u-walker.x,v-walker.z)>(bike ? .66 : .26)){
      walker.yaw=Math.atan2(u-walker.x,walker.z-v);
      const {x:a,z:b}=walker;
      travelSteps(1/hz);frames++;
      stalled=Math.hypot(a-walker.x,b-walker.z)<.0001?stalled+1:0;
      assert(stalled<hz&&frames<120*hz,'路线中断于 '+a.toFixed(2)+','+b.toFixed(2));
    }
  }
  return {time:frames/hz,rise:walker.floor-floor};
}
// Use the real walk and bicycle controls in both directions. The two
// off-centre lanes accommodate the scripted students with luggage.
const gate=B.frame(-91.21,159.24,-1.349),walks=[];
for(const x of [-1.9,0,1.9]){
  for(let i=-65;i<=100;i++)assert(gate.free(x,i/10,.57),'门禁通道没有给箱子留余量');
  walks.push([gate.pt(x,10),gate.pt(x,-6.5)]);
}
for(const side of [-1,1]){
  const booth=gate.frame(side*10.91,.05);
  assert(booth.free(-side*2.21,1.981,.33),'岗亭弧面外有隐墙');
  assert(!booth.free(0,-2.29,.002),'岗亭背墙没有碰撞');
  walks.push([[7.59,1.57],[8.655,2.046],[10.31,2.929],[12.397,3.212]].map(([x,z])=>gate.pt(side*x,z)));
  for(const [z,h] of [[1.33,0],[1,.134],[.609,.268],[.36,.402]]){
    assert(gate.free(side*7.662,z,.33),'侧栅前台阶不可达');
    assert(Math.abs(gate.floor(side*7.662,z)-h)<.005,'侧栅前台阶高度异常');
  }
}
for(const path of walks)for(const bike of [false,true])for(const hz of [30,60]){
  follow(path,bike,hz);follow([...path].reverse(),bike,hz);
}
for(const [x,z] of [[-109,163],[-93.69,155.58],[-91.51,164.05]]){
  assert(B.free(x,z,.43),'传送点或迎新人员被遮挡');
}
console.log('西南门三条通道、两处岗亭外弧，步行和骑行双向 40 次。');
// Paint order matters here. The final asphalt patch must not cover the
// island, and the walk between the hedge and the wall must stay open.
function surfaceAt(x,z){
  let surface;
  for(const {p,w,type} of api.groundPaint){
    const hit=w?p.some((b,i)=>i&&api.segD2(x,z,p[i-1],b)<w*w/4):api.inPoly(x,z,p);
    if(hit)surface=type;
  }
  return surface;
}
// Leave the base road visible between the lake stair and Hall 8.
for(const [x,z] of [[-365.72,-174.99],[-371.18,-173.65],[-367.4,-174.7],[-365.66,-173.1],[-370.4,-176.23]]){
  assert.equal(surfaceAt(x,z),undefined,'楼梯铺装延伸至路口 '+[x,z]);
  assert(B.free(x,z,.34),'楼梯口通行受阻');
}
assert.equal(surfaceAt(-369.343,-178.57),'path');
assert.equal(surfaceAt(-363.3,-174.7),'paving');
assert.equal(surfaceAt(-363.3,-172.3),'path');
assert.equal(surfaceAt(-102.911,151.114),'lawn');
for(let i=0;i<=8;i++)assert.equal(surfaceAt(...gate.pt(15+i,5.43-.34*i)),'paving');
const alley=[[-98.432,147.946],[-102.466,148.183],[-109.313,148.51],[-121.216,148.368],[-123.33,148.419]];
for(const bike of [false,true]){
  follow(alley,bike,60);follow([...alley].reverse(),bike,60);
}
console.log('凌水路门前铺装、北花坛和沿栏步道双向通过。');
const locker=B.frame(-136.256,145.582,.305987);
for(let u=-4.75;u<=4.75;u+=.05){
  assert(!locker.free(u,0,.2),'不能穿过存取餐柜');
  for(const d of [-1.18,1.18,-1.82,1.82]){
    const p=locker.pt(u,d);
    assert(locker.free(u,d,.32),'柜前净空 '+p);
    assert.equal(surfaceAt(...p),'paving','柜前铺装 '+p)
  }
}
for(const path of [
  [...alley,[-130.735,146.094],locker.pt(-3.52,1.87)],
  [[-97.44,137.784],[-109.395,138.796],[-120.69,139.918],[-128.2,140.849],[-137.543,143.541]],
  [locker.pt(-4.32,-1.74),locker.pt(4.32,-1.74)],[locker.pt(-4.32,1.74),locker.pt(4.32,1.74)]
]){
  for(const hz of [30,60]){follow(path,false,hz);follow([...path].reverse(),false,hz)}
}
console.log('西南门双面外卖柜、校内校外沿线 16 次实走通过。');

// The north bend now carries the former diagonal shortcut through to Maths.
// Test both sides of the walking line, so sliding along a corner can't hide it.
{
  const f=B.frame(-141.46,146.55,.328),m=api.stop('math');
  checkJoint(-164.06,139.38);
  assert(passable(m.x,m.z,.76)&&!f.free(-12,-21,.1),'数学楼落点或长楼碰撞异常');
  assert.equal(surfaceAt(...f.pt(-2.49,-31.22)),'pinkwalk','修齐路步道被门前铺装截断');
  assert.equal(surfaceAt(...f.pt(-19.16,-22.79)),'paving','长楼墙边便道缺少收边');
  const around=[[-2.771,-30.51],[-2.952,-36.071],[-6.84,-38.081],[-19.63,-38.081],
    [-21.94,-35.662],[-21.94,-21.05]].map(p=>f.pt(...p));
  around.push([-179,136.89],[m.x,m.z]);
  const pickup=[[-137.4,143.9],[-124.087,140.367]];
  const drain=[[-18,-1.35],[-4,-1.35]].map(p=>f.pt(...p));
  for(const [path,width] of [[around,.91],[pickup,.9],[drain,.56]]){
    for(let i=1;i<path.length;i++){
      const [a,b]=path[i-1],[u,v]=path[i];
      for(let j=0;j<=100;j++){
        const x=a+(u-a)*j/100,z=b+(v-b)*j/100;
        assert(passable(x,z,width),'西南门北侧净宽不足 '+[x,z]);
      }
    }
    for(const bike of [false,true])for(const offset of path===drain?[0]:[-.49,.49]){
      follow(path,bike,60,offset);follow([...path].reverse(),bike,60,offset);
    }
  }
  console.log('数学楼北侧转弯、取餐通道和排水带净宽及双向实走通过。');
}

// The old return point is still a usable rear walkway when resuming an
// existing save. A new trip faces the east doorway of Hall 7 from the avenue.
{
  const home=api.stop('xibed'),fall=api.stop('ginkgo'),door=all.find(d=>d.id==='dorm');
  const f=api.seventhLane(B),lane=road(544369559).slice(0,2);
  const across=(x,z)=>(x-f.x)*f.c-(z-f.z)*f.s;
  assert(Math.abs(across(home.x,home.z))<.5&&Math.abs(across(fall.x,fall.z))<.5&&
    Math.abs(across(fall.tx,fall.tz))<.5,'七舍和银杏路落点须在七八舍之间');
  assert(home.tx<door.x&&door.x<home.x&&Math.hypot(home.x-door.x,home.z-door.z)<door.r,'七舍需朝东，门前应可进寝室');
  const trees=api.treeList.filter(t=>t.type==='ginkgo'&&Math.abs(Math.abs(across(t.x,t.z))-3.606)<.01&&
    Math.abs(t.z-f.z)<60);
  assert.equal(trees.length,44,'银杏路需保留两排行道树');
  assert.equal(surfaceAt(home.x,home.z),'asphalt');
  assert.equal(surfaceAt(-360.85,-56.1),'treewell','广场东南角的树池被车道盖住');
  const bikes=B.libraryBikes.map(b=>b.frame).filter(p=>Math.abs(across(p.x,p.z)-6.807)<.22&&Math.abs(p.z-f.z)<60);
  assert.equal(bikes.length,20,'七舍车位缺失');
  for(const p of bikes)for(const z of [-.517,.517]){
    assert(Math.abs(p.g(0,z))<.014,'自行车车轮未接地');
  }
  for(const hz of [30,60]){
    for(const bike of [false,true])for(const d of [-1.53,0,1.53]){
      // On the uphill side the lane ends at the handrail of the stairs.
      // Turn across the landing before reaching it, as the walkers do.
      const roadPath=d>0?[lane[0],f.pt(0,-71.41),f.pt(d,-65.88),f.pt(d,73.09)]:lane;
      const offset=d>0?0:d;
      follow(roadPath,bike,hz,offset);follow([...roadPath].reverse(),bike,hz,-offset);
    }
    for(const points of [
      [[home.x,home.z],[door.x,door.z]],[[-392.64,-99.425],[-388.74,-99.82]],
      [f.pt(-4.751,-58),f.pt(-4.751,58)],[f.pt(4.751,-58),f.pt(4.751,58)],
      [[door.x,door.z],f.pt(6,.04),[-339.138,-104.293]]
    ]){
      follow(points,false,hz);follow([...points].reverse(),false,hz);
    }
  }
  console.log('七舍新旧入口、两侧人行道、八舍坡道、银杏路三线步行与骑行均通过。');
}

const hill=road(33126280);
for(const hz of [30,60])for(const bike of [false,true])for(const offset of [-1.59,0,1.59]){
  const up=follow(hill,bike,hz,offset),down=follow([...hill].reverse(),bike,hz,offset);
  assert(up.rise>21&&up.rise<21.8&&down.rise< -21&&down.rise> -21.8,'主坡高差丢失');
  if(bike)assert(up.time>down.time+5,"上坡骑行未受坡度影响");
  if(!offset&&hz===60)console.log(bike?'骑车':'步行','上坡净升',up.rise.toFixed(2),'米，用时',
    up.time.toFixed(2),'秒，下坡',down.time.toFixed(2),'秒');
}
for(const points of [road(544369560),road(-17).slice(0,2),
  [[-401.081,-214.917],[-403.45,-210.2],[-404.15,-204.08],[-400.45,-197.35],[-396.4,-187.675]]]){
  follow(points,false,60);follow([...points].reverse(),false,60);
}
console.log('主坡双向 24 次，支路、石阶和蘑菇亭双向实走完成。');

// Clearance is shared by the walking and riding controllers. The
// water, both pairs of beds and the viewing seats must stay distinct.
{
  const f=B.frame(-296.94,-90.27,.1546,4.54),arrival=api.stop('qingyun');
  assert(!f.free(0,0,.01)&&!f.free(4.02,0,.01),'圆池碰撞丢失');
  assert(B.free(arrival.x,arrival.z,.65),'地图落点被花木遮挡');
  const ring=Array.from({length:33},(_,i)=>{
    const a=i*Math.PI/16,x=4.72*Math.sin(a),z=4.72*Math.cos(a);
    assert(f.free(x,z,.49),'池沿与花坛间的通路被堵');
    return f.pt(x,z);
  });
  for(let s of [-1,1]){
    assert(!f.free(-2.99,9.085*s)&&!f.free(1.688,8.367*s),'花坛碰撞丢失');
    const [x,z]=f.pt(-9.154,3.678*s);
    const seat=api.benchSpots.find(b=>Math.hypot(b.x-x,b.z-z)<.05);
    assert(seat,'缺少树荫下的观景座椅');
    const v=B.frame(x,z,seat.a,seat.y);
    assert(v.free(0,.91,.41)&&v.free(0,2.31,.46),'座位前方被遮挡');
    assert(Math.hypot(v.pt(0,9.865)[0]-f.x,v.pt(0,9.865)[1]-f.z)<.06,'座椅未面朝水舞');
  }
  for(const bike of [false,true]){
    for(const route of [ring,[[arrival.x,arrival.z],f.pt(7,2),f.pt(4.79,0)],
      [f.pt(-11.91,0),f.pt(-4.73,0)]]){
      follow(route,bike,60);follow([...route].reverse(),bike,60);
    }
  }
  console.log('青云路喷泉环路、两侧入口及观景座椅通过。');
}

// A clear centreline at the bend beside dorm 8 used to hide a bin on the lane.
{
  const [[u,v],[x,z]]=road(544369556);
  const lane=[.3,.7].map(t=>[x+t*(u-x),z+t*(v-z)]);
  const ramp=api.groundPaint.find(p=>p.type==='pinkwalk'&&p.w===2.917&&Math.abs(p.p[0][0]+280.785)<.01);
  assert(ramp,'八舍紫藤廊到校医院的步道缺失');
  for(const bike of [false,true]){
    for(const d of [1.58,2.12,3.38,3.84]){
      follow(lane,bike,60,d);follow([...lane].reverse(),bike,60,-d);
    }
    follow(ramp.p,bike,60);follow([...ramp.p].reverse(),bike,60);
  }
  console.log('八舍斜路、人行道和紫藤廊步道双向实走、骑行通过。');
}

// Compare actual transformed endpoints, not just the source coordinates.
{
  const coincident=(p,q)=>Math.hypot(...p.map((v,j)=>v-q[j]))<.0001;
  assert.equal(foodBars.length,16,'五史堂两边的四档扶手均有完整转接');
  let returns=0,descents=0;
  for(let j=0;j<16;j+=2){
    const [a,b]=foodBars[j],[c,d]=foodBars[j+1];
    assert(coincident(b,c)&&Math.abs(a[1]-b[1])<.001,'五史堂坡顶转折断开');
    if(d[0]<b[0]-10&&Math.abs(b[1]-d[1])<.001)returns++;
    else if(b[1]-d[1]>3.98)descents++;
    assert(!passable(b[0],b[2],.025)&&!passable((c[0]+d[0])/2,(c[2]+d[2])/2,.025),
      '五史堂平台或下坡的可见栏杆没有碰撞');
  }
  assert.equal(returns,4,'左扶手应沿采光井平转，不能封住西侧入口');
  assert.equal(descents,4,'右扶手应连续到坡下');
  assert.equal(stoneCaps.length,16,'一舍和四舍两面挡墙各有八跨');
  for(let j=0;j<16;j++){
    const [a,b]=stoneCaps[j];
    if(j%8)assert(coincident(stoneCaps[j-1][1],a),'挡墙压顶断开');
    assert(!passable((a[0]+b[0])/2,(a[2]+b[2])/2,.075),'挡墙可穿过');
  }
  const stair=B.frame(-556,-147.55,-Math.PI/2);
  const ramp=B.frame(-488.53,-309.215,.0763414135).frame(0,-5.47);
  const both=(path,bike=false)=>{
    follow(path,bike,60);follow([...path].reverse(),bike,60);
  };
  for(const x of [-2,0,2]){
    let prev=stair.floor(x,-1.35),n=0;
    for(let i=1;i<=232;i++){
      const z=-1.35+i*.04,y=stair.floor(x,z);
      if(y-prev>.02){
        assert(y-prev>.15&&y-prev<.17,'一舍与四舍石阶步高不均');n++;
      }
      prev=y;
    }
    assert.equal(n,20,'一舍与四舍之间有台阶被地面遮住');
    both([stair.pt(x,-2.15),stair.pt(x,9.12)]);
    const path=[ramp.pt(x*1.5,31.53),ramp.pt(x*1.5,2.16)];
    both(path);both(path,true);
  }
  // The west approach is native ground, not another raised walkway.
  const food=all.filter(p=>p.id==='five');
  const door=food.find(p=>p.level===2);
  assert(door&&food.length===4&&food.filter(p=>p.level===1).length===3);
  const high=floorAt(door.x,door.z);
  // Keep the meeting point and both flanks of the landing clear. Two
  // classmates can stand together while the centre door stays accessible.
  const [dx,dz]=ramp.pt(0,2.16);
  assert(Math.hypot(dx-door.x,dz-door.z)<.001,'五史堂正门交互点偏移');
  for(const side of [-1,1]){
    for(const x of [1.72,2.66]){
      for(const z of [1.52,2.16,2.96]){
        const [u,v]=ramp.pt(side*x,z);
        assert(passable(u,v,.39,high)&&Math.abs(floorAt(u,v)-high)<.01,
          '五史堂门前并肩等候区受阻 '+[x*side,z]);
      }
    }
  }
  for(const z of [1.52,3.6,6.1])both([ramp.pt(-2.96,z),ramp.pt(2.96,z)]);
  both([ramp.pt(0,6.1),[door.x,door.z]]);
  for(const p of food){
    const dy=high-floorAt(p.x,p.z);
    assert(passable(p.x,p.z,.33)&&(p.level===2?dy===0:dy>3.85&&dy<4.15),
      '五史堂高低入口与地面错位');
  }
  for(const z of [7.92,8.55,9.08]){
    for(let j=0;j<=180;j++){
      const u=-18+j*.1,[x,v]=ramp.pt(u,z);
      assert(passable(x,v,.33)&&Math.abs(floorAt(x,v)-high)<.009,'左翼与门槛之间出现高差或隐墙');
      if(u< -4.1)assert(Math.abs(api.terrain(x,v)-high)<.009,'西侧地面低于二层入口');
    }
    const turn=[ramp.pt(-18,z),ramp.pt(-1.513,z),[door.x,door.z]];
    both(turn);both(turn,true);
  }
  const low=[ramp.pt(8.133,27.63),ramp.pt(8.133,2.279)];
  assert(Math.abs(ramp.floor(8.133,12.21)-high+4.065)<.02,'东侧半地下层被地形埋住');
  both(low);both(low,true);
  const terrace=B.frame(-296.813,-39.659,Math.PI/2);
  for(const x of [-1.128,0,1.128]){
    let low=0,high=0,h=terrace.floor(x,6.64);
    for(let j=1;j<=505;j++){
      const y=terrace.floor(x,6.64-.04*j);
      assert(Math.abs(y-h)<.172,'西山公告栏两端台阶高差过大');
      if(y-h>.105)low++;
      if(h-y>.105)high++;
      h=y;
    }
    assert.deepEqual([low,high],[12,3],'西山坡边小平台有台阶被埋住');
    both([terrace.pt(x,6.64),terrace.pt(x,-13.56)]);
  }
  const front=B.frame(-495.27,13.065,Math.atan2(13.61,-6.62));
  const doors=all.filter(p=>p.id==='canteen'&&Math.hypot(p.x-front.x,p.z-front.z)<7);
  assert.equal(doors.length,3,'中心食堂两侧转门均可进入');
  for(const p of doors){
    for(const q of doors)if(p!==q)
      assert(Math.hypot(p.x-q.x,p.z-q.z)>p.r+q.r,'相邻门会重复提示');
    both([[p.x+7*front.s,p.z+7*front.c],[p.x,p.z]]);
  }
  console.log('两面挡墙、20 级石阶、五史堂西侧地面与正门平接，坡下入口通畅，四档栏杆连续。公告栏和楼间阶梯、食堂坡道步行与骑行、三处进餐厅路线均双向畅通。');
}


// A former diagonal grade buried half of 沁园's steps. Sample the finished
// walkable geometry at both ends and through the principal door openings.
const apron=B.frame(-291.87,82.705,Math.PI+Math.atan2(.6,25.2)).frame(-.221,0);
let count=0,peak=0;
for(const x of [-10.12,-6,-1.254,1.254,6,10.12]){
  let y=apron.floor(x,5.02),n=0;
  for(let k=1;k<=60;k++){
    const z=5.02-.05*k,h=apron.floor(x,z);
    assert(apron.free(x,z,.301),'沁园石阶被挡住');
    assert(h>=y-.004&&h-y<.165,'沁园石阶高度不连续');
    if(h-y>.12){n++;peak=Math.max(peak,h-y)}
    y=h;
  }
  assert.equal(n,6,'沁园石阶被地面覆盖');
  count++;
}
for(const x of [-1.254,1.254]){
  const path=[apron.pt(x,12.695),apron.pt(x,1.156)];
  for(const pts of [path,[...path].reverse()])follow(pts,false,60)
}
const market=api.groundPaint.find(p=>p.w===3.183&&Math.abs(p.p[0][0]+133.301)<.01);
assert(market,'西南门商铺至凌水路转弯处的人行道缺失');
for(const path of [market.p,[[-112.22,155.71],[-110.58,155.747],[-108.783,156.365],[-106.927,158.523]],
  [[-126.574,161.6],[-135.512,162.27],[-143.421,164.457],[-150.16,166.8],[-160.36,170.141]],
  [[-305.04,70.44],[-270.4,69.5],[-256.8,65]]]){
  follow(path,false,60);follow([...path].reverse(),false,60)
}
console.log('沁园',count,'处均为 6 级，最高',Math.round(peak*1000),'毫米。两条门前动线、外街和摊位通道双向实走完成。');

// Include both roads at the corner. Level treads should not be obtained by
// displacing the old crossfall into the pedestrian route beside dorm 21.
for(const [id,start,end] of [[544369558,-319,-259],[544369557,52,103]]){
  const target=ctx.WORLD.roads.find(r=>r.id===id),{p,w}=target;
  let maxTilt=0,maxGrade=0,samples=0;
  const trail=[];
  for(let k=1;k<p.length;k++){
    const [x,z]=p[k-1],[u,v]=p[k],len=Math.hypot(x-u,z-v);
    const normal=[(v-z)/len,(x-u)/len];
    for(let t=0;t<len;t+=.1){
      const a=x+t*(u-x)/len,b=z+t*(v-z)/len,coord=id===544369558?a:b;
      if(coord<start||coord>end)continue;
      const lane=d=>[a+d*normal[0],b+d*normal[1]];
      const tilt=Math.abs(api.terrain(...lane(-w*.5))-api.terrain(...lane(w*.5)))/w;
      assert(passable(a,b,.31),'沁园路口有障碍物');
      const h=api.terrain(a,b);
      trail.push(h);
      if(trail.length>50)maxGrade=Math.max(maxGrade,Math.abs(h-trail.at(-51))/5);
      maxTilt=Math.max(maxTilt,tilt);samples++;
    }
  }
  assert(samples>400&&maxTilt<.05&&maxGrade<.13,'沁园路口高程异常');
  console.log(id,'沁园路口横坡峰值', (maxTilt*100).toFixed(2)+'%，5 米纵坡峰值',(maxGrade*100).toFixed(2)+'%');
}

// Five-hall exterior loop: foot of the main ramp -> south McDonald's corner ->
// east shop footway -> both under-ramp portals and Haidilao frontage.
{
  const ramp=B.frame(-488.53,-309.215,.0763414135).frame(0,-5.47);
  const edge=(a,b)=>B.frame((a[0]+b[0])/2,(a[1]+b[1])/2,Math.atan2(a[1]-b[1],b[0]-a[0]));
  const corner=edge([-471.39,-301.28],[-456.99,-303.21]);
  const shop=edge([-456.99,-303.21],[-470.42,-334.76]);
  const routes=[
    // Full ramp-foot to Haidilao exterior promenade along both aprons
    [[ramp.pt(0,32.2),ramp.pt(6.2,32.2),corner.pt(-7.2,2.4),corner.pt(0,2.4),corner.pt(7.2,2.4),
      corner.pt(9.2,2.4),shop.pt(-16.2,2.35),shop.pt(-1.201,2.35),shop.pt(9.41,2.35),shop.pt(16.2,2.35)],
     [-.5,0,.5],[false,true]],
    // Outer plaza & road-side shoulder around the SE corner
    [[ramp.pt(0,32.6),ramp.pt(7.5,32.6),corner.pt(-6.5,5.0),corner.pt(7.8,4.6),
      corner.pt(10.6,4.2),shop.pt(-15.5,4.2),shop.pt(0,4.2),shop.pt(16.0,4.2)],
     [-.5,0,.5],[false,true]],
    // East shop footway spanning McDonald's east, both under-ramp portals and Haidilao
    [[shop.pt(-16.5,2.2),shop.pt(-1.201,2.2),shop.pt(9.41,2.2),shop.pt(16.5,2.2)],
     [-.55,0,.55],[false,true]],
    // Approaches directly to all three low entrances and threshold steps
    [[ramp.pt(0,32.2),ramp.pt(6.2,32.2),corner.pt(-6.8,2.4),corner.pt(-.34,1.946)],
     [-.35,0,.35],[false]],
    [[shop.pt(-14,2.3),shop.pt(-1.201,2.3),shop.pt(-1.201,1.566),shop.pt(-1.201,.9)],
     [0],[false]],
    [[shop.pt(-1.201,2.3),shop.pt(9.41,2.3),shop.pt(9.41,1.566),shop.pt(9.41,.9)],
     [0],[false]]
  ];
  let runs=0,maxStep=0;
  for(const [pts,offsets,bikes] of routes){
    for(const offset of offsets){
      // Verify continuous passability and step height <= 0.288 m along the shifted centerline
      const shifted=pts.map(([x,z],j)=>{
        const [x0,z0]=pts[Math.max(0,j-1)],[x1,z1]=pts[Math.min(pts.length-1,j+1)];
        const d=Math.hypot(x1-x0,z1-z0);
        return [x+offset*(z1-z0)/d,z-offset*(x1-x0)/d];
      });
      let prev=floorAt(...shifted[0]);
      for(let k=1;k<shifted.length;k++){
        const [a,b]=shifted[k-1],[u,v]=shifted[k],n=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)/.12));
        for(let j=1;j<=n;j++){
          const x=a+(u-a)*j/n,z=b+(v-b)*j/n,h=floorAt(x,z);
          assert(passable(x,z,.31),'五史堂南/东侧外围受阻于 '+x.toFixed(2)+','+z.toFixed(2));
          maxStep=Math.max(maxStep,Math.abs(h-prev));
          assert(Math.abs(h-prev)<=.288,'五史堂外围步道高差超限 '+Math.abs(h-prev).toFixed(3));
          prev=h;
        }
      }
      for(const bike of bikes){
        follow(pts,bike,60,offset);runs++;
        follow([...pts].reverse(),bike,60,-offset);runs++;
      }
    }
  }
  assert(runs>=36,'五史堂南/东侧实走次数不足 36 次');
  console.log('五史堂正门坡脚至南侧麦当劳转角、东侧商铺步道、两处坡下入口及海底捞门前双向步行与骑行共',
    runs,'次全部通过，最大相邻高差',(maxStep*1000).toFixed(1)+' 毫米。');
}
