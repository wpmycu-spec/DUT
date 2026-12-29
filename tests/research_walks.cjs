// node tests/research_walks.cjs
// Build the laboratory frontages with the real footprint generator, street
// furniture and player movement. No renderer, moving traffic or DOM needed.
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
const src=['core','grading','terraces','west','maincourt','arrival','streets','shilin','lake','quad','east',
  'extra','blocks','academic','content','mobility','cycling','player']
  .map(name=>read('src/'+name+'.js')).join('\n');
const game=vm.compileFunction(src+`
  const solidMat=new T.MeshBasicMaterial();
  fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
  buildExtra(B);buildShilin(B);buildQuadrangle(B);genericCampus(B);buildAcademic(B);
  return {B,world,walker,pressed,passable,floorAt,travelSteps,interacts,forcedLOD,groundPaint};
`,Object.keys(env))(...Object.values(env));
const {B,world,walker,pressed,passable,floorAt,travelSteps}=game;
assert.equal(game.forcedLOD,0,'遮挡物影响后续楼群的绘制距离');
const building=id=>world.buildings.find(b=>b.id===id);
const museum=game.interacts.find(p=>p.id==='museum'&&p.kind==='door');
assert(museum&&passable(museum.x,museum.z),'校史馆交互点不可达');
for(const id of [1381605741,1381605734,1381605736,1381605737,1381605730,1381605717]){
  const b=building(id);
  assert(b.research&&b.door&&passable(...b.door,.36),b.n+' 入口受阻');
}
const routes=[];
function route(name,f,points,door=null){routes.push({name,points:f.coords(points),door})}
function front(id,i,reverse=false){
  const p=building(id).p,a=p[i],b=p[(i+1)%p.length];
  return B.frame((a[0]+b[0])/2,(a[1]+b[1])/2,-Math.atan2(b[1]-a[1],b[0]-a[0])+(reverse?Math.PI:0));
}
const p=building(1381605741).p;
const f=B.frame(...p[0],-Math.atan2(p[5][1]-p[0][1],p[5][0]-p[0][0]));
assert(f.g(0,0)-f.g(181,88)>6,'A327 横坡丢失');
for(const [x,z] of [[8,35],[31,11],[80,18],[111,22],[143,25],[168,18],[99,79],[179,87],[118.35,47.86]])
  assert(!f.free(x,z),'可穿过 A327 落地翼楼或柱脚 '+x+', '+z);
route('A327 共享穿堂',f,[[234,52.41],[61.7,52.41],[61.7,108]]);
route('西侧连廊下',f,[[61.7,-11],[61.7,108]]);
route('工训中心正门',f,[[61.7,29],[61.7,68.06],[69.21,68.06]]);
route('创新实践中心南门',f,[[125.77,108.7],[125.77,82.89]]);
route('北侧三处窄院',f,[[96.54,-7],[96.54,52.36],[124.96,52.36],[124.96,-7],[153.11,-7],[153.11,52.22],[196,52.22]]);
route('西翼门前',f,[[27.39,108.67],[27.39,62.54]]);
route('东侧车道转南',f,[[188,-4],[188,95.3],[73,95.3]]);
route('东南门架',f,[[184,81],[170,81],[170,93]]);
route('停车带外步道',f,[[200.35,0],[200.35,90]]);
const history=front(1381605738,14,true);
route('明德路至校史馆',history,[[0,25.4],[0,2.19]],museum);
route('校史馆前横向步道',history,[[-21,7.93],[21,7.93]]);
// Check that the museum's approach ends at the actual road edge and
// that the crossing goes all the way across both lanes, in either direction.
const mingde=world.roads.find(r=>r.id===33126282);
const left=mingde.p.at(-3),right=mingde.p.at(-2);
const tangent=Math.atan2(right[0]-left[0],right[1]-left[1]);
const cross=B.frame(...left,tangent).frame(0,(-41.253-left[1])/Math.cos(tangent));
const marking=game.groundPaint.filter(g=>!g.w&&g.p.every(([x,z])=>
  Math.abs(z-cross.z)<2.56&&x>cross.x-7&&x<cross.x+21.3));
const toLocal=([x,z])=>[(x-cross.x)*cross.c-(z-cross.z)*cross.s,
  (x-cross.x)*cross.s+(z-cross.z)*cross.c];
const stripes=marking.filter(g=>g.type==='white');
assert.equal(stripes.length,8,'校史馆前缺少过街标线');
for(const stripe of stripes){
  const local=stripe.p.map(toLocal);
  assert(local.every(([x,z])=>Math.abs(x)<mingde.w/2&&Math.abs(Math.abs(z)-2)<.03));
  assert(Math.abs(local[1][0]-local[0][0])>.39,'过街线过窄');
}
const approach=marking.find(g=>g.type==='paving');
assert(approach&&approach.p.map(toLocal).every(([x])=>x>=mingde.w/2-.005),'铺装盖过明德路车道');
for(const v of [-1.44,0,1.44])route('明德路双向过街',cross,[[-5.72,v],[13.37,v]]);
route('海岸实验室正门',front(1381605734,0),[[0,18.54],[0,1.71]]);
route('海岸实验室后勤入口',front(1381605734,3),[[0,7.21],[0,1.1]]);
route('海洋工程研究所',front(1381605736,0),[[.326,12.3],[.326,6.947],[0,4.893],[0,1.287]]);
route('结构抗震试验大厅',front(1381605737,0),[[0,15.84],[0,1.28]]);
route('拖曳水池',front(1381605730,5),[[0,7.27],[0,1.672]]);
route('知行楼大台阶',front(1381605717,6),[[0,52],[0,1.91]]);
route('知行楼北翼',front(1381605717,8),[[0,19.69],[0,1.45]]);

// These projections stand beyond the original building footprints. Check
// the leading edge of each solid and walk the neighbouring entrances.
const center=front(1381605740,2,true),wind=front(233806472,2,true);
const lab=front(1381605751,7).frame(5.353,0);
const art=building(1381605725),gallery=B.frame(...art.door,art.face).frame(0,-5.074);
const boliu=B.frame(703.96,-374.83,.0055).frame(-2.53,-19.52,Math.PI).frame(0,.22);
const west=building(-8909),zhiyuan=B.frame(...west.door,west.face).frame(0,-2.1);
for(const [name,frame,x,z] of [
  ['学活南立面左翼',center,-15.545,1.15],['学活南立面右翼',center,15.545,1.15],
  ['风洞实验室',wind,2.6,1.14],['建筑艺术馆',gallery,-11.065,.728],
  ['电力电子研究所',lab,-3.733,.784],['电力电子研究所',lab,3.733,.784],
  ['知行楼石柱',front(1381605717,6),8.23,25.718],['知行楼石柱',front(1381605717,6),-8.23,25.718],
  ['博留七舍',boliu,0,.284],['知远楼砖柱',zhiyuan,34.622,-.5],['知远楼砖柱',zhiyuan,-37.622,-48.5]
])assert(!frame.free(x,z,.02),name+' 突出墙面缺少碰撞');
route('学生文化中心南门',center,[[0,16],[0,1.53]]);
route('风洞实验室门前',wind,[[0,6.3],[0,2.13]]);
route('电力电子研究所门前',lab,[[0,5.55],[0,1.091]]);
route('建筑艺术馆台阶',gallery,[[0,9.14],[0,1.225]]);
route('建筑艺术馆斜坡',gallery,[[3.147,11.33],[3.147,1.56],[0,1.56]]);
route('博留七舍侧门',boliu,[[0,5.16],[0,1.063]]);
route('知远楼门前',zhiyuan,[[0,8],[0,1.729]]);
function entryFrame(id,z){
  const b=building(id);
  return B.frame(...b.door,b.face).frame(0,-z);
}
route('知方楼穿堂至中庭',entryFrame(1381605716,3.583),[[0,14.91],[0,-35.4]]);
route('知顺楼门前',entryFrame(1381605720,3.743),[[0,5.68],[0,.884]]);
route('知化楼门前',entryFrame(544330660,2.41),[[0,5.32],[0,1.224]]);
route('海映楼门前',entryFrame(1381605756,1.791),[[0,5.25],[0,1.038]]);
route('海晖楼穿堂',entryFrame(12166305,2.67),[[0,8.91],[0,-17.4]]);
route('海宇楼南门',entryFrame(1381605733,4.856),[[0,9.21],[0,1.478]]);
route('船舶工程学院门前',entryFrame(1381605728,5.539),[[0,9.12],[0,1.41]]);
route('海山楼下通道',B,[[46.4,-743.3],[105.6,-743.3]]);
route('学活南连廊下',B,[[172.6,-240],[241.2,-252.1]]);
route('学活北连廊下',B,[[171.9,-316.5],[242.7,-318.4]]);
let runs=0,total=0,maxDelta=0;
for(const {name,points,door} of routes)for(const hz of [30,60])for(const dir of [1,-1]){
  const route=dir===1?points:points.slice().reverse();
  const [x,z]=route[0],floor=floorAt(x,z);
  assert(passable(x,z),name+' 起点受阻');
  Object.assign(walker,{x,z,y:floor,floor,vx:0,vz:0,vy:0,jump:0,bike:false,fly:false,grounded:true});
  pressed.clear();pressed.add('KeyW');
  for(const [tx,tz] of route.slice(1)){
    let distance=Math.hypot(tx-walker.x,tz-walker.z);
    let frames=Math.ceil((distance/env.profile.pace+1)*hz);
    while(distance>.18){
      const {x:a,z:b,floor:h}=walker;
      walker.yaw=Math.atan2(tx-a,b-tz);travelSteps(1/hz);
      distance=Math.hypot(tx-walker.x,tz-walker.z);
      total+=Math.hypot(walker.x-a,walker.z-b);
      maxDelta=Math.max(maxDelta,Math.abs(walker.floor-h));
      assert(--frames>0,name+' 受阻于 '+a.toFixed(2)+', '+b.toFixed(2));
      assert(Math.abs(walker.floor-h)<.181,name+' 台阶跨级');
    }
  }
  if(door&&dir>0)assert(Math.hypot(walker.x-door.x,walker.z-door.z)<door.r,name+' 未进入门口交互范围');
  runs++;
}
console.log(routes.length+' 条实验区与楼前路线，双向实走 '+runs+' 次，累计 '+total.toFixed(1)+' 米，最大每帧高差 '+maxDelta.toFixed(3)+' 米。');
