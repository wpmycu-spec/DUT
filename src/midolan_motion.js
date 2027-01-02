// Midolan v015 was authored as seven four-second takes at 30 fps.
// Both travelling takes include a full start and stop. Loop one steady
// stride anchored on the left heel, preserving the dense foot IK keys.
function midolanTakes(scene,clips){
  const T=THREE;
  const skin=scene.getObjectByName('MidolanSurface').skeleton,rest=skin.bones;
  const names=new Map(rest.map((b,i)=>[b.name,i]));
  function stride(clip,start,frames){
    const duration=frames/30;
    const tracks=clip.tracks.map(source=>{
      const dim=source.getValueSize(),q=source.ValueTypeName==='quaternion';
      const step=source.times.length>121?8:1,n=frames*step;
      const times=new Float32Array(n+1),values=new Float32Array((n+1)*dim);
      const curve=source.createInterpolant();
      for(let i=0;i<=n;i++){
        const time=(start+i/step)/30,k=i*dim;
        times[i]=i/(30*step);
        values.set(curve.evaluate(time),k);
        // Legs already agree a cycle apart. Carry the later sample over
        // the join to ease the independent glance and trailing fabric.
        if(i<7*step){
          const u=i/(7*step),w=u*u*(3-2*u);
          const tail=curve.evaluate(time+duration);
          if(q)T.Quaternion.slerpFlat(values,k,tail,0,values,k,w);
          else for(let j=0;j<dim;j++)values[k+j]=tail[j]*(1-w)+values[k+j]*w;
        }
      }
      return new source.constructor(source.name,times,values).optimize();
    });
    return new T.AnimationClip(clip.name,duration,tracks);
  }
  // All seven takes target whole bone vectors or quaternions. Resolve
  // their 268 distinct paths once for the decoded rig, in skeleton order.
  const channels=[],slots=new Map();
  for(const clip of clips)for(const track of clip.tracks){
    if(slots.has(track.name))continue;
    const [name,key]=track.name.split('.'),bone=names.get(name);
    if(bone===undefined||!['position','quaternion','scale'].includes(key))
      throw Error('Invalid Midolan track '+track.name);
    slots.set(track.name,channels.length);
    channels.push({bone,key,rotation:key==='quaternion'});
  }
  // Interpolants and their last sample belong to the take. Peers in the
  // same phase share the exact result. A different time is always evaluated
  // immediately, including subframes of the 240 Hz foot curves.
  const samples=new Map();
  function take(clip,travel){
    const id=clip.name+(travel?'-stride':'');
    if(samples.has(id))return samples.get(id);
    if(travel)clip=clip.name==='Run'?stride(clip,51,20):stride(clip,38,28);
    const tracks=clip.tracks.map(track=>{
      const index=slots.get(track.name);
      const curve=track.createInterpolant(new Float64Array(track.getValueSize()));
      const lower=travel&&clip.name==='Run'&&/^(Pelvis|Hip|Thigh|Shin|Foot|Toe|Skirt)/.test(track.name);
      return {index,curve,rotation:channels[index].rotation,lower};
    });
    const data={duration:clip.duration,tracks,time:NaN};
    samples.set(id,data);
    return data;
  }
  // The sole touches at the heel, metatarsals or upturned toe. Store
  // those five points once in the unscaled v015 joint frames.
  const soles=[];
  for(const u of [1,-1]){
    for(const [part,x,y,z] of [['Foot',.03846,0,-.0386],['Foot',.0363,0,.0495],
      ['Toe',.03587,0,.0597],['Toe',.03137,.00369,.0849],['Toe',.03128,.00559,.10058]]){
      const i=names.get(part+(u>0?'L':'R'));
      soles.push({i,p:new T.Vector3(u*x,y,z).applyMatrix4(skin.boneInverses[i])});
    }
  }
  let neutral;
  function bindPose(root){
    if(neutral)return neutral;
    // The clone is still in its scaled showroom frame, before any take
    // or player transform. Keep the shared bind vectors on the source rig.
    root.updateWorldMatrix(true,true);
    const inv=root.matrixWorld.clone().invert(),matrix=new T.Matrix4(),unit=new T.Vector3();
    const initial=root.getObjectByName('MidolanSurface').skeleton.bones;
    neutral=rest.map((b,i)=>{
      const center=new T.Vector3(),base=new T.Quaternion();
      matrix.multiplyMatrices(inv,initial[i].matrixWorld).decompose(center,base,unit);
      const parent=b.quaternion.clone().multiply(base.clone().invert());
      return {center,base,parent,p:b.position,q:b.quaternion};
    });
    return neutral;
  }
  // Hem and middle panels, all keyed relative to the pelvis.
  const panels=['Front','Back'].map(edge=>['Hem','Mid'].map(row=>['','L','R'].map(suffix=>
    names.get('Skirt'+row+edge+suffix))));
  // Read the two actual eyelid stops from v015, including the inner and
  // outer corners. A private interpolant must not disturb the shared take
  // cache when a peer opens the studio halfway through a blink.
  const idle=clips.find(c=>c.name==='Idle');
  const eyes=['L','R'].map(side=>{
    const index=names.get('Eye'+side);
    const lids=['Upper','Lower','Inner','Outer'].map(part=>{
      const name='Lid'+part+side,curve=idle.tracks.find(t=>t.name===name+'.position').createInterpolant();
      const at=t=>new T.Vector3().fromArray(curve.evaluate(t));
      return {index:names.get(name),open:at(0),closed:at(1)};
    });
    return {index,neutral:rest[index].quaternion.clone(),lids};
  });
  return {clips,channels,take,bindPose,soles,panels,eyes,rootScale:scene.scale,napeScale:rest[names.get('HairNape')].scale};
}
function midolanMotion(root,takes,trunk,limbs,modelScale=1){
  const T=THREE,moves=new Map(),bones=root.getObjectByName('MidolanSurface').skeleton.bones;
  const rest=limbs?takes.bindPose(root):null;
  const targets=takes.channels.map(({bone,key})=>bones[bone][key]);
  for(const clip of takes.clips)moves.set(clip.name.toLowerCase(),{
    clip,take:null,time:0,speed:1,weight:0,from:0
  });
  const active=[],count=targets.length,refs=new Uint8Array(count);
  const home=new Float64Array(count*4);
  let sums,mixed;
  function play(move){
    for(const {index} of move.take.tracks){
      if(!refs[index]++)targets[index].toArray(home,index*4);
    }
    move.weight=0;active.push(move);
  }
  function stop(i){
    for(const {index} of active[i].take.tracks){
      if(!--refs[index])targets[index].fromArray(home,index*4);
    }
    active[i].weight=0;active.splice(i,1);
  }
  function stopAll(){
    while(active.length)stop(active.length-1);
  }
  function write(target,buf,k,rotation){
    if(target.x!==buf[k]||target.y!==buf[k+1]||target.z!==buf[k+2]||rotation&&target.w!==buf[k+3])
      target.fromArray(buf,k);
  }
  function mix(k,buf,start,weight,rotation){
    if(rotation)T.Quaternion.slerpFlat(mixed,k,mixed,k,buf,start,weight);
    else for(let i=0;i<3;i++)mixed[k+i]=mixed[k+i]*(1-weight)+buf[start+i]*weight;
  }
  function sample(dt){
    // One take can write directly to the local bones. Only crossfades need
    // running sums and the unkeyed part of the original bind transforms.
    const single=active.length===1&&active[0].weight===1;
    if(!single&&!sums){sums=new Float64Array(count);mixed=new Float64Array(4*count)}
    for(const move of active){
      const {take,speed,weight}=move;
      let time=move.time+dt*speed;
      if(time>=take.duration||time<0)time-=take.duration*Math.floor(time/take.duration);
      move.time=time;
      if(!weight)continue;
      // The run's left and right mid-stance are about 2 and 12 frames
      // into a 20-frame cycle. Move faster through support and give that
      // time back to flight. Arms and the overall frequency are unchanged.
      let lower=time;
      if(move.warp){
        lower+=move.warp*take.duration*Math.sin(4*Math.PI*(time/take.duration-.11));
        if(lower<0)lower+=take.duration;
        if(lower>=take.duration)lower-=take.duration;
      }
      if(time!==take.time||lower!==take.lower){
        for(const t of take.tracks)t.curve.evaluate(t.lower?lower:time);
        take.time=time;take.lower=lower;
      }
      if(single){
        for(const t of take.tracks)write(targets[t.index],t.curve.resultBuffer,0,t.rotation);
      }else for(const t of take.tracks){
        const i=t.index,k=4*i,buf=t.curve.resultBuffer,prior=sums[i];
        sums[i]=prior+weight;
        if(!prior)mixed.set(buf,k);
        else mix(k,buf,0,weight/sums[i],t.rotation);
      }
    }
    if(!single)for(let i=0;i<count;i++){
      if(!sums[i])continue;
      const k=4*i,rotation=takes.channels[i].rotation;
      if(sums[i]<1)mix(k,home,k,1-sums[i],rotation);
      write(targets[i],mixed,k,rotation);
      sums[i]=0;
    }
  }
  // Seats and pedals have fixed dimensions and are not part of the seven
  // takes. Solve in the neutral character's metre space, then convert the
  // rotations to each bone's own (non-axis-aligned) Blender rest frame.
  function contacts(){
    const v=()=>new T.Vector3(),quat=()=>new T.Quaternion();
    const unitX=v().set(1,0,0),unitY=v().set(0,1,0),homeScale=takes.rootScale;
    const rig=Object.create(null),inv=new T.Matrix4(),matrix=new T.Matrix4();
    const joints=bones.map((b,i)=>{
      const j={b,...rest[i]};rig[b.name.replaceAll('.','')]=j;
      return j;
    });
    const {Pelvis,Spine,Neck,HairNape}=rig;
    const delta=v(),origin=v(),goal=v(),hint=v(),direction=v(),normal=v(),scratch=v();
    const base=quat(),body=quat(),head=quat(),bend=quat(),roll=quat(),lead=quat(),trail=quat();
    function rotate(j,rotation,parent){
      j.b.quaternion.copy(j.parent);
      if(parent)j.b.quaternion.multiply(base.copy(parent).invert());
      j.b.quaternion.multiply(rotation).multiply(j.base);
    }
    function shift(j,d){
      j.b.position.copy(j.p).add(scratch.copy(d).applyQuaternion(j.parent));
    }
    function chain(a,b,c){
      const upper=b.center.clone().sub(a.center),lower=c.center.clone().sub(b.center);
      const length=upper.length(),end=lower.length();
      upper.normalize();lower.normalize();
      const joint=v();
      return function(parent,tip){
        direction.subVectors(goal,origin);
        const d=Math.max(.06,Math.min(length+end-.0001,direction.length()));
        direction.normalize();
        const along=(length*length-end*end+d*d)/(2*d);
        normal.copy(hint).addScaledVector(direction,-hint.dot(direction)).normalize();
        joint.copy(origin).addScaledVector(direction,along)
          .addScaledVector(normal,Math.sqrt(Math.max(0,length*length-along*along)));
        lead.setFromUnitVectors(upper,scratch.subVectors(joint,origin).normalize());
        trail.setFromUnitVectors(lower,scratch.subVectors(goal,joint).normalize());
        rotate(a,lead,parent);rotate(b,trail,lead);rotate(c,tip,trail);
        return joint;
      };
    }
    // The prop grips in avatar.js are in torso space. A hand in the
    // original file is not aligned with a scene axis: recover its long
    // axis and the direction of the thumb from the actual finger roots.
    const sideAxis=v(),outAxis=v(),thumbAxis=v(),handBasis=new T.Matrix4();
    function frame(y,z,out){
      sideAxis.crossVectors(y,z).normalize();
      outAxis.crossVectors(sideAxis,y).normalize();
      return out.setFromRotationMatrix(handBasis.makeBasis(sideAxis,y,outAxis));
    }
    // Correct the bent sleeve on contacts made by the game. These are the
    // original v015 ring joints. Move the two carriers at the elbow through
    // the same circular arc in upper-arm space so the seam stays closed.
    const relative=quat(),swing=quat(),twist=quat(),basis=quat(),qRing=quat(),cancel=quat();
    const crown=v(),unitZ=v().set(0,0,1),armSpace=v(),restCurve=v(),outCurve=v(),relief=v(),extra=v();
    const clip=x=>Math.min(1,Math.max(0,x));
    function ease(x){x=clip(x);return x*x*(3-2*x)}
    function arc(out,u,v,half,t,r){
      const sn=Math.sin(half);
      if(sn<.00001)return out.copy(v).multiplyScalar(r*t*t).addScaledVector(u,-r*(1-t)*(1-t));
      return out.copy(v).multiplyScalar(r*(Math.sin(t*half)/sn)**2)
       .addScaledVector(u,-r*(Math.sin((1-t)*half)/sn)**2);
    }
    function sleeve(side,parent){
      const {cap,upper,lower,rest,halfRest,rings}=side;
      relative.copy(parent).invert().multiply(lead);
      armSpace.copy(upper).applyQuaternion(relative);
      const chord=upper.distanceToSquared(armSpace);
      swing.setFromUnitVectors(upper,armSpace);
      twist.copy(swing).invert().multiply(relative);
      basis.identity().slerp(swing,.624).multiply(qRing.identity().slerp(twist,.663));
      rotate(cap,qRing.copy(parent).multiply(basis),parent);
      const u=side.a.s,open=ease((Math.sqrt(chord)-.32)/.66);
      const rise=clip((armSpace.y+.83)/.54),lift=rise*(1+.56*(1-rise));
      shift(cap,extra.set(-u*.00532,-.00736,-.00408).multiplyScalar(chord)
       .addScaledVector(unitY,-.0006*lift));
      // The gusset lives in the chest, not the rotating arm. Roll it
      // about the inside of the seam before opening the sleeve crown.
      shift(side.bridge,extra.set(.060*u,0,.01646).multiplyScalar(open));
      basis.setFromAxisAngle(unitZ,-u*1.48353*open);
      side.under.b.quaternion.copy(side.under.parent).multiply(basis).multiply(side.under.base);
      extra.set(.0228*u,.0028,.0063).multiplyScalar(open);
      extra.x+=.004*u;
      shift(side.under,extra.sub(restCurve.set(.004*u,0,0).applyQuaternion(basis)));
      crown.set(0,-.0132*lift,0).applyQuaternion(relative.invert());
      relative.copy(lead).invert().multiply(trail);
      armSpace.copy(lower).applyQuaternion(relative);
      swing.setFromUnitVectors(upper,armSpace);
      twist.copy(swing).invert().multiply(relative).multiply(rest);
      const half=Math.asin(Math.min(1,upper.distanceTo(armSpace)*.5));
      const reach=.065*Math.tan(half);
      const span=Math.min(.124,.5*(.058+reach+Math.hypot(.058-reach,.012)));
      const amount=ease((half-.08727)/.47996);
      const dip=span*Math.tan(.5*half);
      relief.subVectors(upper,armSpace).normalize()
       .multiplyScalar(Math.max(0,dip-.034)+Math.min(.012,Math.max(0,dip-.022))**2/.024);
      cancel.copy(relative).invert();
      for(const ring of rings){
        const {j,d,center,fore,row}=ring;
        const t=clip(.5+.5*d/span),bias=row<11?0:row===11?.5:1;
        const roll=clip(.68+d*(d<0?.68/.188:.32/.132));
        qRing.identity().slerp(swing,t).multiply(basis.identity().slerp(twist,roll))
         .multiply(basis.identity().slerp(rest,t+(bias-t)*amount).invert());
        if(t===0)outCurve.copy(center);
        else if(t===1)outCurve.copy(center).applyQuaternion(relative);
        else{
          arc(restCurve,upper,lower,halfRest,t,span);
          arc(outCurve,upper,armSpace,half,t,span);
          outCurve.addScaledVector(extra.subVectors(center,restCurve).applyQuaternion(qRing),1-amount);
        }
        outCurve.addScaledVector(relief,Math.max(0,1-(d/.134)**2)**2);
        if(fore)outCurve.applyQuaternion(cancel);
        if(ring.crown)outCurve.addScaledVector(crown,ring.crown);
        shift(j,outCurve.sub(center));
        rotate(j,qRing.premultiply(lead),fore?trail:lead);
      }
    }
    // The lace has two eight-point control rings. Bend the edge with
    // the palm but leave the sewn row on the black sleeve. Excluding
    // forearm roll here keeps the scallops in their original order.
    const outer=v();
    function cuff(side,tip,follow=1,press=false){
      relative.copy(trail).invert().multiply(tip);
      armSpace.copy(side.palmAxis).applyQuaternion(relative);
      swing.setFromUnitVectors(side.palmAxis,armSpace);
      for(const {j,amount,radial,hem} of side.lace){
        basis.identity().slerp(swing,amount*follow);
        extra.copy(radial);
        if(press){
          // Gather the bell above the shutter. The seam stays attached,
          // while the scalloped hem follows the outward edge of the wrist.
          extra.multiplyScalar(1-.12*hem)
            .addScaledVector(side.lower,.12*hem*radial.dot(side.lower));
        }
        extra.applyQuaternion(basis).sub(radial);
        if(press)extra.addScaledVector(side.lower,-.03*hem)
          .addScaledVector(outer,side.a.s*.008*hem);
        shift(j,extra);
      }
    }
    // The v015 gloves have a joint on each phalanx. Preserve the
    // rest axes and precompute the opposing thumb and shutter finger.
    function cameraGrip(offset,turn,flex){
      const angles=new T.Euler();
      const xyz=([x,y,z])=>quat().setFromEuler(angles.set(x,y,z,'XYZ'));
      const joints=[];
      for(const row of flex){
        joints.push(xyz(row),quat().setFromAxisAngle(unitX,row[3]),quat().setFromAxisAngle(unitX,row[4]));
      }
      return {offset:v().fromArray(offset),palm:xyz(turn),joints};
    }
    const takeR=cameraGrip([-0.057864,-0.016821,-0.014271],
      [-2.47337,0.03044,0.74527],[
        [0.57862,0.19172,-0.81901,0.51689,0.32861],
        [-0.31243,0.34068,-0.5,0.1298,0.11318],
        [0.12317,-0.24778,0.39257,0.581,0.39258],
        [0.48744,-0.13489,0.34174,0.36119,0.21283],
        [0.74775,-0.13582,0.40991,0.11414,0.01303],
      ]);
    const takeL=cameraGrip([0.042204,-0.030488,-0.043512],
      [-2.27045,0.05172,-0.54064],[
        [0.53298,-0.35199,0.50884,0.7867,0.5705],
        [-0.35,-0.20627,0.57627,0.55028,-0.0639],
        [-0.16049,0.06692,-0.21271,0.18086,0.24731],
        [0.12012,0.06146,-0.11853,0.47993,0.35118],
        [0.37743,0.11959,-0.30074,0.26412,0.17341],
      ]);
    const sides=limbs.map(a=>{
      const label=a.s>0?'L':'R',part=k=>rig[k+label];
      const fingers=[];
      for(const digit of ['Thumb','Index','Middle','Ring','Little']){
        for(let i=1;i<=3;i++)fingers.push(part(digit+'0'+i));
      }
      const length=direction.subVectors(part('Middle01').center,part('Hand').center).normalize();
      const thumb=thumbAxis.subVectors(part('Index01').center,part('Little01').center);
      const align=frame(length,thumb,quat()).invert(),palmAxis=length.clone();
      const lace=[];
      for(const edge of [false,true])for(let k=0;k<8;k++){
        const j=part((edge?'CuffEdge0':'CuffMid0')+k);
        const amount=edge?.66:.217;
        lace.push({j,amount,hem:amount/.66,radial:j.center.clone().sub(part('Hand').center)});
      }
      const cap=part('SleeveCap'),bridge=part('SleeveGussetChest'),under=part('SleeveGussetBreath');
      const upper=part('Forearm').center.clone().sub(part('UpperArm').center).normalize();
      const lower=part('Hand').center.clone().sub(part('Forearm').center).normalize();
      const rest=quat().setFromUnitVectors(upper,lower),halfRest=upper.angleTo(lower)*.5;
      const rings=[];
      for(let row=5;row<=17;row++)for(const fore of [false,true]){
        const j=part((fore?'SleeveF':'SleeveU')+String(row).padStart(2,'0'));
        if(!j)continue;
        const center=j.center.clone().sub(part('Forearm').center);
        const crown=row>=9?0:((j.center.y-part('SleeveU09').center.y)/
          (part('SleeveU05').center.y-part('SleeveU09').center.y))**2;
        rings.push({j,center,d:center.dot(row<=11?upper:lower),row,fore,crown});
      }
      const driven=[part('UpperArm'),part('Forearm'),part('Hand'),cap,bridge,under,...fingers,...rings.map(r=>r.j),...lace.map(r=>r.j)].map(j=>
        ({j,b:j.b,prior:quat(),goal:quat(),priorPoint:v(),target:v()}));
      return {a,align,lace,palmAxis,cap,bridge,under,driven,upper,lower,rest,halfRest,rings,arm:chain(part('UpperArm'),part('Forearm'),part('Hand')),
        leg:chain(part('Thigh'),part('Shin'),part('Foot')),
        hip:part('Thigh').center,shoulder:part('UpperArm').center,fingers,shutter:a.s>0?takeL:takeR,
        links:[part('UpperArm'),part('Forearm'),part('Hand')]};
    });
    const rows=['Upper','Mid','Hem'].map(tier=>
      ['Front','FrontL','SideL','BackL','Back','BackR','SideR','FrontR']
        .map(suffix=>rig['Skirt'+tier+suffix]));
    const orientation=quat(),shoulderFrame=quat();
    const point=v(),scaling=v();
    function solveHands(s,t,kind){
      const chest=s.rig[trunk],camera=kind==='photo',heart=kind==='heart',letter=kind==='fresh';
      root.updateWorldMatrix(true,false);
      inv.copy(root.matrixWorld).invert();
      for(const side of sides){
        const u=side.a.s,wrist=s.rig[side.a.palm];
        const joint=side.links[0];
        joint.b.updateWorldMatrix(true,false);
        matrix.multiplyMatrices(inv,joint.b.matrixWorld).decompose(origin,shoulderFrame,scaling);
        // The clavicle may be swaying with the idle take. Remove only
        // its neutral basis so the new pose inherits the same motion.
        matrix.multiplyMatrices(inv,joint.b.parent.matrixWorld).decompose(point,shoulderFrame,scaling);
        shoulderFrame.multiply(joint.parent);
        goal.copy(wrist.position).multiply(chest.scale).applyQuaternion(chest.quaternion)
          .add(chest.position).divideScalar(modelScale);
        if(letter){
          // The letter follows the chest when crouching. Turn the grip
          // and fingertip axes through the same angle as its lower corners.
          goal.add(point.set(u*.019,-.017,.018).applyQuaternion(chest.quaternion));
          hint.set(u*1.14,-1,-.46).applyQuaternion(chest.quaternion);
          direction.set(-u*.733,.68,.082).applyQuaternion(chest.quaternion);
          thumbAxis.set(u*.66,.66,-.19).applyQuaternion(chest.quaternion);
        }else if(camera){
          goal.add(point.copy(side.shutter.offset).multiply(chest.scale).applyQuaternion(chest.quaternion));
          hint.set(u*.76,-1,-.32);
          orientation.copy(chest.quaternion).multiply(side.shutter.palm);
        }else if(heart){
          goal.x+=u*.037;goal.y-=.080;goal.z-=.012;
          hint.set(u*1.55,-.38,.19);
          direction.set(-u*.61,.51,.624);
          thumbAxis.set(u*.2,.4,-1);
        }else{
          // Raise both hands clear of the horns, even on a short hop.
          const hop=kind==='jump';
          goal.x=u*(hop?.382:.294+.026*Math.sin(9.4*t-u*.24));
          goal.y=hop?1.57:1.617+.034*Math.sin(9.4*t+u*.22);
          goal.z=.051+u*.045;
          hint.set(u*.83,-.58,-.53);
          direction.set(u*(hop?.76:.19),.94,.084);
          thumbAxis.set(-u,.18,.31);
        }
        if(!camera)frame(direction.normalize(),thumbAxis,orientation).multiply(side.align);
        side.arm(shoulderFrame,orientation);
        sleeve(side,shoulderFrame);
        if(camera)outer.set(1,0,0).applyQuaternion(chest.quaternion).applyQuaternion(cancel.copy(trail).invert());
        cuff(side,orientation,letter?1.3:camera?.15:1,camera);
        const curl=heart?.32:letter?.101:.048;
        for(let i=0;i<side.fingers.length;i++){
          const digit=side.fingers[i];
          const angle=i<3?.33*curl:curl*(i%3===1?1.22:i%3===0?.58:.83);
          digit.b.quaternion.copy(digit.q).multiply(camera?side.shutter.joints[i]:roll.setFromAxisAngle(unitX,angle));
        }
      }
    }
    let gesture=0;
    function clear(){
      if(!gesture)return false;
      for(const side of sides)for(const j of side.driven){
        j.b.quaternion.copy(j.prior);j.b.position.copy(j.priorPoint);
      }
      return true;
    }
    function hands(s,t,request,dt,instant){
      if(!request&&!gesture)return;
      gesture=instant?+!!request:Math.max(0,Math.min(1,gesture+dt*(request?6.7:-7.6)));
      if(!gesture)return;
      for(const side of sides)for(const j of side.driven){
        j.prior.copy(j.b.quaternion);j.priorPoint.copy(j.b.position);
      }
      if(request)solveHands(s,t,request);
      const blend=gesture*gesture*(3-2*gesture);
      for(const side of sides)for(const j of side.driven){
        if(request){j.goal.copy(j.b.quaternion);j.target.copy(j.b.position)}
        j.b.position.lerpVectors(j.priorPoint,j.target,blend);
        j.b.quaternion.copy(j.prior).slerp(j.goal,blend);
      }
    }
    // Local X closes each phalanx in the original glove. The shorter
    // fingers follow a smaller arc around the outer end of the grip.
    const grasp=[1.011,.134,.497, .397,.493,.334, .631,.559,.284, .547,.46,.392, .22,.444,.675];
    const steering=quat(),napeScale=takes.napeScale;
    const left=sides.find(side=>side.a.s>0),right=sides.find(side=>side.a.s<0);
    function solve(s,bike,crouch){
      gesture=0;
      const r=s.rig,chest=r[trunk],size=modelScale*s.torsoHeight;
      const seated=bike||crouch?1:s.seat;
      root.scale.copy(homeScale).multiplyScalar(s.torsoHeight);
      delta.copy(chest.position).divideScalar(size);
      delta.y-=.90;delta.z+=.012;
      if(seated<1){
        delta.y+=(.90-.843/size)*(1-seated);
        delta.z-=.012*(1-seated);
      }
      // Move short riders clear of the seat edge without stretching a shin.
      const lap=!bike&&!crouch?seated:0,height=s.torsoHeight-1,short=Math.max(0,-height);
      const bench=lap*short*.31;
      delta.z+=bench;
      shift(Pelvis,delta);
      const pedal=bike&&!s.electric;
      // The outer grip travels farther in a turn. Roll the shoulders
      // toward it before solving either arm, keeping both links rigid.
      const fit=(s.loan?.95:1)/size-1/modelScale;
      const lean=chest.rotation.x+(pedal?.212+.04*(1-s.pedal)+.5*s.steer*s.steer:
        bike?.081+1.06*short+.52*s.steer*s.steer:0);
      body.setFromAxisAngle(unitX,lean);
      if(bike)body.multiply(roll.setFromAxisAngle(unitY,s.steer*(pedal?1.2:1.31)));
      head.setFromAxisAngle(unitX,chest.rotation.x*(bike?.23:.57));
      // Look round the bend, keeping both hands in the fork frame.
      if(bike)head.premultiply(roll.setFromAxisAngle(unitY,.58*s.steer));
      rotate(Spine,body);rotate(Neck,head,body);
      // Keep the long curls clear of the rear wheel. At a seat, gather
      // length and depth in the nape frame, preserving the fan's width.
      const flow=pedal?.019*s.pedal*Math.cos(2*Math.PI*s.phase):crouch?-.128:0;
      // Rental bikes have a high rear lock, or a long pillion seat on
      // the electric model. Lift the curls only as far as the rider needs.
      const lift=bike&&s.loan?(pedal?Math.max(0,.133-1.035*height-.033*s.pedal+.154*s.steer*s.steer):
        .126-.56*height+.152*short):0;
      rotate(HairNape,bend.setFromAxisAngle(unitX,chest.rotation.x*(1-lap)+flow+lift),head);
      HairNape.b.scale.copy(napeScale);
      HairNape.b.scale.y*=1-.342*lap;
      HairNape.b.scale.z*=1-.44*lap;
      let reach=0,rise=-1;
      for(const side of sides){
        const {a}=side,u=a.s,shoe=r[a.shoe],palm=r[a.palm];
        origin.copy(side.hip).add(delta);
        goal.copy(shoe.position).divideScalar(size);
        // Move from the school shoe to v015's metatarsals in the tilted
        // pedal frame. The platform top is 19.5 mm above its spindle.
        if(pedal)goal.add(scratch.set(0,.063-.0905/size,.048/modelScale-.081).applyQuaternion(shoe.quaternion));
        else{
          goal.y+=.063-(bike?.0905:.091)/size;
          goal.z+=bench-(bike?.028:.012);
        }
        hint.set(u*.036,0,1);
        const knee=side.leg(null,shoe.quaternion);
        side.height=knee.y-origin.y;side.forward=knee.z-origin.z;
        reach=Math.max(reach,side.forward);
        rise=Math.max(rise,side.height);
        origin.copy(side.shoulder).sub(Spine.center).applyQuaternion(body).add(Spine.center).add(delta);
        goal.copy(palm.position).multiply(chest.scale).applyQuaternion(chest.quaternion)
          .add(chest.position).divideScalar(size);
        if(bike){
          // avatar.js supplies a palm anchor. Offset to this glove's
          // wrist in fork space, including the swept electric controls.
          const bar=s.electric,shiftY=bar?-.0012:s.loan?-.00462:-.006;
          steering.setFromAxisAngle(unitY,s.steer);
          if(bar)steering.multiply(roll.setFromAxisAngle(unitY,.257*u))
            .multiply(roll.setFromAxisAngle(unitZ,-.057*u));
          goal.add(scratch.set(.005*u,.07396+.00279*fit+shiftY/size,
            -.04378-.01296*fit+(s.loan&&!bar?.00748/size:0)).applyQuaternion(steering));
        }else{
          goal.x=u*(crouch?.152:.124);
          if(!s.studying){
            goal.y=delta.y+(crouch?.9605:1.0557+.34*height-.64*Math.max(0,height)**2);
            goal.z=delta.z+(crouch?.317:.27);
          }
        }
        hint.set(u*.67,-1,-.42);
        if(bike)bend.copy(steering).multiply(roll.setFromAxisAngle(unitX,-.638-.159*fit))
          .multiply(roll.setFromAxisAngle(unitY,u*(-1.873+.089*fit)))
          .multiply(roll.setFromAxisAngle(unitZ,u*(.245+.184*fit)));
        else bend.setFromAxisAngle(unitX,s.studying?-1.13:crouch?-.751:-.864-.56*height)
          .multiply(roll.setFromAxisAngle(unitY,-u*1.83));
        side.arm(body,bend);
        sleeve(side,body);cuff(side,bend);
        if(seated<1)for(const {j} of side.driven){
          j.b.quaternion.slerp(j.q,1-seated);j.b.position.lerp(j.p,1-seated);
        }
        for(let i=0;i<side.fingers.length;i++){
          const digit=side.fingers[i];
          const adjust=i===0?1.602:i%3===0?.302:i>1&&i%3===1?-1.13:0;
          const flex=bike?grasp[i]+fit*adjust:.05;
          digit.b.quaternion.copy(digit.q).multiply(roll.setFromAxisAngle(unitX,flex));
          if(bike&&!i)digit.b.quaternion.multiply(roll.setFromAxisAngle(unitZ,u*.285));
        }
      }
      // Carry the three sewn tiers over the moving knees, then allow the
      // hem to hang past the shins. Rear panels tuck beneath the seat.
      const spread=Math.max(0,reach-.18),high=Math.max(0,rise+.23);
      // Draw the centre pleat in behind the steering column, gathering
      // the adjacent panels over the knees to retain their coverage.
      const fold=bike?Math.max(0,delta.z+spread+.224-(s.electric?.231:.241)/size):0;
      for(let row=0;row<3;row++)for(let i=0;i<8;i++){
        const front=i===0?1:i===1||i===7?.92:i===2||i===6?.61:i===3||i===5?.18:0;
        const z=row===0?.086:row===1?spread+.034:spread+(bike?.014:.095);
        const y=row===0?.088+.36*high:row===1?.084+high:.114+.46*high;
        const tuck=row===0?.014:row===1?.08:.142;
        const side=i===0||i===4?0:i<4?1:-1;
        normal.set(side*(bike?.035:.008),y*front+tuck*(1-front),z*front+tuck*.57*(1-front));
        if(lap){
          // The 481.5 mm seat is 34.5 mm below the seated hip. Turn
          // the side leaves over its leading edge instead of through it.
          const flank=i===2||i===6,rear=i===3||i===5;
          if(flank||rear||i===4){
            const gap=.0345/size;
            const edge=row===0?.086:row===1?.241:.386;
            normal.y=Math.max(normal.y,edge-gap-(flank&&row===2?.168:0)+(rear&&row===2?.017:0));
            if(flank||rear)normal.z+=row===0?.022:row===1?.091:rear?.19:.17;
            else normal.z*=.64;
          }
        }else if(pedal){
          // Only the advancing leg presses its diagonal panel forward.
          const leg=side>0?left:right,pressure=Math.max(0,leg.height+.23);
          const edge=i===1||i===7?1:i===2||i===6?.67:0;
          const crease=(row===0?.32:row===1?.60:.66)*edge;
          normal.x+=side*.16*short;
          normal.y+=crease*(pressure-.57*high);
          normal.z+=.26*crease*(leg.forward-reach);
          normal.y+=(row===0?.004:row===1?.025:.052)*(1-front);
        }
        if(fold){
          // A turn presses the inner pleat back at the bell while its
          // lower edge stays outside the advancing shin.
          const lock=Math.max(0,side*s.steer);
          if(!i)normal.z-=fold*(row?1:.32);
          else if(i===1||i===7){
            normal.x-=side*fold*(row===0?.45:row===1?.77+.25*lock:.77-.18*lock);
            normal.z+=fold*(row===0?.17:row===1?.34-.60*lock:.34-.05*lock);
            if(row===1)normal.y-=fold*.27*lock;
          }else if(i===2||i===6)normal.x-=side*fold*(row===0?.16:row===1?.42+.36*lock:.42-.15*lock);
        }
        shift(rows[row][i],normal.multiplyScalar(seated));
      }
    }
    // A parked bike, a settled seat or a reduced-motion gesture can stay
    // fixed for many frames. Reuse only identical solver inputs, including
    // every wrist and pedal anchor. No time or angle is quantised.
    const last=[];
    let cursor,match;
    function check(value){
      if(last[cursor]!==value){match=false;last[cursor]=value}
      cursor++;
    }
    function xyz(v){check(v.x);check(v.y);check(v.z)}
    function sameInputs(s,heldHands){
      cursor=0;match=true;
      const r=s.rig,chest=r[trunk];
      check(s.torsoHeight);check(s.seat);check(s.studying);
      check(s.electric);check(!!s.loan);check(s.pedal);check(s.steer);check(s.phase);
      check(s.expression);check(s.faceFront);check(s.lastBlink);check(s.lookAhead);
      xyz(chest.position);xyz(chest.scale);xyz(chest.quaternion);
      check(chest.quaternion.w);check(chest.rotation.x);
      for(const a of limbs){
        xyz(r[a.palm].position);
        const shoe=r[a.shoe];
        xyz(shoe.position);xyz(shoe.quaternion);check(shoe.quaternion.w);
      }
      if(heldHands){
        root.updateWorldMatrix(true,false);
        for(const x of root.matrixWorld.elements)check(x);
      }
      return match;
    }
    return {solve,hands,clear,sameInputs,restore(){
      root.scale.copy(homeScale);
      HairNape.b.scale.copy(napeScale);
      for(const j of joints){j.b.position.copy(j.p);j.b.quaternion.copy(j.q)}
    }};
  }
  // Locomotion loops have separate clocks from the seven full studio takes.
  const walk={...moves.get('walk'),travel:true},run={...moves.get('run'),travel:true};
  function cadence(speed,fast){
    // At recorded speed the v015 support foot recedes by 1.03 / 2.05 m/s.
    // Follow slow travel directly. Compress the very high map speeds.
    if(fast)return speed<2.05?Math.max(.78,speed/2.05):1+.52*(1-Math.exp((2.05-speed)*.31));
    return speed<1.37?Math.max(.5,speed/1.03):1.33+.152*(1-Math.exp((1.37-speed)*5));
  }
  const foot=new T.Vector3(),axis=new T.Euler(),q=new T.Quaternion();
  const hips=bones.find(b=>b.name==='Pelvis'),spine=bones.find(b=>b.name==='Spine');
  const neck=bones.find(b=>b.name==='Neck');
  function clearance(side){
    const count=takes.soles.length/2;
    let low=Infinity;
    for(let j=side*count;j<(side+1)*count;j++){
      const {i,p}=takes.soles[j];
      foot.copy(p);
      for(let b=bones[i];b.isBone;b=b.parent)foot.multiply(b.scale).applyQuaternion(b.quaternion).add(b.position);
      low=Math.min(low,foot.y);
    }
    return low;
  }
  function settle(){
    // A blend of local rotations can extend one leg below both source
    // poses. Lift only penetration, preserving the airborne frames.
    hips.position.y-=Math.min(0,clearance(0),clearance(1));
  }
  // v015 reaches neutral shin pitch around frames 3 and 13 of the run.
  // Rotate each segment about the world lateral axis in the rig's own
  // frame, undoing the pitch at the next joint. Never stretch a bone.
  const maxWarp=.041,world=new T.Quaternion();
  const left=bones.find(b=>b.name==='FootL'),right=bones.find(b=>b.name==='FootR');
  function swing(bone,child,angle){
    q.set(Math.sin(angle*.5),0,0,Math.cos(angle*.5));
    foot.copy(child.position).applyQuaternion(world);
    const drop=foot.y-foot.applyQuaternion(q).y;
    q.multiply(world).premultiply(world.invert());
    bone.quaternion.multiply(q);
    child.quaternion.premultiply(q.invert());
    return drop;
  }
  function pulse(x){return Math.exp(-x*x)}
  function extendStep(){
    const angle=2*Math.PI*(run.take.lower/run.take.duration-.148);
    const amplitude=.18*run.weight*run.warp/maxWarp;
    const wave=amplitude*Math.sin(angle),support=Math.cos(angle);
    const sprint=run.weight*run.boost;
    let lift=0;
    for(let side=1;side>=-1;side-=2){
      const phase=side*support;
      if(phase<=-.46&&!sprint)continue;
      const w=Math.max(0,Math.min(1,(phase+.46)/.8));
      let pitch=side*wave*(1+.4*phase)*w*w*(3-2*w),drop=0;
      const ankle=side>0?left:right,shin=ankle.parent,thigh=shin.parent;
      world.copy(hips.quaternion).multiply(thigh.parent.quaternion).multiply(thigh.quaternion);
      if(sprint){
        // At 9.4 m/s a planted foot travels 157 mm relative to the hips
        // per 60 Hz frame. Lead into contact, push back from the hip, then
        // fold the knee on recovery. Envelopes fitted to the v015 sole
        // curves keep the long skirt clear and the upper take on time.
        let t=run.time/run.take.duration+(side>0?0:.5);
        t-=Math.floor(t+.09);
        const drive=.364*pulse((t-.176)/.076)-.04*pulse((t-.024)/.025);
        pitch+=sprint*(.155*pulse((t-.097)/.069)+.43*pulse((t-.46)/.16));
        drop=swing(thigh,shin,sprint*drive);
        world.copy(hips.quaternion).multiply(thigh.parent.quaternion).multiply(thigh.quaternion);
      }
      world.multiply(shin.quaternion);
      drop+=swing(shin,ankle,pitch);
      // Follow the planted foot a few mm into push-off. The other leg
      // is airborne and outside the correction window.
      if(phase>.5&&side*wave>0&&drop<0){
        const s=2*phase-1;
        lift=.4*drop*s*s;
      }else if(phase>-.46)lift=Math.max(lift,drop);
    }
    hips.position.y+=lift;
  }
  // Capture the outgoing foot positions only on braking. Finish a short
  // recovery step with one leg before transferring weight to the other.
  // Positive while stopping, negative while releasing the correction on
  // a quick re-press. The normal looping takes need no extra leg state.
  let feet,landing=0;
  function locate(f){
    const ankle=f.ankle,shin=ankle.parent,thigh=shin.parent;
    world.copy(hips.quaternion).multiply(thigh.parent.quaternion);
    f.hip.copy(thigh.position).applyQuaternion(world).add(hips.position);
    f.thigh.copy(world.multiply(thigh.quaternion));
    f.u.copy(shin.position).applyQuaternion(world);
    f.shin.copy(world.multiply(shin.quaternion));
    f.v.copy(ankle.position).applyQuaternion(world);
    f.y=f.hip.y+f.u.y+f.v.y;
    f.z=f.hip.z+f.u.z+f.v.z;
    if(landing>0)f.lift=clearance(ankle===left?0:1);
  }
  function stopStep(){
    landing=1;
    feet??=[left,right].map(ankle=>({ankle,hip:new T.Vector3(),u:new T.Vector3(),v:new T.Vector3(),
      thigh:new T.Quaternion(),shin:new T.Quaternion()}));
    for(const f of feet){
      locate(f);
      f.y0=f.lift;f.z0=f.z;f.dy=f.dz=0;
    }
    feet[0].last=feet[0].y0<feet[1].y0;
    feet[1].last=!feet[0].last;
  }
  function plantStep(){
    const clamp=x=>Math.min(1,Math.max(0,x));
    let dip=0;
    for(const f of feet){
      locate(f);
      const t=landing<0?clamp(blend*1.6):clamp((blend-(f.last?.49:0))/.51);
      const ease=t*t*(3-2*t);
      if(landing<0){
        f.goalZ=f.z+f.dz*(1-ease);
        f.goalY=f.y+f.dy*(1-ease);
      }else{
        // Both v015 ankle pivots rest at z = -30 mm in the idle take.
        // Only lift a foot that still has ground to cover.
        const step=Math.sin(Math.PI*t),amount=clamp(Math.abs(f.z0+.03)/.14);
        f.goalZ=f.z0-(.03+f.z0)*ease;
        f.goalY=f.y-f.lift+f.y0*(1-(f.last?clamp(blend*4):ease))+.03*amount*step*step;
        f.dz=f.goalZ-f.z;
        f.dy=f.goalY-f.y;
      }
      // Preserve the lateral track and the ankle's authored orientation.
      const {u,v}=f,z=f.goalZ-f.hip.z;
      f.a=Math.hypot(u.y,u.z);f.b=Math.hypot(v.y,v.z);
      const length=f.a+f.b-.0012;
      dip=Math.max(dip,f.hip.y-f.goalY-Math.sqrt(Math.max(.01,length*length-z*z)));
    }
    // Lower the pelvis to keep both targets in reach. Solve in the
    // sagittal plane on each side with the original projected lengths.
    dip=Math.min(.044,dip);
    hips.position.y-=dip;
    for(const f of feet){
      const {u,v,a,b,ankle}=f,shin=ankle.parent;
      const z=f.goalZ-f.hip.z,y=f.hip.y-dip-f.goalY;
      const d=Math.max(.1,Math.min(a+b-.0004,Math.hypot(y,z)));
      const sweep=Math.atan2(z,y);
      const c=(a*a-b*b+d*d)/(2*d),h=Math.sqrt(Math.max(0,a*a-c*c));
      const upper=sweep+Math.atan2(h,c),knee=f.hip.z+a*Math.sin(upper);
      const shift=knee-f.hip.z-u.z;
      f.front=Math.max(0,Math.min(knee-.136,.86*shift));
      f.back=Math.max(0,Math.min(-knee-.07,-.86*shift));
      world.copy(f.thigh);
      swing(shin.parent,shin,Math.atan2(u.z,-u.y)-upper);
      world.copy(f.shin);
      swing(shin,ankle,Math.atan2(v.z,-v.y)-sweep+Math.atan2(h,d-c));
    }
    // The authored skirt follows the unmodified take. Move only the
    // panels pushed by the extra knee motion, easing toward the waist.
    world.copy(hips.quaternion).invert();
    for(let i=0;i<2;i++){
      const l=i?feet[0].back:feet[0].front,r=i?feet[1].back:feet[1].front;
      if(!l&&!r)continue;
      foot.set(0,.145,i?-1:1).applyQuaternion(world);
      for(const [middle,left,right] of takes.panels[i]){
        bones[middle].position.addScaledVector(foot,Math.max(l,r)*.96);
        bones[left].position.addScaledVector(foot,l*.91);
        bones[right].position.addScaledVector(foot,r*.91);
        foot.multiplyScalar(.4);
      }
    }
    if(landing<0&&blend>=1/1.6)landing=0;
  }
  // Filter the direction change down the three locks in their individual
  // Blender rest frames. The clip writes each joint before this pass, so
  // even a long turn cannot accumulate a permanent twist.
  const locks=limbs&&['HairUpper','HairMiddle','HairTail'].map(name=>{
    const i=bones.findIndex(b=>b.name===name),frame=rest[i].parent;
    return {joint:bones[i],frame,back:frame.clone().invert(),turn:0,swing:0};
  });
  let trailing=false;
  function follow(s,weight,dt,reset){
    if(!locks)return;
    if(reset){
      for(const link of locks)link.turn=link.swing=0;
      trailing=false;return;
    }
    let turn=weight*(s.turn||0);
    let swing=weight*((s.stride?.push||0)-.067*+(s.stride?.stop>0));
    if(!trailing&&!turn&&!swing)return;
    trailing=false;
    for(let i=0;i<locks.length;i++){
      const link=locks[i],alpha=1-Math.exp(-(19-4*i)*dt);
      turn=link.turn+=(turn-link.turn)*alpha;
      swing=link.swing+=(swing-link.swing)*alpha;
      if(Math.abs(turn)*.04+Math.abs(swing)<.00015)continue;
      trailing=true;
      q.setFromEuler(axis.set(swing*.51,-.033*turn,.016*turn,'YXZ'));
      link.joint.quaternion.premultiply(q.premultiply(link.frame).multiply(link.back));
    }
  }

  // The controller already turns the feet. Bank from the waist and let
  // the neck counter the roll while the gaze leads into the bend.
  function balance(s,weight,speed){
    const turn=weight*(s.turn||0),bank=turn*(.013+.0031*Math.min(8,speed));
    const push=weight*(s.stride?.push||0)+run.weight*Math.min(.09,Math.max(0,speed-4)*.016);
    if(Math.abs(turn)+Math.abs(push)<.0001)return;
    spine.quaternion.premultiply(q.setFromEuler(axis.set(push*.66,.021*turn,-bank,'YXZ')));
    neck.quaternion.premultiply(q.setFromEuler(axis.set(-push*.38,.035*turn,bank*.52,'YXZ')));
  }
  // The cropped 28/20-frame gait cycles contain no closed frames. Let
  // the player's independent blink clock continue through them. The full
  // seven studio takes retain all their authored looks and lid positions.
  const eyelid=new T.Vector3();
  function face(s,resting,weight){
    const mode=s.expression==='auto'?'':s.expression;
    const photo=s.action==='photo';
    if(!mode&&(!s.rig||s.motion||s.motionId||s.level>1||s.reduced)&&!resting)return;
    const fixed=mode||resting||photo||s.faceFront;
    const turn=fixed&&!resting||s.reduced?0:s.lookAhead||0;
    if(!fixed&&!weight&&!turn)return;
    const look=mode==='look'||mode==='look-r'?-.159:mode==='look-l'?.159:
      mode||s.faceFront||photo?0:Math.max(-.143,Math.min(.143,.54*turn));
    const bow=!mode&&resting&&s.studying?.085:0;
    q.setFromEuler(axis.set(bow,look,0,'YXZ'));
    const blink=mode==='closed'||mode==='happy'?1:mode==='soft'?.5:mode?0:Math.min(1,Math.max(0,s.lastBlink||0));
    for(let i=0;i<2;i++){
      const eye=takes.eyes[i],globe=bones[eye.index].quaternion;
      if(fixed)globe.copy(eye.neutral);
      if(look||bow)globe.premultiply(q);
      const close=(i===0?(mode==='wink'||mode==='wink-l'):mode==='wink-r'||photo&&!mode)?1:blink;
      for(const lid of eye.lids){
        const p=bones[lid.index].position;
        eyelid.lerpVectors(lid.open,lid.closed,close);
        if(fixed)p.copy(eyelid);
        else if(weight)p.lerp(eyelid,weight);
      }
    }
  }
  // Ordinary idle, walk, run and wave actions need no contact IK state.
  let contact,seated=false,current,previousId,previousExpression,held,blend=1,rate=6;
  function pose(s,t,dt,fresh){
    const kind=s.motion||s.action;
    const refocus=s.expression!==previousExpression;
    previousExpression=s.expression;
    const bike=kind==='bike',crouch=kind==='crouch';
    const resting=limbs&&(bike||crouch||kind==='sit'||kind==='idle'&&s.seat>0);
    const hands=s.fresh||kind==='heart'||kind==='photo'||kind==='cheer'||kind==='jump';
    const reduced=!resting&&typeof reduceMotion==='function'&&reduceMotion()&&!(s.motionId&&kind!=='idle');
    // Keep real footfalls, including the final interpolated travel of an
    // idle packet. Finish planting the feet before holding the neutral pose.
    const stepping=reduced&&s.stride&&!s.motionId&&!hands&&
      (kind==='walk'||kind==='run'||kind==='idle')&&
      (s.stride.time>0&&!s.stride.stop||walk.weight||run.weight);
    const still=reduced&&!stepping;
    const heldHands=hands&&still&&blend===1&&!seated&&previousId===s.motionId;
    if(limbs&&!fresh&&!s.fresh&&(resting||heldHands)){
      contact??=contacts();
      if(contact.sameInputs(s,heldHands)&&held===kind)return false;
      held=kind;
    }else held=null;
    const clearing=contact?.clear();
    if(resting){
      if(!seated){
        if(trailing)follow(s,0,dt,true);
        stopAll();current=null;
        seated=true;
      }
      contact??=contacts();
      contact.solve(s,bike,crouch);
      if(s.fresh)contact.hands(s,t,'fresh',dt,true);
      face(s,true,0);
      return true;
    }
    if(seated){contact.restore();seated=false}
    const name=kind==='jump'?'step':hands?'idle':kind;
    const gait=s.stride,speed=gait?.pace||0;
    const moving=!s.motionId&&(name==='walk'||name==='run'||!hands&&kind==='idle'&&gait?.time>0&&!gait.stop);
    const travel=moving&&gait?.time!==0&&!gait?.stop;
    // The map's default walk covers 5.6 m/s. Choose the take by actual
    // speed. Distinct thresholds keep the gait stable near a gear change.
    const fast=still||gait?.time===undefined?name==='run':
      speed>(current===run?1.76:name==='run'?1.87:2.15);
    const move=travel?(fast?run:walk):moves.get(moving?'idle':name)||moves.get('idle');
    const restart=s.motionId!==previousId;
    previousId=s.motionId;
    const changed=fresh||restart||move!==current;
    if(changed){
      move.take??=takes.take(move.clip,travel);
      if(fresh||still)stopAll();
      const old=active.find(m=>m.travel);
      const phase=old?old.time/old.take.duration:0;
      const ending=old&&!hands&&!s.motionId&&move===moves.get('idle')&&(walk.weight||run.weight);
      rate=travel?(old?5.2:6.5):ending?3.7:6;
      blend=active.length?0:1;
      const returning=active.includes(move);
      if(ending)stopStep();
      else landing=old&&travel&&landing>0?-1:0;
      if(!returning)play(move);
      for(const m of active){m.from=m.weight;m.exit=m.speed}
      // A released key can return before its take has faded out. Rewinding
      // it would snap the still-visible wrist and ankle to the first frame.
      if(!returning||restart||kind==='jump'||s.motionId)
        move.time=kind==='jump'?1.29:travel?phase*move.take.duration:0;
      if(still&&move!==moves.get('idle'))move.time=travel?move.take.duration*.25:2;
      current=move;
    }
    current.speed=kind==='jump'?1.8:travel?cadence(speed,fast):stepping?0:1;
    if(current===run){
      run.warp=still?0:maxWarp*Math.min(1,Math.max(0,speed-2.2)/3.8);
      run.boost=still?0:Math.min(1,Math.max(0,speed-5.8)/3.6);
    }
    // Keep the cadence current while paused. It becomes the outgoing
    // action's playback speed if motion resumes on a crossfade.
    if(!changed&&!refocus&&blend===1&&!hands&&!clearing&&(still||!dt))return false;
    blend=Math.min(1,blend+dt*rate);
    const fade=blend*blend*(3-2*blend);
    for(let i=active.length-1;i>=0;i--){
      const m=active[i];
      if(m!==current&&blend===1){
        stop(i);
      }else{
        const target=m===current?1:0;
        m.weight=m.from+(target-m.from)*fade;
        // During a stop the two feet are returning to idle. Let the
        // outgoing take drift slightly without starting a new step.
        if(m.travel&&m!==current)m.speed=travel?
          current.speed*m.take.duration/current.take.duration:m.exit*(1-.78*fade)*(landing>0?.08:1);
      }
    }
    if(blend===1)landing=0;
    sample(still?0:dt);
    if(!still&&!s.motionId&&(walk.weight||run.weight)){
      if(run.weight&&run.warp)extendStep();
      if(landing)plantStep();
      if(blend<1&&landing<=0)settle();
      balance(s,walk.weight+run.weight,speed);
    }
    if(limbs&&(walk.weight||run.weight||trailing)){
      follow(s,walk.weight+run.weight,dt,still||fresh||!!s.motionId||hands);
    }
    if(hands&&limbs)contact??=contacts();
    contact?.hands(s,still?0:t,s.fresh?'fresh':hands&&kind,dt,still||fresh||s.fresh);
    face(s,false,walk.weight+run.weight);
    return true;
  }
  return pose;
}
