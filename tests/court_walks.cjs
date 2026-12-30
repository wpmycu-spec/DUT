// node tests/court_walks.cjs
// Three local builders with the game's real travel integrator and collision
// surfaces. Other districts, WebGL and dynamic road traffic are not loaded.
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const env={
  THREE:require(path.join(root,'assets/three.min.js')),
  WORLD:JSON.parse(read('assets/world.json')),
  atob:value=>Buffer.from(value,'base64').toString('latin1'),
  profile:{walked:0,cycled:0,pace:4.9},elapsed:0,indoor:'',guards:[],
  navigator:{maxTouchPoints:0},matchMedia:()=>({matches:false})
};
const src=['core','grading','arrival','maincourt','fountains','libraries','southroad','mobility','cycling','player']
  .map(name=>read('src/'+name+'.js')).join('\n');
const game=vm.compileFunction(src+`
  fitStreetGrades();
  indexCampusRoads();
  buildMainCourt(B);
  buildLibraries(B);
  buildSouthRoad(B);
  return {walker,pressed,passable,floorAt,travelSteps,interacts,ponds,inPoly};
`,Object.keys(env))(...Object.values(env));

// Include oblique approaches as well as the exact map spawn and the
// two lips of the stair fan. Neither teleports nor jumps are used in a run.
function routes(){
  const result=[];
  const add=(name,points,rise=0)=>result.push({name,points,rise});
  const garden=(x,z)=>[-5.38+Math.cos(.0431)*x-Math.sin(.0431)*z,100.75+Math.sin(.0431)*x+Math.cos(.0431)*z];
  for(const d of [-8,-4,0,4,8]){
    // DL-GX-121: about 37 cm from z=69 to the foot of seven 17 cm steps.
    add('主楼 '+d,[[-4.05+d,69],[-1.86+d,20.542]],1.19+.37);
  }
  for(const d of [-2.694,-1.653,0,1.653,2.694]){
    add('伯川南阶 '+d,[[4+d,254],[4+d,233.06]],4.831);
  }
  for(const s of [-1,1]){
    add('主楼外侧 '+s,[garden(s*21.88,-26.82),garden(s*21.88,-66.67),
      garden(s*8,-66.67),[-1.86+s*8,20.52]],1.19+(s<0?.43:.47));
    add('伯川纪念台 '+s,[[4+s*4.1,273.6],[4+s*2.882,267.381],[4,260.61],[4,233.06]],4.831);
    const arc=Array.from({length:17},(_,i)=>{
      const a=.073+i*.076;
      return [4+s*32.385*Math.cos(a),237.45+25.39*Math.sin(a)];
    });
    add('伯川弧道 '+s,[...arc,[4+s*6,261.46],[4,257.6],[4,233.06]],4.831);
    add('水杉路北 '+s,[[54.54+s*7.385,260.19],[55.36+s*7.385,299.83]]);
    add('水杉路南 '+s,[[77.76+s*4.25,341.09-s*6.075],[137.46+s*4.25,382.90-s*6.075]]);
  }
  return result;
}

const {walker,pressed,floorAt,passable,travelSteps,interacts}=game;
// The walkable granite apron and the separate music fountain are
// different surfaces. Walking alone cannot detect a decorative water mesh.
const hasWater=(x,z,r=0)=>game.ponds.some(s=>game.inPoly(x,z,s.p,r));
assert(!hasWater(4,268.142,5.9),'伯川纪念台石铺被水面覆盖');
assert(hasWater(97.4,218.6),'音乐喷泉水面缺失');
const door=interacts.find(p=>p.id==='read'&&p.label.includes('南门'));
assert(door&&passable(door.x,door.z),'伯川南门不可用');
// Scan the actual fan across its full central walking width. A missing
// landing or a doubled collision strip shows up as a drop or a skipped riser.
for(let i=-8;i<=8;i++){
  const x=4+i*.345;
  let count=0,h=floorAt(x,254);
  for(let z=254;z>=233.06;z-=.081){
    const next=floorAt(x,z,h);
    assert(passable(x,z,.335,h),'伯川南门有横向障碍');
    assert(next-h>=-.001&&next-h<=.159,'伯川扇形台阶高差超限');
    if(next-h>.1)count++;
    h=next;
  }
  assert.equal(count,34,'伯川台阶数量异常');
}
let runs=0,distance=0,maxChange=0;
for(const {name,points,rise} of routes())for(const hz of [30,60])for(const dir of [1,-1]){
  const route=dir===1?points:points.slice().reverse();
  const [x,z]=route[0],floor=floorAt(x,z);
  assert(passable(x,z,.32),name+' 起点受阻');
  Object.assign(walker,{x,z,y:floor,floor,vx:0,vz:0,vy:0,jump:0,bike:false,fly:false,grounded:true});
  pressed.clear();
  pressed.add('KeyW');
  let frames=0;
  for(const [toX,toZ] of route.slice(1)){
    while(Math.hypot(toX-walker.x,toZ-walker.z)>.215){
      const {x:a,z:b,floor:h}=walker;
      walker.yaw=Math.atan2(toX-a,b-toZ);
      travelSteps(1/hz);
      distance+=Math.hypot(walker.x-a,walker.z-b);
      maxChange=Math.max(maxChange,Math.abs(walker.floor-h));
      assert(++frames<35*hz,name+' 受阻于 '+a.toFixed(2)+', '+b.toFixed(2));
    }
  }
  if(rise)assert(Math.abs(walker.floor-floor-dir*rise)<.065,name+' 高差异常');
  if(dir===1&&name.startsWith('伯川')){
    assert(Math.hypot(walker.x-door.x,walker.z-door.z)<door.r,name+' 未抵达南门');
  }
  runs++;
}
assert(maxChange<.288,'路线存在跨级');
console.log(runs+' 次步行，累计 '+distance.toFixed(1)+' 米，最大帧间地板高差 '+maxChange.toFixed(3)+' 米。');

// Verify Bochuan west side -> southwest corner (3.731 m southbound path) -> South Gate direction.
{
  const f=new (function(){
    const c=Math.cos(-.053),s=Math.sin(-.053);
    this.pt=(x,z)=>[-52.395+c*x+s*z,185.299-s*x+c*z];
  })();
  const swPath=[[7.313,18.57],[14.698,30.438],[19.436,40.943],[21.447,51.381]].map(p=>f.pt(...p));
  // Check full walkable width of the 3.731 m southwest path so no tree trunk overlaps it.
  for(let i=1;i<swPath.length;i++){
    const [x0,z0]=swPath[i-1],[x1,z1]=swPath[i],len=Math.hypot(x1-x0,z1-z0);
    const nx=-(z1-z0)/len,nz=(x1-x0)/len;
    for(let s=0;s<=len;s+=.4)for(const off of [-1.45,0,1.45]){
      const x=x0+(x1-x0)*(s/len)+nx*off,z=z0+(z1-z0)*(s/len)+nz*off;
      assert(passable(x,z,.32),'伯川西南角小路受阻 '+x.toFixed(2)+', '+z.toFixed(2));
    }
  }
  const westArc=Array.from({length:17},(_,i)=>{
    const a=.073+i*.076;
    return [4-32.385*Math.cos(a),237.45+25.39*Math.sin(a)];
  });
  const swToSouth=[
    f.pt(-11.224,-2.379),f.pt(-8.977,7.121),f.pt(-3.435,17.067),
    ...swPath,...westArc,[.63,262.61],[.8,266.25],[13.05,270.12],[23.98,283.58]
  ];
  let swRuns=0;
  for(const hz of [30,60])for(const dir of [1,-1]){
    const route=dir===1?swToSouth:swToSouth.slice().reverse();
    const [x,z]=route[0],floor=floorAt(x,z);
    assert(passable(x,z,.32),'伯川西南角路线起点受阻');
    Object.assign(walker,{x,z,y:floor,floor,vx:0,vz:0,vy:0,jump:0,bike:false,fly:false,grounded:true});
    pressed.clear();pressed.add('KeyW');
    let frames=0;
    for(const [toX,toZ] of route.slice(1)){
      while(Math.hypot(toX-walker.x,toZ-walker.z)>.25){
        const {x:a,z:b,floor:h}=walker;
        walker.yaw=Math.atan2(toX-a,b-toZ);
        travelSteps(1/hz);
        assert(Math.abs(walker.floor-h)<.288,'伯川西南角路线存在跨级');
        assert(++frames<45*hz,'伯川西南角路线受阻于 '+a.toFixed(2)+', '+b.toFixed(2));
      }
    }
    swRuns++;
  }
  console.log('伯川西侧经西南角通往南门方向双向校验通过（'+swRuns+' 次实走）。');
}
