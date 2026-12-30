// node tests/fountain.cjs
// Exercise the library court's live animation callbacks without WebGL.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=['core','grading','maincourt','libraries','cycling']
  .map(f=>fs.readFileSync(path.join(__dirname,'../src',f+'.js'),'utf8')).join('\n');
const {ticks,scene,passable}=Function('THREE','WORLD',src+`
  fitStreetGrades();indexCampusRoads();buildLibraries(B);
  return {ticks,scene,passable};
`)(require('../assets/three.min.js'),require('../assets/world.json'));
const find=name=>scene.getObjectByName('音乐喷泉 · '+name);
const flag=find('五星红旗'),guard=find('国旗护卫队'),water=find('水柱');
assert(passable(119,224)&&passable(101.8,195.6),'喷泉和观礼位置应可通行');
const climate={clock:'auto',clockRevision:0,period:0,hour:0,dayMinutes:24};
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
  if(guard.visible)for(const mesh of guard.children){
    assert(mesh.count>0&&mesh.count<=mesh.instanceMatrix.count);
    assert(mesh.instanceMatrix.array.every(Number.isFinite));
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
assert(guard.visible&&!water.visible);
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
