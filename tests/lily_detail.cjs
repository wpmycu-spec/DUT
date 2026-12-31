'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const THREE=require('../assets/three.min.js');
const env={THREE,WORLD:JSON.parse(read('assets/world.json')),solidMat:new THREE.MeshBasicMaterial(),atob:s=>Buffer.from(s,'base64').toString('latin1'),visualOptions:{conserve:false},quality:2,tinyDevice:false};
const modules=['core','grading','terraces','xishan','west','lake','avenue','cycling'];
const extract=(file,from,to)=>{const s=read('src/'+file+'.js');return s.slice(s.indexOf('function '+from+'('),s.indexOf('function '+to+'('))};
const code=modules.map(k=>read('src/'+k+'.js')).join('\n')+'\n'+extract('shading','compactStaticFaces','commitGeometry').replace(/async\s*$/,'')+extract('render','lilyRanges','buildWater');
const {beds,select,lilyDepth,surface}=Function(...Object.keys(env),code+`
fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();buildLake(B);
return {beds:B.lakePlants,select:lilyRanges,lilyDepth,
 surface:(x,z)=>ponds.find(w=>inPoly(x,z,w.p))?.y};`)(...Object.values(env));
for(const [name,batch] of Object.entries(beds)){
 const spans=batch.spans, {geometry,select:update}=select(batch);
 const {index,attributes:{position}}=geometry;
 assert(position.array.every(Number.isFinite));
 // Both the upper pond and the main lake must cover the highest tip at
 // the join. The summer flowers must not drag their pads underwater.
 const depth=(season,hour,turn)=>lilyDepth(name,{season,climate:{seasonHour:4,hour}},turn);
 const low=depth(name==='pads'?0:1,4,1);
 assert.equal(depth(name==='pads'?2:1,3.99,1),low);
 assert.equal(depth(0,4,0),0);
 assert.equal(depth(1,4,.5),name==='pads'?0:low*.5);
 if(name==='pads')assert.equal(depth(0,3.99,1)+depth(2,4,1),0);
 for(let i=0;i<position.count;i++)
  assert(position.getY(i)-low<surface(position.getX(i),position.getZ(i)),'emerging '+name);
 const original=index.array.slice();
 function check(x,z){
  update({x,z});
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
 console.log('PASS',name,spans.length,'fine',near,'conserve',economy,'far',far);
}
