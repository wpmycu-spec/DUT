// Exercise both atelier drawings through the same loader, studio and
// network wardrobe used for enrolment. Wheel contacts live in avatar_fit.
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path');
const T=require('../assets/three.min.js');
const {loadCharacters}=require('./character_fixture.cjs');
const read=name=>readFileSync(join(__dirname,'..','src',name+'.js'),'utf8');
const keys=['gentian','reen'];
const legacy=2|(5<<4)|(2<<7)|(5<<13)|(1<<16)|(1<<18)|(7<<20);

function wardrobe(cast){
  const source=read('awards');
  const saved=Function('CampusCast',source.slice(source.indexOf('function savedCharacter'),
    source.indexOf('function firstSave'))+'\nreturn savedCharacter')(cast);
  for(let h=0;h<8;h++){
    const look=legacy|(h<<10);
    const migrated=saved({look,extra:0,color:14});
    assert.equal(migrated.character,'gentian');
    assert.equal((migrated.look>>10)&7,h);
    assert.notEqual(saved({look,extra:1,color:14}).character,'gentian');
    assert.notEqual(saved({look,extra:0,color:15}).character,'gentian');
    assert.equal(saved({look,extra:0,color:14,enrolled:false}).character,'qinghe');
    assert.deepEqual(saved(migrated),migrated);
    for(const item of cast.list){
      const code=(item.look&~(7<<10))|(h<<10);
      const wire={look:code,color:item.color,extra:0};
      assert.equal(cast.forLook(code),item);
      assert.deepEqual(saved(wire),{character:item.key,...wire});
      assert.equal(saved({...wire,character:item.key}).look,code);
    }
  }
  assert.equal(saved({midolan:true}).character,'midolan');
  assert.equal(cast.get('midolan').look&31,9);
  assert.deepEqual(keys.map(k=>cast.get(k).look&31),[10,11]);
}

function checkBody(mesh,lod){
  const {position,skinWeight,skinIndex,color,uv}=mesh.geometry.attributes;
  for(const a of [skinWeight,skinIndex,color,uv])assert.equal(a.count,position.count);
  const bones=mesh.skeleton.bones,groups=new Set(),point=new T.Vector3(),rest=new T.Vector3();
  let painted=0,outline=0;
  for(let i=0;i<position.count;i++){
    let sum=0;
    for(let j=0;j<4;j++){
      const v=skinWeight.array[4*i+j];
      if(!v)continue;
      const name=bones[skinIndex.array[4*i+j]].name;
      groups.add(name);sum+=v;
    }
    assert.equal(sum,255);
    rest.fromBufferAttribute(position,i);
    assert(mesh.getVertexPosition(i,point).distanceTo(rest)<.0001,'neutral pose moved a fitting');
    if(rest.y<.055){
      assert.equal(bones[skinIndex.getX(i)].name,rest.x<0?'ShoeR':'ShoeL');
    }
    painted+=+(uv.getX(i)>0);outline+=+(uv.getX(i)<-.5);
  }
  for(const k of ['EyeL','EyeR','ShoeL','ShoeR','HandL','HandR','Skull',
    mesh.name==='gentian'?'Tips':'Curl'])assert(groups.has(k),mesh.name+' lost '+k);
  assert(painted>80);
  assert(lod?outline===0:outline>100);
  assert(groups.size>49);
  assert(mesh.geometry.index.array.every(i=>i<position.count));
  return mesh.geometry.index.count/3;
}

function preview(cast,build,key,lod){
  const model=build({},null,true,lod),info=cast.get(key),dt=1/60;
  const player={id:'self',x:0,y:0,z:0,yaw:0,look:info.look,color:info.color,
    character:key,extra:0,expression:'open'};
  let t=0;
  function pose(action){
    player.action=player.motion=action;
    model.update([player],t+=dt,dt);
    const root=model.actor('self'),body=root.getObjectByName(key);
    root.updateMatrixWorld(true);body.skeleton.update();
    assert(body.skeleton.boneMatrices.every(Number.isFinite));
    return body;
  }
  const body=pose('idle'),count=checkBody(body,lod);
  const matrix=k=>body.skeleton.getBoneByName(k).matrixWorld;
  if(!lod){
    for(const [expression,values] of [['closed',[0,1,0,1]],['wink',[0,0,0,1]],['open',[0,0,0,0]]]){
      player.expression=expression;
      assert.deepEqual(pose('idle').morphTargetInfluences,values);
    }
    player.expression='look';pose('idle');
    for(const side of ['L','R'])assert(matrix('Eye'+side).elements[8]<-.15);
  }
  delete player.expression;
  for(const mode of ['walk','run','bike']){
    const positions=[];
    for(let i=0;i<120;i++){
      pose(mode);
      positions.push(matrix('ShoeL').elements[14]);
      assert.equal(!!model.actor('self').getObjectByName('bike')?.visible,mode==='bike');
    }
    assert(Math.max(...positions)-Math.min(...positions)>.25,key+' '+mode+' stride');
  }
  for(const mode of ['idle','wave','photo','cheer','heart','jump','sit','crouch']){
    for(let i=0;i<36;i++)pose(mode);
    assert(!model.actor('self').getObjectByName('bike')?.visible);
    const bounds=new T.Box3().setFromObject(body,true);
    assert(bounds.min.y>-.018&&bounds.max.y<2.5&&bounds.max.y>.85,
      [key,lod,mode,bounds.min.y,bounds.max.y].join(' '));
  }
  model.dispose();
  return count;
}

function sharing(cast,key){
  const a=cast.actor(key,{studio:true}),b=cast.actor(key,{studio:true});
  const g=a.skin.geometry;
  assert.equal(b.skin.geometry,g);
  assert.notEqual(a.skin.skeleton,b.skin.skeleton);
  a.pose({expression:'closed'});b.pose({expression:'open'});
  assert.deepEqual(a.skin.morphTargetInfluences,[0,1,0,1]);
  assert.deepEqual(b.skin.morphTargetInfluences,[0,0,0,0]);
  let releases=0;
  g.addEventListener('dispose',()=>releases++);
  for(const level of [1,2,3,0]){
    b.level(level);b.pose({expression:'wink'});
    assert.equal(g===b.skin.geometry,level===0);
    assert.equal(releases,0);
  }
  assert.deepEqual(b.skin.morphTargetInfluences,[0,0,0,1]);
  b.dispose();assert.equal(releases,0);
  a.dispose();a.dispose();assert.equal(releases,1);
}

loadCharacters(undefined,{guests:true}).then(cast=>{
  const build=Function('THREE','CampusCast',read('avatar')+'\nreturn buildAvatars')(T,cast);
  wardrobe(cast);
  for(const key of keys){
    const sizes=[0,1,2].map(lod=>preview(cast,build,key,lod));
    assert(sizes[0]>sizes[1]&&sizes[1]>sizes[2]);
    sharing(cast,key);
    console.log('PASS',key,'wardrobe, fitting, expression, gait, gear, peer and LODs',sizes);
  }
}).catch(error=>{console.error(error);process.exitCode=1});
