// Street and aerial details in secondaryBlocks. Use the production world,
// packed facade attributes and CPU ray tests, without a browser or renderer.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.resolve(__dirname,'..',name),'utf8');
const T=require('../assets/three.min.js');
const world=JSON.parse(read('assets/world.json'));
const ids=[232259612,1038730281,1038730282,233806463,277568657,277568622,277568814,233806548,
 1384290165,233806458,1381605743];
// Append the off-campus site after the existing seeded fixtures.
const library=world.buildings.find(b=>b.id===231922799);
world.buildings=world.buildings.filter(b=>ids.includes(b.id)).concat(library);
const source=['core','grading','cycling','blocks'].map(n=>read('src/'+n+'.js')).join('\n');
const game=Function('THREE','WORLD',source+`
 fitStreetGrades();indexCampusRoads();
 const records=[],classify=blockType,api=Builder.prototype,put=api.box,grid=api.facade,poly=polygonFace;
 const plinth=blockFooting;
 let target,footing=false;
 blockFooting=function(){
  footing=true;
  try{return plinth.apply(this,arguments)}finally{footing=false}
 };
 blockType=b=>{
  target={b,panels:[],boxes:[],windows:[],relief:[]};records.push(target);
  return classify(b)
 };
 api.box=function(x,y,z,w,h,d,c,a,m){
  target.boxes.push({x,y,z,w,h,d,c,m,f:this,lod:forcedLOD});
  return put.apply(this,arguments)
 };
 api.facade=function(a,b,h,bays,rows,color,style){
  target.windows.push({a,b,h,bays,rows,style,w:hypot(a[0]-b[0],a[2]-b[2])});
  return grid.apply(this,arguments)
 };
 polygonFace=function(p,c,m,uv,nrm,batch){
  // The stepped infill in a hillside bay has the same stone finish,
  // but only the continuous outer plinth needs a mitre at every corner.
  if(footing&&(m==='ashlar'||m===MM.ashlar))target.panels.push({p,uv});
  if(target.b.id===231922799&&batch?.lod===2)target.relief.push({p,m,batch});
  return poly.apply(this,arguments)
 };
 genericCampus(B);
 return {records,batches,triBatches,passable,objects,inPoly,segD2,forcedLOD,shapeStats,terrain};
`)(T,world);
const {records,batches,triBatches,objects,inPoly,segD2}=game;
assert.equal(records.length,ids.length+1);
assert.equal(game.forcedLOD,0);
const geometry=new T.BoxGeometry(),material=new T.MeshBasicMaterial({side:T.DoubleSide});
const solids=[];
for(const q of batches.values())if(q.kind==='b'){
 const mesh=new T.InstancedMesh(geometry,material,q.count);
 mesh.instanceMatrix.array.set(q.m);solids.push(mesh);
}
for(const q of triBatches.values()){
 assert(!q.uv||q.uv instanceof Uint8Array,'facade promoted the street batch to float UVs');
 solids.push(new T.Mesh(q.geometry(),material));
}
const near=(a,b,name)=>assert(Math.abs(a-b)<.0003,name+' '+a+' vs '+b);
let corners=0,sights=0,grilles=0,stairs=0,returns=0,plants=0,shallow=0,caps=0;
for(const {b,panels,windows,boxes,relief} of records){
 const home=objects.items.find(o=>o.id===b.id);
 // Outside masonry follows the true offset polygon, including inside corners.
 assert.equal(panels.length,b.p.length,b.id+' missing plinth');
 const ends=new Map();
 for(const {p:[u,v,w,t],uv} of panels){
  const x=(u[0]+v[0])/2,z=(u[2]+v[2])/2;
  const len=Math.hypot(v[0]-u[0],v[2]-u[2]);
  assert(len>0&&u[1]<t[1]&&w[1]===t[1]);
  assert(!inPoly(x,z,b.p),'plinth behind wall');
  near(Math.sqrt(Math.min(...b.p.map((a,i)=>segD2(x,z,a,b.p[(i+1)%b.p.length])))),.138,'mitre');
  assert(inPoly(x+.16*(v[2]-u[2])/len,z-.16*(v[0]-u[0])/len,b.p),'reversed plinth');
  assert(uv.flat().every(i=>i===(i&255)));
  for(const end of [t,w])ends.set(String(end),(ends.get(String(end))||0)+1);
  corners++;
 }
 for(const n of ends.values())assert.equal(n,2,'open plinth joint');
 for(const {a,b:other,w,style,bays,rows} of windows){
  if(style!==2)continue;
  if(rows===b.l*2&&a[2]===.093&&other[2]===a[2])stairs++;
  if(bays===1&&w<.65){
   assert.equal(a[0],other[0]);
   assert(Math.min(a[2],other[2])<0&&Math.max(a[2],other[2])>.4);
   returns++;
  }
 }
 if(b.id===231922799){
  assert.equal(new Set(relief.map(o=>o.batch)).size,1,'A5 missing its shared near batch');
  assert(relief.reduce((n,o)=>n+o.p.length-2,0)<=480);
  assert(!b.door&&!home.canopy);
  const exposed=new Set();
  for(const {p,m} of relief)for(const [x,y,z] of p){
   const ds=b.p.map((a,i)=>segD2(x,z,a,b.p[(i+1)%b.p.length]));
   const d=Math.min(...ds);
   assert(!inPoly(x,z,b.p)&&d<.26**2,'A5 retaining detail outside the wall clearance');
   if(m==='metal'){
    assert(y>game.terrain(x,z)+.6,'A5 vent meets the hillside');
    exposed.add(ds.indexOf(d))
   }
  }
  assert(exposed.size>=5,'A5 exposed segments still bare');
 }
 const rain=boxes.filter(o=>o.c==='#d1d4cb');
 assert(rain.length<=1,'repeated extraction run');
 if(b.id===1381605743||b.id===232259612)assert.equal(rain.length,1,'missing duct');
 caps+=rain.length;
 for(const {f,x,y,z,w,h,d,m,c,lod} of boxes){
  assert(w>0&&h>0&&d>0,'invalid dimensions');
  if(['#abb3b1','#727f82','#929d9c','#445154','#d1d4cb'].includes(c)){
   for(let i=-5;i<=5;i++)for(const v of [-.5,.5])for(const [u,t] of [[v,i*.1],[i*.1,v]])
    assert(inPoly(...f.pt(x+u*w,z+t*d),b.p),b.id+' duct overhang');
   assert(f.y+y+h*.5<=home.roof,'duct above roof clearance');
  }
  if(m==='ventTandem'||m==='ventPair'||m==='smokedGlass'){
   for(const u of [-.5,0,.5])for(const v of [-.5,0,.5])
    assert(inPoly(...f.pt(x+u*w,z+v*d),b.p),b.id+' plant overhang');
   const head=f.y+y+h*.5;
   assert(head<=home.roof+.0001,'plant above flight clearance');
   if(home.roof-head<.08)shallow++;
   plants++;
  }
  if(m!=='metal'||!['#53615c','#4c5e64'].includes(c))continue;
  assert(!b.door&&!home.canopy,'service grille became a playable entrance');
  assert.equal(lod,2,'service grille escaped its near batch');
  assert(game.passable(...f.pt(x,.75),.34),'blocked service approach');
  const top=y+h*.5-.0545;
  function ray(dx,dy,depth){
   const origin=new T.Vector3(...f.wp([x+dx,top+dy,.8]));
   const caster=new T.Raycaster(origin,new T.Vector3(-f.s,0,-f.c),0,1);
   const [hit]=caster.intersectObjects(solids,false);
   assert(hit,b.id+' opening');
   near(.8-hit.distance,depth,b.id+' surface');
   assert(.8-hit.distance<.26,'outside flight boundary');
   sights++;
  }
  for(let i=-2;i<=2;i++)ray(.21,-.377+.116*i,.245);
  ray(.21,-.319,.213);ray(.21,-1,.196);ray(0,-1,.2405);ray(.21,.115,.2475);
  const sill=Math.max(f.g(x-w*.5,.24),f.g(x+w*.5,.24))-top;
  ray(.167,sill+1.069,.2575);ray(.092,sill+.951,.2315);
  for(const s of [-1,1])for(const y of [sill+.381,-.979])ray(s*(w*.5-.056),y,.247);
  grilles++;
 }
}
assert(stairs>=4&&returns>=8&&grilles>=2&&plants>=4&&shallow>=2,'missing relief or roof details');
console.log(records.length+' blocks, '+corners+' mitred corners, '+stairs+' stair grids, '+returns+
 ' glazed returns, '+plants+' roof units, '+caps+' duct caps, '+sights+' service-panel rays.');
