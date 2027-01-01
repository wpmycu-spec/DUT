// node tests/college_fronts.cjs
// Check recognisable street landmarks and the walk between the two
// Haiyu entrances. All dimensions here are in the game's coordinate frame.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const T=require('../assets/three.min.js');
const env={
  THREE:T,WORLD:JSON.parse(read('assets/world.json')),atob:s=>Buffer.from(s,'base64').toString('latin1'),
  profile:{walked:0,cycled:0,pace:4.9},elapsed:0,indoor:'',guards:[],
  navigator:{maxTouchPoints:0},matchMedia:()=>({matches:false})
};
const modules=['core','grading','terraces','west','maincourt','arrival','streets','shilin','lake','quad',
  'east','extra','blocks','academic','content','mobility','cycling','player'];
const {B,walker,passable,floorAt,pressed,travelSteps,signs,interacts,scene,seasonal,canopyMaterial,MM}=
  Function(...Object.keys(env),modules.map(n=>read('src/'+n+'.js')).join('\n')+`
    let quality=1;
    const uniforms={uGrowth:{value:new T.Vector4()}};
    const solidMat=new T.MeshBasicMaterial(),canopyMaterial=new T.MeshBasicMaterial();
    fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
    const first=ticks.length;buildExtra(B);const plants=ticks.slice(first);
    buildShilin(B);buildQuadrangle(B);genericCampus(B);buildAcademic(B);
    function seasonal(x,z,season,tier,indoor='',shares){
      quality=tier;
      const clock=uniforms.uGrowth.value;
      if(shares)clock.set(...shares);else clock.set(0,0,0,0).setComponent(season,1);
      for(const tick of plants)tick(2.6,.016,{x,z,season,indoor});
    }
    return {B,walker,passable,floorAt,pressed,travelSteps,signs,interacts,scene,seasonal,canopyMaterial,MM};
  `)(...Object.values(env));
const plan=id=>env.WORLD.buildings.find(b=>b.id===id).p;
function along(a,b){
  return B.frame((a[0]+b[0])/2,(a[1]+b[1])/2,-Math.atan2(b[1]-a[1],b[0]-a[0]));
}
const {abs,hypot}=Math;
const wall=plan(1381605744),east=along(wall[6],wall[7]),width=hypot(wall[6][0]-wall[7][0],wall[6][1]-wall[7][1]);
const ivy=scene.getObjectByName('数学科学学院 · 东墙爬山虎');
const tips=scene.getObjectByName('数学科学学院 · 藤梢');
const meshes=[ivy,tips],models=meshes.map(m=>m.geometry);
for(const g of models){
  assert(g.attributes.position.array.every(Number.isFinite));
  assert(g.index.array.every(i=>i<g.attributes.position.count));
  assert.equal(g.index.count%3,0);
  assert(g.boundingSphere.radius>0&&g.boundingSphere.radius<35);
}
const near=east.pt(2,5);
function measure(season,tier){
  seasonal(...near,season,tier);
  assert(ivy.visible);
  assert.equal(tips.visible,season!==3);
  return meshes.reduce((n,m)=>n+(m.visible?m.geometry.drawRange.count/3:0),0);
}
const autumn=measure(2,1);
assert.equal(tips.material,canopyMaterial);
const fall=ivy.geometry.attributes.finish.array.slice();
const low=measure(2,0),bare=measure(3,1);
assert(bare>200&&bare<low&&low<autumn&&autumn<32000,'叶片层次或三角面预算异常');
assert(ivy.geometry.index.array.slice(0,3*bare).every(i=>fall[4*i+3]===MM.bark));
const summer=measure(1,1);
assert.equal(summer,autumn);
assert.notDeepEqual(ivy.geometry.attributes.finish.array,fall);
measure(0,2);measure(2,1);
assert.deepEqual(ivy.geometry.attributes.finish.array,fall,'季节往返应还原同一批秋叶');
// At the calendar boundary the same clock must produce the same inks,
// even if the player enters from the other season or revisits after a pause.
const dyes=[ivy.geometry.attributes.finish,tips.geometry.attributes.shade];
const snapshot=()=>dyes.map(a=>a.array.slice());
for(const from of [0,1]){
  measure(from,1);const first=snapshot();
  measure(from+1,1);const last=snapshot();
  const shares=[0,0,0,0];shares[from]=shares[from+1]=.5;
  seasonal(...near,from,1,'',shares);
  const versions=dyes.map(a=>a.version);
  for(const [i,a] of dyes.entries())assert(a.array.every((v,j)=>v===Math.round((first[i][j]+last[i][j])/2)));
  seasonal(...near,from+1,1,'',shares);
  assert.deepEqual(dyes.map(a=>a.version),versions);
}
// Both detail levels retain the same complete shoots through leaf fall
// and bud break. The branch prefix must not depend on the season.
const sprays=tips.geometry.attributes.position.count/8;
const wood=ivy.geometry.index.array.slice(0,3*bare);
for(const tier of [0,1])for(const live of [0,.19,.5,.76,1]){
  let cut;
  for(const s of [0,2]){
    const shares=[0,0,0,1-live];shares[s]=live;
    seasonal(...near,s,tier,'',shares);
    const n=Math.round(live*sprays),idx=ivy.geometry.index.array;
    assert.equal(ivy.geometry.drawRange.count/3,bare+n*(tier?23:7));
    assert.equal(tips.visible,n!==0);
    if(n)assert.equal(tips.geometry.drawRange.count/3,n*(tier?4:2));
    assert.deepEqual(idx.subarray(0,3*bare),wood);
    const prefix=idx.slice(0,ivy.geometry.drawRange.count);
    if(cut)assert.deepEqual(prefix,cut);
    cut=prefix;
  }
}
for(const [x,z,room] of [[0,-5,''],[0,208,''],[4,7,'class']]){
  seasonal(...east.pt(x,z),1,1,room);
  assert(meshes.every((m,i)=>m.geometry===models[i]&&!m.visible));
}
// Measure the low shoots along the wall in the local frame.
const skin=ivy.geometry,vertices=skin.attributes.position;
const base=B.g(...along(wall[5],wall[6]).pt(0,0))+.59;
const bottoms=[Infinity,Infinity,Infinity],roots=new Set();
for(let i=0;i<vertices.count;i++){
  const u=vertices.getX(i),v=vertices.getZ(i),y=vertices.getY(i);
  const x=(u-east.x)*east.c-(v-east.z)*east.s;
  const pier=Math.round(x*16/width),height=y-B.g(u,v);
  if(fall[4*i+3]===MM.bark){
    if(abs(height)<.035)roots.add(pier);
  }else if(pier>=0&&pier<=2&&abs(x-pier*width/16)<.48){
    bottoms[pier]=Math.min(bottoms[pier],height);
  }
}
assert.equal(roots.size,12,'roots must meet the local ground');
assert(bottoms.every(y=>y>.06&&y<3.5)&&Math.max(...bottoms)-Math.min(...bottoms)>1);
assert(autumn<=21673&&low<=8911&&bare<=2530,'vine exceeded previous geometry cost');
// Even the full envelope of a leaf card must leave a central light.
// Include the 16 tall windows at ground level and the folded leaves.
for(let j=0;j<16;j++)for(let k=0;k<=5;k++){
  const x=width*((j+.5)/16-.5),y=base+3.65*k+(k?2.33:1.68);
  const r=new T.Ray(new T.Vector3(...east.wp([x,y,1.2])),new T.Vector3(-east.s,0,-east.c));
  const u=new T.Vector3(),v=u.clone(),w=u.clone(),hit=u.clone();
  for(const g of models){
    const idx=g.index.array,positions=g.attributes.position;
    for(let i=0;i<idx.length;i+=3){
      u.fromBufferAttribute(positions,idx[i]);if(abs(u.y-y)>2.5)continue;
      v.fromBufferAttribute(positions,idx[i+1]);w.fromBufferAttribute(positions,idx[i+2]);
      assert(!r.intersectTriangle(u,v,w,false,hit),'爬山虎封住窗心 '+[j,k]);
    }
  }
}
console.log('数学学院东墙 | 96 处窗心，秋季、轻量、落叶后分别为',autumn,low,bare,'个三角形');
const {door,face}=env.WORLD.buildings.find(b=>b.id===1381605716);
const nameWall=B.frame(...door,face).frame(35.787,12.081-3.583);
const inscription=signs.filter(s=>hypot(s.x-nameWall.x,s.z-nameWall.z)<6.2);
assert(inscription.some(s=>s.style==='dut'));
for(const text of ['大连理工大学','机械工程学院','SCHOOL OF MECHANICAL ENGINEERING']){
  const label=inscription.find(s=>s.text===text);
  assert(label&&Math.cos(label.a-nameWall.a)>.999,'知方楼街侧缺字 '+text);
}
// The lower planter overlaps the left end of the stone and extends
// to z=13.526. Walk just outside its coping, with a pedestrian radius.
const pavement=13.526-12.081+.32;
for(let x=-6;x<=6;x+=.25){
  assert(!nameWall.free(x,.79,.01));
  assert(nameWall.free(x,pavement,.32),'知方楼题名石外沿不可连续步行 '+x);
}
const [,a,b]=plan(1381605733),south=along(a,b);
const west=south.frame(-hypot(a[0]-b[0],a[1]-b[1])/2,-23.924/2,-Math.PI/2);
const doors=interacts.filter(d=>d.kind==='door'&&d.id==='haiyu');
assert.equal(doors.length,2);
for(const d of doors)assert(passable(d.x,d.z));
const totem=west.frame(-3.494,1.332);
assert(!totem.free(0,0)&&!west.free(-1.62,.426),'海宇楼楼牌或机架没有碰撞');
for(const direction of [0,Math.PI]){
  const name=signs.filter(s=>hypot(s.x-totem.x,s.z-totem.z)<.6&&Math.cos(s.a-totem.a-direction)>.999)
    .sort((a,b)=>b.y-a.y).map(s=>s.text).join('');
  assert.equal(name,'海宇楼','海宇楼西门楼号应双面可见');
}
let count=0;
for(const hz of [30,60])for(const reverse of [false,true]){
  const route=west.coords([[-8.39,3.474],[5.034,3.474],[5.034,2.068]]);
  if(reverse)route.reverse();
  const [[x,z],...points]=route,floor=floorAt(x,z);
  assert(passable(x,z));
  Object.assign(walker,{x,z,y:floor,floor,vx:0,vz:0,vy:0,jump:0,bike:false,fly:false,grounded:true});
  pressed.clear();pressed.add('KeyW');
  for(const [tx,tz]of points){
    let remaining=hz*6;
    while(hypot(tx-walker.x,tz-walker.z)>.164){
      walker.yaw=Math.atan2(tx-walker.x,walker.z-tz);travelSteps(1/hz);
      assert(--remaining>0,'沿理工路往海宇楼西门受阻 '+[walker.x,walker.z]);
    }
  }
  if(!reverse)assert(doors.some(d=>hypot(d.x-walker.x,d.z-walker.z)<.19));
  count++;
}
console.log('知方楼题名石及海宇楼两处门口通过，沿楼牌和机架实走',count,'次。');
