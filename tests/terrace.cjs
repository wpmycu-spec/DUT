// Exercise the actual rooms and the book camera, without a browser or GL context.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const T=require('../assets/three.min.js'),root=path.join(__dirname,'..');
const src=id=>fs.readFileSync(path.join(root,'src',id+'.js'),'utf8');
const dom={createElement:()=>({getContext(){return new Proxy({canvas:this},{
 get:(o,k)=>k==='canvas'?o.canvas:()=>({addColorStop(){},width:10,data:[0,0,0,0]})
})}})};
function build(rooms=src('rooms'),thin=false){
 const code=['core','cycling','avatar','west','life','fifth','groves'].map(src).join('\n');
 const camera=src('focus').split(' function view(){')[1].split('  const behind=')[0];
 const gaze=src('render').match(/function gaze\([^]*?\n\}/)[0];
 return Function('THREE','WORLD','document','thinDevice',code+'\n'+
  rooms.replace('  return entries;','  return {entries,rooms,studyArt,switchRoom,seed};')+`
  let indoor='',profile={};
  canopyMaterial=new T.MeshBasicMaterial();
  ${gaze}
  function active(){return true}
  function view(mode){${camera}}
  return {stage:buildRooms(B),camera,view,batches,triBatches,interacts,signs,solids,
   walkable,canopyMaterial,MM};
 `)(T,{dem:{h:'',far:''}},dom,thin);
}
function check(stage){
 const {stage:{entries,rooms,studyArt,switchRoom},camera,view,canopyMaterial}=stage;
 const terrace=rooms.get(entries.shuiyi.x);
 switchRoom(terrace);
 assert.equal(terrace.crown.material,canopyMaterial);
 const g=terrace.crown.geometry,{position,shade,uv}=g.attributes;
 assert.equal(g.index.count,position.count*1.5);
 const dome=terrace.root.children.find(m=>m.geometry?.index.count===48*8*6).material;
 assert.equal(dome.depthWrite,false);
 const boxes=new Map();
 let tall=0,low=0;
 const kinds=new Set(),P=i=>new T.Vector3().fromBufferAttribute(position,i);
 let bare=0;
 for(let i=0;i<position.count;i+=4){
  const kind=shade.array[4*i+3]&7,keep=uv.getY(i)<64;
  kinds.add(kind);
  if(keep)bare++;
  assert(kind!==1||keep);
  for(let j=i;j<i+4;j++){
   assert.equal(shade.array[4*j+3],shade.array[4*i+3]);
   assert.equal(uv.getY(j)<64,keep);
   assert(g.boundingSphere.containsPoint(P(j)));
  }
  const foot=P(i).lerp(P(i+1),.5),top=P(i+2).lerp(P(i+3),.5);
  const base=foot.clone().lerp(top,.004);
  if(base.y< -3.19){
   assert(Math.abs(base.x)>8.9||base.z< -9.3);
   assert(top.y< -1.3);
   low++;
   continue;
  }
  if(Math.abs(Math.abs(base.x)-8.14)<.34&&base.z> -9&&base.y<1){
   const bed=Math.sign(base.x)*(base.z< -4?2:1);
   boxes.set(bed,(boxes.get(bed)||0)+1);
   assert(base.y>.65&&base.y<.67);
   assert(foot.distanceTo(top)>.26&&foot.distanceTo(top)<.77);
   continue;
  }
  assert(foot.distanceTo(top)>1.9);
  assert(Math.abs(foot.x)>4||foot.z< -13,'branch inside terrace');
  tall++;
 }
 assert.equal(boxes.size,4);for(const count of boxes.values())assert.equal(count,30);
 assert.equal(tall,8*12*3+19*6);assert.equal(low,26*5);
 assert.deepEqual(kinds,new Set([0,1,3,4]));
 assert(bare>position.count/8&&bare<position.count/4);
 let count=0,px=0,py=0,clearance=1;
 for(const [id,n] of [['read',36],['lingread',46],['future',36]]){
  const {seats,x}=entries[id],room=rooms.get(x);
  switchRoom(room);
  assert.equal(seats.length,n);assert.equal(dome.depthWrite,true);
  assert.equal(studyArt.map.image.width,512);
  const {position:p,uv:t}=room.root.children.find(m=>m.material===studyArt).geometry.attributes;
  assert.equal(p.count,20*n);
  const seen=new Set(),angles=new Set(),editions=new Set();
  for(let i=0;i<p.count;i+=20){
   // Decode the seat label next to this spread, independent of build order.
   const label=i+16,tag=1+Math.round((512*t.getX(label)-1)/42)+12*Math.round((127-512*t.getY(label))/32);
   const spot=seats[tag-1];
   assert(spot&&!seen.has(tag));seen.add(tag);
   const point=j=>new T.Vector3().fromBufferAttribute(p,i+j).add(new T.Vector3(x,0,0));
   const local=j=>point(j).sub(spot).applyAxisAngle(new T.Vector3(0,1,0),-spot.yaw);
   assert(Math.abs(local(16).x-.363)<1e-5);
   const edge=local(6).sub(local(8));
   const page=k=>3*Math.floor((1-t.getY(i+k))*512/192)+Math.floor(t.getX(i+k)*512/170);
   assert(page(8)%2===0&&page(0)===page(8)+1);
   assert(point(0).equals(point(14))&&point(1).equals(point(15)));
   angles.add(Math.round(1e3*edge.z/edge.x));editions.add(page(8));
   for(const [peak,outer] of [[4,6],[10,8]]){
    assert(local(peak).y>local(0).y+.009&&local(peak).y>local(outer).y+.001);
   }
   for(let j=0;j<16;j++)assert(Math.abs(local(j).x)<.22);
   if(id==='lingread'&&tag<=18){
    // Near edge of desk at 1.326-1.025. Outlet starts at 1.326-.673-.151/2.
    for(let j=0;j<16;j++){
     const z=local(j).z;
     // Include the cover overhang and the rotation of its corners.
     clearance=Math.min(clearance,z-.301-.0065,.5775-z-.0065);
    }
   }
   for(const aspect of [.435,.73,1,1.26,1.778]){
    camera.aspect=aspect;camera.updateProjectionMatrix();
    assert.equal(view({spot,shot:2,angle:0,tilt:0}),false);
    for(let j=0;j<16;j++){
     const a=point(j).project(camera);
     px=Math.max(px,Math.abs(a.x));py=Math.max(py,Math.abs(a.y));
     assert(Math.abs(a.x)<=.97&&Math.abs(a.y)<=.68&&Math.abs(a.z)<1,'page clipped '+id+' '+tag);
    }
   }
   count++;
  }
  assert(angles.size>12);assert.equal(editions.size,3);
 }
 assert(clearance>.005);
 switchRoom(terrace);switchRoom(null);
 assert.equal(terrace.root.visible,false);assert.equal(dome.depthWrite,true);
 console.log({seats:count,px,py,clearance,canopy:g.index.count/6,bare});
}
if(require.main===module)check(build());
else module.exports={build,check};
