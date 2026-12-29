// Exercise representative secondary buildings with the actual street grades,
// facade grids, footprint tests and instancing code. No renderer is needed.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
const read=s=>fs.readFileSync(path.join(root,s),'utf8');
const THREE=require(path.join(root,'assets/three.min.js'));
const ids={workshop:232259673,lab:233806548,shop:300180523,college:233806458,
 hall:277568910,house:1384290165,flats:277568657,annex:277568622,tower:232259612};
const custom=233806531,dining=300184006,corridor=1384290164;
const source=['core','grading','cycling','blocks'].map(k=>read('src/'+k+'.js')).join('\n');
const build=Function('THREE','WORLD',source+`
 fitStreetGrades();indexCampusRoads();
 const records={},classify=blockType;
 let entry;
 blockType=info=>{
  const type=classify(info);
  entry=records[info.id]={type,boxes:[],faces:[],windows:[],plants:[]};
  return type
 };
 const api=Builder.prototype,box=api.box,face=api.face,facade=api.facade,oval=api.oval;
 api.oval=function(x,y,z,rx,ry,rz,c,m){
  if(m==='leaf'||m==='hydrangea')entry.plants.push({pt:this.pt(x,z),edge:z-rz,r:max(rx,rz)});
  return oval.apply(this,arguments)
 };
 api.box=function(x,y,z,w,h,d,c,a,m){
  entry.boxes.push({w,h,d,m,lod:forcedLOD});return box.apply(this,arguments)
 };
 api.face=function(p,c,m){
  entry.faces.push({p:p.map(q=>this.wp(q)),m});return face.apply(this,arguments)
 };
 api.facade=function(a,b,h,cols,rows,c,style){
  entry.windows.push({h,cols,rows,style,w:hypot(a[0]-b[0],a[2]-b[2])});return facade.apply(this,arguments)
 };
 genericCampus(B);
 return {records,objects,signs,shapeStats,passable,forcedLOD,world,flightFloor,canTakeOff,floorAt,groundPaint,isRoad,segD2}
`);
function sample(homes=false){
 const world=JSON.parse(read('assets/world.json'));
 world.buildings=world.buildings.filter(b=>homes?/院士楼/.test(b.n):[custom,dining,corridor,...Object.values(ids)].includes(b.id));
 return build(THREE,world)
}
const scene=sample(),{records,objects,signs,shapeStats,passable,forcedLOD,world,flightFloor}=scene;
assert.equal(forcedLOD,0,'local details affected subsequent buildings');
assert.equal(records[custom],undefined,'a handmade landmark received a second facade');
assert.deepEqual(sample().records,records,'the same map produced different roof or window geometry');
for(const [type,id] of Object.entries(ids)){
 const b=world.buildings.find(x=>x.id===id),r=records[id];
 assert.equal(r.type,type,b.n);
 assert(r.windows.every(w=>w.h>0&&w.cols>=1&&w.rows>=1),type+' grid');
 assert(r.boxes.every(b=>b.w>0&&b.h>0&&b.d>0),type+' inverted dimensions');
 const obj=objects.items.find(o=>o.id===id);
 assert(Number.isFinite(obj.roof)&&obj.p===b.p,type+' lost footprint');
 if(b.door){
  assert(passable(...b.door,.36),b.n+' blocked approach');
  const {x,z}=obj.canopy,y=scene.floorAt(x,z);
  assert(passable(x,z,.28,y)&&!scene.canTakeOff({x,y,z}),b.n+' canopy clearance');
  assert(scene.canTakeOff({x:b.door[0],y:scene.floorAt(...b.door),z:b.door[1]}),b.n+' blocked takeoff');
  assert(signs.some(s=>s.text===b.n.replace(/^大工/,'')),b.n+' missing original name');
 }
}
const get=k=>records[ids[k]];
assert(get('workshop').windows.some(w=>w.rows===1&&w.h>8),'vehicle hall lost its double-height bays');
assert(get('workshop').faces.some(f=>f.m==='smokedGlass'),'missing workshop roof lights');
for(const {p:[a,b,c]} of get('workshop').faces.filter(f=>f.m==='smokedGlass')){
 assert((b[0]-a[0])*(c[1]-a[1])<0,'workshop roof light faces south');
}
assert(get('house').faces.filter(f=>f.m==='shingle').length===4,'incomplete hipped roof');
assert(get('shop').boxes.some(b=>b.m==='glass'&&b.w>2),'storefront display windows');
assert(get('shop').windows.every(w=>w.w<=10||w.rows===1),'old windows overlap the display cases');
assert(records[dining].windows.some(w=>w.w>15&&w.rows===2&&w.style===2),'upper dining room lost its glazing');
assert(records[corridor].windows.some(w=>w.w>45&&w.rows===7&&w.style===2),'missing long corridor ribbons');
assert(get('lab').boxes.some(b=>b.w>10&&b.d>.8&&b.lod===1),'lab sun shades');
assert(get('college').windows.some(w=>w.style===2&&w.cols===3&&w.h>6),'missing classroom stair lights');
assert(get('hall').boxes.some(b=>b.m==='glass'&&b.h>5),'missing upper hall windows');
for(const k of ['flats','tower'])assert(get(k).windows.some(w=>w.style===2&&w.rows>6),k+' stair bays');
for(const key of ['house','workshop','flats','tower']){
 const b=objects.items.find(b=>b.id===ids[key]);
 assert.equal(flightFloor(b.x,b.z),b.roof,key+' flight clearance');
}
assert(shapeStats.boxes<2950,'unexpected growth in secondary-building geometry');
const homes=sample(true);
assert.equal(homes.world.buildings.length,12);
for(const {id,n,door} of homes.world.buildings){
 const approach=homes.groundPaint.find(g=>g.type==='paving'&&Math.hypot(g.p[0][0]-door[0],g.p[0][1]-door[1])<3.8);
 assert(approach&&homes.isRoad(...approach.p.at(-1),approach.w*.5),n+' missing connection to street');
 const plants=homes.records[id].plants;
 assert(plants.length>0,n+' bare garden');
 for(const {pt,edge,r} of plants){
  assert(edge>2&&!homes.isRoad(...pt,2),n+' blocked perimeter walk or road shoulder');
  for(let i=1;i<approach.p.length;i++){
   assert(homes.segD2(...pt,approach.p[i-1],approach.p[i])>(approach.w*.5+r)**2,n+' blocked entrance path')
  }
 }
}
console.log(Object.keys(ids).length+' building types, '+shapeStats.boxes+' instances, '+shapeStats.facades+' window grids.');
