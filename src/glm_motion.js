// GLM v003 by Asakitan · © 2026 Asakitan · LicenseRef-MITNC-1.1.
// See tools/xiyu/ATELIER-LICENSE.txt and THIRD_PARTY_NOTICES.md.
// Source takes and expression controls: Midolan Atelier bb17ec519 / web/rig.js.
// The campus owns translation. Only the two authored half-turns own a heading.
function glmTakes(scene,animations){
  const T=THREE;
  const skin=scene.getObjectByName('GlmSurface').skeleton;
  const names=new Map(),slots=new Map(),channels=[],morphs=[];
  // Most bone origins never move, including the fingers, ears and tail.
  // Reserve translation slots only for local IK and actual animation paths.
  const translations=new Set(['Root','Pelvis','Spine']);
  for(const clip of animations)for(const t of clip.tracks)
    if(t.name.endsWith('.position'))translations.add(t.name.slice(0,-9));
  let size=0;
  function channel(n,key,value){
    const count=key==='quaternion'?4:key==='position'?3:value.length;
    slots.set(n.name+'.'+key,size);
    channels.push({name:n.name,key,count,offset:size,value,
      foot:/^(Root|Pelvis|Thigh|Shin|Foot|Toe|Skirt)/.test(n.name)});
    size+=count;
  }
  const m=new T.Matrix4(),one=new T.Vector3();
  const bind=skin.bones.map((node,i)=>{
    const p=new T.Vector3(),q=new T.Quaternion();
    m.copy(skin.boneInverses[i]).invert().decompose(p,q,one);
    q.normalize();
    names.set(node.name,i);
    channel(node,'quaternion',node.quaternion);
    if(translations.has(node.name)||node.name.startsWith('Skirt'))channel(node,'position',node.position);
    return {p,q,inverse:q.clone().invert(),rest:node.quaternion};
  });
  scene.traverse(n=>{
    if(!n.morphTargetInfluences)return;
    channel(n,'morphTargetInfluences',n.morphTargetInfluences);
    morphs.push(n.name);
  });
  const home=new Float64Array(size);
  for(const c of channels){
    if(c.key==='morphTargetInfluences')home.set(c.value,c.offset);
    else c.value.toArray(home,c.offset);
  }
  // Shared interpolants only write into the corresponding take's scratch
  // pose. Missing gaze, root or wrist channels always start in bind space.
  const clips=new Map();
  for(const clip of animations){
    const frame=home.slice(),curves=[];
    for(const track of clip.tracks){
      const offset=slots.get(track.name),width=track.getValueSize();
      if(offset===undefined)throw Error('Unknown GLM channel '+track.name);
      const out=frame.subarray(offset,offset+width);
      const curve=track.createInterpolant(out);
      const v=track.values;
      let fixed=track.times.length===2;
      for(let j=0;fixed&&j<width;j++)fixed=v[j]===v[width+j];
      if(fixed)curve.evaluate(0);
      else curves.push(curve);
    }
    const duration=clip.duration;
    let last=NaN;
    clips.set(clip.name.toLowerCase(),{duration,sample(seconds){
      const time=Math.fround(Math.min(duration,Math.max(0,seconds)));
      if(time!==last){
        for(let k=0;k<curves.length;k++)curves[k].evaluate(time);
        last=time;
      }
      return frame;
    }});
  }
  const eyes=clips.get('eyes');
  const gaze=['L','R'].map(side=>{
    const offset=slots.get('Eye'+side+'.quaternion');
    return [58,146].map(tick=>new T.Quaternion().fromArray(eyes.sample(tick/120),offset));
  });
  return {clips,bind,channels,morphs,names,gaze,size,rootOffset:slots.get('Root.quaternion')};
}

function glmMotion(root,takes,trunk,limbs,modelScale=1){
  const T=THREE,{min,max,sin,cos,PI,exp}=Math;
  const V=(x,y,z)=>new T.Vector3(x,y,z),Q=()=>new T.Quaternion();
  const xAxis=V(1,0,0),yAxis=V(0,1,0),zAxis=V(0,0,1);
  const clamp=x=>min(1,max(0,x));
  function smooth(x){x=clamp(x);return x*x*(3-2*x)}
  const lerp=(a,b,t)=>a+(b-a)*t;
  const {clips,bind,names,gaze}=takes;
  const bones=root.getObjectByName('GlmSurface').skeleton.bones;
  const rig=Object.create(null);
  for(const bone of bones)rig[bone.name]=bone;
  const faces=[],bends={L:[],R:[]};
  for(const name of takes.morphs){
    const obj=rig[name]=root.getObjectByName(name);
    const dictionary=obj.morphTargetDictionary,weights=obj.morphTargetInfluences;
    if(dictionary['Blink.L']!==undefined)faces.push({weights,l:dictionary['Blink.L'],r:dictionary['Blink.R'],smile:dictionary.Smile});
    for(const side of ['L','R'])if(dictionary['Bend.'+side]!==undefined)bends[side].push(weights);
  }
  const channels=takes.channels.map(({name,key,count,offset,foot})=>({
    name,key,count,offset,foot,target:rig[name][key]
  }));
  let previous;
  const hips=channels.filter(c=>c.name==='Pelvis');
  let exitScale=1;
  function capture(clearHeading){
    previous??=new Float64Array(takes.size);
    exitScale=root.scale.x;
    for(const {target,offset,key} of channels){
      if(key==='morphTargetInfluences')previous.set(target,offset);
      else target.toArray(previous,offset);
    }
    if(clearHeading)rotation.identity().toArray(previous,takes.rootOffset);
  }
  function apply(frame){
    for(let i=0;i<channels.length;i++){
      const {target:v,offset:k,key,count}=channels[i];
      if(key==='morphTargetInfluences'){
        for(let j=0;j<count;j++)v[j]=frame[k+j];
      }else if(v.x!==frame[k]||v.y!==frame[k+1]||v.z!==frame[k+2]||
        count===4&&v.w!==frame[k+3])v.fromArray(frame,k);
    }
    root.scale.setScalar(1);
    rig.Root.position.set(0,0,0);
  }
  const vector=V(),rotation=Q(),angle=new T.Euler();
  function transition(weight,contacts,group=channels){
    // Blend from what was actually on screen, including a partially completed
    // fade and the hand IK, so a rapid re-press never rewinds the outgoing pose.
    root.scale.setScalar(lerp(exitScale,root.scale.x,weight));
    for(const {target:v,key,offset:k,count,foot} of group){
      if(contacts&&foot)continue;
      if(key==='morphTargetInfluences'){
        for(let j=0;j<count;j++)v[j]=lerp(previous[k+j],v[j],weight);
      }else if(count===4)v.slerp(rotation.fromArray(previous,k),1-weight);
      else v.lerp(vector.fromArray(previous,k),1-weight);
    }
  }
  const looks={
    open:[0,0,0],soft:[.52,.52,0],closed:[1,1,0],wink:[0,1,.84],
    'wink-l':[1,0,.84],'wink-r':[0,1,.84],smile:[0,0,1],happy:[1,1,1]
  };
  function face(l,r,smile){
    for(const f of faces){
      f.weights[f.l]=l;f.weights[f.r]=r;
      if(smile!==undefined)f.weights[f.smile]=smile;
    }
  }
  function expression(id){
    if(id==='look'||id==='look-l'||id==='look-r'){
      const i=id==='look-l'?0:1;
      rig.EyeL.quaternion.copy(gaze[0][i]);rig.EyeR.quaternion.copy(gaze[1][i]);
      face(0,0);
    }else if(Object.hasOwn(looks,id)){
      const value=looks[id];
      face(value[0],value[1],value[2]);
    }
  }
  // Distinct time constants leave the tip behind a direction change. These
  // are small offsets from each freshly sampled local rotation, never an
  // integration of last frame's bone angles. The clips already carry the
  // artist's follow-through, including the first and last planted steps.
  const chains=[
    ['Tail',12,.011,.059],['HairTrain',7,.016,.057],['HairVeil',5,.023,.061],
    ['HairDepthL',7,.016,.053],['HairDepthR',7,.016,.053],
    ['HairBreezeL',6,.015,.043],['HairBreezeR',6,.015,.043]
  ].map(([prefix,count,gain,drag])=>Array.from({length:count},(_,i)=>{
    const name=prefix+String(i+1).padStart(2,'0');
    const bone=rig[name];
    const parent=bind[names.get(bone.parent.name)];
    return {bone,parent,rate:36-12*i/count,gain,drag,turn:0,push:0};
  }));
  let carry=false;
  function follow(s,dt,reset,lod){
    const turn=s.turn||0,push=s.stride?.time?(s.stride.push||0)-(s.stride.stop?.042:0):0;
    if(!carry&&!turn&&!push)return;
    carry=false;
    for(let c=0;c<chains.length;c++){
      let yaw=turn,load=push;
      for(const j of chains[c]){
        if(reset||lod>=2&&c>2){
          j.turn=j.push=0;continue;
        }
        const f=1-exp(-dt*j.rate);
        yaw=j.turn+=f*(yaw-j.turn);load=j.push+=f*(load-j.push);
        if(Math.abs(yaw)+Math.abs(load)<.00012)continue;
        carry=true;
        rotation.setFromEuler(angle.set(load*j.drag,-yaw*j.gain,.22*yaw*j.gain,'YXZ'));
        j.bone.quaternion.premultiply(rotation.premultiply(j.parent.inverse).multiply(j.parent.q));
      }
    }
  }
  // Solve the contacts in the original, unscaled metre space. Each joint's
  // rest frame is recovered from its inverse bind, not inferred from a
  // vertical cylinder. No limb has to stretch when switching to a fixed seat.
  function contacts(){
    const base=key=>bind[names.get(key)];
    const map=Object.create(null);
    function joint(name){
      if(map[name])return map[name];
      const n=rig[name],parent=n.parent.isBone?joint(n.parent.name):null;
      const o={n,parent,home:base(name),p:V(),q:Q()};
      map[name]=o;
      return o;
    }
    const pelvis=joint('Pelvis'),spine=joint('Spine'),chest=joint('Chest'),neck=joint('Neck');
    function update(j){
      if(!j.parent){j.p.copy(j.n.position);j.q.copy(j.n.quaternion);return}
      j.p.copy(j.n.position).applyQuaternion(j.parent.q).add(j.parent.p);
      j.q.multiplyQuaternions(j.parent.q,j.n.quaternion);
    }
    const first=Q(),second=Q(),desired=Q(),inv=Q(),axis=V(),normal=V(),middle=V(),temp=V();
    const axisX=V(),axisZ=V(),mat=new T.Matrix4(),palm=Q();
    function frame(y,z,out){
      y.normalize();
      axisX.crossVectors(y,z).normalize();axisZ.crossVectors(axisX,y).normalize();
      return out.setFromRotationMatrix(mat.makeBasis(axisX,y,axisZ));
    }
    function orient(j,q){
      j.q.multiplyQuaternions(q,j.home.q);
      j.n.quaternion.copy(j.parent.q).invert().multiply(j.q);
    }
    function chain(a,b,c){
      const up=b.home.p.clone().sub(a.home.p),down=c.home.p.clone().sub(b.home.p);
      const u=up.length(),v=down.length(),maxReach=u+v-.00004;
      up.normalize();down.normalize();
      return {a,b,c,maxReach,solve(target,pole,tip){
        axis.subVectors(target,a.p);
        const d=max(Math.abs(u-v)+.0001,min(maxReach,axis.length()));
        axis.normalize();
        const along=(d*d+u*u-v*v)/(2*d);
        normal.copy(pole).addScaledVector(axis,-axis.dot(pole)).normalize();
        middle.copy(a.p).addScaledVector(axis,along)
          .addScaledVector(normal,Math.sqrt(max(0,u*u-along*along)));
        first.setFromUnitVectors(up,temp.subVectors(middle,a.p).normalize());
        second.setFromUnitVectors(down,temp.copy(a.p).addScaledVector(axis,d).sub(middle).normalize());
        orient(a,first);orient(b,second);orient(c,tip);
        b.p.copy(middle);c.p.copy(a.p).addScaledVector(axis,d);
        return (u*u+v*v-d*d)/(2*u*v);
      }};
    }
    const sides=limbs.map(guide=>{
      const u=guide.s,key=u>0?'L':'R',part=s=>joint(s+key);
      const arm=chain(part('UpperArm'),part('Forearm'),part('Hand'));
      const leg=chain(part('Thigh'),part('Shin'),part('Foot'));
      const line=base('Middle01'+key).p.clone().sub(arm.c.home.p);
      const thumb=base('Index01'+key).p.clone().sub(base('Little01'+key).p);
      const fingers=[];
      for(const digit of ['Thumb','Index','Middle','Ring','Little']){
        for(let i=1;i<=3;i++)fingers.push(part(digit+'0'+i));
      }
      return {u,key,guide,arm,leg,toe:part('Toe'),fingers,cap:part('Clavicle'),treadTag:{},
        align:frame(line,thumb,Q()).invert(),goal:V(),foot:Q(),knee:V(),
        forward:0,rise:0,out:0};
    });
    const skirt=Array.from({length:24},(_,i)=>{
      const prefix='Skirt'+String(i).padStart(2,'0'),a=PI*i/12;
      return {x:sin(a),z:cos(a),front:smooth((cos(a)+.13)/.86),row:[0,1,2,3,4].map(k=>joint(prefix+k))};
    });
    const direction=V(),across=V(),hint=V(),goal=V(),tilt=Q(),steer=Q(),local=V();
    const rim=[
      [0,0,-.048],[.025,0,-.035],[-.025,0,-.035],
      [.0286,0,-.0136],[-.0286,0,-.0136],[.026,0,.002],[-.026,0,.002],
      [.022,0,.068],[-.022,0,.068],
      [.024,0,.08],[-.024,0,.08],[.023,0,.094],[-.023,0,.094],
      [.022,0,.105],[-.022,0,.105],
      [.0227,0,.122],[-.0259,0,.122],[0,.002,.136],[.019,.002,.132],[-.019,.002,.132],[0,.005,.144]
    ];
    const toeTurn=Q(),toeJoint=V(),heel=V(),offset=V(),soleRoll=V();
    function placeFoot(side,s,size,bike,seat,squat,stepping){
      const {guide,u,leg,toe,goal:anchor,foot}=side,shoe=s.rig[guide.shoe];
      const pitch=shoe.rotation.x,turn=shoe.rotation.y,bank=shoe.rotation.z;
      const ride=bike&&!s.electric,free=s.inAir;
      anchor.copy(shoe.position).divideScalar(size);
      foot.copy(shoe.quaternion);
      const footLength=leg.c.home.p.y;
      toe.n.quaternion.copy(toe.home.rest);
      if(ride){
        // Keep the ball under the actual spindle in the tilted pedal
        // frame. The shared guide uses a flatter shoe and a shorter toe.
        offset.set(0,footLength-.0905/size,.048/modelScale-.085).applyQuaternion(foot);
        anchor.add(offset);
      }else if(bike||free){
        anchor.y+=footLength-.0905/size;
        anchor.z-=bike?.037:.011;
      }else{
        const id=u>0?1:0,f=s.stride?.feet?.[id];
        let amount=s.turning?1:stepping?s.stride.amount:0;
        if(stepping&&s.stride.stop){
          // Keep the support shoe where it stopped. Return to the GLM rest
          // width and toe direction only during that foot's own final step.
          const g=s.stride,t=1-g.time/g.stop,last=id===g.support;
          amount=smooth(g.stop)*(1-smooth(last?(t-.455)/.545:t/.455));
        }
        const planted=stepping&&f&&Number.isFinite(f.restX);
        const stance=1-max(squat,seat);
        if(planted){
          anchor.x+=(leg.c.home.p.x-f.restX/size)*(1-amount)*stance;
          anchor.z-=f.restZ/size*(1-amount)*stance;
        }else if(s.turning&&s.carriage){
          // The guide's two shoes stand at staggered depths. Transfer
          // the angular footprint to GLM's narrower, level neutral pair
          // instead of teleporting them to the guide when a pivot begins.
          const x=u*s.carriage.width,z=.024-u*s.carriage.depth;
          const a=Math.atan2(f.xLocal*z-f.zLocal*x,f.xLocal*x+f.zLocal*z);
          anchor.x=cos(a)*leg.c.home.p.x;
          anchor.z=-sin(a)*leg.c.home.p.x;
          foot.setFromEuler(angle.set(pitch,a,bank,'YXZ'));
        }else{
          anchor.x=lerp(leg.c.home.p.x,anchor.x,1-stance);
          anchor.z*=1-stance;
        }
        if(!s.turning&&stance){
          foot.setFromEuler(angle.set(pitch,turn*(1-stance*(1-amount)),bank,'YXZ'));
        }
        // Roll about the short heel, then about the ball and the toe.
        // The toe's dorsiflexion belongs to its own oblique rest frame.
        const grade=shoe.surface;
        const groundPitch=grade?grade.turn:pitch;
        const bend=-.83*max(0,groundPitch)*amount;
        toeTurn.setFromAxisAngle(xAxis,bend);
        toe.n.quaternion.multiply(rotation.copy(toe.home.inverse).multiply(toeTurn).multiply(toe.home.q));
        toeJoint.subVectors(toe.home.p,leg.c.home.p);
        let low=Infinity;
        for(let i=0;i<rim.length;i++){
          heel.fromArray(rim[i]);heel.y-=footLength;
          if(heel.z>.071)heel.sub(toeJoint).applyQuaternion(toeTurn).add(toeJoint);
          low=min(low,heel.applyQuaternion(foot).y);
        }
        const guidePitch=shoe.surface?.slope?pitch+shoe.surface.slope:pitch;
        const b=sin(guidePitch),c=cos(guidePitch);
        const school=.034*b+max(.0905*c+.08342*Math.abs(b),.08599*c+.11704*Math.abs(b));
        anchor.y+=-low-(school+.001)/size;
        if(stepping){
          const oldZ=(1-cos(groundPitch))*(groundPitch>0?.15104:-.08304)+.085985*sin(groundPitch);
          const z=groundPitch>0?.122:-.048;
          soleRoll.set(0,-footLength,z);
          if(groundPitch>0)soleRoll.sub(toeJoint).applyQuaternion(toeTurn).add(toeJoint);
          const dz=z-soleRoll.applyAxisAngle(xAxis,pitch).z-oldZ/size;
          anchor.z+=dz*cos(turn);anchor.x+=dz*sin(turn);
        }
        if(grade?.sample&&grade.tread===side.treadTag&&!stepping&&!s.turning){
          anchor.y=grade.clearance;
        }else if(grade?.sample){
          // A stair lip can reach this heel without touching the guide's,
          // and the shorter toe pivots around a different point on a grade.
          // Recheck the local player's actual tread in the selected deck.
          const c=cos(s.heading),d=sin(s.heading),metres=s.obj.scale.y*size;
          const origin=s.obj.position;
          let support=-Infinity;
          for(let i=0;i<rim.length;i++){
            heel.fromArray(rim[i]);heel.y-=footLength;
            if(heel.z>.071)heel.sub(toeJoint).applyQuaternion(toeTurn).add(toeJoint);
            heel.applyQuaternion(foot);
            const x=anchor.x+heel.x,z=anchor.z+heel.z;
            const y=grade.sample(origin.x+(c*x+d*z)*metres,origin.z+(c*z-d*x)*metres,grade.from);
            if(Math.abs(y-grade.from)<.47)support=max(support,(y-origin.y)/metres-heel.y);
          }
          if(Number.isFinite(support)){
            const rise=max(0,grade.fy-.091)/size;
            anchor.y=grade.slope||grade.roll?
              min(support+rise,max(anchor.y,support+rise*.62)):
              max(anchor.y,support+rise*.62);
            if(!stepping&&!s.turning&&!seat&&!squat){
              grade.tread=side.treadTag;
              grade.clearance=anchor.y;
            }
          }
        }
      }
      const p=leg.a.p;
      const reach=leg.maxReach;
      const room=reach*reach-(anchor.x-p.x)**2-(anchor.z-p.z)**2;
      return max(0,p.y-anchor.y-Math.sqrt(max(.002,room)));
    }
    // Press only on the adjacent gore of the skirt. Each of the 24
    // vertical chains has five sewn rows. Subtracting the previous shift
    // before transforming to parent space avoids multiplying the motion
    // by the number of rows. The clip's existing overshoot is preserved.
    const previousShift=V(),move=V();
    const loadZ=[0,.263,.835,.98,1],loadY=[0,.14,.57,.84,.73];
    const lapY=[0,.081,.197,.278,.307],lapZ=[0,.060,.136,.203,.243];
    const tuckY=[0,.008,.063,.115,.172],tuckZ=[0,.006,.056,.156,.257];
    function panels(bike,seat,squat){
      const right=sides[0],left=sides[1];
      const fold=max(seat,squat,bike?1:0);
      for(const {row,x,z,front} of skirt){
        const share=smooth(.5+x*1.75);
        const bend=lerp(right.forward,left.forward,share),height=lerp(right.rise,left.rise,share);
        const projection=lerp(bend,max(right.forward,left.forward),smooth(1-Math.abs(x)/.69));
        const rise=lerp(height,max(right.rise,left.rise),smooth(1-Math.abs(x)/.69));
        const push=max(0,projection-.114),upslope=max(0,rise+.31);
        const side=x>0?left:right;
        previousShift.set(0,0,0);
        row[0].q.multiplyQuaternions(pelvis.q,row[0].n.quaternion);
        for(let k=1;k<=4;k++){
          const j=row[k];
          const press=max(0,push-fold*.257),up=max(0,upslope-fold*.31);
          const depth=front*(fold*lapZ[k]+press*loadZ[k])+(1-front)*tuckZ[k]*fold;
          const rear=smooth((-z-.12)/.69);
          const lift=front*(fold*lapY[k]+up*loadY[k]*.79)+(1-front)*(tuckY[k]+.124*rear*loadZ[k])*fold;
          move.set(x*(fold*.023+side.out)*loadZ[k],lift,depth);
          if(bike&&k>1)move.z-=Math.pow(max(0,z),18)*(.028+.036*k)*fold;
          temp.subVectors(move,previousShift).applyQuaternion(inv.copy(j.parent.q).invert());
          j.n.position.add(temp);
          previousShift.copy(move);
          j.q.multiplyQuaternions(j.parent.q,j.n.quaternion);
        }
      }
    }
    const propQ=Q(),propCenter=V(),propScale=V();
    // Fit the actual finger pads to the 20.5 mm rubber sleeve. The radial
    // correction is in character space, so the bar, unlike the gloves,
    // keeps its diameter when the rider changes height.
    const gripAngles=[.9859,.68886,.38,.29262,.84349,.64744,.24571,.84763,.68025,.20788,.86328,.69491,.30597,.90922,.70243];
    const gripSlope=[.061,.007,0,-.033,-.023,-.006,-.027,-.022,-.005,-.015,-.011,-.003,-.010,-.008,-.003];
    const gripFan=[.3,.03428,-.01621,-.11127,-.05991];
    // Independent grips, measured in the unscaled camera frame. The
    // shutter is 88 mm to the right of the lens, 88.3 mm above its axis.
    const shutter={
      wrist:V(-.151818,.021726,-.041083),hand:Q().set(.828149,-.257397,.355606,-.348512).normalize(),
      flex:[-.18851,.93199,.76840,.05597,.33198,.35796,.05378,.29774,.41846,.08016,.28114,.45421,.23214,.41091,.57788],
      fan:[.17432,.22688,.04157,-.06086,.05527]
    };
    const support={
      wrist:V(.140694,-.0425845,-.036528),hand:Q().set(.723834,.416999,-.457077,-.30538).normalize(),
      flex:[.78708,.69214,.21459,.41178,.49866,.34813,.36274,.53419,.39210,.27548,.4958,.40999,.17832,.31423,.30786],
      fan:[.38132,-.67,-.46934,-.17493,.36683]
    };
    function wrist(side,s,t,mode,size){
      const {u,key,arm,guide,cap,align,fingers}=side;
      const body=s.rig[trunk],bike=mode==='bike',photo=mode==='photo';
      const letter=mode==='fresh',wave=mode==='wave',hop=mode==='jump',flying=mode==='fly';
      const lift=wave?.225:mode==='cheer'?.315:hop?.245:flying?.136:bike?.078:photo?.147:0;
      if(lift){
        const turn=tilt.setFromAxisAngle(zAxis,u*lift);
        cap.n.quaternion.premultiply(turn.premultiply(chest.home.inverse).multiply(chest.home.q));
        update(cap);
      }
      update(arm.a);
      const hand=s.rig[guide.palm];
      goal.copy(hand.position).multiply(body.scale).applyQuaternion(body.quaternion)
        .add(body.position).divideScalar(size);
      let flex=.022,splay=.02,angles=null,fan=null,radius=0;
      if(bike){
        const bar=s.electric;
        const yaw=(s.steer||0)+(bar?u*.131:0);
        steer.setFromAxisAngle(yAxis,yaw);
        if(bar)steer.multiply(tilt.setFromAxisAngle(zAxis,u*.046));
        if(s.barDelta)goal.addScaledVector(s.barDelta,1/size);
        radius=(.0205/size-.0200863)*500;
        goal.add(temp.set(.001*u,.05558+.00165*radius,-.01654+.00025*Math.abs(radius)).applyQuaternion(steer));
        hint.set(u*.60,-1,-.57);
        palm.set(.046319+.0041*radius,u*(.727477-.0031*radius),
          u*(-.529214-.0046*radius),-.434239+.0013*radius).normalize().premultiply(steer);
        angles=gripAngles;fan=gripFan;
      }else if(letter||photo){
        const object=s.rig.find(n=>n.name===(photo?'相机':'录取通知书'));
        propCenter.copy(object.position).multiply(body.scale).applyQuaternion(body.quaternion)
          .add(body.position).divideScalar(size);
        propQ.multiplyQuaternions(body.quaternion,object.quaternion);
        propScale.copy(object.scale).multiply(body.scale).divideScalar(size);
        if(letter){
          local.set(u*.2557,-.084,.01635);
          direction.set(-u*.77,.64,.151);
          across.set(u*.51,.66,-.30);
          flex=.056;
        }else{
          const grip=u<0?shutter:support;
          local.copy(grip.wrist);
          palm.multiplyQuaternions(propQ,grip.hand);
          angles=grip.flex;fan=grip.fan;
        }
        goal.copy(local).multiply(propScale).applyQuaternion(propQ).add(propCenter);
        if(letter){direction.applyQuaternion(propQ);across.applyQuaternion(propQ)}
        hint.set(u*.85,-1,-.545).applyQuaternion(body.quaternion);
      }else if(wave){
        const age=t-(s.start||0),sweep=sin(age*10.28),drift=sin(age*5.14-.32);
        goal.set(u*(.254+.048*sweep),1.46+.016*drift,.139+.021*drift);
        hint.set(u*.81,-.71,-.61);
        direction.set(u*(.17+.37*sin(age*10.28-.63)),1,-.058);
        across.set(-u,.14,.03);splay=.135;flex=-.021;
      }else if(hop||mode==='cheer'){
        const beat=9.4*t+u*.24;
        goal.set(u*(hop?.378:.272+.029*sin(beat)),hop?1.535:1.587+.039*sin(beat-.54),.066+u*.032);
        hint.set(u*.81,-.56,-.57);
        direction.set(u*(hop?.75:.18),.94,.078);
        across.set(-u,.18,.32);flex=hop?.028:.82;splay=hop?.16:0;
      }else if(flying){
        goal.set(u*(.488-.083*s.glide),1.207-.092*s.glide,.036-.184*s.glide);
        hint.set(.18*u,-1,-.27);
        direction.set(u,-.08,-.19);across.set(.11,0,.86);splay=.137;
      }else{
        if(!s.studying){
          goal.x=u*(mode==='crouch'?.162:.127);
          goal.y=pelvis.p.y+(mode==='crouch'?.093:.099);
          goal.z=pelvis.p.z+(mode==='crouch'?.262:.246);
        }else goal.y+=.028;
        hint.set(u*.72,-1,-.47);
        direction.set(-u*.31,-.41,.82);
        across.set(-u,.055,-.29);flex=.098;
      }
      if(!bike&&!photo)frame(direction,across,palm).multiply(align);
      const bend=arm.solve(goal,hint,palm);
      // GLM's cuff and its pen shell have two independent bend targets.
      // Leave the opposite sleeve, and the two facial primitives, alone.
      for(const weights of bends[key])weights[0]=.25*smooth((bend+.75)/1.43);
      for(let k=0;k<fingers.length;k++){
        const j=fingers[k],digit=Math.floor(k/3);
        const curl=bike?angles[k]+radius*gripSlope[k]:angles?angles[k]:flex*(k<3?.49:k%3===1?1.11:k%3===2?.69:.66);
        j.n.quaternion.copy(j.home.rest).multiply(rotation.setFromAxisAngle(zAxis,-u*curl));
        if(k%3===0)j.n.quaternion.multiply(rotation.setFromAxisAngle(xAxis,fan?fan[digit]:(2.12-digit)*splay));
      }
    }
    // The original runway jog is 1.66 m/s. At campus speed tuck the
    // elbows, then drive opposite the advancing knee. Use the same guide
    // phase as the locked footprints; the wrist lags the shoulder.
    function driveArms(s){
      const g=s.stride;
      const effort=g.amount*(.42+.58*smooth(g.pace/1.55));
      const jog=g.jog,dash=g.dash;
      const swing=.128+.223*jog+.073*dash;
      const curl=.138+.606*jog+.143*dash;
      for(const {u,arm,cap,fingers,key} of sides){
        const lead=u*(.976*g.sin-.218*g.cos);
        const lag=u*(.89*g.sin-.455*g.cos);
        const angle=effort*(.074+.171*jog-swing*lead-.029*(g.braking||0));
        const bend=effort*(-curl-.074*lag-.068*jog*lead);
        rotation.setFromAxisAngle(xAxis,angle).multiply(tilt.setFromAxisAngle(zAxis,u*.02*effort));
        arm.a.n.quaternion.premultiply(rotation.premultiply(cap.home.inverse).multiply(cap.home.q));
        rotation.setFromAxisAngle(xAxis,bend);
        arm.b.n.quaternion.premultiply(rotation.premultiply(arm.a.home.inverse).multiply(arm.a.home.q));
        for(const weights of bends[key])weights[0]=max(weights[0],.197*effort*jog);
        const grip=(.126+.283*jog+.114*dash)*effort;
        for(let k=0;k<fingers.length;k++){
          fingers[k].n.quaternion.multiply(rotation.setFromAxisAngle(zAxis,-u*grip*(k<3?.28:k%3===1?1:.66)));
        }
      }
    }
    function bodyPose(s,kind,stepping){
      const body=s.rig[trunk],ride=kind==='bike',seat=ride?0:s.seat||0;
      const squat=ride?0:s.squat||0;
      const scale=s.torsoHeight||1,size=modelScale*scale;
      const contact=max(seat,squat,ride?1:0);
      root.scale.setScalar(scale);
      const P=rig.Pelvis.position;
      if(s.turning)P.x+=.013*(s.stepAside||0);
      if(contact>0||s.flying){
        const short=max(0,1-scale);
        const seatedY=body.position.y/size+(ride?.027:.022);
        const targetY=ride?seatedY:lerp(.96+min(0,body.position.y-.843)*(.5+.5*contact)/size,seatedY,seat);
        if(s.flying)P.y=.919-.10*s.glide;
        else P.y=targetY;
        P.x=lerp(P.x,body.position.x/size,s.flying?1:contact);
        P.z=body.position.z/size+seat*short*.27;
        const lean=body.rotation.x+(ride?(s.electric?.195:.344)+1.07*short+.61*s.steer*s.steer:0);
        if(ride){
          // Let the shoulder girdle reach through the turn before asking
          // the elbow to extend. Both hands stay on the fixed fork.
          const leanBase=(s.electric?.142:.334)+.75*Math.abs(s.steer);
          rotation.setFromAxisAngle(xAxis,leanBase);
          rig.Spine.position.applyQuaternion(rotation.premultiply(base('Pelvis').inverse).multiply(base('Pelvis').q));
        }
        const turn=ride?s.steer*1.11:0;
        const headTurn=ride?s.steer*.68:0;
        const headPitch=s.flying?.071:body.rotation.x*(ride?.18:.49);
        const tiltHead=body.rotation.z*.22;
        desired.setFromEuler(angle.set(lean,turn,body.rotation.z,'YXZ'));
        rig.Spine.quaternion.copy(base('Pelvis').inverse).multiply(desired).multiply(base('Spine').q);
        desired.invert().multiply(rotation.setFromEuler(angle.set(headPitch,headTurn,tiltHead,'YXZ')));
        rig.Neck.quaternion.copy(base('Chest').inverse).multiply(desired).multiply(base('Neck').q);
        // Keep the tail base fixed to the belt and the hanging lengths
        // clear of the rear wheel, bench edge and shoulders.
        rotation.setFromEuler(angle.set(.405*seat+.237*squat+(ride?.315:0),0,-.087*seat));
        rig.Tail01.quaternion.premultiply(rotation.premultiply(base('Pelvis').inverse).multiply(base('Pelvis').q));
        const rear=.21*seat+.20*squat+(ride?.26:0)+.46*(s.glide||0);
        rotation.setFromAxisAngle(xAxis,rear).premultiply(base('Head').inverse).multiply(base('Head').q);
        for(const bone of [rig.HairTrain01,rig.HairVeil01,rig.HairDepthR01,rig.HairDepthL01])
          bone.quaternion.premultiply(rotation);
      }
      // The screen camera and admission letter follow the existing guide
      // torso. Lean with it when reaching, without moving the camera twice.
      if(kind==='photo'&&!contact)rig.Spine.rotateX(.052);
      update(map.Root);update(pelvis);
      let dip=0;
      for(const side of sides){
        update(side.leg.a);
        dip=max(dip,placeFoot(side,s,size,ride,seat,squat,stepping));
      }
      if(dip){
        P.y-=min(.17,dip);update(pelvis);
      }
      for(const side of sides){
        const {leg,goal:anchor,u}=side;
        update(leg.a);
        hint.set(u*(squat?.174:ride?.092:.031),0,1);
        if(!ride&&!seat&&!squat){
          hint.x+=sin(side.foot.y*2)*.46;
        }
        leg.solve(anchor,hint,side.foot);
        side.knee.subVectors(leg.b.p,pelvis.p);
        side.forward=side.knee.z;
        side.rise=side.knee.y;
        side.out=max(0,Math.abs(side.knee.x)-.106);
      }
      panels(ride,seat,squat);
    }
    const handJoints=sides.map(({arm,fingers})=>[arm.a,arm.b,arm.c,...fingers]
      .map(j=>({node:j.n,from:Q()})));
    return function solve(s,t,kind,stepping){
      const fixed=kind==='bike'||kind==='sit'||kind==='crouch'||kind==='jump'||s.flying||s.seat||s.squat;
      const fitting=stepping||fixed||s.turning||s.rig[limbs[0].shoe]?.surface||s.rig[limbs[1].shoe]?.surface;
      if(fitting)bodyPose(s,kind,stepping);
      if(stepping&&!s.stride.stop&&!fixed&&Number.isFinite(s.stride.sin))driveArms(s);
      const mode=s.fresh?'fresh':s.flying?'fly':s.squat?'crouch':s.seat?'sit':kind;
      if(mode==='wave'||mode==='photo'||mode==='cheer'||mode==='fresh'||mode==='fly'||fixed){
        update(map.Root);update(pelvis);update(spine);update(chest);
        for(const side of sides){
          update(side.cap);
          if(mode==='wave'&&side.u>0)continue;
          const transfer=mode==='crouch'||mode==='sit'?smooth(max(s.squat,s.seat)*1.16):1;
          const joints=handJoints[side.u>0?1:0];
          if(transfer<1)for(const j of joints)j.from.copy(j.node.quaternion);
          wrist(side,s,t,mode,modelScale*(s.torsoHeight||1));
          if(transfer<1){
            for(const j of joints)j.node.quaternion.slerp(j.from,1-transfer);
            for(const weight of bends[side.key])weight[0]*=transfer;
          }
        }
      }
    };
  }

  let current,oldId,oldKind,oldFace,oldStatic=false,wasFlying,wasFresh;
  let phase=0,shift=0,seconds=0,fade=1,fadeTime=.2,solve;
  const normal=key=>key==='walk'||key==='run'||key==='idle';
  return function pose(s,t=0,dt=0,fresh=false,lod=0){
    const kind=(s.motion||s.action||'idle').toLowerCase(),g=s.stride;
    const seek=Number.isFinite(s.motionTime);
    const studio=!!s.motion||seek||!!s.motionId;
    const live=!!(limbs?.length===2&&s.rig?.[trunk]);
    const reduced=s.reduced??(typeof reduceMotion==='function'&&reduceMotion());
    const stepping=!studio&&!!g?.time&&(normal(kind)||kind==='crouch')&&!s.flying&&!s.fresh;
    const speed=g?.pace||0;
    const moving=stepping&&!g.stop;
    const running=speed>(current==='run'?1.82:2.01);
    const key=moving?(running?'run':'walk'):!studio&&g&&normal(kind)?'idle':clips.has(kind)?kind:'idle';
    const clip=clips.get(key),duration=clip.duration;
    const freeze=reduced&&!moving&&(!studio||kind==='idle')&&!seek&&!s.turning;
    const restart=s.motionId!==oldId;
    const changed=key!==current||kind!==oldKind||restart||wasFresh!==s.fresh||s.flying!==wasFlying;
    const hold=freeze&&kind==='idle'&&!g?.time&&!s.fresh&&!s.seat&&!s.squat&&!s.flying;
    if(!fresh&&hold&&oldStatic&&!changed&&s.expression===oldFace)return false;
    oldStatic=hold;oldFace=s.expression;
    const first=!current||fresh||seek;
    if(changed||first){
      const outgoing=current;
      const sameGait=normal(kind)&&normal(oldKind);
      const instant=first||freeze||s.fresh||s.flying||wasFresh||
        (kind==='idle'&&live&&(s.seat||s.squat))||kind==='sit'||kind==='crouch';
      fade=instant?1:0;
      // A completed half-turn hands its yaw to the studio's orbit. When
      // interrupted, its new camera angle owns the view immediately. Never
      // rewind the same 180 degrees as part of the limb crossfade.
      if(!instant)capture(studio&&(oldKind==='turn'||oldKind==='arrival'));
      fadeTime=sameGait?.204:kind==='jump'?.221:kind==='photo'?.256:
        kind==='bike'?.281:kind==='wave'||kind==='cheer'||oldKind==='cheer'?.328:.266;
      if(!sameGait||first||restart||outgoing!==key)seconds=0;
      current=key;oldId=s.motionId;oldKind=kind;wasFlying=s.flying;wasFresh=s.fresh;
    }
    let elapsed;
    if(seek)elapsed=min(duration,max(0,s.motionTime));
    else if(freeze)elapsed=key==='heart'?1.65:0;
    else if(moving){
      // The source's left mid-stance is at 0.25 s walking or 0.10 s
      // running. Both clips contain two complete strides and loop cleanly.
      if(live&&Number.isFinite(s.phase)){
        if(first)shift=0;
        else if(s.phase<phase-.5)shift=1-shift;
        phase=s.phase;
      }else{
        const pace=running?min(2.19,1.43+.83*(1-exp(-.3*max(0,speed-1.7)))):min(1.52,max(.55,speed/.91));
        phase+=dt*pace;if(phase>=1){phase%=1;shift=1-shift}
      }
      elapsed=((phase+shift)*duration*.5+(running?.10:.25))%duration;
    }else{
      seconds+=max(0,dt);
      elapsed=key==='turn'||key==='arrival'?min(duration,seconds):seconds%duration;
      if(!studio&&key==='heart')elapsed=min(2.34,seconds*1.68);
      // Avatar IDs give classmates different breathing and glance phases.
      if(!studio&&key==='idle'&&s.seed)elapsed=(elapsed+s.seed)%duration;
    }
    apply(clip.sample(elapsed));
    // Interpolate the pelvis before solving the stance leg. A blend
    // after IK could pull a foot through both otherwise valid contacts.
    if(fade<1){
      fade=min(1,fade+dt/fadeTime);
      if(fade<1&&stepping&&live)transition(smooth(fade),false,hips);
    }
    const authored=studio&&clips.has(kind)&&!s.fresh&&!s.flying;
    if(!authored){
      if(!freeze){
        const turn=s.turn||0,lean=(g?.push||0)+(moving?(g?.amount??1)*(.148*(g?.jog||0)+.101*(g?.dash||0)):0);
        const bank=s.bank===undefined?(.015+.0026*min(8,speed))*turn:.67*s.bank;
        const ribs=s.ribs??.026*turn,lead=s.lookAhead??.092*turn;
        rig.Spine.quaternion.premultiply(rotation.setFromEuler(angle.set(.67*lean,ribs,-bank,'YXZ')));
        rig.Neck.quaternion.premultiply(rotation.setFromEuler(angle.set(-.39*lean,.71*lead-ribs,.57*bank,'YXZ')));
        if(lead&&normal(kind)){
          rotation.setFromAxisAngle(yAxis,.29*lead);
          rig.EyeL.quaternion.premultiply(rotation);rig.EyeR.quaternion.premultiply(rotation);
        }
      }
      follow(s,dt,first||freeze,lod);
      // A fast stride must not accelerate blinks to one per second. The
      // studio plays the untouched tracks; in world the shared idle clock
      // keeps the two eyelids independent of the distance travelled.
      if(moving&&live&&s.lastBlink>=0)face(s.lastBlink,s.lastBlink,0);
      if(kind==='photo')face(1,0,.15);
      else if(kind==='wave'||kind==='cheer'||kind==='jump'){
        const blink=freeze?0:s.lastBlink||0;
        face(blink,blink,kind==='wave'?.57:.91);
      }
      if(live&&(stepping||!normal(kind)||s.turning||s.squat||s.seat||s.fresh||s.flying||
          s.rig[limbs[0].shoe]?.surface||s.rig[limbs[1].shoe]?.surface)){
        solve??=contacts();
        solve(s,t,kind,stepping);
      }
    }
    if(fade<1)transition(smooth(fade),live&&stepping);
    if(s.expression&&s.expression!=='auto')expression(s.expression);
    return true;
  };
}
