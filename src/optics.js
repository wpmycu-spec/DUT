// The campus shaders emit display colours. Work on the resolved image, before
// the DOM overlays. Fine mode can also use the original camera's depth and
// sun map. No second view of the campus or off-screen MSAA scene is needed.
const campusLens=(()=>{
 const supported=!!(renderer.capabilities.isWebGL2&&renderer.copyFramebufferToTexture&&T.FramebufferTexture);
 const origin=new T.Vector2(),sunRay=V3();
 const lampLimit=6;
 const zero=new Float32Array(4);
 let state=null,unavailable=false,depthUnavailable=false,separateColour=false;
 const vertex=`
  precision highp float;
  in vec3 position;
  out vec2 v;
  uniform sampler2D relief;
  uniform vec4 frustum,sunEdge;
  uniform vec2 diffusion;
  flat out vec4 optics;
  void main(){
   v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);
   // The depth pass measured the unobstructed disc once for this view.
   // Read it per vertex, before either blur or the full-resolution finish.
   // No directional glare on a bright roof when the sun is behind it.
   float visible=.0;
   if(frustum.z>.0&&sunEdge.w>.001)
    visible=texelFetch(relief,ivec2(0),0).a;
   float shaft=diffusion.y*visible;
   float total=diffusion.x+shaft;
   optics=vec4(total,shaft/total,total/diffusion.x,visible*sunEdge.w);
  }
 `;
 // The first triangle covers the view. The following quads contribute
 // to alpha only, in the same draw. Project a conservative bound for
 // each lamp so shaded paths far from it do no integration at all.
 const fieldVertex=`
  precision highp float;
  in vec3 position;
  out vec2 v;
  flat out vec4 pool;
  flat out vec2 weight;
  uniform mat3 toWorld;
  uniform vec4 frustum;
  uniform vec4 lamp[${lampLimit}];
  uniform vec2 strength[${lampLimit}];
  void main(){
   vec2 ndc=position.xy;
   pool=vec4(0.);weight=vec2(0.);
   if(position.z>.5){
    int i=int(position.z)-1;
    pool=lamp[i];weight=strength[i];
    mat3 view=transpose(toWorld);
    vec3 centre=view*(pool.xyz*vec3(1.,2.,1.))*pool.w;
    vec3 up=view[1];
    // Tangent planes through the eye satisfy
    // (x+s*z)^2 = 1+s^2+3*(up.x+s*up.z)^2, likewise for y.
    // The two slopes bound the projection. Pad for rounding at half size.
    float a=centre.z*centre.z-1.-3.*up.z*up.z;
    if(a>0.&&centre.z<0.){
     vec2 b=3.*up.xy*up.z-centre.xy*centre.z;
     vec2 c=centre.xy*centre.xy-1.-3.*up.xy*up.xy;
     vec2 span=sqrt(max(vec2(0.),b*b-a*c));
     ndc=clamp((b+ndc*span*1.012)/(a*frustum.xy),-1.,1.);
    }
   }
   v=ndc*.5+.5;gl_Position=vec4(ndc,0.,1.);
  }
 `;
 const base=`
  precision highp float;
  in vec2 v;
  out vec4 pixel;
  uniform sampler2D source;
  uniform vec2 stepUV;
  uniform vec3 mood;
  uniform vec4 sunEdge;
  uniform float fine;
  uniform int lampCount;
  uniform highp sampler2D depths;
  uniform vec4 frustum;
  float distanceAt(vec2 uv){
   return frustum.z/max(.000001,frustum.w-texture(depths,uv).x);
  }
 `;
 // Short-range ambient occlusion and inscattering. Reconstruct metres from
 // the actual projection, including the short near plane inside the car.
 // At silhouettes take the derivative on the continuous side of each axis.
 const contact=base+`
  uniform highp sampler2D shade,priorShade;
  uniform mat4 eyeToSun,eyeToPriorSun;
  uniform float history;
  uniform vec2 fieldScale;
  uniform vec4 toLight;
  uniform mat3 toWorld;
  flat in vec4 pool;
  flat in vec2 weight;
  vec3 direction(vec2 uv){return vec3((uv*2.-1.)*frustum.xy,-1.);}
  vec3 point(vec2 uv){return direction(uv)*distanceAt(uv);}
  vec3 tangent(vec3 p,vec2 q,vec2 h){
   vec3 a=point(q+h)-p,b=p-point(q-h);
   return abs(a.z)<abs(b.z)?a:b;
  }
  float shelter(vec3 p,vec2 q,vec2 px,float seed){
   float z=-p.z;
   if(z>98.)return 0.;
   vec3 dx=tangent(p,q,vec2(px.x,0.)),dy=tangent(p,q,vec2(0.,px.y));
   vec3 norm=cross(dx,dy);
   norm*=inversesqrt(max(1.e-21,dot(norm,norm)));
   // A small radius for upholstery, a broader one for plinths and eaves.
   // The bunks and walls already have broad baked shadows. Restrict the
   // dorm pass to the joints and feet, and use fixed opposing samples.
   // A screen-space random pattern crawls across plaster when panning.
   bool dorm=fine>2.5;
   float radius=dorm?min(.055+.073*z,.42):fine>1.5?min(.069+.109*z,.647):min(.095+.144*z,1.34+.013*z);
   float span=clamp(radius/(2.*frustum.y*px.y*z),4.,max(4.,.063/px.y));
   // Three interleaved rings. Opposite samples at the same radius keep
   // the contact shadow on a passing sill instead of on the pixel grid.
   // When the rings are wider than the reconstruction footprint,
   // spread their samples within each band to avoid visible terraces.
   // Outdoors a wide random rotation crawls over bright stone steps
   // and thin window reveals on every pan. Keep the three rings
   // interleaved, with only a small offset to break up radial bands.
   float spread=dorm?0.:smoothstep(14.,30.,span)*(fine>1.5?1.:.23);
   float invRadius2=1./(radius*radius);
   float angle=.2617994+(seed-.5)*spread*1.570796;
   vec2 axis=vec2(cos(angle),sin(angle));
   float sum=0.;
   for(int i=0;i<3;i++){
    float jitter=fract(seed*2.414+float(i)*.618034)-.5;
    float ring=(float(i)+.5+.88*jitter*spread)/3.;
    vec2 offset=round(axis*(1.5+ring*ring*span));
    for(int j=0;j<4;j++){
     // The depth sampler clamps at the edge. Clamp the reconstructed
     // ray to the same texel instead of inventing a wall off screen.
     vec3 delta=point(clamp(q+offset*px,px*.5,1.-px*.5))-p;
     float r2=dot(delta,delta);
     float projection=dot(norm,delta)*inversesqrt(max(r2,.0000001));
     sum+=max(0.,projection-.063)*max(0.,1.-r2*invRadius2);
     offset=vec2(-offset.y,offset.x);
    }
    axis=mat2(.5,.8660254,-.8660254,.5)*axis;
   }
   return min(.75,sum/6.)*(1.-smoothstep(49.,98.,z));
  }
  // Six interleaved samples in sun space, with the same soft edge as
  // the regular shadow. The two bands together cover twelve strata.
  float pathBand(highp sampler2D depths,vec3 pos,vec3 stride){
   float acc=0.;
   for(int i=0;i<6;i++){
    float lit=step(pos.z,textureLod(depths,pos.xy,0.).x);
    float border=max(abs(pos.x-.5),abs(pos.y-.5));
    acc+=lit*(1.-smoothstep(.399,.496,border));
    pos+=stride;
   }
   return acc/6.;
  }
  // Use the matching camera for each set of depth samples so light
  // through a moving tree crown changes with its shadow on the path.
  float shaftVisibility(highp sampler2D depths,mat4 projectionToSun,vec3 dir,float span,float seed,float energy){
   vec3 start=projectionToSun[3].xyz*.5+.5;
   vec3 stepRay=(mat3(projectionToSun)*dir)*(.5*span/12.);
   // In weak shafts one tap per pair is enough. As light increases,
   // shift it from the midpoint to the first stratum and bring in
   // the second tap continuously. No distance or time boundary.
   float w=smoothstep(.022,.060,energy);
   float jitter=(seed-.5)*.62;
   float a=pathBand(depths,start+stepRay*(1.-.5*w+(2.-w)*jitter),2.*stepRay);
   if(w==0.)return energy*a;
   float b=pathBand(depths,start+stepRay*(1.5+jitter),2.*stepRay);
   return energy*((a+w*b)/(1.+w));
  }
  // Only integrate up to the first wall, leaf or person. Forward
  // scattering is strongest at low angles, with a much weaker lobe
  // to the side to keep shade clear when facing away from the sun.
  float lightPath(vec3 dir,float z,float seed){
   if(toLight.w<=.001)return 0.;
   float f=clamp(dot(normalize(dir),toLight.xyz),0.,1.);
   float f2=f*f,f4=f2*f2;
   // A narrow forward lobe catches the sun through the plane trees.
   // Do not lift the unlit half of the road to get brighter shafts.
   float amount=toLight.w*(.016+.188*f2*f+.54*f4*f4+.407*f4*f4*f4*f4);
   float span=min(z,45.);
   float energy=(1.-exp(-span*.035))*amount;
   if(energy<.5/255.)return 0.;
   float lit=shaftVisibility(shade,eyeToSun,dir,span,seed,energy);
   if(history<=0.)return lit;
   return mix(lit,shaftVisibility(priorShade,eyeToPriorSun,dir,span,seed,energy),history);
  }
  // A softly falling pool of illuminated air below each lantern. Squash
  // world height so each ellipsoid becomes a sphere. Along the ray its
  // quadratic density integrates to a cubic (smoothstep) between the two
  // intersections. Stop the integral at the nearest wall, railing or person.
  float lampPath(vec3 dir,float z){
   vec3 ray=toWorld*dir;
   ray.y*=.5;
   float scale=length(ray);
   ray/=scale;
   float t=dot(pool.xyz,ray);
   float span=t*t-weight.x;
   if(span<=0.)return 0.;
   float w=sqrt(span);
   float f=w*pool.w;
   float lit=smoothstep(-w,w,z*scale-t)-smoothstep(-w,w,-t);
   // Bias the lobe towards the bulb, with a wider, softer tail. The
   // squared miss distance to the bulb is measured in the same space.
   float drop=(pool.y-t*ray.y)*pool.w;
   float miss=max(.0,1.1936-f*f+.88*drop);
   float falloff=(.132+1.67/(1.+21.*miss))*smoothstep(-.82,-.41,drop);
   float amount=weight.y*f*f*f*falloff*lit*(.27+.73*lit);
   return amount/(1.+.34*amount);
  }
  // Only the unobstructed, luminous part of the solar disc can scatter
  // through the aperture. A pale lintel or passing headlight is not sky.
  // Every pixel sees the same disc samples. Store the result once
  // in the first alpha texel of this view's existing lighting buffer.
  float aperture(){
   float open=0.;
   for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){
    if(i*i+j*j>5)continue;
    vec2 q=sunEdge.xy+vec2(float(i),float(j))*.00235/frustum.xy;
    if(max(abs(q.x-.5),abs(q.y-.5))>.5)continue;
    float sky=step(.999996,textureLod(depths,q,0.).x);
    vec3 c=textureLod(source,q,0.).rgb;
    open+=sky*smoothstep(1.78,1.98,c.r+c.g);
   }
   return open/21.;
  }
  void main(){
   vec2 px=stepUV;
   // Sample the same source texel in both the triangle and the quads.
   // Interpolated UVs on a moving quad can straddle a depth edge.
   vec2 q=(floor(gl_FragCoord.xy*fieldScale+.001)+.5)*px;
   float z=distanceAt(q);
   vec3 dir=direction(q);
   bool disc=sunEdge.w>.001&&gl_FragCoord.x<1.&&gl_FragCoord.y<1.;
   if(pool.w>.0){
    pixel=vec4(0.,0.,0.,disc?0.:lampPath(dir,z));
    return;
   }
   // Keep the sampling pattern stable for a fixed camera, including photos.
   float seed=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
   float ao=shelter(z*dir,q,px,seed);
   if(fine>1.5){
    // Store the immediate surroundings in the two unused shaft channels.
    // A lamp should light its surround, never soften the blackboard text.
    vec2 h=px*max(1.5,1./(.22+z*.056));
    vec3 light=texture(source,v-h).rgb+texture(source,v+h).rgb;
    h.y=-h.y;
    light+=texture(source,v-h).rgb+texture(source,v+h).rgb;
    float y=dot(light,vec3(.07475,.14675,.0285));
    pixel=vec4(ao,y,log2(1.+z)*.125,smoothstep(.779,.987,y));
    return;
   }
   float beam=lightPath(dir,z,seed);
   pixel=vec4(ao,beam,log2(1.+min(z,254.))*.125,disc?aperture():0.);
  }
 `;
 // Preserve only luminous windows, sky highlights and lamp filaments.
 // The soft knee avoids a hard outline as the sun moves behind a roof.
 const gather=base+`
  vec4 radiance(vec2 q){
   vec3 c=texture(source,q).rgb;
   float y=dot(c,vec3(.299,.587,.114));
   float lamp=max(.0,c.r-c.b);
   float k=smoothstep(.646-.13*mood.x,.98,y+.37*lamp);
   return vec4(c*k*(.52+.48*max(c.g,c.r)),y);
  }
  void main(){
   vec2 d=stepUV;
   vec4 a=radiance(v-d)+radiance(v+d)+radiance(v+d*vec2(1.,-1.))+radiance(v+d*vec2(-1.,1.));
   // Always keep luminance in alpha. Switching it to a beam mask as
   // the sun crosses the frame used to change contrast on the whole street.
   pixel=a*.25;
  }
 `;
 // Reuse the seven bilinear taps for a wider red tail and a tighter
 // blue core. Each channel sums to one. Keep the original Gaussian in
 // alpha for local contrast, and for every channel in the normal tier.
 const blur=base+`
  flat in vec4 optics;
  void main(){
   vec4 c=mix(vec4(.19648255),vec4(.178,.210,.230,.19648255),fine)*texture(source,v);
   vec2 a=stepUV*1.4117647,b=stepUV*3.2941176,d=stepUV*5.1764706;
   c+=mix(vec4(.29690696),vec4(.251,.295,.303,.29690696),fine)*(texture(source,v-a)+texture(source,v+a));
   c+=mix(vec4(.0944704),vec4(.109,.089,.076,.0944704),fine)*(texture(source,v-b)+texture(source,v+b));
   c+=mix(vec4(.01038136),vec4(.051,.011,.006,.01038136),fine)*(texture(source,v-d)+texture(source,v+d));
   // Six radial samples in the horizontal pass only. Keep the vertical
   // pass Gaussian so bright gaps do not turn into hard or noisy streaks.
   if(optics.y>.0&&stepUV.x>.0){
    vec2 toward=sunEdge.xy-v,r=toward*vec2(sunEdge.z,1.);
    float r2=dot(r,r);
    float beam=.0;
    if(r2<.55){
     for(int i=0;i<6;i++){
      float t=.19+.147*float(i);
      vec2 uv=v+toward*t;
      vec2 core=texture(source,uv).rg;
      float gap=smoothstep(.3925,.9325,core.r+.33*core.g);
      float border=max(abs(uv.x-.5),abs(uv.y-.5));
      beam+=gap*(1.-smoothstep(.006,.087,r2*(1.-t)*(1.-t)))*(1.-smoothstep(.48,.5,border));
     }
    }
    beam*=(1.-smoothstep(.018,.55,r2))/6.;
    // Both contributions receive the same vertical Gaussian. Store
    // their weighted mean in RGB so the 8-bit target cannot clip it.
    c.rgb=mix(c.rgb,vec3(1.,.68,.36)*beam,optics.y);
   }
   pixel=c;
  }
 `;
 const finish=base+`
  flat in vec4 optics;
  uniform bool softenEdges,filterLines;
  uniform sampler2D light;
  uniform sampler2D relief;
  uniform vec3 tint;
  uniform vec2 motion;
  uniform mat4 worldSweep,localSweep;
  // Bounded, symmetric samples from this frame only. Reject unrelated
  // depths at the outline of the window frame and the driver's shoulder.
  vec3 expose(vec3 centre) {
   float z=distanceAt(v);
   vec4 eye=vec4((v*2.-1.)*frustum.xy*z,-z,1.);
   vec4 last=z<motion.y?localSweep*eye:worldSweep*eye;
   if(last.w<=0.)return centre;
   vec2 pixels=vec2(textureSize(source,0));
   vec2 delta=((last.xy/last.w*.5+.5)-v)*motion.x;
   float span=length(delta*pixels);
   if(span<1.12)return centre;
   vec2 jump=delta*min(1.,min(pixels.y*.0053,7.5)/span)/7.;
   vec3 c=centre;
   float weight=1.;
   for(int i=-3;i<=3;i++){
    if(i==0)continue;
    vec2 uv=v+jump*float(i);
    float dz=abs(1.-(frustum.w-texture(depths,uv).x)*z/frustum.z);
    float w=1.-smoothstep(.084,.34,dz);
    c+=w*texture(source,uv).rgb;weight+=w;
   }
   return mix(centre,c/weight,smoothstep(1.12,2.72,span));
  }
  uniform vec2 portrait;
  // A compact aperture in the existing finish pass. Protect foreground
  // silhouettes by rejecting taps on the near side of the focus plane.
  vec3 defocus(vec3 centre){
   // Compare reciprocal depths directly. The depth buffer is affine
   // in 1/z, so none of the aperture samples need a depth division.
   float scale=portrait.x/frustum.z;
   float delta=1.-scale*(frustum.w-texture(depths,v).x);
   // Let a long lens separate the subject from nearby rails and foliage.
   // Keep a finite depth of field across the hands, brim and both eyes.
   float longLens=1.-smoothstep(.125,.264,frustum.y);
   float coc=portrait.y*smoothstep(.045,mix(.64,.198,longLens),abs(delta));
   if(coc<.01)return centre;
   vec2 size=vec2(textureSize(source,0));
   vec2 radius=min(3.1+longLens,max(1.226,size.y*(.0034+.00076*longLens)))*coc/size;
   vec3 total=centre;
   float weight=1.;
   vec2 direction=vec2(1.,0.);
   const mat2 stepAngle=mat2(-.73736888,.67549029,-.67549029,-.73736888);
   int taps=longLens>.35?12:8;
   for(int i=0;i<taps;i++){
    vec2 uv=v+direction*radius*sqrt((float(i)+1.)/float(taps));
    float d=1.-scale*(frustum.w-texture(depths,uv).x);
    float w=smoothstep(.015,.108,d*sign(delta));
    total+=texture(source,uv).rgb*w;
    weight+=w;
    direction=stepAngle*direction;
   }
   return total/weight;
  }
  uniform vec4 toLight;
  // Cross-bilateral reconstruction. A column close to the camera must
  // never leave a dark halo in the sky or on a wall across the street.
  vec4 resolve(vec2 uv,float z){
   vec4 s=texture(relief,uv);
   float delta=(s.b-z)*116.;
   return vec4(s.rga,1.)*(1./(1.+delta*delta));
  }
  vec3 incident(float localY){
   // Four bilinear footprints overlap slightly. Filter the lighting
   // only, keeping the centre depth and the original colour at full size.
   vec2 h=.45/vec2(textureSize(relief,0));
   float distanceToEye=distanceAt(v);
   // AO has faded to zero by 98 m. Without shafts or lamp scattering,
   // sky and distant buildings need no bilateral reconstruction.
   if(distanceToEye>112.&&toLight.w<=.001&&lampCount==0)return vec3(0.);
   float z=log2(1.+min(254.,distanceToEye))*.125;
   vec4 s=resolve(v-h,z)+resolve(v+h,z);
   h.y=-h.y;
   s+=resolve(v-h,z)+resolve(v+h,z);
   if(fine>1.5){
    // Two rotated pairs soften beam and tread edges. Preserve detail
    // wherever all neighbouring samples land on a different surface.
    vec2 k=h*vec2(2.83,.53);
    s+=resolve(v-k,z)+resolve(v+k,z);
    k=vec2(k.y,-k.x);
    s+=resolve(v-k,z)+resolve(v+k,z);
    s.y+=localY*max(0.,2.56-s.w);
    return s.xyz/max(s.w,2.56);
   }
   // The solar aperture occupies the very first alpha texel. Exclude
   // its entire bilinear footprint from local scattering.
   if(lampCount>0&&sunEdge.w>.001){
    vec2 cell=v*vec2(textureSize(relief,0));
    s.z*=smoothstep(1.96,3.,max(cell.x,cell.y));
   }
   return s.xyz*(1./max(s.w,1.28));
  }
  // A short optical spread around the actual sun with a faint six-blade
  // diffraction pattern. Angular units keep it in scale with the photo lens.
  float sunBloom(){
   vec2 q=(v-sunEdge.xy)*frustum.xy;
   float r=length(q);
   if(r>.11)return 0.;
   vec2 p=abs(q);
   float edge=min(p.y,abs(p.x*.8660254-p.y*.5));
   float ray=1.-smoothstep(.0,.0028+.026*r,edge);
   float veil=.81*exp(-34.*r)+.71*ray*ray*exp(-27.*r);
   return optics.w*veil*(1.-smoothstep(.072,.11,r));
  }
  // High-DPI phones without MSAA: use the existing full-size colour
  // pass to soften stair steps. Prefer oblique edges and isolated bright
  // pixels over straight architectural lines and low-contrast texture.
  vec3 smoothEdge(vec3 c){
   vec3 l=textureOffset(source,v,ivec2(-1,0)).rgb;
   vec3 r=textureOffset(source,v,ivec2(1,0)).rgb;
   vec3 b=textureOffset(source,v,ivec2(0,-1)).rgb;
   vec3 t=textureOffset(source,v,ivec2(0,1)).rgb;
   vec3 average=(l+r+b+t)*.25;
   vec3 lum=vec3(.25,.625,.125);
   if(filterLines){
    // A rail, glazing bar or leaf tip can be narrower than one sample.
    // Detect a local maximum/minimum on each axis separately. A true
    // step edge has the centre colour on at least one side, and keeps
    // its contrast. The same rule works on highlights and dark lines.
    vec4 delta=vec4(dot(l-c,lum),dot(r-c,lum),dot(b-c,lum),dot(t-c,lum));
    vec2 ridge=max(vec2(0.),delta.xz*delta.yw);
    vec2 spread=smoothstep(vec2(.0036),vec2(.071),ridge);
    vec3 dx=.5*(l+r)-c,dy=.5*(b+t)-c;
    // Reconstruct from this frame only. Resuming a paused walk, turning
    // sharply, or jumping never reprojects unrelated colours or trails.
    return c+.336*(dx*spread.x+dy*spread.y)/(1.+.536*(spread.x+spread.y));
   }
   float diagonal=min(abs(dot(r-l,lum)),abs(dot(t-b,lum)));
   float outlier=abs(dot(c-average,lum));
   return mix(c,average,.47*smoothstep(.045,.41,diagonal+.53*outlier));
  }
  void main(){
   vec3 c=texture(source,v).rgb;
   if(softenEdges||filterLines)c=smoothEdge(c);
   if(frustum.z>0.){
    if(motion.x>0.&&portrait.y<.19){
     vec3 moving=expose(c);
     c=portrait.y>0.?mix(moving,defocus(c),smoothstep(0.,.19,portrait.y)):moving;
    }else if(portrait.y>0.)c=defocus(c);
   }
   if(fine>1.5){
    float y=dot(c,vec3(.299,.587,.114));
    vec3 room=incident(y);
    float halo=room.z;
    float gain=clamp(y-room.y,-.091,.091)*.129;
    c*=1.-room.x*(.68-.257*smoothstep(.59,.92,y));
    c+=c*(1.-c)*(.647*(y-.556)-.074)+gain;
    c+=vec3(.098,.086,.056)*halo*(1.-c);
    float shade=1.-smoothstep(.036,.481,y);
    c+=vec3(-.006,.011,.027)*shade;
    c+=vec3(.014,.003,-.008)*smoothstep(.531,.861,y)*(.74+.25*mood.y);
    vec3 high=max(c-.805,vec3(.0));
    c-=.991*high*high;
    vec2 p=v*2.-1.;
    pixel=vec4(c*(1.-.106*smoothstep(.28,1.86,dot(p,p))),1.);
    return;
   }
   vec4 lit=texture(light,v);
   float dusk=mood.y;
   float night=mood.x;
   float winter=mood.z;
   // Match the luminance kept by the gather pass. Measure contrast
   // before adding shafts and glare, which should remain diffuse.
   float y=dot(c,vec3(.299,.587,.114));
   float detail=clamp(y-lit.a,-.091,.091);
   // Use the neighbourhood luminance already in the blur texture.
   // Broad white surfaces need less diffusion than a point source
   // against a dark background. This also preserves snowy footprints.
   float bright=smoothstep(.52,.91,lit.a);
   float sheltered=1.-smoothstep(.11,.38,lit.a);
   if(frustum.z>.0){
    vec3 local=incident(y);
    c*=1.-local.x*(.654-.303*smoothstep(.63,.94,y))*(1.-.286*night);
    c+=local.y*tint*(1.-c*.9);
    if(lampCount>0)c+=local.z*vec3(.368,.216,.103)*(1.-c);
   }
   float openSky=smoothstep(.18,.61,c.b-c.r);
   // Soft toe in cool shadows, clear white detail on snow and stucco.
   float shade=(1.-smoothstep(.038,.49,y))*(.38+.62*night);
   c+=shade*vec3(.008,.012,.016);
   c+=c*(1.-c)*(c-.417)*(.346-.151*fine+.104*dusk);
   float mid=smoothstep(.08,.33,y)*(1.-smoothstep(.62,.94,y));
   c+=mid*(vec3(.012,.01,.005)+winter*vec3(.007,.007,.015));
   c=mix(vec3(dot(c,vec3(.236,.661,.103))),c,.982+.027*dusk-.066*openSky);
   // A warm lamp keeps its own colour. Daylight diffusion is restrained.
   vec3 glow=lit.rgb*optics.x;
   if(optics.w>.0)glow+=vec3(1.,.78,.48)*sunBloom();
   c+=glow*(1.-c*.93)*(1.-.42*bright);
   // A small neutral lift in local contrast separates stone courses
   // and lettering from the broad falloff around a window or street lamp.
   c+=detail*(mid*(.119+.102*fine)*(1.-(.48-.14*fine)*dusk)+.089*bright);
   c+=c*(1.-c)*(.063*sheltered-.086*bright);
   if(fine>.5){
    float toe=1.-smoothstep(.03,.53,y);
    float warm=smoothstep(.43,.88,y)*(1.-night);
    // Add density to the shaded midtones without crushing dark
    // uniforms or greying the reflected sun in glass and water.
    c+=c*(1.-c)*((y-.39)*(.786-.417*toe-.175*night)-.084*(1.-night));
    c+=vec3(-.004,.005,.011)*toe*(1.-.67*night);
    // Return some of the street detail above black on a dark night.
    c+=vec3(.154,.144,.123)*max(.0,y-.017)*night*toe;
    c+=vec3(.023,.012,-.006)*warm*(.49+.51*dusk);
    c+=vec3(-.009,.004,.017)*winter*mid*(1.-warm);
    // Red-orange diffusion only around bright sources on a dark field.
    c+=vec3(.187,.061,.021)*max(.0,min(1.,lit.r*optics.z)-y)*(.37+.63*night);
   }else{
    // Balanced mode has no depth texture. Use only the colour already
    // gathered for bloom. Roll back to neutral at white and near black.
    vec3 shadeHue=vec3(-.008,.009,.015);
    vec3 keyHue=vec3(.021,.008,-.013);
    c+=mid*mix(shadeHue,keyHue,smoothstep(.29,.74,y))*(1.-.54*winter)*(1.-.74*night);
   }
   // Expose reflected stone, bark and painted road markings together.
   // Compress luminance rather than clipping the strongest channel.
   // Fixed coefficients avoid pumping while a column crosses the view.
   float daylight=(1.-night)*(1.-.83*winter);
   float lightness=dot(c,vec3(.236,.661,.103));
   float density=smoothstep(.04,.24,lightness)*(1.-smoothstep(.52,.84,lightness));
   float roll=smoothstep(.61,.97,lightness);
   c*=1.-daylight*(density*.073+roll*.033);
   c=mix(c,vec3(lightness),daylight*(.038+.12*roll));
   // Keep detail in pale walls, blossoms and sunlit snow after bloom.
   vec3 high=max(c-.81,vec3(.0));
   c-=high*high*(.54-.42*night+(.713-.287*night)*fine);
   vec2 p=v*2.-1.;
   float falloff=smoothstep(.28,1.86,dot(p,p));
   c*=1.-(.054+.042*dusk+.022*night+.054*daylight)*falloff;
   if(portrait.y>0.){
    // Lift shaded faces gently. Preserve sunlit fabric and snow.
    float centre=1.-smoothstep(.08,1.24,dot(p,p));
    c+=portrait.y*(centre*vec3(.067,.051,.038)*smoothstep(.025,.2,y)
       *(1.-smoothstep(.28,.78,y))*(1.-.55*night)-.087*(1.-centre)*c);
   }
   pixel=vec4(clamp(c,.0,1.),1.);
  }
 `;
 // Use the same physical fixtures as street lighting, but rank the
 // visible pools independently. Fade both candidates at the last slot
 // and reach zero before the cached 90 m neighbourhood is refreshed.
 const lamps=new Array(lampLimit+1);
 function lanterns(u){
  u.lampCount.value=0;
  if(night<.02)return;
  const p=camera.position,m=camera.projectionMatrix.elements;
  const weather=uniforms.uWeather.value;
  const snow=season===3||weather.z===1?campusWeather.fade:0;
  const light=smooth((night-.02)*2.8)*(.341+.457*max(weather.x,snow)+.103*weather.y+
    (campusWeather.weather==='fog'?.69:0));
  // A broad cone keeps a passing light at the edge of the frame from
  // dimming the whole facade. Narrow it for a zoomed-in photograph.
  const v=camera.matrixWorld.elements;
  const zoom=1/min(1,1/(m[0]*m[0])+1/(m[5]*m[5]));
  let count=0;
  for(const a of porchLights.lanterns){
   const x=a.x-p.x,y=a.y-p.y-a.width,z=a.z-p.z;
   const forward=-(v[8]*x+v[9]*y+v[10]*z),d2=x*x+y*y+z*z;
   if(forward<=0||d2>=77*77||d2<=2.25)continue;
   const d=Math.sqrt(d2);
   const visible=smooth((1-(1-forward/d)*zoom)*1.22);
   a.rank=visible*a.r*smooth((d-1.5)*.4)*smooth((77-d)/26)/(d+5);
   // Keep the strongest pools and a single runner-up for the fade.
   if(a.rank<=0||count>lampLimit&&a.rank<=lamps[lampLimit].rank)continue;
   let i=min(count,lampLimit);
   while(i>0&&a.rank>lamps[i-1].rank){lamps[i]=lamps[i-1];i--}
   lamps[i]=a;
   if(count<=lampLimit)count++
  }
  const tail=count>lampLimit?lamps[lampLimit].rank:0;
  for(let i=0;i<min(count,lampLimit);i++){
   const a=lamps[i];
   if(a.rank<=tail)break;
   const x=a.x-p.x,y=(a.y-p.y-a.width)*.5,z=a.z-p.z;
   const gain=a.rank*13*light*smooth((1-tail/a.rank)*6.2);
   u.lamp.value[i].set(x,y,z,1/a.width);
   u.strength.value[i].set(x*x+y*y+z*z-a.width*a.width,gain);
   u.lampCount.value++
  }
  u.toWorld.value.setFromMatrix4(camera.matrixWorld)
 }
 function releaseDepth(s){
  s.depth?.dispose();s.field?.dispose();
  s.depth=s.field=null;
  const u=s.uniforms;
  u.frustum.value.z=0;
  u.depths.value=u.relief.value=u.shade.value=u.priorShade.value=null
 }
 // Resolve colour and depth together. The fine lens already needs both
 // full-size images. One target saves a second resolve of the screen on
 // tiled mobile GPUs and one full-resolution copy command on desktops.
 function captureDepth(s,gl,w,h){
  if(quality!==2||!visualOptions.shadows||(!indoor&&!uniforms.uShadowOn.value)||
     depthUnavailable||!T.DepthTexture){
   if(s.depth)releaseDepth(s);
   return false
  }
  const fresh=!s.depth;
  try{
   if(fresh){
    s.copy?.dispose();s.copy=null;
    s.depth=new T.WebGLRenderTarget(w,h,{depthBuffer:true,stencilBuffer:true,
     minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false});
    const tex=new T.DepthTexture(w,h,T.UnsignedInt248Type);
    tex.format=T.DepthStencilFormat;
    s.depth.depthTexture=tex
   }
   renderer.setRenderTarget(s.depth);
   if(fresh&&gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)
    throw Error('深度缓冲不可用');
   gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);
   const mask=gl.DEPTH_BUFFER_BIT|(separateColour?0:gl.COLOR_BUFFER_BIT);
   gl.blitFramebuffer(0,0,w,h,0,0,w,h,mask,gl.NEAREST);
   // Some default framebuffers cannot resolve their colour format into
   // RGBA8. Retain contact shadows there via the original separate copy.
   if(fresh&&!separateColour&&gl.getError()!==gl.NO_ERROR){
    separateColour=true;
    gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.DEPTH_BUFFER_BIT,gl.NEAREST)
   }
   if(fresh&&gl.getError()!==gl.NO_ERROR)throw Error('深度格式不匹配')
  }catch(e){
   depthUnavailable=true;
   releaseDepth(s);
   return false
  }finally{renderer.setRenderTarget(null)}
  // Keep source colour, depth and the indoor contact grid unchanged.
  // Outdoors the broad light shafts tolerate a coarser sampling grid.
  const div=s.mobile&&!indoor?max(3,w/656,h/408):max(2,w/920,h/578);
  const fw=round(w/div),fh=round(h/div);
  if(!s.field)s.field=new T.WebGLRenderTarget(fw,fh,{
    minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false,stencilBuffer:false,generateMipmaps:false});
  else if(s.field.width!==fw||s.field.height!==fh)s.field.setSize(fw,fh);
  const u=s.uniforms,m=camera.projectionMatrix.elements;
  u.fieldScale.value.set(w/s.field.width,h/s.field.height);
  u.frustum.value.set(1/m[0],1/m[5],-.5*m[14],.5*(1-m[10]));
  u.depths.value=s.depth.depthTexture;
  u.shade.value=uniforms.uSunMap.value;
  u.history.value=indoor?0:uniforms.uShadowHistory?.value||0;
  u.priorShade.value=u.history.value?uniforms.uPriorSunMap.value:null;
  if(u.history.value)u.eyeToPriorSun.value.multiplyMatrices(uniforms.uPriorSunMatrix.value,camera.matrixWorld);
  // In a furnished room only the camera depth is relevant. The
  // street view and its lamps can still be resident from the entrance.
  if(indoor){
   u.lampCount.value=0;
   u.toLight.value.set(0,0,0,0);
   return true
  }
  u.eyeToSun.value.multiplyMatrices(uniforms.uSunMatrix.value,camera.matrixWorld);
  const sun=uniforms.uSun.value,dusk=uniforms.uEvening.value;
  sunRay.copy(sun).transformDirection(camera.matrixWorldInverse);
  const transmission=(1.-uniforms.uWeather.value.y)*(1.-night);
  u.toLight.value.set(sunRay.x,sunRay.y,sunRay.z,transmission*transmission*(.484+.364*dusk));
  const raking=smooth((.67-sun.y)*2.28);
  u.tint.value.copy(uniforms.uDirect.value).multiplyScalar(.189+.127*dusk+.132*raking);
  lanterns(u);
  return true
 }
 function release(){
  lastClock=NaN;lastRide=null;
  if(!state?.a)return;
  releaseDepth(state);
  state.copy?.dispose();state.a.dispose();state.b.dispose();
  state.copy=state.a=state.b=null;
  state.uniforms.source.value=state.uniforms.light.value=null
 }
 function setup(){
  if(state)return state;
  const geometry=new T.BufferGeometry();
  const vertices=[-1,-1,0,3,-1,0,-1,3,0];
  for(let i=1;i<=lampLimit;i++)vertices.push(-1,-1,i,1,-1,i,1,1,i,-1,-1,i,1,1,i,-1,1,i);
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  const uniforms={source:{value:null},stepUV:{value:new T.Vector2()},mood:{value:V3()},light:{value:null},
   softenEdges:{value:false},filterLines:{value:false},motion:{value:new T.Vector2()},worldSweep:{value:mat4()},localSweep:{value:mat4()},
   portrait:{value:new T.Vector2()},fine:{value:0},sunEdge:{value:new T.Vector4()},diffusion:{value:new T.Vector2()},
   depths:{value:null},relief:{value:null},shade:{value:null},frustum:{value:new T.Vector4()},
   lampCount:{value:0},toWorld:{value:new T.Matrix3()},fieldScale:{value:new T.Vector2()},
   lamp:{value:Array.from({length:lampLimit},()=>new T.Vector4())},
   strength:{value:Array.from({length:lampLimit},()=>new T.Vector2())},
   priorShade:{value:null},eyeToPriorSun:{value:mat4()},history:{value:0},
   eyeToSun:{value:mat4()},toLight:{value:new T.Vector4()},tint:{value:V3()}};
  const make=(fragmentShader,vertexShader=vertex)=>new T.RawShaderMaterial({uniforms,vertexShader,fragmentShader,
   glslVersion:T.GLSL3,depthTest:false,depthWrite:false,blending:T.NoBlending,toneMapped:false});
  const pick=make(gather),soften=make(blur),grade=make(finish);
  const stage=new T.Scene(),eye=new T.Camera(),quad=new T.Mesh(geometry,pick);
  quad.frustumCulled=false;stage.add(quad);
  const occlude=make(contact,fieldVertex);
  occlude.premultipliedAlpha=true;
  return state={stage,eye,quad,uniforms,pick,soften,grade,occlude}
 }
 function enabled(){
  return supported&&!unavailable&&quality>0&&!tinyDevice&&!visualOptions.conserve&&visualOptions.lens!==false
 }
 // Only the uninterrupted journey gets a short exposure. Project this
 // frame's own depths into the previous view. Fixtures in the car move
 // with the car, so a passenger looking ahead sees a steady dashboard.
 const previousView=mat4(),previousCabin=mat4(),toSeat=mat4(),lastEye=V3();
 let lastClock=NaN,lastRide=null;
 function expose(u,time,body){
  const dt=time-lastClock;
  u.motion.value.set(0,0);
  if(!Number.isFinite(time)){lastClock=NaN;lastRide=null;return}
  if(dt>.001&&dt<.09&&lastRide===body&&lastEye.distanceToSquared(camera.position)<2.89){
   u.worldSweep.value.multiplyMatrices(previousView,camera.matrixWorld);
   if(body){
    toSeat.copy(body.matrixWorld).invert().multiply(camera.matrixWorld);
    u.localSweep.value.multiplyMatrices(previousCabin,toSeat);
   }
   u.motion.value.set(min(.56,.0096/dt),body?2.36:0);
  }
  lastClock=time;lastRide=body;lastEye.copy(camera.position);
  previousView.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  if(body)previousCabin.multiplyMatrices(previousView,body.matrixWorld)
 }
 function draw(focus,time,body){
  if(!enabled()){release();return}
  if(indoor&&(quality!==2||!visualOptions.shadows||depthUnavailable))return;
  if(renderer.getRenderTarget()!==null||renderer.getContext().isContextLost())return;
  const w=screenCanvas.width,h=screenCanvas.height;
  if(w<16||h<16||w*h>6400000)return;
  const s=setup(),u=s.uniforms;
  const auto=renderer.autoClear,reset=renderer.info.autoReset;
  const gl=renderer.getContext();
  try{
   const mobile=!!visualOptions.phoneView;
   const fresh=!s.a||s.width!==w||s.height!==h||s.mobile!==mobile;
   if(fresh){
    release();
    s.width=w;s.height=h;s.mobile=mobile;
    const div=mobile?max(4,h/240,w/480):max(3,h/296,w/608);
    const target=()=>new T.WebGLRenderTarget(round(w/div),round(h/div),{
     minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false,stencilBuffer:false,generateMipmaps:false});
    s.a=target();s.b=target()
   }
   const depth=captureDepth(s,gl,w,h);
   expose(u,depth&&!indoor?time:undefined,body);
   if(indoor&&!depth)return;
   const allocate=!depth&&!s.copy;
   if(allocate){
    s.copy=new T.FramebufferTexture(w,h);
    s.copy.minFilter=s.copy.magFilter=T.LinearFilter
   }
   const input=depth?s.depth.texture:s.copy;
   if(!depth||separateColour){
    // r160 copies to the active texture unit even on a cached bind.
    renderer.state.activeTexture(gl.TEXTURE0);
    renderer.copyFramebufferToTexture(origin,input);
    if((fresh||allocate)&&!gl.isContextLost()){
     const status=gl.getError();
     if(status!==gl.NO_ERROR)throw Error('颜色缓冲不可用 0x'+status.toString(16))
    }
   }
   renderer.autoClear=false;renderer.info.autoReset=false;
   u.mood.value.set(night,uniforms.uEvening.value,season===3?1-uniforms.uSeasonTurn.value:0);
   u.fine.value=indoor==='dorm'?3:indoor?2:quality===2?1:0;
   if(focus?.distance>0)u.portrait.value.set(focus.distance,focus.amount);
   else u.portrait.value.set(0,0);
   const edge=u.sunEdge.value.set(.5,.5,camera.aspect,0);
   if(!indoor&&quality===2&&night<.55&&visualOptions.shadows){
    const sun=uniforms.uSun.value;
    sunRay.copy(sun).transformDirection(camera.matrixWorldInverse);
    if(sunRay.z<-.01&&sun.y<.69){
     sunRay.applyMatrix4(camera.projectionMatrix);
     const fade=smooth((1.16-max(abs(sunRay.x),abs(sunRay.y)))*3.2);
     const dry=1.-uniforms.uWeather.value.y;
     edge.x=sunRay.x*.5+.5;edge.y=sunRay.y*.5+.5;
     edge.w=.226*fade*dry*dry*smooth((.69-sun.y)*2.21)*smooth((.55-night)*3.8)
    }
   }
   u.diffusion.value.set(.105+.216*night+.092*u.mood.value.y,max(0,edge.w-.001));
   function pass(material,input,target,x,y){
    s.quad.material=material;u.source.value=input;u.stepUV.value.set(x,y);
    renderer.setRenderTarget(target);
    if(fresh&&target&&gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)
     throw Error('柔光缓冲不完整');
    const count=material===s.occlude?u.lampCount.value:0;
    s.quad.geometry.setDrawRange(0,3+6*count);
    if(material===s.occlude){
     material.blending=count?T.AdditiveBlending:T.NoBlending;
     if(count)gl.clearBufferfv(gl.COLOR,0,zero)
    }
    renderer.render(s.stage,s.eye)
   }
   const dx=1/s.a.width,dy=1/s.a.height;
   // Drop the four extra texture reads first if a phone falls behind.
   u.softenEdges.value=mobile&&visualOptions.phoneBudget===1&&quality===2&&!smoothEdges;
   u.filterLines.value=!mobile&&!indoor&&quality===2;
   if(depth){
    pass(s.occlude,input,s.field,1/w,1/h);
    u.relief.value=s.field.texture
   }
   if(indoor){
    // The aperture and the two wide outdoor blur passes are unnecessary.
    u.light.value=s.field.texture;
    pass(s.grade,input,null,0,0);
    return
   }
   pass(s.pick,input,s.a,.25*dx,.25*dy);
   const spread=mobile?1.1:1.43;
   pass(s.soften,s.a.texture,s.b,dx*spread,0);
   pass(s.soften,s.b.texture,s.a,0,dy*spread);
   u.light.value=s.a.texture;
   pass(s.grade,input,null,0,0)
  }catch(e){
   if(!gl.isContextLost()){
    unavailable=true;
    console.warn('本次保留原始光照。',e.message);
    release()
   }
  }finally{
   renderer.setRenderTarget(null);renderer.autoClear=auto;renderer.info.autoReset=reset
  }
 }
 return {draw,reset(){state=null;unavailable=depthUnavailable=separateColour=false},get active(){return !!state?.a}}
})();
