"""Test the campus approach against actual geometry and dynamic traffic.

python -B tests/arrival_browser.py
python -B tests/arrival_browser.py --interface
python -B tests/arrival_browser.py --captures review/arrival
python -B tests/arrival_browser.py --full --captures review/follow

The first two run with no GPU. Capture commands render the named frames
from a temporary copy using WebGL. Published files are left untouched.
"""
import argparse
import json
from pathlib import Path
import shutil
import sys
import tempfile

from playwright.sync_api import sync_playwright

TESTS = Path(__file__).resolve().parent
sys.path.insert(0, str(TESTS))
from geometry import instrument, view

SUBJECTS = r"""
window.rideSubjects=()=>{
 const stone=[],gate=[];
 const b=B.frame(-91.21,159.24,-1.349);
 for(const side of [-1,1]){
   const x=5.642*side,h=b.g(x,0);
   for(const k of [-1,1]){
     for(const y of [.553,3.627])gate.push(V3(...b.wp([x+.252*k,y+h,.979])));
     // Both faces and the lower edge of the dress and suit.
     const u=-3.023+.345*side+.205*k;
     for(const y of [1.817,2.407])stone.push(V3(...wedding.stagePoint(u,.829,y)));
     stone.push(V3(...wedding.stagePoint(u,.941,.837)));
   }
 }
 for(const x of [-5.047,-1.051])for(const y of [1.208,2.784])
   stone.push(V3(...wedding.stagePoint(x,.073,y)));
 return {stone,gate}
};
"""

PROBE = SUBJECTS + r"""
window.arrivalCheck=(full=false)=>{
 const report={full,static:0,traffic:0,vehicles:0,pedestrians:0,aspects:[],stable:[],path:0,lanes:0};
 const guide=guards.find(g=>g.id==='west-1');
 const body=ride.root,traffic=B.traffic,film=full?arrivalFilm.full:arrivalFilm;
 const welcome=full?film.welcome:43.82,offset=welcome-43.82;
 const demand=(ok,...where)=>{if(!ok)throw Error(JSON.stringify(where))};
 const pass=(x,z,r,where)=>demand(passable(x,z,r),where,x,z,r);
 const inside=(point,margin=1)=>{
   const p=point.project(camera);
   return abs(p.x)<=margin&&abs(p.y)<=margin&&abs(p.z)<=1
 };
 demand(guide&&traffic&&body,'Missing scene actors');
 const {stone,gate}=window.rideSubjects();
 // Count the cabin once, separately from the two passes over one skinned actor.
 function validateMesh(m,label){
   const {attributes,index}=m.geometry,size=attributes.position.count;
   let bytes=0;
   for(const [name,attr] of Object.entries(attributes)){
     const bad=attr.array.findIndex(v=>!Number.isFinite(v));
     demand(attr.count===size&&bad<0,'invalid vertex data',label,name,attr.count,size,bad);
     bytes+=attr.array.byteLength
   }
   if(index){
     demand(index.count%3===0&&index.array.every(i=>i>=0&&i<size),'invalid triangle index',label);
     bytes+=index.array.byteLength
   }
   return bytes
 }
 const mirrors=[],panels=[],stitches=[];
 let triangles=0,vertices=0,geometryBytes=0,draws=0,rays=0;
 body.traverse(m=>{
   if(!m.isMesh||m.isSkinnedMesh)return;
   panels.push(m);
   const {attributes,index}=m.geometry;
   geometryBytes+=validateMesh(m,m.name||m.parent.name+' #'+panels.length);
   vertices+=attributes.position.count;
   const coat=attributes.coat;
   if(coat)for(let i=0;i<coat.count;i++)if(coat.getW(i)<0)stitches.push(coat.getW(i));
   draws+=m.material.transparent&&m.material.side===T.DoubleSide&&!m.material.forceSinglePass?2:1;
   triangles+=(index||attributes.position).count/3;
   const map=m.material.map;
   if(map&&abs(map.repeat.x)===.87)mirrors.push(map);
 });
 // Two upper and two lower distances on each of the seven door panels.
 demand(stitches.length===28&&stitches.every((v,i)=>abs(v+(i%4<2 ? .018 : .077))<1e-6),
   'invalid window-ledge stitching',stitches);
 demand(draws<=13&&triangles<=45996,'cabin budget',draws,triangles);
 demand(vertices<=32000&&geometryBytes<=1600000,'shared bevels and stitches',vertices,geometryBytes);
 demand(mirrors.length===3&&mirrors.filter(m=>m.repeat.x<0).length===1,'mirror orientation');
 film.sample(39.1+offset);
 const stillMirror=mirrors.map(m=>m.offset.x);
 film.sample(39.72+offset);
 demand(mirrors.every((m,i)=>m.offset.x===stillMirror[i]),'mirror drift at rest');
 // A point may be inside the camera frustum but hidden by the actual
 // pillar, mirror or window sill. Test against the passenger cabin mesh.
 const ray=new T.Raycaster();
 ray.far=2.2;
 for(const t of [7.98,8.55,9.49,10.94,37.85,39.44]){
   film.sample(t>30?t+offset:t);
   body.updateMatrixWorld(true);
   for(const p of t>30?gate:stone){
     ray.set(camera.position,p.clone().sub(camera.position).normalize());
     const hit=ray.intersectObject(body,true).find(h=>!h.object.material.transparent);
     demand(!hit,'cabin obstruction',t,p.toArray(),hit?.distance);
     rays++;
   }
 }
 // Looking down from the passenger seat must hit the trim or carpet, even
 // across the empty driver's footwell. Test in local space while turning.
 const eye=body.localToWorld(new T.Vector3());
 let floorRays=0;
 for(let i=0;i<32;i++){
   const a=i*Math.PI/16;
   for(const slope of [1.66,2.5,5]){
     ray.set(eye,new T.Vector3(Math.sin(a),-slope,-Math.cos(a)).transformDirection(body.matrixWorld));
     const hit=ray.intersectObjects(panels,false).find(h=>!h.object.material.transparent);
     demand(hit&&body.worldToLocal(hit.point).y>-1.15,'open cabin floor',i,slope);
     floorRays++;
   }
 }
 report.cabin={triangles,vertices,geometryBytes,draws,rays,floorRays};
 const wheel=body.getObjectByName('方向盘'),angles=[],poses=[];
 const driver=ride.driverPose,seat=body.getObjectByName('凌水路 · 驾驶员');
 const actor=seat?.getObjectByName('xiacheng');
 demand(driver&&actor?.isSkinnedMesh,'missing arrival driver');
 const outline=seat.getObjectByName('xiacheng · 描边');
 demand(outline?.geometry===actor.geometry&&outline.skeleton===actor.skeleton,'unshared driver outline');
 const {position,skinWeight,skinIndex}=actor.geometry.attributes;
 const bones=actor.skeleton.bones;
 report.cabin.driverBytes=validateMesh(actor,actor.name);
 report.cabin.driverTriangles=actor.geometry.index.count/3;
 demand(report.cabin.driverTriangles<=91000&&position.count<=60000,'driver budget');
 demand(skinIndex.array.every(j=>j<bones.length)&&bones.every(b=>b.matrixWorld.elements.every(Number.isFinite)),
   'invalid driver joints');
 for(let i=0;i<position.count;i++){
   const sum=skinWeight.getX(i)+skinWeight.getY(i)+skinWeight.getZ(i)+skinWeight.getW(i);
   demand(abs(sum-1)<1e-6,'unnormalized driver weights',i,sum);
 }
 // The Node test measures skin-to-rim contact. Here the actual finger bones
 // must stay fixed relative to the turning wheel through the whole film.
 const grasp=new Map();
 function onWheel(){
   wheel.updateWorldMatrix(true,false);
   actor.updateWorldMatrix(true,false);
   const toWheel=wheel.matrixWorld.clone().invert().multiply(actor.matrixWorld);
   for(const side of [-1,1]){
     const arm=side>0?driver.left:driver.right;
     const mark=new T.Vector3(-side*.183*cos(.36),.183*sin(.36),0);
     for(const name of ['Hand','Knuckles','Thumb','Digits']){
       const bone=actor.skeleton.getBoneByName(name+(side>0?'L':'R'));
       const p=new T.Vector3().setFromMatrixPosition(bone.matrixWorld).applyMatrix4(toWheel);
       if(!grasp.has(bone))grasp.set(bone,p);
       demand(p.distanceTo(mark)<.072&&p.distanceTo(grasp.get(bone))<.0001,'loose steering hand',bone.name,p.toArray());
     }
     const elbow=new T.Vector3(...arm.elbow);
     demand(abs(elbow.distanceTo(new T.Vector3(...arm.shoulder))-.216)<1e-6,'upper arm',side);
     demand(abs(elbow.distanceTo(new T.Vector3(...arm.wrist))-.258)<1e-6,'forearm',side);
   }
 }
 for(const cue of [3.65,11.2,27.25+offset,35.72+offset]){
   let peak=0;
   for(let j=0;j<26;j++){
     const t=cue+.05*j;
     film.sample(t);
     const open=driver.speech;
     demand(open>=0&&open<=1,'mouth shape',t,open);
     peak=max(peak,open);
     film.sample(t,0,0,false,true);
     demand(driver.speech===0,'driver speaking over alumni narration',t);
     film.sample(t);
     demand(driver.speech===open,'mouth after seek',t)
   }
   demand(peak>.6,'silent line',cue)
 }
 film.sample(29.93+offset);
 demand(driver.head[1]<-.12,'missing glance',driver.head[1]);
 film.sample(29.93+offset,0,0,true);
 demand(driver.head[1]===0&&driver.speech===0,'motion disabled');
 for(let i=0;i<=400;i++){
   film.sample(i*.05);
   const angle=wheel.rotation.z;
   demand(abs(angle)<=.34&&(!i||abs(angles[i-1]-angle)<.08),'steering jump',i,angle);
   onWheel();
   angles.push(angle);
   demand(driver.head.every(Number.isFinite)&&driver.blink>=0&&driver.blink<=1,'driver pose',i);
   poses.push([...driver.head,driver.blink]);
 }
 demand(poses.some(p=>p[3]>.59)&&poses.some(p=>p[3]===0),'missing blink');
 demand(max(...angles)>.05&&min(...angles)<-.05,'steering range',min(...angles),max(...angles));
 for(let i=400;i>=0;i-=7){
   film.sample(i*.05);
   demand(abs(wheel.rotation.z-angles[i])<1e-7,'steering after seek',i);
   onWheel();
   demand([...driver.head,driver.blink].every((x,j)=>abs(x-poses[i][j])<1e-7),'driver after seek',i);
 }
 film.sample(7.1,0,0,true);
 demand(driver.head[1]===0&&driver.head[2]===0&&driver.blink===0,'reduced motion driver');
 report.cabin.steer=[min(...angles),max(...angles)];
 // The two curves past the wedding are the tightest on the route.
 // Look for yaw-rate steps at the survey knots, including at high refresh.
 let bearing,velocity,maxYawAcceleration=0;
 for(let i=0;i<=7*120;i++){
   film.sample(13+i/120);
   const angle=body.rotation.y;
   if(i>0){
     const rate=120*atan2(sin(angle-bearing),cos(angle-bearing));
     if(i>1)maxYawAcceleration=max(maxYawAcceleration,120*abs(rate-velocity));
     velocity=rate
   }
   bearing=angle;
 }
 report.cabin.maxYawAcceleration=maxYawAcceleration;
 demand(maxYawAcceleration<.9,'jerk at lane join',maxYawAcceleration);
 demand(arrivalFilm.duration===52.6,'changed short version');
 if(full){
   demand(film.duration===83.6&&abs(offset-31)<1e-6,'follow duration',film.duration,offset);
   demand(film.landing===arrivalFilm.landing&&film.end===arrivalFilm.end,'shared landing');
   // Seek backwards as well as forwards. Each chapter should restore the
   // camera and cabin without any dependence on the preceding sample.
   const names=['南门外','南门 · 连理','凌水路','理工大学站','西南门'];
   demand(film.chapters.length===names.length,'chapters');
   for(const i of [0,4,1,3,2,0]){
     const t=film.chapters[i],p=film.sample(t);
     demand(body.visible===(i<4)&&p.fade===0,'chapter',i,p);
     // The stone chapter begins 50 ms before the caption change.
     demand(film.sample(t+.08).location===names[i],'chapter location',i,p)
   }
   // Project the four corners of a 4.56 by 2 m car onto the actual road
   // axis. At both bends the arc length is shorter than stationing on the
   // centreline. Use tangent projections to find the local normal instead.
   function station(x,z,s){
     for(let i=0;i<4;i++){
       const q=lingshuiDrive(s);
       s+=(x-q.x)*q.dx+(z-q.z)*q.dz;
     }
     const q=lingshuiDrive(s);
     return {s,r:(x-q.x)*q.dz-(z-q.z)*q.dx};
   }
   let prev,arc=0,bridge=0,maxAcc=0,maxDiff=0,yawError=0;
   let last=580,inner=9,outer=0;
   for(let i=0;i<71.4*20;i++){
     const t=i/20,r=film.sample(t),a=body.rotation.y,{x,z}=body.position;
     const here={x,z,a,speed:r.speed};
     demand(!r.walking&&body.visible,'missing cabin',t);
     if(t<70.85)demand(r.fade===0,'fade on continuous drive',t);
     if(prev){
       const u=here.u=(x-prev.x)*20,v=here.v=(z-prev.z)*20,speed=hypot(u,v);
       const error=abs(speed-(r.speed+prev.speed)/2);
       demand(error<.03,'discontinuity',t,speed,r.speed,prev.speed);
       maxDiff=max(maxDiff,error);
       if(i>1)maxAcc=max(maxAcc,hypot(u-prev.u,v-prev.v)*20);
       if(speed>1)yawError=max(yawError,abs(atan2(-u,-v)-(a+prev.a)/2)/deg);
       arc+=speed/20;
       if(t>20.55&&t<=57.75)bridge+=speed/20;
     }
     prev=here;
     if(t<20.55||t>57.75)continue;
     const p=station(x,z,last);
     demand(p.s<last,'reversed travel',t,last,p.s);
     last=p.s;
     for(const u of [-1.403,.597])for(const v of [-2.28,2.28]){
       const point=station(x+cos(a)*u+sin(a)*v,z-sin(a)*u+cos(a)*v,p.s);
       // Single 150 mm yellow line and inner edge of the white 110 mm stripe.
       demand(point.r>.075&&point.r<3.645,'lane stripe',t,point);
       inner=min(inner,point.r);outer=max(outer,point.r);
     }
   }
   demand(abs(last-120)<.001,'gate station',last);
   demand(arc>669.8&&arc<670&&maxAcc<3.8&&yawError<.12,'ride dynamics',arc,maxAcc,yawError);
   report.follow={arc,bridge,inner,outer,maxAcc,maxDiff,yawError};
 }
 // Include the passenger, the walking eye and a close-spaced grid across
 // the car. Its origin is the passenger seat, off the vehicle centreline.
 for(let t=0;t<=film.duration;t+=.035){
   const s=film.sample(t),p=camera.position;
   demand(Number.isFinite(p.lengthSq()+camera.fov+s.speed),'invalid camera',t);
   pass(p.x,p.z,s.walking?.35:.9,t);
   report.static++;
   if(s.walking)continue;
   const a=body.rotation.y,{x,z}=body.position;
   for(let i=-1.42;i<=.72;i+=.417)for(let j=-1.85;j<=2.28;j+=.417)
     pass(x+cos(a)*i+sin(a)*j,z-sin(a)*i+cos(a)*j,.236,t)
 }
 for(const g of guards)pass(g.x,g.z,.302,g.id);
 for(const [x,z] of [[102.084,372.368],[96.336,368.347],[107.513,376.166],
    [116.931,385.993],wedding.stagePoint(-4.138,.749).filter((_,k)=>k!==1),wedding.stagePoint(-1.915,.749).filter((_,k)=>k!==1),[film.landing.x,film.landing.z]])
   pass(x,z,.346,'landmark');
 for(let i=0;i<500;i++){
   const d=(i-250)*.0941;
   pass(102.084+.8193*d,372.368+.5732*d,.444,'arch');report.path++
 }
 // The university aerial view shows the complete stone over the planted verge.
 const [wallX,wallY,wallZ]=wedding.stagePoint(0,0,.58),flightY=terrain(346.446,622.37)+23.495;
 for(const tree of treeList){
   const t=(tree.z-wallZ)/(622.37-wallZ);
   if(t>.026&&t<1&&abs(tree.x-mix(wallX,346.446,t))<10.2*(1-t)+.16*tree.h)
     demand(tree.y+tree.h<mix(wallY,flightY,t),'stone foreground',tree)
 }
 for(const [i,lane] of traffic.lanes.entries()){
   for(let d=0;d<lane.length;d+=.17){
     const {x,z}=lane.at(d);
     if(x < -253 || x>182 || z < -10 || z>298)continue;
     pass(x,z,i>=6?.30:.97,'lane '+i);report.lanes++
   }
 }
 for(const still of [false,true])for(const a of [.377,.462,.833,1,1.333,1.603,1.778,2.35,3.1]){
   camera.aspect=a;camera.updateProjectionMatrix();
   for(const [dx,dy] of [[0,0],[-1.28,-.46],[1.28,.46],[-1.28,.46],[1.28,-.46]]){
     for(let t=7.98;t<=10.94;t+=.08){
       film.sample(t,dx,dy,still);
       for(const p of stone)demand(inside(p.clone()),'stone',a,t,p.toArray(),dx,dy)
     }
   }
   for(const t of [38.1,39.3,40.75,41.2]){
     film.sample(t+offset,0,0,still);
     for(const p of gate)demand(inside(p.clone()),'gate sign',a,t,p.toArray())
   }
   let waving=0;
   for(let t=43.82;t<=47.35;t+=.01){
     film.sample(t+offset,0,0,still);
     let ok=true;
     for(const x of [-.36,.36])for(const y of [.11,1.948])for(const z of [-.18,.18])
       if(!inside(V3(guide.x+x,guide.y+y,guide.z+z),.938))ok=false;
     if(t<45.71)demand(ok,'salute',a,t);
     if(ok&&t>=45.74)waving+=.01
   }
   demand(waving>=1,'wave',a,waving);
   if(!still){report.aspects.push([a,round(waving*100)/100]);continue}
   let maxRate=0,maxBack=0,prev;
   for(let i=0;i<=round(film.duration*40);i++){
     const t=i/40;
     const s=film.sample(t,0,0,true);
     const {x,y,z}=camera.position;
     pass(x,z,s.walking?.35:.9,'reduced mode');
     if(s.walking)demand(abs(y-floorAt(x,z)-1.67)<.0001,'walk bob',t);
     else demand(abs(body.position.y-terrain(body.position.x,body.position.z)-1.315)<.0001,'car bob',t);
     const v=camera.getWorldDirection(new T.Vector3());
     if(i&&s.fade<.999){
       const d=v.angleTo(prev)*40/deg;
       maxRate=max(maxRate,d);if(t>11&&t<20.5)maxBack=max(maxBack,d);
     }
     prev=v
   }
   demand(maxRate<31&&maxBack<18,'reduced motion',a,maxRate,maxBack);
   demand(dist2(camera.position.x,camera.position.z,film.landing.x,film.landing.z)<.001,'reduced landing');
   report.stable.push([a,round(waving*100)/100,round(maxRate*10)/10,round(maxBack*10)/10])
 }
 film.end();
 // Separating axes of two oriented rectangles in the road plane.
 function overlap(a,b){
   const dx=a.x-b.x,dz=a.z-b.z;
   if(dx*dx+dz*dz>64)return false;
   const c=abs(a.u*b.u+a.v*b.v),s=abs(a.v*b.u-a.u*b.v);
   for(const [p,q] of [[a,b],[b,a]]){
     if(abs(dx*p.u+dz*p.v)>p.half+q.half*c+q.width*s)return false;
     if(abs(dx*p.v-dz*p.u)>p.width+q.half*s+q.width*c)return false;
   }
   return true
 }
 camera.aspect=1.63;camera.updateProjectionMatrix();
 for(let i=0;i<=round(film.duration*20);i++){
   elapsed=i/20;
   const {welcomeTime}=film.sample(elapsed);
   const {x,y,z}=camera.position;
   for(const fn of ticks)fn(elapsed,.05,{camera,x,h:y,z,night:0,season:1,indoor:'',welcomeTime});
   const u=-sin(body.rotation.y),v=-cos(body.rotation.y);
   const me=body.visible?{x:body.position.x+.403*v,z:body.position.z-.403*u,u,v,width:1,half:2.28}:
     {x,z,u:1,v:0,half:.36,width:.36};
   for(const car of traffic.nearby){
     demand(!overlap(me,car),'vehicle',elapsed,car.id);report.vehicles++
   }
   for(const q of traffic.walkers){
     demand(!overlap(me,{x:q.x,z:q.z,u:sin(q.yaw),v:cos(q.yaw),half:q.role===1?1:.37,width:.37}),
       'pedestrian',elapsed,q.x,q.z);
     report.pedestrians++
   }
   for(const g of guards)
     demand(!overlap(me,{x:g.x,z:g.z,u:0,v:1,half:.32,width:.32}),'guard',elapsed,g.id);
   report.traffic++
 }
 demand(report.vehicles&&report.pedestrians&&report.lanes,'No traffic sampled');
 demand(dist2(camera.position.x,camera.position.z,film.landing.x,film.landing.z)<.001,'landing');
 film.end();demand(!body.visible&&!seat.getObjectByName('xiacheng'),'cabin or driver retained');
 return report
};
let lastCheckTime=0;
window.welcomeShot=(t,still,full)=>{
 const film=full?arrivalFilm.full:arrivalFilm;
 const n=max(1,Math.ceil((t-lastCheckTime)/.05)),dt=(t-lastCheckTime)/n;
 quality=1;season=1;indoor='';setLighting(0);resize();
 for(let i=1;i<=n;i++){
   elapsed=lastCheckTime+dt*i;
   const {walking,focus,welcomeTime}=film.sample(elapsed,0,0,still);
   if(i===n)actualRender(dt,true,{ride:!walking,focus,welcomeTime});
   else{
     const {x,y,z}=camera.position;
     for(const fn of ticks)fn(elapsed,dt,{camera,x,h:y,z,night,season,indoor,welcomeTime})
   }
 }
 lastCheckTime=t
};
"""


WINDOW_TEST = SUBJECTS + r"""
window.checkRideWindow=()=>{
 const {stone,gate}=window.rideSubjects();
 const g=guards.find(p=>p.id==='west-1');
 const uniform=[.11,.3,.95,1.55,1.94].map(y=>V3(g.x,g.y+y,g.z));
 const scale=dom('captions').style;
 const original=profile.subtitleSize;
 resize();
 const errors=[];
 let n=0;
 for(const size of [1,1.4])for(const paused of [false,true]){
   profile.subtitleSize=size;
   scale.setProperty('--letter-scale',size);
   introState.paused=paused;
   dom('cinema').classList.toggle('paused',paused);
   dom('chapters').hidden=!paused;
   for(const [t,lookX,lookY] of [[8.04,-1.28,.46],[9.52,0,0],[10.92,1.28,-.46],[38.66,0,0],[41.2,0,0],[44.61,0,0],[46.13,0,0]]){
     Object.assign(introState,{clock:t,lookX,lookY});
     filmFrame(0);
     const boxes=[...document.querySelectorAll('#captions,#chapters,.cinema-band .row,.scene-id')]
       .map(el=>[el.id||el.className,el.getBoundingClientRect()]);
     for(const point of t<20?stone:t<43?gate:uniform){
       const q=point.clone().project(camera);
       const x=(q.x+1)*innerWidth/2,y=(1-q.y)*innerHeight/2;
       const hit=boxes.find(([,box])=>x>=box.left&&x<=box.right&&y>=box.top&&y<=box.bottom);
       if(hit||abs(q.x)>1||abs(q.y)>1)
         errors.push({t,lookX,lookY,paused,size,x,y,cover:hit?.[0]||'viewport'});
     }
     n++
   }
 }
 profile.subtitleSize=original;
 scale.setProperty('--letter-scale',original);
 return {n,errors}
};
void 0
"""


def check_interface():
    """Use a fresh local profile, the real controls, CSS and browser pointer events."""
    from session_browser import private_build

    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        html = Path(tmp) / 'first-trip.html'
        private_build(html, False)
        server, url = view.local_preview(html)
        browser = view.launch(pw, 'cpu')
        try:
            page = browser.new_page(viewport={'width': 880, 'height': 476}, has_touch=True)

            def js(script):
                return page.evaluate('code=>window.sessionEval(code)', script)

            page.goto(url, wait_until='load', timeout=120000)
            page.wait_for_function('!!window.sessionEval', timeout=120000)
            js('profile.audio=false;profile.still=false;profile.quality=0;applyQuality();paintEntry()')
            page.locator('#unseal').tap(timeout=120000)
            page.locator('#recipient').fill('凌水新生', timeout=120000)
            page.locator('#document [data-act=ride]').tap()
            js("dispatch('style','tab3');void 0")
            page.fill('#year', '2026')
            js("dispatch('saveLook');void 0")
            page.wait_for_function("window.gameStarted||!document.querySelector('#fatal').hidden", timeout=240000)
            assert js("activeScene==='ride'")
            js(WINDOW_TEST)
            # Exercise the actual uniforms carried by all three physical
            # inserts, including a backwards seek and the two edit points.
            js("""window.glassUniforms=[];
             ride.root.traverse(o=>{
              if(o.material?.customProgramCacheKey?.()!=='dut-road-glass')return;
              const shader={uniforms:{},fragmentShader:'#include <map_fragment>'};
              o.material.onBeforeCompile(shader);
              glassUniforms.push(shader.uniforms)
             });void 0""")
            assert js("glassUniforms.length===3")
            page.wait_for_function('glassUniforms.every(u=>u.uRoadPlate.value)', timeout=30000)
            assert js("""(()=>{
              const [a,...others]=glassUniforms,texture=a.uRoadPlate.value;
              if(texture.image.width!==1920||texture.image.height!==864||texture.generateMipmaps||
                 others.some(u=>u.uRoadPlate.value!==texture)||new Set(glassUniforms.map(u=>u.uSide.value)).size!==3)
                return false;
              const select=(film,t)=>{
                film.sample(t);
                const xy=a.uPlateOffset.value.toArray();
                const row=(x,y)=>x+(11-y)*12;
                const i=row(xy[0],xy[1]),j=row(xy[2],xy[3]),f=a.uFrameMix.value;
                if(!(i>=0&&j===i+1&&j<144&&f>=0&&f<=1))throw Error('frame outside strip');
                const [x,z]=RIDE_VIEWS.marks[i],[u,v]=RIDE_VIEWS.marks[j],p=ride.root.position;
                const miss=hypot(p.x-mix(x,u,f)/100,p.z-mix(z,v,f)/100);
                if(miss>.4)throw Error('rear camera misses road by '+miss+' m at '+t);
                return i+f
              };
              const end=select(arrivalFilm,39.72);
              for(const film of [arrivalFilm,arrivalFilm.full]){
                let old=-1;
                for(let j=0;j<(film===arrivalFilm?404:714);j++){
                  const key=select(film,j/10);
                  if(key<old-1e-5)throw Error('mirror reversed at '+j);
                  old=key
                }
              }
              return end===select(arrivalFilm,39.1)&&end===select(arrivalFilm.full,70.72)&&end>142.9
            })()""")
            for full, cuts in [(False, [20.55, 26.75, 40.4]), (True, [71.4])]:
                js("introState.film=arrivalFilm" + (".full" if full else "") + ";void 0")
                for chapter, t in enumerate(cuts, 5-len(cuts)):
                    js(f"seekFilm({t},true);filmFrame(0)")
                    assert js("+dom('cut').style.opacity===1"), (full, t)
                    js("pauseFilm(true);filmFrame(0)")
                    assert js("+dom('cut').style.opacity===0"), (full, t)
                    assert js(f"dom('chapters').children[{chapter}].matches('.current[aria-current=step]')")
                    js("pauseFilm(false);filmFrame(.02)")
                    assert js("+dom('cut').style.opacity===0"), (full, t)
            js("introState.film=arrivalFilm;void 0")
            sizes = [(1920,1080),(1280,720),(1024,768),(800,480),(880,476),(568,320),
                     (640,280),(842,390),(1000,330),(700,560),(844,390),(740,320),
                     (600,320),(720,276),(1200,800),(480,270),(320,568),(390,844)]
            frames = 0
            for w, h in sizes:
                page.set_viewport_size({'width': w, 'height': h})
                result = js('window.checkRideWindow()')
                assert not result['errors'], (w, h, result['errors'][:3])
                frames += result['n']

            cdp = page.context.new_cdp_session(page)
            for w, h, t, touch in [(844,390,8.63,False),(844,390,10.09,True),
                                   (568,320,38.9,True),(1366,768,41.19,False)]:
                page.set_viewport_size({'width': w, 'height': h})
                js(f"resize();pauseFilm(false);seekFilm({t},true);filmFrame(0)")
                start, end = (round(w*.94),round(h*.29)), (round(w*.052),round(h*.67))
                if touch:
                    for action, point in [('touchStart',start),('touchMove',end),('touchEnd',None)]:
                        points = [{'x': point[0], 'y': point[1]}] if point else []
                        cdp.send('Input.dispatchTouchEvent', {'type': action, 'touchPoints': points})
                else:
                    page.mouse.move(*start)
                    page.mouse.down()
                    page.mouse.move(*end, steps=5)
                    page.mouse.up()
                direction = -1 if touch else 1
                assert js(f'!dragging&&introState.lookX*{direction}>1&&introState.lookY*{direction}>.36'), (w,h,t)
                assert js('filmFrame(0);camera.position.lengthSq()>0&&Number.isFinite(camera.fov)')
            assert js("""(()=>{
             const u=glassUniforms[0];let freed=0;
             u.uRoadPlate.value.addEventListener('dispose',()=>freed++);
             arrivalFilm.end();arrivalFilm.end();
             return freed===1&&!u.uRoadPlate.value&&u.uFrameMix.value===-1
            })()""")
            print(f'PASS {len(sizes)} viewports, {frames} play / pause frames, mirrors, mouse and touch')
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


def run(folder, still=False, full=False):
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        html = Path(tmp)/'arrival.html'
        instrument(html, cpu=not folder)
        marker = 'window.onload=()=>initWorld'
        source = html.read_text(encoding='utf-8')
        assert marker in source
        html.write_text(source.replace(marker, PROBE+'\n'+marker,1), encoding='utf-8')
        flags = ['--disable-dev-shm-usage']
        flags += ['--use-angle=swiftshader','--enable-unsafe-swiftshader'] if folder else ['--disable-gpu']
        binary = shutil.which('chromium') or pw.chromium.executable_path
        browser = (pw.chromium.launch(executable_path=binary,args=flags,headless=True)
                   if Path(binary).is_file() else view.launch(pw,'soft'))
        host,url = view.local_preview(html)
        try:
            page = browser.new_page(viewport={'width':960,'height':540})
            page.route('**/*',lambda r:r.continue_() if r.request.url==url else r.abort())
            page.goto(url,wait_until='load',timeout=120000)
            page.wait_for_function('window.ready||window.error',timeout=180000)
            assert not page.evaluate('window.error'),page.evaluate('window.error')
            if not folder:
                for follow in ([True] if full else [False, True]):
                    report=page.evaluate('f=>arrivalCheck(f)',follow)
                    print('PASS',json.dumps(report),flush=True)
                return
            folder.mkdir(parents=True,exist_ok=True)
            shots=(22.56,33.79,40.87,45.84,51.35,59.82) if full else (9.49,37.86,44.61,46.13,52.6)
            for t in shots:
                page.evaluate('p=>welcomeShot(...p)',[t,still,full])
                page.screenshot(path=folder/f'ride-{t}.jpg', type='jpeg',quality=94,timeout=150000)
                print('Saved',t,flush=True)
            if full:
                return
            page.evaluate('check.inspect([346.446,23.495,622.37,348.866,25.375,489.392,34.875],0,1,1)')
            page.screenshot(path=folder/'south-overview.jpg',type='jpeg',quality=94,timeout=150000)
            print('Saved south gate overview',flush=True)
        finally:
            browser.close()
            host.shutdown()
            host.server_close()


if __name__ == '__main__':
    args=argparse.ArgumentParser(description=__doc__)
    args.add_argument('--captures',type=Path,help='Use real WebGL and write six scene stills')
    args.add_argument('--still',action='store_true',help='Use reduced motion in the captured frames')
    args.add_argument('--full',action='store_true',help='Check or capture the uninterrupted road journey only')
    args.add_argument('--interface',action='store_true',help='Check first-run captions, chapter controls and gestures')
    options=args.parse_args()
    if options.interface:
        check_interface()
    else:
        run(options.captures,options.still,options.full)
