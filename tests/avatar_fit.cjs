/* Run with node tests/avatar_fit.cjs. Measure the surfaces drawn by the
 * game, not just the heights and rotations of their parent joints. */
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path');
const root=join(__dirname,'..'),T=require(join(root,'assets','three.min.js'));
const source=['student_mesh','avatar'].map(name=>readFileSync(join(root,'src',name+'.js'),'utf8')).join('\n');
const loan={electric:false,blue:false};
const {buildAvatars,studentDyes,studentHead,packWardrobe,unpackWardrobe,decodeStyle}=
  Function('THREE','activeCycle',source+'\nreturn {buildAvatars,studentDyes,studentHead,packWardrobe,unpackWardrobe,decodeStyle}')(T,loan);
const actor={id:'self',x:0,y:0,z:0,room:'',yaw:.18,look:0,color:0,extra:0,action:'idle'};

function collars(){
  const students=buildAvatars({},null,true);
  const p=new T.Vector3(),range=Array.from({length:8},()=>[Infinity,-Infinity]);
  for(let outfit=0;outfit<8;outfit++)for(let style=0;style<4;style++)for(let h=0;h<8;h++){
    const look=style|(style<<2)|((h&3)<<4)|(h<<7)|(h<<10)|(outfit<<13)|(1<<16);
    students.update([{...actor,look,color:style*8+h}],.84,1/60);
    students.root.updateMatrixWorld(true);
    const body=students.actor(actor.id).getObjectByName('body');
    body.skeleton.update();
    const {position,skinIndex,portraitPart}=body.geometry.attributes;
    const bones=body.skeleton.bones;
    const inverse=body.skeleton.getBoneByName('衣身').matrixWorld.clone().invert().multiply(body.matrixWorld);
    const contact=new Map();
    let chin=Infinity,nape=-Infinity,left=Infinity,right=-Infinity;
    // The top of the neck shares vertices with the skull. Measure that
    // physical seam in the posed mesh, including both sides under the ears.
    const index=body.geometry.index.array;
    const head=bones.findIndex(b=>b.name==='脑袋'),neck=bones.findIndex(b=>b.name==='颈根');
    for(let i=0;i<index.length;i+=3){
      if(skinIndex.getX(index[i])!==neck&&skinIndex.getX(index[i+1])!==neck&&skinIndex.getX(index[i+2])!==neck)continue;
      for(let j=i;j<i+3;j++)if(skinIndex.getX(index[j])===head){
        body.getVertexPosition(index[j],p).applyMatrix4(inverse);
        nape=Math.max(nape,p.y);left=Math.min(left,p.x);right=Math.max(right,p.x);
      }
    }
    for(let k=0;k<position.count;k++){
      const name=bones[skinIndex.getX(k)].name,skin=portraitPart.getX(k)===1;
      if(name==='脑袋'&&skin){
        body.getVertexPosition(k,p).applyMatrix4(inverse);
        if(p.z>.039&&Math.abs(p.x)<.031)chin=Math.min(chin,p.y);
      }else if(name==='衣身'){
        p.fromBufferAttribute(position,k);
        if(p.y<.418)continue;
        const key=p.toArray().join(',');
        contact.set(key,(contact.get(key)||0)|(skin?1:2));
      }
    }
    const id='style '+style+', '+studentDyes.height[h]+' cm, outfit '+outfit;
    assert(left<-.04&&right>.04,'neck missing a shared under-ear seam: '+id);
    assert(nape>chin+.035&&nape<chin+.117,'jaw not seated on neck: '+id);
    if(outfit===5)continue; // A continuous bare shoulder, no shirt collar.
    const edges=[...contact].filter(([,flags])=>flags===3);
    assert(edges.length>=16,'open joint between shirt and throat: '+id);
    const lip=Math.min(...edges.map(([xyz])=>Number(xyz.split(',')[1])));
    const gap=chin-lip;
    assert(gap>.012&&gap<.069,'unexpected neck exposure '+gap+' for '+id);
    range[outfit][0]=Math.min(range[outfit][0],gap);
    range[outfit][1]=Math.max(range[outfit][1],gap);
  }
  console.log('256 jaw / collar fits, exposed throat by outfit (mm, torso space)',
    range.map(([a,b])=>Number.isFinite(a)?Math.round(a*1000)+'–'+Math.round(b*1000):'bare shoulders'));
}

function riding(){
  const ticks=[],V=(...a)=>new T.Vector3(...a);
  const crew=buildAvatars({add(){},floor:()=>0,tick:fn=>ticks.push(fn)});
  const camera=new T.PerspectiveCamera(64,16/9,.18,200),dt=1/30;
  const p={...actor,action:'bike'},peer={...p,id:'peer',x:1.6};
  const point=V(),color=new T.Color();
  let time=0,checked=0,steer=0;
  function advance(distance=2){
    time+=dt;
    camera.position.set(p.x,1.7,p.z+distance);
    for(const tick of ticks)tick(time,dt,{camera,person:p,night:0});
    crew.update([p,peer],time,dt);
    crew.root.updateMatrixWorld(true);
    crew.handlebar.updateMatrixWorld(true);
  }
  function checkHands(person,electric){
    const o=crew.actor(person.id),bone=n=>o.getObjectByName(n);
    const fork=bone('转向柱'),bike=bone('bike'),g=bike.geometry.attributes;
    const local=fork.matrixWorld.clone().invert().multiply(bike.matrixWorld);
    bike.skeleton.update();
    steer=Math.max(steer,Math.abs(fork.rotation.y));
    for(const side of [-1,1]){
      const hand=bone('环握'+side),lower=bone('小臂'+side);
      assert(bone('手'+side).scale.x<.001,'two palms on one grip');
      const wrist=V(side*.028,.064,-.003).applyMatrix4(hand.matrixWorld);
      assert(wrist.distanceTo(V(0,-.245,0).applyMatrix4(lower.matrixWorld))<.00004,'wrist slipped');
      // Measure in the fork frame independent of rider height and steering.
      const center=electric?V(side*.239,1.034+.006*61/129,.23123-.017*61/129):V(side*.219,.901,.386);
      const axis=electric?V(side*.129,.006,-.017).normalize():V(side,0,0);
      let thumb=false,skin=false,bridge=0,inside=Infinity;
      const contacts=[false,false,false,false];
      for(let i=0;i<g.position.count;i++){
        const joint=bike.skeleton.bones[g.skinIndex.getX(i)];
        if(joint===lower)bridge++;
        if(joint!==hand)continue;
        assert.equal(g.portraitPart.getX(i),1);
        skin ||= color.fromBufferAttribute(g.color,i).getHex()===studentDyes.skin[person.look>>7&7];
        bike.getVertexPosition(i,point).applyMatrix4(local).sub(center);
        const along=point.dot(axis);
        point.addScaledVector(axis,-along);
        const r=point.length();
        inside=Math.min(inside,r);
        if(r>.023)continue;
        if(along<-.04&&point.z<-.009)thumb=true;
        if(point.z>.008&&point.y<.01){
          const digit=Math.floor((along+.04)/.02);
          if(digit>=0&&digit<4)contacts[digit]=true;
        }
      }
      assert(thumb&&contacts.every(Boolean),'incomplete wrap '+[thumb,...contacts]);
      assert(inside>.015&&inside<.0215,'pinched rubber or floating palm '+inside);
      assert(skin&&bridge>=10,'wrong skin dye or disconnected forearm');
      checked++;
    }
  }
  crew.handlebar.visible=true;
  for(const model of [0,1,2]){
    loan.electric=model>0;loan.blue=model===1;
    for(let h=0;h<8;h++){
      p.look=h<<7|h<<10|h<<13;p.color=h;
      peer.look=(7-h)<<7|(7-h)<<10|(7-h)<<13;
      for(let i=0;i<12;i++){
        p.yaw+=h%2?.093:-.093;
        p.x+=.13*Math.sin(p.yaw);p.z+=.13*Math.cos(p.yaw);
        peer.yaw=p.yaw;peer.x=p.x+1.6;peer.z=p.z;
        advance();
        if(i===0||i===11){
          checkHands(p,loan.electric);
          checkHands(peer,false);
        }
      }
    }
    // At maximum lean and both steering locks, even the sleeve edge must
    // clear the outdoor near plane. The first-person rig is a separate mesh.
    const bar=crew.handlebar,mesh=bar.children[0],{position,portraitPart}=mesh.geometry.attributes;
    for(const fov of [46,64,92])for(const roll of [-.16,0,.16])for(const turn of [-.141,.141]){
      camera.fov=fov;camera.updateProjectionMatrix();
      advance();bar.rotation.set(.199,0,roll,'ZXY');mesh.rotation.y=turn;
      bar.updateMatrixWorld(true);
      let visible=0,total=0;
      for(let i=0;i<position.count;i++){
        const skin=portraitPart.getX(i)===1;
        if(skin)total++;
        point.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld);
        const depth=-point.z;
        point.applyMatrix4(camera.projectionMatrix);
        if(Math.abs(point.y)>1||Math.abs(point.x)>1)continue;
        assert(depth>camera.near,'handlebar near clipping');
        if(skin)visible++;
      }
      assert(total>0&&visible>total*.55,'first-person hand framing');
    }
  }
  assert(steer>.21,'missed steering motion');
  for(const distance of [22,66]){
    advance(distance);
    const o=crew.actor(peer.id);
    assert(!o.getObjectByName('bike').geometry.attributes.portraitPart);
    assert(o.getObjectByName('手1').scale.x>.7,'distant hand still hidden');
  }
  p.action='wave';advance();
  const self=crew.actor(p.id);
  assert(!self.getObjectByName('bike').visible&&self.getObjectByName('手1').scale.x>.7);
  console.log(checked,'steering hand fits and 54 first-person views');
}

function profiles(){
  // The final neck cut must not invalidate the exclusive end of the ear
  // range. Both ears are sampled from the source material on the same mesh.
  for(const face of [0,2]){
    const {ear,earShade,neck}=studentHead(face);
    assert(ear[0]>0&&ear[1]===neck[0][0]&&earShade.length===ear[1]-ear[0],
      'lost ear shading when joining the neck');
  }
  const preview=buildAvatars({},null,true),point=new T.Vector3();
  const depth=(points,y0,y1)=>Math.max(...points.filter(([y])=>y>=y0&&y<=y1).map(([,z])=>z));
  let minBridge=Infinity,maxBridge=0;
  for(let style=0;style<4;style++)for(let face=0;face<4;face++)for(let features=0;features<4;features++){
    const look=face|(features<<2)|((style+face)<<7)|(1<<13);
    preview.update([{...actor,look,color:8*style+features}],.87,1/60);
    preview.root.updateMatrixWorld(true);
    const body=preview.actor(actor.id).getObjectByName('body');
    const {position,skinIndex,portraitPart}=body.geometry.attributes;
    const bones=body.skeleton.bones;
    const {surface,p,rim}=studentHead(face);
    const local=body.skeleton.getBoneByName('脑袋').matrixWorld.clone().invert().multiply(body.matrixWorld);
    body.skeleton.update();
    const cheek=[],front=[],irises=[[],[]],lips=[];
    for(let i=0;i<position.count;i++){
      const joint=bones[skinIndex.getX(i)].name;
      // Seen from the side, iris width is the depth span of the posed
      // vertices. Measure both eyes and the moving lips against the skin.
      if(joint==='瞳孔1'||joint==='瞳孔-1'||joint==='笑'){
        body.getVertexPosition(i,point).applyMatrix4(local);
        const gap=point.z-surface(point.x,point.y);
        if(joint==='笑')lips.push(gap);
        else{
          assert(gap>0&&gap<.022,'iris clipping or floating off the eye socket');
          irises[joint==='瞳孔1'?1:0].push(point.z);
        }
      }
      if(joint!=='脑袋'||portraitPart.getX(i)!==1)continue;
      const x=Math.abs(position.getX(i)),y=position.getY(i),z=position.getZ(i);
      if(x<.001&&z>.13)front.push([y,z]);
      if(x>.089&&x<.113&&z>.13)cheek.push([y,z]);
    }
    const tip=depth(front,-.099,-.081),bridge=tip-depth(front,-.042,-.018);
    const mouth=depth(front,-.135,-.125),chin=depth(front,-.177,-.157);
    const relief=depth(cheek,-.081,-.055)-depth(cheek,-.039,-.017);
    minBridge=Math.min(minBridge,bridge);maxBridge=Math.max(maxBridge,bridge);
    // The forehead should still bow out above the brow after fitting
    // the fringe. Check the centre profile of the actual posed head.
    assert(depth(front,.052,.103)>.23,'receding forehead under the fringe');
    assert(bridge>.02&&bridge<.038&&tip>mouth+.008,'bridge and nose tip');
    assert(chin>.213&&mouth>chin+.005,'profile below lower lip');
    assert(relief>.004&&relief<.034,'cheek / orbital rim');
    for(const iris of irises){
      const width=Math.max(...iris)-Math.min(...iris);
      assert(width>.026&&width<.045,'side view of iris');
    }
    assert(lips.length&&Math.min(...lips)>.0004&&Math.max(...lips)<.005,'lip fit');
    const throat=Math.max(...rim.map(i=>p[3*i+2]));
    assert(surface(0,-.16)-throat>.108,'neck hides the jaw');
  }
  console.log('64 sculpted profiles, nose bridge rise (mm)',
    (minBridge*456).toFixed(1)+'–'+(maxBridge*456).toFixed(1));
  // The street meshes use a much smaller set of cross sections. Check
  // that the front of the jaw and the nose survive both distance changes.
  for(const lod of [1,2]){
    const crowd=buildAvatars({},null,true,lod);
    for(let face=0;face<4;face++){
      crowd.update([{...actor,look:face}],.87,1/60);
      const body=crowd.actor(actor.id).getObjectByName('body');
      const {position,skinIndex}=body.geometry.attributes,front=[];
      for(let i=0;i<position.count;i++){
        if(body.skeleton.bones[skinIndex.getX(i)].name==='脑袋'&&Math.abs(position.getX(i))<.001)
          front.push([position.getY(i),position.getZ(i)]);
      }
      const tip=depth(front,-.104,-.084),mouth=depth(front,-.14,-.12),jaw=depth(front,-.17,-.15);
      assert(tip>mouth+.015&&tip<mouth+.036&&mouth>jaw&&jaw>.19,'street profile');
    }
  }
}

collars();
profiles();
riding();
// A set-in sleeve is a continuation of the shirt, even when the arm
// points up. Check both the rest topology and the skinned edge lengths.
function sleeveSeams(){
  const crew=buildAvatars({},null,true),a=new T.Vector3(),b=new T.Vector3();
  let seams=0;
  for(const outfit of [0,1,7])for(let face=0;face<4;face++){
    const p={...actor,look:face|(outfit<<13)|(1<<16)};
    crew.update([p],.84);
    const body=crew.actor(p.id).getObjectByName('body'),rig=body.skeleton;
    const {skinIndex}=body.geometry.attributes,indices=body.geometry.index.array;
    const torso=rig.bones.indexOf(rig.getBoneByName('衣身'));
    for(const side of [-1,1]){
      const arm=rig.bones.indexOf(rig.getBoneByName('衣袖'+side)),edges=new Map();
      for(let i=0;i<indices.length;i+=3)for(let j=0;j<3;j++){
        let u=indices[i+j],v=indices[i+(j+1)%3];
        if(skinIndex.getX(v)===arm)[u,v]=[v,u];
        if(skinIndex.getX(u)!==arm||skinIndex.getX(v)!==torso)continue;
        const key=u*skinIndex.count+v;
        if(!edges.has(key))edges.set(key,{u,v,uses:0});
        edges.get(key).uses++;
      }
      assert(edges.size>=32,'missing sleeve seam');
      for(const edge of edges.values())assert.equal(edge.uses,2,'open or doubled armhole');
      for(const action of ['idle','wave','cheer','bike']){
        p.action=action;crew.update([p],.84);crew.root.updateMatrixWorld(true);
        for(const {u,v} of edges.values()){
          body.getVertexPosition(u,a);body.getVertexPosition(v,b);
          assert(a.distanceTo(b)<.055,'stretched sleeve in '+action);
        }
      }
      seams++;
    }
  }
  console.log(seams,'joined sleeves in four poses');
}
sleeveSeams();
// Run the browser branch deterministically, allowing one modelling step per
// idle callback. The Node headless path otherwise resolves each mesh inline.
function classmates(){
  const jobs=[],ticks=[],mode={kind:''},camera=new T.PerspectiveCamera(60,1.8,.18,200);
  const cast=Function('THREE','mode','requestIdleCallback',source+'\nreturn buildAvatars;')(T,mode,f=>jobs.push(f));
  const crowd=cast({add(){},tick:f=>ticks.push(f),floor:()=>0,traffic:{players:[]}});
  const step=()=>jobs.shift()({timeRemaining:()=>0});
  const drain=()=>{
    let count=0;
    while(jobs.length){
      assert.equal(jobs.length,1,'more than one idle callback queued');
      assert(++count<500,'wardrobe queue did not empty');step();
    }
    return count;
  };
  let serial=0;
  function update(list,z=3){
    camera.position.set(0,1.6,z);
    for(const tick of ticks)tick(++serial/60,1/60,{camera,night:0,person:actor});
    crowd.update(list,serial/60,1/60);
    crowd.root.updateMatrixWorld(true);
    let visible=0;
    crowd.root.traverseVisible(it=>{if(it.isSkinnedMesh&&it.name==='body')visible++});
    assert.equal(visible,list.length,'waiting for detail hid a classmate');
    for(const p of list)assert(Number.isFinite(crowd.top(p.id)));
  }
  const p={...actor,id:'a',look:1<<13,color:10},q={...p,id:'b',x:.72,yaw:1.4,look:p.look|(4<<10),action:'bike'};
  const r={...p,id:'c',color:11,x:-.7,action:'wave'};
  const people=[p,q,r],body=id=>crowd.actor(id).getObjectByName('body'),geometry=id=>body(id).geometry;
  function compare(){
    const a=geometry('a'),b=geometry('b'),c=geometry('c');
    assert.equal(a,b,'duplicate cut at a different height');
    assert.equal(a.attributes.position,c.attributes.position);
    assert.equal(a.index,c.index);assert.notEqual(a.attributes.color,c.attributes.color);
    assert.notDeepEqual(a.attributes.color.array,c.attributes.color.array);
    assert.notEqual(body('a').skeleton,body('b').skeleton);
    assert.notEqual(body('a').skeleton.bones[0],body('b').skeleton.bones[0]);
    assert(crowd.actor('b').getObjectByName('bike')?.visible);
    return a;
  }
  update(people);
  const street=compare();
  assert(!street.attributes.portraitPart);
  step();update([]);update(people);assert(drain()>2);
  update(people);const close=compare();
  assert(close.attributes.portraitPart);
  for(let i=0;i<4;i++){
    update(people,65);assert.equal(compare(),street);
    update(people);assert.equal(compare(),close);
    update([]);update(people);assert.equal(compare(),close);
  }
  assert(!jobs.length,'cached LOD was rebuilt');
  p.look=2<<13;update(people);step();
  p.look=4<<13;update(people);drain();update(people);
  const suit=geometry('a');
  assert.notEqual(suit,close);assert(suit.attributes.portraitPart);
  update([{...p,id:'self'}]);assert.equal(geometry('self'),suit,'old request replaced the new outfit');
  update([{...q,look:5<<13}]);assert(jobs.length);
  mode.kind='camera';update([{...q,look:5<<13}]);
  const studio=geometry('b');assert(studio.attributes.portraitPart);
  drain();update([{...q,look:5<<13}]);assert.equal(geometry('b'),studio);
  mode.kind='';update(people);
  let released=0,activeRelease=0;
  close.addEventListener('dispose',()=>activeRelease++);
  for(let j=0;j<40;j++){
    update([q,{...actor,look:(j+1)*137}]);
    geometry('self').addEventListener('dispose',()=>released++);
  }
  assert.equal(activeRelease,0,'released an outfit still in use');
  assert(released>0,'unused wardrobe was unbounded');
  console.log('Staged arrivals, independent poses, shared colours, LOD and wardrobe eviction passed');
}
classmates();

function wardrobeCodes(){
  // Round glasses alone have two equivalent legacy representations.
  // Neither pair may change its appearance on opening an old save.
  const used=new Set();
  for(let outfit=0;outfit<10;outfit++)for(const head of [0,2,3])for(let frames=0;frames<4;frames++){
    const extra=!head&&frames===1?1:head,summer=outfit>=8;
    const look=(outfit===8?1:outfit===9?7:outfit)<<13|(extra===1?0:frames)<<18;
    for(const rest of [0,0x731fff,0x201215]){
      const style={look:look|rest,extra,summer};
      const saved=packWardrobe(style);
      assert(saved.look>=0&&saved.look<=0x7fffff&&saved.extra>=0&&saved.extra<=3);
      assert.deepEqual(unpackWardrobe(saved.look,saved.extra),style);
      if(!summer)assert.deepEqual(saved,{look:style.look,extra:style.extra});
      if(!rest){
        const key=saved.look*4+saved.extra;
        assert(!used.has(key),'summer code collision');used.add(key);
      }
    }
  }
  for(let outfit=0;outfit<8;outfit++){
    const legacy=(outfit<<13)|(1<<18);
    assert.equal(decodeStyle(unpackWardrobe(legacy,0).look).frames,1);
    assert.deepEqual(packWardrobe(unpackWardrobe(legacy,0)),{look:legacy,extra:0});
  }
  const preview=buildAvatars({},null,true),ticks=[];
  const cast=buildAvatars({tick:f=>ticks.push(f),floor:()=>0,add(){}});
  const camera=new T.PerspectiveCamera(64,1.8,.18,180);
  cast.handlebar.visible=true;
  for(const outfit of [1,7]){
    const common=(outfit<<13)|(1<<16)|1;
    preview.update([{...actor,look:common}],.84);
    const model=preview.actor(actor.id).getObjectByName('body'),previous=model.geometry,rig=model.skeleton;
    assert(!rig.getBoneByName('肩峰1'),'covered shoulder should not need a cap joint');
    const p={...actor,...packWardrobe({look:common,extra:0,summer:true})};
    preview.update([p],.84);
    const current=preview.actor(actor.id).getObjectByName('body').geometry;
    assert.notEqual(previous.index.count,current.index.count);
    assert.equal(preview.actor(actor.id).getObjectByName('body').skeleton,rig);
    if(outfit===7){
      const {skinIndex,skinWeight}=current.attributes;
      for(const side of [-1,1]){
        const cap=rig.getBoneByName('肩峰'+side),upper=rig.getBoneByName('衣袖'+side);
        assert(cap&&upper);
        let count=0;
        for(let i=0;i<skinIndex.count;i++)if(rig.bones[skinIndex.getY(i)]===cap){
          assert.equal(rig.bones[skinIndex.getX(i)],upper);
          assert(skinWeight.getY(i)>0);count++;
        }
        assert(count>0,'the exposed shoulder must follow its cap');
        preview.update([{...p,action:'cheer'}],1.2);
        const lift=cap.position.y-upper.position.y;
        assert(lift>0&&lift<.03,'shoulder should rise gently when cheering');
        assert(cap.quaternion.angleTo(upper.quaternion)>.1,'cap follows only part of the arm rotation');
      }
    }
    for(const extra of [0,1,2,3]){
      const pair=packWardrobe({look:common|(extra===1?0:3)<<18,extra,summer:true});
      const user={...actor,...pair};
      preview.update([user],.84);
      const who=preview.actor(actor.id);
      assert.equal(who.getObjectByName('body').geometry,current);
      assert.equal(!!who.getObjectByName('extra')?.visible,!!extra);
      assert.equal(!!who.getObjectByName('frames')?.visible,extra!==1);
      preview.update([{...user,costume:'graduate'}],.84);
      assert(who.getObjectByName('学士帽').scale.x>.5);
      for(const f of ticks)f(.84,1/60,{camera,night:0,person:user});
      assert(Number.isFinite(cast.handlebar.children[0].geometry.drawRange.count),'long sleeves on summer handlebars');
    }
    for(const z of [2,25,70]){
      camera.position.set(0,1.55,z);
      for(const tick of ticks)tick(.84,1/60,{camera,night:0,person:p});
      for(const action of ['idle','run','sit','bike','wave','crouch']){
        cast.update([{...p,id:'classmate',action}],.84);
        cast.root.updateMatrixWorld(true);
        const body=cast.actor('classmate').getObjectByName('body');
        body.skeleton.update();
        const {skinWeight,position}=body.geometry.attributes;
        assert(body.skeleton.boneMatrices.every(Number.isFinite));
        if(action!=='bike')continue;
        assert(position.array.every(Number.isFinite));
        for(let i=0;i<skinWeight.count;i++){
          const weight=skinWeight.getX(i)+skinWeight.getY(i)+skinWeight.getZ(i)+skinWeight.getW(i);
          assert(Math.abs(weight-1)<1e-5,'non-unit skin weight');
        }
      }
    }
  }
  console.log(used.size,'distinct outfits with glasses and headgear');
}
wardrobeCodes();

// Change from a long gown to a sailor skirt on the same rig. Check
// that the trailing pleats land on the seat while the front of the
// skirt still clears the knees, even at the extremes of stature.
function seatedCloth(){
  const v=new T.Vector3();
  let cases=0;
  for(const lod of [0,1,2]){
    const crew=buildAvatars({},null,true,lod);
    for(const h of [0,7])for(const outfit of [5,3,1]){
      const look=1|(h<<10)|(outfit<<13)|(1<<16),summer=outfit===1;
      const person={...actor,...packWardrobe({look,extra:0,summer}),action:'sit',weight:1};
      for(let i=0;i<45;i++)crew.update([person],i/60,1/60);
      crew.root.updateMatrixWorld(true);
      const body=crew.actor(person.id).getObjectByName('body'),rig=body.skeleton;
      rig.update();
      const toBody=rig.getBoneByName('衣身').matrixWorld.clone().invert().multiply(body.matrixWorld);
      const hem=rig.bones.indexOf(rig.getBoneByName('裙摆'));
      const {skinIndex,position}=body.geometry.attributes;
      let front=-Infinity,back=Infinity,frontY,backY;
      for(let i=0;i<position.count;i++){
        if(skinIndex.getX(i)!==hem||position.getY(i)>-.208)continue;
        body.getVertexPosition(i,v).applyMatrix4(toBody);
        if(v.z>front){front=v.z;frontY=v.y}
        if(v.z<back){back=v.z;backY=v.y}
      }
      const label='outfit '+outfit+', height '+h+', LOD '+lod;
      assert(back<-.06&&backY>-.16&&backY<-.03,'misplaced back pleats: '+label);
      if(summer){
        assert(front>.23&&front<.34&&frontY>.014&&frontY<.073,'folded lap: '+label);
        const band=rig.getBoneByName('袍腰');
        assert(band.quaternion.w===1&&band.scale.z===1,'stale gown transform: '+label);
      }else assert(front>.34&&front<.48&&frontY<0,'gown overhang: '+label);
      cases++;
    }
  }
  console.log(cases,'seated skirt and gown fits');
}
seatedCloth();

// Sample a complete turn of the crank. Project each raised knee
// forward onto the skinned gown, including its coarser silhouettes.
function pedalClearance(){
  const ray=new T.Ray(new T.Vector3(),new T.Vector3(0,0,1)),hit=new T.Vector3();
  let samples=0;
  for(const lod of [0,1,2])for(const outfit of [3,5]){
    const crew=buildAvatars({},null,true,lod);
    const p={...actor,yaw:0,action:'bike',look:1|(outfit<<13)|(1<<16)};
    const points=[];
    let least=Infinity,count=0;
    for(let j=0;j<44;j++){
      p.z+=4.83/32;
      crew.update([p],j/30,1/30);
      if(j<12)continue;
      crew.root.updateMatrixWorld(true);
      const mesh=crew.actor(p.id).getObjectByName('body'),rig=mesh.skeleton;
      rig.update();
      const g=mesh.geometry,indices=g.index.array,joints=g.attributes.skinIndex;
      const hem=rig.bones.indexOf(rig.getBoneByName('裙摆'));
      for(let i=0;i<joints.count;i++){
        if(joints.getX(i)===hem)mesh.getVertexPosition(i,points[i]??=new T.Vector3()).applyMatrix4(mesh.matrixWorld);
      }
      for(const side of [-1,1]){
        rig.getBoneByName('小腿'+side).getWorldPosition(ray.origin);
        if(ray.origin.y<.71)continue;
        let front=-Infinity;
        for(let i=0;i<indices.length;i+=3){
          const a=points[indices[i]],b=points[indices[i+1]],c=points[indices[i+2]];
          if(a&&b&&c&&ray.intersectTriangle(a,b,c,false,hit))front=Math.max(front,hit.z);
        }
        least=Math.min(least,front-ray.origin.z);
        count++;
      }
    }
    // The joint sits roughly 5 cm behind the front of the kneecap.
    assert(count>0&&least>.06,'exposed knee in outfit '+outfit+', LOD '+lod);
    samples+=count;
  }
  console.log(samples,'raised knees covered by the riding gown');
}
pedalClearance();

// A sharp elbow or knee can turn an inside ring back through its neighbour.
// Measure the actually posed skin, including stretched IK and wrist roll.
function foldedLimbs(){
  const crew=buildAvatars({tick(){},add(){},floor:()=>0});
  const p={...actor,extra:2},axis=new T.Vector3(),lo=new T.Vector3(),hi=new T.Vector3();
  const body=()=>crew.actor(p.id).getObjectByName('body');
  crew.update([p],0,1/30);
  assert(!body().skeleton.getBoneByName('肘弯1'),'hidden joints on a long sleeve');
  let rig,first,cut,frames=0;
  for(const outfit of [7,4])for(const motion of ['idle','walk','run','wave','cheer','heart','photo','sit','crouch','bike','read']){
    for(let vehicle=0;vehicle<(motion==='bike'?3:1);vehicle++)for(let h=0;h<8;h++){
      loan.electric=vehicle>0;loan.blue=vehicle===1;
      p.look=(outfit<<13)|(h<<10)|(1<<16);
      p.studying=motion==='read';p.action=p.studying?'sit':motion;
      for(let i=0;i<24;i++){
        if(p.action==='bike')p.yaw+=.149*Math.sin(i*.23);
        p.z+=p.action==='sit'?0:.098;
        crew.update([p],i/30,1/30);crew.root.updateMatrixWorld(true);
        const mesh=body();
        if(cut!==outfit){
          cut=outfit;rig??=mesh.skeleton;
          first=new Map();
          const {skinIndex,skinWeight}=mesh.geometry.attributes;
          for(let j=0;j<skinWeight.count;j++){
            const bone=rig.bones[skinIndex.getY(j)];
            if(skinWeight.getY(j)>0&&/^(膝盖|肘弯)/.test(bone.name)&&!first.has(bone))first.set(bone,j);
          }
          assert.equal(first.size,outfit===7?4:2,'both knees and any exposed elbows must blend');
        }
        assert.equal(mesh.skeleton,rig);
        rig.update();
        for(const [joint,start] of first){
          axis.set(0,1,0).transformDirection(joint.matrixWorld);
          // Include both rigid borders of the fifteen knee or seven
          // elbow rings. Skin and twill have different cross sections.
          const knee=joint.name.startsWith('膝盖'),rings=knee?15:7;
          const n=knee?(outfit===4?12:16):12;
          for(let j=start-n;j<start+rings*n;j++){
            mesh.getVertexPosition(j,lo).applyMatrix4(mesh.matrixWorld);
            mesh.getVertexPosition(j+n,hi).applyMatrix4(mesh.matrixWorld);
            assert(hi.sub(lo).dot(axis)>0,motion+' folded '+joint.name);
          }
        }
        frames++;
      }
    }
  }
  for(const outfit of [2,1,5,7]){
    p.look=outfit<<13;
    crew.update([p],1,1/30);
    for(const mesh of crew.actor(p.id).children)if(mesh.isSkinnedMesh)assert.equal(mesh.skeleton,rig);
  }
  loan.electric=loan.blue=false;
  console.log(frames,'frames with continuous inner elbow and knee rings');
}
foldedLimbs();

// Project the skinned back into the plane of the shirt. From the
// third-person camera the hair must cover the collar, and a veil must
// hang behind the hair. This also catches gaps when the rider leans in.
function backLayers(){
  const crew=buildAvatars({add(){},tick(){},floor:()=>0});
  const inv=new T.Matrix4(),v=new T.Vector3();
  const dt=1/30;
  let checks=0;
  for(const outfit of [0,1,2,5,7]){
    const p={...actor,look:1|outfit<<13|1<<16,color:8};
    for(const action of ['idle','run','bike','wave']){
      crew.update([],0,dt);
      p.action=action;
      for(let frame=0;frame<=32;frame++){
        p.yaw=.24*Math.sin(frame*.117);
        if(action==='run'||action==='bike')p.z+=.133;
        crew.update([p],frame*dt,dt);
        if(frame!==12&&frame!==30)continue;
        crew.root.updateMatrixWorld(true);
        const body=crew.actor(p.id).getObjectByName('body'),bones=body.skeleton.bones;
        body.skeleton.update();
        inv.copy(body.skeleton.getBoneByName('衣身').matrixWorld).invert().multiply(body.matrixWorld);
        const {skinIndex,portraitPart}=body.geometry.attributes,index=body.geometry.index.array;
        const layers=[[],[],[]],points=[];
        for(let i=0;i<index.length;i+=3){
          const a=index[i],name=bones[skinIndex.getX(a)].name;
          const material=portraitPart.getX(a);
          const layer=name==='衣身'&&material===0?0:name==='发梢'?(material===3?1:2):-1;
          if(layer<0)continue;
          for(let j=i;j<i+3;j++){
            const k=index[j];
            points[k]??=body.getVertexPosition(k,v).applyMatrix4(inv).clone();
            layers[layer].push(points[k]);
          }
        }
        for(const x of [-.045,0,.045]){
          const y=.395;
          const [cloth,hair,lace]=layers.map(points=>{
            let z=Infinity;
            for(let j=0;j<points.length;j+=3){
              const a=points[j],b=points[j+1],c=points[j+2];
              const det=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
              if(Math.abs(det)<1e-10)continue;
              const u=((x-a.x)*(c.y-a.y)-(y-a.y)*(c.x-a.x))/det;
              const w=((b.x-a.x)*(y-a.y)-(b.y-a.y)*(x-a.x))/det;
              if(u>=0&&w>=0&&u+w<=1)z=Math.min(z,a.z*(1-u-w)+b.z*u+c.z*w);
            }
            return z;
          });
          const id=outfit+' '+action+' '+frame+' '+x;
          assert(Number.isFinite(cloth)&&Number.isFinite(hair)&&hair<cloth,'hair hidden by collar '+id);
          if(outfit===5)assert(lace<hair,'veil through hair '+id);
          checks++;
        }
      }
    }
  }
  console.log(checks,'back views of long hair over collar and under veil');
}
backLayers();
