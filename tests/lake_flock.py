"""Render real ducks, water and the two reflection clocks in software WebGL.

The only scenery is a movable occluder. Read the actual RGBA crop to avoid
mistaking animated ripples over a frozen duck for an updated reflection.
"""
from light_probe import sample_lighting


PROBE = r"""
window.sampleLighting=()=>{
 fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
 buildLake(B);buildWater();
 quality=2;season=0;setLighting(0);resize();
 const gl=renderer.getContext(),level=B.rainbow.base+.08;
 const ducks=scene.children.filter(m=>m.name==='凌水湖 · 鸭群');
 const wakes=scene.getObjectByName('凌水湖 · 水鸟尾迹'),drake=ducks.find(m=>m.count===1);
 const bank=new T.Scene(),wall=new T.Mesh(new T.BoxGeometry(.5,8,10),new T.MeshBasicMaterial());
 wall.visible=false;
 bank.children.push(hemi,sunLamp,...ducks,wakes,wall);
 fitVisibleFrame=()=>{};floating=new T.Group();
 let shore=0,poses=0,target;
 const draw=renderer.render;
 renderer.render=function(stage,cam){
  draw.call(renderer,stage,cam);
  if(cam===mirrorCam){
   shore++;
   if(renderer.info.render.calls!==Number(wall.visible))throw Error('Frozen birds or wakes on the bank');
  }else if(stage!==streams&&stage.children.includes(drake)){
   poses++;target=renderer.getRenderTarget();
   if(renderer.info.render.calls>ducks.length)throw Error('Unexpected geometry in the reflection crop');
  }
 };
 campusSight.draw=cam=>renderer.render(bank,cam);
 renderer.setClearColor(0xaaaaaa,1);
 const time=17,theta=1.45-.055*time,x=-350.7+11.1*cos(theta),z=-324.7+15.4*sin(theta);
 wall.position.set(x+1.7,level,z);
 gaze(x+4,level+.9,z,x,level+.07,z,20);
 const ctx={x:x+4,h:level+.9,z,camera,night,season,mirrorWater:{y:level},indoor:''};
 function step(t,force=false){
  elapsed=t;setU('uTime',t);
  for(const run of ticks)run(elapsed,1/60,ctx);
  updateReflections(force);
  if(gl.getError()||renderer.getRenderTarget()||uniforms.uReflection.value||renderer.getClearAlpha()!==1||
     !drake.material.visible||!wakes.material.visible)throw Error('Lost primary view state');
 }
 function read(){
  const {z:w,w:h}=target.scissor,p=new Uint8Array(4*w*h);
  if(w*h>=mirrorBuffer.width*mirrorBuffer.height/3)throw Error('Oversized reflection crop');
  renderer.readRenderTargetPixels(target,0,0,w,h,p);
  let count=0,hash=0;
  for(let j=0;j<p.length;j+=4)if(p[j+3]){
   count++;hash=Math.imul(hash,31)+p[j+1]+j|0
  }
  return {count,hash}
 }
 const output=new T.WebGLRenderTarget(384,256);
 function colour(){
  const p=new Uint8Array(384*256*4);
  renderer.setRenderTarget(output);renderer.render(streams,camera);
  renderer.readRenderTargetPixels(output,0,0,384,256,p);
  renderer.setRenderTarget(null);return p
 }
 // Give the shore a six-Hz cap. Each swimmer must still advance on every
 // display tick, including those with no new background capture.
 visualOptions.reflectionLimit=6;
 step(time,true);
 const frames=new Set(),initial=target;
 for(let i=1;i<=60;i++){
  step(time+i/60);
  const {hash,count}=read();
  if(count<100||target!==initial)throw Error('Missing or reallocated bird crop');
  frames.add(hash)
 }
 const report={poses:poses-1,shore:shore-1,unique:frames.size,mobile:coarseScreen,samples:initial.samples};
 if(report.poses!==60||report.shore!==6||report.unique!==60)throw Error(JSON.stringify(report));
 if(initial.samples!==(coarseScreen?0:mirrorBuffer.samples))throw Error('Unexpected sample count');
 step(time+1);
 if(poses!==61||shore!==7)throw Error('Repeated a frozen frame');
 // Compare the actual water image at an identical time with and without
 // the layer. No other scene geometry or ripple can cause a difference.
 const image=colour(),area=uniforms.uFlockArea.value;
 area.set(0,0);
 const still=colour();
 let diff=0;
 for(let i=0;i<image.length;i+=4)if(Math.abs(image[i]-still[i])>4)diff++;
 if(diff<100)throw Error('Missing water composite');
 wall.visible=true;step(time+1,true);
 if(read().count)throw Error('Birds reflected through the occluder');
 wall.visible=false;step(time+1,true);
 if(!read().count)throw Error('Birds missing after uncovering');
 // The secondary target lives only as long as the ordinary mirror. An
 // interrupted context has already lost its handles and must not dispose.
 let released=0;
 target.addEventListener('dispose',()=>released++);
 waterfowlMirror.reset();
 if(released!==1||area.x||uniforms.uFlockMap.value)throw Error('Stale target after preset change');
 quality=1;step(time+2,true);
 if(target===initial||!read().count)throw Error('Missing balanced reflection');
 const before=poses;
 visualOptions.reflections=false;step(time+3);
 if(poses!==before||area.x)throw Error('Reflection still active on disabled preset');
 visualOptions.reflections=true;
 quality=0;visualOptions.conserve=true;step(time+4);
 if(poses!==before||area.x)throw Error('Extra pass in power saving mode');
 quality=1;visualOptions.conserve=false;
 gaze(x+4,level+.9,z,x+5,level+.9,z,20);step(time+5);
 if(poses!==before||area.x)throw Error('Rendered invisible flock');
 target.addEventListener('dispose',()=>released++);
 waterfowlMirror.reset(true);
 if(released!==1||area.x||uniforms.uFlockMap.value||gl.getError())throw Error('Context loss');
 return {...report,changedPixels:diff}
};
"""


if __name__ == "__main__":
    for width, height, touch in ((844, 390, True), (1152, 648, False)):
        result = sample_lighting(PROBE, width=width, height=height, touch=touch)
        assert result["mobile"] is touch
        print("PASS waterfowl motion, shore cap, occlusion, pause and target recovery", result)
