// 西山 · four study alcoves, shared steps and supplies by the door.
// The loft frames, ladders, cupboard returns, window and heater refer to
// https://xszx.dlut.edu.cn/info/1007/6901.htm (photo 7)
// https://xszx.dlut.edu.cn/info/1007/14032.htm (photo 4) and
// https://houqin.dlut.edu.cn/zhineng/61.png . Furnishings, pictures and
// dimensions are original interpretations for four players in the game.
const dormCatalog={
  duvet:['床品',[
    ['lake','凌水蓝',0,'#367886'],['pine','松针绿',0,'#658155'],['apricot','杏子酱',0,'#cc704c'],
    ['iris','鸢尾紫',0,'#826488'],['snow','白日青',18,'#a4b7ab'],['berry','红果冬',26,'#a52f44']
  ]],
  poster:['海报',[
    ['ginkgo','银杏与风',0,'#dda732'],['bridge','晴天看桥',0,'#268783'],['cat','宿管大橘',0,'#e38845'],
    ['statics','简支梁',0,'#326494'],['night','海上月出',16,'#26456a'],['brick','主楼旧影',18,'#b05542']
  ]],
  lamp:['台灯',[
    ['amber','暖白折臂灯',0,'#dfaa62'],['mint','薄荷蘑菇灯',16,'#63aea8'],['peach','桃子蘑菇灯',16,'#de8279'],
    ['gold','黄铜阅读灯',22,'#ad7742']
  ]],
  chair:['椅子',[
    ['oak','原木靠背椅',0,'#d1ad7e'],['fern','绿绒转椅',32,'#3f7466'],
    ['bay','海蓝转椅',32,'#3d617b'],['cloud','奶油软包椅',38,'#dccbb7']
  ]],
  gift:['桌面',[
    ['cup','搪瓷杯',0,'#648ca3'],['plant','小盆栽',8,'#749458'],['ginger','橘猫摆件',20,'#e7964c'],
    ['tuxedo','奶牛猫摆件',20,'#404e56'],['globe','蓝色地球仪',22,'#336198']
  ]],
  frame:['相框',[
    ['sky','湖畔天鹅',0,'#77b8cd'],['tree','金秋留影',0,'#d39844'],
    ['portrait','室友合影',12,'#d68156'],['winter','初雪纪念',12,'#8b9db0']
  ]],
  mat:['桌垫',[
    ['wood','原木桌面',0,'#be9163'],['cream','亚麻桌垫',6,'#d7c0a0'],['blue','海洋格纹',9,'#246689'],['ink','墨绿格纹',9,'#2f5c52']
  ]],
  rug:['地毯',[
    ['tile','原色地砖',0,'#b6b0af'],['reed','苇草织毯',25,'#b08e62'],['indigo','靛蓝菱纹',35,'#3f6b88'],['garden','四叶花毯',40,'#577266']
  ]],
  curtain:['窗帘',[
    ['mist','雾白棉麻',0,'#ded8c7'],['wave','蓝色海浪',26,'#5c869e'],['tea','奶茶格纹',26,'#b48361'],['jade','冬青绒布',32,'#466155']
  ]],
  lighting:['照明',[
    ['daylight','明亮日光',0,'#d4e5eb'],['evening','暖黄灯串',20,'#e7ae5f'],['moon','月色星灯',28,'#737bbc']
  ]]
};
const dormShared=['rug','curtain','lighting'];
function dormOption(key,id){return dormCatalog[key]?.[1].find(v=>v[0]===id)}
// Turn only the player's own chair towards the centre aisle and the door.
function dormSeatFacing(slot){return (slot%2?-1:1)*(slot<2?.945:.483)}
function dormDefaults(slot=0){
  const i=[0,1,2,3].includes(slot)?slot:0;
  return {duvet:['lake','apricot','iris','pine'][i],poster:['bridge','cat','ginkgo','statics'][i],
    lamp:'amber',chair:'oak',gift:'cup',frame:i%2?'tree':'sky',mat:'wood'};
}
function dormVisualState(data={}){
  const members=[];
  const read=(input,defaults)=>{
    const out={...defaults};
    for(const key in defaults)if(dormOption(key,input?.[key]))out[key]=input[key];
    return out;
  };
  for(let i=0;i<4;i++){
    const row=Array.isArray(data?.members)?data.members.find(v=>v?.slot===i):null;
    const name=typeof row?.name==='string' ? Array.from(row.name.replace(/[\p{Cc}\p{Cf}]/gu,'')).slice(0,14).join('').trim():'';
    members.push({slot:i,name,turned:row?.turned===true,decor:read(row?.decor,dormDefaults(i))});
  }
  return {members,decor:read(data?.decor,{rug:'tile',curtain:'mist',lighting:'daylight'})};
}

function buildDormRoom(B){
  const X=6300,W=5.02,L=8.86,H=3.284,a=W*.5,l=L*.5,bedX=a-1.019;
  const b=B.frame(X,0),sides=[-1,1],saved=forcedLOD;
  const ivory='#edeadf',wall='#f2eee4',oat='#d9b38d',sand='#dec299',oak='#c59a71',walnut='#916643',
    steel='#969fa0',ink='#303c45',deep='#243842',white='#f5f2e9',trim='#bcb9ad',inner='#b6ac96',brass='#ba8a52';
  const root=new T.Group();root.position.x=X;root.visible=false;root.name='西山七舍 · 四人间';B.add(root);
  const canvas=(w,h)=>makeCanvas(w,h).getContext('2d');
  function fromPaper(ctx){
    const tex=new T.CanvasTexture(ctx.canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
    const mat=new T.MeshBasicMaterial({map:tex,side:T.DoubleSide,toneMapped:false});
    return mat;
  }
  // A single depth unit is enough to break ties on 16-bit buffers. A
  // slope bias would pull oblique labels through their handles and books.
  function decal(mat){
    mat.polygonOffset=true;mat.polygonOffsetUnits=-1;
    return mat;
  }
  const planes=new T.PlaneGeometry(1,1);
  function card(frame,x,y,z,w,h,mat,rx=0,ry=0){
    const obj=new T.Mesh(planes,mat),[u,v]=frame.pt(x,z);
    obj.position.set(u-X,y+frame.y,v);obj.rotation.set(rx,frame.a+ry,0,'YXZ');obj.scale.set(w,h,1);
    root.add(obj);return obj;
  }
  // Collect fixed rectangles which share a texture into a single draw.
  function panels(width,height){
    const points=[],uvs=[],indices=[];
    function patch(q,x,y,z,w,h,tx=0,ty=0,tw=width,th=height,flat=false){
      const n=points.length/3;
      for(const [i,j] of [[0,0],[1,0],[1,1],[0,1]]){
        const dy=(j-.5)*h;
        const [u,v]=q.pt(x+(i-.5)*w,z+(flat?dy:0));
        points.push(u-X,y+q.y-(flat?0:dy),v);
        uvs.push((tx+1+i*(tw-2))/width,1-(ty+1+j*(th-2))/height);
      }
      indices.push(n,n+1,n+2,n,n+2,n+3);
    }
    patch.finish=mat=>{
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geo.setIndex(indices);
      root.add(new T.Mesh(geo,mat));
    };
    return patch;
  }
  const set=(ctx,col)=>ctx.fillStyle=col;
  function rect(ctx,x,y,w,h,col){set(ctx,col);ctx.fillRect(x,y,w,h)}
  function circle(ctx,x,y,r,col){ctx.beginPath();ctx.arc(x,y,r,0,TAU);set(ctx,col);ctx.fill()}
  function shape(ctx,p,col,line=0){
    ctx.beginPath();p.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
    if(line){ctx.strokeStyle=col;ctx.lineWidth=line;ctx.stroke()}
    else{ctx.closePath();set(ctx,col);ctx.fill()}
  }
  function grad(ctx,x1,y1,x2,y2,...colors){
    const g=ctx.createLinearGradient(x1,y1,x2,y2);
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g;
  }
  function label(ctx,s,x,y,h,col,align='center',width=480,style='sans-serif'){
    ctx.textBaseline='middle';ctx.font='bold '+h+'px '+style;ctx.textAlign=align;set(ctx,col);ctx.fillText(s,x,y,width);
  }
  function soft(ctx,x,y,w,h,c){
    ctx.save();ctx.translate(x,y);ctx.scale(w,h);
    const shade=ctx.createRadialGradient(0,0,.05,0,0,1);
    shade.addColorStop(0,c);shade.addColorStop(.49,c);shade.addColorStop(1,c.slice(0,7)+'00');
    rect(ctx,-1,-1,2,2,shade);ctx.restore();
  }
  // Keep the four painted surfaces at their original sizes. The facade
  // and trees store masks, while tiles and desks retain their sRGB inks.
  // Only the shared vectors change with the local or network clock.
  const light=new T.Vector4(),canopy=new T.Vector4(),solar=new T.Vector4();
  const ceilingSky=V3(),horizon=V3(),mist=V3(),lampTint=new T.Vector4(1,.92,.78,0);
  const roomLighting={
    roomRay:typeof uniforms!=='undefined'&&uniforms.uSun||{value:V3(.3,.8,.52).normalize()},
    roomLight:{value:light},roomLeaves:{value:canopy},roomSun:{value:solar},
    roomZenith:{value:ceilingSky},roomHorizon:{value:horizon},roomMist:{value:mist},lampTint:{value:lampTint}
  };
  function litPaper(ctx,key,lighting,mask=false){
    const mat=fromPaper(ctx);
    if(mask)mat.map.colorSpace=T.NoColorSpace;
    mat.customProgramCacheKey=()=>'dorm-'+key;
    mat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,roomLighting);
      shader.fragmentShader=`
        uniform vec4 roomLight,roomLeaves,roomSun,lampTint;
        uniform vec3 roomZenith,roomHorizon,roomMist,roomRay;
        vec3 dormLinear(vec3 c){
          c=clamp(c,0.,1.);
          return mix(pow((c+.055)/1.055,vec3(2.4)),c/12.92,vec3(lessThanEqual(c,vec3(.04045))));
        }
        float pool(vec2 d){return 1.-smoothstep(.15,1.,dot(d,d));}
      `+shader.fragmentShader.replace('#include <map_fragment>',`{
        vec4 ink=texture2D(map,vMapUv);
        float dark=roomLight.x,warm=roomLight.y,cloud=roomLight.z,haze=roomLight.w;
        ${lighting}
      }`);
    };
    return mat;
  }
  const roomFloor=canvas(544,960),floorMat=litPaper(roomFloor,'tiles',`
    // Trace the sill, stem and transom using the same slopes as the bunks.
    vec2 p=vec2(5.02*(vMapUv.x-.5),8.86*(1.-vMapUv.y));
    vec2 hit=vec2(p.x-p.y*roomSun.x,p.y*roomSun.y);
    float pen=.038+.023*p.y;
    float frame=(1.-smoothstep(.586-pen,.586+pen,abs(abs(hit.x)-.684)))*
      (1.-smoothstep(1.019-pen,1.019+pen,abs(hit.y-1.684)))*
      smoothstep(.043-pen,.043+pen,abs(hit.y-2.267));
    float shaft=frame*(1.-dark)*(1.-.92*cloud)*(1.-.95*haze);
    float bounce=pool((p-vec2(0.,1.18))/vec2(1.74,2.24));
    float ceiling=pool(vec2(p.x/.72,(mod(p.y-4.43+1.156,2.312)-1.156)/.97));
    vec3 paper=ink.rgb*mix(vec3(1.),vec3(.50,.57,.63),dark);
    paper*=mix(vec3(1.),vec3(.72,.80,.94),cloud*(1.-dark));
    paper*=mix(vec3(1.),lampTint.rgb,.27);
    vec3 beam=mix(vec3(1.,.923,.715),vec3(1.,.603,.265),warm);
    // Leave headroom in the pale tiles so the grout stays visible at noon.
    paper+=ink.rgb*beam*shaft*mix(.545,.282,smoothstep(.66,2.715,hit.y))*(1.-.415*paper);
    paper+=bounce*mix(vec3(.104,.121,.127),vec3(.057,.11,.196),dark)*(.3+.7*ink.r);
    paper+=lampTint.rgb*ceiling*(.025+.033*dark);
    diffuseColor.rgb=paper;
  `);
  const sky=canvas(1024,544),skyMat=litPaper(sky,'horizon',`
    // The window looks south. Project the campus light in the viewer's
    // direction so the lintel can hide the high sun, even in the mirror.
    vec3 p=vec3(6300.,1.217,-9.361)+vec3((vMapUv-.5)*vec2(17.25,9.2),0.);
    vec3 ray=normalize((p-cameraPosition)*vec3(-1.,1.,-1.));
    float dist=length(ray-roomRay),lunar=smoothstep(.564,.943,dark);
    float radius=mix(.00725,.0132,lunar);
    float glow=(1.-smoothstep(radius-.0014,radius+.0014,dist))+.46*exp(-dist*17.);
    vec3 air=mix(roomZenith,roomHorizon,exp(-max(0.,ray.y)*4.2));
    vec3 halo=mix(vec3(1.,.95,.81),vec3(.892,.923,1.),lunar);
    air=mix(air,halo,min(1.,glow)*(1.-cloud)*(1.-haze));
    // Premultiply before filtering so clear texels never darken a ridge.
    ink.rgb/=max(.001,ink.a);
    // Red is value, green separates warm brick from snow-catching roofs,
    // blue marks lit panes. Coverage keeps skyline edges antialiased.
    float v=ink.r,red=max(0.,2.*ink.g-1.),snow=max(0.,1.-2.*ink.g)*roomSun.w;
    vec3 stone=mix(vec3(.84,.988,1.066),vec3(1.043,1.,.929),smoothstep(.49,.92,v));
    vec3 day=v*mix(stone,vec3(1.256,.792,.629),red);
    day=mix(day,vec3(.866,.899,.924),snow);
    day*=mix(vec3(1.),vec3(1.084,.894,.772),warm);
    day*=mix(vec3(1.),vec3(.715,.774,.848),cloud);
    vec3 evening=vec3(.028,.085,.157)+vec3(.427,.414,.406)*v*v;
    evening+=vec3(.118,.148,.189)*snow;
    vec3 facade=mix(day,evening,smoothstep(.015,.964,dark));
    float lamps=smoothstep(.12,.76,dark+.069*cloud);
    vec3 glowTint=mix(vec3(1.,.809,.51),vec3(1.,.977,.853),smoothstep(.65,.83,vMapUv.y));
    facade=mix(facade,glowTint,lamps*ink.b);
    facade=mix(facade,roomMist,min(.84,.134*cloud+.61*haze));
    float ridge=smoothstep(.607,.765,vMapUv.y);
    vec3 distanceTint=mix(roomHorizon,roomMist,.36);
    facade*=mix(vec3(1.),vec3(.72,.895,1.061),ridge*(1.-.82*warm));
    facade=mix(facade,distanceTint,(.58+.31*haze)*ridge);
    float stars=smoothstep(.671,.69,vMapUv.y)*ink.b;
    diffuseColor.rgb=dormLinear(mix(air,facade,ink.a*(1.-stars*(1.-lamps))));
  `,true);
  skyMat.map.premultiplyAlpha=true;
  const vines=canvas(896,384),vineMat=litPaper(vines,'branches',`
    // Retain every bare branch behind the leaf mask. Sparse tips lose
    // colour before dense clusters, even if a season turns while indoors.
    float wood=min(1.,2.*ink.r),tone=ink.b/max(.001,ink.g);
    float leaves=ink.g*(1.-smoothstep(.025+.36*tone,.61+.39*tone,roomLeaves.w));
    float cover=leaves+(1.-leaves)*wood;
    vec3 bark=mix(vec3(.235,.211,.193)+vec3(.174,.135,.111)*ink.r,vec3(.83,.884,.931),smoothstep(.525,.89,ink.r)*roomSun.w);
    vec3 fresh=mix(vec3(.147,.279,.169),vec3(.788,.855,.427),tone);
    vec3 green=mix(vec3(.073,.214,.175),vec3(.611,.754,.304),tone);
    vec3 amber=mix(vec3(.358,.181,.081),vec3(1.075,.845,.298),tone);
    vec3 leaf=(fresh*roomLeaves.x+green*roomLeaves.y+amber*roomLeaves.z)/max(.001,1.-roomLeaves.w);
    vec3 tree=mix(bark,leaf,leaves/max(.001,cover));
    tree*=mix(vec3(1.),vec3(1.12,.89,.675),warm);
    tree*=1.-.18*cloud;
    tree=mix(tree,vec3(.051,.096,.151)+tree*vec3(.195,.24,.37),dark);
    diffuseColor=vec4(dormLinear(mix(tree,roomMist,.137*haze)),cover);
  `,true);
  vineMat.transparent=true;vineMat.depthWrite=false;
  card(b,0,1.217,-9.361,17.25,9.2,skyMat);
  card(b,0,.083,-6.521,11.836,5.251,vineMat);
  // Two depths of scenery, plus a faint reflection on the actual glazing.
  // Project the three ceiling strips and the two bed frames into the pane.
  const pane=new T.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,uniforms:roomLighting,
    vertexShader:`
      varying vec3 panePoint;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        panePoint=world.xyz;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`
      varying vec3 panePoint;
      uniform vec4 lampTint,roomSun,roomLight;
      void main(){
        vec3 p=panePoint-vec3(6300.,0.,0.);
        vec3 r=normalize(panePoint-cameraPosition);r.z=-r.z;
        vec3 high=p+r*(3.048-p.y)/max(.002,r.y);
        float strip=abs(mod(high.z+1.156,2.312)-1.156);
        float light=(1.-smoothstep(.068,.141,abs(high.x)))*
          (1.-smoothstep(.53,.69,strip))*(1.-smoothstep(2.94,3.01,abs(high.z)));
        vec3 side=p+r*(1.46-sign(r.x)*p.x)/max(.002,abs(r.x));
        float bed=(1.-smoothstep(.052,.118,abs(side.y-1.81)))+
          .55*(1.-smoothstep(.016,.045,abs(side.y-2.149)));
        bed*=1.-smoothstep(1.16,1.25,abs(abs(side.z)-1.465));
        float fade=1.-smoothstep(4.19,4.43,abs(side.z));
        float edge=1.-smoothstep(.018,.127,min(abs(abs(p.x)-1.35),abs(abs(p.x)-.095)));
        float frost=.041+.115*(1.-r.z)+.045*edge+.048*roomSun.z+.041*roomLight.w;
        float sheen=(.27*light+.081*bed*fade)*(.31+.69*lampTint.w);
        gl_FragColor=vec4(mix(vec3(.33,.53,.71),lampTint.xyz,sheen/(sheen+frost)),frost+sheen);
        #include <colorspace_fragment>
      }`
  });
  card(b,0,1.688,-l+.022,2.747,2.112,pane).renderOrder=2;
  function drawWindow(){
    // Use the empty sky canvas as scratch space. Adding the channels
    // preserves even the twigs hidden behind the summer canopy.
    const c=sky,v=vines,branch=randomSeed(4756),leaf=randomSeed(5188);
    const fine=(typeof thinDevice==='undefined'||!thinDevice)&&(typeof textureTier==='undefined'||textureTier>0);
    rect(v,0,0,896,384,'black');
    v.lineCap='round';
    // Reuse small flecked brush marks during this first paint only.
    // Neither the brushes nor their canvases are retained as textures.
    const brushes=[];
    for(let tile=0;tile<(fine?8:4);tile++){
      const pad=canvas(48,48),x=24,y=24,r=17;
      brushes.push(pad.canvas);
      // A shaded core and broken leaf sprays catching light from above.
      const tint=38+leaf()*95;
      soft(pad,x,y,r*.93,r*.64,'#00ff'+round(tint).toString(16)+'ea');
      for(let i=0;i<7;i++){
        const angle=leaf()*TAU,a=x+r*.71*cos(angle),b=y+r*.43*sin(angle);
        const value=round(clamp(tint+15-73*sin(angle)+leaf()*72-29,19,218));
        pad.fillStyle='rgb(0,255,'+value+')';pad.beginPath();
        for(let k=0;k<(fine?11:8);k++){
          const u=a+(leaf()-.5)*r*.82,z=b+(leaf()-.5)*r*.57;
          const w=(.72+leaf()*1.57)*(fine?1:1.4),d=w*(leaf()*1.8-1);
          pad.moveTo(u-w,z+d);pad.lineTo(u+.19*d,z-w*.67);pad.lineTo(u+w,z-d);pad.lineTo(u-.19*d,z+w*.75);
        }
        pad.fill();
      }
    }
    // Taper each trunk through its forks. The high part of red keeps
    // a snow cap on upper surfaces without obscuring the thin twigs.
    function stem(x,y,u,z,w){
      const dx=z-y,dy=x-u,q=.5*w/max(.1,hypot(dx,dy));
      const a=dx*q,b=dy*q;
      shape(v,[[x+a,y+b],[u+a*.81,z+b*.81],[u-a*.81,z-b*.81],[x-a,y-b]],'#800000');
      if(w>1.29)shape(v,[[x-.49*a,y-.49*abs(b)],[u-.36*a,z-.36*abs(b)]],'#eb0000',min(1.14,w*.43));
    }
    for(const [x,y] of [[62,98],[175,107],[289,81],[354,149],[537,129],[618,83],[747,111],[842,88]]){
      const base=x+branch()*61-30;
      let px=base,py=384;
      for(let j=0;j<12;j++){
        const z=y+211-j*19,u=mix(base,x,j/11)+branch()*12-6;
        stem(px,py,u,z,15-j*1.22);
        for(let side of sides){
          const q=branch()*(j?.87:.12),rootX=mix(u,px,q),rootY=mix(z,py,q);
          const a=u+side*(11+branch()*(74-j*4.2)),b=z-11-branch()*29;
          const m=mix(rootX,a,.4)+branch()*11-5,n=mix(rootY,b,.41+branch()*.31);
          stem(rootX,rootY,m,n,3.7-.23*j);stem(m,n,a,b,2.4-.146*j);
          for(let k=0;k<3;k++){
            const f=a+(branch()-.31)*37*side,h=b-branch()*23;
            const t=mix(m,a,k*.47),s=mix(n,b,k*.47);
            const jx=mix(t,f,.59),jy=mix(s,h,.39);
            v.beginPath();v.moveTo(t,s);v.lineTo(jx,jy);v.lineTo(f,h);
            v.lineWidth=.43+branch()*.72;
            const end=f+branch()*16-8,tip=h-branch()*8;
            if(fine&&k!==1){v.moveTo(jx,jy);v.lineTo(end,tip)}
            v.strokeStyle='#8c0000';v.stroke();
            const tile=floor(leaf()*brushes.length),w=32+branch()*31,d=w*(.72+leaf()*.41);
            c.drawImage(brushes[tile],f-w*.5,h-d*.5,w,d);
          }
        }
        px=u;py=z;
      }
    }
    v.globalCompositeOperation='lighter';v.drawImage(c.canvas,0,0);
    v.globalCompositeOperation='source-over';vineMat.map.needsUpdate=true;
    c.clearRect(0,0,1024,544);
    const rng=randomSeed(33061),skyline=randomSeed(844),shadeSeed=randomSeed(664);
    const paint=(value,tone=128,lit=0)=>'rgb('+value+','+tone+','+lit+')';
    for(let i=0;i<15;i++){
      const x=1024*rng(),y=162*rng();
      for(let k=0;k<6;k++)soft(c,x+rng()*109,y+rng()*12,16+rng()*34,1.7+rng()*7,'#ff80001c');
    }
    for(let i=0;i<79;i++)circle(c,1024*rng(),170*rng(),.33+rng()*.57,'#ff80ff9a');
    // Layered ridges lighten into the valley. Keep the taller ridgeline
    // ragged, with low-contrast wooded spurs fading toward the horizon.
    for(let j=0;j<3;j++){
      const h=144+31*j,t=155-22*j;
      c.beginPath();c.moveTo(0,544);
      for(let x=0;x<=1024;x+=fine?2:4){
        const crest=24*sin(x*.012+j*.92)+10*cos(x*.033-j*.24)+4*sin(x*.092+j)+1.7*cos(x*.23+j);
        c.lineTo(x,h+crest+skyline()*3.3);
      }
      c.lineTo(1024,544);c.fillStyle=grad(c,0,h-24,0,h+48,paint(t,115),paint(t+47,126));c.fill();
      for(let i=0;i<23;i++)soft(c,skyline()*1024,h+skyline()*51,21+skyline()*55,3+skyline()*9,'#eb800013');
    }
    for(const [x,y] of [[-22,241],[348,211],[742,248]]){
      const line=paint(197),edge=paint(97),shade=paint(72),reveal=paint(99,177);
      rect(c,x,y,339,292,grad(c,x,0,x+339,0,paint(111,213),paint(157,237),paint(136,231)));
      rect(c,x,y,339,41,grad(c,0,y,0,y+41,paint(116),paint(206),paint(189)));
      if(fine){
        for(let k=44;k<292;k+=2.5)rect(c,x,y+k,339,.51,'#6adc0051');
        for(let k=0;k<108;k++)rect(c,x+rng()*329,y+42+rng()*236,2+rng()*7,1.84,'#71cc005e');
      }
      // The shallow slate hip, folded flashing and the shaded eaves.
      shape(c,[[x-8,y],[x+23,y-16],[x+315,y-16],[x+348,y]],grad(c,0,y-16,0,y,paint(135,6),paint(84,16)));
      for(let j=0;j<48;j++)rect(c,x+23+j*6.17,y-16,.68,16,'#27380060');
      rect(c,x+21,y-17,295,1.6,paint(165,2));
      for(let j=0;j<3;j++){
        const u=x+61+j*112;
        rect(c,u,y-23,8,11,edge);rect(c,u+3,y-23,5,11,paint(142));
        rect(c,u-1,y-24,10,2,paint(193,6));rect(c,u,y-22,8,1.4,shade);
      }
      rect(c,x-5,y-1,349,4,paint(215,64));rect(c,x-4,y+2,347,2,edge);
      rect(c,x,y+4,339,9,grad(c,0,y+4,0,y+13,'#248000ac','#24800000'));
      rect(c,x,y+41,339,1.7,line);rect(c,x,y+42,339,2.3,paint(93,194));
      // A narrow return is visible beyond the main facade.
      shape(c,[[x+339,y],[x+354,y-8],[x+354,y+281],[x+339,y+292]],grad(c,x+339,0,x+354,0,paint(98,217),paint(83,219)));
      shape(c,[[x+339,y+1],[x+354,y-8],[x+354,y+32],[x+339,y+42]],paint(119));
      shape(c,[[x+315,y-16],[x+356,y-8],[x+340,y],[x+339,y]],paint(82,39));
      shape(c,[[x+340,y],[x+356,y-8]],paint(156),3);
      for(let r=0;r<6;r++)rect(c,x+345,y+8+r*41,4,22,shade);
      for(let j=0;j<4;j++){
        const u=x+4+j*110;
        rect(c,u-2,y+4,3,286,'#3b9e007a');rect(c,u,y+4,2,286,edge);rect(c,u+1,y+4,1.1,286,line);
      }
      for(let r=0;r<6;r++)for(let j=0;j<9;j++){
        const u=x+11+j*37,z=y+10+r*41,lit=shadeSeed(),t=lit>.46?87:119;
        const lamp=lit<.18?255:lit<.4?207:0;
        rect(c,u-2,z-1,26,26,reveal);rect(c,u,z,23,23,shade);
        rect(c,u+1,z+2,21,21,line);
        rect(c,u+2,z+3,19,19,grad(c,0,z+3,0,z+22,paint(t-25,128,lamp),paint(t+24,128,lamp*.61)));
        if(lit<.4)soft(c,u+11,z+12,24,23,'#8e80ff24');
        if(lit>.76||lit<.17)rect(c,u+2,z+9,3+shadeSeed()*6,13,paint(151,141,lamp*.51));
        if(shadeSeed()>.57)rect(c,u+12,z+9,8,5+shadeSeed()*8,paint(132,157,lamp*.46));
        rect(c,u+10,z+2,1.4,20,line);rect(c,u+1,z+8,21,1.3,line);
        rect(c,u-2,z+24,26,3,'#41960099');rect(c,u-2,z+23,26,1.8,line);
        if(j%2&&shadeSeed()>.16){
          rect(c,u+23,z+13,11,9,paint(84,176));
          rect(c,u+24,z+12,10,8,paint(194));
          circle(c,u+28,z+16,2.8,paint(119));circle(c,u+28,z+16,1.2,paint(155));
          rect(c,u+24,z+12,10,1,paint(226));
        }
      }
    }
    skyMat.map.needsUpdate=true;
  }
  function windowView(ctx,n){
    const u=typeof uniforms==='undefined'?null:uniforms;
    const climate=ctx.climate||(typeof campusWeather==='undefined'?null:campusWeather);
    const season=ctx.season??1,turn=ctx.seasonTurn??u?.uSeasonTurn?.value??0;
    const cloud=u?.uWeather?.value.y??ctx.rain??0,haze=climate?.haze??+(climate?.weather==='fog');
    light.set(n,u?.uEvening?.value||0,cloud,haze);
    if(u?.uGrowth)canopy.copy(u.uGrowth.value);
    else canopy.set(0,0,0,0).setComponent(season,1);
    if(u?.uZenith){
      ceilingSky.copy(u.uZenith.value);horizon.copy(u.uHorizon.value);mist.copy(u.uHaze.value);
    }else{
      ceilingSky.set(.29,.52,.78);horizon.set(.88,.93,.98);mist.copy(horizon);
    }
    const sun=u?.uSun?.value;
    const skew=sun?.x??-.42,rise=sun?.y??.69;
    solar.set(.5*skew,.36+rise*rise,ctx.rain??u?.uWeather?.value.x??0,season===3?1-turn:0);
    u?.uDormSun?.value.set(solar.x,solar.y);
  }
  function floorPlan(rug){
    const c=roomFloor,p=544/W,rng=randomSeed(5139);
    rect(c,0,0,544,960,'#c6bfb5');
    for(let j=0;j<12;j++)for(let k=0;k<7;k++){
      const x=k*544/7,y=j*80,t=.024+rng()*.068;
      rect(c,x,y,544/7-1,79,'rgba(255,248,244,'+t+')');
      rect(c,x,y,.9,80,'#6b615554');rect(c,x,y,544/7,.7,'#45393966');
    }
    for(let k=0;k<6273;k++)rect(c,rng()*544,rng()*960,.72+rng()*.72,1.2,'#6851431c');
    rect(c,0,0,544,960,grad(c,0,0,544,0,'#45322288','#473f3332','#f4f2dc17','#5e50392b','#291b12a6'));
    if(rug!=='tile'){
      const tint=dormOption('rug',rug)[3],gold='#e8d6b699';
      soft(c,277,480,116,375,'#3322157c');
      rect(c,183,197,180,547,tint);
      c.strokeStyle=gold;c.lineWidth=3;c.strokeRect(192,206,162,529);c.lineWidth=1;c.strokeRect(198,212,150,517);
      for(let i=0;i<544;i+=3)rect(c,184,199+i,178,.8,'#ecf1df22');
      for(let i=0;i<53;i++){
        rect(c,184+3.32*i,188+rng()*3,1.7,10,tint);rect(c,184+3.32*i,744,1.7,9+rng()*4,tint);
      }
      for(let j=0;j<5;j++)for(let i=0;i<3;i++){
        const x=224+i*49,y=262+j*104;
        if(rug==='garden'){
          for(let u of sides)for(let v of sides)circle(c,x+u*7,y+v*7,6,gold);
        }else shape(c,[[x,y-23],[x+14,y],[x,y+23],[x-14,y],[x,y-23]],gold,2);
      }
    }
    for(let s of sides){
      const x=272+s*p*(a-.413);
      const foot=(u,v,w,h,alpha)=>soft(c,272+u*p,480+v*p,w*p,h*p,'#2b1b11'+alpha);
      foot(1.442*s,0,.457,.451,'41');
      foot(1.593*s,4.167,.88,.388,'80');
      foot(1.593*s,4.212,.759,.231,'ac');
      for(let e of sides){
        foot(1.113*s,.236*e,.106,.069,'8e');
        foot(1.977*s,.747*e,.676,.725,'5c');
        foot(2.103*s,2.63*e,.595,.148,'59');
        for(let j of sides){
          const z=e*1.465+j*1.219;
          foot(1.472*s,z,.146,.145,'56');
          foot(1.472*s,z,.061,.067,'8c');
        }
      }
      soft(c,x,482,124,374,'#24160c6c');
    }
    // Keep the soft, static shade centred on the seat, including when turned.
    for(const {chair} of slots){
      const contact=(x,z,w,h,tint)=>{
        const [u,v]=chair.pt(x,z);
        soft(c,272+p*(u-X),480+960*v/L,w,h,tint);
      };
      contact(0,0,47,41,'#29190d68');
      for(let e of sides){
        contact(.194*e,.177,10,10,'#241c154d');
        contact(.228*e,-.192,10,10,'#241c154d');
      }
    }
    floorMat.map.needsUpdate=true;
  }
  forcedLOD=0;
  // The repair photos show painted walls, not the tiled exterior finish.
  // Reuse a small plaster map on both sides. The desk alcoves and overhead
  // lights stay fixed, so their soft contact shadows can be painted once.
  const plaster=canvas(768,288),ceil=canvas(352,592),surfaceNoise=randomSeed(17046);
  rect(plaster,0,0,768,288,grad(plaster,0,0,768,0,'#faf7eb','#e6e2d7','#deddd5','#d6d1c5'));
  rect(plaster,0,0,768,288,grad(plaster,0,0,0,288,'#42393136','#efebe400','#dad8d000','#463d352c'));
  for(const sign of sides){
    const x=384+sign*1.465*768/L;
    soft(plaster,x,192,146,121,'#4e3c2f30');
    soft(plaster,x,128,125,29,'#5541342e');
    soft(plaster,x,271,156,26,'#382b2030');
  }
  rect(ceil,0,0,352,592,grad(ceil,0,0,352,0,'#b7b3a8','#e0dcd1','#eae6de','#ddd9ce','#b9b6ab'));
  rect(ceil,0,0,352,592,grad(ceil,0,0,0,592,'#655e4b25','#ffffff00','#ffffff00','#62554b30'));
  for(let k=-1;k<=1;k++)soft(ceil,176,296+k*2.312*592/L,56,76,'#fffdf8a6');
  for(let image of [plaster,ceil])for(let i=0;i<3840;i++){
    rect(image,surfaceNoise()*image.canvas.width,surfaceNoise()*image.canvas.height,.7,.74,'#62534314');
  }
  const plasterMat=fromPaper(plaster),ceilingMat=fromPaper(ceil),wallPanel=panels(768,288);
  // The opaque, double-sided paint is the room shell. A second wall a few
  // millimetres behind it can win the depth test as the view turns. Run
  // the planes just past the corners and keep collision margins separate.
  card(b,0,.002,0,W,L+.024,floorMat,-PI/2);
  card(b,0,H-.006,0,W,L+.024,ceilingMat,PI/2);
  for(let s of sides){
    wallPanel(b.frame(s*(a-.004),0,-PI/2),0,H/2,0,L+.024,H+.016);
    b.box(s*(a-.027),.068,0,.061,.145,L,'#887561');
    b.box(s*(a-.071),H-.062,0,.147,.119,L,'#e1dac9',0,'flat');
    b.block(s*(a+6),0,12,L+24);
    b.block(0,s*(l+6),W+24,12);
    b.box(s*(a+1.39)/2,H/2,-l-.067,a-1.39,H,.146,wall,0,'flat');
    b.box(s*1.406,1.726,-l+.032,.094,2.143,.222,ivory,0,'flat');
    b.box(s*1.406,1.703,-l+.073,.028,2.164,.177,'#aeaaa1',0,'flat');
    b.box(s*.051,1.671,-l+.038,.073,2.073,.143,ivory,0,'flat');
    b.box(s*.094,1.468,-l+.104,.014,1.544,.014,'#546065',0,'flat');
    b.box(s*.158,1.397,-l+.104,.049,.154,.061,steel,0,'flat');
    b.box(s*.159,1.341,-l+.148,.026,.158,.037,ivory,0,'flat');
    for(let x of [.155,1.298])b.box(s*x,1.469,-l+.042,.027,1.613,.08,steel,0,'flat');
  }
  wallPanel.finish(plasterMat);
  for(let y of [.616,2.267,2.74])b.box(0,y,-l+.038,2.798,.068,.166,ivory,0,'flat');
  b.box(0,.305,-l-.075,2.78,.611,.163,wall,0,'flat');
  b.box(0,3.013,-l-.075,2.78,.544,.163,wall,0,'flat');
  b.box(0,.613,-l+.091,3.04,.093,.372,'#d6cfc2',0,'flat');
  b.box(0,H/2,l+.088,W,H,.176,wall,0,'flat');
  // Iron radiator, external guardrail, insulated pipes, indoor drying rod.
  for(let x of [-1.231,1.231])b.box(x,.286,-l+.137,.126,.448,.128,steel,0,'flat');
  for(let k=-18;k<=18;k++)b.box(k*.062,.327,-l+.164,.045,.463,.119,'#ede6d9',0,'flat');
  for(let y of [.108,.531])b.box(0,y,-l+.147,2.53,.042,.086,ivory,0,'flat');
  for(let x of [-1.267,1.267]){
    b.rod([x,.183,-l+.145],[x,0,-l+.145],.026,'#aaa99f',6,'flat');
    b.box(x,.056,-l+.145,.072,.039,.071,'#ccc7b8',0,'flat');
  }
  b.block(0,-l+.096,2.632,.191);
  for(let y of [.715,1.078])b.box(0,y,-l-.243,3.68,.038,.041,'#939da4',0,'metal');
  for(let k=-10;k<=10;k++)b.box(k*.149,.879,-l-.242,.023,.379,.022,'#a2a7a6',0,'metal');
  b.rod([-a,2.736,-3.145],[a,2.736,-3.145],.018,steel);
  const ac=b.frame(0,-l+.191);
  ac.box(0,2.998,0,1.157,.351,.363,white,0,'flat');
  ac.box(0,3.029,.184,1.131,.222,.017,'#efefeb',0,'flat');
  ac.box(0,2.913,.183,1.101,.008,.017,'#a4aba9',0,'flat');
  ac.box(0,2.868,.181,1.076,.068,.013,'#495557',0,'flat');
  for(let j=-9;j<=9;j++)ac.box(j*.055,2.87,.193,.012,.059,.019,'#9ca6a3',-.41,'flat');
  for(let y of [2.842,2.874])ac.box(0,y,.206,1.067,.009,.051,'#d6dad5',0,'flat');
  ac.box(-.444,3.033,.195,.109,.026,.011,'#748585',0,'flat');
  ac.box(.443,3.038,.194,.106,.039,.023,'#43645f',0,'flat');ac.sign(.441,3.039,.208,.062,.034,'26','#d1e9dd');
  for(let y of [.713,1.692,2.676])ac.box(1.693,y,-.098,.127,.066,.133,'#e0d9cc',0,'flat');
  ac.rod([.416,2.987,-.065],[1.693,2.987,-.065],.043,'#b7b2aa');
  ac.rod([1.693,2.987,-.065],[1.693,.421,-.065],.045,'#b7b2aa');
  ac.rod([1.693,.421,-.065],[1.693,.421,-.202],.045,'#b7b2aa');
  for(let u of [-1.827,1.827]){
    const q=b.frame(u,-3.145),dy=2.638;
    q.rod([0,dy+.111,0],[0,dy,0],.016,brass);
    for(let s of sides)q.rod([0,dy,0],[s*.235,dy-.146,0],.013,walnut);
    q.box(0,dy-.148,0,.468,.027,.033,walnut);
    for(let i=-5;i<=5;i++)q.box(i*.036,dy-.441,.019*sin(i*2.5),.041,.593,.048,u>0?'#678494':'#ab8675');
    for(let y of [2.017,2.052])q.box(0,y,.047,.391,.014,.018,ivory);
  }
  const door=b.frame(0,l-.067,PI);
  door.box(0,1.133,0,1.355,2.266,.114,'#927458',0,'wood');
  door.box(0,1.118,.055,1.23,2.211,.028,'#594639',0,'wood');
  door.box(0,1.118,.047,1.201,2.188,.079,'#b6936c',0,'wood');
  door.box(0,.12,.092,1.166,.181,.016,'#979993',0,'metal');
  door.box(0,.21,.098,1.164,.006,.009,'#c1c5bf',0,'metal');
  for(const s of sides){
    door.box(.644*s,1.134,.066,.053,2.269,.046,walnut,0,'wood');
    door.box(.615*s,1.122,.08,.011,2.222,.034,'#c5a584',0,'wood');
    for(const y of [.052,.188])door.rod([s*.558,y,.099],[s*.558,y,.103],.006,steel);
    door.rod([s*.2,1.83,.139],[s*.2,1.83,.146],.005,brass);
  }
  door.box(0,2.25,.066,1.235,.052,.046,walnut,0,'wood');
  for(const y of [.351,1.105,1.993]){
    door.box(.582,y,.09,.055,.117,.008,steel,0,'metal');
    door.rod([.606,y-.069,.103],[.606,y+.069,.103],.011,'#858583');
    door.rod([.606,y-.021,.103],[.606,y+.021,.103],.012,'#cdc6ae');
  }
  // Rebated latch plate, cylinder, thumb turn and a lever with a return.
  const knob=(y,r,z,d,c)=>door.rod([-.486,y,z],[-.486,y,z+d],r,c,12);
  door.box(-.486,.995,.096,.117,.328,.021,'#5c5d56',0,'metal');
  door.box(-.486,.995,.108,.11,.318,.016,steel,0,'metal');
  for(const y of [.851,1.138])knob(y,.005,.115,.005,ink);
  knob(.931,.028,.113,.011,'#5f6260');
  knob(.931,.023,.124,.008,'#c5b99a');
  door.box(-.486,.931,.141,.051,.012,.024,steel,0,'metal');
  knob(1.049,.043,.115,.012,'#656965');
  knob(1.049,.035,.127,.012,'#cacec6');
  knob(1.049,.021,.139,.046,ink);
  door.rod([-.485,1.049,.181],[-.265,1.049,.186],.019,ink,12);
  door.rod([-.267,1.049,.186],[-.244,1.049,.165],.018,ink,12);
  door.rod([-.467,1.06,.19],[-.274,1.06,.194],.004,steel);
  door.box(0,1.829,.112,.46,.173,.02,'#9a825f',0,'metal');
  door.box(0,1.829,.126,.447,.16,.031,'#275166');
  door.sign(0,1.831,.148,.399,.12,'西山 · 七舍',white);
  door.box(0,2.465,.067,.73,.182,.066,'#305650');
  door.sign(0,2.463,.106,.56,.126,'返回校园','#f1e6c8');
  door.portal(0,.266,'返回校园','exit');
  interacts[interacts.length-1].r=1.335;
  // All four desk tops, alcove backs, keyboards and small screens share
  // one batch. Fill the canvas only on entering, not in the campus build.
  const deskPaper=canvas(1,1),patch=panels(672,580);
  const deskMat=litPaper(deskPaper,'desk',`
    vec2 pixel=vec2(vMapUv.x,1.-vMapUv.y)*vec2(672.,580.);
    vec3 wood=ink.rgb;
    if(pixel.x<408.&&pixel.y<438.){
      float shelf=step(218.,pixel.y);
      vec2 lamp=mix(vec2(119.,110.),vec2(122.,354.),shelf);
      vec2 screen=mix(vec2(229.,102.),vec2(232.,390.),shelf);
      float desk=pool((pixel-lamp)/mix(vec2(118.,115.),vec2(154.,123.),shelf));
      float lcd=pool((pixel-screen)/mix(vec2(96.,83.),vec2(123.,88.),shelf));
      wood*=1.-.148*dark-.08*cloud;
      wood+=dark*(desk*vec3(.229,.137,.052)*lampTint.rgb+lcd*vec3(.054,.126,.187));
    }else if(pixel.x>312.&&pixel.x<321.&&pixel.y>470.)wood*=lampTint.rgb;
    diffuseColor.rgb=wood;
  `);
  function deskFaces(q,d,i){
    patch(q,d*.487,.7878,.379,d*1.412,.751,0,0,408,218,true);
    patch(q,d*.463,1.167,.0545,d*1.364,.733,0,218,408,220);
    patch(q,d*.894,.937,.086,.287,.096,312,438,96,32);
    const p=q.frame(d*.561,.342);
    patch(p,0,.945,-.0656,.391,.211,408,i*144,264,144);
    patch(p,0,.823,.048,.398,.232,0,438,312,142,true);
  }
  function paintDesks(){
    const c=deskPaper,rng=randomSeed(4371);
    const scale=typeof thinDevice!=='undefined'&&thinDevice ? .75 : 1;
    if(c.canvas.width===1){
      c.canvas.width=672*scale;c.canvas.height=580*scale;
      c.scale(scale,scale);
    }
    // Warm desk lamp and cool screen bounce, with shadows at their feet.
    rect(c,0,0,408,218,grad(c,0,0,0,218,'#8e6241','#b88d5e','#cfaa78','#dbb782'));
    for(let i=0;i<314;i++){
      const u=rng()*408,v=rng()*218;
      shape(c,[[u-75,v],[u,v+.58],[u+112,v]],i%2?'#fff2d323':'#80451828',rng()+.35);
    }
    rect(c,0,0,408,218,grad(c,0,0,408,0,'#3521179e','#47281108','#30160a09','#55331a32'));
    soft(c,119,110,118,115,'#ffeda55a');
    soft(c,229,102,96,83,'#c4d4da48');
    soft(c,78,74,33,28,'#4b28199e');
    soft(c,338,66,32,23,'#44241397');
    soft(c,336,148,14,19,'#4426139c');
    for(const [u,v,w,h] of [[226,111,133,86],[96,170,83,92]]){
      c.save();c.shadowColor='#2d1d13a1';c.shadowBlur=8*scale;c.shadowOffsetY=3*scale;
      rect(c,u-w*.5+7,v-h*.5+8,w-14,h-16,'#604a32');c.restore();
    }
    // Perforations and the twin five-hole outlets sit above desk height.
    rect(c,0,218,408,220,grad(c,0,218,0,438,'#655641','#b4afa1','#d4d2c6','#bab09e','#857864'));
    rect(c,0,218,408,220,grad(c,0,0,408,0,'#3021185e','#5a483600','#48362500','#56352550'));
    soft(c,122,354,154,123,'#fff4d798');
    soft(c,232,390,123,88,'#93979c39');
    for(let j=0;j<11;j++)for(let k=0;k<5;k++){
      const u=267+j*12.3,v=276+k*12.9;
      circle(c,u,v+1,1.75,'#e9e3d3');circle(c,u,v,1.54,'#787567');
    }
    soft(c,333,399,71,22,'#3c31297a');
    rect(c,312,438,96,32,'#e7e6dd');
    for(const u of [329,391]){
      rect(c,u-14,440,28,28,'#b7b4a9');rect(c,u-13.5,441,27,26,'#f7f5eb');
      for(const j of sides){
        rect(c,u+j*4-1,444,1.8,5,ink);
        shape(c,[[u+j*6,456],[u+j*9,461]],ink,1.8);
      }
      rect(c,u-1,452,1.8,5,ink);
    }
    for(let j=0;j<2;j++)rect(c,354,447+8*j,12,4,'#2f6183');
    // Aluminium palm rest, chiclet keys, inset touchpad.
    rect(c,0,438,312,142,grad(c,0,438,0,580,'#667077','#c7cecd','#909da4'));
    rect(c,9,443,294,85,'#475058');
    for(let k=0;k<6;k++)for(let j=0;j<16;j++){
      if(k===5&&j>4&&j<11)continue;
      const x=12+j*18,y=445+k*13.7;
      rect(c,x,y,k===5&&j===4?124:16,11.7,'#1f292f');rect(c,x+3,y+3,3,1,'#a1aab2');
    }
    rect(c,105,534,103,39,'#788690');rect(c,106,535,101,37,'#b7c3c6');
    rect(c,312,470,9,110,'#fffce7');
    // Vertical grain on the warm laminate cupboard face.
    rect(c,321,470,87,110,grad(c,0,470,0,580,'#9d7756','#d3af89','#dbb58f','#c8a583','#886648'));
    for(let j=0;j<112;j++){
      const x=321+rng()*87;
      shape(c,[[x,470],[x+rng()*.8,536],[x-.37,580]],j%3?'#fff5e219':'#5c342627',.53);
    }
    // The open documents belong to these four desks, not to any save.
    for(let i=0;i<4;i++){
      const top=i*144,pale='#ecf1e6',aqua='#98decf',amber='#ffcb72';
      c.save();c.translate(408,top);
      rect(c,0,0,264,144,'#193444');rect(c,0,0,264,32,'#29536a');
      label(c,['工程力学','实验笔记','课程设计','明日课表'][i],14,17,19,pale,'left');
      for(let k=0;k<3;k++)circle(c,221+k*14,16,3,k===2?amber:aqua);
      if(i===3){
        for(const [j,time] of ['08:00','11:50','14:00'].entries()){
          const y=56+j*32;
          label(c,time,56,y,18,amber);label(c,['上课','午饭','自习'][j],117,y,18,pale,'left');
          rect(c,22,y+14,218,1,'#476579');
        }
      }else{
        for(let j=0;j<6;j++)rect(c,21,j*14+46,222,.7,'#51869666');
        shape(c,[[26,92],[238,92]],pale,3);
        if(i===2){
          const arch=t=>91-167*t*(1-t);
          shape(c,Array.from({length:21},(_,j)=>[26+j*10.6,arch(j/20)]),amber,3);
          for(let j=1;j<10;j++)rect(c,26+j*21.2,arch(j/10),1,91-arch(j/10),aqua);
        }else{
          shape(c,[[132,42],[132,87]],amber,2.5);
          shape(c,[[126,76],[132,89],[138,76]],amber);
          label(c,'2 kN',170,54,17,amber);
          for(const x of [30,234])shape(c,[[x-7,104],[x,93],[x+7,104]],pale);
          if(i)shape(c,[[30,92],[79,101],[132,106],[186,101],[234,92]],aqua,2);
        }
        label(c,['L = 3.20 m','8.0 mm','拱桥模型'][i],131,124,17,aqua);
      }
      c.restore();
    }
    deskMat.map.needsUpdate=true;
  }
  const seats=[],slots=[];
  const paper=canvas(512,256),mBoard=decal(fromPaper(paper));
  const board=door.frame(1.522,.018);
  board.box(0,1.512,0,1.402,.845,.116,walnut,0,'wood');
  board.box(0,1.512,.064,1.374,.812,.015,'#cba882');
  card(board,0,1.51,.083,1.32,.737,mBoard);
  // Loft each pair on the actual shelf. Horizontal rings carry the rubber
  // edge round the heel, the folded upper and the opening under the tongue.
  function trainer(q,x,y,e,upper,tape){
    const shape=[[-.044,-.12],[-.025,-.135],[.022,-.135],[.045,-.114],[.05,-.044],
      [.062,.049],[.059,.102],[.042,.137],[.016,.149],[-.027,.146],[-.054,.123],[-.061,.08],[-.051,-.017]];
    const band=(w,h,d,z=0,lift=0)=>shape.map(([u,v])=>q.wp([x+e*w*u,y+h+lift*(1-smooth((v+.045)/.154)),.047+z+v*d]));
    function surface(a,b,c,up){
      const count=a.length,ns=a.map((p,i)=>{
        const u=a[(i+1)%count],v=a[(i+count-1)%count];
        return V3(e*(u[2]-v[2]),up,e*(v[0]-u[0])).normalize();
      });
      for(let i=0;i<count;i++){
        const j=(i+1)%count;
        const face=[a[i],a[j],b[j],b[i]],normals=[ns[i],ns[j],ns[j],ns[i]];
        if(e>0){face.reverse();normals.reverse()}
        polygonFace(face,c,'flat',null,normals);
      }
    }
    const tread=band(.95,0,.968),welt=band(1,.007,1),sole=band(1,.026,1),
      toe=band(.946,.047,.969,0,.015),vamp=band(.691,.068,.817,-.012,.046),
      rim=band(.653,.12,.331,-.083,.006),opening=band(.516,.117,.274,-.082);
    surface(tread,welt,'#514c44',-.046);
    surface(welt,sole,'#d0c7b4',0);
    surface(sole,toe,upper,.021);
    surface(toe,vamp,upper,.071);
    surface(vamp,rim,upper,.143);
    surface(rim,opening,tape,.12);
    polygonFace(e>0?opening.reverse():opening,'#322e2c','flat');
    // Laces bridge the slope of the vamp and sit just above the upper.
    for(let j=0;j<4;j++){
      const h=y+.118-j*.007,z=.024+j*.019,r=.029-j*.0014;
      q.face([[x-r,h,z],[x-r,h-.002,z+.006],[x+r,h-.002,z+.006],[x+r,h,z]],tape,'flat');
    }
    polygonFace(band(1.06,.0009,1.024,-.004),'#8b6448','flat');
  }
  for(let s of sides){
    const q=b.frame(s*1.593,4.194,PI);
    q.box(0,.387,-.214,1.298,.722,.036,'#5f422f',0,'wood');
    q.box(0,.031,-.014,1.338,.054,.397,walnut,0,'wood');
    for(const e of sides)q.box(e*.666,.392,0,.034,.737,.465,oak,0,'wood');
    q.box(0,.747,0,1.38,.038,.477,oat,0,'wood');
    q.block(0,0,1.371,.474);
    for(let j=0;j<3;j++){
      const y=.067+j*.233;
      q.box(0,y-.015,.014,1.303,.03,.417,oak,0,'wood');
      q.box(0,y-.011,.227,1.293,.022,.009,oat,0,'wood');
      for(let k=0;k<3;k++)for(let e of sides){
        const tone=(k+2*j+(s<0?0:3))%6;
        trainer(q,(k-1)*.413+e*.078,y,e,[ink,'#9a513a','#677863','#b69f7c','#375567','#914741'][tone],
          tone===3?'#564c43':'#e2d7bf');
      }
    }
  }
  const mirror=door.frame(-1.58,.109);
  mirror.box(0,1.617,0,.848,1.313,.07,'#88644a',0,'wood');
  mirror.box(0,1.617,.045,.761,1.236,.025,'#aac0c3',0,'glass');
  for(const s of sides){
    mirror.box(.388*s,1.617,.047,.014,1.257,.022,brass,0,'metal');
    mirror.box(0,1.617+.625*s,.047,.79,.014,.022,brass,0,'metal');
  }
  // Project only the small rectangle occupied by the wall mirror. The
  // reflected eye looks through that rectangle, using it as its near plane.
  // No outdoor targets, expanded field of view or scene copies are needed.
  let reflection=null,lastReflection=-1,firstPerson=false;
  const centre=V3(...mirror.wp([0,1.617,.059])),extent=V3(.38,.617,.001);
  const bounds=new T.Box3(centre.clone().sub(extent),centre.clone().add(extent));
  const frustum=new T.Frustum(),clip=new T.Matrix4();
  function canReflect(){
    if(quality<2||!visualOptions.reflections||visualOptions.conserve||tinyDevice)return false;
    const p=camera.position,depth=centre.z-p.z,d2=p.distanceToSquared(centre);
    if(depth<.09||d2>36)return false;
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    return frustum.intersectsBox(bounds)
  }
  function reflect(force,mirrorOnly){
    if(reflection)reflection.panel.visible=false;
    if(!canReflect()){lastReflection=-1;return}
    const p=camera.position,depth=centre.z-p.z,d2=p.distanceToSquared(centre);
    if(!reflection){
      const unit=thinDevice?28:42;
      const target=new T.WebGLRenderTarget(unit*8,unit*13,{colorSpace:T.SRGBColorSpace});
      target.texture.repeat.x=-1;target.texture.offset.x=1;
      const mat=new T.MeshBasicMaterial({map:target.texture,toneMapped:false,transparent:true,depthWrite:false});
      const panel=card(mirror,0,1.617,.059,.76,1.234,decal(mat));
      // Keep the new sampler out of its own first draw as well as later
      // ones. Even a depth-rejected triangle would be a feedback loop.
      panel.visible=false;panel.renderOrder=1;
      reflection={target,panel,eye:new T.PerspectiveCamera()};
    }
    const {target,panel,eye}=reflection;
    panel.material.opacity=.91*(1-smooth((sqrt(d2)-4)*.5));
    const dt=elapsed-lastReflection,moved=abs(p.x-eye.position.x)+abs(p.y-eye.position.y)+abs(centre.z+depth-eye.position.z);
    const rate=min(moved>.002?24:6,visualOptions.reflectionLimit||24);
    // A camera mode change can happen without a simulation tick. Never
    // carry the previous framing across that switch, even when paused.
    if(!force&&firstPerson===!!mirrorOnly&&dt>=0&&dt<1/rate){panel.visible=true;return}
    const previous=renderer.getRenderTarget(),tinted=shadePanel.visible,visible=mirrorOnly?.visible;
    lastReflection=-1;
    try{
      if(mirrorOnly)mirrorOnly.visible=true;
      shadePanel.visible=false;
      eye.position.set(p.x,p.y,centre.z+depth);eye.updateMatrixWorld();
      const x=centre.x-p.x,y=centre.y-p.y;
      eye.projectionMatrix.makePerspective(x-extent.x,x+extent.x,y+extent.y,y-extent.y,depth,depth+18);
      eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
      renderer.setRenderTarget(target);
      campusSight.draw(eye);
      lastReflection=elapsed;firstPerson=!!mirrorOnly;panel.visible=true;
    }finally{
      if(mirrorOnly)mirrorOnly.visible=visible;
      renderer.setRenderTarget(previous);shadePanel.visible=tinted;
    }
  }
  const switchBox=door.frame(.735,.091);
  switchBox.box(0,1.283,.026,.122,.18,.067,ivory);
  switchBox.box(0,1.259,.068,.098,.084,.028,'#cbc8bf');

  // The four seats, backrests and quilts share a rolled edge. Keep the
  // broad faces flat, including at the join with the edge's round normals.
  function roundedBoard(){
    const xyz=[],normals=[],indices=[],shades=[],n=16,r=.103;
    const bands=[[-.5,.023,0,-1,.81],[-.417,.005,.32,-.948,.87],[-.233,0,1,0,.94],
      [.233,0,1,0,1],[.417,.005,.32,.948,1],[.5,.023,0,1,1]];
    for(const [y,inset,nr,ny,shade] of bands){
      for(let j=0;j<n;j++){
        const q=floor(j/4),t=(q+(j%4)/3)*PI/2;
        const x=q===0||q===3?.5-r:r-.5,z=q<2?.5-r:r-.5;
        xyz.push(x+(r-inset)*cos(t),y,z+(r-inset)*sin(t));
        normals.push(nr*cos(t),ny,nr*sin(t));
        shades.push(shade,shade,shade);
      }
    }
    for(let j=1,end=(bands.length-1)*n;j<n-1;j++)indices.push(0,j,j+1,end,end+j+1,end+j);
    for(let k=0;k<bands.length-1;k++)for(let j=0;j<n;j++){
      const i=k*n+j,u=k*n+(j+1)%n;
      indices.push(i,i+n,u,u,i+n,u+n);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    g.setAttribute('color',new T.Float32BufferAttribute(shades,3));
    g.setIndex(indices);
    return g;
  }
  // A single continuous surface for both curtains. Tuck the folds closer
  // to the wall at the heading, let them fan out at the hem. Only the
  // threaded bands need a different dye when switching fabrics.
  function drapes(){
    const xyz=[],indices=[],rows=[],g=new T.BufferGeometry(),steps=48;
    const bands=[0,.012,.029,.041,.059,.071,.18,.4,.67,.85,.958,.975,1];
    for(const side of sides)for(let j=0;j<bands.length;j++){
      const v=bands[j],hem=j===2||j===4||j===11;
      for(let i=0;i<=steps;i++){
        const u=i/steps,phase=TAU*6*u;
        const t=phase+.28*sin(3.26*u+4*v)*(1-v),fold=cos(t);
        const x=1.465+(u-.5)*(.667-.089*v)+.06*sin(PI*v)+.006*sin(t);
        const y=.931+1.893*v+(.009*sin(phase)+.017*cos(21*u))*(1-v);
        const z=-l+.322+(.063-.036*v)*fold+.016*sin(PI*v+3*u);
        const a=xyz.length/3,b=a-steps-1;
        if(i&&j)indices.push(b-1,b,a,a,a-1,b-1);
        xyz.push(x*side,y,z);
        rows.push((hem?-1:1)*(.831+.163*fold)*(j===0||j===12?.84:1));
      }
    }
    g.setIndex(indices);
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.computeVertexNormals();
    const dye=new T.BufferAttribute(new Float32Array(rows.length*3),3);
    g.setAttribute('color',dye);
    const cloth=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    cloth.name='窗帘';root.add(cloth);
    const border=new T.Color(ivory);
    return name=>{
      const fabric=new T.Color(dormOption('curtain',name)[3]);
      const trim=name==='mist'?fabric.clone().multiplyScalar(.77):border;
      for(let j=0;j<rows.length;j++){
        const s=abs(rows[j]),c=rows[j]<0?trim:fabric;
        dye.setXYZ(j,s*c.r,s*c.g,s*c.b);
      }
      dye.needsUpdate=true;
    };
  }
  const dyeCurtains=drapes();
  // One small print sheet for the mugs, cat figures and globes on all four desks.
  function deskPrints(){
    const c=canvas(256,256);
    rect(c,0,0,256,256,'#ffffff');
    rect(c,0,0,256,128,grad(c,0,0,0,128,'#99cbd9','#317799','#285d85','#94c9cc'));
    const continents=[
      [[13,18],[26,12],[55,14],[69,21],[61,26],[70,33],[59,43],[53,42],[55,49],[42,45],[39,35],[28,26],[13,26]],
      [[60,53],[68,47],[78,49],[84,55],[96,58],[85,78],[77,81],[70,102],[65,81],[68,72],[58,61]],
      [[75,13],[88,6],[110,8],[100,21],[86,28]],
      [[117,44],[136,40],[149,47],[152,56],[162,57],[154,68],[146,87],[136,89],[129,67],[112,63],[111,51]],
      [[114,38],[121,31],[129,33],[130,26],[142,15],[146,22],[163,12],[197,12],[209,20],[235,20],[213,30],
        [205,41],[195,45],[190,56],[181,49],[174,48],[170,57],[165,49],[154,49],[149,44],[144,37],[136,42],[132,36],[122,41]],
      [[196,75],[211,68],[216,74],[221,81],[211,90],[202,85],[193,88]],
      [[182,61],[202,62],[211,68],[197,67],[185,65]]
    ];
    for(const p of continents){
      shape(c,p,'#8eb77b');
      shape(c,p.concat([p[0]]),'#e1d199',1.07);
    }
    for(let i=1;i<9;i++)rect(c,0,i*128/9,256,.65,'#fff5d966');
    for(let i=0;i<18;i++)rect(c,i*256/18,0,.7,128,'#fff5d966');
    rect(c,0,63,256,1.2,'#f3ce7e');
    // The white margin also supplies the neutral texel for unprinted parts.
    circle(c,58,192,51,'#c79545');circle(c,58,192,47,white);circle(c,58,192,44,'#23506b');
    for(const j of [-1,1,0]){
      c.save();c.translate(58,202);
      c.rotate(j*.71);c.scale(.41,1);circle(c,0,-17,19,j?'#efce8c':'#fff7cd');c.restore();
    }
    label(c,'D U T',58,220,14,white);
    for(const ginger of [true,false]){
      const y=ginger?131:194;
      rect(c,120,y,136,60,ginger?'#df8944':'#33404a');
      if(ginger){
        for(const j of [-1,0,1]){
          const x=188+j*9;
          shape(c,[[x-4,y],[x+4,y],[188+6*j,y+20-3*abs(j)]],'#98431c');
        }
      }else shape(c,[[188,y+19],[180,y+37],[175,y+60],[201,y+60],[196,y+37]],white);
      for(const e of sides){
        for(const v of [28,33])shape(c,[[188+e*29,y+v-4],[188+e*19,y+v],[188+e*29,y+v+1]],ginger?'#a0582c':'#243641');
        circle(c,188+e*14,y+33,2.6,'#ee9076');
      }
    }
    // Plain sections of the figurines sample a single white texel.
    // Trilinear filtering handles the zero UV gradients on these faces.
    const map=new T.CanvasTexture(c.canvas);map.colorSpace=T.SRGBColorSpace;
    return map;
  }
  // These pieces don't move when a player turns. Bake each available
  // silhouette once on first entry. A camera turn changes only the index list.
  function deskFigures(){
    const pos=[],normal=[],uv=[],dye=[],indices=[],paint=new T.Color();
    function add(g,c,print,rows){
      const start=pos.length/3;
      const {position:p,normal:n,uv:t}=g.attributes;
      for(let i=0;i<p.count;i++){
        pos.push(p.getX(i),p.getY(i),p.getZ(i));
        normal.push(n.getX(i),n.getY(i),n.getZ(i));
        paint.set(Array.isArray(c)?c[i%c.length]:c);
        dye.push(Math.round(255*paint.r),Math.round(255*paint.g),Math.round(255*paint.b));
        if(print==='earth')uv.push(t.getX(i),.506+.49*t.getY(i));
        else if(print==='ginger'||print==='tuxedo')uv.push((124+128*t.getX(i))/256,((print==='ginger'?67:4)+56*t.getY(i))/256);
        else if(print==='seal')uv.push(58/256+clamp((t.getX(i)-.5)*2.45,-.216,.216),
          .25+clamp((rows[i%rows.length][1]-.06)*7.6,-.221,.221));
        else uv.push(.22,.466);
      }
      const f=g.index.array;
      for(let i=0;i<f.length;i+=3){
        const a=f[i],b=f[i+1];
        // The lathe emits a collapsed face at the centre of an end cap.
        if(p.getX(a)===p.getX(b)&&p.getY(a)===p.getY(b)&&p.getZ(a)===p.getZ(b))continue;
        indices.push(start+a,start+b,start+f[i+2]);
      }
      g.dispose();
    }
    const ellipsoid=(x,y,z,w,h,d,c,n=9)=>add(new T.SphereGeometry(1,n,n<8?4:6).scale(w,h,d).translate(x,y,z),c);
    function spin(rows,steps=14,seal=false){
      const g=new T.LatheGeometry(rows.map(([r,y])=>new T.Vector2(r,y)),steps,-PI);
      add(g,rows.map(r=>r[2]),seal?'seal':'',rows);
    }
    function arc(points,r,c){
      const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
      add(new T.TubeGeometry(path,14,r,6),c);
    }
    function cup(){
      const rim='#27576e';
      spin([[0,0,ink],[.034,0,ink],[.039,.003,ivory],[.045,.011,white],[.0454,.03,white],[.0466,.09,white],[.047,.108,white],
        [.051,.11,rim],[.051,.117,rim],[.046,.12,rim],[.043,.117,white],
        [.043,.102,'#b88a56'],[.041,.101,'#774531'],[0,.101,'#55342b']],20,true);
      arc([[-.041,.094,0],[-.076,.095,0],[-.086,.074,0],[-.074,.044,0],[-.041,.034,0]],.007,white);
    }
    function plant(){
      spin([[0,0,walnut],[.045,0,walnut],[.048,.011,'#ba6840'],[.065,.097,'#e39868'],
        [.073,.099,'#ac5334'],[.075,.12,'#e9905e'],[.072,.126,'#f2b783'],[.063,.126,'#bd6048'],
        [.062,.113,'#654639'],[0,.118,'#51372c']]);
      for(let j=0;j<11;j++){
        const a=j*2.4,h=.086+.007*j,r=.119-.007*j,xyz=[],ix=[];
        for(const t of [0,.23,.47,.68,.87,1]){
          const y=.108+h*sin(t*(2.71-.094*j)),w=.029*sin(PI*t)**.79+.0005,u=.014+r*t;
          for(const side of [-1,0,1]){
            const i=xyz.length/3;
            xyz.push(u*sin(a)+side*w*cos(a),y+.217*w*(1-abs(side)),u*cos(a)-side*w*sin(a));
            if(side!==-1&&i>=3)ix.push(i-4,i-3,i,i-4,i,i-1);
          }
        }
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setIndex(ix);g.computeVertexNormals();
        add(g,j%2?['#517238','#a3c74e','#5d8a43']:['#296545','#78a049','#486936']);
      }
    }
    function globe(){
      spin([[0,0,ink],[.068,0,ink],[.07,.014,walnut],[.061,.021,brass],[.028,.033,walnut],
        [.013,.052,walnut],[.012,.076,brass],[.016,.084,brass],[.016,.093,ink],[0,.093,brass]]);
      add(new T.SphereGeometry(.098,24,16).rotateY(3.23).rotateZ(-.368).translate(0,.204,0),'#ffffff','earth');
      add(new T.TorusGeometry(.113,.005,6,26,PI+.44).rotateZ(1.203).translate(0,.204,0),brass);
      add(new T.CylinderGeometry(.005,.005,.244,7).rotateZ(-.368).translate(0,.204,0),brass);
    }
    function cat(ginger){
      const fur=ginger?'#d98441':'#333b43',muzzle=ginger?'#ffe6bc':white;
      add(new T.SphereGeometry(1,14,9).scale(.066,.08,.07).translate(0,.08,0),fur);
      add(new T.SphereGeometry(1,18,10,-PI/2).scale(.087,.071,.078).translate(0,.178,.007),
        '#ffffff',ginger?'ginger':'tuxedo');
      add(new T.TorusGeometry(.061,.006,5,15).rotateX(PI/2).translate(0,.114,0),ginger?'#256067':'#bd5238');
      ellipsoid(0,.103,.069,.011,.012,.011,'#efbc66');
      arc([[.043,.033,0],[.086,.036,-.022],[.097,.09,-.042],[.073,.136,-.043]],.018,fur);
      ellipsoid(.073,.136,-.043,.018,.018,.018,muzzle);
      for(const e of sides){
        add(new T.CylinderGeometry(.004,.036,.076,7).scale(1,1,.71).rotateZ(-e*.25).translate(e*.052,.231,.009),fur);
        ellipsoid(e*.056,.236,.022,.011,.018,.006,'#de967c',6);
        ellipsoid(e*.035,.185,.079,.009,.012,.006,ginger?deep:'#e4bf69',7);
        if(!ginger)ellipsoid(e*.035,.185,.084,.005,.009,.003,ink,6);
        ellipsoid(e*.035-.002,.19,.086,.0026,.0026,.002,white,5);
        ellipsoid(e*.015,.161,.082,.022,.017,.014,muzzle,8);
        ellipsoid(e*.035,.023,.038,.026,.023,.031,muzzle);
      }
      ellipsoid(0,.17,.096,.01,.006,.005,'#895045',6);
    }
    const shapes={},placements=[];
    function save(id,build){
      build();
      shapes[id]={xyz:Float32Array.from(pos),normal:Float32Array.from(normal),
        uv:Uint16Array.from(uv,u=>Math.round(65535*u)),color:Uint8Array.from(dye),ix:Uint16Array.from(indices)};
      pos.length=normal.length=uv.length=dye.length=indices.length=0;
    }
    save('cup',cup);save('plant',plant);save('globe',globe);
    save('ginger',()=>cat(true));save('tuxedo',()=>cat(false));
    for(const id of ['amber','gold']){
      const hue=dormOption('lamp',id)[3];
      save(id,()=>spin([[.086,-.059,brass],[.09,-.056,brass],[.09,-.05,hue],[.053,.004,hue],
        [.033,.041,hue],[.023,.047,brass],[.018,.06,brass]]));
    }
    // One fixed slot per object. Keep only the selected vertex data in
    // GPU memory. Changing a desk mat raises its ornament by 9 mm.
    const largest=Math.max(...Object.values(shapes).map(p=>p.xyz.length))/3;
    const vertices=slots.length*(largest+shapes.amber.xyz.length/3);
    const indexCount=slots.length*(Math.max(...Object.values(shapes).map(p=>p.ix.length))+shapes.amber.ix.length);
    const geo=new T.BufferGeometry(),p=new T.Vector3();
    function channel(key,data,n,normalized=false){
      const attr=new T.BufferAttribute(data,n,normalized).setUsage(T.DynamicDrawUsage);
      geo.setAttribute(key,attr);return attr;
    }
    const xyz=channel('position',new Float32Array(3*vertices),3);
    const normals=channel('normal',new Int8Array(3*vertices),3,true);
    const colours=channel('color',new Uint8Array(3*vertices),3,true);
    const tex=channel('uv',new Uint16Array(2*vertices),2,true);
    const index=new T.BufferAttribute(new Uint16Array(indexCount),1).setUsage(T.DynamicDrawUsage);
    geo.setIndex(index);
    const mesh=new T.Mesh(geo,new T.MeshPhongMaterial({map:deskPrints(),vertexColors:true,
      side:T.DoubleSide,specular:'#392e28',shininess:41}));
    mesh.name='七舍 · 桌面摆件';mesh.frustumCulled=false;root.add(mesh);
    let base=0;
    for(const {q,d,i} of slots){
      const [x,z]=q.pt(d*.95,.221),[u,v]=q.pt(d*.205,.353);
      const gift=new T.Matrix4().makeRotationY(q.a-.19*d).setPosition(x-X,.788,z);
      const lamp=new T.Matrix4().makeRotationFromEuler(new T.Euler(-.117,q.a,.178*d,'YXZ')).setPosition(u-X,1.251,v);
      placements.push({base,slot:i,key:'gift',matrix:gift,bounds:new T.Sphere(V3(x,.947,z),.217)});
      base+=largest;
      placements.push({base,slot:i,key:'lamp',matrix:lamp,bounds:new T.Sphere(V3(u,1.251,v),.112)});
      base+=shapes.amber.xyz.length/3;
    }
    function put({base,matrix},shape,lift){
      const end=base+shape.xyz.length/3;
      for(let i=base,j=0;i<end;i++,j+=3){
        p.fromArray(shape.xyz,j).applyMatrix4(matrix);
        xyz.setXYZ(i,p.x,p.y+lift,p.z);
        p.fromArray(shape.normal,j).transformDirection(matrix);
        normals.setXYZ(i,p.x,p.y,p.z);
      }
      tex.array.set(shape.uv,2*base);colours.array.set(shape.color,3*base);
      for(const attr of [xyz,normals,tex,colours])queueParts(attr,base,end);
    }
    return (members,view)=>{
      // A visible mirror also needs objects behind the main camera.
      const cull=view?.projectionMatrix&&!canReflect();
      if(cull)frustum.setFromProjectionMatrix(clip.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse));
      let dirty=false;
      for(const part of placements){
        const k=members[part.slot].decor,lift=part.key==='gift'&&k.mat!=='wood'?.009:0;
        const next=cull&&!frustum.intersectsSphere(part.bounds)?null:shapes[k[part.key]];
        if(next&&(part.model!==next||lift!==part.lift)){
          put(part,next,lift);part.model=next;part.lift=lift;
        }
        if(part.shown!==next){part.shown=next;dirty=true}
      }
      if(!dirty)return;
      let used=0;
      for(const {shown,base} of placements)if(shown){
        for(const i of shown.ix)index.array[used++]=base+i;
      }
      mesh.visible=used>0;geo.setDrawRange(0,used);queueParts(index,0,used);
    };
  }
  let showFigures;
  // Recolouring a chair or adding a gift must not rebuild the whole campus.
  // Four instanced draws, plus one for the tabletop figures.
  const master=new T.Object3D(),color=new T.Color(),parts={};
  for(const [id,geo,count] of [
    ['box',new T.BoxGeometry(),400],['tube',new T.CylinderGeometry(.5,.5,1,12),224],['board',roundedBoard(),24],
    ['oval',new T.SphereGeometry(.5,13,8),120]
  ]){
    const mesh=new T.InstancedMesh(geo,new T.MeshLambertMaterial({vertexColors:!!geo.attributes.color}),count);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;
    mesh.count=0;parts[id]=mesh;root.add(mesh);
  }
  const partTypes=Object.keys(parts);
  let seatCursor=null;
  function part(k,q,u,y,z,w,h,d,c,rx=0,ry=0,rz=0){
    const [x,v]=q.pt(u,z),mesh=parts[k],i=seatCursor?seatCursor[k]++:mesh.count++;
    master.position.set(x-X,q.y+y,v);master.rotation.set(rx,q.a+ry,rz,'YXZ');master.scale.set(w,h,d);master.updateMatrix();
    mesh.setMatrixAt(i,master.matrix);
    if(!seatCursor)mesh.setColorAt(i,color.set(c));
  }
  const cube=(...a)=>part('box',...a),egg=(...a)=>part('oval',...a),tube=(...a)=>part('tube',...a);
  const roundedPart=(...a)=>part('board',...a);
  function rod(q,x,y,z,u,h,v,r,c){
    const dx=u-x,dy=h-y,dz=v-z,len=hypot(dx,dy,dz);
    tube(q,(x+u)*.5,(y+h)*.5,(z+v)*.5,r,len,r,c,Math.acos(clamp(dy/len,-1,1)),atan2(dx,dz));
  }
  const rail='#c2cecd',tubeCoat='#bec8c8';
  const lampFrames=[];
  for(let j=-1;j<=1;j++){
    const z=j*2.312;
    b.box(0,3.173,z,.229,.149,1.355,'#aab2b2',0,'flat');
    for(let x of [-.109,.109])b.box(x,3.095,z,.034,.091,1.37,ivory,0,'flat');
    patch(b,0,3.043,z,.168,1.248,312,471,8,103,true);
    lampFrames.push(b.frame(0,z));
  }
  b.cyl(.691,3.222,.009,.087,.082,.109,white,14,'flat');
  b.cyl(.691,3.167,.009,.078,.052,.057,'#c1bca8',12,'flat');
  for(let s of sides){
    const t=b.frame(s*(bedX-.049),0,-s*PI/2);
    // One shared central ladder per wall. Keep a broad aisle between them.
    for(let e of sides){
      t.rod([e*.236,0,.328],[e*.236,2.268,-.061],.024,tubeCoat,6,'flat');
      t.rod([e*.236,2.268,-.061],[e*.236,2.302,-.268],.022,steel);
      t.rod([e*.236,2.302,-.268],[e*.236,1.767,-.286],.021,tubeCoat,6,'flat');
    }
    for(let i=0;i<6;i++){
      const y=.228+i*.279,v=.329-y*.172;
      t.box(0,y,v,.478,.038,.149,oat,0,'wood');
      t.box(0,y-.023,v+.057,.477,.037,.042,rail,0,'flat');
      for(let j=-2;j<=2;j++)t.box(j*.081,y+.019,v,.047,.005,.104,'#b89974');
    }
    t.block(0,.121,.511,.518);
    // Flush wall cupboards with the two decorative wood faces of the real beds.
    for(let v of sides){
      const i=(v>0?0:2)+(s>0?1:0),d=s*v;
      const q=b.frame(s*(a-.035),v*1.465,-s*PI/2);
      const desk=d*.561,closet=-d*.718;
      q.box(0,1.788,.484,2.459,.088,1.015,'#a88662',0,'wood');
      q.box(0,1.787,1.006,2.493,.108,.071,rail,0,'flat');
      q.box(0,1.863,.479,2.419,.087,.926,'#dcd4c0',0,'flat');
      for(let e of sides){
        const x=e*1.219;
        q.box(x,1.062,.032,.056,2.112,.069,rail,0,'flat');
        q.box(x,1.087,1.002,.056,2.183,.073,rail,0,'flat');
        q.box(x,2.133,.534,.052,.053,.955,rail,0,'flat');
        q.box(x,1.031,.526,.052,.049,.952,rail,0,'flat');
        q.box(x,.155,.532,.052,.052,.962,rail,0,'flat');
        q.box(x,.043,1.002,.066,.081,.08,'#566262',0,'flat');
        q.box(x,1.788,1.043,.078,.104,.017,'#96a09f',0,'flat');
        for(let y of [1.762,1.816])q.box(x,y,1.055,.018,.016,.009,'#606c70',0,'flat');
        q.box(x,2.183,1.002,.063,.019,.081,'#80908f',0,'flat');
        q.block(x,.511,.054,.967);
      }
      q.box(d*.232,2.149,1.003,1.996,.055,.054,rail,0,'flat');
      q.box(d*.331,1.946,1.011,1.716,.218,.034,'#c99867',0,'wood');
      for(let j of sides)q.box(d*.331+j*.816,1.948,1.034,.032,.211,.018,rail,0,'flat');
      // Seat the wood strip on the beam. Their overlapping front faces
      // were separated by only one world-coordinate float at X=6300.
      q.box(d*.331,1.848,1.015,1.721,.014,.046,walnut,0,'wood');
      for(let j=0;j<3;j++){
        const x=d*(-.799+j*.287);
        q.box(x,1.983,1.009,.045,.342,.054,rail,0,'flat');
      }
      q.box(d*.198,1.951,1.039,.369,.147,.027,'#275c6a',0,'metal');
      q.sign(d*.198,1.952,1.056,.257,.12,'0'+(i+1),white);
      // Full-height cupboards, top shelf, sockets and pegboard.
      q.box(closet,.877,.42,.917,1.734,.782,'#b2a58e',0,'flat');
      q.block(closet,.416,.936,.838);
      for(let e of sides){
        const x=closet+.22*e;
        q.box(x,.885,.82,.433,1.672,.047,e===d?'#c19b76':'#e3e0d7',0,'flat');
        if(e===d)patch(q,x,.885,.845,.427,1.662,322,470,86,110);
        const handle=closet+e*.035;
        q.rod([handle,.805,.89],[handle,.982,.89],.009,steel);
        for(const h of [.811,.976]){
          q.rod([handle,h,.84],[handle,h,.891],.008,steel);
          q.rod([handle,h,.843],[handle,h,.851],.015,'#6a7373');
        }
        for(let k=0;k<4;k++)q.box(x,1.506+k*.031,.845,.221,.012,.009,'#776c5a',0,'flat');
      }
      q.box(closet,.036,.415,.921,.066,.808,'#a39887');
      q.box(d*1.162,.389,.385,.041,.777,.736,ivory,0,'flat');
      q.box(d*.609,.473,.025,1.101,.49,.054,'#bfb39c',0,'flat');
      q.box(d*.487,.737,.375,1.384,.069,.729,'#a1784e',0,'wood');
      q.box(d*.487,.766,.379,1.415,.041,.753,'#dfb986',0,'wood');
      q.block(d*.474,.362,1.442,.726);
      q.box(d*.463,1.167,.022,1.367,.736,.062,'#d6d5cf',0,'flat');
      q.box(d*.894,.937,.068,.294,.102,.033,'#b3afa1');
      deskFaces(q,d,i);
      q.box(d*.448,1.412,.149,1.427,.037,.283,oat,0,'wood');
      for(let x of [1.151,.376,-.253])q.box(d*x,1.588,.149,.027,.341,.285,ivory,0,'flat');
      // Books propped up behind the laptops. Their spines have an alternating
      // colour code, numbers and the occasional slip of paper.
      const rng=randomSeed(7719+i);
      for(let j=0;j<11;j++){
        const x=d*(.453+.049*j),h=.185+rng()*.108,w=.03+rng()*.017;
        q.box(x,1.434+h/2,.182,w,h,.181,pick(['#486b63','#526683','#8e453a','#b28d58','#d9cfb8','#456476'],rng));
        q.box(x,1.454,.274,w,.011,.008,white);
        q.box(x,1.424+h,.176,w*.72,.009,.166,'#f4e9c9');
        if(j%4===1)q.box(x,1.445+h,.161,.013,.051,.037,'#c0474a');
      }
      // Seat positions use the same floor as the walk mesh. Only the visible
      // player moves when sitting so standing up always returns to a clear point.
      const chair=q.frame(desk,1.148,PI);
      chair.block(0,0,.469,.439);
      const seat={x:chair.x,z:chair.z,y:0,yaw:s*PI/2,a:s*PI/2,slot:i};
      seats[i]=seat;
      // Artwork and nameplates can change with the occupants.
      const pic=canvas(240,320),tag=canvas(384,96),photo=canvas(448,296);
      photo.scale(2,2);
      const picture=decal(fromPaper(pic)),tagMat=decal(fromPaper(tag)),photoMat=decal(fromPaper(photo));
      q.box(closet+.226*d,1.287,.853,.389,.501,.02,'#ede1cc');
      card(q,closet+.226*d,1.287,.869,.355,.466,picture);
      for(let e of sides)q.box(closet+.226*d+.147*e,1.522,.883,.052,.047,.011,'#ccb27b');
      q.box(closet-.198*d,1.096,.857,.369,.099,.014,ink);
      card(q,closet-.198*d,1.096,.866,.346,.084,tagMat);
      const pictureU=d*.109;
      q.box(pictureU,1.557,.199,.317,.213,.047,walnut,0,'wood');
      q.box(pictureU,1.557,.224,.291,.191,.013,ivory);
      card(q,pictureU,1.557,.233,.268,.17,photoMat);
      const leg=q.frame(desk,.342);
      leg.box(0,.812,.048,.423,.019,.254,'#6e7477',0,'metal');
      leg.box(0,.941,-.078,.421,.254,.021,'#222730');
      for(let e of sides)leg.box(e*.173,.795,.049,.028,.015,.208,'#333837');
      q.box(d*.944,.826,.495,.009,.009,.022,'#292f32',0,'flat');
      for(let m=0;m<3;m++)q.box(d*.117,.805+m*.023,.593,.237,.022,.261,m===2?'#a85846':'#eee8d8',m*.069);
      slots[i]={i,q,desk,closet,d,chair,pic,picture,tag,tagMat,photo,photoMat};
    }
  }
  patch.finish(decal(deskMat));
  // Small student-made prints. No external images, names or textures load.
  function poster(ctx,id){
    const col=dormOption('poster',id)[3],cream='#f8f0d4',dark='#16384c';
    rect(ctx,0,0,240,320,cream);rect(ctx,10,10,220,236,col);
    if(id==='statics'){
      for(let x=14;x<230;x+=9)rect(ctx,x,13,.6,231,'#abc9f735');
      for(let y=16;y<246;y+=9)rect(ctx,12,y,217,.6,'#abc9f735');
      for(let x of [41,199]){
        shape(ctx,[[x,132],[x-13,151],[x+13,151]],cream);
        rect(ctx,x-17,156,34,2,cream);
        if(x>100)for(let i of [-1,1])circle(ctx,x+i*7,154,3,cream);
      }
      rect(ctx,40,125,160,6,cream);
      shape(ctx,[[119,51],[119,116]],cream,3);shape(ctx,[[119,123],[111,107],[127,107]],cream);
      label(ctx,'P',119,40,19,cream);label(ctx,'Mₘₐₓ = PL / 4',120,202,21,cream);
    }else if(id==='cat'){
      circle(ctx,121,124,86,'#b95e38');
      for(let s of sides)shape(ctx,[[120+77*s,114],[120+59*s,52],[120+18*s,88]],'#ffcd85');
      circle(ctx,120,137,68,'#ffcd85');
      for(let s of sides){
        circle(ctx,120+32*s,128,9,'#403c35');circle(ctx,120+32*s-2,124,3,cream);
        circle(ctx,120+11*s,160,16,cream);
        for(let j of [-1,1])shape(ctx,[[120+42*s,159],[120+91*s,159+j*13]],'#714433',2);
      }
      shape(ctx,[[110,148],[130,148],[120,159]],'#d07a78');
      for(let i of [-1,0,1])shape(ctx,[[120+i*20-6,75],[120+i*20+6,75],[120+i*19,104]],'#b45938');
    }else if(id==='ginkgo'){
      for(let k=-1;k<=1;k++){
        ctx.save();ctx.translate(120,217);ctx.rotate(k*.421);
        shape(ctx,[[0,0],[0,-86]],dark,2);
        for(let i=-15;i<=15;i++){
          const r=60+abs(i)*.7+sin(i*.86)*3,t=i*.078;
          shape(ctx,[[0,-82],[sin(t)*r,-82-cos(t)*r]],k===0?'#fff6cc':'#f9c967',5);
        }
        ctx.restore();
      }
    }else if(id==='brick'){
      circle(ctx,155,81,44,'#e4a77a');
      for(let j=-2;j<=2;j++){
        const x=120+j*37,y=j===0?99:128;
        rect(ctx,x-19,y,38,220-y,'#f2dbb4');
        for(let c of [-1,0,1])for(let k=0;k<4;k++)rect(ctx,x+c*10-3,y+11+k*17,6,12,dark);
      }
      rect(ctx,91,94,58,6,'#f6e4c3');rect(ctx,101,79,38,17,cream);
      circle(ctx,120,86,6,dark);rect(ctx,30,219,180,4,cream);
    }else{
      circle(ctx,162,74,37,'#efd69a');
      for(let t=0;t<3;t++){
        const ridge=[[10,209]];
        for(let x=10;x<=230;x+=4)ridge.push([x,104+t*33+sin(.029*x+t)*23]);
        shape(ctx,[...ridge,[230,210]],['#45788b','#315268','#163751'][t]);
      }
      rect(ctx,10,177,220,69,id==='bridge'?'#75b6ad':'#3c6a88');
      for(let i=0;i<8;i++)rect(ctx,113+i*5,185+i*7,92-i*8,2,'#eee3b475');
      if(id==='bridge'){
        const q=[];
        for(let x=10;x<231;x+=4)q.push([x,181-57*sin((x-10)*PI/220)]);
        shape(ctx,q,'#cc4e33',13);shape(ctx,q,cream,3);
      }
    }
    label(ctx,dormOption('poster',id)[1],120,271,24,dark);
    label(ctx,'D U T   /   L I N G S H U I',120,299,11,col);
  }
  function photo(ctx,id,data){
    const winter=id==='winter';
    rect(ctx,0,0,224,148,grad(ctx,0,0,0,121,'#689fbe','#def0ee','#546e7b'));
    for(let i=0;i<10;i++)circle(ctx,18+i*22,81+8*sin(i),31,winter?'#b5c6cc':id==='tree'?'#d49a23':'#67804a');
    rect(ctx,0,106,224,44,winter?'#e2ebef':id==='tree'?'#e5b042':'#538595');
    if(id==='portrait'){
      // Four prints always share the same view of the main building. Shirt
      // colours are the four duvet choices, independent of names and photos.
      const leaves=randomSeed(712882);
      circle(ctx,167,27,17,'#fff3c6');
      for(let j=-2;j<=2;j++){
        const x=112+j*27,y=j===0?24:36;
        rect(ctx,x-13.7,y,27.4,53,'#db9672');rect(ctx,x-14.6,y,29.2,3,'#f5deac');
        for(let ix=-1;ix<=1;ix++)for(let row=0;row<4;row++){
          rect(ctx,x+ix*7.5-1.9,y+5+row*9,4,6,'#405e6a');
        }
      }
      rect(ctx,103,14,18,12,'#c67854');rect(ctx,101,12,22,3,'#fee8be');
      circle(ctx,112,19,4,'#fff3ce');
      shape(ctx,[[112,16],[112,19],[115,20]],ink,1);
      for(let i=0;i<130;i++){
        const x=224*leaves(),y=63+21*leaves()-abs(112-x)*.32;
        circle(ctx,x,y,3+leaves()*7,pick(['#ce872c','#e9ab39','#fac647','#ffdc6c'],leaves));
      }
      const navy='#182944',gold='#ffc957';
      for(let i=0;i<4;i++){
        const x=34+i*52,y=[80,73,84,77][i],u=data.members[i];
        const tint=dormOption('duvet',u.decor.duvet)[3],hair=['#55372f','#281f21','#6a4130','#392d30'][i];
        const skin=['#f3bc89','#cc855e','#ffd1a8','#f3bb8d'][i];
        ctx.save();ctx.translate(x,y);ctx.rotate([-.11,.07,.12,-.09][i]);
        if(i%2===0)for(const s of sides)circle(ctx,s*16,13,10,hair);
        circle(ctx,0,44,25,navy);
        shape(ctx,[[-16,24],[0,45],[16,24]],'#fff3de');
        shape(ctx,[[-19,23],[0,46],[19,23]],tint,5);
        shape(ctx,[[0,24],[-3,29],[0,36],[3,29]],'#a34237');
        circle(ctx,0,-.5,23,hair);circle(ctx,0,5,20,skin);
        for(const d of sides){
          circle(ctx,d*20,7,3,skin);circle(ctx,d*12,12,3.5,'#cd4f4248');
          if(i===2&&d===1){
            shape(ctx,[[5,6],[8,4.9],[11,6.8]],hair,1.7);
          }else{
            circle(ctx,d*8,6,2.5,'#2b2526');circle(ctx,d*8-.72,5.45,.67,'#ffeccc');
          }
          if(i===1){
            ctx.beginPath();ctx.arc(d*8,6,6.8,0,TAU);ctx.lineWidth=1.31;ctx.strokeStyle=hair;ctx.stroke();
          }
        }
        if(i===1)rect(ctx,-1.7,5,3.4,1.6,hair);
        shape(ctx,[[-5,14],[0,16.6],[5,14]],'#a8493c',1.5);
        shape(ctx,[[-20,-8],[-18,4],[-7,-7],[6,-3],[3,-10],[19,-2],[20,-15],[-20,-17]],hair);
        rect(ctx,-19,-23,38,9,navy);
        shape(ctx,[[-26,-22],[0,-29],[26,-22],[0,-15]],'#304963');
        shape(ctx,[[0,-22],[20,-20],[23,-12]],gold,1.5);
        shape(ctx,[[23,-16],[21,-5],[26,-6]],gold);
        circle(ctx,0,-22,1.7,gold);
        ctx.restore();
      }
      rect(ctx,0,129,224,19,'#fff1d7');
      label(ctx,'西山七舍     /     毕业留念',112,138.5,11,'#3a4d57');
    }else if(id==='tree'||winter){
      const rng=randomSeed(657);
      for(let i=0;i<5;i++)for(let s of sides){
        const x=111+s*(32+i*17),y=99+i*13;
        rect(ctx,x-3,14,5,y-22,'#704f42');
        for(let k=0;k<14;k++)circle(ctx,x+rng()*44-23,rng()*52,9+rng()*13,winter?'#d7e0dc':rng()>.5?'#ffd439':'#ecae1f');
      }
    }else{
      for(let x of [67,148]){
        circle(ctx,x,112,14,ink);circle(ctx,x+13,112,10,ink);
        shape(ctx,[[x,112],[x-7,104],[x-8,89],[x-13,86]],ink,6);
        circle(ctx,x-13,86,5,ink);rect(ctx,x-24,85,10,4,'#ef7151');
      }
    }
  }
  function sheet(data){
    const c=paper;
    rect(c,0,0,512,256,'#f2e7ce');rect(c,9,9,494,49,'#1b5967');
    label(c,'我们这间 · 西山七舍',256,34,24,ivory);
    for(const p of data.members){
      const x=18+(p.slot%2)*246,y=p.slot<2?78:158;
      rect(c,x,y,228,66,'#fffaf0');rect(c,x,y,44,66,dormOption('duvet',p.decor.duvet)[3]);
      label(c,'0'+(p.slot+1),x+22,y+31,21,ivory);
      label(c,p.name||'等室友来',x+132,y+31,23,ink,'center',156);
      circle(c,x+219,y+9,4,'#aa5a41');
    }
    mBoard.map.needsUpdate=true;
  }
  function seatModel(slot,p){
    const k=p.decor,back=dormOption('chair',k.chair)[3];
    const chair=p.turned?slot.chair.frame(0,0,dormSeatFacing(p.slot)-slot.chair.a):slot.chair;
    if(k.chair==='oak'){
      roundedPart(chair,0,.44,0,.471,.045,.434,back);
      roundedPart(chair,0,.415,0,.451,.012,.416,walnut);
      // Leave room between the uprights for a seated student's backpack.
      roundedPart(chair,0,1.027,-.258,.546,.039,.098,back,PI/2-.12);
      for(let e of sides){
        rod(chair,.194*e,.002,.177,.189*e,.424,.18,.033,steel);
        rod(chair,.228*e,.002,-.192,.257*e,1.044,-.26,.029,steel);
        cube(chair,.223*e,.429,-.21,.067,.033,.04,steel);
        cube(chair,.249*e,.921,-.25,.043,.18,.034,back,-.068);
        for(const [z,x] of [[.177,.194],[-.192,.228]]){
          tube(chair,x*e,.019,z,.039,.038,.039,ink);
          tube(chair,x*e,.041,z,.036,.009,.036,brass);
        }
        tube(chair,.246*e,1.023,-.276,.016,.009,.016,brass,PI/2-.12);
        cube(chair,.246*e,1.023,-.281,.009,.002,.002,deep);
        rod(chair,.194*e,.202,.178,.233*e,.202,-.206,.019,steel);
      }
    }else{
      const cream=k.chair==='cloud';
      tube(chair,0,.23,0,.064,.43,.064,ink);
      for(let j=0;j<5;j++){
        const x=.211*sin(j*TAU/5),z=.211*cos(j*TAU/5);
        rod(chair,0,.115,0,x,.069,z,.042,ink);egg(chair,x,.043,z,.062,.088,.067,ink);
      }
      roundedPart(chair,0,.393,0,.441,.06,.399,back);
      egg(chair,0,.435,0,.551,.104,.496,back);
      cube(chair,0,.641,-.262,.082,.452,.053,steel,-.061);
      egg(chair,0,.779,-.24,.541,.499,.146,back,-.116);
      for(let e of sides){
        cube(chair,.243*e,.566,.006,.034,.259,.066,cream?brass:ink);
        roundedPart(chair,.243*e,.697,0,.058,.037,.283,back);
      }
    }
  }
  // A network update may turn several seats before the next draw. Merge
  // pending writes, including any full furniture change still in flight.
  function queueParts(attr,first,end){
    if(!attr||first===end)return;
    const stride=attr.itemSize,begin=first*stride,stop=end*stride;
    const span=attr.updateRanges[0];
    if(span){
      const last=max(span.start+span.count,stop);
      span.start=min(span.start,begin);span.count=last-span.start;
    }else attr.addUpdateRange(begin,stop-begin);
    attr.needsUpdate=true;
  }
  function turnSeat(slot,p){
    // A turn never changes the model or the material. Write directly to
    // this seat's reserved part ranges without changing any mesh counts.
    seatCursor={...slot.start};
    try{
      seatModel(slot,p);
      for(const id of partTypes)queueParts(parts[id].instanceMatrix,slot.start[id],seatCursor[id]);
    }finally{seatCursor=null}
  }
  function suite(slot,p,data,previous,portraitChanged){
    const {q,d,desk,pic,picture,tag,tagMat}=slot,k=p.decor;
    const hue=key=>dormOption(key,k[key])[3];
    const cover=hue('duvet'),lamp=hue('lamp'),mat=hue('mat');
    roundedPart(q,-.214*d,1.951,.493,1.746,.142,.878,cover);
    for(let j of sides)tube(q,-.214*d,1.976,.489+j*.414,.108,1.715,.108,cover,0,0,PI/2);
    const seam=color.set(cover).multiplyScalar(.74).getHex();
    for(let e of sides)cube(q,d*-.226,2.024,.493+e*.361,1.38,.006,.009,seam);
    for(let x of [-.606,-.226,.154])cube(q,d*x,2.024,.493,.009,.006,.726,seam);
    egg(q,d*.921,1.981,.513,.42,.19,.786,'#fff9e7');
    for(let t of [0,1]){
      cube(q,d*(.412+t*.066),2.033,.494,.035,.017,.881,'#f5e4be');
      cube(q,d*(.412+t*.066),1.968,.934,.036,.136,.013,'#f5e4be');
    }
    cube(q,d*.581,2.03,.518,.135,.068,.858,'#f1dfbe');
    for(let t=0;t<3;t++)cube(q,d*(-.972+t*.077),2.025,.483,.037,.016,.864,'#d1ddd2');
    if(k.mat!=='wood'){
      cube(q,desk,.791,.39,.943,.009,.631,mat);
      if(k.mat!=='cream'){
        for(let j=-7;j<=7;j++)cube(q,desk+.062*j,.796,.39,.003,.002,.621,'#c3d3bf');
        for(let j=-4;j<=4;j++)cube(q,desk,.796,.39+j*.062,.919,.002,.003,'#c3d3bf');
      }
    }
    slot.start={};
    for(const id of partTypes)slot.start[id]=parts[id].count;
    seatModel(slot,p);
    egg(q,d*.944,.803,.513,.073,.044,.117,'#565e64');
    const x=d*.053;
    tube(q,x,.795,.254,.153,.012,.158,ink);
    tube(q,x,.811,.254,.146,.035,.149,lamp);
    tube(q,x,.829,.254,.073,.009,.073,brass);
    tube(q,x+d*.034,.832,.295,.018,.012,.018,ink);
    if(k.lamp==='amber'||k.lamp==='gold'){
      rod(q,x,.832,.254,x-d*.106,1.076,.228,.018,ink);
      rod(q,x-d*.106,1.076,.228,x+d*.14,1.262,.346,.02,lamp);
      tube(q,x-d*.106,1.076,.228,.041,.031,.041,'#5b4d41',PI/2);
      tube(q,x+d*.142,1.301,.347,.046,.047,.046,brass,-.117,0,.178*d);
      tube(q,x+d*.164,1.193,.36,.179,.009,.179,brass,-.117,0,.178*d);
      tube(q,x+d*.165,1.188,.361,.164,.006,.164,'#fff4bc',-.117,0,.178*d);
      egg(q,x+d*.165,1.194,.361,.071,.055,.071,'#fff6de');
    }else{
      tube(q,x,.913,.254,.037,.197,.037,white);
      egg(q,x,1.064,.254,.289,.211,.289,lamp);
      tube(q,x,1.008,.254,.263,.043,.263,'#ffe4a0');
    }
    if(k.poster!==previous?.decor.poster){
      poster(pic,k.poster);picture.map.needsUpdate=true;
    }
    if(k.frame!==previous?.decor.frame||k.frame==='portrait'&&portraitChanged){
      photo(slot.photo,k.frame,data);slot.photoMat.map.needsUpdate=true;
    }
    if(p.name!==previous?.name||k.duvet!==previous?.decor.duvet){
      rect(tag,0,0,384,96,'#235566');rect(tag,0,0,9,96,cover);
      label(tag,p.name||('0'+(p.slot+1)+'   /   空床位'),191,46,49,ivory,'center',341);
      tagMat.map.needsUpdate=true;
    }
  }
  // A single layer across four interchangeable lamps and shared decorations.
  // The number of geometry buffers and textures stays fixed through edits.
  let current=null,lastKey='',lastLight='',lastLate=false,lastRug='',prepared=false;
  const ambient=canvas(2,1),tint=fromPaper(ambient);
  tint.map.repeat.set(0,0);tint.map.generateMipmaps=false;
  tint.map.minFilter=T.LinearFilter;tint.map.anisotropy=1;
  tint.transparent=true;tint.depthWrite=false;tint.depthTest=false;tint.fog=false;
  const shadePanel=new T.Mesh(planes,tint);shadePanel.frustumCulled=false;shadePanel.renderOrder=1234;
  root.add(shadePanel);
  function apply(data={}){
    const state=dormVisualState(data);
    const key=JSON.stringify([state.decor,...state.members.map(m=>[m.name,m.decor])]);
    if(key===lastKey){
      for(const p of state.members)if(p.turned!==current.members[p.slot].turned)turnSeat(slots[p.slot],p);
      current=state;return
    }
    const previous=current?.members,previousCurtain=current?.decor.curtain;
    current=state;lastKey=key;
    for(const mesh of Object.values(parts))mesh.count=0;
    const portraitChanged=state.members.some((m,i)=>m.decor.duvet!==previous?.[i].decor.duvet);
    if(portraitChanged||state.members.some((m,i)=>m.name!==previous?.[i].name))sheet(state);
    for(let i=0;i<4;i++)suite(slots[i],state.members[i],state,previous?.[i],portraitChanged);
    const decor=state.decor;
    if(decor.curtain!==previousCurtain)dyeCurtains(decor.curtain);
    for(const s of sides)for(let i=0;i<=6;i++){
      const x=s*(1.176+i*.09633);
      tube(b,x,2.835,-l+.33,.033,.067,.033,brass);
    }
    rod(b,-1.889,2.854,-l+.322,1.889,2.854,-l+.322,.034,steel);
    const pale=decor.lighting==='daylight',warm=decor.lighting==='evening';
    if(!pale){
      let prev;
      for(let j=0;j<=29;j++){
        const u=(j/29-.5)*4.505,y=2.957-.461*abs(sin(PI*j/14.51)),v=-l+.519;
        if(prev)rod(b,...prev,u,y,v,.011,'#806d5c');
        tube(b,u,y-.024,v,.016,.058,.016,brass);
        egg(b,u,y-.072,v,.073,.09,.073,warm?'#ffdb7f':j%3?'#ebedff':'#b1caff');
        prev=[u,y,v];
      }
    }
    for(const q of lampFrames)cube(q,0,3.074,0,.197,.057,1.281,pale?'#fffbf2':warm?'#ffd391':'#c5ccf3');
    for(const mesh of Object.values(parts)){
      queueParts(mesh.instanceMatrix,0,mesh.count);
      queueParts(mesh.instanceColor,0,mesh.count);
    }
  }
  apply();
  forcedLOD=saved;
  b.tick((t,dt,ctx)=>{
    root.visible=abs(ctx.x-X)<17;
    if(!root.visible){lastReflection=-1;return}
    showFigures??=deskFigures();
    showFigures(current.members,ctx.camera);
    const n=ctx.night||0,type=current.decor.lighting;
    if(!prepared){drawWindow();paintDesks();prepared=true}
    windowView(ctx,n);
    if(lastRug!==current.decor.rug){
      lastRug=current.decor.rug;floorPlan(lastRug);
    }
    const cloud=light.z*(1-n);
    plasterMat.color.setRGB(1-.24*n-.091*cloud,1-.25*n-.067*cloud,1-.19*n-.036*cloud);
    ceilingMat.color.setRGB(1-.083*n-.053*cloud,1-.107*n-.038*cloud,1-.125*n-.019*cloud);
    lampTint.set(1,type==='evening'?.72:.93,type==='moon'?1.3:type==='evening'?.38:.81,n);
    // The themed wash and night blue are stacked translucent colours.
    // Interpolate between adjacent stops instead of snapping at twilight.
    const dusk=smooth(n),late=dusk>.5;
    if(type!==lastLight||late!==lastLate){
      lastLight=type;lastLate=late;
      ambient.clearRect(0,0,2,1);
      if(type==='evening')rect(ambient,0,0,2,1,'#f1973920');
      if(type==='moon')rect(ambient,0,0,2,1,'#1c2e6440');
      rect(ambient,late?0:1,0,1,1,'#20274311');
      if(late)rect(ambient,1,0,1,1,'#20274322');
      tint.map.needsUpdate=true;
    }
    tint.map.offset.set(.25+dusk-(late?.5:0),.5);
    shadePanel.visible=type!=='daylight'||dusk>.0001;
    if(shadePanel.visible&&ctx.camera){
      const cam=ctx.camera,offset=max(cam.near*2,.156),half=offset*Math.tan(cam.fov*PI/360);
      shadePanel.position.set(0,0,-offset).applyQuaternion(cam.quaternion).add(cam.position);
      shadePanel.position.x-=X;shadePanel.quaternion.copy(cam.quaternion);
      shadePanel.scale.set(half*cam.aspect*2.032,half*2.032,1);
    }
  });
  // Leave space behind a third-person arrival for the camera and a step back.
  return {x:X,z:3.8,thirdZ:.62,yaw:0,seats,slots,apply,canReflect,reflect,
    contains:(x,z)=>abs(x-X)<a&&abs(z)<l,get visual(){return current}};
}

// A bedroom has two independent saves. Solo collects validated catalogue IDs
// under the local profile. The Python world owns its own beds, inventory,
// room code and balances. The two modes never copy one another's data.
const roomiesUI=(()=>{
  let tab='room',pick='duvet',requestSlot=-1,creatingSlot=0,formCode='',lookup='',local=null;
  let checking=false,busy=false,inside='',lastPerson='',netState='',wasHere=false,waitAt=0,roomTick=0;
  let lastData=null,current=null,confirmed='',seenStamp='',clerk='';
  const validSlot=x=>Number.isInteger(x)&&x>=0&&x<4;
  const online=()=>net.status().online;
  const now=()=>net.now?.()??Date.now()/1000;
  const enabled=()=>!!net.social()?.enabled&&!!net.social()?.features?.includes('dorm');
  const pending=()=>['retrying','connecting','joining'].includes(net.status().state);
  const live=()=>online()&&enabled()&&!!current;
  const active=()=>mode?.kind==='dorm';
  const home=()=>live()?current.home:local?.home;
  const ownSlot=()=>live()?current.slot:local?.slot;
  const guest=()=>inside==='visit';
  const place=()=>guest()?current?.visit:home();
  const money=()=>live()?current.balance:couponBalance();
  const unit=()=>live()?'寝室券':'纪念券';
  const owned=(key,id)=>!!(live()?current.owned:local.owned)?.includes(key+'.'+id);
  const cost=(key,id)=>owned(key,id)?0:dormOption(key,id)?.[2]||0;
  const slotTag=i=>validSlot(i)?'0'+(i+1):'—';
  const when=t=>Number.isFinite(t)&&t>0?new Date(t*1000).toLocaleDateString('zh-CN'):'';
  const countdown=t=>Math.max(0,Math.ceil((t-now())/60))+' 分钟';
  const keyIcon={duvet:'home',poster:'photo',lamp:'sun',chair:'seat',gift:'cat',frame:'photo',
    mat:'book',rug:'home',curtain:'home',lighting:'moon'};
  const role=i=>['靠门 · 左侧','靠门 · 右侧','靠窗 · 左侧','靠窗 · 右侧'][i];
  const titleOf=k=>dormCatalog[k][0];
  const control=(k,name,icon='',value='',kind='minor',disabled=false)=>btn('dorm-'+k,name,icon,kind,value,disabled);
  function offlineData(){
    const d=profile.extras?.dorm||{};
    const slot=validSlot(d.slot)?d.slot:0;
    const owned=[];
    for(const [key,[,options]] of Object.entries(dormCatalog)){
      for(const [id,,price] of options){
        if(price&&Array.isArray(d.owned)&&d.owned.includes(key+'.'+id))owned.push(key+'.'+id);
      }
    }
    const check=(o,base)=>{
      const out={...base};
      for(const k in base){
        const item=o?.[k],v=dormOption(k,item);
        if(v&&(!v[2]||owned.includes(k+'.'+item)))out[k]=item;
      }
      return out;
    };
    const build=()=>{
      const decor=check(d.decor,{rug:'tile',curtain:'mist',lighting:'daylight'});
      const members=[0,1,2,3].map(i=>({slot:i,decor:check(d.beds?.[i],dormDefaults(i))}));
      return {slot,owned,home:{members,decor}};
    };
    return build();
  }
  function persist(save=true){
    if(!profile.extras)profile.extras={};
    profile.extras.dorm={slot:local.slot,owned:local.owned.slice(),decor:{...local.home.decor},
      beds:local.home.members.map(m=>({...m.decor}))};
    if(save)saveProgress();
  }
  function initialize(){
    local=offlineData();persist(false);
    tab='room';pick='duvet';formCode=lookup=confirmed=clerk='';
    busy=checking=false;inside='';requestSlot=-1;creatingSlot=0;
    wasHere=false;lastData=current=null;lastPerson='';seenStamp='';
    sync();
  }
  function displayData(){
    const data=place();
    const members=(data?.members||[]).filter(m=>validSlot(m.slot)).map(m=>{
      const mine=!guest()&&m.slot===ownSlot();
      const name=mine?(profile.name||'我的书桌'):live()?(m.name||'室友'):'';
      const turned=live()?!!data?.turned?.includes(m.slot):mine&&active()&&!!mode.turned;
      return {...m,name,turned};
    });
    return dormVisualState({decor:data?.decor,members});
  }
  function apply(trial){
    const room=rooms?.dorm;
    if(!room)return;
    const state=displayData();
    if(trial&&validSlot(ownSlot())&&!guest()&&dormOption(trial.key,trial.id)){
      const target=dormShared.includes(trial.key)?state.decor:state.members[ownSlot()].decor;
      target[trial.key]=trial.id;
    }
    room.apply(state);
  }
  function changeTab(next){
    tab=next;confirmed=clerk=lookup='';
    render(false);
  }
  function sync(explicit){
    const data=net.social()?.dorm;
    if(explicit){
      current=explicit;lastData=data;
    }else if(data!==lastData){
      lastData=data;current=data||null;
    }
    if(inside&&indoor==='dorm'&&(inside==='solo'||live())){
      apply(active()?mode.trial:null);
    }
  }
  function exitAccess(label){
    if(indoor==='dorm'){
      inside='';wasHere=false;
      exitRoom();
    }
    if(label)toast(label,'home',3400);
  }
  function onStatus(status){
    const state=status?.state||'',id=status?.id||'';
    const changed=state!==netState||id!==lastPerson;
    if(!changed)return;
    const swapped=lastPerson&&id&&id!==lastPerson;
    netState=state;lastPerson=id;
    // A reconnect can paint the pending panel before the next dorm snapshot.
    // Identical bed data must still restore the form for this connection.
    seenStamp='';
    if(state==='retrying'){
      if(!waitAt)waitAt=Date.now();
      render(true);
      return;
    }
    if(swapped||state==='offline'||state==='error'){
      current=lastData=null;formCode=lookup=confirmed=clerk='';tab='room';
      if(inside&&inside!=='solo')exitAccess('联机已结束，床位和家具会留在原来的世界里。');
    }else if(status?.online&&inside==='solo'){
      exitAccess('已收好个人寝室。加入主世界后可以办理入住。');
    }
    waitAt=0;sync();render(true);
  }
  function onEvent(e){
    if(e?.topic==='dorm'){
      if(e.type==='forbidden'){
        if(inside!=='solo')exitAccess(e.message||'本次串寝已结束。');
        return;
      }
      if(e.message)toast(e.message,e.type==='reunion'?'heart':'home',3600);
      return;
    }
    if(e?.topic!=='social'||e.type!=='update'||!enabled())return;
    const changed=lastData!==net.social()?.dorm;
    sync();
    if(changed&&current&&inside&&inside!=='solo'&&indoor==='dorm'&&!busy&&!checking&&current.active!==inside){
      exitAccess('寝室访问已结束，已回到七舍门前。');
      return;
    }
    if(panelKey!=='dorm')return;
    const key=JSON.stringify([current,tab==='guests'?friendList().map(o=>[o.id,o.name]):tab==='room'?destinations():[]]);
    if(key!==seenStamp&&!busy){seenStamp=key;render(true)}
  }
  // Hold one user-initiated update at a time. Visually previewing an item
  // never sends a request, including on phones with accidental second taps.
  async function send(op,data={},quiet=false){
    if(busy||!online()||!enabled())return false;
    const id=net.status().id;
    busy=true;
    try{
      const result=await net.act('dorm',{op,...data});
      if(net.status().id!==id||!online())return false;
      if(result?.ok&&result.dorm)sync(result.dorm);
      if(result?.message&&(!quiet||!result.ok))toast(result.message,'home');
      if(!result?.ok){
        if(op==='decorate'&&live()){
          const status=await net.act('dorm',{op:'status'});
          if(status?.ok&&status.dorm&&net.status().id===id)sync(status.dorm);
        }
        return false;
      }
      return true;
    }finally{
      busy=false;
    }
  }
  const open=(key='room')=>{
    tab=key;confirmed=clerk=lookup='';openPage('dorm');
  };
  function enter(){
    if(inside&&indoor==='dorm'&&!guest()){open();return}
    if(pending()||online()&&(!live()||!current.home)){
      open(live()&&current.passUntil>now()?'guests':'room');return;
    }
    travel(false);
  }
  function arrive(where){
    inside=where;
    enterRoom('dorm','xibed',true);
    wasHere=indoor==='dorm';
    apply();
    return wasHere;
  }
  // One admission path for the map, bedroom panel and student directory.
  // Never change scenes on a delayed reply to a panel the player has left.
  async function requestTravel(kind,data){
    if(checking||busy||pending())return null;
    const source=indoor,key=panelKey,id=net.status().id;
    checking=true;
    try{
      const result=await net.act(kind,data);
      if(!online()||id!==net.status().id)return null;
      if(activeScene!=='walk'||source!==indoor||panelKey!==key){
        if(result.ok&&result.dorm){
          if(indoor==='dorm')exitAccess();
          net.act('dorm',{op:'exit'});
        }
        return null;
      }
      if(result.ok&&result.dorm){
        sync(result.dorm);
        arrive(current.active);
      }
      return result;
    }finally{checking=false}
  }
  function meet(target){
    return requestTravel('meet',{target,enterDorm:live()});
  }
  async function travel(visit=false){
    if(checking||pending()||busy)return false;
    if(indoor==='dorm'&&guest()===visit){closePage();return true}
    if(online()&&(!live()||visit&&!current.passUntil||!visit&&!current.home)){
      open('room');return false;
    }
    if(!live())return !visit&&arrive('solo');
    const result=await requestTravel('dorm',{op:'entry',visit,switch:indoor==='dorm'});
    if(result?.message)toast(result.message,'home');
    return !!result?.ok&&wasHere;
  }
  function tick(dt){
    if(online()&&enabled()&&lastData!==net.social()?.dorm)onEvent({topic:'social',type:'update'});
    if(indoor!=='dorm'){
      if(wasHere){
        const shared=inside&&inside!=='solo';
        wasHere=false;inside='';roomTick=0;
        if(shared&&live())net.act('dorm',{op:'exit'});
      }
      return;
    }
    if(!inside&&!online()&&!pending()){inside='solo';wasHere=true;apply()}
    if(waitAt&&Date.now()-waitAt>28000){waitAt=0;exitAccess('连接暂时中断，稍后可以重新回寝。');return}
    if(!live()||inside!=='home')return;
    roomTick+=dt;
    if(roomTick<.83)return;
    roomTick=0;
    if(!profile.moments?.includes('roomie')&&current.home?.members?.length>=2){
      const others=new Set(current.home.members.filter(m=>m.slot!==current.slot&&m.id).map(m=>m.id));
      if(net.peers().some(o=>o.room==='dorm'&&others.has(o.id)))collect('moments','roomie');
    }
  }
  function offers(add){
    if(pending())return;
    if((live()?current.inbox:[])?.length)add('查看寝室申请','mail',2.3,()=>open('inbox'));
    if(indoor!=='dorm'||!inside)return;
    if(guest()){
      add('串寝 · 查看房间','home',5.03,()=>open('guests'));return;
    }
    const n=ownSlot(),seat=rooms.dorm.seats[n];
    if(seat&&dist2(walker.x,walker.z,seat.x,seat.z)<3.362){
      add('坐在 '+slotTag(n)+' 号书桌','home',1.21,()=>sit());
    }else{
      const near=rooms.dorm.seats.find(s=>dist2(walker.x,walker.z,s.x,s.z)<2.314);
      if(near&&!live())add('使用 '+slotTag(near.slot)+' 号床位','home',1.64,()=>chooseBed(near.slot));
    }
    add('布置寝室','star',5.24,()=>open('store'));
  }
  async function sit(){
    const slot=ownSlot();
    if(!validSlot(slot)||guest()||busy||pending()||online()&&!live())return;
    if(indoor!=='dorm'){
      if(!await travel(false))return;
      if(live())await new Promise(done=>setTimeout(done,400));
    }
    if(indoor!=='dorm'||guest())return;
    if(live()){
      if(!await send('seat',{slot}))return;
      if(indoor!=='dorm'||!live()||guest()){
        if(live())net.act('dorm',{op:'seat',slot:-1});
        return;
      }
    }
    startActivity({kind:'dorm',slot,spot:rooms.dorm.seats[slot],turned:false,shot:0,turn:0,tilt:0});
  }
  async function turnSeat(){
    if(!active()||!mode.spot||busy||guest())return;
    const sitting=mode,turned=!sitting.turned;
    if(inside==='home'){
      if(!live()||!await send('seat',{slot:sitting.slot,turned}))return;
    }
    if(sitting!==mode)return;
    sitting.turned=turned;
    sitting.turn=sitting.tilt=0;
    if(turned)sitting.shot=2;
    else sitting.shot=0;
    apply();drawActivity();
  }
  function pose(q){
    if(active()&&mode.spot&&indoor==='dorm'){
      const {x,y,z,yaw}=mode.spot;
      Object.assign(q,{x,y,z,yaw:mode.turned?dormSeatFacing(mode.slot):yaw,action:'sit',activity:'回到寝室'});
    }
  }
  function end(){
    if(!active())return;
    if(mode.spot&&typeof hideChat==='function')hideChat();
    if(mode.spot&&inside==='home'&&live())net.act('dorm',{op:'seat',slot:-1});
    if(mode.turned)mode.turned=false;
    apply();
  }
  function chooseBed(n){
    if(online()||pending()||!validSlot(n))return;
    local.slot=n;persist();apply();
    toast('已换到 '+slotTag(n)+' 号，原来的布置已保留。','home');
    render(true);
  }
  function friendList(){
    const friends=net.social()?.friends||[],exclude=new Set();
    for(const m of current?.home?.members||[])if(m.id)exclude.add(m.id);
    for(const m of current?.home?.guests||[])if(m.id)exclude.add(m.id);
    const people=[...friends.filter(o=>o.online),...(net.social()?.people||[])];
    return people.filter(o=>{
      if(!o?.id||exclude.has(o.id))return false;
      exclude.add(o.id);
      return !lookup||String(o.name||'').includes(lookup);
    });
  }

  const selected=key=>{
    const data=displayData();
    return (dormShared.includes(key)?data.decor:data.members[ownSlot()]?.decor)?.[key];
  };
  function trialData(key,id){
    if(!Object.hasOwn(dormCatalog,key)||!dormOption(key,id))return null;
    return {key,id,price:cost(key,id),revision:home()?.revision,slot:ownSlot(),shared:live()};
  }
  function buyLabel(q){
    if(selected(q.key)===q.id)return '已布置';
    if(!q.price)return '换上';
    if(q.price>money())return unit()+'不足';
    return '花 '+q.price+' 张换上';
  }
  function confirmControl(q,style='primary'){
    return control('place',buyLabel(q),'check',q.key+'.'+q.id,style,busy||selected(q.key)===q.id||q.price>money());
  }
  async function preview(key,id){
    if(busy||checking||pending()||guest()||!home())return;
    const trial=trialData(key,id);
    if(!trial)return;
    if(indoor!=='dorm'&&!await travel(false))return;
    if(!home()||guest()||indoor!=='dorm')return;
    if(active())resetActivity();
    startActivity({kind:'dorm',trial,slot:ownSlot(),turn:0,tilt:0});
    apply(trial);
  }
  function cycle(delta){
    if(!active()||!mode.trial||busy)return;
    const {key,id}=mode.trial,items=dormCatalog[key][1],i=items.findIndex(t=>t[0]===id);
    const name=items[(i+delta+items.length)%items.length][0];
    mode.trial=trialData(key,name);
    apply(mode.trial);drawActivity();
  }
  async function setDecoration(key,id){
    if(busy||!Object.hasOwn(dormCatalog,key)||!home()||guest()||pending())return;
    const q=active()&&mode.trial?mode.trial:trialData(key,id);
    if(!q||q.key!==key||q.id!==id||q.shared!==live()||q.slot!==ownSlot()||!dormOption(key,id))return;
    if(selected(key)===id||money()<q.price)return;
    if(online()){
      if(!live())return;
      if(!await send('decorate',{key,item:id,buy:q.price>0,revision:q.revision})){
        if(active()&&mode.trial){
          mode.trial=trialData(key,id);apply(mode.trial);drawActivity();
        }
        render(true);return;
      }
    }else{
      if(q.price&&!spendCoupons(q.price))return;
      if(q.price)local.owned.push(key+'.'+id);
      const target=dormShared.includes(key)?local.home.decor:local.home.members[local.slot].decor;
      target[key]=id;persist();
      toast('已换上「'+dormOption(key,id)[1]+'」。','home');
    }
    confirmed='';apply();
    if(active()&&mode.trial){
      mode.trial=trialData(key,id);drawActivity();
    }
    render(true);
  }
  function view(){
    const n=mode.slot,spot=rooms.dorm.seats[n],s=n%2?1:-1;
    const X=6300,{x,z}=spot,portrait=camera.aspect<.85,T=mode.turn,L=mode.tilt;
    if(mode.trial){
      const key=mode.trial.key;
      if(dormShared.includes(key)){
        const rug=key==='rug',z0=rug?3.19:1.26;
        gaze(X+.534*sin(T),rug?2.323:1.519,z0,X+T*.839,(rug?.446:1.614)+L*2,-3.53,portrait?73:57);
      }else{
        const side=n<2?1:-1;
        // Draw a direct line to each object. The frame lives in a shallow
        // shelf immediately below the upper bunk's solid steel beam.
        if(key==='frame'){
          const zFrame=side*1.574;
          gaze(X+s*1.569,1.554+L*.144,zFrame+sin(T)*.203,
            X+s*2.242,1.557+L*.062,zFrame+T*.051,portrait?67:31);
        }else if(key==='poster'){
          const zPrint=side*.973;
          gaze(X+s*.397,1.472+L*.575,zPrint+sin(T)*.627,
            X+s*1.606,1.275+L*.145,zPrint+T*.104,portrait?66:43);
        }else if(key==='duvet'){
          gaze(X-s*.175,2.986+L*.294,side*1.063+sin(T)*.973,
            X+s*2.042,1.941+L*.267,side*1.453+T*.249,portrait?89:48);
        }else{
          const detail=key!=='chair',high=detail?.978:1.133;
          const eyeX=X+s*(detail?.844:-.421);
          gaze(eyeX,high+(detail?.36:.267)+L,z+.59*sin(T)+(detail?.225:.414)*s,
            X+s*(detail?2.094:1.63),high+L*.37,z+T*.359,portrait?(detail?71:77):(detail?45:57));
        }
      }
      return false;
    }
    if(mode.shot===1){
      if(mode.turned){
        const a=dormSeatFacing(n)+T;
        gaze(x,1.221,z,x+sin(a),1.061+L,z+cos(a),portrait?84:67);
      }else gaze(x+s*.155,1.261,z,x+s*.886,1.001+L,z+T*.598,portrait?81:65);
      return false;
    }
    if(mode.shot===2){
      // All four people are visible together from the end of the aisle.
      const fov=clamp(2*atan2(.914,camera.aspect)/deg,67,130);
      gaze(X+.285*sin(T),1.541+L,4.091,X+.373*T,1.033,-1.18,fov);
      return true;
    }
    const turn=T+.744*(n>1?-1:1);
    gaze(X-s*.643+sin(T)*.245,1.512+L,z+Math.sin(turn)*1.617,
      x+s*.159,1.039+L*.467,z,portrait?74:52);
    return true;
  }
  function rotate(dx,dy,touch=false){
    if(!active())return false;
    if(touch&&!mode.trial){
      // Desks face opposite walls. The desk view changes its target,
      // whereas the other two shots move the camera eye.
      const side=mode.slot%2?1:-1;
      if(mode.shot===1)dx*=mode.turned?-1:side;
      else{
        if(mode.shot===0)dx*=-side;
        dy=-dy
      }
    }
    mode.turn=clamp(mode.turn-dx,-1.56,1.56);
    mode.tilt=clamp(mode.tilt+dy,-.342,.436);
    return true;
  }
  function controls(){
    if(!active())return '';
    const q=mode.trial;
    if(q){
      const label=dormOption(q.key,q.id)?.[1]||'';
      return `<div class="rm-dock rm-preview">
        <div class="rm-trial-name"><small>${esc(titleOf(q.key))} · ${dormShared.includes(q.key)?'全寝共用':'个人布置'}</small>
        <strong>${esc(label)}</strong></div>
        <div class="rm-pair">${control('cycle','上一件','','-1','quiet small')}${control('cycle','下一件','','1','quiet small')}</div>
        ${confirmControl(q,'gilded small')}${control('shop','返回目录','book','','quiet small')}
        </div>`;
    }
    return `<div class="rm-dock rm-seated"><strong>${slotTag(mode.slot)} 号书桌</strong>
      ${control('camera',[mode.turned?'看室友':'看桌面','看全寝','看座位'][mode.shot],'eye','','quiet small')}
      ${control('turn',mode.turned?'面向书桌':'转向室友','people','','quiet small')}
      ${live()?control('chat','聊天','chat','','quiet small'):''}
      ${control('snap','拍照','camera','','gilded small')}
      ${control('travel','地图传送','map','','quiet small')}
      ${live()?control('online','找同学','people','','quiet small'):''}
      ${control('shop','布置','home','','quiet small')}
      ${btn('done','起身','walk','quiet small')}</div>`;
  }
  function destinations(){
    if(!live())return [];
    const s=net.social(),members=place()?.members||[];
    return members.filter(m=>m.id&&s.people.some(p=>p.id===m.id&&canTravelTo(s,p))).map(m=>m.id);
  }
  function hero(){
    // Four made-up quilts in a top-down plan, matching the geometry and its
    // two sliding window sashes. Only local catalogue swatches enter CSS.
    const room=place(),s=displayData(),dec=s.decor,targets=destinations();
    const quilt=i=>{
      const member=room?.members?.find(m=>m.slot===i);
      const mine=!guest()&&ownSlot()===i;
      const label=mine?'我的床位':live()?(member?(member.name||'室友'):'空床位'):'可换到此处';
      const active=room?.seats?.includes(i),shade=dormOption('duvet',s.members[i].decor.duvet)[3];
      const meet=!mine&&targets.includes(member?.id);
      const action=meet?`data-act="meet" data-val="${esc(member.id)}" aria-label="传送到${esc(label)}身边"`:
        mine||!live()?`data-act="dorm-${mine?'shop':'switch'}" data-val="${i}"`:'';
      const tag=action?'button':'div';
      return `<${tag} class="rm-bed ${mine?'rm-mine':''}" ${action}>
          <i class="rm-quilt" style="--rm-cloth:${shade}"><b></b><em>${slotTag(i)}</em></i>
          <span>${meet?'<strong>传送</strong> · ':''}${esc(label)}${active?' · 在座':''}</span></${tag}>`;
    };
    return `<div class="rm-layout" aria-label="四人间平面图">
      <div class="rm-window" style="--rm-drape:${dormOption('curtain',dec.curtain)[3]}"><b>窗</b></div>
      <div class="rm-beds">${[2,3,0,1].map(quilt).join('')}</div>
      <div class="rm-runner" style="--rm-runner:${dormOption('rug',dec.rug)[3]}"></div>
      <div class="rm-threshold">门</div>
    </div>`;
  }
  const codeInput=(id='rm-code',placeholder='输入 8 位寝室码')=>
    `<input id="${id}" autocomplete="off" autocorrect="off" spellcheck="false" autocapitalize="characters" maxlength="12" placeholder="${esc(placeholder)}" aria-label="${esc(placeholder)}" value="${esc(id==='rm-code'?formCode:'')}">`;
  function bedChoices(create=false){
    const options=(create?[0,1,2,3]:[-1,0,1,2,3]);
    return `<div class="rm-options">${options.map(i=>control(create?'first':'desire',i<0?'自动分配':slotTag(i)+(i<2?' 靠门':' 靠窗'),
      '',i,(create?creatingSlot:requestSlot)===i?'primary small':'hollow small')).join('')}</div>`;
  }
  const actionSend=(kind,text,key='request',icon='mail')=>control(key,text,icon,kind,'primary',busy);
  function application(want='join'){
    return `<article class="rm-panel">
      <h3>${want==='join'?'和室友住一起':'申请串寝'}</h3>
      <p>${want==='join'?'让一位室友先创建寝室，复制寝室码给你。':'知道寝室码时可以直接向一位在线室友申请。'}</p>
      <div class="rm-codeform">${codeInput()}${actionSend(want,want==='join'?'申请入住':'申请串寝')}</div>
      ${want==='join'?bedChoices(false):''}
      <small>${want==='join'?'室友同意后分配床位。申请十分钟有效。':'经室友同意后，访客证一小时有效。'}</small>
    </article>`;
  }
  function welcome(){
    if(net.status().temporary){
      // A second active tab or blocked origin storage cannot recover this
      // identity. A permanent bed would then be stranded for all roommates.
      const advice=net.status().guest?'同一身份已在其他页面在线。请从原页面入住，或先退出那边的联机再重新连接。':
        '浏览器暂时无法保存身份。请允许此网站存储数据，再重新连接。';
      return `<div class="rm-two">
        <article class="rm-panel rm-linen"><h3>临时访客可以串寝</h3><p>${advice}</p>
        <p>床位长期保留，请使用能保存身份的浏览器申请入住。</p>
        ${control('online','查看联机','people')}</article>
        ${current.passUntil>now()?'':application('visit')}</div>`;
    }
    return `<div class="rm-two">
      ${application()}
      <article class="rm-panel rm-linen">
        <h3>创建新寝室</h3><p>四个床位，先选自己喜欢的位置。把寝室码发给另外三位同学，等他们申请加入。</p>
        ${bedChoices(true)}${actionSend('','创建并入住','create','home')}
      </article>
    </div>
    <div class="rm-note">${ico('hint',18)}<span>寝室码只用来找到房间，收到申请后请核对同学的昵称。每人只能在这个世界入住一间寝室。</span></div>
    ${persistenceNote()}`;
  }
  function persistenceNote(){
    return '<p class="rm-foot">毕业不会清空寝室。请避免使用无痕窗口，保留原网站数据。换机前请在「同学在线 → 隐私」中查看「更换设备」。</p>';
  }
  function passCard(){
    if(!current||!(current.passUntil>now()))return '';
    return `<div class="rm-pass"><div><small>访客证</small>
      <h3>还可以串寝 ${countdown(current.passUntil)}</h3></div>
      <div class="row wrap">${guest()?control('outside','出门','walk','','primary small'):
        control('visit','去串寝','home','','primary small')}
      ${control('end-visit','结束访问','','','hollow small')}</div></div>`;
  }
  function housePanel(){
    if(live()&&!current.home&&!guest())return passCard()+welcome();
    const house=place(),own=!guest(),shared=live(),n=ownSlot();
    const joined=house?.members?.find(m=>m.slot===n);
    const friends=house?.members?.length||0;
    const personal=!shared&&own,canSit=own&&indoor==='dorm';
    const actions=own?
      (canSit?control('sit','坐在书桌前','home'):control('enter','回寝室','home'))+control('shop','布置寝室','star')+
      (canSit?control('outside','出门','walk','','hollow small'):''):
      control('outside','离开寝室','walk');
    const code=house?.code||'';
    const extra=own&&shared?
      `<div class="rm-code"><small>寝室码</small><strong>${esc(code.slice(0,4))} ${esc(code.slice(4))}</strong>
        ${control('copy','复制','copy','','hollow small')}</div>`:
      personal?`<p>下铺是书桌，抬头就能看到自己的床。点平面图上的床位随时调换，换下的布置也会留下。</p>`:
      `<p>来看看室友收集的海报和摆件。拍照留念后，请把位置留给他们。</p>`;
    return `<div class="rm-two rm-overview">
      ${hero()}
      <article class="rm-panel">
        <small>${personal?'单人存档':guest()?'串寝中':'室友 '+friends+' / 4'}</small>
        <h3>${own?slotTag(n)+' 号床 · '+role(n):'欢迎来串寝'}</h3>
        ${shared&&own?' <p>'+esc(when(joined?.joined))+' 入住，四人在座的重聚日共 '+(house?.reunions|0)+' 天。</p>':''}
        ${extra}
        <div class="row wrap">${actions}${shared&&indoor==='dorm'?control('online','找同学','people','','hollow small'):''}</div>
        ${own&&shared?'<small>三位室友在同一世界输入寝室码，收到申请后到「信箱」核对。</small>':''}
        ${personal?control('online','和现实室友一起住','people','','hollow small'):''}
      </article>
    </div>
    ${shared?passCard():''}
    ${shared?persistenceNote():'<p class="rm-foot">个人寝室保存在本机手册里。联机寝室有独立的床位、家具和寝室券。</p>'}
    ${own&&shared&&house?.lastReunion?'<div class="rm-note">'+ico('heart',18)+'上一次四人到齐是 '+esc(when(house.lastReunion))+'。</div>':''}
    ${own&&shared?departure():''}`;
  }
  function departure(){
    if(clerk!=='depart')return control('depart','办理退寝','','','rm-link');
    return `<article class="rm-panel rm-alert">
      <h3>永久放弃床位</h3>
      <p>已有的个人家具仍会保留，个人布置会清空，寝室码会更新。最后一人退寝时，共用家具和重聚记录也会删除。毕业后仍想回来坐坐，请保留床位。</p>
      <div class="rm-codeform">${codeInput('rm-confirm','重输本寝室码')}
        ${control('depart-confirm','确认退寝','','','danger',busy)}
        ${control('cancel','取消','','','hollow')}</div>
    </article>`;
  }

  function catalog(){
    if(guest())return `<article class="rm-panel"><h3>串寝中</h3><p>布置留给这间寝室的室友。回到自己的寝室，就能接着装修。</p>
       ${control('outside','出门','walk')}</article>`;
    if(!home())return welcome();
    const common=dormShared.includes(pick);
    const toolbar=(keys,label)=>`<div class="rm-shelf"><small>${label}</small><div class="rm-options">
      ${keys.map(k=>control('class',titleOf(k),'',k,pick===k?'primary small':'hollow small')).join('')}</div></div>`;
    const card=([id,name,price,color])=>{
      const active=selected(pick)===id,o=owned(pick,id);
      const key=pick+'.'+id;
      const opened=!active&&key===confirmed;
      const label=active?'使用中':o?'已拥有':price?price+' 张'+unit():'免费';
      const tint=pick==='poster'||pick==='frame';
      return `<div class="rm-item ${active?'rm-chosen':''} ${opened?'rm-open':''}">
        <button class="rm-look" data-act="dorm-preview" data-val="${esc(key)}" aria-label="在寝室预览${esc(name)}">
          <i class="rm-sample ${tint?'rm-print':''}" style="--rm-tint:${color}">${ico(keyIcon[pick]||'home',25)}</i>
          <span><strong>${esc(name)}</strong><small>${label}</small></span>
        </button>
        <div class="row wrap">
          ${control('preview','试摆','eye',key,'hollow small')}
          ${active?'':opened?confirmControl(trialData(pick,id),'primary small'):
            control('decide',cost(pick,id)>0?'购买':'换上','',key,'minor small',busy||cost(pick,id)>money())}
        </div>
        ${opened&&common&&live()?'<small>换上后，所有室友都能看见。</small>':''}
      </div>`;
    };
    return `<div class="rm-shop">
      <div class="rm-purse">
        <strong>${esc(unit())}　${money()}</strong>
        ${live()?control('claim',current.claimable?'签到领 12 张':'今日已签','calendar','','hollow small',!current.claimable||busy):
          '<small>探索校园或上课可获得纪念券</small>'}
      </div>
      ${toolbar(Object.keys(dormCatalog).filter(k=>!dormShared.includes(k)),slotTag(ownSlot())+' 号')}
      ${toolbar(dormShared,'共用')}
      <p>${common?(live()?'共用家具花自己的寝室券购买，所有室友都能更换。':'共用布置会保留在这间寝室里。'):
       '试摆可以在寝室里看实物，确认换上后才会保存。'}</p>
      <div class="rm-items">${dormCatalog[pick][1].map(card).join('')}</div>
    </div>`;
  }
  function listFriends(){
    const peers=friendList().slice(0,24);
    if(!peers.length)return '<p>暂时没有可以邀请的在线同学。</p>';
    return peers.map(o=>{
      const sent=current?.sent?.some(t=>t.kind==='invite'&&t.id===o.id);
      return `<div class="rm-record"><div><strong>${esc(o.name||'同学')}</strong> ${o.area?'<small>'+esc(o.area)+'</small>':''}</div>
        ${control('invite',sent?'已邀请':'邀来串寝','mail',o.id,'minor small',sent||busy)}</div>`;
    }).join('');
  }
  function guests(){
    if(!live())return `<div class="rm-panel"><h3>约室友来坐坐</h3><p>加入同一个主世界后，由一人建寝，另外三位凭寝室码申请入住。住在其他寝室的同学也能过来串寝。</p>
      ${control('online','打开联机','people')}</div>`;
    const list=current.home?.guests||[];
    const hosted=current.home?
      `<article class="rm-panel">
        <h3>邀人来串寝</h3><p>访客同意后可以在一小时内来访。最多同时邀请四位同学。</p>
        <input id="rm-search" type="search" autocomplete="off" placeholder="按昵称找同学" aria-label="按昵称找同学" value="${esc(lookup)}" maxlength="16">
        <div class="rm-people">${listFriends()}</div>
      </article>`:'';
    const passes=list.length?`<article class="rm-panel"><h3>已发的访客证</h3>
      ${list.map(p=>`<div class="rm-record"><div><strong>${esc(p.name||'访客')}</strong><small>剩余 ${countdown(p.expires)}</small></div>
      ${control('revoke','结束访问','',p.ticket,'hollow small')}</div>`).join('')}</article>`:'';
    return `${passCard()}<div class="rm-two"><div class="rm-stack">${current.passUntil>now()?'':application('visit')}${passes}
      <article class="rm-panel"><h3>串寝须知</h3>
      <p>访客只能参观、聊天和拍照。室友可以提前收回访客证。断线后请在 30 秒内重连。</p>
      </article></div>${hosted}</div>`;
  }
  function inbox(){
    const incoming=current?.inbox||[],sent=current?.sent||[];
    const kindName=(k,to)=>k==='join'?'申请入住':k==='visit'?'申请串寝':to?'邀请你串寝':'邀请对方串寝';
    const rows=(list,to)=>list.map(t=>{
      const text=kindName(t.kind,to)+(validSlot(t.slot)?' · '+slotTag(t.slot)+' 号床':'');
      return `<div class="rm-record"><div><strong>${esc(t.name||'同学')} · ${text}</strong><small>剩余 ${countdown(t.expires)}</small></div>
        <div class="row wrap">${to?control('accept','同意','check',t.ticket,'primary small',busy):''}
        ${control('decline',to?'婉拒':'撤回','',t.ticket,'hollow small',busy)}</div></div>`;
    }).join('');
    return `${passCard()}<div class="rm-panel"><h3>收到的申请</h3>
      ${incoming.length?rows(incoming,true):'<p>暂时没有新申请。</p>'}</div>
      <div class="rm-panel"><h3>我发出的申请</h3>
      ${sent.length?rows(sent,false):'<p>正在等待答复的申请会显示在这里。</p>'}</div>`;
  }
  function page(){
    if(!local)initialize();
    sync();
    const personal=!online()&&!pending();
    const title=sectionTop('西山七舍　/　'+(personal?'单人漫游':guest()?'访客':'主世界'),'我的寝室',
      indoor==='dorm'?control('travel','地图传送','map','','hollow small'):control('map','七舍位置','pin','','hollow small'));
    if(!personal&&!live()){
      const waiting=pending()||enabled();
      return `<div class="rm-page">${title}<article class="rm-panel">
        <h3>${waiting?'正在核对床位…':'这个房间不支持共享寝室'}</h3>
        <p>${waiting?'收到房主确认后，这里会自动更新。':'请在联机页返回单人，或用同一个主世界和室友相聚。'}</p>
        ${control('online','查看联机','people')}</article></div>`;
    }
    const tabs=[['room','寝室','home'],['store','布置','star'],['guests','串寝','people']];
    if(!personal)tabs.push(['inbox','信箱'+(current.inbox?.length?' '+current.inbox.length:''),'mail']);
    if(!tabs.some(([key])=>key===tab))tab='room';
    const nav=tabs.map(([key,label,icon])=>control('tab',label,icon,key,key===tab?'rm-current':'')).join('');
    const body=tab==='room'?housePanel():tab==='store'?catalog():tab==='guests'?guests():inbox();
    return `<div class="rm-page">${title}<nav class="rm-tabs" aria-label="寝室事务">${nav}</nav>
      ${body}</div>`;
  }
  function mount(){
    const code=document.getElementById('rm-code'),search=document.getElementById('rm-search');
    if(code){
      code.addEventListener('input',()=>formCode=code.value.slice(0,12));
      code.addEventListener('keydown',e=>{
        if(e.key==='Enter'&&!e.isComposing){e.preventDefault();code.parentElement.querySelector('button')?.click()}
      });
    }
    if(search)search.addEventListener('input',()=>{
      lookup=search.value.slice(0,16).trim();
      const target=document.querySelector('.rm-people');
      if(target)target.innerHTML=listFriends();
    });
  }
  function unmount(){
    // Never include codes or guest lookups in a game save or persist them
    // from one panel visit to the next.
    formCode=lookup=confirmed=clerk='';
  }
  function render(keep=true){
    if(panelKey!=='dorm')return;
    const root=document.getElementById('page');
    if(!root)return;
    const y=keep?root.scrollTop:0,focused=document.activeElement;
    const id=focused&&root.contains(focused)?focused.id:'';
    const confirm=document.getElementById('rm-confirm')?.value||'';
    const scroll=document.querySelector('.rm-people')?.scrollTop||0;
    root.innerHTML=page();mount();root.scrollTop=y;
    const field=document.getElementById('rm-confirm');
    if(field)field.value=confirm;
    const people=document.querySelector('.rm-people');
    if(people)people.scrollTop=scroll;
    if(id)document.getElementById(id)?.focus({preventScroll:true});
  }
  async function action(cmd,val){
    const arg=String(val??'');
    const [key,id]=arg.split('.');
    switch(cmd){
      case 'dorm-tab':changeTab(arg);return;
      case 'dorm-map':openMapAt('xibed');return;
      case 'dorm-travel':openMapAt();return;
      case 'dorm-online':dispatch('page','online');return;
      case 'dorm-switch':chooseBed(+arg);return;
      case 'dorm-enter':await travel();return;
      case 'dorm-visit':await travel(true);return;
      case 'dorm-outside':exitRoom();return;
      case 'dorm-class':
        if(Object.hasOwn(dormCatalog,arg)){pick=arg;confirmed='';render(true)}
        return;
      case 'dorm-decide':
        if(!Object.hasOwn(dormCatalog,key)||!dormOption(key,id))return;
        if(cost(key,id)>0||live()&&dormShared.includes(key)){
          confirmed=arg;render(true);
        }else await setDecoration(key,id);
        return;
      case 'dorm-preview':await preview(key,id);return;
      case 'dorm-place':await setDecoration(key,id);return;
      case 'dorm-camera':
        if(active()&&mode.spot){mode.shot=(mode.shot+1)%3;mode.tilt=mode.turn=0;drawActivity()}
        return;
      case 'dorm-cycle':cycle(+arg);return;
      case 'dorm-turn':await turnSeat();return;
      case 'dorm-chat':
        if(active()&&mode.spot&&live())openChat();
        return;
      case 'dorm-snap':modulesUI.album?.snap?.();return;
      case 'dorm-shop':
        if(active())resetActivity();
        if(panelKey==='dorm')changeTab('store');else open('store');
        return;
      case 'dorm-sit':await sit();return;
      case 'dorm-desire':if(validSlot(+arg)||+arg===-1)requestSlot=+arg;render(true);return;
      case 'dorm-first':if(validSlot(+arg))creatingSlot=+arg;render(true);return;
    }
    if(!live()||busy)return;
    if(net.status().temporary&&(cmd==='dorm-create'||cmd==='dorm-request'&&arg==='join')){
      toast('此身份无法长期保留。可以先申请串寝。','home');return;
    }
    let ok=false;
    switch(cmd){
      case 'dorm-copy':
        if(current.home?.code)toast(await copyString(current.home.code)?'已复制寝室码。':'请长按寝室码复制。','copy');
        return;
      case 'dorm-create':
        ok=await send('create',{slot:creatingSlot});
        if(ok){formCode='';tab='room'}
        break;
      case 'dorm-request':{
        const code=formCode.trim().replace(/[-\s]/g,'').toUpperCase();
        if(!/^[2-9A-HJ-NP-Z]{8}$/.test(code)){
          toast('请填写 8 位寝室码，不含 0、1、I、O。','home');return;
        }
        ok=await send('request',{kind:arg,code,slot:arg==='join'?requestSlot:-1});
        if(ok){formCode='';tab='inbox'}
        break;
      }
      case 'dorm-accept':case 'dorm-decline':
        ok=await send('respond',{ticket:arg,accept:cmd==='dorm-accept'});
        if(ok&&current.passUntil>now()&&cmd==='dorm-accept')tab='guests';
        break;
      case 'dorm-claim':ok=await send('claim');break;
      case 'dorm-invite':ok=await send('invite',{target:arg});break;
      case 'dorm-revoke':ok=await send('revoke',{ticket:arg});break;
      case 'dorm-end-visit':
        ok=await send('endVisit');
        if(ok&&guest())exitAccess();
        break;
      case 'dorm-depart':
        if(indoor==='dorm')return toast('请先从寝室出门，再办理退寝。','home');
        clerk='depart';render(true);
        document.getElementById('rm-confirm')?.focus();return;
      case 'dorm-cancel':clerk='';render(true);return;
      case 'dorm-depart-confirm':{
        const code=document.getElementById('rm-confirm')?.value||'';
        if(clerk!=='depart')return;
        ok=await send('depart',{code,confirm:true});if(ok)clerk='';
        break;
      }
    }
    render(true);
  }
  function keydown(e,k=e.code){
    if(e.repeat||!active()||!mode.spot||panelKey||e.metaKey||e.altKey||e.ctrlKey)return false;
    if(k==='KeyM'){openMapAt();return true}
    if(k==='KeyO'&&live()){dispatch('page','online');return true}
    if(k==='Enter'&&live()){openChat();return true}
    if(k==='KeyP'){modulesUI.album?.snap?.();return true}
    return false;
  }
  return {enter,meet,initialize,page,mount,unmount,action,onEvent,onStatus,tick,offers,controls,view,rotate,end,pose,keydown};
})();
