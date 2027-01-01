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
   bones,names,anchors,levels:[],map:null};
 }

 // Use the full width of each painted iris. Reen has independent left
 // and right highlights. Gen's two identical charts share the same tile.
 function atlas(pattern){
  if(pattern.map||!globalThis.document?.createElement)return pattern.map;
  const charts=pattern.data.paint,canvas=document.createElement('canvas');
  canvas.width=2048;canvas.height=1024;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
  const map=pattern.map=new T.CanvasTexture(canvas);
  map.flipY=false;map.anisotropy=4;map.colorSpace=T.SRGBColorSpace;
  map.userData.ready=Promise.all(charts.map(async (chart,i)=>{
   const sheet=new Image();
   sheet.src='data:image/png;base64,'+chart;
   await sheet.decode();
   if(!i)ctx.drawImage(sheet,sheet.width*.25,0,sheet.width*.5,sheet.height,0,0,1536,1024);
   else{
    const h=1024/(charts.length-1);
    ctx.drawImage(sheet,1538,(i-1)*h,508,h);
   }
   map.needsUpdate=true;
  }));
  return map;
 }
 function surface(pattern,light,studio){
  const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,map:atlas(pattern)});
  material.userData.campusCast=true;
  material.customProgramCacheKey=()=>studio?'atelier-paper':'atelier-campus';
  material.onBeforeCompile=shader=>{
   campusJoints.skin(shader);
   shader.uniforms.atelierNight=light;
   // The inversion stroke is one-sided. Store its pressure in the spare
   // UV channel and thicken fine ink by at most three mm at a distance.
   shader.fragmentShader='uniform float atelierNight;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    #ifdef USE_MAP
     if(vMapUv.x<-.5&&!gl_FrontFacing)discard;
     if(vMapUv.x>=0.)diffuseColor*=texture2D(map,vMapUv,-1.35);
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
     if(reen&&y<.741)return tie(i,b['Hand'+k],b['Lower'+k],smooth((y-.604)/.137));
     if(!reen&&y<.908)return tie(i,b['Lower'+k],b['Hand'+k],smooth((.908-y)/.049));
     return tie(i,b['Upper'+k],b['Lower'+k],smooth(((reen?1.015:1.114)-y)/(reen?.159:.091)));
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
      dress(i,kind,side,x,y,z);
      uv[i*2]=-.25;
    }
    for(let i=v;i<v+n;i++)color.set(skin[byte(j++)],i*3);
    if(paint)for(let i=v;i<v+n;i++){
      const u=u16()/65535;
      uv[2*i]=paint==='Face'?.75*Math.max(.001,Math.min(.999,2*u-.5)):(1538+508*u)/2048;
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
  const geometry=acquire(pattern,current);
  const rig=createCampusPose(T,names,anchors,key,top,geometry);
  const skin=new T.SkinnedMesh(geometry,surface(pattern,light,studio));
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
  function face(expression,blink,shutter,time){
   // Rotate about each cornea. A measured half-blink keeps the lid on the
   // globe instead of drawing a chord straight through the iris.
   const lids=skin.morphTargetInfluences;
   const look=expression==='look'?-.174:expression||!time?0:.048*Math.sin(time*1.42);
   const pitch=expression||!time?0:.019*Math.sin(time*.89);
   hinge('EyeL','Skull',pitch,look,0);
   hinge('EyeR','Skull',pitch,look,0);
   if(current===0)for(let i=0;i<2;i++){
    const b=expression==='closed'?1:expression==='wink'?i:expression?0:shutter&&i?1:Math.max(0,blink||0);
    lids[2*i]=1-Math.abs(2*b-1);lids[2*i+1]=Math.max(0,2*b-1);
   }
  }
  const upright=new T.Matrix4(),local=new T.Matrix4(),knees=[new T.Vector3(),new T.Vector3()];
  const lap=reen?[0,.19,.586,.925,1]:[0,.19,.555,.955,1];
  const tuck=new T.Matrix4(),roll=reen?[0,.234,.91,.42,.02]:[0,.17,.54,.44,.025];
  const drop=reen?[0,.078,.087,.039,-.171]:[0,.072,.083,.063,-.198];
  const sideDrop=reen?[0,.023,-.055,-.137,-.252]:[0,.021,-.071,-.171,-.317];
  const lead=[0,.14,.442,.886,1.05],width=[0,.109,.154,.19,.226];
  const behind=reen?[0,.006,-.031,-.062,-.12]:[0,.008,-.061,-.148,-.293];
  let sweep=0,fold=0;
  function drape(s,seat,activity){
   const {pins,scale}=pattern;
   const frame=m.Waist,e=frame.elements;
   const yaw=Math.atan2(e[8],e[10]),height=Math.hypot(e[0],e[1],e[2]);
   upright.makeRotationY(yaw).scale(offset.setScalar(height)).setPosition(e[12],e[13],e[14]);
   local.copy(upright).invert();
   const right=knees[0].setFromMatrixPosition(m.CalfR).applyMatrix4(local).divideScalar(scale);
   const left=knees[1].setFromMatrixPosition(m.CalfL).applyMatrix4(local).divideScalar(scale);
   const bike=s.action==='bike',squat=s.squat||0;
   const reach=Math.max(0,left.z,right.z);
   const bend=Math.max(seat,squat,smooth((Math.max(left.y,right.y)+.232)/.19));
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
    let dx=l*(sweep*.113+sin*.007*activity);
    if(bend>0){
     // Project the apron over the thigh, then let the ruffles drop
     // past the knee. The rear gathers behind the hips on a saddle.
     const share=.5-.5*smooth(Math.abs(sin)*1.9);
     const ky=j===4?knee.y+(other.y-knee.y)*share:Math.max(knee.y,other.y-.034-.314*Math.abs(sin));
     const kz=knee.z+(other.z-knee.z)*share;
     const fz=power*(Math.max(.238,kz)+.036)+.064-.014*(j===4);
     const fy=ky*power+lift+(bike&&j<4?.019*smooth((ky+.226)/.168):0);
     const back=smooth(-cos/.96);
     const fySide=sideDrop[j]+.33*power*Math.max(-.175,ky);
     const fyRear=bike?behind[j]:behind[j]*(reen?.89:.84)+.078*squat*power;
     const targetY=fySide+(fy-fySide)*front+(fyRear-fySide)*back;
     const targetZ=fz*(.395+.605*front)-(.395*fz+width[j])*back;
     const extra=Math.min(.064,Math.max(0,Math.abs(knee.x)-.047));
     const targetX=sin*(width[j]+extra*(.26+.81*power)+.026*front);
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
   const activity=s.stride?.amount||0;
   const strength=time?activity*(.052+.071*(s.stride?.jog||0)):0;
   const phase=time?time*3:0;
   const turn=time?Math.max(-1,Math.min(1,s.turn||0)):0;
   const follow=fresh||!dt?1:1-Math.exp(-dt*10);
   sweep+=(.086*turn+strength*Math.sin(phase)-sweep)*follow;
   fold+=(strength+seated*.21-fold)*follow;
   if(reen){
    // The forelock bends from the root, the short ties pivot below the
    // beads. Keep a separate, slower response for the open back panels.
    hinge('Curl','Skull',-.31*fold,.12*sweep,.021*Math.sin(phase)+.61*sweep);
    for(const k of ['L','R']){
     const u=k==='L'?1:-1;
     hinge('Bunch'+k,'Skull',fold*.6,.5*sweep,.7*sweep+u*.023*Math.sin(phase));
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
    sweep=fold=0;
   }else{
    rig.player(trunk,head,hair,limbs,s,t,dt,fresh);
    layers(s,t,dt,fresh);
   }
   face(s.expression,s.lastBlink,s.action==='photo',still?0:t);
  }
  function pose(data={}){
   rig.pose(data);
   layers(data,data.time||0,data.dt||0,!data.dt);
   face(data.expression,data.blink,false,data.time);
  }
  function level(value){
   const next=Math.min(2,value);
   if(disposed||next===current)return;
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
