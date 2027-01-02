// node tests/vehicle_details.cjs
// Exercise the actual fleet, parking LODs and both passenger cabins on the CPU.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const T=require('../assets/three.min.js'),data=require('../assets/world.json');
const read=file=>fs.readFileSync(path.join(__dirname,'..','src',file+'.js'),'utf8');
const shaders=read('shading');
const shapes=shaders.slice(shaders.indexOf('const shapeBank='),shaders.indexOf('function roundedDetail('));
const source=[read('core'),shapes,read('mobility'),read('wedding'),read('bus'),read('ride'),
  read('arrival').split('const arrivalFilm=')[0],`
  const cycleRecord=null,sharedGL='',uniforms={},canvasTex=()=>null,isGrass=()=>false;
  const gaze=()=>{},makeShader=()=>new T.MeshBasicMaterial();
  indexCampusRoads();
  // Supply the marked bays normally added by the surrounding buildings.
  B.carPorts=[{x:238,z:-771,shuttle:true}];
  B.courtCars=[{frame:B.frame(10,0),stretch:1.08},{frame:B.frame(20,0),suv:true,stretch:.93}];
  B.scooters=[{x:6,y:0,z:5,pitch:0,yaw:0,roll:0,stretch:1,color:'#497182'}];
  buildMobility(B);
  const scooter=savedMeshes.find(m=>m.obj.userData.parked===3);
  const fleet=scene.getObjectByName('通勤车流').children.slice(0,3);
  const parked=fleet.map((_,kind)=>savedMeshes.find(m=>m.obj.userData.parked===kind));
  batches.clear();triBatches.clear();signs.length=0;
  const service=buildCampusBus(B);
  const marker={service,signs,forcedLOD,batches,triBatches,geomOf};
  return {fleet,parked,scooter,loans:cycleStyles.map(twoWheeler),cabin:busInterior(B),marker,buildRide};
`].join('\n');
// No GPU or text rasterizer is needed for the interior geometry.
const gradient=()=>({addColorStop(){}});
const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},
  {get:(o,k)=>o[k]??(()=>{})});
const dom={createElement:()=>({getContext:()=>ctx})};
async function check(CampusCast){
const {fleet,parked,scooter,loans,cabin,marker,buildRide}=
  Function('THREE','WORLD','document','CampusCast',source)(T,data,dom,CampusCast);

// Build each actual station at its roadside angle. Check the highlighted
// name, the printed timetable and what remains when small fittings vanish.
const {service,signs,forcedLOD,batches,triBatches,geomOf}=marker;
assert.equal(forcedLOD,0);
assert.equal(service.stops.length,12);
assert.equal(signs.length,35*service.stops.length);
for(const {name,poleX,poleZ} of service.stops){
  const labels=signs.filter(s=>Math.hypot(s.x-poleX,s.z-poleZ)<.6);
  const names=labels.filter(l=>l.h>l.w*1.5);
  assert.deepEqual(names.map(v=>v.text),service.stops.map(s=>s.name));
  const title=labels.find(v=>v.fg==='#bb3329');
  assert.equal(title?.text,name);
  assert.equal(names.filter(v=>v.fg==='#184550').length,1);
  assert.equal(names.find(v=>v.fg==='#184550').text,name);
  for(const v of names)assert(v.h/v.text.length<.07,'stretched vertical label');
}
const cost=[0,0,0];
for(const b of batches.values())cost[b.lod]+=b.count*geomOf(b.kind).index.count/3;
for(const b of triBatches.values()){
  cost[b.lod]+=b.indexCount/3;
  assert(b.p.subarray(0,b.count*3).every(Number.isFinite));
  for(let i=0;i<b.count*3;i+=3)
    assert(Math.abs(Math.hypot(b.n[i],b.n[i+1],b.n[i+2])/32767-1)<.0001,'bad stop normal');
}
assert.equal(cost.length,3,'isolated furniture left at long distance');
assert(cost[1]>0&&cost[1]<=180*12&&cost[1]+cost[2]<=450*12,'stop signage budget');

// The new profile and trim must fit within the previous triangle budgets.
const budgets=[[2500,1900,1120,480],[2580,1980,1160,480],[3834,2394,1366,602]];
const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
for(const [kind,{obj,rounded}] of parked.entries()){
  assert.equal(obj.material,fleet[kind].material);
  assert.equal(rounded.length,4);
  for(const [lod,g] of rounded.entries()){
    const {position,normal,axle,finish,motion}=g.attributes;
    assert.equal(position,fleet[kind].geometry.attributes.position);
    assert(position.count<=[5756,5916,6556][kind],'excessive exterior vertices');
    assert.equal(motion.getZ(0),-1,'parked lamp must be unlit');
    assert(g.index.count/3<=budgets[kind][lod]);
    const wheels=new Map(),tags=new Set();
    for(const i of new Set(g.index.array)){
      assert(i<position.count);
      assert(Math.abs(a.fromBufferAttribute(normal,i).length()-1)<1e-5,'bad surface normal');
      tags.add(finish.array[i*4+3]);
      const invR=axle.getW(i);
      if(!invR)continue;
      const id=[axle.getX(i),axle.getZ(i)].join();
      const y=position.getY(i),z=position.getZ(i);
      const r=Math.hypot(y-axle.getY(i),z-axle.getZ(i))*invR;
      assert(r<1.00001,'wheel exceeds rolling radius');
      wheels.set(id,Math.min(wheels.get(id)??Infinity,y));
    }
    assert.equal(wheels.size,4);
    for(const y of wheels.values())assert(Math.abs(y-.002)<1e-5,'wheel contact shifted');
    for(const tag of [[2,6,7][kind],9,10])assert(tags.has(tag),'missing glazing, tyre or rim');
    if(!lod)for(const tag of [3,4,11])assert(tags.has(tag),'missing light or brake disc');
    if(kind<2)assert(tags.has(12+kind),'missing projector cover');
    for(let j=0;j<g.index.count;j+=3){
      const i=g.index.array[j];
      if(!axle.getW(i))continue;
      a.fromBufferAttribute(position,i);
      b.fromBufferAttribute(position,g.index.array[j+1]).sub(a);
      c.fromBufferAttribute(position,g.index.array[j+2]).sub(a);
      assert(b.cross(c).lengthSq()>1e-14,'degenerate wheel triangle');
    }
  }
}


// Verify a welded shell by its actual geometric edges. A window corner
// meeting the middle of a longer panel edge leaves a crack in grazing light.
for(const [kind,{rounded}] of parked.slice(0,2).entries()){
  const glass=kind?6:2;
  for(const [level,g] of rounded.entries()){
    const {position:p,finish,axle}=g.attributes,edges=new Map();
    const signs=new Map(),panes=new Set();
    const point=i=>[p.getX(i),p.getY(i),p.getZ(i)];
    const tag=i=>finish.array[i*4+3];
    for(let j=0;j<g.index.count;j+=3){
      const tri=[g.index.getX(j),g.index.getX(j+1),g.index.getX(j+2)];
      const [i,k,l]=tri;
      a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,k);c.fromBufferAttribute(p,l);
      assert(b.sub(a).cross(c.sub(a)).lengthSq()>1e-16,'collapsed panel '+kind+' '+level+' '+j);
      if(tag(i)===18){
        const end=Math.sign(p.getZ(i));
        signs.set(end,(signs.get(end)||0)+1);
      }
      if(tag(i)===glass){
        assert(tri.every(v=>axle.getZ(v)===axle.getZ(i)),'mixed glass/trim data');
        if(axle.getZ(i))panes.add(axle.getZ(i));
      }
      if(tag(i)!==glass&&tag(i)!==1)continue;
      for(let n=0;n<3;n++){
        const u=point(tri[n]),v=point(tri[(n+1)%3]);
        if(Math.max(u[1],v[1])<1.01||Math.max(Math.abs(u[0]),Math.abs(v[0]))>.851)continue;
        const start=u.join(),end=v.join(),key=start<end?start+'|'+end:end+'|'+start;
        const entry=edges.get(key)||{count:0,winding:0};
        entry.count++;
        entry.winding+=start<end?1:-1;
        edges.set(key,entry);
      }
    }
    assert.equal(signs.get(-1),2);
    assert.equal(signs.get(1),2);
    if(level<2)assert.deepEqual([...panes].sort(),[1,2,3]);
    assert(edges.size>20);
    for(const [key,value] of edges)assert.deepEqual(value,{count:2,winding:0},'open roof '+kind+' '+level+' '+key);
  }
}

// All 27 parked scooters share this profile. Both tyres must touch the
// grade at each distance. Check the entire mesh including the vented
// basket and handlebar trims, not just the wheel faces.
assert.equal(scooter.obj.material,fleet[0].material);
const sum=new T.Vector3(),normalAt=new T.Vector3();
for(const [lod,g] of scooter.rounded.entries()){
  const {position,normal,axle,finish,motion}=g.attributes;
  assert.strictEqual(position,scooter.rounded[0].attributes.position);
  assert.equal(motion.getZ(0),-1);
  assert(position.count<=2800&&g.index.count/3<=[4400,1550,580,220][lod]);
  const wheels=new Set(),seen=new Set();
  for(let j=0;j<g.index.count;j+=3){
    const i=g.index.getX(j),k=g.index.getX(j+1),h=g.index.getX(j+2);
    a.fromBufferAttribute(position,i);
    b.fromBufferAttribute(position,k).sub(a);
    c.fromBufferAttribute(position,h).sub(a);
    b.cross(c);sum.setScalar(0);
    for(const id of [i,k,h]){
      assert(id<position.count);
      assert.equal(finish.getW(id),finish.getW(i));
      assert(Math.abs(normalAt.fromBufferAttribute(normal,id).length()-1)<1e-5);
      sum.add(normalAt);
      if(axle.getW(id)>0&&position.getY(id)<.00101)wheels.add(axle.getZ(id));
      seen.add(id);
    }
    assert(b.lengthSq()>1e-17&&b.dot(sum)>0,'scooter winding');
  }
  assert.equal(wheels.size,2);
  if(!lod)assert.equal(seen.size,position.count);
}

// The five rental profiles keep the contact ring and both wheel
// centres at every distance. Even the smallest turned trims should have
// usable normals and consistent winding, with no idle vertex allocations.
assert.equal(loans.length,5);
for(const [kind,body] of loans.entries()){
  const electric=kind>=3;
  const {position,normal,finish,axle}=body.attributes;
  const levels=[body.index.array,...body.userData.detail];
  const limits=electric?[5900,1900,910,380]:[4900,1580,830,320];
  for(const [lod,indices] of levels.entries()){
    const bottom=new Map(),seen=new Set(),tags=new Set(),outer=new Set();
    assert(indices.length/3<=limits[lod]);
    if(lod)assert(indices.length<levels[lod-1].length);
    for(let j=0;j<indices.length;j+=3){
      const i=indices[j],u=indices[j+1],v=indices[j+2];
      a.fromBufferAttribute(position,i);
      b.fromBufferAttribute(position,u).sub(a);
      c.fromBufferAttribute(position,v).sub(a);
      b.cross(c);sum.set(0,0,0);
      for(const id of [i,u,v]){
        assert(id>=0&&id<position.count&&Number.isInteger(id));
        assert(Math.abs(normalAt.fromBufferAttribute(normal,id).length()-1)<1e-5);
        sum.add(normalAt);seen.add(id);
        tags.add(finish.array[4*id+3]);
        if(axle.getW(id)){
          const z=axle.getZ(id);
          assert(Math.abs(Math.abs(z)-(electric?.519:.517))<1e-6);
          bottom.set(z,Math.min(bottom.get(z)??1,position.getY(id)));
          const r=Math.hypot(position.getY(id)-axle.getY(id),position.getZ(id)-z);
          if(Math.abs(r*axle.getW(id)-1)<1e-5)outer.add(id);
        }
      }
      assert(b.lengthSq()>1e-17&&b.dot(sum)>0,'rental winding '+kind+'/'+lod+'/'+j);
    }
    assert.equal(bottom.size,2);
    assert.equal(outer.size,lod>=2?64:128,'tyre samples');
    for(const y of bottom.values())assert(Math.abs(y-.001)<1e-6,'missing tyre contact');
    if(!lod){
      assert.equal(seen.size,position.count);
      for(const tag of [1,9,10])assert(tags.has(tag));
      assert.equal(tags.has(14),electric);
      assert.equal(tags.has(17),kind===4);
    }
  }
}
// From head on and around both wings, the lights must stay in front of
// the body paint. Also check the return toward the boot on either side.
for(const kind of [0,1]){
  const mesh=new T.Mesh(parked[kind].rounded[0],new T.MeshBasicMaterial({side:T.DoubleSide}));
  const finish=mesh.geometry.attributes.finish;
  for(const side of [-1,1])for(const [x,y,z,dx,dz,tag] of [
    [.584,.592+.065*kind,2.7,0,-1,12+kind],[.533,.63,-2.61,0,1,4],
    [1.36,.597+.065*kind,2.125,-side,0,0],[1.36,.65,-2.141,-side,0,4]
  ]){
    const ray=new T.Raycaster(new T.Vector3(side*x,y,z),new T.Vector3(dx,0,dz));
    const [hit]=ray.intersectObject(mesh,false);
    assert(hit,'light missing');
    assert.equal(finish.array[hit.face.a*4+3],tag,'paint obscures the lamp');
  }
}

// A continuous lower trim strip used to cross the minibus wheel arches.
// Probe at the height of the strip and at the shoulder from both sides.
const coach=new T.Mesh(parked[2].rounded[0],new T.MeshBasicMaterial({side:T.DoubleSide}));
for(const side of [-1,1])for(const z of [-1.723,1.667])for(const sign of [-1,1]){
  for(const [height,offset] of [[.395,.346],[.649,.189]]){
    const origin=new T.Vector3(side*2,height,z+sign*offset);
    const ray=new T.Raycaster(origin,new T.Vector3(-side,0,0));
    const [hit]=ray.intersectObject(coach,false);
    const color=coach.geometry.attributes.finish;
    assert(hit&&color.getX(hit.face.a)<.25,'body paint or trim visible through tyre');
  }
}

// The driver is a normal campus actor. Measure both hands on the skinned
// surface, in the frame of the rim, independently of the animation targets.
function driverMesh(root,key,maxVertices,maxTriangles){
  const meshes=[];
  root.traverse(m=>{if(m.isSkinnedMesh)meshes.push(m)});
  const actor=root.getObjectByName(key),outline=meshes.find(m=>m!==actor);
  assert(actor?.isSkinnedMesh&&meshes.length===2,key+' driver and outline');
  assert(outline.geometry===actor.geometry&&outline.skeleton===actor.skeleton,'unshared driver outline');
  const g=actor.geometry;
  assert(g.attributes.position.count<=maxVertices&&g.index.count/3<=maxTriangles,key+' driver budget');
  return actor;
}
function checkGrip(mesh,toWheel,radius,tube,angle){
  const frame=toWheel.clone().multiply(mesh.matrixWorld),v=new T.Vector3();
  const {position,skinIndex}=mesh.geometry.attributes;
  for(const [side,sign] of [['L',-1],['R',1]]){
    const mark=new T.Vector3(sign*radius*Math.cos(angle),radius*Math.sin(angle),0);
    const groups=['Hand','Knuckles','Thumb','Digits'].map(name=>name+side);
    const bones=groups.map(name=>mesh.skeleton.bones.findIndex(b=>b.name===name));
    const minDistance=groups.map(()=>Infinity),toMark=groups.map(()=>Infinity);
    for(let i=0;i<position.count;i++){
      const k=bones.indexOf(skinIndex.getX(i));
      if(k<0)continue;
      v.fromBufferAttribute(position,i);
      mesh.applyBoneTransform(i,v).applyMatrix4(frame);
      const distance=Math.hypot(Math.hypot(v.x,v.y)-radius,v.z);
      minDistance[k]=Math.min(minDistance[k],distance);
      toMark[k]=Math.min(toMark[k],v.distanceTo(mark));
    }
    for(const [k,name] of groups.entries()){
      const gap=minDistance[k]-tube;
      // The guard's palm is arched 4 mm back from the contacting knuckles.
      const tolerance=k===0&&mesh.name==='guard' ? .005 : .0015;
      assert(toMark[k]<.04&&gap>-.0015&&gap<tolerance,
        mesh.name+' '+name+' rim gap: '+(gap*1000).toFixed(2)+' mm');
    }
  }
}
function headYaw(mesh){
  return new T.Euler().setFromRotationMatrix(mesh.skeleton.getBoneByName('Skull').matrixWorld).y;
}

const parts=cabin.root.children.slice();
assert.equal(parts.length,7,'unexpected extra cabin mesh');
const tris=parts.reduce((sum,m)=>sum+m.geometry.index.count/3*(m.isInstancedMesh?m.count:1),0);
assert(tris<=19960,'coach interior grew beyond its original triangle budget');
const station=cabin.root.getObjectByName('校车驾驶位');
const weight=station.geometry.attributes.steering.array;
assert.deepEqual(new Set(weight),new Set([0,1]),'only the wheel should turn on the station');
const shader={uniforms:{},fragmentShader:"",vertexShader:'#include <beginnormal_vertex>\n#include <begin_vertex>'};
station.material.onBeforeCompile(shader);
const pose=shader.uniforms.coachPose.value;
assert.deepEqual(pose.toArray(),[1,0]);
const display=()=>{
  cabin.display('1949咖啡厅',false,'体育场',1,.05);
  cabin.root.updateMatrixWorld(true);
};
display();
const guard=driverMesh(cabin.root,'guard',43000,67000);
// Undo the steering column rake and the shader rotation about the hub.
const hub=new T.Matrix4().makeRotationX(.68).multiply(new T.Matrix4().makeTranslation(.45,-1.271,1.952));
function checkCoach(){
  const steer=Math.atan2(pose.y,pose.x),yaw=headYaw(guard);
  assert(Math.abs(Math.hypot(pose.x,pose.y)-1)<1e-6);
  assert(Math.abs(yaw-.28*steer)<1e-5,'guard should follow the wheel with a gentler head turn');
  checkGrip(guard,new T.Matrix4().makeRotationZ(-steer).multiply(hub),.194,.017,.341);
}
checkCoach();
// Sightlines in the seat's own frame. The labelled part of the board
// has to clear the rails even at the two extremes of the suspension.
cabin.root.updateMatrixWorld(true);
const solids=parts.filter(mesh=>!mesh.material.transparent);
const withDriver=[...solids,guard],guardBounds=new T.Box3().setFromObject(guard,true);
const signsOnBoard=solids.filter(mesh=>mesh.geometry.type==='PlaneGeometry');
assert.equal(signsOnBoard.length,2);
for(const lean of [-1,0,1]){
  const eye=new T.Vector3(.446+.011*lean,1.681-.008*lean,.121);
  const nearest=v=>{
    const ray=new T.Raycaster(eye,v.sub(eye).normalize());
    return ray.intersectObjects(ray.ray.intersectsBox(guardBounds)?withDriver:solids,false)[0]?.object;
  };
  assert(nearest(new T.Vector3(-.46,1.685,-1.587))===guard,'driver obscured');
  for(const board of signsOnBoard){
    const {width,height}=board.geometry.parameters;
    for(let i=-9;i<=9;i++)for(const j of [-1,0,1]){
      const p=new T.Vector3(i*width*.051,j*height*.312,0).applyMatrix4(board.matrixWorld);
      assert(nearest(p)===board,`obscured stop name at ${p.toArray()}`);
    }
  }
}
const seats=parts.find(m=>m.geometry.type==='BoxGeometry'&&m.geometry.index.count>36);
assert.deepEqual([1,2,3,4,5].map(k=>seats.geometry.attributes.seatPart.array.filter(v=>v===k).length),
  [9,9,9,9,8],'seat cushions, covers, shells and pockets');
const {position,normal}=seats.geometry.attributes,seams=new Map();
for(let i=0;i<position.count;i++){
  const key=a.fromBufferAttribute(position,i).toArray().join();
  const n=b.fromBufferAttribute(normal,i).toArray();
  if(seams.has(key))assert.deepEqual(n,seams.get(key),'hard seam across rounded upholstery');
  seams.set(key,n);
}
const rails=parts.find(m=>m.geometry.type==='CylinderGeometry').instanceMatrix;
const rest=rails.array.slice(),before=rails.version;
cabin.reset();display();display();
assert.equal(rails.version,before,'idle straps uploaded');
cabin.motion(.05,2.3,.31);display();
assert(pose.y<0,'right turn');
checkCoach();
assert.equal(rails.version,before+1);
const changed=new Set();
for(let i=0;i<rest.length;i++)if(rest[i]!==rails.array[i]){
  changed.add(i>>4);
  assert(rails.updateRanges.some(r=>r.start<=i&&i<r.start+r.count),'stale strap transform');
}
assert.equal(changed.size,8*4,'only the eight hanging handles should swing');
assert(rails.updateRanges.reduce((n,r)=>n+r.count,0)<rest.length/2,'unnecessary full upload');
cabin.reset();display();
assert.deepEqual(pose.toArray(),[1,0]);
for(const side of [-1,1]){
  for(let i=0;i<14;i++)cabin.motion(.05,-.6,-side*1.7,4);
  display();
  assert(side*pose.y>.44,'steering lock');
  checkCoach();
}
cabin.reset();display();checkCoach();
assert(rails.array.every((v,i)=>v===rest[i]),'strap reset drifted');
cabin.dismiss();
assert(!cabin.root.getObjectByName('guard'));
assert(service.board(service.stops[0].id));
service.sample(0);
const passengerDriver=driverMesh(service.cabin,'guard',43000,67000);
let released=0;
passengerDriver.material.addEventListener('dispose',()=>released++);
assert(service.leave()&&!service.cabin.visible&&!service.cabin.getObjectByName('guard'));
assert.equal(released,1,'on leaving the coach release the driver');

// Arrival uses a different actor, a thicker rim and a separate steering mesh.
let tick;
const ride=await buildRide({tick:f=>tick=f,add(){}});
ride.root.visible=true;
const wheel=ride.root.getObjectByName('方向盘');
for(const steer of [0,-.16,.16,-.34,.34]){
  ride.update(10,2,5,.8,.2,false,0,4,steer/1.5);
  ride.root.updateMatrixWorld(true);
  const driver=driverMesh(ride.root,'xiacheng',60000,91000);
  assert(Math.abs(wheel.rotation.z-steer)<1e-6);
  if(steer)assert(headYaw(driver)*steer<0,'arrival driver should look into the turn');
  checkGrip(driver,wheel.matrixWorld.clone().invert(),.183,.021,.36);
}
const summer=ride.root.getObjectByName('xiacheng');
summer.material.addEventListener('dispose',()=>released++);
ride.root.visible=false;tick();
assert(!ride.root.getObjectByName('xiacheng')&&released===2,'walking chapter retained driver');
ride.root.visible=true;tick();
assert(driverMesh(ride.root,'xiacheng',60000,91000)!==summer,'seek remount');
ride.release();tick();
assert(!ride.root.getObjectByName('xiacheng'),'end of ride retained driver');
console.log('PASS  3 road vehicles, 36 parking LODs including scooter and 5 rentals, 8 moving straps, '+tris+' bus interior triangles, 2 skinned drivers');
}
require('./character_fixture.cjs').loadCharacters().then(check).catch(e=>{console.error(e);process.exitCode=1});
