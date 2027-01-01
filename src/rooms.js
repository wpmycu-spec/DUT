// Campus interiors adapted from public photographs and the library tours. Coordinates are isolated from the outdoor map.
// All illustrations, the shelf spines and the view through the windows are drawn locally.
// The interior side of the static campus shader shares its lighting profile
// with the illustrated wood, stone and glass. Values are in room metres.
// uChamber = centre X, half width, half depth, height.
// uOpenings = sill height, lintel height, half span, mullion pitch.
function roomLightFieldGL(){return `
uniform vec4 uChamber;
uniform vec4 uOpenings;
uniform vec4 uRoomSun; // solar direction and direct transmission through cloud
float roomBand(float distanceFromCentre,float radius,float penumbra){
 return 1.0-smoothstep(radius-penumbra,radius+penumbra,abs(distanceFromCentre));
}
float roomBar(float position,float pitch){
 return abs(fract(position/pitch+.5)-.5)*pitch;
}
// Project the actual glazing pattern along a single, oblique beam. The
// illuminance falls off smoothly at the back of the room and in the reveals.
vec2 roomLightField(vec3 p,vec3 n,float low){
 float x=p.x-uChamber.x;
 bool tall=uChamber.x==5600.&&abs(x)<7.04;
 // Use the same sun as the street. As it passes parallel to a window,
 // the beam fades before it can switch sides. Warmth alone cannot tell
 // morning from evening. The tall central bay looks along the room axis.
 float k=uRoomSun.x<.0?-1.:1.;
 float incidence=tall?max(0.,-uRoomSun.z):abs(uRoomSun.x);
 vec4 window=tall?vec4(.18,11.5,6.83,1.7075):uOpenings;
 float width=uChamber.y;
 float offset=tall?x:p.z;
 float face=tall?-n.z:k*n.x;
 float d=tall?uChamber.z+p.z:width-k*x;
 float nearD=tall?max(0.,d):max(0.,width-(uChamber.x==6000.?x:abs(x)));
 if(window.z<.5||d<-.1)return vec2(0.);
 float leakage=roomBand(offset,window.z,.99);
 float skylight=leakage*(1.-smoothstep(.1,tall?21.:13.,nearD))*
   (.24+.56*max(n.y,0.)+.35*abs(face));
 float reach=0.;
 float transmission=uRoomSun.w*smoothstep(.04,.34,incidence);
 if(low<.5&&transmission>.001&&(k>0.||uChamber.x!=6000.)){
  float distanceToPane=d/max(incidence,.12);
  float fuzz=.028+.016*distanceToPane;
  float across=offset+distanceToPane*(tall?uRoomSun.x:uRoomSun.z);
  float sunY=p.y+distanceToPane*uRoomSun.y;
  float spread=roomBand(across,window.z,fuzz)*roomBand(sunY-(window.x+window.y)*.5,(window.y-window.x)*.5,fuzz);
  float mullion=roomBar(across+window.z,window.w);
  float trim=tall?roomBar(sunY,3.929):abs(sunY-mix(window.x,window.y,.79));
  spread*=.153+.847*smoothstep(.023,fuzz+.118,mullion);
  spread*=.332+.668*smoothstep(.019,fuzz+(tall?.442:.071),trim);
  float normal=max(0.,dot(n,uRoomSun.xyz));
  reach=transmission*spread*clamp(.196+.541*normal+.359*n.y+.293*face,0.,1.)*(1.-smoothstep(1.4,tall?16.1:11.52,d));
 }
 return vec2(skylight,reach);
}
// Sky bounced from the sills lifts the lit side of a room. Long tubes
// return a softer, warmer pool from above when the windows go dark.
vec3 interiorFill(vec3 p,vec3 n,float night,float warmth,float sky){
 float x=p.x-uChamber.x;
 float d=uChamber.y-abs(x);
 float rise=clamp(p.y/max(1.,uChamber.w),0.,1.);
 float strip=uChamber.x==5000.?2.07:uChamber.x==5200.?3.79:4.24;
 float tube=roomBand(roomBar(p.z,strip),.66,1.23);
 float top=smoothstep(.41,.971,rise);
 float glow=tube*(.086+.131*top)*(.38+.62*abs(n.y));
 vec3 floorLight=mix(vec3(.819,.842,.887),vec3(.857,.788,.715),night);
 vec3 ceiling=mix(vec3(.89,.9,.884),vec3(.89,.822,.737),night);
 vec3 lamp=vec3(1.,.855,.649)*(.18+.82*night);
 float windowLight=(1.-smoothstep(.1,5.88,d))*sky;
 vec3 bleed=mix(vec3(.69,.866,1.),vec3(1.,.644,.425),warmth);
 return mix(floorLight,ceiling,rise)+lamp*glow+bleed*windowLight*.207;
}

`}
function roomIlluminationGL(){return roomLightFieldGL()+`
// The seventh residence has one end window and two facing rows of bunks.
// Its opening and sun slope are shared with the light painted on the floor.
uniform vec2 uDormSun;
vec3 dormLight(vec3 lit,vec3 p,vec3 n,vec3 ray,float m){
 if(m==6.)return lit;
 vec3 q=vec3(p.x-6300.,p.y,p.z);
 float x=abs(q.x),z=abs(q.z),d=4.43+q.z;
 float day=1.-uNight;
 float join=1.-smoothstep(.0,.41,p.y);
 float corner=1.-smoothstep(.0,.56,min(max(2.51-x,abs(n.x)),max(4.43-z,abs(n.z))));
 float fill=(1.-smoothstep(.1,8.32,d))*(.52+.37*n.y-.31*n.z)*day;
 float bed=roomBand(z-1.465,1.225,.218)*smoothstep(1.13,1.75,x);
 float loft=roomBand(p.y-1.57,.213,.348)*(1.-smoothstep(1.74,1.86,p.y));
 float alcove=smoothstep(1.45,2.55,x)*(1.-smoothstep(1.09,1.89,p.y));
 float shade=1.-.158*join-.218*corner-bed*(.27*loft+.181*alcove);
 if(q.z>3.69){
  float rack=roomBand(x-1.593,.689,.073)*(1.-smoothstep(.68,.885,p.y));
  float gap=roomBar(p.y-.052,.233);
  shade*=1.-rack*(.315*smoothstep(3.94,4.324,q.z)+.125*(1.-smoothstep(.0,.083,gap)));
  float reveal=roomBand(x-.599,.016,.051)*roomBand(p.y-1.133,1.112,.064);
  float latch=roomBand(q.x-.486,.066,.024)*roomBand(p.y-.985,.157,.041);
  shade*=1.-.212*reveal-.224*latch*smoothstep(4.25,4.274,q.z);
 }
 vec3 col=lit*shade*vec3(.948,.964,.98);
 col+=lit*vec3(.247,.318,.423)*fill;
 if(uLow<.5&&d<6.5&&day>.22){
  vec2 uv=vec2(q.x-d*uDormSun.x,p.y+d*uDormSun.y);
  float pen=.052+.024*d;
  float window=roomBand(abs(uv.x)-.684,.586,pen)*roomBand(uv.y-1.684,1.019,pen);
  float bar=1.-roomBand(uv.y-2.267,.043,pen);
  float face=max(.0,dot(n,normalize(vec3(-uDormSun.x,uDormSun.y,-1.))));
  col+=lit*vec3(.45,.372,.245)*window*bar*face*day*(1.-.72*bed)*(1.-.66*uWeather.y);
 }
 if(m==2.||m==3.||m==5.){
  vec3 r=reflect(ray,n);
  float k=(q.z+4.43)/max(.018,-r.z);
  vec2 hit=q.xy+k*r.xy;
  float sheen=roomBand(hit.x,1.365,.703)*roomBand(hit.y-1.681,1.109,.622);
  col+=vec3(.67,.79,.91)*sheen*day*(m==3.?.196:.061);
  if(m==5.){
   float halo=1.-smoothstep(.04,.35,abs(fract(q.x+.48*q.y)-.5));
   col=mix(col,vec3(.463,.632,.678),.39)+.036*halo+.089*sheen;
  }else if(m==3.)col+=.101*smoothstep(-.212,.798,r.y);
 }
 return col;
}
vec3 roomLight(vec3 lit,vec3 p,vec3 n,vec3 rd,float m){
 if(m==6.)return lit;
 vec3 q=vec3(p.x-uChamber.x,p.y,p.z);
 float w=uChamber.y-abs(q.x),d=uChamber.z-abs(q.z);
 if(min(w,d)<-.22){
  // Grass under the open deck is outdoors even while the room is active.
  // Keep its existing grain through frost and in the shade of the planks.
  if(m==10.&&uChamber.x==5700.){
   lit*=vec3(1.)+uGrowth.x*vec3(.084,.097,-.034)+uGrowth.z*vec3(.285,-.052,-.18);
   lit=mix(lit,vec3(.68,.733,.792)+.87*(lit.g-.392),uGrowth.w);
   lit*=.68+.32*smoothstep(.34,3.97,-min(w,d));
  }
  return lit*mix(vec3(1.),vec3(.29,.41,.53),uNight);
 }
 float rim=min(max(w,abs(n.x)*1.3),max(d,abs(n.z)*1.3));
 float foot=1.-smoothstep(-.18,.41,p.y);
 float joint=1.-smoothstep(-.1,.93,rim);
 float ceiling=1.-smoothstep(.0,.54,max(uChamber.w-p.y,abs(n.y)*1.1));
 float contact=(1.-.14*joint)*(1.-.18*foot)*(1.-.16*ceiling);
 float level=clamp(p.y/uChamber.w,0.,1.);
 vec2 light=roomLightField(p,n,uLow)*(1.-uNight);
 vec3 cool=mix(vec3(.78,.928,1.22),vec3(1.17,.845,.598),uEvening);
 vec3 fill=mix(vec3(.916,.932,.971),vec3(1.05,1.047,1.04),level);
 float side=clamp(.51+.41*n.y+.21*n.z-.155*n.x,.0,1.);
 vec3 ambient=interiorFill(p,n,uNight,uEvening,light.x);
 vec3 rgb=lit*contact*fill*(.836+.192*side)*ambient;
 rgb+=lit*(light.x*.198*cool+light.y*mix(vec3(.434,.421,.387),vec3(.682,.412,.239),uEvening));
 if(uChamber.x==5000.){
  // Perforated black acoustic panels at the suspension grid.
  if(n.y<-.8&&p.y>3.997){
   vec2 grid=q.xz*vec2(.80645,.96618);
   float seam=min(roomBar(grid.x,1.),roomBar(grid.y,1.));
   vec2 perforation=q.xz*62.;
   float fade=1.-smoothstep(.45,1.,length(fwidth(perforation)));
   float hole=1.-smoothstep(.115,.37,length(fract(perforation)-.5));
   rgb*=.82+.2*smoothstep(.0,.04,seam)-.285*fade*hole;
   float halo=1.-smoothstep(.047,.265,roomBar(q.z,2.07));
   rgb+=vec3(.047,.057,.071)*halo*halo;
  }
  rgb+=lit*vec3(.033,.058,.105)*smoothstep(.68,3.94,p.y);
 }
 if(uChamber.x==5600.){
  float nearWall=abs(abs(q.x)-7.16);
  float ledge=roomBar(p.y,3.94);
  rgb*=1.-.29*(1.-smoothstep(.0,.8,ledge))*(1.-smoothstep(.0,1.25,nearWall));
  if(m==1.)rgb*=vec3(.745,.797,.927);
  // Letterbox light from the lower stack rooms reaches the soffit,
  // including the inward-facing lower edges of the dark brick bands.
  if(nearWall<2.4&&p.y<3.5){
   float bay=roomBar(p.z+2.88,5.76);
   float bounce=roomBand(bay,2.4,.428)*roomBand(nearWall,.85,1.42);
   rgb+=vec3(.089,.096,.112)*bounce*smoothstep(1.95,3.26,p.y)*max(-n.y,0.);
  }
 }
 if(m==3.||m==2.){
  // Broad, view-dependent responses on aluminium, oiled boards and brass.
  vec3 r=reflect(rd,n);
  float lobe=clamp(.46+.52*r.y+.11*r.x,.0,1.);
  lobe*=lobe;
  float fade=1.-clamp(abs(dot(n,rd)),0.,1.);
  float coat=lobe*(.29+.71*fade*fade);
  rgb+=vec3(.93,.96,1.)*coat*(m==3.?.193:.101);
  // Varnish on the 202 reading table reflects the courtyard opening.
  // Its width and position follow the eye, including at a seat.
  if(uChamber.x==5600.&&abs(q.x)<1.026&&abs(q.z)<4.4&&m==2.&&n.y>.94&&abs(p.y-.833)<.006){
   float fibres=no(q.xz*vec2(27.,1.63))-.5;
   rgb*=vec3(.885,.817,.873)*(.968+.076*fibres);
   float reach=(uChamber.z+q.z)/max(.004,-r.z);
   vec3 hit=q+r*reach;
   float glaze=roomBand(hit.x,6.93,1.66)*roomBand(hit.y-5.76,5.66,1.42);
   float x=hit.x+fibres*.32;
   float slats=.84+.16*smoothstep(.04,.53,roomBar(x,1.724));
   slats*=.74+.26*smoothstep(.073,.71,roomBar(hit.y+.27,3.94));
   vec3 colour=mix(vec3(.92,1.026,1.38),vec3(1.,.745,.465),uEvening);
   float band=1.-smoothstep(.0,4.23,abs(x));
   float clear=glaze*slats*(.074+.878*band)*(.148+.852*fade*fade)*(1.-.972*uNight);
   rgb=mix(rgb,colour,clear*(.947+.138*fibres));
  }
 }
 return rgb;
}
`}
function buildRooms(B,checkpoint){return assembleInStages(assembleRooms(B),checkpoint)}
function* assembleRooms(B) {
  const PI = Math.PI, TAU = 2 * PI, sides = [-1, 1], T = THREE;
  const ivory = '#f0e8d8', oak = '#bc8957', ash = '#574033', black = '#28343a',
    steel = '#8c9a9e', brass = '#c99855', jade = '#14695d', ink = '#12344a';
  let seed = 190227;
  const random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
  const pick = a => a[Math.floor(random() * a.length)];
  const entries = {}, rooms = new Map();
  // Keep small text atlases at native size. On phones only, paint large
  // drawings at 3/4 scale while retaining the original design coordinates.
  const compactRooms=typeof thinDevice!=='undefined'&&thinDevice;
  const paper = (w,h,scale=(compactRooms&&w*h>245760) ? .75 : 1) => {
    const canvas=document.createElement('canvas');
    canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
    const c=canvas.getContext('2d');
    if(scale!==1)c.scale(canvas.width/w,canvas.height/h);
    return c;
  };
  function rect(c,x,y,w,h,color) { c.fillStyle=color; c.fillRect(x,y,w,h); }
  function line(c,pts,color,w=1,close=false) {
    c.beginPath();
    pts.forEach(([x,y],i)=>i ? c.lineTo(x,y):c.moveTo(x,y));
    if(close)c.closePath();
    c.strokeStyle=color;c.lineWidth=w;c.stroke();
  }
  function path(c,pts,color) {
    c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    c.closePath();c.fillStyle=color;c.fill();
  }
  function dot(c,x,y,r,color) {
    c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=color;c.fill();
  }
  function text(c,s,x,y,h,color=ivory,align='center',weight=500,font='"Microsoft YaHei", sans-serif') {
    c.font=weight+' '+h+'px '+font;c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';c.fillText(s,x,y);
  }
  function gradient(c,x0,y0,x1,y1,...colors) {
    const g=c.createLinearGradient(x0,y0,x1,y1);
    colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));return g;
  }
  function texture(c) {
    const t=new T.CanvasTexture(c.canvas);
    t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
    return t;
  }
  function canvasMaterial(c) {
    return new T.MeshBasicMaterial({map:texture(c),side:T.DoubleSide,toneMapped:false});
  }
  // Paint static drawings only on entry, before their first draw.
  // Save the random stream so revisiting in a different order cannot change
  // the colour of a tree, a book spine or a shelf.
  const artwork=new WeakMap();
  function illustrated(paint) {
    const saved=seed;
    const material=new T.MeshBasicMaterial({side:T.DoubleSide,toneMapped:false});
    artwork.set(material,()=>{
      const old=seed;seed=saved;
      try{material.map=texture(paint());}
      finally{seed=old;}
    });
    return material;
  }
  // Only the current room occupies the isolated coordinate range. The
  // ceiling and window response use the same dimensions as shell/windows.
  const chamberProfile={value:new T.Vector4()},openingsProfile={value:new T.Vector4()};
  const roomDay={value:new T.Vector4()}; // darkness, warm light, low quality, season
  const roomSun={value:new T.Vector4(0,1,0,0)};
  const roomUniforms={uChamber:chamberProfile,uOpenings:openingsProfile,uRoomSun:roomSun,uRoomDay:roomDay};
  if(typeof uniforms!=='undefined')Object.assign(uniforms,roomUniforms);
  function daylightMaterial(material,kind) {
    // Reuse the campus grain for a near-field roughness response. The
    // mobile path uses just the painted map. No extra camera or render pass.
    material.customProgramCacheKey=()=>`reading-daylight-v3-${kind}`;
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,roomUniforms);
      if(kind==='window')Object.assign(shader.uniforms,{uVistaAir:vistaAir,uVistaGrowth:vistaGrowth});
      if(kind!=='window'&&typeof uniforms!=='undefined')shader.uniforms.uRoomGrain=uniforms.uGrain;
      shader.vertexShader='varying vec3 roomP;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        roomP=(modelMatrix*vec4(position,1.)).xyz;
      `);
      const common=roomLightFieldGL()+`
        varying vec3 roomP;
        uniform vec4 uRoomDay;
        uniform sampler2D uRoomGrain;
        // Intersect a reflected ray with the actual spacing of the lights.
        // A broad falloff gives the reflection a satin rather than mirror finish.
        float ceilingImage(vec3 p,vec3 r,float width){
          if(r.y<=.018)return 0.;
          float id=uChamber.x;
          float drop=id==5000.?.205:id==5100.?.96:id==5500.?.96:id==6500.?.45:id==6600.?.61:.17;
          vec2 q=p.xz+r.xz*max(0.,uChamber.w-drop-p.y)/r.y;
          float x=abs(q.x),z=q.y,a=width;
          if(x>uChamber.y||abs(z)>uChamber.z)return 0.;
          if(id==5000.)return roomBand(roomBar(z,2.07),.116,a)*(.61+.39*roomBand(roomBar(x-2.7,5.4),2.48,.16));
          if(id==5500.){
            if(x>6.48)return roomBand(x-11.088,.097,a)*roomBand(roomBar(z+5.86,4.41),1.82,a);
            return roomBand(roomBar(z+6.75,4.036)+x*.3114-2.018,.096,a);
          }
          if(id==6500.)return roomBand(roomBar(x-1.96,3.92),.086,a)*roomBand(roomBar(z,4.36),1.72,a);
          if(id==6600.)return roomBand(x-3.58,.157,a)*roomBand(z,9.92,a);
          vec4 lamp=id==5600.?vec4(3.98,4.64,.254,1.25):
             id==5100.?vec4(6.4,4.02,1.72,.222):vec4(4.81,3.79,1.38,.237);
          return roomBand(roomBar(x-(id==5600.?3.32:0.),lamp.x),lamp.z,a)*roomBand(roomBar(z,lamp.y),lamp.w,a);
        }
      `;
      const panes=kind==='window'?`
        // The two bands are the same panorama before and after leaf fall.
        // Alpha carries the transmitted light of individual windows.
        uniform vec4 uVistaGrowth;
        uniform vec3 uVistaAir; // overcast, mist, snow
        vec3 courtyard(sampler2D atlas,vec2 uv){
          float fade=clamp(uRoomDay.x,0.,1.);
          float warmth=uRoomDay.y*(1.-.74*uVistaAir.x);
          float cold=uVistaGrowth.w;
          vec2 st=vec2(uv.x,clamp(uv.y,.012,.988)*.5);
          vec4 view=texture2D(atlas,st+vec2(0.,.5));
          if(cold>0.)view=mix(view,texture2D(atlas,st),cold);
          vec3 col=view.rgb;
          // Keep mixed pixels on a crown edge close to the underlying
          // sky. Only green foliage receives the blossom / autumn tint.
          float other=max(col.r,col.b);
          float foliage=smoothstep(.007,.057,col.g-other)*smoothstep(.12,.278,uv.y);
          foliage*=smoothstep(-.016,.057,col.r-col.b+.034*col.g);
          float rose=smoothstep(.217,.602,(col.r-col.b)/(.03+col.g));
          float leaf=col.g+.026;
          vec3 spring=mix(col*vec3(1.029,1.133,.979),vec3(1.64,1.036,1.089)*(leaf+.044),rose);
          vec3 amber=mix(vec3(1.416,.391,.156),vec3(2.013,1.187,.219),rose);
          vec3 autumn=mix(col,leaf*amber,.712+.238*rose);
          col+=foliage*(uVistaGrowth.x*(spring-col)+uVistaGrowth.z*(autumn-col));
          // Cool the sky and admit a warmer pool of low light at the eaves.
          float elevation=smoothstep(.41,.961,uv.y);
          float sky=elevation*smoothstep(.04,.31,col.b-col.r);
          vec3 peach=vec3(1.093,.897,.751);
          col*=mix(vec3(.956,1.019,1.068),mix(peach,vec3(.731,.888,1.21),elevation),warmth);
          col+=vec3(.101,.029,.017)*warmth*(1.-elevation);
          float frost=uVistaAir.z*smoothstep(.21,.54,col.b)*(1.-elevation);
          col=mix(col,vec3(.699,.773,.83),.18*frost);
          float y=dot(col,vec3(.257,.656,.087));
          col=mix(col,y*vec3(.713,.792,.881)+.009,.79*uVistaAir.x);
          // Do not let a bright daytime sky survive into the blue hour.
          vec3 night=vec3(.0041,.011,.026)+col*vec3(.061,.103,.139);
          night+=vec3(.009,.023,.065)*(1.-elevation);
          night*=1.-.74*sky;
          col=mix(col,night,1.-pow(1.-fade,2.7));
          float windows=smoothstep(.06,.86,1.-view.a);
          vec3 emit=mix(vec3(.789,.483,.201),vec3(.746,.855,1.)*(1.-uVistaAir.x),step(.69,uv.y));
          col+=emit*windows*smoothstep(.081,.664,fade);
          vec3 mist=mix(vec3(.656,.737,.791),vec3(.052,.073,.101),fade);
          return mix(col,mist,.723*uVistaAir.y);
        }
      `:'';
      const light=kind==='window'?`
        // A view-dependent virtual backdrop behind the two side elevations.
        // Leave the open terrace dome and the separate Lingxi courtyard alone.
        if(abs(abs(lv.x)-uChamber.y+.06)<.034&&uOpenings.z>.1) {
          float face=sign(lv.x);
          float az=atan(ray.z*face,max(.001,abs(ray.x)));
          float origin=.5+face*.041+.057*sin(uChamber.x*.03);
          vec2 uv=vec2(origin+.219*az+(vMapUv.x-.5)*.099,
            clamp(.487+.806*ray.y+.015*(roomP.y-1.65),.012,.984));
          vec3 sky=courtyard(map,uv);
          vec3 inside=vec3(-ray.x,ray.y,ray.z);
          float shine=ceilingImage(lv,inside,.074);
          float rim=1.-abs(ray.x);rim*=rim;
          float bar=roomBar(lv.z+uOpenings.z,uOpenings.w);
          float edge=smoothstep(.014,.129,bar);
          vec3 tint=mix(vec3(1.231,1.274,1.327),vec3(1.301,.976,.836),uRoomDay.y);
          vec3 glazed=sky*mix(tint,vec3(.68,.81,1.07),darkness);
          glazed+=vec3(.91,.986,1.08)*((1.-darkness)*.033+rim*.047);
          glazed+=vec3(.97,.989,1.)*shine*(.107+darkness*.261+rim*.143);
          // At dusk the darkening pane picks up the opposite wall jambs.
          if(darkness>.1&&uRoomDay.z<.5){
            vec3 hit=lv+inside*(2.*uChamber.y/max(.001,abs(ray.x)));
            float mirror=roomBand(hit.z,uOpenings.z,.51)*roomBand(hit.y-uChamber.w*.5,uChamber.w*.5,.12);
            float jamb=roomBand(roomBar(hit.z+uOpenings.z,uOpenings.w),.177,.12);
            float reveal=1.-roomBand(hit.y-.5*(uOpenings.x+uOpenings.y),.5*(uOpenings.y-uOpenings.x),.079);
            glazed+=vec3(.98,.85,.704)*(.014+.091*max(jamb,reveal))*mirror*darkness;
          }
          diffuseColor.rgb=glazed*(.774+.226*edge);
        }else if(uChamber.x==5600.&&lv.z<-20.){
          // Lingxi's central opening is much taller than the side windows.
          // Tie the horizon to the courtyard floor behind the actual wings.
          float slope=ray.y/max(.001,-ray.z);
          vec2 uv=vec2(vMapUv.x,clamp(.522+.72*slope,.02,.97));
          vec3 sky=courtyard(map,uv);
          vec3 tint=mix(vec3(1.45,1.69,2.24),vec3(1.39,.958,.865),uRoomDay.y);
          diffuseColor.rgb=sky*mix(tint,vec3(.77,.88,1.076),darkness);
        }else diffuseColor.rgb=courtyard(map,vMapUv);`:`
        vec2 light=roomLightField(roomP,vec3(0.,1.,0.),uRoomDay.z)*(1.-darkness);
        vec3 cool=mix(vec3(.78,.968,1.22),vec3(1.29,.781,.528),uRoomDay.y);
        vec3 base=interiorFill(roomP,vec3(0.,1.,0.),darkness,uRoomDay.y,light.x);
        float desk=${kind==='desk'?'1.':'0.'};
        vec3 beams=mix(vec3(.993,.877,.696),vec3(1.32,.717,.329),uRoomDay.y);
        vec3 tone=base*base*(.806+desk*.184)+light.x*.342*cool+light.y*beams;
        if(uChamber.x==5000.&&desk>.5){
          // Three double-sided reading lamps per table. The shade
          // screens the brass column and throws light across both pads.
          float x=abs(lv.x)-3.484;
          x-=1.09*clamp(floor(x/1.09+.5),-1.,1.);
          float z=roomBar(lv.z-.58,3.95);
          float r2=x*x*3.87+(z-.145)*(z-.145)*3.09;
          float beam=(1.-smoothstep(.283,1.42,r2))/(1.+r2*1.67);
          float foot=1.-smoothstep(.092,.19,length(vec2(x,z)));
          tone+=vec3(.926,.685,.353)*beam*(.422+.631*darkness);
          tone*=1.-.46*foot;
        }
        float gleam=0.;
        if(uRoomDay.z<.5&&ray.y<-.01){
          vec3 r=vec3(ray.x,-ray.y,ray.z);
          float edge=1.-r.y;edge*=edge;
          bool timber=uChamber.x==5600.||desk>.5;
          vec2 scale=timber?vec2(.024,.31):vec2(.153);
          vec2 grit=texture2D(uRoomGrain,lv.xz*scale).rg-.5;
          float rough=.067+.114*edge+.184*(1.-desk)+grit.g*.069;
          tone*=1.+grit.x*.141+grit.g*.076;
          if(!timber)tone*=1.-.267*smoothstep(.224,.461,grit.y);
          if(uChamber.x==5600.&&abs(lv.x)<7.16){
            float seam=roomBar(lv.z+uChamber.z,.186);
            float fade=1.-smoothstep(.008,.066,fwidth(lv.z));
            float fibre=texture2D(uRoomGrain,lv.xz*vec2(.011,.116)).b-.5;
            tone*=vec3(1.035,.941,.908)*(1.+.246*fibre-.162*fade*roomBand(seam,.002,.0032));
          }
          float lamp=ceilingImage(lv,r,rough);
          if(uChamber.x==5000.&&desk>.5){
            // The inset writing pads are less specular than the wood trim.
            float pad=smoothstep(.012,.086,diffuseColor.g-diffuseColor.r);
            lamp*=1.-.616*pad;
          }
          float k=0.;
          bool atrium=uChamber.x==5600.&&abs(lv.x)<7.06;
          float lateral=(uChamber.y-sign(r.x)*lv.x)/max(.001,abs(r.x));
          float across=(uChamber.z+lv.z)/max(.001,-r.z);
          if(atrium&&across<lateral){
            vec3 hit=lv+r*across;
            k=roomBand(hit.x,6.74,rough*5.)*roomBand(hit.y-5.736,5.633,rough*4.);
            k*=.52+.48*roomBand(roomBar(hit.x-.853,1.7075),.72,rough);
            k*=.573+.427*smoothstep(.1,.72,roomBar(hit.y,3.929));
          }else if(uOpenings.z>.1){
            vec3 hit=lv+r*lateral;
            k=roomBand(hit.z,uOpenings.z,rough*3.)*
              roomBand(hit.y-.5*(uOpenings.x+uOpenings.y),.5*(uOpenings.y-uOpenings.x),rough*2.);
            k*=.58+.42*smoothstep(.05,.27,roomBar(hit.z+uOpenings.z,uOpenings.w));
          }
          float mask=clamp(.3+dot(diffuseColor.rgb,vec3(.44,.53,.32))+.484*desk,0.,1.);
          gleam=mask*(.059+.216*edge+.067*desk)*(.657*lamp+k*(1.-darkness)*.967);
        }
        diffuseColor.rgb=diffuseColor.rgb*tone+gleam*vec3(.883,.961,1.);
      `;
      shader.fragmentShader=common+panes+'\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        ${kind==='window'?'':'#include <map_fragment>'}
        {
          vec3 lv=roomP-vec3(uChamber.x,0.,0.);
          vec3 ray=normalize(roomP-cameraPosition);
          float darkness=uRoomDay.x;
          ${light}
        }
      `);
    };
    return material;
  }
  // Each texture is shared by every quad using it in a room.
  function batch() {
    const planes=new Map();
    function layer(mat) {
      let p=planes.get(mat);
      if(!p)planes.set(mat,p={xyz:[],uv:[],ix:[]});
      return p;
    }
    function quad(mat,verts,s=0,v=0,u=1,t=1) {
      const {xyz,uv,ix}=layer(mat),n=xyz.length/3;
      for(const a of verts)xyz.push(...a);
      uv.push(s,t,u,t,u,v,s,v);ix.push(n,n+1,n+2,n,n+2,n+3);
    }
    return {
      quad,layer,
      // Keep one pair of vertices per crease across a continuous spread.
      strip(mat,columns,v,t) {
        const {xyz,uv,ix}=layer(mat);
        for(let i=0;i<columns.length;i++){
          const [a,b,u]=columns[i],n=xyz.length/3;
          xyz.push(...a,...b);uv.push(u,t,u,v);
          if(i)ix.push(n-2,n,n+1,n-2,n+1,n-1);
        }
      },
      wall(mat,x,y,z,w,h,a=0,s=0,v=0,u=1,t=1) {
        const dx=Math.cos(a)*w/2,dz=-Math.sin(a)*w/2;
        quad(mat,[[x-dx,y+h/2,z-dz],[x+dx,y+h/2,z+dz],
          [x+dx,y-h/2,z+dz],[x-dx,y-h/2,z-dz]],s,v,u,t);
      },
      floor(mat,y,w,d) {
        quad(mat,[[-w/2,y,-d/2],[w/2,y,-d/2],[w/2,y,d/2],[-w/2,y,d/2]]);
      },
      commit(group) {
        for(const [material,{xyz,uv,ix}] of planes) {
          const g=new T.BufferGeometry();
          g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
          g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);
          group.add(new T.Mesh(g,material));
        }
        planes.clear();
      }
    };
  }
  // A few forked crowns provide porous silhouettes at the windows. Each
  // season uses the same limb positions. In winter bare trees and evergreen
  // accents both remain visible between the lecture buildings.
  // Draw each specimen once in leaf and once after leaf fall, using the
  // same branch stream. Interpolating the two never moves the trunk.
  function treeStudy(shape,bare) {
    const pine=shape===3,thin=shape===2;
    const twig=randomSeed(82641+shape*157),leaf=randomSeed(27173+shape*73);
    const c=paper(152,194,compactRooms?1:1.5);
    c.translate(0,14);
    const trunk=bare?'#635248':'#454037',branch=bare?'#534039':'#493a2b';
    const greens=pine?['#1c3934','#294e44','#4d7161',bare?'#cadae2':'#708b71']:
      shape===1?['#354423','#566c30','#829444','#b1bf69']:
        ['#1d3d2e','#385d37','#647d40','#91a254'];
    // Reuse a small cluster with a shaded heart and a ragged perimeter.
    const sprays=[];
    if(pine||!bare)for(let k=0;k<5;k++){
      const g=paper(48,42);
      sprays.push(g.canvas);
      const t=14+k%3;
      const shade=g.createRadialGradient(24,21,0,24,21,16.3);
      shade.addColorStop(0,greens[0]);shade.addColorStop(.7,greens[1]+'b7');
      shade.addColorStop(1,greens[1]+'00');
      dot(g,24,21,17,shade);
      for(let i=0;i<16;i++){
        const a=(i*.618+leaf()*.185)*TAU,r=Math.sqrt(leaf())*t;
        const u=24+Math.cos(a)*r,v=21+Math.sin(a)*r*.802;
        const tier=Math.floor((34-v)*.097+leaf()-.25);
        const tone=greens[Math.max(0,Math.min(3,tier))];
        g.beginPath();
        for(let j=0;j<9;j++){
          const x=u+leaf()*10-5,y=v+leaf()*8-4;
          const w=1.25+leaf()*2.426,h=pine?.847:1.27+leaf()*.849;
          g.moveTo(x-w,y);g.quadraticCurveTo(x,y-1.6*h,x+w,y-.28*h);
          g.quadraticCurveTo(x,y+1.31*h,x-w,y);
        }
        g.fillStyle=tone;g.fill();
      }
    }
    const crowns=[];
    function stem(x,y,u,v,w,r){
      const d=Math.max(.1,Math.hypot(u-x,v-y)),a=(y-v)/d,b=(u-x)/d;
      const half=w*.5;
      path(c,[[x-half*a,y-half*b],[x+half*a,y+half*b],
        [u+r*a,v+r*b],[u-r*a,v-r*b]],w>2.8?trunk:branch);
      if(w>1.71)line(c,[[x-.46*half*a,y-.46*half*b],[u-.56*r*a,v-.56*r*b]],'#ac987464',.74);
      if(bare&&Math.abs(b)>.49&&w>1.09)line(c,[[x,y-.46*w],[u,v-.96*r]],'#d9e5ef',.72);
    }
    let x=76,y=180;
    const lean=[.93,-.77,.28,-.15][shape];
    c.lineCap='round';c.lineJoin='round';
    const n=pine?15:11;
    for(let j=0;j<=n;j++){
      const t=j/n,v=121-108*t,u=x+lean+(twig()-.5)*(pine?1.81:4.31);
      const w=4.34*(1.-t)+.49;
      stem(x,y,u,v,j?w+.44:7.32,w*.5);
      if(!j)line(c,[[x-1.54,y],[u-1.06,v]],'#b8986b90',.979);
      x=u;y=v;
      for(const side of sides){
        const reach=(pine?47*(1-t)+3:(thin?28:45)*Math.min(1.,1.67*(1.-t)+.13))*(.53+.62*twig());
        const a=x+side*reach,b=y+(pine?(.47+twig()*.32)*reach-7:-(9+(thin?1.2:.749)*reach*twig()));
        const m=x+side*reach*(.32+.341*twig());
        const h=y+(b-y)*(.24+.47*twig())+(pine?6:twig()*17-8);
        const gauge=.494+(1-t)*(pine?1.17:2.19);
        stem(x,y,m,h,gauge,gauge*.342);
        stem(m,h,a,b,gauge*.696,.228);
        c.beginPath();
        for(let k=0;k<4;k++){
          const q=.29*k+.127*twig();
          const xx=m+(a-m)*q,yy=h+(b-h)*q;
          const reach=(pine?5:9)+twig()*(pine?8:16);
          const endX=xx+reach*(twig()*1.297-.382)*side;
          const endY=Math.max(-4,yy-reach*(pine?.47:.821));
          const joint=xx+(endX-xx)*.47+(twig()-.5)*7;
          const elbow=yy+(endY-yy)*(.34+.33*twig());
          c.moveTo(xx,yy);c.lineTo(joint,elbow);c.lineTo(endX,endY);
          c.moveTo(joint,elbow);
          c.quadraticCurveTo(joint-4*side,elbow-2,joint+9*twig()-5,endY-5*twig());
          if(sprays.length){
            const r=pine?13+leaf()*12:17+leaf()*16;
            crowns.push([sprays[Math.floor(leaf()*sprays.length)],endX-r*.5,endY-r*.39,r,r*.824]);
          }
        }
        c.strokeStyle=branch;c.lineWidth=.391+twig()*.421;c.stroke();
      }
    }
    for(const crown of crowns)c.drawImage(...crown);
    for(const spray of sprays)spray.width=spray.height=1;
    return c.canvas;
  }
  // Initialise the room view once. Recolour it under the same sun and
  // cloud front as the street without re-rasterising a panorama at dusk.
  function skyline(){
    const saved=seed,c=paper(1536,896,compactRooms?.625:1);
    for(const bare of [false,true]){
      c.save();
      if(bare)c.translate(0,448);
      c.beginPath();c.rect(0,0,1536,448);c.clip();
      drawView(c,bare);
      c.restore();
    }
    seed=saved;
    vista.map=texture(c);
  }
  function drawView(c,bare){
    seed=190227;
    const sky=bare?['#91b7d3','#cddce5','#e9e3cf']:['#6da9d9','#b8d5e1','#f7e5cc'];
    rect(c,0,0,1536,448,gradient(c,0,0,0,325,...sky));
    // Keep a clear zenith. Each degree of elevation occupies fewer
    // pixels near the top of the terrace dome than near the horizon.
    c.save();c.scale(1,.134);
    for(let i=0;i<80;i++) {
      const x=1536*random(),y=353+random()*628,r=random()*84+15;
      const patch=c.createRadialGradient(x,y,3,x,y,r*1.7);
      patch.addColorStop(0,'#fff8ed68');
      patch.addColorStop(1,'#fff8ed00');
      rect(c,x-r*2,y-r*2,r*4,r*4,patch);
    }
    c.restore();
    // Stars share the window mask, behind the skyline and branches.
    c.save();c.scale(1,.285);
    c.globalCompositeOperation='destination-out';
    for(let j=0;j<148;j++)dot(c,1536*random(),109+362*random(),.61+random()*1.22,'#000000ae');
    c.translate(1028,243);c.rotate(-.78);
    c.beginPath();c.arc(0,0,19,-PI/2,PI/2,true);
    c.bezierCurveTo(-12,11,-12,-11,0,-19);c.fillStyle='#000000ed';c.fill();c.restore();
    for(let i=0;i<3;i++) {
      const pts=[[0,449]];
      for(let x=0;x<=1540;x+=4)pts.push([x,181+37*i+Math.sin(x*.009+i*3)*30+
        Math.cos(x*.022+.6*i)*13+Math.sin(x*.047+i)*5+random()*4]);
      pts.push([1540,449]);path(c,pts,(['#a6bec7','#8caeaa','#6c9991'])[i]);
    }
    for(let i=0;i<12;i++) {
      const x=i*143-68,y=196+Math.floor(random()*78),w=96+random()*71;
      const wall=pick(['#dfc7aa','#dcd6bf','#b79580','#b77356','#aebcc2']);
      const cornice=bare?'#f0f0e8':'#78655c';
      rect(c,x+w*.49,y-12,19,17,wall);rect(c,x+w*.49-1,y-13,21,2,cornice);
      rect(c,x,y,w,171,wall);rect(c,x+w-19,y,19,171,'#52384467');
      if(i%3===1){
        path(c,[[x-4,y],[x+22,y-14],[x+w-27,y-14],[x+w+2,y]],'#893e33');
      }
      rect(c,x-3,y-4,w+5,5,cornice);rect(c,x,y,w,4,'#271a253c');
      for(let j=1;j<5;j++){
        const t=x+12+(w-24)*j/5;
        rect(c,t,y+4,1.08,156,'#412c2221');
        rect(c,t-1,y+4,1.08,156,'#ffebdc33');
      }
      rect(c,x+2,y-1,1.47,150,'#645d58a1');
      rect(c,x+w-3,y+2,1.73,151,'#534744c2');
      for(let f=y+8;f<345;f+=20){
        rect(c,x-1,f+13,w+2,1.66,'#fff9e393');
        for(let k=5;k<w-8;k+=13) {
          rect(c,x+k,f,9,13,'#524944');
          rect(c,x+k+1,f+1,7,11,pick(['#3c5668','#435a61','#7598b1','#60819b']));
          if(random()<.48){
            c.globalCompositeOperation='destination-out';
            rect(c,x+k+1,f+1.1,7,10.8,random()<.39?'#00000086':'#000000de');
            c.globalCompositeOperation='source-over';
          }
          rect(c,x+k-1,f+13,11,1,'#5c4d4267');
          rect(c,x+k+4,f,1,12,'#dddcd47f');rect(c,x+k,f+4,9,1,'#dbded18a');
        }
      }
    }
    const trees=[0,1,2,3].map(k=>treeStudy(k,bare));
    rect(c,0,335,1536,113,gradient(c,0,335,0,448,
      ...(bare?['#bdceda','#e6edf0']:['#56723e','#829944'])));
    rect(c,0,387,1536,13,bare?'#a6b4b6':'#a59e88');
    rect(c,0,387,1536,2,'#cec8ad');
    for(let x=0;x<1536;x+=22){
      line(c,[[x,389],[x+(x-768)*.013,400]],'#60534059',.562);
    }
    const old=seed;
    for(let k=0;k<3721;k++){
      const x=random()*1536,y=random()*104+342;
      if(y<387||y>400)rect(c,x,y,.944+random()*8,1.41,k%2?'#31433129':'#f5f4c226');
    }
    seed=old;
    for(let j=0;j<86;j++){
      const x=j*18,y=333+4*Math.cos(j*.38);
      rect(c,x,y,18,14,bare?'#687e79':'#365a34');
      rect(c,x,y,18,4,bare?'#e9e8e3':'#779344');
    }
    for(let k=0;k<3;k++){
      // Do not draw a straight band of mist across the gaps above the hills.
      const veil=k?'#cde5e8':'#d9e9e9';
      rect(c,0,120,1536,328,gradient(c,0,120,0,180,veil+'00',veil+(k?'11':'32')));
      const pitch=49+41*k;
      for(let i=0;i*pitch<=1580;i++){
        const x=i*pitch+random()*pitch*.76-29;
        const base=355+49*k+random()*17;
        const h=(.62+.71*random())*(98+84*k);
        const w=h*(.621+.317*random());
        c.save();c.translate(x,base);c.scale(i%2?1:-1,1);
        c.beginPath();c.ellipse(8,0,w*.177,h*.017,.02,0,TAU);
        c.fillStyle='#1620206e';c.fill();
        const sign=i%2?-1:1;
        line(c,[[0,0],[-w*.114*sign,h*.019],[-w*.273*sign,h*.026]],'#2326305c',w*.031);
        c.beginPath();c.ellipse(-w*.261*sign,h*.037,w*.184,h*.014,.013,0,TAU);
        c.fillStyle='#252e3858';c.fill();
        c.drawImage(pick(trees),-w*.5,-h,w,h);
        c.restore();
      }
    }
    for(const tree of trees)tree.width=tree.height=1;
    // Blend the zenith on the terrace dome.
    rect(c,0,0,1536,67,gradient(c,0,0,0,67,sky[0],sky[0]+'aa',sky[0]+'00'));
  }
  const vista=daylightMaterial(new T.MeshBasicMaterial({side:T.DoubleSide,toneMapped:false}),'window');
  const vistaAir={value:new T.Vector3()};
  const vistaGrowth=typeof uniforms!=='undefined'&&uniforms.uGrowth||{value:new T.Vector4(0,1,0,0)};
  // Ground texture uses the same footprint as player collision. Soft contact
  // shadows are drawn into the tile pattern rather than individual decal meshes.
  const grains=new Map();
  let contactStamp;
  function floorPlan(w,d,kind,res) {
    // A tabletop or wall contributes just a footprint to the plan. Record
    // its ink in placement order and rasterize only when a visitor enters.
    const marks=[],decorate=fn=>marks.push(fn);
    const c={fillRect(x,z,w,d){
      const tint=this.fillStyle;
      decorate(ctx=>rect(ctx,x,z,w,d,tint));
    }};
    function paint(){
      const c=paper(res,res,1);
      c.setTransform(res/w,0,0,res/d,res/2,res/2);
      const colors={
        oak:['#856e60','#aa8766','#bd9c7d','#caab8b','#b4906e','#bf9b77','#ad896b'],
        lab:['#657672','#899c98','#849893','#819891','#8b9c96'],
        class:['#a39786','#c5b7a3','#bcae9c','#bdac99'],
        hall:['#a59f90','#ded5bf','#d8d0bc','#ded4c8'],
        quartz:['#9e9b94','#dedace','#e0dcd3','#e1ded5','#dedbcf','#e1dbcd'],
        dark:['#34393a','#565957','#595954','#525755']
      }[kind];
      const timber=kind==='oak';
      rect(c,-w/2,-d/2,w,d,colors[0]);
      const tiles=colors.slice(1);
      const tw=timber?1.35:kind==='dark'?1.45:kind==='quartz'?.812:kind==='lab'?1.214:1.08;
      const td=timber?.186:tw;
      for(let z=-d/2;z<d/2;z+=td){
        for(let x=-w/2-(timber?random()*tw:0);x<w/2;x+=tw){
          rect(c,x,z,tw-.009,td-.009,pick(tiles));
          rect(c,x,z,tw-.008,.011,timber?'#fff1bd47':'#fff7df55');
          if(timber){
            rect(c,x,z+td-.018,tw-.01,.009,'#46291056');
            if(random()<.36){
              c.save();c.translate(x+.21+random()*.86,z+.047+random()*.086);c.scale(1,.29);
              for(let j=0;j<3;j++)dot(c,0,0,.084-.027*j,j===1?'#ffeac92a':'#54311936');
              c.restore();
            }
          }
        }
      }
      if(!grains.has(timber)){
        const prior=seed;seed=timber?32891:19372;
        const size=compactRooms?272:448,grain=paper(size,size,1);
        if(timber){
          for(let i=0;i<4200;i++){
            const x=random()*size,y=random()*size;
            rect(grain,x,y,random()*42+2,.32+random()*.9,pick(['#331c0d16','#6036121f','#ffdfa020','#f6dca127']));
          }
        }else{
          // Small chips read as flecks in the polished library terrazzo,
          // instead of the same perfectly uniform slab repeated to the walls.
          for(let i=0;i<11800;i++){
            const x=random()*size,y=random()*size,r=.38+random()*1.75;
            rect(grain,x,y,r,.65+r*.365,pick(['#2416074d','#fffdf475','#86725854','#8b735242','#42332827']));
          }
        }
        seed=prior;grains.set(timber,grain.canvas);
      }
      const chip=grains.get(timber);
      c.save();c.globalAlpha=timber?.9:kind==='lab'?.29:kind==='dark'?.41:.48;
      for(const sx of sides)for(const sz of sides){
        c.save();c.scale(sx,sz);
        c.drawImage(chip,0,0,w*.5,d*.5);c.restore()
      }
      c.restore();
      for(const draw of marks)draw(c);
      return c;
    }
    const shade=(x,z,a,b,r=.55,alpha=.23)=>decorate(c=>{
      c.save();
      const layer=kind==='quartz'||kind==='hall'?.83:1.;
      c.translate(x+.046,z+.04);
      c.scale(a*.61+r*.51,b*.63+r*.55);
      const soft=c.createRadialGradient(0,0,.21,0,0,1);
      soft.addColorStop(0,'rgba(42,31,25,'+alpha*1.4*layer+')');
      soft.addColorStop(.61,'rgba(36,26,21,'+alpha*.8*layer+')');
      soft.addColorStop(1,'rgba(38,25,21,0)');
      rect(c,-1,-1,2,2,soft);c.restore();
      for(let i=0;i<6;i++)rect(c,x-a/2-r*i/12,z-b/2-r*i/12,a+r*i/6,b+r*i/6,'rgba(31,32,33,'+(alpha*.058)+')');
    });
    // Local occlusion at the actual foot of a table, stool, stand or pier.
    // The raster stamp is shared, and never creates a decal mesh or a GPU map.
    const contact=(x,z,rx,rz=rx,opacity=.69)=>decorate(c=>{
      if(!contactStamp){
        const stamp=paper(48,48),g=stamp.createRadialGradient(24,24,1,24,24,24);
        g.addColorStop(0,'#170f0bfa');g.addColorStop(.27,'#180e0bcb');
        g.addColorStop(.46,'#1e14115b');g.addColorStop(1,'#251c1a00');
        rect(stamp,0,0,48,48,g);contactStamp=stamp.canvas;
      }
      c.globalAlpha=opacity;
      c.drawImage(contactStamp,x-rx,z-rz,2*rx,2*rz);
      c.globalAlpha=1;
    });
    for(const s of sides) {
      shade(0,s*d/2,w,.08,.9,.37);shade(s*w/2,0,.08,d,.9,.37);
    }
    return {c,shade,contact,decorate,paint};
  }
  function shell(id,X,w,d,h,kind,wall,accent,entry=4.1) {
    const terrace=id==='shuiyi',front=terrace?2.24:-d/2;
    const a=w/2,l=d/2,b=B.frame(X,0,0,0),planes=batch(),floor=floorPlan(w,d,kind,compactRooms?448:X>=5600?512:768);
    const root=new T.Group();root.position.x=X;
    root.name='凌水 · '+id;root.visible=false;
    // Keep collision and entry data live, but attach only the current
    // interior to the render tree. Hidden groups otherwise still receive
    // Three's recursive world-matrix update on every outdoor frame.
    B.add(root);
    const room={X,root,host:root.parent,updates:[],materials:new Set(),
      profile:new T.Vector4(X,a,l,h),openings:new T.Vector4(0,0,0,1)};
    if(room.host)room.host.remove(root);
    rooms.set(X,room);
    const tick=fn=>room.updates.push(fn);
    const block=(x,z,W,D)=>{b.block(x,z,W,D);floor.shade(x,z,W,D);};
    b.box(0,-.085,0,w+.24,.16,d+.24,wall);
    b.box(0,h+.13,(l+front)/2,w+.3,.26,l-front+.32,kind==='dark'?'#303e46':kind==='quartz'?'#20232a':ivory);
    const floorMat=id==='shuiyi'?illustrated(floor.paint):daylightMaterial(illustrated(floor.paint),'floor');
    planes.floor(floorMat,.002,w,d);
    for(const s of sides) {
      b.box(s*(a+.12),h/2,(l+front)/2,.24,h,l-front+.45,wall);
      if(id!=='lingread'&&!terrace||s>0)b.box(0,h/2,s*(l+.13),w,h,.26,wall);
      b.box(s*(a-.035),.1,(l+front)/2,.07,.2,l-front,accent);
      if(!terrace||s>0)b.box(0,.105,s*(l-.035),w,.21,.07,accent);
      // Meeting a friend looks for clear space up to six metres away.
      // Keep the original inner face and block the otherwise empty exterior
      // so a candidate on the other side of a wall is never chosen.
      b.block(s*(a+5.975),0,12,d+24);
      b.block(0,s*(l+5.975),w+24,12);
    }
    // A real pair of glazed doors, with the interaction just inside the threshold.
    const door=b.frame(0,l-.12,PI);
    door.box(0,1.56,0,3.35,3.12,.2,accent,0,'metal');
    for(const s of sides) {
      door.box(s*.758,1.47,.12,1.47,2.88,.08,black,0,'metal');
      door.box(s*.758,1.64,.17,1.31,2.23,.07,'#67838a',0,'glass');
      door.box(s*.758,.29,.185,1.3,.38,.08,steel,0,'metal');
      door.box(s*.758,1.23,.214,1.31,.105,.027,ivory);
      door.rod([s*.22,1.02,.31],[s*.22,1.68,.31],.027,brass);
      for(const y of [1.04,1.65])door.rod([s*.22,y,.2],[s*.22,y,.31],.024,brass);
    }
    door.box(0,3.45,.13,1.85,.43,.085,jade,0,'lit');
    door.sign(0,3.45,.20,1.6,.25,'返 回 校 园   EXIT','#fff');
    rect(floor.c,-1.82,l-1.88,3.64,1.86,accent);
    b.portal(0,l-1,'返回校园','exit');
    entries[id]={x:X,z:l-entry,yaw:0,
      ceiling:(x,z)=>terrace&&z<2.05?Infinity:h-(id==='class'?.87:id==='future'?.55:id==='haiyu'?.49:.31)};
    function windows(side,count,span,base=.9,top=h-.72) {
      const H=top-base,m=(base+top)/2,dx=side*(a-.06),yaw=-side*PI/2;
      room.openings.set(base,top,span/2,span/count);
      planes.wall(vista,dx,m,0,span,H,yaw);
      for(const y of [base,top])b.box(side*(a-.19),y,0,.4,.12,span+.5,ivory);
      for(let j=0;j<=count;j++) {
        const z=-span/2+j*span/count;
        b.box(side*(a-.16),m,z,.24,H,.085,accent,0,'metal');
        if(j%3===0)b.box(side*(a-.215),h/2,z,.46,h,.27,wall);
      }
      b.box(side*(a-.15),top-H*.21,0,.16,.06,span,accent,0,'metal');
      for(let k=0;k<4;k++)b.box(side*(a-.24),top-.13-k*.112,0,.265,.038,span,'#d5c6a9');
    }
    function panel(x,z,W,D,y=h-.2,tint='#fff1cc') {
      b.box(x,y,z,W,.095,D,black,0,'metal');
      b.box(x,y-.055,z,W-.11,.04,D-.105,tint,0,'lit');
    }
    function close(install) {
      planes.commit(root);
      if(api.seats||api.meals)installDining(api);
      install?.();
      root.traverse(o=>{
        if(o.material)room.materials.add(o.material);
        o.updateMatrix();o.matrixAutoUpdate=false;
      });
    }
    function chair(x,z,side,tint=0xffffff){
      (api.seats??=[]).push(new T.Matrix4().makeRotationY(side<0?PI:0).setPosition(x,0,z));
      (api.dyes??=[]).push(new T.Color(tint));
    }
    const api={id,b,a,l,X,h,w,d,root,planes,floor,windows,block,panel,tick,close,chair};
    return api;
  }

  function fern(R,x,z,h=1.55,y0=0) {
    const b=R.b.frame(x,z,0,y0),r=h*.18;
    b.cyl(0,r*.94,0,r,r*.74,r*1.88,'#b46849',12);
    b.cyl(0,r*1.84,0,r*1.06,r*1.06,r*.15,ivory,12);
    b.cyl(0,r*1.93,0,r*.94,r*.94,.035,ash,12);
    R.block(x,z,1.75*r,1.75*r);
    const greens=['#306c48','#569258','#759858','#3b7656'];
    for(let i=0;i<16;i++) {
      const a=i*2.39996,sz=h*(.52+.44*random()),d=(1.2-sz/h)*h*(.3+random()*.35),
        u=Math.sin(a),v=Math.cos(a),w=r*(.21+.3*random());
      const end=[u*d,sz,v*d],k=[u*.55*d,sz+.01,v*.55*d],base=[0,r*1.9,0];
      for(const s of sides) {
        const mid=[u*d*.56+w*v*s,sz*.91,v*d*.56-w*u*s];
        b.face([base,mid,k],greens[(i+(s>0?1:2))%4],'flat');
        b.face([k,mid,end],greens[(i+(s>0?1:2))%4],'flat');
      }
    }
  }
  function book(b,x,y,z,w=.34,d=.24,yaw=0,open=false) {
    const p=b.frame(x,z,yaw,y);
    if(!open) {
      p.box(0,.024,0,w-.013,.043,d-.01,'#f1e5c8');
      p.box(0,.05,0,w,.009,d,pick(['#526b78','#915941',jade,'#d4a95b']));
      p.box(-w*.49,.025,0,.014,.047,d,ink);
    } else {
      for(const s of sides) {
        p.beam([0,.066,0],[w*.48*s,.033,0],d+.025,.055,'#e9dcc0','stone');
        for(let j=0;j<6;j++) {
          const Z=-d*.34+j*d*.126;
          const e=j===5?.228:.382;
          p.beam([s*w*.046,.094,Z],[s*w*e,.097-e*.069,Z],.005,.002,'#928c77','flat');
        }
      }
      p.box(0,.018,0,w,.02,d+.02,ash,0,'wood');
      p.box(.008,.097,d*.055,.019,.005,d*.97,'#bd4d34');
    }
  }
  // A 27 × 18 cm slip cut from a red-edged envelope. Paint only the page
  // in the active room, like the other small drawings on the desks.
  function pencilledNote(R,id,x,y,z,angle) {
    const art=illustrated(()=>{
      const c=paper(216,144),red='#ae392a',blue='#173c50';
      rect(c,0,0,216,144,'#795844');
      rect(c,1,1,213,141,gradient(c,0,8,34,143,'#ecce95','#fff1ca','#fae3ad'));
      for(let k=0;k<5;k++)rect(c,16,29+k*23,198,1,'#849ca666');
      rect(c,5,1,11,141,red);
      rect(c,19,1,1.8,141,red);
      path(c,[[194,141],[214,120],[214,142]],'#d0ac76');
      line(c,[[194,141],[213,120]],'#b28a58',1.3);
      c.lineJoin='round';c.lineCap='round';
      c.transform(1,-.032,-.075,1,6,4);
      const write=(s,u,v,h,col=blue)=>text(c,s,u,v,h,col,'center',700,'"KaiTi","STKaiti",serif');
      if(id==='moment'){
        line(c,[[38,62],[108,64],[193,62]],blue,4);
        line(c,[[114,14],[116,57]],red,4);
        path(c,[[108,43],[124,43],[116,61]],red);
        write('2 kN',164,31,28,red);
        for(const u of [53,178]){
          line(c,[[u-11,79],[u,64],[u+12,79]],blue,3,true);
          write('1 kN',u+2,107,31);
        }
      }else if(id==='arch'){
        const top=t=>67-43*4*t*(1-t);
        line(c,Array.from({length:19},(_,i)=>[37+i*8.8,top(i/18)]),blue,4);
        for(let j=1;j<8;j++)line(c,[[37+j*19.8,top(j/8)],[38+j*19.8,68]],blue,2);
        line(c,[[33,67],[124,69],[199,67]],blue,4);
        write('+ 2 瓶',115,105,42,red);
      }else{
        line(c,[[39,23],[90,23],[90,56],[39,56]],red,3,true);
        line(c,[[39,23],[65,43],[90,23]],red,3);
        write('602',157,37,31,red);
        write('给未来的我',116,89,34);
        line(c,[[34,115],[102,117],[195,114]],red,2);
      }
      return c;
    });
    const u=Math.cos(angle),v=Math.sin(angle);
    R.planes.quad(art,[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>{
      const dx=.135*a*u-.09*b*v,d=.135*a*v+.09*b*u;
      return id==='moment'?[x+dx,y-d,z]:[x+dx,y,z+d];
    }));
  }
  // Six portrait pages above four rows of seat labels. They share the
  // original 512-square atlas. Keep type close to the aspect of a real page.
  let studyArt;
  function studyAtlas() {
    const c=paper(512,512,1);
    const titles=['简支梁的弯曲','解题步骤','材料力学笔记','课堂例题','工程力学实验','实验记录'];
    const red='#a33e30',note=(label,u,v,tone=ink,size=11)=>text(c,label,u,v,size,tone,'left');
    for(let page=0;page<6;page++){
      const right=page%2;
      c.save();c.translate(170*(page%3),192*Math.floor(page/3));
      const tint=c.createLinearGradient(right?0:170,0,right?170:0,0);
      tint.addColorStop(0,'#957a54');tint.addColorStop(.063,'#dfcfb1');
      tint.addColorStop(.21,right?'#f7ebcd':'#fff6dd');
      tint.addColorStop(1,['#f2e6cb','#e9e4d2','#f5e9ce'][page>>1]);
      rect(c,0,0,170,192,tint);
      if(page<2)rect(c,right?0:166,0,4,192,red);
      const left=right?21:14;
      text(c,titles[page],left,24,15,ink,'left',600);
      rect(c,left,37,133,1,'#82613b6a');
      text(c,page+13,right?147:20,176,10,ash);
      if(page===0){
        // Point load at midspan and the corresponding bending moment.
        line(c,[[29,79],[137,79]],ink,3);
        for(const a of [29,137])line(c,[[a,81],[a-7,92],[a+7,92]],ink,1.6,true);
        line(c,[[83,46],[83,71]],red,2);
        path(c,[[83,77],[87,69],[79,69]],red);
        note('F',91,56,red);note('A',14,76);note('B',143,76);
        line(c,[[29,98],[137,98]],ash,1);note('L',80,106);
        line(c,[[29,120],[83,152],[137,120]],jade,2,true);
        note('M',13,123,jade);note('FL/4',72,129,jade,10);
      }else if(page===3){
        note('矩形梁的正应力分布',21,54);
        rect(c,30,77,34,60,'#68889257');
        line(c,[[30,77],[64,77],[64,137],[30,137]],ink,1.5,true);
        line(c,[[21,107],[152,107]],ink,1);
        path(c,[[111,107],[79,77],[111,77]],'#b14b40bb');
        path(c,[[111,107],[143,137],[111,137]],jade);
        note('压',118,82,red);note('拉',94,133,jade);note('中性轴',28,152);
        line(c,[[62,152],[71,145],[71,108]],jade,1);
      }else if(page===5){
        const records=[['次序','F/N','δ/mm','ε/με'],['1','10','0.18','80'],
          ['2','20','0.35','159'],['3','30','0.53','239'],['4','40','0.71','321']];
        rect(c,20,51,136,20,'#789b9547');
        for(let n=0;n<6;n++)rect(c,20,51+20*n,137,1,'#9a8e75');
        for(let n=0;n<5;n++)rect(c,20+34*n,51,1,101,'#9a8e75');
        records.forEach((row,a)=>row.forEach((v,b)=>text(c,v,37+34*b,61+20*a,10,a?jade:ink)));
      }else if(page===4){
        line(c,[[37,58],[37,143],[150,143]],ink,1.5);
        note('δ / mm',14,49,ink,9);note('F / N',126,167,ink,9);
        for(let n=1;n<=4;n++){
          const u=37+27*n,v=143-20*n;
          rect(c,37,v,112,1,'#59686840');rect(c,u,62,1,81,'#59686840');
          note(n*10,u-5,152,ink,9);note((.18*n).toFixed(2),12,v,ink,9);
        }
        const curve=[0,.18,.35,.53,.71].map((d,n)=>[37+27*n,143-80*d/.72]);
        line(c,curve,jade,2);
        for(const [u,v] of curve.slice(1))dot(c,u,v,2.6,red);
      }else{
        const rows=right?['跨中受集中力 F，梁长 L。','两支座反力均为 F / 2。','取左半跨，0 ≤ x ≤ L/2。','M(x) = F x / 2','跨中弯矩最大','M = F L / 4']:
          ['纯弯曲时，横截面','仍保持平面。','正应力沿高度线性变化。','中性轴上正应力为零。','σ = −M y / I','矩形截面  I = b h³ / 12'];
        const mark=right?5:4;
        rect(c,left-1,49+19*mark,69,12,'#edc4326e');
        rows.forEach((v,t)=>note(v,left,55+19*t,t===mark?red:ink));
      }
      c.restore();
    }
    for(let j=0;j<48;j++) {
      const x=j%12*42,y=384+Math.floor(j/12)*32;
      rect(c,x,y,42,32,ink);rect(c,x+2,y+2,38,28,'#dac198');rect(c,x+3,y+3,36,26,jade);
      text(c,String(j+1).padStart(2,'0'),x+21,y+17,23,'#fff8e1','center',650);
    }
    return c;
  }
  function studySeat(R,id,desk,row,col,x,y,z,yaw) {
    const seats=entries[R.id].seats??=[];
    seats[id-1]={id,desk,row,col,x:R.X+x,y,z,yaw};
    const q=R.b.frame(x,z,yaw,y),side=R.id==='lingread'&&id<=18;
    const depth=side?.462:.449;
    const base=R.id==='lingread'&&!side?.824:.833;
    if(R.id==='future')q.box(0,.803,depth,.434,.058,.29,id%2?ink:jade,0,'flat');
    // Pick a different book, opening and angle at each place without
    // advancing the room seed. Keep clear of the centre table sockets.
    const phase=id*2.4+R.X,turn=sin(phase),bias=cos(1.76*phase),lift=sin(2.64*phase);
    const edition=(id+row+Math.floor((id-1)/6)+R.X/100)%3;
    const w=.182+.009*turn,d=side?.111+.003*bias:.119+.005*bias;
    const book=q.frame(.007*bias,depth+(side?-.023:.005*turn),(side?.033:.066)*lift,base);
    book.box(0,.0045,0,2*w+.014,.009,2*d+.012,[ink,'#8c4435',jade][edition],0,'wood');
    const art=studyArt??=illustrated(studyAtlas);
    const crease=.032+.006*lift;
    for(const s of sides) {
      // The same profile closes the fore edge and carries the printed page.
      // Let the thicker half of the paper block carry the higher shoulder.
      const high=crease+.016+.005*s*bias,low=.031+.005*lift+.01*s*bias;
      const arc=[[0,crease],[.156,high-.003],[.436,high],[1,low]];
      const rim=z=>arc.map(([r,h])=>book.wp([s*w*r,h,z]));
      const far=rim(d),near=rim(-d);
      for(const end of sides){
        const z=end*d,stack=(end>0?far:near).slice();
        stack.push(book.wp([s*w,.009,z]));
        if(end*s>0)stack.reverse();
        polygonFace([book.wp([0,.009,z]),...stack],'#dfd1b4','stone');
      }
      book.face([[s*w,.009,s*d],[s*w,.009,-s*d],[s*w,low,-s*d],[s*w,low,s*d]],'#d3c3a6');
      const page=2*edition+(s<0?1:0),top=1-192*Math.floor(page/3)/512;
      const start=170*(page%3)+(s>0?169:1),columns=[];
      for(let i=0;i<arc.length;i++){
        far[i][0]-=R.X;near[i][0]-=R.X;
        columns[s>0?3-i:i]=[far[i],near[i],(start-s*168*arc[i][0])/512];
      }
      R.planes.strip(art,columns,top-191/512,top-1/512);
    }
    if(edition===0){
      const ribbon=(h,z,k)=>[[-.0035+k,h,-d-z],[.0035+k,h,-d-z]];
      const [a,b]=ribbon(crease,.0005,0),[c,e]=ribbon(.01,.006,.003),[f,g]=ribbon(.003,.015,.006);
      book.face([a,b,e,c],'#a0382a','flat');book.face([c,e,g,f],'#9e3527','flat');
    }
    const u=(id-1)%12*42,v=128-Math.floor((id-1)/12)*32;
    const tag=(a,b)=>{
      const p=q.wp([a,base+(R.id==='future'?-.057:.003),depth+b]);p[0]-=R.X;return p;
    };
    R.planes.quad(art,[tag(.363,.055),tag(.245,.055),tag(.245,-.035),tag(.363,-.035)],
      (u+1)/512,(v-31)/512,(u+41)/512,(v-1)/512);
  }
  function laptop(b,x,y,z,a=0) {
    const p=b.frame(x,z,a,y);
    p.box(0,.016,0,.376,.032,.25,'#adb9bf',0,'metal');
    p.box(0,.034,-.025,.335,.008,.131,'#38434c');
    p.box(0,.034,.077,.108,.006,.048,'#798a93');
    p.box(0,.15,-.116,.37,.245,.023,'#283740',0,'metal');
    p.box(0,.15,-.102,.35,.222,.007,'#b1d9d7',0,'lit');
    p.box(-.125,.15,-.095,.095,.22,.005,'#45667c');
    for(let j=0;j<4;j++)p.box(.04,.209-j*.028,-.093,.156-(j%2)*.047,.009,.004,'#477d8a');
  }
  function ring(b,x,y,z,r,n,color,width=.045) {
    for(let j=0;j<n;j++) {
      const a=TAU*j/n;
      b.box(x+Math.sin(a)*r,y,z+Math.cos(a)*r,Math.tan(PI/n)*2*r+.008,width,width,color,a,'lit');
    }
  }
  function visibleFurniture(R,ranges){
    // Compact visible transforms in order. Retain the previous resolution
    // across a narrow band when walking along the desk edges.
    const groups=[];
    function track(items,meshes,offset,radius,colours){
      const levels=meshes.map(mesh=>{
        if(colours){
          colours.forEach((c,i)=>mesh.setColorAt(i,c));
          mesh.instanceColor.setUsage(T.DynamicDrawUsage);
        }
        mesh.computeBoundingSphere();
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        return {mesh,ids:items.slice(),used:0,dirty:false};
      });
      groups.push({levels,items,colours,offset,radius,near:new Uint8Array(items.length)});
    }
    const frustum=new T.Frustum(),projection=new T.Matrix4(),ball=new T.Sphere();
    R.tick((t,dt,{x,z,h=1.6,camera})=>{
      const lens=camera?.projectionMatrix;
      if(lens)frustum.setFromProjectionMatrix(projection.multiplyMatrices(lens,camera.matrixWorldInverse));
      const reach=ranges[typeof quality==='undefined'?0:quality];
      for(const {levels,items,colours,offset,radius,near} of groups){
        ball.radius=radius;
        for(const group of levels)group.used=0;
        for(let i=0;i<items.length;i++){
          const m=items[i],e=m.elements,c=ball.center.set(R.X+e[12],offset+e[13],e[14]);
          if(lens&&!frustum.intersectsSphere(ball))continue;
          if(levels.length>1){
            const range=reach+.34*near[i];
            near[i]=+((x-c.x)**2+(h-c.y)**2+(z-c.z)**2<range*range);
          }
          const group=levels[near[i]],slot=group.used++;
          if(group.ids[slot]===m)continue;
          group.ids[slot]=m;group.mesh.setMatrixAt(slot,m);group.dirty=true;
          if(colours)group.mesh.setColorAt(slot,colours[i]);
        }
        for(const group of levels){
          const mesh=group.mesh;
          mesh.count=group.used;mesh.visible=group.used>0;
          if(!group.dirty)continue;
          mesh.instanceMatrix.needsUpdate=true;group.dirty=false;
          if(colours)mesh.instanceColor.needsUpdate=true;
        }
      }
    });
    return track;
  }
  function furnitureGroup(R,geo,material,transforms) {
    const mesh=new T.InstancedMesh(geo,material,transforms.length);
    transforms.forEach((m,i)=>mesh.setMatrixAt(i,m));
    R.root.add(mesh);
    return mesh;
  }
  // The barrel-shaped lamp shades, bentwood and upholstered chairs share
  // a long soft-box catchlight. Its position follows the viewing direction.
  function polished(color,specular,shininess,strength,emissive='#000000',fluted=false) {
    const m=new T.MeshPhongMaterial({color,specular,shininess,emissive});
    m.customProgramCacheKey=()=>fluted?'reading-bronze':'reading-polish';
    m.onBeforeCompile=shader=>{
      shader.uniforms.uPolish={value:strength};
      if(fluted){
        shader.vertexShader='varying vec2 metalUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n metalUV=uv;');
        shader.fragmentShader='varying vec2 metalUV;\n'+shader.fragmentShader;
      }
      shader.fragmentShader='uniform float uPolish;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 v=normalize(vViewPosition);
        vec3 rr=inverseTransformDirection(reflect(-v,normal),viewMatrix);
        float edge=1.-clamp(dot(v,normal),0.,1.);
        float strip=1.-smoothstep(.013,.067,abs(rr.y-.614));
        strip+=.677*(1.-smoothstep(.015,.059,abs(rr.y-.922)));
        float pane=(1.-smoothstep(.51,.82,abs(rr.y-.13)))*smoothstep(.54,.89,abs(rr.x));
        outgoingLight+=vec3(.78,.886,1.)*uPolish*(strip*.52+pane*.37+edge*edge*.61);
        ${fluted?`
         float flute=.5+.5*cos(metalUV.x*213.628);
         float band=smoothstep(.147,.186,metalUV.y)*(1.-smoothstep(.336,.365,metalUV.y));
         band*=1.-smoothstep(.008,.036,fwidth(metalUV.x));
         outgoingLight*=1.-.295*flute*band;
        `:''}
        #include <opaque_fragment>
      `);
    };
    return m;
  }
  function bochuanFurniture(R) {
    const {b,planes}=R,lamps=[],seats=[],bottles=[],colours=[],walnut='#643e2c';
    const top=illustrated(()=>{
      const desk=paper(1024,416);
      rect(desk,0,0,1024,416,gradient(desk,0,0,32,416,'#572e22','#744030','#502418'));
      for(let i=0;i<1800;i++) {
        const x=random()*1024,y=random()*416;
        rect(desk,x,y,random()*169+8,.5+random()*1.3,pick(['#f8dac316','#240c0130','#a35d3021']));
      }
      for(let j=0;j<3;j++) {
        const x=189+j*323;
        for(const s of sides) {
          const y=208+s*98;
          rect(desk,x-148,y-84,296,168,'#42271c');
          rect(desk,x-146,y-82,292,164,gradient(desk,x,y-83,x+23,y+82,'#225366','#366f7e','#185162'));
          rect(desk,x-144,y-80,288,1,'#eff5e855');
          const light=desk.createRadialGradient(x,208,15,x,208,182);
          light.addColorStop(0,'#f5f9cd60');light.addColorStop(.56,'#dcf1bb25');light.addColorStop(1,'#c6d6c300');
          rect(desk,x-146,y-82,292,164,light);
          // Inlaid coasters line up with the flasks at every place setting.
          const u=x+92*s,v=208+s*69;
          dot(desk,u,v,19,'#08242b75');dot(desk,u,v,17,'#9f8660');
          dot(desk,u,v,16,'#174150');dot(desk,u,v,13,'#133644');
          // The book centres sit .391 m either side of the long axis.
          for(let k=0;k<4;k++)rect(desk,x-54-2*k,208+124*s-40-2*k,111+4*k,80+4*k,'#12181913');
          for(let k=0;k<400;k++)rect(desk,x-143+random()*286,y-78+random()*156,1.3,.91,'#e7fffe27');
        }
        if(j<2)rect(desk,x+159,0,3,416,'#341e17');
        for(let r=56;r>26;r-=5)dot(desk,x,208,r,'#170a061d');
        if(j<2) {
          rect(desk,x+123,184,71,47,'#382a25');
          for(const k of [133,162]) {
            rect(desk,x+k,197,24,22,'#78675b');
            for(const d of [8,14])rect(desk,x+k+d,202,2,8,'#0f1717');
          }
        }
      }
      return desk;
    });
    daylightMaterial(top,'desk');
    function table(x,z) {
      const y=.832;
      planes.quad(top,[[x-1.73,y,z-.655],[x+1.73,y,z-.655],[x+1.73,y,z+.655],[x-1.73,y,z+.655]]);
      for(const j of sides)for(const k of sides){
        b.box(x+1.614*j,.377,z+.542*k,.094,.754,.093,walnut,0,'wood');
        R.floor.contact(x+1.614*j,z+.542*k,.19);
      }
      for(const j of sides)b.box(x,.763,z+.652*j,3.445,.014,.012,'#3f211c',0,'wood');
      b.box(x,.698,z,3.277,.12,1.132,walnut,0,'wood');
    }
    function seat(x,z,side){
      const m=new T.Matrix4().makeRotationY(side<0?PI:0).setPosition(x,0,z);
      seats.push(m);
      R.floor.contact(x,z,.408,.397,.63);
    }
    // A profile that reaches the axis has just one triangle per sector
    // at the pole. The stock lathe emits a second, zero-area face there.
    function turned(points,steps){
      const g=new T.LatheGeometry(points.map(([x,y])=>new T.Vector2(x,y)),steps);
      const faces=g.index.array,ix=[];
      for(let i=0;i<faces.length;i+=3){
        const a=faces[i],b=faces[i+1];
        if(points[a%points.length][0]===0&&points[b%points.length][0]===0)continue;
        ix.push(a,b,faces[i+2]);
      }
      return g.setIndex(ix);
    }
    // A steam-bent rail with closed ends, turned feet, a stepped timber
    // rim and a rolled leather edge. All seats share two indexed profiles.
    function bentwood(close){
      const pos=[],normals=[],dye=[],index=[],paint=new T.Color();
      function add(g,colour){
        const {position:p,normal:n}=g.attributes,first=pos.length/3;
        const rings=Array.isArray(colour);
        if(!rings)paint.set(colour);
        for(let i=0;i<p.count;i++){
          if(rings)paint.set(colour[i%colour.length]);
          pos.push(p.getX(i),p.getY(i),p.getZ(i));
          normals.push(n.getX(i),n.getY(i),n.getZ(i));
          dye.push(paint.r,paint.g,paint.b);
        }
        for(const i of g.index.array)index.push(first+i);
        g.dispose();
      }
      function turn(points,steps,x=0,z=0){
        add(turned(points,steps).translate(x,0,z),points.map(p=>p[2]));
      }
      const rail='#79492f',dark='#4c2b21',leather='#372a2a',welt='#805643';
      turn(close?[
        [0,.389,dark],[.195,.389,dark],[.218,.396,walnut],[.223,.405,rail],
        [.223,.423,rail],[.213,.431,'#9a633d'],[.208,.433,dark],[.207,.439,leather],
        [.211,.452,'#433131'],[.209,.462,leather],[.206,.466,welt],
        [.202,.467,welt],[.198,.472,leather],[.176,.479,'#423235'],[0,.475,'#302329']
      ]:[
        [0,.389,dark],[.222,.397,walnut],[.221,.431,rail],[.211,.435,leather],
        [.204,.469,leather],[0,.477,leather]
      ],close?23:14);
      const foot=new T.TorusGeometry(.226,.022,close?5:4,close?22:13);
      add(foot.rotateX(PI/2).scale(1,1.49,1).translate(0,.033,0),walnut);
      for(let j=-2;j<=3;j++){
        const a=j===3?PI:j*.803,x=.225*Math.sin(a),z=.225*Math.cos(a);
        const h=j===3?.423:.805+.031*Math.cos(a);
        turn(close?[
          [.018,.047,dark],[.018,.077,brass],[.016,.081,rail],
          [.015,.383,rail],[.018,.423,walnut],[.017,h,rail]
        ]:[[.017,.043,walnut],[.016,h,rail]],close?6:4,x,z);
      }
      const step=close?22:12,round=close?7:4;
      const band=pos.length/3;
      for(let i=0;i<=step;i++){
        const a=(i/step-.5)*1.16*PI,x=Math.sin(a),z=Math.cos(a),y=.805+.031*z;
        const start=pos.length/3;
        for(let j=0;j<round;j++){
          const b=TAU*j/round,r=Math.cos(b),h=Math.sin(b),d=.226+.025*r;
          pos.push(d*x,y+.034*h,d*z);
          const slope=.031*x*h/.226;
          const n=new T.Vector3(x*r/.025+z*slope/.034,h/.034,z*r/.025-x*slope/.034).normalize();
          normals.push(n.x,n.y,n.z);
          paint.set(h<-.4?walnut:rail);
          dye.push(paint.r,paint.g,paint.b);
          if(i){
            const k=start+j,l=start+(j+1)%round;
            index.push(k-round,k,l-round,l-round,k,l);
          }
        }
      }
      for(const side of sides){
        const edge=band+(side<0?0:step*round),a=side*.58*PI,base=pos.length/3;
        paint.set(walnut);
        for(let j=0;j<round;j++){
          const p=(edge+j)*3;
          pos.push(pos[p],pos[p+1],pos[p+2]);
          normals.push(side*Math.cos(a),0,-side*Math.sin(a));
          dye.push(paint.r,paint.g,paint.b);
          if(j>1)index.push(base,base+j-(side<0?1:0),base+j-(side>0?1:0));
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
      g.setAttribute('color',new T.Float32BufferAttribute(dye,3));
      g.setIndex(index);
      return g;
    }
    function vessels(){
      const profile=[[0,0],[.035,0],[.039,.008],[.039,.194],[.037,.204],
        [.032,.211],[.032,.216],[.04,.218],[.04,.242],[.036,.247],[0,.247]];
      const flask=turned(profile,14);
      const dye=[],palette=['#474747','#757575','#e9e9e9','#ffffff','#bababa','#aaaaaa',
        '#e7dbb9','#52555a','#414045','#696e75','#424855'].map(c=>new T.Color(c));
      for(let i=0;i<flask.attributes.position.count;i++){
        const c=palette[i%palette.length];dye.push(c.r,c.g,c.b);
      }
      flask.setAttribute('color',new T.Float32BufferAttribute(dye,3));
      return flask;
    }
    // Furniture stays in the room's coordinate system.
    const track=visibleFurniture(R,[1.97,2.51,3.05]);
    function installFurniture(){
      const material=polished('#ffffff','#6b4d42',39,.036);
      material.vertexColors=true;
      track(seats,[false,true].map(close=>{
        const mesh=furnitureGroup(R,bentwood(close),material,seats);
        mesh.name=close?'伯川 · 弯木椅近景':'伯川 · 弯木椅远景';
        return mesh;
      }),.425,.52);
      if(bottles.length){
        const metal=polished('#ffffff','#d9cba6',49,.124);
        metal.vertexColors=true;
        const mesh=furnitureGroup(R,vessels(),metal,bottles);
        mesh.name='伯川 · 保温杯';
        track(bottles,[mesh],.124,.136,colours);
      }
    }
    function lamp(x,z) {
      lamps.push(new T.Matrix4().makeTranslation(x,.833,z));
      b.box(x,1.289,z,.33,.017,.017,'#795039',0,'metal');
      for(const s of sides){
        b.rod([x+.156*s,1.269,z-.091],[x+.156*s,1.269,z+.091],.009,'#996633',6);
        b.box(x+s*.156,1.284,z,.02,.044,.022,'#68503b',0,'metal');
        b.box(x,1.242,z+s*.089,.266,.018,.104,'#ffedbc',0,'lit');
      }
      b.rod([x+.108,1.258,z+.067],[x+.108,1.067,z+.067],.0027,'#bba574',5);
      b.oval(x+.108,1.061,z+.067,.007,.012,.007,brass,'metal');
    }
    function finish() {
      const base=[[0,0],[.103,0],[.11,.011],[.11,.022],[.098,.027],[.081,.049],[.034,.053],[.018,.072],
        [.011,.083],[.011,.457],[.027,.463],[.014,.483],[.024,.497],[.02,.512],[0,.518]];
      const bronze=polished('#63432d','#d8c198',48,.103,'#000000',true);
      const bases=[8,16].map(n=>furnitureGroup(R,turned(base,n),bronze,lamps));
      track(lamps,bases,.259,.29);
      // BC18 shows two separate fluted half-barrels hung from one spindle.
      // Build both halves with shared curved normals in a single instanced mesh.
      const glass=new T.BufferGeometry(),verts=[],indices=[],segments=8;
      for(const s of sides){
        let prev=-1,prevR=0;
        for(const [x,r] of [[-.155,0],[-.151,.756],[-.13,.989],[.13,.989],[.151,.756],[.155,0]]){
          const start=verts.length/3;
          for(let k=0;k<=segments;k++){
            const a=PI*k/segments;
            verts.push(x,.411+.077*r*Math.sin(a),s*.089-.074*r*Math.cos(a));
            if(prev<0||!k)continue;
            const j=prev+k,i=start+k;
            if(prevR)indices.push(j-1,j,i-1);
            if(r)indices.push(i-1,j,i);
          }
          prev=start;prevR=r;
        }
      }
      glass.setAttribute('position',new T.Float32BufferAttribute(verts,3));
      glass.setIndex(indices);glass.computeVertexNormals();
      track(lamps,[furnitureGroup(R,glass,polished('#006a23','#d3ffd9',69,.307,'#022e0a'),lamps)],.45,.236);
      installFurniture();
    }
    function bottle(x,z,colour){
      bottles.push(new T.Matrix4().makeTranslation(x,.832,z));
      colours.push(new T.Color(colour));
    }
    return {table,seat,lamp,bottle,finish};
  }

  let spineMaterial;
  function stacks(){return spineMaterial??=illustrated(paintSpines);}
  function paintSpines(){
    const c=paper(1024,256),tints=['#335d78','#293a60','#476066','#932c24','#d0a658',
      '#6097ba','#8c5439','#c48d2a','#303130','#c85b3d','#21494b','#425e86','#873d2a','#413135'],
      pages=['#cfd9de','#d0c8bb','#f5e7da','#decbb1','#eee8dc','#b8c1c2','#efe5cb'];
    rect(c,0,0,1024,256,'#483934');
    for(let k=0;k<2;k++) {
      const y=128*(k+1);
      rect(c,0,y-128,1024,128,gradient(c,0,y-128,0,y,'#383131','#655e53','#857463'));
      let series=0,width,height,light,color;
      for(let x=0;x<1024;) {
        if(series--<=0){
          series=random()<.26?1+Math.floor(random()*6):0;
          width=7+Math.round(11*random());height=71+Math.floor(random()*44);
          light=random()<.61;color=pick(light?pages:tints);
        }
        const w=width,h=height+Math.floor(random()*4),gap=!series&&random()<.14;
        const pen=light?'#16344be0':'#f4e2c8ed';
        c.save();c.translate(x,y);
        if(gap)c.transform(1,0,-.102,1,0,0);
        rect(c,0,-h,w-.42,h,color);
        rect(c,.5,-h,1.6,h,'#fff5dc59');rect(c,w-2.34,-h,1.78,h,'#160b086b');
        rect(c,1,-h+5,w-2.3,2.2,pick(tints));
        rect(c,.8,-21,w-2,15,'#f9f4e1');
        for(let j=0;j<3;j++)rect(c,1.7,-18+j*3.6,(w-3.3)*(.61+random()*.33),1.32,'#223443ac');
        for(let j=0;j<7;j++)rect(c,w*.27,-h+13+j*5,w*.425,random()*1.6+1,pen);
        if(w>=11)rect(c,2,-h+53,w-4,3,pick(tints));
        c.restore();
        x+=w+(gap?14:0);
      }
      rect(c,0,y-128,1024,128,gradient(c,0,y-128,0,y,'#23131592','#2720330d','#16090429'));
      rect(c,0,y-7,1024,7,gradient(c,0,y-7,0,y,'#170e0c00','#170e0c89'));
    }
    return c;
  }
  // Dark walnut end plates, a raised arch, a small index card and an inset
  // roundel. Reuse the drawing on all six projecting stacks in the aisle.
  function shelfEnd(){
    const c=paper(144,520);
    rect(c,0,0,144,520,gradient(c,0,0,137,32,'#2f201d','#49302a','#39221e','#402823'));
    for(let k=0;k<450;k++)rect(c,random()*144,random()*520,random()*.7+.2,50+random()*200,
      k%2?'#bb895c16':'#12050221');
    rect(c,0,0,144,65,gradient(c,0,0,0,65,'#0c0809b9','#0d050500'));
    for(const s of sides){
      const color=s>0?'#996553':'#1b0e0e';
      c.beginPath();c.moveTo(15,238+s);c.lineTo(15,27+s);c.bezierCurveTo(47,35+s,55,3+s,82,13+s);
      c.bezierCurveTo(99,17+s,111,33+s,129,27+s);c.lineTo(129,238+s);c.closePath();
      c.lineWidth=1.85;c.strokeStyle=color;c.stroke();
      c.strokeRect(15,258+s,114,239);
      c.beginPath();c.arc(72,371+s,31,0,TAU);c.arc(72,371+s,27,0,TAU);c.stroke();
      for(let k=-2;k<=2;k++) {
        const a=18-3*Math.abs(k);
        line(c,[[72-a,357+7*k+14+s],[72+a,357+7*k+14+s]],color,1.32);
      }
    }
    rect(c,34,75,76,105,'#1b1110');rect(c,38,79,68,97,'#704739');
    rect(c,41,82,62,91,'#152e33');
    for(let j=0;j<5;j++)rect(c,43,122+j*11.5,58,1,'#b3c5bfac');
    for(let j=0;j<4;j++)for(let k=0;k<2;k++)rect(c,47+28*k,126+j*11.5,11+random()*9,2.3,'#dee6d6bd');
    rect(c,71,122,1,47,'#e7e6da9b');
    rect(c,41,82,62,91,gradient(c,45,85,103,138,'#bfdafd54','#bde3fb00'));
    return c;
  }
  function bookSpread() {
    const c=paper(1024,672),pen='#334652',red='#a0392c',font='"STXingkai","KaiTi",serif';
    rect(c,0,0,1024,672,gradient(c,0,0,1024,0,'#fff9e2','#f5ebd0','#b89d73','#fff6df','#f6e8c8'));
    c.fillStyle='#7952431e';
    for(let i=0;i<3000;i++)c.fillRect(1024*random(),672*random(),random()*2,random()*3);
    for(const x of [35,564])for(let j=0;j<11;j++)rect(c,x,88+j*51,418,1.2,'#a7825a56');
    text(c,'凌水手记',242,105,57,pen,'center',500,font);
    text(c,'LINGSHUI     •     SKETCHBOOK',242,157,16,red,'center',500,'Georgia,serif');
    const scratch=(x,y,a,b,color=pen)=>line(c,[[x,y],[(a+x)/2+random()*2,(b+y)/2+random()*2-1],[a,b]],color,1.7);
    for(let j=0;j<3;j++) {
      const pts=[];
      for(let x=43;x<447;x+=6)pts.push([x,269+j*12+Math.sin(x*.019+j)*28+Math.cos(x*.067+j)*9+random()*3]);
      line(c,pts,'#708189',1.1);
    }
    for(let j=0;j<3;j++) {
      const x=60+j*60,w=373-j*120,y=321-j*21,n=17-6*j;
      rect(c,x,y,w,421-y,'#f8ebcd');
      line(c,[[x,429],[x,y],[x+w,y],[x+w,429]],pen,2);
      scratch(x-4,y-4,x+w+3,y-5);
      for(let i=0;i<n;i++)for(let k=0;k<4+j;k++) {
        const a=x+(i+.22)*w/n,b=y+7+k*20;
        rect(c,a,b,12,12,'#667680');scratch(a+6,b,a+6,b+12,'#f8ebcd');
      }
    }
    for(let j=0;j<4;j++)scratch(28,423+j*6,448,423+j*6);
    for(let k=0;k<8;k++) {
      const x=k<4?38+24*k:445-24*(k-4),y=404+random()*27;
      scratch(x,y,x,y-74);
      for(let j=0;j<12;j++) {
        const w=22-j*1.32;scratch(x-w,y-9-j*5,x,y-19-j*5,'#396453');
        scratch(x+w,y-9-j*5,x,y-19-j*5,'#396453');
      }
    }
    text(c,'主楼前，风从书页上翻过。',244,532,31,pen,'center',500,font);
    text(c,'给上完课的你',570,119,48,pen,'left',500,font);
    ['今天不赶时间。','从力学楼慢慢走到湖边，','听风穿过柳树。','等西山的灯一盏盏亮起，','再去食堂吃顿热饭。'].forEach((s,k)=>
      text(c,s,570,217+55*k,32,pen,'left',500,font));
    text(c,'凌工路二号',749,548,37,pen,'left',500,font);
    line(c,[[911,564],[972,564],[972,626],[911,626]],red,3,true);
    text(c,'大工',942,596,28,red,'center',500,font);
    return c;
  }
  function manuscript(R,z) {
    const mat=illustrated(bookSpread),p=R.b.frame(0,z);
    // The standing reader sees both pages on an inclined walnut support.
    const slope=(x,d)=>1.325-.407*d-.056*Math.abs(x);
    p.beam([0,1.394,-.396],[0,1.072,.396],1.213,.057,'#724232','wood');
    p.box(0,1.229,-.295,1.099,.229,.076,'#79492b',0,'wood');
    p.box(0,1.122,.405,1.231,.052,.041,'#986034',0,'wood');
    for(const s of sides) {
      const x0=s<0?-.575:0,x1=s<0?0:.575;
      const pts=[[x0,-.375],[x1,-.375],[x1,.375],[x0,.375]];
      const top=pts.map(([x,d])=>[x,slope(x,d),d]);
      const bottom=top.map(([x,y,d])=>[x,1.262-.407*d,d]);
      for(let j=0;j<4;j++) {
        const k=(j+1)%4;
        p.face([top[j],bottom[j],bottom[k],top[k]],'#decea7');
      }
      R.planes.quad(mat,top.map(([x,y,d])=>[x,y,z+d]),
        s<0?0:.5,0,s<0?.5:1,1);
    }
    p.beam([0,slope(0,-.379)+.003,-.379],[0,slope(0,.388)+.003,.388],.013,.004,'#b53927','flat');
  }
  // A small audiovisual / coffee corner, based on the Bochuan Library
  // opening photos. The red listening chairs have open double-lined shells.
  function audioCorner(R) {
    const {b,planes,h}=R,p=b.frame(-7.41,8.694,PI);
    p.box(0,.552,0,5.361,1.104,1.151,'#c09d73',0,'wood');
    p.box(0,1.126,0,5.459,.092,1.229,ivory);
    p.box(0,.072,0,5.402,.142,1.193,'#765338',0,'wood');
    p.sign(-.15,.687,.621,1.763,.341,'阅览书咖',ivory);
    p.sign(-.15,.39,.621,1.397,.149,'LIBRARY CAFÉ',ivory);
    p.box(0,.494,-2.582,5.469,.983,.921,'#cdab7f',0,'wood');
    p.box(0,.998,-2.578,5.543,.083,.971,ivory);
    for(let j=0;j<19;j++)p.box(0,1.119+j*.13,-2.991,5.619,.093,.095,j%2?'#c3a476':'#ae895c',0,'wood');
    p.box(0,3.126,-2.859,4.766,.762,.067,'#313d40',0,'metal');
    for(let i=0;i<3;i++) {
      const x=(i-1)*1.51;
      p.sign(x,3.231,-2.798,1.074,.157,['浓 缩 咖 啡','拿 铁','冷 萃 茶'][i],ivory);
      p.sign(x,2.984,-2.798,1.004,.091,['E S P R E S S O','L A T T E','C O L D    B R E W'][i],'#d3b687');
    }
    for(const x of [-2.196,-.731,.731,2.196]){
      p.rod([x,h,.013],[x,2.49,.013],.011,black);
      p.cyl(x,2.427,.013,.056,.112,.114,brass,10,'metal');
      p.oval(x,2.312,.013,.095,.12,.095,'#ffeca8','lit');
    }
    p.box(1.71,1.445,-.033,1.022,.548,.685,'#434743',0,'metal');
    p.box(1.71,1.537,.305,.897,.151,.031,steel,0,'metal');
    for(const x of [1.396,1.69,1.981]) {
      p.cyl(x,1.791,.032,.084,.069,.145,ivory,10);
      p.cyl(x,1.873,.032,.081,.081,.02,'#d9c1a5',10);
    }
    for(let j=0;j<6;j++) {
      const x=-2.073+.331*j;
      p.cyl(x,1.245,.121,.061,.05,.153,j%2?ivory:'#b38d68',10);
      p.cyl(x,1.329,.121,.067,.066,.02,'#ebdfc8',10);
      p.cyl(x,1.242,.121,.062,.055,.06,j%2?jade:brass,10);
    }
    p.box(.519,1.189,.038,.54,.039,.43,ash,0,'wood');
    for(let j=0;j<3;j++)p.oval(.387+j*.13,1.267,.045,.105,.07,.145,'#b57238','flat',10);
    reader(R,-7.653,9.683,PI,2,'serve');
    R.block(-7.41,9.995,5.525,3.921);
    // A wood-framed interactive desk. This is an illustration on the
    // furniture, separate from the player's campus map.
    const tx=8.142,tz=6.316,desk=b.frame(tx,tz);
    const screenArt=illustrated(()=>{
      const screen=paper(512,344);
      rect(screen,0,0,512,344,gradient(screen,0,0,512,344,'#112e42','#265550'));
      text(screen,'阅 听 空 间',35,51,30,'#f6ebbf','left',600);
      text(screen,'BOCHUAN',470,48,15,'#e2e6cb','right');
      for(let j=0;j<6;j++) {
        const x=37+j%3*151,y=93+113*(j>>1);
        rect(screen,x,y,132,94,['#506967','#90634b','#477489','#997b4a','#714d4b','#624f57'][j]);
        dot(screen,x+65,y+30,16,'#ffffff30');path(screen,[[x+61,y+23],[x+73,y+30],[x+61,y+37]],ivory);
        text(screen,['诗词','古典文学','建筑','音乐','戏曲','绘画'][j],x+66,y+66,19,ivory);
      }
      return screen;
    });
    desk.box(0,.734,0,1.951,.111,1.215,'#deb27f',0,'wood');
    desk.box(0,.799,0,1.416,.02,.982,black);
    planes.quad(screenArt,[[tx-.674,.811,tz-.449],[tx+.674,.811,tz-.449],
      [tx+.674,.811,tz+.449],[tx-.674,.811,tz+.449]]);
    for(const s of sides)for(const t of sides)
      desk.box(.849*s,.344,.481*t,.076,.688,.081,'#d9ae7b',0,'wood');
    R.block(tx,tz,1.956,1.214);
    for(const k of sides) {
      const xx=tx+k*1.419;
      b.box(xx,.44,tz,.588,.074,.523,'#d7ac77',0,'wood');
      for(const s of sides)for(const t of sides)b.box(xx+.218*s,.211,tz+.194*t,.051,.423,.051,oak,0,'wood');
      R.block(xx,tz,.578,.538);
    }
    const X=[6.405,8.723],Z=10.267;
    for(let m=0;m<2;m++) {
      const points=[],idx=[],n=21,u=25;
      function point(i,j) {
        const v=-1+2*i/n,fy=(1-v*v)**.5,A=(j/u-.5)*(3.81+.36*v),d=m?.923:1;
        return [Math.sin(A)*.619*fy*d*(1-v*.21),.789*v*d,Math.cos(A)*.548*fy*d-.083*v];
      }
      for(let i=0;i<=n;i++)for(let j=0;j<=u;j++) {
        points.push(...point(i,j));
        if(i<n&&j<u) {
          const a=i*(u+1)+j,t=a+u+1;
          idx.push(a,a+1,t,a+1,t+1,t);
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(idx);g.computeVertexNormals();
      const chairs=new T.InstancedMesh(g,new T.MeshLambertMaterial({color:m?'#af1328':'#f1e7d7',side:T.DoubleSide}),2);
      X.forEach((x,i)=>chairs.setMatrixAt(i,new T.Matrix4().makeTranslation(x,1.048,Z)));
      R.root.add(chairs);
    }
    for(const x of X){
      const q=b.frame(x,Z);
      q.cyl(0,.053,0,.312,.398,.106,ivory,18,'metal');
      q.cyl(0,.223,0,.111,.095,.278,'#e2e2da',14,'metal');
      q.oval(0,.469,-.071,.459,.101,.419,'#8d0e24','flat',16);
      q.oval(0,.823,.351,.355,.367,.097,'#94142c','flat',14);
      q.box(.287,.677,-.021,.071,.046,.172,'#251f27');
      q.box(.287,.701,-.021,.041,.021,.081,'#e8af9a',0,'lit');
      R.block(x,Z,1.171,1.127);
    }
    b.sign(7.536,2.681,11.726,3.766,.452,'视听阅览区',ash,null,PI,'kai');
    b.sign(7.536,2.294,11.727,2.552,.124,'A U D I O V I S U A L',ash,null,PI);
    fern(R,4.372,10.619,1.891);
    for(const x of [-4.161,4.583]) {
      const q=b.frame(x,8.743);
      q.box(0,.286,0,.856,.458,.741,'#92a145');
      q.box(0,.713,.284,.871,.473,.223,'#a7b34b');
      for(const s of sides)q.box(.376*s,.546,-.031,.127,.245,.673,'#9dab42');
      R.block(x,8.743,.869,.776);
    }
  }
  // The laboratory and Lingxi exercise use the same steel specimen.
  // SI dimensions and stiffness. Forces in the UI are expressed in kN.
  const specimen={span:3.20,width:.020,height:.080,elasticModulus:200e9,magnification:20};

  // A reading prompt for the engineering collection, at the end of
  // Lingxi's walkable gallery. Both pages share one small canvas and
  // use the very same span and central point load as the laboratory.
  function engineeringReading(R,lift) {
    const {b,planes,l}=R;
    const span=specimen.span,force=2,moment=force*span/4;
    const light='#fff5df',gold='#f6cb79';
    const chart=illustrated(()=>{
      const c=paper(768,304),dark='#163e4b',green='#195952',red='#b64a30';
      for(let j=0;j<2;j++) {
        const x=j*384;
        rect(c,x,0,384,304,light);
        rect(c,x,0,384,48,j?dark:green);
        text(c,j?'材料力学  ·  弯曲内力':'实验台上的简支梁',x+19,25,23,light,'left',600);
        text(c,j?'02':'01',x+347,26,23,gold,'center',700,'Georgia,serif');
        rect(c,x,262,384,42,j?dark:green);
      }
      text(c,'加到 '+force+' kN，跨中弯矩多大？',192,77,24,dark,'center',700);
      rect(c,52,145,280,9,dark);
      line(c,[[192,100],[192,143]],red,4);
      path(c,[[182,126],[202,126],[192,145]],red);
      text(c,force+' kN',209,115,21,red,'left',700);
      for(const x of [54,330]) {
        line(c,[[x-13,173],[x,154],[x+13,173]],dark,2,true);
        if(x===330)for(const t of sides)dot(c,x+t*7,177,3.2,dark);
        const y=x===54?177:182;
        line(c,[[x-18,y],[x+18,y]],dark,2);
        line(c,[[x,193],[x,217]],dark,1);
      }
      line(c,[[54,205],[144,205]],dark,1.4);
      line(c,[[240,205],[330,205]],dark,1.4);
      for(const s of sides) {
        const x=192+s*138;
        path(c,[[x,205],[x-11*s,200],[x-11*s,210]],dark);
      }
      text(c,span.toFixed(2)+' m',192,205,22,dark,'center',600);
      text(c,'集中力作用在梁的正中，忽略梁自重。',192,241,17,dark);
      text(c,'先算支座反力，再读右图  →',192,284,19,light);
      text(c,'两个支座各承担 '+force/2+' kN',576,78,24,dark,'center',700);
      text(c,'取左半梁，力臂是半跨 '+(span/2).toFixed(2)+' m。',576,111,19,dark);
      path(c,[[437,142],[715,142],[576,196]],'#edb880');
      line(c,[[437,142],[715,142],[576,196]],dark,2.6,true);
      line(c,[[576,133],[576,202]],red,1.6);
      text(c,'弯矩图',646,185,17,dark,'left');
      text(c,'M = PL / 4 = '+moment.toFixed(2)+' kN·m',576,230,26,red,'center',700);
      text(c,'跨中弯矩  =  支座反力  ×  半跨',576,284,19,light);
      return c;
    });
    const depth=-l+.196,centre=10.339;
    for(let j=0;j<2;j++) {
      const x=j?11.85:8.828,y=lift+1.598;
      b.box(x,y,depth-.031,2.423,1.945,.116,'#342f2a',0,'wood');
      b.box(x,y,depth+.037,2.339,1.861,.039,'#bd9456',0,'metal');
      planes.wall(chart,x,y,depth+.065,2.292,1.811,0,j*.5+.001,.001,j*.5+.499,.999);
      for(const s of sides)for(const t of sides)
        b.rod([x+s*1.166,y+t*.932,depth+.037],[x+s*1.166,y+t*.932,depth+.078],.02,brass);
    }
    pencilledNote(R,'moment',8.52,lift+1.812,depth+.067,-.063);
    b.box(centre,lift+2.993,depth-.022,5.432,.584,.091,'#36362d',0,'metal');
    b.sign(8.862,lift+2.991,depth+.038,2.073,.247,'工程馆  ·  力学荐读',gold);
    b.box(10.117,lift+2.991,depth+.041,.018,.346,.024,brass);
    b.sign(11.517,lift+3.097,depth+.038,2.372,.163,'以力学家钱令希院士命名',light);
    b.sign(11.517,lift+2.876,depth+.038,1.446,.149,'2011 年开放',light);
  }

  // The dark turning stair, steel rails and tall end window are visible
  // from LX07 (room 201). Use a half turn with a landing: no two treads
  // project onto the same floor space, so stairs work with floorAt().
  function lingxiStair(R,lift,gallery) {
    const {b,planes,l,a}=R,centre=-10.394,front=-4.844,landing=-1.82;
    const outer=2.813,inner=1.294,count=24,step=lift/count,metal='#899599',
      tread='#646560',edge='#444f54',wood='#733b2a',wall='#e4e2d7';
    const arc=(i,r)=>[centre+r*Math.cos(PI*i/count),front-r*Math.sin(PI*i/count)];
    const at=(i,r,y)=>{const [x,z]=arc(i,r);return [x,y,z]};
    // Offset the handrails just inside the solid guard bands. The curved
    // outside boundary also closes the gap behind the stair and the wall.
    const boundary=Array.from({length:count+1},(_,i)=>arc(i,outer-.033));
    b.barrier(boundary.concat([[-a,front],[-a,-l],[-gallery,-l],[-gallery,front]]));
    b.barrier(Array.from({length:count},(_,i)=>arc(i*2,inner+.032)));
    for(let i=0;i<count;i++) {
      const y=(i+1)*step;
      const top=[at(i,inner,y),at(i,outer,y),at(i+1,outer,y),at(i+1,inner,y)];
      b.face(top,tread);
      markPoly(walkable,b.coords(top.map(([x,,z])=>[x,z])),y);
      b.face([at(i,inner,y-step),at(i,outer,y-step),top[1],top[0]],'#41484b');
      b.beam(at(i,inner,y+.004),at(i,outer,y+.004),.034,.007,'#babdb8');
      b.face([at(i,outer,y-.367),at(i,inner,y-.367),
        at(i+1,inner,y+step-.367),at(i+1,outer,y+step-.367)],edge,'metal');
      for(const r of [inner,outer]) {
        b.face([at(i,r,y-.367),at(i+1,r,y+step-.367),
          at(i+1,r,y+step+.083),at(i,r,y+.083)],edge,'metal');
        if(i%3===0)b.rod(at(i,r,y-.137),at(i,r,y+.994),.031,metal);
        for(let j=0;j<5;j++) {
          const h=y+.228+.19*j;
          b.rod(at(i,r,h),at(i+1,r,h+step),j===4?.035:.011,metal);
        }
      }
    }
    const yRail=lift+step+.988;
    for(const r of [outer,inner]) {
      b.rod(at(count,r,lift-.11),at(count,r,yRail),.031,metal);
      b.rod(at(0,r,.039),at(0,r,step+.986),.031,metal);
      b.rod(at(0,r,step+.986),[centre+r,step+.928,front+.128],.034,metal);
    }
    // A low curved bench and quiet spot under the open centre of the stair.
    b.cyl(centre,.131,front,inner-.06,inner-.059,.245,'#404c54',32,'metal');
    b.cyl(centre,.299,front,inner-.088,inner-.089,.121,wood,32,'wood');
    b.cyl(centre,.397,front,inner-.023,inner-.023,.076,'#a47142',32,'wood');
    b.cyl(centre,.469,front,.518,.489,.106,'#624432',24,'wood');
    b.cyl(centre,.524,front,.451,.461,.02,'#3b3429',24);
    for(let i=0;i<21;i++) {
      const x=.303*Math.sin(i*2.4),z=.36*Math.cos(i*2.4),y=.608+.454*Math.sin(i*.41)**2;
      b.rod([centre,.486,front],[centre+x,y,front+z],.016,'#487345');
      b.oval(centre+x,y,front+z,.13,.113,.163,i%2?'#627c46':'#336442','leaf');
    }
    // The foyer is a single-height opening. The long landing on the left
    // continues out of the turn and reaches an upper reading nook.
    const edgeX=centre-inner,w=a+edgeX,stub=(front+landing)/2,d=landing-front;
    b.box(-a+w/2,lift-.144,stub,w,.286,d,wall);
    b.box(-a+w/2,(lift-.287)/2,stub,w,lift-.287,d,'#914d42',0,'brick');
    b.step(-a+w/2,stub,w,d,lift);
    b.step(-(a+gallery)/2,(landing+l)/2,a-gallery,l-landing,lift);
    // The landing still owns the entire walkable footprint. Its visible
    // underside opens onto inaccessible reading bays beyond the low shelves.
    b.box(-(a+gallery)/2,(lift-.287)/2,landing+.086,a-gallery,lift-.287,.172,wall);
    b.box(-gallery-.088,(lift-.287)/2,(landing+.326)/2,.17,lift-.287,.326-landing,wall);
    b.block(-gallery,(landing+l)/2,.321,l-landing+.031);
    b.block(edgeX,stub,.121,d+.047);
    b.block((edgeX-gallery)/2,landing,-gallery-edgeX+.062,.126);
    function rail(x1,z1,x2,z2) {
      const n=Math.ceil(Math.hypot(x2-x1,z2-z1)/1.1);
      for(let i=0;i<=n;i++) {
        const x=x1+(x2-x1)*i/n,z=z1+(z2-z1)*i/n;
        b.rod([x,lift,z],[x,yRail,z],.031,metal);
      }
      for(let j=0;j<5;j++)b.rod([x1,yRail-.209*j,z1],[x2,yRail-.209*j,z2],j?.013:.035,metal);
    }
    rail(edgeX,front,edgeX,landing);rail(edgeX,landing,-gallery,landing);
    // The stair lobby window is independent from the upper reading bays.
    const X=centre,H=6.518,Z=-l+.169;
    planes.wall(vista,X,4.116,Z,5.576,H,0,.374,.122,.655,.925);
    for(let j=-2;j<=2;j++)b.box(X+j*1.389,4.116,Z+.073,.07,H,.127,edge,0,'metal');
    for(let i=0;i<=7;i++)b.box(X,.86+i*.931,Z+.082,5.614,i===3?.376:.069,.13,edge,0,'metal');
    const seats=b.frame(-12.948,-9.236,PI/2);
    seats.box(0,.932,0,4.087,1.864,.519,wood,0,'wood');
    planes.wall(stacks(),-12.672,.931,-9.236,3.914,1.693,PI/2);
    for(let k=0;k<5;k++)seats.box(0,.056+k*.436,.261,4.104,.042,.083,'#9a5f3a',0,'wood');
    const direction=b.frame(-7.011,-3.163,PI/2);
    direction.box(0,2.793,0,2.776,.509,.097,edge,0,'metal');
    direction.sign(0,2.793,.061,2.305,.269,'201  ·  旋梯书廊',ivory);
    for(const s of sides)direction.rod([s*1.15,2.986,0],[s*1.15,3.458,0],.016,metal);
    const ret=b.frame(-10.321,landing-.073,PI);
    ret.box(0,1.63,0,2.372,.436,.065,edge,0,'metal');
    ret.sign(0,1.63,.046,2.062,.264,'←   主阅览区',ivory);
    b.sign(-10.48,lift+1.861,l-.049,3.111,.368,'请  保  持  安  静',ink,null,PI);
  }

  // Lingxi 202. The glazed end wall, double galleries, red-brick reveals,
  // low periodical shelves and long reading table are based on panorama LX09.
  // Two stairs reach separate sitting areas. The closed lower stacks keep
  // floorAt() single-valued even when meeting a friend on the gallery.
  function lingxiReading() {
    const R=shell('lingread',5600,27,24,11.72,'oak','#e8e7df','#353c41',4);
    const {b,h,l,a,planes,panel,floor}=R,brick='#994e41',bar='#41454c',
      wood='#82442d',leather='#242e39',facing='#f3f0e8',shelfArt=stacks();
    const gallery=7.16,lift=3.94;
    entries.lingread.ceiling=(x,z)=>{
      const u=x-R.X;
      if(Math.abs(u)<gallery-.33)return h-.30;
      if(u>0&&z>9.04)return lift-.52;
      if(Math.abs(Math.abs(u)-gallery)<.43&&floorAt(x,z)<1)return lift-.9;
      return lift*2-.51;
    };
    engineeringReading(R,lift);
    const fc=floor.c;
    // The tiled wings meet a polished wood floor. Soft pools and strips
    // of light are pre-drawn on the fabric of the room, under the seating.
    for(const s of sides) {
      for(let ix=0;ix<8;ix++)for(let iz=-13;iz<=12;iz++)
        rect(fc,s>0?gallery+ix*.94:-gallery-(ix+1)*.94,iz*.94,.927,.927,pick(['#dedad0','#e8e5dd','#eae9e2']));
      rect(fc,s*gallery-.07,-l,.14,24,'#57423b');
      for(let j=-8;j<11;j+=4) {
        floor.decorate(ctx=>{
          const g=ctx.createRadialGradient(s*4.5,j,.12,s*4.5,j,2);
          g.addColorStop(0,'#fff8ec53');g.addColorStop(1,'#fff9ea00');
          rect(ctx,s*4.5-2,j-2,4,4,g);
        });
      }
    }
    // A deep three-sided court gives the glazed facade real parallax.
    // The inner red wings obscure the skyline at glancing angles.
    const post=gallery-.25;
    const outZ=-27;
    planes.wall(vista,0,6.5,outZ,66,26);
    b.box(0,-2.35,-19,38,.18,15,'#818c70',0,'flat');
    for(const s of sides) {
      const wing=b.frame(s*9.25,-19.58,-s*PI/2);
      wing.box(0,6.36,0,15.31,20.1,.6,'#a55346',0,'brick');
      for(let i=0;i<5;i++) {
        const y=-1.03+i*3.72;
        for(let j=-2;j<=2;j++) {
          const x=j*2.81;
          wing.box(x,y,.318,2.01,2.45,.19,'#5b413e');
          wing.box(x,y,.439,1.78,2.22,.068,'#456073',0,'glass');
          wing.box(x,y,.514,.055,2.2,.101,bar,0,'metal');
          wing.box(x,y+.595,.514,1.79,.057,.108,bar,0,'metal');
          wing.box(x,y-1.19,.49,2.09,.107,.346,'#cbada0');
        }
      }
      for(let j=0;j<3;j++) {
        const x=s*(3.34+j*2.75),z=-22.9+random()*3.5;
        b.cyl(x,-.71,z,.111,.177,3.8,'#604b3c',10,'bark');
        for(let k=0;k<9;k++)b.oval(x+Math.sin(k*2.4)*1.06,1.33+random()*2.25,z+Math.cos(k*2.4)*1.09,
          1.32,1.21,1.47,pick(['#53774b','#658853','#43734a']), 'leaf');
      }
      b.box(s*(a+post)*.5,h/2,-l-.12,a-post,h,.24,brick,0,'brick');
      b.box(s*post,h/2,-l+.12,.49,h,.51,facing);
    }
    const pane=illustrated(()=>{
      const glassCanvas=paper(512,512);
      rect(glassCanvas,0,0,512,512,gradient(glassCanvas,0,0,8,512,'#a8cdf062','#7e9cc043','#dfedf451'));
      for(let j=0;j<14;j++) {
        const x=random()*512;
        line(glassCanvas,[[x,0],[x-9,512]],'#f8fcff0c',random()*30);
      }
      return glassCanvas;
    });
    pane.transparent=true;pane.depthWrite=false;
    planes.wall(pane,0,h/2,-l+.047,post*2,h);
    for(let i=-4;i<=4;i++)b.box(i*post/4,h/2,-l+.093,.072,h,.193,bar,0,'metal');
    for(let i=0;i<=12;i++)b.box(0,h*i/12,-l+.116,2*post,.073,.157,bar,0,'metal');
    for(let i=1;i<3;i++)b.box(0,i*lift-.27,-l+.116,2*post,.808,.226,'#333945',0,'metal');
    R.tick((t,dt,ctx)=>{pane.opacity=1-.44*(ctx.night||0);});
    function desk(x,z,y,w,d,n) {
      const q=b.frame(x,z,0,y);
      q.box(0,.777,0,w,.094,d,wood,0,'wood');
      q.box(0,.706,0,w-.24,.102,d-.166,'#573427',0,'wood');
      for(const s of sides) {
        q.box(s*(w/2-.166),.345,0,.134,.689,d-.247,'#743b28',0,'wood');
        for(let j=0;j<n;j++) {
          const dx=w/n*(j-(n-1)/2),p=q.frame(dx,s*(d/2+.242),s<0?PI:0);
          p.box(0,.456,0,.468,.072,.469,'#824829',0,'wood');
          for(const k of sides) {
            p.box(.197*k,.236,-.188,.04,.472,.04,'#673422',0,'wood');
            p.box(.197*k,.464,.216,.04,.928,.04,'#673422',0,'wood');
          }
          for(let k=-1;k<=1;k++)p.box(.096*k,.719,.215,.037,.391,.032,'#8a4e31',0,'wood');
          p.box(0,.914,.216,.486,.071,.068,'#7a402b',0,'wood');
          const first=x>0?(z< -5?18:24):(z<4?30:38);
          const code=first===18?'E1':first===24?'E2':first===30?'W1':'W2';
          const row=s>0?1:0;
          studySeat(R,first+row*n+j+1,code,row,j,x+dx,y,z+s*(d/2+.242),s>0?PI:0);
        }
      }
      R.block(x,z,w,d+1.052);
    }
    function rack(x,z,w,angle=0,y=0,rows=3) {
      const q=b.frame(x,z,angle,y),step=.334,H=rows*step+.123;
      q.box(0,.5*H,-.166,w,H,.051,'#593328',0,'wood');
      q.box(0,.054,0,w,.11,.393,'#492921',0,'wood');
      for(let k=0;k<=rows;k++)q.box(0,.108+k*step,0,w+.022,.035,.407,wood,0,'wood');
      const n=Math.ceil(w/.548);
      for(let k=0;k<=n;k++)q.box(w*(k/n-.5),H/2,0,.034,H,.414,wood,0,'wood');
      const [cx,cz]=q.pt(0,.126);
      for(let k=0;k<rows;k++) {
        const u=.09*random(),v=(k%2)*.5;
        planes.wall(shelfArt,cx-R.X,y+.108+(k+.5)*step,cz,w,.287,angle,u,v+.01,u+.87,v+.487);
      }
      const side=Math.abs(angle)>.8;
      R.block(x,z,side?.41:w,side?w:.41);
    }
    // Tall windows above the front stacks, and the side galleries in brick.
    for(const side of sides) {
      const x=side*gallery,outer=(a+gallery)/2,span=a-gallery;
      const flank=b.frame(x,0,-side*PI/2);
      for(const z of [-11.57,-5.76,0,5.76,11.57]) {
        b.box(x,h/2,z,.624,h,.658,brick,0,'brick');
        b.box(x,.101,z,.68,.202,.693,'#464247');
        R.block(x,z,.659,.672);
      }
      for(const level of [1,2]) {
        const y=level*lift;
        // Leave openings over both flights, including the left-hand turn.
        const pieces=level===2?[[0,23.98]]:side>0?[[-5.68,12.64],[10.51,2.94]]:[[5.08,13.8]];
        for(const [z,d] of pieces)b.box(outer*side,y-.144,z,span,.286,d,facing);
        flank.box(0,y-.29,0,23.97,.73,.482,brick,0,'brick');
        flank.box(0,y-.676,0,23.97,.086,.579,'#6d3933',0,'brick');
        flank.box(0,y+.084,0,23.99,.079,.536,'#ca8b72');
        for(let j=0;j<=4;j++)flank.box(0,y+.23+.202*j,.022,23.95,j===4?.063:.029,.052,bar,0,'metal');
        for(let k=-6;k<=6;k++)flank.box(1.88*k,y+.55,.023,.047,.966,.048,bar,0,'metal');
        for(let j=-3;j<=3;j++) {
          const z=3.264*j;
          if(level===1&&(side>0?z>=.5&&z<9.1:z< -1.82))continue;
          panel(outer*side,z,3.14,.382,y-.338,'#f6f7f2');
          if(j%2===0) {
            flank.rod([z,y-.309,.228],[z,y-.309,.31],.184,'#d9d6ce',14);
            flank.rod([z,y-.309,.31],[z,y-.309,.337],.106,'#4b4c4d',14);
          }
        }
        if(level===2) {
          // Background furniture is off the walking plane.
          for(const z of [-8.28,-2.76,2.76,8.28]) {
            b.box(10.82*side,y+.436,z,2.92,.871,.63,wood,0,'wood');
            b.box(10.82*side,y+.922,z,3.11,.102,.68,'#955135',0,'wood');
            b.box(12.93*side,y+.78,z,.518,1.55,4.534,wood,0,'wood');
            planes.wall(shelfArt,12.65*side,y+.842,z,4.48,1.232,-side*PI/2);
          }
        }
      }
      // LX09: open, white-lit reading rooms under both brick galleries.
      // The shallow set is closed by the existing shelves and guard bands.
      // It never changes the stair collision, seat count or position.
      const start=side<0?.324:-11.62,stop=side<0?11.58:.455;
      const bayWidth=(stop-start)/2;
      b.box(side*10.26,3.542,(start+stop)/2,6.31,.168,stop-start,facing);
      b.box(side*7.376,3.239,(start+stop)/2,.531,.085,stop-start,'#d2c9b8');
      for(let i=0;i<2;i++){
        const z=start+bayWidth*(i+.5),bay=b.frame(side*10.328,z,-side*PI/2);
        const width=bayWidth-.53;
        bay.box(0,1.794,-2.927,width+.134,2.392,.148,bar,0,'metal');
        planes.wall(vista,side*13.152,1.808,z,width,2.245,-side*PI/2,
          .165+.204*i,.312,.398+.204*i,.723);
        for(let k=-2;k<=2;k++)bay.box(k*width/5,1.832,-2.76,.058,2.317,.095,facing);
        bay.box(0,2.307,-2.756,width,.066,.088,bar,0,'metal');
        bay.box(0,.66,-2.702,width+.113,.083,.276,facing);
        bay.box(0,.514,-.433,width-.144,1.028,.724,wood,0,'wood');
        bay.box(0,1.058,-.412,width-.077,.075,.919,'#ae7048',0,'wood');
        bay.box(0,.512,.525,width-.22,1.024,.545,'#692e23',0,'wood');
        for(let j=-2;j<=2;j++){
          const x=j*(width-.19)/5;
          bay.box(x,1.285,-.456,.771,.374,.517,j%2?'#82513e':'#d6d8c6');
          bay.box(x,1.483,-.448,.808,.038,.582,facing);
          bay.box(x,1.122,.531,.572,.196,.317,j%2?'#6d5944':'#9e9889');
          bay.box(x,1.113,.694,.256,.07,.012,ivory);
        }
        for(const t of sides){
          bay.box(t*(bayWidth/2-.086),1.728,-.085,.179,3.46,5.58,facing);
          for(let j=0;j<2;j++)bay.box(t*1.304,3.438,j*2.69-1.23,1.964,.039,.294,'#fffff7',0,'lit');
        }
        for(let j=-3;j<=3;j++)bay.box(j*.732,3.453,0,.024,.019,5.804,'#a29e95');
        for(const t of sides) {
          const x=side*(gallery-.342),cz=z+t*1.398,Y=lift-.376;
          b.rod([x+side*.11,Y,cz],[x,Y,cz],.164,'#c8cace',12);
          b.rod([x,Y,cz],[x-side*.018,Y,cz],.119,'#293339',12);
          for(let k=-1;k<=1;k++)b.box(x-side*.027,Y+k*.046,cz,.014,.012,.16,steel,0,'metal');
        }
      }
      // White acoustic ceiling tiles with intermittent ventilation grilles.
      for(let j=0;j<3;j++)for(let i=-2;i<=2;i++) {
        const z=i*4.64,x=side*(3.32+j*3.98);
        panel(x,z,.374,2.32,h-.084,'#fafaff');
      }
      for(let j=-2;j<3;j++) {
        const z=j*4.4;
        b.box(side*1.555,h-.061,z,.72,.124,.64,'#8d8b8c',0,'metal');
        for(let k=-3;k<=3;k++)b.box(side*1.555,h-.138,z+k*.081,.681,.023,.027,'#39383d',0,'metal');
      }
      b.box(10.48*side,h/2,-l+.044,5.94,h,.115,brick,0,'brick');
    }
    for(let j=-15;j<=15;j++)b.box(j*.88,h-.014,0,.016,.029,23.97,'#817f7e');
    for(let j=-13;j<=13;j++)b.box(0,h-.014,j*.88,26.97,.029,.016,'#817f7e');
    R.windows(-1,12,20.82,lift+.858,2*lift-.941);
    R.windows(1,12,20.82,lift+.858,2*lift-.941);
    lingxiStair(R,lift,gallery);
    for(const z of [1.141,6.963])desk(-10.455,z,lift,3.414,1.145,4);
    for(const z of [2.87,8.68])rack(-6.714,z,4.877,PI/2);
    for(const z of [-8.06,-3.42])desk(10.761,z,lift,3.56,1.13,3);
    for(const z of [-8.665,-2.887,2.887,8.665]) {
      if(z< -5)rack(-6.714,z,4.877,PI/2);
      if(z<6)rack(6.714,z,4.877,-PI/2);
      else rack(6.714,7.271,2.091,-PI/2);
    }
    for(const z of [-9.019,-3.213])rack(7.429,z,4.87,PI/2,lift);
    for(const x of [-4.113,0,4.113])rack(x,-10.978,2.805);
    // 24 shallow risers leading to the window seats. The low shelves on
    // the room side protect the landing and make the approach unambiguous.
    const start=8.981,end=.631,dz=(start-end)/24,sx=10.82;
    const wide=3.34;
    b.box(10.325,(lift-.287)/2,.542,6.31,lift-.287,.194,facing);
    b.step(10.33,(end-l)/2,6.34,end+l,lift);
    b.block(7.177,-5.473,.342,13.064);
    for(const s of sides) {
      const x=sx+s*wide/2;
      b.block(x,(start+end)/2,.127,start-end+.036);
      b.beam([x,1.018,start],[x,lift+1.01,end],.072,.065,bar);
      b.beam([x,.484,start],[x,lift+.471,end],.04,.043,steel);
      for(let i=0;i<=12;i++) {
        const z=start-2*i*dz,y=lift*i/12;
        b.box(x,y+.524,z,.061,1.047,.063,bar,0,'metal');
      }
    }
    for(let i=0;i<24;i++) {
      const z=start-(i+.5)*dz,y=lift*(i+1)/24;
      b.box(sx,.5*y,z,wide,y,dz-.001,'#ccc9bf');
      b.box(sx,y+.006,z+.139,wide,.013,.046,'#9c9d95',0,'metal');
      b.step(sx,z,wide,dz,y);
    }
    // Side walls run to the stair threshold, enclosing the unoccupied void.
    for(const [x,w] of [[8.156,1.963],[12.997,1.003]]) {
      b.box(x,1.964,(start+end)/2,w,3.928,start-end,brick,0,'brick');
      R.block(x,(start+end)/2,w,start-end+.014);
    }
    b.box(10.741,4.706,start+.115,3.477,.532,.091,bar,0,'metal');
    b.sign(10.741,4.712,start+.171,3.111,.296,'↑   阅览廊   ·   力学荐读',ivory);
    b.sign(10.737,4.705,start+.06,3.091,.296,'↓   主阅览区',ivory,null,PI);
    // Central long table, sockets, leather chairs and two quiet lounge bays.
    // The backrests and seat pads use a single rounded upholstered section.
    // Store the transforms in room coordinates, where the study cameras live.
    const pads=[];
    function cushion(p,y,z,w,h,d,tilt){
      const [x0,z0]=p.pt(0,z);
      const m=new T.Matrix4().makeRotationY(p.a);
      m.multiply(new T.Matrix4().makeRotationX(tilt));
      m.scale(new T.Vector3(w,h,d)).setPosition(x0-R.X,y,z0);
      pads.push(m);
    }
    for(let j=-1;j<=1;j++) {
      const z=j*2.934;
      b.box(0,.778,z,2.05,.11,2.924,'#934a32',0,'wood');
      b.box(0,.68,z,1.988,.094,2.864,'#542b22',0,'wood');
      for(const s of sides){
        b.box(0,.356,z+s*1.146,1.55,.711,.102,'#6d3221',0,'wood');
        b.box(0,.052,z+s*1.146,1.57,.104,.121,'#402a22',0,'wood');
        b.box(0,.809,z+s*1.459,2.038,.019,.008,'#ac654b',0,'wood');
        floor.contact(0,z+s*1.146,1.31,.21);
      }
      for(let k=-1;k<=1;k++) {
        const zz=z+k*.937;
        for(const s of sides) {
          const yaw=s<0?PI/2:-PI/2,px=s*1.326,q=b.frame(px,zz,yaw);
          cushion(q,.444,0,.514,.517,.113,-PI/2);
          cushion(q,.779,-.213,.52,.61,.119,-.083);
          for(const t of sides)for(const i of sides){
            q.box(.193*t,.205,.187*i,.044,.406,.043,'#533326',0,'wood');
            floor.contact(px-s*.187*i,zz+.193*t,.12);
          }
          floor.contact(px,zz,.51,.45,.49);
          b.box(s*.673,.84,zz,.151,.014,.094,'#d9cbc2',0,'metal');
          for(const t of sides)b.box(s*.673+t*.031,.852,zz,.019,.011,.027,bar);
          const row=s>0?1:0;
          studySeat(R,(j+1)*6+row*3+k+2,'C'+(j+2),row,k+1,px,0,zz,yaw);
        }
      }
    }
    R.block(0,0,3.236,8.81);
    for(const s of sides) {
      for(const z of [-6.88,5.8]) {
        for(const t of sides) {
          const p=b.frame(s*4.758,z+t*1.125,t<0?0:PI);
          p.box(0,.247,0,.873,.334,.741,'#202532',0,'flat');
          cushion(p,.688,-.337,.876,.541,.176,-.087);
          cushion(p,.486,.066,.671,.59,.178,-PI/2);
          for(const k of sides) {
            const x=.402*k;
            p.box(x,.51,-.026,.127,.209,.699,leather,0,'flat');
            p.box(x,.722,-.142,.071,.05,.542,'#9a5839',0,'wood');
            p.beam([x,.722,.129],[x,.662,.281],.071,.044,'#9a5839','wood');
            p.beam([x,.662,.281],[x,.46,.339],.071,.044,'#9a5839','wood');
            for(const i of sides)p.box(x,.053,i*.31,.052,.107,.051,'#b8baba',0,'metal');
          }
          R.block(s*4.758,z+t*1.125,.93,.826);
        }
        b.box(s*4.758,.227,z,.919,.457,.817,wood,0,'wood');
        book(b,s*4.758,.462,z,.381,.283,-.19);
        R.block(s*4.758,z,.933,.827);
      }
      fern(R,4.15*s,10.927,2.064);
      fern(R,5.458*s,-9.372,1.964);
    }
    // Four indexed rings give the cushions continuous curved normals without
    // tessellating the large flat faces. The same mesh fits all 52 pads.
    const padded=new T.BufferGeometry(),points=[],normals=[],indices=[];
    for(const [z,r] of [[-.5,.032],[-.214,.092],[.214,.092],[.5,.032]]){
      const start=points.length/3;
      for(let j=0;j<12;j++){
        const quadrant=Math.floor(j/3),a=quadrant*PI/2+(j%3)*PI/4;
        const x=Math.cos(a),y=Math.sin(a);
        points.push((quadrant===1||quadrant===2?-.408:.408)+r*x,(quadrant<2?.408:-.408)+r*y,z);
        if(r<.05)normals.push(0,0,Math.sign(z));else normals.push(x,y,0);
        const k=start+j,t=start+(j+1)%12;
        if(start)indices.push(k-12,t-12,k,k,t-12,t);
        if(j>0&&j<11&&r<.05)indices.push(start,z>0?k:t,z>0?t:k);
      }
    }
    padded.setAttribute('position',new T.Float32BufferAttribute(points,3));
    padded.setAttribute('normal',new T.Float32BufferAttribute(normals,3));padded.setIndex(indices);
    furnitureGroup(R,padded,polished('#101a29','#526b82',36,.12),pads);
    const way=b.frame(6.844,6.483,-PI/2);
    way.box(0,2.283,.018,3.769,.672,.084,bar,0,'metal');
    way.sign(0,2.283,.073,3.16,.348,'力学荐读   →',ivory);
    for(const s of sides)way.rod([s*1.633,2.283,-.308],[s*1.633,2.283,.032],.044,bar);
    for(const s of sides) {
      b.box(4.441*s,3.89,l-.463,4.714,.12,.071,'#f1cd95',0,'lit');
      b.box(4.441*s,7.77,l-.463,4.714,.12,.071,'#f1cd95',0,'lit');
    }
    // Brick portal and library wayfinding leave the exit sightline open.
    for(const s of sides) {
      b.box(4.47*s,h/2,l-.218,5.185,h,.432,brick,0,'brick');
      b.box(1.81*s,2.01,l-.144,.256,4.02,.479,facing);
      b.box(5.914*s,2.013,l-.544,.622,.686,.091,bar);
      b.sign(5.914*s,2.018,l-.61,.511,.364,'202',ivory,null,PI);
    }
    b.box(0,h/2+1.992,l-.139,3.819,h-3.977,.393,brick,0,'brick');
    b.sign(0,5.862,l-.469,5.473,.714,'令 希 图 书 馆',ivory,null,PI);
    b.sign(0,5.123,l-.468,4.3,.243,'LINGXI    LIBRARY',ivory,null,PI);
    R.close();
  }

  // The camera in the university's welcoming film looks back across the
  // outdoor deck towards a brick-red facade with vertical lettering.
  function shuiyiRoom() {
    const R=shell('shuiyi',5700,17.8,18.6,4.03,'quartz','#b28471','#58392e',3.09);
    const {b,a,l,h,planes,panel}=R,railing='#553b2d',red='#a96550',weave='#39443f',
      light='#f9eee0',frame='#3c4547',deck=R.floor.c,cut=2.28;
    // The exterior has its own sky shell. The material is shared with the
    // indoor window views, including season and time-of-day changes.
    // A shallow dome keeps the horizon level when the player turns in
    // place. The last band closes overhead without visible cube corners.
    const dome=[[24,-6.8,.06],[24,-1.2,.35],[24,1.55,.549],[23.9,4.98,.721],
      [22.4,10.8,.839],[18.2,16.7,.906],[12,21.41,.963],[6,23.9,.983],[0,24.66,.999]];
    const sample=(i,[r,y])=>[r*Math.sin(i*TAU/48),y,-1.39-r*Math.cos(i*TAU/48)];
    const skyU=i=>.025+.95*Math.abs(1-((i+14)%48)/24);
    for(let i=0;i<48;i++)for(let j=1;j<dome.length;j++) {
      const lo=dome[j-1],hi=dome[j];
      planes.quad(vista,[sample(i,hi),sample(i+1,hi),sample(i+1,lo),sample(i,lo)],
        skyU(i),lo[2],skyU(i+1),hi[2]);
    }
    b.box(0,-3.34,0,52.8,.34,52.8,'#4e6942',0,'lawn');
    b.box(0,-.24,-l+.13,17.98,.47,.445,railing,0,'wood');
    rect(deck,-a,-l,2*a,l+cut,'#543a2d');
    for(let j=0;j<51;j++) {
      const z=-l+j*.227;
      for(let k=-1;k<4;k++) {
        const x=-a+j%3*1.737+k*5.3;
        rect(deck,x,z,5.272,.21,pick(['#946550','#79523f','#855944','#8f6249']));
        rect(deck,x,z,5.272,.013,'#fbc88f8a');
      }
    }
    // The timber covers the tiled floor's original grain. Paint along the
    // planks and stamp soft contact at the feet on the same lazy floor map.
    R.floor.decorate(c=>{
      const grain=randomSeed(64117);
      for(let j=0;j<51;j++){
        const z=-l+j*.227;
        rect(c,-a,z,2*a,.21,gradient(c,0,z,0,z+.21,'#ffe6bc19','#97643502','#30180e39'));
        for(let k=0;k<8;k++)rect(c,-a+2*a*grain(),z+.03+.14*grain(),.22+1.71*grain(),.022,
          k%2?'#351c1930':'#ffd8a623');
      }
    });
    function rail(x,z,angle,w,count) {
      const p=b.frame(x,z,angle);
      R.floor.decorate(c=>{
        c.save();c.translate(x,z);c.rotate(-angle);
        rect(c,-w/2,-.34,w,.68,gradient(c,0,-.34,0,.34,'#29160d00','#28170d65','#29160d00'));
        c.restore();
      });
      for(const y of [.26,1.113])p.box(0,y,0,w,.128,.122,railing,0,'wood');
      for(let j=0;j<count;j++) {
        const x0=w*(j/count-.5),x1=x0+w/count;
        for(const sign of sides)p.beam([x0,.68-.37*sign,.009*sign],[x1,.68+.37*sign,.009*sign],.061,.063,railing,'wood');
      }
      for(let i=0;i<=count;i++) {
        const xx=w*(i/count-.5),[px,pz]=p.pt(xx,0);
        R.floor.contact(px-R.X,pz,.281,.281,.97);
        p.box(xx,.59,0,.131,1.18,.129,railing,0,'wood');
        p.box(xx,1.194,0,.165,.044,.165,'#422c22',0,'wood');
        if(i%2===1)p.box(xx,1.23,0,.127,.039,.128,'#ffe2a6',0,'lit');
      }
    }
    // A pair of flowering and golden trees frame the view from the doorway.
    // Pack three sprays on each fork in the same format as the street trees.
    const sprays=8*12*3+19*6+4*5*6+26*5,positions=new Float32Array(sprays*12);
    const uv=new Uint8Array(sprays*8),shade=new Uint8Array(sprays*16);
    let count=0;
    function spray(base,az,pitch,span,long,kind,light,flip,bare) {
      const u=sin(az),v=cos(az),r=sin(pitch),h=cos(pitch);
      const tile=kind===3?4:kind===4?3:kind,sector=(round(az*24/TAU)%24+24)%24;
      const roll=.34*sin(1.76*az+base[1]),fold=Math.min(.172,.089*span)*cos(az+base[2]);
      for(let i=0;i<4;i++,count++) {
        const end=i>1,side=i===1||i===2?1:-1;
        const across=side*span*.5,along=long*(end?.996:-.004);
        const tilt=roll*across+(end?fold:-fold)*side;
        positions[count*3]=base[0]+u*(along*r+tilt*h)+v*across;
        positions[count*3+1]=base[1]+along*h-tilt*r;
        positions[count*3+2]=base[2]+v*(along*r+tilt*h)-u*across;
        uv[count*2]=2*(tile%4)+(flip?side<0:side>0);
        uv[count*2+1]=(tile<4?2:0)+Number(end)+(bare?0:64);
        const t=light*(end?1.136:.826);
        shade[4*count]=91*t;
        shade[4*count+1]=138*t;
        shade[4*count+2]=(67*t&248)|(sector%8);
        shade[4*count+3]=8*sector+kind;
      }
    }
    // The uppermost bough carries on from the trunk. Share a ring
    // across each elbow, with no end caps cutting through the next limb.
    const wood=[],normals=[],dye=[],index=[],bark=rgb('#594435');
    const axis=V3(),radial=V3(),twist=new T.Quaternion();
    function taper(points,n) {
      for(let j=0;j<points.length;j++){
        const p=points[j-1]||points[j],q=points[j+1]||points[j];
        axis.set(q[0]-p[0],q[1]-p[1],q[2]-p[2]).normalize();
        twist.setFromUnitVectors(Yaxis,axis);
        const [x,y,z,r]=points[j],start=wood.length/3;
        for(let i=0;i<n;i++){
          const a=TAU*i/n,u=start+i,v=start+(i+1)%n;
          radial.set(cos(a),0,sin(a)).applyQuaternion(twist);
          wood.push(x+r*radial.x,y+r*radial.y,z+r*radial.z);
          normals.push(radial.x,radial.y,radial.z);dye.push(...bark,MM.bark);
          if(j)index.push(u-n,u,v-n,u,v,v-n);
          if(j===points.length-1)index.push(u,start+n,v);
        }
        if(j===points.length-1){
          wood.push(x+.073*axis.x,y+.073*axis.y,z+.073*axis.z);
          normals.push(axis.x,axis.y,axis.z);dye.push(...bark,MM.bark);
        }
      }
    }
    function tree(x,z,tall,kind) {
      const dx=.29*sin(z+x),dz=.24*cos(x-z);
      const trunk=[[x-.12*dx,-3.28,z-.39*dz,.287],[x,1.16,z,.187],
        [x+.5*dx,2.575,z+.5*dz,.121],[x+dx,3.99,z+dz,.051]];
      for(let k=0;k<12;k++) {
        // Retain the original two samples per fork, including the old colour pick.
        const t=k/11,a=k*2.4+x,turn=sin(a*3.76),rise=random(),reach=random();
        const r=(1.87+reach*.964)*(1-.71*t*t),gauge=.089-.045*t;
        const from=[x+dx*t,1.16+2.83*t,z+dz*t,gauge*(1.27-.27*t)];
        const tip=k===11?4.68+.47*rise:tall*.75-.5+.682*rise+1.69*t;
        const bend=[from[0]+.46*r*sin(a+.25*turn),mix(from[1],tip,.46),
          from[2]+.46*r*cos(a+.25*turn),gauge*.566];
        const p=[from[0]+r*sin(a),tip,from[2]+r*cos(a),gauge*.254];
        if(k===11)taper([...trunk,bend,p],9);
        else taper([from,bend,p],5);
        const flare=1.17-.63*t+.13*turn,light=.852+.205*t+.103*reach;
        spray(bend,a+.56,.562+.35*rise,2.845,2.64,kind,.811*light,k%2,true);
        spray(p,a-.37,flare,2.54,2.23+.49*reach,kind,light,k%2,true);
        spray(p,a+.64,.16+.532*rise,2.36,2.87-.41*reach,kind,light,!(k%2),false);
      }
    }
    // A second, lower row breaks up the soft painted treetops at the
    // horizon and shifts against them as the reader crosses the deck.
    for(let i=-9;i<=9;i++) {
      const x=i*1.97,z=-17.77-1.874*sin(i*1.364),h=4.02+.76*cos(i*2.397);
      for(let j=0;j<6;j++){
        const a=j*2.4+i,tilt=.663-.102*j+.113*sin(i+j);
        spray([x,-3.184,z],a,tilt,2.94,h+.45*cos(a),i%4?0:1,.731+.047*j,j%2,i%4===0||j%2);
      }
    }
    rail(0,-l+.164,0,17.49,11);
    for(const s of sides) {
      rail(s*(a-.142),-3.427,PI/2,11.46,7);
      for(let j=0;j<4;j++) {
        const x=s*(j===0?6.59:10.04+random()*3.9),z=-14.84+4.15*j,tall=3.8+random()*2.24;
        tree(x,z,tall,j===0?(s<0?3:4):0);
      }
      for(const z of [-6.76,-1.28]) {
        const x=s*8.14;
        b.box(x,.336,z,.854,.636,3.26,'#774432',0,'wood');
        for(let k=0;k<5;k++)b.box(x,.125+.107*k,z,.891,.039,3.297,railing,0,'wood');
        // Evergreen centres keep their needles through winter. Flowering
        // shoots around them shed leaves, revealing the soil and timber lip.
        b.box(x,.649,z,.764,.033,3.14,'#47372b');
        for(let j=-2;j<=2;j++) {
          const lift=random(),tilt=random(),bud=random(),a=2.4*j+z+s+bud;
          const base=[x+.07*sin(a),.652,z+j*.59+.108*cos(a)],h=.516+.249*lift;
          spray(base,a,.103*tilt,.421,h,1,.996,j%2,true);
          for(let k=0;k<3;k++){
            // Even a small pine carries the atlas's full winter droop.
            const dir=a+k*TAU/3+.17*sin(tilt*4+k);
            spray(base,dir,.396+.079*cos(dir+j),.439,h*(.842+.073*sin(dir-j)),1,.844,k%2,true);
          }
          for(const k of sides){
            const tip=[x+k*.187,.656,base[2]+.128*sin(a+k)];
            spray(tip,a+k*1.44,.362+.231*tilt,.427,.396+.093*k*cos(a),j%2?3:0,.88,k>0,(k>0)===(j%2===0));
          }
        }
        R.floor.contact(x,z,.831,2.95,.68);
        R.block(x,z,.895,3.285);
      }
    }
    // Irregular low growth between the taller trees and the elevated rail.
    for(let j=0;j<26;j++){
      const side=j>=14,step=side?(j-14)%6:j;
      const x=side?(j<20?-1:1)*(10.87+1.36*sin(4.21*j)):(j-6.5)*1.826;
      const z=side?-10.42+step*2.16:-12.7+1.23*cos(4.42*j);
      const h=1.12+.368*cos(3.712*j);
      for(let k=0;k<5;k++){
        const dir=k*2.4+j;
        spray([x,-3.193,z],dir,.816-.147*k,1.464,h+.228*sin(dir),j%3?0:1,.766+.041*k,k%2,!((j%3)&&k%2));
      }
    }
    const limbs=new T.BufferGeometry();
    limbs.setAttribute('position',new T.Float32BufferAttribute(wood,3));
    limbs.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    limbs.setAttribute('finish',new T.Uint8BufferAttribute(dye,4,true));
    limbs.setIndex(index);faceBatch(R.X,0).appendSurface(b,limbs);
    if(typeof groveIndex==='function') {
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.BufferAttribute(positions,3));
      g.setAttribute('uv',new T.BufferAttribute(uv,2));
      g.setAttribute('shade',new T.BufferAttribute(shade,4,true));
      g.setIndex(groveIndex(sprays));
      g.computeBoundingSphere();g.boundingSphere.radius+=.28;
      // The grove material is built after the rooms. Bind it on first entry.
      const crown=rooms.get(R.X).crown=new T.Mesh(g,null);
      crown.name='在水一方 · 露台树冠';
      R.root.add(crown);
    }
    // Open glazed doors separate a compact serving area from the terrace.
    const facade=b.frame(0,cut,PI);
    facade.box(0,6.559,0,17.8,7.04,.436,red,0,'brick');
    for(const s of sides) {
      facade.box(s*5.304,1.537,0,7.176,3.083,.43,red,0,'brick');
      facade.box(s*5.189,1.693,.226,5.18,2.457,.128,frame,0,'metal');
      for(let k=-2;k<=2;k++) {
        const x=s*5.19+k*1.006;
        facade.box(x,1.698,.303,.954,2.281,.065,'#33504c',0,'glass');
        facade.box(x,2.358,.347,.958,.052,.05,frame);
      }
      for(let k=0;k<5;k++) {
        const x=s*(.801+k*1.566);
        if(s===-1&&k===3)continue;
        for(const y of [5.05,8.377]) {
          facade.box(x,y,.237,1.04,2.14,.073,'#483831');
          facade.box(x,y,.291,.923,1.964,.053,'#425962',0,'glass');
          facade.box(x,y+.495,.337,.953,.069,.066,frame);
          facade.box(x,y-.926,.342,1.05,.251,.092,'#e3d1b5');
        }
      }
      facade.box(s*1.711,1.546,0,.151,3.092,.55,frame,0,'metal');
      R.block(s*5.32,cut,7.23,.524);
      for(let j=0;j<3;j++)panel(4.61*s,3.71+j*2.238,3.904,.172,h-.17);
      fern(R,s*2.167,1.565,1.64);
    }
    facade.box(-5.497,6.434,.228,1.417,6.818,.128,'#945b4c',0,'brick');
    facade.rod([-6.238,3.147,.292],[-6.238,9.927,.292],.033,'#ded1b5');
    for(let i=0;i<4;i++) {
      const y=6.785-i*.821;
      facade.sign(-5.437,y-.029,.321,.747,.728,'在水一方'[i],'#61362b',null,0,'brush');
      facade.sign(-5.463,y,.344,.749,.731,'在水一方'[i],light,null,0,'brush');
    }
    facade.box(0,3.139,.508,4.162,.104,1.315,'#576057',0,'metal');
    facade.sign(0,3.487,-.264,3.159,.435,'在 水 一 方',light,null,PI,'brush');
    // The drinks counter and door guides provide visual depth even before
    // the player steps out onto the open deck.
    const drinks=b.frame(-5.862,3.293);
    drinks.box(0,.49,0,4.943,.98,1.298,railing,0,'wood');
    drinks.box(0,.993,0,5.031,.107,1.421,'#e1cbaa');
    drinks.box(0,2.124,-.701,4.465,1.787,.096,frame);
    drinks.sign(0,2.532,-.626,3.624,.355,'冰 饮    ·    果 茶',light);
    drinks.sign(0,1.989,-.626,2.719,.194,'青 柠    杨 梅    乌 梅',light);
    for(let j=-1;j<=1;j++) {
      const x=j*1.238;
      drinks.cyl(x,1.114,.294,.199,.23,.129,frame,10,'metal');
      drinks.cyl(x,1.547,.294,.224,.2,.727,['#9da237','#ba5547','#6e2931'][j+1],12);
      drinks.cyl(x,1.942,.294,.232,.229,.064,steel,12,'metal');
      drinks.rod([x,1.286,.413],[x,1.286,.647],.033,frame);
      drinks.rod([x,1.286,.638],[x,1.193,.638],.022,steel);
    }
    R.block(-5.862,3.275,5.024,1.474);
    for(const s of sides) {
      const t=b.frame(2.273*s,cut+.334);
      t.box(0,1.692,0,.583,1.668,.092,frame,0,'metal');
      for(let j=0;j<2;j++)t.sign(0,1.936-.539*j,.062,.368,.427,(s===1?'露台':'户外')[j],light);
      t.box(0,2.552,0,.637,.06,.108,'#f6d6a1',0,'lit');
      const x=1.684*s;
      b.box(x,.093,cut+.138,.136,.187,.421,steel);
      b.box(x,1.5,cut+.314,.159,2.986,.11,'#8a8d84',0,'metal');
    }
    const c=b.frame(6.037,5.583,0);
    c.box(0,.534,0,4.692,1.068,1,'#754636',0,'wood');
    c.box(0,1.091,0,4.831,.083,1.135,'#eee1cf');
    c.sign(0,.604,.527,2.622,.342,'现 烤 肉 串',light);
    c.box(0,.543,-1.876,4.811,1.087,1.026,'#657371',0,'metal');
    c.box(0,1.126,-1.876,4.85,.135,1.043,'#3b383a',0,'metal');
    for(let j=0;j<8;j++) {
      const x=.648+.203*j;
      c.cyl(x,1.238,.023,.081,.071,.217,j%3===0?'#77ac8b':'#dca64f',10);
      c.cyl(x,1.363,.023,.081,.079,.033,ivory,10);
      c.rod([x,1.355,.023],[x+.03,1.487,.033],.009,'#e4c996');
    }
    for(const x of [-2.018,-1.371,-.734]) {
      c.cyl(x,1.172,.047,.267,.232,.075,ivory,16);
      for(let j=-2;j<=2;j++) {
        const px=x+.063*j;
        c.rod([px,1.251,-.211],[px,1.251,.414],.005,'#dcbc75',6,'wood');
        for(let k=-1;k<=1;k++)c.box(px,1.249,k*.106,.055,.064,.095,k?'#a34523':'#d18c4c',.146);
      }
    }
    // Plate return and wall menu by the booth.
    const poster=menuBoard();
    const label=b.frame(8.639,6.561,-PI/2);
    label.box(0,2.143,0,3.18,1.77,.156,frame);
    planes.wall(poster,8.533,2.139,6.561,3.018,1.514,-PI/2);
    for(let k=-1;k<=1;k++) {
      const x=5.948+1.412*k;
      b.box(x,.511,8.923,1.403,1.023,.691,railing,0,'wood');
      b.box(x,1.029,8.923,1.416,.074,.752,'#e7d2bc');
      for(let j=0;j<=3;j++)b.cyl(x,1.102+.051*j,8.887,.223,.138,.057,ivory,12);
    }
    b.sign(5.945,1.921,9.174,2.711,.316,'餐 具 回 收',light,null,PI);
    R.block(5.938,8.925,4.248,.773);
    c.box(0,2.671,-2.624,3.45,1.041,.145,frame);
    c.sign(0,2.63,-2.536,2.545,.276,'烧烤   ·   茶饮',light);
    for(let j=0;j<16;j++)c.box(-2.127+.271*j,1.224,-1.863,.034,.064,.732,j%4===0?'#da8857':'#3b383a',0,'metal');
    reader(R,5.24,4.54,0,3,'serve');
    R.block(6.037,4.618,4.82,3.047);
    // Small groups at woven outdoor tables. Raised rims, skewers and paper
    // cups follow the camera close-up at 01:24 in the welcome film.
    for(const s of sides)for(let row=0;row<2;row++)for(let col=0;col<2;col++) {
      const x=s*(2.78+col*3.219),z=-6.51+row*4.488,p=b.frame(x,z);
      p.box(0,.761,0,1.821,.097,1.104,weave);
      p.box(0,.815,0,1.69,.011,.963,'#6a8275',0,'glass');
      for(const k of sides)for(const t of sides) {
        const q=p.frame(.475*k,t*.862,t<0?PI:0);
        p.box(.789*k,.369,t*.438,.069,.738,.069,weave);
        R.floor.contact(x+.789*k,z+t*.438,.193,.193);
        q.box(0,.431,0,.591,.086,.526,weave);
        q.box(0,.511,-.051,.481,.089,.418,'#787c6b');
        q.box(0,.829,.205,.478,.396,.088,'#4e594f');
        q.box(0,.78,.257,.598,.672,.083,weave);
        for(let j=0;j<6;j++)q.box(0,.58+j*.083,.299,.568,.018,.014,'#5b6257',0,'wood');
        for(const u of sides) {
          q.box(.253*u,.235,0,.049,.468,.453,weave);
          R.floor.contact(x+.475*k+.253*u,z+t*.862,.145,.52,.79);
          q.box(.264*u,.606,.023,.045,.303,.473,weave);
        }
      }
      if(col===0||row===1) {
        p.cyl(0,.854,0,.24,.197,.061,'#f8f4de',14);
        for(let j=-2;j<=2;j++) {
          const dx=.053*j;
          p.rod([dx,.915,-.281],[dx,.915,.329],.005,'#e2b275',6,'wood');
          for(let k=-2;k<=0;k++)p.box(dx,.916,.105*k,.049,.06,.087,k===-1?'#ac4b22':'#804623',.13,'flat');
        }
        for(const k of sides) {
          p.cyl(.595*k,.935,.235*k,.075,.055,.226,k===1?'#7bbca2':'#dab781',10);
          p.cyl(.595*k,1.057,.235*k,.082,.08,.025,ivory,10);
          p.rod([.595*k,1.061,.235*k],[.624*k,1.215,.266*k],.008,'#dcae68');
        }
        if(row===0) {
          reader(R,x-.464,z+.883,PI,s===1?2:1,'eat');
          p.cyl(-.401,.879,.132,.169,.12,.104,'#eee9d9',16);
          p.cyl(-.401,.936,.132,.149,.148,.02,'#c59c62',16);
          p.cyl(.327,.849,-.189,.148,.105,.052,'#eee9d9',16);
          for(let j=-2;j<=2;j++)p.box(.333+.042*j,.901,-.186,.033,.052,.197,j%2?'#659c46':'#8eb73e',-.122);
        }
      }
      R.block(x,z,1.85,2.382);
    }
    R.close();
  }

  // Rolled upholstery and the spun pedestal share the rooms' static faces.
  // Each section gives height, corner radius, vertical normal and finish.
  // Keep inset faces flat and blend the light over the turned edges.
  function seatProfile(w,d,r,levels,upright=false,foot=false){
    const xyz=[],normals=[],finish=[],index=[],count=foot?14:8;
    for(const [row,[y,edge,ny,color]] of levels.entries()){
      const radial=Math.sqrt(1-ny*ny),coat=[...rgb(color),foot?MM.metal:MM.plush];
      for(let j=0;j<count;j++){
        const u=foot?Math.sin(j*TAU/count):j===1||j===2?1:j===5||j===6?-1:0;
        const v=foot?Math.cos(j*TAU/count):j===0||j===7?1:j===3||j===4?-1:0;
        const x=(j<4?1:-1)*(w*.5-r)+u*edge;
        const z=(j<2||j>5?1:-1)*(d*.5-r)+v*edge;
        if(upright){
          xyz.push(x,z,-y+z*.086);
          const slope=ny*.086+v*radial,len=Math.hypot(u*radial,slope,ny);
          normals.push(u*radial/len,slope/len,-ny/len);
        }else{
          xyz.push(x,y,z);normals.push(u*radial,ny,v*radial);
        }
        finish.push(...coat);
        const i=row*count+j,n=row*count+(j+1)%count;
        if(row)index.push(i-count,n-count,i,n-count,n,i);
        // The pedestal terminates inside the post and below the floor.
        if(!foot&&(!row||row===levels.length-1)&&j>0&&j<count-1)
          index.push(i-j,row?i:n,row?n:i);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    g.setAttribute('finish',new T.Uint8BufferAttribute(finish,4,true));
    g.setIndex(index);
    return (p,x,y,z)=>faceBatch(p.x,p.z).appendSurface(p.frame(x,z,0,y),g);
  }

  function seatPad(w,d,h,r,cloth,welt,upright=false){
    return seatProfile(w,d,r,[[-h*.5,r*.64,-1,welt],[0,r,0,cloth],[h*.5,r*.64,1,cloth]],upright);
  }

  // Haiyu 602, based on the mechanics department's photographs of the
  // Lingxi seminar. The stage and screen remain clear for player talks.
  function haiyuRoom() {
    const R=shell('haiyu',6000,10.4,16,3.715,'lab','#d6d6cf','#58615f',3.1);
    const {b,a,l,h,panel,planes}=R,trim='#51585c',white='#e9e9e5',dark='#252b2f',carpet=R.floor.c;
    const ochre='#cf995f',cool='#7f8b92',wall='#c7c8c6',screenZ=-7.37;
    // Cool grey porcelain floor. Narrow joints, slight shifts of tile tone.
    rect(carpet,-a,-l,a*2,l*2,'#818881');
    for(let j=-7;j<7;j++)for(let i=-5;i<5;i++)rect(carpet,1.15*i,1.15*j,1.14,1.14,
      ['#a2aaa9','#9ca6a5','#9da6a2','#a3a9a8'][(j+2*i+24)%4]);
    b.block(0,-7.748,10.43,.67);
    b.box(0,1.775,-7.761,10.404,3.55,.478,wall);
    b.box(0,.101,-7.456,10.393,.192,.119,trim);
    b.box(0,1.32,-7.485,10.386,.097,.083,'#8b9494');
    for(let i=-5;i<=5;i++)b.box(.885*i,1.661,-7.513,.008,3.313,.021,'#969b99');
    for(const x of [-3.79,-2.184,1.129,2.77]) {
      b.box(x,.354,-7.469,.112,.11,.038,white);
      for(const j of sides)b.box(x+.023*j,.358,-7.444,.009,.024,.014,trim);
    }
    b.box(0,3.509,-7.414,10.42,.417,1.158,white);
    for(let i=-3;i<=3;i++) {
      b.cyl(i*1.327,3.301,-7.105,.088,.086,.032,'#858984',12,'metal');
      b.cyl(i*1.327,3.282,-7.105,.064,.062,.011,'#fffbe3',12,'lit');
    }
    // Slim screen, ceiling speakers and a camera above the lecturer.
    b.box(0,1.925,screenZ-.084,4.792,2.696,.154,dark,0,'metal');
    b.box(.416,3.338,-6.76,.312,.056,.225,trim,0,'metal');
    b.box(.416,3.421,-6.835,.198,.122,.141,white);
    b.rod([.416,3.43,-6.827],[.416,3.43,-6.698],.069,dark);
    b.rod([.416,3.43,-6.698],[.416,3.43,-6.681],.043,'#326986');
    for(const s of sides) {
      b.box(2.511*s,3.496,-6.811,.252,.336,.169,'#d9d8d3',0,'metal');
      for(let j=0;j<8;j++)b.box(2.511*s,3.379+j*.034,-6.722,.188,.009,.012,'#999d99');
    }
    // Only repaint when the host changes the subtitle. All lettering,
    // silhouettes and truss lines are drawn here, including in offline mode.
    const page=paper(896,504),screen=canvasMaterial(page),cream='#fff0cc';
    planes.wall(screen,0,1.925,screenZ,4.698,2.643);
    let shown;
    entries.haiyu.lecture=(caption='')=>{
      const note=Array.from(String(caption||'').replace(/\s+/g,' ').trim()).slice(0,24).join('');
      if(note===shown)return;
      shown=note;
      rect(page,0,0,896,504,gradient(page,0,0,892,504,'#711e22','#b74032','#7f1c21'));
      for(let j=0;j<15;j++) {
        const points=[];
        for(let i=0;i<=96;i++) {
          const x=i*9.36,y=407+j*3.4+34*Math.sin(.0078*x+j*.084)-.065*(x-448);
          points.push([x,y]);
        }
        line(page,points,j%3?'#ffd17b53':'#ffd17b9c',1.2);
      }
      for(let k=0;k<21;k++) {
        const x=18+k*43,y=411-k*1.419;
        line(page,[[x,y],[x+21,y-35],[x+43,y-1],[x,y]],'#fedba62b',1.2);
      }
      text(page,'大 连 理 工 大 学   /   工 程 力 学 系',43,48,21,cream,'left',600);
      text(page,'海宇楼  602',853,48,22,cream,'right',600);
      rect(page,42,83,811,1,'#f6d6957a');
      const font='"STKaiti","KaiTi","SimSun",serif';
      text(page,'令希力智讲坛',451,220,96,'#641d24','center',700,font);
      text(page,'令希力智讲坛',448,215,96,'#fff2d7','center',700,font);
      rect(page,163,291,570,2,'#f1c381');
      path(page,[[448,281],[459,292],[448,303],[437,292]],cream);
      text(page,note||'工程力学  ·  校园学术交流',448,343,31,cream,'center',500);
      screen.map.needsUpdate=true;
    };
    entries.haiyu.lecture();
    // Right-side window band with full-height grey curtains.
    R.windows(1,8,12.68,.428,3.342);
    b.block(a-.293,0,.669,14.165);
    const side=b.frame(a-.47,0,-PI/2);
    for(let j=-2;j<=2;j++) {
      const x=j*3.142;
      for(let i=-5;i<=5;i++)side.box(x+.119*i,1.731,.071*(i%2),.168,3.272,.061,
        i%2?'#788492':'#adb5bf',i%2?.826:-.826,'flat');
      side.box(x,.058,-.04,1.344,.043,.203,'#fff6da',0,'lit');
    }
    for(let i=-4;i<5;i++) {
      const z=1.788*i;
      b.box(-a+.043,1.713,z,.073,3.31,1.77,i%2?'#cbcdcb':'#d3d3cd');
      b.box(-a+.098,1.336,z,.041,.084,1.788,'#969e9e',0,'metal');
    }
    // The central folded ceiling is bracketed by long recessed strips.
    for(const s of sides) {
      b.box(s*3.986,h-.091,0,1.828,.188,16.071,white);
      b.box(s*3.033,h-.073,0,.251,.146,15.93,cool);
      for(let k=-2;k<=2;k++)panel(s*3.021,k*3.056,.211,2.866,h-.165,'#fffdf4');
      for(let i=0;i<9;i++){
        const z=-6.273+i*1.567;
        const y=h-.116-.054*(i%2);
        b.face([[0,h-.012,z-.741],[s*2.749,y,z-.718],[s*2.749,h-.032,z+.685],[0,h-.012,z+.741]],white);
        b.beam([s*.026,h-.047,z-.666],[s*2.784,y-.054,z-.719],.125,.084,'#f0efec');
      }
    }
    function bottle(p,x,z,y) {
      p.cyl(x,y+.077,z,.037,.033,.154,'#b5d2d6',9,'glass');
      p.cyl(x,y+.159,z,.021,.035,.031,'#d3e3e5',9,'glass');
      p.cyl(x,y+.093,z,.038,.038,.042,'#ac3d36',10);
      p.cyl(x,y+.181,z,.017,.018,.022,'#cc3d33',9);
    }
    function cup(p,x,z,y) {
      p.cyl(x,y+.069,z,.047,.033,.138,white,10);
      p.cyl(x,y+.066,z,.044,.04,.046,'#a57241',10);
      p.cyl(x,y+.142,z,.048,.049,.014,dark,10);
    }
    const stand=b.frame(-2.767,-5.619);
    stand.box(0,.073,0,.762,.146,.602,dark,0,'metal');
    stand.box(0,.538,0,.557,.943,.388,trim,0,'metal');
    stand.box(0,1.004,0,1.028,.098,.684,'#393839',0,'wood');
    stand.box(0,.857,.238,.921,.243,.055,white);
    stand.sign(0,.857,.277,.825,.156,'大连理工大学','#1b6282',null,0,'brush');
    laptop(stand,.102,1.054,.022,PI);
    // Leave a sheet's width between the microphone and the laptop.
    pencilledNote(R,'letter',-3.049,1.055,-5.434,PI+.086);
    bottle(stand,.389,.133,1.054);
    stand.rod([-.454,1.033,.171],[-.454,1.417,-.024],.012,dark);
    stand.oval(-.454,1.432,-.036,.026,.027,.049,'#953b31');
    R.block(-2.767,-5.619,1.063,.716);
    const rack=b.frame(-4.226,-6.894);
    rack.box(0,.55,0,.787,1.099,.756,dark,0,'metal');
    for(let i=0;i<7;i++) {
      rack.box(0,.272+.111*i,.395,.696,.091,.042,trim,0,'metal');
      rack.box(.238,.273+.111*i,.422,.024,.024,.016,i%2?'#95d5a7':'#f0b161',0,'lit');
    }
    for(let i=-1;i<=1;i++)rack.rod([.154*i,1.074,.018],[.176*i,1.432,.031],.008,dark);
    R.block(-4.226,-6.894,.835,.834);
    // Cream tables with thin birch edges and dark mesh swivel chairs.
    const seat=seatPad(.486,.415,.104,.052,'#3c454c','#22292d');
    for(const s of sides)for(let row=0;row<5;row++) {
      const x=2.262*s,z=-3.133+row*1.794,p=b.frame(x,z);
      p.box(0,.761,0,2.85,.038,.638,'#eae6dc',0,'wood');
      p.box(0,.733,0,2.84,.021,.628,ochre,0,'wood');
      p.box(0,.589,0,2.727,.273,.062,'#a7b3b4',0,'metal');
      for(const end of sides) {
        p.box(1.256*end,.388,0,.066,.711,.089,'#bdc5c3',0,'metal');
        p.box(1.256*end,.036,0,.071,.072,.557,cool,0,'metal');
        R.floor.contact(x+1.256*end,z,.138,.434);
      }
      for(let j=-1;j<=1;j++){
        const dx=j*.929,q=p.frame(dx,.565),n=(row*3+j+1)+(s>0?15:0);
        q.cyl(0,.263,0,.034,.051,.372,cool,8,'metal');
        for(let k=0;k<5;k++) {
          const t=k*TAU/5,u=.229*Math.cos(t),v=.229*Math.sin(t);
          q.rod([0,.135,0],[u,.063,v],.023,dark);
          const a=.09*v,c=.09*u;
          q.rod([u-a,.032,v+c],[u+a,.032,v-c],.035,dark,6,'flat');
        }
        R.floor.contact(x+dx,z+.565,.389,.381,.57);
        seat(q,0,.442,0);
        q.beam([0,.529,.184],[0,1.001,.231],.462,.049,trim,'plush');
        for(const t of sides)q.beam([.211*t,.423,.15],[.235*t,1.004,.231],.035,.052,dark);
        // Recessed stitching follows the rake of the back.
        for(let k=0;k<6;k++){
          const y=.572+k*.077,z=.21+(y-.529)*.047/.472;
          q.face([[-.218,y-.005,z],[.218,y-.005,z],[.218,y+.005,z+.001],
            [-.218,y+.005,z+.001]],'#373f46','plush');
        }
        if([1,5,9,11,15,19,21,26].includes(n)){
          reader(R,x+dx,z+.534,PI,n%6);
          p.box(dx,.785,.132,.311,.01,.208,white,0,'flat');
          for(let i=0;i<5;i++)p.box(dx,.791,.078+.022*i,.238-i*.017,.003,.006,cool,0,'flat');
          p.rod([dx+.167,.79,.199],[dx+.21,.79,.06],.009,'#245167');
        }
        if(n%4===1||n===15)bottle(p,dx-.245,-.131,.781);
        if(n%5===0||n===9)cup(p,dx+.272,-.033,.781);
        if(n===3||n===17)laptop(p,dx,.781,.011);
      }
      R.block(x,z+.263,2.918,1.179);
    }
    b.box(2.588,1.764,l-.062,1.361,.446,.127,ink,0,'metal');
    b.sign(2.588,1.764,l-.149,1.174,.223,'海宇楼  602',white,null,PI);
    R.close();
  }

  // Future Learning Center. The renovation photographs show the ceiling
  // pattern, marble-grey floor, blue wall and exposed equipment. The tables
  // and the teaching demonstrator are a game-specific teaching arrangement.
  function futureRoom() {
    const R=shell('future',5800,21.6,21.2,4.48,'dark','#e5e3dd','#232b31',3.06);
    const {b,h,l,panel,planes,floor}=R,graphite='#202329',white='#eeece5',blue='#4375aa';
    const c=floor.c;
    for(const s of sides)R.windows(s,12,18.584,.42,3.87);
    // Square service lights interrupted by linear LEDs and an exposed
    // grid ceiling. Their drawn reflections share the floor texture.
    b.box(0,h-.046,0,21.54,.092,21.14,graphite);
    for(let j=-32;j<=32;j++)b.box(j*.331,h-.151,0,.068,.201,21.167,'#313338',0,'metal');
    for(let j=-3;j<=3;j++) {
      const z=j*3.011;
      panel(0,z,21.39,.178,h-.302,'#edfaff');
      floor.decorate(ctx=>{
        const glow=gradient(ctx,0,z-.156,0,z+.156,'#e7f8ff00','#ecfcff45','#ecfcff0a');
        rect(ctx,-10.66,z-.156,21.32,.312,glow);
      });
      for(let k=0;k<14;k++)rect(c,21*random()-10.71,z-.022+.03*random(),1.21*random(),.023,'#ffffff68');
    }
    for(let i=-2;i<=2;i++) {
      const x=i*4.42;
      b.box(x,h-.285,0,.071,.096,21.154,graphite,0,'metal');
      b.box(x,h-.347,0,.045,.033,21.131,'#eff9ff',0,'lit');
      rect(c,x-.043,-10.379,.069,20.758,'#f3fcff49');
    }
    for(const s of sides)for(const z of [-4.537,4.537]) {
      const x=s*4.421;
      b.box(x,h/2,z,.769,h,.763,'#e7dfcf',0,'metal');
      b.box(x,.079,z,.835,.158,.831,graphite);
      for(const t of sides)b.box(x+t*.378,2.17,z+.369,.033,4.061,.042,'#95b1bb',0,'metal');
      const q=b.frame(x,z,-s*PI/2);
      q.box(0,1.355,.394,.423,.684,.043,'#222934',0,'metal');
      q.box(0,1.378,.421,.367,.587,.021,'#30729a',0,'lit');
      q.sign(0,1.443,.44,.316,.088,z<0?'研 讨':'自 习',white);
      q.sign(0,1.296,.44,.286,.103,(s===1?'B':'A')+(z<0?'2':'1'),white);
      R.block(x,z,.831,.83);
    }
    for(const z of [-7.54,-1.51,7.544])for(const s of sides) {
      const x=2.217*s;
      for(const u of sides) {
        b.box(x+.936*u,h-.343,z,.083,.068,1.962,'#edf7ff',0,'lit');
        b.box(x,h-.343,z+.937*u,1.796,.068,.081,'#edf7ff',0,'lit');
      }
      floor.decorate(ctx=>{
        for(const v of [.221,.16])line(ctx,[[x-.93,z-.934],[x+.93,z-.934],[x+.93,z+.934],[x-.93,z+.934]],'#e8f4fb26',v,true);
      });
      b.box(x,h-.288,z,1.361,.149,1.362,'#d3d4cf',0,'metal');
      b.box(x,h-.366,z,1.073,.084,1.068,'#777d81',0,'metal');
      for(let j=-5;j<=5;j++)b.box(x,h-.424,z+.086*j,.931,.024,.043,'#bbc2c2',0,'metal');
    }
    b.box(0,2.208,-l+.121,21.508,4.414,.206,blue);
    b.box(0,2.61,-l+.276,6.413,3.36,.118,'#23323a',0,'metal');
    planes.wall(bridgeScreen(),0,2.609,-l+.345,6.277,3.216);
    for(const s of sides) {
      b.sign(s*6.948,2.78,-l+.252,5.227,.613,s>0?'智 慧 城 市':'未 来 学 习 中 心',white);
      b.sign(s*6.949,2.137,-l+.256,3.97,.252,s>0?'SMART   CITY':'FUTURE   LEARNING   CENTER','#e5f4fa');
      b.box(s*6.906,.362,-l+.68,4.628,.717,1.113,white);
      for(let j=-1;j<=1;j++)b.box(s*6.906+j*1.51,.388,-l+1.264,1.48,.594,.049,'#b1bfc2');
      R.block(s*6.906,-l+.684,4.657,1.258);
    }
    // A small bridge study on a display table. Red hangers terminate
    // at the deck and the two arches share a transverse support at the crown.
    const model=b.frame(0,-6.102);
    model.box(0,.454,0,3.81,.908,1.34,'#344351',0,'metal');
    model.box(0,.784,0,3.89,.072,1.428,'#bfefff',0,'lit');
    model.box(0,.918,0,4.381,.124,1.783,white,0,'wood');
    model.sign(0,.452,.698,2.633,.222,'彩虹桥   ·   结构模型',white);
    model.box(0,.997,0,4.134,.035,1.492,'#477c89');
    model.box(0,1.144,0,3.91,.092,.708,'#919ca2');
    for(const s of sides) {
      model.box(1.786*s,1.09,0,.258,.185,.826,'#c8c7c0');
      const level=x=>1.19+.873*(1-(x/1.765)**2);
      for(let j=0;j<16;j++) {
        const x=(j-8)*1.765/8,x2=x+1.765/8,z=.316*s;
        model.beam([x,level(x),z],[x2,level(x2),z],.054,.067,'#b62723');
        if(j)model.rod([x,1.183,z],[x,level(x),z],.005,'#cbd0cc');
        if(s>0&&j%4===0&&j)model.rod([x,level(x),-.319],[x,level(x),.319],.024,'#a62820');
      }
    }
    R.block(0,-6.102,4.367,1.816);
    const pads=sides.map(k=>seatPad(.504,.461,.126,.085,k>0?'#3b7591':'#315675','#273e52'));
    const back=seatPad(.473,.354,.062,.049,'#397797','#305573',true);
    const foot=seatProfile(0,0,0,[
      [0,.24,.23,'#142537'],[.025,.231,.72,'#647586'],[.057,.029,.98,'#34465a']
    ],false,true);
    const bench=seatPad(.726,1.248,.143,.073,'#416f8e','#274760');
    const base=seatProfile(1.534,1.216,.073,[
      [.074,.057,-1,'#1f3448'],[.103,.073,0,'#30536b'],
      [.357,.073,0,'#38627b'],[.382,.059,1,'#243e53']
    ]);
    const divider=seatProfile(.152,1.238,.047,[
      [.365,.037,-1,'#2c506b'],[.404,.047,0,'#395e8a'],[.807,.047,0,blue],
      [.816,.049,0,'#aac8d6'],[.838,.049,0,'#9ebdce'],[.847,.047,0,blue],
      [.922,.047,0,blue],[.949,.025,1,'#5487b1']
    ]);
    for(const s of sides) {
      for(const z of [-6.424,-.212,5.786]) {
        const x=s*7.557,p=b.frame(x,z);
        p.box(0,.743,0,3.715,.062,1.353,white,0,'wood');
        p.box(0,.682,0,3.641,.066,1.294,'#627e8b',0,'metal');
        p.box(0,.784,0,3.306,.022,.106,graphite,0,'metal');
        for(const k of sides) {
          p.box(k*1.552,.326,0,.098,.652,1.131,k>0?'#687a85':'#596f7d',0,'metal');
          floor.contact(x+k*1.552,z,.186,.887);
          for(let j=-1;j<=1;j++) {
            const dx=j*1.106,dz=k*.934;
            const q=p.frame(dx,dz,k<0?PI:0);
            pads[k>0?1:0](q,0,.449,0);
            back(q,0,.701,.225);
            // A formed steel spine goes from inside the pad to the back.
            q.beam([0,.416,.156],[0,.629,.225],.118,.035,'#354a56');
            q.cyl(0,.219,0,.034,.04,.393,steel,8,'metal');
            foot(q,0,0,0);
            floor.contact(x+dx,z+dz,.39,.389,.81);
            const index=z< -3?0:z<3?1:2,row=k>0?1:0;
            studySeat(R,(s>0?18:0)+index*6+row*3+j+2,(s>0?'B':'A')+(index+1),row,j+1,x+dx,0,z+dz,k>0?PI:0);
          }
        }
        R.block(x,z,3.671,2.394);
      }
      for(const z of [1.829,6.414]) {
        const x=2.709*s;
        // Back-to-back seats on a recessed plinth. The paired pads
        // bear on the common blue base, with a narrow welt at the joint.
        b.box(x,.043,z,1.417,.086,1.114,graphite,0,'metal');
        base(b,x,0,z);
        b.box(x,.378,z,1.521,.024,1.207,'#243e53',0,'plush');
        for(const k of sides)bench(b,x+k*.423,.4525,z);
        divider(b,x,0,z);
        floor.contact(x,z,1.266,1.012,.67);
        R.block(x,z,1.633,1.325);
      }
      fern(R,s*9.403,9.118,1.91);
    }
    R.close();
  }

  // The five boards and all the food fit in a single lazily painted
  // menu-sized atlas. No wood or second tray map to load on entry.
  const seventhBowls=[
    [[6,150,79,85],[2,280,43,43],[0,280,116,43]],
    [[4,86,97,71],[2,246,97,71]],
    [[6,59,97,50],[1,166,97,50],[3,273,97,50]],
    [[7,182,79,85],[3,52,43,43],[5,52,116,43]],
    [[0,66,70,37],[2,166,70,37],[4,266,70,37],[6,66,124,37],[1,166,124,37],[5,266,124,37]]
  ];
  function seventhMenu(){
    const c=paper(1024,512);
    // No second canvas or repeated copies of the same food for the signs.
    for(let i=0;i<8;i++){
      const paint=trayColours[i];
      c.save();c.translate(i*128,0);
      rect(c,0,0,128,160,gradient(c,0,0,42,160,'#f5f7f4','#aebdc1','#e6ece9','#78888d'));
      rect(c,4,4,120,152,'#4d5b59');
      rect(c,6,6,116,148,paint?paint[0]:i===6?'#efdfb8':'#a15c29');
      c.beginPath();c.rect(6,6,116,148);c.clip();
      if(i===6){
        for(const tint of ['#d2b784','#fffbe2','#fff7d3']){
          c.beginPath();
          for(let k=0;k<172;k++){
            const x=6+random()*116,y=7+random()*146,a=random()*PI;
            c.moveTo(x,y);c.lineTo(x+4*Math.cos(a),y+4*Math.sin(a));
          }
          c.lineWidth=2;c.strokeStyle=tint;c.stroke();
        }
      }else if(i===7){
        for(let k=0;k<108;k++){
          const x=8+random()*116,y=8+random()*144,a=PI*random(),u=29*Math.cos(a),v=29*Math.sin(a);
          c.beginPath();c.moveTo(x-u,y-v);
          c.bezierCurveTo(x+v,y-u,x-v,y+u,x+u,y+v);
          c.lineWidth=3.9;c.strokeStyle=pick(['#ffdc85','#ce833d','#efb361']);c.stroke();
        }
        for(let k=0;k<82;k++)dot(c,12+random()*104,17+random()*127,1+random()*4,
          pick(['#719144','#485b22','#b85427','#efe7b3']));
      }else if(i===3){
        for(let k=0;k<12;k++){
          const x=26+k%3*38,y=27+Math.floor(k/3)*36;
          dot(c,x-1,y+2,18,'#824825');dot(c,x,y,16.8,'#f6e1b8');dot(c,x-2,y-2,13,'#fdefcd');
          for(let j=0;j<7;j++){
            const t=TAU*j/7+.6*k;
            line(c,[[x,y],[x+4*Math.sin(t-.5),y+4*Math.cos(t-.5)],[x+11*Math.sin(t),y+11*Math.cos(t)]],'#b2734285',1.4);
          }
        }
      }else{
        for(let k=0;k<112;k++){
          const x=14+random()*100,y=14+random()*132,r=5+random()*8;
          c.beginPath();c.ellipse(x,y,r,r*(i===2 ? .41 : .79),PI*random(),0,TAU);
          c.fillStyle=paint[1+Math.floor(random()*4)];c.fill();
          if(k>54){
            c.strokeStyle='#47231466';c.lineWidth=1;c.stroke();
            dot(c,x-2,y-1,r*.39,'#ffe79469');
          }
        }
      }
      if(i!==3){
        for(const [x,y] of [[38,48],[90,85],[39,118]]){
          const light=c.createRadialGradient(x-5,y-6,3,x,y,41);
          light.addColorStop(0,'#ffedba4f');light.addColorStop(.76,'#87411922');light.addColorStop(1,'#50221600');
          rect(c,x-41,y-41,82,82,light);
        }
      }
      rect(c,6,6,116,148,gradient(c,0,6,0,153,'#451f146b','#4f260000','#ffe5a10d','#48211357'));
      c.restore();
    }
    const green='#144b48',rust='#933d28';
    for(let i=0;i<5;i++){
      c.save();c.translate(4+340*(i%3),166+(i>=3?174:0));
      rect(c,-3,-3,338,170,'#f4e5c4');
      rect(c,4,4,324,156,'#b78f63');rect(c,6,6,320,152,'#f4e5c4');
      if(i===0||i===3){
        const x=i?299:33,name=i?'面食':'米饭';
        rect(c,x-27,6,54,152,i?green:rust);
        for(let k=0;k<2;k++)text(c,name[k],x,63+37*k,30,'#fff8dd');
        for(const y of [31,132])rect(c,x-13,y,26,1,'#edc57b');
      }else{
        const names=i===1?['热菜','小炒']:i===2?['米饭','热菜','面食']:['称重自助'];
        const w=320/names.length;
        names.forEach((name,j)=>{
          const x=6+w*(j+.5);
          rect(c,x-w*.5,6,w,36,(i+j)%2?green:rust);
          text(c,name,x,25,22,'#fff8dd');
        });
      }
      for(const [,x,y,r] of seventhBowls[i]){
        c.save();c.translate(x,y);c.scale(r/60,r/84);
        dot(c,4,10,61,'#98745661');dot(c,0,5,60,'#c3b299');dot(c,0,0,60,'#fffdf2');
        dot(c,0,0,52,'#b2bcae');dot(c,0,0,49,'#fff8db');
        c.restore();
      }
      c.restore();
    }
    return c;
  }
  // Reuse the food itself in the board's circular crops. One set of
  // indices and UVs in the same mesh as the cards, no image readbacks.
  function menuBowls({xyz,uv,ix},x,z,i){
    const sx=3.016/332,sy=1.49/164;
    for(const [id,X,Y,r] of seventhBowls[i]){
      const n=xyz.length/3;
      for(let j=0;j<16;j++){
        const a=j*TAU/16,c=Math.cos(a),s=Math.sin(a);
        xyz.push(x+(X-166+c*r*47/60)*sx,1.972+(82-Y+s*r*47/84)*sy,z-1.957);
        uv.push((id*128+64+c*54)/1024,1-(80-s*54)/512);
        if(j>1)ix.push(n,n+j-1,n+j);
      }
    }
  }
  // The heights follow the crowns painted above. Share vertices across
  // both axes of the grid and keep every edge flush with the pan.
  function hotTray({xyz,uv,ix},x,z,dish){
    const phase=random(),bun=dish===3;
    const cols=bun?[4,15,26,37,45,53,64,75,83,91,102,113,124]:[4,17,39,64,91,112,124];
    const rows=bun?[4,16,27,38,45,52,63,74,81,88,99,110,117,124,135,146,156]:[4,21,48,85,118,142,156];
    const n=cols.length;
    for(let j=0;j<rows.length;j++)for(let i=0;i<n;i++){
      const k=xyz.length/3,u=phase<.5?i:n-1-i;
      let rise=0;
      if(i&&j&&i<n-1&&j<rows.length-1){
        if(bun){
          const dx=i%4-2,dz=j%4-2;
          rise=.004+.052*Math.sqrt(Math.max(0,1-.38*(dx*dx+dz*dz)));
        }else{
          const crest=u===2&&j===2||u===4&&j===3||u===2&&j===4;
          const edge=i===1||j===1||i===n-2||j===rows.length-2;
          rise=(crest ? .055 : edge ? .012 : .034)+.01*Math.sin(1.87*i+3.26*j+phase*TAU);
          if(dish>=6)rise*=1.24;
        }
      }
      xyz.push(x+(cols[i]/128-.5)*.554,1.118+rise,z+(rows[j]/160-.5)*.626);
      uv.push((dish*128+cols[u])/1024,1-rows[j]/512);
      if(i&&j)ix.push(k-n-1,k-1,k,k-n-1,k,k-n);
    }
  }

  // North Hill's seventh canteen. White tables with small metal bases,
  // wall fans and interlocking ochre/red ceiling rings follow st042.png
  // in the university's English-language canteen guide.
  function sevenRoom() {
    const R=shell('seven',5900,21.2,20.2,4.086,'hall','#efdfc8','#654a3d',3.297);
    const {b,h,l,a,planes}=R,ochre='#dd8f49',red='#b5362b',cream='#f0dfc4',walnut='#744333',
      menu=illustrated(seventhMenu),steamSources=[];
    const span=14.208;
    for(const s of sides)R.windows(s,12,span,.773,3.46);
    for(let j=-3;j<=3;j++)for(let k=-3;k<=3;k++) {
      const x=3.092*k,z=2.68*j;
      b.cyl(x,h-.016,z,.091,.117,.04,'#bc9c73',10,'metal');
      b.cyl(x,h-.043,z,.08,.095,.023,'#ffffdf',10,'lit');
    }
    for(const s of sides)for(const z of [-3.205,4.24]) {
      const x=5.357*s,q=b.frame(x,z);
      q.box(0,h/2,0,.527,h,.542,'#cdb28a');
      q.box(0,.426,0,.611,.853,.604,walnut);
      q.box(0,3.58,0,.617,.561,.626,cream);
      for(let k=0;k<6;k++)q.box(0,3.378+.063*k,0,.629,.025,.64,'#b69469');
      q.cyl(0,h-.204,0,.836,.879,.163,ochre,18,'metal');
      q.cyl(0,h-.092,0,.948,.974,.102,walnut,18);
      R.block(x,z,.633,.636);
    }
    // Each pair of ceiling elements is asymmetric, as in the dining room.
    for(const s of sides)for(const z of [-4.99,1.028,7.235]) {
      const x=3.327*s;
      b.cyl(x+s*1.264,h-.095,z,1.106,1.122,.19,z<0?ochre:red,26,'metal');
      for(let i=0;i<32;i++) {
        const angle=i*TAU/32,dx=Math.sin(angle),dz=Math.cos(angle);
        b.box(x+1.474*dx,h-.245,z+1.474*dz,.306,.172,.272,z<0?red:ochre,angle,'metal');
        if(i%4===0)b.cyl(x+1.474*dx,h-.344,z+1.474*dz,.078,.068,.027,'#fffad8',8,'lit');
      }
      const xx=x+s*1.976;
      b.rod([xx,h-.14,z],[xx,h-.453,z],.009,brass);
      b.oval(xx,h-.64,z,.271,.203,.271,'#d53b2b','flat',14);
      for(const y of [h-.461,h-.805])b.cyl(xx,y,z,.134,.132,.063,brass,10,'metal');
      for(const t of sides)b.rod([xx+.028*t,h-.818,z],[xx+.043*t,h-1.012,z],.012,'#e4a449');
    }
    const stalls=['米饭','家常热菜','第七食堂','北方面食','称重自助'];
    const dishes=[[2,6,6,0,1],[4,1,0,5,2],[1,2,3,4,6],[7,5,3,7,2],[0,4,2,1,5]];
    for(let i=0;i<5;i++) {
      const x=(i-2)*4.033,z=-7.547,p=b.frame(x,z);
      p.box(0,1.831,-2.195,4.032,3.652,.282,'#ddd0ac');
      p.box(0,3.084,0,4.022,.724,.561,i===2?red:cream);
      p.box(0,2.691,.146,4.004,.082,.328,'#fff2c9',0,'lit');
      p.sign(0,3.107,.308,2.286,.421,stalls[i],i===2?'#ffefcb':'#953322',null,0,'brush');
      p.box(0,.495,0,4.063,.987,1.166,'#b9916b');
      p.box(0,.946,0,4.065,.153,1.294,'#f1e7d6');
      p.box(0,.208,.589,4.062,.416,.056,walnut);
      for(const s of sides)p.box(s*1.92,1.757,0,.095,3.519,.519,'#bca285');
      p.box(0,1.645,.032,3.793,.061,.466,steel,0,'metal');
      for(let j=-2;j<=2;j++) {
        // A rolled lip, clear of the register in the last bay.
        p.box(.619*j,1.063,-.036,.555,.094,.632,'#849399',0,'metal');
        p.box(.619*j,1.109,-.036,.587,.016,.655,'#d5dfdf',0,'metal');
        hotTray(planes.layer(menu),x+.619*j,z-.036,dishes[i][j+2]);
      }
      p.box(1.569,1.27,.387,.313,.5,.164,black,0,'metal');
      p.box(1.569,1.317,.492,.259,.221,.046,'#90dec7',0,'lit');
      p.box(0,1.966,-2.028,3.147,1.556,.106,'#413b2c');
      const u=4+340*(i%3),v=166+(i>=3?174:0);
      planes.wall(menu,x,1.972,z-1.96,3.016,1.49,0,u/1024,1-(v+164)/512,(u+332)/1024,1-v/512);
      menuBowls(planes.layer(menu),x,z,i);
      if(i!==1)reader(R,x-.637,z-.938,0,i+1,'serve');
      steamSources.push([x+.44,1.205,z]);
    }
    R.block(0,-8.568,21.05,3.349);
    // Paired square tables with rounded steel pedestals. Side aisles lead to
    // the counters without intersecting a chair or the central columns.
    for(const s of sides)for(const base of [3.153,7.647])for(const z of [-2.404,1.355,5.432]) {
      const x=s*base,p=b.frame(x,z);
      for(const k of sides) {
        const xx=k*.571;
        p.box(xx,.7625,0,1.126,.044,.87,'#ebdfc7',0,'wood');
        p.box(xx,.727,0,1.114,.032,.856,'#a86e47',0,'wood');
        p.box(xx,.7,0,.314,.034,.237,'#5b6567',0,'metal');
        p.cyl(xx,.362,0,.053,.055,.701,steel,8,'metal');
        p.cyl(xx,.038,0,.241,.268,.075,'#757a77',12,'metal');
        R.floor.contact(x+xx,z,.428,.424,.76);
        for(const t of sides) {
          R.chair(x+xx,z+.711*t,t);
          R.floor.contact(x+xx,z+.711*t,.309,.308,.64);
        }
      }
      const busy=z<0&&base<4||z>1&&base>6;
      if(busy||s<0)meal(R,x-.573,z+.143,.7845);
      if(busy)reader(R,x-.569,z+.717,PI,Math.round(base+z+11)%6,'eat');
      tissueBox(p.frame(.241,-.137,0,.784),s*Math.sin(x+z));
      R.block(x,z,2.323,1.966);
    }
    for(const s of sides) {
      const p=b.frame(6.771*s,9.415,PI);
      p.box(0,.502,0,4.276,1.007,1.151,walnut,0,'wood');
      for(let j=-1;j<=1;j++)p.box(1.211*j,1.03,0,1.107,.06,.754,steel,0,'metal');
      p.sign(0,1.845,-.51,3.512,.35,'餐 具 回 收',walnut);
      R.block(6.771*s,9.415,4.303,1.163);
      fern(R,3.453*s,8.985,1.713);
      // Every third mullion is a pier. Its inner face is .445 m in
      // from the wall, well clear of the glass and the upper louvres.
      for(const z of [-span/4,span/4])
        wallFan(b.frame((a-.445)*s,z,-s*PI/2),s*.41+z);
    }
    function tissueBox(p,fold){
      // Stop the box below the rim. The bevel turns into a narrow
      // slot, with the two lips of the folded sheet seated inside.
      p.box(0,.088,0,.242,.176,.135,'#974734',0,'wood');
      const ring=(x,z,r,y)=>[[-x+r,y,z],[x-r,y,z],[x,y,z-r],[x,y,-z+r],
        [x-r,y,-z],[-x+r,y,-z],[-x,y,-z+r],[-x,y,z-r]];
      let edge=ring(.121,.0675,.001,.173);
      function lip(next,col){
        for(let j=0;j<8;j++){
          const k=(j+1)%8;
          p.face([edge[j],edge[k],next[k],next[j]],col,'wood')
        }
        edge=next;
      }
      lip(ring(.123,.0695,.004,.18),'#5e3027');
      lip(ring(.119,.0655,.004,.184),'#b56d48');
      lip(ring(.075,.011,.009,.184),'#984936');
      lip(ring(.069,.009,.008,.178),'#6c382b');
      p.face(edge,'#3e2923','flat');
      const sheet=(i,t)=>{
        const x=i/3-1,bend=t*t;
        const crease=Math.sin(7*x+fold);
        return [.058*x+.013*bend*fold,
          .179+t*(.041+.009*Math.cos(3*x+fold)+.006*crease),
          (.004+.005*t)*crease-.004+.024*bend]
      };
      for(let i=0;i<6;i++)for(const [a,b,c] of [[0,.53,'#e7e1d0'],[.53,1,'#faf7ed']])
        p.facets([sheet(i,a),sheet(i+1,a),sheet(i+1,b),sheet(i,b)],c,'flat')
    }
    function wallFan(q,phase){
      // The short arm meets the motor under the shaft. Pitch the whole
      // assembly, including both guards, down towards the dining tables.
      const c=Math.cos(.21),s=Math.sin(.21);
      const pt=(x,y,d)=>[x,2.825+c*y-s*d,.318+s*y+c*d];
      const polar=(r,t,d)=>pt(r*Math.cos(t),r*Math.sin(t),d);
      q.box(0,2.519,.018,.144,.251,.044,'#45545a',0,'metal');
      q.beam([0,2.483,.029],pt(0,-.047,-.148),.059,.069,steel);
      q.rod(pt(0,0,-.211),pt(0,0,-.026),.086,black,6);
      q.rod(pt(0,0,-.038),pt(0,0,.114),.062,'#334852',6);
      // Folded steel rim, circular wires and the centre button share
      // the room's face batch. The guard is open on both sides.
      function band(r,d,u,v,n,color){
        for(let i=0;i<n;i++){
          const a=i*TAU/n,b=(i+1)*TAU/n;
          q.face([polar(r,a,d),polar(r,b,d),polar(u,b,v),polar(u,a,v)],color,'metal');
        }
      }
      const wire='#a8b4b2';
      band(.368,-.043,.368,.042,24,'#52656a');
      band(.368,.042,.353,.049,24,wire);
      band(.247,.068,.238,.074,20,wire);
      band(.151,.089,.142,.094,16,wire);
      band(.068,.103,.055,.118,12,steel);
      q.face(Array.from({length:12},(_,i)=>polar(.055,i*TAU/12,.118)),'#d2d8cf','metal');
      for(let i=0;i<16;i++){
        const a=i*TAU/16,x=Math.cos(a),y=Math.sin(a);
        const at=(r,d,w)=>pt(r*x-w*y,r*y+w*x,d);
        q.face([at(.051,.112,-.005),at(.364,.045,-.005),at(.364,.045,.005),at(.051,.112,.005)],wire,'metal');
        if(i%2===0)q.face([at(.062,-.071,-.007),at(.368,-.037,-.007),
          at(.368,-.037,.007),at(.062,-.071,.007)],'#4e636a','metal');
      }
      // Three swept blades. A thin, cambered leading edge catches the
      // window light without filling the gaps between neighbouring tips.
      const vane=[[.034,.05,.38],[.102,.16,.58],[.218,.36,.51],[.3,.52,.345],[.329,.61,.148]];
      for(let k=0;k<3;k++){
        const blade=([r,a,w],t)=>polar(r+(t?0:.009),phase+k*TAU/3+a+t*w,t?.019*t:.009);
        for(let i=1;i<vane.length;i++)for(const t of [-1,0]){
          const a=vane[i-1],b=vane[i];
          q.facets([blade(a,t),blade(b,t),blade(b,t+1),blade(a,t+1)],t?'#345967':'#527888','metal');
        }
      }
    }
    // Campus card reissue is available on the ground floor. A model only,
    // with no personal details or payment controls on the little screen.
    const terminal=b.frame(2.342,9.74,PI),shellBlue='#16486c',graphite='#28333b';
    terminal.box(0,.056,0,.71,.112,.606,'#38414a',0,'metal');
    terminal.box(0,.453,0,.658,.717,.532,shellBlue,0,'metal');
    terminal.box(0,1.293,-.081,.653,1.021,.371,'#e3e6e3',0,'metal');
    terminal.box(0,1.65,.115,.635,.218,.047,shellBlue);
    terminal.sign(0,1.65,.143,.526,.084,'自助补卡','#edfafc');
    terminal.box(0,1.316,.117,.531,.36,.051,graphite,0,'metal');
    terminal.box(0,1.324,.146,.494,.306,.015,'#406e89',0,'lit');
    terminal.sign(0,1.354,.161,.367,.056,'玉兰卡服务','#ffffff');
    for(let i=-1;i<=1;i++)terminal.box(i*.133,1.262,.16,.121,.05,.01,i?'#80bace':'#f1b477');
    terminal.box(0,.816,0,.729,.075,.606,steel,0,'metal');
    terminal.box(0,.617,.274,.375,.081,.026,graphite);
    terminal.box(0,.627,.297,.294,.009,.024,'#a7ecb6',0,'lit');
    terminal.box(-.127,.859,.165,.176,.014,.172,black);
    for(let i=0;i<6;i++)terminal.box(0,.163+i*.032,.27,.432,.009,.014,graphite);
    R.block(2.342,9.74,.719,.603);
    steam(R,steamSources);
    R.close();
  }

  function reading() {
    const R=shell('read',5000,22,23.6,4.13,'quartz','#e6ecf6','#bcc4cf'),{b,l,h,planes}=R;
    const spines=stacks(),ends=illustrated(shelfEnd),desk=bochuanFurniture(R);
    sides.forEach(s=>R.windows(s,12,21.6,.92,3.79));
    function shelf(x,z,w,high,two=true) {
      const p=b.frame(x,z),d=two?.65:.38,f=high?.391:.344,n=high?6:4,H=n*f+.17;
      p.box(0,H/2,0,w-.035,H-.03,d-.07,'#e5e0d3',0,'wood');
      p.box(0,.07,0,w,.14,d,ash,0,'wood');
      for(let j=0;j<=n;j++)p.box(0,.155+j*f,0,w+.03,.04,d+.03,'#ecebe6',0,'metal');
      const m=Math.round(w/1.05);
      for(let j=0;j<=m;j++)p.box(-w/2+w*j/m,H/2,0,.043,H,d+.035,'#e2e2df',0,'metal');
      for(const s of two?sides:[1])for(let j=0;j<n;j++) {
        const q=Math.round(random()),v=random()*.14;
        planes.wall(spines,x,.153+f*(j+.5),z+s*(d/2-.022),w-.07,f-.036,s===1?0:PI,v,.5*q+.009,v+.85,.5*q+.493);
      }
      p.box(0,H+.043,0,w+.084,.083,d+.066,'#452820',0,'wood');
      p.box(0,H+.094,0,w+.114,.028,d+.088,'#694235',0,'wood');
      p.box(0,H+.116,0,w+.15,.016,d+.123,'#321d1b',0,'wood');
      for(const s of sides) {
        const q=p.frame(s*w/2,0,s*PI/2);
        q.box(0,H/2,0,d+.043,H,.058,'#43281f',0,'wood');
        if(two)planes.wall(ends,x+s*(w/2+.032),H/2,z,d+.035,H-.012,s*PI/2);
        for(const t of sides)q.box(t*(d/2+.013),H/2,.031,.015,H,.012,'#714735',0,'wood');
      }
      R.block(x,z,w,d);
      R.floor.shade(x,z,w,d,.37,.36);
    }
    for(const s of sides) {
      shelf(s*7.2,-l+.36,6.46,true,false);
      for(let j=0;j<3;j++) {
        const x=s*8.12,z=-6.3+j*4.55;
        shelf(x,z,3.18,true);
        b.sign(x-s*1.629,2.022,z,.232,.126,(s<0?'A':'B')+'0'+(j+1),'#f4f7ef',null,-s*PI/2);
      }
      for(const z of [-3.37,.58,4.53]) {
        const x=s*3.484,p=b.frame(x,z);
        p.box(0,.783,0,3.46,.092,1.31,'#70412c',0,'wood');
        desk.table(x,z);
        for(const j of [-1,0,1]) {
          const X=j*1.09;
          for(const k of sides) {
            desk.seat(x+X,z+k*.84,k);
            const index=z< -1?0:z<3?1:2,row=k>0?1:0;
            studySeat(R,(s>0?18:0)+index*6+row*3+j+2,(s>0?'B':'A')+(index+1),row,j+1,x+X,0,z+k*.84,k>0?PI:0);
            if(random()>.55)desk.bottle(x+X+.31*k,z+.218*k,pick([ivory,'#43707a','#bb5b3f']));
          }
          desk.lamp(x+X,z);
        }
        R.block(x,z,3.4,2.17);
      }
      // Fluted piers support the central clerestory.
      for(const z of [-8.95,-1.4,6.58]) {
        const x=5.98*s;
        b.box(x,h/2,z,.35,h,.43,'#e5ebf1',0,'flat');
        b.box(x,.48,z,.44,.96,.53,'#846045',0,'wood');
        R.block(x,z,.39,.46);
      }
      for(const z of [-8.48,7.45])fern(R,2.77*s,z,1.87);
    }
    desk.finish();
    // Downlights are inset in the dark perforated ceiling. Warm side strips
    // at the window sills make the white radiators visible in winter.
    b.box(0,h-.058,0,22,.116,23.6,'#322d30',0,'flat');
    for(let i=-8;i<=8;i++)b.box(1.24*i,h-.136,0,.021,.048,23.59,'#151519',0,'metal');
    for(let i=-5;i<=5;i++) {
      const z=i*2.07;
      b.box(0,h-.15,z,21.96,.097,.174,'#19161a',0,'metal');
      for(const x of [-8.1,-2.7,2.7,8.1])b.box(x,h-.205,z,5.28,.017,.085,'#f1f7ff',0,'lit');
    }
    for(const s of sides)for(let j=-2;j<=2;j++) {
      const p=b.frame(s*10.73,j*4.15,-s*PI/2);
      p.box(0,.442,.024,3.995,.556,.159,'#ebeae2',0,'metal');
      for(let k=-14;k<=14;k++)p.box(k*.131,.44,.114,.021,.526,.03,'#c2c2bc',0,'metal');
      p.rod([-2.05,.197,.02],[2.05,.197,.02],.024,'#eee9de');
      p.box(0,.869,.025,4.14,.054,.364,'#e8e3d7');
    }
    for(const s of sides){
      b.box(s*10.601,h-.146,0,.789,.262,23.55,'#e6ebef',0,'flat');
      for(let j=-3;j<=3;j++){
        b.cyl(s*10.515,h-.278,3.375*j,.116,.116,.04,'#9ea7b4',10,'metal');
        b.cyl(s*10.515,h-.306,3.375*j,.093,.093,.018,'#f3faff',10,'lit');
      }
    }
    b.box(0,1.967,-l+.16,7.92,3.934,.29,'#563325',0,'wood');
    for(const s of sides)for(let i=0;i<9;i++)b.box(s*(3.99+i*.15),2.825,-l+.205,.085,2.14,.2,oak,0,'wood');
    b.sign(0,2.94,-l+.341,4.94,.753,'伯 川 图 书 馆','#fae7b3',null,0,'brush');
    b.sign(0,2.181,-l+.346,3.572,.219,'BOCHUAN   LIBRARY','#e0cb9c');
    for(let j=0;j<3;j++) {
      const x=(j-1)*1.92;
      b.box(x,.46,-10.3,1.67,.8,1.04,'#d0a66f',0,'wood');
      b.box(x,.873,-10.3,1.75,.077,1.1,ivory);
      for(let k=0;k<7;k++)book(b,x+(random()-.5)*.042,.912+.054*k,-10.27,.345,.248,random()*.42-.21);
      R.block(x,-10.3,1.72,1.05);
    }
    // An oversized open sketchbook with hand-set pages, red ribbon and ink pen.
    const x=0,z=-6.58;
    b.cyl(x,.075,z,.937,.95,.15,ash,36,'wood');
    b.cyl(x,.544,z,.594,.68,.884,'#885d3c',32,'wood');
    b.cyl(x,1.012,z,.95,.92,.081,brass,36,'metal');
    b.cyl(x,1.075,z,.92,.92,.066,oak,36,'wood');
    manuscript(R,z);
    b.rod([.7,1.125,z+.24],[.61,1.125,z-.22],.019,ink);
    b.sign(0,.66,z+.687,.84,.19,'阅 读 手 记',ivory,ash);
    R.block(x,z,1.72,1.71);
    audioCorner(R);
    R.close();
  }

  // The blackboard is drawn with the same simply-supported beam used at the bench.
  function chalkboard(dark='#123e39') {
    const c=paper(1536,512),white='#e9f2dc',yellow='#f4c567',aqua='#78dbd0',chalk='"KaiTi","STKaiti",serif';
    rect(c,0,0,1536,512,dark);
    c.fillStyle='#e5ead411';
    for(let i=0;i<6500;i++)c.fillRect(random()*1536,random()*512,.9+random()*6,random()*3);
    for(let i=0;i<22;i++)rect(c,0,i*24,1536,.75,'#dafff21f');
    text(c,'材 料 力 学',59,63,49,white,'left',500,chalk);
    text(c,'简 支 梁 的 弯 曲',59,123,31,yellow,'left',400,chalk);
    line(c,[[57,157],[513,157]],aqua,2);
    const formula=(s,y,color=white)=>text(c,s,57,y,39,color,'left',400,'Georgia, "KaiTi", serif');
    formula('Mₘₐₓ  =  PL / 4',212);
    formula('δₘₐₓ  =  PL³ / (48EI)',288,yellow);
    formula('I  =  bh³ / 12',369);
    text(c,'线弹性     ·     小变形     ·     忽略自重',55,454,23,aqua,'left',500,chalk);
    const x1=693,x2=1444,m=(x1+x2)/2,y=146;
    line(c,[[598,33],[598,478]],'#dbedda7d',2);
    line(c,[[x1,y],[x2,y]],white,7);
    for(const x of [x1,x2]) {
      line(c,[[x-18,y+28],[x,y+2],[x+18,y+28]],white,3,true);
      if(x===x2)for(const j of [-10,10])dot(c,x+j,y+34,4.5,white);
      line(c,[[x-37,y+39],[x+37,y+39]],white,2);
      text(c,'P/2',x,y+73,25,white);
    }
    text(c,'P',m+31,68,36,yellow);
    line(c,[[m,32],[m,137]],yellow,4);
    path(c,[[m-11,112],[m+11,112],[m,140]],yellow);
    const def=[];
    for(let i=0;i<=80;i++) {const r=Math.min(i,80-i)/80;def.push([x1+(x2-x1)*i/80,y+61*r*(3-4*r*r)]);}
    c.setLineDash([14,8]);line(c,def,aqua,3);c.setLineDash([]);
    text(c,'δ',m+28,179,30,aqua);
    text(c,'L / 2',x1+152,113,23,white);text(c,'L / 2',x2-152,113,23,white);
    line(c,[[x1,291],[x2,291]],'#e8f2d494',2);
    line(c,[[x1,291],[x1,251],[m,251],[m,331],[x2,331],[x2,291]],aqua,3);
    text(c,'V',x1-43,283,28,aqua);
    line(c,[[x1,444],[x2,444]],'#e8f2d494',2);
    path(c,[[x1,444],[m,365],[x2,444]],'#ffd56025');
    line(c,[[x1,444],[m,365],[x2,444]],yellow,3);
    text(c,'M',x1-43,440,28,yellow);
    text(c,'PL / 4',m+63,355,22,yellow);
    return c;
  }
  const boardArt=illustrated(chalkboard);
  function fitBoard(R,x,y,z,w,h,art=boardArt) {
    const b=R.b;
    b.box(x,y,z,w+.22,h+.22,.15,'#4b4742',0,'metal');
    b.box(x,y,z+.077,w+.11,h+.11,.035,steel,0,'metal');
    R.planes.wall(art,x,y,z+.114,w,h);
    b.box(x,y-h/2-.053,z+.14,w+.14,.045,.24,steel,0,'metal');
    for(let j=0;j<5;j++)b.box(x-.63+j*.21,y-h/2-.018,z+.189,.12,.028,.029,j%2?ivory:'#eac456');
    b.box(x+1.01,y-h/2-.001,z+.194,.22,.063,.108,ash);
  }
  function deflectionBench(R) {
    const {b,root}=R, bench=b.frame(0,-4.4);
    const yellow='#e9ae39',blue='#38647a';
    const {span,width,height,elasticModulus,magnification}=specimen;
    // P in kN at midspan. Compute displacement in metres first, then
    // convert to millimetres for the readout and magnify only the geometry.
    const inertia=width*height**3/12;
    const deflection=load=>load*1000*span**3/(48*elasticModulus*inertia);
    bench.box(0,.43,0,4.84,.78,1.43,blue,0,'metal');
    bench.box(0,.077,0,4.94,.128,1.5,black,0,'metal');
    bench.box(0,.875,0,5.04,.139,1.68,'#c6c6ba',0,'metal');
    bench.box(0,.925,.841,5.017,.019,.008,'#e3e8e3',0,'metal');
    bench.box(0,.821,.839,5.017,.014,.012,'#48535b',0,'metal');
    bench.box(0,.991,0,4.79,.098,1.21,black,0,'metal');
    bench.box(0,1.026,.606,4.745,.014,.009,'#7c898b',0,'metal');
    for(const s of sides) {
      const x=s*span/2;
      bench.box(x,1.097,0,.49,.115,.58,steel,0,'metal');
      for(const k of sides)for(const j of sides){
        bench.cyl(x+.207*k,1.166,.235*j,.023,.024,.028,'#4d5860',6,'metal');
        bench.cyl(x+.207*k,1.155,.235*j,.033,.033,.009,'#c0c7c7',8,'metal');
      }
      const off=s===1?.093:0;
      if(s===1)for(const i of [-.123,.123])
        bench.rod([x+i,1.207,-.23],[x+i,1.207,.23],.045,brass,12);
      bench.box(x,1.185+off,0,.36,.06,.49,blue,0,'metal');
      for(const j of sides)
        bench.face([[x-.17,1.215+off,.2*j],[x+.17,1.215+off,.2*j],[x,1.481,.2*j]],blue,'metal');
      for(const j of sides)
        bench.beam([x+.15*j,1.212+off,0],[x,1.456,0],.405,.04,blue);
      bench.rod([x,1.454,-.241],[x,1.454,.241],.047,steel,12);
      for(const j of sides){
        bench.rod([x,1.454,.206*j],[x,1.454,.223*j],.068,black,12);
        bench.rod([x,1.454,.223*j],[x,1.454,.232*j],.056,'#d2d4cb',12);
        bench.rod([x,1.454,.233*j],[x,1.454,.263*j],.039,'#866337',6);
      }
      bench.box(s*1.73,.466,.748,1.19,.575,.06,'#254558',0,'metal');
      for(let i=0;i<3;i++) {
        bench.box(s*1.73,.296+.165*i,.788,1.065,.146,.044,blue,0,'metal');
        bench.box(s*1.73,.319+.165*i,.823,.27,.028,.034,steel,0,'metal');
      }
      bench.box(s*2.2,1.815,-.402,.13,1.73,.163,black,0,'metal');
      bench.box(s*2.236,1.831,-.319,.013,1.55,.009,'#727f82',0,'metal');
      for(const j of [1.065,2.623])bench.box(s*2.2,j,-.402,.234,.1,.278,steel,0,'metal');
      for(const j of [1.065,2.623])bench.rod([s*2.2,j,-.269],[s*2.2,j,-.231],.027,'#4b5660',6);
      R.floor.contact(s*1.47,-4.41,1.86,1.04);
    }
    // Route the readout lead around the grid and keep the moving specimen clear.
    const cable=[[.894,2.54,-.358],[1.077,2.54,-.36],[1.169,2.602,-.358],[1.236,2.622,-.358],
      [1.923,2.622,-.36],[2.061,2.581,-.339],[2.117,2.517,-.335],[2.128,1.24,-.334],[2.086,1.045,-.189]];
    for(let j=1;j<cable.length;j++)bench.rod(cable[j-1],cable[j],.013,'#1d2428',5);
    bench.rod([.914,2.54,-.357],[.997,2.54,-.357],.032,'#b98652',8);
    for(const y of [1.532,2.301])bench.box(2.166,y,-.306,.139,.028,.025,steel,0,'metal');
    bench.box(0,2.7,-.402,4.51,.111,.186,black,0,'metal');
    bench.sign(0,.487,.748,1.83,.29,'简 支 梁   •   01',ivory,'#284d61');
    const rules=illustrated(()=>{
      // Also pack the anodised base and the four small oscilloscope traces
      // into the lower quarter of this panel. One material, one draw.
      const grid=paper(1024,512);
      rect(grid,0,0,1024,384,gradient(grid,0,0,0,384,'#0e2533','#22495b','#122b34'));
      for(let i=0;i<=1024;i+=24)rect(grid,i,0,1,384,'#9ad1d621');
      for(let i=0;i<=384;i+=24)rect(grid,0,i,1024,1,'#9ad1d621');
      text(grid,'跨长   '+span.toFixed(2)+' m',44,71,26,ivory,'left');
      text(grid,'钢梁   E = '+elasticModulus/1e9+' GPa',44,115,22,'#9bd0d6','left');
      text(grid,'矩形截面',983,71,26,ivory,'right');
      text(grid,width*1000+' × '+height*1000+' mm',983,115,23,'#9bd0d6','right');
      rect(grid,124,253,776,1.6,'#5b99a5');
      for(let j=0;j<33;j++)rect(grid,124+j*24.25,253,2,j%4===0?17:8,'#a8ced5');
      for(let j=0;j<=8;j++){
        if(j===4)continue;
        text(grid,(.4*j).toFixed(1),124+j*97,237,18,'#b3dce5');
      }
      text(grid,'m',937,237,18,'#b3dce5');
      text(grid,'固定铰支座',241,338,21,'#d9e7e9');
      text(grid,'滚动铰支座',783,338,21,'#d9e7e9');
      text(grid,'变形放大 '+magnification+' 倍',44,164,23,'#f2bd58','left');
      text(grid,'忽略自重',983,164,23,'#f2bd58','right');
      rect(grid,0,384,768,128,gradient(grid,0,384,0,512,'#172126','#3c494c','#293337'));
      for(let j=0;j<430;j++)rect(grid,random()*658,388+random()*120,random()*116,.83,pick(['#c6d9df11','#050e171b']));
      for(const i of [403,488]){
        rect(grid,7,i,747,4,'#141e20');rect(grid,7,i+4,747,1,'#8f9b9d');
      }
      for(const x of [128,640]){
        const g=grid.createRadialGradient(x,448,19,x,448,67);
        g.addColorStop(0,'#090e13e8');g.addColorStop(1,'#090e1300');
        rect(grid,x-70,384,140,128,g);
      }
      rect(grid,765,384,259,128,'#0b262f');
      for(let i=776;i<1024;i+=23)rect(grid,i,384,1,128,'#6bd3c963');
      for(let i=393;i<512;i+=23)rect(grid,768,i,256,1,'#6bd3c963');
      const trace=[];
      for(let i=0;i<123;i++)trace.push([773+i*2,448+38*Math.sin(i*.173)*Math.exp(-i*.005)]);
      line(grid,trace,'#8beec7',3);
      text(grid,'CH 1',797,399,13,'#afeac7');
      return grid;
    });
    bench.box(0,1.861,-.472,4.345,1.631,.064,'#153344',0,'metal');
    R.planes.wall(rules,0,1.862,-4.831,4.29,1.586,0,0,.252,1,1);
    R.planes.quad(rules,[[-2.393,1.043,-4.998],[2.393,1.043,-4.998],[2.393,1.043,-3.802],[-2.393,1.043,-3.802]],
      0,.002,.744,.247);
    // The two load plates represent 1 and 2 kN. Their positions and the deflection
    // curve interpolate together. Geometry uses metres, the readout uses mm.
    const beams=new T.Group();beams.position.z=-4.4;root.add(beams);
    const geom=new T.BufferGeometry(),xyz=[],idx=[],cols=[];
    const neutralY=1.454+.047+height/2; // top of the pin + half the depth
    const section=[[-width/2,-height/2],[width/2,-height/2],[width/2,height/2],[-width/2,height/2]];
    const sections=36;
    for(let j=0;j<=sections;j++) {
      for(const [z,y] of section) {
        xyz.push(-span/2+span*j/sections,neutralY+y,z);
        cols.push(...new T.Color(y>0?'#eebd5a':'#b77023').toArray());
      }
      if(j<sections)for(let k=0;k<4;k++){
        const a=j*4+k,t=j*4+(k+1)%4;idx.push(a,t,t+4,a,t+4,a+4);
      }
    }
    const end=sections*4;
    idx.push(0,1,2,2,3,0,end,end+1,end+2,end+2,end+3,end);
    const position=new T.Float32BufferAttribute(xyz,3);position.setUsage(T.DynamicDrawUsage);
    geom.setAttribute('position',position);geom.setAttribute('color',new T.Float32BufferAttribute(cols,3));
    geom.setIndex(idx);
    const beam=new T.Mesh(geom,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
    beams.add(beam);
    // Reuse a single draw call for all visible weight plates and their edge strips.
    const loadBox=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),16);
    loadBox.frustumCulled=false;beams.add(loadBox);
    const display=paper(640,180),dm=canvasMaterial(display);
    bench.box(0,2.405,-.39,1.87,.61,.169,black,0,'metal');
    for(const i of sides)for(const k of sides){
      const x=.908*i,y=2.405+.273*k;
      bench.rod([x,y,-.308],[x,y,-.295],.014,steel,6);
    }
    const readout=new T.Mesh(new T.PlaneGeometry(1.77,.505),dm);
    readout.position.set(0,2.405,-.29);beams.add(readout);
    let applied=0,shown=0,dirty=true;
    function paint() {
      const c=display;
      rect(c,0,0,640,180,gradient(c,0,0,93,180,'#25424a','#0f2930','#122c31'));
      rect(c,0,0,640,8,'#07151a');
      dot(c,261,39,8,applied?'#99f0c9':'#65888c');
      dot(c,261,39,15,applied?'#99f0c930':'#5b858712');
      text(c,'跨 中 载 荷',35,40,25,'#8bd7c1','left');
      text(c,'理 论 挠 度',338,40,25,'#8bd7c1','left');
      text(c,applied+' kN',30,118,66,ivory,'left',600);
      text(c,entries.lab.mm(applied).toFixed(1)+' mm',331,118,58,'#ffcb5b','left',600);
      rect(c,293,20,2,136,'#478986');dm.map.needsUpdate=true;
    }
    function move(n) {
      const sag=deflection(n)*magnification;
      for(let j=0;j<=sections;j++) {
        const r=Math.min(j,sections-j)/sections;
        for(let k=0;k<4;k++) {
          const i=j*4+k;position.setY(i,xyz[i*3+1]-sag*r*(3-4*r*r));
        }
      }
      position.needsUpdate=true;
      let count=0;
      const box=(x,y,z,w,h,d,color)=>{
        const m=new T.Matrix4().makeScale(w,h,d);m.setPosition(x,y,z);
        loadBox.setMatrixAt(count,m);loadBox.setColorAt(count++,new T.Color(color));
      };
      const base=neutralY+height/2-sag;
      box(0,base+.033,0,.124,.066,.27,'#2e393b');
      box(0,base+.081,0,.61,.046,.44,'#88877a');
      box(0,base+.099,.222,.61,.009,.005,'#dae1d8');
      for(let j=0;j<2;j++) {
        const f=Math.min(1,Math.max(0,n-j));if(f<.001)continue;
        const bottom=base+.105+.165*j;
        box(0,bottom+.08*f,0,.496,.16*f,.347,j===0?yellow:'#db8127');
        for(const s of sides)box(.186*s,bottom+.08*f,.177,.033,.16*f,.016,'#282e34');
        box(0,bottom+.145*f,.174,.332,.012*f,.004,'#ffe49b');
        box(0,bottom+.009*f,.174,.332,.011*f,.004,'#965420');
      }
      loadBox.count=count;loadBox.instanceMatrix.needsUpdate=true;loadBox.instanceColor.needsUpdate=true;
    }
    entries.lab.mm=load=>deflection(load)*1000;
    entries.lab.load=n=>{applied=Math.max(0,Math.min(2,Math.round(Number(n)||0)));paint();dirty=true;return applied;};
    entries.lab.load(0);move(0);
    R.tick((t,dt)=>{
      if(!dirty)return;
      shown+=(applied-shown)*(1-Math.exp(-Math.max(dt,0)*7));
      if(Math.abs(shown-applied)<.0008){shown=applied;dirty=false;}
      move(shown);
    });
    R.block(0,-4.4,5,1.63);
    return rules;
  }
  function mechanicsPoster(R) {
    // A student-made puzzle for the materials mechanics competition.
    // The reverse side explains the result by comparing the two moments of inertia.
    const poster=illustrated(()=>{
      const page=paper(640,432),tint='#f7edda',dark='#103d58',orange='#ea8048',pale='#9ddddd';
      for(let i=0;i<2;i++) {
        const x=i*320;
        rect(page,x,0,320,432,gradient(page,x,0,x,432,'#113349','#115d73'));
        for(let y=0;y<432;y+=16)rect(page,x,y,320,1,'#c9efed13');
        for(let u=0;u<320;u+=16)rect(page,x+u,0,1,432,'#c9efed13');
        rect(page,x+19,20,7,49,orange);
        text(page,'力学与航空航天学院',x+37,31,15,tint,'left');
        text(page,'材料力学竞赛  /  练习题',x+36,57,17,pale,'left',600);
        text(page,i?'平放更容易弯':'把梁转过来？',x+160,119,35,tint,'center',700);
        text(page,i?'两种放法的截面惯性矩相差 16 倍':'同一根钢梁，载荷与跨度不变',x+160,161,16,pale);
        for(const j of [0,1]) {
          const u=x+82+j*156,ww=j?104:26,hh=j?26:104;
          line(page,[[u-58,282],[u+58,282]],pale,2);
          rect(page,u-ww/2,282-hh,ww,hh,j?orange:tint);
          text(page,j?'80 × 20':'20 × 80',u,303,18,tint,'center',600);
        }
        text(page,'宽 × 高  /  毫米',x+160,335,15,pale);
        rect(page,x,359,320,73,i?orange:tint);
        text(page,i?'I = bh³ / 12':'哪种放法的跨中挠度更大？',x+160,382,19,dark,'center',700);
        text(page,i?'挠度与 I 成反比':'绕到背面看答案',x+160,410,16,dark);
      }
      return page;
    });
    const x=-2.828,z=2.457,angle=.584,p=R.b.frame(x,z,angle);
    p.box(0,1.381,0,1.102,1.482,.098,steel,0,'metal');
    for(const s of sides) {
      p.box(.434*s,.329,0,.041,.657,.048,steel,0,'metal');
      p.box(.434*s,.037,0,.083,.074,.465,black,0,'metal');
      const [a,d]=p.pt(0,.057*s),u=s===1?0:.5;
      R.planes.wall(poster,a-R.X,1.381,d,1.054,1.428,angle+(s===1?0:PI),u+.002,0,u+.498,1);
    }
    R.b.block(x,z,1.106,.456,angle);R.floor.shade(x,z,1.127,.636,.294,.34);
  }
  function laboratory() {
    const R=shell('lab',5100,22,19.4,5.65,'lab','#e4e6e1',ink,3.3),{b,a,h,l,panel}=R;
    const safety='#e2b13f',blue='#3e718b',c=R.floor.c;
    R.windows(-1,10,16.6,1.14,4.46);R.windows(1,10,16.6,1.14,4.46);
    for(const s of sides) {
      b.box(7.23*s,2.05,-l+.05,7.38,4.1,.084,ink,0,'metal');
      for(let i=0;i<11;i++)b.box(s*(4.12+i*.618),2.1,-l+.113,.055,3.77,.05,blue,0,'metal');
      b.rod([s*8.34,h-.53,-l],[s*8.34,h-.53,l],.071,s<0?'#bc5f3f':blue);
      for(const z of [-6.87,-.37,6.14]) {
        b.box(s*9.75,h/2,z,.31,h,.34,steel,0,'metal');
        b.box(s*9.75,.49,z,.355,.98,.39,safety,0,'metal');
        R.block(s*9.75,z,.36,.39);
      }
    }
    for(let i=-2;i<=2;i++) {
      const z=4.02*i;
      b.box(0,h-.13,z,22,.23,.16,steel,0,'metal');
      b.box(0,h-.72,z,22,.12,.103,steel,0,'metal');
      for(let j=-8;j<8;j++)b.beam([1.3*j,h-(j%2?.68:.17),z],[1.3*(j+1),h-(j%2?.17:.68),z],.065,.07,steel);
      for(let j=-1;j<=1;j++)panel(6.4*j,z,3.5,.33,h-.91,'#f8fff9');
    }
    fitBoard(R,0,2.04,-l+.161,7.1,2.37);
    b.sign(0,4.041,-l+.24,5.47,.474,'工 程 力 学 实 验 室',ink);
    b.sign(-7.14,2.85,-l+.201,4.18,.51,'结 构   /   02',ivory);
    b.sign(7.14,2.85,-l+.201,4.18,.51,'扭 转   /   03',ivory);
    const panelArt=deflectionBench(R);
    mechanicsPoster(R);
    // Bench outlines, stations, and removable tool cabinet fronts.
    function station(x,z,W,D,origin=false) {
      const p=b.frame(x,z);
      if(!origin) {
        for(const s of sides) {
          p.box(s*(W/2-.34),.455,0,.48,.81,D-.14,blue,0,'metal');
          p.box(s*(W/2-.34),.046,0,.432,.092,D-.235,black,0,'metal');
          R.floor.contact(x+s*(W/2-.34),z,.51,.898);
          for(let k=0;k<4;k++)p.box(s*(W/2-.34),.225+.174*k,D/2-.063,.213,.028,.035,steel,0,'metal');
        }
        p.box(0,.894,0,W,.11,D,'#ede4d0');
        p.box(0,.747,0,W-.14,.185,D-.18,ink,0,'metal');
        R.block(x,z,W,D);
      }
      for(const s of sides) {
        rect(c,x-W/2-.3,z+s*(D/2+.35),W+.64,.053,safety);
        rect(c,x+s*(W/2+.3),z-D/2-.35,.053,D+.75,safety);
      }
      return p;
    }
    station(0,-4.4,5,1.7,true);
    const tr=station(-6,-4.4,4.15,1.42);
    for(const s of sides) {
      tr.box(1.76*s,1.017,0,.296,.134,.967,black,0,'metal');
      tr.rod([1.76*s,1.104,-.5],[1.76*s,1.104,.5],.063,steel,10);
      for(let j=0;j<=8;j++) {
        const x=-1.76+.44*j,y=j%2?2.02:1.16,z=s*.39;
        if(s===1)tr.rod([x,y,-.392],[x,y,.392],.022,steel);
        tr.rod([x,y,z-.04],[x,y,z+.04],.058,brass,10);
        if(j<8)tr.beam([x,y,z],[x+.44,j%2?1.16:2.02,z],.067,.053,'#d7723e');
        if(j<7)tr.beam([x,y,z],[x+.88,y,z],.06,.06,black);
      }
    }
    tr.sign(0,.759,.691,2.22,.195,'桁架  /  TRUSS',ink,ivory);
    const tor=station(6,-4.4,4.15,1.42);
    tor.box(0,1.037,0,3.83,.17,.895,steel,0,'metal');
    tor.rod([-1.36,1.52,0],[1.36,1.52,0],.079,brass,16);
    for(const s of sides) {
      tor.box(s*1.37,1.421,0,.561,.619,.737,blue,0,'metal');
      tor.rod([s*1.33,1.52,0],[s*.941,1.52,0],.227,black,16);
      tor.rod([s*1.01,1.52,0],[s*.83,1.52,0],.148,steel,14);
      tor.rod([s*1.58,1.52,0],[s*1.756,1.52,0],.047,black,12);
      for(let j=0;j<12;j++) {
        const a=j*PI/6,u=1.52+.286*Math.cos(a),v=.286*Math.sin(a);
        tor.rod([s*1.756,u,v],[s*1.756,1.52+.286*Math.cos(a+PI/6),.286*Math.sin(a+PI/6)],.016,black,6);
        if(j%3===0)tor.rod([s*1.756,u,v],[s*1.756,1.52,0],.014,steel);
      }
    }
    for(let j=-3;j<=3;j++)tor.rod([j*.21-.012,1.52,0],[j*.21+.012,1.52,0],.083,j===0?'#e05337':ink,12);
    tor.sign(0,.759,.69,2.22,.195,'扭转  /  TORSION',ink,ivory);
    for(const s of sides) {
      for(const z of [.36,4.82]) {
        const p=station(s*5.88,z,5.05,1.55);
        laptop(p,-1.62,.95,0,.1);
        for(const j of [-1,1]) {
          p.cyl(j*.43,1.25,-.28,.03,.03,.6,steel,10,'metal');
          p.cyl(j*.43,1.013,-.28,.165,.17,.13,black,12,'metal');
        }
        p.rod([-.43,1.482,-.28],[.43,1.482,-.28],.035,steel);
        p.rod([0,1.46,-.28],[0,1.086,.02],.014,black);
        p.oval(0,1.086,.025,.09,.09,.09,brass,'metal');
        p.box(1.54,1.211,-.13,1.05,.506,.59,ivory,0,'metal');
        p.box(1.415,1.218,.174,.571,.34,.028,'#183a41');
        R.planes.wall(panelArt,s*5.88+1.415,1.218,z+.191,.483,.272,0,.755,.005,.998,.247);
        for(let j=0;j<4;j++)p.rod([1.8+.14*(j%2),1.145+.14*(j>>1),.18],[1.8+.14*(j%2),1.145+.14*(j>>1),.234],.047,j===1?'#da643c':black);
        for(const j of [-1,1]) {
          const x=s*5.88+j*1.51;
          b.cyl(x,.55,z+1.05,.285,.285,.108,black,14,'wood');
          b.cyl(x,.26,z+1.05,.063,.092,.52,steel,8,'metal');
          b.cyl(x,.034,z+1.05,.211,.27,.068,black);
          R.floor.contact(x,z+1.05,.454);
          R.block(x,z+1.05,.48,.46);
        }
      }
      for(let j=0;j<7;j++) {
        const x=s*(3.61+j*.927);
        b.box(x,1.031,l-.337,.89,2.062,.64,blue,0,'metal');
        b.box(x,1.044,l-.674,.786,1.931,.041,'#6d95a3',0,'metal');
        for(let k=0;k<4;k++)b.box(x,1.653+k*.046,l-.702,.32,.017,.021,ink);
        b.box(x+.285,.986,l-.727,.036,.225,.067,steel,0,'metal');
      }
      R.block(s*6.4,l-.351,6.55,.735);
    }
    R.close();
  }

  let bridgeArt;
  function bridgeScreen(){return bridgeArt??=illustrated(bridgeDiagram);}
  function bridgeDiagram(){
    const c=paper(1024,576),sky='#061f34',cyan='#65c7ce';
    rect(c,0,0,1024,576,gradient(c,0,0,1024,512,'#10354c',sky));
    for(let i=0;i<1024;i+=23)rect(c,i,0,1,576,'#5189a21e');
    for(let i=0;i<576;i+=23)rect(c,0,i,1024,1,'#5189a21e');
    text(c,'工 程 力 学',58,91,56,'#fff6e4','left',600);
    text(c,'力的传递  ·  从一根梁到一座桥',62,170,31,'#f3c580','left');
    text(c,'STRUCTURAL MECHANICS',959,70,19,cyan,'right',600);
    for(let i=0;i<3;i++) {
      const pts=[[0,576]];
      for(let x=0;x<=1024;x+=8)pts.push([x,345+i*33+48*Math.sin(.012*x+i)+36*Math.cos(x*.006-.8)+random()*3]);
      pts.push([1024,576]);path(c,pts,['#204866','#24536b','#326278'][i]);
    }
    rect(c,0,456,1024,120,'#24526b');
    for(let i=0;i<130;i++)rect(c,1024*random(),456+120*random(),12+88*random(),1.55,'#abcad35e');
    for(const x of [294,744]) {
      for(const s of sides)line(c,[[x+s*16,451],[x+s*8,212]],ivory,4);
      for(const y of [230,272,314])rect(c,x-10,y,20,4,ivory);
    }
    for(let x=0;x<1024;x+=76)if(x<205||x>832)rect(c,x,397,6,59,'#9db7bf');
    rect(c,0,385,1024,13,'#f5d593');
    const rope=[];
    for(let x=8;x<1024;x++) {
      const r=(x-519)/225,y= x<294?215+152*Math.pow((294-x)/291,.79):x>744?215+152*Math.pow((x-744)/281,.79):215+128*(1-r*r);
      rope.push([x,y]);if(x%17===0)line(c,[[x,y],[x,387]],'#e4ede8',2);
    }
    line(c,rope,'#ffe2a5',5);
    return c;
  }
  // Classroom fixtures are instanced per entrance. Derive contact and
  // daylight in the same space as the treads instead of painting shadows
  // permanently on the floor underneath the raised seating.
  function lectureFinish(material,rows){
    material.customProgramCacheKey=()=>`lecture-${rows.count}-${rows.pitch}-${rows.first}`;
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,roomUniforms);
      if(typeof uniforms!=='undefined')shader.uniforms.uRoomGrain=uniforms.uGrain;
      shader.vertexShader='varying vec3 roomP;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        roomP=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      `);
      shader.fragmentShader=roomLightFieldGL()+`
        varying vec3 roomP;
        uniform vec4 uRoomDay;
        uniform sampler2D uRoomGrain;
      `+shader.fragmentShader.replace('#include <opaque_fragment>',`
       {
        vec3 n=inverseTransformDirection(normal,viewMatrix);
        vec3 p=roomP-vec3(uChamber.x,0.,0.);
        vec2 sun=roomLightField(roomP,n,uRoomDay.z)*(1.-uRoomDay.x);
        vec3 cool=mix(vec3(.785,.967,1.315),vec3(1.25,.797,.55),uRoomDay.y);
        float x=abs(p.x);
        float offset=p.z-(${rows.first});
        float row=floor(offset/${rows.pitch}+.5);
        float z=offset-row*${rows.pitch},y=p.y-.144*(1.+row);
        float side=1.-smoothstep(8.45,10.43,x);
        float joint=min((uChamber.y-x)+abs(n.x),uChamber.z-abs(p.z)+abs(n.z));
        float contact=.737+.263*smoothstep(.02,.65,joint);
        contact*=.88+.12*smoothstep(.0,.41,uChamber.w-p.y+abs(n.y));
        float sheen=0.;
        if(row>=0.&&row<${rows.count}.&&y<1.15&&x<8.71){
          float dx=roomBar(x-1.915,.823);
          float occupied=roomBand(x-4.40,2.91,.297);
          float chair=length(vec2(dx,z-.207));
          float foot=1.-smoothstep(.088,.272,chair);
          float seat=1.-smoothstep(.184,.574,chair);
          float desk=roomBand(z+.41,.251,.247);
          float base=1.-smoothstep(.043,.383,y);
          contact*=1.-occupied*base*(.127+.21*desk+.239*seat+.326*foot);
          contact*=1.-.239*occupied*(1.-smoothstep(.042,.44,y));
          contact*=1.-.305*smoothstep(.32,.72,z)*base;
          contact*=1.-.245*roomBand(x-1.438,.044,.476)*base;
          contact*=.842+.158*smoothstep(.366,.775,y);
          if(n.y>.94){
            float v=dot(normal,normalize(vViewPosition));
            float gloss=1.-clamp(v,0.,1.);
            sheen=gloss*gloss*(.023+.048*sun.x+.036*step(.54,y));
            if(uRoomDay.z<.5){
              float grain=texture2D(uRoomGrain,p.xz*vec2(.039,.284)).r-.5;
              contact*=1.+.132*grain;
            }
          }
          // The recessed fasteners on the seat backs follow the bent ply.
          if(n.z>.8&&z>.32&&y>.53&&y<.795&&x>1.53&&x<7.31){
            vec2 d=vec2(dx-.256,y-.634);
            float pin=length(d),aa=clamp(.73*fwidth(pin),.003,.035);
            float head=1.-smoothstep(.012-aa,.012+aa,pin);
            contact*=1.-.795*head;
            sheen+=head*.103;
          }
        }else if(p.y>uChamber.w-.052&&n.y<-.75){
          float span=roomBar(p.z,4.54);
          contact*=.713+.287*smoothstep(.123,.521,span);
          sheen=.063*roomBand(span,.39,.98)*side;
        }
        vec3 neutral=mix(diffuseColor.rgb,outgoingLight,.61)*vec3(.918,.989,1.049);
        vec3 base=interiorFill(roomP,n,uRoomDay.x,uRoomDay.y,sun.x);
        vec3 beams=mix(vec3(1.21,1.18,.95),vec3(1.87,1.02,.482),uRoomDay.y);
        vec3 fill=base*base*(.806+.073*n.y)+sun.x*.391*cool+sun.y*beams;
        outgoingLight=neutral*contact*fill+sheen*vec3(.836,.938,1.)*contact;
       }
       #include <opaque_fragment>
      `);
    };
    return material;
  }
  // The five teaching buildings keep their existing room IDs and share one
  // stair / desk collision layout. Only the current entrance's fittings exist
  // on the GPU. No secondary room, animation loop or per-building texture cache.
  function lectureFittings(R,badge,led,backs,rows){
    const {h,a,l,root}=R;
    const cube=new T.BoxGeometry(1,1,1),matrix=new T.Matrix4(),rgb=new T.Color();
    function batchBoxes(name,material,capacity,geometry=cube){
      const o=new T.InstancedMesh(geometry,material,capacity);
      o.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3);
      o.name=name;
      // The room spans 21 x 24 metres and sits inside a group detached on exit.
      o.boundingSphere=new T.Sphere(new T.Vector3(0,h/2,0),17);
      root.add(o);
      return o;
    }
    const fixtures=batchBoxes('教室 · 家具和设备',lectureFinish(new T.MeshLambertMaterial(),rows),560);
    const lamps=batchBoxes('教室 · 灯管',new T.MeshBasicMaterial(),88);
    // Run the plywood grain along the desk. Its texture and material are also
    // used by the seats. An instance tint, independent of the player, colours each.
    const deskShape=cube.clone(),uv=deskShape.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getY(i),uv.getX(i)*3);
    const desks=batchBoxes('教室 · 桌面',lectureFinish(backs.material,rows),40,deskShape);
    const rotation=new T.Matrix4(),position=new T.Vector3(),scale=new T.Vector3();
    function box(x,y,z,w,H,d,c,yaw=0,pool=fixtures){
      matrix.makeScale(w,H,d);
      if(yaw)matrix.premultiply(rotation.makeRotationY(yaw));
      matrix.setPosition(x,y,z);
      pool.setMatrixAt(pool.count,matrix);
      pool.setColorAt(pool.count++,rgb.set(c));
    }
    function plane(material,v=0,t=1){
      const g=new T.PlaneGeometry(1,1);
      if(v!==0||t!==1)g.attributes.uv.set([0,t,1,t,0,v,1,v]);
      const m=new T.Mesh(g,material);
      root.add(m);
      return m;
    }
    const slate=plane(boardArt),projection=plane(bridgeScreen()),clock=plane(led),
      name=plane(badge,.751,.999),sheet=plane(badge,.001,.499);
    function hang(m,x,y,z,w,H){
      m.visible=true;
      m.position.set(x,y,z);
      m.scale.set(w,H,1);
      m.updateMatrix();
    }
    function seats(tint,top,front,seat,height,studio=false){
      const {count,pitch,first}=rows;
      scale.set(1,height,1);rgb.set(tint);
      for(let i=0;i<backs.count;i++){
        backs.getMatrixAt(i,matrix);
        position.setFromMatrixPosition(matrix);
        matrix.makeRotationX(.107).scale(scale).setPosition(position);
        backs.setMatrixAt(i,matrix);
        backs.setColorAt(i,rgb);
      }
      for(let i=0;i<count;i++){
        const z=first+pitch*i,y=(i+1)*.144;
        for(const s of sides){
          const x=s*4.414;
          box(x,y+.767,z-.41,5.803,.079,.388,top,0,desks);
          box(x,y+.56,z-.544,5.776,.325,.049,front,0,desks);
          box(x,y+.709,z-.41,5.74,.036,.367,studio?'#7e878c':'#7c6049');
          for(let j=0;j<7;j++)box(s*(1.915+j*.823),y+.427,z+.207,.639,.093,.492,seat);
          if(studio){
            box(x,y+.713,z-.575,5.786,.043,.06,'#c4c5bc');
            for(let j=0;j<=7;j++)box(s*(1.531+j*.823),y+.38,z-.58,.042,.728,.061,'#b7b8ae');
          }
        }
      }
    }
    function terraces(key){
      const {count,pitch,first,landing,drop,back}=rows;
      const treads={one:'#cbb998',two:'#a3b3ad',z1:'#abb0b6',z2:'#ccbda8',grad:'#c4b9ae'}[key];
      const nosing=key==='z1'?'#233141':key==='two'?'#647470':'#765c43';
      for(let j=0;j<count;j++){
        const z=first+j*pitch,Y=(j+1)*.144;
        box(0,Y/2,z,2.8,Y,pitch-.002,treads);
        box(0,Y+.008,z-.661,2.74,.016,.047,'#ece4cc');
        for(const s of sides){
          box(s*1.297,Y+.006,z,.066,.012,pitch-.004,nosing);
          box(s*4.95,Y/2,z,7.1,Y,pitch-.004,treads);
        }
      }
      box(0,.576,(back+landing)/2,17,1.152,landing-back-.004,treads);
      for(let j=0;j<7;j++){
        const z=landing+(j+.5)*drop,y=(count-1-j)*.144;
        box(0,y/2,z,17,y,drop-.002,treads);
      }
    }
    function windows(key){
      const modern=key==='z1',studio=key==='two',west=key==='z2',grad=key==='grad';
      // The old west-campus B103 photographs show blue-grey curtains and
      // vertical window bars. The refurbished lecture hall in Z1 is open.
      const dark=west?'#546f88':'#b7b3ad',light=west?'#a2b6ca':'#eae6dd';
      for(const s of sides){
        const x=s*(a-.49);
        box(s*(a-.08),.79,0,.133,1.52,23.9,west?'#c7c6bc':'#d9d6ce');
        box(s*(a-.14),1.47,0,.19,.072,23.9,'#d8d5c9');
        box(x,5.346,0,.088,.083,21.37,modern?'#f8f8f3':steel);
        if(studio){
          // Pale roller shades in 309. Keep a view through the lower panes.
          for(let i=0;i<12;i++){
            const z=(i-5.5)*1.736,H=[1.98,1.98,1.61,1.61,.72,.72,1.67,1.67,1.67,1.81,1.81,1.81][i];
            box(x,5.177-H/2,z,.035,H,1.69,'#dedfd9');
            box(x,5.177-H,z,.043,.054,1.695,'#b4b5af');
          }
          continue;
        }
        for(let j=-2;j<=2;j++){
          const z=j*5.103;
          if(modern){
            box(s*(a-.33),3.418,z,.257,3.65,.444,'#f6f5ef');
          }else{
            // Adjacent folded fabric panels meet along the entire hem.
            for(let k=-4;k<=4;k++){
              box(x,3.412,z+k*.113,.178,3.842+.032*Math.sin(k+j),.019,k%2?dark:light,k%2?.696:-.696);
            }
            box(x,5.265,z,.196,.126,1.075,west?'#627b94':'#d5d1c4');
          }
          if(j<2&&(west||grad))for(let k=1;k<=7;k++){
            if(grad&&k!==4)continue;
            box(s*(a-.302),3.395,z+k*.638,.077,3.58,west?.031:.077,west?'#dedfd7':'#b4b0a9');
          }
        }
        if(modern)box(s*(a-.36),3.823,0,.093,.074,20.84,'#eeeae3');
      }
    }
    function ceiling(key){
      // Flush white plaster above the hanging lights. A narrow reveal on the
      // perimeter keeps the top of each wall legible from the rear landing.
      box(0,h-.011,0,20.872,.015,23.9,'#f7f8f6');
      const modern=key==='z1',grad=key==='grad',studio=key==='two';
      if(modern){
        // Alternating light and dark strips, cassette vents and return grilles.
        for(let j=-5;j<=5;j++){
          const z=j*2.04;
          box(0,h-.026,z,20.91,.04,.26,'#303943');
          for(let i=-2;i<=2;i++)box(i*4.11,h-.054,z,2.79,.041,.256,'#fffcf5',0,lamps);
          if(j%4===0)for(const i of [-1,0,1]){
            const x=i*6.8;
            box(x,h-.059,z+1.02,1.24,.117,1.23,'#ebeae5');
            box(x,h-.126,z+1.02,.88,.034,.88,'#8e9290');
            for(const s of sides)box(x+s*1.61,h-.052,z+1.02,.689,.093,.94,'#71797d');
          }
        }
      }else if(grad){
        for(let j=-5;j<=5;j++)box(0,h-.063,j*2,20.95,.124,.025,'#b3b2ad');
        for(let i=-4;i<=4;i++)box(i*2.33,h-.061,0,.028,.12,23.97,'#b7b5ad');
        for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
          const x=i*4.08,z=j*4;
          box(x,h-.11,z,1.151,.122,1.155,'#b9b9b3');
          for(let k=-1;k<=1;k++)box(x+k*.336,h-.178,z,.302,.035,1.007,'#fff9eb',0,lamps);
        }
      }else{
        const drop=studio?.145:key==='z2'?.71:.437;
        for(let k=-2;k<=2;k++){
          const z=k*4.54;
          box(0,h-.139,z,20.978,.267,.322,'#e7e6e1');
          for(let j=-2;j<=2;j++){
            const x=j*3.86,level=h-drop;
            if(studio){box(x,level,z+.711,2.36,.042,.24,'#fffdfa',0,lamps);continue;}
            for(const s of sides)box(x+s*.89,h-drop*.5,z,.022,drop,.022,steel);
            box(x,level,z,2.504,.103,.348,'#dbdad4');
            box(x,level-.062,z,2.378,.031,.242,'#fffef9',0,lamps);
          }
        }
      }
    }
    function platform(key){
      const studio=key==='two',modern=key==='z1',grad=key==='grad',west=key==='z2',old=key==='one';
      const wood=studio?'#643b29':modern?'#b8693a':grad?'#774536':west?'#8c5335':'#905834';
      box(0,.715,-7,2.452,.97,1.08,wood);
      box(0,1.248,-7,2.646,.12,1.255,modern?'#d08a4a':'#b7845d');
      box(0,.703,-6.449,2.24,.779,.034,grad?'#5b3125':'#72442d');
      box(0,2.963,-l+.16,20.76,5.427,.23,grad?'#e0daca':studio?'#986743':'#f1eee8');
      const sx=modern?0:studio?6.274:grad?-3.78:-2.919,sy=modern?4.926:4.668;
      box(sx,sy,-l+.341,3.956,1.046,.182,'#4d5355');
      hang(name,sx,sy,-l+.449,3.874,.965);
      const cx=modern?-9.02:grad?-7.05:-6.184,cy=modern?5.044:4.655;
      box(cx,cy,-l+.386,2.164,.99,.191,'#393938');
      hang(clock,cx,cy,-l+.501,2.047,.895);
      for(const s of sides){
        const x=s*(modern?9.336:8.97);
        if(studio){
          box(x,1.887,-l+.336,2.22,3.747,.098,'#5c2d20');
          for(const k of sides){
            const v=x+k*.534;
            box(v,1.831,-l+.419,1.036,3.62,.084,'#833e2b');
            for(let i=0;i<4;i++){
              box(v,.51+i*.874,-l+.47,.843,.743,.023,'#603226');
              box(v,.51+i*.874,-l+.495,.761,.67,.034,'#784334');
            }
            box(x+k*.091,1.408,-l+.558,.038,.355,.107,brass);
          }
          box(s*5.083,2.478,-l+.347,2.627,1.935,.064,'#fcfcf8');
        }else if(modern||old){
          box(x,1.67,-l+.336,1.863,3.34,.092,modern?'#a46537':'#863d31');
          box(x,1.627,-l+.392,1.656,3.215,.042,modern?'#ccd6d5':'#9f4937');
          box(x,2.846,-l+.432,1.602,.538,.027,'#657679');
          box(x,2.499,-l+.452,1.713,.075,.085,wood);
          box(x-s*.667,1.172,-l+.477,.055,.356,.091,brass);
        }
        const sp=modern?s*7.248:x,y=studio?4.259:modern?4.948:old?3.882:3.444;
        box(sp,y,-l+.414,.493,.869,.321,'#252a2d');
        for(const dy of [-.178,.187])box(sp,y+dy,-l+.583,.291,.268,.026,'#464c4c');
        if(studio){
          // Pin-up boards are a nod to the exhibition wall in Building 2.
          for(let j=0;j<4;j++){
            const u=s*(9.492-j*1.883);
            box(u,2.233,l-.23,1.85,3.733,.092,'#b0845d');
            box(u+s*.92,2.126,l-.23,.05,4.21,.151,'#99948b');
            box(u,4.05,l-.23,.298,.126,.135,ivory);
          }
        }
      }
      // All surfaces stay on the teaching wall. A shared board texture is
      // also used by the laboratory, so these transforms never repaint it.
      const frame=(x,y,w,H)=>{
        box(x,y,-l+.352,w+.218,H+.198,.139,'#625f56');
        box(x,y,-l+.432,w+.12,H+.116,.047,'#aaa897');
        box(x,y,-l+.478,w,H,.067,'#224642');
        box(x,y-H*.5-.038,-l+.52,w+.146,.057,.186,steel);
        for(let j=0;j<4;j++)box(x-.62+j*.212,y-H*.5+.011,-l+.556,.127,.035,.034,j%2?ivory:'#eac456');
        box(x+.8,y-H*.5+.023,-l+.569,.218,.069,.109,ash);
      };
      function screen(panel,x,y,w,H,kind){
        const hanging=kind==='hang'||kind==='twin',short=kind==='short';
        box(x,y,-l+.611,w+.121,H+.137,.12,short?'#96947e':'#1e282e');
        hang(panel,x,y,-l+.685,w,H);
        if(!hanging&&!short)return;
        const top=y+H/2+.169;
        box(x,top,-l+.609,w+.312,.166,.201,'#d8d5cd');
        const z=short?-l+1.308:-3.05,level=short?top+.266:4.798;
        if(short)box(x,level+.149,-l+.726,.099,.106,1.062,steel);
        else box(x,(h+level)/2,z,.061,h-level,.061,'#74777a');
        box(x,level,z,.731,.227,.512,modern?'#2f3438':'#dbd9ce');
        box(x,level+.127,z,.517,.039,.309,steel);
        for(let k=0;k<6;k++)box(x-.262+k*.051,level,z+.257,.024,.119,.008,black);
        box(x+.218,level+.023,z+.258,.03,.021,.012,'#92ebc3',0,lamps);
        box(x+.158,level,z-.27,.164,.145,.047,black);
        box(x+.158,level,z-.297,.096,.094,.024,'#b4e5ef',0,lamps);
      }
      sheet.visible=false;slate.visible=true;
      if(modern){
        frame(0,2.73,5.415,2.85);
        hang(slate,0,2.73,-l+.522,5.328,1.776);
        for(const y of [1.569,3.89])box(0,y,-l+.542,.06,.512,.073,'#d1bf90');
        screen(projection,-5.557,2.73,5.291,3.095,'twin');
        screen(sheet,5.557,2.73,5.291,3.095,'twin');
      }else if(old){
        frame(0,2.538,14.558,2.646);
        hang(slate,-4.981,2.538,-l+.522,4.502,1.501);
        hang(sheet,4.981,2.538,-l+.522,4.502,2.251);
        screen(projection,0,2.538,5.128,2.653,'lcd');
        box(0,4.031,-l+.59,.299,.135,.166,black);
      }else if(studio){
        // Building 2, room 309 has a central, suspended, single roll-down
        // screen on a timber wall. White boards are visible on either side.
        screen(sheet,0,2.843,7.42,4.603,'hang');
        slate.visible=projection.visible=false;
      }else if(west){
        frame(0,2.48,12.68,2.599);
        hang(slate,-3.139,2.48,-l+.522,6.151,2.05);
        screen(projection,3.107,2.48,5.837,2.979,'short');
        box(-6.926,2.689,-l+.42,.648,.359,.117,black);
      }else{
        frame(0,2.437,14.78,2.542);
        hang(slate,-4.352,2.437,-l+.522,5.857,1.952);
        screen(projection,2.476,2.771,7.421,4.172,'hang');
        for(const x of [-5.63,6.614]){
          box(x,4.96,-l+1.155,.022,2.934,.022,steel);
          box(x,3.474,-l+1.155,.453,.062,.046,black);
        }
      }
      if(!studio)projection.visible=true;
    }
    return key=>{
      fixtures.count=lamps.count=desks.count=0;
      switch(key){
        case 'two': seats('#caa06b','#dfc68c','#c5985b','#b49363',.932,true);break;
        case 'z1': seats('#f7f8f8','#e9eaeb','#d1d5d9','#f1f1f1',.803);break;
        case 'z2': seats('#aa785b','#b78259','#895536','#904f34',1.016);break;
        case 'grad': seats('#e9e1cf','#ecebd8','#d9d5c5','#d3c49f',.787);break;
        default: seats('#d5c8ad','#e5d6b8','#c5b397','#c6ae89',.941);
      }
      terraces(key);windows(key);ceiling(key);platform(key);
      for(const pool of [fixtures,lamps,desks,backs]){
        pool.instanceColor.needsUpdate=true;
        pool.instanceMatrix.needsUpdate=true;
      }
    };
  }

  // The bottom half of the existing entrance badge atlas carries one
  // additional display. All diagrams are drawn here, never loaded from a photo.
  function lectureSketch(c,key){
    if(key==='grad'||key==='z2')return;
    c.save();c.translate(0,256);
    const studio=key==='two',twin=key==='z1',bg=studio?'#f8f3e6':twin?'#eef6f8':'#173f38',
      dark=studio?'#394958':twin?'#133853':'#e3f0de',accent=twin?'#a84a35':'#ebc071';
    rect(c,0,0,512,256,bg);
    if(studio){
      text(c,'第二教学馆    /    立面习作',24,29,20,dark,'left',600);
      text(c,'1952',482,29,19,'#9c6247','right',600,'Georgia,serif');
      line(c,[[20,48],[492,48]],dark,1);
      for(let i=0;i<3;i++){
        const x=40+i*146,y=i===1?71:91,w=140,H=208-y;
        rect(c,x,y,w,H,i===1?'#dbb894':'#e3c5a9');
        rect(c,x-3,y-3,w+6,6,'#6a7376');
        for(let j=0;j<7;j++){
          const q=x+8+j*18.6;
          rect(c,q-2,y+9,15.8,H-11,'#f5e6d5');
          for(let k=0;k<4;k++){
            const r=y+12+k*(H-10)/4;
            rect(c,q,r,11.8,(H-16)/5,'#677d89');
            rect(c,q+.6,r+2,4.6,(H-29)/5,'#b9c7ca');
          }
        }
        if(i===1){
          rect(c,x+32,173,76,35,'#efddc9');
          for(let k=0;k<3;k++)rect(c,x+38+k*23,176,18,31,'#67412d');
          for(let j=0;j<4;j++)rect(c,x+30-j*3,208+j*3,80+j*6,2,'#67534a');
        }
      }
      line(c,[[19,209],[493,209]],dark,2);
      line(c,[[34,229],[478,229]],dark,1);
      for(let i=0;i<=3;i++)line(c,[[32+146*i,235],[44+146*i,223]],dark,1.5);
    }else{
      text(c,twin?'例题   /   跨中集中力':'跨中集中力',25,31,25,dark,'left',650);
      text(c,'P = 8 kN',486,32,20,accent,'right',600);
      line(c,[[29,57],[481,57]],dark,1);
      line(c,[[61,130],[451,130]],dark,5);
      for(const x of [61,451]){
        line(c,[[x,132],[x-15,154],[x+15,154]],dark,3,true);
        line(c,[[x-26,164],[x+26,164]],dark,3);
        if(x===451)for(const u of [-9,9])dot(c,x+u,159,3,dark);
        text(c,'4 kN',x,192,20,dark);
      }
      if(twin){
        const bend=[];
        for(let j=0;j<=48;j++){
          const r=Math.min(j,48-j)/48;
          bend.push([61+390*j/48,130+29*r*(3-4*r*r)]);
        }
        c.setLineDash([7,5]);line(c,bend,'#56819e',2);c.setLineDash([]);
      }
      line(c,[[256,70],[256,121]],accent,4);
      path(c,[[245,105],[267,105],[256,128]],accent);
      text(c,'L = 6 m',155,107,20,dark);
      text(c,'最大弯矩    8 × 6 ÷ 4 = 12 kN·m',256,224,24,accent,'center',600);
    }
    c.restore();
  }

  function classroom() {
    const R=shell('class',5200,21,24,6.45,'class','#e6e5df','#777674',3.35),{b,l,planes}=R;
    // Curved laminated plywood backs like the linked seats in the real lecture theatre.
    const timber=paper(256,256);
    rect(timber,0,0,256,256,'#fffdf9');
    for(let i=0;i<330;i++){
      const x=random()*256;
      const pts=[];
      for(let n=0;n<17;n++)pts.push([x+Math.sin(n*.48+x/36)*2.6+random()*.61,n*16]);
      line(timber,pts,random()<.62?'#845a350c':'#fff9d527',.36+random()*2.42);
    }
    const grain=new T.CanvasTexture(timber.canvas);
    grain.colorSpace=T.SRGBColorSpace;grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.anisotropy=4;
    const backProfile=new T.Shape();
    backProfile.moveTo(-.34,-.24);backProfile.lineTo(.34,-.24);
    backProfile.lineTo(.34,.169);backProfile.quadraticCurveTo(.333,.29,0,.303);
    backProfile.quadraticCurveTo(-.333,.29,-.34,.169);backProfile.closePath();
    const backGeom=new T.ExtrudeGeometry(backProfile,{depth:.037,bevelEnabled:true,bevelThickness:.006,bevelSize:.012,bevelSegments:2,curveSegments:5});
    const backs=new T.InstancedMesh(backGeom,new T.MeshLambertMaterial({map:grain}),112);
    let backIdx=0;
    R.root.add(backs);
    R.windows(-1,12,20.83,1.61,5.21);R.windows(1,12,20.83,1.61,5.21);
    const count=8,pitch=1.425,first=-4.49;
    b.box(0,.096,-8.925,18.16,.192,6.107,'#a97551',0,'wood');
    b.box(0,.185,-5.889,18.12,.022,.046,'#ffe7b0',0,'lit');
    b.step(0,-8.925,18.16,6.107,.192);
    // Both entrance and teaching wall read the same small sign atlas.
    // The building name comes from the actual door. Dates and location
    // numbers use the university's building records, not a classroom ID.
    const plaques={
      one:['1952','A1区08','#254761','有声自习室','一馆 201、202、301、302  ·  无课时开放'],
      two:['1952','A1区16','#2b514e','课间去看展','门厅和走廊常有建艺同学的作业展'],
      z1:['2002','A1区31','#294c75','有声自习区','综一二层连廊  ·  朗读、背诵和小组讨论'],
      z2:['2010','C区2','#854036','从综二去令希','走向西北，穿过西部校区的广场'],
      grad:['2005','A2区08','#294461','别错过玻璃通廊','北侧教学楼和南侧讲堂之间有玻璃通廊']
    };
    let furnish,buildingKey,lastSecond=-1,stamp;
    // These canvases are regenerated after a phone releases the room, even
    // when the player returns to the same building within the same second.
    const badge=illustrated(()=>{buildingKey=undefined;return paper(512,512,1);});
    b.box(0,4.454,l-.146,4.198,1.112,.218,'#4d5355',0,'metal');
    planes.wall(badge,0,4.454,l-.272,4.116,1.019,PI,.001,.501,.999,.749);
    const ledMat=illustrated(()=>{lastSecond=-1;return paper(448,196);});
    function updateClassLabel() {
      const origin=typeof roomOrigin==='undefined'?'':roomOrigin;
      const key=Object.prototype.hasOwnProperty.call(plaques,origin)?origin:'';
      if(key===buildingKey)return;
      buildingKey=key;
      const label=badge.map.image.getContext('2d');
      const building=key&&typeof STOPS!=='undefined'?STOPS.find(o=>o.id===key):null;
      const [year,zone,bg,title,hint]=plaques[key]||
        ['DUT','凌水','#224866','下课啦','带好随身物品，给下一位同学留个整洁的座位'];
      const name=building?.name||'阶梯教室';
      rect(label,0,0,512,256,bg);
      rect(label,10,10,492,108,'#ffffff0a');
      rect(label,112,21,2,86,'#e6e4ce94');
      text(label,year,59,49,29,'#ffdfa2','center',700,'Georgia,serif');
      text(label,zone,59,85,20,'#f5f7f5');
      text(label,name,309,51,name.length>6?42:47,'#fbfaf4','center',600);
      text(label,'LECTURE   THEATRE',310,95,18,'#ddedea');
      rect(label,0,128,512,128,'#f7f2e0');
      rect(label,0,128,14,128,bg);
      text(label,title,37,164,31,bg,'left',700);
      text(label,hint,38,216,20,'#304456','left',500);
      lectureSketch(label,key);
      badge.map.needsUpdate=true;
      furnish(key||'one');
    }
    // A network-free wall clock. Draw the LED display once a second while inside.
    function updateClock() {
      const t=Math.floor(Date.now()/1000);
      if(t===lastSecond)return;
      lastSecond=t;
      const led=ledMat.map.image.getContext('2d');
      stamp??=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',
        day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
      const now=Object.fromEntries(stamp.formatToParts(new Date(t*1000)).map(v=>[v.type,v.value]));
      rect(led,0,0,448,196,'#1a1718');
      led.shadowColor='#ed271f';led.shadowBlur=8;
      text(led,now.year+'年'+now.month+'月'+now.day+'日',224,49,47,'#ff543d','center',600);
      text(led,[now.hour,now.minute,now.second].join(':'),224,135,79,'#ff5f42','center',700,'Consolas, monospace');
      led.shadowBlur=0;
      ledMat.map.needsUpdate=true;
    }
    R.tick(()=>{
      updateClassLabel();
      updateClock();
    });
    const lectern=b.frame(0,-7,0,.193);
    lectern.sign(0,.57,.602,1.81,.328,'大连理工大学','#f8e3ac',null,0,'brush');
    laptop(lectern,-.524,1.12,-.078,PI);
    book(lectern,.382,1.12,-.06,.558,.352,.11,true);
    lectern.rod([.944,1.104,0],[.944,1.53,-.236],.014,black);
    lectern.oval(.944,1.548,-.259,.044,.057,.058,black);
    R.block(0,-7,2.58,1.161);
    fern(R,-7.88,-7.5,1.69,.192);fern(R,7.88,-7.5,1.61,.192);
    // Each aisle follows the seat terraces. A level upper lobby links all
    // three aisles, and shallow steps return to the exit at floor level.
    const back=first+pitch*(count-.5),landing=9.04,drop=.274;
    for(let i=0;i<count;i++) {
      const z=first+pitch*i,Y=(i+1)*.144;
      b.step(0,z,2.8,pitch,Y);
    }
    b.step(0,(back+landing)/2,17,landing-back,1.152);
    for(let j=0;j<7;j++) {
      const z=landing+(j+.5)*drop,y=(count-1-j)*.144;
      b.step(0,z,17,drop,y);
      b.box(0,y+.006,z+.11,16.97,.012,.023,brass,0,'metal');
    }
    for(const s of sides) {
      for(let i=0;i<count;i++) {
        const z=first+pitch*i,x=4.95*s,Y=(i+1)*.144,W=7.1;
        const p=b.frame(x,z,0,Y);
        b.step(x,z,W,pitch,Y);
        p.box(0,.009,-pitch/2+.051,W,.016,.047,'#ebcd8c',0,'metal');
        p.box(3.06*s,.014,0,.066,.025,pitch-.002,'#edd197',0,'lit');
        p.box(-s*.557,.292,.282,5.752,.078,.097,'#3c4549',0,'metal');
        for(let k=0;k<7;k++) {
          const xp=s*(-3.035+k*.823),p0=p.frame(xp,.207);
          p0.box(0,.021,0,.242,.042,.306,'#3e4447',0,'metal');
          p0.box(0,.215,0,.12,.402,.205,black,0,'metal');
          p0.box(0,.519,.207,.433,.242,.044,black,0,'metal');
          backs.setMatrixAt(backIdx++,new T.Matrix4().makeRotationX(.107).setPosition(x+xp,Y+.752,z+.439));
          if(([5,3,2,4,2,5,4,6][i]+(s===-1?2:0))%7===k&&i<7) {
            reader(R,x+xp,z+.168,PI,(i+(s===-1?2:0))%6,'study',Y);
            book(p,xp,.81,-.354,.423,.27,.025,true);
          }
          else if((i*3+k+(s===1?2:0))%9===0)book(p,xp,.81,-.427,.369,.239,random()*.37-.17,random()>.5);
          p0.box(-s*.36,.63,.005,.06,.067,.425,'#8a6343',0,'wood');
          p0.box(-s*.36,.394,.122,.047,.432,.099,black,0,'metal');
          if(k%3===0)p.box(xp,.368,-.534,.046,.732,.072,black,0,'metal');
        }
        if(i%2===0)p.sign(-3.449*s,.58,-.541,.245,.138,'0'+(i+1),ivory,ink,-s*PI/2);
        R.block(x-s*.536,z-.046,5.842,1.058);
        // The low handrail keeps free walking in the centre at floor height.
        p.box(-s*3.476,.114,0,.078,.211,pitch-.005,'#9f7a55',0,'wood');
      }
      b.block(s*1.486,first+pitch*(count-1)/2,.167,pitch*count);
      const x=8.511*s;
      for(let i=0;i<11;i++) {
        const z=first+i*pitch,y=Math.min(i+1,count)*.144;
        b.box(x,y+.467,z,.051,.944,.054,steel,0,'metal');
      }
      b.beam([x,1.05,first],[x,2.09,back],.07,.08,ash,'wood');
      b.beam([x,2.09,back],[x,2.09,landing],.07,.08,ash,'wood');
      b.beam([x,2.09,landing],[x,.94,10.98],.07,.08,ash,'wood');
      b.box(x,.466,10.98,.051,.93,.054,steel,0,'metal');
      b.block(x,3.24,.105,15.54);
    }
    R.close(()=>{furnish=lectureFittings(R,badge,ledMat,backs,{count,pitch,first,back,landing,drop});});
  }

  // Seated students and apron-clad servers. Their hand and leg placements
  // are expressed relative to the table so trays, books and stools line up.
  function reader(R,x,z,yaw,outfit=0,task='study',y=0,batch=null,sleeves=false) {
    const f=(batch?B:R.b).frame(x,z,yaw,y),server=task==='serve',eating=task==='eat',pony=outfit%3===1;
    const skin=['#e1aa82','#f3c6a8','#e1b191','#efc8a3'][outfit%4];
    const hair=['#302435','#472837','#22202b','#513026','#282037','#443132'][outfit%6];
    const coat=server?'#f0f2e7':['#7b8fa5','#e1c2b7','#28566c','#eee2cf','#aa5438','#607d72'][outfit%6];
    const hip=server?.93:.538,torso=f.frame(0,0,0,hip),pants=outfit%3===0?'#4b5b65':'#242a34';
    const green='#346258',binding=server?'#d2dedb':['#576f87','#bb8681','#143f53','#dbb483','#813f31','#415e56'][outfit%6];
    // Rest an open hand on the raised textbook, thin worksheet or
    // tray rim. The shorter tables bring the rice bowl closer to the
    // student. Keep the free palm beside it, with the chopsticks above it.
    const book=R.id==='class',nearBowl=eating&&R.id!=='canteen';
    const top=server?({read:1.172,shuiyi:1.133,five:1.124}[R.id]||1.033):
      eating?(R.id==='canteen'?.841:R.id==='five'?.789:R.id==='seven'?.803:.797):book?.892:.793;
    // Pitch the entire head about the neck so the gaze meets the page.
    // Child frames for the fringe, eyes and glasses inherit the same tilt.
    // Share a fitted pose per task and outfit. Look across the counter,
    // towards the bowl or along a line of the open book.
    const attention=[-.93,.71,-.42,.26,.98,-.12][outfit%6];
    const turn=server?-.17+.118*attention:eating?.071+.089*attention:.103*attention;
    const skull=torso.frame(0,server?.075:eating?.084:.096,turn,server?.631:.618);
    const pivot=new T.Vector3(...skull.wp([0,-.066,-.021]));
    const pitch=server?.061+.026*attention:eating?.163-.041*attention:.247+.03*(outfit%3);
    const tilt=new T.Quaternion().setFromAxisAngle(new T.Vector3(skull.c,0,-skull.s),pitch);
    const up=new T.Vector3(0,1,0).applyQuaternion(tilt);
    function nod(q){
      const wp=p=>new T.Vector3(...q.wp(p)).sub(pivot).applyQuaternion(tilt).add(pivot).toArray();
      return {wp,up,across:new T.Vector3(q.c,0,-q.s).applyQuaternion(tilt),
        frame:(...args)=>nod(q.frame(...args)),
        face:(points,c)=>polygonFace(points.map(wp),c,'flat',null,null,batch),
        oval:(x,y,z,...args)=>B.oval(...wp([x,y,z]),...args)};
    }
    const head=nod(skull);
    function pose(s){
      const holding=eating&&s===1,writing=!eating&&!server&&s===1&&outfit!==0,h=top-hip;
      const tracing=book&&s===1&&!writing;
      const k=server?.105+.026*s:eating?(nearBowl?.216:.155):tracing?.098:.113;
      const reach=server?.454-.043*s:eating?(nearBowl?.355:.454):book?(tracing?.503:.46+.012*s):.395+.018*s;
      return {holding,writing,tracing,k,reach,h};
    }
    if(!batch){
      // Keep small hand details, ties and props in the existing primitive
      // batches. Register each full pose, including raised lecture seats.
      for(const s of sides){
        const {holding,writing,tracing,k,reach,h}=pose(s);
        if(writing){
          const palm=torso.frame(0,reach,0,h);
          for(let j=0;j<3;j++){
            const x=.095+.006*j,z=.021-.006*j,y=.027-.007*j;
            palm.frame(x,z,-.887,y).oval(0,0,0,.008,.0085,.022-.002*j,skin);
          }
        }else if(!holding){
          const palm=torso.frame(s*(k-.005),reach+.011,-s*(server?.31:eating?.17:tracing?.5:.32),h+.011);
          for(let j=0;j<4;j++){
            const len=(tracing?[.043,.024,.021,.017]:[.035,.039,.036,.029])[j],dx=s*(j-1.5);
            palm.frame(dx*.0132,0,dx*.061).oval(0,tracing&&j?.004:0,len*.66,.0076,.009,len,skin);
          }
          palm.frame(-s*.028,-.009,-s*.53).oval(0,.006,0,.009,.011,.026,skin);
        }
      }
      if(server)torso.box(0,.284,.173,.11,.047,.007,'#eddab9');
      else if(pony){
        const high=outfit===4;
        head.oval(0,high?.068:.04,high?-.115:-.132,.04,.032,.041,binding);
      }
      // The geometry-only tools build rooms without the game shader.
      if(R.root&&typeof solidMat!=='undefined'&&typeof compactStaticFaces==='function'){
        // Torso and head depend on the activity, not the desk height.
        // The sleeves must also match the table and the bowl position.
        const spots=rooms.get(R.X).readers??=[];
        const key=task+'/'+outfit;
        const armKey=key+'/'+top+(eating&&nearBowl?'/near':'');
        const body=readerShape(R.id,outfit,task,key,false);
        const arms=readerShape(R.id,outfit,task,armKey,true);
        const transform=new T.Matrix4().makeRotationY(yaw).setPosition(x,y,z);
        const bounds=body.bounds.clone().union(arms.bounds).applyMatrix4(transform);
        spots.push({pieces:[body,arms],x,y,z,yaw,bounds});
        return;
      }
    }
    // Static, smooth rings go into one indexed batch. Each
    // row holds the centre, radii and optional dye, lift, nose and crease.
    // The section planes ease around each bent elbow and knee.
    function cloth(frame,rows,color,bend=false,arc=PI,n=8,capped=false){
      const p=rows.map(row=>new T.Vector3(...frame.wp(row)));
      const across=frame.across||new T.Vector3(frame.c,0,-frame.s);
      const last=p.length-1;
      const rings=rows.map((row,i)=>{
        const up=frame.up||new T.Vector3(0,1,0);
        if(bend){
          up.subVectors(p[Math.max(0,i-1)],p[Math.min(last,i+1)]);
          up.addScaledVector(p[Math.max(0,i-2)],.34).addScaledVector(p[Math.min(last,i+2)],-.34).normalize();
        }
        const front=across.clone().cross(up).normalize(),side=up.clone().cross(front);
        return Array.from({length:n+1},(_,j)=>{
          const a=arc*(2*j/n-1);
          const q=p[i].clone().addScaledVector(side,row[3]*Math.sin(a)).addScaledVector(front,row[4]*Math.cos(a));
          if(row[6])q.addScaledVector(up,row[6]*(1+Math.cos(a))*.5);
          if(row[7]&&j===n/2)q.addScaledVector(front,row[7]);
          if(row[8]){
            // Compress the inside of a bent sleeve, leaving the outside round.
            const inside=.5+.5*Math.cos(a);
            q.addScaledVector(front,-row[8]*inside*inside).addScaledVector(up,row[8]*.5*Math.sin(a));
          }
          return q;
        });
      });
      surface(rings,color,arc===PI,capped||!bend&&rows[0][3]>.014,capped||rows[last][3]>.006,rows);
    }
    // The sampled head and the round clothing sections share the room's
    // vertex normals and indexed grid. Each ring has an even span count.
    function surface(rings,color,closed,top,bottom,rows){
      const n=rings[0].length-1,last=rings.length-1;
      const ink=i=>rows?.[i][5]||color;
      const normal=rings.map((ring,i)=>ring.map((_,j)=>{
        const lo=j?j-1:closed?n-1:0,hi=j<n?j+1:closed?1:n;
        const vertical=rings[Math.max(0,i-1)][j].clone().sub(rings[Math.min(last,i+1)][j]);
        return ring[hi].clone().sub(ring[lo]).cross(vertical).normalize();
      }));
      const verts=rings.map(r=>r.map(p=>p.toArray()));
      // Share a fan across adjacent quads with the same dye. A 2x2
      // patch uses ten packed vertices instead of sixteen.
      for(let i=0;i<last;){
        const dye=ink(i),pair=i+1<last&&dye===ink(i+1);
        for(let j=0;j<n;j+=2){
          const fan=grid=>{
            const a=grid[i],b=grid[i+1],c=grid[i+2];
            return pair?[b[j+1],b[j],c[j],c[j+1],c[j+2],b[j+2],a[j+2],a[j+1],a[j],b[j]]:
              [a[j+1],a[j],b[j],b[j+1],b[j+2],a[j+2]];
          };
          polygonFace(fan(verts),dye,'flat',null,fan(normal),batch);
        }
        i+=pair?2:1;
      }
      if(closed&&top)polygonFace(verts[0].slice(0,n),ink(0),'flat',null,null,batch);
      if(closed&&bottom)polygonFace(verts[last].slice(0,n).reverse(),ink(last-1),'flat',null,null,batch);
    }
    const waist=pony?.139:.151,shoulder=pony?.163:.178,fold=server?0:.083;
    if(sleeves||!batch){
      for(const s of sides) {
        const {holding,writing,k,reach,h}=pose(s);
        const arm=s*(shoulder-.027);
        const sleeve=[
          [arm*.681,.43,.041,.014,.02],[arm*.844,.417,.043,.03,.037],
          [arm*.976,.397,.049,.043,.047],[arm*1.078,.369,.059,.046,.051]
        ];
        // Round the outside of the elbow while keeping the cuff tangent
        // to the forearm. The hand itself is placed against the page.
        const elbow=holding?.153:server?h-.047:book?.239:h-.037;
        const upper=[s*(pony?.174:.183),(.39+elbow)*.5,.078];
        const joint=[s*(holding?.204:pony?.207:.215),elbow-.007,.139];
        const fore=holding?[.175,.271,.209]:[s*(.141+k*.315),book?.337:h+.021,.228];
        for(const t of [0,.18,.34,.458,.56,.686,.836,1]){
          const u=1-t,r=.031+.014*u*u+.005*t*t+(t===.686?.002:0);
          const p=upper.map((v,i)=>v*u*u+2*u*t*joint[i]+t*t*fore[i]);
          const crease=t===.56?(holding?.015:.009):t===.458||t===.686?.003:0;
          sleeve.push([...p,r,r+.003,coat,0,0,crease]);
        }
        if(holding){
          sleeve.push([.154,.314,.201,.036,.038],[.136,.345,.205,.031,.033,binding],
            [.125,.363,.208,.027,.029,skin],
            [.115,.381,.210,.022,.021,skin],[.112,.406,.214,.023,.023,skin],
            [.109,.422,.217,.019,.021,skin],[.106,.429,.218,.011,.013]);
          // The index controls the movable stick. The second rests on
          // the ring finger. Keep the thumb pad on the near side of both.
          const grip={wp:p=>torso.wp(p),across:new T.Vector3(0,1,0)};
          const crease=['#c68d6f','#ddac8f','#ca997a','#dcae85'][outfit%4];
          for(let j=0;j<4;j++){
            const rx=.111+.003*j,ry=.423-.013*j,rz=.218-.002*j;
            const d=[.028,.026,.024,.018][j];
            cloth(grip,[
              [rx,ry,rz,.009,.011,crease],
              [rx-.004,ry+.004,rz+d*.7,.008,.009],
              [rx-.017,ry+.002,rz+d,.008,.008],
              [rx-.027,ry-.005,rz+d-.002,.007,.008,crease],
              [rx-[.029,.031,.037,.031][j],ry-(j===2?.006:.009),rz+d-.01,.0062,.006]
            ],skin,true,PI,6);
          }
          cloth(torso,[
            [.107,.386,.208,.012,.012,crease],[.083,.382,.216,.012,.012],
            [.064,.387,.218,.011,.012],[.061,.406,.227,.01,.01],
            [.066,.415,.237,.007,.007]
          ],skin,true,PI,6);
          for(const raised of [false,true]){
            // Lacquer ends meet at the tips. Leave a little clearance
            // between them all the way back to the grip.
            const rod=[0,.068,.09,.19,1].map((t,i)=>{
              const x=raised?.084-.030*t:.083-.028*t;
              const y=raised?.437-.063*t:.408-.039*t;
              const r=.0037-.0016*t;
              return [x,y,.164+.233*t,r,r,i===1?'#d9b376':ash];
            });
            cloth(torso,rod,ash,true,PI,6,true);
          }
        }else if(writing){
          // The pen passes between thumb and index, with its point on the paper.
          sleeve.push([.165,h+.034,reach-.129,.034,.035],
            [.15,h+.036,reach-.101,.035,.035,coat,0,0,-.002],
            [.137,h+.036,reach-.087,.029,.03,binding],
            [.122,h+.035,reach-.065,.026,.026,skin],
            [.115,h+.029,reach-.053,.021,.019,skin],
            [.096,h+.024,reach-.014,.025,.021,skin],
            [.09,h+.024,reach+.005,.019,.016,skin],
            [.086,h+.021,reach+.013,.009,.01]);
          const crease=['#c68d6f','#ddac8f','#ca997a','#dcae85'][outfit%4];
          const palm=torso.frame(0,reach,0,h);
          // The index curls around the front of the barrel. The pad of
          // the thumb meets it from the other side, just above the tip.
          cloth(palm,[
            [.102,.035,-.009,.011,.012,crease],[.098,.049,.009,.011,.012],
            [.089,.053,.024,.009,.009],[.084,.044,.035,.009,.009],
            [.076,.035,.037,.008,.008],[.073,.032,.035,.0061,.005]
          ],skin,true,PI,6);
          cloth(palm,[
            [.088,.031,-.019,.014,.013],[.071,.04,-.001,.013,.012],
            [.061,.038,.014,.011,.011],[.062,.032,.023,.008,.009,crease],
            [.065,.03,.024,.0061,.006]
          ],skin,true,PI,6);
          cloth(torso,[
            [.149,h+.121,reach-.023,.005,.005,binding],
            [.137,h+.108,reach-.016,.005,.005,'#274554'],
            [.056,h+.012,reach+.04,.005,.005,'#daa863'],
            [.047,h+.001,reach+.046,.001,.001]
          ],'#274554',true,PI,6);
        }else{
          const drift=eating&&nearBowl?.22:1;
          const cuff=s*(k+.036*drift);
          const dz=(reach-.083-fore[2])/3;
          sleeve.push([(2*fore[0]+cuff)/3,h+(book?.013:.032),fore[2]+dz,.036,.037],
            [(fore[0]+2*cuff)/3,h+.032,fore[2]+2*dz,.033,.033],
            [(fore[0]+6*cuff)/7,h+.036,reach-.083-.44*dz,.035,.036,coat,0,0,-.002],
            [cuff,h+.035,reach-.083,.029,.03,binding],
            [s*(k+.025*drift),h+.031,reach-.062,.026,.027,skin],
            [s*(k+.018*drift),h+.029,reach-.05,.021,.019,skin],
            [s*k,h+.017,reach,.031,.015,skin],[s*(k-.005),h+.012,reach+.023,.026,.009,skin],
            [s*(k-.006),h+.011,reach+.036,.015,.005]);
        }
        cloth(torso,sleeve,coat,true);
      }
      if(sleeves)return;
    }
    // Let the neckband dip at the front. Shoulder height follows the top
    // of the sleeve, with the fabric turning under the armhole.
    const step=PI/5,limit=Math.sin(2*step);
    const shirt=[
      [0,.505,.052,.063,.061,binding,-.017],
      [0,.483,.047,.092,.075,coat,-.016],
      [0,.439,.043,shoulder*.891,.096,coat,-.007],
      [0,.408,.041,shoulder*.983,.109],
      [0,.373,.039,shoulder,.118],[0,.321,.035,shoulder*.976,.124],
      [0,.175,.021,waist,.103],[0,.051,.009,.169,.118,coat,fold*.78],
      [0,.023,.006,.171,.117,binding,fold],[0,.002,.004,.163,.112,coat,fold]
    ];
    cloth(torso,shirt,coat,false,PI,10);
    cloth(torso,[
      [0,.59,.069,.045,.044],[0,.543,.061,.039,.04],
      [0,.51,.053,.046,.046],[0,.474,.052,.06,.059]
    ],skin,false,PI,8);
    // Interpolate the actual front panels instead of hanging a flat trim
    // in front of the chest. This also keeps the V neck attached in profile.
    function panel(points,dye,lift=.003){
      function place([x,y]){
        let u,v;
        for(const row of shirt){
          const dx=Math.abs(x)/row[3];
          if(dx>limit)continue;
          const a=dx>Math.sin(step)?step:0,b=a+step;
          const t=(dx-Math.sin(a))/(Math.sin(b)-Math.sin(a));
          const c=(1-t)*Math.cos(a)+t*Math.cos(b);
          const h=row[1]+(row[6]||0)*(1+c)*.5,z=row[2]+row[4]*c;
          if(h<=y)return [x,y,lift+(u===undefined?z:z+(v-z)*(y-h)/(u-h))];
          u=h;v=z;
        }
        return [x,y,v+lift];
      }
      torso.face(points.map(place),dye,'flat',batch);
    }
    function ribbon(s,rows,color,lift){
      let prev;
      for(const [a,h,b,k=h] of rows){
        const left=[s*a,h],right=[s*b,k];
        if(prev)panel([prev[0],prev[1],right,left],color,lift);
        prev=[left,right];
      }
    }
    if(!server){
      const trim='#f5e9d5';
      for(const s of sides){
        if(pony){
          ribbon(s,[[.009,.481,.045,.48],[.015,.465,.059,.467],
            [.025,.448,.073,.455],[.046,.423,.055,.431]],trim,.007);
          panel([[s*.009,.481],[s*.019,.467],[s*.046,.423],[s*.014,.461]],'#d9b699',.008);
        }else if(outfit%3===2){
          ribbon(s,[[.041,.478,.058,.476],[.037,.463,.061,.46],
            [.029,.447,.054,.439],[.016,.432,.037,.419],[0,.417,0,.389]],trim,.006);
          ribbon(s,[[.064,.458,.07,.456],[.061,.44,.066,.438],[.043,.416,.048,.413],[0,.383,0,.376]],binding,.008);
        }else{
          ribbon(s,[[.029,.472,.034],[.035,.445,.04],[.041,.405,.046],[.043,.369,.048]],trim);
          panel([[s*.042,.377],[s*.049,.377],[s*.05,.361],[s*.043,.361]],'#d6b47f',.005);
        }
      }
      if(pony){
        ribbon(1,[[-.007,.473,.007],[-.007,.443,.007],[-.006,.399,.006]],binding);
        for(const h of [.45,.421])panel([[0,h+.004],[.004,h],[0,h-.004],[-.004,h]],trim,.005);
      }
      panel([[.054,.352],[.056,.324],[.073,.312],[.09,.324],[.092,.352]],binding,.005);
      panel([[.061,.344],[.065,.326],[.073,.321],[.082,.326],[.085,.344]],'#e8d3a1',.008);
    }
    cloth(torso,[
      [0,.052,.018,.13,.104],[0,0,.018,.159,.123],
      [0,-.062,.018,.12,.092],[0,-.084,.018,.064,.053]
    ],pants);
    function sculpt(grid,c,closed,top,bottom){
      const rings=grid.map(row=>row.map(pt=>new T.Vector3(...head.wp(pt))));
      surface(rings,c,closed,top,bottom);
    }
    // Sample the same head as the walking students. Keep more sections
    // around the bridge and chin than behind the hair.
    const sample=reader.rings??=campusFaceRings();
    const cols=[0,2,3,4,5,6,7,8,12,16,17,18,19,20,21,22,0];
    const soft=pony||outfit===5;
    const sections=server?[16,13,12,11,10,7,5,2,0]:[16,13,12,11,10,9,7,5,4,3,2,1,0];
    const rings=sections.map(i=>cols.map(j=>{
      const [x,y,z]=sample[i][j],jaw=Math.max(0,Math.min(1,(-y-.031)/.046));
      const width=soft?.97:1+.104*jaw;
      return [x*width*(server?1-.14*jaw:1),y+(server?.004:soft?0:-.003)*jaw,z];
    }));
    sculpt(rings,skin,true,false,true);
    // Project the lids, lip and brows onto the two surrounding cheek
    // sections. Their depth follows the temple in the profile view.
    function depth(x,y){
      const u=Math.abs(x);
      let i=1,k=1;
      while(i<rings.length-1&&rings[i][0][1]>y)i++;
      const a=rings[i-1],b=rings[i],t=(y-a[0][1])/(b[0][1]-a[0][1]);
      function mix(j,c){return a[j][c]+t*(b[j][c]-a[j][c])}
      while(k<7&&mix(k,0)<u)k++;
      const l=mix(k-1,0),d=(u-l)/(mix(k,0)-l);
      return mix(k-1,2)+d*(mix(k,2)-mix(k-1,2));
    }
    const view=head.across.clone().cross(head.up);
    function decal(q,c,h){
      polygonFace(q.map(([x,y])=>head.wp([x,y,depth(x,y)+h])),c,'flat',null,view,batch);
    }
    function strip(n,c,h,edge){
      let prev;
      for(let j=0;j<=n;j++){
        const [x,y,w]=edge(j*2/n-1);
        const a=[x,y-w],b=[x,y+w];
        if(j)decal([prev[0],a,b,prev[1]],c,h);
        prev=[a,b];
      }
    }
    const iris=['#b06d44','#b4674f','#4c7198','#6f9591','#905b8e','#bd7042'][outfit%6];
    const accent=['#675265','#8b5769','#53485f','#8c5240','#5b4372','#795d60'][outfit%6];
    const glasses=!server&&!pony&&outfit%2===0,part=outfit%2?1:-1,bob=!server&&outfit===5;
    // The fringe and the hair at the nape follow the same surface.
    // The shorter cut rolls under each cap, the bob flares behind the ear.
    const height=server?.103:pony?.131:bob?.135:.121;
    function scalp(angle,y,lift=0){
      const x=Math.sin(angle),z=Math.cos(angle);
      const r=Math.sqrt(Math.max(.002,1-((y-.016)/height)**2));
      const sweep=bob?Math.max(0,-y)*.457:0;
      return [x*(.109*r+sweep+lift),y,-.013+z*(.13*r+sweep+lift)];
    }
    const count=18,steps=server?6:7,nape=server?.111:bob?.14:pony?.126:.119;
    const crown=Array.from({length:steps+2},(_,j)=>Array.from({length:count+1},(_,i)=>{
      const a=(2*i/count-1)*PI,z=Math.cos(a),t=Math.min(j/steps,1);
      const rear=Math.min(1,Math.max(0,(.75-z)/(bob?1.07:1.5)));
      const edge=.038-nape*rear*rear*(3-2*rear)+.0027*Math.sin(5*a+part);
      const y=.016+height*Math.sin(1.451*(1-t)+t*Math.asin((edge-.016)/height));
      const ridge=Math.cos(6*a+.6*t+part)*.0021*t;
      const p=scalp(a,y,j>steps?-.035:ridge-Math.max(0,t-.84)*rear*.054);
      p[0]+=part*(1-t)**2*.014;
      p[2]+=.012*rear*t**5;
      if(j>steps)p[1]+=.011+.007*rear;
      return p;
    }));
    sculpt(crown,hair,true,true);
    // A highlight runs down the curved ridge of a lock. The edges tuck
    // into the crown to keep the parting continuous in side views.
    function lock(start,end,tip,width,light=false){
      const tuft=[];
      for(let j=0;j<5;j++){
        const t=j/4,u=1-t,y=(server?.087:.115)*u+tip*t;
        const a=start+(end-start)*t*(.67+.33*t);
        const r=width*[.58,1,.83,.49,.005][j];
        const row=[],raise=[-.003,.009,.013,.008,-.005][j],drop=[.009,.017,.019,.011,.0005][j];
        for(const [v,h] of [[-1,1],[0,0],[1,1],[0,1.74],[-1,1]]){
          row.push(scalp(a+v*r,y+v*.004*u,raise-h*drop));
        }
        tuft.push(row);
      }
      sculpt(tuft,hair,true);
      if(light){
        const a=tuft[1][1],b=tuft[2][1];
        const point=(u,w)=>[a[0]+u*(b[0]-a[0])+w,a[1]+u*(b[1]-a[1]),a[2]+u*(b[2]-a[2])+.0021];
        head.face([point(.08,0),point(.59,.0057),point(1,0),point(.47,-.002)],accent);
        head.face([point(.38,-.005),point(.51,-.0031),point(.81,-.0041)],accent);
      }
    }
    if(outfit===4||bob){
      lock(part*.18,-part*.25,.018,.42,true);
      lock(-part*.34,-part*.715,.007,.393);
      lock(part*.28,part*.755,.006,.369,true);
      lock(part*.337,part*.197,.011,.205);
    }else{
      lock(part*.395,-part*.359,soft?.012:.018,.464,true);
      lock(part*.167,-part*.798,.009,.417);
      lock(part*.298,part*.889,soft?-.003:.005,.432,true);
      if(outfit===0)lock(part*.421,part*.101,.014,.209);
    }
    for(const s of sides){
      lock(s*.77,s*1.018,bob?-.095:pony?-.05:outfit===3?-.019:-.033,.263);
      if(bob&&s===1){
        for(const y of [.018,.029]){
          const pin=[[.789,y+.004],[1.176,y+.011],[1.176,y+.008],[.789,y]];
          head.face(pin.map(([a,h])=>scalp(a,h,.017-.033*(a-.789))),'#e7bc74');
        }
      }
      cloth(head,[
        [.093*s,.005,.004,.003,.005],[.094*s,-.004,.007,.011,.016],
        [.09*s,-.024,.012,.011,.014],[.086*s,-.039,.014,.005,.006]
      ],skin,false,PI,6);
      head.face([[.101*s,-.005,.017],[.104*s,-.009,.005],[.101*s,-.023,.009],
        [.097*s,-.028,.019],[.097*s,-.017,.025]],'#ce886f');
      head.face([[.102*s,-.01,.019],[.105*s,-.013,.011],[.103*s,-.021,.012],
        [.099*s,-.017,.021]],skin);
      const ec=.04*s,ey=-.014,wide=soft?.0206:.0197,slant=soft?.0018:.0014;
      const upper=t=>ey+slant*t+(soft?.0116:.0096)*Math.max(0,1-t*t)**.68;
      const lower=t=>ey+slant*t-(soft?.0096:.0083)*Math.max(0,1-t*t)**.73;
      const line='#2f1e29',look=server?.0001:eating?-.00325:-.00384;
      const white=[];
      for(let j=0;j<=6;j++){
        const t=j/3-1;
        white.push([ec+wide*t,lower(s*t)]);
      }
      for(let j=5;j>0;j--){
        const t=j/3-1;
        white.push([ec+wide*t,upper(s*t)]);
      }
      decal([[ec,ey],...white,white[0]],'#fff6ed',.00155);
      // Clip the layered iris to both lids. The highlight and iris follow
      // the gaze to the page or the tray without enlarging the eye opening.
      function disk(dx,dy,rx,ry,c,h,n=8){
        const dots=[];
        for(let j=0;j<n;j++){
          const a=j*2*PI/n,u=dx+rx*Math.cos(a),t=s*u/wide;
          const y=ey+look+dy+ry*Math.sin(a);
          dots.push([ec+u,Math.max(lower(t)+.0005,Math.min(upper(t),y))]);
        }
        decal(n>=10?[[ec+dx,ey+look+dy],...dots,dots[0]]:dots,c,h);
      }
      const irisX=-s*.0012+attention*(server?.0014:.0022);
      disk(irisX,0,.0118,.0125,line,.00235,12);
      disk(irisX,-.0012,.0099,.0076,iris,.00295,10);
      disk(irisX,.0019,.0056,.0065,'#231c29',.00365);
      disk(irisX-.004,.0046,.0033,.0033,'#fffcf0',.00432,6);
      disk(irisX+.004,-.0021,.0016,.00125,'#fce3b6',.00432,4);
      strip(6,line,.0039,t=>[ec+t*wide,upper(s*t)+.0008,.0004+.00178*(1-t*t)*(1+.39*s*t)]);
      strip(6,'#a5695f',.0023,t=>[ec+t*wide,lower(s*t),.00015+.0006*(1-t*t)]);
      strip(6,hair,.00185,t=>[ec+.024*t,.011+(soft?.004:.0028)*(1-t*t)+(soft?.0013:.0022)*t*s,
        .00025+(soft?.00139:.00208)*(1-t*t)*(1-.35*t*s)]);
      if(soft)decal([[ec+.009*s,upper(.51)],[ec+.024*s,ey+.008],[ec+wide*s,ey+.002]],line,.0038);
      if(server){
        // Close the hem against the cheek before the straps run to the ear.
        head.face([[.071*s,-.066,.026],[.048*s,-.073,.019],
          [.035*s,-.053,.003],[.055*s,-.048,.018]],'#bbd7d3');
        head.face([[.086*s,-.041,.034],[.099*s,-.001,.016],
          [.099*s,-.006,.016],[.086*s,-.045,.034]],'#d6e8e5');
        head.face([[.074*s,-.06,.029],[.096*s,-.028,.009],
          [.096*s,-.032,.009],[.068*s,-.064,.026]],'#c7dfd9');
      }else decal([[.004*s,-.054],[.009*s,-.0545],[.006*s,-.0556]],'#a96c56',.0016);
    }
    if(!server){
      const smile=(eating?.0038:.0022)+.0012*attention;
      strip(6,'#813f42',.0019,t=>[.017*t,-.068+.0008*t+smile*t*t,.00027+.00092*(1-t*t)]);
      strip(4,'#e9957c',.0017,t=>[.012*t,-.07+.0019*t*t,.0001+.0011*(1-t*t)]);
    }
    for(const s of sides) {
      const footX=s*(server?.119:.114),footZ=server?.041*s:.319+.019*s;
      const leg=server?[
        [s*.078,.956,0,.062,.071],[s*.083,.835,.004,.085,.099],
        [s*.098,.657,.023,.074,.077],[s*.108,.504,.042,.06,.066],
        [s*.113,.347,.012,.068,.072]
      ]:[
        [s*.078,.54,-.039,.067,.063],[s*.084,.544,.054,.085,.076],
        [s*.094,.533,.204,.079,.073],[s*.102,.517,.305,.067,.064],
        [s*.107,.491,.343,.061,.062],[s*.11,.449,.355,.06,.06],
        [s*.112,.319,.347,.063,.067]
      ];
      leg.push([footX,.159,footZ,.052,.055],[footX,.119,footZ,.055,.058],[footX,.102,footZ,.049,.052]);
      cloth(f,leg,pants,true,PI,6);
      const shoe=server?'#343d44':outfit%2?'#f2e6d4':'#62758a';
      cloth(f.frame(footX,footZ,.082*s),[
        [0,.115,0,.044,.047],[0,.095,.005,.054,.07],
        [0,.065,.045,.059,.117],[0,.046,.05,.062,.129],
        [0,.027,.05,.061,.128,'#ded8c2'],[0,.006,.05,.059,.124]
      ],shoe,false,PI,6);
    }
    if(server) {
      for(const s of sides){
        ribbon(s,[[.039,.489,.055,.487],[.049,.466,.069,.463],[.054,.449,.078,.444],
          [.063,.41,.085],[.065,.35,.089]],green,.006);
      }
      cloth(torso,[
        [0,.355,.124,.116,.047],[0,.317,.118,.123,.055],
        [0,.2,.061,.163,.078],[0,.149,.042,.176,.091],
        [0,.033,.03,.201,.135],[0,-.169,.024,.208,.133]
      ],green,false,1.22,6);
      torso.face([[-.044,.298,.178],[-.021,.298,.178],[-.021,.271,.178],[-.044,.271,.178]],green,'flat',batch);
      for(const y of [.291,.28])torso.face([[-.012,y,.178],[.042,y,.178],[.042,y-.004,.178],[-.012,y-.004,.178]],green,'flat',batch);
      cloth(head,[
        [0,.173,-.021,.039,.047],[0,.169,-.017,.075,.08],
        [0,.153,-.01,.106,.113],[0,.123,-.006,.121,.129],[0,.105,-.002,.114,.12,'#d6e5db'],
        [0,.099,-.002,.114,.12,'#f8f1db'],[0,.082,-.002,.114,.12,'#90b9aa'],
        [0,.078,-.002,.112,.117]
      ],'#fffdf0',false,PI,12);
      cloth(head,[
        [0,-.05,.033,.087,.073,'#b5d6d4',.018,.004],
        [0,-.056,.032,.089,.078,null,.017,.004],
        [0,-.056,.028,.085,.084,null,.002,.004],
        [0,-.052,.029,.081,.082,'#c2dada',-.014,.003],
        [0,-.052,.03,.078,.078,null,-.018,.002],
        [0,-.047,.025,.071,.081,null,-.038,.002],
        [0,-.042,.02,.056,.073,'#a7c4c4',-.056],
        [0,-.046,.018,.048,.065,null,-.054],
        [0,-.025,.015,.027,.043,null,-.068]
      ],'#d6e8e5',false,1.556);
    } else if(pony) {
      const high=outfit===4;
      cloth(head,[
        [0,high?.088:.055,high?-.134:-.143,.012,.012],
        [0,high?.06:.022,high?-.155:-.152,.04,.032],
        [0,high?.008:-.03,high?-.174:-.163,.045,.044],
        [.008,-.077,high?-.178:-.157,.043,.038],
        [.018,-.131,high?-.17:-.151,.033,.027],
        [.026,high?-.154:-.166,high?-.164:-.153,.021,.017],
        [.035,high?-.179:-.195,high?-.169:-.165,.002,.004]
      ],hair);
    } else if(glasses) {
      const frame=outfit===2?'#283541':'#583530';
      const profile=t=>outfit===2?Math.sign(t)*Math.abs(t)**.73:t;
      const pt=(a,r)=>[.031*r*profile(Math.cos(a)),.02*r*profile(Math.sin(a)),0];
      for(const s of sides){
        const q=head.frame(.04*s,.096,.347*s,-.012);
        for(let i=0;i<12;i++){
          const a=i*PI/6,b=(i+1)*PI/6;
          q.face([pt(a,.919),pt(a,1),pt(b,1),pt(b,.919)],frame);
        }
        head.face([[s*.089,-.006,.006],[s*.068,-.01,.085],
          [s*.068,-.013,.085],[s*.089,-.009,.006]],frame);
      }
      head.face([[-.012,-.008,.106],[.012,-.008,.106],[.012,-.01,.106],
        [-.012,-.01,.106]],frame);
    }
  }
  // Keep a single local-space copy of each pose. Coordinates are within
  // one metre of the waist, so signed shorts resolve less than 0.04 mm.
  function readerShape(id,outfit,task,key,sleeves){
    const shapes=reader.shapes??=new Map();
    const saved=shapes.get(key);
    if(saved)return saved;
    const q=reader.work??=new CampusFaces(0);
    q.count=q.indexCount=0;
    reader({id},0,0,0,outfit,task,0,q,sleeves);
    compactStaticFaces(q);
    const p=new Int16Array(q.count*3),n=new Int8Array(p.length);
    for(let i=0;i<p.length;i++){
      const v=q.p[i]-(i%3===1?.88:0);
      if(Math.abs(v)>1)throw new RangeError('室内人物局部坐标超出范围');
      p[i]=Math.round(v*32767);
      n[i]=Math.round(q.n[i]*127/32767);
    }
    const bounds=new T.Box3().setFromArray(q.p.subarray(0,p.length)).expandByScalar(.002);
    const shape={p,n,bounds,c:q.c.slice(0,4*q.count),idx:q.idx.slice(0,q.indexCount),count:q.count};
    shapes.set(key,shape);
    return shape;
  }

  // Only the current interior is attached. Its opaque character mesh and
  // buffers can be shared across all the lecture halls and dining rooms.
  function readerStage(){
    let vertices=0,indices=0;
    for(const room of rooms.values())if(room.readers){
      let v=0,i=0;
      for(const part of room.readers)for(const q of part.pieces){v+=q.count;i+=q.idx.length}
      vertices=Math.max(vertices,v);indices=Math.max(indices,i);
    }
    const g=new T.BufferGeometry();
    function attribute(Type,count,n,normalized=false){
      return new T.BufferAttribute(new Type(count*n),n,normalized).setUsage(T.DynamicDrawUsage);
    }
    const pos=attribute(Float32Array,vertices,3),norm=attribute(Int8Array,vertices,3,true);
    const finish=attribute(Uint8Array,vertices,4,true);
    g.setAttribute('position',pos);
    g.setAttribute('normal',norm);
    g.setAttribute('finish',finish);
    g.setIndex(attribute(vertices<65535?Uint16Array:Uint32Array,indices,1));
    const envelope=new T.Box3();
    g.boundingSphere=new T.Sphere();
    const mesh=new T.Mesh(g,solidMat);
    mesh.name='室内人物';
    mesh.matrixAutoUpdate=false;
    let parts,dirty=true;
    const proj=new T.Matrix4(),prev=new T.Matrix4(),frustum=new T.Frustum();
    // Use the camera of this draw. Moving the camera does not require
    // any uploads unless an actor crosses a frustum plane.
    mesh.onBeforeRender=(_,scene,camera)=>{
      proj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld);
      if(!dirty&&proj.equals(prev))return;
      prev.copy(proj);
      frustum.setFromProjectionMatrix(proj);
      // A turn often only adds a reader at the far end of the batch.
      // Keep any ranges still at their old offsets, including a suffix
      // after two equally sized students exchange visibility.
      let n=0,start=Infinity,end=0;
      const dest=g.index.array;
      for(const part of parts){
        if(!frustum.intersectsBox(part.bounds)){part.offset=-1;continue}
        if(part.offset===n){n+=part.indices;continue}
        part.offset=n;
        start=Math.min(start,n);
        let first=part.first;
        for(const q of part.pieces){
          for(let i=0;i<q.idx.length;i++)dest[n++]=q.idx[i]+first;
          first+=q.count;
        }
        part.indices=n-part.offset;
        end=n;
      }
      g.setDrawRange(0,n);
      if(end){
        const pending=g.index.updateRanges[0];
        if(pending){
          start=Math.min(start,pending.start);
          end=Math.max(end,pending.start+pending.count);
        }
        g.index.clearUpdateRanges();
        g.index.addUpdateRange(start,end-start);
        g.index.needsUpdate=true;
      }
      dirty=false;
    };
    return room=>{
      if(mesh.parent===room.root)return;
      parts=room.readers;
      envelope.makeEmpty();
      const p=pos.array,n=norm.array;
      let first=0;
      for(const part of parts){
        const {x,y,z,yaw}=part,s=Math.sin(yaw),c=Math.cos(yaw);
        const ax=c/32767,az=s/32767,straight=yaw===0||yaw===PI;
        envelope.union(part.bounds);
        part.first=first;part.offset=-1;
        for(const q of part.pieces){
          for(let j=0;j<q.p.length;j+=3){
            const k=first*3+j;
            p[k]=x+ax*q.p[j]+az*q.p[j+2];
            p[k+1]=y+.88+q.p[j+1]/32767;
            p[k+2]=z+ax*q.p[j+2]-az*q.p[j];
            n[k+1]=q.n[j+1];
            if(straight){
              n[k]=c*q.n[j];
              n[k+2]=c*q.n[j+2];
            }else{
              n[k]=Math.max(-127,Math.min(127,Math.round(c*q.n[j]+s*q.n[j+2])));
              n[k+2]=Math.max(-127,Math.min(127,Math.round(c*q.n[j+2]-s*q.n[j])));
            }
          }
          finish.array.set(q.c,first*4);
          first+=q.count;
        }
      }
      envelope.getBoundingSphere(g.boundingSphere);
      for(const a of [pos,norm,finish]){
        a.clearUpdateRanges();
        a.addUpdateRange(0,first*a.itemSize);
        a.needsUpdate=true;
      }
      dirty=true;
      room.root.add(mesh);
    };
  }
  let mist;
  function steamMaterial(){
    const tex=paper(48,48),grad=tex.createRadialGradient(24,24,1,24,24,23);
    grad.addColorStop(0,'#ffffff55');grad.addColorStop(.55,'#e9f1f51f');grad.addColorStop(1,'#ffffff00');
    rect(tex,0,0,48,48,grad);
    return new T.PointsMaterial({map:new T.CanvasTexture(tex.canvas),size:.134,opacity:.64,
      transparent:true,depthWrite:false,sizeAttenuation:true,toneMapped:false});
  }
  function steam(R,spots) {
    const position=new T.Float32BufferAttribute(new Float32Array(spots.length*27),3);
    position.setUsage(T.DynamicDrawUsage);
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',position);
    const vapour=new T.Points(geometry,mist??=steamMaterial());vapour.frustumCulled=false;
    R.root.add(vapour);
    let sample=-1;
    R.tick(t=>{
      const step=Math.floor(t*(compactRooms?20:30));
      if(step===sample)return;
      sample=step;
      for(let i=0;i<spots.length;i++){
        const [x,y,z]=spots[i];
        for(let j=0;j<9;j++){
          const f=(t*.482+i*.37+j/9)%1;
          position.setXYZ(9*i+j,x+Math.sin(j*3+t*.65+i)*(.027+f*.066),
            y+f*.326,z+Math.cos(2*j+t+i)*.04);
        }
      }
      position.needsUpdate=true;
    });
  }
  let mealArt;
  function menuBoard(){return mealArt??=illustrated(illustrateMenu);}
  function illustrateMenu(){
    const c=paper(1024,512);
    const names=['面食','热菜','小炒','粥品'];
    for(let i=0;i<4;i++) {
      const x=i*256;
      rect(c,x,0,256,512,i%2?'#f7e4bf':'#e4cfaa');
      rect(c,x,0,256,65,i%2?'#184c4c':'#a14731');
      text(c,names[i],x+128,34,35,ivory);
      for(let k=0;k<3;k++) {
        const X=x+128,Y=142+k*139;
        c.save();c.translate(X,Y);c.scale(1,.68);
        dot(c,4,9,95,'#b39774');dot(c,0,0,95,'#fefced');dot(c,0,0,81,'#ccd4bc');
        dot(c,0,0,75,['#d4ab6d','#b8713d','#be8038','#ffebc0'][i]);
        for(let j=0;j<55;j++){
          const a=random()*TAU,r=63*Math.sqrt(random());
          dot(c,Math.sin(a)*r,Math.cos(a)*r,4+random()*9,
            pick(i===0?['#ffe698','#ffc770','#8e5031','#fbf2be']:['#638844','#933820','#eaac58','#f5cf93','#db6429']));
        }
        for(let j=0;j<8;j++)dot(c,random()*82-41,random()*75-44,6,'#6c9931');
        c.restore();
      }
    }
    return c;
  }
  // Common food illustrations. Use the canteens' six existing palettes.
  const trayColours=[
    ['#803615','#d28731','#bf4a1c','#e4aa42','#7d9233'],
    ['#853719','#bd4123','#e4b947','#eed882','#8e9e33'],
    ['#304a24','#618034','#6b982e','#a3ac3c','#d8d093'],
    ['#b58556','#f1ddad','#f9ecd0','#eccea1','#e7c094'],
    ['#7e3018','#9c4929','#c46532','#aa4830','#df9a47'],
    ['#7f522b','#b07a3c','#7d963c','#c8943e','#d5a471']
  ];
  const counterArt=daylightMaterial(illustrated(()=>{
    const c=paper(768,416);
    for(let i=0;i<6;i++){
      const x=128*i,paint=trayColours[i];
      c.save();c.translate(x,0);
      rect(c,0,0,128,160,gradient(c,0,0,42,160,'#f5f7f4','#aebdc1','#e6ece9','#78888d'));
      rect(c,4,4,120,152,'#4d5b59');
      rect(c,6,7,116,149,paint[0]);
      for(let k=0;k<(i===3?12:118);k++){
        c.save();
        const bun=i===3;
        c.translate(bun?26+k%3*38:16+random()*96,bun?27+Math.floor(k/3)*36:18+random()*126);
        c.rotate(random()*PI);
        c.scale(1,bun?.87:i===2?.367:.71);
        const size=bun?17:4+random()*8;
        dot(c,-1,2,size+1.5,'#38140765');
        dot(c,0,0,size,paint[1+Math.floor(random()*4)]);
        dot(c,-size*.26,-size*.23,size*.61,'#ffe6944a');
        if(bun)for(let j=0;j<7;j++){
          c.rotate(TAU/7);
          line(c,[[0,0],[3,5],[-1,11]],'#a66b334c',1.6);
        }
        line(c,[[0,-size*.7],[size*.44,-size*.59]],'#fff3c68b',1.6);
        c.restore();
      }
      rect(c,6,5,116,29,gradient(c,0,5,0,34,'#4d301f91','#48211c00'));
      rect(c,1,153,126,3,'#d6dfdc');rect(c,1,157,126,2,'#586664');
      c.restore();
    }
    for(let i=0;i<2;i++){
      const top=160+i*128,tint=i?'#dfa455':'#c58045';
      rect(c,0,top,768,128,tint);
      for(let j=0;j<720;j++){
        const x=random()*768,y=top+random()*127;
        rect(c,x,y,random()*295,.46+random(),pick(['#fed9923d','#6137111b','#6b33111a']));
      }
      for(let j=1;j<5;j++)rect(c,0,top+j*25.6,768,1,'#57270f3d');
      rect(c,0,top,768,3,'#ffe5ae89');
      rect(c,0,top+125,768,2,'#743c274d');
      c.save();c.translate(384,top+64);c.scale(1,.5);
      const g=c.createRadialGradient(0,0,11,0,0,63);
      g.addColorStop(0,'#28190d80');g.addColorStop(1,'#3b281200');
      rect(c,-64,-64,128,128,g);c.restore();
    }
    return c;
  }),'desk');
  function foodSurface(R,x,y,z,w,d,dish){
    const sx=dish>=0?dish/6:0,ex=dish>=0?sx+1/6:1;
    const top=dish>=0?0:R.id==='five'?288:160,bt=top+(dish>=0?160:128);
    R.planes.quad(counterArt,[[x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2]],
      sx+.002,1-(bt-1)/416,ex-.002,1-(top+1)/416);
  }
  const shield=new T.MeshBasicMaterial({color:'#c7e0ec',transparent:true,opacity:.103,
    side:T.DoubleSide,depthWrite:false});
  shield.forceSinglePass=true;
  function counterShield(R,p,x,z,span,y,depth){
    const front=depth+.287,low=y-.189;
    R.planes.quad(shield,[[x-span,y,z+depth],[x+span,y,z+depth],[x+span,low,z+front],[x-span,low,z+front]]);
    p.box(0,low,front,2*span,.012,.012,'#a3c0bd',0,'metal');
    for(const s of sides)p.beam([s*span,y,depth],[s*span,low,front],.019,.023,steel);
  }
  // Table coordinates are local to the room. Turn both dishes with their
  // diner, including the backwards row of seats in Fifth Hall.
  function meal(R,x,z,top,seat=1){
    (R.meals??=[]).push(new T.Matrix4().makeRotationY(seat<0?PI:0).setPosition(x,top,z));
  }
  // Keep the rice grains, scallions and shadows in one small painting.
  // No extra transparent pass, one atlas for every occupied dining hall.
  // Position, half-width, half-length, rotation and ingredient. Both
  // levels sample the same painting at every point on the dish.
  const toppings=[
    [-58,-59,26,19,.5,0],[-14,-56,16,23,-.33,1],[25,-66,18,12,.26,3],[67,-42,27,18,.62,2],
    [-79,-16,25,16,-.69,1],[-28,-12,29,19,.83,0],[17,-22,17,15,.4,2],[54,3,25,20,-.27,0],
    [-67,21,19,13,.41,3],[8,24,29,16,-.91,1],[-36,48,20,21,.52,2],[46,53,21,16,.23,3],[-5,76,16,13,.31,0]
  ];
  function paintMeals(){
    const c=paper(1024,512);
    let state=223;
    const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
    rect(c,0,0,1024,512,'#ffffff');
    // One millimetre per pixel on the tray floor. Shade the actual contact
    // rings so the bowls don't appear to hover when seen from above.
    rect(c,0,0,564,392,gradient(c,0,0,441,364,'#71978b','#a9bca6','#638983'));
    for(let i=0;i<4500;i++)
      rect(c,rand()*564,rand()*392,1.2,1.2,rand()>.4?'#e8f5e51a':'#11374618');
    for(const [x,y,r] of [[194,174,139],[421,182,89]]){
      const shade=c.createRadialGradient(x,y,r*.2,x+9,y+6,r);
      shade.addColorStop(0,'#132c31cf');shade.addColorStop(.52,'#1b33368a');
      shade.addColorStop(.79,'#17353642');shade.addColorStop(1,'#17343600');
      dot(c,x+9,y+6,r,shade);
    }
    // The spoon rests on its foot and on the end of the handle.
    c.save();c.translate(234,339);c.scale(1.44,1);
    const shade=c.createRadialGradient(0,0,3,0,0,27);
    shade.addColorStop(0,'#162d36a6');shade.addColorStop(1,'#182d3700');
    dot(c,0,0,27,shade);c.restore();
    c.save();c.lineWidth=13;c.lineCap='round';c.strokeStyle='#122a3438';
    c.beginPath();c.moveTo(265,340);c.lineTo(372,338);c.stroke();
    c.restore();
    // A border and a hand-painted spray on the white porcelain.
    rect(c,582,346,440,142,gradient(c,582,346,582,488,'#fefbe9','#f2f3e8','#cbd8d3'));
    for(const y of [350,357,474])rect(c,582,y,440,y===357?2:4,'#315c71');
    for(let j=0;j<8;j++){
      const x=609+j*55;
      for(const s of sides){
        c.beginPath();c.moveTo(x-1*s,452);c.quadraticCurveTo(x+s*22,441,x+s*21,396);
        c.quadraticCurveTo(x+s*2,410,x-1*s,452);
        c.fillStyle='#4c8692';c.fill();
      }
      c.beginPath();c.moveTo(x,435);c.quadraticCurveTo(x-16,403,x,376);
      c.quadraticCurveTo(x+16,403,x,435);c.fillStyle='#215572';c.fill();
      dot(c,x,446,4,'#d19a4a');
    }
    // Braised vegetables with scallions. Paint onto a gently domed
    // surface. The larger pieces lift the silhouette at grazing angles.
    const broth=c.createRadialGradient(687,124,14,722,155,146);
    broth.addColorStop(0,'#dc9146');broth.addColorStop(.74,'#b54a1a');broth.addColorStop(1,'#7e3117');
    dot(c,722,155,148,broth);
    const sauce=['#ce6021','#da9e38','#83b943','#cc3d21','#a54720','#51782e'];
    function morsel(x,y,w,h,a,index,raised){
      c.save();c.translate(x,y);c.rotate(a);c.scale(w,h);
      const color=sauce[index];
      if(raised){
        const shade=c.createRadialGradient(.12,.16,.49,.12,.16,1.44);
        shade.addColorStop(0,'#50200ed0');shade.addColorStop(.67,'#76301898');shade.addColorStop(1,'#63230b00');
        dot(c,.12,.16,1.44,shade);
      }
      c.beginPath();c.moveTo(-.87,-.46);
      c.bezierCurveTo(-.68,-.85,-.22,-.72,.14,-.98);
      c.bezierCurveTo(.75,-.98,.79,-.65,.93,-.16);
      c.bezierCurveTo(1.18,.29,.7,.99,.2,.92);
      c.bezierCurveTo(-.26,.86,-1.19,.6,-.87,-.46);c.closePath();
      c.fillStyle=gradient(c,-.37,-1,.68,.89,index===2?'#c7e147':'#ffce74',color,index===2?'#275720':'#8b3012');
      c.fill();
      c.lineWidth=.085;c.strokeStyle='#7d2b1545';c.stroke();
      if(raised){
        c.beginPath();c.moveTo(-.65,-.21);c.quadraticCurveTo(-.69,-.59,.18,-.66);
        c.strokeStyle='#ffebb298';c.stroke();
        for(let j=0;j<11;j++)dot(c,rand()*1.39-.73,rand()*1.15-.575,.057,rand()>.39?'#6326054e':'#ffebc2ae');
      }
      c.restore();
    }
    for(let i=0;i<275;i++){
      const r=Math.sqrt(rand())*133,t=TAU*rand(),w=rand()*12+5;
      morsel(722+r*Math.cos(t),155+r*Math.sin(t),w,w*(.4+.64*rand()),TAU*rand(),Math.floor(rand()*6),false);
    }
    const scale=138/122;
    for(const [x,z,w,d,a,k] of toppings)morsel(722+scale*x,155+scale*z,scale*w,scale*d,a,k,true);
    for(let i=0;i<139;i++){
      const r=Math.sqrt(rand())*131,t=TAU*rand(),x=722+r*Math.cos(t),y=155+r*Math.sin(t);
      if(i%3===0){
        dot(c,x,y,4.8,'#375121');dot(c,x,y-1,4.2,'#a7cb51');dot(c,x,y,2.2,'#385516');
      }else{
        c.save();c.translate(x,y);c.rotate(rand()*TAU);
        c.fillStyle=i%3===1?'#ffeead':'#8ea43c';
        c.beginPath();c.ellipse(0,0,3.1,1.36,0,0,TAU);c.fill();c.restore();
      }
    }
    dot(c,941,105,79,'#ecddb7');
    for(let i=0;i<1600;i++){
      const r=Math.sqrt(rand())*75,t=rand()*TAU,x=941+r*Math.cos(t),y=105+r*Math.sin(t);
      c.save();c.translate(x,y);c.rotate(rand()*PI);
      c.fillStyle=i%3?'#fffbe6':'#eedebc';
      c.beginPath();c.ellipse(0,0,3.97,1.54,0,0,TAU);c.fill();c.restore();
    }
    return c;
  }
  // Profiles in millimetres. Share rings between adjacent bands and
  // close the lone fan at each pole without zero-area triangles.
  function diningGeometry(textured=false){
    const xyz=[],uv=[],tint=[],ix=[],seams=[];
    const colour=new T.Color(),tau=2*PI;
    function point(x,y,z,c,u=58+.153*x,v=451+y*.187+z*.115){
      const k=xyz.length/3;
      xyz.push(x*.001,y*.001,z*.001);
      // Keep a real gradient even on the white swatch. Some drivers
      // return speckled texels for zero-length anisotropic derivatives.
      if(textured)uv.push(Math.round(u*65535/1024),Math.round((1-v/512)*65535));
      colour.set(c);
      tint.push(Math.round(255*colour.r),Math.round(255*colour.g),Math.round(255*colour.b));
      return k;
    }
    function link(a,b){
      if(a)for(let i=1;i<b.length;i++)ix.push(a[i-1],a[i],b[i-1],a[i],b[i],b[i-1]);
      return b;
    }
    function lid(a,k){
      for(let i=1;i<a.length;i++)ix.push(a[i-1],a[i],k);
    }
    // Join the lighting normals on both sides of the porcelain's UV seam.
    function circle(n,fn){
      const a=[];
      for(let i=0;i<=n;i++){
        const t=i===n?0:i*tau/n;
        a.push(fn(Math.sin(t),Math.cos(t),i/n));
      }
      seams.push([a[0],a[n]]);
      return a;
    }
    function rounded(w,d,y,c,r,steps,z=0,bend=0){
      const ring=[];
      for(let j=0;j<4;j++)for(let i=0;i<=steps;i++){
        const a=(j+i/steps)*PI/2,x=(j<2?w-r:r-w)+r*Math.sin(a);
        const v=(j===0||j===3?d-r:r-d)+r*Math.cos(a);
        ring.push(point(x,y,z+v-bend*(x/w)**2,c));
        // Opposing samples share an abscissa. The cap spans the short
        // depth of the rail instead of cutting through its curved front.
        if(bend&&i===steps&&j%2){
          const count=steps===1?2:6;
          for(let k=1;k<count;k++){
            const u=x*(1-2*k/count);
            ring.push(point(u,y,z+v-bend*(u/w)**2,c));
          }
        }
      }
      ring.push(ring[0]);
      return ring;
    }
    function geometry(){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      if(textured)g.setAttribute('uv',new T.Uint16BufferAttribute(uv,2,true));
      g.setAttribute('color',new T.Uint8BufferAttribute(tint,3,true));
      g.setIndex(ix);g.computeVertexNormals();
      const n=g.attributes.normal,v=new T.Vector3(),u=v.clone();
      for(const [a,b] of seams){
        v.fromBufferAttribute(n,a).add(u.fromBufferAttribute(n,b)).normalize();
        n.setXYZ(a,v.x,v.y,v.z);n.setXYZ(b,v.x,v.y,v.z);
      }
      g.setAttribute('normal',new T.Int8BufferAttribute(n.array.map(s=>Math.round(s*127)),3,true));
      return g;
    }
    return {xyz,point,circle,rounded,link,lid,geometry};
  }
  function placeSetting(close){
    const {xyz,point,circle,rounded,link,lid,geometry}=diningGeometry(true);
    function tray(){
      const steps=close?4:1;
      let prev;
      for(const [w,d,y,c] of close?
        [[259,173,.3,'#30433f'],[269,184,6,'#547871'],[275,189,21,'#638580'],
         [273,187,24,'#d8e5d8'],[268,182,24,'#adc8b8'],[262,176,13,'#608a80']]:
        [[265,180,.3,'#425f57'],[274,188,20,'#94b5a8']]){
        prev=link(prev,rounded(w,d,y,c,23,steps));
      }
      const top=prev.map(k=>{
        const x=xyz[k*3]*1000,z=xyz[k*3+2]*1000;
        return point(x,xyz[k*3+1]*1000,z,0xffffff,282+x,196+z);
      });
      lid(top,point(0,close?13:20,0,0xffffff,282,196));
    }
    function bowl(rice){
      const n=close?(rice?20:28):8,x=rice?139:-88,z=rice?-14:-22;
      const white=0xffffff,cream='#e2e2d6',rim='#2d6275';
      const wall=rice?
        [[37,13,'#705d4c'],[38,18,cream],[53,28,white,1],[69,47,white,.62],
         [78,69,white,.34],[82,95,white,0],[84,98,rim],[83,101,white],[78,101,cream],[76,94,'#c2bca4']]:
        [[54,13,'#685b48'],[55,19,cream],[71,28,white,1],[98,48,white,.7],
         [119,78,white,.39],[128,110,white,0],[132,114,rim],[131,118,white],[126,118,cream],[122,106,'#ad7954']];
      const profile=close?wall:rice?[[46,20,'#898473'],[77,56,white,1],[82,96,white,0]]:
        [[66,20,'#767461'],[112,68,white,1],[130,113,white,0]];
      let prev,painted=false;
      for(const [r,y,c,v] of profile){
        const ring=circle(n,(u,w,t)=>v!=null?
          point(x+r*u,y,z+r*w,c,582+440*t,346+142*v):point(x+r*u,y,z+r*w,c));
        if((v!=null)!==painted){
          const edge=painted?prev:ring;
          const plain=edge.map(k=>point(xyz[k*3]*1000,xyz[k*3+1]*1000,xyz[k*3+2]*1000,white));
          if(painted)prev=plain;
          else if(prev){link(prev,plain);prev=null;}
          painted=!painted;
        }
        prev=link(prev,ring);
      }
      const s=rice?941:722,v=rice?105:155,r=rice?73:138;
      const surface=rice?(close?[[76,94,1],[69,111,.89],[47,124,.61]]:[[82,96,1],[56,120,.61]]):
        (close?[[122,106,1],[113,110,.93],[81,114,.64]]:[[130,113,1]]);
      prev=null;
      for(const [radius,y,q] of surface){
        const ring=circle(n,(u,w)=>point(x+u*radius,y,z+w*radius,q===1?'#d9ba99':white,s+u*r*q,v+w*r*q));
        prev=link(prev,ring);
      }
      lid(prev,point(x,rice?131:116,z,white,s,v));
    }
    function spoon(){
      // One sweep through a hollow spoon and a gently arched handle.
      // x, half-width, underside, depth of well, glaze
      let prev;
      for(const [x,w,y,h,c] of [[-87,5,28,0],[-82,15,22,5],[-66,22.5,15,12],
        [-49,23,13.2,14],[-34,19,16,11],[-19,9,26,1],[-10,7,29,0],
        [57,7.5,16,0],[84,10,13.2,0,'#356579'],[91,6,14,0]]){
        const ring=[];
        for(const [v,r,a,t] of [[1,1,2], [.74,.43,0], [0,0,0,'#ced4d2'],
          [-.74,.43,0],[-1,1,2],[-.85,1,4],[-.53,.43,4,'#c8d7d4'],
          [0,0,4,'#d7e4de'],[.53,.43,4,'#c8d7d4'],[.85,1,4]]){
          ring.push(point(x,y+r*h+a,141+v*w,c||t||0xffffff));
        }
        ring.push(ring[0]);
        if(!prev)lid(ring.slice().reverse(),point(x-1.7,y+2,141,0xffffff));
        prev=link(prev,ring);
      }
      lid(prev,point(92.5,16,141,0xffffff));
    }
    tray();bowl(false);bowl(true);
    if(close){
      spoon();
      for(const [x,z,w,d,a,k] of toppings){
        const h=116-8*Math.hypot(x,z)/120;
        const ca=Math.cos(a),sa=Math.sin(a);
        function sample(u,v,y,color){
          const dx=x+u*w*ca-v*d*sa,dz=z+u*w*sa+v*d*ca;
          return point(dx-88,y,dz-22,color,722+dx*138/122,155+dz*138/122);
        }
        const foot=circle(7,(u,v)=>sample(.915*u,.885*v,h-6,'#c6a17f'));
        const rim=circle(7,(u,v)=>sample(.74*u,.71*v,h+6+1.56*u+k,0xffffff));
        link(foot,rim);lid(rim,sample(0,0,h+10+k,0xffffff));
      }
    }
    return geometry();
  }
  // Three families of dining chairs. Keep the seat heights, foot positions
  // and clearances in the existing dining plans. The back bows away from
  // the spine, while its two ends still meet the posts.
  function diningSeat(style,close){
    const {point,circle,rounded,link,lid,geometry}=diningGeometry();
    const padded=style==='canteen',tall=style==='seven',west=style==='west';
    const seat=padded?517:tall?479:west?486:470;
    const height=padded?973:tall?985:west?918:824;
    const width=padded?267:tall?220:west?217:210;
    const depth=padded?236:tall?221:west?216:207;
    const post=padded?233:tall?182:west?181:176;
    const front=padded?-220:west?-181:-165,rear=padded?238:west?193:175;
    const back=padded?277:tall?234:west?223:181;
    const band=padded?'#ab7246':tall?'#954d39':0xffffff;
    const frame=padded?'#955a37':tall?'#687477':west?'#75878a':'#929393';
    const base=padded?'#55351e':tall?'#552f27':'#54555a';
    const cap=padded?'#a77c52':tall?'#c4ba97':'#e3dcc1';
    const pad=padded?'#4d6548':band;
    const bend=padded?34:tall?21:west?24:19;
    const w=width+(west?11:4);
    // Each solid has a closed underside. Stack the rings so that the seam
    // follows the cushion rather than crossing the front face.
    function panel(profile,r=28,arc=0){
      const steps=close?3:1;
      function end(ring,up){
        const n=ring.length-1,a=[],b=[];
        for(let i=0;i<n/2;i++){
          a.push(ring[steps+1+i]);b.push(ring[(steps+n-i)%n]);
        }
        if(up)link(a,b);
        else link(b,a);
      }
      let prev;
      for(const [y,w,d,c,z=0] of profile){
        const ring=rounded(w,d,y,c,r,steps,z,arc);
        if(!prev)end(ring,false);
        prev=link(prev,ring);
      }
      end(prev,true);
    }
    const bottom=padded?395:seat-60;
    panel(close?[
      [bottom,width-11,depth-11,base],[bottom+7,width,depth,frame],
      [seat-(padded?52:21),width,depth,band],[seat-(padded?45:15),width-3,depth-3,band],
      [seat-(padded?43:13),width-11,depth-11,padded?'#28372f':base],
      [seat-(padded?33:10),width-9,depth-9,pad],[seat-4,width-16,depth-16,pad],
      [seat,width-27,depth-27,pad]
    ]:[[bottom,width-5,depth-5,frame],[seat,width-11,depth-11,pad]],padded?39:33);
    const low=padded?725:tall?536:west?728:height-154;
    // At each post, the curve is in contact with the steel/wood below.
    const z=back+bend*(post/w)**2;
    panel(close?[
      [low,w-12,18,base,z-17],[low+8,w,23,band,z-16],
      [height-22,w,24,band,z],[height-16,w,25,base,z+1],
      [height-11,w,25,band,z+1],[height-5,w-1,24,band,z+2],
      [height,w-8,17,band,z+2]
    ]:[[low,w-8,22,band,z-17],[height,w-5,23,band,z+1]],14,bend);
    if(close&&west)panel([[640,218,19,base,z-27],[676,218,21,frame,z-26]],12,bend);
    for(const s of sides){
      for(const up of [false,true]){
        const x=up&&west?209:padded&&!up?237:post;
        const anchor=up?rear:front,end=up?height-64:bottom+17;
        const r=padded?23:west?19:15,finish=up?back-4:front+17;
        let prev;
        const path=close?[[0,r-2,'#2b2f2b'],[19,r+1,base],[28,r,cap],
          [34,r,frame],[bottom-23,r*.93,frame],[bottom,r,base]]:
          [[0,r-1,base]];
        if(up&&close)path.push([seat,r,frame],[low+15,r,frame]);
        path.push([end,r,frame]);
        for(const [y,size,c] of path){
          const t=y/end,cx=s*(x+(post-x)*t),cz=anchor+(finish-anchor)*t;
          const ring=circle(close?6:4,(u,v)=>point(cx+size*u,y,cz+size*v,c));
          prev=link(prev,ring);
        }
      }
      if(close){
        // Warm flush fasteners let the window light catch the join.
        const x=s*(post-3),y=height-58,cz=z-bend*(x/w)**2-2;
        const rim=circle(7,(u,v)=>point(x+10*u,y+10*v,cz+22,base));
        const pin=circle(7,(u,v)=>point(x+8*u,y+8*v,cz+26,cap));
        link(pin,rim);lid(pin.slice().reverse(),point(x,y,cz+27,cap));
      }
    }
    return geometry();
  }
  const cafeModels=new Map();
  let dishes,chairFinish;
  function installDining(R){
    const track=visibleFurniture(R,[1.24,1.68,2.21]);
    function install(items,models,finish,label,y,r,colours){
      const meshes=models.map((geo,i)=>{
        const m=furnitureGroup(R,geo,finish,items);
        m.name='食堂 · '+label+(i?'近景':'远景');
        return m;
      });
      track(items,meshes,y,r,colours);
    }
    if(R.meals){
      if(!dishes){
        const surface=polished('#ffffff','#76654d',47,.059);
        surface.vertexColors=true;
        artwork.set(surface,()=>{surface.map=texture(paintMeals());});
        dishes={surface,models:[placeSetting(false),placeSetting(true)]};
      }
      install(R.meals,dishes.models,dishes.surface,'餐盘',.063,.346);
    }
    if(R.seats){
      const style=R.id.startsWith('westfood')?'west':R.id.startsWith('five')?'five':R.id;
      if(!cafeModels.has(style))cafeModels.set(style,[false,true].map(close=>diningSeat(style,close)));
      if(!chairFinish){
        chairFinish=polished('#ffffff','#73644f',38,.034);
        chairFinish.vertexColors=true;
      }
      install(R.seats,cafeModels.get(style),chairFinish,'餐椅',.48,.64,R.dyes);
    }
  }
  function foodHall() {
    const R=shell('canteen',5300,26,24,5.22,'hall','#edebdf','#7b6a52'),{b,a,l,h,panel,planes}=R;
    const menu=menuBoard(),c=R.floor.c,smoke=[];
    for(const s of sides) {
      R.windows(s,11,17.848,.76,4.22);
      rect(c,s*2.008-.084,-7.7,.168,19.71,'#b36e4e');
      for(const z of [-4.146,3.973]) {
        const x=s*6.351;
        b.box(x,h/2,z,.624,h,.624,'#f2eadc');
        b.box(x,.901,z,.639,1.794,.641,'#aa865f',0,'wood');
        b.box(x,.112,z,.651,.218,.651,'#504439',0,'metal');
        b.box(x,1.813,z,.644,.041,.641,steel,0,'metal');
        for(const edge of sides)b.box(x+edge*.31,3.248,z+.314,.035,2.836,.031,'#bbafa0',0,'metal');
        if(z<0) {
          b.box(x,3.273,z+.354,1.153,.718,.127,black,0,'metal');
          planes.wall(menu,x,3.273,z+.427,1.07,.625);
        }
        R.block(x,z,.642,.642);
      }
    }
    // The canteen guide lists these four examples on the ground floor.
    // A notice board frames the service window as in the welcome film.
    const names=['杂粮煎饼','小笼包','中心食堂','牛肉汤','黄焖鸡'];
    const notice=illustrated(()=>{
      const poster=paper(512,256);
      rect(poster,0,0,512,256,'#f7f6ee');
      rect(poster,0,0,512,38,'#234573');
      text(poster,'餐饮服务中心   ·   食堂公示栏',256,20,20,'#fefcfa');
      for(let k=0;k<3;k++) {
        const x=10+k*168;
        rect(poster,x,48,156,198,'#e2e8ea');
        rect(poster,x,48,156,28,'#4e7790');
        text(poster,['食材管理','每日留样','就餐须知'][k],x+78,62,16,ivory);
        for(let j=0;j<6;j++) {
          const y=87+25*j;
          rect(poster,x+10,y,10,10,'#a9beab');
          for(let m=0;m<2;m++)rect(poster,x+26,y+7*m,115-23*(j%3)*m,3,'#758d9d');
        }
      }
      return poster;
    });
    for(let i=0;i<5;i++) {
      const x=(i-2)*4.88,z=-8.69,p=b.frame(x,z);
      p.box(0,2.018,-2.913,4.826,4.03,.38,'#bfc5ad');
      p.box(0,3.658,-.21,4.848,1.073,.815,'#fff8e8',0,'lit');
      p.box(0,3.085,-.18,4.834,.106,.877,brass,0,'metal');
      p.box(0,3.004,-.02,4.5,.058,.496,'#fff5bf',0,'lit');
      p.sign(0,3.678,.234,2.964,.577,names[i],'#a03223');
      p.sign(-1.989,3.68,.231,.421,.259,'0'+(i+1),'#a03223');
      p.box(0,.497,0,4.784,.992,.891,'#b5916b',0,'wood');
      p.box(0,.966,0,4.831,.126,1.134,'#ebe4d4');
      p.box(0,.155,.414,4.694,.268,.128,'#614530');
      for(let k=-13;k<=13;k++)p.box(.17*k,.59,.457,.019,.569,.03,'#976e4a',0,'wood');
      p.box(0,.538,-2.26,4.54,1.074,.952,'#abb7b5',0,'metal');
      if(i!==1)reader(R,x-.81,z-.998,-.07,i,'serve');
      smoke.push([x+.787,1.215,z+.017]);
      p.box(0,1.095,-2.268,4.547,.091,1.09,'#d5d6cf',0,'metal');
      p.box(.256,2.109,-2.64,2.569,1.338,.107,black);
      planes.wall(i%2===0?notice:menu,x+.256,2.109,z-2.565,2.498,1.249);
      p.box(0,1.594,-.026,4.571,.083,.463,steel,0,'metal');
      counterShield(R,p,x,z,1.928,1.567,.208);
      for(const s of sides) {
        p.box(2.33*s,1.976,-.204,.112,3.948,.542,'#e2d7b8');
        p.box(s*1.94,1.339,-.045,.056,.656,.054,'#819794',0,'metal');
      }
      for(let j=0;j<6;j++) {
        const px=(j-2.55)*.553;
        p.box(px,1.095,.024,.519,.131,.632,'#a7b6ad',0,'metal');
        const mealType=pick([0,1,2,3]);
        foodSurface(R,x+px,1.162,z+.024,.507,.61,(j+i*2+mealType)%6);
        for(let t=0;t<5;t++)p.box(px+.267*(random()-.5),1.148,.04+.38*(random()-.5),.101,.065,.112,pick(['#a33e23','#d8bc76','#729f33','#e1a354']),random()*3);
      }
      for(let j=0;j<4;j++) {
        const px=-1.736+.269*j;
        p.cyl(px,1.688,0,.108,.063,.126,ivory,12);
        p.cyl(px,1.748,0,.089,.089,.014,'#a96d3f',10);
      }
      p.box(1.839,1.201,.261,.304,.358,.174,black,0,'metal');
      p.box(1.839,1.234,.354,.252,.188,.016,'#72d9bf',0,'lit');
      p.sign(1.839,1.238,.378,.221,.092,'玉兰卡',ink);
      const lid=i===0||i===3;
      for(const s of sides) {
        const xp=1.811*s;
        p.cyl(xp,1.381,-2.151,.334,.327,.481,lid?oak:steel,16,lid?'wood':'metal');
        p.cyl(xp,1.639,-2.151,.257,.367,.083,lid?oak:'#526360',16,lid?'wood':'metal');
        p.cyl(xp,1.728,-2.151,.069,.072,.123,black,8);
      }
      rect(c,x-2.093,z+2.037,4.186,.105,'#bc7c46');
      for(let k=-2;k<=2;k++)rect(c,x+.483*k-.16,z+1.764,.32,.1,'#bc7c46');
    }
    b.box(0,4.69,-8.916,25.97,1.123,.818,'#ad8158',0,'wood');
    R.block(0,-10.114,25.956,3.922);
    for(const s of sides) {
      for(const x of [3.927,9.243])for(const z of [-2.896,1.34,5.55]) {
        const p=b.frame(x*s,z);
        p.box(0,.778,0,2.981,.087,1.117,'#bd7542',0,'wood');
        foodSurface(R,x*s,.823,z,2.966,1.102);
        p.box(0,.702,0,2.796,.117,.971,'#645345',0,'wood');
        for(const k of sides) {
          p.box(1.026*k,.357,0,.149,.666,.762,'#54706a',0,'metal');
          p.box(1.026*k,.019,0,.294,.038,.831,'#2f3f43',0,'metal');
          R.floor.contact(x*s+1.026*k,z,.375,.707);
          for(const t of sides) {
            R.chair(x*s+.779*t,z+.938*k,k);
            for(const u of sides) {
              R.floor.contact(x*s+.779*t+u*.237,z+k*.718,.128);
              R.floor.contact(x*s+.779*t+u*.233,z+k*1.176,.128);
            }
            R.floor.shade(x*s+.779*t,z+.938*k,.513,.426,.356,.334);
          }
        }
        const student=z<0&&s<0||z>4&&s>0||x>8&&z>0&&z<4;
        if(student||random()>.29)meal(R,x*s-.77,z+.174,.823);
        if(random()>.59)meal(R,x*s+.815,z-.181,.823,-1);
        if(student) {
          reader(R,x*s-.767,z+.946,PI,(s+2+Math.round(x+z))%6,'eat');
          smoke.push([x*s-.858,.964,z+.174]);
        }
        p.box(0,.913,0,.255,.194,.154,ivory);
        p.box(0,1.033,0,.185,.073,.04,'#fffef0');
        R.block(x*s,z,2.914,2.296);
      }
      fern(R,2.37*s,9.851,1.731);
      const p=b.frame(s*7.69,10.655,PI);
      p.box(0,.514,0,5.17,1.031,1.394,'#51736c');
      p.box(0,1.071,0,5.246,.093,1.522,ivory);
      for(let j=-1;j<=1;j++)p.box(1.574*j,1.126,0,1.014,.047,.865,'#263932');
      p.sign(0,1.989,-.629,3.769,.412,'餐具回收   /   RETURN',ivory,'#3a625a');
      R.block(s*7.69,10.655,5.214,1.497);
    }
    // Parallel dark baffles and recessed lights run above the wooden
    // tables. White border strips mark the serving and return areas.
    b.box(0,h-.049,1.436,25.921,.093,20.672,'#242122',0,'metal');
    for(let j=-41;j<=41;j++) {
      const x=j*.309;
      b.box(x,h-.143,1.441,.113,.197,20.853,'#4b3732',0,'wood');
      if(j%8===0)for(const z of [-5.454,1.415,8.276])panel(x,z,.214,6.603,h-.263,'#f6ffff');
    }
    for(const s of sides)b.box(s*6.351,h-.244,1.481,1.41,.479,20.971,'#f0eadc');
    steam(R,smoke);
    R.close();
  }

  // The first dining floor opens directly onto the upper ground on the
  // left of the facade. The low doors lead to the separate half-sunken hall.
  let fifthBoards;
  function fifthHall() {
    const R=shell('five',5500,27.2,24.4,4.94,'quartz','#edece2','#3f4847',4.2);
    const {b,a,h,l,planes,floor,panel}=R,smoke=[],steel='#a8b7b9',teal='#275850',
      slate='#22272b',milk='#f5f4ed',oat='#c68841',zServe=-8.68;
    const tileMat=illustrated(()=>{
      const tile=paper(1024,192);
      rect(tile,0,0,1024,192,'#83a39b');
      // Small enamel squares with a narrow bevel around each glazed tile.
      for(let i=0;i<32;i++)for(let j=0;j<6;j++) {
        const x=i*32,y=32*j;
        rect(tile,x+1,y+1,30.8,30.8,pick(['#295450','#2e5751','#345f59','#2b554f','#24514f']));
        rect(tile,x+1,y+1,29,1.2,'#aed7c782');rect(tile,x+1,y+1,1,29,'#78b9b774');
        rect(tile,x+3,y+2,27,26,gradient(tile,x+4,y+2,x+6,y+27,'#d8e1c31f','#1c2f3e1d'));
      }
      rect(tile,0,0,1024,192,gradient(tile,0,0,0,192,'#070f16ab','#07181822','#bfe7d713','#0b192269'));
      rect(tile,0,96,1024,19,gradient(tile,0,96,0,115,'#16211fa1','#16211f00'));
      return tile;
    });
    const labelMat=illustrated(()=>{
      const labels=paper(1024,640);
      const names=['手作蒸点','铁板小炒','五史堂','牛肉汤面','酸奶果饮'];
      const menus=[
        ['三鲜蒸饺','玉米锅贴','香菇菜包','小米粥'],
        ['香辣鸡块','番茄炒蛋','鱼香茄子','木须肉'],
        ['家常焖子','海菜包子','小黄鱼','排骨饭'],
        ['红烧牛肉面','鲜虾馄饨','拌面','鸡蛋面'],
        ['草莓酸奶','芋泥牛乳','柠檬茶','鲜豆浆']
      ];
      for(let i=0;i<5;i++) {
        const top=i*128;
        rect(labels,0,top,1024,128,gradient(labels,0,top,1024,top,'#121c23','#1c343c','#131d22'));
        rect(labels,13,top+10,3,107,'#c99f60');
        text(labels,'0'+(i+1),29,top+67,54,'#e6bd72','left',700,'Georgia,serif');
        text(labels,names[i],236,top+64,i===2?57:42,'#f8edd4','center',600,i===2?'"STXingkai","KaiTi",serif':'"Microsoft YaHei",sans-serif');
        rect(labels,369,top+23,1,83,'#81928d');
        for(let j=0;j<4;j++){
          const x=435+(j%2)*305,y=top+38+54*(j>>1);
          dot(labels,x-28,y,5,'#dab46c');text(labels,menus[i][j],x,y,33,'#f2efdc','left');
        }
      }
      return labels;
    });
    const workMat=illustrated(()=>{
      const work=paper(768,384);
      rect(work,0,0,768,384,'#c6ccc4');
      for(let y=0;y<384;y+=66)for(let x=0;x<768;x+=129)rect(work,x+1,y+1,127,64,pick(['#d8d9d0','#d9dcd3','#e3e3da']));
      for(let i=0;i<4;i++) {
        const x=32+i*185;
        rect(work,x,50,148,248,'#566965');
        rect(work,x+6,56,136,236,gradient(work,x+6,56,x+143,287,'#a1adae','#d7dede','#869798'));
        rect(work,x+12,146,122,7,'#626c68');rect(work,x+110,184,12,62,'#535e5a');
        for(let j=0;j<13;j++)rect(work,x+17+8*j,72,4,26,'#55656877');
        rect(work,x+11,180,4,90,'#e0e7de8a');
        dot(work,x+118,124,5,i%2?'#96312c':'#439374');
        rect(work,x+23,223,67,29,'#cdd5cd');
        for(let j=0;j<3;j++)rect(work,x+28,228+8*j,54-j*7,3,'#738285');
      }
      rect(work,0,0,768,384,gradient(work,0,0,0,384,'#121a20ae','#0d150f28','#283a3e82'));
      return work;
    });
    fifthBoards={tileMat,workMat,labelMat};
    for(const s of sides) {
      R.windows(s,14,19.13,.79,4.16);
      for(let j=0;j<4;j++){
        const z=-6.68+4.36*j;
        b.box(s*(a-.28),.391,z,.26,.591,2.091,'#dedcd1');
        for(let k=0;k<15;k++)b.box(s*(a-.422),.408,z-.936+.134*k,.059,.486,.045,'#f0eee7');
      }
    }
    // Long runs of services, ventilation cassettes and the floating diamond lamps.
    for(let j=0;j<8;j++)b.box(0,h-.117,-10.47+3.016*j,27.17,.226,.158,'#343a3d',0,'metal');
    for(const s of sides) {
      for(let k=0;k<3;k++) {
        const x=s*(1.661+.269*k);
        b.rod([x,h-.357,-l],[x,h-.357,l],k===0?.073:.045,k===0?'#283038':'#484d4e',8);
      }
      for(let i=0;i<5;i++) {
        const z=-8.18+i*4.52;
        b.box(s*8.454,h-.359,z,9.88,.208,.158,'#373b3b',0,'metal');
        b.box(s*8.454,h-.547,z,9.88,.138,.151,'#25292b',0,'metal');
      }
      // Dark exposed ducting, with slim conduit and suspended cradles.
      for(const x of [7.38,12.26]){
        b.box(s*x,h-.298,0,.64,.486,23.98,'#353a3d',0,'metal');
        b.rod([s*(x-.6),h-.443,-11.99],[s*(x-.6),h-.443,11.99],.04,'#333639');
        for(let j=-4;j<=4;j++){
          const z=j*2.43;
          b.box(s*x,h-.298,z,.663,.504,.051,'#4b4f50',0,'metal');
        }
      }
      for(let j=0;j<4;j++){
        const z=-5.86+4.41*j;
        panel(s*11.088,z,.195,3.639,h-.732,'#fffde9');
        const x=s*8.498;
        b.box(x,h-.665,z,1.26,.203,1.26,'#eeebe0',0,'metal');
        b.box(x,h-.777,z,.921,.032,.921,'#777e7f',0,'metal');
        for(let k=-5;k<=5;k++)b.box(x,h-.811,z+k*.085,.893,.038,.042,'#b1b4ae');
      }
    }
    for(let k=0;k<5;k++) {
      const z=-6.75+4.036*k,y=h-.911;
      for(const s of sides) for(const t of sides) {
        const x=6.48*t;
        b.beam([0,y,z+2.018*s],[x,y,z],.155,.087,'#d9dedf','metal');
        b.beam([0,y-.052,z+2.018*s],[x,y-.052,z],.13,.03,'#fffefa','lit');
        if(s===1)b.rod([x,y,z],[x,h,z],.012,black);
      }
      b.rod([0,y,z-2.003],[0,h,z-2.003],.011,black);

    }
    for(const s of sides)for(const z of [-5.397,1.956,8.412]) {
      const x=7.35*s,p=b.frame(x,z);
      p.box(0,h/2,0,.72,h,.679,'#f0ebe1');
      p.box(0,.582,0,.756,1.164,.716,'#dddcd4');
      p.box(0,1.144,0,.767,.03,.727,'#332e2c',0,'metal');
      p.box(0,2.02,0,.53,1.7,.718,'#e9e6e1');
      p.box(0,.067,0,.79,.134,.74,black,0,'metal');
      if(z>0) {
        p.box(0,2.819,.369,.455,.641,.028,'#203f40');
        p.sign(0,2.843,.395,.333,.24,(s<0?'A':'B')+(z<4?'1':'2'),'#f2ddb1');
      }
      R.block(x,z,.773,.749);
    }
    // Independent service bays with tilework, roll shutters, counter ledges,
    // porcelain bowls, rice steamers and a row of campus-card readers.
    b.box(0,3.688,zServe-.315,27.13,1.313,1.301,'#313537',0,'metal');
    b.box(0,3.044,zServe+.319,27.083,.104,.066,'#bdbebe',0,'metal');
    for(let i=0;i<5;i++){
      const x=(i-2)*5.11,p=b.frame(x,zServe),off=(i%2)?.536:-.517;
      p.box(0,1.854,-3.057,5.081,3.707,.241,'#e1e3de');
      planes.wall(workMat,x,1.817,zServe-2.892,5.061,2.535);
      p.box(0,.463,0,5.097,.889,.999,'#326057');
      planes.wall(tileMat,x,.493,zServe+.515,5.079,.797);
      p.box(0,.073,.485,5.073,.142,.111,'#747e7e',0,'metal');
      p.box(0,.959,0,5.104,.122,1.211,'#f8f7ec');
      p.box(0,.692,.685,5.096,.045,.294,'#918e7b',0,'metal');
      p.box(0,.737,.799,5.096,.024,.041,steel,0,'metal');
      p.box(0,2.738,-.447,4.718,.62,.165,slate,0,'metal');
      planes.wall(labelMat,x,2.74,zServe-.354,4.602,.567,0,.001,1-(i+1)/5+.002,.999,1-i/5-.002);
      p.box(0,2.372,-.387,4.453,.061,.342,'#fff4cd',0,'lit');
      const saved=forcedLOD;
      try{
        forcedLOD=2;
        // Sleek black electronic menu display bezel and mounting brackets.
        p.box(0,3.038,-.348,4.716,.032,.036,'#14181b',0,'metal');
        p.box(0,2.438,-.348,4.716,.038,.036,'#14181b',0,'metal');
        p.box(0,3.056,-.346,4.724,.008,.042,'#3a4146',0,'metal');
        p.box(0,2.42,-.346,4.724,.008,.042,'#3a4146',0,'metal');
        for(const s of sides){
          p.box(s*2.33,2.738,-.348,.056,.636,.036,'#14181b',0,'metal');
          p.box(s*1.55,3.09,-.44,.085,.13,.11,'#181c1f',0,'metal');
        }
        p.box(2.19,2.438,-.328,.028,.01,.008,'#3de085',0,'lit');
        // Dark emerald vertical glazed ceramic tiles with recessed mortar seams.
        p.box(0,.521,.52,4.7,.748,.006,'#6e877f');
        p.box(0,.894,.529,4.7,.012,.014,'#16352f',0,'metal');
        p.box(0,.148,.529,4.7,.012,.014,'#16352f',0,'metal');
        const tr=randomSeed(5501+i*37),glaze=['#143d35','#18473e','#1c5046','#123730','#21564b','#164239'];
        for(let r=0;r<3;r++){
          const ty=.276+r*.245;
          for(let c=0;c<36;c++)
            p.box((c-17.5)*.13,ty,.529,.114,.23,.012,glaze[Math.floor(tr()*glaze.length)],0,'metal');
        }
      }finally{forcedLOD=saved}
      p.box(0,1.389,-.124,4.641,.055,.268,steel,0,'metal');
      counterShield(R,p,x,zServe,1.934,1.381,.011);
      for(const j of [-1.93,0,1.93])p.box(j,1.197,-.133,.034,.383,.039,steel,0,'metal');
      p.box(0,.511,-2.255,4.986,1.022,.93,'#889596',0,'metal');
      p.box(0,1.064,-2.269,5.052,.104,1.04,steel,0,'metal');
      p.box(0,2.459,-2.308,4.997,.221,1.091,'#9eaaa9',0,'metal');
      for(const s of sides) {
        const xx=1.71*s;
        p.cyl(xx,1.358,-2.113,.379,.372,.488,i===0?oat:steel,16,'metal');
        for(let k=0;k<3;k++)p.cyl(xx,1.226+.137*k,-2.113,.386,.386,.021,i===0?ash:milk,16,'metal');
        p.cyl(xx,1.641,-2.113,.063,.394,.127,steel,16,'metal');
        p.cyl(xx,1.729,-2.113,.047,.047,.066,slate,8,'metal');
      }
      for(let j=-3;j<=2;j++){
        const X=.574*j+.133;
        p.box(X,1.072,-.03,.556,.104,.69,'#849396',0,'metal');
        const dish=pick(['#bf7337','#a6462d','#71894a','#efc993','#f0e4c9']);
        foodSurface(R,x+X,1.126,zServe-.033,.547,.675,(i*2+j+7)%6);
        for(let t=0;t<6;t++)p.oval(X+(random()-.5)*.334,1.121,-.033+(random()-.5)*.46,
          .05,.031,.036,pick([dish,'#e0b655','#6e853d','#c1643c']),'flat',6);
      }
      for(let j=0;j<5;j++)p.cyl(1.718,1.065+j*.047,.052,.134,.091,.091,milk,10);
      p.box(1.989,1.213,.386,.292,.376,.14,black,0,'metal');
      p.box(1.989,1.257,.465,.238,.181,.03,'#6bddc9',0,'lit');
      p.sign(1.989,1.257,.498,.212,.08,'玉兰卡','#193d42');
      p.box(1.989,1.087,.476,.129,.035,.044,'#ffd977',0,'lit');
      if(i!==3)reader(R,x+off,zServe-.987,.099,i,'serve');
      smoke.push([x-.449,1.145,zServe-.093]);
      rect(floor.c,x-1.687,zServe+1.988,3.374,.058,'#ad914f');
    }
    for(let i=-3;i<=2;i++) {
      const x=(i+.5)*5.11;
      b.box(x,1.985,zServe-.117,.386,3.97,1.27,milk);
      b.box(x,.084,zServe-.117,.419,.167,1.303,slate);
    }
    R.block(0,-10.026,27.189,4.328);
    const cafeChairs=['#325550','#b98152','#ad6947','#6c8175'];
    for(const s of sides) {
      for(const xx of [4.46,10.264]) for(let j=0;j<4;j++) {
        const x=s*xx,z=-2.527+j*3.175,p=b.frame(x,z),W=2.347,D=.893;
        p.box(0,.742,0,W,.055,D,'#e2a956',0,'wood');
        foodSurface(R,x,.771,z,W-.016,D-.012);
        p.box(0,.703,0,W-.055,.037,D-.041,'#2d3435',0,'metal');
        for(const q of sides)for(const k of sides) {
          p.beam([q*1.098,.018,k*.39],[q*.952,.718,k*.308],.046,.041,slate);
          floor.contact(x+q*1.098,z+k*.39,.144);
          const cx=q*.546,cz=k*.704;
          const tint=cafeChairs[(j+(s+1)+(q>0?1:0)+(xx>8?1:0))%4];
          R.chair(x+cx,z+cz,k,tint);
          for(const m of sides) {
            floor.contact(x+cx+m*.176,z+cz+k*.175,.105);
            floor.contact(x+cx+m*.176,z+cz-k*.164,.105);
          }
        }
        const active=(j===0&&s===1)||(j===2&&s<0)||(j===1&&xx>8)||(j===3&&s===1&&xx>8);
        if(active) {
          const seat=s<0?1:-1;
          reader(R,x+.546,z+seat*.704,seat===1?PI:0,(j+(s===1?2:0)+(xx>8?1:0))%6,'eat');
          meal(R,x+.546,z+seat*.205,.771,seat);
          p.cyl(-.875,.888,-.196,.054,.05,.241,j%2?'#ac4334':'#79adad',10,'metal');
          smoke.push([x+.546-seat*.087,.924,z+seat*.183]);
        } else {
          p.box(0,.84,.022,.187,.136,.127,milk);
          p.box(0,.918,.022,.149,.033,.023,'#fffae6');
        }
        R.block(x,z,W,1.849);
      }
      const x=s*8.043,p=b.frame(x,10.972,PI);
      p.box(0,.519,0,5.372,1.024,1.466,teal);
      p.box(0,1.064,0,5.456,.086,1.551,ivory);
      for(const k of [-1,0,1])p.box(k*1.618,1.118,0,1.114,.024,.983,black,0,'metal');
      p.box(0,2.398,-.895,6.378,2.717,.202,s<0?'#9d3428':'#2b5853');
      p.sign(0,2.606,-.773,4.778,.596,s<0?'惜 粮 爱 粮   ·   光 盘 行 动':'餐  具  回  收',ivory,null,0,'kai');
      p.sign(0,1.941,-.771,3.02,.177,s<0?'S A V E    F O O D':'T R A Y    R E T U R N','#ecdbaf');
      R.block(x,11.029,5.462,1.608);
      fern(R,2.782*s,10.624,1.762);
    }
    // Hanging exit indicator lights beneath the baffles.
    for(const s of sides) {
      b.box(2.992*s,3.749,8.632,.856,.641,.077,teal,0,'metal');
      b.sign(2.992*s,3.749,8.576,.662,.293,'出 口',milk,null,PI);
      b.rod([2.992*s,4.012,8.632],[2.992*s,h,8.632],.021,slate);
    }
    // Glowing green emergency exit lightboxes hung beneath the diamond ceiling.
    const savedExit=forcedLOD;
    try{
      forcedLOD=2;
      for(const [ex,ez] of [[-2.85,1.322],[2.85,-2.714],[0,-6.75]]){
        const ep=b.frame(ex,ez),ey=3.54;
        ep.box(0,ey,0,.64,.21,.054,'#17b35e',0,'lit');
        ep.box(0,ey+.123,0,.72,.036,.062,'#cfd5d2',0,'metal');
        ep.box(0,ey-.123,0,.72,.036,.062,'#cfd5d2',0,'metal');
        for(const s of sides)ep.box(s*.34,ey,0,.04,.21,.062,'#cfd5d2',0,'metal');
        ep.box(0,ey+.153,0,.74,.024,.066,'#3c4345',0,'metal');
        ep.sign(0,ey,.042,.58,.15,'安全出口','#f8fff9',null,0);
        ep.sign(0,ey,-.042,.58,.15,'安全出口','#f8fff9',null,PI);
        for(const s of sides){
          ep.rod([s*.24,ey+.155,0],[s*.24,h,0],.01,'#43494a');
          ep.box(s*.24,h-.012,0,.055,.024,.055,'#43494a',0,'metal');
        }
      }
    }finally{forcedLOD=savedExit}
    fifthLanding(R,entries);
    steam(R,smoke);
    R.close();
  }
  function elevations() {
    const c=paper(1536,1024);
    const titles=['主楼广场','令希图书馆','刘长春体育馆','伯川图书馆'];
    const swatches=['#c99f68','#b56c50','#5997a7','#889995'];
    for(let i=0;i<4;i++) {
      c.save();
      const color=swatches[i];
      c.translate(768*(i%2),512*Math.floor(i/2));
      rect(c,0,0,768,512,'#ebe2d1');
      rect(c,0,0,768,18,color);
      text(c,'0'+(i+1),43,74,35,color,'left',600,'Georgia, serif');
      text(c,titles[i],121,75,36,ink,'left',600,'"STSong", "SimSun", serif');
      text(c,'L I N G S H U I',711,76,16,ink,'right');
      rect(c,42,113,681,1.4,color);
      c.save();c.beginPath();c.rect(23,123,725,348);c.clip();
      dot(c,i%2?220:531,247,97,'#dcc6a8');
      const pts=[[0,400]];
      for(let j=0;j<=768;j+=7)pts.push([j,288+26*Math.sin(j*.017+i*22)+random()*5]);
      pts.push([768,410]);path(c,pts,'#bac6be');
      const windows=(x,y,w,h,n,m,cl)=>{
        const a=w/n,d=h/m;
        for(let j=0;j<n;j++)for(let k=0;k<m;k++) {
          rect(c,x+j*a+a*.17,y+k*d+d*.12,a*.66,d*.76,cl);
          rect(c,x+j*a+a*.47,y+k*d+d*.12,1,d*.72,'#cacebb');
        }
      };
      if(i===0) {
        rect(c,54,259,660,113,'#c2a478');windows(56,268,655,98,32,4,'#455863');
        rect(c,192,228,385,144,'#ebd4aa');windows(196,238,376,131,17,5,'#465864');
        rect(c,258,208,256,164,'#dec497');windows(266,217,239,147,11,5,'#465864');
        rect(c,291,328,186,9,ink);
        for(let k=0;k<6;k++)rect(c,296+k*34,333,5,39,'#fbefd4');
      } else if(i===1) {
        rect(c,57,249,654,126,'#96472e');rect(c,138,272,492,89,'#468094');
        windows(138,276,492,84,24,4,ink);rect(c,202,195,364,180,color);
        windows(206,212,358,149,26,6,ink);
        rect(c,290,208,186,166,'#7f412d');rect(c,313,211,141,151,'#8fb9cb');
        windows(314,216,138,143,12,5,ink);
        for(let j=0;j<5;j++)rect(c,304-j*11,365+j*5,161+22*j,5,j%2?'#998068':'#ccb895');
      } else if(i===2) {
        c.beginPath();c.ellipse(387,350,294,179,0,PI,TAU);c.fillStyle=ink;c.fill();
        c.beginPath();c.ellipse(387,350,286,168,0,PI,TAU);c.fillStyle='#85b3b7';c.fill();
        c.save();c.clip();
        for(let j=0;j<24;j++)rect(c,98+j*26,163,2,196,'#264450');
        for(let j=0;j<7;j++)rect(c,97,199+j*27,620,2,'#27424b');
        c.restore();
        rect(c,72,350,628,31,'#bfac91');
        for(let j=0;j<9;j++)rect(c,164+j*53,352,38,31,ink);
      } else {
        rect(c,171,183,422,193,color);windows(176,191,414,178,18,6,ink);
        rect(c,237,159,286,221,'#aba388');rect(c,269,207,226,171,'#556d70');
        rect(c,271,235,221,65,'#d5ccb6');
        for(let k=0;k<10;k++) {
          rect(c,277+k*23,206,3,164,'#e3e6d6');
          rect(c,324-k*12,333+k*5,115+k*24,5,k%2?'#bcb59f':'#e2d7bc');
        }
      }
      for(const s of sides)for(let j=0;j<12;j++) {
        const x=(s===1?640:31)+random()*102,y=273+random()*90;
        rect(c,x-2,y,4,375-y,ash);
        for(let k=0;k<10;k++)dot(c,x+random()*26-13,y+random()*29-20,random()*18+4,pick(['#638371','#9a9b63','#42705e']));
      }
      rect(c,0,381,768,84,'#a0bbb8');
      for(let k=0;k<110;k++)rect(c,random()*759,383+random()*83,random()*78,1.5,pick(['#dae3d9','#7c9c9e']));
      c.restore();rect(c,22,465,725,2,ink);
      c.restore();
    }
    return c;
  }
  function gallery() {
    const R=shell('museum',5400,22,24,5.8,'dark','#243b45','#95734d'),{b,planes,a,l,h,panel}=R;
    const c=R.floor.c,art=illustrated(elevations),cream='#e5cc9e';
    for(const s of sides) {
      rect(c,s*3.888,-11.48,.043,22.96,'#bb9d63');rect(c,-10.5,7.79*s,21,.043,'#bb9d63');
      for(let k=0;k<2;k++) {
        const z=-4.56+k*9.15,i=(s===1?2:0)+k;
        const q=b.frame(s*(a-.272),z,-s*PI*.5);
        q.box(0,2.542,0,6.479,4.586,.45,'#1c2b32',0,'metal');
        q.box(0,2.64,.258,5.531,3.742,.088,brass,0,'metal');
        const u=i%2*.5,t=1-.5*Math.floor(i/2);
        planes.wall(art,s*(a-.594),2.64,z,5.4,3.6,-s*PI*.5,u+.001,t-.499,u+.499,t-.001);
        q.box(0,.39,.47,6.174,.368,.614,'#141e23');
        q.box(0,.215,.503,5.916,.078,.451,'#ffe8be',0,'lit');
        R.block(s*(a-.59),z,.98,6.399);
        q.box(0,h-.157,1.603,6.252,.158,.143,black,0,'metal');
        for(let j=-1;j<=1;j++) {
          q.rod([1.84*j,h-.18,1.603],[1.84*j,h-.555,1.279],.109,black,12);
          q.rod([1.84*j,h-.559,1.275],[1.84*j,h-.59,1.241],.092,'#ffe5b9',12,'lit');
        }
      }
      b.box(s*5.72,2.636,-l+.188,3.175,5.272,.415,'#774b37',0,'wood');
      for(let j=0;j<14;j++)b.box(s*(4.321+j*.221),2.641,-l+.427,.071,5.267,.117,'#a7744c',0,'wood');
      fern(R,s*8.21,-9.965,2.514);
      fern(R,s*8.21,9.965,2.246);
      for(const z of [-4.59,4.793]) {
        const x=5.418*s;
        b.box(x,.249,z,.729,.425,2.84,'#422f26',0,'wood');
        for(let k=-2;k<=2;k++)b.box(x+k*.149,.493,z,.131,.089,3.018,'#bd8653',0,'wood');
        R.block(x,z,.759,3.035);
      }
    }
    b.box(0,2.679,-l+.117,7.883,5.356,.341,'#8d6947');
    for(let i=0;i<12;i++) {
      const y=.186+i*.442;
      b.box(0,y,-l+.294,7.867,.437,.017,i%3?'#956e49':'#9d7751');
      b.box((i%2?1:-1)*1.968,y,-l+.309,.009,.437,.004,'#8d6947');
    }
    b.box(0,5.26,-l+.339,7.884,.06,.193,'#ffdb9b',0,'lit');
    b.sign(.024,4.018,-l+.329,6.819,.702,'大连理工大学校史馆','#56341e',null,0,'brush');
    b.sign(0,4.054,-l+.363,6.819,.702,'大连理工大学校史馆','#ffeebf',null,0,'brush');
    b.sign(0,3.517,-l+.346,6.473,.228,'DALIAN UNIVERSITY OF TECHNOLOGY HISTORY MUSEUM','#ffe2a1');
    b.sign(0,2.624,-l+.346,3.912,.534,'凌 水 印 象','#fff0cb',null,0,'brush');
    b.box(0,1.847,-l+.377,4.51,.024,.055,brass,0,'metal');
    // A miniature of the main court, complete with trees, hedges, columns,
    // windows and a small illuminated base.
    const m=b.frame(0,-1.453);
    m.box(0,.146,0,5.669,.289,3.469,'#1b292c');
    m.box(0,.259,0,5.72,.07,3.52,'#efc479',0,'lit');
    m.box(0,.568,0,5.826,.591,3.629,'#794833',0,'wood');
    m.box(0,.871,0,5.905,.042,3.702,brass,0,'metal');
    m.box(0,.916,0,5.826,.064,3.612,'#e3ce9e');
    m.sign(0,.589,1.844,2.629,.222,'主 楼 广 场    /    沙 盘',cream);
    R.block(0,-1.453,5.916,3.739);
    function mini(x,z,w,d,y,storeys,cols,angle=0) {
      const p=m.frame(x,z,angle,.948);
      p.box(0,y/2,0,w,y,d,'#e4cda5');
      p.box(0,y+.013,0,w+.055,.035,d+.044,ash,0,'roof');
      for(let j=0;j<storeys;j++)for(let k=0;k<cols;k++) {
        p.box((k-(cols-1)/2)*w/cols,.061+j*(y-.06)/storeys,d/2+.007,w/cols*.56,y/storeys*.6,.015,'#415461');
      }
    }
    mini(0,-1.273,3.668,.413,.569,4,26);
    mini(0,-1.137,1.535,.397,.76,5,10);
    m.box(0,1.141,-.864,.846,.053,.243,'#aa7953');
    for(let j=0;j<6;j++)m.box((j-2.5)*.15,1.034,-.771,.036,.176,.034,ivory);
    for(const s of sides) {
      mini(1.991*s,-.411,2.257,.434,.607,4,13,-s*PI/2);
      for(let j=0;j<2;j++) {
        m.box(s*(1.014+j*.69),.969,.293,.141,.085,1.874,'#748048');
        for(let k=0;k<7;k++)m.cyl(s*(1.014+j*.69),1.129,.991-.25*k,.021,.114,.306,'#3d6852',7);
      }
      m.box(s*.494,.98,.753,.716,.069,.876,'#778857');
    }
    m.box(0,1.037,.788,.172,.177,.178,'#a77555');
    m.cyl(0,1.229,.788,.031,.076,.213,ivory,7);
    for(let k=0;k<2;k++) {
      const r=k===0?2.22:1.748,Y=4.3+.491*k;
      ring(b,0,Y,-1.453,r,56,k===0?'#e8b364':'#ffecc8',.084);
      for(const s of sides)b.rod([s*r,Y,-1.453],[s*r,h,-1.453],.017,black);
    }
    // A little arched truss on a second pedestal.
    const p=b.frame(0,-8.69);
    p.box(0,.48,0,4.33,.96,1.687,'#192c30');
    p.box(0,.978,0,4.44,.052,1.811,brass,0,'metal');
    p.sign(0,.591,.889,2.175,.185,'结 构 之 美   /   拱 桥',cream);
    pencilledNote(R,'arch',.22,1.006,-7.958,.107);
    p.box(0,1.277,0,3.986,.078,.948,'#b3854a',0,'wood');
    for(const s of sides) {
      p.box(s*1.906,1.125,0,.214,.246,.965,'#cdc3a4');
      const arch=x=>1.314+1.1*(1-x*x/(1.91*1.91));
      for(let j=0;j<22;j++) {
        const x=-1.91+j*3.82/22,t=x+3.82/22,z=s*.413;
        p.beam([x,arch(x),z],[t,arch(t),z],.065,.061,cream);
        if(j>0)p.rod([x,1.301,z],[x,arch(x),z],.008,brass,5);
        if(j%3===2&&s>0)p.rod([x,arch(x),-.41],[x,arch(x),.41],.021,brass,6);
      }
    }
    R.block(0,-8.69,4.415,1.83);
    for(const z of [-8.59,6.467])for(const x of [-4.431,0,4.431])panel(x,z,2.838,.24,5.468);
    for(let j=-8;j<=8;j++)b.box(j*1.27,h-.14,0,.124,.243,23.8,'#192932',0,'metal');
    R.close();
  }

  const interiors=[reading,laboratory,classroom,foodHall,gallery,fifthHall,lingxiReading,sevenRoom,futureRoom,shuiyiRoom,haiyuRoom];
  for(const [i,make] of interiors.entries()){
    make();
    yield (i+1)/(interiors.length+2);
  }
  // West-campus halls share room collision, window lighting, furniture
  // and serving animations with the original dining rooms.
  if(typeof buildWestDining==='function')buildWestDining(B,{
    shell,fern,book,laptop,ring,reader,steam,menuBoard,meal,
    paper,rect,text,line,dot,path,gradient,canvasMaterial,illustrated,vista,random,pick,
    sides,PI,TAU,ivory,oak,ash,black,steel,brass,jade,ink
  });
  // Keep draws and on-demand illustrations local to the visited floor.
  yield (interiors.length+1)/(interiors.length+2);
  buildFifthLevels({entries,shell,fern,reader,meal,steam,rect,foodSurface,counterShield,...fifthBoards});
  // The individual rooms retain their packed poses, not the build scratch.
  reader.shapes=reader.work=null;
  let active=null;
  // The reading room uses the library's rotated campus grid. The glazed
  // end of the court is at local -Z and the opposite wall is solid.
  const bearing=typeof uniforms!=='undefined'?uniforms.uLingxiRoof?.value.w||0:0;
  const axisX=Math.cos(bearing),axisZ=Math.sin(bearing);
  const recent=[];
  function unload(room,next){
    for(const m of room.materials){
      if(m===vista||!m.map||next?.materials.has(m)||recent.some(r=>r.materials.has(m)))continue;
      m.map.dispose();
      if(artwork.has(m)){
        m.map.image.width=m.map.image.height=1;
        m.map=null;
      }
    }
  }
  let showReaders;
  function switchRoom(next){
    const i=recent.indexOf(next);
    if(i>=0)recent.splice(i,1);
    if(active){
      active.root.visible=false;
      if(active.host)active.host.remove(active.root);
      // Desktops retain the last two interiors for quick return visits.
      // A phone keeps only the current room's on-demand textures.
      recent.push(active);
      if(recent.length>(compactRooms?0:2))unload(recent.shift(),next);
    }
    active=next;
    // Only the terrace uses the view as a sky. Its dome is a backdrop,
    // not a wall for screen-space contact shadows at the latitude seams.
    vista.depthWrite=active?.X!==5700;
    if(!active){chamberProfile.value.set(0,0,0,0);return;}
    if(active.crown)active.crown.material=canopyMaterial;
    if(active.readers){
      showReaders??=readerStage();
      showReaders(active);
    }
    chamberProfile.value.copy(active.profile);
    openingsProfile.value.copy(active.openings);
    for(const m of active.materials)if(!m.map)artwork.get(m)?.();
    if(active.host)active.host.add(active.root);
    active.root.visible=true;
  }
  B.tick((time,dt,ctx)=>{
    if(ctx.x<4000){if(active)switchRoom(null);return;}
    const X=Math.round(ctx.x/100)*100;
    const room=Math.abs(ctx.x-X)<32?rooms.get(X)||null:null;
    if(room!==active)switchRoom(room);
    if(!room)return;
    const n=ctx.night||0,season=ctx.season||0;
    roomDay.value.set(n,typeof uniforms!=='undefined'?uniforms.uEvening.value:0,
      typeof quality!=='undefined'&&quality>0?0:1,season);
    if(typeof uniforms!=='undefined'&&uniforms.uSun){
      const sun=uniforms.uSun.value,clear=1-uniforms.uWeather.value.y;
      const direct=clear*clear*(1-n);
      if(room.X===5600)roomSun.value.set(axisX*sun.x-axisZ*sun.z,sun.y,axisZ*sun.x+axisX*sun.z,direct);
      else roomSun.value.set(sun.x,sun.y,sun.z,direct)
    }
    if(room.materials.has(vista)){
      if(!vista.map)skyline();
      const fog=ctx.climate?.haze||0;
      if(typeof uniforms!=='undefined')vistaAir.value.set(uniforms.uWeather.value.y,fog,
        season===3?1-(uniforms.uSeasonTurn?.value||0):0);
    }
    for(const update of room.updates)update(time,dt,ctx);
  });
  return entries;
}
