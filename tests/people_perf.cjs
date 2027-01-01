/* CPU only. node tests/people_perf.cjs [--json] [--quick]
 * Run the game's participant renderer, road traffic and NPC animation against
 * the bundled map. Simulated peer updates use the same avatar schema and
 * skeletons as remote players. No multiplayer server or browser is needed.
 */
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {performance}=require('node:perf_hooks');
const root=join(__dirname,'..'),read=name=>readFileSync(join(root,'src',name+'.js'),'utf8');
const T=require(join(root,'assets','three.min.js')),world=require(join(root,'assets','world.json'));
const shading=read('shading');
const defs=shading.slice(shading.indexOf('const shapeBank='),shading.indexOf('function roundedDetail('));
function test(CampusCast){
const factory=Function('CampusCast','THREE','WORLD','document','quality','visualOptions','mode','activeScene','cycleRecord',
  read('core')+'\n'+defs+'\n'+['avatar','wedding','life','mobility'].map(read).join('\n')+
  `
  const sharedGL='',uniforms={},canvasTex=()=>null;
  const makeShader=()=>new T.MeshBasicMaterial(),isGrass=()=>false;
  indexCampusRoads();
  const capture=fn=>{const i=ticks.length;fn();return ticks.slice(i)};
  const cars=capture(()=>buildMobility(B));
  const life=capture(()=>buildLife(B));
  let a;
  const players=capture(()=>a=buildAvatars(B));
  return {a,B,camera,inScene:s=>{activeScene=s},jobs:[players,life,cars],roots:[a.root,scene.getObjectByName('校园日常'),scene.getObjectByName('通勤车流')]};
  `);
const dom={createElement:()=>({getContext:()=>({fillText(){}})})};
const quiet=process.argv.includes('--json'),quick=process.argv.includes('--quick');
const clock=process.threadCpuUsage?()=>{const v=process.threadCpuUsage();return (v.user+v.system)/1000}:()=>performance.now();
const frames=quick?32:180,round=v=>Math.round(v*1000)/1000;
const results=[];
function bytes(parent){
  const unique=new Set();
  function add(a){if(a?.buffer)unique.add(a.buffer)}
  parent.traverse(o=>{
    if(!o.isMesh)return;
    const g=o.geometry;
    add(g.index?.array);
    for(const attr of Object.values(g.attributes))add(attr.array);
    add(o.instanceMatrix?.array);add(o.instanceColor?.array);
    add(o.skeleton?.boneMatrices);
    add(o.material.map?.image?.data);
  });
  return [...unique].reduce((s,a)=>s+a.byteLength,0);
}
const projection=new T.Matrix4(),frustum=new T.Frustum(),seen=new Set();
// Only a new buffer version triggers a transfer. One frame can reuse
// the same attributes for multiple passes or for several instances.
const uploaded=new WeakMap();
function visibleIndices(g){
  const total=g.index?.count??g.attributes.position.count;
  return Math.max(0,Math.min(total-g.drawRange.start,g.drawRange.count));
}
// Mirror Three.js main-pass visibility for these single-material meshes.
// Compute matrices but do not issue GPU commands or simulate a shader.
function count(root,camera){
  frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  root.updateMatrixWorld(true);
  seen.clear();
  let calls=0,tri=0,bodies=0,rigs=0,upload=0,boneUpload=0;
  root.traverseVisible(o=>{
    if(!o.isMesh||!o.layers.test(camera.layers)||!o.material.visible)return;
    if(o.frustumCulled&&!frustum.intersectsObject(o))return;
    const g=o.geometry,n=o.isInstancedMesh?o.count:1;
    if(!n)return;
    tri+=n*visibleIndices(g)/3;
    calls++;
    // Count the wearer once. The outline shares its rig, and a visible
    // bicycle or handheld prop has its own controller skeleton.
    if(o.isSkinnedMesh&&o.userData.campusCast===o.name)bodies++;
    // Count changed attribute ranges independently of bone textures.
    // As in Three, only consume ranges on meshes reaching the renderer.
    // Do not include the initial allocation of static model data.
    const a=g.attributes;
    for(const buffer of [o.instanceMatrix,o.instanceColor,a.motion,a.position,a.normal,a.color,a.campusPart,a.directSun,g.index]){
      if(!buffer?.version||uploaded.get(buffer)===buffer.version)continue;
      uploaded.set(buffer,buffer.version);
      const ranges=buffer.updateRanges;
      const changed=ranges?.length?ranges.reduce((v,r)=>v+r.count,0):buffer.array.length;
      upload+=changed*buffer.array.BYTES_PER_ELEMENT;
      buffer.clearUpdateRanges?.();
    }
    if(o.skeleton&&!seen.has(o.skeleton)){
      const skeleton=o.skeleton;
      seen.add(skeleton);skeleton.update();rigs++;
      // r160 allocates the texture on first use. The body and its
      // accessories share one texture and upload it once per new pose.
      if(!skeleton.boneTexture)skeleton.computeBoneTexture();
      const tex=skeleton.boneTexture;
      if(uploaded.get(tex)!==tex.version){
        uploaded.set(tex,tex.version);
        boneUpload+=tex.image.data.byteLength;
      }
    }
  });
  return {calls,tri,bodies,rigs,upload,boneUpload};
}
function scenario(n,q,saver=false,back=false,west=false,budget=null){
  const mode={kind:''},options={conserve:saver,reflections:q>0};
  if(budget!==null)Object.assign(options,{handheld:!!budget,phoneBudget:budget,crowd:.75});
  const {B,a,camera,inScene,jobs,roots}=factory(CampusCast,T,world,dom,q,options,mode,'walk',null);
  // Looking along Shuyang Road. Four foreground peers stay
  // around three metres away. Other rows extend to about forty metres.
  const x=west?-218:107,z=west?-29:148,h=B.floor(x,z)+1.68;
  camera.position.set(x,h,z);camera.fov=63;camera.aspect=16/9;camera.updateProjectionMatrix();
  camera.lookAt(x-42,h+1.4,z);camera.updateMatrixWorld(true);
  const ctx={x,z,h,camera,season:1,night:0,indoor:'',person:{x,y:h-1.68,z,action:'idle'}};
  const people=Array.from({length:n},(_,i)=>({
    id:'peer-'+i,name:'同学'+i,x:0,y:0,z:0,yaw:Math.PI/2,room:'',color:i%32,
    look:CampusCast.residents[i%CampusCast.residents.length].look,extra:i%4,
    action:['wave','run','bike','heart','walk','bike','run','idle'][i%8]
  }));
  const dt=1/30,stats=roots.map(()=>({calls:0,tri:0,bodies:0,rigs:0,upload:0,boneUpload:0,cpu:[],wall:[]}));
  // The game has already drawn the campus when peers start arriving.
  for(const tick of jobs[0])tick(40,dt,ctx);
  let initial;
  for(let k=-12;k<frames;k++){
    const t=(k+12)*dt;
    for(const [i,p] of people.entries()){
      const j=i-4,row=Math.floor(j/5),lane=j%5;
      const direction=back&&i>=4&&i%2?1:-1;
      const phase=t*(p.action==='bike'?3.3:p.action==='run'?2.9:.87)+i;
      p.x=x+direction*(i<4?2.76+.13*Math.sin(phase):7.3+4.35*row+1.12*Math.sin(phase));
      p.z=z+(i<4?(i-1.5)*1.08:(lane-2)*1.77+.45*Math.cos(phase));
      p.y=B.floor(p.x,p.z);p.yaw=Math.PI/2+.19*Math.cos(phase);
    }
    // Network pose first, then the same order as the world update loop.
    for(const i of [0,2,1]){
      const group=roots[i];
      const start=clock(),w=performance.now();
      if(i===0)a.update(people,t,dt);
      for(const tick of jobs[i])tick(t+41,dt,ctx);
      const mesh=count(group,camera);
      const cpu=clock()-start;
      if(i===0&&!back)assert.equal(mesh.bodies,n,'lost a visible peer');
      if(k===-12&&i===0)initial=round(cpu);
      if(k<0)continue;
      const m=stats[i];
      m.cpu.push(cpu);m.wall.push(performance.now()-w);m.calls+=mesh.calls;m.tri+=mesh.tri;m.bodies+=mesh.bodies;m.rigs+=mesh.rigs;m.upload+=mesh.upload;m.boneUpload+=mesh.boneUpload;
    }
    assert.equal(B.traffic.players.length,n);
    for(const p of people)assert(Number.isFinite(a.top(p.id)));
  }
  const rec={n,q,saver,back,west,initial};
  if(process.argv.includes('--batches')){
    for(const r of roots){
      const dict={};
      r.traverseVisible(m=>{
        if(!m.isMesh)return;
        const n=m.isInstancedMesh?m.count:1,g=m.geometry;
        dict[m.name]=(dict[m.name]||0)+n*visibleIndices(g)/3;
      });
      console.log(r.name,JSON.stringify(dict));
    }
  }
  for(const [i,m] of stats.entries()){
    const timings=m.wall.sort((a,b)=>a-b);
    rec[['avatars','life','cars'][i]]={
      calls:round(m.calls/frames),tri:Math.round(m.tri/frames),bodies:round(m.bodies/frames),rigs:round(m.rigs/frames),
      cpu:round(m.cpu.reduce((a,v)=>a+v,0)/frames),wallMedian:round(timings[frames>>1]),
      wallP95:round(timings[Math.ceil(frames*.95)-1]),
      MiB:round(bytes(roots[i])/1048576),upload:Math.round(m.upload/frames),boneUpload:Math.round(m.boneUpload/frames)
    };
  }
  // A second camera must keep seeing people outside the primary frustum.
  // Do this after taking the measurements so it does not affect timings.
  if(back){
    const reverse=camera.clone();
    reverse.lookAt(x+42,h+1.4,z);reverse.updateMatrixWorld();
    const facing=count(roots[0],camera),away=count(roots[0],reverse);
    assert(facing.bodies<n&&away.bodies>0&&facing.bodies+away.bodies>=n);
  }
  if(n===49&&q===0&&!back){
    const mirror=camera.clone();
    mirror.position.y=h-3.36;mirror.up.set(0,-1,0);
    mirror.lookAt(x-42,h-1.96,z);mirror.updateMatrixWorld();
    assert.equal(count(roots[0],mirror).bodies,n,'missing reflected peer');
    const actors=roots[0].children.filter(m=>m.isGroup);
    assert.equal(actors.length,n);
    const wardrobe=actor=>{
      const parts=[];
      actor.traverseVisible(m=>{
        if(m.isSkinnedMesh)parts.push([m.name,m.geometry.index.count,m.geometry.attributes.position.count]);
      });
      return parts.sort();
    };
    const near=actors.slice(0,4).map(wardrobe);
    const before=count(roots[0],camera);
    // A portrait lens spends the available detail on the entire group.
    const fov=camera.fov;
    camera.fov=24;camera.updateProjectionMatrix();
    mode.kind='camera';
    a.update(people,10,dt);
    const photo=count(roots[0],camera);
    assert.equal(photo.bodies,n);
    assert(photo.tri>before.tri);
    assert(photo.calls>before.calls,'zoom did not restore the near outlines');
    assert.deepEqual(actors.slice(0,4).map(wardrobe),near,'foreground was simplified');
    const complete=actors.map(wardrobe);
    options.conserve=!saver;
    mode.kind='wed';
    a.update(people,10.04,dt);
    assert.deepEqual(actors.map(wardrobe),complete,'viewfinder changed in saver mode');
    mode.kind='';inScene('ride');
    a.update(people,10.06,dt);
    assert.deepEqual(actors.map(wardrobe),complete,'arrival scene lost detail');
    inScene('walk');
    // Switching back must keep the original full-detail foreground.
    camera.fov=fov;camera.updateProjectionMatrix();
    mode.kind='';options.conserve=saver;
    a.update(people,10.08,dt);
    assert.equal(count(roots[0],camera).bodies,n);
    assert.deepEqual(actors.slice(0,4).map(wardrobe),near);
  }
  if(budget===null){
    results.push(rec);
    if(!quiet)console.log(JSON.stringify(rec));
  }
  return rec;
}
// A brief glance above the street should detach the crowd without
// rebuilding it on return. Indoor transitions must release even idle rigs.
function crowdTurn(){
  const live=new Set();
  const cast={...CampusCast,actor(key,opts){
    const actor=CampusCast.actor(key,opts);
    live.add(actor);
    actor.mesh.children[0].material.addEventListener('dispose',()=>live.delete(actor));
    return actor;
  }};
  const {B,camera,jobs,roots}=factory(cast,T,world,dom,1,{conserve:false,reflections:false},{kind:''},'walk',null);
  const x=107,z=148,h=B.floor(x,z)+1.68;
  const ctx={x,z,h,camera,season:1,night:0,mirrorWater:false,indoor:'',person:{x,y:h-1.68,z,action:'idle'}};
  camera.position.set(x,h,z);camera.fov=63;camera.aspect=16/9;camera.updateProjectionMatrix();
  function frame(i,above){
    camera.lookAt(above?x:x-42,above?h+42:h+1.4,z);camera.updateMatrixWorld();
    for(const tick of jobs[1])tick(41+i/60,1/60,ctx);
    count(roots[1],camera);
    return new Set(roots[1].children.filter(o=>o.userData.campusCast));
  }
  const first=frame(0,false);
  assert(first.size>8);
  assert.equal(frame(1,true).size,0);
  const again=frame(2,false);
  const hits=[...again].filter(o=>first.has(o));
  assert(hits.length>=Math.min(18,first.size*.6),'camera turn rebuilt the crowd');
  for(let i=3;i<160;i++)frame(i,true);
  assert.equal(live.size,0,'idle outdoor rigs did not expire');
  frame(160,false);
  assert(live.size>0);
  frame(161,true);ctx.indoor='class';frame(162,true);
  assert.equal(live.size,0,'indoor transition left spare outdoor rigs');
}
crowdTurn();
// Exercise the bundled road network as well as the controlled fixtures
// in people.cjs. Sample the same plazas and both lake shores at three
// times. Count the pedestrians in the traffic simulation, independently
// of which meshes happen to be visible to the current camera.
function campusWalkers(handheld){
  const options={crowd:.75,reflections:true,handheld,phoneBudget:handheld?1:0};
  const {B,jobs}=factory(CampusCast,T,world,dom,2,options,{kind:''},'walk',null);
  return [[-4,69],[-111,164],[-59,-166],[71,214],[-322,-361],[-398,-327],[-487,-287],[314,164]].map(([x,z])=>{
    const y=B.floor(x,z);
    const ctx={x,z,h:y+1.68,season:1,night:0,indoor:'',person:{x,y,z,action:'idle'}};
    let n=0;
    for(const time of [5,45,85]){
      for(const tick of jobs[1])tick(time,.035,ctx);
      n+=B.traffic.walkers.filter(p=>p.role===0&&Math.hypot(p.x-x,p.z-z)<85).length;
    }
    return n;
  });
}
const desktopCount=campusWalkers(false),phoneCount=campusWalkers(true);
const sum=counts=>counts.reduce((a,b)=>a+b,0);
const ratio=sum(phoneCount)/sum(desktopCount);
if(!quiet)console.log('Campus pedestrian samples',sum(desktopCount),sum(phoneCount));
assert(ratio>.72&&ratio<.94,'unexpected phone reduction '+ratio);
assert(phoneCount.every((n,i)=>n>0&&n<=desktopCount[i]),'lost a route or added a crowd');
// Compare the same classmates, angle and crowd setting. Only distant
// detail and ambient pedestrians may change on a phone.
const high=budget=>scenario(49,2,false,false,false,budget);
const standard=high(0),mobile=high(1),limited=high(2);
for(const key of ['avatars','life']){
  const tri=[standard,mobile,limited].map(result=>result[key].tri);
  if(!quiet)console.log('Triangles, desktop, phone and phone under load',key,tri);
  assert(tri[1]<tri[0]&&tri[2]<=tri[1],key+' detail budgets '+tri);
}
for(const r of [standard,mobile,limited])assert.equal(r.avatars.bodies,49);
for(const n of [1,20,49])scenario(n,0);
scenario(49,0,true);scenario(49,0,false,true);
scenario(49,1);
if(!quick){
  scenario(49,2);
  scenario(20,0,false,false,true);
  scenario(20,0,true,false,true);
}
if(quiet)console.log(JSON.stringify(results));
}
require('./character_fixture.cjs').loadCharacters().then(test).catch(e=>{console.error(e);process.exitCode=1});
