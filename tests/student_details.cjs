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
      gear:role===0?(luggage?1:kitId):0,umbrella:false,spread:0,cap:role===1||kitId===2,
      look:0,wave:role===0?.76:0,gesture:elapsed,eyeglass:style%2===0,
      steer:0,bank:0,heading:yaw-turn*dt,lastSeen:elapsed-dt};
    detailDepth=distance*distance;
    closePortrait=level===0&&detailDepth<4.3**2;
    smallParts(detailDepth>20**2);
    floorAt=ctx.road;
    avatar(a,ctx.x,ctx.h,ctx.z,yaw,role===1?0:.049,level,elapsed,role===1?3.92:1.16,season);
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
function surface(m){
  const g=m.geometry;
  if(checked.has(g))return;
  checked.add(g);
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
      if(role!==1)continue;
      const bike=cast.root.children.find(m=>m.visible&&m.motion);
      assert(bike);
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
