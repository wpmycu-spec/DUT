// Candlelight in the centre, glacier blue on the rim. The smaller court
// uses the first four circuits. Changing season never resets a pump phase.
const winterFountain=[
  [[1,.78,.41],[1,.9,.67],[.51,.87,1],[.32,.72,1],[.74,.9,1]],
  [[.93,.95,1],[.58,.84,1],[.39,.76,1],[1,.79,.55],[1,.89,.74]],
  [[1,.87,.67],[1,.66,.48],[.99,.8,.74],[.65,.75,1],[.32,.84,.99]]
];

// Both fountains use the same three instanced draws and shader programs.
// The path lives in basin-local metres. Scale the splash footprints and
// droplets separately from the height and span of the individual jets.
function fountainLayers(b,waterY,jets,name,scale=1){
  const attribute=n=>new T.InstancedBufferAttribute(new Float32Array(jets.length*n),n);
  const nozzle=attribute(4),arc=attribute(4),lamp=attribute(4);
  arc.setUsage(T.DynamicDrawUsage);lamp.setUsage(T.DynamicDrawUsage);
  jets.forEach((j,i)=>nozzle.setXYZW(i,j.x,j.y,j.z,j.width));
  const group=new T.Group();
  group.name=name;
  group.position.y=waterY;
  b.add(group);
  const params={clock:{value:0},dusk:{value:0},sprayScale:{value:scale},visibility:{value:1},
    pixels:typeof uniforms!=='undefined'&&uniforms.uLevel||{value:900}};
  // Launch and impact positions are shared by the stream, the freely
  // falling spray and the interference rings on the water. Only the
  // pump parameters and lamp colours need uploading each frame.
  const path=`
    uniform float clock,dusk,pixels,sprayScale;
    attribute vec4 nozzle,arc,lamp;
    varying vec3 hue;
    vec3 jet(float t){
      return nozzle.xyz+vec3(arc.x*t,(4.*arc.y*t+arc.w)*(1.-t),arc.z*t);
    }
    float seed(){return dot(nozzle.xz,vec2(1.24,3.11));}
  `;
  function layer(source,vs,fs,points=false,additive=false){
    const g=new T.InstancedBufferGeometry().copy(source);
    g.instanceCount=jets.length;
    g.setAttribute('nozzle',nozzle);g.setAttribute('arc',arc);g.setAttribute('lamp',lamp);
    g.boundingSphere=new T.Sphere(V3(0,scale<1?2.5:4,0),scale<1?4.6:15);
    const material=new T.ShaderMaterial({uniforms:params,vertexShader:path+vs,
      fragmentShader:'varying vec3 hue; uniform float clock,dusk,sprayScale,visibility;\n'+fs,
      transparent:true,depthWrite:false,side:T.DoubleSide,
      blending:additive?T.AdditiveBlending:T.NormalBlending});
    material.forceSinglePass=true;
    const mesh=points?new T.Points(g,material):new T.Mesh(g,material);
    mesh.renderOrder=1+group.children.length;
    group.add(mesh);
    return mesh;
  }
  // Two horizontal splashes per arc. Glints spread from the moving
  // landing point while the underwater lamp stays at the nozzle.
  const discs=new T.BufferGeometry();
  discs.setAttribute('position',new T.Float32BufferAttribute([
    -1,-1,0, 1,-1,0, 1,1,0, -1,1,0, -1,-1,1, 1,-1,1, 1,1,1, -1,1,1
  ],3));
  discs.setIndex([0,1,2,0,2,3,4,5,6,4,6,7]);
  const wakes=layer(discs,`
    varying vec4 ripple;
    void main(){
      float hit=position.z;
      vec3 p=jet(hit);p.y=nozzle.y+.015;
      p.xz+=position.xy*mix(1.32,.77,hit)*sprayScale;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      ripple=vec4(position.xy,hit,seed());
      hue=mix(lamp.rgb,vec3(.72,.93,1.),hit*.42);
    }`,`
    varying vec4 ripple;
    void main(){
      vec2 q=ripple.xy;
      float r=length(q);
      float wave=r+.018*sin(q.x*17.+clock*3.)*sin(q.y*21.-clock*3.);
      float foam=pow(.5+.5*cos(27.*wave-clock*11.+ripple.w),7.);
      float falloff=max(0.,1.-r);
      float glow=pow(falloff,2.6)*mix(.26+.66*dusk,.58,ripple.z);
      float rings=foam*ripple.z*falloff*.59;
      if(sprayScale<1.){
        // At garden scale the circles overlap. Break them up where the
        // aerated return water meets the surface, leaving darker gaps.
        float chop=sin(q.x*29.+ripple.w+clock*4.)*cos(q.y*33.-clock*3.);
        float froth=smoothstep(.1,.93,chop)*falloff*falloff;
        glow*=mix(.36+.34*dusk,.74,ripple.z);
        rings=rings*(.46+.24*chop)+ripple.z*.55*froth;
      }
      gl_FragColor=vec4(hue,(glow+rings)*visibility);
    }`,false,true);

  // A camera-facing cross section swept along the ballistic path gives
  // the stream a soft, refractive edge even when viewed down its axis.
  const streams=layer(new T.PlaneGeometry(1,1,1,32),`
    varying vec4 water;
    void main(){
      float u=uv.y,side=2.*uv.x-1.;
      vec4 eye=modelViewMatrix*vec4(jet(u),1.);
      vec3 tangent=mat3(modelViewMatrix)*vec3(arc.x,4.*arc.y*(1.-2.*u)-arc.w,arc.z);
      vec3 axis=cross(eye.xyz,tangent);
      float flow=(u-lamp.w)*69.11504+seed();
      float width=nozzle.w*(1.+.47*u+1.38*u*u)*(.97+.081*sin(flow));
      float opacity=1.;
      if(sprayScale<1.){
        // The central core breaks up before it turns back on itself.
        // Loose droplets take over the silhouette above the apex.
        float apex=.5-arc.w/(8.*arc.y);
        float plume=smoothstep(.06,.1,nozzle.w);
        float crest=1.-smoothstep(.0,.26,abs(u-apex));
        width*=1.+crest*(.18-.67*plume);
        opacity-=plume*(.63*smoothstep(apex-.13,apex+.01,u)+.33*crest);
        width*=1.+.092*sin(2.*flow+seed())*smoothstep(.18,.61,u);
      }
      eye.xyz+=side*max(width,-eye.z/pixels)*axis*inversesqrt(max(.00001,dot(axis,axis)));
      gl_Position=projectionMatrix*eye;
      water=vec4(u,side,flow,opacity);
      hue=mix(lamp.rgb,vec3(.89,.969,1.),(.19+.28*u)*(1.-.4*dusk));
    }`,`
    varying vec4 water;
    void main(){
      float u=water.x,f=water.z;
      float x=water.y+.083*sin(f+water.y*3.);
      float d=abs(x);
      float gleam=.5+.5*sin(9.*x+f)*cos(21.*x-8./11.*f);
      float core=1.-smoothstep(.09,.48,d);
      float mist=1.-smoothstep(.15,1.,d);
      float bubbles=smoothstep(.18,.93,u);
      float body=.18+.57*core+.29*gleam;
      vec3 color=mix(hue,vec3(.99,1.,1.),core*(.14+.5*gleam));
      if(sprayScale<1.){
        float flash=pow(.5+.5*sin(14.*x+2.*f)*cos(17.*x-f),4.);
        float edge=smoothstep(.15,.7,d);
        color=mix(color,hue*vec3(.38,.64,.84),edge*(.66-.43*dusk));
        color+=vec3(.26,.24,.19)*flash;
        body*=1.+(.24*sin(3.*f+7.*x)+.12*cos(2.*f))*bubbles;
      }
      gl_FragColor=vec4(color,mist*body*(1.-bubbles*.63)*water.w*visibility);
    }`);

  // Mist and individual droplets travel with the stream. A taller
  // parabola takes longer to traverse under the same gravity.
  const particles=new T.BufferGeometry(),seeds=[],rng=randomSeed(1673);
  for(let i=0;i<88;i++)seeds.push(rng(),rng()*TAU,rng());
  particles.setAttribute('position',new T.Float32BufferAttribute(seeds,3));
  const spray=layer(particles,`
    varying float density;
    void main(){
      float a=position.y+seed(),v=position.z;
      float u=fract(position.x+lamp.w+seed());
      vec2 axis=vec2(cos(a),sin(a));
      vec3 p=jet(u);
      float fan=nozzle.w*(1.+5.6*u*u);
      if(sprayScale<1.){
        float crest=1.-smoothstep(.0,.33,abs(u-.48));
        fan+=nozzle.w*crest*(1.+1.44*smoothstep(.06,.1,nozzle.w));
      }
      p.xz+=axis*(fan*v+.046*u*sprayScale);
      p.y+=sin(7.*a)*v*fan*.77;
      float size=(.047+.069*v)*(1.+nozzle.w*3.)*sprayScale;
      density=.81;
      if(v<.24){
        float age=fract(position.x+clock*(1.91+v));
        p=jet(1.);
        p.xz+=axis*age*(.31+v*1.23)*sprayScale;
        p.y+=age*(1.-age)*(.61+v*2.63)*sprayScale;
        density=1.-age*.7;
      }else if(sprayScale<1.&&nozzle.w>.08&&v>.46){
        // Twice the phase speed over half the flight, with a soft
        // hand-off at both ends. Vary the height of the broken crests.
        float age=fract(position.x+2.*lamp.w);
        p=jet(.5-arc.w/(8.*arc.y)+.5*(age-.5));
        p.xz+=axis*(.057+.51*age*v);
        p.y+=.17*sin(7.*a);
        size=v>.83?.64:.04+.052*position.x;
        density=(v>.83?.092:.92)*smoothstep(.0,.22,age)*(1.-smoothstep(.67,1.,age));
      }else if(v>.83){
        size=fan*3.5;
        density=.071+.035*dusk;
        if(sprayScale<1.)density*=.72;
      }else if(sprayScale<1.){
        size*=.63+.57*position.x;
        density*=.77+.23*sin(3.*a+u*12.);
      }
      vec4 eye=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*eye;
      gl_PointSize=clamp(size*pixels*.5*projectionMatrix[1][1]/max(.2,-eye.z),1.,96.);
      hue=mix(lamp.rgb,vec3(1.),.22+.53*position.x);
    }`,`
    varying float density;
    void main(){
      vec2 p=2.*gl_PointCoord-1.;
      float falloff=max(0.,1.-dot(p,p));
      gl_FragColor=vec4(hue,density*falloff*falloff*visibility);
    }`,true);
  return {group,arc,lamp,params,streams,spray,wakes};
}
