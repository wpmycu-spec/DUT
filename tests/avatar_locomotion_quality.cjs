// node tests/avatar_locomotion_quality.cjs
// Measure fitted shoes, knees, hands and heading on the production archive.
// No gait clock, foot-lock flags or guide joint locations are read.
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const T=require('../assets/three.min.js');
const source=readFileSync(join(__dirname,'../src/avatar.js'),'utf8');
const {loadCharacters}=require('./character_fixture.cjs');
const {min,max,abs,sin,cos,PI,atan2,hypot}=Math;
const code=source+'\nreturn buildAvatars';
const deck={add(){},tick(){},floor:()=>0};
const vector=()=>new T.Vector3();
const yaw=m=>atan2(m.elements[8],m.elements[10]);
const soles=new WeakMap();

// Select visible tread points at a range of heel and toe angles in the
// bind pose. Track those same material points after skinning. Subtracting
// consecutive lowest vertices would count a rolling shoe as foot slide.
function contacts(mesh){
  const g=mesh.geometry;
  if(soles.has(g))return soles.get(g);
  const {position,skinIndex,skinWeight}=g.attributes,{bones}=mesh.skeleton;
  const result=['L','R'].map(k=>{
    const id=bones.findIndex(b=>b.name==='Shoe'+k),points=[];
    for(let j=0;j<position.count;j++){
      if(skinIndex.getX(j)===id&&skinWeight.getX(j)>.999&&position.getY(j)<.048)points.push(j);
    }
    assert(points.length>2,'missing tread on '+mesh.name);
    const support=new Set();
    for(let j=-10;j<=40;j++){
      const slope=j*.032;
      const h=i=>position.getY(i)-slope*position.getZ(i);
      support.add(points.reduce((a,b)=>h(a)<=h(b)?a:b));
    }
    return Array.from(support);
  });
  soles.set(g,result);
  return result;
}
function footDrift(a,b){
  if(a.gap>.0035||b.gap>.0035)return null;
  let best=Infinity;
  for(let i=0;i<a.rim.length;i++){
    const u=a.rim[i],v=b.rim[i];
    if(u.y>a.gap+.001||v.y>b.gap+.001)continue;
    best=min(best,hypot(u.x-v.x,u.z-v.z));
  }
  return Number.isFinite(best)?best:null;
}
function measure(cast){
  const build=Function('THREE','CampusCast',code)(T,cast);
  const team=build(deck);
  const p={id:'self',room:'',color:0,extra:0,x:0,y:0,z:0,yaw:0,action:'idle'};
  let t=0,frames=0,slip=0,pivotSlide=0,comparisons=0;
  function reset(person,heading=0){
    team.update([],t);
    t=0;
    // Use the same stature for comparing different garment cuts.
    Object.assign(p,{x:0,z:0,yaw:heading,character:person.key,look:person.look&~(7<<10),color:person.color});
    return pose(1/60);
  }
  function pose(dt,speed=0,spin=0){
    p.action=speed>7?'run':speed?'walk':'idle';
    const heading=p.yaw+spin*dt;
    p.yaw=atan2(sin(heading),cos(heading));
    p.x+=speed*dt*sin(p.yaw);p.z+=speed*dt*cos(p.yaw);
    team.update([p],t+=dt,dt);
    const root=team.actor(p.id);
    root.updateMatrixWorld(true);
    const mesh=root.getObjectByName(p.character),rig=mesh.skeleton;
    rig.update();frames++;
    const matrix=n=>rig.getBoneByName(n).matrixWorld;
    const at=n=>vector().setFromMatrixPosition(matrix(n));
    const feet=contacts(mesh).map((points,i)=>{
      const side=i?'R':'L';
      const rim=points.map(j=>mesh.getVertexPosition(j,vector()).applyMatrix4(mesh.matrixWorld));
      const gap=min(...rim.map(v=>v.y));
      const socket=at('Thigh'+side),knee=at('Calf'+side),ankle=at('Shoe'+side);
      const bend=180-socket.sub(knee).angleTo(ankle.sub(knee))*180/PI;
      assert(gap>-.001,p.character+' sole below test deck');
      return {gap,rim,bend,elbow:at('Lower'+side),wrist:at('Hand'+side)};
    });
    return {feet,neck:yaw(matrix('Skull')),chest:yaw(matrix('Torso'))};
  }
  for(const who of cast.residents)for(const hz of [22,30,60,120]){
    const dt=1/hz;
    for(const speed of [1.45,5.6,9.4]){
      const label=who.key+' '+hz+'Hz '+speed+'m/s';
      reset(who);
      for(let i=0;i<hz;i++)pose(dt,speed);
      const take=Array.from({length:3*hz},()=>pose(dt,speed));
      let overlap=0,flight=0;
      const strikes=[];
      for(const [i,f] of take.entries()){
        const down=f.feet.filter(s=>s.gap<.0035).length;
        if(!down)flight++;
        if(down===2)overlap++;
        if(!i)continue;
        for(const [k,s] of f.feet.entries()){
          const prev=take[i-1].feet[k];
          if(prev.gap>=.0035&&s.gap<.0035)strikes.push(i);
          const drift=footDrift(prev,s);
          if(drift!==null){slip=max(slip,drift);comparisons++}
        }
      }
      for(const k of [0,1]){
        const foot=take.map(f=>f.feet[k]);
        const rise=max(...foot.map(f=>f.gap)),fold=max(...foot.map(f=>f.bend));
        if(speed<2){
          const rate=hz*(strikes.length-1)/(strikes.at(-1)-strikes[0]);
          assert(rate>2.03&&rate<2.55,label+' short shuffling steps');
          assert(!flight&&overlap>hz*.2&&overlap<hz*1.3,label+' double support');
          assert(rise>.025&&rise<.073&&fold>42&&fold<69,label+' walking arc');
        }else{
          assert(flight>hz*.8&&flight<hz*2.3,label+' flight phase');
          assert(rise>(speed>7?.25:.20)&&rise<.32,label+' heel recovery');
          assert(fold>(speed>7?113:102)&&fold<135,label+' knee fold');
          assert(min(...foot.map(f=>f.elbow.z))<-.076,label+' elbow stayed in front');
          assert(min(...foot.map(f=>f.wrist.z))<.08,label+' wrist stopped before the hip');
        }
      }
      for(let j=0;j<hz*.45;j++)pose(dt);
      assert(pose(dt).feet.every(f=>f.gap<.002),'brake never settled '+label);
    }
  }
  // Spin through the angle wrap, pause in the middle of a step, and let
  // the opposite foot settle after the controller has stopped rotating.
  for(const hz of [15,22,30,60,120])for(const sign of [-1,1]){
    const dt=1/hz,steps=Math.round(hz*.35);
    reset(cast.get('qinghe'),sign*PI*.75);
    let prev=pose(dt),lead=0;
    for(let i=0;i<steps+hz;i++){
      const spin=i<steps?sign*PI*.5*hz/steps:0;
      const cur=pose(dt,0,spin);
      if(i<steps)lead=max(lead,sign*(cur.neck-cur.chest));
      assert(cur.feet.some(f=>f.gap<.002),'no loaded shoe on pivot');
      for(let k=0;k<2;k++)pivotSlide=max(pivotSlide,footDrift(prev.feet[k],cur.feet[k])||0);
      if(i===Math.floor(steps*.4)){
        const held=pose(0);
        for(let k=0;k<2;k++)assert(held.feet[k].rim[0].distanceTo(cur.feet[k].rim[0])<1e-6,
          'paused pivot moved a shoe');
      }
      prev=cur;
    }
    assert(lead>.1,'head did not lead the turn');
    assert(prev.feet.every(f=>f.gap<.002),'pivot never settled');
  }
  assert(comparisons>2000&&slip<.002,'planted sole drift '+slip);
  assert(pivotSlide<.005,'pivot sole drift '+pivotSlide);
  console.log('PASS',frames,'fitted poses,',comparisons,'contact pairs, worst travel / pivot slip (mm)',
    (1000*slip).toFixed(3),(1000*pivotSlide).toFixed(3));
}
loadCharacters().then(measure).catch(error=>{console.error(error);process.exitCode=1});
