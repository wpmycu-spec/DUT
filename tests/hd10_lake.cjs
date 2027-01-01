// node tests/hd10_lake.cjs
// Keep the production geometry path enabled, including its material guard.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const THREE=require('../assets/three.min.js');
const controls={conserve:false};
const env={THREE,WORLD:JSON.parse(read('assets/world.json')),solidMat:new THREE.MeshBasicMaterial(),
  atob:s=>Buffer.from(s,'base64').toString('latin1'),visualOptions:controls,quality:2};
const src=['core','grading','terraces','xishan','west','lake','avenue','cycling'].map(n=>read('src/'+n+'.js')).join('\n');
const {B,scene,ticks,ponds,passable,benchSpots,inPoly,triBatches,MM}=Function(...Object.keys(env),src+`
  fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();buildLake(B);
  return {B,scene,ticks,ponds,passable,benchSpots,inPoly,triBatches,MM};
`)(...Object.values(env));
const tiles=scene.children.filter(m=>m.name==='凌水湖 · 冬岸积雪');
assert(tiles.length>0);
const marks=tiles.map(m=>m.geometry);
let stalks=0,powder=0;
const moved=new THREE.Vector3();
for(const m of tiles){
  assert.equal(m.material,env.solidMat);
  assert(!m.visible);
  const {index,attributes:{position:p,normal:n,finish:c,uv},boundingSphere}=m.geometry;
  assert(Number.isFinite(boundingSphere.radius)&&boundingSphere.radius>0);
  assert.equal(p.count,n.count);assert.equal(p.count,c.count);
  assert(p.array.every(Number.isFinite)&&n.array.every(Number.isFinite));
  assert(index.array.every(i=>i<p.count));
  assert.equal(index.count%3,0);
  assert(n.normalized&&n.array instanceof Int16Array);
  assert(!uv.normalized&&uv.array instanceof Uint16Array&&uv.count===p.count);
  // Decode the resting end independently of the shader. A thaw moves a
  // vertex along a straight segment, so the two endpoints bound its path.
  for(let i=0;i<p.count;i++){
    const h=uv.getX(i),v=uv.getY(i);
    const dx=(h>>8)-128,dz=(h&255)-128,drop=(v&32767)/8192;
    assert.equal(c.array[i*4+3],MM.snowBank);
    assert(Math.abs(dx)<127&&Math.abs(dz)<127&&drop>0&&drop<2);
    moved.fromBufferAttribute(p,i);
    assert(boundingSphere.containsPoint(moved));
    moved.x+=dx/128;moved.z+=dz/128;moved.y-=drop;
    assert(boundingSphere.containsPoint(moved),'thaw escaped the tile bounds');
    if(v>=32768){
      assert(Math.abs(moved.y-ponds[0].y+.107)<.0001,'unseated winter plume');
      stalks++;
    }else powder++;
  }
}
assert(stalks>10000&&powder>30000);
assert.equal(ponds.length,4);
assert(ponds.every(p=>!p.circulating),'自然水域应当保留冬季薄冰');
assert.equal(B.winterShore.paths.length,2);
assert.equal(B.winterShore.ellipses.length,2);
const bridge=B.rainbow;
assert(Math.abs(B.floor(bridge.x,bridge.z)-bridge.deckY)<.002);
assert(Math.abs(bridge.c**2+bridge.s**2-1)<1e-7);
assert(bridge.foot>bridge.base&&bridge.foot<bridge.deckY&&bridge.crown>bridge.deckY);
assert(bridge.span<bridge.deckHalf&&bridge.ribOffset-bridge.ribHalfWidth>bridge.deckWidth*.5);
// Sample the actual crown section on both faces of both ribs. A light
// strip floating in front of a return can look correct from one bank.
const ribs=new Map(),folds=new Set();
for(const {p,c,n,count} of triBatches.values())for(let i=0;i<count;i++){
  const x=p[3*i],y=p[3*i+1],z=p[3*i+2],m=c[4*i+3];
  if(Math.abs(y-B.pavilionTop+.111)<.001&&Math.hypot(x+379.75,z+339.5)<.002&&m===MM.metal){
    const u=n[3*i],v=n[3*i+1],w=n[3*i+2];
    assert(Math.abs(v)>.7*32767&&Math.abs(Math.hypot(u,v,w)-32767)<2,'degenerate pavilion fold');
    folds.add([u,v,w].join(','));
  }
  if(Math.abs(y-bridge.crown)>.7)continue;
  const dx=x-bridge.x,dz=z-bridge.z;
  if(Math.abs(dx*bridge.c-dz*bridge.s)>.001)continue;
  const across=dx*bridge.s+dz*bridge.c;
  const side=across-Math.sign(across)*bridge.ribOffset;
  const key=[Math.sign(across),Math.sign(side)].join(',');
  if(Math.abs(Math.abs(side)-bridge.ribHalfWidth)>.1)continue;
  if(!ribs.has(key))ribs.set(key,[]);
  ribs.get(key).push({h:y-bridge.crown,width:Math.abs(side),m});
}
assert(folds.size>12,'missing folded roof on the lake pavilion');
assert.equal(ribs.size,4);
// Measure the actual ring and rear opening in the coordinate system of
// each roadside case. The front retaining lip sits ahead of the float.
for(const [x,z,a] of [[-332.25,-311.93,1.387],[-323.99,-392.23,1.744],[-419.05,-365.64,-1.32]]){
  const origin=B.g(x,z)+1.06,c=Math.cos(a),s=Math.sin(a);
  let inner=1,front=1,outer=0,tip=-1,pad=1,vertices=0;
  const azimuths=new Set();
  for(const g of triBatches.values())for(let i=0;i<g.count;i++){
    const dx=g.p[3*i]-x,dz=g.p[3*i+2]-z;
    if(Math.abs(dx)>.6||Math.abs(dz)>.6)continue;
    const u=c*dx-s*dz,v=g.p[3*i+1]-origin,r=Math.hypot(u,v),depth=s*dx+c*dz;
    if(r>.5||Math.abs(depth)>.19)continue;
    const k=i*4,colour=g.c[k]*65536+g.c[k+1]*256+g.c[k+2];
    if(colour===0x25689e){
      if(depth<.03)inner=Math.min(inner,r);
      if(r<.414)front=Math.min(front,depth);
      azimuths.add(Math.round(Math.atan2(v,u)*20/Math.PI)%40);
    }else if(colour===0x274050)pad=Math.min(pad,r);
    else if(colour===0xf25b27||colour===0xfff0d1){
      outer=Math.max(outer,r);tip=Math.max(tip,depth);
      assert(Math.abs(Math.hypot(...g.n.subarray(3*i,3*i+3))-32767)<2);
      vertices++;
    }
  }
  assert(azimuths.size>=40&&vertices>=320&&vertices<=480,'case or curved float missing');
  assert(outer>.40&&inner<.423&&inner*Math.cos(Math.PI/40)-outer>.006,'float cuts through rear casing');
  assert(front<.14&&front-tip>.07,'retaining lip cuts the ring');
  assert(Math.abs(pad-outer)<.0001,'ring is not seated on its pads');
}
// Trace actual blade edges through actual stone faces, including the
// reverse test for a sharp corner cutting the middle of a thin blade.
// A point sample at the stem base would miss a crossing half way up.
{
  const grid=new Map(),ray=new THREE.Ray(),hit=new THREE.Vector3();
  let rocks=0,leaves=0,heads=0,vertices=0,sandstone=0,sandstoneVerts=0;
  function range(a,b,c){
    return [Math.floor(Math.min(a,b,c)),Math.floor(Math.max(a,b,c))]
  }
  function material(g,i){
    const u=g.uv[2*i];
    if(g.c[4*i+3]!==MM.lawn||g.uv[2*i+1]>=10)return;
    if(u===236||u===237||u===255||u>=184&&u<=224)return u;
  }
  function crosses(a,b){
    for(let j=0;j<3;j++){
      const p=a[j],q=a[(j+1)%3];
      ray.origin.copy(p);ray.direction.subVectors(q,p);
      if(ray.intersectTriangle(b[0],b[1],b[2],false,hit)&&p.distanceToSquared(hit)<=p.distanceToSquared(q))
        return true;
    }
    return false;
  }
  // UV row 10 and above belongs to the deck of Xiuyuan Road.
  for(const stone of [true,false])for(const g of triBatches.values()){
    if(!g.uv)continue;
    if(stone)for(let i=0;i<g.count;i++){
      if(!material(g,i))continue;
      assert(Math.abs(Math.hypot(g.n[3*i],g.n[3*i+1],g.n[3*i+2])-32767)<2,'missing shore normal');
      if(material(g,i)===237)sandstoneVerts++;else vertices++;
    }
    for(let k=0;k<g.indexCount;k+=3){
      const u=material(g,g.idx[k]);
      if(!u||stone!==(u===236||u===237))continue;
      const tri=[];
      for(let j=k;j<k+3;j++){
        const v=g.idx[j];
        tri.push(new THREE.Vector3().fromArray(g.p,3*v));
      }
      if(u===237)sandstone++;else if(stone)rocks++;else if(u===255)leaves++;else heads++;
      const [l,r]=range(tri[0].x,tri[1].x,tri[2].x);
      const [a,b]=range(tri[0].z,tri[1].z,tri[2].z);
      for(let x=l;x<=r;x++)for(let z=a;z<=b;z++){
        const key=x*4096+z;
        if(stone){
          if(!grid.has(key))grid.set(key,[]);
          grid.get(key).push(tri);
        }else for(const face of grid.get(key)||[]){
          if(face.every(p=>p.y<tri[0].y&&p.y<tri[1].y&&p.y<tri[2].y))continue;
          assert(!crosses(face,tri)&&!crosses(tri,face),'reed cuts a boulder near '+[x,z]);
        }
      }
    }
  }
  // Every falling sheet and all 360 airborne arcs must clear the
  // projecting noses. The flat foam on the lake can lap at their feet.
  function clearance(tri,wet){
    const [l,r]=range(...tri.map(p=>p.x)),[a,b]=range(...tri.map(p=>p.z));
    for(let x=l;x<=r;x++)for(let z=a;z<=b;z++)for(const face of grid.get(x*4096+z)||[])
      assert(!crosses(tri,face)&&(!wet||!crosses(face,tri)),(wet?'sheet':'drop')+' cuts stone near '+[x,z]);
  }
  const {index,attributes:{position:p,path}}=scene.getObjectByName('凌水湖北岸 · 叠水').geometry;
  assert.equal(p.count,path.count);
  assert(p.count<=1080&&index.count/3<=1800);
  const outlets=new Set();
  for(let i=0;i<index.count;i+=3){
    const first=index.getX(i);
    if(path.getY(first)>2||path.getY(first)<-.8)continue;
    outlets.add(path.getZ(first));
    const tri=[0,1,2].map(k=>new THREE.Vector3().fromBufferAttribute(p,index.getX(i+k)));
    assert(tri.every(v=>Number.isFinite(v.lengthSq())));
    clearance(tri,true)
  }
  assert.equal(outlets.size,5);
  const spray=scene.getObjectByName('凌水湖北岸 · 叠水飞沫');
  const {position:origin,flight}=spray.geometry.attributes;
  assert.equal(origin.count,360);assert.equal(flight.count,origin.count);
  const pool=ponds[0].y;
  assert.equal(spray.material.uniforms.pool.value,pool);
  for(let i=0;i<origin.count;i++){
    let prev=new THREE.Vector3().fromBufferAttribute(origin,i);
    const t=flight.getY(i);
    for(let j=1;j<=8;j++){
      const next=new THREE.Vector3().fromBufferAttribute(origin,i),age=t*j/8;
      next.x+=age*flight.getX(i);next.z+=age*flight.getZ(i);
      next.y+=4.905*age*(t-age)-(next.y-pool)*j/8;
      assert(spray.geometry.boundingSphere.containsPoint(next));
      assert(j===8?Math.abs(next.y-pool)<1e-5:next.y>pool);
      clearance([prev,next,next],false);prev=next
    }
  }
  console.log('检查岸石与苇丛', {rocks,leaves,heads,vertices,sandstone,sandstoneVerts});
  assert(sandstone>14000&&sandstone<=16700&&sandstoneVerts<=9800);
  assert(rocks>=7000&&leaves>45000&&heads>4000);
  assert(rocks+leaves+heads<=79000&&vertices<=110000);
}
for(const section of ribs.values()){
  const width=(h,m)=>section.find(pt=>pt.m===m&&Math.abs(pt.h-h)<.001)?.width;
  for(const h of [.434,-.256]){
    const inner=width(h,MM.lit),recess=bridge.ribHalfWidth-inner;
    assert(recess>.025&&recess<.06,'missing red bridge recess');
    assert(Math.abs(inner-width(h,MM.metal))<.001,'open edge between paint and steel return');
  }
}
const seats=benchSpots.filter(b=>Math.hypot(b.x+379.75,b.z+339.50)<4);
assert.equal(seats.length,5);
function frame(x,z,season,indoor='',seasonTurn=0){
  const ctx={x,z,night:.72,season,indoor,seasonTurn};
  for(const tick of ticks)tick(1.87,.016,ctx);
  let count=0;
  for(const [i,m] of tiles.entries()){
    assert.equal(m.geometry,marks[i]);
    if(m.visible)count+=m.geometry.index.count/3;
  }
  return count;
}
const points=[[-330.52,-288.38],[-386.31,-294.52],[-404.5,-391.35],[-395.7,-327.25],[-379.75,-339.50],
  [-419.2,-377.4],[-418.28,-381.5]];
for(const [x,z] of points){
  assert(passable(x,z,.25));
  controls.conserve=false;
  const full=frame(x,z,3);
  assert(full>0);
  assert.equal(frame(x,z,3,'',.5),full);
  assert.equal(frame(x,z,3,'',1),0);
  for(const season of [0,1,2])assert.equal(frame(x,z,season),0);
  assert.equal(frame(x,z,3,'room'),0);
  controls.conserve=true;
  const compact=frame(x,z,3);
  assert(compact>0&&compact<=full);
  controls.conserve=false;assert.equal(frame(x,z,3),full);
  console.log('冬季湖岸',x,z,'近景三角面数',full,'省电模式',compact);
}
assert.equal(frame(1,68,3),0);
// Check the actual starting position and both sides of the reduced detail
// threshold. A turned-off season must not submit another waterline layer.
const drift=scene.getObjectByName('凌水湖 · 东岸落花与银杏');
const foam=scene.getObjectByName('凌水湖 · 循环水花');
const lakeCamera=require('../assets/winter.json').find(v=>v.id==='lake').camera;
const [east,,north]=lakeCamera;
const {y:surface,p:outline}=ponds[0];
assert(passable(east,north,.32)&&!foam.visible&&!drift.visible);
// The cover is now a spawn point. Leave room for the first few steps
// in any direction, including a player pushing straight toward the water.
const heading=Math.atan2(lakeCamera[3]-east,north-lakeCamera[5]);
for(let i=0;i<24;i++){
  const angle=heading+i*Math.PI/12;
  let h=B.floor(east,north);
  for(let j=1;j<=(i===0?30:20);j++){
    const x=east+.1*j*Math.sin(angle),z=north-.1*j*Math.cos(angle);
    const floor=B.floor(x,z,h);
    assert(Math.abs(floor-h)<.3&&passable(x,z,.3,floor),'红桥机位起步受阻 '+[x,z]);
    h=floor;
  }
}
const leafMesh=drift.geometry,leaf=leafMesh.attributes.position;
assert.equal(drift.material,env.solidMat);
for(let i=0;i<leaf.count;i++){
  const h=leaf.getY(i)-surface;
  assert(h>.002&&h<.036,'浮叶应贴水，波动时也不能穿入水面');
  for(const dx of [-.186,.186])for(const dz of [-.208,.208])
    assert(inPoly(leaf.getX(i)+dx,leaf.getZ(i)+dz,outline),'浮叶漂出湖岸');
}
let split;
for(const season of [0,1,2,3]){
  frame(east,north,season);
  assert.equal(drift.visible,season===0||season===2);
  assert(foam.visible&&foam.geometry.drawRange.count===560);
  const {start,count}=leafMesh.drawRange;
  if(season===0){
    assert.equal(start,0);split=count;
    assert(split>0&&split<leafMesh.index.count);
  }else if(season===2){
    assert.equal(start,split);assert.equal(start+count,leafMesh.index.count);
  }
  controls.conserve=true;
  frame(east,north,season);
  assert.equal(foam.geometry.drawRange.count,280);
  if(drift.visible)assert.equal(leafMesh.drawRange.count,count/2);
  controls.conserve=false;
  frame(east,north,season,'room');
  assert(!foam.visible&&!drift.visible);
}
// The shader reuses each launch record. Check its full ballistic path
// including the landing, not just the nozzle used for the point primitive.
const {position:launch,flight}=foam.geometry.attributes;
const drop=new THREE.Vector3();
assert.equal(flight.count,launch.count);
for(let i=0;i<launch.count;i++){
  const period=flight.getY(i);
  assert(period>0&&Number.isFinite(period));
  for(const u of [0,.25,.5,.75,1]){
    drop.fromBufferAttribute(launch,i);
    drop.x+=u*period*flight.getX(i);
    drop.y+=4.905*u*(1-u)*period**2-.22*u;
    drop.z+=u*period*flight.getZ(i);
    assert(foam.geometry.boundingSphere.containsPoint(drop));
    assert(inPoly(drop.x,drop.z,outline));
    assert(u===1?Math.abs(drop.y-surface)<1e-5:drop.y>surface);
  }
}
const versions=[launch.version,flight.version,leaf.version];
const shifted=t=>ticks.forEach(tick=>tick(t,.016,{x:east,z:north,season:0,night:.5,indoor:''}));
shifted(2);
const initial=drift.position.clone();
shifted(3);
assert(!initial.equals(drift.position));
assert.equal(foam.material.uniforms.clock.value,3);
assert.deepEqual([launch.version,flight.version,leaf.version],versions,'水花和漂浮物不应逐帧上传顶点');
frame(east,north,3,'room');
// Test the flowering bed up close and through both ends of spring.
// At most one copy of a flower should be visible, including while aiming.
{
  const pairs=['牡丹园','洛阳红'].map(n=>['','近景'].map(s=>scene.getObjectByName('凌水湖 · '+n+s)));
  const [green,red]=pairs,plants=pairs.flat();
  const falls=scene.getObjectByName('凌水湖北岸 · 叠水'),mist=scene.getObjectByName('凌水湖北岸 · 叠水飞沫');
  const counts=group=>group.reduce((n,m)=>n+(m.visible?m.count:0),0);
  let bytes=0;
  for(const plant of plants){
    const {attributes:a,index}=plant.geometry;
    assert(index.array instanceof Uint16Array&&index.array.every(i=>i<a.position.count));
    const n=new THREE.Vector3();
    for(let i=0;i<a.normal.count;i++)assert(Math.abs(n.fromBufferAttribute(a.normal,i).length()-1)<.001);
    for(const attr of [...Object.values(a),index,plant.instanceMatrix])bytes+=attr.array.byteLength;
  }
  assert(bytes<125000,'peony geometry and poses');
  const water=[falls,mist].flatMap(o=>Object.values(o.geometry.attributes));
  const version=()=>water.map(a=>a.version),upload=version();
  function visit(season,turn=0,hour=12,x=-418.23,fov=60,indoor=''){
    for(const tick of ticks)tick(3.24,.016,{x,z:-394.45,h:5.47,season,seasonTurn:turn,night:0,indoor,
      camera:{fov},climate:{seasonHour:4,hour}});
  }
  visit(0);
  assert.equal(counts(green),375);assert.equal(counts(red),119);
  const near=red[1].count;
  assert(near>0&&near<30);
  const revisions=()=>plants.map(o=>o.instanceMatrix.version),still=revisions();
  visit(0);assert.deepEqual(revisions(),still);
  visit(0,0,12,-418.23,29);
  assert(red[1].count>near&&counts(red)===119&&counts(green)===375);
  controls.conserve=true;visit(0);
  assert.equal(counts(green),375);assert.equal(counts(red),119);
  assert(!green[1].visible&&!red[1].visible);
  const stems=green[0].instanceMatrix,petals=red[0].instanceMatrix;
  const h=stems.array[5],k=petals.array[5];
  visit(0,.5,4.12);
  assert(Math.abs(stems.array[5]-h/2)<1e-5&&Math.abs(petals.array[5]-k/2)<1e-5);
  assert.equal(falls.material.uniforms.fade.value,.5);
  visit(0,.5,3.88);
  assert.equal(stems.array[5],h);assert.equal(falls.material.uniforms.fade.value,1);
  visit(0,1,3.999);assert.equal(counts(red),0);assert.equal(counts(green),375);
  visit(1);assert.equal(counts(red),0);assert.equal(counts(green),375);
  visit(2,1,3.999);assert.equal(counts(green),0);assert(!falls.visible&&!mist.visible);
  visit(3);assert(!falls.visible&&!mist.visible&&foam.visible);
  visit(0,1,4);assert(!falls.visible&&!mist.visible&&counts(green)===0&&counts(red)===0);
  visit(0,0,13,-418,60,'room');
  assert(!falls.visible&&!mist.visible&&counts(green)===0&&counts(red)===0);
  controls.conserve=false;
  visit(1,0,12,-456);assert(falls.visible&&!mist.visible);
  visit(1,0,12,-391);assert(falls.visible&&mist.visible);
  assert.equal(mist.material.uniforms.clock.value,falls.material.uniforms.clock.value);
  assert.equal(mist.material.vertexShader,foam.material.vertexShader);
  assert.deepEqual(version(),upload);
  frame(east,north,3,'room')
}
// Turning and feeding move the head beyond the rest pose. Verify the
// moving culling bounds in world space for each actual instance.
const flocks=scene.children.filter(m=>m.isInstancedMesh&&/^凌水湖 · (黑天鹅|灰绒幼鹅|鸭群)$/.test(m.name));
assert.equal(flocks.reduce((n,m)=>n+m.count,0),11);
const adults=flocks.filter(m=>m.name==='凌水湖 · 黑天鹅').map(m=>m.geometry);
assert.equal(adults.length,3);
assert.equal(new Set(adults.map(g=>g.attributes.position)).size,3);
assert(adults.every(g=>g.index===adults[0].index&&g.attributes.color===adults[0].attributes.color));
const ducks=flocks.filter(m=>m.name==='凌水湖 · 鸭群');
assert.equal(ducks.length,3);
assert.equal(new Set(flocks.map(m=>m.material)).size,1);
const turns=[];
for(const m of ducks){
  const {index,attributes:{position:p,normal:n,color:c,tract:r,duckPose:pose}}=m.geometry;
  assert(pose.isInstancedBufferAttribute&&pose.array instanceof Int16Array&&pose.normalized);
  assert.equal(pose.itemSize,4);assert.equal(pose.count,m.count);
  assert.equal(pose.usage,THREE.DynamicDrawUsage);
  for(let i=0;i<m.count;i++)turns.push({pose,i,yaw:[],pitch:[]});
  assert(index.array instanceof Uint16Array&&n.normalized&&c.normalized);
  assert(p.count===n.count&&n.count===r.count&&p.count===c.count);
  const tri=new THREE.Triangle(),a=new THREE.Vector3(),b=a.clone(),normal=a.clone();
  for(let i=0;i<p.count;i++){
    assert(Math.abs(a.fromBufferAttribute(n,i).length()-1)<.001);
    assert(r.getX(i)>=1&&r.getX(i)<=4);
  }
  // Reduced meridians and skipped stations must still wind consistently.
  for(let i=0;i<index.count;i+=3){
    const x=index.getX(i),y=index.getX(i+1),z=index.getX(i+2);
    assert(Math.max(x,y,z)<p.count&&r.getX(x)===r.getX(y)&&r.getX(y)===r.getX(z));
    tri.setFromAttributeAndIndices(p,x,y,z);
    normal.fromBufferAttribute(n,x).add(a.fromBufferAttribute(n,y)).add(b.fromBufferAttribute(n,z));
    assert(tri.getArea()>1e-9&&tri.getNormal(a).dot(normal)>0);
  }
}
const wakes=scene.getObjectByName('凌水湖 · 水鸟尾迹');
const shade=scene.getObjectByName('湖心亭 · 座椅与柱脚');
assert(!wakes.visible&&!shade.visible&&flocks.every(m=>!m.visible));
frame(-379.75,-339.5,1);
assert(wakes.visible&&shade.visible&&flocks.every(m=>m.visible));
const upload=wakes.geometry.attributes.position.version;
frame(-379.75,-339.5,1);
assert.equal(wakes.geometry.attributes.position.version,upload,'静止取景时不应重复上传尾迹');
frame(-379.75,-339.5,1,'room');
assert(!wakes.visible&&!shade.visible&&flocks.every(m=>!m.visible));
const v=new THREE.Vector3(),matrix=new THREE.Matrix4(),geometry=wakes.geometry;
const {position,color}=geometry.attributes;
assert(wakes.material.forceSinglePass&&wakes.material.vertexColors);
assert(color.itemSize===4&&color.count===position.count);
for(let j=0;j<color.count;j+=3)assert(color.getW(j)===0&&color.getW(j+2)===0);
function checkWake(){
  const {start,count}=geometry.drawRange;
  assert(start>=0&&count>0&&start+count<=geometry.index.count);
  assert.equal(position.updateRanges.length,1);
  const range=position.updateRanges[0];
  for(let j=start;j<start+count;j++){
    const i=geometry.index.getX(j);
    assert(i*3>=range.start&&i*3+2<range.start+range.count,'尾迹索引超出本帧更新范围');
    v.fromBufferAttribute(position,i);
    assert(geometry.boundingSphere.containsPoint(v),'水纹超出可见范围')
  }
  return count
}
let least=Infinity,most=0;
for(let i=0;i<64;i++){
  for(const tick of ticks)tick(.5*i,.016,{x:-332.48,z:-232.16,season:i%4,night:.72,indoor:''});
  assert(!shade.visible&&wakes.visible&&wakes.geometry===geometry);
  for(const flock of flocks){
    assert(flock.frustumCulled&&flock.visible);
    const p=flock.geometry.attributes.position;
    for(let k=0;k<flock.count;k++){
      flock.getMatrixAt(k,matrix);
      for(let j=0;j<p.count;j++){
        v.fromBufferAttribute(p,j).applyMatrix4(matrix);
        assert(flock.boundingSphere.containsPoint(v),'水鸟超出可见范围 '+flock.name)
      }
    }
  }
  for(const {pose,i,yaw,pitch} of turns){
    yaw.push(pose.getX(i));pitch.push(pose.getY(i));
    assert(Math.abs(yaw.at(-1))<.58&&Math.abs(pitch.at(-1))<.4&&Math.abs(pose.getZ(i))<.99);
  }
  const active=checkWake();
  least=Math.min(least,active);most=Math.max(most,active);
}
assert(most>least,'低头觅食时应有额外水纹');
// Each swimmer has an independent glance, dip and bob cycle.
// The same five poses must be recovered after culling, including at a seek.
assert.equal(turns.length,5);
assert.equal(new Set(turns.map(t=>t.yaw.join(','))).size,5);
for(const {pitch,yaw} of turns){
  assert(Math.max(...yaw)>.27&&Math.min(...yaw)<-.27,'水鸟没有独立左右转头');
  assert(Math.max(...pitch)>.028&&Math.min(...pitch)<-.17,'水鸟没有低头或抬头');
}
const pause=turns.map(({pose})=>pose.version);
frame(-379.75,-339.5,1,'room');
assert.deepEqual(turns.map(({pose})=>pose.version),pause);
// Include coincident neck and stroke extrema well into a long session.
// An overflowing negative value in the packed attribute wraps to positive.
for(const time of [1585.68,2007.62,8]){
  for(const tick of ticks)tick(time,.016,{x:-332.48,z:-232.16,season:1,night:.72,indoor:''});
  for(const {pose,i} of turns)assert(pose.getZ(i)>-.96&&pose.getZ(i)<.54);
}
for(const {pose,i,yaw,pitch} of turns){
  assert.equal(pose.getX(i),yaw[16]);assert.equal(pose.getY(i),pitch[16]);
}

// A paused photo switches index ranges without uploading new geometry.
{
  const photo=new THREE.PerspectiveCamera(62,16/9,.08,700);
  const ctx={x:-340,z:-315,season:1,night:0,indoor:''};
  const advance=()=>ticks.forEach(tick=>tick(14,.016,ctx));
  advance();
  const stamps=()=>[...ducks.flatMap(m=>[m.instanceMatrix,m.geometry.index,
    ...Object.values(m.geometry.attributes)]),position].map(a=>a.version);
  const before=stamps();
  const total=[0,0,0];
  for(const m of ducks){
    const center=m.boundingSphere.center;
    ctx.x=center.x;ctx.z=center.z;
    const band=(h,save)=>{
      controls.conserve=save;ctx.h=surface+h;advance();
      return {...m.geometry.drawRange};
    };
    const high=band(1,false),mid=band(1,true),far=band(100,false);
    assert(high.count>mid.count&&mid.count>far.count);
    let first=0;
    for(const [i,band] of [high,mid,far].entries()){
      assert.equal(band.start,first);
      first+=band.count;total[i]+=m.count*band.count/3;
    }
    assert.equal(first,m.geometry.index.count);
  }
  assert(total[0]<12500&&total[1]<5800&&total[2]<3800);
  const drake=ducks.find(m=>m.count===1),center=drake.boundingSphere.center;
  ctx.camera=photo;
  photo.position.copy(center).add(new THREE.Vector3(18,1,1));
  photo.lookAt(center);photo.updateMatrixWorld();
  const zoom=fov=>{
    photo.fov=fov;photo.updateProjectionMatrix();
    photo.projectionMatrix.elements[8]=.003;advance();
    return drake.geometry.drawRange.count;
  };
  const far=zoom(93),mid=zoom(57),high=zoom(16);
  assert(high>mid&&mid>far);
  assert.deepEqual(stamps(),before);
}

// Turn in place, even with the clock paused. Any disabled route must be
// outside both the eye and the reflected view at the very same instant.
const [,height,,tx,ty,tz,fov]=lakeCamera;
const grade=B.g(east,north),eyeY=grade+height;
const lens=new THREE.PerspectiveCamera(fov,16/9,.18,700);
lens.position.set(east,eyeY,north);
const observe=(t,camera,y=surface)=>{
  camera?.updateMatrixWorld();
  const ctx={camera,x:east,z:north,h:eyeY,season:3,night:.49,indoor:'',mirrorWater:{y}};
  for(const tick of ticks)tick(t,.016,ctx);
  if(wakes.visible)checkWake();
};
function changedBytes(){
  const bytes=a=>a.array.BYTES_PER_ELEMENT*(a.updateRanges.length?
    a.updateRanges.reduce((sum,row)=>sum+row.count,0):a.array.length);
  let n=wakes.visible?bytes(position):0;
  for(const m of flocks)if(m.visible){
    n+=bytes(m.instanceMatrix);
    for(const a of Object.values(m.geometry.attributes))if(a.usage===THREE.DynamicDrawUsage)n+=bytes(a)
  }
  return n
}
observe(7.4);
const all=changedBytes();
lens.lookAt(tx,grade+ty,tz);
observe(7.4,lens);
const eastBank=changedBytes(),hidden=flocks.filter(m=>!m.visible);
assert(hidden.length>0&&eastBank>0&&eastBank<all);
const uploads=hidden.map(m=>m.geometry.attributes.position.version);
observe(7.5,lens);
assert.deepEqual(hidden.map(m=>m.geometry.attributes.position.version),uploads);
lens.lookAt(east+60,eyeY,north);
observe(7.5,lens);
assert(!wakes.visible&&flocks.every(m=>!m.visible));
observe(7.5,lens,surface+4);
assert(wakes.visible&&flocks.every(m=>m.visible),'异平面镜像应保留所有路线');
const view=new THREE.Frustum();
for(let j=0;j<48;j++){
  const t=j*2.61,yaw=j*Math.PI/24;
  observe(t);
  const full=flocks.map(m=>m.boundingSphere.clone());
  lens.aspect=j%2?9/16:16/9;
  lens.fov=j%3?fov:62;
  lens.updateProjectionMatrix();
  lens.lookAt(east+45*Math.sin(yaw),eyeY-6*Math.sin(3*yaw),north-45*Math.cos(yaw));
  observe(t,lens);
  view.setFromProjectionMatrix(matrix.multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse));
  for(const [i,m] of flocks.entries())if(!m.visible){
    const sphere=full[i];
    assert(!view.intersectsSphere(sphere),'转身时提前剔除了水鸟');
    sphere.center.y=2*surface-sphere.center.y;
    assert(!view.intersectsSphere(sphere),'转身时提前剔除了水鸟倒影')
  }
}
console.log('凌水湖东岸每帧水鸟与尾迹更新字节数',all,'→',eastBank);
console.log('四季切换、室内外显隐、池塘、水禽路径、座席和通行检查通过');
