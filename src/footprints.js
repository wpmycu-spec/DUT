// Local, short-lived compression of the existing snow. Nothing gets added to
// the map, the collider grid, a save, or the shared world. Ground and steps
// sample the same 16 m square. Store elevation premultiplied by the pressure
// so filtered shoe edges cannot project onto a lower road or an upper bridge.
const trackGL=`
 uniform sampler2D uTreads;
 uniform vec4 uTreadFrame;
 float trackMark(vec3 p,float d){
  if(uTreadFrame.w<.5||d>=10.)return 0.;
  vec2 q=p.xz-uTreadFrame.xy;
  float edge=max(abs(q.x),abs(q.y));
  if(edge>=7.95)return 0.;
  vec2 mark=texture2D(uTreads,.5+q*.0625).rg;
  if(mark.r<=.075)return 0.;
  float dy=abs(p.y-uTreadFrame.z-(mark.g/mark.r-.5)*8.);
  return mark.r*(1.-smoothstep(.085,.19,dy))*(1.-smoothstep(6.,7.95,edge))*(1.-smoothstep(7.,10.,d));
 }
`;
const snowTracks=(()=>{
 const size=512,scale=size/16;
 const trail=[],planted=[null,null];
 let frame,map,last=null,accept=false,dirty=false,nextPaint=0,nextFade=0,now=0;
 // Bounds belong to the retained texture, not the trail. Keep them through
 // reset, expiry and quality changes so the next upload erases the old marks.
 let loX=size,hiX=0,loZ=size,hiZ=0,strip,offset,partial=true;
 function bind(register){
  frame=register('uTreadFrame',new T.Vector4(0,0,0,0)).value;
  map=register('uTreads',null)
 }
 function reset(moved=true){
  if(moved&&typeof campusSecrets!=='undefined')campusSecrets.pause();
  if(frame)frame.w=0;
  trail.length=0;last=planted[0]=planted[1]=null;
  dirty=accept=false;nextPaint=nextFade=0
 }
 function push(sample){
  trail.push(sample);dirty=true;
  if(trail.length>144)trail.shift()
 }
 function imprint(i,x,y,z,yaw,k){
  const old=planted[i];
  if(old&&dist2(old.x,old.z,x,z)<.1024)return;
  const point={time:now,x,y,z,sn:sin(yaw),cs:cos(yaw),k};
  planted[i]=point;
  push(point)
 }
 // Only actual third-person contact poses pass through the avatar callback.
 function shoe(i,x,y,z,yaw,k){
  if(typeof campusSecrets!=='undefined')campusSecrets.shoe(x,y,z,yaw,k);
  if(accept)imprint(i,x,y,z,yaw,k)
 }
 function begin(p,time,enabled,visible,k=1){
  // Contacts with ironwork also matter in summer and on the light preset.
  // Keep these independent of both the snow texture and its update rate.
  if(typeof campusSecrets!=='undefined')campusSecrets.ground(p);
  accept=false;now=time;
  if(!enabled||!frame){
   if(last||trail.length)reset(false);
   return
  }
  if(!p.grounded||p.fly){last=null;return}
  const old=last;
  const delta=old?hypot(p.x-old.x,p.z-old.z):0;
  if(!old||old.bike!==p.bike||delta>3.6||abs(p.floor-old.y)>1.4){
   planted[0]=planted[1]=null;
   last={x:p.x,y:p.floor,z:p.z,bike:p.bike,phase:0,foot:0,offset:0};
   return
  }
  if(delta<.001)return;
  if(p.bike){
   // Follow the rear tyre even through a bend. Bound geometry and upload
   // frequency independently of the frame rate and walking animation.
   const x=p.x-.496*sin(p.facing),z=p.z-.496*cos(p.facing);
   if(old.wheel){
    const dx=x-old.wheel.x,dz=z-old.wheel.z,len=hypot(dx,dz);
    if(len<.052)return;
    if(len<3.6){
     push({x:(x+old.wheel.x)*.5,y:(p.floor+old.y)*.5,z:(z+old.wheel.z)*.5,
      sn:dx/len,cs:dz/len,len,grade:(p.floor-old.y)/len,time:now,offset:old.offset});
     old.offset+=len
    }
   }
   old.wheel={x,z}
  }else if(visible){
   accept=true
  }else{
   // First person has no rendered feet. Recover the same stride from actual
   // ground displacement, including the fraction carried between frames.
   const steps=2*delta/(k*studentStride(p.speed/k));
   if(old.phase+steps>=1){
    const yaw=atan2(p.x-old.x,p.z-old.z);
    for(let rem=1-old.phase;rem<=steps;rem++){
     const side=old.foot?1:-1,f=rem/steps;
     imprint(old.foot,mix(old.x,p.x,f)+side*.103*k*cos(yaw),mix(old.y,p.floor,f),
       mix(old.z,p.z,f)-side*.103*k*sin(yaw),yaw+.064*side,k);
     old.foot=1-old.foot
    }
   }
   old.phase=(old.phase+steps)%1
  }
  old.x=p.x;old.z=p.z;old.y=p.floor
 }
 function stamp(data,t,fade){
  const midX=(t.x-frame.x)*scale+size*.5,midZ=(t.z-frame.y)*scale+size*.5;
  const extent=(t.len?t.len*.5+.068:.205*t.k)*scale;
  const x0=max(0,floor(midX-extent)),x1=min(size,Math.ceil(midX+extent));
  const z0=max(0,floor(midZ-extent)),z1=min(size,Math.ceil(midZ+extent));
  if(x0>=x1||z0>=z1||abs(t.y-frame.z)>3.95)return;
  loX=min(loX,x0);hiX=max(hiX,x1);loZ=min(loZ,z0);hiZ=max(hiZ,z1);
  for(let z=z0;z<z1;z++)for(let x=x0;x<x1;x++){
   const dx=(x+.5-midX)/scale,dz=(z+.5-midZ)/scale;
   const a=dx*t.cs-dz*t.sn,b=dx*t.sn+dz*t.cs;
   let pressure,y=t.y;
   if(t.len){
    if(abs(b)>t.len*.5+.016)continue;
    const chevron=cos((t.offset+b+t.len*.5+abs(a))*.84*100);
    pressure=sat(1.3-abs(a)*31)*(.76+.15*chevron);
    y+=b*t.grade
   }else{
    const across=a/t.k,along=b/t.k;
    // Short heel, narrower waist, broad round toe and transverse tread.
    const toe=(across/.069)**2+((along-.082)/.084)**2;
    const heel=(across/.055)**2+((along+.041)/.052)**2;
    pressure=sat(1.65-1.26*min(toe,heel))*(.89+.1*cos(along*91))
   }
   const k=2*(z*size+x),v=round(255*pressure*fade);
   if(v>data[k]){
    data[k]=v;data[k+1]=round(v*sat(.5+(y-frame.z)*.125))
   }
  }
 }
 // Keep the entire RG8 image current for renderer/context recovery. Only
 // send the union of the last and current footprints after the first paint.
 function upload(tex,x0,x1,z0,z1){
  if(!partial||!tex.version||typeof renderer==='undefined'||!renderer?.capabilities?.isWebGL2||
     !renderer.copyTextureToTexture||!renderer.getContext||
     (x0===0&&x1===size&&z0===0&&z1===size)){
   tex.needsUpdate=true;return
  }
  if(z1<=z0)return;
  const gl=renderer.getContext();
  if(gl.isContextLost()){tex.needsUpdate=true;return}
  strip??=new T.DataTexture(null,size,0,T.RGFormat);
  offset??=new T.Vector2();
  const src=strip.image,data=tex.image.data;
  src.height=z1-z0;
  src.width=x1-x0;
  src.data=data.subarray(2*(z0*size+x0),2*((z1-1)*size+x1));
  // Zero-copy region of a full-width image. Three r160 uses the default
  // unpack row length of zero elsewhere, including on context restoration.
  try{
   gl.pixelStorei(gl.UNPACK_ROW_LENGTH,size);
   renderer.copyTextureToTexture(offset.set(x0,z0),strip,tex)
  }catch{
   // Keep walking if a renderer rejects row-strided updates. The backing
   // store is complete, so an ordinary texture refresh can recover it.
   partial=false;tex.needsUpdate=true
  }finally{
   gl.pixelStorei(gl.UNPACK_ROW_LENGTH,0);
   src.data=null
  }
 }
 function finish(p){
  accept=false;
  if(!trail.length)return;
  if(now>=nextFade&&trail[0].time+11<=now){
   while(trail.length&&trail[0].time+18<=now)trail.shift();
   if(!trail.length){frame.w=0;return}
   dirty=true;nextFade=now+.32
  }
  if(!dirty||now<nextPaint)return;
  if(!map.value){
   const tex=new T.DataTexture(new Uint8Array(2*size*size),size,size,T.RGFormat);
   tex.magFilter=tex.minFilter=T.LinearFilter;
   tex.generateMipmaps=false;map.value=tex
  }
  // Snapping to whole metres keeps a fixed world sample grid when recentered.
  frame.set(round(p.x),round(p.z),round(p.floor),1);
  const data=map.value.image.data,x0=loX,x1=hiX,z0=loZ,z1=hiZ;
  data.fill(0,2*size*z0,2*size*z1);
  loX=size;hiX=0;loZ=size;hiZ=0;
  for(const t of trail)stamp(data,t,smooth((18-now+t.time)/7));
  upload(map.value,min(x0,loX),max(x1,hiX),min(z0,loZ),max(z1,hiZ));
  dirty=false;nextPaint=now+.074
 }
 return {bind,begin,shoe,finish,reset}
})();
