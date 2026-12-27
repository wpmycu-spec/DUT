// 南门的「连理」。独立的定格小剧场，所有图形、手写铜字、服装与人物都由本地几何体生成。
async function buildWedding(B,checkpoint) {
  const T=THREE, {sin,cos,PI,pow,sqrt}=Math, TAU=PI*2, V=T.Vector3;
  // Tangent of the two-lane road between Huiying and the hotel parking drive.
  const {x:X,z:Z,a:yaw}=southStone,Y=B.g(X,Z);
  const c=cos(yaw), s=sin(yaw), lift=.74;
  const wall=B.frame(X,Z,yaw,Y+lift),plaza=B.frame(X,Z,yaw,Y),half=[-1,1];
  const world=(x,y,z)=>[X+c*x+s*z,Y+y,Z-s*x+c*z];
  let state=521;
  const rnd=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
  const pick=a=>a[Math.floor(rnd()*a.length)];
  function group(parent,x=0,y=0,z=0){
    const m=new T.Group();
    m.position.set(x,y,z);
    if(parent)parent.add(m);
    return m;
  }
  // Upper storeys of the 12-storey International Convention Center and
  // five-storey office wing. The shared campus generator supplies the existing
  // two-level footprint and its street collision, so no duplicate ground shell.
  function conferenceCenter(){
    const u=B.frame(395.7,442.787,.01625,B.g(349.25,435.5)+8.02);
    const white='#d9d9d2',warm='#cbc9c0',seam='#b9b8b2',blue='#224f74',steel='#4d677d';
    const span=35.492,depth=19.422,pitch=3.347,h=pitch*10;
    const add=(a,x,y,z,w,height,d,color)=>a.box(x,y,z,w,height,d,color,0,'metal');
    function curtain(a,x,y,z,w,h,n,m) {
      a.box(x,y,z,w,h,.189,blue,0,'glass');
      for(let j=0;j<=n;j++)add(a,x+w*(j/n-.5),y,z+.139,.079,h,.138,steel);
      for(let j=0;j<=m;j++)add(a,x,y+h*(j/m-.5),z+.147,w,.069,.132,steel);
    }
    function pane(a,x,y) {
      a.box(x,y,.041,1.683,1.596,.134,'#77818a');
      a.box(x,y,.124,1.478,1.412,.072,'#28475a',0,'glass');
      add(a,x,y+.301,.172,1.493,.041,.06,'#657884');
      add(a,x,y-.22,.169,.036,1.047,.056,steel);
      a.box(x,y-.791,.16,1.764,.078,.29,'#ccc8be');
      a.box(x,y+.808,.127,1.727,.063,.238,white);
    }
    u.box(0,h/2-.089,0,span,h+.182,depth,'#d5c8bd');
    for(const t of half) {
      const a=u.frame(0,t*depth/2,t===1?0:PI);
      const west=t*-15.746,east=t*15.58;
      curtain(a,west,h*.5,.207,4.019,h,3,20);
      curtain(a,east,h*.5,.207,4.238,h,3,20);
      for(let j=0;j<9;j++){
        const y=(j+.522)*pitch;
        a.box(0,y-pitch*.48,.055,27.16,.079,.124,seam);
        for(let i=-4;i<=4;i++)a.box(i*3.356,y,.046,.049,pitch-.098,.121,seam);
        for(let i=0;i<8;i++)pane(a,(i-3.5)*3.371,y);
      }
      a.box(0,h-3.12,.209,27.168,.381,.474,'#f3f1e6');
      curtain(a,0,h-1.572,.153,27.035,2.784,18,2);
      for(let j=-4;j<=4;j++)a.box(j*3.35,h-1.445,.516,.544,2.944,.787,white);
      const edge=u.frame(t*span/2,0,t*PI/2);
      curtain(edge,0,h*.5,.152,5.208,h,4,20);
      for(let j=0;j<10;j++){
        const y=(j+.522)*pitch;
        for(const k of [-7.911,-4.461,4.461,7.911])pane(edge,k,y);
        edge.box(0,y-pitch*.48,.06,depth,.077,.138,seam);
      }
    }
    u.box(0,h+.239,0,span+1.535,.543,depth+1.591,'#f0eee6');
    u.box(0,h+.591,0,span+1.807,.19,depth+1.854,white);
    u.box(0,h+.659,0,span-.613,.129,depth-.713,'#858784',0,'roof');
    const drum=u.frame(-14.831,3.19),dh=h+5.632;
    drum.box(0,dh*.5,0,7.05,dh,12.881,'#386080');
    curtain(drum,0,dh*.5,6.53,6.959,dh,4,23);
    const westFace=drum.frame(-3.586,0,-PI/2);
    westFace.box(0,dh*.5,0,12.802,dh,.177,'#deded7');
    curtain(westFace,5.372,dh*.5,.153,1.964,dh,2,23);
    for(let i=-2;i<=2;i++)westFace.box(i*1.711-.865,dh-2.471,.116,.066,4.732,.155,'#bcbcb1');
    westFace.box(-.732,dh-3.724,.128,9.838,.049,.094,'#b4aea1');
    drum.box(0,dh+.267,0,8.39,.597,14.22,white);
    // Open-sided louvres and the slim cap above the glass stair tower.
    for(let j=0;j<18;j++)drum.box(-4.77,dh+.21,j*.818-6.96,3.42,.364,.263,white);
    drum.box(-6.412,dh+.231,0,.451,.651,14.563,'#edede8');
    drum.box(2.916,dh+1.634,1.759,.581,4.29,10.89,'#e1dfd1');
    drum.rod([2.05,dh+.574,5.482],[2.05,dh+7.215,5.482],.047,'#969785');
    for(let k=0;k<4;k++)drum.box(3.707,dh-1.966+k*1.142,5.811,1.64,.177,1.492,'#dddcd2');
    for(let j=0;j<3;j++) {
      u.box(-5.841+j*6.094,h+1.307,-1.293,3.471,1.348,2.993,warm);
      add(u,-5.841+j*6.094,h+1.97,-1.293,3.622,.122,3.089,'#9d9f9c');
      for(const t of half)u.cyl(-5.841+j*6.094+.826*t,h+2.074,-1.293,.661,.661,.089,'#4b5352',12,'metal');
    }
    const f=B.frame(327.097,451.578,.01625,B.g(349.25,435.5)+8.02);
    const upperFloors=3,fh=upperFloors*3.386,fw=44.568;
    f.box(0,fh/2-.083,0,fw,fh+.169,16.57,'#c9c4ba');
    f.box(0,fh+.145,0,fw+1.8,.38,18.382,'#eceae1');
    f.box(0,fh+.391,0,fw-.622,.139,16.217,'#787d80',0,'roof');
    for(const t of half) {
      const a=f.frame(0,t*8.285,t===1?0:PI);
      for(let j=0;j<upperFloors-1;j++){
        for(let k=-5;k<=5;k++)pane(a,k*3.817,(j+.553)*fh/upperFloors);
        a.box(0,j*fh/upperFloors+.105,.14,fw+.24,.251,.32,white);
      }
      curtain(a,0,fh-1.578,.187,fw-.913,2.024,33,2);
      for(let k=-5;k<=5;k++)a.box(k*3.813,fh-1.528,.374,.356,2.968,.696,white);
      const e=f.frame(t*fw*.5,0,t*PI/2);
      for(let j=0;j<upperFloors;j++)for(let k=-1;k<=1;k++)pane(e,k*3.719,(j+.553)*fh/upperFloors);
    }
    f.box(18.101,fh+1.794,.576,8.267,3.246,10.327,warm);
    f.box(18.101,fh+3.589,.576,8.716,.463,10.889,'#e8e9da');
    for(let i=0;i<4;i++)f.box(15.05+i*1.94,fh+1.819,5.778,.89,1.511,.112,steel,0,'glass');
    // The archive describes the entrance as the division between the two
    // wings. In the flyover it is a pale barrel vault above a low colonnade.
    const roofY=B.g(349.25,435.5)+8.02;
    const hall=B.frame(358.384,444.796,.01666,roofY);
    hall.box(0,3.485,-.898,18.423,7.089,28.838,warm);
    const arch=(x,a,h=0)=>[x,7.052+4.096*sin(a)+h,15.022*cos(a)-.802];
    for(let i=0;i<18;i++){
      const a=i*PI/18,b=(i+1)*PI/18;
      hall.face([arch(-9.397,a),arch(9.397,a),arch(9.397,b),arch(-9.397,b)],'#e2ded0','roof');
      for(const k of half){
        const x=k*9.204;
        hall.face([[x,6.865,-.802],arch(x,a),arch(x,b)],warm);
      }
      for(let k=-5;k<=5;k++)hall.beam(arch(k*1.853,a,.059),arch(k*1.853,b,.059),.056,.079,'#a9aaa6');
    }
    const door=B.frame(357.91,459.889,.01679,B.g(357.91,459.889));
    door.clear(2,1.022,63.674,8.862);
    door.ground([[-30.52,0],[32.802,0],[32.802,10.34],[-30.52,10.34]],'paving');
    for(let j=0;j<5;j++){
      const d=4.247-.368*j,h=.141*(j+1);
      door.box(2.72,h*.5,d/2,59.852,h,d,j%2?'#b5ab9a':'#bfb5a6');
      door.step(2.72,d*.5,59.852,d,h);
      door.box(2.72,h-.028,d,59.912,.052,.079,'#d1c9be');
      door.box(2.72,h-.057,d+.012,59.921,.014,.051,'#90867d');
      for(const q of [.059,.097])door.box(2.72,h+.003,d-q,59.875,.005,.013,'#9a9184');
    }
    door.box(2.718,7.391,1.191,59.772,1.093,2.647,'#eceee8');
    door.box(2.718,6.838,2.484,59.771,.117,.232,white);
    door.sign(1.356,7.386,2.558,43.402,.829,'把大连理工大学建设成为国际知名的高水平研究型大学','#1f6d98');
    door.box(0,9.448,1.158,17.906,3.054,2.524,white);
    door.sign(0,9.893,2.489,8.408,1.237,'科技园大厦','#295744',null,0,'kai');
    door.sign(0,8.651,2.489,8.037,.546,'SCIENCE PARK BUILDING','#284a41',null,0,'serif');
    for(let i=0;i<4;i++) {
      const x=(i-1.5)*1.638;
      for(const s of half)door.beam([x+.818*s,11.046,2.376],[x,11.938,2.376],.069,.071,'#a9bfc3');
    }
    for(const x of [-26.796,-20.272,-14.15,-8.647,-6.872,6.872,8.647,10.35,14.66,18.97,23.28,27.59,31.9]){
      door.box(x,3.531,2.174,.758,7.153,.803,'#e5e6df');
      door.block(x,2.174,.766,.803);
    }
    const suite=door.frame(21.113,-3.479);
    suite.box(0,9.891,0,22.54,5.483,11.873,'#e9eae4');
    for(let i=-2;i<=2;i++)curtain(suite,i*4.312,9.934,5.988,3.148,3.402,3,3);
    for(let i=-5;i<=5;i++)suite.box(i*1.193,13.652,4.25,.056,2.061,.074,'#766c56',0,'metal');
    suite.sign(0,13.763,4.394,12.537,1.716,'国际会议中心','#c19843',null,0,'kai');
    for(const [x,width] of [[0,11.145],[21.123,7.138]]){
      const entrance=door.frame(x,0);
      curtain(entrance,0,3.378,.385,width,6.623,8,3);
      entrance.box(0,2.419,.577,width*.579,3.609,.326,'#264253',0,'glass');
      const edge=(u,t)=>[u*(width+.64),6.582-1.119*t*t,.434+4.88*t];
      for(let i=0;i<6;i++){
        const a=i/6,b=(i+1)/6;
        entrance.face([edge(-.5,a),edge(.5,a),edge(.5,b),edge(-.5,b)],'#6e9197','glass');
        for(let j=-3;j<=3;j++)entrance.beam(edge(j/6,a),edge(j/6,b),.077,.101,'#adbdbd');
      }
      entrance.box(0,5.392,5.293,width+.724,.271,.226,'#adbdc1',0,'metal');
      if(x>0)entrance.sign(0,4.941,5.459,width*.841,.471,'国际会议中心','#d6bd7c','#692b29');
      for(const t of half){
        const r=width*.451*t;
        entrance.cyl(r,2.79,4.816,.251,.292,5.656,white,12);
        for(const y of [.28,.44,5.095,5.169,5.433])entrance.cyl(r,y,4.816,.33,.33,.064,'#87765d',12,'metal');
        entrance.cyl(r,5.557,4.816,.448,.325,.195,'#717472',12,'metal');
        entrance.block(r,4.816,.57,.57);
        entrance.light(width*.296*t,5.021,4.448,1.931);
        entrance.box(t*width*.136,1.962,.778,width*.257,3.822,.105,'#46616e',0,'glass');
        entrance.rod([t*.18,1.263,.857],[t*.18,2.361,.857],.035,'#c8bf98');
      }
    }
    const side=B.frame(403.609,453.588,.01625,roofY);
    curtain(side,0,-3.211,.296,25.864,6.233,14,2);
    for(let i=-3;i<=3;i++)side.box(i*4.223,-3.265,.578,.512,6.56,.62,white);
    side.box(0,-3.004,.596,26.145,.594,.653,white);
  }
  conferenceCenter();
  const stage=group(null,X,Y,Z);
  stage.name='南门 · 喜结连理';
  stage.rotation.y=yaw;
  B.add(stage);
  const backdrop=group(stage,0,lift), cast=group(stage);
  const porcelain=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  // The relief is aged cast bronze. The front of each stroke catches a
  // broad sky reflection and the darker lower bevel reflects the pebble bed.
  // Use world orientation so the reflection follows a rider past the wall.
  const bronze=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x96674a,shininess:64});
  bronze.customProgramCacheKey=()=> 'dut-relief-bronze-1';
  bronze.onBeforeCompile=shader=>{
    shader.uniforms.reliefNoise=uniforms.uGrain;
    shader.uniforms.reliefNight=uniforms.uNight;
    shader.vertexShader='varying vec3 reliefPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nreliefPoint=position;');
    shader.fragmentShader=`
      varying vec3 reliefPoint;
      uniform sampler2D reliefNoise;
      uniform float reliefNight;
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 g=texture2D(reliefNoise,reliefPoint.xy*vec2(.52,1.26)).rg-.5;
      vec3 eyeDir=normalize(vViewPosition);
      vec3 reflected=inverseTransformDirection(reflect(-eyeDir,normal),viewMatrix);
      float sky=smoothstep(.091,.551,reflected.y+.082*g.x);
      float pale=pow(max(dot(reflected,normalize(vec3(.17,.69,.68))),.0),11.);
      float shoulder=1.-smoothstep(.025,.05,reliefPoint.z);
      float grazing=1.-max(dot(eyeDir,normal),.0);
      vec3 reflection=mix(vec3(.012,.006,.005),vec3(.121,.082,.065),sky);
      reflection=reflection*(.83+.96*grazing*grazing)+vec3(.161,.118,.079)*pale;
      outgoingLight+=reflection*(.93-.64*reliefNight);
      outgoingLight*=1.+.178*g.y-.423*shoulder;
      outgoingLight*=1.-.377*reliefNight;
      outgoingLight+=reliefNight*vec3(.048,.026,.012)*(1.-sky)*(.671+grazing);
      #include <opaque_fragment>
    `);
  };
  const tulle=new T.MeshLambertMaterial({vertexColors:true,transparent:true,opacity:.49,depthWrite:false,side:T.DoubleSide});
  // Subtle warm bounce on the faces, equivalent to a photographer's reflector.
  const softbox={value:.19};
  if(checkpoint)await checkpoint(.14);
  for(const mat of [porcelain,tulle]) {
    mat.customProgramCacheKey=()=> 'porcelain-v1';
    mat.onBeforeCompile=shader=>{
      shader.uniforms.uBounce=softbox;
      const rim=
        'outgoingLight += diffuseColor.rgb * vec3(.114,.097,.088) * max(0.,dot(normal,normalize(vec3(-.38,.57,1.))));';
      shader.fragmentShader='uniform float uBounce;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
        'outgoingLight += diffuseColor.rgb * uBounce * vec3(1.,.92,.88) * (.55 + .45 * abs(normal.z));\n'+rim+'\n#include <opaque_fragment>');
    };
  }
  const ball=new T.SphereGeometry(1,14,10), bead=new T.SphereGeometry(1,8,6);
  const cube=new T.BoxGeometry(1,1,1), tube=new T.CylinderGeometry(1,1,1,10);
  const v=new V(), mat4=new T.Matrix4(), nm=new T.Matrix3(), q=new T.Quaternion(), up=new V(0,1,0);
  const colors=new Map();
  // Bake each rigid object into one indexed draw. The moving parts keep
  // their local pivots but don't pay a draw call for each bead or petal.
  function kit(parent,build,material=porcelain) {
    const pos=[],norm=[],rgb=[],ix=[];
    function put(g,color,x=0,y=0,z=0,w=1,h=1,d=1,ax=0,ay=0,az=0) {
      if(!colors.has(color))colors.set(color,new T.Color(color));
      const co=colors.get(color),i0=pos.length/3;
      if(ax?.isQuaternion)q.copy(ax);
      else q.setFromEuler(new T.Euler(ax,ay,az,'YXZ'));
      mat4.compose(new V(x,y,z),q,new V(w,h,d));
      nm.getNormalMatrix(mat4);
      const P=g.attributes.position,N=g.attributes.normal;
      for(let i=0;i<P.count;i++){
        v.fromBufferAttribute(P,i).applyMatrix4(mat4);
        pos.push(v.x,v.y,v.z);
        v.fromBufferAttribute(N,i).applyNormalMatrix(nm);
        norm.push(v.x,v.y,v.z);
        rgb.push(co.r,co.g,co.b);
      }
      if(g.index)for(const i of g.index.array)ix.push(i+i0);
      else for(let i=0;i<P.count;i++)ix.push(i+i0);
    }
    const oval=(...args)=>put(ball,...args);
    const dot=(...args)=>put(bead,...args);
    const box=(...args)=>put(cube,...args);
    function line(color,a,b,r){
      const vec=new V().subVectors(new V(...b),new V(...a)),l=vec.length();
      if(l<1e-6)return;
      const m=new T.Quaternion().setFromUnitVectors(up,vec.normalize());
      put(tube,color,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,l,r,m);
    }
    function arc(color,r,pts,n=12,sides=6) {
      const curve=new T.CatmullRomCurve3(pts.map(p=>new V(...p)));
      put(new T.TubeGeometry(curve,n,r,sides,false),color);
    }
    function patch(color,rows,closed=false){
      const g=new T.BufferGeometry(),verts=[],idx=[],n=rows[0].length;
      for(let j=0;j<rows.length;j++)for(let i=0;i<n;i++){
        verts.push(...rows[j][i]);
        if(j>0&&(closed||i<n-1)){
          const a=(j-1)*n+i,b=(j-1)*n+(i+1)%n;
          idx.push(a,b,a+n,b,b+n,a+n);
        }
      }
      g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
      g.setIndex(idx);g.computeVertexNormals();put(g,color);
    }
    // Rings in ascending order, [height, half width, depth, z offset, pleat].
    function cloth(color,rings,n=24,folds=0,range=PI) {
      const grid=rings.map(([y,rx,rz,z=0,pleat=0])=>Array.from({length:n},(_,i)=>{
        const a=range===PI?TAU*i/n:PI-range+2*range*i/(n-1);
        const k=1+pleat*(cos(folds*a)+.2*sin((folds+3)*a));
        return [sin(a)*rx*k,y+pleat*.042*cos(folds*a),z+cos(a)*rz*k];
      }));
      patch(color,grid,range===PI);
    }
    build({put,oval,dot,box,line,arc,patch,cloth});
    const g=new T.BufferGeometry();
    for(const [name,data] of [['position',pos],['normal',norm],['color',rgb]])g.setAttribute(name,new T.Float32BufferAttribute(data,3));
    g.setIndex(ix);g.computeBoundingSphere();
    const obj=new T.Mesh(g,material);
    obj.receiveShadow=true;obj.castShadow=material!==tulle;parent.add(obj);
    return obj;
  }

  // The gate road runs parallel to the rear of the wall. Keep the entire
  // pedestrian apron and both camera sight lines clear of random trees.
  wall.clear(0,4,38.6,19.5);
  // Keep the gap through the two rows of taller trees behind the inscription.
  // From a few steps back, the upper levels of the conference hotel peek over it.
  wall.clear(6.86,-28.6,19.58,44,-.179);
  // The fan is about nine metres deep in front of the granite riser.
  // A radial outer edge meets the two footways at the drive mouths.
  const apronEdge=x=>Math.min(13.013,Math.sqrt(25.63**2-x*x)-11.799);
  const apronOutline=Array.from({length:49},(_,i)=>{
    const x=-18.84+i*.785;
    return [x,apronEdge(x)];
  });
  wall.ground([[-18.84,1.04],...apronOutline,[18.84,1.04]],'paving');
  wall.ground([[-13,-3.12],[10.46,-3.12],[10.46,-.66],[-13,-.66]],'lawn');
  wall.block(0,-.32,20.49,.79);
  // The narrow lighting strip sits under the projecting stone return.
  wall.box(0,.145,-.403,20.246,.49,.543,'#4d4943',0,'white');
  wall.box(0,.342,-.101,20.253,.136,.066,'#5a5751',0,'white');
  wall.box(0,.406,-.065,20.381,.053,.121,'#585147',0,'metal');
  wall.box(0,.421,-.018,20.391,.033,.042,'#ffdd9d',0,'lit');
  wall.box(0,.45,-.327,20.433,.035,.715,'#c5c5c0',0,'white');
  // The camera moves 11 metres back for class portraits. Keep the
  // structural backing clear of the fine receiver even at grazing angles.
  wall.box(0,1.204,-.403,20.389,1.526,.537,'#a39f97');
  for(const side of half)wall.box(10.199*side,1.216,-.065,.028,1.531,.145,'#cdd0d1');
  for(let j=0;j<14;j++){
    const x=(j-6.5)*20.4/14;
    wall.box(x,.117,-.139,20.4/14-.008,.337,.072,j%2?'#68655f':'#64625e',0,'white');
    wall.box(x,1.215,-.408,20.4/14-.008,1.53,.577,
      ['#cbd0d7','#cdd2d9','#ccd0d5','#c9cfd6'][j%4]);
    wall.light(x,.418,.105,.46,'#ffd095');
  }
  wall.box(0,1.988,-.343,20.412,.032,.719,'#d4d6d5',0,'white');

  // Use the same cross sections for the cast shadow and the metal face.
  // A one-channel footprint replaces the old translucent copy of all
  // letters. This remains stable even with sun shadows switched off.
  const reliefCanvas=document.createElement('canvas');
  reliefCanvas.width=compactMaps?1024:1792;reliefCanvas.height=compactMaps?77:134;
  const ink=reliefCanvas.getContext('2d',{willReadFrequently:true});
  const ww=20.397,hh=1.527;
  ink.setTransform(reliefCanvas.width/ww,0,0,-reliefCanvas.height/hh,reliefCanvas.width*.5,(1.215+hh*.5)*reliefCanvas.height/hh);
  ink.fillStyle='white';ink.lineJoin='round';
  function imprint(rows){
    ink.beginPath();
    for(const row of rows)ink.lineTo(row[0][0],row[0][1]);
    for(let i=rows.length-1;i>=0;i--){
      const far=rows[i][rows[i].length-1];ink.lineTo(far[0],far[1])
    }
    ink.closePath();
    ink.lineWidth=.054;ink.strokeStyle='rgba(255,255,255,.24)';ink.stroke();
    ink.lineWidth=.023;ink.strokeStyle='rgba(255,255,255,.5)';ink.stroke();
    ink.fill()
  }
  // Convex face with a slightly off-centre crown and a dark side return.
  // Both edges run into the stone, with no hidden tube behind the letter.
  const bevel=[[1,.002],[1,.035],[.922,.045],[.614,.049],[-.346,.051],[-.853,.049],[-.976,.043],[-1,.002]];
  kit(backdrop,({patch})=>{
    function stroke(points,ox=0,oy=0,w=1) {
      const curve=new T.CatmullRomCurve3(points.map(([x,y])=>new V(ox+x,oy+y,0)));
      const n=(points.length-1)*6,rows=[];
      for(let j=0;j<=n;j++){
        const a=j/n, p=curve.getPoint(a), t=curve.getTangent(a);
        const index=a*(points.length-1), i=Math.min(points.length-2,Math.floor(index)), f=index-i;
        const r=w*((1-f)*points[i][2]+f*points[i+1][2]);
        const taper=sqrt(Math.min(1,(j+.007)/1.261,(n-j+.007)/1.261));
        const ring=[];
        for(const [width,depth] of bevel){
          const rad=r*taper*width;
          ring.push([p.x+t.y*rad,p.y-t.x*rad,depth*(.192+.808*taper)]);
        }
        rows.push(ring)
      }
      imprint(rows);
      patch('#593328',rows)
    }
    const brush=pts=>stroke(pts.map(([x,y,r])=>[-3+(x-540)/201,(676-y)/201,r/201]));
    // The sweep at the foot of 连 and the loop in 理 are the photo frame.
    brush([[208,355,3],[224,349,8],[251,339,9],[282,323,10],[300,315,6]]);
    brush([[270,284,6],[267,303,12],[245,350,9],[224,395,8],[213,419,8],[235,416,8],[268,397,7],[295,382,4]]);
    brush([[255,364,5],[256,388,9],[253,422,11],[236,447,8],[227,464,7],[249,457,7],[282,441,10],[293,439,4]]);
    brush([[267,406,5],[261,437,8],[258,474,10],[258,499,9],[256,518,3]]);
    brush([[158,413,5],[169,418,10],[181,428,8],[170,455,5],[170,477,8],[182,497,8],[181,511,3]]);
    brush([[140,524,5],[158,519,11],[192,521,9],[246,541,9],[279,548,12],[329,538,10],[378,520,3]]);
    brush([[745,384,5],[770,373,10],[799,360,11],[805,366,8],[790,396,7],[782,430,10],[764,478,8],[758,520,7],[791,486,4],[805,469,2]]);
    brush([[746,454,3],[759,444,9],[776,433,8],[790,431,7]]);
    brush([[819,395,4],[831,399,9],[829,423,7],[820,454,5],[806,478,2]]);
    brush([[837,353,4],[855,342,8],[882,333,10],[898,345,8],[895,368,6],[876,397,7],[864,422,5]]);
    brush([[829,412,5],[849,403,8],[885,388,6],[905,376,8],[915,380,2]]);
    brush([[846,439,4],[860,430,8],[883,423,10],[895,424,4]]);
    brush([[833,483,4],[860,468,10],[884,460,9],[896,462,4]]);
    brush([[863,358,4],[871,376,9],[865,405,8],[855,452,8],[848,488,10],[849,513,6]]);
    brush([[819,526,5],[835,518,11],[875,506,10],[904,502,11],[914,508,3]]);
    function da(x) {
      stroke([[-.559,-.023,.014],[-.395,.008,.056],[-.19,.051,.048],[.24,.149,.04],[.474,.188,.053],[.524,.174,.021]],x,1.212);
      stroke([[.074,.612,.019],[.13,.508,.06],[.059,.22,.056],[-.079,-.146,.036],[-.287,-.431,.047],[-.526,-.593,.008]],x,1.212);
      stroke([[.033,.006,.011],[.102,-.131,.048],[.26,-.348,.052],[.43,-.487,.074],[.61,-.505,.009]],x,1.212);
    }
    da(-7.5);da(4.5);
    // 工 is written as a lower, continuous flourish between the taller characters.
    stroke([[-.349,.094,.014],[-.267,.132,.047],[-.104,.191,.056],[.075,.225,.049],
      [.097,.164,.054],[.018,.015,.049],[-.102,-.216,.026]],1.5,1.212);
    stroke([[-.458,-.303,.015],[-.351,-.252,.06],[-.114,-.214,.044],[.176,-.153,.047],
      [.336,-.155,.063],[.418,-.206,.061],[.395,-.249,.011]],1.5,1.212);
    const school=pts=>stroke(pts,7.5,1.212);
    school([[-.379,.448,.018],[-.311,.36,.048],[-.242,.298,.017]]);
    school([[-.079,.58,.024],[-.014,.481,.047],[.005,.359,.017]]);
    school([[.392,.664,.019],[.319,.528,.061],[.166,.356,.027]]);
    school([[-.453,.269,.023],[-.508,.129,.046],[-.592,.042,.022]]);
    school([[-.488,.19,.02],[-.18,.251,.043],[.276,.322,.053],[.56,.307,.068],[.405,.125,.018]]);
    school([[-.254,.04,.021],[-.104,.083,.047],[.176,.126,.052],[.028,-.054,.027],[-.068,-.112,.018]]);
    school([[-.079,-.086,.015],[.021,-.165,.043],[.066,-.378,.054],[.048,-.587,.068],[-.149,-.513,.013]]);
    school([[-.597,-.303,.019],[-.426,-.284,.058],[-.162,-.228,.044],[.3,-.173,.045],[.56,-.207,.061],[.592,-.238,.019]]);
  },bronze);
  const relief=await maskTex(reliefCanvas,3,4);
  // Sub-texel leaves along the top edge need a crisper shadow than a
  // campus-wide sun map can give them. Project each nearby folded leaf
  // onto the stone, using its actual two axes and the current direction
  // of sunlight. The single-channel patch is only updated on a change
  // of lighting, and is also retained for graphics context restoration.
  const twigs=[],mw=compactMaps?864:1440,mh=compactMaps?64:108;
  const shade=new Uint8Array(mw*mh),leafShadeTex=packedMask(shade,mw,mh,2);
  let lastX=NaN,lastY=NaN;
  function leafProjection(){
    const light=uniforms.uSun.value;
    const dz=light.x*s+light.z*c;
    const sx=dz>.095?(light.x*c-light.z*s)/dz:0,sy=dz>.095?light.y/dz:0;
    if(sx===lastX&&sy===lastY)return;
    lastX=sx;lastY=sy;shade.fill(0);
    const xScale=mw/ww,yScale=mh/hh;
    if(sy>0)for(let i=0;i<twigs.length;i+=9){
      const height=twigs[i+2]-.012;
      if(height<=0)continue;
      const u=mw*.5+(twigs[i]-sx*height)*xScale;
      const v=mh*.5+(twigs[i+1]-1.215-sy*height)*yScale;
      const a=(twigs[i+3]-sx*twigs[i+5])*xScale,b=(twigs[i+4]-sy*twigs[i+5])*yScale;
      const f=(twigs[i+6]-sx*twigs[i+8])*xScale,g=(twigs[i+7]-sy*twigs[i+8])*yScale;
      const det=a*g-b*f;if(abs(det)<.423)continue;
      const rx=hypot(a,f),ry=hypot(b,g),x0=max(0,floor(u-rx)),x1=min(mw-1,Math.ceil(u+rx));
      const y0=max(0,floor(v-ry)),y1=min(mh-1,Math.ceil(v+ry));
      if(x1<x0||y1<y0)continue;
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const du=x+.5-u,dv=y+.5-v;
        const h=(du*g-dv*f)/det,k=(dv*a-du*b)/det;
        const q=1.-h*h-k*k;
        if(q>0){
          const j=x+y*mw;
          shade[j]+=round((255-shade[j])*.761*smooth(q*1.67))
        }
      }
    }
    leafShadeTex.needsUpdate=true;
  }
  const slabMat=new T.MeshLambertMaterial({color:'#cacdd0'});
  slabMat.customProgramCacheKey=()=> 'dut-south-granite-3';
  slabMat.onBeforeCompile=shader=>{
    shader.uniforms.wallNight=uniforms.uNight;
    shader.uniforms.wallSun=uniforms.uSun;
    shader.uniforms.wallNoise=uniforms.uGrain;
    shader.uniforms.letterMask={value:relief};
    shader.uniforms.wallLeaves={value:leafShadeTex};
    shader.uniforms.wallSeason=uniforms.uSeason;
    shader.vertexShader='varying vec2 slabUV; varying vec3 stoneWorld;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nslabUV=uv;stoneWorld=(modelMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader=`
      varying vec2 slabUV;
      varying vec3 stoneWorld;
      uniform float wallNight;
      uniform vec3 wallSun;
      uniform sampler2D wallNoise,letterMask,wallLeaves;
      uniform float wallSeason;
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 p=slabUV*vec2(20.397,1.527);
      vec3 agate=texture2D(wallNoise,p*vec2(.0086,.0061)).rgb-.5;
      vec2 sand=texture2D(wallNoise,p*vec2(.112,.125)).rg-.5;
      vec3 fine=texture2D(wallNoise,p*.715).rgb-.5;
      float sweep=texture2D(wallNoise,vec2(.143,.004)*p+.318).r-.5;
      float runoff=smoothstep(1.07,1.54,p.y)*(.26+.32*sweep+.34*agate.y);
      float dust=exp(-p.y*6.3)*(.138+.136*agate.x+.137*sweep);
      float strip=p.x*14./20.397;
      float joint=abs(fract(strip+.5)-.5);
      float cell=texture2D(wallNoise,vec2(floor(strip)*.031,.57)).g-.5;
      float a=max(.0007,.5*fwidth(strip));
      float seam=(1.-smoothstep(.0003,.0028+a,joint))*min(1.,.0028/a);
      float highlight=(1.-smoothstep(.0001,.002+a,abs(fract(strip+.503)-.5)))*min(1.,.0023/a);
      float foot=texture2D(letterMask,slabUV).r;
      vec2 direction=mix(wallSun.xy/max(wallSun.z,.43),vec2(.31,-1.),wallNight);
      float relief=texture2D(letterMask,slabUV+.039*direction/vec2(20.397,1.527)).r;
      vec3 soft=diffuseColor.rgb*(.726-.521*wallNight)*vec3(.996,.997,1.);
      outgoingLight=mix(outgoingLight,soft,.53-.335*wallNight);
      // Honed granite picks up a blurred band of cool light above
      // the canopy line. Follow the eye, including through the car window.
      vec3 reflected=reflect(normalize(stoneWorld-cameraPosition),vec3(.0125,.0,.99992));
      float edge=texture2D(wallNoise,reflected.xy*vec2(.033,.005)+.145).g-.5;
      float sky=smoothstep(-.013,.232,reflected.y+.167*edge+.096*agate.r);
      vec3 bounce=mix(vec3(.013,.014,.013),vec3(.094,.11,.131),sky);
      outgoingLight+=bounce*(.74+.676*reflected.x*reflected.x)*(1.-.908*wallNight);
      // The campus night view shows a bright linear uplight at the
      // recess and a broad amber wash up the polished face.
      outgoingLight+=wallNight*(vec3(.714,.477,.231)*exp(-p.y*1.31)
                             +vec3(.33,.242,.112)*exp(-p.y*17.2));
      outgoingLight*=1.+.072*cell+.062*agate.x+.037*agate.z+.053*sand.y+.157*fine.r+.067*fine.g
                     -.292*seam+.051*highlight-.287*runoff-dust;
      outgoingLight*=1.-.327*foot-.354*relief;
      if(wallSeason<2.5){
        float shade=texture2D(wallLeaves,slabUV).r;
        outgoingLight*=1.-vec3(.593,.525,.424)*shade*(1.-wallNight);
      }
      #include <opaque_fragment>
    `);
  };
  const slab=new T.Mesh(new T.PlaneGeometry(ww,hh),slabMat);
  slab.position.set(0,1.215,.008);backdrop.add(slab);
  // Walkable pebble bank and low tiled step seen on the south side of
  // the silver-grey wall in the university's June 2025 guide. The crest
  // stays level beneath the couple and drops towards the photographer.
  const apron=3.719, ledge=.188, crest=1.007;
  const bank=z=>lift+(ledge-lift)*Math.min(1,Math.max(0,(z-crest)/(apron-crest)));
  // A sloped pebble bed lies between the wall and the pale granite step.
  // Use asymmetrical washed stones with an exposed crown and a shaded rim.
  // The two levels share transforms and colours. Only nearby stones need
  // the second ring at the shoulder, where the silhouettes separate.
  function riverStone(near){
    const verts=[0,near?1:.827,0],norm=[0,1,0],tint=[1.025,1.02,1.017],faces=[];
    const rings=near?2:1,n=8;
    for(let j=0;j<rings;j++)for(let k=0;k<n;k++){
      const a=k*TAU/n;
      const crown=near&&!j,r=(crown?.746:1)*(.982+.063*sin(3*a+.6)+.036*cos(5*a+.2));
      const y=crown?.661+.123*cos(2*a+.331):(near?-.556:-.145)+.091*cos(3*a+.129);
      // A single fan interpolates all the way from the centre. Give its
      // rim the mean reflectance of the shoulder and edge at full detail.
      const shade=(crown?.846:near?.256:.587)+.044*sin(4*a-.167);
      const radial=crown?.722:near?.992:.912;
      verts.push(cos(a)*r+.049*y,y,-sin(a)*r);
      norm.push(cos(a)*radial,crown?.683:near?.187:.412,-sin(a)*radial);
      tint.push(shade,shade,shade*.987);
      const u=1+j*n+k,v=1+j*n+(k+1)%n;
      if(!j)faces.push(0,u,v);
      else faces.push(u-n,u,v,v,v-n,u-n)
    }
    const stone=new T.BufferGeometry();
    for(const [k,data] of [['position',verts],['normal',norm],['color',tint]])stone.setAttribute(k,new T.Float32BufferAttribute(data,3));
    stone.setIndex(faces);return stone
  }
  const roundedStones=riverStone(true),simpleStones=riverStone(false);
  const riverMat=new T.MeshLambertMaterial({vertexColors:true});
  riverMat.customProgramCacheKey=()=> 'dut-washed-pebble-1';
  riverMat.onBeforeCompile=shader=>{
    shader.uniforms.washGrain=uniforms.uGrain;
    shader.vertexShader='varying vec3 bankPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nbankPoint=(instanceMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader='varying vec3 bankPoint; uniform sampler2D washGrain;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 p=bankPoint.xz+bankPoint.yy*vec2(.49,-.51);
      vec2 dots=texture2D(washGrain,p*.469).rg-.5;
      float vein=texture2D(washGrain,p*vec2(.103,.079)).b-.5;
      float eave=exp(-max(.0,bankPoint.z)*5.1);
      outgoingLight*=1.+.153*dots.x+.094*dots.y+.16*vein-.421*eave;
      #include <opaque_fragment>
    `);
  };
  const rows=25,columns=137,maxChips=1536;
  const pebbles=new T.InstancedMesh(roundedStones,riverMat,rows*columns+maxChips);
  const pc=new T.Color(),scratch=new T.Object3D();
  let stoneCount=0,chips=0;
  const gravel=randomSeed(31131),colorsOfStone=['#c2bcb1','#9f887d','#aea99f','#e0d2b9','#8f8276','#c6bda9',
    '#ddd2b9','#8b8d8d','#c5ab95','#b7b39e','#b8aca2','#c6beb4','#c9a481','#968b81','#bfbbb1','#c1b5a4'];
  function pebble(x,z,h,roll,yaw,tilt,w,t,d,base){
    scratch.position.set(x,bank(z)-lift+h,z);
    scratch.rotation.set(roll+(z>crest?.197:0),yaw,tilt);
    scratch.scale.set(w,t,d);
    scratch.updateMatrix();
    pebbles.setMatrixAt(stoneCount,scratch.matrix);
    pebbles.setColorAt(stoneCount++,pc.set(base))
  }
  if(checkpoint)await checkpoint(.3);
  for(let j=0;j<rows;j++)for(let i=0;i<columns;i++) {
    const z=.087+j*.1476+(rnd()-.5)*(j&&j!==rows-1?.105:.039);
    const x=(i-68)*.1487+(j%2-.5)*.06+(rnd()-.5)*.109;
    pebble(x,z,.024+rnd()*.016,(rnd()-.5)*.442,rnd()*TAU,(rnd()-.5)*.41,
      .071+rnd()*.041,.034+rnd()*.029,.052+rnd()*.039,pick(colorsOfStone));
    // Smaller stones fill the irregular pockets between the larger ones.
    if(j<rows-1&&i<columns-1&&gravel()<.425&&chips<maxChips){
      pebble(x+.079,z+.081,.031+gravel()*.012,gravel()*.42-.21,gravel()*TAU,gravel()*.42-.21,
        .044+gravel()*.034,.029+gravel()*.021,.041+gravel()*.025,gravel()<.5?'#b29f8b':'#898780');
      chips++;
    }
  }
  pebbles.count=stoneCount;pebbles.receiveShadow=true;backdrop.add(pebbles);
  const width=10.262;
  plaza.box(0,lift*.5,crest*.5,width*2,lift+.038,crest,'#84786b',0,'white');
  plaza.step(0,crest*.5,width*2,crest,lift+.079);
  plaza.face([[-width,lift+.019,crest],[-width,ledge+.016,apron],
    [width,ledge+.016,apron],[width,lift+.019,crest]],'#807565','white');
  for(let j=0;j<19;j++) {
    const dz=(apron-crest)/19,z=crest+(j+.5)*dz;
    plaza.step(0,z,width*2,dz+.006,bank(z)+.069);
  }
  for(const t of half){
    const a=t*width;
    plaza.face([[a,lift+.024,crest],[a,ledge+.019,apron],[a,-.13,apron],[a,-.13,crest]],'#807872');
    plaza.beam([a,lift+.043,crest],[a,ledge+.052,apron],.232,.164,'#c5b8a7','stone');
  }
  const frontStep=1.137;
  plaza.step(0,apron+frontStep/2,width*2-2.87,frontStep,ledge+.031);
  for(let j=2;j<28;j++) {
    const d=(width*2+.21)/30, x=(j-14.5)*d;
    plaza.box(x,.052,apron+frontStep/2,d-.008,.312,frontStep,j%3===0?'#c0bcb2':'#c7c2b9',0,'white');
    plaza.box(x,.179,apron+frontStep-.028,d-.006,.071,.102,'#d3cdbf',0,'white');
    plaza.box(x,.133,apron+frontStep-.002,d-.008,.018,.033,'#a6a093',0,'white');
  }
  for(const side of half){
    const inner=side*(width+.105)*(26/30),outer=side*(width+.105);
    const a=apron,b=a+frontStep;
    plaza.face([[inner,.208,a],[outer,.208,a],[inner,.208,b]],'#c7c2b9','white');
    plaza.face([[outer,.208,a],[outer,.016,a],[inner,.016,b],[inner,.208,b]],'#b9ae9e','white');
    plaza.beam([outer,.179,a],[inner,.179,b],.092,.071,'#d3cdbf','white');
    for(let j=0;j<5;j++){
      const dz=frontStep/5;
      plaza.step(0,a+(j+.5)*dz,(width+.105)*(2-(j+.5)*.05333),dz,ledge+.031);
    }
  }
  // Warm scalloped stone inlays, radial grey joints and the cool central apron.
  // Draw to a single mipmapped surface, so distant curved grout lines do not shimmer.
  if(checkpoint)await checkpoint(.41);
  async function fanPaving(){
    const tile=randomSeed(32571),cv=document.createElement('canvas');
    const top=3.742,depth=9.383,width=37.68;
    // Curved paths are mipmapped once. A long axis of 1728 pixels
    // still resolves the five cuts per fan from pedestrian height.
    cv.width=compactMaps?1280:1728;cv.height=compactMaps?320:432;
    const ctx=cv.getContext('2d',{alpha:false,willReadFrequently:true});
    ctx.setTransform(cv.width/width,0,0,cv.height/depth,cv.width*.5,-top*cv.height/depth);
    ctx.fillStyle='#a79d90';ctx.fillRect(-20,top,40,depth);
    for(let j=0;j<16;j++)for(let i=-31;i<=31;i++){
      ctx.fillStyle=['#c2bbb0','#beb7ac','#c7bfb3','#c9bfae'][Math.floor(tile()*4)];
      ctx.fillRect(i*.641,top+j*.64,.63,.629)
    }
    // Scale the terrace in metres. The cool crescent meets the chamfered
    // corners of the step. In the red bands each arc has five inset stones.
    const inner=20.844,outer=25.57,origin=-11.799;
    ctx.save();
    ctx.translate(0,origin);
    ctx.beginPath();ctx.arc(0,0,inner,0,PI);ctx.clip();
    ctx.fillStyle='#83807c';ctx.fillRect(-20,top-origin,40,depth);
    for(let j=-2;j<11;j++)for(let k=-31;k<=31;k++){
      const x=k*.623,z=apron+frontStep-origin+j*.585;
      ctx.fillStyle=['#b6b4ae','#bab9b6','#b9b5b2','#b5b1ac','#bfbab5'][Math.floor(tile()*5)];
      ctx.fillRect(x,z,.611,.573);
      ctx.fillStyle='#c2bdb7';ctx.fillRect(x,z,.61,.013)
    }
    ctx.restore();
    ctx.save();ctx.translate(0,origin);
    ctx.beginPath();ctx.arc(0,0,outer,0,PI);ctx.arc(0,0,inner,PI,0,true);ctx.closePath();
    ctx.clip();ctx.fillStyle='#a58872';ctx.fillRect(-20,top-origin,40,depth);
    const span=PI/58;
    for(let j=0;j<7;j++){
      const r=inner-.15+j*.779;
      for(let i=-18;i<=18;i++){
        const theta=(i+.5*(j%2))*span;
        ctx.save();ctx.rotate(theta);ctx.translate(0,r);
        const w=span*r*.499;
        ctx.fillStyle=tile()<.5?'#a78170':'#a07a66';
        ctx.beginPath();ctx.moveTo(0,-.462);ctx.lineTo(w,-.147);
        ctx.quadraticCurveTo(w,.365,0,.595);ctx.quadraticCurveTo(-w,.365,-w,-.147);
        ctx.fill();ctx.strokeStyle='#765749';ctx.lineWidth=.011;ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0,-.431);ctx.lineTo(w*.854,-.086);
        ctx.quadraticCurveTo(w*.791,.271,0,.47);
        ctx.quadraticCurveTo(-w*.791,.271,-w*.854,-.086);
        ctx.closePath();
        ctx.fillStyle=['#d0bba4','#c9b69f','#d5c0a7','#cebaa6'][Math.floor(tile()*4)];
        ctx.fill();ctx.strokeStyle='#8d7360';ctx.lineWidth=.013;ctx.stroke();ctx.clip();
        ctx.beginPath();
        for(let k=-2;k<=2;k++){
          ctx.moveTo(0,.47);ctx.lineTo(.583*k,-.486)
        }
        ctx.lineWidth=.013;ctx.strokeStyle='#997966';ctx.stroke();
        ctx.restore()
      }
    }
    for(let i=-6;i<=6;i++) {
      const theta=(i+.5)*span*3;
      ctx.beginPath();ctx.moveTo(sin(theta)*inner,cos(theta)*inner);
      ctx.lineTo(sin(theta)*outer,cos(theta)*outer);
      ctx.strokeStyle='#847667';ctx.lineWidth=.167;ctx.stroke();
      ctx.strokeStyle='#b1a99c';ctx.lineWidth=.14;ctx.stroke()
    }
    for(const r of [inner+.055,outer-.055]){
      ctx.beginPath();ctx.arc(0,0,r,0,PI);ctx.strokeStyle='#c4bcb0';ctx.lineWidth=.129;ctx.stroke()
    }
    ctx.restore();
    if(checkpoint)await checkpoint(.49);
    const pixels=ctx.getImageData(0,0,cv.width,cv.height),data=pixels.data;
    for(let j=0;j<data.length;j+=4){
      const d=(tile()+tile()-1)*29;
      data[j]+=d;data[j+1]+=d;data[j+2]+=d
    }
    ctx.putImageData(pixels,0,0);
    const map=new T.CanvasTexture(cv);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const fan=new T.PlaneGeometry(width,depth,48,1).rotateX(-PI/2);
    const {position,uv}=fan.attributes;
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),z=i<49?top:apronEdge(x);
      position.setZ(i,z);uv.setY(i,1-(z-top)/depth);
    }
    const floor=new T.Mesh(fan,new T.MeshLambertMaterial({map,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
    floor.position.set(0,.018,0);floor.receiveShadow=true;
    stage.add(floor);
    return floor
  }
  const inlays=await fanPaving();
  if(checkpoint)await checkpoint(.55);
  // The hotel forecourt has three masts. The cloth is a local, two-sided
  // fabric mesh pinned to the halyard, with the stars drawn parametrically.
  function forecourt(){
    const flagZ=-37.46,q=plaza.frame(3.122,flagZ,0,plaza.g(3.122,flagZ)),h=12.15;
    q.box(0,.064,0,9.984,.171,3.259,'#a7a39a');
    q.step(0,0,9.984,3.259,.149);
    q.box(0,.214,0,9.572,.144,2.828,'#b6b2aa');
    q.step(0,0,9.572,2.828,.286);
    q.box(0,.371,0,8.806,.226,2.071,'#c6beb3');
    q.step(0,0,8.806,2.071,.485);
    for(let j=-1;j<=1;j++){
      const x=j*3.431,u=h-.39*Math.abs(j);
      q.block(x,0,.479,.483);
      q.cyl(x,.846,0,.164,.292,.768,'#a2aaac',12,'metal');
      q.cyl(x,u/2,0,.052,.106,u,'#bcc4c5',11,'metal');
      q.oval(x,u+.046,0,.121,.123,.121,'#d3b574','metal');
    }
    const canvas=document.createElement('canvas');canvas.width=450;canvas.height=300;
    const g=canvas.getContext('2d');
    g.scale(15,15);g.fillStyle='#d72421';g.fillRect(0,0,30,20);
    g.fillStyle='#ffdc52';
    for(const [x,y,r] of [[5,5,3],[10,2,1],[12,4,1],[12,7,1],[10,9,1]]){
      const a=r===3?-PI/2:Math.atan2(5-y,5-x);
      g.beginPath();
      for(let i=0;i<10;i++){
        const b=a+i*PI/5,rad=r*(i%2?.381966:1);
        g.lineTo(x+rad*cos(b),y+rad*sin(b));
      }
      g.fill();
    }
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    const cloth=new T.PlaneGeometry(3.216,2.144,18,8);
    const mesh=new T.Mesh(cloth,new T.MeshLambertMaterial({map,side:T.DoubleSide}));
    mesh.position.set(3.172,h-.291+q.y-Y,flagZ);stage.add(mesh);
    cloth.boundingSphere=new T.Sphere(new V(1.6,-1,0),2.4);
    return (t,visible)=>{
      mesh.visible=visible;
      if(!visible)return;
      const p=cloth.attributes.position,uv=cloth.attributes.uv;
      for(let j=0;j<p.count;j++){
        const u=uv.getX(j),v=1-uv.getY(j),a=10*u-2.184*t+.46*v;
        p.setXYZ(j,3.083*u+.036*u*sin(a),-v*2.144-.125*u*u+.064*u*cos(a),
          .193*(1-Math.exp(-3.5*u))*sin(a)+.114*u*cos(.93*t+v)+.092*u);
      }
      p.needsUpdate=true;cloth.computeVertexNormals();
    };
  }
  const flag=forecourt();
  // 2024 graduation gallery, frame 25. A narrow cerise band runs directly
  // beneath the letters, over a bank of smaller, darker red flowers. Keep
  // the front edge, the middle of the landing and both guest spots clear.
  // A green collar under each bloom keeps the front of the bed leafy.
  // The upper tint is retained in the distance after the petals fade out.
  const crown=new T.IcosahedronGeometry(1,0),cp=crown.attributes.position,ct=[];
  for(let i=0;i<cp.count;i++){
    const u=(cp.getY(i)+1)*.5;
    ct.push(.032+u*u*u,.72-.45*u,.237+.566*u);
    crown.attributes.normal.setXYZ(i,cp.getX(i),cp.getY(i),cp.getZ(i));
  }
  crown.setAttribute('color',new T.Float32BufferAttribute(ct,3));
  const bloom=new T.InstancedMesh(crown,new T.MeshLambertMaterial({vertexColors:true}),1920);
  // One tiny local texture supplies the five rounded lobes, pale pollen,
  // and folds. Each corolla cups towards its own axis, above the foliage.
  const tissue=new Uint8Array(64*64*4);
  for(let j=0;j<64;j++)for(let i=0;i<64;i++){
    const x=(i-31.5)/32,y=(j-31.5)/32,r=Math.hypot(x,y),a=Math.atan2(y,x);
    const lobe=.5+.5*cos(5*a+.31*r+.189*sin(a*2));
    const rim=.677+.28*sqrt(lobe)+.021*sin(a*8);
    const pollen=sat((.226-r+.019*cos(8*a))*20);
    const edge=sat((rim-r)*32+.5);
    const light=.566+.303*r+.124*lobe-.042*cos(a*20+.56*r);
    tissue.set([Math.min(255,224*light+91*pollen),31*light+208*pollen,87*light-41*pollen,255*edge],4*(j*64+i));
  }
  const florets=new T.DataTexture(tissue,64,64,T.RGBAFormat);
  florets.minFilter=T.LinearMipmapLinearFilter;florets.magFilter=T.LinearFilter;
  florets.generateMipmaps=true;florets.needsUpdate=true;
  const petalsMat=new T.MeshLambertMaterial({map:florets,alphaTest:.48,vertexColors:true});
  function floretPatch(detailed){
    const p=[],c=[],uv=[],index=[],r=randomSeed(107),N=detailed?8:4;
    const span=1/cos(PI/N); // Circumscribe the round mask with a four- or eight-sided cup.
    const rings=detailed?[[-.29,4],[.132,5],[.547,5],[.952,4],[1.394,2]]:[[.103,3],[.816,2],[1.353,1]];
    for(const [a,n] of rings)for(let i=0;i<n;i++){
      const t=((i+.5)/n-.5)*3.872+(r()-.5)*.423,angle=r()*TAU;
      const h=a+r()*.153,ct=cos(t),st=sin(t),ch=cos(h),sh=sin(h);
      const rad=detailed?.244+.084*r():.508+.117*r(),rim=1.016+r()*.126;
      const bright=.858+r()*.343,offset=p.length/3;
      function point(u,v,w,scale){
        const s=rad*span,b=v*s*sh-w*ch;
        p.push(u*s*ct-b*st,v*s*ch+w*sh,-u*s*st-b*ct);
        uv.push(.5+u*span*.5,.5+v*span*.5);
        c.push(scale,scale,scale);
      }
      point(0,0,rim-.026,bright);
      for(let k=0;k<N;k++){
        const f=k*TAU/N+angle;
        point(cos(f),sin(f),rim+rad*(.342+r()*.192),bright*(.818+r()*.247));
        index.push(offset,offset+1+k,offset+1+(k+1)%N);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(c,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();
    return new T.InstancedMesh(g,petalsMat,detailed?384:1920);
  }
  const flowers=floretPatch(false),detail=floretPatch(true),flowerRng=randomSeed(8252),bud=randomSeed(286);
  if(checkpoint)await checkpoint(.62);
  let buds=0,nearBuds=0;
  for(let j=0;j<20;j++)for(let k=-46;k<=46;k++){
    const x=k*.218+.066*flowerRng(),z=.169+j*.176+.067*flowerRng();
    const center=Math.abs(x+3.023),margin=z<1.287?1.621:z<1.734?1.204:.683;
    if(z<2.194&&center<margin&&j>0)continue;
    const near=Math.abs(x+3.023)<3.72&&z<1.621;
    const radius=(j<3?.141:.118)+.047*flowerRng(),rh=.122+.04*flowerRng()+.028*Math.exp(-.818*j);
    const y=bank(z)-lift+.097+.052*flowerRng()+.087*Math.exp(-.343*j);
    scratch.position.set(x,y,z);
    scratch.rotation.set(.204*bud(),flowerRng()*PI,(bud()-.5)*.312);
    scratch.scale.set(radius,rh,.132+.045*bud());scratch.updateMatrix();
    bloom.setMatrixAt(buds,scratch.matrix);
    const pink=j<3,tint=pink?['#a05268','#8b544e','#995260']:['#723d29','#66513a','#712c20','#543a1e'];
    bloom.setColorAt(buds,pc.set(tint[Math.floor(bud()*tint.length)]));
    scratch.rotation.set(-.217+.523*bud(),(flowerRng()-.5)*1.761,(bud()-.5)*.735);
    scratch.updateMatrix();flowers.setMatrixAt(buds,scratch.matrix);
    const colors=pink?['#f4bfe6','#efb1de','#f1bece','#d3b1de']:['#a17254','#b56f4c','#c27860','#965656','#ba6359'];
    const lit=.868+.124*sin(x*1.914+z*5.97)+.074*sin(x*7.23-z*3.752);
    flowers.setColorAt(buds++,pc.set(colors[Math.floor(flowerRng()*colors.length)]).multiplyScalar(lit));
    if(near){detail.setMatrixAt(nearBuds,scratch.matrix);detail.setColorAt(nearBuds++,pc)}
  }
  bloom.count=flowers.count=buds;detail.count=nearBuds;
  bloom.receiveShadow=flowers.receiveShadow=detail.receiveShadow=true;backdrop.add(bloom,flowers,detail);
  for(let j=-5;j<=5;j++){
    const x=j*2.145;
    const h=j>=-2&&j<=4?5.619+rnd()*1.49:6.81+rnd()*1.982;
    plaza.tree(x,-2.346-rnd()*.61,h,j===-3?'pine':(j%3===1||j%3===-1)?'cherry':'decid');
    courtHedge(plaza,x,-1.341,2.33,2.541+rnd()*.454,.95);
    for(let i=0;i<3;i++){
      const peak=.165*sin(x+i*1.558);
      // Carry the uneven crown down into the trimmed hedge. Its base is
      // visible between the trunks from the rear path, especially in winter.
      const u=x+rnd()*1.82-.91,top=lift+3.411+rnd()*.938+2*peak,base=1.847;
      courtClump(plaza,u,(top+base)*.5,-1.317-rnd()*.665,
        1.07-peak,(top-base)*.5,.89,pick(['#355332','#345338','#455931','#28503b']));
    }
  }
  for(const side of half){
    const x=side*11.694;
    // The white pickets sit in front of the dark shrub mass at each
    // end. Leave the pale side returns and the slope visible.
    courtHedge(plaza,x,.483,2.269,.633,4.184);
    plaza.tree(side*11.588,-.372,7.348,'decid');
    plaza.tree(side*12.44,-1.334,11.564,'pine');
    for(let j=0;j<6;j++) {
      const u=x+side*(j%2-.5)*.694,z=-.715+j*.715;
      courtClump(plaza,u,.578,z,.843,.55+rand()*.622,.812,j%2?'#365b38':'#436431');
      courtClump(plaza,u-side*.399,.443,z+.084,.518,.592,.572,j%2?'#4b6c36':'#566d39');
    }
    for(let j=0;j<17;j++){
      const xx=side*(10.413+j*.156);
      plaza.box(xx,.169,3.936,.078,.318,.047,'#e7e6da');
      plaza.face([[xx-.04,.328,3.962],[xx+.04,.328,3.962],[xx,.392,3.962]],'#edece1');
      const u=side*(10.492+j*.149);
      courtClump(plaza,u,.234,3.637,.177,.168,.193,j%2?'#465330':'#345937');
      for(const dir of half) courtClump(plaza,u+dir*.031,.358+.055*sin(2.63*j+dir),3.65+dir*.091,
        .135,.095,.123,(j+dir)%3?'#b8333b':'#cf5947','petal','bloom');
    }
    for(const h of [.12,.245])plaza.box(side*11.655,h,3.899,2.597,.039,.041,'#ebe7dd');
  }
  // Low, shielded LED uplights illuminate the stone wall from dusk.
  for(let j=0;j<7;j++) {
    const x=(j-3)*3.052;
    plaza.cyl(x,.218,3.959,.112,.109,.024,'#5e594d',10,'metal');
    plaza.cyl(x,.23,3.959,.077,.077,.009,'#ffe5b3',10,'lit');
    for(let u=-2;u<=2;u++){
      const w=.146-.009*u*u;
      plaza.box(x,.236,3.959+u*.027,w,.007,.009,'#787263',0,'metal');
    }
    plaza.light(x,.291,3.964,.509,'#ffbe68');
  }

  if(checkpoint)await checkpoint(.71);
  const leafShape=new T.BufferGeometry();
  leafShape.setAttribute('position',new T.Float32BufferAttribute([0,1,0,-.438,.14,0,-.36,-.52,0,0,-1,0,.39,-.45,0,.473,.14,0,0,.06,.314],3));
  leafShape.setIndex([0,1,6,1,2,6,2,3,6,3,4,6,4,5,6,5,0,6]);leafShape.computeVertexNormals();
  // Short sprays follow curved twigs instead of a uniform layer over
  // spherical bushes. The lowest tips can break the ledge silhouette at
  // the ends. Keep the copper letters and both portrait sightlines clear.
  const leafMat=new T.MeshLambertMaterial({side:T.DoubleSide});
  leafMat.customProgramCacheKey=()=> 'dut-wall-sprays-1';
  leafMat.onBeforeCompile=shader=>{
    shader.uniforms.spraySeason=uniforms.uSeason;
    shader.fragmentShader='uniform float spraySeason;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      if(spraySeason<.5)diffuseColor.rgb*=vec3(1.32,1.19,.83);
      if(spraySeason>1.5&&spraySeason<2.5){
        float warmth=smoothstep(.115,.254,diffuseColor.g);
        diffuseColor.rgb=mix(vec3(.138,.037,.014),vec3(.536,.271,.064),warmth);
      }
    `)
  };
  const boughs=new T.InstancedMesh(leafShape,leafMat,4000),shoot=randomSeed(6154);
  const leafBase=new V();
  for(let j=0;j<160;j++){
    const x=shoot()*20.661-10.33,low=Math.abs(x)>8.62;
    const y=(low?1.64:1.803)+.974*shoot()+.167*sin(2.52*x),z=-.862-shoot()*.348;
    const dx=(.17+.551*shoot())*(j&1?-1:1),dy=.316+.852*shoot(),dz=.823+.235*shoot();
    // A few long branches arch across the granite in the gate portraits.
    const over=.053+.922*exp(-.229*(x+9.17)**2)+.647*exp(-.831*(x-1.29)**2)+.421*exp(-.69*(x-8.92)**2);
    const tip=dz+over*(.86+.261*sin(1.158*j));
    const point=t=>[x+dx*t,y+dy*t+.117*sin(PI*t),z+tip*t];
    // Start every twig in the dense core, including bare winter stems.
    const a=[x-.082*dx,.861,-1.342],b=point(.538),c=point(1);
    wall.beam(a,b,.023,.021,'#4f5133','bark');
    wall.beam(b,c,.014,.013,'#565638','bark');
    for(let i=0;i<25;i++) {
      // Pin the lower tip to its actual segment so the leaf stays
      // attached as the viewer walks past the end of the wall.
      const t=.327+.66*(i+rnd()*.876)/25,side=i%2?1:-1;
      const from=t<.538?a:b,to=t<.538?b:c,u=t<.538?t/.538:(t-.538)/.462;
      const lean=(rnd()-.5)*.419,turn=(rnd()-.5)*.604;
      scratch.rotation.set(-.574+rnd()*.961+lean,-.944+rnd()*1.86+turn,-side*(.539+1.117*rnd()));
      const scale=.071+.068*rnd();
      leafBase.set(0,scale,0).applyQuaternion(scratch.quaternion);
      scratch.position.set(mix(from[0],to[0],u),mix(from[1],to[1],u),mix(from[2],to[2],u)).add(leafBase);
      scratch.scale.set(scale*.826,scale,scale);scratch.updateMatrix();boughs.setMatrixAt(j*25+i,scratch.matrix);
      if(scratch.position.z>0){
        const m=scratch.matrix.elements;
        twigs.push(m[12],m[13],m[14],m[4],m[5],m[6],m[0]*.439,m[1]*.439,m[2]*.439);
      }
      boughs.setColorAt(j*25+i,pc.set(pick(['#335335','#415828','#406537','#506c36','#29462d','#587438','#486f34'])).multiplyScalar(.78+.521*t))
    }
  }
  boughs.receiveShadow=true;backdrop.add(boughs);
  // Characters and portrait poses are in the same local space as the sign.
  if(checkpoint)await checkpoint(.82);
  const skin='#ffd1b0',cheek='#f69187',cream='#fff7ee',silk='#fdfcfa',rose='#df536b';
  const champagne='#d6ae73',petal='#ffab9a',navy='#22283a',dark='#151827',black='#311f27';
  const moon='#ffefc2',glint='#ffffff',A=PI/2;
  const couple=group(cast,-3.023,.093+lift,.704);
  const petalSet=['#ee7d87','#f3a386','#ffe9c8','#fff4ee','#da435d'];
  function flower(d,x,y,z,r,color,petals=5) {
    for(let j=0;j<petals;j++){
      const a=j*TAU/petals;
      d.dot(color,x+r*.52*sin(a),y+r*.52*cos(a),z,r*.462,r*.548,r*.482,-.14,0,-a);
    }
    d.dot(moon,x,y,z+.399*r,r*.456,r*.456,r*.251);
  }
  function hair(d,girl,shade) {
    const {oval,dot,arc}=d;
    oval(shade,0,.034,-.052,.252,.244,.198);
    for(const t of half) {
      oval(shade,t*.208,.016,-.001,.051,.147,.12,.063,0,t*.15);
      oval(shade,t*.193,.127,.063,.067,.124,.104,0,.49*t,t*.365);
    }
    if(girl) {
      oval(shade,.003,.156,-.19,.16,.128,.129);
      oval('#6d4032',.012,.179,-.211,.141,.108,.125);
      for(const t of half) {
        oval(shade,t*.112,.174,.114,.14,.061,.076,-.14,t*.487,-.58*t);
        arc('#78503c',.005,[[0,.219,.184],[t*.107,.154,.184],[t*.188,.117,.138],[t*.231,.062,.074]]);
        arc(shade,.018,[[t*.199,.082,.114],[t*.219,-.018,.082],[t*.218,-.107,.094],[t*.237,-.141,.116]]);
        dot(moon,t*.244,-.1,.013,.014,.023,.014);
      }
      for(let j=-4;j<=4;j++) {
        const a=.254*j;
        dot(silk,.208*sin(a),.196+.055*cos(a),.152*cos(a)+.032,.011,.011,.011);
      }
      arc(champagne,.0065,[[-.191,.184,.136],[-.119,.224,.17],[0,.245,.181],[.119,.224,.17],[.19,.175,.132]]);
      for(const [x,y,z,r,col] of [[-.181,.166,.176,.043,cream],[-.14,.208,.164,.033,petal],[-.212,.124,.144,.027,'#fff1d1'],[.19,.155,.168,.026,cream]])
        flower(d,x,y,z,r,col);
    } else {
      oval(shade,-.041,.188,.041,.216,.094,.159,-.11,-.09,.279);
      for(let j=0;j<6;j++){
        const x=-.163+.058*j;
        oval(j===1?'#452e2b':shade,x,.172+.023*sin(j*.85),.133-.035*Math.abs(j-3),.072,.124,.078,.326,x*1.7,-.66-.155*sin(j*.88));
      }
      oval(shade,.149,.149,.093,.11,.063,.096,.05,.4,-.71);
      arc('#59403a',.006,[[.086,.219,.19],[-.036,.184,.212],[-.121,.136,.167]]);
    }
  }
  function head(parent,girl,h,complexion=skin,shade=girl?'#573226':'#30232a',detailed=true) {
    const p=group(parent,0,h,.012);
    kit(p,d=>{
      const {oval,dot,arc}=d;
      // Rounded cheeks, a tiny smile and two catchlights per eye.
      d.cloth(complexion,[[-.228,.002,.002,.029],[-.217,.076,.072,.029],[-.19,.141,.127,.028],
        [-.148,.182,.159,.027],[-.11,.208,.179,.022],[-.054,.229,.201,.018],[0,.239,.206,.018],
        [.06,.23,.202,.015],[.11,.208,.178,.012],[.16,.164,.145,.014],[.22,.027,.03,0]],32);
      for(const t of half){
        oval(complexion,t*.229,-.046,-.002,.033,.051,.033);
        dot('#eb9981',t*.241,-.049,.017,.017,.028,.017);
        oval(cheek,t*.146,-.078,.158,.046,.019,.012,.293,t*.688,.072*t);
        if(detailed) {
          for(let i=0;i<3;i++) {
            const xx=t*(.134+i*.013);
            dot('#ea776d',xx,-.079,.178-i*.011,.0032,.009,.003,.21,t*.53,-.3);
          }
          arc(shade,.006,[[t*.061,.047,.217],[t*.092,.063,.201],[t*.123,.057,.177]],5);
        }
        if(girl)dot(champagne,t*.247,-.084,.018,.012,.013,.013);
      }
      arc('#9d4853',.0069,[[-.032,-.097,.207],[.001,-.111,.199],[.032,-.098,.207]],8);
      hair(d,girl,shade);
    });
    const eyes=group(p,0,-.031,0);
    kit(eyes,({oval,dot,arc})=>{
      for(const t of half) {
        const x=t*.091;
        oval(black,x,0,.205,.029,.039,.014,0,t*.37,0);
        dot('#885138',x,-.015,.215,.018,.015,.006,0,t*.37,0);
        dot(glint,x-.008,.013,.219+(t===1?.002:-.003),.009,.009,.006);
        dot(glint,x+.007,-.013,.22-(t===1?.002:-.003),.0044,.0044,.0037);
        if(girl)arc(black,.005,[[x,.031,.215],[x+t*.022,.029,.199],[x+t*.036,.041,.187]],5);
      }
    });
    return {pivot:p,eyes};
  }
  const bride=group(couple),groom=group(couple);
  const hBride=head(bride,true,1.186),hGroom=head(groom,false,1.262,'#fac7a2');
  // Separate translucent tulle layers leave the train visible through the veil.
  const veil=group(bride,0,1.417,-.127);
  kit(veil,({cloth})=>{
    cloth('#f6faff',[[-1.31,.404,.303,-.13,.075],[-1.19,.36,.332,-.121,.108],
      [-.8,.301,.227,-.088,.12],[-.48,.271,.186,-.046,.064],[-.219,.276,.15,.018,.048],
      [-.039,.201,.096,.023,.069],[.02,.11,.095,.031,.043]],52,13,1.747);
    cloth('#fff7fd',[[-.652,.34,.16,.006,.13],[-.518,.298,.17,-.021,.119],
      [-.302,.292,.15,.029,.084],[-.056,.215,.137,.056,.041],[.027,.092,.056,.043,.056]],36,8,1.66);
  },tulle);
  kit(veil,({dot,arc})=>{
    for(const t of half)arc('#f4efe1',.006,[[t*.12,.012,.08],[t*.254,-.202,.063],[t*.263,-.555,-.019],[t*.32,-.883,-.105],[t*.414,-1.294,-.107]],16,5);
    for(let k=0;k<20;k++) {
      const a=PI-1.552+3.104*k/19;
      dot('#ebe2d3',sin(a)*.41,-1.294,-.13+.3*cos(a),.009,.009,.009);
    }
  });
  function dress(p,color,bridal) {
    kit(p,d=>{
      const {oval,cloth,dot,arc}=d;
      oval(skin,0,.928,.003,.07,.107,.068);
      oval(skin,0,.882,0,.181,.078,.098);
      // Long fluted skirt with a second scalloped satin hem.
      const hem=bridal?.381:.26;
      cloth(color,[[.016,.027,.024,-.042],[.017,hem*.99,hem*.94,-.052,.041],[.079,hem,hem*.97,-.04,.043],
        [.23,hem*.852,hem*.83,-.03,.033],[.441,hem*.606,hem*.587,-.016,.057],
        [.591,.158,.137,-.012,.025],[.659,.116,.09,0,.001],[.768,.144,.102],[.826,.156,.105],
        [.876,.158,.099],[.895,.129,.076],[.881,.036,.041]],64,14);
      cloth(bridal?'#ecd8ba':'#aa859e',[[.04,hem+.004,hem*.979,-.047,.04],[.061,hem+.005,hem*.983,-.047,.043]],64,14);
      cloth(bridal?champagne:'#a67a99',[[.633,.135,.109,-.007],[.674,.131,.103]],30);
      for(const t of half){
        oval(color,t*.15,.871,0,.074,.064,.077,0,0,.401*t);
        arc(bridal?cream:'#c69eb2',.016,[[0,.852,.112],[t*.092,.867,.09],[t*.14,.897,.057]],8);
      }
      if(bridal) {
        for(let j=-6;j<=6;j++) {
          const f=j*.164;
          dot(cream,.117*sin(f),.908+.039*(1-cos(f)),.096*cos(f),.0092,.0092,.0092);
        }
        dot(champagne,0,.894,.1,.012,.018,.013);
        for(let j=-13;j<=13;j++){
          const a=j*PI/13.5;
          dot(silk,.382*sin(a),.069+.015*cos(5*a),-.045+.371*cos(a),.014,.008,.017);
        }
        for(let j=0;j<9;j++) {
          const a=j*TAU/9;
          arc('#fbf8f4',.004,[[.143*sin(a),.594,.135*cos(a)],[.197*sin(a),.421,.204*cos(a)-.025],[.356*sin(a),.16,.306*cos(a)-.018]],7,4);
        }
        flower(d,-.062,.647,.082,.038,cream);
        for(const t of half)oval(silk,t*.085,.633,-.127,.107,.061,.039,.1,.015,.304*t);
      }
    });
  }
  dress(bride,silk,true);
  function suit(p,color,shirt,formal){
    kit(p,d=>{
      const {oval,cloth,dot,box,patch,line}=d;
      for(const t of half) {
        oval('#241d27',t*.085,.052,.035,.083,.052,.137,0,.1*t,0);
        oval('#463c40',t*.084,.031,.03,.087,.025,.14,0,.1*t,0);
        line(color,[t*.086,.075,0],[t*.081,.587,0],.074);
        oval(color,t*.084,.143,0,.077,.033,.076);
      }
      oval(skin,0,1.005,.001,.081,.103,.075);
      cloth(color,[[.473,.043,.031],[.482,.177,.116],[.541,.183,.128],[.715,.156,.12],
        [.889,.19,.129],[.943,.194,.109],[.979,.133,.092],[.986,.071,.068]],24);
      patch(shirt,[[[-.013,.65,.122],[.014,.65,.122]],[[-.08,.886,.133],[.08,.886,.133]],[[-.092,.984,.07],[.092,.984,.07]]]);
      for(const t of half) {
        const a=formal?'#3e4559':'#a98779';
        patch(a,[[[t*.011,.62,.12],[t*.023,.62,.12]],[[t*.071,.842,.136],[t*.144,.897,.111]],[[t*.073,.97,.088],[t*.118,.938,.088]]]);
        patch(shirt,[[[t*.007,.937,.113],[t*.039,.877,.142]],[[t*.066,.995,.078],[t*.099,.906,.118]]]);
        oval(formal?'#562132':rose,.042*t,.914,.149,.049,.028,.018,0,0,.2*t);
      }
      dot(formal?'#aa3042':rose,0,.916,.164,.027,.026,.022);
      for(let i=0;i<3;i++) dot('#ba9566',-.011,.684-.079*i,.13,.009,.009,.007);
      box(shirt,.133,.788,.105,.064,.016,.018,0,.34,.089);
      if(formal) {
        oval('#46573b',.148,.845,.11,.017,.036,.012,0,.44,-.43);
        flower(d,.125,.858,.135,.031,rose);
      }
    });
  }
  suit(groom,navy,silk,true);
  // Reusable upper-arm + forearm rig. Endpoints are articulated in the
  // subject's own frame, and eased to keep the wrists joined in every pose.
  function arm(p,color,kind=0) {
    const upper=kit(p,({cloth,oval})=>{
      const r=kind===0?.045:.069;
      cloth(color,[[-.02,r*.28,r*.28],[0,r,r],[.82,r*.963,r*.963],[1,r*.878,r*.878],[1.044,r*.451,r*.451]],12);
      oval(color,0,0,0,r,.187,r);
    });
    const lower=kit(p,({cloth,oval})=>{
      const r=kind===0?.039:.061;
      cloth(color,[[-.022,r*.61,r*.61],[0,r,r],[.64,r*.866,r*.866],[.946,r*.79,r*.79],[.997,r*.79,r*.79]],12);
      oval(color,0,0,0,r,.182,r);
      if(kind)cloth(cream,[[.871,r*.83,r*.83],[.959,r*.82,r*.82]],12);
      if(!kind)cloth(champagne,[[.73,r*.89,r*.89],[.784,r*.91,r*.91]],12);
    });
    const glove=kit(p,({oval,dot})=>{
      oval(skin,0,0,0,.048,.058,.041);
      dot(skin,.028,-.022,.004,.028,.034,.032);
      if(!kind)dot(champagne,-.024,.019,.031,.01,.01,.007);
    });
    function align(mesh,p1,p2) {
      v.set(p2[0]-p1[0],p2[1]-p1[1],p2[2]-p1[2]);
      mesh.position.fromArray(p1);mesh.scale.y=v.length();
      mesh.quaternion.setFromUnitVectors(up,v.normalize());
    }
    return (a,b,e)=>{
      align(upper,a,b);align(lower,b,e);
      glove.position.fromArray(e);glove.quaternion.copy(lower.quaternion);
    };
  }
  const bL=arm(couple,skin), bR=arm(couple,skin), gL=arm(couple,navy,1), gR=arm(couple,navy,1);
  const bouquet=kit(couple,d=>{
    const {oval,line,arc}=d;
    for(let k=0;k<18;k++) {
      const a=k*2.3999,r=.131*sqrt(k/18),x=sin(a)*r,z=cos(a)*r;
      const y=.231-.57*r+.018*rnd();
      line('#718356',[0,-.095,.003],[x,y,z],.007);
      if(k>10)oval('#578063',x*1.19,y-.058,z*1.18,.032,.077,.02,.72*cos(a),a,-.52*sin(a));
      flower(d,x,y,z,.031+rnd()*.021,pick(petalSet),6);
    }
    line('#e7d4aa',[0,-.063,0],[0,.073,0],.042);
    for(const t of half){
      oval(rose,t*.053,.065,.035,.058,.025,.02,0,0,.396*t);
      arc('#e36a78',.012,[[0,.063,.056],[t*.064,-.039,.063],[t*.067,-.141,.038],[t*.106,-.203,.073]]);
    }
  });
  function heart(parent,color,size){
    const d=new T.Shape();
    d.moveTo(0,-.112);
    d.bezierCurveTo(-.025,-.086,-.134,-.025,-.134,.036);
    d.bezierCurveTo(-.134,.11,-.051,.133,0,.065);
    d.bezierCurveTo(.051,.133,.134,.11,.134,.036);
    d.bezierCurveTo(.134,-.025,.025,-.086,0,-.112);
    const geom=new T.ExtrudeGeometry(d,{depth:.019,bevelEnabled:true,bevelSize:.011,bevelThickness:.012,bevelSegments:4,curveSegments:8});
    return kit(parent,({put,dot})=>{
      put(geom,color,0,0,0,size,size,size);
      dot('#ffd6cd',-.088*size,.06*size,.034*size,.018*size,.009*size,.005*size,0,0,.88);
    });
  }
  if(checkpoint)await checkpoint(.93);
  const keepsake=heart(couple,'#de3357',1);
  const spark1=heart(couple,'#f57283',.316),spark2=heart(couple,'#f7a77d',.205);
  const changes=[];
  // Guests stand at the shoulders of the photographer, outside the three
  // framing cones. Their sight lines converge on the wedding couple.
  function guest(x,z,angle,y,girl,photographer=false) {
    const p=group(cast,x,y,z);
    p.rotation.y=angle;
    const coat=photographer?'#556d63':girl?'#d4a8bb':'#bfa283';
    const h=head(p,girl,girl?1.187:1.257,photographer?'#e8b28d':'#ffcaab',girl?'#72462f':'#392d2b',false);
    if(girl)dress(p,coat,false);else suit(p,coat,'#fcf2da',false);
    const l=arm(p,girl?skin:coat,girl?0:1),r=arm(p,girl?skin:coat,girl?0:1);
    if(photographer) {
      kit(p,d=>{
        const {box,oval,line,arc}=d;
        // A compact camera with interference-tinted lens rings and neck strap.
        box('#171d28',0,1.225,.309,.303,.195,.129);
        box('#414551',0,1.318,.32,.286,.041,.151);
        box('#1b2331',-.046,1.355,.326,.127,.059,.096);
        box('#f5f5ec',-.043,1.362,.381,.087,.04,.021);
        box('#343943',.13,1.22,.319,.078,.189,.181);
        for (const [z1,z2,rad,col] of [[.363,.421,.091,'#1b2029'],[.421,.49,.079,'#373e48'],[.49,.536,.083,'#181b24'],
          [.536,.546,.081,'#b07c40'],[.546,.562,.077,'#19212e'],[.562,.567,.061,'#243f5c']])
          line(col,[-.031,1.219,z1],[-.031,1.219,z2],rad);
        oval('#74a5b9',-.053,1.242,.568,.022,.012,.004);
        arc('#3e3128',.018,[[-.137,1.241,.315],[-.193,.883,.148],[.048,.749,.132],[.18,.958,.14],[.136,1.27,.31]]);
        box('#815432',-.171,.536,-.107,.199,.161,.111,.01,-.4,.13);
        box('#9d744f',-.171,.571,-.148,.217,.099,.05,.01,-.4,.13);
        arc('#845b3e',.025,[[-.178,.539,-.147],[.152,.973,-.081],[.16,.939,.08],[-.175,.539,.087]]);
      });
      l([-.174,.904,0],[-.204,.983,.246],[-.119,1.178,.406]);
      r([.174,.904,0],[.233,1.009,.187],[.173,1.221,.306]);
    } else if (girl){
      kit(p,({box,dot})=>{
        box('#7d535c',-.085,1.076,.348,.117,.205,.026,-.082,0,.075);
        box('#deb69a',-.085,1.076,.355,.11,.198,.023,-.082,0,.075);
        for(const x of [-.115,-.084])dot('#483e40',x,1.148,.37,.012,.012,.009);
      });
      l([-.167,.883,0],[-.214,.772,.182],[-.148,1.021,.308]);
      r([.167,.883,0],[.154,.767,.188],[-.027,1.017,.308]);
    } else {
      l([-.18,.91,0],[-.256,.736,.098],[-.034,.856,.319]);
      r([.18,.91,0],[.225,.748,.113],[.051,.883,.319]);
    }
    p.scale.setScalar(photographer?.984:girl?.966:.95);
    changes.push((t)=>{
      h.pivot.rotation.z=.033*sin(t*1.52+z)+(girl?.074:0);
      h.pivot.rotation.y=.04*sin(t*.913+x);
      if(!photographer)h.eyes.scale.y=1-.932*pow(Math.max(0,cos(1.933*t+x)),111);
    });
    wall.block(x,z,.48,.478);
  }
  guest(.423,5.622,-PI+.606,.026,false,true);
  guest(-6.338,4.371,2.391,.221,true);
  guest(2.285,4.353,-2.164,.221,false);
  wall.block(-3.022,.718,1.315,.742);
  // Feathered contact shadows keep the figures seated on the pebble bed
  // even when the global shadow cascade is in the low-power preset.
  const dim=36, shadeTexels=new Uint8Array(dim*dim*4);
  for(let j=0;j<dim;j++)for(let i=0;i<dim;i++) {
    const d2=((i+.5)*2/dim-1)**2+((j+.5)*2/dim-1)**2;
    shadeTexels.set([255,255,255,Math.floor(152*pow(Math.max(0,1-d2),1.53))],4*(j*dim+i));
  }
  const shadeMap=new T.DataTexture(shadeTexels,dim,dim,T.RGBAFormat);
  shadeMap.needsUpdate=true;shadeMap.magFilter=T.LinearFilter;
  const shadeMat=new T.MeshBasicMaterial({color:0x362735,map:shadeMap,transparent:true,opacity:.82,depthWrite:false});
  const shadow=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-A),shadeMat,6);
  const shadows=[[-3.353,.126+lift,.691,1.142,.941],[-2.712,.123+lift,.732,.781,.554],[-3.047,.119+lift,.54,1.822,.921],
    [.423,.039,5.622,.801,.588],[-6.338,.228,4.371,.844,.716],[2.285,.228,4.353,.804,.71]];
  shadows.forEach(([x,y,z,w,d],i)=>{
    scratch.position.set(x,y,z); scratch.rotation.set(0,0,0);scratch.scale.set(w,1,d);scratch.updateMatrix();shadow.setMatrixAt(i,scratch.matrix);
  });
  cast.add(shadow);
  const petals=new T.InstancedMesh(new T.SphereGeometry(1,6,4),new T.MeshLambertMaterial(),44);
  const falling=Array.from({length:44},(_,i)=>{
    petals.setColorAt(i,pc.set(pick(['#f89190','#f9c9b1','#ffd7d8','#fdede7','#f8d1cd'])));
    return [rnd()*6-6,rnd()*5,rnd()*1.817+.072,rnd()*TAU,rnd()*.01+.0118];
  });
  petals.frustumCulled=false;cast.add(petals);
  // The photographer leaves the wall to the visitors during a posed portrait.
  // The change is local to this view and never moves the permanent actors.
  let studio='',current=0,elapsed=0,heartLift=0;
  const shoulder=(p,t,h)=>[p.position.x+.165*t*cos(p.rotation.y),h,p.position.z-.165*t*sin(p.rotation.y)];
  function poseAt(t){
    const tilt=sin(t*1.163), sway=sin(t*2.022), pulse=.5+.5*sin(t*2.328);
    const side=current===2,h=heartLift,offset=side?.296:mix(.36,.315,h);
    bride.position.set(-offset,0,.011);groom.position.set(offset,0,-.023);
    bride.rotation.y=(side?.65:mix(.145,.125,h))+.012*tilt;
    groom.rotation.y=-(side?.68:mix(.167,.114,h))+.015*tilt;
    hBride.pivot.rotation.set(side?-.113:.024*tilt,(side?.388:-.077)+.031*tilt,side?-.116:-.104+.019*sway);
    hGroom.pivot.rotation.set(side?.112:.019*sway,(side?-.367:.076)+.025*sway,side?.094:.086+.018*tilt);
    hBride.pivot.position.y=1.186+.005*sin(2.164*t);
    hGroom.pivot.position.y=1.262+.005*sin(1.903*t);
    hBride.eyes.scale.y=1-.938*pow(Math.max(0,cos(1.71*t+2.638)),129);
    hGroom.eyes.scale.y=1-.945*pow(Math.max(0,cos(1.92*t+1.716)),132);
    veil.rotation.z=.017*sway;veil.rotation.x=.018*tilt;
    veil.position.x=.024*tilt;veil.position.y=1.413+.006*sway;
    const b0=shoulder(bride,-1,.868),b1=shoulder(bride,1,.868);
    const g0=shoulder(groom,-1,.913),g1=shoulder(groom,1,.913);
    keepsake.visible=h>.035;
    spark1.visible=spark2.visible=side||h>.6;
    spark1.scale.setScalar(side?1:smooth((h-.6)/.4));
    spark2.scale.setScalar(side?1:smooth((h-.75)/.25));
    if(h>0){
      keepsake.position.set(0,mix(.636,.955+.018*pulse,h),mix(.155,.338,h));
      keepsake.rotation.set(.02,.04*tilt,.026*sway);
      keepsake.scale.setScalar((1+.062*pulse)*smooth((h-.035)/.81));
      const h0=.614+.013*tilt,h1=.91+.016*pulse;
      bR(b1,[mix(-.111,-.172,h),mix(.717,.778,h),mix(.096,.174,h)],
        [mix(-.026,-.097,h),mix(h0,h1,h),mix(.159,.366,h)]);
      gL(g0,[mix(.078,.151,h),mix(.733,.782,h),mix(.079,.16,h)],
        [mix(.032,.096,h),mix(h0+.001,h1,h),mix(.163,.367,h)]);
    } else if(side) {
      bR(b1,[-.139,.645,.067],[-.035,.757,.146]);
      gL(g0,[.149,.633,.059],[.031,.754,.153]);
    } else {
      bR(b1,[-.111,.717,.096],[-.026,.614+.013*tilt,.159]);
      gL(g0,[.078,.733,.079],[.032,.615+.013*tilt,.163]);
    }
    if(side) {
      bL(b0,[-.327,.661,.258],[-.158,.749,.292]);
      gR(g1,[.341,.685,.202],[.161,.791,.264]);
      bouquet.position.set(-.012,.755+.006*sway,.174);
      bouquet.rotation.set(.236,.047*tilt,-.075+.034*sway);
    } else {
      const bx=mix(-.489,-.552,h),by=mix(.798,.635,h)+.013*sway;
      bL(b0,[-.599,.688,.155],[bx,by,.324]);
      bouquet.position.set(bx,by,.334);bouquet.rotation.set(.32,.058*tilt,.332+.096*sway);
      gR(g1,[.57,.714,.093],[.49,.573,.152]);
    }
    spark1.position.set(side?.047:-.035,1.635+.033*tilt,.052);
    spark2.position.set(side?-.057:.073,1.697+.032*sway,.067);
    spark1.rotation.z=-.186+.09*sway;spark2.rotation.z=.316+.078*tilt;
    for(const change of changes)change(t);
    falling.forEach(([x,y,z,phase,r],i)=>{
      const rot=phase+t*.822;
      const h=3.76-((y+t*(.231+.078*Math.abs(cos(phase))))%3.72);
      const xx=x+.173*tilt+.314*sin(rot);
      // Keep the foreground petals away from the subjects' eyes.
      const k=T.MathUtils.smoothstep(Math.abs(xx+3),.848,1.238);
      scratch.position.set(xx,h+lift,.163+k*(z-.163)+.045*cos(rot));
      scratch.rotation.set(1.6*rot,rot,.632*rot);
      scratch.scale.set(r,r*.374,r*1.47);scratch.updateMatrix();petals.setMatrixAt(i,scratch.matrix);
    });
    petals.instanceMatrix.needsUpdate=true;
  }
  poseAt(0);
  B.tick((t,dt,ctx)=>{
    const d2=Math.min((ctx.x-X)**2+(ctx.z-Z)**2,(ctx.camera.position.x-X)**2+(ctx.camera.position.z-Z)**2);
    backdrop.visible=!ctx.indoor && d2<360**2;
    inlays.visible=backdrop.visible&&d2<145**2;
    flag(t,backdrop.visible&&d2<258**2);
    cast.visible=!ctx.indoor && d2<118**2 && (!studio||studio==='wed');
    if(!backdrop.visible)return;
    if(d2<77**2&&ctx.season!==3)leafProjection();
    pebbles.visible=d2<52**2;
    boughs.visible=d2<42**2&&ctx.season!==3;
    const graduation=studio==='love'||studio==='grad'||studio==='fun';
    // The school flyover shows the full warm-season bed. The welcome
    // photos also document the uncovered pebble slope used for portraits.
    bloom.visible=d2<111**2&&studio!=='class'&&studio!=='stone'&&(ctx.season===2||graduation||ctx.season===1&&!studio);
    flowers.visible=bloom.visible&&d2<27**2;
    detail.visible=bloom.visible&&d2<13.1**2;
    pebbles.geometry=d2<(quality?23:13)**2?roundedStones:simpleStones;
    softbox.value=.155+.595*(ctx.night||0);
    if(cast.visible){elapsed=t;poseAt(t)}
  });
  const spot=world(-4.52,0,6.58);
  const shots=[
    [[-3,1.15,4.85],[-3,1.052,.23],36],
    [[-3.21,1.04,4.45],[-3,.999,.442],35.6],
    [[-2.515,1.202,4.39],[-3.05,.994,.5],35.2],
  ];
  const elevated=([x,y,z])=>world(x,y+lift,z);
  function portrait([eye,look,fov]){
    const axis=new V(...look).sub(new V(...eye)).normalize();
    const right=new V().crossVectors(axis,new V(0,1,0)).normalize();
    // Keep the two sweeping strokes in frame on portrait screens. The
    // oblique bouquet shot sees a slightly wider angle at the near edge.
    let fit=0;
    for(const x of [-5.047,-1.051])for(const y of [.468,2.044]){
      const d=new V(x-eye[0],y-eye[1],.073-eye[2]);
      fit=Math.max(fit,Math.abs(d.dot(right))/d.dot(axis));
    }
    return {eye:elevated(eye),look:elevated(look),
      get fov(){
        const required=2*Math.atan(fit*1.132/Math.max(.32,camera.aspect))*180/PI;
        return Math.max(fov,required);
      }};
  }
  return {x:spot[0],z:spot[2],views:shots.map(portrait),
    studio(value=''){studio=value},
    stagePoint(offset,depth,height=0){return world(offset,height,depth)},
    pose(i,lift=1){current=((i|0)%3+3)%3;heartLift=current===1?sat(lift):0;poseAt(elapsed)}};
}
