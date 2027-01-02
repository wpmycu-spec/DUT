
const mirrorCam=new T.PerspectiveCamera();
let mirrorBuffer,mirrorTime=-1,reflectionLevel=-999,streams;
reg('uFlockMap',null);reg('uFlockMatrix',mat4());reg('uFlockArea',new T.Vector2());
// On tile GPUs the colour image must survive presentation and photos,
// but unused depth need not be written back to shared memory. Never
// discard a partial first frame or the source of the fine lens pass.
const releaseViewDepth=(()=>{
 const gl=coarseScreen&&renderer.capabilities.isWebGL2&&renderer.getContext?.();
 if(!gl?.invalidateFramebuffer)return null;
 const screen=[gl.DEPTH],reflection=[gl.DEPTH_ATTACHMENT];
 return (target=null)=>{
  if(typeof firstFrame!=='undefined'&&firstFrame.busy)return;
  if(renderer.getRenderTarget()!==target)return;
  gl.invalidateFramebuffer(gl.FRAMEBUFFER,target?reflection:screen)
 }
})();
// The snow preset shows partial ice, not a walkable deck. Paint a small
// field from the original lake outlines on first use. Its UVs increase
// southwards, like map Z and the source canvas, so no row flip is needed.
const winterField=reg('uLakeIce',null);
function winterIce(plan){
 const w=192,h=480,c=makeCanvas(w,h).getContext('2d',{willReadFrequently:true});
 c.scale(.75,.75);c.translate(514,740);c.lineJoin='round';
 function outline(points){
  c.beginPath();c.moveTo(...points[0]);
  for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
  c.closePath()
 }
 function fringe(points,metres){
  outline(points);
  for(let i=9;i>0;i--){
   const a=round(245-(i-1)*26);
   c.strokeStyle='rgb('+a+','+a+','+a+')';
   c.lineWidth=2*metres*i/9;c.stroke()
  }
 }
 fringe(plan.river,4.1);fringe(plan.lake,12);
 outline(plan.lotus);c.fillStyle='#bebebe';c.fill();fringe(plan.lotus,6);
 outline(plan.inlet);c.fillStyle='#111';c.fill();
 // Leave space for an entire family, its wakes and feeding rings.
 c.beginPath();
 for(const curve of plan.paths){
  const points=curve.getSpacedPoints(96);
  c.moveTo(points[0].x,points[0].z);
  for(const p of points)c.lineTo(p.x,p.z);
  c.closePath()
 }
 for(const e of plan.ellipses){
  c.moveTo(e.x+e.rx,e.z);c.ellipse(e.x,e.z,e.rx,e.rz,0,0,TAU)
 }
 c.globalCompositeOperation='destination-out';
 for(const width of [13,11,9,7]){
  c.lineWidth=width;c.strokeStyle=width===7?'black':'rgba(0,0,0,.36)';c.stroke()
 }
 const rgba=c.getImageData(0,0,w,h).data,data=new Uint8Array(w*h);
 for(let i=0;i<data.length;i++)data[i]=round(rgba[4*i]*rgba[4*i+3]/255);
 c.canvas.width=c.canvas.height=1;
 return packedMask(data,w,h,1)
}
// The beds share just two draw calls. Keep both resolutions in the same
// vertex buffer, and only repack indices when the observer changes bands.
function lilyRanges(batch){
 const spans=batch.spans;
 // The two indexed ranges already share the blade and petal folds.
 // Accumulate area-weighted normals before packing into signed shorts.
 const geometry=batch.geometry(),index=geometry.index;
 const packed=geometry.attributes.normal;
 geometry.deleteAttribute('normal');
 geometry.computeVertexNormals();
 const normals=geometry.attributes.normal.array;
 for(let i=0;i<normals.length;i++)packed.array[i]=round(normals[i]*32767);
 geometry.setAttribute('normal',packed);
 const source=index.array.slice();
 let x=Infinity,z=Infinity,previous=-1;
 return {geometry,select(ctx){
  const lens=ctx.camera?.fov||62;
  const fine=visualOptions.conserve||tinyDevice?0:quality===2?20:quality===1?10:0;
  const reach=fine*clamp(57/lens,1,2);
  if(previous===reach&&dist2(ctx.x,ctx.z,x,z)<.25)return;
  x=ctx.x;z=ctx.z;previous=reach;
  let changed=false;
  for(const s of spans){
   const d=dist2(x,z,s.x,s.z);
   const level=d>112**2?0:reach&&d<(s.level===2?reach*1.15:reach)**2?2:1;
   if(level!==s.level){s.level=level;changed=true}
  }
  if(!changed)return;
  let count=0;
  for(const s of spans){
   if(!s.level)continue;
   const a=s.level===2?s.split:s.start,b=s.level===2?s.end:s.split;
   index.array.set(source.subarray(a,b),count);
   count+=b-a
  }
  geometry.setDrawRange(0,count);
  if(count){
   index.clearUpdateRanges?.();
   index.addUpdateRange?.(0,count);
   index.needsUpdate=true
  }
 }}
}
// Move the two existing meshes through the waterline. Pads emerge in
// spring and sink in late autumn. Only the flowers move in summer.
// Both ponds share the lower reflection plane. Clear its 4 cm clip
// margin even for the highest petals in the pond 17.6 cm above it.
function lilyDepth(key,{season,climate},turn){
 if(!turn)return 0;
 if(key==='flowers')return .55*turn;
 const after=climate.hour>=climate.seasonHour;
 return (season===0&&after||season===2&&!after) ? .28*turn : 0
}
function buildWater(){
 streams=new T.Group();scene.add(streams);
 // The low-cost skyline misses open structures. Project their measured
 // sections in water fragments only, without a second scene or sampler.
 const bridge=B.rainbow;
 reg('uBridgeFrame',new T.Vector4(bridge.x,bridge.z,bridge.c,bridge.s));
 reg('uBridgeArch',new T.Vector4(bridge.ribOffset,bridge.crown,
  (bridge.crown-bridge.foot)/(bridge.span*bridge.span),bridge.ribHalfDepth));
 reg('uBridgeDeck',new T.Vector4(bridge.deckHalf,bridge.deckWidth*.5,bridge.deckY,bridge.ribHalfWidth));
 if(B.lakePlants){
  for(const [key,batch] of Object.entries(B.lakePlants)){
   const ranges=lilyRanges(batch);
   const mesh=new T.Mesh(ranges.geometry,solidMat);
   mesh.name=key==='pads'?'凌水湖 · 荷叶':'凌水湖 · 荷花';
   B.add(mesh);
   B.tick((time,dt,ctx)=>{
    mesh.visible=!ctx.indoor&&ctx.season!==3&&(key==='pads'||ctx.season===1)&&
     abs(ctx.x+371)<206&&abs(ctx.z+324)<230;
    if(mesh.visible){
     mesh.position.y=-lilyDepth(key,ctx,uniforms.uSeasonTurn.value);
     ranges.select(ctx);
     mesh.visible=mesh.geometry.drawRange.count>0
    }
   })
  }
 }
 const shader=makeShader(`
  attribute float circulating;
  varying float vCirculating;
  uniform mat4 uMirrorMatrix;
  uniform vec3 uHorizon,uZenith,uSun;
  uniform float uNight,uEvening,uSeason,uBlueHour;
  uniform vec4 uWeather,uGrowth;
  varying vec3 vP,vMirror;
  varying vec4 vPool;
  void main(){
   vP=position;
   vCirculating=circulating;
   gl_Position=campusClip(position);
   // Project the undisturbed sheet once per shoreline vertex. Preserve
   // the homogeneous depth until after perspective interpolation.
   vMirror=(uMirrorMatrix*vec4(position,1.)).xyw;
   // Open water picks up the colour of the open sky. Its suspended
   // sediment warms in autumn, and the cool sky takes over at dusk.
   vec3 pool=vec3(.118,.344,.381)+vec3(.023,-.008,-.018)*(uGrowth.z-uGrowth.x);
   float warm=uEvening*(1.-uWeather.y);
   // Keep the diffuse colour cooler than the sunlit horizon. The
   // specular lobe and the mirrored bank carry the amber highlights.
   pool=mix(pool,mix(uHorizon,uZenith,.3)*vec3(.352,.376,.5),warm*.59);
   pool=mix(pool,vec3(.179,.293,.352),uWeather.y*.66);
   pool=mix(pool,vec3(.135,.326,.319),uGrowth.w);
   vPool=vec4(mix(pool,vec3(.035,.094,.145),uNight),
     warm*(1.-uBlueHour)*(1.-smoothstep(.14,.53,uSun.y)));
  }
 `,sharedGL+`
 varying vec3 vP,vMirror;
 varying float vCirculating;
 varying vec4 vPool;
 uniform sampler2D uMirrorMap,uLakeIce,uFlockMap;
 uniform mat4 uMirrorMatrix,uFlockMatrix;
 uniform vec2 uFlockArea;
 uniform float uMirrorOn;
 uniform vec4 uMirrorCapture;
 uniform vec3 uShore;
 uniform vec4 uBridgeFrame,uBridgeArch,uBridgeDeck,uPavilionRoof;
 uniform vec2 uPavilionAxis;
 // Trace both planes of the parabolic ribs in the bridge's frame.
 // Width is measured along the normal to the curve. The near lip
 // of the roadway obscures the far arch only where the two overlap.
 vec3 bridgeReturn(vec3 colour,vec3 p,vec3 ray){
  mat2 frame=mat2(uBridgeFrame.zw,-uBridgeFrame.w,uBridgeFrame.z);
  vec2 q=frame*(p.xz-uBridgeFrame.xy),d=frame*ray.xz;
  if(abs(d.y)<.055||q.y*d.y>uBridgeArch.x||dot(q,q)>47524.||ray.y<=.0)return colour;
  // Skip the span for rays that miss even the full approach slab.
  if(abs(q.x*d.y-q.y*d.x)>uBridgeDeck.x*abs(d.y)+8.*abs(d.x))return colour;
  vec2 t=(vec2(-uBridgeArch.x,uBridgeArch.x)-q.y)/d.y;
  vec2 x=q.x+t*d.x,k=2.*uBridgeArch.z*x;
  vec2 error=p.y+t*ray.y-uBridgeArch.y+.5*k*x;
  vec2 radius=uBridgeArch.w*sqrt(1.+k*k)+uBridgeDeck.w*abs((ray.y+k*d.x)/d.y);
  vec2 blur=.13+.004*max(t,vec2(.0));
  vec2 rib=1.-smoothstep(radius-blur,radius+blur,abs(error));
  rib*=smoothstep(.0,.36,t)*(1.-smoothstep(102.,218.,t));
  float road=(uBridgeDeck.z-1.49-p.y)/max(ray.y,.001);
  vec2 edge=abs(q+road*d)-uBridgeDeck.xy;
  float underside=1.-smoothstep(-.27,.27,max(edge.x,edge.y));
  float front=(-sign(d.y)*uBridgeDeck.y-q.y)/d.y;
  float height=p.y+front*ray.y-uBridgeDeck.z;
  float fascia=(1.-smoothstep(.66,.94,abs(height+.73)))*step(.0,front)*
               (1.-smoothstep(uBridgeDeck.x-6.,uBridgeDeck.x,abs(q.x+front*d.x)));
  float deck=max(underside,fascia)*(1.-smoothstep(90.,165.,max(.0,front)));
  float visibility=uFogDensity>0.?fogTransmission(front):1.;
  vec3 stone=mix(vec3(.236,.244,.258),vec3(.576,.558,.525),fascia)*uDirect*(1.-.74*uNight);
  stone+=vec3(.64,.44,.22)*uNight*fascia*(1.-smoothstep(.05,.42,abs(height+.33)));
  colour=mix(colour,stone,.69*deck*visibility);
  rib*=1.-deck*step(vec2(front),t)*step(.0,front);
  float steel=max(rib.x,rib.y);
  // Three ties span the gap between the ribs. At a shallow angle
  // they disappear into the rim, so fade before the divide.
  if(abs(d.x)>.14){
   vec3 beams=vec3(-12.65,0.,12.65);
   vec3 s=(beams-q.x)/d.x;
   vec3 dh=abs(p.y+s*ray.y-uBridgeArch.y+.118+uBridgeArch.z*beams*beams);
   vec3 metal=(1.-smoothstep(.29,.84+.52*abs(ray.y/d.x),dh))*
              (1.-smoothstep(uBridgeArch.x-.42,uBridgeArch.x,abs(q.y+s*d.y)));
   metal*=step(.0,s)*(1.-smoothstep(98.,206.,s));
   steel=max(steel,.83*max(max(metal.x,metal.y),metal.z)*smoothstep(.14,.41,abs(d.x)));
  }
  vec3 red=mix(vec3(.713,.163,.186)*uDirect,vec3(.836,.223,.176),uNight);
  return mix(colour,red,.85*steel*visibility*smoothstep(.055,.19,abs(d.y)));
 }
 // Project the two eaves and three opposing pairs of posts onto the
 // tangent of the viewing ray. Gaps between the posts still show shore.
 vec3 pavilionReturn(vec3 colour,vec3 p,vec3 ray){
  vec2 centre=uPavilionRoof.xz-p.xz;
  float depth=dot(centre,ray.xz)/max(.001,dot(ray.xz,ray.xz));
  if(depth<=.0||depth>149.||ray.y<=.0)return colour;
  vec2 side=normalize(vec2(ray.z,-ray.x));
  float r=abs(dot(centre,side));
  if(r>5.1)return colour;
  vec2 axis=abs(mat2(uPavilionAxis,-uPavilionAxis.y,uPavilionAxis.x)*side);
  float a=r/max(axis.x,.5*axis.x+.8660254*axis.y);
  float h=p.y+depth*ray.y-uPavilionRoof.y;
  float blur=.058+.0018*depth;
  float eave=uPavilionRoof.w+.12-1.29*max(.0,h-.17);
  float cap=2.67-2.14*max(.0,h-1.90);
  float roof=1.-smoothstep(-blur,blur,max(max(.035-h,h-3.14),a-mix(eave,cap,smoothstep(1.18,1.46,h))));
  vec2 post=axis*vec2(2.88,2.494);
  float gap=min(abs(r-post.x),min(abs(r-.5*post.x-post.y),abs(r-abs(.5*post.x-post.y))));
  float pole=(1.-smoothstep(.057,.206+blur,gap))*(1.-smoothstep(.0,.2,h));
  float floorEdge=(1.-smoothstep(4.65,4.87,a))*(1.-smoothstep(-3.41,-3.14,h));
  float light=1.-smoothstep(.02,.344+blur,min(abs(h-.12),abs(h-1.88)));
  float facets=smoothstep(.29,.53,h)*(1.-smoothstep(1.06,1.32,h))+.61*smoothstep(2.,2.28,h);
  vec3 metal=mix(vec3(.132,.164,.211),vec3(.459,.494,.541),facets)*uDirect*(1.-.66*uNight);
  // Dusk skylight on the eaves and warm spill below the two rims.
  metal=mix(metal,vec3(.174,.226,.337),.65*uNight);
  metal+=vec3(1.24,.93,.61)*uNight*roof*light;
  if(uFogDensity>0.)metal=mix(colour,metal,fogTransmission(depth));
  return mix(colour,metal,.87*max(roof,max(pole,floorEdge))*(1.-smoothstep(94.,149.,depth)));
 }
 // Spread the local contrast of a lamp across adjacent wave slopes.
 // A broad, equally warm patch of sunset contributes no extra energy.
 vec3 waterHighlight(vec3 light,vec3 centre){
  float hot=smoothstep(.22,.63,dot(light,vec3(.48,.43,.09)));
  return max(light-centre,vec3(0.))*hot;
 }
 // Use a gentle horizon gradient when real-time water is disabled or the
 // surface is outside the active profile. No isolated, opaque tree columns.
 vec3 shoreSky(vec3 p,vec3 ray,float chop){
  vec3 sky=skyReturn(ray);
  vec3 coast=mix(vec3(.267,.36,.331),vec3(.077,.097,.159),uNight);
  float slope=max(.0,ray.y/max(.001,length(ray.xz)));
  vec3 base=mix(coast,sky,.18+.82*smoothstep(.006,.129,slope+chop*.014));
  // Mode 2 projects the bridge and pavilion over sky alone. The mirror
  // sampler may be unbound or contain an old shoreline from a higher tier.
  if(uShore.z>1.5||abs(uShore.x-p.y)>.21||slope>.64)return base;
  float azimuth=atan(ray.z,ray.x)*.159154943+chop*.0013;
  vec2 uv=vec2(azimuth,clamp(.625*sqrt(slope),.00391,.49609));
  // Between bank updates every pixel uses just one of the two profiles.
  // The blend is uniform for the entire draw and lasts only 0.2 seconds.
  vec4 band;
  if(uShore.y<=0.||uShore.y>=1.)
   band=texture2D(uMirrorMap,uv+vec2(0.,.5*uShore.y));
  else band=mix(texture2D(uMirrorMap,uv),texture2D(uMirrorMap,uv+vec2(0.,.5)),uShore.y);
  if(band.a==0.)return base;
  vec3 masonry=mix(vec3(.525,.531,.503),vec3(.567,.293,.224),smoothstep(.45,.63,band.b));
  vec3 leaves=leafPalette(vec3(.251,.389,.158),.46);
  vec3 tone=mix(masonry,leaves,band.g)*(.38+1.03*band.r+.111*chop);
  tone=mix(tone*uDirect,tone*vec3(.178,.239,.364),uNight);
  float amount=band.a*(1.-smoothstep(.38,.64,slope));
  return mix(base,tone,.87*amount);
 }
 void main(){
  vec2 g=vP.xz;
  // Swells and capillary ripples travel in different directions. Filter
  // wavelengths by pixel footprint, so the far bank stays still when walking.
  vec2 dir=mat2(.866,.5,-.5,.866)*g;
  vec2 dx=dFdx(dir),dy=dFdy(dir);
  float footprint=length(abs(dx)+abs(dy));
  float fine=1.-smoothstep(.024,.18,footprint);
  float middle=1.-smoothstep(.143,1.36,footprint);
  vec3 bed=texture2D(uGrain,g*vec2(.00018,.00037)).rgb-.5;
  vec2 current=dir+bed.rg*.82;
  vec3 swell=texture2D(uGrain,(current*vec2(.83,1.62)+vec2(.26,-.62)*uTime)/512.).rgb-.5;
  // A distant pixel can cover metres of water. Stop sampling each band
  // once its filter is closed, including its effect on the lamp trails.
  vec2 scale=vec2(3.88,2.31)/512.;
  vec2 rx=dFdx(current)*scale,ry=dFdy(current)*scale;
  vec3 ripple=vec3(0.);
  if(middle>0.)
   ripple=middle*(textureGrad(uGrain,current*scale+vec2(-1.15,.32)*(uTime/512.),rx,ry).rgb-.5);
  vec2 waves=swell.rg*vec2(.65,.87)+ripple.gb*vec2(.89,.48);
  if(footprint<.45){
   float crest=1.-smoothstep(.13,.45,footprint);
   waves.x+=(.151+.11*bed.b)*crest*sin(dot(current,vec2(8.96,3.14))-uTime*2.26+3.12*swell.b);
  }
  if(fine>0.){
   vec2 grain=vec2(.014,.061);
   waves+=fine*.417*(textureGrad(uGrain,dir*grain+vec2(.0009,-.0037)*uTime,dx*grain,dy*grain).gb-.5);
  }
  float shore=1.-texture2D(uAO,mapUV(g)).r;
  float shelter=.94-.48*shore+.21*bed.b;
  // Fog damps both the short surface ripples and the broad swells
  // used to carry a stable image during a step or jump.
  if(uFogDensity>0.&&vCirculating<.5)shelter*=.46;
  waves*=shelter;
  if(uWeather.x>.001&&footprint<.154){
   vec2 strike=rainRing(g*1.21);
   if(uLow<.5)strike+=rainRing(g*1.87+vec2(68.71,3.47))*.63;
   waves+=strike*uWeather.x*(1.-smoothstep(.028,.154,footprint));
  }
  float ice=0.,field=0.,dust=0.,seam=0.;
  vec3 plates=vec3(0.); // Shared by winter sampling and the later ice highlight.
  if(uSeason>2.5&&vCirculating<.5){
   // Anchor the ice to the bank while ripples continue in the channel.
   // Recirculating fountains stay liquid even outside the lake atlas.
   vec2 st=(g+vec2(514.,740.))/vec2(256.,640.);
   plates=texture2D(uGrain,dir*.0027).rgb-.5;
   vec3 grain=texture2D(uGrain,dir*.036).rgb-.5;
   float rim=texture2D(uLakeIce,st).r;
   if(st.x<0.||st.y<0.||st.x>=1.||st.y>=1.)rim=.78;
   field=rim+.37*bed.r+.32*plates.x+.19*grain.z;
   ice=smoothstep(.32,.50,field)*smoothstep(.09,.27,rim)*(1.-uSeasonTurn);
   dust=clamp(.63*plates.g+.44*bed.b+.38*grain.r,-1.,1.);
   if(uFineLight>.5){
    // A thin vein of trapped air where clear plates meet. Average its
    // contrast over a pixel before the banks compress at a low angle.
    float joint=plates.r+.31*bed.g+.068*grain.b;
    float width=.036+fwidth(joint);
    seam=(1.-smoothstep(.0,width,abs(joint)))*(.036/width)*middle;
   }
   waves=mix(waves,plates.yz*.048,ice);
   ripple*=1.-ice;
  }
  // Convert slopes in the wind frame back to the lake's world axes.
  mat2 wind=mat2(.866,-.5,.5,.866);
  vec2 slope=wind*(waves*vec2(.079,.064));
  vec3 n=normalize(vec3(slope.x,1.,slope.y));
  vec3 rayToWater=vP-cameraPosition;
  float rayLength=length(rayToWater);
  vec3 view=rayToWater/max(.0001,rayLength),ref=reflect(view,n);
  // At grazing angles, one step or jump can sweep a reflected window
  // across metres of short ripples. Carry the reflected image on broad
  // swells, retaining the full normal for surface light, rain and ice.
  bool lake=vCirculating<.5&&((uMirrorOn>.002&&uMirrorCapture.w>0.)||uShore.z>.5);
  vec3 imageRay=ref;
  vec2 imageWaves=waves;
  if(lake){
   float grazing=(1.-smoothstep(.17,.52,abs(view.y)))*(1.-ice);
   vec2 broad=texture2D(uGrain,(dir*vec2(.29,.48)+vec2(.13,-.26)*uTime)/512.).rg-.5;
   imageWaves+=grazing*(broad*vec2(.37,.51)*shelter-.85*waves);
   vec2 bendSlope=wind*(imageWaves*vec2(.079,.064));
   imageRay=reflect(view,normalize(vec3(bendSlope.x,1.,bendSlope.y)));
  }
  vec3 flatRay=view*vec3(1.,-1.,1.);
  float cosEye=clamp(dot(n,-view),0.,1.);
  float shadow=directShadow(vP,vec3(0.,1.,0.));
  float amount=0.;
  vec2 t=vec2(.5);
  vec3 wave=vec3(0.);
  float dusk=lake?smoothstep(.04,.46,uNight):0.;
  if(uMirrorOn>.002&&abs(uClip+.04-vP.y)<.2){
   // A wave bends a ray in world space, not in the axes of a moving
   // reflection texture. Project the change through the same lens that
   // captured this map, also on frames between two mirror refreshes.
   vec2 uv=vMirror.xy/max(.001,vMirror.z);
   float roughness=.051+.042*uFineLight+middle*(.105+.099*uFineLight);
   // Project the ray from the new reflected eye to a distant bank.
   // At the water intersection the correction is the eye displacement
   // times (1 - water depth / bank depth), zero beyond that plane.
   vec3 travel=(uMirrorCapture.xyz-cameraPosition)*vec3(1.,-1.,1.);
   float parallax=max(0.,uMirrorCapture.w-vMirror.z)/max(1.,uMirrorCapture.w);
   wave=(imageRay-flatRay)*rayLength*roughness*(1.-.15*dusk*uFineLight);
   vec4 bend=uMirrorMatrix*vec4(wave+travel*parallax,0.);
   vec2 drift=(bend.xy-uv*bend.w)*(.5/max(.001,vMirror.z+bend.w));
   t=uv*.5+.5+clamp(drift,vec2(-.019,-.038),vec2(.019,.038));
   amount=step(.001,vMirror.z)*uMirrorOn*(1.-smoothstep(.462,.499,max(abs(t.x-.5),abs(t.y-.5))));
  }
  vec3 reflected=vec3(0.);
  if(amount>0.){
   // Average sub-texel highlights before finding lamp trails. Bright
   // windows and thin railings otherwise alternate between light and dark
   // when a ripple or a new mirror grid passes under a single lookup.
   if(dusk>0.){
    vec2 r=dusk*vec2(.66,.72)/vec2(textureSize(uMirrorMap,0));
    reflected=.25*(texture2D(uMirrorMap,t+r).rgb+texture2D(uMirrorMap,t-r).rgb+
                   texture2D(uMirrorMap,t+vec2(r.x,-r.y)).rgb+texture2D(uMirrorMap,t+vec2(-r.x,r.y)).rgb);
   }else reflected=texture2D(uMirrorMap,clamp(t,.001,.999)).rgb;
   if((uSeason>2.5||uFineLight>.5)&&uNight>.01&&ice<.91){
    // Small slopes stretch the lights vertically. Integrate two more
    // facets only on open water, reusing the existing reflection texture.
    float spread=mix(.006+.016*abs(ripple.b),.0065+.005*abs(ripple.b),dusk);
    vec2 offset=vec2(.0018*imageWaves.x,spread*(.75+.25*middle));
    vec3 a=texture2D(uMirrorMap,clamp(t+offset,.001,.999)).rgb;
    vec3 b=texture2D(uMirrorMap,clamp(t-offset,.001,.999)).rgb;
    vec3 streak=waterHighlight(a,reflected)+waterHighlight(b,reflected);
    vec3 core=waterHighlight(reflected,.5*(a+b));
    float scatter=(1.-ice)*smoothstep(.01,.4,uNight);
    reflected+=scatter*(.072*(a+b-2.*reflected)+
               (1.-.31*dusk)*(streak*(.26+.22*uNight+.19*ripple.r)+.37*core));
   }
   // The birds use this frame's eye. Bend their image with the same swell
   // as the bank, without the distant facade's parallax correction.
   if(uFlockArea.x>0.){
    vec4 q=uFlockMatrix*vec4(vP+wave,1.);
    vec2 uv=q.xy*(.5/max(.001,q.w))+.5;
    if(q.w>0.&&all(greaterThan(uv,vec2(0.)))&&all(lessThan(uv,uFlockArea))){
     vec4 bird=texture2D(uFlockMap,uv);
     reflected=reflected*(1.-bird.a)+bird.rgb;
    }
   }
  }
  if(amount<.999){
   vec3 silhouette=normalize(mix(flatRay,imageRay,.53));
   vec3 bank=shoreSky(vP,silhouette,imageWaves.x);
   // The compact bank profile contains no depth. Fade it into the mist
   // before adding the bridge and pavilion at their measured distances.
   if(uFogDensity>0.)bank=mix(fogLight(silhouette),bank,.31);
   if(uShore.z>.5&&vCirculating<.5&&abs(uShore.x-vP.y)<.21){
    vec3 ray=mix(flatRay,imageRay,.165+.053*uNight);
    ray.xz+=imageWaves*.012+ripple.gr*.005;
    ray.y+=ripple.b*.009;
    bank=pavilionReturn(bridgeReturn(bank,vP,ray),vP,ray);
   }
   reflected=mix(bank,reflected,amount);
  }
  float sand=clamp(.29+bed.x*.61+.46*shore,0.,1.);
  vec3 back=vPool.rgb+(vec3(.086,.018,-.086)*sand+.048*bed.g+.023*swell.g)*(1.-uNight);
  back*=.71+.31*shadow-.22*shore;
  if(uSeason>2.5&&uNight>.01){
   vec3 cool=mix(vec3(.111,.194,.318),vec3(.033,.072,.141),uNight)*(.72+.28*shadow-.22*shore);
   back=mix(back,cool,smoothstep(.01,.4,uNight)*(1.-uSeasonTurn));
  }
  float edge=1.-cosEye;
  float fres=.154+.67*edge*edge*edge;
  if(uSeason>2.5)fres+=.107*(1.-cosEye)*(1.-uSeasonTurn);
  // Daylight caught in wave crests and the long amber path below a low sun.
  vec3 o=mix(back,reflected*(.966-.163*shore),fres);
  float specular=clamp(dot(ref,uSun),0.,1.);
  float glitter;
  if(uFineLight>.5){
   // Squared angular distance from the reflected sun. Resolved waves
   // catch a narrow bright glint, distant ripples return a softer band.
   float spread=.026+.025*(1.-middle);
   float peak=spread*spread/(spread*spread+2.*(1.-specular));
   float sparkle=peak*(.36+peak*(.39+2.51*middle));
   float visibility=mix(1.,smoothstep(.16,.69,reflected.r),amount);
   glitter=(sparkle*(.53+.47*visibility)+.14*pow(specular,98.))*(1.-.83*uBlueHour);
   o+=vec3(.008,.039,.061)*edge*(1.-ice)*(1.-uNight)*(.5+.5*swell.g);
  }else glitter=(pow(specular,695.)+.155*pow(specular,72.))*(.61+.47*middle);
  // At grazing incidence a long, narrow path of facets catches light
  // towards the sun. Respect the lights and gaps of the reflected bank.
  if(vPool.w>.001&&specular>.65&&ice<1.){
   float across=dot(ref.xz,vec2(uSun.z,-uSun.x));
   vec2 angle=vec2(across,ref.y-uSun.y)*vec2(13.,4.7);
   float path=1./(1.+dot(angle,angle));
   float opening=mix(1.,smoothstep(.21,.7,reflected.r),amount);
   float facets=smoothstep(.04,.4,abs(waves.x+.63*waves.y));
   glitter+=vPool.w*opening*path*path*(.158+.337*facets)*(1.-ice);
  }
  // Both the broad and the resolved glints need direct sun, including
  // the smaller reflection on the surface of the ice.
  glitter*=1.-uWeather.y;
  o+=uDirect*glitter*shadow*(1.-.86*uNight);
  vec3 lamps=pavementLight(vP,.0);
  o+=lamps*(.18+.43*edge+.19*ripple.g);
  if(ice>.001){
   float frost=smoothstep(.41,.97,field+.79*dust);
   vec3 crust=mix(vec3(.224,.412,.548),vec3(.883,.927,.971),frost);
   float margin=1.-smoothstep(.008,.054,abs(field-.48));
   crust+=vec3(.224,.252,.274)*(margin*(.62+.32*plates.g)+seam*(1.-.68*frost));
   crust+=.142*dust+.083*(1.-smoothstep(.43,.54,field));
   vec3 lit=illuminate(crust,n,vP,shadow,.963);
   float gloss=(.184+.553*edge*edge)*(1.-.84*frost)*(1.-.55*seam);
   lit=mix(lit,reflected,gloss)+.207*uDirect*glitter*shadow*(1.-uNight)*(1.-frost);
   lit+=lamps*(.257+.162*frost);
   o=mix(o,lit,ice);
  }
  gl_FragColor=vec4(air(o,vP,rayLength),1.);
 }`);
 for(let s of ponds){
  let poly=s.p.map(p=>new T.Vector2(...p));
  let idx=T.ShapeUtils.triangulateShape(poly,[]).flat();
  let g=flatGeom(s.p.flatMap(([x,z])=>[x,s.y,z]),null,null,null,idx);
  g.setAttribute('circulating',new T.Uint8BufferAttribute(new Uint8Array(s.p.length).fill(s.circulating?1:0),1));
  let water=new T.Mesh(g,shader);streams.add(water);Object.assign(s,bounds(s.p));
  s.area=abs(T.ShapeUtils.area(poly));s.waterIndices=idx;s.outcodes=new Uint8Array(s.p.length)
 }
}
const waterView=new T.Frustum(),waterProjection=mat4();
// All vertices can lie outside different planes even when a triangle
// crosses the whole screen. Clip just these ambiguous triangles, in the
// horizontal plane. Six half-planes can add at most six vertices.
const waterPolygon=new Float64Array(18),waterScratch=new Float64Array(18);
function waterTriangle(s,planes,idx,start,mask){
 let src=waterPolygon,dst=waterScratch,n=6;
 for(let i=0;i<3;i++){
  const p=s.p[idx[start+i]];
  src[2*i]=p[0];src[2*i+1]=p[1]
 }
 for(let k=0;mask;k++,mask>>=1){
  if(!(mask&1))continue;
  const plane=planes[k],normal=plane.normal,offset=normal.y*s.y+plane.constant+.015;
  let x=src[n-2],z=src[n-1],a=normal.x*x+normal.z*z+offset,count=0;
  for(let i=0;i<n;i+=2){
   const u=src[i],v=src[i+1],b=normal.x*u+normal.z*v+offset;
   if((a<0)!==(b<0)){
    const t=a/(a-b);
    dst[count++]=x+(u-x)*t;dst[count++]=z+(v-z)*t
   }
   if(b>=0){dst[count++]=u;dst[count++]=v}
   x=u;z=v;a=b
  }
  if(!count)return false;
  const tmp=src;src=dst;dst=tmp;n=count
 }
 return true
}
// The long river bends around the campus. A point in its bounding box
// can be tens of metres from the water. Most triangles trivially miss
// a common plane. Keep 1.5 cm of slack at all six frustum boundaries.
function waterInView(s,view){
 const planes=view.planes,codes=s.outcodes,idx=s.waterIndices;
 // Test the corner furthest inside each plane before visiting a long
 // shoreline. The four-corner canal pools go straight to the exact test.
 if(s.p.length>8)for(let k=0;k<6;k++){
  const h=planes[k],n=h.normal;
  if(n.x*(n.x>=0?s.r:s.l)+n.y*s.y+n.z*(n.z>=0?s.b:s.t)+h.constant<-.015)return false
 }
 for(let i=0;i<s.p.length;i++){
  const p=s.p[i];let code=0;
  for(let k=0;k<6;k++){
   const h=planes[k],n=h.normal;
   if(n.x*p[0]+n.y*s.y+n.z*p[1]+h.constant<-.015)code|=1<<k
  }
  if(!code)return true;
  codes[i]=code
 }
 for(let i=0;i<idx.length;i+=3){
  const a=codes[idx[i]],b=codes[idx[i+1]],c=codes[idx[i+2]];
  if(!(a&b&c)&&waterTriangle(s,planes,idx,i,a|b|c))return true
 }
 return false
}
// The river's 612 m bounding box also contains streets more than 200 m
// from the nearest bank. Measure its reflection falloff against the real
// outline. One edge inside the full-strength band is enough to stop.
function waterFade(a,p,d2,limit){
 const band=limit*.16;
 if(!a.localRadius&&max(a.w,a.d)>limit){
  const near=(limit-band)**2,ring=a.p;
  let bank=Infinity;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
   bank=min(bank,segD2(p.x,p.z,ring[i],ring[j]));
   if(bank<=near)return 1
  }
  if(!d2&&inPoly(p.x,p.z,ring))return 1;
  d2=bank
 }
 return smooth((limit-sqrt(d2))/band)
}
function mirrorTarget(cam){
 const p=cam.position;
 if(!visualOptions.reflections||indoor||!quality||p.y>=104)return null;
 waterView.setFromProjectionMatrix(waterProjection.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
 const lens=cam.projectionMatrix.elements,zoom=abs(lens[0]*lens[5]);
 let best=null,strength=0,nearest=Infinity;
 for(let a of ponds){
  if(p.y<=a.y)continue;
  const dx=max(0,abs(p.x-a.x)-a.w*.5),dz=max(0,abs(p.z-a.z)-a.d*.5);
  const d2=dx*dx+dz*dz,limit=a.localRadius||165;
  const shared=best?.y===a.y;
  if(d2>=limit*limit||d2>=nearest&&(!shared||strength===1))continue;
  // Gradually fade very small, distant fountains to the sky reflection.
  // Avoid rendering a second campus for just a few pixels of water.
  const dy=p.y-a.y,range2=d2+dy*dy;
  const size=a.area*dy*zoom/max(.0001,range2*sqrt(range2));
  const projected=smooth((size-.00016)/.0011);
  if(projected<=.002||!waterInView(a,waterView))continue;
  const fade=projected*waterFade(a,p,d2,limit);
  if(fade<=.002)continue;
  // The lake and river use one mirror. A distant branch of the river
  // must not attenuate the same map on a nearby part of the lake.
  strength=shared?max(strength,fade):fade;
  if(d2<nearest){best=a;nearest=d2}
 }
 if(best)best.strength=strength;
 return best
}
// Match gradeOf() for the two DEM scales packed by buildSkyline().
function skylineGrade(code){
 return (code-64+4*max(0,code-193))/3
}
// On the light preset, trace the low skyline only when the eye has moved.
// Two 256 x 64 angular profiles share the existing mirror sampler. Their
// contents are material weights, so lighting and seasons can change without
// a rebuild. The profiles cover all bearings, including a turn in place.
const lowWaterline=(()=>{
 const columns=256,rows=64,page=columns*rows*4;
 const state=reg('uShore',V3(-1e4,0,0)).value;
 let texture=null,px=0,py=0,pz=0,level=-1e4,side=0,changed=-1e3;
 // Build the two material ramps in RGBA byte order on first use. Copy
 // whole texels through a native view without assuming host endianness.
 let tones,dx,dz;
 function bearings(width,height){
  dx=new Float64Array(columns);dz=new Float64Array(columns);
  tones=new Uint32Array(513);
  const rgba=new Uint8Array(tones.buffer);
  rgba.set([98,0,0,238]);
  for(let i=0;i<columns;i++){
   const a=(i+.5)*TAU/columns;
   dx[i]=cos(a)*width/2560;dz[i]=-sin(a)*height/2200;
   rgba.set([135+i%37,0,i,238],4*(i+1));
   rgba.set([119+i/7*2,255,0,213],4*(i+257))
  }
 }
 function paint(p,y,out,offset){
  const {data,width,height}=uniforms.uOcc.value.image;
  if(!tones)bearings(width,height);
  const x0=(p.x+1500)*width/2560,z0=(840-p.z)*height/2200;
  const heightAbove=max(.16,p.y-y);
  const band=new Uint32Array(out.buffer,out.byteOffset+offset,columns*rows);
  band.fill(0);
  // March the whole horizon at one range before moving closer. The
  // water intersection is common to all 256 bearings. Once it leaves
  // the last row, no nearer point can contribute from this eye height.
  const k=rows*rows/.64;
  for(let d=262;d>5;d-=d>125?4.19:2.48){
   const scale=k/d,first=round(sqrt(heightAbove*scale));
   if(first>=rows)break;
   for(let i=0;i<columns;i++){
    const x=floor(x0+d*dx[i]),z=floor(z0+d*dz[i]);
    if(x<0||x>=width||z<0||z>=height)continue;
    const index=4*(z*width+x),base=skylineGrade(data[index+3])-y;
    const crown=data[index+1],tree=crown/7,roof=data[index]>5?data[index]/2.7:0;
    if(base<.38&&!tree&&!roof)continue;
    const top=min(rows,round(sqrt((heightAbove+max(0,base+max(roof,tree)))*scale)));
    if(top<=first)continue;
    // Keep the gap under an elevated crown unless a wall fills it.
    const branch=tree?min(top,round(sqrt((heightAbove+max(0,base+tree*.28))*scale))):top;
    const ground=roof?branch:min(branch,round(sqrt((heightAbove+max(0,base))*scale)));
    const solid=tones[roof?data[index+2]+1:0],leaf=tones[crown+257];
    for(let j=first;j<ground;j++)band[j*columns+i]=solid;
    for(let j=branch;j<top;j++)band[j*columns+i]=leaf
   }
  }
 }
 function update(p){
  state.x=-1e4;state.z=0;
  if(indoor||quality||tinyDevice||p.y>=56)return;
  if(visualOptions.conserve){
   // No mirror target, skyline march, texture or upload under sustained
   // load. The two landmark profiles use only their measured sections.
   const bridge=B.rainbow;
   if(visualOptions.lakeOutline&&dist2(p.x,p.z,bridge.x,bridge.z)<260**2)
    state.set(bridge.base,0,2);
   return
  }
  if(!visualOptions.reflections)return;
  let y=-1e4;
  waterView.setFromProjectionMatrix(waterProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  for(const a of ponds){
   if(a.area<640||p.y<=a.y||abs(p.x-a.x)>a.w*.5+93||abs(p.z-a.z)>a.d*.5+93)continue;
   if(waterInView(a,waterView)){y=a.y;break}
  }
  if(y< -1e3)return;
  if(!texture){
   texture=new T.DataTexture(new Uint8Array(2*page),columns,rows*2);
   texture.magFilter=texture.minFilter=T.LinearFilter;texture.wrapS=T.RepeatWrapping;
  }
  const shift=dist2(px,pz,p.x,p.z);
  const reset=level!==y||shift>49||abs(py-p.y)>2.8||elapsed<changed;
  if(reset||shift>4.84||abs(py-p.y)>.57){
   const pixels=texture.image.data;
   side=1-side;paint(p,y,pixels,side*page);
   if(reset)pixels.copyWithin((1-side)*page,side*page,(side+1)*page);
   px=p.x;py=p.y;pz=p.z;level=y;changed=elapsed;
   texture.needsUpdate=true
  }
  state.x=y;state.y=side?smooth((elapsed-changed)*5):1.-smooth((elapsed-changed)*5);
  state.z=abs(y-B.rainbow.base)<.31?1:0;
  setU('uMirrorMap',texture)
 }
 return {update}
})();
// Water samples a subset of the reflection. Clip the horizontal bounds
// before dividing by W, including when a bank passes behind the eye. Use
// every pond at the reflected height, since the camera may move between
// mirror frames. Keep the actual lens, texel density and UVs unchanged.
const mirrorWindow=(()=>{
 const polygon=()=>Array.from({length:7},()=>V3());
 const a=polygon(),b=polygon(),scope=mat4();
 // Shared scratch storage. Keep double precision until the last division,
 // so water just behind the reflected eye cannot lose its wave margin.
 let clipSpace=new Float64Array(0),mask=new Uint8Array(0);
 const lastTransform=mat4(),lastLens=mat4();
 let lastTarget=null,lastSurfaces,lastLevel,lastStreaks,lastW,lastH;
 // A triangle clipped by four half-planes has at most seven corners.
 // Each point stores clip-space X, Y and W (in z).
 function clip(src,n,dst,x,y,w){
  if(!n)return 0;
  let p=src[n-1],u=p.x*x+p.y*y+p.z*w,j=0;
  for(let i=0;i<n;i++){
   const q=src[i],v=q.x*x+q.y*y+q.z*w;
   if((u<0)!==(v<0))dst[j++].lerpVectors(p,q,u/(u-v));
   if(v>=0)dst[j++].copy(q);
   p=q;u=v
  }
  return j
 }
 return function(target,lens,transform,level,surfaces,streaks){
  const m=transform.elements,W=target.width,H=target.height;
  // Shorelines are immutable. With a stationary camera only the
  // reflected content changes. Keep drawing it at the requested rate.
  if(target===lastTarget&&surfaces===lastSurfaces&&level===lastLevel&&streaks===lastStreaks&&
     W===lastW&&H===lastH&&target.scissorTest&&lastTransform.equals(transform)&&lastLens.equals(lens))
   return scope;
  lastTarget=null;
  // Include a ripple even if its undistorted UV falls outside the map.
  // The shader clamps the ray offsets. Only lit water can sample the
  // two additional streaks: allow .008 in X even during heavy rain and
  // .006 + .016 * .5 in Y (ripple.b comes from a centred UNORM texel).
  const ex=streaks?.027:.019,ey=streaks?.052:.038;
  let left=1,right=-1,bottom=1,top=-1;
  for(const s of surfaces){
   if(abs(s.y-level)>.201)continue;
   // The banks curve around the player. The enclosing rectangle can
   // contain the eye even when the nearest water is across the path.
   // Clip the exact triangles already used by the water draw instead.
   const idx=s.waterIndices,points=s.p;
   if(mask.length<points.length){
    mask=new Uint8Array(points.length);clipSpace=new Float64Array(points.length*3)
   }
   // A shoreline vertex belongs to several triangles. Project it once.
   // Only triangles straddling a boundary need polygon clipping.
   for(let i=0;i<points.length;i++){
    const p=points[i],x=p[0],z=p[1],j=3*i;
    const u=clipSpace[j]=m[0]*x+m[4]*s.y+m[8]*z+m[12];
    const v=clipSpace[j+1]=m[1]*x+m[5]*s.y+m[9]*z+m[13];
    const w=clipSpace[j+2]=m[3]*x+m[7]*s.y+m[11]*z+m[15];
    const dx=w*(1+2*ex),dy=w*(1+2*ey);
    mask[i]=(u< -dx?1:0)|(u>dx?2:0)|(v< -dy?4:0)|(v>dy?8:0)
   }
   for(let k=0;k<idx.length;k+=3){
    const u=mask[idx[k]],v=mask[idx[k+1]],w=mask[idx[k+2]];
    if(u&v&w)continue;
    if(!(u|v|w)){
     for(let i=0;i<3;i++){
      const j=3*idx[k+i],depth=clipSpace[j+2];
      if(depth<=.0001){target.scissorTest=false;return lens}
      const x=clipSpace[j]/depth,y=clipSpace[j+1]/depth;
      left=min(left,x);right=max(right,x);bottom=min(bottom,y);top=max(top,y)
     }
     continue
    }
    for(let i=0;i<3;i++)a[i].fromArray(clipSpace,3*idx[k+i]);
    let n=clip(a,3,b, 1,0,1+2*ex);
    n=clip(b,n,a,-1,0,1+2*ex);
    n=clip(a,n,b,0, 1,1+2*ey);
    n=clip(b,n,a,0,-1,1+2*ey);
    for(let i=0;i<n;i++){
     const q=a[i];
     if(q.z<=.0001){target.scissorTest=false;return lens}
     const x=q.x/q.z,y=q.y/q.z;
     left=min(left,x);right=max(right,x);bottom=min(bottom,y);top=max(top,y)
    }
   }
  }
  // Leave two texels for filtering and rounding at the scissor edges.
  const x=max(0,floor(W*(.5+.5*left-ex))-2),y=max(0,floor(H*(.5+.5*bottom-ey))-2);
  const w=min(W,Math.ceil(W*(.5+.5*right+ex))+2)-x,h=min(H,Math.ceil(H*(.5+.5*top+ey))+2)-y;
  target.scissorTest=w>0&&h>0&&(w<W||h<H);
  if(!target.scissorTest)return lens;
  target.scissor.set(x,y,w,h);
  lastTarget=target;lastSurfaces=surfaces;lastLevel=level;lastStreaks=streaks;
  lastW=W;lastH=H;lastTransform.copy(transform);lastLens.copy(lens);
  // The tighter frustum is only for selecting static batches. Three still
  // projects onto the full target, including for the staged first frame.
  return scope.set(W/w,0,0,(W-w-2*x)/w,0,H/h,0,(H-h-2*y)/h,0,0,1,0,0,0,0,1).multiply(lens)
 }
})();
const mirrorDirection=V3(),mirrorUp=V3();
let mirrorStreaks=false,mirrorLead=0;
const mirrorEye=new T.Quaternion();
function reflectEye(out,eye,level){
 const p=eye.position;
 out.copy(eye);out.position.set(p.x,2*level-p.y,p.z);
 const direction=eye.getWorldDirection(mirrorDirection);direction.y*=-1;
 const up=mirrorUp.set(0,1,0).applyQuaternion(eye.quaternion);up.y*=-1;
 out.up.copy(up);out.lookAt(direction.add(out.position));out.updateMatrixWorld()
}
// The shore is expensive to redraw. Isolate the swimming birds in a small
// transparent crop so their silhouettes follow the same poses as the main
// pass, even on frames which reuse the previous shore image.
const waterfowlMirror=(()=>{
 let surface,flocks,wakes,layer,target,lastTime;
 const depth={value:null},eye=new T.PerspectiveCamera(),oldColour=new T.Color();
 const box=new T.Box3(),crop=mat4(),last=mat4(),projection=mat4(),view=new T.Frustum();
 function attach(y,groups,foam){
  if(!renderer.capabilities?.isWebGL2)return;
  surface=y;flocks=groups;wakes=foam;
  // A non-owning draw list. Keep the original parents, instance matrices,
  // head poses, LOD ranges and current lights, without any geometry copies.
  layer=new T.Scene();layer.matrixAutoUpdate=false;
  layer.children.push(hemi,sunLamp,...groups.map(g=>g.mesh))
 }
 function clip(shader){
  if(!renderer.capabilities?.isWebGL2)return;
  // Test the bird against the actual saved mirror depth, including the red
  // bridge, reeds and pavilion. The two captures can use different eyes.
  shader.uniforms.uBankDepth=depth;
  shader.uniforms.uMirrorMatrix=uniforms.uMirrorMatrix;
  shader.fragmentShader='uniform sampler2D uBankDepth; uniform mat4 uMirrorMatrix;\n'+shader.fragmentShader
   .replace('#include <clipping_planes_fragment>',`
    #include <clipping_planes_fragment>
    if(uReflection>.5){
     vec4 h=uMirrorMatrix*vec4(waterPosition,1.);
     vec3 bank=h.xyz*(.5/max(.001,h.w))+.5;
     if(bank.z>texture2D(uBankDepth,bank.xy).r+.000001)discard;
    }
   `)
 }
 function reset(lost=false){
  if(!lost)target?.dispose();
  lastTime=undefined;target=depth.value=null;
  setU('uFlockMap',null);uniforms.uFlockArea.value.set(0,0)
 }
 function include(visible){
  if(!layer)return;
  // Foam is already blended on the water. Reflecting it again would leave
  // a second, frozen trail in the slow map.
  flocks[0].mesh.material.visible=wakes.material.visible=visible
 }
 function active(level){return !!layer&&abs(surface-level)<.2}
 function draw(water,fresh){
  if(!layer)return;
  const area=uniforms.uFlockArea.value;
  if(!water||!active(water.y)||!wakes.visible){area.set(0,0);return}
  reflectEye(eye,camera,water.y);
  projection.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);
  if(!fresh&&lastTime===elapsed&&area.x&&last.equals(projection))return;
  view.setFromProjectionMatrix(projection);
  let left=1,bottom=1,right=-1,top=-1;
  // Use each swimmer's above-water envelope. A single sphere around a
  // whole family wastes most of the vertical detail on a long lens.
  for(const {mesh,radius:r} of flocks){
   if(!mesh.visible||!view.intersectsSphere(mesh.boundingSphere))continue;
   const a=mesh.instanceMatrix.array;
   for(let k=12;k<a.length;k+=16){
    box.min.set(a[k]-r,surface-.004,a[k+2]-r);
    box.max.set(a[k]+r,a[k+1]+r,a[k+2]+r);
    if(!view.intersectsBox(box))continue;
    // A box crossing the near plane cannot be projected by its corners.
    if(box.intersectsPlane(view.planes[5])){left=bottom=-1;right=top=1;break}
    box.applyMatrix4(projection);
    left=min(left,box.min.x);right=max(right,box.max.x);
    bottom=min(bottom,box.min.y);top=max(top,box.max.y)
   }
  }
  if(right<=left||top<=bottom){area.set(0,0);return}
  if(!target){
   const fine=quality===2&&!thinDevice&&!visualOptions.conserve;
   // Reuse the desktop antialiasing preference for thin beaks and eye
   // highlights. A handheld or balanced view keeps a single sample.
   const samples=fine?mirrorBuffer.samples:0;
   target=new T.WebGLRenderTarget(fine?772:452,fine?260:148,{colorSpace:T.SRGBColorSpace,samples});
   target.scissorTest=true
  }
  // Snap to a stable texel grid as the flock swims. Only clear the active
  // area, retaining two texels on each side for bilinear filtering.
  const W=target.width,H=target.height;
  let w=2*mirrorBuffer.width,h=2*mirrorBuffer.height;
  left=max(-1,left);bottom=max(-1,bottom);right=min(1,right);top=min(1,top);
  while(w*(right-left)>(W-4)*2)w*=.5;
  while(h*(top-bottom)>(H-4)*2)h*=.5;
  w=max(w,W-4);h=max(h,H-4);
  const x=floor((1+left)*w*.5)-2,y=floor((1+bottom)*h*.5)-2;
  const sw=min(W,Math.ceil((1+right)*w*.5)+2-x),sh=min(H,Math.ceil((1+top)*h*.5)+2-y);
  target.scissor.set(0,0,sw,sh);
  crop.set(w/W,0,0,(w-W-2*x)/W,0,h/H,0,(h-H-2*y)/H,0,0,1,0,0,0,0,1);
  eye.projectionMatrix.premultiply(crop);eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
  uniforms.uFlockMatrix.value.multiplyMatrices(crop,projection);
  layer.fog=scene.fog;depth.value=mirrorBuffer.depthTexture;
  const alpha=renderer.getClearAlpha();renderer.getClearColor(oldColour);
  try{
   setU('uReflection',1);renderer.setClearColor(0,0);renderer.setRenderTarget(target);
   renderer.render(layer,eye);
   // Only the shore depth will be sampled on later frames.
   releaseViewDepth?.(target);
   setU('uFlockMap',target.texture);area.set((sw-.5)/W,(sh-.5)/H);
   lastTime=elapsed;last.copy(projection)
  }finally{
   renderer.setRenderTarget(null);renderer.setClearColor(oldColour,alpha);
   setU('uReflection',0);depth.value=null
  }
 }
 return {attach,clip,include,active,draw,reset,get enabled(){return !!layer}}
})();
function aimMirror(eye,level,align=false,range=0){
 const p=eye.position,previous=mirrorCam.projectionMatrix.elements;
 const capture=uniforms.uMirrorCapture.value;
 const lastX=previous[8],lastY=previous[9];
 reflectEye(mirrorCam,eye,level);
 const m=mirrorCam.projectionMatrix.elements;
 // Reserve a guard band so a turn or the initial walk-lens zoom does not
 // expose the fallback sky at the edge between reflection captures.
 if(range){m[0]/=1.10;m[5]/=1.13}
 // During a turn a distant window can be only two mirror texels wide.
 // Move the central ray by whole texels in the previous map's basis.
 // The same off-axis projection is used for drawing and water lookup,
 // so no geometry moves and the adjustment never exceeds half a texel.
 if(align){
  const old=uniforms.uMirrorMatrix.value.elements,d=mirrorCam.matrixWorld.elements;
  // Track a point on the same optical plane as the shader. The reflected
  // eye moves down when the player jumps up. A direction at infinity only
  // compensates turns, leaving subpixel jumps during vertical movement.
  const inv=range&&range===capture.w?1/range:0;
  const dx=(p.x-capture.x)*inv-d[8],dy=(capture.y-p.y)*inv-d[9],dz=(p.z-capture.z)*inv-d[10];
  const w=old[3]*dx+old[7]*dy+old[11]*dz;
  // Reset after turns larger than about 11 degrees per capture.
  if(w>.98)for(let i=0;i<2;i++){
   const pixels=i?mirrorBuffer.height:mirrorBuffer.width;
   const prior=(old[i]*dx+old[i+4]*dy+old[i+8]*dz)/w;
   const drift=(prior+m[i+8])*.5*pixels;
   const next=m[i+8]+(round(drift)-drift)*2/pixels;
   // Avoid invalidating a stationary culling cache through round-off.
   const last=i?lastY:lastX;
   m[i+8]=abs(next-last)<1e-12?last:next
  }
 }
 // The reflected eye is under water. No point above the water clip can
 // lie nearer than the vertical separation divided by the longest corner
 // ray. Use that empty space for more depth precision across the lake.
 // Preserve the exact lateral projection, including an off-centre lens.
 const length=hypot(1,(1+abs(m[8]))/m[0],(1+abs(m[9]))/m[5]);
 const near=min(4,(p.y-level-.06)/length);
 if(near>mirrorCam.near){
  const far=mirrorCam.far;
  mirrorCam.near=near;
  m[10]=-(far+near)/(far-near);m[14]=-2*far*near/(far-near);
 }
 capture.set(p.x,p.y,p.z,range);
 if(align||range||near>eye.near)mirrorCam.projectionMatrixInverse.copy(mirrorCam.projectionMatrix).invert()
}
function updateReflections(force=false,water=mirrorTarget(camera)){
 const fresh=captureReflections(force,water);
 waterfowlMirror.draw(water,fresh);
 return fresh
}
function captureReflections(force,water){
 const p=camera.position;
 lowWaterline.update(p);
 if(!water){setU('uMirrorOn',0);mirrorTime=-100;return}
 const level=water.y;
 setU('uMirrorOn',water.strength);
 // A portrait phone sees a narrow horizontal slice. Keep the full vertical
 // resolution for ripples and lights, without shading a landscape-width map.
 // The moving ducks have a separate, frame-synchronous target. Reduce
 // only the slower background pass on phones. Keep the normal photo lens.
 const mobile=visualOptions.phoneView;
 const mw=quality===2?(mobile?768:960):thinDevice&&camera.aspect<1?384:mobile?512:640;
 const mh=quality===2?(mobile?480:600):mobile?320:384;
 const interval=max(quality===2?1/30:1/15,1/(visualOptions.reflectionLimit||30));
 const age=elapsed-mirrorTime;
 const continuous=!force&&age>=0&&reflectionLevel===level&&mirrorBuffer?.width===mw&&
  mirrorBuffer.height===mh&&mirrorCam.aspect===camera.aspect;
 // A preset or time change can enable lamp streaks between captures.
 // Never read the wider offsets from a previous, daylight-only window.
 const streaks=(season===3||quality===2)&&night>.0099;
 let lead=0;
 if(continuous&&(!streaks||mirrorStreaks)){
  // At 60 Hz two frames often measure 33.3 ms, just short of 1/30 s.
  // Allow the frame clock's rounding slack, but repay any early capture
  // on the next interval so it cannot accumulate beyond the chosen rate.
  lead=max(0,interval+mirrorLead-age);
  if(lead>.0008)return;
  // Shorelines, buildings and the red bridge stay registered while we
  // stand still. Ripples and highlights animate in the main pass. Update
  // moving silhouettes at least every 80 ms unless the player chose less.
  const eye=mirrorCam.position;
  if(age+1e-5<.08&&p.x===eye.x&&p.z===eye.z&&2*level-p.y===eye.y&&
     mirrorEye.equals(camera.quaternion)&&mirrorCam.fov===camera.fov&&mirrorCam.zoom===camera.zoom)return
 }
 // Beyond a short stride, parallax can exceed the correction. A zoom or pause
 // also starts a fresh grid without changing the mirror refresh rate.
 const q=mirrorCam.position;
 const align=continuous&&age<.25&&mirrorCam.fov===camera.fov&&mirrorCam.zoom===camera.zoom&&
  (p.x-q.x)**2+(p.y+q.y-2*level)**2+(p.z-q.z)**2<.38**2;
 mirrorTime=elapsed;mirrorLead=lead;reflectionLevel=level;
 if(!mirrorBuffer){
  // Resolve the coverage of far rails and narrow lights in the mirror
  // itself. Respect disabled AA and keep the single-sample phone path.
  const samples=!thinDevice&&smoothEdges&&renderer.capabilities.maxSamples>=4?4:0;
  const depthTexture=waterfowlMirror.enabled?new T.DepthTexture(mw,mh,T.UnsignedIntType):null;
  mirrorBuffer=new T.WebGLRenderTarget(mw,mh,{colorSpace:T.SRGBColorSpace,samples,depthTexture})
 }
 else if(mirrorBuffer.width!==mw||mirrorBuffer.height!==mh)mirrorBuffer.setSize(mw,mh);
 // The lake spans about 170 m. Focus between the red bridge and the
 // opposite facade. Small pools use the original surface projection.
 const range=water.area>=640&&!water.circulating?min(110,.65*max(water.w,water.d)):0;
 aimMirror(camera,level,align,range);
 uniforms.uMirrorMatrix.value.multiplyMatrices(mirrorCam.projectionMatrix,mirrorCam.matrixWorldInverse);
 const scope=mirrorWindow(mirrorBuffer,mirrorCam.projectionMatrix,uniforms.uMirrorMatrix.value,level,ponds,streaks);
 mirrorStreaks=streaks;mirrorEye.copy(camera.quaternion);
 streams.visible=false;setU('uReflection',1);setU('uClip',level-.04);
 let vis=floating.visible;floating.visible=false;
 fitVisibleFrame(p,true);sky.position.copy(mirrorCam.position);
 waterfowlMirror.include(false);
 try{
  renderer.setRenderTarget(mirrorBuffer);campusSight.draw(mirrorCam,scope);
  if(!waterfowlMirror.active(level))releaseViewDepth?.(mirrorBuffer);
  setU('uMirrorMap',mirrorBuffer.texture)
 }finally{
  waterfowlMirror.include(true);
  renderer.setRenderTarget(null);setU('uReflection',0);streams.visible=true;floating.visible=vis
 }
 return true;
}
function resize(force=false){
 const w=max(1,innerWidth),h=max(1,screenCanvas.clientHeight||innerHeight);
 // A little more sampling for lettering, branches and oblique edges on
 // dense touch screens. One adaptive downshift returns to ~1 CSS pixel.
 // Keep the economy preset, recovery path and existing area ceilings.
 const extra=coarseScreen&&!tinyDevice&&textureTier>0&&!visualOptions.conserve&&
  (visualOptions.shadows||visualOptions.reflections||visualOptions.meadows);
 let dpr=min(devicePixelRatio,quality===0?(extra?1.125:1):quality===2?2:1.42);
 let px=quality===0?984000:quality===1?2230000:4790000;
 const hardLimit=tinyDevice?1430000:thinDevice?3420000:6200000;
 dpr=clamp(min(dpr,sqrt(px/(w*h)))*renderScale,.18,min(maxTex/max(w,h),sqrt(hardLimit/(w*h))));
 // Three's setPixelRatio calls setSize again. Only resize when the backing
 // store actually changes. This also avoids clearing a paused frame.
 if(renderer.setDrawingBufferSize&&renderer.getPixelRatio){
  if(force||screenCanvas.width!==floor(w*dpr)||screenCanvas.height!==floor(h*dpr)||renderer.getPixelRatio()!==dpr)
   renderer.setDrawingBufferSize(w,h,dpr)
 }else{renderer.setPixelRatio(dpr);renderer.setSize(w,h,false)}
 camera.aspect=w/h;camera.updateProjectionMatrix();setU('uLevel',h*dpr);setU('uLow',quality===0?1:0)
}
function gaze(x,y,z,tx,ty,tz,fov=60){
 camera.position.set(x,y,z);camera.up.set(0,1,0);camera.lookAt(tx,ty,tz);
 if(abs(camera.fov-fov)>.001){camera.fov=fov;camera.updateProjectionMatrix()}camera.updateMatrixWorld()
}
// Distance along the optical axis, including when a subject is off centre.
function portraitFocus(x,y,z,amount){
 const m=camera.matrixWorldInverse.elements;
 const distance=-(m[2]*x+m[6]*y+m[10]*z+m[14]);
 return {distance,amount}
}
// Transparent batches (water jets, spray, facade lights) add light on
// top of an already fogged background. Use the actors' FogExp2 falloff
// once per batch so those lights do not shine through a hidden building.
function fogVisibility(distanceSquared){
 const density=uniforms.uFogDensity.value;
 return exp(-density*density*distanceSquared)
}
// Hold the near plane through head bob, jumps and landings. A long lens
// covers less foreground, and can spend a few more centimetres on distant
// detail. Keep the normal walking, bike and passenger view unchanged.
function outdoorNearPlane(p){
 const bike=typeof walker!=='undefined'&&walker.bike;
 const close=bike ? .18 : .18+.073*smooth((44-camera.fov)/10);
 const lift=p.y-terrain(p.x,p.z);
 if(lift<=16.)return close;
 // Above the trees, roofs and slender mullions hundreds of metres away
 // otherwise quantise to the same depth. Keep the camera clear of nearby
 // walls, even at the widest framing, and protect third-person flight.
 const m=camera.projectionMatrix.elements,corner=hypot(1,1/m[0],1/m[5]);
 const third=typeof walker!=='undefined'&&walker.third;
 const limit=third ? .49 : min(1.9,6/corner);
 let room=smooth((lift-16.)/43.);
 function clearance(box,top){
  if(!Number.isFinite(top)||top<p.y-10)return;
  const edge=max(box.l-p.x,p.x-box.r,box.t-p.z,p.z-box.b,p.y-top);
  if(Number.isFinite(edge))room=min(room,smooth((edge-.9)/9.1));
 }
 // The four corners cover the whole 20 m square in the 24 m grid.
 // Full clearance is reached before any candidate can leave the set.
 for(let i=0;i<4;i++){
  for(const b of objects.at(p.x+(i&1?10:-10),p.z+(i&2?10:-10))){
   clearance(b,b.roof);
   if(b.canopy)clearance(b.canopy,b.canopy.h);
   if(!room)return close;
  }
 }
 return mix(close,limit,room)
}
function prepareCampusView(dt,opts){
 let p=camera.position;
 // A wide view at walking distance needs fewer offscreen samples.
 // Use the requested quality for the film and the full photo session.
 visualOptions.phoneView=visualOptions.phoneBudget&&!opts.ride&&
  !(typeof mode!=='undefined'&&(mode?.kind==='camera'||mode?.kind==='wed'));
 // Preserve space for the dashboard and close indoor interactions. Outside,
 // an 18 cm normal near plane gives four times the former depth precision at
 // the far end of a street. Avoid continuously varying it with head bob.
 // The dorm has a short, enclosed sightline. Its aisle and chair views
 // leave enough space to nearly double precision at the far row of desks.
 const near=opts.ride?.08:indoor==='dorm'?.125:indoor?.065:outdoorNearPlane(p);
 if(camera.near!==near){camera.near=near;camera.updateProjectionMatrix()}
 // The street preview can switch season without changing the time.
 if(uniforms.uSeason.value!==season)setLighting(period,sunSlot);
 if(lightingIndoor!==indoor)lightChanges();
 campusWeather.update(activeScene==='ride'?0:dt);
 // An automatic change can reach winter during this very frame.
 if(season===3&&!indoor&&!winterField.value&&B.winterShore)winterField.value=winterIce(B.winterShore);
 setU('uFineLight',quality===2&&!tinyDevice&&!visualOptions.conserve?1:0);
 cloudDrift(campusWeather.skySeconds());
 porchLights.update(p);
 setU('uTime',elapsed);setU('uSeason',season);
 if(!indoor)detailPlan(p);
 // Match the pavement shader's threshold. A trace of dawn at arrival
 // should not bake the whole campus light atlas on the first sunny frame.
 if(!indoor&&night>=.01)bakeStreetLight();
 // The player pass may already have resolved the water surface before
 // scheduling out-of-view actors. A null result is a known dry view.
 camera.updateMatrixWorld();
 const ctx={camera,night,season,climate:campusWeather,rain:uniforms.uWeather.value.x,
  seasonTurn:uniforms.uSeasonTurn.value,
  visibility:uniforms.uFogDensity.value?fogVisibility:null,
  x:p.x,z:p.z,h:p.y,indoor,...opts,
  mirrorWater:opts.mirrorWater===undefined?mirrorTarget(camera):opts.mirrorWater};
 for(let t of ticks)t(elapsed,dt,ctx);
 floating.visible=driftVisible(p);
 sky.visible=!indoor;
 if(meadow)meadow.mesh.visible=false;
 hedgeTips.hide();
 fitVisibleFrame(p);return ctx
}
function actualRender(dt=.016,force=false,opts={}){
 if(typeof firstFrame!=='undefined'&&firstFrame.take(dt,opts))return;
 const ctx=prepareCampusView(dt,opts);
 if(!ctx)return;
 const p=camera.position;
 refreshShadow(p,force);
 if(!indoor&&updateReflections(force,ctx.mirrorWater))fitVisibleFrame(p);
 updateMeadow(p);hedgeTips.update(p);
 if(indoor==='dorm')rooms.dorm?.reflect?.(force,opts.mirrorOnly);
 sky.position.copy(p);campusSight.draw();
 const keepDepth=quality===2&&visualOptions.shadows;
 if(!keepDepth)releaseViewDepth?.();
 if(typeof campusLens!=='undefined')campusLens.draw(opts.focus,opts.shutter,opts.shutter!=null&&opts.ride?ride?.root:null);
 if(keepDepth)releaseViewDepth?.();
 if(typeof firstFrame!=='undefined')firstFrame.submitted()
}
let wedding,rooms,cats,avatars,ride,campusBus;
let catSpots=[],guards=[];
let finished=false;
async function initWorld(progress=async()=>{}){
 const start=performance.now(),cloudLayer=prepareSky();
 let lastYield=start;
 // Long modelling passes share the main thread with the letter and wardrobe.
 // Yield at a frame boundary when the current slice has taken its budget.
 async function checkpoint(f,msg){
  if(performance.now()-lastYield<18)return;
  await progress(f,msg);lastYield=performance.now()
 }
 const phase=(a,b,name)=>part=>checkpoint(mix(a,b,part),name);
 resize();setLighting(0);camera.rotation.order='YXZ';
 await progress(.05,'铺开凌水地图');
 if(typeof firstFrame!=='undefined')firstFrame.warm(false);
 fitStreetGrades();
 if(typeof adjustXishanTerrain==='function')adjustXishanTerrain();
 if(typeof adjustWestTerrain==='function')adjustWestTerrain();
 indexCampusRoads();await checkpoint(.074,'梳理道路与坡度');
 const work=[buildMainCourt,buildTeaching,buildExtra,buildLibraries,buildSports,buildXishan,buildLake];
 for(let [i,fn] of work.entries()){
  const a=.074+.078*i/work.length,b=.074+.078*(i+1)/work.length;
  await fn(B,phase(a,b,'搭建校园地标'));await checkpoint(b,'搭建校园地标')
 }
 wedding=await buildWedding(B,phase(.152,.169,'在南门摆好花束'));await checkpoint(.169,'在南门摆好花束');
 if(typeof buildDorms==='function')window._dorms=await buildDorms(B,phase(.169,.184,'走过西山生活区'));
 await checkpoint(.184,'走过西山生活区');
 if(typeof buildWest==='function')buildWest(B);
 await checkpoint(.191,'走过西山生活区');
 if(typeof buildShops==='function')buildShops(B);
 await checkpoint(.201,'走过西山生活区');
 rooms=await buildRooms(B,phase(.201,.222,'给教室摆好桌椅'));await checkpoint(.222,'给教室摆好桌椅');
 if(typeof buildDormRoom==='function')rooms.dorm=buildDormRoom(B);
 await progress(.23,'给教室摆好桌椅');
 if(typeof buildCourts==='function')await buildCourts(B,phase(.23,.232,'穿过教学区'));
 await checkpoint(.232,'穿过教学区');
 if(typeof buildTraining==='function')await buildTraining(B,phase(.232,.234,'穿过教学区'));
 await checkpoint(.234,'穿过教学区');
 if(typeof buildShilin==='function')await buildShilin(B,phase(.234,.236,'穿过教学区'));
 await checkpoint(.236,'穿过教学区');
 if(typeof buildQuadrangle==='function')buildQuadrangle(B);
 await checkpoint(.241,'穿过教学区');
 await genericCampus(B,phase(.241,.253,'连接校园街区'));await checkpoint(.253,'连接校园街区');
 if(typeof buildAcademic==='function')await buildAcademic(B,phase(.253,.264,'穿过教学区'));
 await checkpoint(.264,'穿过南门');
 if(typeof buildSouthRoad==='function')await buildSouthRoad(B,phase(.264,.276,'穿过南门'));
 await checkpoint(.276,'穿过南门');
 if(typeof buildShuyang==='function')await buildShuyang(B,phase(.276,.285,'沿着书阳路'));
 await checkpoint(.285,'沿着书阳路');
 if(typeof buildTerraces==='function')await buildTerraces(B,phase(.285,.294,'走过西山生活区'));
 await checkpoint(.294,'走过西山生活区');
 if(typeof streetScene==='function')await streetScene(B,phase(.294,.304,'穿过北山'));
 await checkpoint(.304,'穿过北山');
 if(typeof buildEast==='function')buildEast(B);
 await checkpoint(.312,'沿着书阳路');
 if(typeof buildAvenue==='function')await buildAvenue(B,phase(.312,.34,'铺设校道与广场'));
 await progress(.34,'铺设校道与广场');
 await createLand(phase(.34,.375,'整理步道'));await checkpoint(.375,'整理步道');
 if(typeof buildMobility==='function')await buildMobility(B,phase(.375,.413,'摆好停放的自行车'));
 await checkpoint(.413,'摆好停放的自行车');
 if(typeof buildCampusBus==='function')campusBus=buildCampusBus(B);
 await checkpoint(.42,'接上校车线路');
 await roadProps(phase(.42,.451,'在校道旁栽树'));await checkpoint(.451,'在校道旁栽树');
 if(typeof campusDetails==='function')campusDetails(B);
 B.placeBlueBikes?.();
 await progress(.48,'让树木沿路生长');
 const paintedSigns=warmSigns();
 await createGroves(phase(.48,.59,'让树木沿路生长'));
 buildSkyline();await checkpoint(.616,'勾勒远山');
 await createRelief(phase(.616,.675,'平整桥头与台阶'));buildWater();
 if(typeof firstFrame!=='undefined')firstFrame.warm(true);
 await progress(.68,'点亮路灯和楼宇');
 await commitGeometry(phase(.68,.753,'安装门窗与栏杆'));
 await drawSigns(phase(.753,.811,'挂起校园铭牌'),paintedSigns);
 await campusSight.prepare(phase(.811,.818,'核对街景视线'),assemblyBoxes);
 assemblyBoxes=undefined;
 createGlows();driftingLeaves();
 await progress(.82,'等猫咪伸个懒腰');
 buildLife(B);buildSongbirds(B);await checkpoint(.835,'等校车靠站');
 ride=await buildRide(B,phase(.835,.875,'等校车靠站'));await checkpoint(.875,'等校车靠站');
 if(typeof makeCats==='function')catSpots=makeCats();
 else catSpots=[{x:3,z:52,kind:0,name:'小满',shy:false}];
 cats=buildCats(B,catSpots);await checkpoint(.893,'等猫咪伸个懒腰');
 avatars=buildAvatars(B);
 if(typeof buildGuards==='function')guards=buildGuards(B);
 await cloudLayer;
 await progress(.95,'准备第一束阳光');
 console.info('CAMPUS BUILT',JSON.stringify({...shapeStats,time:round(performance.now()-start),trees:treeList.length,portals:interacts.length,signs:signs.length,mesh:savedMeshes.length,stairs:walkable.items.length,obstacles:solids.items.length}));
 finished=true;
}

