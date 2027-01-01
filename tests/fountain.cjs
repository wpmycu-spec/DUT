// node tests/fountain.cjs
// Exercise both courts’ live animation callbacks without WebGL.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=['core','grading','maincourt','fountains','wedding','libraries','cycling','terraces']
  .map(f=>fs.readFileSync(path.join(__dirname,'../src',f+'.js'),'utf8')).join('\n');
const THREE=require('../assets/three.min.js');
const squad=new Set();
const actors={ready:true,actor(key,{lod}){
  const mesh=new THREE.Group();
  mesh.name=key;squad.add(mesh);
  return {mesh,level(next){lod=next},pose(p){mesh.userData={p,lod}},dispose(){squad.delete(mesh)}}
}};
const {ticks,scene,passable,garden,detail,ponds}=Function('THREE','WORLD','CampusCast',src+`
  fitStreetGrades();indexCampusRoads();buildLibraries(B);
  let quality=2;const visualOptions={conserve:false};
  gardenFountain(B.frame(qingyunPool.x,qingyunPool.z,.1546,4.54));
  return {ticks,scene,passable,garden:qingyunPool,ponds,detail:(q,e)=>{quality=q;visualOptions.conserve=e}};
`)(THREE,require('../assets/world.json'),actors);
const find=name=>scene.getObjectByName('音乐喷泉 · '+name);
const flag=find('五星红旗'),guard=find('国旗护卫队'),water=find('水柱');
assert.equal(ponds.filter(p=>p.circulating).length,2,'音乐喷泉内外池均须保持流动');
assert(passable(119,224)&&passable(101.8,195.6),'喷泉和观礼位置应可通行');
const climate={clock:'auto',clockRevision:0,period:0,hour:0,secondsSince(h){return (this.hour-h)*60}};
const ctx={climate,x:101.8,z:195.6,season:1,night:0,indoor:''};
const {arc,lamp,nozzle}=water.children[0].geometry.attributes;
function frame(t,hour=0,options={}){
  climate.hour=hour;
  for(const tick of ticks)tick(t,.016,{...ctx,...options});
  if(flag.visible){
    assert(flag.geometry.attributes.position.array.every(Number.isFinite));
    const reference=flag.geometry.clone();
    reference.computeVertexNormals();
    assert.deepEqual(flag.geometry.attributes.normal.array,reference.attributes.normal.array);
    reference.dispose();
  }
  assert.equal(squad.size,guard.visible?5:0);
  if(guard.visible){
    assert.deepEqual([...squad].map(o=>o.name),['guardF','guard','guard','guard','guardF']);
    for(const mesh of squad){
      assert.equal(mesh.parent,guard);
      const {p,lod}=mesh.userData;
      assert(lod>=0&&lod<=3);
      for(const s of [-1,1]){
        const {wrist,elbow,knee,ankle,palm,foot}=s>0?p.left:p.right;
        assert([...wrist,...elbow,...knee,...ankle,...palm,...foot].every(Number.isFinite));
        const length=(a,b)=>new THREE.Vector3(...a).distanceTo(new THREE.Vector3(...b));
        const shoulder=[s*(mesh.name==='guardF'?.154:.16324),p.hip[1]+.405,0];
        assert(Math.abs(length(shoulder,elbow)-.216)<.001);
        assert(Math.abs(length(elbow,wrist)-.258)<.001);
        assert(Math.abs(length([s*.087,p.hip[1],0],knee)-.374)<.001);
        assert(Math.abs(length(knee,ankle)-.378)<.001);
      }
    }
    assert(guard.children[0].instanceMatrix.array.every(Number.isFinite));
  }
  if(water.visible)for(const a of [arc,lamp,nozzle])assert(a.array.every(Number.isFinite));
  return flag.visible?flag.position.y:0;
}

// Sample the same local time on arrival and on the following morning.
assert.equal(frame(0,5.99),0);
assert(!guard.visible);
assert.equal(frame(4,6+4/60),0);
assert(guard.visible);
const march=guard.children[0].instanceMatrix.array.slice();
const low=frame(15,6+15/60),mid=frame(26,6+26/60),high=frame(39,6+39/60);
assert(guard.visible&&low>3&&low<mid&&mid<high&&high>15);
assert.notDeepEqual(guard.children[0].instanceMatrix.array,march);
assert([...squad][2].userData.p.left.grip>.7,'中间队员拉绳');
assert([...squad][0].userData.p.right.wrist[1]>1.35,'两侧队员敬礼');
const halfway=y=>assert(Math.abs(y-mid)<1e-6);
assert.equal(frame(48,6.8),high);
assert(guard.visible);
assert.equal(frame(60,7),high);
assert(!guard.visible);
assert.equal(frame(720,18),high);
assert(guard.visible);
halfway(frame(746,18+26/60));
assert.equal(frame(780,19),0);
assert(!guard.visible);
assert.equal(frame(1080,0),0);
halfway(frame(1466,6+26/60,{season:3}));
assert(guard.visible&&water.visible&&arc.getY(0)>6);
halfway(frame(1467,6+26/60,{x:300}));
assert(!guard.visible&&water.visible);
for(const view of [{indoor:'read'},{x:900}]){
  assert.equal(frame(1467,6.5,view),0);
  assert(!guard.visible&&!water.visible);
}

// A stationary sky plays once on approach. Selecting it again restarts the march.
climate.clock='sunrise';
frame(1490,0,{x:300});
assert.equal(frame(1600),0);
assert(guard.visible);
halfway(frame(1626));
assert.equal(frame(1653),high);
assert(!guard.visible);
climate.clockRevision++;
assert.equal(frame(1653),0);
assert(guard.visible);
climate.clock='sunset';climate.clockRevision++;
assert.equal(frame(1700),high);
halfway(frame(1726));
assert.equal(frame(1753),0);
climate.clock='fixed';
assert.equal(frame(1800),high);
assert(!guard.visible&&water.visible);
climate.period=3;
const colours=()=>lamp.array.filter((_,i)=>i%4!==3);
const daylight=colours(),dusk=t=>frame(t,0,{night:1});
assert.equal(dusk(1800),0);
assert.notDeepEqual(colours(),daylight);
const colour=colours(),peak=arc.getY(0);
frame(1800,0,{night:1,season:3});
assert(water.visible&&water.children.every(m=>m.visible));
assert.notDeepEqual(colours(),colour,'雪夜换色不应重启水型');
assert.equal(arc.getY(0),peak);
const uploaded=arc.version;
frame(1800,0,{night:1,season:3});
assert.equal(arc.version,uploaded,'同一帧的倒影不应重复上传');
frame(1800.1,0,{night:1,season:3});
assert.notEqual(arc.getY(0),peak,'冬季水柱应有起伏');
detail(2,true);
frame(1801,0,{night:1,season:3});
assert.equal(water.children[2].geometry.drawRange.count,50);
detail(2,false);
frame(1802,0,{night:1,season:3,h:160});
assert(!water.children[0].visible&&!water.children[2].visible);
dusk(1808);
assert(peak>6&&peak!==arc.getY(0)&&arc.count===nozzle.count&&arc.count===79);
assert.notDeepEqual(colours(),colour);
// Changing the pressure during a long session must not reverse the flow.
dusk(21600);
const phases=Array.from({length:lamp.count},(_,i)=>lamp.getW(i));
dusk(21600.02);
for(const [i,p] of phases.entries()){
  const advance=(lamp.getW(i)-p+1)%1;
  assert(advance>0&&advance<.04);
}
console.log('音乐喷泉与升降旗通过',arc.count,'个喷头');

// The smaller basin shares programs, not mutable per-court state.
const pool=scene.getObjectByName('青云路喷泉 · 水柱');
assert(!pool.visible);
const [wakes,streams,spray]=pool.children;
assert.equal(pool.children.length,3);
const params=streams.geometry.attributes;
for(const part of pool.children){
  assert(part.geometry.isInstancedBufferGeometry);
  assert.equal(part.geometry.instanceCount,33);
  for(const k of ['arc','lamp','nozzle']){
    assert.equal(part.geometry.attributes[k],params[k]);
    assert.equal(params[k].count,33);
  }
}
assert.notEqual(arc,params.arc);
assert.equal(params.lamp.array.byteLength+params.arc.array.byteLength,1056);
const visit=(t,x=11,opts={})=>frame(t,21,{x:garden.x+x,z:garden.z,night:1,...opts});
const lights=()=>params.lamp.array.filter((_,i)=>i%4!==3);
visit(0);
assert(pool.visible&&!water.visible);
const opening=params.arc.array.slice(),gold=lights();
const limit=streams.geometry.boundingSphere;
let reach=0;
for(let step=1;step<=24*60;step++){
  const prev=params.arc.array.slice(),col=lights();
  visit(step/60);
  for(let i=0;i<33;i++){
    const {arc:a,nozzle:n}=params;
    const y=a.getY(i),rise=a.getW(i);
    const lip=i===0?1.123:i<9?1.06:i<17?.556:.536;
    assert(Math.abs(garden.waterY+n.getY(i)+rise-lip)<1e-6,'喷头与水柱未接合');
    const r=Math.hypot(n.getX(i)+a.getX(i),n.getZ(i)+a.getZ(i));
    assert(0<y&&r<garden.radius-.18,'射流落点越过池沿');
    reach=Math.max(reach,r);
    const t=.5-rise/(8*y),p=limit.center.clone().set(
      n.getX(i)+a.getX(i)*t,(4*y*t+rise)*(1-t),n.getZ(i)+a.getZ(i)*t);
    assert(limit.containsPoint(p),'剔除球未包住水柱最高点');
  }
  assert(params.arc.array.every((v,i)=>Math.abs(v-prev[i])<.09),'水型切换跳变');
  assert(lights().every((v,i)=>Math.abs(v-col[i])<.07),'灯色切换跳变');
  if(step===480||step===960)assert.notDeepEqual(lights(),gold);
}
assert.deepEqual(opening,params.arc.array);
assert.deepEqual(lights(),gold);
const settled=params.arc.version;
visit(24);
assert.equal(params.arc.version,settled,'同一帧的倒影不应重复上传');
assert.equal(spray.geometry.drawRange.count,88);
for(const [q,e] of [[0,false],[2,true]]){
  detail(q,e);visit(25);
  assert.equal(spray.geometry.drawRange.count,44);
}
detail(2,false);
visit(26,42);
assert.equal(spray.geometry.drawRange.count,28);
visit(27,76);
assert(!spray.visible&&!wakes.visible&&streams.geometry.instanceCount===17);
visit(28,0,{h:96});
assert(!spray.visible&&streams.geometry.instanceCount===17);
visit(29);
assert(spray.visible&&wakes.visible&&streams.geometry.instanceCount===33);
const summer=lights(),jets=params.arc.array.slice();
visit(29,11,{season:3});
assert(pool.visible&&spray.visible&&wakes.visible);
assert.notDeepEqual(lights(),summer);
assert.deepEqual(params.arc.array,jets);
visit(30,11,{season:3});
assert.notDeepEqual(params.arc.array,jets);
const v=params.arc.version;
for(const options of [[151,{}],[8,{h:170,season:3}],[8,{indoor:'dorm'}]]){
  visit(31,...options);
  assert(!pool.visible&&params.arc.version===v);
}
console.log('青云路 33 个喷头、24 秒循环与远近分档通过，最远落点',reach.toFixed(3),'米');
