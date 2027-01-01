/*
 * 彩虹桥、凌水河北段与博远路环岛。仓库根目录执行 node tests/rainbow.js 即可。
 * 使用 Node.js 18 或更高版本，直接读取项目自带的 Three.js，无需安装 npm 包。
 * 这是独立几何测试。整校场景（含路牌、校车站点等）另用 tests/geometry.py 检查。
 */
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const context=vm.createContext({
  // Three checks the exact typed array constructor for normalized data.
  THREE:require(path.join(root,'assets/three.min.js')),Int16Array,
  WORLD:JSON.parse(read('assets/world.json')),
  atob:s=>Buffer.from(s,'base64').toString('latin1'),
  // Only the browser lookups in player.js need stand-ins. The movement,
  // slope, acceleration and collision routines are the game's own sources.
  matchMedia:()=>({matches:false}),navigator:{maxTouchPoints:0},
  profile:{cycled:0,walked:0,pace:4.9},indoor:'',elapsed:0,guards:[],
});
for(const mod of ['core','grading','terraces','xishan','west','lake','avenue','cycling','player']){
  const name='src/'+mod+'.js';
  vm.runInContext(read(name),context,{filename:name});
}
const {B,Builder,terrain,floorAt,passable,groundPaint,fitStreetGrades,adjustXishanTerrain,adjustWestTerrain,
  indexCampusRoads,buildLake,buildAvenue,rainbowFrame,northRiverEdge,detail}=
  vm.runInContext('({B,Builder,terrain,floorAt,passable,groundPaint,fitStreetGrades,adjustXishanTerrain,adjustWestTerrain,indexCampusRoads,buildLake,buildAvenue,rainbowFrame,northRiverEdge,detail:()=>forcedLOD})',context);
fitStreetGrades();
adjustXishanTerrain();
adjustWestTerrain();
indexCampusRoads();
const site=rainbowFrame(B);
const {hypot,abs,sin,cos,atan2,ceil,max}=Math;
function local([x,y,z]){
  return [(x-site.x)*site.c-(z-site.z)*site.s,y,(x-site.x)*site.s+(z-site.z)*site.c];
}
const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const point=p=>p.map(k=>k.toFixed(3)).join(', ');
const metal=[],caps=[],finials=[];
const white=B.frame(-462,-374,.267,terrain(-363,-324)),whiteRails=[],northJoints=[];
const branches=[],cornerPosts=[],trackEnds=[];
const braces=[],lids=[],haihanCrossing=[],markers=[];
const zebraPanels=[],masts=new Map();
const pavilion=B.frame(-379.75,-339.50,-.923,B.g(-363,-324));
function toWalk([X,Y,Z]){
 return [(X-pavilion.x)*pavilion.c-(Z-pavilion.z)*pavilion.s,Y-pavilion.y,
         (X-pavilion.x)*pavilion.s+(Z-pavilion.z)*pavilion.c]
}
const originalBeam=Builder.prototype.beam,originalBox=Builder.prototype.box;
function northJoint([x,,z]){
  const u=(x-white.x)*white.c-(z-white.z)*white.s,v=(x-white.x)*white.s+(z-white.z)*white.c;
  if(abs(u-1.18)<2.2&&v<-7&&v>-10)northJoints.push([u,v]);
}
Builder.prototype.beam=function(a,b,w,d,c,m,rod){
  if(w===.142||c==='#968a80')for(const end of [a,b])northJoint(this.wp(end));
  if(this.x===white.x&&this.z===white.z&&a[0]<-4&&abs(abs(a[2])-2.34)<.05)
    whiteRails.push({a,b,w,m,band:detail()});
  if(c==='#bfa076'&&m==='wood'&&w===.061&&d===.072)braces.push([this.wp(a),this.wp(b)]);
  if(m==='metal'&&!rod){
    const p=local(this.wp(a)),q=local(this.wp(b));
    if(c==='#bcc1bf'&&w===.061){
      const a1=toWalk(this.wp(a)),b1=toWalk(this.wp(b));
      if(abs(a1[0])<2.6&&a1[2]>3&&a1[2]<21)branches.push([a1,b1,detail()])
    }
    if(abs(p[0])<78&&abs(p[2])<28)metal.push({p,q,w,d,band:detail()});
  }
  return originalBeam.apply(this,arguments);
};
const originalCylinder=Builder.prototype.cyl;
Builder.prototype.cyl=function(x,y,z,r0,r1,h,c,s,m){
  if(r0===.031&&r1===.051&&m==='metal')masts.set(this,{x,z,r:r1,bottom:y-h/2,top:y+h/2,band:detail(),clamps:[]});
  return originalCylinder.apply(this,arguments);
};
Builder.prototype.box=function(x,y,z,w,h,d,c,a,m){
  if(c==='#1c609b'&&w===.649&&h===.651){
    if(hypot(this.x+295,this.z+439)<4)haihanCrossing.push(this);
    zebraPanels.push({frame:this,z,y,h,d,band:detail()});
  }
  if(w===.511&&m==='metal'&&masts.has(this))masts.get(this).clamps.push({y,z,d});
  if(w===1.083&&h===.96&&d===.411)markers.push(this);
  if(m==='metal'&&c==='#bcc1bf'&&h===.058&&d===.094){
    for(const k of [-1,1]){
      const p=toWalk(this.wp([x+k*w*.5,y,z]));
      if(abs(p[0])<2.6&&p[2]>20&&p[2]<20.8)trackEnds.push(p)
    }
  }
  if(w===.093&&h===1.104&&m==='metal')cornerPosts.push(toWalk(this.wp([x,y+.532,z])));
  if(w===.16&&h===.084&&d===.166&&m==='metal')finials.push(local(this.wp([x,y,z])));
  if(w===.206&&h===.119&&d===.172&&m==='metal')caps.push(local(this.wp([x,y,z])));
  return originalBox.apply(this,arguments);
};
const originalFace=Builder.prototype.face;
Builder.prototype.face=function(p,c,m){
  if(c==='#b9ab9e')for(const q of p)northJoint(this.wp(q));
  return originalFace.apply(this,arguments);
};
buildLake(B);
const {scene,ticks}=vm.runInContext('({scene,ticks})',context);
const beforeAvenue=ticks.length;
Builder.prototype.face=function(p,c,m){
  if(c==='#626861'&&m==='metal'){
    assert.equal(detail(),2);
    lids.push(p.map(q=>this.wp(q)));
  }
  return originalFace.apply(this,arguments);
};
try{buildAvenue(B)}finally{Builder.prototype.face=originalFace}
Builder.prototype.beam=originalBeam;
Builder.prototype.box=originalBox;

// The lane near the inspection cover meets the terrain within millimetres.
// Above the retaining wall and canal, keep the actual elevated walking deck.
{
  const T=context.THREE;
  assert.equal(B.raisedLanes.length,2);
  const [east,canal]=B.raisedLanes.map(g=>new T.Mesh(g));
  for(const [mesh,x,z,rise] of [[east,-402.827,-440.369,.005],
      [east,-400.268,-438.528,.411],[canal,-294.38,-157.726,.528]]){
    const ray=new T.Raycaster(new T.Vector3(x,20,z),new T.Vector3(0,-1,0));
    const [hit]=ray.intersectObject(mesh);
    assert(hit&&hit.normal.y>.95&&abs(hit.point.y-terrain(x,z)-rise)<.004,'车道补面缺失或错层');
  }
  for(const {geometry:g} of [east,canal]){
    assert(g.attributes.position.count<g.index.count/2,'相邻补面应共用顶点');
    assert(g.attributes.normal.array.every(Number.isFinite));
  }
}

// The two climbing-rose runs keep their colour throughout the year.
{
  const groups=['蔷薇花墙','蔷薇复叶','花墙薄雪'].map(name=>scene.getObjectByName('修远路 · '+name));
  assert(groups.every(Boolean),'花墙组成缺失');
  const [flowers,leaves,snow]=groups;
  assert(flowers.count>0&&leaves.count>0);
  const cover=snow.geometry;
  assert(cover.attributes.position.array.every(Number.isFinite));
  assert(cover.index.count>0&&cover.index.count<30000,'积雪细节超出预算');
  const atlas=flowers.material.uniforms.uRose.value;
  assert.equal(atlas,leaves.material.uniforms.uRose.value);
  assert(atlas.generateMipmaps&&atlas.image.data.byteLength<=32768);
  const update=(season,x=-405,indoor='',seasonTurn=0)=>{
    for(const tick of ticks.slice(beforeAvenue))tick(0,.016,{season,x,z:-447,indoor,seasonTurn});
    return groups.map(g=>g.visible);
  };
  const sizes=[];
  for(const season of [3,0,1,2,3]){
    assert.deepEqual(update(season),[true,true,season===3]);
    if(sizes[season])assert.deepEqual(sizes[season],[flowers.count,leaves.count]);
    sizes[season]=[flowers.count,leaves.count];
    assert.equal(snow.geometry,cover);
    const near=[flowers.geometry,leaves.geometry];
    assert.deepEqual(update(season,-465),[true,true,false]);
    for(const [i,g] of near.entries()){
      const far=groups[i].geometry;
      assert.notEqual(g,far);
      assert.equal(g.attributes.cane,far.attributes.cane);
      assert.equal(g.attributes.position,far.attributes.position);
      assert(far.index.count<g.index.count*.5);
      assert.equal(groups[i].material.uniforms.uTrellis.value.y,1);
    }
    assert.deepEqual(update(season,-590),[false,false,false]);
    assert.deepEqual(update(season,-405,'five'),[false,false,false]);
  }
  for(const i of [0,1]){
    assert(sizes[3][i]>sizes[1][i]*.31&&sizes[3][i]<sizes[2][i]&&sizes[2][i]<sizes[1][i]);
    const g=groups[i],{cane,distant}=g.geometry.attributes;
    assert(cane.isInstancedBufferAttribute&&cane.normalized);
    let order=0;
    for(let k=0;k<cane.count;k++){
      const rank=cane.getW(k)*(i?-1:1);
      assert(rank>order&&rank<=1&&Math.hypot(cane.getX(k),cane.getY(k),cane.getZ(k))<.8);
      order=rank;
    }
    update(3,-405,'',.65);
    assert(Math.abs(snow.material.opacity-.35)<1e-6);
    const idx=g.geometry.index.array;
    let keep=0;
    // A triangle is removed only after it has closed down onto an
    // edge or a point. Measure the GPU targets, including inner petals.
    for(let j=0;j<idx.length;j+=3){
      const [a,b,c]=[0,1,2].map(k=>new context.THREE.Vector3().fromBufferAttribute(distant,idx[j+k]));
      if(b.sub(a).cross(c.sub(a)).lengthSq()>1e-12)keep+=3;
    }
    update(3,-465);
    assert.equal(g.geometry.index.count,keep);
  }
  assert.deepEqual(update(3,-405,'',1),[true,true,false]);
  // Reuse the normal draw entry, including the finally path after an
  // interrupted capture. No static stage or WebGL context is needed.
  const T=context.THREE,camera=vm.runInContext('camera',context),renderer={};
  const draw=vm.runInNewContext(read('src/sight.js')+'\ncampusSight.draw',{
    B,T,camera,scene,renderer,solidMat:{},viewBoxMaterial:{},staticStage:{children:[]},
    sceneryIndex:null,indoor:'',mat4:()=>new T.Matrix4(),floor:Math.floor,min:Math.min,max,abs
  });
  const streams=g=>[g.instanceMatrix,g.instanceColor,g.geometry.attributes.cane];
  const plants=[flowers,leaves],source=plants.map(streams),view=new T.Frustum();
  const lens=new T.Matrix4(),m=new T.Matrix4(),clip=new T.Vector4();
  // Test all seasons at once. Project the world clipping planes into
  // each rejected instance. A single plane must exclude both LOD poses,
  // the fork and the complete envelope of closed and lifted petals.
  function outside(g,i,attrs){
    const {position,distant}=g.geometry.attributes,cane=attrs[2],flower=g===flowers;
    m.fromArray(attrs[0].array,i*16).transpose();
    planes:for(const {normal:n,constant} of view.planes){
      const {x,y,z,w}=clip.set(n.x,n.y,n.z,constant).applyMatrix4(m);
      if(w+12*(x*cane.getX(i)+y*cane.getY(i)+z*cane.getZ(i))>=0)continue;
      for(const p of [position,distant])for(let j=0;j<p.count;j++){
        const side=x*p.getX(j)+y*p.getY(j);
        if(w+z*p.getZ(j)+(flower?max(0,side)+max(0,z*.1):side)>=0)continue planes
      }
      return true
    }
    return false
  }
  const shadow=new T.OrthographicCamera(),second=camera.clone();
  function inspect(cam,cancel=false){
    const before=plants.map(g=>g.count),state=[];
    renderer.render=()=>{
      if(cancel)throw Error('cancel capture');
      view.setFromProjectionMatrix(lens.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
      for(const [k,g] of plants.entries()){
        const raw=source[k],live=streams(g),count=g.visible?g.count:0;
        state.push(count,...live.map(a=>a.version));
        if(cam===shadow)assert.equal(count,before[k]);
        let j=0;
        for(let i=0;i<before[k];i++){
          if(j===count||live[2].getW(j)!==raw[2].getW(i)){
            assert(outside(g,i,raw),'漏画花枝 '+i);
            continue
          }
          for(let t=0;t<3;t++){
            const a=raw[t],b=live[t],n=a.itemSize;
            assert.equal(a.normalized,b.normalized);
            for(let h=0;h<n;h++)assert.equal(a.array[n*i+h],b.array[n*j+h]);
          }
          j++
        }
        assert.equal(j,count,'花梗与花簇顺序错位')
      }
    };
    if(cancel)assert.throws(()=>draw(cam),/cancel capture/);
    else draw(cam);
    for(const [k,g] of plants.entries()){
      assert(g.visible);assert.equal(g.count,before[k]);
      streams(g).forEach((a,t)=>assert.equal(a,source[k][t]))
    }
    return state
  }
  for(const season of [0,2,3,1]){
    update(season,-397);
    camera.position.set(-397,8.4855,-448);camera.near=.18;
    camera.lookAt(-451.3,16.3225,-419.8);camera.fov=41.3;camera.aspect=16/9;
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    second.copy(camera);second.rotateY(1.37);second.aspect=9/16;
    second.updateProjectionMatrix();second.updateMatrixWorld();
    const a=inspect(camera);
    assert(a[0]>0&&a[0]<flowers.count*.6&&a[4]>0&&a[4]<leaves.count*.6);
    inspect(second,true);inspect(second);inspect(shadow);
    assert.deepEqual(inspect(camera),a,'换镜后主视图重复上传');
    update(season,-465);
    camera.position.x=-465;camera.lookAt(-402,8.1,-451);camera.updateMatrixWorld();
    inspect(camera)
  }
  console.log('彩虹桥北侧四季花簇与复叶',sizes,'冬季薄雪',cover.index.count/3,'个三角面');
}

// The photos place the lookout west of the naval school. Check the
// seated camera in the game, not just the approximate map anchor.
{
  const {benchSpots,ponds,inPoly,signs}=vm.runInContext('({benchSpots,ponds,inPoly,signs})',context);
  const stools=benchSpots.filter(({x,y,z})=>x>-305&&x<-296&&z>-253&&z<-230&&y-floorAt(x,z)>.22);
  assert.equal(stools.length,10,'口袋公园高脚椅位置变化');
  for(const {x,y,z,a} of stools){
    const seat=B.frame(x,z,a),eye=y+1.22;
    assert(seat.free(0,-.78,.3)||seat.free(.78,0,.3)||seat.free(-.78,0,.3),'不能接近 '+x);
    // A clear ray over the road and bank to a patch of the lake or river.
    let visible=false;
    for(let d=15;d<=69&&!visible;d++){
      const water=ponds.find(b=>inPoly(...seat.pt(0,d),b.p));
      if(!water)continue;
      visible=true;
      for(let t=.234;t<d;t+=.25){
        const h=eye+(water.y-eye)*(t-.234)/(d-.234);
        if(terrain(...seat.pt(0,t))>=h){visible=false;break}
      }
    }
    assert(visible,'高脚椅正前方的地形遮住水面 '+point([x,y,z]));
  }
  const flowers=signs.filter(s=>s.style==='magnolia');
  assert.equal(flowers.filter(s=>s.text==='玉兰').length,12,'木格栅正面或两侧的玉兰花纹缺失');
  assert.equal(flowers.filter(s=>s.text==='玉兰花枝').length,1);
  const sign=signs.find(s=>s.text==='玉兰大道');
  assert(sign&&sign.slope< -1,'铭牌未贴合斜面');
  assert.equal(haihanCrossing.length,1,'海涵楼过街标志缺失');
  assert.equal(markers.length,1);
  assert.equal(zebraPanels.length,18,'missing crossing panel');
  for(const {frame,y,z,h,d,band} of zebraPanels){
    const mast=masts.get(frame);
    assert(mast&&mast.bottom<=frame.g(mast.x,mast.z),'crossing mast hangs above the bank');
    assert(mast.band===band&&band===8,'mast and sign would disappear at different distances');
    assert(mast.z+mast.r<z-d/2,'mast passes through the painted face');
    assert.equal(mast.clamps.length,2);
    for(const rail of mast.clamps){
      assert(rail.y>y-h/2&&rail.y<y+h/2&&rail.y<mast.top,'rail misses mast or panel');
      assert(rail.z+rail.d/2<z-d/2,'rear channel visible through sign');
    }
  }
  const mast=haihanCrossing[0],marker=markers[0];
  // Verify the actual two sight lines. The plaque should face a walker
  // at the zebra and the crossing sign should face northbound traffic.
  const view=(f,x,z)=>((x-f.x)*sin(f.a)+(z-f.z)*cos(f.a))/hypot(x-f.x,z-f.z);
  const x=-296.11,z=-441.768;
  assert(view(sign,x,z)>.95&&view(mast,-301.48,-425.38)>.86,'斜碑或过街牌朝向错误');
  const dx=x-sign.x,dz=z-sign.z;
  const gap=abs((mast.x-sign.x)*dz-(mast.z-sign.z)*dx)/hypot(dx,dz);
  assert(gap>.88,'过街杆挡住玉兰大道题名');
  assert(!mast.free(0,0,.01)&&!marker.free(0,0,.01),'铭牌或立杆缺少实体');
  assert(braces.length>=16&&braces.length%4===0,'玉兰支撑数量不对');
  for(const [[u,y,v],[,h]] of braces){
    assert(abs(y-terrain(u,v)+.031)<.002&&h-y>1.25,'玉兰撑杆落点悬空');
  }
  assert.equal(lids.length,2);
  for(const lid of lids)for(const [u,y,v] of lid){
    assert(abs(y-floorAt(u,v)-.005)<.001,'检修盖偏离侧道铺装');
    assert(passable(u,v,.34),'检修盖挡住步道');
  }
}

// The continuous drain is separate from the high kerb at the gate.
// Hold every rib to the sloping terrain and preserve the full cycle lane.
{
  const {fifthGutter,world}=vm.runInContext('({fifthGutter,world})',context);
  const lane=world.roads.find(r=>r.id===544369563);
  const [[x,z],[u,v]]=lane.p.slice(2,4);
  const f=B.frame(x,z,atan2(u-x,v-z)),face=Builder.prototype.face;
  let ribs=0,slots=0,sills=0;
  Builder.prototype.face=function(p,c,m,...args){
    if(m==='metal'&&detail()===2){
      for(const [a,y,b] of p){
        assert(a>0&&a<.66,'格栅伸入车道');
        assert(abs(y-this.g(a,b)-.13)<.007,'格栅脱离地面');
      }
      ribs++;
    }
    if(m==='granite'){
      assert.equal(detail(),1);
      // Sample both seams and the diagonal across the sloping slab.
      for(const [i,j] of [[0,1],[3,2],[0,2]]){
        const [a,y,b]=p[i],[u,v,w]=p[j];
        for(let k=0;k<=8;k++){
          const t=k/8,x=a+t*(u-a),z=b+t*(w-b),h=y+t*(v-y)-this.g(x,z);
          assert(x>0&&x<=.275&&h>.010&&h<.018,'桥口花岗岩越出路缘或脱离坡面');
        }
      }
      sills++;
    }
    if(c==='#303536')slots++;
    return face.call(this,p,c,m,...args);
  };
  try{fifthGutter(B)}finally{Builder.prototype.face=face}
  assert.equal(detail(),0);
  assert.equal(slots,6);
  assert.equal(sills,19);
  assert(ribs>350&&ribs<500,'排水篦缺失或近景细节超预算');
  for(let i=0;i<=200;i++)for(let k of [-1,0,1])
    assert(f.free(k*(lane.w/2-.5),14+i*.09,.34),'五食堂东侧车道受阻');
}

let joints=0,bars=0,returns=0;
// Follow each handrail out to its final cap, including the long east wall.
// Checking the initial joint alone misses a loose panel farther down the bend.
const remaining=new Set(metal.filter(b=>b.w===.102&&abs(b.d-.102*.91)<1e-8));
const terminals=new Set(finials);
assert.equal(terminals.size,4,'四个折返段都需要封帽');
for(const d of [-1,1]){
  const near=metal.filter(({p})=>abs(p[2]-d*6.12)<.18);
  const run=(section,depth)=>near.filter(b=>b.w===section&&b.d===depth).sort((a,b)=>abs(a.p[0]-b.p[0])<1e-6?a.p[1]-b.p[1]:a.p[0]-b.p[0]);
  const top=run(.111,.099),middle=run(.064,.081),bottom=run(.087,.097);
  for(const chain of [top,middle,bottom]){
    assert.equal(chain.length,48,'纵向护栏跨度数量');
    for(const [i,b] of chain.entries()){
      assert.equal(b.band,8,'横杆未进入连续显示组 '+point(b.p));
      if(i>0)assert(dist(chain[i-1].q,b.p)<.02,'纵向横杆断开 '+point(b.p));
      joints++;
    }
  }
  for(const end of [top[0].p,top.at(-1).q]){
    assert(caps.some(cap=>dist(cap,end)<.045),'桥头缺封帽 '+point(end));
    let tip=end,pass=0;
    for(;;){
      const links=[...remaining].filter(b=>dist(tip,b.p)<.025);
      if(!links.length)break;
      assert.equal(links.length,1,'桥头折返段重复 '+point(tip));
      const link=links[0];
      assert.equal(link.band,8,'桥头折返段与桥身显示距离不同 '+point(tip));
      remaining.delete(link);
      tip=link.q;pass++;returns++;
    }
    assert(pass>=3,'桥头没有延伸至步道 '+point(end));
    const cap=[...terminals].find(v=>dist(v,tip)<.05);
    assert(cap,'桥头折返段未闭合 '+point(tip));
    terminals.delete(cap);
  }
  const posts=near.filter(b=>(b.w===.117||b.w===.173)&&b.q[1]-b.p[1]>1);
  assert.equal(posts.length,49,'缺少端部立柱');
  for(const post of posts){
    assert.equal(post.band,8,'立柱与扶手显示距离不同');
    assert(top.some(b=>dist(b.p,post.q)<.032||dist(b.q,post.q)<.032),'立柱与扶手分离');
  }
  const pickets=run(.029,.038);
  assert.equal(pickets.length,48*10*2,'弯杆数量不足');
  function gap(p,rail){
    const beam=rail.find(({p:a,q:b})=>p[0]>=a[0]&&p[0]<=b[0]);
    if(!beam)return Infinity;
    const {p:a,q:b}=beam,t=(p[0]-a[0])/(b[0]-a[0]);
    return dist(p,a.map((x,k)=>x+(b[k]-x)*t));
  }
  for(let i=0;i<pickets.length;i+=2){
    const a=pickets[i],b=pickets[i+1];
    assert(a.band===8&&b.band===8,'弯杆没有进入连续显示组');
    assert(dist(a.q,b.p)<.019,'弯杆折角脱开 '+point(a.q));
    assert(gap(a.p,bottom)<.026&&gap(b.q,middle)<.026,'弯杆两端没有接上横杆 '+point(a.p));
    bars++;
  }
}
assert.equal(terminals.size,0,'存在未连到桥头的封帽');
assert.equal(remaining.size,0,'存在未接桥头的折返栏杆');
for(const dir of [-1,1]){
  const run=branches.filter(([p])=>p[0]*dir>0).sort((a,b)=>a[0][2]-b[0][2]);
  assert.equal(run.length,12,'凉亭侧栏每边应有 12 跨');
  for(let i=0;i<run.length;i++){
    assert.equal(run[i][2],8,'湖心亭扶手须与立柱同时显示');
    if(i)assert(dist(run[i-1][1],run[i][0])<.002,'湖心亭扶手有断点')
  }
  const p=run.at(-1)[1];
  assert(cornerPosts.some(q=>dist(p,q)<.002),'湖心亭栏杆缺了角柱 '+point(p));
  assert(trackEnds.some(q=>dist(p,q)<.015),'木栈道和跑道没有接起来 '+point(p))
}
let trajectories=0,samples=0,maxStep=0;
const walk=(label,p,offset,{stride=.1,radius=.315,limit=.2}={})=>{
  let previous,peak=0;
  for(let i=1;i<p.length;i++){
    const [x,z]=p[i-1],[u,v]=p[i],dx=u-x,dz=v-z;
    const angle=atan2(-dz,dx),n=ceil(hypot(dx,dz)/stride);
    for(let j=0;j<=n;j++){
      const a=x+j*dx/n+sin(angle)*offset,b=z+j*dz/n+cos(angle)*offset;
      const y=floorAt(a,b,previous);
      assert(Number.isFinite(y)&&passable(a,b,radius,previous),label+' 受阻 '+point([a,b]));
      const delta=previous===undefined?0:abs(y-previous);
      assert(delta<limit,label+' 相邻步高 '+delta+' m '+point([a,b]));
      if(label==='桥下河岸')assert(y-terrain(a,b)<.276,'穿过桥下时跳到了桥上');
      if(label==='桥面'&&hypot(a-site.x,b-site.z)<7)assert(y-terrain(a,b)>4,'桥顶踏空');
      previous=y;
      peak=max(peak,delta);samples++;
    }
  }
  maxStep=max(maxStep,peak);trajectories++;
  return peak;
};
const bothWays=(label,path,offsets)=>{
  for(const d of offsets){
    walk(label,path,d);
    walk(label,[...path].reverse(),d);
  }
};
bothWays('桥面',site.coords([[-48,0],[48,0]]),[0,3.6,-3.6,4.72,-4.72,5.13,-5.13,5.46,-5.46]);
// Probe the granite joints at student walking width on both approaches.
for(const end of [-1,1])for(const side of [-1,1]){
  const points=site.coords([[42.6*end,5.1*side],[(end>0?44.52:45.88)*end,5.1*side]]);
  let peak=0;
  for(const offset of [-.44,0,.44])for(const path of [points,[...points].reverse()]){
    peak=max(peak,walk('桥头石材接缝',path,offset,{stride:.025,radius:.335,limit:.05}));
  }
  console.log('桥头',end>0?'东':'西',side>0?'南':'北','最大相邻高差',(peak*100).toFixed(2),'厘米');
}
const towpaths=groundPaint.filter(({p,type,w})=>w===3.55&&type==='path'&&
  p.some(([x,z])=>hypot(x-site.x,z-site.z)<15.08));
assert.equal(towpaths.length,2,'两岸应各有一条桥下步行道');
for(const {p} of towpaths)bothWays('桥下河岸',p,[0,.74,-.74]);
bothWays('白色步桥',white.coords([[-21.4,0],[39.58,0]]),[0,1.21,-1.21]);
// The gutter is 649 mm wide. A white stair cheek used to cross it and
// stick up through the asphalt, while the other end vanished under turf.
{
  const lane=B.data.roads.find(r=>r.id===544369563),[u,v]=lane.p.slice(2,4);
  const distance=vm.runInContext('segD2',context);
  for(const {a,b,w} of whiteRails)for(const [x,,z] of [a,b])
    assert(Math.sqrt(distance(...white.pt(x,z),u,v))>lane.w/2+.649+w/2,'白桥构件穿入排水沟');
  for(const side of [-1,1]){
    for(const mat of ['metal','lit']){
      const bars=whiteRails.filter(t=>t.a[2]*side>0&&t.m===mat&&(mat==='lit'||t.w===.079));
      assert(bars.length>=2&&bars.every(t=>t.band===8),'白桥西端栏杆或灯带缺段');
      for(let j=1;j<bars.length;j++)assert(dist(bars[j-1].b,bars[j].a)<.001,'白桥灯带或栏杆断开');
    }
    let falls=0,h=white.floor(-14,0);
    for(let i=0;i<=200;i++){
      const x=-14+i*.05,z=side*2.16,y=white.floor(x,z);
      assert(abs(y-white.floor(x,0))<.001&&y>white.g(x,z)+.012,'白桥台阶被坡地吞没');
      assert(!white.free(x,side*2.34,.05)&&h>=y&&h-y<.156,'白桥护栏缺碰撞或踏步异常');
      if(h-y>.01)falls++;
      h=y;
    }
    assert.equal(falls,14,'西端平台与桥面之间须有完整的 13 级踏步');
  }
}
// The hillside shoulder is higher than the river edge on each side.
// Keep every column of the paved apron above the grass and walk it both ways.
assert(northJoints.every(([,v])=>v<=-9.229),'伸缩缝或路缘石穿入北坡脚');
for(const d of [-1,1]){
  for(const edge of [-.071,.071])
    assert(northJoints.some(([u,v])=>hypot(u-1.18-2.1*d-edge,v+9.23)<.002),'北坡路缘石与栏脚脱开');
  const reach=d<0?9.23:11.92;
  for(let x=-.88;x<3.27;x+=.047){
    const clearance=white.floor(x,reach*d)-white.g(x,reach*d);
    assert(clearance>.006&&clearance<.012,'坡脚与河岸路面高差异常');
  }
  bothWays('白桥两侧河岸',white.coords([[1.18,0],[1.18,(reach+.71)*d]]),[-1.62,0,1.62]);
  for(const x of [-.76,1.18,3.12]){
    let y=white.floor(x,7*d);
    for(let s=7.05;s<reach;s+=.05){
      const h=white.floor(x,s*d);
      assert(h>white.g(x,s*d)+.006&&abs(h-y)<.015,'白桥坡脚穿地或行走面脱节');
      y=h;
    }
  }
}
for(const z of [-479.71,-585.68]){
  bothWays('红色木步桥',[[northRiverEdge(z-1.5,-1)-7.26,z-1.71],[northRiverEdge(z+1.5,1)+7.35,z+1.77]],[0,.74,-.74]);
}
for(const z of [-498.62,-520.8,-542.1,-563.84]){
  const dx=northRiverEdge(z+.5,-1)-northRiverEdge(z-.5,-1);
  const f=B.frame(northRiverEdge(z,-1)-2.048,z,atan2(1,-dx));
  bothWays('观景台',f.coords([[0,-6],[0,2.78]]),[0,-.345,.345]);
}
bothWays('荷塘',site.frame(48.728,32.38,.162).coords([[0,7],[0,-.65]]),[0,-.71,.71]);
bothWays('白桥北台阶',B.frame(-462,-374,.267).coords([[30.38,0],[30.38,-13.624]]),[0,-.772,.772]);
bothWays('东岸花岗石梯',[[-394.82,-446.74],[-391.55,-440.41],[-387.52,-432.61],[-389.1,-427.35],[-390,-422.3]],[0,-.774,.774]);
bothWays('西引坡',site.coords([[-47.2,10.716],[-42.52,10.716],[-39.04,10.716],[-31.63,15.21],
  [-25.05,20.87],[-20.447,24.71],[-14.98,27.17]]),[0,-.555,.555]);
bothWays('西山引道',[[-503.5,-410.5],[-501.5,-392.7],[-499.4,-382.3],[-485.8,-379.9]],[0,-.714,.714]);
const ring=groundPaint.find(({type,w})=>type==='path'&&w===3.561);
assert(ring&&ring.p.length>60,'找不到西岸环径');
bothWays('西岸环径',ring.p,[0,-.623,.623]);
bothWays('湖心亭入口',pavilion.coords([[0,22.52],[0,17],[0,12],[0,4.2],[0,1.8]]),[0,-.47,.47,-.93,.93]);
bothWays('跑道与亭口交叉处',pavilion.coords([[-4.14,22.66],[.5,22.39],[4.14,22.37]]),[0,-.94,.94]);
// Integrate real input in both directions at two frame rates. Start beyond
// each abutment and press forward continuously. No steering or flight.
const {walker,pressed,travelSteps,sprint}=vm.runInContext('({walker,pressed,travelSteps,sprint:v=>sprintLock=v})',context);
// The blue sign's plinth belongs in the planted strip. Follow three
// tracks at eye level on the adjoining pavement, and ride the near lane.
{
  const avenue=B.frame(-295.35,-437.75,-1.726);
  let approaches=0;
  for(const offset of [1.32,1.92,2.31,4.54])for(const direction of [-1,1]){
    const path=avenue.coords([[-5,offset],[41.872,offset]]);
    if(direction<0)path.reverse();
    walk('海涵楼前',path,0,{stride:.063,radius:.365,limit:.11});
    const [[x,z],[u,v]]=path,floor=floorAt(x,z);
    Object.assign(walker,{x,z,y:floor,floor,yaw:atan2(u-x,z-v),bike:offset>3,
      vy:0,vx:0,vz:0,speed:0,grounded:true,jump:0});
    pressed.clear();pressed.add('KeyW');sprint(false);
    for(let j=0;hypot(u-walker.x,v-walker.z)>.16;j++){
      assert(j<60*19,'海涵楼前步道或车道无法连续通过 '+[offset,direction]);
      travelSteps(1/60);
    }
    approaches++;
  }
  console.log('玉兰大道双向实走与骑行',approaches,'次，检修盖',lids.length,'块，斜撑',braces.length,'根');
}
const rides=[];
const speeds=vm.runInContext('ridingSpeed',context);
const grade=(side)=>{
  const road=Array.from({length:432},(_,i)=>{
    const [x,z]=site.pt(-side*i*.1,0);
    return floorAt(x,z);
  });
  const scale=(a,b)=>(road[a]-road[b])*100/5;
  const peak=max(...road.slice(50).map((_,i)=>scale(i,i+50)));
  const [x,z]=site.pt(-side*24,0),floor=floorAt(x,z);
  const yaw=Math.PI*.5-site.a+(side<0?Math.PI:0);
  const up=speeds({x,z,floor,yaw},false),down=speeds({x,z,floor,yaw:yaw+Math.PI},false);
  assert(up<down,'上坡骑车时未应用桥面阻力');
  return {peak,up,down};
};
const west=grade(1),east=grade(-1);
function travel(direction,offset,bike,run,hz){
  const start=-47*direction,[x,z]=site.pt(start,offset),floor=floorAt(x,z);
  const yaw=Math.PI*.5-site.a+(direction<0?Math.PI:0);
  Object.assign(walker,{x,z,y:floor,floor,yaw,bike,vy:0,vx:0,vz:0,speed:0,grounded:true,jump:0});
  pressed.clear();pressed.add('KeyW');sprint(run);
  let progress=-47,tick=0,peak=-Infinity,rise=0;
  for(;tick<hz*30&&progress<47;tick++){
    const y=walker.floor;
    travelSteps(1/hz);
    const [s,h,u]=local([walker.x,walker.floor,walker.z]);
    assert(abs(u-offset)<.031,'驾驶线路受到侧向阻挡 '+point([s,h,u]));
    assert(h>floor-1.16,'从桥上掉落 '+point([s,h,u]));
    if(h>y)rise+=h-y;
    peak=max(peak,h);
    progress=direction*s;
  }
  assert(progress>=47&&peak>9.38&&rise>1.47,'未能越过桥顶');
  return tick/hz;
}
for(const hz of [24,60])for(const d of [-1,1]){
  for(const run of [false,true])for(const offset of [d*2.08,d*3.56])
    rides.push(travel(d,offset,true,run,hz));
  for(const offset of [5.13,-5.13])travel(d,offset,false,false,hz);
}
console.log('彩虹桥与滨河通行检查通过');
console.log('横杆 '+joints+' 跨，弯杆 '+bars+' 根，桥头折返栏杆 '+returns+' 跨，四个桥头已闭合');
console.log(trajectories+' 条路线，'+samples+' 个采样点，相邻最大高差 '+maxStep.toFixed(3)+' 米');
console.log('94 米双向实走 8 次，骑车 '+rides.length+' 次，用时 '+
            Math.min(...rides).toFixed(2)+' 至 '+Math.max(...rides).toFixed(2)+' 秒');
console.log('桥面 5 米最大平均纵坡，西端 '+west.peak.toFixed(2)+'%，东端 '+east.peak.toFixed(2)+'%');
console.log('距桥心 24 米的上坡／下坡速度，西端 '+west.up.toFixed(2)+'／'+west.down.toFixed(2)+
            '，东端 '+east.up.toFixed(2)+'／'+east.down.toFixed(2)+' 米每秒');

// Follow both outer edges of the actual paving polygon. The road curves
// across the zebra crossing, so a straight chord cuts through lamp posts.
const approach=groundPaint.find(({p,w})=>{
  if(w||p.length<50)return false;
  const [x,z]=p[0],[u,v]=p.at(-1);
  return hypot((x+u)/2+418.52,(z+v)/2+433.94)<.01&&hypot(u-x,v-z)>11;
});
assert(approach,'彩虹桥东侧步道缺失');
const startSamples=samples,crossing=[0,0],probe={stride:.085,radius:.335,limit:.1};
for(const side of [0,1])for(const offset of [0,-.22,.22,-.44,.44]){
  const points=[];
  // 2.10 m per pair of vertices. Bracket the 20–48 m approach on both ends.
  for(let i=9;i<=23;i++){
    const p=approach.p[i],q=approach.p.at(-1-i),[x,z]=side?q:p,[u,v]=side?p:q;
    const f=(2.11-.833-offset)/hypot(u-x,v-z);
    points.push([x+f*(u-x),z+f*(v-z)]);
  }
  for(const route of [points,[...points].reverse()]){
    const peak=walk('东侧过街口',route,0,probe);
    crossing[side]=max(crossing[side],peak);
  }
}
console.log('彩虹桥东侧过街口双向检查通过，'+(samples-startSamples)+' 点，步长上限 8.5 厘米，北／南最大相邻高差 '+
            crossing.map(d=>(d*100).toFixed(2)).join('／')+' 厘米');

// OSM's two lower carriageways connect to the old approach junctions.
// The surface roundabout above them is a separate walkable level.
const {buildWest,boyuanIsland,world,tube}=vm.runInContext('({buildWest,boyuanIsland,world,tube:boyuanTube})',context);
buildWest(B);
const counts=[trajectories,samples],island=boyuanIsland;
for(const [id,start,end] of [
  [176050688,[-724.7,-174.7],[-640.4,-477.6]],
  [1138698258,[-654.3,-479.5],[-736.3,-177.4]]]){
  const rd=world.roads.find(r=>r.id===id),road=rd.p;
  const same=(a,b)=>hypot(a[0]-b[0],a[1]-b[1])<.001;
  assert(rd.below&&same(road[0],start)&&same(road.at(-1),end),'博远路下穿道路图层或端点变化');
  bothWays('博远路 '+id,road,[0,-2.85,2.85]);
}
const {north,south,start,end,pt,grade:bottom}=tube;
assert.equal(south-north,310);
assert.equal(end-start,640);
for(const side of [-1,1])for(const lane of [2.053,3.05,6.53,10.01,11.42,12.163]){
  const d=side*lane;
  const guide=Array.from({length:321},(_,i)=>pt(start+2*i,d));
  bothWays('大工地道桥 '+d,guide,[0]);
}
let minGap=Infinity;
for(let s=north+.78;s<south-.78;s+=.19){
  for(const d of [-12.11,-6.53,0,6.53,12.11]){
    const p=pt(s,d),low=floorAt(...p,bottom(s)),high=floorAt(...p);
    minGap=Math.min(minGap,high-low);
    assert(tube.inside(...p,low)&&!tube.inside(...p,high),'上下层判定错误 '+point(p));
    assert(abs(low-tube.floor(s,d))<1e-6&&high-low>6,'地道净空不足 '+point(p));
    assert.equal(passable(...p,.32,low),d!==0,'中央隔离墙碰撞错误 '+point(p));
  }
}
for(const [s,inside] of [[north,1],[south,-1]]){
  for(const d of [-11.7,-7,0,7,11.7]){
    const rim=pt(s+inside*.13,d);
    assert(!passable(...rim,.33,terrain(...rim)),'上层可越过洞口护墙');
  }
  assert(!passable(...pt(s-inside,0),.32,bottom(s)),'导流岛尖端可穿透');
  assert(passable(...pt(s-2*inside,0),.32,bottom(s)),'导流岛前道路受阻');
  for(const side of [-1,1])for(const delta of [-10,-1,.25,10]){
    const p=pt(s+delta,12.54*side);
    assert(!passable(...p,.32,bottom(s)),'引道或正洞侧墙可穿透');
  }
}
// Drive the actual input integrator around the shallow bend. Aim two
// metres ahead and let the normal movement and tyre tests resolve it.
for(const hz of [24,60])for(const direction of [-1,1])for(const bike of [false,true]){
  const d=-direction*(bike?6.53:12.11);
  let s=direction>0?start:end;
  const [x,z]=pt(s,d),floor=floorAt(x,z);
  Object.assign(walker,{x,z,floor,y:floor,bike,vy:0,vx:0,vz:0,speed:0,grounded:true,jump:0});
  pressed.clear();pressed.add('KeyW');
  for(let tick=0;tick<160*hz;tick++){
    const [u,v]=pt(s+direction*2,d);
    walker.yaw=atan2(u-walker.x,walker.z-v);
    travelSteps(1/hz);
    s=tube.station(walker.x,walker.z);
    const across=tube.across(walker.x,walker.z,s);
    assert(abs(across-d)<.11&&abs(walker.floor-tube.floor(s,across))<.01,'下穿途中偏离路面 '+point([s,across,walker.floor]));
    if(direction>0?s>=end:s<=start)break;
  }
  assert(direction>0?s>=end:s<=start,'下穿实走中断 '+s);
}
pressed.clear();
// An orbiting camera may enter the tunnel before the rider crosses
// its threshold. Exercise the real camera and both portal directions.
const walkingView=vm.runInContext('walkingView',context);
let cameraPose,angles=0;
Object.assign(context,{
  studentDyes:{height:[165]},reduceMotion:()=>true,fovBase:62,
  gaze:(x,y,z)=>{cameraPose=[x,y,z]},
});
context.profile.orbitDistance=1.5;
for(const s of [north-.7,north+.7,117,south-.7,south+.7]){
  const [x,z]=pt(s,6.53),floor=floorAt(x,z,bottom(s));
  for(const direction of [-1,1])for(const pitch of [-1.31,-.48,.12]){
    const [u,v]=pt(s+direction,6.53);
    Object.assign(walker,{x,z,y:floor,floor,bike:true,third:true,pitch,yaw:atan2(u-x,z-v)});
    assert(walkingView(),'地道内第三人称意外退回第一人称');
    const [X,Y,Z]=cameraPose,a=tube.station(X,Z);
    if(a>=north&&a<=south)assert(Y<bottom(a)+4.86,'第三人称越过灯带 '+point(cameraPose));
    angles++;
  }
}
console.log('地道两端和洞中第三人称镜头 '+angles+' 次通过');
console.log('大工地道桥 640 米双向实走与骑行 8 次，盖板最小地面高差 '+minGap.toFixed(2)+' 米');
for(const r of [20.41,22.11,24.63,26.51,28.12,30.89,32.904]){
  const points=Array.from({length:301},(_,i)=>[island.x+r*cos(i*Math.PI/150),island.z+r*sin(i*Math.PI/150)]);
  bothWays('博远路环岛 '+r,points,[0]);
}
console.log('博远路双向与环岛检查通过，'+(trajectories-counts[0])+' 条路线，'+(samples-counts[1])+' 个采样点');
