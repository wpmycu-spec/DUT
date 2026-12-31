// Run against the shipped data after the same three grading passes as the game.
// Tolerances protect the model's relative relief. They are not survey accuracies.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const world=JSON.parse(read('assets/world.json'));
const source=['core','grading','arrival','maincourt','avenue','streets','sports','mobility',
  'cycling','west','lake','terraces','quad'].map(k=>read('src/'+k+'.js')).join('\n');
const {terrain:h,outerHeight,westRoads,inPoly,B,triBatches}=Function('THREE','WORLD',source+
  '\nfitStreetGrades();adjustXishanTerrain();adjustWestTerrain();'+
  '\nreturn {terrain,outerHeight,westRoads,inPoly,B,triBatches}')(require('../assets/three.min.js'),world);

function near(label,actual,expected,limit){
  assert(Math.abs(actual-expected)<=limit,label+' = '+actual.toFixed(3)+' m, expected '+expected+' ± '+limit);
}
// These patches used to intersect the hillside between sampled corners.
// Check both diagonals, rotated frames and continuous UVs at new seams.
for(const [x,z,yaw,w,d] of [[-63.58,-500.37,0,.166,.74],[-236.69,-86.16,.683,.47,3.43],
                          [-736.85,-189.10,-.37,6.47,5.38]]){
  const frame=B.frame(x,z,yaw,h(x,z)),uv=[[-w/2,-d/2],[-w/2,d/2],[w/2,d/2],[w/2,-d/2]];
  triBatches.clear();
  frame.drape(uv.map(([u,v])=>[u,frame.g(u,v)+.016,v]),'#c9c6ba','walkStone',uv);
  let area=0;
  for(const {idx,p,uv,indexCount} of triBatches.values()){
    for(let i=0;i<indexCount;i+=3){
      const [a,b,c]=Array.from(idx.subarray(i,i+3),k=>{
        const [x,z]=frame.pt(uv[k*2],uv[k*2+1]);
        near('贴面纹理 X',p[k*3],x,.0001);
        near('贴面纹理 Z',p[k*3+2],z,.0001);
        return p.subarray(k*3,k*3+3);
      });
      area+=((b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]))/2;
      for(const [u,v] of [[.5,0],[0,.5],[.5,.5],[1/3,1/3]]){
        const at=j=>a[j]+u*(b[j]-a[j])+v*(c[j]-a[j]);
        near('贴面离地高度',at(1)-h(at(0),at(2)),.016,.0001);
      }
    }
  }
  near('贴面投影面积',area,w*d,.001);
}
// High-Tech Zone protection plans, DL-GX-121 and DL-GX-122. See campus/地形.md.
// North-to-south drainage of the plaza and the climb through Beichen Road.
for(const [x,z,y] of [[-5,28,12.80],[-16,38,12.82],[5,38,12.69],[-16,64,12.47],[5,64,12.54],
                      [-27,79,12.30],[17,79,12.27],[-27,120,11.67],[-5,120,11.80],[17,120,11.47]])
  near('主楼前 x='+x+' z='+z,h(x,z),y-12.8,.05);
for(const [x,y] of [[167,25.09],[204,26.47],[228,28.42],[235,28.78],[243,28.86],[250,29.59],
                     [262,30.38],[270,30.56],[276,31.19],[287,31.22],[296,32.28],
                     [319,33.70],[324,33.73],[328,34.06],[337,34.19]])
  near('修远路 x='+x,h(x,-481),y-12.8,.12);
near('修远路东段净升',h(337,-481)-h(167,-481),9.10,.10);
// Sheet 14, registered to the crossing. The stone forecourt sits above
// the carriageway. Its outer edge falls between two rows of the 4 m mesh.
for(const [x,z,y] of [[157.2,-473.6,24.82],[173,-472.4,25.56],[187.3,-473.5,26.82],
                      [203.2,-472.7,27.05],[228.6,-474,28.34],
                      [180.3,-516.5,27.37],[199,-528.5,28.57]])
  near('修远路两侧 x='+x+' z='+z,h(x,z),y-12.8,.32);
near('修远路南侧铺地',h(188,-472)-h(188,-480),.96,.1);
near('北辰路路口南北高差',h(243,-484)-h(243,-476),.30,.04);
assert(h(243,-481)+.85<Math.min(h(243,-508),h(245,-432)),'北辰路路口低点');
near('东山五栋北侧上层路',h(215,-524)-h(215,-516),1.7,.2);
near('东山十一、十栋间绿地',h(270,-452)-h(268,-439),1.4,.2);
near('东山十、九栋间绿地',h(270,-413)-h(270,-401),1.2,.2);
for(const [x,z,y] of [[230,-443,28.69],[232,-429,28.66],[228,-416,28.49],
                      [232,-403,28.54],[229,-392,28.58],[235,-380,28.55],
                      [248,-381,30.32],[244,-464,29.63],
                      [244,-458,29.94],[245,-439,30.49],[247,-399,30.29]])
  near('学生文化中心与北辰路 x='+x+' z='+z,h(x,z),y-12.8,.1);
near('学生文化中心台地东缘',h(238,-398),29.47-12.8,.2);
// Additional map readings between stations on sheets 14 and 22. These
// check interpolation of the terrain, before the red pavers are placed.
for(const [x,z,y] of [[243.50,-510.48,30.62],[242.64,-486.56,29.26],
                      [238.33,-507.02,30.45],[238.27,-500.18,30.05],[237.71,-495.84,29.80],
                      [244.17,-461.32,29.85],[244.70,-450.49,30.21],[246.18,-420.56,30.49]])
  near('北辰路沿线地面 x='+x+' z='+z,h(x,z),y-12.8,.1);

// Entrance relationships recorded by the university. Magnitudes are estimates.
near('海山楼北高南低',h(126,-778)-h(125,-675),8,1.5);
near('研教楼南北入口',h(317,-788)-h(317,-696),4,.9);
near('海晏楼东侧入口',h(245,-190)-h(211,-203),3.5,.8);
near('厚义楼北高南低',h(266,1)-h(267,66),3.5,.8);
near('北门至南门',h(241,-834)-h(340,550),38,3);
near('令希至圆盘',h(-929,-470)-h(-660,-411),10,1.5);
near('西北生活区东西两侧',h(-987,-957)-h(-784,-912),11,2);
for(const [x,z] of [[-451,-414],[-373,-285],[-351,-209],[-442,-331]])
  near('凌水湖',h(x,z),4.65,.04);

// The whole playing surface must stay above the soil, right up to the edges.
function level(label,x,z,w,d,yaw=0){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  let low=Infinity,high=-Infinity;
  for(let i=0;i<=Math.ceil(w);i++)for(let j=0;j<=Math.ceil(d);j++){
    const u=w*(i/Math.ceil(w)-.5),v=d*(j/Math.ceil(d)-.5);
    const y=h(x+c*u+s*v,z+c*v-s*u);
    low=Math.min(low,y);high=Math.max(high,y);
  }
  near(label+'场内高差',high-low,0,.04);
}
level('纪念台',-5.45,102.28,23.104,18.186,-.0431);
level('中心田径场',202,276,94,178);
level('西部田径场',-1088,-496,109,175,-.226);
level('西部网球场',-1109.8,-388.93,79.6,36.65,-.208);
level('七七足球场',108.86,-589.14,63.05,69.6,.007);
level('福佳足球场',-396.18,23.54,75.3,79.7,.04);
level('理工路东侧球场',-45.31,-554.17,92.91,26.27,1.5528);
level('河西球场',-539.35,-589.74,35.9,71.51,.004);
level('弘远网球场',432.31,353.52,31.49,90.58,.018);
const west=B.frame(-925,-470,1.345);
level('西北足球场',...west.pt(531.51,-73.47),30.681,47.3,1.345);
level('西北羽毛球场',...west.pt(497.9,-54.46),18.5,71.5,1.345);
level('西北排球场',...west.pt(532.1,-27.758),24.6,20.84,1.345);

// Match the 2.153 m footways on the dormitory streets in west.js. A steep
// bank between two terraces must begin beyond the outer edge of the paving.
function footways(label,point,from,to,half){
  for(let t=from;t<=to;t+=.25)for(const side of [-1,1]){
    const edge=d=>h(...west.pt(...point(t,side*(half+d))));
    near(label+'人行道横向落差 '+t,edge(.15)-edge(2.30),0,.09);
  }
}
footways('宿舍间横路',(t,d)=>[512+d,t],-215,-125,3.05);
for(const e of [-112,-5])for(const [a,b] of [[430,489],[535,576]])
  footways(e===-112?'体育中心西侧':'体育中心东侧',(t,d)=>[t,e+d],a,b,3.548);

// Measure a rolling 5 m grade along the polyline, including across bends.
function checkRoad(label,points){
  let end=0,next=0,peak=0;
  const y=[];
  for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[u,v]=points[i],len=Math.hypot(u-x,v-z);
    if(!len)continue;
    while(next<=end+len){
      const t=(next-end)/len;
      y.push(h(x+t*(u-x),z+t*(v-z)));
      if(y.length>10)peak=Math.max(peak,Math.abs(y.at(-1)-y.at(-11))/5);
      next+=.5;
    }
    end+=len;
  }
  assert(end>50 && peak<.14,label+' maximum grade '+(100*peak).toFixed(1)+'%');
}
for(const id of [176050693,929424415,1295607827]){
  const road=world.roads.find(r=>r.id===id);
  checkRoad(road.n||String(id),road.p);
}
let fork=false;
westRoads(p=>{
  const line=west.coords(p);
  if(Math.hypot(line[0][0]+1008,line[0][1]+574)<2){
    checkRoad('博文路西端北支路',line);
    fork=true;
  }
});
assert(fork,'missing northern branch at west track');

// A strip can have a smooth centre line while one half drops into a bank.
// Sample both edges at half-metre intervals. The limit includes junctions
// with climbing side streets. Underground lanes have their own geometry.
let sections=0;
function checkEdges(name,p,width){
  const half=width/2;
  for(let i=1;i<p.length;i++){
    const [a,b]=p[i-1],dx=p[i][0]-a,dz=p[i][1]-b,len=Math.hypot(dx,dz);
    for(let t=.25;t<len;t+=.5){
      const x=a+dx*t/len,z=b+dz*t/len;
      if(!inPoly(x,z,world.bound))continue;
      const mid=h(x,z);
      for(const v of [-half,half]){
        const drop=Math.abs(h(x-dz*v/len,z+dx*v/len)-mid);
        assert(drop<.14*half,name+' at '+x.toFixed(1)+','+z.toFixed(1)+' crossfall '+(100*drop/half).toFixed(1)+'%');
      }
      sections++;
    }
  }
}
for(const r of world.roads){
  if(r.below||r.w<3||['steps','footway','cycleway','path','pedestrian'].includes(r.k))continue;
  checkEdges(r.n||r.id,r.p,r.w);
}
westRoads((p,w,foot)=>{if(!foot)checkEdges('西区',west.coords(p),w)});
assert(sections>20000,'missing road sections');
console.log(sections+' road cross sections checked');

// tests/community_events.py checks that the host and client agree. Also
// verify both the gate positions and the host's straight-line interpolation
// against the actual road surface so a normal climb cannot leave the course.
const gates=Function(read('src/events.js').match(/const gates=\[[\s\S]*?\];/)[0]+'return gates')();
assert.equal(gates.length,12);
for(const [i,[x,z,y]] of gates.entries()){
  near('西山爬坡赛计时点 '+i,h(x,z),y,.05);
  if(!i)continue;
  const [px,pz,py]=gates[i-1];
  for(let j=1;j<100;j++){
    const t=j/100;
    near('西山爬坡赛第 '+i+' 段',h(px+t*(x-px),pz+t*(z-pz)),py+t*(y-py),1);
  }
}

// The distant mesh must continue to the hills and sea beyond the old tiles.
near('南部海面',outerHeight(0,4800),-12.8,.6);
assert(outerHeight(0,-4800)>70,'北部山地');
for(const [x,z] of [[-1500,-520],[1060,140],[0,-1360],[-300,840]])
  near('近、远网格接缝',outerHeight(x,z),h(x,z),.01);
// Exercise both the world-space shortcut and local builder transforms.
// A rider beside the same kerb must see the same clearance and foot height.
{
  const ref=B.frame(0,0),rot=B.frame(-327,-311,.812,2.25);
  rot.step(1,0,2,3,60);
  rot.block(-1,0,.8,3);
  for(const x of [-2,-1.5,-1,0,1,2.5]){
    const [u,v]=rot.pt(x,0);
    for(const method of ['g','floor']){
      assert.equal(B[method](u,v),ref[method](u,v));
      assert.equal(B[method](u,v)-rot.y,rot[method](x,0));
    }
    for(const r of [.08,.32,.81]){
      assert.equal(B.free(u,v,r),ref.free(u,v,r));
      assert.equal(B.free(u,v,r),rot.free(x,0,r));
    }
  }
  assert.equal(rot.floor(1,0),60);
  assert(rot.free(-1.5,0,.08)&&!rot.free(-1.5,0,.32));
}
console.log('Campus relief, entrances, sports surfaces, road grades and distant terrain OK');
// Check the navigation grid against the full collision, water and stair
// tests. This scene is isolated from the campus model above.
{
  const q=Function('THREE','WORLD',read('src/core.js')+'\n'+read('src/map.js')+
    '\nreturn {routeCells,routeBarrier,routeDeck,routeRadius,routeEdge,canWalkSegment,'+
    'groundBounds,terrain,markPoly,rectAt,solids,waters,walkable}')(require('../assets/three.min.js'),world);
  const {west,east,north,south}=q.groundBounds,all=q.routeBarrier|q.routeDeck;
  const cells=q.routeCells,at=cells.at;
  for(const [x,z] of [[west-1,1],[east+.01,1],[0,north-.01],[0,south+.01],[5035,0],[-680,-32]])
    assert.equal(at(x,z),all,'outside or underpass');
  for(const [x,z] of [[west,north],[east,north],[east,south],[west,south],[4,34]])
    assert.equal(at(x,z),0,'unobstructed ground');
  // A temporary obstacle can arrive between two route requests. Cover both
  // sides of a word boundary, including a player whose centre is outside it.
  const x=west+32,z=north+32;
  assert.equal(at(x,z),0);
  q.markPoly(q.solids,q.rectAt(x-.18,z,.06,.12));
  q.markPoly(q.walkable,q.rectAt(x+.05,z,.08,.1),q.terrain(x,z)+.2);
  assert.equal(at(x-.01,z),all);assert.equal(at(x+.01,z),all);
  let seed=5;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const shapes=[],probes=[];
  for(let i=0;i<1024;i++){
    const x=west+(east-west)*random(),z=north+(south-north)*random(),step=i%3===1;
    const p=q.rectAt(x,z,.07+8*random(),.07+5*random(),random()*Math.PI);
    const it=q.markPoly([q.solids,q.walkable,q.waters][i%3],p,q.terrain(x,z)+random()*2);
    if(step&&i%2)it.clearance=true;
    const r=step?q.routeEdge:q.routeRadius,flag=step?q.routeDeck:q.routeBarrier;
    for(const a of [it.l-r,it.r+r])for(const b of [it.t-r,it.b+r])assert(at(a,b)&flag,'padded bounds');
    shapes.push({x,z});
  }
  for(let i=0;i<9000;i++){
    const {x,z}=shapes[i%shapes.length],a=x+random()*20-10,b=z+random()*20-10;
    probes.push([a,b,q.terrain(a,b),i%2?x:x+random()*18-9,i%2?z:z+random()*18-9,
      [.301,.308,.32,.34,.35,.65][i%6],[.098,.113,.24][(i>>2)%3]]);
  }
  const fast=probes.map(p=>q.canWalkSegment(...p));
  cells.at=()=>all;
  for(const [i,p] of probes.entries())assert.equal(fast[i],q.canWalkSegment(...p),'navigation probe '+i);
  assert(fast.some(Number.isFinite)&&fast.some(Number.isNaN));
  console.log('PASS',probes.length,'navigation segments match full floor and obstacle checks');
}
