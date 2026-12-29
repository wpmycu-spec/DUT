// node tests/lake_terraces.cjs
// West-bank viewing steps, between the canteen street and the river.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {abs,hypot,PI}=Math;
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
let eye;
const env={
  THREE:require('../assets/three.min.js'),WORLD:JSON.parse(read('assets/world.json')),
  atob:s=>Buffer.from(s,'base64').toString('latin1'),navigator:{maxTouchPoints:0},
  matchMedia:()=>({matches:false}),indoor:'',guards:[],elapsed:0,
  profile:{walked:0,cycled:0,pace:4.9,still:true},studentDyes:{height:[165,185]},
  fovBase:66,gaze:(...v)=>{eye=v}
};
const src=['core','grading','terraces','xishan','west','lake','avenue','cycling','player']
  .map(file=>read('src/'+file+'.js')).join('\n');
const {B,Builder,buildLake,benchSpots,triBatches,lod,floorAt,passable,walker:p,travelSteps,
  walkingView,pressed}=Function(...Object.keys(env),src+`
    fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
    return {B,Builder,buildLake,benchSpots,triBatches,lod:()=>forcedLOD,floorAt,passable,
            walker,travelSteps,walkingView,pressed};
  `)(...Object.values(env));
const f=B.frame(-406.7,-300.9,1.735,B.g(-363,-324));
const local=([x,y,z])=>[(x-f.x)*f.c-(z-f.z)*f.s,y-f.y,(x-f.x)*f.s+(z-f.z)*f.c];
const inside=([x,,z])=>abs(x)<11.7&&z>=-34&&z<4.6;
const {beam,box,face}=Builder.prototype,bars=[],posts=[],boards=[];
Builder.prototype.beam=function(a,b,w,d,c,m){
  if(m==='metal'&&w===.079){
    const u=local(this.wp(a)),v=local(this.wp(b));
    if(inside(u)&&inside(v)){
      assert.equal(lod(),8,'白栏扶手未加入连续显示组');
      bars.push([u,v]);
    }
  }
  return beam.apply(this,arguments);
};
Builder.prototype.box=function(x,y,z,w,h,d,c,a,m){
  if(h===1.097&&m==='metal'){
    const v=local(this.wp([x,y,z]));
    if(inside(v)){
      assert.equal(lod(),8,'立柱未与横杆同时显示');
      posts.push(v);
    }
  }
  return box.apply(this,arguments);
};
Builder.prototype.face=function(pts,c,m){
  if(m==='wood'&&pts.length===4&&pts.every(p=>p[1]===pts[0][1])){
    const [a,b,,d]=pts.map(p=>local(this.wp(p)));
    if(inside(a)&&inside(b)&&a[2]< -4.19&&abs(a[0]-b[0])>5)
      boards.push([a[1],(a[2]+d[2])/2]);
  }
  return face.apply(this,arguments);
};
try{buildLake(B)}finally{Object.assign(Builder.prototype,{beam,box,face})}
assert.equal(new Set(boards.map(([h])=>h.toFixed(4))).size,24,'三段踏步缺板');
for(const [height,z] of boards)for(const x of [-2,0,2]){
  assert(abs(height-f.floor(x,z))<.001,'木板与可行走面脱离 '+[x,z]);
}
assert.equal(bars.length,21,'临水侧梯或平台白栏有缺失');
// Compare the long lake-facing rail to the bank (OSM 1381615917).
// Only the direction and available frontage come from the map.
const xml=read('campus/campus.osm');
const [north,south]=[12791214077,12791214078].map(id=>{
  const [,lat,lon]=xml.match(new RegExp('<node id="'+id+'" lat="([^"]+)" lon="([^"]+)"'));
  return local([(lon-121.52302)*86776,0,(38.8789-lat)*111014]);
});
const [left,right]=bars.find(([a,b])=>b[0]-a[0]>16&&a[2]>4);
const bearing=(a,b)=>Math.atan2(b[2]-a[2],b[0]-a[0]);
const angle=abs(bearing(left,right)-bearing(south,north))*180/PI;
assert(angle<.1&&left[0]>south[0]&&right[0]<north[0],'临水栏杆偏出原河岸范围');
for(const [a,b] of bars){
  for(const [x,y,z] of [a,b]){
    assert(posts.some(([u,h,v])=>hypot(x-u,z-v,y-h-.543)<.002),'扶手端点没有立柱 '+[x,y,z]);
  }
  for(let j=0;j<=24;j++){
    const x=a[0]+(b[0]-a[0])*j/24,z=a[2]+(b[2]-a[2])*j/24;
    assert(!f.free(x,z,.08),'栏杆缺碰撞 '+[x,z]);
  }
}
for(const z of [-23.92,-11.92]){
  const front=bars.filter(([a,b])=>abs(a[2]-z)<.001&&abs(b[2]-z)<.001&&abs(a[0]-b[0])>3);
  assert(front.some(([a,b])=>a[0]<b[0]&&b[0]<0)&&front.some(([a,b])=>a[0]>0&&b[0]>a[0]),
    '台阶两侧应有水平白栏 '+z);
}
// The bank passes under the paved landing. Straw vertices are marked
// by the same UV code that selects their seasonal colour in shading.js.
let reeds=0;
for(const mesh of triBatches.values()){
  if(!mesh.uv)continue;
  for(let i=0;i<mesh.count;i++){
    if(mesh.uv[i*2]!==255)continue;
    const [x,y,z]=local(mesh.p.subarray(i*3,i*3+3));
    if(abs(x)>12||z< -2||z>2||y<.725)continue;
    assert(abs(x)>8.36,'芦苇穿过临湖铺地 '+[x,y,z]);
    reeds++;
  }
}
assert(reeds>0,'临水芦苇不应全部消失');

let samples=0,peak=0,walks=0,views=0;
function both(a,b){
  const n=Math.ceil(hypot(a[0]-b[0],a[1]-b[1])/.065);
  for(const [start,end] of [[a,b],[b,a]]){
    let prev;
    for(let i=0;i<=n;i++){
      const [u,v]=start.map((x,k)=>x+(end[k]-x)*i/n),[x,z]=f.pt(u,v);
      const y=floorAt(x,z,prev),delta=abs(y-(prev??y));
      assert(passable(x,z,.335,prev),'步道受阻 '+[u,v]);
      assert(delta<.16,'临水台阶踏空 '+[u,v,delta]);
      peak=Math.max(peak,delta);prev=y;samples++;
    }
  }
}
for(const x of [-2.1,-1,0,1,2.1])both([x,-39],[x,3.94]);
for(const d of [-1,1]){
  for(const z of [-3.39,-3.1,-1.46])both([d*3.5,z],[d*12.45,z]);
  for(const z of [-7.66,-7.5,-7.32])both([0,z],[d*7.8,z]);
  assert(!f.free(d*8.3,-7.5,.18),'坐凳前通道外端缺少石栏');
  both([d*11.67,-2.56],[d*12.02,-5.24]);
  both([d*12.02,-5.24],[d*10.9,-6.83]);
  both([0,-13.14],[d*9.78,-13.14]);
  both([d*9.78,-13.14],[d*9.78,-23.23]);
  both([0,-25.8],[d*5.86,-25.8]);
}
const seats=benchSpots.map(b=>local([b.x,b.y,b.z])).filter(inside);
assert.equal(seats.length,14,'两排木条坐凳与六张长椅应保留全部座位');
assert.equal(seats.filter(([,y])=>abs(y-2.59)<.001).length,4,'观景层两侧各有两张长椅');
for(const [x,y,z] of seats){
  assert(!f.free(x,z)&&f.free(x,z+.97,.335),'长椅前应有落脚空间 '+[x,y,z]);
  assert(abs(f.floor(x,z+.97)-y)<.075,'坐凳与脚下标高不一致 '+[x,y,z]);
}
// Integrate real input uphill and downhill. Orbit at the landings and
// steps, including a downward tilt from the edge of the sitting area.
const routes=[...[-1.9,0,1.9].map(x=>[[x,-39],[x,3.85]]),
              [[-12.31,-3.36],[12.31,-3.36]],[[-7.6,-7.48],[7.6,-7.48]]];
for(const hz of [24,60])for(const route of routes)for(const start of [0,1]){
  const [a,b]=f.pt(...route[start]),[u,v]=f.pt(...route[1-start]);
  const floor=floorAt(a,b);
  Object.assign(p,{x:a,z:b,y:floor,floor,yaw:Math.atan2(u-a,b-v),vx:0,vz:0,vy:0,
    speed:0,jump:0,grounded:true,third:false});
  pressed.clear();pressed.add('KeyW');
  for(let t=0;hypot(u-p.x,v-p.z)>.15;t++){
    assert(t<hz*16,'实走未到达终点');
    const y=p.floor;
    travelSteps(1/hz);
    assert(passable(p.x,p.z,.28,p.floor)&&abs(y-p.floor)<.16,'实走时踏空或穿栏');
  }
  walks++;
}
for(const [u,v] of [[0,-31],[2.45,-23.23],[.4,-16.1],[5.4,-13.1],[-9.74,-18],
                    [-2.1,-5.96],[0,-3.27],[10.41,-2.26],[7.66,3.86],[7,-7.49],[-7,-7.49]]){
  const [x,z]=f.pt(u,v),floor=floorAt(x,z);
  Object.assign(p,{x,z,y:floor,floor,third:true,speed:0,stepOffset:0});
  for(let i=0;i<24;i++)for(const pitch of [-1.1,-.25,.55]){
    p.yaw=i*PI/12;p.pitch=pitch;walkingView();
    const [a,h,b]=eye;
    assert(eye.every(Number.isFinite)&&h>=floorAt(a,b,floor)+.27,'转头穿入石台');
    views++;
  }
}
console.log('西岸大台阶与河岸夹角',angle.toFixed(3),'度，',bars.length,'段白栏，',
  seats.length,'处座位，',samples,'次采样，最大相邻高差',
  peak.toFixed(3),'米，双向实走',walks,'次，转头取景',views,'次。');
