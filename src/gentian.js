// 不稳定发电机 / Gen, YF–05. The study is in metres, +Z forward.
// Retain the authored lid apertures and reversed ink shells. Give the
// formerly static silhouette a bind pose for the campus joint hierarchy.
let gentianAtlas;
function gentianSurface(studio){
  const T=THREE;
  // Only the complexion and the two identical eyeballs use UV charts.
  // Upload one atlas when the character is first selected, sharing it
  // between the wardrobe, the player and other visitors.
  if(!gentianAtlas&&typeof Image==='function'){
    const canvas=document.createElement('canvas');
    canvas.width=2048;canvas.height=1024;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
    gentianAtlas=new T.CanvasTexture(canvas);
    gentianAtlas.flipY=false;gentianAtlas.anisotropy=4;
    gentianAtlas.colorSpace=T.SRGBColorSpace;
    const painting=gentianAtlas.userData;
    painting.onReady=[];
    for(let i=0;i<2;i++){
      const sheet=new Image();
      sheet.onload=()=>{
        if(i)ctx.drawImage(sheet,1538,0,508,1024);
        else ctx.drawImage(sheet,sheet.width*.25,0,sheet.width*.5,sheet.height,0,0,1536,1024);
        gentianAtlas.needsUpdate=true;
        if(painting.first){
          const callbacks=painting.onReady;
          painting.onReady=null;
          for(const done of callbacks)done();
        }else painting.first=true;
      };
      sheet.src='data:image/png;base64,'+gentianPaint[i];
    }
  }
  const options={vertexColors:true,side:T.DoubleSide,map:gentianAtlas||null};
  const material=studio?new T.MeshBasicMaterial(options):new T.MeshPhongMaterial({...options,specular:0});
  if(!studio&&typeof campusClothingLight==='function')campusClothingLight(material);
  const light=material.onBeforeCompile;
  material.customProgramCacheKey=()=>studio?'gen-paper':'gen-campus';
  material.onBeforeCompile=(shader,renderer)=>{
    light.call(material,shader,renderer);
    campusJoints.shader(shader);
    // The cloth has two sides. The enlarged inverted ink cage has one.
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #ifdef USE_MAP
        if(vMapUv.x<-.5&&!gl_FrontFacing)discard;
        if(vMapUv.x>=0.){
          // Preserve the lash tips and the small specular point even
          // where the meridians converge at the centre of the pupil.
          diffuseColor*=texture2D(map,vMapUv,-1.35);
        }
      #endif
    `);
    if(!studio){
      // At walking distance a 1 mm contour is narrower than a pixel.
      // Broaden just the ink, fading its contrast on small screens.
      shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        #ifdef USE_MAP
          if(vMapUv.x< -1.5 && vMapUv.y>.0001){
            float radius=.0028*gl_Position.w/projectionMatrix[1][1];
            float offset=clamp(radius-vMapUv.y,0.,.003)*smoothstep(.0001,.001,vMapUv.y);
            gl_Position.xy-=transformedNormal.xy*offset*vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
          }
        #endif
      `);
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        float shade=dot(outgoingLight,vec3(.27,.63,.10))/(.004+dot(diffuseColor.rgb,vec3(.27,.63,.10)));
        vec3 page=diffuseColor.rgb*mix(vec3(.37,.46,.65),vec3(1.),smoothstep(.12,.81,shade));
        outgoingLight=mix(page,outgoingLight,.22);
        #ifdef USE_MAP
          float soft=smoothstep(1.,4.,vViewPosition.z);
          if(vMapUv.x< -2.5)outgoingLight*=1.-.64*soft;
          else if(vMapUv.x< -1.5)outgoingLight=mix(outgoingLight,vec3(.14,.19,.29),soft);
        #endif
        #include <opaque_fragment>
      `);
    }
  };
  return material;
}

function makeGentian({preview,joints,parents,head,hair,trunk,hem,train,waist,limbs,link}){
  const T=THREE;
  const material=gentianSurface(preview);
  const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
  const skin=gentianPalette.map(value=>{
    const c=new T.Color(value);
    return [c.r,c.g,c.b].map(v=>Math.round(v*65535));
  });
  // The atelier's ground plane is 721.955 drawing units below the eyes.
  const eyeLine=1.44391;
  function rest(r){
    r[trunk].position.set(0,.843,0);r[trunk].scale.set(1,1.055,1);
    r[head].position.set(0,.59,-.01);
    r[head].scale.set(.465,.47,.456);
    r[hem].position.set(0,.866,0);r[hem].scale.set(1.032,1.444,1.009);
    for(const k of [head,trunk,hem,hair,waist,train]){
      r[k].quaternion.identity();
      if(k===hair||k===waist||k===train){
        r[k].position.set(0,0,0);r[k].scale.setScalar(1);
      }
    }
    for(const a of limbs){
      const u=a.s;
      const upper=r[a.upper],lower=r[a.lower],palm=r[a.palm];
      upper.scale.set(.837,1,.837);lower.scale.set(.827,1,.827);
      link(upper,u*.096,.384,0,u*.108,.208,0,.205);
      link(lower,u*.108,.208,0,u*.171,.024,.004,.245);
      r[a.fore].position.copy(lower.position);r[a.fore].scale.copy(lower.scale);
      r[a.fore].quaternion.copy(lower.quaternion);
      palm.position.set(u*.171,.024,.004);palm.quaternion.identity();palm.scale.setScalar(1);
      const thigh=r[a.thigh],shin=r[a.shin],shoe=r[a.shoe];
      thigh.scale.set(.76,1,.76);shin.scale.set(.78,1,.78);
      link(thigh,u*.062,.843,0,u*.039,.467,.018,.374);
      link(shin,u*.039,.467,.018,u*.027,.091,0,.374);
      shoe.position.set(u*.027,.091,0);shoe.quaternion.identity();shoe.scale.setScalar(1);
    }
  }
  function eyes(r,x=0,y=0){
    for(const a of limbs){
      const e=r[a.eye];
      // Rotate the globe about its measured centre. The pupil stays
      // on the iris and the entire assembly remains behind the lashes.
      e.position.set(a.s*.02995005/.465,(eyeLine+a.s*.00008-.843-1.055*.59)/(1.055*.47),.0355374/.456);
      e.scale.setScalar(1);e.rotation.set(-y,x,0,'YXZ');
    }
  }
  const bind=joints.map(()=>new T.Bone());
  rest(bind);eyes(bind);
  const inverses=bind.map((b,i)=>{
    if(parents[i]!==-1)bind[parents[i]].add(b);
    b.updateWorldMatrix(true,false);
    return b.matrixWorld.clone().invert();
  });
  // The bike, fingers and loose props are already in joint-local space.
  // Keep the original identity bind for every joint they use.
  const bodyJoints=new Set([trunk,head,hair,hem,waist,train]);
  for(const a of limbs)for(const k of ['eye','upper','fore','palm','thigh','shin','shoe'])bodyJoints.add(a[k]);
  for(let i=0;i<inverses.length;i++)if(!bodyJoints.has(i))inverses[i].identity();

  function* sew(lod){
    const parts=gentianMeshes[lod];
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
    function dress(i,kind,a,x,y,z){
      switch(kind){
        case 'head':return tie(i,head);
        case 'Tail':return tie(i,head,hair,smooth((1.525-y)/.342));
        case 'Neck':return tie(i,trunk,head,smooth((y-1.349)/.064));
        case 'Brooch':return tie(i,trunk,limbs[0].upper,.31*smooth((-x-.074)/.094));
        case 'Tier':{
          // Topstitch every layer to the same waist. The back gathers
          // above the rear wheel and the front follows the rising knee.
          const t=smooth((1.034-y)/.67),pin=1-smooth((1.042-y)/.29);
          const j=i*4,anchor=Math.round(255*pin),skirt=Math.round((255-anchor)*t);
          const tuck=Math.round(skirt*smooth((.12-z)/.316));
          bone.set([trunk,waist,hem,train],j);
          weight.set([anchor,255-anchor-skirt,skirt-tuck,tuck],j);
          return;
        }
        case 'Globe':return tie(i,a.eye);
        case 'Boot':return tie(i,a.shoe);
        case 'Calf':
          if(y<.225)return tie(i,a.shoe,a.shin,smooth((y-.162)/.064));
          return tie(i,a.shin,a.thigh,smooth((y-.427)/.09));
        case 'Puff':return tie(i,trunk,a.upper,smooth((1.303-y)/.136));
        case 'Sleeve':return tie(i,a.upper,a.fore,smooth((1.109-y)/.097));
        case 'Glove':return tie(i,a.palm);
        default:return tie(i,trunk);
      }
    }
    let v=0,k=0;
    for(const [name,n,ni,ink,paint,stream] of parts){
      const data=atob(stream),byte=j=>data.charCodeAt(j);
      let j=0;
      function u16(){return byte(j++)|byte(j++)<<8}
      function s16(){return u16()<<16>>16}
      const a=limbs[+name.endsWith('L')];
      const kind=/[LR]$/.test(name)?name.slice(0,-1):name;
      for(let i=v;i<v+n;i++){
        const x=s16()/32767,y=s16()/32767+eyeLine-.65,z=s16()/32767;
        pos[i*3]=x;pos[i*3+1]=y;pos[i*3+2]=z;
        dress(i,kind,a,x,y,z);
        uv[i*2]=-.25;
      }
      for(let i=v;i<v+n;i++)color.set(skin[byte(j++)],i*3);
      if(paint)for(let i=v;i<v+n;i++){
        const u=u16()/65535;
        uv[2*i]=paint==='Face'?.75*Math.max(.001,Math.min(.999,2*u-.5)):(1538+508*u)/2048;
        uv[2*i+1]=u16()/65535;
      }
      if(paint==='Face'&&!lod)for(let side=0;side<2;side++){
        const nMoved=u16(),vertices=new Uint16Array(nMoved);
        for(let i=0;i<nMoved;i++)vertices[i]=u16();
        for(const i of vertices)for(let t=0;t<2;t++)for(let d=0;d<3;d++)
          lids[side*2+t][3*(v+i)+d]=s16()/1e6;
      }
      if(ink>=0)for(let i=v;i<v+n;i++){
        const q=i+n;
        for(let d=0;d<3;d++)pos[3*q+d]=pos[3*i+d]+(byte(j++)<<24>>24)/44000;
        const inkTone=gentianPalette[ink];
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
      if(n>800)yield;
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
    return {g,tones:new Uint8Array(0),bare:k,anchor:null};
  }
  return {sew,rest,eyes,inverses,material};
}
