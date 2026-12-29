// node tests/pavilion.cjs
// Check the lake pavilion in the real terrain, movement and collision model.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const {cos,sin,hypot,abs,PI}=Math;
let eye;
const env={
  THREE:require('../assets/three.min.js'),WORLD:JSON.parse(read('assets/world.json')),
  atob:s=>Buffer.from(s,'base64').toString('latin1'),
  profile:{walked:0,cycled:0,pace:4.9,still:true},elapsed:0,indoor:'',guards:[],
  navigator:{maxTouchPoints:0},matchMedia:()=>({matches:false}),
  studentDyes:{height:[165,185]},fovBase:66,gaze:(...ray)=>{eye=ray}
};
env.uniforms={
  uPavilionRoof:{value:new env.THREE.Vector4()},uPavilionAxis:{value:new env.THREE.Vector2()}
};
const src=['core','grading','terraces','xishan','west','lake','avenue','cycling','player']
  .map(name=>read('src/'+name+'.js')).join('\n');
const {B,Builder,buildLake,benchSpots,inPoly,walker:p,pressed,passable,floorAt,travelSteps,
  walkingView,outdoorCeiling}=Function(...Object.keys(env),src+`
    fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
    return {B,Builder,buildLake,benchSpots,inPoly,walker,pressed,passable,floorAt,travelSteps,
            walkingView,outdoorCeiling};
  `)(...Object.values(env));
const f=B.frame(-379.75,-339.50,-.923,B.g(-363,-324));
const deck=[],roof=[],face=Builder.prototype.face;
Builder.prototype.face=function(pts,col,mat){
  if(pts.length===3&&(mat==='metal'||mat==='wood')){
    const q=pts.map(v=>this.wp(v)),[x,y,z]=q[0];
    if(mat==='wood'&&hypot(x-f.x,z-f.z)<.001)deck.push([q[1][0],q[1][2]]);
    if(mat==='metal'&&y>f.y+3.6&&hypot(x-f.x,z-f.z)<4)
      roof.push(q.map(([x,,z])=>[x,z]));
  }
  return face.apply(this,arguments);
};
try{buildLake(B)}finally{Builder.prototype.face=face}

// The source outline isn't a mathematically regular hexagon. Compare the
// constructed corners with all six nodes of the original OSM shelter.
const xml=read('campus/campus.osm');
const shelter=xml.match(/<way id="1531591149">([\s\S]*?)<\/way>/)[1];
const refs=new Set([...shelter.matchAll(/<nd ref="(\d+)"/g)].map(m=>m[1]));
assert.equal(refs.size,6);assert.equal(deck.length,6);
let deviation=0;
for(const id of refs){
  const node=xml.match(new RegExp('<node id="'+id+'" lat="([^"]+)" lon="([^"]+)"'));
  const x=(+node[2]-121.52302)*86776,z=(38.8789-node[1])*111014;
  const d=Math.min(...deck.map(([a,b])=>hypot(x-a,z-b)));
  assert(d<.13,'亭台轮廓偏离底图 '+id);
  deviation=Math.max(deviation,d);
}

// The snow mask uses the same centre and rotation as the physical roof.
const {x,y,z,w}=env.uniforms.uPavilionRoof.value;
const axis=env.uniforms.uPavilionAxis.value;
assert(hypot(x-f.x,z-f.z)<.001&&hypot(axis.x-f.c,axis.y-f.s)<.001,'积雪与亭子错位');
assert(y>f.y+3.2&&y<f.y+4.4&&w>3.7&&w<3.9,'檐口遮雪范围异常');
let shade=0,orbit=0,walks=0;
for(let i=0;i<60;i++){
  const a=(i+.5)*PI/30;
  const radius=w/Math.max(abs(sin(a))*2/Math.sqrt(3),abs(cos(a))+abs(sin(a))/Math.sqrt(3));
  for(let k=0;k<33;k++){
    const r=radius*(k+.5)/33;
    const [x,z]=f.pt(r*cos(a),r*sin(a));
    assert(roof.some(q=>inPoly(x,z,q,1e-6)),'六角亭顶漏空 '+x+', '+z);
    assert(Number.isFinite(outdoorCeiling(x,z)),'净高判定漏掉檐下区域');
    shade++;
  }
}
for(let i=0;i<6;i++){
  const g=f.frame(0,0,-i*PI/3);
  assert.equal(outdoorCeiling(...g.pt(0,3.8)),Infinity,'外缘步道应露天');
  for(let k=-32;k<=32;k++){
    const [x,z]=g.pt(k*.062,3.44);
    assert(passable(x,z,.335),'柱子外侧无法绕行');
    assert(abs(floorAt(x,z)-f.y-.91)<1e-5,'平台边缘踏空');
  }
}

function look(){
  for(const pitch of [-1.27,-.23,.65]){
    Object.assign(p,{third:true,pitch});walkingView();
    const [x,y,z]=eye;
    assert(eye.every(Number.isFinite),'无效镜头');
    assert(y<=outdoorCeiling(x,z)+.001&&y<=outdoorCeiling(p.x,p.z)+.001,'镜头穿过亭顶');
    assert(y>=floorAt(x,z,p.floor)+.27,'镜头穿过栈道');
    orbit++;
  }
  p.third=false;
}
function walk(from,to,hz){
  const [x,z]=from,[u,v]=to,floor=floorAt(x,z),yaw=Math.atan2(u-x,z-v);
  Object.assign(p,{x,z,y:floor,floor,yaw,vx:0,vz:0,vy:0,jump:0,speed:0,grounded:true});
  pressed.clear();pressed.add('KeyW');
  let ticks=0;
  while(hypot(u-p.x,v-p.z)>.142){
    const y=p.floor;
    travelSteps(1/hz);
    assert(++ticks<hz*14,'无法到达目标点 '+to);
    assert(abs(p.floor-y)<.09&&passable(p.x,p.z,.284,p.floor),'踏空或穿过护栏');
    if(ticks%7===0)look();
  }
  walks++;
}
const seats=benchSpots.filter(b=>hypot(b.x-f.x,b.z-f.z)<4);
// Follow the actual bend and ramp out to the red running track. Probe
// both edges of the widened bay as well as the centre of the entrance.
for(const offset of [-1.08,0,1.08]){
  let last=f.floor(offset,3.9);
  for(let i=0;i<=400;i++){
    const z=3.9+i*.04;
    const t=Math.max(0,Math.min(1,(z-8.61)/2.62,(18.1-z)/2.54));
    const x=offset-.42*t,h=f.floor(x,z);
    assert(f.free(x,z,.32),'栈桥通路受阻 '+[x,z]);
    assert(abs(h-last)<.012,'栈桥铺板落差 '+[x,z,h-last]);
    if(z<12.8)assert(abs(h-.91)<.002,'亭台与栈桥没有齐平');
    last=h;
  }
  assert(last>.708&&last<.76,'未接近跑道标高');
}
for(const s of [-1,1]){
  assert(!f.free(-.42+s*1.897,12.5,.26),'观景处护栏缺口');
  assert(!f.free(s*1.487,5,.26),'亭前护栏缺口');
}
assert.equal(seats.length,5,'入口留空，其余五边应有座位');
for(const b of seats){
  const [x,z]=[b.x+.76*sin(b.a),b.z+.76*cos(b.a)];
  assert(hypot(x-f.x,z-f.z)<2&&passable(x,z,.335),'长凳前没有落脚处');
  assert(abs(b.y-floorAt(x,z))<.001,'座位与铺板不齐');
  walk([f.x,f.z],[x,z],60);walk([x,z],[f.x,f.z],60);
}
for(const hz of [30,60])for(const offset of [-.93,0,.93]){
  const a=f.pt(offset,22.52),b=f.pt(offset,-.65);
  walk(a,b,hz);walk(b,a,hz);
}
env.profile.look=1<<10;
for(let i=0;i<12;i++){
  const floor=floorAt(f.x,f.z);
  Object.assign(p,{x:f.x,z:f.z,floor,y:floor+.82,jump:.82,yaw:-f.a+i*PI/6,grounded:false});
  look();
}
console.log('湖心亭 6 个顶点与底图最大偏差 '+deviation.toFixed(3)+' 米，屋面覆盖 '+shade+
  ' 点，实走 '+walks+' 次，镜头复核 '+orbit+' 次。');
