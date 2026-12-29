// node tests/mingde_fronts.cjs
// A close inspection of the two public approaches on Mingde Road.
// Cast through the real mesh and walk the same risers used by the game.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const T=require('../assets/three.min.js'),env={
  THREE:T,WORLD:JSON.parse(read('assets/world.json')),atob:b=>Buffer.from(b,'base64').toString('latin1'),
  profile:{walked:0,cycled:0,pace:4.9},elapsed:0,indoor:'',guards:[],
  navigator:{maxTouchPoints:0},matchMedia:()=>({matches:false})
};
const scripts=['core','grading','terraces','west','maincourt','arrival','streets','shilin','lake','quad','east',
  'extra','blocks','academic','content','mobility','cycling','player'];
const game=Function(...Object.keys(env),scripts.map(n=>read('src/'+n+'.js')).join('\n')+`
  const solidMat=new T.MeshBasicMaterial();
  fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
  buildExtra(B);buildShilin(B);buildQuadrangle(B);genericCampus(B);buildAcademic(B);
  return {B,world,walker,pressed,passable,floorAt,travelSteps,interacts,forcedLOD,MM,batches,triBatches};
`)(...Object.values(env));
const {B,world,walker,pressed,passable,floorAt,travelSteps,MM}=game;
assert.equal(game.forcedLOD,0,'建筑细节不应改变相邻街景的显示距离');
const solid=new T.MeshBasicMaterial({side:T.DoubleSide});
function surfaces(key){
  const objects=[];
  for(const lod of [0,1,2,8]){
    const batch=game.triBatches.get(key+'/'+lod);
    if(batch)objects.push(new T.Mesh(batch.geometry(),solid));
    const group=game.batches.get(key+'/b/'+lod);
    if(!group)continue;
    const boxes=new T.InstancedMesh(new T.BoxGeometry(),solid,group.count);
    boxes.instanceMatrix.array.set(group.m);
    boxes.userData.finish=group.a;
    objects.push(boxes);
  }
  return (f,x,y,z,dx,dy,dz,max)=>{
    const origin=new T.Vector3(...f.wp([x,y,z]));
    const dir=new T.Vector3(f.c*dx+f.s*dz,dy,f.c*dz-f.s*dx).normalize();
    const ray=new T.Raycaster(origin,dir,0,max);
    const h=ray.intersectObjects(objects,false)[0];
    if(!h)return;
    const finish=h.object.isInstancedMesh?h.object.userData.finish[h.instanceId*4+3]:
      h.object.geometry.attributes.finish.array[h.face.a*4+3];
    return {finish,d:h.distance};
  };
}
let peak=0,runs=0;
function walk(name,f,points){
  for(const hz of [30,60])for(const way of [points,points.slice().reverse()]){
    const [[x,z],...rest]=f.coords(way),floor=floorAt(x,z);
    assert(passable(x,z),name+' 入口受阻');
    Object.assign(walker,{x,z,floor,y:floor,vx:0,vz:0,vy:0,jump:0,bike:false,fly:false,grounded:true});
    pressed.clear();pressed.add('KeyW');
    for(const [u,v] of rest){
      const distance=()=>Math.hypot(u-walker.x,v-walker.z);
      let remaining=Math.ceil((distance()/env.profile.pace+1)*hz);
      while(distance()>.16){
        const y=walker.floor;
        walker.yaw=Math.atan2(u-walker.x,walker.z-v);
        travelSteps(1/hz);
        const dh=Math.abs(walker.floor-y);
        peak=Math.max(peak,dh);
        assert(dh<.181,name+' 跨级 '+dh);
        assert(--remaining>0,name+' 受阻于 '+[walker.x,walker.z]);
      }
    }
    runs++;
  }
}
const plan=id=>world.buildings.find(b=>b.id===id).p;
function west(a,b,raise){
  const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
  return B.frame(x,z,-Math.atan2(b[1]-a[1],b[0]-a[0]),B.g(x,z)+raise);
}
const p=plan(1381605738),museum=west(p[15],p[14],.825);
const cast=surfaces('2x0');
const hit=(x,y,z=1.2)=>cast(museum,x,y,z,0,0,-1,z+.01);
for(const s of [-1,1]){
  for(const j of [-1,0,1]){
    const x=j*2.312+s*.543;
    for(let i=0;i<4;i++){
      const y=.484+.717*i;
      const pane=hit(x,y),stile=hit(x+s*.422,y);
      assert.equal(pane?.finish,MM.glass,'校史馆门扇玻璃丢失');
      assert.equal(stile?.finish,MM.wood);
      assert(pane.d-stile.d>.045,'木门玻璃没有退入边框');
    }
  }
  for(let j=0;j<6;j++){
    const y=9.05+(j-2.5)*9.56/6;
    assert.equal(hit(s*.433,y)?.finish,MM.metal,'楼梯窗横棂缺失');
    assert.equal(hit(s*.433,y+.36)?.finish,MM.glass,'窗棂封住采光窗');
    assert.equal(hit(s*(1.258*6.89/4+.234),y+.32)?.finish,j?MM.metal:MM.glass,'外列回纹错位');
  }
  assert(!museum.free(s*9.51,6.82),'可穿过立体字底座');
  assert(!museum.free(s*7.057,5.68),'可穿过挡墙');
  walk('沿字台横穿门前步道',museum,[[s*14,7.93],[0,7.93]]);
  walk('斜穿下段石阶至前门',museum,[[s*6.32,7.85],[s*4,4.78],[0,2.19]]);
  walk('两侧上行',museum,[[s*4.65,8.2],[s*4.65,2.34],[0,2.19]]);
}
for(let i=0;i<=40;i++){
  const x=(i-20)*.255;
  assert(Math.abs(museum.floor(x,4.22)-museum.floor(x,5.24))<.001,'休息平台不连续');
  let changes=0,prev=museum.floor(x,2.21);
  for(let k=1;k<=253;k++){
    const y=museum.floor(x,2.21+k*.02);
    assert(y<=prev+.001&&prev-y<=.166,'斜坡上的踏步过高或反坡');
    if(prev-y>.032)changes++;
    prev=y;
  }
  assert.equal(changes,11,'上下两段台阶应有 5 级和 6 级');
}
console.log('明德路校史馆 | 24 格门扇玻璃、6 排回纹、41 条纵向剖面，实走',runs,'次，最大高差',peak.toFixed(3),'米');
