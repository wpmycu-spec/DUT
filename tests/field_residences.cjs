// Exercise the model builders and real player without a canvas or WebGL.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const ctx={THREE:require('../assets/three.min.js'),WORLD:JSON.parse(read('assets/world.json')),
  shapeBank:new Map(),atob:s=>Buffer.from(s,'base64').toString('latin1'),profile:{pace:4.9,still:true,walked:0,cycled:0},
  guards:[],indoor:'',elapsed:0,matchMedia:()=>({matches:false}),navigator:{maxTouchPoints:0},
  panelKey:'',soundCue(){},studentDyes:{height:[165]},fovBase:62};
const modules=['core','grading','terraces','dorms','maincourt','west','xishan','cycling','player'];
const code=modules.map(name=>read('src/'+name+'.js')).join('\n');
const api=vm.compileFunction(code+`
fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
const log=buildDorms(B);xishanPocketCourts(B);seventhWalk(B);boyuanResidenceGreen(B);
return {B,MM,log,seventhLane,walker,travelSteps,pressed,benchSpots,signs,passable,floorAt,batches,triBatches,lod:forcedLOD}`,
  Object.keys(ctx))(...Object.values(ctx));
const {B,log,walker,travelSteps,pressed,passable,floorAt}=api;
const frame=id=>{
  const entry=log.gates.find(g=>g.i===id);
  assert(entry&&passable(entry.x,entry.z,.339),'Blocked dormitory door '+id);
  return B.frame(...entry.wall,entry.yaw,B.g(...entry.wall));
};
assert.equal(api.lod,0);
for(const id of [1,2,4,7,13,19,24,27])frame(id);
// Probe the rendered triangles, not the OSM outline. Some walls have a
// chamfer, inset cladding or a different bay pitch from the footprint.
{
  const T=ctx.THREE,faces=[],hit=new T.Vector3(),weights=new T.Vector3();
  for(const {p,c,idx,indexCount,uv} of api.triBatches.values()){
    for(let i=0;i<indexCount;i+=3){
      const ids=idx.subarray(i,i+3),material=c[ids[0]*4+3];
      if(![0,1,14,18,20,21,22,23].includes(material))continue;
      const tri=new T.Triangle(...Array.from(ids,j=>new T.Vector3().fromArray(p,3*j)));
      const normal=tri.getNormal(new T.Vector3());
      if(Math.abs(normal.y)<.001)faces.push({tri,ids,normal,material,uv});
    }
  }
  for(const color of ['#bf2330','#572631']){
    const numbers=api.signs.filter(s=>s.fg===color);
    assert.equal(numbers.length,65);
    assert.equal(new Set(numbers.map(s=>s.text)).size,29);
    for(const s of numbers){
      const g=B.frame(s.x,s.z,s.a,s.y),ray=new T.Ray();
      ray.direction.set(-g.s,0,-g.c);
      const center=new T.Vector3(s.x,s.y,s.z),delta=new T.Vector3();
      const walls=faces.filter(f=>Math.abs(f.normal.dot(ray.direction))>.99999&&
        Math.abs(f.normal.dot(delta.subVectors(center,f.tri.a)))<.06);
      for(const u of [-.46,0,.46])for(const v of [-.36,0,.36]){
        ray.origin.set(...g.wp([s.w*u,s.h*v,0]));
        let support=false;
        for(const {tri,ids,uv,material} of walls){
          if(!ray.intersectTriangle(tri.a,tri.b,tri.c,false,hit))continue;
          const gap=hit.distanceTo(ray.origin);
          if(gap>.055)continue;
          assert(gap>.005,s.text+' 舍楼号与墙面重合');
          if(material>=20){
            tri.getBarycoord(hit,weights);
            const coord=k=>weights.dot(new T.Vector3(...Array.from(ids,j=>uv[2*j+k])))%1;
            const half=[.306,.334,.479,.265][material-20];
            assert(Math.abs(coord(0)-.5)>half||Math.abs(coord(1)-.516)>.37,s.text+' 舍楼号压窗');
          }
          support=true;
        }
        assert(support,s.text+' 舍楼号越过墙角或离墙过远');
      }
    }
  }
  const gate=frame(28);
  assert(api.signs.some(s=>s.text==='28'&&s.fg==='#bf2330'&&
    Math.hypot(s.x-gate.x,s.z-gate.z)<.1&&s.y-gate.y>4.7),'28 舍门上方楼号缺失');
  for(const {i,depth} of log.gates.filter(g=>g.i<=29&&g.i!==2)){
    const f=frame(i),heights=[-2.1,0,2.1].map(x=>f.g(x,depth));
    assert(Math.max(...heights)-Math.min(...heights)<.12,i+' 舍台阶两端地面高差过大');
  }
}
// The paving at 1/4 is one slab with a common joint grid. Keep its grade
// below the surface, including along the uphill side of the apron.
const apron=B.frame(-546.46,-149.6,.104,B.g(-546.46,-149.6));
for(let i=-6;i<=6;i++)for(let j=-4;j<=4;j++)
  assert(Math.abs(apron.g(i*8.829/6,j*5.4655/4))<.007,'Paving detached from terrace');
const second=frame(2);
function walk(p,hz,bike){
  const [x,z]=p[0],floor=floorAt(x,z);
  Object.assign(walker,{x,z,y:floor,floor,grounded:true,bike,speed:0,vx:0,vy:0,vz:0,jump:0});
  pressed.add('KeyW');
  let frames=0;
  for(const [u,v] of p.slice(1)){
    while(Math.hypot(u-walker.x,v-walker.z)>(bike?.58:.216)){
      walker.yaw=Math.atan2(u-walker.x,walker.z-v);
      travelSteps(1/hz);
      assert(++frames<hz*22,'Interrupted at '+[walker.x,walker.z]);
    }
  }
  pressed.clear();
}
function inspect(q,stations,limit,bike=false){
  const p=q.coords(stations);
  let previous=floorAt(...p[0]),steps=0,peak=0;
  for(let j=1;j<p.length;j++){
    const [a,b]=p[j-1],[x,z]=p[j],n=Math.ceil(Math.hypot(x-a,z-b)/.043);
    for(let i=0;i<=n;i++){
      const u=a+(x-a)*i/n,v=b+(z-b)*i/n,y=floorAt(u,v);
      assert(passable(u,v,.34),'Path too narrow at '+[u,v]);
      const dy=Math.abs(y-previous);
      if(dy>.072)steps++;
      peak=Math.max(peak,dy);
      previous=y;
    }
  }
  assert(peak<limit,'Maximum step '+peak);
  for(const hz of [30,60]){
    walk(p,hz,bike);walk([...p].reverse(),hz,bike);
  }
  return steps;
}

// Both routes arrive at the same upper landing. A small cross-track offset
// catches lips hidden in the ground or a rail intruding on the turn.
for(const dx of [-.286,0,.286]){
  const path=[[-6.747,12.57],[-6.79,9.071],[-7.505,7.2],[-7.969,6.09],
              [-8.57,4.32],[-8.61,1.366]].map(([x,z])=>[x+dx,z]);
  path.push([-8.31+dx,1.36-dx],[-1.344,1.36-dx]);
  assert.equal(inspect(second,path,.034),0);
  const x=dx*5;
  assert.equal(inspect(second,[[x,1.312],[x,12.73]],.161),5);
}
assert(second.floor(0,1.36)-second.floor(-8.62,1.36)>.36,'Missing side ramp');
for(const x of [-8.61,-7.4,-5.3,-3.081])assert(second.free(x,1.36,.588),'Ramp clearance');
for(const z of [.633,2.097])assert(!second.free(-5.22,z,.021),'Missing rail footprint');
for(const offset of [-1.61,0,1.61])inspect(second,[[-23,12.36+offset],[20.031,13.877+offset]],.037,true);
console.log('二舍侧坡、五级门阶与路口均可双向通行');

// The pavilion photograph looks at the north end of Hall 3 obliquely.
// Check all three faces of the five balcony guards in the actual map frame.
{
  const hall=log.halls.find(h=>h.i===3);
  const [a,b]=ctx.WORLD.buildings.find(o=>o.id===543818289).p.slice(2,4);
  const w=Math.hypot(a[0]-b[0],a[1]-b[1]);
  const f=B.frame((a[0]+b[0])/2,(a[1]+b[1])/2,Math.atan2(a[1]-b[1],b[0]-a[0]),hall.base);
  const across=(x,z)=>(x-f.x)*f.c-(z-f.z)*f.s,depth=(x,z)=>(x-f.x)*f.s+(z-f.z)*f.c;
  assert.equal(hall.levels,6);
  const number=api.signs.filter(s=>s.text==='3'&&s.fg==='#bf2330'&&Math.abs(depth(s.x,s.z))<.3&&Math.abs(across(s.x,s.z))<w/2);
  assert.equal(number.length,1);
  const offset=w/2+across(number[0].x,number[0].z);
  assert(offset>number[0].w/2&&offset<.16*w,'三舍北墙楼号应靠东端');
  const guards=Array.from({length:hall.levels-1},()=>[0,0,0]);
  for(const {c,p,count,lod} of api.triBatches.values())for(let k=0;k<count;k++){
    if(c[k*4]!==0xb6||c[k*4+1]!==0x5d||c[k*4+2]!==0x4a)continue;
    const x=across(p[3*k],p[3*k+2])-w*.178,z=depth(p[3*k],p[3*k+2]);
    if(Math.abs(x)>1.3||z<.3||z>1.5)continue;
    const floor=Math.floor((p[3*k+1]-hall.base)/3.12);
    assert(floor>0&&floor<hall.levels&&lod===0,'三舍栏板不得落地或随近景消失');
    guards[floor-1][z>1.3?1:x<0?0:2]++;
  }
  for(const row of guards)assert.deepEqual(row,[16,32,16],'两侧各两枚，正面四枚八边形圆饰');
  for(const d of [.81,1.63])assert.equal(inspect(f,[[-8,d],[8,d]],.05),0);
}

// Test both rows by the bench and cycle racks against the graded kerbs,
// including the tips of bent sprays at their highest resolution.
{
  const lane=api.seventhLane(B);
  const span=(x,z)=>(x-lane.x)*lane.c-(z-lane.z)*lane.s;
  const along=(x,z)=>(x-lane.x)*lane.s+(z-lane.z)*lane.c;
  const kind='dut-plant-privet',near=ctx.shapeBank.get(kind);
  let last=Infinity;
  for(const suffix of ['','-1','-2','-3']){
    const g=ctx.shapeBank.get(kind+suffix),n=g.index.count;
    assert(n<last&&n<=72&&n>=g.userData.crown,'Avenue spray detail budget');
    assert.equal(g.attributes.position,near.attributes.position);
    for(let i=0;i<n;i++)
      assert.equal(g.attributes.uv.getX(g.index.getX(i))<-.5,i>=g.userData.crown,'A cutout casts a solid shadow');
    last=n;
  }
  const beds=[
    [-6.903,-5.45,[[-60.6,-3.788],[3.819,41.118]]],
    [5.886,7.188,[[-59.147,-38.6],[-29.06,-15.731],[5.598,12.774],[22.647,42.267]]]
  ];
  // Both ends of a stone can be visible while the middle disappears
  // under a ridge. Check the actual top and bottom faces along each beam.
  const stone=new ctx.THREE.Matrix4(),probe=new ctx.THREE.Vector3();
  let kerbs=0;
  for(const b of api.batches.values())if(b.kind==='b')for(let i=0;i<b.count;i++){
    stone.fromArray(b.transforms,b.stride*i);
    probe.setFromMatrixScale(stone);
    if(Math.abs(probe.x-.079)>.0001||Math.abs(probe.z-.141)>.0001)continue;
    probe.setFromMatrixPosition(stone);
    const u=span(probe.x,probe.z),v=along(probe.x,probe.z);
    if(!beds.some(([lo,hi,runs])=>u>=lo-.01&&u<=hi+.01&&runs.some(([a,b])=>v>=a-.01&&v<=b+.01)))continue;
    kerbs++;
    for(let j=-16;j<=16;j++)for(const side of [-1,1]){
      probe.set(0,j/32,.5*side*Math.sign(stone.elements[9])).applyMatrix4(stone);
      assert(side*(probe.y-B.g(probe.x,probe.z))>.01,'Buried or floating stone along Ginkgo Avenue');
    }
  }
  assert(kerbs>=57,'Missing bed edging along Ginkgo Avenue');
  for(const [left,right,runs] of beds)for(const [l,r] of runs){
    const crowns=new Float32Array(Math.floor((r-l)*2)),shell=[];
    let shoots=0;
    for(const b of api.triBatches.values())for(let i=0;i<b.indexCount;i+=3){
      if(b.lod!==1||b.c[4*b.idx[i]+3]!==api.MM.leaf)continue;
      const vertex=k=>new ctx.THREE.Vector3().fromArray(b.p,b.idx[i+k]*3);
      const a=vertex(0),{x,y,z}=a,u=span(x,z),v=along(x,z);
      if(u<left-.16||u>right+.16||v<l||v>r)continue;
      assert(u>=left&&u<=right,'Ginkgo hedge over the paving');
      shell.push([a,vertex(1),vertex(2)]);
      const j=Math.min(crowns.length-1,Math.floor(crowns.length*(v-l)/(r-l)));
      crowns[j]=Math.max(crowns[j],y-B.g(x,z));
    }
    const mat=new ctx.THREE.Matrix4(),p=new ctx.THREE.Vector3(),ray=new ctx.THREE.Ray();
    ray.direction.set(0,1,0);
    for(const b of api.batches.values())if(b.kind===kind)for(let i=0;i<b.count;i++){
      mat.fromArray(b.transforms,i*16);
      p.setFromMatrixPosition(mat);
      const v=along(p.x,p.z);
      if(v<l||v>r||span(p.x,p.z)*left<0)continue;
      shoots++;
      const a=near.attributes.position;
      ray.origin.fromBufferAttribute(a,0).applyMatrix4(mat);
      assert(shell.some(([a,b,c])=>ray.intersectTriangle(a,b,c,false,p)),'Detached shoot above the crown');
      for(let k=0;k<a.count;k++){
        p.fromBufferAttribute(a,k).applyMatrix4(mat);
        const x=span(p.x,p.z),z=along(p.x,p.z);
        assert(x>=left&&x<=right&&z>=l&&z<=r,'Spray reaches the bench or bicycles');
      }
    }
    const high=Math.max(...crowns),low=Math.min(...crowns);
    assert(low>.35&&high<1.32&&high-low>.16&&shoots>6,'Missing terrain-following crown or sprays');
  }
}

// The red numeral sits against brick between two upper windows. A front
// view alone can hide the former overlap with the left sash.
const seventh=frame(7);
const number=api.signs.find(p=>p.text==='7'&&p.fg==='#bf2330'&&Math.hypot(p.x-seventh.x,p.z-seventh.z)<6);
assert(number);
const facade=ctx.WORLD.buildings.find(b=>b.n==='大工西山7舍');
const [x,z]=facade.p[1],[u,v]=facade.p[2],length=Math.hypot(u-x,v-z);
const along=((number.x-x)*(u-x)+(number.z-z)*(v-z))/length;
const bay=length/Math.round(length/3.58);
assert(Math.abs(along-Math.round(along/bay)*bay)+number.w*.5<.229*bay,'Number covers a pane');
// Smaller vents still share a disc. The AC units have separate housings
// and cambered fan meshes, including the pairs on the lakeside wall.
const fan=ctx.shapeBank.get('dorm-vent'),triangle=new ctx.THREE.Triangle();
assert(fan.index.count/3<=12);
let area=0;
for(let i=0;i<fan.index.count;i+=3){
  const idx=fan.index.array;
  triangle.setFromAttributeAndIndices(fan.attributes.position,idx[i],idx[i+1],idx[i+2]);
  assert(triangle.getNormal(new ctx.THREE.Vector3()).z>.999);
  area+=triangle.getArea();
}
assert(Math.abs(area-3)<.00001,'Lost part of the fan grille');
let discs=0,inlets=0,housings=0;
for(const b of api.batches.values()){
  if(b.kind==='air-guard')inlets+=b.count;
  if(b.kind==='b')for(let i=0;i<b.count;i++){
    const code=b.a[i*4+3];
    if(code===api.MM.airLeft||code===api.MM.airRight)housings++;
  }
  if(b.kind!=='dorm-vent')continue;
  assert([1,2].includes(b.lod));
  discs+=b.count;
}
assert(discs>0,'Shared vent template missing on a residence');
assert.equal(housings,log.ac);
assert.equal(inlets,housings);
console.log('七舍墙号避开开启窗，空调外机',inlets,'台，通风口',discs,'个');
const forms=['','-1','-2','-3'].map(s=>ctx.shapeBank.get('dut-plant-mondo'+s));
for(let j=0;j<forms.length;j++){
  const {position,normal,uv}=forms[j].attributes,{index}=forms[j];
  assert(position.count===normal.count&&uv.count===position.count&&index.count%3===0);
  if(j)assert(forms[j-1].attributes.position.count>position.count&&forms[j-1].index.count>index.count);
  const n=new ctx.THREE.Vector3();
  for(let k=0;k<position.count;k++){
    assert(Math.abs(n.fromBufferAttribute(normal,k).length()-1)<1e-6);
    assert(uv.getX(k)>=11&&uv.getX(k)<=13&&uv.getY(k)>=-4&&uv.getY(k)<=-3);
  }
  for(let k=0;k<index.count;k+=3){
    triangle.setFromAttributeAndIndices(position,index.getX(k),index.getX(k+1),index.getX(k+2));
    assert(triangle.getArea()>.0001);
  }
  assert(index.count/3<=[64,24,4,3][j]);
}
// Validate the earth under the new blades using the packed triangles.
// A single broad step at the centre of this bank lifted walkers at one
// end and buried plants at the other, especially near the southwest lip.
{
  const T=ctx.THREE,soil=[],hit=new T.Vector3(),p=new T.Vector3();
  const ray=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0));
  for(const b of api.triBatches.values())for(let i=0;i<b.indexCount;i+=3){
    if(b.c[4*b.idx[i]+3]!==api.MM.mulch)continue;
    const t=new T.Triangle(...Array.from(b.idx.subarray(i,i+3),j=>new T.Vector3().fromArray(b.p,3*j)));
    for(const point of [t.a,t.b,t.c,t.getMidpoint(p)]){
      assert(point.y>B.g(point.x,point.z)+.008,'露出下层坡面');
      assert(Math.abs(point.y-floorAt(point.x,point.z))<.001,'坡地落脚点不贴土面');
    }
    soil.push(t);
  }
  assert(soil.length>100&&soil.length<800);
  let plants=0;
  for(const b of api.batches.values())if(b.kind==='dut-plant-mondo'){
    const m=b.m;
    for(let j=b.stride*3/4;j<m.length;j+=b.stride){
      ray.origin.set(m[j],m[j+1]+1,m[j+2]);
      const touched=soil.some(t=>ray.intersectTriangle(t.a,t.b,t.c,false,hit));
      assert(touched&&Math.abs(hit.y-m[j+1])<.001,'二舍麦冬根部与土面错位');
      assert(Math.abs(hit.y-floorAt(hit.x,hit.z))<.001);
      plants++;
    }
  }
  assert.equal(plants,975);
}
// Validate the packed triangles as drawn, including the second half of
// each quad. Concave fan blades and tightly turning hedges used to fold
// across their shared diagonal or copy a normal from a perpendicular face.
const origin=new ctx.THREE.Vector3(),edge=new ctx.THREE.Vector3(),other=new ctx.THREE.Vector3();
const normal=new ctx.THREE.Vector3();
let stone=0,faces=0;
for(const b of api.triBatches.values()){
  for(let j=0;j<b.indexCount;j+=3){
    const index=b.idx[j]*3;
    origin.fromArray(b.p,index);
    edge.fromArray(b.p,3*b.idx[j+1]).sub(origin);
    other.fromArray(b.p,3*b.idx[j+2]).sub(origin);
    edge.cross(other);
    const area=edge.length();
    const cosine=edge.dot(normal.fromArray(b.n,index))/(32767*area);
    assert(area>=1e-7&&cosine>=(area>.01?.65:0),'Surface normal mismatch near '+origin.toArray());
    faces++;
  }
  for(let i=0;i<b.count;i++)if(b.c[i*4+3]===api.MM.ashlar){
    assert.equal(b.lod,2,'Distant masonry should stay on the facade shader');
    assert(Math.hypot(...b.n.subarray(3*i,3*i+3))>32765,'Invalid cut stone normal');
    for(let k=0;k<2;k++)assert(b.uv[2*i+k]===0||b.uv[2*i+k]===1,'Missing masonry UV');
    stone++;
  }
}
assert(stone>1200);
console.log('宿舍与阅读园',faces,'个三角面的面积、朝向和法线通过检查');

// Check the original footway and each seating pose, including the default
// portrait eye 2.22 metres in front of the seated avatar.
const garden=B.frame(-683,-265.7,Math.atan2(-21.6,83.3)),lane=garden.frame(21.34,-56.28,.344);
for(const x of [-.53,0,.53])inspect(lane,[[x,-4],[x,43]],.012);
const centre=lane.pt(2.857,31.685);
const seats=api.benchSpots.filter(b=>Math.hypot(b.x-centre[0],b.z-centre[1])<2.633);
assert.equal(seats.length,5);
for(const b of seats){
  const q=B.frame(b.x,b.z,b.a,b.y);
  assert(!q.free(0,0,.02)&&Math.abs(q.g(0,0))<.033);
  for(const d of [.79,1.2,2.304])assert(q.free(0,d,.319),'Obstructed reading seat '+[b.x,b.z,d]);
}
console.log('悦读时光二期两列银杏间保持通行，五个座位和合影机位均可用');
// A6901: the red gable number is seen from the repaired brick apron,
// while the usable door faces onto the next street.
{
  const apron=B.frame(-601.1,57.7,.133811);
  const [x,z]=apron.pt(-3.868,.113);
  const number=api.signs.filter(p=>p.text==='13'&&p.fg==='#bf2330'&&Math.hypot(x-p.x,z-p.z)<.12);
  assert.equal(number.length,1,'十三舍南墙楼号');
  assert(number[0].w>1.3,'楼号应能从路面辨认');
  assert(!apron.free(-5.794,2.49,.05),'十三舍南侧栏杆缺失');
  for(const dx of [-.34,0,.34]){
    inspect(apron,[[-1.77+dx,6.89],[-1.77+dx,1.64],[1.64,1.64],[1.64,5.02]],.103);
  }
  frame(26);
  const deck=B.frame(-661.9,-188.65,.08645);
  for(const dz of [-.34,0,.34])inspect(deck,[[-8,-1.21+dz],[8,-1.21+dz]],.157);
}

// Looking west from 20: the training centre is on the north side.
// Follow the six actual treads, then use the southern bypass on a bike.
{
  const lane=B.frame(-429.402,144.648,Math.PI/2-.01257);
  for(const dx of [-.34,0,.34]){
    const stairs=[[dx,5.66],[dx,0],[dx,-8.31],[dx,-41.32]];
    assert.equal(inspect(lane,stairs,.18),6,'体测中心南侧应有六级连续台阶');
    const side=[[dx,7],[dx,4.77],[-3.782+dx,2.73],[-3.69+dx,-2.17],
      [-3.581+dx,-13.96],[dx,-13.96],[dx,-20.2]];
    for(const bike of [false,true])inspect(lane,side,.205,bike);
    for(const sign of [-1,1])assert(!lane.free(.861*sign,1.12,.05),'栏杆不得穿越');
  }
  assert(lane.free(-2.14,-13.96,.42)&&!lane.free(2.037,-13.96,.05),'护栏和南侧通道方位');
  inspect(B,[[-469.7,144],[-477,141.6],[-484,137.3],[-505.4,137.5]],.15,true);
  inspect(B,[[-479.49,81.35],[-478.417,124.68],[-478.803,130.321],[-482,144]],.13,true);
}
console.log('十三舍南墙楼号、二十六舍平台、体测中心南侧六级台阶与骑行绕行方向均通过');
