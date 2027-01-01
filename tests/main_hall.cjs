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
const {walker:p,pressed,floorAt,passable,travelSteps,walkingView,roof,hall,front,facade,blocks,MM,east,wings,courtyard}=Function(...Object.keys(env),src+`
  // Keep the real room mesh but omit the browser canvas used by its painting.
  hallMaterial=()=>new T.MeshBasicMaterial({side:T.DoubleSide});
  fitStreetGrades();indexCampusRoads();buildMainCourt(B);
  return {courtyard:{wells:groundPaint.filter(a=>a.type==="treewell"),treeList},walker,pressed,floorAt,passable,travelSteps,walkingView,roof:mainHallCeiling,hall:mainHallMesh(),
    east:B.frame(69.07,31.95+(73.12-2.1)/24,PI/2,B.g(-2,25)),
    wings:[0,1,2,8].flatMap(lod=>{
      const k='1x0/',batch=triBatches.get(k+lod),boxes=batches.get(k+'b/'+lod),items=[];
      const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
      if(batch)items.push(new T.Mesh(batch.geometry(),mat));
      if(boxes){
        const mesh=new T.InstancedMesh(new T.BoxGeometry(),mat,boxes.count);
        mesh.instanceMatrix.array.set(boxes.m);mesh.userData.finish=boxes.a;items.push(mesh);
      }
      return items;
    }),
    front:B.frame(-1.86,19.19,.0091,B.g(-2,25)),facade:triBatches.get('0x0/0').geometry(),blocks:batches.get('0x0/b/0'),MM};
`)(...Object.values(env));

// A valid collision gap can still be concealed by the back of a visible
// panel. Cast in the hall's own coordinates through the door and frames.
const {Raycaster,Vector3}=env.THREE,g=hall.geometry;
const size=g.index.array.byteLength+Object.values(g.attributes).reduce((sum,a)=>sum+a.array.byteLength,0);
assert(g.attributes.position.array.every(Number.isFinite));
assert(g.index.array.every(i=>i<g.attributes.position.count));
assert(g.index.count/3<=14216&&size<=291312,'主楼门厅超出细化前的几何预算');
// Check the painted wells on the finished ground against the real tree
// locations, then the new shoots in the vestibule against both walls.
const wells=courtyard.wells.filter(a=>a.p.every(([,z])=>Math.abs(z+7.421)<.8));
assert.equal(wells.length,4);
for(const {p} of wells){
  const x=p.reduce((sum,v)=>sum+v[0]/p.length,0);
  const near=courtyard.treeList.filter(t=>Math.hypot(t.x-x,t.z+7.421)<.003);
  assert.equal(near.length,1);
  for(const [u,v] of p){
    assert(Math.abs(u-x)>.64&&Math.abs(v-near[0].z)>.64,'树池需覆盖格栅');
  }
}
const mark=i=>g.attributes.finish.array[4*i+3];
const vertex=i=>new Vector3().fromBufferAttribute(g.attributes.position,i);
let leaves=0;
for(let i=0;i<g.attributes.position.count;i++){
  if(mark(i)!==8)continue;
  const root=vertex(i);
  const small=root.z< -7;
  for(let j=0;j<5;j++){
    assert.equal(mark(i+j),8+j);
    const {x,y,z}=vertex(i+j),edge=Math.abs(x);
    assert(y>.46);
    if(small)assert(edge>2.434&&edge<3.308&&z> -10.211,'叶子穿过楼梯扶手或后墙');
    else assert(edge<6.13&&z> -5.775,'叶子穿过大厅饰面');
  }
  // Even the terminal leaf must begin on the stem, not near it.
  const first=i-5*(leaves%7)-6;
  const mid=k=>vertex(first+k).add(vertex(first+k+2)).add(vertex(first+k+4)).multiplyScalar(1/3);
  const a=mid(0),axis=mid(1).sub(a),r=root.sub(a);
  const t=r.dot(axis)/axis.lengthSq();
  assert(t>.2&&t<1.0001&&r.distanceTo(axis.multiplyScalar(t))<.0001,'叶柄脱离枝条');
  leaves++;
}
assert(leaves>=1000&&leaves%7===0);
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
// Each gallery panel has three pairs of crossed bars. Check the bars
// themselves and the openings beside them at both heights.
function galleryHit(x,y,z,dy,dz){
  const ray=new Raycaster(new Vector3(x,y,z),new Vector3(0,dy,dz),0,2.24);
  const hit=ray.intersectObject(hall,false)[0];
  return hit&&g.attributes.finish.array[hit.face.a*4+3];
}
for(const bay of [-1.5,-.5,.5,1.5])for(const k of [-1,0,1])for(const y of [4.46,4.736]){
  const x=bay*2.554+k*.558;
  assert.equal(galleryHit(x,y,-4,0,-1),0,'栏板交叉杆缺失');
  for(const side of [-1,1])assert.equal(galleryHit(x+.147*side,y,-4,0,-1),undefined,'栏板透孔被封住');
}
for(const col of [-1,0,1])for(const s of [-1,1]){
  assert.equal(galleryHit(col*3.752+s*.573,5,-3.613,1,0),3,'方格顶筒灯被梁遮挡');
}
console.log('主楼门厅几何与开口通过',g.index.count/3,'个三角形',size,'字节');

// The east wing's three arcades are shared by the elevation and the
// entrance below. Test a glass light, its bevel and the coffer over every
// bay, in particular the recessed spots clear of the octagonal diffuser.
function eastHit(x,y,z,up=false){
  const r=new Raycaster(new Vector3(...east.wp([x,y,z])),
    up?new Vector3(0,1,0):new Vector3(-east.s,0,-east.c),0,up?3.1:1.1);
  const h=r.intersectObjects(wings,false)[0];
  assert(h,'东侧楼构件缺失 '+[x,y,z]);
  return {d:h.distance,finish:h.object.isInstancedMesh?h.object.userData.finish[4*h.instanceId+3]:
    h.object.geometry.attributes.finish.array[4*h.face.a+3]};
}
for(const x of [-2.985,0,2.985]){
  const lamp=eastHit(x,3,1.51,true);
  assert.equal(lamp.finish,MM.lit);
  for(const s of [-1,1]){
    const pane=eastHit(x+s*.681,7.26,1),rim=eastHit(x+s*.987,7.26,1);
    assert.equal(pane.finish,MM.glass);
    assert(pane.d>rim.d+.034,'东侧楼窗边应突出于玻璃');
    for(const t of [-1,1]){
      const spot=eastHit(x+s*.998,3,1.51+t*.622,true);
      assert.equal(spot.finish,MM.lit,'东侧楼灯罩或筒灯被顶板盖住');
      assert(spot.d-lamp.d>.2);
    }
    const edge=eastHit(x+s*1.43,3,1.51,true);
    assert.equal(edge.finish,MM.granite);
    assert(edge.d>1.77&&edge.d<1.79,'内凹灯槽的收边高度异常');
  }
}
console.log('东侧楼三处拱窗、三盏八角灯、十二盏筒灯和叠级檐口通过。');

// From the square the main facade must stand on its own even when
// curtains and frame details are culled. Check the submitted coarse
// faces and solid blocks in the same local frame as the entrance.
const T=env.THREE,material=hall.material;
const skin=new T.Mesh(facade,material),boxes=new T.InstancedMesh(new T.BoxGeometry(),material,blocks.count);
boxes.instanceMatrix.array.set(blocks.m);
const finishes=blocks.a;
function sample(x,y,z=.82,dx=0){
  const direction=dx?new Vector3(dx*front.c,0,-dx*front.s):new Vector3(-front.s,0,-front.c);
  const ray=new Raycaster(new Vector3(...front.wp([x,y,z])),direction,0,.82);
  const hit=ray.intersectObjects([skin,boxes],false)[0];
  assert(hit,'立面缺口 '+[x,y,z]);
  const kind=hit.object===skin?facade.attributes.finish.array[4*hit.face.a+3]:finishes[4*hit.instanceId+3];
  return {kind,d:hit.distance};
}
for(let k=-5;k<=5;k++){
  const end=Math.abs(k)===5,x=end?Math.sign(k)*19.634:k*4.018;
  const wall=sample(x,16.82);
  assert.equal(wall.kind,MM.granite,'窗间墙缺失');
  for(const s of [-1,1]){
    const u=x+s*(end?.28:.816);
    for(const y of [11.2,14.95,18.72,22.04,23.77]){
      const pane=sample(u,y);
      assert.equal(pane.kind,MM.glass,'南立面玻璃被遮挡 '+[u,y]);
      assert(pane.d>wall.d+.1,'窗洞退深不足');
    }
    const side=sample(x+s*(end?.45:1.2),14.95,.312,s);
    assert.equal(side.kind,MM.ashlar,'窗侧缺少石柱返面');
    assert(side.d>.16&&side.d<.26,'窗侧错位');
  }
  assert.equal(sample(x,18.72).kind,end?MM.glass:MM.granite,'两端单窗和中部双窗分格不符');
  assert.equal(sample(x+.11,23.77).kind,MM.glass,'顶层通长上亮被遮挡');
  assert.equal(sample(x,24.27).kind,MM.granite,'顶层窗上实墙缺失');
}
console.log('主楼南立面九组双窗、两端单窗、上亮和两侧石柱返面通过。');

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
