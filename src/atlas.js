// Compact skyline proxy for window reflections. The north-south orientation
// matches mapUV used by the DEM. R roof height, G crown height, B wall palette,
// A terrain elevation. The DEM holds centimetres; one alpha step is 1/3 m.
function buildSkyline(){
 const w=compactMaps?1024:1792,h=round(w*2200/2560),s=w/2560;
 const c=makeCanvas(w,h),ctx=projected(c);
 ctx.fillStyle='#000';ctx.fillRect(-1501,-1361,2562,2202);
 const r=randomSeed(1955);
 for(const item of world.buildings){
  let height=item.l*(item.k==='dormitory'?3.11:3.86)+1.2;
  if(item.n==='主楼')height=24.6;
  if(item.n==='刘长春体育馆'){
   stampVault(ctx,item.p,46+round(r()*69));
   continue;
  }
  const red=/令希|知.|博留|西山[12][0-9]舍|海[宇涵]|英华/.test(item.n)||bounds(item.p).x< -746;
  const tint=(red?151:46)+round(r()*69);
  stamp(ctx,item.p,'rgb('+min(255,round(2.7*height))+',0,'+tint+')');
 }
 // Reuse the RGBA readback as the retained texture. Keep a byte view for
 // Three and swap whole pixels only after encoding the DEM alpha channel.
 const pixels=ctx.getImageData(0,0,w,h).data;
 const output=new Uint8Array(pixels.buffer,pixels.byteOffset,pixels.byteLength);
 c.width=c.height=1;
 // Precompute the two DEM axes. This is the same piecewise planar
 // interpolation as terrain(), without repeated lookups per texel.
 const cols=new Int32Array(w),weights=new Float32Array(w);
 for(let i=0;i<w;i++){
  let u=clamp(((i+.5)/s-1500-dem.x0)/dem.step,0,dem.nx-1.001);
  cols[i]=floor(u);weights[i]=u-cols[i]
 }
 const stride=dem.nx;
 for(let j=0;j<h;j++){
  const z=(j+.5)/h*2200-1360;
  const v=clamp((z-dem.z0)/dem.step,0,dem.nz-1.001),sy=floor(v),fy=v-sy,row=sy*stride;
  for(let i=0;i<w;i++){
   const a=(j*w+i)*4,ix=row+cols[i],fx=weights[i];
   const left=heights[ix],right=heights[ix+1],down=heights[ix+stride],other=heights[ix+stride+1];
   const centimetres=fx+fy<1?left+(right-left)*fx+(down-left)*fy:other+(down-other)*(1-fx)+(right-other)*(1-fy);
   output[a+1]=0;output[a+3]=clamp(round(centimetres*.03+64),0,255);
  }
 }
 // Canvas rows run southward, mapUV runs northward. Swapping packed
 // pixels is independent of byte order and also handles odd heights.
 const rgba=new Uint32Array(output.buffer,output.byteOffset,w*h);
 for(let top=0,bottom=(h-1)*w;top<bottom;top+=w,bottom-=w){
  for(let k=0;k<w;k++){
   const value=rgba[top+k];rgba[top+k]=rgba[bottom+k];rgba[bottom+k]=value
  }
 }
 for(const tree of treeList){
  const cx=(tree.x+1500)*s-.5,cy=(840-tree.z)*h/2200-.5;
  const rad=max(.73,tree.h*s*(tree.type==='redwood'||tree.type==='poplar'?.186:tree.type==='pine'?.218:.348));
  for(let j=max(0,Math.ceil(cy-rad));j<=min(h-1,cy+rad);j++){
   for(let i=max(0,Math.ceil(cx-rad));i<=min(w-1,cx+rad);i++){
    const off=((i-cx)**2+(j-cy)**2)/rad**2;
    if(off>1)continue;
    const b=(j*w+i)*4+1;
    const crown=min(255,round(tree.h*7*(1-.31*off*off)));
    if(crown<=output[b])continue;
    output[b]=crown;
    // Away from roofs, R=0..4 (below the 2 m cutoff) and B are
    // available to store the direction back to the strongest stem.
    if(output[b-1]<5){
     output[b-1]=round(2+2*(i-cx)/rad);
     output[b+1]=round(127.5*(1+(cy-j)/rad));
    }
   }
  }
 }
 const data=new T.DataTexture(output,w,h,T.RGBAFormat);
 data.magFilter=data.minFilter=T.LinearFilter;data.needsUpdate=true;
 setU('uOcc',data);
}
// The rectangular sports hall plan includes a 6.18 m podium. Its curved
// glazing is set well behind the podium edge. A full-height rectangle would
// reflect a fictitious wall across both ends of the glass. Bake the vault
// contours from sports.js' 38 bays once, leaving the ray budget unchanged.
function stampVault(ctx,plan,tint){
 const b=bounds(plan),dx=plan[1][0]-plan[0][0],dz=plan[1][1]-plan[0][1];
 const len=hypot(dx,dz),c=dx/len,s=dz/len;
 const paint=(p,y)=>stamp(ctx,p,'rgb('+round(y*2.7)+',0,'+tint+')');
 paint(plan,6.18);
 // Inset by one full-resolution texel to allow for bilinear filtering.
 for(let k=0;k<5;k++){
  const rim=[],angle=Math.asin(k*.2);
  for(const side of [1,-1])for(let i=0;i<=19;i++){
   const t=angle+(PI-2*angle)*(side>0?i/19:1-i/19);
   const x=38.65*cos(t),z=side*(19.45+14.06*sin(t));
   rim.push([b.x+x*c-z*s,b.z+x*s+z*c]);
  }
  paint(rim,6.18+4.4*(k+1));
 }
}
const glazingGL=`
uniform sampler2D uOcc,uSurface;
float gradeOf(vec4 field){return (field.a*255.-64.)/3.;}
// Low quality keeps the silhouette of nearby trees and roofs with two
// filtered samples, without marching or shading the reflected surfaces.
float skylineMask(vec3 q){
 vec4 field=texture2D(uOcc,mapUV(q.xz));
 float h=q.y-gradeOf(field);
 float top=max(field.r*94.44,field.g*36.43);
 return smoothstep(1.7,3.9,top)*smoothstep(.19,1.84,h)*(1.-smoothstep(top-.91,top+1.25,h));
}
// Sparse tracing through the same campus footprint and canopy map used by
// weathering. Keep the reflected detail aligned to the pane's tangent, so
// looking down a row of trees does not smear all leaves along a diagonal.
vec3 traceCourtyard(vec3 p,vec3 ref,vec2 side,vec3 sky){
 float range=4.6,transmit=1.;
 vec3 result=vec3(0.);
 for(int i=0;i<11;i++){
  range=range*1.28+1.85;
  vec3 q=p+ref*range;
  vec4 field=texture2D(uOcc,mapUV(q.xz));
  float h=q.y-gradeOf(field);
  if(h<.02){
   // The first marching step may be well beyond the foot of the door.
   // Project back onto the grade, and reuse the ground plan at that hit.
   float along=ref.y<-.02?clamp(range-h/ref.y,.02,range):range;
   vec2 uv=mapUV(p.xz+ref.xz*along);
   vec3 ground=texture2D(uSurface,uv,1.).rgb;
   if(uSeason>2.5)ground=mix(ground,vec3(.856,.891,.919),smoothstep(.028,.085,ground.g-ground.r));
   ground*=.43+.27*texture2D(uAO,uv).r;
   result+=transmit*ground*(1.-.75*uNight);
   return result;
  }
  float height=field.r*94.44,crown=field.g*36.43;
  vec2 wall=vec2(dot(q.xz,side),h);
  if(height>2.&&h<height){
   vec2 f=abs(fract(wall*vec2(.288,.273)+vec2(.13,.02))-.5);
   vec2 pane=1.-smoothstep(vec2(.23,.247),vec2(.335,.327),f);
   vec3 brick=mix(vec3(.67,.678,.65),vec3(.548,.334,.258),smoothstep(.428,.684,field.b));
   brick=mix(brick,vec3(.233,.32,.345),pane.x*pane.y*.91);
   float belt=smoothstep(.412,.48,f.y);
   vec3 lit=mix(brick*(.79-.142*belt),vec3(.087,.105,.148)+vec3(.246,.22,.163)*pane.x*pane.y,uNight);
   return result+transmit*mix(lit,uHaze,.34*smoothstep(26.,146.,range));
  }
  if(crown>1.6&&h<crown+1.5){
   vec2 offset=vec2(field.r*127.5-1.,field.b*2.-1.);
   float lateral=abs(dot(offset,vec2(ref.z,-ref.x)));
   float stem=(1.-smoothstep(.02,.084,lateral))*(1.-smoothstep(.49,.91,dot(offset,offset)));
   vec2 detail=texture2D(uGrain,wall*vec2(.019,.014)).rg;
   float leaf=no(wall*1.76)-.5;
   float high=h/crown+.27*leaf+.163*(detail.y-.5);
   // Bound the crown base in metres. At a filtered silhouette the sampled
   // tree is shorter, but its outer branches should not hang to the ground.
   float base=clamp(crown*.218,1.53,2.79)+.73*leaf+.54*(detail.y-.5);
   float alpha=smoothstep(base-.51,base+.52,h)*(1.-smoothstep(.867,1.065,high));
   alpha*=smoothstep(1.64,3.91,crown);
   alpha*=smoothstep(.068,.346,detail.x+.49*leaf);
   vec3 tint=leafPalette(mix(vec3(.068,.122,.063),vec3(.37,.466,.244),detail.y*.73+.26*leaf),.5+leaf);
   if(uSeason>2.5)alpha*=.48;
   float wood=stem*(1.-smoothstep(base+.31,base+1.7,h));
   tint=mix(tint,vec3(.19,.162,.123),wood);
   alpha=max(alpha,wood);
   result+=transmit*alpha*tint*(1.-.689*uNight);
   transmit*=1.-alpha;
   if(transmit<.024)return result;
  }
 }
 return result+sky*transmit;
}

// Physical span and orientation of one UV interval, including reversed box
// faces. The surface frame and UV axes coincide on vertical glazing.
vec2 windowPitch(vec2 co){
 vec2 du=dFdx(vUV),dv=dFdy(vUV);
 return (du*dFdx(co)+dv*dFdy(co))/max(du*du+dv*dv,vec2(.0000000001));
}
// A shallow view through windows on the exterior. These rooms are optical
// details only, never geometry or a second camera. Close shades sit just
// behind the pane; the ceiling and its lights recede several metres.
vec3 windowInterior(vec3 inside,vec2 co,vec2 ray,float dist,float seed,float lit,float coating,vec3 lamp,vec2 pitch,bool lobby){
 bool grid=vC.a*255.>19.5;
 bool mapped=grid||vPane>-.01;
 vec2 origin,halfSize;
 float openness=1.;
 if(lobby){
  // Doors, sidelights and transoms share one aperture. Their byte UVs
  // encode 64 steps per metre from the sill.
  origin=vUV/64.-vec2(2.,1.64);
  halfSize=vec2(1.59,1.226);
 }else if(mapped){
  vec2 rel=grid?fract(vUV)-vec2(.5,.516):vUV-.5;
  origin=rel*pitch;
  halfSize=abs(pitch)*.5;
  if(grid){
   float m=floor(vC.a*255.+.5);
   vec2 shape=m==23.?vec2(.265,.322):m==22.?vec2(.479,.368):m==21.?vec2(.334,.309):vec2(.306,.301);
   halfSize=abs(pitch)*(shape-.017);
  }
 }else{
  // Custom polygon faces do not carry UVs. Continue the same room across
  // the glass above the entrance instead of treating each transom as a room.
  float grade=gradeOf(texture2D(uOcc,mapUV(vP.xz)));
  halfSize=vec2(2.02,1.91);
  origin=(fract((co-vec2(.0,grade+.59))/(2.*halfSize))-.5)*2.*halfSize;
 }
 vec2 halfRoom=max(vec2(1.38,1.54),halfSize+vec2(.61,.414));
 vec2 reach=max(vec2(.0),halfRoom-sign(ray)*origin)/max(vec2(.01),abs(ray));
 float back=3.75+seed*1.83;
 float depth=min(min(reach.x,reach.y),back);
 vec2 hit=origin+ray*depth;
 float ceiling=step(.01,ray.y)*smoothstep(-.081,.081,min(back,reach.x)-reach.y);
 float endWall=smoothstep(-.12,.12,min(reach.x,reach.y)-back);
 float edge=max(.009,.003*dist);
 float skirting=1.-smoothstep(.12-edge,.12+edge,abs(hit.y+halfRoom.y-.128));
 float frame=smoothstep(.52-edge,.52+edge,abs(hit.x))*
             (1.-smoothstep(.69-edge,.69+edge,abs(hit.x)));
 float jamb=endWall*frame*(1.-smoothstep(.48,.59,hit.y));
 vec3 room=inside*(.728+.25*endWall+.427*ceiling-.238*skirting-.185*jamb);
 room*=1.-.211*smoothstep(.0,back,depth);
 vec2 shape=abs(fract(vec2(hit.x/2.42+.5,depth*.49))-.5)*vec2(2.42,2.04);
 vec2 panel=1.-smoothstep(vec2(.50,.124)-edge,vec2(.5,.124)+edge,shape);
 room+=lamp*panel.x*panel.y*ceiling*(.239*(1.-.88*uNight)+lit*.683);
 if(lobby){
  // Recessed light strips on the walls and the dark rear doorway.
  float post=mix(abs(depth-2.71),abs(hit.x),endWall)-1.139;
  float trim=(1.-smoothstep(1.342,1.487,abs(hit.y)))*(1.-ceiling);
  float strip=1.-smoothstep(.023-edge,.023+edge,abs(post));
  room*=1.-.472*trim*endWall*(1.-smoothstep(.727,.783,abs(hit.x)));
  room+=lamp*trim*(.634*strip+.114*(1.-smoothstep(.0,.21,abs(post))));
 }
 if(mapped&&halfSize.y>.76&&halfSize.y<1.78&&halfSize.x>.575&&coating<.46){
  vec2 cloth=origin+ray*.116;
  float hem=halfSize.y*(.99-1.392*fract(seed*4.27));
  float blind=smoothstep(.641,.81,seed)*smoothstep(hem-edge,hem+edge,cloth.y);
  float slat=.91+.086*sin(cloth.y*109.)*(1.-smoothstep(7.,24.,dist));
  float span=halfSize.x*mix(.676,.898,fract(seed*13.));
  float drape=(1.-smoothstep(.174,.312,seed))*smoothstep(span-edge,span+edge,abs(cloth.x));
  float pleat=.86+.126*sin(cloth.x*41.)*(1.-smoothstep(17.,42.,dist));
  vec3 linen=mix(vec3(.529,.571,.563)*(1.-uNight*.73),lamp,.76*lit);
  room=mix(room,linen*slat,blind);
  room=mix(room,linen*pleat,drape);
  if(!grid){
   vec2 gap=halfSize-abs(origin+ray*.078);
   openness=.41+.59*smoothstep(-edge,.029+edge,min(gap.x,gap.y));
  }
 }
 return mix(inside,room*openness,1.-smoothstep(34.,84.,dist));
}
vec3 glassTone(vec3 base,vec3 rd,vec3 n,vec3 p,float st){
 if(uIndoor>.5)return mix(base*1.1,vec3(.77,.87,.94),.24);
 vec2 side=vec2(n.z,-n.x),co=vec2(dot(p.xz,side),p.y);
 float dist=length(cameraPosition-p);
 float view=clamp(abs(dot(rd,n)),.0,1.);
 float fres=pow(1.-view,4.);
 bool detail=uLow<.5&&uReflection<.5;
 bool grid=vC.a*255.>19.5;
 bool atrium=abs(vC.a*255.-17.)<.5;
 bool lobby=abs(vC.a*255.-5.)<.5&&vPane<-.01&&vUV.x>20.&&vUV.y>0.;
 vec2 pitch=vec2(.0);
 if(abs(n.y)<.24&&(vPane>-.01||(grid&&detail&&dist<84.)))pitch=windowPitch(co);
 // Face-built windows have no instance identifier. The material is constant
 // over each sheet, unlike a square world grid that can cut a pane in two.
 if(vPane<-.01&&vC.a*255.<5.5)st=fract(dot(floor(vC.rgb*255.+.5),vec3(.41,.57,.21))+.093);
 // Coated glass has a cyan tint on the library ribbons and curtain walls.
 // Deep vertical slots receive less skylight than the wide curtain panes.
 float coating=0.,slot=0.;
 if(vC.a*255.<5.5){
  coating=smoothstep(.107,.132,vC.g-vC.r)*smoothstep(.373,.414,vC.g)*(1.-smoothstep(.062,.079,vC.b-vC.g));
  if(vPane<-.01)coating*=.43+.57*smoothstep(.505,.555,vC.g);
  slot=(1.-smoothstep(.91,1.145,abs(pitch.x)))*smoothstep(2.64,2.93,abs(pitch.y))*coating;
  coating*=1.-slot;
 }
 if(lobby){coating=0.;st=.73;}
 // Keep the sports hall's existing continuous gallery and night lighting.
 if(atrium){coating=.424;st=.48;}
 vec3 ref=reflect(rd,n);
 vec2 tilt=vec2(st-.5,fract(st*16.91)-.5);
 if(detail&&dist<76.)tilt+=.33*(texture2D(uGrain,co*.0017).rg-.5)*(1.-smoothstep(37.,76.,dist));
 ref=normalize(ref+vec3(side.x*tilt.x,tilt.y,side.y*tilt.x)*.018);
 vec3 sky=skyReturn(ref);
 float floorMix=1.-smoothstep(-.134,.052,ref.y);
 sky=mix(sky,vec3(.275,.334,.288)*(1.-.71*uNight),floorMix);
 vec3 reflected=sky;
 if(detail&&dist<160.&&ref.y<.79){
  vec3 nearby=traceCourtyard(p,ref,side,sky);
  reflected=mix(sky,nearby,(1.-smoothstep(89.,160.,dist))*(1.-smoothstep(.68,.79,ref.y)));
 }else if(uLow>.5&&uReflection<.5&&dist<56.&&ref.y<.48){
  float mask=max(skylineMask(p+ref*11.6),.77*skylineMask(p+ref*29.8));
  mask*=(1.-smoothstep(32.,56.,dist))*(1.-smoothstep(.33,.48,ref.y));
  reflected=mix(sky,vec3(.194,.246,.228)*(1.-.72*uNight),.733*mask);
 }
 float lit=mix(smoothstep(.365,.629,st),.54+.41*st,coating)*min(1.,uNight+.42*uEvening);
 vec3 lamp=mix(vec3(1.,.754,.47),vec3(.992,.957,.889),smoothstep(.276,.854,fract(st*6.36)));
 vec3 inside=base*vec3(.344,.418,.461)*(.377+.799*st)*(1.-.68*uNight);
 inside+=lamp*lit*(.697+.233*st);
 if(lobby){
  inside=vec3(.217,.242,.235)*(1.+.51*uNight);
  lamp=vec3(.923,.987,.946);
  lit=.71;
 }
 if(!atrium&&uReflection<.5&&(detail||lobby)&&dist<84.&&abs(n.y)<.24){
  vec2 ray=vec2(dot(rd.xz,side),rd.y)/max(.195,view);
  inside=windowInterior(inside,co,ray,dist,st,lit,coating,lamp,pitch,lobby);
 }else if(!detail&&vPane>-.01&&coating<.46&&abs(pitch.x)>1.15&&abs(pitch.y)>1.52&&abs(pitch.y)<3.56){
  float hem=.995-.696*fract(st*4.27);
  float blind=smoothstep(.641,.81,st)*smoothstep(hem-.035,hem+.035,pitch.y<0.?1.-vUV.y:vUV.y);
  inside=mix(inside,mix(vec3(.529,.571,.563)*(1.-uNight*.73),lamp,.76*lit),blind);
 }
 float amount=lobby?.207:mix(.302+.141*st,.821,coating);
 amount=mix(amount,.946,fres)*(1.-.623*uNight);
 vec3 tint=mix(vec3(.772,.944,1.036),vec3(.793,1.012,1.121),coating);
 vec3 gl=mix(inside,reflected*tint,amount);
 float glint=pow(max(0.,dot(ref,uSun)),391.);
 gl+=uDirect*.48*glint*(1.-uNight);
 return gl*(1.-.688*slot);
}
`;
