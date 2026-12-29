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
    const white='#e2e2de',warm='#cbc9c0',seam='#b9b8b2',blue='#2b638e',steel='#466681';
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
    u.box(0,h/2-.089,0,span,h+.182,depth,'#dbd9d4',0,'white');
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
    const width=25.864,post=.512,depthOfPost=.62;
    curtain(side,0,-3.211,.296,width,6.233,14,2);
    // The curtain wall and its ribs project past the mapped shell.
    // At the west end the ground drops below the original column feet.
    const lower=Math.min(-6.545,...rectAt(0,.065,width,.89).map(p=>side.g(...p)))-.15;
    side.box(0,(lower-6.32)/2,.065,width,-6.32-lower,.89,'#979995',0,'granite');
    side.block(0,.065,width,.89);
    for(let i=-3;i<=3;i++){
      const x=i*4.223;
      const h=Math.max(6.56,.165-side.g(x,.578));
      side.box(x,.015-h/2,.578,post,h,depthOfPost,white);
      side.block(x,.578,post,depthOfPost);
    }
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
  bronze.customProgramCacheKey=()=> 'dut-relief-bronze-2';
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
      // The lower lip of the rounded strokes mirrors the pale stone bed.
      // Keep the middle dark against the silver wall at the car's eye level.
      float y=reflected.y+.039*g.x;
      float sky=smoothstep(.12,.46,y);
      float bed=smoothstep(.096,.411,-y)*(1.-smoothstep(.574,.97,-y));
      float pale=pow(max(dot(reflected,normalize(vec3(.17,.69,.68))),.0),15.);
      float shoulder=1.-smoothstep(.025,.05,reliefPoint.z);
      float grazing=1.-max(dot(eyeDir,normal),.0);
      vec3 reflection=mix(vec3(.013,.008,.007),vec3(.132,.096,.071),sky);
      reflection+=vec3(.293,.254,.235)*bed+vec3(.202,.151,.101)*pale;
      outgoingLight+=reflection*(.942-.714*reliefNight)*(.87+.84*grazing*grazing);
      outgoingLight*=1.+.154*g.y-.391*shoulder;
      outgoingLight*=1.-.377*reliefNight;
      outgoingLight+=reliefNight*vec3(.064,.031,.012)*(1.-sky)*(.55+grazing+.68*bed);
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
    // Rings in ascending order, [height, half width, depth, z offset, pleat, x offset].
    function cloth(color,rings,n=24,folds=0,range=PI) {
      const grid=rings.map(([y,rx,rz,z=0,pleat=0,x=0])=>Array.from({length:n},(_,i)=>{
        const a=range===PI?TAU*i/n:PI-range+2*range*i/(n-1);
        const k=1+pleat*(cos(folds*a)+.2*sin((folds+3)*a));
        return [x+sin(a)*rx*k,y+pleat*.042*cos(folds*a),z+cos(a)*rz*k];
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
  wall.box(0,.145,-.403,20.246,.49,.543,'#494b4c',0,'granite');
  wall.box(0,.342,-.101,20.253,.136,.066,'#56585a',0,'granite');
  wall.box(0,.406,-.065,20.381,.053,.121,'#585147',0,'metal');
  wall.box(0,.421,-.018,20.391,.033,.042,'#ffdd9d',0,'lit');
  wall.box(0,.45,-.327,20.433,.035,.715,'#c5c5c0',0,'white');
  // The camera moves 11 metres back for class portraits. Keep the
  // structural backing clear of the fine receiver even at grazing angles.
  wall.box(0,1.204,-.403,20.389,1.526,.537,'#a39f97');
  for(const side of half)wall.box(10.199*side,1.216,-.065,.028,1.531,.145,'#cdd0d1');
  for(let j=0;j<14;j++){
    const x=(j-6.5)*20.4/14;
    wall.box(x,.117,-.139,20.4/14-.008,.337,.072,j%2?'#696b6c':'#66676a',0,'granite');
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
  const bevel=[[1,.002],[1,.032],[.914,.043],[.619,.051],[-.188,.054],[-.752,.048],[-.955,.042],[-1,.002]];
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
      patch('#623d2d',rows)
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
  const slabMat=new T.MeshLambertMaterial({color:'#d4d6d9'});
  slabMat.customProgramCacheKey=()=> 'dut-south-granite-4';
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
      float dust=exp(-p.y*6.3)*(.136+.136*agate.x+.142*sweep);
      float trace=exp(-max(.0,p.y+.023*fine.r)*33.)*(.348+.419*agate.g+.547*sweep);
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
                     -.213*seam+.051*highlight-.262*runoff-dust;
      outgoingLight*=1.-vec3(.835,.921,1.)*trace;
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
  function riverStone(near,n=8){
    const verts=[0,near?1:.827,0],norm=[0,1,0],tint=[1.025,1.02,1.017],faces=[];
    const rings=near?2:1;
    for(let j=0;j<rings;j++)for(let k=0;k<n;k++){
      // Stagger the rings for a rounder profile at the same triangle count.
      const crown=near&&!j,a=(k+(crown?.5:0))*TAU/n;
      const r=(crown?.774:1)*(.994+.044*sin(3*a+.6)+.018*cos(5*a+.2));
      const y=crown?.709+.061*cos(2*a+.331):(near?-.521:-.131)+.069*cos(3*a+.129);
      // A single fan interpolates all the way from the centre. Give its
      // rim the mean reflectance of the shoulder and edge at full detail.
      const shade=(crown?.859:near?.157:.59)+.037*sin(4*a-.167);
      const radial=crown?.633:near?.992:.879;
      verts.push(cos(a)*r+.074*y,y,-sin(a)*r);
      norm.push(cos(a)*radial,crown?.774:near?.131:.477,-sin(a)*radial);
      tint.push(shade,shade,shade*.987);
      const u=1+j*n+k,v=1+j*n+(k+1)%n;
      if(!j)faces.push(0,u,v);
      else faces.push(u-n,u,v,v,v-n,u-n)
    }
    const stone=new T.BufferGeometry();
    for(const [k,data] of [['position',verts],['normal',norm],['color',tint]])stone.setAttribute(k,new T.Float32BufferAttribute(data,3));
    stone.setIndex(faces);return stone
  }
  const roundedStones=riverStone(true),simpleStones=riverStone(false),distantStones=riverStone(false,5);
  const riverMat=new T.MeshLambertMaterial({vertexColors:true});
  riverMat.customProgramCacheKey=()=> 'dut-washed-pebble-2';
  riverMat.onBeforeCompile=shader=>{
    shader.uniforms.washGrain=uniforms.uGrain;
    shader.uniforms.bankNight=uniforms.uNight;
    shader.uniforms.bankSeason=uniforms.uSeason;
    shader.vertexShader='varying vec3 bankPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nbankPoint=(instanceMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader='varying vec3 bankPoint; uniform sampler2D washGrain; uniform float bankNight; uniform float bankSeason;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 p=bankPoint.xz+bankPoint.yy*vec2(.49,-.51);
      vec2 dots=texture2D(washGrain,p*.469).rg-.5;
      float vein=texture2D(washGrain,p*vec2(.103,.079)).b-.5;
      float eave=exp(-max(.0,bankPoint.z)*5.1);
      outgoingLight*=1.+.117*dots.x+.076*dots.y+.118*vein-.389*eave;
      // Windblown patches collect in shallow pockets. The warm shoulder
      // around the couple stays clear where the photo party is standing.
      if(bankSeason>2.5){
        vec2 gap=bankPoint.xz-vec2(-3.023,.704);
        float clear=smoothstep(.48,1.7,length(gap*vec2(.7,1.3)));
        float drift=texture2D(washGrain,p*vec2(.012,.018)).r;
        float settle=smoothstep(.29,.66,drift+.26*vein+.14*dots.x+.12*normal.y);
        vec3 snow=vec3(.596,.675,.803)*(.79+.17*normal.y+.036*dots.y);
        vec3 blue=vec3(.91,.967,1.04);
        outgoingLight=mix(outgoingLight*blue,snow*(1.-.5*bankNight),settle*clear*.65);
        outgoingLight*=1.-.25*exp(-3.*gap.y*gap.y-1.4*gap.x*gap.x);
      }
      // Warm spill from the lights set into the base of the wall.
      float dx=(fract(bankPoint.x*(14./20.4))-.5)*(20.4/14.);
      float dz=bankPoint.z-.12;
      outgoingLight+=diffuseColor.rgb*vec3(.106,.059,.018)*bankNight*exp(-2.9*dx*dx-1.69*dz*dz);
      #include <opaque_fragment>
    `);
  };
  const rows=25,columns=137,maxChips=1536;
  const pebbles=new T.InstancedMesh(roundedStones,riverMat,rows*columns+maxChips);
  const pc=new T.Color(),scratch=new T.Object3D();
  let stoneCount=0,chips=0;
  // Close daylight photographs show a bed of washed ivory stones, with
  // occasional grey or shell-pink faces. Keep the original seed and count.
  const gravel=randomSeed(31131),colorsOfStone=['#e1dcd5','#ddd6cc','#ece7e0','#dfd8cc','#c9c6bc','#ddd7d1',
    '#e8dece','#bebcb9','#dbcec7','#e7e2d7','#efe5e1','#ece1d3','#d3cbc1','#cac5bf','#d9d6d2','#e3d8d2'];
  function pebble(x,z,h,roll,yaw,tilt,w,t,d,base){
    // Small irregular shelves break the regular nursery grid.
    const fade=Math.min(1,Math.max(0,(z-1.04)*2.8),Math.max(0,(apron-z)*4));
    x+=.073*sin(4.14*z+.52*x)*fade;
    z+=.079*sin(3.371*x+.67*z)*fade;
    scratch.position.set(x,bank(z)-lift+h+.009*fade*sin(x*7.55+z*5.52),z);
    scratch.rotation.set(roll+(z>crest?.197:0),yaw,tilt,'XZY');
    scratch.scale.set(w,t,d);
    scratch.updateMatrix();
    pebbles.setMatrixAt(stoneCount,scratch.matrix);
    pebbles.setColorAt(stoneCount++,pc.set(base))
  }
  if(checkpoint)await checkpoint(.3);
  for(let j=0;j<rows;j++)for(let i=0;i<columns;i++) {
    const z=.087+j*.1476+(rnd()-.5)*(j&&j!==rows-1?.105:.039);
    const x=(i-68)*.1487+(j%2-.5)*.06+(rnd()-.5)*.109;
    pebble(x,z,.024+rnd()*.014,(rnd()-.5)*.386,rnd()*TAU,(rnd()-.5)*.341,
      .083+rnd()*.042,.03+rnd()*.022,.064+rnd()*.036,pick(colorsOfStone));
    // Smaller stones fill the irregular pockets between the larger ones.
    if(j<rows-1&&i<columns-1&&gravel()<.425&&chips<maxChips){
      pebble(x+.079,z+.081,.031+gravel()*.012,gravel()*.42-.21,gravel()*TAU,gravel()*.42-.21,
        .046+gravel()*.034,.027+gravel()*.018,.041+gravel()*.024,gravel()<.5?'#ddd4c8':'#c4bfb8');
      chips++;
    }
  }
  pebbles.count=stoneCount;pebbles.receiveShadow=true;backdrop.add(pebbles);
  const width=10.262;
  // At street distance the individual stones settle into a bed of the
  // same mean colour. A dark backing flashed across the whole entrance.
  const bedTone='#cfc8bd';
  plaza.box(0,lift*.5,crest*.5,width*2,lift+.038,crest,bedTone,0,'white');
  plaza.step(0,crest*.5,width*2,crest,lift+.079);
  plaza.face([[-width,lift+.019,crest],[-width,ledge+.016,apron],
    [width,ledge+.016,apron],[width,lift+.019,crest]],bedTone,'white');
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
    // The transverse joint is visible from the photo spot. A darker
    // lower course closes the gap between the two pale granite slabs.
    plaza.box(x,.027,apron+frontStep/2,d-.004,.262,frontStep,'#a09d93',0,'granite');
    for(const k of half){
      plaza.box(x,.179,apron+frontStep*(.5+.25*k),d-.008,.058,frontStep*.5-.007,
        (j+k)%3===0?'#c9bfb3':'#d0c7bc',0,'granite');
    }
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
    // From the pedestrian apron the mast tops and the flag clear the
    // orchard, as seen looking across the stone from Lingshui Road.
    const flagZ=-37.46,q=plaza.frame(3.122,flagZ,0,plaza.g(3.122,flagZ)),h=17.42;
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
      q.cyl(x,u/2,0,.059,.116,u,'#bcc4c5',11,'metal');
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
  // The approach from across the road resolves the scarlet and copper
  // of the whole bed but the tiny petals no longer cover individual
  // pixels. Fold their colour into six shoulders at that distance.
  function distantBloom(){
    const p=[0,1,0,0,-.938,0],n=[0,1,0,0,-1,0],idx=[];
    const tint=[1.54,.46,.67,.063,.69,.23];
    for(let i=0;i<6;i++){
      const a=i*PI/3,x=cos(a),z=-sin(a),u=2+i,v=2+(i+1)%6;
      p.push(x*1.067,.015+.121*(i%2),z*1.067);
      n.push(.94*x,.342,.94*z);
      tint.push(.841+.113*(i%2),.52,.42);
      idx.push(0,u,v,1,v,u);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
    g.setAttribute('color',new T.Float32BufferAttribute(tint,3));
    g.setIndex(idx);
    return g;
  }
  const farCrown=distantBloom();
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
    // Break up the lines between nursery trays without intruding into
    // the clear portrait strip or moving the bulbs in the granite step.
    const free=Math.min(1,Math.max(0,(center-margin)*5));
    const u=x+free*(.056*sin(j*2.81)+.021*sin(.756*k+2.78*j));
    scratch.position.set(u,y+.013*cos(2.37*x+5.39*z),z+free*.033*sin(2.347*k+1.77*j));
    scratch.rotation.set(.204*bud(),flowerRng()*PI,(bud()-.5)*.312);
    scratch.scale.set(radius,rh,.132+.045*bud());scratch.updateMatrix();
    bloom.setMatrixAt(buds,scratch.matrix);
    const pink=j<3,tint=pink?['#a05268','#8b544e','#995260']:['#9b4227','#a85231','#a63823','#874025'];
    const warmth=.824+.148*sin(.773*x+1.117*z)+.101*cos(3.32*x-2.21*z);
    bloom.setColorAt(buds,pc.set(tint[Math.floor(bud()*tint.length)]).multiplyScalar(warmth));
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
      const u=x+rnd()*1.82-.91,top=lift+2.457+rnd()*.326+.79*peak,base=1.847;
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
  leafShape.setAttribute('position',new T.Float32BufferAttribute([.123,1,-.241,-.471,.19,.05,-.391,-.42,.043,
    0,-1,0,.416,-.489,-.023,.512,.17,-.122,0,.066,.209],3));
  leafShape.setAttribute('color',new T.Float32BufferAttribute([1.17,1.23,1.05,.96,1,.97,.712,.796,.709,
    .544,.599,.581,.827,.855,.84,1.03,1.08,1.059,1.202,1.273,1.14],3));
  leafShape.setIndex([0,1,6,1,2,6,2,3,6,3,4,6,4,5,6,5,0,6]);leafShape.computeVertexNormals();
  // Short sprays follow curved twigs instead of a uniform layer over
  // spherical bushes. The lowest tips can break the ledge silhouette at
  // the ends. Keep the copper letters and both portrait sightlines clear.
  const leafMat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
  leafMat.customProgramCacheKey=()=> 'dut-wall-sprays-2';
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
  // The graduation photo shows a dark line of forks under small, shiny
  // pointed leaves. Split each stem three ways above the granite and
  // stagger the leaves around its twigs. Keep 320 beams and 4,000 leaves.
  const leafBase=new V(),shades=['#315c43','#47673c','#396541','#547848','#234c36','#667f47','#447243'];
  const stems=[];
  let blade=0;
  function spray(from,to,count,angle){
    const tilt=atan2(to[0]-from[0],to[1]-from[1]);
    for(let i=0;i<count;i++){
      const u=.083+.913*(i+.842*rnd())/count,t=angle+i*2.39996;
      const lean=(rnd()-.5)*.586,turn=(rnd()-.5)*.704;
      scratch.rotation.set(-.188+.828*cos(t)+rnd()*.462+lean,t+.627*rnd()+turn,
        -.671*tilt+sin(t)*(.692+.941*rnd()),'ZXY');
      const scale=(.044+.052*rnd())*(1.12-.253*u);
      leafBase.set(0,scale,0).applyQuaternion(scratch.quaternion);
      scratch.position.set(mix(from[0],to[0],u),mix(from[1],to[1],u),mix(from[2],to[2],u)).add(leafBase);
      scratch.scale.set(scale,scale,scale);scratch.updateMatrix();boughs.setMatrixAt(blade,scratch.matrix);
      if(scratch.position.z>0){
        const m=scratch.matrix.elements;
        twigs.push(m[12],m[13],m[14],m[4],m[5],m[6],m[0]*.486,m[1]*.486,m[2]*.486);
      }
      boughs.setColorAt(blade++,pc.set(pick(shades)).multiplyScalar(.673+.608*u+.206*cos(t)));
    }
  }
  for(let j=0;j<80;j++){
    const x=(j+shoot()*1.729-40.364)*.259;
    const y=2.129+.813*shoot()+.169*sin(2.52*x),angle=TAU*shoot();
    const root=[x-.188*cos(angle),.993,-1.341],fork=[x+.348*sin(angle),y,-.526-shoot()*.213];
    stems.push([root,fork,.015,'#665e4a']);
    const over=.051+.911*exp(-.229*(x+9.17)**2)+.681*exp(-.831*(x-1.29)**2)+.412*exp(-.69*(x-8.92)**2);
    for(let k=0;k<3;k++){
      const a=angle+TAU*k/3,dx=sin(a)*(.342+.454*shoot()),rise=.167+.521*shoot();
      const z=-.295+.264*cos(a)+over*(.733+.505*shoot());
      const tip=[fork[0]+dx,y+rise,z];
      stems.push([fork,tip,.006,k===1?'#796d55':'#585341']);
      spray(fork,tip,k===1?16:17,a);
    }
  }
  boughs.receiveShadow=true;backdrop.add(boughs);
  // Keep each stem and its leaves in the same seasonal and distance pass.
  // A single tapered three-sided mesh replaces the separate rigid rods.
  const twigsMesh=kit(backdrop,({patch})=>{
    for(const [a,b,r,color] of stems){
      const v=new V().fromArray(b).sub(new V().fromArray(a)).normalize();
      const u=new V(0,0,1).cross(v).normalize(),w=v.clone().cross(u);
      const ring=(p,k)=>[0,1,2].map(j=>{
        const ang=j*TAU/3;
        return new V().fromArray(p).addScaledVector(u,r*k*cos(ang)).addScaledVector(w,r*k*sin(ang)).toArray();
      });
      patch(color,[ring(a,1),ring(b,.44)],true);
    }
  },new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  // Build interlocking yew cushions with a low snow lip, rather than tall
  // triangular slabs. Keep the cap entirely behind the copper lettering.
  const rime=randomSeed(67481);
  for(let i=0;i<82;i++){
    const x=(i-40.5)*.241;
    const y=lift+2.214+.104*sin(x*2)+.065*cos(x*3)+.103*rime();
    const z=-.736-.251*rime(),rx=.357+.157*rime(),ry=.293+.143*rime(),rz=.302+.16*rime();
    const shade=['#284943','#3d6057','#2f554c','#457263'][Math.floor(rime()*4)];
    courtClump(plaza,x,y,z,rx,ry,rz,shade);
    for(const j of [-1,1])courtClump(plaza,x+j*.11,y+.126*rime(),z+.215,.139+rime()*.066,.137+rime()*.153,.191,shade);
  }
  const driftMesh=kit(backdrop,({patch})=>{
    const line=[];
    for(let i=0;i<=110;i++){
      const x=-10.195+i*.18536;
      const h=2.012+.008*sin(x*2.13)+.019*rime();
      line.push([x,h]);
    }
    patch('#f5f9ff',[[.022,-.029],[.013,-.005],[-.053,.012],[-.54,.009]].map(([z,d])=>line.map(([x,h])=>[x,h+d,z])));
  },new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  driftMesh.castShadow=false;
  // Characters and portrait poses are in the same local space as the sign.
  if(checkpoint)await checkpoint(.82);
  const skin='#ffd1b0',cheek='#f69187',cream='#fff7ee',silk='#fdfcfa',rose='#df536b';
  const champagne='#d6ae73',petal='#ffab9a',navy='#22283a',dark='#151827',black='#311f27';
  const moon='#ffefc2',glint='#ffffff',A=PI/2;
  const couple=group(cast,-3.023,.093+lift,.704);
  const petalSet=['#d73656','#fb765d','#ffe9c8','#fff4ee','#ca1642'];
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
        oval(cheek,t*.145,-.076,.158,.04,.014,.011,.293,t*.688,.072*t);
        if(detailed) {
          for(let i=0;i<3;i++) {
            const xx=t*(.134+i*.013);
            dot('#ea776d',xx,-.079,.178-i*.011,.0032,.009,.003,.21,t*.53,-.3);
          }
          arc(shade,.006,[[t*.061,.047,.217],[t*.092,.063,.201],[t*.123,.057,.177]],5);
        }
        if(girl)dot(champagne,t*.247,-.084,.018,.012,.013,.013);
      }
      dot(complexion,0,-.06,.214,.015,.016,.014);
      arc('#923e4a',.0058,[[-.037,-.098,.204],[0,-.109,.203],[.037,-.098,.204]],8);
      hair(d,girl,shade);
    });
    const eyes=group(p,0,-.031,0);
    kit(eyes,({oval,dot,arc})=>{
      for(const t of half) {
        const x=t*.091;
        // Keep every catchlight and lash on the eyelid pivot. The cool
        // upper iris gives way to a warm reflected crescent below.
        oval('#fff4ec',x,0,.202,.04,.037,.012,0,t*.37,0);
        oval(black,x,0,.205,.031,.039,.014,0,t*.37,0);
        dot(girl?'#9d5544':'#665065',x,-.011,.214,.023,.024,.006,0,t*.37,0);
        dot(black,x,.002,.217,.015,.023,.004,0,t*.37,0);
        arc(girl?'#fbb46f':'#d48e76',.003,[[x-.012,-.021,.222+t*.004],
          [x,-.026,.219],[x+.012,-.021,.222-t*.004]],6,4);
        dot(glint,x-.008,.013,.219+(t===1?.002:-.003),.009,.009,.006);
        dot(glint,x+.007,-.013,.22-(t===1?.002:-.003),.0044,.0044,.0037);
        arc(black,.0045,[[x-t*.028,.019,.219],[x,.036,.21],[x+t*.031,.022,.196]],7,5);
        if(girl)arc(black,.0048,[[x+t*.015,.031,.205],[x+t*.028,.028,.198],[x+t*.043,.039,.189]],5);
      }
    });
    return {pivot:p,eyes};
  }
  const bride=group(couple),groom=group(couple);
  // These are the same two actors in the arrival shot, the street and
  // the album. Feet stay planted at y=0. Move each joint, never scale the
  // assembled pair (the shared heart and bouquet have their own pivots).
  const brideHead=1.306,groomHead=1.386;
  const hBride=head(bride,true,brideHead),hGroom=head(groom,false,groomHead,'#fac7a2');
  hBride.pivot.scale.set(.873,.899,.877);
  hGroom.pivot.scale.set(.821,.855,.832);
  // Separate translucent tulle layers leave the train visible through the veil.
  const veil=group(bride,0,1.515,-.117);
  veil.scale.set(.966,1.081,.96);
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
        // Champagne thread meanders across the outside of the pleated hem.
        for(let i=-4;i<=4;i++){
          const a=i*.318;
          const edge=[-1,-.5,0,.5,1].map(k=>{
            const b=a+.159*k, y=.081+.033*k*k;
            const r=(.388-(y-.079)*.38)*(1+.041*cos(14*b));
            return [r*sin(b),y,-.039+.974*r*cos(b)];
          });
          arc('#d6b387',.0038,edge,7,4);
          dot('#daa365',...edge[2],.008,.011,.007);
        }
        flower(d,-.062,.647,.082,.038,cream);
        for(const t of half)oval(silk,t*.085,.633,-.127,.107,.061,.039,.1,.015,.304*t);
      }
    });
  }
  const gown=group(bride);
  gown.scale.y=1.158;
  dress(gown,silk,true);
  function guestSuit(p,color,shirt){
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
        const a='#a98779';
        patch(a,[[[t*.011,.62,.12],[t*.023,.62,.12]],[[t*.071,.842,.136],[t*.144,.897,.111]],[[t*.073,.97,.088],[t*.118,.938,.088]]]);
        patch(shirt,[[[t*.007,.937,.113],[t*.039,.877,.142]],[[t*.066,.995,.078],[t*.099,.906,.118]]]);
        oval(rose,.042*t,.914,.149,.049,.028,.018,0,0,.2*t);
      }
      dot(rose,0,.916,.164,.027,.026,.022);
      for(let i=0;i<3;i++) dot('#ba9566',-.011,.684-.079*i,.13,.009,.009,.007);
      box(shirt,.133,.788,.105,.064,.016,.018,0,.34,.089);
    });
  }
  // A higher trouser break and a shaped waist leave room between the
  // jacket hem and the knees. Offset the weight-bearing and forward leg.
  kit(groom,d=>{
    const {cloth,oval,patch,arc,dot,line}=d;
    const trousers='#282f44',lapel='#37415a',velvet='#752437',stitch='#46526a';
    for(const t of half){
      const forward=t<0,step=forward?.039:-.034,toe=t*.102;
      const leg=(y,w,r,z,spread,fold=0)=>[y,w,r,z,fold,spread*t];
      cloth(trousers,[
        leg(.091,.051,.057,step,.102),
        leg(.109,.066,.071,step,.102,.035),
        leg(.132,.064,.07,step+.005,.101,.027),
        leg(.171,.059,.067,step,.099),
        leg(.331,.063,.071,step*.78+.009,.093),
        leg(.386,.065,.073,step*.74+.019,.09,.018),
        leg(.439,.068,.072,step*.61+.015,.089),
        leg(.639,.081,.09,step*.12,.082),
        leg(.75,.082,.092,0,.079),
        leg(.794,.073,.084,0,.075)
      ],20,5);
      arc('#353c52',.0027,[[toe,.139,step+.073],[t*.093,.33,step*.78+.078],
        [t*.09,.386,step*.74+.091],[t*.082,.637,step*.12+.089]],8,4);
      // Low heel, separate sole and laced upper. The shoe angles follow
      // the splay of the ankle instead of sharing a single straight axis.
      const foot=(x,y,z)=>[toe+x+t*z*.137,y,step+z];
      const leather='#2e2731';
      oval('#211d27',...foot(0,.018,-.023),.071,.018,.068,0,t*.137,0);
      oval('#1c1822',...foot(0,.029,.048),.078,.023,.142,0,t*.137,0);
      oval(leather,...foot(0,.054,.046),.076,.036,.137,0,t*.137,0);
      oval(leather,...foot(0,.082,.004),.071,.058,.091,.31,t*.137,0);
      arc('#554655',.003,[foot(-.062,.065,.118),foot(0,.086,.12),foot(.062,.065,.118)],8,4);
      for(let i=0;i<3;i++){
        const y=.111-i*.007,z=.05+i*.014;
        line('#1a1520',foot(-.035,y,z),foot(.035,y,z),.004);
      }
    }
    // The neck passes behind a closed shirt collar even when he nods.
    oval('#fac7a2',0,1.193,.004,.076,.116,.072);
    cloth(navy,[[.628,.069,.061],[.631,.176,.115],[.657,.185,.125],[.717,.181,.132],
      [.829,.157,.121],[.974,.178,.134],[1.078,.208,.129],[1.118,.201,.111],
      [1.145,.139,.099],[1.157,.082,.081]],32);
    cloth(silk,[[1.107,.087,.087],[1.152,.092,.086],[1.179,.078,.079]],24);
    patch(silk,[[[-.002,.842,.125],[.002,.842,.125]],[[-.065,1.001,.14],[.065,1.001,.14]],
      [[-.088,1.106,.13],[.088,1.106,.13]],[[-.083,1.13,.121],[.083,1.13,.121]],
      [[-.074,1.154,.092],[.074,1.154,.092]]]);
    for(const t of half){
      // Roll, notch and peak of a satin lapel. Keep the outer corners
      // attached to the curved chest under oblique views.
      patch(lapel,[[[t*.003,.824,.126],[t*.012,.821,.126]],
        [[t*.048,.958,.141],[t*.158,1.059,.094]],
        [[t*.072,1.063,.139],[t*.114,1.075,.119]],
        [[t*.08,1.093,.133],[t*.156,1.101,.09]],
        [[t*.073,1.149,.093],[t*.103,1.137,.099]]]);
      arc(stitch,.0027,[[t*.012,.823,.128],[t*.09,.986,.124],[t*.157,1.058,.097]],8,4);
      patch('#fffdf8',[[[0,1.116,.128],[t*.063,1.059,.144]],
        [[t*.038,1.17,.084],[t*.095,1.129,.108]]]);
      // Pinch the centre of each wing into the velvet knot.
      patch(velvet,[[[t*.012,1.08,.157],[t*.073,1.061,.148],[t*.082,1.065,.14]],
        [[t*.013,1.094,.167],[t*.061,1.096,.166],[t*.083,1.095,.148]],
        [[t*.012,1.108,.157],[t*.076,1.129,.152],[t*.082,1.124,.142]]]);
      arc('#af4559',.003,[[t*.019,1.097,.167],[t*.049,1.105,.166],[t*.074,1.117,.156]],6,4);
      arc(lapel,.008,[[t*.088,.752,.117],[t*.134,.748,.092],[t*.153,.753,.069]],5,5);
    }
    dot('#972f41',0,1.093,.169,.022,.023,.017);
    for(const [y,z] of [[.812,.125],[.732,.136]]){
      dot('#171725',0,y,z,.011,.012,.007);
      dot('#dcb988',-.002,y+.002,z+.006,.006,.006,.003);
    }
    // Folded pocket square, two myrtle leaves and a miniature rose.
    patch(cream,[[[.102,.953,.119],[.166,.959,.067]],[[.116,.979,.112],[.15,.984,.086]]]);
    arc(lapel,.007,[[.094,.951,.121],[.134,.952,.099],[.163,.956,.069]],5,5);
    oval('#526347',.147,1.029,.108,.016,.037,.012,0,.44,-.53);
    oval('#75906b',.117,1.011,.128,.011,.024,.009,0,.32,.5);
    flower(d,.131,1.034,.131,.03,rose,7);
    flower(d,.141,1.039,.145,.014,'#fb8c88',5);
  });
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
    for(let k=0;k<8;k++) {
      const a=k*TAU/8,x=.141*sin(a),z=.141*cos(a);
      line('#466644',[0,.044,.002],[x,.191,z],.0035);
      dotPetals(d,x,.191,z);
    }
    function dotPetals(d,x,y,z){
      for(const [a,b,c] of [[-.008,-.008,0],[.009,.002,.005],[.002,.013,-.005]])
        d.dot('#fff6d7',x+a,y+b,z+c,.009,.009,.009);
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
    if(girl)dress(p,coat,false);else guestSuit(p,coat,'#fcf2da');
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
  const shoulder=(p,t,h,w)=>[p.position.x+w*t*cos(p.rotation.y),h,p.position.z-w*t*sin(p.rotation.y)];
  // Solve a two-link arm to the actual contact point. The pole controls
  // which way each elbow bends as the couple raises the heart together.
  const axis=new V(),joint=new V(),elbow=[];
  function reach(draw,from,to,pole,upper,forearm){
    axis.fromArray(to).sub(joint.fromArray(from));
    const distance=axis.length();
    axis.multiplyScalar(1/distance);
    joint.fromArray(pole).sub(v.fromArray(from));
    joint.addScaledVector(axis,-joint.dot(axis)).normalize();
    const along=(distance*distance+upper*upper-forearm*forearm)/(2*distance);
    joint.multiplyScalar(sqrt(Math.max(0,upper*upper-along*along))).addScaledVector(axis,along).add(v);
    draw(from,joint.toArray(elbow),to);
  }
  function poseAt(t){
    const tilt=sin(t*1.163), sway=sin(t*2.022), pulse=.5+.5*sin(t*2.328);
    const side=current===2,h=heartLift,offset=side?.296:mix(.36,.315,h);
    bride.position.set(-offset,0,.011);groom.position.set(offset,0,-.023);
    bride.rotation.y=(side?.65:mix(.145,.125,h))+.012*tilt;
    groom.rotation.y=-(side?.68:mix(.167,.114,h))+.015*tilt;
    hBride.pivot.rotation.set(side?-.113:.024*tilt,(side?.388:-.077)+.031*tilt,side?-.116:-.104+.019*sway);
    hGroom.pivot.rotation.set(side?.112:.019*sway,(side?-.367:.076)+.025*sway,side?.094:.086+.018*tilt);
    hBride.pivot.position.y=brideHead+.005*sin(2.164*t);
    hGroom.pivot.position.y=groomHead+.005*sin(1.903*t);
    const posing=typeof mode!=='undefined'&&(mode?.kind==='wed'||mode?.kind==='camera');
    hBride.eyes.scale.y=posing?1:1-.938*pow(Math.max(0,cos(1.71*t+2.638)),129);
    hGroom.eyes.scale.y=posing?1:1-.945*pow(Math.max(0,cos(1.92*t+1.716)),132);
    veil.rotation.z=.017*sway;veil.rotation.x=.018*tilt;
    veil.position.x=.024*tilt;veil.position.y=1.515+.006*sway;
    const b0=shoulder(bride,-1,1.006,.165),b1=shoulder(bride,1,1.006,.165);
    const g0=shoulder(groom,-1,1.064,.194),g1=shoulder(groom,1,1.064,.194);
    keepsake.visible=h>.035;
    spark1.visible=spark2.visible=side||h>.6;
    spark1.scale.setScalar(side?1:smooth((h-.6)/.4));
    spark2.scale.setScalar(side?1:smooth((h-.75)/.25));
    if(side){
      reach(bR,b1,[-.031,.875,.162],[-.121,.711,.034],.218,.217);
      reach(gL,g0,[.034,.879,.169],[.133,.71,.042],.238,.231);
      reach(bL,b0,[-.085,.879,.258],[-.457,.618,.312],.22,.217);
      reach(gR,g1,[.084,.891,.258],[.455,.63,.337],.238,.231);
      bouquet.position.set(-.012,.891+.006*sway,.203);
      bouquet.rotation.set(.236,.047*tilt,-.075+.034*sway);
    }else{
      // Both wrists travel along the same eased arc. Pin the two palms
      // to the lower lobes, including the very first frame of the lift.
      const wrist=mix(.711+.009*tilt,1.017+.016*pulse,h),depth=mix(.165,.343,h);
      keepsake.position.set(0,wrist+.048,depth-.023);
      keepsake.rotation.set(.02,.04*tilt,.026*sway);
      keepsake.scale.setScalar((1+.042*pulse)*smooth((h-.035)/.81));
      reach(bR,b1,[mix(-.029,-.098,h),wrist,depth],[-.136,.629,.011],.218,.217);
      reach(gL,g0,[mix(.03,.096,h),wrist+.002,depth+.008],[.139,.649,-.001],.238,.231);
      const bx=mix(-.474,-.513,h),by=mix(.904,.766,h)+.009*sway;
      reach(bL,b0,[bx,by,.297],[-.684,.669,.091],.22,.217);
      bouquet.position.set(bx,by,.304);bouquet.rotation.set(.32,.058*tilt,.332+.096*sway);
      reach(gR,g1,[groom.position.x+.146,.742+.005*tilt,.135],[groom.position.x+.293,.737,.008],.238,.231);
    }
    spark1.position.set(side?.047:-.035,1.751+.033*tilt,.052);
    spark2.position.set(side?-.057:.073,1.818+.032*sway,.067);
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
    if(pebbles.visible)pebbles.position.y=-.126*smooth((d2-37**2)/(52**2-37**2));
    twigsMesh.visible=boughs.visible=d2<42**2&&ctx.season!==3;
    driftMesh.visible=ctx.season===3&&d2<85**2;
    const graduation=studio==='love'||studio==='grad'||studio==='fun';
    // The school flyover shows the full warm-season bed. The welcome
    // photos also document the uncovered pebble slope used for portraits.
    bloom.visible=d2<111**2&&studio!=='class'&&studio!=='stone'&&(ctx.season===2||graduation||ctx.season===1&&!studio);
    flowers.visible=bloom.visible&&d2<27**2;
    detail.visible=bloom.visible&&d2<13.1**2;
    bloom.geometry=d2<(quality?24:16)**2?crown:farCrown;
    pebbles.geometry=d2<(quality?23:13)**2?roundedStones:d2<(quality?31:22)**2?simpleStones:distantStones;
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
