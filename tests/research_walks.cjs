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
  const vents=[],foyer=[],face=Builder.prototype.face;
  Builder.prototype.face=function(points,colour,material){
    if(material==='foyerGlass')foyer.push(points.map(p=>this.wp(p)));
    if(material==='tile'&&Math.abs(this.x-264)<1&&Math.abs(this.z+786)<17&&
       points.length===4&&Math.abs(points[1][0]-points[0][0]-.93)<.001)
      vents.push(points.map(p=>this.wp(p)));
    return face.apply(this,arguments);
  };
  try{buildExtra(B)}finally{Builder.prototype.face=face}
  buildShilin(B);buildQuadrangle(B);genericCampus(B);buildAcademic(B);
  postgraduateCourt(B);beishanForecourts(B);cultureCourt(B);
  return {B,world,walker,pressed,passable,floorAt,flightFloor,doorPlace,travelSteps,interacts,forcedLOD,groundPaint,signs,
    vents,foyer,treeList,inPoly};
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
const haishan=building(1381605755);
const risers=game.signs.filter(s=>s.style==='riser');
assert.equal(risers.length,24);
for(let i=0;i<risers.length;i++){
  const s=risers[i],k=i%8;
  assert.equal(s.text,'海山楼南阶'+k);
  assert(Math.abs(s.y+.104-floorAt(s.x,s.z-.117))<.001,'画带偏离踏步');
  assert(s.y+s.h/2<floorAt(s.x,s.z-.117)-.044,'画带穿过踏步前缘');
}
assert.equal(haishan.roofSections.length,5,'海山楼两塔与低翼应独立反射');
assert(game.flightFloor(84,-756)>109&&game.flightFloor(137,-781)>81,'两塔净空');
assert(game.flightFloor(87,-743.3)>109,'穿堂可步行、不可垂直穿越屋顶');
assert.equal(game.flightFloor(67,-743.3),floorAt(67,-743.3),'西侧天井应露天');
assert(game.flightFloor(82,-697)<33,'低翼误用高层轮廓');
for(const x of [109.43,111.5,113.62]){
  route('海山楼三折台地 '+x,B,[[x,-683],[x,-743.3],[46.4,-743.3]]);
  for(const t of [702,715,728]){
    let prev=floorAt(x,-t+.13);
    for(let j=0;j<8;j++){
      const y=floorAt(x,-t-(j+.5)*.388);
      assert(y-prev>.145&&y-prev<.179,'海山楼踏面与坡面穿插 '+[x,t,j,y-prev]);
      prev=y;
    }
  }
}
route('南端低廊',B,[[107.52,-670],[107.52,-713]]);
for(const dx of [-1.53,0,1.53])
  route('海山楼西侧十字步道 '+dx,B,[[54+dx,-755.9],[53.44+dx,-731]]);
for(const [x,z] of [[108.86,-711],[115,-703],[115,-716],[115,-729],[57.16,-744.71]])
  assert(!passable(x,z),'花池、栏杆或石墩缺碰撞 '+[x,z]);
route('学活南连廊下',B,[[172.6,-240],[241.2,-252.1]]);
route('学活北连廊下',B,[[171.9,-316.5],[242.7,-318.4]]);
route('修远路石铺地至学活东广场',B,[[156,-471],[178,-472.18],[232,-472.59],[232,-465]]);
route('修远路接学活西侧小路',B,[[173.9,-475],[173.9,-472],[176,-469],[176,-456]]);
for(const [x,z] of [[157.2,-473.6],[173,-472.4],[187.3,-473.5],[203.2,-472.7],[228.6,-474]])
  assert.equal(game.groundPaint.findLast(g=>!g.w&&game.inPoly(x,z,g.p))?.type,'paving','修远路石铺地中断 '+x);
route('学活东广场低处通道',B,[[244,-467],[234,-467],[234,-330],[251,-330]]);
route('学活东广场至北辰路',B,[[225,-398.4],[246,-398.4]]);
const cultureCars=B.carPorts.filter(c=>c.tag==='学生文化中心东侧');
assert.equal(cultureCars.length,16,'学活东广场停放车辆');
for(const car of cultureCars){
  const lot=B.frame(car.x,car.z,car.a);
  assert(lot.free(0,0,.95)&&Math.abs(lot.g(0,-1.5)-lot.g(0,1.5))<.12,'学活车位越过坡脚');
}
// The uphill stairs rise through the parking strip. Test the real
// interaction radius on all four sides, including the accessible ramp.
const grad=game.interacts.filter(d=>d.id==='class'&&d.x>250&&d.x<340&&d.z< -740&&d.z> -810);
assert.equal(grad.length,4,'研教楼入口数量');
assert(grad.every(d=>game.doorPlace(d)==='grad'&&passable(d.x,d.z)),'研教入口或教室归属');
// Roof clearances are local heights above the hillside at each probe.
const clearance=(x,z)=>game.flightFloor(x,z)-B.g(x,z);
assert(clearance(266,-790)>41.6,'研教楼斜屋顶飞行净空');
assert(clearance(290.8,-706)>12.89,'讲堂挑檐飞行净空');
assert(clearance(325,-711)<16.29,'低讲堂误用九层楼的净空');
assert(game.flightFloor(304,-707)>game.flightFloor(325,-711)+1,'讲堂坡屋顶缺少净空');
assert(clearance(290,-787)>33.04,'研教楼顶斜窗带净空');
const science=building(277569362);
assert.equal(science.l,15,'北山科技园地上层数');
assert.equal(building(1384296480).l,2,'北山研究生食堂地上层数');
assert(game.signs.some(s=>s.text==='大连理工大学国家大学科技园'&&s.y-B.g(s.x,s.z)>56.4),'北山科技园顶部独立招牌');
assert(clearance(303,-894)>61.4&&clearance(285.6,-885.4)>74.1,'科技园塔冠和双杆净空');
assert(clearance(272,-890)<17.52,'科技园裙房误用塔楼净空');
assert.equal(game.flightFloor(301.62,-749.78),floorAt(301.62,-749.78),'广场不应被高楼的飞行净空覆盖');
const north=front(277568583,0,true);
const top=grad.find(d=>d.z< -800);
assert(top&&floorAt(top.x,top.z)-floorAt(...north.pt(0,9))>2,'研教北门应在二楼');
const parking=B.carPorts.filter(c=>c.tag==='研教楼北侧');
assert(parking.some(c=>c.x<top.x)&&parking.some(c=>c.x>top.x),'北门两侧停车带缺失');
for(const car of parking)
  assert(Math.abs(car.x-top.x)>6.2,'研教北门台阶与车位重叠');
route('研教广场开敞铺地',B,[[284,-749.78],[301.62,-749.78],[319,-749.78]]);
route('研教西侧石边',B,[[268,-734],[268,-756]]);
route('研教楼北门二层',north,[[0,11],[0,2.19]],top);
route('研教广场红柱下',B,[[322,-753.1],[333.55,-753.1]],grad.find(d=>d.x>330));
route('研教广场南门',B,[[289,-759],[289,-770.26]],grad.find(d=>Math.abs(d.x-289)<1));
route('研教广场西坡道',B,[[276,-771],[283,-770.75],[289,-770.6]]);
const westSide=front(277568583,25,true),westDoor=grad.find(d=>d.x<270);
// The upper return ends 10 m short of the podium. A sign error used to
// put the ventilation stack in open air in the view from the south.
assert.equal(game.vents.length,8,'研教西墙通风口数量');
for(const [x,,z] of game.vents.flat()){
  const along=(x-westSide.x)*westSide.c-(z-westSide.z)*westSide.s;
  const out=(x-westSide.x)*westSide.s+(z-westSide.z)*westSide.c;
  assert(along> -14.5&&along< -4.3&&out>.03&&out<.1,'西墙通风口脱离墙面');
}
const courtyardTrees=game.treeList.filter(t=>t.x>292&&t.x<332&&t.type==='pine');
assert(courtyardTrees.filter(t=>t.z> -771&&t.z< -764&&t.form==='screen').length>=8,'北侧常绿树列缺失');
assert(courtyardTrees.filter(t=>t.z> -729&&t.z< -718&&t.form==='fir').length>=4,'讲堂外常绿树列缺失');
for(const [x,z] of [[288,-744],[303,-751],[320,-739]])
  assert.equal(game.groundPaint.findLast(g=>!g.w&&game.inPoly(x,z,g.p))?.type,'gradStone','广场铺地中断');
assert(westSide.floor(0,2.19)-westSide.floor(0,9.5)>2,'研教西门高台缺失');
for(const x of [-4.6,0,4.6])
  route('研教西门台阶 '+x,westSide,[[x,11.1],[x,2.19],[0,2.19]],westDoor);
for(const x of [-6.135,6.135])assert(!westSide.free(x,5.8),'西门栏杆缺少碰撞');
// The south interaction is on the apron in front of the recessed doorway.
const southSide=front(277568583,24,true);
const landing=southSide.floor(.96,-1.1);
const panes=game.foyer.map(points=>points.map(p=>p[1]-landing));
assert(panes.some(ys=>Math.max(...ys)>6.5)&&panes.filter(ys=>Math.min(...ys)<.25).length>=6,
  '高窗、侧窗及四扇门应共享门厅');
for(const d of grad){
  const [x,z]=Math.abs(d.x-289)<1?southSide.pt(.96,-1.1):[d.x,d.z];
  assert(game.flightFloor(x,z)>floorAt(x,z)+3.8,'研教楼门廊飞行净空不足 '+x);
}
assert.equal(game.flightFloor(...southSide.pt(0,1.44)),southSide.floor(0,1.44),'研教南门外平台应露天');
const residences=world.buildings.filter(b=>/^大工北山[0-9]+舍$/.test(b.n)||b.id===1384296478);
assert.equal(residences.length,14,'北山十三舍与社团活动中心');
for(const b of residences){
  assert(b.door&&passable(...b.door),b.n+' 门前受阻');
  const title=b.n.replace('大工','');
  const plaque=text=>game.signs.some(s=>s.text===text&&Math.hypot(s.x-b.door[0],s.z-b.door[1])<4);
  assert(plaque(title),title+' 缺入口标识');
  if(b.id!==1384296478){
    const num=Number(title.match(/[0-9]+/)[0]),zone=num<=5?'A':num<=9?'B':'C';
    if(zone==='C')assert.equal(b.l,6,title+' 应为地上六层');
    assert(plaque(String(num))&&plaque('北山 '+zone+' 区'),title+' 楼号或分区错误');
  }
  const entry=entryFrame(b.id,3.53);
  for(const x of [-1.1,0,1.1])route(title+' '+x,entry,[[x,4.32],[x,1.114]]);
  // Both lower corners must meet the hillside, even beyond the jambs.
  for(const x of [-1.9,1.9]){
    let y=entry.floor(x,1.1);
    for(let z=1.26;z<5;z+=.16){
      const next=entry.floor(x,z);
      assert(Math.abs(next-y)<.18,title+' 台阶侧缘悬空 '+x+', '+z);
      y=next;
    }
  }
}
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
