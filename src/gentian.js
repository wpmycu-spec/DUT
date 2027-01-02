// Gen / YF–05 and Reen · © 2026 Asakitan · LicenseRef-MITNC-1.1
// Coordinates on the original plates are metres relative to the eyes.
// A single uniform conversion preserves the proportions of each drawing.
// Only the fitted joints, never the artwork, follow the campus guide.
const Atelier=(()=>{
 const T=THREE,patterns=new Map();
 const sectors=12,step=2*Math.PI/sectors;
 function smooth(t){t=Math.min(1,Math.max(t,0));return t*t*(3-2*t)}
 async function load(studies,get){
  await Promise.all(Object.entries(studies).map(async ([key,source])=>{
   const data=await campusStream(source).json();
   if(data.key!==key||data.meshes?.length!==3||data.paint?.length<2)throw Error('Invalid guest '+key);
   const pattern=fit(data);
   // The studio can render several characters synchronously in one frame.
   // A 2 MiB first paint must already contain the face and both pupils.
   // Start while the larger campus archive is inflating, without creating
   // a full resolution GPU texture for a guest who may never be selected.
   if(globalThis.document?.createElement)pattern.map=await paintAtlas(pattern,.5);
   patterns.set(key,pattern);
   const card=get(key);
   card.eye=pattern.eye;card.top=pattern.top;
  }));
 }

 function fit(data){
  const reen=data.key==='reen',line=reen?1.31583:1.44391;
  // Match sole to crown. Leave the loose coil and the two loops above it.
  const scale=1.65/(line+(reen?.143:.1637));
  const names=[],anchors=[],bones={};
  function pin(key,x,y,z){
   bones[key]=names.length;names.push(key);
   anchors.push(scale*x,scale*y,scale*z);
  }
  const hip=reen?.847:.856;
  pin('Torso',0,hip,0);pin('Waist',0,hip,0);
  pin('Skull',0,line-.049,-.009);
  pin('Tail',0,line+.081,-.06);pin('Lengths',0,line-.31,-.101);
  pin('Tips',0,line-.81,-.112);
  if(reen)pin('Curl',0,line+.158,0);
  for(const s of [-1,1]){
   const k=s>0?'L':'R';
   function joint(name,x,y,z=0){pin(name+k,s*x,y,z)}
   joint('Eye',reen?.0301:.02995,line+s*(reen?-.00011:.00008),reen?.0364:.02554);
   joint('Thigh',reen?.051:.05,hip);
   joint('Calf',reen?.061:.038,reen?.437:.478,.006);
   joint('Shoe',reen?.037:.027,reen?.066:.091,reen?-.019:-.006);
   if(reen){
    // The crossed laces and ribbons are sewn to the bell sleeve. The
    // coat's lower bow is on the outer panel and moves with the coat.
    joint('Upper',.082,1.178,.006);joint('Lower',.174,.936,.004);
    joint('Hand',.267,.716,.003);joint('Knuckles',.274,.657,.004);
    joint('Digits',.278,.63,.004);joint('Thumb',.26,.68,.017);
    joint('Bunch',.102,1.222,-.034);
    joint('Cuff',.267,.716,.003);
    joint('Fall',.174,.936,.004);
    joint('Lift',.174,.936,.004);
   }else{
    joint('Upper',.096,1.267);joint('Lower',.111,1.063);
    joint('Hand',.173,.872,.004);joint('Knuckles',.192,.813,.005);
    joint('Digits',.199,.787,.006);joint('Thumb',.178,.846,.019);
   }
   joint('Cap',reen?.082:.096,reen?1.178:1.267);
  }
  // Four horizontal rings below the fitted waist. Both skirts and the
  // overcoat follow the same continuous surface as the knees separate.
  const levels=reen?[.977,.856,.744,.637,.541]:[1.016,.864,.721,.553,.343];
  const radius=reen?[0,.129,.167,.196,.212]:[0,.124,.166,.209,.232];
  const pins=[];
  for(let j=1;j<levels.length;j++)for(let i=0;i<sectors;i++){
   const sin=Math.sin(i*step),cos=Math.cos(i*step),key='Fold'+pins.length;
   const x=radius[j]*sin,z=radius[j]*cos;
   pin(key,x,levels[j],z);
   pins.push({key,x,z,y:levels[j]-hip,j,sin,cos});
  }
  // The open coat has a separate facing on each side. Support the
  // full width of its bows so the kneecap never pulls the knot apart.
  const coat=[];
  if(reen)for(const level of [.764,.571])for(let i=-3;i<=3;i++){
   const key='Coat'+coat.length,a=.724*i,r=level>.7?.167:.242;
   const x=r*Math.sin(a),z=-r*Math.cos(a);
   pin(key,x,level,z);
   coat.push({key,x,y:level-hip,z,front:Math.abs(i)/3,outer:Math.sign(i)});
  }
  return {key:data.key,data,reen,scale,rings:levels,pins,coat,line,eye:line*scale,top:(line+(reen?.283:.208))*scale,
   bones,names,anchors,levels:[],map:null,viewers:new Set()};
 }

 // Use the full width of each painted iris. Reen has independent left
 // and right highlights. Gen's two identical charts share the same tile.
 async function paintAtlas(pattern,ratio){
  const charts=pattern.data.paint,canvas=document.createElement('canvas');
  canvas.width=2048*ratio;canvas.height=1024*ratio;
  const ctx=canvas.getContext('2d',{alpha:false});
  ctx.imageSmoothingQuality='high';
  await Promise.all(charts.map(async (chart,i)=>{
   const sheet=new Image();
   sheet.src='data:image/png;base64,'+chart;
   await sheet.decode();
   if(!i)ctx.drawImage(sheet,sheet.width*.25,0,sheet.width*.5,sheet.height,0,0,1536*ratio,1024*ratio);
   else{
    // The globe's UV seam passes through the *visible* iris. Tile a
    // gutter on both sides so trilinear filtering never samples the
    // neighbouring cheek or an empty column on that horizontal ray.
    const h=1024*ratio/(charts.length-1),y=(i-1)*h;
    const x=1544*ratio,w=496*ratio,pad=8*ratio;
    ctx.drawImage(sheet,x,y,w,h);
    ctx.drawImage(canvas,x+w-pad,y,pad,h,x-pad,y,pad,h);
    ctx.drawImage(canvas,x,y,pad,h,x+w,y,pad,h);
   }
  }));
  const map=new T.CanvasTexture(canvas);
  map.flipY=false;map.anisotropy=4;map.colorSpace=T.SRGBColorSpace;
  return map;
 }
 function detail(pattern){
  const first=pattern.map;
  if(!first||first.image.width===2048||first.userData.ready)return;
  first.userData.ready=paintAtlas(pattern,1).then(map=>{
   // Swap complete textures only. Three's immutable storage cannot resize
   // after a draw, and a shared material must never see half a chart.
   pattern.map=map;
   for(const material of pattern.viewers)material.map=map;
   first.dispose();pattern.data.paint.fill(null);
  }).catch(error=>console.warn('保留角色预览贴图',pattern.key,error));
 }
 function surface(pattern,light,studio,mouth){
  const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,map:pattern.map});
  pattern.viewers.add(material);
  material.addEventListener('dispose',()=>pattern.viewers.delete(material));
  material.userData.campusCast=true;
  material.customProgramCacheKey=()=>studio?'atelier-paper-2':'atelier-campus-2';
  material.onBeforeCompile=shader=>{
   campusJoints.skin(shader);
   shader.uniforms.atelierNight=light;
   shader.uniforms.atelierMouth=mouth;
   // The inversion stroke is one-sided. Store its pressure in the spare
   // UV channel and thicken fine ink by at most three mm at a distance.
   shader.fragmentShader='uniform float atelierNight;uniform vec3 atelierMouth;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    #ifdef USE_MAP
     if(vMapUv.x<-.5&&!gl_FrontFacing)discard;
     if(vMapUv.x>=0.){
      // Lift the two corners of the existing lip stroke in its own UV
      // chart. The chin, blusher and eye socket never move with it.
      vec2 st=vMapUv,uv=st-vec2(.374,atelierMouth.x);
      if(abs(uv.x)<.048&&abs(uv.y)<.031){
       float w=1.-smoothstep(.65,1.,max(abs(uv.x)/.048,abs(uv.y)/.031));
       float x=uv.x*atelierMouth.y;
       st.x+=w*(x-uv.x);
       st.y+=w*atelierMouth.z*min(1.,x*x/(atelierMouth.x>.85?.000325:.000016));
      }
      diffuseColor*=texture2D(map,st,-1.35);
     }
     diffuseColor.rgb*=mix(vec3(1.),vec3(.41,.51,.72),atelierNight);
    #endif
   `);
   if(!studio)shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    #ifdef USE_MAP
     if(vMapUv.x< -1.5&&vMapUv.y>.0001){
      float radius=.0025*gl_Position.w/projectionMatrix[1][1];
      float edge=clamp(radius-vMapUv.y,0.,.003)*smoothstep(.0001,.001,vMapUv.y);
      gl_Position.xy-=normalize(mat3(modelViewMatrix)*mat3(pose)*normal).xy*edge*
        vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
     }
    #endif
   `);
  };
  return material;
 }

 function sew(pattern,lod){
  const {reen,line,scale,bones:b,data:{palette,meshes,paint:charts}}=pattern;
  const skin=palette.map(value=>{
   const c=new T.Color(value);
   return [c.r,c.g,c.b].map(v=>Math.round(v*65535));
  });
  const parts=meshes[lod];
  let count=0,nIndex=0;
  for(const [,nv,ni,ink] of parts){
    count+=ink<0?nv:2*nv;
    nIndex+=ink<0?ni:2*ni;
  }
  const pos=new Float32Array(count*3),color=new Uint16Array(count*3),uv=new Float32Array(2*count);
  const bone=new Uint8Array(count*4),weight=new Uint8Array(count*4);
  const index=count<65536?new Uint16Array(nIndex):new Uint32Array(nIndex);
  const lids=lod?[]:Array.from({length:4},()=>new Float32Array(count*3));
  function tie(i,k,l=k,w=0){
    const j=i*4,b=Math.round(255*w);
    bone[j]=k;weight[j]=255-b;bone[j+1]=l;weight[j+1]=b;
  }
  // Bilinear weights on a closed ring, including the seam at +Z. Four
  // influences are enough to keep every ribbon attached to its lining.
  function panel(i,x,y,z){
   const {rings}=pattern;
   if(y>=rings[0])return tie(i,b.Torso);
   const angle=(Math.atan2(x,z)/step+sectors)%sectors;
   const k=Math.floor(angle),next=(k+1)%sectors;
   let j=1;
   while(j<rings.length-1&&y<rings[j])j++;
   const phase=angle-k;
   const lower=Math.round(255*Math.min(1,(rings[j-1]-y)/(rings[j-1]-rings[j])));
   const upper=255-lower,s=Math.round(upper*phase),t=Math.round(lower*phase);
   const row=b.Fold0+(j-1)*sectors;
   bone.set([j===1?b.Torso:row-sectors+k,j===1?b.Torso:row-sectors+next,row+k,row+next],4*i);
   weight.set([upper-s,s,lower-t,t],4*i);
  }
  function facing(i,x,y,z){
   if(y>=.977)return tie(i,b.Torso);
   // Blend across the back and stop at the open seam at either side.
   const slot=Math.max(0,Math.min(6,3+Math.atan2(x,-z)/.724));
   const j=Math.floor(slot),l=Math.min(6,j+1),f=slot-j;
   const high=y>.764;
   const row=b.Coat0+(high?0:7);
   const w=Math.round(255*Math.min(1,high?(.977-y)/.213:(.764-y)/.193));
   const s=Math.round((255-w)*f),t=Math.round(w*f);
   bone.set([high?b.Torso:row-7+j,high?b.Torso:row-7+l,row+j,row+l],4*i);
   weight.set([255-w-s,s,w-t,t],4*i);
  }
  function dress(i,kind,k,x,y,z){
   switch(kind){
    case 'head':return tie(i,b.Skull);
    case 'Curl':return tie(i,b.Skull,b.Curl,smooth((y-line-.153)/.056));
    case 'Bunch':return tie(i,b.Skull,b['Bunch'+k],smooth((line-.071-y)/.038));
    case 'Tail':
     if(y>1.32)return tie(i,b.Skull,b.Tail,smooth((1.53-y)/.21));
     if(y>.843)return tie(i,b.Tail,b.Lengths,smooth((1.32-y)/.477));
     return tie(i,b.Lengths,b.Tips,smooth((.843-y)/.406));
    case 'Neck':return tie(i,b.Torso,b.Skull,smooth((y-line+.103)/.054));
    case 'Brooch':return tie(i,b.Torso,b.CapR,.42*smooth((-x-.067)/.103));
    case 'Wrap':return facing(i,x,y,z);
    case 'Tier':case 'Dress':return panel(i,x,y,z);
    case 'Globe':return tie(i,b['Eye'+k]);
    case 'Boot':return tie(i,b['Shoe'+k]);
    case 'Leg':case 'Calf':{
     if(reen&&y>.742)return tie(i,b['Thigh'+k],b.Waist,smooth((y-.742)/.147));
     const ankle=reen?.069:.162;
     if(y<ankle+.069)return tie(i,b['Shoe'+k],b['Calf'+k],smooth((y-ankle)/.069));
     return tie(i,b['Calf'+k],b['Thigh'+k],smooth((y-(reen?.385:.427))/.096));
    }
    case 'Puff':
     if(y>1.215)return tie(i,b.Torso,b['Cap'+k],smooth((1.314-y)/.099));
     return tie(i,b['Cap'+k],b['Upper'+k],smooth((1.215-y)/.092));
    case 'Sleeve':
     if(reen&&y>1.123)return tie(i,b.Torso,b['Cap'+k],smooth((1.207-y)/.084));
     if(reen&&y>1.021)return tie(i,b['Cap'+k],b['Upper'+k],smooth((1.123-y)/.102));
     if(reen&&y<.741){
      // Leave the real palm on the prop. Let the cloth gather below
      // the wrist while sharing the old forearm seam and normal.
      tie(i,b['Hand'+k],b['Fall'+k],smooth((y-.604)/.137));
      const cuff=Math.round(weight[4*i]*smooth((.738-y)/.065));
      bone[4*i+2]=b['Cuff'+k];weight[4*i+2]=cuff;weight[4*i]-=cuff;
      return;
     }
     if(!reen&&y<.908)return tie(i,b['Lower'+k],b['Hand'+k],smooth((.908-y)/.049));
     if(reen){
      tie(i,b['Upper'+k],b['Fall'+k],smooth((1.021-y)/.166));
      // Only the cloth above the grip can be lifted by a rising knee.
      const lift=Math.round(weight[4*i+1]*smooth((y-.741)/.092));
      bone[4*i+2]=b['Lift'+k];weight[4*i+2]=lift;weight[4*i+1]-=lift;
      return;
     }
     return tie(i,b['Upper'+k],b['Lower'+k],smooth((1.114-y)/.091));
    case 'Glove':
     if(y<.817)return tie(i,b['Knuckles'+k],b['Digits'+k],smooth((.817-y)/.046));
     return tie(i,b['Hand'+k],b['Knuckles'+k],smooth((.86-y)/.043));
    default:return tie(i,b.Torso);
   }
  }
  let v=0,k=0;
  for(const [name,n,ni,ink,paint,stream] of parts){
    const data=atob(stream),byte=j=>data.charCodeAt(j);
    let j=0;
    function u16(){return byte(j++)|byte(j++)<<8}
    function s16(){return u16()<<16>>16}
    const side=name.endsWith('L')?'L':'R';
    const kind=/[LR]$/.test(name)?name.slice(0,-1):name;
    for(let i=v;i<v+n;i++){
      const x=s16()/32767,y=s16()/32767+line-.65,z=s16()/32767;
      pos[i*3]=x*scale;pos[i*3+1]=y*scale;pos[i*3+2]=z*scale;
      // Keep the entire measured lid sweep (lowest point -31.1 mm)
      // untouched. Taper only the outer cheek just under it, carrying
      // the side lock, bandage and linework through the same field.
      if(kind==='head'&&y<line-.032&&y>line-.069&&z>0){
        const depth=line-y,across=Math.abs(x);
        const arc=smooth((depth-.032)/.014)*smooth((.069-depth)/.021);
        const edge=smooth((across-.012)/.025)*smooth((.093-across)/.026);
        pos[i*3]-=Math.sign(x)*scale*(reen?.0037:.0027)*arc*edge*smooth(z/.016);
      }
      dress(i,kind,side,x,y,z);
      uv[i*2]=-.25;
    }
    // Keep the supplied flats, but let the ink-dark locks separate in
    // shade and the fringe cast a soft shadow on the upper iris. Bake
    // these into the same stream as the garment colours at every LOD.
    const hair=kind==='head'||kind==='Tail'||kind==='Curl'||kind==='Bunch';
    for(let i=v;i<v+n;i++){
      const id=byte(j++),c=3*i;
      color.set(skin[id],c);
      const y=pos[c+1]/scale-line;
      if(paint==='Globe'){
        const shadow=smooth((y+.006)/.016)*smooth((pos[c+2]/scale-.034)/.014);
        color[c]*=1-.31*shadow;color[c+1]*=1-.37*shadow;color[c+2]*=1-.19*shadow;
      }else if(!paint&&hair){
        const x=Math.abs(pos[c]/scale),front=smooth((pos[c+2]/scale+.107)/.169);
        const band=1-smooth(Math.abs(y-.058-.24*x)/.042);
        if(reen&&(id===2||id===3||id===4)){
          const light=(.12+front*.35+band*(.67+.55*front))*(id===2?.67:id===4?.84:1);
          color[c]+=light*560;color[c+1]+=light*412;color[c+2]+=light*1110;
        }else if(!reen&&(id===45||id===46||id===48||id===76)){
          const shade=.5+.5*smooth((.04-y)/.13)-.45*band;
          color[c]*=1-.121*shade;color[c+1]*=1-.085*shade;color[c+2]*=1-.026*shade;
        }
      }
    }
    if(paint)for(let i=v;i<v+n;i++){
      const u=u16()/65535;
      uv[2*i]=paint==='Face'?.75*Math.max(.001,Math.min(.999,2*u-.5)):(1544+496*u)/2048;
      const t=u16()/65535;
      uv[2*i+1]=paint==='Globe'&&charts.length>2?(t+(side==='R'?1:0))*.5:t;
    }
    if(paint==='Face'&&!lod)for(let eye=0;eye<2;eye++){
      const nMoved=u16(),vertices=new Uint16Array(nMoved);
      for(let i=0;i<nMoved;i++)vertices[i]=u16();
      for(const i of vertices)for(let t=0;t<2;t++)for(let d=0;d<3;d++)
        lids[eye*2+t][3*(v+i)+d]=s16()*scale/1e6;
    }
    if(ink>=0)for(let i=v;i<v+n;i++){
      const q=i+n;
      for(let d=0;d<3;d++)pos[3*q+d]=pos[3*i+d]+(byte(j++)<<24>>24)*scale/44000;
      if(paint==='Face')for(const lid of lids)lid.copyWithin(3*q,3*i,3*i+3);
      const inkTone=palette[ink];
      uv[2*q]=inkTone===0x272638?-2:inkTone===0xc7c4d5?-3:-1;
      uv[2*q+1]=Math.hypot(pos[3*q]-pos[3*i],pos[3*q+1]-pos[3*i+1],pos[3*q+2]-pos[3*i+2]);
      color.set(skin[ink],3*q);
      for(let d=0;d<4;d++){
        bone[4*q+d]=bone[4*i+d];weight[4*q+d]=weight[4*i+d];
      }
    }
    const start=k;
    for(let i=0;i<ni;i++)index[k++]=v+u16();
    if(ink>=0)for(let i=start;i<start+ni;i+=3){
      const a=index[i],b=index[i+1],c=index[i+2];
      if(!uv[2*(a+n)+1]&&!uv[2*(b+n)+1]&&!uv[2*(c+n)+1])continue;
      index[k++]=c+n;index[k++]=b+n;index[k++]=a+n;
    }
    v+=ink<0?n:2*n;
   }
  const g=new T.BufferGeometry();
  g.setIndex(new T.BufferAttribute(index.subarray(0,k),1));
  g.setAttribute('position',new T.BufferAttribute(pos,3));
  g.setAttribute('color',new T.BufferAttribute(color,3,true));
  g.setAttribute('uv',new T.BufferAttribute(uv,2));
  g.setAttribute('skinIndex',new T.BufferAttribute(bone,4));
  g.setAttribute('skinWeight',new T.BufferAttribute(weight,4,true));
  g.morphTargetsRelative=true;
  if(lids.length)g.morphAttributes.position=lids.map(p=>new T.BufferAttribute(p,3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
 }

 // One decoded geometry per visible distance. Morph weights, the detached
 // skeleton and the trailing motion belong to the wearer, including peers.
 function acquire(pattern,lod){
  const level=pattern.levels[lod]??={g:sew(pattern,lod),refs:0};
  level.refs++;
  return level.g;
 }
 function release(pattern,lod){
  const level=pattern.levels[lod];
  if(!--level.refs){
   level.g.dispose();pattern.levels[lod]=null;
  }
 }
 function create(key,light,lod,studio){
  const pattern=patterns.get(key);
  const {reen,eye,top,names,anchors,bones}=pattern;
  const mesh=new T.Group();
  mesh.name='校园角色 · '+key;mesh.userData.campusCast=key;
  let current=Math.min(2,lod),disposed=false;
  if(!current)detail(pattern);
  const geometry=acquire(pattern,current);
  const rig=createCampusPose(T,names,anchors,key,top,geometry);
  const mouth={value:new T.Vector3(reen?.835:.863,1,0)};
  const skin=new T.SkinnedMesh(geometry,surface(pattern,light,studio,mouth));
  skin.name=key;skin.userData.campusCast=key;skin.bindMode='detached';
  skin.bind(rig.skeleton,new T.Matrix4());
  skin.matrixAutoUpdate=false;
  skin.updateMatrixWorld=T.Object3D.prototype.updateMatrixWorld;
  skin.boundingSphere=new T.Sphere(new T.Vector3(0,.91,0),1.66);
  mesh.add(skin);
  const m=rig.frames,angles=new T.Euler(),offset=new T.Vector3();
  function hinge(joint,parent,x,y,z){
   offset.fromArray(anchors,3*bones[joint]);
   const i=3*bones[parent];
   offset.x-=anchors[i];offset.y-=anchors[i+1];offset.z-=anchors[i+2];
   m[joint].makeRotationFromEuler(angles.set(x,y,z,'YXZ')).setPosition(offset).premultiply(m[parent]);
  }
  let warmth=0;
  function face(s,blink,time,dt,fresh){
   // Rotate about each cornea. A measured half-blink keeps the lid on the
   // globe instead of drawing a chord straight through the iris.
   const expression=s.expression==='auto'?'':s.expression,shutter=s.action==='photo';
   const lids=skin.morphTargetInfluences;
   let look=expression==='look'||expression==='look-r'?-.174:expression==='look-l'?.174:0;
   let pitch=0;
   if(!expression&&time&&current!==2&&!s.faceFront&&!shutter&&!s.reduced){
    // Brief saccades separated by held fixations; a walking player
    // looks into the turn before the chest has caught up.
    const tick=(time+(s.seed||0)+12)%8.36;
    const first=smooth((tick-.76)/.091)*smooth((1.48-tick)/.132);
    const second=smooth((tick-4.31)/.107)*smooth((5.51-tick)/.119);
    const attention=s.action==='bike'?.12:s.stride?.time>0?.34:1;
    look=Math.max(-.154,Math.min(.154,
      (first*.088-second*.063)*attention+.52*(s.lookAhead||0)));
    pitch=s.studying?.053:(.023*first-.016*second)*attention;
   }
   hinge('EyeL','Skull',pitch,look,0);
   hinge('EyeR','Skull',pitch,look,0);
   const wink=expression==='wink'||expression==='wink-l';
   const smile=expression==='happy'||expression==='smile'||wink||expression==='wink-r'?1:
     expression?0:s.action==='wave'||s.action==='heart'||s.action==='cheer'?.86:0;
   warmth+=(smile-warmth)*(fresh||expression||!time||!dt?1:1-Math.exp(-dt*13));
   // Different natural stroke widths on the two charts. Keep the
   // original tiny dot in Reen's neutral face recognisable.
   mouth.value.y=reen?.59-.35*warmth:.88-.21*warmth;
   mouth.value.z=reen?.001+.008*warmth:.0035+.009*warmth;
   if(current===0)for(let i=0;i<2;i++){
    const b=expression==='closed'||expression==='happy'?1:expression==='soft'?.5:
     wink?i:expression==='wink-r'?1-i:expression?0:shutter&&i?1:Math.min(1,Math.max(0,blink||0));
    lids[2*i]=1-Math.abs(2*b-1);lids[2*i+1]=Math.max(0,2*b-1);
   }
  }
  const upright=new T.Matrix4(),local=new T.Matrix4(),knees=[new T.Vector3(),new T.Vector3()];
  const ankles=[new T.Vector3(),new T.Vector3()];
  const lap=reen?[0,.19,.586,.925,1]:[0,.19,.555,.955,1];
  const tuck=new T.Matrix4(),roll=reen?[0,.234,.91,.42,.02]:[0,.17,.54,.44,.025];
  const drop=reen?[0,.078,.087,.039,-.171]:[0,.072,.083,.063,-.198];
  const sideDrop=reen?[0,.023,-.055,-.137,-.252]:[0,.021,-.071,-.171,-.317];
  const lead=[0,.14,.442,.886,1.05],width=[0,.109,.154,.19,.226];
  const behind=reen?[0,.006,-.031,-.062,-.12]:[0,.008,-.061,-.148,-.293];
  // Exact step of a damped oscillator with a piecewise constant target,
  // in the wearer's frame. No displacement survives a cut or a recycle.
  const cloth=new Float64Array(8),freq=Math.sqrt(1-.76*.76);
  function follow(slot,goal,rate,dt,reset){
   if(reset){cloth[slot+1]=0;return cloth[slot]=goal}
   const v=cloth[slot+1],x=cloth[slot]-goal,q=rate*dt;
   const damp=Math.exp(-.76*q),c=Math.cos(freq*q),sn=Math.sin(freq*q)/freq;
   cloth[slot+1]=damp*((c-.76*sn)*v-rate*sn*x);
   return cloth[slot]=goal+damp*((c+.76*sn)*x+v*sn/rate);
  }
  let sweep=0,fold=0,tip=0,rollBack=0;
  function drape(s,seat,activity){
   const {pins,scale}=pattern;
   const frame=m.Waist,e=frame.elements;
   const yaw=Math.atan2(e[8],e[10]),height=Math.hypot(e[0],e[1],e[2]);
   upright.makeRotationY(yaw).scale(offset.setScalar(height)).setPosition(e[12],e[13],e[14]);
   local.copy(upright).invert();
   const right=knees[0].setFromMatrixPosition(m.CalfR).applyMatrix4(local).divideScalar(scale);
   const left=knees[1].setFromMatrixPosition(m.CalfL).applyMatrix4(local).divideScalar(scale);
   const shoeR=ankles[0].setFromMatrixPosition(m.ShoeR).applyMatrix4(local).divideScalar(scale);
   const shoeL=ankles[1].setFromMatrixPosition(m.ShoeL).applyMatrix4(local).divideScalar(scale);
   const bike=s.action==='bike',squat=s.squat||0;
   const reach=Math.max(0,left.z,right.z);
   const liftKnee=Math.max(left.y,right.y);
   const bend=Math.max(seat,squat,smooth((liftKnee+.156)/.142));
   // A knee can pass the next row on a sprint, and the heel can swing
   // *behind* the shin on recovery. Test both in the pelvis frame. The
   // skirt rim reaches only partway down the shin in a slower stride.
   const kick=smooth((liftKnee+.36)/.16);
   const rearR=right.z+(shoeR.z-right.z)*Math.min(1,Math.max(0,.546+right.y)/Math.max(.035,right.y-shoeR.y));
   const rearL=left.z+(shoeL.z-left.z)*Math.min(1,Math.max(0,.546+left.y)/Math.max(.035,left.y-shoeL.y));
   const rear=Math.max(0,-Math.min(rearR,rearL)-.103);
   const wind=fold*(1-bend),drag=.013*activity;
   for(const pin of pins){
    const {key,j,cos,sin,x,y,z}=pin;
    const side=smooth(.5+sin*1.21);
    const knee=sin>0?left:right,other=sin>0?right:left;
    const l=lead[j],power=lap[j],lift=drop[j];
    const front=smooth((cos+.114)/.764),outer=smooth((.45-cos)/1.45);
    // Move the leading edge ahead of a rising knee. The opposite hem
    // lifts less and falls back a fraction of a beat after foot contact.
    const zLeg=right.z+(left.z-right.z)*side;
    const runner=Math.max(0,zLeg-(reen?.079:.035),reach-(reen?.192:.118));
    const trail=Math.max(0,-zLeg-.107);
    let dz=l*(front*runner*.947-outer*trail*.86-drag-wind*.21);
    let dy=l*(front*runner*.23+outer*trail*.205+wind*.059);
    const lower=j===4?1:j===3?.5:0;
    let dx=l*((sweep+(tip-sweep)*lower)*.145+sin*.007*activity);
    if(!reen&&j>1&&bend<1){
     const shift=front*Math.max(0,reach-.067+kick*.036);
     const clearance=shift*(j===2?.66+kick*.32:j===3?1.035:1.13);
     const back=rear*(j===2?.113:j===3?.595:1.24)*smooth((.046-cos)/.77);
     dz+=Math.max(0,clearance-dz)*front;
     dz-=Math.max(0,back+dz)*smooth(-cos/.77);
     dy+=l*(.055*kick*front+.099*back);
     dx+=sin*front*kick*(j===2?.038:.017);
     // Residual air drag may not pull the lining back through a knee.
     dz+=lower*Math.min(0,rollBack-fold)*.069*(1-front);
    }
    if(bend>0){
     // Project the apron over the thigh, then let the ruffles drop
     // past the knee. The rear gathers behind the hips on a saddle.
     const share=.5-.5*smooth(Math.abs(sin)*1.9);
     const ky=j===4?knee.y+(other.y-knee.y)*share:Math.max(knee.y,other.y-.034-.314*Math.abs(sin));
     const kz=knee.z+(other.z-knee.z)*share;
     const fz=power*(Math.max(.238,kz)+.036)+.064-.014*(j===4);
     const fy=ky*power+lift+(bike&&j<4?(reen?.019:.032)*smooth((ky+.226)/.168):0);
     const back=smooth(-cos/.96);
     const fySide=sideDrop[j]+.33*power*Math.max(-.175,ky);
     const fyRear=bike?behind[j]:behind[j]*(reen?.89:.84)+.078*squat*power;
     // The inner dress rolls down the outside of the knee. Avoid
     // pulling its free hem up against the rising bell sleeve.
     const tuckSide=bike&&reen?(j===4?.57:1)*power*front*smooth((ky+.25)/.18):0;
     const targetY=fySide+(fy-fySide)*front+(fyRear-fySide)*back-.201*tuckSide*sin*sin;
     const targetZ=fz*(.395+.605*front)-(.395*fz+width[j])*back-.072*tuckSide*Math.abs(sin);
     const extra=Math.min(.064,Math.max(0,Math.abs(knee.x)-.047));
     const gather=bike?(reen?.115:.049)*power*front*smooth((ky+.191)/.153):0;
     const targetX=sin*(width[j]+extra*(.26+.81*power)+.026*front-gather);
     dx+=bend*(targetX-x-dx);dy+=bend*(targetY-y-dy);dz+=bend*(targetZ-z-dz);
    }
    // Keep local folds in full 3D. The lower rings stay near vertical
    // when the rider leans over the bars. The belt still follows the spine.
    const joint=m[key].copy(upright);
    // Swing each band over the thigh. Turning its local normal with the
    // fold leaves the outer layers above the lining on a horizontal lap.
    if(bend)joint.multiply(tuck.makeRotationX(-bend*roll[j]*front));
    offset.set(scale*(x+dx),scale*(y+Math.max(dy,-y-e[13]/(height*scale)+.072)),scale*(z+dz));
    offset.applyMatrix4(upright);
    if(j===1){
     const carry=scale*(1-bend*.69);
     const p=offset;
     p.x+=.48*carry*((e[0]-upright.elements[0])*x+e[4]*y+(e[8]-upright.elements[8])*z);
     p.y+=.48*carry*(e[1]*x+(e[5]-height)*y+e[9]*z);
     p.z+=.48*carry*((e[2]-upright.elements[2])*x+e[6]*y+(e[10]-upright.elements[10])*z);
    }
    joint.setPosition(offset);
   }
   for(const {key,x,y,z,front,outer} of pattern.coat){
    const side=(outer>0?left:right),power=y<-.15?1:.45;
    const lift=power*(.266-.204*front+.106*squat);
    const catchAir=power*front*(.035+front*Math.max(.136,side.z*.55));
    const dx=.039*power*bend*front*outer+power*sweep*.102;
    const dy=bend*lift+.034*power*activity;
    const dz=bend*catchAir-power*(drag+wind*.163);
    offset.set(x+dx,Math.max(y+dy,-e[13]/(height*scale)+.172),z+dz).multiplyScalar(scale).applyMatrix4(upright);
    m[key].copy(upright).multiply(tuck.makeRotationX(-.46*front*power*bend)).setPosition(offset);
   }
  }
  function layers(s,time,dt,fresh){
   const cycling=s.action==='bike',seated=cycling?1:s.seat||0;
   const gait=s.stride,activity=gait?.time?gait.amount||0:0;
   const strength=time?activity*(.052+.071*(gait?.jog||0)):0;
   const phase=time?time*2.54+(s.seed||0):0;
   const turn=time?Math.max(-1,Math.min(1,s.turn||0)):0;
   const reset=fresh||!dt||!time||s.reduced||current===2;
   const force=.097*turn+strength*(gait?.follow||0);
   sweep=follow(0,force,21,dt,reset);
   tip=follow(2,sweep,15,dt,reset);
   fold=follow(4,strength+seated*.21,17,dt,reset);
   rollBack=follow(6,fold,11,dt,reset);
   if(reen){
    // The forelock bends from the root, the short ties pivot below the
    // beads. Keep a separate, slower response for the open back panels.
    hinge('Curl','Skull',-.31*fold,.12*sweep,.021*Math.sin(phase)+.61*sweep);
    for(const k of ['L','R']){
     const u=k==='L'?1:-1;
     const low=s.squat||0;
     hinge('Bunch'+k,'Skull',fold*.6+.64*low,.5*sweep,.94*tip+u*.023*Math.sin(phase));
     const cuff=m['Cuff'+k].copy(m['Hand'+k]);
     const fall=m['Fall'+k].copy(m['Lower'+k]);
     const lift=m['Lift'+k].copy(fall);
     if(s.fresh)continue;
     if(cycling){
      // Keep the wrist and sleeve opening on the handlebar. A local
      // pressure fold responds to the pedal on that side only.
      const e=lift.elements;
      const load=smooth((m['Calf'+k].elements[13]-m.Waist.elements[13]+.392)/.22);
      const sx=1-.46*load,sy=1-.24*load;
      e[0]*=sx;e[4]*=sx;e[8]*=sx;
      e[1]*=sy;e[5]*=sy;e[9]*=sy;
      e[12]+=.073*u*load;e[13]+=.042*load;
      continue;
     }
     const photo=s.cameraGrip??+(s.action==='photo'),heart=s.heartGrip??+(s.action==='heart');
     const hold=photo+heart;
     const pass=activity*smooth((.247-Math.abs(cuff.elements[14]-m.Waist.elements[14]))/.147);
     const lap=seated;
     // Keep the roll between the elbow and wrist outside the moving
     // knee and the bows. Offsets belong to cloth, never to the IK bones.
     fall.elements[12]+=u*(.116*heart+.011*lap+.018*pass);
     fall.elements[13]+=.002*lap;
     fall.elements[14]+=.098*heart;
     lift.copy(fall);
     if(heart){
      // Gather the elbow folds against the facing as the arms close.
      const l=lift.elements,sx=1-.295*heart,sz=1-.225*heart;
      l[0]*=sx;l[4]*=sx;l[8]*=sx;
      l[2]*=sz;l[6]*=sz;l[10]*=sz;l[13]+=.009*heart;
     }
     // The bell extends beyond the fist. Let it trail the arm, then
     // open to either side of the prop before the two cuffs meet.
     const x=u*(.026*heart+.069*photo+.077*pass)+.081*(tip-sweep);
     const y=.012*photo+.009*u*(tip-sweep)+.024*low;
     const z=-.046*heart-.022*photo+.064*u*(sweep-tip);
     const e=cuff.elements;
     e[12]+=x;e[13]+=y;e[14]+=z;
     if(hold){
      // Compress only the transverse fold facing the other hand.
      const shrink=1-.22*hold;
      e[0]*=shrink;e[4]*=shrink;e[8]*=shrink;
     }
    }
   }
   if(!reen){
    // The long curls settle on either side of the seat. Lift just the
    // last two links before the tips reach the ground on a deep squat.
    const low=Math.max(seated,s.squat||0);
    const shorten=(cycling?.102:.066)*low;
    m.Lengths.elements[13]+=.45*shorten;
    m.Tips.elements[13]+=shorten;
   }
   drape(s,seated,activity);
  }
  function player(trunk,head,hair,limbs,s,t,dt,fresh){
   if(disposed)return;
   // The fitting view is also an exact turntable of the supplied plate.
   // Moving and in-world poses always use the live gait and prop targets.
   const still=studio&&s.action==='idle'&&!s.fresh&&!s.flying;
   if(still){
    rig.bindPose();s.yTop=s.obj.position.y+top*s.obj.scale.y+.017;
    sweep=fold=tip=rollBack=0;cloth.fill(0);
   }else{
    rig.player(trunk,head,hair,limbs,s,t,dt,fresh);
    layers(s,t,dt,fresh);
   }
   face(s,s.lastBlink,still?0:t,dt,fresh);
  }
  function pose(data={}){
   rig.pose(data);
   layers(data,data.time||0,data.dt||0,!data.dt);
   face(data,data.blink,data.time,data.dt,!data.dt);
  }
  function level(value){
   const next=Math.min(2,value);
   if(disposed||next===current)return;
   if(!next)detail(pattern);
   const g=acquire(pattern,next);
   release(pattern,current);current=next;
   skin.geometry=g;skin.updateMorphTargets();rig.refit(g);
  }
  function dispose(){
   if(disposed)return;
   disposed=true;mesh.removeFromParent();mesh.clear();
   release(pattern,current);rig.dispose();skin.material.dispose();
  }
  return {mesh,skin,eye,key,level,pose,player,dispose};
 }
 return {load,create};
})();
