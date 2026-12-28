// Stations are metres measured southeast from the southwest gate intersection.
// Positive lateral offset is the campus side. The whole approach, curb paint and
// passenger camera share this datum, including the short curves at intersections.
function arrivalRoad(route,half){
  let length=0;
  for(let i=0;i<route.length;i++){
    const a=route[i],b=route[i+1]||a,ds=hypot(b[0]-a[0],b[1]-a[1]);
    a.push(length,(b[0]-a[0])/(ds||1),(b[1]-a[1])/(ds||1));
    length+=ds;
  }
  function point(s,r=0){
    let i=0;
    while(i<route.length-2 && s>route[i+1][2]+half[i+1])i++;
    const [x0,z0,s0,ax,az]=route[i],h=half[i+1],[,,s1,bx,bz]=route[i+1];
    const t=h?sat(.5+.5*(s-s1)/h):0,j=h*t*t;
    let dx=mix(ax,bx,t),dz=mix(az,bz,t);
    const d=hypot(dx,dz);dx/=d;dz/=d;
    const x=x0+(s-s0)*ax+j*(bx-ax),z=z0+(s-s0)*az+j*(bz-az);
    return {x:x+r*dz,z:z-r*dx,dx,dz};
  }
  return point;
}
const lingshuiAxis=()=>[[-116.6,165],[-65.3,239.4],[27.5,374.2],[42.3,389.3],[307.7,563.5]];
// One lane each way. The film and dashboard track the passenger seat
// 403 mm right of the car centre, including the final pull-in at the gate.
const lingshuiLane=1.92,lingshuiWidth=7.86,lingshuiEdge=3.70;
const lingshuiSeat=s=>mix(lingshuiLane+.403+.56*(1-smooth((s-12)/24)),1.77,smooth((s-574)/34));
const lingshuiDrive=arrivalRoad([...lingshuiAxis(),[478.5,668]],[0,7,9.5,9.5,17,0]);
// The stone looks over the two-lane access road 33077852. The west arm is
// Huiying Road and the east arm serves the conference hotel car park.
const entranceDrive=arrivalRoad([...lingshuiAxis(),[321.7,554.4],[333.4,550.4],[347.5,550.3],
  [375.8,550.0],[399.3,552.4],[418,556.8]],[0,7,9.5,9.5,10.35,4.375,6.389,4.812,8.663,6.419,0]);

const arrivalFilm=(()=>{
  const doorX=-91.21,doorZ=159.24,gate=1.349,walkStart=40.4,duration=52.6;
  const throughGate=(d,u=0)=>[doorX+d*sin(gate)+u*cos(gate),doorZ-d*cos(gate)+u*sin(gate)];
  // Newcomers with luggage walk down the middle and on the south side.
  // After passing the readers, leave a shoulder of space on their left.
  const exitSide=-1.46;
  const [endX,endZ]=throughGate(6.34,exitSide);
  const landing={x:endX,z:endZ,yaw:gate+.046,pitch:.014};
  // Each passing point has a velocity as well as a position. Integrating a
  // smooth speed ramp keeps the approaching car rolling during the close-up.
  const ramp=(dt,duration,v0,v1)=>{
    const u=sat(dt/duration);
    return dt*v0+(v1-v0)*(duration*u*u*u*(1-.5*u)+max(0,dt-duration));
  };
  // Measure travel along the passenger lane, not along the road centre.
  // On the tight turn, the lane is shorter and the vehicle heading follows
  // its own tangent. Smooth the short survey chords before fitting the arc.
  function alignment(start,offset,distance,subdivisions=12){
    const points=[],kernel=[1,12,66,220,495,792,924,792,495,220,66,12,1];
    for(let s=start;s>=start-distance-9;s-=1.5){
      const p=new T.Vector3();
      for(let j=-6;j<=6;j++){
        const u=s+1.5*j,w=kernel[j+6]/4096;
        const q=entranceDrive(u,offset(u));
        p.x+=w*q.x;p.z+=w*q.z;
      }
      points.push(p);
    }
    const path=new T.CatmullRomCurve3(points);
    path.arcLengthDivisions=points.length*subdivisions;
    const length=path.getLength(),p=new T.Vector3(),v=new T.Vector3();
    return (d,speed)=>{
      const f=sat(d/length);
      path.getPointAt(f,p);path.getTangentAt(f,v);
      return {x:p.x,z:p.z,dx:-v.x,dz:-v.z,s:start-d,speed};
    };
  }
  function follow(at,initial,legs){
    return t=>{
      let d=0,speed=initial;
      for(const [dt,target] of legs){
        d+=ramp(min(t,dt),dt,speed,target);
        speed=mix(speed,target,smooth(t/dt));
        t-=dt;
        if(t<=0)break;
      }
      return at(d,speed);
    };
  }
  function lane(start,offset,initial,legs){
    let distance=0,speed=initial;
    for(const [dt,v] of legs){distance+=dt*(speed+v)*.5;speed=v}
    return follow(alignment(start,offset,distance),initial,legs);
  }
  const firstStation=684.272;
  const leaving=[[7,1.05],[4.25,1.05],[3.55,8.36],[1,8.36],[2.1,5.6],[2.65,5.6]];
  const wallLane=lane(firstStation,lingshuiSeat,11,leaving);
  const campusLane=lane(296.215,lingshuiSeat,13.1,[[6.2,13.1]]);
  const gateLane=lane(120,lingshuiSeat,13.1,[[4.8,13.1],[7.24,0]]);
  const added=31,mergeTime=20.55,stationTime=26.75,approachTime=stationTime+added;
  // One continuous arc from the service road to station 120. Offsetting
  // the lane cuts both corners, so subtracting the two station numbers
  // would put the car several metres beyond the join. Project a sample on
  // the final straight onto the stop approach to find the exact arc length.
  function throughDrive(){
    const join=gateLane(0),span=firstStation-join.s,at=alignment(firstStation,lingshuiSeat,span,24);
    const q=at(span,0),shorter=(join.x-q.x)*join.dx+(join.z-q.z)*join.dz;
    const merge=wallLane(mergeTime),distance=merge.s-join.s-shorter;
    // Ease off before both bends. Three seconds each to slow and resume,
    // four at the lower speed. The integral of either ramp is its mean.
    const turn=42.2,slow=11.55,cruise=join.speed;
    const loss=cruise*(approachTime-mergeTime)-distance-7*(cruise-slow);
    const accel=2*loss/(cruise-merge.speed);
    const drive=follow(at,11,[...leaving,[accel,cruise],
      [turn-mergeTime-accel,cruise],[3,slow],[4,slow],[3,cruise],[approachTime-turn-10,cruise]]);
    return t=>{
      const p=drive(t);
      // Match the vibration phase at the common endpoint.
      p.s-=shorter*smooth((t-mergeTime)/(approachTime-mergeTime));
      return p
    };
  }
  const throughLane=throughDrive();
  // A single timeline drives both captions and the local voice tracks.
  // Keep a short, silent lead-in after each edit, especially the first GL paint.
  // Columns are seconds, location, new student, returning graduate.
  const story=[
    [0, '南门外'],
    [.51,'南门外',['sept','那年九月，我第一次来大连。'],['years','毕业以后，我又回了趟大连。']],
    [3.65,'南门',['look','哎，你看右边！大工到了。','妈妈'],['stone','校名石还在老地方。']],
    [7.1,'南门 · 连理',['couple','哎，妈，他们在拍婚纱照诶。'],['picture','我们班的毕业照就在这儿拍的。']],
    [11.2,'南门 · 连理',['match','在这儿拍，可不就喜结连理了嘛。','妈妈'],['lian','这回轮到他们了。']],
    [14.76,'南门外'],
    [17.89,'凌水路'],
    [mergeTime+.47,'凌水路',['along','顺着校墙再往前，就是西南门了。'],['road','这条路，每一个弯我都记得。']],
    [25.01,'凌水路'],
    [stationTime,'理工大学站'],
    [stationTime+.5,'理工大学站',['stop','记住啊，以后坐 406，就在这站下。','妈妈'],['busstop','406 ，听到理工大学站，就该下车了。']],
    [32.7,'西南门外'],
    [35.72,'西南门外',['paper','哎，通知书拿好了没？','妈妈'],['late','以前老嫌这段路太长。']],
    [39.21,'西南门外'],
    [walkStart,'西南门'],
    [walkStart+.51,'西南门',['luggage','妈，箱子给我吧。'],['fast','今儿怎么这么快就到了？']],
    [43.82,'西南门',['welcome','“哎，新同学，来，进来吧！”','门卫'],['reunion','“回来看看啊？欢迎回家！”','门卫']],
    [47.36,'西南门'],
    [48.33,'书阳路',['hello','大工，你好啊。'],['back','大工，我回来了。']],
    [51.85,'书阳路']
  ];
  const fullStory=[
    ...story.filter(([t])=>t<stationTime),
    [30.52,'凌水路',['dorm','我趴在栅栏上看了半天，也没找着我住哪栋。'],['window','以前坐车，我总爱挑个靠窗的座儿。']],
    [35.9,'凌水路'],
    [49.38,'凌水路',['supper','等室友都来了，第一顿就来这儿吃吧。'],['dinner','一到周末，我们一寝室的人都来这儿吃饭。']],
    [54.32,'凌水路'],
    ...story.filter(([t])=>t>=stationTime).map(([t,...cue])=>[t+added,...cue])
  ];
  let pose=-1;
  // Reduced motion keeps the same road, cue points and passenger seat.
  // On the return from the window, interpolate a world bearing instead of
  // combining a large head turn with the car's two opposing turns.
  const release=10.95,anchor=wallLane(release);
  function facingRoad(t){
    const x=anchor.x+.132*anchor.dz-.022*anchor.dx,z=anchor.z-.132*anchor.dx-.022*anchor.dz;
    const [tx,,tz]=wedding.views[1].look,dx=tx-x,dz=z-tz;
    const a=atan2(dx,dz),w=anchor.speed*(dz*anchor.dx+dx*anchor.dz)/(dz*dz+dx*dx);
    const dt=6.69,u=sat((t-release)/dt);
    return mix(a,-.947,smooth(u))+w*dt*u*(1-u)*(1-u)
  }
  // Heights mirror the compact and regular caption rows in intro.css.
  // Leave the same space when playing and paused so the view stays put
  // when somebody stops to look at the photograph.
  function framing(aspect){
    const h=typeof innerHeight==='number'?max(1,innerHeight):900,w=h*aspect;
    const text=(typeof profile!=='undefined'&&profile?.subtitleSize)||1;
    const line=h<=493?21.3:1.6*clamp(.0162*w,17,25);
    const rows=15*line*.72*text>w*.9?2:1;
    const controls=h<=440?89:w<=570?122:h<=570?108:116;
    const top=clamp(((h<=570?59:81)+6)/h,.06,.234);
    const bottom=clamp(1-(controls+line*text*rows+7)/h,.533,.882);
    // The two copper characters span four metres. From their highest
    // strokes to the bride's hem we need just under two metres vertically.
    const span=max(3.21,4.94/aspect,2.1/(bottom-top));
    return {span,drop:max(0,(.5-bottom)*span+1.05),bottom}
  }
  function frame(clock,lookX,lookY,still,continuous,alumni){
    clock=clamp(clock,0,duration+(continuous?added:0));
    // Keep the short cut's cue times inside the shared gate and walk.
    // During the added section the through drive uses real elapsed seconds.
    const t=continuous?clock-clamp(clock-mergeTime,0,added):clock;
    const ease=(a,b)=>smooth((t-a)/(b-a));
    const at=cut=>1-smooth((abs(t-cut)-.065)/.47);
    const fade=continuous?at(walkStart):max(at(mergeTime),at(stationTime),at(walkStart));
    const cues=continuous?fullStory:story;
    let i=cues.length-1;
    while(i&&cues[i][0]>clock)i--;
    const [cue,location,first,returning]=cues[i];
    const [voice,caption='',speaker='']=(alumni?returning:first)||[];
    const walking=t>=walkStart,aspect=max(.28,camera.aspect),mobile=sat((1.32-aspect)/.72);
    const sway=still?0:1;
    ride.root.visible=!walking;
    const newPose=ease(8.29,9.03)*(1-ease(14.1,14.91));
    if(pose!==newPose){pose=newPose;wedding.pose(pose>0?1:0,pose)}
    let speed;
    if(!walking){
      const p=t>=stationTime?gateLane(t-stationTime):continuous?throughLane(clock):
        t<mergeTime?wallLane(t):campusLane(t-mergeTime);
      const s=p.s;
      speed=p.speed;
      const yaw=atan2(p.dx,p.dz),v=speed/13.1;
      const bump=sway*v*(.005*sin(s*.78)+.0025*sin(s*2.8));
      const y=terrain(p.x,p.z)+1.315+bump;
      const atStone=still?ease(.67,5.52)*(1-ease(11.21,16.35)):ease(2.15,5.55)*(1-ease(12.55,16.55));
      const atGate=still?ease(31.9,38.12):ease(33,37.7);
      const bank=still?.68*ease(26.82,29.74)*(1-ease(30.36,33.16)):ease(27.15,29.4)*(1-ease(30.55,33.25));
      const see=atStone+atGate;
      // Slide a little nearer the glass while turning to look out. The camera
      // remains on the passenger side, including at the tightest framing.
      const across=.132*see-.103*bank,forward=.022*see;
      ride.update(p.x,y,p.z,yaw,clock,still,across,speed);
      const x=p.x+across*p.dz-forward*p.dx,z=p.z-across*p.dx-forward*p.dz;
      const eye=y+.012*see+sway*.0014*sin(1.72*clock);
      const lean=v*.0022*sin(s*.47);
      let pan=.026-.718*bank+sway*(.025*sin(clock*1.62)+.218*ease(16,17.81)*(1-ease(17.85,19.7)));
      let pitch=-.071+.11*bank+sway*(-.24*(1-ease(.4,2.3))+.006*sin(clock*1.24)+lean);
      let fov=62+mobile*12-7*bank;
      if(continuous&&!still){
        // Brief looks through the fence and at the shopfronts beyond the
        // bend. Leave plenty of forward travel between the two glances.
        const watch=(a,b,c,d)=>smooth((clock-a)/(b-a))*(1-smooth((clock-c)/(d-c)));
        const fence=watch(28.76,32.97,34.15,39.08),shops=watch(47.47,50.76,52.35,55.67);
        pan+=1.141*fence-.627*shops;
        pitch+=.103*fence+.079*shops;
        fov-=3.53*fence+4.87*shops;
      }
      const close=still?ease(4.84,7.96)*(1-ease(release,14.64)):ease(5.88,7.96)*(1-ease(release,12.94));
      if(see>0){
        let [tx,ty,tz]=atGate?[doorX,2.69,doorZ]:wedding.views[1].look;
        const portrait=close>0?framing(aspect):null;
        if(atStone){
          const widen=(1-close)*(1-mobile)*(still?.52:1);
          tx+=2.651*widen;tz-=.034*widen;ty+=.189*widen;
          if(portrait)ty-=portrait.drop*close;
        }
        const dist=hypot(tx-x,tz-z);
        const a=nearAng(PI/2,atan2(tx-x,z-tz)+yaw);
        pan=mix(pan,a,see);
        pitch=mix(pitch,atan2(ty-eye,dist),see);
        if(atGate)pitch-=atGate*.889*max(0,.651-framing(aspect).bottom);
        // On tall phones, allow both gate plaques to enter the side window.
        const gateFov=max(48+mobile*18,2*Math.atan(.371/aspect)/deg);
        fov=mix(fov,atGate?gateFov:71+mobile*11,see);
        if(portrait){
          const fit=2*Math.atan(.5*portrait.span/dist)/deg;
          fov=Math.exp(mix(Math.log(fov),Math.log(fit),close));
        }
      }
      if(still&&clock>=release){
        const hold=continuous?1-smooth((clock-mergeTime)/2.39):+(t<mergeTime);
        if(hold>0)pan=mix(pan,yaw+facingRoad(clock),hold);
      }
      // A long swipe should still leave both bronze characters in the frame
      // during the close-up. Restore normal head travel as we pull back.
      pan=clamp(pan+(1-.98*close)*lookX,-.87,2.052);
      pitch=clamp(pitch+(1-.988*close)*lookY,-.435,.293);
      gaze(x,eye,z,x+sin(pan-yaw),eye+Math.tan(pitch),z-cos(pan-yaw),fov);
    } else {
      // This is a pedestrian gate. Alight outside, centre on the accessible
      // lane, and continue on foot until the player takes over in Shuyang Road.
      const d=-12.66+1.695*ramp(t-walkStart,.92,0,1)-
        (t<=51.53?0:1.695*ramp(t-51.53,1.07,0,1));
      const walk=ease(walkStart,walkStart+.92)*(1-ease(51.53,duration));
      speed=1.695*walk;
      const u=2.17*(1-ease(walkStart,45.3))+exitSide*ease(49.63,duration);
      const [x,z]=throughGate(mix(d,6.34,ease(51.53,duration)),u+sway*.028*sin(3.89*d)*walk);
      const eye=floorAt(x,z)+1.67+sway*.028*sin(7.78*d)*walk;
      // The welcome starts at 43.82. Follow the guide's salute and wave
      // through the approach, then release eye contact before walking past.
      // Limit tracking close to the guide so the camera never whips around.
      const hello=still?ease(41.59,44.18)*(1-ease(46.32+.251*mobile,50.37)):
        ease(42.01,44.18)*(1-ease(46.32+.251*mobile,48.92+.24*mobile));
      const guide=B.dutyPosts?.find(p=>p.id==='west-1')||{x:-93.54,z:156.24,y:0};
      const limit=still?-3.91+.626*mobile:-3.54+.488*mobile,dr=sat((d-limit)/.72);
      const tracking=min(d,limit)+.36*dr*(2-dr);
      const [a,b]=throughGate(tracking,u),dx=guide.x-a,dz=b-guide.z;
      const face=atan2(dx,dz);
      const gazeHeight=atan2(guide.y+1.102-floorAt(a,b)-1.67,hypot(dx,dz));
      const free=(1-ease(50,duration))*(1-.925*hello);
      const ahead=landing.yaw-.18*(1-ease(42,45))-sway*.115*ease(45,48)*(1-ease(48,50))
        -sway*.109*ease(48.86,50.71)*(1-ease(50.71,duration));
      const entryShift=max(0,.691-framing(aspect).bottom)*1.274*(1-ease(41.63,44.36));
      const lift=landing.pitch+.103*(1-ease(42,45.67))-.063*ease(43,46)*(1-ease(47,49.4))-entryShift;
      const yaw=mix(ahead,face,hello)+free*lookX;
      const pitch=mix(lift,gazeHeight,hello)+sway*.002*sin(d*7.78)*walk+free*lookY;
      // On a narrow phone a normal walking lens crops both columns just
      // after the car door opens. Start wide enough to see both inscriptions
      // at the kerb, then return to eye level as the gate fills the view.
      const walkingFov=64+12*mobile;
      const entranceFov=clamp(2*Math.atan(.595/aspect)/deg,walkingFov,116);
      const approach=mix(entranceFov,walkingFov,ease(41,43.65));
      const fov=mix(approach,(still?52.9:47.8)+8.7*mobile,hello);
      gaze(x,eye,z,x+sin(yaw),eye+Math.tan(pitch),z-cos(yaw),fov);
    }
    return {location,caption,speaker,voice,cue,speed,walking,fade};
  }
  function sample(t,lookX=0,lookY=0,still=false,alumni=false){
    return frame(t,lookX,lookY,still,false,alumni);
  }
  function end(){
    if(ride)ride.root.visible=false;
    if(wedding)wedding.pose(0);
    pose=-1;
  }
  const full={
    duration:duration+added,chapters:[0,7.05,21.1,27.3+added,41.05+added],welcome:43.82+added,
    sample(t,lookX=0,lookY=0,still=false,alumni=false){return frame(t,lookX,lookY,still,true,alumni)},
    landing,end
  };
  return {duration,sample,landing,end,full};
})();
