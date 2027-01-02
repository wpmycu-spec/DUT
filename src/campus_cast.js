// The same roster, models and local joint frames serve the studio, players
// and campus residents. Only the active actor owns motion state.
const CampusCast=(()=>{
 const T=THREE;
 // Slot numbers are saved on disk and travel in the existing 23-bit look.
 // Reorder the selection grid freely, but never reorder the wire slots.
 const slots=[
  ['qinghe','晴禾','网球社',165,false,0],
  ['xiacheng','夏橙','羽毛球社',160,false,1],
  ['linyue','林越','篮球社',185,true,2],
  ['yuning','予宁','花艺社',165,false,2],
  ['chenzhou','陈舟','摄影社',180,true,0],
  ['zhixia','知夏','文学社',165,false,3],
  ['jiangxu','江叙','音乐社',180,true,6],
  ['taotao','桃桃','街舞社',165,false,7],
  ['wenyu','文屿','登山社',180,true,1],
  ['midolan','米多岚','特邀角色',165,false,6],
  ['gentian','发电机','特邀角色',160,false,14],
  ['reen','日寄郁','特邀角色',150,false,5],
  ['glm','GLM','特邀角色',160,false,7],
 ].map(([key,name,by,height,male,color],i)=>({
  key,name,by,height,male,color,carriage:studentCarriage[key],look:0x580000|(studentDyes.height.indexOf(height)<<10)|i,portrait:''
 }));
 const byKey=new Map(slots.map(x=>[x.key,x]));
 // Head tracking uses the same rest scale as Glm.create, before the
 // player's saved height is applied. Leave room for both moving ears.
 Object.assign(byKey.get('glm'),{eye:1.431677*1.65/1.6167,top:1.649*1.65/1.6167});
 const residents=slots.slice(0,9);
 const guests=slots.slice(9);
 const isGuest=key=>guests.includes(byKey.get(key));
 const list=guests.concat(['qinghe','yuning','linyue','jiangxu','xiacheng',
                           'zhixia','taotao','chenzhou','wenyu'].map(key=>byKey.get(key)));
 const fallback=byKey.get('qinghe');
 const men=residents.filter(c=>c.male),women=residents.filter(c=>!c.male);
 const get=key=>byKey.get(key)||fallback;
 // Only outdoor traffic looks up these keys. Do not add a costume to
 // slots, list, byKey, the classroom residents or a saved/network look.
 const pedestrians=residents.slice();
 function dressPedestrians(data){
  for(const [id,style] of Object.entries(data.styles||{})){
   const {face=id,outfit,shift,top,hair,body,fabric}=style;
   const head=data.models[face],cut=data.models[outfit],student=byKey.get(outfit);
   if(!head||head.pieces.length!==3||!residents.includes(student)||!cut||body.length!==4)
    throw Error('Incomplete pedestrian outfit '+face);
   // Keep the coat's skull pivot unless its neckline has changed.
   // Carry the hair chain and eye plane with the portrait.
   const anchors=cut.anchors.slice(),key='street-'+id;
   if(style.shorten)anchors[3*data.joints[outfit].indexOf('Skull')+1]-=style.shorten;
   for(const joint of ['Tail','Lengths','Tips']){
    const a=3*data.joints[face].indexOf(joint),b=3*data.joints[outfit].indexOf(joint);
    anchors[b]=head.anchors[a];anchors[b+1]=head.anchors[a+1]+shift;anchors[b+2]=head.anchors[a+2];
   }
   data.models[key]={face,outfit,source:head.source,texture:head.texture,
    fabric:fabric&&(cut.texture||cut.source),anchors,eye:head.eye+shift,shift,top,
    pieces:[head.pieces[0],head.pieces[1],cut.pieces[2]],patches:[null,hair,body]};
   data.joints[key]=data.joints[outfit];
   const {male,carriage,by}=student;
   pedestrians.push({key,face,outfit,male,carriage,by});
  }
 }
 // events.pose encodes a robe and sash in the outfit bits of a wire slot.
 // Only accept the exact ceremony signature and a known roster index.
 function graduateLook(look){
  return Number.isInteger(look)&&look>0&&look<=0x7fffff&&
    (look&~0x1c1f)===(0x580000|(3<<13)|(1<<16))&&(look&31)<slots.length;
 }
 // Previous releases saved Gen as a single reserved dye + outfit pair.
 const oldGen=2|(5<<4)|(2<<7)|(5<<13)|(1<<16)|(1<<18)|(7<<20);
 function forLook(look,color,extra){
  if(!Number.isInteger(look)||look<=0||look>0x7fffff)return fallback;
  if(color===14&&extra===0&&(look&~(7<<10))===oldGen)return get('gentian');
  if((look&~0x1c1f)===0x580000||graduateLook(look))return slots[look&31]||fallback;
  // Older peers still send their 23-bit wardrobe. Choose a stable classmate
  // of the same presentation without keeping any of the retired meshes.
  const pool=masculineFace(look&3)?men:women;
  return pool[((look>>>2)^(look>>>13))%pool.length];
 }

 let archive,pending,source,studies,wardrobe;
 const available=typeof DecompressionStream==='function'&&typeof WebAssembly==='object';
 const night={value:0},day={value:0};
 function receive(data,guests,outfits){if(!archive){source=data;studies=guests;wardrobe=outfits}}
 function load(){
  if(!available||!source&&!pending)return Promise.resolve(false);
  return pending??=Promise.all([readCampusArchive(T,source,wardrobe),
   studies&&Atelier.load(studies,get)]).then(([data])=>{
   for(const c of residents){
    if(!data.models[c.key]||!data.maps[c.key]||!data.portraits[c.key])throw Error('Incomplete cast '+c.key);
    c.portrait=data.portraits[c.key];
    c.eye=data.models[c.key].eye;c.top=data.models[c.key].top;
   }
   dressPedestrians(data);
   archive=data;source=studies=wardrobe=null;
   return true;
  }).catch(error=>{
   console.error('校园角色载入失败',error);
   pending=null;return false;
  });
 }

 // The two painted corneas share a polar UV chart (tools/xiyu/face.py).
 // Rotate the *direction* sampled on that sphere. Moving the mesh would
 // push its fitted, non-spherical sides through the inner lid on a turn.
 // Only the front 1.03 radians use the full-resolution polar projection.
 // Keep the compressed rear cap and the border between the two eyes fixed.
 const eyeMotion=`
  #if defined(USE_MAP) && defined(USE_SKINNING) && !defined(CAST_GROUP)
   if(paint>1.5&&paint<2.5&&(castLook.x!=0.||castLook.y!=0.)){
    const float scaleEye=191./(1024.*1.03);
    vec2 centre=vec2(.75,uv.y>.5?.75:.25);
    vec2 d=(uv-centre)*vec2(1.,-1.)/scaleEye;
    float a=length(d);
    if(a<1.03){
     vec3 p=vec3(d*(a<.0001?1.:sin(a)/a),cos(a));
     vec2 angle=castLook.xy*(1.-smoothstep(.75,1.03,a));
     vec2 sn=sin(angle),cs=cos(angle);
     p.xz=vec2(cs.x*p.x-sn.x*p.z,cs.x*p.z+sn.x*p.x);
     p.yz=vec2(cs.y*p.y-sn.y*p.z,cs.y*p.z+sn.y*p.y);
     float r=length(p.xy);
     vec2 sampleEye=p.xy*(r<.0001?1.:atan(r,p.z)/r);
     vMapUv+=scaleEye*(sampleEye-d)*vec2(1.,-1.);
    }
   }
  #endif
 `;
 // Shape expressions in the head's rest frame before skinning. Both
 // lids meet on one curve. The brow, lashes and corneas move separately.
 const faceMotion=`
  #include <begin_vertex>
  #ifdef USE_SKINNING
   if(paint>4.5&&paint<5.5){
    // Set the rims closer to the cheek while preserving the pads and
    // the temple pieces where they sit in the hair behind the ears.
    float size=castFace.w<.015?.672:1.;
    float x=abs(position.x)/size;
    float wrap=(.0016+.008*smoothstep(.012,.064,x))*(1.-smoothstep(.077,.097,x));
    transformed.z-=size*wrap*smoothstep(.078,.109,position.z/size);
   }else if(((paint>.5&&paint<1.5)||(paint>2.5&&paint<3.5))&&position.z>.022){
    float dx=abs(position.x),dy=position.y-castFace.x;
    #ifdef CAST_GROUP
     float blink=instanceColor.y;
     float smile=0.;
    #else
     float blink=castFace.y;
     float smile=castLook.z;
     if(castLook.w*position.x>0.)blink=abs(castLook.w);
     // A slight offset in closure speed, with the same open/closed ends.
     blink+=sign(position.x)*blink*(1.-blink)*.103;
    #endif
    if(blink>0.&&dy>-.038){
     // The three socket widths need different falloffs. Keep ends of the
     // lash on the same curve and leave each complete brow stroke alone.
     float size=castFace.w<.0115?.672:castFace.w<.015?.812:1.;
     float x=dx/size;
     float edge=(x-.047)*(x-.047);
     float arc=size*mix(-.0051+(size<.8?1.8:2.3)*edge,-.0008-3.6*edge,smile);
     // Roll the lower lid up and out across the cornea. The two arcs
     // meet in depth as well as height, even from below. The eye itself
     // stays seated throughout the blink.
     float forward=blink*(.001+.405*clamp(-dy,0.,.021*size))*
                   smoothstep(.018,.031,x)*(1.-smoothstep(.066,.090,x));
     if(paint<1.5){
      // The lash can extend beyond the skin seam. Keep the whole socket
      // rim at full weight (including the broader guards' outer corners).
      float endEye=size<.8?.093:size<.9?.085:.081;
      float weight=smoothstep(.007,.018,x)*(1.-smoothstep(endEye,endEye+.021,x))*
                   (1.-smoothstep(.021,.025,dy/size))*smoothstep(-.039,-.029,dy/size);
      transformed.y+=weight*blink*(arc-dy);
      transformed.z+=weight*forward;
     }
     #ifdef USE_COLOR
     else if(dy>-.026){
      // Liner, brows and lips share a material. Roll the warm crease
      // under the skin and keep the dark lash visible at full closure.
      if(color.r>.6){
       float lower=1.-smoothstep(.003,.007,dy/size);
       transformed.y+=blink*mix(-.003*size,arc-dy,lower);
       transformed.z-=blink*.0022;
      }else if(dy<castFace.w){
       float stroke=.52*max(0.,dy)-size*.0054;
       transformed.y+=blink*(arc+stroke-dy);
       transformed.z+=blink*.0017+forward;
      }
     }
     #endif
    }
    #if defined(USE_COLOR) && !defined(CAST_GROUP)
     if(paint>2.5&&color.r<.6&&dy>castFace.w&&dy<.043){
      float raise=.0015*smile+.012*max(0.,castLook.y)-.00095*blink;
      transformed.y+=raise*(1.-.6*smoothstep(.016,.068,dx));
      // On two low brow ridges the descending dark stroke would sink
      // into the skin at full closure. Leave the open portrait untouched.
      transformed.z+=castBrow*(1.-.65*smoothstep(.024,.047,dx)+.35*smoothstep(.045,.053,dx))*blink*(2.-blink);
     }
    #endif
    if((castFace.z>0.||smile>0.)&&dy<-.03&&dx<.024){
     // Ease the lower lip and chin into speech without folding a smile
     // through itself or dragging the corners off the cheek.
     float lip=smoothstep(.031,.042,-dy)*(1.-smoothstep(.06,.074,-dy));
     transformed.y-=castFace.z*lip*(1.-smoothstep(.004,.023,dx))*.0052;
     transformed.y+=smile*lip*smoothstep(.002,.014,dx)*(1.-smoothstep(.016,.023,dx))*.0025;
    }
   }
  #endif
 `;
 const vary='varying float vCastPaint; varying vec3 vCastNormal;\n';
 function paint(map,face,lighting,outline,palette,fabric){
  const material=outline?new T.MeshBasicMaterial({side:T.BackSide}):
   new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide});
  material.name=outline?'校园 · 轮廓':'校园 · 赛璐珞';
  material.userData.campusCast=true;
  if(palette)material.defines={USE_SKINNING:'',CAST_GROUP:''};
  material.customProgramCacheKey=()=>palette?'campus-group':outline?'campus-rim':fabric?'campus-fabric':'campus-cel';
  material.onBeforeCompile=shader=>{
   campusJoints.skin(shader);
   shader.uniforms.castFace=face;
   shader.uniforms.castBrow=face.brow||day;
   if(face.look)shader.uniforms.castLook=face.look;
   shader.uniforms.castNight=lighting;
   shader.uniforms.castDrape=face.drape||day;
   if(outline)shader.uniforms.castSleeve=face.sleeve||day;
   const drape=palette?'#define castDrape instanceColor.z':'uniform float castDrape;';
   shader.vertexShader='attribute float paint; uniform vec4 castFace,castLook; uniform float castSleeve,castBrow;\n'+drape+'\n'+vary+shader.vertexShader
    .replace('#include <uv_vertex>','#include <uv_vertex>\n'+eyeMotion)
    .replace('#include <begin_vertex>',faceMotion)
    .replace('#include <color_vertex>',`
     #ifdef CAST_GROUP
      vColor.rgb=color.rgb*color.rgb;
     #else
      #include <color_vertex>
      #ifdef USE_COLOR
       vColor.rgb*=vColor.rgb;
      #endif
     #endif
    `)
    .replace('#include <project_vertex>',`
     #ifdef USE_SKINNING
      if(castDrape>0.){
       // The oak slats are 481.5 mm above ground. Feed a hanging panel
       // horizontally across the seat, then let it fall over the rounded
       // front edge. Do this after skinning, including the contour pass.
       float y=transformed.y,z=transformed.z;
       if(paint>6.5&&y<.498&&z<.207){
        vec2 d=vec2(.498-y,.207-z);
        float r=max(.052-abs(d.x-d.y),0.);
        float slide=castDrape*max(0.,min(d.x,d.y)-r*r/.208);
        transformed.yz+=slide*vec2(.984,1.);
       }else if(paint<.5&&position.y>.48&&y<.494&&z<.211){
        // Compress only the contact patch, leaving the soft edge hanging.
        float k=smoothstep(.325,.39,y)*(1.-smoothstep(.171,.211,z));
        transformed.y+=castDrape*k*max(0.,.483+.011*exp((y-.494)/.011)-y);
       }else if(paint>5.5&&paint<6.5&&z<-.223){
        float bow=max(0.,-.223-z);
        transformed.z+=castDrape*(bow-.064*(1.-exp(-bow/.064)));
       }
      }else if(castDrape<0.&&paint>6.5){
       float x=transformed.x,y=transformed.y,z=transformed.z;
       float rental=step(castDrape,-1.5),motor=step(castDrape,-2.5);
       if(motor>0.){
        // Follow the broad cushion to its rounded edge, then drop
        // behind the tail lamp and outside the rear wheel guard.
        if(y<.825&&z<-.05){
         vec2 side=vec2(x,min(z+.294,0.));
         float r=max(.024,length(side*vec2(1.67,1.)));
         vec2 gap=vec2(.772-y,.278+.173*clamp(.77-y,0.,.18)-r);
         float bend=max(.13-abs(gap.x-gap.y),0.);
         float slide=max(0.,min(gap.x,gap.y)-bend*bend/.52+.051);
         float rear=1.-smoothstep(-.21,-.05,z);
         slide=rear*slide*slide/(slide+.051);
         float inner=clamp(-6.*dot(normal.xz,position.xz),0.,1.);
         slide-=inner*min(.013,slide*.27);
         transformed.xz+=side*(slide/r);
         y+=slide;
         float lift=max(0.,.565-y-2.3*x*x);
         transformed.y=y+rear*lift*lift/(lift+.085);
        }
       }else if(y<.85){
        // Gather only the middle of the train over each tyre.
        // Rentals have a wide rear rack and a higher front guard.
        float back=clamp((.04-z)/.21,0.,1.);
        float rail=.605+.062*back;
        if(rental>0.){
         float guard=clamp(max(z-.14,.156-2.*abs(x))/.08,0.,1.);
         rail+=mix(.078*guard,.121,back);
        }
        rail-=1.96*max(0.,abs(x)-.055-.041*back*rental);
        float rise=max(0.,rail-y+.053);
        float inner=clamp(-6.*dot(normal.xz,position.xz),0.,1.);
        rise=rise*rise/(rise+.053);
        y+=rise-inner*min(.014,rise*.27);
        transformed.z+=.33*rise*back;
        z=transformed.z;
        transformed.y=y;
       }
       if(z>.14){
        // Fold the leading edge around the stem, rental headlamp
        // and rotating bars. Keep the lining behind the raised petals.
        float slope=castDrape+1.+rental+motor;
        float bar,stem;
        if(motor>0.){
         stem=.241+.23*(.9-y)+.68*max(0.,abs(x+.051*slope)-.04);
         bar=.354-slope*x+.14*max(0.,.74-y)-.82*max(y-.888,0.);
        }else{
         float d=abs(y-.899);
         bar=.35-slope*x+clamp(.66*(d-.024),0.,.054)+.38*max(d-.22,0.);
         stem=.28+.14*max(.8-y,0.)+.77*max(y-.91,0.)
             +1.17*max(abs(x+.04*slope)-.039,0.)-.036*rental*clamp((.81-y)*20.,0.,1.);
        }
        float over=max(0.,z-min(stem,bar)+.037);
        float lining=motor>0.?min(.012,.17*over+.09*max(0.,z-.18)):min(.007,over*.12);
        lining*=clamp(-normal.z*2.,0.,1.);
        transformed.z-=over*over/(over+.037)+lining;
       }
      }
     #endif
     #include <project_vertex>
     // Skirts and plain fabric share a surface response. The upper
     // throat blends from either garment to the jaw's softer lighting.
     vCastPaint=paint>6.5?0.:paint;
     #ifdef USE_SKINNING
      vCastNormal=transformedNormal;
     #else
      vCastNormal=normalMatrix*normal;
     #endif
    `+(outline?`
     vec3 dir=normalize(vCastNormal);
     float rim=paint<.5?.00061:paint<1.5?.00085:paint<3.5?0.:paint<4.5?.00067:paint<5.5?0.:.00072;
     float width=min(rim,gl_Position.w*.00126/max(projectionMatrix[1][1],.001));
     if(paint>.5&&paint<1.5){
      float lid=smoothstep(.035,.076,position.z)*smoothstep(.001,.016,abs(position.x));
      width*=1.-lid*(1.-smoothstep(.025,.05,abs(position.y-castFace.x)));
     }else if(castSleeve>0.&&paint<.5&&position.y>1.11&&position.y<1.36&&abs(position.x)>.064){
      // Raised sleeves expose the inner cuff and the return fold
      // under the arm. Expanding their back faces bleeds ink through
      // the fabric. Retain the lit folds as the hand grips the camera.
      width*=1.-castSleeve;
      gl_Position.z+=.00012*castSleeve;
     }else if(castDrape<0.&&paint>6.5&&position.y<.60){
      // The inward return folds over itself on a lifted pedal. Extruding
      // those back faces projects ink through the lining at grazing angles.
      width*=smoothstep(-.05,.04,dot(normal.xz,position.xz));
     }
     gl_Position.xy+=dir.xy*width*vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
     gl_Position.z+=.000016;
    `:''));
   if(palette){
    shader.uniforms.bindMatrixInverse={value:new T.Matrix4()};
    shader.uniforms.boneTexture=palette;
   }
   // The knit/denim swatches live on the original clothes atlas. Preserve
   // those UVs while the face keeps its own eye chart and painted skin.
   if(fabric){
    shader.uniforms.castFabric={value:fabric};
    shader.fragmentShader='uniform sampler2D castFabric;\n'+shader.fragmentShader
     .replace('#include <map_fragment>',`
      diffuseColor*=vCastPaint<.5?texture2D(castFabric,vMapUv):texture2D(map,vMapUv);
     `);
   }
   shader.fragmentShader='uniform float castNight;\n'+vary+shader.fragmentShader
    .replace('#include <opaque_fragment>',(outline?`
     if(vCastPaint>1.5&&vCastPaint<3.5 || vCastPaint>4.5&&vCastPaint<5.5)discard;
     bool skin=(vCastPaint>.5&&vCastPaint<1.5)||(vCastPaint>3.5&&vCastPaint<4.5);
     outgoingLight=skin?vec3(.297,.102,.1):
       (vCastPaint>5.5&&vCastPaint<6.5)?vec3(.053,.03,.04):vec3(.089,.065,.112);
    `:`
     vec3 n=normalize(vCastNormal)*(gl_FrontFacing?1.:-1.);
     float k=dot(normalize(vec3(-.33,.68,.68)),n);
     vec3 shade=mix(vec3(.73,.687,.825),vec3(.88,.865,.926),smoothstep(-.04,.17,k));
     shade=mix(shade,vec3(1.),smoothstep(.18,.68,k));
     float r=1.-smoothstep(.015,.26,abs(n.z));
     shade*=1.-r*.095;
     shade+=.054*r*smoothstep(.2,.8,n.y);
     if(vCastPaint>0.&&vCastPaint<1.5){
       vec3 skin=mix(vec3(.948,.888,.920),vec3(1.),smoothstep(-.27,.47,k))*(1.-r*.04);
       shade=mix(shade,skin,min(1.,vCastPaint));
     }
     if(vCastPaint>1.5&&vCastPaint<3.5)shade=vec3(1.);
     if(vCastPaint>5.5&&vCastPaint<6.5)shade+=.031*pow(max(0.,1.-abs(n.z)),3.)*max(n.y,0.);
     outgoingLight=diffuseColor.rgb*shade;
    `)+`
     outgoingLight*=mix(vec3(1.),vec3(.44,.5,.72),castNight);
     #include <opaque_fragment>
    `);
  };
  return material;
 }

 // The graduation event owns the airborne copy. Extract only the rigid
 // cap and tassel, with no shared buffers or atlas for stage.dispose to free.
 function mortarboard(key){
  const model=archive?.models[key];
  const bone=archive?.joints[key]?.indexOf('CapTop')??-1;
  if(bone<0)return null;
  const g=archive.acquire(key);
  try{return copyCap(key,model,bone,g)}finally{archive.release(key)}
 }
 function copyCap(key,model,bone,g){
  const j=g.attributes.skinIndex;
  const ids=[],local=new Int32Array(j.count).fill(-1);
  for(let i=0;i<j.count;i++)if(j.getX(i)===bone){
   local[i]=ids.length;
   ids.push(i);
  }
  if(!ids.length)return null;
  const cap=new T.BufferGeometry();
  for(const name of ['position','normal','color','paint']){
   const attr=g.attributes[name],width=attr.itemSize;
   const raw=new attr.array.constructor(ids.length*width);
   for(let i=0;i<ids.length;i++)for(let k=0;k<width;k++)raw[i*width+k]=attr.array[ids[i]*width+k];
   cap.setAttribute(name,new T.BufferAttribute(raw,width,attr.normalized));
  }
  const tri=[];
  for(const v of g.index.array)if(local[v]>=0)tri.push(local[v]);
  cap.setIndex(tri);
  cap.computeBoundingBox();
  const pivot=cap.boundingBox.max.y-.025;
  cap.translate(0,-pivot,0);
  const face={value:new T.Vector4()};
  const mesh=new T.Mesh(cap,paint(null,face,night,false));
  const rim=new T.Mesh(cap,paint(null,face,night,true));
  rim.renderOrder=1;mesh.add(rim);
  mesh.name='毕业 · 学士帽';
  return {mesh,key,pivot,rise:pivot-model.anchors[3*bone+1]};
 }

 // Bake a seated reader once in local space. Readers with matching poses
 // share this geometry. No bone texture, scene traversal or animation clock
 // is needed until the room is left.
 const rests=new Map();
 function still(key,mesh,fit,flowers){
  const skeleton=mesh.skeleton;
  skeleton.update();
  const m=skeleton.boneMatrices;
  let id=key;
  for(let j=0;j<m.length;j++)id+=','+Math.round(m[j]*100000);
  const known=rests.get(id);
  if(known){known.refs++;return known}
  const g=new T.BufferGeometry(),base=mesh.geometry,a=base.attributes;
  const n=a.position.count,points=new Float32Array(n*3),normals=new Int8Array(n*3);
  const joints=a.skinIndex.array,w=a.skinWeight.array,p=a.position.array,normal=a.normal.array;
  for(let i=0,j=0;i<n;i++,j+=3){
   let x=0,y=0,z=0,u=0,v=0,r=0;
   for(let b=4*i;b<4*i+4;b++){
    if(!w[b])continue;
    const a=16*joints[b],k=w[b]/255;
    x+=k*(m[a]*p[j]+m[a+4]*p[j+1]+m[a+8]*p[j+2]+m[a+12]);
    y+=k*(m[a+1]*p[j]+m[a+5]*p[j+1]+m[a+9]*p[j+2]+m[a+13]);
    z+=k*(m[a+2]*p[j]+m[a+6]*p[j+1]+m[a+10]*p[j+2]+m[a+14]);
    u+=k*(m[a]*normal[j]+m[a+4]*normal[j+1]+m[a+8]*normal[j+2]);
    v+=k*(m[a+1]*normal[j]+m[a+5]*normal[j+1]+m[a+9]*normal[j+2]);
    r+=k*(m[a+2]*normal[j]+m[a+6]*normal[j+1]+m[a+10]*normal[j+2]);
   }
   const k=127/(Math.hypot(u,v,r)||1);
   points[j]=x;points[j+1]=y;points[j+2]=z;
   normals[j]=Math.round(u*k);normals[j+1]=Math.round(v*k);normals[j+2]=Math.round(r*k);
  }
  // Fit only this group's new positions. The shared bind positions
  // and optional LOD1 appliqué anchors are read-only.
  if(fit)fit(points,p,flowers);
  g.setIndex(base.index.clone());
  g.setAttribute('position',new T.BufferAttribute(points,3));
  g.setAttribute('normal',new T.BufferAttribute(normals,3,true));
  for(const k of ['color','uv','paint'])g.setAttribute(k,a[k].clone());
  g.computeBoundingSphere();
  const record={id,g,refs:1};
  rests.set(id,record);
  return record;
 }

 // Timed from each walker's clock and phase, so skipping distant frames
 // or lending a pooled rig to somebody else cannot leave one lid shut.
 function easeEye(x){return x<=0?0:x>=1?1:x*x*(3-2*x)}
 function closeLids(d){
  return d<0?easeEye(1+d/.078):easeEye(1-(d-.016)/.137);
 }
 function streetBlink(time,phase){
  const u=(time*(.948+.096*(phase%1))+phase*1.61)%10.63;
  return Math.max(closeLids(u-1.31),closeLids(u-5.08-.149*phase),
    phase>4.43?.85*closeLids(u-5.42-.149*phase):closeLids(u-9.18));
 }
 // One glance has a rapid shift, a fixation and a slower return. The
 // eyes hold on the new direction while the neck catches up. No random
 // jitter per frame. Deliberately posed portraits retain a fixed gaze.
 function eyes(face,near,expression,blink,horizontal,vertical,smile,time,seed){
  const v=face.look.value;
  face.value.y=Math.max(0,Math.min(1,blink));
  if(!near){v.set(0,0,0,0);return}
  if(expression&&expression!=='auto'){
   face.value.y=expression==='closed'||expression==='happy'?1:expression==='soft'?.5:0;
   const wink=expression==='wink'||expression==='wink-l'?1:expression==='wink-r'?-1:0;
   const scan=expression==='look'||expression==='look-r'?-.176:expression==='look-l'?.176:0;
   const warm=expression==='happy'||expression==='smile'?1:wink?.55:0;
   v.set(scan,0,warm,wink);
   return;
  }
  if(time){
   const clock=time+seed*1.73;
   const first=clock%4.21,second=clock%6.53;
   const glance=easeEye((first-.49)/.099)*easeEye((1.29-first)/.163);
   const other=easeEye((second-3.57)/.095)*easeEye((4.83-second)/.186);
   const attention=(1-Math.min(1,Math.abs(horizontal)*5.3));
   horizontal+=attention*(.054*glance-.073*other);
   vertical+=attention*(.022*glance-.019*other);
  }
  v.set(Math.max(-.19,Math.min(.19,horizontal)),Math.max(-.098,Math.min(.082,vertical)),
    Math.max(0,Math.min(1,smile)),0);
 }
 function actor(key,{lod=0,studio=false,trunk,head,hair,limbs}={}){
  if(!archive)throw Error('Campus cast is not ready');
  if(key==='glm')return Glm.create(trunk,head,hair,limbs,studio?day:night,lod);
  if(key==='midolan')return Midolan.create(trunk,head,hair,limbs,studio?day:night,lod);
  if(key==='gentian'||key==='reen')return Atelier.create(key,studio?day:night,lod,studio);
  const model=archive.models[key];
  if(!model)throw Error('Unknown campus actor '+key);
  const {maps}=archive,lighting=studio?day:night;
  const names=archive.joints[key];
  const initial=archive.acquire(key,lod);
  const outfit=model.outfit||key,portrait=model.face||key;
  let rig=createCampusPose(T,names,model.anchors,outfit,model.top,initial,portrait,key);
  const pivot=model.anchors[3*names.indexOf('Skull')+1];
  // Distance from the cornea centre to the gap between the upper lash
  // and brow. Wider eye cuts need a longer arc at the outer corner.
  const male=get(model.source).male;
  const lashLimit=portrait==='guard'||portrait==='coach'?.0085:portrait==='chef'||portrait==='shirt'?.0121:
   model.source==='jiangxu'?.0102:male?.0112:portrait==='xiacheng'?.0156:.0177;
  const face={drape:{value:0},look:{value:new T.Vector4(0,0,0,0)},
   value:new T.Vector4(model.eye??pivot+(male?.0285:.032),0,0,lashLimit)};
  if(outfit==='linyue'||outfit==='qinghe')face.sleeve={value:0};
  if(key==='street-coach'||key==='street-shirt')face.brow={value:.00355};
  const mesh=new T.Group();
  mesh.name='校园角色 · '+key;mesh.userData.campusCast=key;
  // The live player's guide owns the world transform. Static NPC builders
  // still place and scale this group directly.
  if(limbs)mesh.matrixAutoUpdate=false;
  const surface=paint(maps[model.texture||model.source],face,lighting,false,null,maps[model.fabric]);
  const identity=new T.Matrix4();
  function skinned(geometry,material){
   const o=new T.SkinnedMesh(geometry,material);
   o.userData.campusCast=key;o.bindMode='detached';
   o.bind(rig.skeleton,identity);
   // Both skins are drawn in the parent frame. A detached identity bind
   // never needs a fresh inverse, even when the parent moves between views.
   o.matrixAutoUpdate=false;
   o.updateMatrixWorld=T.Object3D.prototype.updateMatrixWorld;
   o.boundingSphere=new T.Sphere(new T.Vector3(0,.91,0),1.55);
   o.name=key;
   return o;
  }
  let current=lod,bestSole=lod,body=skinned(initial,surface),rim,rest,disposed=false;
  mesh.add(body);
  function outline(){
   if(current===0){
    if(!rim){
     rim=skinned(body.geometry,paint(null,face,lighting,true));
     rim.name=key+' · 描边';rim.renderOrder=1;
    }
    rim.geometry=body.geometry;
    if(!rim.parent)mesh.add(rim);
   }else if(rim?.parent){
    mesh.remove(rim);
    rim.geometry=body.geometry;
   }
  }
  outline();
  function level(value,refit=false){
   if(disposed||rest)return;
   if(current!==value){
    const previous=current;
    body.geometry=archive.acquire(key,value);
    current=value;outline();
    archive.release(key,previous);
   }
   // A peer first seen in the distance starts on a simplified sole.
   // Keep the finest footprint seen so far as the camera moves away.
   // NPC slots request their own refit when assigned to another walker.
   if(refit||limbs&&value<bestSole){
    rig.refit(body.geometry);bestSole=value;
   }
  }
  function pose(data){
   if(disposed||rest)return;
   face.drape.value=0;
   if(face.sleeve)face.sleeve.value=0;
   const phased=data.blinkPhase!==undefined;
   const t=phased?data.time||0:0;
   const blink=current<2?data.blink??(phased?streetBlink(t,data.blinkPhase):0):0;
   eyes(face,current===0,data.expression,blink,.172*(data.gaze||0),0,
     Math.max(data.smile||0,.25*(data.speech||0)),t,data.blinkPhase||0);
   face.value.z=data.speech||0;
   rig.pose(data);
  }
  function player(trunk,head,hair,limbs,s,t,dt,fresh){
   if(disposed||rest)return;
   // Positive is bench contact. The steering slope stays within ±.434.
   // Centre it at -1 (private), -2 (pedal rental) or -3 (electric).
   face.drape.value=key==='yuning'&&current<2&&s.action==='bike'?
    Math.tan(s.steer||0)-(s.electric?3:s.loan?2:1):s.studying?0:s.seat||0;
   if(face.sleeve)face.sleeve.value=Math.min(1,(s.cameraGrip||0)*3);
   const fixed=s.reduced||studio||s.faceFront||s.fresh;
   const read=s.studying,attention=1-(s.cameraGrip||0);
   const yaw=fixed?0:read?.035*Math.sin(t*1.56):attention*(.42*(s.lookAhead||0)+.021*(s.turn||0));
   const pitch=fixed?0:read?-.078:-.039*(s.heartGrip||0)+.018*(s.raise||0);
   const smile=(s.heartGrip||0)+.72*(s.raise||0)+.98*(s.fist||0);
   const blink=current<2&&s.lastBlink>0?s.lastBlink:0;
   eyes(face,current===0,s.expression,blink,yaw,pitch,smile,fixed||read||attention<.95?0:t,s.seed||0);
   face.value.z=s.speech||0;
   rig.player(trunk,head,hair,limbs,s,t,dt,fresh);
  }
  function dropRig(){
   rig.dispose();rig=null;
   archive.release(key,current);
  }
  function freeze(group='',fit){
   if(disposed||rest)return;
   rest=still(key+':'+current+':'+group,body,fit,current===1?model.flowers:null);
   mesh.remove(body);
   if(rim){mesh.remove(rim);rim.material.dispose();rim=null}
   body=new T.Mesh(rest.g,surface);
   body.userData.campusCast=key;body.name=key;
   mesh.add(body);
   dropRig();
  }
  function dispose(){
   if(disposed)return;
   disposed=true;
   mesh.removeFromParent();
   if(rest){
    if(!--rest.refs){rest.g.dispose();rests.delete(rest.id)}
   }else dropRig();
   surface.dispose();rim?.material.dispose();
   mesh.clear();body=rim=rest=null;
  }
  return {mesh,pose,player,level,freeze,dispose,key,eye:face.value.x,face,skin:limbs?body:null};
 }
 // Neighbours using the same model and LOD share a draw, never a pose.
 // One texture carries the same 3x4 float matrices as the individual
 // skins. A second view, a close-up and a settled idle keep their own
 // draw so an unchanged pose need not be uploaded with a moving one.
 function groups(root){
  const batches=new Map(),palette={value:null},slices=[];
  // A single stream contains each camera-relative matrix followed by
  // the joint offset, blink and drape. Each draw gets a view at its own
  // byte offset. No per-draw instance buffer uploads.
  const stream=new T.InstancedInterleavedBuffer(new Float32Array(50*19),19).setUsage(T.DynamicDrawUsage);
  const sphere=new T.Sphere(),projection=new T.Matrix4(),view=new T.Frustum();
  let small=0;
  function create(body,face){
   const shared={value:new T.Vector4(face.value.x,0,0,face.value.w)};
   const mat=paint(body.material.map,shared,night,false,palette);
   const mesh=new T.InstancedMesh(body.geometry,mat,0);
   mesh.name=body.name+' · 同行';
   mesh.castPalette=palette;
   // Three's normal instance reader assumes packed 16-float records.
   // Bounds, picking and developer pose queries need the same slice as GL.
   mesh.getMatrixAt=function(i,m){
    const a=this.instanceMatrix;
    m.fromArray(a.array,a.offset+i*a.data.stride);
   };
   mesh.boundingSphere=new T.Sphere();
   mesh.frustumCulled=false;
   root.add(mesh);
   return mesh;
  }
  function reset(){
   for(const b of batches.values()){
    if(b.mesh)b.mesh.visible=false;
    for(const s of b.items)s.figure.skin.visible=true;
    b.items.length=0;
   }
  }
  function dispose(){
   reset();
   for(const {mesh} of batches.values())if(mesh){
    mesh.removeFromParent();mesh.dispose();mesh.material.dispose();
   }
   batches.clear();
   palette.value?.dispose();palette.value=null;
  }
  function draw(active,camera){
   view.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
   for(const s of active.values()){
    if(!s.level||!s.obj.visible||s.slot==='self'||s.slot==='me'||s.quiet>.8||s.offscreen)continue;
    const body=s.figure?.skin;
    if(!body?.visible)continue;
    s.obj.updateMatrix();
    sphere.copy(body.boundingSphere).applyMatrix4(s.obj.matrix);
    if(!view.intersectsSphere(sphere))continue;
    let b=batches.get(body.geometry);
    if(!b)batches.set(body.geometry,b={items:[],mesh:null,bounds:new T.Sphere()});
    if(b.items.length)b.bounds.union(sphere);else b.bounds.copy(sphere);
    b.items.push(s);
   }
   let rows=0;
   for(const {items} of batches.values()){
    if(items.length>1)rows+=items.length*items[0].figure.skin.skeleton.boneInverses.length;
   }
   if(!rows||rows>2048)return;
   const height=palette.value?.image.height||0;
   // Grow in 32-joint blocks. Shrink after sustained underuse rather
   // than reallocating whenever a person crosses the edge of the view.
   small=rows<height-32?small+1:0;
   if(rows>height||small>=12){
    const h=Math.ceil(rows/32)*32;
    palette.value?.dispose();
    palette.value=new T.DataTexture(new Float32Array(h*12),3,h,T.RGBAFormat,T.FloatType);
    small=0;
   }
   const dst=palette.value.image.data,eye=camera.position;
   let row=0,k=0;
   for(const b of batches.values()){
    const {items}=b;
    if(items.length<2)continue;
    const first=items[0].figure;
    const mesh=b.mesh??=create(first.skin,first.face);
    mesh.visible=true;mesh.count=items.length;
    // Store the translation relative to the camera. Far campus rooms
    // use large world coordinates that a float matrix would round off.
    mesh.position.copy(eye);
    mesh.boundingSphere.copy(b.bounds).center.sub(eye);
    const slice=slices[k/19]??={
     matrix:new T.InterleavedBufferAttribute(stream,16,k),
     data:new T.InterleavedBufferAttribute(stream,3,k+16)
    };
    mesh.instanceMatrix=slice.matrix;mesh.instanceColor=slice.data;
    const a=stream.array;
    for(const s of items){
     const {skin,face}=s.figure,rig=skin.skeleton;
     skin.visible=false;
     rig.update();
     if(rig.boneTexture)dst.set(rig.boneTexture.image.data,row*12);
     else campusJoints.write(rig,dst,row*12);
     s.obj.matrix.toArray(a,k);
     const p=s.obj.position;
     a[k+12]=p.x-eye.x;a[k+13]=p.y-eye.y;a[k+14]=p.z-eye.z;
     a[k+16]=row;a[k+17]=face.value.y;a[k+18]=face.drape.value;
     k+=19;row+=rig.boneInverses.length;
    }
   }
   stream.clearUpdateRanges();stream.addUpdateRange(0,k);stream.needsUpdate=true;
   palette.value.needsUpdate=true;
  }
  return {draw,reset,dispose};
 }
 return {available,list,residents,pedestrians,groups,get,isGuest,forLook,graduateLook,receive,load,actor,mortarboard,night,get ready(){return !!archive}};
})();
