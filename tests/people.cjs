/* Run with node tests/people.cjs. Uses the bundled three.js distribution.
 * Targets the CPU pose code, independent of browser, camera framerate or server.
 * Uses the production character archive, controllers and campus street map.
 */
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const project=join(__dirname,'..');
const T=require(join(project,'assets','three.min.js'));
function test(CampusCast){
const limbs=Function(readFileSync(join(project,'src','wedding.js'),'utf8')+
  '\nreturn [campusJoint,campusArm,campusLeg]')();
const runtime=(...args)=>Function('CampusCast','campusJoint','campusArm','campusLeg',...args)
  .bind(null,CampusCast,...limbs);
const source=['avatar','guards','cats','catcalling']
  .map(name=>readFileSync(join(project,'src',name+'.js'),'utf8')).join('\n');
const createCast=runtime('THREE','roadHash','waters','overlaps','quality','mode','reduceMotion',source+
  '\nreturn {buildAvatars,buildCats,buildGuards,decodeStyle,styleWith,quarrels,studentDyes}'
);
const cast=(quality,mode,reduceMotion)=>createCast(T,{at:()=>[]},{},()=>false,quality,mode,reduceMotion);
const {buildAvatars,buildCats,buildGuards,decodeStyle,styleWith,quarrels,studentDyes}=cast(1);

function fixture(floor=()=>0){
  const scene=new T.Scene(),ticks=[];
  return {
    floor,scene,free:()=>true,add:obj=>scene.add(obj),tick:cb=>ticks.push(cb),
    traffic:{players:[],blocked:()=>false},
    advance(t,dt,ctx){
      for(const tick of ticks)tick(t,dt,ctx);
      scene.updateMatrixWorld(true);
    }
  };
}
const actor={id:'self',x:0,y:0,z:0,yaw:0,room:'',color:0,extra:0,look:0,action:'idle'};
const poses=['idle','walk','run','bike','crouch','jump','wave','heart','sit','cheer','photo'];
function bodies(root){
  const list=[];
  root.traverseVisible(m=>{if(m.isSkinnedMesh&&m.userData.campusCast===m.name)list.push(m)});
  return list;
}
function jointAt(mesh,name,...xyz){
  return new T.Vector3(...xyz).applyMatrix4(mesh.skeleton.getBoneByName(name).matrixWorld).applyMatrix4(mesh.matrixWorld);
}
function bodyOf(root){
  const list=bodies(root);
  assert.equal(list.length,1,'expected one visible campus model');
  return list[0];
}
// Map a fitted wrist back to the grip mark on a rigid prop. The heart
// seats 21 mm inside the palm and the shutter sits above the curled index.
// Measure the hand length from the current skin, not a model-wide height.
function gripPoint(mesh,side,prop){
  const wrist=jointAt(mesh,'Hand'+side),left=side==='L';
  if(prop==='录取通知书')return wrist;
  const knuckle=jointAt(mesh,'Knuckles'+side);
  const length=wrist.distanceTo(knuckle)/mesh.matrixWorld.getMaxScaleOnAxis();
  const pad=prop==='爱心'?[left?-.021:.021,0,-.007]:[0,Math.max(0,length-.059)+(left?.006:0),0];
  return wrist.add(jointAt(mesh,'Torso',...pad).sub(jointAt(mesh,'Torso')));
}
function faceOf(mesh){
  const shader={vertexShader:'',fragmentShader:'',uniforms:{}};
  mesh.material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.castNight,CampusCast.night);
  return shader.uniforms.castFace.value;
}
function checkSkeletons(root){
  let n=0;
  root.updateMatrixWorld(true);
  root.traverseVisible(obj=>{
    if(!obj.isSkinnedMesh)return;
    // The silhouette and painted surface share one skin.
    if(!obj.userData.campusCast||obj.userData.campusCast===obj.name)n++;
    const g=obj.geometry.attributes;
    assert(g.position.count>0);
    assert.equal(g.position.count,g.color.count);
    assert.equal(g.position.count,g.skinIndex.count);
    obj.skeleton.update();
    assert(obj.skeleton.boneMatrices.every(Number.isFinite),obj.name+' pose');
  });
  return n;
}

function preview(){
  // An isolated studio must never add actors or shadows to the campus.
  const campus=new Proxy({},{get(_,k){assert.fail('preview accessed world.'+String(k))}});
  const a=buildAvatars(campus,null,true);
  let n=0;
  for(let extra=0;extra<4;extra++)for(let color=0;color<32;color++)for(const action of poses){
    const person=CampusCast.residents[(4*color+extra)%CampusCast.residents.length];
    a.update([{...actor,look:person.look,color,extra,action}],n++/60,1/60);
    const top=a.top(actor.id);
    assert(top>1&&top<2.5);
    assert.equal(bodyOf(a.root).name,person.key,'load the selected outfit as one model');
    assert.equal(!!a.root.getObjectByName('bike')?.visible,action==='bike');
    assert(checkSkeletons(a.root)>0);
  }
  assert.equal(n,1408);
  for(let i=0;i<96;i++){
    const look=(i*358747+0x7fffff)&0x7fffff;
    let packed=0;
    for(const [key,k] of Object.entries(decodeStyle(look)))packed=styleWith(packed,key,k);
    assert.equal(packed,look);
    a.update([{...actor,look,extra:i&3,color:i&31,action:poses[i%poses.length]}],i/30);
    assert.equal(bodyOf(a.root).name,CampusCast.forLook(look).key,'legacy peer wardrobe');
    assert(checkSkeletons(a.root)>0);
  }
  for(const who of ['qinghe','chenzhou'])for(const costume of ['gown','suit','graduate','fresh']){
    const person=CampusCast.get(who);
    const key={gown:'bride',suit:'groom',graduate:person.male?'graduate':'alumna',fresh:who}[costume];
    for(const hatAway of [false,true]){
      a.update([{...actor,look:person.look,costume,hatAway,color:27}],3);
      const model=bodyOf(a.root);
      assert.equal(model.name,key);
      const cap=model.skeleton.getBoneByName('CapTop');
      assert.equal(!!cap,costume==='graduate');
      if(cap)assert.equal(cap.matrixWorld.determinant()>.5,!hatAway);
      assert.equal(!!a.root.getObjectByName('letter')?.visible,costume==='fresh');
      checkSkeletons(a.root);
    }
  }
  a.update([]);assert(!a.root.visible);a.dispose();
  console.log('Preview poses',n,'with 96 additional appearances and 4 photo outfits');
}

// Measure the rendered face, sole and crown independently of the name tag.
// The cast has four levels, with a shared outline only at portrait distance.
function studentScale(){
  const b=fixture(),a=buildAvatars(b),id='classmate';
  const cam=new T.PerspectiveCamera(61,1.75,.045,180),reflection=cam.clone(),point=new T.Vector3();
  const at=(joint,...p)=>new T.Vector3(...p).applyMatrix4(a.actor(id).getObjectByName(joint).matrixWorld);
  const previous=new Map();
  let frames=0;
  for(const distance of [4,26,44,66]){
    cam.position.set(0,1.66,distance);cam.lookAt(0,.96,0);cam.updateMatrixWorld();
    reflection.position.set(0,-1.66,distance);
    reflection.up.set(0,-1,0);reflection.lookAt(0,-.96,0);reflection.updateMatrixWorld();
    b.advance(1,.016,{camera:cam,night:0});
    for(const [i,person] of CampusCast.residents.entries()){
      const size=studentDyes.height[i%8]/165;
      const p={...actor,id,look:styleWith(person.look,'height',i%8)};
      const pose=action=>{
        a.update([{...p,action}],2,.033);
        a.root.updateMatrixWorld(true);frames++;
      };
      pose('idle');
      const body=bodyOf(a.actor(id)),rig=body.skeleton;
      assert.equal(body.name,person.key);
      rig.update();
      const {skinIndex:skin,paint,uv}=body.geometry.attributes;
      assert.equal(paint.count,skin.count);assert.equal(uv.count,skin.count);
      assert(skin.count<(previous.get(body.name)??Infinity),'missing level of detail');
      previous.set(body.name,skin.count);
      const outline=body.parent.getObjectByName(body.name+' · 描边');
      assert.equal(!!outline,distance===4);
      if(outline){
        assert.equal(outline.geometry,body.geometry);assert.equal(outline.skeleton,rig);
        assert(body.material.map&&body.material.vertexColors);
        for(const tag of [0,1,2,3,6])assert(paint.array.includes(tag),'missing portrait part '+tag);
      }
      let top=-Infinity,sole=Infinity,chin=Infinity;
      const eyes=[new T.Vector3(),new T.Vector3()],n=[0,0];
      for(let k=0;k<skin.count;k++){
        body.getVertexPosition(k,point).applyMatrix4(body.matrixWorld);
        top=Math.max(top,point.y);sole=Math.min(sole,point.y);
        if(rig.bones[skin.getX(k)].name!=='Skull')continue;
        if(paint.getX(k)===1)chin=Math.min(chin,point.y);
        if(paint.getX(k)===2){
          const side=+(body.geometry.attributes.position.getX(k)>0);
          eyes[side].add(point);n[side]++;
        }
      }
      for(let j=0;j<2;j++){
        assert(n[j]>10,'missing iris');
        eyes[j].divideScalar(n[j]);
      }
      const eye=eyes[0].clone().lerp(eyes[1],.5);
      assert(eye.y/size>1.42&&eye.y/size<1.55,'standing eye level');
      assert(Math.abs(eyes[1].y-eyes[0].y)<.014&&eyes[1].distanceTo(eyes[0])/size>.04,'detached eye');
      const offset=faceOf(body).x+rig.boneInverses[rig.bones.indexOf(rig.getBoneByName('Skull'))].elements[13];
      assert(Math.abs(jointAt(body,'Skull',0,offset,.08).y-eye.y)<.009,'blink pivot outside eyelid');
      assert(Math.abs(sole)<.01&&top/size>1.61&&top/size<1.72,'standing height at '+distance+' m');
      assert((eye.y-chin)/size<.136&&chin<eye.y-.07*size,'oversized jaw');
      assert(top>eye.y+.088*size&&top<a.top(id)+.019&&a.top(id)-top<.05,'name above the hair');
      for(const camera of [cam,reflection]){
        const frustum=new T.Frustum().setFromProjectionMatrix(
          new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
        assert(frustum.intersectsObject(body),'lost player in normal or reflected view');
      }
      pose('heart');
      assert(gripPoint(body,'L','爱心').distanceTo(at('爱心',.116,-.025,-.005))<.022,'heart grip');
      pose('photo');
      assert(gripPoint(body,'L','相机').distanceTo(at('相机',.129,0,.002))<.015,'camera grip');
      const view=jointAt(body,'Skull',0,offset,.08);
      assert(Math.abs(view.y-at('相机').y)<.055,'lowered viewfinder');
      assert(view.distanceTo(at('相机',0,.04,-.045))<.09,'viewfinder too far away');
    }
  }
  console.log('Student stature, mirror, accessories and photo props',frames,'frames');
}

function portraits(){
  const mode={kind:'wed'},a=cast(1,mode).buildAvatars(fixture());
  // Include consecutive ids as generated by camera.js plus an intentional
  // cheer. Only that expression should close the eyes at exposure time.
  const group=Array.from({length:30},(_,i)=>({...actor,id:'photo:classmate:'+i,
    x:i%10-5,z:Math.floor(i/10),action:i<8?'wave':i<16?'heart':i<22?'crouch':'idle',
    look:CampusCast.residents[i%CampusCast.residents.length].look}));
  group.at(-1).action='cheer';
  const faces=new Map();
  let spread=0;
  for(let n=0;n<120;n++){
    mode.kind=n<60?'wed':'camera';
    a.update(group,n/12,1/12);a.root.updateMatrixWorld(true);
    const hands=[];
    for(const p of group){
      const mesh=bodyOf(a.actor(p.id));
      if(!faces.has(mesh))faces.set(mesh,faceOf(mesh));
      assert.equal(faces.get(mesh).y,p.action==='cheer'?1:0,'unexpected eye closure in class photo');
      if(p.action==='wave')hands.push(jointAt(mesh,'HandL').x-p.x);
    }
    spread=Math.max(spread,Math.max(...hands)-Math.min(...hands));
  }
  assert(spread>.155,'neighbours all waving in sync');

  // Track both hands through the pulse of the heart, the tilt of the
  // letter and each shutter cycle. Also check free reaches and desk height.
  const props=[
    ['heart','爱心',.116,-.025,-.005],['photo','相机',.129,0,.002],
    ['idle','录取通知书',.248,-.066,.014],['jump'],['cheer'],['crouch'],['sit']
  ];
  const models=props.map(([action],i)=>({...actor,id:i,x:i,yaw:i*.21,action,
    costume:action==='idle'?'fresh':'',studying:action==='sit',
    // The wrist depth follows the wearer's knuckle length.
    look:action==='idle'?styleWith(CampusCast.get('linyue').look,'height',i):i<<10}));
  for(let n=0;n<60;n++){
    a.update(models,n/24,1/24);
    a.root.updateMatrixWorld(true);
    for(const p of models){
      const bone=name=>a.actor(p.id).getObjectByName(name);
      const at=(name,...xyz)=>new T.Vector3(...xyz).applyMatrix4(bone(name).matrixWorld);
      const [,prop,x,y,z]=props[p.id],mesh=bodyOf(a.actor(p.id));
      for(const u of [-1,1]){
        const elbow=bone('小臂'+u).position;
        assert(Math.abs(elbow.distanceTo(bone('手'+u).position)-.244)<.002,'forearm stretched');
        assert(Math.abs(elbow.distanceTo(bone('衣袖'+u).position)-.272)<.002,'upper arm stretched');
        const side=u>0?'L':'R',hand=jointAt(mesh,'Hand'+side),forearm=jointAt(mesh,'Lower'+side);
        const length=hand.distanceTo(forearm)/a.actor(p.id).scale.x;
        assert(length>.195&&length<.285,'deformed forearm');
        if(prop){
          const target=at(prop,u*x,y,z);
          assert(at('手'+u).distanceTo(target)<.001,'controller lost '+prop);
          assert(gripPoint(mesh,side,prop).distanceTo(target)<.001,'lost grip on '+prop);
        }
        if(p.studying)assert(forearm.y>.85,'elbow below desk');
      }
      if(p.action==='photo'){
        // Project the actual right iris through the skin. A hidden helper
        // bone would stay put even if the mesh lost the camera altogether.
        const {position,paint}=mesh.geometry.attributes,eye=new T.Vector3(),pt=new T.Vector3();
        mesh.skeleton.update();
        let count=0;
        for(let j=0;j<paint.count;j++)if(paint.getX(j)===2&&position.getX(j)<0){
          eye.add(mesh.getVertexPosition(j,pt));count++;
        }
        assert(count>0,'missing right eye');
        eye.divideScalar(count).applyMatrix4(mesh.matrixWorld);
        assert(eye.distanceTo(at('相机',0,.04,-.045))<.09,'viewfinder too far away');
      }
    }
  }
  console.log('30-person portraits, independent gestures and two-handed prop grips');
}

function restingHands(){
  let still=false;
  const a=cast(1,null,()=>still).buildAvatars(fixture());
  const dt=1/30;
  // Legacy strap bits may no longer pull an arm away from the tailored
  // outfit. Track the actual detached hand instead of a controller hint.
  for(const who of CampusCast.residents){
    const p={...actor,character:who.key};
    let previous;
    for(let frame=0;frame<420;frame++){
      p.look=(frame%4)<<16;
      a.update([p],frame*dt,dt);a.root.updateMatrixWorld(true);
      const mesh=bodyOf(a.root),hand=jointAt(mesh,'HandR');
      if(previous)assert(hand.distanceTo(previous)<.1,'idle hand jumped');
      assert(hand.y<1.03&&hand.y>.67&&hand.x<-.11,'hand reached for missing strap');
      previous=hand;
    }
  }
  still=true;
  const p={...actor};
  a.update([p],0,dt);
  const hand=()=>jointAt(bodyOf(a.root),'HandR'),fixed=hand();
  for(let n=1;n<=50;n++){
    a.update([p],n*.31,dt);
    assert(hand().distanceTo(fixed)<1e-6,'idle motion despite reduced motion');
  }
  console.log('Idle fitted hands and reduced motion');
}

function locomotion(){
  // 24.6% plane, curved paths, three time steps and a heading wrap at ±π.
  const gx=.233,gz=-.08,plane=(x,z)=>8+x*gx+z*gz;
  const b=fixture(plane),a=buildAvatars(b),p={...actor},v=new T.Vector3();
  let clock=0,legFrames=0,rideFrames=0;
  const bones=new Map();
  function frame(dt){
    clock+=dt;
    a.update([p],clock,dt);
    a.root.updateMatrixWorld(true);
    const body=bodyOf(a.root);
    a.actor(p.id).traverse(b=>{if(b.isBone)bones.set(b.name,b)});
    body.skeleton.update();
    assert(body.skeleton.boneMatrices.every(Number.isFinite),p.action);
    return body;
  }
  function point(name,x=0,y=0,z=0){
    return new T.Vector3(x,y,z).applyMatrix4(bones.get(name).matrixWorld);
  }
  // Test real sole vertices, independent of the contact probes used in-game.
  let shoeGeometry,indices;
  function checkShoes(body){
    if(shoeGeometry!==body.geometry){
      shoeGeometry=body.geometry;
      indices=[];
      const idx=shoeGeometry.attributes.skinIndex;
      for(let j=0;j<idx.count;j++){
        if(body.skeleton.bones[idx.getX(j)].name.startsWith('Shoe'))indices.push(j);
      }
      assert(indices.length>10);
    }
    let low=Infinity;
    for(const i of indices){
      body.getVertexPosition(i,v).applyMatrix4(body.matrixWorld);
      low=Math.min(low,v.y-b.floor(v.x,v.z));
    }
    assert(low>-.005&&low<.16,'shoe height '+low);
    if(p.action==='idle')assert(low<.004);
    legFrames++;
  }
  let bank=0,steer=0;
  for(const action of ['idle','walk','run','bike','fly']){
    p.action=action==='fly'?'idle':action;
    p.flying=action==='fly';
    const speed=({idle:0,walk:1.49,run:5.3,bike:7.43,fly:72})[action];
    for(let k=0;k<240;k++){
      const dt=[1/60,1/30,1/22][Math.floor(k/80)];
      p.look=(Math.floor(k/30)%8)<<10;
      p.yaw=Math.atan2(Math.sin(k*.045),Math.cos(k*.045));
      p.x+=Math.sin(p.yaw)*speed*dt;p.z+=Math.cos(p.yaw)*speed*dt;
      p.y=plane(p.x,p.z)+(p.flying?18:0);
      const body=frame(dt);
      if(p.flying){
        assert.equal(a.root.getObjectByName('同学脚下的影子').count,0);
        assert(point('手1').distanceTo(point('手-1'))>1);
        assert(a.top(p.id)>p.y+1);
      }else if(action==='bike'){
        for(const sign of [-1,1]){
          const shoe=point('鞋'+sign,0,-.0905,.048);
          const pedal=point(sign<0?'左踏板':'右踏板',0,.0195,0);
          assert(shoe.distanceTo(pedal)<.0001,'foot left pedal');
          const ankle=point('鞋'+sign),toe=point('鞋'+sign,0,0,.14);
          const angle=point('小腿'+sign).sub(ankle).angleTo(toe.sub(ankle))*180/Math.PI;
          assert(angle>50&&angle<143,'rider ankle folded '+angle);
          const grip=point('转向柱',sign*.219,.907,.386);
          assert(grip.distanceTo(point('手'+sign))<.0001,'hand left grip');
        }
        for(const name of ['前轮','后轮']){
          // Minimum plane distance of a circle after steering, pitch and roll.
          const w=point(name),e=bones.get(name).matrixWorld.elements;
          const y=e[5]-gx*e[4]-gz*e[6],z=e[9]-gx*e[8]-gz*e[10];
          const gap=w.y-plane(w.x,w.z)-.317*Math.hypot(y,z);
          assert(Math.abs(gap)<.004,'wheel clearance '+gap);
        }
        steer=Math.max(steer,Math.abs(bones.get('转向柱').rotation.y));
        bank=Math.max(bank,Math.abs(a.actor(p.id).rotation.z));
        rideFrames++;
      }else checkShoes(body);
    }
  }
  assert(steer>.2&&steer<.42);
  assert(bank>.1&&bank<.19);
  b.floor=x=>.158*Math.min(13,Math.max(0,Math.floor(x/.334)));
  Object.assign(p,actor,{action:'walk',flying:false});
  for(const direction of [1,-1])for(let i=0;i<=150;i++){
    p.x=direction===1?i*.04-1:5-i*.04;p.yaw=direction*Math.PI/2;
    const h=b.floor(p.x,p.z);
    p.y=i?p.y+(h-p.y)*(1-Math.exp(-.025*32)):h;
    checkShoes(frame(.025));
  }
  console.log('Grounded frames',legFrames,'riding',rideFrames,'flying',240);
}

// Sample the rendered rig, independently of the action clocks. A copied
// appearance can change height, but the chair and crank stay full size.
function gestures(){
  const a=buildAvatars(fixture()),p={...actor};
  let t=0,checks=0;
  const bone=name=>a.actor(p.id).getObjectByName(name);
  const delta=(v,u)=>Math.atan2(Math.sin(v-u),Math.cos(v-u));
  for(const hz of [22,30,60])for(const height of [1,7]){
    const dt=1/hz;
    function pose(action,speed=0){
      p.action=action;p.z+=dt*speed;
      a.update([p],t+=dt,dt);a.root.updateMatrixWorld(true);checks++;
    }
    a.update([],t,dt);p.look=height<<10;
    pose('idle');
    const stance=[bone('鞋-1'),bone('鞋1')].map(b=>b.position.clone());
    let last=bone('手1').position.clone(),low=Infinity,high=-Infinity;
    for(let i=0;i<2*hz;i++){
      pose(i<1.5*hz?'wave':'idle');
      const hand=bone('手1').position;
      assert(hand.distanceTo(last)<7/hz,'abrupt hand lift or release');
      last.copy(hand);
      if(i>=hz*.42&&i<hz*1.5){
        assert(hand.y>.62,'hand did not reach head height');
        const mesh=bodyOf(a.root);
        assert(jointAt(mesh,'HandL').y>jointAt(mesh,'Skull').y-.09,'rendered wave did not reach head height');
        const reach=hand.distanceTo(bone('小臂1').position);
        assert(reach>.23&&reach<.25,'wave stretched the forearm');
        low=Math.min(low,hand.x);high=Math.max(high,hand.x);
      }
    }
    assert(high-low>.15&&last.y<0,'missing sweep or incomplete release');
    p.activity='休息';
    let lean=0;
    for(let i=0;i<hz;i++){
      pose('sit');
      const body=bone('衣身');
      lean=Math.max(lean,body.rotation.x);
      if(!i)assert(body.position.z>.21&&body.position.y>.58,'started inside bench');
      for(const side of [-1,1]){
        const ankle=bone('鞋'+side).position;
        assert(ankle.z>.23&&Math.abs(ankle.y-.091)<.003,'bench shoe left its support');
      }
    }
    const body=bone('衣身');
    assert(lean>.21&&body.rotation.x<.1&&body.position.y<.53,'missing seated weight shift');
    p.activity='';
    for(let i=0;i<hz*.5;i++)pose('idle');
    assert(body.position.y>.59);
    for(const [i,u] of [-1,1].entries())assert(bone('鞋'+u).position.distanceTo(stance[i])<.001);

    pose('bike');
    const crank=bone('曲柄'),tyre=bone('前轮');
    let bank=0;
    for(let i=0;i<hz;i++){
      const c=crank.rotation.x,r=tyre.rotation.x;
      pose('bike',12);
      const rpm=delta(crank.rotation.x,c)*hz*60/(2*Math.PI);
      assert(rpm>60&&rpm<120,'excessive pedal cadence');
      assert(Math.abs(delta(tyre.rotation.x,r)*.317-12/hz)<1e-5,'tyre slip');
      bank=Math.max(bank,Math.abs(body.rotation.z));
    }
    const stopped=crank.rotation.x;
    for(let i=0;i<hz;i++)pose('bike');
    assert(bank>.018&&Math.abs(body.rotation.z)<.002,'pedalling continued at rest');
    assert(Math.abs(delta(crank.rotation.x,stopped))<1e-6);
  }
  console.log('Wave, bench and cycling transitions',checks,'frames');
}

function handlebars(){
  const b=fixture(),a=buildAvatars(b),grip=a.handlebar,mesh=grip.children[0];
  const camera=new T.PerspectiveCamera(61,1,.045,500),v=new T.Vector3(),c=new T.Color();
  // Each rider has a fitted sleeve and a shaded hand. Test the visible
  // index range only, including a switch back to a bare wrist.
  const cuts={
    qinghe:[0xffe8dc,0xa6c9fa],xiacheng:[0xffe2cf,0xff9b46],linyue:[0xf7c49e,0x292932],
    yuning:[0xffe9de,0xfff7e8],chenzhou:[0xffe3d0,0x714632],zhixia:[0xffe7da],
    jiangxu:[0xffe4d5,0x222536],taotao:[0xffd8c4,0xfff3ea],wenyu:[0xf3ba92,0xef8930],
    midolan:[0xf5efff,0x27222d],gentian:[0x151420,0x191824],reen:[0xffeadf,0x393048],
    glm:[0xffe7e3,0xf7f2ff],
    graduate:[0xffe3d0,0x222337],alumna:[0xffe8dc,0x23243e],
    groom:[0xffe3d0,0x1e2a48],bride:[0xffe9de,0xfffff3]
  };
  const riders=CampusCast.list.map(c=>[c.key,c.key,'']);
  riders.push(['graduate','chenzhou','graduate'],['alumna','qinghe','graduate'],
    ['groom','chenzhou','suit'],['bride','qinghe','gown']);
  grip.visible=true;
  let views=0;
  for(const aspect of [.461,1.57,2.19])for(const fov of [46,64,88]){
    camera.aspect=aspect;
    camera.fov=fov;
    camera.updateProjectionMatrix();
    const widths=new Map();
    for(const [key,character,costume] of riders){
      const person={...actor,look:CampusCast.get(character).look,action:'bike',costume};
      b.advance(views/30,1/30,{camera,person});
      const {index,attributes:{position,color},drawRange:{count}}=mesh.geometry;
      assert(count<=index.count&&count%3===0);
      widths.set(key,count);
      const [base,trim]=cuts[key],active=new Set(index.array.subarray(0,count));
      let visible=0,skin=0,cuff=0;
      for(const i of active){
        const ink=c.fromBufferAttribute(color,i).getHex();
        if(ink===trim)cuff++;
        if(ink!==base)continue;
        skin++;
        v.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld).project(camera);
        if(Math.abs(v.x)>1||Math.abs(v.y)>1)continue;
        assert(Math.abs(v.z)<=1,'handlebar near clipping');
        visible++;
      }
      assert(skin>0&&visible>skin*.5,key+' hands outside field of view');
      if(trim)assert(cuff>0,key+' missing wrist trim');
      views++;
    }
    assert(widths.get('zhixia')<widths.get('qinghe'),'stale sleeves on bare hands');
  }
  console.log('First-person handlebar views',views);
}

function classroom(){
  const b=fixture(),a=buildAvatars(b);
  for(let height=0;height<8;height++){
    a.update([{...actor,action:'sit',studying:true,look:height<<10}],1);
    checkSkeletons(a.root);
    const hand=jointAt(bodyOf(a.root),'HandL');
    assert(Math.abs(hand.y-.916)<.018&&Math.abs(hand.z-.372)<.033);
  }
  const crowd=Array.from({length:54},(_,i)=>({
    ...actor,id:i,x:i%8-4,z:Math.floor(i/8)+3,color:i%32,action:'sit',studying:true,
    look:CampusCast.residents[i%CampusCast.residents.length].look
  }));
  const camera=new T.PerspectiveCamera(62,1.5,.05,200);
  for(const z of [0,47,0]){
    camera.position.set(0,1.65,z);
    b.advance(1,.016,{camera,night:0});
    a.update(crowd,1,.016);
    assert.equal(checkSkeletons(a.root),50);
    assert.equal(b.traffic.players.length,50);
    assert.equal(a.root.getObjectByName('同学脚下的影子').count,150);
  }
  // Low graphics quality must keep every reader, while reducing the
  // geometry of distant desks. Zooming in should bring the detail back.
  const low=fixture(),students=cast(0).buildAvatars(low);
  function triangles(root){
    let n=0;
    root.traverseVisible(o=>{if(o.isSkinnedMesh)n+=o.geometry.index.count/3});
    return n;
  }
  const normal=triangles(a.root);
  const light=CampusCast.night;
  faceOf(bodies(a.root)[0]);
  b.advance(1,.016,{camera,night:1});
  assert.equal(light.value,1);
  b.advance(1,.016,{camera,night:0});
  assert.equal(light.value,0);
  low.advance(1,.016,{camera,night:0});
  students.update(crowd,1,.016);
  assert.equal(checkSkeletons(students.root),50);
  const compact=triangles(students.root);
  assert(compact<normal);
  camera.fov=19;
  students.update(crowd,1.016,.016);
  assert(triangles(students.root)>compact);
  camera.fov=62;
  const actors=new Set(),geometries=new Set(),released=new Set();
  for(const m of bodies(a.root)){
    actors.add(m.parent.parent);geometries.add(m.geometry);
    m.material.addEventListener('dispose',()=>released.add(m));
  }
  assert.equal(actors.size,50);
  assert.equal(new Set(bodies(a.root).map(m=>m.skeleton)).size,50);
  a.update([]);assert.equal(b.traffic.players.length,0);
  assert.equal(released.size,50,'stale classroom materials');
  a.root.traverse(m=>assert(!m.isBone&&!m.isSkinnedMesh,'empty room updates hidden rigs'));
  a.update(crowd,1.032,.016);
  assert.equal(checkSkeletons(a.root),50);
  for(const mesh of bodies(a.root)){
    assert(actors.has(mesh.parent.parent),'lost a pooled actor');
    assert(geometries.has(mesh.geometry),'lost a cached classroom mesh');
  }
  console.log('Study positions at 8 heights and a 50-student room');
}

function gates(){
  const b=fixture(),guards=buildGuards(b);
  assert.equal(guards.length,9);
  assert.equal(new Set(guards.map(g=>g.id)).size,guards.length);
  for(const gate of ['west','south','north','east']){
    const staff=guards.filter(g=>g.gate===gate);
    assert(staff.length>=2);
    const {x,z}=staff[0],ctx={x,z:z+3,h:1.66,season:1};
    for(const g of staff)g.hello();
    b.advance(.1,.1,ctx);
    assert(staff.every(g=>g.duty==='salute'));
    // Use the rendered uniform, not the declared character height. Check
    // that the new cap still meets the fingertips on all nine attendants.
    const uniforms=bodies(b.scene);
    assert.equal(uniforms.length,staff.length);
    assert.deepEqual(new Set(uniforms.map(m=>m.name)),new Set(['guard','guardF']));
    for(const mesh of uniforms){
      mesh.skeleton.update();
      const {skinIndex,paint}=mesh.geometry.attributes,pt=new T.Vector3();
      // DUTC orders the portrait, hair and dressed body separately.
      // The top four neck rings use cheek paint and follow the skull.
      const hair=paint.array.indexOf(6);
      assert(hair>0,'missing guard hair');
      const brim=[],tip=[];
      let chin=Infinity,cap=-Infinity,neck=-Infinity,sole=Infinity;
      for(let i=0;i<skinIndex.count;i++){
        const name=mesh.skeleton.bones[skinIndex.getX(i)].name;
        const y=mesh.getVertexPosition(i,pt).applyMatrix4(mesh.matrixWorld).y;
        if(name==='Skull'){
          if(paint.getX(i)===1){
            if(i<hair)chin=Math.min(chin,y);
            else neck=Math.max(neck,y);
          }
          if(paint.getX(i)===0){brim.push(pt.clone());cap=Math.max(cap,y)}
        }
        if(name==='DigitsR')tip.push(pt.clone());
        if(name.startsWith('Shoe'))sole=Math.min(sole,y);
      }
      const heads=(cap-sole)/(cap-chin),eye=jointAt(mesh,'Skull',0,.045,.08).y;
      // Same salute, measured after the two individual jaw fits in #61.
      const expected=mesh.name==='guard'?7.23:7.63;
      assert(Math.abs(heads-expected)<.06&&eye>1.44&&eye<1.62,'attendant proportions');
      assert(neck>chin&&neck-chin<.08,'neck contact');
      assert(Math.abs(sole)<.006,'shoe contact');
      assert(tip.some(t=>brim.some(b=>b.y>eye&&t.distanceTo(b)<.009)),'missed salute');
    }
    ctx.season=3;
    for(let k=2;k<=20;k++){
      b.advance(k/10,.1,ctx);
      for(const mesh of bodies(b.scene)){
        for(const side of ['L','R']){
          const elbow=jointAt(mesh,'Lower'+side);
          for(const end of ['Upper','Hand']){
            const length=elbow.distanceTo(jointAt(mesh,end+side));
            assert(length>.195&&length<.32,'arm collapsed during greeting');
          }
        }
      }
    }
    assert(staff.every(g=>g.duty==='wave'));
    assert(checkSkeletons(b.scene)>=staff.length);
  }
  // A paused seek must choose the same wrist, turn and gesture as playback,
  // including reversing the action after the guide is already waving.
  const guide=guards.find(g=>g.id==='west-1');
  function welcome(t,dt=0,welcomeLine='welcome'){
    b.advance(51,dt,{x:guide.x-10,z:guide.z+2,h:1.67,season:1,welcomeTime:t,welcomeLine});
    const hands=[];
    for(const mesh of bodies(b.scene)){
      if(Math.abs(jointAt(mesh,'Skull').x-guide.x)>.5)continue;
      hands.push(jointAt(mesh,'HandR'));
    }
    assert.equal(hands.length,1);
    return hands[0]
  }
  const salute=welcome(.8),wave=welcome(2.1);
  assert(wave.distanceTo(salute)>.14);
  assert(welcome(.8).distanceTo(salute)<.001);
  let previous=salute;
  for(let i=49;i<=126;i++){
    const wrist=welcome(i/60,1/60);
    assert(wrist.y>1.39&&wrist.distanceTo(previous)<.04,'discontinuous greeting');
    previous=wrist
  }
  assert(wave.distanceTo(previous)<.001);
  welcome(1);assert(guide.speech>0,'学 in 新同学');
  welcome(1.75);assert(guide.speech>.8);
  welcome(1.75,0,'reunion');assert.equal(guide.speech,0);
  welcome(2,0,'reunion');assert(guide.speech>.8);
  welcome(2.25);assert.equal(guide.speech,0);
  welcome(-1.5);
  assert.equal(guide.speech,0);
  assert.equal(guide.duty,'guide');
  // A patrol may be several strides away by the time the player has read
  // the first answer. Keep the speaker still and facing the dialogue eye.
  const patrol=guards.find(g=>g.id==='south-2'),{x,z}=patrol;
  const conversation={x:x-2,z,h:1.51,season:1,speaker:patrol};
  patrol.hello();
  for(let i=0;i<110;i++){
    b.advance(60+i/10,.1,conversation);
    assert.equal(patrol.x,x);assert.equal(patrol.z,z);
    assert(Math.abs(patrol.yaw+Math.PI/2)<1e-6)
  }
  assert.equal(patrol.action,'idle');
  for(let i=0;i<35;i++)b.advance(71+i/10,.1,{...conversation,speaker:null});
  assert(Math.hypot(patrol.x-x,patrol.z-z)>.1,'patrol did not resume');
  console.log('Gate greetings and uniforms',guards.length);
}

function arrivals(){
  // Watch full strides on an incline. Measure the head and the actual
  // handle from the suitcase batch and the hand from the fitted skin.
  const floor=(x,z)=>.046*(x+93)+.055*(z-160),b=fixture(floor);
  b.g=floor;b.data={roads:[]};b.traffic.walkers=[];
  const source=readFileSync(join(project,'src','life.js'),'utf8');
  runtime('THREE','visualOptions','B',source+'\n buildLife(B);')(T,{},b);
  const instances=name=>{
    const mesh=b.scene.getObjectByName(name);
    return Array.from({length:mesh.count},(_,i)=>{
      const matrix=new T.Matrix4();
      mesh.getMatrixAt(i,matrix);
      return matrix.elements;
    });
  };
  const extent=(m,k)=>Math.hypot(m[k],m[k+1],m[k+2]);
  const submitted=new Map();
  let reused=0,changed=0,contact=0,maxGap=0;
  for(let i=0;i<48;i++){
    b.advance(i/20,.05,{x:-91.21,z:159.24,h:1.66,night:0,season:i%4});
    // Some view changes happen before the previous colours are consumed.
    // Replay only the actual dirty ranges into a simulated GPU buffer.
    if(i%5!==2)b.scene.traverseVisible(o=>{
      const a=o.instanceColor;
      if(!a||!o.count)return;
      const record=submitted.get(a)??{data:a.array.slice()};
      if(record.version===a.version)reused++;
      else{
        for(const {start,count} of a.updateRanges){
          assert(start>=0&&count>0&&start+count<=a.array.length);
          record.data.set(a.array.subarray(start,start+count),start);
        }
        record.version=a.version;changed++;a.clearUpdateRanges();
      }
      submitted.set(a,record);
      assert.deepEqual(record.data.subarray(0,o.count*3),a.array.subarray(0,o.count*3));
      // Packed rows carry the grid cell and sentinel until decoded.
      // Both encodings must yield an affine transform for every slot.
      const matrix=new T.Matrix4(),m=matrix.elements;
      for(let j=0;j<o.count;j++){
        if(o.packed){
          const scale=o.instanceMatrix.array[16*j+15];
          assert(scale===-1||scale===-4,'bad packed scale on '+o.name);
        }
        o.getMatrixAt(j,matrix);
        assert(m[3]===0&&m[7]===0&&m[11]===0&&m[15]===1);
      }
    });
    const arrivals=bodies(b.scene).filter(mesh=>b.traffic.walkers.some(w=>{
      const m=mesh.matrixWorld.elements;
      return w.luggage&&Math.hypot(w.x-m[12],w.z-m[14])<.005;
    }));
    assert.equal(arrivals.length,2);
    for(const mesh of arrivals){
      const head=jointAt(mesh,'Skull'),hip=jointAt(mesh,'Torso');
      const eye=head.y-floor(head.x,head.z);
      assert(eye>1.29&&eye<1.78&&head.distanceTo(hip)>.52&&head.distanceTo(hip)<.78,'street proportions');
    }
    // In fixed-point a basis vector can lose one unit per coordinate.
    // Test all three dimensions against the same scale, without dividing
    // by a short, quantised axis.
    const grips=instances('随身物件').filter(m=>{
      const size=extent(m,0)/.172,unit=Math.sqrt(3)/32768;
      return size>.84&&size<1.12&&Math.abs(extent(m,4)-size*.027)<2.2*unit&&
        Math.abs(extent(m,8)-size*.042)<1.25*unit;
    });
    assert.equal(grips.length,2);
    for(const mesh of arrivals){
      // Check contact against the actual 27 x 42 mm handle. The new
      // hand has separate phalanges and its wrist trails the grip.
      const wrist=jointAt(mesh,'HandL'),finger=jointAt(mesh,'KnucklesL');
      const bar=grips.find(m=>finger.distanceTo(new T.Vector3().fromArray(m,12))<.032);
      assert(bar&&wrist.distanceTo(finger)<.082,'lost suitcase grip');
      const axis=new T.Vector3().fromArray(bar).normalize(),centre=new T.Vector3().fromArray(bar,12);
      const index=mesh.geometry.attributes.skinIndex,point=new T.Vector3();
      mesh.skeleton.update();
      let gap=Infinity;
      for(let j=0;j<index.count;j++){
        if(!/^(Hand|Knuckles|Digits|Thumb)L$/.test(mesh.skeleton.bones[index.getX(j)].name))continue;
        mesh.getVertexPosition(j,point).applyMatrix4(mesh.matrixWorld).sub(centre);
        gap=Math.min(gap,point.addScaledVector(axis,-Math.max(-.073,Math.min(.073,point.dot(axis)))).length());
      }
      assert(gap<.016,'fingers outside handle');
    }
    // Sample the actual two leading tyre meshes in world space. Check
    // both the up-slope and down-slope end throughout a whole stride.
    const p=b.scene.getObjectByName('新生行李箱').geometry.attributes.position;
    const q=new T.Vector3(),frame=new T.Matrix4();
    for(const m of instances('新生行李箱')){
      frame.fromArray(m);
      for(const side of [-1,1]){
        let gap=Infinity;
        for(let j=0;j<p.count;j++){
          if(p.getY(j)>0||p.getZ(j)<.042||p.getX(j)*side<.08)continue;
          q.fromBufferAttribute(p,j).applyMatrix4(frame);
          gap=Math.min(gap,q.y-floor(q.x,q.z));
        }
        maxGap=Math.max(maxGap,Math.abs(gap));contact++;
        assert(Math.abs(gap)<.003,'case wheel off ground '+gap);
      }
    }
  }
  assert(reused>0&&changed>submitted.size);
  assert.equal(contact,192);
  console.log('Luggage tyres',contact,'on incline, maximum clearance mm',(maxGap*1000).toFixed(3));
  console.log('Arrival proportions, stable instance colours and suitcase grips on sloping pavement');
}

function calls(){
  const b=fixture();
  const spots=Array.from({length:18},(_,i)=>({name:'cat'+i,x:i*64,z:0,kind:i%8}));
  const cats=buildCats(b,spots);
  let n=0;
  for(const {i,j} of quarrels){
    const [x,z]=cats.loc(i),other=cats.loc(j);
    for(let k=0;k<250;k++){
      const level=Math.sin(.115*k);
      const site=cats.duet(i,j,k*.05,Math.max(0,level),Math.max(0,-level),12);
      assert(site);
      b.advance(k*.05,.05,{x,z:z+1.8,h:.59});
      assert.equal(checkSkeletons(b.scene),2);
      assert.equal(b.traffic.cats.length,2);
      n++;
    }
    cats.duet(-1);
    assert.deepEqual(cats.loc(i),[x,z]);
    assert.deepEqual(cats.loc(j),other);
  }
  console.log('Cat pairs',quarrels.length,'frames',n);
}


function residentAt(meshes,w){
  const mesh=meshes.find(m=>{
    const p=m.matrixWorld.elements;
    return Math.hypot(p[12]-w.x,p[14]-w.z)<.005;
  });
  assert(mesh,'missing resident at '+[w.x,w.z]);
  return mesh;
}

function ambientCrowd(){
  // An isolated block of parallel streets fits entirely within the active
  // traffic radius. Position changes must never choose a new subset of NPCs.
  const options={},b=fixture();
  const wardrobe=new Map(CampusCast.pedestrians.map(({key,outfit})=>[key,outfit||key]));
  const cut=id=>wardrobe.get(id.slice(0,id.lastIndexOf('-')));
  b.g=()=>0;
  b.data={roads:Array.from({length:9},(_,i)=>({
    id:700+i,w:8.2,p:[[1935,(i-4)*12],[2065,(i-4)*12]]
  }))};
  b.traffic.walkers=[];
  const script=readFileSync(join(project,'src','life.js'),'utf8');
  const scene=runtime('THREE','visualOptions','B',script+
    "\nlet activeScene='walk';buildLife(B);return s=>{activeScene=s}")(T,options,b);
  const wings=['海鸥飞羽','海鸥远翼'].map(name=>b.scene.getObjectByName(name));
  const sample=(crowd,x,z,t,character)=>{
    options.crowd=crowd;
    const person=character?{x,y:0,z,yaw:0,character,action:'idle'}:undefined;
    b.advance(t,.02,{x,z,h:8,night:0,season:1,person});
    // Match the actual residents by outfit and continuous model scale.
    // A pooled resident can be reattached in a different scene order.
    const meshes=bodies(b.scene);
    const identity=m=>m.name+'-'+m.matrixWorld.getMaxScaleOnAxis().toFixed(6);
    const ids=meshes.map(identity);
    assert.equal(new Set(ids).size,ids.length,'ambiguous residents in crowd fixture');
    assert(meshes.every(m=>m.name==='coach'||wardrobe.has(m.name)));
    assert.equal(meshes.filter(m=>m.name==='coach').length,x===202?1:0);
    const pairs=[];
    if(x===2000){
      const walkers=b.traffic.walkers;
      assert.equal(walkers.length,ids.length);
      const ordered=walkers.map(w=>identity(residentAt(meshes,w)));
      for(let i=1;i<walkers.length;i++){
        const p=walkers[i-1],q=walkers[i];
        if(p.role!==0||q.role!==0||p.speed!==q.speed||p.yaw!==q.yaw)continue;
        if(Math.abs(Math.hypot(p.x-q.x,p.z-q.z)-.81)<.001)pairs.push([ordered[i-1],ordered[i]]);
      }
      pairs.sort();
    }
    const birds=wings[0].count+wings[1].count;
    return {ids:ids.sort(),pairs,birds,riders:b.traffic.walkers.filter(p=>p.role===1).length,
      luggage:b.traffic.walkers.filter(p=>p.luggage).length};
  };
  const levels=[.25,.5,.75,1];
  const roads=levels.map(n=>sample(n,2000,0,3));
  assert(roads[3].ids.some(id=>id.startsWith('street-')),'street outfits missing from traffic');
  // Match rendered head pivots to pedestrians on level ground. Riders
  // sit on different frames and the tallest hats vary with the season.
  const heights=[],residents=bodies(b.scene);
  for(const p of b.traffic.walkers){
    if(p.role===0)heights.push(jointAt(residentAt(residents,p),'Skull').y-p.y);
  }
  const mean=heights.reduce((sum,h)=>sum+h,0)/heights.length;
  assert(heights.length>=16&&Math.abs(mean-1.51)<.025,'street students out of scale');
  assert(Math.max(...heights)-Math.min(...heights)>.12,'lost height variety');
  const track=levels.map(n=>sample(n,202,276,3));
  assert(track[3].birds>0);
  assert(roads[3].pairs.length>0);
  for(const [i,level] of levels.entries()){
    for(const [p,q] of roads[3].pairs){
      assert.equal(roads[i].ids.includes(p),roads[i].ids.includes(q),'separated walking companions');
    }
    assert.deepEqual(sample(level,2000,0,4.2),roads[i],'road cohort flicker');
    const runners=sample(level,202,276,4.2);
    assert.deepEqual(runners.ids,track[i].ids,'track cohort flicker');
    assert.equal(track[i].birds,track[3].birds,'seagulls must not be thinned');
    assert.equal(sample(level,-91.21,159.24,3).luggage,2,'lost a new arrival');
    for(const block of [roads,track]){
      const now=block[i].ids;
      assert(now.length>0);
      if(i){
        assert(now.length>block[i-1].ids.length);
        assert(block[i-1].ids.every(id=>now.includes(id)),'density replaced a retained person');
      }
    }
    if(i)assert(roads[i].riders>roads[i-1].riders);
  }
  assert.deepEqual(sample(undefined,2000,0,3),roads[3]);
  const canopy=b.scene.getObjectByName('遮阳伞');
  function umbrellas(rain){
    b.advance(3,.02,{x:2000,z:0,h:8,night:.32,season:0,rain});
    const open=b.traffic.walkers.filter(p=>p.umbrella);
    assert(open.every(p=>p.role===0&&!p.luggage&&p.gear!==2));
    assert.equal(canopy.count,open.length);
    assert(canopy.count<=canopy.instanceMatrix.count&&canopy.instanceMatrix.array.every(Number.isFinite));
    return open.map(p=>p.phase).sort();
  }
  assert.equal(umbrellas(0).length,0);
  const drizzle=umbrellas(.35),rain=umbrellas(1);
  assert(rain.length>drizzle.length&&drizzle.every(p=>rain.includes(p)));
  assert.deepEqual(umbrellas(.35),drizzle,'changed umbrella owners as the shower passed');
  assert.equal(umbrellas(0).length,0);
  options.handheld=true;
  const mobile=levels.map(n=>sample(n,2000,0,3));
  for(const [i,row] of mobile.entries()){
    assert.deepEqual(row,sample(levels[i],2000,0,4.2),'mobile density flicker');
    assert(row.ids.every(id=>roads[i].ids.includes(id)),'phone replaced an existing walker');
    assert.equal(row.riders,roads[i].riders);
    if(i)assert(mobile[i-1].ids.every(id=>row.ids.includes(id)));
    for(const [a,b] of roads[i].pairs)assert.equal(row.ids.includes(a),row.ids.includes(b));
  }
  assert.deepEqual(mobile[0],roads[0],'quiet streets became empty');
  for(const i of [2,3]){
    const less=(roads[i].ids.length-mobile[i].ids.length)/(roads[i].ids.length-roads[i].riders);
    assert(less>=.09&&less<=.26,'phone walking reduction '+less);
  }
  console.log('Walking groups on the same roads, desktop and phone',...[roads,mobile].map(list=>list.map(row=>row.ids.length-row.riders)));
  scene('ride');
  const film=sample(.25,2000,0,3);
  options.handheld=false;
  assert.deepEqual(film,sample(1,2000,0,3),'arrival film depends on density');
  assert.equal(film.riders,roads[3].riders,'lost a cyclist');
  const fraction=(film.ids.length-roads[3].ids.length)/(film.ids.length-film.riders);
  assert(fraction>=.06&&fraction<=.18,'ordinary walker reduction '+fraction);
  assert(roads[3].ids.every(id=>film.ids.includes(id)),'reseeded the street cast');
  for(const [a,b] of film.pairs)assert.equal(roads[3].ids.includes(a),roads[3].ids.includes(b));
  assert.deepEqual(sample(.25,202,276,3),track[3]);
  // Near and distant flocks each use one matrix per bird. Compare
  // both sets of transforms to an independent frustum over a full turn.
  const camera=new T.PerspectiveCamera(65,16/9,.18,1000);
  camera.position.set(202,8,276);
  let kept=0,dropped=0;
  for(let i=0;i<16;i++){
    camera.rotation.set(.16,i*Math.PI/8,0,'YXZ');camera.updateMatrixWorld();
    const frustum=new T.Frustum().setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    function flock(mirrorWater){
      b.advance(3+i/8,.02,{x:202,z:276,h:8,camera,season:1,night:0,mirrorWater});
      return wings.flatMap(mesh=>Array.from({length:mesh.count},
        (_,j)=>mesh.instanceMatrix.array.slice(j*16,j*16+16)))
    }
    const all=flock(undefined),main=flock(null);
    assert.deepEqual(flock({y:1}),all,'reflected gull lost a wing');
    assert.deepEqual(main,all.filter(m=>frustum.intersectsSphere(
      new T.Sphere(new T.Vector3().fromArray(m,12),1.52))));
    kept+=main.length;dropped+=all.length-main.length
  }
  assert(kept&&dropped);
  // All clients see the same street cast, including the player's own
  // model and its other colourways. Only paired NPCs avoid matching.
  scene('walk');
  const first=sample(1,2000,0,3,'glm');
  assert.deepEqual(first.ids,roads[3].ids);
  const visible=new Set(bodies(b.scene));
  for(const {key} of CampusCast.list){
    const now=sample(1,2000,0,3,key);
    assert.deepEqual(now.ids,first.ids,'local selection changed pedestrians: '+key);
    assert(bodies(b.scene).every(body=>visible.has(body)),'rebuilt an NPC on a wardrobe change');
    for(const [a,b] of now.pairs)assert.notEqual(cut(a),cut(b),'matching outfits in a pair');
    assert.deepEqual(sample(1,2000,0,3.02,key).ids,now.ids,'pedestrian changed on the next frame');
  }
  console.log('Gull instances across 16 directions',{kept,dropped});
  console.log('Crowd levels',roads.map(m=>m.ids.length),'including riders',roads.map(m=>m.riders),
    'runners',track.map(m=>m.ids.length));
}

function sidesteps(){
  // Trigger both a wide sidestep and a reversal on an otherwise empty
  // approach. Check the final body position after all steering passes.
  const code=readFileSync(join(project,'src','life.js'),'utf8');
  const dt=.082,ctx={x:2000,z:-8,h:1.68,night:0,season:1};
  const d=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
  function approach(){
    const b=fixture();
    b.g=()=>0;
    b.data={roads:[{id:705,w:8.2,p:[[1935,0],[2065,0]]}]};
    b.traffic.walkers=[];
    runtime('THREE','B',code+'\nbuildLife(B)')(T,b);
    b.advance(8,dt,ctx);
    const list=b.traffic.walkers;
    const p=list.find(a=>a.role===0&&Math.abs(a.x-2000)<58&&
      Math.abs(Math.cos(a.yaw))<.01&&list.every(v=>v===a||d(a,v)>4));
    assert(p,'no walker on test street');
    const u=Math.sin(p.yaw),v=Math.cos(p.yaw);
    return {b,p,u,v};
  }
  // A short chase camera passes over a walker at the lower frame edge.
  // Keep the visible crown until the near rectangle can cut into the head.
  {
    const {b,p,u,v}=approach();
    const camera=new T.PerspectiveCamera(80,1.61,.18,600);
    const x=p.x-.4*u,z=p.z-.4*v;
    function overhead(h,near=.18,first=false){
      const person={...actor,x:first?x:p.x+2.36*u,z:first?z:p.z+2.36*v};
      camera.near=near;camera.updateProjectionMatrix();
      camera.position.set(x,h,z);camera.lookAt(x+2.76*u,1.01,z+2.76*v);
      camera.updateMatrixWorld();
      b.traffic.players.length=0;
      if(!first)b.traffic.players.push(person);
      b.advance(8,dt,{x,z,h,person,camera,season:2,night:0,mirrorWater:false});
      return b.traffic.walkers.find(q=>q.phase===p.phase);
    }
    const q=overhead(2.18);
    assert(q&&d(p,q)<.001,'lost walker under a clear chase camera');
    const mesh=residentAt(bodies(b.scene),q),point=new T.Vector3();
    const {skinIndex,paint}=mesh.geometry.attributes;
    mesh.skeleton.update();
    let visible=false;
    for(let j=0;j<skinIndex.count;j++){
      if(paint.getX(j)!==6||mesh.skeleton.bones[skinIndex.getX(j)].name!=='Skull')continue;
      mesh.getVertexPosition(j,point).applyMatrix4(mesh.matrixWorld).project(camera);
      if(Math.max(Math.abs(point.x),Math.abs(point.y),Math.abs(point.z))<1){visible=true;break}
    }
    assert(visible,'fixture must show the crown in the frame');
    assert(!overhead(1.63),'low camera entered the walker');
    assert(!overhead(2.18,.52),'ignored the lower corners of the near plane');
    assert(!overhead(2.18,.18,true),'first-person shoulder clearance was lost');
  }
  for(const width of [1.66,3.8]){
    const {b,p,u,v}=approach();
    b.traffic.nearby=[{x:p.x+u*1.76,y:p.y,z:p.z+v*1.76,half:.62,width,u,v,speed:0}];
    b.advance(8+dt,dt,ctx);
    const q=b.traffic.walkers.reduce((a,b)=>d(p,a)<d(p,b)?a:b);
    const angle=q.yaw-p.yaw,turn=Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)));
    const shift=Math.abs((q.x-p.x)*v-(q.z-p.z)*u);
    console.log('Sidestep',width,shift.toFixed(3),turn.toFixed(3));
    assert(d(p,q)<.24&&turn<.45,'abrupt lateral or heading change');
    if(width<2)assert(shift>.05,'ignored obstacle');
    else assert(turn>.3,'failed to start turning at closed end');
  }

  // As the walker passes a tree, a second obstacle briefly blocks the
  // next step. The recently chosen shoulder must still be occupied.
  const {b,p,u,v}=approach();
  const target=14*p.speed*dt;
  for(let i=1;i<22;i++){
    b.free=(x,z,r)=>{
      const along=(x-p.x)*u+(z-p.z)*v-target;
      const across=(x-p.x)*v-(z-p.z)*u;
      return Math.hypot(along,across)>.306+r&&
        (i!==14||Math.hypot(along-1.14,across+.68)>.13+r);
    };
    b.advance(8+i*dt,dt,ctx);
    const next={x:p.x+i*p.speed*dt*u,z:p.z+i*p.speed*dt*v};
    const q=b.traffic.walkers.find(w=>d(next,w)<1.8);
    assert(q,'pedestrian vanished beside a trunk at step '+i);
    assert(b.free(q.x,q.z,.282),'pedestrian inside obstacle');
  }

  // A post stands between the original line and a clear parallel lane.
  // The walker must turn back or pass it on foot, without disappearing.
  {
    const {b,p,u,v}=approach(),dt=1/30;
    const person={...actor,x:p.x+3.8*u+.14*v,z:p.z+3.8*v-.14*u};
    b.free=(x,z,r)=>Math.hypot((x-p.x)*u+(z-p.z)*v-2.57,(x-p.x)*v-(z-p.z)*u+.56)>r+.09;
    let last=p;
    for(let i=1;i<=108;i++){
      b.advance(8+i*dt,dt,{...ctx,x:person.x,z:person.z,person});
      const q=b.traffic.walkers.find(a=>a.phase===p.phase);
      assert(q&&b.free(q.x,q.z,.282),'walked through post on a sidestep '+i);
      assert(d(last,q)<.081,'jumped over post');
      last=q;
    }
  }

  // Walk level with a classmate while looking around. localAvatar() hands
  // renderWalk a fresh object each frame. Only third person adds it to
  // traffic.players, and it must never count as a second obstacle there.
  function beside(gap,third,rate,wall=0,hitch=0){
    const {b,p,u,v}=approach();
    const camera=new T.PerspectiveCamera(63,1.61,.18,600);
    const across=q=>(q.x-p.x)*v-(q.z-p.z)*u;
    if(wall)b.free=(x,z,r)=>Math.abs(across({x,z}))<wall-r;
    let last=0,shift=0,count=0,nearest=Infinity,peak=0;
    for(let i=1;i<=74;i++){
      const t=i/30+(i>=29?hitch:0),along=p.speed*t;
      const offset=rate===1?gap+Math.max(0,25-i)*.05*Math.sign(gap):gap;
      const travel=rate*along+(rate<0?4:rate>1?-4:0);
      const person={...actor,x:p.x+u*travel+v*offset,y:p.y,z:p.z+v*travel-u*offset,action:'walk'};
      const angle=p.yaw+2.4*Math.cos(t*5),sn=Math.sin(angle),cs=Math.cos(angle);
      const x=person.x-(third?2.72*sn:0),z=person.z-(third?2.72*cs:0),h=third?2.14:1.66;
      camera.position.set(x,h,z);camera.lookAt(person.x+sn,1.25,person.z+cs);
      camera.updateMatrixWorld();
      if(third)b.traffic.players[0]=person;
      b.advance(8+t,t-last,{x,z,h,person,camera,season:2,night:0,mirrorWater:false});
      const q=b.traffic.walkers.find(a=>a.phase===p.phase);
      // Once a passer is well behind the player they may leave the frame.
      const close=Math.hypot(travel-along,offset)<2.8;
      if(close){
        count++;
        assert(q,'lost classmate while turning at '+i);
        const lateral=across(q);
        assert(Math.abs((q.x-p.x)*u+(q.z-p.z)*v-along)<.01,'blocked a clear lane');
        if(rate===1||count>1)assert(Math.abs(lateral-shift)<=1.45*(t-last),'sideways jump');
        if(gap)assert(lateral*gap<.0001,'crossed the player');
        nearest=Math.min(nearest,d(person,q));peak=Math.max(peak,Math.abs(lateral));
        shift=lateral;
      }
      last=t;
    }
    assert(count>23&&nearest>.63,'walkers overlapped or interaction too short');
    const limit=rate!==1?.81:Math.abs(gap)>.8?.04:.21;
    assert(peak<limit,'unnecessary detour of '+peak+' m at '+gap);
  }
  for(const third of [false,true])for(const sign of [-1,1]){
    beside(.84*sign,third,1);
    beside(.73*sign,third,1,1.1,.333);
    beside(.62*sign,third,1,1.1);
    beside(.36*sign,third,-1);
    beside(.6*sign,third,4.5);
  }
  beside(0,false,-1);
  beside(0,true,4.5);

  // Ride up to a classmate on the same road, on both sides. The
  // approach must remain continuous at full throttle, even downhill.
  for(const [grade,gap,third] of [[.12,.31,false],[0,.41,false],[0,-.41,true],[-.084,-.21,true]]){
    const {b,p,u,v}=approach(),dt=1/30;
    const speed=15.8*(1-2.5*grade),camera=new T.PerspectiveCamera(65,16/9,.18,600);
    b.floor=(x,z)=>grade*((x-p.x)*u+(z-p.z)*v);
    let last=0,cleared=false;
    for(let i=0;i*dt*(speed-p.speed)<12;i++){
      const t=i*dt,along=speed*t-12,x=p.x+u*along+v*gap,z=p.z+v*along-u*gap;
      const person={...actor,x,z,y:b.floor(x,z),yaw:p.yaw,action:'bike'};
      const arm=third?3:0;
      if(third)b.traffic.players[0]=person;
      camera.position.set(x-arm*u,person.y+(third?2.34:1.61),z-arm*v);
      camera.lookAt(x+6*u,person.y+1.5,z+6*v);camera.updateMatrixWorld();
      b.advance(8+t,dt,{x:camera.position.x,z:camera.position.z,h:camera.position.y,
        camera,person,season:2,night:0,mirrorWater:null});
      const q=b.traffic.walkers.find(a=>a.phase===p.phase);
      assert(q,'lost classmate at bike speed '+speed+' on frame '+i);
      const side=(q.x-p.x)*v-(q.z-p.z)*u;
      assert(side*gap<.001&&Math.abs(side-last)<1.45*dt,'abrupt or inward sidestep');
      if(12+p.speed*t-speed*t>2.2&&Math.abs(side-gap)>.62)cleared=true;
      last=side;
    }
    assert(cleared,'sidestep came too late on grade '+grade);
  }
  // Changing travel mode, a cut or a short indoor visit must not
  // project a spurious path down the road on the next outdoor frame.
  for(const [from,to,step,indoors] of [['walk','bike',.54],['bike','walk',.34],['bike','bike',.86],['bike','bike',1,true]]){
    const {b,p,u,v}=approach(),dt=1/30;
    function frame(i,action,dist){
      const person={...actor,x:p.x-u*dist+.41*v,z:p.z-v*dist-.41*u,yaw:p.yaw,action};
      b.advance(8+i*dt,dt,{...ctx,person});
    }
    frame(1,from,3+step);
    if(indoors){
      b.advance(8+2*dt,dt,{...ctx,indoor:'class'});
      assert.equal(b.traffic.walkers.length,0,'retained street contacts indoors');
    }
    frame(indoors?3:2,to,3);
    const q=b.traffic.walkers.find(a=>a.phase===p.phase);
    assert(q&&Math.abs((q.x-p.x)*v-(q.z-p.z)*u)<.001,'predicted across a cut');
  }
}

function cycleBrake(){
  // A bicycle meeting a blocked lane must pivot before riding back. Keep
  // the roadblock live while checking the restart curve and heading.
  const b=fixture(),dt=.082,ctx={x:2000,z:12,h:1.68,night:0,season:1};
  b.g=()=>0;
  b.data={roads:[{id:705,w:8.2,p:[[1935,0],[2065,0]]}]};
  b.traffic.walkers=[];
  const code=readFileSync(join(project,'src','life.js'),'utf8');
  runtime('THREE','B',code+'\nbuildLife(B)')(T,b);
  b.advance(8,dt,ctx);
  const rider=()=>b.traffic.walkers.find(q=>q.role===1);
  const p=rider();
  assert(p&&Math.abs(p.x-2000)<60);
  const u=Math.sin(p.yaw),v=Math.cos(p.yaw);
  b.traffic.nearby=[{x:p.x+u*2.98,y:p.y,z:p.z+v*2.98,half:.43,width:4.62,u,v,speed:0}];
  let pivot;
  for(let i=1;i<=13;i++){
    b.advance(8+i*dt,dt,ctx);
    const q=rider();
    assert(q);
    if(i===1)pivot=q;
    const dist=Math.hypot(q.x-pivot.x,q.z-pivot.z);
    if(i>=2&&i<=5)assert(dist<.02&&q.speed<.01,'rider rolled backwards around a roadblock');
    if(i===7)assert(q.speed>0&&q.speed<p.speed,'missing bicycle restart ramp');
    if(i===13)assert(dist>1&&Math.cos(q.yaw-p.yaw)<-.9,'failed to complete the turn');
  }
}

function pairedRoad(){
  const b=fixture(),dt=1/30,t=102.55,ctx={x:2070,z:-8,h:1.68,night:0,season:2};
  b.g=()=>0;
  b.data={roads:[{id:705,w:8.2,p:[[1615,0],[2385,0]]}]};
  const list=b.traffic.walkers=[];
  const code=readFileSync(join(project,'src','life.js'),'utf8');
  runtime('THREE','B',code+'\nbuildLife(B)')(T,b);
  b.advance(t,dt,ctx);
  const i=list.findIndex((p,j)=>p.role===0&&list[j+1]?.role===0&&p.speed===list[j+1].speed&&
    Math.abs(p.x-ctx.x)<20&&Math.abs(Math.hypot(p.x-list[j+1].x,p.z-list[j+1].z)-.81)<.001);
  assert(i>=0,'missing walking pair');
  return {b,dt,t,ctx,list,pair:list.slice(i,i+2)};
}

function pairBrake(){
  // Stop a pair well into the walk, when multiplying instantaneous speed
  // by the whole session time would snap the companion to another step.
  const {b,dt,t,ctx,list,pair}=pairedRoad();
  const [p,q]=pair,u=Math.sin(p.yaw),v=Math.cos(p.yaw);
  const x=(p.x+q.x)/2,z=(p.z+q.z)/2;
  ctx.person={...actor,x:x+3.64*v,z:z-3.64*u};
  b.traffic.nearby=[{x:x+u*1.77,y:0,z:z+v*1.77,half:.43,width:4.62,u,v,speed:0}];
  // Check the rendered sway and bounce in each walker's turning frame.
  function pose(a){
    const w=list.find(w=>w.phase===a.phase);
    assert(w,'lost companion in turn');
    const p=jointAt(residentAt(bodies(b.scene),w),'Torso');
    const dx=p.x-w.x,dz=p.z-w.z,s=Math.sin(w.yaw),c=Math.cos(w.yaw);
    return new T.Vector3(dx*c-dz*s,p.y-w.y,dx*s+dz*c);
  }
  const start=pair.map(pose),last=start.slice();
  for(let frame=1;frame<=40;frame++){
    b.advance(t+frame*dt,dt,ctx);
    for(const [j,a] of pair.entries()){
      const now=pose(a),w=list.find(w=>w.phase===a.phase);
      if(frame>=2&&frame<=11)assert.equal(w.speed,0);
      if(frame===40)assert(w.speed===a.speed&&Math.cos(w.yaw-a.yaw)<-.9);
      assert(now.distanceTo(last[j])<(w.speed===0?.001:.018),'step jumped during turn '+[j,frame]);
      last[j]=now;
    }
  }
  ctx.person=null;b.traffic.nearby=[];
  b.advance(t,dt,ctx);
  for(const [j,a] of pair.entries())assert(pose(a).distanceTo(start[j])<.001,'stale step on replay');
}

function passingView(){
  // Look along the flank of a stopped minibus. Its centreline goes
  // offscreen before the students walking or cycling around it.
  const {b,dt,t,ctx,list,pair}=pairedRoad();
  const solo=list.find(a=>a.role===0&&a.x>2090),rider=list.find(a=>a.role===1);
  assert(solo&&rider);
  const camera=new T.PerspectiveCamera(62,16/9,.18,620),point=new T.Vector3();
  const edge=Math.PI/2+Math.atan(1/camera.projectionMatrix.elements[0]);
  for(const [gap,people] of [[1,pair],[3,[solo]],[9,[rider]]]){
    const a=people[0],u=Math.sign(Math.sin(a.yaw));
    const x=a.x+gap*u*a.speed,z=(a.z+people.at(-1).z)/2;
    b.traffic.nearby=[{x:x+u*4.2,y:0,z,half:2.76,width:1.14,u,v:0,speed:0}];
    const cx=x-u*7,cz=z+u*1.59;
    const view={...ctx,x:cx,z:cz,camera,mirrorWater:null,person:{...actor,x:cx,z:cz}};
    camera.position.set(cx,ctx.h,cz);
    for(const [i,deg] of [-2,-1.5,-1,-.5,0,.5,1,-1,0].entries()){
      const yaw=edge+deg*Math.PI/180;
      camera.lookAt(cx+u*Math.sin(yaw),ctx.h,cz-u*Math.cos(yaw));camera.updateMatrixWorld();
      b.advance(t+gap+i*dt,dt,view);
      for(const p of people){
        const q=list.find(w=>w.phase===p.phase);
        assert(q,'lost passing student at frame '+[gap,i]);
        assert(Math.abs(point.set(q.x,q.y+.83,q.z).project(camera).x)<1);
        const mesh=residentAt(bodies(b.scene),q);
        const torso=jointAt(mesh,'Torso');
        assert(Math.hypot(torso.x-q.x,torso.z-q.z)<.49,'missing visible resident');
      }
    }
    // The wider steering test must not keep drawing the empty lane.
    b.traffic.nearby=[];
    b.advance(t+gap+.72,dt,view);
    assert(!list.some(w=>people.some(p=>p.phase===w.phase)),'kept an offscreen lane');
  }
}

function bridgeWalkers(){
  // Keep the raw ground, the actual stepped deck and both OSM sections.
  // On the north landing the deck is ~6 m above the road underneath it.
  const script=['core','streets','life']
    .map(name=>readFileSync(join(project,'src',name+'.js'),'utf8')).join('\n');
  const data=require(join(project,'assets','world.json'));
  const world={...data,roads:data.roads.filter(r=>r.id===31305886||r.id===759760164)};
  const {B,ticks}=runtime('THREE','WORLD','cycleRecord',script+
    `;
    indexCampusRoads();
    dagongBridge(B);
    B.traffic={nearby:[],players:[],walkers:[]};
    buildLife(B);
    return {B,ticks};`
  )(T,world,null);
  const ctx={x:82,z:-795,h:24,night:0,season:1};
  const step=.083;
  let previous=[],north=0,south=0,span=0,rise=0,shift=0,covered=null;
  function frame(i){
    for(const tick of ticks)tick(i*step,step,ctx);
    return B.traffic.walkers.slice();
  }
  for(let i=0;i<1970;i++){
    const walkers=frame(i);
    assert.equal(walkers.length,2,'lost a walker at step '+i);
    for(const w of walkers){
      assert(Number.isFinite(w.x+w.y+w.z+w.yaw));
      north+=w.z< -841;
      south+=w.z> -756;
      span+=w.y>25.7;
      if(!covered&&w.z< -804&&w.z> -809&&w.y>25)covered={...w,i};
      if(!previous.length)continue;
      const d=v=>Math.hypot(w.x-v.x,w.z-v.z);
      const p=previous.reduce((a,b)=>d(a)<d(b)?a:b);
      shift=Math.max(shift,d(p));
      rise=Math.max(rise,Math.abs(w.y-p.y));
    }
    previous=walkers;
  }
  console.log('Bridge landings',north,south,'span',span,'peak rise',rise.toFixed(3),'horizontal',shift.toFixed(3));
  assert(north>0&&south>0&&span>0,'did not reach both landings');
  assert(rise<.25,'stepped off the edge of the bridge');
  assert(shift<.29,'abrupt pavement jump');
  // A car directly below a pedestrian should never force a detour.
  const {x,y,z,i}=covered;
  const car={x,z,y:y-6,u:1,v:0,half:2.3,width:1.14,speed:0};
  B.traffic.nearby=[car];
  const same=w=>Math.hypot(x-w.x,z-w.z)<.02&&Math.abs(w.y-y)<.02;
  assert(frame(i).some(same),'vehicle below bridge blocked deck');
  car.y=y;
  assert(!frame(i).some(same),'vehicle sharing deck did not block');
}

function streets(){
  // Use the project's road index, raw elevation and real minibus. Buildings,
  // passengers and adjusted grades are checked separately in the game.
  const script=['core','mobility','bus','life']
    .map(name=>readFileSync(join(project,'src',name+'.js'),'utf8')).join('\n')
    .replace('let posing=false;', 'B.routes={circuits,pathsAt};let posing=false;');
  const world=require(join(project,'assets','world.json'));
  let led='',cameraFrames=0;
  const document={createElement:()=>({getContext:()=>({
    fillText(value){led=value},fillRect(){}
  })})};
  const gaze=(...v)=>{assert(v.every(Number.isFinite));cameraFrames++};
  const {service,free,scene,ticks,B}=runtime('THREE','WORLD','document','gaze','cycleRecord',script+
    `;
    indexCampusRoads();
    B.traffic={blocked:()=>false,nearby:[],players:[],walkers:[]};
    buildLife(B);
    return {service:buildCampusBus(B),free:passable,scene,ticks,B};`
  )(T,world,document,gaze,null);
  const stops=service.stops;
  assert.equal(stops.length,12);
  // Compare the full route scan with a warm neighborhood. Cross each
  // side of the cache boundary and teleport to the next bus stop.
  const {circuits,pathsAt}=B.routes;
  assert(circuits.length>150);
  for(const p of stops){
    const {x,z}=p;
    assert(Number.isFinite(x+z));
    for(const d of [0,11.999,12,12.001,23.9,-12,0]){
      const near=c=>c.x0<=x+d+146&&c.x1>=x+d-146&&c.z0<=z-d+146&&c.z1>=z-d-146;
      const expected=circuits.filter(near),found=pathsAt(x+d,z-d).filter(near);
      assert.equal(found.length,expected.length);
      assert(found.every((c,i)=>c===expected[i]),'changed pedestrian route order')
    }
  }
  const board=(s,dir)=>{
    assert(service.board(s.id,dir));
    assert(!service.board(s.id,dir));
    const pose=service.sample();
    assert(led.includes(s.name));
    assert.equal(pose.station,s.name);
    assert(!pose.arrived);
    return pose;
  };
  const leave=()=>{
    const p=service.leave();
    assert(Number.isFinite(p.x+p.y+p.z+p.yaw)&&free(p.x,p.z));
    assert(!service.active);
    assert.equal(service.sample(),null);
  };
  for(const dir of [-1,1]){
    for(const s of stops){
      const pose=board(s,dir);
      assert(service.skip());
      assert.equal(service.sample().station,pose.next);
      leave();
      board(s,dir);
      for(let k=0;k<18;k++)service.sample(.5);
      leave();
    }
    const order=dir>0?stops:[...stops].reverse();
    board(order[0],dir);
    const stations=new Set();
    let progress=0;
    for(let k=0;k<1600;k++){
      const p=service.sample(.5,Math.sin(k*.08),.15);
      assert(p.speed>=0&&p.speed<=7.4);
      assert(p.progress>=progress&&p.progress<=1);
      progress=p.progress;
      stations.add(p.station);
      if(p.arrived)break;
    }
    assert.equal(progress,1);
    assert.deepEqual([...stations],order.map(s=>s.name));
    assert(!service.skip());
    leave();
  }
  console.log('Minibus stops',stops.length,'camera samples',cameraFrames);

  const life=scene.getObjectByName('校园日常');
  const camera=new T.PerspectiveCamera(63,1.61,.05,244);
  let riders=0,walkers=0;
  for(const [x,z,X,Z] of [[-213,-29,-340,-21],[-99,161,-71,154],[135,-183,136,134]]){
    const yaw=Math.atan2(X-x,z-Z),y=B.floor(x,z);
    const person={x,y,z,yaw:Math.PI-yaw,action:'bike',speed:5};
    const ctx={x,z,h:y+1.66,person,camera,night:0,season:1};
    camera.position.set(x,ctx.h,z);
    camera.lookAt(X,B.floor(X,Z)+1,Z);
    for(let i=0;i<52;i++){
      if(i===5)B.traffic.ringBell({...person,yaw});
      for(const tick of ticks)tick(i*.065,.065,ctx);
      for(const p of B.traffic.walkers){
        if(p.role===1)riders++;
        else walkers++;
        assert(Number.isFinite(p.x+p.y+p.z+p.yaw));
        const f=(p.x-x)*Math.sin(yaw)-(p.z-z)*Math.cos(yaw);
        const u=(p.x-x)*Math.cos(yaw)+(p.z-z)*Math.sin(yaw);
        assert(f<0||f>2.21||Math.abs(u)>.39,'rider path obstructed');
      }
      for(const m of life.children){
        if(m.userData.campusCast){
          assert(m.matrix.elements.every(Number.isFinite));
          const mesh=bodyOf(m);
          if(i%9===0){
            mesh.skeleton.update();assert(mesh.skeleton.boneMatrices.every(Number.isFinite));
          }
          continue;
        }
        assert(m.count<=m.instanceMatrix.count);
        if(i%9===0)assert(m.instanceMatrix.array.subarray(0,m.count*16).every(Number.isFinite));
      }
    }
  }
  assert(riders>0&&walkers>0);
  console.log('Street samples',walkers,'walking,',riders,'riding');
}

// Run the authored pavements with their real trees, barriers and surface
// heights. Compare the traffic records, without exposing internal NPCs.
function sidewalkStudents(){
  const names=['core','content','arrival','grading','terraces','xishan','west','maincourt',
    'southroad','mobility','cycling','shuyang','shops','fountains','libraries','academic','life'];
  const code=names.map(n=>readFileSync(join(project,'src',n+'.js'),'utf8')).join('\n');
  const world=JSON.parse(readFileSync(join(project,'assets','world.json'),'utf8'));
  const opts={crowd:1,conserve:false};
  const {B,base,current,segD2,paved,scene,bends}=runtime('THREE','WORLD','quality','visualOptions',code+`
    const solidMat={};
    let activeScene='walk';
    fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
    buildMainCourt(B);buildLibraries(B);buildAcademic(B);buildXishan(B);
    buildShops(B);buildLingshui(B);buildShuyang(B);
    const paint=new Spatial();
    for(const s of groundPaint)paint.add(s,s.p,s.w*.5+.02);
    const paved=(x,z)=>paint.at(x,z).findLast(({p,w})=>w?
      p.some((q,i)=>i&&segD2(x,z,p[i-1],q)<(w*.5)**2):inPoly(x,z,p))?.type;
    ticks.length=0;
    B.traffic={nearby:[],players:[],walkers:[],blocked:()=>false};
    const paths=B.studentWalks;
    B.studentWalks=null;buildLife(B);
    B.studentWalks=paths;buildLife(B);
    return {B,base:ticks[0],current:ticks[1],segD2,paved,scene:s=>activeScene=s,
      bends:()=>{buildLife(B);return ticks.pop()}};
  `)(T,world,0,opts);
  assert.equal(B.studentWalks.length,6);
  const tick=(run,t,ctx)=>{run(t,.1,ctx);return B.traffic.walkers.slice()};
  const tiles=new Set(['paving','pinkwalk','squaretile','rose','path']);
  let samples=0;
  for(const {path,shared,divided} of B.studentWalks){
    const [x,z]=path[0].map((v,i)=>(v+path.at(-1)[i])*.5);
    const ctx={x,z,h:B.floor(x,z)+5,night:0,season:1};
    const distance=p=>Math.sqrt(Math.min(...path.slice(1).map((q,i)=>segD2(p.x,p.z,path[i],q))));
    scene('ride');
    assert.deepEqual(tick(current,0,ctx),tick(base,0,ctx),'changed arrival cast');
    scene('walk');
    const check=(t,n)=>{
      const was=tick(base,t,ctx),known=new Set(was.map(p=>p.phase));
      const actual=tick(current,t,ctx);
      assert.deepEqual(actual.filter(p=>known.has(p.phase)),was,'diverted existing traffic');
      const local=actual.filter(p=>!known.has(p.phase)&&distance(p)<1.1);
      assert.equal(local.length,n,'unexpected number of students at '+[x,z,t]);
      for(const p of local){
        assert.equal(p.role,0);
        assert(p.speed>=0&&p.speed<1.46&&Number.isFinite(p.yaw));
        assert(B.free(p.x,p.z,.31)&&Math.abs(p.y-B.floor(p.x,p.z))<1e-5);
        assert(tiles.has(paved(p.x,p.z)),'outside pavement at '+[p.x,p.z]);
        if(divided){
          // The blue lamp bases on Xiuqi Road are visual geometry.
          for(const [u,v] of [[-167.828,51.225],[-156.30,82.167]])
            assert(Math.hypot(p.x-u,p.z-v)>.55,'clipped a lamp on the hill');
        }
        samples++;
      }
      return local;
    };
    opts.crowd=.25;
    const start=check(2,1)[0];
    opts.crowd=1;
    const next=check(2.1,shared?1:2).find(p=>p.phase===start.phase);
    assert(next&&Math.hypot(next.x-start.x,next.z-start.z)>.07,'stationary or replaced student');
    if(divided){
      // A classmate blocking one side should cause a smooth turn. Do not
      // switch sides through the lamp posts or disappear at the obstacle.
      const straight=check(9,2).find(p=>path.every(([x,z])=>Math.hypot(p.x-x,p.z-z)>4));
      assert(straight);
      const u=Math.sin(straight.yaw),v=Math.cos(straight.yaw);
      B.traffic.players.push({x:straight.x+3*u,y:straight.y,z:straight.z+3*v,action:'idle'});
      let prev=straight,stopped=false;
      for(let j=1;j<=32;j++){
        const p=check(9+j*.1,2).find(q=>q.phase===straight.phase);
        assert(p&&Math.hypot(prev.x-p.x,prev.z-p.z)<.15);
        assert(Math.abs((p.x-straight.x)*v-(p.z-straight.z)*u)<.05);
        if(p.speed<.02)stopped=true;
        prev=p;
      }
      assert(stopped&&prev.speed>1&&Math.cos(prev.yaw-straight.yaw)<-.94);
      B.traffic.players.length=0;
    }
    for(let j=1;j<=60;j++)check(13+j*2.4,shared?1:2);
    ctx.night=.7;
    check(160,1);
  }
  console.log('Sidewalk students on six paved routes, samples',samples);
  // Recorded approaches to the south slope and the west turnaround.
  // Hold the initial heading as the classmate starts to follow the bend.
  // Check the actual feet, not just the group's scalar lane offset.
  const camera=new T.PerspectiveCamera(63,1.61,.18,600);
  let run=bends();
  for(const [start,x,z,u,v,speed,gap,pair,peer] of [
    [91.47883,-182.2331,224.2432,-.70464,.70957,1.07616,-.53,false],
    [259.43895,-306.5307,-200.6943,-.30023,-.95387,1.44007,.63,true],
    [417.37954,-271.7494,-29.7849,-.99984,.01799,1.23565,.75,true],
    [417.37954,-271.7494,-29.7849,-.99984,.01799,1.23565,.75,true,true]
  ]){
    if(peer)run=bends();
    let last;
    for(let i=0;i<=(pair?100:122);i++){
      const dt=1/30,t=i*dt,side=gap+Math.sign(gap)*((pair?.405:0)+.49*Math.max(0,1-t));
      const px=x+t*speed*u+side*v,pz=z+t*speed*v-side*u,py=B.floor(px,pz);
      B.traffic.players[0]={...actor,x:px,y:py,z:pz,action:'walk',yaw:Math.atan2(u,v)};
      let person=B.traffic.players[0];
      if(peer){
        // Another online student walks next to the pair. The first
        // person observer is behind them and absent from the draw list.
        person.id='peer';
        const d=Math.max(0,t*speed-3.2)-3.2,ox=x+d*u,oz=z+d*v;
        person={...actor,x:ox,y:B.floor(ox,oz),z:oz,action:'idle'};
        camera.position.set(ox,person.y+1.66,oz);
      }else camera.position.set(px-2.64*u,py+2.13,pz-2.64*v);
      camera.lookAt(person.x+u,person.y+1.24,person.z+v);camera.updateMatrixWorld();
      run(start+t,dt,{x:camera.position.x,z:camera.position.z,h:camera.position.y,
        camera,person,season:2,night:0,mirrorWater:false});
      const walkers=B.traffic.walkers;
      if(!last){
        last=walkers.filter(a=>Math.hypot(a.x-x,a.z-z)<.64);
        assert.equal(last.length,pair?2:1,'wrong students at start of turn');
      }
      // A pair can reverse at a blockage. Once both classmates have
      // walked behind the chase camera they may be culled normally.
      if(!peer&&i>60&&last.every(p=>(p.x-px)*u+(p.z-pz)*v< -2.92))break;
      last=last.map(old=>{
        const next=walkers.find(a=>a.phase===old.phase);
        assert(next,'lost student at '+[x,z,i]);
        assert(Math.hypot(old.x-next.x,old.z-next.z)<(pair?.113:.096),'jumped on bend '+[x,z,i]);
        assert(Math.abs(old.y-next.y)<.08,'lost ground contact');
        return next;
      });
    }
  }
  B.traffic.players.length=0;
  // Follow a bicycle as it overtakes a walker on the pavement by the
  // west gate. Close enough to trigger the old circular rider footprint,
  // but clear of both wheels. Camera distance must not move the feet.
  const reference=[];
  for(const third of [false,true]){
    const run=bends(),u=.9957,v=-.0926,x=-125.7026,z=140.8751,dt=1/30;
    let phase;
    for(let i=0;i<=52;i++){
      const d=-6.2+1.2344*4.55*i*dt,px=x+u*d+v*.89,pz=z+v*d-u*.89;
      const person={...actor,x:px,y:B.floor(px,pz),z:pz,yaw:Math.atan2(u,v),action:'bike'};
      if(third)B.traffic.players[0]=person;
      const arm=third?2.64:0;
      camera.position.set(px-arm*u,person.y+(third?2.13:1.66),pz-arm*v);
      camera.lookAt(px+u,person.y+1.24,pz+v);camera.updateMatrixWorld();
      run(29.1713+i*dt,dt,{x:camera.position.x,z:camera.position.z,h:camera.position.y,
        camera,person,season:2,night:0,mirrorWater:false});
      const group=B.traffic.walkers;
      if(!i)phase=group.find(p=>Math.hypot(p.x-x,p.z-z)<.3)?.phase;
      const student=group.find(p=>p.phase===phase);
      assert(student,'lost walking student during overtake '+[third,i]);
      if(third)assert.deepEqual([student.x,student.z],reference[i],'camera changed the route');
      else reference.push([student.x,student.z]);
    }
    B.traffic.players.length=0;
  }
}

preview();
studentScale();
portraits();
restingHands();
locomotion();
gestures();
handlebars();
classroom();
gates();
arrivals();
calls();
ambientCrowd();
sidesteps();
cycleBrake();
pairBrake();
passingView();
bridgeWalkers();
streets();
sidewalkStudents();
}
require('./character_fixture.cjs').loadCharacters().then(test).catch(e=>{console.error(e);process.exitCode=1});
