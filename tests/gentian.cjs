// node tests/gentian.cjs — exercise the real wardrobe, skin and bicycle rig.
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path');
const T=require('../assets/three.min.js');
const source=['student_mesh','gentian_mesh','gentian','avatar'].map(n=>readFileSync(join(__dirname,'..','src',n+'.js'),'utf8')).join('\n');
const {buildAvatars,genColor,genLook,isGentian,packWardrobe,unpackWardrobe}=
  Function('THREE',source+'\nreturn {buildAvatars,genColor,genLook,isGentian,packWardrobe,unpackWardrobe}')(T);
const player={id:'self',x:0,y:0,z:0,yaw:0,action:'idle',extra:0,color:genColor,look:genLook};
for(let h=0;h<8;h++){
  const look=genLook|(h<<10);
  assert(look<=0x7fffff&&isGentian(look,0,genColor));
  assert.deepEqual(packWardrobe(unpackWardrobe(look,0)),{look,extra:0});
  assert(!isGentian(look,1,genColor)&&!isGentian(look,0,genColor+1));
}
function checkBody(mesh){
  const {position,skinWeight,skinIndex,color}=mesh.geometry.attributes;
  assert(position.count===color.count&&position.count===skinWeight.count);
  const blues=new T.Color(0x94cefa);
  let skirt=0;
  const boots=[0,0],point=new T.Vector3(),rest=new T.Vector3();
  for(let i=0;i<position.count;i++){
    let sum=0;
    for(let j=0;j<4;j++){
      sum+=skinWeight.array[4*i+j];
      if(skinWeight.array[4*i+j])assert(skinIndex.array[4*i+j]<mesh.skeleton.bones.length);
    }
    assert.equal(sum,255);
    assert(Number.isFinite(position.getX(i)+position.getY(i)+position.getZ(i)));
    rest.fromBufferAttribute(position,i);
    assert(mesh.getVertexPosition(i,point).distanceTo(rest)<.0001,'neutral pose moved a fitting');
    if(rest.y<.125){
      // Check actual boot vertices. A correct pedal track alone would
      // not catch the right toe accidentally bound to the left ankle.
      const side=rest.x<0?-1:1;
      assert.equal(mesh.skeleton.bones[skinIndex.getX(i)].name,'鞋'+side);
      boots[+(side>0)]++;
    }
    if(Math.abs(color.getX(i)-blues.r)+Math.abs(color.getY(i)-blues.g)+Math.abs(color.getZ(i)-blues.b)<.001)skirt++;
  }
  assert(skirt>0&&boots.every(n=>n>=10));
  assert(mesh.geometry.index.array.every(i=>i<position.count));
  return mesh.geometry.index.count/3;
}
function checkHandlebar(mesh){
  const {skinIndex}=mesh.geometry.attributes,p=new T.Vector3();
  let count=0;
  for(let i=0;i<skinIndex.count;i++){
    const joint=mesh.skeleton.bones[skinIndex.getX(i)].name;
    if(!/^(小臂|环握)/.test(joint))continue;
    mesh.getVertexPosition(i,p);
    assert(Math.abs(p.x)<.32&&p.y>.79&&p.y<1.05&&p.z>.21&&p.z<.52,'wrist left handlebar');
    count++;
  }
  assert(count>0);
}
const sizes=[];
for(let lod=0;lod<=2;lod++){
  const model=buildAvatars({},null,true,lod);
  let t=0;
  function pose(action){
    player.action=action;
    model.update([player],t+=1/60,1/60);
    model.root.updateMatrixWorld(true);
    const body=model.actor('self').getObjectByName('body');
    body.skeleton.update();
    assert(body.skeleton.boneMatrices.every(Number.isFinite));
    return body;
  }
  const body=pose('idle'),geometry=body.geometry;
  sizes.push(checkBody(body));
  const bone=label=>body.skeleton.getBoneByName(label);
  if(!lod){
    for(const [expression,values] of [['closed',[0,1,0,1]],['wink',[0,0,0,1]],['open',[0,0,0,0]]]){
      player.expression=expression;
      assert.deepEqual(pose('idle').morphTargetInfluences,values);
    }
    player.expression='look';pose('idle');
    for(const s of [-1,1])assert(bone('眼睛'+s).rotation.y<-.15);
    delete player.expression;
  }
  for(const mode of ['walk','bike']){
    const positions=[];
    for(let i=0;i<120;i++){
      pose(mode);
      const shoe=bone('鞋1').position;
      positions.push(shoe.z);
      if(mode==='bike'){
        const bike=model.actor('self').getObjectByName('bike');
        assert(bike.visible);
        if(!lod&&i%30===0)checkHandlebar(bike);
        const pedal=bone('右踏板').position;
        assert(shoe.distanceTo(pedal)<.18);
      }
    }
    assert(Math.max(...positions)-Math.min(...positions)>.25,mode);
  }
  pose('wave');
  assert(!model.actor('self').getObjectByName('bike').visible);
  player.color++;
  assert.notEqual(pose('idle').geometry,geometry);
  assert(body.skeleton.boneInverses.every(m=>m.equals(new T.Matrix4())));
  player.color--;
  player.expression='open';
  assert.equal(checkBody(pose('idle')),sizes[lod]);
  delete player.expression;
}
assert(sizes[0]>sizes[1]&&sizes[1]>sizes[2]);
console.log('PASS Gen profile, all heights, weighted mesh, gait, pedal contact and wardrobe cache. Triangles:',sizes);
