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
      uCar:{value:root.position},uTurn:{value:turn},uNeedle:{value:needle},
      uSleeve:{value:new T.Vector2(1,0)},uGaze:{value:V(1,0,1)},uSpeech:{value:0}},
    side:T.DoubleSide, toneMapped:false, fog:false,
    vertexShader:[
      '#include <common>', '#include <logdepthbuf_pars_vertex>',
      'attribute vec4 coat; varying vec4 vCoat; varying vec3 vP,vN,vEye;',
      'uniform mat4 uNeedle; uniform vec3 uCar,uGaze; uniform vec2 uTurn,uSleeve; uniform float uSpeech; void main(){',
      'vec4 q=vec4(position,1.0); vec3 n=normal; vCoat=coat;',
      'if(coat.a>7.5){',
      // The lower lip is part of the existing head batch. Its throw
      // tapers to zero at the corners. Let the chin follow the jaw.
      ' if(coat.a>=12.){',
      '  float open=(coat.a-12.)*uSpeech;',
      '  q.yz+=vec2(-.011,.0049)*open; vCoat.a=9.;',
      ' }else if(coat.a==9.)q.y-=.0045*uSpeech*(1.-smoothstep(-.111,-.046,q.y));',
      ' mat2 glance=mat2(uGaze.x,-uGaze.y,uGaze.y,uGaze.x);',
      ' vec2 pivot=vec2(-.799,-.086);',
      ' q.xz=pivot+glance*(q.xz-pivot); n.xz=glance*n.xz;',
      ' if(coat.a>9.5&&coat.a<10.5)q.y=.011+(q.y-.011)*uGaze.z;',
      ' if(coat.a>10.5&&coat.a<11.5)vCoat.a=2.;',
      // Subtract steering progressively, reaching full cancellation at the elbow.
      '}else if(coat.a>6.5){',
      ' mat2 undo=mat2(uSleeve.x,-uSleeve.y,uSleeve.y,uSleeve.x);',
      ' float b=clamp((coat.a-6.75)*2.,0.,1.);',
      ' q.xy=mix(q.xy,undo*q.xy,b); n.xy=mix(n.xy,undo*n.xy,b); vCoat.a=4.;',
      '}else if(coat.a>5.5)q=uNeedle*q;',
      'vN=mat3(modelMatrix)*n; vec4 wp=modelMatrix*q;',
      'vec3 local=wp.xyz-uCar; vP=vec3(dot(local.xz,uTurn*vec2(1.,-1.)),local.y,dot(local.xz,uTurn.yx));',
      'vEye=cameraPosition-wp.xyz; gl_Position=projectionMatrix*modelViewMatrix*q;',
      '#include <logdepthbuf_vertex>',
      '}'
    ].join('\n'),
    fragmentShader:[
      '#include <logdepthbuf_pars_fragment>',
      'varying vec4 vCoat; varying vec3 vP,vN,vEye; uniform sampler2D uGrain;',
      'uniform vec3 uSun; uniform vec2 uTurn; uniform float uLow;',
      // Two continuous bands follow the dashboard and the curved window
      // ledge. Integrate each thread over its pixel footprint, then use
      // the average coverage when the needle spacing becomes subpixel.
      'float coverage(float d,float halfWidth,float footprint){',
      ' vec2 u=(vec2(halfWidth,-halfWidth)-d)/max(footprint,.00003)+.5;',
      ' return clamp(u.x,0.,1.)-clamp(u.y,0.,1.);',
      '}',
      'vec3 topstitch(vec3 cloth,float mark){',
      ' bool door=mark<0.;',
      ' float s=door?(vP.z+.768)/.01:(vP.x+1.30)/.0105;',
      ' float t=door?-mark:-vP.y;',
      ' float dx=fwidth(s),dy=fwidth(t),radius=door?.285:.324;',
      ' float dash=coverage(abs(fract(s+.5)-.5),radius,dx);',
      ' dash=mix(dash,2.*radius,smoothstep(.36,1.,dx));',
      ' float row=door?.034:.407;',
      ' if(s<-.48||s>(door?114.48:179.48))return cloth;',
      ' float a=coverage(abs(t-row),door?.001:.00077,dy);',
      ' float b=coverage(abs(t-row-(door?.006:.015)),.00095,dy);',
      ' if(!door&&s<95.5)b=0.;',
      ' vec3 fibre=mix(vec3(.405,.289,.201),vec3(.569,.417,.291),a);',
      ' return mix(cloth,fibre,dash*(a+b));',
      '}',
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
      ' if(k<0.||(k>.1&&k<.4))C=topstitch(C,k);',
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
      ' else if(k>7.5&&k<8.5){',
      '  float lobe=1.-abs(dot(N,normalize(vec3(.28,.86,-.32)))-.65);',
      '  outC*=.96+.17*silk;',
      '  outC+=vec3(.035,.021,.016)*pow(max(.0,lobe),8.)*(.42+.58*beam)+.009*f*f;',
      ' }else if(k>8.5&&k<9.5){',
      '  vec2 cheek=(vP.yz+vec2(.029,.155))*vec2(22.,20.);',
      '  float blush=1.-smoothstep(.21,1.21,dot(cheek,cheek));',
      '  outC*=vec3(1.022,1.-.21*blush,1.-.126*blush);',
      '  float temple=smoothstep(-.03,.081,vP.y+.38*(vP.z+.145));',
      '  float chin=1.-smoothstep(-.144,-.071,vP.y);',
      '  outC*=(1.-.155*temple)*(1.-.34*chin);',
      '  outC+=vec3(.051,.023,.015)*f*f+.009*pow(s,12.);',
      ' }else if(k>9.5){outC+=.041*pow(s,15.);}',
      ' else {outC=C;}',
      ' gl_FragColor=vec4(outC,1.0);',
      ' #include <colorspace_fragment>',
      '}'
    ].join('\n')
  });

  const colors=new Map();
  function color(c){if(!colors.has(c))colors.set(c,new T.Color(c));return colors.get(c);}
  // A ring of shared vertices for each bevel step, including the two
  // flat caps. Keep the curved silhouette of the seats and mirrors, but
  // don't tessellate a 3 mm switch like a 20 cm headrest.
  function bevelPanel(w,h,d,r){
    r=min(r,.499*w,.499*h);
    const b=min(.25*r,.23*d,.0048),a=w*.5-r,c=h*.5-r,z=d*.5-b;
    const steps=r<.006?2:r<.018?3:r<.06?4:5,bevel=b<.0027?1:2;
    const count=4*(steps+1),row=bevel+1,front=(2*row-1)*count;
    const p=[],n=[],tri=[];
    for(let s=0;s<2*row;s++){
      const side=s<row?-1:1,theta=HALF*(s<row?s-bevel:s-row)/bevel;
      const nz=sin(theta),radial=cos(theta),radius=r-b+radial*b;
      for(let k=0;k<4;k++)for(let j=0;j<=steps;j++){
        const phi=HALF*(k+j/steps),x=cos(phi),y=sin(phi);
        p.push((k===0||k===3?a:-a)+radius*x,(k<2?c:-c)+radius*y,side*z+b*nz);
        n.push(x*radial,y*radial,nz);
      }
      if(s)for(let j=0;j<count;j++){
        const v=(s-1)*count+j,u=(s-1)*count+(j+1)%count;
        tri.push(v,u,v+count,v+count,u,u+count);
      }
    }
    for(let i=1;i<count-1;i++)tri.push(0,i+1,i,front,front+i,front+i+1);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
    g.setIndex(tri);
    return g;
  }
  const assemblies=[];
  function assembly(group=root,mat=new T.Matrix4(),batch=null){
    if(!batch){batch={group,p:[],n:[],c:[],ind:[]};assemblies.push(batch);}
    const frame=(...p)=>assembly(group,mat.clone().multiply(pose(...p)),batch);
    function add(g,c,k=0,m=null) {
      const transform=m?mat.clone().multiply(m):mat;
      if(typeof renderer!=='undefined'&&renderer?.software&&typeof canvasRidePart==='function'&&!(g=canvasRidePart(g)))return;
      g.applyMatrix4(transform);
      const p=g.getAttribute('position'),n=g.getAttribute('normal'),base=batch.p.length/3;
      const baseColor=Array.isArray(c)?null:color(c),lip=g.getAttribute('lip'),modes=Array.isArray(k);
      for(let i=0;i<p.count;i++) {
        batch.p.push(p.getX(i),p.getY(i),p.getZ(i));
        batch.n.push(n.getX(i),n.getY(i),n.getZ(i));
        const rgb=baseColor||c[i];
        batch.c.push(rgb.r,rgb.g,rgb.b,lip?12+lip.getX(i):modes?k[i]:k);
      }
      const index=g.getIndex();
      if(index)for(let i=0;i<index.count;i++)batch.ind.push(base+index.getX(i));
      else for(let j=0;j<p.count;j++)batch.ind.push(base+j);
      g.dispose();
    }
    function box(x,y,z,w,h,d,c,k=0,r=0){
      const g=r?bevelPanel(w,h,d,r):new T.BoxGeometry(w,h,d);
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
      // A 4 mm key ring does not need the circumference of a steering wheel.
      const steps=r<.01?16:r<.035?28:r<.07?36:56;
      add(new T.TorusGeometry(r,t,t<.006?6:9,max(8,Math.round(steps*l/TAU)),l),c,k,pose(x,y,z,0,0,a));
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
    rearView?.load();
    if(past===alumni)return;
    past=alumni;
    for(const [tex,draw] of [[booklet,drawGuide],[nav,drawNav]]){
      const {image}=tex,g=image.getContext('2d');
      g.save();draw(g,image.width,image.height,past);g.restore();
      tex.needsUpdate=true;
    }
  }

  // The painted backing doubles as the low-memory fallback.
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
  // The rear and wing mirrors share a strip of the actual approach. Each
  // texel is captured offline from the rear window, looking towards +Z.
  // No camera passes, canvas paints or texture uploads during driving.
  function roadGlass(){
    const plate=typeof RIDE_VIEWS!=='undefined'&&RIDE_VIEWS;
    if(!plate||tinyDevice||maxTex<1920)return null;
    const cells=plate.marks.map(([u,v,r])=>{
      const a=r*.0001,x=u*.01,z=v*.01,c=cos(a),s=sin(a);
      return {x,z,c,s,eyeX:x+1.73*s-.403*c,eyeZ:z+1.73*c+.403*s};
    });
    const uniforms={
      uRoadPlate:{value:null},uFrameMix:{value:-1},
      uPlateOffset:{value:new T.Vector4()},uFrom:{value:new T.Vector4()},uTo:{value:new T.Vector4()}
    };
    let loading=null;
    function load(){
      if(loading||uniforms.uRoadPlate.value||!plate.src)return;
      const image=loading=new Image();
      image.onload=()=>{
        if(loading!==image)return;
        loading=null;
        const tex=new T.Texture(image);
        tex.generateMipmaps=false;tex.minFilter=T.LinearFilter;
        tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true;
        uniforms.uRoadPlate.value=tex;
      };
      image.onerror=()=>{if(loading===image)loading=null};
      image.src=plate.src;
    }
    function release(){
      if(loading){loading.onload=loading.onerror=null;loading=null}
      uniforms.uFrameMix.value=-1;
      uniforms.uRoadPlate.value?.dispose();uniforms.uRoadPlate.value=null;
    }
    // Locate the vehicle in the same strip after a jump, a rewind or the
    // short edit. The weight is distance along the lane, not film time.
    function position(x,z,c,s){
      if(!uniforms.uRoadPlate.value)return;
      let first=0,fraction=0,best=Infinity;
      for(let j=0;j<cells.length-1;j++){
        const a=cells[j],b=cells[j+1],u=b.x-a.x,v=b.z-a.z;
        const px=x-a.x,pz=z-a.z,f=max(0,min(1,(u*px+v*pz)/(u*u+v*v)));
        const dx=px-f*u,dz=pz-f*v,d=dx*dx+dz*dz;
        if(d<best){first=j;fraction=f;best=d}
      }
      const next=first+1;
      uniforms.uFrameMix.value=fraction;
      uniforms.uPlateOffset.value.set(first%12,11-Math.floor(first/12),next%12,11-Math.floor(next/12));
      const ex=x+1.73*s-.403*c,ez=z+1.73*c+.403*s;
      basis(uniforms.uFrom.value,cells[first],ex,ez,c,s);
      basis(uniforms.uTo.value,cells[next],ex,ez,c,s);
    }
    function basis(out,view,x,z,c,s){
      const dx=x-view.eyeX,dz=z-view.eyeZ;
      out.set(dx*view.c-dz*view.s,dx*view.s+dz*view.c,c*view.c+s*view.s,s*view.c-c*view.s);
    }
    function attach(mesh,side){
      const m=mesh.material;
      m.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,uniforms,{uSide:{value:side}});
        // Approximate depth with the road, shop fronts and distant canopy.
        // Project a ray into both captures before mixing. Guard each cell
        // to keep the next intersection out of the bilinear footprint.
        shader.fragmentShader=`
          uniform sampler2D uRoadPlate;
          uniform vec4 uPlateOffset,uFrom,uTo;
          uniform float uFrameMix,uSide;
          vec3 streetSample(vec2 cell,vec4 frame,vec2 ray,float inverseDepth){
            vec2 p=frame.xy*inverseDepth+vec2(frame.z*ray.x+frame.w,frame.z-frame.w*ray.x);
            vec2 st=.5+vec2(-.389711*p.x,.866025*ray.y)/max(.38,p.y);
            return texture2D(uRoadPlate,(cell+clamp(st,.013,.987))/12.).rgb;
          }
        `+shader.fragmentShader.replace('#include <map_fragment>',`
          #include <map_fragment>
          if(uFrameMix>=0.){
            vec2 uv=vMapUv,q=uv-.5;
            vec2 ray;
            float pane;
            if(uSide==0.){
              ray=vec2(q.x*1.53,q.y*.36-.016);
              float seat=smoothstep(.357,.382,uv.x)*(1.-smoothstep(.607,.638,uv.x));
              pane=smoothstep(.278,.304,uv.y)*(1.-smoothstep(.694,.722,uv.y));
              pane*=max(seat,smoothstep(.59,.637,uv.y));
              pane*=smoothstep(.011,.024,min(abs(uv.x-.253),abs(uv.x-.683)));
            }else{
              ray=vec2((.19+1.27*q.x)*uSide,q.y*.66-.064);
              pane=smoothstep(.177,.213,uv.x-.195*(q.y-.082)*(q.y-.082));
            }
            float invZ=min(.2,max(max(.022,abs(ray.x)*.098),-ray.y*.74));
            vec3 a=streetSample(uPlateOffset.xy,uFrom,ray,invZ);
            vec3 b=streetSample(uPlateOffset.zw,uTo,ray,invZ);
            vec3 street=mix(a,b,smoothstep(.08,.92,uFrameMix));
            street=street*vec3(.77,.84,.88)+vec3(.023,.035,.049);
            diffuseColor.rgb=mix(diffuseColor.rgb,street,pane*(1.-.64*dot(q,q)));
          }
        `);
      };
      m.customProgramCacheKey=()=> 'dut-road-glass';
    }
    return {load,release,position,attach};
  }
  const rearView=roadGlass();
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
    cabin.sheet([[-1.41,y,z],[.62,y,z],[.62,Y,Z],[-1.41,Y,Z]],dashSkin[i],i===3||i===4?.25:i===5||i===7?2:0);
  }
  cabin.box(-.412,-.359,-1.035,1.99,.017,.029,rubber);
  for(const x of [-.86,-.36,.14]) {
    const vent=cabin.frame(x,-.357,-.971,-HALF);
    vent.box(0,0,0,.386,.036,.004,rubber,1,.012);
    for(let j=-15;j<=15;j++){
      const a=j*.0118-.0012,b=a+.0024;
      vent.sheet([[a,-.0145,.0034],[b,-.0145,.0034],[b,.0145,.0034],[a,.0145,.0034]],'#41494a',1);
    }
  }
  for(let j=0;j<3;j++){
    cabin.box(.014,-.451-.015*j,-.745,.852,.004,.02,'#505b5f',2);
  }
  cabin.box(.13,-.484,-.727,.643,.0019,.009,'#bc9c72',2);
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
      const tick=(l,w)=>[x+l*cos(t)-w*sin(t),l*sin(t)+w*cos(t),.0347];
      cluster.sheet([tick(r,-.0007),tick(.056,-.0007),tick(.056,.0007),tick(r,.0007)],'#cedcce',5);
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
  wheel.name='方向盘';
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
  // A seated profile, visible in the bank and bus stop shots. The belt
  // runs from the left shoulder down to the buckle by the centre console.
  const driver=cabin.frame(-.799,0,0);
  const skin='#e4a17d',cheek='#d58769',hair='#32262a',cloth='#435e62',seam='#294349',denim='#2c3747';
  // One rolled cuff and a continuous sleeve. Keep the gold piping on
  // the same surface even at the steering limits. The weight of each
  // cross-section fades from elbow space to the turning wrist.
  function sleeve(k){
    const start=V(k*.222,-.194,.327),axis=V(k*.196,.039,.105).sub(start);
    const length=axis.length(),gold='#e6be82';
    const bands=[[0,.064,cloth],[.26,.063,cloth],[.47,.057,cloth],[.64,.052,cloth],
      [.78,.046,cloth],[.844,.044,cloth],[.855,.047,seam],[.872,.048,seam],[.95,.0455,seam],
      [.952,.0459,gold],[.964,.0456,gold],[.966,.045,seam],[.99,.044,seam],[1,.041,seam],
      [1,.012,'#1c3038']];
    const g=new T.LatheGeometry(bands.map(([t,r])=>new T.Vector2(r,t*length)),14);
    const matrix=new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),axis.normalize()));
    const dyes=[],weights=[];
    for(let i=0;i<g.attributes.position.count;i++){
      const [t,,c]=bands[i%bands.length],u=min(1,max(0,(.84-t)/.79));
      dyes.push(color(c));weights.push(6.75+.5*u*u*(3-2*u));
    }
    s.add(g,dyes,weights,matrix.setPosition(start));
  }
  // The back of the hand fans out from the wrist. Split the final
  // ring into four closed webs and wrap the fingers around the actual
  // rim. The smaller joints sit closer together on the little finger.
  function steeringHand(k){
    const grip=s.frame(0,0,0,0,0,k*.36),pos=[],indices=[],dyes=[];
    function vertex(x,y,z,shade){
      pos.push(k*x,y,z);
      dyes.push(color(skin).clone().multiplyScalar(shade));
      return dyes.length-1;
    }
    function join(a,b,opening=false){
      for(let i=0;i<a.length;i++){
        if(opening&&i>=18&&i<23)continue;
        const j=(i+1)%a.length;
        indices.push(a[i],b[i],a[j],a[j],b[i],b[j]);
      }
    }
    const edges=[.04,.019,.0001,-.0191,-.036];
    let palm,thumb;
    for(const [x,y,z,w,h,tilt,spread,opening] of [
      [.193,-.048,.126,.025,.021,.04,0],[.195,-.035,.105,.026,.02,.07,0],
      [.193,-.021,.084,.029,.019,.195,.093],[.191,-.011,.062,.034,.021,.24,.236],
      [.193,-.004,.044,.039,.02,.342,.44,true],[.199,0,.029,.04,.014,.482,.76],
      [.2084,0,.0178,.04,.0102,.609,1]
    ]){
      const ring=[];
      for(let j=0;j<26;j++){
        const i=j<13?j:25-j,f=min(3,Math.floor(i/3)),u=(i-f*3)/3;
        const a=TAU*(j+.5)/26,v=edges[f]+(edges[f+1]-edges[f])*u;
        const yy=y+w*cos(a)*(1-spread)+v*spread;
        const ridge=i%3?.926:.39;
        const r=h*(sin(a)*(1-spread*spread)+(j<13?1:-1)*spread*spread*ridge);
        const shade=.976-.128*spread*spread*(i%3?0:1)-.153*(j>=13)-.096*(1-spread);
        ring.push(vertex(x+cos(tilt)*r-spread*yy*yy/.366,yy,z+sin(tilt)*r,shade));
      }
      if(palm){
        if(opening)thumb=palm.slice(18,24).concat(ring.slice(18,24).reverse());
        join(palm,ring,opening);
      }else{
        const wrist=vertex(.193,-.052,.132,.81);
        for(let i=0;i<ring.length;i++)indices.push(ring[i],ring[(i+1)%ring.length],wrist);
      }
      palm=ring;
    }
    for(let f=0;f<4;f++){
      const j=3*f,half=(edges[f]-edges[f+1])/2,mid=edges[f]-half;
      let prev=palm.slice(j,j+4).concat(palm.slice(22-j,26-j));
      const length=[2.97,3.126,2.935,2.58][f];
      for(const [t,scale] of [[.126,1],[.278,.948],[.405,1],[.556,.94],[.7,.921],[.816,.883],[.927,.747],[.978,.45]]){
        const a=.962+t*length,ring=[];
        for(let j=0;j<8;j++){
          const q=TAU*(j+.5)/8,side=sin(q);
          const y=mid+cos(q)*half*scale+(.001-.0008*f)*t;
          const r=.0303+half*side*scale;
          const shade=.96-.179*(1-side)-.09*abs(cos(q))-.058*(t===.405||t===.7);
          ring.push(vertex(.183+r*sin(a)-y*y/.366,y,r*cos(a),shade));
        }
        join(prev,ring);prev=ring;
      }
      const a=.962+length,id=vertex(.183+.03*sin(a)-mid*mid/.366,mid,.03*cos(a),.87);
      for(let j=0;j<8;j++)indices.push(prev[j],id,prev[(j+1)%8]);
    }
    // Roll the opposing thumb along its tangent from an opening on
    // the inner palm, so no detached cylinder shows when looking down.
    const arc=[[.176,0,.047,.016],[.164,.002,.045,.015],[.156,.007,.036,.014],
      [.152,.013,.029,.014],[.151,.021,.019,.0135],[.151,.029,.009,.013],
      [.152,.034,.003,.0115],[.153,.038,-.001,.0075],[.154,.04,-.003,.004],[.154,.041,-.004,0]];
    for(let i=1;i<arc.length-1;i++){
      const [x,y,z,r]=arc[i],ring=[];
      const tangent=V(...arc[i+1]).sub(V(...arc[i-1])).normalize();
      const side=V(0,1,0).cross(tangent).normalize(),up=tangent.clone().cross(side);
      for(let j=0;j<12;j++){
        const t=TAU*(j+.5)/12;
        const v=V(x,y,z).addScaledVector(up,-r*cos(t)).addScaledVector(side,r*sin(t));
        ring.push(vertex(v.x,v.y,v.z,.948-.084*cos(t)));
      }
      join(thumb,ring);thumb=ring;
    }
    const tip=vertex(...arc[arc.length-1].slice(0,3),.88);
    for(let i=0;i<12;i++)indices.push(thumb[i],tip,thumb[(i+1)%12]);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setIndex(indices);g.computeVertexNormals();
    grip.add(g,dyes,1);
    grip.frame(k*.142,.033,.014,-.536,-k*.724,0).oval(0,0,0,.007,.009,.003,'#f8c1ae',1,8);
  }
  driver.oval(0,-.424,-.032,.203,.272,.153,cloth,4,20);
  driver.oval(0,-.253,-.059,.218,.098,.114,cloth,4,16);
  driver.rod([0,-.209,-.062],[0,-.057,-.081],.06,'#cf8969',1,22,.048);
  const collar=driver.frame(0,-.149,-.069,-.08);
  collar.rod([0,-.033,0],[0,.011,0],.097,seam,4,32,.08);
  collar.rod([0,-.019,0],[0,.009,0],.094,cloth,4,32,.082);
  collar.rod([0,.002,0],[0,.004,0],.086,'#c49a63',4,32,.085);
  const head=driver.frame(0,.004,-.086,.025);
  // Concentrate loops along the cheek, nose and moving lips. The same
  // profile positions the smile so it hugs the jaw even in a side view.
  const axis=V(0,0,0);
  const bell=(x,y,w,h)=>Math.exp(-(x*x/(w*w)+y*y/(h*h)));
  const jawLift=y=>{const j=-y/.146-.21;return .5*(j+Math.sqrt(j*j+.016))};
  const faceWidth=y=>.116*(1-.46*jawLift(y))*Math.sqrt(max(0,1-(y/.146)**2));
  function profileDepth(x,y,front){
    const j=jawLift(y);
    let z=-.082*j*j-.119*front*(1-.185*j)*Math.sqrt(max(0,1-(y/.146)**2));
    if(front<=0)return z;
    const tip=.008*bell(x,y+.022,.014,.012)+.005*bell(x,y+.011,.011,.024);
    const cheek=.0048*bell(abs(x)-.064,y+.032,.03,.024);
    const smile=.0027*bell(x,y+.058,.036,.018);
    return z-front*(tip+cheek+smile);
  }
  const face=new T.BufferGeometry(),verts=[],faces=[],columns=48;
  const rows=[-145,-142,-136,-128,-117,-107,-96,-85,-75,-68,-62,-56,-50,-43,-36,-31,
    -27,-23,-19,-14,-7,1,9,18,29,41,54,69,84,99,112,124,134,141,145];
  for(const mm of rows){
    const y=mm*.001,w=faceWidth(y),base=verts.length/3;
    for(let i=0;i<columns;i++){
      const u=i*TAU/columns,phi=u-.54*sin(u),x=w*sin(phi);
      verts.push(x,y+.272*max(0,-.072-y),profileDepth(x,y,cos(phi)));
      if(base){
        const a=base+i,b=base+(i+1)%columns;
        faces.push(a-columns,a,b-columns,b-columns,a,b);
      }
    }
  }
  const top=verts.length/3-columns;
  for(let i=1;i<columns-1;i++)faces.push(0,i,i+1,top,top+i+1,top+i);
  face.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  face.setIndex(faces);face.computeVertexNormals();head.add(face,skin,9);
  // A continuous swept hairline. The temple turns above the ear and the
  // nape wraps under the bun, with a few fine highlights following the part.
  const crown=new T.BufferGeometry(),points=[0,.174,.014],indices=[];
  const scalp=(u,v,lift=0)=>{
    const phi=v*(1.574-.598*cos(u)-.126*sin(2*u)+.028*cos(5*u));
    const t=u+.228*(1-v);
    const depth=sin(phi)*(.13+lift+.0014*cos(17*t-5*v));
    return [depth*sin(t),.014+(.16+lift)*cos(phi),.014-depth*cos(t)*1.109]
  };
  for(let i=1;i<=13;i++)for(let j=0;j<44;j++){
    const a=points.length/3,b=1+(i-1)*44+(j+1)%44;
    points.push(...scalp(j*TAU/44,i/13,i===13?-.032:i===12?-.003:0));
    if(i===1)indices.push(0,b,a);else indices.push(a-44,b-44,a,b-44,b,a)
  }
  crown.setAttribute('position',new T.Float32BufferAttribute(points,3));
  crown.setIndex(indices);crown.computeVertexNormals();head.add(crown,hair,8);
  head.oval(0,.042,.141,.068,.075,.055,hair,8,22);
  // A small magnolia clasp picks up the enamel pendant on the mirror.
  head.pipe([[.038,.117,.103],[.078,.081,.121],[.094,.032,.117],[.079,-.003,.086]],
    .0024,'#d0a168',11,7,11);
  const clasp=head.frame(.089,.048,.139,.06,-1.79,.18);
  for(let i=0;i<5;i++)clasp.frame(0,0,0,0,0,i*TAU/5)
    .oval(0,.01,0,.0058,.011,.0036,'#fff0d8',11,8);
  clasp.oval(0,0,-.003,.006,.006,.006,'#e0ad5a',11,10);
  // Follow the sculpted cheek instead of laying a flat smile over it.
  function smile(top,bottom,c){
    const p=[],flex=[],tri=[];
    for(let i=0;i<=16;i++){
      const t=i/8-1,x=t*.033,weight=1-t*t;
      for(const [h,d,amount] of [top,bottom]){
        const y=-.054-(.008-h)*weight;
        const z=profileDepth(x,y,Math.sqrt(1-(x/faceWidth(y))**2));
        p.push(x,y,z-.0007-d*weight);flex.push(weight*amount);
      }
      const j=2*i;
      if(i)tri.push(j-2,j,j-1,j-1,j,j+1);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('lip',new T.Float32BufferAttribute(flex,1));
    g.setIndex(tri);g.computeVertexNormals();head.add(g,c,9);
  }
  const upper=[.0007,.0015,0],lower=[-.0017,.0013,1],teeth=[.0005,.0013,.187];
  smile([.0045,0,0],upper,'#aa4e4a');
  smile(upper,teeth,'#ffdfc2');
  smile(teeth,lower,'#713839');
  smile(lower,[-.0055,-.0006,1],'#da7768');
  for(const k of [-1,1]){
    head.oval(k*.11,-.016,.001,.016,.032,.021,skin,9,14);
    head.oval(k*.124,-.013,.001,.004,.018,.011,cheek,9,9);
    head.pipe([[k*.121,-.021,.014],[k*.125,-.004,.014],[k*.124,.006,0],
      [k*.122,-.002,-.012],[k*.124,-.012,-.008]],.0033,'#efac87',9,6,10);
    head.oval(k*.124,-.017,-.007,.004,.008,.005,skin,9,8);
    head.oval(k*.119,-.038,.002,.0054,.006,.006,'#bd8746',11,9);
    head.oval(k*.123,-.039,.002,.0052,.0052,.0052,'#fff0d5',11,10);
    const eye=head.frame(k*.052,.004,-.106,0,-.538*k);
    eye.oval(0,0,0,.0192,.0123,.0037,'#ffeadb',10,12);
    eye.oval(0,0,-.0022,.0106,.0119,.0036,'#462c27',10,12);
    eye.oval(-k*.001,.0007,-.0048,.0068,.0089,.0018,'#211a20',10,10);
    eye.oval(k*.004,.005,-.0066,.0024,.0024,.0017,'#fff5e9',10,8);
    eye.pipe([[-k*.014,.006,-.001],[0,.0125,-.004],[k*.013,.009,-.002],
      [k*.02,.011,0]],.0019,hair,10,5,7);
    head.pipe([[k*.03,.033,-.112],[k*.051,.037,-.104],[k*.069,.03,-.091]],.0026,hair,8,6,6);
    const lock=new T.CatmullRomCurve3([[.074,.106,-.074],[.103,.068,-.056],
      [.111,.034,-.036],[.114,.002,-.027],[.107,-.025,-.022]].map(([x,y,z])=>V(k*x,y,z)));
    const wave=new T.TubeGeometry(lock,16,.013,9,false);
    for(let i=0;i<=16;i++){
      const base=lock.getPointAt(i/16),scale=1-.981*(i/16)**1.87;
      for(let j=0;j<=9;j++){
        const h=10*i+j,p=axis.fromBufferAttribute(wave.attributes.position,h);
        p.sub(base).multiplyScalar(scale).add(base);
        wave.attributes.position.setXYZ(h,p.x,p.y,p.z);
      }
    }
    head.add(wave,hair,8);
    // A finer wisp rests against the temple instead of a straight cut.
    head.pipe([[k*.081,.091,-.069],[k*.108,.061,-.048],[k*.112,.027,-.024],
      [k*.115,.009,-.021],[k*.111,-.014,-.023]],.0021,'#443031',8,6,13);
    for(let j=0;j<7;j++){
      const path=[];
      for(let l=0;l<7;l++)path.push(scalp(k*(.48+.176*j+l*.206),.853-.078*j+.019*l,.00115));
      head.pipe(path,.00061,j%2?'#61413a':'#4e3934',8,5,11);
    }
    driver.rod([k*.092,-.612,-.026],[k*.118,-.563,-.43],.104,denim,4,14,.078);
    driver.oval(k*.118,-.567,-.427,.078,.079,.08,denim,4,12);
    driver.rod([k*.118,-.56,-.43],[k*.121,-.974,-.58],.078,denim,4,12,.048);
    driver.oval(k*.121,-1,-.618,.065,.062,.115,'#493938',0,10);
    const shoulder=[k*.177,-.236,-.067],elbow=[k*.222,-.441,-.232];
    driver.oval(...shoulder,.082,.081,.082,cloth,4,12);
    driver.rod(shoulder,elbow,.083,cloth,4,14,.065);
    driver.oval(...elbow,.065,.064,.066,cloth,4,12);
    sleeve(k);steeringHand(k);
  }
  const driverBelt=[[-.234,-.138,.063],[-.167,-.17,-.091],[-.119,-.235,-.166],
    [-.028,-.337,-.19],[.072,-.454,-.183],[.161,-.566,-.13],[.22,-.657,-.05]];
  driver.ribbon(driverBelt,driverBelt.map(([x,y,z])=>[x-.034,y-.032,z]),'#252d34',4);
  driver.pipe(driverBelt,.002,'#586064',4,5,12);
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
  // Sweep one continuous cross-section per side. Its dark gasket, inset
  // piping and padded cloth meet edge to edge even at grazing angles.
  function windscreenPillar(points){
    const arc=new T.CatmullRomCurve3(points.map(p=>V(...p)));
    const profile=[[-56,0,rubber],[-55,13,ink],[-50,28,ink],[-45,37,'#303339'],
      [-43,38,rubber],[-42,45,'#665f57'],[-40,50,'#a49c8b'],[-36,54,flax],
      [-32,56,'#e1d5bf'],[-29,57,'#aaa28f'],[-28,56,'#807767'],[-27,57,'#c9bfa9'],
      [-18,60,'#e5d8bf'],[7,62,flax],[26,59,'#c9c0ae'],[35,55,'#c0b49f'],
      [40,50,'#978d80'],[43,40,'#685f55'],[44,37,rubber],[49,30,rubber],
      [55,13,ink],[56,0,ink],[47,-30,rubber],[0,-54,rubber],[-46,-31,rubber]];
    const n=profile.length,xyz=[],tri=[],col=[];
    for(let i=0;i<=24;i++){
      const p=arc.getPointAt(i/24),t=arc.getTangentAt(i/24);
      const inward=p.clone().negate().addScaledVector(t,p.dot(t)).normalize();
      const across=V().crossVectors(t,inward);
      for(let j=0;j<n;j++){
        const [x,y,c]=profile[j];
        const q=p.clone().addScaledVector(across,x*.001).addScaledVector(inward,y*.001);
        xyz.push(q.x,q.y,q.z);col.push(color(c));
        if(i){
          const a=(i-1)*n+j,b=(i-1)*n+(j+1)%n;
          tri.push(a,b,a+n,a+n,b,b+n);
        }
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setIndex(tri);g.computeVertexNormals();
    cabin.add(g,col,4);
  }
  windscreenPillar(pillar);
  const header=[[-1.41,.306,-.483],[-.99,.311,-.491],[-.417,.314,-.501],[.195,.309,-.488],[.411,.299,-.466],[.487,.284,-.428]];
  cabin.pipe(header,.033,rubber,1,10,18);
  cabin.pipe(header.map(([x,y,z])=>[x,y+.015,z+.024]),.041,flax,4,12,18);
  cabin.ribbon(header.map(([x,y,z])=>[x,y+.013,z]),header.map(([x,y,z])=>[x,.35,1.37]),flax,4);
  const visor=cabin.frame(.046,.322,-.331,.59,0);
  visor.box(0,0,0,.624,.148,.024,'#bfb7a6',4,.018);
  visor.box(0,0,.013,.602,.124,.008,'#d1c8b3',4,.012);
  visor.box(-.046,.002,.019,.197,.088,.005,'#c8bfae',4,.007);
  const sideTop=[[.478,.286,-.438],[.506,.295,-.339],[.521,.306,-.108],[.54,.312,.184],[.536,.312,.501],[.535,.298,.952],[.518,.283,1.34]];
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
  windscreenPillar(other(pillar));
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
  const leftWingFace=leftWing.decal(0,0,.017,.231,.133,.028,leftMirror);
  rearView?.attach(leftWingFace,-1);
  leftWing.rod([.007,-.053,-.032],[.162,-.119,.018],.022,ink,1,9);
  const shift=(dx,dy)=>ledge.map(([x,y,z])=>[x+dx,y+dy,z]);
  cabin.pipe(ledge,.016,rubber,1,9);
  cabin.ribbon(shift(.008,0),shift(-.073,-.005),ink,0);
  cabin.pipe(shift(-.073,-.018),.0148,ash,0,11);
  // Signed vertical distances to the ledge interpolate on each panel.
  cabin.ribbon(shift(-.077,-.018),shift(-.081,-.077),ash,[-.018,-.018,-.077,-.077]);
  cabin.pipe(shift(-.082,-.071),.0059,brass,2,8);
  cabin.ribbon(shift(-.086,-.076),shift(-.105,-.28),saddle,0);
  cabin.ribbon(shift(-.105,-.28),shift(-.092,-.77),ink,0);
  cabin.ribbon(shift(-.092,-.77),shift(-.121,-.865),carpet,4);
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
  const wingFace=wing.decal(0,.0002,.0224,.227,.132,.044,sideMirror);
  rearView?.attach(wingFace,1);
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
  const mirrorFace=mirror.decal(0,.001,.0218,.244,.065,.015,rearMirror);
  rearView?.attach(mirrorFace,0);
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

  let lastTime=null,swing=0,speed=0;
  function update(x,y,z,yaw,t,still=false,seat=0,velocity=0,bend=0,speech=0,look=0){
    root.position.set(x,y,z);
    root.rotation.y=yaw;
    cursor.position.set((dashX(x)/784-.5)*.273,.0002+(.5-dashZ(z)/380)*.132,.0161);
    cursor.rotation.z=yaw;cursor.visible=dashX(x)>324&&dashX(x)<758&&dashZ(z)>65&&dashZ(z)<358;
    const dt=t-(lastTime===null?t:lastTime);
    const steer=max(-.34,min(.34,bend*1.5));
    const target=max(-.134,min(.134,bend*velocity/2.64*.152));
    if(dt>0&&dt<.28){
      const n=Math.ceil(dt*80),h=dt/n;
      for(let j=0;j<n;j++){
        speed+=((target-swing)*44-speed*5.8)*h;
        swing+=speed*h;
      }
    } else if(dt<0||dt>=.28||lastTime===null) {
      swing=target;speed=0;
    }
    turn.set(cos(yaw),sin(yaw));
    rearView?.position(x,z,turn.x,turn.y);
    // Right dial reads the sampled road speed in km/h, even when seeking.
    needle.copy(pivot).multiply(sweep.makeRotationZ(-4.63*min(1,max(0,velocity)*3.6/180))).multiply(zero);
    wheel.rotation.z=steer;
    material.uniforms.uSleeve.value.set(cos(steer),sin(steer));
    const sway=still?0:1;
    const glance=sway*(.029*sin(t*.89)-.38*steer-.037*cos(t*1.69)-.342*look);
    material.uniforms.uSpeech.value=still?0:speech;
    const blink=min(1,abs((t+.347)%3.71-1.855)*10.4);
    material.uniforms.uGaze.value.set(cos(glance),sin(glance),still?1:.092+.908*blink);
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
    lastTime=t;
  }
  return {root,update,edition,release:rearView?.release};
}

