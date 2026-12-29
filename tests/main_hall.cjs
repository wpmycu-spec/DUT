// node tests/main_hall.cjs
// The main hall has no map switch. Exercise real collision, ground height
// and the player camera on both sides of the same open doors.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
let eye;
const env={
  THREE:require('../assets/three.min.js'),WORLD:JSON.parse(read('assets/world.json')),
  atob:s=>Buffer.from(s,'base64').toString('latin1'),
  profile:{walked:0,cycled:0,pace:4.9,still:true},elapsed:0,indoor:'',guards:[],
  navigator:{maxTouchPoints:0},matchMedia:()=>({matches:false}),studentDyes:{height:[165,185]},
  fovBase:66,gaze:(...ray)=>{eye=ray}
};
const src=['core','grading','maincourt','mobility','cycling','player']
  .map(name=>read('src/'+name+'.js')).join('\n');
const {walker:p,pressed,floorAt,passable,travelSteps,walkingView,roof,hall}=Function(...Object.keys(env),src+`
  // Keep the real room mesh but omit the browser canvas used by its painting.
  hallMaterial=()=>new T.MeshBasicMaterial({side:T.DoubleSide});
  fitStreetGrades();indexCampusRoads();buildMainCourt(B);
  return {walker,pressed,floorAt,passable,travelSteps,walkingView,roof:mainHallCeiling,hall:mainHallMesh()};
`)(...Object.values(env));

// A valid collision gap can still be concealed by the back of a visible
// panel. Cast in the hall's own coordinates through the door and frames.
const {Raycaster,Vector3}=env.THREE,g=hall.geometry;
const size=g.index.array.byteLength+Object.values(g.attributes).reduce((sum,a)=>sum+a.array.byteLength,0);
assert(g.attributes.position.array.every(Number.isFinite));
assert(g.index.array.every(i=>i<g.attributes.position.count));
assert(g.index.count/3<=14216&&size<=291312,'主楼门厅超出细化前的几何预算');
function firstFinish(x,y,z,dir){
  const r=new Raycaster(new Vector3(x,y,z),new Vector3(0,0,dir));
  const hit=r.intersectObject(hall,false)[0];
  return hit&&g.attributes.finish.array[hit.face.a*4+3];
}
for(const x of [-.5,0,.5]){
  assert.equal(firstFinish(x,1.63,-4,1),undefined,'木门开口被遮挡');
  assert.equal(firstFinish(x,2.371,-10,-1),4,'挂画被边框遮挡');
}
for(const s of [-1,1]){
  assert.equal(firstFinish(s*4.41,1.68,-4,1),5,'玻璃被木框遮挡');
  assert.equal(firstFinish(s*4.41,.34,-4,1),7,'门扇面板缺失');
  assert.equal(firstFinish(s*1.53,2.371,-10,-1),6,'画框斜面缺失');
}
console.log('主楼门厅几何与开口通过',g.index.count/3,'个三角形',size,'字节');

const c=Math.cos(.0091),s=Math.sin(.0091);
const point=(x,z)=>[-1.86+c*x+s*z,19.19-s*x+c*z];
const outside=floorAt(...point(0,8.8));
const near=(actual,expected)=>assert(Math.abs(actual-expected)<1e-5,actual+' vs '+expected);
near(floorAt(...point(0,-2.96)),outside+1.19);
near(floorAt(...point(0,-12.519)),outside+2.342);
assert.equal(roof(...point(0,2.68)),Infinity,'门外应见天光');
for(const [x,z] of [[0,-13.4],[2.184,-10.75],[3.44,-6.36],[-5.501,-6.1],
  [4.31,0],[-4.31,0],[-5.91,-7.43],[6.44,-5.213],[-6.45,-5.35],[-4.912,-4.128]]){
  assert(!passable(...point(x,z),.284),'主楼障碍穿透 '+x+', '+z);
}

let walks=0,cameraCount=0;
function checkCamera(){
  for(const third of [false,true])for(const pitch of [-1.29,-.211,.723]){
    Object.assign(p,{third,pitch});
    walkingView();
    const [x,y,z]=eye;
    assert(eye.every(Number.isFinite),'无效镜头');
    const limit=roof(x,z);
    assert(y<=limit+.001,'镜头穿过顶棚 '+x+', '+z);
    assert(y>=floorAt(x,z,p.floor)+.27,'镜头穿过台阶');
    cameraCount++;
  }
}

function walk(points,hz){
  const [x,z]=points[0],floor=floorAt(x,z);
  Object.assign(p,{x,z,y:floor,floor,vx:0,vz:0,vy:0,jump:0,third:false,grounded:true});
  pressed.clear();pressed.add('KeyW');
  let i=0,rises=0;
  for(const [tx,tz] of points.slice(1)){
    while(Math.hypot(tx-p.x,tz-p.z)>.139){
      p.yaw=Math.atan2(tx-p.x,p.z-tz);
      const h=p.floor;
      travelSteps(1/hz);
      const step=Math.abs(p.floor-h);
      if(step>.10)rises++;
      assert(step<.171,'台阶跳级');
      assert(passable(p.x,p.z,.284,p.floor),'进入实体墙');
      assert(++i<hz*16,'门厅行走受阻 '+p.x+', '+p.z);
      if(i%5===0)checkCamera();
    }
  }
  walks++;
  return rises;
}

for(const hz of [30,60])for(const dir of [1,-1])for(const offset of [-.167,0,.167]){
  const pts=[point(offset,8.8),point(offset,-12.562)];
  if(dir===-1)pts.reverse();
  assert.equal(walk(pts,hz),15,'外七级和内八级应连续');
  // The two outer openings under the gallery are smaller than the middle one.
  // Reach the directories through them, without going through the flowerpots.
  if(offset){
    const x=Math.sign(offset)*4.191;
    const side=[point(0,-3.34),point(x,-3.36),point(x,-7.49)];
    if(dir===-1)side.reverse();
    assert.equal(walk(side,hz),0,'门厅地面不应跨级');
  }
}
// Jump at the door lintel, gallery and top landing with the tallest model.
env.profile.look=1<<10;
for(const z of [.57,-1.74,-6.088,-12.42]){
  const [x,t]=point(0,z),floor=floorAt(x,t);
  for(const yaw of [0,Math.PI/2,Math.PI]){
    Object.assign(p,{x,z:t,yaw,floor,y:floor+.823,jump:.823,grounded:false});
    checkCamera();
  }
}
console.log('主楼门厅双向实走 '+walks+' 次，镜头复核 '+cameraCount+' 次。');
