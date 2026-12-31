// node tests/west_track.cjs
// C6971-005 / 007 / 008. Use the graded school grounds and real collision
// data, independently of the 400 m activity at the centre stadium.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {abs,max,min,cos,sin,hypot,PI}=Math;
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const env={
  THREE:require('../assets/three.min.js'),WORLD:JSON.parse(read('assets/world.json')),
  atob:s=>Buffer.from(s,'base64').toString('latin1'),navigator:{maxTouchPoints:0},
  matchMedia:()=>({matches:false}),indoor:'',guards:[],elapsed:0,profile:{walked:0,cycled:0,pace:4.9}
};
const src=['core','grading','terraces','xishan','west','arrival','sports','cycling','player']
  .map(file=>read('src/'+file+'.js')).join('\n');
const {B,Builder,buildSports,west:w,triBatches,MM,walker,travelSteps,floorAt,pressed,solids}=Function(...Object.keys(env),src+`
  fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
  return {B,Builder,buildSports,west:B.frame(...sportsSites.west),triBatches,MM,
    walker,travelSteps,floorAt,pressed,solids};
`)(...Object.values(env));
const t=B.frame(-1109.8,-388.93,-.208);
const local=(f,[x,y,z])=>[(x-f.x)*f.c-(z-f.z)*f.s,y,(x-f.x)*f.s+(z-f.z)*f.c];
const {box,face}=Builder.prototype,posts=[],heads=[],grass=[],throws=[];
Builder.prototype.box=function(x,y,z,width,h,d,c,a,m){
  const p=local(t,this.wp([x,y,z]));
  if(abs(p[0])<40&&abs(p[2])<18){
    if(h>7&&m==='metal'&&width<.2)posts.push(p);
    if(m==='lit')heads.push(p);
  }
  return box.apply(this,arguments);
};
Builder.prototype.face=function(pts,c,m){
  if(m==='lawn'){
    const [x,,z]=local(w,this.wp(pts[0]));
    if(abs(x)<36.5&&abs(z)<53)grass.push({z,c});
  }
  if(m==='overprint'&&pts.length===4){
    const [x,y,z]=this.wp(pts[0]),[u,,v]=this.wp(pts[1]);
    if(x>196&&x<219&&z>330&&v-z>18&&abs(x-u)<.01&&abs(y-B.g(202,276)-.0035)<.0001)throws.push(x);
  }
  return face.apply(this,arguments);
};
try{buildSports(B)}finally{Object.assign(Builder.prototype,{box,face})}
assert.equal(throws.length,4,'中心田径场南半圆平行线');
throws.sort((a,b)=>a-b);
for(let j=1;j<4;j++)assert(abs(throws[j]-throws[j-1]-4.4)<.01);
assert.equal(posts.length,20,'西区球场灯杆');
assert.equal(heads.length,32,'三列双头灯及两列单头灯');
for(const [x,,z] of posts){
  assert(!t.free(x,z,.1),'灯杆缺碰撞 '+[x,z]);
  const lamps=heads.filter(([u,,v])=>abs(x-u)<1.6&&abs(z-v)<.01);
  assert.equal(lamps.length,abs(x)>30?1:2,'灯具数量');
  assert(lamps.every(([u])=>abs(u)<39),'灯具朝向场外');
}
grass.sort((a,b)=>a.z-b.z);
assert.equal(grass.length,27,'球门线内25条，另有两端深色边带');
assert.notEqual(grass[0].c,grass[1].c);
for(let i=0;i<=25;i++){
  assert(abs(grass[i+1].z-(i-12.5)*4)<.001,'半场线没有平分中间条带');
  assert.equal(grass[i+1].c,grass[1-i%2].c);
}
const rubber=new Set(),lines=new Set(),lanes=new Set(),L=42.195;
let triangles=0,area=0,markings=0;
for(const {count,p,c,indexCount,idx} of triBatches.values()){
  for(let i=0;i<count;i++){
    if(p[i*3]>-1000)continue;
    const [x,y,z]=local(w,p.subarray(i*3,i*3+3)),r=hypot(x,max(0,abs(z)-L));
    if(r<36.43||r>46.33||abs(y-w.g(x,z)-.023)>.0001)continue;
    const key=p.subarray(3*i,3*i+3).join(',');
    if(c[4*i+3]===MM.track)rubber.add(key);
    if(c[4*i+3]===MM.flat){
      lines.add(key);
      if(z< -L-12)lanes.add(Math.round((r-36.5)/1.22));
    }
  }
  for(let k=0;k<indexCount;k+=3){
    const a=idx[k],m=c[4*a+3];
    if(p[3*a]>-1000||(m!==MM.track&&m!==MM.flat&&m!==MM.overprint))continue;
    const [x,,z]=local(t,p.subarray(3*a,3*a+3));
    if(abs(x)>39.81||abs(z)>18.33)continue;
    const pts=[a,idx[k+1],idx[k+2]].map(i=>p.subarray(i*3,i*3+3));
    const [[u,,v],[b,,d],[e,,f]]=pts;
    const centre=j=>(pts[0][j]+pts[1][j]+pts[2][j])/3;
    const lift=centre(1)-B.g(centre(0),centre(2));
    assert(m!==MM.flat&&abs(lift-(m===MM.overprint?.0335:.032))<.0001,'网球场穿地或悬空 '+[x,z,lift]);
    if(m===MM.overprint)markings++;
    triangles++;
    if(m===MM.track&&c[4*a+2]<160)area+=abs((b-u)*(f-v)-(e-u)*(d-v))/2;
  }
}
assert.equal(lanes.size,9,'北弯道分界数');
assert(markings>=4*26,'网球场边线和发球区不完整');
assert(rubber.size>2000);
for(const p of rubber)assert(lines.has(p),'胶面没有接上白线 '+p);
assert(abs(area-4*10.97*23.77)<.015,'四片双打场地净面积异常 '+area);
// The display projects from the south fence. Check its two near corners
// against the outside of the white paint, not just a running centreline.
const display=solids.items.find(s=>{
  const [x,,z]=local(w,[s.x,0,s.z]);
  return abs(x+1.99)<.01&&abs(z-88.61)<.02;
});
assert(display,'配速牌缺碰撞');
for(const [u,v] of display.p){
  const [x,,z]=local(w,[u,0,v]);
  assert(hypot(x,z-L)>46.26+.054+.03,'配速牌占据最外道');
}
let samples=0;
for(let lane=0;lane<8;lane++){
  const r=36.5+(lane+.5)*1.22;
  for(const s of [1,-1])for(let i=0;i<1250;i++){
    const u=i/1250;
    for(const [x,z] of [[s*r,s*L*(2*u-1)],[s*r*cos(u*PI),s*(L+r*sin(u*PI))]]){
      assert(w.free(x,z,.38)&&abs(w.floor(x,z)-w.g(x,z))<.001,'跑道受阻 '+[lane,x,z]);
      samples++;
    }
  }
}
const paths=[];
for(const z of [-65.5,-39.5,39.5,73.5])paths.push(w.coords([[46,z],[53.5,z]]));
for(const x of [-29.85,-9.95,9.95,29.85]){
  assert(!t.free(x,0),'网球中网缺碰撞');
  const k=Math.sign(x),route=abs(x)<19
    ?[[x,-15],[x,-2],[k*2.57,-2],[k*2.57,2],[x,2],[x,15]]
    :[[k*17.51,-15],[k*17.51,-1.57],[x,-1.57],[x,-13],[k*37,-13],
      [k*37,13],[x,13],[x,1.57],[k*17.51,1.57],[k*17.51,15]];
  paths.push(t.coords([[0,-19.1],[0,-15],...route,[0,15],[0,19.1]]));
}
for(const x of [-19.9,19.9]){
  assert(!t.free(x,7)&&!t.free(x,-8),'外侧隔网缺碰撞');
  paths.push(t.coords([[x-2,0],[x+2,0]]));
}
assert(!t.free(0,0)&&!t.free(0,11)&&!t.free(0,-11),'中央隔网缺碰撞');
let walks=0,peak=0;
for(const path of paths)for(const reverse of [false,true])for(const hz of [30,60]){
  const [[x,z],...goals]=reverse?[...path].reverse():path;
  const floor=floorAt(x,z);
  Object.assign(walker,{x,z,y:floor,floor,vx:0,vz:0,vy:0,jump:0,bike:false,fly:false,grounded:true});
  pressed.clear();pressed.add('KeyW');
  for(const [u,v] of goals){
    let n=0;
    while(hypot(u-walker.x,v-walker.z)>.19){
      const y=walker.floor;
      walker.yaw=Math.atan2(u-walker.x,walker.z-v);
      travelSteps(1/hz);
      peak=max(peak,abs(walker.floor-y));
      assert(++n<hz*13,'通道受阻 '+[walker.x,walker.z]+' → '+[u,v]);
    }
  }
  walks++;
}
assert(peak<.1);
console.log('PASS 西区',rubber.size,'共享顶点',samples,'跑道点',triangles,'网球面片',walks,'双向通行测试，最大高差',peak.toFixed(3));
