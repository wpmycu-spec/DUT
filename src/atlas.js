// Compact skyline proxy for window reflections. The north-south orientation
// matches mapUV used by the DEM. R roof height, G crown height, B wall palette,
// A terrain elevation. One alpha step is 1/3 m up to 43 m, then 5/3 m.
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
  if(item.roofSections){
   // Bake the stepped roof profile once. The tall bar and the low
   // lecture halls no longer cast the same silhouette into the glass.
   for(const [outline,top] of item.roofSections){
    const {x,z}=bounds(outline),level=clamp(round((top-terrain(x,z))*2.7),0,255);
    stamp(ctx,outline,'rgb('+level+',0,'+tint+')');
   }
   continue;
  }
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
   // Retain the original 1/3 m precision in the streets. Above 43 m
   // trade precision for range so the high slopes don't clip at 63.7 m.
   const level=centimetres<=4300?64+centimetres*.03:193+(centimetres-4300)*.006;
   output[a+1]=0;output[a+3]=clamp(round(level),0,255);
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
 reg('uDisplay',shopInteriors());
}
// Two streetside interiors, each split into a back wall and a transparent
// row of furnishings. Independent sampling depths keep the view continuous
// across all the door leaves as a pedestrian approaches from either side.
function shopInteriors(){
 const scale=compactMaps?.5:1,c=makeCanvas(768*scale,512*scale),g=c.getContext('2d');
 const r=randomSeed(2656);
 g.scale(scale,scale);
 const slab=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
 function tone(x,y,w,h,a,b){
  const k=g.createLinearGradient(x,y,x+w,y+h);k.addColorStop(0,a);k.addColorStop(1,b);return k
 }
 function pool(x,y,radius,color){
  const k=g.createRadialGradient(x,y,0,x,y,radius);
  k.addColorStop(0,color);k.addColorStop(1,'rgba(255,180,86,0)');
  slab(x-radius,y-radius,radius*2,radius*2,k)
 }
 function coffeeBar(x,i){
  // Dark menu slates alternate with backlit shelves of beans and cups.
  slab(x+4,18,92,89,tone(x,0,96,0,'#503727','#a27045'));
  if(i%3===1){
   slab(x+8,25,84,43,'#d9b27b');slab(x+10,27,80,39,'#223335');
   g.fillStyle='#ffe6ad';g.font='bold 10px Georgia,serif';
   g.fillText('1949  COFFEE',x+14,40,72);
   for(let j=0;j<4;j++){
    slab(x+16,46+j*4,28+floor(r()*16),1,'#e8dcc2');
    slab(x+73,46+j*4,9,1,'#e9c399')
   }
  }else for(const y of [43,65]){
   for(let j=0;j<6;j++){
    const a=x+10+13*j,h=y===43?12+floor(4*r()):6;
    slab(a,y-h,10,h,y===43?(j%3?'#be864d':'#48675f'):'#e8dccb');
    slab(a+2,y-h+2,6,2,'#fff1c1');
    slab(a+1,y-1,9,1,'#513424')
   }
   slab(x+5,y,90,3,'#322720');slab(x+6,y+3,88,1,'#ffdb8c')
  }
  slab(x+4,79,92,28,'#533727');slab(x+4,77,92,2,'#ffc886')
 }
 function espresso(x){
  // Oak counter, two-group machine, hopper, stacked porcelain.
  slab(x-78,80,156,31,'#5e3929');
  for(let j=-76;j<76;j+=5)slab(x+j,82,3,27,j%3?'#855237':'#a46c42');
  slab(x-81,78,162,4,'#e4c49b');slab(x-78,82,156,2,'#432d22');
  slab(x-43,58,54,20,tone(x-43,0,54,0,'#b09670','#43352c'));
  slab(x-38,65,44,11,'#29292a');slab(x-43,59,54,2,'#dfc39d');
  for(const a of [-33,-14]){
   slab(x+a,65,9,3,'#c5bfa8');slab(x+a+6,66,12,2,'#211e1d');
   slab(x+a,71,8,5,'#fff2d8')
  }
  slab(x+17,60,13,18,'#242622');slab(x+15,51,17,11,'#775334');
  slab(x+14,50,19,2,'#292a25');slab(x+18,53,2,7,'#c0a077');
  for(let j=0;j<3;j++)for(let k=0;k<=j;k++)slab(x+41+10*j,72-5*k,8,5,'#ffebc9')
 }
 function planter(x){
  for(let k=0;k<28;k++){
   const a=(r()-.5)*1.68,len=14+r()*24;
   g.fillStyle=pick(['#526045','#244034','#6a7845','#3e522d'],r);
   g.beginPath();g.ellipse(x+sin(a)*len*.64,90-cos(a)*len*.64,2+r()*3,len*.78,a,0,TAU);g.fill()
  }
  slab(x-10,90,20,22,tone(x-10,0,20,0,'#b69776','#624d40'));
  slab(x-11,89,22,3,'#c09d74')
 }
 for(let row=0;row<4;row++){
  g.save();g.translate(0,row*128);g.beginPath();g.rect(0,0,768,128);g.clip();
  const dining=row>=2,near=row%2;
  if(!near){
   slab(0,0,768,128,tone(0,0,0,128,dining?'#be8957':'#b5b7a3',dining?'#553424':'#364747'));
   slab(0,87,768,41,'#3d3028');
   for(let i=0;i<8;i++){
    const x=i*96;
    if(dining){
     // Walnut battens framing a recessed linen panel above the banquette.
     for(let j=0;j<15;j++)slab(x+j*6+3,13,4,95,j%3?'#67432e':'#865731');
     slab(x+12,23,72,53,'#3f2d24');
     slab(x+15,26,66,47,tone(0,26,0,47,'#deb77e','#99754d'));
     // A continuous panorama in muted greens behind the framed linen.
     for(let k=0;k<3;k++){
      g.beginPath();g.moveTo(x+15,73);
      for(let j=0;j<=66;j+=3){
       const t=(x+j)*.057+k;
       g.lineTo(x+15+j,46+8*k+7*sin(t*.73)+4*cos(t*1.94)+r()*2)
      }
      g.lineTo(x+81,73);g.fillStyle=['#a28561','#786342','#424637'][k];g.fill()
     }
     slab(x+5,81,86,24,'#673721');
     slab(x+4,80,88,2,'#cf9964')
    }else{
     coffeeBar(x,i)
    }
    slab(x,15,4,92,'#443a2f');
    pool(x+48,16,57,'#ffe8afb5');
    slab(x+4,14,88,2,'#fff0bf')
   }
   slab(0,107,768,9,'#231d1b')
  }else for(let i=0;i<4;i++){
   const x=i*192+96;
   if(dining||i===1){
    // A pair of chairs, narrow trestles and a glazed tea service.
    for(const s of [-1,1]){
     const a=x+s*55;
     for(const t of [-16,16])slab(a+t,89,3,23,'#422b1e');
     slab(a-16,77,34,17,tone(0,77,0,17,i%2?'#9b452f':'#64725b','#462f25'));
     slab(a-17,77,36,1,'#c68149');
     slab(x+s*34,87,4,26,'#38251a');
     slab(x+s*19-4,80,8,4,'#eedaba');
    }
    slab(x-52,84,104,4,'#754326');slab(x-53,83,106,1.3,'#e2ad69');
    slab(x-5,77,10,6,'#e4cfb3');slab(x-3,76,6,2,'#fff3d2')
   }else{
    espresso(x)
   }
   for(const side of [-1,1]){
    const a=x+side*42,y=(i%2?35:30)+side*3;
    slab(a-1,4,2,y-4,'#362d25');
    pool(a,y,29,'#ffe5ab99');
    g.fillStyle=tone(a-14,y,28,0,'#bf7e44','#5d321c');g.beginPath();
    g.ellipse(a,y,14,8,0,PI,TAU);g.fill();
    g.fillStyle='#fff2ba';g.beginPath();g.ellipse(a,y,14,2.4,0,0,TAU);g.fill()
   }
  }
  if(near)for(const x of [211,557])planter(x);
  g.restore()
 }
 const tex=canvasTex(c,false,2);
 tex.wrapS=T.RepeatWrapping;tex.premultiplyAlpha=true;
 return tex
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
uniform float uLevel;
// Sky visibility across a courtyard, using the same low skyline as the
// windows. Sample away from the wall itself. A tree obscures only a
// fraction of the hemisphere and admits more skylight after leaf fall.
float courtyardMask(vec3 p,vec2 stepOut){
 vec4 field=textureLod(uOcc,mapUV(p.xz+stepOut),0.);
 float level=p.y-gradeOf(field);
 float roof=smoothstep(1.2,11.8,94.44*field.r-level);
 float crown=smoothstep(1.1,7.8,36.43*field.g-level);
 // A room sees the same thinning crown as the pedestrian outside.
 return max(roof,crown*mix(.53,.19,uGrowth.w));
}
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
vec3 traceCourtyard(vec3 p,vec3 ref,vec2 side,vec3 sky,float dist){
 // Each ray can hit a different roof or return early. Keep texture
 // derivatives out of this divergent loop, including the grain samples.
 float range=4.6,transmit=1.;
 float angular=1.12/max(96.,uLevel);
 vec3 result=vec3(0.);
 for(int i=0;i<11;i++){
  range=range*1.28+1.85;
  vec3 q=p+ref*range;
  vec4 field=textureLod(uOcc,mapUV(q.xz),0.);
  float h=q.y-gradeOf(field);
  // The glass and the reflected object both contribute to the distance
  // spanned by a pixel. Resolve partial hits front to back; a single
  // coarse roof sample must not switch the entire pixel from wall to sky.
  float footprint=(dist+range)*angular;
  float edge=min(.93,.126+.022*max(.0,h)+.73*footprint);
  if(h<edge){
   // The first marching step may be well beyond the foot of the door.
   // Project back onto the grade, and reuse the ground plan at that hit.
   float backtrack=clamp(-h/max(.02,-ref.y),.0,range-.02);
   float along=range-backtrack*smoothstep(.0,.056,-ref.y);
   vec2 uv=mapUV(p.xz+ref.xz*along);
   vec3 ground=textureLod(uSurface,uv,1.).rgb;
   if(uSeason>2.5)ground=mix(ground,vec3(.856,.891,.919),snowLoad()*smoothstep(.028,.085,ground.g-ground.r));
   ground*=.43+.27*textureLod(uAO,uv,0.).r;
   float cover=1.-smoothstep(-edge,edge,h);
   // Under a low sill the glass catches the same pools of street light
   // as the paving outside. Sample the grade intersection, not the pane.
   ground*=1.-.75*uNight;
   if(uFineLight>.5&&uNight>=.01)ground+=lampSpill(textureLod(uStreet,uv,0.).rgb)*(.21+ground);
   result+=transmit*cover*ground;
   transmit*=1.-cover;
   if(transmit<.004)return result;
  }
  float height=field.r*94.44,crown=field.g*36.43;
  vec2 wall=vec2(dot(q.xz,side),h);
  if(height>1.63&&h<height+edge){
   float cover=smoothstep(1.63,2.36,height)*smoothstep(-edge,edge,height-h);
   vec2 bay=wall*vec2(.288,.273)+vec2(.13,.02);
   vec2 f=abs(fract(bay)-.5);
   float width=min(.14,.124*footprint);
   vec2 pane=1.-smoothstep(vec2(.23,.247)-width,vec2(.335,.327)+width,f);
   vec3 brick=mix(vec3(.67,.678,.65),vec3(.548,.334,.258),smoothstep(.428,.684,field.b));
   brick=mix(brick,vec3(.233,.32,.345),pane.x*pane.y*.91);
   float belt=smoothstep(.412,.48,f.y);
   vec3 lit=mix(brick*(.79-.142*belt),vec3(.087,.105,.148),uNight);
   if(uNight>.001){
    // Resolve nearby rooms in the opposite building. At distance return
    // their average light instead of a row of flickering pinpoints.
    float seed=hash12(floor(bay));
    float falloff=1.-smoothstep(.32,1.08,footprint);
    float level=smoothstep(.36,.64,seed)*(1.08-.29*smoothstep(.13,.315,f.y));
    vec3 lamp=mix(vec3(.574,.354,.167),vec3(.428,.483,.537),smoothstep(.26,.87,fract(seed*6.36)));
    lit+=mix(vec3(.246,.22,.163),lamp*level,falloff)*pane.x*pane.y*uNight;
   }
   result+=transmit*cover*mix(lit,uHaze,.34*smoothstep(26.,146.,range));
   transmit*=1.-cover;
   if(transmit<.004)return result;
  }
  if(crown>1.6&&h<crown+1.5){
   vec2 offset=vec2(field.r*127.5-1.,field.b*2.-1.);
   float lateral=abs(dot(offset,vec2(ref.z,-ref.x)));
   float stem=(1.-smoothstep(.02,.084,lateral))*(1.-smoothstep(.49,.91,dot(offset,offset)));
   float lod=log2(max(1.,8.4*footprint));
   vec2 detail=textureLod(uGrain,wall*vec2(.019,.014),lod).rg;
   float leaf=textureLod(uGrain,wall*(1.76/512.),max(.0,lod-2.25)).r-.5;
   float high=h/crown+.27*leaf+.163*(detail.y-.5);
   // Bound the crown base in metres. At a filtered silhouette the sampled
   // tree is shorter, but its outer branches should not hang to the ground.
   float base=clamp(crown*.218,1.53,2.79)+.73*leaf+.54*(detail.y-.5);
   float alpha=smoothstep(base-.51,base+.52,h)*(1.-smoothstep(.867,1.065,high));
   alpha*=smoothstep(1.64,3.91,crown);
   alpha*=smoothstep(.068,.346,detail.x+.49*leaf);
   vec3 tint=leafPalette(mix(vec3(.068,.122,.063),vec3(.37,.466,.244),detail.y*.73+.26*leaf),.5+leaf);
   alpha*=1.-.52*uGrowth.w;
   float wood=stem*(1.-smoothstep(base+.31,base+1.7,h))*smoothstep(1.6,2.27,crown);
   tint=mix(tint,vec3(.19,.162,.123),wood);
   alpha=max(alpha,wood);
   result+=transmit*alpha*tint*(1.-.689*uNight);
   transmit*=1.-alpha;
   if(transmit<.004)return result;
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
// Area of a thin luminous strip covered by a pixel. A subpixel tube
// should get dimmer, not grow into a wider white bar on the upper floors.
float tubeCover(float offset,float radius,float pixel){
 return clamp((radius+.5*pixel-abs(offset))/pixel,.0,min(1.,2.*radius/pixel));
}
// A shallow view through windows on the exterior. These rooms are optical
// details only, never geometry or a second camera. Close shades sit just
// behind the pane; the ceiling and its lights recede several metres.
vec3 windowInterior(vec3 inside,vec2 co,vec2 ray,float dist,float seed,float lit,float coating,vec3 lamp,vec2 pitch,bool lobby,bool ribbon){
 float openness=1.;
 #ifdef PRIMITIVE
 // Every instanced pane has its own UV rectangle and vertex seed.
 const bool grid=false,mapped=true;
 vec2 origin=(vUV-.5)*pitch,halfSize=abs(pitch)*.5;
 #else
 bool grid=vC.a*255.>19.5;
 bool mapped=grid||vPane>-.01;
 vec2 origin,halfSize;
 bool foyer=abs(vC.a*255.-46.)<.5;
 if(foyer){
  vec2 front=gradLocal(vP.xz-uGradPorch.xz);
  origin=vec2(front.x,vP.y-uGradPorch.y-3.37)+ray*(front.y-.134);
  halfSize=vec2(5.095,2.956);
 }else if(lobby){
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
 #endif
 vec2 halfRoom=max(vec2(1.38,1.54),halfSize+vec2(.61,.414));
 vec2 reach=max(vec2(.0),halfRoom-sign(ray)*origin)/max(vec2(.01),abs(ray));
 if(ribbon){
  // A corridor continues through the mullions. Wrap the rear wall after
  // intersecting it, so adjacent panes never project separate side walls.
  origin.x=co.x;
  halfRoom.x=2.46;
  reach.x=10.;
  seed=.62;
 }
 float back=3.75+seed*1.83;
 float depth=min(min(reach.x,reach.y),back);
 vec2 hit=origin+ray*depth;
 if(ribbon)hit.x=mod(hit.x+halfRoom.x,2.*halfRoom.x)-halfRoom.x;
 float feather=.081;
 #ifndef PRIMITIVE
 // Project the pixel footprint onto the ceiling as the viewing angle
 // flattens. A fixed edge leaves the rear row of lights shimmering.
 if(foyer)feather=max(feather,dist*(.84/max(96.,uLevel))/max(.12,abs(ray.y)));
 #endif
 float ceiling=step(.01,ray.y)*smoothstep(-feather,feather,min(back,reach.x)-reach.y);
 float endFeather=max(.12,feather);
 float endWall=smoothstep(-endFeather,endFeather,min(reach.x,reach.y)-back);
 float edge=max(.009,.003*dist);
 float skirting=1.-smoothstep(.12-edge,.12+edge,abs(hit.y+halfRoom.y-.128));
 float frame=smoothstep(.52-edge,.52+edge,abs(hit.x))*
             (1.-smoothstep(.69-edge,.69+edge,abs(hit.x)));
 float jamb=endWall*frame*(1.-smoothstep(.48,.59,hit.y));
 vec3 room=inside*(.728+.25*endWall+.427*ceiling-.238*skirting-.185*jamb);
 room*=1.-.211*smoothstep(.0,back,depth);
 // Estimate the footprint in metres on planes behind the window. The
 // pixel grows at grazing angles and at the back of the room. Avoid
 // taking derivatives across a pane boundary or a different room.
 float pixel=clamp((dist+depth)*(1.12/max(96.,uLevel))*sqrt(1.+dot(ray,ray)),.009,.43);
 if(lobby||uFineLight<.5){
  vec2 shape=abs(fract(vec2(hit.x/2.42+.5,depth*.49))-.5)*vec2(2.42,2.04);
  vec2 panel=1.-smoothstep(vec2(.50,.124)-edge,vec2(.5,.124)+edge,shape);
  room+=lamp*panel.x*panel.y*ceiling*(.239*(1.-.88*uNight)+lit*.683);
  #ifndef PRIMITIVE
  if(foyer){
   // Reproject the second set of doors behind the entrance. The rails,
   // panelling and ceiling lights run through all twelve front bays.
   float height=hit.y+halfRoom.y;
   float rear=endWall*(1.-ceiling);
   float span=1.-smoothstep(2.06-pixel,2.06+pixel,abs(hit.x));
   float sill=1.-smoothstep(3.16-pixel,3.16+pixel,height);
   float pane=rear*span*sill;
   float vertical=abs(mod(hit.x+.509,1.018)-.509);
   float rail=min(vertical,abs(height-2.36));
   float high=smoothstep(.0,5.7,height);
   float above=smoothstep(3.37-pixel,3.37+pixel,height);
   float skirting=tubeCover(height-.14,.13,pixel);
   float edgeLight=1.-smoothstep(.0,.76,abs(abs(hit.x)-2.48));
   room*=.74+.38*high-.23*skirting;
   room*=1.-rear*(.164*tubeCover(height-3.44,.126,pixel)+.13*above);
   vec3 hall=mix(vec3(.091,.142,.148),vec3(.306,.277,.212),uNight);
   hall*=.76+.42*high-.46*tubeCover(rail,.045,pixel);
   room=mix(room,hall,pane);
   float returnWall=1.-smoothstep(2.83,3.33,height);
   float edge=abs(hit.x)-2.48;
   room+=lamp*rear*returnWall*(.16*edgeLight+.66*tubeCover(edge,.028,pixel))*(.21+.79*uNight);
   // Diffuse reflection of the opal panels in the polished stone.
   float floorLight=(1.-smoothstep(.0,.23,height))*(1.-endWall);
   room+=lamp*floorLight*(.076+.19*(1.-smoothstep(.11,.78,shape.x)))*lit;
  }else if(lobby){
   // Recessed light strips on the walls and the dark rear doorway.
   float post=mix(abs(depth-2.71),abs(hit.x),endWall)-1.139;
   float trim=(1.-smoothstep(1.342,1.487,abs(hit.y)))*(1.-ceiling);
   float strip=1.-smoothstep(.023-edge,.023+edge,abs(post));
   room*=1.-.472*trim*endWall*(1.-smoothstep(.727,.783,abs(hit.x)));
   room+=lamp*trim*(.634*strip+.114*(1.-smoothstep(.0,.21,abs(post))));
  }
  #endif
 }else{
  // The light on the ceiling falls off towards the desks. Cool daylight
  // enters at the front, warm bounce stays low on the rear wall.
  float high=smoothstep(-.83,1.29,hit.y);
  float light=lit+.112*(1.-uNight);
  float wiring=fract(seed*4.87+.173);
  float side=1.-smoothstep(.0,.41,halfRoom.x-abs(hit.x));
  room*=mix(vec3(.818,.735,.687),vec3(1.15,1.167,1.201),high);
  room*=1.-.164*side*(endWall+ceiling);
  room+=lamp*light*(.079+.089*wiring)*high;
  // Suspend a strip below the soffit. Intersect its plane independently
  // of the back wall, and let the side walls occlude it on an oblique view.
  float row=1.47+1.39*wiring;
  vec2 tube=origin+ray*row;
  if(ribbon)tube.x=mod(tube.x+1.81,3.62)-1.81;
  float line=halfRoom.y-.218-tube.y;
  float reachLight=smoothstep(row-.16,row+.16,depth);
  float along=abs(tube.x+.58*(wiring-.5));
  float lengthwise=1.-smoothstep(.548-pixel,.682+pixel,along);
  float core=tubeCover(line,.047,pixel)*lengthwise;
  float pool=(1.-smoothstep(.01,.52,abs(line)))*(1.-smoothstep(.37,1.48,along));
  room+=mix(lamp,vec3(1.),.23)*light*reachLight*(1.29*core+.207*pool);
  if(mapped&&!ribbon&&dist<59.&&halfSize.x>.51&&halfSize.y>.68){
   // The foreground shelf and task lamp are much closer than the wall.
   // Keep their silhouette anchored to the room as the viewer walks past.
   float front=.72+.64*wiring;
   vec2 desk=origin+ray*front;
   desk.y+=halfRoom.y-1.015;
   desk.x-=halfSize.x*(1.24*fract(seed*9.29)-.62);
   float visible=(1.-smoothstep(28.,59.,dist))*smoothstep(front-.14,front+.14,depth);
   float shelf=(1.-smoothstep(-pixel,pixel,desk.y))*(1.-smoothstep(.69,.78+pixel,abs(desk.x)));
   float post=tubeCover(desk.x,.016,pixel)*(1.-smoothstep(.37-pixel,.4+pixel,desk.y));
   float shade=max(abs(desk.x)-.164+.38*(desk.y-.37),abs(desk.y-.418)-.057);
   float cone=1.-smoothstep(.0,.56,abs(desk.x)+.68*abs(desk.y-.37));
   float on=smoothstep(.23,.64,wiring)*visible;
   room*=1.-.73*max(visible*shelf,on*post);
   room+=vec3(1.135,.693,.291)*on*light*(.39*cone+.94*(1.-smoothstep(-pixel,pixel,shade)));
  }
 }
 if(mapped&&!ribbon&&halfSize.y>.76&&halfSize.y<1.78&&halfSize.x>.575&&coating<.46){
  vec2 cloth=origin+ray*.116;
  float hem=halfSize.y*(.99-1.392*fract(seed*4.27));
  float blind=smoothstep(.641,.81,seed)*smoothstep(hem-edge,hem+edge,cloth.y);
  float slat=.86+.097*sin(cloth.y*109.)*(1.-smoothstep(.016,.033,pixel));
  float span=halfSize.x*mix(.676,.898,fract(seed*13.));
  float drape=(1.-smoothstep(.22,.47,fract(seed*3.47)))*smoothstep(span-edge,span+edge,abs(cloth.x));
  float pleat=.72+.164*sin(cloth.x*41.)*(1.-smoothstep(.037,.092,pixel));
  vec3 linen=mix(vec3(.529,.571,.563)*(1.-uNight*.73),lamp,.76*lit);
  linen*=1.-.31*smoothstep(.58,1.,abs(cloth.x)/halfSize.x);
  room=mix(room,linen*slat,.76*blind);
  room=mix(room,linen*pleat,drape);
  if(!grid){
   vec2 gap=halfSize-abs(origin+ray*.078);
   openness=.41+.59*smoothstep(-edge,.029+edge,min(gap.x,gap.y));
  }
 }
 return mix(inside,room*openness,1.-smoothstep(34.,84.,dist));
}
// The six narrow windows on each side are paired on the same centres as
// lingxi(). Use one light level per opening on both the pane and its reveal.
vec3 readingRecess(float x,float h){
 float outer=x<.0?36.33:37.81,span=outer-18.65;
 float along=(outer-abs(x)-1.758)/span-.0595;
 float pair=clamp(floor(along/.311+.5),.0,2.);
 float dx=along-pair*.311;
 float row=floor((h-5.03)/4.117+.5);
 float id=2.*pair+step(.0,dx)+(x<.0?.0:6.);
 float light=hash12(vec2(id,row+7.39));
 return vec3(abs(abs(dx)-.0595)*span,h-5.03-row*4.117,light);
}
#ifndef PRIMITIVE
// Lingxi's east curtain spans thirteen panes but encloses a single reading
// room per storey. Project continuous ceiling lights, posts and desks at
// different depths, leaving the real opening sashes and transoms in front.
vec3 readingGlass(vec2 pos,vec2 slope,vec3 reflection,float fres,float dist){
 float floorIndex=floor((pos.y-3.539)/4.28);
 pos.y-=3.539+floorIndex*4.28;
 float aa=clamp(.41*length(fwidth(pos)),.016,.215);
 vec2 back=pos+slope*8.24;
 float ceiling=smoothstep(3.67-aa,3.89+aa,back.y);
 float zone=no(vec2(back.x*.137+41.82,floorIndex*13.742));
 vec3 lamp=mix(vec3(1.18,.837,.481),vec3(1.023,.987,.887),smoothstep(.234,.805,zone));
 vec3 tint=mix(vec3(.155,.265,.42),vec3(.253,.452,.61),smoothstep(.5,3.81,pos.y));
 vec3 room=mix(vec3(.262,.321,.367),lamp*(.507+.201*zone),smoothstep(.24,3.57,back.y));
 room=mix(room,lamp*(.531+.214*zone),ceiling);
 float beam=abs(mod(back.x+2.79,5.58)-2.79);
 room*=1.-.43*(1.-smoothstep(.097,.164+aa,beam))*(1.-ceiling);
 float strip=.0;
 for(int i=0;i<3;i++){
  float depth=1.87+2.533*float(i);
  vec2 q=pos+slope*depth;
  float run=abs(mod(q.x+2.37,4.74)-2.37);
  float gap=abs(q.y-3.704);
  float tube=(1.-smoothstep(.012,.099+aa,gap))*(1.-smoothstep(1.81,2.17,run));
  float circuit=hash12(vec2(floor((q.x+2.37)/4.74),floorIndex*3.+float(i)));
  strip+=(tube*(.822-.169*float(i))+.102*exp(-7.6*gap))*(.352+.648*smoothstep(.037,.459,circuit));
 }
 room+=lamp*strip*smoothstep(-.03,.085,slope.y);
 vec2 desk=pos+slope*2.74;
 float rail=abs(desk.y-1.18);
 float post=abs(mod(desk.x+3.722,7.444)-3.722);
 room*=.68+.32*smoothstep(.89-aa,1.16+aa,desk.y);
 room*=1.-.37*(1.-smoothstep(.09,.21+aa,post));
 room*=1.-.49*(1.-smoothstep(.021,.055+aa,rail));
 if(uLow<.5&&uReflection<.5&&dist<81.){
  // The tops of books on a low shelf appear at eye level on the steps.
  float book=hash12(vec2(floor(desk.x*11.47),floorIndex));
  float edge=1.-smoothstep(.91,.945,abs(fract(desk.x*.497)-.5)*2.);
  float volume=edge*(1.-smoothstep(.98-aa,1.02+aa,desk.y-.202*book));
  room*=1.-(.148+.22*book)*volume*(1.-smoothstep(27.,81.,dist));
 }
 float cool=mix(.557,.263,uNight);
 vec3 coat=mix(tint,reflection*vec3(.622,.84,1.112),.28);
 return mix(room,coat,mix(cool,.891,fres))+.143*tint;
}
#endif
#ifndef PRIMITIVE
uniform sampler2D uDisplay;
vec3 displayRoom(vec2 co,vec2 ray,float dist,bool dining){
 // Recover shopWindow's shared origin. The longest wall is 36 m, so
 // wrapping the horizontal datum every 42.67 m leaves the centre unique.
 float door=step(127.5,vUV.y);
 // The first-floor display spans less than 4 m above the pavement. Recover
 // the relative height in [-2,6) independently of the hillside elevation.
 float localY=mod(co.y-(vUV.y-128.*door)/16.+2.,8.)-2.;
 vec2 origin=vec2((mod(co.x*6.-vUV.x+128.,256.)-128.)/6.,localY);
 vec2 nearRow=origin+ray*(1.43+.3385*door);
 vec2 rear=origin+ray*(4.71+.3385*door);
 float footprint=.09*float(textureSize(uDisplay,0).x)/max(1.,uLevel);
 float mip=clamp(log2(max(.1,dist*footprint)*(1.+.51*length(ray))),.0,3.);
 float row=dining?.5:1.;
 vec2 h=clamp(114.-33.*vec2(rear.y,nearRow.y),8.5,119.5)/512.;
 vec3 wall=textureLod(uDisplay,vec2(rear.x/12.8,row-h.x),mip).rgb;
 vec4 display=textureLod(uDisplay,vec2(nearRow.x/12.8,row-.25-h.y),mip);
 float width=clamp(.002*dist,.01,.16);
 // A recessed passage lines up with the entrance. Evaluate the rear
 // doorway beyond its jamb, rather than painting a dark patch on a wall.
 float arch=max(abs(rear.x)-1.09,rear.y-2.46);
 vec2 farDoor=rear+ray*2.14;
 float recess=max(abs(farDoor.x)-.76,farDoor.y-2.16);
 vec3 passage=mix(vec3(.153,.144,.133),vec3(.41,.335,.227),smoothstep(-width,width,recess));
 passage+=vec3(.42,.298,.153)*(1.-smoothstep(.017,.073+width,abs(arch+.081)));
 vec3 room=mix(passage,wall,smoothstep(-width,width,arch));
 // Rays above and below the rear wall land on horizontal planes.
 float ceiling=smoothstep(3.13,3.26,rear.y);
 float floorHit=1.-smoothstep(-.03,.09,rear.y);
 if(ceiling+floorHit>.0){
  float reach=abs(3.21*step(1.,rear.y)-origin.y)/max(.003,abs(ray.y));
  vec2 slab=vec2(origin.x+ray.x*reach,reach-.3385*door);
  float band=abs(mod(slab.y+.18,3.2)-1.6);
  float glow=1.-smoothstep(.09,1.37,band);
  float pool=1.-smoothstep(.14,1.56,abs(mod(slab.x,3.2)-1.6));
  float strip=1.-smoothstep(.019,.065+width,band);
  room=mix(room,vec3(.405,.329,.256)+vec3(.686,.598,.415)*pool*(strip+.261*glow),ceiling);
  vec2 seam=abs(fract(slab/.78+.5)-.5);
  float line=(1.-smoothstep(.0,.024+width,min(seam.x,seam.y)))*(1.-smoothstep(.031,.124,width));
  vec3 tile=vec3(.385,.314,.246)*(.92+.36*glow-.22*line);
  tile*=1.-.58*glow*pool*smoothstep(2.7,3.5,abs(slab.x));
  room=mix(room,tile,floorHit);
 }
 // Keep the centre aisle open. The near row contains premultiplied
 // colour so the outlines of chairs and pendants filter into the wall.
 float aisle=max(smoothstep(3.15,3.25,abs(nearRow.x)),smoothstep(1.98,2.26,nearRow.y));
 float occupied=aisle*smoothstep(-.09,.04,nearRow.y)*(1.-smoothstep(3.16,3.32,nearRow.y));
 room=room*(1.-display.a*occupied)+display.rgb*occupied;
 vec3 light=vec3(.31,.247,.153)*smoothstep(.74,.947,room.g);
 return light+room*mix(vec3(.746,.767,.789),vec3(1.14,1.019,.908),uNight);
}
#endif
vec3 glassTone(vec3 base,vec3 rd,vec3 n,vec3 p,float st){
 if(uIndoor>.5)return mix(base*1.1,vec3(.77,.87,.94),.24);
 vec2 side=vec2(n.z,-n.x),co=vec2(dot(p.xz,side),p.y);
 float dist=length(cameraPosition-p);
 float view=clamp(abs(dot(rd,n)),.0,1.);
 float fres=pow(1.-view,4.);
 bool detail=uLow<.5&&uReflection<.5;
 #ifdef PRIMITIVE
 const bool grid=false,atrium=false,lobby=false;
 #else
 bool grid=vC.a*255.>19.5&&vC.a*255.<29.5;
 bool atrium=abs(vC.a*255.-17.)<.5;
 bool foyer=abs(vC.a*255.-46.)<.5;
 bool lobby=foyer||(abs(vC.a*255.-5.)<.5&&vPane<-.01&&vUV.x>20.&&vUV.y>0.);
 bool shop=abs(vC.a*255.-42.5)<.61;
 if(shop)st=.59;
 #endif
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
 vec3 sky=skyReturn(ref,true);
 // Put the sun on the sky side of the courtyard trace so the leaves and
 // opposite roof can occlude its image just as they occlude the clouds.
 float glint=pow(max(0.,dot(ref,uSun)),391.);
 if(detail)sky+=uDirect*glint*(1.-uNight)*(1.-uWeather.y)*(.98-.35*coating);
 // On the phone preset keep the sky visible in nearby high windows.
 // One filtered lookup uses the existing cloud sheet. No ray march.
 if(uLow>.5&&uShadowOn>.5&&uReflection<.5&&reflectedClouds(ref.y)&&dist<62.&&uNight<1.){
  vec3 cloud=textureLod(uCloud,.5+.5*skyUV(ref),2.).rgb;
  float weight=cloudAlpha(cloud.g,ref.y)*(1.-smoothstep(27.,62.,dist))*(1.-uNight);
  sky=mix(sky,mix(uHorizon,vec3(.96,.927,.855),.53*cloud.r),.78*weight);
 }
 float floorMix=1.-smoothstep(-.134,.052,ref.y);
 sky=mix(sky,vec3(.275,.334,.288)*(1.-.71*uNight),floorMix);
 vec3 reflected=sky;
 if(detail&&dist<160.&&ref.y<.79){
  vec3 nearby=traceCourtyard(p,ref,side,sky,dist);
  reflected=mix(sky,nearby,(1.-smoothstep(89.,160.,dist))*(1.-smoothstep(.68,.79,ref.y)));
 }else if(uLow>.5&&uReflection<.5&&dist<56.&&ref.y<.48){
  float mask=max(skylineMask(p+ref*11.6),.77*skylineMask(p+ref*29.8));
  mask*=(1.-smoothstep(32.,56.,dist))*(1.-smoothstep(.33,.48,ref.y));
  reflected=mix(sky,vec3(.194,.246,.228)*(1.-.72*uNight),.733*mask);
 }
 // Opaque backing on a shop fascia reflects passing trees and sky,
 // without lit ceilings or desks appearing behind the lettering.
 if(abs(vC.a*255.-40.)<.5)return base*(.48-.27*uNight)+reflected*(.248+.249*fres);
 float lit=mix(smoothstep(.365,.629,st),.54+.41*st,coating)*min(1.,uNight+.42*uEvening);
 float white=smoothstep(.276,.854,fract(st*6.36));
 vec3 lamp=mix(vec3(1.,.754,.47),vec3(.992,.957,.889),white);
 // The circuit seed also drives the existing spill on the street. Keep
 // its warm/cool ordering while separating tungsten and fluorescent light.
 float clear=0.;
 if(detail&&!lobby&&!atrium&&vC.a*255.<29.5){
  clear=(1.-smoothstep(.12,.24,abs(n.y)))*(1.-smoothstep(88.,160.,dist));
  lamp=mix(lamp,mix(vec3(1.154,.719,.367),vec3(.929,.978,1.056),white),clear);
 }
 // The original winter cards are fixed at blue hour or later. During
 // a moving sunset, bring the lamps in gradually instead of switching
 // every reading-room window to its night material on the same frame.
 float winterLight=uSeason>2.5?smoothstep(.01,.435,uNight)*(1.-uSeasonTurn):0.;
 bool winter=winterLight>.0;
 if(winter){
  vec2 delta=p.xz-uLingxiRoof.xy;
  if(abs(delta.x)<19.&&abs(delta.y)<41.&&vC.a*255.<5.5){
   vec2 q=lingxiLocal(delta);
   float y=p.y-uLingxiRoof.z+23.297;
   vec2 ray=lingxiLocal(rd.xz);
   vec2 slope=vec2(ray.x,rd.y)/max(.21,-ray.y);
   #ifndef PRIMITIVE
   if(abs(q.y+5.421)<.052&&abs(q.x)<10.989&&y>3.88&&y<20.34){
    return mix(reflected,readingGlass(vec2(q.x,y),slope,reflected,fres,dist),winterLight);
   }
   #endif
   if(q.y>.565&&q.y<.721&&abs(q.x)>18.65&&abs(q.x)<37.81&&y<23.36){
    vec3 bay=readingRecess(q.x,y);
    float tier=bay.y;
    float ceiling=smoothstep(.869,1.361,tier+2.483*slope.y);
    vec3 soft=mix(vec3(.824,.611,.369),vec3(1.21,1.017,.72),ceiling);
    soft*=.857+.133*st+.084*sin(tier*1.983);
    soft*=.432+.577*smoothstep(.066,.563,bay.z);
    soft*=mix(vec3(1.),vec3(.941,1.02,1.229),smoothstep(.67,.968,bay.z));
    return mix(reflected,mix(soft,reflected,.123+.39*fres),winterLight);
   }
  }
  // Keep the reading hall cooler than the lamps behind the recessed
  // windows. One seed per bay keeps the two sashes and curtains together.
  float warm=smoothstep(.27,.87,fract(st*6.36));
  vec3 warmLamp=mix(vec3(1.27,.766,.354),vec3(1.17,.941,.719),warm);
  lamp=mix(lamp,mix(warmLamp,vec3(1.022,1.014,.97),.88*coating),winterLight);
  float desk=mix(smoothstep(.32,.526,st),.45+.43*st,coating);
  lit=mix(lit,mix(desk,.787+.19*st,slot),winterLight);
 }
 bool ribbon=grid&&detail&&uFineLight>.5&&abs(vC.a*255.-22.)<.5;
 if(ribbon&&dist<84.){
  // Continuous stair and gallery glazing, including Xishan 19. Use the
  // physical storey centre rather than the UV row, which restarts at zero
  // for each landing. Retain distance averaging and per-pane reflections.
  float level=p.y-(fract(vUV.y)-.516)*pitch.y;
  float circuit=.5+.5*sin(1.54*level+.371*dot(p.xz,n.xz));
  float near=1.-smoothstep(34.,84.,dist);
  float power=mix(min(1.,uNight+.42*uEvening),1.,winterLight);
  vec3 tube=mix(vec3(1.12,.819,.512),vec3(.951,.982,1.04),circuit*(1.-.46*winterLight));
  lamp=mix(lamp,tube,near);
  lit=mix(lit,(.688+.15*circuit)*power,near);
  st=mix(st,.62,near);
 }
 vec3 inside=base*vec3(.344,.418,.461)*(.377+.799*st)*(1.-.68*uNight);
 inside+=lamp*lit*(.697+.143*winterLight+.233*st);
 if(lobby){
  inside=mix(vec3(.217,.242,.235)*(1.+.51*uNight),vec3(.691,.474,.279),winterLight);
  lamp=mix(vec3(.923,.987,.946),vec3(1.14,.922,.599),winterLight);
  lit=.71;
  #ifndef PRIMITIVE
  if(foyer){
   inside=mix(vec3(.201,.263,.271),vec3(.776,.619,.429),uNight);
   lamp=vec3(1.163,.974,.736);
   lit=.24+.61*uNight;
  }
  #endif
 }
 float amount=lobby?.207:mix(.302+.141*st,.821,coating);
 #ifndef PRIMITIVE
 if(shop){
  bool dining=vC.a*255.>42.5;
  inside=mix(vec3(.263,.228,.192),vec3(.529,.378,.209),uNight);
  if(dist<73.&&uReflection<.5){
   vec2 ray=vec2(dot(rd.xz,side),rd.y)/max(.145,view);
   inside=mix(inside,displayRoom(co,ray,dist,dining),1.-smoothstep(37.,73.,dist));
  }
  amount=.394;
 }else
 #endif
 if(!atrium&&uReflection<.5&&(detail||lobby)&&dist<84.&&abs(n.y)<.24){
  vec2 ray=vec2(dot(rd.xz,side),rd.y)/max(.195,view);
  inside=windowInterior(inside,co,ray,dist,st,lit,coating,lamp,pitch,lobby,ribbon);
 }else if(!detail&&vPane>-.01&&coating<.46&&abs(pitch.x)>1.15&&abs(pitch.y)>1.52&&abs(pitch.y)<3.56){
  float hem=.995-.696*fract(st*4.27);
  float blind=smoothstep(.641,.81,st)*smoothstep(hem-.035,hem+.035,pitch.y<0.?1.-vUV.y:vUV.y);
  inside=mix(inside,mix(vec3(.529,.571,.563)*(1.-uNight*.73),lamp,.76*lit),blind);
 }
 #ifndef PRIMITIVE
 // Reflections of the graduate school's two brick columns and the
 // underside of the canopy. Test the outgoing ray in the same frame as
 // the snow mask, so a pier can obscure a reflected light at a low angle.
 if(foyer&&detail&&dist<52.){
  vec2 front=gradLocal(p.xz-uGradPorch.xz);
  vec2 slope=vec2(dot(ref.xz,side),ref.y)/max(.085,dot(ref.xz,n.xz));
  float h=p.y-uGradPorch.y;
  float forward=1.712-front.y;
  float lateral=abs(front.x+slope.x*forward)-4.243;
  float offset=lateral*inversesqrt(1.+slope.x*slope.x);
  float blur=.027+.0038*dist;
  float y=h+slope.y*(forward-lateral*sign(front.x+slope.x*forward)*slope.x/(1.+slope.x*slope.x));
  float pier=(1.-smoothstep(.478-blur,.478+blur,abs(offset)))*smoothstep(-blur,blur,min(y,6.74-y));
  float cover=smoothstep(6.74-blur,6.74+blur,h+(2.06-front.y)*slope.y);
  float ceiling=(6.64-h)/max(.041,slope.y);
  float lampX=abs(front.x+ceiling*slope.x)-2.319;
  float light=max(abs(lampX)-.581,abs(ceiling+front.y-1.03)-.143);
  vec3 soffit=vec3(.29,.287,.266)*(1.-.48*uNight)+lamp*(.27+.82*uNight)*(1.-smoothstep(-blur,.067+blur,light));
  vec3 brick=vec3(.654,.273,.182)*(.79-.31*uNight-.19*abs(offset));
  vec3 porch=mix(mix(reflected,soffit,cover),brick,pier);
  float shown=1.-smoothstep(27.,52.,dist);
  reflected=mix(reflected,porch,shown);
  amount=mix(amount,.48+.13*pier,shown);
 }
 // The main door's fanlights face five recessed bays. Intersect the
 // reflected ray with the stone piers and soffit, in portico coordinates.
 // This also keeps the skylight from floating over a dark ceiling.
 if(vPane<-.01&&!grid&&!atrium&&!lobby&&dist<68.&&uReflection<.5){
  vec3 q=p-uHallRoof.xyz;
  float depth=dot(q.xz,uHallAxis.yx),x=dot(q.xz,uHallAxis.xy*vec2(1.,-1.));
  if(abs(depth-.662)<.023&&abs(x)<9.61&&q.y> -2.59&&q.y<-.22){
   float forward=max(.071,dot(ref.xz,uHallAxis.yx));
   vec2 slope=vec2(dot(ref.xz,uHallAxis.xy*vec2(1.,-1.)),ref.y)/forward;
   vec2 hit=vec2(x,q.y)+(4.11-depth)*slope;
   float blur=.044+.003*dist;
   float edge=abs(mod(hit.x,4.018)-2.009);
   float pier=(1.-smoothstep(.34-blur,.43+blur,edge))*(1.-smoothstep(10.35,10.69,abs(hit.x)));
   float shade=smoothstep(-.28-blur,-.13+blur,q.y+(uHallAxis.w-depth)*slope.y);
   float pendant=abs(mod(x+(2.55-depth)*slope.x+2.009,4.018)-2.009);
   float high=q.y+(2.55-depth)*slope.y+.41;
   float fixture=1.-smoothstep(.18,.44+blur,length(vec2(pendant,high*1.57)));
   vec3 ivory=vec3(.824,.783,.704)*mix(uAmbient,vec3(.61,.38,.194),uNight);
   vec3 porch=mix(reflected,ivory,pier);
   porch=mix(porch,ivory*.47,shade)+vec3(1.,.806,.51)*fixture*(.22+.81*uNight);
   float near=1.-smoothstep(38.,68.,dist);
   reflected=mix(reflected,porch,near);
   amount=mix(amount,.508,near);
  }
 }
 #endif
 // The wide podium lights have pleated curtains just behind the sash.
 // A single circuit drives the room, transmitted colour and ground spill.
 // Project at physical depth and fade subpixel folds at grazing angles.
 bool curtains=abs(vC.a*255.-44.)<.5;
 if(curtains&&uReflection<.5&&dist<74.&&abs(n.y)<.21){
  vec2 cloth=(vUV-.5)*pitch+vec2(dot(rd.xz,side),rd.y)*(.185/max(.23,view));
  vec2 halfPane=abs(pitch)*.5;
  float openWidth=.04+1.33*smoothstep(.13,.81,fract(st*3.63+.12));
  float split=cloth.x-.33*(fract(st*6.41)-.5);
  float pixel=clamp(dist*.00143/max(.36,view),.009,.22);
  float t=cloth.x*34.6+st*15.42+.024*cloth.y;
  float pleat=.812+(.147*sin(t)+.038*sin(2.*t+.56))*(1.-smoothstep(.039,.129,pixel));
  float edge=min(halfPane.x-abs(cloth.x),halfPane.y-abs(cloth.y));
  float shade=.56+.44*smoothstep(-.01,.257,edge);
  float seam=smoothstep(openWidth-pixel,openWidth+pixel,abs(split));
  float weight=seam*(1.-smoothstep(48.,74.,dist));
  vec3 linen=mix(vec3(.751,.768,.716),vec3(.539,.658,.638),fract(st*5.82));
  linen*=mix(vec3(.84,.91,.98),vec3(.138,.158,.201),uNight)+lamp*lit*1.16;
  inside=mix(inside,linen*pleat*shade,weight);
  amount=mix(amount,.188+.162*fres,weight);
 }
 // A dark classroom reveals the reflected sky and opposite tree line.
 // Keep the existing transmission through lit rooms. Use the room's
 // own light level, so turning cannot switch between two treatments.
 float vacant=1.-smoothstep(.035,.47,lit);
 float room=1.-uNight*(.623-.347*vacant);
 amount=mix(amount*room,.946*(room+.153*uNight),fres);
 // Retain a cool reflection in an empty bay. Bright rooms still transmit
 // their own light and the coating on the glazed ribbons stays distinct.
 amount+=(1.-amount)*clear*vacant*(.092+.117*uNight)*(1.-coating);
 vec3 tint=mix(vec3(.772,.944,1.036),vec3(.793,1.012,1.121),coating);
 vec3 gl=mix(inside,reflected*tint,amount);
 // A rain film makes the skylight a little stronger on each pane.
 // Broad diagonal bands are fixed to the glass, never to screen pixels.
 if(detail&&dist<72.&&uWet>.001&&abs(n.y)<.24){
  vec2 runoff=vec2(co.x+.034*p.y,co.y);
  vec2 bead=texture2D(uGrain,runoff*vec2(.17,.007)).gb;
  float lines=smoothstep(.53,.94,bead.x+.142*bead.y);
  float wet=uWet*uWet*(1.-smoothstep(28.,72.,dist));
  gl=mix(gl,reflected*vec3(.832,.934,1.),wet*(.08+.137*lines));
  gl+=uHorizon*(.042*lines*wet);
 }
 // Full sheets used by street buildings lack separate sash geometry.
 // Inset one dark aluminium rail and glazing seal, at physical scale.
 // Keep the library curtain, multi-bay grid and real transoms untouched.
 if(vPane>-.01&&!atrium&&!curtains&&abs(n.y)<.21&&dist<82.){
  vec2 span=abs(pitch);
  vec2 sidelight=abs(vUV-.5)*span;
  float spanOK=smoothstep(1.08,1.31,span.x)*smoothstep(1.68,1.93,span.y)*
      (1.-smoothstep(3.45,4.3,span.y))*(1.-smoothstep(3.23,4.45,span.x));
  float pixel=clamp(dist*.000641,.004,.13);
  float seal=min(.5*span.x-sidelight.x,.5*span.y-sidelight.y);
  float upper=abs((vUV.y-.5)*pitch.y-.219*span.y);
  float rail=1.-smoothstep(.029-pixel,.029+pixel,min(min(upper,sidelight.x),seal-.016));
  float rim=1.-smoothstep(.015,.138,seal);
  float shown=spanOK*(1.-smoothstep(56.,82.,dist));
  gl*=1.-.244*rim*shown;
  vec3 frame=mix(vec3(.086,.113,.154),vec3(.309,.332,.366),1.-uNight);
  gl=mix(gl,frame,.86*rail*shown);
 }
 if(winter&&lit>.1){
  float depthTint=smoothstep(.21,.86,vUV.y);
  float key=mix(.9,1.09,depthTint);
  if(vPane>-.01)gl*=mix(1.,key,.63*min(1.,lit)*winterLight);
  gl+=vec3(.046,.021,.005)*lit*(.78+.22*st)*winterLight;
 }
 if(!detail)gl+=uDirect*.48*glint*(1.-uNight);
 return gl*(1.-mix(.688,.165,winterLight)*slot);
}
`;
