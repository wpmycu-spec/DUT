// node tests/gate_passages.cjs — local gate geometry and actual player controls.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=name=>fs.readFileSync(path.join(root,name),'utf8');
const ctx={
  THREE:require(path.join(root,'assets/three.min.js')),WORLD:JSON.parse(read('assets/world.json')),
  atob:s=>Buffer.from(s,'base64').toString('latin1'),
  matchMedia:()=>({matches:false}),navigator:{maxTouchPoints:0},
  profile:{pace:4.9,walked:0,cycled:0,still:true},guards:[],indoor:'',elapsed:0,
  panelKey:'',soundCue(){}
};
const source=['core','content','arrival','grading','terraces','xishan','west','maincourt',
  'southroad','mobility','cycling','shuyang','shops','player'].map(n=>read('src/'+n+'.js')).join('\n');
const api=vm.compileFunction(source+`
  const shapeBank=new Map();
  fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
  return {B,Builder,MM,batches,shapeBank,triBatches,groundPaint,signs,benchSpots,walker,pressed,travelSteps,
    buildXishan,buildShuyang,inPoly,stop,lod:()=>forcedLOD};`,Object.keys(ctx))(...Object.values(ctx));
const {B,Builder,walker,pressed}=api;
const east=B.frame(435.5,148.47,1.595),north=B.frame(243.365,-831.855,Math.PI+.0137),
  xiuqi=B.frame(-323.4,-688.7,Math.PI+.181);
function local(f,x,z){return [(x-f.x)*f.c-(z-f.z)*f.s,(x-f.x)*f.s+(z-f.z)*f.c]}
const readers=[],shrubs=[],paint=[],box=Builder.prototype.box,face=Builder.prototype.face;
const signs=new Map(),cyl=Builder.prototype.cyl,beam=Builder.prototype.beam;
const joints=[],shoes=[],panels=[],folded=[],strips=[];
Builder.prototype.cyl=function(x,y,z,r0,r1,h){
  if(h===2.86||h===4.36){
    const [u,v]=this.pt(x,z);
    if(Math.hypot(u-east.x,v-east.z)<13||Math.hypot(u-north.x,v-north.z)<11)
      signs.set(this,{post:Math.max(r0,r1),surfaces:[]});
  }
  return cyl.apply(this,arguments);
};
Builder.prototype.beam=function(a,b,w,d,c,m){
  if(m==='granite'&&d===.174&&[.21,.211,.22,.219,.161].includes(w)){
    const segment=[a,b].map(([x,y,z])=>y+d/2-this.g(x,z));
    joints.push(segment);
    assert.equal(api.lod(),1,'路缘石应按街段同时出现');
  }
  return beam.apply(this,arguments);
};
Builder.prototype.box=function(x,y,z,w,h,d,c,a,m){
  const [u,v]=this.pt(x,z);
  if(signs.has(this)&&[.78,.72].includes(h))signs.get(this).edge=d/2;
  if(w===.198&&h===1.143&&d===1.416)readers.push([u,v]);
  if(w===.228&&h===.134&&d===1.458){
    const f=this.frame(x,z,a);
    for(const x of [-w/2,w/2])for(const z of [-d/2,d/2]){
      assert(f.g(x,z)>y-h/2&&f.g(x,z)<y+h/2,'北门闸机底座悬空或埋入地面');
    }
    readers.push([u,v]);shoes.push(f);
  }
  if(h===.387&&w===.221&&Math.hypot(u-north.x,v-north.z)<16)
    panels.push({f:this.frame(x,z,a),front:d/2,back:-d/2,skins:[]});
  if(m==='leaf'&&Math.hypot(u-east.x,v-east.z)<22)
    shrubs.push({f:this.frame(x,z,a),w,d});
  return box.apply(this,arguments);
};
Builder.prototype.face=function(points,c,m){
  if(m==='flat'&&(c==='#eeeae0'||c==='#e5b353'))paint.push(points.map(p=>this.wp(p)));
  if(c==='#51627e'&&panels.length){
    const screen=panels.at(-1);
    const [x,,z]=this.wp(points[0]);
    screen.skins.push(local(screen.f,x,z)[1]);
  }
  if(c==='#9daeb2'&&m==='metal')folded.push(points.map(([x,,z])=>this.pt(x,z)));
  if(c==='#58ef9a'&&m==='lit')strips.push(points.map(([x,,z])=>this.pt(x,z)));
  if(c==='#155b9e')for(const [f,s] of signs){
    if(f.x===this.x&&f.z===this.z){
      const [u,,v]=this.wp(points[0]);
      s.surfaces.push(local(f,u,v)[1]);
    }
  }
  return face.apply(this,arguments);
};
try{api.buildXishan(B)}finally{
  Builder.prototype.box=box;Builder.prototype.face=face;
  Builder.prototype.cyl=cyl;Builder.prototype.beam=beam;
}
assert.equal(signs.size,3);
for(const {post,surfaces,edge} of signs.values()){
  assert(edge>post,'立柱穿出蓝牌');
  assert.equal(surfaces.length,2);
  assert(Math.min(...surfaces)<-edge&&Math.max(...surfaces)>edge,'牌面缺失或嵌入边框');
}
assert(joints.length>100&&joints.flat().every(y=>y>.017&&y<.16),'路缘嵌地或浮空');
assert(joints.some(([a,b])=>a-b>.085)&&joints.some(([a,b])=>b-a>.085),'横道两端缺少降坡');
assert.equal(api.lod(),0);
api.buildShuyang(B);
assert.equal(api.lod(),0);
// Use the actual yaw and the full near-mesh extent of each crown. Retain
// the old rectangle check above as well, in case a plinth is reintroduced.
for(const batch of api.batches.values()){
  if(batch.kind!=='dut-plant-shrub')continue;
  const shape=api.shapeBank.get(batch.kind);
  shape.computeBoundingBox();
  const {min,max}=shape.boundingBox,m=batch.m,stride=batch.stride,s=stride/4;
  for(let i=0;i<m.length;i+=stride){
    const u=m[i+3*s],v=m[i+3*s+2];
    if(Math.hypot(u-east.x,v-east.z)>=22)continue;
    const f=B.frame(u,v,Math.atan2(-m[i+2],m[i]));
    const w=2*Math.max(-min.x,max.x)*Math.hypot(m[i],m[i+2]);
    const d=2*Math.max(-min.z,max.z)*Math.hypot(m[i+2*s],m[i+2*s+2]);
    shrubs.push({f,w,d})
  }
}
assert(shrubs.length>3,'东门通道测试未覆盖实景绿篱');
for(const id of ['east','north','newnorth']){
  const {x,z}=api.stop(id);
  assert(B.free(x,z,.36),'地图落点被挡住 '+id);
}
assert.equal(readers.length,10);
for(const p of readers)assert(!B.free(...p,.01),'闸机机身缺少碰撞 '+p);
// The two screen skins face opposite directions. Each shoe carries two
// green strips and only the ten inner sides carry a folded swing leaf.
assert.equal(shoes.length,6);assert.equal(panels.length,shoes.length);
assert.equal(strips.length,12);assert.equal(folded.length,10);
for(const {front,back,skins} of panels){
  assert.equal(skins.length,2);
  const [a,b]=skins.sort((u,v)=>u-v);
  assert(a<back&&a>back-.006&&b>front&&b<front+.006,'闸机屏幕嵌入机壳或离开背板');
}
for(const f of shoes){
  for(const s of [-1,1]){
    assert(!f.free(s*.111,s*.725,.001),'闸机石座边缘可穿入');
    assert(f.free(s*.121,0,.001),'闸机石座两侧出现隐墙');
  }
}
for(const p of [...strips,...folded].flat()){
  assert(shoes.some(f=>{
    const [x,z]=local(f,...p);
    return Math.abs(x)<.114&&Math.abs(z)<.729;
  }),'北门收起的玻璃翼或指示灯侵入闸道');
}
assert(!north.free(-5.204,-1.649,.01),'北门车行识别机可穿入');
assert(!north.free(-14.19,-5.6,.01),'北门不锈钢护栏可穿入');
assert(!xiuqi.free(0,-.75)&&!xiuqi.free(0,2.175),'岗亭或前花池缺少碰撞');
const seat=api.benchSpots.find(p=>Math.hypot(p.x-east.x,p.z-east.z)<12);
assert(seat&&!B.free(seat.x,seat.z,.01),'东门的长椅及其碰撞必须保留');
const blades=api.signs.filter(p=>Math.hypot(p.x-441.53,p.z-165.19)<1.15);
for(const key of ['书阳路','SHUYANG ROAD','东','西','EAST','WEST']){
  const pair=blades.filter(p=>p.text===key);
  assert.equal(pair.length,2,'书阳路牌正反面 '+key);
  assert(Math.cos(pair[0].a-pair[1].a)<-.9999,'路牌背面朝向');
}
assert(Math.min(...blades.filter(p=>p.text==='东').map(p=>p.x))>
  Math.max(...blades.filter(p=>p.text==='西').map(p=>p.x)),'东西标记颠倒');

// Probe the interior of each triangle, not only its endpoints. Near Wuyi
// Road the crossfall changes across a single painted stripe.
let low=Infinity,high=-Infinity;
const zebra=new Map([[east,new Set()],[north,new Set()]]);
for(const p of paint){
  for(const [gate,centres] of zebra){
    const [x,z]=local(gate,p[0][0],p[0][2]),[u]=local(gate,p[2][0],p[2][2]);
    if(Math.abs(u-x)>.4&&Math.abs(u-x)<.44&&z>4&&z<8)
      centres.add(Math.round((u+x)*500));
  }
  for(const end of [2,3])for(let i=0;i<=5;i++)for(let j=0;j<=5-i;j++){
    const [x,y,z]=p[0].map((v,k)=>(i*v+j*p[end-1][k]+(5-i-j)*p[end][k])/5);
    const diff=y-B.g(x,z);
    low=Math.min(low,diff);high=Math.max(high,diff);
    assert(diff>.001&&diff<.03,'入口涂线穿地或悬空 '+[x,z,diff]);
  }
}
assert.equal(zebra.get(east).size,11);assert.equal(zebra.get(north).size,9);
const windows=[east,north,xiuqi].map(gate=>{
  let count=0;
  for(const batch of api.triBatches.values()){
    if(!batch.uv)continue;
    for(let i=0;i<batch.count;i++){
      if(batch.c[4*i+3]!==api.MM.glass)continue;
      const [x,y,z]=batch.p.subarray(3*i,3*i+3);
      if(Math.hypot(x-gate.x,z-gate.z)>18||y-B.g(x,z)>3)continue;
      if(batch.uv[2*i]>20&&batch.uv[2*i+1]>0)count++;
    }
  }
  assert(count>=24,'缺少值班窗的连续窗景 '+gate.x);
  return count;
});

// Walking and cycling use the same public routes in both directions.
// At the north gate the five lanes share one passage under the porch.
const routes=[];
function add(frame,pts,bike=false){routes.push({frame,pts,bike})}
for(let i=-1;i<=1;i++){
  const x=-13.462+i*1.197;
  add(east,[[x,7.85],[x,-3.64],[x+.18,-5.97],[x+1.97,-11.42]]);
}
for(let i=-2;i<=2;i++){
  const x=-10.52+i*1.197;
  add(north,[[-7.713,6.76],[-7.87,1.506],[-7.938,-3.184],[x,-3.184],[x,-6.524],[x,-7.392]]);
}
for(const s of [-1,1]){
  add(xiuqi,[[s*12.092,7.87],[s*12.092,-24.787],[s*10.417,-26.79],[s*7.388,-27.113]]);
  add(east,[[s*2.55,10.4],[s*2.55,-13.15]],true);
  add(north,[[s*2.43,8.8],[s*2.43,-13.1]],true);
  for(const x of [2.945,6.09])add(xiuqi,[[s*x,14.23],[s*x,-25.6]],true);
}
let samples=0,runs=0;
const origin={...walker};
for(const {frame,pts,bike} of routes){
  for(let j=1;j<pts.length;j++){
    const [x,z]=pts[j-1],[u,v]=pts[j],n=Math.ceil(Math.hypot(u-x,v-z)/.083);
    for(let i=0;i<=n;i++){
      const p=frame.pt(x+(u-x)*i/n,z+(v-z)*i/n);
      assert(B.free(...p,.365),'入口通道被挡住 '+p);
      assert(Math.abs(B.floor(...p)-B.g(...p))<.02,'门前地面多出台阶 '+p);
      if(frame===east&&!bike){
        assert(api.groundPaint.some(a=>!a.w&&['paving','pinkwalk','path'].includes(a.type)&&
          api.inPoly(...p,a.p)),'东门步道中断 '+p);
        for(const {f,w,d} of shrubs){
          const [a,b]=local(f,...p);
          assert(Math.abs(a)>w/2+.34||Math.abs(b)>d/2+.34,'绿篱伸入东门闸道 '+p);
        }
      }
      samples++;
    }
  }
  for(const reverse of [false,true])for(const cycling of bike?[false,true]:[false]){
    const world=pts.map(([x,z])=>frame.pt(x,z));
    if(reverse)world.reverse();
    const [x,z]=world[0],floor=B.floor(x,z);
    Object.assign(walker,origin,{x,z,floor,y:floor,bike:cycling});
    pressed.add('KeyW');
    for(const [u,v] of world.slice(1)){
      let steps=0;
      while(Math.hypot(u-walker.x,v-walker.z)>(cycling?.36:.132)){
        walker.yaw=Math.atan2(u-walker.x,walker.z-v);
        api.travelSteps(1/60);
        assert(++steps<900,'实际进出中断于 '+[walker.x,walker.z]);
      }
    }
    runs++;
  }
}
// Walk directly at the four New North Gate tablets. The toe of the
// sill projects beyond both the lettering and the narrow stone return.
const stops=[];
for(const side of [-1,1])for(const face of [-1,1]){
  const marker=xiuqi.frame(side*9.559,0,face>0?0:Math.PI);
  for(const s of [-1,1]){
    assert(!marker.free(s*.689,1.841,.003),'牌匾下压条可以穿入');
    assert(!marker.free(s*.745,1.499,.003),'牌匾侧面压条可以穿入');
    assert(marker.free(s*.792,1.601,.01),'门柱侧面出现隐墙');
    assert(marker.free(s*1.074,1.806,.284),'门柱外角通道被挡');
  }
  for(const hz of [24,30,60,120]){
    const [x,z]=marker.pt(0,4.22),floor=B.floor(x,z);
    Object.assign(walker,origin,{x,z,floor,y:floor,yaw:Math.atan2(marker.x-x,z-marker.z)});
    pressed.clear();pressed.add('KeyW');
    for(let i=0;i<2*hz;i++)api.travelSteps(1/hz);
    const [u,v]=local(marker,walker.x,walker.z);
    // Axis sliding on the oblique wall can move a walker sideways.
    // Still require contact in front of the 1.09 m tablet itself.
    assert(Math.abs(u)<1.09/2&&v>=1.849+.284-.001&&v<2.145,
      '行人穿过牌面或被提前阻挡 '+[side,face,hz,u,v]);
    stops.push(v);
  }
}
console.log({routes:routes.length,runs,samples,readers:readers.length,windows,kerbs:joints.length,
  markerTests:stops.length,markerBounds:[Math.min(...stops),Math.max(...stops)],
  stripeQuads:paint.length,clearanceMM:[low,high].map(d=>Math.round(d*1000))});
