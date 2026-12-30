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
    // Keep the rooftop mounts behind the six characters, below their tops.
    for(let i=0;i<6;i++)suite.box((i-2.5)*2.204,13.206,4.325,.056,1.216,.102,'#766c56',0,'metal');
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
  // No UVs on the hand-painted figures. Share both poles and the
  // longitudinal seam. The distant silhouette uses the same vertices.
  function globe(n,m) {
    const g=new T.BufferGeometry(),v=[0,1,0];
    for(let j=1;j<m;j++){
      const a=j*PI/m,r=sin(a);
      for(let i=0;i<n;i++)v.push(-cos(i*TAU/n)*r,cos(a),sin(i*TAU/n)*r);
    }
    const last=v.length/3;
    v.push(0,-1,0);
    function faces(step){
      const ix=[];
      for(let j=0;j<m;j+=step)for(let i=0;i<n;i+=step){
        const k=(i+step)%n,top=(j-1)*n+1,bottom=top+n*step;
        const a=j?top+i:0,d=j+step===m?last:bottom+k;
        if(j)ix.push(top+k,a,d);
        if(j+step<m)ix.push(a,bottom+i,d);
      }
      return ix;
    }
    const unit=new T.Float32BufferAttribute(v,3);
    g.setAttribute('position',unit);g.setAttribute('normal',unit);
    g.setIndex(faces(1));g.userData.far=faces(2);
    return g;
  }
  const ball=globe(14,10),bead=globe(8,6),pin=globe(6,4),coiffure=globe(18,12);
  const ranges=[];
  // Parametric grids can shed alternate strips without changing their
  // outline, end points or UV-free normals. Retain open edges on both sides.
  function strips(n,m,closed,sx,sy){
    const ix=[];
    for(let j=0;j<m-1;j+=sy)for(let i=0;i<(closed?n:n-1);i+=sx){
      const dx=closed?(i+sx)%n:Math.min(n-1,i+sx),next=Math.min(m-1,j+sy)*n;
      ix.push(j*n+i,j*n+dx,next+i,j*n+dx,next+dx,next+i);
    }
    return ix;
  }
  const cube=new T.BoxGeometry(1,1,1), tube=new T.CylinderGeometry(1,1,1,10);
  const v=new V(), mat4=new T.Matrix4(), nm=new T.Matrix3(), q=new T.Quaternion(), up=new V(0,1,0);
  const colors=new Map();
  // Bake each rigid object into one indexed draw. The moving parts keep
  // their local pivots but don't pay a draw call for each bead or petal.
  function kit(parent,build,material=porcelain) {
    const figures=material===porcelain||material===tulle;
    const pos=[],norm=[],rgb=[],ix=[],far=[];
    // Guest cameras, bags and stationary limbs share the same draw.
    let frame;
    function mount(p,rotation,scale,draw){
      const turn=rotation.isQuaternion?rotation:new T.Quaternion().setFromEuler(new T.Euler(...rotation,'YXZ'));
      frame=new T.Matrix4().compose(new V(...p),turn,new V(...scale));
      draw();frame=null;
    }
    function put(g,color,x=0,y=0,z=0,w=1,h=1,d=1,ax=0,ay=0,az=0) {
      if(!colors.has(color))colors.set(color,new T.Color(color));
      const co=colors.get(color),i0=pos.length/3;
      if(ax?.isQuaternion)q.copy(ax);
      else q.setFromEuler(new T.Euler(ax,ay,az,'YXZ'));
      mat4.compose(new V(x,y,z),q,new V(w,h,d));
      if(frame)mat4.premultiply(frame);
      nm.getNormalMatrix(mat4);
      const P=g.attributes.position,N=g.attributes.normal;
      for(let i=0;i<P.count;i++){
        v.fromBufferAttribute(P,i).applyMatrix4(mat4);
        pos.push(v.x,v.y,v.z);
        v.fromBufferAttribute(N,i).applyNormalMatrix(nm);
        if(figures){
          norm.push(Math.round(v.x*32767),Math.round(v.y*32767),Math.round(v.z*32767));
          const light=65535*(g.userData.shade?.[i]??1);
          rgb.push(Math.round(co.r*light),Math.round(co.g*light),Math.round(co.b*light));
        }else{
          norm.push(v.x,v.y,v.z);rgb.push(co.r,co.g,co.b);
        }
      }
      const start=ix.length;
      if(g.index)for(const i of g.index.array)ix.push(i+i0);
      else for(let i=0;i<P.count;i++)ix.push(i+i0);
      if(figures){
        if(g.userData.far)for(const i of g.userData.far)far.push(i+i0);
        else for(let i=start;i<ix.length;i++)far.push(ix[i]);
      }
    }
    const oval=(...args)=>put(args[4]>.09?coiffure:ball,...args);
    const dot=(...args)=>put(Math.max(args[4],args[5],args[6])<.012?pin:bead,...args);
    const box=(...args)=>put(cube,...args);
    function line(color,a,b,r){
      const vec=new V().subVectors(new V(...b),new V(...a)),l=vec.length();
      if(l<1e-6)return;
      const m=new T.Quaternion().setFromUnitVectors(up,vec.normalize());
      put(tube,color,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,l,r,m);
    }
    function arc(color,r,pts,n=12,sides=6) {
      const curve=new T.CatmullRomCurve3(pts.map(p=>new V(...p)));
      const g=new T.TubeGeometry(curve,n,r,sides,false);
      g.userData.far=strips(sides+1,n+1,false,sides>=6?2:1,2).reverse();
      put(g,color);
    }
    function patch(color,rows,closed=false,stride=1,shade){
      const g=new T.BufferGeometry(),verts=[],n=rows[0].length;
      for(const row of rows)for(const p of row)verts.push(...p);
      const sx=closed?n>=12&&n%2===0?2:1:n>=4?2:1;
      if(shade)g.userData.shade=shade.flatMap(k=>new Array(n).fill(k));
      if(figures&&(sx>1||stride>1))g.userData.far=strips(n,rows.length,closed,sx,stride);
      g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
      g.setIndex(strips(n,rows.length,closed,1,1));g.computeVertexNormals();put(g,color);
    }
    // Rings in ascending order, [height, half width, depth, z offset, pleat, x offset].
    function cloth(color,rings,n=24,folds=0,range=PI) {
      const grid=rings.map(([y,rx,rz,z=0,pleat=0,x=0])=>Array.from({length:n},(_,i)=>{
        const a=range===PI?TAU*i/n:PI-range+2*range*i/(n-1);
        const k=1+pleat*(cos(folds*a)+.2*sin((folds+3)*a));
        return [x+sin(a)*rx*k,y+pleat*.042*cos(folds*a),z+cos(a)*rz*k];
      }));
      patch(color,grid,range===PI);return grid;
    }
    build({put,oval,dot,box,line,arc,patch,cloth,mount});
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    // Keep dark hair and the small differences in ivory fabric in linear RGB.
    if(figures){
      g.setAttribute('normal',new T.BufferAttribute(new Int16Array(norm),3,true));
      g.setAttribute('color',new T.Uint16BufferAttribute(rgb,3,true));
    }else{
      g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
      g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    }
    if(figures&&far.length<ix.length*.84){
      g.setIndex(ix.concat(far));g.setDrawRange(0,ix.length);
      ranges.push({g,fine:ix.length,coarse:far.length});
    }else g.setIndex(ix);
    g.computeBoundingSphere();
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
    const map=nationalFlagMap();
    const cloth=new T.PlaneGeometry(3.216,2.144,18,8);
    cloth.attributes.normal.setUsage(T.DynamicDrawUsage);
    cloth.attributes.position.setUsage(T.DynamicDrawUsage);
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
      updateCloth(cloth);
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
  // A portrait through the passenger window covers only part of the bed.
  // Cull contiguous runs of each row, in planting order. These three
  // opaque/alpha-tested batches receive shadows, but never cast them.
  // Keep the original envelope for Three and do not touch GPU buffers
  // until the visible set changes. Defer the copies until the first close-up.
  function flowerRows(mesh,shapes=[mesh.geometry]){
    let radius=0;
    for(const g of shapes){
      const p=g.attributes.position;
      for(let i=0;i<p.count;i++)radius=Math.max(radius,v.fromBufferAttribute(p,i).length());
    }
    const envelope=new T.Box3(),extent=new V();
    const rows=[],m=mesh.instanceMatrix.array.slice(),c=mesh.instanceColor.array.slice();
    const box=new T.Box3();
    let run;
    for(let k=0;k<mesh.count;k++){
      mat4.fromArray(m,k*16);v.setFromMatrixPosition(mat4);
      if(!run||v.x<run.x-.25||run.count>=8){
        run={x:v.x,start:k,count:0,bounds:new T.Box3(),visible:true};rows.push(run);
      }
      run.count++;
      box.setFromCenterAndSize(v,extent.setScalar(2*radius*mat4.getMaxScaleOnAxis()+.012));
      run.bounds.union(box);envelope.union(box);
    }
    mesh.boundingSphere=envelope.getBoundingSphere(new T.Sphere());
    return frustum=>{
      let changed=false;
      for(const row of rows){
        const visible=frustum.intersectsBox(row.bounds);
        if(visible!==row.visible){row.visible=visible;changed=true}
      }
      if(!changed)return;
      let n=0;
      for(const {start,count,visible} of rows)if(visible){
        const end=start+count;
        mesh.instanceMatrix.array.set(m.subarray(16*start,16*end),16*n);
        mesh.instanceColor.array.set(c.subarray(3*start,3*end),3*n);
        n+=count;
      }
      mesh.count=n;
      if(n)for(const attribute of [mesh.instanceMatrix,mesh.instanceColor]){
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(0,n*attribute.itemSize);
        attribute.needsUpdate=true;
      }
    };
  }
  const bedView=new T.Matrix4(),bedFrustum=new T.Frustum();
  let selectCrown,selectBloom,selectDetail;
  function frameFlowers(camera){
    if(!camera.projectionMatrix)return;
    backdrop.updateWorldMatrix(true,false);
    bedView.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(backdrop.matrixWorld);
    bedFrustum.setFromProjectionMatrix(bedView);
    (selectCrown??=flowerRows(bloom,[crown,farCrown]))(bedFrustum);
    if(flowers.visible)(selectBloom??=flowerRows(flowers))(bedFrustum);
    if(detail.visible)(selectDetail??=flowerRows(detail))(bedFrustum);
  }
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
  // Rest the soles and the lower folds of the skirt at the crowns
  // of the washed stones. The two figures share this moving frame.
  const couple=group(cast,-3.023,.055+lift,.704);
  const petalSet=['#d73656','#fb765d','#ffe9c8','#fff4ee','#ca1642'];
  // The outer petals roll away from the cup. Shade the roots where the
  // sheets overlap, leaving a lighter rim along each scalloped edge.
  function flower(d,x,y,z,r,color,petals=5,azimuth=0,tilt=A) {
    const u=cos(azimuth),v=sin(azimuth),a=sin(tilt),b=cos(tilt);
    function point(rad,angle,h) {
      const dx=cos(angle)*rad,dy=sin(angle)*rad,dz=a*h-b*dy;
      return [x+r*(u*dx+v*dz),y+r*(a*dy+b*h),z+r*(u*dz-v*dx)];
    }
    const phase=37*x+43*y-9*z;
    for(let layer=0;layer<2;layer++){
      const n=petals-layer,size=layer?.59:1;
      for(let i=0;i<n;i++) {
        const theta=phase+TAU*i/n+.68*layer;
        const rows=[[.082,-.5,.74],[.67,-.148,1.29],[.842,.216,1.34],[1,.244,1.14]].map(([w,h,arc],j)=>
          [-1,-.7,-.36,0,.36,.7,1].map(t=>{
            const angle=theta+PI/n*t*arc+j*.124;
            const radius=w*size*(1-.19*t*t+.087*t+.039*cos(theta*3));
            const lift=h-.151*t*t+.093*sin(theta)+.045*sin(5*t+theta);
            return point(radius,angle,lift*size+.208*layer);
          }));
        d.patch(color,rows,false,2,[.32,.69,.914,1]);
      }
    }
    // A single curled ribbon closes the bud. The ends descend into the cup.
    const core=[[],[],[]];
    for(let i=0;i<=14;i++){
      const a=phase+i*.707,w=.012+i*.025;
      core[0].push(point(w*.71,a,-.265));
      core[1].push(point(w,a,.318));
      core[2].push(point(w*1.1,a,.5+.046*sin(2*a)-.084*Math.max(0,i-11)));
    }
    d.patch(color,core,false,1,[.38,.7,1]);
    const h=petals===5?.476:.293;
    d.dot(petals===5?moon:color,...point(0,0,h),.126*r,.126*r,.128*r);
  }
  function hair(d,girl,shade) {
    const {oval,dot,arc}=d;
    oval(shade,0,.034,-.052,.252,.244,.198);
    // Taper the locks into the crown and tuck the tips under the nape.
    for(let i=-5;i<=5;i++){
      const u=i*.236;
      const path=Array.from({length:12},(_,j)=>{
        const p=j/11,s=sin(p*PI),a=-1.23+2.43*p+.086*cos(i*2)*s;
        const mid=u*(1.016-(girl?.65:.298)*p)+.085*sin(6*p+i*.49)-.114*s;
        return [-1,-.46,.09,.65,1].map(k=>{
          const b=mid+k*(.076+.092*s),r=.976+s*(.062-.067*k*k+.008*cos(i*3));
          return [.252*r*cos(a)*sin(b),.034+.244*r*sin(a),-.052-.198*r*cos(a)*cos(b)];
        });
      });
      d.patch(shade,path,false,2);
    }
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
        dot(shade,t*.237,-.141,.116,.018,.018,.018);
        dot(moon,t*.244,-.1,.013,.014,.023,.014);
      }
      for(let j=-4;j<=4;j++) {
        const a=.254*j;
        dot(silk,.208*sin(a),.196+.055*cos(a),.152*cos(a)+.032,.011,.011,.011);
      }
      arc(champagne,.0065,[[-.191,.184,.136],[-.119,.224,.17],[0,.245,.181],[.119,.224,.17],[.19,.175,.132]]);
      for(const [x,y,z,r,col] of [[-.181,.166,.176,.043,cream],[-.14,.208,.164,.033,petal],[-.212,.124,.144,.027,'#fff1d1'],[.19,.155,.168,.026,cream]])
        flower(d,x,y,z+.016,r,col,5,x*2.42);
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
      // Roll the jaw forward into the chin, leaving the throat behind it.
      d.cloth(complexion,[[-.222,.002,.002,.135],[-.211,.074,.067,.104],[-.19,.139,.117,.073],
        [-.148,.182,.157,.039],[-.11,.208,.18,.022],[-.054,.229,.201,.018],[0,.239,.206,.018],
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
        }
        arc(shade,.006,[[t*.061,.047,.211],[t*.092,.063,.199],[t*.123,.057,.187]],5);
        if(girl)dot(champagne,t*.247,-.084,.018,.012,.013,.013);
      }
      dot(complexion,0,-.066,.216,.014,.027,.014,-.45);
      arc('#923e4a',.0058,[[-.037,-.098,.202],[0,-.109,.203],[.037,-.098,.202]],8);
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
        arc(girl?'#fbb46f':'#d48e76',.003,[[x-.012,-.021,.22+t*.004],
          [x,-.026,.219],[x+.012,-.021,.22-t*.004]],6,4);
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
  // Both scalloped selvages are taken from the tulle itself, including
  // its pleats. The train and the shorter shoulder layer sway as one.
  const veil=group(bride,0,1.515,-.117);
  veil.scale.set(.966,1.081,.96);
  let train,mantle;
  kit(veil,({cloth})=>{
    train=cloth('#f6faff',[[-1.31,.404,.303,-.13,.075],[-1.19,.36,.332,-.121,.108],
      [-.8,.301,.227,-.088,.12],[-.48,.271,.186,-.046,.064],[-.219,.276,.15,.018,.048],
      [-.039,.201,.096,.023,.069],[.02,.11,.095,.031,.043]],52,13,1.747);
    mantle=cloth('#fff7fd',[[-.652,.34,.16,.006,.13],[-.518,.298,.17,-.021,.119],
      [-.302,.292,.15,.029,.084],[-.056,.215,.137,.056,.041],[.027,.092,.056,.043,.056]],36,8,1.66);
  },tulle);
  kit(veil,({dot,arc,patch})=>{
    for(const layer of [train,mantle]){
      const edge=layer[0],r=layer===train?.005:.003;
      const lace=[[],[],[]];
      for(let i=0;i<=(edge.length-1)*4;i++){
        const j=Math.min(i>>2,edge.length-2),t=.25*i-j;
        const [x,y,z]=edge[j].map((v,k)=>mix(v,edge[j+1][k],t));
        const drop=r*(.86+2.14*sin(PI*t));
        lace[0].push([x,y+r,z]);
        lace[1].push([x,y-.54*drop,z-.002]);
        lace[2].push([x,y-drop,z]);
        if(i%12===6)dot(moon,x,y-drop,z,r*1.266,r*1.439,r*1.23);
      }
      patch('#fff9ed',lace,false,1,[.8,1,.83]);
      for(const i of [0,edge.length-1]){
        const selvedge=layer.map(row=>row[i]);
        arc('#eee4d0',r,selvedge,24,5);
        for(const p of selvedge.slice(1,-1))dot(silk,...p,r*1.6,r*2.6,r*1.5);
      }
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
      cloth(bridal?champagne:'#a67a99',[[.628,.137,.114,-.006],[.631,.143,.119,-.006],
        [.655,.126,.103,-.002],[.674,.124,.101],[.677,.12,.095]],40);
      for(const t of half){
        oval(color,t*.15,.871,0,.074,.064,.077,0,0,.401*t);
        arc(bridal?cream:'#c69eb2',.016,[[0,.852,.112],[t*.092,.867,.09],[t*.14,.897,.057]],8);
      }
      if(!bridal){
        const ribbon='#ac7895';
        for(const t of half){
          arc('#ebc2c7',.007,[[0,.872,-.101],[t*.083,.886,-.09],[t*.139,.901,-.077]],10);
          for(let i=0;i<4;i++){
            const y=.702+i*.043;
            dot(cream,t*.027,y,-.102,.006,.006,.007);
            arc('#f6d2cd',.0028,[[t*.027,y,-.1],[0,y+.024,-.109],[-t*.027,y+.042,-.099]],6,4);
          }
          const loop=[],sash=[];
          for(let j=0;j<=12;j++){
            const f=j/12,h=sin(PI*f);
            loop.push([-1,-.36,0,.47,1].map(k=>[t*(.013+.087*h),.644+.024*h+.021*sin(TAU*f)+k*(.01+.019*h),
              -.129-.026*sin(PI*f)-.018*sin(TAU*f)+.011*k*k]));
            sash.push([-1,-.5,0,.5,1].map(k=>[t*(.016+.056*f+.019*k),.643-f*(.214-.026*t)+(j===12?.016*(1-Math.abs(k)):0),
              -.134-.062*f-.024*h-.01*k*sin(8*f)]));
          }
          d.patch(ribbon,sash,false,2);
          d.patch('#c790a4',loop,false,2);
        }
        flower(d,0,.648,-.16,.037,cream,6,PI);
        flower(d,.066,.646,.099,.029,'#ffd2c5',6,.55);
      }
      if(bridal) {
        dot(moon,0,.857,.116,.014,.013,.013);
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
        flower(d,-.067,.647,.101,.038,cream,5,-.46);
        for(const t of half)oval(silk,t*.085,.633,-.127,.107,.061,.039,.1,.015,.304*t);
      }
    });
  }
  const gown=group(bride);
  gown.scale.y=1.158;
  dress(gown,silk,true);
  function guestSuit(p,color,shirt){
    kit(p,d=>{
      const {oval,cloth,dot,box,patch,line,arc}=d;
      for(const t of half) {
        oval('#241d27',t*.085,.052,.035,.083,.052,.137,0,.1*t,0);
        oval('#463c40',t*.084,.031,.03,.087,.025,.14,0,.1*t,0);
        line(color,[t*.086,.075,0],[t*.081,.587,0],.074);
        oval(color,t*.084,.143,0,.077,.033,.076);
      }
      oval(skin,0,1.005,.001,.081,.103,.075);
      for(const t of half){
        arc('#534236',.003,[[t*.095,.101,.127],[t*.126,.105,.12],[t*.143,.079,.102]],7,4);
        for(let i=0;i<3;i++)line('#3e3535',[t*.06,.099+i*.008,.092-i*.015],[t*.121,.099+i*.008,.092-i*.015],.003);
      }
      cloth(color,[[.473,.043,.031],[.482,.177,.116],[.541,.183,.128],[.715,.156,.12],
        [.889,.19,.129],[.943,.194,.109],[.979,.133,.092],[.986,.071,.068]],24);
      patch(shirt,[[[-.013,.65,.122],[.014,.65,.122]],[[-.08,.886,.133],[.08,.886,.133]],[[-.092,.984,.07],[.092,.984,.07]]]);
      for(const t of half) {
        const a='#a98779';
        patch(a,[[[t*.011,.62,.12],[t*.023,.62,.12]],[[t*.071,.842,.136],[t*.144,.897,.111]],[[t*.073,.97,.088],[t*.118,.938,.088]]]);
        patch(shirt,[[[t*.007,.937,.113],[t*.039,.877,.142]],[[t*.066,.995,.078],[t*.099,.906,.118]]]);
        oval(rose,.042*t,.914,.149,.049,.028,.018,0,0,.2*t);
      }
      const seam=color==='#556d63'?'#435b53':'#b29579';
      cloth(shirt,[[.954,.089,.085],[.988,.086,.084],[1.014,.082,.079]],18);
      arc(seam,.0024,[[0,.496,-.119],[0,.546,-.128],[0,.718,-.12],[0,.888,-.129],[0,.935,-.111]],20,5);
      for(const t of half){
        arc(seam,.0027,[[0,.884,-.129],[t*.058,.9,-.12],[t*.12,.914,-.093],[t*.164,.933,-.058]],11,5);
        arc(seam,.0025,[[t*.126,.5,-.085],[t*.119,.546,-.096],[t*.101,.719,-.091]],8,4);
      }
      dot(rose,0,.916,.164,.027,.026,.022);
      for(let i=0;i<3;i++) dot('#ba9566',-.011,.684-.079*i,.13,.009,.009,.007);
      patch(shirt,[[[.081,.782,.113],[.14,.788,.075]],[[.1,.814,.11],[.129,.816,.084]]]);
      arc(seam,.006,[[.08,.782,.112],[.121,.784,.095],[.143,.786,.072]],6,5);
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
    patch(silk,[[[-.004,.843,.125],[.004,.843,.125]],[[-.05,.975,.137],[.05,.975,.137]],
      [[-.069,1.059,.133],[.069,1.059,.133]],[[-.079,1.112,.124],[.079,1.112,.124]],
      [[-.072,1.155,.101],[.072,1.155,.101]],[[-.065,1.168,.091],[.065,1.168,.091]]]);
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
      arc(lapel,.006,[[t*.075,.755,.108],[t*.088,.752,.115],[t*.131,.748,.092],
        [t*.149,.751,.069],[t*.146,.753,.056]],9,6);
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
    flower(d,.13,1.034,.142,.03,rose,7,.34);
    flower(d,.15,1.046,.149,.014,'#fb8c88',5);
  });
  // Roll the palm into four fingers with shared webs and a thumb opening.
  // Local coordinates are millimetres. At street scale we skip intermediate
  // rings, preserving all five points of contact without extra meshes.
  function portraitHand(d,role){
    const flower=role==='flowers',jacket=role==='jacket',front=role==='bride',back=role==='groom';
    const base=flower?-41:-6,dir=flower||front||role==='left'?1:-1,side=back?-1:1;
    const color=back||jacket?'#fac6a1':skin;
    const relief=flower?13:jacket?-4:3;
    const pos=[],shade=[],fine=[],far=[];
    function vertex(x,y,z,k){
      pos.push(dir*(base+x)*.001,y*.001,side*z*.001);
      shade.push(k);
      return shade.length-1;
    }
    const connect=(a,b,ix,opening=false)=>{
      for(let i=0;i<a.length;i++){
        if(opening&&(i>=23||i<2))continue;
        const j=(i+1)%a.length;
        ix.push(a[i],a[j],b[i],a[j],b[j],b[i]);
      }
    };
    function close(last,id,ix){
      for(let i=0;i<last.length;i++)ix.push(last[i],last[(i+1)%last.length],id);
    }
    const wrist=vertex(-37,-2,0,.75);
    let palm,baseRing,thumb;
    for(const [x,y,z,w,h,f] of [
      [-34,-2,0,17,12,0],[-24,-1,2,27,21,.03],[-9,0,6,32,23,.17],
      [10,0,12,35,18,.4],[17,0,18,36,14,.69],[23,0,22,35,10,1]
    ]){
      const ring=[];
      for(let j=0;j<26;j++){
        const i=j<13?j:25-j,a=TAU*(j+.5)/26,web=i%3===0;
        const yy=y+mix(w*cos(a),35.2-i*17.6/3,f);
        const spread=f*f,ridge=(web?.41:.96)*(j<13?1:-1);
        const zz=z+f*relief+h*mix(sin(a),ridge,spread);
        ring.push(vertex(x-.0016*yy*yy,yy,zz,.956-.084*web*spread-.093*(j>=13)));
      }
      if(palm){
        const open=x===10;
        if(open)thumb=[23,24,25,0,1,2].map(i=>palm[i]).concat([2,1,0,25,24,23].map(i=>ring[i]));
        connect(palm,ring,fine,open);
        if(x!==-24&&x!==17){connect(baseRing,ring,far,open);baseRing=ring}
      }else{
        for(const ix of [fine,far])close(ring.slice().reverse(),wrist,ix);
        baseRing=ring;
      }
      palm=ring;
    }
    for(let f=0;f<4;f++){
      const j=f*3,len=[.931,1,.966,.816][f],mid=26.4-f*17.6;
      let row=palm.slice(j,j+4).concat(palm.slice(22-j,26-j)),simple=row;
      const band=[];
      for(const [x,z,w,bend,keep] of [
        [29,24,1,.194],[35,25,.974,.116,1],[42,26,1,0],
        [51,24,.952,-.32,1],[59,19,.939,-.587],[66,13,.825,-.86,1],[69,9,.518,-.947]
      ]){
        const ring=[],gold=[];
        const cx=23+(x-23)*len-.0016*mid*mid,cy=mid-(x-23)*.071;
        for(let k=0;k<8;k++){
          const a=TAU*(k+.5)/8,h=8.98*cos(a)*w,r=10*sin(a)*w;
          const point=s=>[cx-s*r*sin(bend),cy+s*h,z+relief+s*r*cos(bend)];
          ring.push(vertex(...point(1),.963+.033*sin(a)-.084*Math.abs(cos(a))));
          if(f===2&&(front||back)&&x<=35){
            const [u,v,t]=point(1.122);
            gold.push([dir*(base+u)*.001,v*.001,side*t*.001]);
          }
        }
        if(gold.length)band.push(gold);
        connect(row,ring,fine);row=ring;
        if(keep){connect(simple,ring,far);simple=ring}
      }
      const tip=vertex(23+48*len-.0016*mid*mid,mid-3,6+relief,.88);
      close(row,tip,fine);close(simple,tip,far);
      if(band.length){
        d.patch(champagne,band,true);
        if(front){
          d.dot(champagne,.025,-.009,.038,.006,.006,.004);
          d.dot(silk,.025,-.009,.041,.004,.004,.003);
        }
      }
    }
    // Turn from the saddle of the thumb across the index finger.
    let simple=thumb;
    for(const [x,y,z,r,bend,keep] of [
      [1,31,7,14,.27],[6,36,10,14,.72,1],[13,39,11,13,1.09],
      [22,41,11,12,1.48,1],[30,41,9,11,1.71],[36,39,6,8,1.95,1],[39,38,4,5,2]
    ]){
      const ring=[];
      for(let k=0;k<12;k++){
        const a=TAU*(k+.5)/12,h=r*sin(a),c=cos(a);
        ring.push(vertex(x-h*cos(bend),y+h*sin(bend),z-r*c-(flower?.89*x:0),.945-.045*c));
      }
      connect(thumb,ring,fine);thumb=ring;
      if(keep){connect(simple,ring,far);simple=ring}
    }
    const end=vertex(41,37,flower?-34:3,.92);
    close(thumb,end,fine);close(simple,end,far);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    if(dir*side<0){fine.reverse();far.reverse()}
    g.setIndex(fine);g.computeVertexNormals();g.userData.shade=shade;g.userData.far=far;
    d.put(g,color);
  }
  // Reusable upper-arm + forearm rig. Endpoints are articulated in the
  // subject's own frame, and eased to keep the wrists joined in every pose.
  function arm(p,color,kind=0,role) {
    function sleeve({cloth}){
      const r=kind===0?.045:.069;
      cloth(color,[[-.156,.001,.001],[-.116,r*.731,r*.731],[0,r,r],[.82,r*.963,r*.963],
        [.975,r*.921,r*.921],[1.072,r*.85,r*.85],[1.142,r*.664,r*.664],
        [1.18,r*.372,r*.372],[1.192,.001,.001]],role?16:12);
    }
    function cuff({cloth,dot}){
      if(kind){
        cloth(color,[[-.024,.053,.053],[0,.061,.061],[.5,.055,.055],[.789,.051,.051],
          [.817,.049,.049],[.817,.039,.039]],16);
        cloth(cream,[[.781,.046,.046],[.867,.046,.046],[.882,.043,.043],[.881,.029,.029]],16);
        if(role)dot(champagne,0,.84,.046,.006,.022,.004);
      }else{
        cloth(champagne,[[.714,.034,.034],[.717,.035,.035],[.761,.035,.035],[.773,.032,.032]],16);
        if(role)for(let i=0;i<16;i++){
          const a=TAU*i/16;
          dot(cream,.034*sin(a),.78,.034*cos(a),.006,.026,.006);
        }
      }
      cloth(kind?'#fac6a1':skin,[[0,.039,.039],[.063,.04,.04],[.67,.034,.034],
        [.846,.032,.032],[.963,.027,.027],[1.039,.018,.018],[1.061,.002,.002]],14);
    }
    if(!role)return (d,a,b,e,t,rotation)=>{
      function place(from,to,draw){
        const axis=new V(...to).sub(new V(...from)),length=axis.length();
        d.mount(from,new T.Quaternion().setFromUnitVectors(up,axis.normalize()),[1,length,1],()=>draw(d));
      }
      place(a,b,sleeve);place(b,e,cuff);
      d.mount(e,rotation,[.925,.918,.915],()=>portraitHand(d,t<0?'left':'right'));
    };
    const upper=kit(p,sleeve),lower=kit(p,cuff),glove=kit(p,d=>portraitHand(d,role));
    function align(mesh,p1,p2) {
      v.set(p2[0]-p1[0],p2[1]-p1[1],p2[2]-p1[2]);
      mesh.position.fromArray(p1);mesh.scale.y=v.length();
      mesh.quaternion.setFromUnitVectors(up,v.normalize());
    }
    return (a,b,e)=>{
      align(upper,a,b);align(lower,b,e);
      glove.position.fromArray(e);
      if(role==='flowers'){
        glove.position.copy(bouquet.position);
        glove.quaternion.copy(bouquet.quaternion);
      }else if(role==='jacket')glove.rotation.set(0,0,current===2?.044:.46);
      else{
        const front=role==='bride',dir=front?1:-1,h=current===2?.58:heartLift;
        glove.rotation.set(0,(front?-.1:.14)-.254*h,dir*mix(-.55,.23,h));
        glove.position.z+=(front?.005:-.011)+h*(front?.004:.042);
      }
    };
  }
  const bL=arm(couple,skin,0,'flowers'), bR=arm(couple,skin,0,'bride');
  const gL=arm(couple,navy,1,'groom'), gR=arm(couple,navy,1,'jacket');
  const bouquet=kit(couple,d=>{
    const {dot,line,arc,patch}=d;
    for(let k=0;k<18;k++) {
      const a=k*2.3999,r=.131*sqrt(k/18),x=sin(a)*r,z=cos(a)*r;
      const y=.231-.57*r+.018*rnd();
      line('#67805a',[.016*sin(a),.057,.016*cos(a)],[x,y-.009,z],.0042);
      if(k>10){
        const blade=[0,.22,.53,.83,1].map(t=>[-1,0,1].map(w=>{
          const radius=.022+r*1.31*t+.023*sin(PI*t)-.009*(1-w*w)*sin(PI*t);
          const side=(w*.032+.009*cos(a))*sin(PI*t+.01);
          return [radius*sin(a)+side*cos(a),.067+(y-.072)*t+.018*sin(PI*t),radius*cos(a)-side*sin(a)];
        }));
        patch(k%2?'#598768':'#416f57',blade,false,2,[.32,.68,1,.94,.78]);
        arc('#88a269',.0011,blade.map(v=>v[1]),5,4);
      }
      flower(d,x,y,z,.031+rnd()*.021,pick(petalSet),6,a,.16+6.95*r);
    }
    for(let k=0;k<8;k++) {
      const a=k*TAU/8,x=.141*sin(a),z=.141*cos(a);
      line('#527054',[0,.065,.002],[x,.191,z],.0029);
      for(const [dx,dy,dz] of [[-.008,-.008,0],[.009,.002,.005],[.002,.013,-.005]])
        dot('#fff6d7',x+dx,.191+dy,z+dz,.008,.009,.008);
    }
    // Silk binding, a gathered bow and two independently twisted fishtails.
    d.cloth('#f1d4af',[[-.064,.026,.026],[-.06,.03,.03],[.063,.032,.032],[.076,.029,.029]],16);
    for(let i=0;i<7;i++){
      const a=TAU*i/7;
      line('#627353',[.017*sin(a),-.084+.005*cos(a*3),.017*cos(a)],[.015*sin(a),-.055,.015*cos(a)],.0065);
    }
    for(const y of [-.06,.064])d.cloth(champagne,[[y,.032,.032],[y+.004,.032,.032]],16);
    d.cloth(rose,[[.042,.035,.035],[.055,.039,.049],[.079,.045,.059]],20);
    dot(rose,0,.065,.058,.025,.018,.032);
    for(const t of half){
      const loop=[],tail=[],hem=[];
      for(let k=0;k<=16;k++){
        const p=k/16,a=PI*p,l=sin(a);
        loop.push([-1,-.46,0,.56,1].map(w=>[
          t*(.011+.087*l+.009*w*sin(2*a)+.007*cos(2.92*w)*l),
          .068+.016*l+.017*sin(2*a)+w*(.009+.016*l),
          .08+.019*sin(2*a)+.012*l+.008*w*w+.003*cos(w*5+p*4)]));
        const twist=.12*t+.595*sin(p*6+t*.83);
        const dx=.016*cos(twist),dz=.016*sin(twist);
        const rx=t*(.004+.106*p+.016*sin(6.1*p)),rz=.081+.021*sin(p*7+t*.83);
        tail.push([-1,-.82,0,.82,1].map(w=>[
          rx+w*dx,.063-p*(.252+.018*t)+(k===16?.015*(1-Math.abs(w)):0)+.003*w,
          rz+w*dz-.002*w*w]));
        hem.push(tail[k][4]);
      }
      patch('#e55f75',tail,false,2);
      arc('#f7b7a6',.0012,hem,16,4);
      patch('#e05270',loop,false,2);
      arc('#ffc0ab',.0011,loop.map(v=>v[4]),16,4);
    }
    dot('#b52d50',0,.067,.095,.021,.018,.017);
    dot(champagne,0,.066,.108,.012,.012,.009);
    dot(silk,0,.067,.113,.008,.008,.006);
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
    const place=arm(p,girl?skin:coat,girl?0:1);
    kit(p,d=>{
      const {line,arc,box,dot,patch,mount}=d;
      // Radiused corners, rolled edges, and flat front and rear faces.
      function pad(c,x,y,z,w,h,depth,r,b){
        const ring=(dz,inset,k=1)=>{
          const row=[];
          for(let j=0;j<4;j++)for(let i=0;i<=3;i++){
            const a=(j+i/3)*PI/2;
            row.push([x+k*((j===0||j===3?1:-1)*(w*.5-r)+(r-inset)*cos(a)),
              y+k*((j<2?1:-1)*(h*.5-r)+(r-inset)*sin(a)),z+dz]);
          }
          return row;
        };
        const t=depth*.5;
        patch(c,[ring(-t,b,0),ring(-t,b),ring(b-t,0),ring(t-b,0),ring(t,b),ring(t,b,0)],
          true,1,[.89,.91,.82,.89,1,.96]);
      }
      // A folded strap with a dark edge and a continuous highlight.
      function strap(c,points,width,axis){
        const curve=new T.CatmullRomCurve3(points.map(a=>new V(...a)));
        patch(c,curve.getSpacedPoints(32).map((o,i)=>{
          const t=curve.getTangentAt(i/32),n=new V().crossVectors(t,axis).normalize(),w=new V().crossVectors(n,t);
          return [[1,0],[.87,1],[-.87,1],[-1,0],[-.87,-1],[.87,-1]].map(([a,b])=>
            o.clone().addScaledVector(w,width*a).addScaledVector(n,.0034*b).toArray());
        }),true,2);
      }
      if(photographer){
        const chrome='#939997',rubber='#242833',leather='#865035',trim='#552e26';
        mount([0,1.225,.312],[0,0,0],[1,1,1],()=>{
          pad('#1b222b',0,0,0,.304,.193,.133,.025,.009);
          pad('#4f5660',0,.082,0,.301,.042,.134,.017,.004);
          pad(rubber,.124,-.006,.03,.082,.18,.142,.029,.012);
          pad('#222937',-.041,.119,.011,.112,.054,.097,.014,.005);
          pad('#d9cbae',-.041,.119,.061,.086,.036,.009,.007,.002);
          for(let i=-1;i<=1;i++)box('#fffbef',-.041,.119+.009*i,.066,.071,.006,.002);
          for(const x of [-.111,.095]){
            line(rubber,[x,.102,0],[x,.119,0],.027);
            line(chrome,[x,.118,0],[x,.123,0],.021);
          }
          line('#181c24',[.129,.084,.067],[.129,.098,.067],.018);
          line(champagne,[.129,.098,.067],[.129,.102,.067],.013);
          pad(rubber,-.014,-.009,-.067,.193,.132,.012,.012,.003);
          pad('#43617a',-.014,-.009,-.073,.182,.119,.005,.009,.001);
          for(let i=-1;i<=1;i++)dot(i===1?'#ce624d':chrome,.113,i*.033,-.068,.009,.009,.004);
          // The leading lip, iris and double reflection share the lens axis.
          for(const [c,rings] of [
            [rubber,[[.066,.088],[.077,.094],[.093,.094],[.098,.081],[.207,.078]]],
            [chrome,[[.099,.081],[.103,.083],[.108,.083]]],
            ['#393f4b',[[.114,.081],[.118,.084],[.157,.084],[.161,.081]]],
            [champagne,[[.188,.078],[.19,.08],[.196,.08],[.197,.078]]],
            ['#171f2d',[[.199,.078],[.207,.082],[.222,.082],[.226,.079],[.226,.067],[.222,.063],[.207,.057]]],
            ['#304a68',[[.208,.06],[.212,.052],[.214,.023],[.214,0]]]
          ])patch(c,rings.map(([z,r])=>Array.from({length:24},(_,i)=>{
            const a=TAU*i/24;return [-.031+r*cos(a),-.005+r*sin(a),z];
          })),true);
          dot('#182535',-.031,-.005,.214,.033,.033,.003);
          dot('#8bbdc9',-.056,.018,.217,.021,.011,.003,0,0,-.32);
          dot('#638eaa',-.007,-.036,.217,.009,.005,.002);
          dot('#cf5552',.072,.047,.068,.007,.007,.003);
        });
        strap('#402d28',[[-.146,1.25,.308],[-.134,1.184,.303],[-.095,.966,.195],[.008,.8,.165],
          [.13,.927,.181],[.133,1.162,.265],[.139,1.268,.312]],.011,new V(1,.3,.29));
        strap(leather,[[-.117,.626,-.222],[.019,.816,-.15],[.14,.976,-.086],[.152,.993,.027],
          [.152,.931,.099],[.033,.748,.143],[-.156,.601,.091],[-.267,.585,-.091]],.018,new V(1,-.93,.067));
        mount([-.181,.538,-.149],[.035,.447,.114],[1,1,1],()=>{
          pad(trim,0,.005,0,.224,.157,.105,.032,.014);
          pad(leather,0,-.012,-.025,.222,.152,.094,.032,.014);
          pad(trim,0,.033,-.065,.23,.117,.037,.029,.01);
          pad('#ae7148',0,.037,-.074,.229,.114,.029,.025,.009);
          arc('#edbc82',.0015,[[-.104,.056,-.089],[-.103,.001,-.089],[-.089,-.011,-.089],
            [0,-.012,-.089],[.089,-.011,-.089],[.103,.001,-.089],[.104,.056,-.089]],24,4);
          pad(trim,0,.036,.001,.105,.14,.044,.019,.006);
          for(const t of half){
            const x=.068*t;
            pad(trim,x,-.011,-.084,.033,.098,.022,.013,.005);
            pad(leather,x,-.008,-.094,.025,.086,.011,.011,.003);
            pad(champagne,x,-.016,-.099,.033,.025,.008,.006,.002);
            pad(trim,x,-.016,-.104,.024,.011,.005,.004,.001);
            dot(champagne,x,-.037,-.1,.005,.005,.003);
          }
        });
        place(d,[-.174,.904,0],[-.204,.967,.234],[-.107,1.147,.445],-1,[-.06,-.19,-.211]);
        place(d,[.174,.904,0],[.233,1.009,.187],[.171,1.236,.395],1,[.01,.121,-.186]);
      }else if(girl){
        mount([-.085,1.076,.348],[-.082,0,.075],[1,1,1],()=>{
          pad('#985965',0,0,0,.117,.205,.024,.02,.005);
          pad('#f1c4aa',0,0,.007,.113,.202,.014,.018,.004);
          pad('#263049',0,0,-.011,.109,.197,.007,.016,.002);
          pad('#607f96',0,.012,-.015,.103,.149,.003,.011,.001);
          dot(cream,0,-.077,-.016,.009,.009,.002);
          box(champagne,.058,.021,0,.004,.033,.008);
          pad('#ac776c',-.022,.069,.017,.062,.046,.013,.015,.003);
          for(const x of [-.036,-.009]){
            line(champagne,[x,.071,.022],[x,.071,.026],.013);
            dot('#21243a',x,.071,.026,.011,.011,.003);
            dot('#9fc7e0',x-.003,.074,.029,.003,.002,.001);
          }
          dot(cream,.021,.074,.015,.006,.006,.002);
        });
        place(d,[-.167,.883,0],[-.214,.772,.182],[-.151,1.026,.356],-1,[-.11,-.187,.19]);
        place(d,[.167,.883,0],[.154,.767,.188],[-.016,1.017,.358],1,[-.12,.15,-.23]);
      }else{
        place(d,[-.18,.91,0],[-.256,.736,.098],[-.031,.856,.319],-1,[.135,.22,1.11]);
        place(d,[.18,.91,0],[.225,.748,.113],[.038,.874,.309],1,[.1,-.09,-1.08]);
      }
    });
    p.scale.setScalar(photographer?.984:girl?.966:.95);
    changes.push((t,posing)=>{
      const nod=photographer||posing?0:smooth((sin(t*.937+x)-.65)/.35);
      h.pivot.rotation.x=.052*nod;
      h.pivot.rotation.z=.033*sin(t*1.52+z)+(girl?.074:0);
      h.pivot.rotation.y=.04*sin(t*.913+x)+.084*nod*(girl?1:-1);
      if(!photographer)h.eyes.scale.y=posing?1:1-.932*pow(Math.max(0,cos(1.933*t+x)),111);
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
  const shadows=[[-3.353,.092+lift,.691,1.142,.941],[-2.712,.091+lift,.732,.781,.554],[-3.047,.087+lift,.54,1.822,.921],
    [.423,.039,5.622,.801,.588],[-6.338,.228,4.371,.844,.716],[2.285,.228,4.353,.804,.71]];
  shadows.forEach(([x,y,z,w,d],i)=>{
    scratch.position.set(x,y,z); scratch.rotation.set(0,0,0);scratch.scale.set(w,1,d);scratch.updateMatrix();shadow.setMatrixAt(i,scratch.matrix);
  });
  cast.add(shadow);
  // One curled, cleft petal, instanced along the original paths.
  const driftPetal=new T.BufferGeometry(),petalVertices=[];
  for(const [height,r] of [[-1,.083],[-.565,.479],[.164,.902],[.715,1],[.98,.483]]){
    for(const u of [-1,-.53,0,.53,1]){
      const x=r*u;
      const curl=.62*x*x+.15*height*height+.236*u*height;
      const cleft=height>.9?.17*(1-Math.abs(u))**2:0;
      petalVertices.push(x+.1*height,curl,height-cleft-.12*x*x);
    }
  }
  driftPetal.setAttribute('position',new T.Float32BufferAttribute(petalVertices,3));
  driftPetal.setIndex(strips(5,5,false,1,1));
  driftPetal.computeVertexNormals();
  const petals=new T.InstancedMesh(driftPetal,new T.MeshLambertMaterial({side:T.DoubleSide}),44);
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
  const handle=new V(),gripPoint=[];
  function holdFlowers(shoulder,pole){
    handle.set(-.051,0,-.003).applyQuaternion(bouquet.quaternion).add(bouquet.position);
    reach(bL,shoulder,handle.toArray(gripPoint),pole,.22,.217);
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
      reach(gR,g1,[.084,.891,.258],[.455,.63,.337],.238,.231);
      bouquet.position.set(-.012,.891+.006*sway,.203);
      bouquet.rotation.set(.236,.047*tilt,-.075+.034*sway);
      holdFlowers(b0,[-.457,.618,.312]);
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
      bouquet.position.set(bx,by,.304);bouquet.rotation.set(.32,.058*tilt,.332+.096*sway);
      holdFlowers(b0,[-.684,.669,.091]);
      reach(gR,g1,[groom.position.x+.146,.742+.005*tilt,.135],[groom.position.x+.293,.737,.008],.238,.231);
    }
    spark1.position.set(side?.047:-.035,1.751+.033*tilt,.052);
    spark2.position.set(side?-.057:.073,1.818+.032*sway,.067);
    spark1.rotation.z=-.186+.09*sway;spark2.rotation.z=.316+.078*tilt;
    for(const change of changes)change(t,posing);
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
  const focus=world(-3.023,1+lift,.704);
  let reduced=false;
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
    // A long lens can frame both faces from across the road. Use the
    // image scale for portrait detail, keeping a band to avoid flicker.
    const {position:eye,fov}=ctx.camera;
    const close=cast.visible||flowers.visible;
    const span2=close?((eye.x-focus[0])**2+(eye.y-focus[1])**2+(eye.z-focus[2])**2)
      *Math.tan((fov||50)*PI/360)**2:Infinity;
    detail.visible=flowers.visible&&(d2<13.1**2||quality===2&&span2<(detail.visible?3.1:2.8)**2);
    if(bloom.visible)frameFlowers(ctx.camera);
    bloom.geometry=d2<(quality?24:16)**2?crown:farCrown;
    pebbles.geometry=d2<(quality?23:13)**2?roundedStones:d2<(quality?31:22)**2?simpleStones:distantStones;
    softbox.value=.155+.595*(ctx.night||0);
    if(cast.visible){
      const distant=studio!=='wed'&&span2>(reduced?5.2:6)**2;
      if(distant!==reduced){
        reduced=distant;
        for(const {g,fine,coarse} of ranges)g.setDrawRange(distant?fine:0,distant?coarse:fine);
      }
      elapsed=t;poseAt(t)
    }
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
