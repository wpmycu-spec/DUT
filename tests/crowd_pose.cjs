// node tests/crowd_pose.cjs — walk the street rig on the production archive.
// Capture live joints in the detached skeleton and transform the actual tread
// vertices. Accessories and the character switch detail independently.
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path');
const T=require('../assets/three.min.js');
const read=name=>readFileSync(join(__dirname,'../src',name+'.js'),'utf8');
const campusJoint=Function(read('wedding')+'\nreturn campusJoint')();
const source=read('life');
const observe=`
  const actor={...person(WALK),cycle:0,phase:1};
  B.reset=()=>releaseActors(true);
  B.sample=(clock,travel,brake,pace,size,slope,model,gear,season,style,lod)=>{
    const level=lod<2?0:lod-1;
    Object.assign(actor,{size,gear,style,female:!model.male});
    if(actor.model!==model){
      B.reset();
      actor.model=model;
    }
    const view={x:[0,6,24,61][lod],z:0,h:1.65};
    serial++;portraits=nearbyActors=midActors=0;
    prepareActor(actor,view,0,0,0,clock,1);
    if(actor.slot.lod!==lod||!actor.slot.due)throw Error('missing scheduled pose '+lod);
    const slot=actor.slot;
    avatar(actor,0,0,0,0,slope,level,clock,pace,season,0,0,1,travel,brake);
    slot.actor.mesh.updateMatrixWorld(true);
    for(const p of kit)p.count=0;
    return slot.actor.mesh.getObjectByName(model.key);
  };
`;
function test(CampusCast){
  let grade=0;
  const floor=(x,z)=>grade*z;
  function build(B,code){
    Function('THREE','CampusCast','campusJoint','B','floorAt','visualOptions',
      code+'\nbuildLife(B)')(T,CampusCast,campusJoint,B,floor,{crowd:.25});
  }
  const B={data:{roads:[]},g:()=>0,free:()=>true,floor,add:()=>{},tick:()=>{}};
  build(B,source.replace('  B.tick((elapsed,dt,ctx)=>{',observe+'$&'));
  const v=new T.Vector3(),soles=new WeakMap();
  function fitted(body){
    const g=body.geometry;
    if(soles.has(g))return soles.get(g);
    const {position,skinIndex,skinWeight}=g.attributes;
    const rig=body.skeleton,idx=k=>rig.bones.findIndex(b=>b.name===k);
    const anchor=k=>new T.Vector3().setFromMatrixPosition(rig.boneInverses[idx(k)]).negate();
    const edges=['R','L'].map(s=>{
      const j=idx('Shoe'+s),rim=[];
      for(let i=0;i<position.count;i++){
        if(skinIndex.getX(i)===j&&skinWeight.getX(i)>.999&&position.getY(i)<.057){
          rim.push(new T.Vector3().fromBufferAttribute(position,i).applyMatrix4(rig.boneInverses[j]));
        }
      }
      assert(rim.length>2);
      const edge=angle=>rim.reduce((a,b)=>a.y-b.y<(a.z-b.z)*Math.tan(angle)?a:b);
      const length=(a,b)=>anchor(a+s).distanceTo(anchor(b+s));
      return {s,rim,heel:edge(-.124/2),toe:edge(.4/2),upper:length('Upper','Lower'),lower:length('Lower','Hand'),
        thigh:length('Thigh','Calf'),shin:length('Calf','Shoe')};
    });
    soles.set(g,edges);
    return edges;
  }
  function measure(body){
    const matrix=k=>new T.Matrix4().multiplyMatrices(body.matrixWorld,body.skeleton.getBoneByName(k).matrixWorld);
    return fitted(body).map(profile=>{
      const s=profile.s,point=k=>new T.Vector3().setFromMatrixPosition(matrix(k+s));
      const shoe=matrix('Shoe'+s);
      let gap=Infinity;
      for(const q of profile.rim){
        v.copy(q).applyMatrix4(shoe);
        gap=Math.min(gap,v.y-floor(v.x,v.z));
      }
      return {profile,gap,shoe,shoulder:point('Upper'),elbow:point('Lower'),wrist:point('Hand'),
        hip:point('Thigh'),knuckle:point('Knuckles'),knee:point('Calf'),ankle:point('Shoe')};
    });
  }
  function jointX(body,name){
    return v.setFromMatrixPosition(body.skeleton.getBoneByName(name).matrixWorld).applyMatrix4(body.matrixWorld).x;
  }
  let frames=0,model;
  function pose(cycle,{size=1,lod=0,season=2,style=0,gear=0,stop,pace=1.31}={}){
    const scale=size*1.67/1.6,ramp=stop===undefined?1:Math.min(1,Math.max(0,(stop-.36)/.4));
    const travel=cycle*1.116*scale+(stop===undefined?0:.2*pace*ramp*ramp);
    const body=B.sample(10+(stop||0),travel,stop===undefined?undefined:10,pace*ramp,size,Math.atan(grade),
      model,gear,season,style,lod);
    const feet=measure(body);
    for(const f of feet){
      const length=(k,a,b)=>Math.abs(a.distanceTo(b)/scale-f.profile[k]);
      assert(length('upper',f.shoulder,f.elbow)<.001&&length('lower',f.elbow,f.wrist)<.001,'arm stretched');
      assert(length('thigh',f.hip,f.knee)<.001&&length('shin',f.knee,f.ankle)<.001,'leg stretched');
      assert(f.gap>-.001&&f.gap<.105,model.key+' shoe clearance '+f.gap+' at LOD '+lod);
    }
    assert(Math.min(feet[0].gap,feet[1].gap)<.006,model.key+' lost support at LOD '+lod);
    frames++;
    return {body,feet,scale,travel};
  }
  let peakKnee=0,peakDrift=0,peakJump=0,peakWrist=0,peakStopped=0,peakDetail=0;
  for(model of CampusCast.pedestrians){
    for(const [size,slope,season] of [[.925,-.13,1],[1,0,2],[1.071,.13,3]]){
      grade=slope;
      let last,opposed=0,counter=0,heel,toe,hipSwing=0,headSwing=0;
      const arcs={shoulder:[0,0],elbow:[0,0],wrist:[0,0]};
      for(let j=0;j<=240;j++){
        const cycle=j/240,{body,feet,scale,travel}=pose(cycle,{size,season});
        const [a,b]=feet;
        if((a.hip.z-b.hip.z)*(a.shoulder.z-b.shoulder.z)<0)opposed++;
        if((a.ankle.z-b.ankle.z)*(a.wrist.z-b.wrist.z)<0)counter++;
        for(const [i,f] of feet.entries()){
          if(last)peakKnee=Math.max(peakKnee,f.knee.distanceTo(last[i].knee)/scale);
          if(f.gap>.012)assert((a.hip.x+b.hip.x)*(i?1:-1)<0,'leaning over the free foot');
        }
        if(!grade){
          // Compare one complete cycle, omitting the repeated heel strike.
          // The first harmonic measures travel timing across different cuts
          // without relying on the exact frame of a rounded extremum.
          if(j<240){
            const phase=2*Math.PI*cycle,c=Math.cos(phase),s=Math.sin(phase);
            hipSwing=Math.max(hipSwing,Math.abs(a.hip.x+b.hip.x)/2);
            headSwing=Math.max(headSwing,Math.abs(jointX(body,'Skull')));
            for(const name of Object.keys(arcs)){
              const distance=b[name].z-a[name].z;
              arcs[name][0]+=distance*c;arcs[name][1]+=distance*s;
            }
          }
          // Follow one fixed, loaded vertex per roll in world Z. The
          // turnover angle, rather than the end of a rounded toe cap,
          // identifies the middle of each model's actual contact patch.
          const track=q=>v.copy(q).applyMatrix4(b.shoe).z+travel;
          if(cycle<.12){
            const z=track(b.profile.heel);heel??=z;peakDrift=Math.max(peakDrift,Math.abs(z-heel));
          }
          if(cycle>.45&&cycle<.595){
            const z=track(b.profile.toe);toe??=z;peakDrift=Math.max(peakDrift,Math.abs(z-toe));
          }
        }
        last=feet;
      }
      if(!grade){
        const peak=([c,s])=>Math.atan2(s,c)/(2*Math.PI);
        const shoulder=peak(arcs.shoulder),elbow=peak(arcs.elbow),wrist=peak(arcs.wrist);
        assert(hipSwing>.018&&headSwing>.25*hipSwing&&headSwing<.8*hipSwing,model.key+' lost counter-lean');
        assert(shoulder<elbow&&elbow<wrist&&wrist-shoulder>.015,model.key+' arms swing as one rigid link');
      }
      assert(opposed>225&&counter>205,model.key+' lost counter-rotation');
    }
    assert(peakKnee<.016,model.key+' knee snapped near full extension '+peakKnee);
    assert(peakDrift<.001,model.key+' support edge slid '+peakDrift);
    for(const gear of [0,2])for(let i=0;i<16;i++){
      grade=[-.13,0,.13][i%3];
      const cycle=i/16,ref=pose(cycle,{gear}).feet;
      for(const lod of [1,2,3]){
        const links=pose(cycle,{gear,lod}).feet;
        for(const [j,f] of links.entries()){
          for(const name of ['shoulder','elbow','wrist','hip','knee','ankle']){
            const delta=f[name].distanceTo(ref[j][name]);
            peakDetail=Math.max(peakDetail,delta);
            assert(delta<.001,model.key+' '+name+' moved at LOD '+lod+': '+delta);
          }
        }
      }
    }
    for(let i=0;i<24;i++){
      grade=[-.09,0,.09][i%3];
      const size=i%2?.923:1.071;
      let last;
      for(let j=0;j<=46;j++){
        const stop=j/60,{feet,scale}=pose(i/24,{size,stop});
        for(const [k,f] of feet.entries()){
          if(last){
            peakJump=Math.max(peakJump,f.ankle.distanceTo(last[k].ankle)/scale);
            peakWrist=Math.max(peakWrist,f.wrist.distanceTo(last[k].wrist)/scale);
            assert(peakJump<.068,'foot jumped while turning');
            assert(peakWrist<.035,'wrist jumped while turning');
          }
          if(j===21){
            peakStopped=Math.max(peakStopped,f.gap);
            assert(f.gap<.006,'stopped with one shoe in the air');
            // Fitted wrist heights differ relative to the hip. The hand
            // must pass the hip and hang at nearly full anatomical reach.
            assert(Math.abs(f.wrist.z)/scale<.045&&f.knuckle.y<f.hip.y&&
              f.shoulder.y-f.wrist.y>.95*(f.profile.upper+f.profile.lower)*scale,'arm froze in mid-swing');
            assert(f.shoe.elements[8]*(k?1:-1)>.075,'lost relaxed toe angle');
          }
        }
        if(j===21){
          const [a,b]=feet;
          assert(Math.abs(a.ankle.z-b.ankle.z)/scale<.318,'stopped in a split');
          assert((b.ankle.x-a.ankle.x)/scale>.17,'feet met during turn');
        }
        last=feet;
      }
    }
    // Approach from the far mesh while a heel is planted. Retain the
    // old contact on the cut, then use the finer tread once it settles.
    grade=0;
    B.reset();
    const approach=(j,lod)=>measure(B.sample(8+j/60,0,undefined,1.31,1,0,model,0,2,0,lod));
    const far=approach(0,3),near=approach(1,0);
    for(const [k,f] of near.entries()){
      assert(f.ankle.distanceTo(far[k].ankle)<.001,'foot jumped when approaching '+model.key);
    }
    let settled=near;
    for(let j=2;j<=16;j++)settled=approach(j,0);
    for(const f of settled)assert(f.gap>-.001&&f.gap<.006,'stale heel profile '+model.key);
  }
  B.reset();
  // Exercise the unmodified dispatcher on a narrow walk. A classmate
  // triggers the stop; the walker must plant both shoes, turn and restart.
  grade=0;
  const traffic={players:[],walkers:[],nearby:[],blocked:()=>false};
  const path=[[1950,0],[2050,0]],ctx={x:2000,z:0,h:1.65,season:2,night:0};
  const street={...B,traffic,studentWalks:[{path,divided:true}],tick:f=>street.step=f,add:m=>street.root=m};
  // Follow a real street actor through 04:00. Manual time, a room
  // correction or a cut must end the continuity of the shot.
  {
    const climate={clock:'auto',autoSeason:true,clockRevision:1};
    const coats=new Map();
    const scene={...street,coats,tick:f=>scene.step=f,add:()=>{}};
    build(scene,source.replace(/  function avatar\(a,[^{}]+\{/, '$& B.coats.set(a,season);'));
    let walker;
    function costume(season,indoor=false){
      coats.clear();
      scene.step(5,1/60,{...ctx,night:1,season,climate,indoor});
      if(indoor){assert.equal(coats.size,0);return}
      walker??=coats.keys().next().value;
      assert(coats.has(walker),'the same walker must remain in the shot');
      return coats.get(walker);
    }
    assert.equal(costume(2),2);
    assert.equal(costume(3),2);
    assert.equal(costume(3),2);
    climate.clockRevision++;
    assert.equal(costume(3),3);
    assert.equal(costume(0),3);
    costume(0,true);
    assert.equal(costume(0),0);
    climate.autoSeason=false;
    assert.equal(costume(1),1);
    climate.autoSeason=true;
    assert.equal(costume(2),2);
    climate.clock='fixed';
    assert.equal(costume(3),3);
    traffic.walkers.length=0;
  }
  build(street,source);
  const dt=1/30;
  street.step(5,dt,ctx);
  const start=traffic.walkers[0],s=Math.sin(start.yaw),c=Math.cos(start.yaw);
  ctx.x=start.x+1.6*c;ctx.z=start.z-1.6*s;
  traffic.players.push({x:start.x+2.6*s,y:0,z:start.z+2.6*c,action:'idle'});
  let planted=false,walkingAgain=false;
  for(let i=1;i<=55;i++){
    street.step(5+i*dt,dt,ctx);
    const a=traffic.walkers.find(p=>p.phase===start.phase);
    assert(a);
    if(a.speed===0){
      street.root.updateMatrixWorld(true);
      const actors=street.root.children.filter(m=>m.userData.campusCast&&
        Math.hypot(m.matrixWorld.elements[12]-a.x,m.matrixWorld.elements[14]-a.z)<.001);
      assert.equal(actors.length,1);
      const group=actors[0];
      const feet=measure(group.getObjectByName(group.userData.campusCast));
      planted||=feet.every(f=>Math.abs(f.shoe.elements[9])<.001&&Math.abs(f.gap-.003)<.002);
    }else if(planted&&a.speed>1&&Math.cos(a.yaw-start.yaw)<-.9)walkingAgain=true;
  }
  assert(planted&&walkingAgain,'missed the stop or restart at a blocked junction');
  const mm=x=>(x*1000).toFixed(3);
  console.log('Street gait, braking, restart and four detail levels',frames,'poses',
    'peak heel/toe drift',mm(peakDrift),'mm, knee',mm(peakKnee),'mm, stopped gap',mm(peakStopped),
    'mm, LOD displacement',mm(peakDetail),'mm');
}
require('./character_fixture.cjs').loadCharacters().then(test).catch(e=>{console.error(e);process.exitCode=1});
