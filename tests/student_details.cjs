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
const pose=`
    if(ctx.flight){
      birds(ctx,elapsed,false,ctx.zoom);
      ctx.views=gulls;
      return;
    }
    const {style,role,level,season,distance,yaw,turn,kitId}=ctx;
    const electric=role===1&&kitId===1,luggage=role===0&&kitId===4;
    const a={...person(role),style,pony:!!(kitId&1),electric,luggage,
      gear:role===0?(luggage?1:kitId):electric?1:0,umbrella:false,spread:0,cap:role===1||kitId===2,
      look:0,wave:role===0?.76:0,gesture:elapsed,eyeglass:style%2===0,
      steer:0,bank:0,heading:yaw-turn*dt,lastSeen:elapsed-dt};
    if(ctx.haircut!==undefined)a.haircut=ctx.haircut;
    if(ctx.pair)a.cap=true;
    distant=level>0;
    detailDepth=distance*distance;
    closePortrait=level===0&&detailDepth<4.3**2;
    smallParts(detailDepth>20**2);
    floorAt=ctx.road;
    avatar(a,ctx.x,ctx.h,ctx.z,yaw,role===1?0:.049,level,elapsed,role===1?3.92:1.16,season);
    if(ctx.pair){
      const rider={...person(RIDE),style:1,pony:false,gear:0,electric:true,
        steer:0,bank:0,heading:0,lastSeen:elapsed-dt};
      detailDepth=4;
      portraitRange(rider,0,detailDepth);
      avatar(rider,ctx.x+1,ctx.h,ctx.z,0,0,0,elapsed,3.92,season);
    }
    smallParts(false);
    trimCrowd(detailDepth,1,true);
    finishLimbs();
    for(const m of kit)m.visible=!!m.count;
    return;
`;
function prepare(packed){
  const source=read('life').replace('    trafficBounds();',pose+'    trafficBounds();');
  const code=packed?source:source.replace('function pack(m){','function pack(m){return;');
  return Function('THREE','WORLD','cycleRecord',[read('core'),defs,read('mobility'),code,`
    const visualOptions={};
    B.cycleMaterial=new T.MeshBasicMaterial();
    B.data={roads:[]};
    B.traffic={walkers:[],players:[],nearby:[]};
    indexCampusRoads();buildLife(B);
    return {root:scene.getObjectByName('校园日常'),tick:ticks.at(-1)};
  `].join('\n'))(T,world,null)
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
// buckle or ear can be hidden by the volume of the much larger shell.
const solids=new Set(['陶土面颊','中景面颊','发顶','通风骑行头盔','六片遮阳帽','翻边针织帽',
  '折叠兜帽','双肩包','斜挎肩带','帆布挎包','随行保温杯','马尾发束','弧形发束','齐耳短发','齐肩长发','握车把','握拉杆']);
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
function limbSpan(m,ctx){
  const {attributes:{position:p},index,drawRange}=m.geometry;
  assert(p.array instanceof Float32Array,'Moving clothes need native float positions on D3D11');
  assert(drawRange.count>0&&drawRange.count<=index.count);
  m.getMatrixAt(0,a);
  let bottom=Infinity,top=-Infinity;
  const pt=new T.Vector3();
  for(let j=0;j<drawRange.count;j++){
    pt.fromBufferAttribute(p,index.array[j]).applyMatrix4(a);
    assert(Math.abs(pt.x-ctx.x)<1.6&&Math.abs(pt.z-ctx.z)<1.6,'limb left its student');
    bottom=Math.min(bottom,pt.y-ctx.h);top=Math.max(top,pt.y-ctx.h);
  }
  assert(bottom>-.25&&bottom<.55&&top>1.16&&top<2.2,'missing feet or shoulders '+bottom+'..'+top);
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
      if(level===0)limbSpan(cast.root.getObjectByName('近景衣袖与双腿'),ctx);
      if(level===2&&season===1){
        assert(cast.root.getObjectByName('远景随身物').count>=2,'missing shoes');
        assert(cast.root.getObjectByName('远景轮廓').count>=4,'missing hands');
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
      if(distance>4)continue;
      const hands=cast.root.getObjectByName('握车把');
      assert.equal(hands.count,1);
      hands.getMatrixAt(0,b);
      b.premultiply(a.invert());
      for(const s of [-1,1]){
        const hand=new T.Vector3(.207*s,0,0).applyMatrix4(b);
        const target=new T.Vector3((electric?.216:.207)*s,electric?.993:1.04,(electric?.264:.454)-pivot);
        target.applyAxisAngle(new T.Vector3(0,1,0),steer);target.z+=pivot;
        assert(hand.distanceTo(target)<.0001,'detached from turning bars');steers++;
      }
    }
  }
}
// Keep the same connected nape when moving through the portrait and
// street thresholds, including the smaller bob under a helmet.
for(const [haircut,name] of [[0,'齐肩长发'],[2,'齐耳短发']]){
  const bob=cast.root.getObjectByName(name),position=bob.geometry.attributes.position;
  for(const role of [0,1]){
    const counts=new Set();
    for(const distance of [1,3,5,10,28,3,1]){
      const ctx={haircut,role,season:1,kitId:1,style:1,distance,level:distance>20?1:0,
        turn:0,yaw:0,x:0,z:0,h:0,night:0,road:()=>0};
      cast.tick(3,.04,ctx);
      assert.equal(bob.count,1,name+' missing at '+distance+'m');
      assert.equal(bob.geometry.attributes.position,position,name+' changed silhouette');
      surface(bob);
      counts.add(bob.geometry.index.count);
    }
    assert.equal(counts.size,3,name+' should simplify with distance');
  }
}
// Changing from books to a satchel shifts the next rider's wide collar
// by half a ring. Compare reused indices against a fresh build each frame.
const moving=stage=>stage.root.getObjectByName('近景衣袖与双腿').geometry;
for(const kitId of [2,3,2]){
  const ctx={pair:true,role:0,season:1,kitId,style:kitId-2,distance:8,level:0,
    turn:0,yaw:0,x:0,z:0,h:0,night:0,road:()=>0};
  const cached=moving(cast),rebuilt=moving(ref);
  rebuilt.index.array.fill(65535);
  for(const actor of [cast,ref])actor.tick(3,.04,ctx);
  const n=cached.drawRange.count;
  assert.equal(n,rebuilt.drawRange.count);
  assert(cached.index.array.subarray(0,n).every((v,i)=>v===rebuilt.index.array[i]),'stale collar indices');
}
for(const name of solids)assert(seen.has(name),name);
console.log(closed,'closed, outward-facing meshes and LODs');
assert.deepEqual(scales,new Set([-1,-4]),'standard and fine transform scales');
for(const name of ['弧形发束','马尾发束','系带运动鞋','斜挎肩带','帆布挎包','随行保温杯',
  '新生行李箱','握拉杆','握车把','骑行单车','骑行电动车',
  '远景衣袖','远景随身物','远景轮廓'])assert(seen.has(name),name);
assert(matrices>10000&&steers===192&&tyres===480);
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
  Function('THREE','B',read('life')+'\nbuildLife(B)')(T,B);
  const faces=scene.getObjectByName('陶土面颊'),parts=scene.getObjectByName('发型与五官');
  const camera=new T.PerspectiveCamera(65,1.7,.04,80);
  camera.position.set(x,1.35,z+2);camera.lookAt(x,.83,z);camera.updateMatrixWorld(true);
  function watch(t,night=0,lens=null){
    step(t,.04,{x,h:1.35,z:z+2,night,camera:lens,mirrorWater:false,season:2});
    assert.equal(faces.count,2);
    const hands=[],eyes=[];
    for(let i=0;i<parts.count;i++){
      parts.getMatrixAt(i,a);
      const v=new T.Vector3().setFromMatrixPosition(a);
      if(Math.abs(v.z-z)<.2&&v.y<y+.06&&v.y>y-.01)hands.push(v);
    }
    for(let i=0;i<faces.count;i++){
      faces.getMatrixAt(i,a);
      eyes.push(new T.Vector3().setFromMatrixColumn(a,2).normalize());
    }
    return {hands,eyes};
  }
  const quiet=watch(0),hello=watch(1),answer=watch(3);
  assert(hello.eyes[0].x>.55&&Math.abs(hello.eyes[1].x)<.18,'missing delayed response');
  assert(answer.eyes[0].x>.55&&answer.eyes[1].x<-.55,'friends never faced each other');
  assert(quiet.hands.length>=10);
  assert.deepEqual(quiet.hands,answer.hands,'fingers slid off the board during the turn');
  const day=watch(12);
  assert(day.eyes.every(v=>v.y>.06),'missed the low flock');
  assert.deepEqual(watch(12,0,camera).eyes,day.eyes,'view culling moved the gaze');
  assert(watch(12,1).eyes.every(v=>v.y<.06),'watched an absent bird at night');
  console.log('PASS lakeside conversation, planted palms and camera-independent attention');
}

// The timber step is 24 cm above the next tread. Use all six seeded
// figures, with the real spacing and orientation of each pair. Record the
// draw ranges on either side of a wrist, then test the submitted meshes.
{
  const scene=new T.Scene(),x=-367.7,z=-394,y=.24,yaw=.158;
  const lakeSeats=Array.from({length:6},(_,i)=>{
    const dx=1.7*((i>>1)-1)+(i%2?.374:-.374);
    return {x:x+dx*Math.cos(yaw),y,z:z-dx*Math.sin(yaw),yaw};
  });
  const spans=[];
  let step;
  const B={data:{roads:[]},g:()=>0,floor:()=>0,free:()=>false,lakeSeats,
    add:m=>scene.add(m),tick:f=>step=f,spans};
  const code=read('life')
    .replace('      arms(body,a,level,season,s,phase,lean,hip,0,false,false,0,frame);',`
      const mark=()=>({nLimb,nIndex,parts:new Map([egg,joint,spar].map(m=>[m,m.count]))});
      const start=mark();
      $&
      const cuff=mark();`)
    .replace('      legs(frame,body,a,level,season,s,hip,0,ay,az,0,false,false);',`$&
      B.spans.push({start,cuff,end:mark(),s,a,level});`);
  Function('THREE','B',code+'\nbuildLife(B)')(T,B);
  const strip=scene.getObjectByName('近景衣袖与双腿'),matrix=new T.Matrix4();
  const ray=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0)),hit=new T.Vector3();
  function vertices(start,end,triangles){
    const points=[];
    function sample(mesh,instance,lo,hi,first,last){
      mesh.getMatrixAt(instance,matrix);
      const {attributes:{position},index}=mesh.geometry,base=points.length-lo;
      for(let j=lo;j<hi;j++)points.push(new T.Vector3().fromBufferAttribute(position,j).applyMatrix4(matrix));
      if(triangles)for(let j=first;j<last;j++)triangles.push(points[base+index.getX(j)]);
    }
    sample(strip,0,start.nLimb,end.nLimb,start.nIndex,end.nIndex);
    for(const [m,count] of start.parts)for(let i=count;i<end.parts.get(m);i++)
      sample(m,i,0,m.geometry.attributes.position.count,0,m.geometry.index.count);
    return points;
  }
  function clearance({start,cuff,end}){
    const arm=vertices(start,cuff).filter(p=>p.y<y+.43),leg=[];
    vertices(cuff,end,leg);
    let gap=Infinity;
    for(let i=0;i<leg.length;i+=3){
      const a=leg[i],b=leg[i+1],c=leg[i+2];
      if(Math.max(a.y,b.y,c.y)<y)continue;
      const left=Math.min(a.x,b.x,c.x),right=Math.max(a.x,b.x,c.x);
      const back=Math.min(a.z,b.z,c.z),front=Math.max(a.z,b.z,c.z);
      for(const p of arm){
        if(p.x<left||p.x>right||p.z<back||p.z>front)continue;
        ray.origin.set(p.x,y+1,p.z);
        if(ray.intersectTriangle(a,b,c,false,hit))gap=Math.min(gap,p.y-hit.y);
      }
    }
    return gap;
  }
  const camera=new T.PerspectiveCamera(65,1.7,.04,80);
  let count=0;
  for(const distance of [2,12,21,32])for(let season=0;season<4;season++){
    const raised=new Set(),resting=new Set();
    camera.position.set(x,1.35,z+distance);camera.lookAt(x,.83,z);camera.updateMatrixWorld(true);
    for(const t of [0,1.6,3.67,10.1,12.2,15.25,17.35]){
      spans.length=0;
      step(t,.04,{x,h:1.35,z:z+distance,night:0,camera:distance===2?null:camera,mirrorWater:false,season});
      assert.equal(spans.length,12);
      for(const span of spans){
        const {a,s,level}=span,id=2*a.cohort+Number(a.pair>0),gap=clearance(span);
        const pose='seat '+id+', season '+season+', '+distance+' m, '+t+' s, gap '+gap;
        assert.equal(level,Number(distance>23));
        assert(gap>=-.001,'sleeve or hand under the thigh at '+pose);
        if(s*a.pair>0){
          if(a.seat.lift>.5){assert(gap>.02,'gesture stuck to knee at '+pose);raised.add(id)}
          if(!a.seat.lift){assert(gap<.018,'hand hovering off lap at '+pose);resting.add(id)}
        }
        count++;
      }
    }
    assert.equal(resting.size,6);assert.equal(raised.size,6);
  }
  console.log('PASS',count,'seated arm and knee fits across seasons, gestures and viewing distances');
}
