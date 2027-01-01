/* Run with node tests/avatar_fit.cjs. Measure the surfaces drawn by the
 * game, not just the heights and rotations of their parent joints. */
'use strict';
const assert=require('node:assert/strict');
const {shutterGap}=require('./character_fixture.cjs');
const {readFileSync}=require('node:fs'),{join}=require('node:path');
const root=join(__dirname,'..'),T=require(join(root,'assets','three.min.js'));
const read=name=>readFileSync(join(root,'src',name+'.js'),'utf8');
// Use the parked meshes so currentLoan follows the same path as in the game.
const shaders=read('shading');
const shapes=shaders.slice(shaders.indexOf('const shapeBank='),shaders.indexOf('function roundedDetail('));
const cycleModels=Function('THREE','WORLD',[read('core'),shapes,read('mobility'),
  'return cycleStyles.map(twoWheeler);'].join('\n'))(T,require('../assets/world.json'));
const rides=[
  {model:null,electric:false,blue:false,tint:null},
  ...cycleModels.map((_,model)=>({model,electric:model>=3,blue:true,tint:model>=3?'#119be3':'#1684c5'}))
];
const loan={...rides[0]};

const {lapGap}=require('../tools/qinghe/lap.cjs');
const V=(...a)=>new T.Vector3(...a),M=()=>new T.Matrix4();
const point=V(),axis=V(),centre=V(),local=M(),rim=M(),pedal=M(),indices=new WeakMap();
const actor={id:'self',x:0,y:0,z:0,room:'',yaw:0,look:0,color:0,extra:0,action:'idle'};

function figure(crew,id='self'){
  const root=crew.actor(id),bone=n=>root.getObjectByName(n);
  const body=root.children.find(x=>x.userData.campusCast).children[0];
  const {skeleton:rig,geometry:g}=body;
  root.updateMatrixWorld(true);
  rig.update();
  let by=indices.get(g);
  if(!by){
    by={};
    const {skinIndex}=g.attributes;
    for(let i=0;i<skinIndex.count;i++){
      const k=rig.bones[skinIndex.getX(i)].name;
      (by[k]??=[]).push(i);
    }
    indices.set(g,by);
  }
  return {body,bone,by,joint:n=>V().setFromMatrixPosition(rig.getBoneByName(n).matrixWorld).applyMatrix4(body.matrixWorld)};
}

async function verify(CampusCast){
const {buildAvatars,studentDyes,packWardrobe,unpackWardrobe,decodeStyle}=
  Function('THREE','activeCycle','CampusCast',read('avatar')+
    '\nreturn {buildAvatars,studentDyes,packWardrobe,unpackWardrobe,decodeStyle}')(T,loan,CampusCast);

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
}

// Inspect the actual first-person mesh in the plane perpendicular to
// each grip. The back should form one soft arch across the whole palm.
function roundedHands(g){
  const {position,portraitPart}=g.attributes;
  const p=new T.Vector3();
  // The forearms, palms and thumbs must stay closed with back-face
  // culling on. A mirrored hand needs the opposite index order.
  const edges=new Map(),ids=g.index.array;
  const volume=[0,0];
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  for(let i=0;i<Math.min(g.drawRange.count,ids.length);i+=3){
    if(portraitPart.getX(ids[i])!==4)continue;
    for(let j=0;j<3;j++){
      const x=ids[i+j],y=ids[i+(j+1)%3];
      assert.equal(portraitPart.getX(y),4);
      const key=Math.min(x,y)*position.count+Math.max(x,y);
      const edge=edges.get(key)||{count:0,balance:0};
      edge.count++;edge.balance+=x<y?1:-1;edges.set(key,edge);
    }
    a.fromBufferAttribute(position,ids[i]);
    b.fromBufferAttribute(position,ids[i+1]);
    c.fromBufferAttribute(position,ids[i+2]);
    volume[+(a.x>0)]+=a.dot(p.crossVectors(b,c));
  }
  assert([...edges.values()].every(({count,balance})=>count===2&&!balance),'open riding hand');
  assert(volume.every(x=>x>0),'inverted riding hand');
  for(const s of [-1,1]){
    const base=new T.Vector3(.193*s,.016,.002),tip=new T.Vector3(.332*s,.021,.039);
    const axis=tip.clone().sub(base).normalize();
    const up=new T.Vector3(0,1,0).projectOnPlane(axis).normalize().applyAxisAngle(axis,.59*s);
    base.lerp(tip,.425);
    const crown=new Array(7).fill(0);
    for(let i=0;i<position.count;i++){
      if(portraitPart.getX(i)!==4||position.getX(i)*s<=0)continue;
      p.fromBufferAttribute(position,i).sub(base);
      const lane=Math.round(p.dot(axis)*100)+3;
      if(lane>=0&&lane<7)crown[lane]=Math.max(crown[lane],p.dot(up));
    }
    assert(crown[3]>.05&&crown.every(h=>h>.039),'missing or flat riding hand');
    assert(crown[3]>Math.max(crown[0],crown[6])+.004,'lost rounded silhouette');
    for(let i=1;i<6;i++)
      assert(crown[i]+.001>=(crown[i-1]+crown[i+1])/2,'groove on the back of the hand');
  }
}

function hands({body,bone,by},s,electric,id){
  const key=s>0?'L':'R';
  // Work in the turning fork frame, including the rake of the electric grips.
  local.copy(bone('转向柱').matrixWorld).invert().multiply(body.matrixWorld);
  centre.set(s*.219,.901,.386);axis.set(s,0,0);
  if(electric){
    centre.set(s*.239,1.034+.006*61/129,.23123-.017*61/129);
    axis.set(s*.129,.006,-.017).normalize();
  }
  // Reen keeps her hands inside the bell sleeves. Gen's gloves are a
  // single piece and have no separate thumb mesh.
  const parts=body.name==='reen'?['Hand']:body.name==='gentian'?['Hand','Knuckles']:
    ['Hand','Knuckles','Digits','Thumb'];
  for(const part of parts){
    let closest=Infinity,lo=Infinity,hi=-Infinity,z=0;
    for(const i of by[part+key]){
      body.getVertexPosition(i,point).applyMatrix4(local).sub(centre);
      const along=point.dot(axis);
      if(Math.abs(along)>.06)continue;
      point.addScaledVector(axis,-along);
      const r=point.length();
      if(r<closest){closest=r;z=point.z}
      if(r<(body.name==='reen'?.054:.029)){lo=Math.min(lo,along);hi=Math.max(hi,along)}
    }
    if(body.name==='reen'){
      point.setFromMatrixPosition(body.skeleton.getBoneByName(part+key).matrixWorld).applyMatrix4(local).sub(centre);
      assert(Math.abs(point.dot(axis))<.001&&point.length()<.08,id+' wrist shifted off grip');
      assert(closest<.041&&hi-lo>.091,id+' cuff no longer spans grip '+closest);
      continue;
    }
    if(body.name==='gentian'){
      assert(closest>.014&&closest<.021,id+' glove left the grip '+closest);
      continue;
    }
    const finger=part==='Digits'||part==='Thumb';
    assert(closest>.016&&closest<(finger?.022:.027),id+' '+part+' gap '+closest);
    if(part==='Digits')assert(z>0&&lo<-.015&&hi>.015,id+' fingers on far side');
    if(part==='Thumb')assert(z<0&&lo<-.025,id+' thumb opposite fingers');
  }
}

function shoes({body,bone,by},s,electric,id){
  const platform=bone(electric?'自行车架':s>0?'右踏板':'左踏板');
  pedal.copy(platform.matrixWorld).invert().multiply(body.matrixWorld);
  rim.copy(bone('前轮').matrixWorld).invert().multiply(body.matrixWorld);
  const support=V(),tread=V();
  let low=1,x0=1,x1=-1,z0=1,z1=-1,clearance=1;
  for(const i of by[s>0?'ShoeL':'ShoeR']){
    body.getVertexPosition(i,tread);
    support.copy(tread).applyMatrix4(pedal);
    if(electric)support.sub(centre.set(.082*s,.289,.06+.018*s));
    else support.y-=.0195;
    low=Math.min(low,support.y);
    if(support.y<.004){
      x0=Math.min(x0,support.x);x1=Math.max(x1,support.x);
      z0=Math.min(z0,support.z);z1=Math.max(z1,support.z);
    }
    tread.applyMatrix4(rim);
    const r=Math.hypot(tread.y,tread.z),x=Math.abs(tread.x);
    // Use the actual torus for the private bike. On the rentals measure
    // the envelope of the tread and both slopes of the rounded sidewall.
    const R=electric?.212:.317,W=electric?.043:.023,bead=electric?.159:.278;
    const shoulder=(r-(R-.009))/.009;
    const edge=W*(.88-.41*shoulder);
    const gap=loan.model===null?Math.hypot(x,r-.294)-.023:
      Math.max(x-W,r-R,bead-r,Math.min(x-edge,x-W*.47));
    clearance=Math.min(clearance,gap);
  }
  assert(Math.abs(low)<.0001,id+' tread height '+low);
  const halfWidth=body.name==='gentian'||body.name==='reen'?.018:.025;
  assert(x0<-halfWidth&&x1>halfWidth&&z0<-.045&&z1>.044,id+' shoe off the platform');
  assert(clearance>.0005,id+' shoe on front tyre '+clearance);
}

function riding(){
  const ticks=[],crew=buildAvatars({cycleModels,add(){},floor:()=>0,tick:fn=>ticks.push(fn)});
  const camera=new T.PerspectiveCamera(64,16/9,.18,200),dt=1/30;
  const p={...actor,action:'bike'},peer={...p,id:'peer',x:1.6};
  let time=0,steer=0,checks=0;
  function step(turn,distance=2){
    time+=dt;p.yaw+=turn;
    p.x+=.14*Math.sin(p.yaw);p.z+=.14*Math.cos(p.yaw);
    peer.yaw=p.yaw;peer.x=p.x+1.6;peer.z=p.z;
    camera.position.set(p.x,1.7,p.z+distance);
    for(const tick of ticks)tick(time,dt,{camera,person:p,night:0});
    crew.update([p,peer],time,dt);
  }
  crew.handlebar.visible=true;
  for(const ride of rides){
    Object.assign(loan,ride);
    for(const who of [...CampusCast.residents,CampusCast.get('gentian'),CampusCast.get('reen')]){
      p.character=who.key;
      for(let h=0;h<studentDyes.height.length;h++){
        p.look=(who.look&~(7<<10))|(h<<10);
        peer.look=(who.look&~(7<<10))|((7-h)<<10);
        for(let i=0;i<12;i++){
          step(h%2?.217:-.217);
          if(i!==0&&i!==11)continue;
          for(const person of [p,peer]){
            const m=figure(crew,person.id);
            assert.equal(m.body.name,who.key,'peer selected a different skin');
            const electric=person===p&&ride.electric;
            const id=[who.key,person.id,ride.model,studentDyes.height[h],i].join('/');
            const fork=m.bone('转向柱');
            steer=Math.max(steer,Math.abs(fork.rotation.y));
            const hip=m.joint('Torso').applyMatrix4(m.bone('车座').matrixWorld.clone().invert());
            assert(Math.abs(hip.z+(electric?.238:.123))<.005&&
              Math.abs(hip.y-(electric?.793:.824))<.014,id+' shifted on saddle');
            for(const s of [-1,1])hands(m,s,electric,id);
            // Peer pedal motion uses the regular frame even when a loan is active.
            if(person===p)for(const s of [-1,1])shoes(m,s,electric,id);
            checks++;
          }
        }
      }
      // A whole revolution with the longest footwear at both steering locks.
      if(!ride.electric)for(const turn of [-.27,.27])for(let f=0;f<54;f++){
        step(turn);
        if(f<20)continue;
        const m=figure(crew);
        assert(Math.abs(m.bone('转向柱').rotation.y)>.4);
        for(const s of [-1,1])shoes(m,s,false,who.key+' full turn '+f);
      }
    }
    roundedHands(crew.handlebar.children[0].geometry);
  }
  Object.assign(loan,rides[0]);
  assert(steer>.32);
  p.action='wave';step(0);
  assert(!crew.actor(p.id).getObjectByName('bike').visible);
  console.log('PASS',checks,'riding fits across peer and local bikes, both locks, closed first-person hands');
}

// Test both directions. A finger can pierce the edge of the thumb pad
// without a single vertex lying on the opposing surface.
function closedHand({body,by},side,id){
  const {index}=body.geometry,vertices=[];
  const fingers=new Set([...by['Knuckles'+side],...by['Digits'+side]]);
  const thumb=new Set(by['Thumb'+side]),pads=[],curled=[];
  const pos=i=>vertices[i]??=body.getVertexPosition(i,V());
  for(let i=0;i<index.count;i+=3){
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
    const target=thumb.has(a)||thumb.has(b)||thumb.has(c)?pads:
      fingers.has(a)&&fingers.has(b)&&fingers.has(c)?curled:null;
    if(!target)continue;
    const tri=new T.Triangle(pos(a),pos(b),pos(c));
    target.push([tri,new T.Box3().setFromPoints([tri.a,tri.b,tri.c])]);
  }
  const ray=new T.Ray();
  function cut(a,b,face){
    ray.origin.copy(a);ray.direction.subVectors(b,a);
    return ray.intersectTriangle(face.a,face.b,face.c,false,point)&&
      point.distanceToSquared(a)>1e-14&&point.distanceToSquared(a)<ray.direction.lengthSq()-1e-14;
  }
  const overlaps=(u,v)=>cut(u.a,u.b,v)||cut(u.b,u.c,v)||cut(u.c,u.a,v);
  for(const [pad,pb] of pads)for(const [f,fb] of curled)
    if(pb.intersectsBox(fb)&&(overlaps(pad,f)||overlaps(f,pad)))
      assert.fail(id+' thumb through curled fingers '+side);
  let gap=Infinity;
  for(const i of thumb)for(const [f] of curled){
    const p=pos(i);
    gap=Math.min(gap,f.closestPointToPoint(p,point).distanceToSquared(p));
  }
  assert(gap<.004**2,id+' thumb away from fist '+side+' '+Math.sqrt(gap));
}

function proportions(){
  const crew=buildAvatars({},null,true);
  const events=['alumna','graduate','bride','groom'].map((cut,i)=>({
    ...CampusCast.get(i%2?'chenzhou':'qinghe'),cut,costume:['graduate','graduate','gown','suit'][i]}));
  const actions=['idle','sit','bike','crouch','run','wave','cheer','photo'];
  let lengths=0,palms=0,shutters=0;
  const guests=['gentian','reen'].map(CampusCast.get);
  for(const who of [...CampusCast.residents,...events,...guests])for(let h=0;h<8;h++){
    const guest=guests.includes(who);
    const id=(who.cut||who.key)+' '+studentDyes.height[h]+'cm';
    let rest;
    const person={...actor,look:who.look&~(7<<10)|h<<10,character:who.key,costume:who.costume};
    for(const action of actions){
      person.action=action;person.activity=action==='sit'?'休息':'';
      crew.update([],0);
      crew.update([person],0,1/30);
      crew.update([person],1,1/30);
      const m=figure(crew),{body,joint}=m,positions=[];
      assert.equal(body.name,who.cut||who.key);
      if(action==='cheer'&&!guest&&!who.cut&&studentDyes.height[h]===who.height){
        for(const k of ['R','L'])closedHand(m,k,id);
      }
      if(action==='photo'&&!guest&&!who.cut){
        const gap=shutterGap(crew.actor('self'),body);
        assert(gap<.002,id+' fingertip to shutter gap '+gap);
        shutters++;
      }
      for(const k of ['R','L'])for(const [a,b] of [
        ['Upper','Lower'],['Lower','Hand'],['Hand','Knuckles'],['Hand','Thumb'],['Thigh','Calf'],['Calf','Shoe']
      ])positions.push(joint(a+k).distanceTo(joint(b+k)));
      if(!rest){
        rest=positions;
        const shoulders=joint('UpperL').distanceTo(joint('UpperR'))*165/studentDyes.height[h];
        assert(guest?shoulders>.18&&shoulders<.21:shoulders>.225&&shoulders<.35,id+' shoulders '+shoulders);
        if(body.name==='qinghe')for(const side of ['L','R']){
          const knee=joint('Calf'+side),thigh=knee.distanceTo(joint('Thigh'+side));
          const shin=knee.distanceTo(joint('Shoe'+side));
          assert(Math.abs(shin/thigh-.95)<.01,id+' shin/thigh ratio '+shin/thigh);
        }
      }else positions.forEach((v,i)=>{
        assert(Math.abs(v-rest[i])<.0002,id+' '+action+' segment '+i+' length drift '+(v-rest[i]));
        lengths++;
      });
      if(action==='sit'){
        for(const g of lapGap(body)){
          assert(g>.0005&&g<.012,id+' finger to lap gap '+g);
          palms++;
        }
      }
    }
  }
  crew.dispose();
  console.log('PASS',lengths,'constant segment lengths,',palms,'palms and cuffs over bent knees,',shutters,'shutter contacts');
}

wardrobeCodes();
proportions();
riding();
}
require('./character_fixture.cjs').loadCharacters(undefined,{guests:true}).then(verify).catch(e=>{
  console.error(e);
  process.exitCode=1;
});
