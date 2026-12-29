// 书阳路。西南门的缓弯、主楼和伯川之间的花槽、东侧的林荫段共用一条测线。
// Shovelled banks sit against walls or railings. Shallow caps share the
// profile of the ledge below them. Keep this mesh separate from the solid
// batches so a season change also removes its silhouette from the shadow map.
function westGateSnow(B){
  if(typeof solidMat==='undefined'||typeof B.tick!=='function')return null;
  const tiles=new Map();
  function tile(f,x,z){
    const [u,v]=f.pt(x,z),key=Math.floor((u+12)/51)+'/'+Math.floor((v+20)/51);
    if(!tiles.has(key))tiles.set(key,{points:[],colors:[],indices:[]});
    return tiles.get(key);
  }
  function put(g,f,x,y,z,c){
    const i=g.points.length/3;
    g.points.push(...f.wp([x,y,z]));
    g.colors.push(c,c+9,c+17,MM.lawn);
    return i;
  }
  function stitch(g,a,b,n){
    for(let j=0;j<n-1;j++,a++,b++)g.indices.push(a,a+1,b,b,a+1,b+1);
  }
  // Both the width of the windward lip and its height vary in metres,
  // without consuming random numbers from any of the placement streams.
  function cap(f,x,y,z,w,d,h=.072){
    const g=tile(f,x,z),n=Math.max(3,Math.ceil(w/(d<.18?.492:.415))),p=f.x+f.z*.52+x-1.21*z;
    const edge=Math.min(w*.173,h*.764),flank=Math.min(d*.247,h*.895);
    for(let i=0;i<=n+2;i++){
      const u=i===0?-w/2:i===n+2?w/2:(w-2*edge)*((i-1)/n-.5);
      const k=p+u,crest=h*(.973+.127*Math.sin(2.893*k)+.079*Math.cos(6.28*k));
      const a=g.points.length/3;
      for(const j of [-2,-1,0,1,2]){
        const end=!i||i===n+2,lip=Math.abs(j)===2,ripple=Math.cos(7.3*k+j*.799);
        const du=u+(end?Math.sign(u)*h*.126:0);
        const v=Math.sign(j)*(d*.5+(lip?h*(.153+.074*ripple):-flank));
        const height=typeof y==='function'?y(du,v):y;
        const rise=end||lip?h*(-.128+.111*ripple):crest*(j?.78+.071*ripple:1);
        put(g,f,x+du,height+rise,z+v,end||lip?191:j?220:232);
      }
      if(i)stitch(g,a-5,a,5);
    }
  }
  // Rounded deposits follow the upper shell of an oval lamp or a saddle.
  function hood(f,x,y,z,rx,ry,rz,h=.064){
    const g=tile(f,x,z),n=12,a=put(g,f,x,y+ry+h,z,231);
    for(let i=0;i<n;i++){
      const t=i*Math.PI*2/n,u=Math.cos(t),v=Math.sin(t);
      const bend=.058*Math.sin(3*t+f.x+z)+.022*Math.cos(5*t);
      put(g,f,x+rx*.71*u,y+ry*.724+h*(.84+bend),z+rz*.71*v,226);
      put(g,f,x+rx*(1+bend*.34)*u,y+ry*(.184+bend*2),z+rz*(1+bend*.34)*v,196);
      const l=a+1+2*i,r=a+1+2*((i+1)%n);
      g.indices.push(a,r,l,l,r,r+1,l,r+1,l+1);
    }
  }
  // The two polygonal kiosk roofs have opposite winding. Trace one
  // continuous rim around each so no joints open at the angled corners.
  function roof(f,outline,y){
    const g=tile(f,0,0),p=outline.slice(),edge=[];
    if(p[0][0]>p[1][0])p.reverse();
    for(let i=0;i<p.length;i++){
      const [x,z]=p[i],[u,v]=p[(i+1)%p.length],n=Math.ceil(Math.hypot(u-x,v-z)/.28);
      for(let j=0;j<n;j++)edge.push([x+(u-x)*j/n,z+(v-z)*j/n]);
    }
    const c=put(g,f,0,y+.124,0,226);
    edge.forEach(([x,z],i)=>{
      const h=.093+.012*Math.cos(x*3.039+z)+.014*Math.sin(z*5.293+x+f.z);
      put(g,f,.91*x,y+h+.021,.91*z,230);
      put(g,f,1.006*x,y+h*.79,1.006*z,223);
      put(g,f,1.03*x,y+h*.313,1.03*z,210);
      put(g,f,1.025*x,y-.014,1.025*z,183);
      const l=c+1+4*i,r=c+1+4*((i+1)%edge.length);
      g.indices.push(c,l,r);
      stitch(g,l,r,4);
    });
  }
  // A swept side has a steeper face and a scalloped toe. The tips dip
  // below the local paving, including on the falling approach from the north.
  function bank(f,x,z,w,d,h,a=0){
    const q=f.frame(x,z,a),g=tile(q,0,0),n=Math.max(6,Math.ceil(w/.184));
    const p=q.x*1.73+q.z*.937;
    for(let i=0;i<=n;i++){
      const t=i/n,u=(t-.5)*w,k=p+u;
      const ridge=Math.sqrt(t*(1-t)*4)*(.819+.169*Math.cos(4.37*k)+.149*Math.sin(11.83*k)+.083*Math.sin(22*k));
      const b=g.points.length/3;
      for(const [v,r] of [[-.55,0],[-.349,.51],[-.171,.861],[.049,1],[.278,.719],[.383,.252],[.571,0]]){
        const dx=u+.027*Math.sin(8.31*k+5.28*v);
        const dz=d*(v*(.26+ridge*.787)+.059*Math.sin(5.684*k+v)+.083*Math.sin(11.975*k+2*v));
        const height=h*ridge*r*(.964+.102*Math.sin(19.91*k+6*v));
        put(g,q,dx,q.g(dx,dz)+height-(r&&i&&i<n?0:.015),dz,Math.round(177+52*r));
      }
      if(i)stitch(g,b-7,b,7);
    }
  }
  function finish(){
    const parts=[];
    for(const {points,colors,indices} of tiles.values()){
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
      g.setAttribute('finish',new THREE.Uint8BufferAttribute(colors,4,true));
      g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
      const normals=Int16Array.from(g.attributes.normal.array,x=>Math.round(x*32767));
      g.setAttribute('normal',new THREE.BufferAttribute(normals,3,true));
      const mesh=new THREE.Mesh(g,solidMat);
      mesh.visible=false;mesh.name='西南门 · 檐雪与路缘积雪';mesh.layers.enable(2);
      parts.push(mesh);B.add(mesh);
    }
    tiles.clear();
    B.tick((t,dt,ctx)=>{
      const active=ctx.season===3&&!ctx.indoor,range=visualOptions.conserve?19:quality===0?27:49;
      for(const m of parts){
        const {center,radius}=m.geometry.boundingSphere;
        // Keep a visible bank through small reversals at the draw limit.
        // Season and indoor changes still clear the shadow caster at once.
        const reach=radius+range+(m.visible?3:0);
        m.visible=active&&dist2(ctx.x,ctx.z,center.x,center.z)<reach*reach;
      }
    });
  }
  return {cap,hood,bank,roof,finish};
}
// All surface markings sample the same DEM as the tyres and the walker.
function buildShuyang(B,checkpoint){return assembleInStages(assembleShuyang(B),checkpoint)}
function* assembleShuyang(B){
  const route=B.data.roads.find(r=>r.id===31159412);
  if(!route)return;
  const line=route.p, PI=Math.PI, HALF=PI/2, TAU=PI*2, both=[-1,1];
  const halfW=8.85,snow=westGateSnow(B);
  const white='#f3eee1', amber='#eab957', cream='#f4f0e8';
  const cobalt='#155280', blue='#205d88', nightBlue='#244960';
  const zinc='#aab5b5', graphite='#384349', black='#30353a';
  const surfaces=typeof surfaceColors==='undefined'?{}:surfaceColors;
  const road=surfaces.asphalt?'asphalt':'road',walk=surfaces.pinkwalk?'pinkwalk':'path';
  const paving=surfaces.squaretile?'squaretile':'paving';
  const well=surfaces.treewell?'treewell':'dirt',rose=surfaces.rose?'rose':walk;
  let seed=31159412;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const blendRadius=i=>Math.min(5,.4*(line[i][0]-line[i-1][0]),.4*(line[i+1][0]-line[i][0]));
  // Give the pavement the very same tangent change as the tree pits and
  // kerb. The join at the end of the fork is vertex 3 of way 31159412.
  if(typeof uniforms!=='undefined'&&uniforms.uWestTurn&&line.length>4){
    const [x,z]=line[3],[l,a]=line[2],[r,b]=line[4];
    uniforms.uWestTurn.value.set(x,z,(z-a)/(x-l),(b-z)/(r-x));
    uniforms.uWestRadius.value=blendRadius(3);
  }
  function centre(x) {
    // Quadratic fillets preserve the tangents either side of the bend.
    for(let i=1;i<line.length-1;i++) {
      const [a,z]=line[i],[x0,y0]=line[i-1],[x1,y1]=line[i+1];
      const r=blendRadius(i);
      if(Math.abs(x-a)>r)continue;
      const t=(x-a+r)/(2*r),m0=(z-y0)/(a-x0),m1=(y1-z)/(x1-a);
      return [z+(x-a)*m0+r*(m1-m0)*t*t,m0+(m1-m0)*t];
    }
    let i=1;
    while(i<line.length-1&&x>line[i][0])i++;
    const [x0,z0]=line[i-1],[x1,z1]=line[i];
    const m=(z1-z0)/(x1-x0);
    return [z0+(x-x0)*m,m];
  }
  // x is an easting on the centreline. d is the signed normal offset,
  // positive on the library side. y is an elevation above the road surface.
  function pt(x,d) {
    const [z,m]=centre(x),k=d/Math.hypot(1,m);
    return [x-m*k,z+k];
  }
  function wp(x,d,y=0) {
    const [i,j]=pt(x,d);
    return [i,B.g(i,j)+y,j];
  }
  function frame(x,d,a=0) {
    const [u,y,v]=wp(x,d);
    return B.frame(u,v,a-Math.atan(centre(x)[1]),y);
  }
  const vacant=(x,d,r=.5)=>B.free(...pt(x,d),r);
  function stamp(x0,x1,d0,d1,type) {
    const n=Math.max(1,Math.ceil((x1-x0)/3.5)),p=[];
    for(let i=0;i<=n;i++)p.push(pt(x0+(x1-x0)*i/n,d0));
    for(let i=n;i>=0;i--)p.push(pt(x0+(x1-x0)*i/n,d1));
    B.ground(p,type);
  }
  function metal(b,x,y,z,w,h,d,c=zinc,a=0){b.box(x,y,z,w,h,d,c,a,'metal')}
  function paint(p,col=white,y=.018) {
    B.face(p.map(([x,d])=>wp(x,d,y)),col,'flat');
  }
  function bar(x0,x1,d,w,col=white,y=.018) {
    if(x1<=x0+.011)return;
    const n=Math.max(1,Math.ceil((x1-x0)/2.1));
    for(let j=0;j<n;j++) {
      const a=x0+(x1-x0)*j/n,b=x0+(x1-x0)*(j+1)/n;
      paint([[a,d-w/2],[b,d-w/2],[b,d+w/2],[a,d+w/2]],col,y);
    }
  }
  function gapFree(lo,hi,holes,draw) {
    let a=lo;
    for(const [l,r] of holes) {
      if(r<=a||l>=hi)continue;
      if(l>a)draw(a,Math.min(hi,l));
      a=Math.max(a,r);
    }
    if(a<hi)draw(a,hi);
  }
  const zebra=[-56.4,43.11,126.34,200.69,266.34,313.77,397.84];
  const breaks=zebra.map(x=>[x-2.62,x+2.62]);
  const junctions=[[-86,-75],[-34,-17],[45.31,59.36],[129.53,141.33],[404.64,429]];
  const merges=[...breaks,...junctions].sort((a,b)=>a[0]-b[0]);
  const mouths=s=>s<0?[[-86,-38],[128.9,141.2],[418,432]]:[[44.92,59.93],[406.2,420.04]];
  const outside=(x,holes,extra=0)=>!holes.some(([a,b])=>x>=a-extra&&x<=b+extra);
  // Leave the two gate forecourts, the library steps and the flower beds intact.
  for(const s of both) {
    const holes=mouths(s),skip=[...holes];
    if(s>0)skip.push([-40.25,44.74]);
    else skip.push([-37.95,36.29]);
    skip.sort((a,b)=>a[0]-b[0]);
    gapFree(-82.18,424.35,skip,(a,b)=>{
      // BC04 faces east/west. Pale slabs on the main-court side,
      // warmer pavers at the library and a narrow course along the kerb.
      stamp(a,b,8.72*s,13.584*s,s<0?'paving':walk);
      stamp(a,b,9.067*s,9.392*s,'curb');
      stamp(a,b,13.253*s,13.584*s,s<0?'curb':'paving');
    });
  }
  // Keep both landing areas at the library in the original stone. The
  // short rose bands stop at the two wings, bicycle bays and side road.
  for(const [a,b] of [[-40.12,-14.01],[21.91,44.68]]){
    stamp(a,b,9.091,12.536,walk);
    stamp(a,b,11.071,11.349,rose);
    stamp(a,b,12.087,12.292,rose);
  }
  for(const [a,b] of [[-81.97,-69.18],[-62.67,-40.12],[60.03,102.72],[111.72,124.09]])
    stamp(a,b,11.071,11.349,rose);
  stamp(-83.7,423.82,-halfW,halfW,road);
  frame(177.84,0).clear(0,0,484.75,24.327);
  for(const side of both) {
    // Granite kerb blocks, flush ramps at each crossing, and a slender gutter.
    const gaps=[...mouths(side),...breaks].sort((a,b)=>a[0]-b[0]);
    gapFree(-81.522,423.55,gaps,(a,b)=>{
      const count=Math.ceil((b-a)/1.33);
      for(let i=0;i<count;i++) {
        const lo=a+(b-a)*i/count+.012,hi=a+(b-a)*(i+1)/count-.012;
        if(hi-lo<.08)continue;
        const h=Math.min(1,(i+.55)/1.9,(count-i-.45)/1.9);
        B.beam(wp(lo,side*8.938,.025*h),wp(hi,side*8.938,.025*h),.278,.175*h,
          i%5===0?'#b8afa5':i%3?'#c7c0b4':'#c2baad','stone');
      }
      bar(a,b,side*8.619,.284,'#585c5d',.015);
      bar(a,b,side*7.751,.124);
    });
    gapFree(-75.55,404.25,merges,(a,b)=>{
      for(let x=a+.45;x<b-.7;x+=5.64)bar(x,Math.min(b-.08,x+2.216),side*4.124,.147);
      if(b-a>21)bar(b-4.33,b-.15,side*1.028,.073,'#d3ae62');
    });
  }
  for(const x of zebra) {
    for(let j=-9;j<=9;j++)bar(x-2.174,x+2.174,j*.894,.457,white,.022);
    // Opposite stop bars, split across several DEM triangles on the hillside.
    for(const s of both)for(let j=0;j<6;j++)bar(x-s*3.183-.163,x-s*3.183+.163,
      s*(1.248+j*1.172),1.172,white,.021);
  }
  // Straight and turn arrows on the approach to the intersections.
  function arrow(x,d,s,turn=0) {
    const glyph=(p,y=.026)=>paint(p.map(([u,v])=>[x+s*u,d+s*v]),white,y);
    bar(x-2.164,x+2.164,d,.231,white,.024);
    glyph([[.531,-.586],[2.623,0],[.531,.586]]);
    if(turn) {
      glyph([[-.987,0],[-.785,0],[.224,.964*turn],[-.122,.964*turn]]);
      glyph([[-.625,.724*turn],[.811,.954*turn],[-.547,1.259*turn]],.031);
    }
  }
  for(const s of both) {
    for(const x of [-70.2,-42.38,26.65,74.32,111.23,157.62,184.54,219.9,250.14,282.73,296.63,331.3,381.7]) {
      // The first bend by the turnstiles leads into a fork. Avoid
      // placing four straight arrows in front of a pedestrian entrance.
      if(x===-70.2||!outside(x,merges,3.9))continue;
      const turn=(s===1&&[26.65,381.7].includes(x))||(s===-1&&[157.62,-42.38].includes(x));
      arrow(x,s*2.346,s);
      arrow(x,s*5.946,s,turn?1:0);
    }
  }
  // The axial opening, gate curves and side roads never carry a fence.
  const medianOpen=[...merges,[-10.15,-4.19],[-2.06,2.07],[82.32,89.14],[169.79,174.36],
    [230.12,236.51],[284.52,288.19],[346.4,352.89],[376.5,381.61]].sort((a,b)=>a[0]-b[0]);
  gapFree(-76.1,407.51,medianOpen,(a,b)=>{
    const planted=a<46&&b>-77;
    for(const t of both)bar(a,b,t*(planted?.654:.149),.115,amber,.025);
    if(planted) {
      for(let x=a+.123;x<b-1.101;x+=2.15)
        paint([[x,-.593],[x+.267,-.593],[x+1.047,.59],[x+.78,.59]],'#e1ce89',.026);
      for(const x of [a,b])bar(x-.062,x+.062,0,1.319,amber,.027);
    }
  });
  function fence(a,b,d=0,high=.798) {
    const count=Math.max(1,Math.ceil((b-a)/2.58)),w=(b-a)/count;
    for(let j=0;j<=count;j++){
      const x=a+w*j,post=frame(x,d);
      const cap=j===0||j===count;
      metal(post,0,.057,0,.279,.106,.426,'#41494d');
      metal(post,0,high*.532,0,.083,high,.088,cream);
      metal(post,0,high*.784,0,.102,.115,.102,cap?'#d49630':'#206299');
      metal(post,0,high+.032,0,.132,.084,.131,cream);
      if(d>0&&x< -35)snow?.cap(post,0,high+.074,0,.142,.14,.039);
      if(d!==0)metal(post,0,.153,0,.108,.139,.108,'#295885');
      if(j===count)break;
      if(d>0&&x< -35&&snow){
        const [u,y,v]=wp(x,d),[U,Y,V]=wp(x+w,d);
        const L=Math.hypot(U-u,V-v),rail=B.frame((u+U)/2,(v+V)/2,Math.atan2(v-V,U-u),(y+Y)/2);
        snow.cap(rail,0,t=>high-.026+t*(Y-y)/L,0,L-.078,.081,.042);
        if(j%5!==3)snow.bank(rail,.113,.027,L*.977,.403+.092*(j%3),.122+.031*(j%4));
      }
      for(const h of [.177,high-.057])B.beam(wp(x,d,h),wp(x+w,d,h),.055,.063,d!==0&&h<.2?'#39759b':cream);
      const div=Math.max(3,Math.round(w/(d?.286:.262)));
      for(let k=1;k<div;k++) {
        const q=frame(x+w*k/div,d);
        metal(q,0,high/2+.053,0,.027,high-.224,.037,'#e7e9e3');
      }
    }
    // At the west bend a straight chord cuts into the pedestrian lane.
    // Use the same stations as the visible handrails for its two edges.
    const edges=a< -59?count:1,strip=[];
    for(let j=0;j<=edges;j++)strip.push(pt(a+(b-a)*j/edges,d-.101));
    for(let j=edges;j>=0;j--)strip.push(pt(a+(b-a)*j/edges,d+.101));
    // Only the lower runs by the pavement and between the flower boxes.
    // Post caps stand 74 mm above the rail along this graded road.
    B.barrier(strip,high<.7?high+.074:0);
  }
  function planter(x,pink) {
    const a=frame(x,0);
    a.block(0,0,3.167,.765);
    for(const s of both) {
      metal(a,1.14*s,.058,0,.258,.118,.725,'#62655e');
      a.box(0,.27,.367*s,3.172,.117,.061,'#d0cbbd');
      a.box(0,.345,.409*s,2.93,.031,.025,'#9e998b');
      a.box(s*1.395,.24,0,.033,.294,.793,'#cbc3b5');
      for(let j=-10;j<=10;j++){
        const x=.151*j,tip=.556+.056*(j%2===0);
        a.box(x,tip*.5,s*.451,.071,tip,.042,'#f3f3ee');
        a.face([[x-.036,tip,.476*s],[x+.036,tip,.476*s],[x,tip+.04,.476*s]],'#f9f8ed');
      }
      for(let j=-2;j<=2;j++){
        const tip=.568+.034*(j%2===0);
        a.box(1.618*s,tip*.5,j*.164,.039,tip,.074,'#f5f4ed');
      }
    }
    a.box(0,.219,0,3.08,.301,.731,'#f1efe5');
    a.box(0,.406,0,3.207,.093,.844,'#faf6ec');
    a.box(0,.453,0,3.103,.032,.761,'#645243');
    for(let j=0;j<11;j++) {
      const u=(j-5)*.285;
      courtClump(a,u,.516,.047*rand(),.232,.171,.392,pink?'#51753a':'#4b5f35');
      for(const s of both) {
        const c=pink?rand()<.65?'#de4388':'#f389bd':rand()<.37?'#ae1836':'#d13836';
        const px=u+(rand()-.5)*.083,h=.614+rand()*.116,z=.209*s;
        courtClump(a,px,h-.066,z,.203,.101,.208,'#4e6d39');
        courtClump(a,px,h+.012,z,.191,.121,.201,c,'summerBloom','bloom');
        if((j+s)%3===0)courtClump(a,px+.119,h+.053,z-.087*s,.102,.093,.119,pink?'#ffbed8':'#ef735c','summerBloom','bloom');
        else if((j+s)%2===0)courtClump(a,px-.028,h-.088,z+.183*s,.136,.122,.114,c,'summerBloom','bloom');
      }
    }
  }
  for(const [i,x] of [-14.66,5.74,10.91,16.08,21.25,26.42,31.59,36.76].entries())planter(x,i%2===1);
  // From the tower, the west end is yellow boxed paint. Low white
  // sections link each pair of flower boxes. Long side rails terminate
  // at a crossing, entrance or rack instead of fading into isolated pieces.
  B.continuous(()=>{
    for(const [a,b] of [[38.38,40.21],[61.73,82.21],[89.27,123.28],[144.2,169.48],
      [174.73,197.33],[206.86,229.67],[237.01,263.16],[269.74,284.07],[288.86,310.37],
      [317.04,345.92],[353.29,375.85],[382.23,394.62]])fence(a,b);
    for(const x of [5.74,10.91,16.08,21.25,26.42,31.59])fence(x+1.604,x+3.562,0,.594);
    // Shuyang-side pavements. Keep the three Bochuan parking bays clear.
    for(const [a,b] of [[-80.14,-59.98],[-52.82,-25.73],[17.95,40.04],
      [62.17,84.19],[89.49,101.13],[113.22,122.86],[144.98,169.31],
      [189.49,196.83],[205.11,229.87],[236.91,262.92],[269.95,283.93],
      [288.75,309.84],[318.02,345.89],[363.64,375.91],[382.11,394.33]])fence(a,b,9.187,.629);
    for(const [a,b] of [[-18.973,-10.88],[60.94,84.05],[89.49,122.86],
      [145.67,169.55],[175.21,197.311],[204.23,229.88],[236.92,262.79],
      [270.07,284.11],[288.97,310.06],[317.61,345.92],[353.479,375.91],
      [382.23,394.33]])fence(a,b,-9.168,.629);
  });
  // Water-borne road paint, cast-iron covers and the slotted edge gullies.
  const dark='#41474b',light='#828a8b';
  for(const side of both)for(let x=side===1?-68.23:-31.59;x<404;x+=22.183) {
    if(!outside(x,merges,1.524))continue;
    const a=frame(x,side*8.315);
    // Stop the ribs at the inner rim. The old full-length ribs shared
    // the rim's top plane at both ends and glinted through it at a slant.
    const rail=.204,lip=.049;
    // Keep the well's lip level but sink the downhill corners into the
    // road. The terrain drops by up to 11 mm over half a tray.
    a.box(0,.009,0,.837,.053,.489,'#383e40',0,'flat');
    for(let j=-4;j<=4;j++)metal(a,j*.081,.041,0,.036,.014,2*rail-lip,'#656a67');
    for(const k of both)a.box(0,.04,k*rail,.756,.02,lip,light,0,'flat');
  }
  for(const [j,x] of [-60.11,-24.134,11.289,69.27,99.34,145.26,187.4,241.37,281.42,322.83,367.16,405.68].entries()) {
    const a=frame(x,j%2?6.759:-6.955);
    if(typeof campusSecrets!=='undefined')campusSecrets.cover(a,.411);
    a.cyl(0,.002,0,.411,.41,.058,dark,20,'metal');
    a.cyl(0,.029,0,.359,.361,.021,'#676b69',20,'metal');
    for(let k=-2;k<=2;k++)for(const dir of [1,-1]){
      const l=2*Math.sqrt(.0937-.0081*k*k);
      metal(a,k*.064,.042+dir*.0015,dir*k*.064,l,.014,.021,'#4f5657',dir*PI/4);
    }
    // Lifting slots sit outside the two courses of raised tread.
    for(const s of both)a.box(s*.332,.04,0,.029,.008,.091,'#2c3234',0,'flat');
  }
  // Local furniture is aligned to the road, with the display face looking inward.
  const streetFrame=(x,d)=>frame(x,d,d>0?PI:0);
  // In the long sight line through the gate, keep the support and the
  // object it carries in one distance band. Drop clamps and screws first.
  const westSpan=(x,build)=>x< -53?B.continuous(build):build();
  function tallLamp(x,side,flags=false){
    const d=9.837*side;
    if(!vacant(x,d,.273))return;
    const a=streetFrame(x,d);
    a.block(0,0,.368,.368);
    // The blue foot extends past the inspection cover on the white shaft.
    // The lamp arm and the bottom rail of the banners face different ways.
    westSpan(x,()=>{
      a.cyl(0,.045,0,.226,.258,.114,'#aba99f',10);
      a.cyl(0,.131,0,.178,.192,.067,'#25558a',10,'metal');
      a.cyl(0,.883,0,.115,.158,1.491,'#195b9a',10,'metal');
      a.cyl(0,4.528,0,.067,.112,5.86,'#e7e8e2',10,'metal');
    });
    for(const y of [.196,1.601])a.cyl(0,y,0,y<1?.168:.132,y<1?.165:.132,.064,'#1f538d',9,'metal');
    metal(a,0,.79,.137,.113,.394,.021,'#204f7f');
    for(const y of [.635,.944])metal(a,0,y,.155,.018,.018,.016,'#adb6b9');
    const p=[[0,7.392,0],[0,7.852,.134],[0,8.229,.458],[0,8.477,.945],[0,8.576,1.484],[0,8.578,2.523]];
    westSpan(x,()=>{
      for(let k=1;k<p.length;k++)a.rod(p[k-1],p[k],.061,'#e2e4df',8);
      a.rod([0,7.198,.066],[0,8.539,1.592],.023,'#c9d1d0',6);
      a.oval(0,8.563,2.63,.27,.117,.686,'#256392','metal',9);
      a.oval(0,8.473,2.741,.226,.048,.517,'#fff3d3','lit',9);
    });
    if(x<42)snow?.hood(a,0,8.563,2.63,.272,.117,.69,.084);
    a.light(0,8.341,2.733,2.61,'#ffda95');
    if(!flags)return;
    const flag=a.frame(0,0,HALF);
    for(const y of [3.22,4.941]){
      westSpan(x,()=>flag.rod([-.814,y,0],[.814,y,0],.024,'#637580'));
      flag.cyl(0,y,0,.124,.124,.079,'#7f8e91',8,'metal');
    }
    for(const s of both){
      const f=flag.frame(.458*s,0);
      westSpan(x,()=>{
        f.box(0,4.078,0,.592,1.665,.033,'#ac3739',0,'flat');
        f.box(0,4.091,0,.527,1.363,.043,'#fff1dc',0,'flat');
      });
      for(const rot of [0,PI]){
        const b=f.frame(0,0,rot);
        b.sign(0,4.094,.038,.316,.877,s>0?'大工':'连理','#9b272e',null,0,'brush');
        b.sign(0,3.328,.038,.402,.118,'DUT',cream,null,0,'serif');
      }
    }
  }
  for(const [i,x] of [-73.011,-38.19,14.915,39.411,67.17,95.133,120.372,152.73,181.921,209.813,238.95,275.022,304.222,332.32,361.673,392.37].entries()) {
    if(x>-42)tallLamp(x,-1,i%3===1);
    // In both side views from BC04 the library lamps stand between
    // ginkgos, inboard of the lamps on the opposite side of the road.
    const south=x===-38.19?-21.347:x===39.411?29.476:x+.79;
    if(x< -19||x>19)tallLamp(south,1,i%3===2||x<0||x===39.411);
  }
  // The school's blue cantilever boards carry the direction in both scripts.
  function blade(x,offset,name,roman,sideRoad,roadPinyin) {
    const a=frame(x,offset);
    const post=frame(x,offset,HALF);
    const westEntry=x===-69.32;
    // The face in campus-shuyang-road.jpg is about 522 × 145. A flush
    // full-height coupler, three countersunk bolts, blue finial and a
    // short recessed dark band are visible between the ginkgo shadows.
    a.block(0,0,.326,.326);
    const stem=sideRoad?2.082:2.426;
    const steel='#aaa8a0',enamel='#114c9c';
    westSpan(x,()=>{
      a.box(0,stem*.5,0,.316,stem,.307,'#e6e5de');
      a.box(0,.092,0,.398,.218,.387,'#99978e');
      metal(a,0,.225,0,.334,.096,.329,'#7c888d');
      metal(a,0,sideRoad?2.841:3.013,0,.322,sideRoad?1.518:1.174,.318,steel);
      metal(a,0,3.638,0,.272,.082,.269,'#354348');
      metal(a,0,3.875,0,.344,.395,.34,'#155397');
    });
    if(x<0){
      snow?.cap(a,0,4.073,0,.357,.353,.074);
      snow?.bank(a,-.082,0,1.123,.738,.211,.149);
    }
    for(const s of both){
      metal(a,0,(stem+.28)*.5,s*.154,.201,stem-.28,.006,'#edf0ed');
      for(const h of [2.783,3.3]){
        for(const u of [-.092,.064])a.oval(u,h,s*.16,.009,.009,.003,'#625f55','metal',6);
      }
    }
    function tablet(b,y,txt,py,dir){
      const mid=1.342;
      westSpan(x,()=>{
        metal(b,mid,y,0,2.187,.607,.073,enamel);
        metal(b,.205,y,0,.09,.609,.085,'#bfbbb3');
      });
      if(b.x<0)snow?.cap(b,mid,y+.304,0,2.206,.104,.046);
      for(const h of [-.215,0,.215])for(const s of both)
        b.oval(.191,y+h,.044*s,.014,.014,.006,'#696762','metal',7);
      if(westEntry){
        // Recesses around the six existing bolt heads. At 46 mm the ring
        // sits between the face of the coupler and the head of the bolt.
        const previous=forcedLOD;
        try{
          forcedLOD=2;
          for(const h of [-.215,0,.215])for(const s of both){
            const ring=Array.from({length:8},(_,i)=>[
              .191+.021*Math.cos(i*TAU/8),y+h+.021*Math.sin(i*TAU/8)*s,.046*s]);
            b.face(ring,'#484e50','metal');
          }
        }finally{forcedLOD=previous}
      }
      for(const t of [0,PI]){
        const q=b.frame(mid,0,t);
        if(westEntry)B.continuous(()=>{
          // Rolled aluminium around the original 522:145 enamel face.
          // The two returns meet the plate and stop short of its lettering.
          const edge=(d,z)=>{
            const r=1.091-d,h=.301-d;
            return [[-r,y-h,z],[r,y-h,z],[r,y+h,z],[-r,y+h,z]];
          };
          const fold=(a,b,c)=>{
            for(let i=0;i<4;i++){
              const j=(i+1)%4;
              q.face([a[i],a[j],b[j],b[i]],c,'metal');
            }
          };
          const outer=edge(.006,.043),inner=edge(.02,.043);
          fold(edge(0,.0365),outer,'#abb4b5');
          fold(outer,inner,'#e0e0d5');
          fold(inner,edge(.024,.0365),'#8d999e');
        });
        q.sign(0,y+.082,.047,.927,.301,txt,cream,null,0,'sans');
        q.sign(.027,y-.181,.047,.979,.109,py,white,null,0,'sans');
        for(const s of both){
          const i=s*(t===0?1:-1);
          const chinese=dir>0?(i>0?'东':'西'):(i>0?'北':'南');
          const english=dir>0?(i>0?'EAST':'WEST'):(i>0?'NORTH':'SOUTH');
          q.sign(s*.76,y+.076,.047,.185,.19,chinese,white);
          q.sign(s*.741,y-.181,.047,dir>0?.289:.346,.107,english,white,null,0,'sans');
          for(const v of both)q.beam([.999*s,y+.087,.047],[.944*s,y+.087+v*.144,.047],.019,.012,cream);
        }
      }
    }
    tablet(a,3.089,name,roman,1);
    if(sideRoad)tablet(post,2.407,sideRoad,roadPinyin,-1);
  }
  blade(-69.32,10.21,'书阳路','SHUYANG ROAD');
  blade(62.82,10.589,'书阳路','SHUYANG ROAD','汇英路','HUIYING ROAD');
  blade(143.34,-10.232,'书阳路','SHUYANG ROAD','育才路','YUCAI ROAD');
  blade(400.91,-10.131,'书阳路','SHUYANG ROAD');
  // Same post position as the original East Gate marker. Align WEST
  // and EAST to the terminal segment of 31159412, not to the gate face.
  B.continuous(()=>blade(439.817,16.857,'书阳路','SHUYANG ROAD'));
  yield 0.41;
  // Square blue pedestrian signs on the approach side of zebra crossings.
  function crossingSign(x,dir) {
    const q=frame(x-3.974*dir,9.756*dir,-dir*HALF);
    if(!q.free(0,0,.352))return;
    q.block(0,0,.186,.184);
    westSpan(x,()=>{
      q.cyl(0,1.388,0,.048,.069,2.853,zinc,9,'metal');
      metal(q,0,2.682,0,.817,.817,.073,zinc);
      metal(q,0,2.682,.046,.783,.783,.035,cobalt);
      q.face([[-.344,2.443,.069],[.345,2.443,.069],[0,3.019,.069]],white,'flat');
    });
    for(let i=0;i<3;i++)q.cyl(0,.261+i*.229,0,.077,.077,.117,'#e9a235',9,'metal');
    if(x<0)snow?.cap(q,0,3.091,0,.826,.127,.054);
    q.oval(.016,2.847,.088,.043,.046,.012,graphite,'flat',7);
    for(const [a,b] of [[[.014,2.799],[-.042,2.644]],[[-.042,2.644],[.105,2.504]],[[-.042,2.644],[-.161,2.504]],[[.005,2.747],[.126,2.653]],[[.01,2.755],[-.126,2.673]]])
      q.rod([...a,.092],[...b,.092],.021,graphite,5);
    for(let i=-2;i<=2;i++)metal(q,.166*i,2.359,.082,.105,.039,.024,cream);
  }
  for(const x of zebra)for(const s of both){
    if(x<0&&s<0||x<56&&x>0&&s>0||!outside(x-s*3.974,mouths(s),1.5))continue;
    crossingSign(x,s);
  }
  // BC04 shows smaller red-brown, steel-framed twin bins on this stretch.
  function courtBin(q){
    const steel='#899596',boards=['#873c35','#984438','#8b4038','#9a4a40'];
    q.box(0,.024,0,1.211,.094,.532,'#a39e91');
    metal(q,0,.12,0,1.139,.11,.471,graphite);
    metal(q,0,1.038,0,1.219,.065,.574,steel);
    metal(q,0,1.079,0,1.152,.036,.526,'#9c4740');
    for(const i of [-1,0,1])metal(q,i*.558,.577,0,.056,.908,.478,steel);
    for(const side of both){
      const x=side*.28;
      metal(q,x,.494,0,.522,.703,.435,'#413230');
      metal(q,x,.856,0,.52,.038,.476,steel);
      metal(q,x,.934,0,.505,.136,.189,'#252b2e');
      for(const s of both){
        const panel=q.frame(x,0,s>0?0:PI);
        for(let j=0;j<4;j++){
          const a=(j-2)*.126+.006;
          panel.face([[a,.17,.224],[a+.115,.17,.224],[a+.115,.83,.224],[a,.83,.224]],boards[j],'wood');
        }
        metal(panel,0,.732,.231,.162,.058,.015,s===side?'#438496':'#93a395');
      }
    }
  }
  function rubbish(x,d) {
    if(!vacant(x,d,.665))return;
    const q=streetFrame(x,d);
    q.block(0,0,1.29,.59);
    if(x>-38&&x<40)courtBin(q);
    else campusBin(q);
    if(x<0)snow?.cap(q,0,x>-38?1.097:(u,v)=>1.204-.085*v,0,1.245,.563,.057);
  }
  for(const [x,d] of [[-60.22,10.115],[-35.722,-10.334],[-22.468,10.067],[34.647,10.081],
    [38.526,-10.326],[64.836,10.307],[102.65,-10.322],
    [148.094,-10.315],[189.844,10.304],[258.414,10.113],[306.977,-10.332],[370.113,10.359]])rubbish(x,d);

  // Glass-front newspaper cabinets: small layered sheets and original
  // illustrations, so that a walker can recognise the display up close.
  const editions=[
    ['大工青年','凌水校园','#a53636','#f0e7d7'],
    ['伯川书单','书香大工','#1c5973','#ecf1e6'],
    ['校园摄影','春日连理','#934b4a','#f8dfd2'],
    ['科学讲堂','仰望星空','#254675','#d5e0ea'],
    ['关爱校园','文明出行','#42675c','#e1eddd']
  ];
  function poster(q,i) {
    const [title,topic,ink,paper]=editions[i%editions.length];
    metal(q,0,0,0,1.012,1.197,.036,paper);
    metal(q,0,.449,.022,.938,.202,.026,ink);
    q.sign(0,.449,.056,.809,.163,title,cream);
    metal(q,-.201,.064,.027,.489,.414,.024,ink);
    if(i%3===0) {
      metal(q,-.202,.056,.047,.321,.156,.018,paper);
      for(let j=-2;j<=2;j++)metal(q,-.202+j*.056,.023,.067,.021,.076,.017,ink);
      q.face([[-.399,.123,.061],[-.201,.214,.061],[-.008,.123,.061]],'#ddbc7a','flat');
      metal(q,-.2,-.045,.063,.4,.024,.02,paper);
    }else if(i%3===1){
      for(let j=-2;j<=2;j++)metal(q,-.193+j*.069,.041,.051,.045,.162+.021*(j%3),.017,j%2?'#a7cfc2':'#f6dd9b');
      metal(q,-.193,-.058,.063,.393,.019,.02,cream);
    }else{
      q.oval(-.275,.142,.069,.064,.066,.011,'#f7df96','flat',10);
      q.face([[-.428,-.113,.079],[-.183,.081,.079],[.023,-.113,.079]],'#d1b19c','flat');
    }
    q.sign(.256,.213,.071,.368,.115,topic,ink);
    for(let k=0;k<6;k++)metal(q,.263,.105-.043*k,.047,.323-(k===5?.101:0),.014,.014,'#898b84');
    for(let j=0;j<2;j++)for(let k=0;k<6;k++)
      metal(q,(j-.5)*.46,-.214-.055*k,.046,.411-(k===5?.112:k%3*.023),.012,.017,'#89877f');
  }
  function notices(x,d,i) {
    const q=streetFrame(x,d);
    q.block(0,0,4.145,.44);
    q.clear(0,0,5.188,1.362);
    metal(q,0,1.494,0,4.187,1.521,.191,'#324d54');
    for(const s of both){
      metal(q,s*1.892,1.194,0,.132,2.339,.274,zinc);
      q.cyl(s*1.892,.134,0,.146,.197,.279,'#64787a',10,'metal');
    }
    metal(q,0,2.331,0,4.537,.127,.563,'#195472');
    if(x<0){
      snow?.cap(q,0,2.395,0,4.568,.592,.109);
      snow?.bank(q,-.13,-.073,4.383,.81,.223,.043);
      snow?.bank(q,-1.861,.048,1.231,.739,.302,-.257);
      for(const s of both){
        metal(q,1.896*s,2.033,.124,.086,.077,.147,'#727d79');
        metal(q,1.896*s,1.963,.183,.049,.063,.023,'#cab06a');
      }
    }
    q.box(0,2.23,.141,4.328,.043,.053,'#fff1cd',0,'lit');
    for(const dir of [0,PI]){
      const f=q.frame(0,0,dir);
      for(let k=0;k<4;k++)poster(f.frame((k-1.5)*1.021,.104,0,1.513),i+k);
    }
    q.light(0,2.23,.265,.838);
  }
  // Open a direct passage from the zebra to the west library garden.
  notices(-60.037,13.84,0);
  notices(-53.383,13.84,2);
  notices(74.133,13.557,1);
  notices(94.825,13.514,2);
  yield 0.62;
  notices(173.827,-13.477,3);
  notices(283.547,13.465,4);
  // Newspaper stand west of the north entrance of Bochuan Library.
  function newsstand() {
    const q=streetFrame(-65.972,14.485);
    q.block(0,0,4.875,2.592);
    q.clear(0,0,5.225,4.042);
    q.box(0,.076,0,5.231,.192,3.812,'#aca69a');
    q.box(0,1.438,-.427,4.748,2.878,1.656,'#426e69',0,'metal');
    q.box(0,1.692,.427,4.184,2.089,.083,'#2e3d43',0,'flat');
    q.box(0,.637,.95,4.62,1.032,.699,'#34615b',0,'metal');
    for(let k=-6;k<=6;k++)metal(q,k*.335,.623,1.311,.298,.714,.048,'#46796c');
    for(const s of both) {
      metal(q,s*2.208,1.567,.339,.322,2.985,1.914,'#457b6f');
      metal(q,s*2.199,1.919,1.306,.19,1.594,.146,'#28605e');
      poster(q.frame(s*2.393,-.136,s*HALF,1.581),s>0?3:0);
    }
    for(let k=0;k<3;k++){
      const y=1.243+k*.387;
      q.box(0,y,.768,4.124,.069,.485,'#d6bd8d',0,'wood');
      for(let j=0;j<17;j++){
        const x=(j-8)*.236;
        const ink=['#87453d','#34687c','#d5d0b4','#519182','#eee1bf','#c6b888'][Math.floor(rand()*6)];
        const centre=y+.069/2+.282/2;
        q.box(x,centre,.804,.205,.282,.117,ink,0,'flat');
        q.box(x,centre+.071,.870,.158,.049,.016,cream,0,'flat');
        q.box(x,centre-.019,.870,.117,.071,.015,'#c5b29f',0,'flat');
      }
      metal(q,0,y+.071,1.016,4.092,.048,.039,'#d4d4c8');
    }
    q.box(0,1.149,1.116,4.916,.092,.836,'#d1bb99',0,'wood');
    for(let j=0;j<5;j++)q.box(.964,1.2095+j*.029,1.298,.472,.029,.351,j%2?'#e2d6b9':'#dddcd5',0,'flat');
    metal(q,0,3.137,0,5.391,.213,3.181,'#1b4f4b');
    snow?.cap(q,0,3.244,0,5.421,3.244,.121);
    snow?.cap(q,0,(u,v)=>2.434-.352*v,1.965,4.931,.228,.053);
    for(const s of both)snow?.bank(q,s*2.649,.046,3.336,.756,.286,HALF);
    // Bound papers tucked into the dry end of the service counter.
    for(let i=0;i<3;i++){
      const r=q.frame(-1.643+.044*Math.sin(i*5),1.263,i*.083-.061);
      r.box(0,1.232+.072*i,0,.486,.072,.343,i%2?'#c5baa0':'#ded4b9',0,'flat');
      r.box(0,1.262+.072*i,0,.497,.015,.349,i%2?'#813e32':'#426376',0,'flat');
    }
    for(const x of [-1.776,-1.519])metal(q,x,1.308,1.263,.017,.224,.388,'#b88f64');
    metal(q,0,2.872,1.434,4.943,.471,.313,'#246e65');
    q.sign(0,2.872,1.628,2.756,.408,'书报亭','#f7eed7',null,0,'serif');
    for(let k=-7;k<=7;k++) {
      const x=k*.329,co=k%2?'#d8ddc9':'#387c6e';
      q.beam([x,2.641,1.283],[x,2.366,2.065],.328,.06,co,'flat');
      q.box(x,2.29,2.052,.326,.166,.055,co,0,'flat');
    }
    q.box(0,2.484,1.453,4.124,.053,.078,'#fff0c8',0,'lit');
    q.light(0,2.402,1.517,1.4);
    stamp(-69.22,-62.829,12.22,16.711,paving);
  }
  newsstand();
  // Two shared meshes. The ring has a vertex at tyre contact, and the
  // narrow tubes meet at the hubs and joints without hidden end caps.
  const wheels=typeof shapeBank!=='undefined',wheel='dut-shuyang-tyre',strut='dut-shuyang-tube';
  if(wheels){
    shapeBank.set(wheel,new T.TorusGeometry(.322,.024,4,16).rotateY(HALF));
    shapeBank.set(strut,new T.CylinderGeometry(1,1,1,5,1,true));
  }
  function bicycle(q,color,city,stand=false) {
    parkCycle(q);
    try{buildCycle(q,color,city,stand)}finally{cycleRecord=null}
  }
  function buildCycle(q,color,city,stand) {
    const tyre='#2c3238',rim='#a6a9a4';
    function tube(a,b,r=.022,c=color){
      if(!wheels)return q.rod(a,b,r,c,6);
      const p=q.wp(a),t=q.wp(b),v=V3(t[0]-p[0],t[1]-p[1],t[2]-p[2]);
      const len=v.length(),rot=tmpQ.setFromUnitVectors(Yaxis,v.multiplyScalar(1/len));
      instance(strut,(p[0]+t[0])/2,(p[1]+t[1])/2,(p[2]+t[2])/2,r,len,r,c,0,'metal',2,rot);
    }
    for(const s of both) {
      const z=s*.559;
      const point=k=>[0,.346+.322*Math.sin(k*TAU/16),z+.322*Math.cos(k*TAU/16)];
      if(wheels){
        const [x,y,v]=q.wp([0,.346,z]);
        instance(wheel,x,y,v,1,1,1,tyre,q.a,'flat',2);
      }else for(let j=0;j<16;j++)tube(point(j),point(j+1),.024,tyre);
      for(let j=0;j<8;j+=2)tube(point(j),point(j+8),.005,rim);
      tube([-.064,.346,z],[.064,.346,z],.031,rim);
    }
    const saddle=[0,.733,-.173],front=[0,.727,.339],crown=[0,.684,.362],hub=[0,.324,-.033];
    tube(saddle,hub);tube(hub,crown);tube(crown,front);
    tube(saddle,city?[0,.498,.158]:front);
    tube(saddle,[0,.85,-.186],.019,zinc);
    const [sx,sy,sz]=q.wp([0,.859,-.189]);
    instance('o6',sx,sy,sz,.093,.043,.166,tyre,q.a,'flat',2);
    tube(front,[0,.974,.29],.019,steelColor);
    tube([-.224,.974,.29],[.224,.974,.29],.019,zinc);
    tube([-.044,.684,.362],[.044,.684,.362],.025);
    for(const s of both){
      // Twin fork blades and stays pass either side of the rim.
      tube([s*.044,.684,.362],[s*.055,.346,.559],.016);
      tube([s*.055,.346,-.559],[s*.044,.324,-.033],.014);
      tube([s*.055,.346,-.559],[s*.024,.733,-.173],.014);
      tube([s*.217,.974,.292],[s*.232,.965,.169],.026,tyre);
      tube([s*.051,.322,-.033],[s*.103,.322+s*.114,.01],.013,zinc);
      metal(q,.127*s,.319+s*.114,.01,.093,.027,.049,black);
      tube([.052,.324+.071*s,-.033],[.052,.346+.029*s,-.559],.006,graphite);
    }
    tube([-.054,.324,-.033],[.061,.324,-.033],.032,graphite);
    const [gx,gy,gz]=q.wp([.048,.324,-.033]);
    instance('o6',gx,gy,gz,.017,.084,.084,graphite,q.a,'metal',2);
    if(stand)tube([-.039,.317,-.033],[-.176,q.g(-.176,-.216),-.216],.012,graphite);
    if(city) {
      tube([0,.697,.353],[0,.727,.579],.018,graphite);
      metal(q,0,.727,.593,.288,.043,.277,dark);
      for(const t of both) {
        for(let j=0;j<2;j++)metal(q,0,.792+j*.093,.595+t*.135,.305,.026,.021,dark);
        for(const k of both)metal(q,k*.142,.824,.595+t*.131,.021,.19,.021,dark);
        metal(q,t*.135,.889,.595,.023,.026,.28,dark);
      }
    }else{
      metal(q,0,.71,-.53,.166,.021,.425,steelColor);
      tube([.047,.35,-.55],[.047,.717,-.704],.012,zinc);
    }
  }
  const steelColor='#aeb7b1';
  function cycleShelter(x,d,count,roof=true) {
    const q=streetFrame(x,d),L=count*.841+.67,H=2.59;
    q.block(0,-.138,L-.052,1.997);
    q.clear(0,0,L+.95,3.179);
    stamp(x-L/2-.4,x+L/2+.4,d-1.566,d+1.536,paving);
    if(roof) {
      const z=k=>-1.257+k*.329,h=k=>H+.131-.015*(k-4)**2;
      for(let k=0;k<8;k++) {
        q.face([[-L/2,h(k),z(k)],[L/2,h(k),z(k)],[L/2,h(k+1),z(k+1)],[-L/2,h(k+1),z(k+1)]],
          k%2?'#597f89':'#638690','metal');
        metal(q,0,h(k),z(k),L+.156,.048,.043,'#b6c7ca');
      }
      metal(q,0,h(8),z(8),L+.167,.177,.092,'#436072');
      if(x<0)snow?.cap(q,0,h(8)+.089,z(8),L+.167,.137,.062);
      metal(q,0,h(8)-.109,z(8),L-.138,.027,.05,'#fff1cf');
      for(const i of [-1,0,1]){
        const x=i*(L-.285)/2;
        for(let j=0;j<8;j++)q.beam([x,h(j)-.067,z(j)],[x,h(j+1)-.067,z(j+1)],.081,.09,steelColor);
        metal(q,x,1.294,-1.02,.116,2.793,.104,zinc);
        q.beam([x,1.732,-1.025],[x,2.619,.573],.081,.083,zinc);
        q.light(x,2.437,.363,.943);
      }
      metal(q,0,2.417,1.375,2.987,.367,.06,blue);
      q.sign(0,2.416,1.444,2.655,.251,'自行车停放处',cream);
    }
    metal(q,0,.108,-.633,L-.195,.067,.057,zinc);
    const colors=['#409392','#a8523e','#486fb3','#495361','#df9731','#448790','#584947','#c17857'];
    for(let i=0;i<count;i++) {
      const x=(i-(count-1)*.5)*.841;
      const g=q.g(x,0),w=q.frame(x,0,0,g);
      for(const u of [-.201,.201])metal(w,u,.318,-.794,.032,.666,.042,zinc);
      metal(w,0,.622,-.794,.429,.052,.052,zinc);
      if(i%6===3)continue;
      const u=x+(rand()-.5)*.088,v=-.037+rand()*.117;
      bicycle(q.frame(u,v,rand()*.174-.094,q.g(u,v)),colors[i%colors.length],i%3!==1);
    }
  }
  cycleShelter(-47.13,14.855,9);
  cycleShelter(107.239,14.129,8);
  cycleShelter(181.155,13.786,8);
  cycleShelter(355.873,13.947,9);
  yield 0.78;
  // The stands in boNorth face the curb. Align a wheel with alternate
  // loops, leaving the uninterrupted inner walk beside the flowers.
  for(const s of both)for(const i of [1,3,5]) {
    const x=4+s*(15.335+i*1.035);
    const q=B.frame(x,162.641,PI-.221*s,B.g(x,162.641));
    bicycle(q,i===1?blue:i===3?'#c6934c':graphite,i!==5);
    q.block(0,0,.433,1.514);
  }
  // Square, shallow basins like the ones under the roadside ginkgos in
  // BC04. The kerb, inboard lip and exposed root area follow the grade.
  const grove=randomSeed(31159412);
  // The plane at the inside of the bend has a flared root at the kerb.
  // Sweep a 97 mm chamfered stone around it. At a mitre both neighbouring
  // faces use the same cross section, even on the sloping footway.
  function westBasinRim(f,outline) {
    const normal=outline.map(([x,z],i)=>{
      const [a,b]=outline[(i+1)%outline.length],len=Math.hypot(a-x,b-z);
      return [(b-z)/len,(x-a)/len];
    });
    const profile=[[-.0485,-.034],[-.0485,.041],[-.0395,.05],[.0395,.05],[.0485,.041],[.0485,-.034]];
    const joints=outline.map(([x,z],i)=>{
      const [nx,nz]=normal[i],[px,pz]=normal[(i+normal.length-1)%normal.length];
      const k=1/(1+nx*px+nz*pz);
      return profile.map(([offset,h])=>{
        const u=x+offset*(px+nx)*k,v=z+offset*(pz+nz)*k;
        return [u,f.g(u,v)+h,v];
      })
    });
    for(let i=0;i<joints.length;i++){
      const j=(i+1)%joints.length,a=joints[i],b=joints[j];
      const tint=i%2?'#bcb8ad':'#c7c0ae';
      for(let k=0;k<a.length-1;k++){
        f.face([a[k],b[k],b[k+1],a[k+1]],k===1||k===3?'#d7d0c0':tint,'granite');
      }
      if(typeof groundShade==='function'){
        const [x,z]=outline[i],[u,v]=outline[j];
        groundShade(...f.pt((x+u)/2,(z+v)/2),Math.hypot(x-u,z-v)*.84,.166,f.a+Math.atan2(z-v,u-x),.54);
      }
    }
  }
  function basin(f,side,covered=false,flared=false) {
    const along=.739,front=-side*.372,back=side*.872;
    const corners=[[-along,front],[along,front],[along,back],[-along,back]];
    if(flared)corners.splice(1,0,[-.565,front],[-.31,-.516],[.31,-.516],[.565,front]);
    f.ground(corners,well);
    const point=([x,z],lift=0)=>[x,f.g(x,z)+lift,z];
    if(flared)westBasinRim(f,corners);
    else for(let i=0;i<4;i++) {
      const a=point(corners[i],.008),b=point(corners[(i+1)%4],.008);
      f.beam(a,b,.097,.084,i%2?'#bcb8ad':'#c7c0ae','stone');
    }
    // The sports grounds replay an overlapping path after this avenue.
    // Keep a thin bed between the four stones even there.
    if(covered)f.face(corners.map(p=>point(p,.016)).reverse(),'#705944','bark');
    const soil=Array.from({length:9},(_,i)=>{
      const a=i*TAU/9,r=.468+.097*grove();
      return point([r*Math.cos(a),.086*side-r*.765*Math.sin(a)],covered?.026:.017);
    });
    f.face(soil,'#665341','bark');
  }
  const clearOfTrees=(x,z,r)=>!planting.at(x,z).some(t=>(x-t.x)**2+(z-t.z)**2<r*r);
  // Leave the mouths of side roads, zebra crossings and gaps in the rails
  // open. BC04 shows a row of planes across from the smaller ginkgos.
  // The 2011 campus walk also describes planes on both sides of Shuyang.
  const parkGaps=[[82.32,89.14],[169.79,174.36],[230.12,236.51],[284.52,288.19],
    [346.4,352.89],[376.5,381.61]];
  function treeRow(s) {
    const skip=[...breaks,...mouths(s),...parkGaps];
    if(s>0)skip.push([101.723,112.483],[175.69,187.109],[350.171,361.205]);
    const start=s>0?64.16:47.23;
    for(let x=start;x<395;x+=7.033+grove()*1.041) {
      const d=s*(9.787+grove()*.068);
      for(const shift of [0,.931,-1.236]) {
        const u=x+shift;
        if(!outside(u,skip,1.453))continue;
        const [i,j]=pt(u,d);
        // Check the inboard corner against furniture. At the centre of a
        // pit a broad clearance probe incorrectly rejected the entire row
        // alongside a fence, leaving stretches over 40 m apart.
        if(!vacant(u,d+s*.361,.819)||!vacant(u,d,.435)||!clearOfTrees(i,j,4.481))continue;
        if(isRoad(i,j,.385)||overlaps(walkable,i,j,.838))continue;
        const f=frame(u,d),ginkgo=s>0&&u>151&&u<251;
        f.tree(0,0,(ginkgo?10.873:12.859)+grove()*3.628,ginkgo?'ginkgo':'decid');
        basin(f,s,s>0&&u>189&&u<285);
        break;
      }
    }
  }
  for(const side of both)for(const [offset,h] of [[23.122,8.92],[28.341,8.238],[33.794,9.622]]) {
    const f=frame(4+side*offset,9.848);
    if(!f.free(0,0,.499))continue;
    f.tree(0,0,h,'ginkgo');
    basin(f,1);
  }
  // Retain the older shade trees at the outer edge of the pavement.
  for(const [x,d,h] of [[-74.248,9.84,13.213],[38.08,-13.165,13.046],
    [84.767,13.581,11.397],[153.174,14.311,13.834],[384.521,13.432,12.461],[389.333,-13.215,12.443]]) {
    if(!vacant(x,d,.521)||!clearOfTrees(...pt(x,d),3.883))continue;
    const f=frame(x,d);
    f.tree(0,0,h,'decid');
    if(Math.abs(d)<13.253)basin(f,Math.sign(d),false,x===-74.248);
    else f.ground([[-.82,-.678],[.82,-.678],[.91,.984],[-.884,.928]],'lawn');
  }
  treeRow(-1);treeRow(1);
  // Sports day aerial, west of the gym. Bicycles stand under the
  // roadside trees, with the inner walk and the plaza entrance clear.
  // No roof here. The four groups leave the tree pits and lamp alone.
  {
    const colors=['#364452','#317282','#ada69b','#433e40','#9c4d3d','#c8a04c'];
    const bikes=[270.89,272.02,277.11,278.238,279.46,289.718,290.883,292.061,293.23,294.374,297.937,299.14,300.361];
    for(const [i,x] of bikes.entries()){
      const d=10.127+.038*Math.sin(x*7.71),s=x<285?1:-1;
      const q=frame(x,d,s*1.023+.051*Math.cos(4.565*i));
      if(![-.68,0,.68].every(z=>q.free(0,z,.27)))continue;
      q.block(0,0,.448,1.644);
      bicycle(q,colors[i%colors.length],i%3===1,true);
    }
  }
  yield 0.92;
  // DLUT's 9 May 2025 planting report specifies an 180 m blue-violet
  // hydrangea walk along Shuyang, without giving the endpoints or side.
  // Use the continuous lawn east of Yucai. Break the beds at crossings,
  // noticeboards and paths rather than painting a uniform 180 m ribbon.
  const rng=randomSeed(518043),buds=['#827dc5','#998cce','#8195d7','#ae9dd4','#6c82bc'];
  // A lobed head and its small leaf clusters share one instanced shape.
  // Register all four courtClump distances up front. Keep a broad lower
  // ring down to the mulch, even on light mode. Only the furthest level
  // collapses to a single belt.
  if(typeof shapeBank!=='undefined'){
    for(let level=0;level<4;level++){
      const n=[6,5,3,4][level],geo=new T.BufferGeometry();
      const positions=[],uv=[],indices=[];
      function vertex(a,r,y){
        const x=r*Math.sin(a),z=r*Math.cos(a);
        uv.push(.5+x*.5,.5+z*.5);
        positions.push(x,y,z);
        return positions.length/3-1;
      }
      const foot=vertex(0,0,-.994),tip=vertex(0,0,.932);
      // A wider rim on the last four-sided belt keeps the outer shoots
      // attached when both their silhouettes lose the middle ring.
      const rings=level===3?[[1.11,.022]]:level===2?[[.91,-.607],[.902,.466]]:
        level?[[.817,-.543],[.929,.493]]:[[.743,-.691],[1,.032],[.798,.645]];
      let prev;
      for(const [i,[r,y]] of rings.entries()){
        const rim=Array.from({length:n},(_,j)=>vertex(TAU*(j+.439*i)/n,
          r+.055*Math.sin(4.24*j+i),y+.065*Math.cos(4.68*j+2*i)));
        for(let j=0;j<n;j++){
          const k=(j+1)%n;
          if(prev)indices.push(prev[j],prev[k],rim[j],rim[j],prev[k],rim[k]);
          else indices.push(foot,rim[k],rim[j]);
          if(i===rings.length-1)indices.push(tip,rim[j],rim[k]);
        }
        prev=rim;
      }
      geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.setIndex(indices);geo.computeVertexNormals();
      // courtPlantDetail shares only the attributes of each level.
      shapeBank.set('dut-plant-mophead'+(level?'-'+level:''),geo.toNonIndexed());
    }
  }
  function hydrangea(x,d,west=false){
    const [u,v]=pt(x,d);
    if(!vacant(x,d,.607)||!clearOfTrees(u,v,.815)||isRoad(u,v,.65))return;
    const f=frame(x,d),r=.459+.177*rng(),h=.58+rng()*.333;
    const yaw=rng()*TAU,k=Math.floor(rng()*buds.length);
    const colour=west?['#d97f94','#dfabb4','#c25883','#d65982','#b96792'][k]:buds[k];
    // A spreading crown, with a few unevenly spaced heads round the rim.
    // Only the flowers use the hydrangea finish. The leaf and the clipped evergreen
    // edge keep separate palettes outside the flowering season.
    f.ground(Array.from({length:9},(_,j)=>{
      const a=j*TAU/9,w=r*(.786+.099*Math.cos(13.778*j+x));
      return [w*Math.cos(a),w*Math.sin(a)];
    }),well);
    courtClump(f,0,h*.326,0,r,h*.574,r*.89,'#365c39','leaf','mophead');
    const count=rng()>.744?4:3;
    for(let i=0;i<count;i++){
      const a=yaw+i*2.4,reach=r*(i===0?.087:.482+rng()*.285);
      const px=Math.sin(a)*reach,pz=Math.cos(a)*reach;
      const y=h*(i===0?.895:.731+rng()*.115);
      const leaf=.261+.082*rng();
      if(i)courtClump(f,px,y-.171,pz,leaf,.235,leaf*.868,i%2?'#456b38':'#527c47','leaf','mophead');
      const w=.119+rng()*.061,shade=i===1&&!west?buds[(k+2)%buds.length]:colour;
      courtClump(f,px,y,pz,w,.905*w,w,shade,'hydrangea','mophead');
    }
  }
  function verge(lo,hi,side,clipped=true){
    // A thin green metal restraint is visible along the planted edge in
    // the repair centre's detail view. The path retains its full width.
    if(clipped){
      const d=side*13.691;
      const n=Math.max(1,Math.ceil((hi-lo)/2.52));
      for(let j=0;j<n;j++)B.beam(wp(lo+(hi-lo)*j/n,d,.039),wp(lo+(hi-lo)*(j+1)/n,d,.039),
        .041,.094,'#3d6c50','metal');
      const count=Math.ceil((hi-lo)/.749);
      for(let j=0;j<count;j++){
        const x=lo+(j+.5)*(hi-lo)/count;
        const f=frame(x,d+side*.364);
        if(!f.free(0,0,.321)||!clearOfTrees(f.x,f.z,.378))continue;
        const h=.371+.116*rng(),z=.091*Math.sin(x*.594);
        courtClump(f,0,h*.45,z,.558,h*.576,.429,j%3?'#526e31':'#617d34','evergreen');
        if(j%3!==2)courtClump(f,-.13,h*.789,z-.08,.283,h*.359,.317,'#74903c','evergreen','mophead');
      }
    }
    let j=0;
    for(let x=lo+.621;x<hi-.318;x+=.825+.42*rng()){
      if(++j%6===0)x+=.515+.862*rng();
      if(x<hi-.186)hydrangea(x,side*((clipped?14.742:14.189)+.392*rng()+.219*Math.sin(x*.819)));
    }
  }
  for(const [lo,hi,clipped] of [[145.17,158.83,true],[159.51,168.43,false],[177.54,195.33,true],
    [206.686,215.537,false],[216.821,228.81,true],[237.96,248.08,true],[249.17,261.289,false],
    [270.288,283.43,true],[289.749,308.847,false],[318.127,325.17,true]])verge(lo,hi,-1,clipped);
  // The same report places bigleaf hydrangeas under the trees at the
  // southwest gate. Keep the garden walk and the cycle apron clear.
  for(const [x,d] of [[-77.966,14.54],[-76.343,15.427],[-75.528,14.712],[-74.303,15.307],
    [-72.874,14.493],[-71.976,14.834],[-70.802,14.59]])hydrangea(x,d,true);
  westApproach(B,snow);
  // Leave the inner lanes to through traffic. The outer path steps in
  // around the notice boards on the north side, before the crossing.
  for(const path of [
    [pt(49,-12.59),pt(121,-12.59)],
    [pt(150,-12.59),pt(166,-12.59),pt(170,-12.16),pt(177,-12.16),pt(181,-12.59),pt(195,-12.59)],
    [pt(205,12.59),pt(261,12.59)]
  ])B.studentWalks.push({path,shared:true});
  // At the southwest gate the fork feeds the west zebra. End the yellow
  // paint before its stop bar, leaving the wide turn in front of the
  // readers clear. The through lanes and their centre hatching start east.
  const spur=B.frame(-82.113,147.327,-.106);
  const tip=(u,z)=>[u,spur.g(u,z)+.019,z];
  spur.face([tip(-.05,-7.57),tip(-.05,-2.881),tip(.05,-2.881),tip(.05,-7.57)],'#dcb04b','flat');
  // Walking south beside the north kiosk, the open white triangle
  // points upstream, in the right lane before the crossing (walk 00:03).
  const yieldAt=(u,z)=>tip(u-1.823,z-4.413);
  const outer=[yieldAt(-.752,.852),yieldAt(.752,.852),yieldAt(0,-1.521)];
  const inner=[yieldAt(-.566,.718),yieldAt(.566,.718),yieldAt(0,-1.077)];
  for(let i=0;i<3;i++){
    const k=(i+1)%3;
    spur.face([outer[i],outer[k],inner[k],inner[i]],white,'flat');
  }
  for(const z of [-2.634,-2.317])for(let j=0;j<5;j++){
    const u=-3.371+j*.669;
    spur.face([tip(u,z),tip(u+.434,z),tip(u+.434,z+.154),tip(u,z+.154)],white,'flat');
  }
  spur.face([tip(-3.494,-6.915),tip(-3.494,-1.661),tip(-3.379,-1.661),tip(-3.379,-6.915)],white,'flat');
  // Both arms of the fork are visible in the worn white arrow before
  // the yield triangle in the walking footage. Leave the zebra clear.
  const stroke=p=>spur.face(p.map(([x,z])=>tip(x-1.823,z-7.84)),'#d8d7ce','flat');
  stroke([[-.114,-1.412],[-.114,.074],[.114,.074],[.114,-1.412]]);
  for(const s of both){
    stroke([[0,.074],[0,.304],[s*.573,.304],[s*.573,.074]]);
    stroke([[s*.573,-.117],[s*1.274,.19],[s*.573,.486]]);
  }
  snow?.bank(spur,-4.122,-3.302,3.141,.563,.21,HALF);

  // The two survey grids differ by a fraction of a degree. Carry the
  // south footway to the last gate course, then turn down to a flush lip.
  const gate=B.frame(-91.21,159.24,-1.349);
  const corner=[[-85.564,145.529],[-85.694,146.739],[-85.831,148.008],
    [-85.984,149.294],[-86.211,150.277],[-86.607,151.754],gate.pt(-5.052,-5.67)];
  B.ground([[-88.51,139.83],[-85.393,141.663],...corner,gate.pt(-9,-4.03)],'paving');
  B.ground([...corner,gate.pt(8.938,-5.67),pt(-81.51,halfW),pt(-81.51,-halfW),
    [-82.001,145.903]],road);
  for(const [l,r,surface] of [[8.843,13.584,walk],[9.067,9.392,'curb'],
    [11.071,11.349,rose],[13.253,13.584,'paving']])
    stamp(-85.786,surface===rose?-81.969:-82.179,l,r,surface);
  bar(-85.75,-81.522,8.619,.284,'#585c5d',.015);
  bar(-83.716,-81.522,7.751,.124);
  // Shallow individual stones stop at the threshold. Keep the accessible
  // crossing flat, with narrow shadow joints instead of full kerb blocks.
  const seat=([x,z],y)=>[x,B.g(x,z)+y,z];
  for(let j=1;j<corner.length;j++)
    B.beam(seat(corner[j-1],j===1?.052:-.04),seat(corner[j],-.04),
      .175,.137,j%2?'#bdb9ad':'#c8c2b6','stone');
  for(let j=0;j<3;j++) {
    const x=-85.746+j*1.408;
    B.beam(wp(x+.008,8.938,-.034),wp(x+1.4,8.938,-.034),.278,.131,
      j%2?'#c7c0b4':'#c2baad','stone');
  }
  for(let j=0;j<9;j++){
    const x=-5.052+j*10.104/9;
    gate.beam([x+.006,-.037,-5.754],[x+10.104/9-.006,-.037,-5.754],
      .169,.106,j%2?'#a49d93':'#a8a196','granite');
  }
  // Two small iron lids sit just beyond the north booth (walk 00:11).
  // The narrow teeth and lifting slots are visible from the accessible
  // landing. Follow the local crossfall without adding a walking lip.
  const previous=forcedLOD;
  try{
    forcedLOD=2;
    for(const [u,v,r] of [[-3.811,-7.241,.398],[-2.724,-11.146,.348]]){
      const q=gate.frame(u,v,.286),p=(x,z,h)=>[r*x,q.g(r*x,r*z)+h,r*z];
      const ring=(j,k,h)=>p(k*Math.sin(j*TAU/24),k*Math.cos(j*TAU/24),h);
      for(const [k,h,col] of [[1,.012,'#494b4a'],[.939,.015,'#91847a'],[.812,.018,'#49484a'],[.744,.021,'#766c64']]){
        q.face(Array.from({length:24},(_,j)=>ring(j,k,h)),col,'metal');
      }
      for(let j=0;j<24;j++){
        q.face([ring(j,.857,.017),ring(j+.383,.857,.017),
          ring(j+.383,.933,.017),ring(j,.933,.017)],'#535658','flat');
      }
      for(const s of both){
        const a=.516*s;
        q.face([p(a-.046,-.129,.024),p(a-.046,.129,.024),p(a+.046,.129,.024),p(a+.046,-.129,.024)],black,'flat');
      }
    }
  }finally{forcedLOD=previous}
  snow?.finish();
}
