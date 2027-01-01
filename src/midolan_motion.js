// Midolan v015 was authored as seven four-second takes at 30 fps.
// Both travelling takes include a full start and stop. Loop one steady
// stride anchored on the left heel, preserving the dense foot IK keys.
function midolanMotion(root,clips,trunk,limbs,modelScale=1){
  const T=THREE,mixer=new T.AnimationMixer(root),moves=new Map();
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
  for(const clip of clips){
    const name=clip.name.toLowerCase();
    moves.set(name,{clip,action:null,weight:0,from:0});
  }
  // Seats and pedals have fixed dimensions and are not part of the seven
  // takes. Solve in the neutral character's metre space, then convert the
  // rotations to each bone's own (non-axis-aligned) Blender rest frame.
  function contacts(){
    const v=()=>new T.Vector3(),quat=()=>new T.Quaternion();
    const unitX=v().set(1,0,0),unitY=v().set(0,1,0),homeScale=root.scale.clone();
    const rig=Object.create(null),bones=[],inv=new T.Matrix4(),matrix=new T.Matrix4();
    root.updateWorldMatrix(true,true);
    inv.copy(root.matrixWorld).invert();
    root.traverse(b=>{
      if(!b.isBone)return;
      const joint={b,p:b.position.clone(),q:b.quaternion.clone(),center:v(),base:quat(),parent:quat()};
      matrix.multiplyMatrices(inv,b.matrixWorld).decompose(joint.center,joint.base,v());
      joint.parent.copy(b.quaternion).multiply(quat().copy(joint.base).invert());
      rig[b.name.replaceAll('.','')]=joint;
      bones.push(joint);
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
      if(gesture)for(const side of sides)for(const j of side.driven){
        j.b.quaternion.copy(j.prior);j.b.position.copy(j.priorPoint);
      }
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
    const steering=quat(),napeScale=HairNape.b.scale.clone();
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
    return {solve,hands,clear,restore(){
      root.scale.copy(homeScale);
      HairNape.b.scale.copy(napeScale);
      for(const j of bones){j.b.position.copy(j.p);j.b.quaternion.copy(j.q)}
    }};
  }
  // Read bind frames while all seven actions are still at rest.
  const contact=limbs?contacts():null;
  let seated=false;
  const active=[];
  let current,previousId,blend=1;
  function pose(s,t,dt,fresh){
    contact?.clear();
    const kind=s.motion||s.action;
    const bike=kind==='bike',crouch=kind==='crouch';
    if(limbs&&(bike||crouch||kind==='sit'||kind==='idle'&&s.seat>0)){
      if(!seated){
        mixer.stopAllAction();active.length=0;current=null;
        seated=true;
      }
      contact.solve(s,bike,crouch);
      if(s.fresh)contact.hands(s,t,'fresh',dt,true);
      return;
    }
    if(seated){contact.restore();seated=false}
    const hands=s.fresh||kind==='heart'||kind==='photo'||kind==='cheer'||kind==='jump';
    const name=kind==='jump'?'step':hands?'idle':kind;
    const move=moves.get(name)||moves.get('idle');
    // Studio buttons play the entire original take, including the stops.
    const run=name==='run',travel=!s.motionId&&(run||name==='walk');
    const still=typeof reduceMotion==='function'&&reduceMotion()&&!(s.motionId&&kind!=='idle');
    const restart=s.motionId!==previousId;
    previousId=s.motionId;
    if(fresh||restart||move!==current){
      if(!move.action){
        const clip=travel?stride(move.clip,run?51:38,run?20:28):move.clip;
        move.action=mixer.clipAction(clip);
      }
      const a=move.action,old=current?.action;
      const follow=travel&&old&&(old===moves.get('walk')?.action||old===moves.get('run')?.action);
      const phase=follow?old.time/old.getClip().duration:0;
      if(fresh||still){mixer.stopAllAction();active.length=0}
      blend=active.length?0:1;
      if(!active.includes(move)){move.weight=0;active.push(move)}
      for(const m of active)m.from=m.weight;
      a.reset().play();
      a.time=kind==='jump'?1.29:follow&&!fresh?phase*a.getClip().duration:0;
      if(still&&name!=='idle')a.time=travel?a.getClip().duration*.25:2;
      current=move;
    }
    // Walk speed on the compressed campus can exceed 5 m/s. A bounded
    // cadence avoids playing every footfall at five times recording speed.
    const speed=s.stride?.pace||0;
    current.action.timeScale=kind==='jump'?1.8:travel?
      Math.max(.7,Math.min(1.44,.72+speed*(run?.056:.082))):1;
    blend=Math.min(1,blend+dt*(travel?8:6));
    const fade=blend*blend*(3-2*blend);
    for(let i=active.length-1;i>=0;i--){
      const m=active[i];
      if(m!==current&&blend===1){
        m.action.stop();active.splice(i,1);
      }else{
        const target=m===current?1:0;
        m.action.weight=m.weight=m.from+(target-m.from)*fade;
      }
    }
    mixer.update(still?0:dt);
    contact?.hands(s,still?0:t,s.fresh?'fresh':hands&&kind,dt,still||fresh||s.fresh);
  }
  pose.mixer=mixer;
  return pose;
}
