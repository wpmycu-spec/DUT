// Passenger-eye cabin. Coordinates in metres. +X right, -Z driving direction, +Y up.
// Mesh batches stay in the vehicle's frame. Canvas labels are created once, entirely offline.
async function buildRide(B,checkpoint) {
  const T=THREE, PI=Math.PI, TAU=PI*2, HALF=PI/2;
  const {sin,cos,abs,min,max}=Math;
  const root=new T.Group();
  root.name='凌水路 · 新生车厢';
  root.visible=false;
  B.add(root);

  let seed=241949;
  function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  function pose(x=0,y=0,z=0,rx=0,ry=0,rz=0){
    return new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ')).setPosition(x,y,z);
  }
  function texture(w,h,draw,color=true){
    const c=document.createElement('canvas');
    c.width=w;c.height=h;
    const g=c.getContext('2d');
    draw(g,w,h);
    const t=new T.CanvasTexture(c);
    if(color)t.colorSpace=T.SRGBColorSpace;
    t.anisotropy=4;
    return t;
  }
  function gradient(g,h,stops){
    const t=g.createLinearGradient(0,0,0,h);
    stops.forEach(([p,c])=>t.addColorStop(p,c));
    return t;
  }
  const grain=texture(192,192,(g,w,h)=>{
    const m=g.createImageData(w,h),d=m.data;
    for(let j=0;j<d.length;j+=4)d[j]=d[j+1]=d[j+2]=random()*255,d[j+3]=255;
    g.putImageData(m,0,0);
  },false);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  const sky=typeof uniforms==='undefined'?{}:uniforms;
  const cabinSun=sky.uSun||{value:V(.37,.84,-.46).normalize()};
  const turn=new T.Vector2(1,0),needle=new T.Matrix4();
  // Leather, rubber, brushed alloy, lacquer, woven linen and illuminated controls.
  // Project the campus sun through the glass in vehicle coordinates.
  // A turn moves the shadow of the A pillar across the dash and the seat.
  const material=new T.ShaderMaterial({
    uniforms:{uGrain:{value:grain},uSun:cabinSun,uLow:sky.uLow||{value:0},
      uCar:{value:root.position},uTurn:{value:turn},uNeedle:{value:needle}},
    side:T.DoubleSide, toneMapped:false, fog:false,
    vertexShader:[
      '#include <common>', '#include <logdepthbuf_pars_vertex>',
      'attribute vec4 coat; varying vec4 vCoat; varying vec3 vP,vN,vEye;',
      'uniform mat4 uNeedle; uniform vec3 uCar; uniform vec2 uTurn; void main(){',
      'vec4 q=vec4(position,1.0); if(coat.a>5.5)q=uNeedle*q;',
      'vCoat=coat; vN=mat3(modelMatrix)*normal; vec4 wp=modelMatrix*q;',
      'vec3 local=wp.xyz-uCar; vP=vec3(dot(local.xz,uTurn*vec2(1.,-1.)),local.y,dot(local.xz,uTurn.yx));',
      'vEye=cameraPosition-wp.xyz; gl_Position=projectionMatrix*modelViewMatrix*q;',
      '#include <logdepthbuf_vertex>',
      '}'
    ].join('\n'),
    fragmentShader:[
      '#include <logdepthbuf_pars_fragment>',
      'varying vec4 vCoat; varying vec3 vP,vN,vEye; uniform sampler2D uGrain;',
      'uniform vec3 uSun; uniform vec2 uTurn; uniform float uLow;',
      'float throughGlass(vec3 p){',
      ' vec3 l=vec3(dot(uSun.xz,uTurn*vec2(1.,-1.)),uSun.y,dot(uSun.xz,uTurn.yx));',
      ' float dz=.893*l.y-l.z;',
      ' vec3 q=p+l*max(0.,p.z-.893*p.y+.696)/max(.01,dz);',
      ' float pane=smoothstep(-.388,-.33,q.y)*(1.-smoothstep(.261,.319,q.y));',
      ' pane*=1.-smoothstep(.84,.935,abs(q.x+.403));',
      ' q=p+l*max(0.,.932-sign(l.x)*(p.x+.403))/max(.01,abs(l.x));',
      ' float side=smoothstep(-.271,-.209,q.y)*(1.-smoothstep(.239,.316,q.y));',
      ' side*=smoothstep(.035,.126,q.z-.893*q.y+.696)*smoothstep(.049,.142,abs(q.z-.452));',
      ' return max(pane*smoothstep(.01,.09,dz),side*(1.-smoothstep(1.09,1.29,q.z)));',
      '}',
      'void main(){',
      ' #include <logdepthbuf_fragment>',
      ' vec3 N=normalize(vN), V=normalize(vEye); if(dot(N,V)<0.)N=-N;',
      ' vec3 L=uSun; float sky=clamp(N.y*.5+.5,0.,1.);',
      ' float incidence=max(0.,dot(N,L)), f=clamp(1.0-dot(N,V),0.,1.);',
      ' float silk=texture2D(uGrain,vec2(vP.x+vP.y*.57,vP.z-vP.y*.82)*4.9).r-.5;',
      ' float k=vCoat.a; vec3 C=vCoat.rgb;',
      ' float beam=uLow>.5?.42:throughGlass(vP);',
      ' float openSky=.34+.66*smoothstep(-1.08,-.24,vP.y);',
      ' vec3 light=(vec3(.42,.465,.52)+vec3(.254,.293,.331)*sky)*openSky;',
      ' light+=vec3(.99,.827,.613)*incidence*beam;',
      ' vec3 outC=C*light; float s=max(dot(reflect(-L,N),V),0.)*(.66+.34*beam);',
      ' if(k<.5){outC*=1.+silk*.25;outC+=.010*f*f+.007*pow(s,8.);}',
      ' else if(k<1.5){outC+=.004*f*f;}',
      ' else if(k<2.5){outC*=.74+sky*.38+silk*.05;outC+=.064*f+.21*pow(s,33.);}',
      ' else if(k<3.5){outC+=vec3(.049,.072,.083)*f*f+.177*pow(s,45.);}',
      ' else if(k<4.5){outC*=.91+silk*.16;}',
      ' else {outC=C;}',
      ' gl_FragColor=vec4(outC,1.0);',
      ' #include <colorspace_fragment>',
      '}'
    ].join('\n')
  });

  const colors=new Map();
  function color(c){if(!colors.has(c))colors.set(c,new T.Color(c));return colors.get(c);}
  const assemblies=[];
  function assembly(group=root,mat=new T.Matrix4(),batch=null){
    if(!batch){batch={group,p:[],n:[],c:[],ind:[]};assemblies.push(batch);}
    const frame=(...p)=>assembly(group,mat.clone().multiply(pose(...p)),batch);
    function add(g,c,k=0,m=null) {
      const transform=m?mat.clone().multiply(m):mat;
      if(typeof renderer!=='undefined'&&renderer?.software&&typeof canvasRidePart==='function'&&!(g=canvasRidePart(g)))return;
      g.applyMatrix4(transform);
      const p=g.getAttribute('position'),n=g.getAttribute('normal'),base=batch.p.length/3;
      const rgb=color(c);
      for(let i=0;i<p.count;i++) {
        batch.p.push(p.getX(i),p.getY(i),p.getZ(i));
        batch.n.push(n.getX(i),n.getY(i),n.getZ(i));
        batch.c.push(rgb.r,rgb.g,rgb.b,k);
      }
      const index=g.getIndex();
      if(index)for(let i=0;i<index.count;i++)batch.ind.push(base+index.getX(i));
      else for(let j=0;j<p.count;j++)batch.ind.push(base+j);
      g.dispose();
    }
    function box(x,y,z,w,h,d,c,k=0,r=0){
      let g;
      if(!r)g=new T.BoxGeometry(w,h,d);
      else{
        const bevel=Math.min(r*.25,d*.23,.0048);
        const shape=rounded(w-2*bevel,h-2*bevel,max(.0001,r-bevel));
        g=new T.ExtrudeGeometry(shape,{depth:d-2*bevel,curveSegments:4,bevelEnabled:true,bevelSegments:2,bevelThickness:bevel,bevelSize:bevel});
        g.translate(0,0,-d*.5+bevel);
      }
      add(g,c,k,pose(x,y,z));
    }
    function oval(x,y,z,a,b,d,c,k=0,seg=16){
      add(new T.SphereGeometry(1,seg,Math.max(6,seg/2)).scale(a,b,d),c,k,pose(x,y,z));
    }
    function pipe(pts,r,c,k=1,n=7,sections=0){
      const path=new T.CatmullRomCurve3(pts.map(p=>V(...p)));
      add(new T.TubeGeometry(path,sections||Math.max(6,pts.length*3),r,n,false),c,k);
    }
    function rod(a,b,r,c,k=1,N=8,r2=r){
      const A=V(...a),D=V(...b).sub(A),len=D.length();
      const trans=new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),D.clone().normalize()));
      trans.setPosition(A.addScaledVector(D,.5));
      add(new T.CylinderGeometry(r2,r,len,N),c,k,trans);
    }
    function rim(x,y,z,r,t,c,k=2,a=0,l=TAU){
      add(new T.TorusGeometry(r,t,9,Math.max(8,Math.round(56*l/TAU)),l),c,k,pose(x,y,z,0,0,a));
    }
    function sheet(points,c,k=0){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
      g.setIndex(points.length===3?[0,1,2]:[0,1,2,0,2,3]);
      g.computeVertexNormals();
      add(g,c,k);
    }
    function ribbon(a,b,c,k=0) {
      for(let i=0;i<a.length-1;i++)sheet([a[i],a[i+1],b[i+1],b[i]],c,k);
    }
    function decal(x,y,z,w,h,r,map,opacity=1) {
      const g=new T.ShapeGeometry(rounded(w,h,r),6),p=g.getAttribute('position'),uv=g.getAttribute('uv');
      for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/w+.5,p.getY(i)/h+.5);
      g.applyMatrix4(mat.clone().multiply(pose(x,y,z)));
      const m=new T.MeshBasicMaterial({map,transparent:opacity<1,opacity,depthWrite:opacity===1,toneMapped:false,fog:false});
      const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;group.add(mesh);
      return mesh;
    }
    return {frame,add,box,oval,pipe,rod,rim,sheet,ribbon,decal};
  }
  function rounded(w,h,r) {
    r=min(w*.5,h*.5,r);const a=w*.5,b=h*.5;
    const s=new T.Shape();s.moveTo(-a+r,-b);
    s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);
    s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);
    s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r);
    s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b);
    return s;
  }
  const cabin=assembly();
  const ink='#222b30', rubber='#141b20', ash='#313b40', flax='#dacfb9';
  const alloy='#9ca9aa', brass='#bba381', saddle='#965f40', petrol='#204354';

  // Texture art uses only local typefaces and paths, including the magnolia enamel.
  function magnolia(g,x,y,s,cream='#fff0d9') {
    g.save();g.translate(x,y);g.scale(s,s);
    g.lineCap='round';g.lineJoin='round';g.strokeStyle='#d8b870';g.lineWidth=3.1;
    g.beginPath();g.moveTo(-56,47);g.quadraticCurveTo(-4,42,27,-27);g.stroke();
    for (const [tx,ty,a,k] of [[16,-18,.02,.7],[14,-14,.93,.58],[10,-12,-.67,.65],[-15,22,-.38,.88],[-15,22,-1.26,.79],[-15,22,.64,.8],[-15,24,.15,.77]]){
      g.save();g.translate(tx,ty);g.rotate(a);g.scale(k,k);
      g.beginPath();g.moveTo(0,0);g.bezierCurveTo(-9,-3,-22,-24,-5,-55);
      g.bezierCurveTo(21,-34,18,-10,0,0);g.fillStyle=cream;g.fill();g.lineWidth=1.2;g.stroke();g.restore();
    }
    g.restore();
  }
  const seal=texture(256,256,(g,w,h)=>{
    g.fillStyle='#214969';g.fillRect(0,0,w,h);
    g.strokeStyle='#dec68c';g.lineWidth=4;
    g.beginPath();g.arc(128,128,119,0,TAU);g.stroke();
    magnolia(g,135,119,1.48);
    g.fillStyle='#fcdea1';g.textAlign='center';g.font='bold 31px Georgia, serif';
    g.fillText('D U T',129,213);
  });
  if(checkpoint)await checkpoint(0.08);
  function drawGuide(g,w,h,alumni=false){
    g.fillStyle='#f8f1dc';g.fillRect(0,0,w,h);
    g.fillStyle=alumni?'#8e3636':'#1f4d72';g.fillRect(0,0,112,h);
    g.fillStyle='#a73e35';g.fillRect(113,0,8,h);
    g.fillStyle='#dbbd7c';g.fillRect(122,0,3,h);
    g.save();g.translate(66,550);g.rotate(-HALF);g.font='bold 18px Arial';
    g.fillStyle='#efe6c6';g.fillText('DALIAN    UNIVERSITY    OF    TECHNOLOGY',0,0);g.restore();
    g.fillStyle='#244a69';g.font='64px STXingkai, KaiTi, serif';g.fillText('大连理工大学',173,102);
    g.fillStyle='#174461';g.font='bold 89px "Microsoft YaHei",sans-serif';g.fillText(alumni?'凌水毕业纪念册':'新生报到指南',170,253);
    g.fillStyle='#8a4b34';g.font='24px Georgia';g.fillText(alumni?'LINGSHUI   /   CLASS ALBUM':'LINGSHUI   /   FRESHMAN GUIDE',178,315);
    g.fillStyle='#ae895b';g.fillRect(178,345,390,3);
    // The central school block and recessed wings.
    for(let j=-2;j<=2;j++){
      const x=519+145*j,y=404+abs(j)*25;
      g.fillStyle='#345e77';g.fillRect(x-73,y,146,588-y);
      g.fillStyle='#244e69';g.fillRect(x-74,y,148,6);
      for(let i=0;i<5;i++) for(let k=0;k<4;k++) {
        g.fillStyle=(i+k)%5===0?'#e2b876':'#c4d4ce';g.fillRect(x-61+26*i,y+17+31*k,16,20);
      }
    }
    g.fillStyle='#1b3b51';g.fillRect(447,531,144,57);
    g.fillStyle='#dccead';g.fillRect(437,526,164,8);
    magnolia(g,806,142,1.67,'#f7e5be');
  }
  const booklet=texture(900,588,drawGuide);
  // The small north-up navigator uses the same streets as the window view.
  // Draw the base once, then move a single decal instead of uploading a
  // 784×380 texture whenever the passenger turns their head.
  const dashX=x=>438+.691*x,dashZ=z=>-19+.651*z;
  if(checkpoint)await checkpoint(0.17);
  function drawNav(g,w,h,alumni=false){
    g.fillStyle='#192c37';g.fillRect(0,0,w,h);
    // All measurements below are game-space metres, never device GPS.
    g.lineCap='round';g.lineJoin='round';
    function stroke(points,col,width) {
      g.strokeStyle=col;g.lineWidth=width;g.beginPath();
      points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke();
    }
    const mapPoint=([x,z])=>[dashX(x),dashZ(z)];
    const visible=p=>p.some(([x,z])=>x> -244&&x<547&&z>17&&z<643);
    function area(p,color){
      g.fillStyle=color;g.beginPath();
      p.forEach(([x,z],i)=>i?g.lineTo(dashX(x),dashZ(z)):g.moveTo(dashX(x),dashZ(z)));
      g.closePath();g.fill()
    }
    area(world.bound,'#214145');
    for(const it of world.buildings)if(visible(it.p))area(it.p,'#375960');
    for(const rd of world.roads)if(rd.w>=2.4&&visible(rd.p)){
      const width=rd.id===641780209?lingshuiWidth:rd.w;
      stroke(rd.p.map(mapPoint),width>=6?'#668087':'#38505b',max(2,width*.47));
    }
    const path=[];
    for(let s=684;s>=9;s-=3){
      const p=entranceDrive(s,lingshuiSeat(s));
      path.push([dashX(p.x),dashZ(p.z)])
    }
    stroke(path,'#142d36',19);stroke(path,'#7fddc4',10);
    const [endX,endY]=path[path.length-1];
    g.fillStyle='#18343c';g.beginPath();g.arc(endX,endY,18,0,TAU);g.fill();
    g.fillStyle='#f4c078';g.beginPath();g.arc(endX,endY,12,0,TAU);g.fill();
    g.fillStyle='#11242e';g.fillRect(0,0,296,h);g.fillRect(0,0,w,44);
    g.fillStyle='#bacfd3';g.font='bold 17px Arial';g.fillText('D U T   /   L I N G S H U I',34,29);
    g.fillStyle='#79c6b7';g.font='bold 27px "Microsoft YaHei"';g.fillText(alumni?'校友返校':'新生报到',36,126);
    g.fillStyle='#edeede';g.font='bold 35px "Microsoft YaHei"';g.fillText('大连理工大学',33,187);
    g.fillStyle='#a0bbc4';g.font='24px "Microsoft YaHei"';g.fillText('凌水校区 · 西南门',36,228);
    stroke([[38,308],[244,308]],'#80c8b9',4);
    g.fillStyle='#d9d6be';g.font='bold 14px Arial';g.fillText('N',736,26);
    for(let i=0;i<4;i++)g.fillRect(640+10*i,28-4*i,5,6+4*i);
  }
  const nav=texture(784,380,drawNav);
  let past=false;
  // Repaint only the two physical props when switching stories. The
  // windscreen and door reflect these same textures.
  function edition(alumni){
    if(past===alumni)return;
    past=alumni;
    for(const [tex,draw] of [[booklet,drawGuide],[nav,drawNav]]){
      const {image}=tex,g=image.getContext('2d');
      g.save();draw(g,image.width,image.height,past);g.restore();
      tex.needsUpdate=true;
    }
  }

  // Small artistic mirror inserts avoid two extra world renders per frame.
  function mirrorGlass(interior) {
    const t=texture(768,288,(g,w,h)=>{
      g.fillStyle=gradient(g,h,[[0,'#698797'],[.31,'#abc7d3'],[.49,'#eee5c9'],[.62,'#749278'],[1,'#434b4e']]);
      g.fillRect(0,0,w,h);
      // Broken bands of canopy, road markings and trunks receding to a vanishing point.
      for(let i=0;i<160;i++){
        const u=i/160,x=357+(i%2===0?1:-1)*(44+386*u),y=131-u*91+random()*25,r=13+28*u;
        g.fillStyle='#526054';g.fillRect(x-1.5-4*u,y,3+9*u,32+118*u);
        for(let j=0;j<8;j++){
          const X=x+r*(random()-.5),Y=y+r*(random()-.5),R=r*(.46+random()*.58);
          g.fillStyle=['#405c53','#658069','#758966','#384e46','#a4ae79'][j%5];
          g.beginPath();g.arc(X,Y,R,0,TAU);g.fill();
        }
      }
      g.fillStyle=gradient(g,h,[[0,'#dce1cf'],[.52,'#acb7b3'],[1,'#46545e']]);
      g.beginPath();g.moveTo(312,144);g.lineTo(421,144);
      g.lineTo(855,307);g.lineTo(-20,307);g.closePath();g.fill();
      function line(x,y,X,Y,c,d){
        g.strokeStyle=c;g.lineWidth=d;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke();
      }
      line(419,146,776,308,'#d3d6cf',5);
      line(414,146,708,308,'#e4e5d3',3);
      for(const t of [.09,.22,.45,.88]){
        line(365-t*116,144+t*151,365-t*173,144+t*225,'#e8e8de',t*11);
        const x=424+445*t,y=148+149*t;
        line(x,y,x,y-234*t,'#b1b8b7',max(1,t*8));
        line(x,y-234*t,x-t*81,y-247*t,'#b1b8b7',max(1,t*8));
      }
      if(interior) {
        g.fillStyle='#4b504e';g.fillRect(0,0,w,84);g.fillRect(0,208,w,86);
        g.fillStyle='#303638';
        for(const x of [38,475]){g.beginPath();g.roundRect(x,110,245,240,38);g.fill();}
        g.fillStyle='#262d2e';g.fillRect(0,0,w,55);
        for(const x of [184,515])g.fillRect(x,0,23,h);
      } else {
        g.fillStyle='#587180';g.beginPath();g.moveTo(0,0);g.lineTo(156,0);
        g.quadraticCurveTo(96,109,192,288);g.lineTo(0,288);g.fill();
        g.fillStyle='#293f4b';g.fillRect(0,0,106,h);
      }
      const copy=document.createElement('canvas');copy.width=w;copy.height=h;
      copy.getContext('2d').drawImage(g.canvas,0,0);
      g.filter='blur(3.4px)';g.drawImage(copy,0,0);g.filter='none';
      const vign=g.createRadialGradient(395,127,55,379,130,423);
      vign.addColorStop(0,'#aacce315');vign.addColorStop(1,'#111e266b');
      g.fillStyle=vign;g.fillRect(0,0,w,h);
    });
    t.repeat.x=.87;t.offset.x=.06;
    return t;
  }
  const rearMirror=mirrorGlass(true),sideMirror=mirrorGlass(false);
  // The body of the car appears at the inner edge of each mirror. The
  // driver's insert shares the passenger insert's source pixels.
  const leftMirror=sideMirror.clone();
  leftMirror.repeat.x=-sideMirror.repeat.x;
  leftMirror.offset.x=1-sideMirror.offset.x;
  if(checkpoint)await checkpoint(0.28);
  const tweeter=texture(176,176,(g,w,h)=>{
    g.fillStyle='#1e272c';g.fillRect(0,0,w,h);
    for(let j=0;j<18;j++){
      const r=j*4.87,n=max(1,Math.floor(r*1.21));
      for(let i=0;i<n;i++){
        const u=TAU*i/n+(j%2)*.08;
        g.fillStyle=j===16?'#758288':'#657071';
        g.beginPath();g.arc(88+r*cos(u),88+r*sin(u),1.49,0,TAU);g.fill();
      }
    }
  });

  // Sculpted dashboard with a stitched brow, slim brightwork and defroster vents.
  const profile=[
    [-.41,-1.174],[-.36,-1.044],[-.365,-.858],[-.385,-.773],
    [-.412,-.739],[-.431,-.737],[-.441,-.756],[-.494,-.757],
    [-.512,-.721],[-.589,-.686],[-.663,-.695],[-.754,-.796],[-1.35,-.92]
  ];
  const dashSkin=['#313a3f',ink,ash,ink,ink,alloy,rubber,alloy,saddle,saddle,'#5d4034',ink];
  for(let i=0;i<profile.length-1;i++){
    const [y,z]=profile[i],[Y,Z]=profile[i+1];
    cabin.sheet([[-1.41,y,z],[.62,y,z],[.62,Y,Z],[-1.41,Y,Z]],dashSkin[i],i===5||i===7?2:0);
  }
  cabin.box(-.412,-.359,-1.035,1.99,.017,.029,rubber);
  for(const x of [-.86,-.36,.14]) {
    const vent=cabin.frame(x,-.357,-.971,-HALF);
    vent.box(0,0,0,.386,.036,.004,rubber,1,.012);
    for(let j=0;j<31;j++)vent.box((j-15)*.0118,0,.0024,.002,.029,.002,'#41494a',1);
  }
  for(let j=0;j<3;j++){
    cabin.box(.014,-.451-.015*j,-.745,.852,.004,.02,'#505b5f',2);
  }
  cabin.box(.13,-.484,-.727,.643,.0019,.009,'#bc9c72',2);
  for(let j=0;j<180;j++){
    const x=-1.30+j*.0105;
    cabin.box(x,-.407,-.743,.0068,.0012,.0021,'#b9a389',4);
    if(j>95)cabin.box(x,-.422,-.736,.0068,.0012,.0019,'#93866c',4);
  }
  // Lower windshield, parked wipers, and a narrow glimpse of the painted hood.
  cabin.sheet([[-1.32,-.418,-1.15],[.556,-.418,-1.15],[.555,-.565,-1.55],[-1.31,-.565,-1.55]],'#4a6775',3);
  cabin.box(-.36,-.374,-1.081,1.95,.017,.042,ink,1);
  for (const x of [-.936,-.242]) {
    cabin.rod([x,-.366,-1.067],[x+.26,-.358,-1.069],.006,ash);
    cabin.rod([x+.084,-.36,-1.08],[x+.593,-.346,-1.073],.005,rubber);
    cabin.box(x+.254,-.355,-1.071,.058,.013,.011,ink,1);
  }
  // Passenger's guide, envelope and a brass paper clip lying on the dash.
  const guide=cabin.frame(.132,-.348,-.892,-1.346,.174);
  guide.box(-.005,-.007,-.027,.244,.162,.032,'#192229',1,.005);
  const envelope=guide.frame(-.006,-.006,-.006,0,0,-.041);
  envelope.box(0,0,0,.238,.162,.005,'#c2ae8a',4,.002);
  envelope.box(0,.003,.0033,.229,.152,.002,'#f1e2c2',4);
  guide.box(0,0,-.0008,.214,.142,.0055,'#e7d6b1',4,.003);
  guide.box(0,0,.0022,.215,.143,.001,'#324d64',1);
  const cover=guide.decal(0,0,.0031,.214,.142,.0015,booklet);
  guide.pipe([[-.087,.073,-.003],[-.088,.075,.004],[-.088,.048,.0046],[-.085,.045,.0046],[-.082,.048,.0046],[-.082,.069,.0046]],.00095,'#c5a772',2,6,18);

  // Virtual images of the guide in the sloping windshield and near window.
  // The virtual copy sits beyond the glass, so a passenger leaning toward
  // the right window gets the corresponding parallax. The road and the
  // wedding remain clear. No full-window overlay or second scene render.
  {
    const source=cover.geometry,uv=source.attributes.uv,p=source.attributes.position;
    const xyz=[],tex=[],tint=[],indices=[];
    for(const [nx,ny,nz,h,opacity] of [[0,-.893,1,.696,.061],[1,.179,0,-.535,.031]]){
      const start=xyz.length/3;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        const d=2*(x*nx+y*ny+z*nz+h)/(nx*nx+ny*ny+nz*nz);
        xyz.push(x-nx*d,y-ny*d,z-nz*d);
        tex.push(uv.getX(i),uv.getY(i));
        tint.push(.91,.98,1,opacity*(.66+.34*uv.getY(i)));
      }
      for(const i of source.index.array)indices.push(start+i);
    }
    const reflected=new T.BufferGeometry();
    reflected.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    reflected.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
    reflected.setAttribute('color',new T.Float32BufferAttribute(tint,4));
    reflected.setIndex(indices);
    const m=new T.MeshBasicMaterial({map:booklet,vertexColors:true,transparent:true,
      side:T.DoubleSide,depthWrite:false,toneMapped:false,fog:false});
    m.forceSinglePass=true;
    root.add(new T.Mesh(reflected,m));
  }

  // Dashboard instrument hood and an understated, non-interactive route display.
  cabin.oval(-.81,-.372,-.908,.302,.149,.171,ink,0,25);
  if(checkpoint)await checkpoint(0.39);
  const panel=[-.811,-.321,-.789,-.13,.02];
  const cluster=cabin.frame(...panel);
  const pivot=pose(...panel).multiply(pose(.111,0,.034)),zero=pivot.clone().invert(),sweep=new T.Matrix4();
  cluster.box(0,0,0,.42,.162,.051,ink,0,.056);
  cluster.box(0,0,.027,.395,.139,.008,'#131e24',3,.052);
  for(const k of [-1,1]){
    const x=k*.111;
    cluster.rim(x,0,.033,.057,.0015,'#899996',2,-.74,4.63);
    for(let j=0;j<19;j++){
      const t=-.74+4.63*j/18,r=j%3?.054:.05;
      cluster.rod([x+r*cos(t),r*sin(t),.034],[x+.056*cos(t),.056*sin(t),.034],.0007,'#cedcce',5,4);
    }
    const angle=k>0?PI+.74:PI-.265;
    cluster.rod([x,0,.034],[x+.045*cos(angle),.045*sin(angle),.034],.00145,'#ec8953',k>0?6:5,6,.00089);
    cluster.rod([x,0,.032],[x,0,.037],.0047,'#8b9190',2,10,.0037);
    for(let j=0;j<3;j++)cluster.box(.008*k,-.009+j*.006,.032,.012,.0017,.001,'#859a9a',5);
  }
  cabin.box(-.424,-.395,-.81,.223,.058,.057,ink,1,.013);
  const screen=cabin.frame(-.424,-.314,-.769,-.109,-.067);
  screen.box(0,0,-.008,.296,.155,.033,rubber,1,.013);
  screen.box(0,0,.009,.293,.151,.004,'#728082',2,.011);
  screen.box(0,0,.012,.288,.147,.004,'#10191f',3,.009);
  screen.decal(0,.0002,.0147,.273,.132,.006,nav);
  const navFrame=new T.Group();
  navFrame.applyMatrix4(pose(-.424,-.314,-.769,-.109,-.067));
  root.add(navFrame);
  // Batch the pointer and the dark outline to keep the cabin draw budget.
  const cursorGeometry=new T.BufferGeometry(),xy=[],rgb=[];
  for(const [size,z,c] of [[1.37,-.0005,'#113349'],[1,0,'#fff9d9']]){
    const colour=new T.Color(c);
    for(const [x,y] of [[0,.0105],[-.0068,-.0067],[0,-.0044],[.0068,-.0067]]){
      xy.push(size*x,size*y,z);rgb.push(colour.r,colour.g,colour.b);
    }
  }
  cursorGeometry.setAttribute('position',new T.Float32BufferAttribute(xy,3));
  cursorGeometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  cursorGeometry.setIndex([0,1,2,0,2,3,4,5,6,4,6,7]);
  const cursor=new T.Mesh(cursorGeometry,new T.MeshBasicMaterial({vertexColors:true,fog:false,toneMapped:false}));
  cursor.name='凌水路 · 导航指针';navFrame.add(cursor);

  if(checkpoint)await checkpoint(0.47);
  const wheel=new T.Group();
  root.add(wheel);
  wheel.position.set(-.799,-.334,-.596);
  cabin.rod([-.799,-.361,-.757],[-.799,-.334,-.603],.062,rubber,1,16,.049);
  wheel.rotation.x=-.252;
  const s=assembly(wheel);
  s.rim(0,0,0,.183,.021,'#1e2428',0);
  s.rim(0,0,.015,.18,.0021,'#8f7657',4);
  s.rim(0,0,0,.183,.0215,'#343c3f',0,.397,.84);
  s.rim(0,0,0,.183,.0215,'#343c3f',0,PI-1.237,.84);
  s.oval(0,-.004,.015,.092,.079,.035,ink,0,25);
  for(const k of [-1,1]){
    const sp=s.frame(.112*k,0,-.003,0,0,k*.085);
    sp.box(0,0,0,.129,.075,.038,ink,0,.016);
    sp.box(.001,-.026,.021,.107,.009,.006,alloy,2,.003);
    sp.box(.002,.005,.023,.065,.038,.007,rubber,1,.007);
    for(let j=-1;j<=1;j++){
      sp.box(.003+.018*j,.005,.026,.0145,.028,.004,'#333c42',1,.002);
      sp.box(.003+.018*j,.005,.0288,.007,.0018,.001,'#acc1c1',2);
    }
  }
  s.rim(0,0,.05,.0208,.0027,alloy,2);
  s.box(0,-.109,0,.059,.096,.032,ash,1,.011);
  for(const side of [-1,1]){
    const arm=x=>[-.799+side*x,-.326+x*.156,-.685+x*.085];
    cabin.rod(arm(.049),arm(.164),.008,ash,1);
    cabin.rod(arm(.131),arm(.18),.013,rubber,1,10,.011);
    cabin.rod(arm(.155),arm(.159),.0134,'#83898b',2,10);
  }

  // The bank and the bus stop pass on the driver's side. Continue the cabin
  // all the way across that window so turning the head cannot reveal a gap.
  if(checkpoint)await checkpoint(0.55);
  // Upholstery, twin headrest posts and the stitched inner bolster.
  const seat=cabin.frame(-.799,-.022,.019);
  seat.box(0,-.419,.169,.496,.696,.149,'#744f3d',0,.093);
  seat.box(0,.077,.172,.316,.196,.144,saddle,0,.067);
  seat.box(0,-.731,-.014,.483,.107,.433,saddle,0,.053);
  for(const side of [-1,1]){
    const x=side*.096;
    seat.rod([x,-.089,.161],[x,-.009,.161],.006,alloy,2,10);
    seat.box(side*.196,-.436,.097,.097,.521,.073,saddle,0,.035);
    seat.pipe([[side*.166,-.661,.0598],[side*.155,-.455,.0598],[side*.162,-.235,.0598]],.0021,'#c0966b',4,8);
    seat.box(side*.163,-.923,-.027,.042,.251,.37,ink,1);
    seat.box(side*.163,-1.041,-.057,.063,.028,.631,rubber,1);
  }
  // Close the footwells below the two doors. The raised transmission
  // tunnel meets the rear of the dashboard, with no road under the pedals.
  const carpet='#212427';
  cabin.box(-.403,-1.079,.064,1.91,.051,2.45,carpet,4);
  cabin.box(-.403,-.867,-.24,.297,.427,1.086,'#292e31',1);
  cabin.box(-.403,-.666,-.195,.264,.038,.909,'#55595a',2);
  cabin.box(-.403,-.649,-.402,.229,.017,.41,rubber,1);
  cabin.box(-.403,-.589,.043,.29,.152,.47,'#6c4839',0,.041);
  cabin.box(-.403,-.527,.043,.301,.057,.496,saddle,0,.022);
  const consolePad=cabin.frame(-.403,-.64,-.443,-HALF);
  consolePad.box(0,0,0,.156,.209,.009,'#878887',2,.032);
  consolePad.box(0,0,.004,.143,.195,.007,ink,3,.028);
  consolePad.rod([0,0,.007],[0,.021,.105],.022,rubber,1,12,.017);
  consolePad.box(0,.013,.11,.069,.089,.052,ash,0,.023);
  consolePad.box(0,.013,.134,.059,.072,.008,'#646d70',2,.019);
  for(const x of [-.87,-.694]){
    const brake=x<-.8;
    const pedal=cabin.frame(x,-.936,-.776,-.545);
    pedal.box(0,.098,-.051,.022,.224,.018,ash,1);
    pedal.box(0,0,-.022,.028,.038,.05,ink,1);
    pedal.box(0,0,0,brake?.11:.054,brake?.061:.102,.017,rubber,1);
    for(let i=-2;i<=2;i++)pedal.box(0,i*.011,.01,brake?.09:.041,.002,.003,'#45494c',1);
  }

  // Wide aperture and softly rounded A pillar. All borders are physical trim;
  // there is deliberately no transparent full-screen layer tinting the scenery.
  if(checkpoint)await checkpoint(0.64);
  const pillar=[[.548,-.366,-1.021],[.538,-.265,-.932],[.52,-.09,-.79],[.497,.091,-.649],[.484,.222,-.524],[.478,.286,-.438],[.5,.345,-.384]];
  cabin.pipe(pillar,.055,rubber,1,12,23);
  cabin.pipe(pillar.map(([x,y,z])=>[x-.017,y-.0007,z+.014]),.046,'#8a877d',4,12,23);
  cabin.pipe(pillar.map(([x,y,z])=>[x-.017,y-.003,z+.017]),.0441,'#c4bca9',4,12,23);
  cabin.pipe(pillar.map(([x,y,z])=>[x-.051,y,z+.027]),.003,'#8b8476',4);
  cabin.pipe([...pillar.slice(0,5).map(([x,y,z])=>[x+.016,y,z+.058]),[.507,.266,-.388],[.526,.308,-.282]],.010,'#21282a',1);
  const header=[[-1.41,.306,-.483],[-.99,.311,-.491],[-.417,.314,-.501],[.195,.309,-.488],[.411,.299,-.466],[.487,.284,-.428]];
  cabin.pipe(header,.033,rubber,1,10,18);
  cabin.pipe(header.map(([x,y,z])=>[x,y+.015,z+.024]),.041,flax,4,12,18);
  cabin.ribbon(header.map(([x,y,z])=>[x,y+.013,z]),header.map(([x,y,z])=>[x,.35,1.37]),flax,4);
  const visor=cabin.frame(.046,.322,-.331,.59,0);
  visor.box(0,0,0,.624,.148,.024,'#bfb7a6',4,.018);
  visor.box(0,0,.013,.602,.124,.008,'#d1c8b3',4,.012);
  visor.box(-.046,.002,.019,.197,.088,.005,'#c8bfae',4,.007);
  const sideTop=[[.485,.256,-.452],[.506,.295,-.339],[.521,.306,-.108],[.54,.312,.184],[.536,.312,.501],[.535,.298,.952],[.518,.283,1.34]];
  cabin.pipe(sideTop,.039,ink,1,10);
  cabin.pipe(sideTop.map(([x,y,z])=>[x-.02,y+.008,z]),.039,flax,4,12);
  const Bpost=[[.55,-.68,.437],[.545,-.243,.433],[.533,.08,.46],[.516,.264,.484],[.486,.321,.487]];
  cabin.pipe(Bpost,.081,rubber,1,12,15);
  cabin.pipe(Bpost.map(([x,y,z])=>[x-.037,y,z]),.065,'#bbb6aa',4,12,15);
  const belt=cabin.frame(.432,.075,.472,0,-HALF);
  belt.box(0,0,-.011,.088,.15,.034,'#726e68',1,.023);
  belt.box(0,.013,.011,.079,.052,.019,rubber,1,.011);
  belt.box(0,.015,.022,.055,.014,.008,alloy,2,.004);
  belt.sheet([[-.025,.019,.026],[.024,.02,.026],[-.109,-.556,.144],[-.163,-.557,.144]],'#3c4144',4);


  // Passenger door, two parallel stitch lines, recessed pull and tweeter.
  if(checkpoint)await checkpoint(0.71);
  const ledge=[[.565,-.351,-1.019],[.582,-.267,-.831],[.594,-.247,-.554],[.599,-.247,-.183],[.60,-.25,.073],[.591,-.233,.388],[.579,-.234,.594],[.581,-.233,1.38]];
  const other=(pts,dx=0,dy=0)=>pts.map(([x,y,z])=>[-.806-x+dx,y+dy,z]);
  cabin.pipe(other(pillar),.055,rubber,1,12,23);
  cabin.pipe(other(pillar,.023),.044,'#b0ac9e',4,12,23);
  cabin.pipe(other(sideTop),.047,flax,4,12);
  cabin.pipe(other(Bpost),.08,'#b0ac9e',4,12);
  cabin.pipe(other(ledge),.022,rubber,1,9);
  cabin.ribbon(other(ledge),other(ledge,.075,-.041),ink,0);
  cabin.ribbon(other(ledge,.075,-.041),other(ledge,.086,-.193),ash,0);
  cabin.ribbon(other(ledge,.086,-.193),other(ledge,.089,-.7),saddle,0);
  cabin.ribbon(other(ledge,.089,-.7),other(ledge,.104,-.865),carpet,4);
  cabin.pipe(other(ledge,.087,-.163),.008,alloy,2);
  const latch=cabin.frame(-1.303,-.342,-.401,0,HALF,.017);
  latch.box(0,0,0,.242,.075,.021,rubber,1,.024);
  latch.box(.008,.006,.017,.167,.023,.023,alloy,2,.009);
  latch.box(-.009,-.189,.038,.512,.053,.131,'#513d34',0,.021);
  latch.box(-.009,-.157,.047,.507,.029,.118,ash,0,.013);
  for(let j=-1;j<=1;j++)latch.box(j*.042,-.139,.071,.032,.013,.027,rubber,1);
  const leftWing=cabin.frame(-1.532,-.162,-.658,.009,.579,.001);
  leftWing.box(0,0,-.013,.247,.146,.058,rubber,1,.038);
  leftWing.decal(0,0,.017,.231,.133,.028,leftMirror);
  leftWing.rod([.007,-.053,-.032],[.162,-.119,.018],.022,ink,1,9);
  const shift=(dx,dy)=>ledge.map(([x,y,z])=>[x+dx,y+dy,z]);
  cabin.pipe(ledge,.016,rubber,1,9);
  cabin.ribbon(shift(.008,0),shift(-.073,-.005),ink,0);
  cabin.pipe(shift(-.073,-.018),.0148,ash,0,11);
  cabin.ribbon(shift(-.077,-.018),shift(-.081,-.077),ash,0);
  cabin.pipe(shift(-.082,-.071),.0059,brass,2,8);
  cabin.ribbon(shift(-.086,-.076),shift(-.105,-.28),saddle,0);
  cabin.ribbon(shift(-.105,-.28),shift(-.092,-.77),ink,0);
  cabin.ribbon(shift(-.092,-.77),shift(-.121,-.865),carpet,4);
  // Keep both rows of stitching against the curved upper door trim.
  for(let j=0,k=1;j<115;j++){
    const z=-.768+j*.010;
    while(ledge[k][2]<z)k++;
    const a=ledge[k-1],b=ledge[k],u=(z-a[2])/(b[2]-a[2]);
    const x=a[0]+u*(b[0]-a[0]),y=a[1]+u*(b[1]-a[1]);
    cabin.box(x-.0789,y-.034,z,.002,.00128,.00535,'#bdae8d',4);
    cabin.box(x-.0793,y-.040,z,.002,.0012,.00535,'#ac9d83',4);
  }
  if(checkpoint)await checkpoint(0.78);
  const pull=cabin.frame(.499,-.325,-.362,.0,-HALF,.039);
  pull.box(0,0,0,.275,.084,.024,rubber,1,.028);
  pull.box(-.001,.001,.013,.258,.071,.006,'#4f5c5f',2,.026);
  pull.box(-.001,.001,.017,.241,.059,.007,'#162024',1,.023);
  pull.box(-.011,.008,.027,.163,.024,.022,alloy,2,.009);
  pull.box(.069,.01,.029,.019,.029,.016,'#536166',1,.004);
  pull.box(.07,.013,.04,.009,.003,.002,'#b4533f',5);
  const speaker=cabin.frame(.489,-.31,-.614,-.095,-1.44,-.1);
  speaker.rod([0,0,-.021],[0,0,-.001],.052,ink,1,32,.049);
  speaker.rim(0,0,0,.046,.0035,alloy,2);
  speaker.decal(0,0,.001,.091,.091,.0455,tweeter);
  // Right mirror, asymmetric housing, leading edge and the narrow lower indicator.
  const wing=cabin.frame(.772,-.166,-.662,.029,-.811,-.026);
  cabin.sheet([[.526,-.282,-.927],[.55,-.165,-.815],[.584,-.25,-.607],[.567,-.279,-.698]],ink,1);
  cabin.rod([.595,-.267,-.724],[.747,-.227,-.727],.026,rubber,1,13,.023);
  wing.box(0,0,-.032,.257,.153,.086,petrol,3,.059);
  wing.box(0,.001,.004,.251,.15,.031,rubber,1,.055);
  wing.box(0,-.001,.019,.236,.139,.006,'#596466',2,.049);
  wing.decal(0,.0002,.0224,.227,.132,.044,sideMirror);
  wing.box(.043,-.072,-.009,.124,.005,.010,'#ded7bd',2,.002);

  // Rear seat with a terracotta carry-on, telescopic handle, zips and campus baggage tag.
  cabin.box(-.39,-.363,1.16,1.87,.63,.195,'#545656',0,.083);
  for(const x of [-.81,.122]){
    cabin.box(x,.01,1.091,.328,.235,.155,'#343c3d',0,.059);
    for(const k of [-1,1])cabin.rod([x+k*.096,-.18,1.136],[x+k*.096,-.062,1.136],.009,alloy,2);
  }
  if(checkpoint)await checkpoint(0.85);
  const bag=cabin.frame(.301,-.269,.693,-.03,-2.63,.04);
  bag.box(0,0,0,.325,.515,.214,'#a4583c',3,.052);
  bag.box(0,0,.029,.332,.52,.027,'#5d4335',1,.053);
  bag.box(0,.004,.083,.319,.499,.096,'#be704c',3,.049);
  for(let j=-3;j<=3;j++) {
    bag.box(j*.035,0,.129,.018,.4,.009,'#d88758',3,.009);
  }
  for(const k of [-1,1])bag.rod([.086*k,.244,-.036],[.086*k,.347,-.036],.011,'#b8b5a6',2);
  bag.box(0,.354,-.036,.216,.041,.048,ink,1,.016);
  bag.rod([-.076,.345,-.011],[-.11,.209,.144],.0027,'#50372b');
  const tag=bag.frame(-.112,.165,.149,-.11,0,-.176);
  tag.box(0,0,0,.087,.116,.008,petrol,3,.008);
  tag.decal(0,.012,.0048,.063,.063,.0315,seal);
  tag.box(0,-.033,.005,.049,.004,.001,'#dfc493',2);

  // Rearview mirror with a braided magnolia pendant. The pendant pivots at its hook.
  cabin.rod([-.418,.283,-.548],[-.395,.246,-.563],.0175,rubber,1,13);
  const mirror=cabin.frame(-.399,.246,-.527,.055,.11,-.015);
  mirror.box(0,0,0,.261,.08,.037,'#23292a',1,.023);
  mirror.box(0,0,.018,.253,.074,.007,'#171e1f',1,.019);
  mirror.decal(0,.001,.0218,.244,.065,.015,rearMirror);
  mirror.box(.003,-.036,.020,.021,.009,.011,rubber,1,.003);
  mirror.box(.082,-.034,.022,.005,.0019,.0017,'#85b497',5);

  if(checkpoint)await checkpoint(0.89);
  const charm=new T.Group();
  root.add(charm);
  charm.position.set(-.365,.205,-.525);
  charm.rotation.order='YXZ';
  const token=assembly(charm);
  for(const k of [-1,1]){
    token.rod([.011*k,.024,-.012],[.001*k,-.084,.001],.00108,'#83422e',4,6);
    token.rod([.001*k,-.09,.001],[.004*k,-.108,.001],.00086,brass,2,6);
  }
  token.oval(0,-.086,0,.0047,.0057,.0047,'#d7af59',2,10);
  token.oval(0,-.095,0,.0031,.004,.0031,'#812b22',3,10);
  token.rim(0,-.112,0,.0045,.0011,'#c6a059',2);
  token.rod([0,-.139,-.003],[0,-.139,.003],.0258,'#b88f4a',2,40);
  token.rim(0,-.139,.003,.0252,.0016,'#e3c482',2);
  token.decal(0,-.139,.0036,.048,.048,.024,seal);
  token.oval(0,-.168,0,.0029,.0044,.0029,'#853b2e',3,9);
  for(let i=0;i<6;i++){
    const u=(i-2.5)*.0012;
    token.rod([u*.39,-.17,0],[u,-.196+.0017*sin(i*4),.001*cos(i)],.00083,i%2?'#8c4435':'#a3472e',4,5);
  }

  // Static surfaces, steering wheel and pendant each share one geometry buffer.
  if(checkpoint)await checkpoint(0.94);
  for(const batch of assemblies){
    if(!batch.p.length)continue;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(batch.p,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(batch.n,3));
    g.setAttribute('coat',new T.Float32BufferAttribute(batch.c,4));
    g.setIndex(batch.ind);
    g.computeBoundingSphere();
    const mesh=new T.Mesh(g,material);
    mesh.castShadow=false;mesh.receiveShadow=false;mesh.frustumCulled=false;
    batch.group.add(mesh);
    batch.p=batch.n=batch.c=batch.ind=null;
  }

  let lastTime=null,lastYaw=0,steer=0,swing=0,speed=0;
  function update(x,y,z,yaw,t,still=false,seat=0,velocity=0){
    root.position.set(x,y,z);
    root.rotation.y=yaw;
    cursor.position.set((dashX(x)/784-.5)*.273,.0002+(.5-dashZ(z)/380)*.132,.0161);
    cursor.rotation.z=yaw;cursor.visible=dashX(x)>324&&dashX(x)<758&&dashZ(z)>65&&dashZ(z)<358;
    const dt=t-(lastTime===null?t:lastTime);
    const diff=yaw-lastYaw;
    let rate=0;
    if(dt>0&&dt<.28){
      rate=max(-1.5,min(1.5,Math.atan2(sin(diff),cos(diff))/dt));
      steer+=(rate*.33-steer)*(1-Math.exp(-dt*5.1));
      const target=max(-.134,min(.134,rate*.152));
      const n=Math.ceil(dt*80),h=dt/n;
      for(let j=0;j<n;j++){
        speed+=((target-swing)*44-speed*5.8)*h;
        swing+=speed*h;
      }
    } else if(dt<0||dt>=.28||lastTime===null) {
      steer=0;swing=0;speed=0;
    }
    turn.set(cos(yaw),sin(yaw));
    // Right dial reads the sampled road speed in km/h, even when seeking.
    needle.copy(pivot).multiply(sweep.makeRotationZ(-4.63*min(1,max(0,velocity)*3.6/180))).multiply(zero);
    wheel.rotation.z=steer;
    const sway=still?0:1;
    charm.rotation.y=.456+sway*(.055*sin(t*1.17)+swing*.3);
    charm.rotation.z=sway*(swing+.009*sin(t*3.08));
    charm.rotation.x=sway*(.022*sin(t*2.43)+.009*cos(t*3.85));
    // Pan with seat movement and cornering. Make the small chassis motion
    // a function of road position, so it settles while the car is stopped.
    const jitter=.005*sin(.79*x+.357*z)*min(1,velocity/7);
    const shift=sway*(jitter+.045*steer);
    sideMirror.offset.x=.065+shift+sway*.263*seat;
    leftMirror.offset.x=.935+shift+sway*.145*seat;
    rearMirror.offset.x=.065+shift+sway*.247*seat;
    lastTime=t;lastYaw=yaw;
  }
  return {root,update,edition};
}

