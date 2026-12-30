// Run with node tests/tube_traffic.cjs. Exercise the actual vehicle batches,
// map and road geometry on the CPU, with no browser or WebGL context.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const T=require('../assets/three.min.js'),data=require('../assets/world.json');
const read=file=>fs.readFileSync(path.join(__dirname,'..','src',file+'.js'),'utf8');
const shaders=read('shading');
const shapes=shaders.slice(shaders.indexOf('const shapeBank='),shaders.indexOf('function roundedDetail('));
function build(west){
  const source=[read('core'),shapes,west?read('west'):'',read('mobility'),`
    const sharedGL='',uniforms={},canvasTex=()=>null,isGrass=()=>false;
    const makeShader=()=>new T.MeshBasicMaterial();
    if(typeof adjustWestTerrain==='function')adjustWestTerrain();
    indexCampusRoads();
    const n=ticks.length;
    buildMobility(B);
    const update=ticks.slice(n),root=scene.getObjectByName('通勤车流');
    return {traffic:B.traffic,camera,root,update,ground:B.floor.bind(B),
      tube:typeof boyuanTube==='undefined'?null:boyuanTube,
      preset(q,saver){quality=q;visualOptions.conserve=saver}
    };
  `].join('\n');
  const dom={createElement:()=>({getContext:()=>({fillText(){}})})};
  return Function('THREE','WORLD','document','quality','visualOptions',source)(
    T,JSON.parse(JSON.stringify(data)),dom,1,{conserve:false});
}
const {traffic,camera,root,update,tube,preset}=build(true);
const base=build(false);
const signatures=fleet=>fleet.all.map(c=>[c.id,c.kind,c.s,c.speed,c.cruise,c.paint.getHex()]);
assert.deepEqual(signatures(traffic),signatures(base.traffic),'changed the campus routes');
assert.equal(traffic.lanes.length,8);assert.equal(traffic.all.length,88);
for(const lane of traffic.lanes){
  const scratch={},start=lane.at(0),L=lane.length;
  for(const s of [L-.01,2,L/2,-1.52,0,L+1.52,-L,3*L]){
    const p=lane.at(s);
    assert.equal(lane.at(s,scratch),scratch);
    assert.deepEqual(scratch,p);
    assert(Number.isFinite(p.x+p.z));
  }
  assert.deepEqual(lane.at(-L),start);
  assert.deepEqual(lane.at(L),lane.open?lane.at(L+1):start);
}
assert.equal(base.traffic.tube,undefined,'standalone mobility needs no tunnel');
assert(tube&&traffic.tube?.length,'missing underpass');
const {tube:cars,nearby,blocked,players,walkers}=traffic;
const t=cars[0].lane;
const [sedan,wagon,coach,glow]=root.children,mat=new T.Matrix4(),wheel=new T.Vector3();
const {abs,max,min,sign}=Math,lanes=[-10.01,-6.53,-3.05,3.05,6.53,10.01];
assert.deepEqual([...new Set(cars.map(c=>c.d))].sort((a,b)=>a-b),lanes);
function tick(x,h,z,u,v,dt,person){
  camera.position.set(x,h,z);camera.aspect=16/9;camera.fov=62;
  camera.lookAt(u,h-.27,v);camera.updateProjectionMatrix();
  for(const fn of update)fn(0,dt,{x,h,z,camera,night:0,person});
  assert.equal(glow.count,sedan.count+wagon.count+coach.count);
  for(const m of root.children)assert(m.count<=m.instanceMatrix.count,'instance capacity');
}
function view(s,d,a,b,dt=.125,person){
  const [x,z]=t.pt(s,d);
  tick(x,t.floor(s,d)+1.65,z,...t.pt(a,b),dt,person);
}
// Emulate the renderer consuming updates only on drawn frames. A camera
// cut can shrink a batch, reuse its slots and grow it again between draws.
const copies=new Map();
for(const mesh of root.children){
  for(const attr of [mesh.instanceMatrix,mesh.instanceColor,mesh.geometry.attributes.motion]){
    if(attr)copies.set(attr,{mesh,version:attr.version,data:attr.array.slice()});
  }
}
let paintChanges=0;
function draw(){
  for(const [attr,copy] of copies){
    const {mesh,data}=copy;
    if(!mesh.visible)continue;
    if(attr.version!==copy.version){
      assert.equal(attr.updateRanges.length,1,'expected one merged vehicle update');
      const [{start,count}]=attr.updateRanges;
      assert(start>=0&&count>0&&start+count<=data.length);
      data.set(attr.array.subarray(start,start+count),start);
      copy.version=attr.version;
      attr.clearUpdateRanges();
      if(attr===mesh.instanceColor)paintChanges++;
    }
    const n=mesh.count*attr.itemSize;
    assert.deepEqual(data.subarray(0,n),attr.array.subarray(0,n),'stale vehicle instance');
  }
}
let covers=0,lit=0,arrivals=0,departures=0,maxGap=0,minHeadway=Infinity;
for(let i=0;i<1200;i++){
  const dir=i%4<2?-1:1,s=t.first+(i*97%934);
  preset(i%3===0?1:0,i%3===2);
  const previous=cars.map(c=>c.s);
  view(s,12.19*dir,s+(i%2?31:-31),dir*6.53);
  if(i%13>=4)draw();
  for(const [j,c] of cars.entries()){
    const delta=(c.s-previous[j])*c.dir,L=t.last-t.first;
    const ahead=((c.leader.s-c.s)*c.dir+L)%L;
    assert(c.d*c.dir<0&&c.speed>0&&c.speed<=50/3.6);
    assert(delta>0&&delta<1.74||delta<0&&delta+L<1.74,'direction or wrap');
    minHeadway=min(minHeadway,ahead);
    if(delta>0&&previous[j]<t.south&&c.s>=t.south)arrivals++;
    if(delta>0&&previous[j]>t.north&&c.s<=t.north)departures++;
  }
  for(const c of nearby)if(cars.includes(c)){
    assert(blocked(c.x,c.z,.27,0,c.y));
    if(t.inside(c.x,c.z,c.y))assert(!blocked(c.x,c.z,.27,0,c.y+6),'blocked above road');
  }
  for(const m of [sedan,wagon])for(let j=0;j<m.count;j++){
    m.getMatrixAt(j,mat);
    const [x,y,z]=mat.elements.slice(12,15),station=t.station(x,z),d=t.across(x,z);
    if(!cars.some(c=>abs(c.s-station)<.001&&abs(c.d-d)<.001))continue;
    wheel.set(0,0,2).applyMatrix4(mat);
    assert(d*(t.station(wheel.x,wheel.z)-station)<0,'wrong bore');
    assert(abs(t.across(wheel.x,wheel.z)-d)<.06,'off centre');
    for(const w of [-.847,.847])for(const a of [-1.385,1.368]){
      wheel.set(w,0,a).applyMatrix4(mat);
      const contact=t.floor(t.station(wheel.x,wheel.z),t.across(wheel.x,wheel.z));
      maxGap=max(maxGap,abs(wheel.y-contact-.017));
    }
    const cover=m.geometry.attributes.motion.getW(j);
    if(station>t.north+10&&station<t.south-10){
      assert(t.inside(x,z,y+1)&&cover>.8&&cover<=1,'missing running lights');covers++;
    }
    if(station<t.north-10||station>t.south+10){assert.equal(cover,0);lit++}
  }
}
assert(arrivals>30&&departures>30&&minHeadway>7&&maxGap<.025&&covers>60&&lit>60);
assert(paintChanges>0,'no paint slots reused');
for(const [i,d] of lanes.entries()){
  // Start the actor ahead of the nearest car, outside its braking gap.
  const car=cars.filter(c=>c.d===d).sort((a,b)=>abs(a.s-150)-abs(b.s-150))[0];
  const s=car.s+car.dir*32,[x,z]=t.pt(s,d),y=t.floor(s,d);
  const p={x,y,z,r:.48,action:i===4?'bike':'walk'};
  if(i===2||i===4)players.push(p);
  if(i===3)walkers.push(p);
  const at=i===0||i===5?d:sign(d)*12.16;
  let held=0;
  for(let k=0;k<320;k++){
    view(s,at,s-40,d,.125,i===1?p:null);
    for(const c of cars)if(c.d===d){
      const free=(s-c.s)*c.dir;
      const L=t.last-t.first;
      assert(((c.leader.s-c.s)*c.dir+L)%L>6.78,'rear-end collision');
      if(free>=0){
        assert(free>3.35,'failed to yield');
        if(c.brake&&c.speed<.08&&free<7)held++;
      }
    }
  }
  assert(held>35,'no stop in lane '+d);
  players.length=0;walkers.length=0;
  for(let j=0;j<100;j++)view(s,sign(d)*12.16,s-40,d);
}
for(const c of cars)if(c.s>35&&c.s<265){
  const [x,z]=t.pt(c.s,c.d);
  tick(x,t.floor(c.s,c.d)+8,z,...t.pt(c.s+12,c.d),0);
  assert(!nearby.some(p=>cars.includes(p)),'plaza collision');
  for(let j=0;j<glow.count;j++){
    glow.getMatrixAt(j,mat);
    const [u,h,v]=mat.elements.slice(12,15);
    assert(!t.inside(u,v,h+1),'hidden car submitted through plaza');
  }
}
// Simulate the first frame of a distant teleport into a live lane.
// The orbit camera remains clear of the affected vehicle.
for(const c of cars)if(c.s>55&&c.s<242){
  const [x,z]=t.pt(c.s,c.d+.91),y=t.floor(c.s,c.d);
  const actor={x,y,z,action:'bike'};
  const drawn=()=>{
    for(let j=0;j<glow.count;j++){
      glow.getMatrixAt(j,mat);
      const [u,h,v]=mat.elements.slice(12,15);
      if(Math.hypot(x-u,z-v)<1.6&&abs(h-y)<1)return true;
    }
    return false;
  };
  view(c.s-6,c.d,c.s,c.d,0);
  assert(drawn(),'empty teleport fixture');
  view(c.s-6,c.d,c.s,c.d,0,actor);
  assert(!drawn()&&blocked(x,z,.27,0,y),'body overlaps third-person rider');
}
const before=cars.map(c=>c.s);
tick(-935,17,-475,-960,-485,.1);
assert.deepEqual(cars.map(c=>c.s),before,'unnecessary remote simulation');
const parked=cars.find(c=>c.s>55&&c.s<242);
const still=()=>view(parked.s-12*parked.dir,parked.d,parked.s,parked.d,0);
still();still();draw();
assert(glow.count>0,'empty still camera fixture');
const versions=()=>Array.from(copies.keys(),a=>a.version);
const frozen=versions();
still();
assert.deepEqual(versions(),frozen,'re-uploaded stationary vehicle data');

// Test traffic on open roads as well as in the tunnel. A distant group
// should drop wheel details without losing or doubling any lamps. Zoom
// should restore detail in the very same frame, even for a stationary car.
{
  const {root,camera,traffic,ground,update,preset}=base;
  const meshes=root.children.slice(0,3),lights=mesh=>{
    const {finish}=mesh.geometry.attributes,ids=mesh.geometry.index.array,result=[];
    for(let j=0;j<ids.length;j+=3){
      const tag=finish.array[ids[j]*4+3];
      if(tag===3||tag===4)result.push(ids[j]+'-'+ids[j+1]+'-'+ids[j+2]);
    }
    return result.sort()
  };
  const before=meshes.map(lights),full=meshes.map(m=>m.geometry.index.count);
  const seen=meshes.map(()=>new Set());
  let reduced=0,original=0,zoomed=0;
  for(const q of [0,1,2]){
    preset(q,false);
    for(const car of traffic.all){
      const p=car.lane.at(car.s),y=ground(p.x,p.z);
      for(const distance of [5,19,54,145]){
        const x=p.x+distance*.6,z=p.z-distance*.8,h=y+1.7;
        camera.position.set(x,h,z);camera.lookAt(p.x,y+1,p.z);
        const draw=fov=>{
          camera.fov=fov;camera.updateProjectionMatrix();
          for(const fn of update)fn(0,0,{x,h,z,camera,night:1});
        };
        draw(62);
        const normal=meshes.map(m=>m.count?m.geometry.index.count:0);
        for(const [i,m] of meshes.entries())if(m.count){
          const index=m.geometry.index;
          if(!seen[i].has(index)){
            assert(before[i].length>0);
            assert.deepEqual(lights(m),before[i],'lights changed with silhouette');
            seen[i].add(index);
          }
          original+=full[i]*m.count;reduced+=index.count*m.count;
        }
        // Zooming can also cull a nearby vehicle at the side. Check the
        // model containing the subject when it is the only one in view.
        const target=meshes[car.kind];
        if(target.count!==1)continue;
        const first=target.instanceMatrix.array.slice(12,15);
        draw(12);
        if(target.count!==1||!first.every((x,i)=>x===target.instanceMatrix.array[i+12]))continue;
        assert(target.geometry.index.count>=normal[car.kind],'dropped detail when zooming');
        if(target.geometry.index.count>normal[car.kind])zoomed++;
      }
    }
  }
  assert(zoomed>20,'zoom fixture missed distant cars');
  assert(seen.every(s=>s.size===4),'missing road detail band');
  assert(reduced<original*.78,'stuck on near models at long range');
}

console.log('PASS  88 campus vehicles, 6 lanes, %d south and %d north exits, %d mm wheel deviation, 6 stops',
  arrivals,departures,Math.round(maxGap*1000));
