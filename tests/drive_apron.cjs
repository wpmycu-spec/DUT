// Round end of the measured west service drive. Check its actual triangles
// against the four-metre terrain and the existing pedestrian crossing.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const T=require('../assets/three.min.js'),world=require('../assets/world.json');
const source=['core','grading','terraces','west','blocks'].map(k=>fs.readFileSync(path.join(__dirname,'..','src',k+'.js'),'utf8')).join('\n');
const {rows,f,terrain,road}=Function('THREE','WORLD','assert',source+`
 let cycleRecord=null;
 fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();
 const W=B.frame(-925,-470,1.345);let id=-7100,road;
 westRoads((points,w)=>{
  if(id--===-7113)road={p:W.coords(points).map(p=>p.map(v=>round(v*100)/100)),w}
 });
 const [a,b]=road.p,f=B.frame(...a,atan2(b[0]-a[0],b[1]-a[1]));
 const incoming=JSON.stringify(road),heights0=heights.slice();
 forcedLOD=2;
 westDriveApron(road);
 assert.equal(forcedLOD,2);
 assert.equal(incoming,JSON.stringify(road));
 assert.deepEqual(heights0,heights);
 assert.equal(rand(),randomSeed(19490415)());
 assert.equal(solids.items.length+walkable.items.length+groundPaint.length+signs.length+treeList.length,0);
 return {rows:[...triBatches.values()],f,terrain,road}
`)(T,world,assert);
assert.equal(rows.length,1);
const q=rows[0];assert.equal(q.lod,1);assert(q.indexCount<=3*380);
const mesh=new T.Mesh(q.geometry(),new T.MeshBasicMaterial({side:T.FrontSide})),down=new T.Vector3(0,-1,0);
const radius=road.w*.5;
let tops=0,centre=0,returns=0,peak=0;
function height(x,z){
 const [u,v]=f.pt(x,z),y=terrain(u,v),probe=new T.Raycaster(new T.Vector3(u,y+1,v),down,0,1.4);
 const hit=probe.intersectObject(mesh,false)[0];assert(hit,'open seam at '+[x,z]);
 const h=hit.point.y-y;peak=Math.max(peak,h);return h
}
for(let i=-880;i<=880;i++){
 const a=i*Math.PI/1760;
 for(const offset of [.031,.072,.156,.209]){
  const x=(radius+offset)*Math.sin(a),z=-(radius+offset)*Math.cos(a),h=height(x,z);
  assert(h>.011&&h<.106,'bad drive stone at '+[x,z]);tops++;
  if(Math.abs(x)<1.1){assert(h<.022,'raised crossing');centre++}
 }
}
for(const side of [-1,1])for(let i=0;i<640;i++){
 const h=height(side*(radius+.127),i*.01);
 assert(h>.031&&h<.106);returns++
}
assert(peak>.098&&centre>1000);
console.log(q.indexCount/3,'triangles,',tops,'curb rays,',centre,'pedestrian crossing samples,',returns,'straight return rays.');
