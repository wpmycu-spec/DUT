// Keep a few recent footsteps in memory only. Recheck them on request
// because a coach can arrive or leave while the settings page is open.
const walkRecovery=(()=>{
 const trail=[];
 function remember(){
  const p=walker;
  if(indoor||p.fly||!p.grounded||p.speed<.14)return;
  const last=trail[trail.length-1];
  if(last&&dist2(p.x,p.z,last.x,last.z)<1.65**2)return;
  if(trail.length>=7)trail.shift();
  trail.push({x:p.x,z:p.z,floor:p.floor})
 }
 // A free point in a planter or a small enclosed yard is not a good
 // recovery spot. Require room to turn and an actual walkable exit.
 function landing(x,z,from,yaw){
  if(!Number.isFinite(x+z)||x>groundBounds.east)return;
  const h=floorAt(x,z,from);
  if(!Number.isFinite(h)||Number.isFinite(from)&&abs(h-from)>1.8||
     !passable(x,z,.53,h)||B.traffic?.blocked(x,z,.66,0,h))return;
  let exits=0,facing;
  for(const step of [0,1,-1,2,-2,3,-3,4]){
   const a=yaw+step*PI/4,dx=sin(a),dz=-cos(a);
   const y=canWalkSegment(x,z,h,x+dx*1.41,z+dz*1.41);
   if(!Number.isFinite(y))continue;
   exits++;
   if(facing==null&&Number.isFinite(canWalkSegment(x,z,h,x+dx*4.36,z+dz*4.36))&&
      !B.traffic?.blocked(x+dx*1.6,z+dz*1.6,.44,0,y))facing=a;
   if(exits>=3&&facing!=null)return {x,z,floor:h,yaw:facing}
  }
 }
 function nearby(p){
  const h=p.fly?Infinity:p.floor,yaw=Number.isFinite(p.yaw)?p.yaw:0;
  if(Number.isFinite(p.x+p.z)){
   for(let i=trail.length-1;i>=0;i--){
    const s=trail[i],d=dist2(p.x,p.z,s.x,s.z);
    if(d<1.1**2||d>12**2||!p.fly&&abs(s.floor-h)>1.8)continue;
    const good=landing(s.x,s.z,s.floor,yaw);
    if(good)return good
   }
   for(const radius of [1.43,2.7,4.4,6.8,10,15,23]){
    for(let i=0;i<16;i++){
     const a=yaw+PI+TAU*i/16;
     const good=landing(p.x+radius*sin(a),p.z-radius*cos(a),h,yaw);
     if(good)return good
    }
   }
   const landmark=closestStop(p.x,p.z).s;
   const fallback=landing(landmark.x,landmark.z,Infinity,streetArrival(landmark).yaw);
   if(fallback)return fallback
  }
  return streetArrival(stop('west'))
 }
 function recover(){
  if(activeScene!=='walk'||panelKey!=='settings'||creator)return;
  const room=rooms[indoor],target=route?.target;
  modulesUI.events?.cancel?.('travel');resetActivity();hideChat();freeMouse.release();
  const site=room?{x:room.x,z:room.z,yaw:room.yaw||0}:nearby(walker);
  trail.length=0;
  // Reuse the normal placement path so parked bikes are returned and
  // jump, drag, sprint, velocity, pose and camera state reset together.
  placeWalker(site.x,site.z,site.yaw,-.035,site.floor);
  walker.third=room?false:profile.third;
  if(target)clearRoute();
  closePage();queueDraw();screenCanvas.focus?.({preventScroll:true});
  if(target&&!room)dispatched(startRoute(target,true));
  saveProgress();
  toast(room?'已回到室内入口':'已回到可通行的位置','check',2650)
 }
 return {remember,recover}
})();
