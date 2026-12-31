// node tests/road_paint.cjs — inspect the actual graded strips and zebra triangles.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const source=['core','content','arrival','grading','terraces','xishan','west','maincourt','southroad','cycling','mobility']
  .map(k=>fs.readFileSync(__dirname+'/../src/'+k+'.js','utf8')).join('\n');
const {marks,level,terrain,segD2,lanes}=Function('THREE','WORLD',source+`
  fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
  const face=polygonFace,marks=[];
  const colors=['#eeebe2','#eee9d8','#efece2','#eceadd','#d3ac63','#d5ab62','#dcb04b','#d9ded5','#e0e4db'];
  polygonFace=function(p,c,m,uv,n,batch){
    const crossing=c==='#e9e7dd'&&!forcedLOD&&p.every(([x,y,z])=>y-terrain(x,z)<.04);
    if(m==='flat'&&(crossing||colors.includes(c)))marks.push({p,c,lod:batch?.lod??forcedLOD});
    return face.apply(this,arguments);
  };
  try{buildWest(B);westGarden(B)}finally{polygonFace=face}
  const lanes=groundPaint.filter(s=>s.type==='asphalt'&&s.w)
    .concat(B.data.roads.filter(s=>s.west&&s.k==='living_street'));
  return {marks,level:forcedLOD,terrain,segD2,lanes};
`)(require('../assets/three.min.js'),require('../assets/world.json'));
assert.equal(level,0);
const area={},crossings=[],lines=[];
for(const {c,p,lod} of marks){
  assert.equal(lod,c==='#e9e7dd'?0:1);
  (['#efece2','#e9e7dd','#eceadd'].includes(c)?crossings:lines).push(p);
  for(let j=2;j<p.length;j++){
    const [a,b,d]=[p[0],p[j-1],p[j]];
    const size=((b[2]-a[2])*(d[0]-a[0])-(b[0]-a[0])*(d[2]-a[2]))/2;
    assert(size>0,'inverted paint '+a);
    area[c]=(area[c]||0)+size;
    for(let k=0;k<=4;k++)for(let l=0;l<=4-k;l++){
      const [x,y,z]=a.map((v,i)=>(v*(4-k-l)+b[i]*k+d[i]*l)/4);
      const h=y-terrain(x,z);
      assert(h>.01&&h<.028,'buried or floating paint '+[x,z,h]);
    }
  }
  if(c==='#e9e7dd'||c==='#efece2')for(const [x,,z] of p)
    assert(lanes.some(s=>s.p.slice(1).some((b,i)=>segD2(x,z,s.p[i],b)<(s.w/2-.08)**2)),
      'crossing runs off the road '+[x,z]);
}
// All strips wind upwards. One separating edge must fit a clear 5 cm
// gutter between each zebra or stop bar and the adjacent paint.
function clear(p,q){
  return p.some(([x,,z],i)=>{
    const [u,,v]=p[(i+1)%p.length],gap=.05*Math.hypot(u-x,v-z);
    return q.every(([a,,b])=>(u-x)*(b-z)-(v-z)*(a-x)>gap);
  });
}
for(const p of crossings)for(const q of lines){
  if(Math.abs(p[0][0]-q[0][0])>24||Math.abs(p[0][2]-q[0][2])>24)continue;
  assert(clear(p,q)||clear(q,p),'overlapping lane and crossing '+[p[0],q[0]]);
}
// Check coverage after clipping. Removing a stripe must not make the test pass.
assert(Math.abs(area['#efece2']-12*9*.358*2.937)<.001);
assert(area['#e9e7dd']>71&&area['#eceadd']>27);
assert(area['#d3ac63']>110&&area['#dcb04b']>37&&area['#eeebe2']>257);
console.log('PASS western streets and garden crossings, '+marks.length+' paint panels');
