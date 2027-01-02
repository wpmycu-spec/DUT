// node tests/campus_life_motion.cjs
// Exercise the actual street solver, detached campus skeleton and outsole
// vertices. No animation, floor contact or joint position is mocked.
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path');
const T=require('../assets/three.min.js');
const {loadCharacters}=require('./character_fixture.cjs');
const read=name=>readFileSync(join(__dirname,'../src',name+'.js'),'utf8');
const joint=Function(read('wedding')+'\nreturn campusJoint')();
const probe=`
  let actor;
  B.routes=circuits;
  B.resolve=modelFor;
  B.reset=()=>{releaseActors(true);actor=null};
  B.pose=(model,role,time,travel,x,z,yaw,speed,aim=0,brake,stride=1)=>{
    const a=actor??(actor={...person(role),size:1.6/1.67,model,cycle:0,phase:1,style:0,gear:0,identity:.36});
    a.stride=stride;
    serial++;portraits=nearbyActors=midActors=0;
    prepareActor(a,{x,h:1.65,z},x,0,z,time,1);
    avatar(a,x,0,z,yaw,0,0,time,speed,2,0,sin(yaw),cos(yaw),travel,brake,aim);
    a.slot.actor.mesh.updateMatrixWorld(true);
    for(const m of kit)m.count=0;
    return a.slot.actor.mesh.getObjectByName(model.key);
  };
  B.street=()=>{
    circuits.length=0;
    const c=circuit([[1900,0],[2100,0],[2100,50],[1900,50]],WALK,0,0,false,1);
    c.ambient=c.mobile=c.group;
    const g=c.group[0];g.shift=100;g.cohort=0;
    Object.assign(g.agent,{style:0,gear:0,phase:2.83,cycle:.2});
    return {c,g};
  };
`;
function fixture(cast,roads=[]){
  const B={data:{roads},g:()=>0,free:()=>true,floor:()=>0,add:m=>B.root=m,tick:f=>B.tick=f,
    traffic:{players:[],walkers:[],nearby:[],blocked:()=>false}};
  const script=read('life').replace('  B.tick((elapsed,dt,ctx)=>{',probe+'$&');
  Function('THREE','CampusCast','campusJoint','B','floorAt','reduceMotion',
    script+'\nbuildLife(B)')(T,cast,joint,B,B.floor,()=>B.calm);
  return B;
}
const soles=new WeakMap(),tmp=new T.Vector3();
function sole(body){
  const g=body.geometry;
  if(soles.has(g))return soles.get(g);
  const {position,skinIndex,skinWeight}=g.attributes;
  const rig=body.skeleton;
  const data=['L','R'].map(s=>{
    const j=rig.bones.indexOf(rig.getBoneByName('Shoe'+s)),rim=[];
    for(let i=0;i<position.count;i++){
      if(skinIndex.getX(i)===j&&skinWeight.getX(i)>.999&&position.getY(i)<.057)
        rim.push(new T.Vector3().fromBufferAttribute(position,i).applyMatrix4(rig.boneInverses[j]));
    }
    assert(rim.length>2,'No rigid outsole '+body.name);
    const edge=k=>rim.reduce((a,b)=>a.y-b.y<k*(a.z-b.z)?a:b);
    return {s,rim,heel:edge(-.062),toe:edge(.2)};
  });
  soles.set(g,data);
  return data;
}
function feet(body){
  return sole(body).map(({s,rim,heel,toe})=>{
    const matrix=name=>new T.Matrix4().multiplyMatrices(body.matrixWorld,body.skeleton.getBoneByName(name+s).matrixWorld);
    const shoe=matrix('Shoe'),ankle=new T.Vector3().setFromMatrixPosition(shoe);
    let gap=Infinity;
    for(const point of rim)gap=Math.min(gap,tmp.copy(point).applyMatrix4(shoe).y);
    return {gap,heel:heel.clone().applyMatrix4(shoe),toe:toe.clone().applyMatrix4(shoe),ankle,shoe,
      knee:new T.Vector3().setFromMatrixPosition(matrix('Calf')),
      hip:new T.Vector3().setFromMatrixPosition(matrix('Thigh'))};
  });
}
const horizontal=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function bends(B,cast){
  let peak=0,tight=0,count=0;
  for(const model of cast.pedestrians)for(const radius of [-2.4,2.4,-1,1])for(const hz of [24,60,120]){
    B.reset();
    const pace=1.31,step=1.116,aim=pace*.71/(2*radius);
    const planted=[{},{}];
    for(let i=0;i<2*hz;i++){
      const d=i*pace/hz,angle=d/radius;
      const x=radius*(1-Math.cos(angle)),z=radius*Math.sin(angle);
      const body=B.pose(model,0,5+i/hz,d,x,z,angle,pace,aim),pair=feet(body);
      assert(Math.min(...pair.map(f=>f.gap))<.006,'Both shoes in flight during a walk');
      assert(pair[0].ankle.distanceTo(pair[1].ankle)>.078,'Ankles crossed');
      for(const [k,f] of pair.entries()){
        const t=(d/step+k*.5)%1;
        assert(f.gap>-.001,'Below pavement');
        const phase=t<.12?'heel':t>.46&&t<.595?'toe':null;
        const mark=planted[k];
        if(phase!==mark.phase){mark.phase=phase;mark.point=phase&&f[phase]}
        if(!phase)continue;
        // Track the same material point, not the lowest point each frame.
        const drift=horizontal(f[phase],mark.point);
        if(Math.abs(radius)>1)peak=Math.max(peak,drift);
        else tight=Math.max(tight,drift);
      }
      count++;
    }
  }
  assert(peak<.0015,'Sliding on a 2.4 m bend '+peak);
  assert(tight<.017,'Sliding on a 1 m bend '+tight);
  console.log('Bends at 24/60/120 Hz',count,'poses, peak heel/toe drift (mm)',
    (1000*peak).toFixed(3),'and on a 1 m corner',(1000*tight).toFixed(3));
}
function running(B,cast){
  let minJoint=180,maxKnee=0,maxSpeed=0,contact=0;
  const steps=240,pace=3,dt=1.89/(pace*steps);
  for(const model of [...cast.pedestrians,{key:'coach',male:true}]){
    B.reset();
    let old,air=0;
    for(let i=0;i<steps;i++){
      const d=pace*i*dt,body=B.pose(model,2,10+i*dt,d,0,d,0,pace);
      const pair=feet(body),height=.5*(pair[0].hip.y+pair[1].hip.y);
      if(old!==undefined)maxSpeed=Math.max(maxSpeed,Math.abs(height-old)/dt);
      old=height;
      if(pair.every(f=>f.gap>.03))air++;
      for(const [k,f] of pair.entries()){
        const phase=(i/steps+.5*k)%1;
        if(phase<.336)contact=Math.max(contact,Math.abs(f.gap-.023));
        assert(f.gap>.022&&f.gap<.325,'Missed the track '+model.key);
        const toe=new T.Vector3(0,0,1).transformDirection(f.shoe);
        const shin=f.knee.clone().sub(f.ankle);
        const thigh=f.hip.clone().sub(f.knee);
        minJoint=Math.min(minJoint,shin.angleTo(toe)*180/Math.PI);
        maxKnee=Math.max(maxKnee,shin.negate().angleTo(thigh)*180/Math.PI);
      }
    }
    assert(air>steps*.14&&air<steps*.38,'Missing or excessive flight '+model.key);
  }
  assert(minJoint>50&&maxKnee<171,'Folded ankle or snapped knee '+[minJoint,maxKnee]);
  assert(maxSpeed<.93,'Hip dropped twice on a running step '+maxSpeed);
  assert(contact<.006,'Running support left track '+contact);
  console.log(cast.pedestrians.length,'runners and coach, minimum ankle angle',minJoint.toFixed(2),
    'degrees, maximum knee angle',maxKnee.toFixed(2),'degrees, peak hip speed',maxSpeed.toFixed(3),'m/s');
}
function sweatshirt(B,cast){
  const model=cast.pedestrians.find(m=>m.key==='street-oat');
  B.reset();
  let maxAngle=0,maxWrist=0,minWrist=Infinity;
  for(let i=0;i<96;i++){
    const d=i*1.116/96;
    const rig=B.pose(model,0,1+d/1.31,d,0,d,0,1.31).skeleton;
    const frame=rig.getBoneByName('Torso').matrixWorld.clone().invert();
    const point=k=>new T.Vector3().setFromMatrixPosition(rig.getBoneByName(k).matrixWorld).applyMatrix4(frame);
    for(const s of ['L','R']){
      const upper=point('Lower'+s).sub(point('Upper'+s));
      maxAngle=Math.max(maxAngle,Math.asin(Math.abs(upper.x)/upper.length())*180/Math.PI);
      const x=Math.abs(point('Hand'+s).x);
      minWrist=Math.min(minWrist,x);maxWrist=Math.max(maxWrist,x);
    }
  }
  assert(maxAngle<8&&minWrist>.19&&maxWrist<.237,'Sweatshirt arm clearance '+[maxAngle,minWrist,maxWrist]);
  console.log('Sweatshirt upper arm spread',maxAngle.toFixed(2),'degrees, wrist distance from centre',
    Math.round(1000*minWrist),'-',Math.round(1000*maxWrist),'mm');
}
function streetCast(cast){
  const {routes,resolve}=fixture(cast,require('../assets/world.json').roads);
  const students=new Set(cast.pedestrians.map(c=>c.key));
  const cut=c=>c.outfit||c.key;
  for(const level of ['group','ambient','mobile']){
    const groups=new Set(),seen=new Set(),staff=[];
    for(const route of routes)for(const g of route[level]){
      if(groups.has(g))continue;
      groups.add(g);
      const a=resolve(g.agent);
      if(!students.has(a.key)){
        assert(!g.friend,'Employee joined a student pair');
        assert.equal(g.agent.role,a.key==='coach'?2:0);
        if(a.key!=='coach')assert.equal(g.agent.gear,0);
        staff.push(a.key);
        continue;
      }
      seen.add(a.key);
      if(g.friend){
        const b=resolve(g.friend);
        assert.notEqual(cut(a),cut(b),'Matching outfits on a pair');
        assert.notEqual(a.face||a.key,b.face||b.key,'Matching faces on a pair');
        seen.add(b.key);
      }
    }
    assert.deepEqual(seen,students);
    assert.deepEqual(staff.sort(),['baker','barista','chef','coach']);
  }
}
function cadence(B,cast){
  const world=require('../assets/world.json');
  const {routes}=fixture(cast,world.roads);
  for(const role of [0,2]){
    const run=role===2,base=run?1.89:1.116,rates=[];
    for(const c of routes)if(c.role===role)for(const group of c.group){
      for(const a of [group.agent,group.friend])if(a){
        const length=base*a.stride*a.size*1.67/1.6;
        rates.push({rate:120*c.pace/length,stride:a.stride,pace:c.pace});
      }
    }
    rates.sort((a,b)=>a.rate-b.rate);
    assert(rates.length>8);
    const slow=rates[0],fast=rates.at(-1);
    assert(slow.rate>(run?155:95)&&fast.rate<(run?200:149),'Unbalanced cadence');
    let minLag=Infinity,maxLag=0,minimumCounter=1;
    const traces=new Set();
    for(const model of cast.pedestrians)for(const {pace,stride} of [slow,fast]){
      B.reset();
      const ticks=160,period=base*stride/pace;
      const first={Upper:[0,0],Lower:[0,0],Hand:[0,0],Shoe:[0,0]};
      let opposed=0;
      const trace=[];
      for(let i=0;i<ticks;i++){
        const t=i/ticks,angle=t*2*Math.PI,d=t*period*pace;
        const mesh=B.pose(model,role,1+t*period,d,0,d,0,pace,0,undefined,stride);
        const z=name=>mesh.skeleton.getBoneByName(name).matrixWorld.elements[14];
        const spread=k=>z(k+'L')-z(k+'R');
        for(const [k,p] of Object.entries(first)){
          const v=spread(k);
          p[0]+=v*Math.cos(angle);p[1]+=v*Math.sin(angle);
        }
        opposed+=+(spread('Hand')*spread('Shoe')<0);
        if(i%10===0)trace.push(Math.round(1000*spread('Hand')));
      }
      // Eliminate all differences in identity, speed, height and timing.
      // A shared coat may not give two people the same arm trajectory.
      if(pace===slow.pace&&stride===slow.stride)traces.add(trace.join(','));
      // Phase of the first harmonic is less sensitive to where a
      // rounded maximum happens to fall between two samples.
      const peak=k=>Math.atan2(first[k][1],first[k][0]);
      const lag=(a,b)=>Math.sin(peak(b)-peak(a));
      assert(lag('Upper','Lower')>0&&lag('Lower','Hand')>0,'Arm order '+model.key);
      const wait=period*(peak('Hand')-peak('Upper'))/(2*Math.PI);
      minLag=Math.min(minLag,wait);maxLag=Math.max(maxLag,wait);
      minimumCounter=Math.min(minimumCounter,opposed/ticks);
    }
    assert.equal(traces.size,cast.pedestrians.length,'Duplicated swing');
    assert(minLag>.012&&maxLag<.086&&minimumCounter>.8,'Rigid or in-phase arms');
    console.log(run?'Run':'Walk',rates.length,'route actors, median',rates[rates.length>>1].rate.toFixed(1),
      'steps per minute, shoulder to wrist',Math.round(minLag*1000),'-',Math.round(maxLag*1000),'ms');
  }
}
function pivot(B,cast){
  let peak=0;
  for(const hz of [30,60,120])for(const dir of [-1,1])for(let k=0;k<cast.pedestrians.length;k++){
    B.reset();
    const model=cast.pedestrians[k],dt=1/hz;
    let old,x=0,z=0;
    for(let i=-4;i<=hz;i++){
      const t=i*dt,r=Math.max(0,Math.min(1,(t-.36)/.4));
      const d=1.116*(1+k/12)+1.31*(t<0?t:.2*r*r+Math.max(0,t-.76));
      const angle=dir*Math.PI*Math.max(0,Math.min(1,(t+dt)/.648));
      if(old){
        x+=Math.sin((angle+old.angle)/2)*(d-old.d);
        z+=Math.cos((angle+old.angle)/2)*(d-old.d);
      }
      const body=B.pose(model,0,10+t,d,x,z,angle,t<0?1.31:r*1.31,
        t>=0&&t<.6?dir:0,t>=0&&t<.76?10:undefined);
      const pair=feet(body);
      assert(pair.some(f=>f.gap<.006),'Pivot lost both contacts');
      if(old)for(const [j,f] of pair.entries()){
        const speed=f.ankle.distanceTo(old.pair[j].ankle)/dt;
        assert(speed<5.3,'Discontinuous landing on a pivot '+[hz,t,speed]);
        if(t>.02&&t<.36)peak=Math.max(peak,speed);
      }
      old={pair,angle,d};
    }
  }
  assert(peak<3,'Abrupt change of pivot foot '+peak);
  console.log('Both half turns and restart, peak pivot ankle speed',peak.toFixed(3),'m/s');
}
function attention(B){
  B.reset();
  const {c,g}=B.street(),a=g.agent,ctx={h:1.65,z:1.4,night:0,season:2};
  const frame=t=>{
    // Let the walker approach, then keep the relative distance fixed.
    ctx.x=2009.1+Math.max(0,t*c.pace-2.1);
    B.tick(t,1/60,ctx);
    return a.slot.data;
  };
  const shader={vertexShader:'',fragmentShader:'',uniforms:{}};
  frame(0);
  a.slot.actor.mesh.getObjectByName(a.model.key).material.onBeforeCompile(shader);
  let waves=0,blinks=0,raised=false,closed=false;
  for(let i=1;i<=660;i++){
    const data=frame(i/60),blink=shader.uniforms.castFace.value.y;
    if(!raised&&a.wave>.64)waves++;
    if(!closed&&blink>.82)blinks++;
    raised=a.wave>.64;closed=blink>.82;
    assert(data.blinkPhase===a.phase&&Math.abs(data.gaze)<=1);
    if(i>240)assert(a.wave<.01,'Holding a greeting for the entire encounter');
  }
  assert(waves===1&&blinks>=2&&blinks<=5,'Unexpected greeting or blink rate '+[waves,blinks]);
  B.calm=true;
  const quiet=frame(12);
  assert(quiet.blinkPhase===undefined&&quiet.gaze===0,'Reduced-motion eye gestures');
  console.log('One passing greeting and',blinks,'blinks in eleven seconds, reduced motion checked');
}
loadCharacters().then(cast=>{
  streetCast(cast);
  const B=fixture(cast);
  sweatshirt(B,cast);bends(B,cast);running(B,cast);cadence(B,cast);pivot(B,cast);attention(B);
}).catch(e=>{console.error(e);process.exitCode=1});
