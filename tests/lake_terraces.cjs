// node tests/lake_terraces.cjs
// West-bank viewing steps, clipped DUT hedge, causeway and alumni steps.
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
const {B,Builder,buildLake,benchSpots,triBatches,MM,lod,floorAt,passable,walker:p,travelSteps,
  walkingView,pressed,treeList,inPoly,signs,isRoad}=Function(...Object.keys(env),src+`
    fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
    return {B,Builder,buildLake,benchSpots,triBatches,MM,lod:()=>forcedLOD,floorAt,passable,
            walker,travelSteps,walkingView,pressed,treeList,inPoly,signs,isRoad};
  `)(...Object.values(env));
const f=B.frame(-406.7,-300.9,1.735,B.g(-363,-324));
const local=([x,y,z])=>[(x-f.x)*f.c-(z-f.z)*f.s,y-f.y,(x-f.x)*f.s+(z-f.z)*f.c];
const bluff=B.frame(-442.85,-326.8,1.9635,B.g(-363,-324));
const slope=([x,y,z])=>[(x-bluff.x)*bluff.c-(z-bluff.z)*bluff.s,y-bluff.y,
  (x-bluff.x)*bluff.s+(z-bluff.z)*bluff.c];
const canopy=[],slats=[];
const inside=([x,,z])=>abs(x)<11.7&&z>=-34&&z<4.6;
const {beam,box,face,step}=Builder.prototype,bars=[],posts=[],boards=[],ascent=[];
Builder.prototype.step=function(x,z,w,d,y){
  if(abs(this.x+361.7)<.0001&&abs(this.z+200.8)<.0001&&d>3.31&&d<3.4)
    ascent.push({frame:this,x,z,w,y});
  return step.apply(this,arguments);
};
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
  if(m==='wood'&&pts.length===4){
    const q=slope(this.wp(pts[0]));
    if(abs(q[0])<18&&q[2]>=-8&&q[2]<1){
      const panel=pts.map(p=>slope(this.wp(p)));
      if(panel.every(([,y,z])=>z>.03&&z<.88&&abs(y-q[1])<.001))slats.push(panel);
    }
  }
  if(m==='wood'&&pts.length===4&&pts.every(p=>p[1]===pts[0][1])){
    const [a,b,,d]=pts.map(p=>local(this.wp(p)));
    if(inside(a)&&inside(b)&&a[2]< -4.19&&abs(a[0]-b[0])>5)
      boards.push([a[1],(a[2]+d[2])/2]);
  }
  return face.apply(this,arguments);
};
try{buildLake(B)}finally{Object.assign(Builder.prototype,{beam,box,face,step})}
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
let reeds=0,xiuqiReeds=0;
for(const mesh of triBatches.values()){
  if(!mesh.uv)continue;
  for(let i=0;i<mesh.count;i++){
    if(mesh.uv[i*2]!==255)continue;
    const point=mesh.p.subarray(i*3,i*3+3);
    // The raised stretch opposite the fountain has a 1.92 m walk on each side.
    if(hypot(point[0]+263.69,point[2]+114.59)<12){
      assert(!isRoad(point[0],point[2],1.92),'香蒲侵入修齐路车道或人行道 '+point);
      xiuqiReeds++;
    }
    const [x,y,z]=local(point);
    if(abs(x)>12||z< -2||z>2||y<.725)continue;
    assert(abs(x)>8.36,'芦苇穿过临湖铺地 '+[x,y,z]);
    reeds++;
  }
}
assert(reeds>0,'临水芦苇不应全部消失');
assert(xiuqiReeds>0,'青云路喷泉对岸应保留水边香蒲');

let samples=0,peak=0,walks=0,views=0;
function both(a,b,frame=f){
  const n=Math.ceil(hypot(a[0]-b[0],a[1]-b[1])/.065);
  for(const [start,end] of [[a,b],[b,a]]){
    let prev;
    for(let i=0;i<=n;i++){
      const [u,v]=start.map((x,k)=>x+(end[k]-x)*i/n),[x,z]=frame.pt(u,v);
      const y=floorAt(x,z,prev),delta=abs(y-(prev??y));
      assert(passable(x,z,.335,prev),'步道受阻 '+[u,v]);
      assert(delta<.16,'临水台阶踏空 '+[u,v,delta]);
      peak=Math.max(peak,delta);prev=y;samples++;
    }
  }
}
// The level shoulder of the road at Hall 8 used to swallow the last
// flight. Probe every actual tread and landing out to both stringers.
assert.equal(ascent.length,50,'凌水湖南坡须有四段楼梯和四处平台');
for(const {frame,x,z,w,y} of ascent){
  for(let i=-8;i<=8;i++){
    const v=z+.2*i;
    assert(abs(frame.floor(x,v)-y)<.001,'南坡脚下高度与踏步不符 '+[x,v]);
    for(let j=-4;j<=4;j++){
      const u=x+j*(w-.024)/8;
      assert(frame.g(u,v)<y-.005,'南坡地面穿过踏步 '+[u,v]);
    }
  }
}
for(const z of [-1.1,0,1.1])both([-.16,z],[27.63,z],ascent[0].frame);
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
// The slope is on the canteen bank. The ginkgos are across the channel
// by the red path in N159115-001, in front of the letters in the close-up.
// Test the submitted triangles, including the shared normals on each bend.
const turns=new Set();
for(const {p,n,c,idx,indexCount} of triBatches.values())for(let i=0;i<indexCount;i+=3){
  if(c[4*idx[i]+3]!==MM.leaf)continue;
  const indices=[idx[i],idx[i+1],idx[i+2]];
  const panel=indices.map(k=>slope(p.subarray(3*k,3*k+3)));
  if(!panel.every(([x,y,z])=>abs(x)<16&&z> -8&&z<-.6&&y>.69-.414*z+.72))continue;
  for(const k of indices){
    const [nx,ny,nz]=n.subarray(3*k,3*k+3);
    assert(abs(hypot(nx,ny,nz)-32767)<2,'绿篱表面法线退化');
    turns.add([nx,ny,nz].map(v=>Math.round(v/1024)).join())
  }
  canopy.push(panel.map(([x,,z])=>[x,z]))
}
assert(turns.size>50,'缺失修剪弧面与起伏');
for(const [x,z,solid] of [[-13.8,-4,1],[-10.7,-4,0],[-10.7,-1.35,1],
  [-3.1,-4,1],[0,-4,0],[0,-1.42,1],[7.75,-7.3,1],[11,-4,1],[8,-4,0]]){
  assert.equal(canopy.some(p=>inPoly(x,z,p)),!!solid,'DUT 绿篱轮廓缺失 '+[x,z]);
}
const inRow=benchSpots.filter(({x,y,z})=>{
  const [u,,v]=slope([x,y,z]);
  return abs(u)<18&&v>0&&v<.81;
});
assert.equal(inRow.length,16,'坡脚座位数');
let footError=0;
for(const b of inRow){
  const [x,y,z]=slope([b.x,b.y,b.z]);
  assert(slats.some(p=>abs(y+.469-p[0][1])<.001&&inPoly(x,z+.084,p.map(([u,,v])=>[u,v]))),
    '坐姿偏离木板 '+[x,z]);
  // takeSeat advances the pelvis 84 mm. Test both ends of the foot.
  for(const d of [.399,.592]){
    const delta=abs(floorAt(b.x+d*Math.sin(b.a),b.z+d*Math.cos(b.a))-b.y);
    footError=Math.max(footError,delta);
  }
  assert(!passable(b.x,b.z,.19),'可穿入木条靠背');
  for(const d of [.574,1.184,1.724,2.304]){
    assert(passable(b.x+d*Math.sin(b.a),b.z+d*Math.cos(b.a),.34),'座位镜头受阻 '+[x,z]);
  }
}
assert(footError<.031,'坡脚座位悬空或沉入地面');
assert(bluff.free(6.5,.71,.33)&&!bluff.free(6.5,.257,.21),'露石段不可穿墙');
for(const x of [-15.6,-5.1,5.4,16.1])assert(!bluff.free(x,4.52),'白灯缺碰撞');
const trees=treeList.filter(t=>t.type==='ginkgo'&&t.x> -427&&t.x< -414&&t.z> -365&&t.z< -346);
assert.equal(trees.length,4,'隔水红道银杏');
// North shore. Walk between the marker, the rear steps and the red
// running surface. The two storefronts are on opposite sides of the lift.
const shore=B.frame(-367.7,-394.94,.158),alumni=B.frame(-348.65,-434.85,.08582);
const [bookshop,lawson]=['玉兰书苑','LAWSON'].map(text=>signs.find(s=>s.text===text));
assert(bookshop&&lawson&&bookshop.x<alumni.pt(13.65,0)[0]&&lawson.x>alumni.pt(16.85,0)[0]);
for(const sign of [bookshop,lawson])assert(Math.cos(sign.a)>.99&&sign.y-B.g(sign.x,sign.z)>3);
assert.equal(B.lakeSeats.length,6);
for(const {x,y,z} of B.lakeSeats)assert(abs(floorAt(x,z)-y)<.003,'北阶座面位置改变');
assert(!shore.free(10.57,-5.44),'校友中心立体字缺少基座');
const plaque=signs.find(s=>s.text==='校友交流中心'&&hypot(s.x+358,s.z+402)<4);
assert(plaque&&Math.cos(plaque.a)>.98&&plaque.y-B.g(plaque.x,plaque.z)<1.2,'临水字牌未面向湖面');
for(const z of [-6.28,-4.52])both([6.7,z],[14.5,z],shore);
for(const x of [7.41,13.68])both([x,-8.12],[x,-4.49],shore);
for(const z of [4.05,6.53,8.03])both([8.5,z],[24.6,z],alumni);
for(const x of [11.3,20.24]){
  assert(!alumni.free(x,.415,.12),'商铺门扇缺碰撞');
  both([x,1],[x,8.69],alumni);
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
const promenade=[[-458.015,-364.018],[-453.5,-354.1],...bluff.coords([[20,2.73],[12,2.32],
  [0,2.35],[-14,2.45],[-19,3.28]]),[-428.85,-310.2],[-423.4,-311.56],[-418.9,-311.63],[-415.19,-310.54]];
const causeway=[[-411.651,-339.005],[-414.109,-340.194],[-416.238,-341.411],[-417.8,-343.2],
  [-418.431,-345.289],[-418.578,-347.788],[-418.498,-350.456],[-418.453,-353.057],[-418.7,-355.35],
  [-419.6,-357.6],[-420.9,-359.5],[-422.1,-361.4],[-422.6,-363.8],[-422.5,-365.8],
  [-422.1,-368],[-421.5,-370.3],[-420,-375.1],[-419.2,-377.4]];
const shopPath=alumni.coords([[9.63,6.83],[15.31,6.83],[20.34,6.83],[24.13,6.83]]);
const onLoop=shore.coords([[-11.6,-5.4],[-9,-4.8],[-6.1,-4.3],[-3.3,-4.1],[-.6,-4.3],[1.6,-5.2],
  [3.6,-6.5],[5.7,-8],[8.2,-9.2],[10.3,-9.8],[12.4,-10.5],[14.8,-11],[19.7,-11.7]]);
const southStair=ascent[0].frame.coords([[-.22,0],[4.84,0],[10.14,0],[16.83,0],[22.3,0],[27.7,0]]);
for(const route of [promenade,causeway,shopPath,onLoop,southStair]){
  for(let j=1;j<route.length;j++){
    const [x,z]=route[j-1],[u,v]=route[j],len=hypot(u-x,v-z);
    for(const d of [-.79,0,.79]){
      const dx=d*(v-z)/len,dz=d*(x-u)/len;
      both([x+dx,z+dz],[u+dx,v+dz],B);
    }
  }
  for(const hz of [24,60])for(const reverse of [false,true]){
    const [[x,z],...path]=reverse?[...route].reverse():route;
    const floor=floorAt(x,z);
    Object.assign(p,{x,z,floor,y:floor,vx:0,vz:0,vy:0,speed:0,jump:0,grounded:true,third:false});
    pressed.clear();pressed.add('KeyW');
    for(const [u,v] of path){
      for(let i=0;hypot(u-p.x,v-p.z)>.19;i++){
        assert(i<hz*8,'坡脚或红道受阻 '+[p.x,p.z]);
        const y=p.floor;
        p.yaw=Math.atan2(u-p.x,p.z-v);
        travelSteps(1/hz);
        assert(passable(p.x,p.z,.28,p.floor)&&abs(y-p.floor)<.16,'坡脚或红道踏空');
      }
    }
    walks++;
  }
}
const viewsAt=f.coords([[0,-31],[2.45,-23.23],[.4,-16.1],[5.4,-13.1],[-9.74,-18],
  [-2.1,-5.96],[0,-3.27],[10.41,-2.26],[7.66,3.86],[7,-7.49],[-7,-7.49]]);
viewsAt.push(...southStair,...promenade.slice(2,8),...shopPath,...onLoop.slice(5,9),shore.pt(5.31,1.381),
  causeway[0],causeway[8],[-386.4,-294.2],[-396.01,-327.3]);
for(const [x,z] of viewsAt){
  const floor=floorAt(x,z);
  assert(passable(x,z,.34),'步道取景点受阻');
  Object.assign(p,{x,z,y:floor,floor,third:true,speed:0,stepOffset:0});
  for(let i=0;i<24;i++)for(const pitch of [-1.1,-.25,.55]){
    p.yaw=i*PI/12;p.pitch=pitch;walkingView();
    const [a,h,b]=eye;
    assert(eye.every(Number.isFinite)&&h>=floorAt(a,b,floor)+.27,'转头穿入地面或石台 '+[x,z]);
    views++;
  }
}
console.log('坡脚长椅',inRow.length,'席，最大脚下高度误差',footError.toFixed(3),'米。');
console.log('西岸大台阶与河岸夹角',angle.toFixed(3),'度，',bars.length,'段白栏，',
  seats.length,'处座位，',samples,'次采样，最大相邻高差',
  peak.toFixed(3),'米，双向实走',walks,'次，转头取景',views,'次。');
