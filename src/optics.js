// A small optical pass for outdoor views. The campus shaders emit display
// colours, so the highlight filter works in the same space as the canvas.
// Copy only colour, after MSAA resolve. No second scene, depth attachment
// or multisampled off-screen buffer. The UI is drawn separately in the DOM.
const campusLens=(()=>{
 const supported=!!(renderer.capabilities.isWebGL2&&renderer.copyFramebufferToTexture&&T.FramebufferTexture);
 const origin=new T.Vector2(),sunRay=V3();
 let state=null,unavailable=false;
 const vertex=`
  precision highp float;
  in vec3 position;
  out vec2 v;
  void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}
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
   // Store the luminous openings between branches in the unused alpha
   // of this reduced image. A covered light source has no bright core.
   float mask=.0;
   if(sunEdge.w>.001){
    vec2 r=(v-sunEdge.xy)*vec2(sunEdge.z,1.);
    mask=(1.-smoothstep(.006,.087,dot(r,r)))*smoothstep(1.57,3.73,a.r+.33*a.g);
   }
   // Reuse the four filtered samples for gentle local contrast. Keep
   // the original beam mask whenever the sun is in the lens.
   if(fine>.5&&sunEdge.w<=.001){
    mask=a.a*.25;
   }
   pixel=vec4(a.rgb*.25,mask);
  }
 `;
 // Seven-tap separable Gaussian, bilinear taps at fractional offsets.
 const blur=base+`
  void main(){
   vec4 c=.19648255*texture(source,v);
   vec2 a=stepUV*1.4117647,b=stepUV*3.2941176,d=stepUV*5.1764706;
   c+=.29690696*(texture(source,v-a)+texture(source,v+a));
   c+=.0944704*(texture(source,v-b)+texture(source,v+b));
   c+=.01038136*(texture(source,v-d)+texture(source,v+d));
   // Six radial samples in the horizontal pass only. Keep the vertical
   // pass Gaussian so bright gaps do not turn into hard or noisy streaks.
   if(sunEdge.w>.001&&stepUV.x>.0){
    vec2 toward=sunEdge.xy-v,r=toward*vec2(sunEdge.z,1.);
    float beam=.0;
    if(dot(r,r)<.55){
     for(int i=0;i<6;i++){
      vec2 uv=v+toward*(.19+.147*float(i));
      float border=max(abs(uv.x-.5),abs(uv.y-.5));
      beam+=texture(source,uv).a*(1.-smoothstep(.48,.5,border));
     }
    }
    c.a=beam*(1.-smoothstep(.018,.55,dot(r,r)))/6.;
   }
   pixel=c;
  }
 `;
 const finish=base+`
  uniform sampler2D light;
  void main(){
   vec3 c=texture(source,v).rgb;
   vec4 lit=texture(light,v);
   vec3 aura=lit.rgb;
   float dusk=mood.y;
   float night=mood.x;
   float winter=mood.z;
   float y=dot(c,vec3(.25,.62,.13));
   float openSky=smoothstep(.18,.61,c.b-c.r);
   // Soft toe in cool shadows, clear white detail on snow and stucco.
   float shade=(1.-smoothstep(.038,.49,y))*(.38+.62*night);
   c+=shade*vec3(.004,.012,.023);
   c+=c*(1.-c)*(c-.417)*(.297+.123*dusk);
   float mid=smoothstep(.08,.33,y)*(1.-smoothstep(.62,.94,y));
   c+=mid*(vec3(.019,.012,.006)+winter*vec3(.002,.005,.014));
   c=mix(vec3(dot(c,vec3(.236,.661,.103))),c,.982+.027*dusk-.066*openSky);
   // A warm lamp keeps its own colour. Daylight diffusion is restrained.
   vec3 glow=aura*(.105+.25*night+.105*dusk);
   if(sunEdge.w>.001)glow+=vec3(1.,.68,.36)*lit.a*sunEdge.w;
   c+=glow*(1.-c*.93);
   if(fine>.5){
    // The blurred light buffer already covers the bloom footprint.
    // Sharpen midtones only, keeping lettering and bright edges clean.
    float detail=sunEdge.w>.001?0.:clamp(dot(c,vec3(.299,.587,.114))-lit.a,-.095,.095);
    float toe=1.-smoothstep(.03,.53,y);
    float warm=smoothstep(.43,.88,y)*(1.-night);
    c+=detail*mid*.132*(1.-dusk);
    c+=c*(1.-c)*(c-.44)*.411;
    c+=vec3(-.007,.008,.026)*toe*(1.-.67*night);
    c+=vec3(.026,.009,-.012)*warm*(.49+.51*dusk);
    // Red-orange diffusion only around bright sources on a dark field.
    c+=vec3(.133,.044,.012)*max(.0,aura.r-y)*(.37+.63*night);
    // Keep detail in pale walls, blossoms and sunlit snow after bloom.
    vec3 high=max(c-.81,vec3(.0));
    c-=high*high*.91*(1.-.74*night);
   }
   vec2 p=v*2.-1.;
   float falloff=smoothstep(.28,1.86,dot(p,p));
   c*=1.-(.052+.042*dusk+.023*night)*falloff;
   pixel=vec4(clamp(c,.0,1.),1.);
  }
 `;
 function release(){
  if(!state?.copy)return;
  state.copy.dispose();state.a.dispose();state.b.dispose();
  state.copy=state.a=state.b=null;
  state.uniforms.source.value=state.uniforms.light.value=null
 }
 function setup(){
  if(state)return state;
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const uniforms={source:{value:null},stepUV:{value:new T.Vector2()},mood:{value:V3()},light:{value:null},
   fine:{value:0},sunEdge:{value:new T.Vector4()}};
  const make=fragmentShader=>new T.RawShaderMaterial({uniforms,vertexShader:vertex,fragmentShader,
   glslVersion:T.GLSL3,depthTest:false,depthWrite:false,blending:T.NoBlending,toneMapped:false});
  const pick=make(gather),soften=make(blur),grade=make(finish);
  const stage=new T.Scene(),eye=new T.Camera(),quad=new T.Mesh(geometry,pick);
  quad.frustumCulled=false;stage.add(quad);
  return state={stage,eye,quad,uniforms,pick,soften,grade}
 }
 function enabled(){
  return supported&&!unavailable&&quality>0&&!tinyDevice&&!visualOptions.conserve&&visualOptions.lens!==false
 }
 function draw(){
  if(!enabled()){release();return}
  if(indoor||renderer.getRenderTarget()!==null||renderer.getContext().isContextLost())return;
  const w=screenCanvas.width,h=screenCanvas.height;
  if(w<16||h<16||w*h>6400000)return;
  const s=setup(),u=s.uniforms;
  const auto=renderer.autoClear,reset=renderer.info.autoReset;
  const gl=renderer.getContext();
  try{
   const fresh=!s.copy||s.copy.image.width!==w||s.copy.image.height!==h;
   if(fresh){
    release();
    s.copy=new T.FramebufferTexture(w,h);
    s.copy.minFilter=s.copy.magFilter=T.LinearFilter;
    const div=max(3,h/296,w/608);
    const target=()=>new T.WebGLRenderTarget(round(w/div),round(h/div),{
     minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false,stencilBuffer:false,generateMipmaps:false});
    s.a=target();s.b=target()
   }
   renderer.copyFramebufferToTexture(origin,s.copy);
   if(fresh&&!gl.isContextLost()){
    const status=gl.getError();
    if(status!==gl.NO_ERROR)throw Error('颜色缓冲不可用 0x'+status.toString(16))
   }
   renderer.autoClear=false;renderer.info.autoReset=false;
   u.mood.value.set(night,uniforms.uEvening.value,season===3?1:0);
   u.fine.value=quality===2?1:0;
   const edge=u.sunEdge.value.set(.5,.5,camera.aspect,0);
   if(quality===2&&night<.55&&visualOptions.shadows){
    const sun=uniforms.uSun.value;
    sunRay.copy(sun).transformDirection(camera.matrixWorldInverse);
    if(sunRay.z<-.32&&sun.y<.69){
     sunRay.applyMatrix4(camera.projectionMatrix);
     const fade=smooth((1.16-max(abs(sunRay.x),abs(sunRay.y)))*3.2);
     const dry=1.-uniforms.uWeather.value.y;
     edge.x=sunRay.x*.5+.5;edge.y=sunRay.y*.5+.5;
     edge.w=.183*fade*dry*dry*smooth((.69-sun.y)*2.21)*smooth((.55-night)*3.8)
    }
   }
   function pass(material,input,target,x,y){
    s.quad.material=material;u.source.value=input;u.stepUV.value.set(x,y);
    renderer.setRenderTarget(target);
    if(fresh&&target&&gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)
     throw Error('柔光缓冲不完整');
    renderer.render(s.stage,s.eye)
   }
   const dx=1/s.a.width,dy=1/s.a.height;
   pass(s.pick,s.copy,s.a,.25*dx,.25*dy);
   pass(s.soften,s.a.texture,s.b,dx*1.43,0);
   pass(s.soften,s.b.texture,s.a,0,dy*1.43);
   u.light.value=s.a.texture;
   pass(s.grade,s.copy,null,0,0)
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
 return {draw,reset(){state=null;unavailable=false},get active(){return !!state?.copy}}
})();
