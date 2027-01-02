// node tests/axis_survey.cjs
// Exercise every route in both directions, with the real building mesh,
// collision index, player steps and camera. No DOM or renderer is needed.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const THREE=require('../assets/three.min.js');
let eye,festive=false;
const env={
  THREE,WORLD:JSON.parse(read('assets/world.json')),
  atob:s=>Buffer.from(s,'base64').toString('latin1'),
  profile:{walked:0,cycled:0,pace:4.9,still:true},elapsed:0,indoor:'',guards:[],
  navigator:{maxTouchPoints:0},matchMedia:()=>({matches:false}),
  studentDyes:{height:[165,185]},fovBase:66,gaze:(...ray)=>{eye=ray},
  eventsUI:{plazaFlags:()=>festive}
};
const source=['core','grading','maincourt','mobility','cycling','player']
  .map(m=>read('src/'+m+'.js')).join('\n');
const game=Function(...Object.keys(env),source+`
  fitStreetGrades();indexCampusRoads();buildMainCourt(B);
  return {B,MM,ticks,scene,walker,pressed,travelSteps,walkingView,passable,floorAt,
    outdoorCeiling,flightFloor,canTakeOff,batches,triBatches};
`)(...Object.values(env));
const {B,MM,walker:p,pressed,passable,floorAt,outdoorCeiling}=game;
const east=31.95+(73.12-2.1)/24;
const front=B.frame(-1.86,19.19,.0091);
const links=[-50.9,54.36].map(x=>front.frame(x,-.46));
const north=B.frame(-2.319,-18.716,Math.PI+.0091);
const close=(a,b)=>assert(Math.abs(a-b)<1e-5,a+' ≠ '+b);

// A horizontal sightline should cross both mouths and the low door
// heads. This catches an uncut plinth or glass sheet with no collision.
const meshes=[],facade=[],material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
const nearby=k=>/^(-?1|0)x0\//.test(k);
for(const [k,batch] of game.triBatches){
  if(!nearby(k))continue;
  const mesh=new THREE.Mesh(batch.geometry(),material);
  meshes.push(mesh);
  if(k.startsWith('0x0/'))facade[batch.lod]=mesh;
}
for(const [k,batch] of game.batches){
  if(!nearby(k)||batch.kind!=='b')continue;
  const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(),material,batch.count);
  mesh.instanceMatrix.array.set(batch.m);
  meshes.push(mesh);
}
function sight(from,to,y){
  const a=new THREE.Vector3(from[0],y,from[1]),b=new THREE.Vector3(to[0],y,to[1]);
  const ray=new THREE.Raycaster(a,b.clone().sub(a).normalize(),0,a.distanceTo(b));
  const hit=ray.intersectObjects(meshes,false)[0];
  assert(!hit,'通道被实体遮挡 '+hit?.point.toArray());
}
function covered(x,z){
  assert(Number.isFinite(outdoorCeiling(x,z)),'檐下缺少限高 '+[x,z]);
  assert(!game.canTakeOff({x,z,y:floorAt(x,z)}));
  assert(game.flightFloor(x,z)>16,'飞行穿过楼板');
}

// At 175 m one 24-bit depth increment is about 1 cm for a 0.18 m near
// plane. Aim through the actual detail meshes. The bare glass must still
// cover each opening when the two finer detail tiers drop away.
function windowLayers(x,y){
  const ray=new THREE.Raycaster(new THREE.Vector3(...front.wp([x,y,.35])),
    new THREE.Vector3(-front.s,0,-front.c),0,.35);
  const hits=ray.intersectObjects([facade[0],facade[1],facade[2]],false);
  assert(hits.length,'窗洞缺面 '+[x,y]);
  const kinds=hits.map(h=>h.object.geometry.attributes.finish.array[h.face.a*4+3]);
  assert.equal(kinds.at(-1),MM.glass,'窗洞背衬或玻璃重叠 '+[x,y]);
  assert.equal(hits.at(-1).object,facade[0],'远景玻璃丢失 '+[x,y]);
  assert(.35-hits.at(-1).distance>.05,'玻璃太靠近实体墙 '+[x,y]);
  for(let i=1;i<hits.length;i++)
    assert(hits[i].distance-hits[i-1].distance>.045,'窗框或帘布叠面 '+[x,y,kinds]);
  return kinds;
}
let shades=0,open=0;
for(let k=-5;k<=5;k++){
  const end=Math.abs(k)===5,x=end?Math.sign(k)*19.634:k*4.018;
  for(const side of end?[0]:[-1,1]){
    const u=x+side*.808;
    assert.deepEqual(windowLayers(u+.163,23.73),[MM.flat,MM.glass],'顶层上亮卷帘');
    assert.deepEqual(windowLayers(u-.009,18.71),[MM.metal,MM.glass],'窗扇竖框');
    for(const dx of [-.304,.304]){
      const kinds=windowLayers(u+dx,18.713);
      if(kinds[0]===MM.flat){
        assert.deepEqual(kinds,[MM.flat,MM.glass],'褶帘覆盖了相邻窗扇');
        shades++;
      }else{
        assert.deepEqual(kinds,[MM.glass],'窗扇被遮挡');
        open++;
      }
    }
  }
}
assert(shades>0&&open>=20,'成对窗扇应同时保留帘布和透光面');
console.log('主楼南窗 20 处上亮、20 处竖框与 40 扇下窗分层通过。');
for(const frame of links){
  for(const x of [-1.68,0,1.68]){
    for(const y of [.19,1.68,3.749])sight(frame.pt(x,.977),frame.pt(x,-8.533),y);
    for(let z=-7.9;z<0;z+=.37){
      const [u,v]=frame.pt(x,z);
      assert(passable(u,v,.35),'门洞撞墙 '+[u,v]);
      close(floorAt(u,v),0);covered(u,v);
    }
  }
  for(const s of [-1,1]){
    assert(!passable(...frame.pt(s*2.78,-3.96),.284),'穿过桥墩');
    assert(!passable(...frame.pt(s*.928,-9.358),.284),'入口石球未挡车');
  }
}
for(const dz of [-.263,0,.263])sight([54.32,east+dz],[74.68,east+dz],2.391);
for(let x=58.21;x<71.75;x+=.291)covered(x,east);
close(floorAt(56.73,east),.34);
close(floorAt(60.79,east),.34);
close(floorAt(64.71,east),1.19);
close(floorAt(70.61,east),1.19);
assert(!passable(59.62,east+2.72,.284),'楼梯两侧应封闭');
assert(!passable(66.8,east-4.93,.284),'侧墙穿透');
const roofs=B.data.buildings.find(o=>o.id===547580516).roofSections;
assert(roofs.every(([p,y,clear=y])=>p.length>=3&&y>0&&clear>=y));
assert(roofs.some(([,y])=>y>26)&&roofs.some(([,y])=>y>17&&y<18));
assert(game.flightFloor(...north.pt(0,2.09))>5.96,'北入口檐口飞行穿透');
for(const x of [-2.631,0,2.631]){
  assert(!passable(...north.pt(x,1.39),.284),'北侧门扇碰撞缺失');
  close(floorAt(...north.pt(x,2.153)),1.944);
  close(floorAt(...north.pt(x,6.25)),0);
}

let runs=0,probes=0;
function walk(from,to,hz,steps){
  const [x,z]=from,[tx,tz]=to,y=floorAt(x,z);
  Object.assign(p,{x,y,z,floor:y,vx:0,vz:0,vy:0,fly:false,bike:false,grounded:true,
    third:false,jump:0,yaw:Math.atan2(tx-x,z-tz)});
  pressed.clear();pressed.add('KeyW');
  let count=0,frame=0;
  while(Math.hypot(tx-p.x,tz-p.z)>.185){
    const previous=p.floor;
    game.travelSteps(1/hz);
    assert(passable(p.x,p.z,.284,p.floor),'穿墙 '+[p.x,p.z]);
    const rise=Math.abs(p.floor-previous);
    assert(rise<.171,'台阶跳级 '+[p.x,p.z,rise]);
    if(rise>.13)count++;
    assert(++frame<hz*18,'行走受阻 '+[p.x,p.z]);
    if(frame%5)continue;
    for(const third of [false,true])for(const pitch of [-1.24,-.19,.811]){
      Object.assign(p,{third,pitch});
      game.walkingView(1/hz);
      const [u,h,v]=eye;
      assert(eye.every(Number.isFinite));
      assert(h<=outdoorCeiling(u,v)+.001,'镜头越过檐口 '+[u,v,h]);
      assert(h>=floorAt(u,v,p.floor)+.259,'镜头掉入台阶 '+[u,v,h]);
      probes++;
    }
  }
  assert.equal(count,steps);
  runs++;
}
for(const hz of [30,60])for(const direction of [1,-1]){
  function run(a,b,count){walk(...(direction===1?[a,b]:[b,a]),hz,count)}
  for(const delta of [-.212,0,.212]){
    for(const q of links)run(q.pt(delta,10.211),q.pt(delta,-17.411),0);
    run([38.12,east+delta],[87.38,east+delta],14);
  }
  for(const x of [-5.676,0,5.676])run(north.pt(x,7.774),north.pt(x,2.082),12);
  for(const s of [-1,1])run(north.pt(s*13.219,.511),north.pt(s*7.677,.511),12);
}

// Flags belong to the graduation and welcome events. Their removal
// must leave the same ten pole bases and the same walkable surfaces.
const flags=game.scene.getObjectByName('主楼广场节庆红旗');
assert(flags);
const garden=B.frame(-5.38,100.75,-.0431);
for(const season of [0,1,2,3])for(festive of [false,true,false]){
  const ctx={x:-5.9,z:114.01,h:1.71,indoor:'',season,night:0};
  for(const tick of game.ticks)tick(1.87,.016,ctx);
  assert.equal(flags.visible,festive,'活动旗帜显隐 '+[season,festive]);
  for(const side of [-1,1])for(let k=0;k<5;k++)
    assert(!passable(...garden.pt(side*(3.351+k*3.908),-12.364),.284));
}
console.log('主楼两翼穿堂、东侧楼门厅及北面阶梯共 '+runs+' 次通行及 '+probes+' 次镜头复核，四季旗杆与活动显隐通过。');
