// node tests/crowd_pose.cjs
// Exercise the street figures independently of the skinned player. Observe
// the endpoints sent to the strip and instance builders, and the real soles.
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path');
const T=require('../assets/three.min.js');
const scene=new T.Scene(),B={data:{roads:[]},g:()=>0,free:()=>true,add:m=>scene.add(m),tick:f=>B.step=f};
let grade=0;
const floor=B.floor=(x,z)=>grade*z;
const observe=`
  const actor={...person(WALK),cap:false,gear:0,style:0,cycle:0,phase:1};
  const strip=limb,rodLink=link;
  const point=(m,p,i)=>new T.Vector3(p[i],p[i+1],p[i+2]).applyMatrix4(m);
  limb=(m,...p)=>{
    B.spans.push([0,3,6].map(i=>point(m,p,i)));
    strip(m,...p);
  };
  link=(pool,m,...p)=>{
    if((p[8]===actor.leg||p[8]===actor.coat)&&distant){
      const u=point(m,p,0),v=point(m,p,3);
      if(u.distanceTo(v)>.18)B.spans.push([u,v]);
    }
    rodLink(pool,m,...p);
  };
`;
const draw=`
    const {size,level,travel,speed,brake,gear,style,slope}=ctx;
    Object.assign(actor,{size,gear,style,pony:size<1});
    detailDepth=level===0?1:level===1?30**2:60**2;
    closePortrait=level===0;
    distant=level>0;
    smallParts(distant);
    B.coat=streetSeason(actor,ctx.season);
    avatar(actor,0,0,0,0,slope,level,elapsed,speed,B.coat,0,0,1,travel,brake);
    smallParts(false);
    finishLimbs();
    return;
`;
const source=readFileSync(join(__dirname,'../src/life.js'),'utf8');
const life=source
  .replace('  B.tick((elapsed,dt,ctx)=>{',observe+'$&')
  .replace('    trafficBounds();',draw+'$&');
Function('THREE','B','floorAt',life+'\nbuildLife(B)')(T,B,floor);
const trainers=scene.getObjectByName('系带运动鞋'),p=trainers.geometry.attributes.position;
const rim=[];
for(let i=0;i<p.count;i++)if(p.getY(i)<-.086)rim.push(new T.Vector3().fromBufferAttribute(p,i));
assert(rim.length>16);
const edge=rim.filter(q=>q.y<-.09).sort((a,b)=>a.z-b.z);
const v=new T.Vector3();
let frames=0,peakKnee=0,peakDrift=0;
function pose(cycle,{size=1,level=0,season=2,style=0,gear=0,stop,pace=1.31}={}){
  const scale=size*1.67/1.707,ramp=stop===undefined?1:Math.min(1,Math.max(0,(stop-.36)/.4));
  const travel=cycle*1.116*scale+(stop===undefined?0:.2*pace*ramp*ramp);
  B.spans=[];
  B.step(10+(stop||0),1/60,{x:0,h:1.65,z:0,night:0,travel,size,level,season,style,gear,
    slope:Math.atan(grade),speed:pace*ramp,brake:stop===undefined?undefined:10});
  frames++;
  const spans=B.spans;
  if(level){
    assert.equal(spans.length,8);
    return spans;
  }
  assert.equal(spans.length,4);
  assert.equal(trainers.count,2);
  const feet=[0,1].map(i=>{
    const [wrist,elbow,shoulder]=spans[i*2],[ankle,knee,hip]=spans[i*2+1];
    const shoe=new T.Matrix4();
    trainers.getMatrixAt(i,shoe);
    assert(v.setFromMatrixPosition(shoe).distanceTo(ankle)<.0001);
    let gap=Infinity;
    for(const q of rim){
      v.copy(q).applyMatrix4(shoe);
      gap=Math.min(gap,v.y-floor(v.x,v.z));
    }
    assert(gap>-.001&&gap<.105,'shoe clearance '+gap);
    return {wrist,elbow,shoulder,ankle,knee,hip,shoe,gap};
  });
  assert(Math.min(...feet.map(f=>f.gap))<.006,'lost support');
  return {feet,scale,travel,spans};
}
// Follow the same student through 04:00. A selection, a room time
// correction, or leaving the frame must end the continuity of the shot.
{
  const climate={clock:'auto',autoSeason:true,clockRevision:1};
  function costume(season,indoor=false){
    B.spans=[];
    B.step(10,1/60,{x:0,h:1.65,z:0,night:1,travel:0,size:1,level:0,season,
      style:0,gear:0,slope:0,speed:1,climate,indoor});
    return B.coat;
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
}
for(const [size,slope,season] of [[.925,-.13,1],[1,0,2],[1.071,.13,3]]){
  grade=slope;
  let last,opposed=0,counter=0,heel,toe;
  for(let j=0;j<=240;j++){
    const cycle=j/240,{feet,scale,travel}=pose(cycle,{size,season});
    const [a,b]=feet;
    if((a.hip.z-b.hip.z)*(a.shoulder.z-b.shoulder.z)<0)opposed++;
    if((a.ankle.z-b.ankle.z)*(a.wrist.z-b.wrist.z)<0)counter++;
    for(const [i,f] of feet.entries()){
      assert(Math.abs(f.shoulder.distanceTo(f.elbow)/scale-.28)<.001,'upper arm stretch');
      assert(Math.abs(f.wrist.distanceTo(f.elbow)/scale-.262)<.001,'forearm stretch');
      if(last)peakKnee=Math.max(peakKnee,f.knee.distanceTo(last[i].knee)/scale);
      if(f.gap>.012)assert((a.hip.x+b.hip.x)*(i?1:-1)<0,'leaning over the free foot');
    }
    if(!grade){
      // Follow a fixed vertex through the heel and toe rolls in world Z.
      const track=q=>v.copy(q).applyMatrix4(b.shoe).z+travel;
      if(cycle<.12){
        const z=track(edge[0]);heel??=z;peakDrift=Math.max(peakDrift,Math.abs(z-heel));
      }
      if(cycle>.45&&cycle<.595){
        const z=track(edge.at(-1));toe??=z;peakDrift=Math.max(peakDrift,Math.abs(z-toe));
      }
    }
    last=feet;
  }
  assert(opposed>225&&counter>205,'lost counter-rotation');
}
assert(peakKnee<.016,'knee snapped near full extension '+peakKnee);
assert(peakDrift<.001,'support edge slid '+peakDrift);
grade=0;
for(const gear of [0,2])for(let i=0;i<16;i++){
  const cycle=i/16,{spans}=pose(cycle,{gear});
  for(const level of [1,2]){
    const links=pose(cycle,{gear,level});
    for(const [j,[bottom,middle,top]] of spans.entries()){
      const [u,v]=links[2*j],[w,x]=links[2*j+1];
      assert(u.distanceTo(bottom)<.001&&v.distanceTo(middle)<.001&&w.distanceTo(middle)<.001,'joint moved at LOD change');
      // Distant trousers tuck the last centimetre under the coat.
      assert(Math.hypot(x.x-top.x,x.z-top.z)<.001&&Math.abs(x.y-top.y)<.014);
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
        assert(f.ankle.distanceTo(last[k].ankle)/scale<.068,'foot jumped while turning');
        assert(f.wrist.distanceTo(last[k].wrist)/scale<.035,'wrist jumped while turning');
      }
      if(j===21){
        assert(f.gap<.006,'stopped with one shoe in the air');
        assert(Math.abs(f.wrist.z)/scale<.045&&f.wrist.y<f.hip.y,'arm froze in mid-swing');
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
// Check the unmodified dispatcher too. A classmate blocks a narrow walk.
// The route must send the stop to the rig and retire it on the way back.
{
  grade=0;
  const traffic={players:[],walkers:[],nearby:[],blocked:()=>false};
  const path=[[1950,0],[2050,0]],ctx={x:2000,z:0,h:1.65,season:2,night:0};
  const street={...B,traffic,studentWalks:[{path,divided:true}],tick:f=>street.step=f,add:m=>street.root=m};
  Function('THREE','B','floorAt','visualOptions',source+'\nbuildLife(B)')(T,street,floor,{crowd:.25});
  const dt=1/30,shoe=new T.Matrix4(),shoes=street.root.getObjectByName('系带运动鞋');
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
      assert.equal(shoes.count,2);
      planted||=[0,1].every(k=>{
        shoes.getMatrixAt(k,shoe);
        return Math.abs(shoe.elements[9])<.001&&Math.abs(shoe.elements[13]-.0945*shoe.elements[5]-.003)<.002;
      });
    }else if(planted&&a.speed>1&&Math.cos(a.yaw-start.yaw)<-.9)walkingAgain=true;
  }
  assert(planted&&walkingAgain,'missed the stop or restart at a blocked junction');
}
console.log('Street gait, braking, restart and three detail levels',frames,'poses, peak heel/toe drift',(peakDrift*1000).toFixed(2),'mm');
