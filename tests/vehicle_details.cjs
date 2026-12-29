// node tests/vehicle_details.cjs
// Exercise the actual fleet, parking LODs and bus interior on the CPU.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const T=require('../assets/three.min.js'),data=require('../assets/world.json');
const read=file=>fs.readFileSync(path.join(__dirname,'..','src',file+'.js'),'utf8');
const shaders=read('shading');
const shapes=shaders.slice(shaders.indexOf('const shapeBank='),shaders.indexOf('function roundedDetail('));
const source=[read('core'),shapes,read('mobility'),read('bus'),`
  const cycleRecord=null,sharedGL='',uniforms={},canvasTex=()=>null,isGrass=()=>false;
  const makeShader=()=>new T.MeshBasicMaterial();
  indexCampusRoads();
  // Supply the marked bays normally added by the surrounding buildings.
  B.carPorts=[{x:238,z:-771,shuttle:true}];
  B.courtCars=[{frame:B.frame(10,0),stretch:1.08},{frame:B.frame(20,0),suv:true,stretch:.93}];
  buildMobility(B);
  const fleet=scene.getObjectByName('通勤车流').children.slice(0,3);
  const parked=fleet.map((_,kind)=>savedMeshes.find(m=>m.obj.userData.parked===kind));
  batches.clear();triBatches.clear();signs.length=0;
  const service=buildCampusBus(B);
  const marker={service,signs,forcedLOD,batches,triBatches,geomOf};
  return {fleet,parked,cabin:busInterior(B),marker};
`].join('\n');
const dom={createElement:()=>({getContext:()=>({fillText(){},fillRect(){}})})};
const {fleet,parked,cabin,marker}=Function('THREE','WORLD','document',source)(T,data,dom);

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
const budgets=[[3370,2106,1290,498],[3450,2186,1330,498],[3834,2394,1366,602]];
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

const parts=cabin.root.children;
assert.equal(parts.length,7,'unexpected extra cabin mesh');
const tris=parts.reduce((sum,m)=>sum+m.geometry.index.count/3*(m.isInstancedMesh?m.count:1),0);
assert(tris<22000,'excessive interior geometry');
const seats=parts.find(m=>m.geometry.type==='BoxGeometry'&&m.geometry.index.count>36);
const {position,normal}=seats.geometry.attributes,seams=new Map();
for(let i=0;i<position.count;i++){
  const key=a.fromBufferAttribute(position,i).toArray().join();
  const n=b.fromBufferAttribute(normal,i).toArray();
  if(seams.has(key))assert.deepEqual(n,seams.get(key),'hard seam across rounded upholstery');
  seams.set(key,n);
}
const rails=parts.find(m=>m.geometry.type==='CylinderGeometry').instanceMatrix;
const rest=rails.array.slice(),before=rails.version;
const display=()=>cabin.display('大工商店',false,'体育场');
cabin.reset();display();display();
assert.equal(rails.version,before,'idle straps uploaded');
cabin.motion(.05,2.3,.31);display();
assert.equal(rails.version,before+1);
const changed=new Set();
for(let i=0;i<rest.length;i++)if(rest[i]!==rails.array[i]){
  changed.add(i>>4);
  assert(rails.updateRanges.some(r=>r.start<=i&&i<r.start+r.count),'stale strap transform');
}
assert.equal(changed.size,8*4,'only the eight hanging handles should swing');
assert(rails.updateRanges.reduce((n,r)=>n+r.count,0)<rest.length/2,'unnecessary full upload');
cabin.reset();
assert(rails.array.every((v,i)=>v===rest[i]),'strap reset drifted');
console.log('PASS  3 road vehicles, 12 parking LODs, 8 moving straps, '+tris+' bus interior triangles');
