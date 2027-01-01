// Executed only inside the private Chromium game assembled by session_browser.py.
// Test the real save, altitude resolution and rendezvous code with the two
// navigation layers at exactly the same plan position. No network is opened.
(async()=>{
 const summary=[];
 const near=(a,b)=>Math.abs(a-b)<.003;
 const invariant=(ok,msg)=>{if(!ok)throw Error(msg+' '+JSON.stringify([walker.x,walker.z,walker.floor]))};
 for(const [title,u,v] of [['彩虹桥',-459.95,-422.05],['大工桥',64,-799]]){
  let best=null;
  for(const w of walkable.items){
   if(!w.clearance||dist2(u,v,w.x,w.z)>34**2)continue;
   for(const [a,b] of [[0,0],[.62,0],[0,.62],[-.62,0],[0,-.62]]){
    const x=w.x+a,z=w.z+b,d=dist2(u,v,x,z);
    const lo=floorAt(x,z,terrain(x,z)),hi=floorAt(x,z);
    if(hi-lo<3||!passable(x,z,.44,lo)||!passable(x,z,.44,hi)||best&&d>=best.d)continue;
    best={x,z,lo,hi,d}
   }
  }
  invariant(best,title+' needs upper and lower paths');
  const {x,z,lo,hi}=best;
  const check=(level,what)=>invariant(near(walker.x,x)&&near(walker.z,z)&&near(walker.floor,level)&&near(walker.y,level),title+' '+what);
  const old=B.traffic.nearby.splice(0);
  try{
   for(const y of [lo,hi]){
    placeWalker(x,z,0,0,y);check(y,'place');
    saveProgress();
    const restored=readProgress().last;
    invariant(near(restored.floor,y),title+' missing saved deck');
    profile.last=restored;
    arrive(true);check(y,'restore');
    invariant(near(routeFloor(outsidePose()),y),title+' navigation');
    invariant(canTakeOff(walker)===(y===hi),title+' flight through bridge deck');
    walker.fly=true;walker.y=y+.76;
    changeTravel('fly');check(y,'land');
    const car={x,z,y,u:0,v:1,speed:0,width:1,half:2.2};
    B.traffic.nearby.push(car);
    invariant(B.traffic.blocked(x,z,.31,0,y)&&!B.traffic.blocked(x,z,.31,0,y===lo?hi:lo),title+' traffic');
    B.traffic.nearby.pop();
    dispatch('settings');dispatch('unstuck');
    invariant(!panelKey&&abs(walker.floor-y)<1.8&&dist2(walker.x,walker.z,x,z)<12**2&&
      passable(walker.x,walker.z,.4,walker.floor),title+' recovery changed layers');
    placeWalker(x,z,0,0,y);
    const {status,act,social}=net;
    try{
     const online={...status(),online:true,id:'observer'};
     net.status=()=>online;
     net.social=()=>({...social(),enabled:true});
     const target={id:'guest',name:'校友',x,y,z,yaw:0,room:''};
     net.act=async()=>({ok:true,pos:target});
     invariant(!await meetPeer('other'),title+' accepted a mismatched rendezvous');
     check(y,'mismatched rendezvous moved the player');
     const ok=await meetPeer('guest');
     invariant(ok&&!walker.fly&&abs(walker.floor-y)<1.51&&dist2(walker.x,walker.z,x,z)<=6.01**2,title+' rendezvous')
    }finally{Object.assign(net,{status,act,social})}
   }
   const vintage=cleanProgress({version:2,last:{x,z,yaw:0,pitch:0}}).last;
   placeWalker(x,z,0,0,vintage.floor);check(hi,'legacy save');
   summary.push([title,x,z,lo,hi]);
  }finally{B.traffic.nearby.push(...old)}
 }
 return summary
})()
