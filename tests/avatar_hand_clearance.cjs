// node tests/avatar_hand_clearance.cjs
// Test the rendered fingers against two overshirts, basketball shorts and
// cargo pockets during the backswing and the first steps of a sprint.
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path');
const T=require('../assets/three.min.js');
const {loadCharacters}=require('./character_fixture.cjs');
const source=readFileSync(join(__dirname,'../src/avatar.js'),'utf8');
const vec=()=>new T.Vector3();
const [x,y,d,h,s,t]=Array.from({length:6},vec);
// Strict edge/triangle crossings. A tangential touch, coplanar surfaces
// or a close pass between sampled poses do not establish a crossing.
function cuts({a,b,c},p,q){
  x.subVectors(b,a);y.subVectors(c,a);d.subVectors(q,p);
  h.crossVectors(d,y);
  const det=x.dot(h);
  if(Math.abs(det)<1e-13)return false;
  s.subVectors(p,a);
  const u=s.dot(h)/det;
  if(u<0||u>1)return false;
  t.crossVectors(s,x);
  const v=d.dot(t)/det;
  if(v<0||u+v>1)return false;
  const r=y.dot(t)/det;
  return r>1e-5&&r<1-1e-5;
}
function edge(a,b){return cuts(a,b.a,b.b)||cuts(a,b.a,b.c)||cuts(a,b.b,b.c)}
function probe(mesh){
  const {bones}=mesh.skeleton,{index,attributes}=mesh.geometry;
  const ids=bones.map(({name})=>/^(Hand|Knuckles|Digits|Thumb)/.test(name)?
    name.endsWith('L')?1:2:/^(Torso|Waist|Front|Back|Calf|Thigh)/.test(name)?3:0);
  const groups=[[],[],[],[]],vertices=new Map(),handBox=new T.Box3();
  function ref(i){
    if(!vertices.has(i))vertices.set(i,vec());
    return vertices.get(i);
  }
  const group=i=>ids[attributes.skinIndex.getX(i)];
  for(let i=0;i<index.count;i+=3){
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2),where=group(a);
    if(!where||where!==group(b)||where!==group(c))continue;
    const bone=bones[attributes.skinIndex.getX(a)].name;
    groups[where].push({a:ref(a),b:ref(b),c:ref(c),bone,box:new T.Box3()});
  }
  assert(groups.slice(1).every(g=>g.length),'missing geometry '+mesh.name);
  return frame=>{
    mesh.skeleton.update();
    for(const [id,p] of vertices)mesh.getVertexPosition(id,p);
    for(const group of groups)for(const f of group)f.box.makeEmpty()
      .expandByPoint(f.a).expandByPoint(f.b).expandByPoint(f.c);
    for(const hand of [groups[1],groups[2]]){
      handBox.makeEmpty();
      for(const a of hand)handBox.union(a.box);
      for(const b of groups[3]){
        if(!b.box.intersectsBox(handBox))continue;
        for(const a of hand)if(a.box.intersectsBox(b.box)&&(edge(a,b)||edge(b,a)))
          assert.fail(mesh.name+' '+a.bone+' intersects '+b.bone+' at '+frame);
      }
    }
  };
}
async function check(){
  const cast=await loadCharacters();
  const build=Function('THREE','CampusCast',source+'\nreturn buildAvatars')(T,cast);
  const model=build({floor:()=>0,add(){},tick(){}});
  const dt=1/120;
  let tested=0;
  for(const key of ['chenzhou','jiangxu','linyue','wenyu']){
    const who=cast.get(key);
    const p={id:'self',x:0,y:0,z:0,yaw:0,room:'',look:who.look&~(7<<10),
      color:who.color,extra:0,character:key,action:'idle'};
    model.update([],0);model.update([p],0,dt);
    const test=probe(model.actor('self').getObjectByName(key));
    let time=0;
    for(const speed of [5.6,0,9.4,0]){
      p.action=speed>7?'run':speed?'walk':'idle';
      for(let i=0;i<(speed?128:60);i++){
        p.z+=speed*dt;model.update([p],time+=dt,dt);
        if(i>=18&&i%4)continue;
        model.root.updateMatrixWorld(true);
        test(time.toFixed(4)+' s');tested++;
      }
    }
  }
  console.log('PASS fitted fingers, hems and pockets on',tested,'frames');
}
check().catch(error=>{console.error(error);process.exitCode=1});
