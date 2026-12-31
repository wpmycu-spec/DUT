// Headless skyline regression. Isolate grade, placement, packed attributes
// and the post-grove random stream from any changes to the rest of campus.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
const source=['core','cycling','grading','terraces','xishan','west','streets','blocks']
 .map(k=>read('src/'+k+'.js')).join('\n');
const world=JSON.parse(read('assets/world.json'));
const result=Function('THREE','WORLD','assert',source+`
 fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
 for(const b of world.buildings)alignNorthFootprint(b);
 const snapshot=()=>[treeList.length,objects.items.length,groundPaint.length,walkable.items.length,solids.items.length,
  reserved.items.length,roadHash.items.length,signs.length,interacts.length,world.buildings.length,world.roads.length,ticks.length];
 const before=snapshot(),roads=roadHash.items,buildings=world.buildings.map(({p})=>({...bounds(p),p}));
 const shell=districtShell,faces=polygonFace;
 const seed=()=>{const r=randomSeed(839201);for(let j=0;j<127948;j++)r();return r};
 const expected=seed(),order=[];
 for(let i=0;i<360;i++){
  const side=floor(expected()*4),x=side===0?-1380-expected()*800:side===1?890+expected()*720:-1670+expected()*3000;
  const z=side===2?-1220-expected()*650:side===3?761+expected()*680:-1090+expected()*1680;
  expected();expected();expected();
  if(x>820&&z>350&&expected()<.6||side===2&&x> -760&&x<805)continue;
  order.push(i)
 }
 const sites=[],shells=[],q=seed();
 let roof=0,gables=0,windows=0,pitches=0,batch=null;
 polygonFace=function(p,c,m,uv,n,b){
  if(!batch)batch=b;
  assert(b===batch&&b.lod===4,'split district shell');
  const [a,d,e]=p,norm=V3(...d).sub(V3(...a)).cross(V3(...e).sub(V3(...a))).normalize();
  assert(norm.lengthSq()>.99,'degenerate triangle');
  if(m==='roof'){
   roof++;
   assert(norm.y>.9,'inverted roof');
   if(norm.y<.999)pitches++
  }else{
   assert(abs(norm.y)<1e-6,'nonvertical district face');
   if(p.length===3)gables++;
   if(uv){
    windows++;
    assert(uv.flat().every(v=>(v&255)===v)&&uv[2][0]>=1&&uv[2][1]>=3,'invalid facade');
    assert(m>=20&&m<=23,'window finish');
    const {x,z}=sites[sites.length-1];
    assert((a[0]-x)*norm.x+(a[2]-z)*norm.z>0,'inverted facade')
   }
  }
  return faces.apply(this,arguments)
 };
 districtShell=(s,i,c)=>{
  const {x,z,w,d,a,y,foot,top}=s,r=hypot(w,d)*.5;
  assert(x<=-1380||x>=890||z>=761||z<=-1220&&(x+r<=-760||x-r>=805),'site entered campus or crest');
  for(const p of sites)assert(dist2(x,z,p.x,p.z)>=(r+p.r+5.999)**2,'overlapping district buildings');
  for(const b of buildings)if(x>=b.l-r&&x<=b.r+r&&z>=b.t-r&&z<=b.b+r)
   assert(!inPoly(x,z,b.p,r),'overlaps measured building');
  for(const {a,b,rd} of roads)if(abs(x-a[0])<r+rd.w+abs(a[0]-b[0])+2)
   assert(segD2(x,z,a,b)>=(r+rd.w*.5+1.575)**2,'blocked street');
  assert(top-y>=9.599&&y>foot);
  for(const p of rectAt(x,z,w,d,a)){
   const g=outerHeight(...p);
   assert(g>foot&&g<y+3.23,'detached plinth or buried storey')
  }
  sites.push({...s,r});shells.push(i);
  const floors=windows,topFaces=roof;
  batch=null;shell(s,i,c);
  assert.equal(roof-topFaces,2,'missing roof');
  assert(windows-floors>=4&&windows-floors<=6,'missing street facade')
 };
 forcedLOD=2;distantDistricts(q);
 assert.equal(forcedLOD,2);
 assert.equal(q(),expected(),'random stream changed');
 assert.deepEqual(shells,order);
 assert.deepEqual(snapshot(),before);
 assert.equal(batches.size,0,'separate box batches');
 assert(gables>0&&pitches===gables);
 let triangles=0;
 for(const b of triBatches.values()){
  assert(b.uv instanceof Uint8Array&&b.idx instanceof Uint16Array);
  triangles+=b.indexCount/3
 }
 assert(triBatches.size<sites.length*.6&&triangles<sites.length*30);
 return {sites:sites.length,triangles,batches:triBatches.size,pitched:gables/2,windows};
`)(require('../assets/three.min.js'),world,assert);
console.log('Skyline footprints, shells and seed passed',result);
