'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const THREE=require('../assets/three.min.js');
const env={THREE,WORLD:JSON.parse(read('assets/world.json')),solidMat:new THREE.MeshBasicMaterial(),atob:s=>Buffer.from(s,'base64').toString('latin1'),visualOptions:{conserve:false},quality:2,tinyDevice:false};
const modules=['core','grading','terraces','xishan','west','lake','avenue','cycling'];
const extract=(file,from,to)=>{const s=read('src/'+file+'.js');return s.slice(s.indexOf('function '+from+'('),s.indexOf('function '+to+'('))};
const code=modules.map(k=>read('src/'+k+'.js')).join('\n')+'\n'+extract('shading','compactStaticFaces','commitGeometry').replace(/async\s*$/,'')+extract('render','lilyRanges','buildWater');
const {beds,select,lilyDepth,surface,tier}=Function(...Object.keys(env),code+`
fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();buildLake(B);
return {beds:B.lakePlants,select:lilyRanges,lilyDepth,tier:q=>quality=q,
 surface:(x,z)=>ponds.find(w=>inPoly(x,z,w.p))?.y};`)(...Object.values(env));
let bytes=0;
for(const [name,batch] of Object.entries(beds)){
 const spans=batch.spans, {geometry,select:update}=select(batch);
 const {index,attributes:{position,normal,uv,finish}}=geometry;
 assert(position.array.every(Number.isFinite));
 assert(index.array instanceof Uint16Array);
 assert(normal.normalized&&normal.array instanceof Int16Array);
 assert.equal(uv.count,position.count);
 assert.equal(finish.count,position.count);
 bytes+=[index,...Object.values(geometry.attributes)].reduce((n,a)=>n+a.array.byteLength,0);
 const v=new THREE.Vector3(),tri=new THREE.Triangle(),planes=new Set();
 for(let i=0;i<position.count;i++){
  v.fromBufferAttribute(normal,i);
  assert(Math.abs(v.length()-1)<.0001,'unit normal on '+name);
  if(name==='pads')assert(v.y>0);
 }
 for(const p of spans){
  const level=surface(p.x,p.z);
  planes.add(level);
  for(const [a,b] of [[p.start,p.split],[p.split,p.end]]){
   let bottom=Infinity,top=-Infinity;
   for(let i=a;i<b;i+=3){
    tri.setFromAttributeAndIndices(position,index.getX(i),index.getX(i+1),index.getX(i+2));
    assert(tri.getArea()>1e-10,'collapsed '+name);
    for(const point of [tri.a,tri.b,tri.c]){
     bottom=Math.min(bottom,point.y-level);top=Math.max(top,point.y-level);
    }
   }
   // At both detail levels the lip must clear the water, while the
   // centre of the pad touches it and the stem passes through it.
   if(name==='pads')assert(bottom>.00199&&bottom<.00201&&top<.055);
   else assert(bottom<-.01&&bottom>-.02&&top>.13&&top<.32);
  }
 }
 assert.equal(planes.size,2);
 // Both the upper pond and the main lake must cover the highest tip at
 // the join. The summer flowers must not drag their pads underwater.
 const depth=(season,hour,turn)=>lilyDepth(name,{season,climate:{seasonHour:4,hour}},turn);
 const low=depth(name==='pads'?0:1,4,1);
 assert.equal(depth(name==='pads'?2:1,3.99,1),low);
 assert.equal(depth(0,4,0),0);
 assert.equal(depth(1,4,.5),name==='pads'?0:low*.5);
 if(name==='pads')assert.equal(depth(0,3.99,1)+depth(2,4,1),0);
 const clip=Math.min(...planes)-.04;
 for(let i=0;i<position.count;i++){
  assert(position.getY(i)-low<surface(position.getX(i),position.getZ(i)),'emerging '+name);
  assert(position.getY(i)-low<clip,'reflecting submerged '+name);
 }
 const original=index.array.slice();
 function check(x,z,fov=62){
  update({x,z,camera:{fov}});
  const n=geometry.drawRange.count;
  let i=0;
  for(const span of spans){
   if(!span.level)continue;
   const a=span.level===1?span.start:span.split;
   const b=span.level===1?span.split:span.end;
   for(let j=a;j<b;j++,i++){
    assert.equal(index.array[i],original[j]);assert(index.array[i]<position.count);
   }
  }
  assert.equal(i,n);assert.equal(n%3,0);return n/3
 }
 const far=check(1,68);assert.equal(far,0);
 const near=check(-329.56,-313.63),version=index.version;
 assert.equal(check(-329.55,-313.64),near);assert.equal(index.version,version);
 env.visualOptions.conserve=true;
 const economy=check(-329.56,-313.63);
 assert(near>economy&&economy>0);
 env.visualOptions.conserve=false;
 assert.equal(check(-329.56,-313.63),near);
 for(const p of spans){
  check(p.x,p.z);assert.equal(p.level,2);
  check(p.x+21,p.z);assert.equal(p.level,2);
  check(p.x+24,p.z);assert.equal(p.level,1);
  check(p.x+21,p.z);assert.equal(p.level,1);
 }
 const p=spans[0];
 check(p.x+31,p.z,24);assert.equal(p.level,2);
 check(p.x+31,p.z);assert.equal(p.level,1);
 tier(1);
 check(p.x+11,p.z);assert.equal(p.level,1);
 check(p.x+9,p.z);assert.equal(p.level,2);
 tier(0);
 check(p.x+9,p.z);assert.equal(p.level,1);
 tier(2);
 console.log('PASS',name,spans.length,'fine',near,'conserve',economy,'far',far);
}
assert(bytes<1200000,'plant buffer budget '+bytes);
