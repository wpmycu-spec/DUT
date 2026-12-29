// node tests/library_walks.cjs
// Check both approaches to each reading room using the game's stair surfaces.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const env={
  window:{scheduler:{yield:async()=>{}}},performance,
  THREE:require(path.join(root,'assets/three.min.js')),
  WORLD:JSON.parse(fs.readFileSync(path.join(root,'assets/world.json'),'utf8')),
  atob:s=>Buffer.from(s,'base64').toString('latin1'),
  profile:{walked:0,cycled:0,pace:4.9},elapsed:0,indoor:'',guards:[],
  navigator:{maxTouchPoints:0},matchMedia:()=>({matches:false})
};
const src=['core','grading','arrival','maincourt','libraries','mobility','cycling','player','activities','map']
  .map(name=>fs.readFileSync(path.join(root,'src',name+'.js'),'utf8')).join('\n');
const {walker,pressed,floorAt,passable,travelSteps,interacts,benchSpots,south,north,east,west,walkPath,canWalkSegment,seat}=vm.compileFunction(src+`
  fitStreetGrades();indexCampusRoads();
  buildMainCourt(B);buildLibraries(B);
  const south=B.frame(4,234,0,B.g(4,234)),north=south.frame(0,-66.38,PI);
  const east=B.frame(-925,-470,1.345,B.g(-925,-470)),west=east.frame(0,-51.174,PI);
  startActivity=m=>{mode=m};
  return {walker,pressed,floorAt,passable,travelSteps,interacts,benchSpots,south,north,east,west,walkPath,canWalkSegment,
    seat:b=>{takeSeat(b);const s=mode.spot;mode=null;return s}};
`,Object.keys(env))(...Object.values(env));
const routes=[];
function add(door,frame,points,ascending=true){
  const entry=interacts.find(p=>p.label===door);
  const path=points.map(([u,v])=>frame.pt(u,v));
  if(door){
    assert(entry,'missing '+door);
    const [x,z]=path[path.length-1];
    assert(Math.hypot(entry.x-x,entry.z-z)<entry.r,'failed to reach '+door);
    assert(Math.abs(floorAt(x,z)-floorAt(entry.x,entry.z))<.085,'wrong landing '+door);
  }
  routes.push({door,path,ascending})
}
// BC03: six podium risers, eleven curved steps and seventeen straight
// steps. Check the collision surface independently of the decorative lips.
const rises=[];
let previous=south.floor(0,14);
for(let j=1;j<=300;j++){
  const h=south.floor(0,14-j*.05);
  if(Math.abs(h-previous)>.01)rises.push(Math.round((h-previous)*1000));
  previous=h;
}
assert.deepEqual(rises,[...Array(6).fill(150),...Array(11).fill(158),...Array(17).fill(129)]);
add('',south,[[-2.71,-1.25],[2.71,-1.25]]);
for(const s of [-1,1]){
  // Follow each coping, turn across the mat and enter at the centre.
  add('伯川图书馆 · 南门',south,[[s*2.71,14],[s*2.71,-.94],[0,-.94]]);
  for(const a of [-.56,0,.56]){
    const x=s*(7.728+.526*a),z=-35.47+a;
    add('伯川图书馆 · 北门',north,[[s*(1.44+a*1.43),5],[s*(1.44+a*1.43),z],
      [x,z],[x,-39.631],[s*1.281,-39.631],[s*1.281,-40.24]]);
    add('伯川图书馆 · 南门',south,[[s*(1.6+1.6*a),23],[s*(1.6+1.6*a),-.94]]);
    const edge=s*(5.968+a*1.3);
    add('令希图书馆 · 东门',east,[[edge,48.92],[edge,26],[s*(1.125+a),11.3],[s*(1.125+a),-2.72]]);
    add('令希图书馆 · 西门',west,[[s*(1.37+a*2.25),17],[s*(1.37+a*2.25),2.021]]);
  }
  for(const x of [19.6,23.27,28.66]){
    add('令希图书馆 · 东门',east,[[s*x,48.38],[s*x,22.87],[s*5.48,22.87],[s*1.12,12],[s*1.12,-2.72]]);
  }
  for(const z of [13.55,22.87,32.437]){
    add('令希图书馆 · 东门',east,[[s*42.4,z],[s*7.63,z],[s*7.63,13.55],[s*2,9.15],[s*2,-2.72]]);
  }
  add('',south,[[s*12.72,11],[s*12.72,5.75],[s*10.47,5.75]],false);
}
assert(!east.free(0,28.186,.28),'walk through book');
assert(!south.free(10.965,4.666,.28),'walk through bin');
assert(!north.free(0,-36.84,.28),'walk through stone inscription');
for(const s of [-1,1]){
  for(const x of [4.58,6.873,9.164])assert(!south.free(s*x,-.05,.28),'walk through stone fin');
  for(const [x,z] of [[4.062,-28.752],[6.302,-29.349]])assert(!north.free(x*s,z,.28),'walk through display');
}
const spots=benchSpots.filter(({x,z})=>Math.abs(Math.abs(x-4)-9.961)<.05&&z>193&&z<202);
assert.equal(spots.length,8);
for(const bench of spots){
  const b=seat(bench);
  assert(Math.abs(floorAt(b.x,b.z)-b.y)<.01,'feet below floor');
  for(const d of [.612,1.19,2.22]){
    const x=b.x+d*Math.sin(b.yaw),z=b.z+d*Math.cos(b.yaw);
    assert(passable(x,z,.313)&&Math.abs(floorAt(x,z)-b.y)<.02,'bench approach blocked '+[x,z,d]);
  }
  for(let i=-29;i<=29;i++){
    const a=b.yaw+i*.05,x=b.x+2.22*Math.sin(a),z=b.z+2.22*Math.cos(a);
    assert(passable(x,z,.172)&&floorAt(x,z)<b.y+.22,'orbital camera blocked '+[i,x,z]);
  }
  const x=bench.x+.807*Math.sin(bench.a),z=bench.z;
  routes.push({door:'',path:[[x,z],[x+1.32*Math.sin(bench.a),z]],ascending:false});
}
let walks=0,samples=0,peak=0,distance=0;
for(const {door,path,ascending} of routes){
  for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[u,v]=path[i],N=Math.max(1,Math.ceil(Math.hypot(u-x,v-z)/.081));
    let y=floorAt(x,z);
    for(let j=0;j<=N;j++){
      const a=x+j*(u-x)/N,c=z+j*(v-z)/N,h=floorAt(a,c,y);
      assert(passable(a,c,.33,y),door+' blocked '+[a,c]);
      assert((!ascending||h>=y-.008)&&Math.abs(h-y)<.218,door+' floor '+[a,c,h-y]);
      y=h;samples++
    }
  }
  for(const hz of [30,60])for(const reverse of [false,true]){
    const [start,...remaining]=reverse?path.slice().reverse():path;
    const [x,z]=start,floor=floorAt(x,z);
    Object.assign(walker,{x,z,y:floor,floor,vx:0,vz:0,vy:0,jump:0,bike:false,fly:false,grounded:true});
    pressed.clear();pressed.add('KeyW');
    for(const [u,v] of remaining){
      let frames=0;
      while(Math.hypot(walker.x-u,walker.z-v)>.196){
        const {x,z,floor:h}=walker;
        walker.yaw=Math.atan2(u-x,z-v);
        travelSteps(1/hz);
        distance+=Math.hypot(walker.x-x,walker.z-z);
        peak=Math.max(peak,Math.abs(walker.floor-h));
        assert(++frames<25*hz,door+' stuck at '+[walker.x,walker.z]);
      }
    }
    walks++;
  }
}
assert(peak<.287,'skipped tread');
console.log('PASS',walks,'library walks,',distance.toFixed(1),'metres,',samples,'samples,',spots.length,'seats, peak step',peak.toFixed(3));

// Check the in-game navigator independently of the hand-picked walking lines.
async function verifyNavigator(){
  for(const [frame,x,z,entry] of [
    [north,1,6,'伯川图书馆 · 北门'],[south,1,24,'伯川图书馆 · 南门'],
    [east,6,49,'令希图书馆 · 东门'],[west,1,17,'令希图书馆 · 西门']
  ]){
    const [u,v]=frame.pt(x,z),door=interacts.find(i=>i.label===entry);
    for(const reverse of [false,true]){
      let from={x:u,z:v,floor:floorAt(u,v)},to={x:door.x,z:door.z,floor:floorAt(door.x,door.z)};
      if(reverse)[from,to]=[to,from];
      const list=await walkPath(from,to,0);
      assert(list?.length,'no navigation path '+entry);
      let last=from,y=from.floor;
      for(const pos of list){
        y=canWalkSegment(last.x,last.z,y,pos.x,pos.z);
        assert(Number.isFinite(y),entry+' invalid segment '+[pos.x,pos.z]);
        last=pos;
      }
      assert(Math.hypot(to.x-last.x,to.z-last.z)<.01,'path ended early '+entry);
    }
  }
  console.log('PASS library navigation, four entrances in both directions');
}
verifyNavigator().catch(e=>{console.error(e);process.exitCode=1});
