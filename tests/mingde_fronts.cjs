// node tests/mingde_fronts.cjs
// A close inspection of the two public approaches on Mingde Road.
// Cast through the real mesh and walk the same risers used by the game.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const T=require('../assets/three.min.js'),env={
  THREE:T,WORLD:JSON.parse(read('assets/world.json')),atob:b=>Buffer.from(b,'base64').toString('latin1'),
  profile:{walked:0,cycled:0,pace:4.9},elapsed:0,indoor:'',guards:[],
  navigator:{maxTouchPoints:0},matchMedia:()=>({matches:false})
};
const scripts=['core','grading','terraces','west','maincourt','arrival','streets','shilin','lake','quad','east',
  'extra','blocks','academic','content','mobility','cycling','player'];
const game=Function(...Object.keys(env),scripts.map(n=>read('src/'+n+'.js')).join('\n')+`
  const solidMat=new T.MeshBasicMaterial();
  fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
  buildExtra(B);buildShilin(B);buildQuadrangle(B);genericCampus(B);buildAcademic(B);
  return {B,world,walker,pressed,passable,floorAt,travelSteps,interacts,forcedLOD,MM,batches,triBatches,
          canTakeOff,flightFloor,outdoorCeiling};
`)(...Object.values(env));
const {B,world,walker,pressed,passable,floorAt,travelSteps,MM}=game;
assert.equal(game.forcedLOD,0,'建筑细节不应改变相邻街景的显示距离');
const solid=new T.MeshBasicMaterial({side:T.DoubleSide});
function surfaces(...keys){
  const objects=[];
  for(const key of keys)for(const lod of [0,1,2,8]){
    const batch=game.triBatches.get(key+'/'+lod);
    if(batch)objects.push(new T.Mesh(batch.geometry(),solid));
    const group=game.batches.get(key+'/b/'+lod);
    if(!group)continue;
    const boxes=new T.InstancedMesh(new T.BoxGeometry(),solid,group.count);
    boxes.instanceMatrix.array.set(group.m);
    boxes.userData.finish=group.a;
    objects.push(boxes);
  }
  return (f,x,y,z,dx,dy,dz,max)=>{
    const origin=new T.Vector3(...f.wp([x,y,z]));
    const dir=new T.Vector3(f.c*dx+f.s*dz,dy,f.c*dz-f.s*dx).normalize();
    const ray=new T.Raycaster(origin,dir,0,max);
    const h=ray.intersectObjects(objects,false)[0];
    if(!h)return;
    const finish=h.object.isInstancedMesh?h.object.userData.finish[h.instanceId*4+3]:
      h.object.geometry.attributes.finish.array[h.face.a*4+3];
    return {finish,d:h.distance};
  };
}
let peak=0,runs=0;
function walk(name,f,points){
  for(const hz of [30,60])for(const way of [points,points.slice().reverse()]){
    const [[x,z],...rest]=f.coords(way),floor=floorAt(x,z);
    assert(passable(x,z),name+' 入口受阻');
    Object.assign(walker,{x,z,floor,y:floor,vx:0,vz:0,vy:0,jump:0,bike:false,fly:false,grounded:true});
    pressed.clear();pressed.add('KeyW');
    for(const [u,v] of rest){
      const distance=()=>Math.hypot(u-walker.x,v-walker.z);
      let remaining=Math.ceil((distance()/env.profile.pace+1)*hz);
      while(distance()>.16){
        const y=walker.floor;
        walker.yaw=Math.atan2(u-walker.x,walker.z-v);
        travelSteps(1/hz);
        const dh=Math.abs(walker.floor-y);
        peak=Math.max(peak,dh);
        assert(dh<.181,name+' 跨级 '+dh);
        assert(--remaining>0,name+' 受阻于 '+[walker.x,walker.z]);
      }
    }
    runs++;
  }
}
const plan=id=>world.buildings.find(b=>b.id===id).p;
function west(a,b,raise){
  const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
  return B.frame(x,z,-Math.atan2(b[1]-a[1],b[0]-a[0]),B.g(x,z)+raise);
}
const p=plan(1381605738),museum=west(p[15],p[14],.825);
const cast=surfaces('2x0');
const hit=(x,y,z=1.2)=>cast(museum,x,y,z,0,0,-1,z+.01);
for(const s of [-1,1]){
  for(const j of [-1,0,1]){
    const x=j*2.312+s*.543;
    for(let i=0;i<4;i++){
      const y=.484+.717*i;
      const pane=hit(x,y),stile=hit(x+s*.422,y);
      assert.equal(pane?.finish,MM.glass,'校史馆门扇玻璃丢失');
      assert.equal(stile?.finish,MM.wood);
      assert(pane.d-stile.d>.045,'木门玻璃没有退入边框');
    }
  }
  for(let j=0;j<6;j++){
    const y=9.05+(j-2.5)*9.56/6;
    assert.equal(hit(s*.433,y)?.finish,MM.metal,'楼梯窗横棂缺失');
    assert.equal(hit(s*.433,y+.36)?.finish,MM.glass,'窗棂封住采光窗');
    assert.equal(hit(s*(1.258*6.89/4+.234),y+.32)?.finish,j?MM.metal:MM.glass,'外列回纹错位');
  }
  assert(!museum.free(s*9.51,6.82),'可穿过立体字底座');
  assert(!museum.free(s*7.057,5.68),'可穿过挡墙');
  walk('沿字台横穿门前步道',museum,[[s*14,7.93],[0,7.93]]);
  walk('斜穿下段石阶至前门',museum,[[s*6.32,7.85],[s*4,4.78],[0,2.19]]);
  walk('两侧上行',museum,[[s*4.65,8.2],[s*4.65,2.34],[0,2.19]]);
}
for(let i=0;i<=40;i++){
  const x=(i-20)*.255;
  assert(Math.abs(museum.floor(x,4.22)-museum.floor(x,5.24))<.001,'休息平台不连续');
  let changes=0,prev=museum.floor(x,2.21);
  for(let k=1;k<=253;k++){
    const y=museum.floor(x,2.21+k*.02);
    assert(y<=prev+.001&&prev-y<=.166,'斜坡上的踏步过高或反坡');
    if(prev-y>.032)changes++;
    prev=y;
  }
  assert.equal(changes,11,'上下两段台阶应有 5 级和 6 级');
}
console.log('明德路校史馆 | 24 格门扇玻璃、6 排回纹、41 条纵向剖面，实走',runs,'次，最大高差',peak.toFixed(3),'米');

// The lower bridge crosses the entrance. The street-facing canopy
// rests on one flared column. Rays at the two ends of each tier should
// see the steel, and a ray halfway up through the hub should see air.
const [nw,,,sw]=plan(1381605740);
const end=[nw[0]+(-324.7-nw[1])*(sw[0]-nw[0])/(sw[1]-nw[1]),-324.7];
const terrace=west(nw,end,1.79).frame(47.88,0),column=terrace.frame(-5.743,6.815);
const gallery=surfaces('2x-5','2x-4','2x-3');
for(let i=0;i<24;i++){
  const a=i*Math.PI/12,dx=Math.cos(a),dz=Math.sin(a);
  assert(!column.free(dx*.854,dz*.854,.012));
  assert(column.free(dx*1.295,dz*1.295,.284),'立柱周围净空不足');
  for(const [h,r] of [[1.5,.555],[12.8,.78],[15.35,1.602],[19.85,4.639*Math.cos(Math.PI/24)-.089]]){
    const q=gallery(column,0,h,0,dx,0,dz,r+.155);
    assert(q&&q.finish===MM.metal&&Math.abs(q.d-r)<.128,'钢柱或格构环不连续 '+[h,i,q?.d]);
  }
}
assert(!gallery(column,0,15.497,0,0,1,0,4.21),'树形柱网架中部被封住');
assert(gallery(column,0,15.497,0,0,1,0,4.46),'柱网格构上方缺少屋顶');
const savedRuns=runs;
let samples=0,adjacent=0;
for(let i=0;i<=220;i++){
  const x=-21.14+.0935*i;
  let prev=terrace.floor(x,9.26);
  for(let j=0;j<=90;j++){
    const z=9.26+j*.093;
    assert(terrace.free(x,z,.284),'楼梯净空受阻 '+[x,z]);
    const h=terrace.floor(x,z);
    adjacent=Math.max(adjacent,Math.abs(h-prev),Math.abs(h-terrace.floor(x+.081,z+.081)));
    prev=h;
    samples++;
  }
}
assert(adjacent<.181,'斜跨灯带时连续跨级 '+adjacent);
for(let j=0;j<=110;j++){
  const x=-19.1+j*.39;
  assert(terrace.free(x,8.447)&&Math.abs(terrace.floor(x,8.447))<.004,'门厅平台中途跌落 '+x);
}
assert(!terrace.free(24.61,8,.024),'平台的临空端缺护栏');
for(const x of [-20,-16.4,-10.8,-5.41,-1.76])
  walk('大活西阶及连廊',terrace,[[x,19.19],[x,8.49],[-14,8.49],[-14,1.63]]);
walk('大活南侧门厅',terrace,[[-17,8.49],[23.84,8.49],[13,8.49],[13,5.24]]);
for(const sign of [-1,1])walk('大活斜向跨灯带',terrace,[
  [-10.814+sign*8.46,19.13],[-10.814-sign*8.46,8.94]]);
console.log('学生文化中心 | 24 向柱身与钢环、',samples,'处楼梯，实走',runs-savedRuns,'次，最大相邻高差',adjacent.toFixed(3),'米');
// East and west doorways, including the strip where the entrance slab
// meets the sloping arcade. A visual opening must also be walkable.
// Include adjacent cells because the full-length wing starts in the
// northern cell. First verify the closed walls on both sides.
for(const z of [-358.9,-346.02]){
  assert(gallery(B,178.4,16.58,z,1,0,0,9),'西墙几何缺失');
  assert(gallery(B,225.2,16.58,z,-1,0,0,9),'东墙几何缺失');
}
for(const z of [-356.53,-354.7,-352.5,-350.7,-348.5]){
  walk('学活东广场至伞柱下',B,[[178.21,z],[227.23,z]]);
  for(let x=178.31;x<226.64;x+=.097){
    const y=floorAt(x,z);
    assert(passable(x,z,.33)&&Math.abs(y-floorAt(x+.05,z))<.133,'入口与架廊接缝 '+[x,z]);
    if(x>181.95&&x<223.25){
      assert(game.outdoorCeiling(x,z)>y+2.65&&game.outdoorCeiling(x,z)<21.1);
      assert(!game.canTakeOff({x,y,z})&&game.flightFloor(x,z)>35,'飞行穿过连廊');
    }
  }
  // At both ceiling heights a ray from the landing reaches the court.
  for(const h of [16.58,17.37]){
    assert(!gallery(B,178.4,h,z,1,0,0,46.8),'西面连廊出现假墙 '+z);
    assert(!gallery(B,225.2,h,z,-1,0,0,46.8),'东门洞被裙房封住 '+z);
  }
}
console.log('学活东西架廊五条横断面通行、透景与净空通过');
