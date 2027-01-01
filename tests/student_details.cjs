// node tests/student_details.cjs
// Exercise all the close street rigs and compare packed transforms with
// Three's float path. Tests use real templates, no browser dependencies.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),read=file=>fs.readFileSync(path.join(root,'src',file+'.js'),'utf8');
const T=require(path.join(root,'assets','three.min.js'));
const world=require(path.join(root,'assets','world.json'));
const shader=read('shading');
const defs=shader.slice(shader.indexOf('const shapeBank='),shader.indexOf('function roundedDetail('));
// Record the public actor protocol independently of a GLB and renderer.
// The same actor object must follow each owner across detail changes.
function registry(){
  const list=[{key:'qinghe',male:false,by:'网球社'},{key:'linyue',male:true,by:'篮球社'}];
  const active=new Set(),stats={poses:0,changes:0,disposed:0};
  return {list,residents:list,active,stats,ready:true,actor(key,{lod}){
    const model=list.find(entry=>entry.key===key);
    assert(model,'unknown character '+key);
    const mesh=new T.Group();
    const actor={mesh,lod,key,pose(data){
      assert(active.has(actor));
      const {hip,body,head,left,right,time,dt}=data;
      assert(Number.isFinite(time)&&dt>=0&&dt<=.1);
      for(const v of [hip,body,head])assert(v.length===3&&v.every(Number.isFinite));
      for(const side of [left,right]){
        const s=side===left?1:-1;
        for(const v of [side.wrist,side.elbow,side.palm,side.ankle,side.knee,side.foot])
          assert(v.length===3&&v.every(Number.isFinite));
        assert(side.grip>=0&&side.grip<=1);
        const shoulder=new T.Vector3(s*(model.male?.16324:.154),.405,0)
          .applyEuler(new T.Euler(...body)).add(new T.Vector3(...hip)).toArray();
        const thigh=[hip[0]+s*.087,hip[1],hip[2]];
        const lengths=[[shoulder,side.elbow,.216],[side.elbow,side.wrist,.258]];
        if(data.pelvis!==undefined){
          // A street walker supplies a pole, leaving the planted ankle
          // untouched until the fitted leg lengths are known. crowd_pose
          // checks the resulting lengths against the production mesh.
          assert(Number.isFinite(data.pelvis)&&Math.abs(data.pelvis)<=.012);
          thigh[2]+=s*data.pelvis;
          const dy=side.ankle[1]-thigh[1],dz=side.ankle[2]-thigh[2];
          const y=side.knee[1]-thigh[1],z=side.knee[2]-thigh[2];
          assert(z>0&&s*(side.knee[0]-thigh[0])>0,'reversed knee pole');
          assert(Math.abs(y*dy+z*dz)<1e-6,'pole not perpendicular to the leg');
        }else lengths.push([thigh,side.knee,.374],[side.knee,side.ankle,.378]);
        for(const [from,to,len] of lengths){
          assert(Math.abs(Math.hypot(...from.map((v,i)=>v-to[i]))-len)<1e-6,'stretched joint');
        }
      }
      actor.data=structuredClone(data);
      stats.poses++;
    },level(i){
      assert(i>=0&&i<=3&&i!==actor.lod);
      actor.lod=i;stats.changes++;
    },dispose(){
      assert(!mesh.parent&&active.delete(actor));
      stats.disposed++;
    }};
    mesh.userData.actor=actor;
    active.add(actor);
    return actor;
  }};
}
function palm(side){
  return new T.Vector3(0,-.04,0).applyEuler(new T.Euler(...side.palm)).add(new T.Vector3(...side.wrist));
}
const pose=`
    if(ctx.flight){
      birds(ctx,elapsed,false,ctx.zoom);
      ctx.views=gulls;
      return;
    }
    const {style,role,level,season,distance,yaw,turn,kitId}=ctx;
    const electric=role===1&&kitId===1,luggage=role===0&&kitId===4;
    const a={...person(role),style,electric,luggage,
      gear:role===0?(luggage?1:kitId):electric?1:0,umbrella:false,spread:0,
      look:0,wave:role===0?.76:0,gesture:elapsed,
      steer:0,bank:0,heading:yaw-turn*dt,lastSeen:elapsed-dt};
    releaseActors(true);
    serial++;portraits=nearbyActors=midActors=0;
    detailDepth=distance*distance;
    smallParts(detailDepth>20**2);
    floorAt=ctx.road;
    prepareActor(a,ctx,ctx.x,ctx.h,ctx.z+distance,elapsed,1);
    avatar(a,ctx.x,ctx.h,ctx.z,yaw,role===1?0:.049,level,elapsed,role===1?3.92:1.16,season);
    smallParts(false);
    trimCrowd(detailDepth,1,true);
    for(const m of kit)m.visible=!!m.count;
    return;
`;
function prepare(packed){
  const source=read('life').replace('    trafficBounds();',pose+'    trafficBounds();');
  // Select the independent Float32 instance buffer before allocation.
  const code=packed?source:source.replace('cap:fallback,cloth,true,true);','cap:fallback,cloth,true,false);');
  if(!packed)assert.notEqual(code,source,'missing float reference path');
  return Function('THREE','WORLD','cycleRecord','CampusCast',[read('core'),defs,read('mobility'),read('wedding'),code,`
    const visualOptions={};
    B.cycleMaterial=new T.MeshBasicMaterial();
    B.data={roads:[]};
    B.traffic={walkers:[],players:[],nearby:[]};
    indexCampusRoads();buildLife(B);
    return {root:scene.getObjectByName('校园日常'),tick:ticks.at(-1)};
  `].join('\n'))(T,world,null,registry())
}
const cast=prepare(true),ref=prepare(false);
const a=new T.Matrix4(),b=new T.Matrix4(),seen=new Set(),checked=new Set();
let poses=0,matrices=0,steers=0,largest=0,contact=0,tyres=0;
const tread=new Map();
// Reproduce the wheel vertex shader including the steered fork. Test
// the lowest point on the drawn tread, not a nominal circle at rest.
function clearance(mesh,ctx,frame){
  const g=mesh.geometry,{position:p,axle:h}=g.attributes;
  if(!tread.has(g)){
    const ids=[];
    for(const k of new Set(g.index.array)){
      if(h.getW(k)>0&&Math.hypot(p.getY(k)-h.getY(k),p.getZ(k)-h.getZ(k))*h.getW(k)>.9999)
        ids.push(k);
    }
    tread.set(g,ids);
  }
  const turn=mesh.motion.getY(0),lead=mesh.motion.getW(0);
  const gaps=[Infinity,Infinity],point=new T.Vector3();
  for(const k of tread.get(g)){
    const angle=mesh.motion.getX(0)*h.getW(k),front=+(h.getZ(k)>0);
    const x=p.getX(k)-h.getX(k),y=p.getY(k)-h.getY(k),z=p.getZ(k)-h.getZ(k);
    const up=y*Math.cos(angle)-z*Math.sin(angle),fwd=y*Math.sin(angle)+z*Math.cos(angle);
    const u=front?x*Math.cos(turn)+(fwd-lead)*Math.sin(turn):x;
    const v=front?(fwd-lead)*Math.cos(turn)-x*Math.sin(turn)+lead:fwd;
    point.set(u+h.getX(k),up+h.getY(k),v+h.getZ(k)).applyMatrix4(frame);
    gaps[front]=Math.min(gaps[front],point.y-ctx.road(point.x,point.z));
  }
  for(const gap of gaps){
    const close=ctx.distance<3;
    assert(Math.abs(gap)<(close?.003:.008),mesh.name+' tread clearance '+gap);
    if(close)contact=Math.max(contact,Math.abs(gap));
    tyres++;
  }
}
// With back-face culling, each edge of a solid needs one triangle
// in each direction. Check orientation per component too: an inverted
// buckle can be hidden by the volume of the much larger shell.
const solids=new Set(['双肩包','斜挎肩带','帆布挎包','随行保温杯']);
let closed=0;
function solid(name,g){
  const p=g.attributes.position,idx=g.index.array;
  const vertices=Array.from({length:p.count},(_,i)=>new T.Vector3().fromBufferAttribute(p,i));
  const parent=vertices.map((_,i)=>i),edges=new Map(),volume=new Map(),v=new T.Vector3();
  const root=i=>parent[i]===i?i:(parent[i]=root(parent[i]));
  for(let i=0;i<idx.length;i+=3){
    const a=root(idx[i]),b=root(idx[i+1]),c=root(idx[i+2]);
    parent[b]=parent[c]=a;
    for(let j=0;j<3;j++){
      const u=idx[i+j],w=idx[i+(j+1)%3],key=Math.min(u,w)*p.count+Math.max(u,w);
      const edge=edges.get(key)||{count:0,balance:0};
      edge.count++;edge.balance+=u<w?1:-1;edges.set(key,edge);
    }
  }
  for(const {count,balance} of edges.values())assert(count===2&&balance===0,name+' open or reversed edge');
  for(let i=0;i<idx.length;i+=3){
    const id=root(idx[i]);
    const signed=vertices[idx[i]].dot(v.crossVectors(vertices[idx[i+1]],vertices[idx[i+2]]));
    volume.set(id,(volume.get(id)||0)+signed);
  }
  assert(volume.size&&[...volume.values()].every(n=>n>0),name+' inverted component');
  closed++;
}
function surface(m){
  const g=m.geometry;
  if(checked.has(g))return;
  checked.add(g);
  if(solids.has(m.name))solid(m.name,g);
  for(const [name,attr] of Object.entries(g.attributes)){
    if(attr.isInstancedBufferAttribute)continue;
    assert.equal(attr.count,g.attributes.position.count,m.name+' '+name);
    assert(attr.array.every(Number.isFinite),m.name+' non-finite '+name);
  }
  if(g.index){
    assert.equal(g.index.count%3,0);
    assert(g.index.array.every(i=>i<g.attributes.position.count),m.name+' bad index');
  }
}
const scales=new Set();
for(const distance of [1.17,2.6,6,14,37,64]){
  const level=distance<20?0:distance<50?1:2;
  for(let style=0;style<6;style++)for(const role of [0,1,2]){
    for(let kitId=0;kitId<(role===0?5:2);kitId++)for(let season=0;season<4;season++){
      const t=poses++*.091+.75,turn=Math.sin(2.78*t)*2.2;
      const ctx={style,role,season,kitId,distance,level,turn,yaw:t*.69,x:-960+36*style,z:512-76*role,h:8.33,night:0};
      ctx.road=(x,z)=>ctx.h+.046*(x-ctx.x)+.055*(z-ctx.z);
      for(const actor of [cast,ref])actor.tick(t,.046,ctx);
      assert.equal(cast.root.children.length,ref.root.children.length);
      for(const [id,m] of cast.root.children.entries()){
        const other=ref.root.children[id];
        assert.equal(m.name,other.name);
        if(!m.isInstancedMesh)continue;
        assert.equal(m.count,other.count,m.name);
        assert(m.count<=m.instanceMatrix.count);
        if(!m.count)continue;
        surface(m);seen.add(m.name);
        if(m.packed){
          assert(m.instanceMatrix.normalized,m.name+' needs normalized SHORT matrix columns on D3D11');
          // Both -32768 and -32767 would become -1 in the vertex shader.
          assert(!m.instanceMatrix.array.subarray(0,16*m.count).includes(-32768),m.name+' outside SNORM range');
        }
        for(let j=0;j<m.count;j++){
          m.getMatrixAt(j,a);other.getMatrixAt(j,b);
          assert(a.elements.every(Number.isFinite),m.name);
          if(!m.packed)continue;
          assert(!other.packed);matrices++;
          // Tiny items use two extra fractional bits. Check the decoded
          // matrix against the independent float path in either format.
          scales.add(m.instanceMatrix.array[16*j+15]);
          for(let k=0;k<16;k++){
            const diff=Math.abs(a.elements[k]-b.elements[k]);
            largest=Math.max(largest,diff);
            // Half a float ULP at 960 m plus one fixed-point unit.
            assert(diff<.000062,m.name+' exceeded fixed point range '+k+' '+diff);
          }
        }
      }
      const rig=cast.root.children.find(m=>m.userData.actor)?.userData.actor;
      assert(rig?.data&&rig.mesh.matrix.elements.every(Number.isFinite));
      assert.equal(rig.lod,distance<3?0:distance<12?1:distance<38?2:3);
      if(role===0&&kitId===4){
        const pool=cast.root.getObjectByName(distance>20?'远景随身物':'随身物件');
        const left=palm(rig.data.left).applyMatrix4(rig.mesh.matrix);
        let gap=Infinity;
        for(let j=0;j<pool.count;j++){
          pool.getMatrixAt(j,a);
          const center=new T.Vector3().setFromMatrixPosition(a);
          gap=Math.min(gap,center.distanceTo(left));
        }
        assert(gap<.006,'detached from luggage '+gap);
      }
      if(role!==1)continue;
      const bike=cast.root.children.find(m=>m.visible&&m.motion);
      assert(bike);
      if(level===0){
        const patches=cast.root.getObjectByName('接触阴影');
        assert(patches.count>=3,'missing tyre contact shadows');
        for(let i=0;i<2;i++){
          patches.getMatrixAt(i,a);
          const [x,y,z]=a.elements.slice(12);
          assert(Math.abs(y-ctx.road(x,z)-.012)<.0001,'contact patch missed sloped pavement');
        }
      }
      const electric=kitId===1,base=electric?.514:.555,pivot=electric?.424:.386;
      const steer=bike.motion.getY(0),lead=-bike.motion.getW(0);
      assert(Math.abs(base-pivot-lead)<.000001);
      assert.equal(bike.geometry.attributes.motion,bike.motion);
      bike.getMatrixAt(0,a);
      if(level!==2)clearance(bike,ctx,a);
      for(const s of [-1,1]){
        const arm=s>0?rig.data.left:rig.data.right;
        const hand=palm(arm).applyMatrix4(rig.mesh.matrix).applyMatrix4(b.copy(a).invert());
        const target=new T.Vector3((electric?.216:.207)*s,electric?.993:1.04,(electric?.264:.454)-pivot);
        target.applyAxisAngle(new T.Vector3(0,1,0),steer);target.z+=pivot;
        assert(hand.distanceTo(target)<.001,'detached from turning bars '+hand.distanceTo(target));
        assert(arm.grip>.7);
        steers++;
      }
    }
  }
}
for(const name of solids)assert(seen.has(name),name);
console.log(closed,'closed, outward-facing meshes and LODs');
assert.deepEqual(scales,new Set([-1,-4]),'standard and fine transform scales');
for(const name of ['斜挎肩带','帆布挎包','随行保温杯','新生行李箱','骑行单车','骑行电动车',
  '远景车架','远景随身物'])assert(seen.has(name),name);
assert(matrices>3000&&steers===576&&tyres===480);
console.log('Campus rigs',poses,'poses,',steers,'steered hands,',checked.size,'meshes,',matrices,
  'packed transforms; largest component error',Math.round(1e6*largest),'µm');
console.log(tyres,'steered tyre contacts, max close clearance',Math.round(1e6*contact),'µm');

// A change of lens must not move, duplicate or drop a bird. Shoulder
// and wrist rotations use separate unit vectors on every downstroke.
const shapes=new Set(),cuts=new Set();
let turns=0;
function flock(t,zoom){
  const ctx={flight:true,x:0,h:14,z:75,season:2,night:0,zoom};
  cast.tick(t,.042,ctx);
  const ids=[];
  for(const {mesh,shapes:levels} of ctx.views){
    assert(mesh.count<=mesh.instanceMatrix.count);
    for(const geometry of levels){
      if(shapes.has(geometry))continue;
      surface({geometry,name:mesh.name});shapes.add(geometry);
      const span=geometry.attributes.span;
      assert(span.array.some(x=>x<-.68)&&span.array.some(x=>x>.68));
      assert.equal(geometry.attributes.motion,mesh.motion);
    }
    if(mesh.count)cuts.add(mesh.geometry);
    for(let i=0;i<mesh.count;i++){
      const m=mesh.motion;
      assert(Math.abs(Math.hypot(m.getX(i),m.getY(i))-1)<1e-6);
      assert(Math.abs(Math.hypot(m.getZ(i),m.getW(i))-1)<1e-6);
      mesh.getMatrixAt(i,a);
      assert(Math.abs(a.determinant()-1)<1e-6);
      ids.push(a.elements.join(','));turns++;
    }
  }
  assert.equal(new Set(ids).size,ids.length);
  return ids.sort();
}
for(let i=0;i<96;i++)assert.deepEqual(flock(i*.423,1),flock(i*.423,3));
assert(shapes.size===4&&cuts.size>=3&&turns>1200);
console.log(turns,'gulls,',cuts.size,'active flight levels');

// Two real seated rigs without unrelated pedestrian traffic. Read the
// visible face directions and the contact points of the supporting hands.
{
  const x=-367.7,y=.24,z=-394,scene=new T.Scene();
  let step;
  const B={data:{roads:[]},g:()=>0,floor:()=>0,free:()=>false,
    lakeSeats:[-.374,.374].map(dx=>({x:x+dx,y,z,yaw:0})),
    add:m=>scene.add(m),tick:f=>step=f};
  const cast=registry();
  Function('THREE','B','CampusCast',[read('wedding'),read('life'),'buildLife(B)'].join('\n'))(T,B,cast);
  const camera=new T.PerspectiveCamera(65,1.7,.04,80);
  camera.position.set(x,1.35,z+2);camera.lookAt(x,.83,z);camera.updateMatrixWorld(true);
  function watch(t,night=0,lens=null){
    step(t,.04,{x,h:1.35,z:z+2,night,camera:lens,mirrorWater:false,season:2});
    const actors=[...cast.active].filter(a=>a.mesh.parent);
    assert.equal(actors.length,2);
    const hands=[],eyes=[];
    for(const actor of actors){
      const {body,head,left,right}=actor.data;
      for(const side of [left,right]){
        const v=palm(side).applyMatrix4(actor.mesh.matrix);
        if(Math.abs(v.z-z)<.2&&v.y<y+.06&&v.y>y-.01)hands.push(v);
      }
      eyes.push(new T.Vector3(0,0,1).applyEuler(new T.Euler(...head)).applyEuler(new T.Euler(...body)));
    }
    return {hands,eyes};
  }
  const quiet=watch(0),hello=watch(1),answer=watch(3);
  assert(hello.eyes[0].x>.55&&Math.abs(hello.eyes[1].x)<.18,'missing delayed response');
  assert(answer.eyes[0].x>.55&&answer.eyes[1].x<-.55,'friends never faced each other');
  assert(quiet.hands.length>0);
  assert.deepEqual(quiet.hands,answer.hands,'fingers slid off the board during the turn');
  const day=watch(12);
  assert(day.eyes.every(v=>v.y>.06),'missed the low flock');
  assert.deepEqual(watch(12,0,camera).eyes,day.eyes,'view culling moved the gaze');
  assert(watch(12,1).eyes.every(v=>v.y<.06),'watched an absent bird at night');
  console.log('PASS lakeside conversation, planted palms and camera-independent attention');
}

// Six seated friends share the same 24 cm steps at every level of detail.
// Measure the palm relative to the solved thigh as the speaker gestures.
{
  const scene=new T.Scene(),x=-367.7,z=-394,y=.24,yaw=.158;
  const lakeSeats=Array.from({length:6},(_,i)=>{
    const dx=1.7*((i>>1)-1)+(i%2?.374:-.374);
    return {x:x+dx*Math.cos(yaw),y,z:z-dx*Math.sin(yaw),yaw};
  });
  const cast=registry(),{stats}=cast;
  let step;
  const B={data:{roads:[]},g:()=>0,floor:()=>0,free:()=>false,lakeSeats,
    add:m=>scene.add(m),tick:f=>step=f};
  Function('THREE','B','CampusCast',[read('wedding'),read('life'),'buildLife(B)'].join('\n'))(T,B,cast);
  const camera=new T.PerspectiveCamera(65,1.7,.04,80);
  const ctx={x,h:1.35,z:z+2,night:0,season:1,mirrorWater:false};
  cast.ready=false;
  step(0,.04,ctx);
  assert.equal(cast.active.size,0);
  assert(!scene.getObjectByName('双肩包').visible,'prop without an actor');
  for(const name of ['陶土面颊','发顶','外套','近景衣袖与双腿'])assert(!scene.getObjectByName(name));
  cast.ready=true;
  let original;
  for(const distance of [2,12,21,32,2])for(let season=0;season<4;season++){
    const raised=new Set(),resting=new Set();
    camera.position.set(x,1.35,z+distance);camera.lookAt(x,.83,z);camera.updateMatrixWorld(true);
    Object.assign(ctx,{season,z:z+distance,camera:distance===2?null:camera});
    for(const t of [0,1.6,3.67,10.1,12.2,15.25,17.35]){
      step(t,.04,ctx);
      const actors=[...cast.active];
      original??=actors;
      assert.equal(actors.length,6);
      assert.equal(actors.filter(a=>!a.lod).length,distance===2?3:0);
      for(const [i,actor] of actors.entries()){
        assert.equal(actor,original[i]);
        const {hip,right,left}=actor.data;
        const side=i%2?left:right;
        const thigh=new T.Vector3(hip[0]+(i%2?.087:-.087),hip[1],hip[2]);
        const upper=new T.Line3(thigh,new T.Vector3(...side.knee));
        const p=palm(side);
        const gap=p.distanceTo(upper.closestPointToPoint(p,true,new T.Vector3()));
        assert(gap>.05&&gap<.26,'seated hand entered thigh '+gap);
        if(gap<.13)resting.add(i);
        if(gap>.14)raised.add(i);
        const foot=new T.Vector3(...side.ankle).applyMatrix4(actor.mesh.matrix);
        assert(Math.abs(foot.y-actor.mesh.matrix.elements[5]*.093)<.001,'floating foot');
      }
    }
    assert.equal(resting.size,6);assert.equal(raised.size,6);
  }
  assert(stats.changes>0);
  const before=stats.poses;
  for(let i=0;i<120;i++)step(18+i/60,1/60,{...ctx,z:z+43});
  assert(stats.poses-before<180,'far rigs posed at display rate');
  step(20,.04,{...ctx,indoor:true});
  assert.equal(cast.active.size,0);
  assert.equal(stats.disposed,6);
  console.log('PASS planted feet, lap gestures, capped LODs, distant updates and releases');
}
