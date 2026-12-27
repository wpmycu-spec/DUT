// Run node tests/bridge_walk.cjs. Exercise the two layers of the former
// Dagong pedestrian bridge and the south gate of the west track.
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const vm=require('node:vm');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'));
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const source=['core','grading','cycling','streets','sports','west'].map(k=>read('src/'+k+'.js')).join('\n');
const init=vm.compileFunction(source+`
 fitStreetGrades();
 adjustWestTerrain();
 dagongBridge(B);
 const rows=walkable.items.filter(p=>p.clearance);
 buildSports(B);
 return {terrain,floorAt,passable,segD2,rows,world,west:B.frame(...sportsSites.west)};
`,['THREE','WORLD','atob']);
const {terrain,floorAt,passable,segD2,rows,world,west}=init(
  require(path.join(root,'assets/three.min.js')),JSON.parse(read('assets/world.json')),
  s=>Buffer.from(s,'base64').toString('latin1')
);
const axis=rows.map(({p})=>p.reduce(([x,z],[a,b])=>[x+a/p.length,z+b/p.length],[0,0]));
assert(axis.length>2,'Missing bridge deck');
const extend=([x,z],[a,b],d=Math.hypot(x-a,z-b))=>[x+(x-a)/d,z+(z-b)/d];
axis.unshift(extend(axis[0],axis[1]));
axis.push(extend(axis.at(-1),axis.at(-2)));
const roads=world.roads.filter(r=>r.n==='软件园路'&&r.w>=5);
const street=(x,z)=>roads.some(r=>r.p.some((p,i)=>i&&segD2(x,z,r.p[i-1],p)<(r.w*.5)**2));
let samples=0,crossings=0,peak=0,headroom=Infinity;
for(const points of [axis,axis.slice().reverse()]){
  // Keep a walker's previous floor for each lane. A teleport or a centreline
  // check alone does not catch gaps on the outside of a curve.
  for(let lane=-6;lane<=6;lane++){
    let y=terrain(...points[0]);
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[a,b]=points[i],dx=a-x,dz=b-z;
      const d=Math.hypot(dx,dz),n=Math.ceil(d/.025),off=lane*.3/d;
      for(let j=0;j<n;j++){
        const X=x+dx*j/n+dz*off,Z=z+dz*j/n-dx*off;
        const ground=terrain(X,Z),next=floorAt(X,Z,y),rise=Math.abs(next-y);
        assert(rise<.29&&passable(X,Z,.35,y),
          'Deck or rail at '+[X,Z]+' on lane '+lane+', floor '+y+' -> '+next);
        if(street(X,Z)){
          assert(Math.abs(floorAt(X,Z,ground)-ground)<.02,'Road below selected upper deck');
          assert(passable(X,Z,.35,ground),'Bridge blocks the road at '+[X,Z]);
          headroom=Math.min(headroom,next-.83-ground);
          crossings++;
        }
        samples++;peak=Math.max(peak,rise);y=next;
      }
    }
    assert(Math.abs(y-terrain(...points.at(-1)))<.15,'Did not return to grade');
  }
}
assert(crossings>0&&headroom>=5,'Missing road or insufficient signed clearance');
console.log('PASS 大工桥',samples,'samples, 13 lines each direction. Peak step',
  peak.toFixed(3),'m, estimated minimum clearance',headroom.toFixed(2),'m');

// Five passages through the two facing gates and four lateral approaches.
// The running display projects from the fence, next to the tennis entrance.
assert(!passable(...west.pt(-1.99,88.24),.35),'Missing display collision on the track side');
let routes=0,probes=0;
function walkGate(label,path){
  let y;
  for(let i=0;i<=320;i++){
    const [x,z]=path(i/320);
    const next=floorAt(x,z,y);
    assert(passable(x,z,.38,y)&&(i===0||Math.abs(next-y)<.29),
      label+' obstructed at '+[x,z]+', floor '+y+' -> '+next);
    probes++;y=next;
  }
  routes++;
}
for(const x of [1.2,1.7,2.42,3.13,3.70])
  walkGate('Tennis gate x='+x,t=>west.pt(x,86.8+9.2*t));
for(const z of [87.36,87.99,89.52,90.344])
  walkGate('Pace display z='+z,t=>west.pt(-5.22+9*t,z));
console.log('PASS 西场南弯与网球场入口',routes,'routes,',probes,'samples');
